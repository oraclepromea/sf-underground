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

## Engine voices (per car)

| Car | Powertrain | Recording used (`public/sounds/engine/`) | Synth fallback |
| --- | --- | --- | --- |
| Honda Civic Type R (`kite`) | inline-4 turbo | `inline4_civic_type_r.ogg` (pitch 0.70–1.95) | 4-cyl, base 82 Hz |
| Toyota GR Supra (`kaze`) | inline-6 turbo | `v6_nissan_gt_r_r35.ogg` (0.66–1.85) | 6-cyl, base 64 Hz |
| BMW M3 Competition (`aurelia`) | inline-6 twin-turbo | `v6_alfa_romeo_giulia.ogg` (0.68–1.85) | 6-cyl, base 64 Hz |
| Ford Mustang GT (`bayline`) | 5.0 V8 | `v8_mustang_boss_302.ogg` (0.60–1.62) | V8, base 48 Hz |
| Aston Martin DBS (`vortex`) | 5.2 V12 | `v8_dodge_charger_1970.ogg`, pitched up (0.70–1.88) | V12, base 44 Hz |
| Lamborghini Aventador SVJ (`phantom`) | 6.5 V12 | `v8_chevelle_ss_454.ogg`, pitched up (0.85–2.25) | V12, base 44 Hz |
| Ferrari F8 Tributo (`ferrari`) | 3.9 twin-turbo V8 | `v8_mustang_boss_302.ogg`, pitched up (0.80–2.20) | turbo V8, base 52 Hz |
| Rivian R1T (`rivian`) | quad-motor EV | `ev_motor_whine_loop.ogg` (0.42–1.95) | 3-oscillator EV whine |
| Tesla Model S Plaid (`tesla`) | tri-motor EV | `ev_motor_whine_loop.ogg` (0.60–2.90) | 3-oscillator EV whine |

There is no rotary car in `data.js`; `rotary` is mapped in `VOICE_CFG` (`src/enginevoice.js`) for when one arrives.

Per-frame behaviour: rpm + throttle set pitch and loudness; the recorded layer is mixed with a light
synth body layer. Each upshift under throttle cuts the engine for 85 ms and plays `gear_shift.ogg`
(synth click if missing). The redline (rpm ≥ 0.975) chops the engine at 15 Hz and adds crackle. Turbo
cars build spool under load, blow off with a pressure hiss on lift-off and on shifts. Lift-off at
mid/high rpm fires exhaust pops (more with the exhaust upgrade; sustained crackle with a sport/titanium
exhaust). Nitrous plays `nitro_boost.ogg` on press, loops `nitro_boost_loop.ogg` (plus a wind rush and
engine pitch rise) while held and pops on release. EVs have one gear: no shifts, no limiter, no pops.
Tyre screech follows wheel slip and handbrake; `tyre_screech_loop.ogg` when present. Crashes use
`crash_impact.ogg` plus a synth thud and scrape.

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
| `src/enginevoice.js` | per-car voice: sample layer, synth fallback, shifts, limiter, turbo, pops, screech, nitro loop |
| `src/synthmusic.js` | original synth tracks and instruments (moved from `src/audio.js`) |
| `src/radio.js` | playlist, recorded / synth / local tracks, next / previous, fades, moods |
| `src/audio.js` | `AudioEngine` facade: graph, buses, volumes, ambience, one-shots, UI sounds |
| `src/soundui.js` | sound panel, radio UI, local music picker |
| `css/sound.css` | styles for the panel, radio pill and extra audio bar chips |
| `tests/phase6-sound.mjs` | headless check: graph, radio, sliders, voices, local music, errors |

Hooks in files owned by other phases: `index.html` (sound markup, link to `css/sound.css`),
`src/main.js` (`initSoundUI`, `updateCar` call, track label, ambience on screen change),
`scripts/build.mjs` (pack flag). Each is marked `// PHASE6`.

## What still needs a human ear

Headless Chromium can build the graph and run every code path, but it cannot judge sound. Listen for:
engine sample loop seams (the 6 s recordings are not seamless), pitch range at idle and redline per car,
volume balance between engine, music and effects, blow-off / pop timing and loudness, tyre screech
level, nitro whoosh, radio fades and local MP3 playback.
