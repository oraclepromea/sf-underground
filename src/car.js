// SF Underground - procedural 3D cars. Every visible mod is built here:
// paint, finish, rims, spoilers, body kits, neon underglow, tint, exhaust, turbo scoop, nitrous flames.
import * as THREE from '../vendor/three-bundle.js';
import { PAINTS, FINISHES, paintOf } from './data.js';

const PROFILES = {
  hatch: { L: 3.95, W: 1.76, wheelR: 0.33, wb: 2.48, belt: 0.9, roof: 1.4, hood: 0.84, rearDeck: 0.98, cabRear: -1.82, cabFront: 0.66, roofRear: -1.56, roofFront: 0.2, nose: 0.72 },
  coupe: { L: 4.35, W: 1.84, wheelR: 0.34, wb: 2.6, belt: 0.88, roof: 1.28, hood: 0.82, rearDeck: 0.88, cabRear: -1.32, cabFront: 0.82, roofRear: -0.96, roofFront: 0.26, nose: 0.72 },
  fastback: { L: 4.65, W: 1.88, wheelR: 0.35, wb: 2.72, belt: 0.87, roof: 1.26, hood: 0.84, rearDeck: 0.9, cabRear: -1.25, cabFront: 0.82, roofRear: -0.88, roofFront: 0.22, nose: 0.74 },
  sedan: { L: 4.82, W: 1.9, wheelR: 0.35, wb: 2.86, belt: 0.93, roof: 1.42, hood: 0.86, rearDeck: 0.96, cabRear: -1.36, cabFront: 0.9, roofRear: -1.04, roofFront: 0.3, nose: 0.76 },
  muscle: { L: 4.95, W: 1.98, wheelR: 0.37, wb: 2.98, belt: 0.93, roof: 1.29, hood: 0.92, rearDeck: 0.97, cabRear: -1.32, cabFront: 0.92, roofRear: -1.0, roofFront: 0.3, nose: 0.86 },
  super: { L: 4.62, W: 2.04, wheelR: 0.36, wb: 2.72, belt: 0.83, roof: 1.08, hood: 0.7, rearDeck: 0.84, cabRear: -0.95, cabFront: 0.92, roofRear: -0.5, roofFront: 0.26, nose: 0.6 },
};

const geoCache = new Map();
function cachedGeo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

