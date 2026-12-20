// Run: npm i --no-save playwright && npx playwright install chromium && node tests/phase1-checkpoints.mjs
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
const runs = await p.evaluate(() => [...window.__sfu.SPRINTS.map(s=>['sprint',s.id]), ...window.__sfu.RIVALS.map(r=>['rival',r.id]), ['checkpoint', window.__sfu.CHECKPOINTS[0].id], ['free','x']]);
const list = await p.evaluate(()=>({
  sprints: window.__sfu.SPRINTS.map(s=>s.id), rivals: window.__sfu.RIVALS.map(r=>r.id), cps: window.__sfu.CHECKPOINTS.map(c=>c.id),
}));
const cases = [...list.sprints.map(id=>['sprint',id]), ...list.rivals.map(id=>['rival',id]), ...list.cps.map(id=>['checkpoint',id])];
let pass=0, fail=0; const results=[];
for (const [kind,id] of cases) {
  const r = await p.evaluate(async ({kind,id}) => {
    const S = window.__sfu; S.startById(kind,id);
    if (S.screen !== 'race') return { ok:false, why:'screen='+S.screen };
    const vis0 = S.vis && S.vis.v; const paused = S.paused;
    const R = S.race; const cps = R.cps.map(c=>({x:c.x,z:c.z,finish:c.finish}));
    // keep rivals parked at the grid so this test measures checkpoints only, not rival bumps
    R.rivals.forEach(rv => { rv.finished = true; rv.s = -2000; });
    // geometry checks for every checkpoint
    const badGeo = [];
    for (let i=0;i<cps.length;i++) {
      const c = cps[i];
      const onRoad = S.world.onStreet(c.x, c.z, -1.5);
      const hit = S.world.collideCircle(c.x, c.z, 2.5).hit;
      // lateral points across the gate drive line
      const s0 = R.route.sample(R.cps[i].s); const lx = s0.dz, lz = -s0.dx;
      let latHit = false;
      for (const o of [-5,-2.5,2.5,5]) if (S.world.collideCircle(c.x + lx*o, c.z + lz*o, 1.4).hit) latHit = true;
      if (!onRoad || hit || latHit) badGeo.push({ i, x:Math.round(c.x), z:Math.round(c.z), onRoad, hit, latHit });
    }
    // drive through each checkpoint in order
    let missed = [], minKmh = 999, nan = false;
    for (let i=0;i<R.cps.length;i++) {
      if (S.race.state === 'done') break;
      const cp = R.cps[i];
      // start 14 m before the gate along the route tangent, aimed at the gate
      const back = 14 / Math.max(0.2, R.route.sample(Math.max(0, cp.s - 1)).dx * R.route.sample(Math.max(0, cp.s - 1)).dx + R.route.sample(Math.max(0, cp.s - 1)).dz * R.route.sample(Math.max(0, cp.s - 1)).dz);
      // place at s = cp.s - 14 exactly
      const bp = R.route.sample(Math.max(0, cp.s - 14));
      let dx = cp.x - bp.x, dz = cp.z - bp.z; const L = Math.hypot(dx, dz) || 1; dx/=L; dz/=L;
      S.player.x = bp.x; S.player.z = bp.z; S.player.yaw = Math.atan2(dx, dz);
      S.player.vx = dx*16; S.player.vz = dz*16; S.player.vF = 16; S.player.vL = 0; S.player.steer = 0;
      S.player.lastGood = { x: bp.x, z: bp.z, yaw: S.player.yaw };
      const st = S.sim(1.25, { throttle: true });
      if (!isFinite(st.x) || !isFinite(st.kmh)) nan = true;
      if (R.cps[i].finish) { if (S.race && S.race.state !== 'done') missed.push(i); }
      else if (S.race.nextCp <= i) missed.push(i);
    }
    await new Promise(r => setTimeout(r, 250));
    const screenAfter = S.screen;
    const bonus = S.race && S.race.state === 'done' ? null : null;
    // leave the race
    if (S.screen === 'race') { document.getElementById('pause-quit') && document.getElementById('btn-pause').click(); await new Promise(r=>setTimeout(r,120)); document.getElementById('pause-quit').click(); }
    else if (S.screen === 'results') { const btn = [...document.querySelectorAll('#res-buttons .btn')].find(x=>/HUB/i.test(x.textContent)); if (btn) btn.click(); }
    await new Promise(r => setTimeout(r, 200));
    return { ok: vis0 && !paused && badGeo.length===0 && missed.length===0 && !nan && screenAfter==='results', cps: R.cps.length, vis0, paused, badGeo: badGeo.slice(0,4), missed, nan, screenAfter, backMenu: S.screen };
  }, {kind,id});
  if (r.ok) pass++; else fail++;
  results.push([kind,id,r]);
  console.log((r.ok?'PASS':'FAIL'), kind, id, 'cps', r.cps, 'badGeo', JSON.stringify(r.badGeo), 'missed', JSON.stringify(r.missed), 'endScreen', r.screenAfter, 'back', r.backMenu);
}
console.log('SUMMARY pass', pass, 'fail', fail, 'errors', errs.length, errs.slice(0,5));
await b.close();

if (fail || errs.length) { console.log('FAIL'); process.exit(1); }
