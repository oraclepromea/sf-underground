// Phase 5 world test: real DEM hills, jump ramps, airborne physics, landmarks, Treasure Island / Oakland roads,
// and headless screenshots (Twin Peaks, Russian Hill, Lombard, Bay Bridge approach, wet night street, airborne jump).
// Run: node tests/phase5-world.mjs   (needs npm i --no-save playwright && npx playwright install chromium)
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(root, 'index.html')).href;
const SHOT = path.join(root, 'screenshots') + path.sep;
const LL = (lat, lon) => [(lon + 122.42) * 87977.915, -(lat - 37.785) * 110540];

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.setDefaultTimeout(240000);
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await p.goto(URL, { waitUntil: 'load' });
await p.waitForFunction(() => window.__sfuReady === true, null, { timeout: 240000 });
await p.waitForTimeout(1500);

const res = await p.evaluate(async (LLs) => {
  const S = window.__sfu, out = {};
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const LL = (lat, lon) => [(lon + 122.42) * 87977.915, -(lat - 37.785) * 110540];
  // ---- 1. real hills: summit and Lombard St heights
  const at = (lat, lon) => LL(lat, lon);
  const H = (lat, lon) => { const [x, z] = at(lat, lon); return +S.world.terrainHeightAt(x, z).toFixed(1); };
  out.hills = { russianHill: H(37.8012, -122.4192), nobHill: H(37.7930, -122.4138), telegraph: H(37.8024, -122.4058), twinPeaks: H(37.7545, -122.4475), potrero: H(37.7600, -122.4005), pacHeights: H(37.7925, -122.4350), lombardHyde: H(37.8021, -122.4193), lombardLeavenworth: H(37.8021, -122.4170), oceanBeach: H(37.7550, -122.5080), bayWater: H(37.8100, -122.3600) };
  // Lombard St grade (Hyde St -> Leavenworth St, the crooked block)
  { const a = at(37.8021, -122.4193), b2 = at(37.8021, -122.4170); out.hills.lombardGrade = +Math.abs(S.world.terrainHeightAt(b2[0], b2[1]) - S.world.terrainHeightAt(a[0], a[1])) .toFixed(1) + ' m over ' + Math.round(Math.hypot(b2[0] - a[0], b2[1] - a[1])) + ' m'; }
  // ---- 2. jumps and extra roads
  out.jumps = S.JUMPS.map((j) => ({ name: j.name, road: j.road, x: Math.round(j.x), z: Math.round(j.z), H: j.H, L: j.L, hw: +j.hw.toFixed(1) }));
  out.buildings = S.world.buildings.length;
  const near = (lat, lon, r) => { const [x, z] = at(lat, lon); return S.world.buildings.filter((q) => Math.hypot(q.x - x, q.z - z) < r).length; };
  out.districtBuildings = { treasureIsland: near(37.8235, -122.3705, 800), yerbaBuena: near(37.8105, -122.3660, 400), oakland: near(37.8120, -122.3020, 900), berkeley: near(37.8360, -122.2980, 900), sunset: near(37.7550, -122.4900, 1200), pacHeights: near(37.7925, -122.4350, 700) };
  out.onStreetTI = (() => { const [x, z] = at(37.8235, -122.3705); return { centre: S.world.onStreet(x, z, 0), street: S.world.onStreet(x + 90, z, 0) }; })();
  out.puddles = S.world.puddles;
  // ---- 3. drive over each jump at speed: airborne, then landing with speed loss, never below ground
  S.startById('free'); await wait(300);
  out.jumpRuns = [];
  for (const j of S.JUMPS) {
    const R = S.race; if (R) R.rivals.forEach((rv) => { rv.finished = true; rv.s = -9000; });
    S.player.x = j.x - j.ux * 46; S.player.z = j.z - j.uz * 46; S.player.yaw = Math.atan2(j.ux, j.uz);
    S.player.vx = j.ux * 34; S.player.vz = j.uz * 34; S.player.vF = 34; S.player.vL = 0;
    S.sim(0.05, { throttle: true });
    const before = S.air.launches;
    let maxH = 0, airFrames = 0, landed = false, minClear = 1e9, wasAir = false, maxVy = 0, endKmh = 0, speeds = [];
    for (let i = 0; i < 320; i++) {
      const st = S.sim(0.016, { throttle: true });
      const a = S.air;
      if (a.air) { wasAir = true; airFrames++; maxH = Math.max(maxH, a.height); maxVy = Math.max(maxVy, a.vy); }
      if (wasAir && !a.air && !landed) { landed = true; speeds.push({ landImpact: a.lastImpact, landAirTime: a.lastAirTime, landDist: a.lastAirDist, afterKmh: st.kmh }); }
      if (landed && i > 100) { endKmh = st.kmh; break; }
    }
    out.jumpRuns.push({ name: j.name, launched: S.air.launches > before, airFrames, maxHeight: +maxH.toFixed(2), maxVy: +maxVy.toFixed(2), landed, ...(speeds[0] || {}), afterKmh: Math.round(Math.max(endKmh, 0)), groundErr: +Math.abs(S.vis.y - S.world.terrainHeightAt(S.player.x, S.player.z) - S.air.bounce).toFixed(2), visY: +S.vis.y.toFixed(2), airNow: S.air.air });
  }
  // ---- 4. natural crests: drive the Twin Peaks route at race speed and count launches
  S.startById('sprint', 'spr_twinpeaks'); await wait(200);
  { const R = S.race; R.rivals.forEach((rv) => { rv.finished = true; rv.s = -9000; }); const before = S.air.launches; let launchesAt = [];
    const route = R.route; let prevS = 0;
    for (let it = 0; it < 900 && R.state !== 'done'; it++) {
      const s = R.playerS, tgt = route.sample(Math.min(route.total, s + 16 + Math.abs(S.player.vF) * 0.32));
      let want = Math.atan2(tgt.x - S.player.x, tgt.z - S.player.z), d = want - S.player.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const before2 = S.air.launches;
      S.sim(0.1, { throttle: true, boost: it < 120, steer: Math.max(-1, Math.min(1, -d * 2.2)) });
      if (S.air.launches > before2) launchesAt.push({ s: Math.round(R.playerS), vy: S.air.vy, air: S.air.air });
      prevS = s;
      if (R.nextCp >= R.cps.length) break;
    }
    out.twinPeaksRun = { launches: S.air.launches - before, landings: S.air.landings, points: launchesAt.slice(0, 8), endedS: Math.round(R.playerS), total: Math.round(route.total), cps: R.nextCp + '/' + R.cps.length, state: R.state };
    const btn = document.getElementById('btn-pause'); if (btn) btn.click(); await wait(120); const q = document.getElementById('pause-quit'); if (q) q.click(); await wait(250);
  }
  return out;
}, null);

