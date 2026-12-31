'use strict';
/* ჭურვები, აფეთქებები, დარტყმის ანგარიში */
const TRAIL = { fire: C.fire, sky: C.sky, sun: C.sun, gold: C.gold, smoke: [0x90c8c4d4, 0x70a8a4b8], dark: C.purple, green: C.green, ice: C.sky, pink: C.pink };
const SHOT = {
  arrow: { g: .085, keep: .5 }, arrow_fire: { g: .085, e: 1, l: [.9, .5, .2], tr: 'fire' }, arrow_bulat: { g: .07, keep: .6 }, arrow_sky: { e: 1, l: [.35, .5, .9], tr: 'sky', turn: .05 }, pebble: { g: .16, r: 3 }, bullet: { pierce: 1, tr: 'smoke', life: 70 },
  axe_throw: { g: .14, spin: .35, pierce: 1, r: 8, keep: .35 }, bomb: { s: 'bombp', g: .2, spin: .12, bounce: .45, life: 100, r: 6, boom: 3.4 }, starbolt: { e: 1, spin: .22, l: [.4, .55, 1], tr: 'sky', life: 80, r: 8, turn: .04 }, sunwave: { e: 1, l: [1, .8, .35], life: 44, r: 20, pierce: 99, tr: 'sun', wall: 1 },
  note: { s: 'notes', f: 0, up: 1, e: 1, l: [.3, .6, .5], sine: 1, life: 80, tint: '#8af0c8', tr: 'green' }, chord: { s: 'notes', f: 1, up: 1, e: 1, l: [.6, .5, .25], sine: 1, life: 80, pierce: 1, tint: '#ffd45c', tr: 'gold' }, lock: { e: 1, spin: .2, l: [.6, .45, .15], turn: .11, life: 130, tr: 'gold', r: 7 },
  harp: { s: 'notes', f: 0, up: 1, e: 1, l: [.4, .5, .9], turn: .06, life: 70, tint: '#a8d4ff', tr: 'sky' }, kajiorb: { s: 'orb', e: 1, l: [.5, .2, .8], turn: .05, life: 170, pierce: 6, again: 14, r: 9, tr: 'dark' }, plume: { e: 1, l: [.5, .35, .12], life: 60, pierce: 2, tr: 'gold', r: 6 }, sunnote: { s: 'notes', f: 1, up: 1, e: 1, l: [1, .8, .35], turn: .09, life: 100, pierce: 2, tint: '#ffe9a0', tr: 'sun', r: 8 },
  pwave: { s: 'wave', anim: 5, r: 12, h: 24, ground: 1, pierce: 99, life: 50, up: 1 },
  /* მტრების */
  e_arrow: { g: .05, brk: 1 }, spit: { g: .1, e: 1, tr: 'green', poison: 180, brk: 1 }, icebolt: { g: .04, e: 1, tr: 'ice', brk: 1, l: [.2, .35, .5] }, ember: { g: .11, e: 1, tr: 'fire', l: [.8, .35, .1], burn: 90 }, fireball: { anim: 5, e: 1, tr: 'fire', l: [1, .45, .12], burn: 120, r: 8 }, rock: { g: .15, spin: .1, r: 9, brk: 1, dust: 1 }, bigrock: { g: .17, spin: .07, r: 16, brk: 1, dust: 1, life: 400 },
  elog: { g: .15, spin: .16, r: 11, brk: 1 }, ebone: { g: .07, spin: .3, r: 7, brk: 1 }, eorb: { e: 1, l: [.7, .15, .4], turn: .022, life: 230, brk: 1, r: 7, tr: 'pink' }, eplume: { e: 1, l: [.2, .3, .6], brk: 1, tr: 'sky', r: 6 }, efire: { s: 'ghostfire', anim: 5, up: 1, e: 1, l: [.5, .25, .9], turn: .03, life: 260, r: 8, brk: 1, tr: 'dark' },
  ewave: { s: 'wave', anim: 5, r: 12, h: 24, ground: 1, life: 90, up: 1, pierce: 9 }, breath: { s: 'puff', e: 1, life: 34, r: 9, pierce: 9, wall: 1, grow: .045 }, sunbit: { s: 'starbolt', e: 1, l: [1, .7, .2], spin: .2, r: 8, tint: '#ffcf5a', tr: 'sun', life: 260 },
};
const Shots = {
  add(k, x, y, vx, vy, o = {}) { const d = SHOT[k]; if (G.shots.length > 260) G.shots.shift(); const s = { k, d, x, y, vx, vy, t: 0, life: d.life || 170, r: d.r || 5, pierce: d.pierce || 0, rot: Math.atan2(vy, vx), x0: x, y0: y, z: 1, ...o }; if (o.pierce !== undefined) s.pierce = Math.max(o.pierce, d.pierce || 0); G.shots.push(s); return s; },
  player(k, x, y, a, it, slot, o = {}) {
    const p = G.p, st = p.st, cls = o.cls || (it.kind === 'magic' ? 'magic' : it.kind === 'melee' ? 'melee' : 'ranged'), v = o.vel || it.vel || 7, m = 1 + st.dmg + st[cls]; return this.add(k, x, y, Math.cos(a) * v, Math.sin(a) * v, { dmg: (o.dmg ?? it.dmg) * p.power(slot) * m, kb: it.kb ?? 2, crit: (it.crit ?? 4) + st.crit, cls, burn: o.burn || it.burn || 0, turn: o.home ? Math.max(.05, SHOT[k].turn || 0) : SHOT[k].turn, pierce: o.pierce ?? 0, mine: 1, hit: new Map() });
  },
  foe(k, x, y, vx, vy, dmg, by, o = {}) { return this.add(k, x, y, vx, vy, { foe: 1, dmg, by, ...o }); },
  /* ჭურვი მიზნისკენ */
  aim(k, x, y, v, dmg, by, o = {}) { const p = G.tgt || G.p, d = SHOT[k], D = dist(x, y, p.cx, p.cy), T0 = D / v, lead = o.lead ?? .4, tx = p.cx + p.vx * T0 * lead, ty = p.cy - (d.g ? .5 * d.g * T0 * T0 * .92 : 0), a = Math.atan2(ty - y, tx - x) + (o.spread ? rand(-o.spread, o.spread) : 0) + (o.off || 0); return this.foe(k, x, y, Math.cos(a) * v, Math.sin(a) * v, dmg, by, o); },
  quake(p, it, slot, up) { const D = it.dmg * .7 * up * (1 + p.st.dmg + p.st.melee); for (const s of [-1, 1]) this.add('pwave', p.cx + s * 16, p.y + p.h - 8, s * 4.4, 0, { dmg: D, kb: 6, crit: 0, cls: 'melee', mine: 1, hit: new Map(), pierce: 99 }); G.shake = 8; sfx('slam', p.x, p.y); FX.puff(p.cx, p.y + p.h, 10); },
  drum(p, it, slot) { const D = it.dmg * p.power(slot) * (1 + p.st.dmg + p.st.magic), R = 108; FX.ring(p.cx, p.cy, R, colf(1, .75, .35, .9), 20); FX.ring(p.cx, p.cy, R * .66, colf(1, .5, .3, .8), 14); G.shake = 5; for (const m of G.mobs) if (!m.dead && !m.friend && dist(m.x + m.w / 2, m.y + m.h / 2, p.cx, p.cy) < R + m.w / 2) Combat.strike(m, D, { kx: Math.sign(m.x + m.w / 2 - p.cx) * it.kb, crit: it.crit + p.st.crit, cls: 'magic' }); for (const s of G.shots) if (s.foe && s.d.brk && dist(s.x, s.y, p.cx, p.cy) < R) s.life = 0; },
  target(s, r = 260) { let b = null, bd = r; for (const m of G.mobs) { if (m.dead || m.friend || m.hidden || m.safe || m.d.passive) continue; const d = dist(m.x + m.w / 2, m.y + m.h / 2, s.x, s.y); if (d < bd) { bd = d; b = m; } } return b; },
  step() {
    const w = G.w, p = G.p; for (let i = G.shots.length - 1; i >= 0; i--) {
      const s = G.shots[i], d = s.d; s.t++; if (s.delay > 0) { s.delay--; s.t--; continue; } if (d.tick) { if (d.tick(s) === false || s.t > s.life) G.shots.splice(i, 1); continue; }
      if (s.turn || d.turn) { const tr = s.turn ?? d.turn, tx = s.foe ? s.who || p : (G.tick + i) % 6 === 0 || !s.tg || s.tg.dead ? (s.tg = this.target(s)) : s.tg; if (tx && !tx.dead && (!s.foe || s.t < (s.homeT ?? 130))) { const v = Math.hypot(s.vx, s.vy), a = turn(Math.atan2(s.vy, s.vx), Math.atan2(tx.y + tx.h / 2 - s.y, tx.x + tx.w / 2 - s.x), tr); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; } }
      if (s.acc) { const v = Math.hypot(s.vx, s.vy), q = Math.min(s.vmax || 9, v + s.acc) / (v || 1); s.vx *= q; s.vy *= q; } if (d.g && s.g !== 0) s.vy += s.g ?? d.g; if (d.grow) { s.z += d.grow; s.vx *= .965; s.vy *= .965; }
      const sp = Math.hypot(s.vx, s.vy), n = Math.max(1, Math.ceil(sp / 6)); let dead = false;
      for (let q = 0; q < n && !dead; q++) {
        if (d.ground) { s.x += s.vx / n; const tx = Math.floor((s.x + Math.sign(s.vx) * 6) / 16); let ty = Math.floor(s.y / 16); if (w.solid(tx, ty)) { if (!w.solid(tx, ty - 1)) s.y -= 16; else { dead = true; break; } } else if (!w.solid(tx, ty + 1) && !PLAT[w.at(tx, ty + 1)]) { if (w.solid(tx, ty + 2)) s.y += 16; else { dead = true; break; } } }
        else { const nx = s.x + s.vx / n, ny = s.y + s.vy / n; if (!d.wall && !s.wall && w.solid(Math.floor(nx / 16), Math.floor(ny / 16))) { if (d.bounce) { if (w.solid(Math.floor(nx / 16), Math.floor(s.y / 16))) s.vx *= -d.bounce; else { s.vy *= -d.bounce; s.vx *= .8; } if (Math.hypot(s.vx, s.vy) > 1.2) sfx('land_stone', s.x, s.y, .3); break; } s.x = nx; s.y = ny; dead = true; s.wallHit = 1; break; } s.x = nx; s.y = ny; }
        dead = this.collide(s, d);
      }
      if (d.sine) { const a = Math.atan2(s.vy, s.vx) + Math.PI / 2, o = Math.cos(s.t * .28) * 1.1; s.x += Math.cos(a) * o; s.y += Math.sin(a) * o; }
      if (d.l) G.light.add(s.x, s.y, ...d.l); if (d.tr && G.tick % 2 === 0) { const c = TRAIL[s.tr || d.tr]; FX.add({ x: s.x + rand(-2, 2), y: s.y + rand(-2, 2), vx: -s.vx * .04, vy: -s.vy * .04, c: pick(c), e: d.e ? GLOW : 0, z: rand(1.4, 2.6), life: 14 }); }
      const wet = w.liq[Math.floor(s.y / 16) * w.w + Math.floor(s.x / 16)] > 120; if (wet && !d.boom) { s.vx *= .985; s.vy *= .985; if ((d.burn || s.burn) && s.foe) dead = true; }
      if (dead || s.t > s.life || s.life <= 0 || s.x < 0 || s.x > w.w * 16 || s.y > w.h * 16 + 60) { if (G.net && s.nid && s.foe && s.life <= 0) Net.cut(s); this.end(s, d); G.shots.splice(i, 1); }
    }
  },
  collide(s, d) {
    const p = G.p, r = s.r * (d.grow ? s.z : 1), h = d.h || 0; if (s.foe) {
      if (G.mates.length && s.pierce <= 0 && !d.ground) for (const q of G.mates) if (!q.dead && Math.abs(s.x - q.cx) < 6 + r * .5 && Math.abs(s.y - q.cy) < 14 + r * .5) return true;
      if (p.dead || s.hitP) return false; const top = h ? s.y - h + 8 : s.y - r, bot = h ? s.y + 8 : s.y + r; if (s.x + r < p.x + 1 || s.x - r > p.x + p.w - 1 || bot < p.y + 1 || top > p.y + p.h - 1) return false; if (p.inv0 > 0) return false;
      const from = s.x - s.vx * 3, par = p.block > 0 && p.block <= 11 && Math.sign(from - p.cx) === p.dir; p.hurt(s.dmg, from, { by: s.by, src: s.src }); if (par && !d.ground && p.eq.shield && p.eq.shield.k !== 'shield_wood') { Object.assign(s, { foe: 0, mine: 1, vx: -s.vx * 1.5, vy: -s.vy * 1.5, dmg: s.dmg * 2.2, hit: new Map(), kb: 4, crit: 20, cls: 'melee', turn: .08, t: 0 }); return false; } if (d.poison && !par) p.poison = Math.max(p.poison || 0, d.poison); if (d.burn && !par && !p.st.fireproof) p.burn = Math.max(p.burn || 0, p.st.fireres ? d.burn / 3 : d.burn); if (s.pierce > 0) { s.hitP = 1; return false; } return true;
    }
    for (const m of G.mobs) { if (m.dead || m.friend || m.hidden || m.pass || (m.d.passive && s.cls === 'magic' && s.turn)) continue; const mk = m.main || m, at = s.hit && s.hit.get(mk); if (at !== undefined && !(d.again && s.t - at >= d.again)) continue; const top = h ? s.y - h + 8 : s.y - r, bot = h ? s.y + 8 : s.y + r; if (s.x + r < m.x || s.x - r > m.x + m.w || bot < m.y || top > m.y + m.h) continue; s.hit.set(mk, s.t); if (d.boom) return true; if (!s.ghost) Combat.strike(m, s.dmg, { kx: Math.sign(s.vx || 1) * s.kb, crit: s.crit, burn: s.burn, cls: s.cls, shot: s }); if (s.pierce-- <= 0) return true; } return false;
  },
  end(s, d) { if (d.boom) { Combat.boom(s.x, s.y, d.boom * 16, s.dmg, s.ghost ? { ghost: 1 } : { dig: 1, mine: 1 }); return; } if (s.blast) { Combat.boom(s.x, s.y, s.blast, s.dmg, { foe: 1, by: s.by }); return; } if (s.wallHit) { sfx(d.e ? 'fizz' : 'thunk', s.x, s.y, .4); const c = d.tr ? TRAIL[d.tr] : d.dust ? C.stone : C.wood; FX.burst(s.x - s.vx, s.y - s.vy, d.dust ? 12 : 5, { c, e: d.e ? GLOW : 0, v: 1.8, life: 18 }); if (d.dust) sfx('break_stone', s.x, s.y, .6); if (s.mine && d.keep && chance(d.keep) && ITEMS[s.k]) Drops.add(s.x - s.vx, s.y - s.vy, s.k, 1, { vx: 0, vy: 0 }); } else if (d.e) FX.burst(s.x, s.y, 4, { c: TRAIL[d.tr || 'gold'], e: GLOW, v: 1.2, life: 14, g: 0 }); },
  draw(R) {
    const q = R.q; for (const s of G.shots) { const d = s.d; if (d.draw) { d.draw(s, q, R); q.reset(); continue; } if (s.delay > 0 || !R.sees(s.x - 40, s.y - 40, 80, 80)) continue; let S = SPR[d.s || s.k]; if (Array.isArray(S)) S = S[d.anim ? Math.floor(s.t / d.anim) % (d.s === 'puff' ? 3 : S.length) : d.f ?? 0]; q.e = d.e ? fx4(1, d.grow ? .55 : 0) : 0; if (d.tint || s.tint) q.c = hex(s.tint || d.tint); const a = d.spin ? s.rot + s.t * d.spin * (s.vx < 0 ? -1 : 1) : Math.atan2(s.vy, s.vx); if (d.grow) q.c = ((q.c & 0xffffff) | (clamp(1 - s.t / s.life, 0, 1) * 220) << 24) >>> 0; if (d.ground) q.rot(S, s.x, s.y + 8, 0, S.w / 2, S.h, s.vx < 0 ? -1 : 1, Math.min(1, s.t / 6)); else q.rot(S, s.x, s.y, d.up ? Math.sin(s.t * .2) * .25 : a, undefined, undefined, s.z, s.z); if (d.e && !d.grow) { q.c = d.tint ? (hex(d.tint) & 0xffffff | 0x60000000) >>> 0 : 0x50ffffff; q.e = ADD; q.rot(SPR.glow, s.x, s.y, 0, undefined, undefined, .5, .5); } q.reset(); }
  },
};
/* ელვა: ჯერ ხაზი აფრთხილებს, მერე ურტყამს */
SHOT.bolt = {
  life: 14, tick(s) { if (s.t === 1) { sfx('thunder', s.x, s.y, .8); G.shake = Math.max(G.shake, 5); const y = Combat.floor(s.x, s.y0, 60); s.y1 = y; FX.burst(s.x, y, 16, { c: C.sky, e: GLOW, v: 3, a: -1.57, sp: 1.2 }); } if (s.t < 7) { const p = G.p; if (!p.dead && Math.abs(p.cx - s.x) < 15 && p.y + p.h > s.y0 && p.y < s.y1 + 4) p.hurt(s.dmg, s.x, { by: s.by }); G.light.add(s.x, s.y1 - 20, .9, 1.1, 1.5); G.light.add(s.x, (s.y0 + s.y1) / 2, .9, 1.1, 1.5); } },
  draw(s, q) { if (s.delay > 0) { s.y1 ??= Combat.floor(s.x, s.y0, 60); q.c = colf(.6, .8, 1, .25 + .25 * Math.sin(s.delay * .7)); q.e = ADD; q.box(SPR.px, s.x - 1, s.y0, 2, s.y1 - s.y0); q.c = colf(.6, .8, 1, .5); q.box(SPR.glow, s.x - 14, s.y1 - 5, 28, 10); return; } const S = SPR.bolt[(s.t >> 1) % 3]; q.c = colf(1, 1, 1, 1 - s.t / 15); q.e = ADD; for (let y = s.y0; y < s.y1; y += 128) { const h = Math.min(128, s.y1 - y); q.raw(s.x - 12, y, s.x + 12, y, s.x - 12, y + h, s.x + 12, y + h, S.x, S.y, S.x + S.w, S.y + h); } },
};
/* სვეტი: ცეცხლი ან ყინული ამოდის მიწიდან */
SHOT.geyser = {
  life: 40, tick(s) { if (s.t === 1) sfx(s.ice ? 'ice' : 'flame', s.x, s.y, .7); const h = (s.H || 80) * Math.min(1, s.t / 6); G.light.add(s.x, s.y - h * .5, ...(s.ice ? [.3, .6, 1] : [1.1, .5, .15])); for (let i = 0; i < 2; i++) FX.add({ x: s.x + rand(-8, 8), y: s.y - rand(h * .4), vx: rand(-.4, .4), vy: rand(-5, -2.4), c: pick(s.ice ? C.sky : C.fire), e: GLOW, z: rand(3, 6), life: 20 }); const p = G.p; if (s.t > 4 && s.t < 34 && !p.dead && Math.abs(p.cx - s.x) < 15 && p.y + p.h > s.y - h && p.y < s.y) { p.hurt(s.dmg, s.x, { by: s.by }); if (!s.ice && !p.st.fireproof) p.burn = Math.max(p.burn || 0, 60); } },
  draw(s, q) { if (s.delay > 0) { q.c = s.ice ? colf(.5, .8, 1, .4 + .3 * Math.sin(s.delay * .5)) : colf(1, .5, .2, .4 + .3 * Math.sin(s.delay * .5)); q.e = ADD; q.box(SPR.glow, s.x - 18, s.y - 6, 36, 12); return; } const h = (s.H || 80) * Math.min(1, s.t / 6) * Math.min(1, (s.life - s.t) / 8); q.c = s.ice ? colf(.45, .75, 1, .8) : colf(1, .55, .16, .8); q.e = ADD; q.box(SPR.glow, s.x - 16, s.y - h, 32, h * 1.25); q.c = colf(1, 1, .85, .9); q.box(SPR.glow, s.x - 7, s.y - h * .92, 14, h * 1.15); },
};

