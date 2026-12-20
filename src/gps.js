/* SF Underground - GPS map + pin + HUD route guide.
   Owns: full-screen city map overlay (open on minimap double-click/tap),
   click-to-drop GPS pin, close/clear, and the HUD guide drawn on the round
   minimap every frame (route line + distance + compass arrow).
   Called from src/main.js (minimap section ownership only). */

import { sfWays, LL } from './world.js';
import * as D from './data.js';

const GPS_KEY = 'sfu-gps-pin-v1';
const MM_R = 320;
const MAP_W = 1024;

// ---- DOM refs (wired in initGPS) ----
let gpsMap, gpsCanvas, gpsCtx, gpsCloseBtn, gpsClearBtn;
let gpsGuide, gpsDist, gpsArrow, gpsMMCtx;

// ---- State ----
const state = {
  pin: null,     // { x, z }
  open: false,
  path: null,    // [[x,z], ...] road path player -> pin (null -> straight fallback)
  graph: null,
};
// ---- Test/debug accessors ----
let mapStats = { districts: 0, pins: 0, playerArrow: false };


// ---- Road graph built from sfWays(), cached once ----
function buildGraph() {
  const ways = sfWays();
  const nodeMap = new Map();
  const nodes = [];
  const adj = [];
  const grid = new Map();
  const cell = 60;
  const ck = (x, z) => (Math.floor(x / cell) | 0) + ',' + (Math.floor(z / cell) | 0);
  const addNode = (x, z) => {
    const k = x + ',' + z;
    let idx = nodeMap.get(k);
    if (idx === undefined) {
      idx = nodes.length;
      nodeMap.set(k, idx);
      nodes.push({ x, z });
      adj.push([]);
      let arr = grid.get(ck(x, z));
      if (!arr) { arr = []; grid.set(ck(x, z), arr); }
      arr.push(idx);
    }
    return idx;
  };
  for (const w of ways) {
    const pts = w.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const ia = addNode(a[0], a[1]), ib = addNode(b[0], b[1]);
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d > 0.001) { adj[ia].push({ to: ib, dist: d }); adj[ib].push({ to: ia, dist: d }); }
    }
  }
  return { nodes, adj, grid, cell };
}

function nearestNodeIdx(g, x, z, maxDist) {
  maxDist = maxDist || 140;
  const cell = g.cell;
  const cx0 = Math.floor((x - maxDist) / cell), cx1 = Math.floor((x + maxDist) / cell);
  const cy0 = Math.floor((z - maxDist) / cell), cy1 = Math.floor((z + maxDist) / cell);
  let best = -1, bestD = maxDist;
  for (let cx = cx0; cx <= cx1; cx++) {
    for (let cy = cy0; cy <= cy1; cy++) {
      const arr = g.grid.get(cx + ',' + cy);
      if (!arr) continue;
      for (const idx of arr) {
        const n = g.nodes[idx];
        const d = Math.hypot(n.x - x, n.z - z);
        if (d < bestD) { bestD = d; best = idx; }
      }
    }
  }
  return best;
}

function dijkstra(g, from, to) {
  const n = g.nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  dist[from] = 0;
  const open = [from];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) { if (dist[open[i]] < dist[open[bi]]) bi = i; }
    const u = open[bi];
    open[bi] = open[open.length - 1]; open.pop();
    if (u === to) break;
    for (const e of g.adj[u]) {
      const nd = dist[u] + e.dist;
      if (nd < dist[e.to]) {
        dist[e.to] = nd; prev[e.to] = u;
        let inOpen = false;
        for (let i = 0; i < open.length; i++) { if (open[i] === e.to) { inOpen = true; break; } }
        if (!inOpen) open.push(e.to);
      }
    }
  }
  if (prev[to] === -1 && from !== to) return null;
  const path = [];
  let cur = to;
  while (cur !== -1) { path.push(g.nodes[cur]); cur = prev[cur]; }
  path.reverse();
  return path;
}

function findRoadPath(x0, z0, x1, z1) {
  if (!state.graph) state.graph = buildGraph();
  const g = state.graph;
  const si = nearestNodeIdx(g, x0, z0, 140);
  const ti = nearestNodeIdx(g, x1, z1, 140);
  if (si < 0 || ti < 0 || si === ti) return null;
  return dijkstra(g, si, ti);
}

