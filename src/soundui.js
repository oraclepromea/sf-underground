// PHASE 6 (SOUND) - sound settings panel (master / music / engine / effects sliders, mute),
// radio controls (track name, next / previous, playlist, auto mode) and the local music/ folder loader.
// Sliders are saved to localStorage by AudioEngine (key sfu-sound-v1) on every change.
const $ = (id) => document.getElementById(id);

export function initSoundUI({ audio, save, writeSave, updateToggleLabels, ensureAudio }) {
  if (!$('sound-panel')) return;
  const panel = $('sound-panel');
  const sliders = [['master', 'vol-master', 'val-master'], ['music', 'vol-music', 'val-music'], ['engine', 'vol-engine', 'val-engine'], ['effects', 'vol-effects', 'val-effects']];
  const fmtPct = (v) => Math.round(v * 100) + '%';

  function syncVol() {
    for (const [k, sid, vid] of sliders) {
      const s = $(sid), v = $(vid);
      if (s) s.value = String(Math.round(audio.vol[k] * 100));
      if (v) v.textContent = fmtPct(audio.vol[k]);
    }
    const mb = $('btn-mute');
    if (mb) { mb.textContent = audio.muted ? 'MUTED' : 'MUTE'; mb.classList.toggle('on', audio.muted); }
  }
  for (const [k, sid] of sliders) {
    const s = $(sid); if (!s) continue;
    s.addEventListener('input', () => {
      audio.setVolume(k, Number(s.value) / 100);
      syncVol();
    });
  }
  const muteBtn = $('btn-mute');
  if (muteBtn) muteBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.toggleMute(); syncVol(); });

  function syncTrack() {
    const title = audio.trackTitle || 'FOGLINE';
    const muted = !save.music;
    const nameEl = $('music-name'); if (nameEl) nameEl.textContent = muted ? 'MUTED' : title;
    const nowEl = $('radio-now'); if (nowEl) nowEl.textContent = muted ? 'MUSIC OFF' : title;
    const genreEl = $('radio-genre');
    if (genreEl) {
      const it = audio.radio && audio.radio.current;
      genreEl.textContent = muted ? 'PRESS M OR ♪ TO UNMUTE' : (it ? (it.genre || 'RADIO') + (it.credit ? ' · ' + it.credit : '') : 'RADIO');
    }
    const hudTitle = $('radio-hud-title'); if (hudTitle) hudTitle.textContent = title;
    const hud = $('radio-hud'); if (hud) hud.classList.toggle('off', muted);
    const autoBtn = $('radio-auto');
    if (autoBtn) { const man = !!(audio.radio && audio.radio.manual); autoBtn.textContent = man ? 'RADIO: PICKED' : 'RADIO: AUTO'; autoBtn.classList.toggle('on', !man); }
    renderList();
  }
  function renderList() {
    const list = $('radio-list'); if (!list) return;
    const items = audio.playlist || [];
    const cur = audio.radio ? audio.radio.index : -1;
    let html = '';
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const badge = it.type === 'sample' ? 'REC' : it.type === 'local' ? 'LOCAL' : 'SYNTH';
      html += `<button class="radio-row${i === cur ? ' on' : ''}" data-track="${i}" type="button"><span class="badge ${it.type}">${badge}</span><span class="rt">${escapeHtml(it.title)}</span><span class="rg">${escapeHtml(it.genre || '')}</span></button>`;
    }
    list.innerHTML = html || '<div class="radio-empty">NO TRACKS YET</div>';
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function setStatus(msg) { const el = $('sound-status'); if (el) el.textContent = msg; }
  function refreshStatus() {
    const n = audio.bank.summary().length;
    if (n > 0) setStatus('AUDIO PACK ACTIVE: ' + audio.bank.summary().length + ' RECORDED FILES LOADED');
    else setStatus('AUDIO PACK NOT FOUND - SYNTH VOICES ACTIVE');
  }

  const soundBtn = $('btn-sound');
  if (soundBtn) soundBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.toggle('hidden');
    if (!panel.classList.contains('hidden')) { syncVol(); syncTrack(); refreshStatus(); }
  });
  const closeBtn = $('sound-close');
  if (closeBtn) closeBtn.addEventListener('click', (e) => { e.stopPropagation(); panel.classList.add('hidden'); });
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.classList.contains('hidden')) panel.classList.add('hidden'); });

  const bind = (id, fn) => { const b = $(id); if (b) b.addEventListener('click', (e) => { e.stopPropagation(); if (ensureAudio) ensureAudio(); fn(e); }); };
  bind('radio-prev', () => { audio.prevTrack(); });
  bind('radio-next', () => { audio.nextTrack(); });
  bind('radio-hud-prev', () => { audio.prevTrack(); });
  bind('radio-hud-next', () => { audio.nextTrack(); });
  bind('btn-music', () => { /* main.js toggles save.music; label refreshed below */ setTimeout(() => { if (typeof updateToggleLabels === 'function') updateToggleLabels(); syncTrack(); }, 0); });
  bind('radio-auto', () => { audio.autoRadio(); });
  const listEl = $('radio-list');
  if (listEl) listEl.addEventListener('click', (e) => {
    const row = e.target.closest('[data-track]'); if (!row) return;
    e.stopPropagation(); if (ensureAudio) ensureAudio();
    audio.playTrack(Number(row.dataset.track));
  });
  bind('btn-scan', async () => {
    if (!audio.ready) { if (ensureAudio) ensureAudio(); }
    setStatus('SCANNING FOR AUDIO PACK…');
    try {
      await audio.scanPack();
      refreshStatus();
    } catch (err) { setStatus('SCAN FAILED - SYNTH VOICES ACTIVE'); }
  });

  // ---- local music files (the gitignored music/ folder). file:// cannot list a folder, so the owner
  // picks the files once per session with the folder / file picker, or drops them on the panel.
  const addFiles = (files) => {
    const added = audio.radio ? audio.radio.addLocalFiles(files) : [];
    const info = $('music-local-info');
    if (info) info.textContent = added.length ? added.length + ' LOCAL TRACK' + (added.length > 1 ? 'S' : '') + ' ADDED' : 'NO AUDIO FILES FOUND (MP3, OGG, WAV, M4A, FLAC)';
    if (added.length) {
      if (ensureAudio) ensureAudio();
      const idx = audio.playlist.findIndex((x) => x.key === added[0].key);
      if (idx >= 0) audio.playTrack(idx);
      if (typeof writeSave === 'function' && !save.music) { save.music = true; writeSave(); audio.setMusicOn(true); if (typeof updateToggleLabels === 'function') updateToggleLabels(); }
    }
    return added;
  };
  const pick = $('music-pick'), dir = $('music-dir');
  bind('music-pick-btn', () => { if (pick) pick.click(); });
  bind('music-dir-btn', () => { if (dir) dir.click(); });
  if (pick) pick.addEventListener('change', () => { addFiles(pick.files); pick.value = ''; });
  if (dir) dir.addEventListener('change', () => { addFiles(dir.files); dir.value = ''; });
  if (panel) {
    panel.addEventListener('dragover', (e) => { e.preventDefault(); panel.classList.add('drop'); });
    panel.addEventListener('dragleave', () => panel.classList.remove('drop'));
    panel.addEventListener('drop', (e) => { e.preventDefault(); panel.classList.remove('drop'); if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
  }

  // radio -> UI
  audio.onTrack = () => syncTrack();
  audio.onLocalMusic = () => syncTrack();
  window.addEventListener('pointerdown', () => { setTimeout(() => { syncVol(); syncTrack(); refreshStatus(); }, 30); }, { once: true });
  syncVol(); syncTrack();

  return { syncVol, syncTrack, refreshStatus };
}
