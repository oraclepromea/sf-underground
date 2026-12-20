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
| Sound code, per-car engine models (Q10), EV voices, synth music, UI sounds, garage rev test | Original Web Audio work for this project (no samples, no synthesis of third-party code) | Original work | `src/audio.js`, `src/enginevoice.js`, `src/enginesynth.js`, `src/revtest.js`, `src/radio.js`, `src/synthmusic.js`, `src/soundui.js`, `src/soundbank.js` |
| Recorded engine, EV, tyre, crash, nitro, gear and music pack (optional, in `public/`) | jason.burke / archive.org, vinish.dev, OpenGameArt authors (cynicmusic, congusbongus, glitchart, omfgdude, hatmix, zhelanov, tricksntraps, qubodup and others) | CC0 1.0, CC BY 3.0, CC BY 4.0 | `public/sounds/engine/`, `public/sounds/fx/`, `public/music/`. Full per-file credits and licences: `public/sounds/CREDITS.md`, `public/music/CREDITS.md`, `public/sounds/manifest.json`. Not yet on `main`; the game falls back to the synth when the files are absent. |
| Cars, buildings, landmarks, terrain, sky, UI, text | Original procedural geometry and writing | Original work | `src/car.js`, `src/sfworld.js`, `src/showroom.js`, `index.html`, `css/` |

No third-party fonts, images, music or recorded audio are bundled. The race names, car descriptions and all
in-game text were written for this project.
