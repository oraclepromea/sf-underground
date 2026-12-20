// Run: npm i --no-save playwright && npx playwright install chromium && node tests/phase1-hills.mjs
// Needs the built game (game.js) and opens index.html straight from file://.
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(root, 'index.html')).href;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:480,height:270}}); p.setDefaultTimeout(180000);
const errs=[]; p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text());});
await p.goto(URL,{waitUntil:'load'}); for(let i=0;i<120;i++){ if(await p.evaluate(()=>window.__sfuReady)) break; await p.waitForTimeout(500); }
const r = await p.evaluate(async () => { try {
  const S = window.__sfu; const out = {};
  // 1. height profile of the three steep routes
  out.profiles = {};
  for (const [name, id] of [['Lombard','spr_lombard'],['Twin Peaks','spr_twinpeaks'],['North Beach (Russian Hill)','spr_northbeach']]) {
    const R = S.ROUTES[S.SPRINTS.find(s => s.id === id).route]; const pts = R.pts;
    let mn = 1e9, mx = -1e9, steep = 0, n = 0;
    for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1]; const L = Math.hypot(x2 - x1, z2 - z1); if (L < 3) continue; const h1 = S.world.terrainHeightAt(x1, z1), h2 = S.world.terrainHeightAt(x2, z2); mn = Math.min(mn, h1, h2); mx = Math.max(mx, h1, h2); const grade = Math.abs(h2 - h1) / L; if (grade > 0.08) steep++; n++; }
    out.profiles[name] = { minH: +mn.toFixed(1), maxH: +mx.toFixed(1), steepSections: steep, sections: n };
  }
  // 2. drive on Lombard and Twin Peaks with a steering controller; check the car stays on the ground and keeps moving
  out.drives = {};
  for (const [name, id] of [['Lombard','spr_lombard'],['Twin Peaks','spr_twinpeaks']]) {
    S.startById('sprint', id); const R = S.race; R.rivals.forEach(rv => { rv.finished = true; rv.s = -4000; });
    const route = R.route; let prevS = 0, minKmh = 999, maxGroundErr = 0, stuck = 0, iter = 0, resets = 0;
    for (iter = 0; iter < 900; iter++) {
      if (S.race.state === 'done') break;
      const s = R.playerS; if (s < prevS - 6) resets++; prevS = Math.max(prevS, s);
      const tgt = route.sample(Math.min(route.total, s + 14 + Math.abs(S.player.vF) * 0.35));
      let want = Math.atan2(tgt.x - S.player.x, tgt.z - S.player.z);
      let d = want - S.player.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const steer = Math.max(-1, Math.min(1, -d * 2.2));
      const st = S.sim(0.1, { throttle: true, steer });
      if (!isFinite(st.x) || !isFinite(st.kmh)) { out.drives[name] = { nan: true, iter }; break; }
      minKmh = Math.min(minKmh, st.kmh);
      if (st.kmh < 3 && iter > 20) stuck++;
      const vy = S.vis.y, gy = S.world.terrainHeightAt(S.player.x, S.player.z);
      maxGroundErr = Math.max(maxGroundErr, Math.abs(vy - gy));
      if (R.nextCp >= R.cps.length) break;
    }
    out.drives[name] = { endedS: Math.round(R.playerS), total: Math.round(route.total), nextCp: R.nextCp, cps: R.cps.length, state: S.race.state, iters: iter, minKmh: +minKmh.toFixed(1), maxGroundErr: +maxGroundErr.toFixed(2), stuckFrames: stuck, resets, y: +S.vis.y.toFixed(2), ground: +S.world.terrainHeightAt(S.player.x, S.player.z).toFixed(2), vis: !!(S.vis && S.vis.v) };
    if (S.screen === 'results') { const btn = [...document.querySelectorAll('#res-buttons .btn')].find(x=>/HUB/i.test(x.textContent)); if (btn) btn.click(); }
    else { document.getElementById('btn-pause').click(); await new Promise(r=>setTimeout(r,80)); if (document.getElementById('pause-quit')) document.getElementById('pause-quit').click(); }
    await new Promise(r=>setTimeout(r,150));
  }
  // 3. safety net: teleport into the bay, and corrupt x to NaN
  S.startById('free'); await new Promise(r=>setTimeout(r,150));
  S.sim(0.4, { throttle: true });
  const good = { x: S.player.x, z: S.player.z };
  let water = null; for (let x = 200; x <= 1200 && !water; x += 100) for (let z = -3800; z <= -3000; z += 100) { if (S.world.terrainHeightAt(x, z) < -2) { water = [x, z]; break; } }
  S.player.x = water[0]; S.player.z = water[1]; S.sim(0.1, { throttle: true });
  const backWater = { x: S.player.x, z: S.player.z };
  const good2 = { x: S.player.x, z: S.player.z };
  S.player.x = NaN; S.player.z = NaN; S.sim(0.1, { throttle: true });
  const backNaN = { x: S.player.x, z: S.player.z, ok: isFinite(S.player.x) && isFinite(S.player.z) };
  out.safety = { waterAt: water, good: [Math.round(good.x), Math.round(good.z)], afterWater: [Math.round(backWater.x), Math.round(backWater.z)], returnedWater: Math.hypot(backWater.x - good.x, backWater.z - good.z) < 6, afterNaN: [Math.round(backNaN.x), Math.round(backNaN.z)], nanFixed: backNaN.ok, returnedNaN: Math.hypot(backNaN.x - good2.x, backNaN.z - good2.z) < 6 };
  return out;
 } catch (e) { return { err: e.stack }; }
});
console.log(JSON.stringify(r, null, 1));
console.log('ERRORS', errs.length, errs.slice(0,5));
await b.close();
