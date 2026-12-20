// Phase 1 delivery: writes the new/updated source files, docs and tests from the base64 chunks in scripts/.b64,
// and applies the small Phase 1 edits to data.js, main.js, play.js and playbase.js.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'scripts', '.b64');
const parts = fs.readdirSync(dir).filter((f) => /^p\d+\.txt$/.test(f)).sort();
const b64 = parts.map((f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\s+/g, '')).join('');
const map = JSON.parse(zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8'));
for (const [rel, content] of Object.entries(map)) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}
console.log('wrote', Object.keys(map).length, 'files');

const patch = (rel, pairs) => {
  const abs = path.join(root, rel);
  let s = fs.readFileSync(abs, 'utf8');
  for (const [a, b] of pairs) {
    if (!s.includes(a)) throw new Error('patch anchor missing in ' + rel + ': ' + a.slice(0, 60));
    s = s.replace(a, b);
  }
  fs.writeFileSync(abs, s);
};

patch('src/data.js', [
  ["import { SF_ROUTES } from './sfdata.js';", "import { SF_ROUTES } from './sfdata.js';\nimport { ROUTE_PTS_FIX } from './routefix.js';"],
  [
    "  const pts = id === 'embarcadero' ? r.pts.slice().reverse() : r.pts;\n  ROUTES[id] = { pts, streets: r.streets.filter((s) => s && !/^unnamed/i.test(s)), len: r.len, spacing: Math.max(190, Math.min(340, Math.round(r.len / 9))), traffic: ROUTE_TRAFFIC[id] || 10, music: ROUTE_MUSIC[id] || 'rush' };",
    "  const base = ROUTE_PTS_FIX[id] || r.pts;\n  const pts = id === 'embarcadero' ? base.slice().reverse() : base;\n  let len = 0; for (let i = 0; i < pts.length - 1; i++) len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);\n  ROUTES[id] = { pts, streets: r.streets.filter((s) => s && !/^unnamed/i.test(s)), len: Math.round(len), spacing: Math.max(190, Math.min(340, Math.round(len / 9))), traffic: ROUTE_TRAFFIC[id] || 10, music: ROUTE_MUSIC[id] || 'rush' };",
  ],
]);

patch('src/main.js', [
  ['    ROUTES: D.ROUTES, CARS: D.CARS,', '    ROUTES: D.ROUTES, CARS: D.CARS, SPRINTS: D.SPRINTS, RIVALS: D.RIVALS, CHECKPOINTS: D.CHECKPOINTS,'],
]);

patch('src/play.js', [
  [
    "  Object.assign(player, { x: p0.x + rx * -2.8, z: p0.z + rz * -2.8, yaw: startYaw, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, gear: 1 });\n  player.stats",
    "  Object.assign(player, { x: p0.x + rx * -2.8, z: p0.z + rz * -2.8, yaw: startYaw, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, gear: 1 });\n  player.lastGood = { x: player.x, z: player.z, yaw: player.yaw };\n  player.stats",
  ],
  [
    '  gates.start = makeGate(0xffc24b, 22, 8.8, true); placeGate(gates.start, { x: p0.x, z: p0.z, yaw: startYaw });\n  gates.finish = makeGate(0xffc24b, 22, 8.8, true); placeGate(gates.finish, cps[cps.length - 1]);\n  gates.next = makeGate(0x19e3ff, 22, 8.8, false);',
    '  gates.start = makeGate(0xffc24b, 28, 8.8, true); placeGate(gates.start, { x: p0.x, z: p0.z, yaw: startYaw });\n  gates.finish = makeGate(0xffc24b, 28, 8.8, true); placeGate(gates.finish, cps[cps.length - 1]);\n  gates.next = makeGate(0x19e3ff, 28, 8.8, false);',
  ],
  [
    "  Object.assign(player, { x: 1283, z: -600, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, gear: 1 });\n  player.stats",
    "  Object.assign(player, { x: 1283, z: -600, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, gear: 1 });\n  player.lastGood = { x: player.x, z: player.z, yaw: player.yaw };\n  player.stats",
  ],
  ['      if (dist < (cp.finish ? 14.5 : 12.0)) {', '      if (dist < (cp.finish ? 16.0 : 15.0)) {'],
  [
    '  player.x = p.x; player.z = p.z; player.yaw = Math.atan2(p.dx, p.dz); player.vx = 0; player.vz = 0; player.vF = 0; player.vL = 0;\n  cameraSnap();',
    '  player.x = p.x; player.z = p.z; player.yaw = Math.atan2(p.dx, p.dz); player.vx = 0; player.vz = 0; player.vF = 0; player.vL = 0;\n  player.lastGood = { x: player.x, z: player.z, yaw: player.yaw };\n  cameraSnap();',
  ],
]);

patch('src/playbase.js', [
  [
    'export const player = { x: 1283, z: -600, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, stats: null, vis: null, gear: 1 };',
    'export const player = { x: 1283, z: -600, yaw: Math.PI, vx: 0, vz: 0, vF: 0, vL: 0, steer: 0, charge: 1, boosting: false, rechargeDelay: 0, stats: null, vis: null, gear: 1, lastGood: { x: 1283, z: -600, yaw: Math.PI } };',
  ],
  ['  const BX0 = -8700, BX1 = 4000, BZ0 = -6400, BZ1 = 6400;', '  const BX0 = -8700, BX1 = 4800, BZ0 = -6400, BZ1 = 6400;'],
  [
    "  const fy = Math.sin(p.yaw), gy = Math.cos(p.yaw);\n  p.vF = p.vx * fy + p.vz * gy; p.vL = -p.vx * gy + p.vz * fy;\n}",
    "  // Safety net: the car rides on the analytic ground height (wheels sample terrainHeight at 4 points in syncCar),\n  // so it can never fall in normal play. If a position ever ends up invalid (NaN, off the map, or under the\n  // water line because of a gap in the world), put it back on the last good spot on the road.\n  const gy = terrainHeight(p.x, p.z);\n  const valid = isFinite(p.x) && isFinite(p.z) && isFinite(gy) && gy > -0.6;\n  if (valid) { p.lastGood = { x: p.x, z: p.z, yaw: p.yaw }; }\n  else if (p.lastGood) {\n    p.x = p.lastGood.x; p.z = p.lastGood.z; p.yaw = p.lastGood.yaw; p.vx = 0; p.vz = 0; p.vF = 0; p.vL = 0; p.boosting = false;\n  }\n  const fy = Math.sin(p.yaw), gy2 = Math.cos(p.yaw);\n  p.vF = p.vx * fy + p.vz * gy2; p.vL = -p.vx * gy2 + p.vz * fy;\n}",
  ],
]);
console.log('patched data.js, main.js, play.js, playbase.js');

// the CI commit step only stages a fixed path list; stage the docs and tests here so they land in the same commit
execFileSync('git', ['add', '-f', 'ARCHITECTURE.md', 'PLAN.md', 'CREDITS.md', 'tests', 'scripts/fix-routes.mjs'], { cwd: root, stdio: 'inherit' });
