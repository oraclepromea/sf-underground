// SF Underground - main controller: save data, renderer, screens, HUD, minimap, input and frame loop.
import * as THREE from './three.js';
// RENDERFX: renderer, post-processing and quality switch live in ./renderfx.js
import { createRenderer, createRenderFX } from './renderfx.js';
import { createRacetime } from './racetime.js';
import * as D from './data.js';
import { AudioEngine } from './audio.js';
import { buildWorld, terrainHeight, surfaceHeight, sfWays } from './world.js';
import { buildShowroom } from './showroom.js';
import { disposeCar, buildGlbRigOnly } from './car.js';
import { openEvents, setEventsTab } from './events.js';
import { openGarage } from './garage.js';
import { race, initPlay, startRaceNow as startRaceNowImpl, startFreeRoam as startFreeRoamImpl, updateRace, updateRaceCamera, resetCarOnRoad, clearRace as clearRaceImpl, cameraSnap, cameraInfo, cameraPanInfo, setCameraPanDragging, addCameraPan } from './play.js';
import { player, ensurePlayerVisual, syncCar, applyUpgradeRefresh, sparks, addShake } from './playbase.js';
import { airPre, airPost, airVisual, airInfo, initAir, setAirCollider } from './air.js'; // PHASE5

import { initGuide, updateGuide } from './guide.js';
import { createGamepad } from './gamepad.js';
import { initFun, funReset, funPop, funState } from './fun.js';
import { initSoundUI } from './soundui.js'; // PHASE6
import { initRevTest } from './revtest.js'; // PHASE6
// CAMERA HOTKEYS: free camera views, orbit/pitch, reset and the saved view.
import * as camKeys from './camerakeys.js';
import { initGPS, bindMinimapEvents, updateGPSHUD } from './gps.js';

export const $ = (id) => document.getElementById(id);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
export const fmtTime = (t) => { if (t == null || !isFinite(t)) return '--:--'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };
const isMobile = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || innerWidth < 820;
let racetime = null;

// =================================================================== Save
const SAVE_KEY = 'sf-underground-save-v1';
function freshCarEntry(carId) {
  const car = D.CAR_BY_ID[carId];
  const freePaints = D.PAINTS.filter((p) => p.cost === 0).map((p) => p.id);
  const defPaint = D.PAINTS.find((p) => p.hex.toLowerCase() === car.defaultPaint.toLowerCase());
  const m = D.defaultMods(car.defaultPaint);
  if (defPaint && !freePaints.includes(defPaint.id)) freePaints.push(defPaint.id);
  return { owned: true, mods: m, paints: freePaints, neons: [], max: { engine: 0, turbo: 0, nitrous: 0, exhaust: 0, rims: 0, spoiler: 0, kit: 0, tint: 1, finish: 0 } };
}
function defaultSave() { return { v: 1, crew: '', cash: D.START_CASH, respect: 0, carId: 'kite', cars: { kite: freshCarEntry('kite') }, rivalsBeaten: 0, best: {}, earned: {}, music: true, sfx: true, distance: 0, steerSens: 1 }; }
function loadSave() {
  const d = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return d;
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return d;
    for (const k of ['crew', 'cash', 'respect', 'carId', 'rivalsBeaten', 'best', 'earned', 'music', 'sfx', 'distance', 'steerSens']) if (s[k] !== undefined) d[k] = s[k];
    d.steerSens = clamp(Number(d.steerSens) || 1, 0.5, 1.5);
    if (s.cars && typeof s.cars === 'object') {
      for (const id in s.cars) {
        if (!D.CAR_BY_ID[id] || !s.cars[id] || !s.cars[id].owned) continue;
        const base = freshCarEntry(id), e = s.cars[id];
        base.mods = { ...base.mods, ...(e.mods || {}) };
        base.paints = Array.from(new Set([...base.paints, ...(e.paints || [])]));
        base.neons = Array.isArray(e.neons) ? e.neons : [];
        base.max = { ...base.max, ...(e.max || {}) };
        d.cars[id] = base;
      }
    }
    if (!d.cars[d.carId]) d.carId = Object.keys(d.cars)[0] || 'kite';
    if (!d.cars.kite) d.cars.kite = freshCarEntry('kite');
  } catch (e) { /* corrupt or blocked storage: start fresh */ }
  return d;
}
export const save = loadSave();
export function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

// =================================================================== renderer
const canvasEl = $('gl');
let renderer;
try {
  // RENDERFX: pixel ratio cap 2, sRGB output, ACES, PCFSoft shadows
  renderer = createRenderer(canvasEl, isMobile);
} catch (e) { $('loading').innerHTML = '<div class="ld-logo">WEBGL NOT AVAILABLE</div>'; throw e; }

export const world = buildWorld(renderer, { mobile: isMobile });
export const showroom = buildShowroom(world.env);
export const audio = new AudioEngine();
export const raceCam = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 5200);
const menuCam = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.2, 5200);

// RENDERFX: selective bloom, AO, SMAA, vignette, chromatic aberration, dither, speed blur, quality
const fx = createRenderFX({ renderer, world, showroom, cameras: { race: raceCam, menu: menuCam }, mobile: isMobile });
fx.onQualityChange((name) => { if (typeof toast === 'function') toast('GRAPHICS: ' + name.toUpperCase()); });
fx.bindQualityUI();

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  fx.resize(w, h);
  raceCam.aspect = w / h; raceCam.updateProjectionMatrix();
  menuCam.aspect = w / h; menuCam.updateProjectionMatrix();
  showroom.resize(w / h);
}
window.addEventListener('resize', onResize);
onResize();

initPlay();
// PHASE5: airborne physics hooks (launch off crests and jump ramps, landing bounce, no steering in the air)
initAir({ onLand: (impact) => { if (impact > 2) addShake(Math.min(0.8, impact / 14)); if (sparks) sparks.spawn(player.x, (player.y || 0) + 0.35, player.z, Math.min(12, 3 + impact * 0.6), 5); } });
setAirCollider((x, z, r) => world.collideCircle(x, z, r));
initGuide(world);
initFun({
  audio, save, money, writeSave, getRace: () => race,
  onApply: () => applyUpgradeRefresh(),
});

