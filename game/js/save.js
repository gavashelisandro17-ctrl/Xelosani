'use strict';
/* შენახვა: ერთი ჩანაწერი არის სამყარო და მისი გმირი. ინახება ამ ბრაუზერში (IndexedDB), სურვილისამებრ ფაილადაც.
   ბლოკები გასაღებებით იწერება, ამიტომ თამაშის განახლება ძველ სამყაროს არ აფუჭებს. */
const Save = {
  db: null, dead: 0, mem: new Map(), busy: null, id: null, last: 0, MAGIC: 0x31534b53, SLOTS: 20,

  /* ---- საცავი ---- */
  open() {
    if (this.db || this.dead) return Promise.resolve(this.db); return this.opening ??= new Promise(ok => { const no = () => { this.dead = 1; ok(null); }; try { const r = indexedDB.open('samskneli', 1); r.onupgradeneeded = () => { r.result.createObjectStore('list', { keyPath: 'id' }); r.result.createObjectStore('data'); }; r.onsuccess = () => { this.db = r.result; this.db.onversionchange = () => { this.db.close(); this.db = null; this.opening = null; }; ok(this.db); }; r.onerror = no; r.onblocked = no; } catch { no(); } setTimeout(() => { if (!this.db) no(); }, 4000); });
  },
  async tx(mode, f) { const d = await this.open(); if (!d) return null; return new Promise((ok, no) => { let r; const t = d.transaction(['list', 'data'], mode); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error('Could not save')); r = f(t.objectStore('list'), t.objectStore('data')); }); },
  async list() { let L = []; try { L = await this.tx('readonly', l => l.getAll()) || []; } catch { /* საცავი მიუწვდომელია */ } for (const [, e] of this.mem) if (e.info && !L.some(q => q.id === e.info.id)) L.push(e.info); return L.sort((a, b) => b.ts - a.ts); },
  async write(info, blob) { if (await this.open()) { try { await this.tx('readwrite', (l, d) => { d.put(blob, info.id); return l.put(info); }); this.mem.delete(info.id); return 1; } catch (e) { console.warn(e); } } this.mem.set(info.id, { info, blob }); return 0; },
  async read(id) { const m = this.mem.get(id); if (m) return m.blob; return this.tx('readonly', (l, d) => d.get(id)); },
  async drop(id) { this.mem.delete(id); try { await this.tx('readwrite', (l, d) => { d.delete(id); return l.delete(id); }); } catch { /* უკვე აღარ არის */ } },
  newId: () => Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),

  /* ---- სამყარო ბაიტებად ---- */
  hero() { const p = G.p, c = s => s && { k: s.k, n: s.n, ...(s.lv ? { lv: s.lv } : 0) }, e = p.eq; return { name: p.name, look: p.look, inv: p.inv.s.map(c), eq: { head: c(e.head), body: c(e.body), legs: c(e.legs), shield: c(e.shield), hook: c(e.hook), acc: e.acc.map(c) }, hp: p.dead ? Math.round(p.maxhp * .6) : p.hp, mpv: p.mpv, hpUp: p.hpUp, mpUp: p.mpUp, coins: p.coins, sel: p.sel, spawn: p.spawn, buffs: p.buffs, ...(p.dead ? {} : { x: p.x, y: p.y }), stat: G.stat, kills: G.kills, made: [...G.made] }; },
  info(w, H) { const m = w.meta; return { id: m.id, name: m.name, hero: H.name, look: H.look, size: m.size, diff: m.diff, day: m.day, wings: m.wings.map(Number), played: m.played, won: m.won ? 1 : 0, ts: Date.now() }; },
  pack(w, H) {
    const n = w.w * w.h, head = { v: 1, w: w.w, h: w.h, seed: w.seed, meta: w.meta, hero: H, tk: TILES.map(t => t.key), wk: WALLS.map(t => t.key), chests: [...w.chests].map(([i, c]) => [i, c.items.map(s => s && (s.lv ? [s.k, s.n, s.lv] : [s.k, s.n])), c.coins || 0, c.fresh ? 1 : 0]) }, j = new TextEncoder().encode(JSON.stringify(head)), o = new Uint8Array(8 + j.length + n * 6 + w.w * 3), dv = new DataView(o.buffer); dv.setUint32(0, this.MAGIC, true); dv.setUint32(4, j.length, true); o.set(j, 8); let p = 8 + j.length; for (const a of [w.tile, w.wall, w.data, w.liq, w.flag, w.seen]) { o.set(a, p); p += n; } o.set(new Uint8Array(w.surf.buffer), p); p += w.w * 2; o.set(w.zone, p); return o;
  },
  unpack(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); if (b.length < 16 || dv.getUint32(0, true) !== this.MAGIC) throw new Error('This file is not a Three Realms world'); const jl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + jl))), w = new World(H.w, H.h, H.seed), n = w.w * w.h; let p = 8 + jl; if (b.length < p + n * 6 + w.w * 3) throw new Error('The file is damaged');
    for (const k of ['tile', 'wall', 'data', 'liq', 'flag', 'seen']) { w[k].set(b.subarray(p, p + n)); p += n; } w.surf = new Int16Array(b.slice(p, p + w.w * 2).buffer); p += w.w * 2; w.zone.set(b.subarray(p, p + w.w)); const re = (keys, M, a) => { const t = keys.map(k => M[k] ?? 0); if (t.every((v, i) => v === i)) return; for (let i = 0; i < n; i++) a[i] = t[a[i]]; }; re(H.tk, T, w.tile); re(H.wk, WL, w.wall);
    for (const [i, it, c, f] of H.chests) w.chests.set(i, { items: it.map(s => s && ITEMS[s[0]] ? SLOT(...s) : null), coins: c, fresh: f }); for (let i = 0; i < n; i++) if (w.flag[i] & 2) { if (w.liq[i]) w.act.push(i); else w.flag[i] &= ~2; } w.meta = H.meta; return { w, hero: H.hero };
  },
  async gz(b) { if (typeof CompressionStream === 'undefined') return b; return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); },
  async un(b) { b = b instanceof Uint8Array ? b : new Uint8Array(b instanceof Blob ? await b.arrayBuffer() : b); if (b[0] !== 0x1f || b[1] !== 0x8b) return b; return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); },

  /* ---- მოქმედებები ---- */
  /* raw: გვერდის დახურვისას შეკუმშვას ვეღარ ველოდებით */
  async now(raw) {
    if (G.net === 2) return this.guest(); if (G.mode !== 'play' || !G.p || !G.w.meta.id) return 1; const w = G.w, H = this.hero(), info = this.info(w, H), b = this.pack(w, H); this.last = performance.now(); if (raw) return this.write(info, b); const prev = this.busy; return this.busy = (async () => { try { await prev; } catch { /* წინა შენახვა */ } const ok = await this.write(info, await this.gz(b)); if (!ok && !this.warned) { this.warned = 1; UI.msg('Your game can’t be stored on this device. Save your world as a file from the world list', 'bad'); } return ok; })();
  },
  /* სტუმრად თამაშისას მხოლოდ გმირი ინახება; სამყარო მასპინძელთანაა */
  async guest() { if (G.mode !== 'play' || !G.p || !G.w.meta.id) return 1; this.last = performance.now(); const k = 'guest:' + G.w.meta.id, H = this.hero(); this.mem.set(k, H); if (await this.open()) try { await this.tx('readwrite', (l, d) => d.put(H, k)); this.mem.delete(k); return 1; } catch (e) { console.warn(e); } return 0; },
  async guestOf(id) { const k = 'guest:' + id; if (this.mem.has(k)) return structuredClone(this.mem.get(k)); try { return await this.tx('readonly', (l, d) => d.get(k)) || null; } catch { return null; } },
  auto() { if (G.boss) return; if (performance.now() - this.last < 4000) return; this.now().then(ok => { if (ok) { const e = UI.el.saved; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); } }, e => console.warn(e)); },
  tick() { if (G.mode === 'play' && performance.now() - this.last > 180000 && !G.boss && !G.p.dead) this.auto(); },
  async load(id) { const b = await this.read(id); if (!b) throw new Error('This world can no longer be found'); const r = this.unpack(await this.un(b)); r.w.meta.id = id; this.last = performance.now(); return r; },
  name: i => (i.name || 'World').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40).replace(/ +/g, '-') + '.samskneli',
  /* ფაილად ჩამოტვირთვა: არტეფაქტში ნებართვით, აპში ტელეფონის ფანჯრით, iPhone-ის მთავარი ეკრანიდან „Share“-ით (ბმული იქ ხშირად ჩუმად არაფერს აკეთებს), ჩვეულებრივ გვერდზე ბმულით */
  async exportW(id) {
    const L = await this.list(), i = L.find(q => q.id === id); let b = await this.read(id); if (!b || !i) throw new Error('World not found'); b = b[0] === 0x1f ? b : await this.gz(b instanceof Uint8Array ? b : new Uint8Array(b)); const f = this.name(i), c = window.claude; if (App.on) { await App.save(f, b); return; } if (c && c.use) { const d = await c.use('downloads').catch(() => null); if (!d) throw new Error('File downloads are not allowed here'); await d.save({ filename: f, data: new Blob([b], { type: 'application/gzip' }) }); return; } if (App.home) { const files = [new File([b], f, { type: 'application/octet-stream' })]; if (navigator.canShare?.({ files })) { await navigator.share({ files }); return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b], { type: 'application/octet-stream' })); a.download = f; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  },
  async importW(file) { const raw = new Uint8Array(await file.arrayBuffer()), { w, hero } = this.unpack(await this.un(raw)), id = this.newId(); Game.meta(w.meta); w.meta.id = id; const i = this.info(w, hero); await this.write(i, await this.gz(this.pack(w, hero))); return i; },
};

