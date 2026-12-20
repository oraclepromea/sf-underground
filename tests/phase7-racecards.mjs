// Phase 7 Q9 race presentation test (headless Chromium, index.html from file://, no server).
// Run: npm i --no-save playwright && npx playwright install chromium && node tests/phase7-racecards.mjs
// Covers: intro card for every race (rival portrait, crew, trash talk, live route picture), race select grid cards,
// win and loss strips with the same rival, magazine cover after a big win with a real car capture, countdown hold,
// 1280x720 and 390x844 layout (no overflow, no HUD overlap), zero console errors.
// With SHOTS=1 it also writes screenshots at 1280x720 and 390x844 into ../shots/.
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(root, 'index.html')).href;
const SHOTS = process.env.SHOTS === '1';
const shotDir = path.resolve(root, '..', 'shots');
if (SHOTS) fs.mkdirSync(shotDir, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 640, height: 360 } });
page.setDefaultTimeout(240000);
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

let fails = 0;
function check(name, ok, info) { if (!ok) fails++; console.log((ok ? 'PASS' : 'FAIL'), name, info === undefined ? '' : JSON.stringify(info)); }
async function shot(name) { if (SHOTS) { await page.screenshot({ path: path.join(shotDir, name), timeout: 240000 }); console.log('shot', name); } }
// click GREEN FLAG with a real mouse click; if the click timed out or the card auto-dismissed meanwhile, fall back to the button (or the module) so the test never hangs
async function introGo(p = page) {
  try { await p.click('#rc-intro [data-rc="go"]', { timeout: 12000 }); }
  catch (e) { /* card may have auto-dismissed while the click waited, or the software-GL frame stalled */ }
  try { await p.evaluate(() => { const el = document.getElementById('rc-intro'); if (!el || el.classList.contains('hidden')) return; const b = el.querySelector('[data-rc="go"]'); if (b) b.click(); else window.SFRaceCards.dismiss(); }); } catch (e) { /* page busy */ }
  await p.waitForTimeout(150);
}

await page.goto(URL, { waitUntil: 'load' });
for (let i = 0; i < 160; i++) { if (await page.evaluate(() => window.__sfuReady && !!window.SFRaceCards && !!window.SFStory)) break; await page.waitForTimeout(500); }
await page.waitForTimeout(500);

/* ---- 1. data + portraits + route pictures for all 20 races */
check('boot: race cards module present, overlays hidden', await page.evaluate(() => !!(window.SFRaceCards && document.getElementById('rc-intro').classList.contains('hidden') && document.getElementById('rc-cover').classList.contains('hidden'))));
const data = await page.evaluate(() => {
  const R = window.SFRaceCards.RIVALS, cast = window.SFStoryData.CAST_BY_ID, sfu = window.__sfu;
  const ids = [...sfu.SPRINTS.map((s) => s.id), ...sfu.RIVALS.map((r) => r.id), ...sfu.CHECKPOINTS.map((c) => c.id)];
  const missing = ids.filter((id) => !R[id]);
  let bad = [];
  const who = new Set();
  for (const id of ids) {
    const e = R[id]; if (!e) continue;
    who.add(e.who);
    if (!cast[e.who] || !e.line || e.line.length > 140 || !e.winLine || !e.loseLine) bad.push(id);
  }
  /* route pictures: every race gives a real svg path, no NaN, and different routes give different pictures */
  const defs = [...sfu.SPRINTS, ...sfu.RIVALS, ...sfu.CHECKPOINTS];
  const paths = new Set(); let svgBad = [];
  const routeIds = new Set(defs.map((d) => d.route));
  for (const d of defs) {
    const svg = window.SFRaceCards.routeSvg(d.route, true);
    const m = svg.match(/<path d="M[^"]+"/);
    if (!m || svg.indexOf('NaN') >= 0 || svg.indexOf('undefined') >= 0) svgBad.push(d.id);
    else paths.add(m[0] + '@' + d.route);
  }
  return { total: ids.length, missing, bad, who: [...who], svgBad, distinct: paths.size, allSvg: defs.length, routes: routeIds.size, castHasIndian: !!cast.arjun && /Mission Bay/.test(cast.arjun.crewFull), castNames: window.SFStory.cast.map((c) => c.id) };
});
check('all 20 races have a rival, crew and trash talk', data.total === 20 && data.missing.length === 0 && data.bad.length === 0, { total: data.total, missing: data.missing, bad: data.bad });
check('rivals come from the story cast (Asian, Mexican, Russian bosses; Indian tuner stays in the cast)', data.who.includes('danny') && data.who.includes('jax') && data.who.includes('nadia') && data.who.includes('vera') && data.who.includes('sunny') && data.castHasIndian && data.castNames.includes('arjun'), data.who);
check('every race gets a live route picture svg drawn from its route points (unique per route, no NaN)', data.svgBad.length === 0 && data.distinct === data.routes && data.routes >= 14, { svgBad: data.svgBad, distinct: data.distinct, routes: data.routes, all: data.allSvg });

