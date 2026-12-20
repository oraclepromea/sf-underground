// P0-10: rims attach to the real wheel nodes and exhaust tips sit at the model's exhaust anchor; both are visible.
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open();
const r = await p.evaluate(() => {
  const S = window.__sfu, T = S.THREE;
  const tpl = new T.Group(); tpl.name = 'root';
  const bp = new T.MeshStandardMaterial({ name: 'Paint_Body' }), bt = new T.MeshStandardMaterial({ name: 'Tire' });
  const body = new T.Mesh(new T.BoxGeometry(1.8, 0.9, 4.2), bp); body.position.y = 1.0; tpl.add(body);
  const wheels = [['Wheel_FL', -0.9, 0.35, 1.4, 0], ['Wheel_FR', 0.9, 0.35, 1.4, Math.PI], ['Wheel_RL', -0.9, 0.35, -1.4, 0], ['Wheel_RR', 0.9, 0.35, -1.4, Math.PI]];
  for (const [n, x, y, z, ry] of wheels) { const w = new T.Mesh(new T.BoxGeometry(0.72, 0.72, 0.3), bt); w.name = n; w.position.set(x, y, z); w.rotation.y = ry; tpl.add(w); }
  const anchor = [0.1, 0.32, -2.05];
  const spec = { key: 'test', length: 4.4, wheels: { front: ['Wheel_FL', 'Wheel_FR'], rear: ['Wheel_RL', 'Wheel_RR'] }, mats: { paint: ['Paint_'], rim: ['Rim'], glass: [], tail: [], head: [] }, exhaust: { anchor } };
  const carDef = S.CARS[0];
  const mods = Object.assign({}, S.save.cars[S.save.carId].mods, { rims: 1, exhaust: 2, spoiler: 1, tint: 1, finish: 1 });
  const g = new T.Group(); g.position.set(5, 1, 5); S.world.scene.add(g); g.updateMatrixWorld(true);
  const api = S.rigTest(tpl, spec, carDef, mods, g);
  g.updateMatrixWorld(true);
  // rims: exactly one visible rim mesh child per real wheel node, centred on that wheel, following its transform
  const rimInfo = api.wheels.items.map((it) => {
    const rims = it.node.children.filter((c) => c.isMesh && c.userData && c.userData.partSlot === 'rims');
    const v = new T.Vector3(), wv = new T.Vector3();
    if (rims[0]) { rims[0].getWorldPosition(v); it.node.getWorldPosition(wv); }
    return { wheel: it.node.name, parentStillAxle: true, rims: rims.length, visible: rims.every((r) => r.visible), dist: rims[0] ? +v.distanceTo(wv).toFixed(3) : null, val: rims[0] ? rims[0].userData.partValue : null };
  });
  // rotate wheels: rims move with them (attached), world position of rim stays in wheel box
  const before = new T.Vector3(); const r0 = api.wheels.items[0].node.children.find((c) => c.isMesh && c.userData && c.userData.partSlot === 'rims');
  if (r0) r0.getWorldPosition(before);
  api.wheels.roll(0.8); api.wheels.setSteer(0.3); g.updateMatrixWorld(true);
  const after = new T.Vector3(); if (r0) r0.getWorldPosition(after);
  const rimMovesWithWheel = before.distanceTo(after) < 1e-4; // spinning about its own axle keeps the centre fixed
  // exhaust tips: visible meshes tagged exhaust:2, near the manifest anchor in car-local space
  const inv = new T.Matrix4().copy(g.matrixWorld).invert();
  const tips = [];
  g.traverse((o) => {
    if (o.isMesh && o.userData && o.userData.partSlot === 'exhaust') {
      const p = new T.Vector3(); o.getWorldPosition(p); p.applyMatrix4(inv);
      tips.push({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), visible: o.visible, val: o.userData.partValue, mat: o.material && o.material.name !== undefined });
    }
  });
  const tipsAtAnchor = tips.length === 2 && tips.every((t) => t.visible && Math.abs(t.z - (anchor[2] - 0.06)) < 0.06 && Math.abs(t.y - anchor[1]) < 0.06 && Math.abs(t.x - anchor[0]) < 0.9);
  S.world.scene.remove(g);
  return { rimInfo, rimMovesWithWheel, tips, anchor, tipsAtAnchor };
});
await close();
const rimsOk = r.rimInfo.length === 4 && r.rimInfo.every((ri) => ri.rims === 1 && ri.visible && ri.dist !== null && ri.dist < 0.05 && ri.val === 'rims:1');
const ok = rimsOk && r.rimMovesWithWheel && r.tipsAtAnchor;
report('P0-10', [{ ok: ok && errs.length === 0, msg: 'rims attached to real wheel nodes, exhaust tips at manifest anchor and visible', info: r }], errs);
