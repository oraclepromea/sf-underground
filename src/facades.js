// SF Underground - Phase 5: varied facade materials (procedural canvas textures + emissive window maps).
// Every San Francisco building style gets its own albedo / emissive pair: brick row houses, brownstone,
// Victorian painted-lady fronts with bay windows, SoMa warehouses, glass curtain-wall towers, art-deco stone.
// Each tile covers 12 m x 12 m (TILE in sfworld.js), so the canvas is drawn as 4 floors x 4 bays by default.
import * as THREE from './three.js';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }

// Draws a facade albedo and its emissive (lit windows) map on two 256 px canvases.
function facade(style, seed) {
  const S = 256, c = document.createElement('canvas'), e = document.createElement('canvas');
  c.width = c.height = e.width = e.height = S;
  const g = c.getContext('2d'), eg = e.getContext('2d'), rnd = rng(seed);
  eg.fillStyle = '#000'; eg.fillRect(0, 0, S, S);
  const cols = style.cols, rows = style.rows, cw = S / cols, ch = S / rows;
  const lit = (x, y, w, h, warm) => {
    if (rnd() < 0.38) return;
    const pal = warm ? ['#ffd38a', '#ffe3b4', '#ffbe6a', '#fff0cf'] : ['#bcdcff', '#d8eeff', '#9fd0ff', '#e8f3ff'];
    eg.fillStyle = pal[(rnd() * pal.length) | 0]; eg.fillRect(x, y, w, h);
  };
  const win = (x, y, w, h, warm, arch, frame) => {
    if (frame) { g.fillStyle = frame; g.fillRect(x - 2, y - 2, w + 4, h + 5); }
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, style.glass ? '#20344c' : '#16202e'); gr.addColorStop(0.55, style.glass ? '#3a6a8a' : '#22344a'); gr.addColorStop(1, style.glass ? '#5a8aa8' : '#101824');
    g.fillStyle = gr;
    if (arch) { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); g.fill(); }
    else g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(230,230,235,0.5)'; g.fillRect(x + w / 2 - 0.7, y, 1.4, h); if (style.mullion) { g.fillRect(x, y + h * 0.5 - 0.7, w, 1.4); }
    lit(x + 1.5, y + 1.5, w - 3, h - 3, warm);
    if (frame) { g.fillStyle = frame; g.fillRect(x - 4, y + h + 2, w + 8, 3); }
  };
  // wall base with noise and horizontal bands
  g.fillStyle = style.wall; g.fillRect(0, 0, S, S);
  if (style.brick) {
    for (let y = 0; y < S; y += 6) {
      g.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.08})`; g.fillRect(0, y, S, 1);
      for (let x = (y / 6 % 2) * 7; x < S; x += 14) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,235,220' : '20,10,8'},${0.04 + rnd() * 0.07})`; g.fillRect(x, y + 1, 13, 5); }
    }
  } else if (style.stone) {
    for (let y = 0; y < S; y += 16) { g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, y, S, 1.5); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, y + 2, S, 2); }
  } else {
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.05})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 2 + rnd() * 6); }
  }
  for (let r = 0; r < rows; r++) {
    const y0 = r * ch;
    // floor line / cornice
    g.fillStyle = style.trim || 'rgba(235,225,205,0.55)'; g.fillRect(0, y0 + ch - 3, S, 3);
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, y0 + ch, S, 2);
    for (let i = 0; i < cols; i++) {
      const x0 = i * cw;
      if (style.bay) {
        // projecting bay window: lighter panel with tall 3-part window and a little roof line
        g.fillStyle = style.bayCol; g.fillRect(x0 + cw * 0.08, y0 + 4, cw * 0.84, ch - 8);
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x0 + cw * 0.08, y0 + 4, 2, ch - 8); g.fillRect(x0 + cw * 0.92 - 2, y0 + 4, 2, ch - 8);
        win(x0 + cw * 0.16, y0 + ch * 0.16, cw * 0.2, ch * 0.6, style.warm, false, style.frame);
        win(x0 + cw * 0.4, y0 + ch * 0.16, cw * 0.2, ch * 0.6, style.warm, false, style.frame);
        win(x0 + cw * 0.64, y0 + ch * 0.16, cw * 0.2, ch * 0.6, style.warm, false, style.frame);
      } else if (style.glass) {
        const x = x0 + 1, y = y0 + 1, w = cw - 2, h = ch - 2;
        const gr = g.createLinearGradient(x, y, x + w, y + h);
        gr.addColorStop(0, style.wall); gr.addColorStop(0.5, style.glassA || '#4a86a8'); gr.addColorStop(1, style.glassB || '#14283c');
        g.fillStyle = gr; g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(180,210,230,0.35)'; g.fillRect(x, y, w, 1.5); g.fillRect(x, y, 1.5, h);
        g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + w / 2 - 0.8, y, 1.6, h);
        lit(x + 3, y + 3, w / 2 - 5, h - 6, style.warm);
      } else {
        const w = cw * (style.winW || 0.46), h = ch * (style.winH || 0.58);
        win(x0 + (cw - w) / 2, y0 + (ch - h) * 0.42, w, h, style.warm, style.arch, style.frame);
        if (style.awning) { g.fillStyle = style.awning; g.fillRect(x0 + cw * 0.1, y0 + ch - 16, cw * 0.8, 8); g.fillStyle = 'rgba(255,255,255,0.25)'; for (let k = 0; k < 4; k++) g.fillRect(x0 + cw * 0.1 + k * cw * 0.2, y0 + ch - 16, cw * 0.1, 8); }
      }
    }
  }
  return { map: tex(c), emissiveMap: tex(e) };
}

