/* Runs whole matches without a browser: node --test ten-crates/test/match.test.js */
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const js = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
globalThis.window = globalThis.self = globalThis;
for (const f of ['vendor/three.min.js', 'js/kit.js', 'js/trim.js', 'js/models-guns.js', 'js/models-trim.js', 'js/models-gear.js', 'js/finishes.js', 'js/catalog.js', 'js/wardrobe.js', 'js/hands.js', 'js/figure.js', 'js/arsenal.js', 'js/blades.js', 'js/moves.js', 'js/rig.js', 'js/ranks.js', 'js/world.js', 'js/maps.js', 'js/match.js']) vm.runInThisContext(js(f), { filename: f });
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
    /* Everything a mode needs is there, stands free and can be walked to. */
    const y0 = map.base[2] || 0, places = [['base', map.base[0], y0, map.base[1]], ['heart', ...map.heart], ...map.rings.map(q => ['ring', ...q]), ...map.items, ...map.drops.map(q => ['drop', ...q]), ...map.pads.flatMap(b => [['pad', b.x, b.y, b.z], ['landing', ...b.to]])];
    for (const [k, x, y, z] of places) { if (k !== 'ring') assert.equal(w.at(x, y + 0.05, z, 0.34, 1.7), null, `${map.id}: ${k} at ${x},${y},${z} is inside something`); const h = w.ray(x, y + 0.3, z, 0.0001, -1, 0.0001, 9); if (k !== 'ring') assert.ok(h && Math.abs(h.t - 0.3) < 0.02, `${map.id}: ${k} at ${x},${y},${z} does not touch the floor`); const p = w.path(...all[0], x, y, z), e = p && p[p.length - 1]; assert.ok(p && Math.hypot(e[0] - x, e[2] - z) < (k === 'ring' ? 3.2 : 0.8) && Math.abs(e[1] - y) < 0.3, `${map.id}: no way to the ${k} at ${x},${y},${z}`); }
    for (const [x, y, z] of map.drops) assert.equal(w.ray(x, y + 0.5, z, 0.0001, 1, 0.0001, 40), null, `${map.id}: a supply crate would hit the roof at ${x},${z}`);
    assert.ok(map.items.length >= 6 && map.drops.length >= 6 && map.rings.length >= 3);
  }
});

