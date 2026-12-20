// SF Underground - FRESH WORLD modular SF street wall (world/fresh).
// Real geometry only: brick/stucco bodies, framed windows with sills and lintels, projecting bay windows,
// cornices, fire escapes, recessed storefront doors, awnings, neon signs and reflective shop glass.
import * as THREE from './three.js';
import { rng, brickCanvas, stuccoCanvas, concreteCanvas, signCanvas, awningCanvas, woodCanvas, canvasTex, glassCanvas, litGlassCanvas, fadedPaintCanvas, rustCanvas } from './freshtextures.js';

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);

const SHOP_NAMES = [
  'LUNA CAFE', 'GOLDEN GATE DELI', 'NOODLE HOUSE', 'CITY BOOKS', 'BAY LIQUOR', 'JADE FLORIST',
  'HAIGHT TATTOO', 'PIZZA SLICE', 'THE OWL BAR', 'MORNING BAKERY', 'VINYL RECORDS', 'CORNER MARKET',
  'NOB HILL TAILOR', 'HARDWARE & CO', 'TEA ROOM', 'MISSION LAUNDRY', 'SMOKE SHOP', 'FOG CITY GALLERY',
  'RAMEN BAR', 'PRESIDIO PHARMACY', 'CABLE CAR GIFTS', 'SEA BREEZE OYSTERS', 'TENDERLOIN DINER', 'SUTRO SUB SHOP',
];
const NEONS = ['#ff3bd4', '#19e3ff', '#ffb347', '#ff4455', '#5cff9d', '#b47bff', '#ffe36b', '#ff7a2f'];
const AWNING_PAIRS = [['#8c1f2b', '#e6d9c2'], ['#1f4e5f', '#e7e1cf'], ['#2f5b3c', '#efe5c8'], ['#6b2a4a', '#eadcc4'], ['#b06a22', '#f2e6cf'], ['#2f3556', '#e4dfd0']];

// Twelve clearly different SF facade archetypes. Each block gets its own seed, palette tweak, width, height and sign.
export const SF_STYLES = [
  { key: 'italianate', mode: 'brick', wall: '#82402f', trim: '#e9dcc4', floors: 4, depth: 12.1, bays: 2, bayW: 2.35, fire: true, store: true, cornice: 'heavy', dentils: true, shoji: true, signs: true, arch: false },
  { key: 'victorian-stick', mode: 'stucco', wall: '#7f927f', trim: '#f1e8d4', floors: 5, depth: 11.6, bays: 2, bayW: 2.25, fire: true, store: true, cornice: 'bracketed', dentils: true, signs: true },
  { key: 'queen-anne', mode: 'stucco', wall: '#6f3b56', trim: '#ead9b8', floors: 5, depth: 11.9, bays: 2, bayW: 2.2, fire: true, store: true, cornice: 'bracketed', dentils: true, signs: true, gable: true },
  { key: 'edwardian', mode: 'stucco', wall: '#dfd0ae', trim: '#fbf6e8', floors: 4, depth: 12.3, bays: 2, bayW: 2.5, fire: false, store: true, cornice: 'heavy', dentils: false, signs: true },
  { key: 'painted-lady', mode: 'stucco', wall: '#8ea8b7', trim: '#f5efe2', floors: 4, depth: 11.5, bays: 1, bayW: 2.4, fire: true, store: true, cornice: 'bracketed', signs: true, accent: '#d6a0a8' },
  { key: 'brownstone', mode: 'brick', wall: '#6c4a3a', trim: '#d8c3a5', floors: 4, depth: 12.0, bays: 1, bayW: 2.3, fire: false, store: false, cornice: 'plain', stoop: true, signs: false },
  { key: 'brick-warehouse', mode: 'brick', wall: '#7b4734', trim: '#cec3ae', floors: 5, depth: 13.0, bays: 0, fire: true, store: true, cornice: 'plain', arch: true, signs: true },
  { key: 'mission', mode: 'stucco', wall: '#c8a57e', trim: '#f1e3ca', floors: 4, depth: 12.0, bays: 0, fire: false, store: true, cornice: 'plain', arch: true, signs: true, tile: true },
  { key: 'art-deco', mode: 'concrete', wall: '#9a9b95', trim: '#dbd7c9', floors: 6, depth: 12.8, bays: 0, fire: false, store: true, cornice: 'deco', piers: true, signs: true },
  { key: 'downtown-stone', mode: 'concrete', wall: '#b2a48b', trim: '#e9e1d0', floors: 8, depth: 13.2, bays: 0, fire: false, store: true, cornice: 'heavy', piers: true, tower: true, signs: true },
  { key: 'downtown-glass', mode: 'glass', wall: '#3a4d5d', trim: '#93a5b3', floors: 9, depth: 13.2, bays: 0, fire: false, store: true, cornice: 'modern', glassTower: true, signs: true },
  { key: 'modern-infill', mode: 'concrete', wall: '#45484c', trim: '#b98a5c', floors: 5, depth: 12.2, bays: 0, fire: false, store: true, cornice: 'modern', woodSlats: true, signs: true },
];

