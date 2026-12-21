// Street-by-street visual check: opens index.html from file:// and captures day + night street-level shots
// of the compact district around the origin (real streets from src/sfdata.js).
// Usage: npm i --no-save playwright && npx playwright install chromium && node scripts/street-shots.mjs [street,street]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SF_WAYS, SF_NAMES } from '../src/sfdata.js';
import { useLocalLibsIfPresent } from '../tests/qa/lib/harness.mjs';
useLocalLibsIfPresent();

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'screenshots', 'street-by-street');
fs.mkdirSync(OUT, { recursive: true });
const URL = pathToFileURL(path.join(root, 'index.html')).href + '?q=' + (process.env.SHOT_Q || 'high') + '&lock';
const H = 350;

function clip(a, b) {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dz = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] + H], [dx, H - a[0]], [-dz, a[1] + H], [dz, H - a[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return null; } else { const r = q / p; if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } }
  }
  if (t1 - t0 < 0.05) return null;
  return [[a[0] + dx * t0, a[1] + dz * t0], [a[0] + dx * t1, a[1] + dz * t1]];
}
// best (longest) clipped segment per street, pose at a fraction along it
function poseFor(name, frac = 0.5, reverse = false) {
  let best = null;
  for (const raw of SF_WAYS) {
    if ((SF_NAMES[raw[1] - 1] || '') !== name) continue;
    let px = raw[2], pz = raw[3]; const pts = [[px, pz]];
    for (let i = 4; i < raw.length; i += 2) { px += raw[i]; pz += raw[i + 1]; pts.push([px, pz]); }
    for (let i = 0; i < pts.length - 1; i++) {
      const c = clip(pts[i], pts[i + 1]); if (!c) continue;
      const l = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]);
      if (!best || l > best.l) best = { l, a: c[0], b: c[1] };
    }
  }
  if (!best) return null;
  const ux = (best.b[0] - best.a[0]) / best.l, uz = (best.b[1] - best.a[1]) / best.l;
  const x = best.a[0] + ux * best.l * frac, z = best.a[1] + uz * best.l * frac;
  return { x, z, yaw: Math.atan2(reverse ? -ux : ux, reverse ? -uz : uz), len: best.l };
}

const args = process.argv.slice(2);
const pick = args[0] ? args[0].split(',') : null;
const ALL = ['Van Ness Avenue', 'Polk Street', 'Larkin Street', 'Post Street', 'Geary Street', "O'Farrell Street", 'Ellis Street', 'Eddy Street', 'Turk Street', 'Hyde Street', 'Sutter Street', 'Willow Street'];
const list = pick || ALL;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' && !/CAR MODEL FAILED|models\/cars\/data|manifest\.json/.test(m.text())) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
page.setDefaultTimeout(240000);
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__sfuReady === true, null, { timeout: 200000 });
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const S = window.__sfu, w = S.world;
  const sd = w.streetDistrict;
  return { streets: sd ? sd.streets.map((s) => `${s.name}: ${s.buildings}b ${s.trees}t ${s.poles}p ${s.cars}c ${s.crosses}x`) : null, report: sd ? sd.report : null, buildings: w.buildings.length };
});
console.log('STREETS', JSON.stringify(info, null, 1));
await page.evaluate(() => { const S = window.__sfu; S.startById('free'); });
await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 30000 });
await page.waitForTimeout(800);
await page.evaluate(() => { const R = window.__sfu.race; if (R) { R.rivals.forEach((rv) => { rv.finished = true; rv.s = -9000; }); } });
await page.evaluate(() => { document.getElementById('hud')?.classList.add('hidden'); const b = document.getElementById('car-model-error'); if (b) b.style.display = 'none'; });

async function pose(p) {
  await page.evaluate(([x, z, yaw]) => {
    const S = window.__sfu;
    S.player.x = x; S.player.z = z; S.player.yaw = yaw; S.player.vx = 0; S.player.vz = 0; S.player.vF = 0; S.player.vL = 0;
    S.sim(0.05, {});
    if (S.snapCam) S.snapCam();
  }, [p.x, p.z, p.yaw]);
  await page.waitForTimeout(450);
  await page.evaluate(() => window.__sfu.snapCam && window.__sfu.snapCam());
  await page.waitForTimeout(700);
}

let n = 0;
for (const name of list) {
  const F = process.env.SHOT_FRAC ? +process.env.SHOT_FRAC : 0.5;
  const p = poseFor(name, F, false), p2 = poseFor(name, F * 0.6, true);
  if (!p) { console.log('no pose', name); continue; }
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  await page.evaluate(() => window.__sfu.setDay(true));
  await pose(p);
  await page.screenshot({ path: path.join(OUT, `${slug}-day.jpg`), type: 'jpeg', quality: 86 });
  await page.evaluate(() => window.__sfu.setDay(false));
  await pose(p2 || p);
  await page.screenshot({ path: path.join(OUT, `${slug}-night.jpg`), type: 'jpeg', quality: 86 });
  console.log('shot', name, JSON.stringify(p));
}
console.log('ERRORS', errors.length, errors.slice(0, 8));
await browser.close();
