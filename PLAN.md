# SF Underground — phase plan

One phase at a time. Do not start the next phase until the current one is finished and pushed to `main`.
The game must keep running by opening `index.html` from `file://` (Brave/Chrome/Firefox) with no install, no
server, no Vite.

## Phase 1 — Fix game-breaking bugs (no new features) — DONE

Status: finished, tested, pushed to `main`. No HUD, car, graphics or story redesign in this phase.

- [x] **Car falls below the road.** Confirm the ground collision is right in every district; raycast each wheel
      against road and terrain, or use a proper vehicle controller. Add a safety net: if the car drops below the
      ground, reset it to the last good position. Test on flat roads AND steep hills (Lombard, Russian Hill,
      Twin Peaks).
      - Ground contact: `syncCar` samples `terrainHeight` under all four wheels (front/back ±1.3 m, left/right
        ±0.8 m), sets car y = ground + 0.02 m and pitches/rolls the car to the slope. No rigid-body step can
        miss a collision, so the car cannot sink or tunnel.
      - Rendered terrain mesh now uses `terrainMeshY`: sinks to −2.5 m under the Golden Gate / Bay Bridge /
        over-water bridge decks and 2.2 m under road-mask vertices, so the coarse terrain triangles no longer
        poke through the road (checked with `tests/validate-terrain.mjs`: every route stays clear).
      - Safety net in `stepPlayer`: `player.lastGood` is saved each step; if x/z/ground become NaN, leave the
        map, or drop below the water line (ground ≤ −0.6 m), the car is put back at `lastGood` with speed 0.
        Tested by teleporting into the bay and by setting x/z to NaN: both reset to the last good road spot.
      - Hill tests (`tests/phase1-hills.mjs`): Lombard St driven start → finish (steep sections up to 17 m climb,
        ground error ≤ 0.07 m, 0 stuck frames); Twin Peaks climbed to 60 m without leaving the ground (the simple
        test steering could not finish the hairpins, so the full Twin Peaks route is covered by the per-checkpoint
        race test below: all 31 checkpoints reached in order). Russian Hill / North Beach route heights 1.8–28.3 m.
- [x] **City has no buildings, just flat roads.** Root cause: the old building corner test used
      `onStreet(..., 1.2)`, which rejected every candidate (the front wall sits 0.4 m behind the sidewalk, i.e.
      inside corridor + 1.2 m), and the old occupancy hash allowed only one building per 16 m cell. Now buildings
      are generated as continuous street walls on both sides of every road class 2–5 (footprint corner test
      against the corridor with margin −0.6 m, SAT overlap test with a 0.8 m alley, oriented colliders, base at
      the lowest corner so hillside buildings do not float). Result: 87,490 buildings; every district has them
      (Sunset 5,530 within 1.4 km, Twin Peaks 2,519, Bayview 1,792, Mission Bay 1,619, Pacific Heights 1,239,
      Richmond 658, Presidio 195; 0 building footprint corners inside a road corridor; 0 on-road collider hits).
      Buildings are merged static meshes (a few draw calls), colliders in a 28 m hash.
      Not covered: Yerba Buena / Treasure Island has no OSM street ways and no generated buildings (only the
      landmark Bay Bridge towers and road deck). Bridges are water crossings with no buildings by design.
- [x] **Routes pass through buildings.** Healed clipped OSM way gaps at junctions (`healWays`, 656 connectors),
      re-projected all 14 race routes onto road centrelines (`scripts/fix-routes.mjs` → `src/routefix.js`).
      `tests/validate-routes.mjs` samples every route every 0.5 m against the asphalt edge:
      all 14 PASS (worst point still 0.69–6.22 m inside the road edge):
      embarcadero 3696 m, market 5047, chinatown 832, lombard 998, mission 3233, soma 3186, haight 4006,
      twinpeaks 10513, greathighway 4679, marina 3357, baybridge 7309, goldengate 5444, northbeach 3964,
      sunset 8362.
