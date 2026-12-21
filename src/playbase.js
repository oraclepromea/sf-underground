// SF Underground - player car: visuals, physics, nitro, sparks and crash feedback.
import * as THREE from './three.js';
import * as D from './data.js';
import { $, clamp, save, audio, world } from './main.js';
import { funCrash } from './fun.js';
import { buildCar, disposeCar } from './car.js';
import { terrainHeight, surfaceHeight } from './world.js';

export const player = { x: 10, z: 7, yaw: 1.72, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, yawRate: 0, charge: 1, nitro: 1, kmh: 0, rpm: 0, boosting: false, rechargeDelay: 0, stats: null, vis: null, gear: 1, lastGood: { x: 10, z: 7, yaw: 1.72 } };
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
  // Use the drivable/walkable top surface, not the raw terrain under it: road grades follow the road surface
  // across bridge approach gaps and kerbs instead of stalling on a hidden terrain step.
  const e = 2.2;
  return { x: (surfaceHeight(x + e, z) - surfaceHeight(x - e, z)) / (2 * e), z: (surfaceHeight(x, z + e) - surfaceHeight(x, z - e)) / (2 * e) };
}

export function onPlayerCrash(impact, x, z, now) {
  if (sparks) sparks.spawn(x, terrainHeight(x, z) + 0.6, z, Math.min(16, 3 + impact * 0.5), Math.min(13, 3 + impact * 0.5));
  addShake(Math.min(1.1, impact / 15));
  if (impact > 4.5 && now - crashSfxCooldown > 0.14) { audio.crash(Math.min(1, impact / 18)); crashSfxCooldown = now; }
  if (impact > 4.0) funCrash();
}

export function stepPlayer(dt, inp, now) {
  const p = player, st = p.stats;
  // P0-11 steering: ramp the input in over ~0.15 s, self-centre faster with damping, and scale by the sensitivity slider.
  const sens = clamp(Number(save.steerSens) || 1, 0.5, 1.5);
  const steerTarget = clamp(inp.steer, -1, 1);
  const centring = Math.abs(steerTarget) < Math.abs(p.steer) || Math.sign(steerTarget) !== Math.sign(p.steer);
  const steerK = 1 - Math.exp(-dt * (centring ? 11.0 : 6.5));
  p.steer += (steerTarget - p.steer) * steerK;
  if (Math.abs(p.steer) < 0.002) p.steer = 0;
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
  // Speed-sensitive steering: the yaw rate drops sharply as speed rises so high-speed taps stay calm.
  const delta = 0.58 / (1 + speed * 0.26) * (0.86 + h * 0.018) * sens;
  let yawRate;
  if (hb) {
    // handbrake keeps its old, loose drift feel
    yawRate = -p.steer * 0.54 / (1 + speed * 0.052) * (vF / 2.65) * yawMul * steerPow - p.steer * 0.34 * steerPow;
    p.yawRate += (yawRate - p.yawRate) * Math.min(1, dt * 20);
  } else {
    const targetYaw = -p.steer * delta * Math.min(2.4, vF / 2.65) * steerPow;
    // damped yaw: converge on the target rate quickly so the car settles with no second swing
    p.yawRate += (targetYaw - p.yawRate) * (1 - Math.exp(-dt * 9.0));
  }
  p.vx = fx * vF + rx * vL; p.vz = fz * vF + rz * vL;
  p.yaw += p.yawRate * dt;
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
  // real SF city bounds (projected metres) - match the road/terrain extent so the bay bridges and their
  // Oakland / Berkeley / Treasure Island approaches are drivable end to end.
  const BX0 = -9200, BX1 = 12200, BZ0 = -6800, BZ1 = 6800;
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
    p.x = p.lastGood.x; p.z = p.lastGood.z; p.yaw = p.lastGood.yaw; p.vx = 0; p.vz = 0; p.vF = 0; p.vL = 0; p.yawRate = 0; p.boosting = false;
  }
  const fy = Math.sin(p.yaw), gy2 = Math.cos(p.yaw);
  p.vF = p.vx * fy + p.vz * gy2; p.vL = -p.vx * gy2 + p.vz * fy;
  p.kmh = Math.abs(p.vF) * 3.6;
  p.nitro = p.charge;
}

const NITRO_CUTOFF = 0.06; // boost stops at 6% charge, on the same step that reaches the cutoff
export function updateNitro(dt, inp) {
  const p = player;
  if (inp.boost && inp.throttle && p.charge > NITRO_CUTOFF) {
    if (!p.boosting) { p.boosting = true; audio.boostStart(); addShake(0.25); }
    p.charge -= dt / p.stats.boostTime;
    if (p.charge <= NITRO_CUTOFF) { p.charge = NITRO_CUTOFF; p.boosting = false; p.rechargeDelay = 1.4; }
  } else if (p.boosting) { p.boosting = false; p.rechargeDelay = 1.0; }
  // holding boost at the cutoff never flickers the boost on and never recharges while the button is held
  const wantBoost = !!(inp.boost && inp.throttle);
  if (wantBoost && p.charge <= NITRO_CUTOFF) { p.boosting = false; p.rechargeDelay = Math.max(p.rechargeDelay, 0.4); }
  if (!p.boosting) {
    p.rechargeDelay = Math.max(0, p.rechargeDelay - dt);
    if (p.rechargeDelay <= 0) p.charge = Math.min(1, p.charge + dt / 2.5);
  }
  p.nitro = p.charge;
}

