// SF Underground - Phase 5: hills and landings.
// The car stays planted on the road surface at all times (per-wheel grounding in playbase.js syncCar):
// crests and hills follow the surface instead of launching the car into the air. No vertical offset, no
// steering lockout, no bounce gap between the tyres and the road.
import { terrainHeight } from './world.js';

const S = {
  init: false, y: 0, vy: 0, ground: 0,
  px: 0, pz: 0, pyaw: 0, pvx: 0, pvz: 0, pvF: 0,
  t: 0,
  landings: 0, launches: 0, lastImpact: 0, lastAirTime: 0, lastAirDist: 0, launchX: 0, launchZ: 0,
  crests: 0, ramps: 0,
};
let hooks = { onLand: null, onLaunch: null };

export function initAir(h) { if (h) hooks = { ...hooks, ...h }; }
export function airReset() { S.init = false; S.y = 0; S.vy = 0; }

export function airInfo() {
  return {
    air: false, y: +S.y.toFixed(2), vy: 0, ground: +S.ground.toFixed(2), height: 0,
    airTime: 0, maxHeight: 0, landings: S.landings, launches: S.launches,
    lastImpact: +S.lastImpact.toFixed(2), lastAirTime: +S.lastAirTime.toFixed(2), lastAirDist: +S.lastAirDist.toFixed(1),
    bounce: 0, wobble: 0,
  };
}

// Called right BEFORE updateRace(): remember where the car was.
export function airPre(p, dt) {
  if (dt <= 0) dt = 0.016;
  const g = terrainHeight(p.x, p.z);
  if (!S.init || Math.abs(p.x - S.px) > 30 || Math.abs(p.z - S.pz) > 30 || !isFinite(S.y) || Math.abs(S.ground - g) > 6) {
    S.init = true; S.y = g; S.ground = g; S.vy = 0;
  }
  S.px = p.x; S.pz = p.z; S.pyaw = p.yaw; S.pvx = p.vx; S.pvz = p.vz;
}

// Called right AFTER updateRace(): keep the car grounded on the surface under it.
export function airPost(p, dt, inp) {
  if (dt <= 0) dt = 0.016;
  S.t += dt;
  const g = terrainHeight(p.x, p.z);
  S.ground = g;
  S.vy = Math.max(-40, Math.min(40, (g - S.y) / dt));
  S.y = g;
  // East-bound clamp hook stays available for map boundary behaviour.
  if (p.x >= 4799.99 && S.px < 4799.9 && S.pvx > 1 && p.vx <= 0) {
    p.x = S.px + S.pvx * dt; p.z = S.pz + S.pvz * dt; p.vx = S.pvx; p.vz = S.pvz;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    p.vF = p.vx * fx + p.vz * fz; p.vL = -p.vx * fz + p.vz * fx;
    S.y = terrainHeight(p.x, p.z); S.ground = S.y;
  }
  S.px = p.x; S.pz = p.z; S.pyaw = p.yaw; S.pvx = p.vx; S.pvz = p.vz;
  p.y = S.y;
}

// Called right AFTER syncCar(). The wheels stay planted; no visual height offset.
export function airVisual(vis, p, dt) { /* grounded: syncCar owns car height, pitch and roll */ }

// world.collideCircle is injected once by main.js so air.js has no import cycle.
let COLLIDER = null;
export function setAirCollider(fn) { COLLIDER = fn; }
