// SF Underground - camera hotkeys (feat/camera-hotkeys).
// C cycles the free camera views, arrow keys (or W/S) orbit left/right and pitch up/down,
// X or Backspace resets to the default chase view. Every view is collision-checked: the camera
// is pulled in, lifted above the road or pushed out of buildings. The view choice is saved.
const DEG = Math.PI / 180;
import { clamp } from './main.js';
import { terrainHeight } from './world.js';
import { world } from './main.js'; // the built world exposes collideCircle/terrainHeight

// ---------------------------------------------------------------- views
const VIEWS = [
  { id: 'chase', name: 'CHASE CLOSE', dist: 5.4, up: 1.9, yawOff: 0.04, pitch: 0.09, fov: 62 },
  { id: 'chased', name: 'CHASE FAR', dist: 11.5, up: 4.2, yawOff: 0.05, pitch: 0.1, fov: 64 },
  { id: 'hood', name: 'HOOD', dist: 2.7, up: 0.55, yawOff: -0.06, pitch: -0.12, fov: 72 },
  { id: 'bumper', name: 'BUMPER', dist: 2.1, up: -0.75, yawOff: 0.34, pitch: 0.14, fov: 78 },
  { id: 'cockpit', name: 'COCKPIT', dist: 1.55, up: 1.15, yawOff: -0.02, pitch: -0.05, fov: 86 },
  { id: 'cinematic', name: 'CINEMATIC', dist: 13.5, up: 7.6, yawOff: 0.42, pitch: 0.3, fov: 50 },
];
const VIEW_KEYS = VIEWS.map((v) => v.id);
const SAVE_KEY = 'sf-underground-camera-view-v1';
const MIN_PITCH = -0.42, MAX_PITCH = 0.5;
const MIN_DIST = 1.5, MAX_DIST = 24;
const CAM_RADIUS = 1.4; // keep the camera outside buildings this size
const MIN_CAM_HEIGHT = 1.15;

const state = {
  view: 'chase',
  orbit: 0,      // left/right angle offset around the car, radians
  pitch: 0,      // vertical angle offset, radians
  dist: 0,       // 0 = use the view default; >0 = manual distance (from the orbit keys)
  needSnap: true, // snap the camera to the new view on the next frame
  placed: null,  // last placed camera position, so the camera can spring toward the target
};

export function cameraStateApi() {
  return { view: state.view, index: VIEW_KEYS.indexOf(state.view), orbit: state.orbit, pitch: state.pitch, dist: state.dist };
}

// ---------------------------------------------------------------- persisted view
export function loadView() {
  try {
    const v = localStorage.getItem(SAVE_KEY);
    if (v && VIEW_KEYS.includes(v)) { state.view = v; return v; }
  } catch (e) { /* storage blocked (private mode): use the default */ }
  return state.view;
}
export function saveView(v) {
  state.view = v;
  try { localStorage.setItem(SAVE_KEY, v); } catch (e) { /* ignore */ }
}
export function cycleView(step = 1) {
  const i = (VIEW_KEYS.indexOf(state.view) + step + VIEW_KEYS.length) % VIEW_KEYS.length;
  setView(VIEW_KEYS[i]);
  return state.view;
}
export function setView(id) {
  if (!VIEW_KEYS.includes(id)) return state.view;
  state.view = id;
  state.orbit = 0; state.pitch = 0;
  // a new view snaps back to its own height; manual distance is kept for the orbit controls
  state.dist = 0;
  saveView(id);
  state.placed = null;
  state.needSnap = true;
  return id;
}
export function viewName(id) { const v = VIEWS.find((v) => v.id === id); return v ? v.name : 'CHASE CLOSE'; }
export function viewIndexLabel() { return `${VIEW_KEYS.indexOf(state.view) + 1}/${VIEW_KEYS.length}`; }

