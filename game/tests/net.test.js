'use strict';
/* ონლაინი: ერთი სამყარო სამ მოთამაშესთან, როცა ყოველი მერვე პაკეტი იკარგება */
const { test } = require('node:test'), assert = require('node:assert/strict'); const { party } = require('./net.js'); const J = JSON.stringify, NET = { loss: .12, lag: 6, jitter: 6 };
const items = (p, k) => p.run(`G.p.inv.count('${k}')`), drops = p => p.run(`G.drops.map(d => d.k + d.n).sort().join()`);

test('სტუმარი იმავე სამყაროში შედის; ნათხარი, დადგმული და აღებული ყველასთან ერთნაირია', async () => {
  const Q = await party(2, { seed: 7 }, NET), [H, A, B] = Q.P, { all, until, diffs } = Q; all(40);
  assert.equal(J(Q.each('G.mates.map(m => m.slot).join()')), J(['1,2', '0,2', '0,1'])); assert.equal(H.run('G.mates.map(m => m.name).join()'), 'Guest1,Guest2'); assert.deepEqual(diffs(), [0, 0]);
  const S = Q.field(), x = S.x0 + 26, y = S.y0;
  /* სტუმარი თხრის: ნივთი მას რჩება, ორმო ყველას აქვს */
  A.run(`hold('pick_iron')`); let n = 0; while (A.run(`G.w.at(${x}, ${y})`) && n++ < 400) { A.run(`Object.assign(I0, { use: 1, ax: ${x * 16 + 8}, ay: ${y * 16 + 8} })`); all(1); } A.run('I0.use = 0'); until(Q.P, `!G.w.at(${x}, ${y})`); A.run(`G.p.goto(${x}, ${y})`); until([A], `G.p.inv.count('stone') === 1`); A.run(`G.p.goto(${x - 2}, ${y - 1})`); until(Q.P, 'G.drops.length === 0');
  A.run(`hold('brick', 5)`); for (let i = 0; i < 20; i++) { A.run(`Object.assign(I0, { use: 1, useP: 1, ax: ${x * 16 + 8}, ay: ${y * 16 + 8} })`); all(1); } A.run('Object.assign(I0, { use: 0, useP: 0 })'); until(Q.P, `G.w.at(${x}, ${y}) === T.brick`); assert.equal(items(A, 'brick'), 4); assert.deepEqual(diffs(), [0, 0]);
  /* ორივე ერთ უჯრას ცვლის: ბოლოს ერთი აზრი რჩება */
  A.run(`G.w.set(${x + 3}, ${y - 1}, T.stone)`); B.run(`G.w.set(${x + 3}, ${y - 1}, T.brick)`); all(60); assert.deepEqual(diffs(), [0, 0]);
  /* სტუმარი უჯრას ზედიზედ ორჯერ ცვლის და პირველის პასუხი მეორეს ეწევა: ბოლო რჩება */
  for (let k = 8; k < 24; k++) { const at = `G.w.at(${x + 5}, ${y - 1})`, put = t => A.run(`G.w.set(${x + 5}, ${y - 1}, T.${t})`); put('stone'); all(k); put('dirt'); all(1); assert.equal(A.run(at + ' === T.dirt'), true, `მეორე ცვლილება დაიკარგა, ${k} ნაბიჯი`); until(Q.P, at + ' === T.dirt'); } assert.deepEqual(diffs(), [0, 0]);
  /* ნივთს ერთი იღებს */
  H.run(`Drops.add(G.mates[1].cx, G.mates[1].cy - 6, 'iron', 7, { vx: 0, vy: 0 })`); until([B], `G.p.inv.count('iron') === 7`); until(Q.P, 'G.drops.length === 0'); assert.deepEqual([H, A, B].map(p => items(p, 'iron')), [0, 0, 7]);
  /* გადაგდებული ნივთი სხვასთანაც ჩანს */
  A.run(`Drops.add(G.p.cx + 400, G.p.cy - 20, 'gold', 3, { vx: 0 })`); until(Q.P, `G.drops.some(d => d.k === 'gold' && d.n === 3 && d.id)`); all(80); assert.equal(J(Q.P.map(drops)), J(['gold3', 'gold3', 'gold3']));
  assert.equal(Q.hub.big, 0); assert.equal(J(Q.errs()), '[]');
});

