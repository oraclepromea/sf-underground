// SF Underground - events screen (rival ladder, sprints, checkpoint rush, free roam).
import * as D from './data.js';
import { $, save, audio, money, fmtTime, setScreen, syncMusicForScreen, updateMenuTexts, startRaceNow, startFreeRoam } from './main.js';

let eventsTab = 'rivals';
function openEvents(tab) {
  if (tab) eventsTab = tab;
  updateMenuTexts();
  renderEvents();
  setScreen('events');
  syncMusicForScreen();
  audio.silenceCar();
}
function routeLen(def) { return D.ROUTES[def.route].pts.reduce((sum, p, i, a) => i ? sum + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0, 0); }
function renderEvents() {
  $('events-cash').textContent = money(save.cash);
  document.querySelectorAll('#event-tabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === eventsTab));
  const list = $('event-list'); list.innerHTML = '';
  const card = (cls, html) => { const d = document.createElement('article'); d.className = 'card ' + cls; d.innerHTML = html; list.appendChild(d); return d; };
  if (eventsTab === 'rivals') {
    D.RIVALS.forEach((rv, i) => {
      const locked = i > save.rivalsBeaten;
      const beaten = i < save.rivalsBeaten;
      const c = card(locked ? 'locked' : 'open', `
        <div class="card-tier">${locked ? 'LOCKED' : beaten ? 'BEATEN' : 'NEXT UP'} · RIVAL ${i + 1}</div>
        <div class="card-title">${rv.name}</div>
        <div class="card-sub">${rv.crew} · ${rv.carName} · ${Math.round(routeLen(rv) )} m</div>
        <p class="card-quote">${locked ? `Beat ${D.RIVALS[i - 1].name} to unlock this rival.` : `"${rv.quote}"`}</p>
        <div class="card-meta"><span>PRIZE <b>${money(rv.prize)}</b></span><span>RESPECT <b>+${rv.respect}</b></span><span>BEST <b>${fmtTime(save.best[rv.id])}</b></span></div>
        <button class="btn ${locked ? '' : 'btn-main'}" data-kind="rival" data-idx="${i}" ${locked ? 'disabled' : ''}>${locked ? 'LOCKED' : beaten ? 'REMATCH' : 'CHALLENGE'}</button>
      `);
      if (!locked) c.querySelector('button').addEventListener('click', () => startRaceNow('rival', rv));
    });
  } else if (eventsTab === 'sprints') {
    D.SPRINTS.forEach((sp) => {
      const c = card('open', `
        <div class="card-tier">STREET SPRINT · ${sp.ai.length + 1} CARS</div>
        <div class="card-title">${sp.name}</div>
        <div class="card-sub">${Math.round(routeLen(sp))} m · ${D.ROUTES[sp.route].traffic} traffic cars</div>
        <p class="card-quote">${sp.desc}</p>
        <div class="card-meta"><span>PRIZE <b>${money(sp.prize)}</b></span><span>RESPECT <b>+${sp.respect}</b></span><span>BEST <b>${fmtTime(save.best[sp.id])}</b></span></div>
        <button class="btn btn-main" data-kind="sprint">RACE</button>
      `);
      c.querySelector('button').addEventListener('click', () => startRaceNow('sprint', sp));
    });
  } else if (eventsTab === 'checkpoints') {
    D.CHECKPOINTS.forEach((cp) => {
      const c = card('open', `
        <div class="card-tier">CHECKPOINT RUSH · TIME ATTACK</div>
        <div class="card-title">${cp.name}</div>
        <div class="card-sub">${Math.round(routeLen(cp))} m · start ${cp.startTime}s · +${cp.bonus}s per gate</div>
        <p class="card-quote">${cp.desc}</p>
        <div class="card-meta"><span>PRIZE <b>${money(cp.prize)}</b></span><span>RESPECT <b>+${cp.respect}</b></span><span>BEST <b>${fmtTime(save.best[cp.id])}</b></span></div>
        <button class="btn btn-main">START</button>
      `);
      c.querySelector('button').addEventListener('click', () => startRaceNow('checkpoint', cp));
    });
  } else {
    const c = card('open', `
      <div class="card-tier">ENDLESS · NO CLOCK · NO RULES</div>
      <div class="card-title">CRUISE SAN FRANCISCO</div>
      <div class="card-sub">20 traffic cars · hills · neon · fog</div>
      <p class="card-quote">Ride through Chinatown, Lombard, Market Street and the Embarcadero. Leave whenever you want.</p>
      <div class="card-meta"><span>DISTANCE DRIVEN <b>${(save.distance / 1000).toFixed(1)} km</b></span><span>RIDE <b>${D.CAR_BY_ID[save.carId].name}</b></span></div>
      <button class="btn btn-main">FREE ROAM</button>
    `);
    c.querySelector('button').addEventListener('click', () => startFreeRoam());
  }
}

function setEventsTab(tab) { eventsTab = tab; renderEvents(); }

export { openEvents, setEventsTab };