// =================================================================== screens & UI
const els = { menu: $('menu'), events: $('events'), garage: $('garage'), hud: $('hud'), pause: $('pause'), results: $('results'), loading: $('loading'), audiobar: $('audiobar') };
export function setScreen(name) {
  screen = name;
  paused = false; // leaving or entering a screen always clears a stale pause, so the next race can never start frozen
  const map = { menu: els.menu, events: els.events, garage: els.garage, race: els.hud, results: els.results };
  for (const k in map) map[k].classList.toggle('hidden', k !== name);
  els.audiobar.classList.toggle('hidden', name === 'race' || name === 'results');
  // RENDERFX: point the post chain at the active scene/camera
  if (name === 'garage') fx.setView(showroom.scene, showroom.camera);
  else fx.setView(world.scene, name === 'race' || name === 'results' ? raceCam : menuCam);
  els.pause.classList.add('hidden');
  audio.setAmbience(name === 'garage' ? 'garage' : name === 'race' ? 'race' : 'city'); // PHASE6
  // STORY HOOK: tell the standalone story overlay (src/story.js) when another screen takes over.
  if (window.SFStory && typeof window.SFStory.onScreen === 'function') window.SFStory.onScreen(name);
  // Restore saved daylight when leaving a race screen (menu, events, garage).
  if (racetime && (name === 'menu' || name === 'events' || name === 'garage') && racetime.active) racetime.restore();
}
function setMusicLabel(name) { const el = $('music-name'); if (el) el.textContent = save.music ? ((audio.trackTitle /* PHASE6 */) || D.TRACK_NAMES[name] || '—') : 'MUTED'; }
export function setMusic(name) { if (audio.ready) audio.play(name); setMusicLabel(name); updateToggleLabels(); }
export function syncMusicForScreen() {
  if (!audio.ready) return;
  if (screen === 'race' && race) audio.play(race.music); else audio.play('fogline');
  setMusicLabel(audio.trackName); updateToggleLabels();
}
export function ensureAudio() {
  if (!audio.ready) { audio.init(); if (!audio.ready) return; audio.setMusicOn(save.music); audio.setSfxOn(save.sfx); syncMusicForScreen(); }
  else if (audio.ctx.state === 'suspended') audio.ctx.resume();
}
window.addEventListener('pointerdown', ensureAudio);
window.addEventListener('keydown', ensureAudio);

export function updateMenuTexts() {
  $('menu-cash').textContent = money(save.cash);
  $('menu-respect').textContent = save.respect;
  $('menu-rank').textContent = D.rankOf(save.respect);
  $('menu-car').textContent = D.CAR_BY_ID[save.carId].name + ' · ' + (D.CAR_BY_ID[save.carId].plate || '');
  if (document.activeElement !== $('crew-name')) $('crew-name').value = save.crew || '';
  els.loading.classList.add('hidden');
}
function goMenu() {
  paused = false;
  clearRace(); ensurePlayerVisual(); placeShowcase();
  player.stats = D.computeStats(D.CAR_BY_ID[save.carId], save.cars[save.carId].mods);
  updateMenuTexts(); setScreen('menu'); syncMusicForScreen(); audio.silenceCar();
}

// =================================================================== results
function showResults(res, kind, def) {
  $('res-title').textContent = res.title;
  $('res-title').className = res.win ? 'win' : 'lose';
  $('res-sub').textContent = res.sub || '';
  try {
    const t = race && race.timeOfDay;
    if (t) {
      const cur = $('res-sub').textContent;
      $('res-sub').textContent = cur ? (cur + ' · ' + String(t).toUpperCase()) : String(t).toUpperCase();
    }
  } catch (e) { /* ignore */ }
  $('res-rows').innerHTML = res.rows.map(([k, v]) => `<div class="res-row"><span>${k}</span><b>${v}</b></div>`).join('');
  const box = $('res-buttons'); box.innerHTML = '';
  for (const b of res.buttons) {
    const btn = document.createElement('button'); btn.className = 'btn ' + (b.main ? 'btn-main' : ''); btn.textContent = b.label;
    btn.addEventListener('click', () => {
      audio.click();
      if (b.act === 'retry') startRaceNow(b.kind || kind, b.def || def);
      else if (b.act === 'events') openEvents(kind === 'rival' ? 'rivals' : kind === 'sprint' ? 'sprints' : 'checkpoints');
      else if (b.act === 'hub') goMenu();
    });
    box.appendChild(btn);
  }
  setScreen('results');
}
export { showResults };

// =================================================================== pause
function setPaused(v) {
  if (!race || screen !== 'race') return;
  paused = v;
  els.pause.classList.toggle('hidden', !paused);
  if (paused) { audio.setScreech(0); audio.setBoost(0); audio.updateEngine(0, 0, false, false); }
  updateToggleLabels();
}
function updateToggleLabels() {
  $('btn-sfx').textContent = save.sfx ? 'SFX ON' : 'SFX OFF';
  $('pause-music').textContent = 'MUSIC: ' + (save.music ? 'ON' : 'OFF');
  $('pause-sfx').textContent = 'SFX: ' + (save.sfx ? 'ON' : 'OFF');
  $('btn-sfx').classList.toggle('off', !save.sfx);
  $('btn-music').classList.toggle('off', !save.music);
  setMusicLabel(audio.trackName || 'fogline');
  const db = $('btn-day'); if (db) db.textContent = save.day ? 'DAYLIGHT' : 'NIGHT';
}
function toggleMusic() { ensureAudio(); save.music = !save.music; writeSave(); audio.setMusicOn(save.music); updateToggleLabels(); }
// ---- day / night: night neon is the default; day swaps in the sun, blue sky, haze and real shadows
// Core application of a day/night mode (boolean). Used by both the saved daylight setting and race times.
function applyDayMode(on) {
  on = !!on;
  world.setDaylight(on);
  renderer.toneMappingExposure = on ? 0.95 : 1.06;
  const b = $('btn-day');
  if (b) b.textContent = on ? 'DAYLIGHT' : 'NIGHT';
  const tag = document.querySelector('.tagline');
  if (tag) tag.innerHTML = on ? 'SAN FRANCISCO <i>·</i> DAYLIGHT' : 'SAN FRANCISCO <i>·</i> AFTER DARK';
  document.body.classList.toggle('day', on);
  for (const ch of player.vis?.group?.children || []) if (ch.isSpotLight) ch.intensity = on ? 70 : 500;
  fx.setDaylight(on); // RENDERFX: day/night light, fog, exposure and grade tuning
}
function applyDaylight() {
  applyDayMode(!!save.day);
}
function toggleDaylight() {
  ensureAudio(); save.day = !save.day; writeSave(); applyDaylight(); audio.click();
  toast(save.day ? 'DAYLIGHT ON' : 'NIGHT MODE ON');
}
// Instantiate race-time controller now that the base day/night apply function exists.
racetime = createRacetime({ applyDayMode, applySavedDaylight: applyDaylight });

