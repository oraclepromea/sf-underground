# SF Underground: Racing Mechanics Research and Gap Plan

Research review of `main` at commit `28f7898` (20 December 2026). This includes PR #1 (the P0 driving, HUD and parts fixes), which changed steering, ground height, nitro recharge, the live HUD and several car names. This is a documentation-only change. No game code was changed.

The target feel has three parts: the street-racing pull of Need for Speed Underground 2, the wet-neon night look of Need for Speed Heat, and the dense, alive world of Forza Horizon 5, all in San Francisco. This document does not claim to know the internal tuning of those games. It compares SF Underground with what the cited racing games, talks and physics references do, then gives starting values for this codebase.

## Read this first: where the mechanics live

Some files named in the brief do not exist in this repository. Use this map:

| Area | Real location | Note |
| --- | --- | --- |
| Player physics, grip, nitro, headlights, car pose | `src/playbase.js` (`stepPlayer`, `updateNitro`, `syncCar`, `attachHeadlights`) | No `src/vehicle*.js` exists. |
| Rival AI, traffic, race flow, race camera, car contact | `src/play.js` (`updateRival`, `updateRaceCamera`, `collideCars`, `updateRace`, `finishRace`) | No `src/ai*.js` or `src/camera*.js` exists. |
| Jumps and airtime | None | No `src/jumps.js`. Physics has no vertical speed or `y`. The visual pose follows `surfaceHeight` at four wheels. |
| Live HUD | `src/main.js` (`drawTacho`, `updateHUD`, `drawMinimap`) | `src/hud.js` is not imported by `src/main.js` and is not loaded by `index.html`. It looks for `#hud-speedo` and `#hud-map`, which are not in the page. Treat `src/hud.js` as inactive. The live HUD updates every frame, including paused. |
| Car stats, upgrades, events, payouts | `src/data.js` | Car prices differ; upgrade, paint and finish prices are the same for every car. |
| Style scoring, combos, free upgrade cards | `src/fun.js` | Drift, near-miss, clean-run, upgrade cards. |
| Engine and tyre audio, music | `src/audio.js` | Fully procedural Web Audio. No recorded samples. |
| Night light, sky, bloom, AO, speed blur | `src/renderfx.js`, `src/sfworld.js` | No puddle pass and no planar or streak reflections. |
| World geometry, lamps, props, traffic routes | `src/sfworld.js`, `src/sfdata.js` | 10,409 baked road ways and 1,454 road names. `sfWays()` clips overlaps near higher-class roads and heals junction gaps. |

All "current" numbers below are read from those files or derived from their formulas. "Try" numbers are recommendations for the next build, not facts about other games.

## 1. Top 12 gaps, ranked by effect on feel

| # | Gap | What SF Underground does now | What strong racing games do instead | Smallest change that closes most of the gap |
| --- | --- | --- | --- | --- |
| 1 | **Gearbox and engine feel** | No gearbox. Gear is `1 + floor(0.999 * sf * 6)` for every car, including EVs. There is no shift time, limiter, torque curve or engine braking. Shifts only trigger a turbo blow-off sound. The HUD needle follows overall speed (`rpm = 0.06 + 0.9 * sf`), while engine audio still uses a per-band pseudo-RPM, so they disagree after each shift. Nitrous is a 2.35x acceleration switch; charge refills in 2.5 s. | Each gear has a ratio, revs follow road speed, the engine has a torque curve, shifts take time and cut torque, a limiter bounces at redline, and launch and nitrous have short torque ramps. | Add a real `rpm`, six gear bands, a 0.15 s torque cut on shifts, a 0.06 s limiter cut, off-throttle engine braking and countdown revs. Feed the same `rpm` to audio and HUD. |
| 2 | **Drift feel and drift scoring** | Handbrake cuts lateral damping from `6.8 + 0.55h` to 1.3 (about 10-12% of normal grip). Normal full-lock yaw at 20 m/s is 0.225 rad/s; handbrake switches to the old loose steering formula and targets 2.46 rad/s, about 11 times more, with 4 m/s squared drag. Score uses only `|vL|`, so a fast slide and a slow slide can score the same, and a spin does not forfeit points. | A drift is a controlled rear slide. Lock and steering hold the angle; throttle sets it. Drift cars use 40-50 deg front lock. Scoring rewards angle, speed and distance, and spin or off-track cancels the bank. | Drop rear grip to about 50% instead of 10% on handbrake, replace the handbrake yaw jump with throttle-held rear slip, score by drift angle `atan2(vL, vF)` and distance, and forfeit on spin. Add tyre smoke. |
| 3 | **Speed sensation** | FOV goes from 60 to at most 66 at top speed, plus 14 on nitro. Radial blur starts at 38% of top speed. CSS speed lines appear only on nitro. Camera shake comes only from crashes and a small nitro floor. No wind or road noise layer. | Widen FOV with speed, start blur earlier, add speed lines near top speed, use road and wind sound, and add small shift or boost kicks. Wider optic flow makes the same speed feel higher. | Use `FOV = 62 + 16*sf^1.5 + (boost ? 5 : 0)`, start lines at 78% of top speed, add a shift camera kick and a speed-driven wind/road noise gain. |
| 4 | **Grip model and steering balance** | Steering is now speed-sensitive: full lock gives 5.4 deg at 20 m/s and 2.0 deg at 60 m/s, with a 2.4 yaw cap that holds lateral acceleration near 0.5-0.55 g. But lateral speed is still killed by fixed damping (`grip = 6.8 + 0.55h`, 15% lower above 4.5 m/s sideways), with no tyre slip curve, load transfer, throttle or brake grip coupling, or drivetrain balance. | Tyres make force from slip angle. Force peaks near 7-9 deg and then falls slightly. Load moves under braking, throttle and cornering. Rear grip can be broken by throttle, and drivetrain layout changes corner exit. | Add front and rear slip-angle forces from one saturating curve, a grip limit scaled by load transfer, and rear grip loss under hard throttle. Keep assists on by default. |
| 5 | **AI opponents and fair catch-up** | Rivals follow the route centreline with no lane offset. Speed is player top speed times a fixed factor, so upgrading the player also speeds up rivals. Catch-up is +6% when more than 50 m behind, -4.5% when more than 70 m ahead. Rivals drive through traffic and each other. | Balance driver skill first and power second, use a dead zone near the player, fade the aid before the finish, follow a racing line, avoid traffic, and defend once without weaving. | Use the rival car's own top speed. Apply catch-up plus or minus 5-7% only beyond 35-50 m, fade it to zero over the last 20% of the route, add `-3.2 m` to `+3.2 m` lane offsets, brake for traffic, and allow one defensive move every 4 s. |
| 6 | **Suspension, bumps and airtime** | No suspension and no vertical speed in physics. `syncCar` follows `surfaceHeight` (road and sidewalk) and terrain pitch and roll at four wheels. Crests do not launch the car. Body roll is a visual `-steer * speed * 0.001` term capped at 0.05 rad, with no dive or squat. | Road cars pitch under braking and throttle, settle on springs, lose grip over crests and land with compression and camera weight. | Add a spring-damper visual offset plus a real vertical speed so a crest can lift the car, then catch it on landing. Start with dive and squat on the car body only. |
| 7 | **Night look: wet road, reflections, headlights** | One wet-road material (roughness 0.55, metalness 0.24) with an environment map. No puddles. Lamps are additive quads plus six real point lights on desktop. Cars have two spot lights and bright emissive lamps, but no visible beam and no neon streak on the road. | Wet night streets show long view-dependent streaks of lamps, signs and tail lights. Puddles warp and brighten reflections. Headlights read as cones in mist. | Add instanced additive streak quads on the road under lamps and signs, a noise-based puddle roughness map, and a light cone mesh per headlight. Keep planar reflections for a later pass. |
| 8 | **Traffic and street life** | 4-16 traffic cars per race (22 in free roam), each cruising a single road edge at 7-12.5 m/s. No braking, turning, avoidance or headlight cones. Pedestrians are static box-and-sphere figures. No moving crowds, no parked cars, no signals. | Traffic follows lanes, slows and steers around the player and other cars. Crowds use cheap distance levels. Open-world racers split traffic into nearby full simulation and distant path followers. | Give nearby traffic a following gap and a brake or lane-change response, spawn more cars within 350 m, and make 24-40 nearby pedestrians walk in simple loops. |
| 9 | **Race types, payouts and progression** | 14 point-to-point sprints against 2-3 AI, five one-on-one rivals, one time attack and free roam. Sprints pay only first place. All sprints are open at the start. Free permanent upgrades arrive at every odd gate. Short races pay about six times more per km than long ones. | Events have clear formats such as sprint, circuit, elimination, time attack and drift. Podiums pay. A career chapter gates the next set of events. Repeat wins pay less, and a showcase event appears early. | Pay first, second and third. Set the purse from length and opponent count. Cut repeat prizes to 40%. Limit upgrade cards to free roam and one per race. Add a two-lap circuit and an elimination event on existing routes. |
| 10 | **Audio feedback** | Engine is six oscillators driven by a per-band 0-1 pseudo-RPM. One tyre noise layer rises from `|vL| > 2.4`. Turbo blow-off plays only on shifts. No limiter, no overrun crackle, no wind or road noise, no rival or traffic pass-by. | Engine pitch follows real firing frequency and load. Tyres move from howl to squeal past peak grip. Opponent cars pass with distance, stereo position and pitch change. | Feed real RPM and throttle load into the synth. Split tyre sound into a howl layer and a squeal layer from slip angle. Add speed wind, limiter stutter, lift-off overrun, and distance roll-off for the nearest rival and traffic engines. |
| 11 | **Collision and impact feel** | Player is a 1.35 m circle against boxes and circles. Wall hits reverse normal speed with about 0.26 restitution and keep 86% of speed. Traffic and rivals are pushed apart by distance; a rival only loses 4% speed. No yaw from offset hits, no damage, one crash sample. | Contacts use relative velocity and mass, transfer some yaw when offset, slow both cars, and separate clearly. Sound and camera response scale with impact direction and size. | Use a two-car impulse with restitution 0.15-0.25 and tangential friction 0.2. Apply the opposite impulse to the rival, add yaw from the contact offset, and pan and layer the crash sound by side and size. |
| 12 | **Camera set** | One chase camera at 5.9-8.6 m behind and 2.7-3.9 m high, with fixed look-ahead. No bumper, hood, close or look-back view. No wall avoidance. | Arcade racers offer at least near and far chase plus hood or bumper views. The camera lags the car, widens with speed and reacts to gear shifts, boost and kerbs. | Add near and far chase plus a bumper view on a cycle key. Add a short FOV and position kick on upshift, boost start and hard impacts. |

