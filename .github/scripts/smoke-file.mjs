// CI-only smoke check: open the built game straight from file:// with headless Chromium
// (software WebGL through SwiftShader) and fail if the game does not boot or logs any error.
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const url = pathToFileURL(path.join(root, 'index.html')).href + '?hq';
const launch = {
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
};

const errors = [];
const browser = await chromium.launch(launch);
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.setDefaultTimeout(120000);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sfuReady === true, null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => ({
    sfu: !!window.__sfu,
    screen: window.__sfu ? window.__sfu.screen : null,
    canvas: !!document.querySelector('canvas'),
    three: !!window.SFU_THREE,
  }));
  console.log('file:// load:', JSON.stringify(info));
  if (!info.sfu || !info.canvas || !info.three) errors.push('game did not initialize (missing __sfu, canvas or SFU_THREE)');
  if (info.screen !== 'menu') errors.push(`expected menu screen, got ${String(info.screen)}`);
} catch (e) {
  errors.push(`smoke check threw: ${e.message}`);
} finally {
  await browser.close();
}

if (errors.length) {
  console.error('FAIL: the game from file:// had errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('PASS: the game loaded from file:// with zero console errors.');
