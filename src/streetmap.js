// SF Underground - STREET BY STREET district builder.
// Builds one compact, dense district (~700 m across, 22 real SF streets around the origin) street by street:
// road paint (centre/lane lines, crosswalks, stop lines, parking lines), asphalt patches, manholes, drains,
// flush-dropped curbs, sidewalk score lines and tree wells, street-matched building rows with closed walls,
// storefronts, signs, cornices and bay windows, street trees, poles, connected overhead wires, traffic signals,
// hydrants, meters, bins, parked cars (GLB when present) and walking people.
// Geometry is merged into a handful of vertex-coloured buckets so the whole district costs few draw calls.
import * as THREE from './three.js';
import { buildTrafficCar } from './car.js';
import { getModel, modelSpec } from './carmodels.js';

export const STREET_HALF = 350;

// ---------------------------------------------------------------- street identities (real streets from sfdata)
// style = facade family, h = height range (m), store = shopfronts, brick tones, trees, wires, park = parked car density.
export const STREETS = {
  'Van Ness Avenue': { style: 'deco', h: [20, 44], store: true, tree: 0.8, wire: true, park: 0.6, signs: ['VAN NESS MOTORS', 'CIVIC HARDWARE', 'GRAND BALLROOM', 'AUTO ROW', 'POLK ST CAFE'], accent: '#d9b26a' },
  'Polk Street': { style: 'italianate', h: [11, 18], store: true, tree: 0.95, wire: true, park: 0.9, signs: ['POLK ST DELI', 'NOODLE HOUSE', 'TAVERN', 'BOOKS & NEWS', 'LAUNDROMAT', 'PIZZA SLICE'], accent: '#2fb7a8' },
  'Larkin Street': { style: 'italianate', h: [12, 22], store: true, tree: 0.9, wire: true, park: 0.8, signs: ['LITTLE SAIGON', 'PHO 88', 'BANH MI', 'GOLDEN LOTUS', 'MARKET', 'TEA HOUSE'], accent: '#e0a23a' },
  'Hyde Street': { style: 'brick', h: [12, 20], store: true, tree: 0.88, wire: true, park: 0.7, signs: ['HYDE HOTEL', 'CABLE CAR GRILL', 'CORNER STORE', 'ROOMS', 'DINER'], accent: '#c9563c' },
  'Franklin Street': { style: 'edwardian', h: [14, 26], store: false, tree: 0.95, wire: true, park: 0.7, signs: ['FRANKLIN ARMS', 'APARTMENTS', 'DENTAL', 'STUDIO'], accent: '#8a9bb0' },
  'Post Street': { style: 'deco', h: [18, 38], store: true, tree: 0.85, wire: false, park: 0.6, signs: ['POST THEATRE', 'JEWELERS', 'TAILOR', 'CAFE ROMA', 'CAMERA SHOP', 'GALLERY'], accent: '#e8c95a' },
  'Geary Street': { style: 'deco', h: [16, 30], store: true, tree: 0.96, wire: true, park: 0.8, signs: ['GEARY CINEMA', 'RECORDS', 'DONUTS', 'LIQUOR', 'BARBER', 'CHINA TOWN'], accent: '#ff7a3c' },
  'Geary Boulevard': { style: 'modern', h: [16, 32], store: true, tree: 0.9, wire: false, park: 0.7, signs: ['BULEVARD MARKET', 'PHARMACY', 'CLEANERS', 'SUSHI', 'BANK'], accent: '#4fc3f7' },
  "O'Farrell Street": { style: 'edwardian', h: [14, 28], store: true, tree: 0.9, wire: true, park: 0.8, signs: ['O FARRELL HOTEL', 'THEATRE', 'PAWN SHOP', 'TACOS', 'LOUNGE', 'CAFE'], accent: '#ffae42' },
  'Ellis Street': { style: 'brick', h: [11, 20], store: true, tree: 0.88, wire: true, park: 0.8, signs: ['ELLIS HOTEL', 'JAZZ CLUB', 'BARBER', 'GROCERY', 'MISSION STYLE'], accent: '#d65a5a' },
  'Eddy Street': { style: 'brick', h: [10, 18], store: true, tree: 0.88, wire: true, park: 0.8, signs: ['EDDY LIQUOR', 'THAI FOOD', 'HOSTEL', 'DONUT', 'MARKET', 'CURIOS'], accent: '#b06ad6' },
  'Turk Street': { style: 'brick', h: [11, 22], store: true, tree: 0.9, wire: true, park: 0.8, signs: ['TURK ST MARKET', 'CAFE', 'PHARMACY', 'LAUNDRY', 'SOUL FOOD'], accent: '#f2a65a' },
  'Sutter Street': { style: 'deco', h: [16, 34], store: true, tree: 0.85, wire: false, park: 0.7, signs: ['SUTTER HOTEL', 'GALLERY', 'FLORIST', 'BISTRO', 'BAKERY'], accent: '#7be0c2' },
  'Olive Street': { style: 'stucco', h: [8, 14], store: false, tree: 1.0, wire: true, park: 0.4, signs: ['OLIVE HOUSE', 'STUDIO'], accent: '#a3c96a' },
  'Willow Street': { style: 'stucco', h: [8, 15], store: false, tree: 1.0, wire: true, park: 0.4, signs: ['WILLOW COURT'], accent: '#a3c96a' },
  'Myrtle Street': { style: 'stucco', h: [8, 14], store: false, tree: 0.95, wire: true, park: 0.4, signs: ['MYRTLE ARMS'], accent: '#c9a36a' },
  'Fern Street': { style: 'victorian', h: [9, 16], store: false, tree: 1.0, wire: true, park: 0.4, signs: ['FERN COTTAGE'], accent: '#e6a6c9' },
  'Larch Street': { style: 'victorian', h: [9, 15], store: false, tree: 1.0, wire: true, park: 0.4, signs: ['LARCH ROW'], accent: '#e6a6c9' },
  'Alice B. Toklas Place': { style: 'stucco', h: [8, 12], store: false, tree: 0.95, wire: true, park: 0.2, signs: ['TOKLAS PLACE'], accent: '#c9a36a' },
  'Starr King Way': { style: 'stucco', h: [8, 14], store: false, tree: 0.9, wire: true, park: 0.4, signs: ['STARR KING'], accent: '#c9a36a' },
  'Peter Yorke Way': { style: 'brick', h: [9, 14], store: false, tree: 0.9, wire: true, park: 0.3, signs: ['YORKE HOUSE'], accent: '#c9563c' },
  'Dodge Street': { style: 'stucco', h: [8, 12], store: false, tree: 0.95, wire: true, park: 0.2, signs: ['DODGE PLACE'], accent: '#a3c96a' },
};

// Trees: species mixes per street (so no two streets look alike) and the species parameters.
// Heights in metres, canopy spread in metres, colours are layered leaf tones; blossom adds small flecks.
export const SPECIES = {
  sycamore: { hMin: 5.0, hMax: 6.9, cMin: 0.96, cMax: 1.26, spread: 1.22, yScale: 0.78, trunk: '#6f6656', trunkR: 1.25, trunkFrac: 0.52, blobs: 4, colors: ['#5c7a3e', '#4d6c34', '#6a8846'] },
  linden: { hMin: 4.2, hMax: 5.7, cMin: 0.85, cMax: 1.15, spread: 1.0, yScale: 0.95, trunk: '#4a3b2c', trunkR: 1.0, trunkFrac: 0.48, blobs: 4, colors: ['#3a5e2e', '#456b35', '#325329'] },
  ficus: { hMin: 4.6, hMax: 6.2, cMin: 0.95, cMax: 1.25, spread: 1.1, yScale: 0.88, trunk: '#5a4a3a', trunkR: 1.05, trunkFrac: 0.42, blobs: 4, colors: ['#264d2b', '#2f5a33', '#214425'] },
  ginkgo: { hMin: 4.0, hMax: 5.4, cMin: 0.72, cMax: 0.95, spread: 0.78, yScale: 1.18, trunk: '#5b4d3a', trunkR: 0.9, trunkFrac: 0.55, blobs: 3, colors: ['#6f8a35', '#7d993f', '#63802f'] },
  plum: { hMin: 3.2, hMax: 4.4, cMin: 0.68, cMax: 0.92, spread: 0.8, yScale: 0.84, trunk: '#3a2e28', trunkR: 0.85, trunkFrac: 0.45, blobs: 3, colors: ['#5c3147', '#6a3b52', '#4e2a3e'] },
  pear: { hMin: 4.2, hMax: 5.6, cMin: 0.8, cMax: 1.08, spread: 0.95, yScale: 1.0, trunk: '#4a3f30', trunkR: 1.0, trunkFrac: 0.5, blobs: 3, colors: ['#486a33', '#55783c', '#3f6030'], blossom: '#f4f0e2' },
  olive: { hMin: 3.0, hMax: 4.0, cMin: 0.62, cMax: 0.85, spread: 0.82, yScale: 0.8, trunk: '#5a5142', trunkR: 0.9, trunkFrac: 0.42, blobs: 3, colors: ['#6b7a58', '#7a8864', '#5e6d4e'] },
  jacaranda: { hMin: 4.6, hMax: 6.0, cMin: 0.95, cMax: 1.2, spread: 1.05, yScale: 1.0, trunk: '#4a4034', trunkR: 0.95, trunkFrac: 0.5, blobs: 4, colors: ['#4a6a3a', '#55753f', '#426034'], blossom: '#9b7fe6' },
  maple: { hMin: 4.0, hMax: 5.4, cMin: 0.82, cMax: 1.08, spread: 1.0, yScale: 0.9, trunk: '#3e342c', trunkR: 1.0, trunkFrac: 0.48, blobs: 4, colors: ['#7a4a2a', '#8a5a30', '#6a3f24'] },
  eucalyptus: { hMin: 5.6, hMax: 7.6, cMin: 0.85, cMax: 1.1, spread: 0.88, yScale: 1.25, trunk: '#8a8272', trunkR: 1.3, trunkFrac: 0.62, blobs: 3, colors: ['#63785a', '#72876a', '#566b4e'] },
};
export const DEFAULT_SPECIES = ['linden', 'sycamore', 'pear'];
export const SHRUB_COLS = ['#2f5a2c', '#3a6a34', '#46753b', '#2a4f2a', '#4e7a3c'];
export const FLOWER_COLS = ['#ff5d73', '#ffd45a', '#f08ad8', '#fff3e0', '#8f8cff', '#ff9248', '#e84f8a'];
export const STREET_SPECIES = {
  'Van Ness Avenue': ['sycamore', 'pear', 'ginkgo'],
  'Polk Street': ['ficus', 'linden', 'pear', 'plum'],
  'Larkin Street': ['linden', 'ginkgo', 'pear'],
  'Hyde Street': ['plum', 'linden', 'olive'],
  'Franklin Street': ['sycamore', 'linden', 'maple'],
  'Post Street': ['ginkgo', 'sycamore', 'pear'],
  'Geary Street': ['sycamore', 'pear', 'linden', 'jacaranda'],
  'Geary Boulevard': ['sycamore', 'ginkgo', 'maple'],
  "O'Farrell Street": ['linden', 'olive', 'pear'],
  'Ellis Street': ['plum', 'ficus', 'pear'],
  'Eddy Street': ['ginkgo', 'linden', 'plum'],
  'Turk Street': ['sycamore', 'ficus', 'olive'],
  'Sutter Street': ['ginkgo', 'linden', 'maple'],
  'Olive Street': ['olive', 'plum', 'linden'],
  'Willow Street': ['eucalyptus', 'sycamore', 'pear'],
  'Myrtle Street': ['linden', 'plum', 'ginkgo'],
  'Fern Street': ['eucalyptus', 'maple', 'linden', 'pear'],
  'Larch Street': ['pear', 'ficus', 'plum', 'ginkgo'],
  'Alice B. Toklas Place': ['olive', 'pear', 'plum'],
  'Starr King Way': ['sycamore', 'ginkgo', 'linden'],
  'Peter Yorke Way': ['ficus', 'pear', 'olive'],
  'Dodge Street': ['plum', 'linden', 'ginkgo'],
};

const STYLES = {
  victorian: { bases: ['#e8dcc6', '#d9c7b0', '#c9d6c4', '#e6c8b8', '#cfd8e6'], trim: '#f4efe4', roof: '#3f4448', glass: '#1a2a3c' },
  edwardian: { bases: ['#b98b6a', '#a87a5c', '#c49b7c', '#9c7e66', '#d0b08a'], trim: '#e9dfcc', roof: '#4a4038', glass: '#162536' },
  italianate: { bases: ['#d8b48a', '#c99a74', '#e0c39a', '#b88a66', '#d6c2a0'], trim: '#f2e8d6', roof: '#4b3f36', glass: '#17283a' },
  brick: { bases: ['#8a4a38', '#7a3f30', '#96543e', '#6e3a2c', '#8f5a44'], trim: '#d8cdb8', roof: '#3b3530', glass: '#142030' },
  deco: { bases: ['#c8b89a', '#b8a88c', '#d4c4a4', '#a89880', '#bfb098'], trim: '#efe4cc', roof: '#4a4640', glass: '#1b3048' },
  modern: { bases: ['#8a929c', '#7a828c', '#9aa2ac', '#6a727c', '#a8b0ba'], trim: '#c8d0d8', roof: '#3a3e44', glass: '#132a44' },
  stucco: { bases: ['#d9cfc0', '#c9bfb0', '#e2d8c8', '#bfb4a4', '#d0c4b8'], trim: '#f0eae0', roof: '#5a5046', glass: '#1a2a3a' },
  glass: { bases: ['#2a3e56', '#22344a', '#334a64', '#1c2c40', '#2e4460'], trim: '#8a9ab0', roof: '#2a3038', glass: '#0e1e30' },
};

const rng = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// ---------------------------------------------------------------- colour + geometry bucket helpers
const _col = new THREE.Color();
function C(hex) { _col.set(hex); return [_col.r, _col.g, _col.b]; }

