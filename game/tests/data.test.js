'use strict';
const test = require('node:test'), assert = require('node:assert/strict'); const { load } = require('./load.js');
const L = load(), $ = code => L.run(`(${code})`), list = a => JSON.stringify([...a]);

test('რეცეპტები, მაღაზიები, განძი და ნადავლი მხოლოდ არსებულ ნივთებს ახსენებს', () => {
  const bad = $(`(() => { const B = [], ok = (k, w) => { if (!ITEMS[k] && !GROUPS[k]) B.push(w + ': ' + k); };
    for (const r of RECIPES) { ok(r.out, 'recipe'); for (const [k] of r.need) ok(k, 'need of ' + r.out); if (r.st && !STN[r.st]) B.push('station ' + r.st); }
    for (const t in LOOT) { for (const k of LOOT[t].one) ok(k, 'loot ' + t); for (const [k] of LOOT[t].items) ok(k, 'loot ' + t); }
    for (const k in MOBS) for (const [i] of MOBS[k].drops) ok(i, 'mob ' + k); for (const k in BOSS) { for (const [i] of BOSS[k].loot) ok(i, 'boss ' + k); for (const i of BOSS[k].first || []) ok(i, 'boss ' + k); ok('wing' + (BOSS[k].wing + 1), 'boss ' + k); }
    for (const k in NPCD) for (const [i] of NPCD[k].shop || []) ok(i, 'shop ' + k); for (const d of TILES) { if (!d.id) continue; if (d.drop && !ITEMS[d.drop]) B.push('tile ' + d.key + ': ' + d.drop); for (const i in d.drops || {}) ok(i, 'tile ' + d.key); }
    for (const k in ITEMS) { const i = ITEMS[k]; if (i.kind === 'tile' && T[i.place] === undefined) B.push('place ' + k + ': ' + i.place); if (i.kind === 'wall' && WL[i.wall] === undefined) B.push('wall ' + k); if (!i.n) B.push('name ' + k); if (i.shot && i.shot !== 'drum' && !SHOT[i.shot]) B.push('shot ' + k + ': ' + i.shot); } return B; })()`);
  assert.equal(list(bad), '[]');
});

test('ყველა ნივთის მოპოვება შესაძლებელია', async () => {
  const r = await L.run(`(async () => {
    /* საწყისი ნივთები; სასტვენს მოთვინიერებული ყურშა იძლევა */
    const have = new Set(['axe_old', 'pick_old', 'torch', 'bread', 'whistle']), tiles = new Set(), walls = new Set(), beat = new Set(); for (const seed of [3, 7]) { const w = await Game.make({ size: 'medium', seed, name: 't', diff: 'normal' }); for (const t of w.tile) tiles.add(t); for (const t of w.wall) walls.add(t); for (const c of w.chests.values()) for (const s of c.items) if (s) have.add(s.k); }
    const add = k => { if (have.has(k)) return 0; have.add(k); return 1; }, grow = { sapling: ['t_oak', 't_apple'], sapling_s: ['t_spruce'], wheat: ['wheat'], vine: ['vine'] }; let wings = 0, n = 1, order = [], pass = 0; while (n) { n = 0; pass++; const pick = Math.max(...[...have].map(k => ITEMS[k]?.tier && ITEMS[k].pick ? ITEMS[k].tier : 0));
      for (const t of tiles) { const d = TILES[t]; if (!d.id || (d.tier || 0) > pick) continue; if (d.drop) n += add(d.drop); for (const k in d.drops || {}) n += add(k); } for (const k of have) if (ITEMS[k].kind === 'tile') for (const t of grow[ITEMS[k].place] || [ITEMS[k].place]) if (T[t] && !tiles.has(T[t])) { tiles.add(T[t]); n++; }
      for (const k in MOBS) for (const [i] of MOBS[k].drops) n += add(i); for (const k in NPCD) for (const [i, w = 0] of NPCD[k].shop || []) if (w <= wings) n += add(i);
      for (const k in BOSS) { const D = BOSS[k], call = k === 'gvel' ? wings >= 6 : have.has('call_' + k); if (call && !beat.has(k)) { beat.add(k); for (const [i] of D.loot) n += add(i); for (const i of D.first || []) n += add(i); n += add('wing' + (D.wing + 1)); wings++; order.push(k + '@' + pass); n++; } }
      for (const q of RECIPES) if (!have.has(q.out) && (!q.st || TILES.some(d => d.st === q.st && have.has(d.key))) && q.need.every(([k]) => groupOf(k).some(g => have.has(g)))) n += add(q.out); }
    return { miss: Object.keys(ITEMS).filter(k => !have.has(k)), order, wings };
  })()`);
  console.log(JSON.stringify(r.order)); assert.equal(r.wings, 7, 'ყველა ბოსის გამოძახება უნდა შეიძლებოდეს'); assert.equal(list(r.miss), '[]');
});
