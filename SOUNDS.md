# SF Underground — sound (phase 6)

Everything about the car, tyre, city, garage and radio sound, and how to add the recorded audio files.

## How the audio works

* **Audio starts only after a user gesture** (first click or key press). Nothing is created before that.
* **Recorded audio pack (optional, `public/`)** — real CC0 / CC-BY recordings are used when the files are
  on disk: `public/sounds/engine/*.ogg`, `public/sounds/fx/*.ogg`, `public/music/*.ogg`. The exact file
  names are in `public/sounds/manifest.json` and in `src/soundbank.js`.
* **Synth fallback (always there)** — when a recorded file is missing, that sound uses the original
  synth voice written for the game. The game never requests a file that is not there, so it runs from
  `file://` with **zero console errors** before the pack arrives.
* **How the pack is detected** — `scripts/build.mjs` checks for the four key pack files at build time and
  bakes `__SFU_AUDIO_PACK__` into `game.js`. When the pack files are added to `main` (or you run
  `npm run build` on your Mac with the files in place), the next build turns the recorded voices on
  automatically. To scan without a rebuild, open `index.html?audio=1`, or press **SOUND → SCAN AUDIO PACK**.
  Use `index.html?synth` to force the synth voices.

## Engine voices (per car) — Q10 unique engine models

Each car has its own engine model in `src/enginesynth.js`: cylinder count and firing order set the
harmonic series (a Web Audio `PeriodicWave`), and every car has its own idle / mid / high waves, cam
change, exhaust band, rasp, turbo, overrun and limiter. It is not one synth retuned.

| Car | Engine model (firing order) | Recording used (`public/sounds/engine/`) |
| --- | --- | --- |
| Honda Civic Type R (`kite`) | high-revving turbo inline-4 (1-3-4-2), VTEC-style cam change at 5800 rpm, short lift-off pops | `inline4_civic_type_r.ogg` (pitch 0.70–1.95) |
| Toyota GR Supra (`kaze`) | smooth twin-scroll turbo inline-6 (1-5-3-6-2-4), strong turbo whistle, low burble | `v6_nissan_gt_r_r35.ogg` (0.66–1.85) |
| Ford Mustang GT (`bayline`) | deep cross-plane V8 (1-5-4-2-6-3-7-8), 2.5-order lope, loud idle chop | `v8_mustang_boss_302.ogg` (0.60–1.62) |
| BMW M3 Competition (`aurelia`) | raspy twin-turbo inline-6 (1-5-3-6-2-4), rasp noise, hard-edged top end | `v6_alfa_romeo_giulia.ogg` (0.68–1.85) |
| Aston Martin DBS (`vortex`) | creamy naturally aspirated V12 (1-7-5-11-3-9-6-12-2-8-4-10), pure low harmonics, no turbo | `v8_dodge_charger_1970.ogg`, pitched up (0.70–1.88) |
| Lamborghini Aventador SVJ (`phantom`) | screaming NA V12 (1-12-5-8-3-10-6-7-2-11-4-9), high redline, heavy overrun crackle, 22 Hz limiter | `v8_chevelle_ss_454.ogg`, pitched up (0.85–2.25) |
| Ferrari F8 Tributo (`ferrari`) | flat-plane V8 snarl (1-8-3-6-4-5-2-7), twin-turbo whoosh | `v8_mustang_boss_302.ogg`, pitched up (0.80–2.20) |
| Rivian R1T (`rivian`) | quad-motor EV: motor whine + inverter hum + gear mesh rise with speed; tyre and wind are the main sound; no shifts, no limiter | `ev_motor_whine_loop.ogg` (0.42–1.95) |
| Tesla Model S Plaid (`tesla`) | tri-motor EV: higher, thinner whine, more wind | `ev_motor_whine_loop.ogg` (0.60–2.90) |

There is no rotary car in `data.js`; a rotary falls back to the Ferrari profile and `v6_gtr` sample.

**Layers on every car** (`src/enginevoice.js`): engine core (idle / mid / high waves crossfaded by rpm
and load, uneven-firing pulse, cam layer), exhaust band + low rumble, rasp, induction / turbo spool +
whistle, blow-off valve on lift-off and shift, gear-shift clunk + torque cut and rev drop, overrun
crackle + exhaust pops (more with the exhaust upgrade), rev limiter, wind + road noise (rise with
speed), tyre squeal. Nitrous: hiss on press, strong whoosh while boosting, richer/louder exhaust and a
flame pop on release. EVs have one gear: no shifts, no limiter, no pops, no clunk.

