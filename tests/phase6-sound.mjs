// PHASE 6 (SOUND) headless check. Run from repo root:
//   npm i --no-save playwright && npx playwright install chromium && node tests/phase6-sound.mjs
// Opens index.html from file:// (no server). Headless cannot play sound, so this checks the audio graph,
// radio, sliders (localStorage), engine voice paths and console errors only.
// SFU_PACK=1 asserts the recorded-pack path (use scripts to place the real public/ files first).
// SFU_SHOTS=<dir> saves screenshots of the sound panel and the in-race radio pill.
import { chromium } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = pathToFileURL(path.join(root, 'index.html')).href;
const PACK = process.env.SFU_PACK === '1';
const SHOTS = process.env.SFU_SHOTS || '';
const LAUNCH = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] };

function makeWav(file, seconds = 1.2, freq = 440) {
  const rate = 22050, n = Math.floor(rate * seconds);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / rate) * 8000), 44 + i * 2);
  fs.writeFileSync(file, buf);
  return file;
}

let fails = 0;
const check = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); if (!ok) fails++; };

const browser = await chromium.launch(LAUNCH);
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
page.setDefaultTimeout(180000);
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });

await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__sfuReady === true, null, { timeout: 150000 });

// ---------- 1. no audio before a user gesture
const pre = await page.evaluate(() => ({ ready: window.__sfu.audio.ready, ctx: !!window.__sfu.audio.ctx, label: document.getElementById('music-name').textContent }));
check('audio does not start before a user gesture', pre.ready === false && pre.ctx === false, pre);

