// SF Underground - main game controller.
import * as THREE from '../vendor/three-bundle.js';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from '../vendor/three-bundle.js';
import * as D from './data.js';
import { AudioEngine } from './audio.js';
import { buildWorld, terrainHeight } from './world.js';
import { buildShowroom } from './showroom.js';
import { buildCar, buildTrafficCar, disposeCar } from './car.js';
import { openEvents, setEventsTab } from './events.js';
import { openGarage } from './garage.js';

export const $ = (id) => document.getElementById(id);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
export const fmtTime = (t) => { if (t == null || !isFinite(t)) return '--:--'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };
const isMobile = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || innerWidth < 820;

// =================================================================== Save
const SAVE_KEY = 'sf-underground-save-v1';
function freshCarEntry(carId) {
  const car = D.CAR_BY_ID[carId];
  const freePaints = D.PAINTS.filter((p) => p.cost === 0).map((p) => p.id);
  const defPaint = D.PAINTS.find((p) => p.hex.toLowerCase() === car.defaultPaint.toLowerCase());
  const m = D.defaultMods(car.defaultPaint);
  if (defPaint && !freePaints.includes(defPaint.id)) freePaints.push(defPaint.id);
  return { owned: true, mods: m, paints: freePaints, neons: [], max: { engine: 0, turbo: 0, nitrous: 0, exhaust: 0, rims: 0, spoiler: 0, kit: 0, tint: 1, finish: 0 } };
}
function defaultSave() {
  return {
    v: 1, crew: '', cash: D.START_CASH, respect: 0, carId: 'kite',
    cars: { kite: freshCarEntry('kite') }, rivalsBeaten: 0, best: {}, earned: {},
    music: true, sfx: true, distance: 0,
  };
}
function loadSave() {
  const d = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return d;
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return d;
    for (const k of ['crew', 'cash', 'respect', 'carId', 'rivalsBeaten', 'best', 'earned', 'music', 'sfx', 'distance']) {
      if (s[k] !== undefined) d[k] = s[k];
    }
    if (s.cars && typeof s.cars === 'object') {
      for (const id in s.cars) {
        if (!D.CAR_BY_ID[id] || !s.cars[id] || !s.cars[id].owned) continue;
        const base = freshCarEntry(id);
        const e = s.cars[id];
        base.mods = { ...base.mods, ...(e.mods || {}) };
        base.paints = Array.from(new Set([...base.paints, ...(e.paints || [])]));
        base.neons = Array.isArray(e.neons) ? e.neons : [];
        base.max = { ...base.max, ...(e.max || {}) };
        d.cars[id] = base;
      }
    }
    if (!d.cars[d.carId]) d.carId = Object.keys(d.cars)[0] || 'kite';
    if (!d.cars.kite) d.cars.kite = freshCarEntry('kite');
  } catch (e) { /* corrupt save: start fresh */ }
  return d;
}
export const save = loadSave();
export function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

// =================================================================== Boot three.js
const canvasEl = $('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: !isMobile, powerPreference: 'high-performance' });
} catch (e) { $('loading').innerHTML = '<div class="ld-logo">WEBGL NOT AVAILABLE</div>'; throw e; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.2 : 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const world = buildWorld(renderer, { mobile: isMobile });
export const showroom = buildShowroom(world.env);
export const audio = new AudioEngine();

const raceCam = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.2, 5200);
const menuCam = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.2, 5200);

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(world.scene, menuCam);
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), isMobile ? 0.5 : 0.6, 0.5, 0.84);
composer.addPass(renderPass);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.setPixelRatio(renderer.getPixelRatio());
composer.setSize(window.innerWidth, window.innerHeight);

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  raceCam.aspect = w / h; raceCam.updateProjectionMatrix();
  menuCam.aspect = w / h; menuCam.updateProjectionMatrix();
  showroom.resize(w / h);
}
window.addEventListener('resize', onResize);
onResize();

