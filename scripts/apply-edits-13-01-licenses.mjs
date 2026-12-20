import fs from 'node:fs';
import zlib from 'node:zlib';
const dir = 'scripts/.b64';
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/licenses.01.part', "H4sIAAMpJ2sC/4VW21IjOQx9z1eohhdCJelkYLem8gYBZpiFIcWl9hW320madFtdtptMtvih/Y39sj1ydy4wteyL07alI1k6knJA17k2VhtPymakncny4Dud+0t6tJlxc8c1zlMsBWTCIndZv1IurClTQUWlYH6G2hk/oNOiIA4L40hzZnpUYi18j/xy3QNGXmS5ncteQBuLj1eknCF2+Ty3qqAVuyWVKjM0Yyf2PFWOn40Og07n4IBuK2PvgzMm3Kiq8aFPt+fpNY0Gw06nT/dcO23G7wQ12+DytA7sYH8RQuXHSbJarQYMOR/lSlUN2M0TzdUa7iwC0NroNHB0DnOp8mZzTIdiuSumd6ACKH5pLku2PkIWIu+NTzhLi2TUHybAnsRgj+noaPuUf/7+0G+xdnQE1T8XKhBCU3uTjcmxymhuuDTBIdBxqwvlYRCxjlhkVdnmuMBSKkRZMzskRAVcSLDvlaVLp6zOveYeZbyyBaAMMrwADeYL/Bq6fTGuAjadTq96m9yIDFPBGhkUL6LhvKyKfJbjTsymaomv3ELuyTud+Jm8ePDsn+hwpdZQ2LkodkYn5BRCDMtwsDugBxzOIUJ+wSsfZRq6Etu4K1VuYd3WA0RIpMHf/AVGs03acP/eNoLIs5kBENVC+IjkxcyGVOC3K4Xcdk1VnSKVEnZoRdHoEYLXbmMWy9oHWhpTNQF7m9DGZXmlXwjzVZEvzVZX3GyIrso0NzZMvm7rC0SfTIbveb6V2zGwPdLzATi4T+JWHaWNuDiPZB22L8o4Rg/JzrUKOdvuDg4u4+jF7BO6UWu0kr+M4wS4b0n9sHEbpN5zEj78QmE6VOgcoz/636dfyZvgG/Z50KlljzN9PIGFjMqTL0X++/TiK0nAfj9p4v54d+23Od52JWS5O+50XukUBRHolZAGj/RU8v0o1oX8rxDo9/v0Zo1K1UIVYXg8wqHmgh2Iyg4OSKGhKKxBLbzSCtBSeD5qnblcL/1o+NvHSqmI7RpjVJ2wRcCDGR6ffKysW8H/0j/5stHHr2OeNfdTNAYwejj8nwdVyKzUtQ+11vzOyFS94Ps+MIRHn798jOTzzKxUsURW23EiEDcmqGJ4/Plj3VKkSAZOY/hSaXSk4ej4A7UemTL3HoyF0Fz6IJrTCnwHglTWwwLFCFqgnm6uHvZracP4IBLPkem9dvZF3j29oLWza+77zUXTwbaYmh0G3wVaig4TLiv2Bj7eGektUyXOPVrUU3FWMJfNwW0dqjrId3ewX61wbleE8zws6lQKOildxpw2TsBkkhbY" +
  "ZeYlub6aXPy4v4iP/MEhlpY8b8rFmr4pOE/fzu+u/JupTYeoyO4YYQyIW2oy1FjTbDG1pUDnxhqnQmzeca6Lk4LTQib7+NDBPDJVgdaNnr8mhZ5iKvTVHYyV2SqSAnQnhOiDRyAabtG+A32y/OafBpZP8A/zxc6BpCrMFePHsWnGYRerv53Fm/kxPbvbvBGToWrfGf9s7GP7mHpkoWnMkueUwRyB+XWu/At93rjGLwkAAA==");
const parts = [];
for (let i = 1; i <= 1; i++) {
  const p = dir + '/licenses.' + String(i).padStart(2, '0') + '.part';
  if (!fs.existsSync(p)) { console.error('missing part ' + p); process.exit(1); }
  parts.push(fs.readFileSync(p, 'utf8'));
}
fs.writeFileSync('LICENSES.md', zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')));
for (let i = 1; i <= 1; i++) fs.unlinkSync(dir + '/licenses.' + String(i).padStart(2, '0') + '.part');
console.log('applied LICENSES.md (2351 bytes)');
