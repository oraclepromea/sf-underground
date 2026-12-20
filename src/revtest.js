// PHASE 6 (SOUND) - Q10 garage rev test: hear every car's engine side by side without driving.
// Shows a small bar in the Tuner Lab. Pick any car with < >, hold REV to blip the throttle, or press
// AUTO REV: it pulls each car from idle to the limiter, lifts off (overrun crackle / blow-off) and
// moves to the next car. It only drives the audio engine (no physics); the player's own car is put
// back as soon as the garage closes.
const $ = (id) => document.getElementById(id);

export function initRevTest({ audio, save, cars, carById }) {
  const bar = $('revtest');
  if (!bar || !audio || !cars || !cars.length) return null;
  const st = {
    active: false, idx: 0, carId: null, throttle: 0, rpm: 0.16, gear: 1,
    mode: 'idle',          // idle | hold | auto
    autoT: 0, autoCar: 0, autoStage: 0, last: 0, timer: 0,
  };
  const garageEl = $('garage');
  const inGarage = () => !!(garageEl && !garageEl.classList.contains('hidden'));

  function car() { return cars[st.idx]; }
  function mods(carDef) { const e = save.cars[carDef.id]; return (e && e.owned && e.mods) || { turbo: 0, exhaust: 0 }; }
  function showCar() {
    const c = car();
    const el = $('rv-car'); if (el) el.textContent = c.name;
    const ty = $('rv-type'); if (ty) ty.textContent = (audio.voice && audio.voice.profile ? audio.voice.profile.name : c.klass || '').toUpperCase();
    bar.classList.toggle('owned', !!(save.cars[c.id] && save.cars[c.id].owned));
  }
  function selectCar(carDef) {
    st.carId = carDef.id;
    if (audio.ready) audio.setCar(carDef);
    else audio.engType = carDef.eng || audio.engType;
    st.rpm = 0.16; st.throttle = 0; st.gear = 1;
    showCar();
  }
  function step(dir) {
    st.mode = 'idle'; st.throttle = 0; stopAuto();
    st.idx = (st.idx + dir + cars.length) % cars.length;
    if (audio.ready) { selectCar(car()); if (audio.click) audio.click(); }
  }
  function restorePlayerCar() {
    const mine = carById && carById[save.carId];
    if (mine && st.carId !== mine.id) { st.carId = mine.id; if (audio.ready) audio.setCar(mine); }
    if (audio.silenceCar) audio.silenceCar();
  }

  // ---- AUTO REV: per-car script (seconds): rise, limiter hold, lift-off snap, gaps
  const T_RISE = 1.35, T_LIMIT = 0.55, T_LIFT = 0.9, T_GAP = 0.3;
  const T_CAR = T_RISE + T_LIMIT + T_LIFT + T_GAP;
  function startAuto() {
    if (!audio.ready) return false;
    st.mode = 'auto'; st.autoT = 0; st.autoStage = 0; st.autoCar = 0;
    selectCar(car());
    return true;
  }
  function stopAuto() {
    if (st.mode === 'auto') { st.mode = 'idle'; st.throttle = 0; }
    const b = $('rv-auto'); if (b) { b.textContent = 'AUTO REV'; b.classList.remove('on'); }
  }
  function autoTarget(sec) {
    const t = sec % T_CAR;
    if (t < T_RISE) return { rpm: 0.16 + (t / T_RISE) * 0.84, thr: 1 };
    if (t < T_RISE + T_LIMIT) return { rpm: 1, thr: 1 };
    if (t < T_RISE + T_LIMIT + T_LIFT) return { rpm: Math.max(0.16, 1 - ((t - T_RISE - T_LIMIT) / T_LIFT) * 0.84), thr: 0.02 };
    return { rpm: 0.16, thr: 0 };
  }

  // Timer-driven (20 Hz), not rAF: the rev timeline must stay in real seconds even when the renderer
  // is slow or the tab is not painting (headless, background tab).
  function tick() {
    const now = performance.now();
    const dt = Math.min(0.3, Math.max(0.001, (now - (st.last || now)) / 1000)); st.last = now;
    const vis = inGarage();
    if (vis && !st.active) {
      // garage just opened: start on the car shown in the garage (or the player's car)
      st.active = true;
      const cid = (save.carId && carById[save.carId]) ? save.carId : cars[0].id;
      const i = cars.findIndex((c) => c.id === cid);
      st.idx = i >= 0 ? i : 0;
      if (audio.ready) selectCar(car()); else showCar();
    } else if (!vis && st.active) {
      st.active = false; st.mode = 'idle'; stopAuto(); restorePlayerCar();
      return;
    }
    if (!vis || !audio.ready) return;
    if (audio.voice && st.carId && audio.voice.carId !== st.carId) selectCar(car());

    let targetRpm, thr = 0;
    if (st.mode === 'auto') {
      st.autoT += dt;
      const carIndex = Math.floor(st.autoT / T_CAR);
      if (carIndex >= cars.length) { stopAuto(); st.throttle = 0; setRpmTarget(0.16, 0, dt); return; }
      if (carIndex !== st.autoCar) { st.autoCar = carIndex; st.idx = (st.idx + 1) % cars.length; selectCar(car()); }
      const tt = autoTarget(st.autoT);
      targetRpm = tt.rpm; thr = tt.thr;
      const b = $('rv-auto'); if (b) { b.textContent = 'STOP'; b.classList.add('on'); }
    } else if (st.mode === 'hold') {
      targetRpm = 1; thr = 1;
    } else {
      targetRpm = 0.16; thr = 0;
    }
    setRpmTarget(targetRpm, thr, dt);
  }
  function setRpmTarget(targetRpm, thr, dt) {
    const k = 1 - Math.exp(-(targetRpm > st.rpm ? 5.2 : 4.2) * dt);
    st.rpm += (targetRpm - st.rpm) * k;
    if (Math.abs(targetRpm - st.rpm) < 0.002) st.rpm = targetRpm;
    st.throttle = thr;
    const c = car(), m = mods(c);
    audio.updateCar(dt || 0.016, {
      rpm: st.rpm, gear: 1, gearF: st.rpm * 6, throttle: thr, boosting: 0, active: true, running: true,
      vF: 0, slip: 0, handbrake: false, braking: false, turboMod: m.turbo | 0, exhaustMod: m.exhaust | 0,
    });
  }

  // ---- UI events
  const on = (id, ev, fn) => { const b = $(id); if (b) b.addEventListener(ev, fn); };
  on('rv-prev', 'click', (e) => { e.stopPropagation(); step(-1); });
  on('rv-next', 'click', (e) => { e.stopPropagation(); step(1); });
  on('rv-auto', 'click', (e) => {
    e.stopPropagation();
    if (st.mode === 'auto') { stopAuto(); if (audio.click) audio.click(); return; }
    if (startAuto() && audio.click) audio.click();
  });
  const hold = $('rv-hold');
  if (hold) {
    const down = (e) => { e.preventDefault(); e.stopPropagation(); if (!inGarage()) return; if (!audio.ready) return; stopAuto(); st.mode = 'hold'; hold.classList.add('on'); };
    const up = (e) => { if (e) e.preventDefault(); if (st.mode === 'hold') { st.mode = 'idle'; hold.classList.remove('on'); } };
    hold.addEventListener('pointerdown', down);
    hold.addEventListener('pointerup', up); hold.addEventListener('pointercancel', up); hold.addEventListener('pointerleave', up);
    hold.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  const api = {
    get active() { return st.active; },
    get mode() { return st.mode; },
    get idx() { return st.idx; },
    get carId() { return st.carId; },
    get rpm() { return st.rpm; },
    get throttle() { return st.throttle; },
    get autoT() { return st.autoT; },
    get autoCar() { return st.autoCar; },
    startAuto, stopAuto, step,
    select(i) { if (i >= 0 && i < cars.length) { stopAuto(); st.mode = 'idle'; st.idx = i; if (audio.ready) selectCar(car()); } },
  };
  window.__sfuRev = api;
  showCar();
  st.timer = setInterval(tick, 50);
  return api;
}
