// SF Underground - game data: cars, mods, routes, rivals, events.
import { SF_ROUTES } from './sfdata.js';
import { ROUTE_PTS_FIX } from './routefix.js';

// Road grid lines: R(i) = -605 + 110*i for i = 0..11 (x = east, z = south, north is -z)
export const R = (i) => -605 + 110 * i;

export const START_CASH = 6500;

// ---------------------------------------------------------------- Cars
export const CARS = [
  {
    id: 'kite', name: 'HOT HATCHBACK', short: 'HOT HATCH', plate: 'HATCH 73', sourceModel: 'Hot Hatchback', klass: 'Hot Hatch · 2.0 Turbo I4', style: 'hatch', eng: 'i4t', price: 0,
    blurb: 'Pearl white, a big wing and a chassis that loves a tight corner. Every legend starts somewhere.',
    stats: { top: 205, accel: 9.2, handling: 7.7 },
    defaultPaint: '#e8ecf2',
  },
  {
    id: 'kaze', name: 'REAR-ENGINE SPORTS COUPE', short: 'SPORTS COUPE', plate: 'SPORT 24', sourceModel: 'Rear-Engine Sports Coupe', klass: 'JDM Coupe · 3.0 Turbo I6', style: 'coupe', eng: 'i6t', price: 14500,
    blurb: 'Rear-engine sports coupe with a cult following in the Sunset.',
    stats: { top: 240, accel: 10.8, handling: 8.5 },
    defaultPaint: '#1550e8',
  },
  {
    id: 'bayline', name: 'MUSCLE COUPE', short: 'MUSCLE COUPE', plate: 'MUSCLE 68', sourceModel: 'Muscle Coupe', klass: 'Fastback · 5.0 V8', style: 'fastback', eng: 'v8', price: 26000,
    blurb: 'Long hood, rear drive, and a V8 soundtrack of its own.',
    stats: { top: 262, accel: 11.8, handling: 8.7 },
    defaultPaint: '#ffb400',
  },
  {
    id: 'aurelia', name: 'SPORT SEDAN', short: 'SPORT SEDAN', plate: 'SEDAN 31', sourceModel: 'Sport Sedan', klass: 'Sport Sedan · 3.0 Twin-Turbo I6', style: 'sedan', eng: 'i6t', price: 39000,
    blurb: 'Grey, carbon roof, all-wheel grip and a brutal launch.',
    stats: { top: 286, accel: 12.8, handling: 9.7 },
    defaultPaint: '#7c8794',
  },
  {
    id: 'rivian', name: 'BOXY OFF-ROADER', short: 'OFF-ROADER', plate: 'OFFRD 22', sourceModel: 'Boxy Off-Roader', klass: 'Electric Pickup · Quad Motor', style: 'suv', eng: 'ev', price: 54000,
    blurb: 'Boxy off-roader with room for the whole crew. Built for any road you throw at it.',
    stats: { top: 205, accel: 14.6, handling: 8.0 },
    defaultPaint: '#3d5a45',
  },
  {
    id: 'vortex', name: 'GRAND TOURER', short: 'GRAND TOURER', plate: 'TOURER 12', sourceModel: 'Grand Tourer', klass: 'Grand Tourer · 5.2 V12', style: 'muscle', eng: 'v12', price: 56000,
    blurb: 'Twelve cylinders under a long bonnet. Zero apologies. Burnouts included.',
    stats: { top: 308, accel: 14.0, handling: 8.9 },
    defaultPaint: '#d3121f',
  },
  {
    id: 'tesla', name: 'ELECTRIC FASTBACK', short: 'ELEC FASTBACK', plate: 'VOLT 90', sourceModel: 'Electric Fastback', klass: 'Electric Sedan · Tri Motor', style: 'sedan', eng: 'ev', price: 62000,
    blurb: 'Electric fastback with instant torque and a whine that builds like a jet. Quiet, then violent.',
    stats: { top: 322, accel: 16.4, handling: 9.3 },
    defaultPaint: '#0b0d12',
  },
  {
    id: 'phantom', name: 'LAMBORGHINI AVENTADOR SVJ', short: 'AVENTADOR SVJ', plate: 'SVJ 63', sourceModel: 'Lamborghini Aventador SVJ', klass: 'Supercar · 6.5 V12', style: 'super', eng: 'v12', price: 98000,
    blurb: 'The top of the food chain. Naturally aspirated V12, scissor doors, mean.',
    stats: { top: 350, accel: 16.0, handling: 10.7 },
    defaultPaint: '#0b0d12',
  },
  {
    id: 'ferrari', name: 'MID-ENGINE SUPERCAR', short: 'MID-ENGINE SUPER', plate: 'MID 8', sourceModel: 'Mid-Engine Supercar', klass: 'Supercar · 3.9 Twin-Turbo V8', style: 'super', eng: 'v8t', price: 112000,
    blurb: 'Rosso red, mid-engine balance and a wail up to 8,000 rpm.',
    stats: { top: 340, accel: 16.8, handling: 11.0 },
    defaultPaint: '#d3121f',
  },
];
export const CAR_BY_ID = Object.fromEntries(CARS.map((c) => [c.id, c]));

