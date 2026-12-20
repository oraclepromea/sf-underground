import fs from 'node:fs';
function edit(file, fn) { let s = fs.readFileSync(file, 'utf8'); const before = s; s = fn(s); if (s === before) throw new Error('no change in ' + file); fs.writeFileSync(file, s); }
function rep(s, a, b, all) { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 80)); return all ? s.split(a).join(b) : s.replace(a, () => b); }
edit('src/racecards.js', (s) => {
  s = rep(s, '  function dismissIntro() {', '  function dismissIntro(skipShot) {');
  s = rep(s, "    lastShot = '';\n    shotWanted = 10;", "    lastShot = '';\n    if (!skipShot) shotWanted = 10;");
  return s;
});
edit('scripts/make-shots.mjs', (s) => {
  s = rep(s, "  }, null, { timeout: 30000 });\n  await page.evaluate(() => { if (window.SFRaceCards && window.SFRaceCards.dismiss) window.SFRaceCards.dismiss(); });", "  }, null, { timeout: 120000 });\n  // skip the magazine-cover car frame grab here: it adds a GPU readback on the slow CI renderer and these shots do not show the cover\n  await page.evaluate(() => { if (window.SFRaceCards && window.SFRaceCards.dismiss) window.SFRaceCards.dismiss(true); });");
  const runNew = "await page.evaluate(() => { window.__sfu.skipCountdown(); window.__sfu.sim(0.1, {}); if (!window.__sfu.race || window.__sfu.race.state !== 'run') throw new Error('race did not reach run state'); });";
  s = rep(s, "    await page.evaluate(() => window.__sfu.skipCountdown());\n    await page.waitForFunction(() => window.__sfu.race?.state === 'run', null, { timeout: 30000 });", "    " + runNew);
  s = rep(s, "  await page.evaluate(() => window.__sfu.skipCountdown());\n  await page.waitForFunction(() => window.__sfu.race?.state === 'run', null, { timeout: 30000 });", "  " + runNew, true);
  return s;
});
