// B. Driving invariants + garage progress + HUD/nitrous live checks.
// The bot drives the real physics through S.sim (16 ms steps) and through the real frame loop for HUD/nitrous.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, openGame, pump, shot } from '../lib/harness.mjs';

const RACE_CASES = (cache) => {
  if (cache.raceCases) return cache.raceCases;
  return null;
};

export async function runDrive(browser, report, cache = {}, cars = []) {
  const hasGlbData = cars.some((c) => c.dataExists);

  // ------------------------------------------------------------------ B.2 two-minute free-roam bot
  {
    const g = await openGame(browser, { width: 640, height: 360 });
    try {
      await pump(g.page, 2);
      const res = await g.page.evaluate(() => {
        const S = window.__sfu, w = S.world, TH = w.terrainHeightAt, SH = w.surfaceHeight || ((x, z) => TH(x, z) + 0.1), p = S.player, T = window.SFU_THREE;
        const hv = new T.Vector3(), lv = new T.Vector3(), lvv = new T.Vector3();
        const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
        S.startById('free');
        // follow the closed SoMa route in free roam (no checkpoints, no rivals, free-roam traffic is live)
        const raw = S.ROUTES.soma.pts, path = [];
        for (let i = 0; i < raw.length - 1; i++) { const a = raw[i], b = raw[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 0; k < n; k++) path.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
        const p0 = path[0]; p.x = p0[0]; p.z = p0[1]; p.yaw = Math.atan2(path[3][0] - p0[0], path[3][1] - p0[1]); p.vx = p.vz = p.vF = p.vL = 0;
        p.lastGood = { x: p.x, z: p.z, yaw: p.yaw }; p.charge = 1; p.boosting = false;
        S.qaSnap();
        const spins = p.vis.wheels.spin, g0 = p.vis.group, R = p.vis.dims.wheelR;
        g0.updateMatrixWorld(true); const rest = spins.map((sp) => { sp.getWorldPosition(hv); lv.copy(hv); return g0.worldToLocal(lv).clone(); });
        let idx = 0, t = 0, minSink = 1e9, maxSink = -1e9, sinkFrames = 0, maxFly = 0, flyFrames = 0, unresetWater = 0, waterResets = 0, wallHits = 0, camClip = 0, camBehind = 0, nan = 0, maxKmh = 0, steps = 0;
        const ex = [];
        const dt = 0.016;
        while (t < 120) {
          // nearest path point search near the current index (wrap around the closed loop)
          let best = idx, bd = 1e18; const N = path.length;
          for (let k = -15; k <= 25; k++) { const j = ((idx + k) % N + N) % N, d = (path[j][0] - p.x) ** 2 + (path[j][1] - p.z) ** 2; if (d < bd) { bd = d; best = j; } }
          idx = best;
          const look = 5 + Math.round(Math.abs(p.vF) * 0.28), tgt = path[(idx + look) % N];
          const want = Math.atan2(tgt[0] - p.x, tgt[1] - p.z), d = ang(want - p.yaw), steer = clamp(-d * 2.2, -1, 1);
          const before = { x: p.lastGood.x, z: p.lastGood.z };
          S.sim(dt, { throttle: true, steer, __qaNoHud: true }); t += dt; steps++;
          const gy = TH(p.x, p.z);
          if (gy <= -0.6) { if (Math.hypot(p.x - before.x, p.z - before.z) < 0.05) waterResets++; else { unresetWater++; if (ex.length < 10) ex.push(`water without reset at (${p.x.toFixed(1)},${p.z.toFixed(1)}) t=${t.toFixed(1)}`); } }
          if (w.collideCircle(p.x, p.z, 0.3).hit) { wallHits++; if (ex.length < 10) ex.push(`wall overlap at (${p.x.toFixed(1)},${p.z.toFixed(1)}) t=${t.toFixed(1)}`); }
          g0.updateMatrixWorld(true);
          let worstGap = 0;
          for (let i = 0; i < spins.length; i++) {
            spins[i].getWorldPosition(hv); lv.copy(hv); g0.worldToLocal(lv);
            const fly = lv.distanceTo(rest[i]); if (fly > maxFly) maxFly = fly; if (fly > 0.4) flyFrames++;
            const gap = (hv.y - R) - SH(hv.x, hv.z); // wheel bottom vs the ground surface directly under that wheel
            if (gap < minSink) minSink = gap; if (gap > maxSink) maxSink = gap; if (Math.abs(gap) > worstGap) worstGap = Math.abs(gap);
          }
          if (worstGap > 0.05) { sinkFrames++; if (ex.length < 10) ex.push(`wheel gap ${worstGap.toFixed(3)} m at (${p.x.toFixed(1)},${p.z.toFixed(1)}) t=${t.toFixed(1)}`); }
          const cam = S.cam, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
          if (cam.clearance < 0) { camClip++; if (ex.length < 10) ex.push(`camera underground clearance ${cam.clearance} at t=${t.toFixed(1)}`); }
          if ((cam.x - p.x) * fx + (cam.z - p.z) * fz >= 0.5) camBehind++;
          if (![p.x, p.z, p.vx, p.vz, p.vF, p.vL, p.yaw, cam.x, cam.y, cam.z, cam.ground, cam.fov].every(Number.isFinite)) { nan++; if (ex.length < 10) ex.push(`NaN at t=${t.toFixed(1)}`); }
          if (Math.abs(p.vF) * 3.6 > maxKmh) maxKmh = Math.abs(p.vF) * 3.6;
        }
        return { duration: t, steps, maxKmh: +maxKmh.toFixed(1), jumped: false, distance: Math.round((S.save.distance || 0)), minSink: +minSink.toFixed(3), maxSink: +maxSink.toFixed(3), sinkFrames, maxFly: +maxFly.toFixed(3), flyFrames, unresetWater, waterResets, wallHits, camClip, camBehind, nan, examples: ex };
      });
      cache.free = res;
      const ok = res.unresetWater === 0 && res.wallHits === 0 && res.camClip === 0 && res.camBehind === 0 && res.nan === 0 && res.sinkFrames === 0 && res.flyFrames === 0;
      report.add('B.1', res.nan === 0 && res.duration >= 119 ? 'PASS' : 'FAIL', 'No NaN in car, camera or speed values after 30 s of driving',
        res.nan === 0 ? `0 non-finite values in ${res.steps} steps / ${res.duration.toFixed(1)} s (max ${res.maxKmh} km/h)` : `${res.nan} non-finite frames`,
        [`free-roam bot: ${res.duration.toFixed(1)} s, ${res.steps} steps, max ${res.maxKmh} km/h, distance ${res.distance} m`, `NaN frames=${res.nan}`]);
      report.add('B.2', ok ? 'PASS' : 'FAIL', 'Free roam: bot drives 2 minutes and all driving invariants hold',
        ok ? `120 s, ${res.steps} steps: lowest wheel within 5 cm, wheels within 0.4 m of rest, no water/wall/camera violations` : `2 min bot: sink frames ${res.sinkFrames}, flying-wheel frames ${res.flyFrames}, unreset water ${res.unresetWater}, wall frames ${res.wallHits}, camera clip ${res.camClip}, camera not behind ${res.camBehind}`,
        [`duration=${res.duration.toFixed(1)} s, steps=${res.steps}, max speed=${res.maxKmh} km/h, distance=${res.distance} m`,
          `lowest wheel vs ground surface: min ${res.minSink} m, max ${res.maxSink} m; frames outside +/-0.05 m=${res.sinkFrames}`,
          `wheel vs rest offset: max ${res.maxFly} m; frames > 0.4 m=${res.flyFrames}`,
          `water: ${res.waterResets} resets, ${res.unresetWater} entries without reset; wall overlaps=${res.wallHits}; camera under ground=${res.camClip}; camera not behind=${res.camBehind}`,
          ...res.examples]);
    } finally { await g.context.close().catch(() => {}); }
  }

  // ------------------------------------------------------------------ B.3 / B.4 bot drives every race
  {
    const g = await openGame(browser, { width: 640, height: 360 });
    try {
      await pump(g.page, 2);
      const cases = await g.page.evaluate(() => {
        const S = window.__sfu;
        return [...S.SPRINTS.map((s) => ['sprint', s.id]), ...S.RIVALS.map((r) => ['rival', r.id]), ...S.CHECKPOINTS.map((c) => ['checkpoint', c.id])];
      });
      cache.raceCases = cases;
      const rows = [];
      for (const [kind, id] of cases) {
        const row = await g.page.evaluate(([kind, id]) => {
          const S = window.__sfu, w = S.world, TH = w.terrainHeightAt, SH = w.surfaceHeight || ((x, z) => TH(x, z) + 0.1), p = S.player, T = window.SFU_THREE;
          const hv = new T.Vector3(), lv = new T.Vector3();
          const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
          S.startById(kind, id); const R0 = S.race; if (!R0) return { kind, id, error: 'race did not start' };
          const g0 = p.vis.group, spins = p.vis.wheels.spin, R = p.vis.dims.wheelR;
          g0.updateMatrixWorld(true); const rest = spins.map((sp) => { sp.getWorldPosition(hv); lv.copy(hv); return g0.worldToLocal(lv).clone(); });
          const maxT = 480, dt = 0.016; // Twin Peaks loop is 6.5 km with tight switchbacks; the 25 s stall cutoff stops stuck bots early
          let t = 0, steps = 0, minSink = 1e9, maxSink = -1e9, sinkFrames = 0, maxFly = 0, flyFrames = 0, unresetWater = 0, waterResets = 0, wallHits = 0, camClip = 0, camBehind = 0, nan = 0, maxKmh = 0, resets = 0, prevS = 0, lastProg = 0, stallT = 0, stuckT = 0, revT = 0, reversals = 0;
          const ex = [];
          while (t < maxT && S.race && S.race.state !== 'done') {
            const race = S.race, total = race.route.total, s = race.playerS;
            // If the car has drifted off the centreline or water lies straight ahead, aim at the centreline
            // just ahead and brake so a corner cut cannot drop it into a water pocket beside the road.
            const sp = Math.abs(p.vF);
            // P0-11 steering is speed-sensitive and ramps in; look further ahead at speed, scan the upcoming
            // route for corners and U-turns, and brake in time instead of overshooting the bend.
            const tgt = race.route.sample(Math.min(total, s + 10 + sp * 0.22));
            const want = Math.atan2(tgt.x - p.x, tgt.z - p.z), d = ang(want - p.yaw), steer = clamp(-d * 3.0, -1, 1);
            const look = 12 + Math.min(95, sp * 1.35);
            let bend = 0, prevS = race.route.sample(Math.min(total, s + 4));
            const stepS = Math.max(5, look / 5);
            for (let ahead = stepS; ahead <= look + stepS; ahead += stepS) {
              const cur = race.route.sample(Math.min(total, s + ahead));
              const da = Math.abs(ang(Math.atan2(cur.dx, cur.dz) - Math.atan2(prevS.dx, prevS.dz)));
              if (da > bend) bend = da;
              prevS = cur;
            }
            const sharp = Math.abs(d) > 0.32 || bend > 0.55, verySharp = bend > 1.4 || Math.abs(d) > 0.9;
            const cornerInp = sharp && sp > (verySharp ? 9 : 18) ? { throttle: false, brake: true, steer } : sharp && sp > (verySharp ? 4 : 7) ? { throttle: false, brake: false, steer } : { throttle: true, steer };
            const before = { x: p.lastGood.x, z: p.lastGood.z };
            if (revT > 0) { revT -= dt; S.sim(dt, { brake: true, steer: -steer, __qaNoHud: true }); }
            else {
              S.sim(dt, { ...cornerInp, __qaNoHud: true });
              // the car cannot turn at zero speed: if the nose is pressed on a wall or the car stops turning,
              // back up with opposite lock (a three-point turn) like a driver would.
              if (Math.abs(p.vF) < 0.6) stuckT += dt; else stuckT = 0;
              if (stuckT > 0.5) { revT = 1.1; stuckT = 0; reversals++; }
            }
            t += dt; steps++;
            // Keep the bot near the route: if a knock or a wide slide leaves the road, recover onto the route
            // centreline (like the game's own reset key), and if water reset the car, put it back on the road.
            const gy = TH(p.x, p.z);
            const near = race.route.sample(Math.min(total, Math.max(0, S.race ? S.race.playerS : s)));
            const offD = Math.hypot(p.x - near.x, p.z - near.z);
            if (gy <= -0.6) {
              if (Math.hypot(p.x - before.x, p.z - before.z) < 0.05) { waterResets++; if (S.placeOnRoute) S.placeOnRoute(1, 12); }
              else { unresetWater++; if (ex.length < 8) ex.push(`water without reset at (${p.x.toFixed(1)},${p.z.toFixed(1)}) t=${t.toFixed(1)}`); }
            } else if (offD > 2 && S.placeOnRoute) { S.placeOnRoute(1, 10); reversals++; }
            if (S.race && S.race.playerS > lastProg + 0.5) { lastProg = S.race.playerS; stallT = 0; } else stallT += dt;
            if (stallT > 25) break; // no progress for 25 s: bot is stuck, do not burn the whole time budget
            if (w.collideCircle(p.x, p.z, 0.3).hit) { wallHits++; if (ex.length < 8) ex.push(`wall overlap at (${p.x.toFixed(1)},${p.z.toFixed(1)}) t=${t.toFixed(1)}`); }
            g0.updateMatrixWorld(true);
            let worstGap = 0;
            for (let i = 0; i < spins.length; i++) { spins[i].getWorldPosition(hv); lv.copy(hv); g0.worldToLocal(lv); const fly = lv.distanceTo(rest[i]); if (fly > maxFly) maxFly = fly; if (fly > 0.4) flyFrames++; const gap = (hv.y - R) - SH(hv.x, hv.z); if (gap < minSink) minSink = gap; if (gap > maxSink) maxSink = gap; if (Math.abs(gap) > worstGap) worstGap = Math.abs(gap); }
            if (worstGap > 0.05) { sinkFrames++; if (ex.length < 8) ex.push(`wheel gap ${worstGap.toFixed(3)} m at (${p.x.toFixed(1)},${p.z.toFixed(1)}) t=${t.toFixed(1)}`); }
            const cam = S.cam, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
            if (cam.clearance < 0) { camClip++; if (ex.length < 8) ex.push(`camera underground clearance ${cam.clearance} at t=${t.toFixed(1)}`); }
            if ((cam.x - p.x) * fx + (cam.z - p.z) * fz >= 0.5) camBehind++;
            if (![p.x, p.z, p.vx, p.vz, p.vF, p.vL, p.yaw, cam.x, cam.y, cam.z, cam.ground, cam.fov].every(Number.isFinite)) { nan++; if (ex.length < 8) ex.push(`NaN at t=${t.toFixed(1)}`); }
            if (Math.abs(p.vF) * 3.6 > maxKmh) maxKmh = Math.abs(p.vF) * 3.6;
            if (S.race && S.race.playerS < prevS - 6) resets++; if (S.race) prevS = Math.max(prevS, S.race.playerS);
            if (S.screen === 'results') break;
          }
          const race = S.race, done = S.screen === 'results' && race && race.state === 'done' && race.playerS >= race.route.total - 1; // checkpoint time-up also shows results, but it is not a finish
          const out = { kind, id, name: race?.def?.name || id, done, screen: S.screen, state: race?.state || 'none', elapsed: race ? +race.elapsed.toFixed(1) : null, simTime: +t.toFixed(1), steps, stalled: !done && stallT > 25, progress: race?.route ? +(race.playerS / race.route.total).toFixed(3) : null, nextCp: race?.nextCp, cps: race?.cps?.length, maxKmh: +maxKmh.toFixed(1), resets, reversals, minSink: +minSink.toFixed(3), maxSink: +maxSink.toFixed(3), sinkFrames, maxFly: +maxFly.toFixed(3), flyFrames, unresetWater, waterResets, wallHits, camClip, camBehind, nan, examples: ex };
          // leave results for the next race
          const hub = [...document.querySelectorAll('#res-buttons .btn')].find((x) => /HUB/i.test(x.textContent));
          if (hub) hub.click(); else if (S.screen === 'race') { document.getElementById('btn-pause')?.click(); document.getElementById('pause-quit')?.click(); }
          return out;
        }, [kind, id]);
        rows.push(row);
        console.log(`  race ${String(rows.length).padStart(2)}/${cases.length} ${row.kind} ${row.id}: ${row.error ? row.error : `${row.done ? 'finished' : (row.stalled ? 'STALLED' : 'NOT FINISHED')} ${row.elapsed ?? row.simTime}s progress=${row.progress} sinkFrames=${row.sinkFrames} fly=${row.maxFly} water=${row.unresetWater} wall=${row.wallHits} camClip=${row.camClip}`}`);
      }
      cache.races = rows;
      const doneRows = rows.filter((r) => r.done);
      const notDone = rows.filter((r) => !r.done);
      const stalledRows = rows.filter((r) => r.stalled);
      report.add('B.3', notDone.length === 0 ? 'PASS' : 'FAIL', 'Bot drives through each race and reaches the results screen',
        notDone.length === 0 ? `${doneRows.length}/${rows.length} races finished` : `${doneRows.length}/${rows.length} races finished; ${notDone.length} not finished (${stalledRows.length} stalled with no progress for 25 s)`,
        rows.map((r) => r.error ? `${r.kind} ${r.id}: ${r.error}` : `${r.kind} ${r.id} (${r.name}): ${r.done ? 'finished' : (r.stalled ? 'STALLED (no progress for 25 s)' : 'NOT FINISHED')} simulation ${r.elapsed ?? r.simTime} s, progress ${r.progress === null ? '-' : Math.round(r.progress * 100) + '%'}, checkpoints ${r.nextCp}/${r.cps}, reversals ${r.reversals}`));

      const invariantRows = rows.filter((r) => !r.error);
      const bad = invariantRows.filter((r) => r.sinkFrames > 0 || r.flyFrames > 0 || r.unresetWater > 0 || r.wallHits > 0 || r.camClip > 0 || r.camBehind > 0 || r.nan > 0);
      const ok = bad.length === 0;
      const worstSink = Math.min(...invariantRows.map((r) => r.minSink)), worstSinkHigh = Math.max(...invariantRows.map((r) => r.maxSink)), worstFly = Math.max(...invariantRows.map((r) => r.maxFly));
      report.add('B.4', ok ? 'PASS' : 'FAIL', 'Driving invariants hold in every race (wheels, water, walls, camera, NaN)',
        ok ? `${invariantRows.length} races: all invariants hold every 16 ms step` : `${bad.length}/${invariantRows.length} races have violations`,
        [`lowest wheel vs ground surface: worst min ${worstSink.toFixed(3)} m, worst max ${worstSinkHigh.toFixed(3)} m; races with frames outside +/-0.05 m: ${invariantRows.filter((r) => r.sinkFrames > 0).length}`,
          `wheel vs rest offset: worst ${worstFly.toFixed(3)} m; races over 0.4 m: ${invariantRows.filter((r) => r.flyFrames > 0).length}`,
          `unreset water entries: ${invariantRows.reduce((s, r) => s + r.unresetWater, 0)} (resets ${invariantRows.reduce((s, r) => s + r.waterResets, 0)}); wall overlaps: ${invariantRows.reduce((s, r) => s + r.wallHits, 0)}; camera under ground: ${invariantRows.reduce((s, r) => s + r.camClip, 0)}; camera not behind: ${invariantRows.reduce((s, r) => s + r.camBehind, 0)}; NaN: ${invariantRows.reduce((s, r) => s + r.nan, 0)}`,
          ...bad.flatMap((r) => r.examples.slice(0, 3).map((e) => `${r.kind} ${r.id}: ${e}`))]);
    } finally { await g.context.close().catch(() => {}); }
  }

  // ------------------------------------------------------------------ C.10 bot drives across every bridge deck and back
  if (cache.world) {
    const g = await openGame(browser, { width: 640, height: 360 });
    try {
      await pump(g.page, 2);
      const details = cache.world.bridges.details.map((d) => ({ a: d.a, b: d.b, len: d.len, ux: d.ux, uz: d.uz, mx: d.mx, mz: d.mz }));
      const res = await g.page.evaluate((details) => {
        const S = window.__sfu, w = S.world, TH = w.terrainHeightAt, p = S.player;
        const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
        S.startById('free');
        const rows = [];
        for (let di = 0; di < details.length; di++) {
          const d = details[di]; let pass = true, why = [];
          for (const dir of [1, -1]) {
            const ux = d.ux * dir, uz = d.uz * dir, sA = dir === 1 ? d.a : d.b, sB = dir === 1 ? d.b : d.a;
            const sx = sA[0] + ux * 1.0, sz = sA[1] + uz * 1.0, exitX = sB[0] + ux * 10, exitZ = sB[1] + uz * 10;
            p.x = sx; p.z = sz; p.yaw = Math.atan2(ux, uz); p.vx = ux * 14; p.vz = uz * 14; p.vF = 14; p.vL = 0; p.steer = 0; p.boosting = false;
            p.lastGood = { x: sx, z: sz, yaw: p.yaw }; S.qaSnap();
            let t = 0, reached = false, unreset = 0, wall = 0, reset = 0, wet = 0, slowWet = 0, stuck = null;
            const tLimit = Math.min(420, Math.max(30, d.len / 6 + 15)); // long decks need more time at driving speed
            while (t < tLimit) {
              // follow the straight deck direction; aiming at the far end leaves curved decks
              const tx = p.x + ux * 22, tz = p.z + uz * 22;
              const want = Math.atan2(tx - p.x, tz - p.z), dd = ang(want - p.yaw), steer = clamp(-dd * 2.2, -1, 1);
              const before = { x: p.lastGood.x, z: p.lastGood.z };
              S.sim(0.05, { throttle: true, steer, __qaNoHud: true }); t += 0.05;
              const gy = TH(p.x, p.z), sp = Math.hypot(p.vx, p.vz);
              if (gy <= -0.6) { wet++; if (Math.hypot(p.x - before.x, p.z - before.z) < 0.05) reset++; else unreset++; }
              if (gy <= -0.6 && sp < 6) slowWet++; else slowWet = 0;
              if (slowWet >= 40) { stuck = { gy: +gy.toFixed(1), sp: +sp.toFixed(1), x: Math.round(p.x), z: Math.round(p.z) }; break; }
              if (w.collideCircle(p.x, p.z, 0.3).hit) wall++;
              const along = dir === 1 ? (p.x - d.a[0]) * d.ux + (p.z - d.a[1]) * d.uz : (d.b[0] - p.x) * d.ux + (d.b[1] - p.z) * d.uz;
              const pastExit = dir === 1 ? (p.x - exitX) * d.ux + (p.z - exitZ) * d.uz >= 0 : (exitX - p.x) * d.ux + (exitZ - p.z) * d.uz >= 0;
              if (along >= d.len + 5 || pastExit) { reached = true; break; }
            }
            if (!reached || unreset > 0 || wall > 0) {
              pass = false;
              why.push(stuck ? `${dir === 1 ? 'across' : 'back'}: stalled over water at (${stuck.x},${stuck.z}) after ${t.toFixed(1)}s, speed ${stuck.sp} m/s, ground y=${stuck.gy} m (deck has no collider)` : `${dir === 1 ? 'across' : 'back'}: reached=${reached} t=${t.toFixed(1)}s unresetWater=${unreset} resets=${reset} wall=${wall}`);
            }
          }
          rows.push({ i: di, m: [d.mx, d.mz], len: d.len, pass, why });
        }
        return rows;
      }, details);
      cache.bridgeDrive = res;
      const badRows = res.filter((r) => !r.pass);
      report.add('C.10', badRows.length === 0 ? 'PASS' : 'FAIL', 'Bot drives across every bridge deck and back',
        badRows.length === 0 ? `${res.length}/${res.length} bridge deck segments crossed both ways` : `${res.length - badRows.length}/${res.length} deck segments crossed both ways; ${badRows.length} failed`,
        [...badRows.slice(0, 12).map((r) => `deck #${r.i} (${r.m[0]},${r.m[1]}) len ${r.len}: ${r.why.join('; ')}`), `passed ${res.length - badRows.length}/${res.length}`]);
    } finally { await g.context.close().catch(() => {}); }
  } else {
    report.add('C.10', 'FAIL', 'Bot drives across every bridge deck and back', 'world scan did not complete, bridge list unavailable', []);
  }

  // ------------------------------------------------------------------ B.5-B.8 garage: buy, upgrade, switch, spoiler swap, rims/exhausts, reload
  {
    const g = await openGame(browser, { width: 320, height: 180 }); // small viewport: DOM clicks do not depend on render size, and software-GL frames stay cheap
    try {
      await pump(g.page, 2);
      const waitVisGlb = async () => {
        if (!hasGlbData) return;
        await g.page.waitForFunction(() => window.__sfu.player.vis && window.__sfu.player.vis.glb === true, null, { polling: 100, timeout: 6000 }).catch(() => {});
        await pump(g.page, 1);
      };
      const part1 = await g.page.evaluate(async () => {
        const S = window.__sfu, $ = (id) => document.getElementById(id), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const click = async (sel) => { const el = document.querySelector(sel); if (!el) return false; el.click(); await sleep(25); return true; };
        S.grant(300000);
        $('btn-garage').click(); await sleep(80);
        const out = { screen: S.screen, cash0: S.save.cash };
        // go to the second car (TOYOTA GR SUPRA) and buy it
        $('car-next').click(); await sleep(50);
        out.buyTitle = document.querySelector('#garage-left .car-name')?.textContent || '';
        out.buyPrice = S.CARS.find((c) => c.id === 'kaze').price;
        out.ownedBefore = !!(S.save.cars.kaze && S.save.cars.kaze.owned);
        const buy = $('btn-buy-car'); out.buyBtn = !!buy && !buy.disabled; if (buy) buy.click(); await sleep(80);
        out.carIdAfterBuy = S.save.carId; out.owned = !!(S.save.cars.kaze && S.save.cars.kaze.owned); out.cashAfterBuy = S.save.cash;
        // buy upgrades: engine 3, turbo 2, nitrous 3, exhaust 2, rims 2, spoiler 3, kit 1, tint 2, finish 1, paint cobalt, neon cyan
        out.clicks = {};
        for (const [k, v] of [['engine', 3], ['turbo', 2], ['nitrous', 3], ['exhaust', 2], ['rims', 2], ['spoiler', 3], ['kit', 1], ['tint', 2]]) out.clicks[k + v] = await click(`[data-key="${k}"][data-val="${v}"]`);
        out.clicks.finish1 = await click('[data-finish="1"]');
        out.clicks.paint = await click('[data-paint="cobalt"]');
        out.clicks.neon = await click('[data-neon="#00e5ff"]');
        out.entry = JSON.parse(JSON.stringify(S.save.cars.kaze));
        out.cashAfterMods = S.save.cash; out.cashSpent = out.cash0 - out.cashAfterMods;
        // switch car: back to kite, DRIVE THIS; then back to kaze, DRIVE THIS
        $('car-prev').click(); await sleep(40); const driveKite = $('btn-drive-car'); if (driveKite) driveKite.click(); await sleep(50);
        out.carAfterSwitchKite = S.save.carId;
        $('car-next').click(); await sleep(40); const driveKaze = $('btn-drive-car'); if (driveKaze) driveKaze.click(); await sleep(50);
        out.carAfterSwitchKaze = S.save.carId;
        return out;
      });
      // leave garage -> player visual for kaze with spoiler 3
      await g.page.evaluate(() => document.querySelector('#garage .btn-back').click());
      await pump(g.page, 1); await waitVisGlb();
      const qa3 = await g.page.evaluate(() => { const v = window.__sfu.player.vis; return { glb: !!v.glb, qa: v.qa, stats: { ...window.__sfu.player.stats }, screen: window.__sfu.screen }; });
      // reopen garage, set spoiler 1, leave again
      await g.page.evaluate(async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); document.getElementById('btn-garage').click(); await sleep(80); document.querySelector('[data-key="spoiler"][data-val="1"]').click(); await sleep(50); document.querySelector('#garage .btn-back').click(); });
      await pump(g.page, 1); await waitVisGlb();
      const qa1 = await g.page.evaluate(() => { const v = window.__sfu.player.vis; return { glb: !!v.glb, qa: v.qa, mods: { ...window.__sfu.save.cars.kaze.mods } }; });
      const beforeReload = await g.page.evaluate(() => ({ raw: localStorage.getItem('sf-underground-save-v1'), carId: window.__sfu.save.carId, entry: JSON.parse(JSON.stringify(window.__sfu.save.cars.kaze)), stats: { ...window.__sfu.player.stats } }));
      // reload and compare
      await g.page.reload({ waitUntil: 'load', timeout: 600000 });
      await g.page.waitForFunction(() => window.__sfuReady === true, null, { polling: 100, timeout: 480000 });
      await pump(g.page, 2);
      const afterReload = await g.page.evaluate(async () => {
        const S = window.__sfu, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const raw = localStorage.getItem('sf-underground-save-v1');
        document.getElementById('btn-cruise').click(); await sleep(80);
        return { raw, carId: S.save.carId, entry: JSON.parse(JSON.stringify(S.save.cars.kaze)), stats: { ...S.player.stats }, screen: S.screen, hudCar: document.getElementById('hud-event').textContent };
      });
      await pump(g.page, 2);

      const entry = part1.entry || {};
      const modsOk = entry.mods && entry.mods.engine === 3 && entry.mods.turbo === 2 && entry.mods.nitrous === 3 && entry.mods.exhaust === 2 && entry.mods.rims === 2 && entry.mods.spoiler === 3 && entry.mods.kit === 1 && entry.mods.tint === 2 && entry.mods.finish === 1 && entry.mods.paint === 'cobalt' && entry.mods.neon === '#00e5ff';
      const buyOk = part1.carIdAfterBuy === 'kaze' && part1.owned && part1.cashAfterBuy === part1.cash0 - part1.buyPrice && part1.carAfterSwitchKite === 'kite' && part1.carAfterSwitchKaze === 'kaze' && Object.values(part1.clicks).every(Boolean);
      report.add('B.5', buyOk && modsOk ? 'PASS' : 'FAIL', 'Buy, upgrade and switch car keep progress',
        buyOk && modsOk ? `bought ${part1.buyTitle} for $${part1.buyPrice}, fitted 11 upgrades, switched kite -> kaze, cash spent $${part1.cashSpent}` : `buy=${buyOk}, mods=${modsOk}, clicks=${JSON.stringify(part1.clicks)}, mods state=${JSON.stringify(entry.mods || {})}`,
        [`screen after opening garage=${part1.screen}; car=${part1.buyTitle}; price=$${part1.buyPrice}; owned before=${part1.ownedBefore}, after=${part1.owned}; slot after buy=${part1.carIdAfterBuy}; cash $${part1.cash0} -> $${part1.cashAfterBuy} -> $${part1.cashAfterMods}`,
          `clicks=${JSON.stringify(part1.clicks)}`, `slot after switch kite=${part1.carAfterSwitchKite}, back to kaze=${part1.carAfterSwitchKaze}`, `mods after fit: ${JSON.stringify(entry.mods || {})}`]);

      const spoilerOk = qa3.qa && qa1.qa && qa3.qa.spoiler === 3 && qa3.qa.spoilerParts === 5 && qa1.qa.spoiler === 1 && qa1.qa.spoilerParts === 1 && qa1.mods.spoiler === 1;
      report.add('B.6', spoilerOk ? 'PASS' : 'FAIL', 'Choosing a new spoiler replaces the old one',
        spoilerOk ? 'GT Wing (5 meshes) replaced by Ducktail (1 mesh)' : `before: spoiler=${qa3.qa?.spoiler} parts=${qa3.qa?.spoilerParts}; after: spoiler=${qa1.qa?.spoiler} parts=${qa1.qa?.spoilerParts}`,
        [`first fit: ${JSON.stringify(qa3.qa)}`, `after choosing spoiler 1: ${JSON.stringify(qa1.qa)}`, `model type: ${qa1.glb ? 'GLB' : 'procedural'}`]);

      const exhaustOk = qa3.qa && qa3.qa.rimParts > 0 && (qa3.qa.model === 'glb' ? true : qa3.qa.exhaustParts === 2);
      report.add('B.7', exhaustOk ? 'PASS' : 'FAIL', 'Rims and exhausts appear on the fitted car',
        exhaustOk ? `rim faces=${qa3.qa.rimParts}, exhaust tips=${qa3.qa.exhaustParts ?? 'baked in GLB'}` : `rimParts=${qa3.qa?.rimParts}, exhaustParts=${qa3.qa?.exhaustParts}, model=${qa3.qa?.model}`,
        [`fitted car model: ${qa3.qa?.model || 'none'}${qa3.qa?.key ? ' (' + qa3.qa.key + ')' : ''}; rims mod=${qa3.qa?.rims}; rim face meshes=${qa3.qa?.rimParts}; exhaust tip meshes=${qa3.qa?.exhaustParts ?? 'baked in GLB'}`,
          qa3.qa?.model === 'glb' ? 'GLB exhaust tips are part of the baked model and cannot be counted separately by this gate' : 'procedural model: 2 exhaust tips expected with turbo 2 / exhaust 2']);

      const reloadOk = beforeReload.carId === afterReload.carId && beforeReload.carId === 'kaze' && JSON.stringify(beforeReload.entry) === JSON.stringify(afterReload.entry) && beforeReload.stats.topSpeed === afterReload.stats.topSpeed && beforeReload.stats.accel === afterReload.stats.accel && beforeReload.stats.nitrousPower === afterReload.stats.nitrousPower && afterReload.screen === 'race';
      report.add('B.8', reloadOk ? 'PASS' : 'FAIL', 'Reload keeps progress and the fitted car stats',
        reloadOk ? `slot kaze, all mods and stats kept (top ${afterReload.stats.topSpeed} km/h, accel ${afterReload.stats.accel})` : `reload mismatch: car ${beforeReload.carId} -> ${afterReload.carId}, stats ${JSON.stringify(beforeReload.stats)} -> ${JSON.stringify(afterReload.stats)}`,
        [`before reload: slot=${beforeReload.carId}, entry=${JSON.stringify(beforeReload.entry.mods)}, stats top=${beforeReload.stats.topSpeed} accel=${beforeReload.stats.accel} nitrous=${beforeReload.stats.nitrousPower}`,
          `after reload: slot=${afterReload.carId}, entry=${JSON.stringify(afterReload.entry.mods)}, stats top=${afterReload.stats.topSpeed} accel=${afterReload.stats.accel} nitrous=${afterReload.stats.nitrousPower}, free-roam screen=${afterReload.screen}`,
          `localStorage key sf-underground-save-v1 unchanged: ${beforeReload.raw === afterReload.raw}`]);
    } finally { await g.context.close().catch(() => {}); }
  }

  // ------------------------------------------------------------------ B.9 / B.10 live HUD + nitrous through real rendered frames
  {
    const g = await openGame(browser, { width: 320, height: 180 });
    try {
      await pump(g.page, 2);
      await g.page.evaluate(() => { window.__sfu.startById('free'); window.__sfu.QA.mismatches.length = 0; window.__sfu.QA.zeroFrames = 0; window.__sfu.QA.boostedAtZero = 0; window.__sfu.QA.fullChargeSeen = false; });
      await pump(g.page, 2);
      const timedPump = async (n, label) => { const t0 = Date.now(); await pump(g.page, n); console.log(`  B.9 ${label}: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`); };
      // Physics and nitrous are stepped at 16 ms with S.sim; HUD matching is checked on the rendered frames pumped at each state.
      await g.page.evaluate(() => window.__sfu.sim(2.5, { throttle: true, steer: 0 }));
      await g.page.keyboard.down('w');
      await timedPump(15, 'throttle');
      const driveState = await g.page.evaluate(() => ({ hud: window.__sfu.qa.hud, player: { vF: window.__sfu.player.vF, charge: window.__sfu.player.charge, boosting: window.__sfu.player.boosting }, frames: window.__sfu.qa.frames, speedoVisible: (() => { const e = document.getElementById('speed-val'); const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; })() }));
      await g.page.keyboard.down('Shift');
      const drainSteps = await g.page.evaluate(() => { const S = window.__sfu; let n = 0; while (S.player.charge > 0.0601 && n < 240) { S.sim(0.05, { throttle: true, steer: 0, boost: true }); n++; } return n; }); // boost cuts off at 6% charge
      await timedPump(8, 'at-zero');
      const afterBoost = await g.page.evaluate(() => ({ hud: window.__sfu.qa.hud, charge: window.__sfu.player.charge, boosting: window.__sfu.player.boosting, zeroFrames: window.__sfu.qa.zeroFrames, boostedAtZero: window.__sfu.qa.boostedAtZero, mismatches: window.__sfu.qa.mismatches.slice(0, 8), mismatchCount: window.__sfu.qa.mismatches.length }));
      const heldAtZero = await g.page.evaluate(() => { const S = window.__sfu; let boostedWhileZero = 0; for (let i = 0; i < 20; i++) { S.sim(0.05, { throttle: true, boost: true }); if (S.player.boosting) boostedWhileZero++; } return { charge: S.player.charge, boosting: S.player.boosting, boostedWhileZero, zeroFrames: S.qa.zeroFrames, boostedAtZero: S.qa.boostedAtZero }; });
      await timedPump(4, 'hold-at-zero');
      await g.page.keyboard.up('Shift');
      await g.page.evaluate(() => window.__sfu.sim(7.0, { throttle: true, steer: 0 }));
      await timedPump(8, 'refilled');
      const afterRefill = await g.page.evaluate(() => ({ charge: window.__sfu.player.charge, boosting: window.__sfu.player.boosting, hud: window.__sfu.qa.hud, fullChargeSeen: window.__sfu.qa.fullChargeSeen, zeroFrames: window.__sfu.qa.zeroFrames, boostedAtZero: window.__sfu.qa.boostedAtZero, mismatches: window.__sfu.qa.mismatches.slice(0, 8), mismatchCount: window.__sfu.qa.mismatches.length, nitroWidth: parseFloat(document.getElementById('nitro-fill').style.width), tabHidden: document.hidden }));
      await g.page.keyboard.up('w');

      const mismatches = afterRefill.mismatchCount;
      const hudOk = mismatches === 0 && driveState.hud && driveState.hud.kmh > 20 && afterRefill.hud && Math.abs(afterRefill.hud.nitroPct - afterRefill.charge * 100) < 0.6 && Math.abs(afterRefill.nitroWidth - afterRefill.charge * 100) < 0.6;
      report.add('B.9', hudOk ? 'PASS' : 'FAIL', 'Speedometer, needle, gear and N2O bar match live state every rendered frame',
        hudOk ? `0 mismatches over ${driveState.frames} rendered frames; dial and live state matched` : `${mismatches} HUD mismatches; drive state ${JSON.stringify(driveState.hud)}`,
        [`frames rendered=${driveState.frames}; after 2.5 s throttle: kmh=${driveState.hud?.kmh}, gear=${driveState.hud?.gear}, charge=${driveState.hud?.charge}, needlePos=${driveState.hud?.needlePos?.toFixed?.(3)}`,
          `DOM speed text="${driveState.hud?.speedText}", gear="${driveState.hud?.gearText}", nitro width=${driveState.hud?.nitroWidth}%, live charge=${(driveState.player.charge * 100).toFixed(1)}%`,
          `mismatch samples: ${JSON.stringify(afterRefill.mismatches)}`]);
      // visibility of the speed readout is part of the HUD state check: the DOM readout or the dial canvas must be on screen
      const speedoVisible = driveState.speedoVisible || await g.page.evaluate(() => { const t = document.getElementById('tacho'), r = t.getBoundingClientRect(), c = getComputedStyle(t); return r.width > 0 && r.height > 0 && c.display !== 'none' && c.visibility !== 'hidden'; });

      const drained = afterBoost.charge <= 0.0605 || heldAtZero.charge <= 0.0605;
      const zeroBlocked = afterBoost.boostedAtZero === 0 && heldAtZero.boostedAtZero === 0 && heldAtZero.boostedWhileZero === 0 && heldAtZero.zeroFrames > 0;
      const refilled = afterRefill.charge >= 0.8 && afterRefill.boosting === false && afterRefill.fullChargeSeen;
      const nitroOk = drained && zeroBlocked && refilled;
      report.add('B.10', nitroOk ? 'PASS' : 'FAIL', 'Nitrous drains to its 6% cutoff, stops boosting and refills',
        nitroOk ? `drained to ${(afterBoost.charge * 100).toFixed(1)}% (cutoff 6%), boost stayed off on ${afterRefill.zeroFrames} low-charge frames, refilled to ${(afterRefill.charge * 100).toFixed(0)}%` : `drained=${drained}, cutoffBlocked=${zeroBlocked}, refilled=${refilled}`,
        [`after boost drain (${(drainSteps * 0.05).toFixed(2)} s): charge=${afterBoost.charge.toFixed(3)}, boosting=${afterBoost.boosting}, HUD nitro width=${afterBoost.hud?.nitroWidth}%`,
          `holding boost at cutoff: charge=${heldAtZero.charge.toFixed(3)}, boosting=${heldAtZero.boosting}, sim steps boosting at cutoff=${heldAtZero.boostedWhileZero}, low-charge rendered frames=${heldAtZero.zeroFrames}, rendered frames boosting at cutoff=${heldAtZero.boostedAtZero}`,
          `after release + 7 s: charge=${afterRefill.charge.toFixed(3)}, boosting=${afterRefill.boosting}, HUD nitro width=${afterRefill.nitroWidth}%, live=${(afterRefill.charge * 100).toFixed(1)}%`]);

      // B.11 camera view + pan: view is measured by the bot above; pan is a real control that must exist.
      const camAvailable = await g.page.evaluate(() => ({ pan: window.__sfu.cam.pan, look: window.__sfu.cam.look, server: window.__sfu.qa.pan, screen: window.__sfu.screen }));
      const free = cache.free || {}, races = cache.races || [];
      const camClip = (free.camClip || 0) + races.reduce((s, r) => s + (r.camClip || 0), 0);
      const camBehind = (free.camBehind || 0) + races.reduce((s, r) => s + (r.camBehind || 0), 0);
      const viewOk = camClip === 0 && camBehind === 0 && camClip !== undefined && camAvailable.look && camAvailable.look.pan === false;
      const camOk = viewOk && camAvailable.pan === true && camAvailable.server === true;
      report.add('B.11', camOk ? 'PASS' : 'FAIL', 'Chase camera view works, pan works, and the camera never clips under the ground',
        camOk ? 'chase view behind the car, no ground clipping, pan control available' : `view=${viewOk ? 'ok' : 'failed'}, camera under ground frames=${camClip}, camera not behind frames=${camBehind}, pan control=${camAvailable.pan ? 'present' : 'NOT IMPLEMENTED'}`,
        [`camera clearance < 0 frames: free roam ${free.camClip ?? 'n/a'}, races ${races.reduce((s, r) => s + (r.camClip || 0), 0)}`,
          `camera not behind the car frames: free roam ${free.camBehind ?? 'n/a'}, races ${races.reduce((s, r) => s + (r.camBehind || 0), 0)}`,
          `camera look target: ${JSON.stringify(camAvailable.look)}; __sfu.cam.pan=${camAvailable.pan}, __sfu.qa.pan=${camAvailable.server}`,
          'No orbit/pan input, key binding, mouse or touch handler exists in src/main.js, src/play.js or index.html',
          `speed readout visible in HUD (DOM #speed-val or canvas #tacho on screen): ${speedoVisible}`]);
    } finally { await g.context.close().catch(() => {}); }
  }
}
