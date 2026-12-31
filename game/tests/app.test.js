'use strict';
/* მეგობართან პირდაპირი გზები: იმავე Wi-Fi-ზე (აპში ტელეფონი სერვერია) და ინტერნეტით (WebRTC). შემცვლელები tests/ways.js-შია, სარეზერვო გზა — tests/far.test.js-ში */
const { test, describe, after } = require('node:test'), assert = require('node:assert/strict'); const { pair, srv, shut } = require('./ways.js'); after(shut);

/* ოთხივე უმეტესად ელოდება, ამიტომ ერთად მიდის */
describe('გზები მეგობართან', { concurrency: 4 }, () => {
  test('ინტერნეტით: კოდით შესვლა, დაკარგული პაკეტები, გაწყვეტის მერე დაბრუნება და დახურვა', async t => {
    const R = await pair(t); await R.host(); assert.equal(R.kind(R.H), 'far'); await assert.rejects(R.join('zzzzz', 9000), /^Error: nogame$/); await R.join('https://example.org/game/#play-' + R.H.run('Net.code').toUpperCase()); assert.deepEqual([R.kind(R.A), R.via()], ['far', 2]); await R.both(); R.air.loss = .15; await R.both(); await R.both();
    /* გზა გაწყდა: სტუმარი თავისით რეკავს და იმავე ადგილს იკავებს */ const slot = R.A.run('Net.slot'); [...R.air.all.values()].at(-1).close(); await R.until(() => !R.A.run('Net.up')); await R.until(() => R.A.run('Net.up')); await R.both(); assert.deepEqual([R.A.run('Net.slot'), R.H.run('G.mates.length')], [slot, 1]);
    /* გამცნობი გაითიშა: თამაშს არ ეტყობა, მასპინძელი კი თავისით ბრუნდება */ R.post.cut(); await R.until(() => !R.H.run('Net.L.net')); await R.both(); R.post.down = 0; await R.until(() => R.H.run('Net.L.net')); R.H.run('Net.stop()'); await R.until(() => R.A.run('OVER')); assert.equal(R.A.run('OVER'), 'left');
  });

  test('ინტერნეტით: მოთამაშე გასაგებ მიზეზს ხედავს', async t => {
    const R = await pair(t); R.post.down = 1; await assert.rejects(R.host(), /^Error: offline$/); R.post.down = 0; await R.host(); R.air.wall = 1; await assert.rejects(R.join(), /^Error: noway$/); R.air.wall = 0; R.post.down = 1; R.post.cut(); await assert.rejects(R.join(), /^Error: offline$/); R.post.down = 0; await R.until(() => R.H.run('Net.L.net')); await R.join(); await R.both(); for (const k of ['offline', 'noway', 'apart', 'nophone', 'nogame', 'taken', 'noanswer', 'lost', 'left']) assert.equal(R.H.run(`WHY.${k}.length`), 2, k);
  });

  test('აპი: იმავე Wi-Fi-ზე თამაში სიაში თავისით ჩნდება და ინტერნეტი არ სჭირდება', async t => {
    const R = await pair(t, { app: 1 }); R.post.down = 1; await R.host(); const code = R.H.run('Net.code'), list = () => R.A.run('Link.games().map(g => g.code + g.hero + g.n)').join(); assert.deepEqual([R.kind(R.H), R.H.run('Net.L.net'), R.H.run('App.url(Net.code)')], ['app', 0, `http://192.168.1.5:${(await srv()).address().port}/#play-${code}`]); R.A.run('App.look(1)'); await R.until(() => list() === code + 'Maker1'); R.A.run('App.look(0)');
    await R.join(); assert.equal(R.kind(R.A), 'ws'); await R.both(); R.H.run('App.share(Net.code)'); const s = R.H.droid.log.at(-1); assert.ok(s.includes(`code: ${code}\n`) && s.endsWith(`https://gavashelisandro17-ctrl.github.io/Xelosani/#play-${code}`), 'iPhone-ს ბმული საიტისკენ სჭირდება'); assert.deepEqual([...R.H.run('Link.games()')], []); R.H.run('Net.stop()'); await R.until(() => R.A.run('OVER')); assert.equal(R.A.run('OVER'), 'left'); assert.equal(R.H.droid.log.at(-1), 'unhost'); await R.until(() => !list(), 6000); assert.equal(R.A.run('App.wires.size'), 0);
  });

  test('აპი: სხვა ქსელიდან იგივე კოდი ინტერნეტით მუშაობს', async t => {
    const R = await pair(t, { app: 1, wifi: 0 }); await R.host(); await R.until(() => R.H.run('Net.L.net')); await assert.rejects(R.join('zzzzz', 9000), /^Error: nogame$/); await R.join(); assert.deepEqual([R.kind(R.H), R.kind(R.A)], ['app', 'far']); await R.both(); R.H.run('Net.kick(1)'); await R.until(() => R.A.run('OVER')); assert.equal(R.A.run('OVER'), 'removed');
    /* არც სერვერი ჩაირთო და არც ინტერნეტია */ const D = await pair(t, { app: 1, wifi: 0, dead: 1 }); D.post.down = 1; await assert.rejects(D.join('zzzzz'), /^Error: apart$/); D.H.ctx.RTCPeerConnection = undefined; await assert.rejects(D.host(), /^Error: nophone$/);
  });

  test('აპი: სანამ სტუმარი ინტერნეტით ეძებს, მეგობარი იმავე Wi-Fi-ზე გამოჩნდა', async t => {
    const R = await pair(t, { app: 1, wifi: 0 }); await R.host(); R.H.run('for (const c of [...Cord.live]) c.close()'); const J = R.go(); await R.sleep(6000); assert.equal(J.ok, 0); R.me.wifi = 1; await R.until(() => J.ok, 9000); assert.equal(J.bad, null); assert.equal(R.kind(R.A), 'ws'); await R.both(); assert.equal(R.A.run('Cord.live.size'), 0, 'ინტერნეტით ძებნა შეწყდა');
  });
});
