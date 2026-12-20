// SF Underground - game data: cars, mods, routes, rivals, events.

// Road grid lines: R(i) = -605 + 110*i for i = 0..11 (x = east, z = south, north is -z)
export const R = (i) => -605 + 110 * i;

export const START_CASH = 6500;

// ---------------------------------------------------------------- Cars
export const CARS = [
  {
    id: 'kite', name: 'KITE HATCH', klass: 'Starter Tuner', style: 'hatch', price: 0,
    blurb: 'Light, eager, cheap to feed. Every legend starts somewhere.',
    stats: { top: 205, accel: 9.2, handling: 7.7 },
    defaultPaint: '#e8ecf2',
  },
  {
    id: 'kaze', name: 'KAZE GT', klass: 'JDM Coupe', style: 'coupe', price: 14500,
    blurb: 'Turbo coupe with a cult following in the Sunset.',
    stats: { top: 240, accel: 10.8, handling: 8.5 },
    defaultPaint: '#1550e8',
  },
  {
    id: 'bayline', name: 'BAYLINE 240', klass: 'West Coast Fastback', style: 'fastback', price: 26000,
    blurb: 'Long hood, rear drive, and a soundtrack of its own.',
    stats: { top: 262, accel: 11.8, handling: 8.7 },
    defaultPaint: '#ffb400',
  },
  {
    id: 'aurelia', name: 'AURELIA RS', klass: 'Euro AWD', style: 'sedan', price: 39000,
    blurb: 'All-wheel grip and a quiet, brutal launch.',
    stats: { top: 286, accel: 12.8, handling: 9.7 },
    defaultPaint: '#7c8794',
  },
  {
    id: 'vortex', name: 'VORTEX V8', klass: 'Muscle', style: 'muscle', price: 56000,
    blurb: 'Eight cylinders. Zero apologies. Burnouts included.',
    stats: { top: 308, accel: 14.0, handling: 8.9 },
    defaultPaint: '#d3121f',
  },
  {
    id: 'phantom', name: 'PHANTOM X', klass: 'Hyper', style: 'super', price: 98000,
    blurb: 'The top of the food chain. Twin turbo, wide, mean.',
    stats: { top: 350, accel: 16.0, handling: 10.7 },
    defaultPaint: '#0b0d12',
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

// ---------------------------------------------------------------- Routes
// Waypoint corners on the street grid. spacing = checkpoint spacing in meters.
export const ROUTES = {
  // Sprints
  embarcadero_run: { pts: [[R(1), -605], [R(11), -605], [R(11), R(4)]], spacing: 270, traffic: 15, music: 'chase' },
  market_burn: { pts: [[-385, 495], [605, -605], [-55, -605]], spacing: 300, traffic: 16, music: 'rush' },
  lombard_bay: { pts: [[R(1), R(1)], [R(11), R(1)], [R(11), -605], [R(6), -605]], spacing: 280, traffic: 16, music: 'rush' },
  chinatown_sprint: { pts: [[R(6), 495], [R(6), -605], [R(9), -605]], spacing: 250, traffic: 14, music: 'chase' },
  // Rival ladder
  golden_gate_dash: { pts: [[R(6), -605], [R(1), -605], [R(1), R(5)]], spacing: 250, traffic: 10, music: 'chase' },
  nob_hill_nights: { pts: [[R(6), 605], [R(6), R(6)], [R(1), R(6)], [R(1), R(2)]], spacing: 260, traffic: 12, music: 'rush' },
  russian_hill_riot: { pts: [[R(1), 495], [R(1), R(1)], [R(6), R(1)], [R(6), -605], [R(9), -605]], spacing: 270, traffic: 14, music: 'hype' },
  market_mayhem: { pts: [[R(1), 495], [-385, 495], [605, -605], [R(7), -605]], spacing: 300, traffic: 15, music: 'hype' },
  bay_bridge_finale: { pts: [[R(9), 605], [R(9), R(6)], [R(5), R(6)], [R(5), -605], [R(1), -605], [R(1), R(4)]], spacing: 280, traffic: 16, music: 'finale' },
  // Checkpoint rush
  bay_to_breakers: { pts: [[R(1), -605], [R(11), -605], [-385, 495]], spacing: 235, traffic: 9, music: 'rush' },
};

// ---------------------------------------------------------------- Events
export const SPRINTS = [
  {
    id: 'spr_embarcadero', name: 'Embarcadero Run', route: 'embarcadero_run',
    desc: 'Waterfront sweep under the Bay Bridge lights.', prize: 3000, respect: 110,
    ai: [
      { name: 'Vega', car: 'kaze', f: 0.845, paint: '#00e5ff' },
      { name: 'Rico', car: 'bayline', f: 0.885, paint: '#ffb400' },
      { name: 'Nyx', car: 'aurelia', f: 0.915, paint: '#ff2bd6' },
    ],
  },
  {
    id: 'spr_chinatown', name: 'Chinatown Sprint', route: 'chinatown_sprint',
    desc: 'Through the Dragon Gate, downhill to the Bay.', prize: 4200, respect: 140,
    ai: [
      { name: 'Suki', car: 'kaze', f: 0.875, paint: '#b6ff1a' },
      { name: 'Onyx', car: 'vortex', f: 0.92, paint: '#8a5cff' },
    ],
  },
  {
    id: 'spr_market', name: 'Market Street Burn', route: 'market_burn',
    desc: 'Diagonal dash to the Ferry Building.', prize: 5200, respect: 170,
    ai: [
      { name: 'Mara', car: 'bayline', f: 0.88, paint: '#35d6a4' },
      { name: 'Tito', car: 'aurelia', f: 0.92, paint: '#ff5e3a' },
      { name: 'Blaze', car: 'vortex', f: 0.95, paint: '#e8ecf2' },
    ],
  },
  {
    id: 'spr_lombard', name: 'Lombard to the Bay', route: 'lombard_bay',
    desc: 'Crooked curves on Russian Hill, then the waterfront.', prize: 7000, respect: 220,
    ai: [
      { name: 'Kiko', car: 'aurelia', f: 0.9, paint: '#3ea6ff' },
      { name: 'Dex', car: 'vortex', f: 0.94, paint: '#ff1f4b' },
      { name: 'Wraith', car: 'phantom', f: 0.97, paint: '#0b0d12' },
    ],
  },
];

export const CHECKPOINTS = [
  {
    id: 'cp_bay', name: 'Bay to Breakers', route: 'bay_to_breakers',
    desc: 'Beat the clock. Every gate you clear adds time.', prize: 4800, respect: 200,
    startTime: 28, bonus: 6.5,
  },
];

export const RIVALS = [
  {
    id: 'dante', name: 'Dante Cruz', crew: 'Fog City Kings', car: 'kaze', carName: 'KAZE GT',
    f: 0.86, route: 'golden_gate_dash', prize: 3200, respect: 160, paint: '#ff5a1f',
    quote: "Fog's thick tonight. Try to keep up.",
    look: { paint: '#ff5a1f', finish: 1, rims: 1, spoiler: 2, kit: 1, neon: 'amber', tint: 2, exhaust: 1 },
  },
  {
    id: 'mika', name: 'Mika Sol', crew: 'Marina Mirage', car: 'aurelia', carName: 'AURELIA RS',
    f: 0.89, route: 'nob_hill_nights', prize: 5200, respect: 230, paint: '#20e3ff',
    quote: "Nob Hill eats brakes. Hope yours are fresh.",
    look: { paint: '#3ea6ff', finish: 1, rims: 2, spoiler: 1, kit: 1, neon: 'cyan', tint: 2, exhaust: 2 },
  },
  {
    id: 'jax', name: 'Jax Reyes', crew: 'Mission Mischief', car: 'vortex', carName: 'VORTEX V8',
    f: 0.93, route: 'russian_hill_riot', prize: 8500, respect: 340, paint: '#b312ff',
    quote: "Eight cylinders, no manners. Move.",
    look: { paint: '#7b2cff', finish: 0, rims: 2, spoiler: 3, kit: 2, neon: 'magenta', tint: 3, exhaust: 2 },
  },
  {
    id: 'nadia', name: 'Nadia Volkov', crew: 'Bayline Syndicate', car: 'phantom', carName: 'PHANTOM X',
    f: 0.97, route: 'market_mayhem', prize: 14000, respect: 500, paint: '#ffe600',
    quote: "Market Street is mine after midnight.",
    look: { paint: '#b6ff1a', finish: 1, rims: 3, spoiler: 3, kit: 2, neon: 'lime', tint: 3, exhaust: 2 },
  },
  {
    id: 'kingpin', name: 'KINGPIN', crew: 'The Underground', car: 'phantom', carName: 'PHANTOM X',
    f: 1.01, route: 'bay_bridge_finale', prize: 25000, respect: 750, paint: '#ff1f4b',
    quote: "You want the crown? Come take it off my bumper.",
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