// ---- 5. screenshots (free roam, night; the chase camera is snapped to the player after each teleport)
async function pose(x, z, yaw, speed, label) {
  await p.evaluate(async ([x, z, yaw, speed]) => {
    const S = window.__sfu;
    S.player.x = x; S.player.z = z; S.player.yaw = yaw; S.player.vx = Math.sin(yaw) * speed; S.player.vz = Math.cos(yaw) * speed; S.player.vF = speed; S.player.vL = 0;
    S.sim(0.05, { throttle: true }); S.snapCam();
  }, [x, z, yaw, speed]);
  await p.waitForTimeout(1400);
  await p.evaluate(() => window.__sfu.snapCam());
  await p.waitForTimeout(700);
  await p.screenshot({ path: SHOT + 'phase5-' + label + '.jpg', type: 'jpeg', quality: 86 });
}
const aim = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);
await p.evaluate(() => { const S = window.__sfu; S.startById('free'); });
await p.waitForTimeout(600);
await p.evaluate(() => { const S = window.__sfu; if (S.race) S.race.rivals.forEach((rv) => { rv.finished = true; rv.s = -9000; }); });
await pose(-2453, 3455, 1.92, 3, 'twinpeaks'); // Twin Peaks Blvd at the summit, looking to downtown
await pose(47, -1787, 0.15, 4, 'russianhill'); // Hyde St at the Russian Hill summit, downhill to the bay
await pose(46, -1886, 2.03, 3, 'lombard'); // Lombard St at Hyde St, east down the hill
{ const [x, z] = LL(37.7985, -122.3690), [tx, tz] = LL(37.8110, -122.3460); await pose(x, z, aim([x, z], [tx, tz]), 6, 'baybridge'); }
await pose(2798, -477, -2.67, 4, 'wet-night'); // The Embarcadero south, wet night street
// airborne jump: Wharf jump at speed; sim until the apex, snap the camera, then shoot at once
await p.evaluate(async () => {
  const S = window.__sfu, j = S.JUMPS[0];
  S.player.x = j.x - j.ux * 46; S.player.z = j.z - j.uz * 46; S.player.yaw = Math.atan2(j.ux, j.uz);
  S.player.vx = j.ux * 34; S.player.vz = j.uz * 34; S.player.vF = 34; S.player.vL = 0;
  S.sim(0.05, { throttle: true });
  for (let i = 0; i < 140; i++) { S.sim(0.016, { throttle: true }); const a = S.air; if (a.air && a.vy < 6.5) break; }
  S.snapCam();
});
res.jumpShot = await p.evaluate(() => window.__sfu.air);
await p.screenshot({ path: SHOT + 'phase5-jump-air.jpg', type: 'jpeg', quality: 86 });
res.errors = errs;
console.log(JSON.stringify(res, null, 1));
await b.close();
