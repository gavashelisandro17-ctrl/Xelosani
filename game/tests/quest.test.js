'use strict';
/* გზა ბოლომდე გასავლელია: ყოველი დავალება იმ ადგილებითა და ხელსაწყოებით სრულდება, რომლებიც ამ დროს უკვე ხელმისაწვდომია */
const { test } = require('node:test'), assert = require('node:assert/strict'); const { load, sim } = require('./load.js');

test('მთავარი გზა: არცერთ დავალებაზე არ გავიჭედებით', async () => {
  const L = load(), r = await L.run(`(async () => {
    /* რა სად არის: მასალა, განძი და მტერი ადგილების მიხედვით */
    const at = {}, box = {}; for (const seed of [3, 7]) { const w = await Game.make({ size: 'small', seed, name: 't', diff: 'normal' }); for (let i = 0; i < w.tile.length; i++) if (w.tile[i]) { const x = i % w.w, y = i / w.w | 0; (at[w.place(x, y)] ??= new Set()).add(w.tile[i]); } for (const [i, c] of w.chests) for (const s of c.items) if (s) (box[w.place(i % w.w, i / w.w | 0)] ??= new Set()).add(s.k); }
    const have = new Set(['axe_old', 'pick_old', 'torch', 'bread']), own = new Set(), open = new Set(Object.keys({ ...at, ...SPAWN }).filter(p => !['sky', 'under', 'fort'].includes(p))), grow = { sapling: ['t_oak', 't_apple'], sapling_s: ['t_spruce'], wheat: ['wheat'], vine: ['vine'] }; let wings = 0, gate = 0; const beat = new Set(), made = new Set();
    const spread = () => { let n = 1; while (n) { n = 0; const add = k => { if (!k || have.has(k)) return; have.add(k); n++; }, pick = Math.max(...[...have].map(k => ITEMS[k]?.pick ? ITEMS[k].tier : 0));
      for (const p of open) { for (const t of at[p] || []) { const d = TILES[t]; if ((d.tier || 0) > pick) continue; add(d.drop); for (const k in d.drops || {}) add(k); } for (const k of box[p] || []) add(k); for (const [m] of [...(SPAWN[p] || []), ...(CALM[p] || [])]) for (const [i] of MOBS[m].drops) add(i); }
      for (const t of own) { const d = TILES[t]; add(d.drop); for (const k in d.drops || {}) add(k); } for (const k of have) if (ITEMS[k].kind === 'tile') for (const t of grow[ITEMS[k].place] || [ITEMS[k].place]) if (T[t] && !own.has(T[t])) { own.add(T[t]); n++; }
      for (const k in NPCD) { const c = { n_smith: have.has('anvil'), n_hunter: wings >= 1, n_seer: wings >= 2 }[k] ?? true; if (c) for (const [i, w = 0] of NPCD[k].shop || []) if (w <= wings) add(i); }
      for (const q of RECIPES) if ((!q.st || TILES.some(d => d.st === q.st && have.has(d.key))) && q.need.every(([k]) => groupOf(k).some(g => have.has(g)))) { made.add(q.out); add(q.out); } } };
    const stuck = [], log = []; for (const q of MAINQ) { spread(); const [ev, ks] = q.ev.split(':'), K = ks.split(','); let ok = 0;
      if (ev === 'talk') ok = !!NPCD[ks]; else if (ev === 'get') ok = K.some(k => groupOf(k).some(g => have.has(g))); else if (ev === 'craft') ok = K.some(k => made.has(k)); else if (ev === 'place') ok = have.has(ks); else if (ev === 'house') ok = ['door', 'bed', 'torch', 'w_plank', 'plank'].every(k => have.has(k)); else if (ev === 'up') ok = have.has(ks);
      else if (ev === 'boss') { const D = BOSS[ks], where = { kaji: 'fort', pask: 'sky', rokapi: 'under' }[ks]; ok = D && (ks === 'gvel' ? wings === 6 : have.has('call_' + ks)) && (!where || open.has(where)); if (ok) { beat.add(ks); have.add('wing' + (D.wing + 1)); for (const [i] of D.loot) have.add(i); for (const i of D.first || []) have.add(i); if (ks === 'veshapi') have.add('key_kaji'); } }
      else if (ev === 'wing') { ok = +ks === wings && have.has('wing' + (wings + 1)); if (ok) wings++; } else if (ev === 'gate') { ok = have.has('key_kaji'); if (ok) open.add('fort'); } else if (ev === 'ram') { ok = wings >= { white: 4, black: 5 }[ks]; if (ok) open.add({ white: 'sky', black: 'under' }[ks]); }
      if (!ok) stuck.push(q.id + ' ' + q.ev); log.push(q.id); }
    return { stuck, wings, n: log.length, places: Object.keys(at) }; })()`), s = JSON.stringify(r);
  assert.equal(JSON.stringify([...r.stuck]), '[]', s); assert.equal(r.wings, 7, s); assert.equal(r.n, 30);
});

test('ვეშაპის დამარცხება ქაჯეთის გასაღებს იძლევა, ფრთები კი დედაბოძს ანათებს და ამბავი სრულდება', async () => {
  const L = await sim({ seed: 7 }), r = L.run(`(() => { const p = G.p, m = G.w.meta, R = {}; UI.close = () => {}; let end = 0; Menu.ending = () => { end++; G.won = 1; m.won = 1; }; G.p.coins = 0;
    const b = { k: 'veshapi', d: BOSS.veshapi, x: p.x + 100, y: p.y, w: 40, h: 34, cx: p.x + 120, cy: p.y, hs: [], parts: [], segs: [] }; R.first = JSON.stringify(BOSS.veshapi.first || []) + JSON.stringify(BOSS.veshapi.loot); R.key = (BOSS.veshapi.done + '' + R.first).includes('key_kaji');
    Object.assign(m.facts, { 'talk:n_bard': 1, 'get:wood': 20, 'place:bench': 1, 'craft:bow_wood': 1, 'craft:pick_stone': 1, 'place:furnace': 1, 'craft:bar_bronze': 9, 'place:anvil': 1, 'house:ok': 1, 'craft:pick_bronze': 1, 'up:pomegranate': 1, 'boss:ocho': 1 }); Quest.check(); R.at = Quest.cur().id; R.coins = p.coins;
    for (let i = 0; i < 7; i++) { p.inv.add('wing' + (i + 1), 1); UI.wingIn(i); act({}, 400); } R.wings = m.wings.filter(Boolean).length; R.end = end; R.left = [1, 2, 3, 4, 5, 6, 7].filter(i => p.inv.count('wing' + i)).length; return R; })()`), s = JSON.stringify(r);
  assert.ok(r.key, s); assert.equal(r.at, 'w1', s); assert.ok(r.coins > 100, s); assert.equal(r.wings, 7, s); assert.equal(r.left, 0, s); assert.equal(r.end, 1, s);
});
