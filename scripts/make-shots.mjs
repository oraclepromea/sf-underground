// Captures the README screenshots from the built game (developers only).
// Opens index.html straight from disk (file://), so it also checks that the game runs with no server.
// Usage: npm i --no-save playwright && npx playwright install chromium && node scripts/make-shots.mjs
import { chromium, devices } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOT = path.join(root, 'screenshots') + path.sep;
const URL = pathToFileURL(path.join(root, 'index.html')).href + '?hq';
const launch = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] };

const errors = [];
const watch = (page, tag) => {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
  page.on('pageerror', (e) => { errors.push(`[${tag}] ${e.message}`); console.log('PAGEERROR [' + tag + '] ' + e.message); });
};
const browser = await chromium.launch(launch);

// ------------------------------------------------------------------ desktop
{
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  watch(page, 'desktop');
  page.setDefaultTimeout(300000);
  const jpg = async (name) => { await page.screenshot({ path: SHOT + name + '.jpg', type: 'jpeg', quality: 82 }); console.log('shot ' + name); };
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sfuReady === true, null, { timeout: 480000 });
  await page.waitForTimeout(3000);
  await page.click('#crew-name'); await page.keyboard.type('FOG RUNNERS'); await page.click('#crew-save');
  await page.waitForTimeout(2200);
  await jpg('menu');

  await page.click('#btn-garage');
  await page.waitForTimeout(2500);
  for (const sel of ['[data-key="engine"][data-val="1"]', '[data-key="turbo"][data-val="1"]', '[data-key="spoiler"][data-val="2"]', '[data-paint="cobalt"]', '[data-key="tint"][data-val="2"]', '[data-neon="#00e5ff"]']) {
    await page.click(sel, { timeout: 20000 }); await page.waitForTimeout(600);
  }
  await page.waitForTimeout(2200);
  await jpg('garage');

  await page.click('#garage [data-back="menu"]'); await page.waitForTimeout(1400);
  await page.click('#btn-race'); await page.waitForTimeout(1400);
  await jpg('events');

  await page.click('#event-list .card button');
  await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 20000 });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__sfu.skipCountdown());
  await page.waitForFunction(() => window.__sfu.race?.state === 'run', null, { timeout: 20000 });
  await page.evaluate(() => window.__sfu.sim(5.4, { throttle: true }));
  await page.waitForTimeout(2200);
  await jpg('race');

  // boost moment: flames, speed lines, FOV kick
  await page.evaluate(() => window.__sfu.sim(0.75, { throttle: true, boost: true }));
  await page.waitForTimeout(350);
  await jpg('boost');

  // mid-race upgrade pick: warp to the first gate, the game opens the card pick
  await page.evaluate(() => window.__sfu.warpToNextCp());
  await page.waitForFunction(() => window.__sfu.race?.state === 'pick', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(700);
  await jpg('upgrade');
  await page.evaluate(() => window.__sfu.pickFirst());
  await page.waitForTimeout(900);

  for (let i = 0; i < 16; i++) {
    const r = await page.evaluate(() => ({ scr: window.__sfu.screen, st: window.__sfu.race?.state }));
    if (r.scr !== 'race' || r.st !== 'run') break;
    await page.evaluate(() => { window.__sfu.warpToNextCp(); window.__sfu.sim(0.14, { throttle: true }); });
    await page.waitForTimeout(160);
  }
  await page.waitForTimeout(1800);
  await jpg('results');
  await page.evaluate(() => { const b = [...document.querySelectorAll('#res-buttons .btn')].find((x) => x.textContent === 'HUB'); if (b) b.click(); });
  await page.waitForTimeout(1500);

  // Checkpoint Rush
  await page.evaluate(() => window.__sfu.startById('checkpoint', 'x'));
  await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 15000 });
  await page.evaluate(() => window.__sfu.skipCountdown());
  await page.waitForFunction(() => window.__sfu.race?.state === 'run', null, { timeout: 20000 });
  await page.evaluate(() => { window.__sfu.warpToNextCp(); window.__sfu.sim(0.5, { throttle: true }); window.__sfu.sim(2.2, { throttle: true }); });
  await page.waitForTimeout(2200);
  await jpg('checkpoint');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('#pause-quit'); await page.waitForTimeout(1200);

  // Free Roam near the Chinatown gate
  await page.evaluate(() => window.__sfu.startById('free', 'x'));
  await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 15000 });
  await page.evaluate(() => { const p = window.__sfu.player; p.x = 55; p.z = -232; p.yaw = Math.PI; p.vx = 0; p.vz = -22; window.__sfu.sim(0.02, { throttle: true }); window.__sfu.sim(1.5, { throttle: true }); });
  await page.waitForTimeout(2400);
  await jpg('freeroam');
  await page.close();
}

// ------------------------------------------------------------------ phone
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  watch(page, 'mobile');
  page.setDefaultTimeout(300000);
  const jpg = async (name) => { await page.screenshot({ path: SHOT + name + '.jpg', type: 'jpeg', quality: 82 }); console.log('shot ' + name); };
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sfuReady === true, null, { timeout: 480000 });
  await page.waitForTimeout(2500);
  await jpg('mobile-menu');
  await page.tap('#btn-garage'); await page.waitForTimeout(3500);
  await jpg('mobile-garage');
  await page.tap('#garage [data-back]'); await page.waitForTimeout(1200);
  await page.evaluate(() => window.__sfu.startById('rival', 'dante'));
  await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 20000 });
  await page.evaluate(() => window.__sfu.skipCountdown());
  await page.waitForFunction(() => window.__sfu.race?.state === 'run', null, { timeout: 20000 });
  await page.evaluate(() => window.__sfu.sim(4.5, { throttle: true }));
  await page.waitForTimeout(2400);
  await jpg('mobile-race');
  await ctx.close();
}

await browser.close();
console.log(errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'Screenshots saved. No console errors.');
if (errors.length) process.exit(1);