// ---- race time of day wrappers (apply race time on start, restore saved time on clear)
function startRaceNow(kind, def) {
  const ret = startRaceNowImpl(kind, def);
  const t = def && def.timeOfDay;
  if (t) racetime.apply(t); else racetime.restore();
  try { if (race) race.timeOfDay = t || null; } catch (e) { /* ignore */ }
  try {
    const el = document.getElementById('hud-event');
    if (el && def && def.name && t) el.textContent = def.name + ' · ' + String(t).toUpperCase();
  } catch (e) { /* ignore */ }
  return ret;
}
function startFreeRoam() {
  const ret = startFreeRoamImpl();
  racetime.restore();
  try { if (race) race.timeOfDay = null; } catch (e) { /* ignore */ }
  return ret;
}
function clearRace() {
  const ret = clearRaceImpl();
  racetime.restore();
  return ret;
}
export { startRaceNow, startFreeRoam, clearRace };
function toggleSfx() { ensureAudio(); save.sfx = !save.sfx; writeSave(); audio.setSfxOn(save.sfx); updateToggleLabels(); }
// P0-11: steering sensitivity slider (0.5 = soft, 1.0 = default, 1.5 = sharp), saved in localStorage.
function syncSteerUI() {
  const v = clamp(Number(save.steerSens) || 1, 0.5, 1.5);
  document.querySelectorAll('.steer-sens').forEach((el) => { if (document.activeElement !== el) el.value = v.toFixed(2); });
  document.querySelectorAll('.steer-sens-val').forEach((el) => { el.textContent = v.toFixed(2); });
}
function bindSteerUI() {
  document.querySelectorAll('.steer-sens').forEach((el) => {
    if (el.__sfuBound) return;
    el.__sfuBound = true;
    el.addEventListener('input', () => {
      save.steerSens = clamp(Number(el.value) || 1, 0.5, 1.5);
      writeSave(); syncSteerUI();
    });
  });
  syncSteerUI();
}


// =================================================================== HUD
const hud = { speed: $('speed-val'), gear: $('gear'), nitro: $('nitro-fill'), nitroBox: $('nitro'), event: $('hud-event'), pos: $('hud-pos'), cp: $('hud-cp'), time: $('hud-time'), bar: $('hud-bar-fill'), barBox: $('hud-bar'), mm: $('minimap'), count: $('countdown'), toast: $('toast'), boostfx: $('boostfx'), speedlines: $('speedlines'), boostTag: $('boost-tag') };
const mmCtx = hud.mm.getContext('2d');
const tachoEl = $('tacho'), tCtx = tachoEl ? tachoEl.getContext('2d') : null;
let tachoGlow = 0, needleNow = 0;
// Live HUD state (P0-5): written every frame from the live car state in every mode. Tests read this.
let hudState = { kmh: 0, rpm: 0, gear: 'N', nitro: 1, needle: 0, boosting: false, mode: 'menu' };

