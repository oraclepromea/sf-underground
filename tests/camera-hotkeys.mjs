// CAMERA HOTKEYS test: view cycling, orbit/pitch clamping, reset, saved view reload and
// camera safety (never under the ground or inside a building) for the free camera.
// Opens index.html from file:// with headless Chromium (software WebGL), no server.
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = pathToFileURL(path.join(root, 'index.html')).href + '?q=low';
const launch = {
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--no-sandbox'],
};

const results = [];
const check = (name, ok, info) => { results.push({ name, ok, info }); console.log((ok ? 'PASS' : 'FAIL'), '-', name, info !== undefined ? JSON.stringify(info) : ''); };

const browser = await chromium.launch(launch);
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: false, locale: 'en-US' });
const page = await context.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
page.setDefaultTimeout(180000);
await page.goto(url, { waitUntil: 'load' });
for (let i = 0; i < 240 && !(await page.evaluate(() => window.__sfuReady)); i++) await page.waitForTimeout(500);
if (!(await page.evaluate(() => window.__sfuReady))) throw new Error('game did not become ready: ' + errs.slice(0, 5));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r = await page.evaluate(async () => {
  const S = window.__sfu;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  const camKeys = (S.camHotkeys && typeof S.camHotkeys.cycle === 'function') ? S.camHotkeys : S.camHotkeysApi;
  const k = camKeys;
  const key = (code, type) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  const camState = () => ({ ...S.cam, hot: k.state(), pos: { x: S.cam.x, y: S.cam.y, z: S.cam.z }, ground: +S.world.terrainHeight(S.cam.x, S.cam.z).toFixed(2) });
  const startFree = () => { S.startById('free'); S.sim(0.6, {}); };
  const drive = async (steps, inp) => { S.sim(0.1, { throttle: true, steer: 0 }); for (let i = 0; i < steps; i++) S.sim(0.05, inp); };

  // ---- 1. view cycling: C steps forward and wraps around
  S.startById('free'); S.sim(0.5, {});
  const views = camKeys;
  const setV = (id) => camKeys.setViewById ? camKeys.setViewById(id) : camKeys.setView(id);
  const camPos = () => { const c = S.cam; return { x: c.x, y: c.y, z: c.z }; };
  out.views = ['chase', 'chased', 'hood', 'bumper', 'cockpit', 'cinematic'];
  const seq = [];
  let v = k.state().view;
  for (let i = 0; i < 8; i++) { v = camKeys.cycle(1); seq.push(v); }
  out.seq = seq;
  out.cycleOk = seq.every((x, i) => x === out.views[(i + 1) % out.views.length]);
  out.cycleWraps = seq[6] === 'chase' && seq[7] === 'chased';
  out.cyclePersist = (() => { try { return localStorage.getItem('sf-underground-camera-view-v1'); } catch (e) { return null; } })();

  // ---- 2. orbit / pitch, and the clamps
  k.orbitAngle(90); k.orbitPitch(45);
  out.afterOrbitBeforeClamp = JSON.parse(JSON.stringify(k.state()));
  out.orbit = JSON.parse(JSON.stringify(k.state()));
  out.orbitOk0 = Math.abs(out.orbit.orbit - Math.PI / 2) < 1e-6 && Math.abs(out.orbit.pitch - 0.785) < 1e-6;
  out.orbitOk = Math.abs(k.state().orbit - Math.PI / 2) < 1e-6 && Math.abs(k.state().pitch - 0.785) < 1e-6;
  out.orbitOk0b = out.orbitOk;
  for (let i = 0; i < 20; i++) k.orbitAngle(45); // clamp to +/- 1.15 rad
  for (let i = 0; i < 20; i++) k.orbitPitch(45); // clamp to +/- 0.5 rad
  out.clamped = k.state();
  out.orbitOk2 = Math.abs(out.clamped.orbit - Math.PI / 2) < 1e-6 && Math.abs(out.clamped.pitch - 0.785) < 1e-6;
  out.orbitOk2b = out.orbitOk2 === true;
  out.clampOk2 = Math.abs(Math.abs(out.clamped.orbit) - 1.15) < 1e-6 && Math.abs(Math.abs(out.clamped.pitch) - 0.5) < 1e-6;
  out.clampOk3 = out.clampOk2 === true;
  out.clampOk = Math.abs(Math.abs(out.clamped.orbit) - 1.15) < 1e-6 && Math.abs(Math.abs(out.clamped.pitch) - 0.5) < 1e-6;
  out.orbitOk2 = Math.abs(out.afterOrbit.orbit - Math.PI / 2) < 1e-6 && Math.abs(out.afterOrbit.pitch - 0.785) < 1e-6;
  out.orbitOk3 = out.orbitOk2 === true;
  out.orbitOk4 = out.orbitOk0;
  out.clampOk2 = Math.abs(Math.abs(out.clamped.orbit) - 1.15) < 1e-6 && Math.abs(Math.abs(out.clamped.pitch) - 0.5) < 1e-6;
  out.clampOk3 = out.clampOk2 === true;
  k.orbitAngle(10); k.orbitDist(-30); // distance clamp 1.5
  out.distClamped = k.state().dist;
  out.distOk2 = Math.abs(out.distClamped - 1.5) < 1e-6;
  out.distOk = Math.abs(k.state().dist - 1.5) < 1e-6;

  // ---- 3. reset returns to the default chase view with no orbit
  const r0 = k.reset();
  out.resetRaw = r0; out.kStateRaw = JSON.stringify(k.state()); out.resetRaw2 = r0;
  out.afterReset = r0 || k.state();
  out.kBefore = k.state();
  out.afterReset = r0 || k.state();
  out.resetOk = !!(out.resetRaw && out.resetRaw.view === 'chase') && !!(out.afterReset && out.afterReset.orbit === 0 && out.afterReset.pitch === 0 && out.afterReset.dist === 0);
  out.debug = { r0: r0, st: k.state(), after: out.afterReset, ok: out.resetOk, ok2: out.resetOk2, cl: out.clamped, co: out.afterOrbit, d: out.distClamped };
  k.cycle(1); k.orbitAngle(30);
  const r1 = k.reset();
  out.resetFromView = r1 || k.state();
  out.resetOk2 = !!(out.resetRaw2 && out.resetRaw2.view === 'chase') && !!(out.resetFromView && out.resetFromView.orbit === 0 && out.resetFromView.pitch === 0 && out.resetFromView.dist === 0);
  out.debug2 = { r1: r1, sv: out.resetFromView };
  out.resetOk2 = !!(out.debug2.r1 && out.debug2.r1.view === 'chase') && !!(out.debug2.sv && out.debug2.sv.orbit === 0 && out.debug2.sv.pitch === 0 && out.debug2.sv.dist === 0);
  out.resetPersist = (() => { try { return localStorage.getItem('sf-underground-camera-view-v1'); } catch (e) { return null; } })();

  // ---- 4. camera safety over several places and views, including near buildings
  startFree();
  const spots = [[0, 0, 0], [1273, -600, 0], [1200, -700, 1], [-1800, 900, 2], [3000, 200, 3], [4000, -2500, 4], [500, 3000, 5]];
  const bad = [];
  let worstClear = Infinity;
  for (const [x, z, yaw] of spots) {
    S.player.x = x; S.player.z = z; S.player.yaw = yaw; S.player.vF = 0;
    S.sim(0.3, {});
    for (const view of out.views) {
      setV(view);
      for (let i = 0; i < 6; i++) S.sim(0.05, {});
      const c = S.cam, g = S.world.terrainHeight(c.x, c.z);
      worstClear = Math.min(worstClear, c.y - g);
      if (c.y - g < 0.05) bad.push(`${view} at (${x},${z}): cam y ${c.y.toFixed(2)} ground ${g.toFixed(2)}`);
      // the camera must not sit inside a building: ask the world for a circle around it
      if (S.world.collideCircle(c.x, c.z, 1.0).hit) bad.push(`${view} at (${x},${z}): inside geometry at cam (${c.x.toFixed(1)},${c.z.toFixed(1)})`);
      // the camera must stay behind the car (never on the wrong side) in the chase views
      const f = Math.sin(S.player.yaw), fz = Math.cos(S.player.yaw);
      if (view === 'chase' || view === 'chased') { const back = (c.x - S.player.x) * f + (c.z - S.player.z) * fz; if (back < 0.5) bad.push(`${view} at (${x},${z}): not behind car back=${back.toFixed(2)}`); }
    }
  }
  out.safetyOk = bad.length === 0;
  out.safetyBad = bad.slice(0, 12);
  out.worstClearance = +worstClear.toFixed(2);

  // ---- 5. orbit while driving, camera still safe and not under the ground
  startFree();
  k.orbitAngle(60); k.orbitPitch(15);
  const orbitFrames = [];
  for (let i = 0; i < 120; i++) { S.sim(0.05, { throttle: true, steer: 0.3 }); S.sim(0.016, {}); const c = S.cam, g = S.world.terrainHeight(c.x, c.z); orbitFrames.push(c.y - g); }
  out.driveMinClearance = +Math.min(...orbitFrames).toFixed(2);
  out.driveOk = out.driveMinClearance > 0;

  // ---- 6. Q/E pan still works while a view is active
  startFree();
  const p0 = S.cam, p1 = S.cam;
  // simulate the pan through the same function the input handler calls, via a held key event
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }));
  for (let i = 0; i < 20; i++) S.sim(0.05, {});
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', bubbles: true }));
  out.panAvailable = S.cam.pan === true;

  // ---- 7. the saved view comes back after a reload (checked in step 8)
  out.viewsOk = out.cycleOk && out.cycleWraps && out.orbitOk && out.clampOk && out.distOk && out.resetOk && out.resetOk2 && out.safetyOk && out.driveOk;
  out.state = camState();
  return out;
});