const Combat = {
  floor(x, y, n = 40) { const w = G.w, tx = Math.floor(x / 16); let ty = Math.floor(y / 16); for (let i = 0; i < n; i++, ty++) if (w.solid(tx, ty)) return ty * 16; return ty * 16; },
  strike(m, d, o = {}) {
    if (m.dead || m.hidden || m.pass) return 0; const M = m.main || m; if (M.dead || M.dying || m.safe || M.shield > 0) { if (G.tick % 8 === 0 || !o.shot) { sfx('clink', m.x, m.y); FX.burst(m.x + m.w / 2, m.y + m.h / 2, 5, { c: C.gold, e: GLOW, v: 2 }); FX.text(m.x + m.w / 2, m.y, 'No effect', '#c8c0d8'); } return 0; }
    if (m.d.guard && o.kx && Math.sign(-o.kx) === m.dir && m.guardUp && o.cls !== 'magic') { sfx('shield', m.x, m.y); FX.burst(m.x + m.w / 2 + m.dir * 9, m.y + 12, 6, { c: C.iron, v: 2 }); m.guardHit = (m.guardHit || 0) + 1; o.g = 1; d *= .2; }
    const cr = chance((o.crit || 0) / 100); let v = Math.max(1, (d * (m.mul ?? 1) * rand(.9, 1.1)) - (M.d.def || 0) * .5); if (cr) v *= 2; v = Math.max(1, Math.round(v)); M.flash = m.flash = 7; m.hurtT = G.tick;
    FX.text(m.x + m.w / 2, m.y - 2, v, cr ? '#ffb43c' : o.cls === 'magic' ? '#b8dcff' : '#ffffff', cr); sfx(M.d.snd || 'hit', m.x, m.y, cr ? 1 : .8); const X = o.shot ? o.shot.x : m.x + m.w / 2, Y = o.shot ? o.shot.y : clamp(G.p.cy, m.y + 3, m.y + m.h - 3); FX.burst(X, Y, cr ? 12 : 6, { c: M.d.blood || C.red, v: 2.2, life: 22, col: 1 });
    if (cr) G.shake = Math.max(G.shake, 2.5); G.stat.dealt = (G.stat.dealt || 0) + v; if (G.net === 2) Net.hit(m, v, o); else this.apply(m, v, o); return v;
  },
  /* დარტყმის შედეგი. ონლაინში მხოლოდ სამყაროს პატრონთან სრულდება; o.who — სხვა მოთამაშე, თუ მან დაარტყა */
  apply(m, v, o = {}) {
    const M = m.main || m; if (M.dead || M.dying) return; M.hp -= v; M.aggro = 900; M.by = o.who; if (m !== M && m.hp !== undefined) m.hp -= v; if (o.kx && !M.boss) { const k = 1 - (m.d.kbr || 0); if (k > 0) { m.vx = o.kx * k; if (!m.d.fly) m.vy = Math.min(m.vy, -Math.abs(o.kx) * .55 * k); else m.vy *= .5; m.kbT = 10; } } if (o.burn && !M.d.fire) M.burn = Math.max(M.burn || 0, o.burn); if (M.onHit) M.onHit(m, v, o); if (M.hp <= 0) this.kill(M);
  },
  kill(m, who = m.by) {
    if (m.dead) return; if (m.boss) { Bosses.fell(m); return; } m.dead = 1; const d = m.d, x = m.x + m.w / 2, y = m.y + m.h / 2, p = who || G.p; sfx(d.die || 'die_' + (d.voice || 'beast'), m.x, m.y); FX.burst(x, y, 16, { c: d.blood || C.red, v: 3, col: 1, life: 40 }); FX.puff(x, y, 5, d.fire ? 0xff70a8ff : undefined);
    if (d.coins) Drops.add(x, y, 'coin', Math.round(randInt(...d.coins) * (1 + p.st.luck))); if (m.stolen) Drops.add(x, y, 'coin', m.stolen); for (const [k, c, a = 1, b = a] of d.drops) if (chance(c * (1 + p.st.luck))) Drops.add(x, y, k, randInt(a, b)); if (!d.passive) { if (p.hp < p.maxhp && chance(.13)) Drops.add(x, y, 'seed'); if (p.mpv < p.maxmp * .7 && chance(.12)) Drops.add(x, y, 'dewdrop'); }
    if (p === G.p) { G.kills[m.k] = (G.kills[m.k] || 0) + 1; G.stat.kills = (G.stat.kills || 0) + 1; } else Net.ev('k', p.slot, m.k); Quest.on('kill', m.k, 1); if (d.onDie) d.onDie(m);
  },
  boom(x, y, r, dmg, o = {}) {
    const w = G.w, p = G.p; sfx('boom', x, y); if (!o.ghost || dist(x, y, p.cx, p.cy) < 600) G.shake = Math.max(G.shake, 10); FX.ring(x, y, r * 1.2, colf(1, .75, .35, 1), 14); FX.burst(x, y, 30, { c: C.fire, e: GLOW, v: 5, life: 26, g: .02, z: 4 }); FX.puff(x, y, 10, 0xd05a5060); FX.add({ x, y, s: 'glow', c: colf(1, .8, .5, 1), e: ADD, z: r / 14, life: 9 }); G.light.add(x, y, 1.8, 1.3, .8); if (o.ghost) return;
    if (o.mine) for (const m of G.mobs) { if (m.dead || m.friend) continue; const q = Math.max(0, dist(x, y, clamp(x, m.x, m.x + m.w), clamp(y, m.y, m.y + m.h))); if (q < r) this.strike(m, dmg * (1 - q / r * .5), { kx: Math.sign(m.x + m.w / 2 - x) * 7, crit: 4 }); } const D = dist(x, y, p.cx, p.cy); if (D < r) p.hurt(o.mine ? 34 * (1 - D / r * .5) : dmg * (1 - D / r * .4), x, { by: o.by || 'Explosion' });
    if (o.dig) { const R = Math.ceil(r / 16), X = Math.floor(x / 16), Y = Math.floor(y / 16); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { if (Math.hypot(i, j) > r / 16 - .2) continue; const a = X + i, b = Y + j, d = w.def(a, b); if (!d.id || d.obj || d.tree || a < 2 || b < 2 || a > w.w - 3 || b > w.h - 3) continue; if (d.block && (d.tier > 2 || w.guarded(a, b))) continue; const L = w.kill(a, b); if (d.loot) { for (const q of L) if (q[0] === '*jug') p.jug(q); } else Drops.list(L.filter(q => q[0] !== '*jug' && chance(.75))); } Houses.dirty = 60; }
  },
};
