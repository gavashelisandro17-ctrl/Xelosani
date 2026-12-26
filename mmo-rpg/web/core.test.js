// node --test core.test.js
const test = require('node:test'), assert = require('node:assert');
const C = require('./core.js');

const nearest = (w, p, kind) => w.entities.filter(e => e.kind === kind && e.hp > 0).sort((a, b) => C.dist(a, p) - C.dist(b, p))[0];

function walkTo(w, p, to) {       // like a simple human: side-step obstacles in the way
  const l = C.dist(p, to) || 1;
  let dx = (to.x - p.x) / l, dz = (to.z - p.z) / l;
  for (const o of w.map.props) {
    const rx = o.x - p.x, rz = o.z - p.z, ahead = rx * dx + rz * dz, side = rx * dz - rz * dx;
    if (ahead > 0 && ahead < o.r + 2 && Math.abs(side) < o.r + 0.6) {
      const s = side > 0 ? -1.5 : 1.5;
      [dx, dz] = [dx + dz * s, dz - dx * s];
      break;
    }
  }
  w.setMove(p, dx, dz);
}

for (const seed of [1, 2, 3, 4, 5]) test('a bot finishes every quest, map ' + seed, () => {
  const w = new C.World(seed), p = w.addPlayer('Bot');
  let time = 0, deaths = 0;
  while (C.QUESTS[p.quest] && time < 1500) {
    time += C.TICK;
    const m = nearest(w, p, C.QUESTS[p.quest].target);
    if (!m || (p.hp < p.maxHp * 0.8 && C.dist(m, p) > 14)) w.setMove(p, 0, 0);
    else {
      const gap = C.dist(m, p) - m.radius;
      if (gap > 2) walkTo(w, p, m); else w.setMove(p, 0, 0);
      if (p.hp < p.maxHp * 0.5) w.cast(p, 'heal');
      if (gap < 18 && p.mana >= 32) w.cast(p, 'firebolt', m.id);
      if (gap < 2.5) w.cast(p, 'slash', m.id);
    }
    w.tick();
    deaths += w.events.filter(e => e.type === 'death' && e.target === p).length;
    w.events.length = 0;
  }
  assert.equal(p.quest, 3, `stuck at quest ${p.quest}, ${p.x.toFixed()},${p.z.toFixed()}`);
  assert.ok(deaths <= 3, deaths + ' deaths');
  assert.ok(time > 60 && time < 900, time + 's');
});

test('nobody ends up inside an obstacle or outside the world', () => {
  const w = new C.World(1), p = w.addPlayer('A'), rng = C.random(9);
  for (let i = 0; i < 20000; i++) {
    if (i % 60 === 0) { const a = rng() * 6.28; w.setMove(p, Math.sin(a), Math.cos(a)); }
    w.tick(); w.events.length = 0;
    assert.ok(C.len(p.x, p.z) <= C.PLAYABLE + 0.01);
    for (const o of w.map.props) assert.ok(C.dist(p, o) >= o.r + p.radius - 0.02);
  }
});

test('bad commands and broken saves are handled', () => {
  const w = new C.World(1), p = w.addPlayer('A', { level: 9999, xp: -5, quest: 'x', questCount: 1e9 });
  assert.deepEqual([p.level, p.xp, p.quest, p.questCount], [1, 0, 0, 0]);
  w.setMove(p, 1000, 0); w.tick();
  assert.ok(C.dist(p, { x: p.px, z: p.pz }) <= C.PLAYER.speed * C.TICK * 1.01);
  w.setMove(p, NaN, 0); w.tick();
  assert.ok(Number.isFinite(p.x));
  assert.equal(w.cast(p, 'firebolt', nearest(w, p, 'golem').id), false);
  assert.equal(w.cast(p, 'nope'), false);
  const q = w.addPlayer('B', { level: 4, xp: 10, quest: 1, questCount: 3 });
  assert.deepEqual([q.level, q.xp, q.quest, q.questCount, q.maxHp], [4, 10, 1, 3, 160]);
});

test('death sends the player home and mobs go back', () => {
  const w = new C.World(1), p = w.addPlayer('A');
  for (let i = 0; i < 3600 && p.hp > 0; i++) { walkTo(w, p, nearest(w, p, 'golem')); w.tick(); }
  assert.equal(p.hp, 0);
  w.setMove(p, 0, 0);
  for (let i = 0; i < 900; i++) w.tick();
  assert.ok(p.hp > 0 && C.len(p.x, p.z) < C.VILLAGE);
  const g = nearest(w, p, 'golem');
  assert.ok(C.dist(g, C.CAMPS[2]) < 6 && g.hp === g.maxHp);
});
