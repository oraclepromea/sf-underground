// SF Underground - real San Francisco elevation lookup (DEM grid packed in sfdem-data.js).
// demAt(x, z) returns real ground height in metres (bilinear), taken from AWS Terrain Tiles (SRTM / 3DEP).
import { DEM_B64, DEM_META } from './sfdem-data.js';

let H = null;
function heights() {
  if (H) return H;
  const bin = atob(DEM_B64.replace(/\s+/g, ''));
  const n = bin.length; H = new Uint8Array(n);
  for (let i = 0; i < n; i++) H[i] = bin.charCodeAt(i);
  return H;
}

// Ground height at game coordinates (metres east / south from the SF origin). Values outside the DEM grid
// clamp to the nearest edge cell (the bay / flat bay-side land toward Oakland and Berkeley).
export function demAt(x, z) {
  const h = heights(), M = DEM_META, nx = M.nx, nz = M.nz;
  let fx = (x - M.x0) / M.cell, fz = (z - M.z0) / M.cell;
  if (!(fx >= 0)) fx = 0; else if (fx > nx - 1) fx = nx - 1;
  if (!(fz >= 0)) fz = 0; else if (fz > nz - 1) fz = nz - 1;
  const ix = Math.floor(Math.min(fx, nx - 1.0001)), iz = Math.floor(Math.min(fz, nz - 1.0001));
  const u = fx - ix, v = fz - iz, k = ix + iz * nx;
  const a = h[k], b = h[k + 1], c = h[k + nx], d = h[k + nx + 1];
  const top = a + (b - a) * u, bot = c + (d - c) * u;
  return (top + (bot - top) * v) * M.step - M.off;
}

// Ground slope (rise per metre east / south) from the DEM, used by the airborne launch test.
export function demSlope(x, z) {
  const e = 6;
  return { x: (demAt(x + e, z) - demAt(x - e, z)) / (2 * e), z: (demAt(x, z + e) - demAt(x, z - e)) / (2 * e) };
}
