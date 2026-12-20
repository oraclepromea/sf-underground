// P0-11: steering is calmer: lower yaw rate, input ramp (~0.15 s), speed-sensitive, self-centring, drift unchanged,
// sensitivity slider saved in localStorage.
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open({ width: 1280, height: 720 });
const r = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  S.startById('free'); await sleep(80);
  // helper: set a clean state on an open straight and measure yaw response
  const reset = (v) => {
    const P = S.player; P.x = 1283; P.z = -600; P.yaw = Math.PI; P.steer = 0; P.yawRate = 0; P.vL = 0; P.vF = v;
    P.vx = Math.sin(P.yaw) * v; P.vz = Math.cos(P.yaw) * v; P.lastGood = { x: P.x, z: P.z, yaw: P.yaw };
  };
  const measure = (v, steer, steps, dt = 0.016) => {
    reset(v); let t0 = 0;
    const y0 = S.player.yaw;
    for (let i = 0; i < steps; i++) S.sim(dt, { steer, throttle: true });
    return { dyaw: S.player.yaw - y0, steer: S.player.steer, yawRate: S.player.yawRate, v: S.player.vF };
  };
  const sens0 = S.save.steerSens;
  // 1) yaw rate lower than the old model: at ~12 m/s full lock the steady yaw rate must stay well under 0.9 rad/s
  reset(12); S.player.vF = 12;
  let s = { steer: 1 };
  const first = measure(12, 1, 4); // 64 ms: still ramping in
  const steady = measure(12, 1, 40); // 0.64 s
  // 2) ramp: early steer angle + early yaw rate are clearly smaller than steady
  const earlySteerRatio = Math.abs(first.steer) / Math.abs(steady.steer);
  const earlyYawRatio = Math.abs(first.dyaw) / (Math.abs(steady.dyaw) / 40 * 4);
  // 3) speed-sensitive: same full-lock time at 8 m/s turns more than at 30 m/s
  const low = measure(8, 1, 25), high = measure(30, 1, 25);
  const speedSensitive = Math.abs(low.dyaw) > Math.abs(high.dyaw) * 1.3;
  // 4) self-centring: release steer after a turn, steer angle and yaw rate decay quickly
  reset(12); for (let i = 0; i < 25; i++) S.sim(0.016, { steer: 1, throttle: true });
  const heldYaw = S.player.yawRate;
  for (let i = 0; i < 20; i++) S.sim(0.016, { steer: 0, throttle: true }); // 0.32 s
  const centredSteer = S.player.steer, centredYaw = S.player.yawRate;
  const selfCentres = Math.abs(centredSteer) < 0.05 && Math.abs(centredYaw) < Math.abs(heldYaw) * 0.35;
  // 5) handbrake drift unchanged: handbrake yaw rate is higher than grip yaw rate at same speed/steer
  reset(12); for (let i = 0; i < 25; i++) S.sim(0.016, { steer: 1, throttle: true, handbrake: true });
  const driftYaw = Math.abs(S.player.yawRate), driftVl = Math.abs(S.player.vL);
  const driftWorks = driftYaw > Math.abs(heldYaw) * 1.3 && driftVl > 0.5;
  // 6) sensitivity slider: UI present, changes response proportionally, saved in localStorage, survives reload
  const slider = document.getElementById('steer-sens');
  const before5 = (() => { S.setSteerSens(0.5); return measure(12, 1, 40).yawRate; })();
  const before15 = (() => { S.setSteerSens(1.5); return measure(12, 1, 40).yawRate; })();
  if (slider) { slider.value = '1.25'; slider.dispatchEvent(new Event('input', { bubbles: true })); }
  const savedAfterUi = JSON.parse(localStorage.getItem('sf-underground-save-v1') || '{}').steerSens;
  const uiLabel = document.querySelector('.steer-sens-val')?.textContent;
  return {
    sens0, steadyYawRate: +Math.abs(steady.yawRate).toFixed(3), steadyDyaw: +Math.abs(steady.dyaw).toFixed(3),
    earlySteerRatio: +earlySteerRatio.toFixed(2), earlyYawRatio: +earlyYawRatio.toFixed(2),
    lowYaw: +Math.abs(low.dyaw).toFixed(3), highYaw: +Math.abs(high.dyaw).toFixed(3), speedSensitive,
    heldYaw: +heldYaw.toFixed(3), centredSteer: +centredSteer.toFixed(3), centredYaw: +centredYaw.toFixed(3), selfCentres,
    driftYaw: +driftYaw.toFixed(3), driftVl: +driftVl.toFixed(3), driftWorks,
    sliderExists: !!slider, lowSensYaw: +Math.abs(before5).toFixed(3), highSensYaw: +Math.abs(before15).toFixed(3),
    sensRatio: +(Math.abs(before15) / Math.max(0.001, Math.abs(before5))).toFixed(2), savedAfterUi, uiLabel,
  };
});
// reload: slider + sensitivity persist in localStorage
await p.reload({ waitUntil: 'load' });
for (let i = 0; i < 120; i++) { if (await p.evaluate(() => window.__sfuReady)) break; await p.waitForTimeout(500); }
const r2 = await p.evaluate(() => ({ sens: window.__sfu.save.steerSens, slider: document.getElementById('steer-sens')?.value, label: document.querySelector('.steer-sens-val')?.textContent }));
await close();
const okYaw = r.steadyYawRate < 0.9 && r.steadyYawRate > 0.05;
const okRamp = r.earlySteerRatio < 0.6 && r.earlyYawRatio < 0.7;
const okSens = r.sliderExists && r.lowSensYaw < r.highSensYaw * 0.55 && r.sensRatio > 1.8 && Math.abs(r.savedAfterUi - 1.25) < 1e-6 && r.uiLabel === '1.25' && Math.abs(r2.sens - 1.25) < 1e-6 && Math.abs(+r2.slider - 1.25) < 1e-6 && r2.label === '1.25';
report('P0-11', [
  { ok: okYaw && errs.length === 0, msg: 'yaw rate lowered at speed', info: { steadyYawRate: r.steadyYawRate, steadyDyaw: r.steadyDyaw } },
  { ok: okRamp, msg: 'steering input ramps in (~0.15 s)', info: { earlySteerRatio: r.earlySteerRatio, earlyYawRatio: r.earlyYawRatio } },
  { ok: r.speedSensitive, msg: 'speed-sensitive steering (less yaw at high speed)', info: { lowYaw: r.lowYaw, highYaw: r.highYaw } },
  { ok: r.selfCentres, msg: 'self-centring with damping', info: { heldYaw: r.heldYaw, centredSteer: r.centredSteer, centredYaw: r.centredYaw } },
  { ok: r.driftWorks, msg: 'handbrake drift still works', info: { driftYaw: r.driftYaw, driftVl: r.driftVl } },
  { ok: okSens, msg: 'sensitivity slider works and is saved in localStorage', info: { lowSensYaw: r.lowSensYaw, highSensYaw: r.highSensYaw, sensRatio: r.sensRatio, savedAfterUi: r.savedAfterUi, afterReload: r2 } },
], errs);
