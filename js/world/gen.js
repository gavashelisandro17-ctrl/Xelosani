'use strict';
/* სამყაროს შექმნა. დასავლეთიდან აღმოსავლეთით: ზღვა, კოლხეთი, ტყე, მდელო, ტყე, კავკასიონი, ივრის ზეგანი, ქაჯეთი.
   ქვემოთ მღვიმეები, ბაზალტი და ქვესკნელი; ზემოთ ზესკნელის კუნძულები. */
const SIZES = { small: { n: 'Small', w: 1000, h: 400, d: 'A quick adventure' }, medium: { n: 'Medium', w: 1400, h: 460, d: 'Recommended' }, large: { n: 'Large', w: 2000, h: 520, d: 'A big homeland' } };
const ZLINE = [['sea', .072], ['swamp', .195], ['forest', .335], ['meadow', .5], ['forest', .585], ['mount', .745], ['desert', .865], ['kaji', 1.01]];
const SOIL = {
  sea: ['sand', 'sand', 'sandstone', 'w_sand'], swamp: ['fen', 'peat', 'stone', 'w_peat'], forest: ['grass', 'dirt', 'stone', 'w_dirt'], meadow: ['grass', 'dirt', 'stone', 'w_dirt'],
  mount: ['snow', 'snow', 'stone', 'w_stone'], desert: ['sand', 'sand', 'sandstone', 'w_sand'], kaji: ['ash', 'ash', 'stone', 'w_jet'],
};

