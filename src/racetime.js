// SF Underground - race time of day: applies a race's time through the existing day/night controls.
// Owns no lighting of its own; delegates to world/fx/renderer day/night application.

const DAY_TIMES = new Set(['dawn', 'noon', 'sunset']);

export function isDayTime(t) { return DAY_TIMES.has(t); }

export function createRacetime(deps) {
  const { applyDayMode, applySavedDaylight } = deps;
  let current = null;
  let active = false;
  function apply(time) {
    current = time || null;
    active = true;
    applyDayMode(isDayTime(time));
    try { if (time) document.body.dataset.raceTime = time; else delete document.body.dataset.raceTime; } catch (e) { /* ignore */ }
  }
  function restore() {
    active = false;
    current = null;
    try { delete document.body.dataset.raceTime; } catch (e) { /* ignore */ }
    applySavedDaylight();
  }
  return {
    apply,
    restore,
    get current() { return current; },
    get active() { return active; },
    isDayTime,
  };
}
