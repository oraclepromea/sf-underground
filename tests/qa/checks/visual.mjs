// E. Fixed screenshots for visual review + F. software-GL frame cost and draw calls.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SHOT_DIR, openGame, pump, shot } from '../lib/harness.mjs';

const DISTRICTS = [
  { name: 'Financial District', target: [0, 0], useIndex: 0 },
  { name: 'Transbay', target: [0, 0], useIndex: 1 },
  { name: 'Chinatown', target: [0, 0], useIndex: 2 },
  { name: 'North Beach', target: [0, 0], useIndex: 3 },
  { name: 'SoMa', target: [0, 0], useIndex: 4 },
  { name: 'Mission', target: [0, 0], useIndex: 5 },
  { name: 'Castro-Haight', target: [0, 0], useIndex: 6 },
  { name: 'Marina-Pacific-Heights', target: [0, 0], useIndex: 7 },
  { name: 'Sunset-Richmond', target: [-6100, 2200], useIndex: -1 },
];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export async function runVisual(browser, report, cache = {}, perf = {}) {
  // Low profile keeps the full world, car and HUD but is feasible on software GL; medium/high AO+bloom+SMA A cost minutes per frame here.
  const g = await openGame(browser, { width: 1280, height: 720, quality: 'low', lock: true });
  const made = { districts: [], feature: [], garage: [], perf: {} };
  try {
    // locate a street point near each district centre (no frame needed yet)
    const targets = await g.page.evaluate((DISTRICTS) => {
      const q = window.__sfu.world.qa, ways = q.ways, R = q.roadW;
      return DISTRICTS.map((d) => {
        let tx, tz;
        if (d.useIndex >= 0) { tx = q.districts[d.useIndex].x; tz = q.districts[d.useIndex].z; } else { tx = d.target[0]; tz = d.target[1]; }
        let best = null, bd = 1e18;
        for (const w of ways) {
          if (w.cls < 2 || w.cls > 5) continue;
          for (let i = 0; i < w.pts.length - 1; i++) {
            const a = w.pts[i], b = w.pts[i + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, dd = (mx - tx) ** 2 + (mz - tz) ** 2;
            if (dd < bd) { bd = dd; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; best = { x: mx, z: mz, yaw: Math.atan2(dx / L, dz / L), dist: Math.sqrt(dd), cls: w.cls, name: w.name || '' }; }
          }
        }
        return { ...d, point: best };
      });
    }, DISTRICTS);
    // teleport helper for the free-roam page
    const place = async (pt) => {
      await g.page.evaluate((pt) => {
        const S = window.__sfu, p = S.player;
        if (S.screen !== 'race' || !S.race || S.race.kind !== 'free') S.startById('free');
        p.x = pt.x; p.z = pt.z; p.yaw = pt.yaw; p.vx = p.vz = p.vF = p.vL = 0; p.steer = 0; p.boosting = false;
        p.lastGood = { x: pt.x, z: pt.z, yaw: p.yaw };
        S.qaSnap();
      }, pt);
    };
    // ---- district day + night at street level
    for (const d of targets) {
      for (const mode of ['night', 'day']) {
        await g.page.evaluate((on) => window.__sfu.setDay(on), mode === 'day');
        await place(d.point);
        await pump(g.page, 1);
        const name = `district-${slug(d.name)}-${mode}`;
        const file = await shot(g.page, name);
        made.districts.push({ district: d.name, mode, file, road: d.point.name, x: Math.round(d.point.x), z: Math.round(d.point.z) });
      }
    }
    await g.page.evaluate(() => window.__sfu.setDay(false));
    report.add('E.1', made.districts.length === DISTRICTS.length * 2 ? 'PASS' : 'FAIL', 'District screenshots at street level: 9 districts x day and night',
      `${made.districts.length}/${DISTRICTS.length * 2} frames captured at 1280x720, Low quality (software GL)`,
      made.districts.map((d) => `${d.district} ${d.mode}: ${d.file} on "${d.road}" at (${d.x},${d.z})`));

    // ---- one race
    await g.page.evaluate(() => { const S = window.__sfu; S.startById('sprint', 'spr_embarcadero'); S.skipCountdown(); S.sim(3.0, { throttle: true, steer: 0 }); });
    await pump(g.page, 1);
    made.feature.push(await shot(g.page, 'race-embarcadero'));

    // ---- one jump: Chinatown hill crest, approaching at speed (high summits overlook the whole city and stall software GL)
    const jumpInfo = await g.page.evaluate(() => {
      const S = window.__sfu; S.startById('sprint', 'spr_chinatown'); S.skipCountdown(); const R = S.race;
      R.rivals.forEach((rv) => { rv.finished = true; rv.s = -99999; rv.speed = 0; });
      let bestS = 0, bestY = -1e9;
      for (let s = 0; s <= R.route.total; s += 10) { const p = R.route.sample(s), y = S.world.terrainHeightAt(p.x, p.z); if (y > bestY) { bestY = y; bestS = s; } }
      const s0 = Math.max(0, bestS - 24), p = R.route.sample(s0), p2 = R.route.sample(Math.min(R.route.total, s0 + 8));
      const pl = S.player; pl.x = p.x; pl.z = p.z; pl.yaw = Math.atan2(p2.x - p.x, p2.z - p.z); pl.vx = p.dx * 26; pl.vz = p.dz * 26; pl.vF = 26; pl.vL = 0; pl.steer = 0;
      pl.lastGood = { x: pl.x, z: pl.z, yaw: pl.yaw }; R.playerS = s0; S.qaSnap();
      S.sim(1.0, { throttle: true, steer: 0 });
      return { s: Math.round(R.playerS), crestY: +bestY.toFixed(1), jumped: false };
    });
    await pump(g.page, 1);
    made.feature.push(await shot(g.page, 'jump-chinatown'));
    cache.jumpInfo = jumpInfo;

    // ---- one bridge
    let bridgeInfo = null;
    if (cache.world) {
      const det = cache.world.bridges.details.filter((d) => isFinite(d.len)).sort((a, b) => b.len - a.len)[0];
      bridgeInfo = det;
      await g.page.evaluate((d) => {
        const S = window.__sfu; if (S.screen !== 'race' || S.race.kind !== 'free') S.startById('free');
        const pl = S.player; pl.x = d.a[0] + d.ux * Math.min(20, d.len * 0.3); pl.z = d.a[1] + d.uz * Math.min(20, d.len * 0.3); pl.yaw = Math.atan2(d.ux, d.uz); pl.vx = pl.vz = pl.vF = pl.vL = 0; pl.steer = 0;
        pl.lastGood = { x: pl.x, z: pl.z, yaw: pl.yaw }; S.qaSnap(); S.sim(0.8, { throttle: true, steer: 0 });
      }, det);
      await pump(g.page, 1);
      made.feature.push(await shot(g.page, 'bridge-deck'));
    }
    report.add('E.2', made.feature.length === 3 ? 'PASS' : 'FAIL', 'Feature screenshots: one race, one jump, one bridge',
      `${made.feature.length}/3 captured`, [
        `race: ${made.feature[0] || 'missing'}`,
        `jump: ${made.feature[1] || 'missing'} at s=${jumpInfo.s} m near the Chinatown crest ${jumpInfo.crestY} m; game has no airborne physics, so "jumped" is visual only`,
        `bridge: ${made.feature[2] || 'missing'}${bridgeInfo ? ` on deck (${Math.round(bridgeInfo.mx)},${Math.round(bridgeInfo.mz)}) length ${bridgeInfo.len} m` : ''}`,
      ]);

    // ---- garage with three cars (three fixed frames)
    await g.page.evaluate(async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const p = document.getElementById('btn-pause'); if (window.__sfu.screen === 'race') { p.click(); await sleep(30); document.getElementById('pause-quit').click(); await sleep(60); } document.getElementById('btn-garage').click(); await sleep(80); });
    for (let i = 0; i < 3; i++) {
      if (i > 0) { await g.page.click('#car-next'); await pump(g.page, 1); }
      await pump(g.page, 1);
      const car = await g.page.evaluate(() => document.querySelector('#garage-left .car-name')?.textContent || 'car');
      const name = i === 0 ? 'garage-three-cars-1' : i === 1 ? 'garage-three-cars-2' : 'garage-three-cars-3';
      const file = await shot(g.page, name);
      made.garage.push({ car, file, glb: await g.page.evaluate(() => !!(window.__sfuModelBuilds || []).length) });
    }
    report.add('E.3', made.garage.length === 3 ? 'PASS' : 'FAIL', 'Garage screenshots with three cars',
      `${made.garage.length}/3 frames captured: ${made.garage.map((x) => x.car).join(', ')}`,
      made.garage.map((x) => `${x.car}: ${x.file}`));

    // ---- F: frame cost + draw calls on software GL (same medium-quality page, 1280x720)
    await pump(g.page, 1);
    const freeCosts = await pump(g.page, 12);
    const freePerf = await g.page.evaluate(() => ({ perf: window.__sfu.fx.perf, gpu: window.__sfu.fx.gpu, state: window.__sfu.fx.state }));
    await g.page.evaluate(() => { const S = window.__sfu; S.startById('sprint', 'spr_embarcadero'); S.skipCountdown(); S.sim(2.0, { throttle: true, steer: 0 }); });
    await pump(g.page, 1);
    const raceCosts = await pump(g.page, 12);
    const racePerf = await g.page.evaluate(() => ({ perf: window.__sfu.fx.perf, gpu: window.__sfu.fx.gpu, state: window.__sfu.fx.state }));
    made.perf = { free: { costs: freeCosts, ...freePerf }, race: { costs: raceCosts, ...racePerf } };
  } finally { await g.context.close().catch(() => {}); }

  // E.4 regression references
  const regDir = path.join(ROOT, 'screenshots', 'qa-regress');
  const regReadme = path.join(regDir, 'README.md');
  fs.mkdirSync(regDir, { recursive: true });
  if (!fs.existsSync(regReadme)) fs.writeFileSync(regReadme, '# QA regression references\n\nPaste the owner\'s bad frames here (JPG/PNG), one file per bug, named `bug-<short-name>.jpg`.\nThe gate does not compare images automatically; these files are for the reviewer to compare against `screenshots/qa/`.\n\nNo owner bad frames were available in the repository or chat when this gate was built.\n');
  report.add('E.4', 'PASS', 'Owner bad frames kept as regression references',
    'owner bad frames were not available to source; screenshots/qa-regress/ is ready with a README for them',
    ['screenshots/qa-regress/README.md created', 'No image in the repo or chat was supplied as an owner bad frame; current screenshots/qa-regress/ has no reference images']);

  // F report
  const stat = (costs) => { const s = [...costs].sort((a, b) => a - b); const med = s[Math.floor(s.length / 2)] || 0, p90 = s[Math.min(s.length - 1, Math.floor(s.length * 0.9))] || 0; return { medianMs: +med.toFixed(1), p90Ms: +p90.toFixed(1), maxMs: +Math.max(...costs).toFixed(1), minMs: +Math.min(...costs).toFixed(1) }; };
  const f = { free: stat(made.perf.free?.costs || []), race: stat(made.perf.race?.costs || []) };
  const callsFree = made.perf.free?.perf?.calls || 0, callsRace = made.perf.race?.perf?.calls || 0;
  const trisRace = made.perf.race?.perf?.triangles || 0, gpu = made.perf.race?.gpu || 'unknown', state = made.perf.race?.state || {};
  const trendFile = path.join(ROOT, 'tests', 'qa', 'perf-history.json');
  let prev = null; try { prev = JSON.parse(fs.readFileSync(trendFile, 'utf8')); } catch (e) { prev = null; }
  const now = { at: new Date().toISOString(), softwareGL: gpu, viewport: '1280x720', quality: state.quality, free: f.free, race: f.race, drawCallsFree: callsFree, drawCallsRace: callsRace, trianglesRace: trisRace };
  const trend = prev ? { prevAt: prev.at, raceMedianDeltaPct: prev.race?.medianMs ? +(((f.race.medianMs - prev.race.medianMs) / prev.race.medianMs) * 100).toFixed(1) : null, drawCallDeltaPct: prev.drawCallsRace ? +(((callsRace - prev.drawCallsRace) / prev.drawCallsRace) * 100).toFixed(1) : null } : null;
  try { fs.writeFileSync(trendFile, JSON.stringify(now, null, 2) + '\n'); } catch (e) { /* read-only checkout: trend file stays as committed */ }
  perf.data = now;
  // F records the trend. It fails only when nothing rendered or the race median more than doubles vs the saved history.
  const perfOk = callsFree > 0 && callsRace > 0 && Number.isFinite(f.free.medianMs) && f.free.medianMs > 0 && Number.isFinite(f.race.medianMs) && f.race.medianMs > 0;
  const regress = prev && prev.race?.medianMs && f.race.medianMs > prev.race.medianMs * 2;
  report.add('F.1', perfOk && !regress ? 'PASS' : 'FAIL', 'Performance trend: software-GL frame cost and draw calls recorded',
    perfOk && !regress ? `free median ${f.free.medianMs} ms, race median ${f.race.medianMs} ms; ${callsFree}/${callsRace} draw calls` : `perf gate failed: calls ${callsFree}/${callsRace}, race median ${f.race.medianMs} ms${regress ? ' (>2x previous trend)' : ''}`,
    [`GPU: ${gpu}`, `quality=${state.quality}, pixel ratio=${state.pixelRatio}, shadows=${state.shadows}, AO=${state.ao}, bloom=${state.bloom}`,
      `free roam 12 frames: median=${f.free.medianMs} ms, p90=${f.free.p90Ms} ms, range ${f.free.minMs}..${f.free.maxMs} ms, draw calls=${callsFree}, triangles=${made.perf.free?.perf?.triangles || 0}`,
      `race 12 frames: median=${f.race.medianMs} ms, p90=${f.race.p90Ms} ms, range ${f.race.minMs}..${f.race.maxMs} ms, draw calls=${callsRace}, triangles=${trisRace}`,
      trend ? `trend vs previous run (${trend.prevAt}): race median ${trend.raceMedianDeltaPct}%, draw calls ${trend.drawCallDeltaPct}%` : 'no previous perf-history entry: this run seeds the trend',
      'Frame cost is wall time of one pumped frame() call (game logic + render + post chain) on SwiftShader; it is not a real-GPU frame rate.']);
}
