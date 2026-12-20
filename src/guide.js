// SF Underground - race guidance: big 3D arrow above the car, wide HUD arrow with distance, route hover arrows,
// flowing road chevrons, next gate light beam, turn countdown and loud wrong-way warning.
import * as THREE from './three.js';
import { terrainHeight } from './world.js';

const N_ARROWS = 8, N_CHEV = 12;
let root, arrows = [], chevs = [], beam, beamMat, ring, ringMat, arrowMat, arrowMatFin;
let carArrow, carArrowMat, carArrowMatFin, carArrowGlow;
let wrongTimer = 0, wrongOn = false;

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function chevronTexture() {
  const c = cnv(128, 128), g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const [lw, col] of [[22, 'rgba(25,227,255,0.35)'], [12, 'rgba(120,240,255,0.95)'], [5, '#ffffff']]) {
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(16, 96); g.lineTo(64, 34); g.lineTo(112, 96); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function beamTexture() {
  const c = cnv(32, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.28)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0.2)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 256);
  const t = new THREE.CanvasTexture(c); return t;
}
function arrowShape() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 1.5); sh.lineTo(1.05, 0.15); sh.lineTo(0.48, 0.15); sh.lineTo(0.48, -1.05); sh.lineTo(-0.48, -1.05); sh.lineTo(-0.48, 0.15); sh.lineTo(-1.05, 0.15); sh.closePath();
  // arrow points along +z after rotating the 2D shape onto the ground plane
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
  g.rotateX(Math.PI / 2); g.translate(0, 0.13, 0);
  return g;
}

