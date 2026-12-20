// SF Underground - fully synthesized audio: 5 original music tracks + engine and crash SFX.
// No audio files. Everything is generated with the Web Audio API.

const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function nm(name) {
  const m = /^([A-G]#?)(-?\d)$/.exec(name);
  return 12 * (parseInt(m[2], 10) + 1) + NOTE[m[1]];
}
const hz = (name) => 440 * Math.pow(2, (nm(name) - 69) / 12);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ music tracks
// Each track: bpm, bars (loop length), step(step16, bar, absBar, t, S) where S = synth api.
const TRACKS = {
  // ---- Menu theme: dreamy synthwave
  fogline: {
    bpm: 100, bars: 16,
    step(st, bar, abs, t, S) {
      const sd = 60 / 100 / 4;
      const loop = abs % this.bars;
      const chordIdx = bar % 4;
      const roots = ['A2', 'F2', 'C3', 'G2'];
      const chords = [
        ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'],
      ];
      const root = roots[chordIdx];
      const ch = chords[chordIdx];
      if (st === 0) S.pad(t, ch, 2.25, 0.055, 950, 0.5);
      if (st % 2 === 0) {
        const oct = (st === 6 || st === 14) ? 12 : 0;
        S.bass(t, hz(root) * Math.pow(2, oct / 12), sd * 1.8, 0.15, 'sawtooth', 520, 6);
      }
      if (st === 0 || st === 8) S.kick(t, 0.55, 150, 0.3);
      if (loop >= 4 && st === 12) S.snare(t, 0.11, 0.14);
      if (loop >= 1 && st % 4 === 2) S.hat(t, 0.05, false);
      // arpeggio
      const arp = [1, 2, 1, 2, 0, 1, 2, 1][st % 8];
      if (loop < 8) S.pluck(t, hz(ch[arp]) * (st % 8 >= 4 ? 2 : 1), sd * 1.6, 0.045, 'square', 2400, 7, 0.35);
      // lead phrases
      if (loop >= 8) {
        const ph = loop < 12 ? 0 : 1;
        const pos = (loop % 4) * 16 + st;
        const mel = ph === 0 ? [
          [0, 'E5', 8], [8, 'G5', 8], [16, 'A5', 12], [28, 'G5', 4],
          [32, 'E5', 8], [40, 'C5', 8], [48, 'D5', 12], [60, 'E5', 4],
        ] : [
          [0, 'A5', 6], [6, 'G5', 6], [12, 'E5', 8], [20, 'D5', 4], [24, 'C5', 8],
          [32, 'G4', 8], [40, 'B4', 8], [48, 'D5', 8], [56, 'E5', 8],
        ];
        for (const [ms, n, len] of mel) {
          if (ms === pos) S.lead(t, hz(n), len * sd * 0.92, 0.085, 2600, 0.32, 'sawtooth', 4.5);
        }
      }
    },
  },

  // ---- Race: upbeat synthwave / electro
  chase: {
    bpm: 124, bars: 8,
    step(st, bar, abs, t, S) {
      const sd = 60 / 124 / 4;
      const loop = abs % this.bars;
      const ci = loop % 4;
      const roots = ['E2', 'C2', 'G2', 'D2'];
      const chords = [
        ['E4', 'G4', 'B4', 'E5'], ['C4', 'E4', 'G4', 'C5'], ['G4', 'B4', 'D5', 'G5'], ['D4', 'F#4', 'A4', 'D5'],
      ];
      const root = roots[ci], ch = chords[ci];
      if (st === 0 || st === 4 || st === 8 || st === 12) S.kick(t, 0.6, 155, 0.26);
      if (st === 4 || st === 12) S.clap(t, 0.17);
      if (st === 2 || st === 6 || st === 10 || st === 14) S.hat(t, 0.075, true);
      if (st % 2 === 1) S.hat(t, 0.035, false);
      const offs = [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 7, 12, 7];
      S.bass(t, hz(root) * Math.pow(2, offs[st] / 12), sd * 0.86, 0.15, 'sawtooth', 460, 8);
      // chord stabs
      if (st === 0 || st === 3 || st === 6 || st === 10 || st === 13) {
        for (const n of ch) S.pluck(t, hz(n), sd * 1.5, 0.03, 'sawtooth', 3000, 4, 0.25, -8);
      }
      if (loop >= 4) {
        const pos = (loop % 4) * 16 + st;
        const mel = loop < 6 ? [
          [0, 'B4', 4], [4, 'E5', 4], [8, 'G5', 6], [14, 'F#5', 2],
          [16, 'E5', 8], [24, 'D5', 4], [28, 'B4', 4],
          [32, 'C5', 4], [36, 'E5', 4], [40, 'G5', 6], [46, 'E5', 2],
          [48, 'D5', 8], [56, 'B4', 4], [60, 'A4', 4],
        ] : [
          [0, 'B4', 4], [4, 'E5', 4], [8, 'A5', 6], [14, 'G5', 2],
          [16, 'F#5', 6], [22, 'E5', 6], [28, 'D5', 4],
          [32, 'G5', 4], [36, 'B5', 4], [40, 'A5', 6], [46, 'G5', 2],
          [48, 'F#5', 8], [56, 'D5', 8],
        ];
        for (const [ms, n, len] of mel) {
          if (ms === pos) S.lead(t, hz(n), len * sd * 0.9, 0.075, 2900, 0.3, 'sawtooth', 5);
        }
      }
    },
  },

  // ---- Drum and bass for sprints and checkpoint rush
  rush: {
    bpm: 172, bars: 8,
    step(st, bar, abs, t, S) {
      const sd = 60 / 172 / 4;
      const loop = abs % this.bars;
      const odd = loop % 2 === 1;
      // breakbeat
      if (!odd) {
        if (st === 0 || st === 10) S.kick(t, 0.58, 160, 0.2);
        if (st === 4 || st === 12) S.snare(t, 0.22, 0.13);
        if (st === 7) S.snare(t, 0.07, 0.08);
        if (st === 14) S.hat(t, 0.07, true);
      } else {
        if (st === 0 || st === 6 || st === 10) S.kick(t, 0.58, 160, 0.2);
        if (st === 4 || st === 12) S.snare(t, 0.22, 0.13);
        if (st === 15) S.snare(t, 0.07, 0.07);
      }
      if (st % 2 === 0) S.hat(t, 0.035, false);
      if (st === 11 || st === 13) S.hat(t, 0.028, false);
      // sub bass roots per bar
      const roots = ['D2', 'D2', 'D2', 'D2', 'A#1', 'A#1', 'C2', 'C2'];
      const root = roots[loop];
      const rf = hz(root);
      if (st === 0) S.sub(t, rf, sd * 7, 0.3);
      if (st === 8) S.sub(t, rf, sd * 3, 0.26);
      if (st === 10) S.sub(t, rf * 2, sd * 2, 0.2);
      if (st === 13) S.sub(t, rf * 1.5, sd * 2, 0.18);
      // reese mid bass
      if ([0, 3, 6, 8, 11, 14].includes(st)) S.bass(t, rf, sd * 1.7, 0.085, 'sawtooth', 380, 9, 14);
      // pad
      const chords = [
        ['D3', 'F3', 'A3'], ['D3', 'F3', 'A3'], ['D3', 'F3', 'A3'], ['D3', 'F3', 'A3'],
        ['A#2', 'D3', 'F3'], ['A#2', 'D3', 'F3'], ['C3', 'E3', 'G3'], ['C3', 'E3', 'G3'],
      ];
      if (st === 0) S.pad(t, chords[loop], sd * 15.5, 0.05, 820, 0.35);
      // arp sparkle
      const arpN = chords[loop][[0, 1, 2, 1, 0, 2, 1, 2][st % 8]];
      S.pluck(t, hz(arpN) * 2, sd * 1.4, 0.032, 'triangle', 3600, 2, 0.3);
      // rave stabs / hook
      const hook = [
        [0, 'A4'], [2, 'D5'], [6, 'F5'], [8, 'A5'], [11, 'F5'], [14, 'D5'],
      ];
      if (loop >= 4) {
        for (const [hs, n] of hook) {
          if (hs === st) S.lead(t, hz(n), sd * 1.5, 0.07, 2700, 0.3, 'square', 3);
        }
      }
      if (loop === 7 && st >= 8) S.snare(t, 0.05 + (st - 8) * 0.02, 0.07);
    },
  },

  // ---- Hype rap beat: 808s, bells, claps
  hype: {
    bpm: 92, bars: 8,
    step(st, bar, abs, t, S) {
      const sd = 60 / 92 / 4;
      const loop = abs % this.bars;
      const odd = loop % 2 === 1;
      const roots = ['G1', 'G1', 'G1', 'G1', 'F1', 'F1', 'G1', 'G1'];
      const chords = [
        ['G2', 'D3', 'G3'], ['G2', 'D3', 'G3'], ['G2', 'D3', 'G3'], ['G2', 'D3', 'G3'],
        ['F2', 'C3', 'F3'], ['F2', 'C3', 'F3'], ['G2', 'D3', 'G3'], ['G2', 'D3', 'G3'],
      ];
      const rf = hz(roots[loop]);
      // drums
      if (st === 0 || st === 7 || st === 10) S.kick(t, 0.6, 120, 0.24);
      if (odd && st === 3) S.kick(t, 0.4, 120, 0.18);
      if (st === 4 || st === 12) { S.snare(t, 0.2, 0.14, 170); S.clap(t, 0.12); }
      if (st === 11) S.rim(t, 0.07);
      if (st % 2 === 0) S.hat(t, 0.045, false);
      if (odd && st >= 13) S.hat(t, 0.035, false);
      if (st === 14) S.hat(t, 0.065, true);
      // 808
      if (st === 0) S.eight08(t, rf, sd * 5.2, 0.34, null);
      if (st === 7) S.eight08(t, rf, sd * 2.6, 0.3, null);
      if (st === 10) S.eight08(t, rf, sd * 4.2, 0.32, (loop % 4 === 3) ? rf * 2 : rf);
      if (odd && st === 3) S.eight08(t, rf * 1.5, sd * 2.2, 0.22, null);
      // dark bed
      if (st === 0) {
        S.pad(t, chords[loop], sd * 15.2, 0.05, 640, 0.25, 'sawtooth', 10);
        if (loop === 4 || loop === 6) S.brass(t, chords[loop], 0.34, 0.085);
      }
      // bell hook (bars 4..7)
      if (loop >= 4) {
        const pos = (loop % 4) * 16 + st;
        const mel = [
          [0, 'D5', 4], [4, 'F5', 4], [8, 'G5', 6], [14, 'F5', 2],
          [16, 'D5', 6], [22, 'C5', 2], [24, 'A#4', 6], [30, 'C5', 2],
          [32, 'D5', 4], [36, 'F5', 4], [40, 'G5', 4], [44, 'A#5', 4],
          [48, 'A5', 4], [52, 'G5', 4], [56, 'F5', 4], [60, 'D5', 4],
        ];
        for (const [ms, n, len] of mel) {
          if (ms === pos) S.bell(t, hz(n), len * sd * 0.95, 0.085, 0.4);
        }
      }
    },
  },

  // ---- Final rival: big-room trance / electro
  finale: {
    bpm: 138, bars: 16,
    step(st, bar, abs, t, S) {
      const sd = 60 / 138 / 4;
      const loop = abs % this.bars;
      const ci = loop % 8;
      const roots = ['C2', 'C2', 'G#1', 'G#1', 'D#2', 'D#2', 'A#1', 'A#1'];
      const chords = [
        ['C4', 'D#4', 'G4'], ['C4', 'D#4', 'G4'], ['G#3', 'C4', 'D#4'], ['G#3', 'C4', 'D#4'],
        ['D#4', 'G4', 'A#4'], ['D#4', 'G4', 'A#4'], ['A#3', 'D4', 'F4'], ['A#3', 'D4', 'F4'],
      ];
      const rf = hz(roots[ci]), ch = chords[ci];
      if (st % 4 === 0) S.kick(t, 0.62, 155, 0.26);
      if (st === 4 || st === 12) S.clap(t, 0.19);
      if (st % 4 === 2) S.hat(t, 0.085, true);
      if (st % 2 === 1) S.hat(t, 0.032, false);
      // offbeat bass + rolling 16ths
      if (st % 4 === 2) S.bass(t, rf, sd * 1.7, 0.16, 'sawtooth', 480, 7);
      if (st % 2 === 0 && st % 4 !== 2) S.bass(t, rf, sd * 0.8, 0.06, 'square', 420, 4);
      if (st === 0) S.pad(t, ch, sd * 15.4, 0.06, 1900, 0.08, 'sawtooth', 16, 5);
      const arp = ch[[0, 1, 2, 1, 0, 1, 2, 1][st % 8]];
      S.pluck(t, hz(arp) * 2, sd * 1.5, 0.038, 'sawtooth', 3200, 5, 0.3, -9);
      if (loop >= 8) {
        const pos = (loop % 8) * 16 + st;
        const mel = loop < 12 ? [
          [0, 'G5', 3], [3, 'G5', 3], [6, 'A#5', 4], [10, 'G5', 2], [12, 'F5', 4],
          [16, 'D#5', 4], [20, 'G5', 4], [24, 'F5', 4], [28, 'D5', 4],
          [32, 'G#5', 4], [36, 'C6', 4], [40, 'A#5', 6], [46, 'G#5', 2], [48, 'G5', 8],
          [56, 'D#5', 4], [60, 'F5', 4],
        ] : [
          [0, 'G5', 3], [3, 'G5', 3], [6, 'A#5', 4], [10, 'C6', 2], [12, 'A#5', 4],
          [16, 'G5', 4], [20, 'A#5', 4], [24, 'G#5', 4], [28, 'G5', 4],
          [32, 'F5', 4], [36, 'G5', 4], [40, 'A#5', 4], [44, 'C6', 4],
          [48, 'D6', 6], [54, 'A#5', 2], [56, 'G5', 8],
        ];
        for (const [ms, n, len] of mel) {
          if (ms === pos) S.lead(t, hz(n), len * sd * 0.92, 0.07, 3200, 0.32, 'sawtooth', 5.5);
        }
      }
      if (loop === 15 && st >= 8) S.snare(t, 0.06 + (st - 8) * 0.022, 0.07);
    },
  },
};

// ------------------------------------------------------------------ audio engine
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.trackName = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.engineOn = false;
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
    this._track = null;
    this._errLogged = false;
    this.engType = 'v8';
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = 0.85;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 24; this.comp.ratio.value = 6;
    this.comp.attack.value = 0.004; this.comp.release.value = 0.22;
    this.master.connect(this.comp); this.comp.connect(ctx.destination);

    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.62; this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.85; this.sfxBus.connect(this.master);

    // shared delay for plucks / leads
    this.delayIn = ctx.createDelay(1.2);
    this.delayIn.delayTime.value = 0.33;
    const fb = ctx.createGain(); fb.gain.value = 0.34;
    const wet = ctx.createGain(); wet.gain.value = 0.42;
    this.delayIn.connect(fb); fb.connect(this.delayIn);
    this.delayIn.connect(wet); wet.connect(this.musicBus);

    // white noise buffer
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    this._buildSfx();
    this.ready = true;
    if (ctx.state === 'suspended') ctx.resume();
  }

  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  get sd() { return this._track ? 60 / this._track.bpm / 4 : 0.12; }

  // ---------------------------------------------------------------- instruments
  _noise(t, dur, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = true; s.playbackRate.value = rate;
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return s;
  }
  _send(node, amt) {
    if (!amt) return;
    const g = this.ctx.createGain(); g.gain.value = amt;
    node.connect(g); g.connect(this.delayIn);
  }
  kick(t, gain = 0.6, f0 = 150, decay = 0.28) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + decay + 0.03);
  }
  snare(t, gain = 0.2, decay = 0.14, tone = 190) {
    const c = this.ctx, n = this._noise(t, decay), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    n.connect(bp); bp.connect(g); g.connect(this.musicBus);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * 0.6, t + decay);
    og.gain.setValueAtTime(gain * 0.7, t); og.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(og); og.connect(this.musicBus); o.start(t); o.stop(t + decay + 0.03);
  }
  clap(t, gain = 0.17) {
    const c = this.ctx;
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.011, n = this._noise(tt, 0.11), bp = c.createBiquadFilter(), g = c.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.4;
      g.gain.setValueAtTime(gain * (i === 2 ? 1 : 0.6), tt);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + (i === 2 ? 0.13 : 0.03));
      n.connect(bp); bp.connect(g); g.connect(this.musicBus);
    }
  }
  rim(t, gain = 0.08) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = 840;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.06);
  }
  hat(t, gain = 0.05, open = false) {
    const c = this.ctx, dur = open ? 0.2 : 0.035, n = this._noise(t, dur, 1.3), hp = c.createBiquadFilter(), g = c.createGain();
    hp.type = 'highpass'; hp.frequency.value = 7600;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(hp); hp.connect(g); g.connect(this.musicBus);
  }
  bass(t, freq, dur, gain = 0.15, type = 'sawtooth', cutoff = 500, res = 6, detune = 0) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = type; o.frequency.value = freq; if (detune) o.detune.value = -detune;
    o2.type = type; o2.frequency.value = freq; o2.detune.value = detune; o2.detune.value = detune || 0;
    f.type = 'lowpass'; f.Q.value = res;
    f.frequency.setValueAtTime(cutoff * 2.4, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * 0.6), t + Math.min(0.25, dur));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.setValueAtTime(gain, t + Math.max(0.01, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); if (detune) o2.connect(f);
    f.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + dur + 0.03); if (detune) { o2.start(t); o2.stop(t + dur + 0.03); }
  }
  sub(t, freq, dur, gain = 0.28) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.setValueAtTime(gain, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + dur + 0.03);
  }
  eight08(t, freq, dur, gain = 0.3, slideTo = null) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), sh = c.createWaveShaper();
    const curve = new Float32Array([-1, 0, 1]);
    // soft saturation curve
    const curve2 = new Float32Array(65);
    for (let i = 0; i < 65; i++) { const x = (i / 64) * 2 - 1; curve2[i] = Math.tanh(x * 2.2); }
    sh.curve = curve2;
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 2.6, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
    if (slideTo) {
      o.frequency.setValueAtTime(freq, t + dur * 0.55);
      o.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.92);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.setValueAtTime(gain, t + dur * 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(sh); sh.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  pluck(t, freq, dur, gain = 0.04, type = 'square', cutoff = 2600, q = 6, send = 0, detune = 0) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    f.type = 'lowpass'; f.Q.value = q;
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(150, cutoff * 0.25), t + Math.min(0.22, dur));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.musicBus);
    this._send(g, send);
    o.start(t); o.stop(t + dur + 0.03);
  }
  lead(t, freq, dur, gain = 0.08, cutoff = 2800, send = 0.3, type = 'sawtooth', vib = 0, vibRate = 5.2, detune = 7) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.Q.value = 1.2; f.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.setValueAtTime(gain, t + Math.max(0.03, dur * 0.7));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    f.connect(g); g.connect(this.musicBus); this._send(g, send);
    let lfo = null;
    if (vib) {
      lfo = c.createOscillator(); const lg = c.createGain(); lg.gain.value = vib;
      lfo.frequency.value = vibRate; lfo.connect(lg);
      lfo.start(t); lfo.stop(t + dur + 0.1);
      this._vibGain = lg;
    }
    for (const dt of [-detune, detune]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = dt;
      if (lfo && this._vibGain) this._vibGain.connect(o.detune);
      o.connect(f); o.start(t); o.stop(t + dur + 0.12);
    }
  }
  pad(t, notes, dur, gain = 0.05, cutoff = 1000, attack = 0.4, type = 'sawtooth', detune = 9, voices = 2) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.Q.value = 0.8; f.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setValueAtTime(gain, t + Math.max(attack + 0.02, dur * 0.75));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.35);
    f.connect(g); g.connect(this.musicBus);
    for (const n of notes) {
      for (let v = 0; v < voices; v++) {
        const o = c.createOscillator(); o.type = type;
        o.frequency.value = hz(n); o.detune.value = (v === 0 ? -detune : detune) * (1 + Math.random() * 0.3);
        o.connect(f); o.start(t); o.stop(t + dur + 0.4);
      }
    }
  }
  brass(t, notes, dur, gain = 0.08) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.05);
    f.frequency.exponentialRampToValueAtTime(900, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(this.musicBus);
    for (const n of notes) for (const dt of [-8, 8]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = dt;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  bell(t, freq, dur, gain = 0.08, send = 0.35) {
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.musicBus); this._send(g, send);
    const o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    o2.type = 'sine'; o2.frequency.value = freq * 2.76; g2.gain.value = 0.28;
    o.connect(g); o2.connect(g2); g2.connect(g);
    o.start(t); o.stop(t + dur + 0.05); o2.start(t); o2.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------- music transport
  play(name) {
    if (!this.ready) return;
    if (this.trackName === name) return;
    if (!TRACKS[name]) return;
    this.stopMusic();
    this.trackName = name;
    this._track = TRACKS[name];
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.1;
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(this.musicOn ? 0.62 : 0, this.ctx.currentTime, 0.05);
    this._timer = setInterval(() => this._schedule(), 25);
    this._schedule();
  }
  stopMusic() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    this.trackName = null;
    this._track = null;
  }
  _schedule() {
    if (!this.ctx || !this._track) return;
    const sd = this.sd;
    while (this._nextTime < this.ctx.currentTime + 0.14) {
      const step = this._step;
      try {
        this._track.step(step % 16, Math.floor(step / 16), step, this._nextTime, this);
      } catch (e) {
        if (!this._errLogged) { console.warn('music step error', e); this._errLogged = true; }
      }
      this._step++;
      this._nextTime += sd;
    }
  }
  setMusicOn(on) {
    this.musicOn = on;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.62 : 0, this.ctx.currentTime, 0.05);
  }
  setSfxOn(on) {
    this.sfxOn = on;
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.03);
  }
  get musicPlaying() { return !!this.trackName && this.musicOn; }

  // ---------------------------------------------------------------- SFX bus
  _buildSfx() {
    const c = this.ctx;
    // engine: layered firing-order harmonics through a soft clipper, plus exhaust noise and a turbo/EV layer
    const eGain = c.createGain(); eGain.gain.value = 0; eGain.connect(this.sfxBus);
    const eFilt = c.createBiquadFilter(); eFilt.type = 'lowpass'; eFilt.frequency.value = 600; eFilt.Q.value = 2.2;
    eFilt.connect(eGain);
    const shaper = c.createWaveShaper(); { const n = 1024, curve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 1.8); } shaper.curve = curve; shaper.oversample = '2x'; }
    shaper.connect(eFilt);
    const mk = (type, ratio, gain, detune = 0) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = 400 * ratio; if (detune) o.detune.value = detune;
      const g = c.createGain(); g.gain.value = gain;
      o.connect(g); g.connect(shaper); o.start();
      return { o, ratio, g, gain, type };
    };
    const oscs = [mk('sawtooth', 1, 0.5), mk('square', 0.5, 0.3), mk('sawtooth', 1.5, 0.16), mk('sawtooth', 2, 0.14, 7), mk('sawtooth', 3, 0.07, -9), mk('triangle', 0.25, 0.3)];
    // exhaust / induction noise layer
    const exh = c.createBufferSource(); exh.buffer = this.noiseBuf; exh.loop = true; exh.playbackRate.value = 0.7;
    const exhF = c.createBiquadFilter(); exhF.type = 'bandpass'; exhF.frequency.value = 170; exhF.Q.value = 0.7;
    const exhG = c.createGain(); exhG.gain.value = 0.0; exh.connect(exhF); exhF.connect(exhG); exhG.connect(eFilt); exh.start();
    // turbo spool whistle layer
    const turb = c.createOscillator(); turb.type = 'sine'; turb.frequency.value = 2400;
    const turbG = c.createGain(); turbG.gain.value = 0; turb.connect(turbG); turbG.connect(eGain); turb.start();
    // EV drive-unit whine: two high sine partials + gear mesh
    const ev1 = c.createOscillator(); ev1.type = 'sine'; ev1.frequency.value = 400;
    const ev2 = c.createOscillator(); ev2.type = 'triangle'; ev2.frequency.value = 800;
    const ev3 = c.createOscillator(); ev3.type = 'sawtooth'; ev3.frequency.value = 1500;
    const evF = c.createBiquadFilter(); evF.type = 'bandpass'; evF.frequency.value = 1400; evF.Q.value = 1.1;
    const evG = c.createGain(); evG.gain.value = 0;
    const ev1g = c.createGain(); ev1g.gain.value = 0.55; const ev2g = c.createGain(); ev2g.gain.value = 0.28; const ev3g = c.createGain(); ev3g.gain.value = 0.16;
    ev1.connect(ev1g); ev2.connect(ev2g); ev3.connect(ev3g); ev1g.connect(evF); ev2g.connect(evF); ev3g.connect(evF); evF.connect(evG); evG.connect(eGain);
    ev1.start(); ev2.start(); ev3.start();
    this.eng = { gain: eGain, filt: eFilt, oscs, exh, exhF, exhG, turb, turbG, ev: { o1: ev1, o2: ev2, o3: ev3, f: evF, g: evG }, base: 60, type: 'v8' };
    // tire screech: noise -> bandpass
    const sc = c.createBufferSource(); sc.buffer = this.noiseBuf; sc.loop = true;
    const scf = c.createBiquadFilter(); scf.type = 'bandpass'; scf.frequency.value = 1750; scf.Q.value = 4.5;
    const scg = c.createGain(); scg.gain.value = 0;
    sc.connect(scf); scf.connect(scg); scg.connect(this.sfxBus); sc.start();
    this.screech = { gain: scg, filt: scf };
    // boost wind: noise -> bandpass
    const bo = c.createBufferSource(); bo.buffer = this.noiseBuf; bo.loop = true; bo.playbackRate.value = 0.8;
    const bof = c.createBiquadFilter(); bof.type = 'bandpass'; bof.frequency.value = 1100; bof.Q.value = 0.9;
    const bog = c.createGain(); bog.gain.value = 0;
    bo.connect(bof); bof.connect(bog); bog.connect(this.sfxBus); bo.start();
    this.boostWind = { gain: bog, filt: bof };
  }

  // Engine character per powertrain. Firing frequency, harmonic mix and filter get their own values.
  setEngineType(type) {
    this.engType = type || 'v8';
    if (!this.ready || !this.eng) return;
    const e = this.eng; e.type = this.engType;
    const isEV = e.type === 'ev';
    const cfg = {
      i4t: { base: 78, range: 210, gains: [0.5, 0.22, 0.22, 0.2, 0.12, 0.2], exh: 0.05, turb: 0.5 },
      i6t: { base: 64, range: 185, gains: [0.55, 0.26, 0.16, 0.16, 0.1, 0.24], exh: 0.06, turb: 0.8 },
      v8: { base: 48, range: 150, gains: [0.6, 0.34, 0.12, 0.16, 0.08, 0.34], exh: 0.1, turb: 0.0 },
      v8t: { base: 52, range: 175, gains: [0.52, 0.3, 0.2, 0.18, 0.14, 0.26], exh: 0.09, turb: 0.6 },
      v12: { base: 42, range: 138, gains: [0.62, 0.24, 0.26, 0.22, 0.2, 0.22], exh: 0.07, turb: 0.0 },
      ev: { base: 160, range: 0, gains: [0, 0, 0, 0, 0, 0], exh: 0, turb: 0 },
    }[e.type] || { base: 50, range: 160, gains: [0.6, 0.3, 0.14, 0.16, 0.1, 0.3], exh: 0.08, turb: 0 };
    e.cfg = cfg; e.base = cfg.base;
    for (let i = 0; i < e.oscs.length; i++) e.oscs[i].g.gain.setTargetAtTime(cfg.gains[i] || 0, this.ctx.currentTime, 0.05);
    e.exhG.gain.setTargetAtTime(cfg.exh, this.ctx.currentTime, 0.05);
    e.ev.g.gain.setTargetAtTime(isEV ? 0.34 : 0, this.ctx.currentTime, 0.08);
    e.turbG.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }
  updateEngine(rpm, throttle, boosting, active) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, e = this.eng;
    const cfg = e.cfg || { base: 52, range: 160, gains: [0.6, 0.3, 0.14, 0.16, 0.1, 0.3], exh: 0.08, turb: 0 };
    const isEV = e.type === 'ev';
    if (isEV) {
      // electric drive whine: rises with rpm, a second upper partial and faint gear mesh
      const wh = 170 + Math.pow(rpm, 1.35) * 2350 + throttle * 120;
      e.ev.o1.frequency.setTargetAtTime(wh, t, 0.04);
      e.ev.o2.frequency.setTargetAtTime(wh * 2.02, t, 0.04);
      e.ev.o3.frequency.setTargetAtTime(wh * 3.35, t, 0.04);
      e.ev.f.frequency.setTargetAtTime(700 + rpm * 3200 + throttle * 500, t, 0.05);
      const tv = active ? (0.028 + throttle * 0.05 + rpm * 0.05 + (boosting ? 0.04 : 0)) * (this.sfxOn ? 1 : 0) : 0;
      e.ev.g.gain.setTargetAtTime(tv, t, 0.06);
      e.gain.gain.setTargetAtTime(0, t, 0.06);
      return;
    }
    const f = cfg.base + Math.pow(rpm, 1.12) * cfg.range + throttle * 8;
    for (const o of e.oscs) o.o.frequency.setTargetAtTime(f * o.ratio, t, 0.03);
    e.filt.frequency.setTargetAtTime(260 + rpm * 1900 + throttle * 900 + (boosting ? 900 : 0), t, 0.045);
    e.exhF.frequency.setTargetAtTime(120 + rpm * 260 + throttle * 90, t, 0.05);
    // turbo whistle follows rpm and boost
    const turbOn = cfg.turb * (boosting ? 1 : 0.25 * throttle);
    e.turbG.gain.setTargetAtTime(turbOn * 0.035 * (0.4 + rpm) * (this.sfxOn ? 1 : 0), t, 0.06);
    e.turb.frequency.setTargetAtTime(1800 + rpm * 3600 + (boosting ? 900 : 0), t, 0.06);
    const target = active ? (0.05 + throttle * 0.085 + rpm * 0.06 + (boosting ? 0.055 : 0)) * (this.sfxOn ? 1 : 0) : 0;
    e.gain.gain.setTargetAtTime(target, t, 0.05);
  }
  setScreech(level) {
    if (!this.ready) return;
    this.screech.gain.gain.setTargetAtTime(clamp(level, 0, 1) * 0.34, this.ctx.currentTime, 0.05);
  }
  setBoost(level) {
    if (!this.ready) return;
    this.boostWind.gain.gain.setTargetAtTime(clamp(level, 0, 1) * 0.38, this.ctx.currentTime, 0.06);
    this.boostWind.filt.frequency.setTargetAtTime(800 + level * 1200, this.ctx.currentTime, 0.1);
  }
  silenceCar() {
    if (!this.ready) return;
    this.eng.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    this.screech.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    this.boostWind.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }

  // ---------------------------------------------------------------- one-shot SFX
  _burst(t, dur, type, freq, q, gain, vol = 0.5) {
    const c = this.ctx, n = this._noise(t, dur, 1), f = c.createBiquadFilter(), g = c.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(this.sfxBus);
  }
  crash(intensity = 0.5) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, v = clamp(intensity, 0.15, 1);
    this._burst(t, 0.38, 'lowpass', 1100, 0.6, 0.7, v);
    this._burst(t, 0.14, 'bandpass', 3200, 1.2, 0.35, v);
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.25);
    g.gain.setValueAtTime(0.55 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 0.34);
  }
  blowoff() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._burst(t, 0.32, 'bandpass', 2600, 1.8, 0.34, 0.5);
    this._burst(t + 0.04, 0.2, 'highpass', 5000, 0.7, 0.22, 0.5);
  }
  boostStart() {
    if (!this.ready) return;
    const t = this.ctx.currentTime, c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 0.45);
    this._burst(t, 0.5, 'bandpass', 1400, 0.8, 0.4, 0.5);
  }
  beep(freq = 440, dur = 0.14, gain = 0.22) {
    if (!this.ready) return;
    const t = this.ctx.currentTime, c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + dur + 0.03);
  }
  chime() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [[880, 0], [1318, 0.07], [1760, 0.14]].forEach(([f, d]) => {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.16, t + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.35);
      o.connect(g); g.connect(this.sfxBus); o.start(t + d); o.stop(t + d + 0.4);
    });
  }
  warn() {
    if (!this.ready) return;
    const t = this.ctx.currentTime, c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = 240;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 0.2);
  }
  cash() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [1318, 1568, 2093, 2637].forEach((f, i) => {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), tt = t + i * 0.055;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.14, tt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.2);
      o.connect(g); g.connect(this.sfxBus); o.start(tt); o.stop(tt + 0.24);
    });
  }
  click() {
    if (!this.ready) return;
    const t = this.ctx.currentTime, c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(440, t + 0.05);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 0.1);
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
      o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfxBus);
      o.start(tt); o.stop(tt + 0.34); o2.start(tt); o2.stop(tt + 0.34);
    }
  }
}

export { TRACKS };
