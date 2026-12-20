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

// Brick wall: mortar joints, per-brick tone, grime runs and faded patches.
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
    }
  }
  // weather stains: vertical drips and faded patches
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = r() * H * 0.6, len = 30 + r() * 170, w = 3 + r() * 14;
    const gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(24,20,16,${0.10 + r() * 0.12})`); gr.addColorStop(1, 'rgba(24,20,16,0)');
    g.fillStyle = gr; g.fillRect(x, y, w, len);
  }
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(235,225,205,${0.05 + r() * 0.06})`; g.beginPath(); g.ellipse(r() * W, r() * H, 30 + r() * 70, 18 + r() * 50, r() * 3, 0, 7); g.fill(); }
  return c;
}

// Stucco: trowel mottle, hairline cracks, water streaks and sun-faded patches.
export function stuccoCanvas(base, seed = 1) {
  const W = 512, H = 512, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5200; i++) {
    const s = r();
    g.fillStyle = s < 0.5 ? `rgba(255,255,255,${0.02 + r() * 0.05})` : `rgba(40,35,28,${0.02 + r() * 0.05})`;
    g.fillRect(r() * W, r() * H, 1 + r() * 5, 1 + r() * 3);
  }
  for (let i = 0; i < 12; i++) {
    const x = r() * W, y = r() * H * 0.5, len = 40 + r() * 190;
    const gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(52,46,36,${0.10 + r() * 0.1})`); gr.addColorStop(1, 'rgba(52,46,36,0)');
    g.fillStyle = gr; g.fillRect(x, y, 5 + r() * 20, len);
  }
  // hairline cracks
  g.strokeStyle = 'rgba(42,36,30,0.38)'; g.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 14; k++) { x += (r() - 0.5) * 34; y += 8 + r() * 20; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(240,230,205,${0.04 + r() * 0.06})`; g.beginPath(); g.ellipse(r() * W, r() * H, 36 + r() * 80, 20 + r() * 55, r() * 3, 0, 7); g.fill(); }
  return c;
}

// Concrete paving: slab seams, aggregate, stains and worn edges.
export function concreteCanvas(base = '#8b8a84', seed = 7) {
  const W = 512, H = 512, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 7000; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.02 + r() * 0.04})` : `rgba(20,20,18,${0.02 + r() * 0.06})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(35,33,28,${0.03 + r() * 0.07})`; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 55, 6 + r() * 30, r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(30,30,28,0.55)'; g.lineWidth = 3;
  for (let x = 0; x <= W; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y <= H; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.strokeStyle = 'rgba(245,240,225,0.12)'; g.lineWidth = 1;
  for (let x = 3; x <= W; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  return c;
}

// Asphalt: aggregate, oil stains, repaired seams, worn wheel tracks and hairline cracks.
export function asphaltCanvas(seed = 11) {
  const W = 512, H = 512, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = '#282a2e'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 16000; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(190,190,185,${0.03 + r() * 0.07})` : `rgba(0,0,0,${0.05 + r() * 0.1})`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  // oil / water stains
  for (let i = 0; i < 18; i++) { const gr = g.createRadialGradient(r() * W, r() * H, 2, r() * W, r() * H, 30 + r() * 70); gr.addColorStop(0, 'rgba(8,8,10,0.28)'); gr.addColorStop(1, 'rgba(8,8,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  // patch rectangles (slightly different tone)
  for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * H, w = 50 + r() * 140, h = 32 + r() * 90; g.fillStyle = `rgba(${r() < 0.5 ? '12,12,14' : '85,86,88'},${0.16 + r() * 0.12})`; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(6,6,8,0.5)'; g.lineWidth = 2; g.strokeRect(x, y, w, h); }
  // hairline cracks
  g.strokeStyle = 'rgba(8,8,10,0.6)'; g.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) { let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  // worn wheel tracks
  for (const x of [W * 0.22, W * 0.4, W * 0.62, W * 0.8]) { const gr = g.createLinearGradient(x - 26, 0, x + 26, 0); gr.addColorStop(0, 'rgba(120,122,126,0)'); gr.addColorStop(0.5, 'rgba(120,122,126,0.11)'); gr.addColorStop(1, 'rgba(120,122,126,0)'); g.fillStyle = gr; g.fillRect(x - 26, 0, 52, H); }
  return c;
}

// Neon shop sign with glow.
export function signCanvas(text, ink = '#ff3bd4', bg = '#0b0c12') {
  const W = 512, H = 128, c = mk(W, H), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 64px "Arial Black", Impact, sans-serif';
  g.shadowColor = ink; g.shadowBlur = 26; g.fillStyle = ink; g.fillText(text, W / 2, H / 2 + 2, W - 44);
  g.shadowBlur = 8; g.fillStyle = 'rgba(255,255,255,0.72)'; g.globalAlpha = 0.7; g.fillText(text, W / 2, H / 2 + 2, W - 44);
  g.globalAlpha = 1; g.shadowBlur = 0;
  return c;
}

// Striped fabric awning.
export function awningCanvas(a = '#8c1f2b', b = '#e6d9c2') {
  const W = 256, H = 128, c = mk(W, H), g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, W, H);
  g.fillStyle = b; for (let x = 0; x < W; x += 44) g.fillRect(x, 0, 20, H);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 6, 1 + Math.random() * 2); }
  return c;
}

export function woodCanvas(base = '#6a4a30', seed = 5) {
  const W = 256, H = 256, c = mk(W, H), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 16) { g.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.15})`; g.fillRect(0, y, W, 1.5); for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`; g.fillRect(r() * W, y + 2, 20 + r() * 60, 1); } }
  return c;
}
