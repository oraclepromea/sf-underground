import * as THREE from './three.js';
import { PAINTS, FINISHES, NEON_COLORS } from './data.js';

// Style table: L length, W width, wb wheelbase, wr wheel radius, tw tire width, roof height, belt = window line height (metres).
const STYLES = {
  hatch:    { L: 4.05, W: 1.82, wb: 2.50, wr: 0.34, tw: 0.24, roof: 1.46, belt: 0.92 },
  coupe:    { L: 4.45, W: 1.88, wb: 2.62, wr: 0.35, tw: 0.25, roof: 1.30, belt: 0.88 },
  fastback: { L: 4.82, W: 1.92, wb: 2.82, wr: 0.36, tw: 0.26, roof: 1.32, belt: 0.90 },
  sedan:    { L: 4.72, W: 1.90, wb: 2.80, wr: 0.36, tw: 0.25, roof: 1.44, belt: 0.95 },
  muscle:   { L: 4.86, W: 1.98, wb: 2.86, wr: 0.37, tw: 0.28, roof: 1.33, belt: 0.93 },
  super:    { L: 4.66, W: 2.00, wb: 2.76, wr: 0.35, tw: 0.30, roof: 1.14, belt: 0.86 },
  suv:      { L: 5.38, W: 2.06, wb: 3.38, wr: 0.44, tw: 0.31, roof: 1.86, belt: 1.22 },
};

function shapeOf(pts) { const sh = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? sh.lineTo(-z, y) : sh.moveTo(-z, y))); sh.closePath(); return sh; }
function extrude(pts, W, bevel, taper, hl) {
  const geo = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: Math.max(0.05, W - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, steps: 1, curveSegments: 4 });
  geo.translate(0, 0, -(W / 2 - bevel)); geo.rotateY(Math.PI / 2);
  if (taper) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i), a = Math.min(1, Math.abs(z) / hl);
      const f = 1 - taper * (z > 0 ? Math.pow(a, 2.4) : 0.4 * Math.pow(a, 2.4));
      pos.setX(i, pos.getX(i) * f);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

