/* node --test ten-crates/test/game.test.js */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const js = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
globalThis.window ??= globalThis; globalThis.self ??= globalThis;
for (const f of ['vendor/three.min.js', 'js/kit.js', 'js/models-guns.js', 'js/models-gear.js', 'js/finishes.js', 'js/catalog.js', 'js/arsenal.js', 'js/game.js']) vm.runInThisContext(js(f), { filename: f });
const { CATALOG: C, FINISHES, MODELS, Kit, createGame } = globalThis;
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const seeded = (s = 1) => () => { s = (s * 48271) % 2147483647; return s / 2147483647; };

test('10 crates, 100 categories, 600 skins, 60 finishes', () => {
  assert.equal(C.CRATES.length, 10);
  assert.equal(C.CATS.length, 100);
  assert.equal(new Set(C.CATS.map(c => c.model)).size, 100);
  assert.equal(new Set(C.CATS.map(c => c.name)).size, 100);
  assert.equal(C.SKINS.length, 600);
  assert.equal(new Set(C.SKINS.map(s => s.cat + '|' + s.name)).size, 600);
  for (let t = 0; t < 6; t++) assert.equal(FINISHES.list.filter(f => f.tier === t).length, 10);
  for (const c of C.CRATES) for (let t = 0; t < 6; t++) assert.equal(new Set(c.cats.map(k => k.skins[t].finish)).size, 10, c.name);
});

test('every category builds a finite model with a skinnable surface', () => {
  for (const c of C.CATS) {
    const m = new Kit.Model(); MODELS[c.model](m);
    assert.ok(m.parts.paint.p.length > 300, c.model);
    const g = m.build({ tilt: c.tilt });
    for (const k of ['position', 'normal', 'uv']) assert.ok(g.attributes[k].array.every(Number.isFinite), c.model + ' ' + k);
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
  const st = mem(), g = createGame(st, seeded(3));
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
  const put = (t, n) => { for (let i = 0; i < n; i++) g.state.items.push({ i: g.state.next++, s: C.CATS[i].skins[t].id, w: 0.2, p: 1, t: 0 }); };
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
  const g = createGame({ getItem: k => mem[k], setItem: (k, v) => { mem[k] = v; } }), slot = ARSENAL.slotOf(5);
  assert.equal(g.loadout()[slot].i, 2, 'the rarest one is taken'); g.played({ coins: 210, won: true, kills: 9, heads: 2, used: { 2: 4 } });
  assert.equal(g.state.coins, 260); assert.deepEqual(g.state.stats, { played: 1, won: 1, kills: 9, heads: 2 }); assert.equal(g.state.items[1].k, 4);
});
