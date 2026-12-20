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
const w1 = makeWav(path.join(tmp, 'My Local Anthem.wav'), 6, 330);
const w2 = makeWav(path.join(tmp, 'second_track.wav'), 6, 520);
const beforeLocal = await page.evaluate(() => window.__sfu.audio.playlist.length);
await page.setInputFiles('#music-pick', [w1, w2]);
await page.waitForFunction(() => window.__sfu.audio.trackKind === 'local' && window.__sfu.audio.trackTitle === 'MY LOCAL ANTHEM', null, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(250);
const local = await page.evaluate(() => {
  const A = window.__sfu.audio;
  return { len: A.playlist.length, kind: A.trackKind, title: A.trackTitle, label: document.getElementById('music-name').textContent, playing: A.radio.playing, info: document.getElementById('music-local-info').textContent, localItems: A.playlist.filter((x) => x.type === 'local').map((x) => x.title) };
});
check('local music files load, play and show their name', local.len === beforeLocal + 2 && local.kind === 'local' && local.title === 'MY LOCAL ANTHEM' && local.label === local.title && local.playing, local);
const locNext = await page.evaluate(async () => { const A = window.__sfu.audio, sleep = (ms) => new Promise((r) => setTimeout(r, ms)); document.getElementById('radio-next').click(); let w = 0; while (A.trackTitle !== 'SECOND TRACK' && w < 4000) { await sleep(100); w += 100; } return { title: A.trackTitle, kind: A.trackKind, waited: w }; });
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

// ---------- 9. Q10: every car has its own engine model (firing order, waves, cam, turbo, exhaust)
const prof = await page.evaluate(() => {
  const S = window.__sfu, A = S.audio, out = [];
  for (const car of S.CARS) {
    A.setCar(car);
    const p = A.voice.profile;
    out.push({ id: car.id, p: p.id, mode: p.mode, cyl: p.cyl, order: p.order, firing: p.firing, turbo: p.turbo, cam: !!p.cam,
      sig: JSON.stringify([p.waves.lo, p.waves.mid, p.waves.hi, p.fLo, p.fHi, p.lump, p.exhBand, p.whLo || 0, p.whHi || 0, p.cam ? p.cam.at : 0]) });
  }
  A.setCar(S.CARS[0]);
  return out;
});
const sigs = new Set(prof.map((x) => x.sig));
check('Q10: every car maps to its own engine profile (distinct waves / tuning)', prof.length === 9 && sigs.size === 9 && prof.every((x) => x.p === x.id), prof.map((x) => x.id + ':' + x.order).join(' | '));
const wantP = { kite: ['piston', 4, '1-3-4-2', true, true], kaze: ['piston', 6, '1-5-3-6-2-4', true, false], bayline: ['piston', 8, '1-5-4-2-6-3-7-8', false, false], aurelia: ['piston', 6, '1-5-3-6-2-4', true, false], vortex: ['piston', 12, '1-7-5-11-3-9-6-12-2-8-4-10', false, false], phantom: ['piston', 12, '1-12-5-8-3-10-6-7-2-11-4-9', false, false], ferrari: ['piston', 8, '1-8-3-6-4-5-2-7', true, false], rivian: ['ev', 0, 'quad motor', false, false], tesla: ['ev', 0, 'tri motor', false, false] };
const badProf = prof.filter((x) => { const w = wantP[x.id]; return !w || x.mode !== w[0] || x.cyl !== w[1] || x.order !== w[2] || (x.turbo > 0) !== w[3] || x.cam !== w[4]; });
check('Q10: cylinder count, firing order, turbo and cam change match each car', badProf.length === 0, badProf.map((x) => x.id));

// offline render of each car at high rpm: non-silent and a different spectrum per car
const render = await page.evaluate(async () => {
  const S = window.__sfu, A = S.audio, EV = A.voice.constructor;
  const sr = 8000, N = Math.floor(sr * 0.9), bands = [60, 120, 240, 480, 960, 1920, 3200], out = [];
  const goertzel = (d, f) => { const w = 2 * Math.PI * f / sr, c = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (let i = Math.floor(sr * 0.35); i < d.length; i++) { const s = d[i] + c * s1 - s2; s2 = s1; s1 = s; } return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) / d.length; };
  for (const car of S.CARS) {
    const oc = new OfflineAudioContext(1, N, sr);
    const master = oc.createGain(); master.connect(oc.destination);
    const nb = oc.createBuffer(1, sr, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const fake = { ctx: oc, engineBus: master, fxBus: master, noiseBuf: nb, ready: true, bank: { hasEngine: () => false, hasFx: () => false, engineUrl: () => null, fxUrl: () => null }, engineMix: () => 1, fxMix: () => 1, fx: () => {} };
    const v = new EV(fake); v.setCar(car);
    for (let i = 0; i < 40; i++) v.update(1 / 60, { rpm: 0.92, gear: 4, throttle: 1, boosting: 0, active: true, running: true, vF: 55, slip: 0, handbrake: false, braking: false, turboMod: 0, exhaustMod: 0 });
    const buf = await oc.startRendering(); const d = buf.getChannelData(0);
    let rms = 0, zc = 0; for (let i = 0; i < d.length; i++) { rms += d[i] * d[i]; if (i && (d[i] >= 0) !== (d[i - 1] >= 0)) zc++; }
    const spec = bands.map((f) => goertzel(d, f)), tot = spec.reduce((a, b) => a + b, 0) || 1;
    const norm = spec.map((x) => +(x / tot).toFixed(3));
    out.push({ id: car.id, rms: +Math.sqrt(rms / d.length).toFixed(3), zc, norm, centroid: Math.round(norm.reduce((a, b, i) => a + b * bands[i], 0)) });
  }
  return out;
});
check('Q10: every car renders non-silent audio offline without errors', render.length === 9 && render.every((r) => r.rms > 0.01), render.map((r) => r.id + ':' + r.rms).join(' '));
let minDist = 9; const close = [];
for (let i = 0; i < render.length; i++) for (let j = i + 1; j < render.length; j++) { const a = render[i].norm, b = render[j].norm; let d = 0; for (let k = 0; k < a.length; k++) d += Math.abs(a[k] - b[k]); d /= 2; if (d < minDist) minDist = d; if (d < 0.04) close.push(render[i].id + '/' + render[j].id + '=' + d.toFixed(3)); }
check('Q10: rendered engine spectra differ for every pair of cars', close.length === 0, { minDist: +minDist.toFixed(3), close, centroid: render.map((r) => r.id + ':' + r.centroid).join(' ') });

// ---------- 10. Q10: garage rev test (side-by-side listen, auto rev, restore on exit)
const rev0 = await page.evaluate(() => new Promise((res) => { document.getElementById('btn-garage').click(); setTimeout(() => { const b = document.getElementById('revtest'); const r = b.getBoundingClientRect(); res({ screen: window.__sfu.screen, bar: !!b && r.width > 50 && r.height > 10, car: document.getElementById('rv-car').textContent, type: document.getElementById('rv-type').textContent, api: !!window.__sfuRev, voice: window.__sfu.audio.voice.carId, btn: !!document.getElementById('rv-hold') && !!document.getElementById('rv-auto') }); }, 500); }));
check('rev test: bar shows in the garage with car name, engine type and buttons', rev0.screen === 'garage' && rev0.bar && rev0.btn && rev0.car.length > 3 && rev0.type.length > 3 && rev0.api && !!rev0.voice, rev0);
const rev1 = await page.evaluate(async () => {
  const A = window.__sfu.audio, R = window.__sfuRev, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const first = A.voice.carId, p0 = A.voice.profile.id;
  document.getElementById('rv-next').click(); await sleep(350);
  const second = A.voice.carId, p1 = A.voice.profile.id, label = document.getElementById('rv-car').textContent, type = document.getElementById('rv-type').textContent;
  document.getElementById('rv-auto').click();
  let w = 0; while (R.rpm < 0.9 && w < 3000) { await sleep(100); w += 100; }
  return { first, second, p0, p1, label, type, mode: R.mode, rpm: +R.rpm.toFixed(2), thr: R.throttle, autoT: +R.autoT.toFixed(2), waited: w, voice: A.voice.carId, idx: R.idx, btn: document.getElementById('rv-auto').textContent };
});
check('rev test: next button swaps the car and its engine voice', rev1.first !== rev1.second && rev1.p0 !== rev1.p1 && rev1.label.length > 3 && rev1.type.length > 3, rev1);
check('rev test: AUTO REV pulls the engine to the redline', rev1.mode === 'auto' && rev1.rpm > 0.85 && rev1.thr > 0.9 && rev1.btn === 'STOP', { mode: rev1.mode, rpm: rev1.rpm, thr: rev1.thr, btn: rev1.btn });
const rev2 = await page.evaluate(async () => {
  const A = window.__sfu.audio, R = window.__sfuRev, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const at = R.idx; let w = 0; while (R.idx === at && w < 5000) { await sleep(120); w += 120; }
  const advanced = R.idx, voice = A.voice.carId, mode = R.mode;
  document.getElementById('rv-auto').click(); await sleep(200);
  return { at, advanced, voice, mode, after: R.mode };
});
check('rev test: AUTO REV moves on to the next car by itself and stops cleanly', rev2.advanced === (rev2.at + 1) % 9 && rev2.mode === 'auto' && rev2.after === 'idle', rev2);
const rev3 = await page.evaluate(async () => {
  const S = window.__sfu, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.querySelector('#garage [data-back="menu"]').click(); await sleep(450);
  return { screen: S.screen, voice: S.audio.voice.carId, mine: S.save.carId, active: window.__sfuRev.active, amb: S.audio._ambKind };
});
check('rev test: leaving the garage puts the player car voice back', rev3.screen === 'menu' && rev3.voice === rev3.mine && rev3.active === false && rev3.amb === 'city', rev3);

// ---------- 11. no console errors
await page.waitForTimeout(400);
check('zero console / page errors', errs.length === 0, errs.slice(0, 8));

await browser.close();
console.log(fails === 0 ? 'PHASE6 SOUND: ALL PASS' : 'PHASE6 SOUND: ' + fails + ' FAILED');
process.exit(fails === 0 ? 0 : 1);
