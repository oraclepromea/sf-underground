import fs from 'node:fs';
import zlib from 'node:zlib';
const map = {"garage": {"out": "src/garage.js", "parts": 1}, "data": {"out": "src/data.js", "parts": 2}, "car": {"out": "src/car.js", "parts": 2}, "audio": {"out": "src/audio.js", "parts": 2}, "playbase": {"out": "src/playbase.js", "parts": 1}, "play": {"out": "src/play.js", "parts": 2}, "sfworld": {"out": "src/sfworld.js", "parts": 5}, "main": {"out": "src/main.js", "parts": 3}, "index": {"out": "index.html", "parts": 1}, "style": {"out": "css/style.css", "parts": 2}, "shots": {"out": "scripts/make-shots.mjs", "parts": 1}, "readme": {"out": "README.md", "parts": 2}, "lic": {"out": "LICENSES.md", "parts": 1}};
for (const k in map) {
  const m = map[k]; let b = '';
  for (let i = 1; i <= m.parts; i++) b += fs.readFileSync('scripts/.b64/' + k + '.' + String(i).padStart(2, '0'), 'utf8');
  fs.writeFileSync(m.out, zlib.gunzipSync(Buffer.from(b, 'base64')));
}
fs.rmSync('scripts/.b64', { recursive: true, force: true });
console.log('applied', Object.keys(map).length, 'files');