---

## 2. Car handling, grip and drift

### 2.1 What the code does now

`stepPlayer(dt, inp, now)` in `src/playbase.js` updates speed, applies lateral damping and turns the car.

| Item | Current code | Effect |
| --- | --- | --- |
| Steering input | `steer += (target - steer) * (1 - exp(-dt * k))`; `k = 6.5` when turning in, `11.0` when centring. Scaled by saved `steerSens` 0.5-1.5 (default 1). | Time constant is 154 ms turning in and 91 ms returning to centre. |
| Steering angle | `delta = 0.58 / (1 + speed * 0.26) * (0.86 + h * 0.018) * sens` | For handling `h = 8`, sensitivity 1: front angle is 14.5 deg at 5 m/s, 5.4 deg at 20 m/s, 2.0 deg at 60 m/s. The front wheel mesh always turns `steer * 0.42 rad`, about 24 deg, independent of speed. |
| Yaw rate | Normal: `targetYaw = -steer * delta * min(2.4, vF / 2.65) * steerPow`, smoothed at 9/s. Handbrake: old `0.54 / (1 + speed * 0.052)` formula with `0.34` extra yaw, smoothed at 20/s. | `steerPow = min(1, speed / 3.2)`. Normal full lock gives about 0.24 g at 5 m/s, 0.46 g at 20 m/s and 0.51 g at 60 m/s (`R = v / yaw`, `a = v * yaw`); the 2.4 cap holds lateral acceleration near 0.55 g at handling 8. At 20 m/s, handbrake target yaw is 2.46 rad/s, about 11 times normal. |
| Lateral grip | `vL *= exp(-grip * dt)`, `grip = 6.8 + 0.55h`, with `grip *= 0.85` when `|vL| > 4.5` m/s | Damping time constant is 78-91 ms for handling 7.7-11.0. It is a fixed damping rate with a crude 15% drop in the slide regime, not a tyre force curve. |
| Handbrake | `grip = 1.3`, `yawMul = 1.06`, old loose steering formula plus `0.34 * steer`, deceleration of 4 m/s squared | Cuts lateral damping to 10-12% of normal and jumps yaw target to 2.46 rad/s at 20 m/s full lock. It works, but the slide is a switch, not a grip balance. |
| Throttle and brake | Accel `= accelStat * (1 - r^2 * 0.92)`, brake 28 m/s squared | Full throttle does not reduce cornering grip. Front, rear and all-wheel drive behave the same. Braking is about 2.85 g. |
| Drag | `-vF * 0.011 - sign(vF) * (0.3 + 0.0035 * abs(vF))` | Top speed is set by where thrust meets drag, near the nominal top speed. |
| Slope | `-9.8 * (gradient dot forward) * 0.9` | Hills speed and slow the car. |
| Ground | `syncCar` reads `surfaceHeight` at four wheels: road ribbon 0.1 m and sidewalk 0.22 m above terrain | Pitch and roll follow the road and sidewalk surface. Physics still has no vertical speed, `y`, suspension or jumps. |

There is still no tyre model in the physics sense. `vL` damping and a speed-sensitive yaw target with a hard 2.4 cap are an arcade "rail" model. P0-11 capped normal yaw and made steering speed-sensitive, so at handling 8 full lock now holds lateral acceleration near 0.5 g. But grip is still a damping rate. The car cannot understeer or oversteer, throttle and brake do not change cornering grip, and front, rear and all-wheel drive behave the same.

### 2.2 Target grip model

Use a bicycle model with two axles. Front and rear slip angles are:

```
alpha_f = atan2(vLat + yawRate * a, abs(vF)) - delta
alpha_r = atan2(vLat - yawRate * b, abs(vF))
```

Here `a` and `b` are the distances from the centre of mass to the front and rear axles, `delta` is front wheel angle, and `vLat` is sideways speed.

Convert slip angle to lateral force with a saturating magic-formula curve. This is the same shape Racer uses for `Fy`: `Fy = D * sin(C * atan(B * (1 - E) * alpha + E * atan(B * alpha)))`. Racer notes that `B * C * D` is the cornering stiffness. Zuvich gives the same message in simpler form: lateral force is linear to about 5 deg, then must be modelled non-linearly.

Starting values for SF Underground, not copied from another game:

| Parameter | Road car | Drift-tuned setup | Why |
| --- | --- | --- | --- |
| Peak slip angle | 6-8 deg | 7-9 deg | AC Garage lists 7-9 deg as the drift-tyre limit angle. |
| Falloff past peak | 0.90-0.95 of peak force | 0.87-0.98 | AC Garage drift range. A low falloff spins too easily. |
| Curve shape `C` | 1.3-1.5 | 1.3-1.5 | Higher `C` gives a sharper peak. Tune by feel. |
| Peak friction `mu` | 1.0-1.15 on dry road | Rear slightly lower than front only if needed | Wet road can use 0.75-0.9, then tune. |
| Low-speed blend | Blend to damping below 3 m/s | Same | Prevents numeric trouble in parking-speed turns. |

Then cap combined force by a friction ellipse: `(Fx / (muX * Fz))^2 + (Fy / (muY * Fz))^2 <= 1`. At minimum, reduce rear lateral grip when full throttle is applied in a low gear. That single coupling gives front-drive, rear-drive and all-wheel-drive cars different corner exits without a full drivetrain simulation.

**Weight transfer.** Static axle loads come from the centre-of-mass position. Under acceleration `ax`, front axle load changes by `-m * ax * h / L` and rear by `+m * ax * h / L`, where `h` is centre-of-mass height and `L` is wheelbase. Under lateral acceleration `ay`, total side-to-side transfer is `m * ay * h / track`. Example: a 1,400 kg car with `h = 0.50 m`, `L = 2.70 m` and `ax = 8 m/s squared` moves 2,074 N, about 211 kg, from the front axle to the rear. Each front tyre loses about 1,037 N of load. Filter the transfer over about 0.25 s so the car does not snap. Zuvich also notes body roll of roughly 1-2 deg/g for sports cars and 3-7 deg/g for passenger cars. Current SF Underground roll is a fixed visual term, not load based.

**Steering lock and countersteer.** The current full-lock front angle is 5.4 deg at 20 m/s and 2.0 deg at 60 m/s, and a 2.4 yaw cap keeps the car calm at speed. That is too small a lock for a drift, and the yaw cap is kinematic, not a grip limit. A workable scheme is:

- Grip mode: about 32 deg lock at rest, falling to 10-13 deg at 180 km/h. This is the steering angle at 100% input.
- Slide mode: when rear slip angle exceeds about 8 deg, allow up to 35-40 deg of lock. Let the player hold countersteer with the same steering axis. Do not auto-apply a hidden yaw torque.
- Formula: `lock(v) = 10 deg + (32 deg - 10 deg) / (1 + (v / 18)^2)`. At 50 km/h lock is about 24 deg, at 100 km/h about 16.5 deg, at 180 km/h about 10 deg. Add `extraLock = 26 deg * slideFactor` while sliding, where `slideFactor` rises from 0 to 1 between 5 and 15 deg of rear slip. These are starting values.
- AC Garage shows why lock matters: drift cars use `STEER_LOCK / STEER_RATIO` of 40-50 deg, with 450 / 10 = 45 deg as an example, against 32 deg for a sports car at 450 / 14. Lower steering ratio also makes countersteer arrive sooner.

**Handbrake and drift.** Current handbrake keeps its old loose yaw formula and removes nearly all lateral damping. At 20 m/s full lock, target yaw jumps from 0.225 to 2.46 rad/s. Dropping all grip is the mistake AC Garage warns about: the car gains angle but stops carrying speed. A better arcade version:

- Handbrake press: rear tyre friction multiplier drops to about 0.45 for 0.25 s, then holds at 0.60 while the button is held. It recovers to 1.0 over 0.4 s after release. Front grip stays near normal.
- Add rear-wheel lock drag of about 0.2-0.3 g, not the current 4 m/s squared, so entry speed is kept.
- While sliding, throttle above 60% adds rear slip up to a limit. Countersteer is manual. A small stability assist can blend 20-30% of opposing steering at low speed.
- AC Garage gives handbrake torque of 1,500-2,500 N m on the rear wheels as a guide to lock the rear at driving speed, compared with about 800 N m for a sports car in its quick setup. Also, 4-6 deg of rear camber, zero toe and a locking differential are part of drift setup. The browser version only needs the resulting grip split.

**Drift scoring.** Current scoring in `src/fun.js` runs when `speed > 9 m/s` and `|vL| > 2.3 m/s`. Points accumulate as `|vL| * (4 + 0.22 * speed) * dt`. The slide banks when `|vL| < 1.2` or after 0.7 s below the threshold, with a minimum of 30 points and a cap of 4,000. It pays `points * 0.4` score and `points * 0.09` dollars, both times the combo. At 25 m/s with 8 m/s of sideways speed for 2 s, that is 152 points, $14 and 61 score before combo. It cannot tell a 5 deg slide from a 60 deg slide.

Replace the trigger with drift angle `beta = atan2(abs(vL), abs(vF))`:

| Rule | Current | Try |
| --- | --- | --- |
| Start | speed > 9 m/s, `|vL| > 2.3` | speed > 10 m/s, 10-12 deg angle, forward speed > 70% of total speed |
| End | `|vL| < 1.2`, 0.7 s grace | angle < 6 deg, 0.5 s grace, or speed < 10 m/s |
| Points | `|vL| * (4 + 0.22v)` per second | distance in metres during the slide, times a base multiplier, plus speed and max-angle bonuses |
| Spin | No penalty beyond lost time | Bank forfeits if angle exceeds about 70-80 deg or the car goes backwards |
| Cash | $0.09 per point times combo | Keep the same rate at first so the economy does not jump |

