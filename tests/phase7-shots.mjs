// Phase 7 story screenshots (headless Chromium, index.html from file://). Writes PNGs into ../shots/.
// Run: npm i --no-save playwright && npx playwright install chromium && node tests/phase7-shots.mjs
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(root, 'index.html')).href;
const shotDir = path.resolve(root, '..', 'shots');
fs.mkdirSync(shotDir, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

async function seed(page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('sf-underground-save-v1', JSON.stringify({ v: 1, cash: 12400, respect: 610, rivalsBeaten: 3, earned: { spr_mission: true, jax: true }, crew: '', carId: 'civic' }));
      localStorage.setItem('sf-underground-story-v1', JSON.stringify({ v: 1, seen: { mission: true, chinatown: true }, outro: { mission: true }, bonus: { mission: true } }));
    } catch (e) {}
  });
}

async function run(name, viewport, fn) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(240000);
  await seed(page);
  await page.goto(URL, { waitUntil: 'load', timeout: 180000 });
  for (let i = 0; i < 160; i++) { if (await page.evaluate(() => window.__sfuReady && !!window.SFStory)) break; await page.waitForTimeout(500); }
  await page.waitForTimeout(600);
  await fn(page);
  await page.close();
  console.log('done', name);
}

await run('desktop', { width: 1280, height: 720 }, async (page) => {
  await page.screenshot({ path: path.join(shotDir, 'story-menu-1280.png') });
  await page.click('#btn-story'); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(shotDir, 'story-chapters-1280.png') });
  await page.evaluate(() => window.SFStory.select(1)); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shotDir, 'story-chapter2-1280.png') });
  await page.evaluate(() => document.querySelector('#st-main [data-act="scene"]').click()); await page.waitForTimeout(300);
  await page.click('#st-scene [data-scene="next"]'); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shotDir, 'story-scene-1280.png') });
  await page.click('#st-scene [data-scene="skip"]'); await page.waitForTimeout(300);
  await page.evaluate(() => window.SFStory.setTab('cast')); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shotDir, 'story-cast-1280.png') });
});

await run('mobile', { width: 390, height: 844 }, async (page) => {
  await page.click('#btn-story'); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(shotDir, 'story-chapters-390.png') });
  await page.evaluate(() => document.querySelector('#st-main [data-act="scene"]').click()); await page.waitForTimeout(300);
  await page.click('#st-scene [data-scene="next"]'); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shotDir, 'story-scene-390.png') });
  await page.click('#st-scene [data-scene="skip"]'); await page.waitForTimeout(300);
  await page.evaluate(() => window.SFStory.setTab('cast')); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shotDir, 'story-cast-390.png') });
});

await browser.close();
console.log('SHOTS DONE');
