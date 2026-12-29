/* Rules and save data. No rendering here, so it also runs in the tests. Coins are play money. */
var createGame = (store, random = Math.random, now = Date.now) => {
  const SLOTS = ['primary', 'sidearm', 'melee', 'gear'];
  const { TIERS, CRATES, CATS, SKINS } = CATALOG, { PACKS } = WARDROBE, BODY = WARDROBE.SLOTS.map(([k]) => k);
  const KEY = 'ten-crates', START = 1000, FREE = 300, FREE_EVERY = 5 * 60e3, TRADE = 5;
  const blank = () => ({ v: 1, coins: START, items: [], seen: {}, opened: {}, next: 1, freeAt: 0, sound: true, load: {}, closet: {}, found: {}, wear: {}, stats: { played: 0, won: 0, kills: 0, heads: 0 }, set: { map: 'dock', mode: 'team', level: 1, sens: 1, auto: true } });
  let s = blank();
  /* Clothes are counted, not numbered: closet = { piece: how many }. Drop what is unknown or no longer owned. */
  const tidy = () => { for (const k of Object.keys(s.closet)) if (!piece(k) || !(s.closet[k] > 0)) delete s.closet[k]; for (const k of BODY) if (!s.closet[s.wear[k]] || piece(s.wear[k]).slot !== k) s.wear[k] = null; };
  const piece = id => { const p = WARDROBE.get(id); return p && !p.pieces ? p : null; };
  /* A save from before there were matches: take the rarest thing owned for each slot. */
  const arm = () => { s.load = {}; for (const i of [...s.items].sort((a, b) => SKINS[b.s].tier - SKINS[a.s].tier)) s.load[ARSENAL.slotOf(i.s)] ??= i.i; };
  try {
    const o = JSON.parse(store.getItem(KEY));
    if (o && o.v === 1) { const b = blank(); s = { ...b, ...o, stats: { ...b.stats, ...o.stats }, set: { ...b.set, ...o.set } }; s.items = s.items.filter(i => SKINS[i.s]); if (!o.load) arm(); tidy(); }
  } catch { /* no save, or storage is blocked: start fresh */ }
  const save = () => { try { store.setItem(KEY, JSON.stringify(s)); } catch { /* play on without saving */ } };

  const slotOf = i => ARSENAL.slotOf(i.s), used = id => SLOTS.some(k => s.load[k] === id);
  const pickTier = r => { for (let t = 0; t < TIERS.length; t++) if ((r -= TIERS[t].odds) < 0) return t; return 0; };
  /* Skewed towards clean items; the tails are rare. */
  const rollWear = () => Math.min(0.999, Math.max(0, 0.5 * random() + 0.5 * random() * random() * 1.3));
  const roll = crate => ({ s: CATALOG.draw(CRATES[crate].cats[Math.floor(random() * 10)], pickTier(random()), random).id, w: +rollWear().toFixed(4), p: Math.floor(random() * 1000) });

  /* Put a drop into the inventory. The first copy of a skin pays a finder's bonus. */
  const keep = d => {
    const item = { ...d, i: s.next++, t: now() }, skin = SKINS[d.s];
    const fresh = !s.seen[d.s], bonus = fresh ? Math.round(CRATES[skin.crate].price * 0.1) : 0;
    s.seen[d.s] = (s.seen[d.s] || 0) + 1;
    s.coins += bonus;
    s.items.push(item);
    /* The first thing you own for an empty slot goes straight into it. */
    if (!s.items.some(i => i.i === s.load[slotOf(item)])) s.load[slotOf(item)] = item.i;
    return { ...item, fresh, bonus };
  };
  /* One turn of a pack: a piece, or a set with everything that belongs to it. */
  const unpack = pack => {
    const l = pack.tiers[pickTier(random())], o = l[Math.floor(random() * l.length)], fresh = [];
    for (const p of o.pieces || [o]) { if (!s.found[p.id]) fresh.push(p.id); s.found[p.id] = (s.found[p.id] || 0) + 1; s.closet[p.id] = (s.closet[p.id] || 0) + 1; }
    const bonus = Math.round(pack.price * 0.1 * fresh.length / (o.pieces ? 4 : 1)); s.coins += bonus;
    return { c: o.pieces ? 'set:' + o.id : o.id, fresh, bonus };
  };
  const worth = i => i.c ? WARDROBE.value(WARDROBE.get(i.c)) : CATALOG.value(SKINS[i.s], i.w);
  const total = () => s.items.reduce((a, i) => a + worth(i), 0) + Object.entries(s.closet).reduce((a, [k, n]) => a + n * WARDROBE.value(piece(k)), 0);
  const box = i => CRATES[i] || PACKS[i - CRATES.length];
  const broke = () => s.coins + total() < CRATES[0].price;

  return {
    TRADE, FREE,
    get state() { return s; },
    save, roll, pickTier, worth, total, used, box,
    /* What you take into a match: your own items, or a loaner where you have none. */
    loadout() { const o = {}; for (const k of SLOTS) o[k] = s.items.find(i => i.i === s.load[k]) || ARSENAL.LOAN[k]; return o; },
    equip(id) { const it = s.items.find(i => i.i === id); if (!it) return false; s.load[slotOf(it)] = id; save(); return true; },
    unequip(slot) { s.load[slot] = null; save(); },
    /* Book a finished or abandoned match: coins, totals and takedowns per item. */
    played({ coins, won, kills, heads, used: by = {}, over = true }) {
      s.coins += coins; s.stats.kills += kills; s.stats.heads += heads; if (over) { s.stats.played++; if (won) s.stats.won++; }
      for (const i of s.items) if (by[i.i]) i.k = (i.k || 0) + by[i.i];
      save();
    },
    /* Crates come first, the packs count on from there. */
    canOpen: (i, n) => s.coins >= box(i).price * n,
    open(i, n = 1) {
      const b = box(i), cost = b.price * n, key = b.pack ? 'pack:' + b.id : b.id;
      if (s.coins < cost) return null;
      s.coins -= cost;
      s.opened[key] = (s.opened[key] || 0) + n;
      const out = Array.from({ length: n }, () => b.pack ? unpack(b) : keep(roll(i)));
      save();
      return out;
    },
    sell(ids) {
      const set = new Set(ids); let sum = 0;
      s.items = s.items.filter(i => { if (!set.has(i.i)) return true; sum += worth(i); return false; });
      s.coins += sum; save();
      return sum;
    },
    /* Clothes: what you own, what you have on, and putting things on. */
    owns: id => s.closet[id] || 0,
    outfit: () => Object.fromEntries(BODY.map(k => [k, s.wear[k] || null])),
    wears: ref => { const o = WARDROBE.get(ref); return !!o && (o.pieces || [o]).every(p => s.wear[p.slot] === p.id); },
    wear(ref) { const o = WARDROBE.get(ref); let n = 0; for (const p of o ? o.pieces || [o] : []) if (s.closet[p.id]) { s.wear[p.slot] = p.id; n++; } save(); return n; },
    bare(slot) { for (const k of slot ? [slot] : BODY) s.wear[k] = null; save(); },
    /* Sell one of a piece. The last one also comes off. */
    shed(id, n = 1) { const p = piece(id), have = s.closet[id] || 0, k = Math.min(n, have); if (!p || !k) return 0; if (have - k) s.closet[id] = have - k; else { delete s.closet[id]; if (s.wear[p.slot] === id) s.wear[p.slot] = null; } const sum = k * WARDROBE.value(p); s.coins += sum; save(); return sum; },
    /* Everything you have more than one of. */
    spares: slot => { let n = 0, sum = 0; for (const [k, c] of Object.entries(s.closet)) { const p = piece(k); if (c > 1 && (!slot || p.slot === slot)) { n += c - 1; sum += (c - 1) * WARDROBE.value(p); } } return { n, sum }; },
    shedSpares(slot) { let sum = 0; for (const [k, c] of Object.entries({ ...s.closet })) if (c > 1 && (!slot || piece(k).slot === slot)) sum += this.shed(k, c - 1); return sum; },
    /* Five of one rarity become one of the next, from one of the crates they came from. */
    trade(ids) {
      const set = new Set(ids), inp = s.items.filter(i => set.has(i.i));
      if (inp.length !== TRADE) return null;
      const t = SKINS[inp[0].s].tier;
      if (t >= TIERS.length - 1 || inp.some(i => SKINS[i.s].tier !== t)) return null;
      const crate = SKINS[inp[Math.floor(random() * TRADE)].s].crate;
      s.items = s.items.filter(i => !set.has(i.i));
      const got = keep({ s: CATALOG.draw(CRATES[crate].cats[Math.floor(random() * 10)], t + 1, random).id, w: +(inp.reduce((a, i) => a + i.w, 0) / TRADE).toFixed(4), p: Math.floor(random() * 1000) });
      save();
      return got;
    },
    freeIn: () => broke() ? 0 : Math.max(0, s.freeAt - now()),
    claim() {
      if (this.freeIn() > 0) return 0;
      s.freeAt = now() + FREE_EVERY; s.coins += FREE; save();
      return FREE;
    },
    found: cat => CATS[cat].skins.filter(k => s.seen[k.id]).length,
    foundAll: () => Object.keys(s.seen).length,
    setSound(v) { s.sound = v; save(); },
    reset() { s = { ...blank(), sound: s.sound }; save(); }
  };
};
