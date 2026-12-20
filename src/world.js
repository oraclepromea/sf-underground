// SF Underground - world: night sky, environment map, terrain, water, colliders and minimap.
import * as THREE from './three.js';
import { R } from './data.js';
import { buildRoadTextures, ROAD_HALF, WALK, WORLD } from './roads.js';
import { addCity } from './buildings.js';
import { addLandmarks } from './landmarks.js';

export const WORLD_HALF = 660;

// ---------------------------------------------------------------- terrain
const HILLS = [
  [-220, 110, 95, 24], [-330, 300, 100, 17], [330, -330, 85, 5], [-540, -450, 120, 15],
  [-560, 250, 110, 11], [180, 520, 130, 12], [-60, 220, 90, 9], [520, 420, 120, 8],
];
const MA = { x: -385, z: 495 }, MB = { x: 605, z: -605 };
const MLEN = Math.hypot(MB.x - MA.x, MB.z - MA.z), MDX = (MB.x - MA.x) / MLEN, MDZ = (MB.z - MA.z) / MLEN;
function smooth(a, b, v) { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
export function terrainHeight(x, z) {
  let h = 0;
  for (const [hx, hz, s, a] of HILLS) { const dx = x - hx, dz = z - hz; h += a * Math.exp(-(dx * dx + dz * dz) / (2 * s * s)); }
  // gentle undulation
  h += 1.2 * Math.sin(x * 0.021) * Math.cos(z * 0.017) + 0.8;
  // flatten near the waterfront and beyond the land edge
  const edge = Math.min(smooth(520, 640, x), 1 - smooth(-630, -540, z) * 0 + (z < -520 ? 0 : 0));
  let flat = 1;
  if (x > 520) flat = Math.min(flat, 1 - smooth(520, 630, x));
  if (z < -520) flat = Math.min(flat, 1 - smooth(-520, -620, -z * -1));
  // flatten the Market Street corridor (tunnel and viaduct feel)
  const px = x - MA.x, pz = z - MA.z, t = px * MDX + pz * MDZ;
  const dM = Math.abs(px * MDZ - pz * MDX);
  if (t > -20 && t < MLEN + 20) flat = Math.min(flat, 0.25 + 0.75 * smooth(16, 70, dM));
  return Math.max(0, h * flat);
}

// ---------------------------------------------------------------- environment (PMREM ready)
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function makeEnvironment(renderer) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), rnd = rng(20261);
  // sky gradient
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#03050c'); sky.addColorStop(0.32, '#070c1c'); sky.addColorStop(0.46, '#141f42');
  sky.addColorStop(0.5, '#3a2a52'); sky.addColorStop(0.515, '#1a1a30'); sky.addColorStop(0.58, '#070a14'); sky.addColorStop(1, '#04060c');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // stars
  for (let i = 0; i < 900; i++) { const x = rnd() * W, y = rnd() * H * 0.44, r = rnd() * 1.3 + 0.2; g.fillStyle = `rgba(210,225,255,${0.25 + rnd() * 0.7})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  // moon
  const mx = W * 0.72, my = H * 0.19;
  const mg = g.createRadialGradient(mx, my, 2, mx, my, 140); mg.addColorStop(0, 'rgba(235,242,255,1)'); mg.addColorStop(0.14, 'rgba(215,228,255,0.95)'); mg.addColorStop(0.2, 'rgba(150,180,255,0.35)'); mg.addColorStop(1, 'rgba(80,110,200,0)');
  g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 140, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(150,165,195,0.35)'; g.beginPath(); g.arc(mx - 14 + rnd() * 28, my - 14 + rnd() * 28, 2 + rnd() * 5, 0, 7); g.fill(); }
  // horizon city glow bands
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W, y = H * 0.5, w = 30 + rnd() * 150;
    const gr = g.createLinearGradient(0, y - 40, 0, y + 6);
    const col = ['255,150,80', '255,90,170', '90,200,255', '255,210,140', '150,120,255'][(rnd() * 5) | 0];
    gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},${0.25 + rnd() * 0.35})`);
    g.fillStyle = gr; g.fillRect(x, y - 40, w, 46);
  }
  // skyline silhouette with lit windows below the horizon line (for reflections and a city glow at the horizon)
  g.fillStyle = '#05070d'; g.fillRect(0, H * 0.5, W, 10);
  for (let i = 0; i < 120; i++) {
    const x = rnd() * W, bw = 14 + rnd() * 40, bh = 6 + rnd() * rnd() * 90, y = H * 0.5;
    g.fillStyle = '#06080f'; g.fillRect(x, y - bh, bw, bh + 24);
    for (let k = 0; k < bw * bh * 0.008; k++) { g.fillStyle = rnd() < 0.6 ? 'rgba(255,214,150,0.85)' : 'rgba(140,210,255,0.7)'; g.fillRect(x + 2 + rnd() * (bw - 5), y - bh + 2 + rnd() * (bh - 4), 2, 2); }
  }
  // neon and lamp colour pools below the horizon (paint reflections)
  const pools = [['0,229,255', 0.1], ['255,43,214', 0.2], ['255,180,80', 0.3], ['255,60,60', 0.42], ['120,255,120', 0.55], ['0,180,255', 0.65], ['255,140,40', 0.8], ['255,43,214', 0.86], ['0,229,255', 0.95]];
  for (const [col, fx] of pools) {
    const x = fx * W, y = H * 0.56;
    const gr = g.createRadialGradient(x, y, 4, x, y, 180);
    gr.addColorStop(0, `rgba(${col},0.95)`); gr.addColorStop(0.3, `rgba(${col},0.45)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 260, 120, 0, 0, 7); g.fill();
  }
  // street lamp rows (long warm streaks)
  for (let i = 0; i < 9; i++) {
    const x = (0.06 + i * 0.11) * W, y = H * 0.62;
    const gr = g.createRadialGradient(x, y, 2, x, y, 70); gr.addColorStop(0, 'rgba(255,225,180,1)'); gr.addColorStop(0.25, 'rgba(255,190,110,0.6)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 70, 0, 7); g.fill();
  }
  // dark ground
  g.fillStyle = 'rgba(3,4,8,0.72)'; g.fillRect(0, H * 0.7, W, H * 0.3);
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
  const E = makeEnvironment(renderer);
  scene.environment = E.env; scene.environmentIntensity = 0.5;
  scene.background = E.sky; scene.backgroundIntensity = 0.55;
  scene.fog = new THREE.FogExp2(0x0c1430, mobile ? 0.00125 : 0.00095);

  // ---- lights
  const hemi = new THREE.HemisphereLight(0x3a5088, 0x0b0b12, 0.78); scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xa9c0ff, 1.0);
  moon.castShadow = true; moon.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  const sc = moon.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 1; sc.far = 320; moon.shadow.bias = -0.0006;
  scene.add(moon, moon.target);
  // neon spill lights around the city
  const spill = [[55, -330, 0xff5030, 40], [200, 40, 0x19c8ff, 55], [-200, 40, 0xff2bd6, 55], [440, -330, 0xffc060, 55], [-385, 220, 0x19c8ff, 45]];
  for (const [x, z, col, it] of spill) { const l = new THREE.PointLight(col, it * 0.55, 80, 2); l.position.set(x, 9, z); scene.add(l); }

  // ---- terrain
  const tx = buildRoadTextures(mobile ? 1024 : 2048);
  const map = new THREE.CanvasTexture(tx.color), rough = new THREE.CanvasTexture(tx.rough);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = rough.anisotropy = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const seg = mobile ? 140 : 220;
  const tg = new THREE.PlaneGeometry(WORLD, WORLD, seg, seg); tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  tg.computeVertexNormals();
  const roadMat = new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1.0, metalness: 0.22, envMapIntensity: 1.3 });
  const terrain = new THREE.Mesh(tg, roadMat); terrain.receiveShadow = true; scene.add(terrain);

  // ---- water
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x07111f, roughness: 0.08, metalness: 0.92, envMapIntensity: 2.1 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.0; scene.add(water);

  // ---- colliders
  const boxes = [], circles = [];
  const addBox = (cx, cz, hx, hz) => boxes.push({ cx, cz, hx, hz });
  const addCircle = (cx, cz, r) => circles.push({ cx, cz, r });
  function collideCircle(x, z, r) {
    let hit = false, px = x, pz = z, nx = 0, nz = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const b of boxes) {
        const dx = px - b.cx, dz = pz - b.cz, ox = b.hx + r - Math.abs(dx), oz = b.hz + r - Math.abs(dz);
        if (ox > 0 && oz > 0) {
          hit = true;
          if (ox < oz) { const s = dx < 0 ? -1 : 1; px += s * ox; nx = s; nz = 0; }
          else { const s = dz < 0 ? -1 : 1; pz += s * oz; nx = 0; nz = s; }
        }
      }
    }
    for (const c of circles) {
      const dx = px - c.cx, dz = pz - c.cz, d = Math.hypot(dx, dz), min = c.r + r;
      if (d < min && d > 1e-5) { hit = true; px = c.cx + dx / d * min; pz = c.cz + dz / d * min; nx = dx / d; nz = dz / d; }
    }
    return { hit, px, pz, nx, nz };
  }

  // ---- city + landmarks
  const reserved = [{ x: 330, z: -330, r: 54 }, { x: -220, z: 110, r: 30 }, { x: -330, z: 330, r: 52 }, { x: 592, z: -592, r: 56 }];
  addCity({ scene, terrainHeight, addBox, addCircle, reserved });
  // reserve the Painted Ladies block so no tower hides the row
  const lm = addLandmarks({ scene, terrainHeight, addBox, addCircle });

  // ---- minimap (top-down)
  const mm = document.createElement('canvas'); mm.width = mm.height = 512;
  {
    const g = mm.getContext('2d'), k = 512 / WORLD, X = (x) => (x + 660) * k, Z = (z) => (660 - z) * k;
    g.fillStyle = '#070b15'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#1d2b44'; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { g.lineWidth = Math.max(2, (ROAD_HALF * 2) * k); g.beginPath(); g.moveTo(X(R(i)), 0); g.lineTo(X(R(i)), 512); g.stroke(); g.beginPath(); g.moveTo(0, Z(R(i))); g.lineTo(512, Z(R(i))); g.stroke(); }
    g.strokeStyle = '#233758'; g.lineWidth = (18.4) * k; g.beginPath(); g.moveTo(X(MA.x), Z(MA.z)); g.lineTo(X(MB.x), Z(MB.z)); g.stroke();
    for (const [x, z, c] of [[330, -330, '#ffd27a'], [-220, 110, '#ffe6b0'], [-330, 330, '#ffb6d0'], [55, -330, '#ff5a4a'], [592, -592, '#ffe6b0']]) { g.fillStyle = c; g.beginPath(); g.arc(X(x), Z(z), 3.4, 0, 7); g.fill(); }
  }

  function update(dt, time, fx = 0, fz = 0) {
    lm.update(dt, time);
    // shadow camera follows the player
    const dx = 0.36, dz = -0.3, dy = 1;
    moon.target.position.set(fx, terrainHeight(fx, fz), fz);
    moon.position.set(fx + dx * 180, terrainHeight(fx, fz) + dy * 180, fz + dz * 180);
  }
  return { scene, terrainHeight, addBox, addCircle, collideCircle, update, minimap: mm, env: E.env, water, clampBounds() { return null; } };
}
