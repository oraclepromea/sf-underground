import fs from 'node:fs';

function resolve(file, replacements) {
  let s = fs.readFileSync(file, 'utf8');
  for (const rep of replacements) {
    const m = '<<<<<<< HEAD';
    const e = '>>>>>>> origin/phase-7-story';
    const i = s.indexOf(m);
    if (i < 0) throw new Error('no start marker in ' + file);
    const j = s.indexOf(e, i);
    if (j < 0) throw new Error('no end marker in ' + file);
    s = s.slice(0, i) + rep + s.slice(j + e.length);
  }
  fs.writeFileSync(file, s);
}

resolve('index.html', [
  '  <!-- RENDERFX -->\n  <link rel="stylesheet" href="./css/renderfx.css">\n  <!-- PHASE6 --><link rel="stylesheet" href="./css/sound.css">\n  <!-- PHASE-7 STORY: story mode overlay and cast portrait styles (src/story.js builds the overlay at boot). -->\n  <link rel="stylesheet" href="./css/story.css">\n  <!-- PHASE-7 Q9: race presentation cards (rival portrait, crew, trash talk, live route picture, magazine cover). -->\n  <link rel="stylesheet" href="./css/racecards.css">',
  '<!-- PHASE-7 STORY: classic scripts, file:// safe, no build step. story.js injects the STORY button and its overlay. -->\n<script src="./src/story-data.js"></script>\n<script src="./src/story-portraits.js"></script>\n<script src="./src/story.js"></script>\n<!-- PHASE-7 Q9: race presentation. racecards.js builds the intro cards, race select cards, results strip and magazine cover. -->\n<script src="./src/racecards-data.js"></script>\n<script src="./src/racecards.js"></script>',
]);

resolve('src/main.js', [
  "  audio.setAmbience(name === 'garage' ? 'garage' : name === 'race' ? 'race' : 'city'); // PHASE6\n  // STORY HOOK: tell the standalone story overlay (src/story.js) when another screen takes over.\n  if (window.SFStory && typeof window.SFStory.onScreen === 'function') window.SFStory.onScreen(name);",
]);
