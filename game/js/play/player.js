'use strict';
/* მოთამაშე: მოძრაობა, ხელსაწყოები, იარაღი, სიცოცხლე */
const GRAV = .32, ST0 = () => ({ speed: 0, def: 0, melee: 0, ranged: 0, magic: 0, dmg: 0, crit: 0, jump: 0, djump: 0, nofall: 0, fly: 0, regen: 0, mp: 0, mregen: 0, mine: 0, luck: 0, breath: 0, glow: 0, magnet: 0, fireproof: 0, hp: 0, kb: 0, ammo: 0, cheap: 0, night: 0, ores: 0, swim: 0 });
const DIFF = { easy: { n: 'Gentle', dmg: .65, hp: .8, d: 'Enemies are weak and you lose nothing when you die' }, normal: { n: 'Normal', dmg: 1, hp: 1, d: 'You drop some of your tetri when you die' }, hard: { n: 'Heroic', dmg: 1.45, hp: 1.35, d: 'Enemies are strong and you drop all your tetri' } };
class Player {
  constructor(o = {}) {
    Object.assign(this, { x: 0, y: 0, w: 12, h: 28, vx: 0, vy: 0, dir: 1, step: 1, slide: 1, hp: 100, maxhp: 100, mpv: 40, maxmp: 40, hpUp: 0, mpUp: 0, coins: 0, sel: 0, inv: new Inv(), eq: { head: null, body: null, legs: null, shield: null, hook: null, acc: [null, null, null, null] }, buffs: [], look: { skin: 0, hair: 0, style: 0, top: 0 }, st: ST0(), breath: 600, useT: 0, inv0: 0, regenT: 0, air: 0, jumpT: 0, coyote: 0, buf: 0, flyT: 0, anim: 0, pain: 0, spawn: null, name: 'Maker' }, o);
  }
  get cx() { return this.x + this.w / 2; } get cy() { return this.y + this.h / 2; } get tx() { return Math.floor(this.cx / 16); } get ty() { return Math.floor((this.y + this.h - 2) / 16); }
  get item() { return this.inv.s[this.sel]; } get slots() { return G.w.meta.wings[1] ? 4 : 3; }

  /* ---- მახასიათებლები ---- */
  calc() {
    const s = ST0(), add = (o, k = 1) => { for (const q in o) if (q in s) s[q] += o[q] * k; }, e = this.eq, W = G.w.meta.wings; let sets = {};
    for (const k of ['head', 'body', 'legs']) if (e[k]) { const it = ITEMS[e[k].k]; s.def += it.def + (e[k].lv || 0); add(it.st); sets[it.set] = (sets[it.set] || 0) + 1; } this.set = null; for (const k in sets) if (sets[k] === 3) { add(SETS[k].st); this.set = k; }
    e.acc.forEach((a, i) => { if (a && i < this.slots) add(ITEMS[a.k].st); }); if (e.shield) s.def += ITEMS[e.shield.k].def + (e.shield.lv || 0); for (const b of this.buffs) add(b.st);
    if (W[0]) s.mine += .25; if (W[2]) { s.breath += 2; s.swim = 1; } if (W[3]) { s.mp += 40; s.mregen += .3; } if (W[4]) { s.jump += .14; s.nofall = 1; } if (W[5]) s.fireres = 1; if (W[6]) { s.dmg += .1; s.regen += 1; }
    this.st = s; const mh = 100 + this.hpUp * 20 + s.hp, mm = 40 + this.mpUp * 20 + s.mp; this.maxhp = mh; this.maxmp = mm; this.hp = Math.min(this.hp, mh); this.mpv = Math.min(this.mpv, mm); this.breathMax = 600 * (1 + s.breath); UI.dirty = true;
    const key = ['head', 'body', 'legs'].map(k => e[k] ? ITEMS[e[k].k].set : '').join() + JSON.stringify(this.look); if (key !== this.lookKey) { this.lookKey = key; this.redraw(); }
  }
  redraw() { if (!G.R || !SPR.hero) return; const e = this.eq, s = heroSpec(this.look, { head: e.head && ITEMS[e.head.k].set, body: e.body && ITEMS[e.body.k].set, legs: e.legs && ITEMS[e.legs.k].set }); SPR.hero.forEach((r, i) => G.R.patch(r, humanFrame(s, i))); G.R.patch(SPR.hero_arm, humanArm(s)); this.spec = s; UI.face = null; }
  heal(n, quiet) { const a = Math.min(this.maxhp - this.hp, n); if (a <= 0) return; this.hp += a; if (!quiet && n >= 2) FX.text(this.cx, this.y - 6, '+' + Math.round(a), '#8af08a'); }
  mana(n) { this.mpv = Math.min(this.maxmp, this.mpv + n); FX.text(this.cx, this.y - 14, '+' + n, '#8ac8ff'); }
  buff(k, t, st) { const it = ITEMS[k]; this.buffs = this.buffs.filter(b => b.k !== k && !(it.kind === 'food' && ITEMS[b.k].kind === 'food')); if (this.buffs.length > 9) this.buffs.shift(); this.buffs.push({ k, t: t * 60, max: t * 60, st }); this.calc(); }

  /* ---- ზიანი ---- */
  hurt(d, sx, o = {}) {
    if (this.dead || (this.inv0 > 0 && !o.force) || G.won === 1) return 0; const D = DIFF[G.w.meta.diff] || DIFF.normal, B = G.boss; let v = d * D.dmg * (B && B.d.pow && o.by === B.d.n ? B.d.pow : 1);
    if (this.block > 0 && this.eq.shield && !o.force && sx !== undefined && Math.sign(sx - this.cx) === this.dir) {
      const it = ITEMS[this.eq.shield.k]; if (this.block <= 11) { sfx('parry', this.x, this.y); FX.burst(this.cx + this.dir * 9, this.cy, 14, { c: [C.gold[3], WHITE], e: GLOW, v: 3.4, g: 0, a: this.dir > 0 ? 0 : Math.PI, sp: 1 }); FX.ring(this.cx + this.dir * 8, this.cy, 20, colf(1, .85, .4, 1), 12); FX.text(this.cx, this.y - 10, 'Parry!', '#ffd45c'); this.inv0 = 24; G.slow = 5; if (o.src && o.src.stun !== undefined && !o.src.boss) { o.src.stun = 80; o.src.vx = this.dir * 4; o.src.vy = -2; } G.stat.parry = (G.stat.parry || 0) + 1; Quest.on('parry'); return 0; }
      v *= 1 - it.block; sfx('shield', this.x, this.y); FX.burst(this.cx + this.dir * 8, this.cy, 6, { c: C.iron, v: 2 });
    }
    v = Math.max(1, Math.round(v * rand(.92, 1.08) - this.st.def * .5)); this.hp -= v; this.inv0 = o.inv ?? 42; this.regenT = 0; this.pain = 12; FX.text(this.cx, this.y - 6, v, '#ff6a5a', v > 40); sfx('hurt', this.x, this.y); FX.burst(this.cx, this.cy, 8, { c: C.red, v: 2.4 }); G.shake = Math.max(G.shake, Math.min(9, 2 + v * .1));
    if (sx !== undefined && !o.nokb && !this.st.nokb) { const k = (1 - clamp(this.st.kb, 0, .8)) * (this.block > 0 ? .4 : 1); this.vx = Math.sign(this.cx - sx || 1) * 3.6 * k; this.vy = Math.min(this.vy, -2.6 * k); } if (this.hook) this.hook = null; UI.dirty = true; if (this.hp <= 0) this.die(o.by); return v;
  }
  die(by) {
    this.hp = 0; this.dead = 300; this.deadBy = by; this.vx = this.vy = 0; sfx('die'); G.shake = 12; FX.burst(this.cx, this.cy, 34, { c: [C.red[2], C.red[3], C.white[3]], v: 4, life: 50, col: 1 }); const f = { easy: 0, normal: .3, hard: 1 }[G.w.meta.diff] ?? .3, n = Math.floor(this.coins * f); if (n) { this.coins -= n; Drops.add(this.cx, this.cy, 'coin', n, { vy: -3 }); } G.stat.deaths = (G.stat.deaths || 0) + 1; this.buffs = []; this.hook = null; UI.close(); UI.death(by, n);
  }
  home() { const s = this.spawn; if (s && G.w.def(s[0], s[1]).bed) return [s[0] + .5, s[1]]; const m = G.w.meta; return [m.spawnX + 3, m.py - 1]; }
  goto(tx, ty) { this.x = tx * 16 + 8 - this.w / 2; this.y = (ty + 1) * 16 - this.h; this.vx = this.vy = 0; this.fallY = this.y; this.hook = null; this.flyT = 0; }
  revive() { const [x, y] = this.home(); this.dead = 0; this.calc(); this.hp = Math.max(50, Math.round(this.maxhp * .6)); this.mpv = this.maxmp; this.breath = this.breathMax; this.inv0 = 150; this.goto(x, y); G.snap = 1; UI.death(null); FX.burst(this.cx, this.cy, 24, { c: C.gold, e: GLOW, v: 2.4, g: -.03 }); sfx('tele'); }

