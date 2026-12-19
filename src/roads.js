// SF Underground - road, sidewalk and wet-asphalt textures painted on a canvas (top-down city map).
// Works offline from file://. No external texture files.

export const ROAD_HALF = 8.0;      // asphalt half width (m)
export const WALK = 5.0;           // sidewalk width (m)
export const WORLD = 1320;
const LINES = Array.from({ length: 12 }, (_, i) => -605 + 110 * i);
// Market Street diagonal
const MA = { x: -385, z: 495 }, MB = { x: 605, z: -605 };

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function drawCity(S, mode) {
  // mode 'color' = albedo, 'rough' = roughness (dark = wet and shiny)
  const c = cnv(S, S), g = c.getContext('2d');
  const k = S / WORLD, W = (m) => m * k;
  const X = (x) => (x + WORLD / 2) * k, Z = (z) => (z + WORLD / 2) * k;
  const rnd = rng(77031);
  const col = mode === 'color';
  g.fillStyle = col ? '#0b0d12' : '#c8c8c8'; g.fillRect(0, 0, S, S);

  // ---- sidewalks (concrete slabs)
  g.fillStyle = col ? '#2b2e35' : '#a6a6a6';
  const sw = ROAD_HALF + WALK;
  for (const l of LINES) { g.fillRect(X(l - sw), 0, W(sw * 2), S); g.fillRect(0, Z(l - sw), S, W(sw * 2)); }
  // Market sidewalks
  g.save(); g.translate(X(MA.x), Z(MA.z)); g.rotate(Math.atan2(MB.z - MA.z, MB.x - MA.x));
  const mLen = Math.hypot(MB.x - MA.x, MB.z - MA.z) * k;
  g.fillStyle = col ? '#2c2f36' : '#a6a6a6'; g.fillRect(0, -W(13.5), mLen, W(27)); g.restore();

  // sidewalk joints
  if (col) {
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = Math.max(1, k * 0.14);
    for (let m = -660; m <= 660; m += 2.4) {
      for (const l of LINES) {
        g.beginPath(); g.moveTo(X(l - sw), Z(m)); g.lineTo(X(l - ROAD_HALF - 0.35), Z(m)); g.stroke();
        g.beginPath(); g.moveTo(X(l + ROAD_HALF + 0.35), Z(m)); g.lineTo(X(l + sw), Z(m)); g.stroke();
        g.beginPath(); g.moveTo(X(m), Z(l - sw)); g.lineTo(X(m), Z(l - ROAD_HALF - 0.35)); g.stroke();
        g.beginPath(); g.moveTo(X(m), Z(l + ROAD_HALF + 0.35)); g.lineTo(X(m), Z(l + sw)); g.stroke();
      }
    }
  }
  // curb edge (light concrete lip + dark gutter line)
  for (const l of LINES) {
    const curb = col ? 'rgba(190,196,206,0.55)' : '#d8d8d8', gut = col ? 'rgba(0,0,0,0.55)' : '#6e6e6e';
    for (const s of [-1, 1]) {
      g.fillStyle = curb; g.fillRect(X(l + s * (ROAD_HALF + 0.32)) - W(0.2), 0, W(0.4), S); g.fillRect(0, Z(l + s * (ROAD_HALF + 0.32)) - W(0.2), S, W(0.4));
      g.fillStyle = gut; g.fillRect(X(l + s * (ROAD_HALF - 0.05)) - W(0.16), 0, W(0.32), S); g.fillRect(0, Z(l + s * (ROAD_HALF - 0.05)) - W(0.16), S, W(0.32));
    }
  }

  // ---- asphalt roads
  const roadCol = col ? '#121419' : '#3a3a3a';
  for (const l of LINES) { g.fillStyle = roadCol; g.fillRect(X(l - ROAD_HALF), 0, W(ROAD_HALF * 2), S); g.fillRect(0, Z(l - ROAD_HALF), S, W(ROAD_HALF * 2)); }
  // Market Street asphalt (wide boulevard)
  g.save(); g.translate(X(MA.x), Z(MA.z)); g.rotate(Math.atan2(MB.z - MA.z, MB.x - MA.x));
  g.fillStyle = col ? '#101218' : '#343434'; g.fillRect(0, -W(9.2), mLen, W(18.4));
  g.fillStyle = col ? 'rgba(190,196,206,0.5)' : '#d0d0d0';
  g.fillRect(0, -W(9.55), mLen, W(0.35)); g.fillRect(0, W(9.2), mLen, W(0.35));
  if (col) {
    // double yellow centre
    g.fillStyle = '#d6a417'; g.fillRect(0, -W(0.42), mLen, W(0.2)); g.fillRect(0, W(0.22), mLen, W(0.2));
    // dashed lanes
    g.fillStyle = 'rgba(235,238,245,0.85)';
    for (let m = 0; m < mLen; m += W(9)) for (const y of [-4.6, 4.6]) g.fillRect(m, y * k - W(0.09), W(3.2), W(0.18));
    // crosswalks along Market
    for (let u = 90; u < mLen; u += W(110)) {
      g.save(); g.translate(u, 0); g.rotate(Math.PI / 2);
      g.fillStyle = 'rgba(232,236,244,0.82)';
      for (let y = -8.4; y < 8.4; y += 1.35) g.fillRect(y * k, -W(2.0), W(0.62), W(4.0));
      g.restore();
    }
  }
  g.restore();

  // ---- grid markings
  const yellow = col ? '#d9a91c' : '#5a5a5a', white = col ? 'rgba(232,236,244,0.88)' : '#6a6a6a', faint = col ? 'rgba(232,236,244,0.32)' : '#555555';
  for (const l of LINES) {
    for (const s of [-1, 1]) {
      // centre double yellow (skip intersections handled by overdraw below)
      g.fillStyle = yellow;
      g.fillRect(X(l - 0.26), 0, W(0.17), S); g.fillRect(X(l + 0.09), 0, W(0.17), S);
      g.fillRect(0, Z(l - 0.26), S, W(0.17)); g.fillRect(0, Z(l + 0.09), S, W(0.17));
    }
    // dashed lane dividers and solid edge lines, drawn between intersections
    for (let i = 0; i < LINES.length; i++) {
      const a = LINES[i] + ROAD_HALF + 3.2, b = LINES[i] + 110 - ROAD_HALF - 3.2;
      if (a >= b) continue;
      for (const lane of [-3.9, 3.9]) {
        g.fillStyle = white;
        for (let m = a; m < b; m += 8) { g.fillRect(X(l + lane - 0.09), Z(m), W(0.18), W(3.1)); g.fillRect(X(m), Z(l + lane - 0.09), W(3.1), W(0.18)); }
      }
      g.fillStyle = faint;
      g.fillRect(X(l - ROAD_HALF + 0.7), Z(a), W(0.16), Z(b) - Z(a)); g.fillRect(X(l + ROAD_HALF - 0.86), Z(a), W(0.16), Z(b) - Z(a));
      g.fillRect(X(a), Z(l - ROAD_HALF + 0.7), Z(b) - Z(a), W(0.16)); g.fillRect(X(a), Z(l + ROAD_HALF - 0.86), Z(b) - Z(a), W(0.16));
    }
  }
  // intersections: clear centre yellow boxes then add crosswalks + stop lines
  for (const lx of LINES) for (const lz of LINES) {
    const s = ROAD_HALF * 2 + 0.4;
    g.fillStyle = roadCol; g.fillRect(X(lx) - W(ROAD_HALF + 0.2), Z(lz) - W(ROAD_HALF + 0.2), W(s), W(s));
    if (!col) continue;
    g.fillStyle = 'rgba(232,236,244,0.8)';
    for (const side of [-1, 1]) {
      // crosswalks on the vertical road (north and south of the box)
      const zc = lz + side * (ROAD_HALF + 1.6);
      for (let x = -7.1; x < 7.1; x += 1.35) g.fillRect(X(lx + x), Z(zc) - W(2.1), W(0.66), W(4.2));
      // crosswalks on the horizontal road
      const xc = lx + side * (ROAD_HALF + 1.6);
      for (let z = -7.1; z < 7.1; z += 1.35) g.fillRect(X(xc) - W(2.1), Z(lz + z), W(4.2), W(0.66));
      // stop lines
      g.fillStyle = 'rgba(232,236,244,0.7)';
      g.fillRect(X(lx + side * -3.9) - (side > 0 ? W(7.2) : 0), Z(lz + side * (ROAD_HALF + 4.4)) - W(0.14), W(7.2), W(0.3));
      g.fillRect(X(lx + side * (ROAD_HALF + 4.4)) - W(0.14), Z(lz + side * 3.9) - (side > 0 ? W(7.2) : 0), W(0.3), W(7.2));
      g.fillStyle = 'rgba(232,236,244,0.8)';
    }
  }

  // ---- surface detail: patches, cracks, tyre wear, manholes, puddles
  if (col) {
    for (let i = 0; i < 900; i++) {
      const onX = rnd() < 0.5, l = LINES[(rnd() * 12) | 0], t = -640 + rnd() * 1280, o = (rnd() * 2 - 1) * (ROAD_HALF - 0.8);
      const x = onX ? t : l + o, z = onX ? l + o : t, r = 0.3 + rnd() * 1.4;
      g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(190,200,215,0.045)';
      g.beginPath(); g.ellipse(X(x), Z(z), W(r) * 2.2, W(r), rnd() * 3, 0, 7); g.fill();
    }
    // tyre-worn wheel paths (slightly darker, glossier in rough map)
    for (const l of LINES) for (const off of [-5.9, -2.5, 2.5, 5.9]) {
      g.fillStyle = 'rgba(0,0,0,0.13)';
      for (const s of [-1, 1]) { const o = off + s * 0.75; g.fillRect(X(l + o - 0.28), 0, W(0.56), S); g.fillRect(0, Z(l + o - 0.28), S, W(0.56)); }
    }
    // manhole covers
    for (let i = 0; i < 60; i++) {
      const l = LINES[(rnd() * 12) | 0], t = -620 + rnd() * 1240, o = (rnd() < 0.5 ? -1 : 1) * (2 + rnd() * 4);
      g.fillStyle = 'rgba(70,74,82,0.85)'; g.beginPath(); g.arc(X(l + o), Z(t), W(0.42), 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = W(0.09); g.stroke();
    }
    // fine speckle
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * S, y = rnd() * S, s = 0.6 + rnd() * 1.8;
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.07)';
      g.fillRect(x, y, s, s);
    }
  } else {
    // roughness: wet asphalt with glossy tyre tracks and puddles
    for (let i = 0; i < 420; i++) {
      const onX = rnd() < 0.5, l = LINES[(rnd() * 12) | 0], t = -640 + rnd() * 1280, o = (rnd() * 2 - 1) * 6.6;
      const x = onX ? t : l + o, z = onX ? l + o : t, r = 0.7 + rnd() * 2.6;
      const gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), W(r));
      gr.addColorStop(0, 'rgba(10,10,10,0.85)'); gr.addColorStop(0.6, 'rgba(30,30,30,0.5)'); gr.addColorStop(1, 'rgba(60,60,60,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(X(x), Z(z), W(r) * 1.9, W(r), rnd() * 3, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(20,20,20,0.5)';
    for (const l of LINES) for (const off of [-5.9, -2.5, 2.5, 5.9]) for (const s of [-1, 1]) {
      const o = off + s * 0.75; g.fillRect(X(l + o - 0.28), 0, W(0.56), S); g.fillRect(0, Z(l + o - 0.28), S, W(0.56));
    }
  }
  return c;
}

export function buildRoadTextures(S = 2048) {
  return { color: drawCity(S, 'color'), rough: drawCity(Math.max(512, S >> 1), 'rough') };
}