// ---- body profiles per style (z forward, y up)
function profile(style) {
  const s = STYLES[style], hl = s.L / 2, b = s.belt;
  let nose = style === 'super' ? 0.46 : style === 'muscle' ? 0.74 : 0.60;
  let hood = style === 'muscle' ? b - 0.05 : style === 'super' ? b - 0.14 : b - 0.12;
  const deck = style === 'hatch' ? b + 0.10 : style === 'super' ? b + 0.03 : b + 0.05;
  const lower = style === 'suv' ? [
    [-hl, 0.42], [-hl, s.belt - 0.02], [-hl + 0.12, s.belt + 0.02], [-hl * 0.3, s.belt + 0.03], [hl * 0.3, s.belt], [hl * 0.62, s.belt - 0.03], [hl - 0.22, s.belt - 0.06], [hl, s.belt - 0.16], [hl, 0.4],
    [hl - 0.18, 0.30], [hl - 0.78, 0.26], [-hl + 0.78, 0.26], [-hl + 0.18, 0.30],
  ] : [
    [-hl, 0.33], [-hl, deck - 0.14], [-hl + 0.09, deck], [-hl + 0.7, deck + 0.015], [-hl * 0.2, b + 0.025], [hl * 0.22, b], [hl * 0.52, b - 0.045], [hl - 0.5, hood + 0.035], [hl - 0.14, hood - 0.01], [hl, nose], [hl, 0.3],
    [hl - 0.16, 0.225], [hl - 0.72, 0.195], [-hl + 0.72, 0.195], [-hl + 0.16, 0.225],
  ];
  let cabin;
  if (style === 'hatch') cabin = [[-hl + 0.08, b - 0.02], [-hl + 0.24, s.roof - 0.08], [-hl + 0.62, s.roof], [0.28, s.roof], [0.98, b - 0.02]];
  else if (style === 'coupe') cabin = [[-hl + 0.92, b - 0.02], [-hl + 0.68, s.roof - 0.06], [-hl + 0.2, s.roof], [0.22, s.roof - 0.01], [1.06, b - 0.02]];
  else if (style === 'fastback') cabin = [[-hl + 0.28, b - 0.02], [-hl + 0.5, s.roof - 0.11], [-hl + 0.95, s.roof], [0.25, s.roof - 0.02], [1.12, b - 0.02]];
  else if (style === 'sedan') cabin = [[-hl + 0.82, b - 0.02], [-hl + 0.62, s.roof - 0.05], [-hl + 0.26, s.roof], [0.28, s.roof], [1.04, b - 0.02]];
  else if (style === 'muscle') cabin = [[-hl + 0.74, b - 0.02], [-hl + 0.52, s.roof - 0.06], [-hl + 0.1, s.roof], [0.02, s.roof - 0.01], [0.92, b - 0.02]];
  else if (style === 'suv') cabin = [[-hl + 0.42, b - 0.01], [-hl + 0.52, s.roof - 0.06], [-hl + 0.82, s.roof], [0.42, s.roof], [0.72, s.roof - 0.04], [1.32, b - 0.02]];
  else cabin = [[-hl + 0.52, b - 0.02], [-hl + 0.2, s.roof - 0.03], [-hl + 0.55, s.roof - 0.005], [0.0, s.roof], [0.34, s.roof - 0.04], [1.08, b - 0.02]];
  if (style === 'super') cabin.splice(2, 1);
  if (style === 'suv') { nose = 0.74; hood = b - 0.06; }
  const roof = [[cabin[1][0] + 0.1, cabin[1][1] + 0.012], [cabin[2][0], cabin[2][1] + 0.035], [cabin[3][0], cabin[3][1] + 0.035], [cabin[4][0] - 0.1, cabin[4][1] + 0.008], [cabin[4][0] - 0.14, cabin[4][1] - 0.04], [cabin[1][0] + 0.16, cabin[1][1] - 0.04]];
  return { lower, cabin, roof, nose, hood, deck, rear: cabin[0][0], wsBase: cabin[cabin.length - 1][0] };
}

// ---- rim face texture (spokes, brake disc, caliper)
const rimCache = new Map();
function rimTexture(rimId) {
  if (rimCache.has(rimId)) return rimCache.get(rimId);
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const cx = 128, cy = 128;
  g.fillStyle = '#0b0c0f'; g.beginPath(); g.arc(cx, cy, 128, 0, 7); g.fill();
  // brake disc
  let gr = g.createRadialGradient(cx, cy, 20, cx, cy, 92); gr.addColorStop(0, '#9aa2ad'); gr.addColorStop(0.75, '#6c7480'); gr.addColorStop(1, '#3c424c');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 90, 0, 7); g.fill();
  // caliper
  g.strokeStyle = ['#c8202c', '#e8b21c', '#d92b3a', '#b6ff1a'][rimId] || '#c8202c'; g.lineWidth = 22; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, 66, Math.PI * 0.72, Math.PI * 1.12); g.stroke();
  const rimCols = [['#c9d0da', '#8d95a2'], ['#6b7380', '#2f343d'], ['#eef2f7', '#9aa3b0'], ['#2a2d33', '#c6ccd6']][rimId] || ['#c9d0da', '#8d95a2'];
  // barrel lip
  g.strokeStyle = rimCols[0]; g.lineWidth = 24; g.beginPath(); g.arc(cx, cy, 110, 0, 7); g.stroke();
  g.strokeStyle = rimCols[1]; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 121, 0, 7); g.stroke();
  // spokes
  const n = [6, 5, 5, 10][rimId] || 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    g.save(); g.translate(cx, cy); g.rotate(a);
    g.fillStyle = rimCols[0]; g.beginPath();
    if (rimId === 3) { g.moveTo(-7, -22); g.lineTo(7, -22); g.lineTo(4, -104); g.lineTo(-4, -104); }
    else { g.moveTo(-13, -24); g.lineTo(13, -24); g.lineTo(9, -100); g.lineTo(-9, -100); }
    g.closePath(); g.fill();
    g.fillStyle = rimCols[1]; g.fillRect(-2.5, -100, 5, 74);
    g.restore();
  }
  g.fillStyle = rimCols[0]; g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill();
  g.fillStyle = '#101216'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  rimCache.set(rimId, t); return t;
}

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c); return glowTex;
}

