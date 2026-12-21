import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync, unlinkSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const b64dir = 'scripts/.b64';
function unpack(name) {
  const parts = readdirSync(b64dir).filter((f) => f.startsWith(name + '.')).sort();
  if (!parts.length) throw new Error('missing payload ' + name);
  const b64 = parts.map((f) => readFileSync(b64dir + '/' + f, 'utf8')).join('').replace(/\s+/g, '');
  return brotliDecompressSync(Buffer.from(b64, 'base64'));
}
const ok = (label, cond) => { if (!cond) throw new Error('patch failed: ' + label); console.log('ok', label); };
const sm = unpack('streetmap');
writeFileSync('src/streetmap.js', sm);
console.log('src/streetmap.js', sm.length, createHash('sha256').update(sm).digest('hex').slice(0, 16));
const shots = unpack('shots');
writeFileSync('scripts/street-shots.mjs', shots);
console.log('scripts/street-shots.mjs', shots.length);
{
  let s = readFileSync('src/sfworld.js', 'utf8');
  const imp = "import { inCore, buildBackdrop, buildStreetTrees, buildDistrict } from './herocore.js';";
  ok('sfworld import', s.includes(imp));
  s = s.replace(imp, imp + "\nimport { buildStreetDistrict } from './streetmap.js';");
  const a = "if (!inCore(cx, cz)) continue; // HERO CORE: buildings only inside the 3 km x 3 km core";
  ok('sfworld core skip 1', s.includes(a));
  s = s.replace(a, "if (inCore(cx, cz)) continue; // street-by-street district builds the core; generic blocks fill outside it");
  const b = "          // only place buildings within the compact hero-core district\n          if (!inCore(cx, cz)) continue;";
  ok('sfworld core skip 2', s.includes(b));
  s = s.replace(b, "          // the compact core is built street by street (src/streetmap.js)\n          if (inCore(cx, cz)) continue;");
  const oldBlock = [
    "  // ---- HERO CORE: add backdrop skyline + street trees for compact district",
    "  try { buildBackdrop(scene, terrainHeight); } catch (e) { console.warn('backdrop:', e); }",
    "  try { buildStreetTrees(scene, terrainHeight, rng); } catch (e) { console.warn('street trees:', e); }",
    "  // HERO CORE compact district: new varied street-wall geometry from src/district.js",
    "  try { buildDistrict(scene, terrainHeight, 90909, { onStreet, addBox }); } catch (e) { console.warn('district:', e); }",
    "",
    "  return { scene, terrainHeight, surfaceHeight, addBox, addCircle, collideCircle, onStreet, buildings: buildingBoxes, update, setDaylight, get dayMode() { return dayMode; }, minimap: mm, mmInfo, env: E.env, water, terrainHeightAt: terrainHeight, bridges, mapCheck, jumps: jumps(), puddles: wet.count };",
  ].join('\n');
  ok('sfworld tail block', s.includes(oldBlock));
  const newBlock = [
    "  // ---- compact district built street by street (src/streetmap.js)",
    "  let streetDistrict = null;",
    "  try { streetDistrict = buildStreetDistrict(scene, terrainHeight, { ways: wayList, ROAD_W, WALK_W, rng, onStreet, addBox }); } catch (e) { console.warn('street district:', e); };",
    "",
    "  return { scene, terrainHeight, surfaceHeight, addBox, addCircle, collideCircle, onStreet, buildings: buildingBoxes, update, setDaylight, get dayMode() { return dayMode; }, minimap: mm, mmInfo, env: E.env, water, terrainHeightAt: terrainHeight, bridges, mapCheck, jumps: jumps(), puddles: wet.count, streetDistrict };",
  ].join('\n');
  s = s.replace(oldBlock, newBlock);
  writeFileSync('src/sfworld.js', s);
}
{
  let s = readFileSync('tests/qa/lib/instrument.mjs', 'utf8');
  ok('instrument anchor 1', s.includes('puddles: wet.count };'));
  s = s.replace('puddles: wet.count };', 'puddles: wet.count, streetDistrict };');
  ok('instrument anchor 2', s.includes('puddles: wet.count, qa };'));
  s = s.replace('puddles: wet.count, qa };', 'puddles: wet.count, streetDistrict, qa };');
  writeFileSync('tests/qa/lib/instrument.mjs', s);
}
{
  let s = readFileSync('.gitignore', 'utf8');
  if (!s.split('\n').some((l) => l.trim() === '.qa-libs/')) s += '\n.qa-libs/\n';
  writeFileSync('.gitignore', s);
}
rmSync(b64dir, { recursive: true, force: true });
for (const f of ['scripts/apply-streetmap.mjs', '.github/workflows/apply-streetmap.yml']) { if (existsSync(f)) unlinkSync(f); }
console.log('APPLY_DONE');
