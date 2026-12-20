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

| File | Original model | Used by |
| --- | --- | --- |
| `hot-hatchback.glb` | Hot Hatchback | HONDA CIVIC TYPE R (`kite`) |
| `sports-coupe.glb` | Rear-Engine Sports Coupe | TOYOTA GR SUPRA (`kaze`) |
| `muscle-coupe.glb` | Muscle Coupe | FORD MUSTANG GT (`bayline`) |
| `sport-sedan.glb` | Sport Sedan | BMW M3 COMPETITION (`aurelia`) |
| `off-roader.glb` | Boxy Off-Roader | RIVIAN R1T (`rivian`) |
| `grand-tourer.glb` | Grand Tourer | ASTON MARTIN DBS (`vortex`) |
| `electric-fastback.glb` | Electric Fastback | TESLA MODEL S PLAID (`tesla`) |
| `supercar.glb` | Mid-Engine Supercar | FERRARI F8 TRIBUTO (`ferrari`) |

## pedrosoandre/carros (Sketchfab, CC BY 4.0)

Mirror: <https://github.com/pedrosoandre/carros> (licence notes in that repo's `LICENSE-3D-MODELS.md`).

| File | Original work | Source |
| --- | --- | --- |
| `aventador.glb` | Lamborghini Aventador SVJ | <https://github.com/pedrosoandre/carros> |

Credit line for `aventador.glb`: "Lamborghini Aventador SVJ" from pedrosoandre/carros (Sketchfab, CC BY 4.0). Modified: simplified, meshopt compressed, textures recompressed.

## Tools used to prepare the files

- glTF-Transform 4.x (MIT) and meshoptimizer (MIT): simplify, meshopt compression, texture resize and WebP re-encode.
- sharp (Apache-2.0): WebP re-encoding.
- Runtime decoding: `MeshoptDecoder` from three.js examples (MIT).

## Rebuilding the embedded model data

`public/models/cars/data/<key>.js` is generated from the `.glb` files by:

    node public/models/cars/tools/build-data.mjs

If the binary files are not in the branch, rebuild `game.js` with `npm run build` after the data files are in place.
