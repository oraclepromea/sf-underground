import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/world.01.part', "H4sIAAMpJ2sC/3WOQU/CMBiG7/sV741L3RYPXAiHBVxInCwZmBkvpKwfUN1a8q0gxPjf7RjGaPTQpv369HnfKMIixaNRxFu2B6NwgzfLtQIZx2fsrTYuREGyxkIapCxNpdvKonVM5KCkk6j1kVpog3bT3cOXVgRRBLejq2x90LWP6JHLqGNAzZqUIoXJJIajkztw7/k6eyoM6LS37PDup8xSmxnp7c4JNPKV7sxRszWNbyv6lLKzC9TSqFRWzrJAlgkfW8qzjyzyZLoqBR5us2SZ5XOB+ye/nj2VLGO/5/MYH9iwbTAIo++2g1Ggm7+K/Edfa1fWtA5lXmTT1SzJUowxHMa/ni/frrrxT/0o+ASYkh65pAEAAA==");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/world.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.mkdirSync('src', { recursive: true });
fs.writeFileSync('src/world.js', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/world.' + String(i).padStart(2, '0') + '.part');
console.log('applied src/world.js (420 bytes)');
