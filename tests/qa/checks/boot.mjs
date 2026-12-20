// A. Boot checks: file:// loads with zero console/page errors at three viewports, menu + loading + garage work,
// and every car loads its real GLB (no procedural fallback).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, openGame, pump, shot } from '../lib/harness.mjs';

// What the owner expects each car name to drive: car id -> manifest model key.
export const EXPECTED_MODELS = {
  kite: 'hot-hatchback', kaze: 'sports-coupe', bayline: 'muscle-coupe', aurelia: 'sport-sedan', rivian: 'off-roader',
  vortex: 'grand-tourer', tesla: 'electric-fastback', phantom: 'aventador', ferrari: 'supercar',
};

// Owner GLB models and their public/models/cars/data/<key>.js scripts are kept in the owner's Mac folder and
// are not part of this public repo. A repo-only checkout must SKIP the GLB checks, not fail them.
function inspectModelAssets(manifest) {
  const keys = [...new Set(Object.values(manifest.cars || {}))];
  const missingGlb = [], missingData = [];
  for (const key of keys) {
    const file = manifest.models && manifest.models[key] && manifest.models[key].file;
    if (!file || !fs.existsSync(path.join(ROOT, 'public/models/cars', file))) missingGlb.push(key);
    if (!fs.existsSync(path.join(ROOT, 'public/models/cars/data', key + '.js'))) missingData.push(key);
  }
  const complete = missingGlb.length === 0 && missingData.length === 0;
  const note = complete ? '' : `repo-only checkout: ${keys.length - missingGlb.length}/${keys.length} GLB files and ${keys.length - missingData.length}/${keys.length} data scripts present`;
  return { keys, missingGlb, missingData, complete, note };
}
// Expected missing-model 404s: only these are ignored in a repo-only checkout. Any other console/page error still fails.
function isExpectedModelLoadError(err, assets) {
  if (assets.complete) return false;
  return /ERR_FILE_NOT_FOUND|Failed to load resource|model data/i.test(err) && /models\/cars\/(data\/[^\s\]]+\.js|[^\s\]]+\.glb)/.test(err);
}

