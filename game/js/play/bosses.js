'use strict';
/* შვიდი მცველი. თითოს აქვს: where (სად იხმობა), init, tick(b, p, w, rage), draw */
const BOSS = {}, GB = .34;
const BH = {
  set(b, st, t = 0) { b.last = b.st; b.st = st; b.t = t; b.n = 0; }, cx: b => b.x + b.w / 2, cy: b => b.y + b.h / 2,
  touch(b, box, dmg, m) { const p = G.p; if (G.net === 1 && dmg) Net.box(b, box, dmg, m); if (!p.dead && dmg && Phys.overlap(box, p, -4)) p.hurt(dmg, box.x + box.w / 2, { by: b.d.n, src: b }); },
  pickNew(b, L) { const M = L.filter(k => k !== b.last || L.length < 2); return pick(M); },
  unstick(b) { const w = G.w; for (let i = 0; i < 12 && Phys.hitX(w, b.x, b.y, b.w, b.h); i++) b.y = Math.floor((b.y + b.h - .01) / 16) * 16 - b.h; if (Phys.hitX(w, b.x, b.y, b.w, b.h)) for (const s of [16, -16, 32, -32, 48, -48, 64, -64]) if (Phys.free(w, b.x + s, b.y, b.w, b.h)) { b.x += s; return; } },
  walk(b, dir, v) { const w = G.w; b.vx = approach(b.vx, dir * v, .14); if (b.ground && (b.hitL || b.hitR)) { const bx = Math.floor((b.cx + dir * (b.w / 2 + 8)) / 16), by = Math.floor((b.y + b.h - 4) / 16); let h = 1; while (h < 9 && w.solid(bx, by - h)) h++; b.vy = -Math.sqrt(2 * GB * (Math.min(h, 8) * 16 + 14)); b.hop = dir; } if (!b.ground && b.hop) b.vx = approach(b.vx, b.hop * v * 1.3, .3); else if (b.ground) b.hop = 0; b.vy = Math.min(b.vy + GB, 11); b.step = 1; Phys.move(w, b); b.anim += Math.abs(b.vx) * .045; if (b.ground && Math.abs(b.vx) > .4) { const f = Math.floor(b.anim) % 2; if (f !== b.ft) { b.ft = f; sfx('stomp', b.cx, b.y, .6); G.shake = Math.max(G.shake, 1.6); } } if (Phys.wet(w, b) > .5) b.vy -= .5; },
  still(b) { b.vx *= .82; b.vy = Math.min(b.vy + GB, 11); Phys.move(G.w, b); },
  leap(b, tx, ty, lo = 40, hi = 66) { const dx = tx - b.cx, dy = ty - (b.y + b.h), T0 = clamp(34 + Math.abs(dx) * .07 + Math.max(0, -dy) * .06, lo, hi); b.vx = clamp(dx / T0, -9, 9); b.vy = clamp((dy - .5 * GB * T0 * T0) / T0, -13, -5); b.air = 1; b.ground = false; b.ty = ty; sfx('leap', b.cx, b.y); FX.puff(b.cx, b.y + b.h, 10); },
  /* აფრენისას კედლებში გადის, დაშვებისას მიწაზე ჯდება; აბრუნებს 1-ს დაჯდომისას */
  fly(b) { b.vy = Math.min(b.vy + GB, 12); if (b.vy < 0 || b.y + b.h < b.ty - 26) { b.x += b.vx; b.y += b.vy; b.un = 1; return 0; } if (b.un) { b.un = 0; if (Phys.hitX(G.w, b.x, b.y, b.w, b.h)) this.unstick(b); } b.step = 1; Phys.move(G.w, b); if (b.ground) { b.air = 0; b.vx = 0; return 1; } return 0; },
  waves(b, v, dmg, only) { for (const s of only ? [only] : [-1, 1]) Shots.foe('ewave', b.cx + s * (b.w / 2 + 4), b.y + b.h - 8, s * v, 0, dmg, b.d.n); G.shake = Math.max(G.shake, 9); sfx('slam', b.cx, b.y); FX.puff(b.cx, b.y + b.h, 14); },
  /* ქვების ცვენა მოთამაშის თავზე */
  rocks(b, n, dmg, sp = 190, k = 'rock') { const p = G.tgt || G.p, w = G.w; for (let i = 0; i < n; i++) { const x = p.cx + (i ? rand(-sp, sp) : p.vx * 20); let y = p.cy - 24, c = 0; while (c < 15 && !w.solid(Math.floor(x / 16), Math.floor((y - 16) / 16))) { y -= 16; c++; } const D = 34 + i * 9; Shots.foe(k, x, y + 6, 0, .6, dmg, b.d.n, { delay: D }); Events.after(Math.max(1, D - 26), () => { for (let q = 0; q < 5; q++) FX.add({ x: x + rand(-10, 10), y, vy: rand(.4, 1.6), c: pick(C.stone), z: 2, life: 30, g: .06 }); const f = Combat.floor(x, y + 20, 40); FX.ring(x, f - 2, 16, colf(1, .5, .3, .8), 26); }); } },
  ring(b, k, n, v, dmg, off = 0, o = {}) { for (let i = 0; i < n; i++) { const a = off + i / n * TAU; Shots.foe(k, b.cx, b.cy, Math.cos(a) * v, Math.sin(a) * v, dmg, b.d.n, o); } },
  fan(b, k, n, v, dmg, sp, x, y, o = {}) { for (let i = 0; i < n; i++) Shots.aim(k, x ?? b.cx, y ?? b.cy, v, dmg, b.d.n, { off: (i - (n - 1) / 2) * sp, ...o }); },
  steer(b, tx, ty, v, a) { const dx = tx - b.cx, dy = ty - b.cy, D = Math.hypot(dx, dy) || 1, s = Math.min(v, D * .12); b.vx = lerp(b.vx, dx / D * s, a); b.vy = lerp(b.vy, dy / D * s, a); b.x += b.vx; b.y += b.vy; return D; },
  part(b, o) { const m = { main: b, d: b.d, k: b.k, x: 0, y: 0, w: 30, h: 30, vx: 0, vy: 0, flash: 0, mul: 1, ...o }; G.mobs.push(m); b.parts.push(m); return m; },
  at(m, x, y) { m.x = x - m.w / 2; m.y = y - m.h / 2; },
  chain(q, x0, y0, x1, y1, sag = 10) { const n = Math.max(2, Math.floor(dist(x0, y0, x1, y1) / 9)); let px = x0, py = y0; for (let i = 1; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag; q.rot(SPR.link[i & 1], (x + px) / 2, (y + py) / 2, Math.atan2(y - py, x - px)); px = x; py = y; } },
};

