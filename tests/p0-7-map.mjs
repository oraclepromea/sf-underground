// P0-7: map sanity: no overlapping parallel roads, both bridges aligned to and drivable on the road,
// no floating buildings or buildings/props in the water.
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open();
const r = await p.evaluate(() => {
  const S = window.__sfu, W = S.world, mc = S.mapCheck();
  const bridgeChecks = (mc.bridges || []).map((b, i) => {
    const pts = b.pts || [[b.ax, b.az], [b.bx, b.bz]];
    // walk the real bridge polyline: every deck point must be on a street, above the terrain/water, and not blocked
    let onStreet = 0, above = 0, blocked = 0, n = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const A = pts[k], B = pts[k + 1];
      for (let u = 0.15; u <= 0.85; u += 0.2) {
        const x = A[0] + (B[0] - A[0]) * u, z = A[1] + (B[1] - A[1]) * u; n++;
        if (W.onStreet(x, z, 2.0)) onStreet++;
        if (S.surfaceHeight(x, z) > S.terrainHeight(x, z) + 0.05) above++;
        if (W.collideCircle(x, z, 1.2).hit) blocked++;
      }
    }
    return { i, name: b.name, ax: Math.round(b.ax), az: Math.round(b.az), bx: Math.round(b.bx), bz: Math.round(b.bz), len: Math.round(b.len), onStreet, above, blocked, n, cls: b.wayClass };
  });
  return { mc, bridgeChecks };
});
await close();
const bridges = r.bridgeChecks;
const bridgesOk = bridges.length >= 2 && bridges.every((b) => b.onStreet >= b.n - 1 && b.above === b.n && b.blocked === 0 && b.cls <= 1);
const ok = r.mc.overlapPairs === 0 && r.mc.waterBuildings === 0 && r.mc.floatingBuildings === 0 && r.mc.waterProps === 0 && bridgesOk;
report('P0-7', [
  { ok: r.mc.overlapPairs === 0, msg: 'no overlapping parallel roads', info: { overlapPairs: r.mc.overlapPairs, roads: r.mc.roads } },
  { ok: r.mc.waterBuildings === 0 && r.mc.floatingBuildings === 0, msg: 'no floating or in-water buildings', info: { buildings: r.mc.buildings, floating: r.mc.floatingBuildings, water: r.mc.waterBuildings } },
  { ok: r.mc.waterProps === 0, msg: 'no props in the water', info: { props: r.mc.propsTotal, waterProps: r.mc.waterProps } },
  { ok: bridgesOk, msg: 'both bridges follow the motorway road and are drivable', info: bridges },
], errs);
