'use strict';
/* ონლაინ თამაში, ნაწილი 1: ვისაც და რასაც სხვის მანქანა ამოძრავებს.
   მეგობრების გმირები, მხეცები, ბოსი, სოფლელები და ყურშა აქ „თოჯინებია“: პაკეტებს შორის თავისი სიჩქარით მოძრაობენ,
   ახალი პაკეტი კი შეცდომას ნელ-ნელა ასწორებს, რომ არაფერი ხტუნავდეს. */
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : undefined;
const num = (v, a, b, d = 0) => typeof v === 'number' && v === v ? clamp(v, a, b) : d, int = (v, a, b, d = 0) => Math.floor(num(v, a, b, d));
const MOBK = Object.keys(MOBS), MOBI = Object.fromEntries(MOBK.map((k, i) => [k, i])), NPCK = Object.keys(NPCD), ACTS = ['', 'spear', 'whip', 'bow', 'cast', 'eat', 'put', 'thr'];
const NAMEBAD = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;

/* ადგილი პაკეტიდან: ახლოს თუა, სხვაობა თანდათან ქრება; შორს თუა, პირდაპირ გადადის */
const Glide = {
  to(m, x, y, vx, vy, far = 160) { if (m.bx === undefined || Math.abs(m.x - x) + Math.abs(m.y - y) > far) { m.ex = m.ey = 0; m.x = m._ox = x; m.y = m._oy = y; } else { m.ex = m.x - x; m.ey = m.y - y; } m.bx = x; m.by = y; m.vx = vx; m.vy = vy; m.age = 0; },
  step(m, grav, k = .8, max = 8) { if (m.bx === undefined) return; m.age++; m.x = m.bx; m.y = m.by; if (m.age < 36) { if (grav) { m.vy = Math.min(m.vy + grav, max); Phys.move(G.w, m); } else { m.x += m.vx; m.y += m.vy; } } m.bx = m.x; m.by = m.y; m.ex *= k; m.ey *= k; m.x += m.ex; m.y += m.ey; },
};

/* ---- მეგობრის გმირი ---- */
class Mate extends Player {
  constructor(slot, id) { super(); Object.assign(this, { slot, mate: 1, spr: 'hero' + (slot || Net.slot), hand: null, actN: -1, chest: -1, air: 0, seen: 0 }); this.set(id); }
  get item() { return this.hand; }
  hurt() { return 0; } heal() { } mana() { } die() { } calc() { } revive() { }
  set(id) { this.name = id.n; const e = this.eq, A = id.a; this.look = id.l; ['head', 'body', 'legs', 'shield'].forEach((k, i) => { e[k] = A[i] ? { k: A[i], n: 1 } : null; }); this.st.luck = id.u; const key = JSON.stringify([id.l, A.slice(0, 3)]); if (key !== this.lookKey) { this.lookKey = key; this.redraw(); } }
  load(s) {
    if (!Array.isArray(s)) return; const f = s[4] | 0; Glide.to(this, num(s[0], 0, 1e6), num(s[1], 0, 1e6), num(s[2], -20, 20), num(s[3], -20, 20)); this.dir = f & 1 ? 1 : -1; this.gnd = f & 2; this.climb = f & 4 ? 1 : 0; const was = this.dead; this.dead = f & 8 ? 1 : 0; if (was && !this.dead) this.fresh = 30; this.block = f & 16 ? 20 : 0; this.inv0 = f & 32 ? 20 : 0; this.flying = f & 64 ? 1 : 0; this.asleep = f & 128; this.drop = !!(f & 256); this.wet = f & 512 ? 1 : 0; this.soft = f & (4 | 64 | 512 | 1024); this.busy = f & 2048; this.rich = f & 4096;
    this.hp = num(s[5], 0, 9999); this.maxhp = num(s[6], 1, 9999, 100); const k = own(ITEMS, s[7]) ? s[7] : null; if (k !== this.hand?.k) this.hand = k ? { k, n: 1 } : null;
    const A = s[8]; if (Array.isArray(A) && A[0] !== this.actN) { this.actN = A[0]; const it = own(ITEMS, A[4]); if (it) { const K = A[1] | 0, q = { t: num(A[5], 0, 200), n: num(A[2], 1, 200, 20), a: num(A[3], -9, 9), it, s: { k: A[4], n: 1 }, dir: this.dir, len: 0 }; if (K & 7) q[ACTS[K & 7]] = 1; if (K & 8) q.tool = 1; if ((K & 7) === 5) q.a = undefined; this.act = q; } }
    const h = s[9]; this.hook = Array.isArray(h) ? { x: num(h[0], 0, 1e6), y: num(h[1], 0, 1e6), on: f & 1024 ? 1 : 0 } : null; this.chest = int(s[10], -1, 1e8, -1); this.seen = G.tick;
  }
  go() {
    Glide.step(this, this.soft ? 0 : GRAV, .8, 8.6); if (this.soft) this.ground = !!this.gnd && !this.flying; if (this.pain > 0) this.pain--; const v = Math.abs(this.vx); if (this.climb) { if (Math.abs(this.vy) > .2) this.anim += .16; } else if (this.ground && v > .3) this.anim += v * .085;
    const A = this.act; if (A) { if (++A.t > A.n) this.act = null; else if (A.spear || A.whip) { const k = A.t / A.n; A.len = ((A.it.reach || 26) + 12) * (A.whip ? Math.sin(Math.min(1, k * 1.15) * Math.PI) : Math.sin(k * Math.PI)); } else if (!A.bow && !A.cast && !A.eat && !A.put && !A.thr) A.sw = lerp(-2.2, 1.05, smooth(A.t / A.n * 1.15)); } if (!this.dead) this.lamp();
  }
}

