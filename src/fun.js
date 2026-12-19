// SF Underground - fun systems: drift + near-miss scoring, combo meter, reward popups, clean streak, mid-race upgrade cards.
import * as D from './data.js';

const $ = (id) => document.getElementById(id);
let H = {}; // injected helpers: audio, save, money, onApply
let S = null;
let cardTimer = 0, cardOptions = null, pickOpen = false, nmCd = 0, bankedPop = 0;

const MAX_COMBO = 10, COMBO_TIME = 6.0;

function fresh() {
  return {
    points: 0, cash: 0, respect: 0, combo: 1, comboT: COMBO_TIME, drift: 0, drifting: false, driftT: 0,
    nearMiss: 0, clean: 0, cleanNext: 10, crashes: 0, bestCombo: 1, nextFreeCard: 12, driftBanked: 0,
  };
}

export function initFun(opts) { H = opts; S = fresh(); bindKeys(); }

function bindKeys() {
  window.addEventListener('keydown', (e) => {
    if (!pickOpen) return;
    const n = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
    if (n >= 0) { e.preventDefault(); chooseCard(n); }
  });
}

export function funReset() {
  S = fresh(); pickOpen = false; cardOptions = null; nmCd = 0; bankedPop = 0;
  const up = $('upgrade'); if (up) up.classList.add('hidden');
  const pops = $('popups'); if (pops) pops.innerHTML = '';
  updateComboHud(); updateStyleHud();
}
export function funState() { return S; }
export function funPicking() { return pickOpen; }

// ---------------------------------------------------------------- popups
function pop(text, cls = '') {
  const box = $('popups'); if (!box) return;
  const d = document.createElement('div'); d.className = 'pop ' + cls; d.textContent = text;
  box.appendChild(d);
  while (box.children.length > 5) box.removeChild(box.firstChild);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1500);
}
export function funPop(t, c) { pop(t, c); }

function addCombo(n = 1) {
  S.combo = Math.min(MAX_COMBO, S.combo + n); S.comboT = COMBO_TIME; S.bestCombo = Math.max(S.bestCombo, S.combo);
  updateComboHud();
}
function breakCombo() {
  if (S.combo > 1) pop('COMBO LOST', 'bad');
  S.combo = 1; S.comboT = COMBO_TIME; S.drift = 0; S.drifting = false;
  updateComboHud();
}
function award(points, cash, text, cls = '') {
  const P = Math.round(points * S.combo), C = Math.round(cash * S.combo);
  S.points += P; S.cash += C;
  H.save.cash += C;
  pop(`${text}  +$${C}`, cls);
  updateStyleHud();
}
function updateComboHud() {
  const m = $('combo-mult'), f = $('combo-fill'), c = $('combo');
  if (!m) return;
  m.textContent = 'x' + S.combo;
  if (f) f.style.width = Math.max(0, Math.min(1, S.comboT / COMBO_TIME)) * 100 + '%';
  if (c) { c.classList.toggle('hot', S.combo >= 3); c.classList.toggle('max', S.combo >= MAX_COMBO); }
}
function updateStyleHud() {
  const el = $('style-val'); if (el) el.textContent = H.money ? H.money(S.cash) : '$' + S.cash;
  const pe = $('style-pts'); if (pe) pe.textContent = S.points + ' PTS';
}

// ---------------------------------------------------------------- crash
export function funCrash() {
  if (!S) return;
  S.crashes++; S.clean = 0; S.cleanNext = 10;
  breakCombo();
}

// ---------------------------------------------------------------- checkpoints + upgrade cards
const MOD_KEYS = ['engine', 'turbo', 'exhaust', 'spoiler', 'kit', 'rims', 'nitrous'];
const MOD_DESC = {
  engine: ['BIGGER ENGINE', 'More top speed and a harder launch'], turbo: ['TURBO KIT', 'More boost and faster spool'], exhaust: ['NEW EXHAUST', 'More power, louder, bigger flames'],
  spoiler: ['AERO SPOILER', 'Sharper handling at speed'], kit: ['BODY KIT', 'Wider arches and better grip'], rims: ['FORGED RIMS', 'Lighter wheels, quicker steering'], nitrous: ['NITROUS TANK', 'Stronger boost, longer burn'],
};
function upgradeChoices() {
  const entry = H.save.cars[H.save.carId]; if (!entry) return [];
  const out = [];
  for (const key of MOD_KEYS) {
    const cat = D.MOD_BY_KEY[key]; if (!cat) continue;
    const cur = entry.mods[key] | 0;
    const next = cat.options.find((o) => o.id === cur + 1);
    if (next) out.push({ key, val: next.id, title: MOD_DESC[key][0], name: next.name, desc: MOD_DESC[key][1] });
  }
  for (let i = out.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [out[i], out[j]] = [out[j], out[i]]; }
  return out.slice(0, 3);
}
function openCards(race) {
  if (pickOpen || !race || race.state !== 'run') return;
  const opts = upgradeChoices();
  const box = $('upgrade'); if (!box) return;
  if (!opts.length) { award(400, 400, 'MAXED OUT BONUS', 'gold'); return; }
  cardOptions = opts; pickOpen = true; cardTimer = 9;
  race.state = 'pick';
  const wrap = $('upg-cards'); wrap.innerHTML = '';
  opts.forEach((o, i) => {
    const b = document.createElement('button'); b.className = 'upg-card';
    b.innerHTML = `<span class="upg-key">${i + 1}</span><span class="upg-title">${o.title}</span><span class="upg-name">${o.name}</span><span class="upg-desc">${o.desc}</span><span class="upg-tag">FREE UPGRADE</span>`;
    b.addEventListener('click', () => chooseCard(i));
    wrap.appendChild(b);
  });
  $('upg-sub').textContent = `${race.def.name || 'RACE'} · CHECKPOINT ${race.nextCp || ''} CLEARED`;
  box.classList.remove('hidden');
  if (H.audio && H.audio.chime) H.audio.chime();
}
function chooseCard(i) {
  if (!pickOpen) return;
  const o = cardOptions && cardOptions[i]; if (!o) return;
  pickOpen = false;
  const box = $('upgrade'); if (box) box.classList.add('hidden');
  const entry = H.save.cars[H.save.carId];
  entry.mods[o.key] = o.val; entry.max[o.key] = Math.max(entry.max[o.key] | 0, o.val);
  if (H.audio && H.audio.cash) H.audio.cash();
  if (H.onApply) H.onApply(o);
  const race = H.getRace && H.getRace(); if (race && race.state === 'pick') race.state = 'run';
  pop(`${o.title}: ${o.name.toUpperCase()}`, 'gold');
  addCombo(1);
  cardOptions = null;
}