// ---------------------------------------------------------------- Mods
export const PAINTS = [
  { id: 'black', name: 'Midnight', hex: '#0b0d12', cost: 0 },
  { id: 'white', name: 'Pearl', hex: '#e8ecf2', cost: 0 },
  { id: 'gunmetal', name: 'Gunmetal', hex: '#3a4150', cost: 0 },
  { id: 'rosso', name: 'Rosso', hex: '#d3121f', cost: 0 },
  { id: 'cobalt', name: 'Cobalt', hex: '#1550e8', cost: 0 },
  { id: 'sunburst', name: 'Sunburst', hex: '#ffb400', cost: 0 },
  { id: 'mint', name: 'Mint', hex: '#35d6a4', cost: 0 },
  { id: 'storm', name: 'Storm', hex: '#7c8794', cost: 0 },
  { id: 'candy', name: 'Candy Purple', hex: '#7b2cff', cost: 400 },
  { id: 'acid', name: 'Acid Lime', hex: '#b6ff1a', cost: 400 },
  { id: 'chrome', name: 'Chrome Blue', hex: '#3ea6ff', cost: 400 },
  { id: 'coral', name: 'Sunset Coral', hex: '#ff5e3a', cost: 400 },
  { id: 'rose', name: 'Rose Gold', hex: '#e8a08a', cost: 400 },
  { id: 'midnight', name: 'Deep Navy', hex: '#1c2a45', cost: 400 },
];

export const FINISHES = [
  { id: 0, name: 'Gloss', cost: 0, metal: 0.25, rough: 0.28, clear: 1 },
  { id: 1, name: 'Metallic', cost: 250, metal: 0.85, rough: 0.3, clear: 1 },
  { id: 2, name: 'Matte', cost: 250, metal: 0.1, rough: 0.82, clear: 0 },
  { id: 3, name: 'Chrome', cost: 650, metal: 1.0, rough: 0.06, clear: 1 },
];

export const NEON_COLORS = [
  { id: 'cyan', name: 'Cyan', hex: '#00e5ff' },
  { id: 'magenta', name: 'Magenta', hex: '#ff2bd6' },
  { id: 'lime', name: 'Lime', hex: '#9dff00' },
  { id: 'amber', name: 'Amber', hex: '#ff9d00' },
  { id: 'violet', name: 'Violet', hex: '#8a5cff' },
  { id: 'red', name: 'Red', hex: '#ff1f4b' },
  { id: 'white', name: 'Ice', hex: '#bfefff' },
];

export const NEON_COST = 400;

