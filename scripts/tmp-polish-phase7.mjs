import fs from 'node:fs';

function replace(file, edits) {
  let s = fs.readFileSync(file, 'utf8');
  for (const [oldText, newText] of edits) {
    if (!s.includes(oldText)) throw new Error('polish text not found in ' + file + ': ' + oldText.slice(0, 60));
    s = s.replace(oldText, () => newText);
  }
  fs.writeFileSync(file, s);
}

replace('css/style.css', [
  ['.tab.active { color: #05121a; background: linear-gradient(180deg, #7df3ff, #19e3ff); border-color: transparent; box-shadow: 0 0 20px rgba(25, 227, 255, 0.4); }',
   '.tab.active { color: #020a10; font-weight: 900; background: linear-gradient(180deg, #d6fdff, #29e6ff); border-color: #e8ffff; box-shadow: 0 0 0 1px #e8ffff, 0 0 24px rgba(25, 227, 255, 0.65); text-shadow: none; }'],
  ['  #events .panel-head, #garage .panel-head { padding-right: 0; }\n  #audiobar { top: auto; bottom: 10px; right: 10px; }',
   '  #events .panel-head, #garage .panel-head { padding-right: 0; }\n  #events { padding-bottom: 64px; }\n  #audiobar { top: auto; bottom: 10px; right: 10px; }'],
]);

replace('src/racecards.js', [
  ["    var sub = info.kind === 'rival'\n      ? crewName + ' takes down ' + rv.name + ' of ' + rv.crew + ' in ' + info.def.name + '.'",
   "    var sub = info.kind === 'rival'\n      ? crewName + ' takes down ' + rv.name + ' of ' + rv.crew + ' on their home streets.'"],
]);