// =================================================================== sparks
class Sparks {
  constructor(scene, n = 96) {
    this.n = n; this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n);
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb24a, size: 0.36, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.points.frustumCulled = false; scene.add(this.points); this.cur = 0;
  }
  spawn(x, y, z, count, power) {
    for (let k = 0; k < count; k++) {
      const i = this.cur = (this.cur + 1) % this.n;
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = (Math.random() - 0.5) * power; this.vel[i * 3 + 1] = 1.5 + Math.random() * power * 0.7; this.vel[i * 3 + 2] = (Math.random() - 0.5) * power;
      this.life[i] = 0.28 + Math.random() * 0.35;
    }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vel[i * 3 + 1] -= 15 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
const sparks = new Sparks(world.scene);

// =================================================================== player
const player = {
  x: 55, z: 560, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, stats: null, vis: null, gear: 1,
};
let playerVisSignature = '';
let crashSfxCooldown = 0;

function attachHeadlights(group) {
  for (const sx of [-0.62, 0.62]) {
    const sp = new THREE.SpotLight(0xfff1d6, 850, 90, 0.5, 0.75, 1.25);
    sp.position.set(sx, 0.85, 2.1); sp.target.position.set(sx * 0.7, -2.0, 24);
    group.add(sp); group.add(sp.target);
  }
  const fill = new THREE.PointLight(0xcfe0ff, 22, 15, 2); fill.position.set(0, 4.2, 0); group.add(fill);
}
function ensurePlayerVisual(force = false) {
  const sig = JSON.stringify([save.carId, save.cars[save.carId].mods]);
  if (!force && sig === playerVisSignature && player.vis) return;
  playerVisSignature = sig;
  if (player.vis) { world.scene.remove(player.vis.group); disposeCar(player.vis.group); }
  const carDef = D.CAR_BY_ID[save.carId];
  const vis = buildCar(carDef, save.cars[save.carId].mods);
  attachHeadlights(vis.group);
  world.scene.add(vis.group);
  player.vis = vis;
  player.stats = D.computeStats(carDef, save.cars[save.carId].mods);
  player.charge = 1; player.boosting = false;
}

function terrainGrad(x, z) {
  const e = 2.2;
  return { x: (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e), z: (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e) };
}

function onPlayerCrash(impact, x, z, now) {
  sparks.spawn(x, terrainHeight(x, z) + 0.6, z, Math.min(14, 3 + impact * 0.5), Math.min(13, 3 + impact * 0.5));
  shake = Math.max(shake, Math.min(1.1, impact / 15));
  if (impact > 4.5 && now - crashSfxCooldown > 0.14) { audio.crash(Math.min(1, impact / 18)); crashSfxCooldown = now; }
}

function stepPlayer(dt, inp, now) {
  const p = player, st = p.stats;
  p.steer += (inp.steer - p.steer) * Math.min(1, dt * 7.5);
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const rx = -fz, rz = fx; // physical right
  let vF = p.vx * fx + p.vz * fz;
  let vL = p.vx * rx + p.vz * rz;
  const vmaxBase = st.topSpeed / 3.6;
  const vmax = vmaxBase * (p.boosting ? st.nitrousPower : 1);
  let accel = 0;
  if (inp.throttle) {
    const r = clamp(Math.max(0, vF) / vmax, 0, 1);
    accel += st.accel * (p.boosting ? 1.85 : 1) * (1 - r * r);
  }
  if (inp.brake) { if (vF > 0.8) accel -= 25; else accel -= 6.5; }
  accel -= vF * 0.012 + Math.sign(vF) * (0.3 + 0.004 * Math.abs(vF));
  const g = terrainGrad(p.x, p.z);
  const slopeA = -9.8 * (g.x * fx + g.z * fz) * 0.95;
  accel += slopeA;
  const hb = inp.handbrake && Math.abs(vF) > 2.5;
  if (hb) accel -= Math.sign(vF) * 4.2;
  vF += accel * dt;
  if (vF < -12) vF = -12;
  if (!inp.throttle && !inp.brake && Math.abs(vF) < 0.45 && Math.abs(slopeA) < 1.0) vF *= 0.86;
  const h = st.handling;
  let grip = 6.8 + h * 0.55, yawMul = 1;
  if (hb) { grip = 1.35; yawMul = 1.05; }
  else if (Math.abs(vL) > 4.5) grip *= 0.85;
  vL *= Math.exp(-grip * dt);
  const speed = Math.abs(vF);
  const steerPow = Math.min(1, speed / 3.5);
  const delta = 0.5 / (1 + speed * 0.062) * (0.86 + h * 0.018);
  let yawRate = -p.steer * delta * (vF / 2.65) * yawMul * steerPow;
  if (hb) yawRate += -p.steer * 0.32 * steerPow;
  // Rebuild the world velocity with the CURRENT heading, then rotate the body.
  // The velocity keeps its direction, so the car slides sideways until tyre grip catches it (drift).
  p.vx = fx * vF + rx * vL; p.vz = fz * vF + rz * vL;
  p.yaw += yawRate * dt;
  p.x += p.vx * dt; p.z += p.vz * dt;

  // static colliders
  const res = world.collideCircle(p.x, p.z, 1.35);
  if (res.hit) {
    p.x = res.px; p.z = res.pz;
    const vn = p.vx * res.nx + p.vz * res.nz;
    if (vn < 0) {
      p.vx -= res.nx * vn * 1.3; p.vz -= res.nz * vn * 1.3;
      const impact = -vn;
      if (impact > 3) onPlayerCrash(impact, p.x - res.nx * 1.1, p.z - res.nz * 1.1, now);
      p.vx *= 0.86; p.vz *= 0.86;
    }
  }
  // world bounds
  const B = 630;
  if (p.x < -B) { p.x = -B; if (p.vx < 0) { if (p.vx < -6) onPlayerCrash(-p.vx, p.x, p.z, now); p.vx = -p.vx * 0.2; } }
  if (p.x > B) { p.x = B; if (p.vx > 0) { if (p.vx > 6) onPlayerCrash(p.vx, p.x, p.z, now); p.vx = -p.vx * 0.2; } }
  if (p.z > B + 4) { p.z = B + 4; if (p.vz > 0) { if (p.vz > 6) onPlayerCrash(p.vz, p.x, p.z, now); p.vz = -p.vz * 0.2; } }
  if (p.z < -622) { p.z = -622; if (p.vz < 0) { if (p.vz < -6) onPlayerCrash(-p.vz, p.x, p.z, now); p.vz = -p.vz * 0.2; } }
  const fy = Math.sin(p.yaw), gy = Math.cos(p.yaw);
  p.vF = p.vx * fy + p.vz * gy; p.vL = -p.vx * gy + p.vz * fy;
}

function updateNitro(dt, inp) {
  const p = player;
  if (inp.boost && inp.throttle && p.charge > 0.06) {
    if (!p.boosting) { p.boosting = true; audio.boostStart(); }
    p.charge -= dt / p.stats.boostTime;
    if (p.charge <= 0) { p.charge = 0; p.boosting = false; p.rechargeDelay = 1.4; }
  } else if (p.boosting) { p.boosting = false; p.rechargeDelay = 1.0; }
  if (!p.boosting) {
    p.rechargeDelay = Math.max(0, p.rechargeDelay - dt);
    if (p.rechargeDelay <= 0) p.charge = Math.min(1, p.charge + dt / 5.5);
  }
}

function syncCar(vis, x, z, yaw, fwdSpeed, dt, steer, boosting, visualRoll = 0) {
  const y = terrainHeight(x, z);
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const hF = terrainHeight(x + fx * 1.3, z + fz * 1.3), hB = terrainHeight(x - fx * 1.3, z - fz * 1.3);
  const hP = terrainHeight(x + fz * 0.8, z - fx * 0.8), hM = terrainHeight(x - fz * 0.8, z + fx * 0.8);
  const pitch = Math.atan2(hB - hF, 2.6), roll = Math.atan2(hP - hM, 1.6);
  vis.group.position.set(x, y + 0.02, z);
  vis.group.rotation.set(pitch, yaw, roll + visualRoll, 'YXZ');
  const R = vis.dims.wheelR;
  for (const w of vis.wheels.spin) w.rotation.x += (fwdSpeed * dt) / R;
  for (const w of vis.wheels.steer) w.rotation.y = -steer * 0.42;
  for (const f of vis.flames) {
    f.visible = !!boosting;
    if (boosting) { const s = 0.75 + Math.random() * 0.6; f.scale.set(1, 1, s); }
  }
}

// =================================================================== route helpers
function buildRoute(def) {
  const pts = def.pts.map(([x, z]) => ({ x, z }));
  const segs = []; let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    segs.push({ a, b, dx: dx / len, dz: dz / len, len, s0: total }); total += len;
  }
  const corners = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const d1 = segs[i - 1], d2 = segs[i];
    const ang = Math.acos(clamp(d1.dx * d2.dx + d1.dz * d2.dz, -1, 1));
    corners.push({ s: segs[i].s0, ang, v: 7 + 30 * Math.pow(1 - ang / Math.PI, 1.15) });
  }
  function sample(s) {
    if (s <= 0) { const g = segs[0]; return { x: g.a.x + g.dx * s, z: g.a.z + g.dz * s, dx: g.dx, dz: g.dz }; }
    if (s >= total) { const g = segs[segs.length - 1], e = s - total; return { x: g.b.x + g.dx * e, z: g.b.z + g.dz * e, dx: g.dx, dz: g.dz }; }
    for (const g of segs) if (s <= g.s0 + g.len) { const t = s - g.s0; return { x: g.a.x + g.dx * t, z: g.a.z + g.dz * t, dx: g.dx, dz: g.dz }; }
    return { x: pts[pts.length - 1].x, z: pts[pts.length - 1].z, dx: 0, dz: 1 };
  }
  function project(sGuess, x, z) {
    let best = sGuess, bd = Infinity;
    const lo = Math.max(0, sGuess - 5), hi = Math.min(total, sGuess + 22);
    for (const g of segs) {
      const a = Math.max(lo, g.s0), b = Math.min(hi, g.s0 + g.len);
      if (a > b) continue;
      const t = (x - g.a.x) * g.dx + (z - g.a.z) * g.dz + g.s0;
      const tc = Math.max(a, Math.min(b, t));
      const px = g.a.x + g.dx * (tc - g.s0), pz = g.a.z + g.dz * (tc - g.s0);
      const d = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d < bd) { bd = d; best = tc; }
    }
    return best;
  }
  return { pts, segs, total, corners, sample, project };
}
function checkpointsFor(route, def) {
  const cps = [];
  for (let s = def.spacing; s < route.total - def.spacing * 0.4; s += def.spacing) {
    const p = route.sample(s); cps.push({ x: p.x, z: p.z, s, yaw: Math.atan2(p.dx, p.dz), finish: false });
  }
  const p = route.sample(route.total);
  cps.push({ x: p.x, z: p.z, s: route.total, yaw: Math.atan2(p.dx, p.dz), finish: true });
  return cps;
}

