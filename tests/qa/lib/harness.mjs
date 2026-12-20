// Shared harness for the SF Underground QA gate.
// Opens index.html straight from file:// in Chromium (software WebGL) and drives the real game loop
// with a frame pump: requestAnimationFrame callbacks are queued, then run one by one at a fixed step.
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const SHOT_DIR = path.join(ROOT, 'screenshots', 'qa');
export let INDEX_URL = pathToFileURL(path.join(ROOT, 'index.html')).href;
export function setIndexUrl(url) { INDEX_URL = url; }
export const CHROME_ARGS = [
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required', '--no-sandbox',
];

// On a machine without system Chromium libraries, tests/qa/README.md explains how to extract them into
// .qa-libs. When that folder exists, point Chromium and fontconfig at it. CI and normal desktops skip this.
export function useLocalLibsIfPresent() {
  const root = path.join(ROOT, '.qa-libs');
  const lib = path.join(root, 'root', 'usr', 'lib', 'x86_64-linux-gnu');
  if (fs.existsSync(lib)) {
    process.env.LD_LIBRARY_PATH = [lib, path.join(root, 'root', 'lib', 'x86_64-linux-gnu'), process.env.LD_LIBRARY_PATH || ''].filter(Boolean).join(':');
    const fc = path.join(root, 'fonts.conf');
    if (fs.existsSync(fc)) process.env.FONTCONFIG_FILE = fc;
  }
}

// The Playwright headless shell can starve the CDP channel while it paints software frames. Prefer the full
// Chromium build when Playwright has installed it (Linux CI installs both with `npx playwright install chromium`).
function fullChromiumPath() {
  if (process.env.QA_CHROMIUM_PATH && fs.existsSync(process.env.QA_CHROMIUM_PATH)) return process.env.QA_CHROMIUM_PATH;
  if (process.platform !== 'linux') return undefined;
  const homes = [process.env.PLAYWRIGHT_BROWSERS_PATH, path.join(os.homedir(), '.cache', 'ms-playwright'), '/root/.cache/ms-playwright', '/ms-playwright'].filter(Boolean);
  for (const home of homes) {
    if (!fs.existsSync(home)) continue;
    const dirs = fs.readdirSync(home).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
    for (const d of dirs) for (const sub of ['chrome-linux64', 'chrome-linux']) {
      const exe = path.join(home, d, sub, 'chrome');
      if (fs.existsSync(exe)) return exe;
    }
  }
  return undefined;
}

export async function launchBrowser() {
  useLocalLibsIfPresent();
  const executablePath = fullChromiumPath();
  return chromium.launch({ ...(executablePath ? { executablePath } : {}), args: CHROME_ARGS });
}

// Deterministic frame pump + deterministic Math.random (traffic, rivals and street props stay repeatable).
function initScript() {
  let seed = 0x5f55474;
  Math.random = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const raf = { q: [], t: performance.now(), step: 1000 / 60 };
  window.__qaRAF = raf;
  window.requestAnimationFrame = (cb) => { raf.q.push(cb); return raf.q.length; };
  window.cancelAnimationFrame = () => {};
  window.__qaPump = (n = 1, stepMs) => {
    const step = stepMs || raf.step, costs = [];
    for (let i = 0; i < n; i++) {
      const cb = raf.q.shift(); if (!cb) break;
      raf.t += step; const t0 = performance.now(); cb(raf.t); costs.push(performance.now() - t0);
    }
    return costs;
  };
}

export async function openGame(browser, { width = 640, height = 360, quality = 'low', lock = true, mobile = false, urlQuery = '' } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 1, hasTouch: mobile || width < 500, isMobile: mobile || width < 500,
    locale: 'en-US', timezoneId: 'America/Los_Angeles',
  });
  const errors = [];
  const page = await context.newPage();
  page.setDefaultTimeout(300000);
  await page.addInitScript(initScript);
  page.on('pageerror', (e) => errors.push({ kind: 'pageerror', text: e.message }));
  page.on('console', (m) => { if (m.type() === 'error') errors.push({ kind: 'console', text: m.text(), url: (m.location && m.location().url) || '' }); });
  const q = urlQuery || `?q=${quality}${lock ? '&lock' : ''}`;
  const url = INDEX_URL + q;
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 300000 });
  await page.waitForFunction(() => window.__sfuReady === true, null, { polling: 100, timeout: 420000 });
  const bootMs = Date.now() - t0;
  const pageErrors = (from = 0) => errors.slice(from).map((e) => `${e.kind}: ${e.text}${e.url ? ' [' + e.url + ']' : ''}`);
  return { context, page, errors, pageErrors, bootMs, url };
}

export async function pump(page, n = 1, stepMs) {
  return page.evaluate(([n, step]) => window.__qaPump(n, step ?? undefined), [n, stepMs ?? null]);
}

// shot(): save a fixed JPEG for visual review.
export async function shot(page, name) {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const file = path.join(SHOT_DIR, name + '.jpg');
  await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
  return path.relative(ROOT, file).split(path.sep).join('/');
}

export function makeReport() {
  const checks = [];
  const add = (id, status, title, detail, evidence = [], shots = []) => {
    if (!['PASS', 'FAIL', 'SKIP'].includes(status)) throw new Error('status must be PASS, FAIL or SKIP');
    checks.push({ id, status, title, detail, evidence: Array.isArray(evidence) ? evidence : [evidence], shots: Array.isArray(shots) ? shots : [shots].filter(Boolean) });
    console.log(`${status.padEnd(4)} ${id.padEnd(7)} ${title}${detail ? ' - ' + detail : ''}`);
  };
  return { checks, add };
}

export function summarize(checks) {
  const pass = checks.filter((c) => c.status === 'PASS').length, fail = checks.filter((c) => c.status === 'FAIL').length, skip = checks.filter((c) => c.status === 'SKIP').length;
  return { pass, fail, skip, total: checks.length };
}
