// PHASE 5b: better camera poses for two of the Phase 5 screenshots in scripts/make-shots.mjs
// (Russian Hill looks down the hill to the south; Bay Bridge stands on the bridge deck looking east).
// Runs right after scripts/apply-edits-phase5-world.mjs (CI loops over scripts/apply-edits-*.mjs) and is safe to run twice.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'scripts', 'make-shots.mjs');
let s = fs.readFileSync(file, 'utf8');
let changed = 0;
const edits = [
  ["    await pose(47, -1787, 0.15, 4, 'russianhill');       // Hyde St at the Russian Hill summit, downhill to the bay\n",
   "    await pose(47, -1787, 3.29, 4, 'russianhill');       // Hyde St at the Russian Hill summit, looking down the hill to the south\n"],
  ["    { const x = 4450, z = -1640; await pose(x, z, Math.atan2(6500 - x, -2870 - z), 6, 'baybridge'); }\n",
   "    { await pose(4487, -1492, Math.atan2(6510 - 4487, -2874 + 1492), 6, 'baybridge'); } // Bay Bridge deck, looking east to Oakland\n"],
];
for (const [oldText, newText] of edits) {
  if (s.includes(newText)) continue;
  if (!s.includes(oldText)) throw new Error('make-shots pose not found: ' + oldText.trim());
  s = s.replace(oldText, () => newText); changed++;
}
if (changed) fs.writeFileSync(file, s);
console.log('PHASE5b pose edits applied (' + changed + ' replacements)');
