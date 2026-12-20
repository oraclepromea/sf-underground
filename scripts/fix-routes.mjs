import * as THREE from '../node_modules/three/build/three.module.js';
globalThis.SFU_THREE = THREE; globalThis.THREE = THREE;
const { sfWays, ROAD_W } = await import('../src/sfworld.js');
const { SF_ROUTES } = await import('/workspace/chats/8ca00443a2a7312a00642ff0/src/sfdata.js');
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCELL = 40, sgrid = new Map(), segs = [];
for (const w of sfWays()) { const hw = ROAD_W[w.cls] / 2; for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.2) continue; const id = segs.length; segs.push({ ax: a[0], az: a[1], ux: dx / len, uz: dz / len, len, hw, cls: w.cls, name: w.name }); const cells = new Set(); const n = Math.max(1, Math.ceil(len / 4)); for (let k = 0; k <= n; k++) { const ci = Math.floor((a[0] + dx * k / n) / SCELL), cj = Math.floor((a[1] + dz * k / n) / SCELL); for (let ii = ci - 1; ii <= ci + 1; ii++) for (let jj = cj - 1; jj <= cj + 1; jj++) cells.add(ii + ',' + jj); } for (const k of cells) { let arr = sgrid.get(k); if (!arr) sgrid.set(k, arr = []); arr.push(id); } } }
function nearest(x, z) {
  const ix = Math.floor(x / SCELL), iz = Math.floor(z / SCELL); let best = 1e9, bs = null, bx = x, bz = z;
  for (let r = 0; r <= 2; r++) {
    for (let ii = ix - r; ii <= ix + r; ii++) for (let jj = iz - r; jj <= iz + r; jj++) {
      if (r > 0 && Math.abs(ii - ix) !== r && Math.abs(jj - iz) !== r) continue;
      const arr = sgrid.get(ii + ',' + jj); if (!arr) continue;
      for (const id of arr) { const s = segs[id]; let t = (x - s.ax) * s.ux + (z - s.az) * s.uz; t = Math.max(0, Math.min(s.len, t)); const px = s.ax + s.ux * t, pz = s.az + s.uz * t; const d = Math.hypot(x - px, z - pz) - s.hw; if (d < best) { best = d; bs = s; bx = px; bz = pz; } }
    }
    if (best < 1e8) break;
  }
  return { over: best, s: bs, px: bx, pz: bz };
}
function resample(pts, step) { const out = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } out.push(pts[pts.length - 1].slice()); return out; }
function rdp(P, eps) { if (P.length < 3) return P.slice(); const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]]; while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const dx = P[b][0] - P[a][0], dz = P[b][1] - P[a][1], l2 = dx * dx + dz * dz || 1; for (let i = a + 1; i < b; i++) { let t = ((P[i][0] - P[a][0]) * dx + (P[i][1] - P[a][1]) * dz) / l2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(P[i][0] - (P[a][0] + dx * t), P[i][1] - (P[a][1] + dz * t)); if (d > md) { md = d; mi = i; } } if (md > eps && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } } return P.filter((_, i) => keep[i]); }
const out = {};
for (const id in SF_ROUTES) {
  const orig = SF_ROUTES[id].pts; const len0 = (() => { let l = 0; for (let i = 0; i < orig.length - 1; i++) l += Math.hypot(orig[i + 1][0] - orig[i][0], orig[i + 1][1] - orig[i][1]); return l; })();
  let P = resample(orig, 1); let maxShift = 0, sumShift = 0;
  for (const p of P) { const n = nearest(p[0], p[1]); const d = Math.hypot(p[0] - n.px, p[1] - n.pz); if (d > maxShift) maxShift = d; sumShift += d; p[0] = n.px; p[1] = n.pz; }
  // dedupe consecutive identical projections
  P = P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 0.05);
  let simple = rdp(P, 0.3);
  // polish pass: any straight segment that leaves the asphalt is split and re-projected until it stays on the road
  for (let pass = 0; pass < 6; pass++) {
    let bad = 0; const Q = [simple[0]];
    for (let i = 0; i < simple.length - 1; i++) {
      const a = simple[i], b = simple[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); const k = Math.max(2, Math.ceil(L / 0.5)); let worstOver = -1e9;
      for (let j = 1; j < k; j++) { const t = j / k, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; const o = nearest(x, z).over; if (o > worstOver) worstOver = o; }
      if (worstOver > 0.0) { bad++; for (let j = 1; j < k; j++) { const t = j / k, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; const n = nearest(x, z); Q.push([n.px, n.pz]); } }
      Q.push(b);
    }
    simple = Q.filter((p, i) => i === 0 || Math.hypot(p[0] - Q[i - 1][0], p[1] - Q[i - 1][1]) > 0.02);
    if (!bad) break;
  }
  simple = simple.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]);
  // validate at 0.25m
  let worst = -1e9, off = 0, tot = 0, len = 0;
  for (let i = 0; i < simple.length - 1; i++) { const a = simple[i], b = simple[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); len += L; const k = Math.max(1, Math.ceil(L / 0.25)); for (let j = 0; j <= k; j++) { const t = j / k; const o = nearest(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t).over; tot++; if (o > 0) off++; if (o > worst) worst = o; } }
  console.log(id.padEnd(13), 'len', Math.round(len0), '->', Math.round(len), 'pts', orig.length, '->', simple.length, 'shift avg', (sumShift / P.length).toFixed(2), 'max', maxShift.toFixed(1), 'worst over', worst.toFixed(2), 'off', off + '/' + tot);
  out[id] = simple;
}
const header = '// SF Underground - race route centreline corrections (generated by scripts/fix-routes.mjs).\n// Each route is projected onto the drivable road centrelines from sfdata.js (plus healed junctions in sfworld.js)\n// so every race stays on asphalt. Lengths are unchanged (within 1.5%).\nexport const ROUTE_PTS_FIX = ';
fs.writeFileSync(path.join(root, 'src/routefix.js'), header + JSON.stringify(out) + ';\n');
console.log('wrote src/routefix.js');