class Bucket {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  // quad: four world-space corners CCW viewed from the front, outward normal n, uvs optional, colour [r,g,b]
  quad(a, b, c, d, n, col, uv) {
    this.tri(a, b, c, n, col, uv ? [uv[0], uv[1], uv[2]] : null);
    this.tri(a, c, d, n, col, uv ? [uv[0], uv[2], uv[3]] : null);
  }
  tri(a, b, c, n, col, uv) {
    for (let i = 0; i < 3; i++) {
      const v = i === 0 ? a : i === 1 ? b : c;
      this.p.push(v[0], v[1], v[2]);
      this.n.push(n[0], n[1], n[2]);
      this.u.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0);
      this.c.push(col[0], col[1], col[2]);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh(mat) { const m = new THREE.Mesh(this.geo(), mat); m.frustumCulled = false; return m; }
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// Local frame: origin at (x,y,z); local +x along (nz,0,-nx), local +z along (nx,0,nz), +y up.
class Local {
  constructor(x, y, z, nx, nz) { this.x = x; this.y = y; this.z = z; this.nx = nx; this.nz = nz; }
  p(lx, ly, lz) { return [this.x + lx * this.nz + lz * this.nx, this.y + ly, this.z - lx * this.nx + lz * this.nz]; }
  vec(lx, ly, lz) { return [lx * this.nz + lz * this.nx, ly, -lx * this.nx + lz * this.nz]; }
  // axis-aligned box in local space, per-face colour, all six faces
  box(b, lx, ly, lz, sx, sy, sz, col, topCol) {
    const x0 = lx - sx / 2, x1 = lx + sx / 2, y0 = ly - sy / 2, y1 = ly + sy / 2, z0 = lz - sz / 2, z1 = lz + sz / 2;
    const q = (ox, oy, oz, dux, duy, duz, dvx, dvy, dvz, cc) => {
      const o = this.p(ox, oy, oz), du = this.vec(dux, duy, duz), dv = this.vec(dvx, dvy, dvz);
      const a = o, bb = [o[0] + du[0], o[1] + du[1], o[2] + du[2]], c = [o[0] + du[0] + dv[0], o[1] + du[1] + dv[1], o[2] + du[2] + dv[2]], d = [o[0] + dv[0], o[1] + dv[1], o[2] + dv[2]];
      b.quad(a, bb, c, d, norm(cross(du, dv)), cc);
    };
    q(x0, y0, z0, 0, sy, 0, sx, 0, 0, col);        // -z front
    q(x1, y0, z1, 0, sy, 0, -sx, 0, 0, col);       // +z back
    q(x1, y0, z0, 0, sy, 0, 0, 0, sz, col);        // +x
    q(x0, y0, z1, 0, sy, 0, 0, 0, -sz, col);       // -x
    q(x0, y1, z0, 0, 0, sz, sx, 0, 0, topCol || col); // +y
  }
  // facade-textured quad in local space (facing -z, +z, +x or -x)
  wallUV(b, face, u0, u1, y0, y1, off, uA, uB, vA, vB, col) {
    let a, bb, c, d, n;
    if (face === '-z') { a = this.p(u0, y0, off); bb = this.p(u0, y1, off); c = this.p(u1, y1, off); d = this.p(u1, y0, off); n = this.vec(0, 0, -1); }
    else if (face === '+z') { a = this.p(u1, y0, off); bb = this.p(u1, y1, off); c = this.p(u0, y1, off); d = this.p(u0, y0, off); n = this.vec(0, 0, 1); }
    else if (face === '+x') { a = this.p(off, y0, u0); bb = this.p(off, y1, u0); c = this.p(off, y1, u1); d = this.p(off, y0, u1); n = this.vec(1, 0, 0); }
    else { a = this.p(off, y0, u1); bb = this.p(off, y1, u1); c = this.p(off, y1, u0); d = this.p(off, y0, u0); n = this.vec(-1, 0, 0); }
    b.quad(a, bb, c, d, n, col, [[uA, vA], [uA, vB], [uB, vB], [uB, vA]]);
  }
}

// ---------------------------------------------------------------- textures (facades, sign atlas)
const FACADE_TEX = new Map();
function facadeTextures(style, variant) {
  const key = style + ':' + variant;
  if (FACADE_TEX.has(key)) return FACADE_TEX.get(key);
  const S = STYLES[style] || STYLES.brick, base = S.bases[variant % S.bases.length];
  const W = 256, H = 256; // 3 bays x 2 floors
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const ev = document.createElement('canvas'); ev.width = W; ev.height = H; const e = ev.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, W, H); e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const r = rng(1000 + variant * 37 + style.length * 101);
  // wall material grain
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.05})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 2); }
  if (style === 'brick') {
    g.strokeStyle = 'rgba(0,0,0,0.20)'; g.lineWidth = 1;
    for (let y = 0; y < H; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); for (let x = (y / 8 % 2) * 8; x < W; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } }
  } else if (style === 'victorian' || style === 'italianate' || style === 'stucco') {
    g.strokeStyle = 'rgba(0,0,0,0.10)'; g.lineWidth = 1;
    for (let y = 0; y < H; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  } else if (style === 'deco' || style === 'modern') {
    g.fillStyle = 'rgba(255,255,255,0.07)';
    for (let x = 0; x < W; x += 42) g.fillRect(x, 0, 4, H);
  }
  const bw = W / 3, fh = H / 2;
  for (let fy = 0; fy < 2; fy++) for (let bx = 0; bx < 3; bx++) {
    const cx = bw * (bx + 0.5), top = fh * fy + 34;
    const ww = style === 'modern' || style === 'glass' ? bw * 0.72 : bw * 0.48;
    const wh = fh * 0.56;
    if (style === 'glass' || style === 'modern') {
      g.fillStyle = '#1c2a3c'; g.fillRect(cx - ww / 2, top, ww, wh);
      g.strokeStyle = S.trim; g.lineWidth = 2; g.strokeRect(cx - ww / 2, top, ww, wh);
      g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, top + wh); g.stroke();
    } else {
      // frame, glass, sill, lintel
      g.fillStyle = S.trim; g.fillRect(cx - ww / 2 - 6, top - 7, ww + 12, wh + 14);
      g.fillStyle = S.glass; g.fillRect(cx - ww / 2, top, ww, wh);
      g.fillStyle = 'rgba(120,160,200,0.20)'; g.fillRect(cx - ww / 2, top, ww, wh * 0.35);
      g.strokeStyle = S.trim; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, top + wh); g.moveTo(cx - ww / 2, top + wh * 0.5); g.lineTo(cx + ww / 2, top + wh * 0.5); g.stroke();
      g.fillStyle = S.trim; g.fillRect(cx - ww / 2 - 10, top + wh + 6, ww + 20, 6);
      if (style === 'deco') g.fillRect(cx - ww / 2 - 8, top - 16, ww + 16, 7);
      if (style === 'italianate') { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(cx - ww / 2 - 10, top - 14, ww + 20, 5); }
    }
    // lit window on emissive map (deterministic, ~40% at night)
    const lit = r() < 0.42;
    if (lit) {
      const warm = r() < 0.78;
      e.fillStyle = warm ? `rgba(255,${190 + (r() * 40) | 0},${110 + (r() * 50) | 0},${0.75 + r() * 0.25})` : 'rgba(170,210,255,0.8)';
      e.fillRect(cx - ww / 2 + 2, top + 2, ww - 4, wh - 4);
      e.fillStyle = '#000'; e.fillRect(cx - 1.5, top, 3, wh);
      if (r() < 0.5) { e.fillRect(cx - ww / 2, top, ww, wh * (0.15 + r() * 0.3)); }
    }
  }
  // floor band
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, fh - 5, W, 5); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, fh, W, 4);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  const emissiveMap = new THREE.CanvasTexture(ev); emissiveMap.colorSpace = THREE.SRGBColorSpace; emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  const out = { map, emissiveMap, base };
  FACADE_TEX.set(key, out);
  return out;
}

const SIGN_TEXTS = ['CAFE', 'DELI', 'MARKET', 'LIQUOR', 'PIZZA', 'PHO 88', 'HOTEL', 'TAVERN', 'DINER', 'THEATRE', 'BOOKS', 'LAUNDRY', 'BAKERY', 'MOTORS', 'GALLERY', 'JAZZ', 'TACOS', 'DONUTS', 'BARBER', 'BANK', 'CLEANERS', 'RECORDS', 'TEA', 'SUSHI', 'FLORIST', 'BISTRO', 'NOODLES', 'PAWN', 'OPTICAL', 'TOBACCO', 'GYM', 'COFFEE'];
const SIGN_COLORS = ['#19e3ff', '#ff3bd4', '#ffb347', '#7bff9a', '#ffe25a', '#ff6a5a', '#b48cff', '#63f0e0'];
let SIGN_ATLAS = null;
function signAtlas() {
  if (SIGN_ATLAS) return SIGN_ATLAS;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#080a10'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 32; i++) {
    const col = i % 4, row = (i / 4) | 0, x = col * 256, y = row * 64;
    const bg = ['#11151d', '#1a0f14', '#0d1a18', '#18160c'][i % 4];
    g.fillStyle = bg; g.fillRect(x + 2, y + 2, 252, 60);
    g.strokeStyle = SIGN_COLORS[(i * 3) % SIGN_COLORS.length]; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, 246, 54);
    g.fillStyle = SIGN_COLORS[i % SIGN_COLORS.length]; g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(SIGN_TEXTS[i], x + 128, y + 33, 232);
  }
  SIGN_ATLAS = new THREE.CanvasTexture(cv); SIGN_ATLAS.colorSpace = THREE.SRGBColorSpace; SIGN_ATLAS.anisotropy = 4;
  return SIGN_ATLAS;
}
const signUV = (idx) => { const i = ((idx % 32) + 32) % 32, col = i % 4, row = (i / 4) | 0; const u0 = col / 4, u1 = u0 + 0.25, v1 = 1 - row / 8, v0 = 1 - (row + 1) / 8; return [u0, v0, u1, v0, u1, v1, u0, v1]; }; // BL, BR, TR, TL

// street-name sign blades: green SF blade with white border + white street name text (one atlas for every street)
const STREET_NAME_LIST = Object.keys(STREETS);
let NAME_ATLAS = null;
function nameAtlas() {
  if (NAME_ATLAS) return NAME_ATLAS;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#1f6b45'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < STREET_NAME_LIST.length; i++) {
    const col = i % 4, row = (i / 4) | 0, x = col * 256, y = row * 64;
    const name = STREET_NAME_LIST[i].toUpperCase();
    g.fillStyle = '#1f6b45'; g.fillRect(x, y, 256, 64);
    g.strokeStyle = '#f2f2ec'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, 248, 56);
    g.fillStyle = '#f6f6f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const size = name.length > 16 ? 22 : name.length > 11 ? 26 : 31;
    g.font = 'bold ' + size + 'px Arial, Helvetica, sans-serif';
    g.fillText(name, x + 128, y + 33, 232);
  }
  NAME_ATLAS = new THREE.CanvasTexture(cv); NAME_ATLAS.colorSpace = THREE.SRGBColorSpace; NAME_ATLAS.anisotropy = 4;
  return NAME_ATLAS;
}
const nameUV = (name) => {
  let i = STREET_NAME_LIST.indexOf(name); if (i < 0) i = 0;
  const col = i % 4, row = (i / 4) | 0;
  const u0 = col / 4, u1 = u0 + 0.25, v1 = 1 - row / 8, v0 = 1 - (row + 1) / 8;
  return [u0, v0, u1, v0, u1, v1, u0, v1];
};

// ---------------------------------------------------------------- world helpers
function clipSegmentToCore(a, b, H) {
  // Liang-Barsky clip against [-H,H]^2
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dz = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] + H], [dx, H - a[0]], [-dz, a[1] + H], [dz, H - a[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return null; }
    else { const r = q / p; if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; } }
  }
  if (t1 - t0 < 0.02) return null;
  return [[a[0] + dx * t0, a[1] + dz * t0], [a[0] + dx * t1, a[1] + dz * t1]];
}

function segIntersect(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, x: a[0] + r[0] * t, z: a[1] + r[1] * t };
}

function pointSegDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / l2; t = Math.max(0, Math.min(1, t));
  return [Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t)), t];
}