/* ---- 2. race select grid: every race card gets the rival + route card */
await page.click('#btn-race'); await page.waitForTimeout(700);
const gridRivals = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('#event-list .card')];
  return cards.map((c) => { const rc = c.querySelector('.rc-card'); return rc ? { race: rc.getAttribute('data-rc-race'), who: rc.getAttribute('data-rc-who'), art: !!rc.querySelector('.rc-face svg'), pic: !!rc.querySelector('.rc-pic svg path'), crew: rc.querySelector('.rc-who small').textContent, line: rc.querySelector('.rc-line').textContent, w: Math.round(rc.getBoundingClientRect().width) } : null; });
});
check('race select (rivals): 5 of 5 cards show the rival, portrait, crew, line and route picture', gridRivals.length === 5 && gridRivals.every((r) => r && r.art && r.pic && r.crew.length > 3 && r.line.length > 12 && r.w > 100), gridRivals.map((r) => r && r.race + '/' + r.who));
await shot('rc-events-rivals-1280.png');
await page.evaluate(() => document.querySelector('#event-tabs [data-tab="sprints"]').click()); await page.waitForTimeout(600);
const gridSprints = await page.evaluate(() => [...document.querySelectorAll('#event-list .card')].map((c) => { const rc = c.querySelector('.rc-card'); return rc ? { race: rc.getAttribute('data-rc-race'), pic: !!rc.querySelector('.rc-pic svg path'), title: c.querySelector('.card-title').textContent } : null; }));
check('race select (14 SF races): 14 of 14 cards show the card', gridSprints.length === 14 && gridSprints.every((r) => r && r.race && r.pic && r.race.startsWith('spr_')), gridSprints.map((r) => r && r.race));
await shot('rc-events-sprints-1280.png');
await page.evaluate(() => document.querySelector('#event-tabs [data-tab="checkpoints"]').click()); await page.waitForTimeout(500);
check('race select (checkpoint rush): card shows for the time attack', await page.evaluate(() => { const rc = document.querySelector('#event-list .rc-card'); return !!rc && rc.getAttribute('data-rc-race') === 'cp_twinpeaks' && rc.getAttribute('data-rc-who') === 'crest'; }));
await page.evaluate(() => document.querySelector('#event-tabs [data-tab="free"]').click()); await page.waitForTimeout(400);
check('race select (free roam): no race card on the free roam card', await page.evaluate(() => document.querySelectorAll('#event-list .card').length === 1 && document.querySelectorAll('#event-list .rc-card').length === 0));
const gridFit = await page.evaluate(() => {
  document.querySelector('#event-tabs [data-tab="rivals"]').click();
  return new Promise((res) => setTimeout(() => {
    const cards = [...document.querySelectorAll('#event-list .card')];
    const over = document.documentElement.scrollWidth > window.innerWidth + 1;
    const badW = cards.filter((c) => { const rc = c.querySelector('.rc-card'); if (!rc) return true; const a = c.getBoundingClientRect(), b = rc.getBoundingClientRect(); return b.right > a.right + 1 || b.left < a.left - 1; }).length;
    res({ over, badW, n: cards.length });
  }, 500));
});
check('race select grid: cards stay inside their panels, no page overflow', !gridFit.over && gridFit.badW === 0, gridFit);
await shot('rc-events-rivals-1280.png');

