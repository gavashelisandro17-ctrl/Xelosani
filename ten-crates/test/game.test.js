/* node --test ten-crates/test/game.test.js */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const js = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
globalThis.window ??= globalThis; globalThis.self ??= globalThis;
for (const f of ['vendor/three.min.js', 'js/kit.js', 'js/trim.js', 'js/models-guns.js', 'js/models-trim.js', 'js/models-gear.js', 'js/finishes.js', 'js/catalog.js', 'js/wardrobe.js', 'js/hands.js', 'js/figure.js', 'js/arsenal.js', 'js/blades.js', 'js/moves.js', 'js/rig.js', 'js/ranks.js', 'js/game.js']) vm.runInThisContext(js(f), { filename: f });
const { CATALOG: C, FINISHES, MODELS, Kit, createGame } = globalThis;
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
/* Missions and trophies pay too: out of the way where a test counts coins. */
const quiet = g => { g.state.quests = ['hold', 'run', 'giant'].map(id => ({ id, d: 2, had: 0 })); for (const t of RANKS.TROPHIES) g.state.trophies[t.key] = 3; return g; };
const seeded = (s = 1) => () => { s = (s * 48271) % 2147483647; return s / 2147483647; };

test('10 crates, 100 categories, 1,000 skins, 100 finishes', () => {
  assert.equal(C.CRATES.length, 10);
  assert.equal(C.CATS.length, 100);
  assert.equal(new Set(C.CATS.map(c => c.model)).size, 100);
  assert.equal(new Set(C.CATS.map(c => c.name)).size, 100);
  assert.equal(C.SKINS.length, 1000);
  assert.equal(new Set(C.SKINS.map(s => s.cat + '|' + s.name)).size, 1000);
  for (let t = 0; t < 6; t++) assert.equal(FINISHES.list.filter(f => f.tier === t).length, t < 2 ? 10 : 20);
  for (const k of C.CATS) assert.deepEqual(k.skins.map(s => s.tier), [0, 1, 2, 2, 3, 3, 4, 4, 5, 5], k.name);
  for (const c of C.CRATES) for (let i = 0; i < 10; i++) assert.equal(new Set(c.cats.map(k => k.skins[i].finish)).size, 10, c.name);
});