// =================================================================== gates
let checkTex = null;
function checkerTexture() {
  if (checkTex) return checkTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d');
  for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * 16, y * 16, 16, 16); }
  checkTex = new THREE.CanvasTexture(c); checkTex.colorSpace = THREE.SRGBColorSpace; return checkTex;
}
function makeGate(color, w = 17.6, h = 6.8, checkered = false) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const post = new THREE.BoxGeometry(0.42, h, 0.42);
  for (const sx of [-1, 1]) { const m = new THREE.Mesh(post, mat); m.position.set(sx * w / 2, h / 2, 0); grp.add(m); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.5, 0.48), mat); beam.position.y = h; grp.add(beam);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.14), mat); strip.position.y = h - 0.62; grp.add(strip);
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), mat); b.position.set(sx * w / 2, h + 0.42, 0); grp.add(b); }
  if (checkered) {
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, 0.8), new THREE.MeshBasicMaterial({ map: checkerTexture(), side: THREE.DoubleSide, toneMapped: false }));
    ban.position.set(0, h - 0.32, 0.26); grp.add(ban);
    const ban2 = ban.clone(); ban2.position.z = -0.26; ban2.rotation.y = Math.PI; grp.add(ban2);
  }
  grp.userData.mat = mat;
  return grp;
}
function placeGate(gate, cp) {
  gate.position.set(cp.x, terrainHeight(cp.x, cp.z), cp.z);
  gate.rotation.y = cp.yaw;
  gate.visible = true;
}

// =================================================================== race state
let screen = 'menu';
let race = null;
let paused = false;
let shake = 0;
let goTimer = 0;
let lastCrashToast = 0;
const touch = { left: false, right: false, gas: false, brake: false, hand: false, boost: false };
const keys = {};

function clearRace() {
  if (!race) return;
  for (const rv of race.rivals) { world.scene.remove(rv.vis.group); disposeCar(rv.vis.group); }
  for (const t of race.traffic) world.scene.remove(t.group);
  for (const g of Object.values(race.gates)) if (g) world.scene.remove(g);
  audio.silenceCar(); audio.setScreech(0); audio.setBoost(0);
  race = null;
}

function spawnTraffic(count, playerX, playerZ) {
  const list = [];
  const lines = []; for (let i = 0; i < 12; i++) lines.push(D.R(i));
  for (let i = 0; i < count; i++) {
    let axis, k, dir, lane, along, tries = 0;
    do {
      axis = Math.random() < 0.5 ? 'x' : 'z'; k = (Math.random() * 12) | 0; dir = Math.random() < 0.5 ? 1 : -1;
      lane = Math.random() < 0.5 ? 2.1 : 5.2; along = -610 + Math.random() * 1220; tries++;
      var x = axis === 'x' ? along : lines[k] - dir * lane;
      var z = axis === 'x' ? lines[k] + dir * lane : along;
    } while (tries < 12 && Math.hypot(x - playerX, z - playerZ) < 55);
    const speed = 8 + Math.random() * 5.5;
    const yaw = axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
    const kind = Math.random() < 0.22 ? 1 : 0;
    const group = buildTrafficCar((Math.random() * 9) | 0, kind);
    group.rotation.y = yaw;
    world.scene.add(group);
    const t = { axis, k, dir, lane, along, x, z, speed, yaw, group };
    placeTraffic(t);
    list.push(t);
  }
  return list;
}
function placeTraffic(t) {
  const road = D.R(t.k);
  if (t.axis === 'x') { t.x = t.along; t.z = road + t.dir * t.lane; }
  else { t.x = road - t.dir * t.lane; t.z = t.along; }
  t.group.position.set(t.x, terrainHeight(t.x, t.z), t.z);
}
function updateTraffic(dt) {
  for (const t of race.traffic) {
    t.along += t.dir * t.speed * dt;
    if (t.along > 625) t.along = -625; else if (t.along < -625) t.along = 625;
    placeTraffic(t);
  }
}

function makeRival(rd, route, p0, rx, rz, slotIdx) {
  const slots = [[0, 2.8], [-7.5, -2.8], [-7.5, 2.8], [-15.5, -2.8], [-15.5, 2.8]];
  const [ds, lat] = slots[slotIdx % slots.length];
  const sp = route.sample(ds);
  const look = rd.look || {};
  const mods = { ...D.defaultMods(look.paint || '#ff5a1f'), ...look };
  const carDef = D.CAR_BY_ID[rd.car] || D.CARS[1];
  const vis = buildCar(carDef, mods);
  world.scene.add(vis.group);
  return {
    name: rd.name, f: rd.f, kind: rd.kind || 'ai', x: sp.x + rx * lat, z: sp.z + rz * lat, yaw: Math.atan2(p0.dx, p0.dz),
    speed: 0, s: ds, vis, finished: false, finishTime: 0, rank: 0,
  };
}

export function startRaceNow(kind, def) {
  ensureAudio();
  clearRace();
  ensurePlayerVisual();
  paused = false;
  const routeDef = D.ROUTES[def.route];
  const route = buildRoute(routeDef);
  const cps = checkpointsFor(route, routeDef);
  const p0 = route.sample(0);
  const rx = -p0.dz, rz = p0.dx;
  const startYaw = Math.atan2(p0.dx, p0.dz);
  Object.assign(player, {
    x: p0.x + rx * -2.8, z: p0.z + rz * -2.8, yaw: startYaw, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, gear: 1,
  });
  player.stats = D.computeStats(D.CAR_BY_ID[save.carId], save.cars[save.carId].mods);
  let rivalDefs = [];
  if (kind === 'rival') rivalDefs = [{ name: def.name, car: def.car, f: def.f, look: def.look, kind: 'rival' }];
  else if (kind === 'sprint') rivalDefs = def.ai.map((a) => ({ name: a.name, car: a.car, f: a.f, look: { paint: a.paint, finish: 1, rims: 1, spoiler: 1, kit: 1, neon: null, tint: 2, exhaust: 1 }, kind: 'ai' }));
  const rivals = rivalDefs.map((rd, i) => makeRival(rd, route, p0, rx, rz, i));
  const traffic = spawnTraffic(routeDef.traffic, player.x, player.z);

  const gates = { next: null, finish: null, start: null };
  gates.start = makeGate(0xffc24b, 17.6, 6.8, true); placeGate(gates.start, { x: p0.x, z: p0.z, yaw: Math.atan2(p0.dx, p0.dz) });
  gates.finish = makeGate(0xffc24b, 17.6, 6.8, true); placeGate(gates.finish, cps[cps.length - 1]);
  gates.next = makeGate(0x19e3ff, 17.6, 6.8, false);
  world.scene.add(gates.start, gates.finish, gates.next);
  if (kind === 'checkpoint' && !D.CHECKPOINTS[0].noStartGate) { gates.start.visible = false; }
  gates.next.visible = cps[0] && !cps[0].finish;
  if (gates.next.visible) placeGate(gates.next, cps[0]);

  race = {
    kind, def, route, routeDef, cps, nextCp: 0, playerS: 0, rivals, traffic, elapsed: 0, countdown: 3.35, state: 'countdown',
    timer: def.startTime || 0, timerMax: def.startTime || 0, gates, pos: 1, finishPlace: 0, music: routeDef.music, cpFlash: 0, goShow: 0, lastCpBonus: 0,
  };
  cameraSnap();
  setScreen('race');
  setMusic(routeDef.music);
  $('hud-event').textContent = def.name;
  $('boostfx').classList.remove('on');
  renderCountdown(race.countdown);
}

