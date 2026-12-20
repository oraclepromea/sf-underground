// SF Underground - city blocks: textured facades with lit windows, roof detail, signs, awnings, street lamps, trees.
import * as THREE from './three.js';
import { ROAD_HALF, WALK } from './roads.js';

const LINES = Array.from({ length: 12 }, (_, i) => -605 + 110 * i);
const SW = ROAD_HALF + WALK;
const MA = { x: -385, z: 495 }, MB = { x: 605, z: -605 };
const MKT = { x: MB.x - MA.x, z: MB.z - MA.z }; const ML = Math.hypot(MKT.x, MKT.z); MKT.x /= ML; MKT.z /= ML;

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------------------------------------------------------------- facade textures
const BASE = [
  ['#7a4331', '#643829', '#8a523c'],   // 0 brick
  ['#8a8275', '#6f675c', '#9a9080'],   // 1 stone / concrete
  ['#122236', '#0c1a2b', '#182c4c'],   // 2 glass tower
  ['#343c48', '#272e38', '#3f4956'],   // 3 modern panel
];
const FACADE = new Map();
function facade(kind, variant) {
  const key = kind + ':' + variant;
  if (FACADE.has(key)) return FACADE.get(key);
  const S = 512, col = cnv(S, S), em = cnv(S, S), g = col.getContext('2d'), e = em.getContext('2d');
  const rnd = rng(1000 + kind * 97 + variant * 13);
  const base = BASE[kind][variant % 3];
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  // wall noise and grime
  for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.045)'; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 5, 1 + rnd() * 3); }
  const tower = kind === 2;
  const cols = tower ? 10 : 9, rows = tower ? 22 : 10;
  const cw = S / cols, ch = S / rows;
  const litP = [0.22, 0.22, 0.44, 0.3][kind];
  const frames = [['#2b1a15', '#8f7a5e'], ['#3a3630', '#9c9488'], ['#1a2434', '#2f4a70'], ['#12161c', '#4a5566']][kind];
  // brick courses / panel seams
  if (kind === 0) {
    g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 1;
    for (let y = 0; y < S; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
    for (let y = 0; y < S; y += 12) for (let x = (y / 12 % 2) * 8; x < S; x += 16) g.fillRect(x, y, 1, 6);
  }
  if (kind === 3) {
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
    for (let y = 0; y < S; y += ch * 2) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const px = c * cw, py = r * ch;
    const mx = tower ? cw * 0.06 : cw * 0.17, my = tower ? ch * 0.14 : ch * 0.2;
    const wx = px + mx, wy = py + my, ww = cw - mx * 2, wh = ch - my * 1.7;
    const lit = rnd() < litP;
    // frame
    if (!tower) { g.fillStyle = frames[1]; g.fillRect(wx - 2, wy + wh, ww + 4, 2.2); g.fillRect(wx - 2, wy - 2, ww + 4, 2); }
    // glass
    const gr = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
    if (lit) {
      const warm = rnd() < 0.72;
      const cc = warm ? ['#ffc470', '#ffd590', '#f7a94e', '#ffe2a8'][(rnd() * 4) | 0] : ['#a6d4ff', '#c2e6ff', '#86c2ff'][(rnd() * 3) | 0];
      gr.addColorStop(0, cc); gr.addColorStop(1, warm ? '#c98a3a' : '#6f9bd0');
      g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
      e.fillStyle = cc; e.fillRect(wx, wy, ww, wh);
      // blinds / curtain shading
      const cut = 8 + rnd() * (wh * 0.55);
      e.fillStyle = 'rgba(0,0,0,0.45)'; e.fillRect(wx, wy, ww, cut); g.fillStyle = 'rgba(30,20,10,0.4)'; g.fillRect(wx, wy, ww, cut);
      if (rnd() < 0.35) { e.fillStyle = 'rgba(0,0,0,0.45)'; e.fillRect(wx + ww * (rnd() < 0.5 ? 0 : 0.55), wy, ww * 0.45, wh); }
    } else {
      gr.addColorStop(0, '#101826'); gr.addColorStop(0.55, '#0a101b'); gr.addColorStop(1, '#17212f');
      g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    }
    // mullions
    g.fillStyle = frames[0];
    if (!tower && ww > 22) { g.fillRect(wx + ww / 2 - 1.1, wy, 2.2, wh); }
    if (tower) { g.fillRect(px, wy + wh, cw, ch * 0.16); }
  }
  const map = new THREE.CanvasTexture(col), emi = new THREE.CanvasTexture(em);
  map.colorSpace = THREE.SRGBColorSpace; emi.colorSpace = THREE.SRGBColorSpace;
  const r = { map, emi }; FACADE.set(key, r); return r;
}

