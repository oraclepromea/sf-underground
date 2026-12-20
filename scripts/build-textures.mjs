// Builds src/textures.js: downloads the ambientCG CC0 PBR texture sets (1K JPG), downscales every map in
// headless Chromium (canvas) and writes the small JPEG data URLs the game embeds.
// Textures: ambientCG.com, CC0 1.0 Universal. See LICENSES.md.
// Usage: npm i --no-save playwright && npx playwright install chromium && node scripts/build-textures.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK = process.env.SF_TEX_DIR || path.join(os.tmpdir(), 'sf-tex');
const OUT = process.env.SF_TEX_OUT || path.join(ROOT, 'src', 'textures.js');
fs.mkdirSync(WORK, { recursive: true });

// [export key, ambientCG asset, [[map, file suffix, output px, jpeg quality], ...]]
const SETS = [
  ['asphalt', 'Asphalt031', [['color', 'Color', 320, 62], ['normal', 'NormalGL', 320, 78], ['rough', 'Roughness', 192, 55]]],
  ['brick', 'Bricks105', [['color', 'Color', 256, 66], ['normal', 'NormalGL', 256, 76], ['rough', 'Roughness', 160, 50]]],
  ['concrete', 'Concrete034', [['color', 'Color', 256, 64], ['normal', 'NormalGL', 256, 74], ['rough', 'Roughness', 160, 50]]],
  ['stucco', 'Plaster001', [['color', 'Color', 256, 64], ['normal', 'NormalGL', 256, 74], ['rough', 'Roughness', 160, 50]]],
  ['sidewalk', 'PavingStones128', [['color', 'Color', 256, 64], ['normal', 'NormalGL', 256, 72], ['rough', 'Roughness', 160, 50]]],
  ['metal', 'Metal032', [['color', 'Color', 256, 64], ['normal', 'NormalGL', 256, 72], ['rough', 'Roughness', 160, 50]]],
  ['facade', 'Facade013', [['color', 'Color', 384, 70], ['normal', 'NormalGL', 256, 72], ['rough', 'Roughness', 160, 50], ['emissive', 'Emission', 384, 62]]],
  ['concrete2', 'Concrete048', [['color', 'Color', 256, 62], ['normal', 'NormalGL', 256, 70], ['rough', 'Roughness', 160, 48]]],
];

async function download(url, file) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'sf-underground-build/1.0' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 10000) throw new Error('too small: ' + buf.length);
      fs.writeFileSync(file, buf);
      return;
    } catch (e) {
      console.log(`download ${url} attempt ${attempt + 1} failed: ${e.message}`);
      await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
    }
  }
  throw new Error('could not download ' + url);
}

for (const [, asset] of SETS) {
  const dir = path.join(WORK, 'x', asset);
  const probe = path.join(dir, `${asset}_1K-JPG_Color.jpg`);
  if (fs.existsSync(probe)) continue;
  const zip = path.join(WORK, `${asset}.zip`);
  if (!fs.existsSync(zip) || fs.statSync(zip).size < 10000) await download(`https://ambientcg.com/get?file=${asset}_1K-JPG.zip`, zip);
  fs.mkdirSync(dir, { recursive: true });
  execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
  console.log('unpacked', asset);
}

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent('<canvas id="c"></canvas>');
const out = {}; let total = 0;
for (const [key, asset, maps] of SETS) {
  out[key] = {};
  for (const [mk, suffix, size, q] of maps) {
    const file = path.join(WORK, 'x', asset, `${asset}_1K-JPG_${suffix}.jpg`);
    if (!fs.existsSync(file)) { console.log('missing map', file); continue; }
    const b64 = fs.readFileSync(file).toString('base64');
    const dataUrl = await page.evaluate(async ({ src, size, q }) => {
      const img = new Image(); img.src = 'data:image/jpeg;base64,' + src; await img.decode();
      const c = document.getElementById('c'); c.width = size; c.height = size;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, size, size);
      return c.toDataURL('image/jpeg', q);
    }, { src: b64, size, q: q / 100 });
    out[key][mk] = dataUrl; total += dataUrl.length;
    console.log(key, mk, size, dataUrl.length);
  }
}
await browser.close();
let s = '// SF Underground - embedded CC0 PBR textures (ambientCG) as data URLs so the game loads from file://.\n// Textures: ambientCG.com, CC0 1.0 Universal. See LICENSES.md.\nexport const TEX = {\n';
for (const k in out) { s += `  ${k}: {\n`; for (const m in out[k]) s += `    ${m}: '${out[k][m]}',\n`; s += '  },\n'; }
s += '};\nexport const TEX_SOURCE = "ambientCG (ambientCG.com), CC0 1.0";\n';
fs.writeFileSync(OUT, s);
console.log('total data url chars', total, 'file bytes', s.length, '->', OUT);
