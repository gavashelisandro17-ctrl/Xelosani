'use strict';
/* ონლაინის ცდებისთვის: რამდენიმე თამაში ერთ პროცესში და მათ შორის ქსელი, რომელიც აგვიანებს და პაკეტებს კარგავს */
const { sim } = require('./load.js');
const nap = ms => new Promise(f => setTimeout(f, ms));

class Hub {
  constructor({ lag = 5, jitter = 3, loss = 0, seed = 5, max = 3800, every = 5, rate = 30, burst = 45 } = {}) { Object.assign(this, { lag, jitter, loss, s: seed, max, every, rate, burst, now: 0, q: [], host: null, guests: new Map(), n: 0, sent: 0, bytes: 0, big: 0, count: 0 }); }
  rnd() { this.s = this.s * 16807 % 2147483647; return this.s / 2147483647; }
  /* ერთი ნაბიჯი: რაც უკვე უნდა მისულიყო, ახლა მიდის */
  step() { this.now++; const L = this.q.filter(m => m.at <= this.now); this.q = this.q.filter(m => m.at > this.now); L.sort((a, b) => a.at - b.at); for (const m of L) m.f(); }
  post(o, f) { const s = JSON.stringify(o), n = Buffer.byteLength(s); if (n > this.max) this.big++; this.sent++; this.bytes += n; if (this.cut || this.rnd() < this.loss) return; this.q.push({ at: this.now + this.lag + this.rnd() * this.jitter, f: () => f(JSON.parse(s)) }); }
  open(o, cb) {
    const base = { kind: 'test', host: !!o.host, every: this.every, rate: this.rate, burst: this.burst, max: this.max, info: () => {}, poll: () => {} }; if (o.host) { this.host = cb; this.code = o.code; return Promise.resolve({ ...base, cast: d => { for (const g of this.guests.values()) this.post(d, x => this.guests.get(g.id) === g && g.cb.cast(x)); }, state() {}, drop: id => this.guests.delete(id), close: () => { this.host = null; } }); }
    if (!this.host || o.code !== this.code) return Promise.reject(new Error('nogame')); const id = 'p' + ++this.n, g = { id, cb }; this.guests.set(id, g); return Promise.resolve({ ...base, cast() {}, state: d => this.post(d, x => this.host && this.host.state(id, x)), drop() {}, close: () => { this.guests.delete(id); const h = this.host; if (h) this.q.push({ at: this.now + this.lag, f: () => h.gone(id) }); } });
  }
}

/* მასპინძელი და n სტუმარი ერთ სამყაროში */
async function party(n = 1, o = {}, net = {}) {
  const hub = new Hub(net), P = [], fix = p => { p.ctx.HUB = hub; p.run(`Link.open = (o, cb) => HUB.open(o, cb); { const f = UI.msg; UI.msg = function (t, c) { if (Net.fx === 2 && G.net === 1) Net.ev('M', String(t), c || ''); return f.call(this, t, c); }; } for (const k of ['changed', 'said', 'over', 'line']) Online[k] = (...a) => LOG.push(['on-' + k, ...a]); globalThis.ERR = []; { const e = console.error; console.error = (...a) => { ERR.push(a.map(x => x && x.stack || String(x)).join(' ')); }; void e; }`); return p; };
  const L = await sim(o); L.ctx.console = Object.create(console); P.push(fix(L)); await L.run('Net.host()'); L.run('G.p.name = "Host"');
  const all = k => { for (let i = 0; i < k; i++) { hub.step(); for (const p of P) p.run('step(1)'); } };
  const add = async (name = 'Guest' + P.length, me) => {
    const g = await sim({ ...o, luck: 100 + P.length }); g.ctx.console = Object.create(console); fix(g); g.run('Game.leave()'); let done = 0, err = null; g.ctx.CODE = L.run('Net.code'); g.ctx.NAME = name; g.ctx.ME = me || {}; g.ctx.STEPS = []; const J = g.run(`(async () => { const [w, H] = await Net.join(CODE, (t, k) => STEPS.push([t, k]), { ...ME, name: NAME, look: { skin: 1, hair: 2, style: 3, top: 4 } }); Game.enter(w, H); Net.entered(); })()`).then(() => { done = 1; }, e => { done = 1; err = e; });
    for (let i = 0; !done && i < 9000; i++) { hub.step(); for (const p of P) p.run('step(1)'); await nap(1); } await J; if (err) throw err; P.push(g); all(20); return g;
  };
  for (let i = 0; i < n; i++) await add(); return { hub, P, host: P[0], guest: P[1], all, add, errs: () => P.flatMap((p, i) => p.run('ERR').map(e => i + ': ' + e)) };
}
module.exports = { Hub, party, nap };
