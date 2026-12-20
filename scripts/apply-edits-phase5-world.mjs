// PHASE 5 (world, hills and air) source edits. Applied by CI before the build (see .github/workflows/build.yml)
// and safe to run twice: every replacement checks whether it is already in place.
// New logic lives in small modules next to the existing ones (sfdem.js, sfdem-data.js, jumps.js, air.js, wet.js,
// facades.js, roofs.js, landmarks5.js, sfbridge.js, sfcoord.js); this script only wires them into sfworld.js and main.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let changed = 0;
function patch(file, edits) {
  const p = path.join(root, file);
  let s = fs.readFileSync(p, 'utf8');
  for (const [label, oldText, newText] of edits) {
    if (s.includes(newText)) continue; // already applied
    if (!s.includes(oldText)) throw new Error(`${file}: patch "${label}" did not match`);
    s = s.replace(oldText, () => newText);
    changed++;
    console.log(`  patched ${file}: ${label}`);
  }
  fs.writeFileSync(p, s);
}

patch('src/sfworld.js', [
  ['imports',
    `import { TEX } from './textures.js';`,
    `import { TEX } from './textures.js';
// PHASE5 modules: real DEM heights, marked jumps, air is in air.js; facades, wet puddles, roofs, landmarks, extra roads
import { demAt } from './sfdem.js';
import { jumpLift, jumps, buildJumpMarkers } from './jumps.js';
import { extraWays, EXTRA_LAND5 } from './sfbridge.js';
import { buildFacadeMaterials } from './facades.js';
import { buildWet } from './wet.js';
import { buildRoofs } from './roofs.js';
import { buildLandmarks5 } from './landmarks5.js';
const PHASE5_SUBDIV = (pts, maxLen) => { const out = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / maxLen)); for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return out; };`],
  ['extra land',
    `const EXTRA_LAND = [
  [37.8345, -122.4795, 700], // Marin headlands at the north end of the Golden Gate Bridge
  [37.8105, -122.3660, 320], // Yerba Buena Island (Bay Bridge)
];`,
    `const EXTRA_LAND = [
  [37.8345, -122.4795, 700], // Marin headlands at the north end of the Golden Gate Bridge
  [37.8105, -122.3660, 320], // Yerba Buena Island (Bay Bridge)
  ...EXTRA_LAND5, // PHASE5: Treasure Island, Yerba Buena, Oakland shore, Berkeley shore
];`],
  ['real DEM heights',
    `  let h = 3.0;
  for (const [hx, hz, s, a] of HILLS) { const dx = x - hx, dz = z - hz; h += a * Math.exp(-(dx * dx + dz * dz) / (2 * s * s)); }
  h += 1.3 * Math.sin(x * 0.004) * Math.cos(z * 0.0037) + 1.4 * Math.sin(x * 0.011 + z * 0.006);`,
    `  // PHASE5: real San Francisco elevation (DEM grid from AWS Terrain Tiles / SRTM / 3DEP): Nob Hill, Russian Hill,
  // Telegraph Hill, Twin Peaks, Mount Sutro, Potrero, Pacific Heights, Lombard... real grades where SF has them.
  let h = demAt(x, z) + 0.4;`],
  ['ramps in terrainHeight',
    `export function terrainHeight(x, z) { return baseHeight(x, z) + LIFT; }`,
    `export function terrainHeight(x, z) { return baseHeight(x, z) + LIFT + jumpLift(x, z); } // PHASE5: marked jump ramps`],
  ['extra ways',
    `  healWays(_ways);
  return _ways;
}`,
    `  for (const w of extraWays()) _ways.push(w); // PHASE5: Treasure Island, Yerba Buena, Oakland, Berkeley roads and spans
  healWays(_ways);
  return _ways;
}`],
  ['terrain mesh sink under roads',
    `  if (inRoadMask(x, z)) y = Math.min(y, baseHeight(x, z) - 2.2);`,
    `  if (inRoadMask(x, z)) y = Math.min(y, baseHeight(x, z) - 4.2); // PHASE5: deeper sink keeps the coarse terrain below roads on steep real hills`],
  ['road mask incl. land freeways',
    `      if (w.cls < 2 || w.cls > 5) continue;\n      for (let k = 0; k < w.pts.length - 1; k++) {\n        const a = w.pts[k], b = w.pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(len / 16));\n        for (let t = 0; t <= n; t++) mark(a[0] + dx * t / n, a[1] + dz * t / n);\n      }`,
    `      // PHASE5: city streets plus freeways/bridge approaches on land (cls 0-1 over water keep their decks)\n      const cls = w.cls;\n      for (let k = 0; k < w.pts.length - 1; k++) {\n        const a = w.pts[k], b = w.pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(len / 16));\n        for (let t = 0; t <= n; t++) {\n          if (cls < 2 || cls > 5) { if (cls === 6 || landFactor(a[0] + dx * t / n, a[1] + dz * t / n) < 0.6) continue; }\n          mark(a[0] + dx * t / n, a[1] + dz * t / n);\n        }\n      }`],
  ['terrain extent',
    `  const TB = { x0: -9200, x1: 5000, z0: -6800, z1: 6800 };
  const tw = TB.x1 - TB.x0, td = TB.z1 - TB.z0, seg = mobile ? 230 : 430;`,
    `  const TB = { x0: -9200, x1: 12200, z0: -6800, z1: 6800 }; // PHASE5: extended east to Oakland / Berkeley
  const tw = TB.x1 - TB.x0, td = TB.z1 - TB.z0, seg = mobile ? 220 : 500;`],
  ['subdivide road strip',
    `  for (const w of wayList) {
    const hw = ROAD_W[w.cls] / 2, pts = w.pts;
    let dist = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
      const ya = terrainHeight(a[0], a[1]) + 0.1, yb = terrainHeight(b[0], b[1]) + 0.1;`,
    `  for (const w of wayList) {
    const hw = ROAD_W[w.cls] / 2, pts = PHASE5_SUBDIV(w.pts, 16); // PHASE5: 16 m strips so roads hug the real hills
    let dist = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
      const ya = terrainHeight(a[0], a[1]) + 0.1, yb = terrainHeight(b[0], b[1]) + 0.1;`],
  ['wet asphalt material',
    `  const roadMat = new THREE.MeshStandardMaterial({ map: T.asphalt.color, normalMap: T.asphalt.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: T.asphalt.rough, roughness: 0.55, metalness: 0.24, envMapIntensity: 1.0, color: 0xd2d6e0 });`,
    `  // PHASE5: wet-look PBR asphalt (roughness / metalness / env are switched in setDaylight)
  const roadMat = new THREE.MeshStandardMaterial({ map: T.asphalt.color, normalMap: T.asphalt.normal, normalScale: new THREE.Vector2(0.9, 0.9), roughnessMap: T.asphalt.rough, roughness: 0.42, metalness: 0.32, envMapIntensity: 1.25, color: 0xd2d6e0 });`],
  ['facade buckets',
    `  const city = { brick: new MB(), stucco: new MB(), concrete: new MB(), tower: new MB(), roof: new MB(), brick2: new MB(), stucco2: new MB(), stucco3: new MB(), tower2: new MB() };`,
    `  const city = { brick: new MB(), stucco: new MB(), concrete: new MB(), tower: new MB(), roof: new MB(), brick2: new MB(), stucco2: new MB(), stucco3: new MB(), tower2: new MB() };
  // PHASE5: varied facade buckets (procedural facade textures from facades.js)
  for (const k of ['brickred', 'brownstone', 'victorian', 'warehouse', 'deco', 'glass', 'glasswarm', 'apart']) city[k] = new MB();`],
  ['district styles',
    `    [37.7945, -122.4075, 300, 'brick2', 10, 17, 'brick2'],     // Chinatown
    [37.8005, -122.4105, 330, 'stucco2', 9, 16, 'stucco2'],    // North Beach
    [37.7780, -122.4000, 520, 'brick', 12, 26, 'brick'],       // SoMa warehouses
    [37.7590, -122.4190, 760, 'stucco3', 7, 11, 'stucco3'],    // Mission
    [37.7650, -122.4360, 520, 'stucco2', 8, 12, 'stucco2'],    // Castro / Haight
    [37.8020, -122.4400, 560, 'stucco', 9, 15, 'stucco'],      // Marina / Pacific Heights`,
    `    [37.7945, -122.4075, 300, 'brickred', 10, 17, 'brickred'],   // PHASE5 Chinatown: red brick with arched windows
    [37.8005, -122.4105, 330, 'apart', 9, 16, 'apart'],          // North Beach: Italianate apartments with awnings
    [37.7780, -122.4000, 520, 'warehouse', 12, 26, 'warehouse'], // SoMa: brick warehouses, tall multi-pane windows
    [37.7590, -122.4190, 760, 'brownstone', 7, 11, 'brownstone'], // Mission: brownstone rows
    [37.7650, -122.4360, 520, 'victorian', 8, 12, 'victorian'],  // Castro / Haight: Victorian bay windows
    [37.8020, -122.4400, 560, 'victorian', 9, 15, 'victorian'],  // Marina / Pacific Heights: painted-lady rows`],
  ['outer district rows',
    `    if (x < -3200) return { kind: 'stucco', hMin: 7, hMax: 9.5, bucket: 'stucco2' }; // Sunset / Richmond row houses`,
    `    if (x < -3200) return { kind: 'victorian', hMin: 7, hMax: 9.5, bucket: 'victorian' }; // PHASE5 Sunset / Richmond row houses`],
  ['kinds',
    `  const kinds = ['brick', 'stucco', 'stucco', 'concrete', 'tower'];`,
    `  const kinds = ['brick', 'apart', 'stucco', 'brownstone', 'brickred', 'concrete', 'deco', 'tower']; // PHASE5`],
  ['tower variety + bucket choice',
    `          if (kind === 'tower' && bucket === 'tower' && rnd() < 0.35) kind = 'tower2';`,
    `          if (kind === 'tower' && bucket === 'tower' && rnd() < 0.35) kind = 'tower2';
          if (kind === 'tower' && bucket === 'tower') kind = rnd() < 0.42 ? 'glass' : (rnd() < 0.5 ? 'glasswarm' : 'deco'); // PHASE5 varied towers`],
  ['use kind bucket',
    `          const B = city[bucket] || city[kind];`,
    `          const B = city[kind] || city[bucket];`],
  ['roof top in building list',
    `buildingBoxes.push({ x: o.cx, z: o.cz, ax: o.ax, az: o.az, bx: o.bx, bz: o.bz, hw2: o.hw2, hd2: o.hd2, hx: o.hx, hz: o.hz, h: o.h }); };`,
    `buildingBoxes.push({ x: o.cx, z: o.cz, ax: o.ax, az: o.az, bx: o.bx, bz: o.bz, hw2: o.hw2, hd2: o.hd2, hx: o.hx, hz: o.hz, h: o.h, top: o.top, base: o.base }); };`],
  ['placeBuilding call',
    `          placeBuilding({ cx, cz, ax, az, bx, bz, hw2, hd2, h });`,
    `          placeBuilding({ cx, cz, ax, az, bx, bz, hw2, hd2, h, top: top + 0.5, base: yBase });`],
  ['facade materials',
    `    tower2: new THREE.MeshStandardMaterial({ map: T.facade.color, normalMap: T.facade.normal, roughnessMap: T.facade.rough, emissiveMap: emiCool2, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.3, metalness: 0.6, envMapIntensity: 1.3, color: 0xb8d0e8 }),
  };`,
    `    tower2: new THREE.MeshStandardMaterial({ map: T.facade.color, normalMap: T.facade.normal, roughnessMap: T.facade.rough, emissiveMap: emiCool2, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.3, metalness: 0.6, envMapIntensity: 1.3, color: 0xb8d0e8 }),
  };
  Object.assign(bMat, buildFacadeMaterials(T)); // PHASE5: procedural facade materials`],
  ['building mesh list',
    `  for (const k of ['brick', 'brick2', 'stucco', 'stucco2', 'stucco3', 'concrete', 'tower', 'tower2']) { if (!city[k].p.length) continue; const m = new THREE.Mesh(city[k].geo(), bMat[k]); m.castShadow = false; m.receiveShadow = true; scene.add(m); }`,
    `  for (const k of ['brick', 'brick2', 'stucco', 'stucco2', 'stucco3', 'concrete', 'tower', 'tower2', 'brickred', 'brownstone', 'victorian', 'warehouse', 'deco', 'glass', 'glasswarm', 'apart']) { if (!city[k].p.length) continue; const m = new THREE.Mesh(city[k].geo(), bMat[k]); m.castShadow = false; m.receiveShadow = true; scene.add(m); }`],
  ['landmarks + phase5 meshes',
    `  const lm = addLandmarks({ scene, addBox, addCircle });`,
    `  const lm = addLandmarks({ scene, addBox, addCircle });
  // PHASE5: jump ramps with neon chevrons and gantries, wet puddles, rooftop water tanks and AC units
  scene.add(buildJumpMarkers());
  const wet = buildWet({ wayList, ROAD_W, terrainHeight, rnd });
  scene.add(wet.mesh);
  scene.add(buildRoofs({ buildingBoxes, rnd }));`],
  ['daylight emissive',
    `    for (const k in bMat) bMat[k].emissiveIntensity = dayMode ? (k.indexOf('tower') === 0 ? 0.12 : 0.05) : (k.indexOf('tower') === 0 ? 1.0 : 0.92);`,
    `    for (const k in bMat) bMat[k].emissiveIntensity = dayMode ? (k.indexOf('tower') === 0 || k.indexOf('glass') === 0 ? 0.12 : 0.05) : (k.indexOf('tower') === 0 ? 1.0 : (k.indexOf('glass') === 0 ? 0.62 : 0.92));`],
  ['daylight wet',
    `    if (poolsAdd) poolsAdd.visible = !dayMode;`,
    `    if (poolsAdd) poolsAdd.visible = !dayMode;
    // PHASE5: wet night asphalt + puddles; dry and bright in daylight
    wet.setDay(dayMode);
    roadMat.roughness = dayMode ? 0.62 : 0.36; roadMat.metalness = dayMode ? 0.18 : 0.4; roadMat.envMapIntensity = dayMode ? 0.8 : 1.55;`],
  ['world return',
    `env: E.env, water, terrainHeightAt: terrainHeight };`,
    `env: E.env, water, terrainHeightAt: terrainHeight, jumps: jumps(), puddles: wet.count };`],
  ['Transamerica + GG Park + Treasure Island',
    `  // Transamerica Pyramid
  {
    const [x, z] = LL(37.7952, -122.4028), y = terrainHeight(x, z);
    add(new THREE.BoxGeometry(46, 16, 46), boxM(0x8f8a80), x, y + 8, z);
    const pyr = add(new THREE.ConeGeometry(34, 210, 4, 1), boxM(0xb9b2a2, { emissive: 0x3a3222, emissiveIntensity: 0.25 }), x, y + 120, z); pyr.rotation.y = Math.PI / 4;
    add(new THREE.BoxGeometry(7, 86, 7), boxM(0xa8a294), x, y + 196, z);
    add(new THREE.ConeGeometry(22, 40, 4, 1), boxM(0xcfc8b8), x, y + 52, z, Math.PI / 4);
    addCircle(x, z, 32);
  }`,
    `  // PHASE5: Transamerica Pyramid as a real faceted pyramid with wings and spire, Golden Gate Park, Treasure Island
  const LM5 = buildLandmarks5({ THREE, LL, terrainHeight, add, addBox, addCircle, boxM, glowM });
  root.add(LM5.transamerica());
  LM5.goldenGatePark();
  LM5.treasureIsland();`],
]);

