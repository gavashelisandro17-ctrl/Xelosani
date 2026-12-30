'use strict';
/* ონლაინი: საერთო გზა ფინალამდე. დავალებები, ყურშა, ძილი, სიკვდილი, ბოსის გამოძახება და ფრთები */
const { test } = require('node:test'), assert = require('node:assert/strict'); const { party } = require('./net.js'); const J = JSON.stringify, NET = { loss: .1, lag: 6, jitter: 6 };
const calm = Q => { for (const p of Q.P) p.run('Mobs.spawnTick = () => {}; if (G.net === 1) G.mobs = []'); Q.all(20); };

test('დავალება საერთოა და ჯილდო ყველას ერგება; ყურშა იმას მიჰყვება, ვინც გაათავისუფლა', async () => {
  const Q = await party(2, { seed: 7 }, NET), [H, A, B] = Q.P, { until, each, diffs } = Q; calm(Q); const at = '[G.w.meta.q, G.p.coins, Quest.cur().id]';
  A.run(`Quest.on('talk', 'n_bard', 1)`); until(Q.P, 'G.w.meta.q === 1 && G.w.meta.met'); A.run(`Quest.on('get', 'wood', 5); Quest.on('get', 'wood', 9)`); until(Q.P, 'G.w.meta.q === 2'); B.run(`Quest.on('place', 'bench', 1)`); until(Q.P, 'G.w.meta.q === 3'); Q.all(30); assert.equal(J(each(at)), J([[3, 20, 'weapon'], [3, 20, 'weapon'], [3, 20, 'weapon']])); assert.equal(J(B.run(`LOG.filter(l => l[0] === 'questDone').map(l => l[1].id)`)), J(['talk', 'wood', 'bench']));
  /* ლეკვი */
  const c = H.run(`(() => { const w = G.w, i = w.tile.indexOf(T.cage); return w.origin(i % w.w, i / w.w | 0); })()`); A.run(`G.p.goto(${c[0] - 2}, ${c[1] + 1}); G.p.inv.add('meat', 1)`); Q.all(60); A.run(`USES.cage.f(${c[0]}, ${c[1]})`); until(Q.P, `G.pet && G.w.meta.side.pup && G.w.def(${c[0]}, ${c[1]}).key === 'air'`); assert.deepEqual(diffs(), [0, 0]); assert.equal(A.run(`G.p.inv.count('whistle')`), 1);
  const far = p => p.run('Math.abs(G.pet.x - G.p.x)'); A.run('G.p.goto(G.w.meta.spawnX + 3, G.w.meta.py - 1)'); Q.all(120); assert.ok(far(A) < 160, 'ყურშა ჩამორჩა: ' + far(A)); A.run('Pet.toggle()'); until(Q.P, '!G.pet && !G.w.meta.pet.on'); B.run('G.p.goto(G.w.meta.spawnX + 60, G.w.surf[G.w.meta.spawnX + 60] - 1)'); Q.all(40); B.run('Pet.toggle()'); until(Q.P, 'G.pet && G.w.meta.pet.on'); Q.all(60); assert.ok(far(B) < 160 && far(A) > 300, J([far(A), far(B)]));
  /* ვინც სახლს აშენებს, ყველას სოფელს აშენებს; ვაჭარი სტუმრის ფულსაც ხედავს */
  A.run('G.p.coins = 500'); until([H], 'G.mates.some(m => m.rich)'); assert.ok(H.run('!!NPCD.n_trader.cond()'));
  /* ჩატი */ A.run('Net.chat("  gamarjoba <b>\\u202e ")'); until(Q.P, `LOG.some(l => l[0] === 'on-said' && l[1] === 1 && l[2] === 'gamarjoba <b>')`); assert.equal(J(Q.errs()), '[]');
});