test('ბრძოლა: მხეცს სტუმარი კლავს, დამსახურებაც მისია; ისრები და დარტყმები ყველას თავისი აქვს', async () => {
  const Q = await party(2, { seed: 7 }, NET), [H, A, B] = Q.P, { all, until } = Q, S = Q.field(); void S;
  H.run(`{ const m = Mobs.make('boar', G.mates[0].cx + 70, G.mates[0].y + 28); m.keep = 1; m.aggro = 600; }`); until([A, B], `G.mobs.some(m => m.k === 'boar')`); let e = 0, m = 0, n = 0; const at = p => p.run(`G.mobs.find(m => m.k === 'boar' && !m.dead)?.x`);
  while (n++ < 900) { A.run(`{ const m = G.mobs.find(q => q.k === 'boar'); if (m) { hold('sword_iron'); Object.assign(I0, { use: 1, ax: m.x + m.w / 2, ay: m.y + m.h / 2 }); } }`); all(1); const [a, b] = [at(H), at(A)]; if (a !== undefined && b !== undefined) { e += Math.abs(a - b); m++; } if (a === undefined && b === undefined) break; } A.run('I0.use = 0'); assert.ok(n < 900, 'ტახი ცოცხალია'); assert.ok(m > 5 && e / m < 35, 'მხეცი სხვა ადგილას ჩანს: ' + e / m);
  until([A], 'G.kills.boar === 1'); assert.deepEqual([H.run('G.kills.boar || 0'), B.run('G.kills.boar || 0')], [0, 0]); assert.equal(H.run(`G.w.meta.facts['kill:boar']`), 1); until([B], `!G.mobs.some(m => m.k === 'boar')`);
  /* მშვილდოსანი: ისარს სტუმარიც ხედავს და თვითონ ითვლის, მოხვდა თუ არა */
  A.run('G.p.inv0 = 0; G.p.hp = G.p.maxhp'); H.run(`Mobs.make('bonewar', G.mates[0].cx + 170, G.mates[0].y + 28).bow = 1`); let shots = 0; for (let i = 0; i < 700 && !(shots && A.run('G.p.hp < G.p.maxhp')); i++) { all(1); shots = Math.max(shots, A.run('G.shots.filter(s => s.foe).length')); } assert.ok(shots > 0, 'ისარი არ გამოჩნდა'); assert.ok(A.run('G.p.hp < G.p.maxhp'), 'ვერავინ მოხვდა');
  /* სტუმრის ისარი სხვებთან მხოლოდ სურათია: ზიანს ერთხელ აყენებს */
  H.run(`for (const m of G.mobs) m.dead = 1`); all(60); H.run(`{ const m = Mobs.make('boar', G.mates[0].cx + 90, G.mates[0].y + 28); m.hp = m.max = 5000; m.stun = 9999; m.keep = 1; }`); until([A], `G.mobs.some(m => m.k === 'boar')`); A.run(`{ const m = G.mobs.find(q => q.k === 'boar'); G.p.inv0 = 9999; hold('bow_iron'); G.p.inv.s[1] = SLOT('arrow', 50); globalThis.AIM = [m.x + m.w / 2, m.y + m.h / 2 - 4]; }`); let ghosts = 0; for (let i = 0; i < 100; i++) { A.run('Object.assign(I0, { use: 1, ax: AIM[0], ay: AIM[1] })'); all(1); ghosts = Math.max(ghosts, B.run('G.shots.filter(s => s.ghost).length')); } A.run('I0.use = 0'); all(120); const lost = 5000 - H.run(`G.mobs.find(m => m.k === 'boar').hp`), shot = 50 - items(A, 'arrow'); assert.ok(ghosts > 0, 'სხვისი ისარი არ ჩანს'); assert.ok(shot > 0 && lost > 0 && lost < shot * 60, J({ lost, shot }));
  assert.equal(Q.hub.big, 0); assert.equal(J(Q.errs()), '[]');
});

