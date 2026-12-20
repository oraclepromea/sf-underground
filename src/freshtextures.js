// SF Underground - FRESH WORLD procedural texture helpers (worn PBR-ready canvases).
import * as THREE from './three.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function hexRGB(hex) { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function shade(hex, d) { const [r, g, b] = hexRGB(hex); const f = (v) => Math.max(0, Math.min(255, Math.round(v + d))); return `rgb(${f(r)},${f(g)},${f(b)})`; }
export function mixHex(a, b, t) { const A = hexRGB(a), B = hexRGB(b); return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`; }

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function canvasTex(c, rx = 1, ry = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}

// --- shared wear drawing helpers
function crack(g, r, x, y, len, width = 1.2, alpha = 0.6, color = '8,8,10') {
  g.strokeStyle = `rgba(${color},${alpha})`; g.lineWidth = width; g.beginPath(); g.moveTo(x, y);
  let px = x, py = y;
  for (let k = 0; k < len; k++) { px += (r() - 0.5) * 34; py += (r() - 0.5) * 30; g.lineTo(px, py); if (r() < 0.22) { const bx = px + (r() - 0.5) * 40, by = py + (r() - 0.5) * 30; g.lineTo(bx, by); g.moveTo(px, py); } }
  g.stroke(); g.lineWidth = 1;
}
function grimeStreaks(g, r, W, H, n, alpha = 0.12, color = '24,20,16', startFrac = 0.65) {
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H * startFrac, len = 30 + r() * 170, w = 3 + r() * 16;
    const gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(${color},${alpha * (0.7 + r() * 0.8)})`); gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr; g.fillRect(x, y, w, len);
  }
}
function blotches(g, r, W, H, n, color, a0 = 0.04, a1 = 0.14, rx0 = 22, rx1 = 95) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${color},${a0 + r() * (a1 - a0)})`; g.beginPath(); g.ellipse(r() * W, r() * H, rx0 + r() * rx1, rx0 * 0.55 + r() * rx1 * 0.6, r() * 3, 0, 7); g.fill(); }
}

// Brick wall: mortar joints, per-brick tone, chipped corners, soot, grime runs and faded patches.
export function brickCanvas(base, mortar, seed = 1, variant = 0) {
  const W = 512, H = 512, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = mortar; g.fillRect(0, 0, W, H);
  const bh = 26, bw = 74;
  for (let row = 0; row * bh < H; row++) {
    const off = (row % 2) * (bw / 2) + (variant ? 12 : 0);
    for (let x = -bw; x < W + bw; x += bw) {
      const v = (r() - 0.5) * 36;
      g.fillStyle = shade(base, v + (r() < 0.08 ? -28 : 0));
      g.fillRect(x + off + 2, row * bh + 2, bw - 3, bh - 3);
      if (r() < 0.2) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + off + 2 + r() * 40, row * bh + 4, 10 + r() * 16, 4); }
      if (r() < 0.12) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + off + 2, row * bh + 2, 10 + r() * 20, 7); }
      if (r() < 0.06) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + off + 2 + r() * 50, row * bh + 2, 3 + r() * 6, 5 + r() * 10); }
    }
  }
  grimeStreaks(g, r, W, H, 30, 0.14);
  blotches(g, r, W, H, 10, '235,225,205', 0.05, 0.11);
  blotches(g, r, W, H, 8, '20,18,16', 0.05, 0.14, 30, 80); // soot
  // a couple of structural cracks
  crack(g, r, r() * W, 0, 12, 1.3, 0.45, '30,24,20');
  crack(g, r, r() * W * 0.5, r() * H * 0.5, 8, 1.0, 0.4, '30,24,20');
  return c;
}

// Stucco: trowel mottle, hairline cracks, water streaks, sun-faded patches and chipped paint spots.
export function stuccoCanvas(base, seed = 1) {
  const W = 512, H = 512, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5200; i++) {
    const s = r();
    g.fillStyle = s < 0.5 ? `rgba(255,255,255,${0.02 + r() * 0.05})` : `rgba(40,35,28,${0.02 + r() * 0.05})`;
    g.fillRect(r() * W, r() * H, 1 + r() * 5, 1 + r() * 3);
  }
  grimeStreaks(g, r, W, H, 14, 0.14, '52,46,36', 0.55);
  blotches(g, r, W, H, 9, '240,230,205', 0.04, 0.10);
  blotches(g, r, W, H, 5, '40,36,30', 0.05, 0.12, 25, 70);
  // hairline cracks
  for (let i = 0; i < 6; i++) crack(g, r, r() * W, r() * H, 9 + Math.floor(r() * 6), 1, 0.42, '42,36,30');
  // chipped paint revealing darker plaster below
  for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * H, rx = 4 + r() * 12; g.fillStyle = `rgba(62,52,42,${0.25 + r() * 0.25})`; g.beginPath(); g.ellipse(x, y, rx, rx * (0.4 + r() * 0.4), r() * 3, 0, 7); g.fill(); }
  return c;
}

// Faded / weathered paint (trim, doors, accent bands, galvanised metal).
export function fadedPaintCanvas(base, seed = 1) {
  const W = 256, H = 256, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { const s = r(); g.fillStyle = s < 0.5 ? `rgba(255,255,255,${0.02 + r() * 0.05})` : `rgba(25,22,18,${0.02 + r() * 0.07})`; g.fillRect(r() * W, r() * H, 1 + r() * 8, 1 + r() * 3); }
  blotches(g, r, W, H, 8, '245,238,220', 0.06, 0.16, 12, 46);  // sun bleach
  blotches(g, r, W, H, 7, '36,30,24', 0.05, 0.14, 10, 38);     // dirt
  grimeStreaks(g, r, W, H, 10, 0.16, '40,32,24', 0.4);
  // chipped paint flakes (dark undercoat showing)
  for (let i = 0; i < 34; i++) {
    const x = r() * W, y = r() * H, rx = 2 + r() * 7;
    g.fillStyle = `rgba(${r() < 0.5 ? '54,40,30' : '28,24,20'},${0.35 + r() * 0.35})`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rx, y + (r() - 0.5) * 5); g.lineTo(x + (r() - 0.5) * 6, y + rx * 0.8); g.closePath(); g.fill();
  }
  crack(g, r, r() * W, r() * H * 0.5, 5, 1, 0.3, '40,32,24');
  return c;
}

// Rusty iron / weathered steel: dark metal with blistering rust patches and streaks.
export function rustCanvas(base = '#231f1c', rust = '#8a4a24', seed = 5, amount = 0.5) {
  const W = 256, H = 256, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.02 + r() * 0.04})` : `rgba(0,0,0,${0.04 + r() * 0.08})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  const n = Math.round(18 * amount + 4);
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, rad = 8 + r() * 34, gr = g.createRadialGradient(x, y, 1, x, y, rad);
    gr.addColorStop(0, `rgba(154,76,32,${0.45 + r() * 0.3})`); gr.addColorStop(0.55, `rgba(110,56,28,${0.25 + r() * 0.2})`); gr.addColorStop(1, 'rgba(70,38,22,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * (0.5 + r() * 0.5), r() * 3, 0, 7); g.fill();
    if (r() < 0.6) { const gr2 = g.createLinearGradient(0, y, 0, y + rad * 2.2); gr2.addColorStop(0, 'rgba(130,64,28,0.25)'); gr2.addColorStop(1, 'rgba(130,64,28,0)'); g.fillStyle = gr2; g.fillRect(x - 3, y, 6 + r() * 5, rad * 2.2); }
  }
  for (let i = 0; i < 28; i++) { g.fillStyle = `rgba(190,104,46,${0.25 + r() * 0.35})`; g.beginPath(); g.ellipse(r() * W, r() * H, 1 + r() * 4, 1 + r() * 4, 0, 0, 7); g.fill(); }
  return c;
}

// Dirty glass: dark reflective pane with grime film, water streaks, fingerprints, dust at the edges.
export function glassCanvas(seed = 3) {
  const W = 256, H = 256, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  const base = g.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#1c2c38'); base.addColorStop(0.55, '#22333f'); base.addColorStop(1, '#141f28');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  // sky reflection streaks
  for (let i = 0; i < 6; i++) { const x = r() * W, w = 10 + r() * 44; const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(160,190,210,0)'); gr.addColorStop(0.5, `rgba(170,195,215,${0.04 + r() * 0.08})`); gr.addColorStop(1, 'rgba(160,190,210,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, H); }
  // grime streaks and water marks
  grimeStreaks(g, r, W, H, 24, 0.22, '18,20,18', 0.9);
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(170,170,150,${0.10 + r() * 0.15})`; g.lineWidth = 1 + r() * 2; const x = r() * W, y = r() * H * 0.5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (r() - 0.5) * 8, y + 20, x + (r() - 0.5) * 8, y + 40, x + (r() - 0.5) * 10, y + 30 + r() * 70); g.stroke(); }
  // dust / fog blotches and fingerprints near edges
  blotches(g, r, W, H, 9, '150,150,135', 0.05, 0.14, 20, 60);
  for (let i = 0; i < 12; i++) { g.strokeStyle = `rgba(190,186,168,${0.10 + r() * 0.12})`; g.lineWidth = 1; const x = r() * W, y = H * (0.55 + r() * 0.4); g.beginPath(); g.ellipse(x, y, 5 + r() * 7, 8 + r() * 10, r(), 0, 7); g.stroke(); }
  // dirt build-up along the bottom edge and corners
  const bot = g.createLinearGradient(0, H * 0.72, 0, H); bot.addColorStop(0, 'rgba(44,40,32,0)'); bot.addColorStop(1, 'rgba(44,40,32,0.5)'); g.fillStyle = bot; g.fillRect(0, H * 0.72, W, H * 0.28);
  g.strokeStyle = 'rgba(24,22,18,0.35)'; g.lineWidth = 12; g.strokeRect(0, 0, W, H);
  return c;
}