  /* ---- ერთი ნაბიჯი ---- */
  tick(I) {
    const w = G.w, s = this.st; if (this.dead) { if (--this.dead <= 0) this.revive(); return; } if (this.inv0 > 0) this.inv0--; if (this.useT > 0) this.useT--; if (this.pain > 0) this.pain--; if (this.potT > 0) this.potT--;
    for (let i = this.buffs.length - 1; i >= 0; i--) if (--this.buffs[i].t <= 0) { this.buffs.splice(i, 1); this.calc(); }
    const wet = Phys.wet(w, this), mx = clamp(I.x, -1, 1), swim = wet > .45, sticky = TILES[w.at(this.tx, Math.floor(this.cy / 16))].sticky; if (wet > .3 && !this.wasWet) { sfx('splash', this.x, this.y); FX.burst(this.cx, this.y + 14, 14, { c: this.lava ? C.fire : C.sky, a: -1.57, sp: .8, v: 3 }); } this.wasWet = wet > .3;
    if (this.lava && !s.fireproof) { this.burn = Math.max(this.burn || 0, s.fireres ? 60 : 150); this.hurt(s.fireres ? 26 : 52, undefined, { by: 'Lava', nokb: 1 }); } if (this.burn > 0) { this.burn--; if (wet > .3 && !this.lava || s.fireproof) this.burn = 0; if (this.burn % 30 === 1) { this.hp -= 4; this.regenT = 0; FX.text(this.cx, this.y, 4, '#ff9a4a'); if (this.hp <= 0) return this.die('Fire'); } if (G.tick % 3 === 0) FX.add({ x: this.cx + rand(-5, 5), y: this.y + rand(this.h), vy: -.8, c: pick(C.fire), e: GLOW, z: 2, life: 18 }); }
    if (this.poison > 0) { this.poison--; if (this.poison % 40 === 1) { this.hp -= 3; this.regenT = 0; FX.text(this.cx, this.y, 3, '#a0e058'); if (this.hp <= 0) return this.die('Venom'); } }
    /* სუნთქვა */
    const head = Math.floor((this.y + 5) / 16), hi = head * w.w + this.tx; if (w.liq[hi] > 200 || (w.liq[hi] > 90 && wet > .95)) { if (!(w.flag[hi] & 1)) { this.breath--; if (G.tick % 26 === 0) FX.add({ x: this.cx + this.dir * 4, y: this.y + 5, vy: -.7, s: 'bubble', g: -.01, life: 50, vx: rand(-.2, .2) }); if (this.breath < 0 && this.breath % 30 === 0) { this.hp -= 6; this.regenT = 0; FX.text(this.cx, this.y, 6, '#6fb4ff'); sfx('hurt'); if (this.hp <= 0) return this.die('Water'); } } } else this.breath = Math.min(this.breathMax || 600, Math.max(0, this.breath) + 6);

    /* შინაგანი დრო: აღდგენა */
    this.regenT++; const warm = G.tick % 20 === 0 ? (this.warm = this.near(8, d => d.warm) ? 1 : 0) : this.warm; let rg = clamp((this.regenT - 180) / 900, 0, 1) * 1.6 + (this.regenT > 60 ? .25 : 0) + s.regen * .55 + (warm ? .8 : 0) + (G.aura ? 1 : 0); if (Math.abs(this.vx) < .1 && this.ground) rg *= 1.3; this.hpf = (this.hpf || 0) + rg / 60; if (this.hpf >= 1) { this.hpf--; if (this.hp < this.maxhp) this.hp++; }
    this.manaT = (this.manaT || 0) + 1; this.mpf = (this.mpf || 0) + (this.manaT > 50 ? .075 + this.maxmp * .0009 : .016) * (1 + s.mregen * 1.4); if (this.mpf >= 1) { this.mpf--; if (this.mpv < this.maxmp) this.mpv++; }

    /* ფარი */
    if (I.shield && this.eq.shield && this.useT < 4) this.block = (this.block || 0) + 1; else this.block = 0; const slow = this.block ? .35 : 1;
    /* კავი */
    if (I.hookP) this.throwHook(I); if (this.hook) this.hookTick(I);

    /* კიბე და თოკი */
    const cy = Math.floor((this.y + this.h * .6) / 16), onC = CLIMB[w.at(this.tx, cy)] || CLIMB[w.at(this.tx, Math.floor((this.y + this.h - 1) / 16))]; if (onC && !this.climb && !this.hook && ((I.y < -.4 && this.vy > -3.4) || (I.y > .4 && !this.ground))) { this.climb = 1; this.jumpT = 0; } if (this.climb && (!onC || this.hook)) this.climb = 0; if (!this.climb && I.y > .4 && this.ground && w.at(this.tx, Math.floor((this.y + this.h + 2) / 16)) === T.ladder) { this.climb = 1; this.y += 3; }
    if (I.jumpP) this.buf = 8; else if (this.buf > 0) this.buf--;
    if (this.climb) {
      this.fallY = this.y; this.vx = approach(this.vx, mx * 1.1, .3); this.vy = I.y * 1.9; this.drop = I.y > .3; if (this.buf) { this.climb = 0; this.buf = 0; if (I.y <= .4) { this.vy = -4.2; this.jumpT = 5; } } if (I.y > .3 && this.ground && !CLIMB[w.at(this.tx, Math.floor((this.y + this.h + 2) / 16))]) this.climb = 0; Phys.move(w, this); if (Math.abs(I.y) > .2) this.anim += .16; this.flyT = s.fly; this.air2 = s.djump;
    } else if (!this.hook || !this.hook.on) {
      /* სირბილი */
      const ice = this.ground && TILES[w.at(this.tx, Math.floor((this.y + this.h + 2) / 16))].slip, top = 2.05 * (1 + s.speed) * slow * (swim && !s.swim ? .66 : 1) * (sticky ? .35 : 1), acc = (this.ground ? .17 : .14) * (ice ? .3 : 1); if (Math.abs(mx) > .15) { if (Math.abs(this.vx) <= top || Math.sign(this.vx) !== Math.sign(mx)) this.vx = approach(this.vx, mx * top, acc); else this.vx = approach(this.vx, mx * top, .05); if (!this.useT || !this.act?.aim) this.dir = mx > 0 ? 1 : -1; } else this.vx = approach(this.vx, 0, (this.ground ? .22 : .055) * (ice ? .09 : 1));
      /* ხტომა */
      if (this.ground) { this.coyote = 7; this.flyT = s.fly; this.air2 = s.djump; } else if (this.coyote > 0) this.coyote--;
      const jv = -4.85 * (1 + s.jump * .5); this.drop = I.y > .5 && (this.drop || this.plat || !this.ground); if (this.drop && this.ground && this.plat) { this.y += 1; this.ground = false; }
      if (this.buf && swim) { if (I.jump) { this.vy = Math.min(this.vy, -2.7); this.buf = 0; sfx('swim', this.x, this.y, .5); } } else if (this.buf && this.coyote > 0 && !(I.y > .5 && this.plat)) { this.vy = jv; this.jumpT = 9 + s.jump * 10; this.buf = this.coyote = 0; this.ground = false; sfx('jump', this.x, this.y); if (Math.abs(this.vx) > 1.5) FX.puff(this.cx, this.y + this.h, 2); } else if (this.buf && this.air2 > 0 && !this.ground) { this.air2--; this.vy = jv * .95; this.jumpT = 7 + s.jump * 8; this.buf = 0; this.fallY = this.y; sfx('jump2', this.x, this.y); FX.puff(this.cx, this.y + this.h, 7, 0xffffeedd); }
      if (this.jumpT > 0) { if (I.jump) { this.vy = Math.min(this.vy, jv); this.jumpT--; } else this.jumpT = 0; } if (this.hitU) this.jumpT = 0;
      /* ფრთები */
      this.flying = 0; if (s.fly && I.jump && !this.ground && this.jumpT <= 0 && this.vy > -3.6 && !swim) { if (this.flyT > 0) { this.flyT--; this.vy = approach(this.vy, -3.7, .52); this.flying = 1; if (G.tick % 14 === 0) sfx('flap', this.x, this.y, .5); } else if (this.vy > 1.3) { this.vy = 1.3; this.flying = 2; } this.fallY = this.y; }
      const g = swim ? .1 : GRAV; if (swim) { this.vy *= .93; if (I.jump) this.vy -= .2; this.fallY = this.y; } if (sticky) { this.vy = Math.min(this.vy, .8); this.fallY = this.y; } this.vy = Math.min(this.vy + g, swim ? 2.4 : 8.6);
      const wasG = this.ground; Phys.move(w, this); if (this.vy < 0 || this.fallY === undefined) this.fallY = Math.min(this.fallY ?? this.y, this.y); if (this.ground && !wasG) this.landed(); if (this.ground) this.fallY = this.y;
      if (this.ground && Math.abs(this.vx) > .3) { this.anim += Math.abs(this.vx) * .085; const f = Math.floor(this.anim * 1) % 4; if (f !== this.stepF && f % 2 === 0) { const d = TILES[w.at(this.tx, Math.floor((this.y + this.h + 2) / 16))]; sfx('step_' + (d.snd || 'dirt'), this.x, this.y, .35); if (Math.abs(this.vx) > 2.6) FX.puff(this.cx - this.dir * 4, this.y + this.h, 1); } this.stepF = f; }
      /* კარი თავისით იღება */
      if ((this.hitL || this.hitR) && Math.abs(mx) > .3) { const X = Math.floor((this.cx + Math.sign(mx) * 14) / 16); for (const Y of [this.ty, this.ty - 1]) if (w.def(X, Y).key === 'door') { this.toggleDoor(X, Y, 1); break; } }
    }
    if (this.x < 20) { this.x = 20; this.vx = 0; } if (this.x > w.w * 16 - 36) { this.x = w.w * 16 - 36; this.vx = 0; } if (this.y < 16) { this.y = 16; this.vy = Math.max(0, this.vy); } if (this.y > w.h * 16) this.die('The abyss');
    /* ეკალი */
    for (const [a, b] of [[this.tx, this.ty], [this.tx, this.ty - 1]]) { const d = w.def(a, b); if (d.hurt) this.hurt(d.hurt, a * 16 + 8, { by: 'Thorns' }); }
    this.doorTick(); if (this.act) this.actTick(I); if (I.use || I.useP) this.use(I); if (I.altP) this.interact(I); else if (I.alt) this.altHold(I); this.lamp(); if (I.healP) this.quick('hp'); if (I.manaP) this.quick('mp'); if (I.foodP) this.quick('food');
  }
  landed() { const d = Math.floor((this.y - (this.fallY ?? this.y)) / 16), t = TILES[G.w.at(this.tx, Math.floor((this.y + this.h + 2) / 16))]; sfx('land_' + (t.snd || 'dirt'), this.x, this.y, clamp(d / 12, .15, 1)); if (d > 3) FX.puff(this.cx, this.y + this.h, Math.min(7, d)); if (d > 22 && !this.st.nofall && !t.softfall && this.wet < .3) this.hurt((d - 21) * 5 + this.st.def * .5, undefined, { by: 'A long fall', force: 1 }); }
  near(r, f) { const w = G.w; for (let y = this.ty - r; y <= this.ty + 3; y++) for (let x = this.tx - r; x <= this.tx + r; x++) if (f(w.def(x, y), x, y)) return [x, y]; return null; }
  lamp() { const it = this.item && ITEMS[this.item.k]; let l = .36; if (this.st.glow) l = .85; if (this.st.night) l = Math.max(l, .5); const f = 1 + Math.sin(G.tick * .21) * .03; let c = [l, l * .95, l * .82]; if (it && it.place && TILES[T[it.place]]?.flame && this.wet < .5) { const q = TILES[T[it.place]].light; c = c.map((v, i) => Math.max(v, q[i] * f)); } if (it && it.kind === 'melee' && it.burn) c = [Math.max(c[0], .7), Math.max(c[1], .4), Math.max(c[2], .15)]; G.light.add(this.cx + this.dir * 4, this.y + 12, ...c); }