export function initGuide(world) {
  root = new THREE.Group(); root.name = 'guide'; world.scene.add(root);
  const ag = arrowShape();
  arrowMat = new THREE.MeshBasicMaterial({ color: 0x14b4d4, toneMapped: false, transparent: true, opacity: 0.95 });
  arrowMatFin = new THREE.MeshBasicMaterial({ color: 0xd8962a, toneMapped: false, transparent: true, opacity: 0.95 });
  for (let i = 0; i < N_ARROWS; i++) {
    const pv = new THREE.Group(); const m = new THREE.Mesh(ag, arrowMat); pv.add(m); pv.visible = false; root.add(pv);
    arrows.push({ pv, m });
  }
  // ---- the big arrow that floats above the player car and always points to the next gate / turn
  carArrow = new THREE.Group(); carArrow.name = 'car-arrow';
  carArrowMat = new THREE.MeshBasicMaterial({ color: 0x38e4ff, toneMapped: false });
  carArrowMatFin = new THREE.MeshBasicMaterial({ color: 0xffc040, toneMapped: false });
  carArrowGlow = new THREE.MeshBasicMaterial({ color: 0x0d8fb0, toneMapped: false, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  const mainM = new THREE.Mesh(ag, carArrowMat); mainM.scale.setScalar(1.65); carArrow.add(mainM);
  const halo = new THREE.Mesh(ag, carArrowGlow); halo.scale.set(1.95, 0.2, 1.95); halo.position.y = -0.2; carArrow.add(halo);
  // dark outline backing so the arrow reads against bright signs and wet roads
  const back = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: 0x04101c, toneMapped: false, transparent: true, opacity: 0.55 }));
  back.scale.set(1.86, 0.5, 1.86); back.position.y = -0.1; carArrow.add(back);
  carArrow.visible = false; root.add(carArrow);
  // ---- flowing road chevrons
  const ctex = chevronTexture();
  const cg = new THREE.PlaneGeometry(4.6, 3.4);
  for (let i = 0; i < N_CHEV; i++) {
    const mat = new THREE.MeshBasicMaterial({ map: ctex, color: 0x6fe9ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const pv = new THREE.Group(); const m = new THREE.Mesh(cg, mat); m.rotation.x = Math.PI / 2; pv.add(m); pv.visible = false; root.add(pv);
    chevs.push({ pv, m, mat });
  }
  // ---- next gate light beam + ground ring
  beamMat = new THREE.MeshBasicMaterial({ map: beamTexture(), color: 0x19e3ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  beam = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 3.4, 190, 20, 1, true), beamMat); beam.position.y = 95; beam.visible = false; beam.frustumCulled = false; root.add(beam);
  ringMat = new THREE.MeshBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 10.6, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.visible = false; root.add(ring);
}

const $ = (id) => document.getElementById(id);
export function updateGuide(dt, time, race, player) {
  if (!root) return;
  const r = race;
  const domW = $('wrongway'), domT = $('turnwarn'), domN = $('navdist'), domArrow = $('hud-arrow'), domIcon = $('hud-arrow-icon'), domDist = $('hud-arrow-dist'), domCd = $('turncd');
  if (!r || !r.route || r.state === 'done') {
    for (const a of arrows) a.pv.visible = false;
    for (const c of chevs) c.pv.visible = false;
    beam.visible = ring.visible = carArrow.visible = false;
    if (domW) domW.classList.remove('on'); if (domT) domT.classList.remove('on'); if (domN) domN.textContent = '';
    if (domArrow) domArrow.classList.remove('on'); if (domCd) domCd.classList.remove('on');
    wrongTimer = 0; return;
  }
  const route = r.route, s0 = r.playerS || 0, total = route.total;
  const cp = r.nextCp < r.cps.length ? r.cps[r.nextCp] : r.cps[r.cps.length - 1];
  const toFinish = cp && cp.finish;
  const col = toFinish ? 0xffc24b : 0x19e3ff;

  // ---- aim point: the next gate, or a point a little ahead on the route when the gate is far
  const distGate = cp ? Math.hypot(cp.x - player.x, cp.z - player.z) : 0;
  let aim;
  if (cp && distGate < 26) aim = { x: cp.x, z: cp.z }; else { const p = route.sample(Math.min(total, s0 + 22)); aim = { x: p.x, z: p.z }; }
  const bearing = Math.atan2(aim.x - player.x, aim.z - player.z);

  // ---- big 3D arrow floating above the car
  const py = terrainHeight(player.x, player.z);
  carArrow.visible = true;
  carArrow.position.set(player.x, py + 3.55 + Math.sin(time * 3.4) * 0.14, player.z);
  carArrow.rotation.y = bearing;
  const cs = 0.95 + 0.07 * Math.sin(time * 5.2);
  carArrow.scale.set(cs, 1, cs);
  if (toFinish) { carArrow.children[0].material = carArrowMatFin; carArrowGlow.color.setHex(0x7a5210); } else { carArrow.children[0].material = carArrowMat; carArrowGlow.color.setHex(0x0d8fb0); }

  // ---- wide HUD arrow at the top of the screen
  if (domArrow) {
    domArrow.classList.add('on'); domArrow.classList.toggle('finish', !!toFinish);
    const rel = bearing - player.yaw;
    if (domIcon) domIcon.style.transform = `rotate(${(rel * 180 / Math.PI - 90).toFixed(1)}deg)`;
    if (domDist) domDist.textContent = Math.max(0, Math.round(distGate)) + ' m';
  }

  // ---- 3D hover arrows along the route ahead
  for (let i = 0; i < N_ARROWS; i++) {
    const s = Math.min(total, s0 + 24 + i * 18);
    const p = route.sample(s);
    const a = arrows[i];
    a.pv.visible = true;
    a.pv.position.set(p.x, terrainHeight(p.x, p.z) + 2.75 + Math.sin(time * 4 - i * 0.7) * 0.26, p.z);
    a.pv.rotation.y = Math.atan2(p.dx, p.dz);
    const sc = 0.58 + 0.1 * Math.sin(time * 5 - i * 0.8) + (i === 0 ? 0.12 : 0);
    a.pv.scale.setScalar(sc);
    a.m.material = toFinish ? arrowMatFin : arrowMat;
    a.m.material.opacity = 0.62 + 0.2 * Math.sin(time * 6 - i * 0.8);
  }
  // ---- flowing chevrons on the road
  for (let i = 0; i < N_CHEV; i++) {
    const s = Math.min(total, s0 + 6 + i * 7.5);
    const p = route.sample(s);
    const c = chevs[i];
    c.pv.visible = true;
    c.pv.position.set(p.x, terrainHeight(p.x, p.z) + 0.11, p.z);
    c.pv.rotation.y = Math.atan2(p.dx, p.dz);
    const ph = ((time * 2.6 - i * 0.22) % 1 + 1) % 1;
    c.mat.opacity = 0.18 + 0.82 * Math.pow(ph, 2.2);
    c.mat.color.setHex(col);
    const sc = 0.85 + 0.35 * ph;
    c.pv.scale.set(sc, 1, sc);
  }
  // ---- next gate beam + ring
  if (cp) {
    const gy = terrainHeight(cp.x, cp.z);
    beam.visible = ring.visible = true;
    beam.position.x = cp.x; beam.position.z = cp.z; beam.position.y = gy + 95;
    beamMat.color.setHex(col);
    beamMat.opacity = 0.55 + 0.25 * Math.sin(time * 3.2);
    beam.rotation.y = time * 0.4;
    ring.position.set(cp.x, gy + 0.12, cp.z);
    ringMat.color.setHex(col);
    const rs = 1 + 0.12 * Math.sin(time * 4.2);
    ring.scale.set(rs, rs, rs);
    if (domN) domN.textContent = Math.round(distGate) + ' m';
  }
  // ---- turn warning + countdown before sharp / narrow corners
  let warn = '', best = 1e9, cdTurn = 0, cdSide = '', cdD = 0;
  for (const c of route.corners) {
    const d = c.s - s0;
    if (d < 4 || d > 130 || d > best) continue;
    best = d;
    if (c.ang < 0.25) continue;
    const a = route.sample(c.s - 1.2), b = route.sample(c.s + 1.6);
    const cross = a.dx * b.dz - a.dz * b.dx; // > 0 = left turn in this coordinate system
    warn = `${cross > 0 ? '\u25C0 LEFT' : 'RIGHT \u25B6'}  ${Math.round(d)} m`;
    if (c.ang > 0.62) { cdTurn = c.ang; cdSide = cross > 0 ? 'LEFT' : 'RIGHT'; cdD = d; }
  }
  if (domT) { domT.textContent = warn; domT.classList.toggle('on', !!warn); }
  if (domCd) {
    if (cdTurn > 0) {
      const spd = Math.max(7, Math.hypot(player.vx, player.vz));
      const secs = cdD / spd;
      if (secs < 3.3) {
        const n = Math.max(1, Math.min(3, Math.floor(secs) + 1));
        domCd.innerHTML = `<b>${n}</b> ${cdSide} TURN IN ${Math.round(cdD)} m`;
        domCd.classList.add('on');
      } else domCd.classList.remove('on');
    } else domCd.classList.remove('on');
  }
  // ---- wrong way detection
  const tan = route.sample(s0);
  const along = player.vx * tan.dx + player.vz * tan.dz;
  const spd = Math.hypot(player.vx, player.vz);
  if (along < -1.5 && spd > 3.5 && r.state === 'run') wrongTimer += dt; else wrongTimer = Math.max(0, wrongTimer - dt * 2.5);
  wrongOn = wrongTimer > 0.55;
  if (domW) domW.classList.toggle('on', wrongOn);
}