VDrift's open scoring rules are a useful reference: start above 10 m/s and 0.2 rad (11.5 deg), end below 10 m/s or 0.1 rad (5.7 deg), base score equal to metres travelled, then add the same value again as a length bonus, plus `maxSpeed / 2` and `maxAngle * 40 / pi`. A 20 m/s, 45 deg drift earns a 10 point speed bonus and a 10 point angle bonus. A spin or off-track forfeits the bank, and banks under 5 points are ignored. SF Underground can copy the structure and multiply by 10 for arcade-sized numbers, so one metre of drift is 10 points before bonuses. The combo meter and 4,000-point cap can stay.

### 2.3 Missing vertical layer: suspension and jumps

Physics has no vertical state (`y`, `vy` or ground contact). `syncCar` samples `surfaceHeight` at four wheels, so the visual pose follows the road and sidewalk, but on a crest the car still follows the road down instantly. Two levels of fix:

1. **Visual only, one session:** add a damped body offset for pitch under acceleration and braking. Try up to 1.5 deg nose-up at full throttle and 2.5 deg nose-down at full braking, with a 0.2-0.3 s spring. This adds weight without touching collisions.
2. **Real airtime:** add `y`, `vy` and a ground contact test. On contact, spring and damper push back; above the ground, gravity is 9.81 m/s squared. A crest at speed launches the car when the road drops faster than gravity. Landing removes some lateral grip for 0.2-0.4 s and adds camera compression and a thud. Start with Lombard and Twin Peaks crests only. Do not add ramps to the world yet.

### 2.4 Collisions

`collideCircle` treats the player as one 1.35 m circle. Wall hits reflect the normal component with a 1.3 multiplier then scale both velocity components by 0.86, giving about 0.26 restitution. Crash effects fire above 3 m/s hit speed, the crash sound above 4.5, and combo breaks above 4.0. Car contact pushes the two cars apart by distance and reflects only the player velocity. A rival loses 4% speed. There is no impulse from the rival's side and no yaw from an offset hit.

Try a simple impulse for car-to-car contact: relative normal speed `vn`, restitution `e = 0.15-0.25`, equal masses, then `j = -(1 + e) * vn / 2`. Apply `+j` to one car and `-j` to the other along the contact normal, with 0.2 tangential friction. Add yaw from `j * leverArm / yawInertia`, where lever arm is the offset from each car's centre to the contact point. Rival speed loss should come from the impulse, not a flat 4%. Wall hits should keep a low restitution and add a short steering pull. Use contact point and relative speed to pan and layer one crash sound.

### Sources checked

- **Ted Zuvich, "Vehicle Dynamics for Racing Games" (GDC 2000 paper).** https://storage.googleapis.com/google-code-archive-downloads/v2/code.google.com/transporter-game/VehicleDynamicsForRacingGames.pdf - slip-angle curves, linear range to about 5 deg, load transfer, stopped-distance example, understeer gradient. The GDC year comes from a secondary citation, not the PDF.
- **"Pacejka's Magic Formula in Racer", Racer simulator reference, updated 14 January 2013.** http://racer.nl/reference/pacejka_racer.htm - force formula, `B*C*D` stiffness, units and sign conventions.
- **AC Garage Manual, "How do you make a drift car (and its handling)?" (undated).** https://ac-garage.com/manual/en/phys-drift.html - steering lock and ratio ranges 40-50 deg for drift, 7-9 deg tyre limit, falloff 0.87-0.98, handbrake torque 1,500-2,500 N m, four phases of a drift.
- **VDrift, `docs/Drift_scoring.md` (undated).** https://github.com/VDrift/vdrift/blob/master/docs/Drift_scoring.md - 10 m/s and 0.2 / 0.1 rad triggers, score formula, spin forfeit, 5 point minimum.

---

## 3. Gearbox and engine feel

### 3.1 What the code does now

There is no engine or gearbox state. `stepPlayer` applies one acceleration curve, and the HUD and audio derive a gear and revs afterwards.

- Gear from speed: `sf = min(1, abs(vF) / topSpeed)`, `gear = 1 + floor(sf * 6 * 0.999)`. All six gears cover equal speed bands. A 205 km/h hatch reaches gear 6 at 171 km/h; a 350 km/h supercar reaches gear 6 at 292 km/h.
- Every car shows six gears, including the two EVs (boxy off-roader and electric fastback).
- HUD revs and tacho: `updateHUD` computes `rpm = clamp(0.06 + sf * 0.9, 0, 1)` from overall speed, and `drawTacho` places the needle from that value. The needle never sweeps 0 to 1 in a gear. It sits near 0.21 at the 1-2 shift and 0.96 at top speed, and enters the tacho red zone (tick 7 and up) only above about 80% of top speed.
- Audio pseudo-RPM: `rpm = clamp(0.2 + within * 0.72 + throttle * 0.06 + countdown * 0.3, 0, 1)`, where `within` is the fraction of the current speed-band gear. Engine pitch drops at every shift while the tacho needle keeps rising. No limiter exists.
- Shifts: nothing happens in physics. `main.js` plays `audio.blowoff()` when the gear changes under throttle and the car has a turbo. There is no torque cut and no rev blip.
- Engine braking: none. Off throttle, the car only has drag and rolling resistance.
- Launch: throttle is ignored during the 3.6 s countdown. At GO, the car gets full acceleration instantly. There is no rev build, clutch, wheelspin or launch window.
- Nitrous: always available from the start, even with no nitrous part, because `computeStats` starts at `boost = 0.1`. Charge is 1.0 and burns for 3.0 / 3.6 / 4.3 s with nitrous stages 1 / 2 / 3. A full recharge takes 2.5 s, after a 1.0 s delay when released or 1.4 s when emptied. Holding boost at zero adds a 0.4 s hold-off. Power is 1.10 / 1.30 / 1.46 / 1.65 times top speed in the thrust formula, and thrust is multiplied by 2.35.

### 3.2 Target engine and gearbox

**Torque curve.** Store a normalized curve per engine type: x is `rpm / redline`, y is a torque multiplier in 0 to 1. This matches the PhysX vehicle engine parameter layout, where `peakTorque` is scaled by a curve over normalized engine speed. Starting curves for SF Underground:

| `rpm / redline` | 0.10 | 0.25 | 0.40 | 0.55 | 0.70 | 0.85 | 0.95 | 1.00 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Naturally aspirated V8 / V12 | 0.55 | 0.72 | 0.86 | 0.95 | 1.00 | 0.96 | 0.88 | 0.80 |
| Turbo I4 / I6 / V8 | 0.45 | 0.65 | 0.95 | 1.00 | 0.98 | 0.92 | 0.82 | 0.72 |
| EV (single speed) | 1.00 | 1.00 | 1.00 | 0.98 | 0.92 | 0.80 | 0.60 | 0.45 |

Wheel force becomes `T(rpm) * gearRatio * finalDrive * 0.90 / wheelRadius`. Use `rpm = roadSpeed / (2 * pi * wheelRadius) * finalDrive * gearRatio * 60`. This is enough to make each car's power band matter without simulating a clutch. For reference, PhysX suggests `peakTorque` around 600 N m and engine inertia 1.0 as generic starting points.

**Gear ratios.** For each car, define six gear-top speeds as fractions of top speed: `[0.16, 0.29, 0.44, 0.61, 0.80, 1.00]`. Shift up at 94% of each gear-top speed for gears 1-5; gear 6 runs to the limiter. Then `ratio_n = redline * 2 * pi * wheelRadius / (60 * finalDrive * gearTopSpeed_n)`, with gear-top speed in m/s. Example for a 205 km/h, 6,800 rpm car with 0.34 m wheels and 4.1 final drive: gear-top speeds are 32.8, 59.5, 90.2, 125.0, 164.0 and 205 km/h, and ratios are about 6.49, 3.57, 2.35, 1.70, 1.29 and 1.04. After a 1-2 shift at 30.9 km/h, rpm drops from 94% to about 52% of redline. That drop is the feel a real gearbox gives.

**Shift time.** PhysX describes `switchTime` as the time to complete a gear change, during which the car is in neutral and the engine is disconnected from the drive. It documents seconds, not a default value. No reliable arcade shift-time number was found for this review. Try 0.12-0.18 s for an upshift: cut drive force to zero, play a short intake cut and, on turbo cars, a blow-off. For a downshift, add a 0.08 s throttle blip so revs rise before drive returns. High-power cars can use 0.10 s and slow or heavy cars 0.22 s. Make shift speed a per-car stat later.

**Rev limiter.** At `rpm >= 0.97 * redline`, cut torque for 60-80 ms, then restore it. Repeat while the throttle is held. Add a hard ignition stutter to the engine sound and flash the tacho redline. Without this, the top of each gear feels like a smooth rubber band.

**Engine braking.** Off throttle at `rpm > idle`, apply negative wheel force proportional to `dragTorque * gearRatio * finalDrive / wheelRadius`. Start with drag torque equal to about 8-12% of peak torque, so lower gears slow the car more. Add a small overrun sound layer. This makes lift-off a real driving input before a corner.

**Launch.** During the countdown, let the player hold throttle to build revs toward a per-car launch rpm, around 0.55-0.70 of redline. On GO, if throttle is held and revs are in a green window, apply normal engine force with the clutch engaging over about 0.5 s. If revs are too high, add wheelspin and a traction loss. If the player waits, launch is soft. AI cars should have a reaction delay of 0.15-0.35 s to give the player a fair start. The existing `+0.3` countdown rpm term in audio is a sound-only hint of this idea.

**Nitrous.** Keep the current charge, burn and recharge model, but make it a torque curve, not an instant multiplier. Try a 0.18-0.25 s ramp on boost force, a slight decay from full power to about 85% by the end of a long burn, and a cut when the limiter or a shift interrupts drive. Add a purge or camera kick on first use. The current default 10% boost with no nitrous part is fine as an arcade baseline, but the HUD and garage should say so, or the base boost should be removed and nitrous made a real purchase.

**EVs.** EVs should use one gear, no shifts, a flat torque curve to about 60% of top speed, then taper, and no blow-off. Keep the electric whine driven by motor rpm. Regen on lift-off can replace engine braking. Hide the gear number or show `D`.

### Sources checked

