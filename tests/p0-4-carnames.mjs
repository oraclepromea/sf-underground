// P0-4: each car's in-game name and number plate must match the real GLB source work in public/models/cars/CREDITS.md.
import fs from 'node:fs';
import path from 'node:path';
import { open, report, root } from './p0-helpers.mjs';

const credits = fs.readFileSync(path.join(root, 'public/models/cars/CREDITS.md'), 'utf8');
const { p, errs, close } = await open();
const cars = await p.evaluate(() => window.__sfu.CARS.map((c) => ({ id: c.id, name: c.name, plate: c.plate, sourceModel: c.sourceModel, style: c.style })));
await close();

const results = [];
const rows = credits.split('\n').filter((l) => l.trim().startsWith('|') && !/^\|\s*-+/.test(l));
for (const c of cars) {
  const row = rows.find((l) => l.includes('(`' + c.id + '`)')) || '';
  const m = row.match(new RegExp('([^|]+?)\\s*/\\s*([^|]+?)\\s*\\(`' + c.id + '`\\)'));
  const ok = !!c.plate && !!c.sourceModel && !!m && m[1].trim() === c.name && m[2].trim() === c.plate;
  const sourceOk = !!c.sourceModel && row.toLowerCase().includes(c.sourceModel.toLowerCase());
  results.push({ ok: ok && sourceOk, msg: `car ${c.id} name/plate/source matches CREDITS`, info: { name: c.name, plate: c.plate, sourceModel: c.sourceModel, creditsRow: m ? m[1].trim() + ' / ' + m[2].trim() : null } });
}
results.push({ ok: cars.length === 9 && new Set(cars.map((c) => c.plate)).size === 9, msg: '9 cars with 9 unique plates', info: cars.length });
report('P0-4', results, errs);
