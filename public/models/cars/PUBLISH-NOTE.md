# Phase 3 cars - what is on this branch and what is not

Code on this branch: `src/car.js`, `src/carmodels.js`, `public/models/cars/manifest.json`, `CREDITS.md`, `tools/build-data.mjs`.

## Not on the remote branch (binary / large files)

The GitHub file API call limit (413) is smaller than the model payload, so these files exist only in the
local `phase-3-cars` commit (`63778af`, `0556296`) and were NOT published here:

- `public/models/cars/*.glb` (9 files, 0.57-0.97 MB each)
- `public/models/cars/data/*.js` (the same 9 GLBs as base64 scripts, 0.76-1.30 MB each)
- `game.js` (rebuilt bundle, 1.14 MB)
- `public/models/cars/shots/*.jpg` (24 screenshots)
- `public/models/cars/tools/shots.mjs`, `inspect-*.mjs`, `inspect.html`

Until those binary files are added, the game on this branch falls back to the procedural cars (no console errors).

## How to finish the publish

1. Get the GLBs from the local `phase-3-cars` branch, or re-make them with glTF-Transform optimize
   (`--compress meshopt --texture-size 512 --texture-compress webp --simplify-ratio 0.42 --simplify-error 0.001
   --flatten false --join false --palette false --instance false`) from these CC BY 4.0 sources:
   vinish.dev/realistic-cars: hot-hatchback, rear-engine-sports-coupe (-> sports-coupe), muscle-coupe, sport-sedan,
   boxy-off-roader (-> off-roader), grand-tourer, electric-fastback, mid-engine-supercar (-> supercar);
   pedrosoandre/carros assets/lamborghini-aventador-svj.glb (-> aventador).
2. `node public/models/cars/tools/build-data.mjs` (writes `data/<key>.js`).
3. `npm ci && npm run build` (rebuilds `game.js`).
