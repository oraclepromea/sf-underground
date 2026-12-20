// SF Underground - FRESH WORLD (world/fresh): flat ground, one 200 m street block built from the
// real vinish.dev GLB packs in public/models/extra/. No procedural buildings, no boxy fallback.
import * as THREE from './three.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makeEnvironment } from './sfworld.js';

// Block placement: centred on the old free-roam/menu spot so the hero car and menu camera see it.
export const BLOCK = { x: 1283, z: -600, halfLen: 104 };
export const ROAD_Y = 0.15;      // top of the road / sidewalk tiles
export const GROUND_Y = -0.3;    // flat ground plane; road tile bases sit exactly on it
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

// Load one real GLB from public/models/extra/<key>.glb via the base64 data script (file:// safe).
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
        root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.8; } });
        resolve(root);
      }).catch((err) => { showFreshError(key, file, err); resolve(null); });
    };
    if (typeof window !== 'undefined' && window.SFU_EXTRA && window.SFU_EXTRA[key]) { done(); return; }
    const s = document.createElement('script');
    s.src = new URL(scriptUrl, document.baseURI).href;
    s.async = true;
    s.onload = done;
    s.onerror = () => { showFreshError(key, file, 'script failed to load: ' + scriptUrl); resolve(null); };
    document.head.appendChild(s);
  });
  cache.set(key, p);
  return p;
}

