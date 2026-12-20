/* SF Underground - Phase 2 HUD overlay (classic script, file:// safe, no build step).
   Owns: round speedometer with RPM needle + N2O arc, rotating round minimap,
   raised glowing 3D neon turn sign, timer card and direction callouts.
   Reads live state from window.__sfu and window.SFU_THREE; never touches game logic. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var doc = document;
  var hud = $('hud');
  if (!hud) return;

  var DEG = Math.PI / 180;
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var TAU = Math.PI * 2;

  var el = {
    speedo: $('hud-speedo'), map: $('hud-map'), arrow: $('hud-arrow'), arrowIcon: $('hud-arrow-icon'),
    arrowDist: $('hud-arrow-dist'), time: $('hud-time'), timebar: $('hud-timebar'), timefill: $('hud-timebar-fill'),
    boost: $('boost-tag'), turnwarn: $('turnwarn'), turncd: $('turncd'), nitro: $('nitro-fill'),
    nitroWrap: $('nitro'), combo: $('combo'), comboMult: $('combo-mult'), comboFill: $('combo-fill'),
    speedVal: $('speed-val'), gear: $('gear'), style: $('style-val'), oldTacho: $('tacho'), oldMap: $('minimap')
  };
  var ctxS = el.speedo && el.speedo.getContext ? el.speedo.getContext('2d') : null;
  var ctxM = el.map && el.map.getContext ? el.map.getContext('2d') : null;

  /* ------------------------------------------------------------------ 3D turn sign */
  var sign = null, signOwner = null, signLook = 0, signMain = null;

  function buildSign(S) {
    if (!S) return null;
    var g = new S.Group();
    var shape = new S.Shape();
    /* thick chevron pointing right (local +X), with a raised 3D body */
    shape.moveTo(-0.62, 0.34);
    shape.lineTo(-0.16, 0.34);
    shape.lineTo(0.30, -0.10);
    shape.lineTo(-0.16, -0.54);
    shape.lineTo(-0.62, -0.54);
    shape.lineTo(-0.16, -0.10);
    shape.closePath();

    var geo = new S.ExtrudeGeometry(shape, { depth: 0.30, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.05, bevelSegments: 2, steps: 1, curveSegments: 4 });
    geo.translate(0, 0, -0.15);
    var bodyMat = new S.MeshBasicMaterial({ color: 0x1b4ff0 });
    var sideMat = new S.MeshBasicMaterial({ color: 0x081a80 });
    var body = new S.Mesh(geo, [bodyMat, sideMat]);
    g.add(body);

    /* bright cyan rim plate behind the face so the outline reads from every angle */
    var rimGeo = new S.ShapeGeometry(shape, 4);
    var rim = new S.Mesh(rimGeo, new S.MeshBasicMaterial({ color: 0x35d8ff, transparent: true, opacity: 0.95, side: S.DoubleSide, depthWrite: false }));
    rim.scale.set(1.2, 1.2, 1);
    rim.position.z = -0.205;
    g.add(rim);

    var rim2 = new S.Mesh(rimGeo, new S.MeshBasicMaterial({ color: 0x8ff4ff, transparent: true, opacity: 0.85, side: S.DoubleSide, depthWrite: false }));
    rim2.scale.set(1.07, 1.07, 1);
    rim2.position.z = 0.19;
    g.add(rim2);

    /* additive halo behind the sign: soft neon glow */
    var halo = new S.Mesh(rimGeo, new S.MeshBasicMaterial({ color: 0x1f9bff, transparent: true, opacity: 0.32, blending: S.AdditiveBlending, side: S.DoubleSide, depthWrite: false }));
    halo.scale.set(1.75, 1.75, 1);
    halo.position.z = -0.26;
    g.add(halo);

    /* inner glow core */
    var core = new S.Mesh(rimGeo, new S.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.55, blending: S.AdditiveBlending, side: S.DoubleSide, depthWrite: false }));
    core.scale.set(0.8, 0.8, 1);
    core.position.z = 0.215;
    g.add(core);

    g.name = 'sfu-turn-sign';
    g.userData.parts = { body: body, side: sideMat, face: bodyMat, rim: rim, rim2: rim2, halo: halo, core: core };
    return g;
  }

  function ensureSign(scene, S) {
    if (!scene || !S) return;
    var guide = scene.getObjectByName('guide');
    if (signOwner !== guide) {
      var old = scene.getObjectByName('sfu-turn-sign');
      if (old && old.parent) old.parent.remove(old);
      if (guide && guide.children && guide.children[0]) {
        var main = guide.children[0];
        if (!sign) sign = buildSign(S);
        if (sign) {
          main.add(sign);
          sign.position.set(0, 2.55, 0);
          signMain = main;
          signOwner = guide;
          signLook = 0;
        }
        /* hide the old flat arrow, but keep the gate beam ring and road chevrons */
        var flat = guide.getObjectByName('car-arrow');
        if (flat) flat.visible = false;
      }
    }
    /* hide the old flat car arrow that main.js keeps re-showing */
    var a = scene.getObjectByName('car-arrow');
    if (a && a.visible && a !== sign) a.visible = false;
    if (sign) {
      sign.visible = true;
      if (signMain) {
        var cam = scene.userData && scene.userData.camera;
        var look = cam ? cam.position : null;
        if (look) sign.lookAt(look);
      }
    }
  }

  /* ------------------------------------------------------------------ round speedo */
  var spdW = 640, spdH = 640;
  var spdC = { x: 320, y: 320, r: 268 };
  var A0 = 135 * DEG, A1 = 405 * DEG; /* needle sweep: 0 at 7:30, 9 at 4:30 */
  var needle = 0, boostGlow = 0;
  var GEARS = [0, 42, 78, 122, 172, 230, 320];

  function gearFor(kmh) {
    for (var i = 1; i < GEARS.length; i++) if (kmh < GEARS[i]) return i;
    return GEARS.length;
  }

  function drawSpeedo(kmh, rpm, nitro, boost, dt, active) {
    if (!ctxS) return;
    var W = spdW, cx = spdC.x, cy = spdC.y, r = spdC.r;
    ctxS.clearRect(0, 0, W, W);
    ctxS.save();

    /* glass face */
    var face = ctxS.createRadialGradient(cx, cy - 60, 30, cx, cy, r);
    face.addColorStop(0, 'rgba(17, 24, 38, .90)');
    face.addColorStop(0.62, 'rgba(7, 11, 20, .92)');
    face.addColorStop(1, 'rgba(2, 4, 9, .96)');
    ctxS.beginPath(); ctxS.arc(cx, cy, r, 0, TAU); ctxS.fillStyle = face; ctxS.fill();

    /* dial sweep track */
    ctxS.lineCap = 'butt';
    ctxS.lineWidth = 10; ctxS.strokeStyle = 'rgba(120, 160, 200, .16)';
    ctxS.beginPath(); ctxS.arc(cx, cy, r - 78, A0, A1); ctxS.stroke();

    /* ticks + numerals 1..9 */
    ctxS.textAlign = 'center'; ctxS.textBaseline = 'middle';
    for (var i = 0; i <= 18; i++) {
      var f = i / 18;
      var a = A0 + (A1 - A0) * f;
      var major = (i % 2 === 0);
      var red = (i >= 15);
      var r0 = r - (major ? 98 : 88), r1 = r - 62;
      ctxS.beginPath();
      ctxS.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctxS.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctxS.lineWidth = major ? 7 : 3;
      ctxS.strokeStyle = red ? 'rgba(255, 72, 92, .95)' : (major ? 'rgba(236, 246, 255, .94)' : 'rgba(190, 215, 240, .55)');
      if (red) { ctxS.shadowColor = 'rgba(255, 50, 80, .8)'; ctxS.shadowBlur = 12; }
      ctxS.stroke();
      ctxS.shadowBlur = 0;
      if (major) {
        var n = i / 2;
        var nr = r - 128;
        ctxS.font = '900 34px "Arial Black", Impact, "Liberation Sans", sans-serif';
        ctxS.fillStyle = red ? '#ff5d70' : '#f2f8ff';
        ctxS.fillText(String(n), cx + Math.cos(a) * nr, cy + Math.sin(a) * nr);
      }
    }

    /* inner redline arc */
    ctxS.beginPath(); ctxS.arc(cx, cy, r - 52, A0 + (A1 - A0) * (15 / 18), A1);
    ctxS.lineWidth = 5; ctxS.lineCap = 'round'; ctxS.strokeStyle = 'rgba(255, 60, 84, .95)';
    ctxS.shadowColor = 'rgba(255, 40, 70, .9)'; ctxS.shadowBlur = 14; ctxS.stroke(); ctxS.shadowBlur = 0;

    /* N2O outer arc (cyan when charged, dim when empty) */
    var N0 = -100 * DEG, N1 = 58 * DEG; /* top-left over the top to the right side */
    var nr2 = r + 2;
    ctxS.lineCap = 'round';
    ctxS.lineWidth = 22; ctxS.strokeStyle = 'rgba(110, 150, 190, .18)';
    ctxS.beginPath(); ctxS.arc(cx, cy, nr2, N0, N1); ctxS.stroke();
    if (nitro > 0.005) {
      var nEnd = N0 + (N1 - N0) * clamp(nitro, 0, 1);
      ctxS.lineWidth = 22;
      ctxS.strokeStyle = boost > 0.05 ? '#c9fbff' : '#2fd8ff';
      ctxS.shadowColor = boost > 0.05 ? '#7ff0ff' : 'rgba(35, 200, 255, .9)'; ctxS.shadowBlur = boost > 0.05 ? 30 : 18;
      ctxS.beginPath(); ctxS.arc(cx, cy, nr2, N0, nEnd); ctxS.stroke();
      ctxS.shadowBlur = 0;
      ctxS.lineWidth = 7; ctxS.strokeStyle = 'rgba(235, 253, 255, .55)';
      ctxS.beginPath(); ctxS.arc(cx, cy, nr2 + 5, N0, nEnd); ctxS.stroke();
    }
    /* N2O label on the arc */
    var la = 20 * DEG;
    ctxS.save();
    ctxS.translate(cx + Math.cos(la) * (nr2 + 2), cy + Math.sin(la) * (nr2 + 2));
    ctxS.rotate(la + Math.PI / 2);
    ctxS.font = 'italic 900 22px "Arial Black", Impact, "Liberation Sans", sans-serif';
    ctxS.textAlign = 'center'; ctxS.textBaseline = 'middle';
    ctxS.fillStyle = nitro > 0.05 ? '#bff6ff' : 'rgba(150, 190, 220, .55)';
    if (nitro > 0.05) { ctxS.shadowColor = '#19e3ff'; ctxS.shadowBlur = 12; }
    ctxS.fillText('N2O', 0, 0);
    ctxS.restore();

    /* red glow behind the needle */
    var na = A0 + (A1 - A0) * clamp(needle, 0, 1);
    var nx = cx + Math.cos(na) * (r - 118), ny = cy + Math.sin(na) * (r - 118);
    var gl = ctxS.createRadialGradient(nx, ny, 2, nx, ny, 74);
    gl.addColorStop(0, 'rgba(255, 54, 74, .32)'); gl.addColorStop(1, 'rgba(255, 54, 74, 0)');
    ctxS.fillStyle = gl; ctxS.beginPath(); ctxS.arc(nx, ny, 76, 0, TAU); ctxS.fill();

    /* RPM needle */
    ctxS.save();
    ctxS.translate(cx, cy); ctxS.rotate(na);
    ctxS.beginPath();
    ctxS.moveTo(-34, -7); ctxS.lineTo(r - 50, -3.5); ctxS.lineTo(r - 44, 0); ctxS.lineTo(r - 50, 3.5); ctxS.lineTo(-34, 7);
    ctxS.closePath();
    ctxS.fillStyle = '#ff475c'; ctxS.shadowColor = 'rgba(255, 40, 70, .95)'; ctxS.shadowBlur = 16; ctxS.fill();
    ctxS.shadowBlur = 0;
    ctxS.strokeStyle = 'rgba(255, 230, 232, .9)'; ctxS.lineWidth = 1.6; ctxS.stroke();
    /* counterweight */
    ctxS.beginPath(); ctxS.arc(-40, 0, 7, 0, TAU); ctxS.fillStyle = '#ff475c'; ctxS.fill();
    ctxS.restore();

    /* hub cap */
    var hub = ctxS.createRadialGradient(cx - 6, cy - 8, 2, cx, cy, 30);
    hub.addColorStop(0, '#c9d6e6'); hub.addColorStop(0.55, '#5c6b80'); hub.addColorStop(1, '#141b28');
    ctxS.beginPath(); ctxS.arc(cx, cy, 27, 0, TAU); ctxS.fillStyle = hub; ctxS.fill();
    ctxS.strokeStyle = 'rgba(225, 240, 255, .45)'; ctxS.lineWidth = 2; ctxS.stroke();
    ctxS.beginPath(); ctxS.arc(cx, cy, 9, 0, TAU); ctxS.fillStyle = '#0b1220'; ctxS.fill();

    /* digital speed + gear on the right, like the reference */
    ctxS.textAlign = 'right'; ctxS.textBaseline = 'alphabetic';
    ctxS.font = 'italic 900 92px "Arial Black", Impact, "Liberation Sans", sans-serif';
    ctxS.fillStyle = '#ffffff'; ctxS.shadowColor = 'rgba(0, 0, 0, .8)'; ctxS.shadowBlur = 8;
    ctxS.fillText(String(Math.round(kmh)), cx + 196, cy + 96);
    ctxS.shadowBlur = 0;
    ctxS.font = '800 22px "Arial Black", Impact, "Liberation Sans", sans-serif';
    ctxS.fillStyle = 'rgba(190, 220, 245, .85)';
    ctxS.fillText('KM/H', cx + 196, cy + 128);
    ctxS.font = 'italic 900 62px "Arial Black", Impact, "Liberation Sans", sans-serif';
    ctxS.fillStyle = '#9fe9ff'; ctxS.shadowColor = '#19e3ff'; ctxS.shadowBlur = 14;
    ctxS.fillText(String(gearFor(kmh)), cx + 196, cy - 34);
    ctxS.shadowBlur = 0;
    ctxS.font = '800 16px "Arial Black", Impact, "Liberation Sans", sans-serif';
    ctxS.fillStyle = 'rgba(160, 200, 230, .7)';
    ctxS.fillText('GEAR', cx + 196, cy - 66);

    /* metal rim */
    var rimG = ctxS.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    rimG.addColorStop(0, '#e8f2ff'); rimG.addColorStop(0.25, '#5e7188'); rimG.addColorStop(0.5, '#0d1420');
    rimG.addColorStop(0.75, '#8fa5bd'); rimG.addColorStop(1, '#1a2636');
    ctxS.beginPath(); ctxS.arc(cx, cy, r, 0, TAU); ctxS.lineWidth = 14; ctxS.strokeStyle = rimG; ctxS.stroke();
    ctxS.beginPath(); ctxS.arc(cx, cy, r - 9, 0, TAU); ctxS.lineWidth = 3; ctxS.strokeStyle = 'rgba(25, 227, 255, .55)'; ctxS.stroke();

    /* boost halo */
    boostGlow = lerp(boostGlow, boost > 0.05 ? 1 : 0, clamp(dt * 8, 0, 1));
    if (boostGlow > 0.02) {
      ctxS.beginPath(); ctxS.arc(cx, cy, r + 6, 0, TAU);
      ctxS.lineWidth = 12; ctxS.strokeStyle = 'rgba(80, 235, 255, ' + (0.65 * boostGlow).toFixed(3) + ')';
      ctxS.shadowColor = '#19e3ff'; ctxS.shadowBlur = 30 * boostGlow; ctxS.stroke(); ctxS.shadowBlur = 0;
    }
    ctxS.restore();
  }

  /* ------------------------------------------------------------------ rotating minimap */
  var mapW = 512, mapC = 256, mapR = 238;
  var mapPulse = 0;
  var v2 = null;

  function drawArrow(ctx, x, y, s, col) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, s * 0.82); ctx.lineTo(0, s * 0.38); ctx.lineTo(-s * 0.72, s * 0.82); ctx.closePath();
    ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, .85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }

  function drawMap(p, route, gates, rivals, traffic, scale) {
    if (!ctxM) return;
    var S = mapW, c = mapC, R = mapR;
    ctxM.clearRect(0, 0, S, S);
    ctxM.save();

    /* dark disc */
    var bg = ctxM.createRadialGradient(c, c, 20, c, c, R);
    bg.addColorStop(0, 'rgba(12, 24, 34, .92)'); bg.addColorStop(1, 'rgba(3, 8, 14, .96)');
    ctxM.beginPath(); ctxM.arc(c, c, R, 0, TAU); ctxM.fillStyle = bg; ctxM.fill();

    ctxM.save();
    ctxM.beginPath(); ctxM.arc(c, c, R, 0, TAU); ctxM.clip();
    /* map rotates with the car: world +Z (car forward) points up on the disc */
    ctxM.translate(c, c);
    ctxM.rotate(Math.PI + p.yaw);
    if (scale) ctxM.scale(scale, scale);
    ctxM.translate(-p.x, -p.z);

    /* roads: slice of the world road network near the player, brightened for contrast */
    var cities = window.SFU_WORLD && window.SFU_WORLD.world ? window.SFU_WORLD.world.cities : null;
    var roads = (window.SFU_WORLD && window.SFU_WORLD.roads) || null;
    ctxM.lineCap = 'round'; ctxM.lineJoin = 'round';
    function strokeRoads(list, wide, col) {
      if (!list || !list.length) return;
      ctxM.strokeStyle = col; ctxM.lineWidth = wide;
      ctxM.beginPath();
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (!r || !r.pts || !r.pts.length) continue;
        for (var j = 0; j < r.pts.length; j++) {
          var q = r.pts[j];
          var x = (q.x !== undefined ? q.x : q[0]), z = (q.z !== undefined ? q.z : q[1]);
          if (j === 0) ctxM.moveTo(x, z); else ctxM.lineTo(x, z);
        }
      }
      ctxM.stroke();
    }
    var roadList = null;
    if (roads && roads.pts) roadList = [roads];
    else if (Array.isArray(roads)) roadList = roads;
    else if (cities && cities.length) {
      roadList = [];
      for (var ci = 0; ci < cities.length; ci++) {
        var cty = cities[ci];
        if (!cty || !cty.roads) continue;
        for (var ri = 0; ri < cty.roads.length; ri++) roadList.push(cty.roads[ri]);
      }
    }
    if (roadList && roadList.length) {
      strokeRoads(roadList, 16, 'rgba(70, 150, 190, .35)');
      strokeRoads(roadList, 7, 'rgba(150, 225, 255, .85)');
    } else if (route && route.length) {
      /* no road data exposed: the route itself still draws a usable road */
      ctxM.strokeStyle = 'rgba(80, 170, 210, .5)'; ctxM.lineWidth = 18;
      ctxM.beginPath();
      for (var a = 0; a < route.length; a++) { var ra = route[a]; if (a === 0) ctxM.moveTo(ra.x, ra.z); else ctxM.lineTo(ra.x, ra.z); }
      ctxM.stroke();
    }

    /* traffic: small grey dots */
    if (traffic && traffic.length) {
      ctxM.fillStyle = 'rgba(190, 200, 215, .65)';
      for (var t = 0; t < traffic.length; t++) {
        var tv = traffic[t];
        if (!tv) continue;
        ctxM.beginPath(); ctxM.arc(tv.x, tv.z, 6, 0, TAU); ctxM.fill();
      }
    }

    /* race route: bright blue line */
    if (route && route.length) {
      ctxM.strokeStyle = 'rgba(25, 227, 255, .3)'; ctxM.lineWidth = 26;
      ctxM.beginPath();
      for (var b = 0; b < route.length; b++) { var rb = route[b]; if (b === 0) ctxM.moveTo(rb.x, rb.z); else ctxM.lineTo(rb.x, rb.z); }
      ctxM.stroke();
      ctxM.strokeStyle = '#19e3ff'; ctxM.lineWidth = 10;
      ctxM.beginPath();
      for (var d = 0; d < route.length; d++) { var rd = route[d]; if (d === 0) ctxM.moveTo(rd.x, rd.z); else ctxM.lineTo(rd.x, rd.z); }
      ctxM.stroke();
    }

    /* rivals: red / orange triangles */
    if (rivals && rivals.length) {
      for (var v = 0; v < rivals.length; v++) {
        var rv = rivals[v];
        if (!rv) continue;
        ctxM.save(); ctxM.translate(rv.x, rv.z); ctxM.rotate(-(rv.yaw || 0));
        drawArrow(ctxM, 0, 0, 13, '#ff4d5e');
        ctxM.restore();
      }
    }

    ctxM.restore();

    /* next gate marker: clamped to the rim with a pulsing ring when off-map */
    if (gates && gates.length) {
      mapPulse += 0.05;
      var g0 = gates[0];
      var dx = g0.x - p.x, dz = g0.z - p.z;
      var gs = scale || 1;
      /* same rotation as the map, then convert to disc space */
      var cs = Math.cos(Math.PI + p.yaw), sn = Math.sin(Math.PI + p.yaw);
      var mx = (dx * cs - dz * sn) * gs, my = (dx * sn + dz * cs) * gs;
      var len = Math.hypot(mx, my), lim = R - 34;
      if (len > lim) { mx *= lim / len; my *= lim / len; }
      var gx = c + mx, gy = c + my;
      var pulse = 0.5 + 0.5 * Math.sin(mapPulse);
      ctxM.beginPath(); ctxM.arc(gx, gy, 20 + pulse * 8, 0, TAU);
      ctxM.strokeStyle = 'rgba(255, 196, 64, ' + (0.85 - pulse * 0.45).toFixed(3) + ')'; ctxM.lineWidth = 4; ctxM.stroke();
      ctxM.beginPath(); ctxM.arc(gx, gy, 12, 0, TAU);
      ctxM.fillStyle = '#ffc240'; ctxM.shadowColor = '#ffb020'; ctxM.shadowBlur = 16; ctxM.fill(); ctxM.shadowBlur = 0;
      ctxM.strokeStyle = 'rgba(40, 20, 0, .8)'; ctxM.lineWidth = 2.5; ctxM.stroke();
    }

    /* player arrow: always at centre, always pointing up */
    ctxM.save(); ctxM.translate(c, c);
    drawArrow(ctxM, 0, 0, 24, '#7dff5a');
    ctxM.restore();

    /* compass N (rotates with the map) */
    var na = Math.PI + p.yaw; /* world -Z is north; rotate with map */
    var nxp = c + Math.sin(na) * (R - 20), nyp = c - Math.cos(na) * (R - 20);
    ctxM.beginPath(); ctxM.arc(nxp, nyp, 15, 0, TAU); ctxM.fillStyle = 'rgba(4, 10, 18, .88)'; ctxM.fill();
    ctxM.strokeStyle = 'rgba(255, 90, 100, .85)'; ctxM.lineWidth = 2.5; ctxM.stroke();
    ctxM.font = '900 17px "Arial Black", Impact, "Liberation Sans", sans-serif'; ctxM.textAlign = 'center'; ctxM.textBaseline = 'middle';
    ctxM.fillStyle = '#ff6a78'; ctxM.fillText('N', nxp, nyp + 1);

    /* rim: metal ring with cyan glow */
    var rimG = ctxM.createLinearGradient(0, 0, S, S);
    rimG.addColorStop(0, '#e9f4ff'); rimG.addColorStop(0.3, '#6a7d94'); rimG.addColorStop(0.55, '#131d2c');
    rimG.addColorStop(0.8, '#93a8c0'); rimG.addColorStop(1, '#1d2b3d');
    ctxM.beginPath(); ctxM.arc(c, c, R, 0, TAU); ctxM.lineWidth = 12; ctxM.strokeStyle = rimG; ctxM.stroke();
    ctxM.beginPath(); ctxM.arc(c, c, R - 8, 0, TAU); ctxM.lineWidth = 3; ctxM.strokeStyle = 'rgba(25, 227, 255, .55)'; ctxM.stroke();
    ctxM.restore();
  }

  /* ------------------------------------------------------------------ helpers */
  function txt(node, s) { if (node && node.textContent !== s) node.textContent = s; }
  function teamN(c) { return c ? c.charCodeAt(0) : 0; }
  var lastTimeStr = '', lastArrowStr = '', lastTone = '', lastWarn = '', lastCd = '', lastOn = null, lastFinish = null;

  /* ------------------------------------------------------------------ main tick */
  function tick() {
    requestAnimationFrame(tick);
    var sfu = window.__sfu;
    if (!sfu) return;
    var p = sfu.player || sfu.car;
    if (!p) return;
    if (hud.classList.contains('hidden')) return;

    var now = performance.now();
    var dt = clamp((now - (tick._t || now)) / 1000, 0, 0.1);
    tick._t = now;

    var speed = Math.abs(p.speed !== undefined ? p.speed : (p.vel ? p.vel : 0));
    var kmh = p.kmh !== undefined ? p.kmh : speed * 3.6;
    var nitro = p.nitro !== undefined ? p.nitro : (p.n2o !== undefined ? p.n2o : 1);
    var boost = p.boost !== undefined ? p.boost : (p.boostT > 0 ? 1 : 0);
    var yaw = p.yaw !== undefined ? p.yaw : 0;
    var rpm01 = clamp(kmh / 320, 0, 1);
    if (boost > 0.05) rpm01 = clamp(rpm01 * 1.08 + 0.04, 0, 1);
    needle = lerp(needle, rpm01, clamp(dt * 7, 0, 1));

    /* 3D turn sign follows the guide anchor in the live scene */
    var S = window.SFU_THREE, scene = window.__sfuScene || (sfu.scene) || null;
    if (S && scene) ensureSign(scene, S);
    if (sign) {
      var s = Math.min(window.innerWidth, window.innerHeight) < 560 || matchMedia('(pointer: coarse)').matches ? 1.42 : 1.88;
      sign.scale.set(s, s, s);
      var gd = sfu.guide || sfu.aim || null;
      var isFinish = gd && (gd.finish || gd.id === 'finish');
      var parts = sign.userData.parts;
      if (parts) {
        var c1 = isFinish ? 0xff9a1f : 0x1b4ff0, c2 = isFinish ? 0x8a3c00 : 0x081a80;
        if (lastFinish !== isFinish) {
          parts.face.color.setHex(c1); parts.side.color.setHex(c2);
          parts.rim.material.color.setHex(isFinish ? 0xffd27a : 0x35d8ff);
          parts.rim2.material.color.setHex(isFinish ? 0xfff0c9 : 0x8ff4ff);
          parts.halo.material.color.setHex(isFinish ? 0xffa020 : 0x1f9bff);
          parts.core.material.color.setHex(isFinish ? 0xffe0a0 : 0x7fe9ff);
          lastFinish = isFinish;
        }
      }
      if (gd && gd.bearing !== undefined) sign.rotation.z = -gd.bearing;
    }

    /* speedo */
    drawSpeedo(kmh, rpm01, nitro, boost, dt, true);
    if (el.nitro) el.nitro.style.width = (clamp(nitro, 0, 1) * 100).toFixed(1) + '%';
    if (el.boost) el.boost.classList.toggle('on', boost > 0.05);

    /* timer card */
    var race = sfu.race || null;
    var timeLeft = sfu.timeLeft !== undefined ? sfu.timeLeft : (race && race.timeLeft !== undefined ? race.timeLeft : (p.time !== undefined ? p.time : null));
    if (timeLeft !== null && timeLeft !== undefined) {
      var tl = Math.max(0, timeLeft), mm = Math.floor(tl / 60), ss = tl - mm * 60;
      var str = mm + ':' + (ss < 10 ? '0' : '') + ss.toFixed(2);
      if (str !== lastTimeStr) { txt(el.time, str); lastTimeStr = str; }
      var low = tl <= 10;
      if (el.time) el.time.classList.toggle('low', low);
      var total = sfu.timeTotal !== undefined ? sfu.timeTotal : (race && race.timeTotal !== undefined ? race.timeTotal : 0);
      if (el.timefill && total > 0) {
        el.timefill.style.width = (clamp(tl / total, 0, 1) * 100).toFixed(1) + '%';
        if (el.timebar) el.timebar.classList.toggle('low', low);
      }
    }

    /* directions */
    var dist = sfu.gateDist !== undefined ? sfu.gateDist : (race && race.gateDist !== undefined ? race.gateDist : null);
    if (dist !== null && dist !== undefined) {
      var ds = Math.round(dist) + ' m';
      if (ds !== lastArrowStr) { txt(el.arrowDist, ds); lastArrowStr = ds; }
    }
    var bearing = sfu.bearing !== undefined ? sfu.bearing : (race && race.bearing !== undefined ? race.bearing : null);
    if (el.arrowIcon && bearing !== null) el.arrowIcon.style.transform = 'rotate(' + bearing.toFixed(0) + 'deg)';
    var finishNow = !!(race && race.finish);
    if (el.arrow && finishNow !== lastFinish) el.arrow.classList.toggle('finish', finishNow);

    /* turn callouts (next turn label comes from the route) */
    var warn = sfu.turnWarn || '';
    if (warn !== lastWarn) { txt(el.turnwarn, warn); if (el.turnwarn) el.turnwarn.classList.toggle('on', !!warn); lastWarn = warn; }
    var cd = sfu.turnDist !== undefined ? sfu.turnDist : null;
    var cds = cd !== null && cd < 90 ? 'TURN IN <b>' + Math.max(0, Math.round(cd)) + '</b> M' : '';
    if (cds !== lastCd) { if (el.turncd) el.turncd.innerHTML = cds; lastCd = cds; }

    /* rotating minimap */
    var route = sfu.route || (race && race.route) || null;
    var gates = sfu.gates || (race && race.gates) || null;
    var rivals = sfu.rivals || null;
    var traffic = sfu.traffic || null;
    var mapScale = sfu.mapScale || 0.55;
    drawMap({ x: p.x || 0, z: p.z || 0, yaw: yaw }, route, gates, rivals, traffic, mapScale);
  }

  if (el.speedo) { spdW = el.speedo.width; spdH = el.speedo.height; spdC.x = spdW / 2; spdC.y = spdH / 2; spdC.r = spdW * 0.42; }
  requestAnimationFrame(tick);
})();
