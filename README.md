# SF UNDERGROUND

Night street racing on the hills of San Francisco. Tune cars, beat rivals, run the city.

![SF Underground race](screenshots/race.jpg)

## Play it

1. Download or clone this repo.
2. Double-click **`index.html`**.

That is all. No install, no build, no server. The game runs straight from `file://` in Chrome, Brave, Edge and Firefox. The Three.js bundle and the game code are already committed as classic scripts (`vendor/three-bundle.js` and `game.js`).

## What is in the game

**Race guidance**
- Big glowing 3D arrows hover over the road and point along the route to the next gate.
- Animated chevrons on the asphalt flow toward the next gate.
- The next gate has a tall light beam and a pulsing ring on the ground, visible far away and through traffic. The finish gate is gold.
- A LEFT / RIGHT turn warning shows before every corner, and the top-left HUD shows the distance to the next gate.
- The minimap shows the route, a line to the next gate, traffic, rivals and your car. A blinking WRONG WAY sign shows if you drive the wrong way.

**Scoring and rewards**
- Drift scoring with a combo meter. The combo goes up on drifts, near misses, clean stretches and checkpoints. It drops when you crash or run out of time.
- Near-miss bonuses for passing traffic close at speed.
- Cash and respect popups fly in on every reward. Style cash is paid during the race and a clean run pays a bonus at the finish.
- Split feedback, best combo, best times and a NEW BEST callout on the results screen.
- A 3-2-1-GO countdown at the start of every race.

**Mid-race upgrades**
- On checkpoints 1, 3, 5 and so on, the race pauses on a pick-one-of-three card: engine, turbo, exhaust, spoiler, body kit, rims or nitrous.
- The upgrade is free, it is installed on your car at once (wings, scoops, exhaust tips, wider arches and stats change live) and the nitro tank refills. Keys 1-3 or click. In Free Roam a card appears every few seconds of cruising.

**Speed and boost**
- Higher top speeds and faster acceleration for all six cars, with rivals and prizes rebalanced to match.
- Nitrous gives a stronger push, a wider FOV, speed lines, screen shake, exhaust flames and a louder boost.

**Cars**
- Six body shapes (hatch, coupe, fastback, sedan, muscle, super) built from curved profiles with clear real wheel arches, wheels with rims, tyres and brake calipers, clear tinted glass, clearcoat metallic paint, headlights, brake lights, spoilers, exhausts, hood scoops and neon underglow.
- Traffic cars use the same body shapes and materials.

**World**
- San Francisco at night: hills, wet asphalt with lane lines, double yellow lines, crosswalks, curbs and sidewalks, puddles and tyre wear.
- Blocks of brick, stone, glass tower and modern buildings with glowing window grids, roofs with AC units, water tanks and antenna beacons, neon storefront signs, awnings and rooftop billboards.
- Street lamps and trees line every street.
- Landmarks: Golden Gate Bridge (art-deco towers, cables, suspender ropes, deck lamps), Bay Bridge (with the LED light sculpture), Transamerica Pyramid, Coit Tower, the Painted Ladies, the Chinatown Dragon Gate, the Ferry Building with its clock tower, and a moving cable car.
- Rendering: ACES filmic tone mapping, sRGB output, a generated night-sky environment map (sky, stars, moon, horizon city glow) used through PMREM for reflections on paint, glass and wet roads, a shadow-casting moon light that follows your car, bloom on neon, lamps and signs, depth fog and a night sky.

**Still in the game**: six cars with paints, finishes, engine, turbo, nitrous, exhaust, rims, spoiler, kit, tint and neon mods, five rivals on a ladder, four sprints, Checkpoint Rush, free roam, four music tracks, live engine audio, touch controls for phones, saves in `localStorage` (skipped safely if the browser blocks it), auto quality drop on slow devices.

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

Captured from `index.html` opened from disk.

| | |
| --- | --- |
| ![menu](screenshots/menu.jpg) | ![garage](screenshots/garage.jpg) |
| ![race](screenshots/race.jpg) | ![boost](screenshots/boost.jpg) |
| ![upgrade](screenshots/upgrade.jpg) | ![checkpoint](screenshots/checkpoint.jpg) |
| ![events](screenshots/events.jpg) | ![free roam](screenshots/freeroam.jpg) |
| ![results](screenshots/results.jpg) | ![mobile race](screenshots/mobile-race.jpg) |

## Assets and licence

No third-party art, textures, models or sound files are bundled. Everything you see is generated in code at run time: car bodies, wheel rims, building facades, road markings, signs, billboards, the night-sky environment map, the minimap and the audio.

I checked free asset libraries before building: Poly Haven (CC0 HDRIs, textures, models), ambientCG (CC0 PBR textures), Kenney (CC0) and Quaternius (own licence, no redistribution as assets). None were needed: the browser cannot fetch local texture files from `file://` without a server, and a bundled HDRI would have added megabytes to the repo.

## For developers

- `src/` holds the readable modules: `main.js` (boot, HUD, loop), `play.js` + `playbase.js` (racing, physics), `guide.js` (arrows, beam, warnings), `fun.js` (scoring, popups, upgrade cards), `car.js`, `world.js`, `roads.js`, `buildings.js`, `landmarks.js`, `showroom.js`, `garage.js`, `events.js`, `data.js`, `audio.js`, `three.js`.
- `npm install`, then `npm run build` rebuilds `vendor/three-bundle.js` and `game.js` with esbuild.
- `node scripts/make-shots.mjs` (after `npm i --no-save playwright` and `npx playwright install chromium`) recaptures `screenshots/` from `file://` and fails on any console error.
- GitHub Actions runs the build and the screenshot script on every push to `main`, then commits the bundles and screenshots. Open `index.html?hq` to force full quality.
- Debug hooks: `window.__sfu` exposes `startById(kind, id)`, `skipCountdown()`, `warpToNextCp()`, `pickFirst()`, `sim(seconds, input)`, `grant(n)` and `race`.
- Performance was checked under software WebGL only (Playwright Chromium). Real-GPU frame rate on your own machine has not been measured.

## Save data

Progress is saved in `localStorage` under `sf-underground-save-v1`. Clear site data or the browser's local storage to reset.
