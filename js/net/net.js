'use strict';
/* ონლაინ თამაში, ნაწილი 2: ვინ რას აგებს პასუხს და როგორ მიდის ეს ყველამდე.
   — სამყაროს მასპინძელი ითვლის: მხეცები, ბოსები, სითხე, დრო, ნივთები მიწაზე, დავალებები.
   — თავის გმირს ყველა თვითონ ამოძრავებს და თავისი ზიანიც თავის მანქანაზე ითვლება: დაგვიანება მოძრაობაში არ იგრძნობა.
   — მასპინძლის ამბები (ev) დანომრილია: ვისაც რომელიმე აკლდა, თავიდან მიიღებს. სტუმრის თხოვნები (req) იმავე წესით მიდის უკან.
   — ადგილები და ეფექტები დაუნომრავია: დაკარგულს უახლესი ცვლის.
   რაც ქსელიდან მოდის, ყველაფერი მოწმდება: სხვისი ტექსტი მხოლოდ ტექსტია, რიცხვი მხოლოდ დასაშვები რიცხვი. */
const NMAX = 8, UTF = new TextEncoder(), bytes = o => UTF.encode(typeof o === 'string' ? o : JSON.stringify(o)).length;
/* ორივე მხარეს ერთი და იგივე ვერსია სჭირდება: უჯრები ნომრებით მიდის */
const NVER = '1.' + (hashStr([TILES, WALLS].map(L => L.map(t => t.key).join()).join() + Object.keys(ITEMS).join() + MOBK.join()) >>> 0).toString(36);
const quietly = () => Object.assign(new Error('quiet'), { quiet: 1 }), nap = ms => new Promise(f => setTimeout(f, ms));