export function funCheckpoint(race) {
  if (!S || !race || race.kind === 'free') return;
  // combo up on every gate; open upgrade cards on odd gates (1st, 3rd, 5th ...)
  addCombo(1);
  if (race.nextCp < race.cps.length && (race.nextCp === 1 || race.nextCp % 2 === 1)) openCards(race);
}

// ---------------------------------------------------------------- per-frame scoring
export function funUpdate(dt, now, race, player) {
  if (!S || !race) return;
  const run = race.state === 'run';
  // combo decay
  if (run) {
    S.comboT -= dt;
    if (S.comboT <= 0) { S.comboT = 0; if (S.combo > 1) breakCombo(); }
  }
  updateComboHud();
  // upgrade card auto-pick timer
  if (pickOpen) {
    cardTimer -= dt;
    const bar = $('upg-timer'); if (bar) bar.style.width = Math.max(0, cardTimer / 9) * 100 + '%';
    if (cardTimer <= 0) chooseCard(0);
    return;
  }
  if (!run) { if (race.state === 'done') { /* leave */ } return; }
  const speed = Math.abs(player.vF), lat = Math.abs(player.vL);

  // ---- drift scoring with a short grace timer so a slide banks as one move
  if (speed > 9 && lat > 2.3) {
    S.drifting = true; S.driftT = 0.7;
    S.drift += lat * (4 + speed * 0.22) * dt;
  } else if (S.drifting) {
    S.driftT -= dt;
    if (S.driftT <= 0 || lat < 1.2) {
      if (S.drift > 30) {
        const pts = Math.min(4000, Math.round(S.drift));
        award(pts * 0.4, pts * 0.09, `DRIFT ${pts}`, 'drift');
        S.driftBanked++;
        if (S.driftT <= 0) addCombo(1);
      }
      S.drift = 0; S.drifting = false;
    }
  }
  // ---- near misses against traffic
  nmCd = Math.max(0, nmCd - dt);
  for (const t of race.traffic) {
    const dx = player.x - t.x, dz = player.z - t.z, d2 = dx * dx + dz * dz;
    if (d2 > 20 || d2 < 7.3) continue;
    if (t.nmCool > 0) continue;
    const rel = Math.abs(player.vF - t.speed * (player.vF >= 0 ? 1 : -1));
    if (Math.abs(player.vF) < 16 || rel < 9) continue;
    t.nmCool = 3.0;
    S.nearMiss++;
    award(150, 25, 'NEAR MISS', 'nm');
    if (nmCd <= 0) { addCombo(1); nmCd = 1.1; }
  }
  for (const t of race.traffic) if (t.nmCool > 0) t.nmCool -= dt;
  // ---- clean streak: steady rewards every few seconds
  S.clean += dt;
  if (S.clean >= S.cleanNext) {
    S.cleanNext += 10;
    award(200, 100, 'CLEAN RUN', 'clean');
    addCombo(1);
  }
  // ---- free roam upgrade pickups
  if (race.kind === 'free' && race.elapsed > S.nextFreeCard) { S.nextFreeCard = race.elapsed + 24; openCards(race); }
  // ---- verbal warning when combo is about to drop
  if (S.combo > 1 && S.comboT < 1.2 && bankedPop <= 0) { bankedPop = 1; }
  if (S.comboT > 2) bankedPop = 0;
}

// ---------------------------------------------------------------- finish summary
export function funFinish(race) {
  if (!S) return { cash: 0, lines: [] };
  // bank any drift still in progress
  if (S.drift > 30) { const pts = Math.min(4000, Math.round(S.drift)); S.cash += Math.round(pts * 0.09 * S.combo); S.points += Math.round(pts * 0.4 * S.combo); }
  H.save.cash += 0; // cash was already added live
  let cleanBonus = 0;
  if (S.crashes === 0 && race && race.kind !== 'free' && race.elapsed > 10) { cleanBonus = 500; S.cash += cleanBonus; H.save.cash += cleanBonus; S.cleanRun = true; }
  const respect = Math.floor(S.points / 350);
  if (respect > 0) { H.save.respect += respect; S.respect = respect; }
  if (H.writeSave) H.writeSave();
  return { cash: S.cash, cleanBonus, respect, nearMiss: S.nearMiss, bestCombo: S.bestCombo, points: S.points, cleanRun: !!S.cleanRun, drifts: S.driftBanked };
}