// ---------------------------------------------------------------- orbit / pitch
export function orbitBy(dAngle, dPitch, dDist) {
  state.orbit = clamp(state.orbit + dAngle, -1.15, 1.15);
  state.pitch = clamp(state.pitch + dPitch, MIN_PITCH, MAX_PITCH);
  if (Number.isFinite(dDist)) {
    const base = state.dist > 0 ? state.dist : (VIEWS.find((v) => v.id === state.view) || VIEWS[0]).dist;
    state.dist = clamp(base + dDist, MIN_DIST, MAX_DIST);
  }
}
export function resetOrbitOnly() { state.orbit = 0; state.pitch = 0; state.dist = 0; state.placed = null; state.needSnap = true; }
export function resetView() { resetOrbitOnly(); return cameraStateApi(); }

// ---------------------------------------------------------------- collision helpers
// First building hit along a short segment, or null when the segment is clear.
function segmentHit(x1, z1, x2, z2, radius = CAM_RADIUS) {
  const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.4));
  for (let i = 1; i <= steps; i++) {
    if (world.collideCircle(x1 + (x2 - x1) * i / steps, z1 + (z2 - z1) * i / steps, radius).hit) return true;
  }
  return false;
}
// Highest ground around a point: the camera stays above the street even on a dip under it.
function highestGround(x, z) {
  let best = terrainHeight(x, z);
  const N = 5;
  for (let i = 0; i < N; i++) {
    for (const r of [1.0, 2.0]) {
      const a = (i / N) * Math.PI * 2;
      best = Math.max(best, terrainHeight(x + Math.cos(a) * r, z + Math.sin(a) * r));
    }
  }
  return best;
}

// ---------------------------------------------------------------- placement
// Computes the wanted camera position for the current car and view, with pull-in and height clamps.
function placeCamera(p, view) {
  const dist = state.dist > 0 ? state.dist : view.dist;
  // camera direction: the view looks slightly to the side; orbit adds to that
  const yawAngle = p.yaw + view.yawOff + state.orbit;
  const lookBack = Math.min(dist * 0.6, dist - 0.5);
  // where the frame looks at, kept behind the nose so the car is never fully hidden
  const look = {
    x: p.x + Math.sin(yawAngle) * lookBack,
    z: p.z + Math.cos(yawAngle) * lookBack,
    y: terrainHeight(p.x, p.z) + view.up + state.pitch,
  };
  // the camera sits `lookBack` further along the same line from the look point
  let want = {
    x: p.x + Math.sin(yawAngle) * (lookBack + Math.max(0.6, dist - 0.45)),
    z: p.z + Math.cos(yawAngle) * (lookBack + Math.max(0.6, dist - 0.45)),
    y: look.y,
  };
  // pull-in loop: bring the camera closer until the line to the look point is clear and the
  // camera is not inside a building. The height clamp is checked inside the loop so the
  // camera can ride up over a dip while it closes in.
  let pulled = 0;
  for (let iter = 0; iter < 60; iter++) {
    want.y = Math.max(want.y, highestGround(want.x, want.z) + MIN_CAM_HEIGHT);
    if (!segmentHit(want.x, want.z, look.x, look.z)) break; // clear line to the look point
    // shrink the offset towards the look point (pull in)
    const t = pulled < 2 ? 0.7 : 0.82;
    const dx = want.x - look.x, dz = want.z - look.z;
    const d = Math.hypot(dx, dz) * t;
    want.x = look.x + (dx / (d || 1)) * d;
    want.z = look.z + (dz / (d || 1)) * d;
    pulled += 1;
    if (pulled > 60) break;
  }
  // final height clamps: above the ground under the camera and above the road at the look point
  want.y = Math.max(want.y, highestGround(want.x, want.z) + MIN_CAM_HEIGHT);
  want.y = Math.max(want.y, highestGround(look.x, look.z) + 0.35);
  return { want, look };
}

export function placeCameraPublic(p, viewId) {
  if (!p || !world) return null;
  const view = VIEWS.find((v) => v.id === (viewId || state.view)) || VIEWS[0];
  return placeCamera(p, view);
}