// Round dial, laid out in separate zones that never touch the tick ring or each other (P0-6):
//   outer ring  : N2O charge arc + rpm tick ring (r 0.75R..0.86R) and rpm numerals (r 0.66R)
//   centre      : needle hub (r <= 0.07R) and needle
//   lower wedge : big speed number, KM/H label and gear chip, each in its own row
function drawTacho(kmh, rpm, gearLabel, charge, boosting) {
  if (!tCtx) return;
  const W = tachoEl.width, H = tachoEl.height, cx = W / 2, cy = H / 2, R = W * 0.44;
  const t = tCtx; t.clearRect(0, 0, W, H);
  tachoGlow += ((boosting ? 1 : 0) - tachoGlow) * 0.2;
  const bg = t.createRadialGradient(cx, cy - R * 0.2, R * 0.1, cx, cy, R * 1.05);
  bg.addColorStop(0, 'rgba(22,34,54,0.94)'); bg.addColorStop(0.72, 'rgba(8,12,22,0.94)'); bg.addColorStop(1, 'rgba(2,4,9,0.96)');
  t.beginPath(); t.arc(cx, cy, R * 1.02, 0, 7); t.fillStyle = bg; t.fill();
  t.lineWidth = 5; t.strokeStyle = 'rgba(130,170,220,0.55)'; t.stroke();
  const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
  t.lineCap = 'round'; t.lineWidth = 12; t.strokeStyle = 'rgba(40,70,100,0.45)';
  t.beginPath(); t.arc(cx, cy, R * 0.99, a0, a1); t.stroke();
  t.strokeStyle = boosting ? '#9ff6ff' : '#19a9d8'; t.shadowColor = '#19e3ff'; t.shadowBlur = boosting ? 26 + tachoGlow * 22 : 10;
  const nEnd = a0 + (a1 - a0) * Math.max(0, Math.min(1, charge));
  if (charge > 0.004) { t.beginPath(); t.arc(cx, cy, R * 0.99, a0, nEnd); t.stroke(); }
  t.shadowBlur = 0;
  for (let i = 0; i <= 9; i++) {
    const f = i / 9, a = a0 + (a1 - a0) * f;
    const r1 = R * 0.86, r2 = R * (i >= 7 ? 0.75 : 0.79);
    t.strokeStyle = i >= 7 ? '#ff4054' : '#dfe9f6'; t.lineWidth = i === 0 || i === 9 ? 6 : 4;
    t.beginPath(); t.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); t.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); t.stroke();
    t.fillStyle = i >= 7 ? '#ff8090' : '#cfe0f4'; t.font = '700 ' + Math.round(W * 0.062) + 'px "Arial Black", Impact, sans-serif'; t.textAlign = 'center'; t.textBaseline = 'middle';
    t.fillText(String(i), cx + Math.cos(a) * R * 0.66, cy + Math.sin(a) * R * 0.66);
  }
  needleNow = Math.max(0, Math.min(1, rpm));
  const na = a0 + (a1 - a0) * needleNow;
  t.strokeStyle = '#ff5566'; t.shadowColor = '#ff3044'; t.shadowBlur = 14; t.lineWidth = 6;
  t.beginPath(); t.moveTo(cx - Math.cos(na) * R * 0.10, cy - Math.sin(na) * R * 0.10); t.lineTo(cx + Math.cos(na) * R * 0.72, cy + Math.sin(na) * R * 0.72); t.stroke();
  t.shadowBlur = 0; t.fillStyle = '#e8eef6'; t.beginPath(); t.arc(cx, cy, R * 0.07, 0, 7); t.fill();
  const speedStr = String(Math.round(kmh));
  t.textAlign = 'center'; t.textBaseline = 'middle';
  t.fillStyle = '#ffffff'; t.font = 'italic 900 ' + Math.round(W * 0.20) + 'px "Arial Black", Impact, sans-serif';
  t.fillText(speedStr, cx, cy + R * 0.27, R * 0.80);
  t.fillStyle = '#9fe6ff'; t.font = '800 ' + Math.round(W * 0.058) + 'px "Arial Black", Impact, sans-serif';
  t.fillText('KM/H', cx, cy + R * 0.47);
  const chipW = R * 0.36, chipH = R * 0.17, chipY = cy + R * 0.66;
  t.fillStyle = 'rgba(255,194,75,0.94)';
  const rx = cx - chipW / 2, ry = chipY - chipH / 2, rr = chipH * 0.28;
  t.beginPath(); t.moveTo(rx + rr, ry); t.lineTo(rx + chipW - rr, ry); t.quadraticCurveTo(rx + chipW, ry, rx + chipW, ry + rr); t.lineTo(rx + chipW, ry + chipH - rr); t.quadraticCurveTo(rx + chipW, ry + chipH, rx + chipW - rr, ry + chipH); t.lineTo(rx + rr, ry + chipH); t.quadraticCurveTo(rx, ry + chipH, rx, ry + chipH - rr); t.lineTo(rx, ry + rr); t.quadraticCurveTo(rx, ry, rx + rr, ry); t.closePath(); t.fill();
  t.fillStyle = '#0a1220'; t.font = 'italic 900 ' + Math.round(W * 0.075) + 'px "Arial Black", Impact, sans-serif';
  t.fillText('GEAR ' + gearLabel, cx, chipY + 1, chipW * 0.9);
}
let toastTimer = null;
export function toast(msg) {
  hud.toast.textContent = msg; hud.toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => hud.toast.classList.remove('show'), 1700);
}
export function showCountdown(text, cls) {
  hud.count.textContent = text; hud.count.className = cls || '';
  if (text) { hud.count.classList.remove('pop'); void hud.count.offsetWidth; hud.count.classList.add('pop'); }
}
export function renderCountdown(n) { if (n > 0) showCountdown(String(Math.min(3, Math.ceil(n))), ''); }

// P0-5: the HUD is driven from the live player state every frame in every mode (race, story, free roam,
// paused, after restart). It never reads a stale or zeroed copy.
export function updateHUD(inp) {
  const p = player, r = race;
  const kmh = Math.round(Math.abs(p.vF) * 3.6);
  const top = Math.max(1, (p.stats ? p.stats.topSpeed : 200) / 3.6);
  const sf = clamp(Math.abs(p.vF) / top, 0, 1);
  const gear = p.vF < -0.5 ? 'R' : Math.abs(p.vF) < 0.5 ? 'N' : String(Math.min(6, 1 + Math.floor(sf * 6 * 0.999)));
  const rpm = clamp(0.06 + sf * 0.9, 0, 1);
  p.gear = gear === 'N' || gear === 'R' ? 1 : +gear;
  p.kmh = kmh; p.rpm = rpm; p.nitro = p.charge;
  const boosting = !!(p.boosting && (!inp || inp.throttle) && (!r || r.state === 'run'));
  hudState = { kmh, rpm, gear, nitro: +p.charge.toFixed(4), needle: +needleNow.toFixed(4), boosting, mode: r ? r.kind : 'menu', state: r ? r.state : 'none' };
  hud.speed.textContent = kmh;
  hud.gear.textContent = gear;
  hud.nitro.style.width = (clamp(p.charge, 0, 1) * 100).toFixed(1) + '%';
  if (hud.nitroBox) {
    hud.nitroBox.classList.toggle('boosting', boosting);
    hud.nitroBox.classList.toggle('empty', p.charge <= 0.001);
    hud.nitroBox.setAttribute('data-charge', p.charge.toFixed(3));
  }
  hud.boostfx.classList.toggle('on', boosting);
  if (hud.speedlines) hud.speedlines.classList.toggle('on', boosting);
  if (hud.boostTag) hud.boostTag.classList.toggle('on', boosting);
  if (r) {
    hud.event.textContent = r.def.name;
    if (r.kind === 'free') {
      hud.pos.textContent = 'CRUISE'; hud.cp.textContent = ''; hud.time.textContent = fmtTime(r.elapsed); hud.barBox.style.display = 'none';
    } else {
      hud.barBox.style.display = '';
      hud.pos.textContent = r.rivals.length ? `${r.pos}/${r.rivals.length + 1}` : (r.kind === 'checkpoint' ? 'TIME ATTACK' : 'SOLO');
      hud.cp.textContent = ` · CP ${Math.min(r.nextCp, r.cps.length)}/${r.cps.length}`;
      hud.time.textContent = r.kind === 'checkpoint' ? fmtTime(Math.max(0, r.timer)) + ' LEFT' : fmtTime(r.elapsed);
      hud.time.classList.toggle('low', r.kind === 'checkpoint' && r.timer < 6);
      if (r.route && r.route.total) hud.bar.style.width = clamp(r.playerS / r.route.total, 0, 1) * 100 + '%';
    }
    drawMinimap();
    updateGPSHUD();
  }
  drawTacho(kmh, rpm, gear, p.charge, boosting);
}