// Worn materials: dirty reflective glass, rusted iron and galvanised metal.
const dirtyGlassTex = canvasTex(glassCanvas(3), 1.6, 1.6);
const shopGlassTex = canvasTex(glassCanvas(8), 1.2, 0.9);
const sharedGlassDark = new THREE.MeshStandardMaterial({ map: dirtyGlassTex, color: 0xb8c2ca, roughness: 0.14, metalness: 0.55, envMapIntensity: 2.0 });
const sharedGlassShop = new THREE.MeshStandardMaterial({ map: shopGlassTex, color: 0xd2d6d6, roughness: 0.1, metalness: 0.4, envMapIntensity: 2.3, transparent: true, opacity: 0.62 });
const sharedIron = new THREE.MeshStandardMaterial({ map: canvasTex(rustCanvas('#221d1a', '#8f4c25', 5, 0.55), 2, 2), roughness: 0.76, metalness: 0.5, envMapIntensity: 0.5 });
const sharedDark = new THREE.MeshStandardMaterial({ map: canvasTex(fadedPaintCanvas('#1d2024', 15), 1.5, 1.5), roughness: 0.78, metalness: 0.15, envMapIntensity: 0.4 });
const sharedMetal = new THREE.MeshStandardMaterial({ map: canvasTex(rustCanvas('#8e9194', '#7c4a2c', 9, 0.3), 1.5, 1.5), roughness: 0.55, metalness: 0.75, envMapIntensity: 0.9 });

function makeWallMats(style, width, height, seed) {
  let mat, bayMat;
  if (style.mode === 'brick') {
    const c = brickCanvas(style.wall, '#b9af9e', seed, seed % 2);
    mat = new THREE.MeshStandardMaterial({ map: canvasTex(c, Math.max(1.5, width / 3.2), Math.max(1.5, height / 2.6)), roughness: 0.86, metalness: 0.02, envMapIntensity: 0.35 });
    bayMat = new THREE.MeshStandardMaterial({ map: canvasTex(brickCanvas(style.wall, '#b9af9e', seed + 3, seed % 2), 1.1, Math.max(1, height / 5.5)), roughness: 0.86, metalness: 0.02 });
  } else if (style.mode === 'concrete') {
    const c = concreteCanvas(style.wall, seed);
    mat = new THREE.MeshStandardMaterial({ map: canvasTex(c, Math.max(1.5, width / 3.3), Math.max(1.5, height / 3.3)), roughness: 0.72, metalness: 0.04, envMapIntensity: 0.4 });
    bayMat = mat;
  } else {
    const c = stuccoCanvas(style.wall, seed);
    mat = new THREE.MeshStandardMaterial({ map: canvasTex(c, Math.max(1.5, width / 4.2), Math.max(1.5, height / 4.2)), roughness: 0.84, metalness: 0.01, envMapIntensity: 0.3 });
    bayMat = new THREE.MeshStandardMaterial({ map: canvasTex(stuccoCanvas(style.wall, seed + 3), 1, Math.max(1, height / 5)), roughness: 0.84, metalness: 0.01 });
  }
  return { mat, bayMat };
}

// Tiny helper: unit-box mesh with scale, position, rotation.
function box(parent, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(unitBox, mat); m.scale.set(w, h, d); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function plane(parent, mat, w, h, x, y, z, ry = 0, rx = 0) {
  const m = new THREE.Mesh(UNIT_PLANE, mat); m.scale.set(w, h, 1); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); parent.add(m); return m;
}

