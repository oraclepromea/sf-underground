// SF Underground - Xbox / standard gamepad support (Gamepad API, no dependencies).
// Polls navigator.getGamepads() and exposes a small state object for main.js.
// Also handles menu focus navigation and a test hook (window.__sfuPad).

const DEAD = 0.15;
const AXIS_DEAD = 0.15;

function dz(v, d = DEAD) {
  if (!isFinite(v)) return 0;
  const a = Math.abs(v);
  if (a < d) return 0;
  const s = (a - d) / (1 - d);
  return (v < 0 ? -1 : 1) * Math.min(1, s);
}

function btn(gp, i) {
  const b = gp && gp.buttons && gp.buttons[i];
  if (!b) return { pressed: false, value: 0 };
  return { pressed: !!b.pressed, value: typeof b.value === 'number' ? b.value : (b.pressed ? 1 : 0) };
}

const PAD_BTNS = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7,
  BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
};

export function createGamepad() {
  let connected = false;
  let lastBtns = {};
  let pressed = {}; // edge: went down this poll
  let released = {};
  let lastMoveAt = 0; // for menu nav repeat throttle
  let injected = null; // test hook fake pad state
  let statusEls = [];
  let hintEl = null;
  let pauseHintEl = null;
  let focusIdx = -1;
  let focusList = [];
  let focusScreen = '';

  function isConnected() {
    if (injected) return true;
    const gps = safePads();
    for (let i = 0; i < gps.length; i++) if (gps[i] && gps[i].connected) return true;
    return false;
  }

  function safePads() {
    try { return navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { return []; }
  }

  function readPad() {
    // Prefer injected fake pad (test hook). Otherwise first connected standard-ish pad.
    if (injected) return injected;
    const gps = safePads();
    let best = null;
    for (let i = 0; i < gps.length; i++) {
      const gp = gps[i];
      if (!gp) continue;
      if (gp.connected) { best = gp; break; }
    }
    return best;
  }

  function markConnected(gp) {
    if (connected) return;
    connected = true;
    updateStatus(true, gp);
  }

  function updateStatus(on, gp) {
    const name = (gp && gp.id) ? String(gp.id).slice(0, 40) : 'XBOX PAD';
    statusEls.forEach((el) => {
      el.textContent = on ? 'XBOX PAD: CONNECTED' : 'XBOX PAD: NOT CONNECTED';
      el.classList.toggle('on', !!on);
      el.title = on ? name : '';
    });
    if (hintEl) {
      hintEl.innerHTML = on
        ? '<b>PAD</b> STICK STEER · <b>RT</b> GAS · <b>LT</b> BRAKE · <b>A</b> HANDBRAKE · <b>B</b> NITRO · <b>Y</b> RESET · <b>LB/RB</b> CAM · <b>START</b> PAUSE'
        : '<b>W A S D</b> DRIVE · <b>SPACE</b> DRIFT · <b>SHIFT</b> NITRO · <b>R</b> RESET · <b>ESC</b> PAUSE · <span class="pad-dim">XBOX PAD: CONNECT WHEN READY</span>';
    }
    if (pauseHintEl) {
      pauseHintEl.textContent = on
        ? 'XBOX PAD: connected - stick steer, RT gas, LT brake, A handbrake, B nitro, Y reset, LB/RB camera, START pause'
        : 'KEYS: WASD drive, SPACE drift, SHIFT nitro, R reset, ESC pause. XBOX PAD: plug in to play.';
    }
  }

  function poll() {
    const gp = readPad();
    const was = connected;
    const nowOn = !!gp || injected != null;
    // Detect connection by presence or any button press
    if (!connected && gp) {
      let any = false;
      if (gp.buttons) for (let i = 0; i < gp.buttons.length; i++) { if (btn(gp, i).pressed) { any = true; break; } }
      if (any || gp.connected) markConnected(gp);
    }
    if (!connected && injected) markConnected({ id: 'Injected test pad' });
    // Keep status fresh if we become disconnected
    if (connected && !nowOn) { connected = false; updateStatus(false); }

    pressed = {};
    released = {};
    if (!gp) { lastBtns = {}; return { gp: null, connected: connected }; }

    const next = {};
    const count = Math.max((gp.buttons && gp.buttons.length) || 0, 16);
    for (let i = 0; i < count; i++) {
      const down = btn(gp, i).pressed;
      next[i] = down;
      if (down && !lastBtns[i]) pressed[i] = true;
      if (!down && lastBtns[i]) released[i] = true;
    }
    lastBtns = next;
    // If a pad was connected but we hadn't marked it (no gamepadconnected event in some browsers), mark on any press
    if (!connected) {
      for (const k in pressed) { if (pressed[k]) { markConnected(gp); break; } }
    }
    return { gp, connected };
  }

  function getInput() {
    const gp = readPad();
    const out = { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false, pan: 0, connected: !!gp || connected };
    if (!gp) return out;
    // Left stick X = steer (axis 0)
    const ax0 = (gp.axes && gp.axes.length > 0) ? gp.axes[0] : 0;
    out.steer = dz(ax0, AXIS_DEAD);
    // Triggers: prefer axes 5/4? Standard mapping uses buttons 6(LT) 7(RT) as analog buttons.
    const rt = btn(gp, PAD_BTNS.RT).value;
    const lt = btn(gp, PAD_BTNS.LT).value;
    // Some browsers expose triggers as axes (2/5). Use whichever is stronger.
    const rtAxis = (gp.axes && gp.axes.length > 5) ? (gp.axes[5] + 1) / 2 : 0; // -1..1 -> 0..1
    const ltAxis = (gp.axes && gp.axes.length > 2 && gp.axes.length <= 5) ? (gp.axes[2] + 1) / 2 : 0;
    out.throttle = Math.max(rt, rtAxis, 0);
    out.brake = Math.max(lt, ltAxis, 0);
    // deadzone for triggers
    if (out.throttle < 0.08) out.throttle = 0;
    if (out.brake < 0.08) out.brake = 0;
    out.handbrake = btn(gp, PAD_BTNS.A).pressed;
    out.boost = btn(gp, PAD_BTNS.B).pressed;
    // D-pad up/down can pan camera (optional/easy) - map to pan like Q/E
    const up = btn(gp, PAD_BTNS.UP).pressed;
    const down = btn(gp, PAD_BTNS.DOWN).pressed;
    // Use up/down as mild pan too? Task says "D-pad up/down may pitch/pan if easy" - pan is horizontal only.
    // We'll leave pan from dpad out to avoid confusion; dpad left/right are camera cycle (edge).
    out.pan = 0;
    // Also allow right stick X as pan (optional, nice)
    const ax2 = (gp.axes && gp.axes.length > 2) ? gp.axes[2] : 0;
    // On standard mapping, right stick is axes 2(x),3(y). But some maps differ; only use if not trigger-like.
    // Be conservative: don't use axis 2 for pan because it can be triggers on some pads.
    return out;
  }

  function consume(name) {
    const i = PAD_BTNS[name];
    if (i === undefined) return false;
    if (pressed[i]) { pressed[i] = false; return true; }
    return false;
  }

  function peek(name) {
    const i = PAD_BTNS[name];
    if (i === undefined) return false;
    return !!pressed[i];
  }

  function isDown(name) {
    const gp = readPad();
    if (!gp) return false;
    const i = PAD_BTNS[name];
    if (i === undefined) return false;
    return btn(gp, i).pressed;
  }

  // ---- Menu focus navigation ----
  function visibleFocusable(root) {
    if (!root) return [];
    const nodes = Array.from(root.querySelectorAll('button, [href], input, [tabindex]'));
    return nodes.filter((el) => {
      if (!el || el.disabled) return false;
      if (el.getAttribute('aria-hidden') === 'true') return false;
      // skip hidden inputs
      if (el.tagName === 'INPUT' && el.type === 'file') return false;
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') return false;
      // must be inside a visible container
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      // avoid elements inside .hidden ancestors
      let p = el.parentElement;
      while (p && p !== document.body) {
        if (p.classList && p.classList.contains('hidden')) return false;
        p = p.parentElement;
      }
      return true;
    });
  }

  function getMenuRoot(screen, paused, race) {
    // Return the container to navigate for the current UI state.
    if (screen === 'race' && paused) return document.getElementById('pause');
    if (screen === 'results') return document.getElementById('results');
    if (screen === 'menu') return document.getElementById('menu');
    if (screen === 'events') return document.getElementById('events');
    if (screen === 'garage') {
      // Focus the main garage buttons; carousel is handled by left/right.
      return document.getElementById('garage');
    }
    return null;
  }

  function clearFocus() {
    focusList.forEach((el) => el.classList.remove('pad-focus'));
    focusList = [];
    focusIdx = -1;
    focusScreen = '';
  }

  function ensureFocus(screen, paused) {
    const key = screen + ':' + (paused ? '1' : '0');
    const root = getMenuRoot(screen, paused);
    if (!root) { clearFocus(); return null; }
    const list = visibleFocusable(root);
    if (!list.length) { clearFocus(); return null; }
    // keep focus if still valid
    if (focusScreen === key && focusIdx >= 0 && focusIdx < focusList.length) {
      const cur = focusList[focusIdx];
      if (cur && list.indexOf(cur) >= 0) {
        // refresh list but keep current element
        focusList.forEach((el) => el.classList.remove('pad-focus'));
        focusList = list;
        focusIdx = list.indexOf(cur);
        focusList[focusIdx].classList.add('pad-focus');
        return focusList[focusIdx];
      }
    }
    focusList.forEach((el) => el.classList.remove('pad-focus'));
    focusList = list;
    focusScreen = key;
    // default focus: pick a sensible primary button
    let def = 0;
    const preferIds = {
      'menu:0': ['btn-race', 'btn-garage', 'btn-cruise'],
      'race:1': ['pause-resume', 'pause-restart', 'pause-quit'],
      'results:0': [],
      'events:0': [],
      'garage:0': ['btn-drive-car', 'btn-buy-car', 'car-next'],
    };
    const prefs = preferIds[key] || [];
    for (const id of prefs) {
      const idx = focusList.findIndex((el) => el.id === id);
      if (idx >= 0) { def = idx; break; }
    }
    // for results, prefer first .btn-main or first button
    if (key === 'results:0') {
      const idx = focusList.findIndex((el) => el.classList.contains('btn-main'));
      if (idx >= 0) def = idx;
    }
    focusIdx = Math.max(0, Math.min(def, focusList.length - 1));
    focusList[focusIdx].classList.add('pad-focus');
    return focusList[focusIdx];
  }

  function moveFocus(delta, screen, paused) {
    const cur = ensureFocus(screen, paused);
    if (!focusList.length) return;
    if (!cur) { focusIdx = 0; }
    else {
      focusList[focusIdx].classList.remove('pad-focus');
      focusIdx = (focusIdx + delta + focusList.length) % focusList.length;
    }
    focusList[focusIdx].classList.add('pad-focus');
    try { focusList[focusIdx].scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* ignore */ }
  }

  function activateFocus(screen, paused) {
    const el = ensureFocus(screen, paused);
    if (el) {
      try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      el.click();
    }
  }

  function navActiveFor(screen, paused) {
    if (screen === 'race' && !paused) return false;
    return screen === 'menu' || screen === 'events' || screen === 'garage' || screen === 'results' || (screen === 'race' && paused);
  }

  function handleMenuNav(screen, paused, actions) {
    // actions: { back(), confirm(), left(), right() } optional
    if (!navActiveFor(screen, paused)) { clearFocus(); return; }
    const now = performance.now();
    const gp = readPad();
    const stickY = gp && gp.axes ? dz(gp.axes[1] || 0, 0.35) : 0;
    const stickX = gp && gp.axes ? dz(gp.axes[0] || 0, 0.35) : 0;
    const up = consume('UP') || (stickY < -0.6 && (now - lastMoveAt > 180) ? (lastMoveAt = now, true) : false);
    const down = consume('DOWN') || (stickY > 0.6 && (now - lastMoveAt > 180) ? (lastMoveAt = now, true) : false);
    const left = consume('LEFT') || (stickX < -0.6 && (now - lastMoveAt > 180) ? (lastMoveAt = now, true) : false);
    const right = consume('RIGHT') || (stickX > 0.6 && (now - lastMoveAt > 180) ? (lastMoveAt = now, true) : false);

    // If stick returned to center, allow next move sooner
    if (Math.abs(stickY) < 0.25 && Math.abs(stickX) < 0.25) lastMoveAt = Math.min(lastMoveAt, now - 160);

    ensureFocus(screen, paused);
    if (up) moveFocus(-1, screen, paused);
    if (down) moveFocus(1, screen, paused);

    // Garage carousel: left/right cycles cars when in garage
    if (screen === 'garage') {
      if (left) { const b = document.getElementById('car-prev'); if (b) b.click(); clearFocus(); ensureFocus(screen, paused); }
      if (right) { const b = document.getElementById('car-next'); if (b) b.click(); clearFocus(); ensureFocus(screen, paused); }
    } else {
      // In other menus, left/right also move focus (feels natural)
      if (left) moveFocus(-1, screen, paused);
      if (right) moveFocus(1, screen, paused);
    }

    if (consume('A')) {
      activateFocus(screen, paused);
    }
    if (consume('B')) {
      if (actions && actions.back) actions.back();
    }
  }

  function attachDom() {
    statusEls = Array.from(document.querySelectorAll('.pad-status'));
    hintEl = document.getElementById('keys-hint');
    pauseHintEl = document.getElementById('pause-pad-hint');
    updateStatus(connected, null);
  }

  function init() {
    attachDom();
    window.addEventListener('gamepadconnected', (e) => {
      markConnected(e.gamepad || { id: 'Gamepad' });
    });
    window.addEventListener('gamepaddisconnected', () => {
      if (!isConnected()) { connected = false; updateStatus(false); }
    });
    // Expose test hook
    window.__sfuPad = {
      inject(state) {
        // state: { axes:[], buttons:[{pressed,value} or number], connected:true }
        if (!state) { injected = null; connected = false; updateStatus(false); return; }
        const norm = { connected: true, id: state.id || 'Injected test pad', axes: state.axes || [0, 0, 0, 0], buttons: [] };
        const src = state.buttons || [];
        for (let i = 0; i < 16; i++) {
          const b = src[i];
          if (typeof b === 'number') norm.buttons[i] = { pressed: b > 0.5, value: b };
          else if (b && typeof b === 'object') norm.buttons[i] = { pressed: !!b.pressed, value: typeof b.value === 'number' ? b.value : (b.pressed ? 1 : 0) };
          else norm.buttons[i] = { pressed: false, value: 0 };
        }
        injected = norm;
        markConnected(norm);
      },
      clear() { injected = null; connected = false; lastBtns = {}; pressed = {}; updateStatus(false); },
      get connected() { return connected || !!injected; },
      get state() { return readPad(); },
      press(name) { const i = PAD_BTNS[name]; if (i !== undefined) { pressed[i] = true; lastBtns[i] = false; } },
      isDown,
    };
  }

  return {
    init, poll, getInput, consume, peek, isDown,
    handleMenuNav, navActiveFor, ensureFocus, clearFocus,
    get connected() { return connected || !!injected; },
  };
}
