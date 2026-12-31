'use strict';
/* ინტერნეტის სარეზერვო გზა და ტელეფონი, რომელიც გვერდს აჩერებს: iPhone მასპინძლობს, კოდს მეგობარს უგზავნის და ამ დროს თამაშიდან გასულია. შემცვლელები tests/ways.js-შია */
const { test, describe, after } = require('node:test'), assert = require('node:assert/strict'); const { pair, shut } = require('./ways.js'), { load } = require('./load.js'); after(shut);

describe('ინტერნეტი', { concurrency: 4 }, () => {
  test('პირდაპირი გზა არ არის: თამაში გადამცემებით მიდის და სერვერი ვერაფერს კითხულობს', async t => {
    const R = await pair(t, { hubs: 2 }); R.air.wall = 1; await R.host(); await R.join(); assert.deepEqual([R.kind(R.A), R.via()], ['far', 1]); await R.both(); await R.both(); R.A.run("Net.chat('Gamarjoba')"); await R.sleep(1500);
    const code = R.H.run('Net.code'), top = await R.H.run('Relay.keys(Net.code).then(k => k.top)'); let n = 0; for (const h of R.hub) for (const [t, b] of h.seen) { n++; assert.ok(t.startsWith(top) && ['g', 'c', 'm'].includes(t.slice(top.length)), t); assert.ok(!t.includes(code)); const s = b.toString('latin1'); for (const w of [code, 'Giorgi', 'Gamarjoba', '"j"']) assert.ok(!s.includes(w), w); } assert.ok(n > 60);
    /* სხვა კოდით ვერც თემას იპოვი და ვერც წაიკითხავ */ assert.notEqual(await R.A.run("Relay.keys('abcde').then(k => k.top)"), top); await assert.rejects(R.A.run("(async () => Relay.unseal(await Relay.keys('abcde'), await Relay.seal(await Relay.keys('abcdf'), 'hi')))()")); assert.equal(await R.A.run("(async () => { const K = await Relay.keys('abcde'); return Relay.unseal(K, await Relay.seal(K, 'სამი სკნელი')); })()"), 'სამი სკნელი');
    R.H.run('Net.kick(1)'); await R.until(() => R.A.run('OVER')); assert.equal(R.A.run('OVER'), 'removed'); R.A.run("Net.stop(); OVER = ''"); await R.join(); await R.both(); R.H.run('Net.stop()'); await R.until(() => R.A.run('OVER')); assert.equal(R.A.run('OVER'), 'left'); await R.sleep(3000); assert.deepEqual([R.H.run('Cord.live.size'), R.hub[0].on.size + R.hub[1].on.size <= 2], [0, true], 'მასპინძლის კავშირები დაიხურა');
  });

  test('გზა შუა თამაშში იცვლება: გადამცემიდან პირდაპირზე, უკან და მეორე გადამცემზე', async t => {
    const R = await pair(t, { hubs: 2 }); R.air.wall = 1; await R.host(); await R.join(); assert.equal(R.via(), 1); const id = R.A.run('Net.j + Net.slot'), same = () => assert.deepEqual([R.A.run('Net.j + Net.slot'), R.H.run('G.mates.length'), R.A.run('OVER')], [id, 1, '']); R.air.wall = 0; await R.until(() => R.via() === 2, 30000); await R.both(); same();
    /* პირდაპირი გზა უხმოდ მოკვდა */ R.air.wall = 1; R.air.lose(R.A); await R.until(() => R.via() === 1, 9000); await R.both(); same();
    /* სტუმრის გადამცემი ითიშება, მერე მეორეც, პირველი კი ბრუნდება */ const cur = () => R.hub.findIndex(h => [...h.on.values()].some(S => [...S].some(t => t.endsWith('/m')))), a = cur(); assert.ok(a >= 0); R.hub[a].cut(); await R.both(); same(); assert.equal(cur(), 1 - a); R.hub[a].down = 0; await R.until(() => R.H.run('Net.L.net') === 3, 30000); R.hub[1 - a].cut(); await R.both(); same(); assert.equal(cur(), a);
    /* სერვერი ცოცხალია, მაგრამ პაკეტებს აყოვნებს */ R.hub[1 - a].down = 0; await R.until(() => R.H.run('Net.L.net') === 3, 30000); R.hub[a].lag = 1700; await R.until(() => cur() === 1 - a, 60 * 30); await R.both(); same();
  });

  test('iPhone მასპინძლობს და კოდის გაგზავნისას თამაშიდან გასულია: მეგობარი ელოდება და თავისით შედის', async t => {
    /* მხოლოდ გამცნობით: ის დაბრუნებულ მასპინძელს სიჩუმით ხვდება (ვერსია 1.1 აქ ჩერდებოდა) */ const R = await pair(t); await R.host(); await R.sleep(2000); R.H.leave(); const J = R.go(); await R.sleep(24000); assert.equal(J.ok, 0); const q = R.A.run('WAITED.at(-1)'); assert.equal(q.up, 1); assert.ok(q.s > 23, `${q.s}`); await R.H.back(); const n = await R.until(() => J.ok, 9000); assert.equal(J.bad, null); assert.equal(R.via(), 2); assert.ok(n < 60 * 12, `${n} ნაბიჯი`); await R.both();
    /* გადამცემებით, პირდაპირი გზის გარეშე */ const Q = await pair(t, { hubs: 2 }); Q.air.wall = 1; await Q.host(); await Q.sleep(2000); Q.H.leave(); const K = Q.go(); await Q.sleep(9000); assert.equal(K.ok, 0); await Q.H.back(); const m = await Q.until(() => K.ok, 9000); assert.equal(K.bad, null); assert.equal(Q.via(), 1); assert.ok(m < 60 * 6, `${m} ნაბიჯი`); await Q.both();
  });

  test('შუა თამაშში გასული ტელეფონი ბრუნდება: თამაში იქიდან გრძელდება, სადაც შეწყდა', async t => {
    const R = await pair(t, { hubs: 2 }); await R.host(); await R.join(); await R.both(); const id = R.A.run('Net.j + Net.slot'); /* მასპინძელი 40 წამით */ R.H.leave(); await R.sleep(40000); assert.deepEqual([R.A.run('Net.up'), R.A.run('OVER')], [0, '']); await R.H.back(); await R.both(); assert.deepEqual([R.A.run('Net.j + Net.slot'), R.H.run('G.mates.length'), R.A.run('OVER')], [id, 1, '']);
    /* სტუმარი 40 წამით: მასპინძელმა ის უკვე გაუშვა და თავიდან შესვლას სთხოვს (Online.over თვითონ ისევ შედის) */ R.A.leave(); await R.sleep(40000); assert.equal(R.H.run('G.mates.length'), 0); await R.A.back(); await R.until(() => R.A.run('OVER'), 9000); assert.equal(R.A.run('OVER'), 'again');
  });

  test('ყველა სერვერი დუმს: მოთამაშე ამას მალე იგებს და გაუქმებაც მაშინვე მუშაობს', async t => {
    const R = await pair(t, { hubs: 2 }); await R.host(); R.post.cut(); for (const h of R.hub) h.cut(); const t0 = R.clock.t; await assert.rejects(R.join(), /^Error: offline$/); assert.ok(R.clock.t - t0 < 17000, `${R.clock.t - t0}`); await R.sleep(3000); assert.equal(R.A.run('Cord.live.size'), 0); const J = R.go('zzzzz'); await R.sleep(3000); R.A.run('Net.cancel()'); await R.until(() => J.ok); assert.equal(J.bad.message, 'quiet'); await R.sleep(3000); assert.equal(R.A.run('Cord.live.size'), 0);
  });
});

