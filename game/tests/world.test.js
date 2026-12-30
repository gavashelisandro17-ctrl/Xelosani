'use strict';
/* სამყაროს გენერაცია და შენახვა */
const { test } = require('node:test'), assert = require('node:assert/strict'); const { load } = require('./load.js');
const L = load(); L.run(`G.R = { cam: { w: 640, h: 360 }, dropChunks() {}, dirty() {} }; globalThis.HASH = w => { let h = 2166136261; for (const a of [w.tile, w.wall, w.liq, w.data]) for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619); return h >>> 0; };`);
const J = JSON.stringify;

for (const [size, seed] of [['small', 1], ['small', 23], ['medium', 42], ['large', 5]]) test(`სამყარო: ${size}, თესლი ${seed}`, async () => {
  const r = await L.run(`(async () => { const w = await Game.make({ size: '${size}', seed: ${seed}, name: 't', diff: 'normal' }), m = w.meta, n = {}, R = { n, hash: HASH(w), bad: [] }; for (const t of w.tile) { const k = TILES[t].key; n[k] = (n[k] || 0) + 1; }
    for (const k of ['pillar', 'ramW', 'ramB', 'throne', 'gate', 'skyRam', 'nest', 'column', 'underRam', 'pup', 'tamar', 'ship']) { const c = m[k]; if (!c || !(c[0] > 2 && c[0] < w.w - 2 && c[1] > 2 && c[1] < w.h - 2)) R.bad.push(k + ' ' + JSON.stringify(c)); }
    for (const [k, t] of [['pillar', 'pillar'], ['ramW', 'ram_white'], ['ramB', 'ram_black'], ['throne', 'throne'], ['skyRam', 'ram_white'], ['column', 'column'], ['underRam', 'ram_black'], ['pup', 'cage'], ['gate', 'gate']]) if (!m[k] || w.def(...m[k]).key !== t) R.bad.push(k + ' ≠ ' + t + ': ' + (m[k] && w.def(...m[k]).key));
    const x = m.spawnX + 3, y = m.py - 1; R.spawn = [w.def(x, y).key, w.def(x, y - 1).key, w.def(x, y + 1).key]; R.free = !w.solid(x, y) && !w.solid(x, y - 1) && (w.solid(x, y + 1) || w.solid(x, y + 2)); R.holes = 0; for (let x = m.pillar[0] - 30; x < m.pillar[0] + 32; x++) for (let y = m.py; y < m.py + 9; y++) if (!w.solid(x, y)) R.holes++; R.chests = w.chests.size; R.empty = [...w.chests.values()].filter(c => !c.items.some(Boolean)).length; R.shallow = 0; for (let i = 0; i < w.tile.length; i++) if (w.tile[i] === T.copper || w.tile[i] === T.tin) { const X = i % w.w; if (Math.abs(X - m.spawnX) < 170 && (i / w.w | 0) < w.surf[X] + 70) R.shallow++; } return R; })()`);
  assert.equal(J([...r.bad]), '[]'); assert.ok(r.free, J(r.spawn)); assert.ok(r.holes < 40, 'სოფლის ქვეშ ორმოა: ' + r.holes); const n = r.n, min = { copper: 300, tin: 150, iron: 300, coal: 300, silver: 120, gold: 90, crystal: 60, skyiron: 60, almuri: 40, obsidian: 40, jet: 60, amber: 20, pomegranate: 8, clay: 200, t_oak: 40 };
  for (const k in min) assert.ok((n[k] || 0) >= min[k], `${k}: ${n[k] || 0} < ${min[k]}`); assert.ok(r.chests >= 25, 'ზანდუკი: ' + r.chests); assert.equal(r.empty, 0); assert.ok(r.shallow > 60, 'სპილენძი და კალა სახლთან ახლოს: ' + r.shallow);
  const again = await L.run(`(async () => HASH(await Game.make({ size: '${size}', seed: ${seed}, name: 'x', diff: 'normal' })))()`); assert.equal(again, r.hash, 'ერთი თესლი ერთ სამყაროს უნდა ქმნიდეს');
});

test('შენახვა და გახსნა არაფერს კარგავს', async () => {
  const r = await L.run(`(async () => { const w = await Game.make({ size: 'small', seed: 9, name: 'ცდა', diff: 'hard', id: 'w1' }); w.set(100, 60, T.brick); w.chests.values().next().value.items[3] = SLOT('sword_sky', 1, 4); w.liq[5000] = 77; w.meta.wings[1] = true; const H = { name: 'ლაშა', inv: [SLOT('wood', 5)], hp: 33 }; const z = await Save.gz(Save.pack(w, H)), o = Save.unpack(await Save.un(z)), v = o.w, B = []; for (const k of ['tile', 'wall', 'data', 'liq', 'flag', 'seen', 'surf', 'zone']) { let d = 0; for (let i = 0; i < w[k].length; i++) if (w[k][i] !== v[k][i]) d++; if (d || w[k].length !== v[k].length) B.push(k + ':' + d); } if (JSON.stringify([...w.chests]) !== JSON.stringify([...v.chests])) B.push('chests'); if (JSON.stringify(w.meta) !== JSON.stringify(v.meta)) B.push('meta'); if (JSON.stringify(H) !== JSON.stringify(o.hero)) B.push('hero'); return { B, kb: Math.round(z.byteLength / 1024) }; })()`);
  assert.equal(J([...r.B]), '[]'); assert.ok(r.kb < 200, r.kb + ' კბ');
});