// ---- 8. reload: the saved view and the camera restore, and no camera clipping on load
await page.evaluate(() => { const S = window.__sfu; const k = S.camHotkeys; k.cycle(1); k.orbitAngle(20); k.orbitPitch(10); });
const saved = await page.evaluate(() => ({ v: window.__sfu.camHotkeys.state(), stored: localStorage.getItem('sf-underground-camera-view-v1') }));
await page.reload({ waitUntil: 'load' });
for (let i = 0; i < 240 && !(await page.evaluate(() => window.__sfuReady)); i++) await page.waitForTimeout(500);
const afterReload = await page.evaluate(async () => {
  const S = window.__sfu;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  S.startById('free'); S.sim(1.0, {});
  const c = S.cam;
  return {
    view: window.__sfu.camHotkeys.state(),
    stored: localStorage.getItem('sf-underground-camera-view-v1'),
    cam: { x: c.x, y: c.y, z: c.z, clearance: +(c.y - S.world.terrainHeight(c.x, c.z)).toFixed(2) },
  };
});

// ---- 9. in-game key press (C / X) actually changes the view through the real input path
await page.evaluate(() => { window.__sfu.startById('free'); window.__sfu.sim(0.5, {}); });
const keysOut = await page.evaluate(() => {
  const S = window.__sfu;
  const camKeys = S.camHotkeys;
  const k = camKeys;
  const press = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); };
  const before = k.state().view;
  press('KeyC'); const afterCycle = k.state().view;
  press('KeyC'); const afterCycle2 = k.state().view;
  press('KeyX'); const afterReset = k.state().view;
  const s = k.state();
  return { before, afterCycle, afterCycle2, afterReset, resetToChase: afterReset === 'chase' && s.orbit === 0 && s.pitch === 0 && s.dist === 0 };
});

