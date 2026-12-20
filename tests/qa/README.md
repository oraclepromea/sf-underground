# SF Underground QA gate

`tests/qa/run-all.mjs` opens `index.html` straight from `file://` in headless Chromium (software WebGL) and runs the owner's acceptance checks A-F. It prints one PASS/FAIL/SKIP summary, writes `tests/qa/REPORT.md` + `report.json`, and saves screenshots in `screenshots/qa/`. Exit code is 1 only when a check fails; SKIP does not fail the gate.

Before launch, the gate builds a temporary copy of `src/` with read-only test hooks (HUD snapshot, fitted part counts, world inventory, camera fields) in `tests/qa/lib/instrument.mjs`. The temporary copy and its `game.js` live in the OS temp folder and are removed at the end. Repository game source and the committed `game.js` are not edited.

```sh
npm ci
npm i --no-save playwright
npx playwright install chromium
node tests/qa/run-all.mjs            # all checks; exit code 1 on any FAIL
node tests/qa/run-all.mjs --only=A,D # single letters for faster reruns
```

The game still needs no install, server or Vite. Playwright is a test-only dependency. CI runs the gate on every push through `.github/workflows/qa.yml`.

## How it drives the game

- **Frame pump:** `requestAnimationFrame` is queued and stepped at 60 Hz by the gate. This keeps software-GL rendering deterministic and stops painted frames from starving the test channel. The real `frame()` loop, physics, HUD and renderer still run.
- **Bot:** drives with `S.sim` (16 ms steps) steering toward a look-ahead point. Free roam follows the closed SoMa route for 120 s. Each of the 20 races (14 sprints, 5 rivals, Checkpoint Rush) gets up to 360 s. Each bridge deck segment is crossed in both directions.
- **Read-only hooks:** `src/sfworld.js` keeps a `world.qa` inventory (ways, bridge segments, collider copy, building metadata, prop lists); `src/car.js` records fitted part counts in `vis.qa`; `src/main.js` mirrors HUD/dial/camera state in `__sfu.qa`; `src/renderfx.js` records total draw calls. No gameplay logic reads or changes behaviour through these hooks.

## Check definitions (what fails)