test('whole matches finish in every mode on every map', () => {
  for (const map of MAPS) for (const { id: mode } of MATCH.MODES) {
    const m = MATCH.create({ map, mode, level: 1, random: seeded(11), watch: true }), ev = run(m, 500), kills = ev.filter(e => e.e === 'kill').length;
    assert.ok(m.over, `${map.id} ${mode} never ended`); assert.ok(kills > (mode === 'waves' ? 4 : 12), `${map.id} ${mode}: only ${kills} takedowns`);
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
      const rest = MOVES.restOf(w), own = BLADES[a.model];
      const whole = (what, m) => { finite(`${name} ${what}`, m.k); for (const k of ['turn', 'flip', 'toss', 'open', 'L']) if (m[k]) finite(`${name} ${what} ${k}`, m[k]); for (const k in m.X) { assert.ok(w.parts[k], `${name} ${what}: no part called ${k}`); finite(`${name} ${what} ${k}`, m.X[k]); } };
      for (let n = 0; n < 4; n++) {
        const m = MOVES.swing(w, n), keys = m.k; whole('swing', m);
        assert.ok(keys.some(k => Math.abs(k[0] - Math.max(0.05, a.wind || 0.05)) < 1e-6), `${name}: the blade is late for its own hit`);
        assert.deepEqual(keys[keys.length - 1].slice(1), rest, `${name}: a swing ends where the next one starts`);
        assert.ok(m.T <= Math.max(60 / a.rpm, 0.2), `${name}: a swing outlasts the weapon`);
      }
      if (own) for (const k of ['draw', 'look', 'idle']) if (own[k]) whole(k, MOVES.motion(w, k));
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

test('no two blades are held or used alike', () => {
  const blades = ARSENAL.list.filter(a => a.act === 'melee' && !a.level), knives = blades.filter(a => a.type === 'knife'), seen = new Map(), once = (what, name, v) => { const k = what + JSON.stringify(v); assert.ok(!seen.has(k), `${name} and ${seen.get(k)} share their ${what}`); seen.set(k, name); };
  assert.equal(knives.length, 10);
  for (const a of knives) {
    const b = BLADES[a.model], w = MOVES.weapon(a.cat), S = MOVES.actor(); assert.ok(b && b.cuts.length === 3 && b.draw && b.look && b.idle, `${a.model}: something is missing`);
    once('grip', a.model, b.grip); once('rest', a.model, b.rest); once('stance', a.model, b.body); for (const c of b.cuts) once('cut', a.model, c.k); for (const k of ['draw', 'look', 'idle']) once(k, a.model, b[k].k);
    /* Whatever it does, it is back in the hand at the end. */
    S.take(w); for (const k of ['draw', 'swing', 'swing', 'swing', 'look', 'idle']) { if (k !== 'draw') assert.ok(S.play(k)); assert.equal(S.kind, k); const T = S.c.T; for (let t = 0; t < T + 0.4; t += 1 / 60) { S.step(1 / 60); assert.ok([...S.now, S.turn, S.flip, S.toss, S.open, ...Object.values(S.X)].every(Number.isFinite), `${a.model}: ${k}`); } assert.deepEqual([...S.now], b.rest); assert.ok(!S.c && !S.flip && !S.toss && !S.open && Math.abs(S.turn) < 0.02, `${a.model}: not back after ${k}`); }
    for (const c of [...b.cuts, b.draw, b.look, b.idle]) { const t = c.turn, x = t && t[t.length - 1][1] / (2 * Math.PI); if (t) assert.ok(Math.abs(x - Math.round(x)) < 1e-6, `${a.model}: stops half way round`); if (c.flip) assert.equal(c.flip[c.flip.length - 1][1], 0); }
  }
  for (const a of blades) { const w = MOVES.weapon(a.cat); once('way with it', a.model, [MOVES.restOf(w), ...[0, 1, 2].map(n => MOVES.swing(w, n).k)]); }
});

/* Two people and a map, nobody thinking. */
const pair = (mode, map = MAPS[0], o = {}) => { const m = MATCH.create({ map, mode, level: 1, random: seeded(7), ...(mode === 'waves' ? {} : { bots: 1 }), ...o }); for (const p of m.ps) { p.ai = null; p.safe = 0; } return { m, me: m.ps[0], foe: m.ps[1] }; };
const go = (m, seconds, each) => { const out = []; for (let i = 0; i < seconds * 60; i++) { if (each) each(i); m.step(1 / 60); out.push(...m.events.splice(0)); } return out; };
const names = l => l.map(e => e.e);

test('Crate run: take it, lose it, bring it home', () => {
  const { m, me, foe } = pair('crate'), C = m.crate, [hx, hy, hz] = m.map.heart; Object.assign(foe, { x: 20, z: 12 }); go(m, 7);
  Object.assign(me, { x: hx, y: hy, z: hz }); assert.ok(names(go(m, 0.1)).includes('taken')); assert.equal(C.by, me);
  me.hp = 1; foe.team = 1; Object.assign(me, { x: -6, y: 0, z: 13 }); m.step(1 / 60); me.dead = true; me.back = 99; assert.ok(names(go(m, 0.1)).includes('dropped')); assert.equal(C.by, null); assert.ok(Math.hypot(C.x + 6, C.z - 13) < 0.5);
  me.dead = false; me.hp = 100; go(m, 0.1); assert.equal(C.by, me); const [bx, bz] = m.map.base; Object.assign(me, { x: bx, y: 0, z: bz }); const e = names(go(m, 0.1)); assert.ok(e.includes('run')); assert.equal(m.score(0), 1); assert.equal(me.tally.runs, 1);
  go(m, 6); C.back = 0; C.caps[0] = 3; Object.assign(me, { x: hx, y: hy, z: hz }); go(m, 0.1); Object.assign(me, { x: bx, y: 0, z: bz }); go(m, 0.1); assert.ok(m.over && m.over.mine);
});

test('Hold the spot: only a side on its own scores, and the ring moves', () => {
  const { m, me, foe } = pair('hold'), Z = m.ring; Object.assign(foe, { x: 20, y: 0, z: 0 }); const put = p => Object.assign(p, { x: Z.x + 1.6, y: Z.y, z: Z.z, vx: 0, vz: 0, hp: 100 });
  put(me); go(m, 3, () => put(me)); const s = m.score(0); assert.ok(s >= 2 && m.score(1) === 0); assert.ok(me.tally.hold > 2.5);
  go(m, 3, () => { put(me); put(foe); foe.x += 1; }); assert.ok(m.score(0) - s <= 1, 'contested: nobody scores'); const at = [Z.x, Z.z]; Object.assign(foe, { x: 20, y: 0, z: 0 }); go(m, MATCH.RING); assert.notDeepEqual([Z.x, Z.z], at);
});

test('Waves: they come, they grow, giants on the fifth, and you lose when everybody is down', () => {
  const m = MATCH.create({ map: MAPS[0], mode: 'waves', level: 0, random: seeded(3) }), seen = []; let giants = 0, most = 0;
  /* Everything falls over by itself after a moment. */
  for (let i = 0; i < 60 * 1200 && !m.over; i++) { m.step(1 / 60); for (const p of m.ps) { if (!p.kind) { p.hp = p.max; continue; } if (!p.dead && i % 40 === 0) p.hp = Math.min(p.hp, 1); } most = Math.max(most, m.ps.filter(p => p.kind && !p.dead).length); for (const e of m.events.splice(0)) { if (e.e === 'wave') seen.push(e.count); if (e.e === 'giant') { giants++; assert.ok(e.p.max > 900 && e.p.size > 2); } } if (m.waves.rest > 1) m.waves.rest = 1; if (i % 60 === 0) for (const p of m.ps) if (p.kind && !p.dead && p.hp <= 1) { p.dead = true; p.back = 0.5; } }
  assert.equal(seen.length, 10); assert.equal(giants, 2); assert.ok(seen[9] > seen[0]); assert.ok(most <= 8); assert.ok(m.over.mine && m.score(0) === 10); assert.ok(m.over.xp > 0);
  const { m: n } = pair('waves'); go(n, 6); for (const p of n.ps) if (!p.kind) p.dead = true, p.back = 9; go(n, 0.2); assert.ok(n.over && !n.over.mine);
});

test('sliding, climbing, launch pads, ice and lava', () => {
  const flat = MAPS.find(m => m.id === 'cold-snap'), { m, me, foe } = pair('ffa', flat); foe.dead = true; foe.back = 1e9;
  const from = (x, z, yaw, y = 0) => { Object.assign(me, { x, y, z, vx: 0, vy: 0, vz: 0, yaw, h: 1.75, hp: 100, ground: true, low: false, slideT: 0, slideCool: 0, safe: 0 }); me.in = {}; };
  /* A run of a second and a half, then letting go, on snow and on ice. */
  const glide = (x, z) => { from(x, z, 0); go(m, 0.7, () => { me.in.mz = 1; me.in.run = true; }); const a = me.z; me.in = {}; go(m, 0.6); return a - me.z; };
  const snow = glide(-19.4, 6), ice = glide(-5.5, 6.8); assert.ok(ice > snow * 1.8, `ice carries on: ${ice} m, snow ${snow} m`);
  from(-19.4, 6, 0); go(m, 0.7, () => { me.in.mz = 1; me.in.run = true; }); me.in.crouch = true; let ev = go(m, 0.3); assert.ok(names(ev).includes('slide')); assert.ok(me.h < 1.3 && Math.hypot(me.vx, me.vz) > 6); go(m, 1.5); assert.equal(me.slideT, 0); assert.ok(Math.hypot(me.vx, me.vz) < 4);
  /* A wall of two metres is too high to jump, but not to climb. */
  const dock = pair('ffa', flat), q = dock.me; dock.foe.dead = true; dock.foe.back = 1e9; Object.assign(q, { x: -13, y: 0, z: 6.6, vx: 0, vz: 0, yaw: 0 }); q.in = {}; ev = go(dock.m, 1.4, i => { q.in.mz = 1; if (i === 6) q.in.jump = true; }); assert.ok(names(ev).includes('climb')); assert.ok(q.y > 2.1 || q.z < 4.2, `ended at ${q.z}, ${q.y}`);
  for (const map of MAPS) for (const b of map.pads) { const r = pair('ffa', map), p = r.me; r.foe.dead = true; r.foe.back = 1e9; Object.assign(p, { x: b.x, y: b.y, z: b.z, vx: 0, vy: 0, vz: 0, ground: true }); let t = 0; do r.m.step(1 / 60); while (!p.ground && ++t < 300); assert.ok(Math.hypot(p.x - b.to[0], p.z - b.to[2]) < 0.6 && Math.abs(p.y - b.to[1]) < 0.1, `${map.id}: pad at ${b.x},${b.z} misses`); assert.equal(p.tally.pads, 1); }
  const hot = MAPS.find(m => m.lava), r = pair('ffa', hot), p = r.me; r.foe.dead = true; r.foe.back = 1e9; Object.assign(p, { x: -10, y: 0, z: 3.4, vx: 0, vz: 0, hp: 100 }); ev = go(r.m, 0.2); assert.ok(names(ev).includes('burn')); assert.ok(p.hp < 80 && p.vy > 0, 'lava throws you up'); go(r.m, 6); assert.ok(p.deaths >= 1);
});

test('armour, power-ups, pickups, supply drops and medals', () => {
  const { m, me, foe, } = pair('team'); const near = () => { Object.assign(me, { x: -20, y: 0, z: 0, yaw: -Math.PI / 2, pitch: -0.1, hp: 100, safe: 0, swap: 0, cur: 0, cool: 0, ads: 1, bloom: 0, px: 0, py: 0 }); me.in.aim = true; Object.assign(foe, { x: -14, y: 0, z: 0, vx: 0, vz: 0, hp: 100, safe: 0, dead: false }); };
  near(); me.in.fire = true; let n0 = 0; for (const e of go(m, 0.02)) if (e.e === 'hit') n0 = e.n; assert.ok(n0 > 0); near(); foe.armor = 100; me.cool = 0; me.hold = false; const e1 = go(m, 0.02).find(e => e.e === 'hit'); assert.ok(e1.n < n0 * 0.5); near(); foe.armor = 0; m.give(me, 'rage'); m.events.length = 0; me.cool = 0; const e2 = go(m, 0.02).find(e => e.e === 'hit'); assert.ok(e2.n > n0 * 1.8);
  me.in = {}; m.give(me, 'armor'); assert.equal(me.armor, 100); m.give(me, 'scan'); assert.ok(foe.mark > 0); m.give(me, 'rain'); const ev = go(m, 9); assert.ok(names(ev).filter(n => n === 'blast').length >= 5);
  const it = m.items.find(i => i.k === 'health'); Object.assign(me, { x: it.x, y: it.y, z: it.z, hp: 30, hurtAt: m.time, dead: false }); assert.ok(names(go(m, 0.05)).includes('item')); assert.ok(me.hp >= 80); assert.ok(it.t > 0);
  let d; for (let i = 0; i < 60 * 60 && !(d = m.drops.find(d => d.down)); i++) { me.hp = 100; me.dead = false; m.step(1 / 60); } assert.ok(d, 'no supply crate came down'); m.events.length = 0; Object.assign(me, { x: d.x, y: d.y, z: d.z, dead: false }); const got = go(m, 0.05); assert.ok(names(got).includes('supply')); assert.ok(got.some(e => e.e === 'medal' && e.id === 'supply')); assert.equal(me.tally.supplies, 1);
  const r = pair('ffa'), a = r.me, b = r.foe, ids = []; r.m.events.length = 0; for (let k = 0; k < 3; k++) { Object.assign(a, { x: -20, y: 0, z: 0, yaw: -Math.PI / 2, pitch: -0.03, hp: 10, hurtAt: r.m.time, swap: 0, cur: 0, dead: false, load: 0 }); a.guns[0].ammo = 9; Object.assign(b, { x: -14, y: 0, z: 0, hp: 1, safe: 0, dead: false, vx: 0, vz: 0 }); a.in.aim = true; a.ads = 1; a.bloom = a.px = a.py = 0; a.in.fire = true; ids.push(...go(r.m, 0.05).filter(e => e.e === 'medal').map(e => e.id)); a.in.fire = false; go(r.m, 0.4); }
  for (const id of ['first', 'thread', 'double', 'triple']) assert.ok(ids.includes(id), `${id} missing from ${ids}`); assert.equal(ids.filter(i => i === 'first').length, 1); assert.equal(a.tally['m:double'], 1);
});