const Net = {
  L: null, code: '', key: '', slot: 0, fast: 0, fx: 0, live: 0, opening: 0, now: 0,
  clean() {
    Object.assign(this, { slot: 0, fast: 0, fx: 0, live: 0, tok: 0, tell: 0, lone: 0, odd: false, up: 1, epoch: '', now: performance.now(), heard: performance.now(), leaving: 0, xs: [], xn: 0, boxes: [], ids: 1, guests: new Map(), no: new Map(), seq: 0, next: 1, log: new Map(), dropM: new Map(), mobM: new Map(), snap: {}, chestS: new Map(), timeS: '', whoS: '', bossId: 0, wetL: new Set(),
      j: '', k: 0, ap: 0, hi: 0, inbox: new Map(), in: [], out: [], rq: 0, lid: 0, pend: new Map(), lastT: -1, total: 0, got: [], ready: 0, fell: '', metaD: 0, sizeB: 0 }); Sync.pups.clear(); Sync.gone.clear(); Sync.act0 = null;
  },

  /* ================= მასპინძელი ================= */
  /* again, key: გვერდი თავიდან ჩაიტვირთა და იგივე თამაში იგივე კოდით იხსნება. key-თი სერვერი გვცნობს: კოდი ისევ ჩვენია */
  async host(again, key) {
    if (this.L || this.opening || G.mode !== 'play') return; this.opening = 1; const w = G.w, code = again || Link.code(); key ||= Link.code() + Link.code() + Link.code(); try {
      const L = await Link.open({ host: 1, code, key, again: !!again }, { state: (p, o) => this.hear(p, o), gone: p => this.lost(p), up: v => this.linkUp(v), end: why => this.over(why), net: () => Online.reach() }); if (G.mode !== 'play' || G.w !== w || this.L) { L.close(); throw quietly(); }
      this.clean(); this.L = L; this.code = code; this.key = key; this.epoch = Link.code(); for (const d of G.drops) d.id = 0; for (const m of G.mobs) m.nid = 0; G.net = 1; G.paused = false; this.pulse(1); this.card();
    } finally { this.opening = 0; }
  },
  /* ჩანაწერი გახსნილი თამაშების სიაში */
  card() { if (G.net === 1) this.L.info({ code: this.code, world: String(G.w.meta.name || 'World').slice(0, 28), hero: G.p.name, n: 1 + this.guests.size, day: G.w.meta.day, v: 1 }); },
  hear(peer, o) {
    if (G.net !== 1 || !o || typeof o !== 'object' || typeof o.j !== 'string' || !/^[a-z0-9]{8,20}$/.test(o.j)) return; const j = o.j, no = this.no.get(j), now = performance.now(); if (no) { no.at = now; return; } let g = this.guests.get(j);
    if (!g) {
      if (o.z) return; if (o.v !== NVER) { this.no.set(j, { why: 'version', at: now }); this.tell = 1; return; } /* თვლის, რომ უკვე შიგნითაა, ჩვენ კი აღარ გვახსოვს (დიდხანს არ იყო ან ჩვენი გვერდი ჩაიტვირთა თავიდან): თავიდან უნდა შემოვიდეს */ if (o.r) { this.no.set(j, { why: 'again', at: now }); this.tell = 1; return; } if (this.guests.size >= NMAX - 1) { this.no.set(j, { why: 'full', at: now }); this.tell = 1; return; }
      const used = new Set([...this.guests.values()].map(q => q.slot)); let slot = 1; while (used.has(slot)) slot++; g = { j, slot, rq: 0, k: 0, base: -1, miss: [], ready: 0, mate: null, xn: 0, id: Sync.clean(o.i), data: '', total: 0, want: [], sent: [], st: null }; this.guests.set(j, g); this.pack(g); this.card(); Online.changed();
    } g.peer = peer; g.in = o; g.at = now; g.off = 0;
  },
  lost(peer) { for (const g of this.guests.values()) if (g.peer === peer) g.off = performance.now(); },
  /* ახალი მეგობრისთვის: სამყაროს სურათი ამ წამს. შემდეგი ამბები base+1 ნომრიდან მოჰყვება */
  async pack(g) {
    const w = G.w; if (!this.live) { this.live = 1; w.log = new Set(); w.wet = new Set(); this.meta(1); this.chests(1); this.next = this.seq + 1; } this.flush(); g.base = g.k = this.seq; const raw = Save.pack(w, null); for (const [id, d] of this.dropM) this.ev('d', this.dropOut(d, id)); this.whoS = ''; this.timeS = '';
    const b = await Save.gz(raw); if (!this.guests.has(g.j) || !this.L) return; let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); g.data = btoa(s); g.size = this.L.max - 110; g.total = Math.ceil(g.data.length / g.size); this.tell = 1;
  },
  part(g, say) {
    this.guests.delete(g.j); const m = g.mate; if (m) { m.dead = 1; G.mates = G.mates.filter(q => q !== m); if (say) this.wide(() => UI.msg(`${m.name} left the game`, 'dim')); } for (const d of G.drops) if (d.who === g.slot) { d.who = undefined; this.dropM.delete(d.id); this.ev('D', d.id); d.id = 0; } if (G.pet?.own === g.slot) G.pet.own = 0;
    this.whoS = ''; if (!this.guests.size) { this.live = 0; this.log.clear(); this.dropM.clear(); this.mobM.clear(); for (const d of G.drops) { d.id = 0; if (d.who !== undefined) d.who = undefined; } G.w.log = G.w.wet = null; this.fast = 0; } this.card(); Online.changed();
  },
  kick(slot) { for (const g of this.guests.values()) if (g.slot === slot) { this.no.set(g.j, { why: 'removed', at: 1e15 }); const p = g.peer; this.part(g, 1); setTimeout(() => this.L?.drop(p), 700); } },

  /* ამბავი ყველასთვის: ზუსტად ერთხელ და ამ რიგით სრულდება */
  ev(...e) { if (G.net !== 1 || !this.live) return; const n = ++this.seq, r = { e: [n, ...e], at: -99 }; r.s = bytes(r.e); if (r.s > this.L.max - 160) { console.warn('ძალიან დიდი ამბავი', e[0], r.s); r.e = [n, '-']; r.s = 12; } this.log.set(n, r); },
  /* f-ის შიგნით გაჩენილი ხმა, ეფექტი და შეტყობინება ყველასთან გაისმის */
  wide(f) { const q = this.fx; if (G.net === 1 && this.live) this.fx = 2; try { return f(); } finally { this.fx = q; } },
  gift(p, k, n = 1, lv = 0) { if (p === G.p || !G.mates.includes(p)) { const l = G.p.inv.add(k, n, lv || undefined); if (l) Drops.add(G.p.cx, G.p.cy, k, l, { lv: lv || undefined }); return; } this.ev('g', p.slot, k, n, lv || 0); },
  box(b, box, dmg, m) { if (!this.live || b !== G.boss || b.d.chain) return; const L = b.parts.filter(q => !q.dead), i = m ? L.indexOf(m) : box === b ? -1 : L.indexOf(box), o = i >= 0 ? L[i] : b; if (this.boxes.length < 8) this.boxes.push([i, r1(box.x - o.x), r1(box.y - o.y), r1(box.w), r1(box.h), Math.round(dmg)]); },

  /* ---- რა შეიცვალა ამ ნაბიჯზე ---- */
  cells(f) { const w = G.w, S = w.log; if (!S || !S.size) return; let L = []; for (const i of S) { L.push(i, w.tile[i], w.data[i], w.wall[i]); if (L.length >= 240) { f(L); L = []; } } S.clear(); if (L.length) f(L); },
  flush() { this.cells(L => this.ev('c', 0, 0, L)); },
  dropOut(d, id, by) { const o = [id, d.k, Math.round(d.x), Math.round(d.y), r1(d.vx), r1(d.vy), d.n, d.lv || 0, d.who ?? -1, Math.max(0, d.hold - d.t)]; if (by) o.push(...by); return o; },
  scan() {
    const t = G.tick, w = G.w; this.flush();
    for (const d of G.drops) { if (!d.id) { d.id = this.ids++; d.sn = d.n; this.dropM.set(d.id, d); this.ev('d', this.dropOut(d, d.id, d.by)); d.by = null; } else if (d.n !== d.sn) { d.sn = d.n; this.ev('n', d.id, d.n); } } if (this.dropM.size > G.drops.length) { const S = new Set(G.drops); for (const [id, d] of this.dropM) if (!S.has(d)) { this.dropM.delete(id); this.ev('D', id); } }
    for (const f of G.falls) if (!f.gh && !f.sn) { f.sn = 1; this.ev('f', 0, this.fallOut(f)); }
    const b = G.boss; if (b) { b.nid ||= this.ids++; this.bossId = b.nid; this.bossO = b; } else if (this.bossId) { this.ev('b', this.bossId, this.bossO.dying !== undefined ? 1 : 0); this.bossId = 0; this.bossO = null; }
    if (t % 3 === 0 && this.mobM.size) { const S = new Set(G.mobs); for (const [id, m] of this.mobM) if (m.dead || !S.has(m)) { this.mobM.delete(id); this.ev('x', id); } }
    if (t % 12 === 0) { this.chests(); this.meta(); this.wet(); } if (t % 20 === 0) this.roster(); const m = w.meta, z = JSON.stringify([m.day, r2(Events.rainTo), G.ev, G.ecl ? 1 : 0, this.fast]); if (z !== this.timeS || t % 240 === 0) { this.timeS = z; this.ev('t', Math.round(m.clock * 1e5) / 1e5, m.day, r2(Events.rainTo), G.ev || 0, G.ecl ? 1 : 0, this.fast); }
  },
  roster() { const L = [[0, Sync.ident(G.p)]]; for (const g of this.guests.values()) if (g.mate) L.push([g.slot, g.id]); const z = JSON.stringify(L); if (z !== this.whoS) { this.whoS = z; this.ev('r', L); } },
  SKIP: new Set(['clock', 'day', 'played', 'id', 'tale']), DICT: new Set(['facts', 'found', 'folk', 'boss', 'bossT', 'side']),
  meta(first) { const m = G.w.meta, S = this.snap; for (const k in m) { if (this.SKIP.has(k)) continue; const v = m[k]; if (this.DICT.has(k) && v && typeof v === 'object') { const s = S[k] ??= {}; for (const q in v) { const z = JSON.stringify(v[q]); if (s[q] !== z) { s[q] = z; if (!first) this.ev('o', k, v[q], q); } } } else { const z = JSON.stringify(v) ?? 'null'; if (S[k] !== z) { S[k] = z; if (!first) this.ev('o', k, v ?? null); } } } },
  chestOut: c => [c.items.map(s => s ? s.lv ? [s.k, s.n, s.lv] : [s.k, s.n] : 0), c.coins || 0, c.fresh ? 1 : 0],
  /* ზანდუკები, რომლებსაც ახლა ხელი შეიძლება ახლო: ჩემი ღია და გმირების ახლოს მდგომი */
  chests(first) { const w = G.w, S = this.chestS; if (first) S.clear(); for (const [i, c] of w.chests) { const x = i % w.w * 16, y = (i / w.w | 0) * 16; if (!first && Math.abs(x - G.p.x) > 400) continue; void y; const o = this.chestOut(c), z = JSON.stringify(o); if (S.get(i) !== z) { S.set(i, z); if (!first) this.ev('C', i, o); } } },
  /* სითხე: მხოლოდ ის კვადრატები, რომლებსაც ვინმე ხედავს; დანარჩენი თავის დროს ელოდება */
  wet() { const w = G.w, bw = Math.ceil(w.w / 16), S = w.wet; if (!S || !S.size) return; let n = 0; for (const id of S) { const X = id & 4095, Y = id >> 12, x = X * 256 + 128, y = Y * 256 + 128; if (!G.mates.some(q => Math.abs(q.x - x) < 1000 && Math.abs(q.y - y) < 800)) continue; S.delete(id); this.ev('l', Y * bw + X, Sync.liq(Y * bw + X)); if (++n >= 5) return; } },
  fallOut: f => [Math.round(f.x), Math.round(f.y), f.dir, f.h, f.k, f.s, f.f], fallIn(o) { if (!Array.isArray(o)) return; const k = o[4], S = typeof k === 'string' && k.startsWith('t_') ? own(SPR, k) : null, d = own(T, k); if (d === undefined) return; void S; G.falls.push({ x: num(o[0], 0, 1e6), y: num(o[1], 0, 1e6), a: 0, v: .006, dir: o[2] > 0 ? 1 : -1, h: int(o[3], 1, 60, 6), k, s: int(o[5], 0, 9), f: o[6] ? 1 : 0, leaf: Events.leaf(k), gh: 1, sn: 1 }); },

  /* ---- ისრები, ბურთები, ტალღები ---- */
  SHX: ['delay', 'homeT', 'turn', 'life', 'r', 'z', 'H', 'ice', 'y0', 'g', 'blast', 'acc', 'vmax', 'wall', 'burn', 'tint', 'tr'],
  shotOut(s) { const d = s.d, o = {}; let n = 0; for (const k of this.SHX) { const v = s[k]; if (v === undefined || v === d[k] || (k === 'life' && v === 170) || (k === 'r' && v === 5) || (k === 'z' && v === 1) || (k === 'y0' && v === s.y) || (typeof v === 'number' && !Number.isFinite(v))) continue; o[k] = typeof v === 'number' ? r2(v) : v; n++; } if (s.pierce !== (d.pierce || 0)) { o.pierce = s.pierce; n++; } return [s.nid || 0, s.k, r1(s.x), r1(s.y), r2(s.vx), r2(s.vy), Math.round(s.dmg || 0), s.by || 0, n ? o : 0]; },
  shotIn(a) {
    if (!Array.isArray(a) || !own(SHOT, a[1])) return null; const e = a[8], o = {}; if (e && typeof e === 'object') for (const k of [...this.SHX, 'pierce']) { const v = Object.hasOwn(e, k) ? e[k] : undefined; if (typeof v === 'number') o[k] = clamp(v, -1e5, 1e5); else if (typeof v === 'string' && (k === 'tint' ? /^#[0-9a-f]{6}$/i.test(v) : k === 'tr' && own(TRAIL, v))) o[k] = v; }
    return Shots.add(a[1], num(a[2], -500, 1e6), num(a[3], -500, 1e6), num(a[4], -40, 40), num(a[5], -40, 40), o);
  },
  foeIn(a, who) { const s = this.shotIn(a); if (!s) return; Object.assign(s, { foe: 1, nid: int(a[0], 0, 1e9), dmg: num(a[6], 0, 999), by: typeof a[7] === 'string' ? a[7].slice(0, 30) : 'Enemy', who: who === this.slot ? G.p : G.mates.find(q => q.slot === who) }); },
  ghost(a) { const s = this.shotIn(a); if (s) Object.assign(s, { ghost: 1, gs: 1, hit: new Map(), dmg: 0, kb: 0 }); },
  shots() {
    if (G.net === 1 && !this.live) return; for (const s of G.shots) {
      if (s.foe) { if (G.net === 1 && !s.nid) { s.nid = this.ids++; if (s.turn ?? s.d.turn) s.who = heroNear(s.x, s.y); this.ev('S', this.shotOut(s), s.who?.slot || 0); } } else if (s.mine && !s.gs) { s.gs = 1; if (s.nid) { this.cut(s); s.nid = 0; } const o = this.shotOut(s); if (G.net === 1) this.ev('G', 0, o); else this.req('G', o); }
    }
  },
  /* მტრის ჭურვი გაქრა: ხმალმა გაჭრა ან ფარმა აირეკლა */
  cut(s) { const id = s.nid; s.nid = 0; if (G.net === 1) this.ev('X', id); else this.req('X', id); }, uncut(id) { for (const s of G.shots) if (s.nid === id) { s.nid = 0; s.life = 0; } },

  /* ================= სტუმარი ================= */
  /* me: { name, look } ან სხვა სამყაროს გმირი. აბრუნებს [სამყარო, გმირი] */
  async join(code, step, me) {
    this.stop(); this.clean(); const tok = this.joining = {}, on = () => { if (this.joining !== tok) throw quietly(); }; step('Looking for your friend’s game', .05); const c = $('[data-act="o-cancel"]'); if (c) c.hidden = false;
    const cb = { cast: o => { if (this.in.length < 4000) this.in.push(o); }, up: v => this.linkUp(v), end: why => { this.fell = why; if (this.ready) this.over(why); }, note: q => { if (this.joining === tok && !this.L) Online.wait(step, code, q); } }, open = Link.open({ code }, cb); open.then(l => { if (this.joining !== tok) l.close(); }, () => 0); const L = await Promise.race([open, new Promise((ok, no) => { this.abort = () => { cb.off = 1; cb.quit?.(); no(quietly()); }; })]); on(); this.L = L; this.code = code; this.j = Link.code() + Link.code() + Link.code(); const id = Sync.ident({ name: me.name, look: me.look || { skin: 0, hair: 0, style: 0, top: 0 }, eq: {}, st: { luck: 0 } });
    let t0 = performance.now(), n = -1, sent = 0; step('Waiting for the host', .1); for (let q = 0; ; q++) {
      await nap(q ? 14 : 0); on(); L.poll(); this.recv(); if (this.fell) throw new Error(this.fell); const now = performance.now(), want = []; if (this.total) { let have = 0; for (let i = 0; i < this.total; i++) if (this.got[i]) have++; else if (want.length < 60) want.push(i); if (have !== n) { n = have; t0 = now; step('Receiving the world', .12 + .7 * have / this.total); } if (have === this.total) break; } /* გზა გაწყდა: კავშირი მას თვითონ ეძებს და თავისი დრო აქვს (js/net/far.js) */ if (L.via === 0) t0 = now; if (now - t0 > 30000) throw new Error('noanswer'); if (now - sent > 105) { sent = now; const S = { v: NVER, j: this.j, k: this.k, i: id }, m = this.missing(); if (want.length) S.w = want; if (m.length) S.m = m; L.state(S); }
    }
    step('Opening the world', .86); const s = atob(this.got.join('')), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); this.got = []; const { w } = Save.unpack(await Save.un(b)); on(); const old = w.meta.id && await Save.guestOf(w.meta.id); on(); G.net = 2; w.meta.found ??= {}; return [w, { ...(old || me), name: me.name, look: me.look }];
  },
  entered() {
    const w = G.w, p = G.p; this.ready = 1; this.heard = this.now = performance.now(); this.lastT = -1; w.still = 1; w.act.length = 0; w.fallq.length = 0; w.log = new Set(); if (Phys.hitX(w, p.x, p.y, p.w, p.h)) p.goto(w.meta.spawnX + 3, w.meta.py - 1); this.pulse(1); Online.changed(); UI.quest();
  },
  /* თხოვნა მასპინძელს: იგზავნება, სანამ პასუხი არ დადასტურდება */
  req(type, ...a) { if (G.net !== 2 || !this.L) return 0; const q = [++this.rq, type, ...a]; this.out.push({ q, s: bytes(q) + 1, sent: 0 }); return this.rq; },
  quest(ev, k, n) { const l = this.out[this.out.length - 1]; if (l && !l.sent && l.q[1] === 'q' && l.q[2] === ev && l.q[3] === (k || '')) { l.q[4] += n; l.s = bytes(l.q) + 1; } else this.req('q', ev, k || '', n); },
  hit(m, v, o) {
    const M = m.main || m; if (!M.nid) return; this.req('h', M.nid, m === M ? -1 : M.parts.indexOf(m), v, r1(o.kx || 0), o.burn || 0, o.g || 0); M.hp -= v; M.hold = G.tick + 45; if (m !== M && m.hp !== undefined) m.hp -= v; if (o.kx && !M.boss) { const k = 1 - (m.d.kbr || 0); m.vx = o.kx * k; if (m.d.fly) m.vy *= .5; else m.vy = Math.min(m.vy, -Math.abs(o.kx) * .55 * k); }
  },
  take(d) { d.ask = G.tick; this.req('t', d.id, d.n); },
  scanC() {
    this.cells(L => { const n = this.req('c', L); for (let q = 0; q < L.length; q += 4) this.pend.set(L[q], n); }); let N = null; for (const d of G.drops) if (!d.id && !d.lid) { d.lid = ++this.lid; (N ??= []).push([d.lid, d.k, Math.round(d.x), Math.round(d.y), r1(d.vx), r1(d.vy), d.n, d.lv || 0, d.hold]); if (N.length > 15) { this.req('d', N); N = null; } } if (N) this.req('d', N);
    for (const f of G.falls) if (!f.gh && !f.sn) { f.sn = 1; this.req('f', this.fallOut(f)); } if (G.tick % 10 === 0) this.myChestOut();
  },
  myChest() { const v = UI.view; return v && v.k === 'chest' ? v.o.oy * G.w.w + v.o.ox : -1; },
  myChestOut() { const w = G.w; for (const i of new Set([this.myChest(), this.lastC ?? -1])) { const c = w.chests.get(i); if (!c) continue; const o = this.chestOut(c), z = JSON.stringify(o); if (this.chestS.get(i) !== z) { this.chestS.set(i, z); this.req('C', i, o); } } this.lastC = this.myChest(); },
  missing() { const r = []; for (let n = this.k + 1; n <= this.hi && r.length < 40; n++) if (!this.inbox.has(n)) r.push(n); return r; },

  /* ================= ყოველი ნაბიჯი ================= */
  tick(p) {
    if (!this.L) return; { /* ტელეფონმა ჩვენი გვერდი გააჩერა: სხვები ამ დროს არ გვიღალატებდნენ */ const now = performance.now(), gap = now - this.now; this.now = now; if (gap > 2500) { this.heard += gap; for (const g of this.guests.values()) { g.at += gap; if (g.off) g.off += gap; } } } this.L.poll(); if (!this.L) return; this.recv(); if (!this.L || G.mode !== 'play') return; if (G.net === 2 && this.now - this.heard > (this.L.wait || 26000)) { this.over('lost'); return; }
    this.fx = this.live || G.net === 2 ? 1 : 0; p.tick(Input.poll()); this.fx = 0; if (G.mode !== 'play' || !G.net) return; const v = UI.view, n = v && ['talk', 'shop', 'smith'].includes(v.k) ? v.o.n : null; if (n) { n.talk = 40; if (G.net === 2 && G.tick % 20 === 0) this.req('n', NPCK.indexOf(n.k)); }
    if (G.net === 1) this.hostTick(); else this.guestTick(p); for (const q of G.mates) q.go(); if (G.net === 1) { if (this.live) this.scan(); this.sendH(); } else { this.scanC(); this.sendC(); }
  },
  hostTick() {
    const M = G.mates, on = this.live ? 2 : 0, sh = G.shake; this.fast = (G.sleep || G.p.dead) && M.every(q => q.dead || q.asleep) && (G.sleep || M.some(q => q.asleep)) ? 1 : 0; this.fx = on; Mobs.step(); G.tgt = null; Mobs.spawnTick(); this.boxes = []; Bosses.step(); G.tgt = null; this.fx = 0; if (on && G.shake > sh + 1.5) { const b = G.boss || G.p; this.rec([0, 'q', Math.round(G.shake), Math.round(b.cx), Math.round(b.cy)], b.cx, b.cy, 1); }
    this.shots(); Shots.step(); this.fx = on; Folk.step(); Pet.step(); this.fx = 0; Drops.step(); FX.step(); this.fx = on; Events.step(); this.fx = 0;
  },
  guestTick(p) {
    const w = G.w; w.act.length = 0; w.fallq.length = 0; for (let i = G.mobs.length - 1; i >= 0; i--) { const m = G.mobs[i]; if (!m || m.main) continue; if (m.boss) Sync.bossStep(m, p, w); else { Sync.mobStep(m, p, w); if (G.tick - m.seen > 150) Sync.drop(m.nid); } }
    for (const n of G.npcs) Sync.npcStep(n); Sync.petStep(); Mobs.spawnTick(); this.shots(); Shots.step(); Drops.step(); FX.step(); Events.step();
  },

  /* ================= გაგზავნა ================= */
  cast(P) { this.tok--; this.L.cast(P); },
  sendH() {
    const L = this.L, t = G.tick; this.tok = Math.min(L.burst, this.tok + L.rate / 60); if (!this.guests.size && !this.no.size) return; if (this.log.size && t % 30 === 0) { let lo = this.seq; for (const g of this.guests.values()) { if (this.log.size > 9000 && g.k < this.seq - 8000) { this.no.set(g.j, { why: 'behind', at: this.now }); this.part(g, 0); continue; } lo = Math.min(lo, g.k); } for (const n of this.log.keys()) { if (n > lo) break; this.log.delete(n); } }
    if (L.solo) { this.solo(); return; } /* სანამ სამყარო მეგობართან მიდის და ჯერ არავინ თამაშობს, ადგილი მის ნაწილებს რჩება; ახალი პასუხი (tell) კი მაშინვე მიდის */ if (this.tok >= 1 && (this.tell || t % (G.mates.length ? L.every : L.every * 4) === 0)) { this.tell = 0; this.packet(1); } let n = 0; while (this.tok >= 6 && !L.busy && n++ < 3) if (this.due()) this.packet(0); else if (!this.chunk()) break;
  },
  /* ერთი პაკეტი ერთ ჯერზე: შემდეგი წინას მხოლოდ მაშინ ცვლის, როცა მართლა საჭიროა, თორემ სტუმარი ვერ მოასწრებს წაკითხვას */
  solo() { const dt = this.now - this.lone, play = G.mates.length; if (dt < 46) return; if (play && (this.odd = !this.odd)) this.packet(1); else if (this.due()) this.packet(0); else if (!this.chunk()) { if (dt < (play ? 90 : 240)) { this.odd = false; return; } this.packet(1); } this.lone = this.now; },
  due() { if (this.next <= this.seq) return 1; for (const g of this.guests.values()) for (const n of g.miss) { const r = this.log.get(n); if (r && G.tick - r.at > 22) return 1; } return 0; },
  chunk() { for (const g of this.guests.values()) { if (!g.total || g.ready) continue; for (const i of g.want) if (i >= 0 && i < g.total && G.tick - (g.sent[i] ?? -999) > (this.L.solo ? 30 : 60)) { g.sent[i] = G.tick; this.cast({ g: this.epoch, w: [g.j, i, g.data.slice(i * g.size, (i + 1) * g.size)] }); return 1; } } return 0; },
  packet(main) {
    const t = G.tick, P = { g: this.epoch, t, a: [] }, O = []; for (const g of this.guests.values()) { P.a.push([g.slot, g.rq]); if (!g.ready && g.total) O.push([g.j, g.slot, g.base, g.total]); } for (const [j, r] of this.no) { if (this.now - r.at > 20000 && r.at < 1e14) this.no.delete(j); else if (main) O.push([j, -1, r.why]); } if (O.length) P.o = O; let room = this.L.max - bytes(P) - 40; const E = []; let full = 0;
    const put = r => { if (r.s + 1 > room) { full = 1; return 0; } E.push(r.e); room -= r.s + 1; r.at = t; return 1; }; while (this.next <= this.seq) { const r = this.log.get(this.next); if (r && !put(r)) break; this.next++; } for (const g of this.guests.values()) for (const n of g.miss) { const r = this.log.get(n); if (r && t - r.at > 22 && !put(r)) break; } if (E.length) P.e = E; P.n = this.next - 1;
    if (main && !full && this.live && G.mates.length) {
      const add = (k, v) => { const s = bytes(v) + 6; if (s > room) return 0; P[k] = v; room -= s; return 1; }; const H = [[0, Sync.hero(G.p, this.myChest())]]; for (const g of this.guests.values()) if (g.mate && g.st) H.push([g.slot, g.st]); add('h', H); if (G.boss && G.boss.nid) add('b', Sync.boss(G.boss, this.boxes)); if (G.pet) add('p', Sync.pet());
      const near = G.npcs.some(n => G.mates.some(q => Math.abs(q.x - n.x) < 700 && Math.abs(q.y - n.y) < 500)), R = this.L.every; if (t % (near ? R * 3 : R * 20) === 0) add('N', G.npcs.map(n => Sync.npc(n))); const X = []; let xr = Math.min(900, room - 200); for (const x of this.xs) { const s = bytes(x) + 1; if (s > xr) break; xr -= s; X.push(x); } this.xs = []; if (X.length) add('x', X); const m = this.mobsOut(room - 8); if (m.length) P.m = m;
    } this.cast(P);
  },
  /* მხეცები, რომლებსაც ვინმე ხედავს; თუ ყველა ერთ პაკეტში ვერ ეტევა, უფრო ძველი ამბავი წინ მიდის */
  mobsOut(room) {
    const t = G.tick, L = [], out = []; for (const m of G.mobs) { if (m.main || m.boss || m.dead) continue; let near = 1e9; for (const q of G.mates) near = Math.min(near, Math.max(Math.abs(m.x - q.x) * .7, Math.abs(m.y - q.y))); if (near > 850) continue; m.nid ||= this.ids++; const s = Sync.mob(m), z = JSON.stringify(s), age = t - (m.sT ?? -999); if (z === m.sZ && age < 40) continue; L.push([age * (near < 480 ? 2 : 1), m, s, z]); }
    L.sort((a, b) => b[0] - a[0]); for (const [, m, s, z] of L) { if (z.length + 1 > room) continue; room -= z.length + 1; m.sZ = z; m.sT = t; this.mobM.set(m.nid, m); out.push(s); } return out;
  },
  sendC() {
    const L = this.L; if (G.tick % L.every && !this.leaving) return; const S = { v: NVER, j: this.j, r: 1, k: this.k, i: Sync.ident(G.p), s: Sync.hero(G.p, this.myChest()) }, m = this.missing(); if (m.length) S.m = m; if (this.leaving) S.z = 1; let room = L.max - bytes(S) - 30; const Q = [], X = []; for (const r of this.out) { if (r.s > room) break; Q.push(r.q); r.sent = 1; room -= r.s; } if (Q.length) S.q = Q; let xr = Math.min(600, room - 10); for (const x of this.xs) { const s = bytes(x.a) + 1; if (s > xr) break; xr -= s; X.push(x.a); x.c--; } if (X.length) S.x = X; this.xs = this.xs.filter(x => x.c > 0).slice(-20); L.state(S);
  },

  /* ================= მიღება ================= */
  recv() {
    if (G.net === 1) { for (const g of [...this.guests.values()]) { const o = g.in; g.in = null; if (o) this.fromGuest(g, o); if ((g.off && this.now - g.off > 9000) || this.now - g.at > 24000 || (g.bye && this.now - g.at > 60)) this.part(g, 1); } return; }
    const Q = this.in; this.in = []; if (Q.length) this.heard = performance.now(); let S = null; const X = []; for (const P of Q) {
      if (!P || typeof P !== 'object') continue; if (Array.isArray(P.o)) for (const o of P.o) if (Array.isArray(o) && o[0] === this.j) { if (o[1] < 0) { this.fell = String(o[2]).slice(0, 12); if (this.ready) { this.over(this.fell); return; } } else if (!this.epoch && typeof P.g === 'string') { this.epoch = P.g; this.slot = int(o[1], 1, 7, 1); this.k = this.ap = this.hi = int(o[2], 0, 1e12); this.total = int(o[3], 1, 9000, 1); } }
      if (!this.epoch || P.g !== this.epoch) continue; if (Array.isArray(P.w)) { const [j, i, s] = P.w; if (j === this.j && Number.isInteger(i) && i >= 0 && i < this.total && typeof s === 'string') this.got[i] = s; continue; } if (Array.isArray(P.a)) for (const a of P.a) if (Array.isArray(a) && a[0] === this.slot) while (this.out.length && this.out[0].q[0] <= a[1]) this.out.shift();
      if (Array.isArray(P.e)) for (const e of P.e) if (Array.isArray(e) && Number.isInteger(e[0]) && e[0] > this.k) this.inbox.set(e[0], e); if (Number.isInteger(P.n)) this.hi = Math.max(this.hi, P.n); if (P.t > this.lastT && P.h) { S = P; this.lastT = P.t; this.mobsIn(P); } if (Array.isArray(P.x)) X.push(...P.x);
    }
    while (this.inbox.has(this.k + 1)) this.k++; if (!this.ready) return; while (this.ap < this.k) { const e = this.inbox.get(++this.ap); this.inbox.delete(this.ap); try { this.apply(e); } catch (x) { console.error(x); } if (!this.L) return; }
    if (this.metaD) { this.metaD = 0; UI.quest(); UI.dirty = 1; } if (S) this.world(S); for (const x of X) if (Array.isArray(x) && x[0] !== this.slot) this.play(x);
  },
  /* ადგილები უახლესი პაკეტიდან; მხეცები კი ყველა პაკეტიდან, რადგან თითოში შეიძლება სხვადასხვა იყოს */
  mobsIn(P) { if (this.ready && Array.isArray(P.m)) for (const s of P.m) Sync.mobIn(s); },
  world(P) { for (const h of P.h) if (Array.isArray(h) && h[0] !== this.slot) G.mates.find(q => q.slot === h[0])?.load(h[1]); if (P.b) Sync.bossIn(P.b); if (Array.isArray(P.N)) Sync.npcs(P.N); Sync.petIn(P.p); },

  /* ---- მასპინძელი კითხულობს სტუმრის მდგომარეობას ---- */
  fromGuest(g, o) {
    g.miss = Array.isArray(o.m) ? o.m.filter(Number.isInteger).slice(0, 40) : []; if (Number.isInteger(o.k)) g.k = clamp(o.k, g.base, this.seq); if (Array.isArray(o.w)) g.want = o.w.filter(Number.isInteger).slice(0, 80); g.id = Sync.clean(o.i); if (!o.r) return;
    if (!g.ready) { g.ready = 1; g.data = ''; g.mate = new Mate(g.slot, g.id); g.mate.load(o.s); G.mates.push(g.mate); this.whoS = ''; this.roster(); this.wide(() => { UI.msg(`${g.mate.name} joined the game`, 'gold'); sfx('quest'); }); Online.changed(); } const m = g.mate; m.set(g.id); if (Array.isArray(o.s) && JSON.stringify(o.s).length < 420) { m.load(o.s); g.st = o.s; }
    if (Array.isArray(o.q)) for (const q of o.q) { if (!Array.isArray(q) || q[0] <= g.rq) continue; if (q[0] !== g.rq + 1) break; g.rq++; const f = this.fx; this.fx = 2; try { this.asked(g, m, q); } catch (x) { console.error(x); } finally { this.fx = f; } } if (Array.isArray(o.x)) for (const x of o.x.slice(0, 24)) { if (!Array.isArray(x) || !(x[0] > g.xn)) continue; g.xn = x[0]; const y = [g.slot, ...x.slice(1)]; this.play(y); if (G.mates.length > 1 && this.xs.length < 40) this.xs.push(y); } if (o.z) g.bye = 1;
  },
  okCells(L) { const w = G.w, n = w.w * w.h, r = []; if (Array.isArray(L)) for (let q = 0; q + 3 < L.length && q < 960; q += 4) { const [i, t, d, v] = [L[q], L[q + 1], L[q + 2], L[q + 3]]; if (Number.isInteger(i) && i >= 0 && i < n && TILES[t] && WALLS[v] && Number.isInteger(d) && d >= 0 && d < 256) r.push(i, t, d, v); } return r; },
  asked(g, m, q) {
    const w = G.w, near = (x, y, r = 1500) => Math.abs(num(x, -1e6, 1e6, 1e6) - m.cx) < r && Math.abs(num(y, -1e6, 1e6, 1e6) - m.cy) < r, a = q[2]; switch (q[1]) {
      case 'c': { this.flush(); const ok = [], bad = [], L = this.okCells(a); for (let i = 0; i < L.length; i += 4) { const c = L[i], o = TILES[w.tile[c]], far = !near(c % w.w * 16, (c / w.w | 0) * 16); if (far || (o.tier > 90 && o.key !== 'gate' && o.key !== 'cage' && L[i + 1] !== o.id)) bad.push(c, w.tile[c], w.data[c], w.wall[c]); else ok.push(L[i], L[i + 1], L[i + 2], L[i + 3]); } w.raw(ok, 1); this.flush(); if (ok.length) this.ev('c', g.slot, q[0], ok); if (bad.length) this.ev('c', g.slot, q[0], bad, 1); Houses.dirty = 60; this.unstick(ok); break; }
      case 'h': { const M = this.mobM.get(a) || (G.boss?.nid === a ? G.boss : null); if (!M || M.dead || M.dying) break; const t = q[3] >= 0 ? M.parts?.filter(p => !p.dead)[q[3]] : M; if (!t || t.dead || t.hidden || t.pass || t.safe || M.shield > 0) break; M.flash = t.flash = 7; t.hurtT = G.tick; if (q[7]) t.guardHit = (t.guardHit || 0) + 1; Combat.apply(t, int(q[4], 1, 9999, 1), { kx: num(q[5], -20, 20), burn: num(q[6], 0, 600), who: m }); break; }
      case 's': { const M = this.mobM.get(a); if (M && !M.boss) { M.stun = Math.max(M.stun, 40); M.vx = q[3] > 0 ? 4 : -4; M.vy = -2; M.at = 0; } break; }
      case 'z': { const M = this.mobM.get(a); if (M && !M.stolen) { M.stolen = int(q[3], 0, 1e6); M.flee = 700; } break; } case 'w': { const M = this.mobM.get(a); if (M) { M.shear = w.meta.day; M.keep = 1; } break; }
      case 'b': if (own(MOBS, a) && near(q[3], q[4]) && G.mobs.length < 140 && G.mobs.filter(M => !M.main && Math.abs(M.x - m.x) < 1200 && Math.abs(M.y - m.y) < 900).length < 34) Mobs.make(a, q[3], q[4], q[5] >= 0 ? { fr: int(q[5], 0, 9) } : {}); break;
      case 'd': for (const d of Array.isArray(a) ? a.slice(0, 20) : []) { if (!Array.isArray(d) || !near(d[2], d[3])) continue; const k = d[1], it = own(ITEMS, k); if (!it && !['coin', 'seed', 'dewdrop'].includes(k)) continue; if (G.drops.length > 260) G.drops.shift(); G.drops.push({ x: d[2], y: d[3], w: 10, h: 10, vx: num(d[4], -12, 12), vy: num(d[5], -12, 12), k, n: int(d[6], 1, it ? it.stack || 9999 : 1e6, 1), lv: it && d[7] > 0 ? int(d[7], 1, 20) : undefined, t: 0, hold: num(d[8], 0, 200, 14), ph: rand(TAU), by: [g.slot, d[0]] }); } break;
      case 't': { const d = this.dropM.get(a), i = d ? G.drops.indexOf(d) : -1; if (i < 0 || (d.who !== undefined && d.who !== g.slot)) break; const n = Math.min(d.n, int(q[3], 1, 1e6, 1)); this.gift(m, d.k, n, d.lv); if ((d.n -= n) <= 0) G.drops.splice(i, 1); break; }
      case 'X': this.uncut(a); this.ev('X', a); break; case 'G': this.ev('G', g.slot, a); this.ghost(a); break; case 'f': this.ev('f', g.slot, a); this.fallIn(a); break; case 'C': if (this.chestIn(a, q[3])) this.ev('C', a, this.chestOut(w.chests.get(a))); break;
      case 'q': { const k = typeof q[3] === 'string' && /^[\w*]{0,40}$/.test(q[3]) ? q[3] : null, M = w.meta; if (k === null || typeof a !== 'string' || !/^[a-z]{2,8}$/.test(a)) break; if ((a === 'place' || a === 'visit') && (own(PLACEN, k) || k === 'pup')) M.found[k] = 1; if (a === 'gate') M.gateOpen = 1; if (a === 'talk') { const n = G.npcs.find(x => x.k === k); if (n) { n.talk = 60; if (k === 'n_bard') { M.met = 1; n.news = 0; } if (n.lost) M.found.tamar = 1; } } Quest.on(a, k, int(q[4], 1, 9999, 1)); break; }
      case 'B': { const item = own(ITEMS, q[3]) ? q[3] : null; if (!own(BOSS, a) || G.boss || Bosses.wait || G.won === 1 || m.dead) { if (item) this.gift(m, item); this.ev('M', 'A boss fight is already under way', 'bad', g.slot); break; } Bosses.start(a, item, m); break; }
      case 'p': if (a > 0) { w.meta.pet = { on: 1 }; Pet.make(num(a, 0, 1e6), num(q[3], 0, 1e6)).own = g.slot; } else Pet.toggle(m); break; case 'n': { const n = G.npcs.find(x => x.k === NPCK[a]); if (n) n.talk = 40; break; } case 'W': if (Number.isInteger(a) && a >= 0 && a < 7 && !w.meta.wings[a]) UI.wingOn(a); break; case 'T': this.said(g.slot, a); break; default: break;
    }
  },
  chestIn(i, o) {
    const w = G.w, c = Number.isInteger(i) ? w.chests.get(i) : null; if (!c || !Array.isArray(o) || !Array.isArray(o[0])) return 0; for (let q = 0; q < 24; q++) { const s = o[0][q], it = Array.isArray(s) ? own(ITEMS, s[0]) : null; c.items[q] = it ? { k: s[0], n: int(s[1], 1, it.stack || 9999, 1), ...(s[2] > 0 ? { lv: int(s[2], 1, 20) } : 0) } : null; } c.coins = int(o[1], 0, 1e7); c.fresh = o[2] ? 1 : 0; this.chestS.set(i, JSON.stringify(this.chestOut(c))); if (UI.view?.c === c) UI.dirty = 1; return 1;
  },
  /* ბლოკი ჩემს გმირზე დაიდგა: ზემოთ ამოიწიე */
  unstick(L) { const w = G.w, p = G.p; if (!p || p.dead || !L.length) return; for (let q = 0; q < L.length; q += 4) { if (!SOLID[L[q + 1]]) continue; const x = L[q] % w.w * 16, y = (L[q] / w.w | 0) * 16; if (x + 16 <= p.x || x >= p.x + p.w || y + 16 <= p.y || y >= p.y + p.h) continue; for (let i = 0; i < 4 && Phys.hitX(w, p.x, p.y, p.w, p.h); i++) p.y = Math.floor((p.y + p.h - .01) / 16) * 16 - p.h; return; } },
  said(slot, t) { if (typeof t !== 'string') return; t = t.replace(NAMEBAD, ' ').trim().slice(0, 120); if (!t) return; this.ev('T', slot, t); Online.said(slot, t); },
  chat(t) { if (G.net === 2) this.req('T', String(t).slice(0, 120)); else if (G.net === 1) this.said(0, String(t)); },

  /* ---- სტუმარი ასრულებს მასპინძლის ამბავს ---- */
  apply(e) {
    const w = G.w, p = G.p, m = w.meta, [, k, a, b, c, d] = e; switch (k) {
      case 'c': { const me = a === this.slot, L = this.okCells(c), r = []; for (let q = 0; q < L.length; q += 4) { const i = L[q], n = this.pend.get(i); /* ახლახან შევცვალე და ჯერ არც გამიგზავნია: ჩემი უახლესია */ if (w.log?.has(i)) continue; if (n !== undefined) { if (!me || n > b) continue; this.pend.delete(i); } r.push(L[q], L[q + 1], L[q + 2], L[q + 3]); } w.raw(r, 0); this.unstick(r); void d; break; }
      case 'l': Sync.liqIn(a, b); break; case 'x': Sync.kill(a); break; case 'b': { const B = G.boss; if (B && B.nid === a) { if (b) { G.stat.bosses = (G.stat.bosses || 0) + 1; if (dist(B.cx, B.cy, p.cx, p.cy) < 1500) { UI.flash('#fff4cc', .8); G.shake = 18; } } Sync.gone.add(a); Sync.bossOut(a); } break; }
      case 'd': { if (!Array.isArray(a)) break; const [id, key, x, y, vx, vy, n, lv, who, hold, slot, lid] = a, it = own(ITEMS, key); if (!it && !['coin', 'seed', 'dewdrop'].includes(key)) break; let D = this.dropM.get(id); if (!D && slot === this.slot) D = G.drops.find(q => q.lid === lid && !q.id); if (!D) { D = { x: num(x, -99, 1e6), y: num(y, -99, 1e6), w: 10, h: 10, vx: num(vx, -12, 12), vy: num(vy, -12, 12), t: 0, ph: rand(TAU) }; G.drops.push(D); } Object.assign(D, { id, k: key, n: int(n, 1, 1e7, 1), lv: lv > 0 ? int(lv, 1, 20) : undefined, who: who >= 0 ? who : undefined, hold: D.t + num(hold, 0, 400) }); this.dropM.set(id, D); break; }
      case 'n': { const D = this.dropM.get(a); if (D) { D.n = int(b, 1, 1e7, 1); D.ask = 0; } break; } case 'D': { const D = this.dropM.get(a); this.dropM.delete(a); const i = D ? G.drops.indexOf(D) : -1; if (i >= 0) G.drops.splice(i, 1); break; }
      case 'g': { if (a !== this.slot || (!own(ITEMS, b) && !['coin', 'seed', 'dewdrop'].includes(b))) break; const lv = d > 0 ? int(d, 1, 20) : undefined, l = Drops.got({ k: b, n: int(c, 1, 1e7, 1), lv, x: p.cx, y: p.cy }); if (l) Drops.add(p.cx, p.cy, b, l, { lv, hold: 90 }); break; }
      case 'S': this.foeIn(a, b); break; case 'X': this.uncut(a); break; case 'G': if (a !== this.slot) this.ghost(b); break; case 'f': if (a !== this.slot) this.fallIn(b); break; case 'C': if (UI.view?.k !== 'chest' || this.myChest() !== a) this.chestIn(a, b); break;
      case 'o': if (typeof a !== 'string' || !/^[a-zA-Z]\w{0,14}$/.test(a) || a === 'constructor' || this.SKIP.has(a)) break; if (d === undefined && c === undefined) m[a] = b; else if (typeof c === 'string' && /^[\w:*,-]{1,50}$/.test(c) && c !== '__proto__') { if (!m[a] || typeof m[a] !== 'object') m[a] = {}; m[a][c] = b; } if (a === 'wings') p.calc(); this.metaD = 1; break;
      case 't': { const day = int(b, 0, 1e6); if (Math.abs(num(a, 0, 1) - m.clock) > .0006 || day !== m.day) m.clock = num(a, 0, .99999); if (day !== m.day) { m.day = day; G.dawnSave = 1; } Events.rainTo = num(c, 0, 1); G.ev = e[5] === 'kudi' ? 'kudi' : null; G.ecl = e[6] ? 1 : 0; this.fast = e[7] ? 1 : 0; break; }
      case 'M': if (typeof a === 'string' && (d === undefined && typeof c !== 'number' || c === this.slot)) UI.msg(a.slice(0, 160), ['gold', 'bad', 'dim', 'mana'].includes(b) ? b : ''); break; case 'k': if (a === this.slot && own(MOBS, b)) { G.kills[b] = (G.kills[b] || 0) + 1; G.stat.kills = (G.stat.kills || 0) + 1; } break; case 'Q': { const q = (a ? SIDEQ : MAINQ)[b]; if (q) Quest.done(q, a); break; } case 'W': if (Number.isInteger(a) && a >= 0 && a < 7) UI.wingOn(a); break;
      case 'r': { const L = Array.isArray(a) ? a : [], S = new Set([this.slot]); for (const q of L) { if (!Array.isArray(q) || !Number.isInteger(q[0]) || q[0] < 0 || q[0] > 7 || S.has(q[0])) continue; S.add(q[0]); const id = Sync.clean(q[1]), M = G.mates.find(x => x.slot === q[0]); if (M) M.set(id); else G.mates.push(new Mate(q[0], id)); } for (const M of G.mates) if (!S.has(M.slot)) M.dead = 1; G.mates = G.mates.filter(M => S.has(M.slot)); Online.changed(); break; }
      case 'T': if (typeof b === 'string') Online.said(int(a, 0, 7), b.replace(NAMEBAD, ' ').trim().slice(0, 120)); break; case 'Z': this.over('left'); break; default: break;
    }
  },

  /* ================= ხმა და ეფექტები, რომლებსაც სხვებიც ხედავენ ================= */
  pal(c) { if (Array.isArray(c)) { for (const k in C) if (C[k] === c) return k; return c.slice(0, 4).map(v => v >>> 0); } return typeof c === 'number' ? c >>> 0 : 0; }, unpal(c) { return typeof c === 'string' ? own(C, c) || WHITE : Array.isArray(c) ? c.filter(v => typeof v === 'number').slice(0, 4) : typeof c === 'number' && c ? c >>> 0 : undefined; },
  rec(a, x, y, all) { if (!all && x !== undefined && !G.mates.some(q => Math.abs(q.cx - x) < 900 && Math.abs(q.cy - y) < 650)) return; if (G.net === 1) { if (this.xs.length < 40) this.xs.push(a); } else if (this.xs.length < 40) { a[0] = ++this.xn; this.xs.push({ a, c: 2 }); } },
  play(x) {
    const X = num(x[3], -999, 1e6), Y = num(x[4], -999, 1e6), f = this.fx; this.fx = 0; try {
      switch (x[1]) {
        case 's': if (typeof x[2] === 'string' && x[2].length < 24) { if (x[3] === undefined) Snd.play(x[2]); else Snd.play(x[2], X, Y, num(x[5], 0, 1, 1)); } break; case 'q': if (dist(X, Y, G.p.cx, G.p.cy) < 760) G.shake = Math.max(G.shake, num(x[2], 0, 20)); break; case 'p': FX.puff(X, Y, int(x[2], 1, 30, 4), this.unpal(x[5]) || undefined); break; case 'r': FX.ring(X, Y, num(x[2], 1, 400, 40), num(x[5], 0, 4294967295, WHITE), num(x[6], 1, 120, 16)); break;
        case 'd': if (TILES[x[2]]) FX.dust(int(x[3], 0, 1e5), int(x[4], 0, 1e5), TILES[x[2]], int(x[5], 1, 30, 7)); break; case 't': if (typeof x[2] === 'string') FX.text(X, Y, x[2].slice(0, 40), typeof x[5] === 'string' && /^#[0-9a-f]{6}$/i.test(x[5]) ? x[5] : '#ffffff', x[6] ? 1 : 0); break;
        case 'b': { const o = { c: this.unpal(x[5]) }, e = x[6]; if (e && typeof e === 'object') for (const k of ['v', 'v0', 'a', 'sp', 'g', 'life', 'z', 'col', 'vx', 'vy', 'r', 'e', 'vr']) if (typeof e[k] === 'number') o[k] = clamp(e[k], -1e6, 5e9); if (o.c === undefined) delete o.c; FX.burst(X, Y, int(x[2], 1, 70, 6), o); break; } default: break;
      }
    } finally { this.fx = f; }
  },

  /* ================= კავშირის ბოლო ================= */
  linkUp(v) { this.up = v; if (v) this.heard = performance.now(); Online.changed(); },
  over(why) { if (!this.L) return; const net = G.net; if (net === 1) { this.stop(); UI.msg('The connection was lost. You are playing alone now', 'bad'); Online.changed(); return; } this.stop(1); Online.over(why); },
  /* კარგი დამშვიდობება: ფრთები სამყაროში რჩება, ბოლო პაკეტი მიდის */
  async bye() {
    const p = G.p; if (!this.L) return; if (G.net === 2 && p) { for (let i = 1; i < 8; i++) { const k = 'wing' + i, n = p.inv.count(k); if (n) { p.inv.take(k, n); Drops.add(p.cx, p.cy - 6, k, n, { vx: 0 }); } } this.leaving = 1; await nap(420); } else if (G.net === 1 && this.live) { this.ev('Z'); await nap(350); }
  },
  stop(keep) {
    const L = this.L; this.L = null; if (L) L.close(); else if (this.joining) this.abort?.(); this.joining = null; this.pulse(0); const was = G.net; if (!was) return; this.fx = 0; if (!keep) G.net = 0; for (const m of G.mates) m.dead = 1; G.mates = []; G.tgt = null; const w = G.w; if (w) { w.log = w.wet = null; w.still = 0; } if (was === 1) for (const d of G.drops) { d.id = 0; d.who = undefined; } this.guests?.clear(); this.live = 0; this.fast = 0;
  },
  /* „გაუქმება“ შესვლისას */
  cancel() { if (!this.joining || G.net) return; this.joining = null; this.abort?.(); },
  /* ბრაუზერი დამალულ ჩანართს კადრებს არ აძლევს: წუთმზომი ცალკე ნაკადშია */
  pulse(on) {
    clearInterval(this.beatT); this.beatT = 0; if (this.worker) { this.worker.terminate(); this.worker = null; } if (!on) return; this.beatT = setInterval(() => Game.beat(), 200); try { const u = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], { type: 'text/javascript' })), k = new Worker(u); k.onmessage = () => Game.beat(); k.onerror = e => e.preventDefault?.(); this.worker = k; } catch { /* წუთმზომი setInterval-ით დარჩება */ }
  },
  chestBy(i) { return G.mates.find(q => q.chest === i)?.name || ''; },
};

