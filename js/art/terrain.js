'use strict';
/* მიწის მასალები (64×64, უწყვეტი) და ბლოკის კიდეების ნიღბები */
const MAT = 64;
const MATI = {};                 // მასალის გასაღები → ფენის ნომერი
const MATAVG = {};               // საშუალო ფერი რუკისთვის

class WrapPix extends Pix {
  constructor() { super(MAT, MAT); }
  set(x, y, c) { this.d[(Math.floor(y) & 63) * 64 + (Math.floor(x) & 63)] = c; return this; }
  get(x, y) { return this.d[(Math.floor(y) & 63) * 64 + (Math.floor(x) & 63)]; }
}

/* ვორონოის უჯრედები ტორუსზე: ქვის წახნაგები */
function cells(seed, gx, gy, sy = 1) {
  const r = new RNG(seed), pts = [];
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) pts.push([(i + .5 + r.range(-.42, .42) + (j & 1 ? .5 : 0)) * 64 / gx, (j + .5 + r.range(-.4, .4)) * 64 / gy, r.next()]);
  return (x, y) => {
    let a = 1e9, b = 1e9, id = 0, ax = 0, ay = 0;
    for (const p of pts) {
      let dx = x - p[0], dy = y - p[1];
      dx -= Math.round(dx / 64) * 64; dy -= Math.round(dy / 64) * 64; dy *= sy;
      const d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; id = p[2]; ax = dx; ay = dy; } else if (d < b) b = d;
    }
    a = Math.sqrt(a); b = Math.sqrt(b);
    return { id, edge: b - a, dx: ax, dy: ay, d: a };
  };
}

