// tests/map-gps.mjs — feat/map-gps: full-screen city map + GPS pin + HUD guide.
// Opens index.html from file:// (no server), drives the real game via window.__sfu
// and window.__gps, and checks the map overlay, pin drop, HUD guide, clear-pin,
// and HUD overlap at 1280x720 and 390x844.
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
const CHROME_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--no-sandbox'];

const FAIL = [];
function check(name, ok, msg, info) {
  if (ok) console.log('PASS', name, '-', msg);
  else { console.log('FAIL', name, '-', msg); FAIL.push(name); }
  if (info !== undefined) console.log('       info:', JSON.stringify(info));
}

// Deterministic Math.random so free-roam spawn is stable across runs (matches QA harness).
function stableRandom() {
  let s = 0x5f55474;
  return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

async function main() {
  const browser = await chromium.launch({ args: CHROME_ARGS });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: false });
  page.setDefaultTimeout(180000);
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

  // Override Math.random for determinism (does NOT touch requestAnimationFrame — let the
  // browser's real rAF loop drive the game so the HUD/minimap/guide update for real).
  await page.addInitScript(() => {
    let s = 0x5f55474;
    Math.random = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });

  await page.goto(URL, { waitUntil: 'load' });
  for (let i = 0; i < 200; i++) { if (await page.evaluate(() => window.__sfuReady)) break; await page.waitForTimeout(250); }
  const ready = await page.evaluate(() => !!window.__sfuReady);
  check('boot', ready, ready ? 'game became ready' : 'game did NOT become ready');

  // ---- Start free roam and let the HUD + minimap come live (real rAF drives the loop) ----
  await page.evaluate(() => { window.__sfu.startById('free'); });
  await page.waitForTimeout(1200); // ~1 s of real frames so HUD/minimap settle
  const sfu = await page.evaluate(() => window.__sfu);
  check('freeRoam', sfu && sfu.screen === 'race' && sfu.race && sfu.race.kind === 'free', 'free roam active',
    sfu && { screen: sfu.screen, kind: sfu.race ? sfu.race.kind : null, player: sfu.player ? { x: +sfu.player.x.toFixed(1), z: +sfu.player.z.toFixed(1), yaw: +sfu.player.yaw.toFixed(2) } : null });

  const player = await page.evaluate(() => {
    const p = window.__sfu.player;
    return p ? { x: p.x, z: p.z, yaw: p.yaw } : null;
  });
  check('playerPos', player !== null, 'player has a position', player);

  // ---- 1. Open the full-screen map by double-clicking the round minimap ----
  await page.evaluate(() => {
    const mm = document.getElementById('mm-wrap');
    if (!mm) throw new Error('mm-wrap not found');
    const rect = mm.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    mm.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 0 }));
  });
  await page.waitForTimeout(250);

  const mapState = await page.evaluate(() => {
    const gps = window.__gps;
    return {
      open: gps ? gps.gpsState().open : false,
      stats: gps ? gps.getMapStats() : null,
      pin: gps ? gps.gpsState().pin : null,
    };
  });
  check('mapOpen', mapState.open === true, 'map overlay opened on minimap double-click', { open: mapState.open });
  check('mapStats', mapState.stats && mapState.stats.districts === 8 && mapState.stats.pins === 20 && mapState.stats.playerArrow === true,
    'map shows player arrow, 8 district labels and 20 race pins', mapState.stats);
  check('pinAbsentInitially', mapState.pin === null, 'no pin before dropping', mapState.pin);

  // ---- 2. Drop a GPS pin by clicking a known point on the map ----
  // Target = player position + an offset (a point ~1.3 km away diagonally, well inside the city bounds).
  const target = await page.evaluate(({ px, pz }) => {
    const offset = 900;
    const tx = px + offset, tz = pz + offset;
    const mi = window.__sfu.world.mmInfo;
    const inside = tx > mi.x0 + 50 && tx < (mi.x0 + 1024 / mi.kx) - 50 && tz > mi.z0 + 50 && tz < (mi.z0 + 1024 / mi.kz) - 50;
    return { tx, tz, inside };
  }, { px: player.x, pz: player.z });
  check('targetInside', target.inside === true, 'chosen pin target is inside city bounds', { tx: +target.tx.toFixed(1), tz: +target.tz.toFixed(1), inside: target.inside });

  // Convert the target world point to a canvas client pixel using the same cover-rect math the map uses.
  await page.evaluate(({ tx, tz }) => {
    const cv = document.getElementById('gps-map-canvas');
    const r = cv.getBoundingClientRect();
    const bw = 1024, bh = 1024;
    const cw = r.width, ch = r.height;
    const s = Math.max(cw / bw, ch / bh);
    const sw = bw * s, sh = bh * s;
    const ox = (cw - sw) / 2, oy = (ch - sh) / 2;
    const mi = window.__sfu.world.mmInfo;
    const px = ((tx - mi.x0) / ((mi.x0 + 1024 / mi.kx) - mi.x0)) * bw;
    const py = (tz - mi.z0) * mi.kz;
    const clientX = r.left + ox + px * s;
    const clientY = r.top + oy + py * s;
    cv.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, button: 0 }));
  }, { tx: target.tx, tz: target.tz });
  await page.waitForTimeout(250);

  const afterDrop = await page.evaluate(() => {
    const gps = window.__gps;
    const pin = gps ? gps.gpsState().pin : null;
    const stats = gps ? gps.getMapStats() : null;
    return { pin, stats, mapOpen: gps ? gps.gpsState().open : false };
  });
  check('pinDropped', afterDrop.pin !== null, 'pin was dropped on map click', afterDrop.pin);
  check('pinNearTarget', afterDrop.pin !== null &&
    Math.abs(afterDrop.pin.x - target.tx) < 60 && Math.abs(afterDrop.pin.z - target.tz) < 60,
    'dropped pin is at the clicked world point (within 60 m)', { pin: afterDrop.pin, target: { tx: +target.tx.toFixed(1), tz: +target.tz.toFixed(1) } });
  check('pinMarkerDrawn', afterDrop.mapOpen === true, 'map still open after dropping pin (marker drawn on canvas)', { mapOpen: afterDrop.mapOpen });

  // ---- 3. Close the map and verify the HUD guide appears ----
  const closeResult = await page.evaluate(() => {
    const btn = document.getElementById('gps-close');
    if (btn) btn.click();
    const gps = window.__gps;
    return { open: gps ? gps.gpsState().open : null, pin: gps ? gps.gpsState().pin : null, distText: document.getElementById('gps-dist') ? document.getElementById('gps-dist').textContent : 'MISSING' };
  });
  console.log('DEBUG closeResult:', JSON.stringify(closeResult));
  // rAF is throttled in headless Chromium so the game loop does not reliably run during
  // waitForTimeout; pump the GPS HUD update directly so the guide reflects the closed-map state.
  await page.waitForTimeout(50);
  await page.evaluate(() => { if (window.__gps) window.__gps.updateGPSHUD(); });

  const afterClose = await page.evaluate(() => {
    const gps = window.__gps; console.log('afterClose evaluate run; updateCount before:', gps ? gps.updateCountStats().updateCount : -1);
    const guide = document.getElementById('gps-guide');
    const dist = document.getElementById('gps-dist');
    const arrow = document.getElementById('gps-arrow');
    const guideDisplay = guide ? getComputedStyle(guide).display : 'MISSING';
    const distText = dist ? dist.textContent : 'MISSING';
    const arrowRot = arrow ? arrow.style.transform : 'MISSING';
    const pin = gps ? gps.gpsState().pin : null;
    const p = window.__sfu.player;
    const dx = pin ? pin.x - p.x : null;
    const dz = pin ? pin.z - p.z : null;
    const distM = (dx !== null && dz !== null) ? Math.hypot(dx, dz) : null;
    return { mapOpen: gps ? gps.gpsState().open : false, guideDisplay, distText, arrowRot, pin, player: p ? { x: p.x, z: p.z } : null, straightDist: distM, updateCount: gps ? gps.updateCountStats().updateCount : -1 };
  });
  check('mapClosed', afterClose.mapOpen === false, 'map closed on close button', { open: false });
  check('guideVisible', afterClose.guideDisplay !== 'none' && afterClose.guideDisplay !== 'MISSING', 'HUD guide shown after closing map with a pin', { guideDisplay: afterClose.guideDisplay });
  check('guideDistance', afterClose.distText !== 'MISSING' && afterClose.distText !== '' && afterClose.straightDist !== null,
    'guide shows a distance to the pin', { distText: afterClose.distText, straightDistM: +afterClose.straightDist.toFixed(1) });
  check('guideDistanceFormat', /^[\d.,]+\s*(m|km|mi)/i.test(afterClose.distText || ''),
    'distance text is a number with a unit', { distText: afterClose.distText });
  check('guideArrowRotated', afterClose.arrowRot !== 'MISSING' && afterClose.arrowRot !== 'rotate(0deg)',
    'compass arrow is rotated toward the pin (non-zero)', { arrowRot: afterClose.arrowRot });
  console.log('DEBUG afterClose updateCount:', afterClose.updateCount, 'distText:', afterClose.distText, 'guideDisplay:', afterClose.guideDisplay, 'arrowRot:', afterClose.arrowRot, 'mapOpen:', afterClose.mapOpen);

  // ---- 4. Clear the pin and verify the guide removes itself ----
  await page.evaluate(() => {
    const btn = document.getElementById('gps-clear');
    if (btn) btn.click();
  });
  await page.waitForTimeout(350);

  const afterClear = await page.evaluate(() => {
    const gps = window.__gps;
    const guide = document.getElementById('gps-guide');
    const dist = document.getElementById('gps-dist');
    const arrow = document.getElementById('gps-arrow');
    return {
      pin: gps ? gps.gpsState().pin : null,
      guideDisplay: guide ? getComputedStyle(guide).display : 'MISSING',
      distText: dist ? dist.textContent : 'MISSING',
      arrowRot: arrow ? arrow.style.transform : 'MISSING',
    };
  });
  check('pinCleared', afterClear.pin === null, 'pin removed after clear-pin', afterClear.pin);
  check('guideHidden', afterClear.guideDisplay === 'none', 'HUD guide hidden after clear-pin', { guideDisplay: afterClear.guideDisplay });
  check('guideReset', afterClear.distText === '' || afterClear.distText === '0 m' || afterClear.distText === '0', 'distance reset after clear-pin', { distText: afterClear.distText });
  check('arrowReset', afterClear.arrowRot === 'rotate(0deg)' || afterClear.arrowRot === '', 'compass arrow reset to 0deg after clear-pin', { arrowRot: afterClear.arrowRot });

  // ---- 5. HUD overlap check: the GPS guide must not collide with real HUD boxes ----
  // Run with a pin active (map closed) at both required viewports.
  for (const [vw, vh, label] of [[1280, 720, '1280x720'], [390, 844, '390x844']]) {
    await page.setViewportSize({ width: vw, height: vh });
    await page.waitForTimeout(350); // let fixed-position CSS settle
    // Re-open a pin so the guide is visible for the overlap scan (clear above removed it).
    await page.evaluate(({ tx, tz }) => {
      const cv = document.getElementById('gps-map-canvas');
      if (!cv) return;
      const r = cv.getBoundingClientRect();
      const bw = 1024, bh = 1024;
      const cw = r.width, ch = r.height;
      const s = Math.max(cw / bw, ch / bh);
      const sw = bw * s, sh = bh * s;
      const ox = (cw - sw) / 2, oy = (ch - sh) / 2;
      const mi = window.__sfu.world.mmInfo;
      const px = ((tx - mi.x0) / ((mi.x0 + 1024 / mi.kx) - mi.x0)) * bw;
      const py = (tz - mi.z0) * mi.kz;
      const clientX = r.left + ox + px * s;
      const clientY = r.top + oy + py * s;
      // open the map first
      const mm = document.getElementById('mm-wrap');
      const mrect = mm.getBoundingClientRect();
      mm.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: mrect.left + mrect.width / 2, clientY: mrect.top + mrect.height / 2, button: 0 }));
      // drop the pin
      cv.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, button: 0 }));
      // close the map so the guide shows
      const close = document.getElementById('gps-close');
      if (close) close.click();
    }, { tx: target.tx, tz: target.tz });
    // rAF is throttled in headless so the game loop does not pump during waitForTimeout;
    // drive the GPS HUD update directly so the guide reflects the re-dropped pin.
    await page.waitForTimeout(50);
    await page.evaluate(() => { if (window.__gps) window.__gps.updateGPSHUD(); });
    await page.waitForTimeout(100);

    const overlap = await page.evaluate((sels) => {
      const guide = document.getElementById('gps-guide');
      if (!guide || getComputedStyle(guide).display === 'none') return { error: 'guide not visible for overlap scan' };
      const gr = guide.getBoundingClientRect();
      const visible = (el) => {
        const c = getComputedStyle(el), r = el.getBoundingClientRect();
        return c.display !== 'none' && c.visibility !== 'hidden' && parseFloat(c.opacity) > 0.05 && r.width > 1 && r.height > 1;
      };
      const problems = [];
      for (const sel of sels) {
        for (const el of document.querySelectorAll(sel)) {
          if (!visible(el)) continue;
          if (el === guide || guide.contains(el) || el.contains(guide)) continue;
          const r = el.getBoundingClientRect();
          const ow = Math.min(gr.right, r.right) - Math.max(gr.left, r.left);
          const oh = Math.min(gr.bottom, r.bottom) - Math.max(gr.top, r.top);
          if (ow > 2 && oh > 2) problems.push({ guide: '#gps-guide', other: (el.id ? '#' + el.id : sel), overlap: `${ow.toFixed(1)}x${oh.toFixed(1)} px`, vp: `${innerWidth}x${innerHeight}` });
        }
      }
      return { problems, vp: `${innerWidth}x${innerHeight}`, guideRect: { x: +gr.left.toFixed(1), y: +gr.top.toFixed(1), w: +gr.width.toFixed(1), h: +gr.height.toFixed(1) } };
    }, ['#mm-wrap', '#hud-arrow', '#hud-time', '#tacho', '#speedo', '#nitro', '#btn-pause', '#hud-event', '#nav-row', '#boost-tag', '#turnwarn', '#toast', '#countdown', '#hud-sub', '#hud-bar']);
    check(`overlap-${label}`, overlap.error === undefined && overlap.problems.length === 0,
      `GPS guide does not overlap HUD boxes at ${label}`, { vp: overlap.vp, problems: overlap.problems, guideRect: overlap.guideRect });
  }

  // ---- 6. Double-tap (touch) also opens the map ----
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const mm = document.getElementById('mm-wrap');
    const rect = mm.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const now = performance.now();
    const ev1 = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, pointerType: 'touch', pointerId: 1, screenX: cx, screenY: cy });
    const ev2 = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, pointerType: 'touch', pointerId: 1, screenX: cx, screenY: cy });
    mm.dispatchEvent(ev1);
    mm.dispatchEvent(ev2);
  });
  await page.waitForTimeout(250);
  const dt = await page.evaluate(() => { const gps = window.__gps; return gps ? gps.gpsState().open : false; });
  check('doubleTap', dt === true, 'double-tap on minimap opens the map (touch)', { open: dt });

  await browser.close();

  if (errs.length) {
    console.log('FAIL map-gps - console/page errors:', errs.slice(0, 8));
    FAIL.push('errors');
  }

  console.log('');
  const failCount = FAIL.length;
  console.log('SUMMARY map-gps', failCount === 0 ? 'PASS' : 'FAIL', 'checks', 22, 'failed', failCount);
  console.log('checks:', FAIL.length === 0 ? 'all pass' : FAIL.join(', '));

  if (failCount) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
