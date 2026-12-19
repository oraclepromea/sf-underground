// One-time source sync applied by CI, deleted after it runs.
import fs from 'node:fs';
const f='scripts/make-shots.mjs'; let s=fs.readFileSync(f,'utf8');
for (const tag of ['desktop','mobile']) { const a="  watch(page, '"+tag+"');\n"; if (!s.includes(a)) { console.error('missing '+tag); process.exit(1); } s=s.replace(a, a+'  page.setDefaultTimeout(240000);\n'); }
fs.writeFileSync(f,s); console.log('patched '+f);