const MATDEF = (() => {
  const each = (p, f) => { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const c = f(x, y); if (c !== undefined) p.set(x, y, c); } };
  const tone = (p, r, f, dith = .35) => each(p, (x, y) => { const t = f(x, y) + BAYER[(y & 3) * 4 + (x & 3)] * dith; return r[clamp(Math.round(t), 0, r.length - 1)]; });
  /* ცალკეული პიქსელების მოცილება: ლაქები ხელით დახატულს ჰგავს */
  const clean = (p, n = 1) => { while (n--) { const s = p.d.slice(), at = (x, y) => s[(y & 63) * 64 + (x & 63)]; each(p, (x, y) => { const c = at(x, y), a = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]; if (a.includes(c)) return; return a[0] === a[1] ? a[0] : a[2]; }); } };
  const rock = (r, seed, gx, gy, o = {}) => p => {
    const c = cells(seed, gx, gy, o.sy ?? 1.25), n = new Noise(seed + 5), { base = 2.1, vary = 1.1, tilt = 1.1, crack = 1.15 } = o;
    tone(p, r, (x, y) => {
      const wx = x + n.at(x / 8, y / 8, 8) * 3.2, wy = y + n.at(x / 8 + 40, y / 8 + 40, 8) * 3.2, q = c(wx, wy);
      if (q.edge < crack) return .3 + q.id * .5;
      let t = base + (q.id - .5) * vary - (q.dx * .55 + q.dy * .85) / 7 * tilt + n.at(x / 4, y / 4, 16) * .5;
      if (q.edge < crack + 1.2 && q.dx + q.dy < 0) t += .9;
      return t;
    });
    clean(p);
  };
  const soil = (r, seed, o = {}) => p => {
    const n = new Noise(seed), g = new RNG(seed + 9);
    tone(p, r, (x, y) => 1.9 + n.fbm(x / 10.67, y / 10.67, 3, 6) * 2.6 + n.at(x / 4, y / 4, 16) * .55);
    clean(p, 2);
    for (let i = 0; i < (o.peb ?? 13); i++) {
      const x = g.int(0, 63), y = g.int(0, 63), s = g.range(1.1, 2.7);
      p.ball(x + .5, y + 1.3, s + .4, s * .8 + .2, [r[0]]); p.ball(x, y, s, s * .78, o.pr ?? r.slice(1));
    }
    for (let i = 0; i < (o.roots ?? 5); i++) { let x = g.int(0, 63), y = g.int(0, 63); for (let k = g.int(4, 9); k--;) { p.set(x, y, r[g.int(0, 1)]); x += g.int(0, 1); y += g.int(-1, 1); } }
  };
  const ore = (host, r, seed, facet) => p => {
    host(p);
    /* კუთხეები ბლოკის შუაშია, რომ მადანი საზღვარზე არ გაიჭრას */
    for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
      const g = new RNG(hash2(tx, ty, seed)), n = g.int(3, 4);
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + g.range(-.5, .5), q = g.range(3.2, 5.2), x = tx * 16 + 8 + Math.cos(a) * q, y = ty * 16 + 8 + Math.sin(a) * q * .85, s = g.range(1.7, 2.9);
        if (facet) {
          const h = s + 1.2;
          p.poly([[x, y - h - 1], [x + s + 1, y], [x, y + h + 1], [x - s - 1, y]], INK);
          p.poly([[x, y - h], [x + s, y], [x, y + h], [x - s, y]], r[1]);
          p.poly([[x, y - h], [x, y + h], [x - s, y]], r[2]); p.line(x - 1, y - h + 1, x - s + 1, y - 1, r[3]);
        } else { p.ball(x + .6, y + .8, s + 1, s * .85 + 1, [mixc(INK, r[0], .35)]); p.ball(x, y, s, s * .85, r, { amb: .55, dif: .6 }); }
      }
    }
  };
  const bricks = (r, seed, bw, bh, o = {}) => p => {
    const g = new Noise(seed);
    each(p, (x, y) => {
      const row = Math.floor(y / bh), off = row & 1 ? bw / 2 : 0, col = Math.floor(((x + off) & 63) / bw), ix = mod(x + off, bw), iy = y % bh, id = hashf(col, row, seed);
      if (iy === bh - 1 || ix === bw - 1) return o.mortar ?? r[0];
      let t = 2 + (id - .5) * 1.9 + g.at(x / 4, y / 4, 16) * .7;
      if (iy === 0 || ix === 0) t += 1; if (iy === bh - 2 || ix === bw - 2) t -= .8;
      return r[clamp(Math.round(t), 1, r.length - 1)];
    });
  };
  const planks = (r, seed) => p => {
    const n = new Noise(seed);
    each(p, (x, y) => {
      const row = y >> 3, iy = y & 7, cut = hash2(row, 0, seed) % 64, ix = mod(x - cut, 64);
      if (iy === 7) return r[0];
      if (ix === 0) return r[0];
      const gr = n.at(x / 16, (y + row * 9) * 1.1 / 1, 4) + n.at(x / 5.33, y / 2, 12) * .5;
      let t = 2.4 + (hashf(row, 3, seed) - .5) * 1.1 + gr * 1.2;
      if (iy === 0) t += .9; if (iy === 6) t -= .8;
      if ((ix === 2 || ix === 62) && (iy === 2 || iy === 5)) return r[0];
      return r[clamp(Math.round(t), 1, r.length - 1)];
    });
    clean(p);
  };

  const R = {
    dirt: ramp('#38212e #4f2f38 #683f41 #80524a #9a6955'), stone: ramp('#33314a #484762 #5e5d7b #757593 #9091ab #abacc4'),
    sand: ramp('#b27c4c #d09c5e #e6b878 #f3d093 #fbe4b2'), sandstone: ramp('#7e4c3e #a0664a #bf8459 #d6a06e #e9bf8d'),
    snow: ramp('#9db1dc #c0d0f0 #dde7fa #f1f5ff #ffffff'), ice: ramp('#4a7cbc #689fd6 #8dc0ea #b5ddf6 #e4f6ff'),
    peat: ramp('#272528 #38352f #4b4537 #5f5641 #776a4e'), basalt: ramp('#1c1f30 #292d43 #383d57 #4b516e #646b88'),
    ash: ramp('#372c38 #4a3c47 #5f4e58 #75636a #8f7e81'), under: ramp('#260f1c #3c1b28 #552833 #70363d #93504c'),
    obsid: ramp('#130d22 #211737 #352651 #554179 #9a83c6'), cloud: ramp('#b4c2ea #cfdaf6 #e6edfc #f6f9ff #ffffff'),
    sky: ramp('#828cb4 #a6b0d2 #c5cde7 #dfe5f6 #f8faff'), marble: ramp('#a29db3 #c0bccc #d7d4df #eae8ee #fcfbff'),
    jet: ramp('#0d0a16 #181425 #251f36 #3b3252 #7566a0'), clay: ramp('#87473a #a25a47 #ba6f58 #ce8569 #e2a283'),
    wood: ramp('#3f2527 #67402f #8a5a3a #a87446 #c4925c'), spruce: ramp('#2f2430 #4f3c42 #6d5654 #8a7268 #a89283'),
  };
  const stone = rock(R.stone, 11, 5, 6), sky = p => { rock(R.sky, 77, 5, 5, { crack: .8, tilt: .8 })(p); const g = new RNG(5); for (let i = 0; i < 5; i++) { let x = g.int(0, 63), y = g.int(0, 63); for (let k = 10; k--;) { p.set(x, y, hex('#f0c860')); x++; y += g.int(-1, 1); } } };
  const under = rock(R.under, 91, 6, 6, { sy: 1.6, tilt: 1.4, crack: 1.4 });
  const metal = (a, b, c, d) => ramp([a, b, c, d].join(' '));

  return {
    dirt: soil(R.dirt, 3), stone, clay: soil(R.clay, 21, { peb: 4, roots: 8 }), peat: soil(R.peat, 31, { peb: 5, roots: 16 }), ash: soil(R.ash, 41, { peb: 9, roots: 2 }),
    sand: p => { const n = new Noise(51); tone(p, R.sand, (x, y) => 2.2 + Math.sin((y + n.at(x / 16, y / 16, 4) * 9) * TAU / 8) * .75 + n.at(x / 5.33, y / 5.33, 12) * .9); clean(p); },
    sandstone: p => { const n = new Noise(61); tone(p, R.sandstone, (x, y) => { const w = y + n.at(x / 16, y / 16, 4) * 5, b = mod(w, 10.67); return 2.3 + (hashf(Math.floor(mod(w, 64) / 10.67), 1, 6) - .5) * 2 + (b < 1 ? -1.6 : b < 2.2 ? .9 : 0) + n.at(x / 5.33, y / 4, 12) * .7; }); clean(p); },
    snow: p => { const n = new Noise(71); tone(p, R.snow, (x, y) => 2.7 + n.fbm(x / 12.8, y / 12.8, 2, 5) * 1.9); clean(p, 2); },
    ice: p => { const n = new Noise(81); tone(p, R.ice, (x, y) => { const s = mod(x + y * .5 * 2 + n.at(x / 16, y / 16, 4) * 7, 32); return 1.7 + n.at(x / 10.67, y / 10.67, 6) * 1.6 + (s < 3 ? 1.6 : s > 8 && s < 10 ? 1 : 0); }, .2); clean(p); },
    basalt: p => { const n = new Noise(97); tone(p, R.basalt, (x, y) => { const c = Math.floor((x + n.at(0, y / 21.33, 3) * 2) / 8), ix = mod(x + n.at(0, y / 21.33, 3) * 2, 8), cut = mod(y + (hash2(mod(c, 8), 2, 9) % 21), 21.33); if (ix < 1) return 0; if (cut < 1) return .4; return 1.6 + (hashf(mod(c, 8), 4, 7) - .5) * 1.3 + (ix < 2.5 ? 1.2 : ix > 6 ? -.7 : 0) + (cut < 2.4 ? .8 : 0) + n.at(x / 4, y / 8, 16) * .5; }); clean(p); },
    under, obsidian: p => { const c = cells(101, 4, 4, .8); tone(p, R.obsid, (x, y) => { const q = c(x, y); return 1.3 + (q.id - .5) * 1.8 - (q.dx + q.dy) / 9 + (q.edge < 1 ? 2.2 : 0); }, .15); },
    cloud: p => { const n = new Noise(111); tone(p, R.cloud, (x, y) => 2.8 + n.fbm(x / 16, y / 16, 2, 4) * 2.4, .2); clean(p, 2); },
    skystone: sky, marble: p => { const n = new Noise(121); tone(p, R.marble, (x, y) => { const v = Math.abs(n.fbm(x / 21.33, y / 21.33, 3, 3)); return v < .035 ? .4 : 2.9 + n.at(x / 10.67, y / 10.67, 6) * 1.2 - (v < .08 ? 1 : 0); }); clean(p); },
    jet: p => { const c = cells(131, 6, 5, 1); tone(p, R.jet, (x, y) => { const q = c(x, y); return 1.2 + (q.id - .5) * 1.4 - (q.dx + q.dy) / 7 + (q.id > .7 && q.edge > 2 && q.dx + q.dy < -3 ? 2 : 0) - (q.edge < .9 ? 1 : 0); }, .1); },
    coal: ore(stone, metal('#0f0d1a', '#201d30', '#363250', '#66628a'), 1), copper: ore(stone, metal('#85382b', '#c25f3c', '#e98e58', '#ffc792'), 2),
    tin: ore(stone, metal('#5f7078', '#8da2a6', '#bccdca', '#f0faf4'), 3), iron: ore(stone, metal('#6f4038', '#a56955', '#d29a84', '#f6cdb8'), 4),
    silver: ore(stone, metal('#6f7ba0', '#a2aecd', '#d3dcf2', '#ffffff'), 5), gold: ore(stone, metal('#a05c18', '#dc982c', '#fbcd4c', '#fff4ae'), 6),
    skyiron: ore(sky, metal('#245cb0', '#3f92e6', '#80ccff', '#e8faff'), 7), almuri: ore(under, metal('#9a2410', '#e4581a', '#ffa040', '#fff0a8'), 8),
    ruby: ore(stone, metal('#7a1030', '#b81c46', '#f04c68', '#ffc0c8'), 9, 1), emerald: ore(stone, metal('#0a5a3a', '#128a56', '#3ccc86', '#c8ffe0'), 10, 1),
    turquoise: ore(stone, metal('#0f6a78', '#1c929e', '#4fd4d0', '#d0fff8'), 11, 1), amber: ore(stone, metal('#9a4a10', '#d2721a', '#ffb03c', '#fff0b0'), 12, 1),
    plank: planks(R.wood, 141), splank: planks(R.spruce, 151),
    log: p => { const n = new Noise(161), r = R.wood; tone(p, r, (x, y) => { const iy = y & 15; if (iy === 15) return 0; const c = 1 - Math.abs(iy - 5.5) / 9; return .7 + c * 2.6 + n.at(x / 8, y / 2, 8) * .9; }); clean(p); for (const [x, y] of [[9, 5], [41, 21], [22, 38], [55, 54]]) { p.ball(x, y, 3.2, 2.2, [r[1]]); p.ball(x, y, 1.6, 1, [r[0]]); } },
    brick: bricks(R.stone.slice(0, 5), 171, 16, 8), claybrick: bricks(ramp('#6a3038 #96463f #b45a48 #cc7356 #e39471'), 181, 16, 5.3333, { mortar: hex('#d9bfa4') }),
    roof: p => { const r = ramp('#5a2030 #8a3238 #b04a40 #cf6a4c #e98f66'); each(p, (x, y) => { const row = y >> 3, iy = y & 7, ix = mod(x + (row & 1 ? 4 : 0), 8), d = Math.hypot(ix - 3.5, (iy - 1) * .8); if (d > 5.2 || ix === 7) return r[0]; return r[clamp(Math.round(3.3 - iy * .35 + (ix < 3 ? .6 : -.3) + (hashf(mod(Math.floor((x + (row & 1 ? 4 : 0)) / 8), 8), row, 4) - .5)), 1, 4)]; }); },
    thatch: p => { const r = ramp('#6a4a2a #92692f #b98c40 #d8ae58 #f0d080'), n = new Noise(191); tone(p, r, (x, y) => 2.2 + n.at(x / 1.6, y / 10.67, 40) * 2 + (y % 11 > 8 ? -1.5 : 0)); },
    glass: p => { const c = hex('#bfe6ee50'), l = hex('#ffffffa8'); each(p, (x, y) => { const ix = x & 15, iy = y & 15, s = ix + iy; return s === 9 || s === 10 || s === 14 ? l : c; }); },
    carved: p => { /* ჩუქურთმა: ჩაწნული ორმაგი ლენტი */
      const r = ramp('#7e6a5c #a48c76 #c6ad92 #dcc6a8 #f0dfc4'); each(p, () => r[1]);
      for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) for (let i = 0; i < 64; i++) {
        const a = i / 64 * TAU, x = tx * 16 + i / 4, w = Math.sin(a) * 4.6;
        for (const [s, o] of [[1, 0], [-1, 1]]) { const y = ty * 16 + 7.5 + w * s, top = Math.cos(a * 2) * s > 0; if (!o || top || Math.abs(w) > 1.2) { p.set(x, y - 1, r[4]); p.set(x, y, r[3]); p.set(x, y + 1, r[0]); } }
      }
      for (let t = 0; t < 4; t++) for (let x = 0; x < 64; x++) { p.set(x, t * 16, r[4]); p.set(x, t * 16 + 1, r[2]); p.set(x, t * 16 + 14, r[2]); p.set(x, t * 16 + 15, r[0]); }
      for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 8; tx++) { p.ball(tx * 8 + 4, ty * 16 + 7.6, 1.5, 1.5, r.slice(2)); }
    },
    marbletile: p => { MATDEF.marble(p); const r = R.marble; each(p, (x, y) => { const a = x & 15, b = y & 15; return a === 15 || b === 15 ? r[0] : a === 0 || b === 0 ? r[4] : undefined; }); },
    sandbrick: bricks(R.sandstone, 201, 16, 8), icebrick: bricks(R.ice, 211, 16, 8), basaltbrick: bricks(R.basalt, 221, 16, 8),
    goldbrick: bricks(ramp('#8a4c14 #c07c22 #eab03a #ffd45c #fff2a8'), 231, 16, 8), skybrick: bricks(R.sky, 241, 16, 8),
    kaji: p => { const r = ramp('#1a1030 #2e1c4a #452b68 #5f3f88 #8a64b8'); bricks(r, 251, 16, 8)(p); const g = hex('#c58cff'); for (const [x, y] of [[4, 2], [36, 10], [20, 26], [52, 34], [4, 50], [44, 58]]) p.dots(g, x, y, x + 1, y + 1, x + 2, y, x + 1, y + 2, x + 1, y + 3); },
    lampblock: p => { const r = ramp('#7a9ce0 #a8c4f8 #d4e4ff #f4f9ff #ffffff'); each(p, (x, y) => { const d = Math.max(Math.abs((x & 15) - 7.5), Math.abs((y & 15) - 7.5)); return r[clamp(Math.round(4.6 - d * .5), 0, 4)]; }); },
    /* გადაფარვები */
    grass: p => { const n = new Noise(261); tone(p, ramp('#1c5747 #2a7a4e #419c58 #69be62 #a3de78'), (x, y) => 2.2 + n.at(x / 3.2, y / 8, 20) * 2.2 + n.at(x / 16, y / 16, 4)); },
    moss: p => { const n = new Noise(271); tone(p, ramp('#0e5560 #167f84 #27aaa3 #5ad8c8 #baffee'), (x, y) => 2 + n.at(x / 4, y / 4, 16) * 2.6); },
    fen: p => { const n = new Noise(281); tone(p, ramp('#37451f #52652a #708533 #94a746 #bccb66'), (x, y) => 2 + n.at(x / 3.2, y / 8, 20) * 2.4); },
    skygrass: p => { const n = new Noise(291); tone(p, ramp('#b0722a #d6983a #f0bd4d #ffda78 #fff2ba'), (x, y) => 2.2 + n.at(x / 3.2, y / 8, 20) * 2.2); },
  };
})();

