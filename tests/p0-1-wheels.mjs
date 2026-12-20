// P0-1: wheels stay attached to their parent chain (never reparented), keep parent scale/offset, spin and steer
// in their own local space, right-hand wheels keep their half turn and local roll is inverted, rotation order YXZ.
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open();
const r = await p.evaluate(() => {
  const S = window.__sfu, T = S.THREE;
  // Synthetic GLB-like template: wheel nodes live under a scaled, offset parent group (like a real GLB rig).
  const tpl = new T.Group(); tpl.name = 'root';
  const matPaint = new T.MeshStandardMaterial({ name: 'Paint_Body' });
  const matTire = new T.MeshStandardMaterial({ name: 'Tire' });
  const body = new T.Mesh(new T.BoxGeometry(1.8, 0.9, 4.2), matPaint); body.position.y = 1.0; tpl.add(body);
  const axle = new T.Group(); axle.name = 'AxleSet'; axle.scale.setScalar(0.5); axle.position.set(0, 0, 0); tpl.add(axle);
  const wheels = [['Wheel_FL', -1.7, 0.7, 1.4, 0], ['Wheel_FR', 1.7, 0.7, 1.4, Math.PI], ['Wheel_RL', -1.7, 0.7, -1.4, 0], ['Wheel_RR', 1.7, 0.7, -1.4, Math.PI]];
  for (const [n, x, y, z, ry] of wheels) {
    const w = new T.Mesh(new T.BoxGeometry(0.72, 0.72, 0.3), matTire); w.name = n; w.position.set(x, y, z); w.rotation.y = ry; axle.add(w);
  }
  const spec = { key: 'test', length: 4.4, wheels: { front: ['Wheel_FL', 'Wheel_FR'], rear: ['Wheel_RL', 'Wheel_RR'] }, mats: { paint: ['Paint_'], rim: ['Rim'], glass: [], tail: [], head: [] }, exhaust: { anchor: [0, 0.3, -2.1] } };
  const carDef = S.CARS[0];
  const mods = Object.assign({}, S.save.cars[S.save.carId].mods, { spoiler: 2, kit: 1, rims: 1, exhaust: 2, tint: 1, finish: 1 });
  const g = new T.Group(); g.position.set(12, 3, -8); g.rotation.y = 0.7; S.world.scene.add(g); g.updateMatrixWorld(true);
  const api = S.rigTest(tpl, spec, carDef, mods, g);
  const items = api.wheels.items;
  const snap = () => items.map((it) => { const v = new T.Vector3(), s = new T.Vector3(); it.node.getWorldPosition(v); it.node.getWorldScale(s); return { x: v.x, y: v.y, z: v.z, sx: s.x, sy: s.y, sz: s.z }; });
  const before = snap();
  const parentOk = items.every((it) => it.node.parent && it.node.parent.name === 'AxleSet');
  const scaleOk = items.every((it) => Math.abs(it.node.parent.scale.x - 0.5) < 1e-6);
  // spin + steer hard, several steps
  for (let i = 0; i < 20; i++) api.wheels.roll(0.35);
  api.wheels.setSteer(0.4);
  g.updateMatrixWorld(true);
  const after = snap();
  let maxMove = 0, maxScale = 0;
  for (let i = 0; i < items.length; i++) {
    maxMove = Math.max(maxMove, Math.hypot(after[i].x - before[i].x, after[i].y - before[i].y, after[i].z - before[i].z));
    maxScale = Math.max(maxScale, Math.abs(after[i].sx - before[i].sx), Math.abs(after[i].sy - before[i].sy), Math.abs(after[i].sz - before[i].sz));
  }
  const front = items.filter((it) => it.isFront), rear = items.filter((it) => !it.isFront);
  const left = items.filter((it) => !it.isRight), right = items.filter((it) => it.isRight);
  const orderOk = items.every((it) => it.node.rotation.order === 'YXZ');
  const steerOk = front.every((it) => Math.abs(it.node.rotation.y - (it.rest.y + 0.4)) < 1e-6) && rear.every((it) => Math.abs(it.node.rotation.y - it.rest.y) < 1e-6);
  const rightRestOk = right.length === 2 && right.every((it) => Math.abs(Math.abs(it.rest.y) - Math.PI) < 1e-6);
  const rollLeft = left[0].node.rotation.x - left[0].rest.x;
  const rollRight = right[0].node.rotation.x - right[0].rest.x;
  const rollOk = Math.abs(rollLeft + rollRight) < 1e-6 && Math.abs(rollLeft) > 1;
  const resetOk = (api.wheels.resetSteer(), front.every((it) => Math.abs(it.node.rotation.y - it.rest.y) < 1e-6));
  S.world.scene.remove(g);
  return {
    count: items.length, parentOk, scaleOk, maxMove, maxScale, orderOk, steerOk, rightRestOk, rollLeft, rollRight, rollOk, resetOk,
    ok: items.length === 4 && parentOk && scaleOk && maxMove < 1e-5 && maxScale < 1e-6 && orderOk && steerOk && rightRestOk && rollOk && resetOk,
  };
});
await close();
report('P0-1', [{ ok: r.ok && errs.length === 0, msg: 'wheels stay in their parent chain, local spin/steer, YXZ, right wheels inverted', info: r }], errs);