function buildWheels(g, s, W, BW, mods, mats, geos, paint) {
  const rimR = s.wr * (mods.rims === 2 ? 0.64 : 0.7), tw = s.tw;
  const tireGeo = geos[geos.push(new THREE.CylinderGeometry(s.wr, s.wr, tw, 28, 1)) - 1];
  const tireMat = mats[mats.push(new THREE.MeshStandardMaterial({ color: 0x0c0d10, metalness: 0.05, roughness: 0.86 })) - 1];
  const rimMat = mats[mats.push(new THREE.MeshStandardMaterial({ map: rimTexture(mods.rims | 0), metalness: 0.82, roughness: 0.26, envMapIntensity: 1.5 })) - 1];
  const barrelMat = mats[mats.push(new THREE.MeshStandardMaterial({ color: 0x30343c, metalness: 0.9, roughness: 0.3 })) - 1];
  const faceGeo = geos[geos.push(new THREE.CircleGeometry(rimR, 30)) - 1];
  const barrelGeo = geos[geos.push(new THREE.CylinderGeometry(rimR, rimR, tw * 0.96, 20, 1, true)) - 1];
  const spins = [], steers = [];
  const xw = W / 2 - tw / 2 + 0.03, zw = s.wb / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * xw, s.wr, sz * zw); g.add(pivot);
    const spin = new THREE.Group(); pivot.add(spin);
    const tire = new THREE.Mesh(tireGeo, tireMat); tire.rotation.z = Math.PI / 2; spin.add(tire);
    const barrel = new THREE.Mesh(barrelGeo, barrelMat); barrel.rotation.z = Math.PI / 2; spin.add(barrel);
    for (const f of [-1, 1]) {
      const face = new THREE.Mesh(faceGeo, rimMat);
      face.position.x = f * (tw / 2 + 0.006); face.rotation.y = f * Math.PI / 2;
      if (mods.rims === 2) face.position.x = f * (tw / 2 - 0.035);
      spin.add(face);
    }
    // fender arch flare
    const arch = new THREE.Mesh(geos[geos.push(new THREE.TorusGeometry(s.wr + 0.12, 0.095, 9, 24, Math.PI)) - 1], paint);
    arch.rotation.y = Math.PI / 2; arch.position.set(sx * (BW / 2 + 0.04), s.wr + 0.02, sz * zw); g.add(arch);
    spins.push(spin); if (sz > 0) steers.push(pivot);
  }
  return { spin: spins, steer: steers };
}