/* ჩანაწერი: როცა Net.fx ჩართულია, ეს გამოძახებები სხვებთანაც მიდის. შიგნით ჩადგმული გამოძახება მეორედ აღარ ითვლება */
{
  const hook = (O, k, rec) => { const f = O[k]; O[k] = function (...a) { const q = Net.fx; if (!q) return f.apply(this, a); try { rec(a, q); } catch (e) { console.warn(e); } Net.fx = 0; try { return f.apply(this, a); } finally { Net.fx = q; } }; }, R = Math.round;
  hook(Snd, 'play', ([n, x, y, v = 1], q) => { if (typeof n !== 'string' || n.startsWith('step') || n.startsWith('ui_') || (q === 1 && x === undefined)) return; if (x === undefined) Net.rec([0, 's', n], undefined, undefined, 1); else Net.rec([0, 's', n, R(x), R(y), r1(v)], x, y); });
  hook(FX, 'puff', ([x, y, n = 4, c]) => Net.rec([0, 'p', Math.ceil(n), R(x), R(y), c ? Net.pal(c) : 0], x, y)); hook(FX, 'ring', ([x, y, r, c, l = 16]) => Net.rec([0, 'r', R(r), R(x), R(y), (c ?? WHITE) >>> 0, l], x, y)); hook(FX, 'dust', ([x, y, d, n = 7]) => Net.rec([0, 'd', d.id ?? TILES.indexOf(d), x, y, n], x * 16, y * 16)); hook(FX, 'text', ([x, y, s, c = '#ffffff', b = 0]) => Net.rec([0, 't', String(s), R(x), R(y), typeof c === 'string' ? c : '#ffffff', b ? 1 : 0], x, y));
  hook(FX, 'burst', ([x, y, n, o = {}]) => { const e = {}; for (const k of ['v', 'v0', 'a', 'sp', 'g', 'life', 'z', 'col', 'vx', 'vy', 'r', 'e', 'vr']) if (typeof o[k] === 'number') e[k] = k === 'e' ? o[k] : r2(o[k]); Net.rec([0, 'b', Math.ceil(n), R(x), R(y), Net.pal(o.c), e], x, y); });
  { const f = UI.msg; UI.msg = function (t, c) { if (Net.fx === 2 && G.net === 1) Net.ev('M', String(t), c || ''); return f.call(this, t, c); }; } { const f = Combat.strike; Combat.strike = function (m, d, o) { const q = Net.fx; if (q || !G.net) return f.call(this, m, d, o); Net.fx = 1; try { return f.call(this, m, d, o); } finally { Net.fx = 0; } }; }
}