// Lit apartment window: warm bulb glow with blinds / curtain silhouettes and dirty edges.
export function litGlassCanvas(seed = 4) {
  const W = 128, H = 128, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  const gr = g.createRadialGradient(W * 0.5, H * 0.42, 4, W * 0.5, H * 0.5, W * 0.8);
  gr.addColorStop(0, '#ffe3ae'); gr.addColorStop(0.45, '#e6a95e'); gr.addColorStop(1, '#6f471f');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const style = Math.floor(r() * 3);
  if (style === 0) { for (let y = 0; y < H * 0.55; y += 7) { g.fillStyle = 'rgba(40,26,14,0.35)'; g.fillRect(0, y, W, 2); } } // blinds
  else if (style === 1) { g.fillStyle = 'rgba(46,26,18,0.55)'; g.fillRect(0, 0, W * 0.24, H); g.fillRect(W * 0.78, 0, W * 0.22, H); g.fillStyle = 'rgba(255,225,180,0.25)'; g.fillRect(W * 0.26, H * 0.18, W * 0.5, H * 0.55); } // curtains
  else { g.fillStyle = 'rgba(36,24,16,0.4)'; g.fillRect(W * 0.58, H * 0.35, W * 0.2, H * 0.6); g.fillRect(W * 0.26, H * 0.62, W * 0.14, H * 0.4); } // furniture silhoutte
  // grime at the corners
  const d = g.createLinearGradient(0, H * 0.7, 0, H); d.addColorStop(0, 'rgba(30,20,12,0)'); d.addColorStop(1, 'rgba(30,20,12,0.55)'); g.fillStyle = d; g.fillRect(0, H * 0.7, W, H * 0.3);
  return c;
}