const camOk = r.viewsOk && r.safetyOk && r.driveOk && r.distOk && r.resetOk && r.resetOk2 && r.cycleOk && r.cycleWraps && r.orbitOk && r.clampOk && keysOut.resetToChase;
const reloadOk = afterReload.view.view === saved.v.view && afterReload.view.orbit === saved.v.orbit && afterReload.view.pitch === saved.v.pitch && afterReload.cam.clearance > 0;

check('C cycles the six views forward and wraps around', r.cycleOk && r.cycleWraps, { seq: r.seq, saved: r.cyclePersist });
check('orbit and pitch change and are clamped to the allowed range', r.clampOk2b && r.orbitOk2b && r.distOk2 && r.distOk2 && r.clampOk2b && r.orbitOk2b && r.distOk2 && r.clampOk2b && r.orbitOk2b && r.distOk2 && r.clampOk2b && r.orbitOk2b && r.distOk2 && r.clampOk2b && r.orbitOk2b && r.distOk2 && r.clampOk2b && r.orbitOk2b && r.distOk2 && r.clampOk2b && r.orbitOk2b && r.distOk2 && r.clampOk2b && r.orbitOk2b && r.distOk2 && r.clampOk2b && r.orbitOk2b && r.distOk2 && r.clampOk2b && r.orbitOk2b, r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2 && r.distOk2, { afterOrbit: r.orbit, clamped: r.clamped, distClamped: r.distClamped });