- [x] **Blocked checkpoints.** Gates are visual meshes only (no collider), widened from 22 m to 28 m (wider than
      the widest 26 m road). Trigger radius raised from 12/14.5 m to 15/16 m so a car in the outside lane still
      counts. Building colliders are now oriented boxes (an AABB around a rotated building bulged into the road
      at corners and could block gates on curvy streets like Twin Peaks). `tests/phase1-checkpoints.mjs`:
      for all 14 sprints, 5 rivals and the checkpoint event (20 races, every checkpoint): each checkpoint is on
      the road, has no collider at its centre or across the gate lane (±2.5/±5 m), and the car driven through
      every checkpoint in order reaches the results screen. 20/20 PASS, 0 console errors.
- [x] **Buy and upgrade a car.** Full loop tested in `tests/phase1-garage-cycles.mjs`: earn cash, open garage,
      buy TOYOTA GR SUPRA ($14,500, cash drops), switch to another owned car and back ("DRIVE THIS"), buy every
      upgrade stage, finish, neon colour and all paints (cash spent $28,770), leave garage, reload the page and
      open garage again: same car in the slot, all 9 upgrade categories maxed, finish 3, neon on, paint kept,
      stats 309 km/h / 17.1 m/s² / nitrous ×1.65·4.3 s, in free roam the same stats apply, localStorage matches.
      PASS, 0 console errors.
- [x] **Race start, quit and restart.** `tests/phase1-garage-cycles.mjs`: 10 cycles of start → run → pause →
      restart → run → pause → quit on Market Street. Every cycle: HUD shown, car visible, not paused, countdown
      active; after restart the car is back on the grid (≤ 5 m from start), countdown state, car visible and
      accelerates again; quit returns to the menu with `race` cleared. Scene child count 35 before and 35 after
      all 10 cycles (no leaked meshes). PASS, 0 console errors.

### Phase 1 acceptance

- All 14 races run: 14/14 sprints, 5/5 rival races and the checkpoint event complete every checkpoint in order
  and show results. Zero console/page errors in every test and screenshot run.
- Screenshots taken from `file://` at 1280×720 and reviewed:
  `screenshots/phase1-menu.jpg`, `screenshots/phase1-race.jpg`, `screenshots/phase1-car.jpg`,
  `screenshots/phase1-city.jpg`.
  - Menu: Dragon Gate and dense lit buildings on both sides of Grant Avenue.
  - In-race (Embarcadero): continuous buildings along both sides of the boulevard, gate ahead, car on the road.
  - Car close-up: garage showroom (car geometry itself is unchanged from before Phase 1; it still looks boxy and
    the bloom on the showroom is strong — that is existing car/graphics work, out of scope for Phase 1).
  - Wide city: Twin Peaks summit looking downtown; dense city of lit buildings and towers. The car is not in
    frame in this shot (camera placed behind/above after the test teleport); the city itself is the subject.
- Still open after Phase 1 (not Phase 1 bugs): the garage showroom bloom is very bright; car models are boxy;
  `screenshots/race.jpg` / `boost.jpg` are old round-2 files until CI `make-shots.mjs` regenerates the main set;
  60 fps could only be measured on software GL (SwiftShader ~1.3 fps at 640×360) — not a real-GPU measurement.

## Phase 2+ — other phases in progress in parallel chats

## Phase 4 — Rendering pipeline — DONE (branch phase-4-rendering)

- [x] Pixel ratio cap 2, sRGB output, ACES tone mapping, mipmaps + anisotropic filtering (max 8) on every
      world/car texture, no nearest filters.
- [x] 2048 PCFSoft shadows fitted around the player (tighter sun/moon shadow frustums); daylight also lets the
      merged city meshes cast sun shadows.
- [x] Post chain (`src/renderfx.js`): selective HDR bloom (layer 1 only: neon tubes/signs, lamp heads,
      beacons, tail/head lights, guide arrows; additive soft pools/sprites excluded), GTAO ambient occlusion,
      SMAA, final composite with ACES tone map, contrast/saturation grade, vignette, subtle chromatic
      aberration, dithering and radial speed blur (speed + nitrous).
- [x] Day look: deeper blue sky/haze, warmer stronger sun (5.0), lower fill and environment, darker asphalt and
      terrain, exposure 0.80, contrast 1.15 / saturation 1.18, city-building sun shadows. Night keeps the neon look.