  /* ---- კავი ---- */
  throwHook(I) { if (this.hook) { if (this.hook.on) { this.vy = Math.min(this.vy, -3.4); this.fallY = this.y; } this.hook = null; return; } const h = this.eq.hook; if (!h) { UI.msg('Craft a hook and equip it first', 'dim'); return; } const it = ITEMS[h.k], a = Math.atan2(I.ay - this.cy, I.ax - this.cx); this.hook = { x: this.cx, y: this.cy, vx: Math.cos(a) * 13, vy: Math.sin(a) * 13, a, r: it.range * 16, fast: it.key === 'hook_sky' ? 9.4 : 7.2 }; this.dir = Math.cos(a) >= 0 ? 1 : -1; sfx('hook', this.x, this.y); }
  hookTick(I) {
    const h = this.hook, w = G.w; if (!h.on) { for (let k = 0; k < 3; k++) { h.x += h.vx / 3; h.y += h.vy / 3; const t = w.at(Math.floor(h.x / 16), Math.floor(h.y / 16)); if (SOLID[t] || PLAT[t]) { h.on = 1; h.x = Math.floor(h.x / 16) * 16 + 8; h.y = Math.floor(h.y / 16) * 16 + 8; h.tx = Math.floor(h.x / 16); h.ty = Math.floor(h.y / 16); sfx('hookhit', h.x, h.y); FX.burst(h.x, h.y, 5, { c: C.iron, v: 2 }); return; } } if (dist(this.cx, this.cy, h.x, h.y) > h.r) this.hook = null; return; }
    if (!w.solid(h.tx, h.ty) && !PLAT[w.at(h.tx, h.ty)]) { this.hook = null; return; } if (I.jumpP) { this.hook = null; this.vy = -4.6; this.jumpT = 6; this.buf = 0; this.fallY = this.y; return; }
    const dx = h.x - this.cx, dy = h.y - this.cy, d = Math.hypot(dx, dy); this.climb = 0; if (d > 15) { const v = Math.min(h.fast, d * .3); this.vx = lerp(this.vx, dx / d * v, .3); this.vy = lerp(this.vy, dy / d * v, .3); } else { this.vx *= .4; this.vy *= .4; if (Math.abs(this.vy) < .1) this.vy = 0; } this.drop = true; Phys.move(w, this); this.drop = false; if (this.hitU || this.hitL || this.hitR) { h.stuck = (h.stuck || 0) + 1; } this.fallY = this.y; this.flyT = this.st.fly; this.air2 = this.st.djump;
  }

