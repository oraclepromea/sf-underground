// SF Underground - San Francisco at night: hills, roads, buildings, landmarks, bridges, props.
import * as THREE from '../vendor/three-bundle.js';
import { R } from './data.js';

export const WORLD_HALF = 660;
const HILLS = [
  [-55, -385, 38, 125], [-330, -470, 34, 120], [220, -540, 36, 108], [-440, -385, 26, 140],
  [-220, -165, 24, 130], [-560, 385, 56, 170], [-110, 550, 34, 140], [495, 330, 26, 140],
  [520, -290, 14, 95], [-560, -560, 18, 150], [20, 110, 13, 120], [-330, -110, 9, 100],
];
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function terrainHeight(x, z) {
  let h = 0;
  for (const [hx, hz, amp, s] of HILLS) {
    const dx = x - hx, dz = z - hz;
    h += amp * Math.exp(-(dx * dx + dz * dz) / (2 * s * s));
  }
  const shore = smoothstep(-660, -560, z);
  return 3 + h * shore;
}

// ------------------------------------------------------------------ small helpers
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// ------------------------------------------------------------------ environment map (for wet roads, car paint, chrome)
export function makeEnvironment(renderer) {
  const c = canvas(1024, 512), g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#05070f'); grad.addColorStop(0.42, '#141b36'); grad.addColorStop(0.52, '#4a2c58');
  grad.addColorStop(0.58, '#b85a36'); grad.addColorStop(0.64, '#2a2036'); grad.addColorStop(1, '#05060a');
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
  const R2 = seededRand(7);
  for (let i = 0; i < 46; i++) { // light streaks on the horizon
    const x = R2() * 1024, y = 235 + R2() * 80, w = 20 + R2() * 110, h = 3 + R2() * 12;
    const cols = ['#ffb060', '#ff5a8a', '#39d5ff', '#ffe6a8', '#b06bff'];
    g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.35 + R2() * 0.4;
    g.fillRect(x, y, w, h);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 9; i++) { // bright neon panels
    const x = R2() * 1024, y = 160 + R2() * 150;
    g.fillStyle = ['#19e3ff', '#ff2bd6', '#ffcf7a', '#9dff00'][i % 4];
    g.fillRect(x, y, 26 + R2() * 60, 8 + R2() * 26);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose(); pmrem.dispose();
  return env;
}

// ------------------------------------------------------------------ facade / sign textures
function facadeTexture(kind, variant) {
  const W = 512, H = 512, c = canvas(W, H), g = c.getContext('2d');
  const R2 = seededRand(101 + kind * 17 + variant * 53);
  const cfg = {
    0: { cols: 8, rows: 5, wall: variant ? '#231f24' : '#1c2029', litP: 0.42, ww: 0.6, wh: 0.52, coolP: 0.08 },
    1: { cols: 10, rows: 10, wall: variant ? '#20242e' : '#181f2c', litP: 0.4, ww: 0.66, wh: 0.55, coolP: 0.22 },
    2: { cols: 12, rows: 22, wall: variant ? '#0d1626' : '#0b1320', litP: 0.46, ww: 0.74, wh: 0.6, coolP: 0.55 },
  }[kind];
  g.fillStyle = cfg.wall; g.fillRect(0, 0, W, H);
  // subtle vertical tone bands
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.012 + R2() * 0.02})`; g.fillRect(R2() * W, 0, 6 + R2() * 30, H); }
  const cw = W / cfg.cols, ch = H / cfg.rows;
  const warm = ['#ffcf82', '#ffbe66', '#ffe2ac', '#ffd292'];
  const cool = ['#bfe0ff', '#9cc8ff', '#d8f0ff'];
  for (let r = 0; r < cfg.rows; r++) {
    for (let col = 0; col < cfg.cols; col++) {
      const ww = cw * cfg.ww, wh = ch * cfg.wh;
      const x = col * cw + (cw - ww) / 2, y = r * ch + (ch - wh) / 2;
      g.fillStyle = '#070c14'; g.fillRect(x - 1.5, y - 1.5, ww + 3, wh + 3);
      const lit = R2() < cfg.litP;
      if (lit) {
        const isCool = R2() < cfg.coolP;
        g.fillStyle = isCool ? cool[(R2() * cool.length) | 0] : warm[(R2() * warm.length) | 0];
        g.globalAlpha = 0.7 + R2() * 0.3;
      } else {
        g.fillStyle = R2() < 0.5 ? '#101a2a' : '#0c1420'; g.globalAlpha = 1;
      }
      g.fillRect(x, y, ww, wh);
      g.globalAlpha = 1;
      if (lit && kind !== 2 && R2() < 0.4) { // mullion
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + ww / 2 - 1, y, 2, wh);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function signTexture(text, color, opts = {}) {
  const vertical = !!opts.vertical;
  const W = vertical ? 160 : 640, H = vertical ? 640 : 160;
  const c = canvas(W, H), g = c.getContext('2d');
  if (opts.bg) {
    g.fillStyle = opts.bg; roundRect(g, 4, 4, W - 8, H - 8, 16); g.fill();
    g.strokeStyle = color; g.lineWidth = 6; g.shadowColor = color; g.shadowBlur = 16;
    roundRect(g, 9, 9, W - 18, H - 18, 12); g.stroke(); g.shadowBlur = 0;
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const draw = (txt, x, y, size, maxW) => {
    g.font = `900 ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;
    g.shadowColor = color; g.shadowBlur = 26; g.fillStyle = color;
    g.fillText(txt, x, y, maxW);
    g.shadowBlur = 10; g.fillStyle = opts.bg ? '#fff8e8' : color; g.globalAlpha = opts.bg ? 0.35 : 0.75;
    g.fillText(txt, x, y, maxW); g.globalAlpha = 1; g.shadowBlur = 0;
  };
  if (vertical) {
    const chars = [...text];
    const step = (H - 30) / chars.length;
    chars.forEach((ch, i) => draw(ch, W / 2, 15 + (i + 0.5) * step, Math.min(112, step * 0.86), W - 24));
  } else {
    let size = 96; if (text.length > 9) size = 80; if (text.length > 13) size = 66;
    draw(text, W / 2, H / 2 + 4, size, W - 36);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function clockTexture() {
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
  g.strokeStyle = '#2a2216'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineWidth = i % 3 === 0 ? 10 : 5;
    g.beginPath(); g.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); g.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110); g.stroke();
  }
  g.lineWidth = 10; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50, 128 - 34); g.stroke();
  g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 14, 128 - 84); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ------------------------------------------------------------------ city map (road texture)
