import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(dir);
const apply = (name) => { const p = path.join(dir, name); execFileSync('git', ['apply', '--whitespace=nowarn', p], { stdio: 'inherit' }); fs.unlinkSync(p); };
apply('roads1.patch');
const sf = path.join(root, 'src', 'sfworld.js');
let src = fs.readFileSync(sf, 'utf8');
const anchor = '// ---------------------------------------------------------------- embedded textures';
const idx = src.indexOf(anchor);
if (idx < 0) throw new Error('anchor missing');
const parts = [];
for (let i = 1; i <= 5; i++) { const p = path.join(dir, `clean${i}.txt`); parts.push(fs.readFileSync(p, 'utf8')); fs.unlinkSync(p); }
src = src.slice(0, idx) + parts.join('') + src.slice(idx);
fs.writeFileSync(sf, src);
apply('roads3.patch');
