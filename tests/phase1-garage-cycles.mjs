// Run: npm i --no-save playwright && npx playwright install chromium && node tests/phase1-garage-cycles.mjs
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
// ---------- A: start / quit / restart 10 times
const cyc = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = ms => new Promise(r => setTimeout(r, ms));
  const base = S.world.scene.children.length; const log = [];
  for (let i = 0; i < 10; i++) {
    S.startById('sprint', 'spr_market'); await sleep(120);
    const a = { screen: S.screen, vis: !!(S.vis && S.vis.v), paused: S.paused, state: S.race && S.race.state, cd: S.race && S.race.countdown };
    const st1 = S.sim(0.35, { throttle: true });
    document.getElementById('btn-pause').click(); await sleep(120);
    const pz = { paused: S.paused, pauseHidden: document.getElementById('pause').classList.contains('hidden') };
    document.getElementById('pause-restart').click(); await sleep(150);
    const rr = S.race; const p0 = rr && rr.route ? rr.route.sample(0) : null;
    const r2 = { screen: S.screen, paused: S.paused, state: rr && rr.state, vis: !!(S.vis && S.vis.v), distStart: p0 ? Math.round(Math.hypot(S.player.x - p0.x, S.player.z - p0.z)) : -1, cd: rr && rr.countdown };
    const st2 = S.sim(0.5, { throttle: true });
    document.getElementById('btn-pause').click(); await sleep(120);
    document.getElementById('pause-quit').click(); await sleep(200);
    const q = { screen: S.screen, raceNull: !S.race, scene: S.world.scene.children.length };
    log.push({ i, a, run1: st1.kmh > 1, pz, r2, run2: st2.kmh > 1, q });
  }
  return { base, end: S.world.scene.children.length, log };
});
let cycOk = true; for (const c of cyc.log) { const ok = c.a.screen==='race'&&c.a.vis&&!c.a.paused&&c.a.state==='countdown'&&c.a.cd>0&&c.run1&&c.pz.paused&&!c.pz.pauseHidden&&c.r2.screen==='race'&&!c.r2.paused&&c.r2.state==='countdown'&&c.r2.vis&&c.r2.distStart<=5&&c.run2&&c.q.screen==='menu'&&c.q.raceNull; if (!ok) { cycOk=false; console.log('CYCLE FAIL', JSON.stringify(c)); } }
console.log('CYCLES 10x', cycOk?'PASS':'FAIL', 'scene children base', cyc.base, 'end', cyc.end);
// ---------- B: garage loop
const g1 = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = ms => new Promise(r => setTimeout(r, ms)); const $ = id => document.getElementById(id);
  S.grant(300000); $('btn-garage').click(); await sleep(200);
  const out = { screen: S.screen };
  const id0 = S.save.carId; out.startCar = id0; out.cash0 = S.save.cash;
  $('car-next').click(); await sleep(80);
  const buyBtn = $('btn-buy-car'); out.buyBtnText = buyBtn && buyBtn.textContent; out.locked = buyBtn ? buyBtn.disabled : null;
  const cardName = document.querySelector('#garage-left .car-name').textContent;
  buyBtn.click(); await sleep(120);
  const id1 = S.save.carId; out.boughtCar = id1; out.boughtName = cardName; out.owned1 = !!(S.save.cars[id1] && S.save.cars[id1].owned); out.cash1 = S.save.cash;
  out.afterSwitchBack = S.save.carId;
  return out;
});
// simpler robust switching: use car-next clicks with known order
const g2 = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = ms => new Promise(r => setTimeout(r, ms)); const $ = id => document.getElementById(id);
  const cars = S.CARS.map(c => c.id); const out = {};
  const goto = async (id) => { for (let n = 0; n < cars.length * 2; n++) { // current index from title
      const idx = window.__garageIdx; break; } };
  // find by clicking next until btn-drive-car or title changes; track via save state? title names
  const curName = () => document.querySelector('#garage-left .car-name').textContent;
  const names = {}; for (const c of S.CARS) names[c.name] = c.id;
  const target = cars[0]; const targetName = S.CARS[0].name;
  for (let n = 0; n < 20 && curName() !== targetName; n++) { $('car-next').click(); await sleep(40); }
  out.atStarterName = curName(); out.driveBtnStarter = !!$('btn-drive-car');
  if ($('btn-drive-car')) { $('btn-drive-car').click(); await sleep(100); }
  out.carAfterDriveStarter = S.save.carId; out.carIsStarter = S.save.carId === target;
  // now switch back to the bought car (next car)
  $('car-next').click(); await sleep(80);
  out.atSecondName = curName(); out.driveBtnSecond = !!$('btn-drive-car');
  if ($('btn-drive-car')) { $('btn-drive-car').click(); await sleep(100); }
  out.carAfterDriveSecond = S.save.carId; out.nameSecond = curName();
  // buy every upgrade for the currently selected (owned) car
  const id = S.save.carId; const entry = S.save.cars[id]; out.car = id;
  // highest option of every category, all finishes, all paints, all neons
  const clickAll = async (sel) => { for (const b of [...document.querySelectorAll(sel)]) { b.click(); await sleep(25); } };
  const cashBefore = S.save.cash;
  // upgrades: click highest val per key repeatedly until it stays max
  for (const cat of ['engine','turbo','exhaust','spoiler','kit','rims','nitrous','tint']) {
    for (let n = 0; n < 6; n++) { const bs = [...document.querySelectorAll(`[data-key="${cat}"]`)]; if (!bs.length) break; const last = bs[bs.length - 1]; if (last.classList.contains('on')) break; last.click(); await sleep(40); }
  }
  for (let n = 0; n < 6; n++) { const bs = [...document.querySelectorAll('[data-finish]')]; if (bs.length && bs[bs.length - 1].classList.contains('on')) break; if (bs.length) { bs[bs.length - 1].click(); await sleep(40); } }
  for (const b of [...document.querySelectorAll('[data-neon]')]) { if (b.dataset.neon) { b.click(); await sleep(40); break; } }
  for (const b of [...document.querySelectorAll('[data-paint]')]) { b.click(); await sleep(25); }
  out.cashSpent = cashBefore - S.save.cash;
  out.entry = JSON.parse(JSON.stringify(S.save.cars[id]));
  out.saveCash = S.save.cash; out.carId = S.save.carId;
  // stats shown
  out.statText = document.querySelector('#garage-left .stats').textContent.replace(/\s+/g, ' ').trim().slice(0, 200);
  out.raw = localStorage.getItem('sf-underground-save-v1');
  document.querySelector('#garage .btn-back').click(); await sleep(150);
  out.screenAfterBack = S.screen;
  return out;
});
console.log('GARAGE part1', JSON.stringify({ screen: g1.screen, startCar: g1.startCar, buyBtnText: g1.buyBtnText, locked: g1.locked, boughtCar: g1.boughtCar, boughtName: g1.boughtName, owned1: g1.owned1, cashDelta: g1.cash0 - g1.cash1 }));
console.log('GARAGE part2', JSON.stringify({ atStarterName: g2.atStarterName, driveBtnStarter: g2.driveBtnStarter, carIsStarter: g2.carIsStarter, driveBtnSecond: g2.driveBtnSecond, nameSecond: g2.nameSecond, carAfterDriveSecond: g2.carAfterDriveSecond, car: g2.car, cashSpent: g2.cashSpent, entry: g2.entry, statText: g2.statText, screenAfterBack: g2.screenAfterBack }));
// reload page and check persistence
await p.reload({ waitUntil: 'load' }); for(let i=0;i<120;i++){ if(await p.evaluate(()=>window.__sfuReady)) break; await p.waitForTimeout(500); }
const g3 = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = ms => new Promise(r => setTimeout(r, ms)); const $ = id => document.getElementById(id);
  const out = { carId: S.save.carId, cash: S.save.cash, entry: JSON.parse(JSON.stringify(S.save.cars[S.save.carId])), raw: localStorage.getItem('sf-underground-save-v1') };
  $('btn-garage').click(); await sleep(200);
  out.garageCar = document.querySelector('#garage-left .car-name').textContent; out.tag = document.querySelector('#garage-left .car-action').textContent.trim();
  out.garageCash = $('garage-cash').textContent;
  out.onChips = [...document.querySelectorAll('#garage-right .chip-opt.on')].map(b => (b.dataset.key ? b.dataset.key + '=' + b.dataset.val : b.dataset.finish ? 'finish=' + b.dataset.finish : b.dataset.neon ? 'neon' : '?'));
  out.onPaint = document.querySelector('#garage-right .swatch.on')?.dataset.paint;
  // start free roam and confirm stats carry
  document.querySelector('#garage .btn-back').click(); await sleep(100);
  S.startById('free'); await sleep(150); S.sim(0.3, { throttle: true });
  out.freeTop = Math.round(S.player.stats.topSpeed); out.freeAccel = +S.player.stats.accel.toFixed(1);
  return out;
});
console.log('AFTER RELOAD', JSON.stringify({ carId: g3.carId, cash: g3.cash, entry: g3.entry, garageCar: g3.garageCar, tag: g3.tag, garageCash: g3.garageCash, onChips: g3.onChips, onPaint: g3.onPaint, freeTop: g3.freeTop, freeAccel: g3.freeAccel, saveMatch: g2.raw === g3.raw }));
console.log('ERRORS', errs.length, errs.slice(0,5));
await b.close();