export function buildCar(carDef, mods) {
  const s = STYLES[carDef.style] || STYLES.coupe, P = profile(carDef.style || 'coupe'), hl = s.L / 2;
  const W = s.W * (mods.kit >= 2 ? 1.07 : mods.kit >= 1 ? 1.03 : 1);
  const BW = W - 0.3; // body shell is narrower than the track, so the wheels and arches show
  const g = new THREE.Group(), mats = [], geos = [];
  const paintHex = (PAINTS.find((p) => p.id === mods.paint) || PAINTS[1]).hex;
  const fin = FINISHES[mods.finish | 0] || FINISHES[0];
  const paint = mats[mats.push(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(paintHex), metalness: fin.metal, roughness: fin.rough, clearcoat: fin.clear, clearcoatRoughness: 0.08, envMapIntensity: 0.9 })) - 1];
  const dark = mats[mats.push(new THREE.MeshStandardMaterial({ color: 0x0b0d11, metalness: 0.4, roughness: 0.5, envMapIntensity: 0.9 })) - 1];
  const carbon = mats[mats.push(new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.65, roughness: 0.3, envMapIntensity: 1.2 })) - 1];
  const chrome = mats[mats.push(new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 1.0, roughness: 0.1, envMapIntensity: 1.9 })) - 1];
  const glass = mats[mats.push(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0x050a14), metalness: 0.5, roughness: 0.04, transparent: true, opacity: [0.5, 0.66, 0.82, 0.92][mods.tint | 0] ?? 0.66, envMapIntensity: 1.0, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide })) - 1];
  const tailMat = mats[mats.push(new THREE.MeshStandardMaterial({ color: 0x2a0004, emissive: new THREE.Color(0xff1222), emissiveIntensity: 0.55, roughness: 0.25 })) - 1];
  const headMat = mats[mats.push(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xdaf0ff), emissiveIntensity: 1.5, roughness: 0.15 })) - 1];
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // shell
  add(extrude(P.lower, BW, 0.1, 0.1, hl), paint, 0, 0, 0);
  add(extrude(P.cabin, BW * 0.86, 0.06, 0.06, hl), glass, 0, 0, 0);
  add(extrude(P.roof, BW * 0.68, 0.055, 0.05, hl), paint, 0, 0.012, 0);

  // chassis trim
  add(box(BW * 1.02, 0.05, 0.36), carbon, 0, 0.185, hl - 0.08 + (mods.kit ? 0.06 : 0));
  add(box(BW * 0.94, 0.07, 0.3), dark, 0, 0.195, -hl + 0.08);
  for (const sx of [-1, 1]) add(box(0.075, 0.085, s.wb * 0.92), carbon, sx * (BW / 2 - 0.01), 0.225, 0);

  // face
  const ny = P.nose;
  add(box(BW * 0.52, 0.15, 0.06), dark, 0, ny - 0.045, hl - 0.015);
  add(box(BW * 0.56, 0.022, 0.03), chrome, 0, ny + 0.055, hl - 0.006);
  for (const sx of [-1, 1]) {
    add(box(0.3, 0.07, 0.06), headMat, sx * (BW / 2 - 0.24), ny + 0.13, hl - 0.06, 0, -sx * 0.24);
    add(box(0.32, 0.012, 0.065), headMat, sx * (BW / 2 - 0.24), ny + 0.08, hl - 0.045, 0, -sx * 0.24);
    add(box(0.16, 0.075, 0.11), paint, sx * (BW / 2 + 0.1), s.belt + 0.05, P.wsBase - 0.2);
  }
  // rear lamps
  add(box(BW * 0.84, 0.06, 0.05), tailMat, 0, P.deck - 0.17, -hl + 0.035);
  for (const sx of [-1, 1]) add(box(0.2, 0.11, 0.055), tailMat, sx * (BW / 2 - 0.16), P.deck - 0.15, -hl + 0.05);
  add(box(0.46, 0.09, 0.03), chrome, 0, 0.42, -hl + 0.1);

  // panel details: door seams, handles, mirrors, grille, plates, badges, fuel flap, roof fin
  const seam = mats[mats.push(new THREE.MeshStandardMaterial({ color: 0x05060a, metalness: 0.2, roughness: 0.7 })) - 1];
  const isEV = carDef.eng === 'ev';
  for (const sx of [-1, 1]) {
    // door shut lines (thin dark inset strips on the body side)
    for (const dz of [P.wsBase - 0.05, -0.25, -hl + 0.95]) {
      if (dz > hl - 0.3 || dz < -hl + 0.35) continue;
      add(box(0.022, (P.hood + s.belt) * 0.36, 0.03), seam, sx * (BW / 2 + 0.002), (s.belt + 0.36) * 0.5 + 0.04, dz);
    }
    // door handles
    add(box(0.045, 0.035, 0.2), chrome, sx * (BW / 2 + 0.03), s.belt - 0.2, -0.1);
    add(box(0.045, 0.035, 0.2), chrome, sx * (BW / 2 + 0.03), s.belt - 0.2, -hl + 1.15);
    // door mirror: stalk + rounded housing
    add(box(0.12, 0.035, 0.05), dark, sx * (BW / 2 + 0.06), s.belt + 0.03, P.wsBase - 0.34);
    const mh = add(new THREE.SphereGeometry(0.085, 12, 8), paint, sx * (BW / 2 + 0.15), s.belt + 0.07, P.wsBase - 0.36); mh.scale.set(1.25, 0.72, 0.8);
    // side skirt blades
    add(box(0.06, 0.07, s.wb * 0.78), carbon, sx * (BW / 2 + 0.02), 0.21, 0);
  }
  if (isEV) {
    // light bars: one slim strip across the nose and the tail
    add(box(BW * 0.86, 0.035, 0.05), headMat, 0, ny + 0.1, hl - 0.01);
    add(box(BW * 0.88, 0.035, 0.05), tailMat, 0, P.deck - 0.16, -hl + 0.02);
  } else {
    // grille: dark mesh with a chrome surround
    add(box(BW * 0.44, 0.2, 0.05), seam, 0, ny - 0.03, hl - 0.012);
    add(box(BW * 0.48, 0.02, 0.04), chrome, 0, ny + 0.085, hl - 0.008);
    add(box(BW * 0.48, 0.02, 0.04), chrome, 0, ny - 0.14, hl - 0.008);
  }
  // number plates front and rear
  add(box(0.36, 0.11, 0.02), mats[mats.push(new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.5, metalness: 0.1 })) - 1], 0, 0.36, -hl - 0.005);
  add(box(0.32, 0.09, 0.02), mats[mats.push(new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.5, metalness: 0.1 })) - 1], 0, ny - 0.15, hl + 0.005);
  // badges
  add(box(0.09, 0.045, 0.02), chrome, 0, P.deck - 0.29, -hl + 0.012);
  // rear diffuser
  add(box(BW * 0.78, 0.09, 0.14), carbon, 0, 0.24, -hl + 0.02);
  // shark fin antenna
  if (carDef.style !== 'suv') { const fin = add(new THREE.ConeGeometry(0.035, 0.14, 6), dark, 0, s.roof + 0.06, -hl * 0.35); fin.scale.set(0.7, 1, 2.4); }

  // hood scoop for turbo cars
  if (mods.turbo >= 1) add(box(0.44, 0.07, 0.56), dark, 0, P.hood + 0.035, hl * 0.56, 0.05);

  // spoilers
  const sp = mods.spoiler | 0;
  if (sp === 1) {
    add(box(W * 0.82, 0.05, 0.24), paint, 0, P.deck + 0.045, -hl + 0.26, -0.3);
  } else if (sp === 2) {
    for (const sx of [-1, 1]) add(box(0.055, 0.17, 0.11), carbon, sx * W * 0.31, P.deck + 0.085, -hl + 0.2);
    add(box(W * 0.9, 0.045, 0.27), paint, 0, P.deck + 0.18, -hl + 0.19, 0.12);
    for (const sx of [-1, 1]) add(box(0.035, 0.1, 0.29), carbon, sx * W * 0.45, P.deck + 0.18, -hl + 0.19, 0.12);
  } else if (sp === 3) {
    for (const sx of [-1, 1]) add(box(0.05, 0.32, 0.12), carbon, sx * W * 0.32, P.deck + 0.15, -hl + 0.22);
    add(box(W * 1.0, 0.05, 0.32), carbon, 0, P.deck + 0.33, -hl + 0.2, 0.16);
    for (const sx of [-1, 1]) add(box(0.035, 0.17, 0.36), carbon, sx * W * 0.5, P.deck + 0.335, -hl + 0.2, 0.16);
  }

  // exhaust tips + boost flames
  const tips = mods.turbo >= 2 || mods.exhaust >= 2 ? [-0.46, 0.46] : [-0.44, 0.44];
  const two = !isEV && (mods.turbo >= 1 || mods.exhaust >= 1);
  const exhMat = mods.exhaust >= 2 ? mats[mats.push(new THREE.MeshStandardMaterial({ color: 0x6c7cff, metalness: 1, roughness: 0.18, envMapIntensity: 1.8 })) - 1] : chrome;
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8f2a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const flameCore = new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const flames = [];
  for (const x of (isEV ? [] : (two ? tips : [tips[0]]))) {
    const tip = add(new THREE.CylinderGeometry(0.065, 0.075, 0.2, 12), exhMat, x, 0.265, -hl + 0.02, Math.PI / 2);
    tip.scale.set(mods.exhaust >= 1 ? 1.15 : 1, 1, mods.exhaust >= 1 ? 1.15 : 1);
    const fg = new THREE.Group(); fg.position.set(x, 0.265, -hl - 0.07); fg.visible = false;
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.75, 8), flameMat); fl.rotation.x = -Math.PI / 2; fl.position.z = -0.37; fg.add(fl);
    const fc = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 8), flameCore); fc.rotation.x = -Math.PI / 2; fc.position.z = -0.2; fg.add(fc);
    fg.userData.size = 0.8 + (mods.turbo | 0) * 0.18 + (mods.exhaust | 0) * 0.12;
    g.add(fg); flames.push(fg);
  }

  if (carDef.style === 'suv') {
    for (const sx of [-1, 1]) add(box(0.04, 0.04, 2.3), dark, sx * (BW * 0.3), s.roof + 0.07, -hl * 0.28);
    for (const dz of [-1.2, -0.2, 0.8]) add(box(BW * 0.66, 0.035, 0.04), dark, 0, s.roof + 0.06, dz - hl * 0.28);
  }

  // neon underglow
  let neonLight = null;
  if (mods.neon) {
    const nhex = String(mods.neon).startsWith('#') ? mods.neon : ((NEON_COLORS.find((n) => n.id === mods.neon) || NEON_COLORS[0]).hex);
    const col = new THREE.Color(nhex);
    const nb = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
    for (const sx of [-1, 1]) add(box(0.05, 0.04, s.L * 0.7), nb, sx * (W / 2 - 0.24), 0.215, 0);
    for (const sz of [-1, 1]) add(box(W * 0.66, 0.04, 0.05), nb, 0, 0.215, sz * (hl - 0.34));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.5, s.L * 1.35), new THREE.MeshBasicMaterial({ map: glowTexture(), color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; g.add(glow);
    neonLight = new THREE.PointLight(col, 7, 7, 2); neonLight.position.set(0, 0.28, 0); g.add(neonLight);
  }

  const wheels = buildWheels(g, s, W, BW, mods, mats, geos, paint);
  g.userData = { mats, geos, shared: false, tailMat, headMat };
  return {
    group: g, wheels, flames, dims: { wheelR: s.wr, L: s.L, W, halfW: W / 2, halfL: hl }, tailMat, headMat, paintMat: paint, neonLight,
    setBrake(on) { tailMat.emissiveIntensity = on ? 1.9 : 0.55; },
    setBoostFx(on) { /* flames are toggled through flames[] by the game loop */ },
  };
}

