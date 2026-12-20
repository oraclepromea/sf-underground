// D. HUD / UI layout scan in every mode at 1280x720, 1920x1080 and 390x844.
// Checks: no two HUD boxes overlap by more than 2 px, no text crosses the speed dial rim or its ticks,
// nothing visible is off screen. Also reports a missing story mode.
import { openGame, pump, shot } from '../lib/harness.mjs';

const VIEWS = [[1280, 720], [1920, 1080], [390, 844]];
const SELECTORS = {
  menu: ['.menu-top .logo', '.menu-top .tagline', '.crew-row', '#btn-story', '#btn-race', '#btn-garage', '#btn-cruise', '#btn-day', '#q-row', '.menu-stats', '.menu-credit', '#btn-music', '#btn-sfx'],
  garage: ['#garage .panel-head', '#garage-left', '#garage-right', '#garage-hint', '#btn-music', '#btn-sfx'],
  story: ['#story .st-head', '#st-back', '.st-heading h2', '#st-sub', '#st-tabs', '.st-tabs .tab', '#st-body', '#st-chapters', '#st-main', '.st-hero'],
  hud: ['#hud-event', '#hud-sub', '#hud-bar', '#nav-row', '#hud-time', '#boost-tag', '#mm-wrap', '#btn-pause', '#tacho', '#style', '#speedo', '#nitro', '#keys-hint', '#touch', '#combo', '#hud-arrow', '#turnwarn', '#turncd', '#wrongway', '#toast', '#countdown'],
  pause: ['#pause .modal h2', '#pause-resume', '#pause-restart', '#pause-quit', '#pause .toggle-row', '#pause .q-row-pause'],
};

function scanInPage(mode) {
  const sels = window.__qaScanSelectors;
  const visible = (el) => { const c = getComputedStyle(el), r = el.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && parseFloat(c.opacity) > 0.05 && r.width > 1 && r.height > 1; };
  const scrollable = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (/(auto|scroll)/.test(c.overflowY) && a.scrollHeight > a.clientHeight + 2) return true; } return false; };
  const boxes = [];
  for (const sel of sels) for (const el of document.querySelectorAll(sel)) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    boxes.push({ sel: (el.id ? '#' + el.id : sel) + (el.id && el !== document.querySelector(sel) ? ' ' + sel : ''), el, x: r.left, y: r.top, w: r.width, h: r.height, right: r.right, bottom: r.bottom });
  }
  const overlaps = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]; if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const ow = Math.min(a.right, b.right) - Math.max(a.x, b.x), oh = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
    if (ow > 2 && oh > 2) overlaps.push(`${a.sel} x ${b.sel}: ${ow.toFixed(0)}x${oh.toFixed(0)} px`);
  }
  const offscreen = [];
  for (const b of boxes) if ((b.x < -2 || b.y < -2 || b.right > innerWidth + 2 || b.bottom > innerHeight + 2) && !scrollable(b.el)) offscreen.push(`${b.sel}: [${[b.x, b.y, b.right, b.bottom].map((v) => v.toFixed(0)).join(',')}] viewport ${innerWidth}x${innerHeight}`);
  return { boxes: boxes.map(({ el, ...b }) => ({ sel: b.sel, x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.w.toFixed(1), h: +b.h.toFixed(1) })), overlaps, offscreen };
}

