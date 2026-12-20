// PHASE 6 (SOUND) - per-car engine voice. Uses the recorded samples when the audio pack is installed
// (public/sounds/engine/*.ogg) and falls back to the layered synth voice when they are missing.
// Handles: rpm + throttle load, gear-shift cut, rev limiter, turbo spool and blow-off, lift-off
// exhaust pops (more with the exhaust upgrade), nitrous wind + hiss, tyre screech, EV whine.
import { ENGINE_FILES } from './soundbank.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// One entry per powertrain (carDef.eng). sample = key in ENGINE_FILES. r0..r1 = playback-rate range of
// the recorded loop from idle to redline. gains = synth harmonic mix used when the sample is missing.
export const VOICE_CFG = {
  i4t:    { base: 82, range: 235, gains: [0.5, 0.22, 0.22, 0.2, 0.12, 0.2], exh: 0.05, turb: 0.55, turbo: true,  sample: 'inline4_civic', r0: 0.72, r1: 1.95, gain: 0.92, label: 'inline-4 turbo' },
  i6t:    { base: 64, range: 195, gains: [0.55, 0.26, 0.16, 0.16, 0.1, 0.24], exh: 0.06, turb: 0.8, turbo: true,  sample: 'v6_gtr',        r0: 0.62, r1: 1.75, gain: 0.9,  label: 'inline-6 turbo' },
  v8:     { base: 48, range: 152, gains: [0.6, 0.34, 0.12, 0.16, 0.08, 0.34], exh: 0.1,  turb: 0.0, turbo: false, sample: 'v8_mustang',    r0: 0.6,  r1: 1.6,  gain: 0.9,  label: 'V8' },
  v8t:    { base: 52, range: 178, gains: [0.52, 0.3, 0.2, 0.18, 0.14, 0.26], exh: 0.09, turb: 0.65, turbo: true, sample: 'v8_mustang',    r0: 0.72, r1: 1.95, gain: 0.88, label: 'turbo V8' },
  v12:    { base: 44, range: 150, gains: [0.62, 0.24, 0.26, 0.22, 0.2, 0.22], exh: 0.07, turb: 0.0, turbo: false, sample: 'v8_chevelle',  r0: 0.78, r1: 2.05, gain: 0.86, label: 'V12' },
  rotary: { base: 74, range: 270, gains: [0.48, 0.3, 0.24, 0.22, 0.18, 0.14], exh: 0.07, turb: 0.3, turbo: true, sample: 'v6_gtr', r0: 0.75, r1: 2.2, gain: 0.85, label: 'rotary' },
  ev:     { base: 0, range: 0, gains: [0, 0, 0, 0, 0, 0], exh: 0, turb: 0, turbo: false, sample: 'ev_motor', r0: 0.55, r1: 2.6, gain: 0.78, label: 'electric' },
};

// Per-car tuning on top of the powertrain (car ids in data.js CARS). Each car gets its own recording
// and pitch range so no two cars sound the same.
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

