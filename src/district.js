// SF Underground - HERO CORE district geometry (compact, ~700 m across).
// Replaces the old plain building boxes inside CORE_HALF with a real SF street wall:
// 20+ archetypes, deterministic RNG, varied storefronts, street props, road markings.
// Called from sfworld; does NOT expand the 3 km core and does NOT touch existing exports.

import * as THREE from './three.js';
// local copy of herocore.inCore so there is no circular import
export function inCore(x, z) {
  return Math.abs(x) <= CORE_HALF && Math.abs(z) <= CORE_HALF;
}

export const CORE_HALF = 350;

// ---- deterministic RNG (mulberry-ish, same family as herocore.createRng)
export function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// RNG object with helpers, mirroring herocore.buildDistrict's rnd.
export function makeRng(seed) {
  const r = createRng(seed);
  return {
    next: () => r(),
    range: (a, b) => a + r() * (b - a),
    bool: (p) => r() < p,
    int: (a, b) => a + ((r() * (b - a + 1)) | 0),
    pick: (arr) => arr[(r() * arr.length) | 0],
    sample: (arr, n) => {
      // deterministic reservoir-ish shuffle slice
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = (r() * (i + 1)) | 0;
        const t = out[i]; out[i] = out[j]; out[j] = t;
      }
      return out.slice(0, Math.min(n, out.length));
    },
  };
}

// ---- palette helpers
const PALETTES = {
  brick: ['#7a4331', '#643829', '#8a523c', '#5e3527', '#90543a'],
  stone: ['#8a8275', '#6f675c', '#9a9080', '#7c7466', '#a89e8d'],
  glass: ['#122236', '#0c1a2b', '#182c4c', '#0a1726', '#1f3a5a'],
  panel: ['#343c48', '#272e38', '#3f4956', '#2a323d', '#4a5462'],
  warmwood: ['#6b4a3a', '#7a5644', '#5a3d30', '#86604a', '#4e3528'],
  whitewash: ['#e6e2d6', '#d8d2c2', '#f0ece0', '#cbbda9', '#ece7d8'],
};

function facadeColor(kind, variant) {
  const pal = PALETTES[kind] || PALETTES.stone;
  return pal[(variant % pal.length + pal.length) % pal.length];
}

// ---- storefront sign names by trade
const SIGN_NAMES = {
  bar: ['BAR', 'PUB', 'TAPROOM', 'LIQUOR', 'PATIO'],
  cafe: ['CAFE', 'ESPRESSO', 'BAKERY', 'COUNTER', 'BREW'],
  taqueria: ['TAQUERIA', 'TACOS', 'EL PALACE', 'TORTA', 'MEXICAN'],
  pho: ['PHO', 'VIETNAMESE', 'BUN BO', 'NOODLES', 'BENH'],
  sushi: ['SUSHI', 'JAPANESE', 'DRAGON GATE', 'KARAOKE', 'RAMEN'],
  records: ['RECORDS', 'VINYL', 'MUSICS', 'DIGITAL', 'DJ'],
  books: ['BOOKS', 'BOOKSHOP', 'PAPER', 'PRESS', 'ZINES'],
  deli: ['DELI', 'MARKET', 'PROVISIONS', 'GROCERY', 'SNACKS'],
  laundromat: ['LAUNDRY', 'WASH', 'DRY CLEAN', 'FATES', 'CENTER'],
  tattoo: ['TATTOO', 'INK', 'STUDIO', 'PIERCING', 'ART'],
  diner: ['DINER', 'GRILL', 'LUNCH', 'CAFE', 'COFFEE'],
  barber: ['BARBER', 'CUTS', 'HAIR', 'SALON', 'CUT'],
  smoke: ['CIGARS', 'TOBACCO', 'SHOP', 'STORE', 'BOX'],
  liquor: ['LIQUOR', 'BEER', 'WINE', 'BOTTLE', 'STORE'],
  news: ['NEWS', 'STAND', 'PAPER', 'COPIER', 'CELL'],
  bodega: ['BODEGA', 'STORE', 'MARKET', 'GOURMET', 'SNACKS'],
};

const TRADES = Object.keys(SIGN_NAMES);
const TRADE_PALETTES = {
  bar: ['#19e3ff', '#ff3bd4', '#ffb347', '#7dff5a', '#c79bff', '#ff5555'],
  cafe: ['#7dff5a', '#ffe58a', '#19e3ff', '#c79bff', '#ffb347'],
  taqueria: ['#ff3bd4', '#ffb347', '#19e3ff', '#7dff5a', '#c79bff'],
  pho: ['#7dff5a', '#ffb347', '#19e3ff', '#ffe58a'],
  sushi: ['#ff3bd4', '#19e3ff', '#ffb347', '#c79bff', '#7dff5a'],
  records: ['#c79bff', '#ff3bd4', '#19e3ff', '#ffb347', '#7dff5a'],
  books: ['#7dff5a', '#ffe58a', '#c79bff', '#ffb347', '#19e3ff'],
  deli: ['#19e3ff', '#7dff5a', '#ffe58a', '#c79bff', '#ffb347'],
  laundromat: ['#ffb347', '#7dff5a', '#19e3ff', '#c79bff'],
  tattoo: ['#ff3bd4', '#ff5555', '#c79bff', '#19e3ff', '#7dff5a'],
  diner: ['#ffe58a', '#7dff5a', '#19e3ff', '#ffb347', '#c79bff'],
  barber: ['#ffb347', '#ffe58a', '#19e3ff', '#7dff5a', '#c79bff'],
  smoke: ['#c79bff', '#ff3bd4', '#7dff5a', '#19e3ff', '#ffb347'],
  liquor: ['#ff3bd4', '#19e3ff', '#7dff5a', '#ffb347', '#c79bff'],
  news: ['#19e3ff', '#7dff5a', '#ffb347', '#c79bff'],
  bodega: ['#ffb347', '#19e3ff', '#7dff5a', '#c79bff', '#ff3bd4'],
};