// ---- World / player access (via the game's public hook, same object tests use) ----
function sfu() { return window.__sfu; }
function worldObj() { const s = sfu(); return s && s.world; }
function playerObj() { const s = sfu(); return s && s.player; }
function mmInfo() { const w = worldObj(); return w && w.mmInfo ? w.mmInfo : null; }
function minimapImage() { const w = worldObj(); return w && w.minimap ? w.minimap : null; }

// ---- Coordinate transforms (city minimap image is 1024x1024) ----
function worldToImg(wx, wz, info) {
  return [(wx - info.x0) * info.kx, (wz - info.z0) * info.kz];
}

// ---- District labels (the 8 named SF districts) ----
const DISTRICTS = [
  { name: 'Financial District',   x: LL(37.7905, -122.4010)[0], z: LL(37.7905, -122.4010)[1] },
  { name: 'Transbay',             x: LL(37.7890, -122.3960)[0], z: LL(37.7890, -122.3960)[1] },
  { name: 'Chinatown',            x: LL(37.7945, -122.4075)[0], z: LL(37.7945, -122.4075)[1] },
  { name: 'North Beach',          x: LL(37.8005, -122.4105)[0], z: LL(37.8005, -122.4105)[1] },
  { name: 'SoMa',                 x: LL(37.7780, -122.4000)[0], z: LL(37.7780, -122.4000)[1] },
  { name: 'Mission',              x: LL(37.7590, -122.4190)[0], z: LL(37.7590, -122.4190)[1] },
  { name: 'Castro / Haight',      x: LL(37.7650, -122.4360)[0], z: LL(37.7650, -122.4360)[1] },
  { name: 'Marina / Pacific Hts', x: LL(37.8020, -122.4400)[0], z: LL(37.8020, -122.4400)[1] },
];

// ---- Full-screen city map overlay ----
function openMap() {
  if (state.open) return;
  if (!minimapImage() || !mmInfo()) return;
  state.open = true;
  gpsMap.classList.add('open');
  if (gpsCanvas) { gpsCanvas.width = MAP_W; gpsCanvas.height = MAP_W; }
  drawMapScene();
}

function closeMap() {
  if (!state.open) return;
  state.open = false;
  gpsMap.classList.remove('open');
}

function drawMapScene() {
  if (!gpsCanvas || !gpsCtx || !minimapImage() || !mmInfo()) return;
  const info = mmInfo();
  const img = minimapImage();
  const W = gpsCanvas.width, H = gpsCanvas.height;
  gpsCtx.clearRect(0, 0, W, H);
  gpsCtx.drawImage(img, 0, 0, img.width, img.height, 0, 0, W, H);
  drawDistricts(info, W, H);
  drawRacePins(info, W, H);
  drawPlayerArrow(info, W, H);
  if (state.pin) drawPinMarker(info, W, H);
  // update test-accessible stats
  mapStats = { districts: DISTRICTS.length, pins: (D.SPRINTS || []).length + (D.CHECKPOINTS || []).length + (D.RIVALS || []).length, playerArrow: !!playerObj() };
}

function drawDistricts(info, W, H) {
  if (!gpsCtx) return;
  gpsCtx.save();
  for (const d of DISTRICTS) {
    const [ix, iy] = worldToImg(d.x, d.z, info);
    if (ix < -30 || ix > W + 30 || iy < -30 || iy > H + 30) continue;
    gpsCtx.beginPath();
    gpsCtx.arc(ix, iy, 3.5, 0, Math.PI * 2);
    gpsCtx.fillStyle = 'rgba(25,227,255,0.95)';
    gpsCtx.fill();
    gpsCtx.strokeStyle = 'rgba(255,255,255,0.85)';
    gpsCtx.lineWidth = 1.4;
    gpsCtx.stroke();
    gpsCtx.font = '600 11px system-ui, sans-serif';
    gpsCtx.fillStyle = 'rgba(255,255,255,0.94)';
    gpsCtx.strokeStyle = 'rgba(0,0,0,0.55)';
    gpsCtx.lineWidth = 2.6;
    gpsCtx.textAlign = 'center';
    gpsCtx.textBaseline = 'bottom';
    const tx = ix, ty = iy - 8;
    gpsCtx.strokeText(d.name, tx, ty);
    gpsCtx.fillText(d.name, tx, ty);
  }
  gpsCtx.restore();
}