export class EngineVoice {
  constructor(ae) {
    this.ae = ae;
    this.ctx = ae.ctx;
    this.out = ae.engineBus;
    this.fx = ae.fxBus;
    this.bank = ae.bank;
    this.noiseBuf = ae.noiseBuf;
    this.cfg = VOICE_CFG.v8;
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
    const eGain = c.createGain(); eGain.gain.value = 0; eGain.connect(this.out);
    const eFilt = c.createBiquadFilter(); eFilt.type = 'lowpass'; eFilt.frequency.value = 600; eFilt.Q.value = 2.2;
    eFilt.connect(eGain);
    const shaper = c.createWaveShaper();
    { const n = 1024, curve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 1.8); } shaper.curve = curve; shaper.oversample = '2x'; }
    shaper.connect(eFilt);
    const mk = (type, ratio, gain, detune = 0) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = 400 * ratio; if (detune) o.detune.value = detune;
      const g = c.createGain(); g.gain.value = gain;
      o.connect(g); g.connect(shaper); o.start();
      return { o, ratio, g, gain, type };
    };
    const oscs = [mk('sawtooth', 1, 0.5), mk('square', 0.5, 0.3), mk('sawtooth', 1.5, 0.16), mk('sawtooth', 2, 0.14, 7), mk('sawtooth', 3, 0.07, -9), mk('triangle', 0.25, 0.3)];
    // exhaust / induction noise
    const exh = c.createBufferSource(); exh.buffer = this.noiseBuf; exh.loop = true; exh.playbackRate.value = 0.7;
    const exhF = c.createBiquadFilter(); exhF.type = 'bandpass'; exhF.frequency.value = 170; exhF.Q.value = 0.7;
    const exhG = c.createGain(); exhG.gain.value = 0; exh.connect(exhF); exhF.connect(exhG); exhG.connect(eFilt); exh.start();
    // turbo spool whistle
    const turb = c.createOscillator(); turb.type = 'sine'; turb.frequency.value = 2400;
    const turbG = c.createGain(); turbG.gain.value = 0; turb.connect(turbG); turbG.connect(eGain); turb.start();
    // EV drive-unit whine
    const ev1 = c.createOscillator(); ev1.type = 'sine'; ev1.frequency.value = 400;
    const ev2 = c.createOscillator(); ev2.type = 'triangle'; ev2.frequency.value = 800;
    const ev3 = c.createOscillator(); ev3.type = 'sawtooth'; ev3.frequency.value = 1500;
    const evF = c.createBiquadFilter(); evF.type = 'bandpass'; evF.frequency.value = 1400; evF.Q.value = 1.1;
    const evG = c.createGain(); evG.gain.value = 0;
    const ev1g = c.createGain(); ev1g.gain.value = 0.55; const ev2g = c.createGain(); ev2g.gain.value = 0.28; const ev3g = c.createGain(); ev3g.gain.value = 0.16;
    ev1.connect(ev1g); ev2.connect(ev2g); ev3.connect(ev3g); ev1g.connect(evF); ev2g.connect(evF); ev3g.connect(evF); evF.connect(evG); evG.connect(eGain);
    ev1.start(); ev2.start(); ev3.start();
    // pops / backfire output (engine channel)
    const popOut = c.createGain(); popOut.gain.value = 1; popOut.connect(this.out);
    this.eng = { gain: eGain, filt: eFilt, oscs, exhG, exhF, turb, turbG, ev: { o1: ev1, o2: ev2, o3: ev3, f: evF, g: evG }, popOut };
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
    this.type = VOICE_CFG[eng] ? eng : 'v8';
    this.carId = id;
    this.cfg = cfg;
    this.label = cfg.label || base.label;
    const c = this.ctx, t = c.currentTime;
    const isEV = this.type === 'ev';
    for (let i = 0; i < this.eng.oscs.length; i++) this.eng.oscs[i].g.gain.setTargetAtTime(cfg.gains[i] || 0, t, 0.05);
    this.eng.exhG.gain.setTargetAtTime(cfg.exh, t, 0.05);
    if (this.sample && this.sample.key !== cfg.sample) { this._killLoop(this.sample); this.sample = null; }
    this.refreshSamples();
    this.lastGear = 1; this.cutT = 0; this.spool = 0; this.wasThr = 0;
    return { type: this.type, label: this.label, sample: cfg.sample, sampleLoaded: !!this.sample, ev: isEV };
  }

  // ---------------------------------------------------------------- events
  shift() {
    // upshift: short torque cut in the engine sound (real DCT / sequential shift)
    this.cutT = 0.085;
    const s = this.sample && this.sample.playing ? this.sample : null;
    this._cutSample = s;
    this.ae.fx('gearShift', 0.5, 0.9 + Math.random() * 0.2);
  }
  blowoff(strength = 1) {
    if (!(this.cfg.turbo || this.turboMod > 0) || this.type === 'ev') return;
    const k = clamp(strength, 0.3, 1.3) * (0.75 + 0.25 * (this.turboMod | 0) * 0.5);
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
    const c = this.ctx, e = this.eng, cfg = this.cfg, t = c.currentTime;
    const isEV = this.type === 'ev';
    const active = !!s.active, running = !!s.running;
    const thr = clamp(s.throttle || 0, 0, 1);
    const rpm = clamp(s.rpm || 0, 0, 1);
    const boost = s.boosting ? 1 : 0;
    if (s.turboMod != null) this.turboMod = s.turboMod | 0;
    if (s.exhaustMod != null) this.exhaustMod = s.exhaustMod | 0;
    dt = clamp(dt || 0.016, 0.001, 0.05);

    // --- gear shift cut (upshift under throttle)
    if (!isEV && s.gear != null) {
      if (running && s.gear > this.lastGear && thr > 0.15 && this.wasActive) this.shift();
      this.lastGear = s.gear;
    }
    if (this.cutT > 0) this.cutT = Math.max(0, this.cutT - dt);
    const cutting = this.cutT > 0;

    // --- turbo spool builds on throttle, drops on lift
    const spoolTarget = (cfg.turbo || this.turboMod > 0) && !isEV && running
      ? (thr > 0.08 ? (0.3 + 0.7 * thr) * (0.35 + rpm) + boost * 0.45 : 0.04) : 0;
    this.spool += (spoolTarget - this.spool) * Math.min(1, dt * (spoolTarget > this.spool ? 3.4 : 7.5));

    // --- lift-off: blow-off valve + exhaust pops / crackle
    if (running && this.wasActive && !isEV) {
      const lifted = this.wasThr > 0.45 && thr < 0.12;
      if (lifted && rpm > 0.3) {
        if ((cfg.turbo || this.turboMod > 0) && this.spool > 0.22) this.blowoff(0.55 + this.spool * 0.55);
        if (rpm > 0.42) {
          const ex = this.exhaustMod | 0;
          const hot = rpm > 0.72 || ex >= 2;
          this._pops(1 + ex + (hot ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0), 0.03, 0.55 + 0.2 * ex + (hot ? 0.2 : 0));
        }
      }
      // sustained overrun crackle on a hot exhaust
      if (thr < 0.08 && rpm > 0.55 && this.exhaustMod >= 1) {
        this.limPop += dt;
        if (this.limPop > 0.09 + Math.random() * 0.16) { this.limPop = 0; this._pops(1, 0.01, 0.28 + 0.14 * this.exhaustMod); }
      }
    }
    // --- rev limiter: rapid fuel cut + crackle at the redline
    const limiter = !isEV && running && thr > 0.25 && rpm >= 0.975;
    let limCut = 1;
    if (limiter) {
      this.limPhase += dt;
      const ph = (this.limPhase * 15) % 1;
      limCut = ph < 0.45 ? 0.14 : 1;
      this.limPop += dt;
      if (this.limPop > 0.07) { this.limPop = 0; this._pops(1, 0.005, 0.45); }
    } else this.limPhase = 0;

    const cut = cutting ? 0.05 : 1;
    const sfxEnv = active ? 1 : 0;

    // --- recorded sample layer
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
      sm.g = active ? (isEV ? sg : sg * cut * limCut) * sfxEnv : 0;
      this._gs += (sm.g - this._gs) * Math.min(1, dt * (active ? 11 : 16));
      this._applyLoop({ el: sm.el, kind: 'engine', vol: sm.vol, g: this._gs });
    }
    const sampleOn = !!(this.sample && this.sample.playing);
    const synthScale = sampleOn ? 0.32 : 1;

    // --- synth layer (full voice when no sample, light body layer under the sample)
    let synthTarget;
    if (isEV) {
      const wh = 170 + Math.pow(rpm, 1.35) * 2350 + thr * 120 + boost * 260;
      e.ev.o1.frequency.setTargetAtTime(wh, t, 0.04);
      e.ev.o2.frequency.setTargetAtTime(wh * 2.02, t, 0.04);
      e.ev.o3.frequency.setTargetAtTime(wh * 3.35, t, 0.04);
      e.ev.f.frequency.setTargetAtTime(700 + rpm * 3200 + thr * 500 + boost * 700, t, 0.05);
      synthTarget = active ? (0.026 + thr * 0.045 + rpm * 0.05 + boost * 0.045) * (sampleOn ? 0.55 : 1) : 0;
      e.ev.g.gain.setTargetAtTime(synthTarget, t, 0.06);
      e.gain.gain.setTargetAtTime(0, t, 0.06);
    } else {
      const f = cfg.base + Math.pow(rpm, 1.12) * cfg.range + thr * 8 + boost * 14;
      for (const o of e.oscs) o.o.frequency.setTargetAtTime(f * o.ratio, t, 0.03);
      e.filt.frequency.setTargetAtTime(260 + rpm * 1900 + thr * 900 + boost * 900 + (limiter ? 500 : 0), t, 0.045);
      e.exhF.frequency.setTargetAtTime(120 + rpm * 260 + thr * 90, t, 0.05);
      e.exhG.gain.setTargetAtTime(cfg.exh * (1 + (this.exhaustMod | 0) * 0.4), t, 0.06);
      const tg = cfg.turb * (0.6 + 0.25 * (this.turboMod | 0)) * this.spool * 0.05;
      e.turbG.gain.setTargetAtTime(active && !sampleOn ? tg : tg * 0.4 * sfxEnv, t, 0.06);
      e.turb.frequency.setTargetAtTime(1600 + rpm * 4200 + this.spool * 1400 + boost * 900, t, 0.06);
      synthTarget = active ? (0.05 + thr * 0.085 + rpm * 0.06 + boost * 0.055) * synthScale * limCut : 0;
      e.gain.gain.setTargetAtTime(synthTarget * (cutting ? 0.06 : 1), t, cutting ? 0.012 : 0.05);
      e.ev.g.gain.setTargetAtTime(0, t, 0.06);
    }

    // --- housekeeping: stop the sample once the car is silent for a moment
    if (active) this.silentT = 0; else this.silentT += dt;
    if (this.silentT > 0.6) { this._loopStop(this.sample); this._loopStop(this.nitroSample); this.spool = 0; }

    this.wasThr = thr; this.wasActive = active;
  }

  // ---------------------------------------------------------------- legacy single-shot setters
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
    e.gain.gain.setTargetAtTime(0, t, 0.06);
    e.ev.g.gain.setTargetAtTime(0, t, 0.06);
    if (this.sample) { this.sample.g = 0; this._gs = 0; this._applyLoop(this.sample); }
    if (this.screechSample) { this.screechSample.g = 0; this._applyLoop(this.screechSample); this._loopStop(this.screechSample); }
    this.screech.gain.gain.setTargetAtTime(0, t, 0.05);
    this.boostWind.gain.gain.setTargetAtTime(0, t, 0.05);
    if (this.nitroSample) { this.nitroSample.g = 0; this._applyLoop(this.nitroSample); this._loopStop(this.nitroSample); }
    setTimeout(() => { if (this.silentT > 0.3 || !this.wasActive) this._loopStop(this.sample); }, 180);
    this.spool = 0; this.cutT = 0;
  }
}

export { ENGINE_FILES };