/* ---- 3. intro card before a race: holds the countdown, fits, does not touch the HUD */
await page.evaluate(() => document.querySelector('#events [data-back="menu"]').click()); await page.waitForTimeout(300);
await page.evaluate(() => window.__sfu.startById('sprint', 'spr_mission')); await page.waitForTimeout(900);
const intro = await page.evaluate(() => {
  const el = document.getElementById('rc-intro'), R = window.__sfu.race;
  const card = el.querySelector('.rc-intro-card'); const cr = card.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const hud = document.getElementById('hud'), hcs = getComputedStyle(hud);
  return {
    visible: !el.classList.contains('hidden'), z: +cs.zIndex, hudZ: +hcs.zIndex, state: R.state, cd: +R.countdown.toFixed(2),
    rival: el.querySelector('.rc-rival-name').textContent, crew: el.querySelector('.rc-crew-pill').textContent,
    line: el.querySelector('.rc-trash').textContent, portrait: !!el.querySelector('.rc-intro-art svg'),
    route: !!el.querySelector('.rc-intro-pic svg path'), routeLen: (el.querySelector('.rc-intro-pic svg path') || {}).getAttribute ? el.querySelector('.rc-intro-pic svg path').getAttribute('d').length : 0,
    btn: !!el.querySelector('[data-rc="go"]'), fits: cr.left >= -1 && cr.top >= -1 && cr.right <= window.innerWidth + 1 && cr.bottom <= window.innerHeight + 1,
    w: Math.round(cr.width), h: Math.round(cr.height), who: window.SFRaceCards.rivalFor('sprint', 'spr_mission').who
  };
});
check('intro card shows for a street race with rival, crew, trash talk, portrait and route picture', intro.visible && intro.rival === 'JAX REYES' && /Mission Mischief/.test(intro.crew) && /24th to 16th/.test(intro.line) && intro.portrait && intro.route && intro.routeLen > 80 && intro.btn, { rival: intro.rival, crew: intro.crew, line: intro.line.slice(0, 40) });
check('intro card sits above the HUD and holds the countdown at 3.6 s', intro.z > intro.hudZ && intro.state === 'countdown' && intro.cd > 3.2 && intro.fits, { z: intro.z, hudZ: intro.hudZ, cd: intro.cd, fits: intro.fits, w: intro.w, h: intro.h });
const introShotMeasure = SHOTS ? await measureIntro1280() : null;
await shot('rc-intro-1280.png');
await page.waitForTimeout(1100);
check('countdown is still held while the card is open', await page.evaluate(() => window.__sfu.race.state === 'countdown' && window.__sfu.race.countdown > 3.2));
await introGo(); await page.waitForTimeout(350);
check('GREEN FLAG dismisses the card and the countdown starts', await page.evaluate(() => document.getElementById('rc-intro').classList.contains('hidden') && window.__sfu.race.countdown < 3.6));
/* 1280x720 (the design size): HUD boxes must not overlap each other, and the intro card must fit. */
const wantRival1280 = SHOTS ? 'JAX REYES' : 'MIKA SOL';
async function measureIntro1280() {
  return page.evaluate(() => {
    const intro = document.getElementById('rc-intro');
    const card = intro.querySelector('.rc-intro-card');
    const cr = card ? card.getBoundingClientRect() : null;
    const ir = intro.getBoundingClientRect();
    const rn = intro.querySelector('.rc-rival-name');
    return { shown: !!card && !intro.classList.contains('hidden'), fits: cr ? (cr.left >= -1 && cr.top >= -1 && cr.right <= 1281 && cr.bottom <= 721) : false, cw: cr ? Math.round(cr.width) : 0, ch: cr ? Math.round(cr.height) : 0, full: Math.round(ir.width) === 1280 && Math.round(ir.height) === 720, z: +getComputedStyle(intro).zIndex, hudZ: +getComputedStyle(document.getElementById('hud')).zIndex, over: document.documentElement.scrollWidth > 1281, rival: rn ? rn.textContent : '' };
  });
}
async function measureHud1280() {
  return page.evaluate(() => {
    const ids = ['hud-tl', 'hud-tc', 'hud-tr', 'hud-br', 'hud-bl'];
    const rects = ids.map((id) => { const e = document.getElementById(id); const r = e.getBoundingClientRect(); return { id, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }).filter((r) => r.w > 0 && r.h > 0);
    const hits = [];
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], b = rects[j]; if (a.l < b.r - 2 && a.r > b.l + 2 && a.t < b.b - 2 && a.b > b.t + 2) hits.push(a.id + '/' + b.id); }
    return { n: rects.length, hits, introHidden: document.getElementById('rc-intro').classList.contains('hidden'), over: document.documentElement.scrollWidth > 1281 };
  });
}
if (SHOTS) {
  const mf = introShotMeasure;
  check('1280x720: intro card fits the screen, covers the HUD (no overlap), rival ' + wantRival1280 + ', no page overflow', mf.shown && mf.fits && mf.full && mf.z > mf.hudZ && mf.rival === wantRival1280 && !mf.over, mf);
  await page.evaluate(() => window.SFRaceCards.dismiss()); await page.waitForTimeout(350);
  const hb = await measureHud1280();
  check('1280x720: HUD elements do not overlap each other while racing, intro card is gone', hb.n >= 4 && hb.hits.length === 0 && hb.introHidden && !hb.over, hb);
}
const run = await page.evaluate(() => { const S = window.__sfu; S.sim(4, {}); const a = S.sim(1.2, { throttle: true }); return { state: S.race && S.race.state, kmh: a.kmh, screen: S.screen }; });
check('after the intro the race runs normally (car accelerates)', run.state === 'run' && run.kmh > 1 && run.screen === 'race', run);

