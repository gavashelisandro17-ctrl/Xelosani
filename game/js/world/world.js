'use strict';
/* სამყარო: ბლოკების ბადე, ადგილის წესები, სითხე, ზრდა */
const SLOT = (k, n = 1, lv) => lv ? { k, n, lv } : { k, n };
class World {
  constructor(w, h, seed) {
    this.w = w; this.h = h; this.seed = seed; const n = w * h;
    this.tile = new Uint8Array(n); this.wall = new Uint8Array(n); this.data = new Uint8Array(n); this.liq = new Uint8Array(n); this.flag = new Uint8Array(n); this.seen = new Uint8Array(n);
    this.cw = Math.ceil(w / CH); this.ch = Math.ceil(h / CH); this.ver = new Uint32Array(this.cw * this.ch).fill(1);
    this.surf = new Int16Array(w); this.zone = new Uint8Array(w); this.chests = new Map(); this.meta = {}; this.hurt = new Map(); this.act = []; this.fallq = []; this.mapDirty = new Set();
  }
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? T.stone : this.tile[y * this.w + x]; }
  solid(x, y) { return x < 0 || x >= this.w || y >= this.h ? 1 : y < 0 ? 0 : SOLID[this.tile[y * this.w + x]]; }
  wallAt(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 1 : this.wall[y * this.w + x]; }
  def(x, y) { return TILES[this.at(x, y)]; }
  bump(x, y) {
    const a = Math.max(0, (x - 1) / CH | 0), b = Math.min(this.cw - 1, (x + 1) / CH | 0), c = Math.max(0, (y - 1) / CH | 0), d = Math.min(this.ch - 1, (y + 1) / CH | 0);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) this.ver[j * this.cw + i]++;
    this.mapDirty.add((y / CH | 0) * this.cw + (x / CH | 0)); if (this.log) this.log.add(y * this.w + x);
  }
  set(x, y, t, d = 0) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.tile[i] = t; this.data[i] = d; if (SOLID[t]) this.liq[i] = 0; if (this.hurt.size) this.hurt.delete(i);
    this.bump(x, y); this.wake(i); this.wake(i - this.w); this.wake(i - 1); this.wake(i + 1);
  }
  setWall(x, y, v) { this.wall[y * this.w + x] = v; this.bump(x, y); }
  /* ქსელით მოსული უჯრები: [ინდექსი, ბლოკი, მონაცემი, კედელი, …]. live: სითხე და ცვენადი ბლოკები იღვიძებს */
  raw(L, live) {
    const lg = this.log; this.log = null; for (let q = 0; q < L.length; q += 4) {
      const i = L[q], t = L[q + 1], v = L[q + 2], wl = L[q + 3], d = TILES[t], o = TILES[this.tile[i]]; if (this.tile[i] === t && this.data[i] === v && this.wall[i] === wl) continue;
      const org = d.chest && !(v & 31); if (o.chest && !(this.data[i] & 31) && !org) this.chests.delete(i); this.tile[i] = t; this.data[i] = v; this.wall[i] = wl; if (SOLID[t]) this.liq[i] = 0; this.hurt.delete(i); if (org && !this.chests.has(i)) this.chests.set(i, { items: Array(24).fill(null) });
      this.bump(i % this.w, i / this.w | 0); if (live) { for (const j of [i, i - 1, i + 1, i - this.w]) this.wake(j); if (d.falls) this.fallq.push(i); const u = i - this.w; if (u >= 0 && TILES[this.tile[u]].falls) this.fallq.push(u); }
    } this.log = lg;
  }

  /* მრავალუჯრიანი საგნის ზედა მარცხენა უჯრა */
  origin(x, y) { const t = this.def(x, y); if (!t.obj) return [x, y]; const k = this.data[y * this.w + x] & 31; return [x - k % t.w, y - (k / t.w | 0)]; }
  put(x, y, t, style = 0, flip = 0) { const d = TILES[t], v = (style << 5) | (flip ? 128 : 0); for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) this.set(x + i, y + j, t, v | (j * d.w + i)); if (d.chest) { const k = y * this.w + x; if (!this.chests.has(k)) this.chests.set(k, { items: Array(24).fill(null) }); } }

  /* სადაა მისაყრდნობი */
  floorOk(x, y) { const t = this.at(x, y); return SOLID[t] || PLAT[t] || TILES[t].flat; }
  objOk(x, y, d) {                                          // უჭირავს თუ არა საყრდენი ამ ადგილას
    if (d.on === 'floor') { for (let i = 0; i < d.w; i++) if (!this.floorOk(x + i, y + d.h)) return -1; return 0; }
    if (d.on === 'ceil') { for (let i = 0; i < d.w; i++) if (!SOLID[this.at(x + i, y - 1)] && !PLAT[this.at(x + i, y - 1)]) return -1; return 0; }
    if (d.on === 'wall') { for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) if (!this.wallAt(x + i, y + j)) return -1; return 0; }
    if (this.floorOk(x, y + 1)) return 0; if (SOLID[this.at(x - 1, y)]) return 1; if (SOLID[this.at(x + 1, y)]) return 2; return this.wallAt(x, y) ? 3 : -1;
  }
  plantOk(x, y, d) {
    const soil = d.soil && d.soil.map(k => T[k]), ok = t => soil ? soil.includes(t) : SOLID[t] === 1;
    if (d.ceil) return ok(this.at(x, y - 1)); if (d.any) return ok(this.at(x, y + 1)) || ok(this.at(x, y - 1)) || ok(this.at(x - 1, y)) || ok(this.at(x + 1, y)); if (d.key === 'web') return true; return ok(this.at(x, y + 1)) || (d.stand && !!PLAT[this.at(x, y + 1)]);
  }
  /* '' — შეიძლება დადგმა; სხვა შემთხვევაში მიზეზი */
  why(x, y, t) {
    const d = TILES[t], W = this.w; if (x < 1 || y < 1 || x + (d.w || 1) >= W || y + (d.h || 1) >= this.h) return 'edge';
    for (let j = 0; j < (d.h || 1); j++) for (let i = 0; i < (d.w || 1); i++) { const q = this.def(x + i, y + j); if (q.id && !(q.plant && !q.crop && !q.herb && !q.loot && !q.grow && q.hp < 2)) return 'full'; if (this.liq[(y + j) * W + x + i] > 120 && (d.flame || d.crop || d.grow)) return 'wet'; }
    if (d.plant) return this.plantOk(x, y, d) ? '' : 'soil'; if (d.obj) return this.objOk(x, y, d) < 0 ? 'support' : '';
    if (this.wallAt(x, y)) return ''; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = this.def(x + a, y + b); if (q.block || q.plat || q.climb || q.solid || (q.obj && b === 1)) return ''; } return 'air';
  }
  /* ამ ბლოკის მოხსნა არ შეიძლება: ზემოთ ხე, ზანდუკი ან სიწმინდე დგას */
  guarded(x, y) { const u = this.def(x, y - 1); return u.tree || (u.obj && u.on === 'floor' && (u.chest || u.tier > 9)); }

  /* მოშორება. აბრუნებს ნივთებს; დამოკიდებული საგნებიც ცვივა */
  kill(x, y, out = [], deep = 0) {
    const t = this.at(x, y), d = TILES[t]; if (!t || deep > 60) return out; const drops = (d2, X, Y) => { if (d2.drops) for (const k in d2.drops) { const n = randInt(...d2.drops[k]); if (n > 0) out.push([k, n, X, Y]); } else if (d2.drop) out.push([d2.drop, 1, X, Y]); };
    if (d.obj) {
      const [ox, oy] = this.origin(x, y), c = this.chests.get(oy * this.w + ox); if (c) { for (const s of c.items) if (s) out.push([s.k, s.n, ox + 1, oy, s.lv]); this.chests.delete(oy * this.w + ox); }
      for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) this.set(ox + i, oy + j, 0); drops(d, ox + d.w / 2 - .5, oy + d.h / 2 - .5); out.fxs = (out.fxs || []).concat([[ox, oy, d]]);
      for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) this.around(ox + i, oy + j, out, deep); return out;
    }
    if (d.tree) {                                            // ხე მთლიანად ეცემა
      let b = y; while (this.at(x, b + 1) === t) b++; let top = b; while (this.at(x, top - 1) === t && top > b - 14) top--; for (let q = top; q <= b; q++) this.set(x, q, 0); drops(d, x, b - 1); out.fell = [x, top, b, d]; return out;
    }
    const v = this.data[y * this.w + x]; this.set(x, y, 0);
    if (d.crop) { if ((v & 15) >= d.crop - 1) drops(d, x, y); else out.push([d.seed, 1, x, y]); } else if (d.loot) out.push(['*jug', v & 15, x, y]); else drops(d, x, y);
    out.fxs = (out.fxs || []).concat([[x, y, d]]); this.around(x, y, out, deep); return out;
  }
  around(x, y, out, deep) {
    const chk = (a, b) => { const q = this.def(a, b); if (q.plant && !this.plantOk(a, b, q)) this.kill(a, b, out, deep + 1); else if (q.obj && q.tier < 9) { const [ox, oy] = this.origin(a, b); const ok = this.objOk(ox, oy, q); if (ok < 0) this.kill(a, b, out, deep + 1); else if (q.on === 'any' && ok !== (this.data[b * this.w + a] >> 5 & 3)) { this.data[b * this.w + a] = (ok << 5) | (this.data[b * this.w + a] & 159); this.bump(a, b); } } else if (q.falls && b < y) this.fallq.push(b * this.w + a); };
    chk(x, y - 1); chk(x, y + 1); chk(x - 1, y); chk(x + 1, y);
  }

  /* ---- სითხე ---- */
  wake(i) { if (this.still) return; if (i >= 0 && i < this.liq.length && this.liq[i] && !(this.flag[i] & 2)) { this.flag[i] |= 2; this.act.push(i); } }
  wakeAll() { for (let i = 0; i < this.liq.length; i++) if (this.liq[i]) this.wake(i); }
  flow(max = 1500, quiet) {
    const { liq, tile, flag, w: W } = this, N = Math.min(max, this.act.length); if (!N) return 0; const list = this.act.splice(0, N); let moved = 0;
    const wet = this.wet, touch = i => { if (wet) wet.add((i / W >> 4) * 4096 + (i % W >> 4)); this.wake(i); this.wake(i - 1); this.wake(i + 1); this.wake(i - W); };
    for (const i of list) {
      flag[i] &= ~2; let l = liq[i]; if (!l) continue; const x = i % W, lava = flag[i] & 1; if (x < 1 || x > W - 2 || i + W >= liq.length) continue; if (SOLID[tile[i]]) { liq[i] = 0; continue; }
      /* წყალი და ლავა ობსიდიანს ქმნის */
      let mixed = 0; for (const j of [i + W, i - 1, i + 1]) if (liq[j] && (flag[j] & 1) !== lava) { const k = lava ? i : j; liq[i] = 0; liq[j] = 0; flag[k] &= ~1; tile[k] = T.obsidian; this.data[k] = 0; this.bump(k % W, k / W | 0); if (!quiet) this.hiss = k; touch(i); touch(j); mixed = 1; moved++; break; } if (mixed) continue;
      const b = i + W; let ch = 0;
      if (!SOLID[tile[b]] && liq[b] < 255) { const m = Math.min(l, 255 - liq[b]); if (m > 0) { if (!liq[b]) flag[b] = (flag[b] & ~1) | lava; liq[b] += m; l -= m; liq[i] = l; ch = 1; touch(b); if (this.def(x, (b / W | 0)).plant) this.wash(b); } }
      if (l > 0) {
        const L = !SOLID[tile[i - 1]] ? liq[i - 1] : -1, R = !SOLID[tile[i + 1]] ? liq[i + 1] : -1; let s = l, n = 1; if (L >= 0 && L < l) { s += L; n++; } if (R >= 0 && R < l) { s += R; n++; }
        if (n > 1) { const a = Math.floor(s / n); let rest = s - a * n; if (l - a > (lava ? 3 : 0) || rest) { const put = (j, v) => { if (liq[j] !== v) { if (!liq[j]) flag[j] = (flag[j] & ~1) | lava; liq[j] = v; ch = 1; touch(j); } }; if (l - a > 1 || (L >= 0 && L < a) || (R >= 0 && R < a)) { if (L >= 0 && L < l) put(i - 1, a); if (R >= 0 && R < l) put(i + 1, a); liq[i] = a + rest; } } }
        if (liq[i] < 3 && !ch) { liq[i] = 0; ch = 1; }
      }
      if (ch) { moved++; touch(i); }
    }
    return moved;
  }
  wash(i) { const x = i % this.w, y = i / this.w | 0, d = this.def(x, y); if (d.hp < 2 && !d.crop) { this.tile[i] = 0; this.bump(x, y); } }

  /* ---- ზრდა: შემთხვევითი უჯრები ---- */
  grow(n) {
    const W = this.w; for (let k = 0; k < n; k++) {
      const x = randInt(2, W - 3), y = randInt(8, this.h - 8), i = y * W + x, t = this.tile[i]; if (!t) continue; const d = TILES[t], up = this.tile[i - W];
      if (d.grow && chance(.09)) { if (this.lit(x, y)) this.tree(x, y, d.key === 'sapling' && chance(.4) ? 't_apple' : d.grow); }
      else if (d.crop && (this.data[i] & 15) < d.crop - 1) { if (chance(.32) && this.lit(x, y)) { this.data[i]++; this.bump(x, y); } }
      else if (t === T.dirt && !SOLID[up] && this.liq[i - W] < 40 && this.surf[x] + 14 > y) { for (let q = 0; q < 6; q++) if (this.at(x + randInt(-1, 1), y + randInt(-1, 1)) === T.grass) { this.set(x, y, T.grass); break; } }
      else if (t === T.stone && chance(.04) && y > this.surf[x] + 20) { for (let q = 0; q < 4; q++) if (this.at(x + randInt(-1, 1), y + randInt(-1, 1)) === T.moss && !SOLID[this.at(x, y - 1)]) { this.set(x, y, T.moss); break; } }
      else if (!up && this.liq[i - W] < 20 && chance(.25)) { const key = natural(TILES[t].key, Math.random, y > this.surf[x] + 14); if (key && this.crowd(x, y - 1) < 3) this.set(x, y - 1, T[key], variant(key, Math.random)); }
    }
  }
  crowd(x, y) { let n = 0; for (let a = -3; a < 4; a++) for (let b = -1; b < 2; b++) if (this.def(x + a, y + b).plant) n++; return n; }
  lit(x, y) { for (let q = y - 1; q > Math.max(0, y - 40); q--) if (OPAQUE[this.at(x, q)]) return false; return true; }
  /* ხის ამოსვლა ძირის უჯრაში */
  tree(x, y, key, rng = Math.random) {
    const d = TILES[T[key]], v = Math.floor(rng() * d.h.length), H = d.h[v]; for (let q = 0; q < H + 3; q++) for (let a = -1; a < 2; a++) { if (a && q < 2) { if (TILES[this.at(x + a, y - q)].tree) return false; continue; } const u = this.at(x + a, y - q); if (SOLID[u] || TILES[u].tree || (TILES[u].obj && !a)) return false; }
    for (let q = 0; q < H; q++) this.set(x, y - q, T[key], q === 0 ? v << 6 : q); return true;
  }
  /* რომელ სკნელსა და მხარეშია წერტილი */
  place(x, y) {
    x = clamp(x | 0, 0, this.w - 1); const s = this.surf[x], wl = this.wallAt(x, clamp(y | 0, 0, this.h - 1)); if (wl === WL.w_kaji_n) return 'fort';
    if (y > this.meta.under) return 'under'; if (y < this.meta.skyLine && y < s - 14) return 'sky'; if (y > this.meta.deep) return 'deep'; if (y > s + 12) return 'cave'; return ZONES[this.zone[x]];
  }
}
const ZONES = ['sea', 'swamp', 'forest', 'meadow', 'mount', 'desert', 'kaji'], ZI = Object.fromEntries(ZONES.map((z, i) => [z, i]));
const variant = (key, r) => { const d = TILES[T[key]]; return Math.floor(r() * (d.crop ? 1 : d.vars)); };
/* რა ამოდის თავისით ამ ნიადაგზე */
const NATURAL = {
  grass: [['tallgrass', 60], ['flower', 14], ['chamomile', 4], ['mint', 3], ['moonflower', 2], ['mushroom', 3]], fen: [['reed', 34], ['fern', 34], ['mint', 6], ['moonflower', 4], ['mushroom', 7], ['thorn', 5]], snow: [['icegrass', 40], ['snowdrop', 7]],
  sand: [['thistle', 26]], ash: [['ashweed', 40], ['thorn', 5], ['fireflower', 5]], skygrass: [['skyflower', 60]], moss: [['glowshroom', 40]], stone: [], dirt: [], peat: [],
};
const natural = (soil, r, deep) => { const L = NATURAL[soil]; if (!L || !L.length || (deep && soil !== 'moss' && soil !== 'ash')) return deep && (soil === 'stone' || soil === 'dirt') && r() < .06 ? 'mushroom' : null; let s = 0; for (const q of L) s += q[1]; let v = r() * s; for (const q of L) if ((v -= q[1]) < 0) return q[0]; return null; };
