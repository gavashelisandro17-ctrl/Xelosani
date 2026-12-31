'use strict';
/* ნაწილაკები, მფრინავი ტექსტი, დაყრილი ნივთები */
const FX = {
  max: 900, amount: 1,
  add(o) { if (G.fx.length >= this.max) G.fx.shift(); o.t = 0; o.vx ??= 0; o.vy ??= 0; o.life ??= 30; o.s ??= 'px'; o.z ??= 1; o.c ??= WHITE; o.rot ??= 0; G.fx.push(o); return o; },
  burst(x, y, n, o = {}) { n = Math.ceil(n * this.amount); for (let i = 0; i < n; i++) { const a = o.a !== undefined ? o.a + rand(-(o.sp ?? .5), o.sp ?? .5) : rand(TAU), v = rand(o.v0 ?? .4, o.v ?? 2.4); this.add({ x: x + rand(-(o.r ?? 3), o.r ?? 3), y: y + rand(-(o.r ?? 3), o.r ?? 3), vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v + (o.vy || 0), g: o.g ?? .12, life: rand(.6, 1.2) * (o.life ?? 28), c: Array.isArray(o.c) ? pick(o.c) : o.c, z: rand(.7, 1.3) * (o.z ?? 2), s: o.s, e: o.e, dr: o.dr ?? .97, vr: o.vr ? rand(-o.vr, o.vr) : 0, col: o.col, fade: o.fade ?? 1 }); } },
  puff(x, y, n = 4, c = 0xffd8d4e4) { for (let i = 0; i < Math.ceil(n * this.amount); i++) this.add({ x: x + rand(-5, 5), y: y + rand(-3, 3), vx: rand(-.7, .7), vy: rand(-.7, .05), life: rand(16, 28), s: 'puff', anim: 4, z: rand(.6, 1), c, dr: .92, g: 0 }); },
  /* ბლოკის ნამსხვრევები მისივე ფერით */
  dust(tx, ty, d, n = 7) { const c = d.over ? MATAVG[d.over] : d.mat ? MATAVG[d.mat] : hex(d.col || '#8a7a6a'); this.burst(tx * 16 + 8, ty * 16 + 8, n, { c: [c, mulc(c, 1.3), mulc(c, .7)], r: 7, v: 1.9, g: .2, life: 30, z: 2.4, col: 1 }); },
  ring(x, y, r, c, life = 16, w) { this.add({ x, y, s: 'ring', c, life, z: 0, z1: r / 32, e: ADD, g: 0, grow: 1, w }); },
  text(x, y, s, c = '#ffffff', big = 0) { if (G.texts.length > 40) G.texts.shift(); G.texts.push({ x: x + rand(-6, 6), y, s: String(s), c, big, t: 0, vy: -1.5 }); },
  step() {
    const w = G.w; for (let i = G.fx.length - 1; i >= 0; i--) {
      const p = G.fx[i]; if (++p.t > p.life) { G.fx[i] = G.fx[G.fx.length - 1]; G.fx.pop(); continue; } p.vy += p.g || 0; const d = p.dr ?? 1; p.vx *= d; p.vy *= d; p.x += p.vx; p.y += p.vy; if (p.vr) p.rot += p.vr;
      if (p.col && w.solid(Math.floor(p.x / 16), Math.floor(p.y / 16))) { p.y -= p.vy; p.vy *= -.25; p.vx *= .5; p.vr = 0; }
    }
    for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.t++; t.y += t.vy; t.vy *= .93; if (t.t > (t.big ? 70 : 48)) G.texts.splice(i, 1); }
  },
  draw(R) {
    const q = R.q; for (const p of G.fx) {
      if (!R.sees(p.x - 24, p.y - 24, 48, 48, 40)) continue; const k = 1 - p.t / p.life; let s = SPR[p.s]; if (p.anim) s = s[Math.min(p.anim - 1, Math.floor(p.t / p.life * p.anim))]; else if (Array.isArray(s)) s = s[p.f || 0];
      const a = p.fade === 0 ? 1 : Math.min(1, k * 2.2), c = p.c; q.c = a < 1 ? ((c >>> 24) * a << 24 | c & 0xffffff) >>> 0 : c; q.e = p.e || 0; const z = p.grow ? lerp(p.z, p.z1, 1 - k * k) : p.s === 'px' ? p.z / 4 * Math.min(1, k * 1.8 + .2) : p.z; if (p.rot || p.s !== 'px') q.rot(s, p.x, p.y, p.rot, undefined, undefined, z, z); else { const d = z * 4; q.box(s, p.x - d / 2, p.y - d / 2, d, d); }
    } q.reset();
  },
};