function buildMaterials() {
  const keys = Object.keys(MATDEF), data = new Uint8Array(64 * 64 * 4 * keys.length);
  keys.forEach((k, i) => {
    MATI[k] = i;
    const p = new WrapPix(); MATDEF[k](p);
    let r = 0, g = 0, b = 0;
    const lum = c => (c & 255) * .3 + (c >>> 8 & 255) * .59 + (c >>> 16 & 255) * .11;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const c = p.get(x, y), o = (i * 4096 + y * 64 + x) * 4;
      data[o] = c; data[o + 1] = c >>> 8; data[o + 2] = c >>> 16;
      /* სიმაღლე განათებისთვის: ოდნავ გაბუნდოვნებული სიკაშკაშე. მინას აქ გამჭვირვალობა აქვს */
      data[o + 3] = k === 'glass' ? c >>> 24 : (lum(c) * 2 + lum(p.get(x - 1, y)) + lum(p.get(x + 1, y)) + lum(p.get(x, y - 1)) + lum(p.get(x, y + 1))) / 6;
      r += c & 255; g += c >>> 8 & 255; b += c >>> 16 & 255;
    }
    MATAVG[k] = rgb(r / 4096, g / 4096, b / 4096);
  });
  return { data, n: keys.length };
}

/* ---- კიდეები: 8 მეზობლის ნიღაბი → 47 ფორმა ---- */
const NB = { N: 1, NE: 2, E: 4, SE: 8, S: 16, SW: 32, W: 64, NW: 128 };
const BLOB = new Uint8Array(256), BLOBS = [];
for (let m = 0; m < 256; m++) {
  let k = m;
  if (!(m & 1) || !(m & 4)) k &= ~2; if (!(m & 4) || !(m & 16)) k &= ~8;
  if (!(m & 16) || !(m & 64)) k &= ~32; if (!(m & 64) || !(m & 1)) k &= ~128;
  let i = BLOBS.indexOf(k); if (i < 0) i = BLOBS.push(k) - 1;
  BLOB[m] = i;
}
const EDGES = { soil: 0, rock: 2, soft: 4, cut: 6, plank: 7, glass: 8, bleed: 9 };   // რიგი ატლასში; პირველ სამს ორი ვარიანტი აქვს
const EDGEROWS = 11;