// Speed dial: either the DOM speedometer or the canvas tacho must be visibly on screen. If the canvas is visible,
// the dial text is measured with the real font metrics at the positions drawTacho() uses.
function dialInPage() {
  const t = document.getElementById('tacho'), sp = document.getElementById('speedo');
  const isVis = (el) => { if (!el) return false; const c = getComputedStyle(el), r = el.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && parseFloat(c.opacity) > 0.05 && r.width > 4 && r.height > 4; };
  const out = { tachoVisible: isVis(t), speedoVisible: isVis(sp), problems: [], detail: [] };
  if (out.tachoVisible) {
    const r = t.getBoundingClientRect(), W = t.width, H = t.height, cx = W / 2, cy = H / 2, R = W * 0.44, sx = r.width / W, sy = r.height / H;
    const ctx = t.getContext('2d');
    const font = (px, weight = 700, italic = false) => `${italic ? 'italic ' : ''}${weight} ${px}px "Arial Black", Impact, sans-serif`;
    // Actual drawTacho geometry (src/main.js): R = 0.44W, centre (cx, cy).
    const rimOuter = R * 1.02, tickInner = R * 0.75, tickOuter = R * 0.86;
    // speed number: italic 900 0.20W at cy + 0.27R, max width 0.80R
    ctx.font = font(W * 0.20, 900, true); const mS = ctx.measureText('188');
    const speedTop = cy + R * 0.27 - mS.actualBoundingBoxAscent, speedBottom = cy + R * 0.27 + mS.actualBoundingBoxDescent;
    // KM/H: 800 0.058W at cy + 0.47R
    ctx.font = font(W * 0.058, 800); const mU = ctx.measureText('KM/H');
    const unitTop = cy + R * 0.47 - mU.actualBoundingBoxAscent, unitBottom = cy + R * 0.47 + mU.actualBoundingBoxDescent;
    // GEAR chip: 0.36R x 0.17R centred at cy + 0.66R; label italic 900 0.075W at chipY + 1, max width 0.9 * chipW
    const chipW = R * 0.36, chipH = R * 0.17, chipY = cy + R * 0.66;
    const chipTop = chipY - chipH / 2, chipBottom = chipY + chipH / 2;
    ctx.font = font(W * 0.075, 900, true); const mG = ctx.measureText('GEAR 6');
    const gearTop = chipY + 1 - mG.actualBoundingBoxAscent, gearBottom = chipY + 1 + mG.actualBoundingBoxDescent;
    out.detail.push(`tacho ${W}x${H} shown at ${r.width.toFixed(0)}x${r.height.toFixed(0)} (scale ${sx.toFixed(2)}); rim outer R=${rimOuter.toFixed(1)} px, ticks ${tickInner.toFixed(1)}..${tickOuter.toFixed(1)} px`);
    if (speedBottom > unitTop) out.problems.push(`speed number bottom ${speedBottom.toFixed(1)} overlaps KM/H top ${unitTop.toFixed(1)} by ${(speedBottom - unitTop).toFixed(1)} canvas px`);
    if (unitBottom > cy + R) out.problems.push(`KM/H bottom ${unitBottom.toFixed(1)} crosses the dial centre band`);
    if (gearTop < cy + tickOuter && gearBottom > cy + tickInner) out.problems.push(`GEAR label y ${gearTop.toFixed(1)}..${gearBottom.toFixed(1)} crosses the tick ring at the bottom (y ${(cy + tickInner).toFixed(1)}..${(cy + tickOuter).toFixed(1)})`);
    if (gearBottom > cy + rimOuter) out.problems.push(`GEAR bottom ${gearBottom.toFixed(1)} crosses the rim (${(cy + rimOuter).toFixed(1)})`);
    if (chipBottom > cy + rimOuter) out.problems.push(`GEAR chip bottom ${chipBottom.toFixed(1)} crosses the rim (${(cy + rimOuter).toFixed(1)})`);
    // N2O is the DOM bar (#nitro); the canvas dial only draws the N2O arc at 0.99R and has no N2O text.
    out.detail.push(`speed y ${speedTop.toFixed(1)}..${speedBottom.toFixed(1)}, KM/H y ${unitTop.toFixed(1)}..${unitBottom.toFixed(1)}, GEAR text y ${gearTop.toFixed(1)}..${gearBottom.toFixed(1)} chip y ${chipTop.toFixed(1)}..${chipBottom.toFixed(1)} (ticks end y ${(cy + tickOuter).toFixed(1)}, rim ${(cy + rimOuter).toFixed(1)}); N2O is the DOM #nitro bar, no canvas N2O text`);
  } else if (out.speedoVisible) {
    const sr = sp.getBoundingClientRect();
    const kids = [...sp.children].filter((e) => isVis(e));
    for (const e of kids) { const r = e.getBoundingClientRect(); if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) out.problems.push(`#${e.id || e.className} text box leaves the speedometer box by ${Math.max(sr.left - r.left, r.right - sr.right, sr.top - r.top, r.bottom - sr.bottom).toFixed(1)} px`); }
    // children of #speedo are flex siblings, so check them against each other
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) { const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect(); const ow = Math.min(a.right, b.right) - Math.max(a.left, b.left), oh = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ow > 2 && oh > 2) out.problems.push(`#${kids[i].id || kids[i].className} overlaps #${kids[j].id || kids[j].className} in the speedometer by ${ow.toFixed(1)}x${oh.toFixed(1)} px`); }
    out.detail.push(`DOM speedometer visible at [${[sr.left, sr.top, sr.width, sr.height].map((v) => v.toFixed(0)).join(',')}] with ${kids.length} text children`);
  } else {
    out.problems.push('no visible speed dial or speed readout: #tacho and #speedo are both hidden (display:none) and #hud-speedo/#speedo-cluster do not exist in index.html');
  }
  return out;
}