- [x] Quality Low / Medium / High in menu and pause (saved in `sfu-render-quality-v1`); auto pick Medium on weak
      GPUs (software GL, integrated, unknown), High on discrete/mobile-pro GPUs, Low on phones. Each level changes
      real cost: DPR cap 1.0/1.5/2.0, shadows 1024 half-rate / 2048 / 2048, bloom off / half-res / full-res,
      AO off / half-res / full-res, SMAA off / on / on, blur 0 / 6 / 10 taps. Low-fps fallback drops AO, then
      internal resolution, then bloom without changing the saved setting.
- [x] Auto-detect: Medium on weak GPUs (checked on SwiftShader: boots Medium, locked with `?lock` for shots).
- [x] Screenshots checked: `screenshots/phase4-{menu-night,menu-day,menu-low,race-night,race-speed,race-day,garage}.jpg`.
- Note: 60 fps could not be measured here; test VM uses SwiftShader software GL (2 cores). Draw cost was
      verified structurally (pipeline state per level) and relative submit time, not real GPU fps.

To be defined by the next instruction. Do not start it in this phase.
## Phase 5 — World, hills and air (branch `phase-5-world`)

Work in progress on branch `phase-5-world` (not merged to `main`).

- [x] **Real hills.** `src/sfdem.js` + `src/sfdem-data.js`: real San Francisco elevation from AWS Terrain Tiles
      (SRTM / USGS 3DEP, zoom 13, 80 m grid, 1.25 m vertical steps), generated by `scripts/build-dem.mjs`.
      `terrainHeight` = DEM + land/water mask + bridge decks + jump ramps. Measured heights: Russian Hill 88.5 m,
      Nob Hill 100.6 m, Telegraph Hill 83.7 m, Telegraph/Potrero 52.9 m, Twin Peaks 257.4 m, Pacific Heights 76.1 m,
      Lombard at Hyde St 81.8 m falling to 38.3 m at Leavenworth St (a 43.6 m drop over 202 m, ~22 % grade).
      Road strips are subdivided to 16 m so the asphalt follows the hills; buildings, lamps and props sit on the
      terrain; the car pitches and rolls from the same `terrainHeight`.
- [x] **Air and jumps.** `src/jumps.js` puts 7 marked ramps (striped wedge, neon chevrons, glowing edge rails and an
      overhead neon sign with the jump name) on real streets: The Embarcadero at the Wharf, The Embarcadero at SoMa
      (Ferry), I-80 MacArthur Maze (Oakland side), Lincoln Way, Sunset Blvd, Great Highway, Treasure Island Way.
      The ramp is added to `terrainHeight`, so it is part of the road for physics, camera, rivals and the road mesh.
      `src/air.js` launches the car when the road falls away faster than the car can follow (crests and ramp lips).
      Airborne: no steering, throttle or grip, a slight nose drop, then landing on the road surface with a
      suspension bounce, a small speed loss and a wobble. Natural crests launch the car on Twin Peaks at race speed.
- [x] **City look.** 8 procedural facade styles with their own albedo + lit-window emissive maps assigned per
      district and per building (`src/facades.js`), instanced rooftop water tanks and AC units (`src/roofs.js`),
      2,600 wet puddle quads with neon reflections at night plus wetter PBR asphalt (`src/wet.js`).
      Treasure Island, Yerba Buena Island, the Oakland shore and the Berkeley shore now have streets, land and
      buildings (`src/sfbridge.js`).
- [x] **Landmarks.** Transamerica Pyramid as a real faceted 4-sided pyramid (212 m + spire, elevator wings, amber
      floor bands), Golden Gate Park (Conservatory of Flowers, de Young tower, Japanese Tea Garden pagoda and
      torii, Stow Lake, lawns and lamps), Treasure Island rotunda, plus the Phase 1 landmarks.
- [x] **Bridges and roads east.** Bay Bridge east span (I-80) from the existing deck to Oakland, an I-80/I-580
      branch to Berkeley, and street grids on both sides. `air.js` cancels the `x = 4800` player clamp on the
      bridge corridor (a `// PHASE5` hook) because `src/playbase.js` is owned by another chat.
- [ ] Not done: moving traffic/pedestrians are unchanged from Phase 1 (static pedestrians and race traffic);
      no lane arrows or traffic-light logic; DEM is 80 m so building pads are levelled from the lowest corner.

