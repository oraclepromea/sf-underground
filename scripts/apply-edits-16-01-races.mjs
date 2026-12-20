import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/races.01.part', "H4sIAAMpJ2sC/5VW227bOBB9z1cMsEAVA2pB664C+xA7TbxtUgR10D4UfaAlrk1EJg1dEgTF/vsORZG2ZUtBHwyQ8uHMOcO58C/g+Ue4FHTLXKAloy680Ned5KKu4OdlQWsXCilcqOqSsXqB3ye/JhffruaflvA3/L4Ah21XtMxozkrpoCnn034P3xrhuOD8oDUr/y2lqHH389KPPyQkidz3U8/7EJA0dJ3HDYODg87EVag4DUON8lM/HkQhzKDIOVu/Ji7y3NLyidUtxft2CctWEyx3JW+ZOdfyRdT4MyzjyIs7ln5I3ONzAxx7GO0723BBW8vK/dzsYF7w7Up5XvCiqOAdfJVlvbHuU5KYIKET57akooarZyYaZr37UwuJByBTY2XqRYpgJUWPXyFVvPKW3Z1ew52UuxFqqd8Z9TzPtYeOQpMQjxjPaTIIIr4FoYLFa84GEZ7nu86DLJ76d5BGFhGcOuoSgFcVl/oK7vUarjkmNs9quKaVEmf/eAdzin9JKzhEwx3NBF0Y3DGPKCSHWt4CeVMM3XdaMJFx2kOFNvU8lD+MGmWlhVdyS1vVS3lPYc7LrOHn8z0JbFX6eGEL+XJyX3ESegZD4iEMMbSIkuifAOLUGvGR9yOSqJg4MTNKR4vbUL7e6LJetEuoJdTYAh6wENvmwyosR56zfVWnaWc2iFLXHOsRJIZgiCTOY6IkNJgEu8NnuRFwA1+YECx/heuSP9sajEyLCuJwEKoF1S9c7Bh9qlpNj7iDB7UFVYjZeMPo9Sudwv2UiUz6Icg9dDCTTcGeVR8wUBv/ICZvQD0jMAjfgvqWQEBUOZe1LGgvXqNCdKDWOK7qDd4LTqw2VrfqA4ap/QKzAg+dTwDMT209nKq8OjpnGPgmTCFJvBOMHSnYyc1IwSVQzGGdfAXN2OBFJSQ0PRkL1zWn+6FKSGw7H+baMGzfUZC1M0P1vQ5qAUqWc0fXjaAnmDcoac0r+roqeb5mrWzlatZu4Wq3KyXNNucbS2SHpIfGb2SBTalf7WlH0o+DTkVn+vKf9wmZ2GZvpgpqGcON++xySBY5E2t8n+gMardwi3vzdhkYf/vSbwPKRSYLceZmyB4XjuFMRur+cMhDazNA345U9eo5C9TKhOK7YupClLKWPszUHr6qXlaNJCcxxTdVAZ7Lotmumqr/rLB9hARjqPBwIs4wRfJ9lf3R8CeYH84NL1asrE9A44y7OdjgkNGjYtku9/eArx2xhgVtioGRYQsojjHs0xSDeSzUDyN7g/EAwowUlcEnFGzrC4wW9bI8A1Ni" +
  "/rv4H1Toe6O6CwAA");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/races.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.mkdirSync('scripts/osm-tools', { recursive: true });
fs.writeFileSync('scripts/osm-tools/races.py', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/races.' + String(i).padStart(2, '0') + '.part');
console.log('applied scripts/osm-tools/races.py (3002 bytes)');
