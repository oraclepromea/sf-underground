// Build script for SF Underground (developers only; players do not need it).
// 1. vendor/three-bundle.js: Three.js core + post-processing as a classic IIFE script that sets window.SFU_THREE.
// 2. game.js: the game source as a classic IIFE script. It has no ES module imports at runtime.
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shim = path.join(root, 'src', 'three.js');

// PHASE6 (SOUND): the recorded audio pack (public/sounds, public/music) holds large OGG binaries.
// Bake whether the pack is on disk now, so the game only asks the browser for those files when they
// exist (a missing file request would log a console error). Rebuild after adding the pack.
const PACK_FILES = [
  'public/sounds/engine/inline4_civic_type_r.ogg',
  'public/sounds/engine/ev_motor_whine_loop.ogg',
  'public/sounds/fx/crash_impact.ogg',
  'public/music/hyper_ultra_racing.ogg',
];
const audioPack = PACK_FILES.every((p) => fs.existsSync(path.join(root, p)));
console.log('PHASE6 audio pack present at build: ' + audioPack);

// Older source files import Three.js straight from '../vendor/three-bundle.js'.
// At build time that path points at src/three.js, which re-exports window.SFU_THREE.
const threeShim = {
  name: 'three-shim',
  setup(build) {
    build.onResolve({ filter: /vendor\/three-bundle\.js$/ }, () => ({ path: shim }));
  },
};

await esbuild.build({
  entryPoints: [path.join(root, 'src', 'vendor-entry.js')],
  bundle: true, format: 'iife', globalName: 'SFU_THREE', minify: true,
  outfile: path.join(root, 'vendor', 'three-bundle.js'),
});

await esbuild.build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true, format: 'iife', minify: true, plugins: [threeShim],
  define: { __SFU_AUDIO_PACK__: JSON.stringify(audioPack) }, // PHASE6
  outfile: path.join(root, 'game.js'),
});

console.log('Built vendor/three-bundle.js and game.js');