function addWindow(parent, x, y, w, h, frontZ, style, mats, seed, litChance = 0.43, opts = {}) {
  const r = rng(seed);
  const lit = r() < litChance;
  const frameMat = opts.frameMat || mats.frame;
  const glassMat = lit ? mats.glassLit : (opts.shop ? sharedGlassShop : sharedGlassDark);
  const zf = frontZ + (opts.zOff || 0);
  // glass set slightly back from the frame; thick frame pieces project
  box(parent, glassMat, w, h, 0.05, x, y, zf - 0.015);
  box(parent, frameMat, 0.11, h + 0.2, 0.16, x - w / 2 - 0.045, y, zf + 0.045);
  box(parent, frameMat, 0.11, h + 0.2, 0.16, x + w / 2 + 0.045, y, zf + 0.045);
  box(parent, frameMat, w + 0.2, 0.11, 0.16, x, y + h / 2 + 0.045, zf + 0.045);
  box(parent, frameMat, w + 0.28, 0.1, 0.24, x, y - h / 2 - 0.08, zf + 0.08); // sill
  if (opts.lintel !== false) box(parent, frameMat, w + 0.32, 0.16, 0.18, x, y + h / 2 + 0.18, zf + 0.05);
  if (style.mode !== 'glass' && opts.muntins !== false) {
    box(parent, frameMat, 0.055, h - 0.05, 0.08, x, y, zf + 0.02);
    box(parent, frameMat, w - 0.05, 0.055, 0.08, x, y + h * 0.05, zf + 0.02);
  }
  if (opts.arch) { // arched brick lintel hint: rowlock strip
    box(parent, mats.trim, w + 0.42, 0.2, 0.12, x, y + h / 2 + 0.36, zf + 0.03);
  }
  if (opts.litOverride) { /* reserved */ }
}

function addBay(parent, cx, style, mats, floors, groundH, storyH, height, frontZ, seed) {
  const bayW = style.bayW || 2.3, proj = 0.82;
  const y0 = groundH + 0.45, y1 = height - 1.05, bh = y1 - y0;
  const r = rng(seed + 17);
  // projecting bay body + base corbel and cap
  box(parent, mats.bay, bayW, bh, proj, cx, y0 + bh / 2, frontZ + proj / 2);
  box(parent, mats.trim, bayW + 0.28, 0.22, proj + 0.18, cx, y0 - 0.08, frontZ + proj / 2);
  box(parent, mats.trim, bayW + 0.32, 0.2, proj + 0.24, cx, y1 + 0.12, frontZ + proj / 2);
  box(parent, mats.trim, bayW + 0.14, Math.min(1.4, bh * 0.15), proj + 0.12, cx, y1 + 0.26 + Math.min(1.4, bh * 0.15) / 2, frontZ + proj / 2 - 0.02);
  // windows down the bay face
  const ww = bayW * 0.62, wh = Math.min(1.9, storyH - 0.95);
  for (let f = 0; f < floors; f++) {
    const y = groundH + f * storyH + 1.52;
    addWindow(parent, cx, y, ww, wh, frontZ + proj, style, mats, seed + f * 31, 0.42, { muntins: true, lintel: false });
    // small angled side panes on the bay cheeks
    box(parent, r() < 0.45 ? mats.glassLit : sharedGlassDark, 0.05, wh * 0.92, proj * 0.55, cx - bayW / 2 - 0.012, y, frontZ + proj * 0.48);
    box(parent, r() < 0.45 ? mats.glassLit : sharedGlassDark, 0.05, wh * 0.92, proj * 0.55, cx + bayW / 2 + 0.012, y, frontZ + proj * 0.48);
  }
}

function addFireEscape(parent, cx, style, floors, groundH, storyH, frontZ) {
  const w = 2.55, d = 0.95, z = frontZ + d / 2 + 0.08;
  for (let f = 0; f < floors; f++) {
    const y = groundH + f * storyH + 0.35;
    if (f > 0) box(parent, sharedIron, w, 0.08, d, cx, y, z);
    else box(parent, sharedIron, w, 0.08, d, cx, y + storyH * 0.15, z);
    const yy = (f > 0 ? y : y + storyH * 0.15);
    box(parent, sharedIron, w, 0.05, 0.05, cx, yy + 0.95, z + d / 2);
    box(parent, sharedIron, w, 0.04, 0.04, cx, yy + 0.52, z + d / 2);
    for (const sx of [-1, 1]) {
      box(parent, sharedIron, 0.05, 0.95, 0.05, cx + sx * (w / 2 - 0.02), yy + 0.48, z + d / 2);
      box(parent, sharedIron, 0.05, 0.05, d, cx + sx * (w / 2 - 0.02), yy + 0.95, z);
    }
    // balusters
    for (let k = -2; k <= 2; k++) box(parent, sharedIron, 0.035, 0.92, 0.035, cx + k * (w / 4.6), yy + 0.48, z + d / 2);
    // diagonal stair run to the next floor
    if (f < floors - 1) {
      const dir = f % 2 === 0 ? 1 : -1;
      const diag = Math.hypot(storyH, w * 0.78);
      const st = box(parent, sharedIron, 0.46, diag, 0.07, cx + dir * w * 0.22, y + storyH * 0.5, z + d * 0.25, 0, 0, dir * Math.atan2(w * 0.78, storyH));
      st.castShadow = false;
    }
  }
}

