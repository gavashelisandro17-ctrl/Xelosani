/* Runs whole matches without a browser: node --test ten-crates/test/match.test.js */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const js = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
globalThis.window = globalThis.self = globalThis;
for (const f of ['vendor/three.min.js', 'js/kit.js', 'js/trim.js', 'js/models-guns.js', 'js/models-trim.js', 'js/models-gear.js', 'js/finishes.js', 'js/catalog.js', 'js/wardrobe.js', 'js/hands.js', 'js/figure.js', 'js/arsenal.js', 'js/moves.js', 'js/rig.js', 'js/world.js', 'js/maps.js', 'js/match.js']) vm.runInThisContext(js(f), { filename: f });
const seeded = s => () => (s = (s * 48271) % 2147483647) / 2147483647;
const run = (m, seconds = 1e4, each) => { const out = []; for (let i = 0; i < seconds * 60 && !m.over; i++) { if (each) each(i); m.step(1 / 60); out.push(...m.events.splice(0)); } return out; };
/* A quiet range: you, one bot that does nothing, and any weapon you like. */
const range = (model, o = {}) => {
  const map = MAPS[0], skin = CATALOG.CATS.find(c => c.model === model).skins[0].id, slot = ARSENAL.slotOf(skin), m = MATCH.create({ map, bots: 1, level: 2, random: seeded(3), loadout: { [slot]: { s: skin, w: 0.1, p: 1, i: 7 } }, ...o }), [me, bot] = m.ps;
  bot.ai = null; const a = ARSENAL.of(skin); Object.assign(me, { x: -20, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0, safe: 0, swap: 0, cur: Math.max(0, ['primary', 'sidearm', 'melee'].indexOf(slot)) });
  const d = a.act === 'melee' ? 1.6 : 6; Object.assign(bot, { x: me.x + d, y: 0, z: 0, yaw: Math.PI / 2, safe: 0 }); return { m, me, bot, a };
};

test('every category has complete battle data', () => {
  assert.equal(ARSENAL.list.length, 100);
  const slots = ARSENAL.SLOTS.map(s => s[0]);
  for (const a of ARSENAL.list) {
    assert.ok(slots.includes(a.slot), a.model); assert.ok(ARSENAL.facts(a).length);
    if (a.act === 'gear') { assert.ok(a.text); continue; }
    assert.ok(a.dmg > 0 && a.rpm > 0 && a.move > 0.6, a.model); if (a.act !== 'melee') assert.ok(a.mag > 0 && a.reload > 0, a.model);
    const t = ARSENAL.seconds(a); assert.ok(t >= 0 && t < 2.2, `${a.model} needs ${t.toFixed(2)} s`);
  }
  for (const s of slots) assert.equal(ARSENAL.slotOf(ARSENAL.LOAN[s].s), s);
});

test('maps: spawns and spots are free and connected', () => {
  for (const map of MAPS) {
    const w = createWorld(map), all = [...map.spawns.map(s => [s.x, s.y, s.z]), ...map.spots];
    for (const [x, y, z] of all) assert.equal(w.at(x, y + 0.05, z, 0.34, 1.7), null, `${map.id} ${x},${z} is inside something`);
    for (const s of map.spawns.filter(s => s.team === 0)) for (const e of map.spawns.filter(s => s.team === 1)) assert.ok(w.path(s.x, s.y, s.z, e.x, e.y, e.z), `${map.id}: no way across`);
    for (const p of map.spots) assert.ok(w.path(...all[0], ...p), `${map.id}: spot ${p} cannot be reached`);
    assert.equal(map.spawns.filter(s => s.team === 0).length, map.spawns.filter(s => s.team === 1).length);
  }
});

test('whole matches finish in every mode on every map', () => {
  for (const map of MAPS) for (const { id: mode } of MATCH.MODES) {
    const m = MATCH.create({ map, mode, level: 1, random: seeded(11), watch: true }), ev = run(m, 500), kills = ev.filter(e => e.e === 'kill').length;
    assert.ok(m.over, `${map.id} ${mode} never ended`); assert.ok(kills > 15, `${map.id} ${mode}: only ${kills} takedowns`);
    assert.ok(m.time <= m.mode.time + 1); for (const p of m.ps) { assert.ok(Number.isFinite(p.x + p.y + p.z)); assert.ok(p.y > -1 && Math.abs(p.x) <= m.world.HX && Math.abs(p.z) <= m.world.HZ, 'left the map'); }
    if (mode === 'team') assert.equal(m.over.won, m.score(0) === m.score(1) ? -1 : m.score(0) > m.score(1) ? 0 : 1);
    if (mode === 'gun') assert.equal(m.ladder.length, 15);
  }
});

test('every weapon takes down a standing target', () => {
  for (const a of ARSENAL.list) {
    if (a.act === 'gear') continue; const { m, me, bot } = range(a.model); let t = 0;
    /* Aim at the chest, a little higher for things that drop. */
    for (; t < 600 && !bot.dead; t++) { me.hp = 100; me.dead = false; const d = Math.hypot(bot.x - me.x, bot.z - me.z), y = bot.y + 1 - m.eye(me) + (a.act === 'shot' ? a.fall * (d / a.speed) ** 2 / 2 : 0); me.yaw = Math.atan2(-(bot.x - me.x), -(bot.z - me.z)); me.pitch = Math.atan2(y, d); me.in.aim = true; me.in.fire = t % 2 === 0 || !!a.auto; m.step(1 / 60); }
    assert.ok(bot.dead, `${a.model} did nothing in ten seconds`); assert.equal(me.kills, 1, a.model); assert.equal(me.used[7], 1, `${a.model}: takedown not counted for the item`);
  }
});

