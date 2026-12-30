'use strict';
/* შვიდივე ბოსი: მარტივი ბოტი იმ აღჭურვილობით იბრძვის, რომელიც მოთამაშეს ამ დროს აქვს.
   ვამოწმებთ, რომ ბრძოლა იწყება სწორ ადგილას, სრულდება გონივრულ დროში და ფრთას ტოვებს. */
const { test } = require('node:test'), assert = require('node:assert/strict'); const { sim } = require('./load.js');
/* იარაღი, აბჯარი, სიცოცხლე, წრთობა, ისარი */
const KIT = { ocho: ['bow_wood', 'bronze', 2, 0, 'arrow', 60], devi: ['bow_iron', 'chain', 1, 0, 'arrow_fire', 60], veshapi: ['bow_iron', 'chain', 3, 1, 'arrow_fire', 120], kaji: ['bow_ibex', 'bulat', 5, 1, 'arrow_bulat', 120], pask: ['bow_ibex', 'bulat', 7, 3, 'arrow_bulat', 120], rokapi: ['bow_sky', 'sky', 10, 3, 'arrow_sky', 200], gvel: ['bow_almuri', 'almuri', 13, 4, 'arrow_sky', 200] };

for (const k in KIT) test('ბოსი: ' + k, async () => {
  const L = await sim({ seed: +process.env.SEED || 7, luck: +process.env.LUCK || 1 }); L.ctx.K = k; L.ctx.KIT = KIT[k]; const r = L.run(`(() => {
    const p = G.p, w = G.w, m = w.meta, i = BOSS[K].wing, [bow, set, up, lv, ammo, heal] = KIT; for (let q = 0; q < i; q++) m.wings[q] = true;
    for (const s of ['head', 'body', 'legs']) p.eq[s] = SLOT(set + '_' + s, 1, lv); p.hpUp = up; p.inv.s[0] = SLOT(bow, 1, lv); p.inv.s[1] = SLOT(ammo, 999); p.sel = 0; p.calc(); p.hp = p.maxhp;
    /* ყველაზე სწორი ადგილი საჭირო მხარეში */
    const zone = z => { let best = 1e9, X = 0; for (let x = 20; x < w.w - 20; x++) { let d = 0; for (let q = -12; q < 13; q++) { d += Math.abs(w.surf[x + q] - w.surf[x]); if (ZONES[w.zone[x + q]] !== z || w.liq[(w.surf[x + q] - 1) * w.w + x + q]) d += 9; } if (d < best) { best = d; X = x; } } return X; };
    let [x, y] = { ocho: [zone('forest')], devi: [zone('mount')], veshapi: [zone('swamp')], kaji: m.throne, pask: m.nest, rokapi: m.column, gvel: [m.pillar[0] - 4] }[K]; if (!y) y = w.surf[x] - 1; if (K === 'kaji') y += 2; if (K === 'rokapi') x -= 8; const x0 = x;
    let q = 0; while (w.solid(x, y) && q++ < 60) y--; while (!w.solid(x, y + 1) && !PLAT[w.at(x, y + 1)] && q++ < 160) y++; p.goto(x, y); step(20);
    Bosses.call(K, null); for (q = 0; q < 200 && !G.boss; q++) step(1); const b = G.boss; if (!b) return { came: 0, msg: JSON.stringify(LOG.filter(l => l[0] === 'msg').slice(-2)) };
    let t = 0, took = 0, bad = 0, deaths = 0, hp = p.hp; for (; t < 60 * 300 && !b.dead && G.boss; t++) {
      const c = a => dist(a.x + a.w / 2, a.y + a.h / 2, p.cx, p.cy), g = [...(b.parts || []), b].filter(a => a.x === a.x && !a.dead && !a.safe && !(a.hp <= 0) && !a.hidden).sort((a, d) => c(a) - c(d))[0] || b;
      const dx = g.x + g.w / 2 - p.cx, dy = g.y + g.h / 2 - p.cy, D = Math.hypot(dx, dy), near = G.shots.some(s => s.foe && dist(s.x, s.y, p.cx, p.cy) < 60);
      act({ x: Math.abs(p.tx - x0) > 22 ? Math.sign(x0 - p.tx) : D < 130 ? -Math.sign(dx) : D > 260 ? Math.sign(dx) : Math.sin(t * .02) > 0 ? 1 : -1, ax: g.x + g.w / 2, ay: g.y + g.h / 2 - D * D * .00035, use: 1, jump: near || t % 70 < 16 ? 1 : 0, jumpP: (near && t % 12 === 0) || t % 70 === 0 ? 1 : 0 });
      if (p.hp < hp) took += hp - p.hp; if (p.hp < p.maxhp * .4 && p.potT <= 0) { p.heal(heal); p.potT = 2400; } hp = p.hp; if (b.x !== b.x || p.x !== p.x) bad++; if (p.dead) { deaths++; p.dead = 0; p.hp = hp = p.maxhp; }
    }
    act({}, 500); const wing = ITEMS['wing_' + (i + 1)] ? 'wing_' + (i + 1) : Object.keys(ITEMS).find(a => ITEMS[a].wing === i); return { came: 1, sec: Math.round(t / 60), dead: b.dead ? 1 : 0, took: Math.round(took), deaths, bad, wing, has: p.inv.count(wing) + G.drops.filter(d => d.k === wing).length, fact: m.facts['boss:' + K] || 0, clear: !G.boss };
  })()`), s = JSON.stringify(r); if (process.env.SHOW) console.log(k, s);
  assert.equal(r.came, 1, s); assert.equal(r.dead, 1, s); assert.equal(r.bad, 0, s); assert.ok(r.sec > 25 && r.sec < 240, s); assert.ok(r.took > 20, 'ბოსმა ზიანი უნდა მიაყენოს: ' + s); assert.ok(r.deaths <= 5, s); assert.ok(r.has >= 1, 'ფრთა უნდა დარჩეს: ' + s); assert.ok(r.fact >= 1 && r.clear, s);
});