export function syncCar(vis, x, z, yaw, fwdSpeed, dt, steer, boosting, visualRoll = 0, braking = false) {
  // P0-2: ground height is resolved per wheel against the real road / sidewalk / terrain surface, never the raw
  // terrain, so the car sits on the road and on the menu porch instead of sinking into it.
  // Grounding: fit the body plane through the four wheel contact patches and give every wheel its own small
  // vertical suspension offset so its tyre bottom sits exactly on the surface under it (hills, crests, kerbs).
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const R = vis.dims.wheelR || 0.35;
  const spins = (vis.wheels && vis.wheels.spin) || [];
  const pvs = spins.map((sp) => sp.parent);
  const local = spins.length === 4 ? pvs.map((pv) => ({ lx: pv.position.x, lz: pv.position.z })) : null;
  let pitch, roll, y;
  if (local) {
    // world position of each wheel contact from the yaw frame
    const h = local.map((w) => surfaceHeight(x + w.lx * fz + w.lz * fx, z - w.lx * fx + w.lz * fz));
    let zF = 0, zR = 0, xR = 0, xL = 0, nF = 0, nR = 0, nRgt = 0, nLft = 0, hF = 0, hR = 0, hRgt = 0, hLft = 0;
    for (let i = 0; i < 4; i++) {
      const w = local[i], yh = h[i];
      if (w.lz >= 0) { zF += w.lz; hF += yh; nF++; } else { zR += w.lz; hR += yh; nR++; }
      if (w.lx >= 0) { xR = w.lx; hRgt += yh; nRgt++; } else { xL = w.lx; hLft += yh; nLft++; }
    }
    const p = ((hF / Math.max(1, nF)) - (hR / Math.max(1, nR))) / Math.max(0.1, zF / Math.max(1, nF) - zR / Math.max(1, nR));
    const q = ((hRgt / Math.max(1, nRgt)) - (hLft / Math.max(1, nLft))) / Math.max(0.1, xR - xL);
    pitch = -Math.atan(p); roll = Math.atan(q);
    y = (h[0] + h[1] + h[2] + h[3]) / 4;
  } else {
    y = surfaceHeight(x, z);
    const hF = surfaceHeight(x + fx * 1.3, z + fz * 1.3), hB = surfaceHeight(x - fx * 1.3, z - fz * 1.3);
    const hP = surfaceHeight(x + fz * 0.8, z - fx * 0.8), hM = surfaceHeight(x - fz * 0.8, z + fx * 0.8);
    pitch = Math.atan2(hB - hF, 2.6); roll = Math.atan2(hP - hM, 1.6);
  }
  vis.group.position.set(x, y + 0.015, z);
  vis.group.rotation.set(pitch, yaw, roll + visualRoll, 'YXZ');
  // Per-wheel suspension: move each wheel mount vertically so its tyre bottom exactly matches the surface below it.
  if (local) {
    for (let i = 0; i < 4; i++) { const pv = pvs[i]; if (pv.userData.wheelRestY === undefined) pv.userData.wheelRestY = pv.position.y; pv.position.y = pv.userData.wheelRestY; }
    vis.group.updateMatrixWorld(true);
    const hv = new THREE.Vector3();
    // Bounded travel (37 cm) keeps the wheel on the rim and within the 0.4 m hub limit. Solve the exact contact
    // height of each wheel inside that travel: changing the mount y also moves the wheel a little sideways when
    // the body is pitched or rolled, so the old fixed-step iteration converged slowly on steep grades. The wheel
    // centre is linear in the mount height, so a bracketed secant/bisection finds the root in a few samples.
    const TRAVEL = 0.37;
    for (let i = 0; i < 4; i++) {
      const pv = pvs[i], restY = pv.userData.wheelRestY;
      spins[i].getWorldPosition(hv);
      const pe = (pv.parent || vis.group).matrixWorld.elements;
      const ux = pe[4], uy = pe[5], uz = pe[6]; // world move of the wheel per unit mount y (parent local +y)
      const gapAt = (m) => { const d = m - restY; return (hv.y + uy * d - R) - surfaceHeight(hv.x + ux * d, hv.z + uz * d); };
      let a = restY - TRAVEL, b = restY + TRAVEL, fa = gapAt(a), fb = gapAt(b);
      let best = Math.abs(fa) < Math.abs(fb) ? a : b, bf = Math.min(Math.abs(fa), Math.abs(fb));
      if (fa * fb <= 0) {
        for (let it = 0; it < 14; it++) {
          if (b - a < 1e-4) break;
          let m = fa === fb ? (a + b) / 2 : a - fa * (b - a) / (fb - fa);
          if (!(m > Math.min(a, b) && m < Math.max(a, b))) m = (a + b) / 2;
          const fm = gapAt(m);
          if (Math.abs(fm) < bf) { best = m; bf = Math.abs(fm); }
          if (bf < 5e-4) break;
          if ((fa <= 0 && fm <= 0) || (fa >= 0 && fm >= 0)) { a = m; fa = fm; } else { b = m; fb = fm; }
        }
      }
      pv.position.y = best;
    }
    vis.group.updateMatrixWorld(true);
  }
  if (vis.wheels && typeof vis.wheels.roll === 'function') {
    vis.wheels.roll((fwdSpeed * dt) / R);
    vis.wheels.setSteer(-steer * 0.42);
  } else {
    for (const w of (vis.wheels ? vis.wheels.spin : [])) w.rotation.x += (fwdSpeed * dt) / R;
    for (const w of (vis.wheels ? vis.wheels.steer : [])) w.rotation.y = -steer * 0.42;
  }
  for (const f of vis.flames) {
    f.visible = !!boosting;
    if (boosting) { const s = (0.8 + Math.random() * 0.7) * (f.userData.size || 1); f.scale.set(1 + Math.random() * 0.25, 1 + Math.random() * 0.25, s); }
  }
  if (vis.setBrake) vis.setBrake(braking);
}