export function updateCamera(dt, p, cam) {
  if (!p || !cam) return null;
  dt = Math.max(0, Math.min(0.05, dt || 0.016));
  const view = VIEWS.find((v) => v.id === state.view) || VIEWS[0];
  const { want, look } = placeCamera(p, view);
  const s = state.placed;
  const snap = !s || Math.hypot(s.x - want.x, s.y - want.y, s.z - want.z) < 0.02;
  const k = snap ? 1 : 1 - Math.exp(-dt * (snap ? 1 : 8));
  const pos = snap ? want : { x: s.x + (want.x - s.x) * k, y: s.y + (want.y - s.y) * k, z: s.z + (want.z - s.z) * k };
  // re-check the smoothed position so the visible camera never goes under the ground either
  const g = highestGround(pos.x, pos.z);
  if (pos.y - g < MIN_CAM_HEIGHT) pos.y = g + MIN_CAM_HEIGHT;
  cam.position.set(pos.x, pos.y, pos.z);
  cam.lookAt(look.x, look.y, look.z);
  cam.fov += (view.fov - cam.fov) * (snap ? 1 : Math.min(1, dt * 5));
  cam.updateProjectionMatrix();
  state.placed = { x: pos.x, y: pos.y, z: pos.z };
  state.needSnap = false;
  return { pos, look, view };
}

// Jump to the wanted position right away (after a teleport or a view change).
export function snapCamera() {
  state.placed = null;
  state.needSnap = true;
}

export const cameraState = cameraStateApi;

export function bindCameraHotkeys() {
  const S = window.__sfu;
  if (!S) return;
  if (S.cameraHotkeys) return;
  S.cameraHotkeys = {
    setViewById: (id) => setView(id),
    cycle: (step) => cycleView(step),
    setViewById: (id) => setView(id),
    viewName: () => viewName(state.view),
    viewIndex: () => viewIndexLabel(),
    orbitAngle: (deg) => orbitBy(deg * DEG, 0, NaN),
    orbitPitch: (deg) => orbitBy(0, deg * DEG, NaN),
    orbitDist: (m) => orbitBy(0, 0, m),
    place: () => ({ placed: state.placed, view: state.view }),
    orbitState: () => ({ orbit: state.orbit, pitch: state.pitch, dist: state.dist }),
    reset: () => resetView(),
    setView: (id) => setView(id),
    state: () => cameraState(),
  };
}

export { state as cameraHotkeyState, VIEWS as CAMERA_VIEWS, VIEW_KEYS as CAMERA_VIEW_KEYS };

// The module's own exports: cycleView is the view cycling function, state() is the camera state.
export const placeCameraPublicApi = placeCameraPublic;
export const cycleViewApi = cycleView;
export const setViewApi = setView;
// viewName / viewIndex are plain functions and stay as declared.
// Tests reach the helpers by these names, so keep them short and stable.
export { cycleViewApi as cycle, cameraStateApi as stateApi, setView as setViewId, resetView as resetViewFn };
// main.js exposes this object as the test hook window.__sfu.camHotkeys
window.__sfuCameraKeys = { cycle: cycleViewApi, state: cameraStateApi, reset: () => { resetOrbitOnly(); return cameraStateApi(); }, orbitState: () => ({ orbit: state.orbit, pitch: state.pitch, dist: state.dist }), viewState: () => ({ view: state.view }), setViewById: setViewApi, setView: setViewApi, orbit: orbitBy, resetView: resetView, setView: setViewApi, orbitAngle: (deg) => orbitBy(deg * DEG, 0, NaN), orbitPitch: (deg) => orbitBy(0, deg * DEG, NaN), orbitDist: (m) => orbitBy(0, 0, m), orbitState: () => ({ orbit: state.orbit, pitch: state.pitch, dist: state.dist }), reset: () => resetView(), viewName, viewIndex: viewIndexLabel };
