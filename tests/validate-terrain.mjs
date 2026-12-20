import * as THREE from '../node_modules/three/build/three.module.js';
globalThis.SFU_THREE = THREE; globalThis.THREE = THREE;
const { terrainHeight, terrainMeshY, sfWays } = await import('../src/sfworld.js');
const { ROUTES } = await import('../src/data.js');
const TB = { x0: -9200, x1: 5000, z0: -6800, z1: 6800 }, seg = 430;
const sx = (TB.x1 - TB.x0) / seg, sz = (TB.z1 - TB.z0) / seg;
const H = new Float32Array((seg + 1) * (seg + 1));
for (let iy = 0; iy <= seg; iy++) for (let ix = 0; ix <= seg; ix++) H[ix + iy * (seg + 1)] = terrainMeshY(TB.x0 + ix * sx, TB.z0 + iy * sz);
function meshY(x, z) {
  const fx = (x - TB.x0) / sx, fz = (z - TB.z0) / sz; const ix = Math.floor(fx), iy = Math.floor(fz);
  if (ix < 0 || iy < 0 || ix >= seg || iy >= seg) return null;
  const u = fx - ix, v = fz - iy, W = seg + 1;
  const ha = H[ix + iy * W], hb = H[ix + (iy + 1) * W], hc = H[ix + 1 + (iy + 1) * W], hd = H[ix + 1 + iy * W];
  return (u + v <= 1) ? ha + (hd - ha) * u + (hb - ha) * v : hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
}
function scan(pts) { let worst = -1e9, at = null, have = 0, tot = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); const k = Math.max(1, Math.ceil(L / 3)); for (let j = 0; j <= k; j++) { const t = j / k, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; tot++; const my = meshY(x, z); if (my == null) continue; have++; const d = my - terrainHeight(x, z); if (d > worst) { worst = d; at = [Math.round(x), Math.round(z)]; } } } return { worst, at, tot, have }; }
let bad = 0;
for (const id in ROUTES) { const r = scan(ROUTES[id].pts); if (r.worst > -0.05) bad++; console.log('route', id.padEnd(13), 'mesh-terrain max', r.worst.toFixed(2), r.worst > -0.05 ? 'POKES at ' + r.at : 'clear', r.have + '/' + r.tot); }
let worse = -1e9, wat = null, n = 0, clipped = 0, over1 = 0;
for (const w of sfWays()) { if (w.cls === 6) continue; for (const p of w.pts) { const my = meshY(p[0], p[1]); if (my == null) { clipped++; continue; } n++; const d = my - terrainHeight(p[0], p[1]); if (d > -0.05) over1++; if (d > worse) { worse = d; wat = [Math.round(p[0]), Math.round(p[1]), w.cls, w.name]; } } }
console.log('way vertices', n, 'off-mesh', clipped, 'poking>0', over1, 'worst', worse.toFixed(2), wat);
console.log('routes poking:', bad);

if (bad) { console.log('FAIL: terrain mesh pokes above the road surface on ' + bad + ' route(s)'); process.exit(1); }
console.log('PASS: terrain mesh stays below the road on every route');