- **NVIDIA, PhysX 5.1 documentation, "Vehicles" (8 November 2022).** https://nvidia-omniverse.github.io/PhysX/physx/5.1.0/docs/Vehicles.html - normalized torque curve, peak torque 600 N m starting point, engine inertia 1.0, `switchTime` in seconds with neutral during shift, clutch `maxResponse` 10, differential bias 1.3 starting points.
- **Arto Koivisto, "Loop-Based Car Engine Design with Wwise, Part 1", Audiokinetic Blog, 12 August 2021.** https://www.audiokinetic.com/en/blog/loop-based-car-engine-design-with-wwise-part-1 - firing frequency `(rpm / 60) * (cylinders / 2)`, worked V8 example 2,910 rpm = 48.5 Hz, times four = 194 Hz, loop spacing 1,000-1,500 rpm and at least four seconds per loop.
- **Greg Shaw and Mike Caviezel, "Forza Motorsport 2: Advanced Audio Techniques for Racing Games", GDC 2007 slides.** https://media.gdcvault.com/gdc07/slides/S3852i1.pdf - engine loops mapped to physics rpm, exposed EngineRPM, Torque, Throttle, Boost, two gear sets for gear whine, turbo speeds 50,000-100,000 rpm, howl starts near peak grip and screech past it.
- **Mike Caviezel, "Integrating Interactive Car Engine Sounds in Games", BOOM Library, 19 January 2026.** https://www.boomlibrary.com/blog/the-car-engine-sound-primer-mike-caviezel/ - samples every 500 rpm (250 rpm below about 2,500), 250 / 125 rpm crossfades, doubling rpm is one octave, off-load layers, engine audio rpm must match physics rpm.

---

## 4. Speed sensation and camera

### 4.1 What the code does now

All race camera values are in `cameraSnap` and `updateRaceCamera` in `src/play.js`, plus the blur term in `src/main.js` and `src/renderfx.js`.

| Cue | Current value | At 100 km/h | At 200 km/h | At 350 km/h |
| --- | --- | --- | --- | --- |
| FOV | `60 + (boost ? 14 : 0) + min(6, speed * 0.075)` | 62.1 deg | 64.2 deg | 66.0 deg (80 on nitro) |
| Distance behind | `5.9 + speed * 0.028 + (boost ? 0.8 : 0)` | 6.7 m | 7.5 m | 8.6 m |
| Height | `2.7 + speed * 0.011` | 3.0 m | 3.3 m | 3.8 m |
| FOV response | Lerp toward target at 4/s, 6/s on nitro | - | - | - |
| Camera follow | `1 - exp(-dt * 5.2)` position, `1 - exp(-dt * 9)` look | About 0.19 s and 0.11 s time constants | - | - |
| Speed blur | `clamp((sf - 0.38) / 0.62, 0, 1)^2 * 0.7 + 0.38 * boost` | Starts at 38% of top speed | - | - |
| Speed lines | CSS class `on` only while nitro is active | Off | Off | Off unless nitro |
| Shake | `impact / 15` capped at 1.1; nitro adds a 0.16 floor; decay 2.4/s | None at steady speed | None | None |

Speed blur is radial in the final shader. It samples along the vector from screen centre, with `uSpeed * edge`, where edge is zero near the centre and full at the frame edge. The shader moves each sample by at most 11% of that vector. Quality profiles set 0, 6 or 10 blur taps. There is no frame-feedback blur and no per-object blur. Camera shake uses a new random offset every frame, which is white noise rather than a tuned vibration.

### 4.2 Target speed cues

**FOV.** Use a curve, not a small linear cap:

```
FOV = 62 + 16 * clamp(speed / topSpeed, 0, 1)^1.5 + (boosting ? 5 : 0)
```

This gives about 65 deg at 100 km/h for a 300 km/h car, 68 deg at 150 km/h, 74 deg at 250 km/h and 78 deg at top speed, or 83 deg on nitro. Keep the total at or below 85 deg unless the player lowers it. Add a 60-85 deg FOV slider. The point is not realism; wider peripheral optic flow makes the same speed feel faster. The cited driving study found that a narrow field of view made speed feel slower and led drivers to choose higher speeds. In its second experiment the mean chosen speed differed by 15.7 km/h between one and seven monitors. This is a driving-simulator result, not a racing-game rule, so tune the curve by playtest.

**Camera kicks.** Add three short effects:

- Upshift: pull the camera back 0.12 m and bump FOV by 0.8 deg over 0.10 s, then settle in 0.25 s. The same cut in engine sound sells it.
- Boost start: a 0.2 s roll or pull-back plus FOV ramp, not only a constant larger FOV.
- Speed shake: use two low-frequency sines (about 14 Hz and 23 Hz) with amplitude growing from 0 at 40% of top speed to about 0.02 m at top speed, plus 0.04 m on nitro. This reads as engine and road vibration, not static noise.

**Blur and speed lines.** Start radial blur at about 30% of top speed instead of 38%, and raise the strength smoothly so top speed reaches about 0.8 before nitro adds its extra 0.25. Make CSS speed lines fade in above about 78% of top speed, not only on nitro. Hargreaves' MotoGP frame-blend example is a different technique, but his description of tying the effect to speed and using it only when "tearing down a long straight" supports the same design: speed effects should be a ramp, not one nitro switch. If frame-feedback blur is added later, his alpha values of 0 to 255 put 200 at "a lot" and warn that above about 240 is too much; it also needs 60 fps to avoid visible stepping.

**Camera set.** Add three modes on one key: near chase (4.8 m, 2.2 m, FOV about 64), far chase (current), and bumper (0.6 m above the road at the front axle, no car mesh). A hood view at 1.25 m is a good fourth. Save the choice in the existing save object. Camera collision with buildings can wait; most SF streets are wide enough and the chase camera sits within the road corridor.

### Sources checked

- **Björn Lidestam, Lars Eriksson and Olle Eriksson, "Speed perception affected by field of view: Energy-based versus rhythm-based processing", Transportation Research Part F 65 (2019), 227-241.** https://www.diva-portal.org/smash/get/diva2:1369670/FULLTEXT01.pdf - narrow FOV makes speed feel slower; in Experiment 2, a 15.7 km/h mean speed difference between one and seven monitors; 40 / 80 / 120 km/h target speeds.
- **Shawn Hargreaves, "Motion Blur", originally posted 21 August 2007.** https://shawnhargreaves.com/blog/motion-blur.html - speed sensation comes from many cues, MotoGP's fake blur was tied to camera speed, alpha 200 is a lot and above about 240 is too much, 60 fps is needed for feedback blur.

---

## 5. AI opponents

### 5.1 What the code does now

`updateRival` in `src/play.js` is the whole rival brain. It is about 25 lines. Each rival has a route position `s`, speed, yaw and a factor `f` from `src/data.js`.

| Behavior | Current rule | Consequence |
| --- | --- | --- |
| Base top speed | `player.stats.topSpeed / 3.6 * rv.f` | Rivals scale with the player's car, not their own. Buying a faster car makes every rival faster. A hot-hatch player faces slower rivals than a mid-engine supercar player in the same event. |
| `f` range | Sprints 0.84-0.95; rivals 0.85, 0.89, 0.93, 0.97, 1.01 | Rival ladder is a straight speed ladder. |
| Rubber band | `gap = rv.s - playerS`; if `gap < -50`, `rb = 1.06`; if `gap > 70`, `rb = 0.955`; else 1 | Step changes of +6% and -4.5%, always on, including the first corner and the finish. The whole target speed is multiplied, so it affects corners and straights equally. |
| Corner speed | For each route vertex up to 120 m ahead: `v = 9 + 38 * (1 - angle / pi)^1.15`; allowed `= sqrt(v^2 + 2 * 19 * max(0, d - 2)) * (0.9 + 0.1 * clamp(f, 0.8, 1.1))` | A 90 deg corner is 26.1 m/s (94 km/h), a 45 deg bend 36.3 m/s (131 km/h), a 180 deg hairpin 9 m/s. Corner speed is the same for every corner at the same angle, regardless of car or line. |
| Throttle and brake | Accel `= player.stats.accel * 0.9 * clamp(f + 0.05, 0.85, 1.1)`; brake 26 m/s squared | Again based on the player's car. |
| Steering | Aim at route point `s + 6.5 + speed * 0.32`; turn rate limit `(0.9 + 8 / max(speed, 5))` rad/s | Smooth centreline follower, no lane offset and no racing line. At 20 m/s the look-ahead is 12.9 m and the turn limit is 1.3 rad/s. |
| Traffic and rivals | None | Rivals pass through traffic and through each other. Only `collideCars` pushes a rival away from the player. |
| Wall hit | Speed multiplied by 0.9 | Cheap recovery, no steering back to a line. |
| Finish | Target speed becomes 0 and the car brakes at 26 m/s squared | Rivals stop right after the line. Place is based on finish order. |

Grid slots are `[+4.5 m, +3.4 m]`, `[-6.5, +3.4]`, `[-6.5, -3.4]`, `[+10, -3.4]`, `[+10, +3.4]` along and across the route. The player starts 2.8 m left of the centreline at the start line.

### 5.2 Fair catch-up

The research is consistent on two points. First, never let balancing be visible close to the player. Second, change driver skill and corner speed before changing engine power, because power changes look like cheating. Melder's chapter shows a five-region curve: a dead zone, linear ramps on each side, then clamps at about 0.6 and 1.4 in its example, with power only changing after the skill multiplier has saturated. Melder also says to turn rubber-banding off at race start and when a car is far off pace.

Jimenez describes Dynamic Competition Balancing in Pure. Each AI aims for a moving target point relative to the player, with the skill offset proportional to distance from that point and capped at 150 m. The moving target is active only for the first 80% of the race. The maximum skill modifier decays to zero over the last 20%. AI runs at top skill for the first 10-20 s, then interpolates to final skill over about 5 s. In a three-lap example, the early bonus is +0.05 on lap 1, +0.025 on lap 2 and 0 on the last lap. The goal is a fight for first place in the last 20-30% of the race.

SF Underground routes are 0.8-10.5 km point-to-point runs, not laps. Translate the same ideas to route distance:

```
E(s) = 0                                   first 8% of route
     = smoothstep(8%, 14%, s)               ramp in
     = 1                                    14% to 80%
     = 1 - smoothstep(80%, 100%, s)         fade out

gap = rv.s - player.s                      positive = rival ahead
deadAhead = 45 m, deadBehind = 35 m

if gap > 0:  m = -min(0.060, 0.070 * (gap - deadAhead) / 150)
if gap < 0:  m = +min(0.070, 0.090 * (-gap - deadBehind) / 150)

m_eff = E(s) * m
rivalSkill = baseSkill * (1 + 0.7 * m_eff)     corner speed and braking
rivalPower = basePower * (1 + 0.3 * m_eff)     only if skill is at its limit
```

In plain terms: no aid within 45 m ahead or 35 m behind. The aid ramps to -6% for a rival far ahead and +7% for one far behind, and it fades to zero over the last 20% of the route. Each rival should also get `baseSkill = ownCarTopSpeed * f`, using their own car. A rival in a rear-engine sports coupe should not get faster because the player bought an electric fastback.

For shorter routes under about 2 km, also skip the aid for the first 6 s. For the first 10 s of a race, a small optional launch bonus of +3% for AI can prevent the player from leading by turn one, then fade over 5 s. Do not stack that with the distance-based aid.

**Caution from Rietveld, Bakkes and Roijers.** Their rubber-band test set target position 2 for all players, with speed changes of plus or minus 30% and acceleration changes of plus or minus 20%. In simulation it cut the first-to-last gap from 52.7 to 5.3 checkpoints, and "just right" rose from 39.8% to 45.5%, while "over challenging" only fell from 50.7% to 44.8%. In a small user study (11 participants), traditional banding reduced the first-last gap from 58.8 to 11.6 but made challenge worse: "just right" fell from 42.5% to 39.0%, and "over challenging" rose from 42.7% to 53.7%. Tight gaps do not equal fair or fun racing. Keep the band small and let track adaptation or AI mistakes do more work.

### 5.3 Line following, avoiding and blocking

**Racing line.** Do not add a full offline line optimizer yet. Offset the existing route sample by a lateral target:

```
lateralTarget = clamp(-curvature * k, -3.2 m, +3.2 m) + driverBias
```

`curvature` comes from the angle between the current and next route segments, taken about 15-30 m ahead. `k` can start at 2-4 m per radian. `driverBias` is a fixed -0.6 to +0.6 m per rival so they do not drive nose to tail. SF roads are 12-26 m wide, so 3.2 m keeps a car at least 1.5 m from the edge on the narrowest class. Use a look-ahead of 0.8-1.2 s of travel, not a fixed distance, and steer toward the offset point with the same turn-rate limit. For comparison, Driver San Francisco used three AI levels of detail and mid-level paths with lane choice, rough obstacle avoidance and corner speed limits. It updated full paths about once per second, spread across frames, and ran thousands of vehicles.

**Traffic avoidance.** Before adding blocking, rivals must see traffic, because today they drive through it. Each frame, for each rival, scan traffic and other rivals in a cone up to 25 m ahead and 2.2 m either side. If a car blocks the current lane, choose a side with at least 2.6 m of free width and move the lateral target there. If time to collision is under 1.5 s, brake. Add rivals to the same scan. Keep this on the 3-4 cars in a sprint, so the cost is tiny.

**Blocking and aggression.** Use Tomlinson and Melder's defend-and-block conditions: an opponent approaches from behind, is not already on the same line, and has a speed advantage. Limit it so it feels like street racing, not a wall:

- Only when the opponent is 5-18 m behind and closing.
- Move the lateral target by up to 2.5-3.0 m, once. No weaving. Use a cooldown of 4 s after any move.
- Abort immediately when cars are alongside, meaning less than about 4.5 m apart along the route. Leave at least 1.8 m between the defending car and the road edge on the far side.
- Give each rival `aggression` from 0.2 to 0.9. Higher values shorten the trigger distance and lengthen how long they hold the block. The rival ladder should rise from cautious to aggressive.
- Overtake mode: when a rival is within 12 m of the car ahead and has at least 1.5 m/s more speed, add 0.02-0.03 to its skill factor, reduce the following gap to 1.2 s, and abort if the gap does not close in 3 s. Do not re-enable for 3 s after an abort.

Tomlinson and Melder also warn that a 1% skill change compounds over laps and can be enough. On SF Underground's short point-to-point routes, use 2-7% total aid, not 30%.

### Sources checked

- **Nic Melder, "A Rubber-Banding System for Gameplay and Race Management", Game AI Pro, CRC Press, 2013.** http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter42_A_Rubber-Banding_System_for_Gameplay_and_Race_Management.pdf - dead zone and five-region multiplier curve, skill first and power second, no banding at start or when lapped, example chart from 0.6 to 1.4 over -200 to +200 m, anti-bunching, first-place banding.
- **Eduardo Jimenez, "The Pure Advantage: Advanced Racing Game AI", Game Developer, 3 February 2009.** https://www.gamedeveloper.com/design/the-pure-advantage-advanced-racing-game-ai - skill offsets capped at 150 m from a moving target point, aid active first 80%, modifier decays to zero in last 20%, +0.05 / +0.025 / 0 on laps 1 / 2 / 3, top skill for first 10-20 s then blended over about 5 s, fight for first in last 20-30%.
- **Simon Tomlinson and Nic Melder, "An Architecture Overview for AI in Racing Games", Game AI Pro, 2013.** http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter38_An_Architecture_Overview_for_AI_in_Racing_Games.pdf - internal skill band around 98-99% (80-82% for easier races), 100 s biorhythm, utility range 0-1000 with 500 baseline, overtake mode, defend-and-block conditions, single lateral move, abort when alongside, cooldown after aborted overtakes.
- **Alex Rietveld, Sander Bakkes and Diederik Roijers, "Circuit-Adaptive Challenge Balancing in Racing Games", IEEE GEM 2014.** https://roijers.info/pub/rietveld14gem.pdf - banding set-up with speed plus or minus 30% and acceleration plus or minus 20%, gap and challenge results, 11-person user study showing tighter gaps can hurt perceived challenge.

---

## 6. Race structure and progression

### 6.1 What the game offers now

| Event type | Count | Format | Opponents | First-clear prize | First-clear respect | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| Rival ladder | 5 | One-on-one point-to-point | 1 | $3,200-$25,000, total $55,900 | 160-750, total 1,980 | Sequential by `rivalsBeaten` |
| Street races | 14 | Point-to-point sprint | 2-3 AI | $3,400-$7,600, total $71,000 | 110-250, total 2,350 | All open from the start |
| Checkpoint Rush | 1 | Twin Peaks time attack, 42 s start, +7 s per gate, 10,513 m, 31 gates including finish | 0 | $5,200 | 200 | Open from the start |
| Free roam | 1 | Endless | 0 | Style cash only | Style only | Open from the start |

Sprints pay nothing for second or third place. All prizes are paid every time first place is won, but respect is paid only on the first clear. Best times are saved per event.

**Economy at a glance.** Starting cash is $6,500. Cars cost $0 to $112,000. Maxing every option in `MOD_CATS` costs $25,320 on every car; adding the $650 Chrome finish makes it $25,970. The one-time event prize pool is $132,100. Buying the mid-engine supercar ($112,000) and maxing `MOD_CATS` costs $137,320, more than all static prizes combined, so the rest must come from style cash, repeat wins or free upgrade cards.

**Three economy problems that are easy to miss:**

1. **Short races pay far more per km.** Chinatown Climb is 0.83 km and pays $5,048 per km. Lombard Loop is 1.00 km and pays $5,010 per km. Market Street Sprint is 5.05 km and pays $832 per km. Twin Peaks Hillclimb is 10.51 km and pays $685 per km. A player who wants cash will repeat the two shortest races, not explore the city.
2. **Free upgrade cards are worth more than the prizes.** `funCheckpoint` opens a card after the first gate, then every second gate, and on the 1-2-3 choice the upgrade is written to the save permanently. Twin Peaks has 15 card gates. One Stage 3 engine saves $6,800. This also pauses the race for up to 9 s, then auto-picks the first card if time runs out. In free roam a card opens every 24 s. The card system is a fun arcade hook, but right now it dominates progression.
3. **Ranks do not unlock much.** Respect thresholds are 0, 100, 350, 800, 1,500 and 2,600 for the six ranks. Respect gates some upgrade stages in the shop, and the rival ladder gates itself. The 14 sprints and the time attack ignore rank and respect completely.

### 6.2 Target structure

**Payouts.** Pay a podium in sprints: 1st 100%, 2nd 50%, 3rd 25%. Rivals can stay winner-take-all with a small 15% loser payment so a close loss still moves the player forward. Time attack pays only on a clear. After the first clear, repeat prizes drop to 40% and pay no respect. This keeps the first clear special and stops a single race from being the best cash source forever.

**Purse from length and field size.** Replace hand-set prizes with a formula, then round to the nearest $100. A starting point:

```
firstClearPurse = round100(1800 + 520 * routeKm + 300 * aiCount)
firstClearRespect = round(50 + 20 * routeKm + 25 * aiCount)
```

It gives about $2,800 for Chinatown, $2,900 for Lombard, $4,600 for Embarcadero, $5,300 for Market Street, $7,900 for Twin Peaks and $6,700 for Sunset. It removes the short-race grind and still pays the long routes more. Area or difficulty multipliers of 1.0-1.2 can sit on top. For rivals, use their current ladder prizes because they are already monotonic.

**New event types, each built from existing parts:**

| Event | Rule | Why it fits | Build cost |
| --- | --- | --- | --- |
| Two-lap circuit | Reuse a loop route or run an out-and-back route twice; laps count at the finish trigger. 2-3 laps, 2-3 AI. | Adds a start, a lap counter and traffic to lap, not just a sprint. SoMa and Lombard are natural. | Small: route loop, lap counter, finish on final lap. |
| Elimination | 6 cars, last-place car is eliminated every 25-30 s or after each 2-3 gates, until one remains. | Creates pressure without faster cars. Needs 5 AI, so add a 6-car grid. | Medium: 5 AI, field size, elimination HUD. |
| Drift trial | 90 s on a flowing route or a marked block; angle-based drift score with spin forfeits. | Uses the new drift model and gives it a home. | Medium: depends on Section 2. |
| Hillclimb or drag | A short point-to-point route with no traffic, launch and shift feel rewarded. | Chinatown and Lombard are already short; a flat drag strip would need a new route. | Small for hillclimb; medium for drag. |

