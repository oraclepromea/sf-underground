// SF Underground - Phase 5: marked street jumps (real SF locations).
// A jump is a real wedge in the road surface: jumpLift() adds it to terrainHeight(), so the car, camera, rivals,
// the road ribbon and the physics all see the same ramp. At speed the lip launches the car (see src/air.js).
import * as THREE from './three.js';
import { LL } from './sfcoord.js';
import { sfWays, ROAD_W, terrainHeight } from './sfworld.js';

// [name, lat, lon, height of lip (m), ramp length (m)] - each anchor snaps to the nearest straight city street.
const ANCHORS = [
  ['WHARF JUMP', 37.8080, -122.4100, 1.15, 9],    // The Embarcadero, Fisherman's Wharf
  ['BAY BRIDGE JUMP', 37.7965, -122.3730, 1.2, 10], // Bay Bridge main span
  ['FERRY JUMP', 37.7900, -122.3865, 1.15, 9],    // The Embarcadero south, SoMa waterfront
  ['LINCOLN JUMP', 37.7650, -122.4780, 1.15, 9],  // Lincoln Way, south edge of Golden Gate Park
  ['SUNSET JUMP', 37.7500, -122.4955, 1.2, 10],   // Sunset Boulevard
  ['GREAT HWY JUMP', 37.7660, -122.5095, 1.2, 10], // Great Highway, Ocean Beach
  ['ISLAND JUMP', 37.8235, -122.3690, 1.1, 9],    // Treasure Island
];

let JUMPS = null;
function build() {
  const ways = sfWays();
  JUMPS = [];
  for (const [name, lat, lon, H, L] of ANCHORS) {
    const [ax, az] = LL(lat, lon);
    let best = null;
    for (const w of ways) {
      if (w.cls < 2 || w.cls > 4) { if (!(w.cls <= 1 && name.indexOf('BAY BRIDGE') === 0)) continue; }
      if (w.cls <= 1 && name.indexOf('BAY BRIDGE') !== 0) continue;
      for (let i = 0; i < w.pts.length - 1; i++) {
        const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
        if (len < 22) continue;
        const ux = dx / len, uz = dz / len;
        let t = ((ax - a[0]) * ux + (az - a[1]) * uz) / len; t = Math.max(0.08, Math.min(0.92, t));
        const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(ax - px, az - pz);
        // straightness within 50 m along the same way, so the ramp sits on a straight piece of road
        let dev = 0;
        for (let j = 0; j < w.pts.length - 1; j++) {
          const p = w.pts[j], along = (p[0] - px) * ux + (p[1] - pz) * uz;
          if (Math.abs(along) < 50) dev = Math.max(dev, Math.abs((p[0] - px) * -uz + (p[1] - pz) * ux));
        }
        const score = d + dev * 6 + (w.healed ? 40 : 0) + (len < 45 ? 25 : 0);
        if (!best || score < best.score) best = { score, px, pz, ux, uz, hw: ROAD_W[w.cls] / 2, road: w.name || '' };
      }
    }
    if (!best) continue;
    const hw = Math.max(3.6, Math.min(best.hw - 2.4, 6.4));
    JUMPS.push({ name, x: best.px, z: best.pz, ux: best.ux, uz: best.uz, L, H, hw, road: best.road, lat, lon });
  }
  return JUMPS;
}
export function jumps() { return JUMPS || build(); }

// Height added to the road surface by ramps (0 everywhere else).
export function jumpLift(x, z) {
  const js = JUMPS || build();
  let h = 0;
  for (let i = 0; i < js.length; i++) {
    const j = js[i], dx = x - j.x, dz = z - j.z;
    if (dx < -40 || dx > 40 || dz < -40 || dz > 40) continue;
    const u = dx * j.ux + dz * j.uz, v = -dx * j.uz + dz * j.ux;
    const hl = j.L / 2;
    if (u < -hl || u > hl * 2 || Math.abs(v) > j.hw) continue;
    // Smooth ramp: flat start, steepest at the lip (slope 2*H/L), then the same curve back down after the lip so
    // the road surface has no vertical step where the car leaves the ramp.
    const e = Math.max(0, Math.min(1, (j.hw - Math.abs(v)) / 0.9));
    const t = u <= hl ? (u + hl) / j.L : 1 - (u - hl) / j.L;
    if (t > 0) h = Math.max(h, j.H * t * t * e);
  }
  return h;
}