/* ---- დაყრილი ნივთები ---- */
const Drops = {
  add(x, y, k, n = 1, o = {}) {
    if (n <= 0) return; if (!ITEMS[k] && k !== 'coin' && k !== 'seed' && k !== 'dewdrop') return; const max = ITEMS[k]?.stack ?? 1e9;
    let r; while (n > 0) { const m = Math.min(n, max); n -= m; r = G.net === 2 || o.lv ? null : G.drops.find(d => d.k === k && !d.lv && d.who === o.who && Math.abs(d.x - x) < 26 && Math.abs(d.y - y) < 26 && d.n + m <= max); if (r) { r.n += m; r.t = Math.min(r.t, 300); continue; } if (G.drops.length > 260) G.drops.shift(); r = { x: x - 5, y: y - 5, w: 10, h: 10, vx: o.vx ?? rand(-1.1, 1.1), vy: o.vy ?? rand(-2.4, -.8), k, n: m, lv: o.lv, t: 0, hold: o.hold ?? 14, ph: rand(TAU), who: o.who }; G.drops.push(r); } return r;
  },
  list(L, x0, y0) { for (const [k, n, x, y, lv] of L) this.add(x !== undefined ? x * 16 + 8 : x0, y !== undefined ? y * 16 + 8 : y0, k, n, { lv }); },
  step() {
    const w = G.w, p = G.p; for (let i = G.drops.length - 1; i >= 0; i--) {
      const d = G.drops[i]; d.t++; if (d.ask && G.tick - d.ask > 150) d.ask = 0; if (d.t > 60 * 60 * 6 && G.net !== 2) { G.drops.splice(i, 1); continue; } const cx = d.x + 5, cy = d.y + 5, px = p.x + p.w / 2, py = p.y + p.h / 2, D = dist(cx, cy, px, py), R = d.k === 'coin' ? 60 + p.st.magnet * 14 : 38 + p.st.magnet * 16;
      if (d.t > d.hold && !p.dead && D < R && !d.ask && (G.net !== 2 || d.id) && (d.who === undefined || d.who === Net.slot) && (d.k === 'coin' || d.k === 'seed' || d.k === 'dewdrop' || p.inv.room(d.k, 1, d.lv))) { const s = Math.min(7, 2 + (R - D) * .09 + d.t * .004); d.vx = lerp(d.vx, (px - cx) / D * s, .35); d.vy = lerp(d.vy, (py - cy) / D * s, .35); d.x += d.vx; d.y += d.vy; if (D < 15) { this.take(d, i); } continue; }
      const wet = Phys.wet(w, d); d.vy += wet > .4 ? -.05 : .24; d.vx *= d.ground ? .82 : .985; if (wet) { d.vy *= .9; d.vx *= .94; } d.vy = clamp(d.vy, -6, 7); if (Math.abs(d.vx) < .02) d.vx = 0; Phys.move(w, d);
      if (d.lava && G.net !== 2 && ITEMS[d.k] && (ITEMS[d.k].rar || 0) < 1) { FX.burst(cx, cy, 6, { c: C.fire, e: GLOW, vy: -1 }); G.drops.splice(i, 1); }
    }
  },
  take(d, i) { if (G.net === 2) { Net.take(d); return; } const left = this.got(d); if (left) { d.n = left; d.hold = d.t + 60; } else G.drops.splice(i, 1); },
  /* გმირი იღებს ნივთს; აბრუნებს, რამდენი ვერ ჩაეტია */
  got(d) {
    const p = G.p; if (d.k === 'coin') { p.coins += d.n; sfx('coin', d.x, d.y); UI.got('coin', d.n); return 0; } if (d.k === 'seed') { p.heal(15 * d.n); sfx('heart', d.x, d.y); return 0; } if (d.k === 'dewdrop') { p.mana(30 * d.n); sfx('mana', d.x, d.y); return 0; }
    const left = p.inv.add(d.k, d.n, d.lv), got = d.n - left; if (got) { sfx('pick', d.x, d.y); UI.got(d.k, got); Quest.on('get', d.k, got); } return left;
  },
  draw(R) {
    const q = R.q; for (const d of G.drops) { if (d.ask || (d.who !== undefined && d.who !== Net.slot) || !R.sees(d.x, d.y, 10, 10, 30)) continue; const y = d.y + 5 + Math.sin(d.t * .05 + d.ph) * 1.4 - 1, it = ITEMS[d.k];
      if (d.k === 'coin') { const s = SPR.coin[Math.floor(d.t / 7 + d.ph) & 3]; q.e = fx4(.35); q.spr(s, d.x - 1, y - 6); if (d.n > 20) q.spr(SPR.coin[0], d.x - 5, y - 3); if (d.n > 80) q.spr(SPR.coin[0], d.x + 4, y - 3); } else if (d.k === 'seed' || d.k === 'dewdrop') { q.e = GLOW; q.spr(SPR[d.k], d.x - 1, y - 6); } else { const s = SPR['i_' + d.k]; if (!s) continue; const z = Math.min(1, 15 / Math.max(s.w, s.h) * (it.kind === 'tile' && !it.furn ? .8 : 1)); if (it.rar > 1 || it.kind === 'wing') { q.c = colf(...hexf(RARITY[it.rar]), .5); q.e = ADD; q.rot(SPR.glow, d.x + 5, y, 0, undefined, undefined, .45, .45); q.reset(); G.light.add(d.x + 5, y, .3, .28, .2); } q.e = it.rar > 0 || it.kind === 'wing' ? fx4(.4) : fx4(.08); q.rot(s, d.x + 5, y, 0, undefined, undefined, z, z); }
      q.reset(); }
  },
};
const hexf = s => { const c = hex(s); return [(c & 255) / 255, (c >>> 8 & 255) / 255, (c >>> 16 & 255) / 255]; };
