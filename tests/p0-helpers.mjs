// Shared helpers for the P0 regression tests. Opens index.html from file:// with no server.
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = process.env.P0_ROOT ? path.resolve(process.env.P0_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function open(viewport = { width: 960, height: 540 }) {
  const url = pathToFileURL(path.join(root, 'index.html')).href;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-dev-shm-usage'] });
  const p = await b.newPage({ viewport });
  p.setDefaultTimeout(180000);
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.goto(url, { waitUntil: 'load' });
  for (let i = 0; i < 120; i++) { if (await p.evaluate(() => window.__sfuReady)) break; await p.waitForTimeout(500); }
  const ready = await p.evaluate(() => !!window.__sfuReady);
  if (!ready) throw new Error('game did not become ready');
  return { b, p, errs, close: async () => { await b.close(); } };
}

export function report(name, results, errs) {
  let fail = 0;
  for (const r of results) { if (!r.ok) fail++; console.log((r.ok ? 'PASS' : 'FAIL'), name, '-', r.msg, r.info !== undefined ? JSON.stringify(r.info) : ''); }
  if (errs && errs.length) { console.log('FAIL', name, '- console/page errors:', errs.slice(0, 6)); fail++; }
  console.log('SUMMARY', name, fail ? 'FAIL' : 'PASS', 'checks', results.length, 'failed', fail);
  if (fail) process.exit(1);
}