// ---------------------------------------------------------------- sign + misc textures
const TEX = {};
function signTexture(text, color) {
  const key = 'sign:' + text + color; if (TEX[key]) return TEX[key];
  const c = cnv(512, 128), g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 86px "Arial Black", Impact, sans-serif';
  g.shadowColor = color; g.shadowBlur = 26; g.fillStyle = color; g.fillText(text, 256, 66, 480);
  g.shadowBlur = 6; g.fillStyle = '#ffffff'; g.globalAlpha = 0.7; g.fillText(text, 256, 66, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; TEX[key] = t; return t;
}
function adTexture(text, sub, c1, c2) {
  const key = 'ad:' + text; if (TEX[key]) return TEX[key];
  const c = cnv(512, 192), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 192); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  g.fillStyle = '#07080e'; g.fillRect(0, 0, 512, 192); g.fillStyle = gr; g.globalAlpha = 0.9; g.fillRect(10, 10, 492, 172); g.globalAlpha = 1;
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(10, 10, 492, 172);
  g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = '900 64px "Arial Black", sans-serif'; g.fillText(text, 256, 86, 470);
  g.font = '700 30px "Arial Black", sans-serif'; g.fillStyle = '#ffe9a8'; g.fillText(sub, 256, 148, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; TEX[key] = t; return t;
}
function awningTexture() {
  if (TEX.awn) return TEX.awn;
  const c = cnv(128, 64), g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f0e6' : '#d8d2c4'; g.fillRect(i * 16, 0, 16, 64); }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 44, 128, 20);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; TEX.awn = t; return t;
}

// ---------------------------------------------------------------- main builder
export function addCity(ctx) {
  const { scene, terrainHeight, addBox } = ctx;
  const root = new THREE.Group(); root.name = 'city'; scene.add(root);
  const rnd = rng(424242);
  const buckets = new Map();
  const buildings = [];
  const nearMarket = (x, z) => {
    const dx = x - MA.x, dz = z - MA.z; const t = dx * MKT.x + dz * MKT.z; if (t < -20 || t > ML + 30) return false;
    return Math.abs(dx * MKT.z - dz * MKT.x) < 22;
  };
  const reserved = ctx.reserved || [];
  const isReserved = (x, z, r) => reserved.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r);

  // ---- blocks
  for (let bi = 0; bi < 11; bi++) for (let bj = 0; bj < 11; bj++) {
    const x0 = LINES[bi] + SW, x1 = LINES[bi + 1] - SW, z0 = LINES[bj] + SW, z1 = LINES[bj + 1] - SW;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (nearMarket(cx, cz)) continue;
    if (isReserved(cx, cz, 34)) continue;
    const downtown = cx > -30 && cz < 120;
    const nx = 2, nz = rnd() < 0.55 ? 2 : 1;
    for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) {
      const lw = (x1 - x0) / nx, ld = (z1 - z0) / nz;
      const lx = x0 + lw * (ix + 0.5), lz = z0 + ld * (iz + 0.5);
      if (rnd() < 0.07) continue;
      const gap = 1.6 + rnd() * 2.2;
      const w = lw - gap * 2 - rnd() * 4, d = ld - gap * 2 - rnd() * 4;
      if (w < 9 || d < 9) continue;
      let h;
      if (downtown) h = 38 + Math.pow(rnd(), 1.7) * 135;
      else h = 9 + rnd() * rnd() * 30 + (rnd() < 0.12 ? 18 : 0);
      let kind;
      if (h > 42) kind = 2; else { const r = rnd(); kind = r < 0.46 ? 0 : r < 0.7 ? 1 : 3; }
      const variant = (rnd() * 3) | 0;
      const b = { x: lx, z: lz, w, d, h, kind, variant, y: terrainHeight(lx, lz) - 1.5 };
      buildings.push(b);
      const key = kind + ':' + variant;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(b);
      addBox(lx, lz, w / 2 + 0.15, d / 2 + 0.15);
    }
  }

  // ---- instanced buildings
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e2128, roughness: 0.92, metalness: 0.1, envMapIntensity: 0.4 });
  const matCache = new Map();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3();
  for (const [key, list] of buckets) {
    const [kind, variant] = key.split(':').map(Number);
    const f = facade(kind, variant);
    let mat = matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.emi, emissive: new THREE.Color(0xffffff), emissiveIntensity: kind === 2 ? 0.82 : 0.62, roughness: kind === 2 ? 0.3 : 0.82, metalness: kind === 2 ? 0.55 : 0.08, envMapIntensity: kind === 2 ? 1.1 : 0.6 });
      matCache.set(key, mat);
    }
    const inst = new THREE.InstancedMesh(boxGeo, [mat, mat, roofMat, roofMat, mat, mat], list.length);
    list.forEach((b, i) => { V.set(b.x, b.y + b.h / 2, b.z); SC.set(b.w, b.h, b.d); M.compose(V, Q, SC); inst.setMatrixAt(i, M); });
    inst.instanceMatrix.needsUpdate = true; root.add(inst);
  }

  // ---- roof details: AC units, water tanks, antennas, red beacons
  const ac = [], tanks = [], masts = [], beacons = [];
  for (const b of buildings) {
    const top = b.y + b.h;
    const n = 1 + ((rnd() * 3) | 0);
    for (let i = 0; i < n; i++) ac.push({ x: b.x + (rnd() - 0.5) * b.w * 0.6, z: b.z + (rnd() - 0.5) * b.d * 0.6, y: top + 0.7, w: 2 + rnd() * 2.2, d: 2 + rnd() * 2.2, h: 1.4 + rnd() });
    if (b.kind === 0 && b.h < 36 && rnd() < 0.3) tanks.push({ x: b.x + (rnd() - 0.5) * b.w * 0.4, z: b.z + (rnd() - 0.5) * b.d * 0.4, y: top, s: 1 + rnd() * 0.5 });
    if (b.h > 46) { const mx = b.x + (rnd() - 0.5) * b.w * 0.4, mz = b.z + (rnd() - 0.5) * b.d * 0.4; const mh = 6 + rnd() * 14; masts.push({ x: mx, y: top + mh / 2, z: mz, h: mh }); beacons.push({ x: mx, y: top + mh + 0.4, z: mz }); }
  }
  const instBoxes = (list, mat, yScale = 1) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(boxGeo, mat, list.length);
    list.forEach((a, i) => { V.set(a.x, a.y, a.z); SC.set(a.w, a.h * yScale, a.d); M.compose(V, Q, SC); m.setMatrixAt(i, M); });
    root.add(m); return m;
  };
  instBoxes(ac, new THREE.MeshStandardMaterial({ color: 0x3a4049, roughness: 0.7, metalness: 0.45 }));
  if (tanks.length) {
    const tm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 12), new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 }), tanks.length);
    const legM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 6), new THREE.MeshStandardMaterial({ color: 0x22252b, metalness: 0.6, roughness: 0.5 }), tanks.length * 4);
    tanks.forEach((t, i) => {
      V.set(t.x, t.y + 1.2 + 1.1 * t.s, t.z); SC.set(t.s * 2.2, 2.2 * t.s, t.s * 2.2); M.compose(V, Q, SC); tm.setMatrixAt(i, M);
      for (let j = 0; j < 4; j++) { V.set(t.x + (j % 2 ? 0.7 : -0.7) * t.s, t.y + 0.65, t.z + (j < 2 ? 0.7 : -0.7) * t.s); SC.set(1, 1.3, 1); M.compose(V, Q, SC); legM.setMatrixAt(i * 4 + j, M); }
    });
    root.add(tm, legM);
  }
  if (masts.length) {
    const mm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 1, 6), new THREE.MeshStandardMaterial({ color: 0x2a2e36, metalness: 0.7, roughness: 0.4 }), masts.length);
    masts.forEach((a, i) => { V.set(a.x, a.y, a.z); SC.set(1, a.h, 1); M.compose(V, Q, SC); mm.setMatrixAt(i, M); });
    root.add(mm);
  }
  if (beacons.length) {
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a2a).multiplyScalar(2.2), toneMapped: false }), beacons.length);
    beacons.forEach((a, i) => { V.set(a.x, a.y, a.z); SC.set(1, 1, 1); M.compose(V, Q, SC); bm.setMatrixAt(i, M); });
    root.add(bm);
  }

  // ---- storefront signs, awnings, billboards
  const signWords = ['NOODLES', 'BAR', 'HOTEL', '24H', 'KARAOKE', 'PIZZA', 'LIQUOR', 'TATTOO', 'JAZZ', 'RAMEN', 'PAWN', 'MOTEL', 'DINER', 'ARCADE', 'CLUB', 'SUSHI', 'DONUTS', 'LAUNDRY', 'DIM SUM', 'RECORDS', 'CAFE', 'GARAGE', 'TEA HOUSE', 'NIGHT OWL'];
  const signCols = ['#19e3ff', '#ff3bd4', '#ffb347', '#7dff5a', '#ff5555', '#c79bff'];
  const awnList = [], awnCols = [0xb8323c, 0x1f7f7a, 0xc98a2b, 0x2c4e9e, 0x6a3fa0];
  const cands = buildings.filter((b) => b.h < 40 && !nearMarket(b.x, b.z));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  shuffle(cands).slice(0, 54).forEach((b, i) => {
    // pick the face nearest a road
    const sides = [
      { nx: 1, nz: 0, d: (LINES[0] - b.x) }, { nx: -1, nz: 0, d: 0 }, { nx: 0, nz: 1 }, { nx: 0, nz: -1 },
    ];
    const distRoad = (sx, sz) => {
      let best = 1e9;
      for (const l of LINES) { if (sx) best = Math.min(best, Math.abs(b.x - l) - b.w / 2); else best = Math.min(best, Math.abs(b.z - l) - b.d / 2); }
      return best;
    };
    const opts = [{ f: 'x+', sx: 1, sz: 0, dist: Math.abs(b.x + b.w / 2 - (LINES.find((l) => l > b.x) ?? 0)) }, { f: 'x-', sx: -1, sz: 0, dist: Math.abs(b.x - b.w / 2 - (LINES.filter((l) => l < b.x).pop() ?? 0)) }, { f: 'z+', sx: 0, sz: 1, dist: Math.abs(b.z + b.d / 2 - (LINES.find((l) => l > b.z) ?? 0)) }, { f: 'z-', sx: 0, sz: -1, dist: Math.abs(b.z - b.d / 2 - (LINES.filter((l) => l < b.z).pop() ?? 0)) }];
    opts.sort((p, q) => p.dist - q.dist);
    const o = opts[0]; if (o.dist > 34) return;
    const word = signWords[i % signWords.length], colr = signCols[(rnd() * signCols.length) | 0];
    const wide = o.sx ? b.d : b.w; const sw = Math.min(wide * 0.72, 12);
    const mat = new THREE.MeshBasicMaterial({ map: signTexture(word, colr), transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }); mat.color.setScalar(2.2);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 4), mat);
    const gy = terrainHeight(b.x, b.z) + 4.6;
    if (o.sx) { sg.position.set(b.x + o.sx * (b.w / 2 + 0.25), gy, b.z); sg.rotation.y = o.sx * Math.PI / 2; }
    else { sg.position.set(b.x, gy, b.z + o.sz * (b.d / 2 + 0.25)); sg.rotation.y = o.sz > 0 ? 0 : Math.PI; }
    root.add(sg);
    if (rnd() < 0.7) {
      const aw = Math.min(wide * 0.6, 9);
      awnList.push({ x: b.x + o.sx * (b.w / 2 + 0.85), y: gy - 1.1, z: b.z + o.sz * (b.d / 2 + 0.85), sx: o.sx, sz: o.sz, w: aw, col: awnCols[(rnd() * awnCols.length) | 0] });
    }
  });
  if (awnList.length) {
    const ag = new THREE.BoxGeometry(1, 0.12, 1);
    const am = new THREE.InstancedMesh(ag, new THREE.MeshStandardMaterial({ map: awningTexture(), roughness: 0.85, metalness: 0.05 }), awnList.length);
    const rot = new THREE.Quaternion();
    awnList.forEach((a, i) => {
      rot.setFromEuler(new THREE.Euler(a.sx ? 0 : 0.42 * a.sz, a.sx ? Math.PI / 2 : 0, a.sx ? -0.42 * a.sx : 0));
      V.set(a.x, a.y, a.z); SC.set(a.sx ? 2.0 : a.w, 1, a.sx ? a.w : 2.0); M.compose(V, rot, SC); am.setMatrixAt(i, M);
      am.setColorAt(i, new THREE.Color(a.col));
    });
    if (am.instanceColor) am.instanceColor.needsUpdate = true;
    root.add(am);
  }
  // rooftop billboards
  const ads = [['SF UNDERGROUND', 'NIGHT RACING', '#0a3d8a', '#19e3ff'], ['NITRO COLA', 'ICE COLD SPEED', '#a00a2c', '#ff3bd4'], ['BAY RADIO', '94.9 FM', '#123a2a', '#7dff5a'], ['TURBO TEA', 'DRINK FAST', '#5a2a00', '#ffb347']];
  shuffle(buildings.filter((b) => b.h > 22 && b.h < 70 && !nearMarket(b.x, b.z))).slice(0, 7).forEach((b, i) => {
    const [t, s, c1, c2] = ads[i % ads.length]; const top = b.y + b.h;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.2), new THREE.MeshBasicMaterial({ map: adTexture(t, s, c1, c2), toneMapped: false, side: THREE.DoubleSide, color: new THREE.Color(1.5, 1.5, 1.5) }));
    p.position.set(b.x, top + 4.4, b.z); p.rotation.y = b.x > 0 ? -Math.PI / 2 + 0.35 : Math.PI / 2 - 0.35;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.6, 14.4), new THREE.MeshStandardMaterial({ color: 0x14171d, metalness: 0.6, roughness: 0.5 }));
    frame.position.copy(p.position); frame.rotation.copy(p.rotation); frame.translateZ(-0.2);
    const legGeo = new THREE.BoxGeometry(0.25, 2.2, 0.25);
    for (const sz of [-1, 1]) { const lg = new THREE.Mesh(legGeo, frame.material); lg.position.set(b.x, top + 1.1, b.z + sz * 4.5); root.add(lg); }
    root.add(p, frame);
  });

  // ---- street lamps
  const poles = [], arms = [], heads = [];
  for (const l of LINES) {
    for (let m = -594; m <= 594; m += 44) {
      for (const side of [-1, 1]) {
        if (((m + 594) / 44) % 2 === (side > 0 ? 0 : 1)) continue;
        // vertical road
        const px = l + side * (ROAD_HALF + 1.1), pz = m + 22;
        poles.push({ x: px, z: pz, y: terrainHeight(px, pz) + 3.4, h: 6.8 });
        arms.push({ x: px - side * 0.9, z: pz, y: terrainHeight(px, pz) + 6.7, rx: 0 });
        heads.push({ x: px - side * 1.75, z: pz, y: terrainHeight(px, pz) + 6.55 });
        // horizontal road
        const qx = m + 22, qz = l + side * (ROAD_HALF + 1.1);
        poles.push({ x: qx, z: qz, y: terrainHeight(qx, qz) + 3.4, h: 6.8, rot: 1 });
        arms.push({ x: qx, z: qz - side * 0.9, y: terrainHeight(qx, qz) + 6.7, rx: 1 });
        heads.push({ x: qx, z: qz - side * 1.75, y: terrainHeight(qx, qz) + 6.55 });
      }
    }
  }
  const poleM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.13, 1, 8), new THREE.MeshStandardMaterial({ color: 0x23272f, metalness: 0.7, roughness: 0.45 }), poles.length);
  poles.forEach((p, i) => { V.set(p.x, p.y, p.z); SC.set(1, p.h, 1); M.compose(V, Q, SC); poleM.setMatrixAt(i, M); });
  const armM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), poleM.material, arms.length);
  const qr = new THREE.Quaternion();
  arms.forEach((a, i) => { V.set(a.x, a.y, a.z); SC.set(a.rx ? 0.08 : 1.9, 0.09, a.rx ? 1.9 : 0.08); M.compose(V, Q, SC); armM.setMatrixAt(i, M); });
  const headM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.13, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdca0).multiplyScalar(2.4), toneMapped: false }), heads.length);
  heads.forEach((h, i) => { V.set(h.x, h.y, h.z); SC.set(1, 1, 1); M.compose(V, Q, SC); headM.setMatrixAt(i, M); });
  root.add(poleM, armM, headM);

  // ---- street trees
  const trees = [];
  for (let bi = 0; bi < 11; bi++) for (let bj = 0; bj < 11; bj++) {
    if (rnd() < 0.55) continue;
    const l = LINES[bi] + SW * (rnd() < 0.5 ? 0.45 : 1.55), z = LINES[bj] + 14 + rnd() * 82;
    if (Math.hypot(l - MA.x - MKT.x * ((l - MA.x) * MKT.x + (z - MA.z) * MKT.z), z - MA.z - MKT.z * ((l - MA.x) * MKT.x + (z - MA.z) * MKT.z)) < 18) continue;
    const x = l < LINES[bi] + SW ? LINES[bi] + SW - 2.2 : LINES[bi] + SW + 2.2;
    trees.push({ x, z, s: 0.8 + rnd() * 0.5 });
  }
  if (trees.length) {
    const tm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x2c2118, roughness: 0.95 }), trees.length);
    const fm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.55, 1), new THREE.MeshStandardMaterial({ color: 0x16301f, roughness: 0.9, metalness: 0.05, flatShading: true }), trees.length);
    trees.forEach((t, i) => {
      const y = terrainHeight(t.x, t.z);
      V.set(t.x, y + 1.3 * t.s, t.z); SC.set(t.s, t.s, t.s); M.compose(V, Q, SC); tm.setMatrixAt(i, M);
      V.set(t.x, y + (2.6 + 1.1) * t.s, t.z); SC.set(t.s * (1 + rnd() * 0.25), t.s * (1 + rnd() * 0.3), t.s * (1 + rnd() * 0.25)); M.compose(V, Q, SC); fm.setMatrixAt(i, M);
    });
    root.add(tm, fm);
  }
  return { root, buildings };
}
