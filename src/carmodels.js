// SF Underground - real car models (GLB) for the garage and the road.
// Each GLB is embedded as a base64 classic script in public/models/cars/data/<key>.js so it can be
// parsed with THREE.GLTFLoader from file:// (fetch/XHR cannot read local files in a browser).
// manifest.json lists, per model, the wheel node names and the material roles (paint, rims, glass, lights).
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import MANIFEST from '../public/models/cars/manifest.json';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const cache = new Map();   // key -> { scene } | 'loading' | 'failed'
const waiters = new Map(); // key -> [callback]

// Model spec (key, file, wheels, materials) for a garage car id, or null when the car is procedural only.
export function modelSpec(carId) {
  // dataAvailable is set by tools/build-data.mjs once public/models/cars/data/<key>.js exist.
  // Without those embedded GLBs the game uses the procedural cars and never requests missing scripts.
  if (!MANIFEST.dataAvailable) return null;
  const key = MANIFEST.cars[carId];
  if (!key || !MANIFEST.models[key]) return null;
  return { key, ...MANIFEST.models[key] };
}

function base64ToBuffer(b64) {
  const bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
  return u8.buffer;
}

function loadScript(key) {
  return new Promise((resolve, reject) => {
    const have = () => (typeof window !== 'undefined' && window.SFU_CARMODELS && window.SFU_CARMODELS[key]) || null;
    if (have()) return resolve(have());
    const s = document.createElement('script');
    s.src = new URL('public/models/cars/data/' + key + '.js', document.baseURI).href;
    s.async = true;
    s.onload = () => (have() ? resolve(have()) : reject(new Error('model data missing: ' + key)));
    s.onerror = () => reject(new Error('model data failed to load: ' + key));
    document.head.appendChild(s);
  });
}

// Returns the parsed template scene if it is ready (and calls onReady at once), else starts loading,
// calls onReady(templateScene) when the GLB is parsed, and returns null meanwhile.
export function getModel(key, onReady) {
  const hit = cache.get(key);
  if (hit && hit.scene) { if (onReady) onReady(hit.scene); return hit.scene; }
  if (hit === 'failed') return null;
  if (onReady) { if (!waiters.has(key)) waiters.set(key, []); waiters.get(key).push(onReady); }
  if (!hit) {
    cache.set(key, 'loading');
    loadScript(key)
      .then((b64) => loader.parseAsync(base64ToBuffer(b64), ''))
      .then((gltf) => {
        cache.set(key, { scene: gltf.scene });
        const list = waiters.get(key) || [];
        waiters.delete(key);
        for (const cb of list) { try { cb(gltf.scene); } catch (e) { /* keep the game running if one car fails */ } }
      })
      .catch(() => { cache.set(key, 'failed'); waiters.delete(key); });
  }
  return null;
}

// Start loading every model in the background (called after the first car is built).
export function preloadModels() {
  if (!MANIFEST.dataAvailable) return;
  for (const key of Object.keys(MANIFEST.models)) getModel(key, null);
}
