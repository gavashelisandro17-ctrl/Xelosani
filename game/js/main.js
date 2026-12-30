'use strict';
/* მთავარი ციკლი: სამყაროში შესვლა, ნაბიჯი (60-ჯერ წამში), კამერა, კადრის აწყობა */
const Game = {
  acc: 0, last: 0, time: 0, cx: 0, cy: 0, ox: 0, oy: 0, fps: 60, slowT: 0, over: [0, 0, 0, 0], sat: 1.06, wantZoom: 0, hidden: 0,

  /* ახალი სამყაროს საწყისი ჩანაწერები */
  meta(m, o = {}) { const D = { wings: Array(7).fill(false), clock: .03, day: 0, found: {}, folk: {}, facts: {}, side: {}, q: 0, boss: {}, bossT: {}, diff: 'normal', played: 0 }; for (const k in D) if (m[k] === undefined) m[k] = D[k]; Object.assign(m, o); return m; },
  /* სამყაროს გენერაცია ნაწილ-ნაწილ, რომ პროგრესი ჩანდეს */
  async make(o, step) {
    const S = SIZES[o.size] || SIZES.medium, it = generate({ w: S.w, h: S.h, seed: o.seed, name: o.name, size: o.size, diff: o.diff }); let r, t = performance.now(); while (!(r = it.next()).done) { step?.(r.value[0], r.value[1]); if (performance.now() - t > 24) { await new Promise(f => setTimeout(f, 0)); t = performance.now(); } } const w = r.value; this.meta(w.meta, { diff: o.diff || 'normal', id: o.id }); return w;
  },
  reset() { Object.assign(G, { mobs: [], npcs: [], shots: [], drops: [], fx: [], texts: [], falls: [], boss: null, pet: null, mates: [], tgt: null, ecl: 0, won: 0, sleep: 0, ev: null, slow: 0, shake: 0, tick: 0, aura: 0, town: 0, place: 'forest', lastPlace: null, noQuest: 0, dawnSave: 0, paused: false, snap: 1 }); Events.q = []; Events.rain = Events.rainTo = 0; Bosses.wait = 0; Bosses.away = 0; Houses.list = []; Houses.was = undefined; Houses.dirty = 0; this.acc = 0; this.over = [0, 0, 0, 0]; },
  /* H: შენახული გმირი ან ახლის გარეგნობა */
  enter(w, H = {}) {
    this.reset(); this.meta(w.meta); G.w = w; G.stat = H.stat || {}; G.kills = H.kills || {}; G.made = new Set(H.made || []); const m = w.meta, p = G.p = new Player({ name: H.name || 'Maker', look: { skin: 0, hair: 0, style: 0, top: 0, ...H.look } });
    if (H.inv) { p.inv.s = H.inv.map(s => s && ITEMS[s.k] ? { ...s } : null); while (p.inv.s.length < 40) p.inv.s.push(null); for (const k of ['head', 'body', 'legs', 'shield', 'hook']) p.eq[k] = H.eq[k] && ITEMS[H.eq[k].k] ? { ...H.eq[k] } : null; p.eq.acc = [0, 1, 2, 3].map(i => { const a = H.eq.acc?.[i]; return a && ITEMS[a.k] ? { ...a } : null; }); for (const k of ['hp', 'mpv', 'hpUp', 'mpUp', 'coins', 'sel', 'spawn']) if (H[k] !== undefined) p[k] = H[k]; p.buffs = (H.buffs || []).filter(b => ITEMS[b.k]); } else for (const [k, n] of [['axe_old', 1], ['pick_old', 1], ['torch', 6], ['bread', 2]]) p.inv.add(k, n);
    if (H.x !== undefined) { p.x = H.x; p.y = H.y; } else p.goto(m.spawnX + 3, m.py - 1); G.R.dropChunks(); G.sky.first = undefined; const hp = p.hp, mp = p.mpv; p.maxhp = p.maxmp = 1e9; p.calc(); p.hp = Math.min(hp, p.maxhp); p.mpv = Math.min(mp, p.maxmp); if (!H.inv) { p.hp = p.maxhp; p.mpv = p.maxmp; } p.breath = p.breathMax; p.fallY = p.y; Events.sync(); G.mode = 'play'; G.place = w.place(p.cx / 16, p.cy / 16); if (G.net !== 2) { Folk.init(); if (m.pet?.on) Pet.make(p.cx, p.y + p.h); } this.cam(1); if (G.net !== 2) Quest.check(); UI.dirty = true;
  },
  leave() { G.mode = 'menu'; this.reset(); G.p = null; Music.want = ''; },

  /* ---- ერთი ნაბიჯი ---- */
  ents() { const L = [...G.mobs, ...G.npcs, ...G.shots, ...G.drops, ...G.mates]; if (G.p) L.push(G.p); if (G.pet) L.push(G.pet); return L; },
  tick() {
    const L = G.light; L.dyn.length = 0; L.cur = L.dyn; for (const e of this.ents()) { e._ox = e.x; e._oy = e.y; } this.ox = this.cx; this.oy = this.cy;
    if (G.mode === 'play') {
      const p = G.p; if (G.net) Net.tick(p); else { p.tick(Input.poll()); if (G.mode !== 'play') return; Mobs.step(); Mobs.spawnTick(); Bosses.step(); Shots.step(); Folk.step(); Pet.step(); Drops.step(); FX.step(); Events.step(); } if (G.mode !== 'play') return; G.w.meta.played++;
    } else { if (G.demo) { this.cx += .22; if (this.cx > G.w.w * 16 - 900) this.cx = 900; } FX.step(); }
    G.tick++; if (G.shake > 0) G.shake = Math.max(0, G.shake * .9 - .06); this.cam(G.snap); G.snap = 0;
  },
  cam(snap) {
    const R = G.R, w = G.w; if (G.mode === 'play') { const p = G.p, I = Input.I; let tx = p.x + p.w / 2, ty = p.y + p.h / 2 - 10; if (!Input.touch && !UI.block && !p.dead && this.look) { tx += clamp((I.ax - p.cx) * .12, -34, 34); ty += clamp((I.ay - p.cy) * .12, -26, 26); } if (G.boss && !G.boss.dying && !p.dead && (!G.net || dist(G.boss.x, G.boss.y, p.x, p.y) < 1000)) { const b = G.boss; tx += clamp((b.x + b.w / 2 - p.cx) * .16, -54, 54); ty += clamp((b.y + b.h / 2 - p.cy) * .12, -36, 30); } if (snap) { this.cx = tx; this.cy = ty; this.ox = tx; this.oy = ty; } else { this.cx += (tx - this.cx) * .15; this.cy += (ty - this.cy) * (Math.abs(ty - this.cy) > 60 ? .22 : .13); } }
    const W = R.cam.w, H = R.cam.h; this.cx = clamp(this.cx, W / 2 + 16, w.w * 16 - W / 2 - 16); this.cy = clamp(this.cy, H / 2 + 4, w.h * 16 - H / 2 - 4);
  },

  /* ---- კადრი ---- */
  draw(al) {
    this.al = al; const R = G.R, w = G.w, q = R.q, p = G.p, play = G.mode === 'play'; if (!w || R.lost) return; R.resize(); const S = []; if (al < 1) for (const e of this.ents()) { if (e._ox === undefined) continue; const dx = e.x - e._ox, dy = e.y - e._oy; if (Math.abs(dx) + Math.abs(dy) > 60) continue; S.push(e, e.x, e.y); e.x = e._ox + dx * al; e.y = e._oy + dy * al; }
    let cx = al < 1 ? lerp(this.ox, this.cx, al) : this.cx, cy = al < 1 ? lerp(this.oy, this.cy, al) : this.cy; const sh = G.shake * (this.shakeK ?? 1); if (sh > .2) { cx += Math.sin(G.tick * 1.9) * sh * .6 + rand(-sh, sh) * .3; cy += Math.cos(G.tick * 2.3) * sh * .6 + rand(-sh, sh) * .3; }
    if (!play) this.cy = cy = (w.surf[clamp(cx / 16 | 0, 0, w.w - 1)] * 16 - R.cam.h * .2) * .02 + this.cy * .98; R.look(cx - R.cam.w / 2, cy - R.cam.h / 2); R.time = this.time; R.wind = Math.sin(this.time * .7) * .5 + Math.sin(this.time * 1.9) * .3 + Events.rain * .6;
    const pl = play ? G.place : 'forest', o = { wings: play ? wingN() : 7, ecl: G.ecl ? 1 : 0, rain: Events.rain, fin: G.won === 1 }, l = G.sky.light(G.t, o), LT = G.light; LT.min = play && p.st.night ? .12 : 0; LT.run(w, R, l, { night: play && p.st.night }); LT.cur = LT.dyd; if (every(12) && play) LT.reveal(w, R);
    R.begin(this.time); G.sky.draw(R, w, G.t, pl, o); R.blocks(w, 'wall'); R.objects(w, 'obj'); R.sprites(); this.flames(R, q); this.falls(R, q); if (play) { Folk.draw(R); Pet.draw(R); Mobs.draw(R); for (const m of G.mates) m.draw(R); p.draw(R); Drops.draw(R); } R.liquids(w); R.blocks(w, 'tile'); R.objects(w, 'tuft'); R.sprites(); if (play) { Shots.draw(R); this.cracks(R, q); this.ores(R, q); FX.draw(R); this.cursor(R, q); } else FX.draw(R);
    const low = play && p.hp < p.maxhp * .3 && !p.dead ? (1 - p.hp / (p.maxhp * .3)) * (.75 + Math.sin(this.time * 5) * .25) : 0, dead = play && p.dead ? 1 : 0; this.sat = approach(this.sat, dead ? .15 : pl === 'under' ? 1.12 : 1.06, .03); const uw = play && w.liq[Math.floor((p.y + 5) / 16) * w.w + p.tx] > 200 && !dead ? 1 : 0;
    R.end({ sat: this.sat, con: 1.03, vig: .34 + low * .3 + dead * .25, tint: uw ? [.72, .92, 1.1] : low ? [1, 1 - low * .16, 1 - low * .16] : [1, 1, 1], over: this.over }); for (let i = 0; i < S.length; i += 3) { S[i].x = S[i + 1]; S[i].y = S[i + 2]; }
  },
  flames(R, q) { const f = Math.floor(this.time * 9), fire = G.tick !== this.fT; this.fT = G.tick; for (const c of R.chunks.values()) { if (c.used !== R.frameNo) continue; for (const a of c.anim) { const X = a.x * 16, Y = a.y * 16; if (!R.sees(X, Y, 48, 48, 20)) continue; if (a.d.flame && a.k !== 'campfire') { q.e = GLOW; const s = SPR[a.k === 'bluetorch' ? 'flameb' : 'flame'][(f + a.x * 7 + a.y) & 3], ox = a.f === 1 ? -3 : a.f === 2 ? 3 : 0; if (a.k === 'torch' || a.k === 'bluetorch') q.spr(s, X + 3 + ox, Y - 7); else this.fire(a, q, X, Y, f); q.reset(); } if (fire && FX.amount > .3 && a.d.warm && chance(.06)) FX.add({ x: X + a.d.w * 8 + rand(-5, 5), y: Y + 6, vy: rand(-1, -.5), vx: rand(-.2, .2), c: pick(C.fire), e: GLOW, z: 2, life: 40 }); if (a.k === 'pillar') this.sunwheel(q, X + 24, Y - 13); } } },
  /* ბორჯღალი დედაბოძის თავზე: დაბრუნებული ფრთები ანათებს, დანარჩენი ადგილს ელოდება */
  sunwheel(q, x, y) { const W = G.mode === 'play' ? G.w.meta.wings : null, a = this.time * .16; y += Math.sin(this.time * 1.1) * 1.4; for (let i = 0; i < 7; i++) { const on = !W || W[i], s = on ? SPR.bw[i] : SPR.bv[i]; q.e = on ? GLOW : fx4(.12); q.c = on ? WHITE : colf(1, 1, 1, .8); q.rot(s, x, y, a, 26, 26); } q.e = GLOW; q.c = WHITE; q.rot(SPR.bcore, x, y, a, 10, 10, .9, .9); q.reset(); },
  /* სანთლები, ჭაღები, ქურები: ალი თავის ადგილზე */
  fire(a, q, X, Y, f) { const F = (x, y, z = .6) => q.rot(SPR.flame[(f + x) & 3], X + x, Y + y, 0, 5, 12, z, z), d = a.d; switch (a.k) { case 'candle': F(8, 4, .5); break; case 'lantern': F(8, 10, .45); break; case 'chandelier': F(6, 6, .5); F(d.w * 8, 4, .5); F(d.w * 16 - 6, 6, .5); break; default: break; } },
  falls(R, q) { for (const f of G.falls) { const s = SPR[f.k][f.s]; if (s) q.rot(s, f.x, f.y, f.dir * f.a, s.w / 2, s.h - 2, f.f ? -1 : 1, 1); } },
  cracks(R, q) { const w = G.w; for (const [k, h] of w.hurt) { const wall = k < 0, i = wall ? -k - 1 : k, x = i % w.w, y = i / w.w | 0; if (!R.sees(x * 16, y * 16, 16, 16, 20)) continue; const d = wall ? WALLS[w.wall[i]] : TILES[w.tile[i]]; if (!d || !d.hp) continue; const s = SPR.crack[clamp(Math.floor(h.v / d.hp * 4), 0, 3)]; if (d.obj) for (let a = 0; a < d.w; a++) for (let b = 0; b < d.h; b++) q.spr(s, (x + a) * 16, (y + b) * 16); else q.spr(s, x * 16, y * 16); } },
  /* „მადნის თვალი“: მადნები კედლებს მიღმაც ანათებს */
  ores(R, q) { const p = G.p, w = G.w; if (!p.st.ores) return; if (every(20) || !this.oreL) { this.oreL = []; for (let y = p.ty - 22; y < p.ty + 22; y++) for (let x = p.tx - 34; x < p.tx + 34; x++) { const d = w.def(x, y); if (d.ore || d.key === 'pomegranate' || d.chest) this.oreL.push([x, y, d]); } } const k = .35 + Math.sin(this.time * 4) * .15; for (const [x, y, d] of this.oreL) { if (!R.sees(x * 16, y * 16, 16, 16) || w.at(x, y) !== d.id) continue; const c = d.mat ? MATAVG[d.mat] : hex('#ffd45c'); q.c = colf((c & 255) / 160, (c >>> 8 & 255) / 160, (c >>> 16 & 255) / 160, k); q.e = ADD; q.rot(SPR.glows, x * 16 + 8, y * 16 + 8, 0, undefined, undefined, 1.3, 1.3); } q.reset(); },
  cursor(R, q) {
    const p = G.p, I = Input.I, s = p.item, it = s && ITEMS[s.k]; if (UI.modal || UI.block || p.dead || G.sleep || !it || (Input.touch && !Input.taps.size)) return; const w = G.w, x = Math.floor(I.ax / 16), y = Math.floor(I.ay / 16); q.e = GLOW;
    if (it.kind === 'tool') { const t = p.mineTarget(it, I); if (t) { q.c = colf(1, 1, 1, .75); q.spr(SPR.sel, t[0] * 16 - 1, t[1] * 16 - 1); } }
    else if (it.kind === 'tile') { const t = T[it.place], d = TILES[t], P = p.placeTarget(t, x, y, I), [a, b] = P || (d.obj ? [x, y - (d.on === 'ceil' ? 0 : d.h - 1)] : [x, y]); if (!P && !p.inReach(x, y, 8)) { q.reset(); return; } const W = d.obj ? d.w : 1, H = d.obj ? d.h : 1; if (P && d.obj) { const s0 = SPR[d.spr], S = Array.isArray(s0) ? s0[d.on === 'any' ? Math.max(0, w.objOk(a, b, d)) : 0] || s0[0] : s0; if (S) { q.c = colf(1, 1, 1, .62); q.spr(S, a * 16 + W * 8 - S.w / 2, d.on === 'ceil' ? b * 16 - 1 : d.on === 'wall' ? b * 16 + H * 8 - S.h / 2 : (b + H) * 16 - S.h + 1, p.dir < 0 && d.w > 1); } } q.c = P ? colf(1, .95, .75, .28) : colf(1, .3, .25, .22); q.box(SPR.px, a * 16, b * 16, W * 16, H * 16); }
    else if (it.kind === 'wall') { const ok = p.inReach(x, y, 5.6); q.c = ok ? colf(1, .95, .75, .24) : colf(1, .3, .25, .18); if (ok || p.inReach(x, y, 8)) q.box(SPR.px, x * 16, y * 16, 16, 16); } q.reset();
  },

  /* დამალული ფანჯარა: ონლაინში სამყარო მაინც არ უნდა გაჩერდეს (იხ. Net.pulse) */
  beat() { const N = 1000 / 60, now = performance.now(); if (!this.hidden || !G.net || !G.w) return; this.acc += Math.min(2000, now - (this.last || now)); this.last = now; let n = 0; while (this.acc >= N && n < 120) { this.acc -= N; this.tick(); n++; } if (n === 120) this.acc = 0; },

  /* ---- ციკლი ---- */
  loop(now) {
    requestAnimationFrame(t => this.loop(t)); if (this.hidden) return; let dt = Math.min(100, now - (this.last || now)); this.last = now; Pad.frame(dt); if (!G.w) return; const N = 1000 / 60, snap = Math.abs(dt - N) < 3.4; if (snap) dt = N; this.fps = lerp(this.fps, 1000 / Math.max(1, dt), .05); const run = !(G.mode === 'play' && G.paused && !G.net); if (run) this.time += dt / 1000;
    G.tickP = G.tick; let spd = 1; if (G.slow > 0 && run && !G.net) { spd = .35; } if (run) { this.acc += dt * spd; let n = 0; while (this.acc >= N - .01 && n < 6) { this.acc -= N; if (G.slow > 0) G.slow--; this.tick(); n++; } if (n === 6) this.acc = 0; }
    this.draw(snap && spd === 1 || !run ? 1 : clamp(this.acc / N, 0, 1)); UI.frame?.(dt);
  },
};