test('ღამე მაშინ გადის, როცა ყველა წევს; მკვდარი სტუმარი სახლში ბრუნდება', async () => {
  const Q = await party(2, { seed: 7 }, NET), [H, A, B] = Q.P, { all, until, each } = Q; calm(Q);
  H.run('G.w.meta.clock = .7; Events.sync()'); until(Q.P, '!G.day'); for (const p of Q.P) p.run('G.p.hp = 40'); const bed = p => p.run('Events.sleep(G.p.tx, G.p.ty)'), T0 = H.run('G.w.meta.clock'); bed(A); all(90); assert.ok(H.run('G.w.meta.clock') - T0 < .01, 'ერთის ძილმა დრო ააჩქარა'); assert.equal(J(each('G.sleep || 0')), '[0,1,0]'); bed(B); bed(H); until(Q.P, 'G.sleep && Net.fast'); until(Q.P, 'G.day && !G.sleep && G.w.meta.day === 1', 1500); all(30); assert.equal(J(each('Net.fast')), '[0,0,0]'); assert.ok(each('G.p.hp').every(h => h > 60)); const c = each('G.w.meta.clock'); assert.ok(Math.abs(c[0] - c[1]) < .001 && Math.abs(c[0] - c[2]) < .001, J(c));
  /* სიკვდილი */ A.run(`G.p.coins = 100; G.p.goto(G.p.tx + 40, G.w.surf[G.p.tx + 40] - 1)`); all(30); A.run(`G.p.inv0 = 0; G.p.hurt(9999, undefined, { by: 'Test' })`); until([H, B], `G.mates.find(m => m.name === 'Guest1').dead`); assert.ok(A.run('G.p.coins') < 100); until([H, B], `G.drops.some(d => d.k === 'coin')`); assert.ok(H.run('!G.p.dead')); until([A], '!G.p.dead', 1500); until([H, B], `!G.mates.find(m => m.name === 'Guest1').dead`); assert.ok(A.run('Math.abs(G.p.tx - G.p.home()[0]) < 3')); assert.equal(J(Q.errs()), '[]');
});

test('ბოსს სტუმარი იხმობს და ნივთი უკან ბრუნდება, თუ ბრძოლა არ შედგა; შვიდივე ფრთა საერთო დედაბოძზე ბრუნდება', async () => {
  const Q = await party(2, { seed: 7 }, NET), [H, A, B] = Q.P, { all, until, each } = Q; calm(Q); A.run(`hold('call_ocho', 1); { const w = G.w; for (let x = 60; x < w.w - 60; x++) if (w.place(x, w.surf[x] - 2) === 'forest' && w.place(x + 20, w.surf[x] - 2) === 'forest') { G.p.goto(x + 10, w.surf[x + 10] - 1); break; } G.place = w.place(G.p.cx / 16, G.p.cy / 16); }`); all(40);
  A.run(`Bosses.call('ocho', G.p.inv.s[0])`); assert.equal(A.run(`G.p.inv.count('call_ocho')`), 0); until(Q.P, `G.boss?.k === 'ocho'`); assert.equal(H.run('G.boss.max'), Math.round(1400 * 2.2)); assert.ok(B.run('!bossNear()') && A.run('!!bossNear()'), 'შორს მყოფს ბოსის ზოლი არ სჭირდება');
  /* მეორე ბოსი ერთდროულად არ მოდის და ნივთი არ იკარგება */ B.run(`G.p.inv.add('call_ocho', 1); Net.req('B', 'devi', 'call_devi')`); until([B], `G.p.inv.count('call_devi') === 1`); A.run('G.p.inv0 = 0; G.p.hurt(9999, undefined, { by: "Test" })'); until(Q.P, '!G.boss', 900); until([A], `G.p.inv.count('call_ocho') === 1`); until([A], '!G.p.dead', 1500);
  /* ფრთები */
  for (const p of Q.P) p.run('Menu.ending = () => { LOG.push(["END"]); G.won = 1; G.w.meta.won = 1; }'); A.run('G.p.goto(G.w.meta.spawnX + 3, G.w.meta.py - 1)'); all(40); for (let i = 0; i < 7; i++) { const p = [A, B, H][i % 3]; p.run(`G.p.inv.add('wing${i + 1}', 1); UI.wingIn(${i})`); until(Q.P, `G.w.meta.wings[${i}]`); all(90); } assert.equal(J(each('G.w.meta.wings.map(Number).join("")')), J(['1111111', '1111111', '1111111'])); assert.equal(J(each('[1,2,3,4,5,6,7].filter(i => G.p.inv.count("wing" + i)).length')), '[0,0,0]'); until(Q.P, 'LOG.some(l => l[0] === "END")'); all(60); assert.equal(J(each('LOG.filter(l => l[0] === "END").length')), '[1,1,1]'); assert.equal(J(each('LOG.filter(l => l[0] === "card" && /^wing/.test(l[1])).length')), '[6,6,6]'); assert.equal(J(Q.errs()), '[]');
});
