#!/usr/bin/env node
'use strict';
/* აპის ხატულა: თამაშის საკუთარი ბორჯღალი (js/ui/skin.js) სამი სკნელის ფონზე. სურათებს წერს app/res-სა და icons-ში.
   გაშვება: node app/icon.js. ფაილები უკვე გიტშია; ეს მხოლოდ მაშინ არის საჭირო, როცა ხატულა იცვლება. */
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'); const { load } = require('../tests/load.js'); const N = 108;
const L = load(); L.run(`
  /* ფონი: ზემოთ ცა ვარსკვლავებით, შუაში მთები და ბაღი, ქვემოთ მიწის გული */
  globalThis.back = () => newPix(108, 108, p => {
    const sky = ramp('#0f1236 #1a1d52 #2a2c74 #45479c'), far = hex('#3a3f8e'), near = [hex('#1d5148'), hex('#2f7d55'), hex('#5cb566')], deep = ramp('#5a1830 #431329 #2e0f24 #1d0b1c');
    for (let y = 0; y < 108; y++) for (let x = 0; x < 108; x++) {
      const m = 50 + Math.abs(((x + 32) % 46) - 23) * .7 + Math.sin(x * .5) * .8, g = 66 + Math.sin(x * .085 + .6) * 3.2, d = (hashf(x, y, 9) - .5) * .5, sun = Math.max(0, 1 - Math.hypot(x - 54, y - 54) / 52); let c;
      if (y < g) c = y > m ? (y < m + 1.2 ? hex('#5a5fb4') : far) : p.tone(sky, .04 + y / 120 + sun * .5, x, y, .9);
      else if (y < g + 1.4) c = near[2]; else if (y < g + 3.6) c = near[1]; else if (y < g + 5) c = near[0]; else c = p.tone(deep, (y - g - 5) / 38 + d * .3 - sun * .2, x, y, .9);
      p.set(x, y, c);
    }
    for (const [x, y, s] of [[12, 20, 1], [30, 9, 0], [50, 14, 1], [71, 7, 0], [88, 17, 1], [98, 34, 0], [7, 41, 0], [21, 33, 0], [84, 40, 0]]) { p.set(x, y, C.gold[4]); if (s) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.set(x + a, y + b, hex('#8f8ad0')); }
    for (const [x, y] of [[14, 84], [27, 97], [46, 101], [66, 99], [82, 92], [95, 82], [58, 92], [36, 88]]) { p.set(x, y, C.fire[2]); p.set(x + 1, y, C.fire[1]); p.set(x, y + 1, C.fire[0]); }
  });
  /* ბორჯღალი; one: ერთფერი, Android 13-ის თემებისთვის */
  globalThis.wheel = (S, one) => newPix(108, 108, p => {
    const o = 54 - S / 2; for (let i = 0; i < 7; i++) { const w = Skin.wing(i, { lit: 1, s: S }); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = w.d[y * S + x]; if (c) p.set(o + x, o + y, one ? 0xffffffff : c); } }
    const R = S * .165; if (one) p.ball(54, 54, R - 1, R - 1, [0xffffffff]); else { p.ball(54, 54, R, R, INK); p.ball(54, 54, R - 1.3, R - 1.3, C.sun, { amb: .62 }); }
    if (!one) for (let k = 0; k < 2; k++) { const q = p.d.slice(); for (let y = 1; y < 107; y++) for (let x = 1; x < 107; x++) if (!q[y * 108 + x] && (q[y * 108 + x - 1] || q[y * 108 + x + 1] || q[(y - 1) * 108 + x] || q[(y + 1) * 108 + x])) p.set(x, y, INK); }
  });
`);
const raw = p => new Uint8Array(new Uint32Array(p.d).buffer);
/* ერთი სურათი მეორეს თავზე */
const over = (a, b) => { const r = Float64Array.from(a); for (let i = 0; i < r.length; i += 4) { const k = b[i + 3] / 255; for (let q = 0; q < 3; q++) r[i + q] = r[i + q] * (1 - k) + b[i + q] * k; r[i + 3] = 255 * (1 - (1 - r[i + 3] / 255) * (1 - k)); } return r; };
/* [x0, x0+w) კვადრატი size ზომაზე: ყოველი პიქსელი იმ ფართობის საშუალოა, რომელსაც ფარავს. cut: მომრგვალებული კუთხე */
function fit(s, x0, w, size, cut = 0) {
  const o = Buffer.alloc(size * size * 4), k = w / size, R = size * cut; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = x0 + x * k, b = x0 + y * k, c = [0, 0, 0, 0]; for (let j = Math.floor(b); j < b + k - 1e-9; j++) for (let i = Math.floor(a); i < a + k - 1e-9; i++) { const f = (Math.min(i + 1, a + k) - Math.max(i, a)) * (Math.min(j + 1, b + k) - Math.max(j, b)) / k / k, q = (j * N + i) * 4, z = s[q + 3] / 255 * f; for (let v = 0; v < 3; v++) c[v] += s[q + v] * z; c[3] += z; }
    let m = 1; if (cut) { const dx = Math.max(R - x - .5, x + .5 - size + R, 0), dy = Math.max(R - y - .5, y + .5 - size + R, 0); m = Math.min(1, Math.max(0, R - Math.hypot(dx, dy) + .5)); } const i = (y * size + x) * 4; for (let v = 0; v < 3; v++) o[i + v] = c[3] ? Math.round(c[v] / c[3]) : 0; o[i + 3] = Math.round(c[3] * m * 255);
  } return o;
}
const crc = b => zlib.crc32(b), chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([n, b, c]); };
function png(d, size, solid) { const n = solid ? 3 : 4, rows = Buffer.alloc((size * n + 1) * size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let v = 0; v < n; v++) rows[y * (size * n + 1) + 1 + x * n + v] = d[(y * size + x) * 4 + v]; const h = Buffer.alloc(13); h.writeUInt32BE(size, 0); h.writeUInt32BE(size, 4); h[8] = 8; h[9] = solid ? 2 : 6; return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); }

const S = 64, B = raw(L.run('back()')), W = raw(L.run(`wheel(${S})`)), M = raw(L.run(`wheel(${S}, 1)`)), all = over(B, W), OUT = process.argv[2] || path.join(__dirname, '..'), put = (f, b) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); };
for (const [k, z] of [['mdpi', 1], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) { const n = N * z, d = 'app/res/mipmap-' + k + '/'; put(d + 'icon_back.png', png(fit(B, 0, N, n), n, 1)); put(d + 'icon_front.png', png(fit(W, 0, N, n), n)); put(d + 'icon_mono.png', png(fit(M, 0, N, n), n)); }
/* Android 7 ფენებს არ იცნობს: მისთვის მზა სურათი */
for (const [k, n] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) put('app/res/mipmap-' + k + '/icon.png', png(fit(all, 16, 76, n, .2), n));
/* ბრაუზერისა და iPhone-ისთვის */
put('icons/icon-192.png', png(fit(all, 16, 76, 192, .2), 192)); put('icons/icon-512.png', png(fit(all, 16, 76, 512, .2), 512)); put('icons/full-512.png', png(fit(all, 6, 96, 512), 512, 1)); put('icons/touch-180.png', png(fit(all, 14, 80, 180), 180, 1));
