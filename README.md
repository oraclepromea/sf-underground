# SF UNDERGROUND

Night street racing on the real streets of San Francisco. Tune cars, beat rivals, run the city.

![SF Underground - Embarcadero Run](screenshots/embarcadero.jpg)

## Play it

1. Download or clone this repo.
2. Double-click **`index.html`**.

That is all. No install, no build, no server. The game runs straight from `file://` in Chrome, Brave, Edge and Firefox. The Three.js bundle, the game code, the street data and the textures are already committed as classic scripts (`vendor/three-bundle.js` and `game.js`).

## Round two: real San Francisco

### Real street data (OpenStreetMap, ODbL)

- The city is built from real OpenStreetMap road data: about 9,900 road ways with **1,454 real street names**, in the real street grid, at real angles and spacing, from the Embarcadero to Ocean Beach and from the Presidio to Twin Peaks.
- Road classes keep their real character: Market Street and the Embarcadero are wide multi-lane boulevards with lane markings, the freeway approaches become the Bay Bridge and the Golden Gate Bridge decks, and Chinatown lanes stay narrow and tight. Drivable roads are widened to about 1.3 to 1.5 times real width so racing feels good.
- The bay, the ocean, the Marina, the Presidio and Yerba Buena Island are where they really are. Terrain follows real hills: Nob Hill, Russian Hill, Telegraph Hill, Pacific Heights, Twin Peaks, Mount Sutro, Potrero Hill, Bernal Heights and more.
- Landmarks stand at their real coordinates: Transamerica Pyramid, Salesforce Tower, Coit Tower, the Ferry Building with its clock tower, the Chinatown Dragon Gate on Grant Avenue, the Painted Ladies on Steiner Street, City Hall, the Palace of Fine Arts, the Golden Gate Bridge and the Bay Bridge with its LED lights.
- Traffic cars drive real lanes on real streets around you.
- Data is baked into `src/sfdata.js` (about 310 KB, compressed integer deltas) by `scripts/build-sfdata.py` from Overpass API responses. Nothing is fetched at run time.

### 14 named races on real routes

Open **RACE → 14 SF RACES**. Races are grouped by area, and every card shows the name, length, street list, traffic count, a setup tip, prize, respect and your best time. Each race has its own route, rivals, rewards and best time.