test('walls stop bullets, and headshots count for more', () => {
  const { m, me, bot, a } = range('fieldrifle'); me.ads = 1; me.in.aim = true;
  bot.x = 20; me.in.fire = true; m.step(1 / 60); assert.equal(bot.hp, 100, 'shot through the middle of the map');
  const hit = head => { const r = range('scout'); r.me.ads = 1; r.me.in.aim = true; r.me.pitch = Math.atan2((head ? r.bot.h - 0.18 : 1) - (r.m.eye(r.me) - r.me.y), 6); r.me.in.fire = true; const ev = []; r.m.step(1 / 60); ev.push(...r.m.events); return ev.find(e => e.e === 'hurt').n; };
  assert.ok(hit(true) > hit(false) * 1.5); assert.ok(a.head > 1);
});

test('gear does what it says', () => {
  const use = (model, prep) => { const r = range(model); r.me.gearT = 0; if (prep) prep(r); r.me.in.gear = true; r.m.step(1 / 60); return r; };
  assert.equal(use('medkit', r => { r.me.hp = 20; }).me.hp, 100); assert.ok(use('radio').bot.mark > 0); assert.ok(use('flashlight').bot.flash > 0); assert.ok(use('binoculars').bot.mark > 0); assert.ok(use('shield').me.shieldT > 0);
  assert.equal(use('charge').m.mines.length, 1); const s = use('smoke'); run(s.m, 2); assert.equal(s.m.clouds.length, 1); const f = use('frag'); assert.equal(f.m.shots.length, 1); const ev = run(f.m, 2); assert.ok(ev.some(e => e.e === 'blast'));
  assert.ok(use('medkit').me.gearT <= 0, 'a medkit at full health is not used up');
});

test('coins follow from what you did', () => {
  const m = MATCH.create({ map: MAPS[0], mode: 'team', level: 2, random: seeded(5) }), me = m.me; me.kills = 40; me.coins = 40 * MATCH.PAY.kill; m.finish();
  assert.equal(m.over.mine, true); assert.equal(m.over.coins, (400 + MATCH.PAY.win) * MATCH.LEVELS[2].pay);
});

test('every weapon can be held, swung or loaded', () => {
  const finite = (name, rows) => rows.forEach((k, i) => {
    assert.ok(k.every(v => typeof v !== 'number' || Number.isFinite(v)), `${name}: key ${i} has a hole`);
    if (i) assert.ok(k[0] >= rows[i - 1][0], `${name}: key ${i} goes back in time`);
  });
  for (const a of ARSENAL.list) {
    if (a.slot === 'gear') continue;
    const w = MOVES.weapon(a.cat), name = a.model;
    assert.ok(w.F.R && w.F.R.p.toArray().every(Number.isFinite), `${name}: nowhere for the right hand`);
    for (const k in w.parts) assert.ok(w.parts[k].attributes.position.count > 0, `${name}: ${k} is empty`);
    if (a.act === 'melee' && !a.level) {
      const rest = MOVES.restOf(w);
      for (let n = 0; n < 4; n++) {
        const keys = MOVES.swing(w, n); finite(name, keys);
        assert.ok(keys.some(k => Math.abs(k[0] - Math.max(0.05, a.wind || 0.05)) < 1e-6), `${name}: the blade is late for its own hit`);
        assert.deepEqual(keys[keys.length - 1].slice(1), rest, `${name}: a swing ends where the next one starts`);
        assert.ok(keys[keys.length - 1][0] <= Math.max(60 / a.rpm, 0.2), `${name}: a swing outlasts the weapon`);
      }
      continue;
    }
    if (!a.reload) continue;
    for (const empty of [true, false]) {
      const p = MOVES.plan(w, empty, empty ? a.mag : 1), S = Rig.create(false);
      for (const k of ['L', 'R']) if (p[k]) finite(`${name} ${k}`, p[k]); for (const k in p.X) if (p.X[k]) finite(`${name} ${k}`, p.X[k]);
      assert.ok(p.cues.some(c => c[1] !== 'spill'), `${name}: loads without a sound`);
      let heard = 0; for (let t = 0; t <= 100; t++) { S.step(w, { load: t / 100, empty, missing: empty ? a.mag : 1, since: 9, ammo: empty ? 0 : 1, trigger: 0, spin: 0 }); heard += S.cues.length; assert.ok([...S.R.p.toArray(), ...(S.two ? S.L.p.toArray() : []), ...S.g].every(Number.isFinite), `${name}: lost a hand at ${t}%`); }
      assert.equal(heard, p.cues.length, `${name}: a sound was skipped or played twice`);
      const R = S.R.p.clone(); S.step(w, { load: -1, empty: false, missing: 1, since: 9, ammo: a.mag, trigger: 0, spin: 0 }); assert.ok(R.distanceTo(S.R.p) < 0.03, `${name}: the right hand jumps after loading`);
    }
  }
});
