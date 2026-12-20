# Credits

All code, 3D models, buildings, sky, UI, music and sound effects in SF Underground are original work made for
this project, except for the third-party assets listed here. Full licence texts and details are in
[`LICENSES.md`](LICENSES.md).

| Asset | Author / source | Licence | Used for |
| --- | --- | --- | --- |
| Road geometry, street names, landmark coordinates | © OpenStreetMap contributors — https://www.openstreetmap.org/copyright | ODbL 1.0 | `src/sfdata.js` (ways, names, base routes), shown on the main menu as "Map data © OpenStreetMap contributors (ODbL)" |
| Textures: Asphalt031, Bricks105, Concrete034, Concrete048, Plaster001, PavingStones128, Metal032, Facade013 | ambientCG — https://ambientcg.com | CC0 1.0 | `src/textures.js`, downscaled and re-encoded |
| Terrain elevation (DEM) for San Francisco, Treasure Island and the East Bay shore | AWS Open Data — Terrain Tiles (Mapzen Terrarium tiles, z=13; sources SRTM, USGS 3DEP/NED) — https://registry.opendata.aws/terrain-tiles/ | Public domain / CC-BY 4.0 (as published by the registry) | `src/sfdem-data.js`, built by `scripts/build-dem.mjs` |
| Three.js core + EffectComposer, RenderPass, UnrealBloomPass, OutputPass | three.js authors — https://threejs.org | MIT | `vendor/three-bundle.js` |
| Esbuild (build tool only, not shipped in the game) | Evan Wallace — https://esbuild.github.io | MIT | `scripts/build.mjs` |
| Engine / EV audio, music, UI sounds | Original procedural Web Audio synthesis | Original work | `src/audio.js` — no recorded samples embedded |
| Cars, buildings, landmarks, terrain, sky, UI, text | Original procedural geometry and writing | Original work | `src/car.js`, `src/sfworld.js`, `src/showroom.js`, `index.html`, `css/` |

No third-party fonts, images, music or recorded audio are bundled. The race names, car descriptions and all
in-game text were written for this project.
