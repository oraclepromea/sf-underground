// One-time source sync applied by CI, deleted after it runs.
import fs from 'node:fs';
const f='src/car.js'; let s=fs.readFileSync(f,'utf8');
const BWLINE='  const BW = W - 0.3; // body shell is narrower than the track, so the wheels and arches show';
const top=/^\s*const BW = W - 0\.3;[^\n]*\r?\n/;
if (top.test(s) && !s.slice(0,400).includes('export function buildCar')) { s=s.replace(top,''); }
else if (top.test(s) && s.trimStart().startsWith('const BW')) { s=s.replace(top,''); }
if (!s.includes(BWLINE)) {
  const anchor=/^([ \t]*const W = s\.W \* \(mods\.kit[^\n]*\r?\n)/m;
  if (!anchor.test(s)) { console.error('no anchor'); process.exit(1); }
  s=s.replace(anchor, (m,p1)=>p1+BWLINE+'\n');
}
if (/^[ \t]*const BW[^\n]*\n/.test(s)) { console.error('still at top'); process.exit(1); }
fs.writeFileSync(f,s); console.log('fixed '+f);