export function startFreeRoam() {
  ensureAudio();
  clearRace();
  ensurePlayerVisual();
  paused = false;
  Object.assign(player, { x: 55, z: 560, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, gear: 1 });
  player.stats = D.computeStats(D.CAR_BY_ID[save.carId], save.cars[save.carId].mods);
  const traffic = spawnTraffic(20, player.x, player.z);
  race = {
    kind: 'free', def: { name: 'FREE ROAM', id: 'free', route: '' }, route: null, cps: [], nextCp: 0, playerS: 0, rivals: [], traffic,
    elapsed: 0, countdown: 0, state: 'run', timer: 0, timerMax: 0, gates: {}, pos: 1, finishPlace: 0, music: 'rush', cpFlash: 0, goShow: 0,
  };
  cameraSnap();
  setScreen('race');
  setMusic('rush');
  $('hud-event').textContent = 'FREE ROAM';
  $('boostfx').classList.remove('on');
  toast('CRUISE THE CITY');
}

function cameraSnap() {
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  raceCam.position.set(player.x - fx * 9.5, terrainHeight(player.x, player.z) + 4.2, player.z - fz * 9.5);
  camState.lx = player.x + fx * 5; camState.ly = terrainHeight(player.x, player.z) + 1.2; camState.lz = player.z + fz * 5;
  raceCam.lookAt(camState.lx, camState.ly, camState.lz);
  raceCam.fov = 56; raceCam.updateProjectionMatrix();
}
const camState = { lx: 0, ly: 0, lz: 0 };

// ---------------------------------------------------------------- rival AI
function updateRival(rv, dt) {
  const r = race, route = r.route;
  const vmax = player.stats.topSpeed / 3.6 * rv.f;
  let gap = rv.s - r.playerS;
  let rb = 1;
  if (!rv.finished) { if (gap < -50) rb = 1.06; else if (gap > 70) rb = 0.955; }
  let target = vmax * rb;
  for (const c of route.corners) {
    const d = c.s - rv.s;
    if (d < -3) continue;
    if (d > 110) break;
    const allowed = Math.sqrt(c.v * c.v + 2 * 17 * Math.max(0, d - 2)) * (0.9 + 0.1 * clamp(rv.f, 0.8, 1.1));
    target = Math.min(target, allowed);
  }
  if (rv.finished) target = 0;
  const aiAccel = player.stats.accel * 0.9 * clamp(rv.f + 0.05, 0.85, 1.1);
  if (rv.speed < target) rv.speed = Math.min(target, rv.speed + aiAccel * dt);
  else rv.speed = Math.max(target, rv.speed - 24 * dt);
  // steering
  const look = 6.5 + rv.speed * 0.34;
  const tp = route.sample(rv.s + look);
  const want = Math.atan2(tp.x - rv.x, tp.z - rv.z);
  const maxTurn = (0.9 + 7 / Math.max(rv.speed, 5)) * dt;
  rv.yaw += clamp(angDiff(want - rv.yaw), -maxTurn, maxTurn);
  rv.x += Math.sin(rv.yaw) * rv.speed * dt;
  rv.z += Math.cos(rv.yaw) * rv.speed * dt;
  const res = world.collideCircle(rv.x, rv.z, 1.35);
  if (res.hit) { rv.x = res.px; rv.z = res.pz; rv.speed *= 0.9; }
  rv.s = route.project(rv.s, rv.x, rv.z);
  if (!rv.finished && rv.s >= route.total - 1) { rv.finished = true; rv.finishTime = r.elapsed; rv.rank = ++r.finishPlace; }
}

// ---------------------------------------------------------------- car-car collisions
function collideCars(now) {
  const p = player;
  // traffic
  for (const t of race.traffic) {
    const dx = p.x - t.x, dz = p.z - t.z; const d2 = dx * dx + dz * dz;
    if (d2 > 6.8 || d2 < 1e-6) continue;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = 2.6 - d;
    p.x += nx * push; p.z += nz * push;
    const vn = p.vx * nx + p.vz * nz;
    if (vn < 0) {
      p.vx -= nx * vn * 1.35; p.vz -= nz * vn * 1.35; p.vx *= 0.8; p.vz *= 0.8;
      if (-vn > 3) onPlayerCrash(-vn, t.x + nx * 1.2, t.z + nz * 1.2, now);
    }
  }
  // rivals
  for (const rv of race.rivals) {
    const dx = p.x - rv.x, dz = p.z - rv.z; const d2 = dx * dx + dz * dz;
    if (d2 > 6.2 || d2 < 1e-6) continue;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = 2.5 - d;
    p.x += nx * push * 0.75; p.z += nz * push * 0.75;
    rv.x -= nx * push * 0.25; rv.z -= nz * push * 0.25;
    const vn = p.vx * nx + p.vz * nz;
    if (vn < 0) {
      p.vx -= nx * vn * 1.15; p.vz -= nz * vn * 1.15;
      rv.speed *= 0.96;
      if (-vn > 3.5) onPlayerCrash(-vn, (p.x + rv.x) / 2, (p.z + rv.z) / 2, now);
    }
  }
}

// ---------------------------------------------------------------- race update
function updateRace(dt, inpRaw, now) {
  const r = race;
  let inp = inpRaw;
  if (r.state === 'countdown') {
    inp = { throttle: false, brake: false, steer: 0, handbrake: false, boost: false };
    const prev = Math.ceil(r.countdown);
    r.countdown -= dt;
    const nowC = Math.ceil(r.countdown);
    if (r.countdown <= 0) {
      r.state = 'run'; r.goShow = 0.9; audio.beep(880, 0.4, 0.26);
      showCountdown('GO!', 'go');
    } else if (nowC !== prev) { audio.beep(440, 0.15, 0.22); showCountdown(String(nowC), ''); }
    else if (prev === 4) { showCountdown('3', ''); }
  }
  if (r.goShow > 0) { r.goShow -= dt; if (r.goShow <= 0) showCountdown('', ''); }

  updateNitro(dt, inp);
  stepPlayer(dt, inp, now);
  updateTraffic(dt);
  if (r.state === 'run' && r.kind !== 'free') {
    r.elapsed += dt;
    r.playerS = r.route.project(r.playerS, player.x, player.z);
    for (const rv of r.rivals) updateRival(rv, dt);
    collideCars(now);
    // ranking
    r.pos = 1; for (const rv of r.rivals) if (rv.finished || rv.s > r.playerS) r.pos++;
    // checkpoints
    if (r.nextCp < r.cps.length) {
      const cp = r.cps[r.nextCp];
      const dist = Math.hypot(player.x - cp.x, player.z - cp.z);
      if (dist < (cp.finish ? 13.5 : 11.5)) {
        if (cp.finish) { r.playerS = r.route.total; finishRace(); return; }
        r.nextCp++;
        r.cpFlash = 0.6;
        audio.chime();
        if (r.kind === 'checkpoint') { r.timer += r.def.bonus; r.lastCpBonus = r.def.bonus; toast(`CHECKPOINT +${r.def.bonus.toFixed(1)}s`); }
        else toast(`CHECKPOINT ${r.nextCp}/${r.cps.length}`);
        if (r.nextCp < r.cps.length) { placeGate(r.gates.next, r.cps[r.nextCp]); r.gates.next.visible = !r.cps[r.nextCp].finish; }
        else r.gates.next.visible = false;
      }
    }
    if (r.kind === 'checkpoint') {
      r.timer -= dt;
      if (r.timer <= 0) { r.timer = 0; finishRace(true, 'timeup'); return; }
    }
  } else if (r.kind === 'free' || r.state === 'countdown') {
    collideCars(now);
    r.elapsed += r.state === 'run' ? dt : 0;
    if (r.state === 'run') { save.distance = (save.distance || 0) + Math.abs(player.vF) * dt; }
  }
  if (r.cpFlash > 0) r.cpFlash -= dt;
}