const STYLES = {
  brickred:   { cols: 4, rows: 4, wall: '#9a4e3c', brick: true, warm: true, arch: true, frame: '#d8cbb8', winW: 0.44, winH: 0.62, trim: 'rgba(240,225,200,0.6)' },
  brownstone: { cols: 3, rows: 3, wall: '#7a5f4c', stone: true, warm: true, arch: true, frame: '#c9b89e', winW: 0.5, winH: 0.66, trim: 'rgba(230,210,180,0.55)' },
  victorian:  { cols: 4, rows: 4, wall: '#d8d0c4', bay: true, bayCol: '#efe7da', frame: '#ffffff', warm: true, winW: 0.46, winH: 0.6, trim: 'rgba(255,250,240,0.7)' },
  warehouse:  { cols: 2, rows: 3, wall: '#8a4636', brick: true, mullion: true, warm: false, frame: '#3a3f46', winW: 0.72, winH: 0.66, arch: true, trim: 'rgba(225,205,185,0.5)' },
  deco:       { cols: 4, rows: 5, wall: '#b7b0a2', stone: true, warm: true, frame: '#6e6a62', winW: 0.36, winH: 0.7, trim: 'rgba(245,240,225,0.6)' },
  glass:      { cols: 6, rows: 6, wall: '#14202e', glass: true, glassA: '#3f7a9c', glassB: '#0e1c2c', warm: false, mullion: true },
  glasswarm:  { cols: 5, rows: 5, wall: '#1a2230', glass: true, glassA: '#6a6a8a', glassB: '#161c2a', warm: true, mullion: true },
  apart:      { cols: 5, rows: 4, wall: '#b9b4a8', warm: true, frame: '#e8e2d4', winW: 0.5, winH: 0.52, awning: '#7a2d2d', trim: 'rgba(240,235,220,0.55)' },
};

// Returns a material map keyed by style name (to merge into sfworld's bMat).
export function buildFacadeMaterials(T) {
  const out = {};
  let seed = 1000;
  const rough = { brickred: 0.88, brownstone: 0.86, victorian: 0.8, warehouse: 0.86, deco: 0.74, glass: 0.24, glasswarm: 0.26, apart: 0.82 };
  const metal = { brickred: 0.04, brownstone: 0.05, victorian: 0.04, warehouse: 0.06, deco: 0.12, glass: 0.72, glasswarm: 0.68, apart: 0.05 };
  const env = { brickred: 0.45, brownstone: 0.45, victorian: 0.5, warehouse: 0.5, deco: 0.6, glass: 1.4, glasswarm: 1.35, apart: 0.5 };
  for (const k in STYLES) {
    const f = facade(STYLES[k], seed += 37);
    f.map.anisotropy = 8; f.emissiveMap.anisotropy = 8;
    out[k] = new THREE.MeshStandardMaterial({ map: f.map, emissiveMap: f.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.92, roughness: rough[k], metalness: metal[k], envMapIntensity: env[k], color: 0xffffff });
  }
  return out;
}
export const FACADE_STYLES = Object.keys(STYLES);
