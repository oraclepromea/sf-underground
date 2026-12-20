/* SF Underground - Phase 7 STORY MODE (classic script, file:// safe, no build step).
   A GTA-style story that moves district by district across the real SF map.
   - Injects a STORY button on the menu and its own overlay into #app.
   - Reads live state from window.__sfu (save.earned, screen, startById, grant) and never edits game files.
   - Story progress (scenes seen, rewards paid) saves in its own localStorage key; race wins come from the game save.
   - Free roam and the existing race list are never blocked: this overlay only starts its own races. */
(function () {
  'use strict';

  var D = window.SFStoryData;
  var P = window.SFStoryPortraits;
  if (!D || !P) return;

  var CHAPTERS = D.CHAPTERS, CAST = D.CAST, CAST_BY_ID = D.CAST_BY_ID;
  var STATE_KEY = D.STATE_KEY || 'sf-underground-story-v1';
  var SAVE_KEY = 'sf-underground-save-v1';

  /* ------------------------------------------------------------------ helpers */
  function $(id) { return document.getElementById(id); }
  function sfuGame() { return (window.__sfu && window.__sfu.save) ? window.__sfu : null; }
  function fmtMoney(n) { return '$' + Math.round(n || 0).toLocaleString('en-US'); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function inList(list, id) { for (var i = 0; list && i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  function raceDef(kind, id) {
    var sfu = sfuGame(); if (!sfu) return null;
    if (kind === 'sprint') return inList(sfu.SPRINTS, id);
    if (kind === 'rival') return inList(sfu.RIVALS, id);
    if (kind === 'checkpoint') return inList(sfu.CHECKPOINTS, id) || (sfu.CHECKPOINTS && sfu.CHECKPOINTS[0]);
    return null;
  }
  function routeLen(def) {
    try { var sfu = sfuGame(); var r = sfu && def && sfu.ROUTES ? sfu.ROUTES[def.route] : null; return r ? Math.round(r.len) : 0; } catch (e) { return 0; }
  }
  function raceTitle(race) {
    var def = raceDef(race.kind, race.id);
    if (!def) return race.id;
    if (race.kind === 'rival') return def.name + ' · ' + def.crew;
    return def.name;
  }
  function raceBossName(ch, race) {
    if (race.bossName) return race.bossName;
    if (race.kind === 'rival') { var rv = raceDef('rival', race.id); return rv ? rv.name : 'The boss'; }
    var c = CAST_BY_ID[ch.boss];
    return c ? c.name : 'The boss';
  }

  /* ------------------------------------------------------------------ story state (own localStorage key) */
  function freshState() { return { v: 1, seen: {}, outro: {}, bonus: {} }; }
  function loadState() {
    var d = freshState();
    try {
      var raw = localStorage.getItem(STATE_KEY);
      if (!raw) return d;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return d;
      if (s.seen && typeof s.seen === 'object') d.seen = s.seen;
      if (s.outro && typeof s.outro === 'object') d.outro = s.outro;
      if (s.bonus && typeof s.bonus === 'object') d.bonus = s.bonus;
    } catch (e) { /* corrupt or blocked storage: start the story fresh */ }
    return d;
  }
  function saveState() { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  var state = loadState();
  var isOpen = false, tab = 'chapters', selectedIdx = 0, scene = null;
  var pending = null, lastScreen = '';
  var ui = {};

  /* ------------------------------------------------------------------ progress (derived from the game save) */
  function earned(id) { var sfu = sfuGame(); return !!(sfu && sfu.save.earned && sfu.save.earned[id]); }
  function raceWon(ch, i) { return earned(ch.races[i].id); }
  function raceOpen(ch, i) { return i === 0 || earned(ch.races[i - 1].id); }
  function allEarned(ch) { for (var i = 0; i < ch.races.length; i++) if (!earned(ch.races[i].id)) return false; return true; }
  function unlockedCount() {
    var n = 0;
    for (var i = 0; i < CHAPTERS.length; i++) { if (allEarned(CHAPTERS[i])) n++; else break; }
    return Math.min(CHAPTERS.length, n + 1);
  }
  function clearedCount() { var n = 0; for (var i = 0; i < CHAPTERS.length; i++) if (allEarned(CHAPTERS[i])) n++; return n; }
  function chapterLocked(idx) { return idx >= unlockedCount(); }
  function activeIndex() {
    var u = unlockedCount();
    for (var i = 0; i < CHAPTERS.length; i++) if (!allEarned(CHAPTERS[i])) return Math.min(i, Math.max(0, u - 1));
    return CHAPTERS.length - 1;
  }
  function wonCount() { var n = 0, t = 0; for (var i = 0; i < CHAPTERS.length; i++) for (var j = 0; j < CHAPTERS[i].races.length; j++) { t++; if (earned(CHAPTERS[i].races[j].id)) n++; } return { won: n, total: t }; }

  /* ------------------------------------------------------------------ DOM: inject menu button + overlay */
  function buildDom() {
    if ($('story')) return;
    var app = $('app'); if (!app) return;

    var btn = document.createElement('button');
    btn.id = 'btn-story'; btn.className = 'btn btn-story'; btn.type = 'button';
    btn.innerHTML = 'STORY <i id="st-menu-badge">1/' + CHAPTERS.length + '</i>';
    btn.addEventListener('click', function () { var sfu = sfuGame(); if (sfu && sfu.audio && sfu.audio.click) sfu.audio.click(); open(); });
    var nav = document.querySelector('#menu .menu-nav');
    if (nav) nav.insertBefore(btn, nav.firstChild);

    var sec = document.createElement('section');
    sec.id = 'story'; sec.className = 'hidden'; sec.setAttribute('aria-label', 'Story mode');
    sec.innerHTML = '' +
      '<header class="st-head">' +
        '<button class="btn btn-back" id="st-back" type="button">\u2039 BACK</button>' +
        '<div class="st-heading"><h2>STORY MODE</h2><span class="st-sub" id="st-sub">SAN FRANCISCO AFTER DARK</span></div>' +
        '<div class="st-tabs" id="st-tabs">' +
          '<button class="tab active" data-tab="chapters" type="button">CHAPTERS</button>' +
          '<button class="tab" data-tab="cast" type="button">CAST &amp; CREWS</button>' +
        '</div>' +
      '</header>' +
      '<div class="st-body" id="st-body"></div>' +
      '<div id="st-scene" class="hidden" role="dialog" aria-modal="true" aria-label="Story scene"></div>';
    app.appendChild(sec);

    var toast = document.createElement('div');
    toast.id = 'st-toast'; toast.setAttribute('role', 'status');
    app.appendChild(toast);

    ui.sec = sec; ui.body = $('st-body'); ui.scene = $('st-scene'); ui.tabs = $('st-tabs'); ui.toast = toast;
    sec.addEventListener('click', onStoryClick);
  }

  function onStoryClick(e) {
    var t = e.target && e.target.closest ? e.target.closest('button, [data-ch]') : null;
    if (!t) return;
    var sfu = sfuGame();
    if (t.id === 'st-back') { click(); close(); return; }
    var tabBtn = t.getAttribute('data-tab');
    if (tabBtn) { click(); tab = tabBtn; render(); return; }
    var chIdx = t.getAttribute('data-ch');
    if (chIdx != null) { click(); selectedIdx = +chIdx; render(); return; }
    var act = t.getAttribute('data-act');
    if (act === 'scene') { click(); playScene(CHAPTERS[selectedIdx], 'intro'); return; }
    if (act === 'outro') { click(); playScene(CHAPTERS[selectedIdx], 'outro'); return; }
    var rIdx = t.getAttribute('data-race');
    if (rIdx != null) { startChapterRace(selectedIdx, +rIdx); return; }
    var sc = t.getAttribute('data-scene');
    if (sc === 'next') { click(); sceneNext(); return; }
    if (sc === 'skip') { click(); sceneFinish(); return; }
  }
  function click() { var sfu = sfuGame(); try { if (sfu && sfu.audio && sfu.audio.click) sfu.audio.click(); } catch (e) { /* audio optional */ } }

  function refreshMenu() {
    var sfu = sfuGame(); if (!sfu) return;
    var cash = $('menu-cash'); if (cash) cash.textContent = fmtMoney(sfu.save.cash);
    var badge = $('st-menu-badge'); if (badge) badge.textContent = Math.min(unlockedCount(), CHAPTERS.length) + '/' + CHAPTERS.length;
  }

  function announce(msg) {
    if (!ui.toast) return;
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    if (announce._t) clearTimeout(announce._t);
    announce._t = setTimeout(function () { ui.toast.classList.remove('show'); }, 3600);
  }

  /* ------------------------------------------------------------------ open / close */
  function open() {
    buildDom(); if (!ui.sec) return;
    state = loadState();
    tab = 'chapters';
    selectedIdx = activeIndex();
    isOpen = true;
    ui.sec.classList.remove('hidden');
    var menu = $('menu'); if (menu) menu.classList.add('hidden');
    var ab = $('audiobar'); if (ab) ab.classList.add('hidden'); /* keep the music/sfx chips out of the story header */
    refreshMenu(); render(); checkProgress();
  }
  function hideOverlay() {
    if (ui.sec) ui.sec.classList.add('hidden');
    if (ui.scene) { ui.scene.classList.add('hidden'); ui.scene.innerHTML = ''; }
    isOpen = false; scene = null;
  }
  function close() {
    hideOverlay();
    var menu = $('menu'); if (menu) menu.classList.remove('hidden');
    var ab = $('audiobar'); if (ab) ab.classList.remove('hidden');
    refreshMenu();
  }

  /* ------------------------------------------------------------------ render: chapters tab */
  function render() {
    if (!ui.sec) return;
    var sfu = sfuGame();
    if (ui.tabs) Array.prototype.forEach.call(ui.tabs.querySelectorAll('.tab'), function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
    if (!sfu) { ui.body.innerHTML = '<div class="st-locked">THE CITY IS STILL LOADING\u2026</div>'; return; }
    if (tab === 'cast') renderCast(sfu); else renderChapters(sfu);
  }

  function renderChapters(sfu) {
    var unlocked = unlockedCount(), cleared = clearedCount(), wc = wonCount();
    var list = '', i;
    for (i = 0; i < CHAPTERS.length; i++) {
      var c = CHAPTERS[i], locked = chapterLocked(i), done = allEarned(c);
      var cls = 'st-ch' + (i === selectedIdx ? ' sel' : '') + (locked ? ' locked' : '') + (done ? ' done' : '');
      list += '<button type="button" class="' + cls + '" data-ch="' + i + '" style="--crew:' + c.color + '" aria-pressed="' + (i === selectedIdx) + '">' +
        '<span class="st-ch-num">' + (done ? '\u2713' : String(c.num)) + '</span>' +
        '<span class="st-ch-info"><b>' + esc(c.district) + '</b><small>' + esc(locked ? 'LOCKED' : c.title) + '</small></span>' +
        '<span class="st-ch-state">' + (done ? 'CLEARED' : locked ? 'LOCKED' : 'OPEN') + '</span>' +
        '</button>';
    }
    var ch = CHAPTERS[selectedIdx] || CHAPTERS[0];
    var html = '<aside id="st-chapters" aria-label="Chapters">' + list + '</aside><main id="st-main">' + chapterDetail(ch, selectedIdx, sfu) + '</main>';
    ui.sec.style.setProperty('--progress', Math.round(cleared / CHAPTERS.length * 100) + '%');
    ui.body.innerHTML = html;
    var sub = $('st-sub');
    if (sub) sub.textContent = cleared + ' / ' + CHAPTERS.length + ' DISTRICTS \u00B7 ' + wc.won + ' / ' + wc.total + ' RACES \u00B7 CASH ' + fmtMoney(sfu.save.cash);
  }

  function chapterDetail(ch, idx, sfu) {
    var locked = chapterLocked(idx), done = allEarned(ch);
    var s = '<div class="st-hero" style="--crew:' + ch.color + '">' +
      '<div class="st-hero-ghost" aria-hidden="true">0' + ch.num + '</div>' +
      '<div class="st-kicker">CHAPTER ' + ch.num + ' \u00B7 ' + esc(ch.district) + '</div>' +
      '<h3 class="st-hero-title">' + esc(ch.title) + '</h3>' +
      '<div class="st-crew-row">' +
        '<span class="st-crew-pill"><i></i>' + esc(ch.crew) + '</span>' +
        '<span class="st-turf">' + esc(ch.turf) + '</span>' +
        '<span class="st-state ' + (done ? 'done' : locked ? 'locked' : 'open') + '">' + (done ? 'CLEARED' : locked ? 'LOCKED' : 'ACTIVE') + '</span>' +
      '</div></div>';

    if (locked) {
      var prev = CHAPTERS[Math.max(0, idx - 1)];
      s += '<div class="st-locked-card" style="--crew:' + prev.color + '">' +
        '<div class="st-locked-tag">TERRITORY LOCKED</div>' +
        '<p>This chapter opens when you clear <b>' + esc(prev.district) + '</b>. Win the boss race there and the road moves on to ' + esc(ch.district) + '.</p>' +
        '<button type="button" class="btn btn-sm" data-ch="' + (idx - 1) + '">\u2039 GO TO CHAPTER ' + prev.num + '</button>' +
        '</div>';
      return s;
    }

    s += '<p class="st-beat">' + esc(ch.beat) + '</p>';

    /* faces in this chapter */
    var ids = [], j, ln;
    for (j = 0; j < ch.starts.length; j++) { ln = ch.starts[j]; if (ln.who !== 'you' && ids.indexOf(ln.who) < 0) ids.push(ln.who); }
    for (j = 0; j < ch.outro.length; j++) { ln = ch.outro[j]; if (ln.who !== 'you' && ids.indexOf(ln.who) < 0) ids.push(ln.who); }
    ids.sort(function (a, b) { return (a === ch.boss ? -1 : 0) - (b === ch.boss ? -1 : 0); });
    if (ids.length) {
      s += '<div class="st-faces">';
      for (j = 0; j < ids.length; j++) {
        var fc = CAST_BY_ID[ids[j]]; if (!fc) continue;
        s += '<div class="st-face" style="--crew:' + fc.color + '"><div class="st-face-art">' + P.render(fc) + '</div>' +
          '<div class="st-face-txt"><b>' + esc(fc.short) + '</b><small>' + esc(fc.role) + '</small>' +
          '<span class="st-face-tag">' + (ids[j] === ch.boss ? 'BOSS' : fc.side === 'ally' ? 'YOUR CREW' : 'RIVAL') + '</span></div></div>';
      }
      s += '</div>';
    }

    /* scene buttons */
    var seenIntro = !!state.seen[ch.id], seenOutro = !!state.outro[ch.id];
    s += '<div class="st-scene-row">' +
      '<button type="button" class="btn btn-sm ' + (seenIntro ? '' : 'btn-amber') + '" data-act="scene">' + (seenIntro ? 'REPLAY SCENE' : '\u25B6 PLAY SCENE') + '</button>' +
      (done ? '<button type="button" class="btn btn-sm ' + (seenOutro ? '' : 'btn-main') + '" data-act="outro">' + (seenOutro ? 'REPLAY EPILOGUE' : '\u25B6 PLAY EPILOGUE') + '</button>' : '') +
      '</div>';

    /* reward or next objective sits right under the scene buttons so it is visible without scrolling */
    if (done) {
      s += '<div class="st-reward" style="--crew:' + ch.color + '"><div class="st-reward-head"><span>\u2605 TERRITORY WON</span><b>+' + fmtMoney(ch.reward.cash) + ' \u00B7 +' + ch.reward.respect + ' RESPECT</b></div><p>' + esc(ch.reward.text) + '</p></div>';
    } else {
      var nextRace = null;
      for (j = 0; j < ch.races.length; j++) if (!raceWon(ch, j)) { nextRace = ch.races[j]; break; }
      if (nextRace) s += '<div class="st-objective" style="--crew:' + ch.color + '"><span>NEXT OBJECTIVE</span><b>' + esc(raceTitle(nextRace)) + '</b><small>' + (nextRace.boss ? 'Boss race \u00B7 ' + esc(raceBossName(ch, nextRace)) : 'Warm-up race \u00B7 win it to open the next one') + '</small></div>';
    }

    /* races that unlock in order */
    s += '<div class="st-races-title">RACE NIGHT \u00B7 IN ORDER</div><div class="st-races">';
    for (j = 0; j < ch.races.length; j++) {
      var race = ch.races[j], def = raceDef(race.kind, race.id);
      var won = raceWon(ch, j), open = raceOpen(ch, j);
      var name = raceTitle(race);
      var meta = def ? (routeLen(def) + ' m \u00B7 PRIZE ' + fmtMoney(def.prize) + ' \u00B7 RESPECT +' + def.respect) : '';
      var label = race.label + (race.boss ? ' \u00B7 ' + raceBossName(ch, race).toUpperCase() : '');
      var btnLabel = won ? 'REMATCH' : !open ? 'LOCKED' : race.boss ? 'RACE BOSS' : 'DRIVE';
      var canGo = open && !!def;
      s += '<div class="st-race' + (race.boss ? ' is-boss' : '') + (won ? ' won' : '') + (open ? '' : ' locked') + '" style="--crew:' + ch.color + '">' +
        '<div class="st-race-tag">' + esc(label) + '</div>' +
        '<div class="st-race-main"><b>' + esc(name) + '</b><small>' + esc(meta) + '</small><p>' + esc(race.desc) + '</p></div>' +
        '<div class="st-race-side"><span class="st-race-state">' + (won ? 'WON \u2713' : open ? 'OPEN' : 'LOCKED') + '</span>' +
        '<button type="button" class="btn btn-sm ' + (canGo ? (race.boss && !won ? 'btn-main' : '') : '') + '" data-race="' + j + '"' + (canGo ? '' : ' disabled') + '>' + btnLabel + '</button></div>' +
        '</div>';
    }
    s += '</div>';
    return s;
  }

  function renderCast(sfu) {
    var allies = [], bosses = [], i;
    for (i = 0; i < CAST.length; i++) (CAST[i].side === 'ally' ? allies : bosses).push(CAST[i]);
    var crewName = (sfu.save.crew || '').trim() || 'YOUR CREW';
    function card(c) {
      return '<article class="st-cast-card" style="--crew:' + c.color + '">' +
        '<div class="st-cast-art">' + P.render(c) + '</div>' +
        '<div class="st-cast-info">' +
          '<div class="st-cast-crew"><i></i>' + esc(c.crewFull) + '</div>' +
          '<h4>' + esc(c.name) + '</h4>' +
          '<div class="st-cast-role">' + esc(c.role) + ' \u00B7 AGE ' + esc(c.year) + ' \u00B7 ' + esc(c.district) + '</div>' +
          '<div class="st-cast-trait">\u201C' + esc(c.trait) + '\u201D</div>' +
          '<p>' + esc(c.bio) + '</p>' +
        '</div></article>';
    }
    var s = '<div class="st-cast-wrap"><div class="st-cast-head"><div class="st-cast-title">' + esc(crewName) + ' <span>\u00B7 YOUR CREW</span></div><p>Three people in your corner, nine bosses around the map. Every district has its own crew, colours and home turf.</p></div>';
    s += '<div class="st-cast-grid">';
    for (i = 0; i < allies.length; i++) s += card(allies[i]);
    s += '</div><div class="st-cast-head"><div class="st-cast-title">RIVAL CREWS <span>\u00B7 DISTRICT BOSSES</span></div></div><div class="st-cast-grid bosses">';
    for (i = 0; i < bosses.length; i++) s += card(bosses[i]);
    s += '</div></div>';
    ui.body.innerHTML = s;
  }

  /* ------------------------------------------------------------------ dialogue scenes */
  var YOU_CHAR = {
    id: 'you', short: 'YOU', name: 'YOU', role: 'Your crew', crew: 'Your crew',
    color: '#19e3ff', bg: '#071424', hat: '#16324a', outfit: 'racer', outfitColor: '#101a2c', outfitTrim: '#19e3ff',
    hairStyle: 'helmet', facial: 'none', mouth: 'none', brow: 'none', eyes: 'none'
  };

  function playScene(ch, which) {
    var lines = which === 'outro' ? (ch.outro || []) : (ch.starts || []);
    if (!lines.length) return;
    scene = { ch: ch, which: which, lines: lines, i: 0 };
    renderScene();
    ui.scene.classList.remove('hidden');
  }

  function renderScene() {
    if (!scene || !ui.scene) return;
    var ch = scene.ch, ln = scene.lines[scene.i] || scene.lines[scene.lines.length - 1];
    var isYou = ln.who === 'you';
    var sfu = sfuGame();
    var char = isYou ? YOU_CHAR : (CAST_BY_ID[ln.who] || CAST_BY_ID[ch.boss]);
    var col = isYou ? ch.color : char.color;
    var youName = (sfu && sfu.save && sfu.save.crew) ? sfu.save.crew : 'YOU';
    var whoName = isYou ? youName : char.name;
    var whoRole = isYou ? 'Your crew' : char.role;
    var dots = '';
    for (var i = 0; i < scene.lines.length; i++) dots += '<i class="' + (i < scene.i ? 'past' : i === scene.i ? 'now' : '') + '"></i>';
    var art = P.render(isYou ? Object.assign({}, YOU_CHAR, { color: col, outfitTrim: col, aria: 'You' }) : char);
    ui.scene.setAttribute('style', '--crew:' + col);
    ui.scene.innerHTML = '<div class="st-scene-card" style="--crew:' + col + '">' +
      '<div class="st-scene-art">' + art + '</div>' +
      '<div class="st-scene-text">' +
        '<div class="st-scene-kicker">CHAPTER ' + ch.num + ' \u00B7 ' + (scene.which === 'outro' ? 'EPILOGUE' : 'OPENING SCENE') + ' \u00B7 ' + esc(ch.district) + '</div>' +
        '<div class="st-scene-who">' + esc(whoName) + '<small>' + esc(whoRole) + '</small></div>' +
        '<p class="st-scene-line" data-line="' + scene.i + '">' + esc(ln.text) + '</p>' +
        '<div class="st-scene-foot">' +
          '<div class="st-dots" aria-label="Line ' + (scene.i + 1) + ' of ' + scene.lines.length + '">' + dots + '</div>' +
          '<div class="st-scene-btns">' +
            '<button type="button" class="btn btn-sm" data-scene="skip">SKIP</button>' +
            '<button type="button" class="btn btn-main" data-scene="next">' + (scene.i >= scene.lines.length - 1 ? 'FINISH' : 'NEXT \u25B8') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function sceneNext() {
    if (!scene) return;
    if (scene.i >= scene.lines.length - 1) { sceneFinish(); return; }
    scene.i++;
    renderScene();
  }

  function sceneFinish() {
    if (!scene) return;
    var ch = scene.ch, which = scene.which;
    if (which === 'outro') state.outro[ch.id] = true; else state.seen[ch.id] = true;
    saveState();
    scene = null;
    if (ui.scene) { ui.scene.classList.add('hidden'); ui.scene.innerHTML = ''; }
    checkProgress();
    render();
  }

  /* ------------------------------------------------------------------ start a story race */
  function startChapterRace(chIdx, rIdx) {
    var ch = CHAPTERS[chIdx]; if (!ch) return;
    var race = ch.races[rIdx]; if (!race) return;
    if (!raceOpen(ch, rIdx)) return;
    var def = raceDef(race.kind, race.id);
    var sfu = sfuGame();
    if (!def || !sfu || !sfu.startById) return;
    pending = { chId: ch.id, raceId: race.id, kind: race.kind, boss: !!race.boss, name: raceTitle(race) };
    lastScreen = sfu.screen;
    hideOverlay();
    sfu.startById(race.kind, race.id);
  }

  /* ------------------------------------------------------------------ progress watcher: wins, rewards, unlocked chapters */
  function checkProgress() {
    var sfu = sfuGame(); if (!sfu) return;
    var changed = false;
    var unlocked = unlockedCount();
    for (var i = 0; i < unlocked && i < CHAPTERS.length; i++) {
      var ch = CHAPTERS[i];
      if (allEarned(ch) && !state.bonus[ch.id]) {
        state.bonus[ch.id] = true;
        saveState();
        try {
          if (ch.reward && ch.reward.cash) sfu.grant(ch.reward.cash);
          if (ch.reward && ch.reward.respect) { sfu.save.respect = (sfu.save.respect || 0) + ch.reward.respect; sfu.grant(0); }
        } catch (e) { /* keep going even if the save is blocked */ }
        announce('CHAPTER ' + ch.num + ' CLEARED \u00B7 +' + fmtMoney(ch.reward && ch.reward.cash) + ' \u00B7 ' + ch.crew + ' hands over ' + ch.district);
        changed = true;
      }
    }
    /* story race result: the win is recorded in save.earned by the game on the results screen */
    var scr = sfu.screen || '';
    if (pending) {
      if (scr === 'results' && lastScreen !== 'results') {
        if (earned(pending.raceId)) {
          var wonRace = pending; pending = null;
          if (wonRace.boss) {
            var wch = null;
            for (var k = 0; k < CHAPTERS.length; k++) if (CHAPTERS[k].id === wonRace.chId) wch = CHAPTERS[k];
            if (!wch || !allEarned(wch)) announce('BOSS BEATEN \u00B7 ' + wonRace.name); /* chapter clear toast was already shown above */
          }
          changed = true;
        }
      } else if (scr === 'menu' || scr === 'events' || scr === 'garage') {
        pending = null;
      }
    }
    lastScreen = scr;
    if (changed || pending === null) refreshMenu();
    if (isOpen && changed) render();
  }

  /* ------------------------------------------------------------------ keyboard */
  window.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    if (scene) {
      if (e.code === 'Escape') { e.preventDefault(); sceneFinish(); }
      else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'KeyE') { e.preventDefault(); sceneNext(); }
      return;
    }
    if (e.code === 'Escape') { e.preventDefault(); close(); }
  });

  /* Called by the STORY HOOK in src/main.js whenever another screen takes over. */
  function onScreen(name) {
    if (name && name !== 'menu' && isOpen) hideOverlay();
    if (name === 'menu') refreshMenu();
  }

  /* ------------------------------------------------------------------ boot */
  function boot() {
    buildDom();
    refreshMenu();
    checkProgress();
    setInterval(function () { if (sfuGame()) { checkProgress(); refreshMenu(); } }, 350);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.SFStory = {
    open: open, close: close, onScreen: onScreen,
    advance: function () { if (scene) sceneNext(); },
    select: function (i) { selectedIdx = Math.max(0, Math.min(CHAPTERS.length - 1, i | 0)); tab = 'chapters'; if (isOpen) render(); },
    setTab: function (t) { tab = t === 'cast' ? 'cast' : 'chapters'; if (isOpen) render(); },
    startRace: function (i) { startChapterRace(selectedIdx, i); },
    chapters: CHAPTERS, cast: CAST,
    debug: function () {
      return {
        open: isOpen, tab: tab, selected: selectedIdx, scene: scene ? { ch: scene.ch.id, which: scene.which, i: scene.i, n: scene.lines.length } : null,
        unlocked: unlockedCount(), cleared: clearedCount(), won: wonCount(), pending: pending ? pending.raceId : null,
        seen: state.seen, outro: state.outro, bonus: state.bonus
      };
    }
  };
})();
