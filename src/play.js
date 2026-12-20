// SF Underground - race flow: routes, gates, traffic, rivals, checkpoints, results and race camera.
import * as THREE from './three.js';
import * as D from './data.js';
import { buildCar, buildTrafficCar, disposeCar } from './car.js';
import { $, clamp, save, writeSave, audio, world, raceCam, fmtTime, money, toast, showResults, setScreen, setMusic, ensureAudio, showCountdown, renderCountdown } from './main.js';
import { terrainHeight, sfWays } from './world.js';
import { player, sparks, addShake, decayShake, ensurePlayerVisual, stepPlayer, updateNitro, syncCar, initPlayBase, onPlayerCrash } from './playbase.js';
import { funReset, funUpdate, funCheckpoint, funFinish } from './fun.js';

const angDiff = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export let race = null;
const camState = { lx: 0, ly: 0, lz: 0, panTarget: 0, panAngle: 0, panDragging: false };
const PAN_MAX = 1.05; // radians each side: camera stays behind the car while looking around it
export function initPlay() { initPlayBase(); }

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
    corners.push({ s: segs[i].s0, ang, v: (9 + 38 * Math.pow(1 - ang / Math.PI, 1.15)) });
  }
  function sample(s) {
    if (s <= 0) { const g = segs[0]; return { x: g.a.x + g.dx * s, z: g.a.z + g.dz * s, dx: g.dx, dz: g.dz }; }
    if (s >= total) { const g = segs[segs.length - 1], e = s - total; return { x: g.b.x + g.dx * e, z: g.b.z + g.dz * e, dx: g.dx, dz: g.dz }; }
    for (const g of segs) if (s <= g.s0 + g.len) { const t = s - g.s0; return { x: g.a.x + g.dx * t, z: g.a.z + g.dz * t, dx: g.dx, dz: g.dz }; }
    return { x: pts[pts.length - 1].x, z: pts[pts.length - 1].z, dx: 0, dz: 1 };
  }
  function project(sGuess, x, z) {
    let best = sGuess, bd = Infinity;
    const scan = (lo, hi) => {
      for (const g of segs) {
        const a = Math.max(lo, g.s0), b = Math.min(hi, g.s0 + g.len);
        if (a > b) continue;
        const t = (x - g.a.x) * g.dx + (z - g.a.z) * g.dz + g.s0;
        const tc = Math.max(a, Math.min(b, t));
        const px = g.a.x + g.dx * (tc - g.s0), pz = g.a.z + g.dz * (tc - g.s0);
        const d = (x - px) * (x - px) + (z - pz) * (z - pz);
        if (d < bd) { bd = d; best = tc; }
      }
    };
    scan(Math.max(0, sGuess - 5), Math.min(total, sGuess + 24));
    // Off-route recovery: if the car is more than 20 m from the local window, find the nearest route point
    // anywhere along the route so progress and navigation can resume instead of freezing at the last s.
    if (bd > 400) scan(0, total);
    return best;
  }
  return { pts, segs, total, corners, sample, project };
}
function checkpointsFor(route, def, dense = false) {
  const cps = [];
  // Time-attack races get closer gates: each gate adds time, so the clock stays fair on long routes.
  const sp = dense ? Math.max(160, Math.min(220, Math.round(route.total / 10))) : def.spacing;
  for (let s = sp; s < route.total - sp * 0.4; s += sp) {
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
function makeGate(color, w = 21.5, h = 8.8, checkered = false) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const post = new THREE.BoxGeometry(0.5, h, 0.5);
  for (const sx of [-1, 1]) { const m = new THREE.Mesh(post, mat); m.position.set(sx * w / 2, h / 2, 0); grp.add(m); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.62, 0.56), mat); beam.position.y = h; grp.add(beam);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.16), mat); strip.position.y = h - 0.75; grp.add(strip);
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat); b.position.set(sx * w / 2, h + 0.46, 0); grp.add(b); }
  if (checkered) {
    for (const sz of [0.3, -0.3]) {
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, 0.95), new THREE.MeshBasicMaterial({ map: checkerTexture(), side: THREE.DoubleSide, toneMapped: false }));
      ban.position.set(0, h - 0.34, sz); if (sz < 0) ban.rotation.y = Math.PI; grp.add(ban);
    }
  }
  grp.userData.mat = mat;
  return grp;
}
function placeGate(gate, cp) {
  gate.position.set(cp.x, terrainHeight(cp.x, cp.z), cp.z);
  gate.rotation.y = cp.yaw;
  gate.visible = true;
}

