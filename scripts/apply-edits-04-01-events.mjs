import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/events.01.part', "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");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/events.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.mkdirSync('src', { recursive: true });
fs.writeFileSync('src/events.js', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/events.' + String(i).padStart(2, '0') + '.part');
console.log('applied src/events.js (5152 bytes)');