function* generate(o) {
  const W = o.w, H = o.h, w = new World(W, H, o.seed), R = new RNG(o.seed), N = i => new Noise(o.seed * 7 + i * 131);
  const { tile, wall, data, liq, flag, surf, zone } = w, n1 = N(1), n2 = N(2), n3 = N(3), n4 = N(4), n5 = N(5), area = W * H / 400000;
  const at = (x, y) => w.at(x, y), S = (x, y, t, d = 0) => { if (x >= 0 && y >= 0 && x < W && y < H) { const i = y * W + x; tile[i] = t; data[i] = d; if (SOLID[t]) liq[i] = 0; } }, SW = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) wall[y * W + x] = v; };
  const free = (x, y, a, b) => { for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (at(x + i, y + j)) return false; return true; };
  const put = (x, y, k, st = 0, fl = 0) => { const d = TILES[T[k]]; for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) S(x + i, y + j, T[k], (st << 5) | (fl ? 128 : 0) | (j * d.w + i)); };
  const chest = (x, y, kind, table) => { put(x, y, kind); const L = rollLoot(table, () => R.next()), items = Array(24).fill(null); L.items.forEach(([k, n], i) => items[i] = SLOT(k, n)); w.chests.set(y * W + x, { items, coins: L.coins, fresh: 1 }); };
  const base = Math.round(H * .325), deep = Math.round(H * .655), under = H - Math.round(H * .215), lava = H - Math.round(H * .072), skyLine = base - 58, seaY = base + 3;
  w.meta = { base, deep, under, lava, skyLine, seaY, name: o.name, size: o.size, diff: o.diff };
  yield ['Shaping the land', .03];

  /* ---- რელიეფი ---- */
  const cuts = ZLINE.map(([k, f]) => [k, f > 1 ? W + 9 : Math.round((f + R.range(-.012, .012)) * W)]), seaEnd = cuts[0][1], mA = cuts[4][1], mB = cuts[5][1], kA = cuts[6][1];
  const sx = Math.round(W * .425); w.meta.spawnX = sx;
  const F = {
    sea: x => base + 3 + 50 * smooth((seaEnd - x) / (seaEnd * .8)) + n1.fbm(x / 13, 9, 2) * 5, swamp: x => base + 3 + n1.fbm(x / 34, 1, 3) * 7, forest: x => base - 2 + n1.fbm(x / 46, 2, 4) * 17, meadow: x => base - 1 + n1.fbm(x / 60, 3, 3) * 8,
    mount: x => { const u = 1 - Math.abs((x - (mA + mB) / 2) / ((mB - mA) / 2)); return base - smooth(u * 1.7) * 36 - Math.max(0, n1.ridge(x / 44, 4, 3)) * 26 * smooth(u * 2.4) + n1.fbm(x / 9, 5, 2) * 5 * u; },
    desert: x => { const v = n1.fbm(x / 40, 6, 2), m = smooth((v + .05) * 9); return base - 1 - m * 15 + n1.fbm(x / 17, 7, 2) * 5; }, kaji: x => base - 3 - Math.max(0, n1.ridge(x / 22, 8, 2) - .25) * 19 + n1.fbm(x / 8, 8, 2) * 4,
  };
  const zoneOf = x => { for (let i = 0; i < cuts.length; i++) if (x < cuts[i][1]) return i; return cuts.length - 1; };
  for (let x = 0; x < W; x++) {
    const z = zoneOf(x), k = cuts[z][0], L = z ? cuts[z - 1][1] : -999, Rr = cuts[z][1], B = 20; let y = F[k](x);
    if (x - L < B && z) y = lerp((y + F[cuts[z - 1][0]](x)) / 2, y, smooth((x - L) / B)); if (Rr - x < B && z < cuts.length - 1) y = lerp((y + F[cuts[z + 1][0]](x)) / 2, y, smooth((Rr - x) / B));
    zone[x] = ZI[k]; surf[x] = Math.round(y);
  }
  /* დედაბოძის ბორცვი: ბრტყელი ადგილი */
  const flat = (cx, r, y, soft = 10) => { for (let x = cx - r - soft; x <= cx + r + soft; x++) if (x > 0 && x < W) { const d = Math.max(0, Math.abs(x - cx) - r) / soft; surf[x] = Math.round(lerp(y, surf[x], smooth(d))); } };
  const sy = surf[sx] - 2; flat(sx + 6, 28, sy, 14); const fortW = clamp(Math.round(W * .085), 88, 130), fx = Math.min(W - fortW - 12, Math.round((kA + W) / 2 - fortW / 2 + 8)); flat(fx + fortW / 2 | 0, fortW / 2 + 5 | 0, base - 2, 8);

  /* ---- შრეები ---- */
  yield ['Layers of earth', .08];
  const Zk = ZONES.map(k => SOIL[k].map((v, i) => i < 3 ? T[v] : WL[v]));
  for (let x = 0; x < W; x++) {
    const s = surf[x], dd = ({ mount: 7, desert: 13, sea: 12, kaji: 9, swamp: 17 })[ZONES[zone[x]]] ?? 16;
    for (let y = s; y < H; y++) {
      const i = y * W + x, d = y - s, wob = n2.at(x / 24, y / 18) * 9, zz = zone[clamp(Math.round(x + n2.at(y / 15, x / 60) * 16), 0, W - 1)], Z = Zk[zz], zk = ZONES[zz]; let t, wl;
      if (y > under + wob * .9) { t = T.under; wl = WL.w_under; } else if (y > deep + wob) { t = T.basalt; wl = WL.w_basalt; }
      else if (d < Math.max(4, dd + n2.fbm(x / 21, y / 40, 2) * 10)) { t = d === 0 ? Z[0] : Z[1]; wl = Z[3]; if (d > 4 && zk !== 'desert' && zk !== 'sea' && n3.at(x / 9, y / 7) > .42) t = T.stone; else if (d > 3 && (zk === 'meadow' || zk === 'forest' || zk === 'swamp') && n4.at(x / 12, y / 8) > .4) t = T.clay; else if (zk === 'mount' && d > 2 && n3.at(x / 13, y / 9) > .22) t = T.ice; }
      else { t = Z[2]; wl = d < 60 && t === T.stone ? WL.w_stone : t === T.sandstone ? WL.w_sand : WL.w_stone; if (zk === 'desert' && d > 70 + wob) t = T.stone, wl = WL.w_stone; if (t === T.stone) { if (n3.at(x / 11, y / 9) > .45) { t = T.dirt; } else if (zk === 'mount' && d < 70 && n4.at(x / 17, y / 8) > .3) { t = T.ice; wl = WL.w_ice; } else if (zk === 'kaji' && n4.at(x / 12, y / 9) > .34) { t = T.jet; wl = WL.w_jet; } } }
      if (y > s + 26 && y < deep - 4 && n5.at(x / 62, y / 40) > .47) { t = T.marble; wl = WL.w_marble; }
      tile[i] = t; if (d > 1) wall[i] = wl;
    }
  }

  /* ---- მღვიმეები ---- */
  yield ['Caves', .2];
  const safe = x => Math.abs(x - sx - 6) < 36, sea = x => x < seaEnd + 16;
  for (let y = base - 60; y < under - 2; y++) for (let x = 2; x < W - 2; x++) {
    const d = y - surf[x]; if (d < 7 || (safe(x) && d < 26)) continue; if (sea(x) && d < 24) continue; const i = y * W + x, dp = ramp01(y, base, deep);
    const big = n1.fbm(x / 34, y / 21, 3), worm = Math.abs(n2.fbm(x / 46 + 9, y / 30, 2)), worm2 = Math.abs(n3.at(x / 30, y / 44 + 5)), m = n4.at(x / 80, y / 60);
    if (big > .36 - dp * .12 || (worm < .035 + dp * .02 && m > -.22 && d > 12) || (worm2 < .028 && m < .12 && d > 24)) { tile[i] = 0; if (y > base + 40 && n5.at(x / 30, y / 24) > .2 && d > 45) wall[i] = 0; }
  }
  /* გვირაბი: მოხვეული ხვრელი. სოფლის ქვეშ მიწა მყარი რჩება */
  const worm = (x, y, a, len, r0, r1, bend = .32, stop) => { for (let k = 0; k < len; k++) { const r = lerp(r0, r1, k / len) * (1 + n4.at(k / 7, r0 * 9) * .5); for (let j = Math.floor(-r); j <= r; j++) for (let i = Math.floor(-r); i <= r; i++) if (i * i + j * j < r * r) { const X = Math.round(x + i), Y = Math.round(y + j); if (X > 1 && X < W - 2 && Y > 1 && Y < under - 3 && !(safe(X) && Y < surf[X] + 15 + n4.at(X / 6, 3) * 5)) S(X, Y, 0); } a += R.range(-bend, bend); a = lerp(a, stop ?? a, .06); x += Math.cos(a); y += Math.sin(a) * .8; } return [x | 0, y | 0]; };
  const mouths = []; for (let k = 0; k < Math.round(9 * Math.sqrt(area) + 3); k++) { let x = 0, tries = 0; do { x = R.int(seaEnd + 40, kA - 12); tries++; } while (tries < 60 && (Math.abs(x - sx) < 60 || mouths.some(m => Math.abs(m - x) < W / 22))); mouths.push(x); const dir = R.chance(.5) ? .5 : Math.PI - .5; worm(x, surf[x] - 1, dir, R.int(70, 130), 2.8, 2, .3, R.chance(.5) ? 1.1 : 2); }
  { const d = R.chance(.5) ? 1 : -1, x = sx + 6 + d * 50; worm(x, surf[x] - 1, d > 0 ? .55 : Math.PI - .55, 62, 2.7, 2.2, .18, d > 0 ? .75 : Math.PI - .75); }

  for (let q = 0; q < 3; q++) for (let x = 3; x < W - 3; x++) for (let y = surf[x] - 4; y < surf[x] + 40; y++) if (SOLID[at(x, y)]) { const nb = SOLID[at(x + 1, y)] + SOLID[at(x - 1, y)] + SOLID[at(x, y + 1)] + SOLID[at(x, y - 1)]; if (nb < 2 && !(nb === 1 && SOLID[at(x, y + 1)] && q)) S(x, y, 0); }

  /* ---- ქვესკნელი ---- */
  yield ['Underrealm', .36];
  for (let x = 1; x < W - 1; x++) {
    const top = under + 13 + n1.fbm(x / 24, 40, 3) * 15, f = n2.fbm(x / 38, 50, 3), bot = lava - 5 - f * 34, col = n3.fbm(x / 17, 60, 2) > .4;
    for (let y = Math.max(under, Math.round(top)); y < H - 3; y++) { const i = y * W + x; if (col && n4.at(x / 6, y / 9) < .24 + Math.abs(y - (top + bot) / 2) / 90) continue; if (y < bot) { tile[i] = 0; wall[i] = n5.at(x / 26, y / 18) > -.05 ? 0 : WL.w_under; } else if (y < bot + 3) tile[i] = T.ash; if (!tile[i] && y >= lava) { liq[i] = 255; flag[i] = 1; } }
  }
  /* ჩასასვლელი შახტები ბაზალტიდან */
  for (let k = 0; k < 5 + area * 2; k++) worm(R.int(seaEnd + 50, W - 60), under - 26, Math.PI / 2, 44, 2.4, 3, .3, Math.PI / 2);

  /* ---- მადნები ---- */
  yield ['Ores and gems', .42];
  const HOST = new Set(['stone', 'dirt', 'sandstone', 'peat', 'clay', 'basalt', 'marble', 'ice', 'snow', 'jet', 'ash', 'sand'].map(k => T[k])), hostU = new Set([T.under, T.basalt, T.ash]);
  const vein = (key, count, y0, y1, a, b, o2 = {}) => { for (let k = 0; k < count * area; k++) { let x = R.int(o2.x0 ?? 4, o2.x1 ?? W - 5), y = Math.round((o2.rel ? surf[x] : 0) + lerp(y0, y1, o2.low ? Math.sqrt(R.next()) : R.next())); const n = R.int(a, b), host = o2.host || HOST; for (let q = 0; q < n * 3 && q < 60; q++) { for (const [i, j] of [[0, 0], [1, 0], [0, 1]]) if (host.has(at(x + i, y + j)) && y + j < H - 4) S(x + i, y + j, T[key]); x += R.int(-1, 1); y += R.int(-1, 1); if (q > n) break; } } };
  vein('coal', 170, 8, 110, 4, 9, { rel: 1 }); vein('copper', 230, 5, 90, 4, 9, { rel: 1 }); vein('tin', 150, 6, 95, 3, 7, { rel: 1 }); vein('iron', 210, 26, deep - base, 4, 9, { rel: 1 }); vein('silver', 130, 48, deep - base + 20, 3, 7, { rel: 1 });
  vein('gold', 120, deep - 52, under - 4, 3, 8); vein('amber', 34, 8, 60, 2, 4, { rel: 1, x0: seaEnd, x1: sx + 90 }); vein('turquoise', 34, 14, 100, 2, 4, { rel: 1, x0: mA }); vein('emerald', 30, deep - 60, under, 2, 4); vein('ruby', 30, deep - 40, under + 10, 2, 4, { host: new Set([...HOST, T.under]) });
  vein('almuri', 95, under + 4, H - 6, 3, 6, { host: hostU }); vein('obsidian', 60, under + 20, H - 5, 4, 9, { host: hostU }); vein('jet', 60, 20, 120, 3, 7, { rel: 1, x0: mB });

  /* ---- სითხე ---- */
  yield ['Water and lava', .5];
  for (let x = 0; x < seaEnd + 30; x++) for (let y = seaY; y < surf[x]; y++) if (!tile[y * W + x]) liq[y * W + x] = 255;
  for (let x = seaEnd + 18; x < cuts[1][1] - 8;) { const L = R.int(9, 20), D = R.int(3, 6), top = Math.max(...Array.from({ length: L }, (_, i) => surf[x + i])); if (Math.min(...Array.from({ length: L }, (_, i) => surf[x + i])) > top - 6) for (let i = 0; i < L; i++) { const dep = Math.round(D * Math.sin((i + .5) / L * Math.PI)); for (let y = surf[x + i]; y < top + dep; y++) { S(x + i, y, 0); SW(x + i, y, 0); if (y >= top) liq[y * W + x + i] = 255; } if (dep > 0) surf[x + i] = top + dep; for (let q = 0; q < 2; q++) if (SOLID[at(x + i, top + dep + q)]) S(x + i, top + dep + q, T.peat); } x += L + R.int(9, 26); }
  for (let y = base; y < under - 8; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x; if (tile[i] || y < surf[x] + 9 || safe(x) && y < surf[x] + 40) continue; const v = n5.at(x / 38 + 7, y / 26); if (y > deep + 6 && v > .34) { liq[i] = 255; flag[i] = 1; } else if (v < -.36) liq[i] = 255; }
  w.wakeAll(); for (let q = 0; q < 220 && w.flow(90000, true) > 40; q++) if (q % 12 === 0) yield ['Water and lava', .5 + q / 220 * .08];

  /* ---- ნაგებობები ---- */
  yield ['Fortresses and towers', .6];
  build(w, { R, S, SW, at, put, chest, free, worm, base, deep, under, lava, seaEnd, seaY, mA, mB, kA, sx, sy, fx, fortW, cuts, area, n4, surf, zone });

  /* ---- მცენარეები ---- */
  yield ['Forests and gardens', .8];
  const open = (x, y) => !at(x, y) && liq[y * W + x] < 40;
  for (let x = 2; x < W - 2; x++) { for (let y = 3; y < under; y++) { const t = at(x, y); if (!t) continue; if (y > surf[x] + 9) break; if (liq[(y - 1) * W + x] > 40) { if (t === T.grass) S(x, y, T.dirt); else if (t === T.fen) S(x, y, T.peat); break; } if (!SOLID[t]) continue; const zk = ZONES[zone[x]]; if (t === T.dirt && !at(x, y - 1)) S(x, y, T.grass); if (t === T.peat && !at(x, y - 1)) S(x, y, T.fen); if (t === T.grass && at(x, y - 1) && SOLID[at(x, y - 1)]) S(x, y, T.dirt); break; } }
  const top = x => { for (let y = 3; y < H; y++) if (SOLID[at(x, y)]) return y; return H; }, TREES = { forest: ['t_oak', 't_oak', 't_oak', 't_apple'], meadow: ['t_apple', 't_oak'], mount: ['t_spruce'], swamp: ['t_alder'], desert: ['t_pist'], kaji: ['t_dead'], sea: [] }, GAP = { forest: [4, 8], meadow: [9, 26], mount: [5, 11], swamp: [5, 12], desert: [15, 34], kaji: [10, 24], sea: [9, 9] };
  for (let x = 6; x < W - 6;) { const zk = ZONES[zone[x]], y = top(x); if ((x < sx - 15 || x > sx + 31) && y < surf[x] + 5 && !w.wallAt(x, y - 1) && TREES[zk].length && TILES[T[R.pick(TREES[zk])]].soil) { const k = R.pick(TREES[zk]); if (at(x, y) === T[TILES[T[k]].soil] && open(x, y - 1)) w.tree(x, y - 1, k, () => R.next()); } x += R.int(...GAP[zk]); }
  for (let y = 4; y < H - 4; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x, t = tile[i]; if (!NATT[t]) continue; const d = TILES[t], under2 = y > w.meta.under, dep = y - surf[x];
    if (open(x, y - 1)) {
      if (t === T.stone && dep > 30 && n5.at(x / 20 + 30, y / 16) > .3) S(x, y, T.moss); const key = TILES[tile[i]].key, dens = { grass: .62, fen: .62, snow: .26, sand: .1, ash: .22, skygrass: .55, moss: .34, stone: .13, dirt: .1, marble: .13, basalt: .12, peat: .1 }[key] ?? 0;
      if (R.next() < dens) { let p = natural(key, () => R.next(), dep > 14); if (!p && (key === 'stone' || key === 'marble' || key === 'basalt') && dep > 10) p = 'stalag'; if (p === 'thorn' && Math.abs(x - sx) < 60) p = null; if (p && !(p === 'mushroom' && key === 'basalt')) S(x, y - 1, T[p], variant(p, () => R.next())); }
      else if (dep > 10 && !under2 && R.chance(.028) && SOLID[at(x, y)]) S(x, y - 1, T.jug, zone[x] === ZI.desert || dep > 120 ? R.int(2, 3) : R.int(0, 1));
      else if (dep > 30 && R.chance(.013)) S(x, y - 1, T.crystal, R.int(0, 2)); else if (under2 && R.chance(.02)) S(x, y - 1, T.jug, 2);
    }
    if (!at(x, y + 1) && liq[i + W] < 40 && dep > 1) { const k = d.key, p = k === 'dirt' || k === 'peat' ? (R.chance(.24) ? 'hangroot' : 0) : k === 'ice' || k === 'snow' ? (R.chance(.3) ? 'icicle' : 0) : k === 'stone' || k === 'marble' || k === 'basalt' ? (R.chance(.13) ? 'stalac' : R.chance(.016) ? 'crystal' : 0) : 0; if (p) S(x, y + 1, T[p], R.int(0, 2)); }
    if (dep > 26 && !under2 && !at(x + 1, y) && SOLID[at(x + 1, y - 1)] && R.chance(.05) && !liq[i + 1]) S(x + 1, y, T.web, R.int(0, 1));
  }
  /* განძი მღვიმეებში */
  yield ['Treasure', .92];
  const spots = []; for (let y = base; y < H - 12; y++) for (let x = 5; x < W - 6; x++) if (y > surf[x] + 10 && SOLID[at(x, y + 1)] && SOLID[at(x + 1, y + 1)] && (NATT[at(x, y + 1)]) && open(x, y) && open(x + 1, y) && open(x, y - 1) && open(x + 1, y - 1)) spots.push([x, y]); R.shuffle(spots);
  const used = [], take = (n, f, fn) => { for (const s of spots) { if (n <= 0) break; if (!f(s[0], s[1]) || used.some(u => Math.abs(u[0] - s[0]) < 11 && Math.abs(u[1] - s[1]) < 9) || !free(s[0], s[1], 2, 1)) continue; used.push(s); fn(s[0], s[1]); n--; } };
  const a = area; take(Math.round(15 * a), (x, y) => y < surf[x] + 45 && zone[x] !== ZI.kaji, (x, y) => chest(x, y, 'chest', 'surface')); take(Math.round(8 * a), (x, y) => y < surf[x] + 60 && zone[x] === ZI.swamp, (x, y) => chest(x, y, 'chest', 'swamp')); take(Math.round(24 * a), (x, y) => y > surf[x] + 40 && y < deep - 20, (x, y) => chest(x, y, 'chest_iron', 'cave')); take(Math.round(20 * a), (x, y) => y > deep - 30 && y < under, (x, y) => chest(x, y, 'chest_gold', 'deep')); take(Math.round(8 * a), (x, y) => y > under + 8, (x, y) => chest(x, y, 'chest_under', 'under'));
  const shrine = k => (x, y) => { for (let i = -1; i < 2; i++) if (SOLID[at(x + i, y + 1)]) S(x + i, y + 1, T.carved); put(x, y, k); }; take(Math.round(13 * a) + 3, (x, y) => y > surf[x] + 26 && y < under, shrine('pomegranate')); take(Math.round(12 * a) + 3, (x, y) => y > surf[x] + 20 && y < under, shrine('skytear')); take(Math.round(5 * a) + 1, (x, y) => y > deep, (x, y) => { if (free(x - 1, y - 2, 3, 3) && SOLID[at(x - 1, y + 1)]) put(x - 1, y - 2, 'ribs'); }); take(Math.round(20 * a), () => true, (x, y) => put(x, y, 'bones'));
  yield ['Finishing touches', .97];
  w.wakeAll(); for (let q = 0; q < 60 && w.flow(60000, true) > 20; q++); w.act.length = 0; for (let i = 0; i < flag.length; i++) flag[i] &= ~2;
  for (let i = 0; i < tile.length; i++) if (liq[i] > 60) { const d = TILES[tile[i]]; if (d.plant && d.hp < 2) tile[i] = 0; }
  w.meta.spawn = [sx, w.meta.py]; w.ver.fill(1); w.mapDirty.clear(); return w;
}
