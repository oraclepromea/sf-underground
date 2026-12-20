// SF Underground - Phase 5: hills, air and landings (NFS-style).
// The player car rides on terrainHeight(). At a crest or ramp lip, when the road drops away faster than the car
// can follow, it goes airborne: no steering or throttle in the air, a slight nose drop, then a landing with
// suspension bounce, a small speed loss and a short wobble. No clipping: the car lands ON the road surface.
// Hooks: main.js calls airPre() before updateRace(), airPost() after it and airVisual() after syncCar().
import { terrainHeight } from './world.js';

const AIR_G = 16;      // gravity in the air (m/s²): snappy arcade arc
const STICK_G = 6.2;   // how hard the car sticks to a convex crest before it lets go
const MIN_LAUNCH = 12; // m/s: below this the car just follows the road

const S = {
  init: false, y: 0, vy: 0, ground: 0, air: false, airTime: 0, airMax: 0,
  px: 0, pz: 0, pyaw: 0, pvx: 0, pvz: 0, pvF: 0,
  bounce: 0, bounceV: 0, wobble: 0, t: 0, visPitch: 0, visRoll: 0,
  landings: 0, launches: 0, lastImpact: 0, lastAirTime: 0, lastAirDist: 0, launchX: 0, launchZ: 0,
  crests: 0, ramps: 0,
};
let hooks = { onLand: null, onLaunch: null };

export function initAir(h) { if (h) hooks = { ...hooks, ...h }; }
export function airReset() { S.init = false; S.air = false; S.vy = 0; S.bounce = 0; S.wobble = 0; }

export function airInfo() {
  return {
    air: S.air, y: +S.y.toFixed(2), vy: +S.vy.toFixed(2), ground: +S.ground.toFixed(2), height: +(S.y - S.ground).toFixed(2),
    airTime: +S.airTime.toFixed(2), maxHeight: +S.airMax.toFixed(2), landings: S.landings, launches: S.launches,
    lastImpact: +S.lastImpact.toFixed(2), lastAirTime: +S.lastAirTime.toFixed(2), lastAirDist: +S.lastAirDist.toFixed(1),
    bounce: +S.bounce.toFixed(3), wobble: +S.wobble.toFixed(2),
  };
}

// Called right BEFORE updateRace(): remember where the car was.
export function airPre(p, dt) {
  if (dt <= 0) dt = 0.016;
  const g = terrainHeight(p.x, p.z);
  if (!S.init || Math.abs(p.x - S.px) > 30 || Math.abs(p.z - S.pz) > 30 || !isFinite(S.y) || Math.abs(S.ground - g) > 6) {
    // first call, teleport, race reset or warp: put the car on the ground under it
    S.init = true; S.air = false; S.vy = 0; S.y = g; S.ground = g; S.bounce = 0; S.wobble = 0; S.airTime = 0;
  }
  S.px = p.x; S.pz = p.z; S.pyaw = p.yaw; S.pvx = p.vx; S.pvz = p.vz;
}