/* ---- 4. win screen: same rival, win line, no magazine for a small win */
const winRace = async () => page.evaluate(async () => {
  const S = window.__sfu, R = S.race;
  if (!R) return { ok: false, why: 'no race' };
  R.rivals.forEach((rv) => { rv.f = 0; rv.speed = 0; rv.s = -2000; rv.finished = false; });
  R.countdown = 0.001;
  for (let i = 0; i < R.cps.length; i++) {
    if (!S.race || S.race.state === 'done') break;
    const cp = R.cps[i];
    const bp = R.route.sample(Math.max(0, cp.s - 14));
    let dx = cp.x - bp.x, dz = cp.z - bp.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    S.player.x = bp.x; S.player.z = bp.z; S.player.yaw = Math.atan2(dx, dz);
    S.player.vx = dx * 16; S.player.vz = dz * 16; S.player.vF = 16; S.player.vL = 0; S.player.steer = 0;
    S.player.lastGood = { x: bp.x, z: bp.z, yaw: S.player.yaw };
    S.sim(1.3, { throttle: true });
  }
  await new Promise((r) => setTimeout(r, 500));
  return { ok: S.screen === 'results', title: document.getElementById('res-title').textContent, win: document.getElementById('res-title').classList.contains('win') };
});
const w1 = await winRace();
await page.waitForTimeout(500);
const res1 = await page.evaluate(() => {
  const r = document.querySelector('#results .rc-result');
  if (!r) return null;
  const card = document.querySelector('#results .modal').getBoundingClientRect();
  const rr = r.getBoundingClientRect();
  return { who: r.getAttribute('data-rc-who'), race: r.getAttribute('data-rc-race'), win: r.classList.contains('win'), kicker: r.querySelector('.rc-result-kicker').textContent, line: r.querySelector('.rc-result-line').textContent, art: !!r.querySelector('.rc-result-art svg'), mag: !!document.querySelector('#res-buttons [data-rc="mag"]'), fits: rr.right <= card.right + 1 && rr.left >= card.left - 1 };
});
check('win screen shows the same rival with the win line (small win: no magazine button)', w1.ok && w1.win && res1 && res1.win && res1.race === 'spr_mission' && res1.who === intro.who && res1.art && /BEATEN/.test(res1.kicker) && /wall could use a picture of that launch/.test(res1.line) && !res1.mag && res1.fits, res1);
await shot('rc-results-win-1280.png');

