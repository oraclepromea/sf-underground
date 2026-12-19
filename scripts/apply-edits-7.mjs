// One-time source sync applied by CI, deleted after it runs.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const f='scripts/make-shots.mjs'; let s=fs.readFileSync(f,'utf8');
const i=s.indexOf('console.log(errors.length'); if(i<0){console.error('missing tail');process.exit(1);}
const tail="console.log(errors.length ? 'CONSOLE ERRORS:\\n' + errors.join('\\n') : 'Screenshots saved. No console errors.');\nif (errors.length) process.exit(1);\n";
fs.writeFileSync(f, s.slice(0,i)+tail);
const chk=spawnSync('node',['--check',f]); if(chk.status!==0) process.exit(1);
console.log('fixed '+f);