// ------------------------------------------------------------------ textures
const texCache = new Map();
function rimTexture(level) {
  const key = 'rim' + level;
  if (texCache.has(key)) return texCache.get(key);
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2;
  g.fillStyle = '#0c0d11'; g.beginPath(); g.arc(cx, cx, 64, 0, 7); g.fill();
  const spokes = [7, 5, 6, 10][level];
  const col = ['#b9c0cc', '#e4e8ee', '#d2d7e0', '#5a616e'][level];
  const lip = ['#8d95a3', '#f4f6fa', '#eef1f6', '#7b8494'][level];
  if (level === 2) { // deep dish: bright polished lip
    g.strokeStyle = lip; g.lineWidth = 10; g.beginPath(); g.arc(cx, cx, 54, 0, 7); g.stroke();
  }
  // brake disc
  g.fillStyle = '#23262e'; g.beginPath(); g.arc(cx, cx, 32, 0, 7); g.fill();
  g.strokeStyle = '#3a3e49'; g.lineWidth = 2;
  for (let r = 12; r < 32; r += 6) { g.beginPath(); g.arc(cx, cx, r, 0, 7); g.stroke(); }
  // spokes
  g.strokeStyle = col; g.lineCap = 'round';
  const inner = level === 2 ? 22 : 14, outer = level === 2 ? 48 : 58;
  g.lineWidth = level === 3 ? 5 : (level === 1 ? 10 : 8);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const w = level === 1 ? 0.11 : 0;
    for (const off of (w ? [-w, w] : [0])) {
      g.beginPath();
      g.moveTo(cx + Math.cos(a + off) * inner, cx + Math.sin(a + off) * inner);
      g.lineTo(cx + Math.cos(a + off * 0.8) * outer, cx + Math.sin(a + off * 0.8) * outer);
      g.stroke();
    }
  }
  // hub
  g.fillStyle = col; g.beginPath(); g.arc(cx, cx, 11, 0, 7); g.fill();
  g.fillStyle = '#15171c'; g.beginPath(); g.arc(cx, cx, 4, 0, 7); g.fill();
  if (level === 3) { g.fillStyle = '#ff2b3a'; g.beginPath(); g.arc(cx, cx, 6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

function glowTexture(hex) {
  const key = 'glow' + hex;
  if (texCache.has(key)) return texCache.get(key);
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const col = new THREE.Color(hex);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  const gr = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  gr.addColorStop(0, `rgba(${rgb},0.95)`);
  gr.addColorStop(0.45, `rgba(${rgb},0.5)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

function makeShadowTexture() {
  if (texCache.has('shadow')) return texCache.get('shadow');
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); texCache.set('shadow', t);
  return t;
}

function extrudeProfile(pts, width, bevel = 0.045) {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 2, steps: 1, curveSegments: 4,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }

// ------------------------------------------------------------------ buildCar
export function buildCar(carDef, mods, opts = {}) {
  const P = PROFILES[carDef.style] || PROFILES.coupe;
  const { L, W } = P;
  const group = new THREE.Group();
  const mats = [];
  const keep = (m) => { mats.push(m); return m; };

  const paint = paintOf(mods);
  const fin = FINISHES.find((f) => f.id === mods.finish) || FINISHES[0];
  const paintMat = keep(new THREE.MeshStandardMaterial({
    color: new THREE.Color(paint.hex), metalness: fin.metal, roughness: fin.rough, envMapIntensity: 1.25,
  }));
  const carbonMat = keep(new THREE.MeshStandardMaterial({ color: 0x15171c, metalness: 0.55, roughness: 0.38, envMapIntensity: 1.0 }));
  const darkMat = keep(new THREE.MeshStandardMaterial({ color: 0x0d0e12, metalness: 0.4, roughness: 0.55 }));
  const tintLevel = mods.tint | 0;
  const glassMat = keep(new THREE.MeshStandardMaterial({
    color: [0x2a4a68, 0x1a344c, 0x0e2033, 0x060d16][tintLevel],
    metalness: 0.78, roughness: 0.07, transparent: true,
    opacity: [0.8, 0.9, 0.95, 0.985][tintLevel], envMapIntensity: 2.0,
  }));
  const headMat = keep(new THREE.MeshBasicMaterial({ color: 0xfff3d0 }));
  const tailMat = keep(new THREE.MeshBasicMaterial({ color: 0xff1c2c }));

  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); return m;
  };

  // ---- lower body
  const bodyPts = [
    [-L / 2 + 0.1, 0.22], [-L / 2, 0.36], [-L / 2 + 0.02, P.rearDeck], [P.cabRear - 0.22, P.belt],
    [P.cabFront + 0.15, P.belt - 0.03], [L / 2 - 0.45, P.hood], [L / 2 - 0.04, P.hood - 0.07],
    [L / 2, 0.4], [L / 2 - 0.12, 0.22],
  ];
  const bodyGeo = cachedGeo('body:' + carDef.style + ':' + (mods.kit === 2 ? 'wide' : 'n'), () => extrudeProfile(bodyPts, W - 0.2, 0.05));
  add(bodyGeo, paintMat, 0, 0, 0);

  // ---- cabin (glass greenhouse) + roof
  const cabPts = [
    [P.cabRear, P.belt], [P.roofRear, P.roof - 0.02], [P.roofFront, P.roof - 0.02], [P.cabFront, P.belt - 0.02],
  ];
  const cabGeo = cachedGeo('cab:' + carDef.style, () => extrudeProfile(cabPts, W * 0.76, 0.035));
  add(cabGeo, glassMat, 0, 0, 0);
  const roofLen = Math.abs(P.roofFront - P.roofRear) + 0.1;
  add(cachedGeo('roof:' + carDef.style, () => box(W * 0.65, 0.06, roofLen)), paintMat, 0, P.roof + 0.012, (P.roofFront + P.roofRear) / 2);
  // A / B / C pillars frame the glass so the roof ties into the body
  {
    const px = W * 0.385;
    const aLen = Math.hypot(P.cabFront - P.roofFront, P.roof - P.belt) + 0.06;
    const aAng = Math.atan2(P.roof - P.belt, P.cabFront - P.roofFront);
    const cLen = Math.hypot(P.roofRear - P.cabRear, P.roof - P.belt) + 0.06;
    const cAng = -Math.atan2(P.roof - P.belt, Math.max(0.12, P.roofRear - P.cabRear));
    const bLen = P.roof - P.belt + 0.04;
    for (const sx of [-1, 1]) {
      const pa = add(cachedGeo('pa:' + carDef.style, () => box(0.075, 0.085, aLen)), paintMat, sx * px, (P.belt + P.roof) / 2, (P.cabFront + P.roofFront) / 2);
      pa.rotation.x = aAng;
      const pc = add(cachedGeo('pc:' + carDef.style, () => box(0.075, 0.1, cLen)), paintMat, sx * px, (P.belt + P.roof) / 2, (P.cabRear + P.roofRear) / 2);
      pc.rotation.x = cAng;
      add(cachedGeo('pb:' + carDef.style, () => box(0.07, bLen, 0.1)), paintMat, sx * px, (P.belt + P.roof) / 2 - 0.01, (P.roofRear + P.roofFront) / 2);
    }
  }
  // mirrors
  for (const sx of [-1, 1]) {
    add(box(0.15, 0.075, 0.11), paintMat, sx * (W / 2 + 0.05), P.belt + 0.06, P.cabFront - 0.18);
  }

  // ---- hood scoop for turbo / muscle style
  const turboLvl = mods.turbo | 0;
  if (turboLvl > 0 || carDef.style === 'muscle' || carDef.style === 'fastback') {
    const big = turboLvl > 1 ? 1.25 : 1;
    const scoop = add(box(0.44 * big, 0.1, 0.62 * big), turboLvl > 0 ? darkMat : paintMat, 0, P.hood + 0.035, L / 2 - 1.32);
    scoop.rotation.x = 0.05;
  }
  // front grille
  add(box(W * 0.5, 0.14, 0.05), darkMat, 0, P.hood - 0.25, L / 2 - 0.008);

  // ---- lights
  for (const sx of [-1, 1]) {
    add(box(0.32, 0.07, 0.06), headMat, sx * (W / 2 - 0.38), P.hood - 0.14, L / 2 - 0.005);
    add(box(0.44, 0.085, 0.06), tailMat, sx * (W / 2 - 0.4), P.rearDeck - 0.16, -L / 2 - 0.005);
  }

  // ---- body kit
  const kit = mods.kit | 0;
  const flare = kit === 2 ? 0.06 : 0;
  if (kit >= 1) {
    add(cachedGeo('splitter:' + carDef.style, () => box(W * 0.98, 0.045, 0.44)), carbonMat, 0, 0.2, L / 2 - 0.12);
    add(cachedGeo('diffuser:' + carDef.style, () => box(W * 0.9, 0.08, 0.36)), carbonMat, 0, 0.23, -L / 2 + 0.14);
    for (const sx of [-1, 1]) {
      add(cachedGeo('skirt:' + carDef.style, () => box(0.07, 0.11, P.wb * 0.98)), carbonMat, sx * (W / 2 - 0.075), 0.25, 0);
    }
  }
  if (kit === 2) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(cachedGeo('flare:' + carDef.style, () => box(0.12, 0.36, 1.12)), paintMat, sx * (W / 2 - 0.03), P.wheelR + 0.1, sz * P.wb / 2);
    }
  }

  // ---- spoilers
  const spoiler = mods.spoiler | 0;
  const rearZ = -L / 2;
  if (spoiler === 1) {
    const lip = add(box(W * 0.8, 0.055, 0.24), paintMat, 0, P.rearDeck + 0.04, rearZ + 0.14);
    lip.rotation.x = 0.24;
  } else if (spoiler >= 2) {
    const tall = spoiler === 2 ? 0.2 : 0.38;
    const wingW = spoiler === 2 ? W * 0.9 : W * 0.96;
    for (const sx of [-1, 1]) {
      add(box(0.055, tall, 0.1), carbonMat, sx * W * 0.3, P.rearDeck + tall / 2, rearZ + 0.24);
      add(box(0.045, tall * 0.65, 0.36), carbonMat, sx * wingW / 2, P.rearDeck + tall + 0.02, rearZ + 0.14);
    }
    const wing = add(box(wingW, 0.055, 0.36), carbonMat, 0, P.rearDeck + tall + 0.03, rearZ + 0.14);
    wing.rotation.x = 0.14;
  }

  // ---- exhaust + nitrous flames
  const ex = mods.exhaust | 0;
  const tipR = 0.052 + ex * 0.012;
  const exMat = keep(new THREE.MeshStandardMaterial({ color: ex === 2 ? 0x8fa7d4 : ex === 1 ? 0x9a9ca3 : 0x44474e, metalness: 1, roughness: 0.25 }));
  const exGeo = cachedGeo('exh:' + tipR.toFixed(3), () => { const g = new THREE.CylinderGeometry(tipR, tipR * 1.08, 0.2, 12, 1, true); g.rotateX(Math.PI / 2); return g; });
  const exXs = ex >= 2 ? [-0.42, 0.42] : [-0.36];
  const flames = [];
  const flameMat = keep(new THREE.MeshBasicMaterial({ color: 0x55b8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  const flameGeo = cachedGeo('flame', () => { const g = new THREE.ConeGeometry(0.075, 0.6, 8, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.3); return g; });
  for (const x of exXs) {
    add(exGeo, exMat, x, 0.29, rearZ - 0.02);
    const f = add(flameGeo, flameMat, x, 0.29, rearZ - 0.1);
    f.visible = false; flames.push(f);
  }
  if ((mods.nitrous | 0) > 0) {
    // nitrous bottle peeking from the trunk / rear window
    const bottle = add(cachedGeo('bottle', () => { const g = new THREE.CylinderGeometry(0.075, 0.075, 0.42, 10); g.rotateZ(Math.PI / 2); return g; }), keep(new THREE.MeshStandardMaterial({ color: 0x2a7bff, metalness: 0.8, roughness: 0.25, emissive: 0x0a2a66, emissiveIntensity: 0.6 })), 0, P.roof - 0.05, P.roofRear + 0.25);
    bottle.visible = true;
  }

  // ---- wheels
  const rimLvl = mods.rims | 0;
  const wheelR = P.wheelR;
  const tireW = carDef.style === 'super' || carDef.style === 'muscle' ? 0.27 : 0.235;
  const tireGeo = cachedGeo('tire:' + wheelR + ':' + tireW, () => { const g = new THREE.CylinderGeometry(wheelR, wheelR, tireW, 20); g.rotateZ(Math.PI / 2); return g; });
  const barrelGeo = cachedGeo('barrel:' + wheelR, () => { const g = new THREE.CylinderGeometry(wheelR * 0.67, wheelR * 0.67, 0.26, 18); g.rotateZ(Math.PI / 2); return g; });
  const faceGeo = cachedGeo('face:' + wheelR, () => new THREE.CircleGeometry(wheelR * 0.67, 20));
  const tireMat = keep(new THREE.MeshStandardMaterial({ color: 0x0a0a0c, metalness: 0.05, roughness: 0.9 }));
  const rimMetal = keep(new THREE.MeshStandardMaterial({ color: [0x9aa1ad, 0xdfe3ea, 0xe8ecf2, 0x4a505c][rimLvl], metalness: 1, roughness: rimLvl === 2 ? 0.12 : 0.3 }));
  const faceMat = keep(new THREE.MeshBasicMaterial({ map: rimTexture(rimLvl), transparent: false }));
  const wheels = { spin: [], steer: [] };
  const wheelX = W / 2 - 0.075 + flare;
  for (const sz of [1, -1]) for (const sx of [-1, 1]) {
    const wg = new THREE.Group();
    wg.position.set(sx * wheelX, wheelR, sz * P.wb / 2);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    const barrel = new THREE.Mesh(barrelGeo, rimMetal);
    const f1 = new THREE.Mesh(faceGeo, faceMat); f1.position.x = sx * (tireW / 2 + 0.012); f1.rotation.y = sx * Math.PI / 2;
    const f2 = new THREE.Mesh(faceGeo, faceMat); f2.position.x = -sx * (tireW / 2 + 0.012); f2.rotation.y = -sx * Math.PI / 2;
    spin.add(tire, barrel, f1, f2);
    wg.add(spin); group.add(wg);
    wheels.spin.push(spin);
    if (sz === 1) wheels.steer.push(wg);
  }

  // ---- neon underglow
  let neonLight = null;
  const neonHex = mods.neon ? (typeof mods.neon === 'string' && mods.neon.startsWith('#') ? mods.neon : null) : null;
  if (neonHex) {
    const neonMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(neonHex) }));
    for (const sx of [-1, 1]) {
      add(cachedGeo('neontube:' + carDef.style, () => box(0.06, 0.06, L * 0.72)), neonMat, sx * (W / 2 - 0.16), 0.16, 0);
    }
    add(cachedGeo('neontubeR:' + carDef.style, () => box(W * 0.7, 0.06, 0.06)), neonMat, 0, 0.16, -L / 2 + 0.45);
    add(cachedGeo('neontubeF:' + carDef.style, () => box(W * 0.7, 0.06, 0.06)), neonMat, 0, 0.16, L / 2 - 0.45);
    const glowMat = keep(new THREE.MeshBasicMaterial({ map: glowTexture(neonHex), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    const glow = add(cachedGeo('neonglow:' + carDef.style, () => { const g = new THREE.PlaneGeometry(W + 2.4, L + 1.8); g.rotateX(-Math.PI / 2); return g; }), glowMat, 0, 0.07, 0);
    glow.renderOrder = 2;
    neonLight = new THREE.PointLight(new THREE.Color(neonHex), 6, 6, 2);
    neonLight.position.set(0, 0.25, 0);
    group.add(neonLight);
  }

  // ---- fake contact shadow
  const shadow = add(cachedGeo('shadow:' + carDef.style, () => { const g = new THREE.PlaneGeometry(W + 1.0, L + 0.8); g.rotateX(-Math.PI / 2); return g; }),
    keep(new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, opacity: 0.8, depthWrite: false })), 0, 0.035, 0);
  shadow.renderOrder = 1;

  group.userData = { mats, P, L, W, wheelR, wb: P.wb, paintHex: paint.hex };
  return {
    group, wheels, flames, flameMat, neonLight,
    dims: { L, W, wheelR, rims: P.wb, wheelbase: P.wb },
    paintMat, glassMat,
  };
}

export function disposeCar(group) {
  if (!group || !group.userData || !group.userData.mats) return;
  for (const m of group.userData.mats) { if (m.neonMap) continue; m.dispose(); }
}

// ------------------------------------------------------------------ traffic cars
let trafficCache = null;
function getTrafficAssets() {
  if (trafficCache) return trafficCache;
  const colors = [0x9aa0ab, 0xd8dbe0, 0x2b3340, 0xb3212c, 0x1f4a8a, 0xd9a51a, 0x3c6b53, 0x5a5f6b, 0xe8e8ea];
  const bodyMats = colors.map((c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.35, envMapIntensity: 1.0 }));
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a121c, metalness: 0.9, roughness: 0.08, transparent: true, opacity: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.8 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff1cf });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  const tireGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 10); tireGeo.rotateZ(Math.PI / 2);
  trafficCache = {
    bodyMats, glassMat, darkMat, headMat, tailMat, tireGeo,
    bodyGeos: [box(1.82, 0.62, 4.3), box(1.9, 0.8, 4.9)], cabGeos: [box(1.6, 0.56, 2.1), box(1.72, 0.66, 2.8)],
    lightGeos: [box(0.34, 0.1, 0.06), box(0.4, 0.1, 0.06)],
  };
  return trafficCache;
}

export function buildTrafficCar(colorIdx = 0, kind = 0) {
  const A = getTrafficAssets();
  const g = new THREE.Group();
  const bodyMat = A.bodyMats[colorIdx % A.bodyMats.length];
  const body = new THREE.Mesh(A.bodyGeos[kind], bodyMat); body.position.y = 0.56; g.add(body);
  const cab = new THREE.Mesh(A.cabGeos[kind], A.glassMat); cab.position.set(0, kind ? 1.24 : 1.12, kind ? -0.25 : -0.18); g.add(cab);
  const zF = kind ? 2.46 : 2.16, zR = kind ? -2.46 : -2.16;
  for (const sx of [-1, 1]) {
    const w1 = new THREE.Mesh(A.tireGeo, A.darkMat); w1.position.set(sx * 0.86, 0.33, 1.38); g.add(w1);
    const w2 = new THREE.Mesh(A.tireGeo, A.darkMat); w2.position.set(sx * 0.86, 0.33, -1.38); g.add(w2);
    const hl = new THREE.Mesh(A.lightGeos[0], A.headMat); hl.position.set(sx * 0.58, 0.62, zF); g.add(hl);
    const tl = new THREE.Mesh(A.lightGeos[0], A.tailMat); tl.position.set(sx * 0.58, 0.66, zR); g.add(tl);
  }
  if (kind === 1) { // taxi roof sign
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xffc533 }));
    sign.position.set(0, 1.66, -0.1); g.add(sign);
  }
  g.userData.kind = kind;
  return g;
}