function drawRacePins(info, W, H) {
  if (!gpsCtx) return;
  const races = [];
  const add = (r, color) => {
    if (!r || !r.route) return;
    const route = D.ROUTES[r.route];
    if (!route || !route.pts || !route.pts.length) return;
    const p = route.pts[0];
    races.push({ name: r.name || r.id, x: p.x, z: p.z, color });
  };
  for (const s of (D.SPRINTS || [])) add(s, '#7dffb0');
  for (const c of (D.CHECKPOINTS || [])) add(c, '#ffd23c');
  for (const rv of (D.RIVALS || [])) add(rv, '#ff6fe4');
  gpsCtx.save();
  gpsCtx.font = '500 9.5px system-ui, sans-serif';
  gpsCtx.textAlign = 'center';
  gpsCtx.textBaseline = 'bottom';
  for (const rc of races) {
    const [ix, iy] = worldToImg(rc.x, rc.z, info);
    if (ix < -20 || ix > W + 20 || iy < -20 || iy > H + 20) continue;
    gpsCtx.beginPath();
    gpsCtx.arc(ix, iy, 5, 0, Math.PI * 2);
    gpsCtx.fillStyle = rc.color;
    gpsCtx.globalAlpha = 0.92;
    gpsCtx.fill();
    gpsCtx.globalAlpha = 1;
    gpsCtx.strokeStyle = '#ffffff';
    gpsCtx.lineWidth = 1.6;
    gpsCtx.stroke();
    gpsCtx.beginPath();
    gpsCtx.moveTo(ix, iy + 5); gpsCtx.lineTo(ix, iy + 13);
    gpsCtx.strokeStyle = 'rgba(255,255,255,0.7)';
    gpsCtx.lineWidth = 1.4;
    gpsCtx.stroke();
    gpsCtx.strokeStyle = 'rgba(0,0,0,0.6)';
    gpsCtx.lineWidth = 2.4;
    gpsCtx.fillStyle = 'rgba(255,255,255,0.9)';
    gpsCtx.fillText(rc.name, ix, iy - 8);
  }
  gpsCtx.restore();
}

function drawPlayerArrow(info, W, H) {
  if (!gpsCtx) return;
  const p = playerObj();
  if (!p) return;
  const [ix, iy] = worldToImg(p.x, p.z, info);
  if (ix < -50 || ix > W + 50 || iy < -50 || iy > H + 50) return;
  gpsCtx.save();
  gpsCtx.translate(ix, iy);
  gpsCtx.rotate(Math.PI - p.yaw);
  gpsCtx.fillStyle = '#ffffff';
  gpsCtx.strokeStyle = '#0a0f18';
  gpsCtx.lineWidth = 2;
  gpsCtx.beginPath();
  gpsCtx.moveTo(0, -14);
  gpsCtx.lineTo(9, 9);
  gpsCtx.lineTo(0, 4);
  gpsCtx.lineTo(-9, 9);
  gpsCtx.closePath();
  gpsCtx.fill();
  gpsCtx.stroke();
  gpsCtx.restore();
  gpsCtx.beginPath();
  gpsCtx.arc(ix, iy, 3, 0, Math.PI * 2);
  gpsCtx.fillStyle = '#ffffff';
  gpsCtx.fill();
}