// =================================================================== traffic (real SF streets: cars cruise OSM lanes)
let _edges = null;
function trafficEdges() {
  if (_edges) return _edges;
  _edges = [];
  for (const w of sfWays()) {
    if (w.cls < 2 || w.cls > 5 || !w.pts) continue;
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 14) continue;
      _edges.push({ a, ux: dx / len, uz: dz / len, len });
    }
  }
  return _edges;
}
function spawnTraffic(count, playerX, playerZ) {
  const E = trafficEdges(), list = [];
  for (let i = 0; i < count; i++) {
    let e = null, tries = 0;
    while (tries++ < 40) {
      const cand = E[(Math.random() * E.length) | 0];
      if (!cand) break;
      const u = Math.random() * cand.len, mx = cand.a[0] + cand.ux * u, mz = cand.a[1] + cand.uz * u;
      const d = Math.hypot(mx - playerX, mz - playerZ);
      if (d > 46 && d < 430) { e = cand; break; }
    }
    if (!e) continue;
    const dir = Math.random() < 0.5 ? 1 : -1, lane = 2.4 + Math.random() * 2.4, speed = 7 + Math.random() * 5.5;
    const kind = Math.random() < 0.22 ? 1 : 0;
    const group = buildTrafficCar((Math.random() * 9) | 0, kind);
    world.scene.add(group);
    const t = { e, u: Math.random() * e.len, dir, lane, speed, x: 0, z: 0, yaw: 0, group, nmCool: 0 };
    placeTraffic(t); list.push(t);
  }
  return list;
}
function placeTraffic(t) {
  const e = t.e, f = t.dir, u = ((t.u % e.len) + e.len) % e.len;
  const fwdX = e.ux * f, fwdZ = e.uz * f, rX = -fwdZ, rZ = fwdX;
  t.x = e.a[0] + e.ux * u + rX * t.lane;
  t.z = e.a[1] + e.uz * u + rZ * t.lane;
  t.yaw = Math.atan2(fwdX, fwdZ);
  t.group.position.set(t.x, terrainHeight(t.x, t.z), t.z);
  t.group.rotation.y = t.yaw;
}
function updateTraffic(dt) {
  for (const t of race.traffic) { t.u += t.dir * t.speed * dt; placeTraffic(t); }
}

// =================================================================== rivals
function makeRival(rd, route, p0, rx, rz, slotIdx) {
  const slots = [[4.5, 3.4], [-6.5, 3.4], [-6.5, -3.4], [10, -3.4], [10, 3.4]];
  const [ds, lat] = slots[slotIdx % slots.length];
  const sp = route.sample(ds);
  const look = rd.look || {};
  const mods = { ...D.defaultMods(look.paint || '#ff5a1f'), ...look };
  const carDef = D.CAR_BY_ID[rd.car] || D.CARS[1];
  const vis = buildCar(carDef, mods);
  vis.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  world.scene.add(vis.group);
  return { name: rd.name, f: rd.f, kind: rd.kind || 'ai', x: sp.x + rx * lat, z: sp.z + rz * lat, yaw: Math.atan2(p0.dx, p0.dz), speed: 0, s: ds, vis, finished: false, finishTime: 0, rank: 0 };
}

// =================================================================== start / clear
export function clearRace() {
  if (!race) return;
  for (const rv of race.rivals) { world.scene.remove(rv.vis.group); disposeCar(rv.vis.group); }
  for (const t of race.traffic) world.scene.remove(t.group);
  for (const g of Object.values(race.gates)) if (g) world.scene.remove(g);
  audio.silenceCar(); audio.setScreech(0); audio.setBoost(0);
  race = null;
}