| Check | Rule |
| --- | --- |
| A.1-A.3 Boot | `file://` load at 1280x720, 1920x1080, 390x844; screen `menu`, loading hidden, zero real console/page errors. A broken boot state always fails. When the owner's GLB model files or their `public/models/cars/data/<key>.js` scripts are absent from the checkout (repo-only run), the status is SKIP with a note, and the expected missing-model 404s are listed but do not count as errors. Any other console/page error fails. |
| A.4-A.5 | Menu visible and loading screen closed at all 3 sizes; garage opens from the menu. |
| A.6 | GLB car check. SKIP with a note when the owner's GLB files or data scripts are absent from the checkout (repo-only run). When they are present, every car in `CARS` must swap in its real GLB (`__sfuModelBuilds` records `<carId>:<modelKey>` and `vis.glb` is true); a model that fails to load or falls back to the procedural body = FAIL. |
| A.7 | Each car id maps to its expected model key in `public/models/cars/manifest.json` (catches a name/model swap). |
| B.1 | No non-finite car, camera, velocity or FOV value during the 120 s bot drive. |
| B.2 / B.4 | Every 16 ms step: each wheel bottom is within 0.05 m of the ground surface directly under that wheel (`world.surfaceHeight`: road ribbon, sidewalk or base terrain, whichever is on top); wheel hub stays within 0.4 m of its rest offset under the body; water entry (`terrainHeight <= -0.6`) only if the step reset the car to the last good point; no collider overlap at the car centre (radius 0.3 m); camera stays behind the car and at/above terrain. Free roam runs 120 s; all 20 races are checked the same way. |
| B.3 | Bot finishes all 20 races and reaches the results screen. |
| B.5-B.8 | Buy a car, fit every upgrade category + finish + paint + neon through the garage UI, switch cars, fit GT Wing then Ducktail, inspect fitted part counts, leave to the menu, reload and confirm save, mods and stats are unchanged. |
| B.9 | On every pumped frame at 320x180, HUD speed value/text, gear DOM text, dial gear, dial charge, nitro bar width, boost state and needle position match live player state. The speed readout visibility is reported with B.11. |
| B.10 | Holding throttle+nitrous drains charge to the 6% boost cutoff (`charge > 0.06` in `updateNitro`); at or below the cutoff the car is never boosting and the HUD bar shows the remaining charge; releasing nitrous refills to at least 0.8. Not reaching 0 is by design, not a failure. |
| B.11 | Camera view works (behind car, not under terrain) and camera pan exists. Pan is a real control, not a camera look-at value. |
| C.1 | Road graph: ways within 6 m of another way are connected. Dead end = a way endpoint with no other way within 7.5 m. Isolated way = outside the largest connected component. Both must be 0. |
| C.2 | Overlapping road strips: two different ways, parallel within 12 degrees, lateral gap under 2.5 m, longitudinal overlap over 8 m, height difference at most 0.5 m. Must be 0 pairs. |
| C.3 | Bridge deck segments are every motorway/trunk segment whose points are over water (`bridgeSegs`). Each must be inside the asphalt corridor at 20/50/80%, overlap a collider (building, tower, landmark or circle), and touch another road segment at both ends. |
| C.4 | Building base may be buried on a slope but must not float: base at most 0.3 m above ground at its centre; base at least 0.3 m above the water plane (-1.6 m); ground at the centre above the waterline. |
| C.5 | Each building owns 24 wall vertices in its district bucket: four wall quads, each spanning base to top. Each owns 6 roof vertices at top height with real area. Merged buffer sizes must equal building counts. |
| C.6 | Instanced street props (hydrants, bins, people, lamp poles): actual instance matrix base is within 0.3 m of ground and above waterline+0.3 m. |
| C.7 | No building, prop or sampled road point sits at/below the waterline outside a lifted bridge deck. |
| C.8 | Per district, largest share of one design key (`bucket + bw x bd x h`, rounded to 1 m) must be at most 8%. |
| C.9 | Every checkpoint and finish of all 20 races is on a road; every race route is continuous on the road corridor from the spawn point. |
| C.10 | Bot drives across each bridge deck segment and back; must reach the far side each way with no unreset water entry or wall overlap. A car that stalls over water at low speed (ground under it below −0.6 m, speed under 6 m/s for 2 s) fails: the deck has no collider, so the car is treated as in water. Time limit is 30 s, or length ÷ 6 m/s + 15 s for long decks. |
| D.1-D.5 | Menu, garage, free roam, race and pause at 3 viewports: visible boxes among the listed selectors may not overlap by more than 2 px in both axes; no box off screen (scroll containers exempt); HUD modes need a visible speed readout/dial; when the tacho canvas is visible, Canvas `measureText` bounds are checked against the rim, tick ring and N2O arc, and the speed number vs KM/H must not overlap. |
| D.6 | Story mode layout scan at 3 viewports: opens the STORY overlay from the menu and checks visible boxes for overlaps and off-screen placement. |
| E.1-E.4 | Fixed JPEGs at 1280x720 Low quality: 9 districts x day/night at street level, race, jump/crest, bridge, garage with 3 cars. Owner bad frames go in `screenshots/qa-regress/` (none were available). |
| F.1 | Software-GL frame cost: wall time of 12 pumped frames in free roam and race at 1280x720 Low quality, plus total draw calls/triangles per frame from `__sfu.fx.perf`. Compares with `perf-history.json` and fails at >2x previous race median or zero draw calls. Not a real-GPU frame rate. |

## What the gate cannot check automatically

- Visual quality, art direction, lighting and "does it look right" in screenshots. A human reviews `screenshots/qa/`.
- Owner's bad frames as image regression: none are in the repo or chat. Put them in `screenshots/qa-regress/` for manual comparison.
- Real-GPU frame rate and real Brave on macOS. The gate uses software GL (SwiftShader) in headless Chromium.
- Audio output, music, touch feel, keyboard feel and game balance.
- GLB car models in a repo-only checkout: the real car GLBs and their `public/models/cars/data/<key>.js` scripts live in the owner's Mac folder. Without them A.1-A.3 and A.6 report SKIP; run the gate in the owner's full checkout to check GLB loading and fallback.
- GLB exhaust tips: when a real GLB is loaded, exhausts are baked into the model and cannot be counted separately. Procedural fallback checks count the tip meshes.
- Landmark meshes as individual "props": C.6 inspects instanced street props and C.4/C.5 inspect generated buildings. Landmark geometry is not individually audited for base height or wall completeness.
- Story scene/dialogue layout: D.6 scans the STORY chapters/cast overlay; individual in-race dialogue cards are not layout-scanned.
- Jumping as real airborne physics: the car has no vertical velocity, so the "jump" frame is a visual crest shot.

## Local Chromium libraries without root

If Chromium cannot start because system libraries or fonts are missing (for example on a minimal container), extract the needed Ubuntu packages into `.qa-libs/` (ignored by git) with `dpkg-deb -x`, plus a fontconfig file at `.qa-libs/fonts.conf`. The harness detects `.qa-libs/root/usr/lib/x86_64-linux-gnu` and sets `LD_LIBRARY_PATH` and `FONTCONFIG_FILE` for Chromium. On normal desktops and GitHub runners this is not needed.
