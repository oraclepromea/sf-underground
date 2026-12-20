# Car model credits

These car models are third-party work, all under CC BY 4.0 (the game must show the credit line for each one it uses).
All files are binary glTF 2.0 (`.glb`). They were re-exported with glTF-Transform (meshopt compression, textures
recompressed to WebP at 512 px, meshes simplified) so each file is under 1 MB. `manifest.json` holds the wheel node
names, target length and material roles. `data/<key>.js` is the same GLB as a base64 classic script so the game
runs from `file://` (loaded with `THREE.GLTFLoader.parse`).

## vinish.dev - CC BY 4.0

Source page: <https://vinish.dev/free-3d-models/realistic-cars>
Licence: CC BY 4.0, <https://creativecommons.org/licenses/by/4.0/>
Credit line: "Realistic car models" by vinish.dev (<https://vinish.dev/free-3d-models/>), CC BY 4.0. Modified: simplified, meshopt compressed, textures recompressed.

The in-game name and number plate of each car must match the real model work below (the source credit).
The generic vinish.dev models are named after their original model works, not after real car brands.

| File | Original model (source credit) | Used by: in-game name / plate (`id`) |
| --- | --- | --- |
| `hot-hatchback.glb` | Hot Hatchback | HOT HATCHBACK / HATCH 73 (`kite`) |
| `sports-coupe.glb` | Rear-Engine Sports Coupe | REAR-ENGINE SPORTS COUPE / SPORT 24 (`kaze`) |
| `muscle-coupe.glb` | Muscle Coupe | MUSCLE COUPE / MUSCLE 68 (`bayline`) |
| `sport-sedan.glb` | Sport Sedan | SPORT SEDAN / SEDAN 31 (`aurelia`) |
| `off-roader.glb` | Boxy Off-Roader | BOXY OFF-ROADER / OFFRD 22 (`rivian`) |
| `grand-tourer.glb` | Grand Tourer | GRAND TOURER / TOURER 12 (`vortex`) |
| `electric-fastback.glb` | Electric Fastback | ELECTRIC FASTBACK / VOLT 90 (`tesla`) |
| `supercar.glb` | Mid-Engine Supercar | MID-ENGINE SUPERCAR / MID 8 (`ferrari`) |

## pedrosoandre/carros (Sketchfab, CC BY 4.0)

Mirror: <https://github.com/pedrosoandre/carros> (licence notes in that repo's `LICENSE-3D-MODELS.md`).

| File | Original work | Source |
| --- | --- | --- |
| `aventador.glb` | Lamborghini Aventador SVJ | LAMBORGHINI AVENTADOR SVJ / SVJ 63 (`phantom`) · <https://github.com/pedrosoandre/carros> |

Credit line for `aventador.glb`: "Lamborghini Aventador SVJ" from pedrosoandre/carros (Sketchfab, CC BY 4.0). Modified: simplified, meshopt compressed, textures recompressed.

## Tools used to prepare the files

- glTF-Transform 4.x (MIT) and meshoptimizer (MIT): simplify, meshopt compression, texture resize and WebP re-encode.
- sharp (Apache-2.0): WebP re-encoding.
- Runtime decoding: `MeshoptDecoder` from three.js examples (MIT).

## Rebuilding the embedded model data

`public/models/cars/data/<key>.js` is generated from the `.glb` files by:

    node public/models/cars/tools/build-data.mjs

If the binary files are not in the branch, rebuild `game.js` with `npm run build` after the data files are in place.