export function startRaceNow(kind, def) {
  ensureAudio(); clearRace(); ensurePlayerVisual(); funReset();
  const routeDef = D.ROUTES[def.route];
  const route = buildRoute(routeDef), cps = checkpointsFor(route, routeDef, kind === 'checkpoint');
  const p0 = route.sample(0), rx = -p0.dz, rz = p0.dx, startYaw = Math.atan2(p0.dx, p0.dz);
  Object.assign(player, { x: p0.x + rx * -2.8, z: p0.z + rz * -2.8, yaw: startYaw, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, gear: 1 });
  player.lastGood = { x: player.x, z: player.z, yaw: player.yaw };
  player.stats = D.computeStats(D.CAR_BY_ID[save.carId], save.cars[save.carId].mods);
  let rivalDefs = [];
  if (kind === 'rival') rivalDefs = [{ name: def.name, car: def.car, f: def.f, look: def.look, kind: 'rival' }];
  else if (kind === 'sprint') rivalDefs = def.ai.map((a) => ({ name: a.name, car: a.car, f: a.f, look: { paint: a.paint, finish: 1, rims: 1, spoiler: 2, kit: 1, neon: null, tint: 2, exhaust: 1 }, kind: 'ai' }));
  const rivals = rivalDefs.map((rd, i) => makeRival(rd, route, p0, rx, rz, i));
  const traffic = spawnTraffic(routeDef.traffic, player.x, player.z);
  const gates = { next: null, finish: null, start: null };
  gates.start = makeGate(0xffc24b, 28, 8.8, true); placeGate(gates.start, { x: p0.x, z: p0.z, yaw: startYaw });
  gates.finish = makeGate(0xffc24b, 28, 8.8, true); placeGate(gates.finish, cps[cps.length - 1]);
  gates.next = makeGate(0x19e3ff, 28, 8.8, false);
  world.scene.add(gates.start, gates.finish, gates.next);
  if (kind === 'checkpoint') gates.start.visible = false;
  gates.next.visible = !!(cps[0] && !cps[0].finish);
  if (gates.next.visible) placeGate(gates.next, cps[0]);
  race = { kind, def, route, routeDef, cps, nextCp: 0, playerS: 0, rivals, traffic, elapsed: 0, countdown: 3.6, state: 'countdown', timer: def.startTime || 0, timerMax: def.startTime || 0, gates, pos: 1, finishPlace: 0, music: routeDef.music, cpFlash: 0, goShow: 0, lastCpBonus: 0 };
  // snap the player car onto the grid right now: no blank frame, no missing car on race start
  if (player.vis) { player.vis.group.visible = true; syncCar(player.vis, player.x, player.z, player.yaw, 0, 0, 0, false); }
  cameraSnap();
  setScreen('race'); setMusic(routeDef.music);
  $('hud-event').textContent = def.name;
  $('boostfx').classList.remove('on');
  renderCountdown(race.countdown);
}

export function startFreeRoam() {
  ensureAudio(); clearRace(); ensurePlayerVisual(); funReset();
  Object.assign(player, { x: 1273, z: -600, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, gear: 1 });
  player.lastGood = { x: player.x, z: player.z, yaw: player.yaw };
  player.stats = D.computeStats(D.CAR_BY_ID[save.carId], save.cars[save.carId].mods);
  const traffic = spawnTraffic(22, player.x, player.z);
  race = { kind: 'free', def: { name: 'FREE ROAM', id: 'free', route: '' }, route: null, cps: [], nextCp: 0, playerS: 0, rivals: [], traffic, elapsed: 0, countdown: 0, state: 'run', timer: 0, timerMax: 0, gates: {}, pos: 1, finishPlace: 0, music: 'rush', cpFlash: 0, goShow: 0 };
  if (player.vis) { player.vis.group.visible = true; syncCar(player.vis, player.x, player.z, player.yaw, 0, 0, 0, false); }
  cameraSnap();
  setScreen('race'); setMusic('rush');
  $('hud-event').textContent = 'FREE ROAM';
  $('boostfx').classList.remove('on');
  toast('CRUISE THE CITY - GRAB UPGRADES AS YOU DRIVE');
}

