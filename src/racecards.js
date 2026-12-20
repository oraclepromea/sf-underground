/* SF Underground - Phase 7 Q9 RACE PRESENTATION (classic script, file:// safe, no build step).
   - Every race gets an intro card: rival portrait, rival crew, one line of trash talk and the real route
     drawn live from the track points (window.__sfu.ROUTES[route].pts).
   - The race select grid (#event-list, built by src/events.js) gets the same card on every race card.
   - The win / loss screen (#results, built by src/main.js) shows the same rival with a win or loss line.
   - After a big win an optional magazine cover opens with a real capture of the player's car and a headline.
   The intro card holds the 3-2-1 countdown at 3.6 s until it is dismissed, so the card never overlaps the HUD.
   Never edits other files: all UI is injected into #app and read from window.__sfu and window.SFStoryData. */
(function () {
  'use strict';

  var DATA = window.SFRaceCardsData, SD = window.SFStoryData, P = window.SFStoryPortraits;
  if (!DATA || !SD || !P) return;
  var RIVALS = DATA.RACE_RIVALS, MAG = DATA.MAGAZINE, CAST = SD.CAST_BY_ID;

  function $(id) { return document.getElementById(id); }
  function sfuGame() { return (window.__sfu && window.__sfu.save) ? window.__sfu : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmtMoney(n) { return '$' + Math.round(n || 0).toLocaleString('en-US'); }
  function findById(list, id) { for (var i = 0; list && i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  var uidSeq = 0;

  /* ------------------------------------------------------------------ rival + route helpers */
  function raceRival(kind, id) {
    var entry = RIVALS[id];
    if (!entry) entry = { who: 'kingpin', line: 'The city is watching. Show me something.', winLine: 'Well driven.', loseLine: 'Not tonight.' };
    var char = CAST[entry.who] || SD.CAST[0];
    return { entry: entry, char: char, crew: char.crew, name: char.name, short: char.short, color: char.color, district: char.district };
  }

  function kindLabel(kind) { return kind === 'rival' ? 'BOSS CHALLENGE' : kind === 'checkpoint' ? 'TIME ATTACK' : 'STREET RACE'; }

  /* Draw the real route of a race as a neon track picture. Points come from ROUTES[routeId].pts ([x, z] metres). */
  function routeSvg(routeId, big) {
    var sfu = sfuGame();
    var r = (sfu && sfu.ROUTES) ? sfu.ROUTES[routeId] : null;
    var pts = r && r.pts ? r.pts : null;
    var W = big ? 560 : 320, H = big ? 240 : 132;
    var pad = big ? 30 : 16;
    var uid = 'rcg' + (++uidSeq);
    var d = '', p0 = null, p1 = null, len = 0, minX = 0, maxX = 0, minZ = 0, maxZ = 0;
    if (pts && pts.length > 1) {
      minX = maxX = pts[0][0]; minZ = maxZ = pts[0][1];
      for (var i = 0; i < pts.length; i++) {
        var x = pts[i][0], z = pts[i][1];
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        if (i) len += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      }
      var s = Math.min((W - pad * 2) / Math.max(1, maxX - minX), (H - pad * 2) / Math.max(1, maxZ - minZ));
      var ox = (W - (maxX - minX) * s) / 2 - minX * s, oz = (H - (maxZ - minZ) * s) / 2 - minZ * s;
      for (var k = 0; k < pts.length; k++) {
        var px = pts[k][0] * s + ox, pz = pts[k][1] * s + oz;
        d += (k ? 'L' : 'M') + px.toFixed(1) + ' ' + pz.toFixed(1) + ' ';
      }
      p0 = [pts[0][0] * s + ox, pts[0][1] * s + oz];
      p1 = [pts[pts.length - 1][0] * s + ox, pts[pts.length - 1][1] * s + oz];
    }
    if (!d) { /* route data missing: draw a simple placeholder track */
      d = 'M ' + (W * 0.12) + ' ' + (H * 0.72) + ' L ' + (W * 0.4) + ' ' + (H * 0.36) + ' L ' + (W * 0.62) + ' ' + (H * 0.58) + ' L ' + (W * 0.88) + ' ' + (H * 0.24);
      p0 = [W * 0.12, H * 0.72]; p1 = [W * 0.88, H * 0.24]; len = r && r.len ? r.len : 0;
    }
    var grid = '';
    var gs = big ? 36 : 24;
    for (var gx = gs; gx < W; gx += gs) grid += '<line x1="' + gx + '" y1="0" x2="' + gx + '" y2="' + H + '"/>';
    for (var gy = gs; gy < H; gy += gs) grid += '<line x1="0" y1="' + gy + '" x2="' + W + '" y2="' + gy + '"/>';
    var fs = big ? 7 : 5;
    var svg = '<svg class="rc-route-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Route map" xmlns="http://www.w3.org/2000/svg">';
    svg += '<defs><linearGradient id="' + uid + 'b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#10233a"/><stop offset="1" stop-color="#05080f"/></linearGradient>' +
      '<linearGradient id="' + uid + 'l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ff4ff"/><stop offset="0.55" stop-color="#19e3ff"/><stop offset="1" stop-color="#ff5ae0"/></linearGradient>' +
      '<radialGradient id="' + uid + 'g" cx="0.5" cy="0.5" r="0.62"><stop offset="0" stop-color="#19e3ff" stop-opacity="0.24"/><stop offset="1" stop-color="#19e3ff" stop-opacity="0"/></radialGradient></defs>';
    svg += '<rect width="' + W + '" height="' + H + '" fill="url(#' + uid + 'b)"/>';
    svg += '<g stroke="#4fb8e8" stroke-width="1" opacity="0.13">' + grid + '</g>';
    svg += '<ellipse cx="' + (W / 2) + '" cy="' + (H / 2) + '" rx="' + (W * 0.42) + '" ry="' + (H * 0.44) + '" fill="url(#' + uid + 'g)"/>';
    /* faint district blocks so the picture reads as a city map */
    svg += '<g fill="#7fdcff" opacity="0.07"><rect x="' + (W * 0.08) + '" y="' + (H * 0.14) + '" width="' + (W * 0.16) + '" height="' + (H * 0.16) + '" rx="3"/><rect x="' + (W * 0.74) + '" y="' + (H * 0.62) + '" width="' + (W * 0.18) + '" height="' + (H * 0.2) + '" rx="3"/><rect x="' + (W * 0.42) + '" y="' + (H * 0.08) + '" width="' + (W * 0.12) + '" height="' + (H * 0.12) + '" rx="3"/></g>';
    /* the real route: dark casing, neon glow, bright core */
    svg += '<path d="' + d + '" fill="none" stroke="#03060c" stroke-width="' + (big ? 12 : 9) + '" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>';
    svg += '<path d="' + d + '" fill="none" stroke="#19e3ff" stroke-width="' + (big ? 8 : 6) + '" stroke-linecap="round" stroke-linejoin="round" opacity="0.28"/>';
    svg += '<path d="' + d + '" fill="none" stroke="url(#' + uid + 'l)" stroke-width="' + (big ? 4 : 3) + '" stroke-linecap="round" stroke-linejoin="round"/>';
    /* every 3rd point gets a small tick so the track direction is readable */
    if (pts && pts.length > 3) {
      var step = Math.max(1, Math.floor(pts.length / 6));
      var ticks = '';
      var s2 = Math.min((W - pad * 2) / Math.max(1, maxX - minX), (H - pad * 2) / Math.max(1, maxZ - minZ));
      var ox2 = (W - (maxX - minX) * s2) / 2 - minX * s2, oz2 = (H - (maxZ - minZ) * s2) / 2 - minZ * s2;
      for (var q = step; q < pts.length - 1; q += step) {
        var qx = pts[q][0] * s2 + ox2, qz = pts[q][1] * s2 + oz2;
        ticks += '<circle cx="' + qx.toFixed(1) + '" cy="' + qz.toFixed(1) + '" r="' + (big ? 3.2 : 2.4) + '" fill="#fff" opacity="0.85"/>';
      }
      svg += ticks;
    }
    if (p0) svg += '<circle cx="' + p0[0].toFixed(1) + '" cy="' + p0[1].toFixed(1) + '" r="' + (fs + 3) + '" fill="#04121a" stroke="#9dff00" stroke-width="' + (big ? 4 : 3) + '"/><circle cx="' + p0[0].toFixed(1) + '" cy="' + p0[1].toFixed(1) + '" r="' + fs * 0.45 + '" fill="#9dff00"/>';
    if (p1) {
      var fx = p1[0] - fs * 1.6, fy = p1[1] - fs * 1.6, cell = fs * 0.8, chk = '';
      for (var cy = 0; cy < 4; cy++) for (var cx2 = 0; cx2 < 4; cx2++) chk += '<rect x="' + (fx + (cx2 - 2) * cell).toFixed(1) + '" y="' + (fy + (cy - 2) * cell).toFixed(1) + '" width="' + cell + '" height="' + cell + '" fill="' + ((cx2 + cy) % 2 ? '#10131a' : '#ffffff') + '"/>';
      svg += '<g opacity="0.95">' + chk + '</g><rect x="' + (fx - cell * 2).toFixed(1) + '" y="' + (fy - cell * 2).toFixed(1) + '" width="' + (cell * 4) + '" height="' + (cell * 4) + '" fill="none" stroke="#ffc24b" stroke-width="2"/>';
    }
    if (big) {
      var fsz = 15;
      svg += '<g font-family="Arial Black, Impact, Arial, sans-serif" font-weight="900" font-size="' + fsz + '" letter-spacing="1.4">';
      if (p0) svg += '<text x="' + Math.min(W - 70, Math.max(8, p0[0] + 14)).toFixed(0) + '" y="' + Math.min(H - 8, Math.max(18, p0[1] + 22)).toFixed(0) + '" fill="#b6ff5a">START</text>';
      if (p1) svg += '<text x="' + Math.min(W - 86, Math.max(8, p1[0] - 78)).toFixed(0) + '" y="' + Math.max(18, p1[1] - 16).toFixed(0) + '" fill="#ffc24b">FINISH</text>';
      svg += '</g>';
      svg += '<g font-family="Arial Black, Impact, Arial, sans-serif" font-weight="900" font-size="18" fill="#eaf6ff" opacity="0.9" paint-order="stroke" stroke="#05080f" stroke-width="5" stroke-linejoin="round"><text x="18" y="27">' + (len ? Math.round(len) + ' m' : '') + '</text></g>';
      svg += '<g transform="translate(' + (W - 34) + ' 34)" opacity="0.85"><circle r="17" fill="#05080f" stroke="#19e3ff" stroke-width="2"/><text y="6" text-anchor="middle" font-family="Arial Black, Impact, Arial, sans-serif" font-weight="900" font-size="16" fill="#8ff4ff">N</text></g>';
    }
    svg += '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" fill="none" stroke="#19e3ff" stroke-opacity="0.35" stroke-width="2" rx="10"/>';
    svg += '</svg>';
    return svg;
  }

  /* ------------------------------------------------------------------ small card used on the race select grid */
  function cardBlockHtml(kind, def) {
    var rv = raceRival(kind, def.id), c = rv.char;
    return '<div class="rc-card" data-rc-race="' + esc(def.id) + '" data-rc-who="' + esc(c.id) + '" style="--crew:' + c.color + '">' +
      '<div class="rc-pic">' + routeSvg(def.route, false) + '</div>' +
      '<div class="rc-row"><div class="rc-face">' + P.render(c) + '</div>' +
      '<div class="rc-who"><b>' + esc(rv.short) + '</b><small>' + esc(rv.crew) + ' \u00B7 ' + esc(rv.district) + '</small>' +
      '<p class="rc-line">\u201C' + esc(rv.entry.line) + '\u201D</p></div></div></div>';
  }

  function nameMap(sfu) {
    var map = {}, i;
    for (i = 0; i < sfu.SPRINTS.length; i++) map[sfu.SPRINTS[i].name] = { kind: 'sprint', def: sfu.SPRINTS[i] };
    for (i = 0; i < sfu.RIVALS.length; i++) map[sfu.RIVALS[i].name] = { kind: 'rival', def: sfu.RIVALS[i] };
    for (i = 0; i < sfu.CHECKPOINTS.length; i++) map[sfu.CHECKPOINTS[i].name] = { kind: 'checkpoint', def: sfu.CHECKPOINTS[i] };
    return map;
  }

  function decorateEvents() {
    var sfu = sfuGame(); if (!sfu) return;
    var list = $('event-list'); if (!list) return;
    var events = $('events'); if (!events || events.classList.contains('hidden')) return;
    var cards = list.querySelectorAll('.card');
    if (!cards.length) return;
    var map = nameMap(sfu);
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.getAttribute('data-rc')) continue;
      var title = card.querySelector('.card-title');
      var name = title ? title.textContent.trim() : '';
      var info = map[name];
      if (!info) { card.setAttribute('data-rc', 'none'); continue; }
      card.setAttribute('data-rc', info.def.id);
      card.classList.add('rc-has-card');
      if (title) title.insertAdjacentHTML('afterend', cardBlockHtml(info.kind, info.def));
    }
  }

  /* ------------------------------------------------------------------ intro card before every race */
  var introOpen = false, introFor = null, introAuto = 0;
  var lastRaceObj = null, currentInfo = null;
  var lastResKey = '', lastInfo = null, lastShot = '', shotWanted = 0, coverOpen = false;

  function infoFromRace(r) {
    if (!r || !r.def || !r.def.id || r.kind === 'free') return null;
    return { kind: r.kind, def: r.def, id: r.def.id };
  }

  function showIntro(r, info) {
    var rv = raceRival(info.kind, info.def.id), c = rv.char;
    var el = $('rc-intro');
    var len = routeLen(info.def.route);
    el.setAttribute('style', '--crew:' + c.color);
    el.innerHTML = '<div class="rc-intro-card" style="--crew:' + c.color + '">' +
      '<div class="rc-intro-art">' + P.render(c) + '</div>' +
      '<div class="rc-intro-main">' +
        '<div class="rc-kicker">' + esc(kindLabel(info.kind)) + ' \u00B7 ' + esc(rv.district) + '</div>' +
        '<div class="rc-intro-head"><b class="rc-rival-name">' + esc(rv.name) + '</b><span class="rc-crew-pill"><i></i>' + esc(rv.crew) + '</span></div>' +
        '<div class="rc-intro-pic">' + routeSvg(info.def.route, true) + '</div>' +
        '<p class="rc-trash">\u201C' + esc(rv.entry.line) + '\u201D</p>' +
        '<div class="rc-intro-foot"><span class="rc-meta">' + esc(info.def.name) + (len ? ' \u00B7 ' + len + ' m' : '') + ' \u00B7 PRIZE ' + fmtMoney(info.def.prize) + '</span>' +
        '<button type="button" class="btn btn-main" data-rc="go">GREEN FLAG \u25B8</button></div>' +
      '</div></div>';
    el.classList.remove('hidden');
    introOpen = true; introFor = r;
    if (introAuto) clearTimeout(introAuto);
    introAuto = setTimeout(function () { if (introOpen && introFor === r) dismissIntro(); }, 9000);
  }

  function dismissIntro(skipShot) {
    if (!introOpen) return;
    introOpen = false; introFor = null;
    if (introAuto) { clearTimeout(introAuto); introAuto = 0; }
    var el = $('rc-intro'); if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
    var cd = $('countdown'); if (cd) cd.classList.remove('rc-hide');
    /* grab a real frame of the player's car on the grid while the race camera is live (used by the magazine cover) */
    lastShot = '';
    if (!skipShot) shotWanted = 10;
  }

  function routeLen(routeId) {
    var sfu = sfuGame(); var r = sfu && sfu.ROUTES ? sfu.ROUTES[routeId] : null;
    return r && r.len ? Math.round(r.len) : 0;
  }

  /* ------------------------------------------------------------------ win / loss strip on the results screen */
  function isBigWin(info) {
    if (!info) return false;
    if (info.kind === 'rival' || info.kind === 'checkpoint') return true;
    return (info.def.prize || 0) >= 5000;
  }

  function decorateResults() {
    var res = $('results'); if (!res) return;
    var sfu = sfuGame(); if (!sfu) return;
    var info = infoFromRace(sfu.race) || lastInfo;
    var modal = res.querySelector('.modal'); if (!modal) return;
    var old = modal.querySelectorAll('.rc-result'); for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    if (!info || !info.def) return;
    var rv = raceRival(info.kind, info.def.id), c = rv.char;
    var win = !!($('res-title') && $('res-title').classList.contains('win'));
    var sub = $('res-sub');
    var html = '<div class="rc-result ' + (win ? 'win' : 'lose') + '" data-rc-who="' + esc(c.id) + '" data-rc-race="' + esc(info.def.id) + '" style="--crew:' + c.color + '">' +
      '<div class="rc-result-art">' + P.render(c) + '</div>' +
      '<div class="rc-result-txt"><div class="rc-result-kicker">' + (win ? '\u2713 ' + esc(rv.name) + ' \u00B7 ' + esc(rv.crew) + ' BEATEN' : esc(rv.name) + ' \u00B7 ' + esc(rv.crew) + ' WINS THIS ONE') + '</div>' +
      '<p class="rc-result-line">\u201C' + esc(win ? rv.entry.winLine : rv.entry.loseLine) + '\u201D</p></div></div>';
    if (sub && sub.insertAdjacentHTML) sub.insertAdjacentHTML('afterend', html);
    /* magazine cover button after big wins */
    if (win && isBigWin(info)) {
      var box = $('res-buttons');
      if (box && !box.querySelector('[data-rc="mag"]')) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn rc-mag-btn'; b.setAttribute('data-rc', 'mag');
        b.textContent = '\u2605 MAGAZINE COVER';
        box.appendChild(b);
      }
      if (!lastShot) shotWanted = 20; /* fallback capture if the grid shot was missed */
    }
  }

  /* ------------------------------------------------------------------ magazine cover */
  function buildCover(info, win) {
    var sfu = sfuGame(); if (!sfu) return;
    var rv = raceRival(info.kind, info.def.id), c = rv.char;
    var crewName = (sfu.save.crew || '').trim() || 'YOUR CREW';
    var cover = $('rc-cover');
    var head = (MAG.headlines && MAG.headlines[info.kind]) || 'FASTEST IN THE FOG';
    var lines = '';
    for (var i = 0; i < MAG.coverLines.length; i++) lines += '<li>' + esc(MAG.coverLines[i]) + '</li>';
    var photo = lastShot ? '<img src="' + lastShot + '" alt="Your car at the finish of ' + esc(info.def.name) + '">' : '<div class="rc-cover-fallback">' + routeSvg(info.def.route, true) + '</div>';
    var sub = info.kind === 'rival'
      ? crewName + ' takes down ' + rv.name + ' of ' + rv.crew + ' on their home streets.'
      : crewName + ' owns ' + info.def.name + '. ' + rv.name + ' and ' + rv.crew + ' left in the fog.';
    cover.setAttribute('style', '--crew:' + c.color);
    cover.innerHTML = '<div class="rc-cover-card" style="--crew:' + c.color + '" role="dialog" aria-modal="true" aria-label="Magazine cover">' +
      '<button type="button" class="rc-cover-close" data-rc="close-cover" aria-label="Close cover">\u2715</button>' +
      '<div class="rc-cover-mast"><b>' + esc(MAG.masthead) + '</b><span>' + esc(MAG.tagline) + '</span></div>' +
      '<div class="rc-cover-photo">' + photo + '</div>' +
      '<div class="rc-cover-head"><div class="rc-cover-kicker">' + esc(info.def.name) + '</div><h3>' + esc(head) + '</h3><p>' + esc(sub) + '</p></div>' +
      '<ul class="rc-cover-lines">' + lines + '</ul>' +
      '<div class="rc-cover-foot"><span>ISSUE 7 \u00B7 NIGHT EDITION</span><span class="rc-barcode" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></div>' +
      '</div>';
    cover.classList.remove('hidden');
    coverOpen = true;
  }
  function closeCover() { var el = $('rc-cover'); if (el) { el.classList.add('hidden'); el.innerHTML = ''; } coverOpen = false; }

  function grabGl() {
    var gl = $('gl'); if (!gl) return '';
    try {
      var c = document.createElement('canvas'); c.width = 640; c.height = 360;
      var g = c.getContext('2d'); g.drawImage(gl, 0, 0, 640, 360);
      var d = g.getImageData(0, 0, 640, 360).data, sum = 0, n = 0;
      for (var y = 20; y < 360; y += 40) for (var x = 20; x < 640; x += 40) { var i = (y * 640 + x) * 4; sum += d[i] + d[i + 1] + d[i + 2]; n++; }
      if (sum / (n * 3) < 14) return ''; /* empty buffer: try again next frame */
      return c.toDataURL('image/jpeg', 0.82);
    } catch (e) { return ''; }
  }
  function rcFrame() {
    requestAnimationFrame(rcFrame);
    if (shotWanted > 0) { shotWanted--; var d = grabGl(); if (d) { lastShot = d; shotWanted = 0; } }
  }

  /* ------------------------------------------------------------------ DOM + clicks */
  function buildDom() {
    var app = $('app'); if (!app || $('rc-intro')) return;
    var intro = document.createElement('div');
    intro.id = 'rc-intro'; intro.className = 'hidden';
    app.appendChild(intro);
    var cover = document.createElement('div');
    cover.id = 'rc-cover'; cover.className = 'hidden';
    app.appendChild(cover);
    app.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-rc]') : null;
      if (!t) return;
      var act = t.getAttribute('data-rc');
      if (act === 'go') { e.preventDefault(); dismissIntro(); return; }
      if (act === 'mag') { e.preventDefault(); var sfu = sfuGame(); var info = infoFromRace(sfu && sfu.race) || lastInfo; if (info) buildCover(info, true); return; }
      if (act === 'close-cover') { e.preventDefault(); closeCover(); return; }
    });
  }

  /* ------------------------------------------------------------------ tick: intro, results, events grid */
  function tick() {
    var sfu = sfuGame(); if (!sfu) return;
    var r = sfu.race;
    if (r !== lastRaceObj) {
      lastRaceObj = r;
      if (r) {
        currentInfo = infoFromRace(r);
        if (currentInfo) lastInfo = currentInfo;
        if (currentInfo && sfu.screen === 'race') showIntro(r, currentInfo);
      } else {
        if (introOpen) dismissIntro();
      }
    }
    /* hold the countdown at 3.6 s while the intro card is open, so the card sits over a still start line */
    if (introOpen) {
      if (!r || sfu.screen !== 'race') dismissIntro();
      else if (r.state === 'countdown') r.countdown = 3.6;
    }
    var cdn = $('countdown');
    if (cdn) cdn.classList.toggle('rc-hide', introOpen);
    /* results screen */
    var res = $('results');
    if (res && !res.classList.contains('hidden')) {
      var key = ($('res-title') ? $('res-title').textContent : '') + '|' + (r ? r.kind + ':' + (r.def && r.def.id) : '') + '|' + ($('res-sub') ? $('res-sub').textContent : '');
      if (key !== lastResKey) { lastResKey = key; decorateResults(); }
    } else if (lastResKey) { lastResKey = ''; }
    decorateEvents();
  }

  /* keyboard: Enter or Escape dismisses the intro card; Escape closes the cover */
  window.addEventListener('keydown', function (e) {
    if (coverOpen && e.code === 'Escape') { e.preventDefault(); closeCover(); return; }
    if (introOpen && (e.code === 'Enter' || e.code === 'Escape')) { e.preventDefault(); dismissIntro(); }
  });

  function boot() {
    buildDom();
    requestAnimationFrame(rcFrame);
    setInterval(tick, 120);
    tick();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.SFRaceCards = {
    RIVALS: RIVALS, MAGAZINE: MAG,
    routeSvg: function (routeId, big) { return routeSvg(routeId, big); },
    rivalFor: function (kind, id) { var r = raceRival(kind, id); return { who: r.char.id, name: r.name, crew: r.crew, line: r.entry.line, winLine: r.entry.winLine, loseLine: r.entry.loseLine }; },
    dismiss: dismissIntro,
    debug: function () {
      return { introOpen: introOpen, introRace: currentInfo ? currentInfo.id : null, lastResKey: lastResKey, lastInfo: lastInfo ? lastInfo.id : null, coverOpen: coverOpen, hasShot: !!lastShot, shotLen: lastShot ? lastShot.length : 0 };
    }
  };
})();