**Career flow.** Keep the five areas as chapters. A chapter opens with one easy event and one rival, then unlocks two or three more events and a chapter boss. Require a podium or a rival win to open the next chapter. Put one low-barrier showcase event early, the way the cited Need for Speed: Hot Pursuit talk describes its most-played event: early in progression, only two turns, and a fast car that shows off handling. A good SF Underground version is Lombard Loop or a short Embarcadero showcase. Locking a few events behind respect or a chapter also gives the six ranks a purpose.

**Upgrade cards.** Keep them as the series' arcade identity, but stop them replacing the economy. Try one of these: cards only in free roam and the one time-attack event; or one card per race at half-time; or a card choice of cash versus a temporary race-only tune. If cards stay permanent, cut the cash prize for events that gave cards. Never open a card on back-to-back gates like the current odd-gate rule does on Twin Peaks.

**Race rules to make clear.** Races currently have no lap counting, no elimination, no drift event and no drag event. Position is simply finish order, and checkpoint progress is a distance test against the next gate only. A shortcut only matters if it skips no gate, because the next gate is always the next trigger. That is acceptable for now; adding a "missed checkpoint" state would matter more once circuit routes exist.

### Sources checked

- **James Svensson, "Beat it. A Retrospective of Need for Speed: Hot Pursuit", GDC 2016 slides.** https://media.gdcvault.com/gdc2016/Presentations/Svensson_James_Beat%20it%20Need.pdf - two-sided event progression with XP, 56 racer and 50 cop cars, 45% of events started from a recommendation, average 5 attempts, 17% of starts from the recommendations page, feed capped at 5 plus 5, the most-competed event was early, low-barrier, two turns and a fast showcase car.
- **Eduardo Jimenez, "The Pure Advantage: Advanced Racing Game AI", Game Developer, 3 February 2009.** https://www.gamedeveloper.com/design/the-pure-advantage-advanced-racing-game-ai - race-script idea: an early easy group, progress through the field over the first 70-80%, fight for the win in the last 20-30%, and keep the finish forgiving.
- **Alex Rietveld, Sander Bakkes and Diederik Roijers, "Circuit-Adaptive Challenge Balancing in Racing Games", IEEE GEM 2014.** https://roijers.info/pub/rietveld14gem.pdf - shows that chasing close finishes with large speed changes can raise "over challenging" ratings. Keep payouts and structure from forcing one dominant strategy.

---

## 7. World density and detail

### 7.1 What exists now

SF Underground already has a real city, not a toy track. The gap is in what moves and what the night does to it.

| Layer | Current state | Source |
| --- | --- | --- |
| Road network | 10,409 baked OSM ways and 1,454 names. At load, `sfWays()` clips ways that run within 6 m of a higher-class road, then healing adds short junction connectors (PLAN says 656). Seven classes, full widths 26 / 21 / 22 / 17 / 14 / 12 / 10 m, sidewalks 3.2 m. | `src/sfdata.js`, `src/sfworld.js` `ROAD_W` |
| Buildings | Generated street walls on road classes 2-5, merged into eight wall materials plus roofs. Windows are emissive textures, not geometry. README / PLAN state about 87,490 buildings; this review did not re-count them at runtime. | `src/sfworld.js` building loop |
| Lamps | One lamp every 62 m, alternating sides, on classes 1-5, only where terrain is above 0.5 m and land factor is above 0.65; 62% of class-5 segments are skipped. Instanced pole, arm and head. Additive 21 m light-pool quads. Six real point lights near the player on desktop, three on mobile, intensity 34, range 42 m. | `src/sfworld.js` |
| Street props | One candidate per road segment of 12 m or more: 9% hydrant, 9% bin, 20% chance of a pedestrian group of 1-3. Pedestrians are a coloured box body and a sphere head. Static, no animation, no colliders. README states about 54,000 instanced objects in total; not re-counted here. | `src/sfworld.js` |
| Traffic | 4-16 cars per route, 22 in free roam, spawning 46-430 m from the player. Each picks a random road edge, direction and lane offset 2.4-4.8 m, then moves at a constant 7-12.5 m/s. At the edge end it wraps to the start. No braking, turning, avoidance, signals or headlight cones. | `src/play.js` `spawnTraffic`, `updateTraffic` |
| Landmarks and signage | Transamerica Pyramid, Salesforce Tower, Coit Tower, Ferry Building, Dragon Gate, Painted Ladies, City Hall, Palace of Fine Arts, Golden Gate Bridge, Bay Bridge LED lights, Chase Center, Oracle Park, Sutro Tower, Dolores Park, Ghirardelli Square, Lombard's crooked block, Treasure Island, Ocean Beach, 18 shop signs, one moving cable car. Mostly simple primitive shapes and canvas signs. | `src/sfworld.js` |
| Night road look | One road material: wet asphalt maps, roughness 0.55, metalness 0.24, environment intensity 1.0, normal scale 0.6. Environment map reflections, no puddles, no planar reflection, no lamp or neon streaks. Fog density 0.00058 (0.00075 mobile). | `src/sfworld.js`, `src/renderfx.js` |
| Car lights | Two spot lights per player car: angle 0.5 rad, distance 80 m, penumbra 0.85, decay 1.15. `attachHeadlights` starts at intensity 210, then `applyDaylight` sets child spot lights to 500 at night and 70 in day. Plus a 2.2 intensity fill point light. No visible cone mesh. Tail lamps brighten from 0.55 to 1.9 when braking. | `src/playbase.js`, `src/main.js` |
| Post look | ACES tone mapping, selective bloom for emissive layer-1 objects, GTAO, SMAA, vignette, chromatic aberration, dither, radial speed blur. Quality profiles Low / Medium / High with DPR caps 1.0 / 1.5 / 2.0, shadows 1024 / 2048 / 2048, bloom and AO on or off. | `src/renderfx.js` |

What is missing compared with the three target games: the city is detailed at rest but still at speed. Pedestrians do not move. Traffic does not react. Buildings have no close-range street-level detail such as awnings, bay windows, fire escapes, cornices or roof tanks. The wet road looks wet from the environment map, but it does not show the long vertical sign and lamp reflections that define a rainy night street. Headlights light the road but are invisible in fog. There are no parked cars, no cross traffic at junctions and no traffic signals.

### 7.2 Target: cheap life first, then depth

**1. Wet street streak reflections.** The highest return for the night look. Start with additive streak quads, not a reflection camera:

- For each lamp, neon sign, shop sign and bright tail-light emitter within about 120 m, place a thin vertical-in-world streak on the road surface, facing the camera. Length 6-18 m toward the viewer, width 0.6-1.4 m, opacity 0.12-0.35, colour from the emitter. Fade with distance and road roughness.
- Batch them into one instanced mesh and update only positions and opacities near the player. The SIGGRAPH 2006 ToyShop work renders all reflector proxies in one draw call; a browser version can use one instanced quad batch.
- Add puddles with a tiling procedural mask mixed into the road roughness: wet asphalt around 0.45-0.55 and puddles around 0.05-0.12. Raise `envMapIntensity` and add a slight normal flattening inside puddles. This makes lamps and neon produce bright pools without new lights.
- If frame time allows, a half-resolution planar reflection pass limited to bright emitters is the next step. Tatarchuk's demo used a half-back-buffer reflection buffer and a separate quarter-sized one for rooftop reflections, with vertical-only blur to create streaks. That is a proven technique, not a browser budget; keep it optional at High quality.

**2. Headlight presence.** Keep the two spot lights but add a cheap visible cone: an additive, depth-softened cone or two crossed planes, about 18-25 m long and 30-40 deg half angle, opacity 0.03-0.07, only at night or in fog. Add a warm streak on the road ahead. On traffic cars within 60 m, add a small emissive ground quad for tail and head lamps; do not give every traffic car a real light. Current six dynamic lamps are already the main lighting cost.

**3. Traffic that reacts.** A simple car-following model closes most of the gap:

```
desiredGap = 2.0 + 1.7 * speed
if frontCarDistance < desiredGap: brake at up to 4.5 m/s squared
if blocked and side gap > 2.6 m: change lane offset over 1.2 s
```

Spawn 24-32 traffic cars within 350 m in races instead of 4-16 across the whole route, then despawn beyond 420 m. Keep full following and collision only within 80 m; cars 80-250 m out can just follow the edge without avoidance. This mirrors how Driver San Francisco used three AI levels of detail and a separate simulation level of detail, updated paths about once per second, while still claiming thousands of vehicles. For a single browser tab, 24-32 nearby cars is a realistic first target. Add 6-10 parked cars at kerbs, with no AI, as static geometry. They add density cheaply.

**4. Pedestrians that walk.** Do not build a skinned crowd. Use the current instanced bodies and add 24-40 walkers within 40 m of the player, each moving along a sidewalk tangent at 1.1-1.5 m/s and wrapping or turning at the next corner. Only 8-12 need to be within 12 m. Four to six simple poses or a small shader bob is enough at night. The Assassin's Creed Unity crowd talk is the useful budget lesson: it used three AI levels, with full agents under 12 m capped at 40, puppet agents from 12-40 m, and low-res agents beyond 40 m. CPU cost per agent was roughly 25 microseconds low-res, 150 microseconds puppet and 0.5-5 ms autonomous, a ratio of about 100:1. A browser cannot afford the full top tier for a crowd; it can afford a few dozen simple walkers.

Decide what happens when a car hits a pedestrian. Current pedestrians have no colliders, so cars pass through them. For a street-racing game, avoid detailed gore: make walkers near the road edge step back or dive away when a car is on a collision course, and keep them off the traffic lanes. That preserves the fantasy and avoids adding a new failure mode to every race.

