// SF Underground - HERO CORE map helpers.
// Smaller, richer drivable core (~3 km x 3 km) replacing the huge repetitive city.
// New map code lives here; wired into sfworld.js with minimal edits.
import * as THREE from './three.js';

// Core drivable bounds (metres, origin at downtown SF). Everything outside is backdrop only.
export const CORE_HALF = 1500; // 3 km x 3 km core
export function inCore(x, z) {
  return Math.abs(x) <= CORE_HALF && Math.abs(z) <= CORE_HALF;
}

// Build a distant skyline backdrop: a ring of simple box buildings, no collision, no building registration.
export function buildBackdrop(scene, terrainHeight) {
  const ring = new THREE.Group(); ring.name = 'hero-backdrop';
  const mat = new THREE.MeshStandardMaterial({ color: 0x0a0e18, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.3 });
  const makeRng = (s) => { let x = s >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; };
  const rnd = makeRng(12345);
  const R0 = 2200, R1 = 4200;
  for (let i = 0; i < 260; i++) {
    const ang = (i / 260) * Math.PI * 2 + rnd() * 0.04;
    const r = R0 + rnd() * (R1 - R0);
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const w = 18 + rnd() * 40;
    const d = 14 + rnd() * 34;
    const h = 20 + rnd() * rnd() * 120;
    const y = (typeof terrainHeight === 'function') ? terrainHeight(x, z) : 0;
    const baseY = Math.max(y, -1);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, baseY + h / 2, z);
    mesh.rotation.y = ang + Math.PI / 2 + (rnd() - 0.5) * 0.3;
    mesh.castShadow = false; mesh.receiveShadow = false;
    ring.add(mesh);
  }
  scene.add(ring);
  return ring;
}

// Build street trees as instanced meshes within the core, placed on sidewalks.
export function buildStreetTrees(scene, THREE, terrainHeight, wayList, ROAD_W, WALK_W, inCoreFn) {
  const spots = [];
  for (const w of wayList) {
    if (w.cls < 2 || w.cls > 5) continue;
    const hw = ROAD_W[w.cls] / 2;
    const pts = w.pts;
    for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 8) continue;
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
    let s = 20;
    while (s < len - 10) {
      for (const side of [-1, 1]) {
        const t = s / len;
        const cx = a[0] + dx * t, cz = a[1] + dz * t;
        const off = side * (hw + WALK_W * 0.6);
        const px = cx + nx * off, pz = cz + nz * off;
        if (!inCoreFn(px, pz)) continue;
        if (terrainHeight(px, pz) < 0.4) continue;
        spots.push([px, pz]);
      }
      s += 46;
    }
  }
  }
  if (!spots.length) return null;
  const trunkG = new THREE.CylinderGeometry(0.18, 0.26, 2.4, 6); trunkG.translate(0, 1.2, 0);
  const leafG = new THREE.ConeGeometry(1.5, 3.2, 7); leafG.translate(0, 3.9, 0);
  const trunkM = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.9, metalness: 0.05 }), spots.length);
  const leafM = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: 0x1f4a2a, roughness: 0.85, metalness: 0.02 }), spots.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    const y = terrainHeight(x, z);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, (i * 0.7) % (Math.PI * 2), 0);
    dummy.scale.setScalar(0.85 + (i % 5) * 0.07);
    dummy.updateMatrix();
    trunkM.setMatrixAt(i, dummy.matrix);
    leafM.setMatrixAt(i, dummy.matrix);
  }
  trunkM.castShadow = false; leafM.castShadow = false;
  scene.add(trunkM, leafM);
  return { trunkM, leafM };
}
