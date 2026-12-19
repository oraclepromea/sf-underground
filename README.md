# SF Underground

A 3D night street-racing game set in San Francisco. It runs fully in the browser. No install, no build step, no server.

## Play it

1. Download or clone this repo. On GitHub, click **Code → Download ZIP**, then unzip it.
2. Double-click `index.html`. It opens in your browser (Chrome, Brave, Edge, Firefox or Safari) and the game starts.

That is all. You do not need Node, npm or a terminal.

Notes:
- The game loads `vendor/three-bundle.js` and `game.js` with normal `<script>` tags. It also works from `file://`, because there are no ES module imports and no `fetch()` calls at runtime.
- Music starts on your first click or tap. Browsers block audio before that.
- Progress is saved in your browser with `localStorage`. If your browser blocks storage for local files, the game still runs, but progress is lost when you close the tab.
- To start a fresh save, clear the site data for this file in your browser settings.

## How to play

1. Type a crew name on the main menu (optional) and press **SET**.
2. **RACE**: pick the Rival Ladder, a Sprint, Checkpoint Rush or Free Roam.
3. **GARAGE**: buy cars, paint, rims, spoilers, body kits, neon underglow, window tint, exhaust, engine, turbo and nitrous. Every mod changes the 3D car and the stats.
4. Win races to earn cash and respect. Respect unlocks the better parts and cars. Beat a rival to unlock the next one.

The music button in the top right (or **M**) switches tracks. **SFX** turns sound effects on and off.

### Controls

| Action | Keyboard |
| --- | --- |
| Throttle | W / Up arrow |
| Brake / reverse | S / Down arrow |
| Steer | A, D / Left, Right arrows |
| Handbrake drift | Space |
| Nitrous | Shift (or N) |
| Reset car on road | R |
| Switch music track | M |
| Pause | Esc or P |

On a phone or tablet, touch buttons appear: steer left and right, DRIFT, BRAKE, N2O, GAS.

### Tips

- Nitrous fills over time and when you drift. Use it on straights.
- Handbrake (Space) plus steering starts a drift. Hold throttle to keep the slide.
- Hills are real: steep climbs slow you down, and you roll faster downhill.
- The cyan gate is your next checkpoint. The gold gate is the start or finish line.

## What is in the game

**World**: a procedurally built San Francisco at night. Hills, fog, wet asphalt, the Golden Gate Bridge and the Bay Bridge, the Transamerica Pyramid, Coit Tower, the Painted Ladies, the Chinatown Dragon Gate, the Ferry Building, a moving cable car, traffic, street lamps, neon signs and billboards. The city map is about 1.2 km by 1.2 km.

**Cars** (6 base cars, each with its own 3D body shape):

| Car | Top speed | Accel | Handling | Price |
| --- | --- | --- | --- | --- |
| Kite Hatch | 170 km/h | 6.6 m/s² | 7.4 | Free |
| Kaze GT | 200 km/h | 7.5 m/s² | 8.1 | $14,500 |
| Bayline | 218 km/h | 8.1 m/s² | 8.3 | $26,000 |
| Aurelia RS | 238 km/h | 9.0 m/s² | 9.3 | $39,000 |
| Vortex V8 | 256 km/h | 9.7 m/s² | 8.5 | $56,000 |
| Phantom X | 294 km/h | 11.3 m/s² | 10.3 | $98,000 |

**Mods** (12 paint colours, gloss / metallic / matte / chrome finishes, 4 rims, 4 spoilers, 3 body kits, 6 neon underglow colours, 4 window tints, 4 exhausts, 3 engine stages, 3 turbos, 3 nitrous stages). They change the mesh and the handling model, not only the numbers. Higher tiers unlock with respect.

**Modes**:
- **Rival Ladder**: 5 rivals (Dante Cruz, Mika Sol, Jax Reyes, Nadia Volkov, Kingpin), each with a crew, a car, a route and a difficulty. Beat one to unlock the next. You get cash, respect and a spot on the ladder.
- **Sprints**: 4 street races, each with a faster first rival to beat for the best time.
- **Checkpoint Rush**: beat the clock through checkpoints. Each checkpoint adds time. Earn a bonus for each one.
- **Free Roam**: endless cruise through the city with traffic.