// =================================================================== camera
// Read-only camera look target. There is no separate orbit/pan camera in this build.
export function cameraInfo() { return { lx: +camState.lx.toFixed(2), ly: +camState.ly.toFixed(2), lz: +camState.lz.toFixed(2), pan: false }; }
// Camera pan control state: a real look-around control (hold Q/E or drag the mouse), springs back on release.
export function cameraPanInfo() { return { available: true, angle: +camState.panAngle.toFixed(3), target: +camState.panTarget.toFixed(3), dragging: !!camState.panDragging }; }
export function setCameraPanDragging(on) { camState.panDragging = !!on; }
export function addCameraPan(delta) { if (!isFinite(delta)) return; camState.panTarget = clamp(camState.panTarget + delta, -PAN_MAX, PAN_MAX); }
export function cameraSnap() {
  camState.panTarget = 0; camState.panAngle = 0; camState.panDragging = false;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  raceCam.position.set(player.x - fx * 6.6, terrainHeight(player.x, player.z) + 3.2, player.z - fz * 6.6);
  camState.lx = player.x + fx * 6.5; camState.ly = terrainHeight(player.x, player.z) + 1.0; camState.lz = player.z + fz * 6.5;
  raceCam.lookAt(camState.lx, camState.ly, camState.lz);
  raceCam.fov = 60; raceCam.updateProjectionMatrix();
}

export function updateRaceCamera(dt, inp) {
  const p = player;
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  const rx = -fz, rz = fx;
  const speed = Math.abs(p.vF);
  const boosting = p.boosting && inp && inp.throttle;
  const back = 5.9 + speed * 0.028 + (boosting ? 0.8 : 0), up = 2.7 + speed * 0.011;
  // pan: hold Q/E (inp.pan -1/+1) or drag the mouse (addCameraPan); spring back to centre on release
  const panKey = inp && inp.pan ? clamp(inp.pan, -1, 1) : 0;
  if (panKey) camState.panTarget = clamp(camState.panTarget + panKey * dt * 2.6, -PAN_MAX, PAN_MAX);
  else if (!camState.panDragging) camState.panTarget = 0;
  camState.panAngle += (camState.panTarget - camState.panAngle) * (1 - Math.exp(-dt * (panKey || camState.panDragging ? 12 : 7)));
  const pa = camState.panAngle, cp = Math.cos(pa), sp = Math.sin(pa);
  const pfx = fx * cp + rx * sp, pfz = fz * cp + rz * sp;
  const tx = p.x - pfx * back, tz = p.z - pfz * back;
  const k = 1 - Math.exp(-dt * 5.2), k2 = 1 - Math.exp(-dt * 9);
  const cx = raceCam.position.x + (tx - raceCam.position.x) * k;
  const cz = raceCam.position.z + (tz - raceCam.position.z) * k;
  let ty = terrainHeight(tx, tz) + up; ty = Math.max(ty, terrainHeight(cx, cz) + 1.5);
  const cy = Math.max(raceCam.position.y + (ty - raceCam.position.y) * k, terrainHeight(cx, cz) + 1.5);
  camState.lx += (p.x + pfx * 6.5 - camState.lx) * k2;
  camState.ly += (terrainHeight(p.x, p.z) + 1.05 - camState.ly) * k2;
  camState.lz += (p.z + pfz * 6.5 - camState.lz) * k2;
  const sh = boosting ? Math.max(decayShake(dt), 0.16) : decayShake(dt);
  let sx = 0, sy = 0, sz = 0;
  if (sh > 0.002) { sx = (Math.random() - 0.5) * sh * 0.55; sy = (Math.random() - 0.5) * sh * 0.42; sz = (Math.random() - 0.5) * sh * 0.55; }
  raceCam.position.set(cx + sx, cy + sy, cz + sz);
  raceCam.lookAt(camState.lx + sx * 0.4, camState.ly + sy * 0.4, camState.lz + sz * 0.4);
  const tf = 60 + (boosting ? 14 : 0) + Math.min(6, speed * 0.075);
  raceCam.fov += (tf - raceCam.fov) * Math.min(1, dt * (boosting ? 6 : 4));
  raceCam.updateProjectionMatrix();
}