// Each option: id, name, cost, req (respect needed), and stat deltas.
export const MOD_CATS = [
  {
    key: 'engine', label: 'Engine', options: [
      { id: 0, name: 'Stock', cost: 0, top: 0, acc: 0 },
      { id: 1, name: 'Stage 1', cost: 1600, top: 12, acc: 0.9 },
      { id: 2, name: 'Stage 2', cost: 3400, top: 22, acc: 1.8, req: 250 },
      { id: 3, name: 'Stage 3', cost: 6800, top: 34, acc: 2.8, req: 600 },
    ],
  },
  {
    key: 'turbo', label: 'Turbo', options: [
      { id: 0, name: 'None', cost: 0, top: 0, acc: 0 },
      { id: 1, name: 'Single Turbo', cost: 2600, top: 12, acc: 1.3 },
      { id: 2, name: 'Big Turbo', cost: 5600, top: 22, acc: 2.5, req: 450, needs: { engine: 2 } },
    ],
  },
  {
    key: 'nitrous', label: 'Nitrous', options: [
      { id: 0, name: 'Street Boost', cost: 0, boost: 0, time: 0 },
      { id: 1, name: '50 Shot', cost: 1200, boost: 0.2, time: 0.8 },
      { id: 2, name: '100 Shot', cost: 2400, boost: 0.36, time: 1.4, req: 200 },
      { id: 3, name: '150 Shot', cost: 4200, boost: 0.55, time: 2.1, req: 500, needs: { engine: 2 } },
    ],
  },
  {
    key: 'exhaust', label: 'Exhaust', options: [
      { id: 0, name: 'Stock', cost: 0, top: 0, acc: 0 },
      { id: 1, name: 'Sport', cost: 650, top: 4, acc: 0.5 },
      { id: 2, name: 'Titanium', cost: 1500, top: 7, acc: 1.0, req: 150 },
    ],
  },
  {
    key: 'rims', label: 'Rims', options: [
      { id: 0, name: 'Stock', cost: 0, hnd: 0 },
      { id: 1, name: 'Tuner 5', cost: 450, hnd: 0.2 },
      { id: 2, name: 'Deep Dish', cost: 850, hnd: 0.35 },
      { id: 3, name: 'Carbon Forged', cost: 1700, hnd: 0.55, req: 200 },
    ],
  },
  {
    key: 'spoiler', label: 'Spoiler', options: [
      { id: 0, name: 'None', cost: 0, hnd: 0, top: 0 },
      { id: 1, name: 'Ducktail', cost: 500, hnd: 0.3, top: 0 },
      { id: 2, name: 'Street Wing', cost: 1000, hnd: 0.5, top: 3 },
      { id: 3, name: 'GT Wing', cost: 1900, hnd: 0.8, top: 6, req: 150 },
    ],
  },
  {
    key: 'kit', label: 'Body Kit', options: [
      { id: 0, name: 'Stock', cost: 0, hnd: 0 },
      { id: 1, name: 'Street Kit', cost: 1300, hnd: 0.35 },
      { id: 2, name: 'Widebody', cost: 3100, hnd: 0.7, req: 300 },
    ],
  },
  {
    key: 'tint', label: 'Window Tint', options: [
      { id: 0, name: 'Clear', cost: 0 },
      { id: 1, name: 'Light', cost: 160 },
      { id: 2, name: 'Dark', cost: 320 },
      { id: 3, name: 'Limo', cost: 520 },
    ],
  },
];
export const MOD_BY_KEY = Object.fromEntries(MOD_CATS.map((c) => [c.key, c]));

export function defaultMods(paintHex) {
  const paint = PAINTS.find((p) => p.hex.toLowerCase() === String(paintHex).toLowerCase());
  return {
    paint: paint ? paint.id : 'white', finish: 0, rims: 0, spoiler: 0, kit: 0,
    neon: null, tint: 1, exhaust: 0, engine: 0, turbo: 0, nitrous: 0,
  };
}

export function paintOf(mods) {
  return PAINTS.find((p) => p.id === mods.paint) || PAINTS[1];
}

export function computeStats(car, mods) {
  let top = car.stats.top, acc = car.stats.accel, hnd = car.stats.handling;
  let boost = 0.1, time = 2.2;
  for (const cat of MOD_CATS) {
    const opt = cat.options.find((o) => o.id === mods[cat.key]) || cat.options[0];
    top += opt.top || 0; acc += opt.acc || 0; hnd += opt.hnd || 0;
    if (cat.key === 'nitrous') { boost = 0.1 + (opt.boost || 0); time = 2.2 + (opt.time || 0); }
  }
  return {
    topSpeed: Math.round(top), accel: +acc.toFixed(2), handling: +hnd.toFixed(2),
    nitrousPower: 1 + boost, boostTime: +time.toFixed(2),
  };
}

// ---------------------------------------------------------------- Ranks
export const RANKS = [
  { at: 0, name: 'NOBODY' },
  { at: 100, name: 'ROOKIE' },
  { at: 350, name: 'LOCAL' },
  { at: 800, name: 'CONTENDER' },
  { at: 1500, name: 'STREET KING' },
  { at: 2600, name: 'BAY LEGEND' },
];
export function rankOf(respect) {
  let r = RANKS[0];
  for (const x of RANKS) if (respect >= x.at) r = x;
  return r.name;
}