test('გახსნილი სამყაროს ჩანაწერი: iPhone-მა გვერდი დახურა და იგივე სამყარო იგივე კოდით იხსნება', async () => {
  const { ctx, run } = load(), mem = new Map(), store = M => ({ getItem: k => M.get(k) ?? null, setItem: (k, v) => { M.set(k, String(v)); }, removeItem: k => { M.delete(k); } }); let held = []; Object.assign(ctx, { localStorage: store(mem), sessionStorage: store(new Map()), COARSE: true }); ctx.matchMedia = () => ({ matches: ctx.COARSE, addEventListener() {} }); ctx.navigator.locks = { query: async () => ({ held }), request: async (n, o, f) => { held.push({ name: n }); await f({}); held = []; } };
  run("G.net = 1; Net.code = 'abcde'; Net.key = 'k'; G.w = { meta: { id: 'w1' } }; Save.list = async () => [{ id: 'w1' }]; Online.keep({})"); const rec = () => JSON.parse(mem.get('samskneli.open')), old = async () => { const r = await run('Online.old()'); return r && r.c + r.k + r.id; }; assert.deepEqual([rec().c, rec().k, rec().id, rec().n], ['abcde', 'k', 'w1', 0]); assert.equal(await old(), null, 'ეს სამყარო სხვა ფანჯარაში ისევ ღიაა'); held = []; assert.equal(await old(), 'abcdekw1');
  /* კომპიუტერზე დახურული ფანჯარა მართლა დახურულია */ ctx.COARSE = false; assert.equal(await old(), null); run("Online.mine('abcde')"); assert.equal(await old(), 'abcdekw1'); ctx.COARSE = true;
  const put = o => { mem.set('samskneli.open', JSON.stringify({ c: 'abcde', k: 'k', id: 'w1', t: Date.now(), n: 0, ...o })); return old(); }; assert.equal(await put({ t: Date.now() - 700000 }), null, 'ძველია'); assert.equal(await put({ n: 2 }), null, 'ორჯერ უკვე იხსნებოდა თავისით'); assert.equal(await put({ id: 'w2' }), null, 'ეს სამყარო აღარ არის'); assert.equal(await put({ c: '<b>' }), null); mem.set('samskneli.open', '{'); assert.equal(await old(), null);
  /* თავის ბმულზე მასპინძელი სტუმრად არ შედის */ await put({}); ctx.location.hash = '#play-abcde'; assert.equal(run('Online.fromLink()'), 0); run('Online.held = 1; Online.keep(0)'); assert.equal(mem.has('samskneli.open'), false);
});
