'use strict';
/* ფონი: პარალაქსის ზოლები (512 პიქსელი, ჰორიზონტალურად უწყვეტი), მზე, მთვარე, ღრუბლები */
const BG = {};                                    // სახელი → {x, y, w, h}
const BGW = 512;
function artScenery() {
  const rows = [], add = (name, h, f) => { const p = new BandPix(BGW, h); f(p, h); rows.push({ name, p, h }); };
  class BandPix extends Pix { set(x, y, c) { x = mod(Math.floor(x), BGW); y = Math.floor(y); if (y >= 0 && y < this.h) this.d[y * BGW + x] = c; return this; } get(x, y) { x = mod(Math.floor(x), BGW); y = Math.floor(y); return y >= 0 && y < this.h ? this.d[y * BGW + x] : 0; } }
  const wrapd = (x, c) => { let d = x - c; d -= Math.round(d / BGW) * BGW; return d; };
  const dth = (r, t, x, y, k = .6) => r[clamp(Math.floor(t * r.length + BAYER[(y & 3) * 4 + (x & 3)] * k), 0, r.length - 1)];
  const wave = (seed, amp, per, oct = 3) => { const n = new Noise(seed); return x => n.fbm(x / BGW * per, 3.7, oct, per) * amp; };

  /* მთები: თითოეულ პიქსელს თავისი მწვერვალი ეკუთვნის, შუქი მარცხნიდან */
  const range = (p, h, seed, o) => {
    const g = new RNG(seed), n = new Noise(seed), { count, top, bot, slope, lit, dark, snow, line = .5, foot } = o, pk = [];
    for (let i = 0; i < count; i++) pk.push([(i + g.range(.1, .9)) * BGW / count, g.range(top, bot), g.range(slope * .8, slope * 1.25), g.range(-.22, .22)]);
    for (let x = 0; x < BGW; x++) {
      const jag = n.fbm(x / BGW * 32, 1.5, 3, 32) * 13;
      for (let y = 0; y < h; y++) {
        let best = null, bd = 1e9, od = 1e9; for (let i = 0; i < pk.length; i++) { const q = pk[i], d = wrapd(x, q[0]), e = q[1] + Math.abs(d) * q[2] + jag * clamp(Math.abs(d) / 14, .1, 1), f = e + n.at(x / BGW * 48, y / 11 + i * 7.31, 48) * 30 - q[1] * .15; if (e < bd) bd = e; if (y >= e && f < od) { od = f; best = [d, q]; } }
        if (y < bd) continue; const [d, q] = best, dy = y - q[1], side = d + dy * q[3] + n.at(x / BGW * 64, y / 8, 64) * 7 + n.at(x / BGW * 16, y / 30, 16) * 16, L = side < 0;
        const rib = n.at(x / BGW * 40 + y * .02, y / 26, 40) * .5 + n.at((x + (L ? y : -y) * .8) / 8, y / 40, 64) * .5, t = .55 + rib * .8 - (y / h) * .12;
        const sl = q[1] + h * line * (.32 + .2 * n.at(x / BGW * 26, 7.7, 26)) + Math.abs(rib) * 20 * (L ? 1 : 1.5);
        let c = snow && y < sl ? dth(L ? snow : o.snowd, .6 + rib * .7, x, y) : dth(L ? lit : dark, t, x, y);
        if (foot && y > h - foot) c = mixc(c, o.haze, ramp01(y, h - foot, h) * .85); p.set(x, y, c);
      }
    }
  };
  /* ტყის კონტური */
  const crowns = (p, h, seed, o) => {
    const g = new RNG(seed), { r, base, amp, n, rad, bush = 1 } = o, hv = wave(seed + 1, amp, 4), nz = new Noise(seed);
    const put = (cx, cy, R, k) => { for (let y = Math.floor(cy - R - 3); y < cy + R + 3; y++) for (let x = Math.floor(cx - R - 3); x < cx + R + 3; x++) { const dx = (x - cx) / R, dy = (y - cy) / (R * .9), q = Math.hypot(dx, dy) + nz.at(x / 3.3, y / 3.3) * .3; if (q < 1) p.set(x, y, dth(r, clamp(.52 - dx * .16 - dy * .3 + nz.at(x / 2.1, y / 2.1) * .34 + k, 0, .99), x, y, .3)); } };
    for (let i = 0; i < n; i++) { const x = (i + g.range(-.4, .4)) * BGW / n, y = base + hv(x), R = g.range(...rad), k = g.range(-.12, .12); if (o.trunk) p.rect(x - 1, y, g.int(2, 4), h - y, r[0]); put(x, y, R, k); if (bush) { put(x - R * .7, y + R * .5, R * .75, k - .1); put(x + R * .7, y + R * .55, R * .75, k - .16); } }
    for (let x = 0; x < BGW; x++) { const y0 = base + hv(x) + (o.fill ?? 14); for (let y = Math.floor(y0); y < h; y++) if (!(p.get(x, y) >>> 24) || y > y0 + 12) p.set(x, y, dth(r, .3 - ramp01(y, y0, h) * .28 + nz.at(x / BGW * 128, y / 4, 128) * .2, x, y, .3)); }
  };
  const firs = (p, h, seed, o) => {
    const g = new RNG(seed), { r, base, amp, n, tall, snow } = o, hv = wave(seed + 1, amp, 4), T = [];
    for (let i = 0; i < n; i++) T.push([(i + g.range(-.45, .45)) * BGW / n, g.range(...tall)]);
    T.sort((a, b) => b[1] - a[1]);
    for (const [cx, H] of T) { const by = base + hv(cx) + 12, k = g.range(-.14, .14), ti = Math.max(3, Math.round(H / 9)); for (let q = 0; q < H; q++) { const t = q / H, w = (t * H * .26 + ((t * ti) % 1) * H * .1) * (.7 + .3 * t); for (let x = -Math.ceil(w); x <= w; x++) if (Math.abs(x) <= w) { const e = (t * ti) % 1; p.set(cx + x, by - H + q, snow && e < .34 && x < w * .4 && hashf(x + 99, q, seed) < .8 ? dth(snow, .7 - e, x + 99, q, .3) : dth(r, clamp(.62 - x / (w + 1) * .3 - e * .25 + k, 0, .99), x + 200, q, .3)); } } }
    for (let x = 0; x < BGW; x++) for (let y = Math.floor(base + hv(x) + 6); y < h; y++) if (!(p.get(x, y) >>> 24)) p.set(x, y, dth(snow && y < base + hv(x) + 16 ? snow : r, .3 - ramp01(y, base, h) * .2, x, y, .3));
  };
  /* რბილი ბორცვები */
  const hills = (p, h, seed, o) => { const n = new Noise(seed), f = wave(seed + 2, o.amp, o.per ?? 5, 3); for (let x = 0; x < BGW; x++) { const y0 = o.base + f(x), sl = f(x + 3) - f(x - 3); for (let y = Math.floor(y0); y < h; y++) { const d = y - y0; let t = .66 - sl * .05 - d / h * .3 + n.at(x / BGW * 32, y / 14, 32) * .3; p.set(x, y, o.fn ? o.fn(x, y, d, t, n) : dth(o.r, clamp(t + (d < 2 ? .25 : 0), 0, .99), x, y)); } } return f; };
  /* ტაძრის პატარა სილუეტი გორაზე */
  const church = (p, x, y, r, s = 1) => { p.rect(x - 7 * s, y - 9 * s, 14 * s, 10 * s, r[2]); p.rect(x + 2 * s, y - 9 * s, 5 * s, 10 * s, r[1]); p.poly([[x - 8 * s, y - 9 * s], [x, y - 13 * s], [x + 8 * s, y - 9 * s]], r[0]); p.rect(x - 3 * s, y - 19 * s, 6 * s, 8 * s, r[2]); p.rect(x + s, y - 19 * s, 2 * s, 8 * s, r[1]); p.poly([[x - 4 * s, y - 19 * s], [x, y - 28 * s], [x + 4 * s, y - 19 * s]], r[0]); p.rect(x - s / 2, y - 17 * s, 1, 4 * s, r[0]); p.rect(x - 1, y - 5 * s, 2, 6 * s, r[0]); };
  const tower = (p, x, y, r, H = 30) => { p.rect(x - 4, y - H, 8, H + 2, r[2]); p.rect(x + 1, y - H, 3, H + 2, r[1]); p.rect(x - 6, y - H - 6, 12, 7, r[2]); p.rect(x + 2, y - H - 6, 4, 7, r[1]); p.poly([[x - 7, y - H - 6], [x, y - H - 11], [x + 7, y - H - 6]], r[0]); for (const q of [-4, 0, 4]) p.rect(x + q, y - H - 3, 1, 3, r[0]); p.rect(x - 1, y - H * .6, 1, 3, r[0]); };

  add('peaks', 170, (p, h) => range(p, h, 11, { count: 6, top: 8, bot: 66, slope: 1.02, lit: ramp('#8ba0cf #9db2da #b2c5e6'), dark: ramp('#6a7db4 #788cc0 #889ccb'), snow: ramp('#dbe6f8 #eef4ff #ffffff'), snowd: ramp('#a3b4de #b5c5e8 #c6d3f0'), line: .62, foot: 70, haze: hex('#a9bfe4') }));
  add('ridge', 150, (p, h) => { range(p, h, 23, { count: 9, top: 18, bot: 66, slope: .8, lit: ramp('#5f86a4 #7198b0 #86acbc'), dark: ramp('#456a90 #50769a #5c84a4'), foot: 60, haze: hex('#7fa6ba') }); });
  add('hills', 130, (p, h) => { const r = ramp('#3f7a78 #4e8c7e #62a186 #7ab68c #97ca94'), f = hills(p, h, 5, { base: 42, amp: 34, r }), n = new RNG(8); church(p, 118, 43 + f(118), ramp('#3d6a72 #a9b8a8 #d8dcc0')); tower(p, 330, 44 + f(330), ramp('#3d6a72 #86a098 #b4c4ac'), 20); for (let i = 0; i < 150; i++) { const x = n.range(0, BGW), y = 46 + f(x) + n.range(0, 60); if (Math.abs(x - 118) < 12) continue; p.ball(x, y, 4, 3.4, r); } });
  add('forest', 130, (p, h) => crowns(p, h, 31, { r: ramp('#1c4a4c #265c54 #34725c #478a62 #63a56a'), base: 42, amp: 26, n: 34, rad: [11, 17], fill: 16 }));
  add('firs', 140, (p, h) => firs(p, h, 41, { r: ramp('#1f4260 #2b5470 #3b6a80 #528492'), base: 74, amp: 22, n: 44, tall: [34, 66], snow: ramp('#b4cbe8 #dbe8f8 #ffffff') }));
  add('swamp', 130, (p, h) => { crowns(p, h, 53, { r: ramp('#2a4a40 #3a5e48 #4f7650 #6c8f58 #90a968'), base: 36, amp: 14, n: 20, rad: [12, 19], trunk: 1, bush: 0, fill: 46 }); const g = new RNG(4); for (let i = 0; i < 150; i++) { const x = g.range(0, BGW), H = g.range(10, 30); p.line(x, 96, x + g.range(-3, 3), 96 - H, ramp('#33503f #4a6a48 #708a54')[g.int(0, 2)]); } for (let x = 0; x < BGW; x++) for (let y = 92; y < h; y++) p.set(x, y, dth(ramp('#38585a #4a6e68 #648a78'), .5 + Math.sin(y * 1.4 + Math.sin(x / BGW * TAU * 5) * 2) * .25 - (y - 92) / 90, x, y)); });
  const stripes = ramp('#a8583c #c97a4a #dfa060 #eec588 #c4684a #f3dcb0 #b8644a #d88f5c');
  add('dunes', 140, (p, h) => { const f = hills(p, h, 61, { base: 34, amp: 46, per: 4, fn: (x, y, d, t, n) => { const q = d + n.at(x / BGW * 16, y / 40, 16) * 14, c = stripes[mod(Math.floor(q / 6.5), 8)]; return mixc(mulc(c, t > .62 ? 1.06 : t > .46 ? .96 : .84), hex('#e8b490'), .34); } }); });
  add('mesa', 130, (p, h) => { const n = new Noise(77), hv = wave(78, 1, 6, 2); const top = x => { const v = hv(x); return 46 - clamp((v + .06) * 7, 0, 1) * 30 + v * 8; }; for (let x = 0; x < BGW; x++) { const y0 = top(x); for (let y = Math.floor(y0); y < h; y++) { const d = y - y0, c = stripes[mod(Math.floor((y + n.at(x / BGW * 20, 1.2, 20) * 6) / 9), 8)], col = n.at(x / BGW * 90, y / 60, 90); p.set(x, y, mulc(mixc(c, hex('#8a4a40'), .3), d < 2 ? 1.12 : col > .16 ? .74 : col < -.2 ? 1.02 : .88)); } } for (let i = 0; i < 26; i++) { const x = 180 + (i % 9) * 11 + (i / 9 | 0) * 5, y = 50 + (i / 9 | 0) * 14; if (y > top(x) + 8) { p.ball(x, y, 3, 3.4, [hex('#4a2434')]); p.rect(x - 3, y, 6, 4, hex('#4a2434')); p.rect(x - 3, y + 4, 6, 1, hex('#f0c890')); } } });
  add('spires', 170, (p, h) => { range(p, h, 83, { count: 13, top: 20, bot: 96, slope: 2.6, lit: ramp('#5a4a86 #6c5a9a #8270ac'), dark: ramp('#3a2f62 #443872 #504280'), foot: 60, haze: hex('#6a5890') }); });
  add('castle', 160, (p, h) => {
    range(p, h, 97, { count: 10, top: 70, bot: 118, slope: 1.7, lit: ramp('#372a58 #443468 #533f78'), dark: ramp('#21183a #291e46 #322552'), foot: 10, haze: hex('#2a2048') });
    const r = ramp('#1a1230 #2a1e48 #3c2c60 #52407c'), tw = (x, y, w, H) => { p.rect(x, y - H, w, H + 40, r[1]); p.rect(x, y - H, Math.ceil(w * .4), H + 40, r[2]); for (let i = 0; i < w + 4; i += 4) p.rect(x - 2 + i, y - H - 5, 2, 5, r[2]); p.rect(x - 2, y - H - 1, w + 4, 3, r[3]); p.poly([[x - 3, y - H - 4], [x + w / 2, y - H - 24 - w * .6], [x + w + 3, y - H - 4]], r[0]); p.rect(x + w / 2 - 1, y - H + 8, 2, 5, hex('#ff70d8')); p.rect(x + w / 2 - 1, y - H + 24, 2, 5, hex('#c04cff')); };
    for (const [x, y, w, H] of [[230, 92, 12, 40], [252, 90, 16, 62], [276, 92, 11, 34], [294, 96, 13, 48], [204, 100, 11, 22]]) tw(x, y, w, H); p.rect(206, 86, 100, 40, r[1]); for (let x = 206; x < 306; x += 6) p.rect(x, 82, 3, 5, r[1]); for (let x = 214; x < 300; x += 13) p.rect(x, 98, 2, 5, hex('#e05ce0'));
  });
  add('sea', 90, (p, h) => { const g = new RNG(6), r = ramp('#2a6a9c #3a82ae #539cc0 #78b8d0 #a8d6e0'); for (let y = 10; y < h; y++) for (let x = 0; x < BGW; x++) p.set(x, y, dth(r, .78 - (y - 10) / 110 + Math.sin(y * (1.6 - y * .008) + Math.sin(x / BGW * TAU * 6 + y) * .8) * .1, x, y)); for (let i = 0; i < 150; i++) { const y = 11 + Math.pow(g.next(), 1.6) * 76, w = 3 + y * .16 * g.next(), x = g.range(0, BGW); p.line(x, y, x + w, y, hex(g.chance(.5) ? '#d2eef2' : '#8fc8da')); } });
  add('isles', 150, (p, h) => { const g = new RNG(19), rk = ramp('#6d84ba #869cd0 #a3b7e2 #c2d2f2'), gr = ramp('#d6b46a #ecd08a #fbe9b4'); for (const [cx, cy, w] of [[70, 60, 44], [186, 96, 30], [292, 46, 58], [420, 84, 40], [370, 30, 18]]) { for (let x = -w; x <= w; x++) { const u = x / w, H = (1 - u * u) * w * .7 * (1 + .5 * (hashf(cx + (x >> 2), 1) - .5)); for (let y = 0; y < H; y++) p.set(cx + x, cy + y, dth(rk, .8 - y / H * .5 - u * .3, cx + x + 512, cy + y)); for (let y = -3 - Math.floor((1 - u * u) * 3); y < 2; y++) p.set(cx + x, cy + y, dth(gr, .7 - u * .2 - y * .06, cx + x + 512, cy + y + 8)); } for (let i = 0; i < w / 7; i++) { const x = cx + g.range(-w * .7, w * .7); p.rect(x, cy - 12, 1, 8, rk[1]); p.ball(x, cy - 13, 5, 4.4, gr); } if (w > 50) church(p, cx, cy - 4, ramp('#8fa6d6 #dfe7f8 #ffffff')); if (w > 38) for (let y = 0; y < 60; y++) p.set(cx + w * .6 + Math.sin(y * .7) * .6, cy + y, hex(`#e8f4ff${(200 - y * 3).toString(16).padStart(2, '0')}`)); } });
  add('cloudsea', 120, (p, h) => { const g = new RNG(29), r = ramp('#b8cbee #cfddf6 #e4edfc #f6f9ff #ffffff'); for (let k = 0; k < 3; k++) for (let i = 0; i < 26; i++) { const x = g.range(0, BGW), R = g.range(12, 25), y = 32 + k * 20 + g.range(-6, 6); p.ball(x, y, R * 1.35, R * .8, r, { amb: .46 + k * .06, dif: .5 }); } for (let y = 72; y < h; y++) for (let x = 0; x < BGW; x++) if (!(p.get(x, y) >>> 24)) p.set(x, y, dth(r, .3, x, y)); });
  add('abyss', 400, (p, h) => { const n = new Noise(37), g = new RNG(12), r = ramp('#2c0f1c #481a22 #6c2826 #94402a #c46a34'); for (let y = 0; y < h; y++) for (let x = 0; x < BGW; x++) { const top = 110 + n.fbm(x / BGW * 12, 2.2, 3, 12) * 70, bot = 288 + n.fbm(x / BGW * 14, 8.2, 3, 14) * 60; if (y < top) p.set(x, y, dth(r, .2 + y / top * .12 + n.at(x / BGW * 60, y / 9, 60) * .25, x, y)); else if (y > bot) p.set(x, y, dth(r, .24 + n.at(x / BGW * 60, y / 9, 60) * .25 + ramp01(y, bot, h) * .3, x, y)); } for (let i = 0; i < 9; i++) { const x = (i + g.range(.2, .8)) * BGW / 9, w = g.range(8, 18); for (let y = 0; y < h; y++) { const ww = w * (.62 + Math.pow(Math.abs(y / h - .5) * 2, 2) * 1.1) + n.at(i * 9, y / 7) * 3; for (let q = -ww; q < ww; q++) p.set(x + q, y, dth(r, .32 - q / ww * .24 + n.at(q / 5 + i * 20, y / 9) * .2 + ramp01(y, 200, h) * .18, Math.floor(x + q) + 512, y)); } } });
  add('chains', 400, (p, h) => { const g = new RNG(15), r = ramp('#180a14 #28101c #3c1a24 #55262a'); for (let i = 0; i < 15; i++) { const x = (i + g.range(0, .9)) * BGW / 15, H = g.range(60, 170), w = g.range(8, 19); if (i % 3) for (let y = 0; y < H; y++) { const q = w * (1 - y / H); for (let k = -q; k < q; k++) p.set(x + k, i & 1 ? y : h - 1 - y, dth(r, .55 - k / w * .3, Math.floor(x + k) + 512, y)); } else for (let y = 0; y < h; y += 7) { const sw = Math.sin(y / h * Math.PI) * 12; p.ball(x + sw, y + 3, 2.6, 4, ramp('#301828 #4a2838 #6a3c48')); p.ball(x + sw, y + 3, 1, 2.2, [0]); } } });
  add('cavern', 256, (p, h) => { const c = cells(5, 7, 5, 1), n = new Noise(9), r = ramp('#0d0b1c #141128 #1c1934 #272344 #343058'); for (let y = 0; y < h; y++) for (let x = 0; x < BGW; x++) { const wx = x / 8 + n.at(x / 16, y / 16, 32) * 5, wy = y / 4 + n.at(x / 16 + 9, y / 16, 32) * 5, q = c(wx, wy); p.set(x, y, dth(r, clamp(.16 + (q.edge < .7 ? 0 : .1 + q.id * .24 - (q.dx + q.dy) * .035) + n.at(x / 8, y / 8, 64) * .16, 0, .95), x, y)); } });

  /* ცის სხეულები */
  const cel = new Pix(BGW, 96), sun = (x, lit, dark) => { for (let k = 0; k < 7; k++) { const t = new Pix(96, 96); borjgali(t, 48, 48, 44, { lit: 7, col: [hex('#ffd24a')], hole: .4, core: C.sun }); break; } cel.ball(x, 48, 19, 19, dark ? ramp('#5a1626 #8a2a2c #c2502c') : C.sun, { amb: .78 }); };
  sun(48); cel.ball(144, 48, 19, 19, ramp('#fff3c4 #fffbe8 #ffffff'), { amb: .8 }); cel.ball(144, 48, 13, 13, ramp('#fffbe8 #ffffff'), { amb: .8 });
  const mo = ramp('#8fa0cc #b8c6e6 #dde6f8 #f6f9ff'); cel.ball(224, 48, 16, 16, mo, { amb: .62 }); for (const [x, y, s] of [[219, 42, 3.4], [230, 52, 4.4], [221, 55, 2.4], [231, 41, 2]]) cel.ball(x, y, s, s, [mo[1]]);
  /* მზის შვიდი სხივი ცალკე: დაბრუნებული ფრთა ცაზეც ჩანს */
  const ray = new Pix(48, 96); { const t = new Pix(96, 96); borjgali(t, 48, 48, 46, { n: 7, lit: 1, col: [hex('#ffdf6a')], dim: 0, hole: .46, core: [0] }); for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const c = t.get(x, y); if (c >>> 24 && c !== 0) ray.set(x - 48 + 0, y, c); } BG.rayPix = t; }
  const clouds = new Pix(BGW, 64), cr = ramp('#c2d0ec #dbe5f7 #eff4fd #ffffff'), g = new RNG(77);
  [[4, 120], [132, 92], [232, 150], [390, 66], [462, 44]].forEach(([x0, w]) => { for (let i = 0; i < w / 6; i++) { const u = (i + g.next()) / (w / 6), x = x0 + 10 + u * (w - 22), R = (7 + 12 * Math.sin(u * Math.PI)) * g.range(.75, 1); clouds.ball(clamp(x, x0 + R + 1, x0 + w - R - 1), 44 - R * .55, R, R * .82, cr, { amb: .55 }); } for (let y = 45; y < 64; y++) for (let x = x0; x < x0 + w; x++) clouds.set(x, y, 0); });

  const H = 96 + 96 + 64 + rows.reduce((a, b) => a + b.h + 1, 0) + 8, all = new Pix(BGW, H); let y = 0;
  all.blit(cel, 0, 0); BG.sun = { x: 0, y: 0, w: 96, h: 96 }; BG.sunw = { x: 96, y: 0, w: 96, h: 96 }; BG.moon = { x: 200, y: 24, w: 48, h: 48 }; all.rect(500, 2, 8, 8, 0xffffffff); BG.px = { x: 502, y: 4, w: 4, h: 4 };
  y = 96; all.blit(BG.rayPix, 0, y); BG.ray = { x: 0, y, w: 96, h: 96 };
  { const gl = new Pix(96, 96); for (let j = 0; j < 96; j++) for (let i = 0; i < 96; i++) { const d = Math.hypot(i - 47.5, j - 47.5) / 47.5; if (d < 1) gl.set(i, j, rgb(255, 255, 255, Math.round(Math.pow(1 - d, 2) * 255))); } all.blit(gl, 104, y); BG.glow = { x: 104, y, w: 96, h: 96 }; }
  y += 96; all.blit(clouds, 0, y); BG.clouds = [[4, 120], [132, 92], [232, 150], [390, 66], [462, 44]].map(([x, w]) => ({ x, y, w, h: 45 })); y += 64;
  for (const b of rows) { all.blit(b.p, 0, y); BG[b.name] = { x: 0, y, w: BGW, h: b.h }; y += b.h + 1; }
  for (let i = 0; i < all.d.length; i++) { const c = all.d[i], a = c >>> 24; if (a && a < 255) all.d[i] = mulc(c, a / 255); }
  delete BG.rayPix; Art.bg = { w: BGW, h: H, bytes: all.bytes(), pix: all };
}