const MM_R = 320; // metres from the centre of the minimap to its edge
function drawMinimap() {
  const r = race; if (!r) return;
  const c = mmCtx, S = 168, R = MM_R, info = world.mmInfo, px = player.x, pz = player.z;
  const M = (x, z) => [(x - px + R) * S / (2 * R), (z - pz + R) * S / (2 * R)];
  c.clearRect(0, 0, S, S);
  c.save(); c.beginPath(); c.rect(0, 0, S, S); c.clip();
  c.fillStyle = '#07101c'; c.fillRect(0, 0, S, S);
  const sx = (px - R - info.x0) * info.kx, sy = (pz - R - info.z0) * info.kz, sw = 2 * R * info.kx, sh = 2 * R * info.kz;
  c.globalAlpha = 0.95; c.drawImage(world.minimap, sx, sy, sw, sh, 0, 0, S, S); c.globalAlpha = 1;
  if (r.route) {
    const line = () => {
      let pen = false;
      for (const p of r.route.pts) {
        const [x0, y0] = M(p.x, p.z);
        if (x0 < -60 || x0 > S + 60 || y0 < -60 || y0 > S + 60) { if (pen) { c.stroke(); pen = false; } continue; }
        if (!pen) { c.moveTo(x0, y0); pen = true; } else c.lineTo(x0, y0);
      }
      if (pen) c.stroke();
    };
    c.beginPath(); c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = 'rgba(4,8,16,0.85)'; c.lineWidth = 6.5; line(); c.beginPath();
    c.strokeStyle = '#19e3ff'; c.lineWidth = 3.0; line();
    if (r.nextCp < r.cps.length) {
      const cp = r.cps[r.nextCp]; const [cx0, cy0] = M(cp.x, cp.z), [qx, qy] = M(px, pz);
      const pad = 10, cx = Math.max(pad, Math.min(S - pad, cx0)), cy = Math.max(pad, Math.min(S - pad, cy0));
      const dx = cx - qx, dy = cy - qy, d = Math.hypot(dx, dy) || 1;
      const pulse = 4.6 + Math.sin(performance.now() * 0.01) * 1.2;
      c.strokeStyle = cp.finish ? '#ffc24b' : '#ffffff'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(qx + dx / d * 10, qy + dy / d * 10); c.lineTo(cx - dx / d * 7, cy - dy / d * 7); c.stroke();
      c.fillStyle = cp.finish ? '#ffc24b' : '#19e3ff'; c.strokeStyle = '#ffffff'; c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, pulse, 0, 7); c.fill(); c.stroke();
    }
  }
  for (const rv of r.rivals) { const [x, y] = M(rv.x, rv.z); if (x < 0 || x > S || y < 0 || y > S) continue; c.fillStyle = '#ff3b55'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke(); }
  for (const t of r.traffic || []) { const [x, y] = M(t.x, t.z); if (x < 0 || x > S || y < 0 || y > S) continue; c.fillStyle = 'rgba(255,220,150,0.6)'; c.fillRect(x - 1.3, y - 1.3, 2.6, 2.6); }
  const [qx, qy] = M(px, pz);
  c.save(); c.translate(qx, qy); c.rotate(Math.PI - player.yaw);
  c.fillStyle = '#ffffff'; c.strokeStyle = '#0a0f18'; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(0, -9.5); c.lineTo(6.4, 6.4); c.lineTo(0, 3); c.lineTo(-6.4, 6.4); c.closePath(); c.fill(); c.stroke();
  c.restore();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.font = '700 10px system-ui, sans-serif'; c.fillText('N', 6, 13);
}

// =================================================================== menu camera + showcase
let menuTime = 0;
const SHOW = { x: 1273, z: -600, yaw: Math.PI }; // Grant Avenue road surface, Chinatown, facing the Dragon Gate
function updateMenuCamera(dt, t) {
  const y0 = terrainHeight(SHOW.x, SHOW.z);
  const a = Math.PI / 2 + Math.sin(t * 0.05) * 0.46, r = 8.2;
  menuCam.position.set(SHOW.x + Math.cos(a) * r, y0 + 1.85 + Math.sin(t * 0.09) * 0.25, SHOW.z + Math.sin(a) * r);
  menuCam.lookAt(SHOW.x, y0 + 1.1, SHOW.z - 6);
}
function placeShowcase() {
  if (!player.vis) return;
  player.vis.group.visible = true;
  syncCar(player.vis, SHOW.x, SHOW.z, SHOW.yaw, 0, 0, 0, false);
  if (player.vis.wheels && player.vis.wheels.resetSteer) player.vis.wheels.resetSteer();
  for (const ch of player.vis.group.children) if (ch.isSpotLight) ch.intensity = save.day ? 70 : 500;
}

