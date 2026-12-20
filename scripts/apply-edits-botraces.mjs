import fs from 'node:fs';
import { execSync } from 'node:child_process';
execSync('git apply scripts/botraces.patch', { stdio: 'inherit' });
fs.rmSync('scripts/botraces.patch', { force: true });
