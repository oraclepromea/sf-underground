/* SF Underground - Phase 7 Q9 race presentation data (classic script, file:// safe, no build step).
   One rival, one crew and one short line of trash talk for every race. Original writing only.
   Rival characters are the story cast in src/story-data.js (same portraits everywhere).
   Rival races use their own boss lines; sprints and the time attack use the crew whose turf they run through. */
(function () {
  'use strict';

  var RACE_RIVALS = {
    /* ---- boss races (rival ladder) */
    dante: {
      who: 'dante',
      line: 'Fog\'s thick tonight. Try to keep up, and keep off the grass.',
      winLine: 'Clean run. The Kings will tell people you earned it.',
      loseLine: 'The park stays mine. Come back when the fog lifts.'
    },
    mika: {
      who: 'mika',
      line: 'Marina curves are mine. Watch the Palace rotunda. It is still prettier than your lines.',
      winLine: 'Mirage does not lose often. When we do, we clap. Good drive.',
      loseLine: 'Cold water, warm engine. Try again when you can keep up with the tide.'
    },
    jax: {
      who: 'jax',
      line: 'Beat me from 24th down to 16th and I will paint your name on the wall.',
      winLine: 'Okay, okay. The wall is yours. I will even lend you a brush.',
      loseLine: 'The wall stays mine. Paint dries slow. So does your launch.'
    },
    nadia: {
      who: 'nadia',
      line: 'Chinatown in the evening belongs to anyone brave enough. North Beach after midnight belongs to me.',
      winLine: 'You read the road like a local. North Beach is yours until somebody faster comes.',
      loseLine: 'Midnight is mine. Come back at noon and I will show you where you went wrong.'
    },
    kingpin: {
      who: 'kingpin',
      line: 'You want the crown? Come take it off my bumper on the Bay Bridge.',
      winLine: 'Well driven. The city saw it. The city is yours.',
      loseLine: 'The Underground keeps the bridge. Next time bring more than a tune.'
    },

    /* ---- 14 street races */
    spr_embarcadero: {
      who: 'mika',
      line: 'The Ferry Building to the Wharf is my warm-up. Try not to lose to a warm-up.',
      winLine: 'Marina Mirage tips its cap. That was a clean blast up the piers.',
      loseLine: 'Waterfront stays mine. I waved as I passed. Did you see?'
    },
    spr_market: {
      who: 'kingpin',
      line: 'Market Street is a long diagonal and a short memory. You will be a memory.',
      winLine: 'The Underground noticed you. Keep going.',
      loseLine: 'The line belongs to me. The tram tracks ate your launch.'
    },
    spr_soma: {
      who: 'danny',
      line: 'Five in the morning I deliver dumplings. Midnight I deliver a gap to you.',
      winLine: 'You are quick. Come by at five. First dumpling is on me.',
      loseLine: 'You missed the apex. Never miss the apex before five a.m.'
    },
    spr_baybridge: {
      who: 'kingpin',
      line: 'The bridge glows blue at night. Your tail lights will look nice on it.',
      winLine: 'The bridge remembers a fast car when it sees one.',
      loseLine: 'The LED lights saw me cross first. Next time.'
    },
    spr_chinatown: {
      who: 'danny',
      line: 'Grant Avenue climbs. The Dragon Gate is watching. Do not embarrass the gate.',
      winLine: 'Nice climb. The gate posts approve, and they never approve.',
      loseLine: 'Grant is steep. Even steeper when I am ahead of you.'
    },
    spr_lombard: {
      who: 'vera',
      line: 'Eight turns. Breathe out, brake early, and please do not hit the hydrangeas.',
      winLine: 'Brakes sounded honest. That is a compliment, take it.',
      loseLine: 'You braked in the turn. I told you. The hill is patient.'
    },
    spr_twinpeaks: {
      who: 'crest',
      line: '922 feet of fog and a wide view. Climb it like you mean it.',
      winLine: 'You climbed it clean. The summit looks good on you.',
      loseLine: 'The hill does not care how big the engine is. Only how you enter the hairpin.'
    },
    spr_marina: {
      who: 'mika',
      line: 'Marina Green, the rotunda, Fort Mason. It is a postcard. I will be in the frame.',
      winLine: 'Mirage gives you the bends and a nod. Fine drive.',
      loseLine: 'The postcard belongs to me. Nice backdrop though, right?'
    },
    spr_goldengate: {
      who: 'mika',
      line: 'Up the Presidio approach and onto the bridge. Watch the crosswind at the towers.',
      winLine: 'The bridge winds do not scare you. Good. Mirage approves.',
      loseLine: 'The crosswind took your line. It always takes the brave ones.'
    },
    spr_northbeach: {
      who: 'nadia',
      line: 'Columbus Avenue, Washington Square, espresso after. If you can still hold the cup.',
      winLine: 'You took North Beach clean. The espresso is on me.',
      loseLine: 'North Beach after midnight stays mine. Softly now, the neighbours are sleeping.'
    },
    spr_mission: {
      who: 'jax',
      line: '24th to 16th on Mission. Watch the curb-cut by the mural. It is moody.',
      winLine: 'Not bad. The wall could use a picture of that launch.',
      loseLine: 'The hummingbird on the wall was faster than you. I stand by that.'
    },
    spr_haight: {
      who: 'dante',
      line: 'Haight to the park. Keep it off the grass and off my bumper.',
      winLine: 'Clean and green. The Kings would let you into the park club.',
      loseLine: 'You clipped the long bend. The park forgives. The clock does not.'
    },
    spr_greathighway: {
      who: 'sunny',
      line: 'Ocean Beach at two. Fog low, lights like moons. Bring your best speed.',
      winLine: 'You fly on the fog. Next swell you can borrow a board.',
      loseLine: 'The Great Highway is long. Long enough to think about your launch.'
    },
    spr_sunset: {
      who: 'sunny',
      line: '19th Avenue, Sloat, then north. In the fog it feels like flying.',
      winLine: 'Dusk Patrol says nice work. Do not let it go to your head.',
      loseLine: 'Sunset took your gears. The fog gives nothing back.'
    },

    /* ---- time attack */
    cp_twinpeaks: {
      who: 'crest',
      line: 'Time attack. Checkpoints, tight margin, wide gates. Beat the clock if you can.',
      winLine: 'You beat my clock. On the hill that means something.',
      loseLine: 'The clock is undefeated tonight. Come back with a lighter car.'
    }
  };

  /* Magazine cover copy after big wins (original masthead and headlines, no real brands). */
  var MAGAZINE = {
    masthead: 'SF UNDERGROUND',
    tagline: 'WEEKLY \u00B7 SAN FRANCISCO AFTER DARK',
    coverLines: ['TEN HILLS, ONE NIGHT', 'LOWRIDERS, MURALS AND THE 24TH STREET WALL', 'FOG REPORT: LOW, FAST, GLORIOUS'],
    headlines: {
      rival: 'CROWNED IN THE FOG',
      sprint: 'FASTEST IN THE FOG',
      checkpoint: 'BEAT THE CLOCK'
    }
  };

  window.SFRaceCardsData = { RACE_RIVALS: RACE_RIVALS, MAGAZINE: MAGAZINE };
})();
