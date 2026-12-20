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

// Show a visible error when a real car model cannot load. Never hide it behind a boxy fallback.
export function reportModelError(key, file, err) {
  const msg = 'CAR MODEL FAILED TO LOAD: ' + file + (key ? ' (' + key + ')' : '');
  console.error('[carmodels] ' + msg, err || '');
  if (typeof window !== 'undefined') { window.__sfuModelErrors = window.__sfuModelErrors || []; window.__sfuModelErrors.push({ key, file, error: String(err || 'unknown') }); }
  if (typeof document !== 'undefined') {
    let el = document.getElementById('car-model-error');
    if (!el) { el = document.createElement('div'); el.id = 'car-model-error'; el.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:99999;background:#6b0f16;color:#fff;padding:10px 16px;border:1px solid #ff5a66;border-radius:6px;font:600 13px/1.3 system-ui,sans-serif;max-width:90vw;text-align:center'; document.body.appendChild(el); }
    el.style.display = 'block'; el.textContent = msg + ' — ' + String(err && err.message ? err.message : err || 'unknown error');
  }
}
export function modelDataPath(key) { const m = MANIFEST.models[key]; return (m && m.data) || ('public/models/cars/data/' + key + '.js'); }

// Model spec (key, file, wheels, materials) for a garage car id, or null when the car has no GLB entry.
export function modelSpec(carId) {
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
  const rel = modelDataPath(key);
  const src = new URL(rel, document.baseURI).href;
  return new Promise((resolve, reject) => {
    const exKey = (MANIFEST.models[key] && MANIFEST.models[key].extraKey) || key;
    const have = () => (typeof window !== 'undefined' && ((window.SFU_CARMODELS && window.SFU_CARMODELS[key]) || (window.SFU_EXTRA && window.SFU_EXTRA[exKey]))) || null;
    if (have()) return resolve(have());
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => (have() ? resolve(have()) : reject(new Error('model data missing in ' + rel)));
    s.onerror = () => reject(new Error('script failed to load: ' + rel));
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
      .catch((err) => {
        cache.set(key, 'failed'); waiters.delete(key);
        reportModelError(key, modelDataPath(key) + ' (' + ((MANIFEST.models[key] && MANIFEST.models[key].file) || key + '.glb') + ')', err);
      });
  }
  return null;
}

// Start loading every model in the background (called after the first car is built).
export function preloadModels() {
  for (const key of Object.keys(MANIFEST.models)) getModel(key, null);
}