const Bosses = {
  wait: 0, next: null, away: 0, owner: null, tg: null, tgT: 0,
  /* ვის ებრძვის: მარტო თამაშისას ჩემს გმირს, მეგობრებთან — ახლომყოფთაგან ერთ-ერთს, რამდენიმე წამით */
  hero() {
    if (!G.mates.length) return G.p; const L = [G.p, ...G.mates].filter(q => !q.dead), b = G.boss; if (!L.length) return G.p; if (!b) return L.includes(this.owner) ? this.owner : L[0]; const D = q => dist(b.cx, b.cy, q.cx, q.cy), max = b.d.leash || 1500;
    if (!L.includes(this.tg) || --this.tgT <= 0 || D(this.tg) > max) { const N = L.filter(q => D(q) < Math.min(max, 1100)); this.tg = N.length ? pick(N) : L.reduce((a, q) => D(q) < D(a) ? q : a); this.tgT = randInt(300, 540); } return this.tg;
  },
  call(k, slot) {
    const p = G.p, D = BOSS[k]; if (G.boss || this.wait || G.won === 1) { UI.msg('A boss fight is already under way', 'bad'); return; } const why = D.where(G.place, p, G.w.meta); if (why) { UI.msg(why, 'bad'); return; }
    const it = slot ? slot.k : null; if (slot) p.inv.take(it, 1); if (G.net === 2) Net.req('B', k, it || 0); else this.start(k, it, p);
  },
  start(k, item, p) { const D = BOSS[k]; this.item = item; this.owner = p; this.wait = 130; this.next = k; Net.wide(() => { sfx(D.call || 'horn', p.x, p.y); UI.msg(D.omen, 'bad'); }); G.shake = 6; Quest.on('call', k, 1); },
  spawn(k) {
    const d = BOSS[k], p = this.hero(), w = G.w, D = DIFF[w.meta.diff] || DIFF.normal, b = { k, d, boss: 1, w: d.w, h: d.h, x: p.x, y: p.y, vx: 0, vy: 0, dir: 1, t: 0, tt: 0, n: 0, st: 'in', anim: 0, flash: 0, cd: 70, parts: [], slide: 1, mul: 1, heavy: 0, get cx() { return this.x + this.w / 2; }, get cy() { return this.y + this.h / 2; } }; b.hp = b.max = Math.round(d.hp * D.hp * (1 + .6 * G.mates.length)); this.tgT = 0; G.boss = b; G.mobs.push(b); d.init(b, p, w); this.away = 0; UI.boss(b); sfx('roar', b.cx, b.cy); G.shake = 12; G.stat.boss0 = G.tick; return b;
  },
  step() {
    const p = this.hero(), w = G.w; if (this.wait > 0) { if (p.dead) { this.wait = 0; return; } if (--this.wait % 26 === 0) { G.shake = Math.max(G.shake, 4); sfx('stomp', p.x, p.y, .8); } if (!this.wait) this.spawn(this.next); return; } const b = G.boss; if (!b) return; if (G.mates.length) G.tgt = p; b.t++; b.tt++;
    if (b.dying) { this.dyingStep(b); return; } if (b.burn > 0) { b.burn--; if (b.burn % 20 === 0 && !b.safe) { const v = Math.round(6 + b.max * .0012); b.hp -= v; FX.text(b.cx, b.y, v, '#ff9a4a'); if (b.hp <= 0) { Combat.kill(b); return; } } if (G.tick % 4 === 0) FX.add({ x: b.cx + rand(-b.w / 2, b.w / 2), y: b.y + rand(b.h), vy: -.8, c: pick(C.fire), e: GLOW, z: 2.6, life: 18 }); }
    const rage = clamp(1 - b.hp / b.max, 0, 1); b.fr = undefined; b.shk = 0; b.d.tick(b, p, w, rage); if (b.d.lum) G.light.add(b.cx, b.cy, ...b.d.lum); for (const m of b.parts) if (m.flash) m.flash--;
    if (p.dead || dist(b.cx, b.cy, p.cx, p.cy) > (b.d.leash || 1500)) { if (++this.away > (p.dead ? 100 : 240)) this.leave(b); } else this.away = 0;
  },
  leave(b) { UI.msg(`${b.d.n} has left`, 'dim'); FX.puff(b.cx, b.cy, 20); this.clear(b); if (this.item && ITEMS[this.item] && this.owner && this.owner !== G.p) Net.gift(this.owner, this.item); else if (this.item && ITEMS[this.item]) { if (G.p.inv.add(this.item, 1)) Drops.add(G.p.cx, G.p.cy, this.item, 1); UI.msg(`“${ITEMS[this.item].n}” was returned to you`, 'gold'); } b.d.gone?.(b); },
  clear(b) { b.dead = b.gone = 1; for (const m of b.parts) m.dead = m.gone = 1; G.mobs = G.mobs.filter(m => m !== b && m.main !== b); G.shots = G.shots.filter(s => !s.foe); G.boss = null; UI.boss(null); },
  fell(b) { if (b.dying) return; b.hp = 0; b.dying = b.d.dieT || 170; b.vx *= .3; b.vy = 0; for (const s of G.shots) if (s.foe) s.life = 0; for (const m of G.mobs) if (!m.boss && !m.main && !m.friend && !m.d.passive && m.minion) Combat.kill(m); sfx('roar', b.cx, b.cy); G.slow = 26; G.shake = 14; b.d.fell?.(b); },
  dyingStep(b) {
    const d = b.d, p = G.p; p.inv0 = Math.max(p.inv0, 20); b.flash = b.dying % 8 < 4 ? 7 : 0; if (b.dying % 9 === 0) { const s = b.parts.length && chance(.6) ? pick(b.parts) : b, x = s.x + rand(s.w), y = s.y + rand(s.h); FX.burst(x, y, 14, { c: d.blood || C.red, e: GLOW, v: 3.6 }); FX.puff(x, y, 4); FX.ring(x, y, 26, colf(1, .85, .5, 1), 12); sfx('boom', x, y, .5); G.shake = Math.max(G.shake, 5); } b.d.dying?.(b); if (!b.d.float) { b.vy = Math.min(b.vy + GB, 9); if (!b.d.ghost) Phys.move(G.w, b); }
    if (--b.dying > 0) return; const x = b.cx, y = b.cy; Combat.boom(x, y, 70, 0, {}); FX.burst(x, y, 70, { c: [...C.gold, ...C.sun], e: GLOW, v: 7, life: 60, g: .04, z: 3 }); FX.ring(x, y, 190, colf(1, .9, .55, 1), 34); UI.flash('#fff4cc', .8); G.shake = 18; this.loot(b, x, y); this.clear(b);
    const m = G.w.meta, first = !m.boss[b.k]; m.boss[b.k] = (m.boss[b.k] || 0) + 1; if (first) m.bossT[b.k] = m.day; UI.msg(`${d.n} has been defeated`, 'gold'); sfx('victory'); G.stat.bosses = (G.stat.bosses || 0) + 1; Quest.on('boss', b.k, 1); if (d.done) d.done(b, first);
  },
  /* მეგობრებთან თამაშისას ყველას თავისი ნადავლი აქვს (who), ფრთა კი ერთია */
  loot(b, x, y) { if (G.mates.length) { this.lootOf(b, x, y, 0, G.p.st.luck); for (const q of G.mates) this.lootOf(b, x, y, q.slot, q.st.luck); } else this.lootOf(b, x, y, undefined, G.p.st.luck); },
  lootOf(b, x, y, who, luck) { const d = b.d, m = G.w.meta, first = !m.boss[b.k], drop = (k, n = 1) => Drops.add(clamp(x + rand(-30, 30), 40, G.w.w * 16 - 40), y, k, n, { vy: -rand(2, 5), vx: rand(-2.4, 2.4), who }); drop('coin', Math.round(d.coins * rand(.9, 1.1) * (1 + luck))); for (const [k, c, a = 1, n = a] of d.loot) if (chance(c)) drop(k, randInt(a, n)); if (first) for (const k of d.first || []) drop(k); else for (const k of d.first || []) if (chance(.35)) drop(k); const wk = 'wing' + (d.wing + 1); if (!who && !m.wings[d.wing] && !G.p.inv.count(wk)) { const q = Drops.add(x, y, wk, 1, { vy: -4.5, vx: 0 }); void q; } for (let i = 0; i < 5; i++) drop('seed'); for (let i = 0; i < 3; i++) drop('dewdrop'); },
  draw(b, R, q) { const sh = b.shk ? rand(-1.6, 1.6) : 0; q.e = fx4(b.d.glow || .06, 0, b.flash > 3 ? .6 : 0); b.d.draw(b, R, q, sh); },
};

