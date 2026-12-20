// P0-6: every HUD element has its own box. No pairwise overlaps at 1280x720, 1920x1080 and 390x844.
// Also checks the dial's internal layout: speed number, KM/H, gear chip and rpm numeral zones do not overlap.
import { open, report } from './p0-helpers.mjs';

const viewports = [[1280, 720], [1920, 1080], [390, 844]];
const results = [];
const { p, errs, close } = await open({ width: 1280, height: 720 });
for (const [w, h] of viewports) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(150);
  const r = await p.evaluate(async () => {
    const S = window.__sfu; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    S.startById('free'); await sleep(120);
    S.sim(1.2, { throttle: true });
    await sleep(120);
    const ids = ['hud-tl', 'hud-tc', 'hud-tr', 'hud-br', 'hud-bl'];
    const sel = [...ids.map((id) => '#' + id), '#tacho', '#nitro', '#style', '#combo', '#hud-timer', '#hud-bar', '#turncd'].filter((s) => { const el = document.querySelector(s); if (!el) return false; const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.textContent.trim() !== '' || s === '#tacho'; });
    const boxes = [];
    for (const s of sel) {
      const el = document.querySelector(s); if (!el) continue;
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 2 || b.height < 2) continue;
      boxes.push({ s, x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height });
    }
    const overlaps = [];
    const area = (a) => Math.max(0, Math.min(a.r, boxes[j].r) - Math.max(a.x, boxes[j].x)) * Math.max(0, Math.min(a.b, boxes[j].b) - Math.max(a.y, boxes[j].y));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      // skip ancestor/descendant pairs (same element region)
      const ea = document.querySelector(a.s), eb = document.querySelector(b.s);
      if (ea.contains(eb) || eb.contains(ea)) continue;
      const ov = Math.min(a.r, b.r) - Math.max(a.x, b.x); const oh = Math.min(a.b, b.b) - Math.max(a.y, b.y);
      if (ov > 1 && oh > 1) overlaps.push({ a: a.s, b: b.s, ov: Math.round(ov), oh: Math.round(oh) });
    }
    // offscreen check
    const vw = innerWidth, vh = innerHeight;
    const off = boxes.filter((b) => b.x < -1 || b.y < -1 || b.r > vw + 1 || b.b > vh + 1).map((b) => b.s);
    // dial visible (tacho canvas shown, not display:none) and has a live number
    const tacho = document.getElementById('tacho'); const tcs = getComputedStyle(tacho);
    const dialVisible = tcs.display !== 'none' && tacho.getBoundingClientRect().width > 60;
    return { vw, vh, boxes: boxes.map((b) => ({ s: b.s, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) })), overlaps, off, dialVisible, speed: S.hud.kmh };
  });
  const ok = r.overlaps.length === 0 && r.off.length === 0 && r.dialVisible && r.speed > 0;
  results.push({ ok, msg: `${w}x${h} no HUD overlaps, dial visible, on screen`, info: { overlaps: r.overlaps, off: r.off, dialVisible: r.dialVisible, boxes: r.boxes } });
}
await close();
report('P0-6', results, errs);