// ---------------------------------------------------------------- main builder
export function buildStreetDistrict(scene, terrainHeight, opts = {}) {
  const ways = opts.ways || [];
  const ROAD_W = opts.ROAD_W || [26, 21, 22, 17, 14, 12, 10];
  const WALK_W = opts.WALK_W || 3.2;
  const addBox = opts.addBox || (() => {});
  const H = STREET_HALF, HIN = H - 6;

  // ---- collect every road segment (all streets, for clearance tests and intersection detection)
  const allSegs = [];
  for (const w of ways) {
    const pts = w.pts; if (!pts || pts.length < 2) continue;
    const hw = (ROAD_W[w.cls] || 14) / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (Math.abs(mx) > H + 60 || Math.abs(mz) > H + 60) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.5) continue;
      allSegs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], len, ux: (b[0] - a[0]) / len, uz: (b[1] - a[1]) / len, hw, cls: w.cls, name: w.name, way: w });
    }
  }
  const segNear = (x, z, radius) => {
    const out = [];
    for (const s of allSegs) {
      if (Math.min(s.ax, s.bx) - radius > x || Math.max(s.ax, s.bx) + radius < x || Math.min(s.az, s.bz) - radius > z || Math.max(s.az, s.bz) + radius < z) continue;
      const [d, t] = pointSegDist(x, z, [s.ax, s.az], [s.bx, s.bz]);
      if (d <= radius) out.push({ s, d, t });
    }
    return out;
  };
  // intersections: crossings between our street segment and any other way, plus T-junction endpoints near it
  const intersectionsOn = (s) => {
    const res = [];
    const A = [s.ax, s.az], B = [s.bx, s.bz];
    for (const o of allSegs) {
      if (o.way === s.way) continue;
      const hit = segIntersect(A, B, [o.ax, o.az], [o.bx, o.bz]);
      if (hit) { res.push({ t: hit.t, x: hit.x, z: hit.z, hw: o.hw, name: o.name }); continue; }
      for (const p of [[o.ax, o.az], [o.bx, o.bz]]) {
        const [d, t] = pointSegDist(p[0], p[1], A, B);
        if (d < 2.0) res.push({ t, x: p[0], z: p[1], hw: o.hw, name: o.name });
      }
    }
    res.sort((a, b) => a.t - b.t);
    const out = [];
    for (const r of res) {
      if (out.length && Math.hypot(r.x - out[out.length - 1].x, r.z - out[out.length - 1].z) < 9) { out[out.length - 1].hw = Math.max(out[out.length - 1].hw, r.hw); continue; }
      out.push(r);
    }
    return out;
  };

  // ---- buckets + materials
  const B = {
    wall: {}, trim: new Bucket(), roof: new Bucket(), metal: new Bucket(), prop: new Bucket(), paint: new Bucket(),
    decal: new Bucket(), concrete: new Bucket(), glass: new Bucket(), sign: new Bucket(), foliage: new Bucket(),
    bark: new Bucket(), wire: new Bucket(), lamp: new Bucket(), marker: new Bucket(), people: new Bucket(), name: new Bucket(),
  };
  const root = new THREE.Group(); root.name = 'street-district'; root.frustumCulled = false;
  const report = { buildings: 0, streets: [], parked: 0, wires: 0, trees: 0, shrubs: 0, flowerBeds: 0, flowers: 0 };
  const streetReport = new Map();

  // existing colliders/footprints to keep buildings apart
  const placed = [];
  const OCC = 18, occ = new Map();
  const overlapsPlaced = (cx, cz, nx, nz, w, d) => {
    const rad = Math.hypot(w / 2, d / 2) + 1.0;
    const i0 = Math.floor((cx - rad) / OCC), i1 = Math.floor((cx + rad) / OCC), j0 = Math.floor((cz - rad) / OCC), j1 = Math.floor((cz + rad) / OCC);
    const bax = nz, baz = -nx, bbx = nx, bbz = nz;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const arr = occ.get(i + ',' + j); if (!arr) continue;
      for (const o of arr) {
        const dx = cx - o.cx, dz = cz - o.cz; let sep = false;
        for (const [ax, az] of [[bax, baz], [bbx, bbz], [o.ax, o.az], [o.bx, o.bz]]) {
          const r1 = (w / 2) * Math.abs(bax * ax + baz * az) + (d / 2) * Math.abs(bbx * ax + bbz * az);
          const r2 = (o.w / 2) * Math.abs(o.ax * ax + o.az * az) + (o.d / 2) * Math.abs(o.bx * ax + o.bz * az);
          if (Math.abs(dx * ax + dz * az) > r1 + r2 + 0.7) { sep = true; break; }
        }
        if (!sep) return true;
      }
    }
    return false;
  };
  const markPlaced = (cx, cz, nx, nz, w, d) => {
    const o = { cx, cz, ax: nz, az: -nx, bx: nx, bz: nz, w, d };
    placed.push(o);
    const rad = Math.hypot(w / 2, d / 2) + 1.0;
    for (let i = Math.floor((cx - rad) / OCC); i <= Math.floor((cx + rad) / OCC); i++) for (let j = Math.floor((cz - rad) / OCC); j <= Math.floor((cz + rad) / OCC); j++) {
      const k = i + ',' + j; let arr = occ.get(k); if (!arr) occ.set(k, arr = []); arr.push(o);
    }
  };
  // footprint clear of every road corridor + sidewalk?
  const footprintClear = (cx, cz, nx, nz, w, d) => {
    const bax = nz, baz = -nx, bbx = nx, bbz = nz, hw2 = w / 2 + 0.1, hd2 = d / 2 + 0.1;
    const samples = [];
    for (const su of [-1, 0, 1]) for (const sv of [-1, 1]) samples.push([cx + bax * hw2 * su + bbx * hd2 * sv, cz + baz * hw2 * su + bbz * hd2 * sv]);
    samples.push([cx, cz], [cx + bax * hw2, cz + baz * hw2], [cx - bax * hw2, cz - baz * hw2], [cx + bbx * hd2, cz + bbz * hd2], [cx - bbx * hd2, cz - bbz * hd2]);
    for (const [px, pz] of samples) {
      if (Math.abs(px) > HIN || Math.abs(pz) > HIN) return false;
      if (terrainHeight(px, pz) < 0.6) return false;
      for (const n of segNear(px, pz, 28)) {
        const need = n.s.hw + WALK_W + 0.15;
        if (n.d < need) {
          // only reject when the sample is inside this road's corridor (including its sidewalk)
          const len2 = n.s.len; const qx = Math.max(0, Math.min(len2, (px - n.s.ax) * n.s.ux + (pz - n.s.az) * n.s.uz));
          if (Math.hypot(px - (n.s.ax + n.s.ux * qx), pz - (n.s.az + n.s.uz * qx)) < need) return false;
        }
      }
    }
    return true;
  };

  const streetInfo = (name) => { let s = streetReport.get(name); if (!s) { s = { name, segments: 0, buildings: 0, trees: 0, poles: 0, cars: 0, crosses: 0, shrubs: 0, flowerBeds: 0, flowers: 0, treeSpecies: {} }; streetReport.set(name, s); } return s; };
  // true when (x,z) is outside every other street's road + sidewalk corridor
  const pointClearOfOtherRoads = (x, z, way, margin = 0.25) => {
    for (const n of segNear(x, z, 16)) {
      if (n.s.way === way) continue;
      if (n.d < n.s.hw + WALK_W + margin) return false;
    }
    return true;
  };

  // parked-car state (declared before the street loop so addParked() can be called from it)
  const parkedGroup = new THREE.Group(); parkedGroup.name = 'parked-cars';
  const carPlaceholders = [];
  const CAR_KEYS = ['hot-hatchback', 'sports-coupe', 'muscle-coupe', 'sport-sedan', 'off-roader', 'grand-tourer', 'electric-fastback', 'supercar'];
  const carProbe = { done: false, ok: false };
  let fallbackMat = null;
  // ================================================================ per-street build
  const SKIN = ['#c98d63', '#e0b48a', '#8d5a3a', '#f0c8a0', '#6b442a'];
  const CLOTH = ['#3a4a6b', '#6b2a2a', '#2a2a2a', '#4a5a3a', '#7a3a5a', '#c8b89a', '#2a4a5a', '#8a6a2a', '#d0d0d0'];
  const PANTS = ['#1e2430', '#2a2a2a', '#3a3a4a', '#4a4038', '#202830'];
  const accessList = [];
  // connected overhead wire runs per street side, gathered across every road segment of that street
  const wireRuns = new Map();
  const WIRE = C('#0d0f12');
  const wireBetween = (p0, p1, sag, wHalf) => {
    const N = 7; let prev = p0;
    for (let i = 1; i <= N; i++) {
      const t = i / N, x = p0[0] + (p1[0] - p0[0]) * t, z = p0[2] + (p1[2] - p0[2]) * t, y = p0[1] + (p1[1] - p0[1]) * t - Math.sin(t * Math.PI) * sag;
      const cur = [x, y, z];
      wireSeg(B.wire, prev, cur, wHalf, WIRE);
      prev = cur;
    }
    report.wires++;
  };
  for (const w of ways) {
    const theme = w.name && STREETS[w.name];
    if (!theme) continue;
    const hw = (ROAD_W[w.cls] || 14) / 2;
    const info = streetInfo(w.name);
    for (let si = 0; si < w.pts.length - 1; si++) {
      const clip = clipSegmentToCore(w.pts[si], w.pts[si + 1], H + 8);
      if (!clip) continue;
      const a = clip[0], b = clip[1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 4) continue;
      info.segments++;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = -uz, nz = ux;
      // road elevation helper along this segment
      const roadY = (t, off = 0) => { const px = a[0] + ux * len * t + nx * off, pz = a[1] + uz * len * t + nz * off; return terrainHeight(px, pz); };
      const seg = { ax: a[0], az: a[1], bx: b[0], bz: b[1], len, ux, uz, nx, nz, hw, cls: w.cls, way: w, name: w.name };
      const xs = intersectionsOn(seg);

      // ---------- 1. road paint + asphalt details
      const P = (t, off, dy = 0.135) => { const px = a[0] + ux * len * t + nx * off, pz = a[1] + uz * len * t + nz * off; return [px, terrainHeight(px, pz) + dy, pz]; };
      const stripe = (t0, t1, off, wid, col, dy = 0.135, bucket = B.paint) => {
        // quad along road from t0..t1, centred at lateral off, width wid
        const p0 = P(t0, off - wid / 2, dy), p1 = P(t0, off + wid / 2, dy), p2 = P(t1, off + wid / 2, dy), p3 = P(t1, off - wid / 2, dy);
        // normal up; winding: use cross to be safe
        bucket.quad(p0, p3, p2, p1, [0, 1, 0], col);
      };
      const ramps = [];
      const crossZone = (xc, blocked, col) => {
        // continental crosswalk: bars across the road, each bar along travel direction
        const hwO = xc.hw || hw, zone = 2.9, dOff = hwO + 2.0;
        for (const sgn of [-1, 1]) {
          const tc = xc.t + sgn * dOff / len;
          if (tc < 0.01 || tc > 0.99) continue;
          const tc0 = tc - zone / 2 / len, tc1 = tc + zone / 2 / len;
          if (tc0 < 0.005 || tc1 > 0.995) continue;
          const nBars = Math.max(6, Math.round((hw * 2 - 1.2) / 0.95));
          for (let k = 0; k < nBars; k++) {
            const off = -hw + 0.7 + (k + 0.5) * ((hw * 2 - 1.4) / nBars);
            if (blocked.some(([bo0, bo1]) => off > bo0 && off < bo1)) continue;
            stripe(tc0, tc1, off, 0.60, col);
          }
          ramps.push({ t: tc, side: 1 }); ramps.push({ t: tc, side: -1 });
          // stop line on the approach half (right-hand traffic: side of the direction you travel toward the junction)
          const sgnDir = sgn; // approaching junction direction
          if (sgnDir < 0) stripe(tc1 + 0.55 / len, tc1 + 1.0 / len, hw / 2, hw - 0.5, col);
          else stripe(tc0 - 1.0 / len, tc0 - 0.55 / len, -hw / 2, hw - 0.5, col);
          info.crosses++;
        }
      };

      // parked car / lane zone: keep paint out of intersections
      const nearX = (t, pad) => xs.some((xc) => Math.abs(t - xc.t) * len < (xc.hw || hw) + pad);
      // centre + lane lines (dashed = segments)
      const dash = (off, wid, col, on = 2.0, gap = 3.0, dy = 0.135) => {
        for (let d = 0; d < len; d += on + gap) {
          const t0 = d / len, t1 = Math.min(1, (d + on) / len);
          if (t1 - t0 < 0.01) continue;
          if (nearX(t0, 4) || nearX(t1, 4)) continue;
          stripe(t0, t1, off, wid, col, dy);
        }
      };
      const solid = (off, wid, col, gapPad = 5, dy = 0.135) => {
        let run0 = null;
        for (let i = 0; i <= Math.ceil(len / 2); i++) {
          const t = Math.min(1, (i * 2) / len), ok = !nearX(t, gapPad);
          if (ok && run0 === null) run0 = t;
          if ((!ok || i === Math.ceil(len / 2)) && run0 !== null) { const t1 = t; if (t1 - run0 > 0.01) stripe(run0, t1, off, wid, col, dy); run0 = null; }
        }
      };
      const YELLOW = C('#c08a12'), WHITE = C('#e3e3da'), WORN = C('#a8a8a0');
      if (w.cls === 1) {
        // Van Ness: dual carriageway feel - double yellow, two lane dashes each side, parking line
        solid(-0.16, 0.12, YELLOW, 7); solid(0.16, 0.12, YELLOW, 7);
        dash(-hw * 0.5, 0.12, WORN, 2.4, 3.6); dash(hw * 0.5, 0.12, WHITE, 2.4, 3.6);
        solid(-(hw - 2.4), 0.1, WORN, 6); solid(hw - 2.4, 0.1, WORN, 6);
      } else if (w.cls === 2 || w.cls === 3) {
        solid(-0.15, 0.11, YELLOW, 5); solid(0.15, 0.11, YELLOW, 5);
        if (w.cls === 2) { dash(-hw * 0.48, 0.11, WORN, 2.2, 3.4); dash(hw * 0.48, 0.11, WHITE, 2.2, 3.4); }
        solid(hw - 2.2, 0.09, WORN, 5);
      } else if (w.cls === 4) {
        dash(0, 0.11, WHITE, 2.2, 3.2);
        solid(hw - 2.1, 0.09, WORN, 5);
      } else if (w.cls === 5) {
        // narrow lane: single dashed white centre, no parking line (cars park at the kerb)
        if (len > 30) dash(0, 0.1, WORN, 1.8, 3.8);
      }
      // crosswalks + stop lines at every junction on this way
      if (xs.length) {
        const blocked = []; // keep crosswalk bars off the junction's own carriageway is handled by dOff; nothing else blocked
        for (const xc of xs) crossZone(xc, blocked, WHITE);
      }
      // asphalt patches (darker/lighter rectangles slightly rotated) + tar seams
      const rr = rng(Math.round(a[0] * 7 + a[1] * 13 + len * 3));
      for (let k = 0; k < Math.max(0, Math.round(len / 45) - (len < 30 ? 1 : 0)); k++) {
        const t = 0.12 + rr() * 0.76, lat = (rr() - 0.5) * (hw * 1.3), pw = 1.4 + rr() * 2.2, pl = 2.0 + rr() * 4.0, rot = (rr() - 0.5) * 0.35;
        const shade = rr() < 0.5 ? C('#22252a') : C('#292c32');
        const c0 = Math.cos(rot), s0 = Math.sin(rot);
        const cor = [[-pl / 2, -pw / 2], [pl / 2, -pw / 2], [pl / 2, pw / 2], [-pl / 2, pw / 2]].map(([du, dv]) => {
          const px = a[0] + ux * len * t + ux * du * c0 - nx * dv * s0 + nx * lat, pz = a[1] + uz * len * t + uz * du * c0 - nz * dv * s0 + nz * lat;
          return [px, terrainHeight(px, pz) + 0.128, pz];
        });
        B.decal.quad(cor[0], cor[3], cor[2], cor[1], [0, 1, 0], shade);
      }
      // asphalt cracks and tar seams
      const crackCol = C('#141619');
      for (let k = 0; k < Math.max(1, Math.round(len / 30)); k++) {
        let ct = 0.08 + rr() * 0.8, clat = (rr() - 0.5) * hw * 1.5;
        if (nearX(ct, 4)) continue;
        const pts = [];
        for (let j = 0; j < 6; j++) {
          pts.push([ct, clat]);
          ct += (0.7 + rr() * 1.1) / len; clat += (rr() - 0.5) * 1.3;
          clat = Math.max(-hw + 0.3, Math.min(hw - 0.3, clat));
          if (nearX(ct, 3)) break;
        }
        for (let j = 0; j < pts.length - 1; j++) {
          const [t0, l0] = pts[j], [t1, l1] = pts[j + 1];
          const dx = (t1 - t0) * len, dl = l1 - l0, L = Math.hypot(dx, dl) || 1, w2 = 0.035;
          const p0 = P(t0, l0 + (dl / L) * w2, 0.132), p1 = P(t0, l0 - (dl / L) * w2, 0.132), p2 = P(t1, l1 - (dl / L) * w2, 0.132), p3 = P(t1, l1 + (dl / L) * w2, 0.132);
          B.decal.quad(p0, p1, p2, p3, [0, 1, 0], crackCol);
        }
      }
      // long tar seam along the lane boundary
      for (let k = 0; k < Math.max(1, Math.round(len / 70)); k++) {
        const st = 0.06 + rr() * 0.35, sl = 0.25 + rr() * 0.3, lat = (rr() - 0.5) * hw * 0.8;
        const t0 = st, t1 = Math.min(0.95, st + sl);
        if (nearX(t0, 4) || nearX(t1, 4)) continue;
        const s0 = P(t0, lat, 0.131), s1 = P(t0, lat + 0.11, 0.131), s2 = P(t1, lat + 0.11 + (rr() - 0.5) * 0.4, 0.131), s3 = P(t1, lat + (rr() - 0.5) * 0.4, 0.131);
        B.decal.quad(s0, s1, s2, s3, [0, 1, 0], C('#26282c'));
      }
      // manholes (circle + ring) and drain grates at the kerb
      for (let k = 0; k < Math.max(1, Math.round(len / 34)); k++) {
        const t = 0.15 + rr() * 0.7, lat = (rr() - 0.5) * (hw * 1.1), cx = a[0] + ux * len * t + nx * lat, cz = a[1] + uz * len * t + nz * lat, cy = terrainHeight(cx, cz) + 0.138;
        const R = 0.44, segs = 10;
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
          const p0 = [cx + Math.cos(a0) * R, cy, cz + Math.sin(a0) * R], p1 = [cx + Math.cos(a1) * R, cy, cz + Math.sin(a1) * R];
          B.metal.tri([cx, cy, cz], p1, p0, [0, 1, 0], C('#22252a'));
        }
        const R2 = 0.52;
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
          const i0 = [cx + Math.cos(a0) * R, cy - 0.004, cz + Math.sin(a0) * R], i1 = [cx + Math.cos(a1) * R, cy - 0.004, cz + Math.sin(a1) * R];
          const o0 = [cx + Math.cos(a0) * R2, cy - 0.004, cz + Math.sin(a0) * R2], o1 = [cx + Math.cos(a1) * R2, cy - 0.004, cz + Math.sin(a1) * R2];
          B.decal.quad(o0, i0, i1, o1, [0, 1, 0], C('#3a3e44'));
        }
      }
      for (const side of [-1, 1]) {
        for (let d = 12; d < len - 8; d += 26) {
          const t = d / len; if (nearX(t, 7)) continue;
          const x = a[0] + ux * d + nx * side * (hw - 0.35), z = a[1] + uz * d + nz * side * (hw - 0.35), y = terrainHeight(x, z) + 0.137;
          const along = 0.8, across = 0.38;
          const q = (du, dv) => [x + ux * du + nx * side * dv, y, z + uz * du + nz * side * dv];
          B.decal.quad(q(-along, -across), q(along, -across), q(along, across), q(-along, across), [0, 1, 0], C('#0d0f12'));
          for (let j = -3; j <= 3; j++) {
            const du = j * 0.11;
            B.metal.quad(q(du - 0.025, -across + 0.04), q(du + 0.025, -across + 0.04), q(du + 0.025, across - 0.04), q(du - 0.025, across - 0.04), [0, 1, 0], C('#3a3f46'));
          }
        }
      }

      // ---------- 2. curbs + sidewalk score lines + planting strips
      const CURB = C('#9a9790'), CURB_D = C('#6f6d68'), JOINT = C('#5a5854');
      for (const side of [-1, 1]) {
        const step = 2.4;
        for (let d = 0; d < len - 0.1; d += step) {
          const d1 = Math.min(len, d + step), tm = (d + d1) / 2 / len;
          const nearJ = xs.some((xc) => Math.abs(tm - xc.t) * len < (xc.hw || hw) * 0.85 + 2.6);
          const hTop = nearJ ? 0.115 : 0.245, hOut = nearJ ? 0.115 : 0.245;
          const px0 = a[0] + ux * d, pz0 = a[1] + uz * d, px1 = a[0] + ux * d1, pz1 = a[1] + uz * d1;
          const g0 = terrainHeight(px0 + nx * side * (hw + 0.2), pz0 + nz * side * (hw + 0.2));
          const g1 = terrainHeight(px1 + nx * side * (hw + 0.2), pz1 + nz * side * (hw + 0.2));
          const offIn = hw + 0.02, offOut = hw + 0.26;
          const q = (px, pz, g, off, yy) => [px + nx * side * off, g + yy, pz + nz * side * off];
          // top strip
          const a0 = q(px0, pz0, g0, offIn, hTop), a1 = q(px1, pz1, g1, offIn, hTop), a2 = q(px1, pz1, g1, offOut, hOut), a3 = q(px0, pz0, g0, offOut, hOut);
          if (side > 0) B.concrete.quad(a1, a0, a3, a2, [0, 1, 0], CURB); else B.concrete.quad(a0, a1, a2, a3, [0, 1, 0], CURB);
          // road-facing face of the curb (down to road surface)
          const b0 = q(px0, pz0, g0, offIn, 0.10), b1 = q(px1, pz1, g1, offIn, 0.10);
          if (side > 0) B.concrete.quad(a0, a1, b1, b0, [-nx * side, 0, -nz * side], CURB_D); else B.concrete.quad(a1, a0, b0, b1, [-nx * side, 0, -nz * side], CURB_D);
          // sidewalk score joint every ~2.4 m
          if (!nearJ) {
            const j0 = q(px0, pz0, g0, hw + 0.35, 0.247), j1 = q(px0, pz0, g0, hw + WALK_W - 0.15, 0.247);
            B.concrete.quad(j0, [j0[0] + ux * 0.05, j0[1], j0[2] + uz * 0.05], [j1[0] + ux * 0.05, j1[1], j1[2] + uz * 0.05], j1, [0, 1, 0], JOINT);
          }
        }
        // curb ramps and yellow tactile pads where crosswalks meet the kerb
        for (const rp of ramps) {
          if (rp.side !== side) continue;
          const cx = a[0] + ux * len * rp.t + nx * side * (hw + 0.95), cz = a[1] + uz * len * rp.t + nz * side * (hw + 0.95);
          const gy = terrainHeight(cx, cz) + 0.256;
          if (Math.abs(cx) > HIN || Math.abs(cz) > HIN) continue;
          const rq = (du, dv) => [cx + ux * du + nx * side * dv, gy, cz + uz * du + nz * side * dv];
          // yellow tactile pad with a grid of dome marks
          B.decal.quad(rq(-0.62, -0.5), rq(0.62, -0.5), rq(0.62, 0.5), rq(-0.62, 0.5), [0, 1, 0], C('#c9a227'));
          for (let gi = -1; gi <= 1; gi++) for (let gj = -1; gj <= 1; gj++) {
            const du = gi * 0.34, dv = gj * 0.26;
            B.decal.quad([rq(du - 0.07, dv - 0.07)[0], gy + 0.004, rq(du - 0.07, dv - 0.07)[2]], [rq(du + 0.07, dv - 0.07)[0], gy + 0.004, rq(du + 0.07, dv - 0.07)[2]], [rq(du + 0.07, dv + 0.07)[0], gy + 0.004, rq(du + 0.07, dv + 0.07)[2]], [rq(du - 0.07, dv + 0.07)[0], gy + 0.004, rq(du - 0.07, dv + 0.07)[2]], [0, 1, 0], C('#8f7418'));
          }
        }
        // sidewalk planted strip (soil + low hedge) on residential lanes
        if (w.cls === 5 && (theme.style === 'stucco' || theme.style === 'victorian')) {
          const t0 = 0.2, t1 = 0.8, l0 = len * t0, l1 = len * t1, off0 = hw + 0.7, off1 = hw + 1.5;
          for (let d = l0; d < l1 - 4; d += 5) {
            const t = (d + 2.5) / len; if (nearX(t, 7)) continue;
            const p = (du, off) => { const x = a[0] + ux * du + nx * side * off, z = a[1] + uz * du + nz * side * off; return [x, terrainHeight(x, z) + 0.252, z]; };
            B.decal.quad(p(d, off0), p(d + 4.4, off0), p(d + 4.4, off1), p(d, off1), [0, 1, 0], C('#2a2a1e'));
            B.decal.quad(p(d + 0.3, off0 + 0.25), p(d + 4.1, off0 + 0.25), p(d + 4.1, off1 - 0.2), p(d + 0.3, off1 - 0.2), [0, 1, 0], C('#3c5a2a'));
            // flowers and small shrubs in the planted strip, low enough to keep the walk clear
            const fr = rng(Math.round(a[0] * 11 + a[1] * 23 + d * 5 + side * 3));
            const nCl = 2 + ((fr() * 3) | 0);
            for (let k = 0; k < nCl; k++) {
              const du = d + 0.5 + fr() * 3.4, off = hw + 0.82 + fr() * 0.3;
              const px = a[0] + ux * du + nx * side * off, pz = a[1] + uz * du + nz * side * off;
              addFlowerClump(px, terrainHeight(px, pz) + 0.25, pz, fr, info);
            }
            if (fr() < 0.55) {
              const du = d + 0.8 + fr() * 2.8, off = hw + 1.1 + fr() * 0.22;
              const px = a[0] + ux * du + nx * side * off, pz = a[1] + uz * du + nz * side * off;
              addShrub(px, terrainHeight(px, pz) + 0.24, pz, fr, info, 0.55 + fr() * 0.25, fr() < 0.5);
            }
          }
        }
      }

      // ---------- 3. street trees
      // Each street has its own species mix and density. Spacing, height, canopy size and species vary tree to tree.
      const treeRng = rng(Math.round(a[0] * 5 + a[1] * 11 + 77));
      const spList = STREET_SPECIES[w.name] || DEFAULT_SPECIES;
      for (const side of [-1, 1]) {
        const baseSpacing = 8.4 + (1 - theme.tree) * 7.0;
        let d = 2.2 + treeRng() * 4.6;
        while (d < len - 4.5) {
          const step = baseSpacing * (0.78 + treeRng() * 0.52);
          const t = d / len;
          const roll = treeRng(), speciesRoll = treeRng(), offRoll = treeRng(), hRoll = treeRng(), scRoll = treeRng(), shapeRoll = treeRng();
          const curD = d; d += step;
          if (nearX(t, 6.5)) continue;
          // small natural gaps: sparse streets keep a few, dense streets almost none
          const gapChance = Math.max(0.02, (1 - theme.tree) * 0.5);
          if (roll < gapChance) continue;
          const off = hw + 1.05 + offRoll * 0.7;
          const x = a[0] + ux * curD + nx * side * off, z = a[1] + uz * curD + nz * side * off;
          if (Math.abs(x) > HIN || Math.abs(z) > HIN) continue;
          const gy = terrainHeight(x, z);
          if (gy < 0.6) continue;
          // tree well
          const tw = 0.62;
          // soil pit + metal tree-well grate frame around it
          B.decal.quad([x - tw, gy + 0.248, z - tw], [x - tw, gy + 0.248, z + tw], [x + tw, gy + 0.248, z + tw], [x + tw, gy + 0.248, z - tw], [0, 1, 0], C('#2a2118'));
          for (const [ox, oz, sx, sz] of [[0, -tw, tw * 2 + 0.12, 0.12], [0, tw, tw * 2 + 0.12, 0.12], [-tw, 0, 0.12, tw * 2 + 0.12], [tw, 0, 0.12, tw * 2 + 0.12]]) {
            B.metal.quad([x + ox - sx / 2, gy + 0.255, z + oz - sz / 2], [x + ox - sx / 2, gy + 0.255, z + oz + sz / 2], [x + ox + sx / 2, gy + 0.255, z + oz + sz / 2], [x + ox + sx / 2, gy + 0.255, z + oz - sz / 2], [0, 1, 0], C('#2c3036'));
          }
          for (let gk = -1; gk <= 1; gk++) {
            const gz = z + gk * 0.3;
            B.metal.quad([x - tw + 0.16, gy + 0.253, gz - 0.04], [x - tw + 0.16, gy + 0.253, gz + 0.04], [x + tw - 0.16, gy + 0.253, gz + 0.04], [x + tw - 0.16, gy + 0.253, gz - 0.04], [0, 1, 0], C('#1c1f23'));
          }
          // a few low flowers around every third tree well
          if (treeRng() < 0.34) {
            const fr2 = rng(Math.round(x * 13 + z * 7 + 3));
            for (let k = 0; k < 2; k++) {
              const fa = fr2() * Math.PI * 2, fr = 0.68 + fr2() * 0.16;
              addFlowerClump(x + Math.cos(fa) * fr, gy + 0.25, z + Math.sin(fa) * fr, fr2, info);
            }
          }
          const spKey = spList[(speciesRoll * spList.length) | 0];
          const sp = SPECIES[spKey] || SPECIES.linden;
          const hgt = (sp.hMin + hRoll * (sp.hMax - sp.hMin)) * (0.94 + shapeRoll * 0.12);
          const sc = sp.cMin + scRoll * (sp.cMax - sp.cMin);
          addTree(B, x, gy, z, hgt, sc, treeRng, sp);
          info.trees++; report.trees++;
          info.treeSpecies[spKey] = (info.treeSpecies[spKey] || 0) + 1;
        }
      }

      // ---------- 4. poles, wires, streetlights, signals, signs, meters, hydrants, bins
      // utility / trolley poles on alternating sides with connected overhead wires
      const poleRng = rng(Math.round(a[0] * 3 + a[1] * 17 + 5));
      const polePts = [-1, 1].map(() => []);
      for (const side of [-1, 1]) {
        const spacing = theme.wire ? 26 : 34;
        for (let d = 8 + poleRng() * 6; d < len - 4; d += spacing) {
          const x = a[0] + ux * d + nx * side * (hw + 0.55), z = a[1] + uz * d + nz * side * (hw + 0.55);
          if (Math.abs(x) > HIN || Math.abs(z) > HIN) continue;
          const y = terrainHeight(x, z);
          const isLamp = theme.wire ? (poleRng() < 0.35) : true;
          if (isLamp) {
            // streetlight: tapered pole, curved arm over the road, glowing head (emissive bucket on layer 1)
            pole(B.metal, x, y, z, 7.4, 0.16, C('#1c1f26'));
            const armEnd = [x - nx * side * 2.2 + ux * 0.4, y + 7.25, z - nz * side * 2.2 + uz * 0.4];
            arm(B.metal, null, [x, y + 6.8, z], [x - nx * side * 1.0, y + 7.15, z - nz * side * 1.0], 0.09, C('#1c1f26'));
            arm(B.metal, null, [x - nx * side * 1.0, y + 7.15, z - nz * side * 1.0], armEnd, 0.09, C('#1c1f26'));
            B.lamp.quad([armEnd[0] - 0.28, armEnd[1] - 0.05, armEnd[2] + 0.14], [armEnd[0] - 0.28, armEnd[1] - 0.05, armEnd[2] - 0.14], [armEnd[0] + 0.38, armEnd[1] - 0.05, armEnd[2] - 0.14], [armEnd[0] + 0.38, armEnd[1] - 0.05, armEnd[2] + 0.14], [0, -1, 0], C('#ffe2b0'));
          } else {
            // wooden utility pole with crossarm
            pole(B.metal, x, y, z, 8.6, 0.19, C('#3a2c20'));
            const c0 = [x - ux * 1.2, y + 7.7, z - uz * 1.2], c1 = [x + ux * 1.2, y + 7.7, z + uz * 1.2];
            arm(B.metal, null, [c0[0], c0[1] + 0.12, c0[2]], [c1[0], c1[1] + 0.12, c1[2]], 0.1, C('#2e241a'));
            for (const q of [-0.9, -0.3, 0.3, 0.9]) {
              const ix = x + ux * q, iz = z + uz * q, iy = y + 7.95;
              pole3(B.metal, [ix, iy, iz], 0.07, 0.18, C('#b9c2c8'));
            }
            polePts[side < 0 ? 0 : 1].push([x, y + 7.86, z]);
            const wk = w.name + '|' + (side < 0 ? 0 : 1); let wr = wireRuns.get(wk); if (!wr) wireRuns.set(wk, wr = []);
            wr.push([x, y + 7.86, z]);
          }
          // pole base collar + street sign blade
          wbox(B.metal, x, y + 0.35, z, 0.3, 0.5, 0.3, 0, C('#2a2d33'));
          if (poleRng() < 0.62) {
            // street-name blade across the road direction, with the street name on both faces
            const bx = x + ux * 0.15, bz = z + uz * 0.15, by = y + 3.25;
            signBlade(B.name, w.name, bx, by, bz, ux, uz, 1.35, 0.30);
          }
          info.poles++;
        }
      }
      // cross-street spans where both sides have a pole at a similar station (same-side runs are connected globally below)
      if (polePts[0].length && polePts[1].length) {
        for (const p0 of polePts[0]) for (const p1 of polePts[1]) {
          if (Math.hypot(p0[0] - p1[0], p0[2] - p1[2]) > hw * 2 + 5) continue;
          wireBetween(p0, p1, 0.5, 0.022);
          wireBetween([p0[0], p0[1] - 0.5, p0[2]], [p1[0], p1[1] - 0.5, p1[2]], 0.55, 0.02);
        }
      }
      // traffic signal + street-name blades at every junction, one per corner (alternating)
      const sigRng = rng(Math.round(a[0] * 13 + a[1] * 5 + 9));
      xs.forEach((xc, xi) => {
        for (const sgn of [-1, 1]) {
          const side = (xi + (sgn > 0 ? 1 : 0)) % 2 ? 1 : -1;
          const tt = xc.t + sgn * ((xc.hw || hw) + 1.6) / len;
          if (tt < 0.02 || tt > 0.98) continue;
          const x = a[0] + ux * len * tt + nx * side * (hw + 0.5), z = a[1] + uz * len * tt + nz * side * (hw + 0.5);
          if (Math.abs(x) > HIN || Math.abs(z) > HIN) continue;
          const y = terrainHeight(x, z);
          pole(B.metal, x, y, z, 4.9, 0.13, C('#2a2d33'));
          signBlade(B.name, w.name, x + ux * 0.2, y + 3.15, z + uz * 0.2, ux, uz, 1.35, 0.30);
          // signal head facing along the street, over the kerb
          const hx = x - nx * side * 0.15 + ux * 0.2, hz = z - nz * side * 0.15 + uz * 0.2, hy = y + 3.6;
          wbox(B.paint, hx, hy, hz, 0.34, 1.0, 0.3, Math.atan2(ux, uz), C('#15181c'));
          const green = sigRng() < 0.6;
          const lamps = [[0.32, green ? '#3a0a0a' : '#ff3322'], [0.0, '#3a2c08'], [-0.32, green ? '#2bff7a' : '#0c2a16']];
          for (const [dy, col] of lamps) {
            const f = [hx + ux * 0.17, hy + dy, hz + uz * 0.17];
            const bx = [ux, 0, uz], sx = [nx, 0, nz];
            B.lamp.quad([f[0] - sx[0] * 0.1 - bx[0] * 0.02, f[1] - 0.1, f[2] - sx[2] * 0.1 - bx[2] * 0.02], [f[0] + sx[0] * 0.1 - bx[0] * 0.02, f[1] - 0.1, f[2] + sx[2] * 0.1 - bx[2] * 0.02], [f[0] + sx[0] * 0.1 - bx[0] * 0.02, f[1] + 0.1, f[2] + sx[2] * 0.1 - bx[2] * 0.02], [f[0] - sx[0] * 0.1 - bx[0] * 0.02, f[1] + 0.1, f[2] - sx[2] * 0.1 - bx[2] * 0.02], [ux, 0, uz], C(col));
            B.decal.quad([f[0] + sx[0] * 0.1 + bx[0] * 0.03, f[1] - 0.1, f[2] + sx[2] * 0.1 + bx[2] * 0.03], [f[0] - sx[0] * 0.1 + bx[0] * 0.03, f[1] - 0.1, f[2] - sx[2] * 0.1 + bx[2] * 0.03], [f[0] - sx[0] * 0.1 + bx[0] * 0.03, f[1] + 0.1, f[2] - sx[2] * 0.1 + bx[2] * 0.03], [f[0] + sx[0] * 0.1 + bx[0] * 0.03, f[1] + 0.1, f[2] + sx[2] * 0.1 + bx[2] * 0.03], [-ux, 0, -uz], C(col));
          }
        }
      });

      // ---------- 5. street furniture along the sidewalk: meters, hydrants, bins, people
      const propRng = rng(Math.round(a[0] * 19 + a[1] * 7 + 31));
      for (const side of [-1, 1]) {
        for (let d = 7; d < len - 5; d += 7) {
          const t = d / len; if (nearX(t, 6)) continue;
          const x = a[0] + ux * d + nx * side * (hw + 0.55), z = a[1] + uz * d + nz * side * (hw + 0.55);
          if (Math.abs(x) > HIN || Math.abs(z) > HIN) continue;
          const y = terrainHeight(x, z);
          const roll = propRng();
          if (w.cls >= 3 && roll < 0.55) {
            // parking meter: slim post + rounded head with small display
            pole(B.metal, x, y, z, 1.25, 0.05, C('#3a3f47'));
            wbox(B.metal, x, y + 1.42, z, 0.18, 0.3, 0.16, 0, C('#4a5058'));
            wbox(B.marker, x, y + 1.46, z - 0.09 * side, 0.1, 0.08, 0.02, Math.atan2(nx, nz), C('#ffd35a'));
          } else if (roll < 0.63) {
            // hydrant: barrel, caps, bonnet
            const red = C('#b3261e'), capC = C('#d8c8a8');
            hydrant(B.prop, x, y + 0.245, z, red, capC);
          } else if (roll < 0.78) {
            // litter bin
            wbox(B.metal, x, y + 0.75, z, 0.5, 0.9, 0.5, 0, C('#232a24'));
            wbox(B.metal, x, y + 1.23, z, 0.54, 0.08, 0.54, 0, C('#161a16'));
            wbox(B.prop, x, y + 0.98, z, 0.52, 0.06, 0.52, 0, C('#3a6a44'));
          } else if (roll < 0.985) {
            // people: 1-2 walking figures on the sidewalk, mid-stride
            const cnt = propRng() < 0.35 ? 2 : 1;
            for (let k = 0; k < cnt; k++) {
              const ox = (propRng() - 0.5) * 0.9, oz = (propRng() - 0.5) * 0.9;
              const px = x + nx * side * (0.25 + propRng() * 0.55) + ox, pz = z + nz * side * (0.25 + propRng() * 0.55) + oz;
              const py = terrainHeight(px, pz) + 0.245;
              person(B, px, py, pz, Math.atan2(ux, uz) + (propRng() < 0.5 ? 0 : Math.PI) + (propRng() - 0.5) * 0.5, propRng);
            }
          }
        }
      }

      // ---------- 6. parked cars (GLB when the data is present, merged traffic-car fallback otherwise)
      if (w.cls >= 3 && theme.park > 0) {
        const carRng = rng(Math.round(a[0] * 23 + a[1] * 3 + 41));
        for (const side of [-1, 1]) {
          for (let d = 14 + carRng() * 8; d < len - 10; d += 11 + carRng() * 9) {
            if (carRng() > theme.park) continue;
            const t = d / len; if (nearX(t, 9)) continue;
            const off = side * (hw - 1.25);
            const x = a[0] + ux * d + nx * off, z = a[1] + uz * d + nz * off;
            if (Math.abs(x) > HIN - 4 || Math.abs(z) > HIN - 4) continue;
            const y = terrainHeight(x, z) + 0.1;
            addParked(x, y, z, Math.atan2(-ux, -uz) + (side < 0 ? Math.PI : 0) + (carRng() < 0.5 ? Math.PI : 0), carRng);
            info.cars++; report.parked++;
          }
        }
      }

      // ---------- 7. street-wall buildings on both sides
      for (const side of [-1, 1]) {
        const snx = nx * side, snz = nz * side; // toward building
        let d = 1.5;
        const br = rng(Math.round(a[0] * 29 + a[1] * 17 + side * 97 + 3));
        // do not place buildings on segments that are mostly outside the core
        while (d < len - 4) {
          const bw = theme.style === 'deco' ? 10 + br() * 8 : theme.style === 'stucco' || theme.style === 'victorian' ? 6.5 + br() * 4.5 : 7.5 + br() * 6.5;
          const bd = theme.style === 'deco' ? 14 + br() * 8 : 10 + br() * 6;
          const mid = Math.min(len - bw / 2, d + bw / 2);
          const t = mid / len;
          const frontX = a[0] + ux * mid + snx * (hw + WALK_W + 0.35), frontZ = a[1] + uz * mid + snz * (hw + WALK_W + 0.35);
          const cx = frontX + snx * bd / 2, cz = frontZ + snz * bd / 2;
          const ok = Math.abs(cx) < HIN && Math.abs(cz) < HIN && !overlapsPlaced(cx, cz, snx, snz, bw, bd) && footprintClear(cx, cz, snx, snz, bw, bd);
          if (ok) {
            buildBuilding({ x: frontX, z: frontZ, nx: snx, nz: snz, w: bw, d: bd, cx, cz, mid, t, side, street: w.name, theme, r: br, cls: w.cls, baseRoad: terrainHeight(frontX, frontZ) });
            accessList.push([frontX, frontZ, ux, uz, nx, nz, hw, a[0], a[1]]);
            markPlaced(cx, cz, snx, snz, bw, bd);
            info.buildings++; report.buildings++;
            d += bw + 0.25 + br() * 0.5;
          } else {
            d += 2.5;
          }
        }
      }
    }
  }

  // low garden walls + hedges along any frontage that has no building (no bare ground strips)
  const frontCovered = (px, pz) => {
    for (let i = placed.length - 1; i >= 0; i--) {
      const o = placed[i], dx = px - o.cx, dz = pz - o.cz;
      if (Math.abs(dx) > o.w / 2 + o.d / 2 + 1) continue;
      if (Math.abs(dx * o.ax + dz * o.az) < o.w / 2 + 0.8 && Math.abs(dx * o.bx + dz * o.bz) < o.d / 2 + 0.8) return true;
    }
    return false;
  };
  for (const w of ways) {
    const theme = w.name && STREETS[w.name]; if (!theme) continue;
          const hw = (ROAD_W[w.cls] || 14) / 2;
    const info = streetInfo(w.name);
    for (let si = 0; si < w.pts.length - 1; si++) {
      const clip = clipSegmentToCore(w.pts[si], w.pts[si + 1], H + 8); if (!clip) continue;
      const a = clip[0], b = clip[1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 4) continue;
      const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = -uz, nz = ux;
      const seg = { ax: a[0], az: a[1], bx: b[0], bz: b[1], len, ux, uz, nx, nz, hw, cls: w.cls, way: w, name: w.name };
      const xs = intersectionsOn(seg);
      const wallC = C(['#8a7a66', '#7a6a58', '#9a8c76'][w.cls % 3]);
      for (const side of [-1, 1]) {
        let lastBase = -99, lastBed = -99;
        for (let d = 1.2; d < len - 1; d += 2.0) {
          const t = (d + 1) / len;
          const fx = a[0] + ux * (d + 1) + nx * side * (hw + WALK_W + 0.42), fz = a[1] + uz * (d + 1) + nz * side * (hw + WALK_W + 0.42);
          if (Math.abs(fx) > HIN || Math.abs(fz) > HIN || terrainHeight(fx, fz) < 0.6) continue;
          if (xs.some((xc) => Math.abs(t - xc.t) * len < (xc.hw || hw) + WALK_W + 0.4)) continue;
          const cr = rng(Math.round(fx * 29 + fz * 13 + d * 7 + side * 31));
          if (frontCovered(fx - nx * side * 0.9, fz - nz * side * 0.9)) {
            // building base: small raised planters between the building and the kerb, clear of the walking path
            if (d - lastBase > 12 + cr() * 9) {
              const pw = 1.1 + cr() * 0.9;
              const flowered = cr() < 0.72;
              const along = (cr() - 0.5) * 0.3;
              const pcx = fx - nx * side * 0.42 + ux * along, pcz = fz - nz * side * 0.42 + uz * along;
              if (Math.abs(pcx) < HIN && Math.abs(pcz) < HIN && terrainHeight(pcx, pcz) >= 0.6 && pointClearOfOtherRoads(pcx, pcz, w, 0.1)) {
                addPlanter(pcx, pcz, ux, uz, nx * side, nz * side, pw, cr, info, flowered);
                lastBase = d;
              }
            }
            continue;
          }
          const y = terrainHeight(fx, fz);
          const q = (du, dv, yy) => [fx + ux * du + nx * side * dv, yy, fz + uz * du + nz * side * dv];
          // 2 m wall length, 1.0 m high, with cap
          const wl = 1.02;
          B.prop.quad(q(-wl, -0.16, y), q(wl, -0.16, y), q(wl, -0.16, y + 0.9), q(-wl, -0.16, y + 0.9), [-nx * side, 0, -nz * side], wallC);
          B.prop.quad(q(-wl, 0.16, y), q(wl, 0.16, y), q(wl, 0.16, y + 0.9), q(-wl, 0.16, y + 0.9), [nx * side, 0, nz * side], wallC.map((v) => v * 0.85));
          B.prop.quad(q(-wl, -0.2, y + 0.9), q(wl, -0.2, y + 0.9), q(wl, 0.2, y + 0.9), q(-wl, 0.2, y + 0.9), [0, 1, 0], wallC.map((v) => v * 1.1));
          for (const e of [-1, 1]) {
            const nrm = [ux * e, 0, uz * e];
            B.prop.quad(q(e * wl, -0.16, y), q(e * wl, 0.16, y), q(e * wl, 0.16, y + 0.9), q(e * wl, -0.16, y + 0.9), nrm, wallC.map((v) => v * 0.9));
          }
          // low hedge behind the wall
          const hc = C(['#3d6434', '#456f3a', '#355a2e'][(d | 0) % 3]);
          B.foliage.quad(q(-wl, 0.26, y + 0.55), q(wl, 0.26, y + 0.55), q(wl, 0.86, y + 1.0), q(-wl, 0.86, y + 1.0), [-nx * side, 0.6, -nz * side], hc);
          B.foliage.quad(q(-wl, 0.86, y + 1.0), q(wl, 0.86, y + 1.0), q(wl, 0.2, y + 1.22), q(-wl, 0.2, y + 1.22), [0, 0.8, -0.6], hc.map((v) => v * 1.08));
          // uncovered frontage / empty lot: flower bed and shrubs in the setback behind the low wall
          if (d - lastBed > 4.6 + cr() * 4.5) {
            const bx = fx + nx * side * 1.12, bz = fz + nz * side * 1.12;
            if (terrainHeight(bx, bz) >= 0.6 && pointClearOfOtherRoads(bx, bz, w, 0.15)) {
              const deep = !frontCovered(fx + nx * side * 1.6, fz + nz * side * 1.6);
              const bw = 1.5 + cr() * 1.2;
              addFlowerBed(bx, bz, ux, uz, nx * side, nz * side, bw, deep ? 0.7 : 0.42, cr, info);
              if (deep && cr() < 0.7) {
                const sx = fx + nx * side * 1.9, sz = fz + nz * side * 1.9;
                addShrub(sx, terrainHeight(sx, sz) + 0.02, sz, cr, info, 0.9 + cr() * 0.45, cr() < 0.5);
              }
              lastBed = d;
            }
          }
        }
      }
      // corner flower beds on the building side of the sidewalk, just past the crosswalk ramps
      for (const xc of xs) {
        for (const [side, sgn] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          const tt = xc.t + sgn * ((xc.hw || hw) + 3.5) / len;
          if (tt < 0.03 || tt > 0.97) continue;
          const crn = rng(Math.round(a[0] * 17 + a[1] * 29 + xc.t * 977 + side * 7 + sgn * 11));
          if (crn() > 0.75) continue;
          const off = hw + WALK_W - 0.45;
          const cx = a[0] + ux * len * tt + nx * side * off, cz = a[1] + uz * len * tt + nz * side * off;
          if (Math.abs(cx) > HIN || Math.abs(cz) > HIN || terrainHeight(cx, cz) < 0.6) continue;
          if (!pointClearOfOtherRoads(cx, cz, w, 0.2)) continue;
          addFlowerBed(cx, cz, ux, uz, nx * side, nz * side, 1.1 + crn() * 0.6, 0.55, crn, info);
        }
      }
    }
  }

  // same-side overhead wire runs: sort each street side along its direction, then connect pole to pole
  for (const [key, arr] of wireRuns) {
    if (arr.length < 2) continue;
    // principal direction from the first pole to the farthest pole
    let far = arr[0], fd = 0;
    for (const p of arr) { const dd = Math.hypot(p[0] - arr[0][0], p[2] - arr[0][2]); if (dd > fd) { fd = dd; far = p; } }
    const ux0 = (far[0] - arr[0][0]) / (fd || 1), uz0 = (far[2] - arr[0][2]) / (fd || 1);
    const sorted = arr.slice().sort((p, q) => (p[0] * ux0 + p[2] * uz0) - (q[0] * ux0 + q[2] * uz0));
    for (let i = 0; i < sorted.length - 1; i++) {
      const p0 = sorted[i], p1 = sorted[i + 1], gap = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
      if (gap > 52 || gap < 4) continue;
      const dx = p1[0] - p0[0], dz = p1[2] - p0[2], l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l;
      for (const q of [-0.9, -0.3, 0.3, 0.9]) wireBetween([p0[0] + px * q, p0[1], p0[2] + pz * q], [p1[0] + px * q, p1[1], p1[2] + pz * q], 0.6 + Math.abs(q) * 0.14, 0.022);
      wireBetween(p0, p1, 0.38, 0.026);
    }
  }

  // ================================================================ building builder
  function buildBuilding(b) {
    const { x, z, nx, nz, w, d, theme, r } = b;
    const style = theme.style;
    const variant = ((r() * 4) | 0) % 4;
    const floorH = style === 'deco' ? 3.6 : style === 'modern' ? 3.4 : 3.0;
    const groundH = style === 'deco' ? 4.8 : style === 'modern' ? 4.4 : 3.85;
    const hMin = theme.h[0], hMax = theme.h[1];
    let h = hMin + r() * (hMax - hMin);
    const floors = Math.max(1, Math.round((h - groundH) / floorH));
    h = groundH + floors * floorH;
    const base = terrainHeight(x + nx * 1.5, z + nz * 1.5) - 0.35;
    if (terrainHeight(x + nx * (d * 0.5), z + nz * (d * 0.5)) < 0.5) return;
    const Lf = new Local(x, base, z, nx, nz);
    const S = STYLES[style] || STYLES.brick;
    const tex = facadeTextures(style, variant);
    if (!B.wall[style + ':' + variant]) B.wall[style + ':' + variant] = new Bucket();
    const wb = B.wall[style + ':' + variant];
    const shadeB = 0.9 + r() * 0.2;
    const col = C(tex.base).map((v) => (0.95 + 0.05 * Math.min(1, v)) * shadeB);
    const trimC = C(S.trim), roofC = C(S.roof), darkC = C('#1a1d22');
    const bays = Math.max(1, Math.round(w / 3.3));
    const tileW = 3, tileH = 2;
    // 4 closed walls (facade tiled) : front (-z), back (+z), left (-x), right (+x)
    const wallQuad = (face, u0, u1, y0, y1, off, bwN) => {
      const uA = 0, uB = Math.max(0.5, bwN / tileW), vA = 0, vB = Math.max(0.25, (y1 - y0) / (tileH * floorH));
      Lf.wallUV(wb, face, u0, u1, y0, y1, off, uA, uB, vA, vB, col);
    };
    wallQuad('-z', -w / 2, w / 2, 0, h, 0, w);
    wallQuad('+z', -w / 2, w / 2, 0, h, d, w);
    wallQuad('+x', 0, d, 0, h, w / 2, d);
    wallQuad('-x', 0, d, 0, h, -w / 2, d);
    // roof
    const r0 = Lf.p(-w / 2, h, 0), r1 = Lf.p(w / 2, h, 0), r2 = Lf.p(w / 2, h, d), r3 = Lf.p(-w / 2, h, d);
    B.roof.quad(r0, r3, r2, r1, [0, 1, 0], roofC);
    // parapet + cornice
    const pCol = style === 'deco' || style === 'modern' ? trimC : S.roof === '#3f4448' ? C(S.base || '#c8b89a') : trimC;
    Lf.box(B.trim, 0, h + 0.35, -0.12, w + 0.12, 0.7, 0.35, C(tex.base).map((v) => v * 0.85));
    Lf.box(B.trim, 0, h + 0.35, d + 0.12, w + 0.12, 0.7, 0.35, C(tex.base).map((v) => v * 0.75));
    Lf.box(B.trim, w / 2 + 0.12, h + 0.35, d / 2, 0.35, 0.7, d, C(tex.base).map((v) => v * 0.8));
    Lf.box(B.trim, -w / 2 - 0.12, h + 0.35, d / 2, 0.35, 0.7, d, C(tex.base).map((v) => v * 0.8));
    // projecting cornice at roof line on the street front
    Lf.box(B.trim, 0, h - 0.18, -0.28, w + 0.5, 0.36, 0.62, style === 'deco' ? trimC : C(S.trim));
    Lf.box(B.trim, 0, h - 0.62, -0.16, w + 0.24, 0.16, 0.36, C(S.trim).map((v) => v * 0.86));
    // ground-floor plinth
    Lf.box(B.trim, 0, 0.25, -0.08, w + 0.06, 0.5, 0.2, C('#3a3732'));
    // roof equipment: AC unit / stair bulkhead / water tank
    if (r() < 0.7) Lf.box(B.metal, (r() - 0.5) * w * 0.5, h + 0.55, d * (0.35 + r() * 0.3), 1.4 + r() * 1.2, 0.8 + r() * 0.5, 1.2, C('#4a4f56'));
    if (r() < 0.45) Lf.box(B.trim, (r() - 0.5) * w * 0.4, h + 1.1, d * 0.6, 2.2, 2.0, 2.4, C(tex.base).map((v) => v * 0.8));
    if (style === 'brick' || style === 'italianate' || style === 'victorian') {
      if (r() < 0.55) { // rooftop water tank
        const tx = (r() - 0.5) * w * 0.45, tz = d * (0.45 + r() * 0.2), tr = 1.0 + r() * 0.35, th = 2.2 + r() * 0.8;
        const tc = C('#6b4f3a'), legC = C('#2a2622');
        for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) Lf.box(B.metal, tx + lx * tr * 0.6, h + 0.5, tz + lz * tr * 0.6, 0.14, 1.0, 0.14, legC);
        const y0 = h + 1.0, y1 = h + 1.0 + th, N = 8, pts0 = [], pts1 = [];
        for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; pts0.push(Lf.p(tx + Math.cos(a) * tr, y0, tz + Math.sin(a) * tr)); pts1.push(Lf.p(tx + Math.cos(a) * tr, y1, tz + Math.sin(a) * tr)); }
        for (let i = 0; i < N; i++) { const j = (i + 1) % N; const n = norm(cross(sub(pts0[j], pts0[i]), [0, 1, 0])); B.bark.quad(pts0[j], pts0[i], pts1[i], pts1[j], n, tc); }
        const top = Lf.p(tx, y1 + 1.1, tz), apex = Lf.p(tx, y1 + 2.1, tz);
        for (let i = 0; i < N; i++) { const j = (i + 1) % N; B.bark.tri(pts1[i], pts1[j], apex, norm(cross(sub(pts1[j], pts1[i]), sub(apex, pts1[i]))), C('#4a3828')); }
      }
    }

    // ---- storefront / ground floor front detail (on the -z face)
    const shopIdx = ((r() * 32) | 0);
    const accent = C(theme.accent || '#d9b26a');
    const frameC = style === 'deco' ? C('#2e2a24') : style === 'modern' ? C('#202830') : C('#1d1a18');
    if (theme.store && r() < 0.92) {
      const shopW = w - 0.9, x0 = -shopW / 2, nBays = Math.max(1, Math.round(shopW / 3.4)), bayW = shopW / nBays;
      // sign board band above the shop windows
      const signY0 = groundH - 1.25, signY1 = groundH - 0.35;
      Lf.box(B.trim, 0, (signY0 + signY1) / 2, -0.17, w - 0.3, signY1 - signY0 + 0.14, 0.18, frameC);
      const uv = signUV(shopIdx), sA = Lf.p(x0, signY0, -0.27), sB = Lf.p(x0, signY1, -0.27), sC = Lf.p(x0 + shopW, signY1, -0.27), sD = Lf.p(x0 + shopW, signY0, -0.27);
      // sign faces -z: from the street looking at the front, left-to-right is -x..+x? use world uvs so text is not mirrored
      B.sign.quad(sA, sB, sC, sD, Lf.vec(0, 0, -1), [1, 1, 1], [[uv[2], uv[3]], [uv[4], uv[5]], [uv[6], uv[7]], [uv[0], uv[1]]]);
      // warm under-sign strip light
      Lf.box(B.marker, 0, signY0 - 0.08, -0.26, shopW * 0.92, 0.06, 0.06, accent);
      for (let k = 0; k < nBays; k++) {
        const bx0 = x0 + k * bayW + 0.12, bx1 = x0 + (k + 1) * bayW - 0.12, bw2 = bx1 - bx0;
        const isDoor = k === ((r() * nBays) | 0) || nBays === 1 && r() < 0.5;
        // frame
        Lf.box(B.trim, (bx0 + bx1) / 2, groundH / 2 - 0.4, -0.06, bw2 + 0.16, groundH - 1.45, 0.12, frameC);
        const gTop = isDoor ? 2.75 : groundH - 1.55, gBot = isDoor ? 0.05 : 0.62;
        // glass with per-shop lit colour
        const lit = r() < 0.72;
        const gcol = lit ? C(['#e2b46a', '#d9c08a', '#9fc2da', '#dc9f52', '#d4825e', '#a8c898'][((r() * 6) | 0)]).map((v) => v * 0.62) : C('#16222c');
        const gA = Lf.p(bx0 + 0.12, gBot, -0.135), gB = Lf.p(bx0 + 0.12, gTop, -0.135), gC = Lf.p(bx1 - 0.12, gTop, -0.135), gD = Lf.p(bx1 - 0.12, gBot, -0.135);
        B.glass.quad(gA, gB, gC, gD, Lf.vec(0, 0, -1), gcol);
        // mullions
        const mullN = Math.max(1, Math.round(bw2 / 1.6));
        for (let m = 1; m < mullN; m++) {
          const lx = bx0 + (bw2 * m) / mullN;
          Lf.box(B.trim, lx, (gBot + gTop) / 2, -0.145, 0.07, gTop - gBot, 0.07, frameC);
        }
        Lf.box(B.trim, (bx0 + bx1) / 2, gTop + 0.04, -0.145, bw2 - 0.1, 0.08, 0.08, frameC);
        if (!isDoor) Lf.box(B.trim, (bx0 + bx1) / 2, gBot + 0.95, -0.145, bw2 - 0.1, 0.06, 0.07, frameC);
        if (isDoor) {
          // door handle + step
          Lf.box(B.metal, bx1 - 0.35, 1.1, -0.18, 0.05, 0.36, 0.05, C('#c8c2b0'));
          Lf.box(B.trim, (bx0 + bx1) / 2, 0.06, -0.34, bw2 + 0.2, 0.12, 0.45, C('#7b7770'));
        } else {
          // display bulkhead
          Lf.box(B.trim, (bx0 + bx1) / 2, 0.32, -0.13, bw2 - 0.18, 0.62, 0.12, C(S.trim).map((v) => v * 0.55));
        }
      }
      // awning over the sidewalk for some shopfronts
      if (r() < 0.62) {
        const aCol = C(['#7a1f24', '#1f4a3a', '#1f3352', '#5a3a1f', '#3a1f4a', '#6a5a1f'][((r() * 6) | 0)]);
        const aw = w - 1.2, ay = groundH - 1.42, depth = 1.25, drop = 0.42;
        const p0 = Lf.p(-aw / 2, ay, -0.28), p1 = Lf.p(aw / 2, ay, -0.28), p2 = Lf.p(aw / 2, ay - drop, -0.28 - depth), p3 = Lf.p(-aw / 2, ay - drop, -0.28 - depth);
        const nrm = norm(cross(sub(p1, p0), sub(p3, p0)));
        B.prop.quad(p3, p2, p1, p0, nrm[1] < 0 ? nrm.map((v) => -v) : nrm, aCol);
        // valance strip
        const v0 = p3, v1 = p2; if (p2[1] < p3[1]) {}
        B.prop.quad([v1[0], v1[1] - 0.22, v1[2]], [v0[0], v0[1] - 0.22, v0[2]], v0, v1, Lf.vec(0, 0, -1), aCol.map((v) => v * 0.8));
      }
    } else {
      // residential entrance: recessed dark door + stoop + transom
      const doorX = (r() - 0.5) * w * 0.5;
      Lf.box(B.trim, doorX, 1.25, -0.06, 1.5, 2.5, 0.14, C(S.trim).map((v) => v * 0.8));
      Lf.box(B.trim, doorX, 1.15, -0.13, 1.05, 2.2, 0.08, C('#3a2a1e'));
      Lf.box(B.glass, doorX, 2.18, -0.14, 0.75, 0.32, 0.06, C('#ffd9a0'));
      Lf.box(B.trim, doorX, 0.12, -0.5, 1.8, 0.24, 0.8, C('#8a857c'));
      // ground-floor shop-style windows for non-store streets
      if (r() < 0.7) { const ww = Math.min(2.4, w * 0.3), wx = doorX > 0 ? -w * 0.24 : w * 0.24; Lf.box(B.trim, wx, 1.75, -0.13, ww + 0.18, 1.68, 0.05, C(S.trim)); Lf.box(B.glass, wx, 1.75, -0.165, ww, 1.5, 0.04, r() < 0.5 ? C('#e8c07a') : C('#22384c')); Lf.box(B.trim, wx, 1.75, -0.185, 0.06, 1.5, 0.03, C(S.trim).map((v) => v * 0.7)); Lf.box(B.trim, wx, 2.46, -0.185, ww + 0.1, 0.1, 0.05, C(S.trim)); Lf.box(B.trim, wx, 1.04, -0.185, ww + 0.1, 0.1, 0.06, C(S.trim).map((v) => v * 0.85)); }
    }

    // ---- bay windows (Victorian / Edwardian / Italianate): protruding closed boxes with facade texture
    if (style === 'victorian' || style === 'edwardian' || style === 'italianate') {
      const nBay = style === 'victorian' ? Math.max(1, Math.round(w / 5.5)) : (r() < 0.6 ? 1 : 0);
      for (let k = 0; k < nBay; k++) {
        const bw = Math.min(2.9, w / nBay - 1.0), bx = nBay === 1 ? (r() - 0.5) * (w - bw - 1.4) : -w / 2 + (k + 0.5) * (w / nBay), bd = 0.62;
        const y0 = groundH + 0.25, y1 = h - 0.85, bh = y1 - y0;
        if (bh < 2.2) continue;
        // closed box body
        Lf.box(B.trim, bx, y1 + 0.1, -bd / 2 - 0.02, bw + 0.2, 0.2, bd + 0.16, C(S.trim));
        Lf.box(B.trim, bx, y0 - 0.1, -bd / 2 - 0.02, bw + 0.2, 0.24, bd + 0.16, C(S.trim).map((v) => v * 0.9));
        const bx0 = bx - bw / 2, bx1 = bx + bw / 2;
        Lf.wallUV(wb, '-z', bx0, bx1, y0, y1, -bd, 0, Math.max(0.5, bw / tileW), 0, Math.max(0.25, bh / (tileH * floorH)), col);
        // side faces of the bay (short quads) use trim colour with glass strips
        for (const s of [-1, 1]) {
          const sxx = s < 0 ? bx0 : bx1;
          const q0 = Lf.p(sxx, y0, 0), q1 = Lf.p(sxx, y1, 0), q2 = Lf.p(sxx, y1, -bd), q3 = Lf.p(sxx, y0, -bd);
          B.trim.quad(s > 0 ? q1 : q0, s > 0 ? q0 : q1, s > 0 ? q3 : q2, s > 0 ? q2 : q3, Lf.vec(s, 0, 0), C(S.trim).map((v) => v * 0.9));
          // window glass on side
          const gy0 = y0 + bh * 0.18, gy1 = y0 + bh * 0.82;
          const g0 = Lf.p(sxx + s * 0.01, gy0, -0.12), g1 = Lf.p(sxx + s * 0.01, gy1, -0.12), g2 = Lf.p(sxx + s * 0.01, gy1, -bd + 0.12), g3 = Lf.p(sxx + s * 0.01, gy0, -bd + 0.12);
          B.glass.quad(s > 0 ? g1 : g0, s > 0 ? g0 : g1, s > 0 ? g3 : g2, s > 0 ? g2 : g3, Lf.vec(s, 0, 0), r() < 0.3 ? C('#ffd58a') : C('#1a2a3c'));
        }
        // top cap
        Lf.box(B.roof, bx, y1 + 0.24, -bd / 2 - 0.02, bw + 0.3, 0.1, bd + 0.3, roofC);
      }
    }
    // ---- fire escapes on brick / edwardian rows
    if ((style === 'brick' || style === 'edwardian') && h - groundH > 6 && r() < 0.6) {
      const fx = (r() - 0.5) * (w - 4.2), mc = C('#181b20'), N = Math.floor((h - groundH - 1.5) / floorH);
      for (let f = 0; f < N; f++) {
        const y = groundH + 1.6 + f * floorH;
        if (y > h - 1.2) break;
        Lf.box(B.metal, fx, y, -0.55, 3.4, 0.07, 1.0, mc); // platform
        for (const sx of [-1.7, 0, 1.7]) Lf.box(B.metal, fx + sx, y + 0.5, -1.02, 0.06, 1.0, 0.06, mc);
        Lf.box(B.metal, fx, y + 1.0, -1.02, 3.46, 0.06, 0.06, mc);
        Lf.box(B.metal, fx, y + 0.55, -1.02, 3.4, 0.04, 0.04, mc);
        if (f < N - 1) { // ladder rail
          for (const s of [-0.35, 0.35]) {
            const la = Lf.p(fx + s, y, -0.85), lb = Lf.p(fx + s + 0.5, y + floorH, -0.85);
            const seg = norm(cross(sub(lb, la), [0, 0, 1]));
            B.metal.quad([la[0] - seg[0] * 0.03, la[1], la[2] - seg[2] * 0.03], [lb[0] - seg[0] * 0.03, lb[1], lb[2] - seg[2] * 0.03], [lb[0] + seg[0] * 0.03, lb[1], lb[2] + seg[2] * 0.03], [la[0] + seg[0] * 0.03, la[1], la[2] + seg[2] * 0.03], norm(cross(sub(lb, la), [0, 0, 1])), mc);
          }
        }
      }
    }
    // ---- deco vertical piers on the front (adds rhythm to downtown facades)
    if (style === 'deco' || style === 'modern') {
      const np = Math.max(2, Math.round(w / 4.2));
      for (let i = 0; i <= np; i++) {
        const lx = -w / 2 + (w * i) / np;
        Lf.box(B.trim, lx, (groundH + h) / 2, -0.09, 0.42, h - groundH, 0.22, C(S.trim).map((v) => v * 0.92));
        if (i % 2 === 0) Lf.box(B.trim, lx, h + 0.85, -0.1, 0.5, 1.0, 0.34, C(S.trim));
      }
    }
    // string courses (sill bands) at each upper floor line, plus roof chimney and skylight
    if (style !== 'glass') {
      for (let f = 1; f <= floors; f++) {
        const yBand = groundH + f * floorH - 0.14;
        if (yBand < h - 0.5) Lf.box(B.trim, 0, yBand, -0.07, w + 0.04, 0.14, 0.12, C(S.trim).map((v) => v * 0.92));
        if (yBand < h - 0.5) Lf.box(B.trim, 0, yBand - 0.5, -0.05, w + 0.02, 0.1, 0.08, C(S.trim).map((v) => v * 0.84));
      }
    }
    if (r() < 0.6) {
      const chx = (r() - 0.5) * w * 0.6, chz = d * (0.55 + r() * 0.25), chH = 1.4 + r() * 1.0;
      Lf.box(B.trim, chx, h + chH / 2, chz, 0.8, chH, 0.8, C(tex.base).map((v) => v * 0.82));
      Lf.box(B.trim, chx, h + chH + 0.1, chz, 1.0, 0.18, 1.0, C('#5a564e'));
    }
    if (r() < 0.35) Lf.box(B.glass, (r() - 0.5) * w * 0.4, h + 0.3, d * (0.3 + r() * 0.3), 1.2, 0.5, 1.0, C('#2a3a4a'));
    // collider
    const hu = w / 2 + 0.35, hv = d / 2 + 0.35;
    const bax = nz, baz = -nx, bbx = nx, bbz = nz;
    const hx = Math.abs(bax) * hu + Math.abs(bbx) * hv, hz = Math.abs(baz) * hu + Math.abs(bbz) * hv;
    addBox(b.cx, b.cz, hx, hz, bax, baz, hu, hv);
  }

  // ================================================================ prop builders
  function L(x, y, z, sx, sy, sz) { return { x, y, z, sx, sy, sz }; }
  function wbox(bucket, x, y, z, sx, sy, sz, yaw, col, topCol) { new Local(x, y, z, Math.sin(yaw), Math.cos(yaw)).box(bucket, 0, 0, 0, sx, sy, sz, col, topCol); }
  function pole(mat, x, y, z, hgt, rad, col) { boxY(mat, x, y + hgt / 2, z, rad, hgt, rad, col); }
  function pole3(mat, p, rad, hgt, col) { boxY(mat, p[0], p[1] + hgt / 2, p[2], rad, hgt, rad, col); }
  function boxY(mat, x, y, z, sx, sy, sz, col) {
    const x0 = x - sx / 2, x1 = x + sx / 2, y0 = y - sy / 2, y1 = y + sy / 2, z0 = z - sz / 2, z1 = z + sz / 2;
    mat.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col);
    mat.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col);
    mat.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col);
    mat.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col);
    mat.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col);
    mat.quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0], col);
  }
  // thin square beam between two world points (lamp arm, wires)
  function arm(mat, b, p0, p1, rad, col) {
    const d = sub(p1, p0), len = Math.hypot(d[0], d[1], d[2]) || 1, ux = d[0] / len, uy = d[1] / len, uz = d[2] / len;
    const ref = Math.abs(uy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const s1 = norm(cross([ux, uy, uz], ref)), s2 = norm(cross([ux, uy, uz], s1));
    for (const [a, c] of [[s1, s2], [s2, s1]]) {
      for (const sg of [-1, 1]) {
        const m0 = [p0[0] + (a[0] + c[0] * sg) * rad, p0[1] + (a[1] + c[1] * sg) * rad, p0[2] + (a[2] + c[2] * sg) * rad];
        const m1 = [p1[0] + (a[0] + c[0] * sg) * rad, p1[1] + (a[1] + c[1] * sg) * rad, p1[2] + (a[2] + c[2] * sg) * rad];
        const n = norm(cross(a, [ux, uy, uz]));
        mat.quad(m0, m1, [m1[0] + c[0] * rad * 2 * sg, m1[1] + c[1] * rad * 2 * sg, m1[2] + c[2] * rad * 2 * sg], [m0[0] + c[0] * rad * 2 * sg, m0[1] + c[1] * rad * 2 * sg, m0[2] + c[2] * rad * 2 * sg], n, col);
      }
    }
  }
  function wireSeg(mat, p0, p1, wHalf, col) {
    const d = sub(p1, p0), l = Math.hypot(d[0], d[2]) || 1; const sx = -d[2] / l * wHalf, sz = d[0] / l * wHalf;
    const a = [p0[0] - sx, p0[1], p0[2] - sz], b = [p0[0] + sx, p0[1], p0[2] + sz], c = [p1[0] + sx, p1[1], p1[2] + sz], e = [p1[0] - sx, p1[1], p1[2] - sz];
    mat.quad(a, e, c, b, [0, 1, 0], col);
    mat.quad(e, a, b, c, [0, -1, 0], col);
  }
  // green street-name blade on a pole, text on both faces
  function signBlade(bucket, name, x, y, z, ux, uz, w, h) {
    const uv = nameUV(name), nx = -uz, nz = ux, hw = w / 2, hh = h / 2;
    for (const s of [1, -1]) {
      const ox = nx * 0.036 * s, oz = nz * 0.036 * s;
      const a = [x - nx * hw * s + ox, y - hh, z - nz * hw * s + oz], b = [x + nx * hw * s + ox, y - hh, z + nz * hw * s + oz];
      const c = [x + nx * hw * s + ox, y + hh, z + nz * hw * s + oz], d = [x - nx * hw * s + ox, y + hh, z - nz * hw * s + oz];
      const uvs = s > 0 ? [[uv[0], uv[1]], [uv[2], uv[3]], [uv[4], uv[5]], [uv[6], uv[7]]] : [[uv[2], uv[3]], [uv[0], uv[1]], [uv[6], uv[7]], [uv[4], uv[5]]];
      bucket.quad(a, b, c, d, [nx * s, 0, nz * s], [1, 1, 1], uvs);
    }
    // thin blade border / clamping bracket
    wbox(B.metal, x, y, z, 0.06, h + 0.06, 0.06, 0, C('#2a2d33'));
  }
  function hydrant(mat, x, y, z, red, capC) {
    boxY(mat, x, y + 0.32, z, 0.26, 0.64, 0.26, red);
    boxY(mat, x, y + 0.68, z, 0.32, 0.1, 0.32, red);
    boxY(mat, x, y + 0.82, z, 0.2, 0.2, 0.2, capC);
    boxY(mat, x, y + 0.92, z, 0.1, 0.08, 0.1, capC);
    boxY(mat, x + 0.17, y + 0.5, z, 0.1, 0.16, 0.16, capC);
    boxY(mat, x - 0.17, y + 0.5, z, 0.1, 0.16, 0.16, capC);
    boxY(mat, x, y + 0.5, z + 0.17, 0.16, 0.16, 0.1, capC);
  }
  // low-poly walking person: legs in stride, torso/jacket, arms, head, hair. ~30 tris.
  function person(b, x, y, z, yaw, r) {
    const skin = C(SKIN[(r() * SKIN.length) | 0]), top = C(CLOTH[(r() * CLOTH.length) | 0]), pants = C(PANTS[(r() * PANTS.length) | 0]), hairC = C(['#14100c', '#3a2a1a', '#666', '#a07040'][(r() * 4) | 0]);
    const nx = Math.sin(yaw), nz = Math.cos(yaw), h = 1.62 + r() * 0.2;
    const Lp = new Local(x, y, z, nx, nz);
    // legs: one forward, one back (walking stride)
    Lp.box(b.people, 0.11, 0.42, 0.1, 0.16, 0.84, 0.18, pants);
    Lp.box(b.people, -0.11, 0.42, -0.14, 0.16, 0.84, 0.18, pants);
    Lp.box(b.people, 0.11, 0.04, 0.14, 0.17, 0.08, 0.3, C('#16161a'));
    Lp.box(b.people, -0.11, 0.04, -0.1, 0.17, 0.08, 0.3, C('#16161a'));
    // torso / jacket
    Lp.box(b.people, 0, h * 0.7, 0, 0.46, h * 0.36, 0.28, top);
    // arms swinging opposite to legs
    Lp.box(b.people, 0.3, h * 0.68, -0.08, 0.12, h * 0.34, 0.14, top);
    Lp.box(b.people, -0.3, h * 0.68, 0.1, 0.12, h * 0.34, 0.14, top);
    Lp.box(b.people, 0.3, h * 0.52, -0.14, 0.1, 0.12, 0.1, skin);
    Lp.box(b.people, -0.3, h * 0.52, 0.16, 0.1, 0.12, 0.1, skin);
    // head + hair
    Lp.box(b.people, 0, h * 0.92, 0, 0.22, 0.25, 0.23, skin);
    Lp.box(b.people, 0, h * 0.97, -0.02, 0.24, 0.16, 0.25, hairC);
  }
  // lumpy low-poly foliage mound shared by trees, shrubs and hedges (triangles, vertex colours)
  function pushBlob(bucket, cx, cy, cz, rad, ys, col, r, rings, segs) {
    const pts = [];
    for (let ry = 0; ry <= rings; ry++) {
      const phi = (ry / rings) * Math.PI, row = [];
      for (let s = 0; s < segs; s++) {
        const th2 = (s / segs) * Math.PI * 2, wob = 0.82 + r() * 0.36;
        row.push([cx + Math.sin(phi) * Math.cos(th2) * rad * wob, cy + Math.cos(phi) * rad * ys * wob, cz + Math.sin(phi) * Math.sin(th2) * rad * wob]);
      }
      pts.push(row);
    }
    for (let ry = 0; ry < rings; ry++) for (let s = 0; s < segs; s++) {
      const s2 = (s + 1) % segs, a = pts[ry][s], b2 = pts[ry][s2], c = pts[ry + 1][s2], d2 = pts[ry + 1][s];
      const shade = 0.82 + r() * 0.32;
      if (ry > 0) { const n = norm(cross(sub(b2, a), sub(c, a))); bucket.tri(a, b2, c, n, col.map((v) => v * shade)); }
      if (ry < rings - 1) { const n = norm(cross(sub(c, a), sub(d2, a))); bucket.tri(a, c, d2, n, col.map((v) => v * shade)); }
    }
  }
  // small crossed-quad petal cluster (flowers on shrubs, beds and blossom trees)
  function flowerHead(x, y, z, size, col, r) {
    const a = r() * Math.PI, dx0 = Math.cos(a), dz0 = Math.sin(a);
    for (const [dx, dz] of [[dx0, dz0], [-dz0, dx0]]) {
      const p0 = [x - dx * size, y, z - dz * size], p1 = [x + dx * size, y, z + dz * size];
      const p2 = [x + dx * size, y + size * 1.5, z + dz * size], p3 = [x - dx * size, y + size * 1.5, z - dz * size];
      B.foliage.quad(p0, p1, p2, p3, [0, 1, 0], col);
    }
  }
  // street tree: species-specific trunk, canopy shape, height, spread and optional blossom
  function addTree(B, x, gy, z, hgt, sc, r, sp) {
    sp = sp || SPECIES.linden;
    const bark = C(sp.trunk), pal = sp.colors.map((h) => C(h));
    const g0 = pal[(r() * pal.length) | 0];
    const tr = 0.15 * sc * (sp.trunkR || 1), th = hgt * (sp.trunkFrac || 0.5);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2, a2 = ((i + 1) / 4) * Math.PI * 2;
      const p0 = [x + Math.cos(a) * tr, gy, z + Math.sin(a) * tr], p1 = [x + Math.cos(a2) * tr, gy, z + Math.sin(a2) * tr];
      const p2 = [x + Math.cos(a2) * tr * 0.7, gy + th, z + Math.sin(a2) * tr * 0.7], p3 = [x + Math.cos(a) * tr * 0.7, gy + th, z + Math.sin(a) * tr * 0.7];
      const n = norm(cross(sub(p1, p0), [0, 1, 0])); B.bark.quad(p0, p1, p2, p3, n, bark);
    }
    const topY = gy + hgt;
    const spread = sp.spread || 1, ys = sp.yScale || 0.85;
    const nBlob = sp.blobs + ((r() * 2) | 0);
    const mainR = (1.45 + r() * 0.35) * sc * spread;
    pushBlob(B.foliage, x, topY - 0.25 * sc, z, mainR, ys, g0, r, 3, 7);
    for (let k = 1; k < nBlob; k++) {
      const ang = r() * Math.PI * 2, rr = (0.72 + r() * 0.58) * sc * spread;
      const up = (k === 1 ? 0.22 : -0.3 - r() * 0.42) * sc;
      const br = (0.68 + r() * 0.42) * sc * spread;
      const col = pal[((r() * pal.length) | 0)].map((v) => v * (0.88 + r() * 0.24));
      pushBlob(B.foliage, x + Math.cos(ang) * rr, topY + up, z + Math.sin(ang) * rr, br, ys * (0.9 + r() * 0.2), col, r, 3, 6);
    }
    if (sp.blossom) {
      const bc = C(sp.blossom), n = 5 + ((r() * 6) | 0);
      for (let k = 0; k < n; k++) {
        const ang = r() * Math.PI * 2, rad = (0.3 + r() * 0.85) * sc * spread;
        flowerHead(x + Math.cos(ang) * rad, topY + (r() - 0.35) * sc, z + Math.sin(ang) * rad, 0.1 + r() * 0.07, bc.map((v) => v * (0.85 + r() * 0.3)), r);
      }
    }
  }
  // low shrub mound, optionally with flower heads
  function addShrub(x, gy, z, r, info, sc, withFlowers) {
    sc = sc || 1;
    const rad = (0.42 + r() * 0.36) * sc, hgt = (0.34 + r() * 0.4) * sc;
    const col = C(SHRUB_COLS[(r() * SHRUB_COLS.length) | 0]);
    pushBlob(B.foliage, x, gy + hgt * 0.5, z, rad, 0.82, col, r, 2, 6);
    if (r() < 0.65) pushBlob(B.foliage, x + (r() - 0.5) * rad * 1.5, gy + hgt * 0.42, z + (r() - 0.5) * rad * 1.5, rad * (0.55 + r() * 0.25), 0.8, col.map((v) => v * (0.86 + r() * 0.3)), r, 2, 5);
    if (withFlowers) {
      const n = 3 + ((r() * 4) | 0);
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2, rr = r() * rad * 0.7;
        flowerHead(x + Math.cos(a) * rr, gy + hgt * (0.55 + r() * 0.35), z + Math.sin(a) * rr, 0.06 + r() * 0.045, C(FLOWER_COLS[(r() * FLOWER_COLS.length) | 0]), r);
      }
    }
    report.shrubs++; if (info) info.shrubs++;
  }
  // clump of leafy stems with crossed-quad flower heads
  function addFlowerClump(x, gy, z, r, info) {
    const n = 2 + ((r() * 3) | 0);
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, rr = r() * 0.24;
      const fx = x + Math.cos(a) * rr, fz = z + Math.sin(a) * rr;
      const fh = 0.16 + r() * 0.26, fs = 0.075 + r() * 0.05;
      const col = C(FLOWER_COLS[(r() * FLOWER_COLS.length) | 0]);
      const leaf = C(SHRUB_COLS[(r() * SHRUB_COLS.length) | 0]);
      for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const p0 = [fx - dx * 0.13, gy + 0.02, fz - dz * 0.13], p1 = [fx + dx * 0.13, gy + 0.02, fz + dz * 0.13];
        B.foliage.quad(p0, p1, [p1[0], gy + 0.16 + r() * 0.08, p1[2]], [p0[0], gy + 0.16 + r() * 0.08, p0[2]], [0, 1, 0], leaf);
      }
      flowerHead(fx, gy + fh, fz, fs, col, r);
    }
    report.flowers++; if (info) info.flowers++;
  }
  // small soil bed with edging, flower clumps and an occasional shrub
  function addFlowerBed(cx, cz, ux, uz, nxS, nzS, wAlong, dDeep, r, info) {
    const gy = terrainHeight(cx, cz); if (gy < 0.6) return;
    const yaw = Math.atan2(nxS, nzS);
    const y = gy + 0.03;
    wbox(B.decal, cx, y, cz, wAlong, 0.04, dDeep, yaw, C('#322619'));
    wbox(B.prop, cx, gy + 0.07, cz, wAlong + 0.08, 0.14, 0.09, yaw, C('#8a8274'));
    const ptA = (du, dv) => { const px = cx + ux * du + nxS * dv, pz = cz + uz * du + nzS * dv; return [px, terrainHeight(px, pz) + 0.04, pz]; };
    // front edging rail (kerb side of the bed)
    for (const s of [-1, 1]) B.prop.quad(ptA(-wAlong / 2, s * dDeep / 2), ptA(wAlong / 2, s * dDeep / 2), [ptA(wAlong / 2, s * dDeep / 2)[0], gy + 0.14, ptA(wAlong / 2, s * dDeep / 2)[2]], [ptA(-wAlong / 2, s * dDeep / 2)[0], gy + 0.14, ptA(-wAlong / 2, s * dDeep / 2)[2]], [0, 1, 0], C('#8a8274'));
    const nClump = Math.max(2, Math.round(wAlong * 1.6 + r() * 1.5));
    for (let k = 0; k < nClump; k++) {
      const du = (r() - 0.5) * (wAlong - 0.35), dv = (r() - 0.5) * (dDeep - 0.3);
      addFlowerClump(cx + ux * du + nxS * dv, gy + 0.02, cz + uz * du + nzS * dv, r, info);
    }
    if (r() < 0.45 + dDeep * 0.3) {
      const du = (r() - 0.5) * (wAlong - 0.6), dv = (r() - 0.5) * (dDeep - 0.35);
      addShrub(cx + ux * du + nxS * dv, gy + 0.02, cz + uz * du + nzS * dv, r, info, 0.72 + r() * 0.35, r() < 0.4);
    }
    report.flowerBeds++; if (info) info.flowerBeds++;
  }
  // raised planter box against a building base, planted with flowers or a small shrub
  function addPlanter(cx, cz, ux, uz, nxS, nzS, wAlong, r, info, withFlowers) {
    const gy = terrainHeight(cx, cz); if (gy < 0.6) return;
    const yaw = Math.atan2(nxS, nzS);
    const wood = C(['#5a4634', '#4a3a2c', '#6a5442'][(r() * 3) | 0]);
    wbox(B.prop, cx, gy + 0.19, cz, wAlong, 0.38, 0.5, yaw, wood, wood.map((v) => v * 1.15));
    wbox(B.decal, cx, gy + 0.385, cz, wAlong - 0.14, 0.02, 0.36, yaw, C('#322619'));
    const n = withFlowers ? 2 + ((r() * 2) | 0) : 1;
    for (let k = 0; k < n; k++) {
      const du = (r() - 0.5) * (wAlong - 0.45);
      const px = cx + ux * du, pz = cz + uz * du;
      if (withFlowers) addFlowerClump(px, gy + 0.39, pz, r, info);
      else addShrub(px, gy + 0.38, pz, r, info, 0.55 + r() * 0.25, r() < 0.4);
    }
    report.flowerBeds++; if (info) info.flowerBeds++;
  }

  // ================================================================ parked cars
  function probeGlb(cb) {
    if (carProbe.done) { cb(carProbe.ok); return; }
    carProbe.done = true;
    // Probe quietly (no console error) whether the owner's GLB data scripts are present in this checkout.
    const key = CAR_KEYS[0];
    if (typeof window !== 'undefined' && window.SFU_CARMODELS && window.SFU_CARMODELS[key]) { carProbe.ok = true; cb(true); return; }
    const s = document.createElement('script');
    s.src = new URL('public/models/cars/data/' + key + '.js', document.baseURI).href; s.async = true;
    s.onload = () => { carProbe.ok = !!(window.SFU_CARMODELS && window.SFU_CARMODELS[key]); cb(carProbe.ok); };
    s.onerror = () => { carProbe.ok = false; cb(false); };
    document.head.appendChild(s);
  }
  function mergeTrafficCar(group) {
    // Merge every mesh of a buildTrafficCar() group into one vertex-coloured geometry (1 draw call per parked car).
    group.updateMatrixWorld(true);
    const pos = [], nor = [], colArr = [], uv = [], idx = []; let base = 0;
    const c = new THREE.Color();
    group.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      if (!p) return;
      const m = o.matrixWorld, me = m.elements;
      c.copy(o.material.color || new THREE.Color(0x888888));
      const col = o.material.emissive && o.material.emissiveIntensity > 0.4 ? [Math.min(1, c.r + 0.4), Math.min(1, c.g + 0.4), Math.min(1, c.b + 0.4)] : [c.r, c.g, c.b];
      for (let i = 0; i < p.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
        const nv = n ? new THREE.Vector3().fromBufferAttribute(n, i) : new THREE.Vector3(0, 1, 0);
        const nn = new THREE.Vector3(nv.x * me[0] + nv.y * me[4] + nv.z * me[8], nv.x * me[1] + nv.y * me[5] + nv.z * me[9], nv.x * me[2] + nv.y * me[6] + nv.z * me[10]).normalize();
        nor.push(nn.x, nn.y, nn.z); colArr.push(col[0], col[1], col[2]); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base); else for (let i = 0; i < p.count; i++) idx.push(i + base);
      base += p.count;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    return geo;
  }
  function addParked(x, y, z, yaw, r) {
    const slot = carPlaceholders.length;
    carPlaceholders.push({ x, y, z, yaw, seed: (r() * 1e9) | 0 });
    // fallback merged parked car (replaced by real GLB clones when the owner's models are present)
    const src = buildTrafficCar(slot % 9, slot % 4 === 3 ? 1 : 0);
    const geo = mergeTrafficCar(src);
    if (!fallbackMat) fallbackMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.42, envMapIntensity: 1.0 });
    const mesh = new THREE.Mesh(geo, fallbackMat);
    mesh.position.set(x, y, z); mesh.rotation.y = yaw; mesh.castShadow = true;
    mesh.userData = { parked: true };
    parkedGroup.add(mesh);
  }
  function placeGlbCars(ok) {
    if (!ok) return;
    // Load each model once; on load, clone it for the matching parked slots and hide the fallback mesh.
    const keys = CAR_KEYS.slice(0, 6);
    const perKey = Math.ceil(carPlaceholders.length / keys.length) || 1;
    keys.forEach((key, ki) => {
      const slots = carPlaceholders.filter((_, i) => i % keys.length === ki);
      if (!slots.length) return;
      const spec = modelSpec(Object.keys({ kite: 1, kaze: 1, bayline: 1, aurelia: 1, rivian: 1, vortex: 1, tesla: 1, phantom: 1, ferrari: 1 }).find((id) => (modelSpec(id) || {}).key === key)) || {};
      getModel(key, (template) => {
        if (!template) return;
        const src = template;
        // measure the template bounding box without Box3 (not exported by the three shim)
        src.updateMatrixWorld(true);
        const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], vv = new THREE.Vector3();
        src.traverse((o) => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i += 2) { vv.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); mn[0] = Math.min(mn[0], vv.x); mn[1] = Math.min(mn[1], vv.y); mn[2] = Math.min(mn[2], vv.z); mx[0] = Math.max(mx[0], vv.x); mx[1] = Math.max(mx[1], vv.y); mx[2] = Math.max(mx[2], vv.z); } });
        const size = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], ctr = [(mx[0] + mn[0]) / 2, (mx[1] + mn[1]) / 2, (mx[2] + mn[2]) / 2];
        const targetLen = spec.length || 4.4; const sc = targetLen / Math.max(0.5, size[2] || size[0]);
        slots.forEach((s) => {
          const real = src.clone(true);
          const holder = new THREE.Group();
          real.position.set(-ctr[0], -mn[1], -ctr[2]);
          holder.add(real);
          holder.scale.setScalar(sc); holder.position.set(s.x, s.y, s.z); holder.rotation.y = s.yaw;
          parkedGroup.add(holder);
          const fb = parkedGroup.children.find((m) => m.userData && m.userData.parked && Math.abs(m.position.x - s.x) < 0.01 && Math.abs(m.position.z - s.z) < 0.01);
          if (fb) fb.visible = false;
        });
        report.parkedGlb = (report.parkedGlb || 0) + slots.length;
      });
    });
  }
  probeGlb((ok) => { setTimeout(() => placeGlbCars(ok), 0); });

  // ================================================================ meshes
  const add = (bucket, mat, layer) => { if (!bucket.p.length) return null; const m = bucket.mesh(mat); m.castShadow = false; m.receiveShadow = true; if (layer) m.layers.set(layer); root.add(m); return m; };
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.85, metalness: 0.05 }, o));
  for (const key of Object.keys(B.wall)) {
    const [style, vstr] = key.split(':'), tex = facadeTextures(style, +vstr);
    const mat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.emissiveMap, emissive: new THREE.Color(0xffffff), emissiveIntensity: 1.0, vertexColors: true, roughness: style === 'glass' || style === 'modern' ? 0.4 : 0.86, metalness: style === 'glass' || style === 'modern' ? 0.25 : 0.04 });
    add(B.wall[key], mat, 0);
  }
  add(B.trim, std({ roughness: 0.82 }));
  add(B.roof, std({ roughness: 0.9 }));
  add(B.metal, std({ roughness: 0.5, metalness: 0.65 }));
  add(B.prop, std({ roughness: 0.72, metalness: 0.1 }));
  add(B.concrete, std({ roughness: 0.93 }));
  add(B.bark, std({ roughness: 0.95 }));
  add(B.foliage, std({ roughness: 0.88, side: THREE.DoubleSide }));
  add(B.wire, new THREE.MeshBasicMaterial({ vertexColors: true }));
  add(B.paint, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  add(B.marker, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 1);
  add(B.lamp, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 1);
  add(B.glass, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }));
  add(B.sign, new THREE.MeshBasicMaterial({ map: signAtlas(), vertexColors: true, toneMapped: true, side: THREE.DoubleSide }), 0);
  add(B.name, new THREE.MeshBasicMaterial({ map: nameAtlas(), vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), 0);
  add(B.decal, std({ roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  add(B.people, std({ roughness: 0.8 }));
  if (parkedGroup.children.length) root.add(parkedGroup);

  scene.add(root);
  report.streets = [...streetReport.values()].sort((a, b) => b.buildings - a.buildings);
  // every building must have a road, driveway or path to its door: measure front door to nearest road kerb
  let noAccess = 0;
  for (const [fx, fz, ux, uz, nx, nz, hw, ax0, az0] of accessList) {
    // distance from the front door to its street kerb, measured square to the road centreline
    const lat = Math.abs((fx - ax0) * nx + (fz - az0) * nz) - hw;
    if (lat > WALK_W + 1.2) noAccess++;
  }
  report.accessChecked = accessList.length; report.noAccess = noAccess;
  return { root, streets: report.streets, report };
}