/* R: ჩრდილი (128 = უცვლელი), B: გადაფარვის ზონა, A: დაფარვა */
function buildEdges() {
  const W = BLOBS.length * 16, H = EDGEROWS * 16, out = new Uint8Array(W * H * 4);
  const cfg = { soil: [.36, .16, 3.4, .5, 1.22], rock: [.3, .1, 2.6, .42, 1.3], soft: [.44, .1, 4.6, .74, 1.14] };
  for (const [style, row0] of Object.entries(EDGES)) for (let v = 0; v < (cfg[style] || style === 'bleed' ? 2 : 1); v++) {
    const n = new Noise(row0 * 31 + v * 7 + 1);
    BLOBS.forEach((m, bi) => {
      /* 3×3 ბლოკის შევსებულობა */
      const sol = (x, y) => {
        const cx = x < 0 ? -1 : x > 15 ? 1 : 0, cy = y < 0 ? -1 : y > 15 ? 1 : 0;
        if (!cx && !cy) return 1;
        const b = cy < 0 ? (cx < 0 ? 128 : cx > 0 ? 2 : 1) : cy > 0 ? (cx < 0 ? 32 : cx > 0 ? 8 : 16) : cx < 0 ? 64 : 4;
        return m & b ? 1 : 0;
      };
      const cov = new Uint8Array(20 * 20), at = (x, y) => cov[(y + 2) * 20 + x + 2];
      const c = cfg[style];
      for (let y = -2; y < 18; y++) for (let x = -2; x < 18; x++) {
        let s = sol(x, y);
        if (s && c) {
          let sum = 0, cnt = 0; const R = c[2];
          for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (i * i + j * j <= R * R) { sum += sol(x + i, y + j); cnt++; }
          s = sum / cnt + n.at(x / 3.1 + bi * 5, y / 3.1) * c[1] > c[0] + .12 ? 1 : 0;
        }
        cov[(y + 2) * 20 + x + 2] = s;
      }
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const o = (((row0 + v) * 16 + y) * W + bi * 16 + x) * 4;
        let R = 128, B = 0, A = at(x, y) ? 255 : 0;
        if (style === 'bleed') { /* მეზობელი მასალის შემოჭრა: მხოლოდ მონიშნული მხარეებიდან */
          const d = Math.min(m & 1 ? y : 99, m & 16 ? 15 - y : 99, m & 4 ? 15 - x : 99, m & 64 ? x : 99);
          A = d < 2.6 + n.at(x / 2.7 + bi * 3, y / 2.7 + v * 9) * 5 ? 255 : 0;
        } else if (A) {
          let d = 9;
          for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (x + i >= -2 && y + j >= -2 && x + i < 18 && y + j < 18 && !at(x + i, y + j)) d = Math.min(d, Math.max(Math.abs(i), Math.abs(j)) + (i && j ? .5 : 0));
          const up = !at(x, y - 1) || !at(x, y - 2), left = !at(x - 1, y) || !at(x - 2, y);
          if (style === 'cut' || style === 'plank') { if (d <= 1.5) R = 62; else if (d <= 2.5 && (up || left || at(x, y - 1) && y === 1 && !(m & 1))) R = 158; }
          else if (style === 'glass') { if (d <= 1.5) { R = 200; B = 255; } }
          else { const [, , , dark, hi] = c; if (d <= 1) R = 128 * dark; else if (d <= 2 && up) R = 128 * hi; else if (d <= 2) R = 128 * .8; }
          /* ბალახის ზოლი: ზედა ღია კიდე ღრმად, გვერდები თხლად */
          if (style !== 'glass') {
            const jag = n.at(x / 1.7 + bi, v * 5) * 2.4 + (hashf(x, bi, v) - .5) * 1.6;
            let top = 0; while (top <= y + 1 && at(x, y - top)) top++;
            if (!(m & 1) && top <= 4.6 + jag) B = 255;
            if (!(m & 64) && x < 2.4 + n.at(y / 2, v) * 1.6) B = 255; if (!(m & 4) && 15 - x < 2.4 + n.at(y / 2 + 9, v) * 1.6) B = 255;
            if ((m & 1) && (m & 64) && !(m & 128) && x + y < 4) B = 255; if ((m & 1) && (m & 4) && !(m & 2) && 15 - x + y < 4) B = 255;
          }
        }
        out[o] = R; out[o + 1] = 0; out[o + 2] = B; out[o + 3] = A;
      }
    });
  }
  return { data: out, w: W, h: H };
}