/* ---- 5. loss screen: same rival, loss line, no magazine button */
await page.evaluate(() => { const b = [...document.querySelectorAll('#res-buttons .btn')].find((x) => /HUB/i.test(x.textContent)); b && b.click(); });
await page.waitForTimeout(400);
await page.evaluate(() => window.__sfu.startById('rival', 'dante')); await page.waitForTimeout(800);
await page.waitForTimeout(600);
const intro2 = await page.evaluate(() => ({ visible: !document.getElementById('rc-intro').classList.contains('hidden'), rival: document.querySelector('#rc-intro .rc-rival-name') && document.querySelector('#rc-intro .rc-rival-name').textContent, crew: document.querySelector('#rc-intro .rc-crew-pill') && document.querySelector('#rc-intro .rc-crew-pill').textContent, dbg: window.SFRaceCards.debug(), screen: window.__sfu.screen, raceKind: window.__sfu.race && window.__sfu.race.kind, raceId: window.__sfu.race && window.__sfu.race.def && window.__sfu.race.def.id, len: document.getElementById('rc-intro').innerHTML.length }));
check('boss race intro shows the boss rival and crew', intro2.visible && intro2.rival === 'DANTE CRUZ' && /Fog City Kings/.test(intro2.crew), intro2);
await introGo(); await page.waitForTimeout(250);
const loseRes = await page.evaluate(async () => {
  const S = window.__sfu, R = S.race;
  /* let the rival finish first (teleport it onto the finish line), then drive the player through the gates: second place */
  const rv0 = R.rivals[0]; rv0.s = R.route.total - 1.5; const fp = R.route.sample(rv0.s); rv0.x = fp.x; rv0.z = fp.z; rv0.yaw = Math.atan2(fp.dx, fp.dz); rv0.speed = 60; R.countdown = 0.001;
  S.sim(0.5, {});
  for (let i = 0; i < R.cps.length; i++) {
    if (!S.race || S.race.state === 'done') break;
    const cp = R.cps[i]; const bp = R.route.sample(Math.max(0, cp.s - 14));
    let dx = cp.x - bp.x, dz = cp.z - bp.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    S.player.x = bp.x; S.player.z = bp.z; S.player.yaw = Math.atan2(dx, dz);
    S.player.vx = dx * 16; S.player.vz = dz * 16; S.player.vF = 16; S.player.vL = 0;
    S.player.lastGood = { x: bp.x, z: bp.z, yaw: S.player.yaw };
    S.sim(1.3, { throttle: true });
  }
  await new Promise((r) => setTimeout(r, 500));
  return { title: document.getElementById('res-title').textContent, win: document.getElementById('res-title').classList.contains('win'), screen: S.screen };
});
await page.waitForTimeout(400);
const res2 = await page.evaluate(() => {
  const r = document.querySelector('#results .rc-result');
  if (!r) return null;
  return { who: r.getAttribute('data-rc-who'), race: r.getAttribute('data-rc-race'), lose: r.classList.contains('lose'), kicker: r.querySelector('.rc-result-kicker').textContent, line: r.querySelector('.rc-result-line').textContent, mag: !!document.querySelector('#res-buttons [data-rc="mag"]') };
});
check('loss screen shows the same rival with the loss line and no magazine button', loseRes.screen === 'results' && !loseRes.win && res2 && res2.lose && res2.race === 'dante' && res2.who === 'dante' && /WINS THIS ONE/.test(res2.kicker) && /park stays mine/.test(res2.line) && !res2.mag, { loseRes, res2 });
await shot('rc-results-lose-1280.png');

