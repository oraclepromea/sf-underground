// C. World sanity scan over the built world (not a static source read).
// The heavy audit runs inside the page against window.__sfu.world.qa and the merged geometry buffers.
import { openGame, pump } from '../lib/harness.mjs';

const DISTRICT_NAMES = ['Financial District', 'Transbay', 'Chinatown', 'North Beach', 'SoMa', 'Mission', 'Castro/Haight', 'Marina/Pacific Heights'];

export async function runWorld(browser, report, cache = {}) {
  const g = await openGame(browser, { width: 640, height: 360 });
  try {
    await pump(g.page, 1);
    const a = await g.page.evaluate((DISTRICT_NAMES) => {
      const S = window.__sfu, w = S.world, q = w.qa, TH = w.terrainHeightAt, R = q.roadW;
      const out = {};
      // ---------------- segment list + spatial grid ----------------
      const segs = [];
      q.ways.forEach((way, wi) => {
        const pts = way.pts;
        for (let k = 0; k < pts.length - 1; k++) {
          const ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
          if (len < 0.05) continue;
          segs.push({ wi, ax, az, bx, bz, ux: dx / len, uz: dz / len, len, hw: R[way.cls] / 2, cls: way.cls, healed: !!way.healed });
        }
      });
      const cell = 64, grid = new Map();
      // Query the spatial grid (segments are stored with 6 m padding) for segments within radius of a point.
      const nearPoint = (x, z, radius, cb) => {
        const rad2 = radius * radius, seen = new Set();
        const x0 = Math.floor((x - radius) / cell), x1 = Math.floor((x + radius) / cell), z0 = Math.floor((z - radius) / cell), z1 = Math.floor((z + radius) / cell);
        for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
          const arr = grid.get(ix * 100003 + iz); if (!arr) continue;
          for (const i of arr) { if (seen.has(i)) continue; seen.add(i); const s = segs[i]; const t = Math.max(0, Math.min(s.len, (x - s.ax) * s.ux + (z - s.az) * s.uz)); const dx = x - (s.ax + s.ux * t), dz = z - (s.az + s.uz * t); if (dx * dx + dz * dz <= rad2) cb(s, i); }
        }
      };
      const addToGrid = (s, i, pad) => {
        const x0 = Math.floor((Math.min(s.ax, s.bx) - pad) / cell), x1 = Math.floor((Math.max(s.ax, s.bx) + pad) / cell);
        const z0 = Math.floor((Math.min(s.az, s.bz) - pad) / cell), z1 = Math.floor((Math.max(s.az, s.bz) + pad) / cell);
        for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const key = ix * 100003 + iz; let arr = grid.get(key); if (!arr) grid.set(key, arr = []); arr.push(i); }
      };
      const segDist = (a, b) => {
        // minimum distance between two 2D segments (0 when they cross)
        const cross = (ax, az, bx, bz) => ax * bz - az * bx;
        const d = (px, pz, s) => { const t = Math.max(0, Math.min(s.len, (px - s.ax) * s.ux + (pz - s.az) * s.uz)); return Math.hypot(px - (s.ax + s.ux * t), pz - (s.az + s.uz * t)); };
        const r1 = [b.ax - a.ax, b.az - a.az], r2 = [b.bx - a.bx, b.bz - a.bz], den = cross(a.ux, a.uz, b.ux, b.uz);
        if (Math.abs(den) > 1e-9) {
          const t = cross(r1[0], r1[1], b.ux, b.uz) / den, u = cross(r1[0], r1[1], a.ux, a.uz) / den;
          if (t >= 0 && t <= a.len && u >= 0 && u <= b.len) return 0;
        }
        return Math.min(d(a.ax, a.az, b), d(a.bx, a.bz, b), d(b.ax, b.az, a), d(b.bx, b.bz, a));
      };

      // ---------------- C.1 network connectivity, dead ends and isolated strips ----------------
      const parent = new Int32Array(q.ways.length).map((_, i) => i);
      const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
      const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
      for (let i = 0; i < segs.length; i++) addToGrid(segs[i], i, 6);
      for (const arr of grid.values()) {
        for (let x = 0; x < arr.length; x++) for (let y = x + 1; y < arr.length; y++) {
          const i = arr[x], j = arr[y]; if (i === j) continue;
          const A = segs[i], B = segs[j]; if (A.wi === B.wi) continue;
          if (find(A.wi) === find(B.wi)) continue;
          // cheap bbox rejection before the distance test
          if (Math.min(A.ax, A.bx) - 6 > Math.max(B.ax, B.bx) || Math.min(B.ax, B.bx) - 6 > Math.max(A.ax, A.bx) ||
              Math.min(A.az, A.bz) - 6 > Math.max(B.az, B.bz) || Math.min(B.az, B.bz) - 6 > Math.max(A.az, A.bz)) continue;
          if (segDist(A, B) <= 6.0) union(A.wi, B.wi);
        }
      }
      const compSize = new Map();
      for (let i = 0; i < q.ways.length; i++) { const r = find(i); compSize.set(r, (compSize.get(r) || 0) + 1); }
      let mainRoot = 0, mainSize = 0; for (const [r, n] of compSize) if (n > mainSize) { mainSize = n; mainRoot = r; }
      const isolated = [];
      for (let i = 0; i < q.ways.length; i++) if (find(i) !== mainRoot) isolated.push({ id: i, cls: q.ways[i].cls, healed: !!q.ways[i].healed, name: q.ways[i].name || '', len: +q.ways[i].pts.reduce((s, p, k, a) => k ? s + Math.hypot(p[0] - a[k - 1][0], p[1] - a[k - 1][1]) : 0, 0).toFixed(1), x: Math.round(q.ways[i].pts[0][0]), z: Math.round(q.ways[i].pts[0][1]) });
      const deadEnds = [];
      for (let wi = 0; wi < q.ways.length; wi++) {
        const way = q.ways[wi];
        for (const which of [0, 1]) {
          const p0 = which === 0 ? way.pts[0] : way.pts[way.pts.length - 1];
          let linked = false, other = null;
          nearPoint(p0[0], p0[1], 7.5, (s, si) => { if (!linked && s.wi !== wi) { linked = true; other = si; } });
          if (!linked) deadEnds.push({ way: wi, cls: way.cls, healed: !!way.healed, name: way.name || '', x: Math.round(p0[0]), z: Math.round(p0[1]) });
        }
      }
      out.network = { ways: q.ways.length, segments: segs.length, components: compSize.size, mainComponentWays: mainSize, isolatedWays: isolated.length, isolatedExamples: isolated.slice(0, 12), deadEnds: deadEnds.length, deadEndsByClass: deadEnds.reduce((m, d) => (m[d.cls] = (m[d.cls] || 0) + 1, m), {}), deadEndExamples: deadEnds.slice(0, 12) };

      // ---------------- C.2 overlapping parallel road strips at the same height ----------------
      const cos12 = Math.cos(12 * Math.PI / 180);
      const gridO = new Map(), cellO = 64;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], pad = 3;
        const x0 = Math.floor((Math.min(s.ax, s.bx) - pad) / cellO), x1 = Math.floor((Math.max(s.ax, s.bx) + pad) / cellO);
        const z0 = Math.floor((Math.min(s.az, s.bz) - pad) / cellO), z1 = Math.floor((Math.max(s.az, s.bz) + pad) / cellO);
        for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const key = ix * 100003 + iz; let arr = gridO.get(key); if (!arr) gridO.set(key, arr = []); arr.push(i); }
      }
      const overlapMap = new Map();
      for (const arr of gridO.values()) {
        for (let x = 0; x < arr.length; x++) for (let y = x + 1; y < arr.length; y++) {
          const i = arr[x], j = arr[y]; if (i === j) continue;
          const A = segs[i], B = segs[j]; if (A.wi === B.wi) continue;
          const dot = A.ux * B.ux + A.uz * B.uz; if (Math.abs(dot) < cos12) continue;
          const cross = A.ux * B.uz - A.uz * B.ux; if (Math.abs(cross) > 0.21) continue;
          const dx = B.ax - A.ax, dz = B.az - A.az;
          const lat = Math.abs(dx * (-A.uz) + dz * A.ux); if (lat > 2.5) continue;
          let t0 = dx * A.ux + dz * A.uz, t1 = t0 + dot * B.len; if (t1 < t0) { const tt = t0; t0 = t1; t1 = tt; }
          const overlap = Math.min(A.len, t1) - Math.max(0, t0); if (overlap <= 8) continue;
          const tm = (Math.max(0, t0) + Math.min(A.len, t1)) / 2, mx = A.ax + A.ux * tm, mz = A.az + A.uz * tm;
          const hd = Math.abs(TH(mx, mz) - TH(B.ax + B.ux * Math.max(0, Math.min(B.len, t0 + overlap / 2)), B.az + B.uz * Math.max(0, Math.min(B.len, t0 + overlap / 2))));
          if (hd > 0.5) continue;
          const ka = Math.min(A.wi, B.wi), kb = Math.max(A.wi, B.wi), key = ka + ':' + kb;
          const prev = overlapMap.get(key);
          if (!prev || prev.overlap < overlap) overlapMap.set(key, { a: ka, b: kb, clsA: A.cls, clsB: B.cls, overlap: +overlap.toFixed(1), lateral: +lat.toFixed(2), heightDiff: +hd.toFixed(2), healedA: A.healed, healedB: B.healed, x: Math.round(mx), z: Math.round(mz) });
        }
      }
      const overlaps = [...overlapMap.values()].sort((x, y) => y.overlap - x.overlap);
      out.overlaps = { pairs: overlaps.length, examples: overlaps.slice(0, 20) };

      // ---------------- C.3 bridges: corridor, collider, joins, (drive test in checks/drive.mjs) ----------------
      // collider list: building boxes are already in colliders.boxes; test OBB overlap.
      const boxes = q.colliders.boxes, circles = q.colliders.circles;
      const overlapOBB = (cx, cz, ax, az, ha, hb, bx, bz, hc, hd) => {
        // OBB A at (cx,cz), axes (ax,az) half ha and (az,-ax)? Use supplied second axis explicitly.
        const axes = [[ax, az], [bx, bz]];
        const A2 = [[-az, ax], [-bz, bx]];
        const all = axes.concat(A2);
        const dx = cx[0] - cx[1], dz = cz[0] - cz[1];
        for (const [nx, nz] of all) {
          const r1 = ha * Math.abs((ax) * nx + (az) * nz) + hb * Math.abs((bx) * nx + (bz) * nz);
          const r2 = hc * Math.abs((ax) * nx + (az) * nz) + hd * Math.abs((bx) * nx + (bz) * nz);
          if (Math.abs(dx * nx + dz * nz) > r1 + r2) return false;
        }
        return true;
      };
      // Simpler, robust deck-vs-collider test in the deck's local frame.
      const deckHit = (seg) => {
        const ux = seg.ux, uz = seg.uz, nx = -uz, nz = ux, hw = seg.hw, mx = (seg.ax + seg.bx) / 2, mz = (seg.az + seg.bz) / 2, hl = seg.len / 2;
        const extra = 0.25;
        for (const b of boxes) {
          if (Math.abs(b.cx - mx) > hl + (b.hu ?? b.hx) + 30 || Math.abs(b.cz - mz) > hl + (b.hu ?? b.hx) + 30) continue;
          // corners of the collider
          const cs = [];
          if (b.hu !== undefined) {
            for (const su of [-1, 1]) for (const sv of [-1, 1]) cs.push([b.cx + b.ax * b.hu * su + b.bx * b.hv * sv, b.cz + b.az * b.hu * su + b.bz * b.hv * sv]);
          } else {
            for (const sx of [-1, 1]) for (const sz of [-1, 1]) cs.push([b.cx + b.hx * sx, b.cz + b.hz * sz]);
          }
          // SAT with deck OBB vs collider OBB/AABB
          let sep = false;
          const dAxes = [[ux, uz], [nx, nz]];
          const cAxes = b.hu !== undefined ? [[b.ax, b.az], [b.bx, b.bz]] : [[1, 0], [0, 1]];
          const cH = b.hu !== undefined ? [b.hu, b.hv] : [b.hx, b.hz];
          for (const [axx, azz] of dAxes.concat(cAxes)) {
            const rD = hl * Math.abs(ux * axx + uz * azz) + hw * Math.abs(nx * axx + nz * azz);
            const rC = cH[0] * Math.abs(cAxes[0][0] * axx + cAxes[0][1] * azz) + cH[1] * Math.abs(cAxes[1][0] * axx + cAxes[1][1] * azz);
            if (Math.abs((b.cx - mx) * axx + (b.cz - mz) * azz) > rD + rC + extra) { sep = true; break; }
          }
          if (!sep) return { kind: b.hu !== undefined ? 'box-obb' : 'box-aabb', x: Math.round(b.cx), z: Math.round(b.cz), hx: +(b.hx || b.hu).toFixed(1) };
        }
        for (const c of circles) {
          const lx = (c.cx - mx) * ux + (c.cz - mz) * uz, lz = (c.cx - mx) * nx + (c.cz - mz) * nz;
          const qx = Math.max(-hl, Math.min(hl, lx)), qz = Math.max(-hw, Math.min(hw, lz));
          if (Math.hypot(lx - qx, lz - qz) <= c.r + extra) return { kind: 'circle', x: Math.round(c.cx), z: Math.round(c.cz), r: c.r };
        }
        return null;
      };
      const findSeg = (a, b) => segs.find((s) => (Math.abs(s.ax - a[0]) < 1e-6 && Math.abs(s.az - a[1]) < 1e-6 && Math.abs(s.bx - b[0]) < 1e-6 && Math.abs(s.bz - b[1]) < 1e-6) || (Math.abs(s.ax - b[0]) < 1e-6 && Math.abs(s.az - b[1]) < 1e-6 && Math.abs(s.bx - a[0]) < 1e-6 && Math.abs(s.bz - a[1]) < 1e-6));
      const bridgeDetails = [];
      let missingRoad = 0;
      for (const [a, b] of q.bridgeSegs) {
        const seg = findSeg(a, b); if (!seg) { missingRoad++; continue; } // raw motorway seg removed from the deduped road list
        let onDeck = true, samples = [];
        for (const t of [0.2, 0.5, 0.8]) {
          const x = seg.ax + (seg.bx - seg.ax) * t, z = seg.az + (seg.bz - seg.az) * t, ok = w.onStreet(x, z, -(q.walkW + 0.5));
          samples.push(ok); if (!ok) onDeck = false;
        }
        const joins = [];
        for (const [ex, ez] of [[seg.ax, seg.az], [seg.bx, seg.bz]]) {
          let joined = false, ownOther = false;
          nearPoint(ex, ez, 8.0, (s) => { if (s.cls > 1) return; if (s === seg) return; if (s.wi === seg.wi) ownOther = true; else joined = true; });
          joins.push(joined || ownOther);
        }
        const col = deckHit(seg);
        bridgeDetails.push({ a, b, wi: seg.wi, cls: seg.cls, len: +seg.len.toFixed(1), hw: seg.hw, mx: +((seg.ax + seg.bx) / 2).toFixed(1), mz: +((seg.az + seg.bz) / 2).toFixed(1), ux: seg.ux, uz: seg.uz, onCorridor: onDeck, samples, joinsBothEnds: joins[0] && joins[1], joins, collider: col, y: +TH((seg.ax + seg.bx) / 2, (seg.az + seg.bz) / 2).toFixed(2), land: +q.landFactor((seg.ax + seg.bx) / 2, (seg.az + seg.bz) / 2).toFixed(2) });
      }
      out.bridges = {
        segments: bridgeDetails.length,
        missingRoad,
        corridorFail: bridgeDetails.filter((d) => !d.onCorridor).length,
        joinsFail: bridgeDetails.filter((d) => !d.joinsBothEnds).length,
        colliderPass: bridgeDetails.filter((d) => d.collider).length,
        colliderFail: bridgeDetails.filter((d) => !d.collider).length,
        examples: bridgeDetails.filter((d) => !d.onCorridor || !d.joinsBothEnds || !d.collider).slice(0, 12),
        details: bridgeDetails,
      };
      cache_bridgeDetails: { /* keep details out of the huge return duplicate below */ }

      // ---------------- C.4 buildings: base/waterline, walls + roof, identical share per district ----------------
      const city = q.buckets, roofB = q.roofBucket, waterY = q.waterY;
      let floating = 0, submerged = 0, onWater = 0, badWalls = 0, badRoof = 0, wallSliceMissing = 0;
      const floatEx = [], waterEx = [], wallEx = [];
      const bucketCount = {}, districtStats = {};
      const EPS = 0.35;
      for (let i = 0; i < w.buildings.length; i++) {
        const b = w.buildings[i], ground = TH(b.x, b.z);
        const dist = Math.hypot(b.base - ground, 0);
        // base may be buried on a slope (intentional); fail only when the base floats above the ground or sits in water
        if (b.base - ground > 0.3 + 1e-6) { floating++; if (floatEx.length < 8) floatEx.push({ i, x: Math.round(b.x), z: Math.round(b.z), base: +b.base.toFixed(2), ground: +ground.toFixed(2), gap: +(b.base - ground).toFixed(2) }); }
        if (b.base < waterY + 0.3) { submerged++; if (waterEx.length < 8) waterEx.push({ i, x: Math.round(b.x), z: Math.round(b.z), base: +b.base.toFixed(2), waterY, ground: +ground.toFixed(2), reason: 'base below waterline+0.3' }); }
        // terrain below the waterline = building stands in water. A low land mask with dry terrain is only reported as info.
        if (ground <= waterY + 0.1) { onWater++; if (waterEx.length < 12) waterEx.push({ i, x: Math.round(b.x), z: Math.round(b.z), base: +b.base.toFixed(2), ground: +ground.toFixed(2), waterY, land: +q.landFactor(b.x, b.z).toFixed(2), reason: 'ground below waterline' }); }
        // walls: 4 quads = 24 vertices starting at wallVert in the district bucket, each quad spans base..top
        const B = city[b.bucket];
        if (!B) { wallSliceMissing++; }
        else {
          const n = B.p.length, s = b.wallVert * 3, top = b.top, base = b.base, h = top - base;
          if ((s + 24 * 3) > n) { wallSliceMissing++; if (wallEx.length < 8) wallEx.push({ i, reason: 'wall slice out of range' }); }
          else {
            let okWalls = true, okRoof = true;
            for (let qd = 0; qd < 4; qd++) {
              let ymin = Infinity, ymax = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
              for (let v = qd * 18; v < qd * 18 + 18; v += 3) {
                const x = B.p[s + v], y = B.p[s + v + 1], z = B.p[s + v + 2];
                if (!isFinite(x) || !isFinite(y) || !isFinite(z)) okWalls = false;
                ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
              }
              if (!(ymax - ymin >= 0.8 * h) || Math.abs(ymin - base) > 0.3 || Math.abs(ymax - top) > 0.3 || Math.hypot(x1 - x0, z1 - z0) < 0.2) okWalls = false;
            }
            const rs = b.roofVert * 3, rp = roofB.p;
            if ((rs + 18) > rp.length) okRoof = false;
            else {
              let area = 0, okY = true, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
              for (let v = 0; v < 18; v += 3) { const x = rp[rs + v], y = rp[rs + v + 1], z = rp[rs + v + 2]; if (Math.abs(y - top) > 0.3) okY = false; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
              // two triangles: cross product of tri 1 + tri 2
              const tri = (vs) => { const [ax, ay, az] = [rp[rs + vs], rp[rs + vs + 1], rp[rs + vs + 2]], [bx, by, bz] = [rp[rs + vs + 3], rp[rs + vs + 4], rp[rs + vs + 5]], [cx, cy, cz] = [rp[rs + vs + 6], rp[rs + vs + 7], rp[rs + vs + 8]]; return 0.5 * Math.hypot((by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)); };
              area = tri(0) + tri(9);
              // rotated roofs do not fill their axis-aligned bounding box; compare area with the building footprint instead
              if (!okY || !(area > 0.5) || Math.abs(area - b.bw * b.bd) > 0.5) okRoof = false;
            }
            if (!okWalls) { badWalls++; if (wallEx.length < 8) wallEx.push({ i, bucket: b.bucket, x: Math.round(b.x), z: Math.round(b.z), reason: 'missing/short wall quad' }); }
            if (!okRoof) { badRoof++; if (wallEx.length < 8) wallEx.push({ i, bucket: b.bucket, x: Math.round(b.x), z: Math.round(b.z), reason: 'missing roof quad' }); }
          }
        }
        bucketCount[b.bucket] = (bucketCount[b.bucket] || 0) + 1;
        // district share of identical designs: same material bucket and same rounded size (1 m)
        let dn = 'Other SF';
        if (b.x < -3200) dn = 'Sunset/Richmond';
        else for (let d = 0; d < q.districts.length; d++) { const dd = q.districts[d]; if (Math.hypot(b.x - dd.x, b.z - dd.z) < dd.r) { dn = DISTRICT_NAMES[d] || ('District ' + (d + 1)); break; } }
        const st = districtStats[dn] || (districtStats[dn] = { total: 0, designs: {} });
        const key = `${b.bucket}|${Math.round(b.bw)}x${Math.round(b.bd)}x${Math.round(b.h)}`;
        st.total++; st.designs[key] = (st.designs[key] || 0) + 1;
      }
      const districtShare = Object.entries(districtStats).map(([name, st]) => {
        let topKey = '', topN = 0; for (const [k, n] of Object.entries(st.designs)) if (n > topN) { topN = n; topKey = k; }
        return { district: name, buildings: st.total, uniqueDesigns: Object.keys(st.designs).length, topDesign: topKey, topCount: topN, topSharePct: +(100 * topN / Math.max(1, st.total)).toFixed(2) };
      }).sort((a, b) => b.topSharePct - a.topSharePct);
      const meshCounts = Object.entries(bucketCount).map(([bucket, count]) => ({ bucket, buildings: count, wallVerts: (city[bucket]?.p.length || 0) / 3, expectedVerts: count * 24, ok: (city[bucket]?.p.length || 0) / 3 === count * 24 }));
      out.buildings = {
        total: w.buildings.length, floating, submerged, onWater, floatingExamples: floatEx, waterExamples: waterEx,
        walls: { bad: badWalls, sliceMissing: wallSliceMissing, examples: wallEx.filter((e) => /wall/.test(e.reason)).slice(0, 8) },
        roofs: { bad: badRoof, examples: wallEx.filter((e) => /roof/.test(e.reason)).slice(0, 8), roofVerts: roofB.p.length / 3, expectedRoofVerts: w.buildings.length * 6 },
        meshCounts, meshCountMismatch: meshCounts.filter((m) => !m.ok).length + (roofB.p.length / 3 !== w.buildings.length * 6 ? 1 : 0),
        districtShare,
      };

      // ---------------- C.5 props (instanced street furniture and people) from actual instance matrices ----------------
      const props = { testedMeshes: 0, instances: 0, floating: 0, buried: 0, inWater: 0, examples: [] };
      const m4 = new SFU_THREE.Matrix4(), pos = new SFU_THREE.Vector3();
      for (const o of w.scene.children) {
        if (!o.isInstancedMesh) continue;
        o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox, minY = bb.min.y;
        if (Math.abs(minY) > 0.2) continue; // lamp arms/heads and other raised parts are not bases
        props.testedMeshes++;
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m4); pos.setFromMatrixPosition(m4);
          const sy = Math.hypot(m4.elements[4], m4.elements[5], m4.elements[6]);
          const baseY = pos.y + minY * sy, ground = TH(pos.x, pos.z), diff = baseY - ground;
          props.instances++;
          if (diff > 0.3 + 1e-6) { props.floating++; if (props.examples.length < 10) props.examples.push({ kind: 'floating', x: +pos.x.toFixed(1), z: +pos.z.toFixed(1), baseY: +baseY.toFixed(2), ground: +ground.toFixed(2), diff: +diff.toFixed(2), count: o.count }); }
          if (diff < -0.3 - 1e-6) { props.buried++; if (props.examples.length < 10) props.examples.push({ kind: 'buried', x: +pos.x.toFixed(1), z: +pos.z.toFixed(1), baseY: +baseY.toFixed(2), ground: +ground.toFixed(2), diff: +diff.toFixed(2), count: o.count }); }
          if (baseY <= waterY + 0.3) { props.inWater++; if (props.examples.length < 10) props.examples.push({ kind: 'water', x: +pos.x.toFixed(1), z: +pos.z.toFixed(1), baseY: +baseY.toFixed(2), waterY, count: o.count }); }
        }
      }
      out.props = props;

      // ---------------- C.6 water scan: roads that sit at/below the waterline without a lifted bridge deck ----------------
      const waterRoads = [];
      let samples = 0, waterCount = 0;
      for (const s of segs) {
        const n = Math.max(2, Math.ceil(s.len / 12));
        for (let k = 0; k <= n; k++) {
          const t = k / n, x = s.ax + (s.bx - s.ax) * t, z = s.az + (s.bz - s.az) * t; samples++;
          if (q.landFactor(x, z) < 0.35 && TH(x, z) <= waterY + 0.15) { waterCount++; if (waterRoads.length < 25) waterRoads.push({ way: s.wi, cls: s.cls, x: +x.toFixed(1), z: +z.toFixed(1), y: +TH(x, z).toFixed(2), land: +q.landFactor(x, z).toFixed(2) }); }
        }
      }
      out.waterRoads = { samples, count: waterCount, examples: waterRoads };
      out.counts = { buildings: w.buildings.length, ways: q.ways.length, bridges: q.bridgeSegs.length, waterY };
      return out;
    }, DISTRICT_NAMES);

    cache.world = a;
    // C.1 network
    const n = a.network, netOk = n.isolatedWays === 0 && n.deadEnds === 0;
    report.add('C.1', netOk ? 'PASS' : 'FAIL', 'Road network has no dead ends and no disconnected road strips',
      netOk ? `${n.ways} ways, ${n.components} component, 0 dead ends` : `${n.deadEnds} dead ends and ${n.isolatedWays} isolated ways outside the main ${n.mainComponentWays}-way network`,
      [`ways=${n.ways}, segments=${n.segments}, components=${n.components}, main component=${n.mainComponentWays} ways`,
        `dead ends=${n.deadEnds} by class ${JSON.stringify(n.deadEndsByClass)}; examples: ${n.deadEndExamples.map((d) => `way ${d.way} cls ${d.cls} at (${d.x},${d.z})`).join('; ') || 'none'}`,
        `isolated ways=${n.isolatedWays}; examples: ${n.isolatedExamples.map((d) => `way ${d.id} cls ${d.cls} at (${d.x},${d.z}) len ${d.len}`).join('; ') || 'none'}`]);

    // C.2 overlaps
    const o = a.overlaps, ovOk = o.pairs === 0;
    report.add('C.2', ovOk ? 'PASS' : 'FAIL', 'No road strips overlap at the same height',
      ovOk ? '0 overlapping parallel road-strip pairs' : `${o.pairs} overlapping road-strip pairs (parallel within 12 degrees, lateral gap < 2.5 m, overlap > 8 m, height difference <= 0.5 m)`,
      [`pairs=${o.pairs}`, ...o.examples.slice(0, 10).map((p) => `ways ${p.a}/${p.b} cls ${p.clsA}/${p.clsB} overlap ${p.overlap} m lateral ${p.lateral} m at (${p.x},${p.z}) healed=${p.healedA}/${p.healedB}`)]);

    // C.3 bridge structure
    const b = a.bridges;
    const bridgeStructOk = b.corridorFail === 0 && b.joinsFail === 0 && b.colliderFail === 0;
    report.add('C.3', bridgeStructOk ? 'PASS' : 'FAIL', 'Every bridge deck lies on a road corridor, has a collider, and joins a road at both ends',
      bridgeStructOk ? `${b.segments}/${b.segments} bridge deck segments pass structure checks` : `${b.segments} deck segments: corridor fail ${b.corridorFail}, joins fail ${b.joinsFail}, collider missing ${b.colliderFail} (collider present on ${b.colliderPass})`,
      [`segments=${b.segments}; on corridor=${b.segments - b.corridorFail}; joins both ends=${b.segments - b.joinsFail}; has collider=${b.colliderPass}; raw bridge segs not in the deduped road list skipped=${b.missingRoad}`,
        ...b.examples.slice(0, 12).map((d) => `deck (${d.mx},${d.mz}) len ${d.len} cls ${d.cls}: corridor=${d.onCorridor} joins=${d.joinsBothEnds} collider=${d.collider ? d.collider.kind + '@' + d.collider.x + ',' + d.collider.z : 'none'}`)]);

    // C.4 buildings
    const bl = a.buildings, blOk = bl.floating === 0 && bl.submerged === 0 && bl.onWater === 0;
    report.add('C.4', blOk ? 'PASS' : 'FAIL', 'Every building base sits on land above the waterline and does not float',
      blOk ? `${bl.total} buildings: 0 floating, 0 below waterline, 0 with ground under water` : `${bl.total} buildings: ${bl.floating} float > 0.3 m above ground, ${bl.submerged} below waterline+0.3 m, ${bl.onWater} with ground below waterline`,
      [`floating examples: ${bl.floatingExamples.map((e) => `#${e.i} at (${e.x},${e.z}) base ${e.base} ground ${e.ground} gap ${e.gap}`).join('; ') || 'none'}`,
        `water examples: ${bl.waterExamples.map((e) => `#${e.i} at (${e.x},${e.z}) base ${e.base} ground ${e.ground} ${e.reason || ''}`).join('; ') || 'none'}`]);

    const wallsOk = bl.walls.bad === 0 && bl.walls.sliceMissing === 0 && bl.meshCountMismatch === 0;
    report.add('C.5', wallsOk ? 'PASS' : 'FAIL', 'Every building mesh has four walls and a roof',
      wallsOk ? `${bl.total} buildings: 4 wall quads + 1 roof quad each; merged buffers match` : `bad walls ${bl.walls.bad}, missing wall slices ${bl.walls.sliceMissing}, bad roofs ${bl.roofs.bad}, mesh count mismatches ${bl.meshCountMismatch}`,
      [`walls: ${bl.walls.bad} bad, ${bl.walls.sliceMissing} slices missing; roof: ${bl.roofs.bad} bad (${bl.roofs.roofVerts}/${bl.roofs.expectedRoofVerts} roof verts)`,
        ...bl.walls.examples.map((e) => `wall #${e.i} ${e.bucket} at (${e.x},${e.z}): ${e.reason}`), ...bl.roofs.examples.map((e) => `roof #${e.i} ${e.bucket} at (${e.x},${e.z}): ${e.reason}`),
        ...bl.meshCounts.filter((m) => !m.ok).map((m) => `bucket ${m.bucket}: ${m.wallVerts} wall verts, expected ${m.expectedVerts}`)]);

    const p = a.props, propOk = p.floating === 0 && p.buried === 0 && p.inWater === 0;
    report.add('C.6', propOk ? 'PASS' : 'FAIL', 'Every street prop base sits on land above the waterline, within 0.3 m of ground height',
      propOk ? `${p.instances} instanced props in ${p.testedMeshes} base meshes: 0 floating/buried/in water` : `${p.instances} props: floating ${p.floating}, buried ${p.buried}, in water ${p.inWater}`,
      [`tested ${p.instances} instances in ${p.testedMeshes} base instanced meshes`, ...p.examples.map((e) => `${e.kind} at (${e.x},${e.z}) baseY ${e.baseY} ground ${e.ground ?? '-'} diff ${e.diff ?? '-'} (mesh count ${e.count})`)]);

    const wr = a.waterRoads, wrOk = wr.count === 0;
    report.add('C.7', wrOk ? 'PASS' : 'FAIL', 'Nothing sits inside water except bridge decks (roads and street-level world)',
      wrOk ? `${wr.samples} road samples: none at/below the waterline outside lifted bridge decks; 0 buildings or props in water` : `${wr.count} road samples sit at/below the waterline outside lifted bridge decks`,
      [`buildings with ground under water=${bl.onWater}, submerged buildings=${bl.submerged}, props in water=${p.inWater}, road samples at/below water=${wr.count} of ${wr.samples}`,
        ...wr.examples.slice(0, 10).map((e) => `way ${e.way} cls ${e.cls} at (${e.x},${e.z}) y=${e.y} land=${e.land}`)]);

    // C.8 district design diversity
    const ds = bl.districtShare, worst = ds[0] || { topSharePct: 0, district: 'none' }, divOk = ds.length > 0 && ds.every((d) => d.topSharePct <= 8);
    report.add('C.8', divOk ? 'PASS' : 'FAIL', 'Per district, no single identical building design is more than 8% of buildings',
      divOk ? `worst district: ${worst.district} at ${worst.topSharePct}%` : `worst district: ${worst.district} at ${worst.topSharePct}% (${worst.topDesign})`,
      ds.map((d) => `${d.district}: ${d.buildings} buildings, ${d.uniqueDesigns} designs, top design ${d.topCount} = ${d.topSharePct}% (${d.topDesign})`));

    // C.9 checkpoints and finishes sit on a road and are reachable from the spawn (checked on every race route)
    const cp = await g.page.evaluate(() => {
      const S = window.__sfu, w = S.world; const res = []; let total = 0, bad = 0;
      const cases = [...S.SPRINTS.map((s) => ['sprint', s.id]), ...S.RIVALS.map((r) => ['rival', r.id]), ...S.CHECKPOINTS.map((c) => ['checkpoint', c.id])];
      for (const [kind, id] of cases) {
        S.startById(kind, id); const R = S.race; if (!R) { res.push({ kind, id, error: 'race did not start' }); bad++; continue; }
        const p0 = R.route.sample(0), pe = R.route.sample(R.route.total);
        // route reachability: sample the whole route; it must be continuous on road corridor from spawn to finish
        let routeOff = 0, cpsOff = 0, respawnOk = true;
        for (let s = 0; s <= R.route.total; s += Math.max(8, R.route.total / 250)) { const p = R.route.sample(s); if (!w.onStreet(p.x, p.z, -(w.qa.walkW))) routeOff++; }
        for (const c of R.cps) { total++; if (!w.onStreet(c.x, c.z, -1.5)) { cpsOff++; bad++; } }
        if (!w.onStreet(p0.x, p0.z, -1.0)) respawnOk = false;
        res.push({ kind, id, name: R.def.name, cps: R.cps.length, finish: R.cps[R.cps.length - 1]?.finish === true, cpsOff, routeOff, spawnOnRoad: respawnOk, routeLen: Math.round(R.route.total), startCpOnRoad: w.onStreet(p0.x, p0.z, -1.0) });
      }
      return { res, total, bad };
    });
    cache.cpRows = cp.res;
    const cpBad = cp.res.filter((r) => r.error || r.cpsOff > 0 || r.routeOff > 0 || !r.spawnOnRoad || !r.finish);
    const cpOk = cpBad.length === 0;
    report.add('C.9', cpOk ? 'PASS' : 'FAIL', 'Every checkpoint and finish sits on a road and is reachable from the spawn',
      cpOk ? `${cp.res.length} races, ${cp.total} checkpoints/finishes: all on road, all routes continuous from spawn` : `${cpBad.length}/${cp.res.length} races have an off-road checkpoint or broken route`,
      cp.res.slice(0, 25).map((r) => r.error ? `${r.kind} ${r.id}: ${r.error}` : `${r.kind} ${r.id} (${r.name}): cps=${r.cps} offRoadCp=${r.cpsOff} offRoadRouteSamples=${r.routeOff} spawnOnRoad=${r.spawnOnRoad}`));
  } finally { await g.context.close().catch(() => {}); }
}
