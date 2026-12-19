// SF Underground - race guidance: 3D route arrows, flowing road chevrons, next gate light beam, turn and wrong-way warnings.
import * as THREE from './three.js';
import { terrainHeight } from './world.js';

const N_ARROWS = 8, N_CHEV = 12;
let root, arrows = [], chevs = [], beam, beamMat, ring, ringMat, arrowMat, arrowMatFin;
let wrongTimer = 0, wrongOn = false, lastCpKey = '';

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

export function initGuide(world) {
  root = new THREE.Group(); root.name = 'guide'; world.scene.add(root);
  // hover arrow geometry
  const sh = new THREE.Shape();
  sh.moveTo(0, 1.5); sh.lineTo(1.05, 0.15); sh.lineTo(0.48, 0.15); sh.lineTo(0.48, -1.05); sh.lineTo(-0.48, -1.05); sh.lineTo(-0.48, 0.15); sh.lineTo(-1.05, 0.15); sh.closePath();
  const ag = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  ag.rotateX(Math.PI / 2); ag.translate(0, 0.11, 0);
  arrowMat = new THREE.MeshBasicMaterial({ color: 0x2ce6ff, toneMapped: false, transparent: true, opacity: 0.95 });
  arrowMatFin = new THREE.MeshBasicMaterial({ color: 0xffc24b, toneMapped: false, transparent: true, opacity: 0.95 });
  for (let i = 0; i < N_ARROWS; i++) {
    const pv = new THREE.Group(); const m = new THREE.Mesh(ag, arrowMat); pv.add(m); pv.visible = false; root.add(pv);
    arrows.push({ pv, m });
  }
  // flowing road chevrons
  const ctex = chevronTexture();
  const cg = new THREE.PlaneGeometry(4.4, 3.2);
  for (let i = 0; i < N_CHEV; i++) {
    const mat = new THREE.MeshBasicMaterial({ map: ctex, color: 0x6fe9ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const pv = new THREE.Group(); const m = new THREE.Mesh(cg, mat); m.rotation.x = Math.PI / 2; pv.add(m); pv.visible = false; root.add(pv);
    chevs.push({ pv, m, mat });
  }
  // next gate light beam + ground ring
  beamMat = new THREE.MeshBasicMaterial({ map: beamTexture(), color: 0x19e3ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  beam = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 3.2, 170, 20, 1, true), beamMat); beam.position.y = 85; beam.visible = false; beam.frustumCulled = false; root.add(beam);
  ringMat = new THREE.MeshBasicMaterial({ color: 0x19e3ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  ring = new THREE.Mesh(new THREE.RingGeometry(7.5, 9.4, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.visible = false; root.add(ring);
}

export function updateGuide(dt, time, race, player) {
  if (!root) return;
  const r = race;
  const domW = document.getElementById('wrongway'), domT = document.getElementById('turnwarn'), domN = document.getElementById('navdist');
  if (!r || !r.route || r.state === 'done') {
    for (const a of arrows) a.pv.visible = false;
    for (const c of chevs) c.pv.visible = false;
    beam.visible = ring.visible = false;
    if (domW) domW.classList.remove('on'); if (domT) domT.classList.remove('on'); if (domN) domN.textContent = '';
    wrongTimer = 0; return;
  }
  const route = r.route, s0 = r.playerS || 0, total = route.total;
  const cp = r.nextCp < r.cps.length ? r.cps[r.nextCp] : r.cps[r.cps.length - 1];
  const toFinish = cp && cp.finish;
  const col = toFinish ? 0xffc24b : 0x19e3ff;

  // ---- 3D hover arrows along the route ahead
  for (let i = 0; i < N_ARROWS; i++) {
    const s = Math.min(total, s0 + 24 + i * 18);
    const p = route.sample(s);
    const a = arrows[i];
    a.pv.visible = true;
    a.pv.position.set(p.x, terrainHeight(p.x, p.z) + 2.5 + Math.sin(time * 4 - i * 0.7) * 0.32, p.z);
    a.pv.rotation.y = Math.atan2(p.dx, p.dz);
    const sc = 0.78 + 0.16 * Math.sin(time * 5 - i * 0.8) + (i === 0 ? 0.2 : 0);
    a.pv.scale.setScalar(sc);
    a.m.material = toFinish ? arrowMatFin : arrowMat;
    a.m.material.opacity = 0.72 + 0.25 * Math.sin(time * 6 - i * 0.8);
  }
  // ---- flowing chevrons on the road
  for (let i = 0; i < N_CHEV; i++) {
    const s = Math.min(total, s0 + 6 + i * 7.5);
    const p = route.sample(s);
    const c = chevs[i];
    c.pv.visible = true;
    c.pv.position.set(p.x, terrainHeight(p.x, p.z) + 0.09, p.z);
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
    beam.position.x = cp.x; beam.position.z = cp.z; beam.position.y = gy + 85;
    beamMat.color.setHex(col);
    beamMat.opacity = 0.55 + 0.25 * Math.sin(time * 3.2);
    beam.rotation.y = time * 0.4;
    ring.position.set(cp.x, gy + 0.1, cp.z);
    ringMat.color.setHex(col);
    const rs = 1 + 0.12 * Math.sin(time * 4.2);
    ring.scale.set(rs, rs, rs);
    if (domN) domN.textContent = Math.max(0, Math.round(Math.hypot(player.x - cp.x, player.z - cp.z))) + ' m';
  }
  // ---- turn warning before corners
  if (domT) {
    let warn = '', best = 1e9;
    for (const c of route.corners) {
      const d = c.s - s0;
      if (d < 6 || d > 130 || d > best) continue;
      best = d;
      if (c.ang < 0.25) continue;
      const a = route.sample(c.s - 1), b = route.sample(c.s + 1.5);
      const cross = a.dx * b.dz - a.dz * b.dx; // > 0 = left turn in this coordinate system
      warn = `${cross > 0 ? '\u25C0 LEFT' : 'RIGHT \u25B6'}  ${Math.round(d)} m`;
    }
    domT.textContent = warn; domT.classList.toggle('on', !!warn);
  }
  // ---- wrong way detection
  const tan = route.sample(s0);
  const along = player.vx * tan.dx + player.vz * tan.dz;
  const spd = Math.hypot(player.vx, player.vz);
  if (along < -1.5 && spd > 3.5 && r.state === 'run') wrongTimer += dt; else wrongTimer = Math.max(0, wrongTimer - dt * 2.5);
  wrongOn = wrongTimer > 0.55;
  if (domW) domW.classList.toggle('on', wrongOn);
}
