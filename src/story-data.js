/* SF Underground - Phase 7 story data (classic script, file:// safe, no build step).
   Original writing: an eight-chapter story that moves district by district across the real SF map.
   Each chapter has a crew, a story beat, races that unlock in order and a boss race.
   All people and crews are fictional. Real places and history are treated with respect. */
(function () {
  'use strict';

  var CAST = [
    {
      id: 'wrench', name: 'REY "WRENCH" BAUTISTA', short: 'WRENCH', role: 'Mechanic & mentor', year: '36',
      crew: 'Your corner', crewFull: 'Bautista Bros. Garage, SoMa', district: 'SoMa', side: 'ally',
      color: '#19e3ff', bg: '#07202e', skin: '#b9774c', skinShade: '#8f5a37', hair: '#17120f', hairStyle: 'beanie', hat: '#0f5f7a',
      outfit: 'work', outfitColor: '#16313f', outfitTrim: '#19e3ff', facial: 'stubble', mouth: 'grin', brow: 'thick', eyes: '#2a1a12', earrings: null, glasses: null, acc: null,
      trait: 'Brakes before ego.',
      bio: 'Rey Bautista has fixed cars in SoMa since he was tall enough to see over a fender. He keeps a pot of adobo on the hot plate, calls every customer "boss", and has never let a car leave with a bad brake pad. When your engine makes a strange noise at midnight, he is the first person you call.'
    },
    {
      id: 'arjun', name: 'ARJUN MEHTA', short: 'ARJUN', role: 'Tuner & route strategist', year: '29',
      crew: 'Your corner', crewFull: 'Mission Bay, after standup', district: 'Mission Bay', side: 'ally',
      color: '#35d6a4', bg: '#062420', skin: '#a9703f', skinShade: '#84532c', hair: '#0d0b0a', hairStyle: 'crop',
      outfit: 'hoodie', outfitColor: '#1d2a3a', outfitTrim: '#35d6a4', facial: 'beard', mouth: 'smirk', brow: 'thick', eyes: '#231510', earrings: null, glasses: 'rect', acc: 'headphones',
      trait: 'Ships the tune on Friday.',
      bio: 'Arjun Mehta writes software in Mission Bay and tunes cars after standup. His startup built an app that found parking spots, then pivoted to selling parking spots, then pivoted again to a spreadsheet with extra steps. The investors called it a platform and gave him a Series B. He is still waiting for the app to work. His route maps, though, are real, and they are very good.'
    },
    {
      id: 'simone', name: 'SIMONE HOLLOWAY', short: 'SIMONE', role: 'Race promoter', year: '44',
      crew: 'Your corner', crewFull: 'The ledger, Fillmore', district: 'Fillmore', side: 'ally',
      color: '#ffc24b', bg: '#2a1608', skin: '#6b4226', skinShade: '#4d2c17', hair: '#15100e', hairStyle: 'locs',
      outfit: 'blazer', outfitColor: '#3a2410', outfitTrim: '#ffc24b', facial: 'none', mouth: 'smile', brow: 'arched', eyes: '#1b0e08', earrings: 'hoop', glasses: null, acc: 'chain',
      trait: 'The calendar is law.',
      bio: 'Simone Holloway books the races from a jazz room on Fillmore her family kept open through three rent hikes. The old club strip was called the Harlem of the West, and she keeps that history in the room, in the music and in the ledger. No race starts in this city without her word. She writes the whole season in pencil and never crosses out a promise.'
    },
    {
      id: 'jax', name: 'JAX REYES', short: 'JAX', role: 'Crew boss, muralist & lowrider builder', year: '27',
      crew: 'Mission Mischief', crewFull: 'Mission Mischief · 24th Street', district: 'Mission District', side: 'boss',
      color: '#ff3b7a', bg: '#33091c', skin: '#b6794a', skinShade: '#8e5a33', hair: '#120d0a', hairStyle: 'beanie', hat: '#2a2f3a',
      outfit: 'work', outfitColor: '#3a1420', outfitTrim: '#ff3b7a', facial: 'goatee', mouth: 'grin', brow: 'thick', eyes: '#24140c', earrings: null, glasses: null, acc: 'chain',
      trait: 'Every wall remembers.',
      bio: 'Jax Reyes paints murals on Balmy Alley and builds lowriders that lean at the stop light on 24th. Third generation in the Mission. His crew, Mission Mischief, remembers every wall that was painted over and every wall that is still standing. He races fair and he wins a lot. He also carries spare paint caps in every pocket.'
    },
    {
      id: 'danny', name: 'DANNY FONG', short: 'DANNY', role: 'Line cook & night runner', year: '23',
      crew: 'Bayline Syndicate', crewFull: 'Bayline Syndicate · Chinatown', district: 'Chinatown', side: 'boss',
      color: '#ffd24a', bg: '#33230a', skin: '#cb9768', skinShade: '#a37248', hair: '#0c0b0b', hairStyle: 'crop',
      outfit: 'hoodie', outfitColor: '#3a2410', outfitTrim: '#ffd24a', facial: 'none', mouth: 'smile', brow: 'arched', eyes: '#1a100a', earrings: null, glasses: null, acc: null,
      trait: 'Folds corners at midnight.',
      bio: 'Danny Fong works the dumpling line in Chinatown before sunrise and the gears on Grant Avenue after dark. He knows every bump between the Dragon Gate and Portsmouth Square, the first public square in the city. He is saving up to open his own little shop with his aunt. His hands are fast. His brakes are faster.'
    },
    {
      id: 'nadia', name: 'NADIA VOLKOV', short: 'NADIA', role: 'Crew boss, Bayline Syndicate', year: '31',
      crew: 'Bayline Syndicate', crewFull: 'Bayline Syndicate · North Beach', district: 'North Beach', side: 'boss',
      color: '#b6ff1a', bg: '#14220a', skin: '#e0b090', skinShade: '#b98a68', hair: '#d9c07a', hairStyle: 'bob',
      outfit: 'blazer', outfitColor: '#1d2a10', outfitTrim: '#b6ff1a', facial: 'none', mouth: 'smirk', brow: 'arched', eyes: '#3a2c12', earrings: 'stud', glasses: null, acc: null,
      trait: 'Midnight is hers.',
      bio: 'Nadia Volkov grew up with a stopwatch in her hand and a rally notebook on the kitchen table. She came to San Francisco for a job on the waterfront, stayed for the hills and never looked back. She runs North Beach after midnight with a red pen and a lime-green Lamborghini. Polite off the road, ruthless on it.'
    },
    {
      id: 'vera', name: 'VERA MOROZOVA', short: 'VERA', role: 'Cable car mechanic, hill specialist', year: '34',
      crew: 'Crooked Line', crewFull: 'Crooked Line · Russian Hill', district: 'Russian Hill', side: 'boss',
      color: '#7fdcff', bg: '#0a2030', skin: '#e3b494', skinShade: '#bd8d6c', hair: '#5a3a22', hairStyle: 'bun',
      outfit: 'overalls', outfitColor: '#16324a', outfitTrim: '#ffc24b', facial: 'none', mouth: 'calm', brow: 'flat', eyes: '#2c1c10', earrings: null, glasses: null, acc: null,
      trait: 'Brake before the turn.',
      bio: 'Vera Morozova maintains the cables and grips that haul San Francisco up its steepest streets. She knows the grade of every block on Russian Hill by the sound an engine makes on it. She runs the Crooked Line crew one car at a time, quietly, and she has never taken a turn too fast. Her brakes sing in tune.'
    },
    {
      id: 'dante', name: 'DANTE CRUZ', short: 'DANTE', role: 'Crew boss, Fog City Kings', year: '30',
      crew: 'Fog City Kings', crewFull: 'Fog City Kings · Haight Street', district: 'Haight-Ashbury', side: 'boss',
      color: '#b6ff1a', bg: '#17240a', skin: '#a06a40', skinShade: '#7c4e2b', hair: '#1b1310', hairStyle: 'beanie', hat: '#7a3a10',
      outfit: 'jacket', outfitColor: '#24310f', outfitTrim: '#b6ff1a', facial: 'moustache', mouth: 'smile', brow: 'thick', eyes: '#24160d', earrings: null, glasses: 'shades', acc: null,
      trait: 'No engines near the bison.',
      bio: 'Dante Cruz sells vintage concert posters on Haight and keeps the Fog City Kings in line. He knows what was magic about the Summer of Love in 1967 and what got messy, and he respects both. His rule is simple: no clipping the park, no scaring the bison, no cheap wins. He has a poster of every band that ever played for free in the park.'
    },
    {
      id: 'sunny', name: 'SUNNY PHAM', short: 'SUNNY', role: 'Surf instructor & board shaper', year: '28',
      crew: 'Dusk Patrol', crewFull: 'Dusk Patrol · Ocean Beach', district: 'Sunset & Ocean Beach', side: 'boss',
      color: '#ff9d3c', bg: '#2e1604', skin: '#d3a070', skinShade: '#ab7a4d', hair: '#0f0d0c', hairStyle: 'ponytail',
      outfit: 'hoodie', outfitColor: '#3a2008', outfitTrim: '#ff9d3c', facial: 'none', mouth: 'smile', brow: 'arched', eyes: '#1c120c', earrings: 'stud', glasses: null, acc: null,
      trait: 'Wind drops at two.',
      bio: 'Sunny Pham shapes surfboards on the Sunset side and teaches beginners at Ocean Beach on Saturday mornings. She knows which tide brings the best glass and which one brings the cold. Her crew, Dusk Patrol, rides the Great Highway when the wind drops at two and the fog lies flat on the sand like a blanket.'
    },
    {
      id: 'mika', name: 'MIKA SOL', short: 'MIKA', role: 'Crew boss, Marina Mirage', year: '29',
      crew: 'Marina Mirage', crewFull: 'Marina Mirage · Marina Green', district: 'Marina & Presidio', side: 'boss',
      color: '#3ea6ff', bg: '#071e36', skin: '#d9a983', skinShade: '#b38562', hair: '#26344f', hairStyle: 'bob',
      outfit: 'blazer', outfitColor: '#122c4a', outfitTrim: '#3ea6ff', facial: 'none', mouth: 'smirk', brow: 'arched', eyes: '#231c1a', earrings: 'hoop', glasses: null, acc: null,
      trait: 'Cool under pressure.',
      bio: 'Mika Sol runs Marina Mirage from the boardwalk near the Palace of Fine Arts, the grand promise the city built for the 1915 exposition and decided to keep. Cool under pressure, sharp on the brakes, always early. She gives every newcomer the same welcome: a map of the bends and a fair race.'
    },
    {
      id: 'crest', name: 'MARCUS "CREST" BELL', short: 'CREST', role: 'Bike courier, hill climber', year: '33',
      crew: 'Summit Line', crewFull: 'Summit Line · Twin Peaks', district: 'Twin Peaks', side: 'boss',
      color: '#c6a8ff', bg: '#1a1030', skin: '#5c3a22', skinShade: '#422817', hair: '#0f0c0b', hairStyle: 'afro',
      outfit: 'jacket', outfitColor: '#2a1c4a', outfitTrim: '#c6a8ff', facial: 'beard', mouth: 'smile', brow: 'thick', eyes: '#17100a', earrings: null, glasses: null, acc: null,
      trait: 'The climb is the point.',
      bio: 'Marcus Bell has delivered packages up every hill in this city on a bicycle, in the rain and in the fog. Twin Peaks is his favourite, because at 922 feet you can see all of San Francisco at once. He runs Summit Line and keeps the hill time attack honest: fair gates, no shortcuts, no traffic tricks.'
    },
    {
      id: 'kingpin', name: 'KINGPIN', short: 'KINGPIN', role: 'Crew boss, The Underground', year: '?',
      crew: 'The Underground', crewFull: 'The Underground · Downtown & the Bay Bridge', district: 'Downtown & SoMa', side: 'boss',
      color: '#ff1f4b', bg: '#2a060a', skin: '#c99a78', skinShade: '#a57656', hair: '#0b0b0d', hairStyle: 'helmet', hat: '#d3121f',
      outfit: 'racer', outfitColor: '#1a0a0d', outfitTrim: '#ff1f4b', facial: 'none', mouth: 'none', brow: 'none', eyes: '#0a0a0a', earrings: null, glasses: null, acc: null,
      trait: 'Nobody knows the name.',
      bio: 'Nobody knows the name behind the red helmet. The Underground owns the Bay Bridge after midnight and sets the price of respect downtown. KINGPIN does not cheat. KINGPIN does not have to. Beat them on the bridge, and the whole city hears about it before breakfast.'
    }
  ];

  var CAST_BY_ID = {};
  for (var i = 0; i < CAST.length; i++) CAST_BY_ID[CAST[i].id] = CAST[i];

  var CHAPTERS = [
    {
      id: 'mission', num: 1, district: 'MISSION DISTRICT', title: 'MURALS & LOWRIDERS',
      crew: 'Mission Mischief', color: '#ff3b7a', turf: '24th Street · Balmy Alley · Mission Street', boss: 'jax',
      beat: 'The Mission has told its stories in paint since the 1970s. Balmy Alley and Clarion Alley are outdoor museums, and on Sunday nights the lowriders still cruise Mission Street with the hydraulics humming. Jax Reyes and Mission Mischief hold 24th Street. You want a place on the wall? You earn it on the asphalt.',
      starts: [
        { who: 'wrench', text: '24th Street, near Balmy Alley. Look for the wall with the hummingbird. That is the door.' },
        { who: 'jax', text: 'Easy with the paint cans. That wall has been here longer than both of us, and it has seen better cars than yours.' },
        { who: 'you', text: 'I came to race, not to critique the art. Nice hummingbird, though.' },
        { who: 'jax', text: 'Ha. Then you know how this works. Beat me from 24th down to 16th, and your crew gets a panel on the wall.' }
      ],
      outro: [
        { who: 'jax', text: 'Okay. Okay! The wall is yours. I will even lend you a brush.' },
        { who: 'you', text: 'I will take the brush. The panel too.' },
        { who: 'wrench', text: 'First district down. Feel that? That is how respect starts.' }
      ],
      races: [
        { kind: 'sprint', id: 'spr_mission', label: 'WARM-UP', desc: 'Mission Street and Valencia, 24th to 16th.' },
        { kind: 'rival', id: 'jax', label: 'BOSS RACE', boss: true, desc: 'Jax Reyes in the purple Aston Martin. Winner gets the wall.' }
      ],
      reward: { cash: 1500, respect: 100, text: 'Mission Mischief hands over 24th Street. Your crew now has a panel on the Balmy Alley wall.' }
    },
    {
      id: 'chinatown', num: 2, district: 'CHINATOWN & NORTH BEACH', title: 'LANTERNS & NEON',
      crew: 'Bayline Syndicate', color: '#ffd24a', turf: 'Grant Avenue · Portsmouth Square · Columbus Avenue', boss: 'nadia',
      beat: 'Chinatown is the oldest Chinatown in North America, and Portsmouth Square is the first public square in the city. A few blocks north, North Beach keeps its Italian-American cafes, its neon and its late espresso. Nadia Volkov and her Bayline Syndicate run these streets once the lanterns come on.',
      starts: [
        { who: 'simone', text: 'Dragon Gate on Grant Avenue. The race starts when the lanterns come on. That is the only rule I have ever kept.' },
        { who: 'danny', text: 'Five in the morning I fold dumplings. Midnight I fold corners on Grant. Watch the gate posts. They do not move for anybody.' },
        { who: 'you', text: 'Noted. Gate posts are not part of the racing line.' },
        { who: 'nadia', text: 'Chinatown in the evening belongs to anyone brave enough. North Beach after midnight belongs to me. Show me you can have both.' }
      ],
      outro: [
        { who: 'nadia', text: 'You read the road like a local. I respect that. North Beach is yours until somebody faster comes along.' },
        { who: 'danny', text: 'Come by before five. Dumplings on the house. Racing tax.' },
        { who: 'simone', text: 'Two districts in one night. The calendar is filling up.' }
      ],
      races: [
        { kind: 'sprint', id: 'spr_chinatown', label: 'WARM-UP', desc: 'Dragon Gate, up Grant Avenue and over to Nob Hill.' },
        { kind: 'sprint', id: 'spr_northbeach', label: 'WARM-UP', desc: 'Columbus Avenue and Broadway around Washington Square.' },
        { kind: 'rival', id: 'nadia', label: 'BOSS RACE', boss: true, desc: 'Nadia Volkov in the lime Aventador. North Beach after midnight is the prize.' }
      ],
      reward: { cash: 2000, respect: 120, text: 'Bayline Syndicate hands over North Beach after midnight. Danny Fong keeps you fed.' }
    },
    {
      id: 'russianhill', num: 3, district: 'RUSSIAN HILL', title: 'THE CROOKED LINE',
      crew: 'Crooked Line', color: '#7fdcff', turf: 'Lombard Street · Hyde Street', boss: 'vera',
      beat: 'Russian Hill took its name from a hilltop cemetery where Russian sailors were buried in the 1800s. Today its famous block is Lombard Street: eight tight turns on a brick road, one way, downhill, with neighbours who still need to sleep. Vera Morozova and her Crooked Line crew do not race for glory. They race for the perfect line.',
      starts: [
        { who: 'vera', text: 'Quiet going up Hyde. People sleep here. The tourists leave by ten.' },
        { who: 'vera', text: 'Eight turns on Lombard. I work on the cables that pull this city uphill. I know what a good brake sounds like.' },
        { who: 'you', text: 'And what does a bad one sound like?' },
        { who: 'vera', text: 'Like an apology. Brake before the turn, not in it. Say good evening to the hill.' }
      ],
      outro: [
        { who: 'vera', text: 'Your brakes sound honest. That is the nicest thing I can say to a driver.' },
        { who: 'wrench', text: 'From her? That is a medal. Frame it.' }
      ],
      races: [
        { kind: 'sprint', id: 'spr_lombard', label: 'BOSS RACE', boss: true, bossName: 'Vera Morozova', desc: 'Vera on her home hill: Russian Hill, the Lombard switchbacks and Hyde Street.' }
      ],
      reward: { cash: 1800, respect: 120, text: 'Crooked Line opens Russian Hill. Vera puts in a good word for you with every mechanic on Hyde Street.' }
    },
    {
      id: 'haight', num: 4, district: 'HAIGHT & GOLDEN GATE PARK', title: 'FLOWERS & FEEDBACK',
      crew: 'Fog City Kings', color: '#b6ff1a', turf: 'Haight-Ashbury · Golden Gate Park', boss: 'dante',
      beat: 'In 1967 the Haight-Ashbury became the capital of the Summer of Love, and the shop windows here still carry the posters and the colour of that long, loud summer. Up the road, Golden Gate Park runs through the fog to Ocean Beach, and its main drive now belongs to bikes and walkers. Dante Cruz and the Fog City Kings keep the park bends clean.',
      starts: [
        { who: 'dante', text: 'Haight and Ashbury. Tie-dye in the windows, six gears on the asphalt. Both are real. Both are mine to look after.' },
        { who: 'dante', text: 'The Kings do not trash the park. No drifting into the bison paddock. No engines screaming past the old windmill at three in the morning. We are racers, not a menace.' },
        { who: 'you', text: 'Fair. What do the Kings want to see?' },
        { who: 'dante', text: 'One clean run through the park in the fog. Hold the long bends, keep it on the road. Do that, and the park is yours to call.' }
      ],
      outro: [
        { who: 'dante', text: 'Clean run. No paint traded, no grass touched. That is how a King drives.' },
        { who: 'you', text: 'And the park?' },
        { who: 'dante', text: 'The Kings will keep the lights on for you. Just keep the engines down near the bison.' }
      ],
      races: [
        { kind: 'sprint', id: 'spr_haight', label: 'WARM-UP', desc: 'Haight-Ashbury through Golden Gate Park on John F. Kennedy Drive.' },
        { kind: 'rival', id: 'dante', label: 'BOSS RACE', boss: true, desc: 'Dante Cruz in the orange Supra. One clean run in the fog.' }
      ],
      reward: { cash: 2000, respect: 130, text: 'Fog City Kings open the park roads. Your crew now has friends on Haight Street.' }
    },
    {
      id: 'sunset', num: 5, district: 'SUNSET & OCEAN BEACH', title: 'FOG LINE',
      crew: 'Dusk Patrol', color: '#ff9d3c', turf: 'Great Highway · Ocean Beach · Sunset Boulevard', boss: 'sunny',
      beat: 'The Sunset was built on sand dunes after 1906, when the city rebuilt itself block by block. At the western edge, the Great Highway runs along Ocean Beach, where the fog rolls in low and the pier lights look like small moons. Sunny Pham and the Dusk Patrol surf by day and race when the wind drops at two.',
      starts: [
        { who: 'sunny', text: 'Sunset was dunes once. People rebuilt here on sand and made it a neighbourhood. You learn to stay light on sand.' },
        { who: 'sunny', text: 'Ocean Beach at low tide, fog so thick the lights look like moons. That is my office. The Great Highway is my hallway.' },
        { who: 'you', text: 'Nice hallway. Is it open tonight?' },
        { who: 'sunny', text: 'Wind drops at two. The fog stays low. Bring your best speed and do not wake the seabirds.' }
      ],
      outro: [
        { who: 'sunny', text: 'You fly on the fog. Clean, quiet, fast. Next swell, you can borrow a board.' },
        { who: 'you', text: 'I will fall off.' },
        { who: 'sunny', text: 'Everyone falls off. Then you get back on. Same as racing.' }
      ],
      races: [
        { kind: 'sprint', id: 'spr_greathighway', label: 'WARM-UP', desc: 'Ocean Beach straight down the Great Highway.' },
        { kind: 'sprint', id: 'spr_sunset', label: 'BOSS RACE', boss: true, bossName: 'Sunny Pham', desc: 'Sunny and Dusk Patrol on the long haul: 19th Avenue, Sloat, then north on Sunset Boulevard.' }
      ],
      reward: { cash: 2400, respect: 150, text: 'Dusk Patrol opens the Great Highway. Sunny Pham and her crew watch your back out west.' }
    },
    {
      id: 'marina', num: 6, district: 'MARINA & THE PRESIDIO', title: 'COLD WATER, WARM ENGINES',
      crew: 'Marina Mirage', color: '#3ea6ff', turf: 'Marina Green · Palace of Fine Arts · Presidio · Golden Gate Bridge', boss: 'mika',
      beat: 'The Palace of Fine Arts was built as a promise for the 1915 Panama-Pacific Exposition, and the city decided to keep it. Beyond it, the Presidio and the shoreline lead straight onto the Golden Gate Bridge, opened in 1937. Mika Sol and Marina Mirage own these bends, and they test every newcomer with a smile.',
      starts: [
        { who: 'mika', text: 'Marina curves are mine. Watch the rotunda on the way in. In the Presidio, watch for the deer, not just for me.' },
        { who: 'arjun', text: 'I mapped the bridge approach, by the way. Incline is about four percent at the Presidio gate. My spreadsheet says launch at the toll plaza. My spreadsheet has never raced anyone, so, grain of salt.' },
        { who: 'you', text: 'I will take the salt. And the launch.' },
        { who: 'mika', text: 'Then let us see what your car says. Bring the car, leave the ego at the Palace.' }
      ],
      outro: [
        { who: 'mika', text: 'Marina Mirage does not lose often. When we do, we clap. That was a good drive.' },
        { who: 'arjun', text: 'For the record, the spreadsheet is now one and zero. I am putting that on my resume.' }
      ],
      races: [
        { kind: 'sprint', id: 'spr_embarcadero', label: 'WARM-UP', desc: 'Ferry Building to the piers to Fisherman\'s Wharf, then up to the Marina.' },
        { kind: 'sprint', id: 'spr_goldengate', label: 'WARM-UP', desc: 'From the Presidio up onto the Golden Gate Bridge.' },
        { kind: 'rival', id: 'mika', label: 'BOSS RACE', boss: true, desc: 'Mika Sol in the blue M3. Marina curves, the Palace and a fair race.' }
      ],
      reward: { cash: 2800, respect: 180, text: 'Marina Mirage opens the Marina and the bridge approach. Mika Sol spreads the word.' }
    },
    {
      id: 'twinpeaks', num: 7, district: 'TWIN PEAKS', title: 'THE SUMMIT',
      crew: 'Summit Line', color: '#c6a8ff', turf: 'Twin Peaks Boulevard · Christmas Tree Point', boss: 'crest',
      beat: 'Twin Peaks rises 922 feet, the highest point a road can reach in the city. On a clear night the whole map is visible from the top: the Mission, downtown, the Golden Gate and the fog pouring in through the gap. Marcus "Crest" Bell and Summit Line run a time attack here. Fair gates, no traffic tricks, just the hill and the clock.',
      starts: [
        { who: 'crest', text: 'Twin Peaks is 922 feet. I have climbed it on a bike, on foot and in a clutch. The road does not care which.' },
        { who: 'crest', text: 'From here you see all of it. Every neighbourhood in one look. That is why I keep the climb honest.' },
        { who: 'you', text: 'So the boss race is a time attack?' },
        { who: 'crest', text: 'Checkpoints, a tight margin, wide gates. Beat the clock and the summit is yours. Take a breath. The air is thinner up here.' }
      ],
      outro: [
        { who: 'crest', text: 'You beat my clock. On the hill, that means something. The summit is yours.' },
        { who: 'you', text: 'I can see my whole city from here.' },
        { who: 'crest', text: 'Now you know why we protect it.' }
      ],
      races: [
        { kind: 'sprint', id: 'spr_twinpeaks', label: 'WARM-UP', desc: 'Up Twin Peaks Boulevard to the lookout and back down to the Castro.' },
        { kind: 'checkpoint', id: 'cp_twinpeaks', label: 'BOSS RACE', boss: true, bossName: 'Marcus "Crest" Bell', desc: 'Summit Line time attack: every gate adds time, the clock does not wait.' }
      ],
      reward: { cash: 3200, respect: 220, text: 'Summit Line opens Twin Peaks. Your crew can call the best view in San Francisco home.' }
    },
    {
      id: 'downtown', num: 8, district: 'DOWNTOWN & SOMA', title: 'THE UNDERGROUND',
      crew: 'The Underground', color: '#ff1f4b', turf: 'Market Street · SoMa · Bay Bridge', boss: 'kingpin',
      beat: 'SoMa\'s warehouses and the long diagonal of Market Street run to the Bay Bridge, and after midnight the traffic thins to almost nothing. The tech boom rebuilt this district in a decade of glass. Rents went up, and many people who made the city what it is moved out. KINGPIN and The Underground hold the bridge, and nobody has beaten them in red.',
      starts: [
        { who: 'wrench', text: 'My lolo had a room off Kearny, back when that was Manilatown. A street can be a home. Remember that when the city changes.' },
        { who: 'arjun', text: 'I work in Mission Bay. My startup found parking spots, then we sold parking spots, then we sold a spreadsheet with extra steps. The investors called it a platform. I called it a spreadsheet. They gave me a Series B. I am not joking. Okay, I am a little joking.' },
        { who: 'simone', text: 'Downtown is the last stop on the calendar. KINGPIN. The red Aventador on the Bay Bridge. No one has come back with the crown.' },
        { who: 'kingpin', text: 'You want the crown? Come take it off my bumper on the Bay Bridge. Midnight, before the traffic comes back.' }
      ],
      outro: [
        { who: 'kingpin', text: 'Well driven. The Underground does not lose often. The city saw it, so the city is yours.' },
        { who: 'simone', text: 'Eight districts. Every hill, every beach, the bridge. The calendar is yours to write now.' },
        { who: 'arjun', text: 'I made you a spreadsheet of everything you won. It has one row. It says NUMBER ONE.' },
        { who: 'wrench', text: 'Look at that skyline. All of it belongs to the people who drive it. That is you, boss.' }
      ],
      races: [
        { kind: 'sprint', id: 'spr_market', label: 'WARM-UP', desc: 'Castro to the Ferry Building down the diagonal of Market Street.' },
        { kind: 'sprint', id: 'spr_soma', label: 'WARM-UP', desc: 'Folsom, Howard, 3rd and Townsend: a tight warehouse loop.' },
        { kind: 'sprint', id: 'spr_baybridge', label: 'WARM-UP', desc: 'SoMa onto the Bay Bridge and back under the LED lights.' },
        { kind: 'rival', id: 'kingpin', label: 'BOSS RACE', boss: true, desc: 'KINGPIN and the red Aventador. The final showdown on the Bay Bridge.' }
      ],
      reward: { cash: 6000, respect: 400, text: 'The Underground hands over downtown and the bridge. Your crew runs San Francisco after dark.' }
    }
  ];

  window.SFStoryData = { CAST: CAST, CAST_BY_ID: CAST_BY_ID, CHAPTERS: CHAPTERS, STATE_KEY: 'sf-underground-story-v1' };
})();
