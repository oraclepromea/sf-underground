// PHASE 6 (SOUND) - Q10: per-car engine synthesis profiles.
// Each car gets its OWN engine model, not one synth retuned: cylinder count and firing order set the
// harmonic series of the core oscillators, the idle / mid / high (and VTEC-style cam) waves crossfade
// with rpm and load, and every car has its own exhaust band, induction/turbo, overrun and limiter.
//
// waves.lo / .mid / .hi = relative amplitudes of harmonics 1..12 of the firing-order tone. They are
// fed to a Web Audio PeriodicWave (additive synthesis), so the timbre comes from the numbers below.
// lump = depth of the uneven-firing amplitude pulse (high on a cross-plane V8 lope, ~0 on a V12).

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const ENGINE_PROFILES = {
  // ---- Honda Civic Type R (kite): high-revving turbo inline-4, 1-3-4-2, VTEC-style cam change at 5800 rpm
  kite: {
    id: 'kite', eng: 'i4t', mode: 'piston', name: 'inline-4 turbo', cyl: 4, order: '1-3-4-2', firing: 2,
    fLo: 60, fHi: 575, fPow: 1.12, lump: 0.22, lumpDiv: 0.5, rasp: 0.28,
    waves: {
      lo: [1, 0.58, 0.5, 0.3, 0.3, 0.18, 0.13, 0.1, 0.07, 0.05, 0.04, 0.03],
      mid: [1, 0.6, 0.6, 0.34, 0.42, 0.28, 0.2, 0.17, 0.12, 0.09, 0.07, 0.05],
      hi: [1, 0.5, 0.68, 0.36, 0.56, 0.42, 0.4, 0.33, 0.27, 0.2, 0.15, 0.11],
    },
    cam: { at: 0.6, lift: 0.42 },
    exh: 0.07, exhBand: 150, exhLow: 0.03, exhQ: 0.8,
    turbo: 1, spool: 0.55, whistle: 0.45, bov: 0.7, turboTone: 0.75,
    crackle: 0.35, pops: 1, popPower: 0.55, limiterHz: 17, limCut: 0.12, cut: 0.085, clunk: 0.35,
    wind: 0.42, road: 0.5,
  },
  // ---- Toyota GR Supra (kaze): smooth twin-scroll turbo inline-6, 1-5-3-6-2-4, strong turbo whistle
  kaze: {
    id: 'kaze', eng: 'i6t', mode: 'piston', name: 'inline-6 turbo', cyl: 6, order: '1-5-3-6-2-4', firing: 3,
    fLo: 42, fHi: 440, fPow: 1.1, lump: 0.1, lumpDiv: 0.5, rasp: 0.1,
    waves: {
      lo: [1, 0.46, 0.1, 0.16, 0.05, 0.06, 0.03, 0.025, 0.02, 0.012, 0.01, 0.008],
      mid: [1, 0.5, 0.15, 0.22, 0.08, 0.1, 0.05, 0.04, 0.03, 0.02, 0.015, 0.01],
      hi: [1, 0.46, 0.2, 0.27, 0.12, 0.16, 0.08, 0.07, 0.05, 0.035, 0.025, 0.02],
    },
    cam: null,
    exh: 0.06, exhBand: 125, exhLow: 0.05, exhQ: 0.7,
    turbo: 1, spool: 0.75, whistle: 1.0, bov: 1.0, turboTone: 1.0,
    crackle: 0.25, pops: 1, popPower: 0.45, limiterHz: 15, limCut: 0.14, cut: 0.09, clunk: 0.3,
    wind: 0.36, road: 0.42,
  },
  // ---- Ford Mustang GT (bayline): deep cross-plane 5.0 V8 rumble, 1-5-4-2-6-3-7-8, loud idle chop
  bayline: {
    id: 'bayline', eng: 'v8', mode: 'piston', name: 'cross-plane V8', cyl: 8, order: '1-5-4-2-6-3-7-8', firing: 4,
    fLo: 31, fHi: 190, fPow: 1.05, lump: 0.52, lumpDiv: 0.25, rasp: 0.12,
    waves: {
      lo: [1, 0.8, 0.46, 0.6, 0.28, 0.38, 0.2, 0.24, 0.12, 0.11, 0.07, 0.06],
      mid: [1, 0.82, 0.5, 0.62, 0.34, 0.44, 0.24, 0.27, 0.16, 0.14, 0.1, 0.08],
      hi: [1, 0.84, 0.5, 0.58, 0.4, 0.5, 0.32, 0.34, 0.22, 0.2, 0.14, 0.12],
    },
    cam: null,
    exh: 0.17, exhBand: 92, exhLow: 0.12, exhQ: 0.6,
    turbo: 0, spool: 0, whistle: 0, bov: 0, turboTone: 0,
    crackle: 0.5, pops: 2, popPower: 0.75, limiterHz: 14, limCut: 0.1, cut: 0.1, clunk: 0.6,
    wind: 0.32, road: 0.46,
  },
  // ---- BMW M3 Competition (aurelia): raspy twin-turbo inline-6, 1-5-3-6-2-4, hard-edged top end
  aurelia: {
    id: 'aurelia', eng: 'i6t', mode: 'piston', name: 'raspy inline-6 twin-turbo', cyl: 6, order: '1-5-3-6-2-4', firing: 3,
    fLo: 46, fHi: 480, fPow: 1.14, lump: 0.24, lumpDiv: 0.5, rasp: 0.55,
    waves: {
      lo: [1, 0.5, 0.36, 0.26, 0.2, 0.15, 0.12, 0.09, 0.07, 0.05, 0.04, 0.03],
      mid: [1, 0.55, 0.48, 0.36, 0.34, 0.25, 0.21, 0.17, 0.14, 0.11, 0.08, 0.06],
      hi: [1, 0.6, 0.64, 0.5, 0.54, 0.45, 0.38, 0.32, 0.27, 0.21, 0.17, 0.13],
    },
    cam: null, // hard top end comes from the hi wave (harmonics 3..9) fading in above 52 % rpm
    exh: 0.1, exhBand: 165, exhLow: 0.04, exhQ: 0.9,
    turbo: 1, spool: 0.8, whistle: 0.55, bov: 0.85, turboTone: 0.85,
    crackle: 0.4, pops: 1, popPower: 0.6, limiterHz: 16, limCut: 0.13, cut: 0.08, clunk: 0.4,
    wind: 0.34, road: 0.42,
  },
  // ---- Aston Martin DBS (vortex): creamy naturally aspirated 5.2 V12, 1-7-5-11-3-9-6-12-2-8-4-10
  vortex: {
    id: 'vortex', eng: 'v12', mode: 'piston', name: 'naturally aspirated V12', cyl: 12, order: '1-7-5-11-3-9-6-12-2-8-4-10', firing: 6,
    fLo: 48, fHi: 470, fPow: 1.06, lump: 0.04, lumpDiv: 0.5, rasp: 0.05,
    waves: {
      lo: [1, 0.5, 0.2, 0.12, 0.08, 0.05, 0.03, 0.02, 0.015, 0.01, 0.008, 0.006],
      mid: [1, 0.52, 0.24, 0.15, 0.1, 0.07, 0.05, 0.03, 0.02, 0.015, 0.01, 0.008],
      hi: [1, 0.56, 0.3, 0.2, 0.14, 0.1, 0.07, 0.05, 0.04, 0.03, 0.02, 0.015],
    },
    cam: null,
    exh: 0.08, exhBand: 112, exhLow: 0.05, exhQ: 0.7,
    turbo: 0, spool: 0, whistle: 0, bov: 0, turboTone: 0,
    crackle: 0.3, pops: 1, popPower: 0.5, limiterHz: 15, limCut: 0.12, cut: 0.07, clunk: 0.25,
    wind: 0.3, road: 0.4,
  },
  // ---- Lamborghini Aventador SVJ (phantom): screaming NA 6.5 V12, high redline, crackle on overrun
  phantom: {
    id: 'phantom', eng: 'v12', mode: 'piston', name: 'screaming V12', cyl: 12, order: '1-12-5-8-3-10-6-7-2-11-4-9', firing: 6,
    fLo: 56, fHi: 640, fPow: 1.16, lump: 0.06, lumpDiv: 0.5, rasp: 0.1,
    waves: {
      lo: [1, 0.55, 0.34, 0.22, 0.16, 0.1, 0.08, 0.06, 0.04, 0.03, 0.02, 0.015],
      mid: [1, 0.58, 0.42, 0.3, 0.26, 0.18, 0.14, 0.1, 0.08, 0.06, 0.04, 0.03],
      hi: [1, 0.62, 0.52, 0.42, 0.36, 0.3, 0.24, 0.2, 0.16, 0.12, 0.1, 0.08],
    },
    cam: null,
    exh: 0.1, exhBand: 128, exhLow: 0.05, exhQ: 0.8,
    turbo: 0, spool: 0, whistle: 0, bov: 0, turboTone: 0,
    crackle: 0.9, pops: 2, popPower: 0.8, limiterHz: 22, limCut: 0.1, cut: 0.065, clunk: 0.35,
    wind: 0.3, road: 0.4,
  },
  // ---- Ferrari F8 Tributo (ferrari): flat-plane V8 snarl with twin-turbo whoosh, 1-8-3-6-4-5-2-7
  ferrari: {
    id: 'ferrari', eng: 'v8t', mode: 'piston', name: 'flat-plane V8 twin-turbo', cyl: 8, order: '1-8-3-6-4-5-2-7', firing: 4,
    fLo: 58, fHi: 540, fPow: 1.15, lump: 0.14, lumpDiv: 0.5, rasp: 0.3,
    waves: {
      lo: [1, 0.4, 0.5, 0.28, 0.36, 0.22, 0.24, 0.16, 0.16, 0.1, 0.09, 0.06],
      mid: [1, 0.45, 0.6, 0.34, 0.46, 0.3, 0.34, 0.24, 0.22, 0.16, 0.13, 0.1],
      hi: [1, 0.5, 0.72, 0.42, 0.6, 0.4, 0.5, 0.36, 0.34, 0.26, 0.2, 0.16],
    },
    cam: null,
    exh: 0.12, exhBand: 155, exhLow: 0.04, exhQ: 0.95,
    turbo: 1, spool: 0.85, whistle: 0.75, bov: 0.95, turboTone: 0.9,
    crackle: 0.6, pops: 2, popPower: 0.7, limiterHz: 19, limCut: 0.11, cut: 0.07, clunk: 0.4,
    wind: 0.32, road: 0.42,
  },
  // ---- Rivian R1T (rivian): quad-motor EV. Whine rises with speed, inverter hum, tyre + wind are main.
  rivian: {
    id: 'rivian', eng: 'ev', mode: 'ev', name: 'quad-motor EV', cyl: 0, order: 'quad motor', firing: 0,
    whLo: 185, whHi: 2350, whPow: 1.3, hum: 0.5, gearWhine: 0.25, evGain: 0.8,
    fLo: 0, fHi: 0, fPow: 1, lump: 0, lumpDiv: 0.5, rasp: 0,
    waves: { lo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], mid: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hi: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    cam: null, exh: 0, exhBand: 100, exhLow: 0, exhQ: 0.7,
    turbo: 0, spool: 0, whistle: 0, bov: 0, turboTone: 0,
    crackle: 0, pops: 0, popPower: 0, limiterHz: 0, limCut: 1, cut: 0, clunk: 0,
    wind: 0.55, road: 0.8,
  },
  // ---- Tesla Model S Plaid (tesla): tri-motor EV. Higher, thinner whine; less road, more wind.
  tesla: {
    id: 'tesla', eng: 'ev', mode: 'ev', name: 'tri-motor EV', cyl: 0, order: 'tri motor', firing: 0,
    whLo: 240, whHi: 2950, whPow: 1.42, hum: 0.75, gearWhine: 0.5, evGain: 0.86,
    fLo: 0, fHi: 0, fPow: 1, lump: 0, lumpDiv: 0.5, rasp: 0,
    waves: { lo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], mid: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hi: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    cam: null, exh: 0, exhBand: 100, exhLow: 0, exhQ: 0.7,
    turbo: 0, spool: 0, whistle: 0, bov: 0, turboTone: 0,
    crackle: 0, pops: 0, popPower: 0, limiterHz: 0, limCut: 1, cut: 0, clunk: 0,
    wind: 0.62, road: 0.6,
  },
};

