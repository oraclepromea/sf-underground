// SF Underground - player car: visuals, physics, nitro, sparks and crash feedback.
import * as THREE from './three.js';
import * as D from './data.js';
import { $, clamp, save, audio, world } from './main.js';
import { funCrash } from './fun.js';
import { buildCar, disposeCar } from './car.js';
import { terrainHeight } from './world.js';

export const player = { x: 1283, z: -600, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, stats: null, vis: null, gear: 1, lastGood: { x: 1283, z: -600, yaw: Math.PI } };
let shake = 0, crashSfxCooldown = 0, playerVisSignature = '';
export let sparks = null;

export function initPlayBase() { sparks = new Sparks(world.scene); }
export function addShake(v) { shake = Math.max(shake, v); }
export function getShake() { return shake; }
export function decayShake(dt) { if (shake > 0.002) shake = Math.max(0, shake - dt * 2.4); return shake; }

export class Sparks {
  constructor(scene, n = 110) {
    this.n = n; this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n);
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb24a, size: 0.38, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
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

export function attachHeadlights(group) {
  for (const sx of [-0.62, 0.62]) {
    const sp = new THREE.SpotLight(0xfff1d6, 210, 80, 0.5, 0.85, 1.15);
    sp.position.set(sx, 0.82, 2.2); sp.target.position.set(sx * 0.6, -2.2, 26);
    group.add(sp); group.add(sp.target);
  }
  const fill = new THREE.PointLight(0x9fc4ff, 2.2, 8, 2); fill.position.set(0, 1.4, 0); group.add(fill);
}

export function ensurePlayerVisual(force = false) {
  const sig = JSON.stringify([save.carId, save.cars[save.carId].mods]);
  if (!force && sig === playerVisSignature && player.vis) return;
  playerVisSignature = sig;
  if (player.vis) { world.scene.remove(player.vis.group); disposeCar(player.vis.group); }
  const carDef = D.CAR_BY_ID[save.carId];
  const vis = buildCar(carDef, save.cars[save.carId].mods);
  vis.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  attachHeadlights(vis.group);
  world.scene.add(vis.group);
  player.vis = vis;
  player.stats = D.computeStats(carDef, save.cars[save.carId].mods);
  player.charge = 1; player.boosting = false;
  // put the car on the road at once so it is visible on the very first rendered frame, and pick its engine voice
  vis.group.visible = true;
  syncCar(vis, player.x, player.z, player.yaw, 0, 0, 0, false);
  audio.setEngineType(carDef.eng || 'v8');
}

export function applyUpgradeRefresh() {
  const carDef = D.CAR_BY_ID[save.carId];
  player.stats = D.computeStats(carDef, save.cars[save.carId].mods);
  ensurePlayerVisual(true);
  player.charge = 1;
  audio.cash();
}

export function terrainGrad(x, z) {
  const e = 2.2;
  return { x: (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e), z: (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e) };
}

export function onPlayerCrash(impact, x, z, now) {
  if (sparks) sparks.spawn(x, terrainHeight(x, z) + 0.6, z, Math.min(16, 3 + impact * 0.5), Math.min(13, 3 + impact * 0.5));
  addShake(Math.min(1.1, impact / 15));
  if (impact > 4.5 && now - crashSfxCooldown > 0.14) { audio.crash(Math.min(1, impact / 18)); crashSfxCooldown = now; }
  if (impact > 4.0) funCrash();
}

export function stepPlayer(dt, inp, now) {
  const p = player, st = p.stats;
  p.steer += (inp.steer - p.steer) * Math.min(1, dt * 8.5);
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const rx = -fz, rz = fx;
  let vF = p.vx * fx + p.vz * fz, vL = p.vx * rx + p.vz * rz;
  const vmaxBase = st.topSpeed / 3.6;
  const vmax = vmaxBase * (p.boosting ? st.nitrousPower : 1);
  let accel = 0;
  if (inp.throttle) { const r = clamp(Math.max(0, vF) / vmax, 0, 1); accel += st.accel * (p.boosting ? 2.35 : 1) * (1 - r * r * 0.92); }
  if (inp.brake) { if (vF > 0.8) accel -= 28; else accel -= 7; }
  accel -= vF * 0.011 + Math.sign(vF) * (0.3 + 0.0035 * Math.abs(vF));
  const g = terrainGrad(p.x, p.z);
  const slopeA = -9.8 * (g.x * fx + g.z * fz) * 0.9;
  accel += slopeA;
  const hb = inp.handbrake && Math.abs(vF) > 2.5;
  if (hb) accel -= Math.sign(vF) * 4.0;
  vF += accel * dt;
  if (vF < -12) vF = -12;
  if (!inp.throttle && !inp.brake && Math.abs(vF) < 0.45 && Math.abs(slopeA) < 1.0) vF *= 0.86;
  const h = st.handling;
  let grip = 6.8 + h * 0.55, yawMul = 1;
  if (hb) { grip = 1.3; yawMul = 1.06; }
  else if (Math.abs(vL) > 4.5) grip *= 0.85;
  vL *= Math.exp(-grip * dt);
  const speed = Math.abs(vF);
  const steerPow = Math.min(1, speed / 3.2);
  const delta = 0.54 / (1 + speed * 0.052) * (0.86 + h * 0.018);
  let yawRate = -p.steer * delta * (vF / 2.65) * yawMul * steerPow;
  if (hb) yawRate += -p.steer * 0.34 * steerPow;
  p.vx = fx * vF + rx * vL; p.vz = fz * vF + rz * vL;
  p.yaw += yawRate * dt;
  p.x += p.vx * dt; p.z += p.vz * dt;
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
  // real SF city bounds (projected metres)
  const BX0 = -8700, BX1 = 4800, BZ0 = -6400, BZ1 = 6400;
  const lim = (v, lo, hi, key) => {
    if (v < lo) { if (key === 'x') { p.x = lo; if (p.vx < 0) { if (p.vx < -6) onPlayerCrash(-p.vx, p.x, p.z, now); p.vx = -p.vx * 0.2; } } else { p.z = lo; if (p.vz < 0) { if (p.vz < -6) onPlayerCrash(-p.vz, p.x, p.z, now); p.vz = -p.vz * 0.2; } } }
    if (v > hi) { if (key === 'x') { p.x = hi; if (p.vx > 0) { if (p.vx > 6) onPlayerCrash(p.vx, p.x, p.z, now); p.vx = -p.vx * 0.2; } } else { p.z = hi; if (p.vz > 0) { if (p.vz > 6) onPlayerCrash(p.vz, p.x, p.z, now); p.vz = -p.vz * 0.2; } } }
  };
  lim(p.x, BX0, BX1, 'x'); lim(p.z, BZ0, BZ1, 'z');
  // Safety net: the car rides on the analytic ground height (wheels sample terrainHeight at 4 points in syncCar),
  // so it can never fall in normal play. If a position ever ends up invalid (NaN, off the map, or under the
  // water line because of a gap in the world), put it back on the last good spot on the road.
  const gy = terrainHeight(p.x, p.z);
  const valid = isFinite(p.x) && isFinite(p.z) && isFinite(gy) && gy > -0.6;
  if (valid) { p.lastGood = { x: p.x, z: p.z, yaw: p.yaw }; }
  else if (p.lastGood) {
    p.x = p.lastGood.x; p.z = p.lastGood.z; p.yaw = p.lastGood.yaw; p.vx = 0; p.vz = 0; p.vF = 0; p.vL = 0; p.boosting = false;
  }
  const fy = Math.sin(p.yaw), gy2 = Math.cos(p.yaw);
  p.vF = p.vx * fy + p.vz * gy2; p.vL = -p.vx * gy2 + p.vz * fy;
}

export function updateNitro(dt, inp) {
  const p = player;
  if (inp.boost && inp.throttle && p.charge > 0.06) {
    if (!p.boosting) { p.boosting = true; audio.boostStart(); addShake(0.25); }
    p.charge -= dt / p.stats.boostTime;
    if (p.charge <= 0) { p.charge = 0; p.boosting = false; p.rechargeDelay = 1.4; }
  } else if (p.boosting) { p.boosting = false; p.rechargeDelay = 1.0; }
  if (!p.boosting) {
    p.rechargeDelay = Math.max(0, p.rechargeDelay - dt);
    if (p.rechargeDelay <= 0) p.charge = Math.min(1, p.charge + dt / 5.0);
  }
}

export function syncCar(vis, x, z, yaw, fwdSpeed, dt, steer, boosting, visualRoll = 0, braking = false) {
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
    if (boosting) { const s = (0.8 + Math.random() * 0.7) * (f.userData.size || 1); f.scale.set(1 + Math.random() * 0.25, 1 + Math.random() * 0.25, s); }
  }
  if (vis.setBrake) vis.setBrake(braking);
}
