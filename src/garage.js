// SF Underground - tuner garage: car carousel, paint, finishes, mods, neon and buying parts.
import * as D from './data.js';
import { buildCar, disposeCar } from './car.js';
import { $, save, audio, money, clamp, toast, showroom, setScreen, syncMusicForScreen, updateMenuTexts, writeSave } from './main.js';

let garageCarId = null;
let showroomCar = null;
// Build a fresh save entry for a newly bought car (same shape as the starter car in main.js).
function freshCarEntry(carId) {
  const car = D.CAR_BY_ID[carId];
  const freePaints = D.PAINTS.filter((p) => p.cost === 0).map((p) => p.id);
  const defPaint = D.PAINTS.find((p) => p.hex.toLowerCase() === car.defaultPaint.toLowerCase());
  const m = D.defaultMods(car.defaultPaint);
  if (defPaint && !freePaints.includes(defPaint.id)) freePaints.push(defPaint.id);
  return { owned: true, mods: m, paints: freePaints, neons: [], max: { engine: 0, turbo: 0, nitrous: 0, exhaust: 0, rims: 0, spoiler: 0, kit: 0, tint: 1, finish: 0 } };
}
function garageMods(id) {
  const e = save.cars[id];
  if (e && e.owned) return e.mods;
  return D.defaultMods(D.CAR_BY_ID[id].defaultPaint);
}
function refreshShowroom() {
  if (showroomCar) disposeCar(showroomCar);
  const carDef = D.CAR_BY_ID[garageCarId];
  const vis = buildCar(carDef, garageMods(garageCarId));
  showroomCar = vis.group;
  showroom.setCar(showroomCar);
}
function openGarage() {
  garageCarId = save.carId;
  showroom.resetView();
  refreshShowroom();
  renderGarage();
  setScreen('garage');
  syncMusicForScreen();
  audio.silenceCar();
}
function statRow(label, value, pct, extra = '') {
  return `<div class="stat"><div class="stat-top"><span>${label}</span><b>${value}${extra}</b></div><div class="stat-bar"><i style="width:${clamp(pct, 0, 1) * 100}%"></i></div></div>`;
}
// Every part is available for cash: the dealer sells any stage as soon as you can pay for it.
function optionLocked() { return null; }
function renderGarage() {
  $('garage-cash').textContent = money(save.cash);
  const carDef = D.CAR_BY_ID[garageCarId];
  const entry = save.cars[garageCarId];
  const owned = !!(entry && entry.owned);
  const mods = garageMods(garageCarId);
  const st = D.computeStats(carDef, mods);
  const idx = D.CARS.indexOf(carDef);
  const maxN = D.PAINTS.length; // not used

  // ---------------- left panel
  const left = $('garage-left');
  const boostPct = st.nitrousPower > 1 ? (st.nitrousPower - 1) / 0.65 : 0;
  left.innerHTML = `
    <div class="car-head">
      <button class="car-arrow" id="car-prev" aria-label="Previous car">‹</button>
      <div class="car-title"><div class="car-name">${carDef.name}</div><div class="car-class">${carDef.klass} · PLATE ${carDef.plate || '—'} · ${owned ? (garageCarId === save.carId ? 'SELECTED' : 'OWNED') : 'FOR SALE'}</div></div>
      <button class="car-arrow" id="car-next" aria-label="Next car">›</button>
    </div>
    <div class="car-dots">${D.CARS.map((c, i) => `<i class="${i === idx ? 'on' : ''} ${save.cars[c.id]?.owned ? 'owned' : ''}"></i>`).join('')}</div>
    <p class="car-blurb">${carDef.blurb}</p>
    <div class="car-action">${owned
      ? (garageCarId === save.carId ? '<span class="tag">IN YOUR SLOT</span>' : '<button class="btn btn-main btn-sm" id="btn-drive-car">DRIVE THIS</button>')
      : `<button class="btn btn-main btn-sm" id="btn-buy-car" ${save.cash < carDef.price ? 'disabled' : ''}>BUY ${money(carDef.price)}</button>`}
    </div>
    <div class="stats">
      ${statRow('TOP SPEED', st.topSpeed, st.topSpeed / 400, ' km/h')}
      ${statRow('ACCELERATION', st.accel.toFixed(1), st.accel / 20, ' m/s²')}
      ${statRow('HANDLING', st.handling.toFixed(1), st.handling / 12)}
      ${statRow('NITROUS', st.nitrousPower > 1 ? '×' + st.nitrousPower.toFixed(2) : 'STREET', boostPct, st.nitrousPower > 1 ? ` · ${st.boostTime.toFixed(1)}s` : '')}
    </div>`;

  // ---------------- right panel
  const right = $('garage-right');
  if (!owned) {
    right.innerHTML = `<div class="locked-note">BUY THIS CAR TO MOD IT</div>`;
  } else {
    let html = '';
    // paint
    html += `<section class="mod-sec"><h3>PAINT</h3><div class="swatches">`;
    for (const p of D.PAINTS) {
      const has = p.cost === 0 || entry.paints.includes(p.id);
      const sel = mods.paint === p.id;
      html += `<button class="swatch ${sel ? 'on' : ''} ${has ? '' : 'to-buy'}" data-paint="${p.id}" title="${p.name}${has ? '' : ' · ' + money(p.cost)}" style="--c:${p.hex}"><span>${p.name}${has ? '' : ' · ' + money(p.cost)}</span></button>`;
    }
    html += `</div><div class="finish-row">`;
    for (const f of D.FINISHES) {
      const has = (entry.max.finish || 0) >= f.id;
      const canAfford = save.cash >= f.cost;
      html += `<button class="chip-opt ${mods.finish === f.id ? 'on' : ''} ${(!has && !canAfford) ? 'poor' : ''}" data-finish="${f.id}">${f.name}<small>${has ? 'OWNED' : money(f.cost)}</small></button>`;
    }
    html += `</div></section>`;
    // mod categories
    for (const cat of D.MOD_CATS) {
      const cur = mods[cat.key] | 0;
      const maxOwned = entry.max[cat.key] | 0;
      html += `<section class="mod-sec"><h3>${cat.label.toUpperCase()}</h3><div class="opts">`;
      for (const o of cat.options) {
        const has = o.id <= maxOwned || o.cost === 0;
        const lock = optionLocked(carDef, entry, cat.key, o);
        const poor = !has && save.cash < o.cost;
        const small = has ? (o.id === 0 ? '' : 'OWNED') : money(o.cost);
        html += `<button class="chip-opt ${cur === o.id ? 'on' : ''} ${lock ? 'locked' : poor ? 'poor' : ''}" data-key="${cat.key}" data-val="${o.id}" title="${lock || ''}">${o.name}<small>${lock || small}</small></button>`;
      }
      html += `</div></section>`;
    }
    // neon
    html += `<section class="mod-sec"><h3>NEON UNDERGLOW</h3><div class="opts">`;
    html += `<button class="chip-opt ${!mods.neon ? 'on' : ''}" data-neon="">Off<small></small></button>`;
    for (const n of D.NEON_COLORS) {
      const has = entry.neons.includes(n.hex);
      html += `<button class="chip-opt ${mods.neon === n.hex ? 'on' : ''} ${!has && save.cash < D.NEON_COST ? 'poor' : ''}" data-neon="${n.hex}"><i class="dot" style="--c:${n.hex}"></i>${n.name}<small>${has ? 'OWNED' : money(D.NEON_COST)}</small></button>`;
    }
    html += `</div></section>`;
    right.innerHTML = html;
  }

  // ---------------- events
  $('car-prev').addEventListener('click', () => { garageCarId = D.CARS[(idx - 1 + D.CARS.length) % D.CARS.length].id; audio.click(); refreshShowroom(); renderGarage(); });
  $('car-next').addEventListener('click', () => { garageCarId = D.CARS[(idx + 1) % D.CARS.length].id; audio.click(); refreshShowroom(); renderGarage(); });
  const driveBtn = $('btn-drive-car');
  if (driveBtn) driveBtn.addEventListener('click', () => { save.carId = garageCarId; writeSave(); audio.cash(); updateMenuTexts(); refreshShowroom(); renderGarage(); });
  const buyBtn = $('btn-buy-car');
  if (buyBtn) buyBtn.addEventListener('click', () => {
    if (save.cash < carDef.price) return;
    save.cash -= carDef.price;
    save.cars[garageCarId] = freshCarEntry(garageCarId);
    save.carId = garageCarId;
    writeSave(); audio.cash(); updateMenuTexts(); refreshShowroom(); renderGarage();
    toast(`${carDef.name} BOUGHT - IT IS IN YOUR SLOT`);
  });
  if (owned) {
    right.querySelectorAll('[data-paint]').forEach((b) => b.addEventListener('click', () => buyPaint(b.dataset.paint)));
    right.querySelectorAll('[data-finish]').forEach((b) => b.addEventListener('click', () => buyMod('finish', +b.dataset.finish)));
    right.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => buyMod(b.dataset.key, +b.dataset.val)));
    right.querySelectorAll('[data-neon]').forEach((b) => b.addEventListener('click', () => buyNeon(b.dataset.neon)));
  }
}