/* ==== 1. ოჩოკოჩი ==== */
BOSS.ocho = {
  n: 'Ochokochi', t: 'Master of the Forest', hp: 1400, dmg: 21, def: 4, w: 42, h: 72, wing: 0, coins: 160, music: 'ocho', omen: 'Branches are snapping in the forest. Something big is coming...', loot: [['ocho_hide', 1, 17, 22], ['heal_s', 1, 3, 5], ['leather', 1, 4, 8]], first: ['club'],
  where: pl => pl === 'forest' || pl === 'meadow' ? '' : 'The Forest Horn only works in a forest or a meadow',
  init(b, p, w) { const s = p.cx < w.w * 8 ? 1 : -1, X = clamp(Math.floor((p.cx + s * 430) / 16), 8, w.w - 9); b.x = X * 16 - 13; b.y = w.surf[X] * 16 - b.h - 160; b.dir = -s; b.ty = 0; BH.leap(b, p.cx + s * 170, p.y + p.h, 50, 74); BH.set(b, 'leap', 40); },
  tick(b, p, w, rage) {
    const dx = p.cx - b.cx, ax = Math.abs(dx), dy = p.y + p.h - b.y - b.h, hot = rage > .5; b.mul = 1; if (hot && !b.hot) { b.hot = 1; BH.set(b, 'roar'); }
    switch (b.st) {
      case 'walk': b.dir = Math.sign(dx) || 1; BH.walk(b, ax < 14 ? 0 : b.dir, hot ? 2.3 : 1.5); if (--b.cd <= 0 && b.ground) BH.set(b, BH.pickNew(b, ax > 330 || Math.abs(dy) > 110 ? ['leap', 'leap2'] : hot ? ['leap', 'logs', 'charge', 'charge2'] : ['leap', 'logs', 'charge'])); break;
      case 'leap': case 'leap2': if (b.t < 32) { b.fr = 5; b.dir = Math.sign(dx) || 1; BH.still(b); if (b.t > 14) b.shk = 1; } else if (b.t === 32) BH.leap(b, p.cx + p.vx * 14, p.y + p.h); else { b.fr = b.vy < 3 ? 6 : 7; if (BH.fly(b)) { BH.waves(b, hot ? 4.2 : 3.4, 18); b.n++; if (hot && !b.again) { b.again = 1; b.t = 18; } else { b.again = 0; BH.set(b, 'rest'); b.cd = 26; } } if (b.t > 260) { BH.unstick(b); BH.set(b, 'walk'); b.cd = 30; } } break;
      case 'logs': { const n = hot ? 5 : 3; b.dir = Math.sign(dx) || 1; BH.still(b); b.fr = b.t < 28 || (b.t - 28) % 15 > 7 ? 7 : 6; if (b.t >= 28 && (b.t - 28) % 15 === 0 && b.n < n) { b.n++; Shots.aim('elog', b.cx + b.dir * 10, b.y - 6, 6.4 + rand(.8), 17, b.d.n, { spread: .1, lead: .6 }); sfx('throw', b.cx, b.y); } if (b.t > 40 + n * 15) { BH.set(b, 'walk'); b.cd = randInt(50, 80); } break; }
      case 'charge': case 'charge2': if (b.t < 40) { b.fr = b.t & 8 ? 0 : 8; b.shk = 1; BH.still(b); if (b.t < 26) b.dir = Math.sign(dx) || 1; if (b.t === 6) sfx('snort', b.cx, b.y); if (b.t % 6 === 0) FX.puff(b.cx - b.dir * 16, b.y + b.h, 2); break; } b.fr = 8; b.vx = approach(b.vx, b.dir * (hot ? 6.4 : 5.3), .5); b.vy = Math.min(b.vy + GB, 11); { const v = b.vx; Phys.move(w, b); if (b.hitL || b.hitR) { const bx = Math.floor((b.cx + b.dir * (b.w / 2 + 6)) / 16), by = Math.floor((b.y + b.h - 4) / 16); let h = 1; while (h < 8 && w.solid(bx, by - h)) h++; if (h > 2 && b.t > 46) { BH.set(b, 'stun'); b.vx = -b.dir * 2; b.vy = -3; G.shake = 12; sfx('slam', b.cx, b.y); FX.burst(b.cx + b.dir * 22, b.y + 20, 20, { c: C.stone, v: 3 }); break; } b.vy = -Math.sqrt(2 * GB * (h * 16 + 8)); b.vx = v; } } if (b.ground && b.t % 5 === 0) { FX.puff(b.cx - b.dir * 14, b.y + b.h, 2); sfx('stomp', b.cx, b.y, .4); } if (b.t > 130 || (b.t > 60 && -Math.sign(dx) === b.dir && ax > 200)) { BH.set(b, 'walk'); b.cd = randInt(40, 70); } break;
      case 'stun': b.fr = 9; b.mul = 1.6; BH.still(b); if (b.t % 20 === 0) FX.add({ x: b.cx + rand(-16, 16), y: b.y - 6, s: 'star', c: hex('#ffd45c'), e: GLOW, vy: -.4, life: 26 }); if (b.t > 120) { BH.set(b, 'walk'); b.cd = 40; } break;
      case 'roar': b.fr = 7; b.shk = 1; BH.still(b); if (b.t === 20) { sfx('roar', b.cx, b.y); G.shake = 12; FX.ring(b.cx, b.y + 20, 130, colf(1, .8, .5, .9), 26); for (let i = 0; i < 3; i++) { const m = Mobs.make('burr', b.cx + (i - 1) * 30, b.y + 10); m.vy = -5; m.aggro = 900; m.minion = 1; } } if (b.t > 60) { BH.set(b, 'walk'); b.cd = 20; } break;
      default: b.fr = 7; BH.still(b); if (b.t > b.cd) { BH.set(b, 'walk'); b.cd = randInt(46, 80); }
    } if (b.st !== 'stun') BH.touch(b, b, b.d.dmg);
  },
  draw(b, R, q, sh) { const f = b.dying ? 9 : b.fr ?? (Math.abs(b.vx) > .3 && b.ground ? 1 + Math.floor(b.anim) % 4 : 0); q.spr(SPR.ocho[f], Math.round(b.cx - 48 + sh), Math.round(b.y + b.h - 89 + (b.lift || 0)), b.dir < 0); },
};