function addStorefront(parent, width, groundH, frontZ, style, mats, seed, shopIdx, lightsOut, worldSpec) {
  const r = rng(seed + 91);
  const usable = width - 0.85;
  const bays = Math.max(2, Math.round(usable / 2.65));
  const pw = usable / bays;
  const doorBay = Math.floor(r() * bays);
  // pilasters + fascia band
  for (const sx of [-1, 1]) box(parent, mats.storeDark, 0.34, groundH, 0.4, sx * (usable / 2 + 0.1), groundH / 2, frontZ + 0.18);
  box(parent, mats.storeDark, usable + 0.5, 0.24, 0.42, 0, 3.58, frontZ + 0.18);
  box(parent, mats.trim, width + 0.12, 0.24, 0.3, 0, groundH + 0.12, frontZ + 0.09);
  for (let b = 0; b < bays; b++) {
    const x = -usable / 2 + (b + 0.5) * pw;
    if (b === doorBay) {
      // recessed entry: projecting jambs/header, door set back 0.32 m with glass, transom and handle
      for (const sx of [-1, 1]) box(parent, mats.storeDark, 0.14, 2.65, 0.55, x + sx * 0.7, 1.33, frontZ + 0.28);
      box(parent, mats.storeDark, 1.54, 0.16, 0.55, x, 2.68, frontZ + 0.28);
      box(parent, mats.door, 1.2, 2.45, 0.08, x, 1.28, frontZ + 0.035);
      box(parent, sharedGlassShop, 0.84, 1.55, 0.03, x, 1.62, frontZ + 0.08);
      box(parent, mats.frame, 0.9, 0.09, 0.07, x, 0.82, frontZ + 0.09);
      box(parent, sharedMetal, 0.05, 0.34, 0.08, x + 0.44, 1.32, frontZ + 0.1);
      box(parent, mats.concrete, 1.5, 0.12, 0.7, x, 0.05, frontZ + 0.32);
      box(parent, mats.frame, 0.1, 2.45, 0.1, x - 0.6, 1.28, frontZ + 0.08);
      box(parent, mats.frame, 0.1, 2.45, 0.1, x + 0.6, 1.28, frontZ + 0.08);
      box(parent, mats.frame, 1.3, 0.1, 0.1, x, 2.5, frontZ + 0.08);
      // transom glass above door
      box(parent, sharedGlassShop, 1.0, 0.34, 0.05, x, 2.86, frontZ + 0.1);
    } else {
      // large display window: lower bulkhead, warm interior backing, reflective pane, mullions
      box(parent, mats.storeDark, pw - 0.12, 0.52, 0.26, x, 0.28, frontZ + 0.1);
      const innerTex = canvasTex(litGlassCanvas(seed + 40 + b), 1, 1);
      const inner = new THREE.MeshStandardMaterial({ map: innerTex, emissiveMap: innerTex, color: 0x3a2a1c, emissive: 0xffb668, emissiveIntensity: 0.42 + r() * 0.3, roughness: 0.9 });
      box(parent, inner, pw - 0.22, 2.35, 0.04, x, 1.76, frontZ + 0.015);
      box(parent, sharedGlassShop, pw - 0.14, 2.45, 0.035, x, 1.78, frontZ + 0.075);
      box(parent, mats.frame, 0.08, 2.55, 0.16, x - pw / 2 + 0.045, 1.76, frontZ + 0.1);
      box(parent, mats.frame, 0.08, 2.55, 0.16, x + pw / 2 - 0.045, 1.76, frontZ + 0.1);
      box(parent, mats.frame, pw - 0.08, 0.08, 0.16, x, 3.03, frontZ + 0.1);
      box(parent, mats.frame, pw - 0.08, 0.06, 0.12, x, 1.18, frontZ + 0.1);
      // interior shelf silhouettes behind the glass
      for (let k = 0; k < 2; k++) { box(parent, sharedDark, pw * (0.35 + r() * 0.3), 0.08, 0.05, x + (r() - 0.5) * pw * 0.3, 1.2 + k * 0.55, frontZ + 0.035); }
      box(parent, mats.frame, 0.05, 2.35, 0.07, x, 1.78, frontZ + 0.09);
    }
  }
  // awning projecting over the pavement
  const aw = usable * 0.9, ah = 0.09, ad = 1.35;
  const pair = AWNING_PAIRS[shopIdx % AWNING_PAIRS.length];
  const awnTex = awningCanvas(pair[0], pair[1], shopIdx * 13 + 7); const awnMat = new THREE.MeshStandardMaterial({ map: canvasTex(awnTex, Math.max(2, aw / 2.2), 1), roughness: 0.88, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.3 });
  const awn = box(parent, awnMat, aw, ah, ad, 0, 3.14, frontZ + 0.28 + ad * 0.42, 0.3);
  // valance hanging from outer edge
  box(parent, awnMat, aw, 0.28, 0.04, 0, 2.88, frontZ + 0.28 + ad * 0.82);
  for (const sx of [-1, 1]) {
    box(parent, sharedIron, 0.04, 0.04, ad * 0.92, sx * (aw / 2 - 0.1), 3.06, frontZ + 0.28 + ad * 0.42, 0.3);
  }
  // illuminated sign box above the awning
  const shop = SHOP_NAMES[shopIdx % SHOP_NAMES.length];
  const neon = NEONS[shopIdx % NEONS.length];
  const sw = Math.min(aw * 0.82, 5.6), sh = 0.78;
  const signMat = new THREE.MeshStandardMaterial({ map: canvasTex(signCanvas(shop, neon)), emissiveMap: canvasTex(signCanvas(shop, neon)), emissive: new THREE.Color(neon), emissiveIntensity: 1.45, roughness: 0.4, metalness: 0.1 });
  const signY = 3.62, signZ = frontZ + 0.36;
  box(parent, mats.storeDark, sw + 0.16, sh + 0.16, 0.18, 0, signY, signZ - 0.02);
  plane(parent, signMat, sw, sh, 0, signY, signZ + 0.085);
  // top sign cap trim
  box(parent, mats.storeDark, sw + 0.22, 0.07, 0.26, 0, signY + sh / 2 + 0.1, signZ);
  lightsOut.push({ localX: 0, localY: signY, localZ: frontZ + 1.25, color: neon, intensity: 22, distance: 18, shop, worldSpec });
}

