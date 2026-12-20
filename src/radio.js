// PHASE 6 (SOUND) - the radio: recorded built-in tracks (public/music/*.ogg), the original synth
// soundtrack (synthmusic.js) and the owner's local files (from the music/ folder). One playlist,
// next / previous, clean fades between tracks, and a name for the on-screen label.
//
// Recorded and local tracks play through plain <audio> elements with element.volume fades. They are
// NOT routed through Web Audio: on file:// Chromium gives a MediaElementSource zero output (CORS), and
// file:// is how the game is played. The synth band is Web Audio and fades on its own gain node.
import { TRACKS, SynthBand } from './synthmusic.js';
import { MOOD_TRACK, MUSIC_FILES, AUDIO_EXT } from './soundbank.js';

const MOOD_ORDER = ['fogline', 'chase', 'rush', 'hype', 'finale'];
const SYNTH_TITLES = {
  fogline: 'FOGLINE', chase: 'CABLE CAR CHASE', rush: 'MARKET STREET RUSH', hype: 'HILLS HAVE EYES', finale: 'BAY BRIDGE FINALE',
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Radio {
  constructor(ae) {
    this.ae = ae;
    this.ctx = ae.ctx;
    this.items = [];
    this.index = 0;
    this.current = null;     // active item
    this.playing = false;
    this.manual = false;     // true after next / previous / picking a track: screen changes keep the pick
    this.mood = 'fogline';
    this.locals = [];        // { type:'local', id, title, genre, url, credit }
    this._localSeq = 0;
    this._gen = 0;
    this._el = null;         // current <audio> element (recorded / local tracks)
    this._elGain = 0;        // JS fade value 0..1 for the element
    this._elTarget = 0;
    this._elEnding = false;
    this._tick = null;
    this._fadeTimer = null;
    this._onTime = null;
    // synth band renders into fadeGain -> musicBus (Web Audio)
    this.fadeGain = this.ctx.createGain(); this.fadeGain.gain.value = 0; this.fadeGain.connect(ae.musicBus);
    this.band = new SynthBand(this.ctx, ae.noiseBuf, this.fadeGain);
    this.rebuild();
  }

  // Playlist: local files, recorded built-ins (when the pack exists), original synth tracks.
  rebuild() {
    const keepKey = this.current ? this.current.key : null;
    const items = [];
    for (const m of this.locals) items.push({ ...m, key: m.key || m.id });
    for (const m of MUSIC_FILES) {
      if (this.ae.bank.musicOk(m.id)) items.push({ type: 'sample', key: 'rec:' + m.id, id: m.id, title: m.title, genre: m.genre, credit: m.credit, url: this.ae.bank.musicUrl(m.id) });
    }
    for (const id of MOOD_ORDER) {
      if (TRACKS[id]) items.push({ type: 'synth', key: 'syn:' + id, id, title: SYNTH_TITLES[id] + ' (SYNTH)', genre: 'ORIGINAL SYNTH', credit: 'SF Underground original' });
    }
    this.items = items;
    if (keepKey) {
      const i = items.findIndex((x) => x.key === keepKey);
      this.index = i >= 0 ? i : Math.min(this.index, Math.max(0, items.length - 1));
    }
  }

  // Called when the audio pack probe finishes: swap a synth placeholder for the recorded track.
  onPackReady() {
    this.rebuild();
    if (this.manual) return;
    const i = this.itemForMood(this.mood);
    const it = this.items[i];
    if (!it || it.type !== 'sample') return;
    if (this.current && this.current.key === it.key && this._el) return;
    this._start(i);
  }

  itemForMood(mood) {
    const rec = MOOD_TRACK[mood];
    if (rec) {
      const i = this.items.findIndex((x) => x.type === 'sample' && x.id === rec);
      if (i >= 0) return i;
    }
    const j = this.items.findIndex((x) => x.type === 'synth' && x.id === mood);
    return j >= 0 ? j : 0;
  }

  title() { return this.current ? this.current.title : ''; }
  id() { return this.current ? this.current.id : null; }
  kind() { return this.current ? this.current.type : null; }
  _mix() { return this.ae.musicMix(); }

  // Called from AudioEngine.play(name): name is a route mood ('rush', 'chase' ...) or a track id.
  play(name) {
    if (!name) return;
    const isMood = !!TRACKS[name] || MOOD_ORDER.includes(name);
    if (isMood) {
      this.mood = name;
      if (this.manual && this.current) return;
      const i = this.itemForMood(name);
      if (this.current && this.items[i] && this.current.key === this.items[i].key) {
        if (!this.playing) this._start(i);
        else if (this.current.type !== 'synth') { // same recorded track: just resume if it was paused
          const el = this._el;
          if (el && el.paused) { this._elTarget = 1; const p = el.play(); if (p && p.catch) p.catch(() => {}); }
        }
        return;
      }
      this._start(i);
      return;
    }
    const i = this.items.findIndex((x) => x.id === name);
    if (i >= 0) { this.manual = false; this._start(i); }
  }

  next(auto) { if (!this.items.length) return; if (!auto) this.manual = true; this._start(this.index + 1); }
  prev() { if (!this.items.length) return; this.manual = true; this._start(this.index - 1); }
  playIndex(i) { if (!this.items.length) return; this.manual = true; this._start(i); }
  autoMode() { this.manual = false; this._start(this.itemForMood(this.mood)); }

  _start(i) {
    const n = this.items.length;
    if (!n) return;
    i = ((i % n) + n) % n;
    const item = this.items[i];
    this._gen++;
    const gen = this._gen;
    this.index = i;
    const hadEl = !!this._el;
    // fade the current source out quickly, then launch the new one
    const wasSynth = this.band.trackName != null;
    if (wasSynth) {
      const t = this.ctx.currentTime, g = this.fadeGain.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t);
      g.exponentialRampToValueAtTime(0.0001, t + 0.15);
    }
    if (hadEl) this._elTarget = 0;
    clearTimeout(this._fadeTimer);
    this._fadeTimer = setTimeout(() => { if (gen !== this._gen) return; this._launch(item, gen); }, hadEl || wasSynth ? 165 : 0);
  }

  _launch(item, gen) {
    this._stopSources();
    this.current = item;
    this.playing = true;
    this._elEnding = false;
    const t = this.ctx.currentTime;
    const g = this.fadeGain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t);
    if (item.type === 'synth') {
      this.band.start(item.id);
      g.linearRampToValueAtTime(1, t + 0.35);
    } else {
      let el = null;
      try { el = new Audio(); el.src = item.url; el.preload = 'auto'; el.loop = false; } catch (e) { el = null; }
      if (!el) { this.playing = false; return; }
      this._el = el; this._elGain = 0; this._elTarget = 1;
      el.volume = 0;
      el.addEventListener('ended', () => { if (gen === this._gen) this._ended(); });
      el.addEventListener('error', () => { if (gen === this._gen && item.type === 'sample') this._recordedFailed(item); });
      this._onTime = () => {
        if (gen !== this._gen || this._elEnding) return;
        const d = el.duration;
        if (d && isFinite(d) && d > 4 && d - el.currentTime < 0.6) { this._elEnding = true; this._elTarget = 0; }
      };
      el.addEventListener('timeupdate', this._onTime);
      this._startTick();
      const p = el.play();
      if (p && p.catch) p.catch(() => { /* blocked until a gesture, or failed */ });
    }
    if (this.ae.onTrack) { try { this.ae.onTrack(this); } catch (e) { /* ignore */ } }
  }

  // JS volume fade for <audio> elements (30 ms tick while a recorded/local track is active).
  _startTick() {
    if (this._tick) return;
    this._tick = setInterval(() => {
      const el = this._el;
      if (!el) { clearInterval(this._tick); this._tick = null; return; }
      const diff = this._elTarget - this._elGain;
      if (Math.abs(diff) > 0.002) this._elGain += diff * 0.22; else this._elGain = this._elTarget;
      const v = this._elEnding ? this._elGain : clamp(this._elGain, 0, 1);
      try { el.volume = clamp(v * this._mix(), 0, 1); } catch (e) { /* ignore */ }
    }, 30);
  }
  applyMix() {
    const el = this._el;
    if (el) { try { el.volume = clamp(this._elGain * this._mix(), 0, 1); } catch (e) { /* ignore */ } }
  }

  // A built-in recording failed to decode at play time: rebuild without it and use the synth track.
  _recordedFailed(item) {
    const m = this.ae.bank.music.find((x) => x.id === item.id); if (m) m.ok = false;
    const mood = MOOD_ORDER.find((k) => MOOD_TRACK[k] === item.id) || this.mood;
    this.rebuild();
    this._start(this.itemForMood(mood));
  }

  _ended() {
    if (!this.current) return;
    if (this.current.type === 'synth') return;
    this.next(true);
  }

  _stopSources() {
    this.band.stop();
    if (this._el) {
      const el = this._el;
      try { if (this._onTime) el.removeEventListener('timeupdate', this._onTime); } catch (e) { /* ignore */ }
      try { el.pause(); } catch (e) { /* ignore */ }
      try { el.removeAttribute('src'); el.load(); } catch (e) { /* ignore */ }
      this._el = null;
    }
    this._elGain = 0; this._elTarget = 0; this._elEnding = false;
  }

  stop() {
    this._gen++;
    this.playing = false;
    const t = this.ctx.currentTime, g = this.fadeGain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.exponentialRampToValueAtTime(0.0001, t + 0.12);
    this._elTarget = 0;
    clearTimeout(this._fadeTimer);
    this._fadeTimer = setTimeout(() => { if (!this.playing) this._stopSources(); }, 200);
  }

  // Owner's own files: File objects from the music/ folder picker or drag and drop.
  addLocalFiles(fileList) {
    const added = [];
    for (const f of fileList || []) {
      const name = f && f.name ? f.name : '';
      if (!AUDIO_EXT.test(name) && !(f && /^audio\//.test(f.type || ''))) continue;
      let url = '';
      try { url = URL.createObjectURL(f); } catch (e) { continue; }
      const title = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').toUpperCase().slice(0, 48);
      const id = 'local_' + (++this._localSeq);
      const item = { type: 'local', key: id, id, title, genre: 'LOCAL MUSIC', credit: name, url };
      this.locals.push(item); added.push(item);
    }
    if (added.length) { this.rebuild(); if (this.ae.onLocalMusic) { try { this.ae.onLocalMusic(added); } catch (e) { /* ignore */ } } }
    return added;
  }
}

export { MUSIC_FILES };