  /* ---- კარი ---- */
  toggleDoor(x, y, auto) { const w = G.w, [ox, oy] = w.origin(x, y), d = w.def(ox, oy); if (d.open) { w.put(ox, oy, T[d.open], 0, this.cx > ox * 16 + 8 ? 1 : 0); sfx('door', x * 16, y * 16); if (auto) (this.doors ??= []).push([ox, oy, 40]); } else if (d.close) { const B = { x: ox * 16, y: oy * 16, w: 16, h: 32 }; if ([this, ...G.npcs, ...G.mobs].some(b => Phys.overlap(b, B))) return; w.put(ox, oy, T[d.close]); sfx('door2', x * 16, y * 16); } }
  doorTick() { if (!this.doors) return; for (let i = this.doors.length - 1; i >= 0; i--) { const D = this.doors[i]; if (--D[2] > 0) continue; if (G.w.def(D[0], D[1]).key !== 'door_open') { this.doors.splice(i, 1); continue; } Player.prototype.toggleDoor.call(this, D[0], D[1]); if (G.w.def(D[0], D[1]).key === 'door') this.doors.splice(i, 1); else D[2] = 12; } }

  /* ---- ნივთის გამოყენება ---- */
  aimAng(I) { return Math.atan2(I.ay - (this.y + 11), I.ax - this.cx); }
  face(I) { this.dir = I.ax >= this.cx ? 1 : -1; }
  reach(it) { return 5.4 + (it.far || 0); }
  inReach(x, y, r) { return Math.abs(x + .5 - this.cx / 16) <= r && Math.abs(y + .5 - this.cy / 16) <= r - .2; }
  power(s) { return 1 + (s.lv || 0) * .06; }
  use(I) {
    const s = this.item; if (!s || this.useT > 0 || this.block) return; const it = ITEMS[s.k], U = 'use_' + it.kind; if (this[U]) this[U](s, it, I);
  }
  swing(s, it, I, o = {}) { this.face(I); this.act = { t: 0, n: it.ut, it, s, dir: this.dir, hit: new Set(), a: this.aimAng(I), aim: 1, ...o }; this.useT = it.ut; sfx(it.big ? 'swing_big' : it.ut < 14 ? 'swing_fast' : 'swing', this.x, this.y, .7); }
  use_tool(s, it, I) { const t = this.mineTarget(it, I); this.swing(s, it, I, { tool: 1, a: t ? Math.atan2(t[1] * 16 + 8 - this.y - 11, t[0] * 16 + 8 - this.cx) : this.aimAng(I) }); if (t) { this.act.dir = this.dir = t[0] * 16 + 8 >= this.cx ? 1 : -1; this.mine(t[0], t[1], it, s); } }
  use_melee(s, it, I) { this.swing(s, it, I, { spear: it.spear, whip: it.whip }); if (it.shot) Shots.player(it.shot, this.cx, this.y + 11, this.aimAng(I), it, s, { dmg: it.dmg * .5, vel: 7 }); }
  use_bow(s, it, I) {
    const am = ['arrow', 'bullet', 'pebble'].includes(it.ammo) ? this.inv.s.findIndex(q => q && ITEMS[q.k].kind === 'ammo' && ITEMS[q.k].am === it.ammo) : -1; if (am < 0) { this.useT = 20; if (I.useP) { sfx('empty', this.x, this.y); UI.msg({ arrow: 'You are out of arrows', bullet: 'You are out of lead balls', pebble: 'You are out of pebbles' }[it.ammo], 'bad'); } return; }
    const A = this.inv.s[am], a = ITEMS[A.k]; this.face(I); const an = this.aimAng(I); this.act = { t: 0, n: it.ut, it, s, dir: this.dir, a: an, aim: 1, bow: 1, hit: new Set() }; this.useT = it.ut; if (!chance(this.st.ammo)) this.inv.use(am);
    const m = it.multi || 1; for (let k = 0; k < m; k++) Shots.player(a.shot, this.cx + Math.cos(an) * 8, this.y + 11 + Math.sin(an) * 8, an + (k - (m - 1) / 2) * .07, it, s, { dmg: it.dmg + a.dmg, vel: it.vel, burn: Math.max(it.burn || 0, a.burn || 0), pierce: it.pierce, home: a.home, cls: 'ranged' }); sfx(it.ammo === 'bullet' ? 'gun' : it.ammo === 'pebble' ? 'sling' : 'bow', this.x, this.y); if (it.ammo === 'bullet') { G.shake = 5; FX.puff(this.cx + Math.cos(an) * 26, this.y + 11 + Math.sin(an) * 26, 6); this.vx -= Math.cos(an) * 1.6; }
  }
  use_magic(s, it, I) {
    const cost = Math.ceil(it.mp * (1 - Math.min(.6, this.st.cheap))); if (this.mpv < cost) { this.useT = 14; if (I.useP) { sfx('empty', this.x, this.y); UI.msg('Not enough mana', 'mana'); } return; } this.mpv -= cost; this.manaT = 0; this.face(I); const an = this.aimAng(I); this.act = { t: 0, n: it.ut, it, s, dir: this.dir, a: an, aim: 1, cast: 1, hit: new Set() }; this.useT = it.ut; this.combo = (this.combo || 0) + 1;
    const m = it.key === 'panduri' && this.combo % 3 === 0 ? 3 : it.multi || (it.shot === 'harp' || it.shot === 'sunnote' ? 3 : 1), pow = it.key === 'panduri' && m === 3 ? 1.35 : 1; if (it.shot === 'drum') Shots.drum(this, it, s); else for (let k = 0; k < m; k++) Shots.player(it.shot, this.cx + Math.cos(an) * 10, this.y + 11 + Math.sin(an) * 8, an + (k - (m - 1) / 2) * (it.shot === 'plume' ? .16 : .12), it, s, { dmg: it.dmg * pow, vel: it.vel, cls: 'magic' }); Snd.inst?.(it.inst, this.combo, m > 1);
  }
  use_throw(s, it, I) { this.face(I); const an = this.aimAng(I); this.act = { t: 0, n: it.ut, it, s, dir: this.dir, a: an, thr: 1, aim: 1, hit: new Set() }; this.useT = it.ut; Shots.player(it.shot, this.cx, this.y + 9, an, it, s, { dmg: it.dmg, vel: it.vel, cls: 'ranged' }); this.inv.use(this.sel); sfx('swing', this.x, this.y, .6); }
  use_tile(s, it, I) { const w = G.w, t = T[it.place], x = Math.floor(I.ax / 16), y = Math.floor(I.ay / 16); let P = this.placeTarget(t, x, y, I); if (!P) { if (I.useP && this.whyMsg) UI.msg(this.whyMsg, 'dim'); return; } this.build(P[0], P[1], t); this.inv.use(this.sel); this.useT = TILES[t].obj ? 16 : 6; this.act = { t: 0, n: 10, it, s, dir: this.dir, a: Math.atan2(P[1] * 16 + 8 - this.y - 11, P[0] * 16 + 8 - this.cx), put: 1, hit: new Set() }; void w; }
  build(x, y, t) {
    const w = G.w, d = TILES[t]; if (d.obj) { const st = w.objOk(x, y, d); w.put(x, y, t, d.on === 'any' ? st : 0, this.dir < 0 ? 1 : 0); if (d.chest) w.chests.get(y * w.w + x).fresh = 0; } else w.set(x, y, t, d.plant ? (d.crop || d.grow ? 0 : randInt(0, d.vars - 1)) : 0); if (d.falls) w.fallq.push(y * w.w + x); sfx('place_' + d.snd, x * 16, y * 16); Quest.on('place', d.key, 1); G.stat.built = (G.stat.built || 0) + 1; Houses.dirty = 60;
  }
  /* სად დაიდგმება: მითითებული უჯრა ან მისი მეზობელი */
  placeTarget(t, x, y, I) {
    const w = G.w, d = TILES[t], r = 5.6; this.whyMsg = ''; const ox = d.obj ? x - (this.dir < 0 && d.w > 1 ? d.w - 1 : 0) : x, oy = d.obj ? (d.on === 'ceil' ? y : d.on === 'wall' ? y - ((d.h - 1) >> 1) : y - d.h + 1) : y;
    const ok = (a, b) => { if (!this.inReach(x, y, r)) { this.whyMsg = 'Too far away'; return false; } const q = w.why(a, b, t); if (q) { this.whyMsg = { support: d.on === 'ceil' ? 'It has to hang from a ceiling' : d.on === 'wall' ? 'It needs a wall behind it' : 'It needs solid support', soil: d.key === 'wheat' || d.key === 'vine' ? 'Sow it on dirt or grass' : 'It won’t grow in this soil', wet: 'It can’t be placed in water' }[q] || ''; return false; } if (d.block || d.solid) for (const b2 of [this, ...G.npcs, ...G.mobs]) if (Phys.overlap(b2, { x: a * 16, y: b * 16, w: 16 * (d.w || 1), h: 16 * (d.h || 1) }, -1)) return false; return true; };
    if (ok(ox, oy)) return [ox, oy]; if (d.obj && d.w > 1) { for (let k = 0; k < d.w; k++) if (ok(x - k, oy)) return [x - k, oy]; } if (d.obj && d.on === 'floor') for (const k of [1, 2, 3, -1, -2]) if (ok(ox, oy + k)) return [ox, oy + k]; void I; return null;
  }
  use_wall(s, it, I) { const w = G.w, x = Math.floor(I.ax / 16), y = Math.floor(I.ay / 16); if (!this.inReach(x, y, 5.6) || x < 1 || y < 1 || x > w.w - 2 || y > w.h - 2) return; const cur = w.wallAt(x, y), v = WL[it.wall]; if (cur === v || (cur && !WALLS[cur].nat)) return; if (!cur && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => w.wallAt(x + a, y + b) || w.solid(x + a, y + b) || PLAT[w.at(x + a, y + b)])) return; w.setWall(x, y, v); this.inv.use(this.sel); this.useT = 5; sfx('place_' + (it.wall.includes('plank') || it.wall === 'w_log' ? 'wood' : 'stone'), x * 16, y * 16, .6); this.act = { t: 0, n: 9, it, s, dir: this.dir, a: Math.atan2(y * 16 + 8 - this.y - 11, x * 16 + 8 - this.cx), put: 1, hit: new Set() }; Houses.dirty = 60; }
  eat(s, it, i) {
    if (it.kind === 'potion' && (it.hp || 0) > 0) { if (this.potT > 0) { UI.msg(`Next draught in ${Math.ceil(this.potT / 60)} s`, 'dim'); return false; } if (this.hp >= this.maxhp) { UI.msg('Your health is full', 'dim'); return false; } this.potT = 60 * 40; }
    if (it.kind === 'food' && !it.st && it.hp && this.hp >= this.maxhp) { UI.msg('You are not hungry', 'dim'); return false; } if (it.kind === 'food' && it.hp > 20 && this.foodT > G.tick && this.hp < this.maxhp) { UI.msg('You can eat again in a moment', 'dim'); return false; }
    if (it.hp && it.kind) this.heal(it.hp); if (it.kind === 'food' && it.hp > 20) this.foodT = G.tick + 60 * 12; if (it.mp) this.mana(it.mp); if (it.st && it.t) this.buff(it.key, it.t, it.st); sfx(it.kind === 'food' ? 'eat' : 'drink', this.x, this.y); FX.burst(this.cx + this.dir * 5, this.y + 10, 6, { c: it.kind === 'food' ? C.wood : C.red, v: 1.4 }); this.inv.use(i); Quest.on('eat', it.key, 1); return true;
  }
  use_food(s, it, I) { if (!I.useP) return; this.useT = 24; if (this.eat(s, it, this.sel)) this.act = { t: 0, n: 20, it, s, dir: this.dir, eat: 1, hit: new Set() }; }
  use_potion(s, it, I) { this.use_food(s, it, I); }
  quick(k) { let best = -1, v = 0; this.inv.s.forEach((s, i) => { if (!s) return; const it = ITEMS[s.k]; if (k === 'food' ? it.kind === 'food' && it.t && !this.buffs.some(b => ITEMS[b.k].kind === 'food') && it.hp + it.t > v : it.kind === 'potion' && it[k] && it[k] > v) { v = k === 'food' ? it.hp + it.t : it[k]; best = i; } }); if (best < 0) { UI.msg(k === 'hp' ? 'You have no healing draughts' : k === 'mp' ? 'You have no mana drinks' : 'You don’t need food right now', 'dim'); return; } this.eat(this.inv.s[best], ITEMS[this.inv.s[best].k], best); }
  use_up(s, it, I) { if (!I.useP) return; const hp = s.k === 'pomegranate', f = hp ? 'hpUp' : 'mpUp', max = hp ? 15 : 8; if (this[f] >= max) { UI.msg('You have reached the maximum', 'dim'); return; } this[f]++; this.calc(); if (hp) this.heal(20); else this.mana(20); this.inv.use(this.sel); this.useT = 30; sfx('level'); FX.burst(this.cx, this.cy, 30, { c: hp ? C.red : C.sky, e: GLOW, v: 3, g: -.02, life: 46 }); FX.ring(this.cx, this.cy, 50, hp ? colf(1, .4, .4, 1) : colf(.4, .7, 1, 1), 24); Quest.on('up', s.k, 1); }
  use_use(s, it, I) { if (!I.useP) return; this.useT = 40; if (s.k === 'horn_home') { if (G.boss) { UI.msg('The horn doesn’t work during a boss fight', 'bad'); return; } this.act = { t: 0, n: 50, it, s, dir: this.dir, eat: 1, hit: new Set() }; sfx('horn'); Events.after(45, () => { if (this.dead) return; FX.burst(this.cx, this.cy, 30, { c: C.gold, e: GLOW, v: 3 }); const [x, y] = this.home(); this.goto(x, y); G.snap = 1; sfx('tele'); UI.flash('#fff2c4', .7); }); } else if (s.k === 'whistle') Pet.toggle(); }
  use_summon(s, it, I) { if (!I.useP) return; this.useT = 40; Bosses.call(it.boss, s); }
  use_wing(s, it, I) { if (!I.useP) return; this.useT = 30; UI.msg('Set the wing into the Mother Pillar: go to the pillar and press E', 'gold'); }
  use_armor(s, it, I) { if (I.useP) { this.equip(this.sel); this.useT = 15; } } use_acc(s, it, I) { this.use_armor(s, it, I); } use_shield(s, it, I) { this.use_armor(s, it, I); } use_hook(s, it, I) { this.use_armor(s, it, I); }
  equip(i) { const s = this.inv.s[i]; if (!s) return false; const it = ITEMS[s.k], e = this.eq; let old; if (it.kind === 'armor') { old = e[it.slot]; e[it.slot] = s; } else if (it.kind === 'shield' || it.kind === 'hook') { old = e[it.kind]; e[it.kind] = s; } else if (it.kind === 'acc') { if (e.acc.some((a, j) => a && a.k === s.k && j < this.slots)) { UI.msg('You are already wearing one like this', 'dim'); return false; } let j = e.acc.findIndex((a, q) => !a && q < this.slots); if (j < 0) j = 0; old = e.acc[j]; e.acc[j] = s; } else return false; this.inv.s[i] = old || null; this.inv.v++; sfx('equip'); this.calc(); Quest.on('equip', s.k, 1); return true; }

  /* ---- თხრა ---- */
  mineTarget(it, I) {
    const w = G.w, r = this.reach(it), can = (x, y) => { const d = w.def(x, y); if (!d.id || !this.inReach(x, y, r) || d.tier > 90) return false; if (d.tool === 'axe') return !!it.axe; if (d.tool === 'pick') return !!it.pick; return true; }, X = Math.floor(I.ax / 16), Y = Math.floor(I.ay / 16);
    if (can(X, Y)) return [X, Y]; if (I.exact && w.def(X, Y).id === 0 && this.inReach(X, Y, r)) { /* ცარიელ უჯრაზე: იქით მიმართული უახლოესი */ }
    const a = Math.atan2(I.ay - this.cy, I.ax - this.cx); for (const off of [0, .22, -.22]) for (let d = 6; d < r * 16 + 8; d += 5) { const x = Math.floor((this.cx + Math.cos(a + off) * d) / 16), y = Math.floor((this.cy + Math.sin(a + off) * d) / 16); if (off && Math.abs(Math.sin(a)) < .3 && I.touch !== 1) break; if (can(x, y) && (w.solid(x, y) || w.def(x, y).tree)) return [x, y]; }
    if (it.axe) { let best = null, bd = 1e9; for (let y = this.ty - 3; y <= this.ty; y++) for (let x = this.tx - 3; x <= this.tx + 3; x++) if (w.def(x, y).tree && can(x, y) && Math.sign(x - this.tx || this.dir) === this.dir) { const q = Math.abs(x - this.tx) + Math.abs(y - this.ty); if (q < bd) { bd = q; best = [x, y]; } } return best; } return null;
  }
  mine(x, y, it, s) {
    const w = G.w, d = w.def(x, y), i = y * w.w + x; if (!d.id) return; const say = m => { if (G.tick > (this.sayT || 0)) { UI.msg(m, 'dim'); this.sayT = G.tick + 90; } }; if (d.tier > 90) { say('Nothing can break this'); return; } if (w.guarded(x, y) && !d.tree) { say('First remove what stands on top of it'); return; } if (d.block && d.tier > (it.tier || 1)) { sfx('clink', x * 16, y * 16); FX.burst(x * 16 + 8, y * 16 + 8, 4, { c: C.gold, e: GLOW, v: 2.4, life: 12 }); say(`“${d.n}”: You need a stronger pickaxe`); return; }
    if (d.chest) { const [ox, oy] = w.origin(x, y), c = w.chests.get(oy * w.w + ox); if (c && c.items.some(Boolean)) { say('Empty the chest first'); return; } }
    const isP = d.tool !== 'axe', pow = (isP ? it.pick || it.axe * .6 || 0 : it.axe || 0) * this.power(s) * (1 + this.st.mine), k = d.obj ? (([a, b]) => b * w.w + a)(w.origin(x, y)) : d.tree ? this.treeBase(x, y) : i, h = (w.hurt.get(k)?.v || 0) + pow; FX.dust(x, y, d, 3);
    if (h >= d.hp) { w.hurt.delete(k); this.smash(x, y); } else { w.hurt.set(k, { v: h, t: G.tick }); sfx('dig_' + d.snd, x * 16, y * 16, .8); }
  }
  treeBase(x, y) { const w = G.w, t = w.at(x, y); while (w.at(x, y + 1) === t) y++; return y * w.w + x; }
  smash(x, y) {
    const w = G.w, d = w.def(x, y); if (d.tree) Events.fv = w.data[this.treeBase(x, y)] >> 6; const out = w.kill(x, y); if (d.key === 'tallgrass' && chance(.06)) out.push(['wheatseed', 1, x, y]); sfx('break_' + d.snd, x * 16, y * 16); if (!d.tree) FX.dust(x, y, d, 9); if (out.fell) Events.fell(out.fell);
    if (d.ore && this.st.luck && chance(this.st.luck) && out.length) out.push([out[0][0], 1, x, y]); for (const f of out.fxs || []) if (f[2] !== d) FX.dust(f[0], f[1], f[2], 5); const jugs = out.filter(o => o[0] === '*jug'); for (const j of jugs) this.jug(j); Drops.list(out.filter(o => o[0] !== '*jug')); G.stat.dug = (G.stat.dug || 0) + 1; Quest.on('dig', d.key, 1); Houses.dirty = 60;
  }
  jug([, v, x, y]) { const X = x * 16 + 8, Y = y * 16 + 8, deep = y > G.w.meta.deep ? 2 : y > G.w.surf[x] + 45 ? 1 : 0; sfx('jug', X, Y); FX.burst(X, Y, 12, { c: C.clay, v: 2.6, col: 1, g: .2 }); const r = rand(); if (r < .5) Drops.add(X, Y, 'coin', randInt(3, 9) * (1 + deep) * (v > 1 ? 2 : 1)); else if (r < .62) Drops.add(X, Y, 'torch', randInt(2, 5)); else if (r < .7) Drops.add(X, Y, 'rope', randInt(4, 10)); else if (r < .78) Drops.add(X, Y, deep > 1 ? 'arrow_fire' : 'arrow', randInt(5, 14)); else if (r < .86) Drops.add(X, Y, pick(['heal_s', 'mana_s', 'mushroom', 'apple'])); else if (r < .93 && this.hp < this.maxhp) Drops.add(X, Y, 'seed'); else Drops.add(X, Y, 'dewdrop'); if (deep && chance(.012)) Drops.add(X, Y, pick(['ruby', 'emerald', 'amber'])); }

  /* ---- მოქმედების მიმდინარეობა: დარტყმის არეალი ---- */
  actTick() {
    const A = this.act; A.t++; if (A.t > A.n) { this.act = null; return; } if (A.bow || A.cast || A.put || A.eat || A.thr) return; const it = A.it, k = A.t / A.n, up = this.power(A.s), sx = this.cx, sy = this.y + 11; let hit = [];
    if (A.spear || A.whip) { const L = (it.reach + 12) * (A.whip ? Math.sin(Math.min(1, k * 1.15) * Math.PI) : Math.sin(k * Math.PI)); A.len = L; for (let q = 12; q <= L; q += 9) hit.push([sx + Math.cos(A.a) * q, sy + Math.sin(A.a) * q, 9]); }
    else { const f = smooth(k * 1.15), an = lerp(-2.2, 1.05, f); A.sw = an; if (k > .82) return; const L = (it.reach || 26) + 6, aa = A.dir > 0 ? an : Math.PI - an; for (let q = 8; q <= L; q += 9) hit.push([sx + Math.cos(aa) * q, sy + Math.sin(aa) * q, it.big ? 13 : 10]); if (it.burn && G.tick & 1) { const h = hit[hit.length - 1]; FX.add({ x: h[0], y: h[1], c: pick(C.fire), e: GLOW, z: 3, life: 16, vy: -.4 }); } if (it.quake && !A.q && k > .55) { A.q = 1; if (this.ground) Shots.quake(this, it, A.s, up); } }
    const D = it.dmg * up * (1 + this.st.dmg + this.st.melee); for (const m of G.mobs) { if (A.hit.has(m.main || m) || m.dead || m.friend || m.hidden || m.pass) continue; if (hit.some(h => h[0] > m.x - h[2] && h[0] < m.x + m.w + h[2] && h[1] > m.y - h[2] && h[1] < m.y + m.h + h[2]) && (m.boss || m.main || m.d.ghost || Phys.sees(G.w, sx, sy, clamp(sx, m.x + 2, m.x + m.w - 2), clamp(sy, m.y + 2, m.y + m.h - 2)))) { A.hit.add(m.main || m); Combat.strike(m, D, { kx: (A.dir || 1) * (it.kb ?? 2), crit: (it.crit ?? 4) + this.st.crit, burn: it.burn, cls: 'melee', by: this }); if (A.tool) return; } }
    if (!A.tool) for (const s of G.shots) if (s.foe && s.brk && !A.hit.has(s) && hit.some(h => dist(h[0], h[1], s.x, s.y) < h[2] + 6)) { A.hit.add(s); s.life = 0; FX.burst(s.x, s.y, 8, { c: C.stone, v: 2 }); }
    if (!A.cut) { const h = hit[hit.length - 1]; if (h) { const x = Math.floor(h[0] / 16), y = Math.floor(h[1] / 16), d = G.w.def(x, y); if (d.plant && d.hp < 25 && !d.crop && !d.grow && this.inReach(x, y, 5)) { if (d.loot || d.hp < 9) { this.smash(x, y); } } } }
  }

  /* ---- ურთიერთობა სამყაროსთან (E ან მარჯვენა ღილაკი) ---- */
  altHold(I) { const s = this.item, it = s && ITEMS[s.k]; if (!it || !it.pick || this.useT) return; const w = G.w, x = Math.floor(I.ax / 16), y = Math.floor(I.ay / 16), v = w.wallAt(x, y); if (!v || !this.inReach(x, y, this.reach(it)) || SOLID[w.at(x, y)]) return; const d = WALLS[v]; if (d.hp > 300) return; this.swing(s, it, I, { tool: 1 }); const k = -(y * w.w + x) - 1, h = (w.hurt.get(k)?.v || 0) + it.pick * 1.4 * (1 + this.st.mine); FX.dust(x, y, { mat: d.mat }, 3); if (h >= d.hp) { w.hurt.delete(k); w.setWall(x, y, 0); if (d.drop) Drops.add(x * 16 + 8, y * 16 + 8, d.drop); sfx('break_stone', x * 16, y * 16, .7); Houses.dirty = 60; } else { w.hurt.set(k, { v: h, t: G.tick }); sfx('dig_stone', x * 16, y * 16, .6); } }
  /* უახლოესი საგანი ან ადამიანი, რომელთანაც რაღაცის გაკეთება შეიძლება */
  findUse(I) {
    const w = G.w, L = [], ask = Quest.cur()?.ev; for (const n of G.npcs) if (dist(n.x + 6, n.y + 14, this.cx, this.cy) < 52) L.push({ npc: n, d: dist(n.x + 6, n.y + 14, this.cx, this.cy) - (ask === 'talk:' + n.k ? 40 : 6), x: n.x + 6, y: n.y - 4, n: n.d.n }); for (const m of G.mobs) if (m.d.use && dist(m.x + m.w / 2, m.y + m.h / 2, this.cx, this.cy) < 44) L.push({ mob: m, d: dist(m.x, m.y, this.cx, this.cy), x: m.x + m.w / 2, y: m.y - 4, n: m.d.use });
    for (let y = this.ty - 4; y <= this.ty + 2; y++) for (let x = this.tx - 4; x <= this.tx + 4; x++) { const d = w.def(x, y); if (!d.obj || !(d.chest || d.st || d.open || d.close || d.bed || USES[d.key])) continue; const [ox, oy] = w.origin(x, y); const q = dist(x * 16 + 8, y * 16 + 8, this.cx, this.cy); if (q < 66 && !L.some(l => l.ox === ox && l.oy === oy && l.d <= q)) L.push({ ox, oy, def: d, d: q + (d.open || d.close ? 14 : 0), x: ox * 16 + d.w * 8, y: oy * 16 - 4, n: USES[d.key]?.n || (d.chest ? d.n : d.st ? d.n : d.bed ? 'Sleep' : d.n) }); }
    if (I && I.aim) { const X = I.ax, Y = I.ay; for (const l of L) if (l.npc ? Phys.overlap(l.npc, { x: X - 4, y: Y - 4, w: 8, h: 8 }) : l.mob ? Phys.overlap(l.mob, { x: X - 4, y: Y - 4, w: 8, h: 8 }) : X >= l.ox * 16 && X < (l.ox + l.def.w) * 16 && Y >= l.oy * 16 && Y < (l.oy + l.def.h) * 16) l.d -= 1000; } L.sort((a, b) => a.d - b.d); return L[0] && (!I || !I.strict || L[0].d < -500) ? L[0] : null;
  }
  interact(I) { const u = this.findUse(I); if (!u) return false; if (u.npc) { UI.talk(u.npc); return true; } if (u.mob) { Mobs.useMob(u.mob); return true; } const d = u.def, w = G.w; if (USES[d.key]) USES[d.key].f(u.ox, u.oy, d); else if (d.chest) { const c = w.chests.get(u.oy * w.w + u.ox); if (c) { if (c.fresh) { c.fresh = 0; if (c.coins) { Drops.add(u.ox * 16 + 16, u.oy * 16, 'coin', c.coins, { vy: -3.4 }); c.coins = 0; } G.stat.chests = (G.stat.chests || 0) + 1; Quest.on('chest', d.key, 1); FX.burst(u.ox * 16 + 16, u.oy * 16 + 4, 16, { c: C.gold, e: GLOW, a: -1.57, sp: .9, v: 3 }); } sfx('chest', u.x, u.y); UI.chest(c, d, u.ox, u.oy); } } else if (d.open || d.close) this.toggleDoor(u.ox, u.oy); else if (d.bed) Events.sleep(u.ox, u.oy); else if (d.st) { UI.open('inv'); sfx('ui_open'); } return true; }

  /* ---- ხატვა ---- */
  frame() { if (this.climb) return Math.floor(this.anim) & 1 ? HF.climb : HF.climb2; if (!this.ground && !(this.hook && this.hook.on && this.ground)) return this.vy < 0 ? HF.jump : HF.fall; if (Math.abs(this.vx) > .35) return HF.run + Math.floor(this.anim * 2.6) % 8; return G.tick % 90 < 45 ? HF.idle : HF.idle2; }
  draw(R) {
    if (this.dead) return; const q = R.q, blink = this.inv0 > 0 && this.pain <= 0 && (this.inv0 >> 2) & 1; if (blink) q.c = colf(1, 1, 1, .45); const fl = this.pain > 7 ? .55 : 0; q.e = fx4(this.st.glow ? .22 : .05, 0, fl);
    if (this.hook) { const h = this.hook, d = dist(this.cx, this.cy, h.x, h.y), n = Math.max(1, Math.floor(d / 6)), an = Math.atan2(h.y - this.cy, h.x - this.cx); for (let i = 1; i < n; i++) q.rot(SPR.ropeseg, lerp(this.cx, h.x, i / n), lerp(this.y + 12, h.y, i / n), an); q.rot(SPR.hookhead, h.x, h.y, an, 9, 6); }
    drawHumanoid(q, 'hero', this.x + this.w / 2, this.y + this.h + (this.lift || 0), this.dir, this.frame(), this.armPose(), this);
    q.reset();
  }
  /* წინა ხელის კუთხე (სარკისებურ სივრცეში: 0 — წინ, + ქვემოთ) და რა უჭირავს */
  armPose() {
    const A = this.act, s = this.item, it = s && ITEMS[s.k], mir = a => this.dir > 0 ? a : Math.PI - a; if (this.block) return { a: .15, shield: 1 };
    if (A) { const th = A.a !== undefined ? mir(A.a) : 0, i = A.it; if (A.spear) return { a: th, it: i, rot: th, off: A.len - (i.reach + 12) * .45, spear: 1 }; if (A.whip) return { a: th, whip: A.len, it: i }; if (A.bow) return { a: th, it: i, rot: th, bow: 1 }; if (A.cast) return { a: th * .5 - .2, it: i, inst: 1 }; if (A.eat) return { a: -.9, it: i, mouth: 1 }; if (A.put || A.thr) return { a: A.thr ? lerp(-2.4, .8, A.t / A.n) : th, it: A.thr && A.t > 4 ? null : i, small: 1 }; const an = A.sw ?? -2.2; return { a: an, it: i, rot: an, swing: A.t / A.n, trail: !A.tool }; }
    const run = Math.abs(this.vx) > .35 && this.ground, base = Math.PI / 2 + (run ? Math.sin(Math.floor(this.anim * 2.6) % 8 / 8 * TAU) * .85 : 0); if (this.climb) return { a: -1.2 + (Math.floor(this.anim) & 1 ? .5 : 0) }; if (this.hook && this.hook.on) return { a: mir(Math.atan2(this.hook.y - this.cy, this.hook.x - this.cx)) }; if (it && it.place && TILES[T[it.place]].flame) return { a: .35, it, torch: 1 }; if (!this.ground) return { a: this.vy < 0 ? 2.1 : -.5 }; return { a: base };
  }
}
/* ადამიანის ტიპის პერსონაჟი: სხეული + წინა ხელი + ნივთი. (x, y) ფეხების შუა წერტილი */
function drawHumanoid(q, name, x, y, dir, f, P = {}, who) {
  const H = HUMAN[name], s = SPR[name][f], ang = P.a ?? Math.PI / 2, shY = y - H.leg - H.torso + 3 + (f >= 2 && f < 10 ? 0 : f === 1 ? .6 : 0), shX = x + dir * (f >= 2 && f < 10 ? 1.6 : .8), x0 = Math.round(x - H.w / 2), y0 = Math.round(y - H.h + 2), L = H.torso + 1.2;
  const hx = shX + dir * Math.cos(ang) * L, hy = shY + Math.sin(ang) * L, it = P.it, e = q.e, held = () => { if (!it) return; const S = SPR['h_' + it.key] || SPR['i_' + it.key]; if (!S) return; const glow = it.rar > 1 ? .35 : it.burn ? .5 : .06; q.e = fx4(glow);
    if (P.spear) { const a = P.rot, X = shX + dir * Math.cos(P.rot) * (P.off || 0), Y = shY + Math.sin(P.rot) * (P.off || 0); q.rot(S, X, Y, dir > 0 ? a : -a, S.w * .45, S.h / 2, dir, 1); } else if (P.bow) { const a = P.rot; q.rot(S, shX + dir * Math.cos(a) * 9, shY + Math.sin(a) * 9, dir > 0 ? a : -a, S.w / 2, S.h / 2, dir, 1); } else if (P.inst) q.rot(S, x + dir * 6, shY + 5, dir * -.25, S.w / 2, S.h / 2, dir, 1); else if (P.mouth) q.rot(S, x + dir * 7, shY - 2, 0, S.w / 2, S.h / 2, dir * .7, .7); else if (P.torch) q.rot(S, hx + dir * 1, hy - 5, 0, S.w / 2, S.h * .5, dir, 1); else if (P.small) q.rot(S, hx + dir * 2, hy, 0, S.w / 2, S.h / 2, dir * .7, .7); else { const a = (P.rot ?? ang) + Math.PI / 4; q.rot(S, hx, hy, dir > 0 ? a : -a, S.w * .16, S.h * .84, dir, 1); } q.e = e; };
  q.spr(s, x0, y0, dir < 0); if (!P.noarm) { if (it && !P.bow) held(); if (P.whip) { const n = Math.max(2, Math.floor(P.whip / 8)); for (let i = 1; i <= n; i++) { const t = i / n; q.rot(SPR.chainseg, shX + dir * Math.cos(ang) * P.whip * t, shY + Math.sin(ang) * P.whip * t + Math.sin(t * Math.PI) * 5, dir > 0 ? ang : Math.PI - ang); } } const a = ang - Math.PI / 2, S = SPR[name + '_arm']; q.rot(S, shX, shY, dir > 0 ? a : -a, S.w / 2, 2.4, dir, 1); if (it && P.bow) held(); }
  if (P.shield && who && who.eq.shield) { const S = SPR['i_' + who.eq.shield.k]; q.rot(S, x + dir * 9, shY + 6, 0, S.w / 2, S.h / 2, dir, 1); }
  if (P.trail && P.swing !== undefined && P.swing > .1 && P.swing < .85) { const S = SPR.slash[Math.min(2, Math.floor(P.swing * 3.4))], z = ((it.reach || 28) + 12) / 42, a = P.rot * .75 + .1; q.c = it.burn ? colf(1, .6, .2, .7) : it.rar > 2 ? colf(1, .9, .5, .75) : colf(.95, .97, 1, .5); q.e = fx4(.6, it.burn || it.rar > 2 ? 1 : .3); q.rot(S, shX, shY, dir > 0 ? a : -a, 4, 24, dir * z, z); q.c = WHITE; q.e = e; }
}