function addStoop(parent, width, groundH, frontZ, mats, seed) {
  const r = rng(seed + 5);
  const x = (r() < 0.5 ? -1 : 1) * Math.min(width * 0.22, 3.0);
  // steps out to the pavement + recessed entry door + small canopy
  for (let s = 0; s < 3; s++) box(parent, mats.concrete, 2.1 - s * 0.18, 0.16, 0.9 - s * 0.24, x, 0.08 + s * 0.16, frontZ + 0.45 - s * 0.12);
  for (const sx of [-1, 1]) box(parent, mats.trim, 0.16, 2.7, 0.5, x + sx * 0.78, 1.75, frontZ + 0.2);
  box(parent, mats.trim, 1.85, 0.22, 0.5, x, 3.1, frontZ + 0.2);
  box(parent, mats.door, 1.25, 2.45, 0.09, x, 1.8, frontZ + 0.03);
  box(parent, sharedGlassDark, 0.85, 1.2, 0.04, x, 2.25, frontZ + 0.075);
  box(parent, sharedGlassShop, 0.85, 0.8, 0.04, x, 1.35, frontZ + 0.075);
  box(parent, sharedMetal, 0.06, 0.3, 0.08, x + 0.46, 1.75, frontZ + 0.1);
  // ground floor windows either side
  addWindow(parent, x - Math.sign(x) * Math.min(width * 0.27, 3.3), 1.85, 1.35, 2.0, frontZ, { mode: 'stucco' }, mats, seed + 9, 0.55, { lintel: true });
  addWindow(parent, x + Math.sign(x) * Math.min(width * 0.34, 4.6), 1.85, 1.35, 2.0, frontZ, { mode: 'stucco' }, mats, seed + 11, 0.35, {});
}