// ---------------------------------------------------------------- Routes (real San Francisco streets, baked from OpenStreetMap)
// Map data (c) OpenStreetMap contributors, ODbL 1.0. Each route follows the named streets listed in SF_ROUTES[id].streets.
const ROUTE_MUSIC = {
  embarcadero: 'chase', market: 'rush', chinatown: 'hype', lombard: 'hype', mission: 'rush', soma: 'chase', haight: 'fogline',
  twinpeaks: 'finale', greathighway: 'finale', marina: 'fogline', baybridge: 'chase', goldengate: 'finale', northbeach: 'hype', sunset: 'rush',
};
const ROUTE_TRAFFIC = { market: 16, embarcadero: 15, baybridge: 8, goldengate: 8, greathighway: 6, twinpeaks: 4, soma: 14, mission: 12, sunset: 8, haight: 8 };
export const ROUTES = {};
for (const id in SF_ROUTES) {
  const r = SF_ROUTES[id];
  // the Embarcadero Run starts at the Ferry Building and heads north along the piers
  const base = ROUTE_PTS_FIX[id] || r.pts;
  const pts = id === 'embarcadero' ? base.slice().reverse() : base;
  let len = 0; for (let i = 0; i < pts.length - 1; i++) len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  ROUTES[id] = { pts, streets: r.streets.filter((s) => s && !/^unnamed/i.test(s)), len: Math.round(len), spacing: Math.max(190, Math.min(340, Math.round(len / 9))), traffic: ROUTE_TRAFFIC[id] || 10, music: ROUTE_MUSIC[id] || 'rush' };
}

// ---------------------------------------------------------------- Race series: 14 named SF routes grouped by area
export const SF_AREAS = ['Waterfront', 'Downtown', 'Hills & North', 'Mission & Castro', 'West Side'];

