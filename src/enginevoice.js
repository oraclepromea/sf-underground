// PHASE 6 (SOUND) - per-car engine voice (Q10).
// Each car is built from its own profile in enginesynth.js (cylinder count, firing order, harmonic
// tables, cam change, exhaust band, turbo, overrun, limiter) - not one synth retuned.
// Layers, all mixed live from rpm, throttle and speed:
//   engine core (idle / mid / high waves crossfaded by rpm + load, uneven-firing pulse, cam layer)
//   exhaust band + low rumble (enriched while boosting)   induction / turbo spool + whistle
//   blow-off valve on lift-off or shift                    overrun crackle + exhaust pops
//   rev limiter cut                                        gear-shift clunk + torque cut
//   wind + road noise (rise with speed)                    tyre screech   EV whine + inverter hum
// Recorded samples (public/sounds/engine/*.ogg) replace the core layer when the audio pack is on disk;
// the rest of the layers stay, so every car still sounds like itself. Missing files -> synth only.
import { ENGINE_FILES } from './soundbank.js';
import { ENGINE_PROFILES, profileFor, harmonicWave, profileSignature, smooth01 } from './enginesynth.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Recorded sample mapping per powertrain (pack only). r0..r1 = playback-rate range idle -> redline.
export const VOICE_CFG = {
  i4t:    { sample: 'inline4_civic', r0: 0.72, r1: 1.95, gain: 0.92, label: 'inline-4 turbo', turbo: true },
  i6t:    { sample: 'v6_gtr',        r0: 0.62, r1: 1.75, gain: 0.9,  label: 'inline-6 turbo', turbo: true },
  v8:     { sample: 'v8_mustang',    r0: 0.6,  r1: 1.6,  gain: 0.9,  label: 'V8', turbo: false },
  v8t:    { sample: 'v8_mustang',    r0: 0.72, r1: 1.95, gain: 0.88, label: 'turbo V8', turbo: true },
  v12:    { sample: 'v8_chevelle',   r0: 0.78, r1: 2.05, gain: 0.86, label: 'V12', turbo: false },
  rotary: { sample: 'v6_gtr',        r0: 0.75, r1: 2.2,  gain: 0.85, label: 'rotary', turbo: true },
  ev:     { sample: 'ev_motor',      r0: 0.55, r1: 2.6,  gain: 0.78, label: 'electric', turbo: false },
};

// Per-car tuning on top of the powertrain (car ids in data.js CARS). Each car gets its own recording
// and pitch range so no two cars sound the same, even with the recorded pack installed.
export const CAR_TUNE = {
  kite:    { sample: 'inline4_civic', r0: 0.7,  r1: 1.95, label: 'Civic Type R - VTEC inline-4 turbo' },
  kaze:    { sample: 'v6_gtr',        r0: 0.66, r1: 1.85, label: 'GR Supra - inline-6 turbo' },
  bayline: { sample: 'v8_mustang',    r0: 0.6,  r1: 1.62, label: 'Mustang GT - 5.0 V8' },
  aurelia: { sample: 'v6_giulia',     r0: 0.68, r1: 1.85, label: 'M3 Competition - inline-6 twin-turbo' },
  rivian:  { sample: 'ev_motor',      r0: 0.42, r1: 1.95, gain: 0.78, label: 'R1T - quad-motor EV' },
  vortex:  { sample: 'v8_charger',    r0: 0.7,  r1: 1.88, label: 'DBS - 5.2 V12' },
  tesla:   { sample: 'ev_motor',      r0: 0.6,  r1: 2.9,  gain: 0.9,  label: 'Model S Plaid - tri-motor EV' },
  phantom: { sample: 'v8_chevelle',   r0: 0.85, r1: 2.25, label: 'Aventador SVJ - 6.5 V12' },
  ferrari: { sample: 'v8_mustang',    r0: 0.8,  r1: 2.2,  label: 'F8 Tributo - turbo V8' },
};

export { ENGINE_PROFILES, profileFor, profileSignature };