/* ---- პარამეტრები ---- */
const Opt = {
  D: { master: .8, sfx: .8, music: .6, zoom: 0, quality: 'auto', fx: 1, shake: 1, flash: 1, look: 1, map: 1, tips: 1, full: 1 }, v: {}, KEY: 'samskneli.set', slow: 0,
  load() { let s = {}; try { s = JSON.parse(localStorage.getItem(this.KEY)) || {}; } catch { /* საცავი დახურულია */ } this.v = { ...this.D, ...s }; if (!('shake' in s) && matchMedia('(prefers-reduced-motion: reduce)').matches) { this.v.shake = 0; this.v.flash = .3; } },
  set(k, x) { this.v[k] = x; try { localStorage.setItem(this.KEY, JSON.stringify(this.v)); } catch { /* საცავი დახურულია */ } this.apply(); },
  apply() { const v = this.v; Object.assign(Snd.vol, { master: v.master, sfx: v.sfx, music: v.music }); Snd.setVol(); FX.amount = v.fx; Game.shakeK = v.shake; Game.flashK = v.flash; Game.look = !!v.look; if (G.R) { G.R.zoomAdd = v.zoom; G.R.qmode = v.quality === 'high' ? 0 : v.quality === 'mid' ? 1 : v.quality === 'low' ? 2 : this.auto || 0; } document.body.classList.toggle('nomap', !v.map); document.body.classList.toggle('notips', !v.tips); },
  /* ავტომატური ხარისხი: თუ კადრები სამი წამი აკლია, ერთი საფეხურით დაბლა */
  watch(dt) { if (this.v.quality !== 'auto' || document.hidden) return; this.slow = Game.fps < 44 ? this.slow + dt : Math.max(0, this.slow - dt * 2); if (this.slow > 3000 && (this.auto || 0) < 2) { this.auto = (this.auto || 0) + 1; this.slow = -4000; this.apply(); } },
};