// =================================================================== input
let screen = 'menu', paused = false;
export { screen };
const touch = { left: false, right: false, gas: false, brake: false, hand: false, boost: false };
const keys = {};
let pad = null;
// Camera view presets cycled by pad bumpers / D-pad left-right (uses existing pan system).
const CAM_PRESETS = [0, -0.72, 0.72, -1.05, 1.05];
let camPresetIdx = 0;
function cycleCamera(dir) {
  const info = cameraPanInfo();
  const cur = info && typeof info.target === 'number' ? info.target : 0;
  // sync to nearest preset so manual Q/E or drag doesn't desync the cycle
  let best = 0, bestD = Infinity;
  for (let i = 0; i < CAM_PRESETS.length; i++) { const d = Math.abs(CAM_PRESETS[i] - cur); if (d < bestD) { bestD = d; best = i; } }
  camPresetIdx = best;
  camPresetIdx = (camPresetIdx + (dir > 0 ? 1 : -1) + CAM_PRESETS.length) % CAM_PRESETS.length;
  addCameraPan((CAM_PRESETS[camPresetIdx] || 0) - cur);
}
const KEYMAP = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1, ShiftLeft: 1, ShiftRight: 1, KeyN: 1, KeyQ: 1, KeyE: 1, KeyR: 1, Escape: 1, KeyM: 1, Digit1: 1, Digit2: 1, Digit3: 1 };
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) { if (e.code === 'Enter') e.target.blur(); return; }
  if (KEYMAP[e.code]) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Escape') { if (screen === 'race') setPaused(!paused); else if (screen === 'events' || screen === 'garage') goMenu(); }
  if (e.code === 'KeyM') toggleMusic();
  if (e.code === 'KeyC') { if (screen === 'race' && !paused && race) camKeys.cycleView(1); }
  if (e.code === 'KeyX' || e.code === 'Backspace') { if (screen === 'race' && !paused && race) camKeys.resetView(); }
  if (e.code === 'KeyR' && screen === 'race' && !paused && race && race.kind !== 'free') resetCarOnRoad();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function readInput() {
  const pi = pad ? pad.getInput() : { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false, pan: 0 };
  let steer = 0;
  const kbLeft = !!(keys.KeyA || keys.ArrowLeft || touch.left);
  const kbRight = !!(keys.KeyD || keys.ArrowRight || touch.right);
  if (kbLeft) steer -= 1;
  if (kbRight) steer += 1;
  // merge pad: keyboard wins when active, otherwise use pad axis
  if (!kbLeft && !kbRight && pi.steer) steer = pi.steer;
  const pan = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0) + (pi.pan || 0);
  // camera orbit: ArrowLeft/ArrowRight or A/D turn around the car, ArrowUp/ArrowDown or W/S pitch.
  const st = camKeys.cameraState();
  const camOn = st.orbit !== 0 || st.pitch !== 0 || st.dist > 0 || st.view !== 'chase';
  const orbitKey = camOn ? ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) || ((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)) : 0;
  const pitchKey = camOn ? ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) || ((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)) : 0;
  return {
    throttle: !!(keys.KeyW || keys.ArrowUp || touch.gas) || (pi.throttle > 0.1),
    brake: !!(keys.KeyS || keys.ArrowDown || touch.brake) || (pi.brake > 0.1),
    steer,
    handbrake: !!(keys.Space || touch.hand) || !!pi.handbrake,
    boost: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyN || touch.boost) || !!pi.boost,
    pan: clamp(pan, -1, 1), orbit: orbitKey, pitch: pitchKey,
  };
}
document.querySelectorAll('#touch [data-act]').forEach((btn) => {
  const act = btn.dataset.act;
  const set = (v) => (e) => { e.preventDefault(); touch[act] = v; btn.classList.toggle('down', v); ensureAudio(); };
  btn.addEventListener('pointerdown', set(true)); btn.addEventListener('pointerup', set(false)); btn.addEventListener('pointercancel', set(false)); btn.addEventListener('pointerleave', set(false)); btn.addEventListener('contextmenu', (e) => e.preventDefault());
});
// camera pan: drag the mouse (or one finger on the canvas) to look left / right around the car; it springs back on release
{
  const cv = $('gl'); let panning = false, lastPanX = 0;
  cv.addEventListener('pointerdown', (e) => {
    if (screen !== 'race' || paused) return;
    panning = true; lastPanX = e.clientX; setCameraPanDragging(true);
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* capture is optional */ }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!panning) return;
    const dx = e.clientX - lastPanX; lastPanX = e.clientX;
    addCameraPan(-dx * 0.006);
  });
  const endPan = () => { if (!panning) return; panning = false; setCameraPanDragging(false); };
  cv.addEventListener('pointerup', endPan); cv.addEventListener('pointercancel', endPan);
}
{
  const gb = $('garage-body'); let dragging = false, lastX = 0;
  gb.addEventListener('pointerdown', (e) => { if (e.target.closest('button, input, .panel')) return; dragging = true; lastX = e.clientX; gb.setPointerCapture(e.pointerId); });
  gb.addEventListener('pointermove', (e) => { if (!dragging) return; showroom.addSpin(e.clientX - lastX); lastX = e.clientX; });
  const end = () => { dragging = false; };
  gb.addEventListener('pointerup', end); gb.addEventListener('pointercancel', end);
  window.__garageDrag = () => dragging;
}