**5. Building detail at speed.** Add instanced street-level props only within about 150 m: awnings in three colours, bay-window boxes, fire-escape frames, cornice strips and a few rooftop water tanks. Use one InstancedMesh per prop type, seeded from the existing building list. This gives more visible variety per draw call than raising texture resolution. The lesson from the Cyberpunk 2077 shadow paper is to control how many meshes enter each batch and when distant maps refresh; the paper describes up to four cascaded plus four distant shadow cascades, the last covering the 256 km2 map and refreshing every few seconds, and 12 baked time-of-day visibility samples. SF Underground does not need that scale, but the same discipline applies: keep the six main city meshes and add instanced detail, not thousands of individual objects.

**6. Night gameplay readability.** A denser, darker city can hide the route. Keep the current arrow, gate beam, road chevrons and glowing minimap strong. If streak reflections and puddles get bright, reduce bloom strength before reducing route markers. On Low quality, keep streaks and speed lines; drop planar reflections, AO and real point-light count first.

### Sources checked

- **Chris Jenner and Sergio Ocio Barriales, "The AI of Driver San Francisco", Game AI Pro 3, CRC Press, 2017, chapter 17.** https://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter17_The_AI_of_Driver_San_Francisco.pdf - three AI levels of detail, separate simulation LOD, paths updated about every second, spread across threads and frames, 60 fps target, thousands of vehicles, corner-speed propagation example 70 mph / 30 mph / 50 mph.
- **François Cournoyer and Antoine Fortier, "Massive Crowd on ACU: AI Recycling", GDC 2015 slides.** https://media.gdcvault.com/gdc2015/presentations/Cournoyer_Francois_Massive_Crowd_On_ACU.pdf - full agents under 12 m with max 40, puppet 12-40 m, low-res beyond 40 m with no entity; about 2,000 polygons and 11 bones low-res versus up to 20,000 polygons and 300 bones full; CPU 25 microseconds, 150 microseconds and 0.5-5 ms per agent; 160 spawned and 90 active pool. The PDF has no printed date; GDC 2015 comes from the GDC Vault file path.
- **Natalya Tatarchuk, "Artist-Directable Real-Time Rain Rendering in City Environments", SIGGRAPH 2006 course chapter.** https://advances.realtimerendering.com/s2006/Chapter3-Artist-Directable_Real-Time_Rain_Rendering_in_City_Environments.pdf - view-dependent streaky reflections from lamps, signs and car lights; half-size reflection buffer plus quarter-size rooftop buffer; vertical-only streak blur; all reflector proxies in one draw call.
- **Bartłomiej Dybisz and Michał Witanowski, "Shadows Optimizations in Cyberpunk 2077", SIGGRAPH 2021 Talks.** https://history.siggraph.org/wp-content/uploads/2022/06/2021-Talks-Dybisz_Shadows-Optimizations-in-Cyberpunk-2077.pdf - up to 4 cascaded and 4 distant shadow cascades, each 4 times larger, last covering the 256 km2 map; distant shadows refreshed every few seconds; per-batch mesh and triangle limits; visibility baked at 12 times of day.

---

## 8. Audio design

### 8.1 What the code does now

`src/audio.js` builds the engine and effects from oscillators and noise buffers. There are no recorded engine samples.

| Layer | Current design | Missing feel |
| --- | --- | --- |
| Combustion engine | Six oscillators at ratios 1, 0.5, 1.5, 2, 3 and 0.25, through a `tanh` soft clipper and low-pass filter. Per-type frequency `f = base + rpm^1.12 * range + throttle * 8`. Base / range: I4 turbo 78 / 210, I6 turbo 64 / 185, V8 48 / 150, turbo V8 52 / 175, V12 42 / 138. Filter `260 + 1900*rpm + 900*throttle + 900*boost`. | Driven by a 0-1 pseudo-RPM from speed bands, while the HUD needle uses overall speed. Engine pitch drops on each shift and the needle does not. No idle, limiter, shift cut, overrun, load transition or individual cylinder character. |
| EV | Three sine / triangle / saw oscillators; main whine `170 + rpm^1.35 * 2350 + throttle * 120`, upper partials at 2.02x and 3.35x; band-pass 700-4,400 Hz. | Wrong pseudo gear changes; no regen or motor load layer. |
| Turbo | Sine whistle `1800 + rpm * 3600 + 900 * boost`; gain follows rpm and boost. | Blow-off only on shifts. No spool-down or lift-off blow-off. |
| Tyres | One band-pass noise layer at 1,750 Hz, Q 4.5. Level `= clamp((|vL| - 2.4) / 6.2, 0, 1) + 0.35` while handbrake is held above 4 m/s, clamped to 1. Max gain 0.34. | One sound for scrub and full slide. No howl before squeal, no surface or load change, no wheel-local pan. |
| Wind and boost | One band-pass noise layer at 1,100 Hz, gain up to 0.38, frequency 800-2,000 Hz; only active on nitro. | No speed wind or road noise off boost. |
| Crash | Low-pass noise burst 1,100 Hz, band-pass 3,200 Hz, sine thud falling 95 to 38 Hz. Triggered above 4.5 m/s hit speed, 0.14 s cooldown. | Same sound for every wall, traffic car and rival; no side pan or material change. |
| Other | Countdown beeps, checkpoint chime, cash, click, win and lose jingle. Five procedural music tracks. Overrun crackle is mentioned in the README, but no crackle routine exists in the current `src/audio.js`; only `blowoff()` on shifts is wired. | No limiter stutter, no lift-off pop, no rival or traffic engine pass-by, no horn, no kerb or landing thump. |

### 8.2 Target audio

**Engine pitch from real RPM.** Once Section 3 adds real `rpm` and gears, drive the synth from it. The four-stroke firing frequency is `(rpm / 60) * (cylinders / 2)`. At 3,000 rpm that is 100 Hz for an I4, 150 Hz for an I6, 200 Hz for a V8 and 300 Hz for a V12. Use that as the root of the oscillator stack and scale the upper partials by engine type rather than tuning six arbitrary ratios. Use throttle as load and add an off-load layer when throttle is below 10%. Forza's GDC slides list EngineRPM, Torque, Throttle, Boost and TransmissionRPM as exposed audio parameters; the engine sound should follow those, not just speed.

**Shift, limiter and overrun.** Add these as small scheduled events on top of the continuous engine:

- Up-shift: 0.10-0.16 s of engine gain and high-frequency cut, then a new RPM pitch. With a turbo, add the existing blow-off at the moment of the cut.
- Down-shift: 0.06-0.10 s throttle blip upward, then settle. This is the "gear-shift blip" cheap win.
- Limiter: square-rate gain gating at about 12-16 Hz while RPM is held at the cut, with a small ignition pop. Use the same state as the physics limiter.
- Overrun: on throttle lift above 0.65 RPM fraction, schedule 3-6 short pops per second for up to 0.6 s on high-power or tuned exhaust cars. Keep gain low and random so it does not become a machine gun.

**Tyre howl and squeal from slip angle.** Replace the single `|vL|` level with two layers driven by drift angle `beta`:

```
howl   = clamp((beta - 0.08) / 0.10, 0, 1)      about 4.6 to 10.3 deg
squeal = clamp((beta - 0.16) / 0.22, 0, 1)      about 9.2 to 21.8 deg
handbrake adds up to +0.25 to squeal when speed > 4 m/s
wheelspin adds howl when rear slip ratio > 0.15
```

Keep howl as the current band-pass noise around 1,750 Hz at low gain, and make squeal a second band-pass layer around 2,400-3,200 Hz with a slight tremor from 6-9 Hz. Forza's audio talk describes howling as the tyre approaches peak grip and screeching as it goes past peak, with intensity rising with slide; it calls the multi-state traction system the most expensive audio system in that game. Two layers driven by slip angle give most of the feel for very little code. Add a low rumble layer for gentle scrub on wet roads.

**Speed wind and road noise.** Add a continuous noise bed, separate from nitro. Gain from about 0.02 at rest to 0.10 at top speed, with a low-pass or band-pass whose centre rises from about 500 Hz at 60 km/h to 2,200 Hz at 300 km/h. Duck it by 3-4 dB while nitro adds its own higher wind layer so the two do not sum to noise.

**Rival and traffic pass-by.** At most 3 rivals and 4-6 nearby traffic cars need audible engines. Give each a panner or simple stereo pan and distance gain:

```
gain = clamp(6 / (6 + distance), 0, 1)^1.4
pan  = clamp(lateralOffset / 8, -1, 1)
pitch = clamp(1 - closingSpeed / 343, 0.85, 1.15)
```

Use distance in metres and closing speed in m/s; positive closing means the source approaches and pitch rises. This is a simple substitute for a full Doppler node, which some browsers implement inconsistently. Cut a car to zero beyond 90 m. Hearing a rival's engine rise behind you before a pass is one of the biggest atmosphere wins in a racing game.

**Crashes, kerbs, surfaces and air.** Pan and layer crash sounds: wall scrapes are bright noise, car-to-car contact has a metal click plus low thump, and size scales with normal impact speed. Add a repeating low thump of 35-55 Hz with noise when the car is within about 0.8 m of the road edge at speed, gated by speed so parked cars do not rumble. Add a landing thump and suspension creak after airtime. None of these need new audio files; they follow the existing noise and sine pattern.

**Samples later.** If recorded loops are added in a future phase, keep the proven rules: loops every 500 rpm, 250 rpm spacing below about 2,500 rpm, crossfades of 250 rpm and 125 rpm, at least four seconds per loop, separate idle and off-load layers, and align audio rpm with physics rpm. Forza's 2007 slides also describe two gear-whine sources, one tied to engine rpm and one to transmission rpm, and warn that recording real traction states is expensive. For a `file://` browser game, procedural layers plus a handful of CC0 samples is more practical than a large multi-perspective loop set. Check any sample licence before adding it.

### Sources checked

