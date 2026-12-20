import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/three.01.part', "H4sIAAMpJ2sC/2VUTW8aMRC98yvm2KoEpKSnfkmBLCQSKJQlzbEy3oF14vVsxzYhqvrfO94FlqaX9Xjsee/Nh3c4hFXJiIMnD0pr9B42xBBKhK2qEDxF1jjoDYdgXIH7QRkqC5ZU4WGHriAehhR/sY6usA3MiwklKNBWeW80fPGaTR2+QVBb2Bj2oUFblSpAGwQeQwoTtJdBPnn4ubpdZhm8OwnTxAgfoCYfLmqmpNK4LdRCgP79Ac54qKiIAsd4gfuaWEBN6EsKXTovxM+SIVMlUix+kshGriPI8mO8qdpg2pxqM+hpcj7ACr7C1tJa2UTYif3caxmhvfa7B3A9zvKJsZXRK3I4V3UtmvtwXRQmmB2OrFSv9VRrgy7MzLYUtSOln3NToFi0nyJVGPhVNnGzQb4Ogc06Bjw6TheEcKzcTvkV7kNkuTBWoYrWLqkaR97hlXgMa4sd5pgscVrcufPVpkZ3yHBjGHUw5JQ9aLyhuLbYqBTe7Fdsbii3jVbxEje2vX/KOZOqClG2DxyLM66JzFG4uvwvtwlts319KQaTC201pmyKW7R1ApoyxTpR32JlfF0i40HZnSavSiwkrqO5k5Yop7GYoy/7MFMyDt3pzDhULJ0KCTrtRkrmdq5kb5RtXTluK+mRT6Rywmb/sQ8tXPq+iUiuRfkqPmX/9eYipFBcdN779ZNU6+pGLCnhW+mL8SSnTchLJW9D6ime+TKbT9EhqyDdEz0LZF+niu9wLDPOSi5Zdd7TBZnTfDW2P66dju8xmU7a1ocl1qjCIx/7t5Tv+aTly+moGZ68Vlp6k2vRI4uoRO4gZV/jYenE5E2/zvd01Haa3RVx9OeMh5MZJQY5j+szhB+SPPHl0ZBJf8T1dLbENMfY1CiTCdNhTPKyfQJozxbyA+nDg2NUdmSJqtZxH0MdQ2P3/siDX33u/QUCbpCkJwUAAA==");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/three.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.mkdirSync('src', { recursive: true });
fs.writeFileSync('src/three.js', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/three.' + String(i).padStart(2, '0') + '.part');
console.log('applied src/three.js (1319 bytes)');