// ---------- 2. first gesture builds the graph
await page.mouse.click(20, 700);
await page.waitForTimeout(900);
if (PACK) { await page.waitForFunction(() => window.__sfu.audio.trackKind === 'sample', null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(400); }
const boot = await page.evaluate(() => {
  const A = window.__sfu.audio, R = A.radio;
  return {
    ready: A.ready, state: A.ctx && A.ctx.state, sr: A.ctx && A.ctx.sampleRate,
    buses: !!(A.master && A.musicBus && A.engineBus && A.fxBus && A.ambienceBus && A.comp),
    connected: A.master.numberOfOutputs > 0 && A.comp.numberOfOutputs > 0,
    radioItems: R.items.map((x) => x.type + ':' + x.id), playing: R.playing, kind: A.trackKind, title: A.trackTitle,
    label: document.getElementById('music-name').textContent, voiceLabel: A.voice.label, voiceType: A.voice.type,
    voiceSample: !!A.voice.sample, bank: A.bank.summary(), amb: A._ambKind,
  };
});
check('audio graph builds after a user gesture', boot.ready && !!boot.sr && boot.buses && boot.connected, { state: boot.state, sr: boot.sr });
check('radio starts on the menu theme', boot.playing && boot.title && boot.label === boot.title, { title: boot.title, kind: boot.kind, label: boot.label });
if (PACK) {
  check('recorded pack detected (engines + fx + music)', boot.bank.length >= 18, boot.bank.length);
  check('menu theme is the recorded track', boot.kind === 'sample', boot.title);
  check('car voice uses a recorded sample', boot.voiceSample === true, boot.voiceLabel);
  await page.waitForFunction(() => { const el = window.__sfu.audio.radio._el; return !!(el && el.readyState >= 2 && el.currentTime > 0.15); }, null, { timeout: 8000 }).catch(() => {});
  const elInfo0 = await page.evaluate(() => { const el = window.__sfu.audio.radio._el; return el ? { vol: +el.volume.toFixed(2), paused: el.paused, t: +el.currentTime.toFixed(2), dur: +el.duration.toFixed(1), src: el.src.split('/').pop() } : null; });
  check('recorded music element plays with non-zero volume (not Web Audio routed)', !!elInfo0 && elInfo0.vol > 0.05 && elInfo0.paused === false && elInfo0.t > 0.1 && elInfo0.src === 'lost_in_the_snow_wave.ogg', elInfo0);
} else {
  check('no pack: synth fallback, nothing requested', boot.bank.length === 0 && boot.kind === 'synth', { bank: boot.bank, title: boot.title });
  check('car voice is the synth fallback', boot.voiceSample === false && boot.voiceLabel.length > 0, boot.voiceLabel);
}

// ---------- 3. radio next / previous + label
const r1 = await page.evaluate(async () => {
  const A = window.__sfu.audio, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const seq = [A.trackTitle];
  document.getElementById('radio-next').click(); await sleep(700); seq.push(A.trackTitle);
  document.getElementById('radio-next').click(); await sleep(700); seq.push(A.trackTitle);
  document.getElementById('radio-prev').click(); await sleep(700); seq.push(A.trackTitle);
  return { seq, label: document.getElementById('music-name').textContent, title: A.trackTitle, playing: A.radio.playing, manual: A.radio.manual, hud: document.getElementById('radio-hud-title').textContent };
});
check('radio next / previous change tracks and the on-screen name', r1.seq[0] !== r1.seq[1] && r1.seq[1] !== r1.seq[2] && r1.seq[3] === r1.seq[1] && r1.label === r1.title && r1.hud === r1.title && r1.playing, r1);

// ---------- 4. sound panel sliders + mute persist in localStorage
await page.click('#btn-sound');
await page.waitForTimeout(150);
const panelOpen = await page.evaluate(() => !document.getElementById('sound-panel').classList.contains('hidden') && document.querySelectorAll('#radio-list .radio-row').length);
check('sound panel opens with a playlist', panelOpen >= 5, { rows: panelOpen });
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'phase6-panel.jpg'), type: 'jpeg', quality: 82 });
const slid = await page.evaluate(() => {
  const set = (id, v) => { const el = document.getElementById(id); el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  set('vol-master', 72); set('vol-music', 33); set('vol-engine', 88); set('vol-effects', 41);
  return { stored: JSON.parse(localStorage.getItem('sfu-sound-v1')), vol: { ...window.__sfu.audio.vol }, labels: ['val-master', 'val-music', 'val-engine', 'val-effects'].map((i) => document.getElementById(i).textContent) };
});
check('sliders update volume and localStorage', slid.stored && slid.vol.master === 0.72 && slid.vol.music === 0.33 && slid.vol.engine === 0.88 && slid.vol.effects === 0.41 && slid.stored.music === 0.33, slid);
await page.click('#btn-mute');
await page.waitForTimeout(80);
const muted = await page.evaluate(() => ({ muted: window.__sfu.audio.muted, stored: JSON.parse(localStorage.getItem('sfu-sound-v1')).muted, text: document.getElementById('btn-mute').textContent }));
check('mute button toggles and saves', muted.muted === true && muted.stored === true && muted.text === 'MUTED', muted);
await page.click('#btn-mute'); // back on

// reload: settings come back from localStorage
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__sfuReady === true, null, { timeout: 150000 });
const afterReload = await page.evaluate(() => ({ before: { ready: window.__sfu.audio.ready, vol: { ...window.__sfu.audio.vol } }, slider: document.getElementById('vol-music').value }));
check('slider values survive a reload (before any gesture)', afterReload.before.ready === false && afterReload.before.vol.master === 0.72 && afterReload.before.vol.engine === 0.88 && afterReload.slider === '33', afterReload);
await page.mouse.click(20, 700);
await page.waitForTimeout(800);
const gains = await page.evaluate(() => ({ master: +window.__sfu.audio.master.gain.value.toFixed(2), music: +window.__sfu.audio.musicBus.gain.value.toFixed(2), engine: +window.__sfu.audio.engineBus.gain.value.toFixed(2), fx: +window.__sfu.audio.fxBus.gain.value.toFixed(2), ready: window.__sfu.audio.ready }));
await page.waitForTimeout(300);
const gains2 = await page.evaluate(() => ({ master: +window.__sfu.audio.master.gain.value.toFixed(2), music: +window.__sfu.audio.musicBus.gain.value.toFixed(2), engine: +window.__sfu.audio.engineBus.gain.value.toFixed(2), fx: +window.__sfu.audio.fxBus.gain.value.toFixed(2) }));
check('audio graph uses the saved volumes after reload', gains2.master === 0.72 && gains2.music === 0.33 && gains2.engine === 0.88 && gains2.fx === 0.41, gains2);