// Visuals: striped ramp, glowing chevrons, neon gantry sign. One merged group, a few draw calls.
export function buildJumpMarkers() {
  const group = new THREE.Group(); group.name = 'jumps';
  const js = jumps();
  const pos = [], uv = [], col = [], idx = [];
  const addQuad = (p0, p1, p2, p3, c, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => {
    const b = pos.length / 3;
    for (const [p, u, v] of [[p0, u0, v0], [p1, u1, v0], [p2, u1, v1], [p3, u0, v1]]) { pos.push(p[0], p[1], p[2]); uv.push(u, v); col.push(c[0], c[1], c[2]); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const stripeCanvas = () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#1a1c22'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#e8b422'; for (let i = -128; i < 256; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 24, 0); g.lineTo(i + 24 + 128, 128); g.lineTo(i + 128, 128); g.closePath(); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  };
  const makeSign = (txt) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#050a14'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#19e3ff'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#19e3ff'; g.font = '900 58px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('▲ ' + txt, 256, 68, 470);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const neonM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
  const stripeM = new THREE.MeshStandardMaterial({ map: stripeCanvas(), roughness: 0.7, metalness: 0.1, vertexColors: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  const poleM = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.5, metalness: 0.7 });
  const base = [], side = [];
  for (const j of js) {
    const { x, z, ux, uz, L, H, hw } = j, vx = -uz, vz = ux, y0 = terrainHeight(x - ux * L / 2, z - uz * L / 2) + 0.08;
    const P = (u, v, h) => { const px = x + ux * u + vx * v, pz = z + uz * u + vz * v; return [px, terrainHeight(px, pz) + 0.1 + h, pz]; };
    const N = 8, hl = L / 2;
    for (let i = 0; i < N; i++) {
      const u0 = -hl + (i / N) * L, u1 = -hl + ((i + 1) / N) * L;
      const h0 = H * (i / N) * (i / N), h1 = H * ((i + 1) / N) * ((i + 1) / N);
      // ramp top (asphalt dark) and glowing edge rails
      const a = P(u0, -hw, h0 + 0.02), b = P(u0, hw, h0 + 0.02), c = P(u1, hw, h1 + 0.02), d = P(u1, -hw, h1 + 0.02);
      const gy = (p) => [p[0], p[1], p[2]];
      base.push(a, b, c, d, [i / N, 0], [i / N, 1], [(i + 1) / N, 1], [(i + 1) / N, 0]);
      // side walls (hazard stripes)
      for (const s of [-1, 1]) {
        const p0 = P(u0, s * hw, 0), p1 = P(u1, s * hw, 0), q0 = P(u0, s * hw, h0 * (1 + 0.02)), q1 = P(u1, s * hw, h1 * (1 + 0.02));
        if (s > 0) side.push(p0, p1, q1, q0, [i / N, 0], [(i + 1) / N, 0], [(i + 1) / N, 0.5], [i / N, 0.5]);
        else side.push(p1, p0, q0, q1, [(i + 1) / N, 0], [i / N, 0], [i / N, 0.5], [(i + 1) / N, 0.5]);
      }
    }
    // glowing chevrons painted on the ramp centre + edge rails
    for (let k = 0; k < 3; k++) {
      const u = -hl + L * (0.25 + k * 0.26), h = H * ((u + hl) / L) * ((u + hl) / L) + 0.07, w = 2.6, t = 0.42;
      const c = [0.1 + 0.3 * k, 0.9, 1.0];
      for (const s of [-1, 1]) addQuad(P(u - 0.7 * s, s * 0, h), P(u - 0.7 * s, s * w, h), P(u + 0.05, s * (w - 0.5) - s * 0, h + 0.008), P(u + 0.05, s * 0.1, h + 0.008), c);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const u0 = -hl + (i / 6) * L, u1 = -hl + ((i + 0.82) / 6) * L;
        addQuad(P(u0, s * hw, H * ((u0 + hl) / L) ** 2 + 0.12), P(u0, s * (hw - 0.3), H * ((u0 + hl) / L) ** 2 + 0.12), P(u1, s * (hw - 0.3), H * ((u1 + hl) / L) ** 2 + 0.12), P(u1, s * hw, H * ((u1 + hl) / L) ** 2 + 0.12), [0.1, 0.9, 1.0]);
      }
    }
    // start line on the approach (glowing amber strip) 16 m before the ramp
    const su = -hl - 14, g0 = [0.35, 0.35, 0.38];
    addQuad(P(su, -hw, 0.02), P(su, hw, 0.02), P(su + 1.4, hw, 0.02), P(su + 1.4, -hw, 0.02), g0);
    addQuad(P(su - 1.4, -hw, 0.07), P(su - 1.4, hw, 0.07), P(su - 0.9, hw, 0.07), P(su - 0.9, -hw, 0.07), [1.0, 0.62, 0.1]);
    // gantry: two poles + neon sign board over the approach
    const gu = -hl - 20, gx = x + ux * gu, gz = z + uz * gu, gw = hw + 1.6;
    for (const s of [-1, 1]) {
      const px = gx + vx * s * gw, pz = gz + vz * s * gw, py = terrainHeight(px, pz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 7.4, 6), poleM); pole.position.set(px, py + 3.7, pz); group.add(pole);
    }
    const by = terrainHeight(gx, gz) + 7.2;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 2.4), new THREE.MeshBasicMaterial({ map: makeSign(j.name), toneMapped: false, side: THREE.DoubleSide, transparent: false }));
    sign.position.set(gx, by, gz); sign.rotation.y = Math.atan2(-ux, -uz); group.add(sign);
    // marker on the minimap list
    j.y = y0;
  }
  const neonGeo = new THREE.BufferGeometry();
  neonGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); neonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); neonGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  neonGeo.setIndex(idx); neonGeo.computeVertexNormals();
  group.add(new THREE.Mesh(neonGeo, neonM));
  const mk = (list, mat) => {
    const g = new THREE.BufferGeometry(), p = [], u = [], id = [];
    for (let qi = 0; qi < list.length; qi += 8) { const q = list.slice(qi, qi + 8), b = p.length / 3; for (let k = 0; k < 4; k++) { p.push(q[k][0], q[k][1], q[k][2]); u.push(q[4 + k][0], q[4 + k][1]); } id.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  };
  group.add(mk(base, new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })));
  group.add(mk(side, stripeM));
  return group;
}