function drawCityMap(S, watermark) {
  const c = canvas(S, S), g = c.getContext('2d');
  const X = (x) => ((x + 660) / 1320) * S, Y = (z) => ((660 - z) / 1320) * S, M = (m) => (m / 1320) * S;
  const rectW = (x0, z0, x1, z1, col) => { g.fillStyle = col; g.fillRect(X(x0), Y(z1), X(x1) - X(x0), Y(z0) - Y(z1)); };
  const R2 = seededRand(23);
  const ROADS = []; for (let i = 0; i < 12; i++) ROADS.push(R(i));

  // ground
  g.fillStyle = '#1f232b'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = R2() < 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.07)';
    g.fillRect(R2() * S, R2() * S, M(1 + R2() * 5), M(1 + R2() * 5));
  }
  // parks
  const parks = [[-385, -165, -275, -55], [165, -605, 275, -495], [275, 385, 385, 495], [-660, 495, -275, 660], [-385, -55, -275, 55]];
  for (const [x0, z0, x1, z1] of parks) {
    rectW(x0 + 10, z0 + 10, x1 - 10, z1 - 10, '#122d20');
    for (let i = 0; i < 160; i++) {
      g.fillStyle = R2() < 0.5 ? 'rgba(60,120,70,0.18)' : 'rgba(0,0,0,0.16)';
      g.beginPath(); g.arc(X(x0 + 12 + R2() * (x1 - x0 - 24)), Y(z0 + 12 + R2() * (z1 - z0 - 24)), M(1.2 + R2() * 3), 0, 7); g.fill();
    }
  }
  // sidewalk slabs along every street
  g.fillStyle = '#333842';
  for (const r of ROADS) { g.fillRect(0, Y(r) - M(12.5), S, M(25)); g.fillRect(X(r) - M(12.5), 0, M(25), S); }
  g.strokeStyle = '#333842'; g.lineWidth = M(27); g.lineCap = 'butt';
  g.beginPath(); g.moveTo(X(-385), Y(495)); g.lineTo(X(605), Y(-605)); g.stroke();
  // Embarcadero plaza sidewalk (wider)
  rectW(-660, -660, 660, -617.5, '#333842');
  // alleys / lots texture
  for (let i = 0; i < 900; i++) {
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(R2() * S, R2() * S, M(1 + R2() * 4), M(1 + R2() * 4));
  }

  // asphalt
  g.fillStyle = '#101216';
  for (const r of ROADS) { g.fillRect(0, Y(r) - M(7.5), S, M(15)); g.fillRect(X(r) - M(7.5), 0, M(15), S); }
  g.strokeStyle = '#101216'; g.lineWidth = M(19);
  g.beginPath(); g.moveTo(X(-385), Y(495)); g.lineTo(X(605), Y(-605)); g.stroke();
  // asphalt wear + wet streaks
  for (const r of ROADS) {
    for (let i = 0; i < 46; i++) {
      g.fillStyle = R2() < 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.22)';
      const x = -660 + R2() * 1320, w = 8 + R2() * 40, zz = (R2() - 0.5) * 12;
      g.fillRect(X(x), Y(r + zz) - M(1 + R2() * 2.4), M(w), M(1.4 + R2() * 2.6));
      g.fillRect(X(r + zz) - M(1 + R2() * 2.2), Y(x), M(1.4 + R2() * 2.4), M(w));
    }
  }

  // lane markings
  g.lineCap = 'butt';
  for (let k = 0; k < 12; k++) {
    const r = ROADS[k];
    for (let m = 0; m < 11; m++) {
      const a = ROADS[m] + 11.5, b = ROADS[m + 1] - 11.5;
      // horizontal road r, segment x in [a,b]
      g.strokeStyle = 'rgba(238,186,62,0.85)'; g.lineWidth = Math.max(1.2, M(0.24));
      for (const off of [-0.3, 0.3]) { g.beginPath(); g.moveTo(X(a), Y(r + off)); g.lineTo(X(b), Y(r + off)); g.stroke(); }
      g.strokeStyle = 'rgba(230,232,238,0.5)'; g.lineWidth = Math.max(1, M(0.18));
      g.setLineDash([M(3), M(5)]);
      for (const off of [-3.75, 3.75]) { g.beginPath(); g.moveTo(X(a), Y(r + off)); g.lineTo(X(b), Y(r + off)); g.stroke(); }
      // vertical road r, segment z in [a,b]
      g.strokeStyle = 'rgba(238,186,62,0.85)'; g.lineWidth = Math.max(1.2, M(0.24)); g.setLineDash([]);
      for (const off of [-0.3, 0.3]) { g.beginPath(); g.moveTo(X(r + off), Y(a)); g.lineTo(X(r + off), Y(b)); g.stroke(); }
      g.strokeStyle = 'rgba(230,232,238,0.5)'; g.lineWidth = Math.max(1, M(0.18)); g.setLineDash([M(3), M(5)]);
      for (const off of [-3.75, 3.75]) { g.beginPath(); g.moveTo(X(r + off), Y(a)); g.lineTo(X(r + off), Y(b)); g.stroke(); }
      g.setLineDash([]);
    }
    // edge lines
    g.strokeStyle = 'rgba(220,222,228,0.28)'; g.lineWidth = Math.max(1, M(0.16));
    for (const off of [-6.9, 6.9]) {
      g.beginPath(); g.moveTo(0, Y(r + off)); g.lineTo(S, Y(r + off)); g.stroke();
      g.beginPath(); g.moveTo(X(r + off), 0); g.lineTo(X(r + off), S); g.stroke();
    }
  }
  // market street markings
  {
    const ax = -385, az = 495, bx = 605, bz = -605;
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    const line = (off, col, wm, dash) => {
      g.strokeStyle = col; g.lineWidth = Math.max(1, M(wm)); g.setLineDash(dash ? [M(dash[0]), M(dash[1])] : []);
      g.beginPath(); g.moveTo(X(ax + nx * off), Y(az + nz * off)); g.lineTo(X(bx + nx * off), Y(bz + nz * off)); g.stroke();
    };
    line(-0.32, 'rgba(238,186,62,0.85)', 0.24); line(0.32, 'rgba(238,186,62,0.85)', 0.24);
    line(-4.6, 'rgba(230,232,238,0.5)', 0.18, [3, 5]); line(4.6, 'rgba(230,232,238,0.5)', 0.18, [3, 5]);
    g.setLineDash([]);
  }
  // cable car rails on California St (north lane)
  {
    const rz = -388.7;
    g.strokeStyle = 'rgba(150,158,172,0.65)'; g.lineWidth = Math.max(1, M(0.16));
    for (const off of [-0.62, 0.62]) { g.beginPath(); g.moveTo(0, Y(rz + off)); g.lineTo(S, Y(rz + off)); g.stroke(); }
    g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = Math.max(1, M(0.1));
    g.beginPath(); g.moveTo(0, Y(rz)); g.lineTo(S, Y(rz)); g.stroke();
  }
  // crosswalks
  g.fillStyle = 'rgba(232,234,240,0.42)';
  for (const rx of ROADS) for (const rz of ROADS) {
    for (const s of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        g.fillRect(X(rx + i * 1.8 - 0.5), Y(rz + s * 11.6 + 1.4), M(1.0), M(2.8)); // across vertical road
        g.fillRect(X(rx + s * 11.6 - 1.4), Y(rz + i * 1.8 + 0.5), M(2.8), M(1.0)); // across horizontal road
      }
    }
  }
  // crooked Lombard block: red brick + hedges
  {
    const zs = [-495];
    const zz = [-2.6, 2.8, -2.8, 2.8, -2.8, 2.8, -2.6];
    const xs = [-385, -366, -347, -328, -309, -290, -275];
    const path = () => { g.beginPath(); g.moveTo(X(-385), Y(zs[0])); for (let i = 1; i < xs.length; i++) g.lineTo(X(xs[i]), Y(zs[0] + zz[i])); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#d8c7a4'; g.lineWidth = M(8.8); path(); g.stroke();
    g.strokeStyle = '#7c2e24'; g.lineWidth = M(7.4); path(); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = M(0.25);
    for (let k = 0; k < 16; k++) { g.beginPath(); g.moveTo(X(-385 + k * 7), Y(zs[0] - 3.6)); g.lineTo(X(-385 + k * 7), Y(zs[0] + 3.6)); g.stroke(); }
    g.fillStyle = '#1d4a2a';
    for (let i = 1; i < xs.length - 1; i++) {
      const zz2 = zs[0] + (zz[i] > 0 ? -6.6 : 6.6);
      g.beginPath(); g.arc(X(xs[i]), Y(zz2), M(2.6), 0, 7); g.fill();
    }
  }
  // waterfront promenade
  rectW(-660, -712, 660, -660, '#2a2e37');
  for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(X(-650 + R2() * 1300), Y(-708 + R2() * 44), M(1 + R2() * 4), M(0.4)); }
  // pier bases
  for (const px of [-440, -220, 55, 275, 470]) rectW(px - 11, -790, px + 11, -700, '#22262e');
  if (watermark) {
    g.font = `900 ${Math.round(S * 0.075)}px "Arial Black", sans-serif`; g.textAlign = 'center';
    g.fillStyle = 'rgba(25,227,255,0.05)'; g.fillText('SF UNDERGROUND', X(110), Y(110));
  }
  return c;
}

