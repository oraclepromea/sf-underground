import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/build-sfdata.01.part', "H4sIAAMpJ2sC/11SXWvbMBR99684U0NJwB8NLXsI7KEjDAYLgWZ7LrJ1HavYkpCuyUrZf9917EE7I8zV/Tzn6N58qmrrqlqnLrvBE9Wj7U1Cik2VWqNZly8JbfQDjoHciSMRH3RA9Npgiu9g/MX1ck3gjnA8HcC2pwTbwhEZMvkUcAjRv1DDKZdByQ6ht62VNO2MdBuZ5vrtA6Ju5HKx3EkNhTK8opqds3kmJ0YpbSYkEwism81/ABvvONp6ZB9TjuO+/oFteTcV/Ur6TDtMlJGaaAOnyqehYO/7VF0FKBbuknH91lFfFlZnD/ZYnb497x9/PuYw1OqxZ1Q8BJGskE45dC2EsP2Mw9cczrOgGQbLTGaTJWIUNHoEG6TW9tn++9MXtVo3BvI3Njo9kJh3aqNwe4twMRuV0e/gI2OZK/lvi7kr3o3+o7IrL7WSplVL3HTP4hYiKguv3Hl3v8RmEVUmuguetHjLcjofXl9GN52H+rgS8bopPK/GPzVU9hfzQyQ/TwIAAA==");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/build-sfdata.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.mkdirSync('scripts/osm-tools', { recursive: true });
fs.writeFileSync('scripts/osm-tools/build-sfdata.sh', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/build-sfdata.' + String(i).padStart(2, '0') + '.part');
console.log('applied scripts/osm-tools/build-sfdata.sh (591 bytes)');