When the recorded pack is on disk the sample replaces the engine core; the other layers (exhaust, turbo,
crackle, wind, road) stay, so each car still sounds like itself. The offline gate test renders every
car through an `OfflineAudioContext` and checks that each one is audible and that every pair of cars
has a different spectrum.

### Garage rev test (side-by-side listen)

Open **GARAGE**. The **REV TEST** bar at the bottom shows a car name and its engine type. Use ‹ › to
pick any car (owned or not; it does not change your car or the save). Hold **REV** to blip the throttle,
or press **AUTO REV**: it pulls each car from idle to the limiter, lifts off (crackle and blow-off) and
moves to the next car. **STOP** ends it. Leaving the garage stops the test and puts your own car voice
back.

## Radio and music

* Built-in recorded tracks come from `public/music/` when the pack exists:
  Hyper Ultra-Racing (drum & bass), Midnight Drive (synthwave), Industria & New Factory (dark electro,
  CC BY 3.0), Funky Hip Hop Lofi Jam (hip hop), Lost in the Snow Wave (synthwave). Credits:
  `public/music/CREDITS.md`.
* The five original synth tracks (`src/synthmusic.js`) are always in the playlist as the fallback.
* Routes pick a mood (fogline / chase / rush / hype / finale). In **AUTO** the mood picks the matching
  recorded track (or its synth version). Pressing next / previous or picking a track holds that pick
  across screens until you press **RADIO: AUTO**.
* Track name shows on the audio bar (menus), in the sound panel and in the in-race radio pill. Previous
  and next buttons are on the audio bar and on the race pill. `M` still toggles music on/off.
* Tracks fade out and the next one fades in; tracks change cleanly at the end.

### Your own music (`music/` folder)

`music/` at the repo root is in `.gitignore`, so your own MP3s are never pushed. A page opened from
`file://` cannot list a folder by itself, so the sound panel loads your files once per session:

1. Open **SOUND → ADD FOLDER** and pick the `music/` folder (or **ADD FILES** for single tracks), or
   drag and drop the files onto the panel.
2. The tracks join the radio playlist (LOCAL badge) and start playing. Next / previous work as usual.
   MP3, OGG, WAV, M4A, AAC, FLAC and Opus are accepted.

## Sliders and mute

**SOUND** opens the panel: MASTER, MUSIC, ENGINE, EFFECTS sliders (0–100 %) and MUTE. Values are saved
to `localStorage` under `sfu-sound-v1` on every change and restored on reload. The existing `SFX ON`
and `MUSIC` chips still work. Engine sounds use the ENGINE slider; tyres, nitrous, crash, gear shift,
ambience and UI sounds use EFFECTS; the compressor keeps the engine clear under the music.

## Code map (phase 6)

| File | Role |
| --- | --- |
| `src/soundbank.js` | asset catalog, pack detection, `<audio>` probes |
| `src/enginesynth.js` | Q10 per-car engine profiles: firing order, harmonic waves, cam, exhaust, turbo, limiter, overrun |
| `src/enginevoice.js` | voice graph: layered engine core, exhaust, turbo, pops, clunk, limiter, wind, road, EV, sample layer |
| `src/revtest.js` | garage rev test bar (pick car, hold REV, AUTO REV through all cars) |
| `src/synthmusic.js` | original synth tracks and instruments (moved from `src/audio.js`) |
| `src/radio.js` | playlist, recorded / synth / local tracks, next / previous, fades, moods |
| `src/audio.js` | `AudioEngine` facade: graph, buses, volumes, ambience, one-shots, UI sounds |
| `src/soundui.js` | sound panel, radio UI, local music picker |
| `css/sound.css` | styles for the panel, radio pill and extra audio bar chips |
| `tests/phase6-sound.mjs` | headless check: graph, radio, sliders, voices, Q10 profiles + offline render, rev test, local music, zero errors |

Hooks in files owned by other phases: `index.html` (sound markup, link to `css/sound.css` and the rev test bar),
`src/main.js` (`initSoundUI`, `initRevTest`, `updateCar` call, track label, ambience on screen change),
`scripts/build.mjs` (pack flag). Each is marked `// PHASE6`.

## What still needs a human ear

Headless Chromium can build the graph and run every code path, but it cannot judge sound. Listen for:
engine sample loop seams (the 6 s recordings are not seamless), pitch range at idle and redline per car,
volume balance between engine, music and effects, blow-off / pop timing and loudness, tyre screech
level, nitro whoosh, radio fades and local MP3 playback.