function finishRace(timeUp = false) {
  const r = race;
  if (!r || r.state === 'done') return;
  r.state = 'done';
  const rows = [];
  let res = { win: false, title: '', sub: '', rows, buttons: [] };
  const def = r.def;
  if (timeUp) {
    res.title = 'TIME UP'; res.win = false; res.sub = def.name;
    rows.push(['CHECKPOINTS', `${Math.max(0, r.nextCp)} / ${r.cps.length}`], ['DISTANCE', `${Math.round(r.playerS)} m`]);
    res.buttons = [{ label: 'RETRY', act: 'retry', main: true }, { label: 'HUB', act: 'hub' }];
  } else if (r.kind === 'rival') {
    const rv = r.rivals[0];
    r.finishPlace = 1 + r.rivals.filter((x) => x.finished).length;
    const win = r.finishPlace === 1;
    r.pos = r.finishPlace;
    const idx = D.RIVALS.indexOf(def);
    if (win) {
      save.cash += def.prize;
      if (!save.earned[def.id]) { save.earned[def.id] = true; save.respect += def.respect; }
      if (idx === save.rivalsBeaten) save.rivalsBeaten = Math.min(D.RIVALS.length, save.rivalsBeaten + 1);
      res = { win: true, title: 'RIVAL BEATEN', sub: `${def.name} of ${def.crew} eats your dust.`, rows, buttons: [] };
      rows.push(['TIME', fmtTime(r.elapsed)], ['PRIZE', '+ ' + money(def.prize)], ['RESPECT', '+ ' + def.respect], ['LADDER', `${save.rivalsBeaten} / ${D.RIVALS.length}`]);
      const next = D.RIVALS[idx + 1];
      if (next) { res.sub += `  Next up: ${next.name}.`; res.buttons.push({ label: 'NEXT RIVAL', act: 'retry', kind: 'rival', def: next, main: true }); }
      res.buttons.push({ label: 'RETRY', act: 'retry', main: !next }, { label: 'HUB', act: 'hub' });
    } else {
      res = { win: false, title: 'BEATEN', sub: `${def.name}: "${def.quote || 'Not tonight.'}"`, rows, buttons: [] };
      rows.push(['POSITION', `${r.finishPlace} / ${r.rivals.length + 1}`], ['TIME', fmtTime(r.elapsed)], ['PRIZE', '$0']);
      res.buttons = [{ label: 'RETRY', act: 'retry', main: true }, { label: 'HUB', act: 'hub' }];
    }
  } else if (r.kind === 'sprint') {
    r.finishPlace = 1 + r.rivals.filter((x) => x.finished).length;
    const win = r.finishPlace === 1; r.pos = r.finishPlace;
    rememberBest(def.id, r.elapsed);
    if (win) {
      save.cash += def.prize;
      const first = !save.earned[def.id];
      if (first) { save.earned[def.id] = true; save.respect += def.respect; }
      res = { win: true, title: 'WINNER', sub: def.name, rows, buttons: [] };
      rows.push(['TIME', fmtTime(r.elapsed)], ['BEST', fmtTime(save.best[def.id])], ['PRIZE', '+ ' + money(def.prize)], ['RESPECT', first ? '+ ' + def.respect : 'already earned']);
      res.buttons = [{ label: 'RACE AGAIN', act: 'retry', main: true }, { label: 'EVENTS', act: 'events' }, { label: 'HUB', act: 'hub' }];
    } else {
      res = { win: false, title: `${r.finishPlace}${r.finishPlace === 2 ? 'ND' : r.finishPlace === 3 ? 'RD' : 'TH'} PLACE`, sub: `${def.name} - just missed the top step.`, rows, buttons: [] };
      rows.push(['TIME', fmtTime(r.elapsed)], ['BEST', fmtTime(save.best[def.id])], ['PRIZE', '$0'], ['WINNER', r.rivals.find((x) => x.finished)?.name || '—']);
      res.buttons = [{ label: 'RETRY', act: 'retry', main: true }, { label: 'HUB', act: 'hub' }];
    }
  } else if (r.kind === 'checkpoint') {
    const left = Math.max(0, r.timer);
    rememberBest(def.id, r.elapsed);
    save.cash += def.prize;
    const first = !save.earned[def.id];
    if (first) { save.earned[def.id] = true; save.respect += def.respect; }
    res = { win: true, title: 'TIME ATTACK CLEARED', sub: def.name, rows, buttons: [] };
    rows.push(['TIME', fmtTime(r.elapsed)], ['TIME LEFT', fmtTime(left)], ['BEST', fmtTime(save.best[def.id])], ['PRIZE', '+ ' + money(def.prize)], ['RESPECT', first ? '+ ' + def.respect : 'already earned']);
    res.buttons = [{ label: 'RACE AGAIN', act: 'retry', main: true }, { label: 'EVENTS', act: 'events' }, { label: 'HUB', act: 'hub' }];
  }
  writeSave();
  audio.jingle(res.win);
  audio.setScreech(0); audio.setBoost(0); audio.updateEngine(0, 0, false, false);
  showResults(res, r.kind, def);
}
function rememberBest(id, t) { if (save.best[id] == null || t < save.best[id]) save.best[id] = +t.toFixed(2); }

// =================================================================== camera
let menuTime = 0;
function updateRaceCamera(dt) {
  const p = player;
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const speed = Math.abs(p.vF);
  const back = 5.7 + speed * 0.036, up = 2.25 + speed * 0.009;
  const tx = p.x - fx * back, tz = p.z - fz * back;
  let ty = terrainHeight(tx, tz) + up;
  const k = 1 - Math.exp(-dt * 5.2), k2 = 1 - Math.exp(-dt * 9);
  const cx = raceCam.position.x + (tx - raceCam.position.x) * k;
  const cz = raceCam.position.z + (tz - raceCam.position.z) * k;
  ty = Math.max(ty, terrainHeight(cx, cz) + 1.5);
  const cy = raceCam.position.y + (ty - raceCam.position.y) * k;
  camState.lx += (p.x + fx * 6.5 - camState.lx) * k2;
  camState.ly += (terrainHeight(p.x, p.z) + 1.15 - camState.ly) * k2;
  camState.lz += (p.z + fz * 6.5 - camState.lz) * k2;
  let sx = 0, sy = 0, sz = 0;
  if (shake > 0.002) {
    shake = Math.max(0, shake - dt * 2.4);
    sx = (Math.random() - 0.5) * shake * 0.55; sy = (Math.random() - 0.5) * shake * 0.4; sz = (Math.random() - 0.5) * shake * 0.55;
  }
  raceCam.position.set(cx + sx, cy + sy, cz + sz);
  raceCam.lookAt(camState.lx + sx * 0.4, camState.ly + sy * 0.4, camState.lz + sz * 0.4);
  const tf = 56 + (p.boosting ? 8 : 0) + Math.min(5, speed * 0.07);
  raceCam.fov += (tf - raceCam.fov) * Math.min(1, dt * 4);
  raceCam.updateProjectionMatrix();
}
// Menu showcase: parked on Grant Avenue looking south at the Chinatown Dragon Gate.
const SHOW = { x: 55, z: -452, yaw: 0 };
function updateMenuCamera(dt, t) {
  const y0 = terrainHeight(SHOW.x, SHOW.z);
  const a = -Math.PI / 2 + Math.sin(t * 0.05) * 0.52;
  const r = 10.4;
  menuCam.position.set(SHOW.x + Math.cos(a) * r, y0 + 2.45 + Math.sin(t * 0.09) * 0.35, SHOW.z + Math.sin(a) * r);
  menuCam.lookAt(SHOW.x, y0 + 1.5, SHOW.z + 7);
}
function placeShowcase() {
  if (!player.vis) return;
  player.vis.group.visible = true;
  syncCar(player.vis, SHOW.x, SHOW.z, SHOW.yaw, 0, 0, 0, false);
  player.vis.group.position.y = terrainHeight(SHOW.x, SHOW.z) + 0.02;
  // headlights on, aimed slightly down for the beauty shot
  for (const ch of player.vis.group.children) if (ch.isSpotLight) { ch.intensity = 420; }
}