- **Greg Shaw and Mike Caviezel, "Forza Motorsport 2: Advanced Audio Techniques for Racing Games", GDC 2007 slides.** https://media.gdcvault.com/gdc07/slides/S3852i1.pdf - engine RPM from fundamental frequency and cylinder count, exposed physics parameters, gear whine from engine and transmission RPM, turbo 50,000-100,000 rpm, howl near peak grip and screech past it, multiple traction loops and collision layering.
- **Arto Koivisto, "Loop-Based Car Engine Design with Wwise, Part 1", Audiokinetic Blog, 12 August 2021.** https://www.audiokinetic.com/en/blog/loop-based-car-engine-design-with-wwise-part-1 - `(rpm / 60) * (cylinders / 2)`, on-load / off-load / neutral states, 1,000-1,500 rpm spacing, at least four seconds per loop, pitch flattening under 3 semitones.
- **Mike Caviezel, "Integrating Interactive Car Engine Sounds in Games", BOOM Library, 19 January 2026.** https://www.boomlibrary.com/blog/the-car-engine-sound-primer-mike-caviezel/ - samples every 500 rpm and every 250 rpm at low rpm, 250 / 125 rpm crossfades, 600-850 rpm idle, 3-5 s idle loop, doubling rpm is an octave, off-throttle layers, audio rpm must match physics rpm.

---

## 9. Do next: five sessions, in order

Each item is sized for one focused work session on the current files. Do them in this order.

### 1. Powertrain feel: real RPM, shifts, limiter, engine braking, launch revs

**Files:** `src/data.js`, `src/playbase.js`, `src/main.js`, `src/audio.js`.

Add per-car gear-top speeds and a redline. Replace the speed-band gear in `updateHUD` with a real `player.rpm` and `player.gear` from `stepPlayer`. Add a 0.15 s torque cut on upshift, a 0.06 s limiter cut, off-throttle engine braking, and countdown revs with a simple launch window. Feed that same RPM to `audio.updateEngine` and `drawTacho` so the tacho and engine sound stop disagreeing. Keep the existing turbo blow-off on shift.

**Why first:** it changes every straight and every corner exit, and it creates the state that audio, HUD, launch and later drivetrain work all need. It is also contained: no world or AI changes.

### 2. Grip and drift slice

**Files:** `src/playbase.js`, `src/fun.js`, `src/main.js`.

Replace the handbrake's old loose yaw formula and `grip = 1.3` switch with a rear-grip multiplier of about 0.45-0.60 and throttle-controlled rear slip. Add per-axle slip forces and a grip ceiling so cornering is set by grip, not only the 2.4 yaw cap. Change drift scoring in `fun.js` to use drift angle and distance, with a spin forfeit, and add tyre smoke using the existing `Sparks` pattern. Keep stability assist on by default.

**Why second:** the car is the main character. Every later change (AI, drift events, speed cues, tyre audio) reads better once steering and slides obey a grip limit. With item 1 it covers the top two gaps, so it cannot wait.

### 3. Speed sensation and driver audio

**Files:** `src/play.js` (camera), `src/main.js` (FOV/blur/lines state), `src/renderfx.js` (blur curve), `src/audio.js`.

Apply the FOV formula `62 + 16 * sf^1.5 + 5 * boost`. Start radial blur at 30% of top speed. Fade in CSS speed lines above 78% of top. Add an upshift camera and FOV kick. Switch engine audio from the per-band pseudo-RPM to the real RPM from item 1. Split tyre sound into howl and squeal from slip angle. Add speed wind and road noise. Cap FOV at 85 deg.

**Why third:** it is cheap, highly visible and depends on the real RPM and slip values from items 1 and 2. It makes the new powertrain and grip feel faster without changing the physics again.

### 4. Fair AI catch-up, lane offsets and traffic avoidance

**Files:** `src/play.js` (`updateRival`, `makeRival`, `collideCars`), `src/data.js` (rival and sprint factors, optional per-event grid).

Use each rival car's own top speed. Replace the two-step rubber band with the dead-zone curve in Section 5, faded by route progress. Add a lateral target offset, traffic scanning and braking, and one defensive move with a 4 s cooldown. Add rivals to the traffic scan before adding blocking.

**Why fourth:** AI tuning should follow the player handling change. Otherwise rivals will be tuned against the old rail-like car and will feel wrong after item 2. It touches one main file and is easy to test event by event with `window.__sfu`.

### 5. Night look starter: road streaks, puddles, headlight cones

**Files:** `src/sfworld.js` (road material and streak batch), `src/playbase.js` (headlight cone), `src/renderfx.js` (bloom balance if needed).

Add one instanced batch of additive streak quads under lamps and bright signs within 120 m. Add a tiling puddle roughness mask to the road material. Add an additive cone mesh to `attachHeadlights`, visible at night only. Do not add a planar reflection camera in this session.

**Why fifth:** it is the first visual step toward the wet-neon night target and is independent of the physics work. Putting it fifth keeps the first four sessions focused on how the car and race feel. Moving pedestrians, denser traffic and building props are the next world session. The payout and card-economy fix in Section 6 is the first non-visual follow-up.

---

## 10. Cheap wins

Small changes that add feel for little code. Costs are rough: S is under about 30 lines or one data table, M is one focused session.

| Win | Smallest implementation | Cost |
| --- | --- | --- |
| Camera FOV at speed | Replace the flat FOV target in `updateRaceCamera` with the curve in Section 4. | S |
| Speed lines before nitro | Drive the existing `#speedlines` class from `sf` above 0.78, not only `boosting`. | S |
| Earlier radial blur | Change the 0.38 start in the `fxBlur` line in `main.js` to 0.30 and soften the curve. | S |
| Speed shake without crashes | Add two low-frequency sine offsets that grow with `sf^2`, plus a short kick on upshift and nitro start. | S |
| Gear-shift blip | On a downshift, raise engine pitch for 0.08 s; on an upshift, cut engine gain for 0.10-0.15 s. | S |
| Blow-off on lift | Reuse `audio.blowoff()` when throttle drops above 0.5 rpm on a turbo car, not only on shifts. | S |
| Engine braking | Add a small negative force off throttle that scales with the current gear. | S |
| Rev build at the countdown | Let throttle raise the launch rpm value during countdown; show a simple green window on the tacho. | S |
| Shift light | Flash the tacho or HUD gear number when RPM reaches 94% of the current gear's shift point. | S |
| Tyre howl vs squeal | Split the single `setScreech` level into howl and squeal from drift angle, with two band-pass gains. | S |
| Drift smoke | Reuse `Sparks` with grey, larger, slower particles at the rear wheels when drift angle is above 10 deg. | S |
| Kerb rumble | `onStreet` tests distance to the centreline against road half-width + 3.2 m sidewalk + margin. Call it with margin around -2.4 to -3.0 to detect a car at or just inside the kerb, then add a 35-55 Hz noise thump and light shake. | M |
| Brake dive and squat | Add a damped visual pitch of 1-2.5 deg to `syncCar` from longitudinal acceleration. | S |
| Headlight cone | Add a soft additive cone mesh, 20 m long, opacity 0.04-0.07, as a child of the car and visible only at night. | S |
| Wet neon streaks | One instanced batch of additive road quads under lamps and shop signs; fade with distance. | M |
| Puddle roughness | Mix a procedural mask into road roughness, 0.45-0.55 wet road and 0.05-0.12 puddles. | M |
| Rival engine pass-by | Give the one nearest rival a distance gain, stereo pan and small pitch offset from closing speed. | M |
| Wind and road bed | Add one noise layer with gain and band-pass frequency tied to speed, separate from nitro. | S |
| Limiter stutter | Gate engine gain at 12-16 Hz while RPM is held at the redline. | S |
| Clearer car lights | Brighten brake lamps a little more, add small ground glow quads under traffic cars within 60 m, and keep bloom selective. | S |

---

## 11. What this review did not verify

- **No runtime test.** Nothing here was driven in a browser. Numbers come from reading the source at `28f7898`, deriving formulas in Node, and comparing with the cited sources. Frame rate, input feel and visual balance need a playtest. In particular, the new grip, score and balance numbers are proposed starting points.
- **Inactive HUD.** `src/hud.js` was found to be unimported and pointed at missing DOM ids, but the game was not booted to watch it do nothing. The live HUD in `src/main.js` is the one described. PR #1 made `updateHUD` run every frame in every mode (including paused); this was read from source, not watched.
- **World counts.** Raw road ways (10,409) and names (1,454) were counted from `src/sfdata.js`. The count after `sfWays()` clipping was not measured. Building count (about 87,490) and instanced prop count (about 54,000) come from the repository's README and PLAN and were not re-counted at runtime. The 656 healed connector count is also from PLAN.
- **Target-game internals.** No primary source was found that exposes the internal tuning of Need for Speed Underground 2, Need for Speed Heat or Forza Horizon 5. Those names describe the intended mood and targets only. The verified sources cover other racing games, simulators, academic studies and developer talks. Where a claim is about those sources, it is stated with the source.
- **Some tuning values have no verified primary source.** No reliable public number was found for arcade shift duration, launch-control windows or nitrous ramp curves. Values such as 0.12-0.18 s shift time, 0.55-0.70 launch rpm and a 0.2 s boost ramp are recommendations to test, not measured facts.
- **Source caveats.** Zuvich's GDC 2000 year comes from a secondary citation; the PDF itself only shows the author. AC Garage and VDrift are undated. The Game AI Pro chapters 42 and 38 cite the 2013 book, while the hosted PDFs carry 2015 timestamps. The Assassin's Creed Unity crowd deck has no printed date; GDC 2015 comes from the GDC Vault path. The GDC 2007 Forza and GDC 2016 Hot Pursuit slides are identified by event and file metadata. All URLs were opened on 20 December 2026.
- **Not checked:** live GPU frame time with the new effects, mobile touch feel, browser audio latency, licence status of future recorded samples, and whether the current GLB car models cover every car in `CARS`.

## 12. Decisions needed from the owner

- **Handling target:** arcade grip with hidden assists, or a sim-cade model where the player can spin by lifting mid-corner? Current normal full lock at handling 8 is near 0.5 g. Should that stay, or rise toward 0.8 g while the steering slider covers 0.5-1.5? The answer sets how strong stability assist is.
- **Upgrade cards:** keep them as permanent free upgrades, make them temporary race picks, or restrict them to free roam? The current card-per-odd-gate rule makes cash prizes secondary.
- **Progress gates:** should all 14 street races stay open from the start, or should a chapter or respect requirement gate them?
- **Scope of night look:** is a half-resolution planar reflection pass acceptable at High quality, or should the game stay with fake streak quads only to protect the `file://` and low-end budget?
- **Pedestrian and traffic behaviour:** are simple, family-friendly pedestrian reactions enough, or do pedestrians stay static background until a later phase?

