import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/build-textures.01.part', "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" +
  "TV3FAveSN/gGIuD+B4NidohuEgAA");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/build-textures.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.mkdirSync('scripts', { recursive: true });
fs.writeFileSync('scripts/build-textures.mjs', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/build-textures.' + String(i).padStart(2, '0') + '.part');
console.log('applied scripts/build-textures.mjs (4718 bytes)');