// =================================================================== screens & UI
const els = {
  menu: $('menu'), events: $('events'), garage: $('garage'), hud: $('hud'), pause: $('pause'), results: $('results'), loading: $('loading'), audiobar: $('audiobar'),
};
export function setScreen(name) {
  screen = name;
  const map = { menu: els.menu, events: els.events, garage: els.garage, race: els.hud, results: els.results };
  for (const k in map) map[k].classList.toggle('hidden', k !== name);
  els.audiobar.classList.toggle('hidden', name === 'race' || name === 'results');
  if (name === 'garage') { renderPass.scene = showroom.scene; renderPass.camera = showroom.camera; }
  else { renderPass.scene = world.scene; renderPass.camera = name === 'race' || name === 'results' ? raceCam : menuCam; }
  els.pause.classList.add('hidden');
}

function setMusicLabel(name) {
  const el = $('music-name'); if (el) el.textContent = save.music ? (D.TRACK_NAMES[name] || '—') : 'MUTED';
}
function setMusic(name) {
  if (audio.ready) audio.play(name);
  setMusicLabel(name);
  if (typeof updateToggleLabels === 'function') updateToggleLabels();
}
export function syncMusicForScreen() {
  if (!audio.ready) return;
  if (screen === 'race' && race) audio.play(race.music);
  else audio.play('fogline');
  setMusicLabel(audio.trackName);
  updateToggleLabels();
}
function ensureAudio() {
  if (!audio.ready) {
    audio.init();
    if (!audio.ready) return;
    audio.setMusicOn(save.music); audio.setSfxOn(save.sfx);
    syncMusicForScreen();
  } else if (audio.ctx.state === 'suspended') audio.ctx.resume();
}
window.addEventListener('pointerdown', ensureAudio);
window.addEventListener('keydown', ensureAudio);

export function updateMenuTexts() {
  const car = D.CAR_BY_ID[save.carId];
  $('menu-cash').textContent = money(save.cash).replace('$', '$');
  $('menu-respect').textContent = save.respect;
  $('menu-rank').textContent = D.rankOf(save.respect);
  $('menu-car').textContent = car.name;
  if (document.activeElement !== $('crew-name')) $('crew-name').value = save.crew || '';
  els.loading.classList.add('hidden');
}
function goMenu() {
  clearRace();
  ensurePlayerVisual();
  placeShowcase();
  const st = D.computeStats(D.CAR_BY_ID[save.carId], save.cars[save.carId].mods);
  player.stats = st;
  updateMenuTexts();
  setScreen('menu');
  syncMusicForScreen();
  audio.silenceCar();
}

// ---------------------------------------------------------------- events + garage UI live in src/events.js and src/garage.js

// ---------------------------------------------------------------- results
function showResults(res, kind, def) {
  $('res-title').textContent = res.title;
  $('res-title').className = res.win ? 'win' : 'lose';
  $('res-sub').textContent = res.sub || '';
  $('res-rows').innerHTML = res.rows.map(([k, v]) => `<div class="res-row"><span>${k}</span><b>${v}</b></div>`).join('');
  const box = $('res-buttons'); box.innerHTML = '';
  for (const b of res.buttons) {
    const btn = document.createElement('button');
    btn.className = 'btn ' + (b.main ? 'btn-main' : ''); btn.textContent = b.label;
    btn.addEventListener('click', () => {
      audio.click();
      if (b.act === 'retry') startRaceNow(b.kind || kind, b.def || def);
      else if (b.act === 'events') openEvents(kind === 'rival' ? 'rivals' : kind === 'sprint' ? 'sprints' : 'checkpoints');
      else if (b.act === 'hub') goMenu();
    });
    box.appendChild(btn);
  }
  setScreen('results');
}

// ---------------------------------------------------------------- pause
function setPaused(v) {
  if (!race || screen !== 'race') return;
  paused = v;
  els.pause.classList.toggle('hidden', !paused);
  if (paused) { audio.setScreech(0); audio.setBoost(0); audio.updateEngine(0, 0, false, false); }
  updateToggleLabels();
}
function updateToggleLabels() {
  $('btn-sfx').textContent = save.sfx ? 'SFX ON' : 'SFX OFF';
  $('pause-music').textContent = 'MUSIC: ' + (save.music ? 'ON' : 'OFF');
  $('pause-sfx').textContent = 'SFX: ' + (save.sfx ? 'ON' : 'OFF');
  $('btn-sfx').classList.toggle('off', !save.sfx);
  $('btn-music').classList.toggle('off', !save.music);
  setMusicLabel(audio.trackName || 'fogline');
}
function toggleMusic() { ensureAudio(); save.music = !save.music; writeSave(); audio.setMusicOn(save.music); updateToggleLabels(); }
function toggleSfx() { ensureAudio(); save.sfx = !save.sfx; writeSave(); audio.setSfxOn(save.sfx); updateToggleLabels(); }

