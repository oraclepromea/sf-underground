// SF Underground - Phase 5: wet puddles that reflect the neon city at night.
// Merged additive quads on the road surface (low spots along the kerbs), plus a reflective texture with neon
// streaks (pink, cyan, amber) that reads like NFS Underground wet asphalt. Hidden in daylight.
import * as THREE from './three.js';

function puddleTexture() {
  const W = 128, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  // soft elliptical alpha mask with ragged rim
  const grad = g.createRadialGradient(W / 2, H / 2, 6, W / 2, H / 2, W / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)'); grad.addColorStop(0.62, 'rgba(255,255,255,0.7)'); grad.addColorStop(0.86, 'rgba(255,255,255,0.22)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.translate(W / 2, H / 2); g.scale(1, 0.52); g.translate(-W / 2, -H / 2);
  g.fillStyle = grad; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, 7); g.fill(); g.restore();
  // neon reflections inside the puddle
  g.globalCompositeOperation = 'source-atop';
  const streaks = [['#ff2bd6', 0.18, 22], ['#19e3ff', 0.44, 30], ['#ffb347', 0.66, 16], ['#8f7bff', 0.8, 14], ['#ffffff', 0.3, 6]];
  for (const [col, fx, w] of streaks) {
    const x = fx * W, lg = g.createLinearGradient(x - w, 0, x + w, 0);
    lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.5, col); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.75; g.fillStyle = lg; g.fillRect(x - w, 8, w * 2, H - 16);
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildWet({ wayList, ROAD_W, terrainHeight, rnd, maxPuddles = 2600 }) {
  const f = [], uv = [], idx = [], col = [];
  let count = 0;
  const quad = (a, b, c, d, ca, cb, cc, cd) => {
    const k = f.length / 3;
    for (const [p, cl] of [[a, ca], [b, cb], [c, cc], [d, cd]]) { f.push(p[0], p[1], p[2]); col.push(cl[0], cl[1], cl[2]); }
    uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (const w of wayList) {
    if (w.cls > 4) continue;
    const hw = ROAD_W[w.cls] / 2, half = Math.max(1.2, hw - 2.2);
    for (let i = 0; i < w.pts.length - 1 && count < maxPuddles; i++) {
      const a = w.pts[i], b = w.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 6) continue;
      const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
      for (let s = rnd() * 9; s < len && count < maxPuddles; s += 16 + rnd() * 26) {
        if (rnd() > 0.55) continue;
        const cx = a[0] + ux * s, cz = a[1] + uz * s;
        if (terrainHeight(cx, cz) < 0.3) continue;
        const off = (rnd() < 0.5 ? -1 : 1) * (hw * 0.45 + rnd() * half * 0.45);
        const px = cx + nx * off, pz = cz + nz * off;
        const lx = 2.2 + rnd() * 3.2, lz = 1.1 + rnd() * rnd() * 2.6, yaw = Math.atan2(ux, uz) + (rnd() - 0.5) * 0.5;
        const ca = Math.cos(yaw), sa = Math.sin(yaw);
        const P = (u, v) => { const x = px + ca * u + sa * v, z = pz - sa * u + ca * v; return [x, terrainHeight(x, z) + 0.115, z]; };
        const k = 0.85 + rnd() * 0.6;
        quad(P(-lx, -lz), P(lx, -lz), P(lx, lz), P(-lx, lz), [k, k, k], [k, k, k], [k, k, k], [k, k, k]);
        count++;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ map: puddleTexture(), vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'puddles'; mesh.renderOrder = 3; mesh.frustumCulled = false;
  return { mesh, count, setDay(day) { mesh.visible = !day; mat.opacity = day ? 0 : 0.95; } };
}