// =================================================================== rival AI + collisions
function updateRival(rv, dt) {
  const r = race, route = r.route;
  const vmax = player.stats.topSpeed / 3.6 * rv.f;
  const gap = rv.s - r.playerS;
  let rb = 1;
  if (!rv.finished) { if (gap < -50) rb = 1.06; else if (gap > 70) rb = 0.955; }
  let target = vmax * rb;
  for (const c of route.corners) {
    const d = c.s - rv.s;
    if (d < -3) continue;
    if (d > 120) break;
    const allowed = Math.sqrt(c.v * c.v + 2 * 19 * Math.max(0, d - 2)) * (0.9 + 0.1 * clamp(rv.f, 0.8, 1.1));
    target = Math.min(target, allowed);
  }
  if (rv.finished) target = 0;
  const aiAccel = player.stats.accel * 0.9 * clamp(rv.f + 0.05, 0.85, 1.1);
  if (rv.speed < target) rv.speed = Math.min(target, rv.speed + aiAccel * dt);
  else rv.speed = Math.max(target, rv.speed - 26 * dt);
  const look = 6.5 + rv.speed * 0.32;
  const tp = route.sample(rv.s + look);
  const want = Math.atan2(tp.x - rv.x, tp.z - rv.z);
  const maxTurn = (0.9 + 8 / Math.max(rv.speed, 5)) * dt;
  rv.yaw += clamp(angDiff(want - rv.yaw), -maxTurn, maxTurn);
  rv.x += Math.sin(rv.yaw) * rv.speed * dt; rv.z += Math.cos(rv.yaw) * rv.speed * dt;
  const res = world.collideCircle(rv.x, rv.z, 1.35);
  if (res.hit) { rv.x = res.px; rv.z = res.pz; rv.speed *= 0.9; }
  rv.s = route.project(rv.s, rv.x, rv.z);
  if (!rv.finished && rv.s >= route.total - 1) { rv.finished = true; rv.finishTime = r.elapsed; rv.rank = ++r.finishPlace; }
}

function collideCars(now) {
  const p = player;
  for (const t of race.traffic) {
    const dx = p.x - t.x, dz = p.z - t.z, d2 = dx * dx + dz * dz;
    if (d2 > 6.8 || d2 < 1e-6) continue;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = 2.6 - d;
    p.x += nx * push; p.z += nz * push;
    const vn = p.vx * nx + p.vz * nz;
    if (vn < 0) { p.vx -= nx * vn * 1.35; p.vz -= nz * vn * 1.35; p.vx *= 0.8; p.vz *= 0.8; if (-vn > 3) onPlayerCrash(-vn, t.x + nx * 1.2, t.z + nz * 1.2, now); }
  }
  for (const rv of race.rivals) {
    const dx = p.x - rv.x, dz = p.z - rv.z, d2 = dx * dx + dz * dz;
    if (d2 > 6.2 || d2 < 1e-6) continue;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = 2.5 - d;
    p.x += nx * push * 0.75; p.z += nz * push * 0.75; rv.x -= nx * push * 0.25; rv.z -= nz * push * 0.25;
    const vn = p.vx * nx + p.vz * nz;
    if (vn < 0) { p.vx -= nx * vn * 1.15; p.vz -= nz * vn * 1.15; rv.speed *= 0.96; if (-vn > 3.5) onPlayerCrash(-vn, (p.x + rv.x) / 2, (p.z + rv.z) / 2, now); }
  }
}

