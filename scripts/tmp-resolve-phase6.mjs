import fs from 'node:fs';

function resolve(file, replacement) {
  let s = fs.readFileSync(file, 'utf8');
  if (!s.includes('<<<<<<< HEAD')) return;
  const i = s.indexOf('<<<<<<< HEAD');
  const marker = '>>>>>>> origin/phase-6-sound';
  const j = s.indexOf(marker, i);
  if (j < 0) throw new Error('no end marker in ' + file);
  s = s.slice(0, i) + replacement + s.slice(j + marker.length);
  fs.writeFileSync(file, s);
}

resolve('index.html', '  <!-- RENDERFX -->\n  <link rel="stylesheet" href="./css/renderfx.css">\n  <!-- PHASE6 --><link rel="stylesheet" href="./css/sound.css">');
resolve('src/main.js', "import { initFun, funReset, funPop, funState } from './fun.js';\nimport { initSoundUI } from './soundui.js'; // PHASE6\nimport { initRevTest } from './revtest.js'; // PHASE6");
