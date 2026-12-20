import * as THREE from '../node_modules/three/build/three.module.js';
globalThis.SFU_THREE = THREE; globalThis.THREE = THREE;
const { terrainHeight, sfWays, ROAD_W } = await import('../src/sfworld.js');
const { ROUTES } = await import('/workspace/chats/8ca00443a2a7312a00642ff0/src/data.js');
const t0 = Date.now(); const ways = sfWays(); console.log('ways', ways.length, 'incl healed', ways.filter(w=>w.healed).length, 'ms', Date.now()-t0);
const SCELL = 40, sgrid = new Map(), segs = [];
for (const w of ways) { const hw = ROAD_W[w.cls] / 2; for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.2) continue; const id = segs.length; segs.push({ ax: a[0], az: a[1], ux: dx / len, uz: dz / len, len, hw, cls: w.cls, name: w.name }); const cells = new Set(); const n = Math.max(1, Math.ceil(len / 4)); for (let k = 0; k <= n; k++) { const ci = Math.floor((a[0] + dx * k / n) / SCELL), cj = Math.floor((a[1] + dz * k / n) / SCELL); for (let ii = ci - 1; ii <= ci + 1; ii++) for (let jj = cj - 1; jj <= cj + 1; jj++) cells.add(ii + ',' + jj); } for (const k of cells) { let arr = sgrid.get(k); if (!arr) sgrid.set(k, arr = []); arr.push(id); } } }
function over(x, z) { const arr = sgrid.get(Math.floor(x / SCELL) + ',' + Math.floor(z / SCELL)); let best = 1e9; if (arr) for (const id of arr) { const s = segs[id]; let t = (x - s.ax) * s.ux + (z - s.az) * s.uz; t = Math.max(0, Math.min(s.len, t)); const d = Math.hypot(x - (s.ax + s.ux * t), z - (s.az + s.uz * t)) - s.hw; if (d < best) best = d; } return best; }
let fails = 0;
for (const id in ROUTES) {
  const pts = ROUTES[id].pts; let total = 0, worst = -1e9, off = 0, n = 0, minY = 1e9, maxY = -1e9, worstAt = null;
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); total += L; const k = Math.max(1, Math.ceil(L / 0.5)); for (let j = 0; j <= k; j++) { const t = j / k, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; const o = over(x, z); n++; if (o > 0.05) { off++; fails++; } if (o > worst) { worst = o; worstAt = [Math.round(x), Math.round(z)]; } const y = terrainHeight(x, z); if (y < minY) minY = y; if (y > maxY) maxY = y; } }
  console.log(id.padEnd(13), 'len', String(Math.round(total)).padStart(5), 'worstOver', worst.toFixed(2).padStart(6), worst > 0.05 ? 'OFF ' + off + '/' + n + ' at ' + worstAt : 'ON-ROAD', 'y', minY.toFixed(1), '..', maxY.toFixed(1));
}

console.log(fails ? `FAIL: ${fails} samples off the road (tolerance 0.05 m outside the asphalt edge)` : 'PASS: all 14 routes follow drivable roads only');
process.exit(fails ? 1 : 0);