// ---- canvas texture helpers (procedural, no external fetch)
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function textTexture(text, palette, w = 512, h = 128, opts = {}) {
  const { bg = '#0a0c12', glow = true, glowSize = 28, fontSize = 76, font = '900 "Arial Black", Impact, sans-serif' } = opts;
  const { ctx, canvas } = makeCanvas(w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const col = palette[(Math.random() * palette.length) | 0];
  if (glow) {
    ctx.shadowColor = col; ctx.shadowBlur = glowSize;
  }
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = col;
  ctx.font = fontSize + 'px ' + font;
  ctx.fillText(text, w / 2, h / 2, w - 40);
  if (glow) {
    ctx.shadowBlur = 6; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.globalAlpha = 0.65;
    ctx.fillText(text, w / 2, h / 2, w - 40);
    ctx.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function awningTexture(colors, w = 256, h = 64) {
  const { ctx, canvas } = makeCanvas(w, h);
  const stripe = w / (colors.length * 2);
  for (let i = 0; i < colors.length * 2; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(i * stripe, 0, stripe, h);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < colors.length * 2; i++) ctx.strokeRect(i * stripe, 0, stripe, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glassWindowTexture(w = 256, h = 256, opts = {}) {
  const { rows = 3, cols = 4, warm = true, frameColor = '#222831', glassColor = '#0b1422' } = opts;
  const { ctx, canvas } = makeCanvas(w, h);
  ctx.fillStyle = glassColor; ctx.fillRect(0, 0, w, h);
  const cw = w / cols, ch = h / rows;
  const pal = warm ? ['#ffc470', '#ffd09a', '#ffb964', '#fff0cf'] : ['#bcdcff', '#d8eeff', '#9fd0ff', '#e8f3ff'];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = c * cw + cw * 0.08, py = r * ch + ch * 0.08;
      const pw = cw * 0.84, ph = ch * 0.84;
      const lit = Math.random() < 0.62;
      ctx.fillStyle = lit ? pal[(Math.random() * pal.length) | 0] : '#070b12';
      ctx.fillRect(px, py, pw, ph);
      if (lit) {
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(px + pw * 0.06, py + ph * 0.06, pw * 0.22, ph * 0.22);
        // dirt on glass
        ctx.fillStyle = 'rgba(120,100,80,0.08)'; ctx.fillRect(px + pw * 0.1, py + ph * 0.7, pw * 0.3, ph * 0.2);
      }
    }
  }
  ctx.strokeStyle = frameColor; ctx.lineWidth = 2.5;
  for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * ch); ctx.lineTo(w, r * ch); ctx.stroke(); }
  for (let c = 0; c <= cols; c++) { ctx.beginPath(); ctx.moveTo(c * cw, 0); ctx.lineTo(c * cw, h); ctx.stroke(); }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Procedural normal map from a canvas texture (simple height-to-normal via Sobel-like gradient)
function makeNormalMapFromCanvas(canvas, strength = 1.5) {
  const w = canvas.width, h = canvas.height;
  const src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const dst = new Uint8Array(w * h * 4);
  const idx = (x, y) => (y * w + x) * 4;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = src[idx(Math.max(0, x - 1), Math.max(0, y - 1))];
      const t = src[idx(x, Math.max(0, y - 1))];
      const tr = src[idx(Math.min(w - 1, x + 1), Math.max(0, y - 1))];
      const l = src[idx(Math.max(0, x - 1), y)];
      const r = src[idx(Math.min(w - 1, x + 1), y)];
      const bl = src[idx(Math.max(0, x - 1), Math.min(h - 1, y + 1))];
      const b = src[idx(x, Math.min(h - 1, y + 1))];
      const br = src[idx(Math.min(w - 1, x + 1), Math.min(h - 1, y + 1))];
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      const nx = dx * strength / 255;
      const ny = dy * strength / 255;
      const nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      dst[idx(x, y)] = (nx / len * 0.5 + 0.5) * 255;
      dst[idx(x, y) + 1] = (ny / len * 0.5 + 0.5) * 255;
      dst[idx(x, y) + 2] = (nz / len * 0.5 + 0.5) * 255;
      dst[idx(x, y) + 3] = 255;
    }
  }
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w; outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  const imageData = outCtx.createImageData(w, h);
  imageData.data.set(dst);
  outCtx.putImageData(imageData, 0, 0);
  const t = new THREE.CanvasTexture(outCanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Procedural roughness map from grime/weathering distribution
function makeRoughnessMap(kind, variant, w = 512, h = 512) {
  const col = facadeColor(kind, variant);
  const { canvas, ctx } = makeCanvas(w, h);
  const baseRough = (kind === 'glass') ? 0.3 : 0.7;
  const imageData = ctx.createImageData(w, h);
  const data = imageData.data;
  for (let i = 0; i < w * h; i++) {
    const x = (i % w) / w, y = (Math.floor(i / w) / h);
    let v = baseRough;
    // grime spots increase roughness
    const gx = Math.random() * w, gy = Math.random() * h;
    const dist = Math.hypot(x * w - gx, y * h - gy);
    if (dist < 5 + Math.random() * 10) v += 0.15 * (1 - dist / 15);
    // streaks on brick/stone
    if (kind === 'brick' || kind === 'stone') {
      if (Math.random() < 0.02) v += 0.2;
    }
    // window areas are smoother
    const cw = w / 4, ch = h / 4;
    const cx = (i % w) % cw, cy = Math.floor((i % w) / cw) % ch;
    if (cx > cw * 0.1 && cx < cw * 0.9 && cy > ch * 0.1 && cy < ch * 0.9) {
      v = Math.min(v, 0.4);
    }
    const byte = Math.max(0, Math.min(1, v)) * 255;
    data[i * 4] = byte;
    data[i * 4 + 1] = byte;
    data[i * 4 + 2] = byte;
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Roughness map from a canvas (convert luminance to roughness)
function makeRoughnessMapFromCanvas(canvas) {
  const w = canvas.width, h = canvas.height;
  const { ctx: outCtx, canvas: outCanvas } = makeCanvas(w, h);
  const src = canvas.getContext('2d').getImageData(0, 0, w, h);
  const dst = outCtx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const r = src.data[i * 4], g = src.data[i * 4 + 1], b = src.data[i * 4 + 2];
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    // Darker areas = rougher, lighter = smoother
    const roughness = 0.3 + lum * 0.6;
    const byte = roughness * 255;
    dst.data[i * 4] = byte;
    dst.data[i * 4 + 1] = byte;
    dst.data[i * 4 + 2] = byte;
    dst.data[i * 4 + 3] = 255;
  }
  outCtx.putImageData(dst, 0, 0);
  const t = new THREE.CanvasTexture(outCanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Procedural asphalt texture with tire marks, cracks, oil stains, patches
function makeAsphaltTexture(w = 1024, h = 1024) {
  const { canvas, ctx } = makeCanvas(w, h);
  // Base asphalt color (dark grey)
  ctx.fillStyle = '#1a1e24';
  ctx.fillRect(0, 0, w, h);
  
  // Noise/grain for texture
  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const v = 25 + Math.random() * 50;
    ctx.fillStyle = `rgba(${v},${v},${v + 5},0.4)`;
    ctx.fillRect(x, y, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  
  // Fine aggregate texture (small dots)
  for (let i = 0; i < 5000; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const size = 0.5 + Math.random() * 2;
    const bright = 50 + Math.random() * 60;
    ctx.fillStyle = `rgba(${bright},${bright},${bright + 10},0.5)`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // Tire marks (dark streaks along the road direction - horizontal)
  for (let i = 0; i < 15; i++) {
    const y = Math.random() * h;
    const len = 150 + Math.random() * 400;
    const x = Math.random() * (w - len);
    const alpha = 0.2 + Math.random() * 0.3;
    ctx.strokeStyle = `rgba(5,5,10,${alpha})`;
    ctx.lineWidth = 4 + Math.random() * 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 30);
    ctx.stroke();
  }
  
  // Tire marks (vertical direction too)
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * w;
    const len = 100 + Math.random() * 300;
    const y = Math.random() * (h - len);
    const alpha = 0.15 + Math.random() * 0.25;
    ctx.strokeStyle = `rgba(5,5,10,${alpha})`;
    ctx.lineWidth = 3 + Math.random() * 8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 20, y + len);
    ctx.stroke();
  }
  
  // Cracks (thin jagged lines)
  for (let i = 0; i < 25; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const segments = 3 + Math.floor(Math.random() * 6);
    ctx.strokeStyle = `rgba(0,0,0,${0.3 + Math.random() * 0.4})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    let cx = x, cy = y;
    for (let s = 0; s < segments; s++) {
      cx += (Math.random() - 0.5) * 50;
      cy += (Math.random() - 0.5) * 50;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  
  // Oil stains (dark patches)
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const radius = 15 + Math.random() * 40;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, `rgba(5,5,10,0.5)`);
    grad.addColorStop(0.6, `rgba(10,10,15,0.3)`);
    grad.addColorStop(1, 'rgba(10,10,15,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  
  // Patched rectangles (asphalt repairs - slightly lighter)
  for (let i = 0; i < 8; i++) {
    const x = Math.random() * (w - 50);
    const y = Math.random() * (h - 50);
    const pw = 25 + Math.random() * 50;
    const ph = 25 + Math.random() * 50;
    ctx.fillStyle = `rgba(90,90,95,0.2)`;
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, pw, ph);
  }
  
  // Manhole covers (dark circles with rings)
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const r = 15 + Math.random() * 10;
    ctx.fillStyle = '#1a1a1e';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a2a30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Procedural concrete texture for sidewalks
function makeConcreteTexture(w = 512, h = 512) {
  const { canvas, ctx } = makeCanvas(w, h);
  // Base concrete color (light grey)
  ctx.fillStyle = '#5a5a62';
  ctx.fillRect(0, 0, w, h);
  
  // Concrete grain
  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const v = 80 + Math.random() * 50;
    ctx.fillStyle = `rgba(${v},${v},${v + 5},0.3)`;
    ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  
  // Cracks
  for (let i = 0; i < 15; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const segments = 2 + Math.floor(Math.random() * 4);
    ctx.strokeStyle = `rgba(30,30,35,${0.2 + Math.random() * 0.3})`;
    ctx.lineWidth = 0.5 + Math.random() * 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    let cx = x, cy = y;
    for (let s = 0; s < segments; s++) {
      cx += (Math.random() - 0.5) * 50;
      cy += (Math.random() - 0.5) * 50;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  
  // Stains (discoloration)
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const radius = 15 + Math.random() * 40;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, `rgba(40,35,30,${0.1 + Math.random() * 0.15})`);
    grad.addColorStop(1, 'rgba(40,35,30,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  
  // Expansion joints (grid lines)
  ctx.strokeStyle = 'rgba(30,30,35,0.15)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  
  // Chipped edges (irregular borders)
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * w;
    ctx.fillStyle = 'rgba(30,30,35,0.1)';
    ctx.fillRect(x, 0, 2 + Math.random() * 5, 2 + Math.random() * 3);
  }
  for (let i = 0; i < 20; i++) {
    const y = Math.random() * h;
    ctx.fillStyle = 'rgba(30,30,35,0.1)';
    ctx.fillRect(0, y, 2 + Math.random() * 3, 2 + Math.random() * 5);
  }
  
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function facadeTexture(kind, variant, w = 512, h = 512) {
  const col = facadeColor(kind, variant);
  const { ctx, canvas } = makeCanvas(w, h);
  ctx.fillStyle = col; ctx.fillRect(0, 0, w, h);
  // grime/weathering
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.' + (5 + (Math.random() * 12)) + ')';
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.' + (4 + Math.random() * 6) + ')';
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  // subtle vertical streaks on brick/stone
  if (kind === 'brick' || kind === 'stone') {
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = 'rgba(0,0,0,0.' + (6 + Math.random() * 8) + ')';
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      ctx.moveTo(Math.random() * w, 0); ctx.lineTo(Math.random() * w, h); ctx.stroke();
    }
  }
  // rust streaks under sills for brick/stone (brown-orange vertical streaks)
  if (kind === 'brick' || kind === 'stone') {
    for (let i = 0; i < 15; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h * 0.5;
      ctx.strokeStyle = 'rgba(120,80,40,0.' + (15 + Math.random() * 20) + ')';
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 4, y + h * 0.3 + Math.random() * h * 0.2);
      ctx.stroke();
    }
  }
  // worn paint bands (horizontal discoloration)
  for (let i = 0; i < 8; i++) {
    const y = Math.random() * h;
    ctx.fillStyle = 'rgba(0,0,0,0.' + (8 + Math.random() * 10) + ')';
    ctx.fillRect(0, y, w, 2 + Math.random() * 4);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function emissiveTexture(kind, variant, windowCols, windowRows, w = 512, h = 512) {
  const { ctx, canvas } = makeCanvas(w, h);
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, h);
  const cw = w / windowCols, ch = h / windowRows;
  const warm = Math.random() < 0.65;
  const pal = warm ? ['#ffc470', '#ffb964', '#ffd09a', '#fff0cf'] : ['#bcdcff', '#9fd0ff', '#d8eeff', '#e8f3ff'];
  for (let r = 0; r < windowRows; r++) {
    for (let c = 0; c < windowCols; c++) {
      const lit = Math.random() < 0.6;
      if (!lit) continue;
      const px = c * cw + cw * 0.1, py = r * ch + ch * 0.1;
      const pw = cw * 0.8, ph = ch * 0.8;
      // varied window appearance: some dark, some lit warm, some lit cool, some with dirt
      const r2 = Math.random();
      if (r2 < 0.15) {
        // dirty window: dark with slight glow
        ctx.fillStyle = '#1a1a2a';
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = 'rgba(200,180,150,0.1)';
        ctx.fillRect(px + pw * 0.1, py + ph * 0.1, pw * 0.8, ph * 0.8);
      } else if (r2 < 0.25) {
        // blinds: horizontal lines
        ctx.fillStyle = pal[(Math.random() * pal.length) | 0];
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        for (let b = 0; b < 6; b++) {
          ctx.fillRect(px, py + b * ph / 6, pw, ph / 12);
        }
      } else {
        // normal lit window
        ctx.fillStyle = pal[(Math.random() * pal.length) | 0];
        ctx.fillRect(px, py, pw, ph);
        // reflection highlight
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(px + pw * 0.1, py + ph * 0.1, pw * 0.2, ph * 0.15);
        // dirt at bottom
        ctx.fillStyle = 'rgba(100,80,60,0.12)';
        ctx.fillRect(px, py + ph * 0.7, pw, ph * 0.3);
      }
    }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---- shared vectors/matrices
const _V = new THREE.Vector3();
const _Q = new THREE.Quaternion();
const _M = new THREE.Matrix4();
const _SC = new THREE.Vector3();
const _E = new THREE.Euler();

// ---- building facade material cache
const FACADE_CACHE = new Map();

function facadeMaterial(kind, variant, windowCols, windowRows, emissiveIntensity = 0.9, roughness = 0.82, metalness = 0.05) {
  const key = kind + ':' + variant + ':' + windowCols + ':' + windowRows + ':' + emissiveIntensity.toFixed(2);
  if (FACADE_CACHE.has(key)) return FACADE_CACHE.get(key);
  const mapTex = facadeTexture(kind, variant);
  const emTex = emissiveTexture(kind, variant, windowCols, windowRows);
  const normalTex = makeNormalMapFromCanvas(mapTex.image, 2.0);
  const roughTex = makeRoughnessMap(kind, variant);
  const mat = new THREE.MeshStandardMaterial({
    map: mapTex,
    normalMap: normalTex,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: roughTex,
    roughness,
    metalness,
    envMapIntensity: 0.5,
    emissiveMap: emTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity,
  });
  FACADE_CACHE.set(key, mat);
  return mat;
}

// ---- roof materials
const ROOF_MAT = new THREE.MeshStandardMaterial({ color: 0x1e2128, roughness: 0.92, metalness: 0.08, envMapIntensity: 0.35 });
const ROOF_RED = new THREE.MeshStandardMaterial({ color: 0x6b2a2a, roughness: 0.88, metalness: 0.1, envMapIntensity: 0.35 });
const ROOF_GREEN = new THREE.MeshStandardMaterial({ color: 0x2d4a2d, roughness: 0.9, metalness: 0.05, envMapIntensity: 0.3 });
const ROOF_TAN = new THREE.MeshStandardMaterial({ color: 0x6b5a4a, roughness: 0.88, metalness: 0.05, envMapIntensity: 0.3 });
const ROOF_GRAY = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.9, metalness: 0.08, envMapIntensity: 0.3 });
const ROOF_TILES = new THREE.MeshStandardMaterial({ color: 0x5a3a2c, roughness: 0.92, metalness: 0.05, envMapIntensity: 0.3 });

// ---- chimney / parapet / cornice / water tank / AC / fire escape / balcony helpers
function addParapet(b, root) {
  if (b.flatRoof && b.h > 6) {
    const g = new THREE.BoxGeometry(b.w + 0.6, 0.4, b.d + 0.6);
    const m = new THREE.Mesh(g, ROOF_GRAY);
    m.position.set(b.x, b.y + b.h + 0.2, b.z);
    root.add(m);
  }
}

function addCornice(b, root, rng) {
  if (b.kind === 0 && b.h > 10 && rng.bool(0.5)) {
    const step = 0.35;
    const cnt = Math.max(1, ((b.h * 0.06) / step) | 0);
    for (let i = 0; i < cnt; i++) {
      const h = 0.25 + rng.next() * 0.4;
      const g = new THREE.BoxGeometry(b.w + 0.4, h, b.d + 0.4);
      const m = new THREE.Mesh(g, ROOF_GRAY);
      m.position.set(b.x, b.y + b.h - i * step, b.z);
      root.add(m);
    }
    // top cornice cap
    const cap = new THREE.BoxGeometry(b.w + 0.8, 0.5, b.d + 0.8);
    const cm = new THREE.Mesh(cap, ROOF_GRAY);
    cm.position.set(b.x, b.y + b.h + 0.25, b.z);
    root.add(cm);
  }
}

function addWaterTank(b, root, rng) {
  if (b.kind === 0 && b.h < 36 && rng.bool(0.35)) {
    const count = 1 + (rng.int(0, 2) === 0 ? 1 : 0);
    for (let j = 0; j < count; j++) {
      const g = new THREE.CylinderGeometry(1, 1, 1.5, 12);
      const m = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.92, metalness: 0.05 });
      const tank = new THREE.Mesh(g, m);
      const tx = b.x + (rng.next() - 0.5) * b.w * 0.5;
      const tz = b.z + (rng.next() - 0.5) * b.d * 0.5;
      tank.position.set(tx, b.y + b.h + 0.8, tz);
      tank.scale.set(1.4 + rng.next() * 0.5, 1.4 + rng.next() * 0.5, 1.4 + rng.next() * 0.5);
      root.add(tank);
      // connecting pipe
      const pg = new THREE.CylinderGeometry(0.12, 0.12, 1.2, 8);
      const pm = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8, metalness: 0.4 });
      const pipe = new THREE.Mesh(pg, pm);
      pipe.position.set(tx, b.y + b.h + 2.2, tz);
      pipe.rotation.z = (rng.next() - 0.5) * 0.6;
      root.add(pipe);
    }
  }
}

function addChimney(b, root, rng) {
  if (b.kind === 0 && rng.bool(0.45)) {
    const g = new THREE.BoxGeometry(1, 2.5 + rng.next() * 6, 1);
    const m = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.85, metalness: 0.3 });
    const ch = new THREE.Mesh(g, m);
    ch.position.set(
      b.x + (rng.next() < 0.5 ? b.w - 1.5 : 0.5),
      b.y + b.h + 1.5,
      b.z + (rng.next() < 0.5 ? b.d - 1.5 : 0.5)
    );
    root.add(ch);
  }
}

function addAcUnit(b, root, rng) {
  if (b.kind !== 2 && rng.bool(0.2)) {
    const g = new THREE.BoxGeometry(1.1, 0.6, 0.9);
    const m = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.5 });
    const unit = new THREE.Mesh(g, m);
    unit.position.set(
      b.x + (rng.next() - 0.5) * b.w * 0.6,
      b.y + b.h + 1.2,
      b.z + (rng.next() < 0.5 ? b.d - 0.7 : 0.7)
    );
    unit.rotation.x = (rng.next() - 0.5) * 0.4;
    root.add(unit);
    // vent grille lines
    const grille = new THREE.BoxGeometry(1.0, 0.05, 0.7);
    const gm = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.7, metalness: 0.6 });
    const gr = new THREE.Mesh(grille, gm);
    gr.position.copy(unit.position);
    gr.position.y += 0.05;
    gr.rotation.x = unit.rotation.x;
    root.add(gr);
  }
}

function addFireEscape(b, root) {
  if (b.kind === 0 && b.h > 10 && Math.random() < 0.3) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.6, metalness: 0.5 });
    const steps = Math.max(2, Math.min(5, ((b.h - 6) / 4) | 0));
    for (let j = 0; j < steps; j++) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.5), mat);
      w.position.set(b.x + (j % 2 === 0 ? b.w - 0.6 : 0.2), b.y + j * 4 + 2, b.z + (j < steps / 2 ? b.d - 1 : 0.5));
      root.add(w);
      // ladder rung
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), mat);
      r.position.set(b.x + (j % 2 === 0 ? b.w - 0.6 : 0.2), b.y + j * 4 + 2.3, b.z + 0.1);
      root.add(r);
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), mat);
      r2.position.set(b.x + (j % 2 === 0 ? b.w - 0.6 : 0.2), b.y + j * 4 + 2.3, b.z + b.d - 0.1);
      root.add(r2);
    }
  }
}

function addBalcony(b, root, rng) {
  if (b.balconyChance > 0 && rng.bool(b.balconyChance) && b.h > 8) {
    const depth = 1.2 + rng.next() * 0.8;
    const h = 1.6;
    const mat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.7, metalness: 0.2 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(b.w - 1, 0.1, 0.12), mat);
    const rail2 = new THREE.Mesh(new THREE.BoxGeometry(b.w - 1, 0.1, 0.12), mat);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.6, 0.15, depth), new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.85 }));
    const floorY = b.y + b.h - 1.2;
    const side = rng.next() < 0.5 ? b.d : -b.d;
    rail.position.set(b.x, floorY + 1.2, b.z + side * 0.1);
    rail2.position.set(b.x, floorY + 0.6, b.z + side * 0.1);
    floor.position.set(b.x, floorY, b.z + side * 0.1);
    root.add(rail, rail2, floor);
    // railing posts
    for (let i = -2; i <= 2; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), mat);
      post.position.set(b.x + i * Math.max(1, b.w / 6), floorY + 0.5, b.z + side * 0.1);
      root.add(post);
    }
  }
}

// ---- storefront front: glass windows, door, awning, lit sign box
function addStorefrontFront(b, root, rng) {
  if (!b.storefront) return;
  const side = b.frontSide; // 1 = +x, -1 = -x, 2 = +z, -2 = -z
  const h = b.y;
  const topY = b.y + b.h;

  // determine front face plane
  let frontAxis, upAxis, normalSign, depth;
  if (side === 1 || side === -1) {
    frontAxis = 'x'; upAxis = 'z'; normalSign = side; depth = b.d;
  } else {
    frontAxis = 'z'; upAxis = 'x'; normalSign = side === 2 ? 1 : -1; depth = b.w;
  }

  // storefront band: ground floor glass + door, roughly bottom 3.2 m
  const bandH = Math.min(b.h, 3.4);
  const bandTop = h + bandH;

  // awning
  if (b.awningChance > 0 && rng.bool(b.awningChance)) {
    const awColors = [
      ['#d8d2c4', '#f0e9d2'],
      ['#c79bff', '#7dff5a'],
      ['#ff3bd4', '#19e3ff'],
      ['#ffb347', '#ffe58a'],
      ['#7dff5a', '#19e3ff'],
      ['#ffe58a', '#ffb347'],
      ['#19e3ff', '#c79bff'],
    ];
    const aw = new THREE.Mesh(
      new THREE.BoxGeometry(b.w * 0.92, 0.14, 0.9),
      new THREE.MeshStandardMaterial({ map: awningTexture(awColors[(rng.next() * awColors.length) | 0]), roughness: 0.88, metalness: 0.05 })
    );
    const awY = h + bandH + 0.4;
    const awO = (side === 1 ? b.w / 2 + 0.5 : (side === -1 ? -b.w / 2 - 0.5 : 0));
    const awO2 = (side === 2 ? b.d / 2 + 0.5 : (side === -2 ? -b.d / 2 - 0.5 : 0));
    aw.position.set(awO || b.x, awY, awO2 || b.z);
    // orient w along the front
    if (frontAxis === 'x') aw.rotation.y = side === 1 ? 0 : Math.PI;
    else aw.rotation.y = side === 2 ? -Math.PI / 2 : Math.PI / 2;
    root.add(aw);
    // awning scallops underside
    const scall = new THREE.Mesh(
      new THREE.BoxGeometry(b.w * 0.92, 0.04, 0.9),
      new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.9 })
    );
    scall.position.copy(aw.position);
    scall.position.y -= 0.1;
    scall.rotation.copy(aw.rotation);
    root.add(scall);
  }

  // glass shop windows (street-facing, recessed)
  const glassW = b.w - 1.4;
  const glassH = 2.0;
  const glassY = h + glassH / 2;
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassWindowTexture(256, 256, { rows: 1, cols: 2, warm: true }),
    roughness: 0.25, metalness: 0.15, envMapIntensity: 0.7,
    transparent: true, opacity: 0.92, color: new THREE.Color(0xffffff),
  });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(glassW, glassH, 0.08), glassMat);
  const glO = (side === 1 ? b.w / 2 - 0.25 : (side === -1 ? -b.w / 2 + 0.25 : 0));
  const glO2 = (side === 2 ? b.d / 2 - 0.25 : (side === -2 ? -b.d / 2 + 0.25 : 0));
  glass.position.set(glO || b.x, glassY, glO2 || b.z);
  if (frontAxis === 'x') glass.rotation.y = side === 1 ? 0 : Math.PI;
  else glass.rotation.y = side === 2 ? -Math.PI / 2 : Math.PI / 2;
  root.add(glass);

  // window frame (emissive trim)
  const frameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).multiplyScalar(1.8), toneMapped: false });
  for (let c = 0; c < 2; c++) {
    const fx = (c === 0 ? -0.6 : 0.6);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, glassH * 0.9, 0.1), frameMat);
    bar.position.set(glO || b.x + (frontAxis === 'x' ? fx : 0), glassY, glO2 || b.z + (frontAxis === 'z' ? fx : 0));
    if (frontAxis === 'x') bar.rotation.y = side === 1 ? 0 : Math.PI;
    else bar.rotation.y = side === 2 ? -Math.PI / 2 : Math.PI / 2;
    root.add(bar);
  }
  const barH = new THREE.Mesh(new THREE.BoxGeometry(glassW * 0.9, 0.08, 0.1), frameMat);
  barH.position.set(glO || b.x, glassY - glassH * 0.25, glO2 || b.z);
  if (frontAxis === 'x') barH.rotation.y = side === 1 ? 0 : Math.PI;
  else barH.rotation.y = side === 2 ? -Math.PI / 2 : Math.PI / 2;
  root.add(barH);

  // door
  if (b.door) {
    const doorW = 1.0, doorH = 2.1;
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.7, metalness: 0.1 });
    const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.12), doorMat);
    const doorO = (side === 1 ? b.w / 2 - 0.55 : (side === -1 ? -b.w / 2 + 0.55 : (side === 2 ? b.d / 2 - 0.55 : -b.d / 2 + 0.55)));
    const doorO2 = (side === 2 ? b.d / 2 - 0.55 : (side === -2 ? -b.d / 2 + 0.55 : (side === 1 ? b.w / 2 - 0.55 : -b.w / 2 + 0.55)));
    door.position.set(
      side === 1 ? b.x + doorO : (side === -1 ? b.x + doorO : b.x),
      h + doorH / 2,
      side === 2 ? b.z + doorO2 : (side === -2 ? b.z + doorO2 : b.z)
    );
    if (frontAxis === 'x') door.rotation.y = side === 1 ? 0 : Math.PI;
    else door.rotation.y = side === 2 ? -Math.PI / 2 : Math.PI / 2;
    root.add(door);
    // door frame
    const dfMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
    for (let d = 0; d < 2; d++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorH, 0.12), dfMat);
      const fo = (d === 0 ? -doorW / 2 + 0.04 : doorW / 2 - 0.04);
      f.position.set(door.position.x + (frontAxis === 'x' ? fo : 0), door.position.y, door.position.z + (frontAxis === 'z' ? fo : 0));
      if (frontAxis === 'x') f.rotation.y = door.rotation.y;
      else f.rotation.y = door.rotation.y;
      root.add(f);
    }
  }

  // lit sign box above the storefront band (rendered with canvas texture)
  if (b.signText) {
    const signW = Math.min(b.w * 0.7, 7);
    const signH = 0.9;
    const signY = h + bandH + 1.1;
    const pal = TRADE_PALETTES[b.trade] || ['#19e3ff', '#ff3bd4', '#ffb347'];
    const signTex = textTexture(b.signText, pal, 512, 128, { bg: '#0a0c12', glow: true, glowSize: 24, fontSize: 64 });
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(1.3, 1.3, 1.3) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
    const signO = (side === 1 ? b.w / 2 + 0.12 : (side === -1 ? -b.w / 2 - 0.12 : 0));
    const signO2 = (side === 2 ? b.d / 2 + 0.12 : (side === -2 ? -b.d / 2 - 0.12 : 0));
    sign.position.set(signO || b.x, signY, signO2 || b.z);
    if (frontAxis === 'x') sign.rotation.y = side === 1 ? 0 : Math.PI;
    else sign.rotation.y = side === 2 ? -Math.PI / 2 : Math.PI / 2;
    root.add(sign);
    // sign box enclosure
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7, metalness: 0.4 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.3, signH + 0.2, 0.12), boxMat);
    box.position.copy(sign.position);
    box.position.z += (frontAxis === 'z' ? (side === 2 ? -0.06 : 0.06) : 0);
    box.position.x += (frontAxis === 'x' ? (side === 1 ? -0.06 : 0.06) : 0);
    if (frontAxis === 'x') box.rotation.y = side === 1 ? 0 : Math.PI;
    else box.rotation.y = side === 2 ? -Math.PI / 2 : Math.PI / 2;
    root.add(box);
  }
}

// ---- archetype definitions (20+ distinct types)
const ARCHETYPES = [
  // 0 Victorian wooden row
  {
    id: 'victorian_wood_01',
    kind: 'brick', widthRange: [6, 12], depthRange: [8, 15], heightRange: [10, 18],
    roofPitch: 0.55, roofShape: 'gable', flatRoof: false,
    bayWindow: true, windowRows: 3, windowCols: 4, windowColor: '#ffffcc',
    awningChance: 0.6, doorChance: 0.5, signChance: 0.4, signTexts: ['SHOP', 'STORE', 'CAFE'],
    storefront: true, balconyChance: 0.2,
  },
  // 1 Edwardian brick row
  {
    id: 'victorian_brick_01',
    kind: 'brick', widthRange: [8, 14], depthRange: [10, 18], heightRange: [12, 22],
    roofPitch: 0.45, roofShape: 'gable', flatRoof: false,
    windowRows: 4, windowCols: 5, windowColor: '#f0e6d2',
    awningChance: 0.5, doorChance: 0.4, signChance: 0.3,
    storefront: true, balconyChance: 0.25,
  },
  // 2 Victorian with bay window
  {
    id: 'victorian_bay_01',
    kind: 'brick', widthRange: [7, 13], depthRange: [9, 16], heightRange: [11, 20],
    roofPitch: 0.5, roofShape: 'gable', flatRoof: false,
    bayWindow: true, windowRows: 3, windowCols: 4, windowColor: '#e6d5b0',
    awningChance: 0.65, doorChance: 0.5, signChance: 0.45,
    storefront: true, balconyChance: 0.3,
  },
  // 3 Mission-style storefront block
  {
    id: 'mission_store_01',
    kind: 'stone', widthRange: [6, 11], depthRange: [6, 13], heightRange: [7, 13],
    flatRoof: true, muralChance: 0.7,
    windowRows: 2, windowCols: 3, windowColor: '#a0d8ef',
    awningChance: 0.9, doorChance: 0.9, signChance: 0.8,
    signTexts: ['CAFE', 'BAR', 'TAQUERIA', 'LIQUOR', 'MARKET'],
    storefront: true, tradePool: ['cafe', 'bar', 'taqueria', 'liquor', 'deli'],
  },
  // 4 Chinatown neon block
  {
    id: 'chinatown_neon_01',
    kind: 'stone', widthRange: [5, 11], depthRange: [6, 14], heightRange: [10, 22],
    flatRoof: true, neonChance: 0.85,
    windowRows: 3, windowCols: 5, windowColor: '#ffd0d0',
    awningChance: 0.4, doorChance: 0.7, signChance: 0.75,
    signTexts: ['NOODLES', 'DRAGON GATE', 'KARAOKE', '24H', 'SUSHI'],
    storefront: true, tradePool: ['sushi', 'pho', 'taqueria', 'bar', 'bodega'],
  },
  // 5 Downtown glass cluster
  {
    id: 'downtown_glass_01',
    kind: 'glass', widthRange: [9, 17], depthRange: [10, 20], heightRange: [18, 38],
    flatRoof: true, windowRows: 5, windowCols: 7, windowColor: '#b3e0ff',
    awningChance: 0.15, doorChance: 0.2, signChance: 0.35,
    signTexts: ['OFFICE', 'LODGING', 'SKY', 'VIEW'],
    storefront: false, balconyChance: 0.1,
  },
  // 6 Mixed-use lower
  {
    id: 'mixed_use_01',
    kind: 'panel', widthRange: [7, 13], depthRange: [9, 16], heightRange: [9, 16],
    flatRoof: true, balconyChance: 0.5,
    windowRows: 3, windowCols: 4, windowColor: '#e0e0e0',
    awningChance: 0.5, doorChance: 0.4, signChance: 0.5,
    signTexts: ['STUDIO', 'WORK', 'LIVE', 'RENT'],
    storefront: true, tradePool: ['barber', 'cafe', 'records', 'books', 'deli'],
  },
  // 7 Warehouse / industrial
  {
    id: 'warehouse_01',
    kind: 'stone', widthRange: [11, 20], depthRange: [12, 24], heightRange: [12, 26],
    flatRoof: true, doorChance: 0.7,
    windowRows: 2, windowCols: 4, windowColor: '#c0c0c0',
    awningChance: 0.15, doorChance: 0.6, signChance: 0.55,
    signTexts: ['WAREHOUSE', 'STORAGE', 'WORKSHOP', 'DEPOT'],
    storefront: false,
  },
  // 8 Small corner store
  {
    id: 'corner_store_01',
    kind: 'stone', widthRange: [4, 7], depthRange: [4, 8], heightRange: [5, 9],
    flatRoof: true, signChance: 0.9,
    windowRows: 2, windowCols: 2, windowColor: '#fff8dc',
    awningChance: 0.8, doorChance: 0.9, signChance: 0.9,
    signTexts: ['MARKET', 'DELI', 'GAS', 'NEWS'],
    storefront: true, tradePool: ['bodega', 'deli', 'news', 'liquor'],
  },
  // 9 Art deco
  {
    id: 'art_deco_01',
    kind: 'panel', widthRange: [7, 14], depthRange: [9, 16], heightRange: [16, 30],
    flatRoof: true, decoChance: 0.7,
    windowRows: 3, windowCols: 4, windowColor: '#d1e8e2',
    awningChance: 0.25, doorChance: 0.3, signChance: 0.5,
    signTexts: ['THEATRE', 'CINEMA', 'CLUB', 'BALLROOM'],
    storefront: true, tradePool: ['bar', 'cafe', 'records'],
  },
  // 10 Parking garage (minimal)
  {
    id: 'parking_01',
    kind: 'panel', widthRange: [13, 20], depthRange: [20, 34], heightRange: [10, 18],
    flatRoof: true, windowRows: 2, windowCols: 3, windowColor: '#a0a0a0',
    awningChance: 0.05, doorChance: 0.1, signChance: 0.2,
    signTexts: ['PARKING', 'GARAGE'],
    storefront: false,
  },
  // 11 Residential apartment
  {
    id: 'apartment_01',
    kind: 'panel', widthRange: [11, 18], depthRange: [16, 24], heightRange: [18, 32],
    flatRoof: true, balconyChance: 0.55,
    windowRows: 4, windowCols: 6, windowColor: '#f0f0f0',
    awningChance: 0.35, doorChance: 0.3, signChance: 0.3,
    signTexts: ['APARTMENTS', 'RESIDENCE', 'HOME'],
    storefront: false,
  },
  // 12 Small tower
  {
    id: 'tower_small_01',
    kind: 'glass', widthRange: [6, 12], depthRange: [6, 12], heightRange: [24, 44],
    flatRoof: true, spire: true,
    windowRows: 5, windowCols: 5, windowColor: '#c0a0ff',
    awningChance: 0.1, doorChance: 0.2, signChance: 0.35,
    signTexts: ['HOTEL', 'APARTMENTS'],
    storefront: false,
  },
  // 13 Civic / public
  {
    id: 'civic_01',
    kind: 'panel', widthRange: [11, 20], depthRange: [13, 22], heightRange: [18, 36],
    flatRoof: true, dome: true,
    windowRows: 3, windowCols: 4, windowColor: '#80a0ff',
    awningChance: 0.15, doorChance: 0.4, signChance: 0.3,
    signTexts: ['CITY HALL', 'LIBRARY', 'MUSEUM'],
    storefront: false,
  },
  // 14 Painted lady victorian
  {
    id: 'painted_lady_01',
    kind: 'brick', widthRange: [6, 11], depthRange: [8, 14], heightRange: [9, 17],
    roofPitch: 0.6, roofShape: 'gable', flatRoof: false,
    bayWindow: true, windowRows: 3, windowCols: 4, windowColor: '#ffd9b3',
    awningChance: 0.55, doorChance: 0.5, signChance: 0.4,
    storefront: true, tradePool: ['cafe', 'barber', 'records', 'books'],
  },
  // 15 Victorian with dormer
  {
    id: 'dormer_01',
    kind: 'brick', widthRange: [7, 13], depthRange: [9, 16], heightRange: [11, 20],
    roofPitch: 0.5, roofShape: 'gable', flatRoof: false,
    dormer: true, windowRows: 3, windowCols: 4, windowColor: '#e6d5b0',
    awningChance: 0.5, doorChance: 0.45, signChance: 0.4,
    storefront: true, tradePool: ['bodega', 'deli', 'cafe'],
  },
  // 16 Urban brownstone
  {
    id: 'brownstone_01',
    kind: 'stone', widthRange: [8, 14], depthRange: [10, 18], heightRange: [10, 18],
    flatRoof: true, balconyChance: 0.35,
    windowRows: 3, windowCols: 4, windowColor: '#d8cbb0',
    awningChance: 0.5, doorChance: 0.5, signChance: 0.45,
    signTexts: ['HOME', 'RESIDENCE', 'STUDIO'],
    storefront: true, tradePool: ['bar', 'cafe', 'deli'],
  },
  // 17 Glass-curtain corner tower
  {
    id: 'glass_corner_01',
    kind: 'glass', widthRange: [10, 16], depthRange: [10, 16], heightRange: [20, 40],
    flatRoof: true, windowRows: 6, windowCols: 7, windowColor: '#9fd0ff',
    awningChance: 0.05, doorChance: 0.15, signChance: 0.3,
    signTexts: ['VIEW', 'LODGING', 'HOTEL'],
    storefront: false,
  },
  // 18 Neon laundromat
  {
    id: 'laundromat_01',
    kind: 'stone', widthRange: [6, 10], depthRange: [6, 12], heightRange: [6, 11],
    flatRoof: true,
    windowRows: 2, windowCols: 3, windowColor: '#a0d8ef',
    awningChance: 0.7, doorChance: 0.8, signChance: 0.9,
    signTexts: ['LAUNDRY', 'WASH', 'FATES'],
    storefront: true, tradePool: ['laundromat'],
  },
  // 19 Tattoo / body art shop
  {
    id: 'tattoo_01',
    kind: 'brick', widthRange: [5, 9], depthRange: [6, 11], heightRange: [7, 12],
    flatRoof: true,
    windowRows: 2, windowCols: 2, windowColor: '#ffd9d0',
    awningChance: 0.6, doorChance: 0.9, signChance: 0.9,
    signTexts: ['TATTOO', 'INK', 'STUDIO'],
    storefront: true, tradePool: ['tattoo'],
  },
  // 20 Cigar / tobacco shop
  {
    id: 'smoke_01',
    kind: 'stone', widthRange: [5, 9], depthRange: [6, 11], heightRange: [7, 12],
    flatRoof: true,
    windowRows: 2, windowCols: 2, windowColor: '#c8b89a',
    awningChance: 0.5, doorChance: 0.8, signChance: 0.85,
    signTexts: ['CIGARS', 'TOBACCO', 'BOX'],
    storefront: true, tradePool: ['smoke'],
  },
  // 21 Diner / lunch counter
  {
    id: 'diner_01',
    kind: 'stone', widthRange: [7, 12], depthRange: [7, 13], heightRange: [7, 12],
    flatRoof: true,
    windowRows: 2, windowCols: 3, windowColor: '#fff0d0',
    awningChance: 0.85, doorChance: 0.9, signChance: 0.85,
    signTexts: ['DINER', 'GRILL', 'LUNCH'],
    storefront: true, tradePool: ['diner', 'cafe', 'bar'],
  },
];

// ---- building config generated from archetype + rng
function genBuilding(rng, terrainHeightAt) {
  const arch = rng.pick(ARCHETYPES);
  const w = rng.range(arch.widthRange[0], arch.widthRange[1]);
  const d = rng.range(arch.depthRange[0], arch.depthRange[1]);
  const h = rng.range(arch.heightRange[0], arch.heightRange[1]);

  // plot position: keep mostly inside the core, mixed radial + slight bias to street edges
  let x, z;
  const angle = rng.next() * Math.PI * 2;
  const radius = Math.sqrt(rng.next()) * CORE_HALF * 0.72;
  x = Math.cos(angle) * radius;
  z = Math.sin(angle) * radius;
  if (!inCore(x, z)) {
    x = (rng.next() - 0.5) * CORE_HALF * 0.8;
    z = (rng.next() - 0.5) * CORE_HALF * 0.8;
  }
  const y = terrainHeightAt(x, z) - 0.8;

  const facetCount = rng.int(1, 2);
  const frontSide = rng.int(1, 4); // 1:+x, 2:-x, 3:+z, 4:-z

  return {
    x, z, w, d, h, y,
    kind: arch.kind,
    variant: rng.int(0, 4),
    roofPitch: arch.roofPitch || 0.1,
    roofShape: arch.roofShape || 'flat',
    flatRoof: arch.flatRoof || false,
    bayWindow: arch.bayWindow || false,
    muralChance: arch.muralChance || 0,
    neonChance: arch.neonChance || 0,
    doorChance: arch.doorChance || 0,
    balconyChance: arch.balconyChance || 0,
    dome: arch.dome || false,
    spire: arch.spire || false,
    dormer: arch.dormer || false,
    decoChance: arch.decoChance || 0,
    facade: arch.kind,
    windowRows: arch.windowRows,
    windowCols: arch.windowCols,
    windowColor: arch.windowColor,
    awningChance: arch.awningChance,
    signChance: arch.signChance,
    signTexts: arch.signTexts || [],
    tradePool: arch.tradePool,
    facetCount,
    frontSide,
    storefront: arch.storefront || false,
    yaw: 0,
    seed1: rng.next(),
    seed2: rng.next(),
    seed3: rng.next(),
    seed4: rng.next(),
  };
}

// ---- assemble a building mesh + details into root
function buildBuilding(b, root, rng, terrainHeight, models) {
  const kind = b.kind;
  const variant = b.variant;
  const emissiveIntensity = kind === 'glass' ? 0.85 : 0.5;
  const roughness = kind === 'glass' ? 0.3 : 0.82;
  const metalness = kind === 'glass' ? 0.45 : 0.05;

  const facadeMat = facadeMaterial(kind, variant, b.windowCols, b.windowRows, emissiveIntensity, roughness, metalness);

  // Building body
  const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), facadeMat);
  body.position.set(b.x, b.y + b.h / 2, b.z);
  body.rotation.y = b.yaw || 0; // facade details are built in the building's unrotated local frame; keep them aligned
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Roof
  const roofMat = b.flatRoof ? (b.kind === 'brick' ? ROOF_RED : (b.kind === 'stone' ? ROOF_TAN : ROOF_GRAY)) : ROOF_TILES;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.3, b.d), roofMat);
  roof.position.set(b.x, b.y + b.h + 0.15, b.z);
  roof.castShadow = true;
  roof.receiveShadow = true;
  root.add(roof);

  // Roof shape details
  if (!b.flatRoof && b.roofPitch > 0.1) {
    // gable/pitched roof: two sloped planes
    const pitchH = b.w * 0.5 * b.roofPitch;
    const gableGeo = new THREE.CylinderGeometry(0.01, 0.01, 1, 3);
    const gableMat = roofMat;
    // simple pitched roof approximated with a box + two triangles? Use a wedge via a custom geometry:
    const shaped = new THREE.Mesh(new THREE.ConeGeometry(b.w * 0.55, pitchH * 2, 4), roofMat);
    shaped.position.set(b.x, b.y + b.h + pitchH, b.z);
    shaped.rotation.y = Math.PI / 4;
    shaped.scale.set(1, 1, b.d / b.w);
    shaped.castShadow = true;
    shaped.receiveShadow = true;
    root.add(shaped);
  } else if (b.dome && b.h > 12) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(b.w, b.d) * 0.45, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), ROOF_GREEN);
    dome.position.set(b.x, b.y + b.h, b.z);
    dome.castShadow = true;
    dome.receiveShadow = true;
    root.add(dome);
  } else if (b.spire && b.h > 22) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 4 + rng.next() * 4, 8), ROOF_GRAY);
    spire.position.set(b.x, b.y + b.h + 2, b.z);
    spire.castShadow = true;
    root.add(spire);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 0.6, 8), ROOF_GRAY);
    base.position.set(b.x, b.y + b.h + 0.3, b.z);
    root.add(base);
  }

  // Parapet
  if (b.flatRoof) addParapet(b, root);

  // Cornice
  if (b.kind === 'brick') addCornice(b, root, rng);

  // Water tanks
  if (b.kind === 'brick' && b.h < 36) addWaterTank(b, root, rng);

  // Chimneys
  if (b.kind === 'brick') addChimney(b, root, rng);

  // AC units
  addAcUnit(b, root, rng);

  // Fire escapes
  if (b.kind === 'brick' && b.h > 10) addFireEscape(b, root);

  // Balconies
  if (b.balconyChance > 0) addBalcony(b, root, rng);

  // Bay window
  if (b.bayWindow && rng.bool(0.6)) {
    const bayW = 1.0 + rng.next() * 0.8;
    const bayD = 0.9 + rng.next() * 0.5;
    const bayH = Math.min(b.h * 0.45, 2.4);
    const bayMat = new THREE.MeshStandardMaterial({
      map: glassWindowTexture(128, 128, { rows: 2, cols: 2, warm: true }),
      roughness: 0.25, metalness: 0.15, envMapIntensity: 0.6,
      transparent: true, opacity: 0.92,
    });
    const bay = new THREE.Mesh(new THREE.BoxGeometry(bayW, bayH, bayD), bayMat);
    const side = b.frontSide === 1 ? b.w / 2 + 0.1 : (b.frontSide === 2 ? -b.w / 2 - 0.1 : 0);
    const side2 = b.frontSide === 3 ? b.d / 2 + 0.1 : (b.frontSide === 4 ? -b.d / 2 - 0.1 : 0);
    bay.position.set(
      b.frontSide === 1 || b.frontSide === 2 ? b.x + side : b.x,
      b.y + b.h * 0.3 + bayH / 2,
      b.frontSide === 3 || b.frontSide === 4 ? b.z + side2 : b.z,
    );
    if (b.frontSide === 1) bay.rotation.y = 0;
    else if (b.frontSide === 2) bay.rotation.y = Math.PI;
    else if (b.frontSide === 3) bay.rotation.y = -Math.PI / 2;
    else if (b.frontSide === 4) bay.rotation.y = Math.PI / 2;
    root.add(bay);
    // bay frames
    const fMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).multiplyScalar(1.8), toneMapped: false });
    for (let s = 0; s < 3; s++) {
      const fb = new THREE.Mesh(new THREE.BoxGeometry(0.06, bayH * 0.9, 0.06), fMat);
      const off = (s - 1) * bayW * 0.28;
      fb.position.set(bay.position.x + (b.frontSide === 1 || b.frontSide === 2 ? off : 0), bay.position.y, bay.position.z + (b.frontSide === 3 || b.frontSide === 4 ? off : 0));
      fb.rotation.copy(bay.rotation);
      root.add(fb);
    }
  }

  // Signs / storefront front
  if (b.signChance > 0 && rng.bool(b.signChance)) {
    const signWords = b.signTexts.length ? b.signTexts : ['SHOP', 'STORE', 'CAFE', 'MARKET'];
    const text = signWords[(rng.next() * signWords.length) | 0];
    const pal = (b.tradePool && TRADE_PALETTES[b.tradePool[0]]) || ['#19e3ff', '#ff3bd4', '#ffb347'];
    const signTex = textTexture(text, pal, 512, 128, { bg: '#0a0c12', glow: true, glowSize: 22, fontSize: 58 });
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(1.6, 1.6, 1.6) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(b.w * 0.5, 9), 8), signMat);
    let sx, sz;
    if (b.frontSide === 1) { sx = b.x + b.w / 2 + 0.2; sz = b.z; sign.rotation.y = 0; }
    else if (b.frontSide === 2) { sx = b.x - b.w / 2 - 0.2; sz = b.z; sign.rotation.y = Math.PI; }
    else if (b.frontSide === 3) { sx = b.x; sz = b.z + b.d / 2 + 0.2; sign.rotation.y = -Math.PI / 2; }
    else { sx = b.x; sz = b.z - b.d / 2 - 0.2; sign.rotation.y = Math.PI / 2; }
    sign.position.set(sx, b.y + b.h * 0.55 + 0.2, sz);
    root.add(sign);
  }

  // Storefront front (street level)
  if (b.storefront) {
    const trade = b.tradePool ? rng.pick(b.tradePool) : 'deli';
    b.trade = trade;
    b.signText = SIGN_NAMES[trade] ? rng.pick(SIGN_NAMES[trade]) : 'STORE';
    // door flag: 80% of storefronts get a door
    b.door = rng.bool(0.85);
    addStorefrontFront(b, root, rng);
  } else if (b.doorChance > 0 && rng.bool(b.doorChance) && b.h < 20) {
    // simple door (non-storefront)
    const doorW = Math.min(b.w, b.d) * 0.5;
    const doorH = Math.min(b.w, b.d) * 1.1;
    const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.18), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.7, metalness: 0.1 }));
    const ds = b.frontSide;
    let dx, dz, ry;
    if (ds === 1) { dx = b.x + b.w / 2 + doorW / 2; dz = b.z; ry = 0; }
    else if (ds === 2) { dx = b.x - b.w / 2 - doorW / 2; dz = b.z; ry = Math.PI; }
    else if (ds === 3) { dx = b.x; dz = b.z + b.d / 2 + doorW / 2; ry = -Math.PI / 2; }
    else { dx = b.x; dz = b.z - b.d / 2 - doorW / 2; ry = Math.PI / 2; }
    door.position.set(dx, b.y + doorH / 2 + 0.05, dz);
    door.rotation.y = ry;
    root.add(door);
  }
}

// ---- street props
function addStreetProps(root, rng, terrainHeight) {
  const LINES = [];
  for (let i = 0; i < 12; i++) LINES.push(-605 + 110 * i);

  // lamp posts along district streets (instanced)
  const lampPositions = [];
  for (const l of LINES) {
    for (let m = -330; m <= 330; m += 44) {
      for (const side of [-1, 1]) {
        const px = l + side * 1.1, pz = m + 22;
        if (inCore(px, pz)) lampPositions.push({ x: px, z: pz, side });
      }
    }
  }
  const lampCount = Math.min(lampPositions.length, 70);
  const lampM = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.075, 0.13, 1, 8),
    new THREE.MeshStandardMaterial({ color: 0x23272f, metalness: 0.7, roughness: 0.45 }),
    lampCount
  );
  const armM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lampM.material, lampCount);
  const headM = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.5, 0.13, 0.9),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdca0).multiplyScalar(2.4), toneMapped: false }),
    lampCount
  );
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), SC = new THREE.Vector3();
  for (let i = 0; i < lampCount; i++) {
    const pos = lampPositions[i];
    const y = terrainHeight(pos.x, pos.z) + 3.4;
    V.set(pos.x, y, pos.z); SC.set(1, 6.8, 1); M.compose(V, Q, SC); lampM.setMatrixAt(i, M);
    const armX = pos.x - pos.side * 0.9;
    V.set(armX, y + 6.7, pos.z); SC.set(pos.side ? 0.08 : 1.9, 0.09, pos.side ? 1.9 : 0.08); M.compose(V, Q, SC); armM.setMatrixAt(i, M);
    const headX = pos.x - pos.side * 1.75;
    V.set(headX, y + 6.55, pos.z); SC.set(1, 1, 1); M.compose(V, Q, SC); headM.setMatrixAt(i, M);
  }
  lampM.castShadow = false; armM.castShadow = false; headM.castShadow = false;
  root.add(lampM, armM, headM);

  // traffic lights at intersections
  const tlPositions = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const radius = 180 + rng.next() * 150;
    const sx = Math.cos(angle) * radius, sz = Math.sin(angle) * radius;
    if (inCore(sx, sz)) tlPositions.push({ x: sx, z: sz });
  }
  for (const tp of tlPositions) {
    const y = terrainHeight(tp.x, tp.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.6, roughness: 0.5 }));
    pole.position.set(tp.x, y + 2.2, tp.z);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.3), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 }));
    box.position.set(tp.x, y + 4.0, tp.z);
    const red = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false }));
    red.position.set(tp.x + 0.12, y + 4.0, tp.z + 0.16);
    const green = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), new THREE.MeshBasicMaterial({ color: 0x20ff40, toneMapped: false }));
    green.position.set(tp.x - 0.12, y + 4.0, tp.z + 0.16);
    root.add(pole, box, red, green);
  }

  // street signs (post + rectangle)
  const signPositions = [];
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const radius = 130 + rng.next() * 200;
    const sx = Math.cos(angle) * radius, sz = Math.sin(angle) * radius;
    if (inCore(sx, sz)) signPositions.push({ x: sx, z: sz });
  }
  for (const sp of signPositions) {
    const y = terrainHeight(sp.x, sp.z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.4, roughness: 0.6 }));
    post.position.set(sp.x, y + 1.3, sp.z);
    const signW = 1.4, signH = 1.0;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x19e3ff).multiplyScalar(1.6), toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    sign.position.set(sp.x, y + 2.8, sp.z);
    sign.rotation.y = rng.next() * Math.PI * 2;
    root.add(post, sign);
  }

  // hydrants
  const hydrantCount = 6;
  for (let i = 0; i < hydrantCount; i++) {
    const angle = (i / hydrantCount) * Math.PI * 2 + rng.next() * 0.6;
    const radius = 140 + rng.next() * 200;
    const hx = Math.cos(angle) * radius, hz = Math.sin(angle) * radius;
    if (!inCore(hx, hz)) continue;
    const y = terrainHeight(hx, hz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0x5d8a6e, metalness: 0.5, roughness: 0.6 }));
    post.position.set(hx, y + 1.2, hz);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    cap.position.set(hx, y + 2.6, hz);
    root.add(post, cap);
  }

  // trash cans
  const binCount = 6 + (rng.int(0, 4));
  for (let i = 0; i < binCount; i++) {
    const angle = (i / binCount) * Math.PI * 2 + rng.next() * 0.8;
    const radius = 120 + rng.next() * 220;
    const bx = Math.cos(angle) * radius, bz = Math.sin(angle) * radius;
    if (!inCore(bx, bz)) continue;
    const y = terrainHeight(bx, bz);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.3, roughness: 0.7 }));
    bin.position.set(bx, y + 0.45, bz);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 16), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.4, roughness: 0.6 }));
    lid.position.set(bx, y + 0.95, bz);
    lid.rotation.x = Math.PI / 2;
    root.add(bin, lid);
  }

  // parking meters
  const meterCount = 24 + rng.int(0, 16);
  for (let i = 0; i < meterCount; i++) {
    const angle = rng.next() * Math.PI * 2;
    const radius = 110 + rng.next() * 220;
    const mx = Math.cos(angle) * radius, mz = Math.sin(angle) * radius;
    if (!inCore(mx, mz)) continue;
    const y = terrainHeight(mx, mz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0x8b4513, metalness: 0.5, roughness: 0.6 }));
    pole.position.set(mx, y + 0.6, mz);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.2), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 }));
    head.position.set(mx, y + 1.2, mz);
    root.add(pole, head);
  }

  // benches
  const benchCount = 6 + rng.int(0, 4);
  for (let i = 0; i < benchCount; i++) {
    const angle = (i / benchCount) * Math.PI * 2 + rng.next() * 0.5;
    const radius = 130 + rng.next() * 200;
    const bx = Math.cos(angle) * radius, bz = Math.sin(angle) * radius;
    if (!inCore(bx, bz)) continue;
    const y = terrainHeight(bx, bz);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.6), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.85 }));
    bench.position.set(bx, y + 0.25, bz);
    bench.rotation.y = rng.next() * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.5 }));
    leg.position.set(bx - 0.7, y + 0.1, bz);
    leg.rotation.y = bench.rotation.y;
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.5 }));
    leg2.position.set(bx + 0.7, y + 0.1, bz);
    leg2.rotation.y = bench.rotation.y;
    root.add(bench, leg, leg2);
  }

  // planters / street trees (additional to instanced trees in herocore)
  const planterCount = 8 + rng.int(0, 6);
  for (let i = 0; i < planterCount; i++) {
    const angle = (i / planterCount) * Math.PI * 2 + rng.next() * 0.7;
    const radius = 120 + rng.next() * 210;
    const px = Math.cos(angle) * radius, pz = Math.sin(angle) * radius;
    if (!inCore(px, pz)) continue;
    const y = terrainHeight(px, pz);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x5a3a2a, roughness: 0.9 }));
    pot.position.set(px, y + 0.25, pz);
    const plant = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.9 }));
    plant.position.set(px, y + 0.8, pz);
    plant.scale.set(1, 0.7 + rng.next() * 0.4, 1);
    root.add(pot, plant);
  }

  // bike racks (inverted U)
  const brCount = 4 + rng.int(0, 3);
  for (let i = 0; i < brCount; i++) {
    const angle = (i / brCount) * Math.PI * 2 + rng.next() * 0.5;
    const radius = 150 + rng.next() * 190;
    const bx = Math.cos(angle) * radius, bz = Math.sin(angle) * radius;
    if (!inCore(bx, bz)) continue;
    const y = terrainHeight(bx, bz);
    const rack = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 8, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x5a5a5a, metalness: 0.7, roughness: 0.4 }));
    rack.position.set(bx, y + 0.5, bz);
    rack.rotation.x = Math.PI / 2;
    rack.rotation.z = rng.next() * Math.PI;
    root.add(rack);
  }
}

// ---- road surface markings: curbs, sidewalk slabs, road surface, double-yellow centre, lane dashes, crosswalks, stop lines, manhole covers, drains
function addSurfaceMarkings(root, rng, terrainHeight) {
  const LINES = [];
  for (let i = 0; i < 12; i++) LINES.push(-605 + 110 * i);
  const ROAD_W = 26;
  const WALK_W = 3.2;

  // road surface ribbons with procedural asphalt texture (tire marks, cracks, oil stains, patches)
  const roadTex = makeAsphaltTexture(1024, 1024);
  const roadNormal = makeNormalMapFromCanvas(roadTex.image, 2.0);
  const roadRough = makeRoughnessMapFromCanvas(roadTex.image);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    normalMap: roadNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: roadRough,
    roughness: 0.7,
    metalness: 0.05,
    envMapIntensity: 0.3,
    color: 0x2a2d33,
  });
  roadMat.map.wrapS = roadMat.map.wrapT = THREE.RepeatWrapping;
  roadMat.map.anisotropy = 8;
  roadMat.normalMap.wrapS = roadMat.normalMap.wrapT = THREE.RepeatWrapping;
  roadMat.roughnessMap.wrapS = roadMat.roughnessMap.wrapT = THREE.RepeatWrapping;

  // sidewalk with weathered concrete texture
  const walkTex = makeConcreteTexture(512, 512);
  const walkNormal = makeNormalMapFromCanvas(walkTex.image, 1.5);
  const walkRough = makeRoughnessMapFromCanvas(walkTex.image);
  const walkMat = new THREE.MeshStandardMaterial({
    map: walkTex,
    normalMap: walkNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: walkRough,
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.2,
    color: 0x6a6a70,
  });
  walkMat.map.wrapS = walkMat.map.wrapT = THREE.RepeatWrapping;
  walkMat.map.anisotropy = 8;
  walkMat.normalMap.wrapS = walkMat.normalMap.wrapT = THREE.RepeatWrapping;
  walkMat.roughnessMap.wrapS = walkMat.roughnessMap.wrapT = THREE.RepeatWrapping;

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x4a4a50, roughness: 0.9 });

  // Helper to set texture repeat for a road segment based on its size
  function setRoadRepeat(road, len, width) {
    // Tile the texture every ~4m
    const tileSize = 4;
    roadMat.map.repeat.set(len / tileSize, width / tileSize);
    roadMat.normalMap.repeat.set(len / tileSize, width / tileSize);
    roadMat.roughnessMap.repeat.set(len / tileSize, width / tileSize);
    roadMat.map.needsUpdate = true;
    roadMat.normalMap.needsUpdate = true;
    roadMat.roughnessMap.needsUpdate = true;
  }

  function setWalkRepeat(sw, len, width) {
    const tileSize = 4;
    walkMat.map.repeat.set(len / tileSize, width / tileSize);
    walkMat.normalMap.repeat.set(len / tileSize, width / tileSize);
    walkMat.roughnessMap.repeat.set(len / tileSize, width / tileSize);
    walkMat.map.needsUpdate = true;
    walkMat.normalMap.needsUpdate = true;
    walkMat.roughnessMap.needsUpdate = true;
  }

  // Road strips follow the terrain: split each 110 m slab into short pieces that sit exactly at
  // terrainHeight and tilt with the local slope (no fixed-y slabs floating over the hills).
  const STRIP_STEP = 5.5;
  function addStrip(mat, xStart, xEnd, zCenter, width, thickness, kind, repeatFn) {
    const dx = xEnd - xStart, len = Math.abs(dx);
    if (len < 0.5) return;
    const n = Math.max(1, Math.round(len / STRIP_STEP));
    const dir = Math.sign(dx) || 1;
    for (let s = 0; s < n; s++) {
      const a = xStart + dx * (s / n), b = xStart + dx * ((s + 1) / n);
      const mid = (a + b) / 2, subLen = Math.abs(b - a);
      const ya = terrainHeight(a, zCenter), yb = terrainHeight(b, zCenter);
      const m = new THREE.Mesh(new THREE.BoxGeometry(subLen + 0.08, thickness, width), mat);
      m.name = kind;
      m.position.set(mid, (ya + yb) / 2 + thickness / 2, zCenter);
      m.rotation.z = Math.atan2((yb - ya) * dir, subLen);
      m.receiveShadow = true;
      m.castShadow = false;
      if (repeatFn) repeatFn(m, subLen, width);
      root.add(m);
    }
  }

  for (let i = 0; i < LINES.length - 1; i++) {
    const x1 = LINES[i], x2 = LINES[i + 1];
    if (Math.abs(x1) > CORE_HALF || Math.abs(x2) > CORE_HALF) continue;
    const len = Math.abs(x2 - x1);
    if (len < 10) continue;
    addStrip(roadMat, x1, x2, 0, ROAD_W + WALK_W * 2, 0.12, 'district-road', setRoadRepeat);

    // sidewalk slabs (two sides)
    for (const side of [-1, 1]) {
      addStrip(walkMat, x1, x2, side * (ROAD_W / 2 + WALK_W / 2), WALK_W, 0.12, 'district-sidewalk', setWalkRepeat);
      // curb edge (raised lip)
      addStrip(curbMat, x1, x2, side * (ROAD_W / 2 + 0.12), 0.25, 0.18, 'district-curb', null);
    }
  }

  // double yellow centre line along each road segment
  const yellowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd23f), toneMapped: false });
  for (let i = 0; i < LINES.length - 1; i++) {
    const x1 = LINES[i], x2 = LINES[i + 1];
    if (Math.abs(x1) > CORE_HALF || Math.abs(x2) > CORE_HALF) continue;
    const len = Math.abs(x2 - x1);
    if (len < 10) continue;
    const cx = (x1 + x2) / 2;
    const segs = Math.max(2, (len / 8) | 0);
    for (let s = 0; s < segs; s++) {
      const start = x1 + (x2 - x1) * (s / segs);
      const end = x1 + (x2 - x1) * ((s + 0.8) / segs);
      const subLen = Math.abs(end - start);
      if (subLen < 1) continue;
      const subMid = (start + end) / 2;
      const yel = new THREE.Mesh(new THREE.BoxGeometry(subLen, 0.04, 0.22), yellowMat);
      yel.position.set(subMid, terrainHeight(subMid, 0) + 0.14, 0);
      root.add(yel);
    }
  }

  // lane dashes (white) along centre-left
  const dashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff), toneMapped: false });
  for (let i = 0; i < LINES.length - 1; i++) {
    const x1 = LINES[i], x2 = LINES[i + 1];
    if (Math.abs(x1) > CORE_HALF || Math.abs(x2) > CORE_HALF) continue;
    const len = Math.abs(x2 - x1);
    if (len < 10) continue;
    const off = 5.5;
    for (let s = 0; s < len; s += 7) {
      const mid = x1 + (x2 - x1) * ((s + 3.5) / len);
      const dash = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 0.14), dashMat);
      dash.position.set(mid, terrainHeight(mid, off) + 0.14, off);
      root.add(dash);
      const dash2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 0.14), dashMat);
      dash2.position.set(mid, terrainHeight(mid, -off) + 0.14, -off);
      root.add(dash2);
    }
  }

  // crosswalks (ladder bars) at 4 cardinal-ish intersections
  const crossMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff), toneMapped: false });
  const crosswalks = [
    { x: 0, z: -180 }, { x: 0, z: 180 }, { x: -180, z: 0 }, { x: 180, z: 0 }, { x: -150, z: -150 }, { x: 150, z: 150 },
  ];
  for (const cw of crosswalks) {
    if (!inCore(cw.x, cw.z)) continue;
    const y = terrainHeight(cw.x, cw.z);
    const width = ROAD_W + WALK_W * 2 + 1.5;
    const bars = 5;
    for (let b = 0; b < bars; b++) {
      const off = (b - (bars - 1) / 2) * (width / bars);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, width), crossMat);
      bar.position.set(cw.x, y + 0.16, cw.z + off);
      root.add(bar);
    }
    // stop line at one side
    if (cw.x === 0 && cw.z === -180) {
      const stop = new THREE.Mesh(new THREE.BoxGeometry(14, 0.05, 0.3), crossMat);
      stop.position.set(0, y + 0.16, -ROAD_W / 2 - 0.6);
      root.add(stop);
    }
  }

  // manhole covers
  const mhMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.7, roughness: 0.5 });
  for (let i = 0; i < 18; i++) {
    const angle = rng.next() * Math.PI * 2;
    const radius = 60 + rng.next() * 280;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    if (!inCore(x, z)) continue;
    const y = terrainHeight(x, z);
    if (y < 0.2) continue;
    const mh = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), mhMat);
    mh.position.set(x, y + 0.12, z);
    mh.rotation.x = -Math.PI / 2;
    mh.rotation.z = rng.next() * Math.PI;
    root.add(mh);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 12), new THREE.MeshStandardMaterial({ color: 0x1a1a1e, metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }));
    ring.position.copy(mh.position);
    ring.rotation.copy(mh.rotation);
    root.add(ring);
  }

  // storm drains (small grate near curb)
  const drainMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < 22; i++) {
    const angle = rng.next() * Math.PI * 2;
    const radius = 80 + rng.next() * 260;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    if (!inCore(x, z)) continue;
    const y = terrainHeight(x, z);
    if (y < 0.2) continue;
    const side = rng.bool(0.5) ? 1 : -1;
    const off = (ROAD_W / 2 + WALK_W / 2) + (side === 1 ? 1.2 : -1.2);
    const drain = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.3), drainMat);
    drain.position.set(x, y + 0.13, z + off);
    root.add(drain);
    for (let g = 0; g < 3; g++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.04), drainMat);
      bar.position.set(x, y + 0.16, z + off + (g - 1) * 0.16);
      root.add(bar);
    }
  }

  // parking Ts (perpendicular to curb) near curbs
  const parkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff), toneMapped: false });
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + rng.next() * 0.3;
    const radius = 70 + rng.next() * 260;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    if (!inCore(x, z)) continue;
    const y = terrainHeight(x, z);
    if (y < 0.2) continue;
    const side = rng.bool(0.5) ? 1 : -1;
    const off = (ROAD_W / 2 + WALK_W / 2) + (side === 1 ? 0.8 : -0.8);
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.22), parkMat);
    t.position.set(x, y + 0.16, z + off);
    t.rotation.y = angle + (side === 1 ? Math.PI / 2 : -Math.PI / 2);
    root.add(t);
  }
}

// ---- overhead cables spanning the street
function addOverheadCables(root, rng, terrainHeight) {
  const LINES = [];
  for (let i = 0; i < 12; i++) LINES.push(-605 + 110 * i);

  // pole pairs + wire along a subset of streets
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < LINES.length - 1; i++) {
    const x1 = LINES[i], x2 = LINES[i + 1];
    if (Math.abs(x1) > CORE_HALF || Math.abs(x2) > CORE_HALF) continue;
    const len = Math.abs(x2 - x1);
    if (len < 60) continue;
    const step = 40;
    for (let s = 0; s < len; s += step) {
      const px = x1 + (x2 - x1) * (s / len);
      const pz = 0;
      if (!inCore(px, pz)) continue;
      const y = terrainHeight(px, pz);
      if (y < 0.2) continue;
      for (const side of [-1, 1]) {
        const off = side * (14.5);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.2, 6), poleMat);
        pole.position.set(px, y + 2.1, pz + off);
        root.add(pole);
        // wire from this pole to the next
        if (s + step < len) {
          const nx = x1 + (x2 - x1) * ((s + step) / len);
          const ny = terrainHeight(nx, pz);
          const wireMat = new THREE.LineBasicMaterial({ color: 0x6a6a6a });
          const pts = [
            new THREE.Vector3(px, y + 3.6, pz + off),
            new THREE.Vector3(nx, ny + 3.6, pz + off),
          ];
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const wire = new THREE.LineSegments(geo, wireMat);
          root.add(wire);
        }
      }
    }
  }
}

// ---- building placement with overlap avoidance (grid + fallback)
// True when any point on the building's footprint (rotated corners and edge midpoints, 1.2 m clearance)
// lies on a road. Works for any yaw, so rotated and multi-part footprints stay out of the lanes.
function footprintOnRoad(opts, b, cx, cz) {
  if (!opts.onStreet) return false;
  const yaw = b.yaw || 0, c = Math.cos(yaw), sn = Math.sin(yaw);
  const hw = b.w / 2 + 1.2, hd = b.d / 2 + 1.2;
  const local = [[0, 0], [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [0, -hd], [0, hd], [-hw, 0], [hw, 0]];
  for (const [lx, lz] of local) {
    const px = cx + lx * c + lz * sn, pz = cz - lx * sn + lz * c;
    if (opts.onStreet(px, pz, 0.8)) return true;
  }
  return false;
}

function placeBuildings(root, rng, terrainHeight, models, opts = {}) {
  const count = 260 + rng.int(0, 120); // ~260-380 buildings
  const placed = [];
  const GRID = 14;
  const gridCells = new Map();

  function cellKey(x, z) { const gx = Math.round(x / GRID), gz = Math.round(z / GRID); return gx + ',' + gz; }

  function cellOccupied(gx, gz, minDist) {
    const k = gx + ',' + gz;
    const arr = gridCells.get(k);
    if (!arr) return false;
    for (const p of arr) {
      if (Math.hypot(p.x - (gx * GRID), p.z - (gz * GRID)) < minDist) return true;
    }
    return false;
  }

  for (let i = 0; i < count; i++) {
    let b;
    let attempts = 0;
    let placedOk = false;
    do {
      b = genBuilding(rng, terrainHeight);
      const gx = Math.round(b.x / GRID), gz = Math.round(b.z / GRID);
      // footprint radius ~ half diagonal + 1 m alley
      const r = Math.hypot(b.w / 2 + 0.6, b.d / 2 + 0.6);
      let overlap = false;
      for (let dx = -1; dx <= 1 && !overlap; dx++) {
        for (let dz = -1; dz <= 1 && !overlap; dz++) {
          if (cellOccupied(gx + dx, gz + dz, r)) overlap = true;
        }
      }
      // keep buildings off the road corridor (rotated footprint corners + edge midpoints, 1.2 m clearance)
      let onRoad = footprintOnRoad(opts, b, b.x, b.z);
      // keep the free-roam spawn area clear
      if (Math.hypot(b.x - 10, b.z - 7) < 14 + Math.max(b.w, b.d) / 2) onRoad = true;
      if (!overlap && !onRoad && inCore(b.x, b.z) && terrainHeight(b.x, b.z) > 0.3) {
        placedOk = true;
        const k = cellKey(b.x, b.z);
        let arr = gridCells.get(k);
        if (!arr) gridCells.set(k, arr = []);
        arr.push({ x: b.x, z: b.z });
      }
      attempts++;
      if (attempts > 25) {
        // fallback grid
        const g = CORE_HALF * 0.68;
        const sc = (CORE_HALF * 2) / Math.ceil(Math.sqrt(count));
        const gx2 = ((i % Math.ceil(CORE_HALF / sc)) - Math.ceil(CORE_HALF / (2 * sc))) * sc + (rng.next() - 0.5) * sc * 0.4;
        const gz2 = ((Math.floor(i / Math.ceil(CORE_HALF / sc)) % Math.ceil(CORE_HALF / sc)) - Math.ceil(CORE_HALF / (2 * sc))) * sc + (rng.next() - 0.5) * sc * 0.4;
        const fRoad = footprintOnRoad(opts, b, gx2, gz2);
        if (!fRoad && inCore(gx2, gz2) && terrainHeight(gx2, gz2) > 0.3) {
          b.x = gx2; b.z = gz2;
          placedOk = true;
        }
        attempts = 1000;
      }
    } while (!placedOk && attempts < 1000);

    if (!placedOk) continue;
    buildBuilding(b, root, rng, terrainHeight, models);
    // Collider matches the building mesh: same centre, same rotation axes, covers bay windows and stoops.
    if (opts.addBox) {
      const yaw = b.yaw || 0, ax = Math.cos(yaw), az = -Math.sin(yaw), bx = -az, bz = ax;
      const hu = b.w / 2 + 0.35, hv = b.d / 2 + 0.35;
      const hx = Math.abs(ax) * hu + Math.abs(bx) * hv, hz = Math.abs(az) * hu + Math.abs(bz) * hv;
      opts.addBox(b.x, b.z, hx, hz, ax, az, hu, hv);
    }
    placed.push(b);
  }
  return placed;
}

// ---- district root
export function buildDistrict(scene, terrainHeight, rndSeed = 90909, opts = {}) {
  const root = new THREE.Group();
  root.name = 'hero-core-district';
  root.frustumCulled = false;

  const rng = makeRng(rndSeed);
  const models = (window.SFU_DISTRICT_MODELS || {}) ;

  // Lay the compact-district street wall inside CORE_HALF (~700 m across, same area as herocore buildDistrict).
  placeBuildings(root, rng, terrainHeight, models, opts);

  // Street props
  addStreetProps(root, rng, terrainHeight);

  // Road surface + markings
  addSurfaceMarkings(root, rng, terrainHeight);

  // Overhead cables removed: the thin line marks read as stray white dashes in game

  scene.add(root);
  return { root, buildings: [] };
}

// ---- cleanup helper (not strictly required; present for symmetry with other modules)
export function disposeDistrict() {
  FACADE_CACHE.forEach((m) => { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); });
  FACADE_CACHE.clear();
}
