'use strict';
/* ინტერნეტის შემცვლელები ცდებისთვის: PeerJS-ის გამცნობი, MQTT-ის გადამცემი, WebRTC, ტელეფონის გარსი და ტელეფონი, რომელიც გვერდს აჩერებს.
   ნამდვილი Java tests/phone.test.js-ში მოწმდება */
const assert = require('node:assert/strict'), { sim } = require('./load.js'), { nap } = require('./net.js'), { start } = require('../server.js'); const PEER = 'wss://0.peerjs.com/', HUB = i => `wss://hub${i}.example:8084/mqtt`, turn = () => new Promise(f => setImmediate(f));

/* საათი მხოლოდ ცდის ნაბიჯებზე მიდის, ამიტომ დატვირთული კომპიუტერი შედეგს ვერ ცვლის. busy: ნამდვილი საქმე (შიფრი, შეკუმშვა), რომელსაც საათი ელოდება */
class Clock {
  constructor() { this.t = 0; this.n = 0; this.busy = 0; this.q = new Map(); } add(f, ms = 0, every = 0, p = null) { this.q.set(++this.n, { id: this.n, at: this.t + Math.max(+ms || 0, every ? 4 : 0), f, every: every && Math.max(4, ms), p }); return this.n; }
  /* გაჩერებული გვერდის საქმე დაბრუნებამდე ელოდება */ async go(ms) { const end = this.t + ms; for (;;) { while (this.busy) await nap(0); let m = null; for (const q of this.q.values()) if (q.at <= end && !q.p?.ice && (!m || q.at < m.at || (q.at === m.at && q.id < m.id))) m = q; if (!m) break; this.t = Math.max(this.t, m.at); if (m.every) m.at = this.t + m.every; else this.q.delete(m.id); m.f(); await turn(); } this.t = end; }
  hold(f, on) { return async (...a) => { this.busy++; try { return await f.apply(on, a); } finally { this.busy--; } }; }
}
/* PeerJS-ის გამცნობი, როგორც ნამდვილი: „OPEN“ მხოლოდ ახალს მოსდის; ვინც იმავე სახელითა და გასაღებით ბრუნდება, სანამ მისი ძველი კავშირი სიაშია, სიჩუმეში ეწერება. ვინც არ არის, მის წერილს 5 წამში EXPIRE მოჰყვება */
class Post {
  constructor(clock) { this.clock = clock; this.on = new Map(); this.down = 0; }
  open(s) { const q = new URL(s.url).searchParams, o = this.on.get(s.id = q.get('id')); s.token = q.get('token'); if (o && o.token !== s.token) { this.tell(s, { type: 'ID-TAKEN' }); this.clock.add(() => s.end(), 3); return; } this.on.set(s.id, s); if (!o) this.tell(s, { type: 'OPEN' }); }
  tell(s, o) { s.hear(JSON.stringify(o)); } gone(s) { if (this.on.get(s.id) === s) this.on.delete(s.id); }
  take(s, t) { const m = JSON.parse(t); if (m.type === 'HEARTBEAT') return; const go = n => { const o = this.on.get(m.dst); if (o) this.tell(o, { ...m, src: s.id }); else if (n) this.clock.add(() => go(0), 5000); else this.tell(s, { type: 'EXPIRE', src: m.dst, dst: s.id }); }; this.clock.add(() => go(1), 20); }
  cut() { this.down = 1; for (const s of [...this.on.values()]) s.end(); }
}
/* MQTT-ის გადამცემი. პასუხებს შემთხვევით ადგილას ჭრის, რადგან ნამდვილ ქსელში საზღვრები პაკეტებს არ ემთხვევა. seen: რას ხედავს სერვერი, lag: რამდენით აყოვნებს */
class Hub {
  constructor() { this.on = new Map(); this.down = 0; this.lag = 0; this.seen = []; } open(s) { s.buf = Buffer.alloc(0); assert.equal(s.proto, 'mqtt'); } gone(s) { this.on.delete(s); } cut() { this.down = 1; for (const s of [...this.on.keys()]) s.end(); }
  tell(s, b) { for (let i = 0; i < b.length;) { const n = Math.random() < .3 ? 1 + Math.floor(Math.random() * 9) : b.length; s.hear(new Uint8Array(b.subarray(i, i += n)).buffer); } }
  take(s, d) {
    s.buf = Buffer.concat([s.buf, d]); while (s.buf.length > 1) {
      let n = 0, k = 1, m = 1; for (;; k++) { n += (s.buf[k] & 127) * m; m *= 128; if (s.buf[k] < 128) break; } if (s.buf.length < ++k + n) return; const h = s.buf[0], b = s.buf.subarray(k, k + n), str = i => String(b.subarray(i + 2, i + 2 + b.readUInt16BE(i))), T = this.on.get(s); s.buf = s.buf.subarray(k + n); if (h >> 4 !== 1) assert.ok(T, 'ჯერ CONNECT');
      switch (h >> 4) {
        case 1: assert.deepEqual([str(0), b[6], b[7], b.readUInt16BE(8)], ['MQTT', 4, 2, 60]); assert.match(str(10), /^tr[a-z0-9]{18}$/); this.on.set(s, new Set()); this.tell(s, Buffer.from([0x20, 2, 0, 0])); break; case 8: assert.equal(h, 0x82); T.add(str(2)); this.tell(s, Buffer.from([0x90, 3, b[0], b[1], 0])); break; case 10: assert.equal(h, 0xa2); T.delete(str(2)); this.tell(s, Buffer.from([0xb0, 2, b[0], b[1]])); break;
        case 3: { const t = str(0); assert.equal(h, 0x30); this.seen.push([t, Buffer.from(b.subarray(2 + b.readUInt16BE(0)))]); const q = [0x30]; let v = n; do { q.push(v > 127 ? v & 127 | 128 : v); v >>= 7; } while (v); const all = Buffer.concat([Buffer.from(q), b]); for (const [o, S] of this.on) if (S.has(t)) this.tell(o, all); break; } case 12: this.tell(s, Buffer.from([0xd0, 0])); break; case 14: s.end(); break; default: assert.fail('უცნობი პაკეტი ' + h);
      }
    }
  }
}
/* გვერდის WebSocket. dead: კავშირი უხმოდ მოკვდა — გვერდს ღია ჰგონია, სერვერსაც, მაგრამ არაფერი გადის */
const socket = (p, net) => class {
  constructor(url, proto) { Object.assign(this, { url, proto, readyState: 0, bufferedAmount: 0, dead: 0, srv: net.at(url) }); p.socks.add(this); net.clock.add(() => { if (this.readyState || this.dead) return; if (!this.srv || this.srv.down) { this.end(); return; } this.readyState = 1; this.srv.open(this); this.onopen?.(); }, 60); }
  hear(d) { net.clock.add(() => { if (this.readyState === 1 && !this.dead) this.onmessage?.({ data: d }); }, 20 + (this.srv.lag || 0)); } send(d) { assert.equal(this.readyState, 1); if (!this.dead) this.srv.take(this, typeof d === 'string' ? d : Buffer.from(d)); }
  end() { if (this.readyState === 3) return; this.readyState = 3; p.socks.delete(this); this.srv?.gone(this); if (!this.dead) this.onclose?.(); } close() { if (!this.dead) net.clock.add(() => this.end(), 1); }
};
/* WebRTC: ორი მხარე ერთმანეთს მხოლოდ მაშინ უკავშირდება, როცა ორივემ ორივე აღწერა და მისამართი მიიღო. loss: პაკეტი იკარგება, wall: პირდაპირი გზა არ არის */
class Air {
  constructor(clock) { this.clock = clock; this.all = new Map(); this.n = 0; this.loss = 0; this.wall = 0; }
  peer(p) { const net = this, later = (f, ms) => net.clock.add(f, ms); return class { constructor() { this.id = String(++net.n); this.p = p; net.all.set(this.id, this); this.connectionState = 'new'; this.got = 0; } createDataChannel(n, o) { assert.deepEqual([n, o.ordered, o.maxPacketLifeTime], ['game', false, 500]); return this.ch = net.channel(this); }
    async setLocalDescription() { this.localDescription = { type: this.far ? 'answer' : 'offer', sdp: this.id }; later(() => this.onicecandidate?.({ candidate: { toJSON: () => ({ candidate: 'c' + this.id }) } }), 1); later(() => this.onicecandidate?.({ candidate: null }), 2); } async setRemoteDescription(d) { this.far = net.all.get(d.sdp); this.link(); } async addIceCandidate(c) { assert.ok(this.far, 'მისამართი აღწერაზე ადრე მოვიდა'); assert.match(c.candidate, /^c\d+$/); this.got = 1; this.link(); this.far.link(); }
    link() { const f = this.far; if (!f || f.far !== this || !this.got || !f.got || this.up || this.connectionState === 'closed') return; this.up = f.up = 1; if (net.wall) { later(() => { for (const p of [this, f]) if (p.connectionState !== 'closed') { p.connectionState = 'failed'; p.onconnectionstatechange?.(); } }, 250); return; } const a = this.ch ? this : f, b = a.far; b.ch = net.channel(b); b.ondatachannel?.({ channel: b.ch }); for (const p of [a, b]) { p.connectionState = 'connected'; p.ch.readyState = 'open'; p.onconnectionstatechange?.(); p.ch.onopen?.(); } }
    close() { if (this.connectionState === 'closed') return; const f = this.far; this.connectionState = 'closed'; if (this.ch) this.ch.readyState = 'closed'; if (f?.ch?.readyState === 'open') later(() => { if (f.ch.readyState === 'closed') return; f.ch.readyState = 'closed'; f.ch.onclose?.(); }, 20); } }; }
  channel(pc) { const net = this; return { readyState: 'connecting', bufferedAmount: 0, send(t) { assert.equal(this.readyState, 'open'); if (Math.random() < net.loss) return; const o = pc.far; net.clock.add(() => { if (o.ch.readyState === 'open' && !o.p.ice && !pc.lost) o.ch.onmessage?.({ data: t }); }, 5 + Math.random() * 35); } }; }
  /* ორივე მხარეს ჰგონია, რომ გზა ღიაა, მაგრამ აღარაფერი გადის */ lose(p) { for (const c of this.all.values()) if (c.p === p || c.far?.p === p) c.lost = 1; }
}
/* ტელეფონის გარსი: სერვერად server.js, კავშირად Node-ის WebSocket, საერთო ძახილად ear სია */
let S0 = null; const srv = () => S0 ??= start(0, '127.0.0.1'), shut = async () => { const s = await S0; s?.close(); s?.closeAllConnections?.(); };
async function droid(p, ear, me, clock) {
  const port = (await srv()).address().port, W = new Map(), D = { looks: 0, log: [], card: '' }; let n = 0; const tell = (...a) => setTimeout(() => { p.ctx.NEWS = [a]; p.run('App.hear(NEWS)'); }, 0); ear.push(D); D.hear = c => { if (D.looks && me.wifi) tell('found', 0, '127.0.0.1 ' + c); }; clock.add(() => { if (D.card && me.wifi) for (const o of ear) if (o !== D) o.hear(D.card); }, 1000, 1);
  Object.assign(D, { api: { host: () => { D.log.push('host'); return me.dead ? 0 : port; }, card: j => { D.card = j; }, unhost: () => { D.log.push('unhost'); D.card = ''; }, find: v => { D.looks = v; }, address: () => '192.168.1.5', dial: at => { const id = ++n, w = new WebSocket('ws://' + at + '/online'); W.set(id, w); w.onopen = () => tell('open', id, ''); w.onmessage = e => tell('text', id, String(e.data)); w.onclose = () => { if (W.delete(id)) tell('gone', id, ''); }; return id; }, send: (id, t) => { W.get(id)?.send(t); return 0; }, hang: id => { const w = W.get(id); W.delete(id); w?.close(); }, share: t => D.log.push(t) } }); p.ctx.Droid = D.api; p.run('App.on = true'); return D;
}
/* ორი მოწყობილობა: H მასპინძლობს, A შედის. hubs: რამდენი გადამცემი მუშაობს. app: ტელეფონის აპი, რომლის სერვერი ნამდვილ დროში მუშაობს */
async function pair(t, { app = 0, wifi = 1, dead = 0, hubs = 0 } = {}) {
  const clock = new Clock(), post = new Post(clock), hub = Array.from({ length: hubs }, () => new Hub()), air = new Air(clock), ear = [], me = { wifi, dead }, net = { clock, at: u => u.startsWith(PEER) ? post : hub[/^wss:\/\/hub(\d)\./.exec(u)?.[1]] }, [H, A] = await Promise.all([sim(), sim({ bare: 1, luck: 77 })]); let on = 0;
  for (const p of [H, A]) {
    p.socks = new Set(); p.ice = 0; const S = {}; for (const k of ['deriveBits', 'importKey', 'encrypt', 'decrypt']) S[k] = clock.hold(crypto.subtle[k], crypto.subtle); Object.assign(p.ctx, { WebSocket: socket(p, net), RTCPeerConnection: air.peer(p), HUBS: hub.map((h, i) => HUB(i)), HOLD: f => clock.hold(f), crypto: { subtle: S, getRandomValues: a => crypto.getRandomValues(a) }, performance: { now: () => clock.t }, setTimeout: (f, ms, ...a) => clock.add(() => f(...a), ms, 0, p), setInterval: (f, ms) => clock.add(f, ms, 1, p), clearTimeout: id => { clock.q.delete(id); }, clearInterval: id => { clock.q.delete(id); } });
    p.run("Relay.HUBS = HUBS; Link.served = 0; Net.pulse = () => {}; for (const k of ['gz', 'un']) { const f = Save[k]; Save[k] = HOLD((...a) => f.apply(Save, a)); } for (const k of ['changed', 'said', 'line', 'folks', 'reach']) Online[k] = () => {}; globalThis.WAITED = []; Online.wait = (s, c, q) => WAITED.push(q); Online.over = w => { globalThis.OVER = w; }; globalThis.OVER = ''"); if (app) p.droid = await droid(p, ear, me, clock);
    /* ტელეფონი სხვა აპში გადავიდა: გვერდი ჩერდება, მისი კავშირები კი უხმოდ კვდება */ p.leave = () => { p.ctx.document.hidden = true; p.tell('visibilitychange'); p.ice = 1; for (const s of p.socks) s.dead = 1; air.lose(p); }; p.back = async () => { p.run('Cord.AWAY = 0'); await nap(3); p.ice = 0; p.ctx.document.hidden = false; p.tell('visibilitychange'); };
  }
  t.after(() => { for (const p of [H, A]) { p.ice = 0; p.run('Net.stop()'); } for (const s of [...H.socks, ...A.socks]) s.end(); clock.q.clear(); });
  const until = async (f, max = 4000) => { for (let i = 0; i < max; i++) { await clock.go(1000 / 60); if (!H.ice) H.run('step(1)'); if (on && !A.ice) A.run('step(1)'); await (app ? nap(1) : turn()); if (f()) return i; } throw new Error('ვერ დაველოდეთ: ' + f); }, sleep = ms => { const t = clock.t + ms; return until(() => clock.t > t, 1e6); };
  /* go: შესვლას იწყებს და აღარ ელოდება; join: ელოდება კიდეც. wait: რამდენ ხანს ეძებს სტუმარი */ const go = (code, wait = 300000) => { const J = { ok: 0, bad: null }; Object.assign(A.ctx, { CODE: code ?? H.run('Net.code'), WAIT: wait }); A.run(`Far.WAIT = WAIT; (async () => { const [w, H] = await Net.join(Link.clean(CODE), () => {}, { name: 'Giorgi', look: { skin: 1, hair: 2, style: 3, top: 4 } }); Game.enter(w, H); Net.entered(); })()`).then(() => { J.ok = 1; on = 1; }, e => { J.ok = 1; J.bad = e; }); return J; }, wait = async (f, max) => { let ok = 0, r, bad = null; f().then(v => { ok = 1; r = v; }, e => { ok = 1; bad = e; }); await until(() => ok, max); if (bad) throw bad; return r; }, join = async (code, ms) => { const J = go(code, ms); await until(() => J.ok, 9000); if (J.bad) throw J.bad; };
  const both = async () => { const [x, y] = A.run('[G.p.tx + 5, G.p.ty - 5]'), k = (both.k = !both.k) ? 'T.stone' : 'T.dirt', at = p => p.run(`G.w.at(${x}, ${y}) === ${k} && G.w.at(${x + 1}, ${y}) === ${k}`); A.run(`G.w.set(${x}, ${y}, ${k})`); H.run(`G.w.set(${x + 1}, ${y}, ${k})`); await until(() => at(H) && at(A)); }; return { clock, post, hub, air, me, H, A, until, sleep, go, join, both, host: () => wait(() => H.run('Net.host()')), wait, kind: p => p.run('Net.L.kind'), via: () => A.run('Net.L.via') };
}
module.exports = { HUB, Clock, Post, Hub, Air, pair, srv, shut };
