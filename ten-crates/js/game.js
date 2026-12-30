/* Rules and save data. No rendering here, so it also runs in the tests. Coins are play money. */
var createGame = (store, random = Math.random, now = Date.now) => {
  const SLOTS = ['primary', 'sidearm', 'melee', 'gear'];
  const { TIERS, CRATES, CATS, SKINS } = CATALOG, { PACKS } = WARDROBE, BODY = WARDROBE.SLOTS.map(([k]) => k);
  const KEY = 'ten-crates', START = 1000, FREE = 300, FREE_EVERY = 5 * 60e3, TRADE = 5;
  const blank = () => ({ v: 1, coins: START, items: [], seen: {}, opened: {}, next: 1, freeAt: 0, sound: true, load: {}, closet: {}, found: {}, wear: {}, stats: { played: 0, won: 0, kills: 0, heads: 0 }, xp: 0, keys: 0, tally: {}, quests: [], swaps: 1, trophies: {}, best: {}, set: { map: 'dock', mode: 'team', level: 1, sens: 1, auto: true, marks: true } });
  let s = blank();
  /* Clothes are counted, not numbered: closet = { piece: how many }. Drop what is unknown or no longer owned. */
  const tidy = () => { for (const k of Object.keys(s.closet)) if (!piece(k) || !(s.closet[k] > 0)) delete s.closet[k]; for (const k of BODY) if (!s.closet[s.wear[k]] || piece(s.wear[k]).slot !== k) s.wear[k] = null; };
  const piece = id => { const p = WARDROBE.get(id); return p && !p.pieces ? p : null; };
  /* A save from before there were matches: take the rarest thing owned for each slot. */
  const arm = () => { s.load = {}; for (const i of [...s.items].sort((a, b) => SKINS[b.s].tier - SKINS[a.s].tier)) s.load[ARSENAL.slotOf(i.s)] ??= i.i; };
  try {
    const o = JSON.parse(store.getItem(KEY));
    if (o && o.v === 1) { const b = blank(); s = { ...b, ...o, stats: { ...b.stats, ...o.stats }, set: { ...b.set, ...o.set } }; s.items = s.items.filter(i => SKINS[i.s]); if (!o.load) arm(); tidy();
      /* A save from before there were levels: what it counted already still counts. */
      if (!o.tally) s.tally = { ...s.stats, opened: Object.values(s.opened).reduce((a, n) => a + n, 0) }; s.quests = s.quests.filter(q => q && RANKS.mission(q.id) && q.d >= 0 && q.d < 3).slice(0, 3); }
  } catch { /* no save, or storage is blocked: start fresh */ }
  const save = () => { try { store.setItem(KEY, JSON.stringify(s)); } catch { /* play on without saving */ } };

  /* ---------- counting towards missions, trophies and levels ---------- */
  const total2 = k => k === 'skins' ? Object.keys(s.seen).length : s.tally[k] || 0;
  const deal = () => { while (s.quests.length < 3) { const has = new Set([...s.quests.map(q => q.id), s.lastQuest]), l = RANKS.MISSIONS.filter(m => !has.has(m.id) && (m.id !== 'giant' && m.id !== 'waves' || !has.has('giant') && !has.has('waves'))), m = l[Math.floor(random() * l.length)], n = RANKS.at(s.xp).level, d = Math.min(2, Math.floor(random() * (n < 5 ? 1.3 : n < 15 ? 2.3 : 3))); s.quests.push({ id: m.id, d, had: 0 }); } };
  const aim = q => RANKS.mission(q.id).n[q.d];
  /* Add up what was done, pay for whatever that finishes, and say what it was. */
  const count = (what, xp = 0) => {
    deal(); const before = s.quests.map(q => ({ id: q.id, d: q.d, from: q.had })), from = s.xp, done = [], won = [], ups = [];
    for (const [k, n] of Object.entries(what)) s.tally[k] = Math.round(((s.tally[k] || 0) + n) * 10) / 10;
    const add = (coins, x, keys = 0) => { s.coins += coins; s.xp += x; s.keys += keys; };
    s.xp += Math.round(xp);
    for (const q of s.quests) { const n = what[RANKS.mission(q.id).key]; if (n) q.had = Math.min(aim(q), Math.round((q.had + n) * 10) / 10); }
    const steps = s.quests.map((q, i) => ({ text: RANKS.wording(q), from: before[i].from, to: q.had, goal: aim(q), done: q.had >= aim(q), ...RANKS.pays(q) }));
    for (const q of s.quests) if (q.had >= aim(q)) { const p = RANKS.pays(q); add(p.coins, p.xp); s.tally.missions = (s.tally.missions || 0) + 1; s.lastQuest = q.id; done.push({ text: RANKS.wording(q), ...p }); }
    s.quests = s.quests.filter(q => q.had < aim(q)); deal();
    for (const t of RANKS.TROPHIES) for (let k = s.trophies[t.key] || 0; k < 3 && total2(t.key) >= t.n[k]; k++) { s.trophies[t.key] = k + 1; const coins = RANKS.STEPS[k][2]; add(coins, 0, k === 2 ? 1 : 0); won.push({ name: t.name, key: t.key, step: k, coins, keys: k === 2 ? 1 : 0 }); }
    for (let a = RANKS.at(from).level, b = RANKS.at(s.xp).level; a < b;) { const p = RANKS.reward(++a); s.coins += p.coins; s.keys += p.keys; ups.push({ level: a, ...p }); }
    return { xp: { from, to: s.xp }, steps, done, trophies: won, ups };
  };
  const news = []; /* what a purchase finished, for the page to announce */
  const tell = r => { for (const d of r.done) news.push(`Mission done: ${d.text.toLowerCase()}. ${d.coins} coins`); for (const t of r.trophies) news.push(`${RANKS.STEPS[t.step][0]} trophy: ${t.name}. ${t.coins} coins${t.keys ? ' and a key' : ''}`); for (const u of r.ups) news.push(`Level ${u.level}. ${u.coins} coins${u.keys ? ` and ${u.keys === 1 ? 'a key' : u.keys + ' keys'}` : ''}`); return r; };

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
    save, roll, pickTier, worth, estate: total, used, box,
    /* What you take into a match: your own items, or a loaner where you have none. */
    loadout() { const o = {}; for (const k of SLOTS) o[k] = s.items.find(i => i.i === s.load[k]) || ARSENAL.LOAN[k]; return o; },
    equip(id) { const it = s.items.find(i => i.i === id); if (!it) return false; s.load[slotOf(it)] = id; save(); return true; },
    unequip(slot) { s.load[slot] = null; save(); },
    /* Book a finished or abandoned match: coins, totals and takedowns per item. */
    played({ coins, won, kills, heads, used: by = {}, over = true, xp = 0, tally = {}, streak = 0, wave = 0, mode }) {
      s.coins += coins; s.stats.kills += kills; s.stats.heads += heads; if (over) { s.stats.played++; if (won) s.stats.won++; }
      for (const i of s.items) if (by[i.i]) i.k = (i.k || 0) + by[i.i];
      const best = {}; for (const [k, n] of [['kills', kills], ['streak', streak], ['wave', wave]]) if (n > (s.best[k] || 0)) { if (s.best[k]) best[k] = n; s.best[k] = n; } if (over && mode) { const m = (s.best.modes ||= {})[mode] ||= [0, 0]; m[0]++; if (won) m[1]++; }
      const r = count({ ...tally, kills, heads, ...(over ? { played: 1, ...(won ? { won: 1 } : {}) } : {}) }, xp); r.best = best; if (over) s.swaps = 1; save(); return r;
    },
    /* Level, missions, trophies. */
    rank: () => RANKS.at(s.xp), total: total2, news,
    quests() { deal(); return s.quests.map((q, i) => ({ i, text: RANKS.wording(q), had: q.had, goal: aim(q), ...RANKS.pays(q) })); },
    /* Once per match you may trade a mission in for another. */
    swap(i) { if (!s.swaps || !s.quests[i]) return false; s.swaps--; s.lastQuest = s.quests[i].id; const [q] = s.quests.splice(i, 1); deal(); s.quests.splice(i, 0, s.quests.pop()); void q; save(); return true; },
    /* Crates come first, the packs count on from there. */
    canOpen: (i, n) => s.coins >= box(i).price * n,
    open(i, n = 1, byKey = false) {
      const b = box(i), cost = byKey ? 0 : b.price * n, key = b.pack ? 'pack:' + b.id : b.id;
      if (byKey ? s.keys < 1 || n !== 1 : s.coins < cost) return null; if (byKey) s.keys--;
      s.coins -= cost;
      s.opened[key] = (s.opened[key] || 0) + n;
      const out = Array.from({ length: n }, () => b.pack ? unpack(b) : keep(roll(i)));
      tell(count({ opened: n })); save();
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
      tell(count({ traded: 1 })); save();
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