// ---------------------------------------------------------------- HUD
const hud = { speed: $('speed-val'), gear: $('gear'), nitro: $('nitro-fill'), nitroBox: $('nitro'), event: $('hud-event'), pos: $('hud-pos'), cp: $('hud-cp'), time: $('hud-time'), bar: $('hud-bar-fill'), barBox: $('hud-bar'), mm: $('minimap'), count: $('countdown'), toast: $('toast'), boostfx: $('boostfx'), tl: $('hud-tl') };
const mmCtx = hud.mm.getContext('2d');
let toastTimer = null;
export function toast(msg) {
  hud.toast.textContent = msg; hud.toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => hud.toast.classList.remove('show'), 1500);
}
function showCountdown(text, cls) {
  hud.count.textContent = text; hud.count.className = cls || '';
  if (text) { hud.count.classList.remove('pop'); void hud.count.offsetWidth; hud.count.classList.add('pop'); }
}
function renderCountdown(n) {
  if (n > 0) showCountdown(String(Math.min(3, Math.ceil(n))), '');
}
function updateHUD() {
  const r = race, p = player;
  if (!r) return;
  const kmh = Math.round(Math.abs(p.vF) * 3.6);
  hud.speed.textContent = kmh;
  const top = p.stats.topSpeed / 3.6;
  const sf = clamp(Math.abs(p.vF) / top, 0, 1);
  const gear = p.vF < -0.5 ? 'R' : Math.abs(p.vF) < 0.5 ? 'N' : String(Math.min(6, 1 + Math.floor(sf * 6 * 0.999)));
  p.gear = gear === 'N' || gear === 'R' ? 1 : +gear;
  hud.gear.textContent = gear;
  hud.nitro.style.width = (p.charge * 100).toFixed(0) + '%';
  hud.nitroBox.classList.toggle('boosting', p.boosting);
  hud.boostfx.classList.toggle('on', p.boosting);
  hud.event.textContent = r.def.name;
  if (r.kind === 'free') {
    hud.pos.textContent = 'CRUISE'; hud.cp.textContent = '';
    hud.time.textContent = fmtTime(r.elapsed); hud.barBox.style.display = 'none';
  } else {
    hud.barBox.style.display = '';
    hud.pos.textContent = r.rivals.length ? `${r.pos}/${r.rivals.length + 1}` : (r.kind === 'checkpoint' ? 'TIME ATTACK' : 'SOLO');
    hud.cp.textContent = ` · CP ${Math.min(r.nextCp, r.cps.length)}/${r.cps.length}`;
    hud.time.textContent = r.kind === 'checkpoint' ? fmtTime(Math.max(0, r.timer)) + ' LEFT' : fmtTime(r.elapsed);
    hud.time.classList.toggle('low', r.kind === 'checkpoint' && r.timer < 6);
    hud.bar.style.width = clamp(r.playerS / r.route.total, 0, 1) * 100 + '%';
  }
  drawMinimap();
}
function drawMinimap() {
  const r = race; if (!r) return;
  const c = mmCtx, S = 168, k = S / 1320;
  const M = (x, z) => [(x + 660) * k, (660 - z) * k];
  c.clearRect(0, 0, S, S);
  c.globalAlpha = 0.92; c.drawImage(world.minimap, 0, 0, S, S); c.globalAlpha = 1;
  c.strokeStyle = 'rgba(4,8,16,0.75)'; c.lineWidth = 5; c.lineJoin = 'round'; c.lineCap = 'round';
  const line = () => { c.beginPath(); let first = true; for (const s of r.route.segs) { const [x0, y0] = M(s.a.x, s.a.z), [x1, y1] = M(s.b.x, s.b.z); if (first) { c.moveTo(x0, y0); first = false; } c.lineTo(x1, y1); } c.stroke(); };
  if (r.route) {
    line(); c.strokeStyle = '#19e3ff'; c.lineWidth = 2.4; line();
    // next checkpoint
    if (r.nextCp < r.cps.length) {
      const cp = r.cps[r.nextCp]; const [cx, cy] = M(cp.x, cp.z);
      c.fillStyle = cp.finish ? '#ffc24b' : '#ffffff'; c.strokeStyle = '#19e3ff'; c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, 4.2 + Math.sin(performance.now() * 0.01) * 1.0, 0, 7); c.fill(); c.stroke();
    }
  }
  for (const rv of r.rivals) { const [x, y] = M(rv.x, rv.z); c.fillStyle = '#ff3b55'; c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); }
  const [px, py] = M(player.x, player.z);
  c.save(); c.translate(px, py); c.rotate(player.yaw);
  c.fillStyle = '#ffffff'; c.strokeStyle = '#0a0f18'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(0, 2.4); c.lineTo(-5, 5); c.closePath(); c.fill(); c.stroke();
  c.restore();
  // north marker
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.font = '700 10px system-ui, sans-serif'; c.fillText('N', 6, 13);
}

