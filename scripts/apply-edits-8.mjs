// One-time source sync applied by CI, deleted after it runs.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const f='scripts/make-shots.mjs'; let s=fs.readFileSync(f,'utf8');
const rep=(a,b)=>{ if(!s.includes(a)){console.error('missing: '+a.slice(0,50));process.exit(1);} s=s.split(a).join(b); };
rep('window.__sfuReady === true, null, { timeout: 150000 }','window.__sfuReady === true, null, { timeout: 480000 }');
rep('page.setDefaultTimeout(240000);','page.setDefaultTimeout(300000);');
rep("page.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));","page.on('pageerror', (e) => { errors.push(`[${tag}] ${e.message}`); console.log('PAGEERROR [' + tag + '] ' + e.message); });");
rep("const jpg = (name) => page.screenshot({ path: SHOT + name + '.jpg', type: 'jpeg', quality: 82 });","const jpg = async (name) => { await page.screenshot({ path: SHOT + name + '.jpg', type: 'jpeg', quality: 82 }); console.log('shot ' + name); };");
fs.writeFileSync(f,s);
const chk=spawnSync('node',['--check',f]); if(chk.status!==0){console.error('syntax bad');process.exit(1);}
console.log('patched '+f);
