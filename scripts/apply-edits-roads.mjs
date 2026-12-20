import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const dir = path.dirname(fileURLToPath(import.meta.url));
for (const name of ['roads1.patch', 'roads2.patch', 'roads3.patch']) {
  const p = path.join(dir, name);
  execFileSync('git', ['apply', '--whitespace=nowarn', p], { stdio: 'inherit' });
  fs.unlinkSync(p);
}
