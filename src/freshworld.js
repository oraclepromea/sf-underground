// SF Underground - FRESH WORLD (world/fresh): flat ground, one 200 m SF street block built from real
// vinish.dev GLB props/traffic, a custom 5-lane road and a modular SF street wall (src/freshbuildings.js).
import * as THREE from './three.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makeEnvironment, terrainHeight as sfTerrainHeight } from './sfworld.js';
import { asphaltCanvas, concreteCanvas, canvasTex, rng, paintCanvas } from './freshtextures.js';
import { buildStreetBuildings } from './freshbuildings.js';

// Block placement: offset by 1.6 m so the untouched free-roam/menu X (1283) sits in a travel lane.
export const BLOCK = { x: 1281.4, z: -600, halfLen: 104 };
export const ROAD_Y = 0.15;      // top of the asphalt
export const SW_Y = 0.27;        // top of the pavement / building base
export const GROUND_Y = -0.3;    // flat ground plane; road and pavement bases sit on it
export const ROAD_HALF = 8.0;    // 16 m road: 2 lanes each way + parking lane each side
export const CURB_X = 8.1;       // curb inner edge distance from centreline
export const FRONT_X = 12.7;     // pavement width 4.6 m, then the shop fronts
export const terrainHeight = () => ROAD_Y;

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

function showFreshError(key, file, err) {
  const msg = 'FRESH WORLD MODEL FAILED: ' + file + ' (' + key + ')';
  console.error('[freshworld] ' + msg, err || '');
  if (typeof window !== 'undefined') {
    window.__sfuFreshErrors = window.__sfuFreshErrors || [];
    window.__sfuFreshErrors.push({ key, file, error: String(err || 'unknown') });
  }
  if (typeof document !== 'undefined') {
    let el = document.getElementById('fresh-model-error');
    if (!el) {
      el = document.createElement('div'); el.id = 'fresh-model-error';
      el.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;background:#6b0f16;color:#fff;padding:9px 14px;border:1px solid #ff5a66;border-radius:6px;font:600 13px system-ui,sans-serif;max-width:90vw';
      document.body.appendChild(el);
    }
    el.style.display = 'block';
    el.textContent = msg + ' — ' + String(err && err.message ? err.message : err || 'unknown error');
  }
}

function base64ToBuffer(b64) {
  const bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
  return u8.buffer;
}

export function loadExtraModel(key) {
  if (cache.has(key)) return cache.get(key);
  const file = 'public/models/extra/' + key + '.glb';
  const scriptUrl = 'public/models/extra/data/' + key.replace(/\//g, '__') + '.js';
  const p = new Promise((resolve) => {
    const done = () => {
      const b64 = (typeof window !== 'undefined' && window.SFU_EXTRA && window.SFU_EXTRA[key]) || null;
      if (!b64) { showFreshError(key, file, 'model data missing: ' + scriptUrl); resolve(null); return; }
      loader.parseAsync(base64ToBuffer(b64), '').then((gltf) => {
        const root = gltf.scene;
        root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (o.material) {
              o.material.envMapIntensity = 0.75;
              if (/body|paint|car|van|bus|truck/i.test(o.material.name || '')) o.material.roughness = Math.max(0.52, o.material.roughness || 0.4);
            }
          }
        });
        resolve(root);
      }).catch((err) => { showFreshError(key, file, err); resolve(null); });
    };
    if (typeof window !== 'undefined' && window.SFU_EXTRA && window.SFU_EXTRA[key]) { done(); return; }
    const s = document.createElement('script');
    s.src = new URL(scriptUrl, document.baseURI).href; s.async = true;
    s.onload = done; s.onerror = () => { showFreshError(key, file, 'script failed to load: ' + scriptUrl); resolve(null); };
    document.head.appendChild(s);
  });
  cache.set(key, p);
  return p;
}

