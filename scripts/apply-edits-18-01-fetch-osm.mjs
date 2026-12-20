import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/fetch-osm.01.part', "H4sIAAMpJ2sC/51VbXPiNhD+7l+xVbjDnuIXIGkolM6R4S5l5tKkSe9TkjLClkGHbTmSHMKE3G/vyjaEXNNOpjMMlta7z66eXT0++MGf8cyfUbWwDmAsVlkiaKRALxic5yy70pIxfUZzkGiHORMp03INhWIRaAEzumSgZOirOKKael8V2Of3TOZUKRhdTFqQCViyNWSMRSxyPMxi0Iwz2KHzXZJQZFryWaGFVC04H88+Q9sLPFhonau+769WK09ghCojUpp7Qs79UORryecLjeBfFJ2zPlx9mo5Hf46Gvk5zrM0VKgVzSFCh5LlWPhpcLUSi/JjpcDHFvYccKKbBLazx5HJIGo81St/dg3kiVrqMuAQ3B9JAR2KdTS4vzy+vhrYFQLalipoFl+bci5iPD59nGo2S4T95zdfLJb+nmnmhiGP23zF4eOWllCeeLMxp/Oo0W6i35VsWKffUWmmWvhLhWCU3tgOPcAAZTVkL7gqG7dfsQSNgIkKalC+QrTaBeFgy4pv1Xb32yghPP2hTAo/hGlyFzMUEbuH9e1gwnCs3hHZl28BcshzcO2g+NgdmDjNg4UJg8fSeQcMkIwPACguZQTCAmCMs8pbpGJrvVBNhOgR+xcedSRgLiaNbZBHwDHN0oDuASOCL6lVqzNjpuoXXH26fyM4BcB4jNmzYYSETU7WbQjcIwP0NyBfFpDuas0z3AQcDEzA5LxO5s4InkY9zC/aW8DnXi2KGbU19IWmYsFziRaL+y0iHlNCjMGQ5wtI8T3hINReZ/1WJDN+KiiR3BeTdowGfmgqfCJpTNLvmWrl4oSn26INhwKkPUvJOGsabwBBIJwjezH8NAXUfyhaAWEKMZ4BGCnbDXoUG4pcSwoHZWjPlkF3ctlm1oezYd3h9A1T5obCUdbbMXq55Nt8iqYRhae1OuY1Exqzdo4L6NJp8/jg2uhTVSlYPjLUrom09WSgTNEmgEhFlJsDIXcj1GmYz8QB2KlCAVnRtkCRTPMI2c5q0YIV9hIRnS+VYf0zPRpPfh81rUei+6c/tteYpM7vOYXA7sIwcIMg1WaA24YJ8I3/toDdaFtlyg4ObYrM2iqH0RWaFNw9z4WIv8WYbNTW5q9BqWcdXmx1I7VYjlTunQW7t7rF33A1abrvT8Y7aP7Vw32v3qn23FzgDC394gFLnB03k6VQkWAOcoijBieTRnIEPF2VpXMAFlUtDk/3lym0HbQco3jPD5Qkaa3d74iKyGWb8goQLppC4k8vJ+PTjq9S1O/+fujextCPi56OaiOCoJOKwJubw0BDx" +
  "9vwvsu7Qj7doQVDRXGfrdo/+QXMls4AiPjVfUGEUqZouvI8bYA9c49w+O82enSom9934MLCMsmmesFLcXmn6cW931h556YGWFx44FrVH718G5xmj9xJjf7S2ospRTW3+Y9sxwlSdiOA0TRvcqySOvDYTR2YmTD9utg25Id9usCX7d6TIwgS/aTzmLNok/B6FY1pdcadxg11pGEb2id9nrZSRSkTOr85K8hRefRqtDYfVZ/5vGvQFwywJAAA=");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/fetch-osm.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.mkdirSync('scripts/osm-tools', { recursive: true });
fs.writeFileSync('scripts/osm-tools/fetch_osm.sh', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/fetch-osm.' + String(i).padStart(2, '0') + '.part');
console.log('applied scripts/osm-tools/fetch_osm.sh (2348 bytes)');