/* ---- 6. big win: magazine cover after a boss win, with a real capture of the player's car */
await page.evaluate(() => { const b = [...document.querySelectorAll('#res-buttons .btn')].find((x) => /HUB/i.test(x.textContent)); b && b.click(); });
await page.waitForTimeout(400);
await page.evaluate(() => window.__sfu.startById('rival', 'mika')); await page.waitForTimeout(800);
await introGo();
let hasShot = false;
for (let i = 0; i < 40; i++) { if (await page.evaluate(() => window.SFRaceCards.debug().hasShot)) { hasShot = true; break; } await page.waitForTimeout(400); }
check('a real frame of the player car on the grid is captured while the race camera is live', hasShot, await page.evaluate(() => window.SFRaceCards.debug()));
const w2 = await winRace();
await page.waitForTimeout(700);
const res3 = await page.evaluate(() => {
  const r = document.querySelector('#results .rc-result');
  const mag = document.querySelector('#res-buttons [data-rc="mag"]');
  return { win: document.getElementById('res-title').classList.contains('win'), who: r && r.getAttribute('data-rc-who'), race: r && r.getAttribute('data-rc-race'), line: r && r.querySelector('.rc-result-line').textContent, mag: !!mag, magText: mag && mag.textContent, hasShot: window.SFRaceCards.debug().hasShot };
});
check('boss win: same rival win line + MAGAZINE COVER button', w2.win && res3.win && res3.race === 'mika' && res3.who === 'mika' && /Mirage does not lose often/.test(res3.line) && res3.mag && res3.hasShot, res3);
await page.click('#res-buttons [data-rc="mag"]'); await page.waitForTimeout(500);
const cover = await page.evaluate(() => {
  const c = document.getElementById('rc-cover'), card = c.querySelector('.rc-cover-card');
  if (!card) return null;
  const r = card.getBoundingClientRect();
  const img = card.querySelector('.rc-cover-photo img');
  return { rect: [r.left, r.top, r.right, r.bottom].map(Math.round), vw: window.innerWidth, vh: window.innerHeight, visible: !c.classList.contains('hidden'), mast: card.querySelector('.rc-cover-mast b').textContent, head: card.querySelector('.rc-cover-head h3').textContent, sub: card.querySelector('.rc-cover-head p').textContent, lines: card.querySelectorAll('.rc-cover-lines li').length, img: !!img && /^data:image\/jpeg;base64,/.test(img.src) && img.src.length > 3000, imgNatural: img ? img.naturalWidth : 0, fits: r.left >= -1 && r.top >= -1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1, w: Math.round(r.width), h: Math.round(r.height) };
});
check('magazine cover opens with masthead, headline, cover lines, crew line and a real jpeg capture of the car', cover && cover.visible && cover.mast === 'SF UNDERGROUND' && cover.head === 'CROWNED IN THE FOG' && /Marina Mirage/.test(cover.sub) && cover.lines === 3 && cover.img && cover.imgNatural > 100 && cover.fits, cover);
await shot('rc-cover-1280.png');
await page.keyboard.press('Escape'); await page.waitForTimeout(250);
check('Escape closes the magazine cover', await page.evaluate(() => document.getElementById('rc-cover').classList.contains('hidden')));

