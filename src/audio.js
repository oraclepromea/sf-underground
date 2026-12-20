// PHASE 6 (SOUND) - AudioEngine: the single audio facade used by the game.
// Graph:  [synth music band] [radio <audio> elements] -> fade -> musicBus  ->\
//         [engine voice synth/sample] [pops]          -> engineBus          -> master -> comp -> out
//         [tyres, nitro, crash, gear, UI one-shots]   -> fxBus              ->/
//         [city / garage ambience]                    -> ambienceBus        ->/
// Recorded files from public/sounds and public/music are used when the audio pack is installed;
// every one of them falls back to the original synth when the file is missing. No file is requested
// unless the pack is expected (see soundbank.js), so the game stays error-free from file:// without it.
import { SoundBank, packExpected, FX_FILES, MOOD_TRACK, MUSIC_FILES, ENGINE_FILES } from './soundbank.js';
import { EngineVoice, VOICE_CFG, CAR_TUNE } from './enginevoice.js';
import { Radio } from './radio.js';
import { TRACKS, hz } from './synthmusic.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SOUND_KEY = 'sfu-sound-v1';
const DEFAULTS = { master: 0.85, music: 0.6, engine: 0.9, effects: 0.8 };

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.musicOn = true;
    this.sfxOn = true;
    this.engType = 'v8';
    this.muted = false;
    this.vol = { ...DEFAULTS };
    this.bank = new SoundBank();
    this.voice = null;
    this.radio = null;
    this.onTrack = null;      // set by soundui.js: called with the radio when the track changes
    this.onLocalMusic = null; // set by soundui.js: called when local files were added
    this._errLogged = false;
    this._wasBoost = false;
    this._amb = null;
    this._ambKind = 'city';
    this._gear = 1;
    this._loadSettings();
  }

  // ---------------------------------------------------------------- settings (localStorage)
  _loadSettings() {
    try {
      const raw = localStorage.getItem(SOUND_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return;
      for (const k of ['master', 'music', 'engine', 'effects']) if (typeof s[k] === 'number' && isFinite(s[k])) this.vol[k] = clamp(s[k], 0, 1);
      if (typeof s.muted === 'boolean') this.muted = s.muted;
    } catch (e) { /* storage blocked: defaults */ }
  }
  saveSettings() {
    try { localStorage.setItem(SOUND_KEY, JSON.stringify({ ...this.vol, muted: this.muted })); } catch (e) { /* ignore */ }
  }
  setVolume(k, v) {
    if (!(k in this.vol)) return;
    this.vol[k] = clamp(Number(v) || 0, 0, 1);
    this.saveSettings(); this.applyVolumes();
  }
  toggleMute() { this.muted = !this.muted; this.saveSettings(); this.applyVolumes(); return this.muted; }
  setMuted(on) { this.muted = !!on; this.saveSettings(); this.applyVolumes(); }
  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = this.vol;
    this.master.gain.setTargetAtTime(this.muted ? 0 : v.master, t, 0.02);
    this.musicBus.gain.setTargetAtTime(v.music * (this.musicOn ? 1 : 0), t, 0.04);
    this.engineBus.gain.setTargetAtTime(v.engine * (this.sfxOn ? 1 : 0), t, 0.03);
    this.fxBus.gain.setTargetAtTime(v.effects * (this.sfxOn ? 1 : 0), t, 0.03);
    this.ambienceBus.gain.setTargetAtTime(v.effects * (this.sfxOn ? 1 : 0) * 0.9, t, 0.08);
    // <audio> elements (recorded samples, music, local files) bypass Web Audio on file://, so they
    // take the same mix as plain element volumes.
    if (this.radio) this.radio.applyMix();
    if (this.voice) this.voice.applyVolumes();
  }
  musicMix() { return (this.muted ? 0 : this.vol.master) * this.vol.music * (this.musicOn ? 1 : 0); }
  engineMix() { return (this.muted ? 0 : this.vol.master) * this.vol.engine * (this.sfxOn ? 1 : 0); }
  fxMix() { return (this.muted ? 0 : this.vol.master) * this.vol.effects * (this.sfxOn ? 1 : 0); }

  // ---------------------------------------------------------------- init (only after a user gesture)
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { /* ignore */ } } return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let ctx;
    try { ctx = this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
    this.master = ctx.createGain(); this.master.gain.value = 0.85;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 24; this.comp.ratio.value = 6;
    this.comp.attack.value = 0.004; this.comp.release.value = 0.22;
    this.master.connect(this.comp); this.comp.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.6; this.musicBus.connect(this.master);
    this.engineBus = ctx.createGain(); this.engineBus.gain.value = 0.9; this.engineBus.connect(this.master);
    this.fxBus = ctx.createGain(); this.fxBus.gain.value = 0.8; this.fxBus.connect(this.master);
    this.ambienceBus = ctx.createGain(); this.ambienceBus.gain.value = 0.7; this.ambienceBus.connect(this.master);
    // shared white-noise buffer (2 s)
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    this.voice = new EngineVoice(this);
    this.radio = new Radio(this);
    this._buildAmbience();
    this.applyVolumes();
    this._setAmbienceTargets(this._ambKind);
    this.ready = true;
    // When the pack is installed, fill the recorded layers as soon as the probes answer.
    this.bank.onReady = () => {
      if (!this.ready) return;
      try { this.voice.refreshSamples(); } catch (e) { /* ignore */ }
      this.radio.onPackReady();
    };
    if (packExpected()) { try { this.bank.scan(false); } catch (e) { /* ignore */ } }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
  }
  // Force a runtime scan for the audio pack (SOUND panel button or index.html?audio=1).
  async scanPack() {
    this.bank.markPack(true);
    await this.bank.scan(true);
    if (this.ready) { this.voice.refreshSamples(); this.radio.onPackReady(); }
    return this.bank.summary();
  }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }

  // ---------------------------------------------------------------- music / radio
  play(name) { if (this.ready && this.radio) this.radio.play(name); }
  stopMusic() { if (this.radio) this.radio.stop(); }
  nextTrack() { if (this.ready && this.radio) { this.radio.next(false); } }
  prevTrack() { if (this.ready && this.radio) { this.radio.prev(); } }
  playTrack(i) { if (this.ready && this.radio) this.radio.playIndex(i); }
  autoRadio() { if (this.ready && this.radio) this.radio.autoMode(); }
  get trackName() { return this.radio ? this.radio.id() : null; }
  get trackTitle() { return this.radio ? this.radio.title() : ''; }
  get trackKind() { return this.radio ? this.radio.kind() : null; }
  get playlist() { return this.radio ? this.radio.items : []; }
  get playlistIndex() { return this.radio ? this.radio.index : 0; }
  get musicPlaying() { return !!(this.radio && this.radio.playing && this.musicOn); }
  setMusicOn(on) { this.musicOn = !!on; this.applyVolumes(); }
  setSfxOn(on) { this.sfxOn = !!on; this.applyVolumes(); }

  // ---------------------------------------------------------------- engine / car
  setEngineType(type) { this.engType = type || 'v8'; if (this.ready && this.voice) return this.voice.setCar({ id: null, eng: this.engType }); return null; }
  setCar(carDef) {
    if (carDef && carDef.eng) this.engType = carDef.eng;
    if (!this.ready || !this.voice) return null;
    if (carDef && carDef.id) this.engType = carDef.eng || this.engType;
    const info = this.voice.setCar(carDef || { id: null, eng: this.engType });
    this._gear = 1; this._wasBoost = false;
    return info;
  }
  // Full per-frame car audio update. s = { rpm 0..1, gear, throttle 0..1, boosting 0/1, active, running,
  // vF, slip, handbrake, braking, turboMod, exhaustMod }.
  updateCar(dt, s) {
    if (!this.ready) return;
    if (s.gear != null) this._gear = s.gear;
    this.voice.update(dt, s);
    const scr = s.running ? clamp((Math.abs(s.slip || 0) - 2.4) / 6.2, 0, 1) + (s.handbrake && Math.abs(s.vF) > 4 ? 0.35 : 0) : 0;
    this.voice.setScreech(clamp(scr, 0, 1));
    const b = s.boosting ? 1 : 0;
    this.voice.setBoost(b);
    if (b && !this._wasBoost) this._boostIn();
    else if (!b && this._wasBoost) this._boostOut();
    this._wasBoost = !!b;
  }
  // Old signature kept for pause / finish / tests: updateEngine(rpm, throttle, boosting, active).
  updateEngine(rpm, throttle, boosting, active) {
    if (!this.ready) return;
    const a = !!active;
    this.voice.update(0.016, { rpm: a ? rpm : 0, throttle: throttle ? 1 : 0, boosting: boosting ? 1 : 0, active: a, running: a, gear: this._gear, slip: 0, handbrake: false, vF: 0 });
    if (!boosting) { this.voice.setBoost(0); this._wasBoost = false; }
  }
  setScreech(level) { if (this.ready) this.voice.setScreech(level); }
  setBoost(level) { if (this.ready) this.voice.setBoost(level); }
  silenceCar() { if (this.ready) { this.voice.silence(); this._wasBoost = false; } }
  blowoff() { if (this.ready) this.voice.blowoff(1); }

  // ---------------------------------------------------------------- one-shot recorded files
  // Plays public/sounds/fx/<key> through a plain <audio> element (buses are mixed into el.volume,
  // because a Web Audio MediaElementSource is silent for file:// media in Chromium).
  fx(key, vol = 1, rate = 1) {
    if (!this.ready || !this.bank.hasFx(key)) return false;
    const url = this.bank.fxUrl(key); if (!url) return false;
    try {
      const el = new Audio(); el.src = url; el.preload = 'auto';
      el.preservesPitch = false; el.mozPreservesPitch = false; el.webkitPreservesPitch = false;
      const mix = this.fxMix();
      el.volume = clamp(vol * mix, 0, 1);
      if (el.playbackRate !== undefined) el.playbackRate = rate;
      const p = el.play();
      if (p && p.catch) p.catch(() => {});
      return true;
    } catch (e) { return false; }
  }
  _burst(t, dur, type, freq, q, gain, vol = 0.5, bus = null) {
    const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const f = c.createBiquadFilter(), g = c.createGain();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (type === 'bandpass' || type === 'lowpass') { try { f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.45), t + dur); } catch (e) { /* ignore */ } }
    g.gain.setValueAtTime(gain * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(bus || this.fxBus);
    n.start(t, Math.random() * 1.5); n.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------- nitro
  _boostIn() {
    const t = this.ctx.currentTime;
    this._burst(t, 0.32, 'highpass', 4800, 0.7, 0.3, 0.7); // nitrous hiss on press (always, on top of the recording)
    if (!this.fx('nitro', 0.95, 1)) {
      // synth whoosh when the recording is missing
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.35);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + 0.45);
      this._burst(t, 0.5, 'bandpass', 1500, 0.8, 0.42, 0.55);
    }
  }
  _boostOut() {
    const t = this.ctx.currentTime;
    // flame pop out of the exhaust when nitrous is released (Q10)
    if (this.voice && this.voice.flamePop) this.voice.flamePop(1);
    // pressure pop on release
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.34, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + 0.22);
    this._burst(t, 0.22, 'bandpass', 2400, 1.0, 0.3, 0.55);
  }
  boostStart() {
    if (!this.ready) return;
    this._boostIn();
    if (!this._wasBoost) { this.voice.setBoost(1); }
  }
  boostEnd() { if (this.ready) this._boostOut(); }

  // ---------------------------------------------------------------- crash
  crash(intensity = 0.5) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, v = clamp(intensity, 0.15, 1);
    if (!this.fx('crash', 0.6 + 0.4 * v, 0.92 + 0.2 * v)) {
      this._burst(t, 0.38, 'lowpass', 1100, 0.6, 0.7, v);
      this._burst(t, 0.14, 'bandpass', 3200, 1.2, 0.35, v);
    }
    // synth weight + scrape under the recording, so big hits still land
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.25);
    g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + 0.34);
    this._burst(t + 0.02, 0.2 + 0.3 * v, 'bandpass', 2600, 0.9, 0.22, v); // metal scrape
  }

  // ---------------------------------------------------------------- UI / stingers (synth)
  beep(freq = 440, dur = 0.14, gain = 0.22) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + dur + 0.03);
  }
  chime() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [[880, 0], [1318, 0.07], [1760, 0.14]].forEach(([f, d]) => {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.16, t + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.35);
      o.connect(g); g.connect(this.fxBus); o.start(t + d); o.stop(t + d + 0.4);
    });
  }
  warn() {
    if (!this.ready) return;
    const t = this.ctx.currentTime, c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = 240;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + 0.2);
  }
  cash() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [1318, 1568, 2093, 2637].forEach((f, i) => {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), tt = t + i * 0.055;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.14, tt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.2);
      o.connect(g); g.connect(this.fxBus); o.start(tt); o.stop(tt + 0.24);
    });
  }
  click() {
    if (!this.ready) return;
    const t = this.ctx.currentTime, c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(440, t + 0.05);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + 0.1);
  }
  jingle(win) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const seq = win ? [['E5', 0], ['G5', 120], ['B5', 240], ['E6', 360], ['B5', 520], ['E6', 620]]
      : [['E4', 0], ['D4', 160], ['C4', 320], ['B3', 480]];
    for (const [n, d] of seq) {
      const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), tt = t + d / 1000;
      o.type = 'sawtooth'; o.frequency.value = hz(n); o2.type = 'square'; o2.frequency.value = hz(n) / 2;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
      g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.12, tt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.3);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(this.fxBus);
      o.start(tt); o.stop(tt + 0.34); o2.start(tt); o2.stop(tt + 0.34);
    }
  }

  // ---------------------------------------------------------------- ambience (city / garage)
  _buildAmbience() {
    const c = this.ctx;
    const mk = (rate, type, freq, q, gain) => {
      const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; n.playbackRate.value = rate;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = gain;
      n.connect(f); f.connect(g); n.start();
      return { n, f, g };
    };
    const cityBus = c.createGain(); cityBus.gain.value = 0; cityBus.connect(this.ambienceBus);
    const rumble = mk(0.42, 'lowpass', 190, 0.5, 0.55); rumble.g.connect(cityBus);
    const traffic = mk(0.9, 'bandpass', 380, 0.5, 0.2); traffic.g.connect(cityBus);
    const air = mk(1.0, 'highpass', 3000, 0.4, 0.035); air.g.connect(cityBus);
    // slow swell on distant traffic (once every ~14 s)
    const lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.07;
    const lfoG = c.createGain(); lfoG.gain.value = 0.09; lfo.connect(lfoG); lfoG.connect(traffic.g.gain); lfo.start();
    const garageBus = c.createGain(); garageBus.gain.value = 0; garageBus.connect(this.ambienceBus);
    for (const [f, type, gain] of [[57, 'sine', 0.32], [114, 'sawtooth', 0.05], [171, 'sine', 0.07]]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f;
      const g = c.createGain(); g.gain.value = gain; o.connect(g); g.connect(garageBus); o.start();
    }
    const hum = mk(0.6, 'bandpass', 240, 0.6, 0.12); hum.g.connect(garageBus);
    this._amb = { cityBus, garageBus, city: 0, garage: 0, kind: 'city' };
  }
  setAmbience(kind) {
    this._ambKind = kind === 'garage' ? 'garage' : (kind === 'race' ? 'race' : 'city');
    if (this.ready) this._setAmbienceTargets(this._ambKind);
  }
  _setAmbienceTargets(kind) {
    if (!this._amb) return;
    const t = this.ctx.currentTime, a = this._amb;
    a.kind = kind;
    const city = kind === 'garage' ? 0.18 : kind === 'race' ? 0.55 : 1;
    const garage = kind === 'garage' ? 0.85 : 0;
    a.cityBus.gain.setTargetAtTime(city, t, 0.25);
    a.garageBus.gain.setTargetAtTime(garage, t, 0.25);
  }
}

export { TRACKS, VOICE_CFG, CAR_TUNE, MOOD_TRACK, MUSIC_FILES, FX_FILES, ENGINE_FILES };