// tip = which car or upgrade suits this route (shown on the race card)
export const SPRINTS = [
  {
    id: 'spr_embarcadero', name: 'Embarcadero Run', area: 'Waterfront', timeOfDay: 'noon', route: 'embarcadero',
    desc: 'Wide waterfront boulevard: past the Ferry Building and the piers to Fisherman\'s Wharf.',
    tip: 'Top speed route: bring a turbo or a Stage 2 engine.', prize: 3400, respect: 110,
    ai: [{ name: 'Vega', car: 'kaze', f: 0.84, paint: '#00e5ff' }, { name: 'Rico', car: 'bayline', f: 0.885, paint: '#ffb400' }, { name: 'Nyx', car: 'aurelia', f: 0.915, paint: '#ff2bd6' }],
  },
  {
    id: 'spr_market', name: 'Market Street Sprint', area: 'Waterfront', timeOfDay: 'noon', route: 'market',
    desc: 'Castro to the Ferry Building down the real diagonal of Market Street.',
    tip: 'Long straights and tram tracks: nitrous and a high top speed win here.', prize: 4200, respect: 140,
    ai: [{ name: 'Mara', car: 'bayline', f: 0.87, paint: '#35d6a4' }, { name: 'Tito', car: 'aurelia', f: 0.915, paint: '#ff5e3a' }, { name: 'Blaze', car: 'vortex', f: 0.945, paint: '#e8ecf2' }],
  },
  {
    id: 'spr_soma', name: 'SoMa Circuit', area: 'Downtown', timeOfDay: 'noon', route: 'soma',
    desc: 'Folsom, Howard, 3rd and Townsend: a tight warehouse loop.',
    tip: 'Short block corners: handling, rims and the street wing help.', prize: 3800, respect: 130,
    ai: [{ name: 'Rook', car: 'kaze', f: 0.86, paint: '#8a5cff' }, { name: 'Echo', car: 'aurelia', f: 0.905, paint: '#ffe066' }],
  },
  {
    id: 'spr_baybridge', name: 'Bay Bridge Approach', area: 'Downtown', timeOfDay: 'dusk', route: 'baybridge',
    desc: 'SoMa onto the Bay Bridge and back under the LED lights.',
    tip: 'Flat and fast: turbo, nitrous and top speed.', prize: 6200, respect: 200,
    ai: [{ name: 'Static', car: 'vortex', f: 0.89, paint: '#20e3ff' }, { name: 'Nova', car: 'phantom', f: 0.94, paint: '#0b0d12' }],
  },
  {
    id: 'spr_chinatown', name: 'Chinatown Climb', area: 'Hills & North', timeOfDay: 'dusk', route: 'chinatown',
    desc: 'Dragon Gate up Grant Avenue and over to Nob Hill.',
    tip: 'Steep and narrow: acceleration and handling beat top speed.', prize: 4200, respect: 140,
    ai: [{ name: 'Suki', car: 'kaze', f: 0.86, paint: '#b6ff1a' }, { name: 'Onyx', car: 'vortex', f: 0.91, paint: '#8a5cff' }],
  },
  {
    id: 'spr_lombard', name: 'Lombard Loop', area: 'Hills & North', timeOfDay: 'dawn', route: 'lombard',
    desc: 'Russian Hill, the crooked block on Lombard Street and Hyde Street.',
    tip: 'Very tight hairpins: grip, handling and a short car such as the Hot Hatchback.', prize: 5000, respect: 170,
    ai: [{ name: 'Loop', car: 'kaze', f: 0.85, paint: '#ff7a1f' }, { name: 'Piper', car: 'aurelia', f: 0.9, paint: '#ffd23c' }],
  },
  {
    id: 'spr_twinpeaks', name: 'Twin Peaks Hillclimb', area: 'Hills & North', timeOfDay: 'dawn', route: 'twinpeaks',
    desc: 'Up Twin Peaks Boulevard to the lookout and back down to the Castro.',
    tip: 'Long climbs and steep hairpins: engine and handling upgrades.', prize: 7200, respect: 230,
    ai: [{ name: 'Crest', car: 'aurelia', f: 0.88, paint: '#bcdcff' }, { name: 'Wraith', car: 'phantom', f: 0.94, paint: '#2a2e3a' }],
  },
  {
    id: 'spr_marina', name: 'Marina and the Palace', area: 'Hills & North', timeOfDay: 'noon', route: 'marina',
    desc: 'Marina Green to Fort Mason and the Palace of Fine Arts and back.',
    tip: 'Flowing bends: a balanced car with the street kit.', prize: 4600, respect: 150,
    ai: [{ name: 'Mika', car: 'aurelia', f: 0.87, paint: '#3ea6ff' }, { name: 'Dune', car: 'bayline', f: 0.905, paint: '#e8a08a' }],
  },
  {
    id: 'spr_goldengate', name: 'Golden Gate Run', area: 'Hills & North', timeOfDay: 'dawn', route: 'goldengate',
    desc: 'From the Presidio up onto the Golden Gate Bridge.',
    tip: 'Long uphill ramp to the bridge: acceleration and turbo.', prize: 7600, respect: 250,
    ai: [{ name: 'Foghorn', car: 'vortex', f: 0.89, paint: '#b312ff' }, { name: 'Kingpin', car: 'phantom', f: 0.95, paint: '#d3121f' }],
  },
  {
    id: 'spr_northbeach', name: 'North Beach Nights', area: 'Hills & North', timeOfDay: 'night', route: 'northbeach',
    desc: 'Columbus Avenue and Broadway around Washington Square.',
    tip: 'Tight city grid: nimble handling and good brakes.', prize: 4400, respect: 150,
    ai: [{ name: 'Espresso', car: 'kaze', f: 0.86, paint: '#ff5e3a' }, { name: 'Bella', car: 'aurelia', f: 0.905, paint: '#7b2cff' }],
  },
  {
    id: 'spr_mission', name: 'Mission District Dash', area: 'Mission & Castro', timeOfDay: 'dusk', route: 'mission',
    desc: '24th to 16th on Mission Street and Valencia Street.',
    tip: 'Flat grid with calm corners: top speed and nitrous.', prize: 4000, respect: 130,
    ai: [{ name: 'Jax', car: 'vortex', f: 0.87, paint: '#b312ff' }, { name: 'Dolores', car: 'bayline', f: 0.91, paint: '#35d6a4' }],
  },
  {
    id: 'spr_haight', name: 'Haight to the Park', area: 'West Side', timeOfDay: 'sunset', route: 'haight',
    desc: 'Haight-Ashbury through Golden Gate Park on John F Kennedy Drive.',
    tip: 'Sweeping park bends and gentle hills: handling and exhaust.', prize: 4400, respect: 150,
    ai: [{ name: 'Haze', car: 'bayline', f: 0.86, paint: '#ffb400' }, { name: 'Flower', car: 'aurelia', f: 0.9, paint: '#35d6a4' }],
  },
  {
    id: 'spr_greathighway', name: 'Great Highway Blast', area: 'West Side', timeOfDay: 'sunset', route: 'greathighway',
    desc: 'Ocean Beach straight down the Great Highway.',
    tip: 'Pure speed: turbo, nitrous and a low, fast car.', prize: 5200, respect: 180,
    ai: [{ name: 'Surf', car: 'vortex', f: 0.9, paint: '#3ea6ff' }, { name: 'Salt', car: 'phantom', f: 0.95, paint: '#e8ecf2' }],
  },
  {
    id: 'spr_sunset', name: 'Sunset Boulevard Long Haul', area: 'West Side', timeOfDay: 'sunset', route: 'sunset',
    desc: '19th Avenue to Sloat, then north on Sunset Boulevard.',
    tip: 'Long route: top speed, nitrous and a comfy suspension (handling).', prize: 6800, respect: 220,
    ai: [{ name: 'Dusk', car: 'aurelia', f: 0.89, paint: '#ff9d00' }, { name: 'Ember', car: 'vortex', f: 0.93, paint: '#ff1f4b' }],
  },
];

