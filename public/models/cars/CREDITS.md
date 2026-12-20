# Car model credits

These car models are third-party work. Nine of the ten are CC BY 4.0: the game must show the credit line for each one it uses. One is CC0 1.0 and needs no credit. All files are binary glTF 2.0 (`.glb`) with embedded textures. Nothing here comes from a low-poly pack.

Machine-readable details (file size, triangle count, bounding box, wheel nodes, scale) are in [`manifest.json`](manifest.json).

## vinish.dev - CC BY 4.0

Source page: <https://vinish.dev/free-3d-models/realistic-cars>  
Licence: CC BY 4.0, <https://creativecommons.org/licenses/by/4.0/>  
Each GLB keeps the author's credit line in its `asset.copyright` field.

| File | Credit line | Modified? |
| --- | --- | --- |
| `hot-hatchback.glb` | "Hot Hatchback" by vinish.dev (<https://vinish.dev/free-3d-models/>), CC BY 4.0 | No |
| `muscle-coupe.glb` | "Muscle Coupe" by vinish.dev (<https://vinish.dev/free-3d-models/>), CC BY 4.0 | Simplified to 86% of triangles so the file is under 4 MB |
| `mid-engine-supercar.glb` | "Mid-Engine Supercar" by vinish.dev (<https://vinish.dev/free-3d-models/>), CC BY 4.0 | No |
| `boxy-off-roader.glb` | "Boxy Off-Roader" by vinish.dev (<https://vinish.dev/free-3d-models/>), CC BY 4.0 | Simplified (target 62%) so the file is under 4 MB |
| `sport-sedan.glb` | "Sport Sedan" by vinish.dev (<https://vinish.dev/free-3d-models/>), CC BY 4.0 | No |

## Sketchfab authors, mirrored by pedrosoandre/carros - CC BY 4.0

Mirror: <https://github.com/pedrosoandre/carros> (licence notes in that repo's `LICENSE-3D-MODELS.md`). All four files were published on Sketchfab under CC Attribution (CC BY 4.0).

| File | Original work and author | Source page | Modified? |
| --- | --- | --- | --- |
| `toyota-supra-mk4.glb` | Toyota Supra MK4 (1994) by Black Snow (<https://sketchfab.com/BlackSnow02>) | <https://sketchfab.com/3d-models/none-8bebdee25b774067929bb33e648533ac> | Meshopt compression removed, textures recompressed (JPEG/PNG, max 1024 px) |
| `nissan-skyline-r34.glb` | Nissan Skyline R34 GT-R by Lexyc16 (<https://sketchfab.com/Lexyc16>) | <https://sketchfab.com/3d-models/none-ff8fb2251dfa4bb9979e7022c5a6666c> | Meshopt compression removed, textures recompressed, scaled to 4.60 m and centred on the ground |
| `mazda-rx7-fd.glb` | Mazda RX-7 FD by Lexyc16 (<https://sketchfab.com/Lexyc16>) | <https://sketchfab.com/3d-models/none-d35ff630df614771b82e7b2f59035b1e> | Meshopt compression removed, textures recompressed, scaled to 4.30 m and centred on the ground |
| `honda-civic-type-r.glb` | Honda Civic Type R -98 (Free Asset) by tiedtke (<https://sketchfab.com/tiedtke>) | <https://sketchfab.com/3d-models/none-b9604dd71c6546ec842702682019492a> | Meshopt compression removed, textures recompressed, scaled to 4.18 m and centred on the ground |

Credit lines to show:

- "Toyota Supra MK4 (1994)" by Black Snow, CC BY 4.0. Modified: meshopt compression removed, textures recompressed.
- "Nissan Skyline R34 GT-R" by Lexyc16, CC BY 4.0. Modified: meshopt compression removed, textures recompressed, rescaled.
- "Mazda RX-7 FD" by Lexyc16, CC BY 4.0. Modified: meshopt compression removed, textures recompressed, rescaled.
- "Honda Civic Type R -98 (Free Asset)" by tiedtke, CC BY 4.0. Modified: meshopt compression removed, textures recompressed, rescaled.

## Mint - CC0 1.0

| File | Credit line | Modified? |
| --- | --- | --- |
| `jdm-tuner-coupe.glb` | "JDM Tuner Sports Car" by Mint (<https://mint.gg/free-3d-models/jdm-tuner-sports-car>), CC0 1.0. No credit required. | No (file renamed only) |

Source page: <https://mint.gg/free-3d-models/jdm-tuner-sports-car>  
Licence: CC0 1.0 Universal, <https://creativecommons.org/publicdomain/zero/1.0/>

## Tools used to prepare the files

- [glTF-Transform](https://gltf-transform.dev) 4.x (MIT) and [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT): Meshopt decompression, texture recompression, scale and centring, simplification.
- sharp (Apache-2.0): JPEG/PNG re-encoding.

No game code, build script, doc or config was changed for these assets.