function drawRoughMap(S) {
  const c = canvas(S, S), g = c.getContext('2d');
  const X = (x) => ((x + 660) / 1320) * S, Y = (z) => ((660 - z) / 1320) * S, M = (m) => (m / 1320) * S;
  const R2 = seededRand(91);
  g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, S, S); // concrete/parks: rough
  g.fillStyle = '#6e6e6e';
  for (let i = 0; i < 12; i++) { g.fillRect(0, Y(R(i)) - M(7.5), S, M(15)); g.fillRect(X(R(i)) - M(7.5), 0, M(15), S); }
  g.strokeStyle = '#6e6e6e'; g.lineWidth = M(19); g.beginPath(); g.moveTo(X(-385), Y(495)); g.lineTo(X(605), Y(-605)); g.stroke();
  // puddles: smooth, dark on the roughness map
  for (let i = 0; i < 12; i++) for (let k = 0; k < 26; k++) {
    const along = -650 + R2() * 1300, off = (R2() - 0.5) * 13, rx = M(3 + R2() * 9), ry = M(1 + R2() * 3.4);
    g.fillStyle = `rgba(18,18,18,${0.35 + R2() * 0.5})`;
    g.beginPath(); g.ellipse(X(along), Y(R(i) + off), rx, ry, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(X(R(i) + off), Y(along), ry, rx, 0, 0, 7); g.fill();
  }
  for (let k = 0; k < 60; k++) {
    const t = R2(), x = -385 + t * 990, z = 495 - t * 1100, off = (R2() - 0.5) * 15;
    g.fillStyle = `rgba(18,18,18,${0.4 + R2() * 0.4})`;
    g.beginPath(); g.ellipse(X(x + off), Y(z), M(3 + R2() * 8), M(1.2 + R2() * 3), 0.8, 0, 7); g.fill();
  }
  return c;
}

