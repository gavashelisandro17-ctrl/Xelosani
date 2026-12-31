'use strict';
/* ცა: დღე-ღამის ფერები, მზე შვიდი სხივით, მთვარე, ღრუბლები და პარალაქსი */
const V3 = s => { const c = hex(s); return [(c & 255) / 255, (c >>> 8 & 255) / 255, (c >>> 16 & 255) / 255]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const SKYT = [                                         // დრო (0–1, 0 = გარიჟრაჟი), ქვედა, შუა, ზედა, ბლოკების შუქი, ფონის შეფერილობა
  [0, '#f7a26b', '#c8729a', '#3f4a94', [.62, .46, .5], '#c98a9c'], [.06, '#ffd9a0', '#9fb8e0', '#4a7cc8', [.9, .82, .74], '#f0d2c0'], [.14, '#cfeaf5', '#86bfe8', '#3f83d0', [1, .98, .94], '#ffffff'], [.4, '#d4ecf4', '#7fbbe8', '#3a7ccc', [1, .98, .94], '#ffffff'],
  [.5, '#ffd08a', '#e0a0a0', '#4a68b4', [.95, .8, .62], '#f4c8a8'], [.56, '#f0744e', '#8c4a86', '#2a2f6c', [.5, .32, .38], '#9a6488'], [.63, '#2c2f66', '#1a1f4c', '#0c1030', [.21, .25, .42], '#3a4684'], [.8, '#232a60', '#141a44', '#080b26', [.19, .23, .4], '#303c78'], [.93, '#3a3570', '#1f2456', '#0c1034', [.22, .25, .42], '#3c4482'], [1, '#f7a26b', '#c8729a', '#3f4a94', [.62, .46, .5], '#c98a9c'],
].map(([t, a, b, c, l, f]) => ({ t, a: V3(a), b: V3(b), c: V3(c), l, f: V3(f) }));
const PLACES = {                                       // ზოლები: [სახელი, სიჩქარე x, y, სიმაღლე ეკრანზე (0–1), შეფერილობა]
  sea: [['peaks', .03, .02, .62], ['sea', .12, .05, .68]], swamp: [['peaks', .03, .02, .6], ['hills', .1, .05, .72, '#9fc4b0'], ['swamp', .26, .12, .82]], forest: [['peaks', .03, .02, .56], ['ridge', .07, .04, .66], ['hills', .13, .07, .74], ['forest', .27, .13, .88]],
  meadow: [['peaks', .03, .02, .56], ['ridge', .07, .04, .68], ['hills', .15, .08, .8]], mount: [['peaks', .05, .03, .5], ['ridge', .12, .06, .7, '#a8bcdc'], ['firs', .27, .13, .9]], desert: [['ridge', .04, .02, .6, '#e0b8b0'], ['dunes', .12, .06, .7], ['mesa', .27, .13, .88]],
  kaji: [['spires', .06, .03, .56], ['castle', .14, .07, .72]], sky: [['isles', .06, .04, .5], ['cloudsea', .12, .1, .8]], under: [['abyss', .1, .12, .5], ['chains', .26, .3, .5]], cave: [['cavern', .3, .3, .5]],
};
class Sky {
  constructor() { this.w = {}; this.clouds = Array.from({ length: 13 }, (_, i) => ({ x: hashf(i, 1) * 1400, y: .04 + hashf(i, 2) * .4, s: .5 + hashf(i, 3) * .9, k: hash2(i, 4) % 5 })); this.ecl = 0; }
  key(t) { let i = 0; while (i < SKYT.length - 2 && SKYT[i + 1].t <= t) i++; const a = SKYT[i], b = SKYT[i + 1], u = smooth((t - a.t) / (b.t - a.t)); return { a: mix3(a.a, b.a, u), b: mix3(a.b, b.b, u), c: mix3(a.c, b.c, u), l: mix3(a.l, b.l, u), f: mix3(a.f, b.f, u) }; }
  /* t: 0–1 (0–.58 დღე), place: ადგილი, o: {wings, ecl დაბნელება, rain} */
  light(t, o) { const k = this.key(t); let l = k.l; if (o.rain) l = l.map(v => v * (1 - o.rain * .35)); this.ecl = approach(this.ecl, o.ecl || 0, .01); if (this.ecl) l = mix3(l, [.34, .12, .12], this.ecl); this.k = k; return l; }
  draw(R, w, t, place, o) {
    const c = R.cam, k = this.k || this.key(t), W = c.w, H = c.h, wings = o.wings || 0, e = this.ecl; let a = k.a, b = k.b, u = k.c, tint = k.f;
    if (place === 'kaji' || place === 'fort') { a = mix3(a, V3('#6a3a7c'), .5); b = mix3(b, V3('#3c2458'), .5); } if (o.rain) { const g = V3('#66708c'); a = mix3(a, g, o.rain * .6); b = mix3(b, g, o.rain * .55); u = mix3(u, V3('#3c4668'), o.rain * .5); tint = mix3(tint, V3('#8c96b4'), o.rain * .5); }
    if (e) { a = mix3(a, V3('#a02c1c'), e); b = mix3(b, V3('#401020'), e); u = mix3(u, V3('#0c0616'), e); tint = mix3(tint, V3('#6c2c38'), e); }
    const inU = place === 'under' ? 1 : 0, inC = place === 'cave' || place === 'deep' ? 1 : 0, day = .58; let sx, sy, sk, vis = 1;
    if (t < day) { const q = t / day; sx = lerp(-.06, 1.06, q) * W; sy = H * (.62 - Math.sin(q * Math.PI) * .47); sk = 1; } else { const q = (t - day) / (1 - day); sx = lerp(-.06, 1.06, q) * W; sy = H * (.6 - Math.sin(q * Math.PI) * .44); sk = .3; }
    if (inU) { a = V3('#8c2c1c'); b = V3('#3a1020'); u = V3('#14060f'); sk = 0; vis = 0; tint = [1, 1, 1]; } if (inC) { a = b = u = [.018, .016, .036]; sk = 0; vis = 0; tint = [1, 1, 1]; }
    const alt = ramp01(-c.y - H, -w.meta.base * 16, 0); if (!inU && !inC) { u = mix3(u, [.05, .07, .22], alt * .35); }
    R.sky({ c0: a, c1: b, c2: u, sunC: e ? [.9, .22, .1] : t < day ? [1, .72, .38] : [.45, .55, .85], sx, sy, sr: Math.min(W, H) * .42, sk: sk * vis * (1 - (o.rain || 0) * .7), stars: vis * clamp(1 - k.l[0] * 1.7 + alt * .4, 0, 1), shift: inU ? .1 : 0, scroll: Math.floor(c.x * .01) });
    R.sprites('bg'); const q = R.q; q.reset();
    if (vis) {
      const X = Math.round(sx), Y = Math.round(sy); if (t < day) { for (let i = 0; i < 7; i++) { if (i >= wings && !(o.fin)) continue; q.c = colf(1, .95, .8, .95); q.rot(BG.ray, X, Y, i / 7 * TAU + R.time * .05, 48, 48, 1, 1); } q.c = e ? colf(.35, .05, .08, 1) : WHITE; q.spr(wings > 3 ? BG.sunw : BG.sun, X - 48, Y - 48); if (e) { q.c = colf(.05, .01, .04, e); q.rot(BG.glow, X, Y, 0, 48, 48, .5, .5); } } else { q.c = WHITE; q.spr(BG.moon, X - 24, Y - 24); }
      const ct = mix3(tint, [1, 1, 1], .25); for (const d of this.clouds) { const s = BG.clouds[d.k], x = mod(d.x + R.time * 5 * d.s - c.x * .04 * d.s, W + 340) - 170; q.c = colf(ct[0], ct[1], ct[2], (.45 + d.s * .35) * (place === 'sky' ? .5 : 1)); q.box(s, Math.round(x), Math.round(H * d.y - (c.y - w.meta.base * 16) * .02), s.w, s.h); }
    }
    /* ზოლები ნელა იცვლება ადგილის შეცვლისას */
    const tgt = place === 'deep' ? 'cave' : place === 'fort' ? 'kaji' : place; let sum = 0; for (const p in PLACES) { this.w[p] = this.first === undefined ? (p === tgt ? 1 : 0) : approach(this.w[p] || 0, p === tgt ? 1 : 0, .022); sum += this.w[p]; } this.first = 1;
    const dy = c.y + H / 2 - w.meta.base * 16; for (const p in PLACES) {
      const al = this.w[p]; if (al <= 0) continue; const own = p === 'under' || p === 'cave';
      for (const [name, px, py, hh, tn] of PLACES[p]) {
        const s = BG[name], tt = own ? [1, 1, 1] : mix3(tint, a, name === 'peaks' ? .22 : name === 'ridge' ? .12 : 0), tq = tn ? V3(tn) : [1, 1, 1]; q.c = colf(tt[0] * tq[0], tt[1] * tq[1], tt[2] * tq[2], al); const sc = c.x * px + R.time * (name === 'cloudsea' ? 3 : 0), u0 = Math.round(sc);
        if (p === 'cave') { const v = Math.round(c.y * py); for (let y = -mod(v, 256); y < H; y += 256) q.raw(0, y, W, y, 0, y + 256, W, y + 256, u0, s.y, u0 + W, s.y + 256); continue; }
        const rel = p === 'under' ? c.y + H / 2 - (w.meta.under + w.meta.lava) * 8 : p === 'sky' ? c.y + H / 2 - 34 * 16 : dy; let y = Math.round(p === 'under' ? H / 2 - s.h / 2 - rel * py : H * hh - s.h * .55 - rel * py + (H - 360) * .1); if (p === 'under' && s.h > H) y = clamp(y, H - s.h, 0);
        q.raw(0, y, W, y, 0, y + s.h, W, y + s.h, u0, s.y, u0 + W, s.y + s.h);
        if (y + s.h < H) { if (p === 'under') { if (name === 'abyss') { q.c = colf(.36, .14, .13, al); q.box(BG.px, 0, y + s.h, W, H - y - s.h); } } else q.raw(0, y + s.h - 1, W, y + s.h - 1, 0, H, W, H, u0, s.y + s.h - 1.5, u0 + W, s.y + s.h - 1.4); } if (name === 'abyss' && y > 0) { q.c = colf(.2, .07, .11, al); q.box(BG.px, 0, 0, W, y); }
      }
    }
    q.reset(); R.flush();
  }
}
const colf = (r, g, b, a) => ((clamp(a, 0, 1) * 255) << 24 | (clamp(b, 0, 1) * 255) << 16 | (clamp(g, 0, 1) * 255) << 8 | (clamp(r, 0, 1) * 255)) >>> 0;