// buttons
$('btn-race').addEventListener('click', () => { audio.click(); openEvents('rivals'); });
$('btn-garage').addEventListener('click', () => { audio.click(); openGarage(); });
$('btn-cruise').addEventListener('click', () => { audio.click(); startFreeRoam(); });
$('btn-music').addEventListener('click', (e) => { e.stopPropagation(); toggleMusic(); });
$('btn-sfx').addEventListener('click', (e) => { e.stopPropagation(); toggleSfx(); });
$('btn-day')?.addEventListener('click', (e) => { e.stopPropagation(); toggleDaylight(); });
$('btn-pause').addEventListener('click', () => setPaused(true));
$('pause-resume').addEventListener('click', () => { audio.click(); setPaused(false); });
$('pause-restart').addEventListener('click', () => { audio.click(); if (race) { const k = race.kind, d = race.def; setPaused(false); if (k === 'free') startFreeRoam(); else startRaceNow(k, d); } });
$('pause-quit').addEventListener('click', () => { audio.click(); goMenu(); });
$('pause-music').addEventListener('click', toggleMusic);
$('pause-sfx').addEventListener('click', toggleSfx);
document.querySelectorAll('[data-back="menu"]').forEach((b) => b.addEventListener('click', () => { audio.click(); goMenu(); }));
document.querySelectorAll('#event-tabs .tab').forEach((t) => t.addEventListener('click', () => { audio.click(); setEventsTab(t.dataset.tab); }));
$('crew-save').addEventListener('click', saveCrew);
$('crew-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveCrew(); });
$('crew-name').addEventListener('blur', () => { if (document.activeElement !== $('crew-name')) saveCrew(true); });
function saveCrew(silent) {
  const v = $('crew-name').value.trim().toUpperCase().slice(0, 16);
  if (v && v !== save.crew) { const first = !save.crew; save.crew = v; writeSave(); if (!silent) audio.cash(); if (first) toast(`CREW SET: ${v}`); $('crew-name').value = v; }
  else if (v) $('crew-name').value = v;
}

// =================================================================== main loop
let lastT = performance.now() / 1000;
let menuT = 0, prevGear = 1;
// RENDERFX: the old low-fps fallback now asks the quality profiles for a lighter frame
function stepQuality(rawDt) { fx.stepAuto(rawDt); }

function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  const rawDt = Math.max(0, now - lastT);
  const dt = Math.min(0.05, rawDt); lastT = now;
  stepQuality(rawDt);
  if (pad) {
    pad.poll();
    // edge-driven pad actions
    if (screen === 'race' && !paused) {
      if (pad.consume('Y') && race && race.kind !== 'free') resetCarOnRoad();
      if (pad.consume('LB')) cycleCamera(-1);
      if (pad.consume('RB')) cycleCamera(1);
      if (pad.consume('LEFT')) cycleCamera(-1);
      if (pad.consume('RIGHT')) cycleCamera(1);
    }
    if (pad.consume('START')) {
      if (screen === 'race') setPaused(!paused);
    }
    // menu navigation
    pad.handleMenuNav(screen, paused, {
      back: () => {
        if (screen === 'race' && paused) setPaused(false);
        else if (screen === 'events' || screen === 'garage' || screen === 'results') goMenu();
      },
    });
  }
  const inp = readInput();

  if (screen === 'garage') {
    showroom.update(dt, now, window.__garageDrag ? window.__garageDrag() : false);
  } else if (screen === 'race' && race) {
    if (!paused) {
      airPre(player, dt); // PHASE5
      updateRace(dt, inp, now);
      if (race) {
        const r = race, p = player;
        airPost(p, dt, inp); // PHASE5
        updateRaceCamera(dt, inp);
        camKeys.updateCamera(dt, player, raceCam); // CAMERA HOTKEYS: free view, orbit and pitch (Q/E pan still runs in updateRaceCamera)
        if (camKeys.cameraState().orbit !== 0 || camKeys.cameraState().pitch !== 0 || camKeys.cameraState().dist > 0 || camKeys.cameraState().view !== 'chase' && camKeys.cameraState().orbit !== 0) {
          // free camera: orbit/pitch/distance on the chase rig; Q/E pan still works on top
        }
        updateGuide(dt, now, r, p);
        const top = p.stats.topSpeed / 3.6, sf = clamp(Math.abs(p.vF) / top, 0, 1);
        const boosting = p.boosting && inp.throttle && r.state === 'run';
        syncCar(p.vis, p.x, p.z, p.yaw, p.vF, dt, p.steer, boosting, clamp(-p.steer * Math.abs(p.vF) * 0.001, -0.05, 0.05), inp.brake && p.vF > 1);
        airVisual(p.vis, p, dt); // PHASE5
        for (const rv of r.rivals) syncCar(rv.vis, rv.x, rv.z, rv.yaw, rv.speed, dt, 0, false, 0, rv.finished);
        // PHASE6: one call drives the whole car voice (rpm/load, gear shift cut, limiter, turbo spool + BOV, lift-off pops, nitrous, tyres, EV)
        const inRun = r.state === 'run' || r.state === 'countdown' || r.state === 'pick';
        const gearF = sf * 6, g = Math.min(6, Math.floor(gearF) + 1), within = gearF - (g - 1);
        const rpm = clamp(0.2 + within * 0.72 + (inp.throttle ? 0.06 : 0) + (r.state === 'countdown' && inp.throttle ? 0.3 : 0), 0, 1);
        audio.updateCar(dt, {
          rpm, gear: g, gearF, throttle: inp.throttle ? 1 : 0, boosting: boosting ? 1 : 0, active: inRun, running: r.state === 'run',
          vF: p.vF, slip: Math.abs(p.vL), handbrake: !!inp.handbrake, braking: !!inp.brake,
          turboMod: save.cars[save.carId].mods.turbo | 0, exhaustMod: save.cars[save.carId].mods.exhaust | 0,
        });
        prevGear = g;
        if (sparks) sparks.update(dt);
        world.update(dt, now, p.x, p.z);
      }
    }
    // P0-5: the HUD reads the live car state every frame, in every mode (including paused / pick)
    if (race) updateHUD(paused ? { throttle: false, brake: false, steer: 0, handbrake: false, boost: false } : inp);
  } else {
    menuT += dt;
    if (player.vis) { for (const f of player.vis.flames) f.visible = false; if (player.vis.wheels.resetSteer) player.vis.wheels.resetSteer(); else for (const w of player.vis.wheels.steer) w.rotation.y = 0; }
    updateMenuCamera(dt, menuT);
    world.update(dt, now, SHOW.x, SHOW.z);
    if (sparks) sparks.update(dt);
  }
  // RENDERFX: radial speed blur amount at speed and on nitrous
  let fxBlur = 0;
  if (screen === 'race' && race) {
    const top = Math.max(1, player.stats.topSpeed / 3.6), sf = clamp(Math.abs(player.vF) / top, 0, 1.25);
    const boosting = player.boosting && race.state === 'run';
    fxBlur = clamp((sf - 0.38) / 0.62, 0, 1); fxBlur = fxBlur * fxBlur * 0.7 + (boosting ? 0.38 : 0);
  }
  fx.render(dt, now, Math.min(1, fxBlur));
}

