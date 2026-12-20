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
  page.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
};
const browser = await chromium.launch(launch);
// Phase 7: the race intro card holds the countdown until GREEN FLAG. Wait for the card to open (or a free-roam race to run), then dismiss it so the countdown can run.
const dismissIntro = async (page) => {
  await page.waitForFunction(() => {
    const el = document.getElementById('rc-intro');
    return (el && !el.classList.contains('hidden')) || (window.__sfu.race && window.__sfu.race.state === 'run');
  }, null, { timeout: 120000 });
  // skip the magazine-cover car frame grab here: it adds a GPU readback on the slow CI renderer and these shots do not show the cover
  await page.evaluate(() => { if (window.SFRaceCards && window.SFRaceCards.dismiss) window.SFRaceCards.dismiss(true); });
};

// ------------------------------------------------------------------ desktop
{
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  watch(page, 'desktop');
  page.setDefaultTimeout(240000);
  const jpg = (name) => page.screenshot({ path: SHOT + name + '.jpg', type: 'jpeg', quality: 82 });
  const runRace = async (kind, id) => {
    await page.evaluate(([k, i]) => window.__sfu.startById(k, i), [kind, id]);
    await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 30000 });
    await page.waitForTimeout(500);
    await dismissIntro(page);
    await page.evaluate(() => { window.__sfu.skipCountdown(); window.__sfu.sim(0.1, {}); if (!window.__sfu.race || window.__sfu.race.state !== 'run') throw new Error('race did not reach run state'); });
  };
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sfuReady === true, null, { timeout: 150000 });
  await page.waitForTimeout(3000);
  await page.click('#crew-name'); await page.keyboard.type('FOG RUNNERS'); await page.click('#crew-save');
  await page.waitForTimeout(2200);
  await jpg('menu');

  // daylight mode from the same menu
  await page.click('#btn-day'); await page.waitForTimeout(2800);
  await jpg('menu-day');
  await page.click('#btn-day'); await page.waitForTimeout(1800);

  await page.click('#btn-garage');
  await page.waitForTimeout(2500);
  for (const sel of ['[data-key="engine"][data-val="1"]', '[data-key="turbo"][data-val="1"]', '[data-key="spoiler"][data-val="2"]', '[data-paint="cobalt"]', '[data-key="tint"][data-val="2"]', '[data-neon="#00e5ff"]']) {
    await page.click(sel, { timeout: 90000 }); await page.waitForTimeout(600);
  }
  await page.waitForTimeout(2200);
  await jpg('garage');

  // 14 real SF races grouped by area
  await page.click('#garage [data-back="menu"]'); await page.waitForTimeout(1400);
  await page.click('#btn-race'); await page.waitForTimeout(1400);
  await page.click('#event-tabs .tab[data-tab="sprints"]'); await page.waitForTimeout(1200);
  await jpg('events');

  // Embarcadero Run: first race card in the Waterfront group
  await page.click('#event-list .card button');
  await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 30000 });
  await page.waitForTimeout(700);
  await dismissIntro(page);
  await page.evaluate(() => { window.__sfu.skipCountdown(); window.__sfu.sim(0.1, {}); if (!window.__sfu.race || window.__sfu.race.state !== 'run') throw new Error('race did not reach run state'); });
  await page.evaluate(() => { window.__sfu.placeOnRoute(45, 24); window.__sfu.sim(1.0, { throttle: true }); });
  await page.waitForTimeout(2000);
  await jpg('embarcadero');

  // boost moment on the Embarcadero: flames, speed lines, FOV kick, big guidance arrow (real keys held so boost stays on)
  await page.evaluate(() => window.__sfu.placeOnRoute(70, 34));
  await page.keyboard.down('ArrowUp'); await page.keyboard.down('Shift');
  await page.waitForTimeout(1600);
  await jpg('embarcadero-boost');
  await page.keyboard.up('ArrowUp'); await page.keyboard.up('Shift');

  // mid-race upgrade pick: warp to the first gate, the game opens the card pick
  await page.evaluate(() => window.__sfu.warpToNextCp());
  await page.waitForFunction(() => window.__sfu.race?.state === 'pick', null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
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

  // Twin Peaks Hillclimb: real climbs and hairpins
  await runRace('sprint', 'spr_twinpeaks');
  await page.evaluate(() => { window.__sfu.placeOnRoute(40, 20); window.__sfu.sim(1.2, { throttle: true }); });
  await page.waitForTimeout(2200);
  await jpg('twinpeaks');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.click('#pause-quit'); await page.waitForTimeout(1200);

  // Golden Gate Bridge blast
  await runRace('sprint', 'spr_goldengate');
  await page.evaluate(() => { window.__sfu.placeOnRoute(34, 28); window.__sfu.sim(1.2, { throttle: true }); });
  await page.waitForTimeout(2200);
  await jpg('goldengate');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.click('#pause-quit'); await page.waitForTimeout(1200);

  // Mission District Dash in daylight: 24th to 16th on Mission and Valencia
  await page.evaluate(() => window.__sfu.setDay(true));
  await runRace('sprint', 'spr_mission');
  await page.evaluate(() => { window.__sfu.placeOnRoute(30, 22); window.__sfu.sim(1.2, { throttle: true }); });
  await page.waitForTimeout(2200);
  await jpg('mission-day');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.click('#pause-quit'); await page.waitForTimeout(1200);
  await page.evaluate(() => window.__sfu.setDay(false));

  // Free Roam: Grant Avenue, Chinatown, heading for the Dragon Gate
  await page.evaluate(() => window.__sfu.startById('free', 'x'));
  await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 20000 });
  await page.evaluate(() => { const p = window.__sfu.player; p.x = 1283; p.z = -596; p.yaw = Math.PI; p.vx = 0; p.vz = -16; window.__sfu.sim(0.75, { throttle: true }); });
  await page.waitForTimeout(2400);
  await jpg('freeroam');

  // Checkpoint Rush: Twin Peaks time attack
  await page.evaluate(() => window.__sfu.startById('checkpoint', 'x'));
  await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 20000 });
  await dismissIntro(page);
  await page.evaluate(() => { window.__sfu.skipCountdown(); window.__sfu.sim(0.1, {}); if (!window.__sfu.race || window.__sfu.race.state !== 'run') throw new Error('race did not reach run state'); });
  await page.evaluate(() => { window.__sfu.placeOnRoute(25, 18); window.__sfu.sim(0.5, { throttle: true }); window.__sfu.sim(2.2, { throttle: true }); });
  await page.waitForTimeout(2200);
  await jpg('checkpoint');

  // PHASE5: world, hills and air shots (free roam): Twin Peaks, Russian Hill, Lombard, Bay Bridge, wet night, airborne jump
  {
    const pose = async (x, z, yaw, speed, name) => {
      await page.evaluate(([x, z, yaw, speed]) => {
        const S = window.__sfu;
        S.player.x = x; S.player.z = z; S.player.yaw = yaw; S.player.vx = Math.sin(yaw) * speed; S.player.vz = Math.cos(yaw) * speed; S.player.vF = speed; S.player.vL = 0;
        S.sim(0.05, { throttle: true }); if (S.snapCam) S.snapCam();
      }, [x, z, yaw, speed]);
      await page.waitForTimeout(1400);
      await page.evaluate(() => window.__sfu.snapCam && window.__sfu.snapCam());
      await page.waitForTimeout(700);
      await jpg('phase5-' + name);
    };
    await page.evaluate(() => window.__sfu.startById('free'));
    await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 20000 });
    await page.waitForTimeout(600);
    await page.evaluate(() => { const R = window.__sfu.race; if (R) R.rivals.forEach((rv) => { rv.finished = true; rv.s = -9000; }); });
    await pose(-2453, 3455, 1.92, 3, 'twinpeaks');      // Twin Peaks Blvd at the summit, looking to downtown
    await pose(47, -1787, 3.29, 4, 'russianhill');       // Hyde St at the Russian Hill summit, looking down the hill to the south
    await pose(46, -1886, 2.03, 3, 'lombard');           // Lombard St at Hyde St, east down the hill
    { await pose(4487, -1492, Math.atan2(6510 - 4487, -2874 + 1492), 6, 'baybridge'); } // Bay Bridge deck, looking east to Oakland
    await pose(2798, -477, -2.67, 4, 'wet-night');       // The Embarcadero south, wet night street
    await page.evaluate(() => {
      const S = window.__sfu, j = S.JUMPS[0];
      S.player.x = j.x - j.ux * 46; S.player.z = j.z - j.uz * 46; S.player.yaw = Math.atan2(j.ux, j.uz);
      S.player.vx = j.ux * 34; S.player.vz = j.uz * 34; S.player.vF = 34; S.player.vL = 0;
      S.sim(0.05, { throttle: true });
      for (let i = 0; i < 140; i++) { S.sim(0.016, { throttle: true }); const a = S.air; if (a.air && a.vy < 6.5) break; }
      if (S.snapCam) S.snapCam();
    });
    await jpg('phase5-jump-air');
  }
  await page.close();
}