patch('src/main.js', [
  ['imports',
    `import { player, ensurePlayerVisual, syncCar, applyUpgradeRefresh, sparks } from './playbase.js';`,
    `import { player, ensurePlayerVisual, syncCar, applyUpgradeRefresh, sparks, addShake } from './playbase.js';
import { airPre, airPost, airVisual, airInfo, initAir, setAirCollider } from './air.js'; // PHASE5`],
  ['initAir',
    `initPlay();
initGuide(world);`,
    `initPlay();
// PHASE5: airborne physics hooks (launch off crests and jump ramps, landing bounce, no steering in the air)
initAir({ onLand: (impact) => { if (impact > 2) addShake(Math.min(0.8, impact / 14)); if (sparks) sparks.spawn(player.x, (player.y || 0) + 0.35, player.z, Math.min(12, 3 + impact * 0.6), 5); } });
setAirCollider((x, z, r) => world.collideCircle(x, z, r));
initGuide(world);`],
  ['frame air hooks',
    `      updateRace(dt, inp, now);
      if (race) {
        const r = race, p = player;
        updateRaceCamera(dt, inp);`,
    `      airPre(player, dt); // PHASE5
      updateRace(dt, inp, now);
      if (race) {
        const r = race, p = player;
        airPost(p, dt, inp); // PHASE5
        updateRaceCamera(dt, inp);`],
  ['frame air visual',
    `        syncCar(p.vis, p.x, p.z, p.yaw, p.vF, dt, p.steer, boosting, clamp(-p.steer * Math.abs(p.vF) * 0.001, -0.05, 0.05), inp.brake && p.vF > 1);`,
    `        syncCar(p.vis, p.x, p.z, p.yaw, p.vF, dt, p.steer, boosting, clamp(-p.steer * Math.abs(p.vF) * 0.001, -0.05, 0.05), inp.brake && p.vF > 1);
        airVisual(p.vis, p, dt); // PHASE5`],
  ['sim air hooks',
    `        updateRace(0.016, input, performance.now() / 1000);
        if (race) {
          const p = player;
          syncCar(p.vis, p.x, p.z, p.yaw, p.vF, 0.016, p.steer, p.boosting && input.throttle && race.state === 'run', 0, input.brake && p.vF > 1);`,
    `        airPre(player, 0.016); // PHASE5
        updateRace(0.016, input, performance.now() / 1000);
        if (race) {
          const p = player;
          airPost(p, 0.016, input); // PHASE5
          syncCar(p.vis, p.x, p.z, p.yaw, p.vF, 0.016, p.steer, p.boosting && input.throttle && race.state === 'run', 0, input.brake && p.vF > 1);
          airVisual(p.vis, p, 0.016); // PHASE5`],
  ['test hooks',
    `    get paused() { return paused; },`,
    `    get paused() { return paused; },
    get air() { return airInfo(); }, JUMPS: world.jumps, // PHASE5
    snapCam() { cameraSnap(); }, // PHASE5: test hook, snaps the chase camera after a teleport`],
]);

