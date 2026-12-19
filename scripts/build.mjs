// Build script for SF Underground (developers only; players do not need it).
// 1. vendor/three-bundle.js: Three.js core + post-processing as a classic IIFE script that sets window.SFU_THREE.
// 2. game.js: the game source as a classic IIFE script. It has no ES module imports at runtime.
import esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shim = path.join(root, 'src', 'three.js');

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
  outfile: path.join(root, 'game.js'),
});

console.log('Built vendor/three-bundle.js and game.js');