// =================================================================== race update
function updateRace(dt, inpRaw, now) {
  const r = race; if (!r) return;
  if (r.state === 'pick') { if (sparks) sparks.update(dt); return; }
  let inp = inpRaw;
  if (r.state === 'countdown') {
    inp = { throttle: false, brake: false, steer: 0, handbrake: false, boost: false };
    const prev = Math.ceil(r.countdown);
    r.countdown -= dt;
    const nowC = Math.ceil(r.countdown);
    if (r.countdown <= 0) { r.state = 'run'; r.goShow = 0.9; audio.beep(880, 0.4, 0.26); showCountdown('GO!', 'go'); }
    else if (nowC !== prev) { audio.beep(440, 0.15, 0.22); showCountdown(String(nowC), ''); }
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
    r.pos = 1; for (const rv of r.rivals) if (rv.finished || rv.s > r.playerS) r.pos++;
    // Checkpoints are taken strictly in route order (nextCp only moves forward when the gate is reached).
    if (r.nextCp < r.cps.length) {
      const cp = r.cps[r.nextCp];
      const dist = Math.hypot(player.x - cp.x, player.z - cp.z);
      if (dist < (cp.finish ? 16.0 : 15.0)) {
        if (cp.finish) { r.playerS = r.route.total; finishRace(); return; }
        r.nextCp++; r.cpFlash = 0.6; audio.chime();
        if (r.kind === 'checkpoint') { r.timer += r.def.bonus; r.lastCpBonus = r.def.bonus; toast(`CHECKPOINT +${r.def.bonus.toFixed(1)}s`); }
        funCheckpoint(r);
        if (r.nextCp < r.cps.length) { placeGate(r.gates.next, r.cps[r.nextCp]); r.gates.next.visible = !r.cps[r.nextCp].finish; }
        else r.gates.next.visible = false;
      }
    }
    if (r.kind === 'checkpoint') { r.timer -= dt; if (r.timer <= 0) { r.timer = 0; finishRace(true, 'timeup'); return; } }
  } else if (r.kind === 'free' || r.state === 'countdown') {
    collideCars(now);
    r.elapsed += r.state === 'run' ? dt : 0;
    if (r.state === 'run') save.distance = (save.distance || 0) + Math.abs(player.vF) * dt;
  }
  if (r.state === 'run' || r.state === 'pick') funUpdate(dt, now, r, player);
  if (r.cpFlash > 0) r.cpFlash -= dt;
}
export { updateRace };

