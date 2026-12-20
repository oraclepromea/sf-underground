// SF Underground - Phase 5: rooftop details (wooden water tanks, AC units) as two InstancedMeshes.
import * as THREE from './three.js';

export function buildRoofs({ buildingBoxes, rnd }) {
  const group = new THREE.Group(); group.name = 'roofs';
  const tanks = [], acs = [];
  for (let i = 0; i < buildingBoxes.length; i++) {
    const b = buildingBoxes[i]; if (b.top === undefined) continue;
    const h = b.h;
    if (h >= 8 && h <= 34 && b.hw2 >= 4 && b.hd2 >= 4 && rnd() < 0.16) {
      const u = (rnd() - 0.5) * b.hw2 * 0.9, v = (rnd() - 0.5) * b.hd2 * 0.9;
      tanks.push([b.x + b.ax * u + b.bx * v, b.top, b.z + b.az * u + b.bz * v, 0.85 + rnd() * 0.5]);
    } else if (h > 34 && rnd() < 0.5) {
      const u = (rnd() - 0.5) * b.hw2 * 0.8, v = (rnd() - 0.5) * b.hd2 * 0.8;
      acs.push([b.x + b.ax * u + b.bx * v, b.top, b.z + b.az * u + b.bz * v, 1 + rnd() * 1.6]);
    }
  }
  const dummy = new THREE.Object3D();
  const mkTank = () => {
    const g1 = new THREE.CylinderGeometry(1.15, 1.15, 2.2, 10); g1.translate(0, 1.6, 0);
    const g2 = new THREE.ConeGeometry(1.3, 1.0, 10); g2.translate(0, 3.2, 0);
    const g3 = new THREE.CylinderGeometry(0.12, 0.12, 0.6, 4); g3.translate(0.7, 0.3, 0);
    const g4 = new THREE.CylinderGeometry(0.12, 0.12, 0.6, 4); g4.translate(-0.7, 0.3, 0);
    return mergeGeos([g1, g2, g3, g4]);
  };
  const mergeGeos = (list) => {
    const pos = [], nor = [];
    for (const g of list) {
      const ng = g.index ? g.toNonIndexed() : g, p = ng.attributes.position.array, n = ng.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return out;
  };
  if (tanks.length) {
    const m = new THREE.InstancedMesh(mkTank(), new THREE.MeshStandardMaterial({ color: 0x4a3324, roughness: 0.9, metalness: 0.05 }), tanks.length);
    for (let i = 0; i < tanks.length; i++) { const [x, y, z, s] = tanks[i]; dummy.position.set(x, y, z); dummy.rotation.set(0, i * 1.7, 0); dummy.scale.set(s, s, s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
    m.castShadow = false; m.frustumCulled = false; group.add(m);
  }
  if (acs.length) {
    const g = new THREE.BoxGeometry(2.4, 1.4, 1.8); g.translate(0, 0.7, 0);
    const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x5a6068, roughness: 0.6, metalness: 0.5 }), acs.length);
    for (let i = 0; i < acs.length; i++) { const [x, y, z, s] = acs[i]; dummy.position.set(x, y, z); dummy.rotation.set(0, i * 1.3, 0); dummy.scale.set(s, 1, s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
    m.castShadow = false; m.frustumCulled = false; group.add(m);
  }
  return group;
}
