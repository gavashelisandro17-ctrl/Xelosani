/* Rules and save data. No rendering here, so it also runs in the tests. Coins are play money. */
var createGame = (store, random = Math.random, now = Date.now) => {
  const SLOTS = ['primary', 'sidearm', 'melee', 'gear'];
  const { TIERS, CRATES, CATS, SKINS } = CATALOG;
  const KEY = 'ten-crates', START = 1000, FREE = 300, FREE_EVERY = 5 * 60e3, TRADE = 5;
  const blank = () => ({ v: 1, coins: START, items: [], seen: {}, opened: {}, next: 1, freeAt: 0, sound: true, load: {}, stats: { played: 0, won: 0, kills: 0, heads: 0 }, set: { map: 'dock', mode: 'team', level: 1, sens: 1, auto: true } });
  let s = blank();
  /* A save from before there were matches: take the rarest thing owned for each slot. */
  const arm = () => { s.load = {}; for (const i of [...s.items].sort((a, b) => SKINS[b.s].tier - SKINS[a.s].tier)) s.load[ARSENAL.slotOf(i.s)] ??= i.i; };
  try {
    const o = JSON.parse(store.getItem(KEY));
    if (o && o.v === 1) { const b = blank(); s = { ...b, ...o, stats: { ...b.stats, ...o.stats }, set: { ...b.set, ...o.set } }; s.items = s.items.filter(i => SKINS[i.s]); if (!o.load) arm(); }
  } catch { /* no save, or storage is blocked: start fresh */ }
  const save = () => { try { store.setItem(KEY, JSON.stringify(s)); } catch { /* play on without saving */ } };

  const slotOf = i => ARSENAL.slotOf(i.s), used = id => SLOTS.some(k => s.load[k] === id);
  const pickTier = r => { for (let t = 0; t < TIERS.length; t++) if ((r -= TIERS[t].odds) < 0) return t; return 0; };
  /* Skewed towards clean items; the tails are rare. */
  const rollWear = () => Math.min(0.999, Math.max(0, 0.5 * random() + 0.5 * random() * random() * 1.3));
  const roll = crate => ({ s: CRATES[crate].cats[Math.floor(random() * 10)].skins[pickTier(random())].id, w: +rollWear().toFixed(4), p: Math.floor(random() * 1000) });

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
  const worth = i => CATALOG.value(SKINS[i.s], i.w);
  const total = () => s.items.reduce((a, i) => a + worth(i), 0);
  const broke = () => s.coins + total() < CRATES[0].price;

  return {
    TRADE, FREE,
    get state() { return s; },
    save, roll, pickTier, worth, total, used,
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
    canOpen: (crate, n) => s.coins >= CRATES[crate].price * n,
    open(crate, n = 1) {
      const cost = CRATES[crate].price * n;
      if (s.coins < cost) return null;
      s.coins -= cost;
      s.opened[CRATES[crate].id] = (s.opened[CRATES[crate].id] || 0) + n;
      const out = Array.from({ length: n }, () => keep(roll(crate)));
      save();
      return out;
    },
    sell(ids) {
      const set = new Set(ids); let sum = 0;
      s.items = s.items.filter(i => { if (!set.has(i.i)) return true; sum += worth(i); return false; });
      s.coins += sum; save();
      return sum;
    },
    /* Five of one rarity become one of the next, from one of the crates they came from. */
    trade(ids) {
      const set = new Set(ids), inp = s.items.filter(i => set.has(i.i));
      if (inp.length !== TRADE) return null;
      const t = SKINS[inp[0].s].tier;
      if (t >= TIERS.length - 1 || inp.some(i => SKINS[i.s].tier !== t)) return null;
      const crate = SKINS[inp[Math.floor(random() * TRADE)].s].crate;
      s.items = s.items.filter(i => !set.has(i.i));
      const got = keep({ s: CRATES[crate].cats[Math.floor(random() * 10)].skins[t + 1].id, w: +(inp.reduce((a, i) => a + i.w, 0) / TRADE).toFixed(4), p: Math.floor(random() * 1000) });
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