/* ==== 2. ბაყბაყდევი ==== */
BOSS.devi = {
  n: 'Bakbak-Devi', t: 'The Three-Headed Giant', hp: 3000, dmg: 30, def: 10, w: 56, h: 100, wing: 1, coins: 320, music: 'devi', omen: 'The ground shakes. The smell has woken all three heads...', loot: [['devi_tooth', 1, 14, 18], ['heal_s', 1, 4, 6], ['bar_gold', 1, 3, 6]], first: ['devi_club'],
  where: pl => pl === 'mount' || pl === 'deep' ? '' : 'Lay the platter out in the mountains or a deep cave',
  init(b, p, w) { const s = chance(.5) ? 1 : -1; b.x = clamp(p.cx + s * 380, 60, w.w * 16 - 90); b.y = p.y - 330; b.heads = 3; BH.leap(b, p.cx + s * 170, p.y + p.h, 50, 70); BH.set(b, 'stomp', 40); },
  tick(b, p, w, rage) {
    const dx = p.cx - b.cx, ax = Math.abs(dx), dy = p.y + p.h - b.y - b.h, hn = b.hp > b.max * 2 / 3 ? 3 : b.hp > b.max / 3 ? 2 : 1, v = 1 + (3 - hn) * .45; b.mul = 1; b.open = -1;
    if (hn < b.heads) { b.heads = hn; b.air = 0; BH.set(b, 'lost'); if (Phys.hitX(w, b.x, b.y, b.w, b.h)) BH.unstick(b); const [hx, hy] = this.headAt(b, hn === 2 ? 0 : 2); FX.burst(hx, hy, 40, { c: C.red, v: 4.4, life: 50, col: 1 }); FX.burst(hx, hy, 14, { c: C.bone, v: 3.6, life: 50, col: 1 }); FX.text(b.cx, b.y - 30, hn === 2 ? 'Two heads left' : 'One head left', '#ffd45c', 1); sfx('roar', b.cx, b.y); G.shake = 14; Drops.add(hx, hy, 'devi_tooth', 2); for (let i = 0; i < 2; i++) Drops.add(hx, hy, 'seed'); return; }
    switch (b.st) {
      case 'walk': b.dir = Math.sign(dx) || 1; BH.walk(b, ax < 30 ? 0 : b.dir, v); if (--b.cd <= 0 && b.ground) { if (hn > 1 && (b.sinceA = (b.sinceA || 0) + 1) > 3) { b.sinceA = 0; BH.set(b, 'argue'); } else BH.set(b, ax > 340 || dy < -90 || dy > 110 ? pick(['stomp', 'throw']) : ax < 110 ? 'club' : BH.pickNew(b, ['throw', 'stomp', 'club'])); } break;
      case 'club': { const W = hn === 1 ? 24 : 34; b.dir = b.t < W - 8 ? Math.sign(dx) || 1 : b.dir; if (b.t < W) { b.fr = 5; if (ax > 80) BH.walk(b, b.dir, v * 1.6); else BH.still(b); b.fr = 5; if (b.t > W - 12) b.shk = 1; } else { b.fr = 6; BH.still(b); if (b.t === W) { BH.waves(b, 4.4, 24, b.dir); BH.rocks(b, 2 + (3 - hn), 24, 150); } if (b.t < W + 7) BH.touch(b, { x: b.cx + (b.dir > 0 ? 6 : -84), y: b.y + 10, w: 78, h: b.h - 8 }, 42); if (b.t > W + 26) { if (hn < 3 && b.n++ < 1 && chance(.6)) { b.t = 8; } else { BH.set(b, 'walk'); b.cd = randInt(44, 76); } } } break; }
      case 'throw': { const n = 4 - hn; b.dir = Math.sign(dx) || 1; b.fr = 7; BH.still(b); if (b.t >= 34 && (b.t - 34) % 24 === 0 && b.n < n) { b.n++; Shots.aim('bigrock', b.cx + b.dir * 16, b.y - 12, 7.6, 34, b.d.n, { lead: .7 }); sfx('throw', b.cx, b.y); } if (b.t > 24 && b.t < 34) b.shk = 1; if (b.t > 46 + n * 24) { BH.set(b, 'walk'); b.cd = randInt(44, 80); } break; }
      case 'stomp': if (b.t < 34) { BH.still(b); b.dir = Math.sign(dx) || 1; b.fr = 7; if (b.t > 16) b.shk = 1; } else if (b.t === 34) BH.leap(b, p.cx + p.vx * 10, p.y + p.h, 44, 70); else { b.fr = 5; if (BH.fly(b)) { BH.waves(b, 4, 24); BH.rocks(b, 5 - hn + 1, 24, 210); BH.set(b, 'rest'); b.cd = 34; } if (b.t > 280) { BH.unstick(b); BH.set(b, 'walk'); } } break;
      case 'argue': b.fr = 0; b.mul = 1.35; BH.still(b); if (b.t % 34 === 6) { const L = ['Let’s eat it first!', 'No, let’s boil it first!', 'I like salt!', 'You ate last time!', 'Quiet! I’m sleepy!', 'Leave me alone!']; b.open = b.n++ % hn; const h = this.headAt(b, [1, 0, 2][b.open]); FX.text(h[0], h[1] - 26, pick(L), '#ffe2a0', 1); sfx('grumble', b.cx, b.y); } b.talk = 1; if (b.t > 130) { BH.set(b, 'walk'); b.cd = 24; b.talk = 0; } break;
      case 'lost': b.fr = 7; b.mul = 1.2; b.shk = 1; BH.still(b); if (b.t > 74) { BH.set(b, 'stomp'); } break;
      default: b.fr = 6; BH.still(b); if (b.t > b.cd) { BH.set(b, 'walk'); b.cd = randInt(40, 70); }
    } BH.touch(b, b, b.d.dmg);
  },
  /* k: 0 უკანა, 1 შუა, 2 წინა */
  headAt(b, k) { const f = b.fr ?? 0, dip = f === 6 ? 13 : f === 5 ? 1 : Math.abs(Math.cos(b.anim * Math.PI / 2)) * 1, lean = f === 6 ? 9 : f === 5 ? -4 : 0, bob = Math.sin(b.tt * .06 + k * 2) * 1.6; return [b.cx + b.dir * ([-21, 2, 23][k] + lean), b.y + b.h - 102 + dip + [4, -6, 5][k] + bob]; },
  draw(b, R, q, sh) {
    const f = b.fr ?? (Math.abs(b.vx) > .25 && b.ground ? 1 + Math.floor(b.anim) % 4 : 0), y = Math.round(b.y + b.h - 133 + (b.lift || 0)), x = Math.round(b.cx - 68 + sh); b.fr = f; const alive = b.heads >= 3 ? [1, 1, 1] : b.heads === 2 ? [0, 1, 1] : [0, 1, 0], head = k => { const [hx, hy] = this.headAt(b, k); if (b.dying && k !== 1) return; if (alive[k]) { const op = b.st === 'argue' ? (b.t % 34 > 6 && b.t % 34 < 26 && [1, 0, 2][(b.n + b.heads - 1) % b.heads] === k) : b.fr === 7 || b.fr === 6 || b.flash > 4; q.rot(SPR.devi_h[[2, 0, 4][k] + (op ? 1 : 0)], hx + sh, hy, Math.sin(b.tt * .05 + k) * .06, 19, 21, b.dir, 1); } else q.rot(SPR.devi_stump, hx + sh - b.dir * 1, hy + 14, 0, 11, 7, b.dir, 1); };
    head(0); q.spr(SPR.devi[f], x, y, b.dir < 0); head(2); head(1);
  },
};