// Concrete paving: slab seams, aggregate, stains, cracks, gum spots, rust runs and worn edges.
export function concreteCanvas(base = '#8b8a84', seed = 7) {
  const W = 512, H = 512, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 7000; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.02 + r() * 0.04})` : `rgba(20,20,18,${0.02 + r() * 0.06})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  blotches(g, r, W, H, 22, '35,33,28', 0.03, 0.10, 10, 60);
  blotches(g, r, W, H, 8, '90,60,36', 0.05, 0.12, 12, 48); // rust / dirt
  grimeStreaks(g, r, W, H, 18, 0.12, '28,26,22', 0.95);
  // seams
  g.strokeStyle = 'rgba(26,26,24,0.62)'; g.lineWidth = 3;
  for (let x = 0; x <= W; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y <= H; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.strokeStyle = 'rgba(245,240,225,0.12)'; g.lineWidth = 1;
  for (let x = 3; x <= W; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  // random slab cracks
  for (let i = 0; i < 4; i++) crack(g, r, r() * W, r() * H, 9, 1.2, 0.5, '20,20,18');
  // chewing-gum / tar spots
  for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(18,18,18,${0.3 + r() * 0.35})`; g.beginPath(); g.ellipse(r() * W, r() * H, 2 + r() * 4, 2 + r() * 3, r() * 3, 0, 7); g.fill(); }
  return c;
}

// Asphalt: aggregate, oil stains, repaired seams, wheel tracks, alligator cracking and jagged cracks.
export function asphaltCanvas(seed = 11) {
  const W = 512, H = 512, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = '#282a2e'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 16000; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(190,190,185,${0.03 + r() * 0.07})` : `rgba(0,0,0,${0.05 + r() * 0.1})`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  // oil / water stains
  for (let i = 0; i < 18; i++) { const x = r() * W, y = r() * H, rad = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 2, x, y, rad); gr.addColorStop(0, 'rgba(8,8,10,0.3)'); gr.addColorStop(1, 'rgba(8,8,10,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  // patch rectangles (slightly different tone) with tar seams
  for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * H, w = 50 + r() * 140, h = 32 + r() * 90; g.fillStyle = `rgba(${r() < 0.5 ? '12,12,14' : '88,89,92'},${0.16 + r() * 0.14})`; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(4,4,6,0.65)'; g.lineWidth = 3; g.strokeRect(x, y, w, h); g.strokeStyle = 'rgba(130,130,128,0.10)'; g.lineWidth = 1; g.strokeRect(x + 4, y + 4, w - 8, h - 8); }
  // alligator cracking (checkerboard patch of hairline cracks)
  for (let a = 0; a < 3; a++) {
    const ox = r() * (W - 120), oy = r() * (H - 120), cols = 4 + Math.floor(r() * 4), rows = 4 + Math.floor(r() * 4), cw = 18 + r() * 12, ch = 16 + r() * 10;
    g.strokeStyle = 'rgba(6,6,8,0.55)'; g.lineWidth = 1;
    for (let i = 0; i <= cols; i++) { g.beginPath(); for (let j = 0; j <= rows; j++) { const x = ox + i * cw + (r() - 0.5) * 8, y = oy + j * ch + (r() - 0.5) * 6; j ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    for (let j = 0; j <= rows; j++) { g.beginPath(); for (let i = 0; i <= cols; i++) { const x = ox + i * cw + (r() - 0.5) * 8, y = oy + j * ch + (r() - 0.5) * 6; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  }
  // long jagged cracks with branches
  for (let i = 0; i < 14; i++) crack(g, r, r() * W, r() * H, 14, 1.2 + r() * 1.2, 0.68, '6,6,8');
  // crack sealant (glossy tar snake)
  for (let i = 0; i < 3; i++) crack(g, r, r() * W, r() * H, 10, 3, 0.55, '10,10,12');
  // worn wheel tracks
  for (const x of [W * 0.22, W * 0.4, W * 0.62, W * 0.8]) { const gr = g.createLinearGradient(x - 26, 0, x + 26, 0); gr.addColorStop(0, 'rgba(120,122,126,0)'); gr.addColorStop(0.5, 'rgba(120,122,126,0.11)'); gr.addColorStop(1, 'rgba(120,122,126,0)'); g.fillStyle = gr; g.fillRect(x - 26, 0, 52, H); }
  return c;
}

// Worn road paint: chipped, scratched and faded, with alpha wear for lane markings.
export function paintCanvas(color = '#d8d6c8', seed = 31) {
  const W = 256, H = 64, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.clearRect(0, 0, W, H); g.fillStyle = color; g.fillRect(0, 0, W, H);
  // chipped / worn-away patches (erase to transparent)
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(0,0,0,${0.35 + r() * 0.5})`; g.beginPath(); g.ellipse(r() * W, r() * H, 2 + r() * 12, 1 + r() * 4, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 20; i++) { g.strokeStyle = `rgba(0,0,0,${0.3 + r() * 0.4})`; g.lineWidth = 1 + r() * 2; const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 24, y + (r() - 0.5) * 10); g.stroke(); }
  g.globalCompositeOperation = 'source-over';
  // dust / grime embedded in paint
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(26,26,24,${0.05 + r() * 0.14})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 2); }
  return c;
}

// Neon shop sign with glow, sun-bleached face, dust, and a couple of half-dead tubes.
export function signCanvas(text, ink = '#ff3bd4', bg = '#0b0c12') {
  const W = 512, H = 128, c = mk(W, H), g = c.getContext('2d');
  const seed = (text.charCodeAt(0) * 31 + text.length * 7) >>> 0, r = rng(seed);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // faded backing panel stains
  blotches(g, r, W, H, 8, '90,85,70', 0.04, 0.1, 20, 70);
  g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 64px "Arial Black", Impact, sans-serif';
  g.shadowColor = ink; g.shadowBlur = 26; g.fillStyle = ink; g.fillText(text, W / 2, H / 2 + 2, W - 44);
  g.shadowBlur = 8; g.fillStyle = 'rgba(255,255,255,0.72)'; g.globalAlpha = 0.7; g.fillText(text, W / 2, H / 2 + 2, W - 44);
  g.globalAlpha = 1; g.shadowBlur = 0;
  // grime, water streaks and peeling film
  g.fillStyle = 'rgba(0,0,0,0.16)';
  for (let i = 0; i < 6; i++) { const x = r() * W; g.fillRect(x, 0, 14 + r() * 36, H); }
  for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(20,18,14,${0.15 + r() * 0.22})`; g.beginPath(); g.ellipse(r() * W, H * (0.55 + r() * 0.45), 3 + r() * 16, 2 + r() * 5, r() * 3, 0, 7); g.fill(); }
  // one darkened dead tube letter section
  const dx = W * (0.2 + r() * 0.6); g.fillStyle = 'rgba(8,8,10,0.42)'; g.fillRect(dx, 26, 46 + r() * 46, 76);
  return c;
}

// Striped fabric awning, sun faded with damp stains and tears at the valance.
export function awningCanvas(a = '#8c1f2b', b = '#e6d9c2', seed = 13) {
  const W = 256, H = 128, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = a; g.fillRect(0, 0, W, H);
  g.fillStyle = b; for (let x = 0; x < W; x += 44) g.fillRect(x, 0, 20, H);
  // sun bleaching along the top and dirt toward the valance
  const sun = g.createLinearGradient(0, 0, 0, H * 0.55); sun.addColorStop(0, 'rgba(240,225,200,0.22)'); sun.addColorStop(1, 'rgba(240,225,200,0)'); g.fillStyle = sun; g.fillRect(0, 0, W, H);
  const dirt = g.createLinearGradient(0, H * 0.6, 0, H); dirt.addColorStop(0, 'rgba(24,20,16,0)'); dirt.addColorStop(1, 'rgba(24,20,16,0.38)'); g.fillStyle = dirt; g.fillRect(0, H * 0.6, W, H * 0.4);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.09})`; g.fillRect(r() * W, r() * H, 2 + r() * 6, 1 + r() * 2); }
  blotches(g, r, W, H, 8, '18,16,14', 0.05, 0.16, 10, 34);
  // small tears / frayed patches
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(20,16,12,0.55)'; g.beginPath(); g.ellipse(r() * W, H * (0.7 + r() * 0.25), 2 + r() * 7, 1 + r() * 3, r(), 0, 7); g.fill(); }
  return c;
}

// Old painted timber: grain, peeling paint, damp darkening.
export function woodCanvas(base = '#6a4a30', seed = 5) {
  const W = 256, H = 256, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 16) { g.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.15})`; g.fillRect(0, y, W, 1.5); for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`; g.fillRect(r() * W, y + 2, 20 + r() * 60, 1); } }
  blotches(g, r, W, H, 7, '235,225,205', 0.05, 0.13, 10, 42);
  blotches(g, r, W, H, 6, '18,14,10', 0.05, 0.14, 10, 34);
  grimeStreaks(g, r, W, H, 8, 0.14, '20,14,10', 0.8);
  return c;
}

// Radial glow for additive light pools, neon pavement spill and lamp halos (white, tinted by material).
export function glowCanvas() {
  const W = 128, H = 128, c = mk(W, H), g = c.getContext('2d');
  const gr = g.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, W / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,0.72)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.28)'); gr.addColorStop(0.78, 'rgba(255,255,255,0.07)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return c;
}

// Grayscale wetness / roughness map for the road: dry-ish asphalt with dark damp patches, gutters and puddles.
export function wetRoughCanvas(seed = 17) {
  const W = 256, H = 256, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = 'rgb(150,150,150)'; g.fillRect(0, 0, W, H); // damp asphalt base roughness ~0.59
  // damp wheel-track bands (lower roughness, more reflective)
  for (const x of [W * 0.14, W * 0.32, W * 0.66, W * 0.84]) { const gr = g.createLinearGradient(x - 24, 0, x + 24, 0); gr.addColorStop(0, 'rgba(60,60,60,0)'); gr.addColorStop(0.5, 'rgba(60,60,60,0.55)'); gr.addColorStop(1, 'rgba(60,60,60,0)'); g.fillStyle = gr; g.fillRect(x - 24, 0, 48, H); }
  // wet sheets and puddles
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = r() * H, rx = 16 + r() * 44, ry = 10 + r() * 34, dark = 16 + r() * 46;
    const gr = g.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
    gr.addColorStop(0, `rgba(${dark},${dark},${dark},0.9)`); gr.addColorStop(0.55, `rgba(${dark + 20},${dark + 20},${dark + 20},0.55)`); gr.addColorStop(1, 'rgba(150,150,150,0)');
    g.fillStyle = gr; g.save(); g.translate(x, y); g.scale(1, ry / rx); g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
  }
  // dry rough islands
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(205,205,205,${0.15 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * W, r() * H, 14 + r() * 30, 8 + r() * 20, r() * 3, 0, 7); g.fill(); }
  return c;
}

// Classic green SF street-name blade sign (white lettering and border).
export function streetSignCanvas(name = 'LARKIN ST') {
  const W = 512, H = 128, c = mk(W, H), g = c.getContext('2d');
  g.fillStyle = '#1b5c3f'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#f1efe6'; g.lineWidth = 7; g.strokeRect(9, 9, W - 18, H - 18);
  g.fillStyle = '#f4f1e6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 70px "Helvetica Neue", Arial, sans-serif'; g.fillText(name, W / 2, H / 2 + 4, W - 50);
  // scuffs and rain streaks
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.05})`; g.fillRect(Math.random() * W, Math.random() * H, 8 + Math.random() * 30, 2 + Math.random() * 4); }
  return c;
}