/* ---- მდგომარეობა პაკეტში და უკან ---- */
const Sync = {
  actN: 0, act0: null, pups: new Map(),
  ident(p) { const e = p.eq, L = p.look; return { n: p.name, l: [L.skin, L.hair, L.style, L.top], a: ['head', 'body', 'legs', 'shield'].map(k => e[k] ? e[k].k : 0), u: r2(p.st.luck) }; },
  clean(i) { const L = Array.isArray(i?.l) ? i.l : [], A = Array.isArray(i?.a) ? i.a : [], q = (v, M) => int(v, 0, M.length - 1); return { n: this.name(i?.n), l: { skin: q(L[0], LOOKS.skin), hair: q(L[1], LOOKS.hair), style: q(L[2], LOOKS.style), top: q(L[3], LOOKS.top) }, a: ['head', 'body', 'legs', 'shield'].map((s, k) => { const it = own(ITEMS, A[k]); return it && (k < 3 ? it.kind === 'armor' && it.slot === s : it.kind === 'shield') ? A[k] : 0; }), u: num(i?.u, 0, 3) }; },
  name(s) { return typeof s === 'string' ? s.replace(NAMEBAD, '').trim().slice(0, 18) || 'Maker' : 'Maker'; },
  hero(p, chest = -1) {
    const A = p.act, h = p.hook, it = p.item; if (A !== this.act0) { this.act0 = A; if (A) this.actN++; }
    const f = (p.dir > 0 ? 1 : 0) | (p.ground ? 2 : 0) | (p.climb ? 4 : 0) | (p.dead ? 8 : 0) | (p.block ? 16 : 0) | (p.inv0 > 0 && p.pain <= 0 ? 32 : 0) | (p.flying ? 64 : 0) | (G.sleep ? 128 : 0) | (p.drop ? 256 : 0) | (p.wet > .45 ? 512 : 0) | (h && h.on ? 1024 : 0) | (UI.modal || UI.view ? 2048 : 0) | (p.coins >= 100 ? 4096 : 0), s = [r1(p.x), r1(p.y), r2(p.vx), r2(p.vy), f, Math.max(0, Math.ceil(p.hp)), p.maxhp, it ? it.k : 0, 0, 0, chest];
    if (A) { const k = ACTS.findIndex((q, i) => i && A[q]); s[8] = [this.actN, (k > 0 ? k : 0) | (A.tool ? 8 : 0), A.n, r2(A.a ?? 0), A.it.key, A.t]; } if (h) s[9] = [Math.round(h.x), Math.round(h.y)]; while (s.length > 8 && !(s[s.length - 1] > 0) && !Array.isArray(s[s.length - 1])) s.pop(); return s;
  },

  /* ---- მხეცები ---- */
  END: [0, 0, 0, 20, 0, -1],
  mob(m) {
    const f = (m.dir > 0 ? 1 : 0) | (m.stun > 0 ? 2 : 0) | (m.shake ? 4 : 0) | (m.guardUp ? 8 : 0) | (m.bow ? 16 : 0) | (m.quiet ? 32 : 0) | (m.burn > 0 ? 64 : 0) | (m.aggro > 0 ? 128 : 0) | (m.alert > 0 ? 256 : 0) | (m.friend ? 512 : 0), a = m.at > 0; const s = [m.nid, MOBI[m.k], Math.round(m.x), Math.round(m.y), r1(m.vx), r1(m.vy), f, Math.max(0, Math.ceil(m.hp)), m.max, a ? m.at : 0, a ? m.an : 0, a ? r2(m.th || 0) : 0, Math.round((m.alpha ?? 1) * 20), r2(m.tilt || 0), m.fr ?? -1]; while (s.length > 9 && s[s.length - 1] === this.END[s.length - 10]) s.pop(); return s;
  },
  mobIn(s) {
    if (!Array.isArray(s)) return; const k = MOBK[s[1]], d = MOBS[k], id = s[0]; if (!d || !Number.isInteger(id) || this.gone.has(id)) return; let m = this.pups.get(id); if (!m || m.k !== k) { if (m) this.drop(id); m = { k, d, nid: id, pup: 1, x: 0, y: 0, w: d.w, h: d.h, vx: 0, vy: 0, dir: 1, t: randInt(0, 200), anim: rand(4), aggro: 0, stun: 0, flash: 0, kbT: 0, step: d.fly ? 0 : 1, cd: 0, wt: 0, born: G.tick, hp: 1e9, max: 1, dmg: d.dmg, hurtT: -9999 }; if (d.ai === 'worm') m.trail = []; this.pups.set(id, m); G.mobs.push(m); }
    Glide.to(m, num(s[2], -900, 1e6), num(s[3], -900, 1e6), num(s[4], -20, 20), num(s[5], -20, 20)); const f = s[6] | 0, hp = num(s[7], 0, 1e7), a = num(s[9], 0, 400); m.dir = f & 1 ? 1 : -1; m.stun = f & 2 ? 30 : 0; m.shake = f & 4 ? 1 : 0; m.guardUp = f & 8 ? 1 : 0; m.bow = f & 16 ? 1 : 0; m.quiet = f & 32 ? 1 : 0; m.burn = f & 64 ? 30 : 0; m.aggro = f & 128 ? 60 : 0; if (f & 256) m.alert = Math.max(m.alert || 0, 8); m.friend = f & 512 ? 1 : 0; m.max = num(s[8], 1, 1e7, 1);
    if (hp < m.hp || G.tick > (m.hold || 0)) { if (hp < m.hp && m.hp < 1e9) { m.hurtT = G.tick; m.flash = Math.max(m.flash, 5); } m.hp = hp; } if (a > (m.at || 0) + 3) m.hitDone = 0; m.at = a; m.an = num(s[10], 1, 400, 1); m.th = num(s[11], -9, 9); m.alpha = num(s[12] ?? 20, 0, 20) / 20; m.tilt = num(s[13], -9, 9); const fr = s[14] ?? -1; m.fr = fr >= 0 ? int(fr, 0, 8) : undefined; m.seen = G.tick;
  },
  gone: new Set(),
  drop(id) { const m = this.pups.get(id); if (!m) return; this.pups.delete(id); m.dead = 1; const i = G.mobs.indexOf(m); if (i >= 0) G.mobs.splice(i, 1); },
  /* მკვდარი: ძველმა პაკეტმა ხელახლა არ გააცოცხლოს */
  kill(id) { this.gone.add(id); if (this.gone.size > 200) this.gone.delete(this.gone.values().next().value); this.drop(id); },
  mobStep(m, p, w) {
    const d = m.d; m.t++; if (m.flash > 0) m.flash--; if (m.stun > 0) m.stun--; Glide.step(m, d.fly ? 0 : GRAV); m.anim += d.fly ? .16 : Math.abs(m.vx) * .09; const cx = m.x + m.w / 2, cy = m.y + m.h / 2; if (d.light) G.light.add(cx, cy, ...d.light); if (m.burn > 0) { m.burn--; if (G.tick % 4 === 0) FX.add({ x: cx + rand(-m.w / 2, m.w / 2), y: m.y + rand(m.h), vy: -.8, c: pick(C.fire), e: GLOW, z: 2.4, life: 18 }); }
    if (m.at > 0) { m.at--; if (d.ai === 'fight') Mobs.swipe(m, p); } if (d.ai === 'worm') { m.trail.unshift([cx, cy, Math.atan2(m.vy, m.vx)]); if (m.trail.length > 56) m.trail.pop(); Mobs.coil(m, p); } if (d.ai === 'shy') Mobs.cling(m, p); Mobs.bite(m, p); void w;
  },

  /* ---- ბოსი: ყველა უბრალო ველი ერთად ---- */
  NO: new Set(['d', 'k', 'w', 'h', 'boss', 'cx', 'cy', '_ox', '_oy', 'nid', 'main', 'parts', 'seg', 'hs', 'ghosts', 'step', 'slide', 'hop', 'ft', 'cd', 'last', 'heavy', 'burn', 'hitL', 'hitR', 'hitU', 'plat', 'un', 'aggro', 'hurtT', 'again', 'H', 'i', 'k2', 's', 'bx', 'by', 'ex', 'ey', 'age', 'hold', 'constructor']),
  flat(o, skip) { const r = {}; for (const k in o) { if (this.NO.has(k) && !(skip && k === 's')) continue; const v = o[k]; if (typeof v === 'number') { if (Number.isFinite(v)) r[k] = r2(v); } else if (typeof v === 'string' || typeof v === 'boolean') r[k] = v; } return r; },
  boss(b, boxes) { return [b.nid, b.k, this.flat(b), b.k === 'veshapi' ? 0 : b.parts.filter(m => !m.dead).map(m => this.flat(m)), boxes]; },
  fill(o, f) { const old = o.nk || []; o.nk = []; for (const k in f) { const v = f[k], t = typeof v; if (this.NO.has(k) || k === 'x' || k === 'y' || !/^[a-zA-Z][a-zA-Z0-9]{0,8}$/.test(k) || (t !== 'number' && t !== 'string' && t !== 'boolean')) continue; o[k] = v; o.nk.push(k); } for (const k of old) if (!o.nk.includes(k)) o[k] = undefined; },
  bossIn(B) {
    if (!Array.isArray(B)) return; const [id, k, f, P, X] = B, d = own(BOSS, k); if (!d || !f || typeof f !== 'object' || this.gone.has(id)) return; let b = G.boss; const x = num(f.x, -5000, 1e6), y = num(f.y, -5000, 1e6);
    if (!b || b.nid !== id) { if (b) this.bossOut(b.nid); b = { k, d, nid: id, boss: 1, pup: 1, w: d.w, h: d.h, x, y, vx: 0, vy: 0, dir: 1, t: 0, tt: 0, n: 0, st: 'in', anim: 0, flash: 0, parts: [], mul: 1, hp: 1, max: 1, get cx() { return this.x + this.w / 2; }, get cy() { return this.y + this.h / 2; } }; G.boss = b; G.mobs.push(b); if (k === 'veshapi') { b.seg = Array.from({ length: 21 }, (_, i) => ({ x: x - i * 4, y: y + i * 22, a: -1.2 })); for (let i = 0; i < 21; i++) BH.part(b, { i, w: i < 13 ? 28 : 20, h: i < 13 ? 28 : 20, mul: i === 5 ? 2.3 : .75, gold: i === 5 }); } UI.boss(b); }
    const hp = b.hp, hot = G.tick < (b.hold || 0), an = b.anim; this.fill(b, f); if (hot && b.hp > hp && hp > 0) b.hp = hp; b.anim = Math.abs((b.anim || 0) - an) > 2 ? b.anim : an; Glide.to(b, x, y, num(f.vx, -30, 30), num(f.vy, -30, 30), 260); b.seen = G.tick;
    if (Array.isArray(P)) { while (b.parts.length > P.length || b.parts.length > 24) { const m = b.parts.pop(); m.dead = m.gone = 1; const i = G.mobs.indexOf(m); if (i >= 0) G.mobs.splice(i, 1); } P.slice(0, 24).forEach((q, i) => { if (!q || typeof q !== 'object') return; const m = b.parts[i] || BH.part(b, k === 'gvel' ? { k2: i, w: 52, h: 38 } : k === 'rokapi' ? { s: i ? 1 : -1, w: 40, h: 38, hand: 1 } : { w: 28, h: 60, fake: 1 }); this.fill(m, q); const X = num(q.x, -5000, 1e6), Y = num(q.y, -5000, 1e6); if (m.nx === undefined || Math.abs(m.x - X) + Math.abs(m.y - Y) > 260) { m.x = m._ox = X; m.y = m._oy = Y; } m.nx = X; m.ny = Y; if (q.hx !== undefined) { m.HX = num(q.hx, -5000, 1e6); m.HY = num(q.hy, -5000, 1e6); if (m.qx === undefined) { m.qx = m.HX; m.qy = m.HY; } m.hx = m.qx; m.hy = m.qy; } }); if (k === 'rokapi') b.hs = b.parts; else if (k === 'gvel') b.heads = b.parts; else if (k === 'kaji') b.ghosts = b.parts; }
    b.box = Array.isArray(X) ? X.filter(Array.isArray).slice(0, 8) : []; if (b.k === 'kaji') b.ghosts ??= [];
  },
  bossOut(id) { const b = G.boss; if (!b || b.nid !== id) return; b.dead = b.gone = 1; for (const m of b.parts) m.dead = m.gone = 1; G.mobs = G.mobs.filter(m => m !== b && m.main !== b); G.shots = G.shots.filter(s => !s.foe); G.boss = null; UI.boss(null); if (b.k === 'gvel') G.ecl = 0; },
  bossStep(b, p, w) {
    b.t++; b.tt++; if (b.flash > 0) b.flash--; Glide.step(b, 0, .78); b.anim += Math.abs(b.vx) * .045; for (const m of b.parts) { if (m.flash > 0) m.flash--; if (m.nx !== undefined) { m.x = lerp(m.x, m.nx + (m.vx || 0) * 2, .34); m.y = lerp(m.y, m.ny + (m.vy || 0) * 2, .34); } if (m.HX !== undefined) { m.hx = m.qx = lerp(m.qx, m.HX, .34); m.hy = m.qy = lerp(m.qy, m.HY, .34); } m.t = (m.t || 0) + 1; } if (b.d.lum) G.light.add(b.cx, b.cy, ...b.d.lum);
    if (b.dying) { p.inv0 = Math.max(p.inv0, 20); b.flash = G.tick % 8 < 4 ? 7 : 0; if (b.d.chain) b.d.chain(b); return; } if (b.k === 'gvel') { b.wing += .13; G.light.add(b.cx, b.cy + 10, 1.1, .8, .35); } if (b.k === 'pask') { b.wing += b.flap ?? .16; if (b.st === 'gust' && b.t >= 44) b.d.wind(b, b.hp < b.max / 2); } if (b.k === 'rokapi') for (const s of [-1, 1]) for (const d of [190, 400]) G.light.add(b.ox + s * d, b.fy - 80, .8, .42, .26);
    if (b.d.chain) { b.d.chain(b); BH.touch(b, b, b.d.dmg); } else if (G.tick - b.seen < 20) for (const q of b.box) { const m = q[0] >= 0 ? b.parts[q[0]] : b; if (m) BH.touch(b, { x: m.x + num(q[1], -999, 999), y: m.y + num(q[2], -999, 999), w: num(q[3], 1, 400, 1), h: num(q[4], 1, 400, 1) }, num(q[5], 0, 400)); } void w;
  },

  /* ---- სოფლელები და ყურშა ---- */
  npc(n) { const h = n.home; return [NPCK.indexOf(n.k), Math.round(n.x), Math.round(n.y), r1(n.vx), (n.dir > 0 ? 1 : 0) | (n.talk > 0 ? 2 : 0) | (n.news ? 4 : 0) | (n.lost ? 8 : 0), h ? [h.x, h.y, h.id] : 0]; },
  npcs(L) {
    const have = new Set(); for (const s of L.slice(0, 12)) { const k = Array.isArray(s) && NPCK[s[0]]; if (!k || have.has(k)) continue; have.add(k); let n = G.npcs.find(q => q.k === k); if (!n) { n = Folk.make(k, num(s[1], 0, 1e6) + 6, num(s[2], 0, 1e6) + 28); n.pup = 1; } Glide.to(n, num(s[1], 0, 1e6), num(s[2], 0, 1e6), num(s[3], -5, 5), n.vy || 0); const f = s[4] | 0, h = s[5]; n.dir = f & 1 ? 1 : -1; if (!(n.talk > 1000)) n.talk = f & 2 ? 40 : 0; n.news = f & 4 ? 1 : 0; n.lost = f & 8 ? 1 : 0; n.home = Array.isArray(h) ? { x: num(h[0], 0, 1e5), y: num(h[1], 0, 1e5), id: num(h[2], -9, 1e8) } : null; }
    G.npcs = G.npcs.filter(n => have.has(n.k));
  },
  npcStep(n) { n.t++; if (n.talk > 0 && n.talk < 1000) n.talk--; Glide.step(n, GRAV, .85, 7); if (n.age > 30) n.vx = 0; n.anim += Math.abs(n.vx) * .1; },
  pet() { const k = G.pet; return k ? [Math.round(k.x), Math.round(k.y), r1(k.vx), r1(k.vy), (k.dir > 0 ? 1 : 0) | (k.fly ? 2 : 0) | (k.sit > 90 ? 4 : 0)] : 0; },
  petIn(s) { if (!Array.isArray(s)) { G.pet = null; return; } const k = G.pet || Pet.make(num(s[0], 0, 1e6) + 11, num(s[1], 0, 1e6) + 16), f = s[4] | 0; Glide.to(k, num(s[0], 0, 1e6), num(s[1], 0, 1e6), num(s[2], -12, 12), num(s[3], -12, 12)); k.dir = f & 1 ? 1 : -1; k.fly = f & 2 ? 1 : 0; k.sit = f & 4 ? 99 : 0; },
  petStep() { const k = G.pet; if (!k || k.bx === undefined) return; k.t++; Glide.step(k, k.fly ? 0 : GRAV, .8, 7); k.anim += Math.abs(k.vx) * .1; },

  /* ---- სითხე: 16×16 უჯრა ერთ მოკლე სტრიქონად ---- */
  liq(b) {
    const w = G.w, bw = Math.ceil(w.w / 16), X = b % bw * 16, Y = (b / bw | 0) * 16; let s = '', last = -1, n = 0; const end = () => { if (last >= 0) s += String.fromCharCode((last < 26 ? 65 : 71) + last) + (n > 1 ? n : ''); }; for (let y = Y; y < Y + 16; y++) for (let x = X; x < X + 16; x++) { let q = 0; if (x < w.w && y < w.h) { const i = y * w.w + x, l = w.liq[i]; if (l) q = Math.max(1, Math.round(l / 17)) + (w.flag[i] & 1 ? 16 : 0); } if (q === last) n++; else { end(); last = q; n = 1; } } end(); return s;
  },
  liqIn(b, s) {
    const w = G.w, bw = Math.ceil(w.w / 16); if (!Number.isInteger(b) || b < 0 || b >= bw * Math.ceil(w.h / 16) || typeof s !== 'string') return; const X = b % bw * 16, Y = (b / bw | 0) * 16; let k = 0; for (const [, c, n] of s.matchAll(/([A-Za-f])(\d{0,3})/g)) { const v = c.charCodeAt(0), q = v < 91 ? v - 65 : v - 71; for (let j = +n || 1; j > 0 && k < 256; j--, k++) { const x = X + (k & 15), y = Y + (k >> 4); if (x >= w.w || y >= w.h) continue; const i = y * w.w + x; if (SOLID[w.tile[i]]) continue; w.liq[i] = Math.min(255, (q & 15) * 17); w.flag[i] = (w.flag[i] & ~1) | (q >> 4 & 1); } } w.mapDirty.add((Y / CH | 0) * w.cw + (X / CH | 0));
  },
};