export class EngineVoice {
  constructor(ae) {
    this.ae = ae;
    this.ctx = ae.ctx;
    this.out = ae.engineBus;
    this.fx = ae.fxBus;
    this.bank = ae.bank;
    this.noiseBuf = ae.noiseBuf;
    this.cfg = VOICE_CFG.v8;
    this.profile = ENGINE_PROFILES.bayline;
    this.type = 'v8';
    this.carId = null;
    this.label = 'V8';
    this.turboMod = 0;
    this.exhaustMod = 0;
    this.sample = null;
    this.screechSample = null;
    this.nitroSample = null;
    this._gs = 0; // smoothed sample layer gain
    this.lastGear = 1;
    this.cutT = 0;
    this.spool = 0;
    this.boostEnv = 0;
    this.wasThr = 0;
    this.wasActive = false;
    this.limPhase = 0;
    this.limPop = 0;
    this.silentT = 0;
    this._buildSynth();
    this._buildScreech();
    this._buildBoost();
    this.refreshSamples();
  }

  // ---------------------------------------------------------------- graph
  _buildSynth() {
    const c = this.ctx;
    // shared noise helpers
    const noise = (rate = 1) => { const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; n.playbackRate.value = rate; n.start(); return n; };
    const biquad = (type, freq, q) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
    const gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };

    // ---- engine core: three additive waves (idle / mid / high) crossfaded by rpm + load
    const coreGain = gain(0); coreGain.connect(this.out);
    const coreFilt = biquad('lowpass', 700, 1.4); coreFilt.connect(coreGain);
    const shaper = c.createWaveShaper();
    { const n = 1024, curve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 1.7); } shaper.curve = curve; shaper.oversample = '2x'; }
    shaper.connect(coreFilt);
    const coreMix = gain(1); coreMix.connect(shaper);
    const mkCore = () => {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 80;
      const g = gain(0.34);
      o.connect(g); g.connect(coreMix); o.start();
      return { o, g };
    };
    const coreLo = mkCore(), coreMid = mkCore(), coreHi = mkCore();
    // uneven-firing pulse (cross-plane V8 lope, I4 burble): modulates the core gain
    const lumpOsc = c.createOscillator(); lumpOsc.type = 'sawtooth'; lumpOsc.frequency.value = 20;
    const lumpGain = gain(0); lumpOsc.connect(lumpGain); lumpGain.connect(coreGain.gain); lumpOsc.start();

    // ---- exhaust timbre: band noise + low rumble, both rise with throttle / rpm / boost
    const exhN = noise(0.7), exhF = biquad('bandpass', 120, 0.7), exhG = gain(0);
    exhN.connect(exhF); exhF.connect(exhG); exhG.connect(this.out);
    const exhLowN = noise(0.4), exhLowF = biquad('lowpass', 190, 0.6), exhLowG = gain(0);
    exhLowN.connect(exhLowF); exhLowF.connect(exhLowG); exhLowG.connect(this.out);

    // ---- rasp: mid-band noise that follows the firing frequency (BMW / Ferrari / I4 grit)
    const raspN = noise(1.3), raspF = biquad('bandpass', 700, 1.1), raspG = gain(0);
    raspN.connect(raspF); raspF.connect(raspG); raspG.connect(this.out);

    // ---- induction / turbo spool (broad hiss) + whistle (sine)
    const spoolN = noise(1.0), spoolF = biquad('bandpass', 2200, 0.8), spoolG = gain(0);
    spoolN.connect(spoolF); spoolF.connect(spoolG); spoolG.connect(this.out);
    const whistle = c.createOscillator(); whistle.type = 'sine'; whistle.frequency.value = 2600;
    const whistleG = gain(0); whistle.connect(whistleG); whistleG.connect(this.out); whistle.start();

    // ---- wind + road noise (FX bus)
    const windN = noise(1.0), windF = biquad('lowpass', 620, 0.5), windG = gain(0);
    windN.connect(windF); windF.connect(windG); windG.connect(this.fx);
    const roadN = noise(0.5), roadF = biquad('bandpass', 88, 0.6), roadG = gain(0);
    roadN.connect(roadF); roadF.connect(roadG); roadG.connect(this.fx);

    // ---- EV drive-unit whine + inverter hum + reduction-gear mesh
    const ev1 = c.createOscillator(); ev1.type = 'sine'; ev1.frequency.value = 400;
    const ev2 = c.createOscillator(); ev2.type = 'triangle'; ev2.frequency.value = 800;
    const ev3 = c.createOscillator(); ev3.type = 'sawtooth'; ev3.frequency.value = 1500;
    const evHum = c.createOscillator(); evHum.type = 'square'; evHum.frequency.value = 200;
    const evMesh = c.createOscillator(); evMesh.type = 'sine'; evMesh.frequency.value = 2000;
    const evF = biquad('bandpass', 1400, 1.1);
    const evG = gain(0);
    const ev1g = gain(0.5), ev2g = gain(0.24), ev3g = gain(0.14), evHumG = gain(0.1), evMeshG = gain(0.06);
    ev1.connect(ev1g); ev2.connect(ev2g); ev3.connect(ev3g); ev1g.connect(evF); ev2g.connect(evF); ev3g.connect(evF);
    evHum.connect(evHumG); evMesh.connect(evMeshG);
    evF.connect(evG); evHumG.connect(evG); evMeshG.connect(evG); evG.connect(this.out);
    ev1.start(); ev2.start(); ev3.start(); evHum.start(); evMesh.start();

    // ---- pops / backfire output (engine channel)
    const popOut = gain(1); popOut.connect(this.out);
    this.eng = {
      coreGain, coreFilt, coreLo, coreMid, coreHi, lumpOsc, lumpGain,
      exhF, exhG, exhLowF, exhLowG, raspF, raspG, spoolF, spoolG, whistle, whistleG,
      windF, windG, roadF, roadG,
      ev: { o1: ev1, o2: ev2, o3: ev3, hum: evHum, mesh: evMesh, f: evF, g: evG, g1: ev1g, g2: ev2g, g3: ev3g, gHum: evHumG, gMesh: evMeshG },
      popOut,
    };
  }
  _buildScreech() {
    const c = this.ctx;
    const sc = c.createBufferSource(); sc.buffer = this.noiseBuf; sc.loop = true;
    const scf = c.createBiquadFilter(); scf.type = 'bandpass'; scf.frequency.value = 1750; scf.Q.value = 4.5;
    const scg = c.createGain(); scg.gain.value = 0;
    sc.connect(scf); scf.connect(scg); scg.connect(this.fx); sc.start();
    this.screech = { gain: scg, filt: scf };
  }
  _buildBoost() {
    const c = this.ctx;
    const bo = c.createBufferSource(); bo.buffer = this.noiseBuf; bo.loop = true; bo.playbackRate.value = 0.8;
    const bof = c.createBiquadFilter(); bof.type = 'bandpass'; bof.frequency.value = 1100; bof.Q.value = 0.9;
    const bog = c.createGain(); bog.gain.value = 0;
    bo.connect(bof); bof.connect(bog); bog.connect(this.fx); bo.start();
    this.boostWind = { gain: bog, filt: bof };
  }

  // Recorded loops are plain <audio> elements with element.volume set from the sliders. They are not
  // routed through Web Audio: a MediaElementSource gives zero output for file:// media in Chromium.
  _makeLoop(url, kind, vol) {
    try {
      if (typeof Audio === 'undefined') return null;
      const el = new Audio(); el.src = url; el.loop = true; el.preload = 'auto';
      el.preservesPitch = false; el.mozPreservesPitch = false; el.webkitPreservesPitch = false;
      el.volume = 0;
      return { el, kind, vol: vol == null ? 1 : vol, playing: false, key: null, g: 0 };
    } catch (e) { return null; }
  }
  _mix(kind) { return kind === 'engine' ? this.ae.engineMix() : this.ae.fxMix(); }
  _applyLoop(l) { if (l) { try { l.el.volume = clamp(l.g * l.vol * this._mix(l.kind), 0, 1); } catch (e) { /* ignore */ } } }
  // (Re)create the recorded layers once the bank knows which files exist.
  refreshSamples() {
    const cfg = this.cfg, key = cfg.sample;
    if (this.sample && this.sample.key !== key) { this._killLoop(this.sample); this.sample = null; this._gs = 0; }
    if (!this.sample && key && this.bank.hasEngine(key)) {
      const s = this._makeLoop(this.bank.engineUrl(key), 'engine', 1);
      if (s) { s.key = key; this.sample = s; }
    }
    if (!this.screechSample && this.bank.hasFx('screech')) {
      const s = this._makeLoop(this.bank.fxUrl('screech'), 'fx', 0.6);
      if (s) { s.key = 'screech'; this.screechSample = s; }
    }
    if (!this.nitroSample && this.bank.hasFx('nitroLoop')) {
      const s = this._makeLoop(this.bank.fxUrl('nitroLoop'), 'fx', 0.75);
      if (s) { s.key = 'nitroLoop'; this.nitroSample = s; }
    }
  }
  applyVolumes() { this._applyLoop(this.sample); this._applyLoop(this.screechSample); this._applyLoop(this.nitroSample); }
  _killLoop(l) { try { l.el.pause(); l.el.removeAttribute('src'); l.el.load(); } catch (e) { /* ignore */ } }
  _loopPlay(l) { if (l && !l.playing) { l.playing = true; try { const p = l.el.play(); if (p && p.catch) p.catch(() => { l.playing = false; }); } catch (e) { l.playing = false; } } }
  _loopStop(l) { if (l && l.playing) { l.playing = false; try { l.el.pause(); } catch (e) { /* ignore */ } } }

  // ---------------------------------------------------------------- voice selection
  setCar(carDef) {
    const id = carDef && carDef.id ? carDef.id : null;
    const eng = (carDef && carDef.eng) || 'v8';
    const base = VOICE_CFG[eng] || VOICE_CFG.v8;
    const tune = (id && CAR_TUNE[id]) || {};
    const cfg = { ...base, ...tune };
    const p = profileFor(carDef);
    this.type = VOICE_CFG[eng] ? eng : 'v8';
    this.carId = id;
    this.cfg = cfg;
    this.profile = p;
    this.label = cfg.label || p.name;
    const c = this.ctx, t = c.currentTime;
    const isEV = p.mode === 'ev';
    // load this car's idle / mid / high harmonic waves
    const e = this.eng;
    e.coreLo.o.setPeriodicWave(harmonicWave(c, p.waves.lo));
    e.coreMid.o.setPeriodicWave(harmonicWave(c, p.waves.mid));
    e.coreHi.o.setPeriodicWave(harmonicWave(c, p.waves.hi));
    e.exhF.Q.setTargetAtTime(p.exhQ || 0.7, t, 0.02);
    e.ev.g1.gain.setTargetAtTime(0.5, t, 0.02);
    e.ev.g2.gain.setTargetAtTime(0.24, t, 0.02);
    e.ev.g3.gain.setTargetAtTime(0.14, t, 0.02);
    e.ev.gHum.gain.setTargetAtTime(0.1 + (p.hum || 0) * 0.22, t, 0.02);
    e.ev.gMesh.gain.setTargetAtTime(0.03 + (p.gearWhine || 0) * 0.1, t, 0.02);
    e.ev.f.frequency.setTargetAtTime(isEV ? 900 + (p.whLo || 0) : 1400, t, 0.02);
    if (this.sample && this.sample.key !== cfg.sample) { this._killLoop(this.sample); this.sample = null; }
    this.refreshSamples();
    this.lastGear = 1; this.cutT = 0; this.spool = 0; this.boostEnv = 0; this.wasThr = 0;
    return { type: this.type, label: this.label, sample: cfg.sample, sampleLoaded: !!this.sample, ev: isEV, profile: p.id };
  }

  // ---------------------------------------------------------------- events
  shift() {
    // upshift: short torque cut + drive-line clunk + recorded/synth gear click
    const p = this.profile;
    if (p.mode === 'ev') return;
    this.cutT = p.cut || 0.08;
    const s = this.sample && this.sample.playing ? this.sample : null;
    this._cutSample = s;
    this._clunk(p.clunk);
    if (this.ae.fx) this.ae.fx('gearShift', 0.4 + 0.4 * p.clunk, 0.9 + Math.random() * 0.2);
  }
  _clunk(level = 0.4) {
    if (!(level > 0.02) || !this.ctx) return;
    const c = this.ctx, t = c.currentTime, out = this.eng.popOut;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.07);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42 * level, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.11);
    const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.4;
    const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.2 * level, t + 0.003); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    n.connect(f); f.connect(ng); ng.connect(out); n.start(t, Math.random()); n.stop(t + 0.06);
  }
  blowoff(strength = 1) {
    const p = this.profile;
    if (p.mode === 'ev' || !(p.bov > 0 || this.turboMod > 0)) return;
    const k = clamp(strength, 0.3, 1.3) * (p.bov || 0.6) * (0.75 + 0.25 * (this.turboMod | 0) * 0.5);
    const c = this.ctx, t = c.currentTime;
    const burst = (tt, dur, type, freq, q, gain) => {
      const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, tt); f.frequency.exponentialRampToValueAtTime(freq * 0.55, tt + dur); f.Q.value = q;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(gain * k, tt + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, tt + dur);
      n.connect(f); f.connect(g); g.connect(this.fx);
      n.start(tt, Math.random()); n.stop(tt + dur + 0.03);
    };
    burst(t, 0.3, 'bandpass', 2800, 1.6, 0.32);
    burst(t + 0.05, 0.24, 'highpass', 5200, 0.6, 0.2);
    burst(t + 0.11, 0.2, 'bandpass', 1900, 2.2, 0.14);
  }
  // Nitrous release: flame pop out of the exhaust (low boom + bright crack) on top of the pressure pop.
  flamePop(power = 1) {
    if (!this.ctx) return;
    const p = this.profile, k = clamp(power, 0.2, 1.5) * (p.mode === 'ev' ? 0 : 1);
    if (p.mode === 'ev') return;
    const c = this.ctx, t = c.currentTime, out = this.eng.popOut;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.65 * k, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.22);
    const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(380, t + 0.12); f.Q.value = 0.9;
    const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.5 * k, t + 0.004); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    n.connect(f); f.connect(ng); ng.connect(out); n.start(t, Math.random()); n.stop(t + 0.18);
  }
  _pops(count, delay0, power) {
    const c = this.ctx, out = this.eng.popOut, t0 = c.currentTime + delay0;
    const n = Math.max(1, Math.round(count));
    for (let i = 0; i < n; i++) {
      const t = t0 + i * (0.04 + Math.random() * 0.085);
      const v = clamp((0.35 + Math.random() * 0.55) * power, 0.1, 1.3);
      // low thump
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(96 + Math.random() * 70, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.07);
      og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.12);
      // crackle burst
      const nb = c.createBufferSource(); nb.buffer = this.noiseBuf; nb.loop = true; nb.playbackRate.value = 1.1 + Math.random() * 0.6;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600 + Math.random() * 1700; f.Q.value = 1.1;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      nb.connect(f); f.connect(g); g.connect(out); nb.start(t, Math.random()); nb.stop(t + 0.08);
    }
  }

  // ---------------------------------------------------------------- per-frame update
  update(dt, s) {
    if (!this.ae.ready) return;
    const c = this.ctx, e = this.eng, p = this.profile, cfg = this.cfg, t = c.currentTime;
    const isEV = p.mode === 'ev';
    const active = !!s.active, running = !!s.running;
    const thr = clamp(s.throttle == null ? 0 : s.throttle, 0, 1);
    const rpm = clamp(s.rpm || 0, 0, 1);
    const boost = s.boosting ? 1 : 0;
    if (s.turboMod != null) this.turboMod = s.turboMod | 0;
    if (s.exhaustMod != null) this.exhaustMod = s.exhaustMod | 0;
    dt = clamp(dt || 0.016, 0.001, 0.05);

    // --- gear shift cut (upshift under throttle) - EVs have one gear
    if (!isEV && s.gear != null) {
      if (running && s.gear > this.lastGear && thr > 0.15 && this.wasActive) this.shift();
      this.lastGear = s.gear;
    }
    if (this.cutT > 0) this.cutT = Math.max(0, this.cutT - dt);
    const cutting = this.cutT > 0;

    // --- turbo spool builds on throttle, drops on lift
    const hasTurbo = p.turbo > 0 || this.turboMod > 0;
    const spoolTarget = hasTurbo && !isEV && running
      ? (thr > 0.08 ? (0.3 + 0.7 * thr) * (0.35 + rpm) + boost * 0.45 : 0.04) : 0;
    this.spool += (spoolTarget - this.spool) * Math.min(1, dt * (spoolTarget > this.spool ? 3.4 : 7.5));
    this.boostEnv += ((boost ? 1 : 0) - this.boostEnv) * Math.min(1, dt * 9);

    // --- lift-off: blow-off valve + exhaust pops / crackle
    if (running && this.wasActive && !isEV) {
      const lifted = this.wasThr > 0.45 && thr < 0.12;
      if (lifted && rpm > 0.3) {
        if (hasTurbo && p.bov > 0 && this.spool > 0.22) this.blowoff(0.55 + this.spool * 0.55);
        if (rpm > 0.42) {
          const ex = this.exhaustMod | 0;
          const hot = rpm > 0.72 || ex >= 2;
          const base = p.pops * (0.6 + 0.6 * p.crackle);
          if (base > 0.05) this._pops(base + ex + (hot ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0), 0.03, 0.45 + 0.35 * p.popPower + 0.2 * ex + (hot ? 0.2 : 0));
        }
      }
      // sustained overrun crackle on a hot exhaust
      if (thr < 0.08 && rpm > 0.55 && (this.exhaustMod >= 1 || p.crackle > 0.55)) {
        this.limPop += dt;
        const gap = 0.08 + Math.random() * 0.16 + (1 - p.crackle) * 0.12;
        if (this.limPop > gap) { this.limPop = 0; this._pops(1, 0.01, (0.22 + 0.14 * this.exhaustMod) * (0.5 + 0.5 * p.popPower)); }
      }
    }
    // --- rev limiter: rapid fuel cut + crackle at the redline
    const limiter = !isEV && running && thr > 0.25 && rpm >= 0.975;
    let limCut = 1;
    if (limiter) {
      this.limPhase += dt;
      const ph = (this.limPhase * (p.limiterHz || 15)) % 1;
      limCut = ph < 0.45 ? (p.limCut || 0.14) : 1;
      this.limPop += dt;
      if (this.limPop > 0.07 && p.pops > 0) { this.limPop = 0; this._pops(1, 0.005, 0.35 + 0.2 * p.popPower); }
    } else this.limPhase = 0;

    const cut = cutting ? 0.05 : 1;
    const env = active ? 1 : 0;
    const spd = clamp(Math.abs(s.vF || 0) / 78, 0, 1);

    // --- recorded sample layer (pack): replaces the engine core when present
    if (this.sample) {
      const sm = this.sample;
      if (active) this._loopPlay(sm);
      let rate, sg;
      if (isEV) {
        rate = cfg.r0 + (cfg.r1 - cfg.r0) * Math.pow(rpm, 1.08) + thr * 0.1 + boost * 0.18;
        sg = (0.2 + 0.2 * thr + 0.3 * rpm + boost * 0.14) * cfg.gain;
      } else {
        rate = cfg.r0 + (cfg.r1 - cfg.r0) * rpm + boost * 0.14 + thr * 0.04;
        sg = (0.2 + 0.36 * thr + 0.24 * rpm + boost * 0.12) * cfg.gain;
      }
      rate = clamp(rate, 0.35, 3.6);
      if (Math.abs((sm.el.playbackRate || 1) - rate) > 0.004) sm.el.playbackRate = rate;
      sm.g = active ? (isEV ? sg : sg * cut * limCut) * env : 0;
      this._gs += (sm.g - this._gs) * Math.min(1, dt * (active ? 11 : 16));
      this._applyLoop({ el: sm.el, kind: 'engine', vol: sm.vol, g: this._gs });
    }
    const sampleOn = !!(this.sample && this.sample.playing);
    const synthScale = sampleOn ? 0.3 : 1;

    // --- wind + road: rise with speed (EVs use them as their main sound)
    const windLv = active ? Math.pow(spd, 1.6) * p.wind * (isEV ? 0.55 : 0.3) : 0;
    const roadLv = active ? Math.pow(spd, 1.2) * p.road * (isEV ? 0.5 : 0.26) : 0;
    e.windG.gain.setTargetAtTime(windLv, t, 0.08);
    e.roadG.gain.setTargetAtTime(roadLv, t, 0.08);
    e.windF.frequency.setTargetAtTime(420 + spd * 900, t, 0.1);
    e.roadF.frequency.setTargetAtTime(70 + spd * 80, t, 0.1);

    if (isEV) {
      // --- electric drive-unit whine rising with speed + inverter hum + gear mesh; no shifts, no limiter
      const wh = p.whLo + Math.pow(rpm, p.whPow) * p.whHi + thr * 110 + boost * 260;
      e.ev.o1.frequency.setTargetAtTime(wh, t, 0.04);
      e.ev.o2.frequency.setTargetAtTime(wh * 2.02, t, 0.04);
      e.ev.o3.frequency.setTargetAtTime(wh * 3.35, t, 0.04);
      e.ev.hum.frequency.setTargetAtTime(wh * 0.5, t, 0.04);
      e.ev.mesh.frequency.setTargetAtTime(wh * 5.1, t, 0.04);
      e.ev.f.frequency.setTargetAtTime(600 + Math.pow(rpm, 1.2) * 3300 + thr * 600 + boost * 700, t, 0.05);
      const evLv = active ? (0.05 + thr * 0.05 + rpm * 0.07 + boost * 0.05) * (sampleOn ? 0.55 : 1) * p.evGain : 0;
      e.ev.g.gain.setTargetAtTime(evLv, t, 0.06);
      e.coreGain.gain.setTargetAtTime(0, t, 0.06);
      e.exhG.gain.setTargetAtTime(0, t, 0.06); e.exhLowG.gain.setTargetAtTime(0, t, 0.06);
      e.raspG.gain.setTargetAtTime(0, t, 0.06); e.spoolG.gain.setTargetAtTime(0, t, 0.06); e.whistleG.gain.setTargetAtTime(0, t, 0.06);
    } else {
      // --- combustion engine core: idle / mid / high waves crossfaded by rpm and load
      const rEff = clamp(rpm * (0.9 + 0.2 * thr) + boost * 0.05, 0, 1);
      const f = p.fLo + Math.pow(rpm, p.fPow) * (p.fHi - p.fLo) + thr * 6 + boost * 10;
      let loW = 1 - smooth01(0.04, 0.36, rEff);
      let hiW = smooth01(0.52, 0.84, rEff);
      let midW = smooth01(0.04, 0.36, rEff) * (1 - smooth01(0.52, 0.84, rEff));
      let camW = 0;
      if (p.cam) {
        camW = smooth01(p.cam.at - 0.02, p.cam.at + 0.05, rEff);
        hiW = Math.max(hiW, camW * p.cam.lift + 0.08);
        loW *= 1 - camW * 0.55;
        midW *= 1 - camW * 0.75;
      }
      const sum = loW + midW + hiW || 1;
      e.coreLo.o.frequency.setTargetAtTime(f, t, 0.025);
      e.coreMid.o.frequency.setTargetAtTime(f * 1.002, t, 0.025);
      e.coreHi.o.frequency.setTargetAtTime(f * 0.998, t, 0.025);
      e.coreLo.g.gain.setTargetAtTime(loW / sum, t, 0.03);
      e.coreMid.g.gain.setTargetAtTime(midW / sum, t, 0.03);
      e.coreHi.g.gain.setTargetAtTime(hiW / sum, t, 0.03);
      // uneven-firing pulse + idle lope on a cross-plane V8
      const chop = p.lump * (1 + (rpm < 0.2 ? 0.35 : 0));
      e.lumpOsc.frequency.setTargetAtTime(f * p.lumpDiv, t, 0.04);
      e.coreFilt.frequency.setTargetAtTime(320 + rEff * 2500 + thr * 1100 + boost * 900 + camW * 900 + (limiter ? 600 : 0), t, 0.045);
      const coreLv = active ? (0.16 + thr * 0.12 + rpm * 0.1 + boost * 0.08) * synthScale * limCut * (cutting ? 0.05 : 1) : 0;
      e.coreGain.gain.setTargetAtTime(coreLv, t, cutting ? 0.012 : 0.05);
      e.lumpGain.gain.setTargetAtTime(coreLv * chop * 0.85, t, 0.05);
      // exhaust band + low rumble (richer and louder while nitrous is burning)
      const exhEnv = env * (0.5 + 0.5 * thr) * (0.35 + 0.65 * rpm) * (1 + this.boostEnv * 0.6) * (cutting ? 0.25 : 1) * limCut;
      e.exhG.gain.setTargetAtTime(p.exh * exhEnv, t, 0.06);
      e.exhLowG.gain.setTargetAtTime(p.exhLow * exhEnv, t, 0.06);
      e.exhF.frequency.setTargetAtTime(p.exhBand * (1 + rpm * 1.8 + thr * 0.4 + boost * 0.3), t, 0.05);
      // rasp follows the firing order tone
      e.raspF.frequency.setTargetAtTime(f * 2.6 + 280, t, 0.05);
      e.raspG.gain.setTargetAtTime(p.rasp * env * (0.2 + 0.8 * thr) * (0.2 + 0.8 * rEff) * 0.5 * synthScale * limCut, t, 0.05);
      // induction / turbo spool + whistle (non-turbo cars keep a light induction hiss)
      const turboLv = p.turbo > 0 ? p.spool * p.turbo * (0.2 + 0.8 * thr) * (0.2 + 0.8 * this.spool) : 0.05 * thr * rpm;
      e.spoolF.frequency.setTargetAtTime(1400 + rpm * 2600 + this.spool * 1400 + boost * 600, t, 0.06);
      e.spoolG.gain.setTargetAtTime(turboLv * 0.5 * env * (sampleOn ? 0.6 : 1) * (cutting ? 0.3 : 1), t, 0.06);
      e.whistle.frequency.setTargetAtTime(2600 + rpm * 3200 + this.spool * 1800 + boost * 700, t, 0.06);
      e.whistleG.gain.setTargetAtTime(p.whistle * p.turbo * this.spool * 0.05 * env * (sampleOn ? 0.7 : 1), t, 0.06);
      e.ev.g.gain.setTargetAtTime(0, t, 0.06);
    }

    // --- housekeeping: stop the sample once the car is silent for a moment
    if (active) this.silentT = 0; else this.silentT += dt;
    if (this.silentT > 0.6) { this._loopStop(this.sample); this._loopStop(this.nitroSample); this.spool = 0; }

    this.wasThr = thr; this.wasActive = active;
  }

  // ---------------------------------------------------------------- single-shot setters
  setScreech(level) {
    const c = this.ctx, t = c.currentTime, lv = clamp(level, 0, 1);
    if (this.screechSample) {
      if (lv > 0.02) this._loopPlay(this.screechSample); else this._loopStop(this.screechSample);
      this.screechSample.g = lv;
      this._applyLoop(this.screechSample);
      this.screechSample.el.playbackRate = 0.92 + lv * 0.22;
    }
    const synthLv = this.screechSample && this.screechSample.playing ? lv * 0.14 : lv * 0.34;
    this.screech.gain.gain.setTargetAtTime(synthLv, t, 0.05);
    this.screech.filt.frequency.setTargetAtTime(1500 + lv * 600, t, 0.08);
  }
  setBoost(level) {
    const c = this.ctx, t = c.currentTime, lv = clamp(level, 0, 1);
    this.boostWind.gain.gain.setTargetAtTime(lv * 0.34, t, 0.06);
    this.boostWind.filt.frequency.setTargetAtTime(800 + lv * 1200, t, 0.1);
    if (this.nitroSample) {
      if (lv > 0.5) this._loopPlay(this.nitroSample); else this._loopStop(this.nitroSample);
      this.nitroSample.g = lv;
      this._applyLoop(this.nitroSample);
    }
  }
  silence() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, e = this.eng;
    for (const g of [e.coreGain, e.exhG, e.exhLowG, e.raspG, e.spoolG, e.whistleG, e.windG, e.roadG, e.ev.g, e.lumpGain]) g.gain.setTargetAtTime(0, t, 0.06);
    if (this.sample) { this.sample.g = 0; this._gs = 0; this._applyLoop(this.sample); }
    if (this.screechSample) { this.screechSample.g = 0; this._applyLoop(this.screechSample); this._loopStop(this.screechSample); }
    this.screech.gain.gain.setTargetAtTime(0, t, 0.05);
    this.boostWind.gain.gain.setTargetAtTime(0, t, 0.05);
    if (this.nitroSample) { this.nitroSample.g = 0; this._applyLoop(this.nitroSample); this._loopStop(this.nitroSample); }
    setTimeout(() => { if (this.silentT > 0.3 || !this.wasActive) this._loopStop(this.sample); }, 180);
    this.spool = 0; this.cutT = 0; this.boostEnv = 0;
  }
}

export { ENGINE_FILES };
