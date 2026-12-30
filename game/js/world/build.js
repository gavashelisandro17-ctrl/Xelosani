'use strict';
/* ნაგებობები: დედაბოძი, სვანური კოშკები, მაღაროები, ყორღანები, არგო, კლდის ქალაქი, ქაჯეთის ციხე, ზესკნელი, როკაპის სვეტი */
function build(w, c) {
  const { R, S, SW, at, put, chest, free, worm, base, deep, under, lava, seaEnd, seaY, mA, mB, kA, sx, sy, fx, fortW, cuts, area, n4, surf, zone } = c, W = w.w, H = w.h, M = w.meta;
  const rect = (x0, y0, x1, y1, k) => { const t = T[k] ?? 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) S(x, y, t); }, walls = (x0, y0, x1, y1, k) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) SW(x, y, WL[k]); };
  const room = (x0, y0, x1, y1, k, wk) => { rect(x0, y0, x1, y1, k); rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, 'air'); walls(x0, y0, x1, y1, wk); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && x < W && y < H) w.liq[y * W + x] = 0; };
  const found = (x0, x1, y, k) => { for (let x = x0; x <= x1; x++) for (let q = y; q < y + 40 && (!SOLID[at(x, q)] || q < y + 2); q++) S(x, q, T[k]); }, torch = (x, y, k = 'torch') => { if (!at(x, y)) put(x, y, k, SOLID[at(x, y + 1)] ? 0 : SOLID[at(x - 1, y)] ? 1 : SOLID[at(x + 1, y)] ? 2 : 3); }, jug = (x, y, v) => { if (!at(x, y) && SOLID[at(x, y + 1)]) S(x, y, T.jug, v ?? R.int(0, 3)); }, ladder = (x, y0, y1) => { for (let y = y0; y <= y1; y++) S(x, y, T.ladder); }, plat = (x0, x1, y) => { for (let x = x0; x <= x1; x++) if (!SOLID[at(x, y)]) S(x, y, T.platform); };

  /* ---- დედაბოძის ნანგრევი და მესტვირის ქოხი ---- */
  {
    for (let x = sx - 26; x <= sx + 36; x++) { for (let y = sy - 24; y < sy; y++) { S(x, y, 0); SW(x, y, 0); } if (at(x, sy) === T.dirt) S(x, sy, T.grass); }
    rect(sx - 11, sy, sx + 11, sy, 'carved'); rect(sx - 10, sy + 1, sx + 10, sy + 1, 'brick'); put(sx - 1, sy - 5, 'pillar'); M.pillar = [sx - 1, sy - 5]; M.py = sy;
    /* გასასვლელი ორივე მხარეს ღიაა: მარცხნივ თაღი, მარჯვნივ ჩამონგრეული კიდე */ rect(sx - 11, sy - 6, sx - 11, sy - 4, 'brick'); rect(sx + 11, sy - 1, sx + 11, sy - 1, 'brick'); for (let x = -11; x <= 11; x++) for (let y = 1; y < 10; y++) if (y < 4.5 + Math.sin(x * 1.7) * 1.4 + Math.abs(x) * .25 + (x < 0 ? 1.4 : 0)) SW(sx + x, sy - y, WL.w_brick);
    rect(sx - 13, sy - 7, sx - 9, sy - 7, 'roof'); rect(sx - 12, sy - 8, sx - 10, sy - 8, 'roof'); put(sx - 8, sy - 2, 'ram_white'); put(sx + 7, sy - 2, 'ram_black', 0, 1); M.ramW = [sx - 8, sy - 2]; M.ramB = [sx + 7, sy - 2]; torch(sx - 5, sy - 1); torch(sx + 5, sy - 1);
    const hx = sx + 18; rect(hx - 1, sy, hx + 11, sy, 'plank'); room(hx, sy - 6, hx + 10, sy, 'log', 'w_plank'); rect(hx, sy, hx + 10, sy, 'plank'); for (let i = 0; i < 4; i++) rect(hx - 1 + i * 2, sy - 7 - i, hx + 11 - i * 2, sy - 7 - i, 'thatch');
    for (const x of [hx, hx + 10]) { S(x, sy - 1, 0); S(x, sy - 2, 0); put(x, sy - 2, 'door'); } put(hx + 6, sy - 1, 'bed'); put(hx + 2, sy - 1, 'table'); put(hx + 4, sy - 1, 'chair'); torch(hx + 5, sy - 4); SW(hx + 3, sy - 4, WL.w_glass); SW(hx + 8, sy - 4, WL.w_glass); M.hut = [hx + 4, sy - 1];
  }

  /* ---- სვანური კოშკები ---- */
  M.towers = []; for (let k = 0; k < 3 + Math.round(area); k++) {
    const n = 3 + Math.round(area), x = Math.round(lerp(mA + 22, mB - 24, (k + .5) / n) + R.range(-8, 8)); let g = 0; for (let i = 0; i < 9; i++) g = Math.max(g, surf[x + i]); g -= 1; const fl = 4, top = g - fl * 6 - 1;
    found(x, x + 8, g, 'brick'); room(x, top, x + 8, g, 'brick', 'w_brick'); for (let f = 1; f < fl; f++) { rect(x + 1, g - f * 6, x + 7, g - f * 6, 'plank'); S(x + 6, g - f * 6, T.ladder); } for (let f = 0; f < fl - 1; f++) ladder(x + 6, g - (f + 1) * 6, g - f * 6 - 1);
    rect(x - 1, top - 5, x + 9, top - 1, 'brick'); rect(x, top - 4, x + 8, top - 1, 'air'); walls(x - 1, top - 4, x + 9, top - 1, 'w_brick'); for (let i = -1; i < 10; i += 2) { S(x + i, top - 3, 0); SW(x + i, top - 3, WL.w_brick); } for (let i = 0; i < 5; i++) rect(x - 2 + i, top - 6 - i, x + 10 - i, top - 6 - i, 'roof'); S(x + 6, top, T.ladder); ladder(x + 6, top, top + 5);
    const dl = surf[x - 1] < surf[x + 9] ? x + 8 : x; for (let q = 1; q < 3; q++) S(dl, g - q, 0); put(dl, g - 2, 'door'); for (let i = 1; i < 5; i++) for (let q = 0; q < 5; q++) S(dl + (dl === x ? -i : i), g - 1 - q, 0); for (let f = 0; f < fl; f++) { torch(x + 2, g - f * 6 - 4); SW(x + 4, g - f * 6 - 3, WL.w_glass); if (f) jug(x + 2, g - f * 6 - 1); } put(x + 1, g - 13, 'bed'); chest(x + 2, top - 1, 'chest_iron', 'tower'); torch(x + 5, top - 3); M.towers.push([x + 4, g - 1]);
  }

  /* ---- მიტოვებული მაღაროები ---- */
  M.mines = []; for (let k = 0; k < Math.round(4 * area) + 2; k++) {
    let x = R.int(seaEnd + 60, mB - 60); if (Math.abs(x - sx) < 70) x += 140; let y = surf[clamp(x, 0, W - 1)] + R.int(30, 62); if (y > deep - 16) y = deep - 16; const dirs = R.chance(.5) ? [1, -1] : [1]; let ends = [];
    for (const d of dirs) { let X = x, Y = y, len = R.int(38, 66); for (let i = 0; i < len; i++) { X = x + d * i; if (X < 8 || X > W - 9) break; if (i % 17 === 16) Y += R.int(-1, 1) * 2; for (let q = 0; q < 5; q++) { const t = at(X, Y - q); if (t !== T.log) S(X, Y - q, 0); if (w.wallAt(X, Y - q) !== WL.w_plank) SW(X, Y - q, WL.w_dirt); } if (!SOLID[at(X, Y + 1)]) S(X, Y + 1, T.plank); if (i % 9 === 4) { for (let q = 0; q < 5; q++) { S(X, Y - q, 0); SW(X, Y - q, WL.w_log); } rect(X - 2, Y - 5, X + 2, Y - 5, 'log'); if (R.chance(.5)) torch(X + d, Y - 3, 'torch'); } else if (R.chance(.05)) S(X, Y - 4, T.web); else if (R.chance(.05)) jug(X, Y); } ends.push([X - d * 3, Y]); }
    const lx = x, up = y - R.int(14, 24); for (let q = up; q <= y; q++) { for (let i = 0; i < 2; i++) S(lx + i, q, 0); S(lx, q, T.ladder); } for (const [ex, ey] of ends) { S(ex + 1, ey + 1, T.plank); S(ex, ey + 1, T.plank); S(ex, ey, 0); S(ex + 1, ey, 0); chest(ex, ey, 'chest', 'cave'); } M.mines.push([x, y]);
  }

  /* ---- ყორღანები ---- */
  M.tombs = []; for (let k = 0; k < Math.round(2 * area) + 2; k++) {
    let x = R.int(cuts[1][1] + 30, cuts[6][1] - 30); if (Math.abs(x - sx) < 80) x = sx + (x < sx ? -1 : 1) * R.int(84, 130); const y = Math.min(deep - 6, surf[x] + R.int(44, 74)), a = x - 10, b = x + 10; room(a - 1, y - 9, b + 1, y + 1, 'basaltbrick', 'w_carved'); room(a, y - 8, b, y, 'carved', 'w_carved');
    for (const i of [-7, 7]) { rect(x + i, y - 7, x + i, y - 1, 'marbletile'); torch(x + i + (i < 0 ? 1 : -1), y - 5, 'bluetorch'); } put(x - 5, y - 2, 'idol'); put(x + 5, y - 2, 'idol'); rect(x - 1, y - 1, x + 2, y - 1, 'goldbrick'); chest(x, y - 2, 'chest_gold', 'tomb'); put(x - 9, y - 1, 'bones'); jug(x + 8, y - 1, 3); jug(x + 9, y - 1, 3); jug(x - 3, y - 1, 2); M.tombs.push([x, y - 1]);
  }

  /* ---- არგოს ნანგრევი ზღვის ფსკერზე ---- */
  {
    const x = Math.round(seaEnd * .42), y = surf[x] + 1, L = 13; for (let i = -L; i <= L; i++) { const u = i / L, h = Math.round(5 - u * u * 4 + (Math.abs(u) > .8 ? -2 : 0)), bow = Math.abs(u) > .75 ? 3 : 0; for (let q = 0; q <= h; q++) if (q === h || hashf(i, q, 7) > .16) S(x + i, y - 5 + q, q === h || q === 0 ? T.plank : 0); for (let q = 1; q < h; q++) { S(x + i, y - 5 + q, 0); SW(x + i, y - 5 + q, WL.w_plank); w.liq[(y - 5 + q) * W + x + i] = 255; } if (bow) rect(x + i, y - 5 - bow + (Math.abs(i) < 11 ? 1 : 0), x + i, y - 5, 'plank'); }
    for (const [i, q] of [[-4, 5], [-3, 5], [5, 5]]) { S(x + i, y - q, 0); w.liq[(y - q) * W + x + i] = 255; } for (let q = 6; q < 15; q++) S(x + 2, y - q, T.log); for (let q = -3; q < 5; q++) if (hashf(q, 3) > .3) S(x + 2 + q, y - 12, T.log); for (let q = 0; q < 2; q++) for (let i = 0; i < 2; i++) S(x + i, y - 1 - q, 0); S(x, y, T.plank); S(x + 1, y, T.plank); chest(x, y - 1, 'chest_gold', 'ship'); M.ship = [x, y - 6];
  }

  /* ---- კლდის ქალაქი ივრის ზეგანზე ---- */
  {
    const d0 = mB + 14, d1 = kA - 14, x = Math.round((d0 + d1) / 2) - 26, g = Math.min(...Array.from({ length: 52 }, (_, i) => surf[x + i])), y0 = Math.max(...Array.from({ length: 52 }, (_, i) => surf[x + i])) + 3; rect(x - 3, y0 - 1, x + 53, y0 + 23, 'sandstone'); walls(x - 3, y0 - 1, x + 53, y0 + 23, 'w_sand');
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) { const a = x + k * 10, y = y0 + r * 7; room(a, y, a + 9, y + 6, 'sandbrick', 'w_sandbrick'); if (k) { rect(a, y + 3, a, y + 5, 'air'); rect(a - 1, y + 3, a - 1, y + 5, 'air'); SW(a, y + 3, WL.w_sandbrick); } torch(a + 5, y + 2); if (R.chance(.6)) jug(a + 2, y + 5, R.int(2, 3)); if (R.chance(.5)) jug(a + 7, y + 5, R.int(2, 3)); if (R.chance(.3)) put(a + 3, y + 5, 'table'); }
    for (const [r, k] of [[0, 3], [1, 1]]) { const a = x + k * 10 + 2, y = y0 + r * 7 + 6; S(a, y, T.ladder); S(a, y + 1, T.ladder); ladder(a, y - 4, y + 6); } const s = x + 4; for (let y = surf[s] - 1; y < y0 + 6; y++) { S(s, y, 0); S(s + 1, y, 0); S(s, y, T.ladder); } for (let y = surf[s] - 3; y < surf[s]; y++) for (let i = -1; i < 4; i++) S(s + i, y, 0);
    const spot = (r, k, i = 4) => [x + k * 10 + i, y0 + r * 7 + 5], clr = ([a, y]) => { for (let i = 0; i < 2; i++) { S(a + i, y, 0); S(a + i, y - 1, 0); } return [a, y]; }; chest(...clr(spot(2, 4)), 'chest_gold', 'cave'); chest(...clr(spot(1, 4)), 'chest_iron', 'cave'); chest(...clr(spot(2, 0)), 'chest_iron', 'deep'); { const [a, y] = spot(1, 0, 3); rect(a - 1, y - 1, a + 4, y, 'air'); put(a, y - 1, 'shelf'); M.tamar = [a + 3, y]; } M.vardzia = [x, y0, x + 49, y0 + 20]; void g;
  }

  /* ---- ქაჯეთის ციხე ---- */
  {
    const g = base - 2, x0 = fx, x1 = fx + fortW, top = g - 25, bot = g + 13, hall = x1 - 46; M.fort = [x0, top - 18, x1, bot];
    for (let x = x0 - 6; x <= x1 + 4; x++) { for (let y = top - 30; y < g; y++) { S(x, y, 0); SW(x, y, 0); w.liq[y * W + x] = 0; } surf[x] = g; for (let y = g; y < g + 3; y++) S(x, y, T.jet); }
    rect(x0, top, x1, bot, 'kaji'); walls(x0, top, x1, bot, 'w_kaji_n');
    const hollow = (a, b, c2, d) => rect(a, b, c2, d, 'air'); const cols = 3, cw = Math.floor((hall - x0 - 4) / cols);
    for (let f = 0; f < 3; f++) { const fy = [g - 1, g - 13, bot - 2][f], hgt = f === 2 ? 9 : 9; for (let k = 0; k < cols; k++) { const a = x0 + 3 + k * cw, b = a + cw - 3; hollow(a, fy - hgt + 1, b, fy); if (k) hollow(a - 2, fy - 3, a - 1, fy); for (const u of [.25, .75]) torch(Math.round(lerp(a, b, u)), fy - 5, 'bluetorch'); if (R.chance(.7)) put(Math.round((a + b) / 2), fy - 6, 'flag'); } }
    /* კიბეები სართულებს შორის */
    const shaft = (x, y0, y1) => { for (let y = y0; y <= y1; y++) { for (let i = 0; i < 3; i++) if (SOLID[at(x + i, y)]) S(x + i, y, 0); S(x + 1, y, T.ladder); } plat(x, x + 2, y0); S(x + 1, y0, T.ladder); }; shaft(x0 + 3 + cw * 2 + 4, g - 12, g - 2); shaft(x0 + 3 + 5, g, bot - 3); shaft(x0 + 3 + cw * 2 + cw - 8, g, bot - 3);
    /* სატახტო დარბაზი */
    hollow(hall + 1, g - 22, x1 - 3, g - 1); hollow(hall - 2, g - 4, hall, g - 1); hollow(hall - 2, g - 16, hall, g - 13); for (const x of [hall + 9, hall + 18, hall + 27, hall + 36]) { rect(x, g - 22, x + 1, g - 20, 'carved'); torch(x, g - 12, 'bluetorch'); } plat(hall + 1, hall + 8, g - 12); plat(hall + 12, hall + 17, g - 8); plat(hall + 26, hall + 31, g - 8); plat(hall + 19, hall + 24, g - 14); plat(x1 - 9, x1 - 3, g - 12); rect(x1 - 9, g - 1, x1 - 3, g - 1, 'jet'); put(x1 - 7, g - 4, 'throne'); M.throne = [x1 - 6, g - 2]; for (const x of [hall + 4, hall + 14, hall + 23, hall + 32]) torch(x, g - 5, 'bluetorch'); put(hall + 13, g - 22, 'chandelier'); put(hall + 31, g - 22, 'chandelier'); put(hall + 5, g - 9, 'flag'); put(x1 - 12, g - 9, 'flag'); M.hall = [hall + 1, g - 22, x1 - 3, g - 1];
    /* კარიბჭე */
    rect(x0 - 1, g, x0 + 3, g + 1, 'kaji'); hollow(x0, g - 3, x0 + 2, g - 1); put(x0, g - 3, 'gate'); M.gate = [x0, g - 3]; rect(x0 - 5, g, x0 - 1, g, 'jet');
    for (const [x, h] of [[x0 - 1, 16], [x0 + Math.floor(fortW * .36), 9], [x1 - 9, 19]]) { rect(x, top - h, x + 10, top, 'kaji'); rect(x + 2, top - h + 3, x + 8, top - 1, 'air'); walls(x + 1, top - h + 1, x + 9, top, 'w_kaji_n'); for (let i = 0; i <= 10; i += 2) S(x + i, top - h - 1, T.kaji); for (let i = 0; i < 5; i++) rect(x + 1 + i, top - h - 1 - i, x + 9 - i, top - h - 1 - i, 'jet'); torch(x + 5, top - 4, 'bluetorch'); } for (let x = x0; x <= x1; x += 3) if (!at(x, top - 1)) S(x, top - 1, T.kaji);
    const cs = (x, y) => { for (let i = 0; i < 2; i++) S(x + i, y, 0); chest(x, y, 'chest_kaji', 'kaji'); }; cs(x0 + 6 + cw * 2 + cw - 12, g - 13); cs(x0 + 8, g - 13); cs(x0 + 3 + cw + 8, bot - 2); cs(x0 + 3 + cw * 2 + 3, bot - 2); for (let k = 0; k < 12; k++) { const x = R.int(x0 + 10, hall - 6), y = R.pick([g - 1, bot - 2, g - 13]); if (!at(x, y) && SOLID[at(x, y + 1)] && !CLIMB[at(x - 1, y)] && !CLIMB[at(x + 1, y)]) { if (R.chance(.45)) S(x, y, T.thorn, R.int(0, 1)); else jug(x, y, 2); } }
  }

  /* ---- ზესკნელის კუნძულები ---- */
  {
    M.isles = []; const isle = (cx, cy, r, big) => {
      for (let x = -r; x <= r; x++) { const u = x / r, up = Math.round(n4.at((cx + x) / 9, cy) * 2.4 * (1 - u * u)), dep = Math.round((1 - Math.pow(Math.abs(u), 1.7)) * r * (big ? .42 : .62) * (1 + n4.at((cx + x) / 4, cy + 9) * .5)); for (let y = up; y <= dep; y++) { const X = cx + x, Y = cy + y; if (X < 3 || X > W - 4) continue; const edge = y > dep - 2 || Math.abs(u) > .88; S(X, Y, y === up ? (Math.abs(u) > .9 ? T.cloud : T.skygrass) : edge ? T.cloud : T.skystone); if (y > up + 1 && y < dep - 1) SW(X, Y, WL.w_cloud); } }
      /* ცისრკინის ძარღვი მხოლოდ ქვის შიგნით იწყება, თორემ ღრუბელში დაიკარგებოდა */
      for (let k = 0; k < r / 2.6; k++) { let x = cx, y = cy; for (let t = 0; t < 12 && at(x, y) !== T.skystone; t++) { x = cx + R.int(-r * .7, r * .7); y = cy + R.int(1, Math.max(4, r * .5)); } for (let q = 0, n = R.int(6, 11); q < n; q++) { if (at(x, y) === T.skystone) S(x, y, T.skyiron); x += R.int(-1, 1); y += R.int(-1, 1); } }
      const top = x => { for (let y = cy - 8; y < cy + 12; y++) if (SOLID[at(x, y)]) return y; return cy; }; for (let x = cx - r + 6; x < cx + r - 6; x += R.int(6, 12)) { const y = top(x); if (at(x, y) === T.skygrass) w.tree(x, y - 1, 't_gold', () => R.next()); } M.isles.push([cx, cy, r]);
    };
    const n = Math.round(W / 88); for (let k = 0; k < n; k++) { const x = Math.round((k + .5) * W / n + R.range(-12, 12)), y = R.int(20, M.skyLine - 26); if (Math.abs(x - W * .53) < 74) continue; isle(clamp(x, 30, W - 32), y, R.int(13, 26)); if (R.chance(.55)) { const cx = clamp(x, 30, W - 32), a = cx - 5; let g = y; for (let i = 0; i < 11; i++) for (let q = y - 13; q < y + 4; q++) if (TILES[at(a + i, q)].tree) S(a + i, q, 0); rect(a, g, a + 10, g + 1, 'skybrick'); rect(a, g - 8, a + 10, g - 1, 'air'); walls(a + 1, g - 5, a + 9, g - 1, 'w_skybrick'); for (const i of [0, 5, 10]) if (i !== 5) rect(a + i, g - 5, a + i, g - 1, 'marbletile'); rect(a - 1, g - 6, a + 11, g - 6, 'skybrick'); rect(a + 1, g - 7, a + 9, g - 7, 'skybrick'); rect(a + 3, g - 8, a + 7, g - 8, 'goldbrick'); chest(a + 4, g - 1, 'chest_sky', 'sky'); S(a + 2, g - 3, T.lampblock); S(a + 8, g - 3, T.lampblock); SW(a + 2, g - 3, 0); } }
    const X = Math.round(W * .53), Y = 34; isle(X, Y, 58, 1); for (let x = X - 58; x <= X + 58; x++) for (let y = 0; y < Y - 4; y++) if (TILES[at(x, y)].tree && Math.abs(x - X) < 34) S(x, y, 0); for (let x = X - 30; x <= X + 30; x++) for (let y = Y - 24; y < Y; y++) if (TILES[at(x, y)].tree || SOLID[at(x, y)]) S(x, y, 0); rect(X - 26, Y, X + 26, Y, 'marbletile'); rect(X - 26, Y + 1, X + 26, Y + 1, 'skybrick'); for (const i of [-24, -16, 16, 24]) { const h = [9, 6, 7, 10][[-24, -16, 16, 24].indexOf(i)]; rect(X + i, Y - h, X + i + 1, Y - 1, 'marbletile'); rect(X + i - 1, Y - h - 1, X + i + 2, Y - h - 1, 'skybrick'); S(X + i, Y - h - 2, T.lampblock); }
    put(X - 12, Y - 2, 'ram_white'); M.skyRam = [X - 12, Y - 2]; M.nest = [X, Y - 1]; chest(X + 10, Y - 1, 'chest_sky', 'sky'); chest(X - 20, Y - 1, 'chest_sky', 'sky');
  }

  /* ---- ქვესკნელი: როკაპის სვეტი და ნანგრევები ---- */
  {
    const X = Math.round(W * .5), Y = lava - 6; for (let x = X - 44; x <= X + 44; x++) for (let y = Y - 34; y < Y; y++) { S(x, y, 0); if (y > under + 8) SW(x, y, 0); w.liq[y * W + x] = 0; } rect(X - 44, Y, X + 44, Y + 2, 'basaltbrick'); rect(X - 40, Y + 3, X + 40, Y + 9, 'under'); for (const i of [-40, -26, 25, 39]) { rect(X + i, Y - 5, X + i + 1, Y - 1, 'basaltbrick'); torch(X + i, Y - 6); } plat(X - 34, X - 24, Y - 9); plat(X + 24, X + 34, Y - 9); plat(X - 20, X - 12, Y - 16); plat(X + 12, X + 20, Y - 16);
    put(X - 1, Y - 6, 'column'); M.column = [X, Y - 1]; put(X - 32, Y - 2, 'ram_black'); M.underRam = [X - 32, Y - 2]; chest(X + 32, Y - 1, 'chest_under', 'under');
    for (let k = 0; k < Math.round(5 * area) + 2; k++) { const x = R.chance(.5) ? R.int(30, X - 64) : R.int(X + 60, W - 40); let y = lava - 1; while (y > under + 24 && SOLID[at(x + 6, y - 1)]) y--; if (y <= under + 24) continue; found(x, x + 12, y, 'basaltbrick'); room(x, y - 7, x + 12, y, 'basaltbrick', 'w_basalt'); for (let q = 0; q < 14; q++) { const i = R.int(0, 12), j = R.int(1, 7); if (j > 1) S(x + i, y - j, 0); } for (const i of [0, 12]) for (let q = 1; q < 4; q++) S(x + i, y - q, 0); torch(x + 6, y - 4); chest(x + 5, y - 1, 'chest_under', 'under'); jug(x + 2, y - 1, 2); jug(x + 10, y - 1, 2); }
  }

  /* ---- დაბმული ლეკვი ტყის პირას ---- */
  { const x = cuts[4][1] - 26; let y = Math.max(surf[x - 1], surf[x], surf[x + 1], surf[x + 2]); for (let i = -4; i < 7; i++) { for (let q = y - 8; q < y; q++) { S(x + i, q, 0); if (q > y - 5) SW(x + i, q, 0); } for (let q = y; q < y + 3; q++) S(x + i, q, q === y ? T.grass : T.dirt); } put(x, y - 2, 'cage'); torch(x + 4, y - 1); M.pup = [x, y - 2]; }
  /* გოლიათის ძვლები */
  for (const f of [.3, .8]) { const x = Math.round(lerp(mB, W, f)); if (x > fx - 12 && x < fx + fortW + 8) continue; const y = Math.max(surf[x], surf[x + 1], surf[x + 2]); for (let i = 0; i < 3; i++) { for (let q = y - 5; q < y; q++) S(x + i, q, 0); S(x + i, y, T.sandstone); } put(x, y - 3, 'ribs'); }
}