function buyPaint(id) {
  const entry = save.cars[garageCarId], p = D.PAINTS.find((x) => x.id === id);
  if (!entry || !entry.owned || !p) return;
  if (entry.mods.paint === id) return;
  if (p.cost > 0 && !entry.paints.includes(id)) {
    if (save.cash < p.cost) { nope(); return; }
    save.cash -= p.cost; entry.paints.push(id); audio.cash();
  } else audio.click();
  entry.mods.paint = id; writeSave(); refreshShowroom(); renderGarage();
}
function buyMod(key, val) {
  const entry = save.cars[garageCarId];
  if (!entry || !entry.owned) return;
  if (key === 'finish') {
    const f = D.FINISHES.find((x) => x.id === val);
    if (!f || entry.mods.finish === val) return;
    if ((entry.max.finish || 0) < val) { if (save.cash < f.cost) { nope(); return; } save.cash -= f.cost; entry.max.finish = val; audio.cash(); } else audio.click();
    entry.mods.finish = val; writeSave(); refreshShowroom(); renderGarage(); return;
  }
  const cat = D.MOD_BY_KEY[key]; if (!cat) return;
  const opt = cat.options.find((o) => o.id === val); if (!opt) return;
  if ((entry.mods[key] | 0) === val) return;
  const lock = optionLocked(D.CAR_BY_ID[garageCarId], entry, key, opt);
  if (lock) { nope(); return; }
  if (val > (entry.max[key] | 0)) {
    if (save.cash < opt.cost) { nope(); return; }
    save.cash -= opt.cost; entry.max[key] = val; audio.cash();
  } else audio.click();
  entry.mods[key] = val;
  writeSave(); refreshShowroom(); renderGarage();
}
function buyNeon(hex) {
  const entry = save.cars[garageCarId];
  if (!entry || !entry.owned) return;
  if (entry.mods.neon === (hex || null)) return;
  if (hex) {
    if (!entry.neons.includes(hex)) {
      if (save.cash < D.NEON_COST) { nope(); return; }
      save.cash -= D.NEON_COST; entry.neons.push(hex); audio.cash();
    } else audio.click();
  } else audio.click();
  entry.mods.neon = hex || null; writeSave(); refreshShowroom(); renderGarage();
}
function nope() { audio.warn(); toast('NOT ENOUGH CASH OR NOT UNLOCKED'); }

export { openGarage, refreshShowroom };