function drawPinMarker(info, W, H) {
  if (!gpsCtx) return;
  const [ix, iy] = worldToImg(state.pin.x, state.pin.z, info);
  if (ix < -20 || ix > W + 20 || iy < -20 || iy > H + 20) return;
  gpsCtx.save();
  gpsCtx.beginPath();
  gpsCtx.arc(ix, iy, 10, 0, Math.PI * 2);
  gpsCtx.fillStyle = 'rgba(255,70,90,0.95)';
  gpsCtx.fill();
  gpsCtx.strokeStyle = '#ffffff';
  gpsCtx.lineWidth = 2.5;
  gpsCtx.stroke();
  gpsCtx.beginPath();
  gpsCtx.moveTo(ix - 7, iy - 7); gpsCtx.lineTo(ix + 7, iy + 7);
  gpsCtx.moveTo(ix + 7, iy - 7); gpsCtx.lineTo(ix - 7, iy + 7);
  gpsCtx.strokeStyle = '#ffffff';
  gpsCtx.lineWidth = 2;
  gpsCtx.stroke();
  gpsCtx.font = '700 12px system-ui, sans-serif';
  gpsCtx.fillStyle = '#ffffff';
  gpsCtx.strokeStyle = 'rgba(0,0,0,0.7)';
  gpsCtx.lineWidth = 3;
  gpsCtx.textAlign = 'center';
  gpsCtx.textBaseline = 'bottom';
  gpsCtx.fillText('GPS PIN', ix, iy - 14);
  gpsCtx.restore();
}

// ---- Click / tap on the full-screen map drops a pin ----
function onMapClick(clientX, clientY) {
  if (!state.open || !gpsCanvas || !mmInfo()) return;
  const info = mmInfo();
  const rect = gpsCanvas.getBoundingClientRect();
  const cw = gpsCanvas.width, ch = gpsCanvas.height;
  // object-fit: cover — compute the displayed image rect inside the element
  const scale = Math.max(rect.width / cw, rect.height / ch);
  const dw = cw * scale, dh = ch * scale;
  const dx = (rect.width - dw) / 2, dy = (rect.height - dh) / 2;
  const ix = (clientX - rect.left - dx) / dw * cw;
  const iy = (clientY - rect.top - dy) / dh * ch;
  if (ix < 0 || ix > cw || iy < 0 || iy > ch) return;
  const wx = ix / info.kx + info.x0;
  const wz = iy / info.kz + info.z0;
  dropPin(wx, wz);
}

function dropPin(x, z) {
  state.pin = { x, z };
  state.path = findRoadPath(playerObj().x, playerObj().z, x, z);
  try { localStorage.setItem(GPS_KEY, JSON.stringify(state.pin)); } catch (e) { /* ignore */ }
}

function clearPin() {
  state.pin = null;
  state.path = null;
  try { localStorage.removeItem(GPS_KEY); } catch (e) { /* ignore */ }
}

// ---- HUD guide: update every frame from updateHUD ----
export function updateGPSHUD() {
  updateCount++;
  const p = playerObj();
  const r = sfu() && sfu().race;
  if (!p || !gpsGuide) return;
  if (!r) { gpsGuide.style.display = 'none'; if (gpsArrow) gpsArrow.style.transform = 'rotate(0deg)'; return; }
  if (state.open) {
    drawMapScene();
    gpsGuide.style.display = 'none';
    return;
  }
  const hasPin = !!state.pin;
  gpsGuide.style.display = hasPin ? 'flex' : 'none';
  if (!hasPin) {
    gpsDist.textContent = '0 m';
    if (gpsArrow) gpsArrow.style.transform = 'rotate(0deg)';
    return;
  }
  const dx = state.pin.x - p.x;
  const dz = state.pin.z - p.z;
  const dist = Math.hypot(dx, dz);
  gpsDist.textContent = fmtDist(dist);
  // compass: 0deg = north (-z in world). angle from north toward pin, clockwise.
  const angleToPin = Math.atan2(dx, -dz);
  if (gpsArrow) gpsArrow.style.transform = 'rotate(' + (angleToPin * 180 / Math.PI) + 'deg)';
  drawGuideLineOnMinimap(dx, dz, dist, p);
}

