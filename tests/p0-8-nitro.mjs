// P0-8: the N2O bar drains while boosting, refills after the delay, and boost is blocked at 0.
import { open, report } from './p0-helpers.mjs';

const { p, errs, close } = await open();
const r = await p.evaluate(async () => {
  const S = window.__sfu; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  S.startById('free'); await sleep(80);
  S.fun.nextFreeCard = 1e9; // keep the mid-race upgrade card out of this nitro measurement
  S.sim(3.0, { throttle: true }); // get moving
  S.sim(0.3, { throttle: true, boost: true });
  const fillEl = document.getElementById('nitro-fill');
  fillEl.style.transition = 'none';
  const w0 = parseFloat(getComputedStyle(fillEl).width), barW = parseFloat(getComputedStyle(fillEl.parentElement).width);
  const c0 = S.player.charge;
  // hold boost for 1.5 s, checking the DOM bar shrinks with live charge each step
  let drainedUi = true, prev = w0, minW = w0;
  for (let i = 0; i < 15; i++) {
    S.sim(0.1, { throttle: true, boost: true });
    await sleep(20);
    const w = parseFloat(getComputedStyle(fillEl).width); minW = Math.min(minW, w);
    if (w > prev + 0.5) drainedUi = false; prev = w;
  }
  const c1 = S.player.charge;
  const hudW = (parseFloat(getComputedStyle(fillEl).width) / barW) * 100;
  // drain fully
  S.sim(6.0, { throttle: true, boost: true });
  const cEmpty = S.player.charge;
  S.sim(0.4, { throttle: true, boost: true });
  const boostAtEmpty = S.player.boosting; const kmhBefore = S.hud.kmh;
  const cAfterEmptyHold = S.player.charge;
  // refill: still blocked during the short delay, then climbs and refills
  S.sim(0.5, { throttle: true });
  const cMid = S.player.charge;
  S.sim(1.5, { throttle: true });
  const cMid2 = S.player.charge;
  S.sim(4.0, { throttle: true });
  const cFull = S.player.charge;
  await sleep(60);
  const finalW = parseFloat(getComputedStyle(fillEl).width);
  return {
    barW, w0, minW, clamped: Math.min(1, Math.max(0, c0)), c0: +c0.toFixed(3), c1: +c1.toFixed(3), drainedUi, hudW: +hudW.toFixed(1),
    cEmpty: +cEmpty.toFixed(4), boostAtEmpty, cAfterEmptyHold: +cAfterEmptyHold.toFixed(4), cMid: +cMid.toFixed(3), cMid2: +cMid2.toFixed(3), cFull: +cFull.toFixed(3), finalW, kmhBefore,
  };
});
await close();
const ok = r.c1 < r.c0 - 0.12 && r.drainedUi && r.minW < r.w0 * 0.85 && Math.abs(r.hudW - r.c1 * 100) < 6 && r.cEmpty <= 0.001 && !r.boostAtEmpty && r.cAfterEmptyHold <= 0.001 && r.cMid < 0.1 && r.cMid2 > 0.1 && r.cMid2 < 0.95 && r.cFull > 0.9 && r.finalW > r.barW * 0.95;
report('P0-8', [{ ok: ok && errs.length === 0, msg: 'N2O bar drains while boosting, blocks boost at 0, refills', info: r }], errs);