| Area | Race | Route streets | Length |
| --- | --- | --- | --- |
| Waterfront | Embarcadero Run | The Embarcadero, Mission Street (piers, Ferry Building, Fisherman's Wharf) | 3.7 km |
| Waterfront | Market Street Sprint | Market Street (Castro to the Ferry Building) | 5.0 km |
| Downtown | SoMa Circuit | Howard, 3rd, Harrison, 4th, Townsend | 3.2 km |
| Downtown | Bay Bridge Approach | Folsom, Fremont, Bay Bridge (I-80) | 7.3 km |
| Hills & North | Chinatown Climb | Grant, Sacramento, Mason (Dragon Gate to Nob Hill) | 0.8 km |
| Hills & North | Lombard Loop | Lombard, Hyde, Filbert, Polk (Russian Hill) | 1.0 km |
| Hills & North | Twin Peaks Hillclimb | Twin Peaks Boulevard to the lookout and back | 10.5 km |
| Hills & North | Marina and the Palace | Marina Boulevard, Laguna, Bay (Marina Green, Fort Mason, Palace of Fine Arts) | 3.4 km |
| Hills & North | Golden Gate Run | Lincoln Boulevard, Presidio Parkway, Golden Gate Bridge | 5.4 km |
| Hills & North | North Beach Nights | Columbus, Broadway, Larkin, Union, Hyde, Stockton | 4.0 km |
| Mission & Castro | Mission District Dash | Mission, 16th, Valencia, 24th | 3.2 km |
| West Side | Haight to the Park | Haight, Stanyan, JFK Drive, Kezar Drive, Lincoln Way | 4.0 km |
| West Side | Great Highway Blast | Great Highway, Lincoln Way, Sloat | 4.7 km |
| West Side | Sunset Boulevard Long Haul | 19th Avenue, Sloat, Sunset Boulevard | 8.7 km |

The rival ladder and Checkpoint Rush (Twin Peaks time attack) also run on the new routes. Free Roam starts at the Dragon Gate on Grant Avenue.

### Race guidance (clearer than round one)

- A **big 3D arrow floats above your car**, always on screen, and rotates to point at the next gate or turn. It turns gold for the finish.
- A **wide HUD arrow at the top of the screen** turns with the route and shows the distance to the next gate.
- Flowing road chevrons lead to the next gate, the gate itself has a tall light beam and a pulsing ring, and the **minimap** shows the local real street map, the full route line, the next gate (clamped to the edge when far), rivals, traffic and your car.
- A big **LEFT / RIGHT turn countdown** (3-2-1) shows before sharp, narrow corners.
- A loud blinking **WRONG WAY** warning shows if you drive against the route.

### Graphics

- **Real PBR textures embedded as base64 data URLs** in `src/textures.js` (about 248 KB total, downscaled 160-384 px JPEG maps): wet asphalt with normal and roughness maps, brick, concrete, painted stucco, sidewalk paving, facade, secondary concrete and metal. Sources are ambientCG (CC0 1.0), listed in `LICENSES.md`.
- **Buildings**: merged per material (brick, stucco, concrete, glass tower) with real texture maps, glowing window grids and frames, roof quads, downtown height bands, and reserved plots kept clear around landmarks. Buildings never stand in a street.
- **Landmarks**: Golden Gate Bridge (art-deco towers, catenary cables, suspenders, deck lamps, red beacons), Bay Bridge (two spans, cables, the LED light sculpture), Transamerica Pyramid, Salesforce Tower with a glowing crown, Coit Tower, the Ferry Building with a lit clock tower, the Dragon Gate with lanterns, the Painted Ladies, City Hall, the Palace of Fine Arts.
- **Street details**: about 54,000 instanced objects - street lamps, sidewalk crowds, hydrants, trash bins - plus additively blended warm lamp light pools, six real point lights that follow you from lamp to lamp, headlight spot lights that light the road, and moonlight shadows.
- **Environment**: generated night sky (stars, moon, horizon city glow, wet reflections) through PMREM for paint, glass and wet asphalt reflections. A small Poly Haven HDRI was not embedded: it would add hundreds of KB and could not beat the generated sky at this repo size, so the sky was made deeper and richer instead. See "Not done yet".
- **Cars**: six bodies from round one (hatch, coupe, fastback, sedan, muscle, super) with curved profiles, wheel arches, rims, calipers, tinted glass, clearcoat paint, spoilers, exhausts, hood scoops and neon underglow. The full spline-swept body rebuild was not completed (see "Not done yet").
- Rendering keeps ACES filmic tone mapping, bloom, fog, auto quality drop and `?hq` to force full quality.

**Still in the game**: six cars with paints, finishes, engine, turbo, nitrous, exhaust, rims, spoiler, kit, tint and neon mods, five rivals on a ladder, 14 street races, Checkpoint Rush, free roam, music, live engine audio, touch controls for phones, saves in `localStorage` (skipped safely if the browser blocks it), drift combo scoring, near-miss bonuses, mid-race upgrade cards, style cash and speed boosts.

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrows | Drive |
| Space | Handbrake / drift |
| Shift or N | Nitrous |
| 1 2 3 | Pick an upgrade card |
| R | Reset to the road |
| Esc | Pause |
| M | Music on / off |

On a phone, use the on-screen pads.

## Screenshots

All captured from `index.html` opened from disk (`file://`) by `scripts/make-shots.mjs`.

| | |
| --- | --- |
| ![Embarcadero Run](screenshots/embarcadero.jpg) | ![Embarcadero boost](screenshots/embarcadero-boost.jpg) |
| ![14 SF races grouped by area](screenshots/events.jpg) | ![Grant Avenue, Chinatown, free roam](screenshots/freeroam.jpg) |
| ![Twin Peaks Hillclimb](screenshots/twinpeaks.jpg) | ![Mission District Dash](screenshots/mission.jpg) |
| ![Menu: Dragon Gate, Grant Avenue](screenshots/menu.jpg) | ![Garage](screenshots/garage.jpg) |
| ![Upgrade pick](screenshots/upgrade.jpg) | ![Results](screenshots/results.jpg) |
| ![Checkpoint Rush](screenshots/checkpoint.jpg) | ![Mobile race](screenshots/mobile-race.jpg) |

## Licences and credits

- **Map data © OpenStreetMap contributors**, licensed under the **Open Database Licence (ODbL) 1.0** - https://www.openstreetmap.org/copyright. Used for the road network, street names and landmarks positions. The derived baked data in `src/sfdata.js` is offered under the same ODbL terms.
- **Textures © ambientCG** (https://ambientcg.com), **CC0 1.0 Universal** (public domain): Asphalt031, Bricks105, Concrete034, Plaster001, PavingStones128, Metal032, Facade013, Concrete048. Downscaled and re-encoded as JPEG data URLs in `src/textures.js`.
- **Three.js** (MIT) bundled in `vendor/three-bundle.js`.
- Everything else - game code, cars, sky, building placement, sound - is original work generated in code.
- See `LICENSES.md` for details.

## For developers

- `src/` holds the readable modules: `sfdata.js` (baked OSM streets and 14 routes), `textures.js` (embedded PBR maps), `sfworld.js` + `world.js` (real SF world builder, terrain, roads, buildings, landmarks, minimap), `main.js` (boot, HUD, loop), `play.js` + `playbase.js` (racing, physics, traffic on OSM lanes), `guide.js` (arrows, beam, HUD arrow, turn countdown), `fun.js` (scoring, popups, upgrade cards), `car.js`, `showroom.js`, `garage.js`, `events.js`, `data.js`, `audio.js`, `three.js`. The round-one `roads.js`, `buildings.js` and `landmarks.js` are kept in the repo for reference but are no longer imported.
- `scripts/build-sfdata.py` regenerates `src/sfdata.js` from Overpass API road data (needs Python 3 and the raw JSON tiles; see the header of the script).
- `npm install`, then `npm run build` rebuilds `vendor/three-bundle.js` and `game.js` with esbuild.
- `node scripts/make-shots.mjs` (after `npm i --no-save playwright` and `npx playwright install chromium`) recaptures `screenshots/` from `file://` and fails on any console error.
- GitHub Actions runs the build and the screenshot script on every push to `main`, then commits the bundles and screenshots. Open `index.html?hq` to force full quality.
- Debug hooks: `window.__sfu` exposes `startById(kind, id)`, `skipCountdown()`, `warpToNextCp()`, `placeOnRoute(ahead, speed)`, `pickFirst()`, `sim(seconds, input)`, `grant(n)`, `race`, `world`.
- Performance was checked under software WebGL only (Playwright Chromium). Real-GPU frame rate on your own machine has not been measured.

## Not done yet / known limits

- **HDRI**: the sky is still the generated night environment map (richer than round one), not an embedded Poly Haven HDRI.
- **Cars**: the bodies are still the round-one extruded-profile shapes (curved profiles, arches, rims, glass, lights, spoilers). The planned closed-spline-swept bodies with separate fenders, beveled edges, door seams and lens housings are not built yet; six silhouettes exist instead of three new ones.
- **City detail**: bay windows, fire escapes, cornices, awnings, garage doors, stoops, rooftop water tanks, chimneys, hanging wires, cable car tracks and overhead wires, bus stops and pedestrians that walk (the crowd is static) are not modelled yet.
- **Puddles and stretched neon reflections** are approximated by the wet low-roughness asphalt with the environment map, not by a dedicated puddle pass.
- **Landmarks** are simplified landmark-coloured geometry, not detailed models. The cable car from round one is not placed on the new world.
- The Embarcadero Run starts at Mission Bay, passes the Ferry Building and ends at Fisherman's Wharf (the example in the brief said Ferry Building to Bay Bridge; the baked route is the longer waterfront straight).
- The repo is still compact: `game.js` is about 0.7 MB (including the embedded textures), `src/sfdata.js` 0.32 MB, `vendor/three-bundle.js` 0.7 MB; screenshots are JPEG.

## Save data

Progress is saved in `localStorage` under `sf-underground-save-v1`. Clear site data or the browser's local storage to reset.