// ---------------------------------------------------------------- traffic (shared geometry and materials)
const T_COLORS = ['#d8dde4', '#1b1f27', '#2b4a8b', '#7a1d24', '#c7c2b5', '#2f6b4a', '#b7b9c2', '#40342a', '#e8c33a'];
const shared = { geos: {}, mats: {} };
function sGeo(key, make) { return shared.geos[key] || (shared.geos[key] = make()); }
function sMat(key, make) { return shared.mats[key] || (shared.mats[key] = make()); }

export function buildTrafficCar(colorIdx, kind = 0) {
  const style = kind === 1 ? 'hatch' : ['sedan', 'coupe', 'hatch'][colorIdx % 3];
  const s = STYLES[style], P = profile(style), hl = s.L / 2, W = s.W;
  const g = new THREE.Group(); const BW = W - 0.26;
  const bodyMat = sMat('paint' + (colorIdx % T_COLORS.length), () => new THREE.MeshStandardMaterial({ color: new THREE.Color(T_COLORS[colorIdx % T_COLORS.length]), metalness: 0.55, roughness: 0.34, envMapIntensity: 1.2 }));
  const darkMat = sMat('dark', () => new THREE.MeshStandardMaterial({ color: 0x0c0e12, metalness: 0.4, roughness: 0.55 }));
  const glassMat = sMat('glass', () => new THREE.MeshPhysicalMaterial({ color: 0x060b14, metalness: 0.5, roughness: 0.06, transparent: true, opacity: 0.62, envMapIntensity: 2.0, clearcoat: 1 }));
  const tailMat = sMat('tail', () => new THREE.MeshStandardMaterial({ color: 0x2a0004, emissive: new THREE.Color(0xff1222), emissiveIntensity: 0.6 }));
  const headMat = sMat('head', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xfff2d8), emissiveIntensity: 1.5 }));
  const tireMat = sMat('tire', () => new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.9 }));
  const rimMat = sMat('rim', () => new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.3 }));
  const add = (geo, mat, x, y, z, rx = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.rotation.y = ry; g.add(m); return m; };
  add(sGeo(style + 'body', () => extrude(P.lower, BW, 0.1, 0.1, hl)), bodyMat, 0, 0, 0);
  add(sGeo(style + 'cab', () => extrude(P.cabin, BW * 0.86, 0.06, 0.06, hl)), glassMat, 0, 0, 0);
  add(sGeo(style + 'roof', () => extrude(P.roof, BW * 0.68, 0.055, 0.05, hl)), bodyMat, 0, 0.012, 0);
  add(sGeo('bumpF', () => new THREE.BoxGeometry(W * 0.9, 0.14, 0.12)), darkMat, 0, P.nose - 0.06, hl - 0.03);
  add(sGeo('bumpR', () => new THREE.BoxGeometry(W * 0.9, 0.14, 0.12)), darkMat, 0, 0.36, -hl + 0.03);
  for (const sx of [-1, 1]) {
    add(sGeo('hlight', () => new THREE.BoxGeometry(0.32, 0.075, 0.06)), headMat, sx * (W / 2 - 0.34), P.nose + 0.145, hl - 0.04, 0, -sx * 0.2);
    add(sGeo('tlight', () => new THREE.BoxGeometry(0.26, 0.1, 0.06)), tailMat, sx * (W / 2 - 0.24), P.deck - 0.16, -hl + 0.03);

  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(sGeo(style + 'tire', () => { const m = new THREE.CylinderGeometry(s.wr, s.wr, s.tw, 16, 1); m.rotateZ(Math.PI / 2); return m; }), tireMat, sx * (W / 2 - s.tw / 2 + 0.03), s.wr, sz * s.wb / 2);
    add(sGeo('rimdisc', () => { const m = new THREE.CylinderGeometry(s.wr * 0.62, s.wr * 0.62, 0.02, 14); m.rotateZ(Math.PI / 2); return m; }), rimMat, sx * (W / 2 + 0.01), s.wr, sz * s.wb / 2);
  }
  g.userData = { shared: true };
  return g;
}

export function disposeCar(group) {
  if (!group) return;
  const ud = group.userData || {};
  if (ud.shared) return;
  for (const m of ud.mats || []) { if (m.map && m.map !== glowTex) m.map = null; m.dispose(); }
  for (const geo of ud.geos || []) geo.dispose();
  group.traverse((o) => { if (o.isMesh && o.geometry && !(ud.geos || []).includes(o.geometry)) o.geometry.dispose(); });
}

export { STYLES };
