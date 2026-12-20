// P0-2: the car sits on the real road/sidewalk surface, not inside it. Covers the menu porch showcase and driving.
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open({ width: 960, height: 540 });
const r = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const hv = S.visRaw; const out = {};
  // menu: car is on the Grant Avenue road (not on the sidewalk / porch) and its base sits at surface height
  out.menu = { x: S.vis.x, y: S.vis.y, z: S.vis.z, surf: S.surfaceHeight(S.vis.x, S.vis.z), onRoad: S.world.onStreet(S.vis.x, S.vis.z, 1.5), terrain: S.terrainHeight(S.vis.x, S.vis.z) };
  out.menuOk = out.menu.onRoad && out.menu.y >= out.menu.surf - 0.1 && out.menu.y <= out.menu.surf + 0.35 && out.menu.surf > out.menu.terrain + 0.05;
  // free roam: drive and sample ground clearance along the way
  S.startById('free'); await sleep(120);
  const samples = [];
  for (let i = 0; i < 40; i++) {
    S.sim(0.25, { throttle: true, steer: i % 10 < 5 ? 0.4 : -0.3 });
    const g = S.visRaw; const surf = S.surfaceHeight(S.player.x, S.player.z);
    samples.push(+(g.position.y - surf).toFixed(3));
  }
  const minC = Math.min(...samples), maxC = Math.max(...samples);
  const g = S.visRaw;
  // one explicit wheel-height probe on a plain road spot (no slope): car base sits just above the road
  S.player.x = 1273; S.player.z = -600; S.player.yaw = Math.PI; S.player.vx = 0; S.player.vz = 0; S.player.vF = 0;
  S.sim(0.016, {});
  out.road = { y: +S.visRaw.position.y.toFixed(3), surf: +S.surfaceHeight(S.player.x, S.player.z).toFixed(3) };
  out.drive = { minC, maxC, count: samples.length };
  out.driveOk = minC > -0.02 && maxC < 0.45;
  return out;
});
await close();
const ok = r.menuOk && r.driveOk && r.road.y >= r.road.surf - 0.05 && r.road.y <= r.road.surf + 0.2;
report('P0-2', [{ ok: ok && errs.length === 0, msg: 'car sits on road surface on menu and while driving (no sinking)', info: r }], errs);
