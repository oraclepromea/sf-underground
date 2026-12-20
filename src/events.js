// SF Underground - events screen (rival ladder, 14 SF street races grouped by area, checkpoint rush, free roam).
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
function streetsOf(def) { const r = D.ROUTES[def.route]; return r && r.streets ? r.streets.join(' \u00B7 ') : ''; }
function renderEvents() {
  $('events-cash').textContent = money(save.cash);
  document.querySelectorAll('#event-tabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === eventsTab));
  const list = $('event-list'); list.innerHTML = '';
  const card = (cls, html) => { const d = document.createElement('article'); d.className = 'card ' + cls; d.innerHTML = html; list.appendChild(d); return d; };
  const area = (name) => { const d = document.createElement('div'); d.className = 'ev-area'; d.textContent = name; list.appendChild(d); };
  if (eventsTab === 'rivals') {
    D.RIVALS.forEach((rv, i) => {
      const locked = i > save.rivalsBeaten;
      const beaten = i < save.rivalsBeaten;
      const c = card(locked ? 'locked' : 'open', `
        <div class="card-tier">${locked ? 'LOCKED' : beaten ? 'BEATEN' : 'NEXT UP'} \u00B7 RIVAL ${i + 1}</div>
        <div class="card-title">${rv.name}</div>
        <div class="card-sub">${rv.crew} \u00B7 ${rv.carName} \u00B7 ${Math.round(D.ROUTES[rv.route].len)} m</div>
        <div class="card-streets">${streetsOf(rv)}</div>
        <p class="card-quote">${locked ? `Beat ${D.RIVALS[i - 1].name} to unlock this rival.` : `"${rv.quote}"`}</p>
        <div class="card-meta"><span>PRIZE <b>${money(rv.prize)}</b></span><span>RESPECT <b>+${rv.respect}</b></span><span>BEST <b>${fmtTime(save.best[rv.id])}</b></span></div>
        <button class="btn ${locked ? '' : 'btn-main'}" data-kind="rival" data-idx="${i}" ${locked ? 'disabled' : ''}>${locked ? 'LOCKED' : beaten ? 'REMATCH' : 'CHALLENGE'}</button>
      `);
      if (!locked) c.querySelector('button').addEventListener('click', () => startRaceNow('rival', rv));
    });
  } else if (eventsTab === 'sprints') {
    for (const ar of D.SF_AREAS) {
      const races = D.SPRINTS.filter((sp) => sp.area === ar);
      if (!races.length) continue;
      area(ar);
      for (const sp of races) {
        const c = card('open', `
          <div class="card-tier">STREET RACE \u00B7 ${ar.toUpperCase()} \u00B7 ${sp.ai.length + 1} CARS</div>
          <div class="card-title">${sp.name}</div>
          <div class="card-sub">${Math.round(D.ROUTES[sp.route].len)} m \u00B7 ${D.ROUTES[sp.route].traffic} traffic cars</div>
          <div class="card-streets">${streetsOf(sp)}</div>
          <p class="card-quote">${sp.desc}</p>
          <p class="card-tip">${sp.tip || ''}</p>
          <div class="card-meta"><span>PRIZE <b>${money(sp.prize)}</b></span><span>RESPECT <b>+${sp.respect}</b></span><span>BEST <b>${fmtTime(save.best[sp.id])}</b></span></div>
          <button class="btn btn-main" data-kind="sprint">RACE</button>
        `);
        c.querySelector('button').addEventListener('click', () => startRaceNow('sprint', sp));
      }
    }
  } else if (eventsTab === 'checkpoints') {
    D.CHECKPOINTS.forEach((cp) => {
      const c = card('open', `
        <div class="card-tier">CHECKPOINT RUSH \u00B7 TIME ATTACK</div>
        <div class="card-title">${cp.name}</div>
        <div class="card-sub">${Math.round(D.ROUTES[cp.route].len)} m \u00B7 start ${cp.startTime}s \u00B7 +${cp.bonus}s per gate</div>
        <div class="card-streets">${streetsOf(cp)}</div>
        <p class="card-quote">${cp.desc}</p>
        <p class="card-tip">Handling and engine upgrades help on the climb; every gate adds time.</p>
        <div class="card-meta"><span>PRIZE <b>${money(cp.prize)}</b></span><span>RESPECT <b>+${cp.respect}</b></span><span>BEST <b>${fmtTime(save.best[cp.id])}</b></span></div>
        <button class="btn btn-main">START</button>
      `);
      c.querySelector('button').addEventListener('click', () => startRaceNow('checkpoint', cp));
    });
  } else {
    const c = card('open', `
      <div class="card-tier">ENDLESS \u00B7 NO CLOCK \u00B7 NO RULES</div>
      <div class="card-title">CRUISE SAN FRANCISCO</div>
      <div class="card-sub">Real SF streets \u00B7 traffic \u00B7 hills \u00B7 neon \u00B7 fog</div>
      <p class="card-quote">Start at the Dragon Gate on Grant Avenue and ride through Chinatown, Lombard, Market Street, the Embarcadero and the Golden Gate Bridge. Leave whenever you want.</p>
      <div class="card-meta"><span>DISTANCE DRIVEN <b>${(save.distance / 1000).toFixed(1)} km</b></span><span>RIDE <b>${D.CAR_BY_ID[save.carId].name}</b></span></div>
      <button class="btn btn-main">FREE ROAM</button>
    `);
    c.querySelector('button').addEventListener('click', () => startFreeRoam());
  }
}

function setEventsTab(tab) { eventsTab = tab; renderEvents(); }

export { openEvents, setEventsTab };