**Save**: progress (crew name, cash, respect, cars, mods, beaten rivals, best times) is saved in `localStorage` under `sf-underground-save-v1`.

**Audio**: all sound is made in code with the Web Audio API, with no audio files.
- 5 music tracks: *Fogline* (menu synthwave), *Chase* (synthwave), *Rush* (drum and bass), *Hype* (808 rap beat), *Finale* (trance). Tracks play in a loop with a 16th-step sequencer.
- FX: engine, tire screech, nitrous wind and blow-off, crash, checkpoint chime, countdown beeps, cash, win / lose jingle, UI clicks.

**Graphics**: Three.js r170 bundled locally in `vendor/three-bundle.js` (core + EffectComposer, RenderPass, UnrealBloomPass, OutputPass; no CDN at runtime). Custom sky shader, fog, bloom, wet-road puddle shading, instanced buildings, lamps and trees. Add `?hq` to the URL to turn off the automatic quality drop.

## Performance

The game lowers pixel ratio, then turns off bloom, when the frame rate stays under about 36 fps for a moment. On a normal GPU it runs at full quality, usually 60 fps. If your device is slow, the game lowers quality by itself. Use `?hq` to keep full quality.

## Screenshots

The `screenshots/` folder holds captures of the game running from `file://` (JPEG; 1366×768 desktop, 390×844 phone):

`menu.jpg`, `events.jpg`, `garage.jpg`, `race.jpg`, `checkpoint.jpg`, `results.jpg`, `freeroam.jpg`, `mobile-menu.jpg`, `mobile-garage.jpg`, `mobile-race.jpg`.

## Project layout

```
index.html            page shell and overlays; loads the two classic scripts below
game.js               built game code (classic script, committed)
vendor/three-bundle.js  built Three.js bundle (classic script, committed, sets window.SFU_THREE)
css/style.css         neon / chrome UI theme, responsive and touch layout
src/main.js           game loop, physics, races, rivals, camera, HUD, input, save, quality
src/events.js         events screen (rival ladder, sprints, checkpoint rush, free roam)
src/garage.js         tuner garage UI (car carousel, paint, finishes, mods, neon, buying)
src/world.js          terrain, city map, buildings, landmarks, lamps, trees, collisions, minimap
src/car.js            procedural 3D cars (bodies, mods, wheels, lights) and traffic cars
src/showroom.js       turntable showroom for the garage
src/audio.js          Web Audio music engine, tracks, instruments and SFX
src/data.js           cars, paints, mods, stat maths, routes, rivals, ranks
src/three.js          re-exports the global Three.js bundle for the source modules
src/vendor-entry.js   entry point used to build the Three.js bundle
scripts/build.mjs     builds vendor/three-bundle.js and game.js (developers only)
scripts/make-shots.mjs  captures the screenshots from the built game (developers only)
screenshots/          game captures
server.js             optional tiny static server for local development
```

## For developers (optional)

You do not need any of this to play. The bundles are committed, so the repo works as is.

To change the source and rebuild:

```bash
npm install
npm run build
```

`npm run build` rebuilds `vendor/three-bundle.js` and `game.js`. A GitHub Actions workflow (`.github/workflows/build.yml`) also rebuilds and commits both bundles and the screenshots on every push to `main`. `npm start` serves the folder at http://localhost:3000 if you prefer a local server.

## Debug hooks

`window.__sfu` is exposed for testing and debugging: `save`, `player`, `audio`, `quality`, `race`, `screen`, `startById(kind, id)`, `skipCountdown()`, `warpToNextCp()`, `sim(seconds, input)`, `grant(n)`.

## Notes

- No copyrighted music, images, models or audio files are used. All art and sound is generated in code.
- Built and tested in Chromium with software WebGL, opened from `file://` and from a local server. A real GPU was not available in the test environment, so the 60 fps target was not measured on real hardware.