// Fallback by powertrain (used by setEngineType / a car id without its own profile).
const BY_ENG = { i4t: 'kite', i6t: 'kaze', v8: 'bayline', v8t: 'ferrari', v12: 'vortex', rotary: 'ferrari', ev: 'tesla' };

export function profileFor(carDef) {
  const id = carDef && carDef.id;
  if (id && ENGINE_PROFILES[id]) return ENGINE_PROFILES[id];
  const eng = (carDef && carDef.eng) || 'v8';
  return ENGINE_PROFILES[BY_ENG[eng] || 'bayline'];
}

// Harmonic amplitude table -> PeriodicWave (additive synthesis of the firing-order tone).
export function harmonicWave(ctx, amps) {
  const n = amps.length + 1;
  const real = new Float32Array(n), imag = new Float32Array(n);
  for (let i = 0; i < amps.length; i++) imag[i + 1] = amps[i];
  return ctx.createPeriodicWave(real, imag);
}

// Short, testable description of a profile (what makes this car's sound its own).
export function profileSignature(p) {
  return {
    id: p.id, eng: p.eng, mode: p.mode, cyl: p.cyl, order: p.order, firing: p.firing,
    fLo: p.fLo, fHi: p.fHi, lump: p.lump, rasp: p.rasp, cam: p.cam ? p.cam.at : 0,
    exhBand: p.exhBand, turbo: p.turbo, whistle: p.whistle, crackle: p.crackle, limiterHz: p.limiterHz,
    waves: p.mode === 'ev' ? [p.whLo, p.whHi, p.hum, p.gearWhine] : [...p.waves.lo, ...p.waves.mid, ...p.waves.hi],
  };
}

export { smooth as smooth01 };
