// SF Underground - real San Francisco world: OSM street ribbons, terrain with real hills, bay and ocean,
// landmarks at their real locations, buildings, lamps and street props. Textures are embedded (textures.js).
import * as THREE from './three.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SF_WAYS, SF_NAMES, SF_ORIGIN } from './sfdata.js';
import { TEX } from './textures.js';
// PHASE5 modules: real DEM heights, marked jumps, air is in air.js; facades, wet puddles, roofs, landmarks, extra roads
import { demAt } from './sfdem.js';
import { jumpLift, jumps, buildJumpMarkers } from './jumps.js';
import { extraWays, EXTRA_LAND5 } from './sfbridge.js';
import { buildFacadeMaterials } from './facades.js';
import { buildWet } from './wet.js';
import { buildRoofs } from './roofs.js';
import { buildLandmarks5 } from './landmarks5.js';
import { inCore, buildBackdrop, buildStreetTrees, buildDistrict } from './herocore.js';
import { buildStreetDistrict } from './streetmap.js';
const PHASE5_SUBDIV = (pts, maxLen) => { const out = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / maxLen)); for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return out; };

// ---------------------------------------------------------------- projection helpers
export const KX = SF_ORIGIN.kx, KZ = SF_ORIGIN.kz, LAT0 = SF_ORIGIN.lat, LON0 = SF_ORIGIN.lon;
export const LL = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export const M2LATLON = (x, z) => [LAT0 - z / KZ, LON0 + x / KX];

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------------------------------------------------------------- terrain: real hills + land mask
const HILLS = [
  [37.7930, -122.4138, 230, 28], // Nob Hill
  [37.8012, -122.4192, 250, 26], // Russian Hill
  [37.8024, -122.4058, 170, 23], // Telegraph Hill
  [37.7925, -122.4350, 420, 22], // Pacific Heights
  [37.7545, -122.4475, 420, 72], // Twin Peaks
  [37.7585, -122.4575, 360, 40], // Mount Sutro
  [37.7685, -122.4410, 250, 20], // Buena Vista
  [37.7600, -122.4005, 300, 25], // Potrero Hill
  [37.7430, -122.4150, 350, 30], // Bernal Heights
  [37.7985, -122.4650, 520, 16], // Presidio
  [37.7860, -122.3925, 150, 8],  // Rincon Hill
  [37.7790, -122.4515, 200, 15], // Lone Mountain
  [37.7760, -122.4730, 300, 18], // Golden Gate Park / Strawberry Hill
].map(([lat, lon, s, a]) => { const [x, z] = LL(lat, lon); return [x, z, s, a]; });

// San Francisco shoreline (lat, lon), clockwise.
const SHORE = [
  [37.8100, -122.4790], [37.7950, -122.4840], [37.7880, -122.4990], [37.7830, -122.5130], [37.7600, -122.5125],
  [37.7350, -122.5110], [37.7080, -122.5050], [37.7020, -122.4850], [37.7020, -122.4000], [37.7120, -122.3880],
  [37.7300, -122.3860], [37.7480, -122.3835], [37.7545, -122.3815], [37.7555, -122.3850], [37.7640, -122.3862],
  [37.7750, -122.3890], [37.7830, -122.3882], [37.7905, -122.3915], [37.7950, -122.3930], [37.7995, -122.3960],
  [37.8035, -122.4020], [37.8060, -122.4070], [37.8080, -122.4115], [37.8075, -122.4170], [37.8065, -122.4240],
  [37.8060, -122.4310], [37.8070, -122.4380], [37.8040, -122.4470], [37.8060, -122.4560], [37.8075, -122.4690],
  [37.8050, -122.4770], [37.8062, -122.4790],
].map(([lat, lon]) => LL(lat, lon));
const EXTRA_LAND = [
  [37.8345, -122.4795, 700], // Marin headlands at the north end of the Golden Gate Bridge
  [37.8105, -122.3660, 320], // Yerba Buena Island (Bay Bridge)
  ...EXTRA_LAND5, // PHASE5: Treasure Island, Yerba Buena, Oakland shore, Berkeley shore
];
const shoreEdges = SHORE.map((p, i) => { const q = SHORE[(i + 1) % SHORE.length]; const dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz || 1; return [p, q, dx, dz, l2]; });

export function landFactor(x, z) {
  let inside = false, best = 1e18;
  for (const [a, b, dx, dz, l2] of shoreEdges) {
    if ((a[1] > z) !== (b[1] > z)) { const t = (z - a[1]) / (b[1] - a[1]); if (x < a[0] + t * dx) inside = !inside; }
    let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
    if (d < best) best = d;
  }
  let f = inside ? smooth(0, 50, best) : 0;
  for (const [lat, lon, r] of EXTRA_LAND) { const [ex, ez] = LL(lat, lon); const d = Math.hypot(x - ex, z - ez); f = Math.max(f, 1 - smooth(r * 0.6, r, d)); }
  return f;
}
const GG_A = LL(37.8078, -122.4735), GG_B = LL(37.8370, -122.4810);
const BB_A = LL(37.7870, -122.3890), BB_B = LL(37.8110, -122.3460);
function segDist(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = Math.max(0, Math.min(1, t)); return [Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)), t]; }

const LIFT = 0.5; // road surface sits this far above the base terrain so coarse terrain cells never poke through
let _roadMask = null, _maskField = null;
// Smooth road-mask land factor: 1 inside road corridors, fading out over ~150 m so the terrain height under a road
// blends into the surrounding shoreline instead of jumping at a 24 m cell edge (the old cliff on the Golden Gate
// approach where a street corridor crossed from landFactor 0 to the full DEM height).
function roadMaskWeight(x, z) {
  if (!_roadMask) inRoadMask(0, 0);
  if (!_maskField) {
    const R = 3; // dilation + box-blur radius in 24 m cells
    let minI = 1e9, maxI = -1e9, minJ = 1e9, maxJ = -1e9;
    for (const k of _roadMask) { const c = k.split(','), i = +c[0], j = +c[1]; if (i < minI) minI = i; if (i > maxI) maxI = i; if (j < minJ) minJ = j; if (j > maxJ) maxJ = j; }
    const i0 = minI - R - 1, i1 = maxI + R + 1, j0 = minJ - R - 1, j1 = maxJ + R + 1;
    const w = i1 - i0 + 1, h = j1 - j0 + 1;
    const d = new Float32Array(w * h), a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (const k of _roadMask) {
      const c = k.split(','), i = +c[0], j = +c[1];
      for (let di = -R; di <= R; di++) for (let dj = -R; dj <= R; dj++) {
        const ii = i + di - i0, jj = j + dj - j0; if (ii >= 0 && ii < w && jj >= 0 && jj < h) d[jj * w + ii] = 1;
      }
    }
    // separable box blur (radius R) of the dilated mask: 1 inside a corridor, linear fade outside
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0; for (let k = Math.max(0, i - R); k <= Math.min(w - 1, i + R); k++) s += d[j * w + k]; b[j * w + i] = s / (2 * R + 1); }
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { let s = 0; for (let k = Math.max(0, j - R); k <= Math.min(h - 1, j + R); k++) s += b[k * w + i]; a[j * w + i] = s / (2 * R + 1); }
    _maskField = { i0, j0, w, h, a };
  }
  const { i0, j0, w, h, a } = _maskField;
  const fx = x / 24 - 0.5 - i0, fz = z / 24 - 0.5 - j0;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < -1 || iz < -1 || ix >= w || iz >= h) return 0;
  const tx = fx - ix, tz = fz - iz;
  const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h) ? 0 : a[j * w + i];
  const v00 = at(ix, iz), v10 = at(ix + 1, iz), v01 = at(ix, iz + 1), v11 = at(ix + 1, iz + 1);
  const v = (v00 * (1 - tx) + v10 * tx) * (1 - tz) + (v01 * (1 - tx) + v11 * tx) * tz;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function inRoadMask(x, z) {
  if (!_roadMask) {
    _roadMask = new Set();
    const mark = (x, z) => { const i = Math.floor(x / 24), j = Math.floor(z / 24); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) _roadMask.add((i + a) + ',' + (j + b)); };
    // Every road in the final (deduped, healed, connected) graph gets a road corridor cell so terrain never
    // drops below the waterline under a road ribbon.
    for (const w of sfWays()) {
      const cls = w.cls;
      for (let k = 0; k < w.pts.length - 1; k++) {
        const a = w.pts[k], b = w.pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(len / 16));
        for (let t = 0; t <= n; t++) {
          mark(a[0] + dx * t / n, a[1] + dz * t / n);
        }
      }
    }
  }
  return _roadMask.has(Math.floor(x / 24) + ',' + Math.floor(z / 24));
}
let _bridgeSegs = null, _bridgeInfo = null;
function bridgeInfo() {
  if (_bridgeInfo) return _bridgeInfo;
  _bridgeInfo = [];
  // motorway / trunk segments that pass over water are bridge decks (Golden Gate Bridge, Bay Bridge and their
  // approaches), taken from the same deduped road list the renderer and physics use so every deck segment matches
  // its road strip and keeps its orientation.
  for (const w of sfWays()) {
    if (w.cls > 1 || w.connector) continue;
    for (let k = 0; k < w.pts.length - 1; k++) {
      const a = w.pts[k], b = w.pts[k + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.5) continue;
      let over = 0;
      for (const t of [0.25, 0.5, 0.75]) { if (landFactor(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < 0.85) over++; }
      if (over >= 2) _bridgeInfo.push({ a, b, cls: w.cls, way: w, ax: a[0], az: a[1], bx: b[0], bz: b[1], len });
    }
  }
  return _bridgeInfo;
}
function bridgeSegs() {
  if (_bridgeSegs) return _bridgeSegs;
  _bridgeSegs = bridgeInfo().map((s) => [s.a, s.b]);
  return _bridgeSegs;
}
function baseHeight(x, z) {
  // PHASE5: real San Francisco elevation (DEM grid from AWS Terrain Tiles / SRTM / 3DEP): Nob Hill, Russian Hill,
  // Telegraph Hill, Twin Peaks, Mount Sutro, Potrero, Pacific Heights, Lombard... real grades where SF has them.
  let h = demAt(x, z) + 0.4;
  const lf = landFactor(x, z);
  const land = lf + (1 - lf) * roadMaskWeight(x, z);
  let y = -4.5 + (h + 4.5) * land;
  if (inRoadMask(x, z)) y = Math.max(y, -1.0); // roads stay above the waterline even where a bridge/causeway crosses the bay
  const dg = segDist(x, z, GG_A, GG_B);
  if (dg[0] < 110) y = Math.max(y, 9 * (1 - smooth(55, 100, dg[0])) - 1);
  const db = segDist(x, z, BB_A, BB_B);
  if (db[0] < 90) y = Math.max(y, 11 * (1 - smooth(45, 85, db[0])) - 1);
  for (const [a, b] of bridgeSegs()) {
    if (x < Math.min(a[0], b[0]) - 50 || x > Math.max(a[0], b[0]) + 50 || z < Math.min(a[1], b[1]) - 50 || z > Math.max(a[1], b[1]) + 50) continue;
    const d = segDist(x, z, a, b)[0];
    if (d < 46) y = Math.max(y, 9.0 - 14 * smooth(22, 46, d));
  }
  return y;
}
export function terrainHeight(x, z) { return baseHeight(x, z) + LIFT + jumpLift(x, z); } // PHASE5: marked jump ramps

// Height of the rendered terrain mesh (coarse grid, ~30 m cells). It sits below terrainHeight() everywhere a road
// runs: under bridges over water the land sinks, and grid vertices inside street corridors are pushed down so the
// coarse triangles can never bulge up through the road ribbon or hide the car on hills.
export function terrainMeshY(x, z) {
  let y = baseHeight(x, z) - 0.3;
  if (landFactor(x, z) < 0.95) {
    if (segDist(x, z, GG_A, GG_B)[0] < 108) return -2.5;
    if (segDist(x, z, BB_A, BB_B)[0] < 96) return -2.5;
    for (const [a, b] of bridgeSegs()) {
      if (x < Math.min(a[0], b[0]) - 60 || x > Math.max(a[0], b[0]) + 60 || z < Math.min(a[1], b[1]) - 60 || z > Math.max(a[1], b[1]) + 60) continue;
      if (segDist(x, z, a, b)[0] < 58) return -2.5;
    }
  }
  if (inRoadMask(x, z)) y = Math.min(y, baseHeight(x, z) - 4.2); // PHASE5: deeper sink keeps the coarse terrain below roads on steep real hills
  return y;
}

// ---------------------------------------------------------------- road classes
export const ROAD_W = [26, 21, 22, 17, 14, 12, 10]; // full width in metres (real width x ~1.4 for racing)
export const WALK_W_SF = 3.2;
const WALK_W = WALK_W_SF;
const ROAD_LIFT = 0.1, WALK_LIFT = 0.22, SIDEWALK_HW = WALK_W_SF;

// ---- road surface index: the road ribbon is drawn 0.1 m above terrainHeight and the sidewalk 0.22 m above it.
// surfaceHeight(x, z) returns the real top surface so cars, props and wheels sit ON the road / sidewalk / terrain.
// Segments use the same 16 m subdivision and endpoint heights as the drawn road mesh (see the road ribbon build
// below), and each cross-section is flat across its width. This makes the wheel contact query match the actual
// road mesh: no cliff or cross-slope step inside the carriageway on bridge approaches or steep hills.
let _surfGrid = null;
function surfaceIndex() {
  if (_surfGrid) return _surfGrid;
  const cell = 40, grid = new Map();
  for (const w of sfWays()) {
    const hw = ROAD_W[w.cls] / 2, pts = PHASE5_SUBDIV(w.pts, 16);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.5) continue;
      const seg = { ax: a[0], az: a[1], ux: dx / len, uz: dz / len, len, hw, walk: w.cls >= 1 };
      const pad = hw + WALK_W;
      const x0 = Math.floor((Math.min(a[0], b[0]) - pad) / cell), x1 = Math.floor((Math.max(a[0], b[0]) + pad) / cell), z0 = Math.floor((Math.min(a[1], b[1]) - pad) / cell), z1 = Math.floor((Math.max(a[1], b[1]) + pad) / cell);
      for (let ii = x0; ii <= x1; ii++) for (let jj = z0; jj <= z1; jj++) { const k = ii + ',' + jj; let arr = grid.get(k); if (!arr) grid.set(k, arr = []); arr.push(seg); }
    }
  }
  _surfGrid = { cell, grid };
  return _surfGrid;
}
// Height of the drivable / walkable top surface at (x, z): road ribbon, sidewalk, or the base terrain. Per-way
// y is interpolated along the nearest segment exactly like the ribbon mesh, so the car never sinks or floats.
export function surfaceHeight(x, z) {
  const { cell, grid } = surfaceIndex();
  const arr = grid.get(Math.floor(x / cell) + ',' + Math.floor(z / cell));
  const baseY = terrainHeight(x, z);
  if (!arr) return baseY;
  // Pick the surface of the road/sidewalk segment physically closest to (x, z). A higher switchback or
  // overpass several metres away must not pull the car up onto it. Ties near the nearest surface take the
  // higher one so the top layer wins. Inside the corridor the height is the drawn ribbon (flat across the
  // carriageway), never the analytic terrain under it, so a cross-slope or bridge approach has no height step.
  let bestD = Infinity; const cand = [];
  for (const seg of arr) {
    let t = (x - seg.ax) * seg.ux + (z - seg.az) * seg.uz;
    t = Math.max(0, Math.min(seg.len, t));
    const px = seg.ax + seg.ux * t, pz = seg.az + seg.uz * t;
    const d = Math.hypot(x - px, z - pz);
    let off = 0;
    if (d <= seg.hw) off = ROAD_LIFT;
    else if (seg.walk && d <= seg.hw + WALK_W) off = ROAD_LIFT + (WALK_LIFT - ROAD_LIFT) * Math.min(1, d - seg.hw);
    else continue;
    if (d < bestD) bestD = d;
    // Use the terrain height at the query point itself, not at one way's centreline foot: every overlapping or
    // crossing ribbon then shares the same base height at that point, so junctions, divided streets and parallel
    // bridge lanes never meet at a height step. The road/sidewalk lift is added on top.
    cand.push({ d, y: baseY + off });
  }
  if (!cand.length) return baseY;
  // Blend across overlapping / adjacent ribbons near the nearest surface so the top surface stays continuous
  // when the nearest segment changes (kerbs, junctions, parallel carriageways). Far higher overpasses are
  // farther than the blend band and cannot pull the car up.
  const band = 1.0;
  let sw = 0, sy = 0;
  for (const c of cand) {
    if (c.d > bestD + band) continue;
    const t = (c.d - bestD) / band, w = (1 - t) * (1 - t);
    sy += c.y * w; sw += w;
  }
  return sw > 0 ? sy / sw : baseY;
}

