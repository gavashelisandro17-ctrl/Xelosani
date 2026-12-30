'use strict';
/* დრო, ამინდი, მოვლენები, დედაბოძი, ვერძები, დასახლება */
const DAYLEN = 60 * 60 * 14;                    // სრული დღე-ღამე: 14 წუთი
const clock = t => { const h = Math.floor(mod(t / .58 * 14 + 6, 24)); return h; };
const Events = {
  q: [], rain: 0, rainTo: 0,
  after(n, f) { this.q.push([n, f]); },
  /* დღის ხანგრძლივობა ფრთებთან ერთად იზრდება: t სურათისთვის ყოველთვის 0–.58 დღეა */
  frac() { return .5 + .03 * wingN(); },
  sync() { const m = G.w.meta, f = this.frac(), c = m.clock; G.t = c < f ? c / f * .58 : .58 + (c - f) / (1 - f) * .42; G.day = G.t < .575; },
  time() { const m = Math.floor(mod((G.t < .58 ? G.t / .58 * 14 + 6 : 20 + (G.t - .58) / .42 * 10), 24) * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60 - m % 5).padStart(2, '0')}`; },
  step() {
    const w = G.w, m = w.meta, own = G.net !== 2; for (let i = this.q.length - 1; i >= 0; i--) if (--this.q[i][0] <= 0) { const f = this.q[i][1]; this.q.splice(i, 1); f(); }
    if (!G.ecl) m.clock += ((G.net ? Net.fast : G.sleep) ? 40 : 1) / DAYLEN; const was = G.day; if (m.clock >= 1) { if (own) { m.clock -= 1; m.day++; this.dawn(); } else m.clock = .99999; } this.sync(); if (own && was && !G.day) this.dusk();
    if (G.sleep) { if (G.day && !was || G.boss || G.p.dead || G.mobs.some(q => q.aggro > 100 && !q.d.passive && dist(q.x, q.y, G.p.x, G.p.y) < 220)) { G.sleep = 0; UI.sleep(0); if (G.day) { G.p.heal(60, 1); UI.msg('Good morning!', 'gold'); } } }
    /* წვიმა */
    if (own && G.tick % 600 === 0) { if (this.rainTo ? chance(.14) : chance(.022)) this.rainTo = this.rainTo ? 0 : rand(.5, 1); } this.rain = approach(this.rain, this.rainTo, .002);
    if (own && w.act.length) { w.flow(1400); if (w.hiss !== undefined) { const x = w.hiss % w.w * 16 + 8, y = (w.hiss / w.w | 0) * 16; sfx('fizz', x, y, .7); FX.puff(x, y, 4); w.hiss = undefined; } } if (own && G.tick % 4 === 0) w.grow(26);
    if (own && G.tick % 3 === 0) this.fallTiles(); if (G.tick % 300 === 0) for (const [k, h] of w.hurt) if (G.tick - h.t > 500) w.hurt.delete(k);
    for (let i = G.falls.length - 1; i >= 0; i--) { const f = G.falls[i]; f.v += f.v * .06 + .0009; f.a += f.v; if (f.a > 1.45 && !f.hit) { f.hit = 1; sfx('treefall', f.x, f.y); G.shake = Math.max(G.shake, 4); const n = f.h; for (let q = 1; q < n; q++) { const X = f.x + f.dir * q * 16, Y = f.y - 4; FX.puff(X, Y, 1); if (q > n * .45) FX.burst(X, Y, 5, { c: f.leaf, s: 'leaf', v: 2.4, vr: .2, g: .05, life: 50, z: 1 }); } if (!f.gh) for (const q of G.mobs) if (!q.dead && !q.friend && !q.d.passive && (q.x - f.x) * f.dir > 0 && Math.abs(q.x - f.x) < n * 16 && Math.abs(q.y + q.h - f.y) < 40) Combat.strike(q, 40, { kx: f.dir * 3 }); f.done?.(); } if (f.a > 1.6) G.falls.splice(i, 1); }
    Weather.step(); this.near(); if (own) Houses.step();
  },
  dawn() { const m = G.w.meta; G.ev = null; UI.msg(`Day ${m.day + 1}`, 'gold'); sfx('rooster'); G.dawnSave = 1; Houses.arrive(); },
  dusk() { const n = wingN(); if (n > 0 && G.w.meta.day > 1 && chance(.16) && !G.boss) { G.ev = 'kudi'; UI.msg('Witches’ Night has come: kudiani and chinkas roam the land', 'bad'); sfx('evil'); } else if (G.w.meta.day === 0) UI.msg('Night is falling. A torch and a house will protect you', 'dim'); },
  fallTiles() {
    const w = G.w, L = w.fallq.splice(0, 60); for (const i of L) { const x = i % w.w, y = i / w.w | 0, t = w.tile[i]; if (!TILES[t].falls || y > w.h - 3) continue; const b = w.tile[i + w.w]; if (SOLID[b]) continue; if (b && !TILES[b].plant) continue; if (TILES[b].plant) w.kill(x, y + 1); const up = i - w.w; w.set(x, y, 0); w.set(x, y + 1, t); w.fallq.push(i + w.w); if (TILES[w.tile[up]].falls) w.fallq.push(up); else if (TILES[w.tile[up]].plant || TILES[w.tile[up]].tree) Drops.list(w.kill(x, y - 1).filter(q => q[0][0] !== '*')); if (chance(.2)) sfx('dig_sand', x * 16, y * 16, .3); const p = G.p; if (!p.dead && p.tx === x && Math.floor(p.y / 16) === y + 1) p.y -= 16; }
  },
  /* ხის წაქცევა */
  leaf: k => k === 't_spruce' ? [hex('#2f6a50'), hex('#4c8c68')] : k === 't_gold' ? C.gold : k === 't_dead' ? C.wood : C.green,
  fell([x, top, b, d]) { const dir = G.p.cx < x * 16 + 8 ? 1 : -1, leaf = this.leaf(d.key); G.falls.push({ x: x * 16 + 8, y: (b + 1) * 16, a: 0, v: .006, dir, h: b - top + 1, k: d.key, s: this.fv || 0, f: hash2(x, b, 9) & 1, leaf }); sfx('crack', x * 16, b * 16); if (d.key === 't_oak' && chance(.16)) Drops.add(x * 16 + 8, top * 16, 'honey', 1); G.stat.trees = (G.stat.trees || 0) + 1; Quest.on('tree', d.key, 1); },
  sleep(x, y) { const p = G.p; const sp = [x + 1, y]; if (!p.spawn || p.spawn[0] !== sp[0] || p.spawn[1] !== sp[1]) { p.spawn = sp; UI.msg('You will wake up here if something happens to you', 'gold'); sfx('ui_ok'); } if (G.day) { UI.msg('You can only sleep at night', 'dim'); return; } if (G.boss || G.mobs.some(q => q.aggro > 60 && !q.d.passive && dist(q.x, q.y, p.x, p.y) < 260)) { UI.msg('An enemy is nearby', 'bad'); return; } G.sleep = 1; UI.sleep(1); },
  near() {
    if (G.tick % 15) return; const w = G.w, p = G.p, m = w.meta; G.place = w.place(p.cx / 16, p.cy / 16); const d = dist(p.cx / 16, p.cy / 16, m.pillar[0] + 1.5, m.pillar[1] + 3); G.aura = d < 24 + wingN() * 3; G.town = G.npcs.filter(n => dist(n.x, n.y, p.x, p.y) < 700).length; if (G.lastPlace !== G.place) { G.lastPlace = G.place; if (!m.found[G.place]) { m.found[G.place] = 1; UI.place(G.place); Quest.on('place', G.place, 1); } Quest.on('visit', G.place, 1); }
    for (const [k, at, r] of [['ship', m.ship, 16], ['vardzia', m.tamar, 26], ['pup', m.pup, 14]]) if (at && !m.found[k] && dist(p.tx, p.ty, at[0], at[1]) < r) { m.found[k] = 1; if (k !== 'pup') UI.place(k); Quest.on('visit', k, 1); }
  },
};
const PLACEN = { forest: ['Colchian Forest', 'Middle Realm'], meadow: ['Green Meadow', 'Middle Realm'], swamp: ['Swamp of Colchis', 'Middle Realm'], mount: ['The Caucasus', 'Middle Realm'], desert: ['Iori Plateau', 'Middle Realm'], kaji: ['Kajeti', 'Middle Realm'], sea: ['Black Sea', 'Middle Realm'], cave: ['Caves', 'Underground'], deep: ['Deep Caves', 'Underground'], fort: ['Kajeti Fortress', 'The Queen’s Domain'], sky: ['Skyrealm', 'Above the Clouds'], under: ['Underrealm', 'The Deepest Dark'], ship: ['Wreck of the Argo', 'On the Seabed'], vardzia: ['Cave City', 'Abandoned Halls'] };

/* ---- ამინდი და ჰაერი ---- */
const Weather = {
  step() {
    const c = G.cam, w = G.w, pl = G.place, surf = !['cave', 'deep', 'under', 'fort'].includes(pl), n = FX.amount; if (n < .3) return; const A = (o) => FX.add(o), x = () => c.x + rand(-40, c.w + 40);
    if (surf && Events.rain > .05 && pl !== 'sky') { const snow = pl === 'mount', dry = pl === 'desert'; if (!dry) for (let i = 0; i < Events.rain * n * (snow ? 1.2 : 4); i++) { const X = x(), Y = c.y - 10; if (Y / 16 > (w.surf[clamp(X / 16 | 0, 0, w.w - 1)] || 0) + 6) continue; if (snow) A({ x: X, y: Y, vx: rand(-.6, -.1), vy: rand(.8, 1.5), s: 'flake', life: 420, col: 0, die: 1, z: rand(.5, 1), fade: 0 }); else A({ x: X, y: Y, vx: -1.2, vy: rand(8, 11), s: 'drop', c: colf(.62, .74, .95, .5), life: 60, die: 1, z: 1, fade: 0 }); } }
    if (G.tick % 6 === 0) {
      if (pl === 'mount' && surf && chance(.7 * n)) A({ x: x(), y: c.y - 6, vx: rand(-.5, .1), vy: rand(.4, .9), s: 'flake', life: 600, die: 1, z: rand(.4, .8), c: colf(1, 1, 1, .8), fade: 0 }); if (pl === 'forest' && G.day && chance(.22 * n)) A({ x: x(), y: c.y + rand(c.h * .5), vx: rand(-.7, -.1), vy: rand(.2, .5), s: 'leaf', vr: .04, life: 300, c: pick([hex('#7ab84c'), hex('#c8a83c'), hex('#4c8c3c')]), z: .8, g: 0 });
      if ((pl === 'swamp' || pl === 'forest' || pl === 'meadow') && !G.day && chance(.5 * n)) A({ x: x(), y: c.y + rand(c.h * .4, c.h), vx: rand(-.3, .3), vy: rand(-.25, .15), s: 'glows', c: hex('#c8ff7a'), e: ADD, life: 170, z: .55, g: 0 }); if (pl === 'under' && chance(n)) A({ x: x(), y: c.y + c.h + 6, vx: rand(-.4, .4), vy: rand(-1.4, -.6), c: pick(C.fire), e: GLOW, life: 260, z: rand(1.4, 2.8), g: 0 });
      if (pl === 'sky' && chance(.4 * n)) A({ x: x(), y: c.y + rand(c.h), vx: rand(-.4, -.1), vy: rand(-.1, .2), s: 'star', c: hex('#fff2b0'), e: GLOW, life: 110, z: .5, g: 0 }); if ((pl === 'cave' || pl === 'deep') && chance(.35 * n)) A({ x: x(), y: c.y + rand(c.h), vx: rand(-.1, .1), vy: rand(-.05, .12), c: colf(.7, .75, .9, .3), life: 200, z: 1.3, g: 0 }); if (pl === 'fort' && chance(.4 * n)) A({ x: x(), y: c.y + c.h + 4, vx: rand(-.2, .2), vy: rand(-.7, -.3), c: pick(C.purple), e: GLOW, life: 260, z: 1.8, g: 0 });
      const m = w.meta, P = m.pillar, X = P[0] * 16 + 24, Y = P[1] * 16; if (Math.abs(G.p.cx - X) < 420 && wingN() && chance(.6)) A({ x: X + rand(-26, 26), y: Y + rand(0, 74), vy: rand(-.7, -.2), s: 'star', c: hex('#ffd45c'), e: GLOW, life: 60, z: .6, g: 0 });
    }
    for (let i = G.fx.length - 1; i >= 0; i--) { const p = G.fx[i]; if (!p.die) continue; const a = Math.floor(p.x / 16), b = Math.floor(p.y / 16); if (w.solid(a, b) || (w.liq[b * w.w + a] > 100)) { if (p.s === 'drop' && chance(.3)) FX.add({ x: p.x, y: b * 16 - 1, vx: rand(-.6, .6), vy: rand(-1.2, -.4), c: colf(.7, .82, 1, .6), life: 10, z: 1.4, g: .14 }); G.fx.splice(i, 1); } }
  },
};

/* ---- საგნები, რომლებსაც თავისი მოქმედება აქვთ ---- */
const USES = {
  pillar: { n: 'Mother Pillar', f() { UI.pillar(); } }, ram_white: { n: 'White Ram', f(x, y) { Rams.go('white', x, y); } }, ram_black: { n: 'Black Ram', f(x, y) { Rams.go('black', x, y); } },
  gate: { n: 'Gate', f(x, y) { const p = G.p; if (!p.inv.count('key_kaji')) { UI.msg('Locked. The Dragon of Colchis has the key', 'bad'); sfx('locked', x * 16, y * 16); return; } p.inv.take('key_kaji', 1); for (let q = 0; q < 3; q++) G.w.set(x, y + q, 0); sfx('gate', x * 16, y * 16); FX.burst(x * 16 + 8, y * 16 + 24, 40, { c: C.purple, e: GLOW, v: 3.4 }); G.shake = 8; UI.msg('The gate of Kajeti has opened', 'gold'); G.w.meta.gateOpen = 1; Quest.on('gate', 'kaji', 1); } },
  throne: { n: 'Kaji Throne', f() { if (G.p.inv.count('call_kaji')) { const i = G.p.inv.s.findIndex(s => s && s.k === 'call_kaji'); G.p.sel = i < 10 ? i : G.p.sel; Bosses.call('kaji', G.p.inv.s[i]); } else UI.msg('The throne is empty. The Black Mirror summons the Queen', 'dim'); } },
  column: { n: 'Rokapi’s Pillar', f() { const i = G.p.inv.s.findIndex(s => s && s.k === 'call_rokapi'); if (i >= 0) Bosses.call('rokapi', G.p.inv.s[i]); else UI.msg('The chains rattle. A Broken Link will wake Rokapi', 'dim'); } },
  cage: { n: 'Tied-Up Pup', f(x, y) { const p = G.p, k = ['mtsvadi', 'meat'].find(q => p.inv.count(q)); if (!k) { UI.msg('The pup is whining with hunger. Bring it some meat', 'dim'); sfx('whine', x * 16, y * 16); return; } p.inv.take(k, 1); const w = G.w; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) w.set(x + i, y + j, 0); sfx('chain', x * 16, y * 16); FX.burst(x * 16 + 16, y * 16 + 16, 26, { c: C.gold, e: GLOW, v: 2.6 }); if (G.net === 2) Net.req('p', x * 16 + 16, y * 16 + 32); else { w.meta.pet = { on: 1 }; Pet.make(x * 16 + 16, y * 16 + 32); } if (p.inv.add('whistle', 1)) Drops.add(p.cx, p.cy, 'whistle', 1); UI.card('kursha', 'Kursha is your friend now', 'The winged hound will walk beside you, fight your enemies and fetch fallen items. Use the whistle to let Kursha rest.'); Quest.on('pup', 'free', 1); } },
};
const Rams = {
  go(k, x, y) {
    const m = G.w.meta, n = wingN(), home = k === 'white' ? m.ramW : m.ramB, there = k === 'white' ? m.skyRam : m.underRam, atHome = x === home[0] && y === home[1], need = k === 'white' ? 4 : 5; if (G.boss) { UI.msg('The ram won’t move during a boss fight', 'bad'); return; } if (n < need) { UI.msg(k === 'white' ? `The white ram will take you up to the Skyrealm once the Mother Pillar holds ${need} wings` : `The black ram will take you down to the Underrealm once the Mother Pillar holds ${need} wings`, 'dim'); sfx('locked', x * 16, y * 16); return; }
    const to = atHome ? there : home; sfx('ram'); UI.fade(k === 'white' ? '#e8f2ff' : '#1c0610', () => { G.p.goto(to[0] + (atHome ? 3 : k === 'white' ? 2 : -1), to[1] + 1); G.snap = 1; G.sky && (G.sky.first = undefined); Pet.follow(1); Quest.on('ram', k, 1); });
  },
};

/* ---- სახლი: დახურული, განათებული ოთახი კარითა და ლოგინით ---- */
const Houses = {
  dirty: 0, list: [],
  step() { if (this.dirty > 0 && --this.dirty === 0) this.scan(); if (G.tick % 1800 === 900 && G.day) this.arrive(); },
  /* ოთახის შემოწმება ერთი უჯრიდან */
  check(x, y) {
    const w = G.w, seen = new Set(), Q = [[x, y]], r = { ok: 0, n: 0, door: 0, light: 0, bed: 0, wall: 1, open: 0, x, y, cells: seen }; if (w.solid(x, y)) return { ...r, why: 'You are standing in a wall' }; seen.add(y * w.w + x);
    while (Q.length) { const [a, b] = Q.pop(); r.n++; if (r.n > 420) { r.open = 1; break; } const d = w.def(a, b), v = w.wallAt(a, b); if (!v || WALLS[v].nat) { if (!PLAT[d.id]) r.wall = 0; } if (d.light && !d.nat) r.light = 1; if (d.bed) { r.bed = 1; const [ox, oy] = w.origin(a, b); r.bx = ox; r.by = oy; } if (d.key === 'door_open') { r.door = 1; }
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = a + i, Y = b + j, k = Y * w.w + X, q = w.def(X, Y); if (X < 1 || Y < 1 || X > w.w - 2 || Y > w.h - 2) { r.open = 1; continue; } if (q.key === 'door' || q.key === 'door_open') { r.door = 1; continue; } if (SOLID[q.id] || seen.has(k)) continue; if (PLAT[q.id] && !w.wallAt(X, Y)) { r.door = 1; continue; } seen.add(k); Q.push([X, Y]); } }
    r.why = r.open ? 'The room is open or too big: close off the floor, ceiling and walls' : r.n < 18 ? 'The room is too small' : !r.wall ? 'The back wall is missing: fill it in with built wall' : !r.door ? 'There is no door' : !r.light ? 'There is no light: add a torch or a candle' : !r.bed ? 'There is no bed' : ''; r.ok = r.why ? 0 : 1; return r;
  },
  scan() { const w = G.w, id = T.bed, L = []; let i = -1; while ((i = w.tile.indexOf(id, i + 1)) >= 0) if ((w.data[i] & 31) === 0) { const x = i % w.w, y = i / w.w | 0, r = this.check(x, y); if (r.ok) { let fy = y; while (!w.floorOk(x, fy + 1) && fy < y + 3) fy++; L.push({ x: x + 1, y: fy, id: i }); } } this.list = L; const m = w.meta; m.homes = L.map(h => ({ x: h.x, y: h.y })); for (const n of G.npcs) if (n.home && !L.some(h => h.id === n.home.id) && n.k !== 'n_bard') { n.home = null; } this.assign(); if (L.length > (this.was || 0) && this.was !== undefined) { UI.msg('The house is ready: someone will move in', 'gold'); Quest.on('house', 'ok', 1); } this.was = L.length; },
  free() { const used = new Set(G.npcs.map(n => n.home?.id)); return this.list.filter(h => !used.has(h.id)); },
  assign() { for (const n of G.npcs) if (!n.home) { const f = this.free(); if (f.length) n.home = f.sort((a, b) => dist(a.x, a.y, n.x / 16, n.y / 16) - dist(b.x, b.y, n.x / 16, n.y / 16))[0]; } },
  /* ახალი მოსახლე, თუ თავისუფალი სახლია და პირობა შესრულდა */
  arrive() { this.scan(); const m = G.w.meta; for (const k in NPCD) { if (m.folk[k] || !NPCD[k].cond?.()) continue; const f = this.free(); if (!f.length) return; const h = f[0]; m.folk[k] = 1; /* კლდის ქალაქში დამალული თამარი აქ გადმოდის */ const q = k === 'n_enamel' ? G.npcs.findIndex(e => e.lost) : -1; if (q >= 0) G.npcs.splice(q, 1); const n = Folk.make(k, h.x * 16 + 8, (h.y + 1) * 16); n.home = h; UI.msg(`${NPCD[k].n} has moved into your village`, 'gold'); sfx('arrive'); Quest.on('folk', k, 1); return; } },
};
