// Phase 7 story mode screenshots (headless Chromium, index.html from file://, no server).
// Run: npm i --no-save playwright && npx playwright install chromium && node tests/phase7-shots.mjs
// Writes 1280x720 and 390x844 screenshots of the story screen into ../shots/.
// Seeds a mid-story save (chapter 1 cleared, chapter 2 active) so both states are visible.
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(root, 'index.html')).href;
const out = path.resolve(root, '..', 'shots');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(300000);
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

await page.addInitScript(() => {
  try {
    localStorage.setItem('sf-underground-save-v1', JSON.stringify({ v: 1, crew: 'FOGLINE', cash: 12400, respect: 610, rivalsBeaten: 3, earned: { spr_mission: true, jax: true }, best: { spr_mission: 162.4, jax: 171.8 }, rivals: 3 }));
    localStorage.setItem('sf-underground-story-v1', JSON.stringify({ v: 1, seen: { mission: true, chinatown: true }, outro: { mission: true }, bonus: { mission: true } }));
  } catch (e) { /* ignore */ }
});
await page.goto(URL, { waitUntil: 'load' });
for (let i = 0; i < 160; i++) { if (await page.evaluate(() => window.__sfuReady && !!window.SFStory)) break; await page.waitForTimeout(500); }
await page.waitForTimeout(1200);

async function shot(name) { await page.screenshot({ path: path.join(out, name), timeout: 300000 }); console.log('shot', name); }

// ---- desktop 1280x720
await page.click('#btn-story'); await page.waitForTimeout(700);
await shot('story-chapters-1280.png');
await page.evaluate(() => window.SFStory.select(1));
await page.waitForTimeout(500);
await shot('story-chapter2-1280.png');
await page.evaluate(() => document.querySelector('#st-main [data-act="scene"]').click());
await page.waitForTimeout(700);
await shot('story-scene-1280.png');
await page.evaluate(() => document.querySelector('#st-scene [data-scene="skip"]').click());
await page.waitForTimeout(300);
await page.evaluate(() => window.SFStory.setTab('cast'));
await page.waitForTimeout(700);
await shot('story-cast-1280.png');

// ---- mobile 390x844
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(700);
await page.evaluate(() => window.SFStory.setTab('chapters'));
await page.waitForTimeout(600);
await shot('story-chapters-390.png');
await page.evaluate(() => document.querySelector('#st-main [data-act="scene"]').click());
await page.waitForTimeout(700);
await page.evaluate(() => window.SFStory.advance());
await page.waitForTimeout(600);
await shot('story-scene-390.png');
await page.evaluate(() => document.querySelector('#st-scene [data-scene="skip"]').click());
await page.waitForTimeout(300);
await page.evaluate(() => window.SFStory.setTab('cast'));
await page.waitForTimeout(700);
await shot('story-cast-390.png');

console.log('errors', errs.length, errs.slice(0, 4));
await browser.close();
process.exit(errs.length ? 1 : 0);