let _ways = null, _rawWays = null;
function parseRawWays() {
  const out = [];
  for (const raw of SF_WAYS) {
    const cls = raw[0], name = SF_NAMES[raw[1] - 1] || null;
    let px = raw[2], pz = raw[3]; const pts = [[px, pz]];
    for (let i = 4; i < raw.length; i += 2) { px += raw[i]; pz += raw[i + 1]; pts.push([px, pz]); }
    out.push({ cls, name, pts });
  }
  for (const w of extraWays()) out.push(w); // PHASE5: Treasure Island, Yerba Buena, Oakland, Berkeley roads and spans
  return out;
}
// Un-deduplicated ways: used only by the terrain masks (safe: they can only lower the terrain further).
function rawWays() { return _rawWays || (_rawWays = parseRawWays()); }
export function sfWays() {
  if (_ways) return _ways;
  _ways = parseRawWays();
  dedupeWays(_ways);
  healWays(_ways);
  dedupeWays(_ways);
  pruneOverlaps(_ways);
  connectWays(_ways);
  return _ways;
}
// Remove parallel road strips that still lie on top of each other (opposite-direction duplicates, split ways that
// converge). Only the overlapping stretch is cut from the shorter way; the rest of that street stays in the graph.
function pruneOverlaps(ways) {
  const lenOf = (w) => { let l = 0; for (let i = 0; i < w.pts.length - 1; i++) l += Math.hypot(w.pts[i + 1][0] - w.pts[i][0], w.pts[i + 1][1] - w.pts[i][1]); return l; };
  const cos12 = Math.cos(12 * Math.PI / 180), cell = 64;
  const findPairs = () => {
    const segs = [];
    ways.forEach((w, wi) => {
      const pts = w.pts;
      for (let k = 0; k < pts.length - 1; k++) {
        const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
        if (l < 0.05) continue;
        segs.push({ wi, ax, az, bx, bz, ux: dx / l, uz: dz / l, len: l, cls: w.cls });
      }
    });
    const grid = new Map();
    segs.forEach((s, i) => {
      const x0 = Math.floor((Math.min(s.ax, s.bx) - 3) / cell), x1 = Math.floor((Math.max(s.ax, s.bx) + 3) / cell);
      const z0 = Math.floor((Math.min(s.az, s.bz) - 3) / cell), z1 = Math.floor((Math.max(s.az, s.bz) + 3) / cell);
      for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const k = ix * 100003 + iz; let arr = grid.get(k); if (!arr) grid.set(k, arr = []); arr.push(i); }
    });
    const pairs = new Map();
    for (const arr of grid.values()) {
      for (let x = 0; x < arr.length; x++) for (let y = x + 1; y < arr.length; y++) {
        const i = arr[x], j = arr[y]; if (i === j) continue;
        const A = segs[i], B = segs[j]; if (A.wi === B.wi) continue;
        const dot = A.ux * B.ux + A.uz * B.uz; if (Math.abs(dot) < cos12) continue;
        const cross = A.ux * B.uz - A.uz * B.ux; if (Math.abs(cross) > 0.21) continue;
        const dx = B.ax - A.ax, dz = B.az - A.az;
        const lat = Math.abs(dx * (-A.uz) + dz * A.ux); if (lat > 2.5) continue;
        let t0 = dx * A.ux + dz * A.uz, t1 = t0 + dot * B.len; if (t1 < t0) { const tt = t0; t0 = t1; t1 = tt; }
        const overlap = Math.min(A.len, t1) - Math.max(0, t0); if (overlap <= 8) continue;
        const la = lenOf(ways[A.wi]), lb = lenOf(ways[B.wi]);
        const v = la <= lb ? A.wi : B.wi, o = v === A.wi ? B.wi : A.wi;
        let set = pairs.get(v); if (!set) pairs.set(v, set = new Set()); set.add(o);
      }
    }
    return pairs;
  };
  // Cut samples of the victim way that run parallel within 2.6 m of any other way in the overlap group.
  const trimWay = (w, others) => {
    const O = others.map((wi) => ways[wi]).filter(Boolean);
    const osegs = [];
    for (const ow of O) {
      for (let k = 0; k < ow.pts.length - 1; k++) {
        const ax = ow.pts[k][0], az = ow.pts[k][1], bx = ow.pts[k + 1][0], bz = ow.pts[k + 1][1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
        if (l >= 0.05) osegs.push({ ax, az, ux: dx / l, uz: dz / l, len: l });
      }
    }
    const step = 2.0, samples = [];
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      const ux = dx / l, uz = dz / l, n = Math.max(1, Math.ceil(l / step));
      for (let k = 0; k < n; k++) {
        const t = k / n, x = a[0] + dx * t, z = a[1] + dz * t;
        let covered = false;
        for (const o of osegs) {
          if (Math.abs(ux * o.ux + uz * o.uz) < cos12) continue;
          let ot = (x - o.ax) * o.ux + (z - o.az) * o.uz; ot = Math.max(0, Math.min(o.len, ot));
          if (Math.hypot(x - (o.ax + o.ux * ot), z - (o.az + o.uz * ot)) <= 2.6) { covered = true; break; }
        }
        samples.push({ x, z, covered });
      }
    }
    const last = w.pts[w.pts.length - 1];
    let covered = false;
    for (const o of osegs) {
      let ot = (last[0] - o.ax) * o.ux + (last[1] - o.az) * o.uz; ot = Math.max(0, Math.min(o.len, ot));
      if (Math.hypot(last[0] - (o.ax + o.ux * ot), last[1] - (o.az + o.uz * ot)) <= 2.6) { covered = true; break; }
    }
    samples.push({ x: last[0], z: last[1], covered });
    const runs = []; let cur = [];
    for (const s of samples) {
      if (s.covered) { if (cur.length >= 2) runs.push(cur); cur = []; }
      else cur.push([s.x, s.z]);
    }
    if (cur.length >= 2) runs.push(cur);
    return runs.map((pts) => { const nw = { cls: w.cls, name: w.name, pts }; if (w.healed) nw.healed = true; return nw; })
      .filter((nw) => { let l = 0; for (let i = 0; i < nw.pts.length - 1; i++) l += Math.hypot(nw.pts[i + 1][0] - nw.pts[i][0], nw.pts[i + 1][1] - nw.pts[i][1]); return l > 1.5; });
  };
  for (let pass = 0; pass < 8; pass++) {
    const pairs = findPairs();
    if (!pairs.size) return;
    const victims = [...pairs.keys()].sort((a, b) => b - a);
    for (const vi of victims) {
      const w = ways[vi]; if (!w) continue;
      if (w.connector) continue;
      const pieces = trimWay(w, [...pairs.get(vi)]);
      ways.splice(vi, 1, ...pieces);
    }
  }
}
// Join the road graph into one connected network with no dead-end strips. Dead-end endpoints get a short connector
// to the nearest other road; isolated components get a connector to the main network; bridge deck ends that would
// not touch another motorway/trunk road get a connector too. All connectors are normal road ways flagged
// { connector: true } so the rest of the world builds them like any other street.
function connectWays(ways) {
  const cell = 64;
  const segs = [];
  const grid = new Map();
  const gkey = (ix, iz) => ix * 100003 + iz;
  const indexSeg = (si) => {
    const s = segs[si];
    const x0 = Math.floor(Math.min(s.ax, s.bx) / cell), x1 = Math.floor(Math.max(s.ax, s.bx) / cell);
    const z0 = Math.floor(Math.min(s.az, s.bz) / cell), z1 = Math.floor(Math.max(s.az, s.bz) / cell);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const k = gkey(ix, iz); let arr = grid.get(k); if (!arr) grid.set(k, arr = []); arr.push(si); }
  };
  const addWay = (pts, cls, flag) => {
    const wi = ways.length, w = { cls, name: null, pts, healed: true };
    if (flag) w.connector = flag;
    ways.push(w);
    for (let k = 0; k < pts.length - 1; k++) {
      const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      segs.push({ wi, ax, az, bx, bz, ux: dx / l, uz: dz / l, len: l, cls });
      indexSeg(segs.length - 1);
    }
    return wi;
  };
  ways.forEach((w, wi) => {
    const pts = w.pts;
    for (let k = 0; k < pts.length - 1; k++) {
      const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      segs.push({ wi, ax, az, bx, bz, ux: dx / l, uz: dz / l, len: l, cls: w.cls });
      indexSeg(segs.length - 1);
    }
  });
  const nearest = (x, z, accept) => {
    const ci = Math.floor(x / cell), cj = Math.floor(z / cell);
    let best = Infinity, res = null;
    for (let ring = 0; ring < 200; ring++) {
      for (let a = -ring; a <= ring; a++) for (let b = -ring; b <= ring; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue;
        const arr = grid.get(gkey(ci + a, cj + b)); if (!arr) continue;
        for (const si of arr) {
          const s = segs[si];
          let t = (x - s.ax) * s.ux + (z - s.az) * s.uz; t = Math.max(0, Math.min(s.len, t));
          const px = s.ax + s.ux * t, pz = s.az + s.uz * t, d = Math.hypot(x - px, z - pz);
          if (!accept(s, si, px, pz, d)) continue;
          if (d < best) { best = d; res = { d, si, t, tx: px, tz: pz, cls: s.cls, wi: s.wi }; }
        }
      }
      if (res && best <= ring * cell) break;
    }
    return res;
  };
  // 1) connect every way endpoint that is more than the dead-end tolerance from any other road
  const n0 = ways.length;
  for (let wi = 0; wi < n0; wi++) {
    const w = ways[wi];
    for (const which of [0, 1]) {
      const p = which === 0 ? w.pts[0] : w.pts[w.pts.length - 1];
      const q = which === 0 ? w.pts[1] : w.pts[w.pts.length - 2];
      let ix = q ? p[0] - q[0] : 0, iz = q ? p[1] - q[1] : 0; const il = Math.hypot(ix, iz) || 1; ix /= il; iz /= il;
      const r = nearest(p[0], p[1], (s, si, px, pz, d) => {
        if (s.wi === wi) return false;
        // never draw the connector back along the way's own last segment (that would duplicate the road)
        if (d > 7.5 && ((px - p[0]) / d) * ix + ((pz - p[1]) / d) * iz < -0.55) return false;
        return true;
      });
      if (r && r.d > 7.0) addWay([[p[0], p[1]], [r.tx, r.tz]], w.cls, 'endpoint');
    }
  }
  // 2) union ways whose segments come within 6 m (same rule as the network connectivity check)
  const parent = []; for (let i = 0; i < ways.length; i++) parent[i] = i;
  const find = (x) => { if (parent[x] === undefined) parent[x] = x; while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
  const segDist = (a, b) => {
    const cross = (ax, az, bx, bz) => ax * bz - az * bx;
    const dp = (px, pz, s) => { let t = Math.max(0, Math.min(s.len, (px - s.ax) * s.ux + (pz - s.az) * s.uz)); return Math.hypot(px - (s.ax + s.ux * t), pz - (s.az + s.uz * t)); };
    const r1x = b.ax - a.ax, r1z = b.az - a.az, den = cross(a.ux, a.uz, b.ux, b.uz);
    if (Math.abs(den) > 1e-9) {
      const t = cross(r1x, r1z, b.ux, b.uz) / den, u = cross(r1x, r1z, a.ux, a.uz) / den;
      if (t >= 0 && t <= a.len && u >= 0 && u <= b.len) return 0;
    }
    return Math.min(dp(a.ax, a.az, b), dp(a.bx, a.bz, b), dp(b.ax, b.az, a), dp(b.bx, b.bz, a));
  };
  const ucell = 64, ugrid = new Map();
  segs.forEach((s, i) => {
    const x0 = Math.floor((Math.min(s.ax, s.bx) - 6) / ucell), x1 = Math.floor((Math.max(s.ax, s.bx) + 6) / ucell);
    const z0 = Math.floor((Math.min(s.az, s.bz) - 6) / ucell), z1 = Math.floor((Math.max(s.az, s.bz) + 6) / ucell);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const k = gkey(ix, iz); let arr = ugrid.get(k); if (!arr) ugrid.set(k, arr = []); arr.push(i); }
  });
  for (const arr of ugrid.values()) {
    for (let x = 0; x < arr.length; x++) for (let y = x + 1; y < arr.length; y++) {
      const i = arr[x], j = arr[y]; if (i === j) continue;
      const A = segs[i], B = segs[j]; if (A.wi === B.wi || find(A.wi) === find(B.wi)) continue;
      if (Math.min(A.ax, A.bx) - 6 > Math.max(B.ax, B.bx) || Math.min(B.ax, B.bx) - 6 > Math.max(A.ax, A.bx) ||
          Math.min(A.az, A.bz) - 6 > Math.max(B.az, B.bz) || Math.min(B.az, B.bz) - 6 > Math.max(A.az, A.bz)) continue;
      if (segDist(A, B) <= 6.0) union(A.wi, B.wi);
    }
  }
  // 3) bridge component gaps: connect every remaining component to the largest one by the nearest pair of segments
  const compSize = new Map();
  for (let i = 0; i < ways.length; i++) { const r = find(i); compSize.set(r, (compSize.get(r) || 0) + 1); }
  let mainRoot = 0, mainN = 0; for (const [r, n] of compSize) if (n > mainN) { mainN = n; mainRoot = r; }
  let guard = 0;
  while (guard++ < 4096) {
    mainRoot = find(mainRoot);
    const comps = new Map();
    for (let si = 0; si < segs.length; si++) { const r = find(segs[si].wi); let arr = comps.get(r); if (!arr) comps.set(r, arr = []); arr.push(si); }
    if (comps.size <= 1) break;
    let rr = -1, list = null;
    for (const [r, l] of comps) if (r !== mainRoot && (!list || l.length < list.length)) { rr = r; list = l; }
    let best = null;
    for (const si of list) {
      const s = segs[si];
      for (const [ex, ez] of [[s.ax, s.az], [s.bx, s.bz]]) {
        const q = nearest(ex, ez, (t) => find(t.wi) === find(mainRoot));
        if (q && (!best || q.d < best.d)) { best = q; best.sx = ex; best.sz = ez; }
      }
    }
    if (!best) break;
    if (Math.hypot(best.sx - best.tx, best.sz - best.tz) < 0.5) {
      union(rr, find(mainRoot)); continue;
    }
    const cwi = addWay([[best.sx, best.sz], [best.tx, best.tz]], Math.max(best.cls, 1) === 1 ? 2 : best.cls, 'component');
    union(cwi, rr);
    union(rr, find(mainRoot));
  }
  // 4) bridge joins: every motorway/trunk deck endpoint must touch another motorway/trunk road (or a connector)
  const bridgeLike = [];
  for (let si = 0; si < segs.length; si++) {
    const s = segs[si]; if (s.cls > 1 || ways[s.wi].connector) continue;
    let over = 0;
    for (const t of [0.25, 0.5, 0.75]) if (landFactor(s.ax + (s.bx - s.ax) * t, s.az + (s.bz - s.az) * t) < 0.85) over++;
    if (over >= 2) bridgeLike.push(si);
  }
  for (const si of bridgeLike) {
    const s = segs[si];
    for (const [ex, ez] of [[s.ax, s.az], [s.bx, s.bz]]) {
      let joined = false;
      nearest(ex, ez, (t, ti, px, pz, d) => { if (ti === si) return false; if (t.cls <= 1 && d <= 8.0) { joined = true; return true; } return false; });
      if (joined) continue;
      const r = nearest(ex, ez, (t) => t.wi !== s.wi);
      if (r) {
        let tx = r.tx, tz = r.tz;
        if (Math.hypot(tx - ex, tz - ez) < 0.5) { const ts = segs[r.si]; tx = ex - ts.uz * 2; tz = ez + ts.ux * 2; }
        if (Math.hypot(tx - ex, tz - ez) > 0.1) addWay([[ex, ez], [tx, tz]], s.cls, 'bridge');
      }
    }
  }
}
// Remove duplicate / retraced road ways: OSM extracts and healed connectors can lay a second ribbon on top of an
// existing street, which causes z-fighting "double decks". Any portion of a way that runs within 5 m of a kept way
// with a similar heading (parallel, not a crossing) is dropped; the rest of the way is kept as its own run.
function dedupeWays(ways) {
  const lenOf = (w) => { let l = 0; for (let i = 0; i < w.pts.length - 1; i++) l += Math.hypot(w.pts[i + 1][0] - w.pts[i][0], w.pts[i + 1][1] - w.pts[i][1]); return l; };
  const order = ways.map((w, i) => ({ w, i, len: lenOf(w) })).filter((x) => x.len > 0.5).sort((a, b) => (a.w.cls - b.w.cls) || (b.len - a.len));
  const cell = 48, grid = new Map();
  const segDist = (x, z, ux, uz) => {
    let best = 1e9;
    const ci = Math.floor(x / cell), cj = Math.floor(z / cell);
    for (let ii = ci - 1; ii <= ci + 1; ii++) for (let jj = cj - 1; jj <= cj + 1; jj++) {
      const arr = grid.get(ii + ',' + jj); if (!arr) continue;
      for (const sg of arr) {
        if (Math.abs(ux * sg.uz - uz * sg.ux) > 0.28) continue; // crossing road, keep
        let t = (x - sg.ax) * sg.ux + (z - sg.az) * sg.uz; t = Math.max(0, Math.min(sg.len, t));
        const d = Math.hypot(x - (sg.ax + sg.ux * t), z - (sg.az + sg.uz * t));
        if (d < best) best = d;
      }
    }
    return best;
  };
  const addWay = (w) => {
    const pts = w.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.5) continue;
      const sg = { ax: a[0], az: a[1], ux: dx / l, uz: dz / l, len: l };
      const x0 = Math.floor((Math.min(a[0], b[0]) - 7) / cell), x1 = Math.floor((Math.max(a[0], b[0]) + 7) / cell), z0 = Math.floor((Math.min(a[1], b[1]) - 7) / cell), z1 = Math.floor((Math.max(a[1], b[1]) + 7) / cell);
      for (let ii = x0; ii <= x1; ii++) for (let jj = z0; jj <= z1; jj++) { const k = ii + ',' + jj; let arr = grid.get(k); if (!arr) grid.set(k, arr = []); arr.push(sg); }
    }
  };
  const out = [];
  for (const o of order) {
    const w = o.w, pts = w.pts;
    let anyNear = false;
    const segInfo = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.2) { segInfo.push(null); continue; }
      const ux = dx / l, uz = dz / l, n = Math.max(1, Math.ceil(l / 4));
      const near = [];
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, nr = segDist(a[0] + dx * t, a[1] + dz * t, ux, uz) < 6.0;
        near.push(nr); if (nr) anyNear = true;
      }
      segInfo.push({ a, b, dx, dz, l, n, near });
    }
    if (!anyNear) { out.push(w); addWay(w); continue; }
    const ptAt = (sg, t) => [sg.a[0] + sg.dx * t, sg.a[1] + sg.dz * t];
    let cur = [];
    const flush = () => {
      if (cur.length >= 2) {
        let rl = 0; for (let i = 0; i < cur.length - 1; i++) rl += Math.hypot(cur[i + 1][0] - cur[i][0], cur[i + 1][1] - cur[i][1]);
        if (rl > 6) { const nw = { cls: w.cls, name: w.name, pts: cur }; if (w.healed) nw.healed = true; out.push(nw); addWay(nw); }
      }
      cur = [];
    };
    for (const sg of segInfo) {
      if (!sg) continue;
      const { n, near } = sg;
      if (near.every((x) => x)) { flush(); continue; }
      if (near.every((x) => !x)) {
        if (!cur.length) cur.push([sg.a[0], sg.a[1]]);
        cur.push([sg.b[0], sg.b[1]]);
        continue;
      }
      // mixed segment: keep the non-near runs, cut exactly at the near boundaries
      let k = 0;
      while (k < n) {
        if (near[k]) { k++; continue; }
        let k1 = k; while (k1 < n && !near[k1]) k1++;
        const startP = ptAt(sg, k / n), endP = ptAt(sg, k1 / n);
        if (k === 0) {
          if (!cur.length) cur.push(startP);
          cur.push(endP);
        } else {
          flush(); cur = [startP, endP];
        }
        if (k1 < n) flush();
        k = k1;
      }
    }
    flush();
  }
  ways.length = 0;
  for (const w of out) ways.push(w);
}
// The baked OSM data splits ways into tiles, which leaves short gaps where a road is cut at a junction.
// Close those gaps with straight connector segments so the road ribbon, the road corridor and the building
// placement see one continuous street (the Mission Street gap at 22nd Street was 33 m wide before this).
function healWays(ways) {
  const key = (p) => Math.round(p[0]) + ',' + Math.round(p[1]);
  const deg = new Map();
  for (const w of ways) for (const p of [w.pts[0], w.pts[w.pts.length - 1]]) { const k = key(p); let set = deg.get(k); if (!set) deg.set(k, set = new Set()); set.add(w); }
  const dang = [];
  for (const w of ways) {
    for (const which of [0, 1]) {
      const p = which === 0 ? w.pts[0] : w.pts[w.pts.length - 1];
      const k = key(p); if (deg.get(k).size !== 1) continue;
      let near = false;
      for (let dx = -3; dx <= 3 && !near; dx++) for (let dz = -3; dz <= 3 && !near; dz++) {
        const s = deg.get((Math.round(p[0]) + dx) + ',' + (Math.round(p[1]) + dz));
        if (s) for (const o of s) if (o !== w) { for (const q of [o.pts[0], o.pts[o.pts.length - 1]]) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 3.0) near = true; if (near) break; }
      }
      if (near) continue;
      const nb = which === 0 ? w.pts[1] : w.pts[w.pts.length - 2];
      const dx = p[0] - nb[0], dz = p[1] - nb[1], L = Math.hypot(dx, dz) || 1;
      dang.push({ w, p, dir: [dx / L, dz / L], cls: w.cls, name: w.name });
    }
  }
  if (!dang.length) return;
  // coarse grid of existing road segments, to check that a non-collinear gap sits at a crossing street
  const cell = 64, grid = new Map();
  ways.forEach((w) => { const hw = ROAD_W[w.cls] / 2; for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.5) continue; const seg = { w, ax: a[0], az: a[1], ux: dx / len, uz: dz / len, len, hw }; const n = Math.max(1, Math.ceil(len / 24)); for (let k = 0; k <= n; k++) { const ci = Math.floor((a[0] + dx * k / n) / cell), cj = Math.floor((a[1] + dz * k / n) / cell); for (let ii = ci - 1; ii <= ci + 1; ii++) for (let jj = cj - 1; jj <= cj + 1; jj++) { const kk = ii + ',' + jj; let arr = grid.get(kk); if (!arr) grid.set(kk, arr = []); arr.push(seg); } } } });
  const thirdNear = (x, z, ex) => {
    const arr = grid.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)); if (!arr) return false;
    for (const s of arr) { if (ex.includes(s.w)) continue; let t = (x - s.ax) * s.ux + (z - s.az) * s.uz; t = Math.max(0, Math.min(s.len, t)); if (Math.hypot(x - (s.ax + s.ux * t), z - (s.az + s.uz * t)) - s.hw < 4) return true; }
    return false;
  };
  const conns = [];
  for (let ii = 0; ii < dang.length; ii++) for (let jj = ii + 1; jj < dang.length; jj++) {
    const a = dang[ii], b = dang[jj]; if (a.w === b.w) continue;
    const dx = b.p[0] - a.p[0], dz = b.p[1] - a.p[1], L = Math.hypot(dx, dz); if (L < 2 || L > 48) continue;
    const ux = dx / L, uz = dz / L;
    const al = a.dir[0] * ux + a.dir[1] * uz, bl = -(b.dir[0] * ux + b.dir[1] * uz);
    const th = L <= 30 ? 0.66 : 0.8;
    if (al < th || bl < th) continue;
    const sameName = !!(a.name && b.name && a.name === b.name);
    let ok = sameName;
    if (!ok && L <= 18) ok = true;
    if (!ok && L <= 42) ok = thirdNear((a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, [a.w, b.w]);
    if (ok) conns.push({ ii, jj, L, sameName, a, b });
  }
  conns.sort((x, y) => (y.sameName - x.sameName) || (x.L - y.L));
  const used = new Set();
  for (const c of conns) {
    if (used.has(c.ii) || used.has(c.jj)) continue; used.add(c.ii); used.add(c.jj);
    const a = c.a, b = c.b;
    ways.push({ cls: Math.min(a.cls, b.cls), name: a.name || b.name, pts: [a.p.slice(), b.p.slice()], healed: true });
  }
  // Second pass: a main road end that is still cut at a junction (bend, or the other side is not a dead end)
  // joins the nearest road end on land within 45 m.
  const ends = [];
  for (const w of ways) { if (w.healed) continue; ends.push({ w, p: w.pts[0] }, { w, p: w.pts[w.pts.length - 1] }); }
  for (let ii = 0; ii < dang.length; ii++) {
    if (used.has(ii)) continue;
    const a = dang[ii]; if (a.cls > 4) continue;
    const segDist = (w, x, z) => { let m = 1e9; for (let i = 0; i < w.pts.length - 1; i++) { const p = w.pts[i], q = w.pts[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz || 1; let t = ((x - p[0]) * dx + (z - p[1]) * dz) / l2; t = Math.max(0, Math.min(1, t)); m = Math.min(m, Math.hypot(x - (p[0] + dx * t), z - (p[1] + dz * t)) - ROAD_W[w.cls] / 2); } return m; };
    let best = null, bd = 45;
    for (const e of ends) {
      if (e.w === a.w) continue;
      const d = Math.hypot(e.p[0] - a.p[0], e.p[1] - a.p[1]); if (d < 10 || d >= bd) continue;
      const mx = (a.p[0] + e.p[0]) / 2, mz = (a.p[1] + e.p[1]) / 2;
      if (segDist(a.w, mx, mz) < -2 || segDist(e.w, mx, mz) < -2) continue; // would only retrace an existing road
      best = e; bd = d;
    }
    if (!best) continue;
    used.add(ii);
    ways.push({ cls: a.cls, name: a.name || best.w.name, pts: [a.p.slice(), best.p.slice()], healed: true });
  }
}

// ---------------------------------------------------------------- embedded textures
function loadTex(dataUrl, srgb) {
  const t = new THREE.TextureLoader().load(dataUrl);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function windowEmissive(seed, cols, rows, warm) {
  const rnd = rng(seed), S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const cw = S / cols, ch = S / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    if (rnd() < 0.36) continue;
    const lit = rnd() < 0.55;
    const pal = lit ? (warm ? ['#ffd38a', '#ffe3b4', '#ffb964', '#fff0cf'] : ['#bcdcff', '#d8eeff', '#9fd0ff', '#e8f3ff']) : ['#0b1422', '#101c2e'];
    g.fillStyle = pal[(rnd() * pal.length) | 0];
    g.fillRect(i * cw + cw * 0.24, j * ch + ch * 0.26, cw * 0.52, ch * 0.48);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(i * cw + cw * 0.48, j * ch + ch * 0.26, cw * 0.05, ch * 0.48);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function poolTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,228,180,0.95)'); gr.addColorStop(0.32, 'rgba(255,196,120,0.5)'); gr.addColorStop(1, 'rgba(255,160,70,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S); return new THREE.CanvasTexture(c);
}
function glowTex(hex) {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, hex); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S); return new THREE.CanvasTexture(c);
}