export function buildWorld(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const ENV_DAY = makeEnvironment(renderer, true), ENV_NIGHT = makeEnvironment(renderer, false);
  let dayMode = true;
  scene.background = ENV_DAY.sky; scene.backgroundIntensity = 0.85;
  scene.environment = ENV_DAY.env; scene.environmentIntensity = 0.85;
  scene.fog = new THREE.FogExp2(0xb9cde2, 0.0055);

  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4b4f55, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5);
  sun.position.set(BLOCK.x - 85, 110, BLOCK.z - 55); sun.target.position.set(BLOCK.x, 0, BLOCK.z);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -130; sun.shadow.camera.right = 130; sun.shadow.camera.top = 140; sun.shadow.camera.bottom = -140;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 320; sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5); fill.position.set(BLOCK.x + 60, 45, BLOCK.z + 90); scene.add(fill);

  const BY = BLOCK.x, Z0 = BLOCK.z, HALF = BLOCK.halfLen, TILE = 16;
  // ONE flat ground plane. Everything sits on it: road tiles (base -0.3), sidewalk blocks and buildings.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ color: 0x45443f, roughness: 0.96, metalness: 0.02 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(BY, GROUND_Y, Z0); ground.receiveShadow = true; ground.name = 'fresh-ground-plane'; scene.add(ground);

  // Building / prop colliders (axis aligned, matching the rotated building footprints).
  const boxes = [];
  const addBox = (cx, cz, hx, hz) => { boxes.push({ cx, cz, hx, hz }); };
  function collideCircle(x, z, r) {
    let hit = false, px = x, pz = z, nx = 0, nz = 0;
    for (const b of boxes) {
      const dx = px - b.cx, dz = pz - b.cz, ox = b.hx + r - Math.abs(dx), oz = b.hz + r - Math.abs(dz);
      if (ox > 0 && oz > 0) { hit = true; if (ox < oz) { const s = dx < 0 ? -1 : 1; px += s * ox; nx = s; nz = 0; } else { const s = dz < 0 ? -1 : 1; pz += s * oz; nx = 0; nz = s; } }
    }
    return { hit, px, pz, nx, nz };
  }
  const onStreet = (x, z, margin = 0) => Math.abs(x - BY) < 4.2 + margin && Math.abs(z - Z0) < HALF + 8 + margin;

  // Minimap canvas for the new block.
  const mm = document.createElement('canvas'); mm.width = 512; mm.height = 1024;
  const mg = mm.getContext('2d');
  mg.fillStyle = '#07101c'; mg.fillRect(0, 0, 512, 1024);
  mg.fillStyle = '#3b4047'; mg.fillRect(512 * (80 - 24) / 160, 0, 512 * 48 / 160, 1024);
  mg.fillStyle = '#575d66'; mg.fillRect(512 * (80 - 8) / 160, 0, 512 * 16 / 160, 1024);
  const mmInfo = { x0: BY - 80, z0: Z0 - 200, kx: 512 / 160, kz: 1024 / 400 };

  let readyResolve; const ready = new Promise((r) => { readyResolve = r; });

  (async () => {
    // Road: 13 straight tiles = 208 m connected street with pavements. Sidewalk slabs fill the lots behind.
    const roadScene = await loadExtraModel('city-kit/road-straight');
    const walkScene = await loadExtraModel('city-kit/sidewalk-block');
    const tiles = Math.round((HALF * 2) / TILE); // 13
    for (let i = 0; i < tiles; i++) {
      const z = Z0 - HALF + TILE / 2 + i * TILE;
      if (roadScene) { const m = roadScene.clone(true); m.position.set(BY, 0, z); m.name = 'fresh-road-tile'; scene.add(m); }
      if (walkScene) for (const sx of [-1, 1]) { const w = walkScene.clone(true); w.position.set(BY + sx * 16, 0, z); w.name = 'fresh-sidewalk-lot'; scene.add(w); }
    }

    // Buildings: real apartment blocks from city-kit, facing the street at human scale.
    const aptA = await loadExtraModel('city-kit/apartment-block-01');
    const aptB = await loadExtraModel('city-kit/apartment-block-02');
    const bZ = []; for (let j = -5; j <= 5; j++) bZ.push(Z0 + j * 17);
    for (const side of [-1, 1]) {
      for (let j = 0; j < bZ.length; j++) {
        const isA = (j + (side > 0 ? 0 : 1)) % 2 === 0;
        const src = isA ? aptA : aptB;
        if (!src) continue;
        const b = src.clone(true);
        const x = BY + side * 16, z = bZ[j];
        // local +Z is the front door; turn it to face the road (right side faces -X, left side faces +X)
        b.position.set(x, ROAD_Y, z); b.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        b.name = 'fresh-building';
        scene.add(b);
        const hx = (isA ? 13.61 : 12.61) / 2, hz = (isA ? 14.72 : 11.22) / 2;
        addBox(x, z, hx + 0.35, hz + 0.35);
      }
    }

    // Real street props from street/ and city-kit/ packs.
    const propList = [
      // street lights along both kerbs (arm points over the road)
      ...Array.from({ length: 8 }, (_, k) => { const z = Z0 - 84 + k * 24; return k % 2 === 0 ? ['city-kit/street-light', BY + 5.1, z, -Math.PI / 2] : ['city-kit/street-light', BY - 5.1, z, Math.PI / 2]; }),
      ['city-kit/fire-hydrant', BY + 4.9, Z0 - 66, 0.4], ['city-kit/fire-hydrant', BY - 4.9, Z0 + 18, -0.6], ['city-kit/fire-hydrant', BY + 4.9, Z0 + 58, 1.1],
      ['city-kit/traffic-signal', BY + 4.6, Z0 + 94, 0], ['city-kit/traffic-signal', BY - 4.6, Z0 - 94, Math.PI],
      ['street/bus-stop', BY - 6.4, Z0 - 36, Math.PI / 2],
      ['street/billboard', BY - 7.0, Z0 + 34, Math.PI / 2],
      ['street/litter-bin', BY + 5.3, Z0 - 76, 0], ['street/litter-bin', BY - 5.3, Z0 - 28, 0], ['street/litter-bin', BY + 5.3, Z0 + 20, 0],
      ['street/parking-meter', BY + 4.75, Z0 - 44, 0], ['street/parking-meter', BY + 4.75, Z0 - 40, 0], ['street/parking-meter', BY - 4.75, Z0 + 2, 0], ['street/parking-meter', BY - 4.75, Z0 + 6, 0],
      ['street/vending-machine', BY + 8.65, Z0 - 46, -Math.PI / 2],
      ['street/utility-pole', BY + 5.4, Z0 - 88, 0],
      ['street/stop-sign', BY - 4.9, Z0 + 90, Math.PI / 2],
    ];
    const propKeys = [...new Set(propList.map((p) => p[0]))];
    const propScenes = {};
    await Promise.all(propKeys.map(async (k) => { propScenes[k] = await loadExtraModel(k); }));
    for (const [key, x, z, ry] of propList) {
      const src = propScenes[key]; if (!src) continue;
      const m = src.clone(true); m.position.set(x, ROAD_Y, z); m.rotation.y = ry; m.name = 'fresh-prop'; scene.add(m);
    }

    // Low-poly traffic pack vehicles parked / moving lanes (visual; the player car is the realistic pack car).
    const vehicles = [
      ['low-poly-cars/taxi-01', BY - 1.9, Z0 - 18, Math.PI],
      ['low-poly-cars/delivery-van-01', BY - 1.9, Z0 - 66, Math.PI],
      ['low-poly-cars/city-bus-01', BY + 1.8, Z0 - 74, 0],
      ['low-poly-cars/sedan-01', BY + 1.8, Z0 + 30, 0],
    ];
    await Promise.all(vehicles.map(async ([key, x, z, ry]) => {
      const src = await loadExtraModel(key); if (!src) return;
      const m = src.clone(true); m.position.set(x, ROAD_Y, z); m.rotation.y = ry; m.name = 'fresh-traffic'; scene.add(m);
    }));

    if (typeof window !== 'undefined') window.__sfuFreshReady = true;
    readyResolve(true);
  })();

  function update() {}
  function setDaylight(on) {
    dayMode = !!on;
    scene.background = dayMode ? ENV_DAY.sky : ENV_NIGHT.sky;
    scene.environment = dayMode ? ENV_DAY.env : ENV_NIGHT.env;
    scene.backgroundIntensity = dayMode ? 0.85 : 0.5; scene.environmentIntensity = dayMode ? 0.85 : 0.6;
    sun.intensity = dayMode ? 2.5 : 0.0; hemi.intensity = dayMode ? 1.0 : 0.25;
    scene.fog.color.setHex(dayMode ? 0xb9cde2 : 0x070b16);
  }
  return { scene, terrainHeight, terrainHeightAt: terrainHeight, collideCircle, onStreet, addBox, addCircle: () => {}, buildings: boxes, update, setDaylight, get dayMode() { return dayMode; }, minimap: mm, mmInfo, env: ENV_DAY.env, fresh: true, ready };
}
