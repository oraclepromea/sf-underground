// P0-3: Phase 1 regressions: routes stay on roads, checkpoints trigger only in order, car visual sits above the road,
// garage buy / upgrade / reload keeps state.
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open({ width: 960, height: 540 });
const r = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const $ = (id) => document.getElementById(id);
  const out = {};
  // -- route on road: every 20 m sample of every sprint route is on a street
  let offRoad = 0, routeSamples = 0, routes = 0;
  for (const sp of S.SPRINTS) {
    routes++;
    S.startById('sprint', sp.id); await sleep(30);
    const R = S.race; if (!R || !R.route) { offRoad += 999; continue; }
    const step = Math.max(5, R.route.total / 220);
    for (let s = 0; s < R.route.total; s += step) { const q = R.route.sample(s); routeSamples++; if (!S.world.onStreet(q.x, q.z, 2.2)) offRoad++; }
    // leave race
    if (S.screen === 'race') { $('btn-pause').click(); await sleep(40); $('pause-quit').click(); await sleep(40); }
  }
  out.route = { routes, routeSamples, offRoad };
  out.routeOk = routes === S.SPRINTS.length && offRoad === 0;
  // -- checkpoints are trigger-only: driving past a later gate does not count it; only the next gate triggers
  S.startById('sprint', S.SPRINTS[0].id); await sleep(40);
  const R = S.race; const cps = R.cps;
  R.rivals.forEach((rv) => { rv.finished = true; rv.s = -2000; });
  // put the car at CP 2 (skipping CP 0 and 1): nextCp must not advance
  const cp2 = cps[2], bp = R.route.sample(Math.max(0, cp2.s - 12));
  let dx = cp2.x - bp.x, dz = cp2.z - bp.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  Object.assign(S.player, { x: bp.x, z: bp.z, yaw: Math.atan2(dx, dz), vx: dx * 18, vz: dz * 18, vF: 18, vL: 0, steer: 0 });
  S.player.lastGood = { x: bp.x, z: bp.z, yaw: S.player.yaw };
  const before = S.race.nextCp;
  S.sim(1.0, { throttle: true });
  const skipped = S.race.nextCp;
  // now hit CP 0 properly: it must advance
  const cp0 = cps[0], b0 = R.route.sample(Math.max(0, cp0.s - 12));
  dx = cp0.x - b0.x; dz = cp0.z - b0.z; const L0 = Math.hypot(dx, dz) || 1; dx /= L0; dz /= L0;
  Object.assign(S.player, { x: b0.x, z: b0.z, yaw: Math.atan2(dx, dz), vx: dx * 18, vz: dz * 18, vF: 18, vL: 0, steer: 0 });
  S.player.lastGood = { x: b0.x, z: b0.z, yaw: S.player.yaw };
  S.sim(1.0, { throttle: true });
  const after = S.race.nextCp;
  // car visual above road in race
  const dy = S.visRaw.position.y - S.surfaceHeight(S.player.x, S.player.z);
  out.trigger = { before, skipped, after, dy: +dy.toFixed(3) };
  out.triggerOk = before === 0 && skipped === 0 && after >= 1 && dy > -0.05 && dy < 0.4;
  if (S.screen === 'race') { $('btn-pause').click(); await sleep(40); $('pause-quit').click(); await sleep(80); }
  // -- garage: buy a car, buy an upgrade, reload, values persist
  S.grant(60000);
  $('btn-garage').click(); await sleep(120);
  const nameOf = () => document.querySelector('#garage-left .car-name').textContent;
  const target = S.CARS[1].name; let guard = 0;
  while (nameOf() !== target && guard++ < 20) { $('car-next').click(); await sleep(30); }
  const cash0 = S.save.cash;
  $('btn-buy-car').click(); await sleep(80);
  const bought = S.save.carId;
  out.buy = { target, bought, cashSpent: cash0 - S.save.cash, owned: !!(S.save.cars[bought] && S.save.cars[bought].owned) };
  out.buyOk = out.buy.owned && out.buy.cashSpent > 0;
  // highest spoiler chip for the owned car
  const spChips = [...document.querySelectorAll('[data-key="spoiler"]')];
  const maxSpoiler = Number(spChips[spChips.length - 1].dataset.val);
  spChips[spChips.length - 1].click(); await sleep(60);
  const entry = JSON.parse(JSON.stringify(S.save.cars[bought]));
  out.upgrade = { spoiler: entry.mods.spoiler, expected: maxSpoiler };
  out.upgradeOk = maxSpoiler > 0 && entry.mods.spoiler === maxSpoiler;
  const rawSave = localStorage.getItem('sf-underground-save-v1');
  return { ...out, saveCashAfter: S.save.cash, expectedSpoiler: maxSpoiler, rawSave: rawSave ? rawSave.length : 0 };
});
// reload and verify persistence
await p.reload({ waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await p.evaluate(() => window.__sfuReady)) break; await p.waitForTimeout(500); }
const r2 = await p.evaluate(() => {
  const S = window.__sfu; const car = S.CARS[1].id; const e = S.save.cars[car];
  return { carId: S.save.carId, owned: !!(e && e.owned), spoiler: e ? e.mods.spoiler : -1, cash: S.save.cash };
});
await close();
const persistOk = r2.carId === r.buy.bought && r2.owned && r2.spoiler === r.expectedSpoiler && r2.cash === r.saveCashAfter;
report('P0-3', [
  { ok: r.routeOk && errs.length === 0, msg: 'routes stay on roads', info: r.route },
  { ok: r.triggerOk, msg: 'checkpoints trigger only in order and car stays above road', info: r.trigger },
  { ok: r.buyOk && r.upgradeOk, msg: 'garage buy and upgrade work', info: { buy: r.buy, upgrade: r.upgrade } },
  { ok: persistOk, msg: 'garage state survives reload', info: r2 },
], errs);
