// SF Underground - gameplay: player car physics, nitro, race flow, rivals, traffic, gates and race camera.
import * as THREE from './three.js';
import * as D from './data.js';
import { buildCar, buildTrafficCar, disposeCar } from './car.js';
import { $, clamp, save, writeSave, audio, world, raceCam, fmtTime, money, toast, showResults, setScreen, setMusic, ensureAudio, showCountdown, renderCountdown } from './main.js';
import { funReset, funUpdate, funCheckpoint, funCrash, funFinish, funPicking } from './fun.js';

const angDiff = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const player = { x: 55, z: 560, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, stats: null, vis: null, gear: 1 };
export let race = null;
let shake = 0, goTimer = 0;
const touch = { left: false, right: false, gas: false, brake: false, hand: false, boost: false };
const camState = { lx: 0, ly: 0, lz: 0 };
let playerVisSignature = '';
let crashSfxCooldown = 0;
let sparks = null;

export function initPlay() {
  sparks = new Sparks(world.scene);
  window.__playTouch = touch;
}

export function getShake() { return shake; }
export function addShake(v) { shake = Math.max(shake, v); }
export function setShake(v) { shake = v; }

export class Sparks {
  constructor(scene, n = 96) {
    this.n = n; this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n);
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -999;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb24a, size: 0.36, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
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
enport_placeholder