// ---------- 5. every car voice: type, label, sample (pack) or synth fallback, spool/cut/EVer behaviour
const voices = await page.evaluate(async () => {
  const S = window.__sfu, A = S.audio, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = [];
  for (const car of S.CARS) {
    const info = A.setCar(car);
    const v = A.voice, ev = v.type === 'ev';
    let maxSpool = 0, maxCut = 0, gearsSeen = 1, sv = null, scrVol = 0;
    for (let i = 0; i < 90; i++) {
      const gear = Math.min(6, 1 + Math.floor(i / 15));
      gearsSeen = Math.max(gearsSeen, gear);
      const rpm = Math.min(1, 0.22 + ((i % 15) / 14) * 0.78);
      A.updateCar(1 / 60, { rpm, gear, throttle: 1, boosting: i > 45 && i < 75 ? 1 : 0, active: true, running: true, vF: 40, slip: 3.5, handbrake: false, braking: false, turboMod: 1, exhaustMod: 2 });
      maxSpool = Math.max(maxSpool, v.spool); maxCut = Math.max(maxCut, v.cutT);
      if (i === 60 && v.sample) sv = { vol: +v.sample.el.volume.toFixed(2), paused: v.sample.el.paused, rate: +v.sample.el.playbackRate.toFixed(2) };
      if (v.screechSample) scrVol = Math.max(scrVol, v.screechSample.el.volume);
    }
    await sleep(150);
    if (v.sample) sv = { vol: +v.sample.el.volume.toFixed(2), paused: v.sample.el.paused, rate: +v.sample.el.playbackRate.toFixed(2) };
    // redline + lift-off
    for (let i = 0; i < 30; i++) A.updateCar(1 / 60, { rpm: 1, gear: 6, throttle: 1, boosting: 0, active: true, running: true, vF: 60, slip: 0, handbrake: false, braking: false, turboMod: 1, exhaustMod: 2 });
    for (let i = 0; i < 25; i++) A.updateCar(1 / 60, { rpm: 0.8, gear: 6, throttle: 0, boosting: 0, active: true, running: true, vF: 50, slip: 0, handbrake: false, braking: false, turboMod: 1, exhaustMod: 2 });
    await sleep(120);
    out.push({ id: car.id, want: car.eng, type: info.type, label: info.label, sample: info.sample, loaded: info.sampleLoaded, spool: +maxSpool.toFixed(2), cut: +maxCut.toFixed(3), gearsSeen, wasActive: v.wasActive, screechSample: !!v.screechSample, nitroSample: !!v.nitroSample, sv, scrVol: +scrVol.toFixed(2) });
  }
  A.silenceCar();
  return out;
});
for (const v of voices) {
  const audible = PACK ? (v.sv && v.sv.vol > 0.05 && v.sv.paused === false && v.sv.rate > 0.3 && v.scrVol > 0.02) : true;
  const ok = v.type === v.want && v.label && v.gearsSeen === 6 && v.wasActive === true && (v.type === 'ev' ? v.spool === 0 && v.cut === 0 : v.spool > 0.2 && v.cut > 0) && (PACK ? v.loaded : !v.loaded) && audible;
  check('voice ' + v.id + ' (' + v.type + ')', ok, { label: v.label, sample: v.sample, loaded: v.loaded, spool: v.spool, cut: v.cut, sv: v.sv, scrVol: v.scrVol });
}

// ---------- 6. one-shots and loops do not throw
const shots = await page.evaluate(() => {
  const A = window.__sfu.audio; const out = {};
  try {
    A.crash(0.9); A.blowoff(); A.boostStart(); A.setBoost(1); A.setScreech(0.8); A.boostEnd(); A.setBoost(0); A.setScreech(0);
    A.beep(440, 0.1, 0.2); A.beep(880, 0.3, 0.25); A.chime(); A.warn(); A.cash(); A.click(); A.jingle(true); A.jingle(false);
    A.silenceCar(); A.updateEngine(0, 0, false, false);
    out.ok = true;
  } catch (e) { out.ok = false; out.err = String(e && e.message); }
  return out;
});
check('crash / blow-off / nitro / screech / UI stingers run without errors', shots.ok === true, shots);