// =================================================================== boot
function boot() {
  setScreen('menu');
  ensurePlayerVisual();
  placeShowcase();
  updateMenuTexts();
  updateToggleLabels();
  bindSteerUI();
  if (!pad) pad = createGamepad();
  pad.init();
  applyDaylight();
  setMusic('fogline');
  initSoundUI({ audio, save, writeSave, updateToggleLabels, ensureAudio }); // PHASE6
  initRevTest({ audio, save, cars: D.CARS, carById: D.CAR_BY_ID }); // PHASE6
          camKeys.loadView(); // CAMERA HOTKEYS: restore the saved camera view before the first race frame the saved camera view before the first race frame
  camKeys.bindCameraHotkeys(); // CAMERA HOTKEYS: test hooks (no-op in normal play)
  requestAnimationFrame(frame);
  window.__sfu = {
    save, player, audio, world,
    get quality() { return fx.level; },
    get fx() { return fx; },
    setQuality(q) { fx.setQuality(q, true); },
    get race() { return race; },
    get racetime() { return racetime; },
    get timeOfDay() { return racetime ? racetime.current : null; },
    get cam() { const pi = cameraPanInfo(); return { x: +raceCam.position.x.toFixed(1), y: +raceCam.position.y.toFixed(1), z: +raceCam.position.z.toFixed(1), look: cameraInfo(), pan: pi.available, panAngle: pi.angle, panTarget: pi.target }; },
    get vis() { const g = player.vis && player.vis.group; return g ? { v: g.visible, x: +g.position.x.toFixed(1), y: +g.position.y.toFixed(1), z: +g.position.z.toFixed(1) } : null; },
    get screen() { return screen; },
    get pad() { return pad ? pad.connected : false; },
    cycleCam(d) { cycleCamera(d > 0 ? 1 : -1); },
    get paused() { return paused; },
    get air() { return airInfo(); }, JUMPS: world.jumps, // PHASE5
          snapCam() { cameraSnap(); camKeys.snapCamera(); }, // PHASE5 + CAMERA HOTKEYS: snap the chase camera after a teleport
      camHotkeys: { ...window.__sfuCameraKeys, reset: () => { camKeys.resetOrbitOnly(); camKeys.snapCamera(); return camKeys.cameraStateApi(); }, place: (p, id) => camKeys.placeCameraPublic(p, id), state: camKeys.cameraStateApi },
    setDay(v) { save.day = !!v; writeSave(); applyDaylight(); },
    get day() { return !!save.day; },
    get hud() { return { ...hudState }; },
    get visRaw() { return player.vis ? player.vis.group : null; },
    get visApi() { return player.vis; },
    THREE, surfaceHeight, terrainHeight, ways: sfWays(), get fun() { return funState(); },
    mapCheck() { return world.mapCheck ? world.mapCheck() : null; },
    setSteerSens(v) { save.steerSens = clamp(Number(v) || 1, 0.5, 1.5); writeSave(); syncSteerUI(); },
    rigTest(template, spec, carDef, mods, group) { return buildGlbRigOnly(template, spec, carDef, mods, group, []); },
    ROUTES: D.ROUTES, CARS: D.CARS, SPRINTS: D.SPRINTS, RIVALS: D.RIVALS, CHECKPOINTS: D.CHECKPOINTS,
    startById(kind, id) {
      if (kind === 'rival') startRaceNow('rival', D.RIVALS.find((r) => r.id === id) || D.RIVALS[0]);
      else if (kind === 'sprint') startRaceNow('sprint', D.SPRINTS.find((s) => s.id === id) || D.SPRINTS[0]);
      else if (kind === 'checkpoint') startRaceNow('checkpoint', D.CHECKPOINTS[0]);
      else startFreeRoam();
    },
    skipCountdown() { if (race && race.state === 'countdown') race.countdown = 0.02; },
    warpToNextCp() { if (race && race.route && race.nextCp < race.cps.length) { const cp = race.cps[race.nextCp]; player.x = cp.x; player.z = cp.z; player.vx = 0; player.vz = 0; } },
    placeOnRoute(ahead = 30, speed = 26) { if (race && race.route) { const s = Math.max(0, Math.min(race.route.total - 1, (race.playerS || 0) + ahead)); const p = race.route.sample(s); player.x = p.x; player.z = p.z; player.yaw = Math.atan2(p.dx, p.dz); player.vx = p.dx * speed; player.vz = p.dz * speed; player.vF = speed; player.vL = 0; player.yawRate = 0; cameraSnap(); if (player.vis) syncCar(player.vis, player.x, player.z, player.yaw, player.vF, 0, 0, false); updateHUD({ throttle: true }); } },
    pickFirst() { const b = document.querySelector('#upg-cards .upg-card'); if (b) b.click(); },
    sim(seconds, inp) {
      if (!race) return null;
      const input = { throttle: false, brake: false, steer: 0, handbrake: false, boost: false, ...(inp || {}) };
      const steps = Math.min(9000, Math.max(1, Math.round(seconds / 0.016)));
      for (let i = 0; i < steps && race && race.state !== 'done'; i++) {
        if (race.state === 'countdown') race.countdown = 0.0001;
        if (race.state === 'pick') { const b = document.querySelector('#upg-cards .upg-card'); if (b) b.click(); else break; }
        airPre(player, 0.016); // PHASE5
        updateRace(0.016, input, performance.now() / 1000);
        if (race) {
          const p = player;
          airPost(p, 0.016, input); // PHASE5
          syncCar(p.vis, p.x, p.z, p.yaw, p.vF, 0.016, p.steer, p.boosting && input.throttle && race.state === 'run', 0, input.brake && p.vF > 1);
          airVisual(p.vis, p, 0.016); // PHASE5
          for (const rv of race.rivals) syncCar(rv.vis, rv.x, rv.z, rv.yaw, rv.speed, 0.016, 0, false);
          updateRaceCamera(0.016, input);
          camKeys.updateCamera(0.016, p, raceCam); // CAMERA HOTKEYS: same free view in sim steps
          if (sparks) sparks.update(0.016);
          updateHUD(input);
        }
      }
      if (race) updateHUD(input);
      return {
        kmh: Math.round(Math.abs(player.vF) * 36) / 10, vF: +player.vF.toFixed(2), vL: +player.vL.toFixed(2), x: +player.x.toFixed(1), z: +player.z.toFixed(1), yaw: +player.yaw.toFixed(2),
        s: race ? +race.playerS.toFixed(1) : null, state: race ? race.state : 'none', nextCp: race ? race.nextCp : null, elapsed: race ? +race.elapsed.toFixed(2) : null, pos: race ? race.pos : null, charge: +player.charge.toFixed(2), boosting: player.boosting, hud: { ...hudState },
        rival: race && race.rivals[0] ? { s: +race.rivals[0].s.toFixed(1), speed: +race.rivals[0].speed.toFixed(1), finished: race.rivals[0].finished, time: +race.rivals[0].finishTime.toFixed(1) } : null,
      };
    },
    grant(n) { save.cash += n; writeSave(); updateMenuTexts(); },
  };
  setTimeout(() => els.loading.classList.add('hidden'), 200);
  window.__sfuReady = true;
}
boot();
initGPS();
bindMinimapEvents($('mm-wrap'));
