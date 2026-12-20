import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/gen.01.part', "H4sIAAMpJ2sC/4VWbW/bNhD+7l9xC1BIgmnZTre1kMsBQdd0QdekiFtkmyYYskUnjC2SIOX6peh/3x0lOXbadDZsUeTdw+deSVkabSvQrjP5/eIaOI5ik1d3cSGtyksRtu/51NEznEzmcikmkyjqiI2YhdoItRe611KFBMQgMFaY2GyDKIqtyIvwfxVsPhPukQZRcDzNRqBkseFfvnYKMcdxqKKkA/iR+AbSwaVWIgErqpVVMHhYUroCqbx24v9TlfElMvDIUXeIyDSKc4O8CsT1ug1Qo9C58RRM5SaVrvIlH3Tm2sKakNf51u2pGEJepwFKBlkEr2D4MoGZVpVUK+GFZhyXZ0tcxo1LjpbgOzFA+RHk1vJ0xlSZeWGz4WbHByOYS+sq/tE2ILR5uGG7yBNotqtJeCIbJnfc6hXas4lYPdhFD+vzGjCh/aDLIfUaWbvPeb50Yi8t8OUBmz7FhhU7Ljc9Q2o9sztaRXSMFB9ArgpAOT545IL2027u4bL9EoIaQkfo1q3kVZSOfuO/JnDThopmDoJCWGEr2TuN+v3TjrFSVWFgUVxYH6qAkchNxLzT2F6b+SA0y3VuRHWu6UJMtJq4ygpRhapksMwr/NNtCmIguLH6PqR5mh7BVKAbKSVxWPChGL7cx+1R0jQW7pPgJ67K7/iLNE0TbZuvD6PtI8JLqqa7rdFVaNJB1kMnpsOst0MyC74Q29BE30Tp1bTwQVoQ8NuEqBYN98VhFdAMmxad66tPH9+MqQiJjpUFI3fkWKtsbZxPxuuz12/GsaxE6cLGPUph8ezNb3zEnC9LVHswZMEK/sjbuG/r1ENvLR4qvo4wcQneX4zHAQKjyUq1SUJS0XEuH6wu6iXMAirwlRMFPZsaH4FeHNecJM42V7fCJ5pSUW8YHcVRqVRmLTtAFZroDrMHwojp6wsdjY5b7JUtL+R96PVZo3Rks/2uzZdXH84+/gFO3AZMRqMn0anZsrVDD9sRePu6FGuyuMvXbi+HQDz9cDVOTfaQc6ScHXJBfyVeFH/pMDmo3cp1aXLff7H76sWjfHaG28KEKMvgNB7UVtYBd4epsvbuJorHpSJffa+jKE5Fla5l1pYSuT/4pOilCI6ChKya/UimGaa9IVVf0r4/OhHq5E/R6xn/4ptHkqbf9Njaa9gRiLozGQsatCBpBizA1AmSWsFHIvpaJ+E+qr7fORPRIUpNCg6Fo46sj+x7pxXkDib3Hb2qeHjS78P4HD5Rq7v1GtDDCsbGOM4VnGPazqSb6cY8KPIqZzDNF6LwnPV8vpSYs+jv" +
  "+F910iG497nxchDOIrhCb4y9Lk2T/62criptMYxXv0//hGE8iOGuqrCm+/31eh3TSV/vVuYm1va2P9Nma+XtXdXu8FYoYfMKOUy34GZWosH96Uoui56b09Z4H4C51SVcfRbW5M7B2YcLdEhewK3QpajsFsI7hMTo81IjHRz0K7tSiz56tMzttu8Esi1oVAlbSRpY4WQhMIXyZX+lZksElnMpiv5Sfpbqtuk/0d4Tr7W2hVTIFDOfdhVotUZTMMzYoeD5i/jFy18GdCpAb3h6Gv98Ohgw2IDIsYfBzj9HcIMpiueegNRvyfzd4wIjtkFZlN/hD49DPDYZxHGcYbJXdzCEElZKYkoinYii3eUnYuOzAC3DVjo+n1xdX7y9uMQL3BcilDSM/DmVtJQYLPAW9Cx+PsfRrh7B1xGiwjMI3/3F4N0/T+Ffnr1/M0b4k+7kPi5WpXH1MckAg7yyYpK7mZR194m6JwT6BNLN2d+PgG4YdhOTYyJgNvEwYPhN8BrYPYEf4NQVeYxUz/2Q01PXzzgO9v/OzvyjTsF7F1AtroMoXls820LkE7V3i1oG07ei24MvXVqOOv8Bv56CWVoLAAA=");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/gen.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.mkdirSync('scripts/osm-tools', { recursive: true });
fs.writeFileSync('scripts/osm-tools/gen.py', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/gen.' + String(i).padStart(2, '0') + '.part');
console.log('applied scripts/osm-tools/gen.py (2906 bytes)');