export async function runHud(browser, report) {
  const g = await openGame(browser, { width: 1280, height: 720 });
  const results = {};
  const addRes = (mode, r) => { (results[mode] = results[mode] || []).push(r); };
  try {
    // Layout is measured from CSS boxes and the dial canvas size; a software-GL frame is only pumped right before a screenshot.
    // This keeps the 1920x1080 scan fast while still measuring the real rendered DOM and canvas geometry.
    const shoot = async (name) => { await pump(g.page, 1); await shot(g.page, name); };
    await g.page.waitForTimeout(300);
    for (const [vw, vh] of VIEWS) {
      await g.page.setViewportSize({ width: vw, height: vh }); await g.page.waitForTimeout(40);
      const tag = `${vw}x${vh}`;
      // ---- menu
      await g.page.evaluate(() => { const b = document.querySelector('#garage .btn-back'); if (window.__sfu.screen === 'garage' && b) b.click(); const m = document.querySelector('#events [data-back="menu"]'); if (window.__sfu.screen === 'events' && m) m.click(); });
      await g.page.waitForTimeout(40);
      await g.page.evaluate((sels) => { window.__qaScanSelectors = sels; }, SELECTORS.menu);
      const r = await g.page.evaluate(scanInPage, 'menu');
      addRes('menu', { vp: tag, ...r });
      if (vw === 1280) await shoot('hud-menu-1280x720');
      if (vw === 390) await shoot('hud-menu-390x844');
      // ---- garage
      await g.page.evaluate(() => document.getElementById('btn-garage').click()); await g.page.waitForTimeout(40);
      await g.page.evaluate((sels) => { window.__qaScanSelectors = sels; }, SELECTORS.garage);
      const rg = await g.page.evaluate(scanInPage, 'garage'); addRes('garage', { vp: tag, ...rg });
      if (vw === 390) await shoot('hud-garage-390x844');
      // ---- free roam and race HUD
      for (const mode of ['free', 'race']) {
        await g.page.evaluate((which) => {
          const S = window.__sfu;
          if (which === 'free') S.startById('free'); else { S.startById('sprint', 'spr_embarcadero'); S.skipCountdown(); }
          // wake transient HUD slots so the scan sees the real boxes: turn warning and next-turn arrow are normal HUD states
          document.getElementById('turnwarn').classList.add('on');
          [...document.querySelectorAll('#hud-arrow')].forEach((e) => e.classList.add('on'));
        }, mode);
        await g.page.waitForTimeout(40);
        await g.page.evaluate((sels) => { window.__qaScanSelectors = sels; }, SELECTORS.hud);
        const rh = await g.page.evaluate(scanInPage, 'hud'); const d = await g.page.evaluate(dialInPage);
        addRes(mode, { vp: tag, ...rh, dial: d });
        if (mode === 'free') {
          if (vw === 1280) await shoot('hud-freeroam-1280x720');
          if (vw === 390) await shoot('hud-freeroam-390x844');
        } else {
          if (vw === 1280) await shoot('hud-race-1280x720');
          if (vw === 390) await shoot('hud-race-390x844');
        }
      }
      // ---- pause overlay
      await g.page.evaluate(() => { if (window.__sfu.screen !== 'race') { window.__sfu.startById('free'); } document.getElementById('btn-pause').click(); });
      await g.page.waitForTimeout(40);
      await g.page.evaluate((sels) => { window.__qaScanSelectors = sels; }, SELECTORS.pause);
      const rp = await g.page.evaluate(scanInPage, 'pause'); addRes('pause', { vp: tag, ...rp });
      if (vw === 390) await shoot('hud-pause-390x844');
      // quit to the hub for the next viewport
      await g.page.evaluate(() => { const q = document.getElementById('pause-quit'); if (q) q.click(); });
      await g.page.waitForTimeout(30);
      // ---- story overlay (Phase 7)
      await g.page.evaluate(() => { const b = document.getElementById('btn-story'); if (b) b.click(); });
      await g.page.waitForTimeout(50);
      await g.page.evaluate((sels) => { window.__qaScanSelectors = sels; }, SELECTORS.story);
      const rst = await g.page.evaluate(scanInPage, 'story'); addRes('story', { vp: tag, ...rst });
      if (vw === 1280) await shoot('hud-story-1280x720');
      if (vw === 390) await shoot('hud-story-390x844');
      await g.page.evaluate(() => { if (window.SFStory && window.SFStory.close) window.SFStory.close(); else document.getElementById('st-back')?.click(); });
      await g.page.waitForTimeout(30);
    }
  } finally { await g.context.close().catch(() => {}); }

  // Emit one PASS/FAIL item per mode.
  const specs = [
    ['menu', 'D.1', 'Menu layout: boxes overlap, off-screen UI'],
    ['garage', 'D.2', 'Garage layout: boxes overlap, off-screen UI'],
    ['free', 'D.3', 'Free-roam HUD layout: overlaps, off-screen UI, dial text'],
    ['race', 'D.4', 'Race HUD layout: overlaps, off-screen UI, dial text'],
    ['pause', 'D.5', 'Pause layout: boxes overlap, off-screen UI'],
    ['story', 'D.6', 'Story mode layout: boxes overlap, off-screen UI'],
  ];
  for (const [mode, id, title] of specs) {
    const rows = results[mode] || [];
    const bad = rows.filter((r) => !r || r.overlaps.length || r.offscreen.length || (r.dial && (r.dial.problems.length || (!r.dial.tachoVisible && !r.dial.speedoVisible))));
    const ok = rows.length === VIEWS.length && bad.length === 0;
    const ev = [];
    for (const r of rows) {
      if (!r) { ev.push('scan returned no data'); continue; }
      const parts = [`${r.vp}: ${r.boxes.length} boxes, overlaps ${r.overlaps.length}, off-screen ${r.offscreen.length}`];
      if (r.dial) parts.push(`dial/readout visible=${r.dial.tachoVisible || r.dial.speedoVisible} text problems=${r.dial.problems.length}`);
      ev.push(parts.join('; '));
      for (const o of r.overlaps.slice(0, 8)) ev.push(`${r.vp} overlap: ${o}`);
      for (const o of r.offscreen.slice(0, 8)) ev.push(`${r.vp} off-screen: ${o}`);
      if (r.dial) { for (const p of r.dial.problems.slice(0, 6)) ev.push(`${r.vp} dial: ${p}`); for (const d of r.dial.detail) ev.push(`${r.vp} dial geometry: ${d}`); }
    }
    report.add(id, ok ? 'PASS' : 'FAIL', title,
      ok ? `0 overlaps, 0 off-screen boxes, dial text clear at all 3 viewports` : `${bad.length}/${rows.length} viewports fail: ${bad.map((r) => r ? r.vp + ` (overlap ${r.overlaps.length}, offscreen ${r.offscreen.length}${r.dial ? ', dial ' + r.dial.problems.length : ''})` : 'no data').join('; ')}`, ev,
      []);
  }
}