// Called right AFTER updateRace() (which ran stepPlayer and moved the car in x/z).
export function airPost(p, dt, inp) {
  if (dt <= 0) dt = 0.016;
  S.t += dt;
  const g = terrainHeight(p.x, p.z);
  S.ground = g;
  const speed = Math.hypot(S.pvx, S.pvz);

  if (S.air) {
    // ---- airborne: keep the launch velocity, add gravity, ignore what the wheels did
    S.airTime += dt;
    S.vy -= AIR_G * dt;
    S.y += S.vy * dt;
    const drag = Math.exp(-0.05 * dt);
    const vx = S.pvx * drag, vz = S.pvz * drag;
    const nx = S.px + vx * dt, nz = S.pz + vz * dt;
    const yaw = S.pyaw;
    if (S.y > g) {
      // still in the air: take over the position; walls still stop the car (no clipping through buildings)
      p.x = nx; p.z = nz; p.yaw = yaw; p.vx = vx; p.vz = vz;
      const res = COLLIDER ? COLLIDER(p.x, p.z, 1.35) : null;
      if (res && res.hit) { p.x = res.px; p.z = res.pz; p.vx *= 0.6; p.vz *= 0.6; }
      S.pvx = p.vx; S.pvz = p.vz;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      p.vF = p.vx * fx + p.vz * fz; p.vL = -p.vx * fz + p.vz * fx;
      S.airMax = Math.max(S.airMax, S.y - g);
      S.px = p.x; S.pz = p.z; S.pyaw = p.yaw;
    } else {
      // ---- landing: on the road surface, suspension bounce, speed loss, wobble
      const impact = Math.max(0, -S.vy);
      p.x = nx; p.z = nz; p.yaw = yaw;
      const res = COLLIDER ? COLLIDER(p.x, p.z, 1.35) : null;
      if (res && res.hit) { p.x = res.px; p.z = res.pz; }
      const keep = Math.max(0.82, 1 - 0.03 - impact * 0.008);
      p.vx = vx * keep; p.vz = vz * keep;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      p.vF = p.vx * fx + p.vz * fz; p.vL = -p.vx * fz + p.vz * fx;
      S.air = false; S.y = g; S.vy = 0; S.landings++;
      S.lastImpact = impact; S.lastAirTime = S.airTime;
      S.lastAirDist = Math.hypot(p.x - S.launchX, p.z - S.launchZ);
      S.bounce = Math.min(0.34, 0.04 + impact * 0.03); S.bounceV = 0;
      S.wobble = Math.min(1, impact / 9);
      S.airTime = 0;
      S.px = p.x; S.pz = p.z; S.pyaw = p.yaw; S.pvx = p.vx; S.pvz = p.vz;
      if (hooks.onLand) hooks.onLand(impact, p);
    }
    p.y = S.y;
    return;
  }

  // ---- on the ground: does the road fall away faster than gravity can pull the car down?
  const predY = S.y + S.vy * dt - 0.5 * STICK_G * dt * dt;
  if (speed > MIN_LAUNCH && predY > g + 0.06) {
    // launch velocity: the climb rate of the road, capped so a crest never throws the car too high
    const vyL = Math.max(-4, Math.min(10.5, 0.3 * speed, S.vy));
    S.air = true; S.airTime = 0; S.airMax = 0; S.launches++; S.launchX = S.px; S.launchZ = S.pz;
    S.vy = vyL;
    S.y = Math.max(S.y, g) + vyL * dt;
    if (Math.abs(S.vy) > 1.2) S.ramps++; else S.crests++;
    if (hooks.onLaunch) hooks.onLaunch(S.vy, p);
    p.y = S.y;
    return;
  }
  // follow the road: vy is the rate of climb of the road under the car
  S.vy = Math.max(-40, Math.min(40, (g - S.y) / dt));
  S.y = g;
  // East-bound hook: playbase clamps the car at x = 4800. Phase 5 extends the map to Oakland / Berkeley.
  if (p.x >= 4799.99 && S.px < 4799.9 && S.pvx > 1 && p.vx <= 0) {
    p.x = S.px + S.pvx * dt; p.z = S.pz + S.pvz * dt; p.vx = S.pvx; p.vz = S.pvz;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    p.vF = p.vx * fx + p.vz * fz; p.vL = -p.vx * fz + p.vz * fx;
    S.y = terrainHeight(p.x, p.z); S.ground = S.y;
  }
  S.px = p.x; S.pz = p.z; S.pyaw = p.yaw; S.pvx = p.vx; S.pvz = p.vz;
  p.y = S.y;
}

// Called right AFTER syncCar(): take over height, pitch and roll for air, bounce and wobble.
export function airVisual(vis, p, dt) {
  if (dt <= 0) dt = 0.016;
  if (S.wobble > 0.002) S.wobble *= Math.exp(-3.4 * dt); else S.wobble = 0;
  // suspension spring for the landing bounce
  S.bounceV += (-S.bounce * 720 - S.bounceV * 24) * dt;
  S.bounce += S.bounceV * dt;
  if (Math.abs(S.bounce) < 0.0008 && Math.abs(S.bounceV) < 0.01) { S.bounce = 0; S.bounceV = 0; }
  if (!vis || !vis.group) return;
  const g = vis.group;
  if (S.air) {
    const horiz = Math.max(6, Math.hypot(p.vx, p.vz));
    // nose follows the arc upward at launch, then droops slightly as the car falls
    let pitch = -Math.atan2(S.vy, horiz) * 0.8 + Math.min(0.2, S.airTime * 0.22);
    pitch = Math.max(-0.42, Math.min(0.26, pitch));
    S.visPitch += (pitch - S.visPitch) * Math.min(1, dt * 9);
    S.visRoll += (0 - S.visRoll) * Math.min(1, dt * 5);
    g.position.y = S.y + 0.02;
    g.rotation.set(S.visPitch, p.yaw, S.visRoll);
  } else {
    S.visPitch = 0; S.visRoll = 0;
    if (S.bounce > 0.0008 || S.wobble > 0.002) {
      g.position.y += S.bounce;
      g.rotation.x += -S.bounce * 0.35 + Math.sin(S.t * 26) * 0.012 * S.wobble;
      g.rotation.z += Math.sin(S.t * 19 + 1.3) * 0.035 * S.wobble;
    }
  }
}

// world.collideCircle is injected once by main.js so air.js has no import cycle.
let COLLIDER = null;
export function setAirCollider(fn) { COLLIDER = fn; }