// ------------------------------------------------------------------ world
export function buildWorld(renderer, opts = {}) {
  const isMobile = !!opts.mobile;
  const scene = new THREE.Scene();
  const FOG_COLOR = 0x121829;
  scene.fog = new THREE.FogExp2(FOG_COLOR, 0.00102);
  const env = makeEnvironment(renderer);
  scene.environment = env;
  scene.environmentIntensity = 0.75;

  // ---- sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x03050c) }, mid: { value: new THREE.Color(0x131a36) }, bot: { value: new THREE.Color(0x33253f) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      void main(){ vec3 d = normalize(vP); float h = d.y;
        vec3 c = mix(bot, mid, smoothstep(-0.02, 0.2, h)); c = mix(c, top, smoothstep(0.15, 0.75, h));
        float st = step(0.9975, hash(floor(d * 220.0))); c += st * smoothstep(0.12, 0.5, h) * vec3(0.7, 0.78, 0.9);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);
  // moon + halo
  const moon = new THREE.Mesh(new THREE.CircleGeometry(70, 32), new THREE.MeshBasicMaterial({ color: 0xe8eeff, fog: false }));
  moon.position.set(-900, 900, -2400); moon.lookAt(0, 0, 0); scene.add(moon);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(340, 32), new THREE.MeshBasicMaterial({ color: 0x8fa4e8, transparent: true, opacity: 0.06, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.copy(moon.position); halo.lookAt(0, 0, 0); halo.translateZ(-2); scene.add(halo);

  // ---- lights
  scene.add(new THREE.HemisphereLight(0x627ac0, 0x1d1712, 0.95));
  const moonLight = new THREE.DirectionalLight(0x93a8ff, 0.7);
  moonLight.position.set(-400, 500, -300);
  scene.add(moonLight);

  // ---- terrain
  const mapS = isMobile ? 2048 : 4096;
  const mapTex = new THREE.CanvasTexture(drawCityMap(mapS, true));
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const roughTex = new THREE.CanvasTexture(drawRoughMap(1024));
  roughTex.anisotropy = 4;
  const SEG = isMobile ? 128 : 180;
  const tGeo = new THREE.PlaneGeometry(1320, 1320, SEG, SEG);
  tGeo.rotateX(-Math.PI / 2);
  const pos = tGeo.attributes.position, uv = tGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
    uv.setXY(i, (x + 660) / 1320, (z + 660) / 1320);
  }
  pos.needsUpdate = true; uv.needsUpdate = true;
  tGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({
    map: mapTex, roughnessMap: roughTex, roughness: 1.0, metalness: 0.12, envMapIntensity: 1.15,
  }));
  scene.add(terrain);

  // ---- water + promenade
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 5200), new THREE.MeshStandardMaterial({
    color: 0x061424, roughness: 0.1, metalness: 0.85, envMapIntensity: 1.1,
  }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.25, -700 - 2600);
  scene.add(water);
  const quayMat = new THREE.MeshStandardMaterial({ color: 0x2b2f39, roughness: 0.85, metalness: 0.1 });
  const quay = new THREE.Mesh(new THREE.BoxGeometry(1400, 5, 50), quayMat); quay.position.set(0, 0.5, -684); scene.add(quay);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.7, roughness: 0.4 });
  for (const px of [-440, -220, 55, 275, 470]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(22, 3, 92), quayMat); pier.position.set(px, 1.0, -748); scene.add(pier);
    const shed = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 26), new THREE.MeshStandardMaterial({ color: 0x2d323d, roughness: 0.8 })); shed.position.set(px, 6, -770); scene.add(shed);
  }
  // pier lamps
  {
    const geo = new THREE.SphereGeometry(0.5, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd08a });
    const inst = new THREE.InstancedMesh(geo, mat, 5 * 8 + 60);
    let n = 0; const m = new THREE.Matrix4();
    for (const px of [-440, -220, 55, 275, 470]) for (let k = 0; k < 8; k++) { m.setPosition(px + (k % 2 ? 9 : -9), 3.2, -710 - k * 11); inst.setMatrixAt(n++, m); }
    for (let k = 0; k < 60; k++) { m.setPosition(-650 + k * 22, 7.5, -700); inst.setMatrixAt(n++, m); }
    inst.count = n; scene.add(inst);
  }

  // ---- colliders
  const colliders = [];
  const hash = new Map();
  const CELL = 80;
  let stamp = 0;
  function addCollider(x0, x1, z0, z1) {
    const b = { x0, x1, z0, z1, mark: 0 };
    colliders.push(b);
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
      const k = cx + ',' + cz; if (!hash.has(k)) hash.set(k, []); hash.get(k).push(b);
    }
    return b;
  }
  const _res = { hit: false, px: 0, pz: 0, nx: 0, nz: 0, depth: 0 };
  function collideCircle(x, z, r) {
    stamp++;
    let pushX = 0, pushZ = 0, nx = 0, nz = 0, maxDepth = 0, hit = false;
    const c0x = Math.floor((x - r) / CELL), c1x = Math.floor((x + r) / CELL), c0z = Math.floor((z - r) / CELL), c1z = Math.floor((z + r) / CELL);
    for (let cx = c0x; cx <= c1x; cx++) for (let cz = c0z; cz <= c1z; cz++) {
      const arr = hash.get(cx + ',' + cz); if (!arr) continue;
      for (const b of arr) {
        if (b.mark === stamp) continue; b.mark = stamp;
        const px = Math.max(b.x0, Math.min(x, b.x1)), pz = Math.max(b.z0, Math.min(z, b.z1));
        let dx = x - px, dz = z - pz; const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        let depth, ux, uz;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); depth = r - d; ux = dx / d; uz = dz / d; }
        else { // center inside the box: push out along the nearest face
          const l = x - b.x0, rr = b.x1 - x, t = z - b.z0, bb = b.z1 - z;
          const mn = Math.min(l, rr, t, bb);
          if (mn === l) { ux = -1; uz = 0; depth = l + r; } else if (mn === rr) { ux = 1; uz = 0; depth = rr + r; }
          else if (mn === t) { ux = 0; uz = -1; depth = t + r; } else { ux = 0; uz = 1; depth = bb + r; }
        }
        pushX += ux * depth; pushZ += uz * depth; nx += ux; nz += uz; hit = true;
        if (depth > maxDepth) maxDepth = depth;
      }
    }
    if (hit) {
      const nl = Math.hypot(nx, nz) || 1;
      _res.hit = true; _res.px = x + pushX; _res.pz = z + pushZ; _res.nx = nx / nl; _res.nz = nz / nl; _res.depth = maxDepth;
    } else { _res.hit = false; _res.px = x; _res.pz = z; _res.nx = 0; _res.nz = 0; _res.depth = 0; }
    return _res;
  }

  // ---- buildings (instanced)
  const buildings = [];
  const R2 = seededRand(1337);
  const specials = new Set(['2,4', '7,0', '8,3', '6,6', '8,9']); // Alamo, Coit, Transamerica, Union Sq, Dolores
  for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) {
    if (specials.has(i + ',' + j)) continue;
    if (j === 10 && i <= 2) continue; // Golden Gate Park blocks
    const cx = -550 + 110 * i, cz = -550 + 110 * j;
    let rects = [];
    const roll = R2();
    if (roll < 0.24) rects.push([cx - 37, cz - 37, cx + 37, cz + 37]);
    else if (roll < 0.55) {
      const gap = 2.5, s = cx + (R2() - 0.5) * 12;
      rects.push([cx - 39, cz - 36, s - gap, cz + 36], [s + gap, cz - 36, cx + 39, cz + 36]);
    } else if (roll < 0.86) {
      const gap = 2.5, s = cz + (R2() - 0.5) * 12;
      rects.push([cx - 36, cz - 39, cx + 36, s - gap], [cx - 36, s + gap, cx + 36, cz + 39]);
    } else {
      rects.push([cx - 39, cz - 39, cx - 2, cz - 2], [cx + 2, cz - 39, cx + 39, cz - 2], [cx - 39, cz + 2, cx - 2, cz + 39], [cx + 2, cz + 2, cx + 39, cz + 39]);
    }
    rects = rects.map(([x0, z0, x1, z1]) => {
      const inset = R2() * 3.5;
      return [x0 + inset, z0 + inset, x1 - inset, z1 - inset];
    });
    for (const [x0, z0, x1, z1] of rects) {
      const bx = (x0 + x1) / 2, bz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
      // keep Market Street corridor clear
      const mdx = 990, mdz = -1100, ml = Math.hypot(mdx, mdz);
      const t = Math.max(0, Math.min(1, ((bx + 385) * mdx + (bz - 495) * mdz) / (ml * ml)));
      const mx = -385 + mdx * t, mz = 495 + mdz * t;
      if (Math.hypot(bx - mx, bz - mz) < 15 + Math.max(w, d) * 0.5) continue;
      const dd = Math.hypot(bx - 300, bz + 350);
      let h;
      if (dd < 260) h = 26 + R2() * 58 * (1 - dd / 340);
      else if (dd < 430) h = 13 + R2() * 26;
      else h = 8.5 + R2() * 14;
      if (R2() < 0.07) h = 6 + R2() * 5;
      const base = Math.min(terrainHeight(x0, z0), terrainHeight(x1, z0), terrainHeight(x0, z1), terrainHeight(x1, z1)) - 2;
      const cat = h < 22 ? 0 : h < 48 ? 1 : 2;
      buildings.push({ x: bx, z: bz, w, d, h, base, cat, v: R2() < 0.5 ? 0 : 1, y0: terrainHeight(bx, bz) });
      addCollider(x0, x1, z0, z1);
    }
  }
  {
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x14161d, roughness: 0.9, metalness: 0.1 });
    const inst = {};
    for (const b of buildings) {
      const key = b.cat + ':' + b.v;
      if (!inst[key]) {
        const tex = facadeTexture(b.cat, b.v);
        const mat = new THREE.MeshStandardMaterial({
          map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.95, roughness: 0.78, metalness: 0.1,
        });
        inst[key] = { mesh: null, list: [], mats: [mat, mat, roofMat, roofMat, mat, mat] };
      }
      inst[key].list.push(b);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), col = new THREE.Color();
    for (const key in inst) {
      const g = inst[key], arr = g.list;
      const mesh = new THREE.InstancedMesh(boxGeo, g.mats, arr.length);
      arr.forEach((b, i) => {
        p3.set(b.x, b.base + b.h / 2, b.z); s3.set(b.w, b.h, b.d); q.identity();
        m4.compose(p3, q, s3); mesh.setMatrixAt(i, m4);
        const tint = 0.82 + ((b.x * 13 + b.z * 7) % 10) / 10 * 0.28;
        col.setRGB(tint, tint * (0.96 + b.v * 0.05), tint * (1.0 + b.v * 0.04));
        mesh.setColorAt(i, col);
      });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
    }
  }

  // ---- neon signs + billboards
  const signMats = [];
  const signTextures = new Map();
  function getSign(text, color, o = {}) {
    const key = text + color + (o.vertical ? 'v' : 'h') + (o.bg || '');
    if (!signTextures.has(key)) signTextures.set(key, signTexture(text, color, o));
    return signTextures.get(key);
  }
  function addSignPlane(text, color, x, y, z, w, h, rotY, vertical, bg, flicker) {
    const mat = new THREE.MeshBasicMaterial({ map: getSign(text, color, { vertical, bg }), transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = rotY || 0; scene.add(m);
    if (flicker) signMats.push({ mat, base: 1, phase: Math.random() * 10, speed: 2 + Math.random() * 6, depth: 0.25 });
    return m;
  }
  const H_SIGNS = [['NOODLES', '#ff3b55'], ['HOTEL', '#25dcff'], ['JAZZ CLUB', '#ff2bd6'], ['RAMEN', '#ffb400'], ['LIVE MUSIC', '#a06bff'],
    ['ARCADE', '#00ffb3'], ['24H DINER', '#ff6a00'], ['TATTOO', '#ff2b6b'], ['VINYL', '#ffe14d'], ['MOTEL', '#ff3b30'], ['CINEMA', '#3fa9ff'], ['BAY CITY', '#19e3ff']];
  const C_SIGNS = [['GOLDEN DRAGON', '#ff4d3a'], ['LUCKY 8', '#ffd24a'], ['DIM SUM', '#ff3355'], ['TEA HOUSE', '#ffae00'], ['JADE PALACE', '#3cff9a'], ['PHO 88', '#ff7a3c']];
  const V_SIGNS = [['HOTEL', '#ff3b55'], ['NOODLES', '#ffd24a'], ['LOTUS', '#ff4fd8'], ['JADE', '#2fe28a'], ['BAR', '#25dcff'], ['OPEN', '#ff4040']];
  let signCount = 0;
  for (const b of buildings) {
    if (signCount > 34) break;
    if (R2() > 0.2) continue;
    if (b.cat === 2 && b.h > 30) continue;
    const inChinatown = b.x > -60 && b.x < 170 && b.z > -390 && b.z < -160;
    const face = (R2() * 4) | 0;
    const size = 6.6, hs = 1.75;
    const sy = b.y0 + 4.2 + R2() * 2.6;
    if (face === 0 || face === 2) { // faces +z / -z
      const zf = face === 0 ? b.z + b.d / 2 + 0.12 : b.z - b.d / 2 - 0.12;
      const rotY = face === 0 ? 0 : Math.PI;
      if (b.w < 12) continue;
      const [text, color] = inChinatown ? C_SIGNS[(R2() * C_SIGNS.length) | 0] : H_SIGNS[(R2() * H_SIGNS.length) | 0];
      addSignPlane(text, color, b.x + (R2() - 0.5) * (b.w - size - 1), sy, zf, size, hs, rotY, false, null, R2() < 0.4);
    } else {
      if (b.d < 12) continue;
      const xf = face === 1 ? b.x + b.w / 2 + 0.12 : b.x - b.w / 2 - 0.12;
      const rotY = face === 1 ? Math.PI / 2 : -Math.PI / 2;
      const [text, color] = inChinatown ? V_SIGNS[(R2() * V_SIGNS.length) | 0] : V_SIGNS[(R2() * V_SIGNS.length) | 0];
      addSignPlane(text, inChinatown ? color : V_SIGNS[(R2() * V_SIGNS.length) | 0][1], xf, sy + 2.2, b.z + (R2() - 0.5) * (b.d - 5), 1.5, 6.0, rotY, true, inChinatown ? '#1a0606' : '#07070f', R2() < 0.35);
      // second sign lower
      if (R2() < 0.5) addSignPlane(text, color, xf, b.y0 + 2.4, b.z - 3, 1.1, 4.2, rotY, true, '#07070f', false);
    }
    signCount++;
  }
  // rooftop billboards downtown
  const BILLBOARDS = [['SF UNDERGROUND', '#ff2bd6', '#0a0614'], ['KOBE FUEL', '#ffd400', '#160c00'], ['AURELIA', '#19e3ff', '#04101a'], ['FOG FM 98.7', '#ffffff', '#2c1458'], ['VORTEX V8', '#ff7a2f', '#120604'], ['NITROUS X', '#9dff00', '#0a1400']];
  {
    const tall = buildings.filter((b) => b.cat >= 1 && b.h > 30 && b.x > 0 && b.z < 0).sort((a, b) => b.h - a.h).slice(0, 6);
    tall.forEach((b, i) => {
      const [txt, col, bg] = BILLBOARDS[i % BILLBOARDS.length];
      const top = b.y0 + b.h;
      addSignPlane(txt, col, b.x, top + 5.5, b.z - b.d / 2 - 0.6, 15, 4.2, Math.PI, false, bg, i % 2 === 0);
    });
  }

  // ---- street lamps (instanced)
  {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 6.6, 6); poleGeo.translate(0, 3.3, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x20232b, metalness: 0.6, roughness: 0.5 });
    const armGeo = new THREE.BoxGeometry(1.5, 0.09, 0.1);
    const headGeo = new THREE.BoxGeometry(0.9, 0.2, 0.42);
    const headMat = new THREE.MeshBasicMaterial({ color: 0xffdcb0, toneMapped: false });
    const list = [];
    for (let k = 0; k < 12; k++) {
      const r = R(k);
      for (let s = -592; s <= 600; s += 52) {
        const side = ((Math.round(s / 52)) % 2 === 0) ? 1 : -1;
        // road along z at x = r: pole on the sidewalk, lamp arm reaching over the asphalt
        list.push({ px: r + side * 9.6, pz: s, hx: r + side * 7.9, hz: s, rot: 0 });
        // road along x at z = r
        list.push({ px: s + 13, pz: r - side * 9.6, hx: s + 13, hz: r - side * 7.9, rot: Math.PI / 2 });
      }
    }
    for (let x = -615; x <= 615; x += 46) list.push({ px: x, pz: -672, hx: x, hz: -666, rot: Math.PI / 2, prom: true });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, list.length);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, list.length);
    const heads = new THREE.InstancedMesh(headGeo, headMat, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    list.forEach((L, i) => {
      const gy = L.prom ? 2.95 : terrainHeight(L.px, L.pz) - 0.1;
      const gh = L.prom ? 2.95 : terrainHeight(L.hx, L.hz) - 0.1;
      q.setFromEuler(e.set(0, L.rot || 0, 0)); sc.set(1, 1, 1);
      p.set(L.px, gy, L.pz); m.compose(p, q, sc); poles.setMatrixAt(i, m);
      p.set((L.px + L.hx) / 2, gh + 6.45, (L.pz + L.hz) / 2); m.compose(p, q, sc); arms.setMatrixAt(i, m);
      p.set(L.hx, gh + 6.42, L.hz); sc.set(1.15, 1.3, 1.2); m.compose(p, q, sc); heads.setMatrixAt(i, m); sc.set(1, 1, 1);
    });
    poles.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
    scene.add(poles, arms, heads);
  }

  // ---- trees
  {
    const R4 = seededRand(777);
    const spots = [];
    const scatter = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) spots.push([x0 + R4() * (x1 - x0), z0 + R4() * (z1 - z0)]); };
    scatter(-378, -158, -292, -70, 12); // Alamo
    scatter(172, -598, 268, -500, 9);   // Coit
    scatter(282, 392, 378, 488, 11);    // Dolores
    scatter(-650, 505, -285, 650, 28);  // GGP
    scatter(62, 62, 158, 158, 7);       // Union Square
    scatter(62, -52, 158, 52, 6);       // park south of Union Sq
    for (let x = -560; x <= 560; x += 44) if (Math.min(...[440, 220, 55, 275, 470].map((p) => Math.abs(p - x))) > 18) spots.push([x + R4() * 6, -676 + R4() * 8]);
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 3.4, 6); trunkGeo.translate(0, 1.7, 0);
    const leafGeo = new THREE.IcosahedronGeometry(2.6, 1);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x143222, roughness: 0.9, flatShading: true });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    spots.forEach(([x, z], i) => {
      const gy = z < -660 ? 3.0 : terrainHeight(x, z);
      const sc = 0.8 + R4() * 0.6;
      p.set(x, gy, z); s.set(sc, sc, sc); m.compose(p, q, s); trunks.setMatrixAt(i, m);
      p.set(x, gy + 3.2 * sc + 1.6 * sc, z); s.set(sc * (0.9 + R4() * 0.3), sc * (0.85 + R4() * 0.3), sc); m.compose(p, q, s); leaves.setMatrixAt(i, m);
    });
    scene.add(trunks, leaves);
  }

  // ---- landmarks ----------------------------------------------------------
  const concrete = new THREE.MeshStandardMaterial({ color: 0xc2c8d2, roughness: 0.7, metalness: 0.12, emissive: 0x1c2436, emissiveIntensity: 0.55 });
  // Transamerica Pyramid at (330,-220)
  {
    const bx = 330, bz = -220, y0 = terrainHeight(bx, bz);
    const grp = new THREE.Group(); grp.position.set(bx, y0, bz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(36, 28, 36), concrete); base.position.y = 13; grp.add(base);
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(25, 132, 4), concrete); pyr.rotation.y = Math.PI / 4; pyr.position.y = 28 + 66; grp.add(pyr);
    for (const sx of [-1, 1]) { const wing = new THREE.Mesh(new THREE.BoxGeometry(9, 50, 20), concrete); wing.position.set(sx * 21, 28 + 25, 0); grp.add(wing); }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.1, 36, 6), concrete); spire.position.y = 160 + 16; grp.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); beacon.position.y = 198; grp.add(beacon);
    // window strips up the pyramid faces
    for (let k = 0; k < 14; k++) {
      const s = 3 + k * 3.6, y = 34 + k * 9.0, w = Math.max(2, 34 - s * 2.3);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, w + 0.3), new THREE.MeshBasicMaterial({ color: 0xffd894 }));
      strip.position.y = y; strip.rotation.y = 0; strip.scale.set(0.98, 1, 0.7); grp.add(strip);
    }
    scene.add(grp); addCollider(bx - 19, bx + 19, bz - 19, bz + 19);
  }
  // Coit Tower at (220,-550)
  {
    const bx = 220, bz = -550, y0 = terrainHeight(bx, bz);
    const grp = new THREE.Group(); grp.position.set(bx, y0, bz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(18, 10, 18), concrete); base.position.y = 4; grp.add(base);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 7.2, 56, 20), new THREE.MeshStandardMaterial({ color: 0xe6dfcf, roughness: 0.75, emissive: 0x2e2a22, emissiveIntensity: 0.6 }));
    tower.position.y = 9 + 28; grp.add(tower);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 6.2, 3.5, 20), concrete); crown.position.y = 66.5; grp.add(crown);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 5, 12), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); lantern.position.y = 70; grp.add(lantern);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); beacon.position.y = 74; grp.add(beacon);
    scene.add(grp); addCollider(bx - 10, bx + 10, bz - 10, bz + 10);
  }
  // Painted Ladies on Alamo Square
  {
    const cols = ['#f29bb4', '#8fb7e8', '#f2d27a', '#9fdcc4', '#c7a3e8', '#f2a07a'];
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.8 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.7, emissive: 0x332e24, emissiveIntensity: 0.4 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd68a });
    cols.forEach((col, i) => {
      const hx = -303, hz = -148 + i * 12.7, y0 = terrainHeight(hx, hz);
      const g2 = new THREE.Group(); g2.position.set(hx, y0, hz);
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.75, emissive: new THREE.Color(col).multiplyScalar(0.12) });
      const body = new THREE.Mesh(new THREE.BoxGeometry(12, 13, 11), mat); body.position.y = 6.5; g2.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 5.2, 4), dark); roof.rotation.y = Math.PI / 4; roof.position.y = 13 + 2.6; roof.scale.z = 0.92; g2.add(roof);
      const bay = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8, 5.4), white); bay.position.set(-6.6, 6.2, 0); g2.add(bay);
      for (const yy of [4.6, 8.7, 12.8]) { const band = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.4, 11.5), white); band.position.y = yy; g2.add(band); }
      for (const wz of [-3.2, 0, 3.2]) for (const wy of [2.6, 6.6, 10.4]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), winMat); w.position.set(-7.83, wy, wz); w.rotation.y = -Math.PI / 2; g2.add(w);
      }
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 1.8), dark); door.position.set(-6.05, 1.7, 2.8); g2.add(door);
      scene.add(g2); addCollider(hx - 7, hx + 6.5, hz - 5.7, hz + 5.7);
    });
  }
  // Chinatown Dragon Gate at (55,-330)
  {
    const gx = 55, gz = -330, y0 = terrainHeight(gx, gz);
    const grp = new THREE.Group(); grp.position.set(gx, y0, gz);
    const red = new THREE.MeshStandardMaterial({ color: 0xb3252c, roughness: 0.55, metalness: 0.15, emissive: 0x3a090b, emissiveIntensity: 0.7 });
    const green = new THREE.MeshStandardMaterial({ color: 0x1f7a4d, roughness: 0.5, metalness: 0.2, emissive: 0x06281a, emissiveIntensity: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8b53a, roughness: 0.35, metalness: 0.8, emissive: 0x4a3408, emissiveIntensity: 0.7 });
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.3, 8.4, 1.3), red); p.position.set(sx * 9.6, 4.2, 0); grp.add(p);
      const st = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 2.0), concrete); st.position.set(sx * 9.6, 0.45, 0); grp.add(st);
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); lan.position.set(sx * 4.6, 8.0, 0); grp.add(lan);
      addCollider(gx + sx * 9.6 - 0.75, gx + sx * 9.6 + 0.75, gz - 0.75, gz + 0.75);
    }
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(25, 0.9, 1.9), green); beam1.position.y = 8.7; grp.add(beam1);
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(27, 0.45, 3.1), green); roof1.position.y = 9.45; grp.add(roof1);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(17, 0.9, 1.7), red); beam2.position.y = 10.3; grp.add(beam2);
    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(20, 0.45, 2.8), green); roof2.position.y = 11.0; grp.add(roof2);
    for (const [yy, w] of [[9.72, 27.4], [11.28, 20.4], [8.2, 25.3]]) { const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 3.2), gold); trim.position.y = yy; trim.scale.z = yy > 10 ? 0.9 : 1; grp.add(trim); }
    const smat = new THREE.MeshBasicMaterial({ map: getSign('CHINATOWN', '#ffd24a', { bg: '#150b2a' }), toneMapped: false, side: THREE.DoubleSide });
    for (const sz of [1.02, -1.02]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 1.5), smat); s.position.set(0, 9.55, sz); s.rotation.y = sz > 0 ? 0 : Math.PI; grp.add(s); }
    scene.add(grp);
  }
  // Ferry Building at (672,-684)
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0xd9ccb0, roughness: 0.8, emissive: 0x453a26, emissiveIntensity: 0.7 });
    const grp = new THREE.Group(); grp.position.set(672, 2.6, -686);
    const body = new THREE.Mesh(new THREE.BoxGeometry(88, 15, 24), mat); body.position.y = 7.5; grp.add(body);
    for (const sz of [12.15, -12.15]) {
      const arc = new THREE.Mesh(new THREE.PlaneGeometry(80, 6.2), new THREE.MeshBasicMaterial({ color: 0xffdc9c })); arc.position.set(0, 5.2, sz); arc.rotation.y = sz > 0 ? 0 : Math.PI; grp.add(arc);
    }
    const tower = new THREE.Mesh(new THREE.BoxGeometry(15, 58, 15), mat); tower.position.y = 29; grp.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(11, 10, 4), new THREE.MeshStandardMaterial({ color: 0x59606a, roughness: 0.6, emissive: 0x121820, emissiveIntensity: 0.6 })); roof.rotation.y = Math.PI / 4; roof.position.y = 63; grp.add(roof);
    const clock = new THREE.Mesh(new THREE.CircleGeometry(4.7, 28), new THREE.MeshBasicMaterial({ map: clockTexture() })); clock.position.set(0, 45, 7.6); grp.add(clock);
    const clock2 = clock.clone(); clock2.position.z = -7.6; clock2.rotation.y = Math.PI; grp.add(clock2);
    const tlit = new THREE.Mesh(new THREE.BoxGeometry(11, 16, 11.1), new THREE.MeshBasicMaterial({ color: 0xffd49a })); tlit.position.y = 30; tlit.scale.set(1, 1, 1); grp.add(tlit);
    tower.renderOrder = 2;
    scene.add(grp);
  }

  // ---- Golden Gate Bridge
  {
    const A = new THREE.Vector3(-605, 0, -650), B = new THREE.Vector3(-705, 0, -1520);
    const yaw = Math.atan2(B.x - A.x, B.z - A.z), len = A.distanceTo(B);
    const grp = new THREE.Group(); grp.position.set(A.x, 0, A.z); grp.rotation.y = yaw;
    const steel = new THREE.MeshStandardMaterial({ color: 0xb23a2c, roughness: 0.6, metalness: 0.35, emissive: 0x4a100c, emissiveIntensity: 0.85 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(27, 2.0, len + 60), steel); deck.position.set(0, 32, len / 2 - 20); grp.add(deck);
    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(28, 0.7, len + 60), new THREE.MeshStandardMaterial({ color: 0x7a2019, emissive: 0x2a0806, emissiveIntensity: 0.7 })); deck2.position.set(0, 30.6, len / 2 - 20); grp.add(deck2);
    // approach ramp from the waterfront
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 120), steel); ramp.position.set(0, 18, -46); ramp.rotation.x = 0.24; grp.add(ramp);
    const tz = [240, 690];
    for (const z of tz) {
      for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(4.6, 150, 6.5), steel); leg.position.set(sx * 13.5, 75, z); grp.add(leg); }
      for (const y of [46, 82, 118, 146]) { const br = new THREE.Mesh(new THREE.BoxGeometry(29, 4, 5), steel); br.position.set(0, y, z); grp.add(br); }
      const bcn = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a, fog: false })); bcn.position.set(0, 152, z); grp.add(bcn);
    }
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x8a2a22, emissive: 0x2c0a08, emissiveIntensity: 0.8, roughness: 0.6 });
    for (const sx of [-13.5, 13.5]) {
      const pts = [
        new THREE.Vector3(sx, 33, -110), new THREE.Vector3(sx, 70, 100), new THREE.Vector3(sx, 150, tz[0]),
        new THREE.Vector3(sx, 125, 330), new THREE.Vector3(sx, 62, 470), new THREE.Vector3(sx, 125, 610),
        new THREE.Vector3(sx, 150, tz[1]), new THREE.Vector3(sx, 120, 760), new THREE.Vector3(sx, 60, 880), new THREE.Vector3(sx, 34, 1010),
      ];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.7, 5, false), cableMat); grp.add(tube);
      // suspenders
      const linePos = [];
      for (let k = 0; k <= 36; k++) {
        const t = k / 36, p = curve.getPoint(t);
        if (p.z < -20 || p.z > 1010) continue;
        linePos.push(p.x, p.y, p.z, p.x, 33.2, p.z);
      }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
      grp.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x9a3a30, transparent: true, opacity: 0.55 })));
    }
    // deck lamps
    const lampGeo = new THREE.SphereGeometry(0.75, 6, 5), lampMat = new THREE.MeshBasicMaterial({ color: 0xffd28a, fog: false });
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, 80); const m = new THREE.Matrix4(); let li = 0;
    for (let z = -100; z < 1020 && li < 78; z += 28) { m.setPosition(-12.5, 35, z); lamps.setMatrixAt(li++, m); m.setPosition(12.5, 35, z); lamps.setMatrixAt(li++, m); }
    lamps.count = li; grp.add(lamps);
    scene.add(grp);
  }
  // ---- Bay Bridge
  {
    const A = new THREE.Vector3(606, 0, -600), B = new THREE.Vector3(1420, 0, -320);
    const yaw = Math.atan2(B.x - A.x, B.z - A.z), len = A.distanceTo(B);
    const grp = new THREE.Group(); grp.position.set(A.x, 0, A.z); grp.rotation.y = yaw;
    const steel = new THREE.MeshStandardMaterial({ color: 0x8e99a8, roughness: 0.55, metalness: 0.5, emissive: 0x1c2636, emissiveIntensity: 0.8 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(26, 2.2, len + 80), steel); deck.position.set(0, 38, len / 2 - 30); grp.add(deck);
    const tz = [150, 560];
    for (const z of tz) {
      for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(4.4, 150, 6), steel); leg.position.set(sx * 13, 75, z); grp.add(leg); }
      for (const y of [58, 104, 142]) { const br = new THREE.Mesh(new THREE.BoxGeometry(28, 4, 5), steel); br.position.set(0, y, z); grp.add(br); }
    }
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x9fb4d0 }); // bright so fog lit look of the real bridge
    const lightPts = [];
    for (const sx of [-13, 13]) {
      const pts = [new THREE.Vector3(sx, 40, -60), new THREE.Vector3(sx, 150, tz[0]), new THREE.Vector3(sx, 58, 355), new THREE.Vector3(sx, 150, tz[1]), new THREE.Vector3(sx, 42, 820)];
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 50, 0.6, 5, false), steel); grp.add(tube);
      for (let k = 0; k <= 44; k++) { const p = curve.getPoint(k / 44); lightPts.push(p.x, p.y + 1.2, p.z); }
      for (let k = 1; k < 8; k++) lightPts.push(sx, 30 + k * 16, tz[0]), lightPts.push(sx, 30 + k * 16, tz[1]);
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lightPts, 3));
    grp.add(new THREE.Points(lg, new THREE.PointsMaterial({ color: 0xeaf4ff, size: 2.6, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.95 })));
    // deck lamps
    const lampGeo = new THREE.SphereGeometry(0.8, 6, 5), lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0, fog: false });
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, 80); const m = new THREE.Matrix4(); let li = 0;
    for (let z = -80; z < 900 && li < 78; z += 26) { m.setPosition(-12, 41, z); lamps.setMatrixAt(li++, m); m.setPosition(12, 41, z); lamps.setMatrixAt(li++, m); }
    lamps.count = li; grp.add(lamps);
    scene.add(grp);
  }

  // ---- cable car
  const cableCar = new THREE.Group();
  {
    const maroon = new THREE.MeshStandardMaterial({ color: 0x7a1e24, roughness: 0.5, metalness: 0.25, emissive: 0x240608, emissiveIntensity: 0.8 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.6, emissive: 0x332e22, emissiveIntensity: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.3, 2.5), maroon); body.position.y = 1.85; cableCar.add(body);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.22, 2.56), cream); trim.position.y = 2.4; cableCar.add(trim);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.24, 2.8), cream); roof.position.y = 3.12; cableCar.add(roof);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd890 });
    for (let k = -3; k <= 3; k++) for (const sz of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.06), winMat); w.position.set(k * 1.22, 2.45, sz * 1.26); cableCar.add(w); }
    for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff2c8 })); l.position.set(sx * 4.65, 1.6, 0); cableCar.add(l); }
    const board = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.12, 2.9), maroon); board.position.y = 0.6; cableCar.add(board);
    cableCar.rotation.y = Math.PI / 2;
    scene.add(cableCar);
  }

  // ---- minimap base
  const minimap = (() => {
    const S = 512, c = canvas(S, S), g = c.getContext('2d');
    const X = (x) => ((x + 660) / 1320) * S, Y = (z) => ((660 - z) / 1320) * S;
    g.fillStyle = '#0c1420'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#07203a'; g.fillRect(0, 0, S, Y(-660));
    g.fillStyle = '#12291f';
    for (const [x0, z0, x1, z1] of [[-385, -165, -275, -55], [165, -605, 275, -495], [275, 385, 385, 495], [-660, 495, -275, 660]]) g.fillRect(X(x0), Y(z1), X(x1) - X(x0), Y(z0) - Y(z1));
    g.strokeStyle = '#3d4c66'; g.lineWidth = 4.2; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      g.beginPath(); g.moveTo(X(R(i)), Y(-605)); g.lineTo(X(R(i)), Y(605)); g.stroke();
      g.beginPath(); g.moveTo(X(-605), Y(R(i))); g.lineTo(X(605), Y(R(i))); g.stroke();
    }
    g.strokeStyle = '#56688a'; g.lineWidth = 5.4; g.beginPath(); g.moveTo(X(-385), Y(495)); g.lineTo(X(605), Y(-605)); g.stroke();
    g.fillStyle = '#ff4d6d'; g.beginPath(); g.arc(X(330), Y(-220), 5, 0, 7); g.fill();
    g.fillStyle = '#ffd25a'; g.beginPath(); g.arc(X(-303), Y(-110), 5, 0, 7); g.fill();
    g.fillStyle = '#25dcff'; g.beginPath(); g.arc(X(220), Y(-550), 5, 0, 7); g.fill();
    g.fillStyle = '#ff3355'; g.beginPath(); g.arc(X(55), Y(-330), 4, 0, 7); g.fill();
    g.fillStyle = '#ffab5a'; g.beginPath(); g.arc(X(672), Y(-684), 5, 0, 7); g.fill();
    return c;
  })();

  // ---- per-frame update
  const cable = { x: 55, dir: 1, speed: 8.5 };
  function update(dt, time) {
    cable.x += cable.dir * cable.speed * dt;
    if (cable.x > 540) { cable.x = 540; cable.dir = -1; }
    if (cable.x < -540) { cable.x = -540; cable.dir = 1; }
    const cz = -388.7;
    cableCar.position.set(cable.x, terrainHeight(cable.x, cz) + 0.25, cz);
    cableCar.rotation.z = Math.atan2(terrainHeight(cable.x + 3, cz) - terrainHeight(cable.x - 3, cz), 6) * (cable.dir);
    cableCar.rotation.y = cable.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const s of signMats) {
      s.mat.opacity = 1 - s.depth * (0.5 + 0.5 * Math.sin(time * s.speed + s.phase) * Math.sin(time * s.speed * 0.37 + s.phase));
    }
  }

  return { scene, terrainHeight, addCollider, collideCircle, update, minimap, env, water, clampBounds(x, z, r) { return null; } };
}