// ------------------------------------------------------------------ phone
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  watch(page, 'mobile');
  page.setDefaultTimeout(240000);
  const jpg = (name) => page.screenshot({ path: SHOT + name + '.jpg', type: 'jpeg', quality: 82 });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sfuReady === true, null, { timeout: 150000 });
  await page.waitForTimeout(2500);
  await jpg('mobile-menu');
  await page.tap('#btn-garage'); await page.waitForTimeout(3500);
  await jpg('mobile-garage');
  await page.tap('#garage [data-back]'); await page.waitForTimeout(1200);
  await page.evaluate(() => window.__sfu.startById('rival', 'dante'));
  await page.waitForFunction(() => window.__sfu.screen === 'race', null, { timeout: 20000 });
  await dismissIntro(page);
  await page.evaluate(() => { window.__sfu.skipCountdown(); window.__sfu.sim(0.1, {}); if (!window.__sfu.race || window.__sfu.race.state !== 'run') throw new Error('race did not reach run state'); });
  await page.evaluate(() => { window.__sfu.placeOnRoute(30, 16); window.__sfu.sim(1.6, { throttle: true }); });
  await page.waitForTimeout(2400);
  await jpg('mobile-race');
  await ctx.close();
}

await browser.close();
console.log(errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'Screenshots saved. No console errors.');
if (errors.length) process.exit(1);