test('ზანდუკი, კარი, წყალი და ხე: სტუმრის ხელით შეცვლილი მასპინძელთანაც იცვლება', async () => {
  const Q = await party(2, { seed: 7 }, NET), [H, A, B] = Q.P, { all, until, diffs } = Q, S = Q.field(), cx = S.x0 + 22, y = S.y0 - 2, I = `${y} * G.w.w + ${cx}`, box = p => p.run(`JSON.stringify([G.w.chests.get(${I}).items.filter(Boolean), G.w.chests.get(${I}).coins])`), open = p => p.run(`UI.view = { k: 'chest', c: G.w.chests.get(${I}), o: { ox: ${cx}, oy: ${y} } }`);
  A.run(`G.w.put(${cx}, ${y}, T.chest)`); until(Q.P, `G.w.def(${cx}, ${y}).key === 'chest' && G.w.chests.has(${I})`); open(A); until([H, B], `Net.chestBy(${I}) === 'Guest1'`); A.run(`UI.view.c.items[0] = SLOT('iron', 9); UI.view.c.items[3] = SLOT('sword_iron', 1, 2); UI.view.c.coins = 5`); all(30); A.run('UI.view = null'); const full = J([[{ k: 'iron', n: 9 }, { k: 'sword_iron', n: 1, lv: 2 }], 5]); until([H, B], `!Net.chestBy(${I}) && G.w.chests.get(${I}).items[3]?.lv === 2`); assert.deepEqual([box(H), box(B)], [full, full]);
  open(B); all(10); B.run('UI.view.c.items[0] = null'); all(20); B.run('UI.view = null'); until([H, A], `!G.w.chests.get(${I}).items[0]`); open(H); H.run(`UI.view.c.items[7] = SLOT('bread', 3)`); until([A, B], `G.w.chests.get(${I}).items[7]?.n === 3`); H.run('UI.view = null');
  /* გატეხილი ზანდუკიდან ყველაფერი ერთხელ ცვივა */
  B.run(`Drops.list(G.w.kill(${cx}, ${y}))`); until(Q.P, `G.w.def(${cx}, ${y}).key === 'air' && !G.w.chests.has(${I})`); all(200); const got = k => Q.P.reduce((n, p) => n + items(p, k), 0) + H.run(`G.drops.filter(d => d.k === '${k}').reduce((n, d) => n + d.n, 0)`); assert.deepEqual(['sword_iron', 'bread', 'chest'].map(got), [1, 3 + 2 * 3, 1]);
  const dx = S.x0 + 50; H.run(`G.w.put(${dx}, ${y}, T.door)`); until([A], `G.w.def(${dx}, ${y}).key === 'door'`); A.run(`G.p.toggleDoor(${dx}, ${y})`); until(Q.P, `G.w.def(${dx}, ${y}).key === 'door_open'`); B.run(`G.p.toggleDoor(${dx}, ${y})`); until(Q.P, `G.w.def(${dx}, ${y}).key === 'door'`);
  /* აუზი: სტუმარი კედელს თხრის, წყალი ყველასთან ერთნაირად იღვრება */
  const wx = S.x0 + 34, wy = S.y0, pool = p => p.run(`(() => { const w = G.w, r = []; for (let y = ${wy}; y < ${wy + 6}; y++) { let s = 0; for (let x = ${wx - 1}; x < ${wx + 6}; x++) s += w.liq[y * w.w + x]; r.push(s); } return r; })()`), near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 60);
  H.run(`{ const w = G.w; for (let x = ${wx}; x < ${wx + 4}; x++) for (let y = ${wy}; y < ${wy + 3}; y++) { w.set(x, y, 0); w.liq[y * w.w + x] = 255; w.wet.add((y >> 4) * 4096 + (x >> 4)); w.wake(y * w.w + x); } }`); all(120); assert.ok(near(pool(H), pool(A)) && pool(A)[1] > 900, J([pool(H), pool(A)])); A.run(`for (let y = ${wy}; y < ${wy + 5}; y++) G.w.set(${wx + 4}, y, 0)`); all(260); assert.ok(pool(H)[4] > 200 && near(pool(H), pool(A)) && near(pool(H), pool(B)), J([pool(H), pool(A), pool(B)]));
  /* ხე ნაჯახით */
  const tr = H.run(`(() => { const w = G.w; for (let d = 60; d < 300; d++) for (const x of [w.meta.spawnX + d, w.meta.spawnX - d]) for (let y = w.surf[x] - 3; y < w.surf[x] + 2; y++) if (w.def(x, y).key === 't_oak' && !w.def(x, y + 1).tree) return [x, y]; return null; })()`); A.run(`G.p.goto(${tr[0] - 2}, ${tr[1]}); hold('axe_iron')`); all(30); let n = 0, f = [0, 0, 0]; const look = () => { all(1); f = f.map((v, i) => Math.max(v, Q.P[i].run('G.falls.length'))); }; while (A.run(`!!G.w.def(${tr[0]}, ${tr[1]}).tree`) && n++ < 900) { A.run(`Object.assign(I0, { use: 1, ax: ${tr[0] * 16 + 8}, ay: ${tr[1] * 16 + 8} })`); look(); } A.run('I0.use = 0'); for (let i = 0; i < 160; i++) look(); assert.deepEqual(f, [1, 1, 1]); assert.ok(items(A, 'wood') + H.run(`G.drops.filter(d => d.k === 'wood').reduce((n, d) => n + d.n, 0)`) > 2);
  assert.deepEqual(diffs(), [0, 0]); assert.equal(Q.hub.big, 0); assert.equal(J(Q.errs()), '[]');
});