/* ==== 3. კოლხეთის ვეშაპი ==== */
BOSS.veshapi = {
  n: 'Dragon of Colchis', t: 'Guardian of the Golden Fleece', hp: 4400, dmg: 34, pow: .85, lum: [.6, .85, .62], def: 14, w: 40, h: 34, wing: 2, coins: 460, music: 'vesh', ghost: 1, float: 1, blood: C.teal, leash: 1900, omen: 'The water is churning. The glint of gold has lured the guardian out...', loot: [['scale', 1, 16, 22], ['heal_m', 1, 2, 4], ['fish', 1, 3, 6]], first: ['fleece', 'key_kaji'],
  where: pl => pl === 'swamp' || pl === 'sea' ? '' : 'Throw the lure into the swamp of Colchis or by the sea',
  init(b, p) { b.x = p.cx - 300; b.y = p.y + 420; b.vx = 3; b.vy = -4; b.seg = Array.from({ length: 21 }, (_, i) => ({ x: b.x - i * 4, y: b.y + i * 22, a: -1.2 })); for (let i = 0; i < 21; i++) BH.part(b, { i, w: i < 13 ? 28 : 20, h: i < 13 ? 28 : 20, mul: i === 5 ? 2.3 : .75, gold: i === 5 }); BH.set(b, 'hunt'); b.cd = 240; },
  tick(b, p, w, rage) {
    const hot = rage > .5, X = Math.floor(b.cx / 16), Y = Math.floor(b.cy / 16), inG = w.solid(X, Y) || (w.liq[Y * w.w + X] || 0) > 100 || Y > w.surf[clamp(X, 0, w.w - 1)] + 2, V = (hot ? 6 : 5) * (inG ? 1.1 : 1), sp = Math.hypot(b.vx, b.vy) || 1; if (hot && !b.hot) { b.hot = 1; Events.rainTo = 1; UI.msg('The dragon is furious', 'bad'); sfx('roar', b.cx, b.cy); for (let i = 0; i < 3; i++) Mobs.make('mosquito', p.cx + rand(-200, 200), p.y - 160).minion = 1; }
    const go = (tx, ty, tr, v) => { const a = turn(Math.atan2(b.vy, b.vx), Math.atan2(ty - b.cy, tx - b.cx), tr), s = approach(sp, v, .16); b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; }; b.open = 0;
    switch (b.st) {
      case 'hunt': if (inG) go(p.cx, p.cy, .046, V); else { go(p.cx, p.cy, .017, V); b.vy += .07; } if (!inG && b.t % 58 === 0 && dist(b.cx, b.cy, p.cx, p.cy) < 420) { BH.fan(b, 'spit', hot ? 5 : 3, 5.4, 26, .2); sfx('spit', b.cx, b.cy); b.jaw = 24; } if (b.t > b.cd) BH.set(b, pick(hot ? ['breach', 'coil', 'breach'] : ['breach', 'coil'])); break;
      case 'breach': { const f = Combat.floor(p.cx, p.cy, 30); if (b.t < 150 && b.n === 0) { go(b.tx ?? p.cx, f + 330, .075, V * 1.35); if (b.cy > f + 230 && Math.abs(b.cx - p.cx) < 200) { b.n = 1; b.t = 200; b.bx = p.cx + p.vx * 12; } else if (b.t > 140) { b.n = 1; b.t = 200; b.bx = p.cx; } } else if (b.n === 1) { b.x += (b.bx - b.cx) * .08; go(b.bx, f + 280, .1, 3); if (b.t % 5 === 0) { const y = Combat.floor(b.bx, f - 60, 20); FX.puff(b.bx + rand(-20, 20), y, 2); FX.dust(Math.floor(b.bx / 16), Math.floor(y / 16), w.def(Math.floor(b.bx / 16), Math.floor(y / 16)), 4); G.shake = Math.max(G.shake, 3); } if (b.t % 20 === 0) sfx('rumble', b.bx, f); if (b.t > 246) { b.n = 2; b.vx = 0; b.vy = -12.5; sfx('roar', b.cx, b.cy); } } else { b.vy += .17; b.vx = approach(b.vx, Math.sign(p.cx - b.cx) * 1.6, .05); if (b.vy > -1.4 && b.n === 2) { b.n = 3; b.jaw = 40; BH.ring(b, 'spit', hot ? 12 : 8, 4, 26, rand(TAU)); sfx('spit', b.cx, b.cy); } if (b.vy > 3 && inG) { BH.set(b, 'hunt'); b.cd = randInt(200, 320); } } break; }
      case 'coil': { b.an = (b.t === 1 ? Math.atan2(b.cy - p.cy, b.cx - p.cx) : b.an) + .042; const r = 172; go(p.cx + Math.cos(b.an) * r, p.cy + Math.sin(b.an) * r, .2, 7.4); if (b.t > 50 && b.t % (hot ? 24 : 34) === 0) { b.jaw = 14; Shots.aim('spit', b.cx, b.cy, 4.2, 24, b.d.n, { lead: .2 }); sfx('spit', b.cx, b.cy, .7); } if (b.t > 260) { BH.set(b, 'hunt'); b.cd = randInt(180, 300); } break; }
    }
    b.x += b.vx; b.y += b.vy; b.y = Math.min(b.y, w.h * 16 - 80); if (b.jaw > 0) { b.jaw--; b.open = 1; } if (dist(b.cx, b.cy, p.cx, p.cy) < 90) b.open = 1; if (inG !== b.was) { b.was = inG; if (Math.abs(b.cx - p.cx) < 500) { FX.puff(b.cx, b.cy, 10); FX.burst(b.cx, b.cy, 16, { c: w.liq[Y * w.w + X] > 40 ? C.sky : C.wood, a: -1.57, sp: 1, v: 4 }); sfx(w.liq[Y * w.w + X] > 40 ? 'splash' : 'break_dirt', b.cx, b.cy); G.shake = Math.max(G.shake, 4); } }
    this.chain(b); BH.touch(b, b, b.d.dmg);
  },
  /* ტანი თავს მიჰყვება; ონლაინში ყოველი მანქანა თვითონ ითვლის */
  chain(b) {
    let px = b.cx - Math.cos(Math.atan2(b.vy, b.vx)) * 10, py = b.cy - Math.sin(Math.atan2(b.vy, b.vx)) * 10; b.seg.forEach((s, i) => { const gap = i < 13 ? 25 : 19, a = Math.atan2(py - s.y, px - s.x), d = dist(s.x, s.y, px, py); s.x = px - Math.cos(a) * Math.min(gap, d); s.y = py - Math.sin(a) * Math.min(gap, d); s.a = a; px = s.x; py = s.y; const m = b.parts[i]; BH.at(m, s.x, s.y); if (i % 2 === 0 || i === 5) BH.touch(b, m, 24); }); G.light.add(b.seg[5].x, b.seg[5].y, .8, .6, .2);
  },
  draw(b, R, q) { for (let i = b.seg.length - 1; i >= 0; i--) { const s = b.seg[i], fl = b.parts[i].flash > 3 || b.flash > 5 && b.dying ? .6 : 0, f = Math.cos(s.a) < 0 ? -1 : 1; if (!R.sees(s.x - 40, s.y - 40, 80, 80)) continue; q.e = fx4(i === 5 ? .7 : .06, 0, fl); const S = i === 20 ? SPR.vesh_t : i === 5 ? SPR.vesh_f : SPR.vesh_b[i < 9 ? i & 1 : i < 13 ? 2 : i < 17 ? 3 : 4]; q.rot(S, s.x, s.y, s.a, i === 20 ? 40 : S.w / 2, S.h / 2, 1, f); if (i === 5) { q.c = 0x60ffffff; q.e = ADD; q.rot(SPR.glow, s.x, s.y, 0, undefined, undefined, 1.1, 1.1); q.c = WHITE; } } const a = Math.atan2(b.vy, b.vx), f = Math.cos(a) < 0 ? -1 : 1; q.e = fx4(.1, 0, b.flash > 3 ? .6 : 0); q.rot(SPR.vesh_h[b.open ? 1 : 0], b.cx, b.cy, a, 24, 30, 1, f); },
};