function drawGuideLineOnMinimap(dx, dz, dist, p) {
  if (!gpsMMCtx) return;
  const S = 168, R = MM_R;
  const M = (x, z) => [(x - p.x + R) * S / (2 * R), (z - p.z + R) * S / (2 * R)];
  const ctx = gpsMMCtx;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, S, S);
  ctx.clip();
  const showPath = (pts) => {
    let pen = false;
    for (const pt of pts) {
      const [x0, y0] = M(pt.x, pt.z);
      if (x0 < -20 || x0 > S + 20 || y0 < -20 || y0 > S + 20) { if (pen) { ctx.stroke(); pen = false; } continue; }
      if (!pen) { ctx.moveTo(x0, y0); pen = true; } else ctx.lineTo(x0, y0);
    }
    if (pen) ctx.stroke();
  };
  if (state.path && state.path.length > 1) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(4,8,16,0.85)'; showPath(state.path);
    ctx.beginPath(); ctx.lineWidth = 3.2; ctx.strokeStyle = '#19e3ff'; showPath(state.path);
  } else {
    const steps = Math.max(2, Math.min(80, Math.ceil(dist / 10)));
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({ x: p.x + dx * t, z: p.z + dz * t });
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(4,8,16,0.85)'; showPath(pts);
    ctx.beginPath(); ctx.lineWidth = 3.0; ctx.strokeStyle = '#ff7090'; showPath(pts);
  }
  const [px, py] = M(state.pin.x, state.pin.z);
  if (px >= -10 && px <= S + 10 && py >= -10 && py <= S + 10) {
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,70,90,0.95)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.restore();
}

function fmtDist(d) {
  if (d >= 1000) return (d / 1000).toFixed(2) + ' km';
  return Math.round(d) + ' m';
}

// ---- Wiring (called from main.js after DOM ready) ----
export function initGPS() {
  gpsMap = document.getElementById('gps-map');
  gpsCanvas = document.getElementById('gps-map-canvas');
  gpsCtx = gpsCanvas && gpsCanvas.getContext('2d');
  gpsCloseBtn = document.getElementById('gps-close');
  gpsClearBtn = document.getElementById('gps-clear');
  gpsGuide = document.getElementById('gps-guide');
  gpsDist = document.getElementById('gps-dist');
  gpsArrow = document.getElementById('gps-arrow');
  const minimapEl = document.getElementById('minimap');
  gpsMMCtx = minimapEl && minimapEl.getContext('2d');
  if (!gpsMap || !gpsCanvas || !gpsCtx) return;
  gpsCanvas.width = MAP_W;
  gpsCanvas.height = MAP_W;

  // restore a persisted pin (survives reload)
  let restored = null;
  try {
    const s = localStorage.getItem(GPS_KEY);
    if (s) { const p = JSON.parse(s); if (p && typeof p.x === 'number' && typeof p.z === 'number') restored = p; }
  } catch (e) { /* ignore */ }
  if (restored) {
    const p = playerObj();
    state.pin = restored;
    state.path = p ? findRoadPath(p.x, p.z, restored.x, restored.z) : null;
  }

  gpsCloseBtn.addEventListener('click', (e) => { e.stopPropagation(); closeMap(); });
  gpsClearBtn.addEventListener('click', (e) => { e.stopPropagation(); clearPin(); updateGPSHUD(); });
  gpsCanvas.addEventListener('click', (e) => { if (state.open) onMapClick(e.clientX, e.clientY); });
  window.addEventListener('resize', () => { if (state.open) drawMapScene(); });
}

// ---- Minimap event bindings: double-click and double-tap open the full-screen map ----
export function bindMinimapEvents(mmWrap) {
  if (!mmWrap) return;
  let lastTap = 0;
  mmWrap.addEventListener('dblclick', (e) => { e.preventDefault(); openMap(); });
  mmWrap.addEventListener('pointerdown', (e) => {
    const now = performance.now();
    if (now - lastTap < 350) { e.preventDefault(); openMap(); }
    lastTap = now;
  });
}

// ---- Accessors for tests ----
export function gpsState() {
  return {
    open: state.open,
    pin: state.pin ? { x: state.pin.x, z: state.pin.z } : null,
    path: state.path ? state.path.map(pt => ({ x: pt.x, z: pt.z })) : null,
  };
}
export function getMapStats() { return mapStats; }

// Expose a test hook on window.__gps (same pattern as window.__sfu in main.js).
// These are read-only from tests; the real interaction goes through the DOM events.
let updateCount = 0;
export function updateCountStats() { return { updateCount }; }
if (typeof window !== 'undefined') {
  window.__gps = { gpsState, getMapStats, updateCountStats, updateGPSHUD };
}
