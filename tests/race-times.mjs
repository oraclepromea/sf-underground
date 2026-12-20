// Race times of day: each race carries a timeOfDay; starting a race applies it through the
// existing renderfx day/night controls; returning to the menu restores the saved time.
// Run: node tests/race-times.mjs
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { open, report } from './p0-helpers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { b, p, errs, close } = await open();
p.setDefaultTimeout(180000);

const cases = [
  { id: 'spr_twinpeaks', time: 'dawn', day: true },
  { id: 'spr_embarcadero', time: 'noon', day: true },
  { id: 'spr_haight', time: 'sunset', day: true },
  { id: 'spr_baybridge', time: 'dusk', day: false },
  { id: 'spr_northbeach', time: 'night', day: false },
];

const results = [];
try {
  await p.waitForFunction(() => window.__sfuReady === true, null, { timeout: 120000 });
  // Make sure the saved/default time is "night" (day off) so restore has a clear target.
  await p.evaluate(() => window.__sfu.setDay(false));
  const savedDay = await p.evaluate(() => window.__sfu.day);
  const baseFx = await p.evaluate(() => window.__sfu.fx.dayMode);

  for (const c of cases) {
    await p.evaluate(([id]) => window.__sfu.startById('sprint', id), [c.id]);
    await p.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 60000 });
    await p.evaluate(() => window.__sfu.skipCountdown());
    await p.waitForTimeout(200);
    const st = await p.evaluate(() => ({
      tod: window.__sfu.timeOfDay,
      raceTod: window.__sfu.race && window.__sfu.race.timeOfDay,
      fx: window.__sfu.fx.dayMode,
      world: window.__sfu.world.dayMode,
      body: document.body.dataset.raceTime,
    }));
    const ok = st.tod === c.time && st.raceTod === c.time && st.fx === c.day && st.world === c.day && st.body === c.time;
    results.push({ ok, msg: `${c.id} (${c.time}): tod=${st.tod} fx.dayMode=${st.fx} (expected ${c.day}) body=${st.body}`, info: st });
  }

  // Return to menu; saved time should be restored.
  await p.evaluate(() => document.getElementById('btn-pause')?.click());
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('pause-quit')?.click());
  await p.waitForFunction(() => window.__sfu.screen === 'menu', null, { timeout: 60000 });
  await p.waitForTimeout(300);
  const restored = await p.evaluate(() => ({
    tod: window.__sfu.timeOfDay,
    fx: window.__sfu.fx.dayMode,
    body: document.body.dataset.raceTime,
    savedDay: window.__sfu.day,
  }));
  const restoreOk = restored.tod === null && restored.fx === savedDay && restored.body === undefined && restored.savedDay === savedDay;
  results.push({ ok: restoreOk, msg: `restore after race: tod=${restored.tod} fx.dayMode=${restored.fx} (expected ${savedDay}) body=${restored.body}`, info: restored });

  // Also verify a rival race and checkpoint carry their timeOfDay.
  await p.evaluate(() => window.__sfu.startById('rival', 'dante'));
  await p.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 60000 });
  const dante = await p.evaluate(() => ({ tod: window.__sfu.timeOfDay, fx: window.__sfu.fx.dayMode }));
  results.push({ ok: dante.tod === 'night' && dante.fx === false, msg: `rival dante (night): tod=${dante.tod} fx.dayMode=${dante.fx}`, info: dante });

} catch (e) {
  results.push({ ok: false, msg: 'exception: ' + e.message });
} finally {
  await close();
}

report('race-times', results, errs);