// Traffic model footprint table (metres, measured from the vinish low-poly pack).
const VEHICLE_DIMS = {
  'low-poly-cars/taxi-01': [1.84, 4.81], 'low-poly-cars/sedan-01': [1.84, 4.81], 'low-poly-cars/hatchback-01': [1.8, 4.2],
  'low-poly-cars/police-car-01': [1.86, 4.8], 'low-poly-cars/suv-01': [1.95, 4.9], 'low-poly-cars/pickup-truck-01': [1.98, 5.3],
  'low-poly-cars/delivery-van-01': [2.08, 5.48], 'low-poly-cars/box-truck-01': [2.25, 6.4], 'low-poly-cars/city-bus-01': [2.8, 11.12],
  'low-poly-cars/sports-car-01': [1.9, 4.6], 'low-poly-cars/race-car-01': [1.9, 4.7], 'low-poly-cars/rally-car-01': [1.9, 4.5],
};

export function buildWorld(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const ENV_DAY = makeEnvironment(renderer, true), ENV_NIGHT = makeEnvironment(renderer, false);
  let dayMode = false;
  scene.background = ENV_NIGHT.sky; scene.backgroundIntensity = 0.45;
  scene.environment = ENV_NIGHT.env; scene.environmentIntensity = 0.7;
  scene.fog = new THREE.FogExp2(0x0a1220, 0.0085);

  const hemi = new THREE.HemisphereLight(0x9fb6da, 0x33353b, 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe8c8, 0.0);
  sun.position.set(BLOCK.x - 85, 110, BLOCK.z - 55); sun.target.position.set(BLOCK.x, 0, BLOCK.z);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -135; sun.shadow.camera.right = 135; sun.shadow.camera.top = 140; sun.shadow.camera.bottom = -140;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 320; sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x9bb8e8, 0.28); fill.position.set(BLOCK.x + 60, 45, BLOCK.z + 90); scene.add(fill);

  const BY = BLOCK.x, Z0 = BLOCK.z, HALF = BLOCK.halfLen;
  const rnd = rng(4242);

  // ONE flat ground plane. Road slab, pavement slabs, buildings and props all sit on it.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ color: 0x2f302f, roughness: 0.96, metalness: 0.02 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(BY, GROUND_Y, Z0); ground.receiveShadow = true; ground.name = 'fresh-ground-plane'; scene.add(ground);

  // ---- colliders (buildings, props and traffic boxes; traffic boxes move every frame)
  const boxes = [];
  const addBox = (cx, cz, hx, hz) => { const b = { cx, cz, hx, hz }; boxes.push(b); return b; };
  function collideCircle(x, z, r) {
    let hit = false, px = x, pz = z, nx = 0, nz = 0;
    for (const b of boxes) {
      const dx = px - b.cx, dz = pz - b.cz, ox = b.hx + r - Math.abs(dx), oz = b.hz + r - Math.abs(dz);
      if (ox > 0 && oz > 0) { hit = true; if (ox < oz) { const s = dx < 0 ? -1 : 1; px += s * ox; nx = s; nz = 0; } else { const s = dz < 0 ? -1 : 1; pz += s * oz; nx = 0; nz = s; } }
    }
    return { hit, px, pz, nx, nz };
  }
  const onStreet = (x, z, margin = 0) => Math.abs(x - BY) < ROAD_HALF + margin && Math.abs(z - Z0) < HALF + 8 + margin;

  // minimap
  const mm = document.createElement('canvas'); mm.width = 512; mm.height = 1024;
  const mg = mm.getContext('2d'); mg.fillStyle = '#07101c'; mg.fillRect(0, 0, 512, 1024);
  mg.fillStyle = '#34383d'; mg.fillRect(512 * (80 - 24) / 160, 0, 512 * 48 / 160, 1024);
  mg.fillStyle = '#4e545c'; mg.fillRect(512 * (80 - 8) / 160, 0, 512 * 16 / 160, 1024);
  const mmInfo = { x0: BY - 80, z0: Z0 - 200, kx: 512 / 160, kz: 1024 / 400 };

  let readyResolve; const ready = new Promise((r) => { readyResolve = r; });
  let freshReady = false;

  // ---- ROAD + PAVEMENT (custom 5-lane SF street: 2 lanes each way + parking lane each side)
  const asphaltMap = canvasTex(asphaltCanvas(11), 4, 44);
  const roadMat = new THREE.MeshPhysicalMaterial({
    map: asphaltMap, color: 0x8d9198, roughness: 0.46, metalness: 0.18, envMapIntensity: 0.95,
    clearcoat: 0.78, clearcoatRoughness: 0.16,
  });
  const concreteMap = canvasTex(concreteCanvas('#7e7f7a', 7), 5, 44);
  const walkMat = new THREE.MeshStandardMaterial({ map: concreteMap, color: 0xa9a9a2, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.4 });
  const curbMat = new THREE.MeshStandardMaterial({ map: canvasTex(concreteCanvas('#8d8d87', 3), 1, 30), color: 0xcfcfc7, roughness: 0.78, metalness: 0.02 });
  function addMesh(geo, mat, x, y, z, name) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = false; if (name) m.name = name; scene.add(m); return m; }

  // road slab: bottom sits on the flat ground plane, top at ROAD_Y
  addMesh(new THREE.BoxGeometry(ROAD_HALF * 2, ROAD_Y - GROUND_Y, HALF * 2 + 1.0), roadMat, BY, (ROAD_Y + GROUND_Y) / 2, Z0, 'fresh-road');
  // pavement slabs behind each curb (extend under the buildings so nothing floats)
  for (const side of [-1, 1]) {
    const w = 22.0, cx = BY + side * (CURB_X + 0.22 + w / 2);
    addMesh(new THREE.BoxGeometry(w, SW_Y - GROUND_Y, HALF * 2 + 1.0), walkMat, cx, (SW_Y + GROUND_Y) / 2, Z0, 'fresh-sidewalk');
    addMesh(new THREE.BoxGeometry(0.26, 0.15, HALF * 2 + 1.0), curbMat, BY + side * (CURB_X + 0.13), ROAD_Y + 0.075, Z0, 'fresh-curb');
  }

  // road markings
  // faded / chipped road paint with worn alpha
  const mkW = new THREE.MeshStandardMaterial({ map: canvasTex(paintCanvas('#d8d6c8', 31), 1, 2), roughness: 0.86, metalness: 0.02, transparent: true, opacity: 0.94, polygonOffset: true, polygonOffsetFactor: -1 });
  const mkY = new THREE.MeshStandardMaterial({ map: canvasTex(paintCanvas('#d2a637', 33), 1, 2), roughness: 0.87, metalness: 0.02, transparent: true, opacity: 0.96, polygonOffset: true, polygonOffsetFactor: -1 });
  const markY = ROAD_Y + 0.006;
  function mark(mat, w, d, x, z, ry = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), mat); m.position.set(x, markY, z); m.rotation.y = ry; m.receiveShadow = true; m.castShadow = false; scene.add(m); return m; }
  // double yellow centre line (slightly broken/worn by splitting into pieces)
  for (const off of [-0.15, 0.15]) for (let z = Z0 - HALF + 1; z < Z0 + HALF - 1; z += 26) { const len = Math.min(25.4, Z0 + HALF - 1 - z); mark(mkY, 0.11, len, BY + off, z + len / 2); }
  // lane dividers at ±3.05 m (dashed white) and parking-lane lines at ±5.8 m (solid, worn)
  for (const side of [-1, 1]) {
    for (let z = Z0 - HALF + 2; z < Z0 + HALF - 2; z += 9) mark(mkW, 0.11, 3.0, BY + side * 3.05, z + 1.5);
    for (let z = Z0 - HALF + 1; z < Z0 + HALF - 1; z += 18) { const len = Math.min(17.4, Z0 + HALF - 1 - z); mark(mkW, 0.1, len, BY + side * 5.8, z + len / 2); }
  }
  // crosswalks at both ends + stop lines
  for (const cwz of [Z0 - 86, Z0 + 86]) {
    for (let x = -7.15; x <= 7.15; x += 1.25) mark(mkW, 0.58, 3.0, BY + x, cwz, 0);
    mark(mkW, 7.3, 0.34, BY - 4.1, cwz - 2.4);
    mark(mkW, 7.3, 0.34, BY + 4.1, cwz + 2.4);
  }
  // storm drains along both curbs (frame + slots)
  const drainMat = new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.55, metalness: 0.65 });
  for (const side of [-1, 1]) {
    for (let z = Z0 - 92; z <= Z0 + 92; z += 26) {
      const x = BY + side * (ROAD_HALF - 0.42);
      mark(drainMat, 0.44, 1.15, x, z);
      for (let k = -2; k <= 2; k++) { const slot = mark(drainMat, 0.36, 0.07, x, z + k * 0.2); slot.position.y += 0.008; slot.material = new THREE.MeshStandardMaterial({ color: 0x070809, roughness: 0.7 }); }
    }
  }
  // manhole covers
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.5, metalness: 0.6 });
  const mhGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.014, 20);
  for (const [x, z] of [[-1.6, -620], [4.4, -556], [-4.3, -518], [1.7, -678], [-1.5, -572], [4.3, -634]]) {
    const m = new THREE.Mesh(mhGeo, ironMat); m.position.set(BY + x, ROAD_Y + 0.009, Z0 + (z - Z0)); m.receiveShadow = true; scene.add(m);
  }
  // uneven repaired asphalt patches (slightly different tone/level, tar seams)
  const patchMats = [0x74787e, 0x5c6066, 0x8b8e92, 0x64686e].map((c) => new THREE.MeshStandardMaterial({ map: canvasTex(asphaltCanvas(20 + c % 7), 1, 2), color: c, roughness: 0.52, metalness: 0.14, envMapIntensity: 0.8 }));
  const tarMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.65, metalness: 0.1 });
  for (let i = 0; i < 14; i++) {
    const px = BY + (rnd() < 0.5 ? -1 : 1) * (1.7 + rnd() * 4.9), pz = Z0 - 92 + rnd() * 184;
    const pw = 1.4 + rnd() * 2.0, pl = 2.5 + rnd() * 6.0, ry = (rnd() - 0.5) * 0.07;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.14, 0.006, pl + 0.14), tarMat); seam.position.set(px, ROAD_Y + 0.008, pz); seam.rotation.y = ry; scene.add(seam);
    const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.008, pl), patchMats[i % patchMats.length]); p.position.set(px, ROAD_Y + 0.011, pz); p.rotation.y = ry; p.receiveShadow = true; scene.add(p);
  }
  // dark tar crack snakes on the road
  for (let i = 0; i < 16; i++) {
    let cx = BY + (rnd() - 0.5) * 14, cz = Z0 - 95 + rnd() * 190;
    for (let k = 0; k < 5; k++) { const seg = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.004, 0.9 + rnd() * 1.8), tarMat); seg.position.set(cx, ROAD_Y + 0.005, cz); seg.rotation.y = (rnd() - 0.5) * 1.1; scene.add(seg); cx += (rnd() - 0.5) * 1.3; cz += (rnd() - 0.5) * 1.5; }
  }

  // ---- BUILDINGS (12 SF facade archetypes, unique seed/palette/sign per block)
  const buildingRes = buildStreetBuildings({ scene, bx: BY, z0: Z0, baseY: SW_Y, frontOffset: FRONT_X, count: 11, step: 17.4 });
  for (const c of buildingRes.colliders) boxes.push(c);

  // ---- LIGHTS (street lamps + neon sign lights)
  const lampLights = [];
  const signLights = [];
  function addPointLight(x, y, z, color, intensity, distance, decay = 2) {
    const l = new THREE.PointLight(new THREE.Color(color), intensity, distance, decay);
    l.position.set(x, y, z); scene.add(l); return l;
  }
  // neon sign lights for every other shop (all signs are emissive meshes)
  buildingRes.signLights.forEach((sl, i) => {
    if (i % 2 === 0) signLights.push(addPointLight(sl.x, sl.y + 0.1, sl.z, sl.color, 14, 15));
  });

  // ---- PROPS + TRAFFIC (real GLB models, loaded async)
  const propPlacements = [
    // key, x offset from BY, z, rotation y, collider half x/z
    ...Array.from({ length: 8 }, (_, k) => { const z = Z0 - 84 + k * 24; return k % 2 === 0 ? ['city-kit/street-light', 8.85, z, -Math.PI / 2, 0.3, 0.3, 'lamp'] : ['city-kit/street-light', -8.85, z, Math.PI / 2, 0.3, 0.3, 'lamp']; }),
    ['city-kit/fire-hydrant', 8.55, Z0 - 64, 0.4, 0.24, 0.24],
    ['city-kit/fire-hydrant', -8.55, Z0 + 22, -0.6, 0.24, 0.24],
    ['city-kit/fire-hydrant', 8.55, Z0 + 58, 1.1, 0.24, 0.24],
    ['city-kit/traffic-signal', 9.1, Z0 + 92, 0, 0.4, 0.4],
    ['city-kit/traffic-signal', -9.1, Z0 - 92, Math.PI, 0.4, 0.4],
    ['street/bus-stop', -10.6, Z0 - 34, Math.PI / 2, 1.15, 2.05],
    ['street/billboard', -11.1, Z0 + 32, Math.PI / 2, 1.15, 3.25],
    ['street/litter-bin', 8.9, Z0 - 76, 0, 0.35, 0.35],
    ['street/litter-bin', -8.9, Z0 - 26, 0, 0.35, 0.35],
    ['street/litter-bin', 8.9, Z0 + 20, 0, 0.35, 0.35],
    ['street/parking-meter', 8.6, Z0 - 44, 0, 0.18, 0.18],
    ['street/parking-meter', 8.6, Z0 - 40, 0, 0.18, 0.18],
    ['street/parking-meter', -8.6, Z0 + 2, 0, 0.18, 0.18],
    ['street/parking-meter', -8.6, Z0 + 6, 0, 0.18, 0.18],
    ['street/vending-machine', 12.05, Z0 - 46, -Math.PI / 2, 0.48, 0.48],
    ['street/utility-pole', 9.0, Z0 - 90, 0, 0.28, 0.28],
    ['street/stop-sign', -8.6, Z0 + 88, Math.PI / 2, 0.2, 0.2],
  ];

  // Traffic layout (lanes: inner ±1.6, outer ±4.3, parking ±6.95). Every vehicle starts >= 45 m from spawn.
  // Right-hand US traffic: heading -Z uses the +X lanes, heading +Z uses the -X lanes.
  const trafficDefs = [
    // model, lane x, z, dir (+1 = +Z, -1 = -Z), speed, parked
    ['low-poly-cars/taxi-01', 4.3, Z0 - 70, -1, 7.0, false],
    ['low-poly-cars/delivery-van-01', 1.6, Z0 + 80, -1, 6.4, false],
    ['low-poly-cars/city-bus-01', -4.3, Z0 - 64, 1, 5.4, false],
    ['low-poly-cars/sedan-01', -1.6, Z0 + 52, 1, 6.7, false],
    ['low-poly-cars/pickup-truck-01', 6.95, Z0 - 54, -1, 0, true],
    ['low-poly-cars/suv-01', -6.95, Z0 + 58, 1, 0, true],
    ['low-poly-cars/hatchback-01', 6.95, Z0 + 86, -1, 0, true],
  ];
  const traffic = [];

  (async () => {
    // Props
    const propKeys = [...new Set(propPlacements.map((p) => p[0]))];
    const propScenes = {};
    await Promise.all(propKeys.map(async (k) => { propScenes[k] = await loadExtraModel(k); }));
    for (const [key, dx, z, ry, hx, hz, kind] of propPlacements) {
      const src = propScenes[key]; if (!src) continue;
      const m = src.clone(true); m.position.set(BY + dx, SW_Y, z); m.rotation.y = ry; m.name = 'fresh-prop';
      if (key === 'city-kit/street-light') {
        m.traverse((o) => {
          if (o.isMesh && o.material && /lens/i.test(o.material.name || '')) {
            o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffc27a); o.material.emissiveIntensity = 0.85; o.material.color = new THREE.Color(0xffe0b0); o.material.toneMapped = true;
          }
        });
        // warm lamp head over the parking lane, casting light on road and pavement
        const lx = BY + dx + (dx > 0 ? -2.35 : 2.35);
        lampLights.push(addPointLight(lx, SW_Y + 7.85, z, 0xffb668, 42, 27, 2));
      }
      scene.add(m);
      boxes.push({ cx: BY + dx, cz: z, hx, hz });
    }

    // Traffic GLBs + colliders
    await Promise.all([...new Set(trafficDefs.map((t) => t[0]))].map((k) => loadExtraModel(k)));
    for (const [key, lane, z, dir, speed, parked] of trafficDefs) {
      const src = await loadExtraModel(key); if (!src) continue;
      const dims = VEHICLE_DIMS[key] || [1.9, 4.8];
      const m = src.clone(true); m.position.set(BY + lane, ROAD_Y, z); m.rotation.y = dir < 0 ? Math.PI : 0; m.name = 'fresh-traffic';
      scene.add(m);
      const col = { cx: BY + lane, cz: z, hx: dims[0] / 2 + 0.18, hz: dims[1] / 2 + 0.18 };
      boxes.push(col);
      traffic.push({ key, mesh: m, x: BY + lane, z, dir, speed, parked, col, halfW: dims[0] / 2, halfL: dims[1] / 2 });
    }

    freshReady = true;
    if (typeof window !== 'undefined') window.__sfuFreshReady = true;
    if (typeof window !== 'undefined') window.__sfuFresh = { traffic, buildingCount: buildingRes.built.length, styles: buildingRes.built.map((b) => b.style), signLights: signLights.length, lampLights: lampLights.length };
    readyResolve(true);
  })();

  function update(dt, now, px, pz) {
    // Only move traffic while actually driving (menu keeps vehicles parked at their spaced start positions).
    const hud = typeof document !== 'undefined' ? document.getElementById('hud') : null;
    const driving = hud && !hud.classList.contains('hidden');
    if (!driving || !traffic.length) return;
    const step = Math.min(0.05, Math.max(0, dt || 0));
    const zMin = Z0 - HALF - 14, zMax = Z0 + HALF + 14;
    for (const v of traffic) {
      if (v.parked) continue;
      // Keep a safe gap behind the player when the player is ahead in the same lane.
      let hold = false;
      if (Number.isFinite(px) && Number.isFinite(pz) && Math.abs(px - v.x) < 2.1) {
        const ahead = (pz - v.z) * v.dir;
        if (ahead > 0.8 && ahead < 9.0) hold = true;
      }
      // Also keep a gap behind slower traffic ahead in the same lane.
      for (const o of traffic) {
        if (o === v || o.parked || Math.abs(o.x - v.x) > 0.5) continue;
        const ahead = (o.z - v.z) * v.dir;
        if (ahead > 0.5 && ahead < v.halfL + o.halfL + 3.0) { hold = true; break; }
      }
      if (!hold) v.z += v.dir * v.speed * step;
      if (v.dir < 0 && v.z < zMin) v.z = zMax;
      else if (v.dir > 0 && v.z > zMax) v.z = zMin;
      v.mesh.position.z = v.z;
      v.col.cz = v.z;
    }
  }

  function setDaylight(on) {
    dayMode = !!on;
    scene.background = dayMode ? ENV_DAY.sky : ENV_NIGHT.sky;
    scene.environment = dayMode ? ENV_DAY.env : ENV_NIGHT.env;
    scene.backgroundIntensity = dayMode ? 0.85 : 0.45; scene.environmentIntensity = dayMode ? 0.85 : 0.7;
    sun.intensity = dayMode ? 2.5 : 0.0; fill.intensity = dayMode ? 0.5 : 0.28; hemi.intensity = dayMode ? 1.0 : 0.55;
    scene.fog.color.setHex(dayMode ? 0xb9cde2 : 0x0a1220); scene.fog.density = dayMode ? 0.0045 : 0.0085;
  }
  return { scene, terrainHeight, terrainHeightAt: terrainHeight, collideCircle, onStreet, addBox, addCircle: () => {}, buildings: boxes, update, setDaylight, get dayMode() { return dayMode; }, minimap: mm, mmInfo, env: ENV_NIGHT.env, fresh: true, ready, get freshReady() { return freshReady; } };
}