/* ---- 7. mobile 390x844: race select grid, intro card, cover and results fit with no overflow */
await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500);
await page.evaluate(() => document.querySelector('#res-buttons [data-rc="mag"]').click()); await page.waitForTimeout(500);
const mcover = await page.evaluate(() => { const card = document.querySelector('.rc-cover-card'); const r = card.getBoundingClientRect(); return { fits: r.left >= -1 && r.top >= -1 && r.right <= 391 && r.bottom <= 845, w: Math.round(r.width), h: Math.round(r.height), img: !!card.querySelector('.rc-cover-photo img'), over: document.documentElement.scrollWidth > 391 }; });
check('mobile 390x844: magazine cover fits, no page overflow', mcover.fits && !mcover.over && mcover.img, mcover);
await shot('rc-cover-390.png');
await page.click('#rc-cover [data-rc="close-cover"]'); await page.waitForTimeout(250);
const mres = await page.evaluate(() => { const card = document.querySelector('#results .modal').getBoundingClientRect(); const r = document.querySelector('#results .rc-result').getBoundingClientRect(); return { fits: card.left >= 0 && card.right <= 391 && card.top >= -1 && card.bottom <= 845, strip: r.left >= card.left - 1 && r.right <= card.right + 1, over: document.documentElement.scrollWidth > 391, who: document.querySelector('#results .rc-result').getAttribute('data-rc-who') }; });
check('mobile 390x844: results modal with rival strip fits', mres.fits && mres.strip && !mres.over && mres.who === 'mika', mres);
await shot('rc-results-390.png');
await page.evaluate(() => { const b = [...document.querySelectorAll('#res-buttons .btn')].find((x) => /HUB/i.test(x.textContent)); b && b.click(); });
await page.waitForTimeout(400);
await page.evaluate(() => window.__sfu.startById('sprint', 'spr_chinatown')); await page.waitForTimeout(900);
const mintro = await page.evaluate(() => { const el = document.getElementById('rc-intro'); const card = el.querySelector('.rc-intro-card'); if (!card) return null; const r = card.getBoundingClientRect(); const o = el.getBoundingClientRect(); return { visible: !el.classList.contains('hidden'), fits: r.left >= -1 && r.top >= -1 && r.right <= 391 && r.bottom <= 845, w: Math.round(r.width), h: Math.round(r.height), rival: el.querySelector('.rc-rival-name').textContent, crew: el.querySelector('.rc-crew-pill').textContent, over: document.documentElement.scrollWidth > 391, held: window.__sfu.race.countdown > 3.2, cover: Math.round(o.width) === 390 && Math.round(o.height) === 844, z: +getComputedStyle(el).zIndex, hudZ: +getComputedStyle(document.getElementById('hud')).zIndex };
});
check('mobile 390x844: intro card fits, covers the HUD (no overlap), no overflow, countdown held', mintro && mintro.visible && mintro.fits && mintro.cover && mintro.z > mintro.hudZ && !mintro.over && mintro.rival === 'DANNY FONG' && /Bayline Syndicate/.test(mintro.crew) && mintro.held, mintro);
await shot('rc-intro-390.png');
await introGo(); await page.waitForTimeout(300);
await page.evaluate(() => { document.getElementById('btn-pause').click(); }); await page.waitForTimeout(300);
await page.evaluate(() => document.getElementById('pause-quit').click()); await page.waitForTimeout(400);
await page.evaluate(() => document.getElementById('btn-race').click()); await page.waitForTimeout(900);
const mgrid = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('#event-list .card')];
  const over = document.documentElement.scrollWidth > 391 || document.getElementById('events').scrollWidth > 392;
  const bad = cards.filter((c) => { const rc = c.querySelector('.rc-card'); if (!rc) return true; const a = c.getBoundingClientRect(), b = rc.getBoundingClientRect(); return b.right > a.right + 1 || b.left < a.left - 1; }).length;
  const pic = cards[0] && cards[0].querySelector('.rc-pic svg');
  return { n: cards.length, over, bad, picH: pic ? Math.round(pic.getBoundingClientRect().height) : 0, cardW: cards[0] ? Math.round(cards[0].getBoundingClientRect().width) : 0 };
});
check('mobile 390x844: race select grid cards fit, portraits and route pictures visible', mgrid.n === 5 && !mgrid.over && mgrid.bad === 0 && mgrid.picH > 60 && mgrid.cardW <= 370, mgrid);
await shot('rc-events-390.png');

/* ---- 8. a race started from the race select button also gets the intro card */
await page.evaluate(() => document.querySelector('#event-list .card .btn').click()); await page.waitForTimeout(900);
check('race started from the race select grid shows its intro card', await page.evaluate(() => { const el = document.getElementById('rc-intro'); return !el.classList.contains('hidden') && el.querySelector('.rc-rival-name') && el.querySelector('.rc-intro-pic svg') && window.__sfu.race.kind === 'rival'; }));

/* ---- 9. 1280x720 layout at the end (functional mode; the SHOTS run is 1280x720 throughout) */
if (!SHOTS) {
  await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(500);
  const mf = await measureIntro1280();
  check('1280x720: intro card fits the screen, covers the HUD (no overlap), no page overflow', mf.shown && mf.fits && mf.full && mf.z > mf.hudZ && !mf.over, mf);
  await page.evaluate(() => window.SFRaceCards.dismiss()); await page.waitForTimeout(350);
  const hb = await measureHud1280();
  check('1280x720: HUD elements do not overlap each other while racing, intro card is gone', hb.n >= 4 && hb.hits.length === 0 && hb.introHidden && !hb.over, hb);
}
check('zero console/page errors', errs.length === 0, errs.slice(0, 6));
await browser.close();
console.log(fails ? ('RACECARDS TEST FAIL (' + fails + ')') : 'RACECARDS TEST PASS');
process.exit(fails ? 1 : 0);