export async function runBoot(browser, report) {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/models/cars/manifest.json'), 'utf8'));
  const assets = inspectModelAssets(manifest);
  const viewports = [
    { id: 'A.1', w: 1280, h: 720, name: '1280x720' },
    { id: 'A.2', w: 1920, h: 1080, name: '1920x1080' },
    { id: 'A.3', w: 390, h: 844, name: '390x844' },
  ];
  const bootRows = [];
  for (const v of viewports) {
    let g;
    try {
      g = await openGame(browser, { width: v.w, height: v.h, quality: 'low', lock: true });
      await pump(g.page, 2);
      await g.page.waitForTimeout(350); // the loading screen closes with a 200 ms timer
      const state = await g.page.evaluate(() => {
        const cs = (id) => getComputedStyle(document.getElementById(id));
        const menu = document.getElementById('menu'), load = document.getElementById('loading');
        return {
          screen: window.__sfu.screen, ready: window.__sfuReady, canvas: !!document.querySelector('canvas'),
          three: !!window.SFU_THREE, loadingHidden: load.classList.contains('hidden') || cs('loading').display === 'none',
          menuVisible: !menu.classList.contains('hidden') && cs('menu').display !== 'none',
          menuRect: (() => { const r = menu.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })(),
          errors: [], frames: window.__sfu.qa.frames,
        };
      });
      const rawErrs = g.pageErrors();
      const expectedErrs = rawErrs.filter((e) => isExpectedModelLoadError(e, assets));
      const errs = rawErrs.filter((e) => !expectedErrs.includes(e));
      state.errors = errs;
      const bootWorks = state.ready && state.canvas && state.three && state.screen === 'menu' && state.menuVisible && state.loadingHidden;
      const status = !bootWorks || errs.length > 0 ? 'FAIL' : (!assets.complete ? 'SKIP' : 'PASS');
      const ok = status === 'PASS';
      bootRows.push({ ...v, ok, status, state, bootMs: g.bootMs });
      report.add(v.id, status, `Boot from file:// at ${v.name}`,
        ok ? `menu ready in ${g.bootMs} ms, 0 errors`
          : status === 'SKIP' ? `boot ok in ${g.bootMs} ms, 0 real errors; SKIPPED GLB note - ${assets.note}; ${expectedErrs.length} expected missing-model 404s ignored`
            : `${errs.length} errors, screen=${state.screen}, loadingHidden=${state.loadingHidden}, menuVisible=${state.menuVisible}, bootWorks=${bootWorks}`,
        [`viewport ${v.w}x${v.h}`, `screen=${state.screen}`, `loadingHidden=${state.loadingHidden}`, `menuVisible=${state.menuVisible}`, `rendered frames=${state.frames}`,
          ...(expectedErrs.length ? [`expected missing-model 404s ignored (${expectedErrs.length}): ${expectedErrs.slice(0, 3).join(' | ')}`] : []),
          `console/page errors (${errs.length}): ${errs.slice(0, 12).join(' | ') || 'none'}`]);
    } catch (e) {
      bootRows.push({ ...v, ok: false, error: e.message });
      report.add(v.id, 'FAIL', `Boot from file:// at ${v.name}`, `boot threw: ${e.message}`, [`viewport ${v.w}x${v.h}`]);
    } finally { if (g) await g.context.close().catch(() => {}); }
  }

  // A.4 menu loads and the loading screen closes (all three viewports)
  const menuOk = bootRows.length === 3 && bootRows.every((r) => r.state && r.state.menuVisible && r.state.loadingHidden && r.state.screen === 'menu');
  report.add('A.4', menuOk ? 'PASS' : 'FAIL', 'Menu loads and the loading screen closes',
    menuOk ? 'menu visible and loading hidden at all 3 viewports' : 'menu/loading state failed at one or more viewports',
    bootRows.map((r) => `${r.name}: ${r.error || `screen=${r.state.screen} menuVisible=${r.state.menuVisible} loadingHidden=${r.state.loadingHidden}`}`));

  // A.5 garage opens + A.6 every car GLB loads without procedural fallback
  const g = await openGame(browser, { width: 640, height: 360, quality: 'low', lock: true });
  try {
    await pump(g.page, 2);
    await g.page.click('#btn-garage');
    await pump(g.page, 1);
    const garage = await g.page.evaluate(() => ({ screen: window.__sfu.screen, hidden: document.getElementById('garage').classList.contains('hidden'), title: document.querySelector('#garage-left .car-name')?.textContent || '' }));
    const garageOk = garage.screen === 'garage' && !garage.hidden;
    const garageShot = await shot(g.page, 'boot-garage-open');
    report.add('A.5', garageOk ? 'PASS' : 'FAIL', 'Garage opens from the menu', garageOk ? `garage screen shown (${garage.title})` : `screen=${garage.screen} hidden=${garage.hidden}`, [`screen=${garage.screen}`, `car=${garage.title}`], garageShot);

    // cycle all cars through the showroom; a real GLB swap is logged in window.__sfuModelBuilds as "<carId>:<modelKey>".
    const cars = await g.page.evaluate(() => window.__sfu.CARS.map((c) => ({ id: c.id, name: c.name })));
    if (!assets.complete) {
      const rows = cars.map((c) => ({ id: c.id, name: c.name, key: manifest.cars[c.id] || null }));
      report.add('A.6', 'SKIP', 'Every car loads its real GLB with no procedural fallback',
        `SKIPPED: ${assets.note}. GLB loading cannot be checked from a repo-only checkout.`,
        [`missing GLB files (${assets.missingGlb.length}): ${assets.missingGlb.join(', ') || 'none'}`, `missing data scripts (${assets.missingData.length}): ${assets.missingData.join(', ') || 'none'}`,
          ...rows.map((r) => `${r.id} (${r.name}) -> ${r.key}: not checked (model assets absent)`)]);
      // A.7 car names match their expected model keys in the manifest.
      const badMap = cars.filter((c) => manifest.cars[c.id] !== EXPECTED_MODELS[c.id] || !manifest.models[EXPECTED_MODELS[c.id]]);
      report.add('A.7', badMap.length === 0 ? 'PASS' : 'FAIL', 'Car names map to the correct model in the manifest',
        badMap.length === 0 ? `all ${cars.length} cars map to their expected models` : `${badMap.length} cars map to the wrong model`,
        cars.map((c) => `${c.name}: ${manifest.cars[c.id] || 'none'}${manifest.cars[c.id] === EXPECTED_MODELS[c.id] ? '' : ' (expected ' + EXPECTED_MODELS[c.id] + ')'}`));
      return { cars: rows };
    }
    const rows = [];
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (i > 0) { await g.page.click('#car-next'); await pump(g.page, 1); }
      const key = manifest.cars[c.id];
      const dataFile = key ? `public/models/cars/data/${key}.js` : '';
      const glbFile = key && manifest.models[key] ? `public/models/cars/${manifest.models[key].file}` : '';
      const dataExists = !!dataFile && fs.existsSync(path.join(ROOT, dataFile));
      const glbExists = !!glbFile && fs.existsSync(path.join(ROOT, glbFile));
      let built = false;
      if (dataExists && glbExists) {
        try {
          await g.page.waitForFunction(([id]) => Array.isArray(window.__sfuModelBuilds) && window.__sfuModelBuilds.some((s) => s.startsWith(id + ':')), [c.id], { polling: 100, timeout: 8000 });
          built = true;
        } catch (e) { built = false; }
      }
      const visGlb = await g.page.evaluate(() => !!(window.__sfu.visApi && window.__sfu.visApi.glb));
      const title = await g.page.evaluate(() => document.querySelector('#garage-left .car-name')?.textContent || '');
      rows.push({ id: c.id, name: c.name, shownName: title, key, built, visGlb, dataFile, dataExists, glbFile, glbExists });
    }
    const loaded = rows.filter((r) => r.built && r.visGlb);
    const ok = rows.length === cars.length && loaded.length === rows.length;
    report.add('A.6', ok ? 'PASS' : 'FAIL', 'Every car loads its real GLB with no procedural fallback',
      ok ? `${loaded.length}/${rows.length} cars swapped in their GLB model` : `${loaded.length}/${rows.length} cars loaded a real GLB; ${rows.length - loaded.length} failed to load or fell back to the procedural body`,
      rows.map((r) => r.id + ' (' + (r.shownName || r.name) + ') -> ' + r.key + ': ' + (r.built && r.visGlb ? 'GLB loaded' : 'FAIL (GLB ' + (r.glbExists ? 'present' : 'MISSING') + ', data ' + (r.dataExists ? 'present' : 'MISSING') + ', built=' + r.built + ', vis.glb=' + r.visGlb + ')')));
    // A.7 car names match their expected model keys in the manifest.
    const badMap = cars.filter((c) => manifest.cars[c.id] !== EXPECTED_MODELS[c.id] || !manifest.models[EXPECTED_MODELS[c.id]]);
    report.add('A.7', badMap.length === 0 ? 'PASS' : 'FAIL', 'Car names map to the correct model in the manifest',
      badMap.length === 0 ? `all ${cars.length} cars map to their expected models` : `${badMap.length} cars map to the wrong model`,
      cars.map((c) => `${c.name}: ${manifest.cars[c.id] || 'none'}${manifest.cars[c.id] === EXPECTED_MODELS[c.id] ? '' : ' (expected ' + EXPECTED_MODELS[c.id] + ')'}`));
    return { cars: rows };
  } finally { await g.context.close().catch(() => {}); }
}