// ---- documentation and screenshot script (same edits as the working tree)
patch('scripts/make-shots.mjs', [['phase5 shots', "  await jpg('checkpoint');\n", "  await jpg('checkpoint');\n\n  // PHASE5: world, hills and air shots (free roam): Twin Peaks, Russian Hill, Lombard, Bay Bridge, wet night, airborne jump\n  {\n    const pose = async (x, z, yaw, speed, name) => {\n      await page.evaluate(([x, z, yaw, speed]) => {\n        const S = window.__sfu;\n        S.player.x = x; S.player.z = z; S.player.yaw = yaw; S.player.vx = Math.sin(yaw) * speed; S.player.vz = Math.cos(yaw) * speed; S.player.vF = speed; S.player.vL = 0;\n        S.sim(0.05, { throttle: true }); if (S.snapCam) S.snapCam();\n      }, [x, z, yaw, speed]);\n      await page.waitForTimeout(1400);\n      await page.evaluate(() => window.__sfu.snapCam && window.__sfu.snapCam());\n      await page.waitForTimeout(700);\n      await jpg('phase5-' + name);\n    };\n    await page.evaluate(() => window.__sfu.startById('free'));\n    await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 20000 });\n    await page.waitForTimeout(600);\n    await page.evaluate(() => { const R = window.__sfu.race; if (R) R.rivals.forEach((rv) => { rv.finished = true; rv.s = -9000; }); });\n    await pose(-2453, 3455, 1.92, 3, 'twinpeaks');      // Twin Peaks Blvd at the summit, looking to downtown\n    await pose(47, -1787, 0.15, 4, 'russianhill');       // Hyde St at the Russian Hill summit, downhill to the bay\n    await pose(46, -1886, 2.03, 3, 'lombard');           // Lombard St at Hyde St, east down the hill\n    { const x = 4450, z = -1640; await pose(x, z, Math.atan2(6500 - x, -2870 - z), 6, 'baybridge'); }\n    await pose(2798, -477, -2.67, 4, 'wet-night');       // The Embarcadero south, wet night street\n    await page.evaluate(() => {\n      const S = window.__sfu, j = S.JUMPS[0];\n      S.player.x = j.x - j.ux * 46; S.player.z = j.z - j.uz * 46; S.player.yaw = Math.atan2(j.ux, j.uz);\n      S.player.vx = j.ux * 34; S.player.vz = j.uz * 34; S.player.vF = 34; S.player.vL = 0;\n      S.sim(0.05, { throttle: true });\n      for (let i = 0; i < 140; i++) { S.sim(0.016, { throttle: true }); const a = S.air; if (a.air && a.vy < 6.5) break; }\n      if (S.snapCam) S.snapCam();\n    });\n    await jpg('phase5-jump-air');\n  }\n"]]);
patch('CREDITS.md', [['terrain credit', "| Three.js core + EffectComposer", "| Terrain elevation (DEM) for San Francisco, Treasure Island and the East Bay shore | AWS Open Data — Terrain Tiles (Mapzen Terrarium tiles, z=13; sources SRTM, USGS 3DEP/NED) — https://registry.opendata.aws/terrain-tiles/ | Public domain / CC-BY 4.0 (as published by the registry) | `src/sfdem-data.js`, built by `scripts/build-dem.mjs` |\n| Three.js core + EffectComposer"]]);
if (!fs.readFileSync(path.join(root, 'LICENSES.md'), 'utf8').includes('AWS Open Data terrain tiles')) fs.appendFileSync(path.join(root, 'LICENSES.md'), "\n## AWS Open Data terrain tiles (DEM) - public domain / CC-BY 4.0\n\n- Source: AWS Open Data Registry, \"Terrain Tiles\" (Mapzen Terrarium tiles on S3), https://registry.opendata.aws/terrain-tiles/ — tile URL https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png, zoom 13.\n- Underlying data: SRTM (NASA), USGS 3DEP / NED and other public elevation sources, as listed by the registry.\n- Licence: public domain / CC-BY 4.0 as stated by the registry; credit: **Terrain data: AWS Terrain Tiles (Mapzen Terrarium), SRTM / USGS 3DEP**.\n- What is used: a 80 m grid of ground height in metres over San Francisco, the bay, Treasure Island and the East Bay shore, quantised to one byte per sample and baked into `src/sfdem-data.js` by `scripts/build-dem.mjs`. No tiles are shipped in the game.\n");
patch('PLAN.md', [['phase 5 plan', "To be defined by the next instruction. Do not start it in this phase.", "To be defined by the next instruction. Do not start it in this phase.\n## Phase 5 — World, hills and air (branch `phase-5-world`)\n\nWork in progress on branch `phase-5-world` (not merged to `main`).\n\n- [x] **Real hills.** `src/sfdem.js` + `src/sfdem-data.js`: real San Francisco elevation from AWS Terrain Tiles\n      (SRTM / USGS 3DEP, zoom 13, 80 m grid, 1.25 m vertical steps), generated by `scripts/build-dem.mjs`.\n      `terrainHeight` = DEM + land/water mask + bridge decks + jump ramps. Measured heights: Russian Hill 88.5 m,\n      Nob Hill 100.6 m, Telegraph Hill 83.7 m, Telegraph/Potrero 52.9 m, Twin Peaks 257.4 m, Pacific Heights 76.1 m,\n      Lombard at Hyde St 81.8 m falling to 38.3 m at Leavenworth St (a 43.6 m drop over 202 m, ~22 % grade).\n      Road strips are subdivided to 16 m so the asphalt follows the hills; buildings, lamps and props sit on the\n      terrain; the car pitches and rolls from the same `terrainHeight`.\n- [x] **Air and jumps.** `src/jumps.js` puts 7 marked ramps (striped wedge, neon chevrons, glowing edge rails and an\n      overhead neon sign with the jump name) on real streets: The Embarcadero at the Wharf, The Embarcadero at SoMa\n      (Ferry), I-80 MacArthur Maze (Oakland side), Lincoln Way, Sunset Blvd, Great Highway, Treasure Island Way.\n      The ramp is added to `terrainHeight`, so it is part of the road for physics, camera, rivals and the road mesh.\n      `src/air.js` launches the car when the road falls away faster than the car can follow (crests and ramp lips).\n      Airborne: no steering, throttle or grip, a slight nose drop, then landing on the road surface with a\n      suspension bounce, a small speed loss and a wobble. Natural crests launch the car on Twin Peaks at race speed.\n- [x] **City look.** 8 procedural facade styles with their own albedo + lit-window emissive maps assigned per\n      district and per building (`src/facades.js`), instanced rooftop water tanks and AC units (`src/roofs.js`),\n      2,600 wet puddle quads with neon reflections at night plus wetter PBR asphalt (`src/wet.js`).\n      Treasure Island, Yerba Buena Island, the Oakland shore and the Berkeley shore now have streets, land and\n      buildings (`src/sfbridge.js`).\n- [x] **Landmarks.** Transamerica Pyramid as a real faceted 4-sided pyramid (212 m + spire, elevator wings, amber\n      floor bands), Golden Gate Park (Conservatory of Flowers, de Young tower, Japanese Tea Garden pagoda and\n      torii, Stow Lake, lawns and lamps), Treasure Island rotunda, plus the Phase 1 landmarks.\n- [x] **Bridges and roads east.** Bay Bridge east span (I-80) from the existing deck to Oakland, an I-80/I-580\n      branch to Berkeley, and street grids on both sides. `air.js` cancels the `x = 4800` player clamp on the\n      bridge corridor (a `// PHASE5` hook) because `src/playbase.js` is owned by another chat.\n- [ ] Not done: moving traffic/pedestrians are unchanged from Phase 1 (static pedestrians and race traffic);\n      no lane arrows or traffic-light logic; DEM is 80 m so building pads are levelled from the lowest corner.\n"]]);
patch('ARCHITECTURE.md', [['phase 5 section', "## Test hooks (`window.__sfu`)", "## Phase 5 world, hills and air (branch `phase-5-world`)\n\n- **Real hills**: `src/sfdem.js` + `src/sfdem-data.js` hold a real DEM (AWS Terrain Tiles, 80 m grid, 1.25 m steps). `baseHeight` uses `demAt(x, z)` instead of analytic Gaussian hills, so Nob Hill, Russian Hill, Telegraph Hill, Twin Peaks, Potrero, Pacific Heights and Lombard Street have real heights and grades. Road strips are subdivided to 16 m so ribbons follow the hills.\n- **Air and jumps**: `src/jumps.js` places 7 marked ramps on real streets (Embarcadero Wharf, Embarcadero Ferry, I-80 MacArthur Maze, Lincoln Way, Sunset Blvd, Great Highway, Treasure Island). `jumpLift` is added to `terrainHeight`, so the ramp is part of the road for the car, camera, rivals and physics. `src/air.js` (hooked from `main.js` with `// PHASE5` lines) launches the car when the road falls away faster than gravity can follow (crests and ramp lips): in the air there is no steering, throttle or grip, a slight nose drop, then landing on the road surface with a suspension bounce, a speed loss and a wobble. Natural crest launches and 7 ramps are tested by `tests/phase5-world.mjs`.\n- **City look**: `src/facades.js` adds 8 procedural facade styles (brick, brownstone, Victorian bay windows, warehouse, art deco, glass, warm glass, apartments) with their own albedo and lit-window emissive maps, assigned per district and per building; `src/roofs.js` adds instanced water tanks and AC units; `src/wet.js` adds 2,600 additive puddle quads with neon reflections (night only) and the asphalt material is wetter (lower roughness, more metalness. `src/sfbridge.js` adds streets and buildings on Treasure Island, Yerba Buena Island, Oakland and Berkeley plus the east span and the Berkeley branch (`EXTRA_LAND5`).\n- **Landmarks**: `src/landmarks5.js` builds the Transamerica Pyramid as a real faceted 4-sided pyramid (212 m + spire, elevator wings), Golden Gate Park (Conservatory of Flowers, de Young tower, Tea Garden pagoda and torii, Stow Lake, lawns) and Treasure Island's administration rotunda.\n- **East bound hook**: `playbase.js` clamps the player at x = 4800; `air.js` cancels that clamp on the bridge corridor so Oakland and Berkeley are drivable without editing `playbase.js`.\n\n## Test hooks (`window.__sfu`)"], ['test hooks list', "paused, setDay, day, ROUTES, CARS, SPRINTS, RIVALS,", "paused, air, JUMPS, snapCam(), setDay, day, ROUTES, CARS, SPRINTS, RIVALS,"]]);
console.log(`PHASE5 edits applied (${changed} replacements)`);