// Build one complete building group in local coords (facade faces +Z). Returns { group, width, depth, height, signLights }.
export function buildOneBuilding(styleIdx, seed, slotIndex, shopIdx) {
  const style = SF_STYLES[styleIdx % SF_STYLES.length];
  const r = rng(seed);
  const group = new THREE.Group();
  const width = Math.min(16.6, 13.4 + r() * 3.0);
  const depth = style.depth + (r() - 0.5) * 0.8;
  const floors = Math.max(3, style.floors + (r() < 0.35 ? (r() < 0.5 ? -1 : 1) : 0));
  const groundH = 4.15, storyH = style.glassTower ? 3.15 : 3.0;
  const height = groundH + floors * storyH + 0.85;
  const frontZ = depth / 2;

  const { mat: wallMat, bayMat } = makeWallMats(style, width, height, seed);
  const trimTex = canvasTex(fadedPaintCanvas(style.trim, seed + 1), Math.max(1.5, width / 4.5), Math.max(1.5, height / 4.5));
  const trimMat = new THREE.MeshStandardMaterial({ map: trimTex, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.45 });
  const frameMat = style.mode === 'glass' ? sharedMetal : (style.mode === 'concrete' ? trimMat : new THREE.MeshStandardMaterial({ map: canvasTex(fadedPaintCanvas(style.key === 'modern-infill' ? '#22262b' : '#2a2520', seed + 7), 2, 2), roughness: 0.68, metalness: 0.15, envMapIntensity: 0.4 }));
  const concrete = new THREE.MeshStandardMaterial({ map: canvasTex(concreteCanvas(style.mode === 'brick' ? '#8b6d55' : '#8a8d8f', seed + 2), 1.5, 1.5), roughness: 0.9, metalness: 0.02 });
  const wood = new THREE.MeshStandardMaterial({ map: canvasTex(woodCanvas(style.woodSlats ? '#7a5a3a' : '#6d5138', seed + 4), 1, 1), roughness: 0.82 });
  const doorTex = canvasTex(fadedPaintCanvas(style.key === 'brownstone' ? '#3b2518' : (style.key === 'modern-infill' ? '#2b2f34' : '#3a2b20'), seed + 6), 1, 1.5);
  const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, color: 0xd8d2ca, roughness: 0.66, metalness: 0.12 });
  const litTex = canvasTex(litGlassCanvas(seed + 2), 1, 1);
  const glassLit = new THREE.MeshStandardMaterial({ map: litTex, emissiveMap: litTex, color: 0x2c2117, emissive: 0xffc47a, emissiveIntensity: 1.45 + r() * 0.45, roughness: 0.3, metalness: 0.1, envMapIntensity: 0.6 });
  const mats = { wall: wallMat, bay: bayMat, trim: trimMat, frame: frameMat, concrete, wood, door: doorMat, glassLit, storeDark: sharedDark };

  // Body: brick/stucco/concrete block; glass towers get a dark reflective curtain wall + mullions.
  let bodyMat = wallMat;
  if (style.glassTower) {
    bodyMat = sharedGlassDark;
  }
  box(group, bodyMat, width, height, depth, 0, height / 2, 0);
  if (style.glassTower) {
    // horizontal spandrel bands + vertical mullions + concrete base and crown
    const mull = new THREE.MeshStandardMaterial({ color: style.trim, roughness: 0.35, metalness: 0.7 });
    for (let f = 0; f <= floors; f++) box(group, mull, width + 0.05, 0.16, depth + 0.05, 0, groundH + f * storyH, 0);
    const cols = Math.max(4, Math.round(width / 2.6));
    for (let c = 0; c <= cols; c++) { const x = -width / 2 + (c / cols) * width; box(group, mull, 0.14, height - groundH, depth + 0.05, x, groundH + (height - groundH) / 2, 0); }
    box(group, concrete, width + 0.1, groundH + 0.3, depth + 0.1, 0, groundH / 2, 0);
    box(group, sharedDark, width + 0.3, 0.7, depth + 0.3, 0, height + 0.25, 0);
  }

  // Material accent band for painted ladies / modern infill
  if (style.accent) box(group, new THREE.MeshStandardMaterial({ map: canvasTex(fadedPaintCanvas(style.accent, seed + 12), 3, 1), roughness: 0.82 }), width + 0.08, 0.28, depth + 0.08, 0, groundH + 0.22, 0);
  if (style.woodSlats) {
    for (let k = 0; k < Math.floor(width / 2.4); k++) box(group, wood, 0.55, height - groundH - 1.2, 0.16, -width / 2 + 1.3 + k * 2.4, groundH + (height - groundH) / 2, frontZ + 0.08);
  }

  // Upper-floor windows on the street facade
  const cols = style.glassTower ? Math.max(5, Math.round(width / 2.7)) : Math.max(3, Math.floor((width - 1.4) / 2.25));
  const usable = width - 1.3;
  const bayXs = [];
  if (style.bays > 0) {
    if (style.bays === 1) bayXs.push((seed % 2 ? -1 : 1) * width * 0.24);
    else { bayXs.push(-width * 0.26); bayXs.push(width * 0.26); }
  }
  const inBay = (x) => bayXs.some((bx) => Math.abs(x - bx) < (style.bayW || 2.3) / 2 + 0.35);
  for (let f = 0; f < floors; f++) {
    const y = groundH + f * storyH + 1.52;
    for (let c = 0; c < cols; c++) {
      const x = -usable / 2 + (c + 0.5) * (usable / cols);
      if (inBay(x)) continue;
      if (style.piers) {
        const ww = Math.min(1.55, usable / cols * 0.62), wh = 1.85;
        addWindow(group, x, y, ww, wh, frontZ, style, mats, seed + 1000 + f * 97 + c * 13, 0.46, { muntins: false, lintel: false });
      } else if (style.glassTower) {
        box(group, sharedGlassDark, usable / cols * 0.82, storyH * 0.62, 0.06, x, y, frontZ - 0.005);
      } else {
        const ww = style.key === 'brick-warehouse' || style.key === 'mission' ? 1.25 : 1.12;
        const wh = style.key === 'brick-warehouse' ? 2.0 : 1.88;
        addWindow(group, x, y, ww, wh, frontZ, style, mats, seed + 1000 + f * 97 + c * 13, 0.44, { arch: style.arch });
      }
    }
    // continuous stone/metal band on some styles
    if (style.key === 'art-deco' && f % 2 === 0) box(group, trimMat, width + 0.06, 0.12, 0.14, 0, y - 0.95, frontZ + 0.05);
  }
  if (style.piers) {
    // vertical piers between window columns (art deco / downtown stone)
    for (let c = 0; c <= cols; c++) {
      const x = -usable / 2 + (c / cols) * usable;
      if (inBay(x)) continue;
      box(group, wallMat, 0.42, height - groundH - 0.6, 0.24, x, groundH + (height - groundH) / 2, frontZ + 0.09);
    }
  }
  if (style.bays > 0) for (let b = 0; b < bayXs.length; b++) addBay(group, bayXs[b], style, mats, floors, groundH, storyH, height, frontZ, seed + b * 503);

  // Ground floor: shopfronts with depth, or residential stoop
  const signLights = [];
  const shopIdxLocal = shopIdx;
  if (style.store) addStorefront(group, width, groundH, frontZ, style, mats, seed, shopIdxLocal, signLights, { side: 0 });
  else if (style.stoop) addStoop(group, width, groundH, frontZ, mats, seed);
  else addStorefront(group, width, groundH, frontZ, style, mats, seed, shopIdxLocal, signLights, { side: 0 });

  // Cornice / parapet / rooftop
  if (style.cornice === 'heavy') {
    box(group, trimMat, width + 0.55, 0.34, depth + 0.5, 0, height + 0.17, 0);
    box(group, trimMat, width + 0.95, 0.3, 0.72, 0, height - 0.24, frontZ + 0.18);
    box(group, trimMat, width + 0.45, 0.18, depth + 0.4, 0, height - 0.48, 0);
    if (style.dentils) { const n = Math.floor(width / 0.52); for (let k = 0; k < n; k++) box(group, trimMat, 0.2, 0.26, 0.34, -width / 2 + 0.3 + k * (width - 0.6) / (n - 1), height - 0.58, frontZ + 0.24); }
  } else if (style.cornice === 'bracketed') {
    box(group, trimMat, width + 0.5, 0.28, depth + 0.45, 0, height + 0.14, 0);
    box(group, trimMat, width + 0.8, 0.26, 0.62, 0, height - 0.18, frontZ + 0.15);
    const n = Math.max(4, Math.floor(width / 1.35));
    for (let k = 0; k < n; k++) box(group, trimMat, 0.2, 0.62, 0.5, -width / 2 + 0.35 + k * (width - 0.7) / (n - 1), height - 0.6, frontZ + 0.16);
  } else if (style.cornice === 'deco') {
    box(group, trimMat, width + 0.3, 0.26, depth + 0.25, 0, height + 0.13, 0);
    box(group, trimMat, width * 0.5, 0.6, 0.3, 0, height + 0.35, frontZ - 0.05);
  } else if (style.cornice === 'modern') {
    box(group, sharedDark, width + 0.2, 0.45, depth + 0.2, 0, height + 0.22, 0);
  } else {
    box(group, trimMat, width + 0.3, 0.24, depth + 0.25, 0, height + 0.12, 0);
  }
  if (style.tile) {
    // mission clay tile roof edge
    const tileMat = new THREE.MeshStandardMaterial({ color: '#9a553c', roughness: 0.88, map: canvasTex(stuccoCanvas('#a3563a', seed + 17), 2, 1) });
    box(group, tileMat, width + 0.4, 0.22, depth + 0.4, 0, height + 0.32, 0);
    for (let k = 0; k < Math.floor(width / 0.6); k++) box(group, tileMat, 0.3, 0.18, 0.55, -width / 2 + 0.35 + k * 0.6, height + 0.49, frontZ + 0.1);
  }
  if (style.fire) {
    const fx = bayXs.length ? bayXs[bayXs.length - 1] + (style.bayW || 2.3) / 2 + 1.15 : -width * 0.26;
    addFireEscape(group, Math.max(-width / 2 + 1.7, Math.min(width / 2 - 1.7, fx)), style, floors, groundH, storyH, frontZ);
  }
  // Roof details
  if (style.mode === 'brick' && style.key !== 'brownstone') {
    // wooden water tank
    const tank = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.3, 12), wood); cyl.position.y = 1.15; cyl.castShadow = true; tank.add(cyl);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.32, 0.85, 12), sharedDark); cone.position.y = 2.7; cone.castShadow = true; tank.add(cone);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(tank, sharedIron, 0.1, 1.2, 0.1, sx * 0.75, -0.6, sz * 0.75);
    tank.position.set(width * 0.2, height + 0.4, -depth * 0.12); group.add(tank);
  } else if (style.tower || style.glassTower) {
    box(group, sharedDark, width * 0.32, 2.4, depth * 0.34, 0, height + 1.5, -depth * 0.1);
    box(group, trimMat, 0.08, 5.5, 0.08, width * 0.28, height + 3.0, -depth * 0.1);
  } else {
    box(group, sharedDark, width * 0.24, 0.8, depth * 0.26, -width * 0.2, height + 0.7, -depth * 0.1);
  }

  return { group, width, depth, height, style, signLights, floors, frontZ };
}

