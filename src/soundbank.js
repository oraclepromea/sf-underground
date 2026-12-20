// PHASE 6 (SOUND) - catalog of recorded audio assets (the "audio pack") and a safe loader.
// The paths match public/sounds/manifest.json from the assets/sounds branch. The game is opened from
// index.html at the repo root, so every URL is AUDIO_ROOT + the manifest path.
//
// The pack has large OGG binaries that are not on GitHub yet. When they are absent, the game must run
// with NO console errors, so missing files are never requested: scripts/build.mjs bakes the flag
// __SFU_AUDIO_PACK__ (true only when the pack binaries exist at build time). The owner can also force a
// probe from the page with index.html?audio=1, or from the SOUND panel ("SCAN FOR AUDIO PACK").
// Every probe that fails simply keeps the synth fallback for that sound.

export const AUDIO_ROOT = 'public/';

export const ENGINE_FILES = {
  inline4_civic: 'sounds/engine/inline4_civic_type_r.ogg',
  inline4_evo: 'sounds/engine/inline4_lancer_evo_x.ogg',
  turbo_loop: 'sounds/engine/inline4_turbo_loop.ogg',
  v6_gtr: 'sounds/engine/v6_nissan_gt_r_r35.ogg',
  v6_giulia: 'sounds/engine/v6_alfa_romeo_giulia.ogg',
  v8_mustang: 'sounds/engine/v8_mustang_boss_302.ogg',
  v8_charger: 'sounds/engine/v8_dodge_charger_1970.ogg',
  v8_chevelle: 'sounds/engine/v8_chevelle_ss_454.ogg',
  ev_motor: 'sounds/engine/ev_motor_whine_loop.ogg',
};

export const FX_FILES = {
  screech: 'sounds/fx/tyre_screech_loop.ogg',
  crash: 'sounds/fx/crash_impact.ogg',
  nitro: 'sounds/fx/nitro_boost.ogg',
  nitroLoop: 'sounds/fx/nitro_boost_loop.ogg',
  gearShift: 'sounds/fx/gear_shift.ogg',
};

// Built-in radio tracks (instrumental, CC0 / CC-BY, credits in public/music/CREDITS.md).
export const MUSIC_FILES = [
  { id: 'hyper_ultra_racing', file: 'music/hyper_ultra_racing.ogg', title: 'HYPER ULTRA-RACING', genre: 'DRUM & BASS', credit: 'cynicmusic · CC0 1.0' },
  { id: 'midnight_drive', file: 'music/midnight_drive.ogg', title: 'MIDNIGHT DRIVE', genre: 'SYNTHWAVE', credit: 'congusbongus · CC0 1.0' },
  { id: 'industria_new_factory', file: 'music/industria_new_factory.ogg', title: 'INDUSTRIA & NEW FACTORY', genre: 'DARK ELECTRO', credit: 'glitchart / zhelanov / tricksntraps · CC BY 3.0' },
  { id: 'funky_hip_hop_lofi_jam', file: 'music/funky_hip_hop_lofi_jam.ogg', title: 'FUNKY HIP HOP LOFI JAM', genre: 'HIP HOP', credit: 'omfgdude · CC0 1.0' },
  { id: 'lost_in_the_snow_wave', file: 'music/lost_in_the_snow_wave.ogg', title: 'LOST IN THE SNOW WAVE', genre: 'SYNTHWAVE', credit: 'hatmix · CC0 1.0' },
];

// Mood (route music id == synth track id) -> recorded built-in track used when the pack is installed.
export const MOOD_TRACK = {
  fogline: 'lost_in_the_snow_wave',
  chase: 'midnight_drive',
  rush: 'hyper_ultra_racing',
  hype: 'funky_hip_hop_lofi_jam',
  finale: 'industria_new_factory',
};

export const AUDIO_EXT = /\.(ogg|oga|mp3|m4a|aac|wav|flac|opus|weba)$/i;

export const urlFor = (rel) => AUDIO_ROOT + rel;