// =================================================================== input
const KEYMAP = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1, ShiftLeft: 1, ShiftRight: 1, KeyN: 1, KeyR: 1, Escape: 1, KeyM: 1 };
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) { if (e.code === 'Enter') e.target.blur(); return; }
  if (KEYMAP[e.code]) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Escape') {
    if (screen === 'race') setPaused(!paused);
    else if (screen === 'events' || screen === 'garage') goMenu();
  }
  if (e.code === 'KeyM') toggleMusic();
  if (e.code === 'KeyR' && screen === 'race' && !paused && race && race.kind !== 'free') resetCarOnRoad();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function readInput() {
  let steer = 0;
  if (keys.KeyA || keys.ArrowLeft || touch.left) steer -= 1;
  if (keys.KeyD || keys.ArrowRight || touch.right) steer += 1;
  return {
    throttle: !!(keys.KeyW || keys.ArrowUp || touch.gas),
    brake: !!(keys.KeyS || keys.ArrowDown || touch.brake),
    steer, handbrake: !!(keys.Space || touch.hand), boost: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyN || touch.boost),
  };
}
function resetCarOnRoad() {
  const r = race; if (!r || !r.route) return;
  const p = r.route.sample(Math.max(0, r.playerS));
  player.x = p.x; player.z = p.z; player.yaw = Math.atan2(p.dx, p.dz); player.vx = 0; player.vz = 0; player.vF = 0; player.vL = 0;
  cameraSnap();
}
// touch buttons
document.querySelectorAll('#touch [data-act]').forEach((btn) => {
  const act = btn.dataset.act;
  const set = (v) => (e) => { e.preventDefault(); touch[act] = v; btn.classList.toggle('down', v); ensureAudio(); };
  btn.addEventListener('pointerdown', set(true));
  btn.addEventListener('pointerup', set(false));
  btn.addEventListener('pointercancel', set(false));
  btn.addEventListener('pointerleave', set(false));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

// showroom drag
{
  const gb = $('garage-body'); let dragging = false, lastX = 0;
  gb.addEventListener('pointerdown', (e) => { if (e.target.closest('button, input, .panel')) return; dragging = true; lastX = e.clientX; gb.setPointerCapture(e.pointerId); });
  gb.addEventListener('pointermove', (e) => { if (!dragging) return; showroom.addSpin(e.clientX - lastX); lastX = e.clientX; });
  const end = () => { dragging = false; };
  gb.addEventListener('pointerup', end); gb.addEventListener('pointercancel', end);
  gb.userData = { isDragging: () => dragging };
  window.__garageDrag = () => dragging;
}

// buttons
$('btn-race').addEventListener('click', () => { audio.click(); openEvents('rivals'); });
$('btn-garage').addEventListener('click', () => { audio.click(); openGarage(); });
$('btn-cruise').addEventListener('click', () => { audio.click(); startFreeRoam(); });
$('btn-music').addEventListener('click', (e) => { e.stopPropagation(); toggleMusic(); });
$('btn-sfx').addEventListener('click', (e) => { e.stopPropagation(); toggleSfx(); });
$('btn-pause').addEventListener('click', () => setPaused(true));
$('pause-resume').addEventListener('click', () => { audio.click(); setPaused(false); });
$('pause-restart').addEventListener('click', () => { audio.click(); if (race) { const k = race.kind, d = race.def; setPaused(false); if (k === 'free') startFreeRoam(); else startRaceNow(k, d); } });
$('pause-quit').addEventListener('click', () => { audio.click(); goMenu(); });
$('pause-music').addEventListener('click', toggleMusic);
$('pause-sfx').addEventListener('click', toggleSfx);
document.querySelectorAll('[data-back="menu"]').forEach((b) => b.addEventListener('click', () => { audio.click(); goMenu(); }));
document.querySelectorAll('#event-tabs .tab').forEach((t) => t.addEventListener('click', () => { audio.click(); setEventsTab(t.dataset.tab); }));
$('crew-save').addEventListener('click', saveCrew);
$('crew-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveCrew(); });
$('crew-name').addEventListener('blur', () => { if (document.activeElement !== $('crew-name')) saveCrew(true); });
function saveCrew(silent) {
  const v = $('crew-name').value.trim().toUpperCase().slice(0, 16);
  if (v && v !== save.crew) {
    const first = !save.crew;
    save.crew = v; writeSave();
    if (!silent) audio.cash();
    if (first) toast(`CREW SET: ${v}`);
    $('crew-name').value = v;
  } else if (v) $('crew-name').value = v;
}

// =================================================================== main loop
let lastT = performance.now() / 1000;
let menuT = 0;
let prevGear = 1;
// Adaptive quality: if a device can't hold a smooth frame rate, lower resolution, then drop bloom.
const FORCE_HQ = /[?&]hq/.test(location.search);
let quality = 0, qTime = 0, qFrames = 0, qWarmup = 3.5;
function stepQuality(rawDt) {
  if (FORCE_HQ || quality >= 3) return;
  if (qWarmup > 0) { qWarmup -= rawDt; return; }
  qTime += rawDt; qFrames++;
  if (qTime < 2.2) return;
  const fps = qFrames / qTime; qTime = 0; qFrames = 0;
  if (fps >= 36) return;
  quality++;
  const dpr = window.devicePixelRatio || 1;
  const pr = [Math.min(dpr, isMobile ? 1.2 : 1.5), Math.min(dpr, 1.0), 0.8, 0.62][quality];
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight, false); composer.setSize(window.innerWidth, window.innerHeight);
  if (quality >= 2) bloom.enabled = false;
  qWarmup = 1.2;
}
function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  const rawDt = Math.max(0, now - lastT);
  let dt = Math.min(0.05, rawDt); lastT = now;
  stepQuality(rawDt);
  const inp = readInput();

  if (screen === 'garage') {
    showroom.update(dt, now, window.__garageDrag ? window.__garageDrag() : false);
  } else if (screen === 'race' && race) {
    if (!paused) {
      updateRace(dt, inp, now);
      if (race) {
        updateRaceCamera(dt);
        const p = player, top = p.stats.topSpeed / 3.6;
        const sf = clamp(Math.abs(p.vF) / top, 0, 1);
        syncCar(p.vis, p.x, p.z, p.yaw, p.vF, dt, p.steer, p.boosting && inp.throttle && race.state === 'run', clamp(-p.steer * Math.abs(p.vF) * 0.0011, -0.045, 0.045));
        for (const rv of race.rivals) syncCar(rv.vis, rv.x, rv.z, rv.yaw, rv.speed, dt, 0, false);
        // audio: engine, screech, boost
        const inRun = race.state === 'run' || race.state === 'countdown';
        const gearF = sf * 6, g = Math.min(6, Math.floor(gearF) + 1), within = gearF - (g - 1);
        const blip = gear !== 0 && g !== prevGear && inp.throttle && race.state === 'run';
        prevGear = blip ? g : prevGear;
        const rpm = clamp(0.2 + within * 0.72 + (inp.throttle ? 0.06 : 0) + (race.state === 'countdown' && inp.throttle ? 0.25 : 0), 0, 1);
        audio.updateEngine(rpm, inp.throttle ? 1 : 0, p.boosting, inRun);
        const slip = Math.abs(p.vL);
        const scr = race.state === 'run' ? clamp((slip - 2.6) / 6.5, 0, 1) + (inp.handbrake && Math.abs(p.vF) > 4 ? 0.32 : 0) : 0;
        audio.setScreech(clamp(scr, 0, 1));
        audio.setBoost(p.boosting && inp.throttle ? 1 : 0);
        // turbo blow-off on upshift
        if (blip && (save.cars[save.carId].mods.turbo | 0) > 0 && race.state === 'run') audio.blowoff();
        sparks.update(dt);
        updateHUD();
      }
    }
    if (race) {
      world.update(0, now);
      if (screen === 'race') { world.update(dt, now); }
    }
  } else {
    // menu / events / results
    menuT += dt;
    if (player.vis) {
      // idle showcase
      for (const f of player.vis.flames) f.visible = false;
      for (const w of player.vis.wheels.steer) w.rotation.y = 0;
    }
    updateMenuCamera(dt, menuT);
    world.update(dt, now);
    if (sparks) sparks.update(dt);
  }

  composer.render();
}

// =================================================================== boot
function boot() {
  setScreen('menu');
  ensurePlayerVisual();
  placeShowcase();
  updateMenuTexts();
  updateToggleLabels();
  setMusic('fogline');
  requestAnimationFrame(frame);
  // debug / test hooks
  window.__sfu = {
    save, player, audio,
    get quality() { return quality; },
    get race() { return race; },
    get screen() { return screen; },
    startById(kind, id) {
      if (kind === 'rival') startRaceNow('rival', D.RIVALS.find((r) => r.id === id) || D.RIVALS[0]);
      else if (kind === 'sprint') startRaceNow('sprint', D.SPRINTS.find((s) => s.id === id) || D.SPRINTS[0]);
      else if (kind === 'checkpoint') startRaceNow('checkpoint', D.CHECKPOINTS[0]);
      else startFreeRoam();
    },
    skipCountdown() { if (race && race.state === 'countdown') race.countdown = 0.02; },
    warpToNextCp() { if (race && race.route && race.nextCp < race.cps.length) { const cp = race.cps[race.nextCp]; player.x = cp.x; player.z = cp.z; player.vx = 0; player.vz = 0; } },
    // headless physics stepping (used for automated checks; runs the same updateRace code)
    sim(seconds, inp) {
      if (!race) return null;
      const input = { throttle: false, brake: false, steer: 0, handbrake: false, boost: false, ...(inp || {}) };
      const steps = Math.min(9000, Math.max(1, Math.round(seconds / 0.016)));
      for (let i = 0; i < steps && race && race.state !== 'done'; i++) {
        if (race.state === 'countdown') race.countdown = 0.0001;
        updateRace(0.016, input, performance.now() / 1000);
        if (race) {
          const p = player;
          syncCar(p.vis, p.x, p.z, p.yaw, p.vF, 0.016, p.steer, p.boosting && input.throttle && race.state === 'run', 0);
          for (const rv of race.rivals) syncCar(rv.vis, rv.x, rv.z, rv.yaw, rv.speed, 0.016, 0, false);
          updateRaceCamera(0.016);
          sparks.update(0.016);
        }
      }
      return {
        kmh: Math.round(Math.abs(player.vF) * 36) / 10, vF: +player.vF.toFixed(2), vL: +player.vL.toFixed(2), x: +player.x.toFixed(1), z: +player.z.toFixed(1), yaw: +player.yaw.toFixed(2),
        s: race ? +race.playerS.toFixed(1) : null, state: race ? race.state : 'none', nextCp: race ? race.nextCp : null, elapsed: race ? +race.elapsed.toFixed(2) : null, pos: race ? race.pos : null, charge: +player.charge.toFixed(2), boosting: player.boosting,
        rival: race && race.rivals[0] ? { s: +race.rivals[0].s.toFixed(1), speed: +race.rivals[0].speed.toFixed(1), finished: race.rivals[0].finished, time: +race.rivals[0].finishTime.toFixed(1) } : null,
      };
    },
    grant(n) { save.cash += n; writeSave(); updateMenuTexts(); },
  };
  // remove loading veil
  setTimeout(() => els.loading.classList.add('hidden'), 200);
  // expose boot flag for automated checks
  window.__sfuReady = true;
}
boot();