// Build the full street wall on both sides. frontOffset = distance from road centre to the facade line.
export function buildStreetBuildings({ scene, bx, z0, baseY, frontOffset, count = 11, step = 17.4, tiles = 16 }) {
  const colliders = [];
  const signLights = [];
  const built = [];
  let shopCounter = 0;
  for (const side of [-1, 1]) {
    for (let j = 0; j < count; j++) {
      const z = z0 + (j - (count - 1) / 2) * step;
      const styleIdx = (side > 0 ? j * 5 + 1 : j * 5 + 7) % SF_STYLES.length;
      const seed = 10000 + (side > 0 ? 0 : 500) + j * 137;
      const b = buildOneBuilding(styleIdx, seed, j, shopCounter++);
      const cx = bx + side * (frontOffset + b.depth / 2);
      b.group.position.set(cx, baseY, z);
      b.group.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      b.group.name = 'fresh-building';
      b.group.userData = { style: b.style.key, floors: b.floors, height: +b.height.toFixed(1), seed };
      scene.add(b.group);
      // AABB collider matching the rotated footprint (front at frontOffset, depth behind)
      const pad = 0.35;
      colliders.push({ cx, cz: z, hx: b.depth / 2 + pad, hz: b.width / 2 + pad });
      for (const sl of b.signLights) {
        // local +Z maps to -X on the right side, +X on the left; local +X maps to +Z right, -Z left
        const wx = cx + (side > 0 ? -(sl.localZ) : sl.localZ);
        const wz = z + (side > 0 ? sl.localX : -sl.localX);
        signLights.push({ x: wx, y: baseY + sl.localY, z: wz, color: sl.color, intensity: sl.intensity, distance: sl.distance, shop: sl.shop, side, style: b.style.key });
      }
      built.push({ z, side, style: b.style.key, width: +b.width.toFixed(1), height: +b.height.toFixed(1), floors: b.floors });
    }
  }
  return { colliders, signLights, built };
}