export const CHECKPOINTS = [
  {
    id: 'cp_twinpeaks', name: 'Twin Peaks Time Attack', route: 'twinpeaks', timeOfDay: 'dawn', desc: 'Beat the clock up Twin Peaks and down again. Every gate adds time.', prize: 5200, respect: 200,
    startTime: 75, bonus: 16,
  },
];

export const RIVALS = [
  {
    id: 'dante', name: 'Dante Cruz', crew: 'Fog City Kings', car: 'kaze', carName: 'REAR-ENGINE SPORTS COUPE',
    f: 0.85, route: 'haight', timeOfDay: 'night', prize: 3200, respect: 160, paint: '#ff5a1f',
    quote: "Fog's thick tonight. Try to keep up.",
    look: { paint: '#ff5a1f', finish: 1, rims: 1, spoiler: 2, kit: 1, neon: 'amber', tint: 2, exhaust: 1 },
  },
  {
    id: 'mika', name: 'Mika Sol', crew: 'Marina Mirage', car: 'aurelia', carName: 'SPORT SEDAN',
    f: 0.89, route: 'marina', timeOfDay: 'sunset', prize: 5200, respect: 230, paint: '#20e3ff',
    quote: 'Marina curves are mine. Watch the Palace rotunda.',
    look: { paint: '#3ea6ff', finish: 1, rims: 2, spoiler: 1, kit: 1, neon: 'cyan', tint: 2, exhaust: 2 },
  },
  {
    id: 'jax', name: 'Jax Reyes', crew: 'Mission Mischief', car: 'vortex', carName: 'GRAND TOURER',
    f: 0.93, route: 'mission', timeOfDay: 'dusk', prize: 8500, respect: 340, paint: '#b312ff',
    quote: '24th to 16th on Mission. Eight cylinders, no manners.',
    look: { paint: '#7b2cff', finish: 0, rims: 2, spoiler: 3, kit: 2, neon: 'magenta', tint: 3, exhaust: 2 },
  },
  {
    id: 'nadia', name: 'Nadia Volkov', crew: 'Bayline Syndicate', car: 'phantom', carName: 'LAMBORGHINI AVENTADOR SVJ',
    f: 0.97, route: 'northbeach', timeOfDay: 'night', prize: 14000, respect: 500, paint: '#ffe600',
    quote: 'North Beach after midnight belongs to me.',
    look: { paint: '#b6ff1a', finish: 1, rims: 3, spoiler: 3, kit: 2, neon: 'lime', tint: 3, exhaust: 2 },
  },
  {
    id: 'kingpin', name: 'KINGPIN', crew: 'The Underground', car: 'phantom', carName: 'LAMBORGHINI AVENTADOR SVJ',
    f: 1.01, route: 'baybridge', timeOfDay: 'night', prize: 25000, respect: 750, paint: '#ff1f4b',
    quote: 'You want the crown? Come take it off my bumper on the Bay Bridge.',
    look: { paint: '#d3121f', finish: 3, rims: 3, spoiler: 3, kit: 2, neon: 'red', tint: 3, exhaust: 2 },
  },
];

export const TRACK_NAMES = {
  fogline: 'FOGLINE',
  chase: 'CABLE CAR CHASE',
  rush: 'MARKET STREET RUSH',
  hype: 'HILLS HAVE EYES',
  finale: 'BAY BRIDGE FINALE',
};
