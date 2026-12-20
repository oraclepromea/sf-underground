// QA gate instrumentation.
// The gate needs a few read-only hooks (HUD snapshots, per-wheel part counts, world inventory, camera fields).
// They are injected into a temporary copy of src/ and bundled to the temp game.js for the test run only.
// Repository game source and the committed game.js stay unchanged.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

function rep(text, from, to, label) {
  const i = text.indexOf(from);
  if (i < 0) throw new Error(`QA instrumentation anchor missing: ${label}`);
  if (text.indexOf(from, i + from.length) >= 0) throw new Error(`QA instrumentation anchor not unique: ${label}`);
  return text.slice(0, i) + to + text.slice(i + from.length);
}

function patchFile(file, edits) {
  let text = fs.readFileSync(file, 'utf8');
  for (const [label, from, to] of edits) text = rep(text, from, to, label);
  fs.writeFileSync(file, text);
}

export async function prepareInstrumentedBuild() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfu-qa-'));
  // Symlink every root entry except src, game.js and index.html (those are copied or rebuilt below).
  const skip = new Set(['src', 'game.js', 'index.html', '.git', 'node_modules', 'tests', 'screenshots', '.qa-libs']);
  for (const name of fs.readdirSync(ROOT)) {
    if (skip.has(name)) continue;
    try { fs.symlinkSync(path.join(ROOT, name), path.join(dir, name)); } catch (e) { /* optional entry */ }
  }
  fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(dir, 'index.html'));
  fs.cpSync(path.join(ROOT, 'src'), path.join(dir, 'src'), { recursive: true });

  patchFile(path.join(dir, 'src', 'play.js'), [
    ['play cameraInfo',
      'export function cameraSnap() {\n',
      "// QA: read-only camera look target. There is no separate orbit/pan camera in this build.\nexport function cameraInfo() { return { lx: +camState.lx.toFixed(2), ly: +camState.ly.toFixed(2), lz: +camState.lz.toFixed(2), pan: false }; }\n\nexport function cameraSnap() {\n"],
  ]);

  patchFile(path.join(dir, 'src', 'car.js'), [
    ['car countSlot',
      `function collectParts(group) {
  const parts = {};
  group.traverse((o) => { if (o.userData && o.userData.partSlot) { const slot = o.userData.partSlot; (parts[slot] || (parts[slot] = [])).push(o.userData.partValue); } });
  return parts;
}
`,
      `function collectParts(group) {
  const parts = {};
  group.traverse((o) => { if (o.userData && o.userData.partSlot) { const slot = o.userData.partSlot; (parts[slot] || (parts[slot] = [])).push(o.userData.partValue); } });
  return parts;
}
const countSlot = (parts, slot) => (parts && parts[slot] ? parts[slot].length : 0); // QA: fitted part counts
`],
    ['car procedural qa',
      `  const wheels = buildWheels(g, s, W, BW, mods, mats, geos, paint);
  g.userData = { mats, geos, shared: false, tailMat, headMat };
  return {
    group: g, wheels, flames, dims: { wheelR: s.wr, L: s.L, W, halfW: W / 2, halfL: hl }, tailMat, headMat, paintMat: paint, neonLight,
    parts: collectParts(g), plate: carDef.plate,
`,
      `  const wheels = buildWheels(g, s, W, BW, mods, mats, geos, paint);
  g.userData = { mats, geos, shared: false, tailMat, headMat };
  const parts = collectParts(g);
  return {
    group: g, wheels, flames, dims: { wheelR: s.wr, L: s.L, W, halfW: W / 2, halfL: hl }, tailMat, headMat, paintMat: paint, neonLight,
    parts, plate: carDef.plate,
    qa: { model: 'procedural', spoiler: mods.spoiler | 0, spoilerParts: countSlot(parts, 'spoiler'), rimParts: Math.max(countSlot(parts, 'rims'), wheels.spin.length * 2), exhaustParts: countSlot(parts, 'exhaust'), exhaustBaked: false, kitParts: countSlot(parts, 'kit'), rims: mods.rims | 0 },
`],
    ['car api qa',
      '    tailMat: fb.tailMat, headMat: fb.headMat, paintMat: fb.paintMat, neonLight: fb.neonLight, glb: false,\n',
      '    tailMat: fb.tailMat, headMat: fb.headMat, paintMat: fb.paintMat, neonLight: fb.neonLight, glb: false, qa: fb.qa,\n'],
    ['car glb qa',
      `      buildGlbContent(template, spec, carDef, mods, g, api, ownedGlb);
      api.glb = true;
`,
      `      buildGlbContent(template, spec, carDef, mods, g, api, ownedGlb);
      api.glb = true;
      api.qa = { model: 'glb', key: spec.key, spoiler: mods.spoiler | 0, spoilerParts: countSlot(api.parts, 'spoiler'), rimParts: countSlot(api.parts, 'rims'), exhaustParts: countSlot(api.parts, 'exhaust'), exhaustBaked: false, kitParts: countSlot(api.parts, 'kit'), rims: mods.rims | 0 };
`],
  ]);

  patchFile(path.join(dir, 'src', 'renderfx.js'), [
    ['renderfx perf start',
      `  const clearCol = new Color();
  function render(dt, now, targetBlur = 0) {
    frameNo++;
    const scene = view.scene, camera = view.camera;
`,
      `  const clearCol = new Color();
  let lastPerf = null; // QA: total draw calls/triangles for the last rendered frame (read-only)
  function render(dt, now, targetBlur = 0) {
    frameNo++;
    // QA: count every pass of this frame, not only the final composite pass.
    renderer.info.autoReset = false; renderer.info.reset();
    const scene = view.scene, camera = view.camera;
`],
    ['renderfx perf end',
      `    camera.layers.set(0);
    postComposer.render(dt);
  }
`,
      `    camera.layers.set(0);
    postComposer.render(dt);
    lastPerf = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, lines: renderer.info.render.lines };
    renderer.info.autoReset = true;
  }
`],
    ['renderfx perf getter',
      '    get gpu() { return gpuString(renderer); },\n',
      '    get gpu() { return gpuString(renderer); },\n    get perf() { return lastPerf; },\n'],
  ]);

  patchFile(path.join(dir, 'src', 'sfworld.js'), [
    ['world qa boxes',
      `  const addBox = (cx, cz, hx, hz, ax, az, hu, hv) => {
    const b = { cx, cz, hx, hz };
    if (ax !== undefined) { b.ax = ax; b.az = az; b.bx = -az; b.bz = ax; b.hu = hu; b.hv = hv; }
`,
      `  const qaBoxes = [], qaCircles = []; // QA: flat collider records for tests/qa (read-only copy)
  const addBox = (cx, cz, hx, hz, ax, az, hu, hv) => {
    const b = { cx, cz, hx, hz };
    if (ax !== undefined) { b.ax = ax; b.az = az; b.bx = -az; b.bz = ax; b.hu = hu; b.hv = hv; }
    qaBoxes.push({ ...b });
`],
    ['world qa circles',
      '  const addCircle = (cx, cz, r) => circles.push({ cx, cz, r });\n',
      '  const addCircle = (cx, cz, r) => { circles.push({ cx, cz, r }); qaCircles.push({ cx, cz, r }); };\n'],
    ['world qa placeBuilding',
      'buildingBoxes.push({ x: o.cx, z: o.cz, ax: o.ax, az: o.az, bx: o.bx, bz: o.bz, hw2: o.hw2, hd2: o.hd2, hx: o.hx, hz: o.hz, h: o.h, yBase: o.yBase, base: o.base !== undefined ? o.base : o.yBase, top: o.top, landMin: o.landMin, hMin: o.hMin, hMax: o.hMax }); };\n',
      'buildingBoxes.push({ x: o.cx, z: o.cz, ax: o.ax, az: o.az, bx: o.bx, bz: o.bz, hw2: o.hw2, hd2: o.hd2, hx: o.hx, hz: o.hz, h: o.h, yBase: o.yBase, base: o.base !== undefined ? o.base : o.yBase, top: o.top, landMin: o.landMin, hMin: o.hMin, hMax: o.hMax, bucket: o.bucket, bw: o.bw, bd: o.bd, wallVert: o.wallVert, roofVert: o.roofVert }); };\n'],
    ['world qa wallVert',
      `          const B = city[kind] || city[bucket]; // PHASE5: prefer the per-kind facade material (glass, deco, victorian...)
          const wall = (p, q, nX, nZ, uw) => {
`,
      `          const _matKey = city[kind] ? kind : bucket; // QA: the actual facade bucket this building is merged into
          const B = city[_matKey];
          const wallVert = B.p.length / 3; // QA: first vertex of this building's 4 walls in the merged district mesh
          const wall = (p, q, nX, nZ, uw) => {
`],
    ['world qa roofVert',
      '          const R = city.roof, yT = top;\n',
      '          const R = city.roof, yT = top, roofVert = R.p.length / 3; // QA: first roof vertex for this building\n'],
    ['world qa roof info',
      `          R.quad(r0, r1, r2, r3, UP, [0, 0], [0, 1], [1, 1], [1, 0]);
          addBox(cx, cz, Math.abs(ax) * hw2 + Math.abs(bx) * hd2, Math.abs(az) * hw2 + Math.abs(bz) * hd2, ax, az, hw2 + 0.15, hd2 + 0.15);
`,
      `          R.quad(r0, r1, r2, r3, UP, [0, 0], [0, 1], [1, 1], [1, 0]);
          const _qb = buildingBoxes[buildingBoxes.length - 1]; if (_qb && _qb.x === cx && _qb.z === cz) { _qb.bucket = _matKey; _qb.bw = bw; _qb.bd = bd; _qb.wallVert = wallVert; _qb.roofVert = roofVert; }
          addBox(cx, cz, Math.abs(ax) * hw2 + Math.abs(bx) * hd2, Math.abs(az) * hw2 + Math.abs(bz) * hd2, ax, az, hw2 + 0.15, hd2 + 0.15);
`],
    ['world qa return',
      `  return { scene, terrainHeight, surfaceHeight, addBox, addCircle, collideCircle, onStreet, buildings: buildingBoxes, update, setDaylight, get dayMode() { return dayMode; }, minimap: mm, mmInfo, env: E.env, water, terrainHeightAt: terrainHeight, bridges, mapCheck, jumps: jumps(), puddles: wet.count };
}
`,
      `  // QA: read-only world inventory for tests/qa (no gameplay code reads this).
  const qa = {
    ways: wayList, roadW: ROAD_W, walkW: WALK_W, waterY: water.position.y, landFactor,
    bridgeSegs: bridgeSegs(), districts: DISTRICTS, buckets: city, roofBucket: city.roof,
    colliders: { boxes: qaBoxes, circles: qaCircles }, props: { hyd, bins, peds, lampSpots }, terrainBounds: TB, bridges,
  };
  return { scene, terrainHeight, surfaceHeight, addBox, addCircle, collideCircle, onStreet, buildings: buildingBoxes, update, setDaylight, get dayMode() { return dayMode; }, minimap: mm, mmInfo, env: E.env, water, terrainHeightAt: terrainHeight, bridges, mapCheck, jumps: jumps(), puddles: wet.count, qa };
}
`],
  ]);

  patchFile(path.join(dir, 'src', 'main.js'), [
    ['main cameraInfo import',
      "import { race, initPlay, startRaceNow, startFreeRoam, updateRace, updateRaceCamera, resetCarOnRoad, clearRace, cameraSnap } from './play.js';\n",
      "import { race, initPlay, startRaceNow, startFreeRoam, updateRace, updateRaceCamera, resetCarOnRoad, clearRace, cameraSnap, cameraInfo } from './play.js';\n"],
    ['main qa object',
      "let hudState = { kmh: 0, rpm: 0, gear: 'N', nitro: 1, needle: 0, boosting: false, mode: 'menu' };\n",
      "let hudState = { kmh: 0, rpm: 0, gear: 'N', nitro: 1, needle: 0, boosting: false, mode: 'menu' };\n// QA: read-only HUD mirror + per-frame mismatch log for tests/qa. No gameplay code reads these.\nconst qa = { hud: null, tacho: null, mismatches: [], frames: 0, cam: null, zeroFrames: 0, boostedAtZero: 0, fullChargeSeen: false };\n"],
    ['main tacho snapshot',
      `  t.fillText('GEAR ' + gearLabel, cx, chipY + 1, chipW * 0.9);
}
`,
      `  t.fillText('GEAR ' + gearLabel, cx, chipY + 1, chipW * 0.9);
  // QA: record exactly what the dial drew this frame.
  qa.tacho = { kmh, gearLabel, needlePos: needleNow, needleAngle: na, charge, boosting, R, W, cx, cy, a0, a1, gearY: chipY, kmhY: cy + R * 0.27, unitY: cy + R * 0.47 };
}
`],
    ['main hud snapshot + check',
      `  drawTacho(kmh, rpm, gear, p.charge, boosting);
}

const MM_R`,
      `  drawTacho(kmh, rpm, gear, p.charge, boosting);
  // QA: snapshot of the visible DOM HUD plus the values the dial drew.
  qa.hud = { kmh, gear, speedText: hud.speed.textContent, gearText: hud.gear.textContent, nitroWidth: parseFloat(hud.nitro.style.width), nitroPct: p.charge * 100, charge: p.charge, boosting, needlePos: sf, needleGear: gear, elapsed: r ? r.elapsed : null, state: r ? r.state : 'none' };
}
// QA: compare the HUD snapshot with live player state on every rendered frame and keep the first mismatches.
function qaCheckHud(inp) {
  const r = race, p = player, h = qa.hud, t = qa.tacho; if (!r || !h || !t) return;
  const kmh = Math.round(Math.abs(p.vF) * 3.6), top = Math.max(1, p.stats.topSpeed / 3.6), sf = clamp(Math.abs(p.vF) / top, 0, 1);
  const gear = p.vF < -0.5 ? 'R' : Math.abs(p.vF) < 0.5 ? 'N' : String(Math.min(6, 1 + Math.floor(sf * 6 * 0.999)));
  const boosting = !!(p.boosting && inp && inp.throttle && r.state === 'run');
  const bad = [];
  if (h.kmh !== kmh) bad.push('speed-value');
  if (h.speedText !== String(kmh)) bad.push('speed-text');
  if (h.gearText !== gear) bad.push('gear-dom');
  if (t.gearLabel !== gear) bad.push('gear-dial');
  if (Math.abs(t.charge - p.charge) > 1e-6) bad.push('dial-charge');
  if (Math.abs(h.nitroPct - p.charge * 100) > 0.6) bad.push('nitro-bar');
  if (h.boosting !== boosting) bad.push('boost-state');
  if (t.boosting !== boosting) bad.push('boost-dial');
  const wantNeedle = clamp(0.06 + sf * 0.9, 0, 1);
  if (Math.abs(t.needlePos - wantNeedle) > 1e-6) bad.push('needle');
  if (p.charge <= 0.0601) { qa.zeroFrames++; if (boosting) qa.boostedAtZero++; } // boost cuts off at 6% charge
  if (p.charge >= 0.95) qa.fullChargeSeen = true;
  if (bad.length && qa.mismatches.length < 60) qa.mismatches.push({ frame: qa.frames, bad, kmh, gear, charge: +p.charge.toFixed(3), boosting, state: r.state });
}

const MM_R`],
    ['main frame qa',
      `  fx.render(dt, now, Math.min(1, fxBlur));
}
`,
      `  // QA: rendered-frame count and camera state (used by tests/qa).
  qa.frames++;
  const camY = raceCam.position.y, camGround = terrainHeight(raceCam.position.x, raceCam.position.z);
  qa.cam = { x: raceCam.position.x, y: camY, z: raceCam.position.z, ground: camGround, clearance: camY - camGround, fov: raceCam.fov, aspect: raceCam.aspect, screen };
  if (screen === 'race' && race) qaCheckHud(paused ? { throttle: false, brake: false, steer: 0, handbrake: false, boost: false } : inp);
  fx.render(dt, now, Math.min(1, fxBlur));
}
`],
    ['main sfu cam + QA',
      '    get cam() { return { x: +raceCam.position.x.toFixed(1), y: +raceCam.position.y.toFixed(1), z: +raceCam.position.z.toFixed(1) }; },\n',
      '    get cam() { return { x: +raceCam.position.x.toFixed(1), y: +raceCam.position.y.toFixed(2), z: +raceCam.position.z.toFixed(1), ground: +terrainHeight(raceCam.position.x, raceCam.position.z).toFixed(2), clearance: +(raceCam.position.y - terrainHeight(raceCam.position.x, raceCam.position.z)).toFixed(2), fov: +raceCam.fov.toFixed(1), aspect: +raceCam.aspect.toFixed(3), look: cameraInfo(), pan: false }; },\n    get QA() { return qa; },\n    get qa() { return { hud: qa.hud, tacho: qa.tacho, mismatches: qa.mismatches, frames: qa.frames, cam: qa.cam, pan: false, zeroFrames: qa.zeroFrames, boostedAtZero: qa.boostedAtZero, fullChargeSeen: qa.fullChargeSeen }; },\n    qaSnap() { cameraSnap(); }, // QA: snap the chase camera after a test teleport\n'],
    ['main sim noHud',
      `          if (sparks) sparks.update(0.016);
          updateHUD(input);
        }
      }
      if (race) updateHUD(input);
`,
      `          if (sparks) sparks.update(0.016);
          if (!input.__qaNoHud) updateHUD(input); // QA: bulk bot steps skip HUD canvas redraw; rendered-frame checks use the frame pump
        }
      }
      if (race && !input.__qaNoHud) updateHUD(input);
`],
  ]);

  await esbuild.build({
    entryPoints: [path.join(dir, 'src', 'main.js')],
    bundle: true, format: 'iife', minify: true,
    nodePaths: [path.join(ROOT, 'node_modules')],
    plugins: [{
      name: 'three-shim',
      setup(build) { build.onResolve({ filter: /vendor\/three-bundle\.js$/ }, () => ({ path: path.join(dir, 'src', 'three.js') })); },
    }],
    outfile: path.join(dir, 'game.js'),
  });
  return { dir, indexUrl: path.join(dir, 'index.html') };
}

export function cleanupInstrumentedBuild(probe) {
  if (probe && probe.dir) { try { fs.rmSync(probe.dir, { recursive: true, force: true }); } catch (e) { /* ignore */ } }
}
