// P0-9: swapping an upgrade removes the old part (no stacked spoilers/kits/rims/exhaust/neon) and each part is
// tagged with its slot and value.
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open();
const r = await p.evaluate(() => {
  const S = window.__sfu, T = S.THREE;
  const tpl = new T.Group(); tpl.name = 'root';
  const bp = new T.MeshStandardMaterial({ name: 'Paint_Body' }), bt = new T.MeshStandardMaterial({ name: 'Tire' });
  const body = new T.Mesh(new T.BoxGeometry(1.8, 0.9, 4.2), bp); body.position.y = 1.0; tpl.add(body);
  const wheels = [['Wheel_FL', -0.9, 0.35, 1.4, 0], ['Wheel_FR', 0.9, 0.35, 1.4, Math.PI], ['Wheel_RL', -0.9, 0.35, -1.4, 0], ['Wheel_RR', 0.9, 0.35, -1.4, Math.PI]];
  for (const [n, x, y, z, ry] of wheels) { const w = new T.Mesh(new T.BoxGeometry(0.72, 0.72, 0.3), bt); w.name = n; w.position.set(x, y, z); w.rotation.y = ry; tpl.add(w); }
  const spec = { key: 'test', length: 4.4, wheels: { front: ['Wheel_FL', 'Wheel_FR'], rear: ['Wheel_RL', 'Wheel_RR'] }, mats: { paint: ['Paint_'], rim: ['Rim'], glass: [], tail: [], head: [] }, exhaust: { anchor: [0, 0.3, -2.1] } };
  const carDef = S.CARS[0];
  const count = (g, slot, value) => { let n = 0; g.traverse((o) => { if (o.isMesh && o.userData && o.userData.partSlot === slot && (value === undefined || o.userData.partValue === value)) n++; }); return n; };
  const g = new T.Group();
  const base = S.save.cars[S.save.carId].mods;
  const withMods = (m) => Object.assign({}, base, m);
  // 1) big spoiler + full kit + rims + neon
  const a1 = S.rigTest(tpl, spec, carDef, withMods({ spoiler: 2, kit: 2, rims: 2, exhaust: 2, neon: 'cyan' }), g);
  const c1 = { spoiler: count(g, 'spoiler', 'spoiler:2'), kit: count(g, 'kit', 'kit:2'), rims: count(g, 'rims', 'rims:2'), neon: count(g, 'neon', 'neon:cyan'), ex: count(g, 'exhaust', 'exhaust:2'), tags: Object.keys(a1.parts).sort() };
  // 2) swap every part down on the SAME group: old ones must be gone, only new value remains
  const a2 = S.rigTest(tpl, spec, carDef, withMods({ spoiler: 1, kit: 0, rims: 0, exhaust: 1, neon: null }), g);
  const c2 = { spoilerOld: count(g, 'spoiler', 'spoiler:2'), spoilerNew: count(g, 'spoiler', 'spoiler:1'), kit: count(g, 'kit'), rimsOld: count(g, 'rims', 'rims:2'), rimsNew: count(g, 'rims', 'rims:0'), neon: count(g, 'neon'), exOld: count(g, 'exhaust', 'exhaust:2'), exNew: count(g, 'exhaust', 'exhaust:1'), tags: Object.keys(a2.parts).sort() };
  // 3) stock all: no spoiler/kit/exhaust tips left
  S.rigTest(tpl, spec, carDef, withMods({ spoiler: 2, kit: 2 }), g);
  S.rigTest(tpl, spec, carDef, withMods({ spoiler: 0, kit: 0, neon: null }), g);
  const c3 = { spoiler: count(g, 'spoiler'), kit: count(g, 'kit') };
  // 4) garage UI: showroom rebuilds when spoiler is swapped
  return { c1, c2, c3 };
});
await close();
const ok = r.c1.spoiler > 0 && r.c1.kit > 0 && r.c1.rims === 4 && r.c1.neon > 0 && r.c1.ex > 0 && r.c1.tags.includes('spoiler') && r.c1.tags.includes('neon') &&
  r.c2.spoilerOld === 0 && r.c2.spoilerNew > 0 && r.c2.kit === 0 && r.c2.rimsOld === 0 && r.c2.rimsNew === 4 && r.c2.neon === 0 && r.c2.exOld === 0 && r.c2.exNew === r.c1.ex && !r.c2.tags.includes('kit') && !r.c2.tags.includes('neon') &&
  r.c3.spoiler === 0 && r.c3.kit === 0;
report('P0-9', [{ ok: ok && errs.length === 0, msg: 'old spoiler/kit/rims/exhaust/neon removed on swap, parts carry slot tags', info: r }], errs);
