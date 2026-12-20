// Phase 4 rendering checks + screenshots.
// Run: npm i --no-save playwright && npx playwright install chromium && node tests/phase4-render.mjs
// Opens index.html straight from file:// (no server). Uses ?q=medium&lock so the software GL
// renderer keeps every effect on for the screenshots; frame cost is also sampled per quality.
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOT = path.join(root, 'screenshots') + path.sep;
const base = pathToFileURL(path.join(root, 'index.html')).href;
const launch = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required','--no-sandbox','--disable-dev-shm-usage'] };
const errors = [];
const watch = (page, tag) => {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
};
const browser = await chromium.launch(launch);
const page = await browser.newPage({ viewport: { width: 1024, height: 576 } });
watch(page, 'desktop');
page.setDefaultTimeout(240000);
const waitFn = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 200000, polling: 400 });
const jpg = (name) => page.screenshot({ path: SHOT + name + '.jpg', type: 'jpeg', quality: 84 });
const waitReady = async () => { await waitFn(() => window.__sfuReady === true); await page.waitForTimeout(2500); };

await page.goto(base + '?q=medium&lock', { waitUntil: 'load' });
await waitReady();
console.log('boot state', JSON.stringify(await page.evaluate(() => window.__sfu.fx.state)));
console.log('gpu', await page.evaluate(() => window.__sfu.fx.gpu));
await jpg('phase4-menu-night');

// day menu
await page.evaluate(() => window.__sfu.setDay(true));
await page.waitForTimeout(2600);
await jpg('phase4-menu-day');
await page.evaluate(() => window.__sfu.setDay(false));
await page.waitForTimeout(1600);

// night race
const startRace = async (kind, id) => {
  await page.evaluate(([k, i]) => window.__sfu.startById(k, i), [kind, id]);
  await waitFn(() => window.__sfu.screen === 'race');
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__sfu.skipCountdown());
  await waitFn(() => window.__sfu.race?.state === 'run');
};
await startRace('sprint', 'spr_embarcadero');
await page.evaluate(() => { window.__sfu.placeOnRoute(45, 24); window.__sfu.sim(1.0, { throttle: true }); });
await page.waitForTimeout(2400);
await jpg('phase4-race-night');

// high speed blur sample
await page.evaluate(() => { window.__sfu.placeOnRoute(60, 42); window.__sfu.sim(0.5, { throttle: true, boost: true }); });
await page.keyboard.down('ArrowUp'); await page.keyboard.down('Shift');
await page.waitForTimeout(1800);
await jpg('phase4-race-speed');
await page.keyboard.up('ArrowUp'); await page.keyboard.up('Shift');

// day race (same session, Market/Mission)
await page.evaluate(() => window.__sfu.setDay(true));
await startRace('sprint', 'spr_mission');
await page.evaluate(() => { window.__sfu.placeOnRoute(30, 22); window.__sfu.sim(1.2, { throttle: true }); });
await page.waitForTimeout(2400);
await jpg('phase4-race-day');

// garage day/night
await page.evaluate(() => window.__sfu.setDay(false));
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await page.click('#pause-quit'); await page.waitForTimeout(1200);
await page.click('#btn-garage'); await page.waitForTimeout(2400);
await jpg('phase4-garage');
await page.click('#garage [data-back="menu"]'); await page.waitForTimeout(1000);

// ---------- frame cost per quality (software GL: relative cost only)
const cost = await page.evaluate(async () => {
  const S = window.__sfu, fx = S.fx, out = {};
  const gl = fx.renderer.getContext();
  for (const q of ['low', 'medium', 'high']) {
    fx.setQuality(q, false);
    await new Promise((r) => setTimeout(r, 250));
    fx.render(0.016, performance.now() / 1000, 0.5); gl.finish();
    const t0 = performance.now();
    fx.render(0.016, performance.now() / 1000, 0.5); gl.finish();
    const ms = performance.now() - t0;
    out[q] = { ms: +ms.toFixed(0), state: fx.state };
  }
  return out;
});
console.log('FRAME COST (SwiftShader software GL, CPU+GL submit):', JSON.stringify(cost));

// ---------- quality persistence + buttons
const persist = await page.evaluate(() => ({ key: localStorage.getItem('sfu-render-quality-v1') }));
console.log('saved before click:', JSON.stringify(persist));
await page.click('#q-row [data-quality="high"]');
await page.waitForTimeout(400);
const afterClick = await page.evaluate(() => ({ saved: localStorage.getItem('sfu-render-quality-v1'), state: window.__sfu.fx.state, onBtn: document.querySelector('#q-row .q-btn.on')?.dataset.quality }));
console.log('after HIGH click:', JSON.stringify(afterClick));
// reload without ?q= so the saved setting (not the URL) decides the quality
await page.goto(base + '?lock', { waitUntil: 'load' });
await waitReady();
const afterReload = await page.evaluate(() => ({ saved: localStorage.getItem('sfu-render-quality-v1'), state: window.__sfu.fx.state, lvl: window.__sfu.quality, onBtn: document.querySelector('#q-row .q-btn.on')?.dataset.quality }));
console.log('after reload:', JSON.stringify(afterReload));
await page.click('#q-row [data-quality="low"]');
await page.waitForTimeout(2200);
await jpg('phase4-menu-low');
await page.click('#q-row [data-quality="medium"]');
await page.waitForTimeout(300);
const finalState = await page.evaluate(() => ({ saved: localStorage.getItem('sfu-render-quality-v1'), state: window.__sfu.fx.state }));

// checks
const checks = {
  persistedHigh: afterReload.saved === 'high' && afterReload.state.quality === 'high' && afterReload.state.dprCap === 2.0 && afterReload.lvl === 2,
  onBtn: afterReload.onBtn === 'high',
  lowCheaper: cost.low.ms < cost.high.ms,
  levels: cost.low.state.ao === false && cost.low.state.bloom === false && cost.low.state.smaa === false && cost.low.state.shadows === 1024 && cost.medium.state.ao && cost.medium.state.bloom && cost.medium.state.smaa && cost.medium.state.shadows === 2048 && cost.high.state.ao && cost.high.state.shadows === 2048,
  resetMedium: finalState.state.quality === 'medium',
  noErrors: errors.length === 0,
};
console.log('CHECKS', JSON.stringify(checks));
console.log('final saved', JSON.stringify(finalState));
await browser.close();
if (errors.length) console.log('CONSOLE ERRORS:\n' + errors.join('\n'));
const ok = Object.values(checks).every(Boolean);
console.log(ok ? 'PHASE 4 RENDER: PASS' : 'PHASE 4 RENDER: FAIL');
process.exit(ok ? 0 : 1);