// True when the build had the recorded pack on disk, or the page asked for a runtime scan.
export function packExpected() {
  let on = false;
  try { on = typeof __SFU_AUDIO_PACK__ !== 'undefined' && !!__SFU_AUDIO_PACK__; } catch (e) { on = false; }
  try {
    if (typeof location !== 'undefined' && /[?&](audio|sounds|pack)(=1)?(&|$)/.test(location.search || '')) on = true;
    if (typeof location !== 'undefined' && /[?&]synth(=1)?(&|$)/.test(location.search || '')) on = false;
    if (localStorage.getItem('sfu-audio-pack') === '1') on = true;
    if (localStorage.getItem('sfu-audio-pack') === '0') on = false;
  } catch (e) { /* storage blocked: keep build flag */ }
  return on;
}

// Probe one URL with a detached <audio>. Resolves true only when the browser decoded metadata.
export function probeAudio(url, timeoutMs = 3000) {
  return new Promise((resolve) => {
    let a, done = false, timer = 0;
    const finish = (ok) => {
      if (done) return; done = true; clearTimeout(timer);
      try { a.removeAttribute('src'); a.load(); } catch (e) { /* ignore */ }
      resolve(ok);
    };
    try { a = new Audio(); } catch (e) { resolve(false); return; }
    a.preload = 'metadata'; a.muted = true;
    a.addEventListener('loadedmetadata', () => finish(true), { once: true });
    a.addEventListener('canplaythrough', () => finish(true), { once: true });
    a.addEventListener('error', () => finish(false), { once: true });
    timer = setTimeout(() => finish(false), timeoutMs);
    try { a.src = url; a.load(); } catch (e) { finish(false); }
  });
}

// The SoundBank holds which recorded files exist. Nothing is requested until scan() runs.
export class SoundBank {
  constructor() {
    this.scanned = false;
    this.scanning = false;
    this.engines = {};   // key -> { url, ok }
    this.fx = {};        // key -> { url, ok }
    this.music = [];     // { ...MUSIC_FILES entry, url, ok }
    this.onReady = null;
    for (const k in ENGINE_FILES) this.engines[k] = { url: urlFor(ENGINE_FILES[k]), ok: false };
    for (const k in FX_FILES) this.fx[k] = { url: urlFor(FX_FILES[k]), ok: false };
    for (const m of MUSIC_FILES) this.music.push({ ...m, url: urlFor(m.file), ok: false });
  }
  hasEngine(key) { return !!(this.engines[key] && this.engines[key].ok); }
  hasFx(key) { return !!(this.fx[key] && this.fx[key].ok); }
  engineUrl(key) { return this.engines[key] ? this.engines[key].url : null; }
  fxUrl(key) { return this.fx[key] ? this.fx[key].url : null; }
  musicUrl(id) { const m = this.music.find((x) => x.id === id); return m ? m.url : null; }
  musicOk(id) { const m = this.music.find((x) => x.id === id); return !!(m && m.ok); }
  markPack(on) { try { localStorage.setItem('sfu-audio-pack', on ? '1' : '0'); } catch (e) { /* ignore */ } }
  // Probe every pack file (in parallel). Only called when the pack is expected to exist.
  async scan(force) {
    if (this.scanning) return false;
    if (this.scanned && !force) return true;
    this.scanning = true;
    const jobs = [];
    for (const k in this.engines) jobs.push(probeAudio(this.engines[k].url).then((ok) => { this.engines[k].ok = ok; }));
    for (const k in this.fx) jobs.push(probeAudio(this.fx[k].url).then((ok) => { this.fx[k].ok = ok; }));
    for (const m of this.music) jobs.push(probeAudio(m.url, 4000).then((ok) => { m.ok = ok; }));
    await Promise.all(jobs);
    this.scanning = false; this.scanned = true;
    if (this.onReady) { try { this.onReady(); } catch (e) { /* ignore */ } }
    return true;
  }
  summary() {
    const list = [];
    for (const k in this.engines) if (this.engines[k].ok) list.push('engine:' + k);
    for (const k in this.fx) if (this.fx[k].ok) list.push('fx:' + k);
    for (const m of this.music) if (m.ok) list.push('music:' + m.id);
    return list;
  }
}