// ---------- 7. local music files (the gitignored music/ folder) via the file picker
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sfu-music-'));
const w1 = makeWav(path.join(tmp, 'My Local Anthem.wav'), 1.4, 330);
const w2 = makeWav(path.join(tmp, 'second_track.wav'), 1.2, 520);
const beforeLocal = await page.evaluate(() => window.__sfu.audio.playlist.length);
await page.setInputFiles('#music-pick', [w1, w2]);
await page.waitForTimeout(900);
const local = await page.evaluate(() => {
  const A = window.__sfu.audio;
  return { len: A.playlist.length, kind: A.trackKind, title: A.trackTitle, label: document.getElementById('music-name').textContent, playing: A.radio.playing, info: document.getElementById('music-local-info').textContent, localItems: A.playlist.filter((x) => x.type === 'local').map((x) => x.title) };
});
check('local music files load, play and show their name', local.len === beforeLocal + 2 && local.kind === 'local' && local.title === 'MY LOCAL ANTHEM' && local.label === local.title && local.playing, local);
const locNext = await page.evaluate(async () => { const A = window.__sfu.audio, sleep = (ms) => new Promise((r) => setTimeout(r, ms)); document.getElementById('radio-next').click(); await sleep(700); return { title: A.trackTitle, kind: A.trackKind }; });
check('next goes to the second local track', locNext.title === 'SECOND TRACK' && locNext.kind === 'local', locNext);

// ---------- 8. race: engine update in the real frame loop, radio pill, garages ambience switch
const race = await page.evaluate(async () => {
  const S = window.__sfu, A = S.audio, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  S.startById('sprint', 'spr_market');
  await sleep(250);
  S.skipCountdown();
  S.sim(1.2, { throttle: true });
  await sleep(400);
  return { screen: S.screen, state: S.race && S.race.state, hudShown: !document.getElementById('hud').classList.contains('hidden'), pill: !!document.getElementById('radio-hud'), pillTitle: document.getElementById('radio-hud-title').textContent, pillPrev: !!document.getElementById('radio-hud-prev'), pillNext: !!document.getElementById('radio-hud-next'), amb: A._ambKind, title: A.trackTitle, playing: A.radio.playing };
});
check('race HUD shows the radio pill with prev/next and a track name', race.screen === 'race' && race.hudShown && race.pill && race.pillTitle && race.pillPrev && race.pillNext, race);
check('race audio running with race ambience', race.amb === 'race' && race.playing === true, { title: race.title, amb: race.amb });
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'phase6-race.jpg'), type: 'jpeg', quality: 82 });
const back = await page.evaluate(async () => {
  const S = window.__sfu, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.getElementById('btn-pause').click(); await sleep(150);
  document.getElementById('pause-quit').click(); await sleep(300);
  const m = { screen: S.screen, amb: window.__sfu.audio._ambKind };
  document.getElementById('btn-garage').click(); await sleep(400);
  m.garage = S.screen; m.amb2 = window.__sfu.audio._ambKind;
  document.querySelector('#garage [data-back="menu"]').click(); await sleep(300);
  m.amb3 = window.__sfu.audio._ambKind;
  return m;
});
check('ambience switches menu -> garage -> menu', back.amb === 'city' && back.amb2 === 'garage' && back.amb3 === 'city', back);

// ---------- 9. no console errors
await page.waitForTimeout(400);
check('zero console / page errors', errs.length === 0, errs.slice(0, 8));

await browser.close();
console.log(fails === 0 ? 'PHASE6 SOUND: ALL PASS' : 'PHASE6 SOUND: ' + fails + ' FAILED');
process.exit(fails === 0 ? 0 : 1);