// =================================================================== finish
export function finishRace(timeUp = false) {
  const r = race;
  if (!r || r.state === 'done') return;
  r.state = 'done';
  const rows = [];
  let res = { win: false, title: '', sub: '', rows, buttons: [] };
  const def = r.def;
  const fin = funFinish(r);
  if (fin.cash > 0) rows.push(['STYLE BONUS', '+ ' + money(fin.cash)]);
  if (!timeUp && fin.bestCombo > 1) rows.push(['BEST COMBO', 'x' + fin.bestCombo]);
  if (timeUp) {
    res.title = 'TIME UP'; res.win = false; res.sub = def.name;
    rows.unshift(['CHECKPOINTS', `${Math.max(0, r.nextCp)} / ${r.cps.length}`], ['DISTANCE', `${Math.round(r.playerS)} m`]);
    res.buttons = [{ label: 'RETRY', act: 'retry', main: true }, { label: 'HUB', act: 'hub' }];
  } else if (r.kind === 'rival') {
    r.finishPlace = 1 + r.rivals.filter((x) => x.finished).length;
    const win = r.finishPlace === 1; r.pos = r.finishPlace;
    const idx = D.RIVALS.indexOf(def);
    if (win) {
      save.cash += def.prize;
      if (!save.earned[def.id]) { save.earned[def.id] = true; save.respect += def.respect; }
      if (idx === save.rivalsBeaten) save.rivalsBeaten = Math.min(D.RIVALS.length, save.rivalsBeaten + 1);
      res = { win: true, title: 'RIVAL BEATEN', sub: `${def.name} of ${def.crew} eats your dust.`, rows, buttons: [] };
      rows.unshift(['TIME', fmtTime(r.elapsed)], ['PRIZE', '+ ' + money(def.prize)], ['RESPECT', '+ ' + def.respect], ['LADDER', `${save.rivalsBeaten} / ${D.RIVALS.length}`]);
      const next = D.RIVALS[idx + 1];
      if (next) { res.sub += `  Next up: ${next.name}.`; res.buttons.push({ label: 'NEXT RIVAL', act: 'retry', kind: 'rival', def: next, main: true }); }
      res.buttons.push({ label: 'RETRY', act: 'retry', main: !next }, { label: 'HUB', act: 'hub' });
    } else {
      res = { win: false, title: 'BEATEN', sub: `${def.name}: "${def.quote || 'Not tonight.'}"`, rows, buttons: [] };
      rows.unshift(['POSITION', `${r.finishPlace} / ${r.rivals.length + 1}`], ['TIME', fmtTime(r.elapsed)], ['PRIZE', '$0']);
      res.buttons = [{ label: 'RETRY', act: 'retry', main: true }, { label: 'HUB', act: 'hub' }];
    }
  } else if (r.kind === 'sprint') {
    r.finishPlace = 1 + r.rivals.filter((x) => x.finished).length;
    const win = r.finishPlace === 1; r.pos = r.finishPlace;
    const nb = rememberBest(def.id, r.elapsed);
    if (win) {
      save.cash += def.prize;
      const first = !save.earned[def.id];
      if (first) { save.earned[def.id] = true; save.respect += def.respect; }
      res = { win: true, title: 'WINNER', sub: def.name + (nb ? '  ·  NEW BEST TIME!' : ''), rows, buttons: [], newBest: nb };
      rows.unshift(['TIME', fmtTime(r.elapsed)], ['BEST', fmtTime(save.best[def.id])], ['PRIZE', '+ ' + money(def.prize)], ['RESPECT', first ? '+ ' + def.respect : 'already earned']);
      res.buttons = [{ label: 'RACE AGAIN', act: 'retry', main: true }, { label: 'EVENTS', act: 'events' }, { label: 'HUB', act: 'hub' }];
    } else {
      res = { win: false, title: `${r.finishPlace}${r.finishPlace === 2 ? 'ND' : r.finishPlace === 3 ? 'RD' : 'TH'} PLACE`, sub: `${def.name} - just missed the top step.`, rows, buttons: [] };
      rows.unshift(['TIME', fmtTime(r.elapsed)], ['BEST', fmtTime(save.best[def.id])], ['PRIZE', '$0'], ['WINNER', r.rivals.find((x) => x.finished)?.name || '—']);
      res.buttons = [{ label: 'RETRY', act: 'retry', main: true }, { label: 'HUB', act: 'hub' }];
    }
  } else if (r.kind === 'checkpoint') {
    const left = Math.max(0, r.timer);
    const nb = rememberBest(def.id, r.elapsed);
    save.cash += def.prize;
    const first = !save.earned[def.id];
    if (first) { save.earned[def.id] = true; save.respect += def.respect; }
    res = { win: true, title: 'TIME ATTACK CLEARED', sub: def.name + (nb ? '  ·  NEW BEST TIME!' : ''), rows, buttons: [], newBest: nb };
    rows.unshift(['TIME', fmtTime(r.elapsed)], ['TIME LEFT', fmtTime(left)], ['BEST', fmtTime(save.best[def.id])], ['PRIZE', '+ ' + money(def.prize)], ['RESPECT', first ? '+ ' + def.respect : 'already earned']);
    res.buttons = [{ label: 'RACE AGAIN', act: 'retry', main: true }, { label: 'EVENTS', act: 'events' }, { label: 'HUB', act: 'hub' }];
  }
  writeSave();
  audio.jingle(res.win);
  audio.setScreech(0); audio.setBoost(0); audio.updateEngine(0, 0, false, false);
  showResults(res, r.kind, def);
}
export function rememberBest(id, t) { if (save.best[id] == null || t < save.best[id] - 0.005) { save.best[id] = +t.toFixed(2); return true; } return false; }

export function resetCarOnRoad() {
  const r = race; if (!r || !r.route) return;
  const p = r.route.sample(Math.max(0, r.playerS));
  player.x = p.x; player.z = p.z; player.yaw = Math.atan2(p.dx, p.dz); player.vx = 0; player.vz = 0; player.vF = 0; player.vL = 0;
  player.lastGood = { x: player.x, z: player.z, yaw: player.yaw };
  cameraSnap();
}
