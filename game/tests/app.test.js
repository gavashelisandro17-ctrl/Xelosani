'use strict';
/* აპის გზები მეგობართან: იმავე Wi-Fi-ზე (ტელეფონი სერვერია, window.Droid შემცვლელით) და ინტერნეტით (WebRTC შემცვლელით).
   ნამდვილი Java tests/phone.test.js-ში მოწმდება. საათი FAST-ჯერ აჩქარებულია */
const { test, describe, after } = require('node:test'), assert = require('node:assert/strict'); const { sim } = require('./load.js'), { nap } = require('./net.js'), { start } = require('../server.js'); const FAST = 6;

/* PeerJS-ის გამცნობი: ვინც არ არის, მის წერილს 5 წამში EXPIRE მოჰყვება */
class Post {
  constructor() { this.on = new Map(); this.down = 0; }
  socket() { const net = this; return class { constructor(u) { const q = new URL(u); this.readyState = 0; this.id = q.searchParams.get('id'); this.token = q.searchParams.get('token'); setTimeout(() => { if (net.down) { this.end(); return; } const o = net.on.get(this.id); this.readyState = 1; if (o && o.token !== this.token) { this.hear({ type: 'ID-TAKEN' }); this.end(); return; } net.on.set(this.id, this); this.hear({ type: 'OPEN' }); }, 2); } hear(o) { this.onmessage?.({ data: JSON.stringify(o) }); } end() { if (this.readyState === 3) return; this.readyState = 3; if (net.on.get(this.id) === this) net.on.delete(this.id); this.onclose?.(); } close() { setTimeout(() => this.end(), 1); } send(t) { const m = JSON.parse(t); if (m.type === 'HEARTBEAT') return; const go = n => { const o = net.on.get(m.dst); if (o) o.hear({ ...m, src: this.id }); else if (n) setTimeout(go, 5000 / FAST, 0); else this.hear({ type: 'EXPIRE', src: m.dst, dst: this.id }); }; setTimeout(go, 1, 1); } }; }
  cut() { this.down = 1; for (const s of [...this.on.values()]) s.end(); }
}
/* WebRTC: ორი მხარე ერთმანეთს მხოლოდ მაშინ უკავშირდება, როცა ორივემ ორივე აღწერა და მისამართი მიიღო. loss: პაკეტი იკარგება, wall: პირდაპირი გზა არ არის */
class Air {
  constructor() { this.all = new Map(); this.n = 0; this.loss = 0; this.wall = 0; }
  peer() { const net = this; return class { constructor() { this.id = String(++net.n); net.all.set(this.id, this); this.connectionState = 'new'; this.got = 0; } createDataChannel(n, o) { assert.deepEqual([n, o.ordered, o.maxPacketLifeTime], ['game', false, 500]); return this.ch = net.channel(this); }
    async setLocalDescription() { this.localDescription = { type: this.far ? 'answer' : 'offer', sdp: this.id }; setTimeout(() => this.onicecandidate?.({ candidate: { toJSON: () => ({ candidate: 'c' + this.id }) } }), 1); setTimeout(() => this.onicecandidate?.({ candidate: null }), 2); } async setRemoteDescription(d) { this.far = net.all.get(d.sdp); this.link(); } async addIceCandidate(c) { assert.ok(this.far, 'მისამართი აღწერაზე ადრე მოვიდა'); assert.match(c.candidate, /^c\d+$/); this.got = 1; this.link(); this.far.link(); }
    link() { const f = this.far; if (!f || f.far !== this || !this.got || !f.got || this.up || this.connectionState === 'closed') return; this.up = f.up = 1; if (net.wall) { setTimeout(() => { for (const p of [this, f]) if (p.connectionState !== 'closed') { p.connectionState = 'failed'; p.onconnectionstatechange?.(); } }, 40); return; } const a = this.ch ? this : f, b = a.far; b.ch = net.channel(b); b.ondatachannel?.({ channel: b.ch }); for (const p of [a, b]) { p.connectionState = 'connected'; p.ch.readyState = 'open'; p.onconnectionstatechange?.(); p.ch.onopen?.(); } }
    close() { if (this.connectionState === 'closed') return; const f = this.far; this.connectionState = 'closed'; if (this.ch) this.ch.readyState = 'closed'; if (f?.ch?.readyState === 'open') setTimeout(() => { if (f.ch.readyState === 'closed') return; f.ch.readyState = 'closed'; f.ch.onclose?.(); }, 3); } }; }
  channel(pc) { const net = this; return { readyState: 'connecting', bufferedAmount: 0, send(t) { assert.equal(this.readyState, 'open'); if (Math.random() < net.loss) return; const o = pc.far; setTimeout(() => { if (o.ch.readyState === 'open') o.ch.onmessage?.({ data: t }); }, 1 + Math.random() * 6); } }; }
}
/* ტელეფონის გარსი: სერვერად server.js, კავშირად Node-ის WebSocket, საერთო ძახილად ear სია */
const srv = start(0, '127.0.0.1'); after(async () => { const s = await srv; s.close(); s.closeAllConnections?.(); });
async function droid(p, ear, me) {
  const port = (await srv).address().port, W = new Map(), D = { looks: 0, log: [], card: '' }; let n = 0; const tell = (...a) => setTimeout(() => { p.ctx.NEWS = [a]; p.run('App.hear(NEWS)'); }, 0); ear.push(D); D.hear = c => { if (D.looks && me.wifi) tell('found', 0, '127.0.0.1 ' + c); }; const beat = setInterval(() => { if (D.card && me.wifi) for (const o of ear) if (o !== D) o.hear(D.card); }, 1000 / FAST); beat.unref();
  Object.assign(D, { api: { host: () => { D.log.push('host'); return me.dead ? 0 : port; }, card: j => { D.card = j; }, unhost: () => { D.log.push('unhost'); D.card = ''; }, find: v => { D.looks = v; }, address: () => '192.168.1.5', dial: at => { const id = ++n, w = new WebSocket('ws://' + at + '/online'); W.set(id, w); w.onopen = () => tell('open', id, ''); w.onmessage = e => tell('text', id, String(e.data)); w.onclose = () => { if (W.delete(id)) tell('gone', id, ''); }; return id; }, send: (id, t) => { W.get(id)?.send(t); return 0; }, hang: id => { const w = W.get(id); W.delete(id); w?.close(); }, share: t => D.log.push(t) } }); p.ctx.Droid = D.api; p.run('App.on = true'); return D;
}
async function pair(t, { app = 0, wifi = 1, dead = 0 } = {}) {
  const T0 = performance.now(), post = new Post(), air = new Air(), ear = [], [H, A] = await Promise.all([sim(), sim({ bare: 1, luck: 77 })]); let on = 0; /* რაც ღია დარჩა, პროცესს აღარ აკავებს */ t.after(() => { for (const p of [H, A]) p.run('Net.stop()'); }); for (const p of [H, A]) { Object.assign(p.ctx, { WebSocket: post.socket(), RTCPeerConnection: air.peer(), performance: { now: () => T0 + (performance.now() - T0) * FAST }, setTimeout: (f, t = 0, ...a) => setTimeout(f, t / FAST, ...a), setInterval: (f, t) => setInterval(f, t / FAST) }); p.run("Link.served = 0; Net.pulse = () => {}; for (const k of ['changed', 'said', 'line', 'folks']) Online[k] = () => {}; Online.over = w => { globalThis.OVER = w; }; globalThis.OVER = ''"); if (app) p.droid = await droid(p, ear, { wifi, dead }); }
  const until = async (f, max = 4000) => { for (let i = 0; i < max; i++) { H.run('step(1)'); if (on) A.run('step(1)'); await nap(1); if (f()) return i; } throw new Error('ვერ დაველოდეთ: ' + f); };
  const join = async code => { let ok = 0, bad = null; A.ctx.CODE = code ?? H.run('Net.code'); A.run(`(async () => { const [w, H] = await Net.join(Link.clean(CODE), () => {}, { name: 'Giorgi', look: { skin: 1, hair: 2, style: 3, top: 4 } }); Game.enter(w, H); Net.entered(); })()`).then(() => { ok = 1; }, e => { ok = 1; bad = e; }); await until(() => ok, 9000); if (bad) throw bad; on = 1; };
  const both = async () => { const [x, y] = A.run('[G.p.tx + 5, G.p.ty - 5]'), k = (both.k = !both.k) ? 'T.stone' : 'T.dirt', at = p => p.run(`G.w.at(${x}, ${y}) === ${k} && G.w.at(${x + 1}, ${y}) === ${k}`); A.run(`G.w.set(${x}, ${y}, ${k})`); H.run(`G.w.set(${x + 1}, ${y}, ${k})`); await until(() => at(H) && at(A)); }; return { post, air, H, A, until, join, both, host: () => H.run('Net.host()'), kind: p => p.run('Net.L.kind') };
}