test('skin numbers never move: a save only stores the number', () => {
  const sum = (a, b) => { let h = 7; for (const s of C.SKINS.slice(a, b)) for (const c of [s.id, C.CATS[s.cat].model, s.tier, s.name].join('|')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  assert.equal(sum(0, 600), 2022106215);
  assert.equal(sum(600, 1000), 4219910811);
  assert.ok(C.SKINS.every((s, i) => s.id === i));
});

test('a rarity can drop any of its skins', () => {
  const r = seeded(9), k = C.CATS[33];
  for (let t = 0; t < 6; t++) assert.equal(new Set(Array.from({ length: 60 }, () => C.draw(k, t, r).id)).size, k.tiers[t].length);
});

test('every category builds a finite model with a skinnable surface', () => {
  for (const c of C.CATS) {
    const m = new Kit.Model(); MODELS[c.model](m);
    assert.ok(m.parts.paint.p.length > 300, c.model);
    const g = m.build({ tilt: c.tilt });
    for (const k of ['position', 'normal', 'uv', 'uv1']) assert.ok(g.attributes[k].array.every(Number.isFinite), c.model + ' ' + k);
    const s = g.boundingBox.max;
    assert.ok(s.x <= 1.21 && s.y <= 0.81, c.model);
  }
});

test('odds add up and the draw follows them', () => {
  assert.ok(Math.abs(C.TIERS.reduce((a, t) => a + t.odds, 0) - 1) < 1e-9);
  const g = createGame(mem(), seeded(7)), n = 200000, hit = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) hit[C.SKINS[g.roll(3).s].tier]++;
  C.TIERS.forEach((t, i) => assert.ok(Math.abs(hit[i] / n - t.odds) < 0.05 * t.odds + 0.0006, t.name + ' ' + hit[i] / n));
});

test('average drop returns 85 to 100 % of the crate price', () => {
  const g = createGame(mem(), seeded(11));
  for (const c of C.CRATES) {
    let sum = 0; const n = 120000;
    for (let i = 0; i < n; i++) sum += g.worth(g.roll(c.index));
    const r = sum / n / c.price;
    assert.ok(r > 0.85 && r < 1, c.name + ' ' + r);
  }
});

test('open, sell, save and load', () => {
  const st = mem(), g = quiet(createGame(st, seeded(3)));
  assert.equal(g.open(9), null);
  const d = g.open(0, 3);
  assert.equal(d.length, 3);
  assert.equal(g.state.coins, 1000 - 300 + d.reduce((a, i) => a + i.bonus, 0));
  const before = g.state.coins, v = g.worth(d[0]);
  assert.equal(g.sell([d[0].i]), v);
  assert.equal(g.sell([d[0].i]), 0);
  assert.equal(g.state.coins, before + v);
  const h = createGame(st);
  assert.equal(h.state.items.length, 2);
  assert.equal(h.state.coins, g.state.coins);
});

test('trade up needs five of one rarity and gives the next one', () => {
  const g = createGame(mem(), seeded(5));
  const put = (t, n) => { for (let i = 0; i < n; i++) g.state.items.push({ i: g.state.next++, s: C.CATS[i].tiers[t][0].id, w: 0.2, p: 1, t: 0 }); };
  put(1, 5); put(2, 1); put(5, 5);
  const ids = t => g.state.items.filter(i => C.SKINS[i.s].tier === t).map(i => i.i);
  assert.equal(g.trade([...ids(1).slice(0, 4), ids(2)[0]]), null);
  assert.equal(g.trade(ids(5)), null);
  assert.equal(g.trade(ids(1).slice(0, 4)), null);
  const r = g.trade(ids(1));
  assert.equal(C.SKINS[r.s].tier, 2);
  assert.equal(r.w, 0.2);
  assert.equal(ids(1).length, 0);
});

test('free coins wait five minutes, unless the player is broke', () => {
  let t = 1e6; const g = createGame(mem(), seeded(9), () => t);
  assert.equal(g.claim(), 300);
  assert.equal(g.claim(), 0);
  t += 5 * 60e3; assert.equal(g.claim(), 300);
  g.state.coins = 40; assert.equal(g.freeIn(), 0);
  assert.equal(g.claim(), 300);
});

test('a broken save starts a new game', () => {
  const g = createGame({ getItem: () => '{oops', setItem() { throw new Error('blocked'); } });
  assert.equal(g.state.coins, 1000);
  assert.equal(g.open(0).length, 1);
});

test('items go into empty slots, can be swapped, and leave a loaner behind when sold', () => {
  const mem = {}, store = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, g = createGame(store, () => 0.3);
  assert.ok(Object.values(g.loadout()).every(i => i.loan));
  const [a] = g.open(0), [b] = g.open(0), slot = ARSENAL.slotOf(a.s);
  assert.equal(g.loadout()[slot].i, a.i); assert.ok(g.used(a.i)); assert.ok(g.equip(b.i)); assert.equal(g.loadout()[slot].i, b.i);
  assert.equal(createGame(store).loadout()[slot].i, b.i, 'survives a reload');
  g.sell([b.i]); assert.ok(g.loadout()[slot].loan);
});

test('a save from before the matches gets a loadout, and matches pay out', () => {
  const mem = { 'ten-crates': JSON.stringify({ v: 1, coins: 50, items: [{ s: 0, w: 0.1, p: 1, i: 1, t: 0 }, { s: 5, w: 0.1, p: 1, i: 2, t: 0 }], seen: { 0: 1, 5: 1 }, opened: {}, next: 3, freeAt: 0, sound: true }) };
  const g = quiet(createGame({ getItem: k => mem[k], setItem: (k, v) => { mem[k] = v; } })), slot = ARSENAL.slotOf(5);
  assert.equal(g.loadout()[slot].i, 2, 'the rarest one is taken'); g.played({ coins: 210, won: true, kills: 9, heads: 2, used: { 2: 4 } });
  assert.equal(g.state.coins, 260); assert.deepEqual(g.state.stats, { played: 1, won: 1, kills: 9, heads: 2 }); assert.equal(g.state.items[1].k, 4);
});

test('6 packs, 144 pieces of clothing, 12 sets, every one in reach', () => {
  const { PIECES, SETS, PACKS, SLOTS } = WARDROBE;
  assert.equal(PACKS.length, 6); assert.equal(PIECES.length, 144); assert.equal(SETS.length, 12);
  assert.equal(new Set(PIECES.map(p => p.id)).size, 144); assert.equal(new Set(PIECES.map(p => p.name)).size, 144);
  for (const [slot] of SLOTS) assert.equal(PIECES.filter(p => p.slot === slot).length, 36);
  for (const s of SETS) assert.deepEqual(s.pieces.map(p => p.slot), SLOTS.map(q => q[0]), s.name);
  for (const name of ['Ninja', 'Samurai', 'Gangster']) assert.ok(SETS.some(s => s.name === name));
  for (const p of PACKS) { assert.equal(p.tiers.length, 6); for (const t of p.tiers) assert.ok(t.length); assert.equal(p.cover.filter(r => WARDROBE.get(r)).length, 3, p.name); }
  for (const p of PIECES) { assert.ok(p.f == null || FINISHES.list[p.f], p.name); for (const c of p.c) assert.match(c, /^#[0-9a-f]{6}$/i, p.name); }
});

test('every piece of clothing builds, and a dressed figure keeps to its bones', () => {
  const ok = (g, what) => { for (const k in g.attributes) assert.ok(g.attributes[k].array.every(Number.isFinite), what + ' ' + k); assert.ok(g.index.count > 200, what); const n = g.attributes.position.count; assert.ok(g.index.array.every(i => i < n), what); };
  for (const p of WARDROBE.PIECES) { const g = Figure.piece(p.id); ok(g, p.name); const s = g.boundingBox.max; assert.ok(s.x <= 1.16 && s.y <= 0.81, p.name); assert.equal(g.groups.length, p.f == null ? 1 : 2, p.name); }
  for (const s of [null, ...WARDROBE.SETS]) {
    const { geo, hull } = Figure.dress(s ? WARDROBE.outfit(s) : {}), n = s ? s.name : 'nothing on'; ok(geo, n); ok(hull, n);
    assert.ok(geo.attributes.skinIndex.array.every(b => b < Figure.BN), n);
    assert.equal(geo.groups.reduce((a, q) => a + q.count, 0), geo.index.count, n); assert.equal(geo.groups.length, geo.userData.fins.length, n);
    assert.ok(geo.index.count / 3 < 40000, n + ' is light enough for eight of them');
  }
});

test('a pack gives one piece, a set pack four that belong together', () => {
  const g = quiet(createGame(mem(), seeded(9))); g.state.coins = 1e6;
  for (const p of WARDROBE.PACKS) for (let k = 0; k < 40; k++) {
    const had = g.state.coins, before = { ...g.state.closet }, [d] = g.open(p.index), o = WARDROBE.get(d.c), got = o.pieces || [o];
    assert.equal(o.pack, WARDROBE.PACKS.indexOf(p)); assert.equal(!!o.pieces, !p.slot); assert.equal(got.length, p.slot ? 1 : 4);
    for (const q of got) assert.equal(g.owns(q.id), (before[q.id] || 0) + 1);
    assert.deepEqual(d.fresh, got.filter(q => !before[q.id]).map(q => q.id)); assert.equal(g.state.coins, had - p.price + d.bonus); assert.equal(d.bonus > 0, d.fresh.length > 0);
  }
  assert.equal(g.state.items.length, 0, 'clothes stay out of the inventory');
  g.state.coins = WARDROBE.PACKS[0].price * 3 - 1; assert.equal(g.open(WARDROBE.PACKS[0].index, 3), null); assert.equal(g.state.coins, WARDROBE.PACKS[0].price * 3 - 1);
});

test('packs pay back less than they cost, and rarer means worth more', () => {
  for (const p of WARDROBE.PACKS) {
    const v = p.tiers.map(l => l.reduce((a, o) => a + WARDROBE.value(o), 0) / l.length), back = v.reduce((a, x, t) => a + x * C.TIERS[t].odds, 0) / p.price;
    for (let t = 1; t < 6; t++) assert.ok(v[t] > v[t - 1], p.name); assert.ok(back > 0.5 && back < 1, `${p.name} ${back}`);
  }
});

test('nothing is put on by itself; wearing, taking off and selling clothes', () => {
  const store = mem(), g = createGame(store, seeded(3)), set = WARDROBE.SETS.find(s => s.name === 'Ninja'), ref = 'set:' + set.id, nothing = { hair: null, shirt: null, pants: null, shoes: null };
  g.state.coins = 1e6; g.open(WARDROBE.PACKS[4].index); assert.deepEqual(g.outfit(), nothing);
  assert.equal(g.wear('no such thing'), 0); g.state.closet = {}; assert.equal(g.wear(ref), 0, 'not owned');
  for (const p of set.pieces) g.state.closet[p.id] = 2;
  assert.equal(g.wear(ref), 4); assert.ok(g.wears(ref)); assert.deepEqual(createGame(store).outfit(), WARDROBE.outfit(set), 'survives a reload');
  g.bare('hair'); assert.equal(g.outfit().hair, null); assert.ok(!g.wears(ref)); g.wear(set.pieces[0].id); assert.ok(g.wears(ref));
  const v = WARDROBE.value(set.pieces[1]), c = g.state.coins, sp = g.spares(); assert.equal(sp.n, 4); assert.equal(g.shedSpares(), sp.sum); assert.equal(g.state.coins, c + sp.sum); assert.ok(g.wears(ref), 'spares are never the last one');
  assert.equal(g.shed(set.pieces[1].id), v); assert.equal(g.outfit().shirt, null, 'sold off the back'); assert.equal(g.shed(set.pieces[1].id), 0);
  g.bare(); assert.deepEqual(g.outfit(), nothing);
});

test('odd clothes in a save are cleared away', () => {
  const id = WARDROBE.PIECES.find(p => p.slot === 'shirt').id, m = { 'ten-crates': JSON.stringify({ v: 1, coins: 5, items: [], seen: {}, closet: { [id]: 1, gone: 3 }, wear: { shirt: 'gone', hair: id, shoes: 4 } }) };
  const g = createGame({ getItem: k => m[k], setItem: (k, v) => { m[k] = v; } });
  assert.deepEqual(g.state.closet, { [id]: 1 }); assert.deepEqual(g.outfit(), { hair: null, shirt: null, pants: null, shoes: null }); assert.equal(g.state.coins, 5);
});

test('levels, missions and trophies count, pay once and survive a reload', () => {
  const st = mem(), g = createGame(st, seeded(8)); assert.equal(g.rank().level, 1); assert.equal(g.quests().length, 3);
  for (const m of RANKS.MISSIONS) for (let d = 0; d < 3; d++) assert.ok(!/#/.test(RANKS.wording({ id: m.id, d })), m.id);
  /* Something that finishes every mission there is. */
  const all = Object.fromEntries(RANKS.MISSIONS.map(m => [m.key, 1000])), want = g.quests(), coins = g.state.coins;
  const r = g.played({ coins: 10, won: true, kills: 30, heads: 4, xp: 1300, tally: all, streak: 6, mode: 'team' });
  assert.equal(r.done.length, 3); assert.deepEqual(r.steps.map(s => s.text), want.map(q => q.text)); assert.ok(r.steps.every(s => s.done && s.to === s.goal));
  const xp = 1300 + r.done.reduce((a, d) => a + d.xp, 0); assert.equal(g.state.xp, xp); assert.equal(r.ups[r.ups.length - 1].level, g.rank().level); assert.ok(r.ups.length >= 2);
  assert.equal(g.state.coins, coins + 10 + [...r.done, ...r.trophies, ...r.ups].reduce((a, d) => a + d.coins, 0)); assert.ok(r.trophies.length > 5);
  const again = g.played({ coins: 0, won: false, kills: 0, heads: 0 }); assert.equal(again.trophies.length, 0, 'a trophy pays once'); assert.equal(g.quests().length, 3);
  const h = createGame(st, seeded(2)); assert.equal(h.state.xp, g.state.xp); assert.deepEqual(h.quests(), g.quests()); assert.equal(h.total('type:rifle'), 1000);
  const q = h.quests(); assert.ok(h.swap(1)); assert.equal(h.quests().length, 3); assert.notEqual(h.quests()[1].text, q[1].text); assert.equal(h.swap(0), false, 'one swap per match');
});

test('a key opens one crate for nothing', () => {
  const g = createGame(mem(), seeded(4)); assert.equal(g.open(9, 1, true), null); g.state.keys = 1; g.state.coins = 0;
  assert.equal(g.open(9, 3, true), null); assert.equal(g.open(9, 1, true).length, 1); assert.equal(g.state.keys, 0); assert.equal(g.open(9, 1, true), null);
});

test('a save from before the levels keeps what it had', () => {
  const m = { 'ten-crates': JSON.stringify({ v: 1, coins: 50, items: [], seen: {}, opened: { sidekick: 12 }, next: 3, freeAt: 0, sound: true, load: {}, stats: { played: 20, won: 6, kills: 140, heads: 20 }, set: { map: 'dock', mode: 'ffa', level: 2, sens: 1, auto: false } }) };
  const g = createGame({ getItem: k => m[k], setItem: (k, v) => { m[k] = v; } }, seeded(6)); assert.equal(g.total('kills'), 140); assert.equal(g.total('opened'), 12); assert.equal(g.state.set.auto, false); assert.equal(g.state.set.marks, true);
  const r = g.played({ coins: 0, won: false, kills: 1, heads: 0 }); assert.deepEqual(r.trophies.map(t => t.key).sort(), ['kills', 'opened', 'won']);
});