// mesh builder for merged quads
function MB() { this.p = []; this.n = []; this.u = []; }
MB.prototype.quad = function (a, b, c, d, n, ua, ub, uc, ud) {
  if (n[1] === 1) { // ground quad: keep winding counter-clockwise seen from above
    const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
    if (uz * vx - ux * vz < 0) { const tb = b; b = d; d = tb; const tu = ub; ub = ud; ud = tu; }
  }
  const P = this.p, N = this.n, U = this.u;
  for (const [v, t] of [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]) { P.push(v[0], v[1], v[2]); N.push(n[0], n[1], n[2]); U.push(t[0], t[1]); }
};
MB.prototype.geo = function () {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
  return g;
};
const UP = [0, 1, 0];

// ---------------------------------------------------------------- environment sky
function rng2(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function makeEnvironment(renderer, day = false) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), rnd = rng2(20261);
  if (day) {
    // San Francisco daylight: deep blue zenith, pale horizon haze, soft sun and low clouds
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#093486'); sky.addColorStop(0.2, '#1d63c9'); sky.addColorStop(0.38, '#4f9be8');
    sky.addColorStop(0.48, '#a8d0f4'); sky.addColorStop(0.497, '#d6e9fb'); sky.addColorStop(0.515, '#6f8aa3'); sky.addColorStop(0.62, '#4b6076'); sky.addColorStop(1, '#222c36');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W, y = H * (0.12 + rnd() * 0.3), w = 90 + rnd() * 320, h = 10 + rnd() * 26;
      const gr = g.createRadialGradient(x, y, 2, x, y, w * 0.5);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, w * 0.5, h, 0, 0, 7); g.fill();
    }
    const sx = W * 0.68, sy = H * 0.2;
    const sg = g.createRadialGradient(sx, sy, 2, sx, sy, 190); sg.addColorStop(0, 'rgba(255,252,235,1)'); sg.addColorStop(0.1, 'rgba(255,246,214,0.95)'); sg.addColorStop(0.3, 'rgba(255,236,190,0.35)'); sg.addColorStop(1, 'rgba(255,230,180,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, 190, 0, 7); g.fill();
    // distant skyline silhouette
    g.fillStyle = '#5c6a78'; g.fillRect(0, H * 0.5, W, 8);
    for (let i = 0; i < 170; i++) {
      const x = rnd() * W, bw = 12 + rnd() * 40, bh = 8 + rnd() * rnd() * 120, y = H * 0.5;
      g.fillStyle = ['#4f5d6b', '#5a6876', '#46525f', '#63707d'][(rnd() * 4) | 0]; g.fillRect(x, y - bh, bw, bh + 20);
      for (let k = 0; k < bw * bh * 0.006; k++) { g.fillStyle = 'rgba(210,230,250,0.5)'; g.fillRect(x + 2 + rnd() * (bw - 5), y - bh + 2 + rnd() * (bh - 4), 2, 2); }
    }
    g.fillStyle = 'rgba(214,228,240,0.28)'; g.fillRect(0, H * 0.5, W, H * 0.16);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    const env = pm.fromEquirectangular(tex).texture;
    pm.dispose();
    return { env, sky: tex };
  }
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#02040b'); sky.addColorStop(0.3, '#060b1b'); sky.addColorStop(0.45, '#101b3f');
  sky.addColorStop(0.5, '#3c2a55'); sky.addColorStop(0.515, '#1a1a30'); sky.addColorStop(0.58, '#070a14'); sky.addColorStop(1, '#04060c');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1100; i++) { const x = rnd() * W, y = rnd() * H * 0.44, r = rnd() * 1.3 + 0.2; g.fillStyle = `rgba(210,225,255,${0.25 + rnd() * 0.7})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const mx = W * 0.72, my = H * 0.19;
  const mg = g.createRadialGradient(mx, my, 2, mx, my, 150); mg.addColorStop(0, 'rgba(235,242,255,1)'); mg.addColorStop(0.14, 'rgba(215,228,255,0.95)'); mg.addColorStop(0.2, 'rgba(150,180,255,0.35)'); mg.addColorStop(1, 'rgba(80,110,200,0)');
  g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 150, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(150,165,195,0.35)'; g.beginPath(); g.arc(mx - 14 + rnd() * 28, my - 14 + rnd() * 28, 2 + rnd() * 5, 0, 7); g.fill(); }
  for (let i = 0; i < 30; i++) {
    const x = rnd() * W, y = H * 0.5, w = 30 + rnd() * 150;
    const gr = g.createLinearGradient(0, y - 46, 0, y + 6);
    const col = ['255,150,80', '255,90,170', '90,200,255', '255,210,140', '150,120,255'][(rnd() * 5) | 0];
    gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},${0.25 + rnd() * 0.35})`);
    g.fillStyle = gr; g.fillRect(x, y - 46, w, 52);
  }
  g.fillStyle = '#05070d'; g.fillRect(0, H * 0.5, W, 10);
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, bw = 14 + rnd() * 40, bh = 6 + rnd() * rnd() * 110, y = H * 0.5;
    g.fillStyle = '#03050a'; g.fillRect(x, y - bh, bw, bh + 24);
    for (let k = 0; k < bw * bh * 0.01; k++) { g.fillStyle = rnd() < 0.6 ? 'rgba(255,214,150,0.9)' : 'rgba(140,210,255,0.75)'; g.fillRect(x + 2 + rnd() * (bw - 5), y - bh + 2 + rnd() * (bh - 4), 2, 2); }
  }
  g.fillStyle = 'rgba(3,5,12,0.3)'; g.fillRect(0, H * 0.5, W, H * 0.2);
  const pools = [['0,229,255', 0.1], ['255,43,214', 0.2], ['255,180,80', 0.3], ['255,60,60', 0.42], ['120,255,120', 0.55], ['0,180,255', 0.65], ['255,140,40', 0.8], ['255,43,214', 0.86], ['0,229,255', 0.95]];
  for (const [col, fx] of pools) {
    const x = fx * W, y = H * 0.57;
    const gr = g.createRadialGradient(x, y, 4, x, y, 190);
    gr.addColorStop(0, `rgba(${col},0.98)`); gr.addColorStop(0.3, `rgba(${col},0.5)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 280, 130, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 10; i++) {
    const x = (0.05 + i * 0.1) * W, y = H * 0.62;
    const gr = g.createRadialGradient(x, y, 2, x, y, 80); gr.addColorStop(0, 'rgba(255,228,186,1)'); gr.addColorStop(0.25, 'rgba(255,192,116,0.65)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 80, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(3,4,8,0.7)'; g.fillRect(0, H * 0.71, W, H * 0.29);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(tex).texture;
  pm.dispose();
  return { env, sky: tex };
}

// ---------------------------------------------------------------- world
export function buildWorld(renderer, opts = {}) {
  const mobile = !!opts.mobile;
  const scene = new THREE.Scene();
  const wayList = sfWays();
  const rnd = rng(90210);
  const aniso = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const T = {};
  for (const k in TEX) { T[k] = {}; for (const m in TEX[k]) { const t = loadTex(TEX[k][m], m === 'color' || m === 'emissive'); t.anisotropy = aniso; T[k][m] = t; } }

  // ---- colliders in a spatial hash
  const cell = 28, grid = new Map();
  // axis-aligned box (cx, cz, half-x, half-z). Buildings pass their street axes too (ou, ov) so the collider is a
  // true oriented box: an AABB around a rotated building would bulge into the road at corners and crossings.
  const addBox = (cx, cz, hx, hz, ax, az, hu, hv) => {
    const b = { cx, cz, hx, hz };
    if (ax !== undefined) { b.ax = ax; b.az = az; b.bx = -az; b.bz = ax; b.hu = hu; b.hv = hv; }
    const x0 = Math.floor((cx - hx) / cell), x1 = Math.floor((cx + hx) / cell), z0 = Math.floor((cz - hz) / cell), z1 = Math.floor((cz + hz) / cell);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = i + ',' + j; let a = grid.get(k); if (!a) { a = []; grid.set(k, a); } a.push(b); }
  };
  const circles = [];
  const addCircle = (cx, cz, r) => circles.push({ cx, cz, r });
  function collideCircle(x, z, r) {
    let hit = false, px = x, pz = z, nx = 0, nz = 0;
    const seen = new Set();
    const test = (b) => {
      if (b.ax !== undefined) {
        const dx = px - b.cx, dz = pz - b.cz;
        let lu = dx * b.ax + dz * b.az, lv = dx * b.bx + dz * b.bz;
        const pu = Math.abs(lu) - b.hu, pv = Math.abs(lv) - b.hv;
        if (pu < r && pv < r) {
          hit = true;
          if (pu > 0 || pv > 0) {
            // circle centre outside the rectangle: push out along the nearest face / corner
            let qu = Math.max(-b.hu, Math.min(b.hu, lu)), qv = Math.max(-b.hv, Math.min(b.hv, lv));
            let ex = lu - qu, ez = lv - qv; const d = Math.hypot(ex, ez) || 1; ex /= d; ez /= d;
            const push = r - d; lu += ex * push; lv += ez * push;
            nx = ex * b.ax + ez * b.bx; nz = ex * b.az + ez * b.bz;
          } else {
            // centre inside the rectangle: leave by the closest face
            if (pu > pv) { const s = lu < 0 ? -1 : 1; lu += s * (r - pu); nx = s * b.ax; nz = s * b.az; }
            else { const s = lv < 0 ? -1 : 1; lv += s * (r - pv); nx = s * b.bx; nz = s * b.bz; }
          }
          px = b.cx + b.ax * lu + b.bx * lv; pz = b.cz + b.az * lu + b.bz * lv;
        }
        return;
      }
      const dx = px - b.cx, dz = pz - b.cz, ox = b.hx + r - Math.abs(dx), oz = b.hz + r - Math.abs(dz);
      if (ox > 0 && oz > 0) { hit = true; if (ox < oz) { const s = dx < 0 ? -1 : 1; px += s * ox; nx = s; nz = 0; } else { const s = dz < 0 ? -1 : 1; pz += s * oz; nx = 0; nz = s; } }
    };
    const ix = Math.floor(x / cell), iz = Math.floor(z / cell);
    for (let pass = 0; pass < 2; pass++) {
      const cx = pass === 0 ? ix : Math.floor(px / cell), cz = pass === 0 ? iz : Math.floor(pz / cell);
      for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) { const a = grid.get(i + ',' + j); if (a) for (const b of a) { if (seen.has(b)) continue; seen.add(b); test(b); } }
    }
    for (const c of circles) { const dx = px - c.cx, dz = pz - c.cz; if (Math.abs(dx) > c.r + r + 300 || Math.abs(dz) > c.r + r + 300) continue; const d = Math.hypot(dx, dz), min = c.r + r; if (d < min && d > 1e-5) { hit = true; px = c.cx + dx / d * min; pz = c.cz + dz / d * min; nx = dx / d; nz = dz / d; } }
    return { hit, px, pz, nx, nz };
  }

  // ---- environment + lights (night neon look by default, real daylight on demand)
  const E = makeEnvironment(renderer, false), ED = makeEnvironment(renderer, true);
  scene.environment = E.env; scene.environmentIntensity = 0.6;
  scene.background = E.sky; scene.backgroundIntensity = 0.5;
  scene.fog = new THREE.FogExp2(0x0b1228, mobile ? 0.00075 : 0.00058);
  const hemi = new THREE.HemisphereLight(0x3a5088, 0x0b0b12, 0.82); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xa9c0ff, 0.95);
  moon.castShadow = true; moon.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  { const sc = moon.shadow.camera; sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 320; moon.shadow.bias = -0.0006; }
  scene.add(moon, moon.target);
  const sun = new THREE.DirectionalLight(0xfff1d8, 0); sun.castShadow = true; sun.shadow.mapSize.copy(moon.shadow.mapSize);
  { const sc = sun.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 420; sun.shadow.bias = -0.0005; }
  scene.add(sun, sun.target);
  const poolLights = [];
  for (let i = 0; i < (mobile ? 3 : 6); i++) { const l = new THREE.PointLight(0xffc27a, 0, 42, 2); l.position.set(0, -100, 0); scene.add(l); poolLights.push(l); }
  let poolsAdd = null, lampHeads = null;

  // ---- terrain mesh
  const TB = { x0: -9200, x1: 12200, z0: -6800, z1: 6800 }; // PHASE5: extended east to Oakland / Berkeley
  const tw = TB.x1 - TB.x0, td = TB.z1 - TB.z0, seg = mobile ? 220 : 500;
  const tg = new THREE.PlaneGeometry(tw, td, seg, seg); tg.rotateX(-Math.PI / 2);
  tg.translate((TB.x0 + TB.x1) / 2, 0, (TB.z0 + TB.z1) / 2);
  { const pos = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, terrainMeshY(x, z)); uv.setXY(i, x / 14, z / 14); } tg.computeVertexNormals(); }
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x1b1e26, map: T.sidewalk.color, normalMap: T.sidewalk.normal, roughnessMap: T.sidewalk.rough, roughness: 0.92, metalness: 0.04, envMapIntensity: 0.3 });
  const terrain = new THREE.Mesh(tg, groundMat); terrain.receiveShadow = true; scene.add(terrain);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000), new THREE.MeshStandardMaterial({ color: 0x07101c, roughness: 0.07, metalness: 0.9, envMapIntensity: 1.9 }));
  water.rotation.x = -Math.PI / 2; water.position.set(-2400, -1.6, 0); scene.add(water);

  // ---- roads, sidewalks, lane markings, lamp positions
  const roadB = new MB(), walkB = new MB(), markB = new MB();
  const lampSpots = [];
  function strip(B, a, b, nx, nz, len, o, halfW, y0, y1, v0, v1) {
    const p0 = [a[0] + nx * o, y0, a[1] + nz * o], p1 = [b[0] + nx * o, y1, b[1] + nz * o];
    const q0 = [a[0] + nx * (o + halfW), y0, a[1] + nz * (o + halfW)], q1 = [b[0] + nx * (o + halfW), y1, b[1] + nz * (o + halfW)];
    if (halfW > 0) B.quad(p1, q1, q0, p0, UP, [0, v0], [0, v1], [1, v1], [1, v0]);
    else B.quad(p0, q0, q1, p1, UP, [0, v0], [1, v0], [1, v1], [0, v1]);
  }
  for (const w of wayList) {
    const hw = ROAD_W[w.cls] / 2, pts = PHASE5_SUBDIV(w.pts, 16); // PHASE5: 16 m strips so roads hug the real hills
    let dist = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
      const ya = terrainHeight(a[0], a[1]) + 0.1, yb = terrainHeight(b[0], b[1]) + 0.1;
      const v0 = dist / 9, v1 = (dist + len) / 9;
      // asphalt: corners right-a, right-b, left-b, left-a
      const al = [a[0] + nx * hw, ya, a[1] + nz * hw], ar = [a[0] - nx * hw, ya, a[1] - nz * hw];
      const bl = [b[0] + nx * hw, yb, b[1] + nz * hw], br = [b[0] - nx * hw, yb, b[1] - nz * hw];
      roadB.quad(ar, br, bl, al, UP, [0, v0], [0, v1], [1, v1], [1, v0]);
      if (w.cls >= 1) {
        const sw = hw + WALK_W, wya = terrainHeight(a[0], a[1]) + 0.22, wyb = terrainHeight(b[0], b[1]) + 0.22;
        for (const s of [-1, 1]) {
          const o1 = s * hw, o2 = s * sw;
          const A = [a[0] + nx * o1, wya, a[1] + nz * o1], Bp = [b[0] + nx * o1, wyb, b[1] + nz * o1], C = [b[0] + nx * o2, wyb, b[1] + nz * o2], D = [a[0] + nx * o2, wya, a[1] + nz * o2];
          if (s < 0) walkB.quad(A, Bp, C, D, UP, [0, dist / 4], [0, (dist + len) / 4], [1, (dist + len) / 4], [1, dist / 4]);
          else walkB.quad(D, C, Bp, A, UP, [0, dist / 4], [0, (dist + len) / 4], [1, (dist + len) / 4], [1, dist / 4]);
        }
      }
      if (w.cls <= 3) {
        const my = 0.055;
        const solid = (o, w2, y) => { const p0 = [a[0] + nx * o, y, a[1] + nz * o], p1 = [b[0] + nx * o, y, b[1] + nz * o], q0 = [a[0] + nx * (o + w2), y, a[1] + nz * (o + w2)], q1 = [b[0] + nx * (o + w2), y, b[1] + nz * (o + w2)]; markB.quad(p1, q1, q0, p0, UP, [0, 0], [0, 1], [1, 1], [1, 0]); };
        const dash = (o, w2) => { for (let s = 0; s < len; s += 9) { const e = Math.min(len, s + 3.4); const A0 = [a[0] + ux * s, 0, a[1] + uz * s], B0 = [a[0] + ux * e, 0, a[1] + uz * e]; const y0 = terrainHeight(A0[0], A0[2]) + 0.135, y1 = terrainHeight(B0[0], B0[2]) + 0.135; const p0 = [A0[0] + nx * o, y0, A0[2] + nz * o], p1 = [B0[0] + nx * o, y1, B0[2] + nz * o], q0 = [A0[0] + nx * (o + w2), y0, A0[2] + nz * (o + w2)], q1 = [B0[0] + nx * (o + w2), y1, B0[2] + nz * (o + w2)]; markB.quad(p1, q1, q0, p0, UP, [0, 0], [0, 1], [1, 1], [1, 0]); } };
        if (w.cls <= 2) { solid(0.2, 0.14, ya + my); solid(-0.34, 0.14, ya + my); dash(3.7, 0.12); dash(-3.58, 0.12); }
        else dash(0.05, 0.13);
        solid(hw - 0.8, 0.13, ya + my); solid(-hw + 0.67, 0.13, ya + my);
      }
      dist += len;
    }
    if (w.cls >= 1 && w.cls <= 5 && !(w.cls === 5 && rnd() < 0.62)) {
      let acc = rnd() * 40, side = rnd() < 0.5 ? 1 : -1;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.5) continue;
        let s = acc;
        while (s < len) {
          const t = s / len, x = a[0] + dx * t, z = a[1] + dz * t, nx = -dz / len, nz = dx / len, o = (hw + 0.9) * side;
          const lx = x + nx * o, lz = z + nz * o;
          if (inCore(lx, lz) && terrainHeight(lx, lz) > 0.5 && landFactor(lx, lz) > 0.65) lampSpots.push([lx, lz, -side * nx, -side * nz]);
          side = -side; s += 62;
        }
        acc = s - len;
      }
    }
  }
  // PHASE5: worn wet-look PBR asphalt (roughness / metalness / env are switched in setDaylight)
  const roadMat = new THREE.MeshStandardMaterial({ map: T.asphalt.color, normalMap: T.asphalt.normal, normalScale: new THREE.Vector2(1.0, 1.0), roughnessMap: T.asphalt.rough, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.7, color: 0x2a2d33 });
  const roadMesh = new THREE.Mesh(roadB.geo(), roadMat); roadMesh.receiveShadow = true; scene.add(roadMesh);
  const walkMat = new THREE.MeshStandardMaterial({ map: T.sidewalk.color, normalMap: T.sidewalk.normal, roughnessMap: T.sidewalk.rough, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.3, color: 0x6a6a70 });
  const walkMesh = new THREE.Mesh(walkB.geo(), walkMat); walkMesh.receiveShadow = true; scene.add(walkMesh);
  const markMesh = new THREE.Mesh(markB.geo(), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.7, 0.66), toneMapped: false }));
  markMesh.renderOrder = 1; scene.add(markMesh);

  // ---- road corridor hash so buildings never stand in a street, crossing or alley
  const rcell = 32, roadGrid = new Map();
  for (const w of wayList) {
    const rhw = ROAD_W[w.cls] / 2 + WALK_W;
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 0.5) continue;
      const s = { ax: a[0], az: a[1], ux: dx / len, uz: dz / len, len, hw: rhw, w };
      const x0 = Math.floor((Math.min(a[0], b[0]) - rhw) / rcell), x1 = Math.floor((Math.max(a[0], b[0]) + rhw) / rcell), z0 = Math.floor((Math.min(a[1], b[1]) - rhw) / rcell), z1 = Math.floor((Math.max(a[1], b[1]) + rhw) / rcell);
      for (let ii = x0; ii <= x1; ii++) for (let jj = z0; jj <= z1; jj++) { const k = ii + ',' + jj; let arr = roadGrid.get(k); if (!arr) { arr = []; roadGrid.set(k, arr); } arr.push(s); }
    }
  }
  const roadNear = (x, z, self) => {
    const ci = Math.floor(x / rcell), cj = Math.floor(z / rcell);
    for (let ii = ci - 1; ii <= ci + 1; ii++) for (let jj = cj - 1; jj <= cj + 1; jj++) {
      const arr = roadGrid.get(ii + ',' + jj); if (!arr) continue;
      for (const s of arr) {
        if (s.w === self) continue;
        let t = (x - s.ax) * s.ux + (z - s.az) * s.uz; t = Math.max(0, Math.min(s.len, t));
        if (Math.hypot(x - (s.ax + s.ux * t), z - (s.az + s.uz * t)) < 6.0) return true;
      }
    }
    return false;
  };
  // ---- bridge deck colliders: every bridge deck segment gets thin edge barriers that follow the deck strip.
  // Barriers keep 6 m clear at both deck ends and skip any stretch within 6 m of another road centreline, so
  // a short stub next to a junction can never wall across the deck it joins (the drivable middle stays clear).
  {
    const hv = 0.35;
    for (const bs of bridgeInfo()) {
      const ux = (bs.bx - bs.ax) / bs.len, uz = (bs.bz - bs.az) / bs.len, nx = -uz, nz = ux;
      const hw = ROAD_W[bs.cls] / 2;
      let any = false;
      for (const side of [-1, 1]) {
        const off = side * (hw - 0.05);
        const t0 = Math.min(6, bs.len / 2 - 1), t1 = Math.max(bs.len - 6, bs.len / 2 + 1);
        let run = null;
        const flush = () => {
          if (run && run[1] - run[0] >= 1.5) {
            const mid = (run[0] + run[1]) / 2, hu = (run[1] - run[0]) / 2;
            const bx = bs.ax + ux * mid + nx * off, bz = bs.az + uz * mid + nz * off;
            addBox(bx, bz, Math.abs(ux) * hu + Math.abs(nx) * hv, Math.abs(uz) * hu + Math.abs(nz) * hv, ux, uz, hu, hv);
            any = true;
          }
          run = null;
        };
        for (let t = Math.max(0, t0); t <= Math.min(bs.len, t1); t += 1) {
          const x = bs.ax + ux * t + nx * off, z = bs.az + uz * t + nz * off;
          if (!roadNear(x, z, bs.way)) { if (!run) run = [t, t]; else run[1] = t; }
          else flush();
        }
        flush();
      }
      if (!any) { // fallback: short deck with no clear edge stretch — pin a collider at its outer corner
        const t = bs.len / 2, x = bs.ax + ux * t + nx * (hw * 0.6), z = bs.az + uz * t + nz * (hw * 0.6);
        addBox(x, z, Math.abs(ux) * 1 + Math.abs(nx) * hv, Math.abs(uz) * 1 + Math.abs(nz) * hv, ux, uz, 1, hv);
      }
    }
  }
  // margin > 0 widens the road corridor, margin < 0 shrinks it (the point must be that far inside the corridor edge).
  const onStreet = (x, z, margin) => {
    const rad = Math.max(0, margin);
    const i0 = Math.floor((x - rad) / rcell), i1 = Math.floor((x + rad) / rcell), j0 = Math.floor((z - rad) / rcell), j1 = Math.floor((z + rad) / rcell);
    for (let ii = i0; ii <= i1; ii++) for (let jj = j0; jj <= j1; jj++) {
      const arr = roadGrid.get(ii + ',' + jj); if (!arr) continue;
      for (const s of arr) { let t = (x - s.ax) * s.ux + (z - s.az) * s.uz; t = Math.max(0, Math.min(s.len, t)); if (Math.hypot(x - (s.ax + s.ux * t), z - (s.az + s.uz * t)) < s.hw + margin) return true; }
    }
    return false;
  };

  // ---- buildings: each district gets its own wall material, height band and roof line
  const city = { brick: new MB(), stucco: new MB(), concrete: new MB(), tower: new MB(), roof: new MB(), brick2: new MB(), stucco2: new MB(), stucco3: new MB(), tower2: new MB() };
  // PHASE5: varied facade buckets (procedural facade textures from facades.js)
  for (const k of ['brickred', 'brownstone', 'victorian', 'warehouse', 'deco', 'glass', 'glasswarm', 'apart']) city[k] = new MB();
  const DISTRICTS = [
    // lat, lon, radius, kind, hMin, hMax, bucket
    [37.7905, -122.4010, 620, 'tower', 34, 120, 'tower'],      // Financial District
    [37.7890, -122.3960, 360, 'tower', 26, 86, 'tower2'],      // Transbay / SoMa towers
    [37.7945, -122.4075, 300, 'brickred', 10, 17, 'brickred'],   // PHASE5 Chinatown: red brick with arched windows
    [37.8005, -122.4105, 330, 'apart', 9, 16, 'apart'],          // North Beach: Italianate apartments with awnings
    [37.7780, -122.4000, 520, 'warehouse', 12, 26, 'warehouse'], // SoMa: brick warehouses, tall multi-pane windows
    [37.7590, -122.4190, 760, 'brownstone', 7, 11, 'brownstone'], // Mission: brownstone rows
    [37.7650, -122.4360, 520, 'victorian', 8, 24, 'victorian'],  // Castro / Haight: Victorian bay windows
    [37.8020, -122.4400, 560, 'victorian', 9, 32, 'victorian'],  // Marina / Pacific Heights: painted-lady rows
  ].map(([lat, lon, r, kind, hMin, hMax, bucket]) => { const [x, z] = LL(lat, lon); return { x, z, r, kind, hMin, hMax, bucket }; });
  const districtAt = (x, z) => {
    if (x < -3200) return { kind: 'victorian', hMin: 7, hMax: 9.5, bucket: 'victorian' }; // PHASE5 Sunset / Richmond row houses
    for (const d of DISTRICTS) if (Math.hypot(x - d.x, z - d.z) < d.r) return d;
    return null;
  };
  // placed-building hash: a candidate is rejected only when its footprint (plus a small alley gap) overlaps one
  // that already stands there. The old code allowed one building per 16 m cell, which left holes in every street wall.
  const occ = new Map(), OCC = 16, buildingBoxes = [];
  const overlapsPlaced = (cx, cz, ax, az, bx, bz, hw2, hd2) => {
    const rad = Math.hypot(hw2, hd2) + 1.0;
    const i0 = Math.floor((cx - rad) / OCC), i1 = Math.floor((cx + rad) / OCC), j0 = Math.floor((cz - rad) / OCC), j1 = Math.floor((cz + rad) / OCC);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const arr = occ.get(i + ',' + j); if (!arr) continue;
      for (const o of arr) {
        const dx = cx - o.cx, dz = cz - o.cz;
        // separating axis test on both buildings' axes; 0.8 m minimum alley between neighbours
        let sep = false;
        for (const [nx, nz] of [[ax, az], [bx, bz], [o.ax, o.az], [o.bx, o.bz]]) {
          const r1 = hw2 * Math.abs(ax * nx + az * nz) + hd2 * Math.abs(bx * nx + bz * nz);
          const r2 = o.hw2 * Math.abs(o.ax * nx + o.az * nz) + o.hd2 * Math.abs(o.bx * nx + o.bz * nz);
          if (Math.abs(dx * nx + dz * nz) > r1 + r2 + 0.8) { sep = true; break; }
        }
        if (!sep) return true;
      }
    }
    return false;
  };
  const placeBuilding = (o) => { const k = Math.floor(o.cx / OCC) + ',' + Math.floor(o.cz / OCC); let arr = occ.get(k); if (!arr) occ.set(k, arr = []); arr.push(o); buildingBoxes.push({ x: o.cx, z: o.cz, ax: o.ax, az: o.az, bx: o.bx, bz: o.bz, hw2: o.hw2, hd2: o.hd2, hx: o.hx, hz: o.hz, h: o.h, yBase: o.yBase, base: o.base !== undefined ? o.base : o.yBase, top: o.top, landMin: o.landMin, hMin: o.hMin, hMax: o.hMax }); };
  const reserved = [[37.7952, -122.4028, 46], [37.7897, -122.3967, 44], [37.8024, -122.4058, 40], [37.7955, -122.3937, 76], [37.7909, -122.4054, 30], [37.7762, -122.4326, 68], [37.7793, -122.4193, 72], [37.8029, -122.4483, 62], [37.7890, -122.3960, 60], [37.7860, -122.3890, 40], [37.8092, -122.4100, 40]].map(([lat, lon, r]) => { const [x, z] = LL(lat, lon); return [x, z, r]; });
  const nearReserved = (x, z) => { for (const [rx, rz, rr] of reserved) if (Math.hypot(x - rx, z - rz) < rr) return true; return false; };
  const DOWN = LL(37.7905, -122.4010);
  const TILE = 12;
  const kinds = ['brick', 'apart', 'stucco', 'brownstone', 'brickred', 'concrete', 'deco', 'tower']; // PHASE5
  for (const w of wayList) {
    if (w.cls < 2 || w.cls === 6) continue;
    const hw = ROAD_W[w.cls] / 2, pts = w.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 10) continue;
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
      for (const side of [-1, 1]) {
        let s = rnd() * 6;
        while (s < len - 4) {
          const bw = 7 + rnd() * 16 + (rnd() < 0.5 ? 0 : 1), bd = 9 + rnd() * 12 + (rnd() < 0.5 ? 0 : 1);
          const t = (s + bw / 2) / len; s += bw + 6 + rnd() * 4;
          if (t > 1) break;
          const cx = a[0] + dx * t + nx * side * (hw + WALK_W + bd / 2 + 2.6), cz = a[1] + dz * t + nz * side * (hw + WALK_W + bd / 2 + 2.6);
          if (inCore(cx, cz)) continue; // street-by-street district builds the core; generic blocks fill outside it
          if (Math.hypot(cx, cz) > 1350) continue; // HERO CORE: denser core, fade to backdrop beyond
          if (cx < TB.x0 + 220 || cx > TB.x1 - 220 || cz < TB.z0 + 220 || cz > TB.z1 - 220) continue;
          if (terrainHeight(cx, cz) < 0.6 || landFactor(cx, cz) < 0.6 || nearReserved(cx, cz)) continue;
          const axC = ux, azC = uz, bxC = nx * side, bzC = nz * side;
          // the front face sits 0.4 m behind the sidewalk; only reject when the footprint overlaps a road corridor
          // (negative margin = allowed to touch the kerb line), so street walls can be continuous.
          let blocked = false;
          for (let su = -1; su <= 1 && !blocked; su += 2) for (let sv = -1; sv <= 1 && !blocked; sv += 2) {
            if (onStreet(cx + axC * su * bw / 2 + bxC * sv * bd / 2, cz + azC * su * bw / 2 + bzC * sv * bd / 2, -0.6)) blocked = true;
          }
          if (blocked) continue;
          if (overlapsPlaced(cx, cz, axC, azC, bxC, bzC, bw / 2, bd / 2)) continue;
          const dd = Math.hypot(cx - DOWN[0], cz - DOWN[1]);
          const dist = districtAt(cx, cz);
          let hMin = 8, hMax = 15, kind;
          if (dist) { hMin = dist.hMin; hMax = dist.hMax; kind = dist.kind; }
          else if (dd < 480) { hMin = 24 + rnd() * 30; hMax = 58 + rnd() * 80; kind = 'tower'; }
          else if (dd < 1050) { hMin = 14 + rnd() * 10; hMax = 26 + rnd() * 26; kind = rnd() < 0.5 ? 'concrete' : 'brick'; }
          else if (dd < 1900) { hMin = 9 + rnd() * 5; hMax = 16 + rnd() * 10; kind = kinds[(rnd() * kinds.length) | 0]; }
          else { hMin = 7 + rnd() * 3; hMax = 11 + rnd() * 6; kind = rnd() < 0.6 ? 'stucco' : 'brick'; }
          let h = hMin + rnd() * (hMax - hMin) + (rnd() < 0.5 ? 0 : 1);
          if (h > 30 && !dist) kind = rnd() < 0.74 ? 'tower' : (rnd() < 0.5 ? 'concrete' : 'brick');
          if (dist && rnd() < 0.75) kind = kinds[(rnd() * kinds.length) | 0];
          const bucket = (dist && city[kind]) ? kind : (dist ? dist.bucket : kind);
          if (kind === 'tower' && bucket === 'tower' && rnd() < 0.35) kind = 'tower2';
          if (kind === 'tower' && bucket === 'tower') kind = rnd() < 0.42 ? 'glass' : (rnd() < 0.5 ? 'glasswarm' : 'deco'); // PHASE5 varied towers
          const ax = ux, az = uz, bx = nx * side, bz = nz * side, hw2 = bw / 2, hd2 = bd / 2;
          const P = (su, sv) => [cx + ax * su * hw2 + bx * sv * hd2, cz + az * su * hw2 + bz * sv * hd2];
          const c00 = P(-1, -1), c10 = P(1, -1), c11 = P(1, 1), c01 = P(-1, 1);
          // every corner must be on land above the waterline: no building may stand in the bay or on a floating pad
          const cornerH = [terrainHeight(c00[0], c00[1]), terrainHeight(c10[0], c10[1]), terrainHeight(c11[0], c11[1]), terrainHeight(c01[0], c01[1]), terrainHeight(cx, cz)];
          const cornerLand = [landFactor(c00[0], c00[1]), landFactor(c10[0], c10[1]), landFactor(c11[0], c11[1]), landFactor(c01[0], c01[1]), landFactor(cx, cz)];
          if (Math.min(...cornerH) < 0.45 || Math.min(...cornerLand) < 0.55) continue;
          // the compact core is built street by street (src/streetmap.js)
          if (inCore(cx, cz)) continue;
          // raw base height (not the lifted surface) so the base sits on the ground and never floats on a downhill side
          const yBase = Math.min(...cornerH) - 0.8;
          h = Math.max(h, Math.max(...cornerH) - yBase + 2.0);
          const top = yBase + h;
          placeBuilding({ cx, cz, ax, az, bx, bz, hw2, hd2, h, yBase, top, base: yBase, landMin: Math.min(...cornerLand), hMin: Math.min(...cornerH), hMax: Math.max(...cornerH) });
          const B = city[kind] || city[bucket]; // PHASE5: prefer the per-kind facade material (glass, deco, victorian...)
          const wall = (p, q, nX, nZ, uw) => {
            // edge direction must be n x up rotated: e = (nz, -nx)
            const ex = nZ, ez = -nX; const dot = (q[0] - p[0]) * ex + (q[1] - p[1]) * ez;
            let A0 = p, B0 = q; if (dot < 0) { A0 = q; B0 = p; }
            const A = [A0[0], yBase, A0[1]], Bq = [B0[0], yBase, B0[1]], C = [B0[0], top, B0[1]], D = [A0[0], top, A0[1]];
            B.quad(A, Bq, C, D, [nX, 0, nZ], [0, 0], [uw / TILE, 0], [uw / TILE, h / TILE], [0, h / TILE]);
          };
          wall(c00, c10, bx, bz, bw);          // street-facing side (normal toward street)
          wall(c11, c01, -bx, -bz, bw);        // back
          wall(c10, c11, ax, az, bd);          // +along side
          wall(c01, c00, -ax, -az, bd);        // -along side
          // roof (two triangles, facing up)
          const R = city.roof, yT = top;
          const r0 = [c00[0], yT, c00[1]], r1 = [c01[0], yT, c01[1]], r2 = [c11[0], yT, c11[1]], r3 = [c10[0], yT, c10[1]];
          R.quad(r0, r1, r2, r3, UP, [0, 0], [0, 1], [1, 1], [1, 0]);
          addBox(cx, cz, Math.abs(ax) * hw2 + Math.abs(bx) * hd2, Math.abs(az) * hw2 + Math.abs(bz) * hd2, ax, az, hw2 + 0.15, hd2 + 0.15);
        }
      }
    }
  }
  const emiWarm = windowEmissive(11, 4, 4, true), emiCool = windowEmissive(29, 4, 4, false), emiMixed = windowEmissive(53, 4, 4, true);
  const emiWarm2 = windowEmissive(71, 5, 5, true), emiCool2 = windowEmissive(97, 6, 6, false);
  const bMat = {
    brick: new THREE.MeshStandardMaterial({ map: T.brick.color, normalMap: T.brick.normal, roughnessMap: T.brick.rough, emissiveMap: emiWarm, emissive: 0xffffff, emissiveIntensity: 0.95, roughness: 0.86, metalness: 0.05, envMapIntensity: 0.45, color: 0xb8a89c }),
    brick2: new THREE.MeshStandardMaterial({ map: T.brick.color, normalMap: T.brick.normal, roughnessMap: T.brick.rough, emissiveMap: emiWarm2, emissive: 0xffffff, emissiveIntensity: 0.95, roughness: 0.86, metalness: 0.05, envMapIntensity: 0.45, color: 0xa85a48 }),
    stucco: new THREE.MeshStandardMaterial({ map: T.stucco.color, normalMap: T.stucco.normal, roughnessMap: T.stucco.rough, emissiveMap: emiMixed, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.8, metalness: 0.04, envMapIntensity: 0.5, color: 0xc9c2b4 }),
    stucco2: new THREE.MeshStandardMaterial({ map: T.stucco.color, normalMap: T.stucco.normal, roughnessMap: T.stucco.rough, emissiveMap: emiWarm2, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.8, metalness: 0.04, envMapIntensity: 0.5, color: 0xe2c9a8 }),
    stucco3: new THREE.MeshStandardMaterial({ map: T.stucco.color, normalMap: T.stucco.normal, roughnessMap: T.stucco.rough, emissiveMap: emiMixed, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.45, color: 0xd8a8b4 }),
    concrete: new THREE.MeshStandardMaterial({ map: T.concrete.color, normalMap: T.concrete.normal, roughnessMap: T.concrete.rough, emissiveMap: emiCool, emissive: 0xffffff, emissiveIntensity: 0.95, roughness: 0.78, metalness: 0.07, envMapIntensity: 0.55, color: 0x9aa0a8 }),
    tower: new THREE.MeshStandardMaterial({ map: T.facade.color, normalMap: T.facade.normal, roughnessMap: T.facade.rough, emissiveMap: T.facade.emissive, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.42, metalness: 0.42, envMapIntensity: 1.15, color: 0xffffff }),
    tower2: new THREE.MeshStandardMaterial({ map: T.facade.color, normalMap: T.facade.normal, roughnessMap: T.facade.rough, emissiveMap: emiCool2, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.3, metalness: 0.6, envMapIntensity: 1.3, color: 0xb8d0e8 }),
  };
  Object.assign(bMat, buildFacadeMaterials(T)); // PHASE5: procedural facade materials
  for (const k of ['brick', 'brick2', 'stucco', 'stucco2', 'stucco3', 'concrete', 'tower', 'tower2', 'brickred', 'brownstone', 'victorian', 'warehouse', 'deco', 'glass', 'glasswarm', 'apart']) { if (!city[k].p.length) continue; const m = new THREE.Mesh(city[k].geo(), bMat[k]); m.castShadow = false; m.receiveShadow = true; scene.add(m); }
  const roofMat = new THREE.MeshStandardMaterial({ map: T.concrete2.color, roughness: 0.92, metalness: 0.05, color: 0x2b2e35, envMapIntensity: 0.3 });
  scene.add(new THREE.Mesh(city.roof.geo(), roofMat));

  // ---- lamps (instanced pole + head, merged additive light pools, dynamic real point lights)
  if (lampSpots.length) {
    const n = lampSpots.length;
    const poleG = new THREE.CylinderGeometry(0.06, 0.11, 7.0, 5); poleG.translate(0, 3.5, 0);
    const armG = new THREE.BoxGeometry(1.4, 0.09, 0.09); armG.translate(0.7, 6.9, 0);
    const headG = new THREE.BoxGeometry(0.62, 0.14, 0.3); headG.translate(1.15, 6.85, 0);
    const poleM = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.6, metalness: 0.7 }), n);
    const armM = new THREE.InstancedMesh(armG, poleM.material, n);
    const headM = new THREE.InstancedMesh(headG, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).multiplyScalar(1.9), toneMapped: false }), n);
    const poolB = new MB(), poolTex = poolTexture(), dummy = new THREE.Object3D();
    const lampPos = [];
    for (let i = 0; i < n; i++) {
      const [x, z, dx, dz] = lampSpots[i], y = terrainHeight(x, z);
      dummy.position.set(x, y, z); dummy.rotation.set(0, Math.atan2(dx, dz) - Math.PI / 2, 0); dummy.updateMatrix();
      // orient arm along (dx,dz): rotation y so local +x points along dx,dz
      dummy.rotation.y = Math.atan2(-dz, dx); dummy.updateMatrix();
      poleM.setMatrixAt(i, dummy.matrix); armM.setMatrixAt(i, dummy.matrix); headM.setMatrixAt(i, dummy.matrix);
      lampPos.push([x + dx * 4.5, y, z + dz * 4.5]);
      const cx = x + dx * 2.0, cz = z + dz * 2.0, cy = terrainHeight(cx, cz) + 0.5, s = 10.5;
      poolB.quad([cx - s, cy, cz + s], [cx + s, cy, cz + s], [cx + s, cy, cz - s], [cx - s, cy, cz - s], UP, [0, 0], [1, 0], [1, 1], [0, 1]);
    }
    scene.add(poleM, armM, headM);
    const pools = new THREE.Mesh(poolB.geo(), new THREE.MeshBasicMaterial({ map: poolTex, color: 0xffc078, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    pools.renderOrder = 2; scene.add(pools); poolsAdd = pools; lampHeads = headM;
    // store for update
    buildWorld._lampPos = lampPos;
  }
  const lampPos = buildWorld._lampPos || [];

  // ---- street props: hydrants, bins, pedestrians (instanced)
  const hyd = [], bins = [], peds = [];
  for (const w of wayList) {
    if (w.cls < 2 || w.cls > 5) continue;
    const hw = ROAD_W[w.cls] / 2, pts = w.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < 12) continue;
      const t = rnd(), x = a[0] + dx * t, z = a[1] + dz * t, nx = -dz / len, nz = dx / len, side = rnd() < 0.5 ? 1 : -1;
      const off = side * (hw + 0.9 + rnd() * 1.8), px = x + nx * off, pz = z + nz * off;
      if (!inCore(px, pz)) continue; // HERO CORE
      if (terrainHeight(px, pz) < 0.6 || landFactor(px, pz) < 0.65) continue;
      const r = rnd();
      if (r < 0.09) hyd.push([px, pz]);
      else if (r < 0.18) bins.push([px, pz]);
      else if (r < 0.38) {
        // small groups of people
        const cnt = 1 + ((rnd() * 2) | 0);
        for (let k = 0; k < cnt; k++) peds.push([px + (rnd() - 0.5) * 3.2, pz + (rnd() - 0.5) * 3.2, rnd() * Math.PI * 2]);
      }
    }
  }
  const dummy = new THREE.Object3D();
  {
    const cg = new THREE.CylinderGeometry(0.11, 0.14, 0.55, 6); cg.translate(0, 0.28, 0);
    const hm = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0xb01d22, roughness: 0.5, metalness: 0.3 }), hyd.length);
    for (let i = 0; i < hyd.length; i++) { dummy.position.set(hyd[i][0], terrainHeight(hyd[i][0], hyd[i][1]) + 0.2, hyd[i][1]); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); hm.setMatrixAt(i, dummy.matrix); }
    hm.castShadow = false; scene.add(hm);
  }
  {
    const bg = new THREE.CylinderGeometry(0.28, 0.24, 0.95, 7); bg.translate(0, 0.48, 0);
    const bm = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: 0x1c2a22, roughness: 0.7, metalness: 0.3 }), bins.length);
    for (let i = 0; i < bins.length; i++) { dummy.position.set(bins[i][0], terrainHeight(bins[i][0], bins[i][1]) + 0.2, bins[i][1]); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix); }
    scene.add(bm);
  }
  if (peds.length) {
    const bodyG = new THREE.BoxGeometry(0.42, 1.12, 0.28); bodyG.translate(0, 0.62, 0);
    const headG = new THREE.SphereGeometry(0.17, 6, 5); headG.translate(0, 1.36, 0);
    const bodyM = new THREE.InstancedMesh(bodyG, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.02 }), peds.length);
    const headM = new THREE.InstancedMesh(headG, new THREE.MeshStandardMaterial({ color: 0xc99a7a, roughness: 0.8 }), peds.length);
    const cols = [0x222833, 0x3a2a3a, 0x24384a, 0x4a3a2a, 0x2f3f34, 0x5a5a66, 0x7a2434, 0x1d2a52].map((h) => new THREE.Color(h));
    const col = new THREE.Color();
    for (let i = 0; i < peds.length; i++) {
      const [x, z, ry] = peds[i]; dummy.position.set(x, terrainHeight(x, z) + 0.22, z); dummy.rotation.set(0, ry, 0); const sc = 0.92 + (i % 5) * 0.035; dummy.scale.set(sc, sc, sc); dummy.updateMatrix();
      bodyM.setMatrixAt(i, dummy.matrix); headM.setMatrixAt(i, dummy.matrix);
      bodyM.setColorAt(i, col.copy(cols[i % cols.length]));
    }
    if (bodyM.instanceColor) bodyM.instanceColor.needsUpdate = true;
    scene.add(bodyM, headM);
  }

  // ---- landmarks at their real coordinates
  const bridges = bridgeCorridors();
  const lm = addLandmarks({ scene, addBox, addCircle, bridges, onStreet, collideCircle });
  // PHASE5: jump ramps with neon chevrons and gantries, wet puddles, rooftop water tanks and AC units
  scene.add(buildJumpMarkers());
  const wet = buildWet({ wayList, ROAD_W, terrainHeight, rnd });
  // PHASE5: guard road strips and lane/mark quads so they never sit at or below the water level (except lifted
  // bridge decks, which are drawn above the waterline by construction).
  {
    let airY = Number(Infinity);
    const wpos = water.position;
    const ws = water.geometry.parameters;
    if (ws && ws.width != null && ws.height != null) {
      airY = wpos.y + Math.max(Math.abs(wpos.x) - ws.width / 2, Math.abs(wpos.z) - ws.height / 2, 0);
    }
    if (isFinite(airY)) {
      const lift = (y) => (y < airY ? airY : y);
      const liftSoft = (y, bat) => (y < airY - bat ? airY : y);
      for (const w of wayList) {
        const hw = ROAD_W[w.cls] / 2, pts = PHASE5_SUBDIV(w.pts, 16);
        let dist = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
          if (len < 0.5) continue;
          const nx = -dz / len, nz = dx / len;
          const ya = lift(terrainHeight(a[0], a[1]) + 0.1);
          const yb = lift(terrainHeight(b[0], b[1]) + 0.1);
          const al = [a[0] + nx * hw, ya, a[1] + nz * hw], ar = [a[0] - nx * hw, ya, a[1] - nz * hw];
          const bl = [b[0] + nx * hw, yb, b[1] + nz * hw], br = [b[0] - nx * hw, yb, b[1] - nz * hw];
          roadB.quad(ar, br, bl, al, UP, [0, dist / 9], [0, (dist + len) / 9], [1, (dist + len) / 9], [1, dist / 9]);
          if (w.cls >= 1) {
            const sw = hw + WALK_W;
            const wya = liftSoft(terrainHeight(a[0], a[1]) + 0.22, 0.05);
            const wyb = liftSoft(terrainHeight(b[0], b[1]) + 0.22, 0.05);
            for (const s of [-1, 1]) {
              const o1 = s * hw, o2 = s * sw;
              const A = [a[0] + nx * o1, wya, a[1] + nz * o1], Bp = [b[0] + nx * o1, wyb, b[1] + nz * o1], C = [b[0] + nx * o2, wyb, b[1] + nz * o2], D = [a[0] + nx * o2, wya, a[1] + nz * o2];
              if (s < 0) walkB.quad(A, Bp, C, D, UP, [0, dist / 4], [0, (dist + len) / 4], [1, (dist + len) / 4], [1, dist / 4]);
              else walkB.quad(D, C, Bp, A, UP, [0, dist / 4], [0, (dist + len) / 4], [1, (dist + len) / 4], [1, dist / 4]);
            }
          }
          if (w.cls <= 3) {
            const my = 0.055;
            const solid = (o, w2, y) => { const p0 = [a[0] + nx * o, y, a[1] + nz * o], p1 = [b[0] + nx * o, y, b[1] + nz * o], q0 = [a[0] + nx * (o + w2), y, a[1] + nz * (o + w2)], q1 = [b[0] + nx * (o + w2), y, b[1] + nz * (o + w2)]; markB.quad(p1, q1, q0, p0, UP, [0, 0], [0, 1], [1, 1], [1, 0]); };
            const dash = (o, w2) => { for (let s = 0; s < len; s += 9) { const e = Math.min(len, s + 3.4); const A0 = [a[0] + nx * s, 0, a[1] + nz * s], B0 = [a[0] + nx * e, 0, a[1] + nz * e]; const y0 = liftSoft(terrainHeight(A0[0], A0[2]) + 0.135, 0.05), y1 = liftSoft(terrainHeight(B0[0], B0[2]) + 0.135, 0.05); const p0 = [A0[0] + nx * o, y0, A0[2] + nz * o], p1 = [B0[0] + nx * o, y1, B0[2] + nz * o], q0 = [A0[0] + nx * (o + w2), y0, A0[2] + nz * (o + w2)], q1 = [B0[0] + nx * (o + w2), y1, B0[2] + nz * (o + w2)]; markB.quad(p1, q1, q0, p0, UP, [0, 0], [0, 1], [1, 1], [1, 0]); } };
            if (w.cls <= 2) { solid(0.2, 0.14, lift(terrainHeight(a[0], a[1]) + 0.1 + my)); solid(-0.34, 0.14, lift(terrainHeight(a[0], a[1]) + 0.1 + my)); dash(3.7, 0.12); dash(-3.58, 0.12); }
            else dash(0.05, 0.13);
            solid(hw - 0.8, 0.13, lift(terrainHeight(a[0], a[1]) + 0.1 + my)); solid(-hw + 0.67, 0.13, lift(terrainHeight(a[0], a[1]) + 0.1 + my));
          }
          dist += len;
        }
      }
    }
  }
  scene.add(wet.mesh);
  scene.add(buildRoofs({ buildingBoxes, rnd }));

  // ---- minimap: full-city top-down map drawn once
  const MM = { x0: -9000, x1: 5000, z0: -6600, z1: 6700, size: 1024 };
  const mmKX = MM.size / (MM.x1 - MM.x0), mmKZ = MM.size / (MM.z1 - MM.z0);
  const mm = document.createElement('canvas'); mm.width = mm.height = MM.size;
  {
    const g = mm.getContext('2d'); const X = (x) => (x - MM.x0) * mmKX, Z = (z) => (z - MM.z0) * mmKZ;
    g.fillStyle = '#07101c'; g.fillRect(0, 0, MM.size, MM.size);
    g.beginPath(); SHORE.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))); g.closePath(); g.fillStyle = '#0d131c'; g.fill();
    g.lineCap = 'round'; g.lineJoin = 'round';
    const lw = [2.6, 2.2, 2.0, 1.7, 1.4, 1.0, 0.9];
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass === 0 ? '#1a2636' : '#33486a';
      for (const w of wayList) {
        if (w.cls > 4) continue;
        g.lineWidth = lw[w.cls] * (pass === 0 ? 1.8 : 1);
        g.beginPath(); w.pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))); g.stroke();
      }
    }
    for (const [lat, lon, c] of [[37.7952, -122.4028, '#ffd27a'], [37.8024, -122.4058, '#ffe6b0'], [37.7762, -122.4326, '#ffb6d0'], [37.7909, -122.4054, '#ff5a4a'], [37.7955, -122.3937, '#ffe6b0'], [37.7793, -122.4193, '#9fe8ff']]) { const [x, z] = LL(lat, lon); g.fillStyle = c; g.beginPath(); g.arc(X(x), Z(z), 3, 0, 7); g.fill(); }
  }
  const mmInfo = { x0: MM.x0, z0: MM.z0, kx: mmKX, kz: mmKZ };

  let lampT = 0, dayMode = false;
  // Switch between the night neon look and real daylight (sun, blue sky, shadows, haze).
  function setDaylight(on) {
    dayMode = !!on;
    scene.background = dayMode ? ED.sky : E.sky; scene.environment = dayMode ? ED.env : E.env;
    scene.backgroundIntensity = dayMode ? 1.0 : 0.5; scene.environmentIntensity = dayMode ? 0.95 : 0.6;
    scene.fog.color.setHex(dayMode ? 0xa9cbe8 : 0x0b1228); scene.fog.density = dayMode ? 0.00024 : (mobile ? 0.00075 : 0.00058);
    scene.environmentIntensity = dayMode ? 0.7 : 0.6;
    hemi.color.setHex(dayMode ? 0xbcd8ff : 0x3a5088); hemi.groundColor.setHex(dayMode ? 0x6e6558 : 0x0b0b12); hemi.intensity = dayMode ? 0.5 : 0.82;
    moon.intensity = dayMode ? 0 : 0.95; moon.castShadow = !dayMode;
    sun.color.setHex(0xfff0d2); sun.intensity = dayMode ? 3.0 : 0; sun.castShadow = dayMode;
    for (const k in bMat) bMat[k].emissiveIntensity = dayMode ? (k.indexOf('tower') === 0 || k.indexOf('glass') === 0 ? 0.12 : 0.05) : (k.indexOf('tower') === 0 ? 1.0 : (k.indexOf('glass') === 0 ? 0.62 : 0.92));
    water.material.color.setHex(dayMode ? 0x1b4f78 : 0x07101c); water.material.roughness = dayMode ? 0.16 : 0.07; water.material.envMapIntensity = dayMode ? 1.2 : 1.9;
    terrain.material.color.setHex(dayMode ? 0x8e968c : 0x1b1e26);
    roadMat.color.setHex(dayMode ? 0x5a5d63 : 0x1a1d23);
    if (poolsAdd) poolsAdd.visible = !dayMode;
    // PHASE5: wet night asphalt + puddles; dry and bright in daylight
    wet.setDay(dayMode);
    roadMat.roughness = dayMode ? 0.78 : 0.45; roadMat.metalness = dayMode ? 0.04 : 0.12; roadMat.envMapIntensity = dayMode ? 0.4 : 0.85;
    if (lampHeads) lampHeads.visible = !dayMode;
    if (lm.setDay) lm.setDay(dayMode);
    return dayMode;
  }
  function update(dt, time, fx = 0, fz = 0) {
    lm.update(dt, time);
    const y = terrainHeight(fx, fz);
    moon.target.position.set(fx, y, fz);
    moon.position.set(fx + 0.36 * 180, y + 180, fz - 0.3 * 180);
    sun.target.position.set(fx, y, fz);
    sun.position.set(fx + 0.42 * 220, y + 220, fz + 0.36 * 220);
    lampT -= dt;
    if (lampT <= 0 && lampPos.length) {
      lampT = 0.35;
      // nearest lamps become real point lights
      let best = [];
      for (let i = 0; i < lampPos.length; i++) { const l = lampPos[i]; const d = (l[0] - fx) * (l[0] - fx) + (l[2] - fz) * (l[2] - fz); if (d < 90 * 90) { best.push([d, l]); if (best.length > 64) { best.sort((a, b) => a[0] - b[0]); best.length = 24; } } }
      best.sort((a, b) => a[0] - b[0]);
      for (let i = 0; i < poolLights.length; i++) { const l = poolLights[i], p = best[i] ? best[i][1] : null; if (p && !dayMode) { l.position.set(p[0], p[1] + 7, p[2]); l.intensity = 34; } else { l.intensity = 0; l.position.set(0, -100, 0); } }
    }
  }
  // ---- map sanity report (used by tests/p0-7-map-sanity.mjs): road overlap, floating buildings, water props, bridges
  function mapCheck() {
    let floatingBuildings = 0, waterBuildings = 0;
    for (const b of buildingBoxes) {
      if (b.yBase === undefined) { floatingBuildings++; continue; }
      if (b.yBase > b.hMin + 0.05) floatingBuildings++;
      if (b.landMin !== undefined && b.landMin < 0.5) waterBuildings++;
    }
    let waterProps = 0, propsTotal = 0;
    for (const [x, z] of [...hyd, ...bins, ...peds.map((p) => [p[0], p[1]]), ...lampSpots.map((l) => [l[0], l[1]])]) {
      propsTotal++;
      if (terrainHeight(x, z) < 0.3 || landFactor(x, z) < 0.5) waterProps++;
    }
    // road-over-road overlap: sample every non-healed way and count samples that sit on another way of similar heading
    const segs = [];
    for (const w of wayList) {
      if (w.healed) continue;
      const hw = ROAD_W[w.cls] / 2;
      for (let i = 0; i < w.pts.length - 1; i++) {
        const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 12) continue;
        segs.push({ w, ax: a[0], az: a[1], ux: dx / l, uz: dz / l, len: l, hw });
      }
    }
    let overlapPairs = 0; const overlapList = [];
    const cg = new Map(), cell2 = 64;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const x0 = Math.floor((Math.min(s.ax, s.ax + s.ux * s.len) - s.hw) / cell2), x1 = Math.floor((Math.max(s.ax, s.ax + s.ux * s.len) + s.hw) / cell2);
      const z0 = Math.floor((Math.min(s.az, s.az + s.uz * s.len) - s.hw) / cell2), z1 = Math.floor((Math.max(s.az, s.az + s.uz * s.len) + s.hw) / cell2);
      for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) { const k = a + ',' + b; let arr = cg.get(k); if (!arr) cg.set(k, arr = []); arr.push(s); }
    }
    const seenPair = new Set();
    for (const s of segs) {
      const arr = cg.get(Math.floor(s.ax / cell2) + ',' + Math.floor(s.az / cell2));
      if (!arr) continue;
      for (const o of arr) {
        if (o === s || o.w === s.w) continue;
        const par = Math.abs(s.ux * o.uz - s.uz * o.ux);
        if (par > 0.06) continue; // crossing roads are fine; only parallel overlaps z-fight
        // sample s along its length: distance to o's centreline
        let ov = 0, cnt = 0;
        const n = Math.max(2, Math.ceil(s.len / 12));
        for (let k = 0; k < n; k++) { const t = s.len * (k + 0.5) / n, px = s.ax + s.ux * t, pz = s.az + s.uz * t; let q = (px - o.ax) * o.ux + (pz - o.az) * o.uz; q = Math.max(0, Math.min(o.len, q)); const d = Math.hypot(px - (o.ax + o.ux * q), pz - (o.az + o.uz * q)); cnt++; if (d < Math.min(s.hw, o.hw) * 0.45) ov++; }
        if (cnt && ov / cnt > 0.35) { const key = s.w.pts[0][0] + ',' + s.w.pts[0][1] + '|' + o.w.pts[0][0] + ',' + o.w.pts[0][1]; if (!seenPair.has(key)) { seenPair.add(key); overlapPairs++; if (overlapList.length < 10) overlapList.push({ a: s.w.name, b: o.w.name, ax: Math.round(s.ax), az: Math.round(s.az), bx: Math.round(o.ax), bz: Math.round(o.az), frac: +(ov / cnt).toFixed(2), alen: s.len, blen: o.len }); } }
      }
    }
    return {
      roads: wayList.length, buildings: buildingBoxes.length, floatingBuildings, waterBuildings, overlapPairs, overlapList,
      propsTotal, waterProps, bridges: bridges.map((b) => ({ ax: b.A[0], az: b.A[1], bx: b.B[0], bz: b.B[1], len: b.len, deckY: b.deckY, wayClass: b.cls, pts: b.pts ? b.pts.map((q) => [q[0], q[1]]) : [[b.A[0], b.A[1]], [b.B[0], b.B[1]]] })),
    };
  }
  // ---- compact district built street by street (src/streetmap.js)
  let streetDistrict = null;
  try { streetDistrict = buildStreetDistrict(scene, terrainHeight, { ways: wayList, ROAD_W, WALK_W, rng, onStreet, addBox }); } catch (e) { console.warn('street district:', e); };

  return { scene, terrainHeight, surfaceHeight, addBox, addCircle, collideCircle, onStreet, buildings: buildingBoxes, update, setDaylight, get dayMode() { return dayMode; }, minimap: mm, mmInfo, env: E.env, water, terrainHeightAt: terrainHeight, bridges, mapCheck, jumps: jumps(), puddles: wet.count, streetDistrict };
}

// Bridge corridors derived from the real motorway / trunk road ways that cross water, so the bridge visuals,
// colliders and the drivable deck all share the exact road centreline.
function bridgeCorridors() {
  const cands = [];
  for (const w of sfWays()) {
    if (w.cls > 1 || !w.pts || w.pts.length < 2) continue;
    let len = 0, over = 0, segs = 0;
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i], b = w.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); len += l; segs++;
      let wet = 0; for (const t of [0.25, 0.5, 0.75]) if (landFactor(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < 0.85) wet++;
      if (wet >= 2) over++;
    }
    if (len > 500 && over >= 2) {
      const A = w.pts[0], B = w.pts[w.pts.length - 1];
      let deckY = 0, n = 0;
      for (let k = 1; k < 9; k++) { const t = k / 9; deckY += terrainHeight(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t); n++; }
      cands.push({ A, B, pts: w.pts.map((q) => [q[0], q[1]]), len, cls: w.cls, over, deckY: deckY / n + 0.1 });
    }
  }
  cands.sort((a, b) => (b.over - a.over) || (b.len - a.len));
  const out = [];
  for (const c of cands) {
    const cx = (c.A[0] + c.B[0]) / 2, cz = (c.A[1] + c.B[1]) / 2;
    if (out.some((o) => Math.hypot((o.A[0] + o.B[0]) / 2 - cx, (o.A[1] + o.B[1]) / 2 - cz) < 400)) continue;
    out.push(c);
    if (out.length >= 2) break;
  }
  return out;
}

// ---------------------------------------------------------------- landmarks
function addLandmarks({ scene, addBox, addCircle, bridges, onStreet, collideCircle }) {
  const root = new THREE.Group(); root.name = 'landmarks'; scene.add(root);
  const bGG = (bridges && bridges[0]) || null, bBB = (bridges && bridges[1]) || null;
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; root.add(m); return m; };
  const boxM = (hex, extra = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75, metalness: 0.1, envMapIntensity: 0.5, ...extra });
  const glowM = (hex, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2a44, roughness: 0.2, metalness: 0.7, envMapIntensity: 1.3, emissive: 0x23406a, emissiveIntensity: 0.6 });
  const windowG = (w, h) => new THREE.BoxGeometry(w, h, 0.2);

  // PHASE5: Transamerica Pyramid as a real faceted pyramid with wings and spire, Golden Gate Park, Treasure Island
  const LM5 = buildLandmarks5({ THREE, LL, terrainHeight, add, addBox, addCircle, boxM, glowM });
  root.add(LM5.transamerica());
  LM5.goldenGatePark();
  LM5.treasureIsland();
  // Salesforce Tower (tallest, glowing crown)
  {
    const [x, z] = LL(37.7897, -122.3967), y = terrainHeight(x, z);
    add(new THREE.CylinderGeometry(20, 30, 290, 10, 1), glassM, x, y + 145, z);
    add(new THREE.CylinderGeometry(16, 20, 14, 10), glowM(0xbfe8ff, 2.0), x, y + 292, z);
    addCircle(x, z, 28);
  }
  // Coit Tower
  {
    const [x, z] = LL(37.8024, -122.4058), y = terrainHeight(x, z);
    add(new THREE.BoxGeometry(16, 9, 16), boxM(0xb7ae9c), x, y + 4.5, z);
    add(new THREE.CylinderGeometry(6.2, 7.4, 54, 12), boxM(0xd9d2c0), x, y + 36, z);
    add(new THREE.CylinderGeometry(7.0, 7.0, 3, 12), boxM(0xe4dcc8), x, y + 64, z);
    add(new THREE.CylinderGeometry(4.2, 4.2, 4, 8), glowM(0xffe0a0, 1.8), x, y + 67, z);
    addCircle(x, z, 10);
  }
  // Ferry Building
  {
    const [x, z] = LL(37.7955, -122.3937), y = terrainHeight(x, z), yaw = 0.76;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw + Math.PI / 2; root.add(g);
    const c = document.createElement('canvas'); c.width = 64; c.height = 32; const cg = c.getContext('2d'); cg.fillStyle = '#000'; cg.fillRect(0, 0, 64, 32); for (let i = 0; i < 64; i += 8) { cg.fillStyle = '#ffd9a0'; cg.fillRect(i + 3, 8, 3, 16); }
    const wt = new THREE.CanvasTexture(c); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(22, 1);
    const body = new THREE.Mesh(new THREE.BoxGeometry(180, 16, 26), new THREE.MeshStandardMaterial({ color: 0xb3a894, roughness: 0.8, emissiveMap: wt, emissive: 0xffffff, emissiveIntensity: 1.1 })); body.position.y = 8; g.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(184, 2.4, 30), boxM(0x51565c)); roof.position.y = 17; g.add(roof);
    const twr = new THREE.Mesh(new THREE.BoxGeometry(14, 52, 14), boxM(0xcfc6b0)); twr.position.set(0, 42, 0); g.add(twr);
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.6, 16), glowM(0xfff0c8, 1.9)); clock.rotation.x = Math.PI / 2; clock.position.set(0, 52, 7.2); g.add(clock); const cl2 = clock.clone(); cl2.position.z = -7.2; cl2.rotation.x = Math.PI / 2; g.add(cl2);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(9.5, 12, 4), boxM(0x6f7468)); cap.position.set(0, 74, 0); cap.rotation.y = Math.PI / 4; g.add(cap);
    // collider hugs the long hall so The Embarcadero in front of it stays drivable
    { const ry = yaw + Math.PI / 2, ux = Math.cos(ry), uz = -Math.sin(ry); for (const t of [-78, -39, 0, 39, 78]) addCircle(x + ux * t, z + uz * t, 15); }
  }
  // Chinatown Dragon Gate (Grant Ave at Bush St)
  {
    const [x, z] = LL(37.7909, -122.4054), y = terrainHeight(x, z), yaw = 0.06;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; root.add(g);
    const green = boxM(0x1c4a3a), red = boxM(0x9e1b1b), stone = boxM(0x8a8478), gold = glowM(0xffc24a, 0.95), lantern = glowM(0xff4a2a, 1.8);
    for (const sx of [-8.6, 8.6]) { for (const sz of [-2.2, 2.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 11, 8), green); p.position.set(sx, 5.5, sz); g.add(p); } const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 6.4), stone); b.position.set(sx, 0.7, 0); g.add(b); }
    for (const sx of [-3.4, 3.4]) for (const sz of [-1.9, 1.9]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 8, 8), green); p.position.set(sx, 4, sz); g.add(p); }
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(19.5, 1.2, 6.2), red); beam1.position.set(0, 8.4, 0); g.add(beam1);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(17.5, 1.0, 5.6), green); beam2.position.set(0, 11.4, 0); g.add(beam2);
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(22, 0.7, 8.6), green); roof1.position.set(0, 13.4, 0); g.add(roof1);
    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(9, 2.0, 5.8), red); roof2.position.set(0, 15.2, 0); g.add(roof2);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 0.4), gold); sign.position.set(0, 9.9, 3.1); g.add(sign);
    for (const sx of [-6, 6]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), lantern); l.position.set(sx, 6.8, 2.2); g.add(l); }
    addCircle(x - 8.6 * Math.cos(yaw), z + 8.6 * Math.sin(yaw), 2.2); addCircle(x + 8.6 * Math.cos(yaw), z - 8.6 * Math.sin(yaw), 2.2);
  }
  // Painted Ladies (Alamo Square, Steiner St)
  {
    const [x, z] = LL(37.7762, -122.4326), y0 = terrainHeight(x, z);
    const cols = [0xcfe0ff, 0xffd6c9, 0xf7e6a8, 0xc9ead6, 0xe6d2ff, 0xffe0b8];
    for (let i = 0; i < 6; i++) {
      const px = x - 1.5 + i * 7.2, pz = z + 20, h = 11 + (i % 2), y = terrainHeight(px, pz);
      add(new THREE.BoxGeometry(6.6, h, 14), boxM(cols[i], { roughness: 0.85 }), px, y + h / 2, pz);
      const gable = add(new THREE.ConeGeometry(5.0, 4.2, 4), boxM(0x4a4f5a), px, y + h + 2.1, pz); gable.rotation.y = Math.PI / 4;
      add(new THREE.BoxGeometry(3.2, 5.4, 1.4), boxM(cols[i], { roughness: 0.85 }), px, y + 4.2, pz - 7.4);
      for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) add(new THREE.BoxGeometry(1.3, 1.9, 0.15), glowM((i + k + j) % 3 ? 0xffd38a : 0x9fd0ff, 1.4), px - 2.2 + k * 4.4, y + 4 + j * 4, pz - 7.12);
      addBox(px, pz, 3.4, 7.2);
    }
  }
  // City Hall
  {
    const [x, z] = LL(37.7793, -122.4193), y = terrainHeight(x, z);
    add(new THREE.BoxGeometry(86, 26, 62), boxM(0xb8b0a0), x, y + 13, z);
    add(new THREE.CylinderGeometry(17, 19, 14, 12), boxM(0xcfc6b4), x, y + 33, z);
    add(new THREE.SphereGeometry(17, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), boxM(0x9aa0a2, { metalness: 0.4, roughness: 0.4 }), x, y + 40, z);
    add(new THREE.CylinderGeometry(0.8, 0.8, 9, 6), glowM(0xffd68a, 1.6), x, y + 60, z);
    addCircle(x, z, 42);
  }
  // Palace of Fine Arts
  {
    const [x, z] = LL(37.8029, -122.4483), y = terrainHeight(x, z);
    add(new THREE.CylinderGeometry(15, 17, 18, 16), boxM(0xb9ae96), x, y + 9, z);
    add(new THREE.SphereGeometry(15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), boxM(0x8d8f86), x, y + 18, z);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3; add(new THREE.CylinderGeometry(1.1, 1.2, 14, 8), boxM(0xa9a08a), x + Math.cos(a) * 30, y + 7, z + Math.sin(a) * 30); }
    addCircle(x, z, 22);
  }
  // Follows a road polyline: frame at fraction t (arc length) gives point, tangent (ux,uz) and left normal (nx,nz).
  const roadFrame = (pts) => {
    const cum = [0];
    for (let i = 0; i < pts.length - 1; i++) cum.push(cum[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
    const total = cum[cum.length - 1] || 1;
    const at = (t) => {
      const d = Math.max(0, Math.min(1, t)) * total;
      let i = 0; while (i < pts.length - 2 && cum[i + 1] < d) i++;
      const segL = cum[i + 1] - cum[i] || 1, u = Math.max(0, Math.min(1, (d - cum[i]) / segL));
      const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
      const ux = (bx - ax) / segL, uz = (bz - az) / segL;
      return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, ux, uz, nx: -uz, nz: ux };
    };
    return { total, at, pt: (t, off, y) => { const f = at(t); return [f.x + f.nx * off, y, f.z + f.nz * off]; } };
  };
  // Golden Gate Bridge (aligned to the real drivable road corridor when the road data provides one)
  {
    const path = bGG && bGG.pts && bGG.pts.length > 1 ? bGG.pts : [GG_A, GG_B];
    const L = bGG ? bGG.len : Math.hypot(GG_B[0] - GG_A[0], GG_B[1] - GG_A[1]);
    const F = roadFrame(path), pt = F.pt;
    const orange = boxM(0xb33a22, { roughness: 0.55, metalness: 0.25 });
    const deckY = bGG ? bGG.deckY : 8.2, towerH = 62;
    for (const tt of [0.34, 0.68]) {
      const fr = F.at(tt);
      for (const off of [-11.5, 11.5]) {
        const p = pt(tt, off, 0); add(new THREE.BoxGeometry(5.6, towerH + 14, 5.6), orange, p[0], p[1] + (towerH + 14) / 2, p[2], Math.atan2(fr.ux, fr.uz));
        addBox(p[0], p[2], 3.5, 3.5);
      }
      for (const hh of [22, 40, 56, 68]) { const p = pt(tt, 0, 0); add(new THREE.BoxGeometry(5.2, 3.2, 24), orange, p[0], hh, p[2], Math.atan2(fr.ux, fr.uz) + Math.PI / 2); }
      const top = pt(tt, 0, towerH + 12); add(new THREE.SphereGeometry(1.0, 8, 6), glowM(0xff3020, 2.2), top[0], top[1], top[2]);
    }
    const cableY = (t) => {
      if (t < 0.34) return deckY + 3 + (towerH + 10 - deckY - 3) * Math.pow(t / 0.34, 1.5);
      if (t > 0.68) return deckY + 3 + (towerH + 10 - deckY - 3) * Math.pow((1 - t) / 0.32, 1.5);
      const u = (t - 0.34) / 0.34; return towerH + 10 - 38 * Math.sin(Math.PI * u);
    };
    for (const off of [-11.5, 11.5]) {
      const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new THREE.Vector3(...pt(t, off, cableY(t)))); }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.6, 5, false), orange, 0, 0, 0);
      for (let i = 1; i < 20; i++) {
        const t = i / 20, y = cableY(t);
        const p = pt(t, off, (y + deckY) / 2); add(new THREE.BoxGeometry(0.28, y - deckY, 0.28), orange, p[0], p[1], p[2]);
      }
    }
    for (let i = 1; i < 26; i++) { const t = i / 26; for (const off of [-10.5, 10.5]) { const p = pt(t, off, deckY + 5.5); add(new THREE.BoxGeometry(1.3, 0.5, 1.3), glowM(0xffd9a0, 2.4), p[0], p[1], p[2]); } }
  }
  // Bay Bridge (double span + LED sculpture, aligned to the real drivable road corridor)
  {
    const path = bBB && bBB.pts && bBB.pts.length > 1 ? bBB.pts : [BB_A, BB_B];
    const L = bBB ? bBB.len : Math.hypot(BB_B[0] - BB_A[0], BB_B[1] - BB_A[1]);
    const F = roadFrame(path), pt = F.pt;
    const steel = boxM(0x8d949c, { roughness: 0.5, metalness: 0.5 });
    const deckY = bBB ? bBB.deckY : 10.2, towerH = 58;
    for (const tt of [0.28, 0.62]) {
      const fr = F.at(tt);
      for (const off of [-12, 12]) { const p = pt(tt, off, 0); add(new THREE.BoxGeometry(5.4, towerH + 14, 5.4), steel, p[0], p[1] + (towerH + 14) / 2, p[2], Math.atan2(fr.ux, fr.uz)); addBox(p[0], p[2], 3.4, 3.4); }
      for (const hh of [24, 42, 58, 66]) { const p = pt(tt, 0, 0); add(new THREE.BoxGeometry(4.8, 3.0, 25), steel, p[0], hh, p[2], Math.atan2(fr.ux, fr.uz) + Math.PI / 2); }
    }
    const cat = (t) => {
      if (t < 0.28) return deckY + 3 + (towerH + 8 - 3 - deckY) * Math.pow(t / 0.28, 1.5);
      if (t > 0.62) return deckY + 3 + (towerH + 8 - 3 - deckY) * Math.pow((1 - t) / 0.38, 1.5);
      const u = (t - 0.28) / 0.34; return towerH + 8 - 40 * Math.sin(Math.PI * u);
    };
    for (const off of [-12, 12]) {
      const pts = []; for (let i = 0; i <= 44; i++) { const t = i / 44; pts.push(new THREE.Vector3(...pt(t, off, cat(t)))); }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 52, 0.55, 5, false), steel, 0, 0, 0);
    }
    const cols = [0xbfe8ff, 0xffe6a0, 0x9fd0ff, 0xffffff];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, y = cat(t) || deckY;
      const p = pt(t, 0, y - 0.3);
      add(new THREE.BoxGeometry(2.2, 0.45, 2.2), glowM(cols[i % cols.length], 1.7), p[0], y, p[2]);
      if (i % 3 === 0) { const q = pt(t, 0, deckY + 5.5); add(new THREE.BoxGeometry(1.2, 0.45, 1.2), glowM(0xfff0c8, 2.4), q[0], q[1], q[2]); }
    }
  }
  // Chase Center (Mission Bay arena)
  {
    const [x, z] = LL(37.7680, -122.3875), y = terrainHeight(x, z);
    add(new THREE.CylinderGeometry(46, 50, 30, 24), boxM(0x8f98a4, { metalness: 0.4, roughness: 0.4 }), x, y + 15, z);
    add(new THREE.CylinderGeometry(48, 48, 3, 24), glowM(0x2f8bff, 1.6), x, y + 31, z);
    add(new THREE.CylinderGeometry(30, 30, 2, 24), glowM(0xffd68a, 1.4), x, y + 33, z);
    addCircle(x, z, 50);
  }
  // Oracle Park (brick ballpark with light towers)
  {
    const [x, z] = LL(37.7786, -122.3893), y = terrainHeight(x, z);
    add(new THREE.BoxGeometry(120, 20, 96), boxM(0x8a4a3a), x, y + 10, z);
    add(new THREE.BoxGeometry(96, 6, 72), boxM(0x2f5a3a), x, y + 23, z);
    for (const [dx, dz] of [[-52, -44], [52, -44], [-52, 44], [52, 44]]) { add(new THREE.CylinderGeometry(1.2, 1.6, 34, 8), boxM(0x3a3f46), x + dx, y + 34, z + dz); add(new THREE.BoxGeometry(12, 4, 2), glowM(0xfff2c8, 2.2), x + dx, y + 52, z + dz); }
    addCircle(x, z, 62);
  }
  // Sutro Tower (red and white TV mast on Mount Sutro)
  {
    const [x, z] = LL(37.7552, -122.4528), y = terrainHeight(x, z);
    const red = boxM(0xc23a2a), white = boxM(0xe8e8e4);
    for (const [dx, dz] of [[-7, -5], [7, -5], [0, 8]]) {
      add(new THREE.CylinderGeometry(1.1, 1.9, 96, 8), white, x + dx, y + 48, z + dz);
      add(new THREE.CylinderGeometry(1.2, 1.2, 16, 8), red, x + dx, y + 78, z + dz);
      add(new THREE.CylinderGeometry(1.0, 1.0, 14, 8), red, x + dx, y + 30, z + dz);
    }
    add(new THREE.CylinderGeometry(0.5, 0.9, 44, 6), white, x, y + 116, z);
    add(new THREE.SphereGeometry(1.1, 8, 6), glowM(0xff3020, 2.4), x, y + 139, z);
    addCircle(x, z, 12);
  }
  // Dolores Park (lawn, palms and the city view)
  {
    const [x, z] = LL(37.7596, -122.4269), y = terrainHeight(x, z);
    const lawn = add(new THREE.CircleGeometry(78, 28), boxM(0x2f6a3a, { roughness: 0.95 }), x, y + 0.35, z); lawn.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 14; i++) { const a = i * 0.9, r = 20 + (i % 4) * 14, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, py = terrainHeight(px, pz); add(new THREE.CylinderGeometry(0.35, 0.5, 9, 6), boxM(0x5a4632), px, py + 4.5, pz); for (let k = 0; k < 5; k++) { const fr = add(new THREE.ConeGeometry(0.5, 4.2, 5), boxM(0x2f7a44), px, py + 9.6, pz); fr.rotation.z = Math.PI / 2; fr.rotation.y = k * 1.2566; fr.position.x += Math.cos(k * 1.2566) * 1.6; fr.position.z += Math.sin(k * 1.2566) * 1.6; } }
  }
  // Ghirardelli Square (red brick chocolate factory block with sign)
  {
    const [x, z] = LL(37.8059, -122.4229), y = terrainHeight(x, z);
    add(new THREE.BoxGeometry(74, 20, 46), boxM(0x8e3f30), x, y + 10, z);
    add(new THREE.BoxGeometry(78, 2.4, 50), boxM(0x3a3f46), x, y + 21, z);
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#1a0f0a'; g.fillRect(0, 0, 512, 96); g.font = '900 54px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd68a'; g.fillText('GHIRARDELLI', 256, 52, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sign = add(new THREE.PlaneGeometry(40, 7.5), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), x, y + 27, z + 24); sign.rotation.y = 0;
    addBox(x, z, 38, 24);
  }
  // Lombard Street: the crooked block (red brick switchbacks between hedges)
  {
    const [x, z] = LL(37.8021, -122.4187), y = terrainHeight(x, z);
    for (let i = 0; i < 8; i++) {
      const t = i / 7, px = x - 26 + t * 52, pz = z + Math.sin(t * Math.PI * 3) * 7, py = terrainHeight(px, pz);
      add(new THREE.BoxGeometry(9, 0.25, 5.2), boxM(0x9c3a2c, { roughness: 0.9 }), px, py + 0.35, pz, 0.5);
      add(new THREE.BoxGeometry(1.6, 1.5, 6.4), boxM(0x2f6a3a), px, py + 1.0, pz + 3.6, 0.5);
      add(new THREE.BoxGeometry(1.6, 1.5, 6.4), boxM(0x2f6a3a), px, py + 1.0, pz - 3.6, 0.5);
    }
  }
  // Treasure Island (Bay Bridge east span landing)
  {
    const [x, z] = LL(37.8235, -122.3705), y = terrainHeight(x, z);
    for (let i = 0; i < 10; i++) { const a = i * 0.63, r = 40 + (i % 3) * 34, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; add(new THREE.BoxGeometry(18, 8 + (i % 3) * 4, 14), boxM([0xc9c2b4, 0xb8a89c, 0x9aa0a8][i % 3]), px, terrainHeight(px, pz) + 6, pz); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#0b2a3a'; g.fillRect(0, 0, 512, 96); g.font = '900 50px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#9ff6ff'; g.fillText('TREASURE ISLAND', 256, 52, 490);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(44, 8.2), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }), x, y + 16, z);
  }
  // Ocean Beach sand strip along the Great Highway
  {
    const sand = add(new THREE.PlaneGeometry(760, 9200), boxM(0xcbb48a, { roughness: 0.96 }), -8330, 0.15, 1500); sand.rotation.x = -Math.PI / 2;
    const foam = add(new THREE.PlaneGeometry(70, 9200), boxM(0xdfe9ee, { roughness: 0.6 }), -8720, 0.05, 1500); foam.rotation.x = -Math.PI / 2;
  }
  // real SF shop signs at their real spots
  {
    const SIGNS = [
      ['CITY LIGHTS BOOKS', 37.7977, -122.4066, 0x1a1a1a, '#ffe066'], ['SWAN OYSTER DEPOT', 37.7836, -122.4092, 0x0f2a1a, '#e8f4ff'], ['TARTINE BAKERY', 37.7614, -122.4241, 0x2a1a0f, '#ffd68a'],
      ["MITCHELL'S ICE CREAM", 37.7513, -122.4335, 0x1a0f2a, '#ffb6d0'], ['BI-RITE CREAMERY', 37.7617, -122.4256, 0x0f2a3a, '#9ff6ff'], ['TADICH GRILL', 37.7905, -122.4016, 0x1a1208, '#ffcf7a'],
      ["TOMMY'S JOYNT", 37.7824, -122.4132, 0x2a0f0f, '#ffe066'], ['HOUSE OF PRIME RIB', 37.7937, -122.4224, 0x1a0f0f, '#ffd68a'], ["MAMA'S ON WASHINGTON SQUARE", 37.8006, -122.4106, 0x0f1a2a, '#ffe6b0'],
      ['GOLDEN GATE BAKERY', 37.7944, -122.4064, 0x3a0f0f, '#ffd23c'], ["BOB'S DONUTS", 37.7906, -122.4135, 0x2a1a2a, '#ff9de0'], ['BUENA VISTA CAFE', 37.8060, -122.4206, 0x0f2a1a, '#ffe066'],
      ['FERRY BUILDING MARKETPLACE', 37.7955, -122.3937, 0x0f1a2a, '#ffe6b0'], ['PIER 39', 37.8087, -122.4098, 0x0f2a3a, '#9ff6ff'], ["FISHERMAN'S WHARF", 37.8080, -122.4177, 0x2a0f0f, '#ffd68a'],
      ["ORIGINAL JOE'S", 37.7849, -122.4053, 0x1a0f0f, '#ffcf7a'], ['THE BUENA VISTA', 37.8060, -122.4206, 0x0f2a1a, '#ffe066'], ['PALACE OF FINE ARTS', 37.8029, -122.4483, 0x1a1a2a, '#ffe6b0'],
    ];
    for (const [txt, lat, lon, bg, fg] of SIGNS) {
      const [x, z] = LL(lat, lon), y = terrainHeight(x, z);
      const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
      g.fillStyle = '#' + bg.toString(16).padStart(6, '0'); g.fillRect(0, 0, 512, 96);
      g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(6, 6, 500, 84);
      g.font = '900 44px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; g.fillText(txt, 256, 52, 470);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const m = add(new THREE.PlaneGeometry(13, 2.4), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }), x, y + 6.5, z);
      m.rotation.y = Math.atan2(-x, -z) * 0.15;
    }
  }
  // cable car vehicle running on the Powell Street line
  const cable = new THREE.Group();
  {
    const maroon = boxM(0x7a1f24, { roughness: 0.5, metalness: 0.3 }), cream = boxM(0xe6dcc0, { roughness: 0.6 }), wood = boxM(0x5a3a22, { roughness: 0.7 }), gold = glowM(0xffd68a, 1.6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.3, 8.6), maroon); body.position.y = 1.75; cable.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.5, 8.66), cream); band.position.y = 2.35; cable.add(band);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 9.0), wood); roof.position.y = 3.02; cable.add(roof);
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 1.1), gold); w.position.set(sx * 1.27, 2.05, -3.2 + i * 1.6); cable.add(w); }
    for (const sz of [-4.3, 4.3]) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glowM(0xfff0c0, 2.4)); lamp.position.set(0, 2.5, sz); cable.add(lamp); }
    for (const sx of [-1.05, 1.05]) for (const sz of [-2.8, 2.8]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 12), boxM(0x1c1f26, { metalness: 0.7 })); wh.rotation.z = Math.PI / 2; wh.position.set(sx, 0.42, sz); cable.add(wh); }
    scene.add(cable);
  }
  const CABLE_PATH = [[37.7848, -122.4079], [37.7896, -122.4106], [37.7946, -122.4138], [37.8003, -122.4197], [37.8052, -122.4180], [37.8078, -122.4165]].map(([la, lo]) => LL(la, lo));
  let cableT = 0;
  function updateCable(dt) {
    cableT = (cableT + dt * 0.012) % 2;
    const fwd = cableT < 1, u = fwd ? cableT : 2 - cableT;
    const seg = Math.min(CABLE_PATH.length - 2, Math.floor(u * (CABLE_PATH.length - 1)));
    const lt = u * (CABLE_PATH.length - 1) - seg, a = CABLE_PATH[seg], b = CABLE_PATH[seg + 1];
    const x = a[0] + (b[0] - a[0]) * lt, z = a[1] + (b[1] - a[1]) * lt;
    cable.position.set(x, terrainHeight(x, z) + 0.05, z);
    cable.rotation.y = Math.atan2((b[0] - a[0]) * (fwd ? 1 : -1), (b[1] - a[1]) * (fwd ? 1 : -1));
  }
  updateCable(0);

  // ---- 14 real slatted park benches, only at landmarks where they belong
  {
    const benchSpots = [];
    const faceTo = (bx, bz, tx, tz) => Math.atan2(tx - bx, tz - bz);
    // Palace of Fine Arts plaza (3): on the plaza ring around the rotunda, facing it
    { const [x, z] = LL(37.8029, -122.4483);
      for (const deg of [60, 180, 300]) { const a = deg * Math.PI / 180, bx = x + Math.cos(a) * 42, bz = z + Math.sin(a) * 42; benchSpots.push({ at: 'Palace of Fine Arts plaza', x: bx, z: bz, yaw: faceTo(bx, bz, x, z) }); } }
    // Marina Green waterfront (2): along the green, facing the bay (north)
    { const [ax, az] = LL(37.8064, -122.4388), [bx, bz] = LL(37.80625, -122.4352);
      benchSpots.push({ at: 'Marina Green waterfront', x: ax, z: az, yaw: Math.PI }, { at: 'Marina Green waterfront', x: bx, z: bz, yaw: Math.PI }); }
    // Alamo Square park (2): on the park lawn facing the Painted Ladies
    { const [tx, tz] = LL(37.7762, -122.4326); const [ax, az] = LL(37.77605, -122.4350), [bx, bz] = LL(37.77655, -122.4344);
      benchSpots.push({ at: 'Alamo Square park', x: ax, z: az, yaw: faceTo(ax, az, tx, tz) }, { at: 'Alamo Square park', x: bx, z: bz, yaw: faceTo(bx, bz, tx, tz) }); }
    // Ferry Building waterfront (1): bay-side promenade, facing the water
    { const [fx, fz] = LL(37.7955, -122.3937), ry = 0.76 + Math.PI / 2, ux = Math.cos(ry), uz = -Math.sin(ry), nx = -uz, nz = ux;
      const bx = fx + ux * 69 + nx * 19, bz = fz + uz * 69 + nz * 19; benchSpots.push({ at: 'Ferry Building waterfront', x: bx, z: bz, yaw: Math.atan2(nx, nz) }); }
    // Coit Tower viewpoint (2): on the hill around the tower, facing the bay view (north)
    { const [x, z] = LL(37.8024, -122.4058);
      for (const [deg, yaw] of [[90, Math.PI], [30, Math.PI - 0.5236]]) { const a = deg * Math.PI / 180; benchSpots.push({ at: 'Coit Tower viewpoint', x: x + Math.cos(a) * 30, z: z + Math.sin(a) * 30, yaw }); } }
    // City Hall plaza (2): east plaza facing City Hall
    { const [x, z] = LL(37.7793, -122.4193);
      for (const deg of [30, 330]) { const a = deg * Math.PI / 180, bx = x + Math.cos(a) * 54, bz = z + Math.sin(a) * 54; benchSpots.push({ at: 'City Hall plaza', x: bx, z: bz, yaw: faceTo(bx, bz, x, z) }); } }
    // Dolores Park lawn (2): on the flat lawn surface (terrainHeight(centre) + 0.35), facing the lawn centre.
    // The lawn is a flat circle on a hillside, so these two spots are on the lower side where the lawn plane is above the terrain.
    { const [x, z] = LL(37.7596, -122.4269), lawnY = terrainHeight(x, z) + 0.35;
      for (const deg of [30, 255]) { const a = deg * Math.PI / 180, bx = x + Math.cos(a) * 46, bz = z + Math.sin(a) * 46; benchSpots.push({ at: 'Dolores Park lawn', x: bx, z: bz, y: lawnY, yaw: faceTo(bx, bz, x, z) }); } }

    // Every bench must sit on land at ground height, clear of buildings and road. Omit any that does not.
    const placed = [], skipped = [];
    for (const s of benchSpots) {
      let why = null;
      const gy = s.y !== undefined ? s.y : terrainHeight(s.x, s.z);
      if (landFactor(s.x, s.z) < 0.55) why = 'not on land';
      else if (gy < 0.8) why = 'below ground/water level';
      else {
        for (let i = 0; i < 8 && !why; i++) {
          const a = i * Math.PI / 4, px = s.x + Math.cos(a) * 0.9, pz = s.z + Math.sin(a) * 0.9;
          if (onStreet(px, pz, 0.9)) why = 'on road';
          else if (collideCircle(px, pz, 0.35).hit) why = 'hits building/collider';
          else if (terrainHeight(px, pz) < 0.7) why = 'edge off ground';
        }
        if (!why && collideCircle(s.x, s.z, 0.9).hit) why = 'hits building/collider';
      }
      if (why) { skipped.push({ at: s.at, x: +s.x.toFixed(1), z: +s.z.toFixed(1), why }); continue; }
      placed.push({ ...s, y: gy });
    }
    // Load the real slatted bench GLB (Grab3D Urban Street Kit, CC0), embedded as base64 for file:// play.
    // No boxy fallback: if the model is missing or fails to parse, the benches are omitted.
    const b64 = (typeof window !== 'undefined' && window.SFU_DISTRICT_MODELS && window.SFU_DISTRICT_MODELS['park-bench']) || null;
    const report = { placed: placed.map((p) => ({ at: p.at, x: +p.x.toFixed(1), z: +p.z.toFixed(1), y: +p.y.toFixed(2), yaw: +p.yaw.toFixed(2) })), skipped, loaded: false };
    if (typeof window !== 'undefined') window.__sfuParkBenches = report;
    if (!b64) { console.error('[park benches] model data public/models/district/park-bench.js is missing — no benches placed'); }
    else {
      try {
        const bin = atob(b64), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        new GLTFLoader().parseAsync(u8.buffer, '').then((gltf) => {
          const proto = gltf.scene;
          proto.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material.envMapIntensity = 0.8; o.material.needsUpdate = true; } } });
          for (const s of placed) {
            const b = proto.clone(true);
            b.position.set(s.x, s.y, s.z); b.rotation.y = s.yaw; b.name = 'park-bench';
            root.add(b);
            addCircle(s.x, s.z, 0.55);
          }
          report.loaded = true;
        }).catch((e) => console.error('[park benches] failed to load park-bench.glb:', e));
      } catch (e) { console.error('[park benches] failed to decode park-bench.glb:', e); }
    }
  }

  return { update(dt) { updateCable(dt || 0.016); } };
}