/* ოთხივე უმეტესად ელოდება, ამიტომ ერთად მიდის */
describe('გზები მეგობართან', { concurrency: 4 }, () => {
  test('ინტერნეტით: კოდით შესვლა, დაკარგული პაკეტები, გაწყვეტის მერე დაბრუნება და დახურვა', async t => {
    const R = await pair(t); await R.host(); assert.equal(R.kind(R.H), 'rtc'); await assert.rejects(R.join('zzzzz'), /^Error: nogame$/); await R.join('https://example.org/game/#play-' + R.H.run('Net.code').toUpperCase()); assert.equal(R.kind(R.A), 'rtc'); await R.both(); R.air.loss = .15; await R.both(); await R.both();
    /* გზა გაწყდა: სტუმარი თავისით რეკავს და იმავე ადგილს იკავებს */ const slot = R.A.run('Net.slot'); [...R.air.all.values()].at(-1).close(); await R.until(() => !R.A.run('Net.up')); await R.until(() => R.A.run('Net.up')); await R.both(); assert.deepEqual([R.A.run('Net.slot'), R.H.run('G.mates.length')], [slot, 1]);
    /* გამცნობი გაითიშა: თამაშს არ ეტყობა, მასპინძელი კი თავისით ბრუნდება */ R.post.cut(); await R.until(() => !R.H.run('Net.L.net')); await R.both(); R.post.down = 0; await R.until(() => R.H.run('Net.L.net')); R.H.run('Net.stop()'); await R.until(() => R.A.run('OVER')); assert.equal(R.A.run('OVER'), 'left');
  });

  test('ინტერნეტით: მოთამაშე გასაგებ მიზეზს ხედავს', async t => {
    const R = await pair(t); R.post.down = 1; await assert.rejects(R.host(), /^Error: offline$/); R.post.down = 0; await R.host(); R.air.wall = 1; await assert.rejects(R.join(), /^Error: noway$/); R.air.wall = 0; R.post.down = 1; R.post.cut(); await assert.rejects(R.join(), /^Error: offline$/); R.post.down = 0; await R.until(() => R.H.run('Net.L.net')); await R.join(); await R.both(); for (const k of ['offline', 'noway', 'apart', 'nophone', 'nogame', 'taken', 'noanswer', 'lost', 'left']) assert.equal(R.H.run(`WHY.${k}.length`), 2, k);
  });

  test('აპი: იმავე Wi-Fi-ზე თამაში სიაში თავისით ჩნდება და ინტერნეტი არ სჭირდება', async t => {
    const R = await pair(t, { app: 1 }); R.post.down = 1; await R.host(); const code = R.H.run('Net.code'), list = () => R.A.run('Link.games().map(g => g.code + g.hero + g.n)').join(); assert.deepEqual([R.kind(R.H), R.H.run('Net.L.net'), R.H.run('App.url(Net.code)')], ['app', 0, `http://192.168.1.5:${(await srv).address().port}/#play-${code}`]); R.A.run('App.look(1)'); await R.until(() => list() === code + 'Maker1'); R.A.run('App.look(0)');
    await R.join(); assert.equal(R.kind(R.A), 'ws'); await R.both(); R.H.run('App.share(Net.code)'); assert.ok(R.H.droid.log.at(-1).includes(code)); assert.deepEqual([...R.H.run('Link.games()')], []); R.H.run('Net.stop()'); await R.until(() => R.A.run('OVER')); assert.equal(R.A.run('OVER'), 'left'); assert.equal(R.H.droid.log.at(-1), 'unhost'); await R.until(() => !list(), 6000); assert.equal(R.A.run('App.wires.size'), 0);
  });

  test('აპი: სხვა ქსელიდან იგივე კოდი ინტერნეტით მუშაობს', async t => {
    const R = await pair(t, { app: 1, wifi: 0 }); await R.host(); await R.until(() => R.H.run('Net.L.net')); await assert.rejects(R.join('zzzzz'), /^Error: nogame$/); await R.join(); assert.deepEqual([R.kind(R.H), R.kind(R.A)], ['app', 'rtc']); await R.both(); R.H.run('Net.kick(1)'); await R.until(() => R.A.run('OVER')); assert.equal(R.A.run('OVER'), 'removed');
    /* არც სერვერი ჩაირთო და არც ინტერნეტია */ const D = await pair(t, { app: 1, wifi: 0, dead: 1 }); D.post.down = 1; await assert.rejects(D.join('zzzzz'), /^Error: apart$/); D.H.ctx.RTCPeerConnection = undefined; await assert.rejects(D.host(), /^Error: nophone$/);
  });
});
