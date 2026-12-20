// P0-5: speedometer, rpm needle, gear and nitro get live values every frame in every mode (race, free roam, paused, restart).
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open({ width: 1280, height: 720 });
const r = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const $ = (id) => document.getElementById(id);
  const out = {};
  // free roam: HUD tracks the live car state through sim and through real rAF frames
  S.startById('free'); await sleep(80);
  const s0 = S.hud; S.sim(1.5, { throttle: true, steer: 0.4 }); const s1 = S.sim(1.0, { throttle: true, steer: 0.4 });
  await sleep(250);
  const live = S.hud;
  out.free = { s0: s0.kmh, s1: s1.hud.kmh, live: live.kmh, speedText: $('speed-val').textContent, gearText: $('gear').textContent, needle: live.needle, rpm: live.rpm, mode: live.mode };
  out.freeOk = s1.hud.kmh > 20 && live.kmh > 15 && live.rpm > 0.2 && live.needle > 0.15 && $('speed-val').textContent === String(live.kmh) && $('gear').textContent === live.gear && live.gear !== 'N';
  // paused: HUD keeps the last live values (not reset to zero) and still reflects state
  $('btn-pause').click(); await sleep(200);
  const pz = S.hud;
  out.paused = { paused: S.paused, kmh: pz.kmh, speedText: $('speed-val').textContent, rpm: pz.rpm, gear: pz.gear };
  out.pausedOk = S.paused && pz.kmh > 10 && $('speed-val').textContent === String(pz.kmh) && pz.rpm > 0.1;
  $('pause-quit').click(); await sleep(120);
  // race (sprint): countdown idle shows 0/N, then driving shows live speed; restart keeps HUD fresh
  S.startById('sprint', S.SPRINTS[0].id); await sleep(80);
  S.sim(3.7, { throttle: false }); // clear countdown
  const d = S.sim(1.6, { throttle: true, steer: 0 });
  await sleep(200);
  const rh = S.hud;
  out.race = { state: S.race.state, kmh: rh.kmh, simKmh: d.hud.kmh, speedText: $('speed-val').textContent, gear: rh.gear, needle: rh.needle, rpm: rh.rpm };
  out.raceOk = rh.kmh > 20 && d.hud.kmh > 20 && $('speed-val').textContent === String(rh.kmh) && rh.needle > 0.15 && rh.rpm > 0.2 && rh.gear !== 'N';
  // restart race -> HUD returns to 0/N then goes live again
  $('btn-pause').click(); await sleep(120); $('pause-restart').click(); await sleep(150);
  const vF0 = S.player.vF, state0 = S.race && S.race.state;
  S.sim(0.05, {}); const r0 = S.hud;
  S.sim(3.7, {}); const r1 = S.sim(1.2, { throttle: true });
  out.restart = { vF0: +vF0.toFixed(2), state0, before: r0.kmh, after: r1.hud.kmh, text: $('speed-val').textContent };
  out.restartOk = Math.abs(vF0) < 0.5 && state0 === 'countdown' && r0.kmh === 0 && r1.hud.kmh > 15 && $('speed-val').textContent === String(S.hud.kmh);
  return out;
});
await close();
report('P0-5', [
  { ok: r.freeOk && errs.length === 0, msg: 'free roam HUD live (speed/rpm/gear/needle)', info: r.free },
  { ok: r.pausedOk, msg: 'paused HUD keeps live values', info: r.paused },
  { ok: r.raceOk, msg: 'race HUD live after countdown', info: r.race },
  { ok: r.restartOk, msg: 'restart resets then tracks live values', info: r.restart },
], errs);
