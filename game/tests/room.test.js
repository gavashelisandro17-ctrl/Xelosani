'use strict';
/* claude.ai-ის ოთახი შემცვლელით: შეტყობინება შეიძლება დაიკარგოს, ერთი 4 კბ-ს ვერ გადააჭარბებს, ნახვის უფლებით emit აკრძალულია, პლატფორმას კი ოთახის დახურვა შეუძლია */
const test = require('node:test'), assert = require('node:assert/strict'); const { sim } = require('./load.js'), { nap } = require('./net.js'); const FAST = 8;
class Rooms {
  constructor(drop = () => 0) { Object.assign(this, { R: new Map(), drop, max: 0, id: 0, refuse: 0, n: { pres: 0, emit: 0 } }); }
  /* პლატფორმამ ოთახი დახურა: ყოველი მსმენელი ერთ შეცდომას იგებს, ძველი ობიექტი კი აღარ მუშაობს */
  end(name, code) { const all = this.R.get(name), e = Object.assign(new Error(code), { code }); for (const [id, o] of [...all]) { all.delete(id); o.dead = e; o.H = []; for (const k of o.P.keys()) if (k !== id) o.P.delete(k); for (const f of o.E.splice(0)) setTimeout(f, 1, e); } }
  page(role) {
    const net = this, me = 'p' + ++this.id, err = c => Object.assign(new Error(c), { code: c }); const enter = name => {
      if (!net.R.has(name)) net.R.set(name, new Map()); const all = net.R.get(name), P = new Map(), mine = {}, self = { P, H: [], E: [], dead: null, known: {}, put(id, d) { P.set(id, Object.freeze({ peer: id, by: null, isMe: id === me, sameTab: id === me, kind: 'viewer', guest: false, presence: structuredClone(d), updatedAt: 0 })); } };
      self.put(me, {}); for (const [id, o] of all) { self.put(id, o.known); o.put(me, {}); } all.set(me, self); const fits = o => { const n = Buffer.byteLength(JSON.stringify(o)); net.max = Math.max(net.max, n); if (n > 4096) throw err('invalid_argument'); return JSON.stringify(o); };
      return {
        name, peers: () => [...P.values()], connected: () => !self.dead, on(t, f, bad) { self.H.push(f); if (bad) self.E.push(bad); return () => 0; }, leave: async () => { if (all.get(me) !== self) return; all.delete(me); for (const o of all.values()) o.P.delete(me); },
        emit: async (t, d) => { if (self.dead) throw self.dead; const s = fits(d); if (role === 'viewer') throw err('not_permitted'); if (net.drop('emit', name, d)) return; net.n.emit++; for (const [id, o] of all) if (id !== me) setTimeout(() => { if (all.get(id) === o) for (const h of o.H) h({ peer: me, isMe: false, sameTab: false, kind: 'viewer', topic: t, data: JSON.parse(s) }); }, 2); },
        presence: async p => { if (self.dead) throw self.dead; for (const k in p) if (p[k] === null) delete mine[k]; else mine[k] = p[k]; const s = fits(mine); self.put(me, mine); if (net.drop('pres', name, p)) return; net.n.pres++; self.known = JSON.parse(s); for (const [id, o] of all) if (id !== me) setTimeout(() => { if (all.get(id) === o) o.put(me, JSON.parse(s)); }, 2); },
      };
    }; const base = enter('*'); return { use: async n => n === 'room' ? { ...base, join: async q => { if (net.refuse > 0) { net.refuse--; throw err('upstream_error'); } return enter(q); } } : null };
  }
}
/* მასპინძელი და სტუმარი; საათი FAST-ჯერ აჩქარებულია */
async function pair(role, drop, refuse = 0) {
  const net = new Rooms(drop), T0 = performance.now(), [H, A] = await Promise.all([sim(), sim({ bare: 1, luck: 77 })]); for (const [p, r] of [[H, role], [A, 'viewer']]) { Object.assign(p.ctx, { claude: net.page(r), performance: { now: () => T0 + (performance.now() - T0) * FAST }, setTimeout: (f, t = 0) => setTimeout(f, t / FAST) }); p.run("Net.pulse = () => {}; for (const k of ['changed', 'said', 'over', 'line']) Online[k] = () => {}"); }
  let on = 0; const until = async (f, max = 5000) => { for (let i = 0; i < max; i++) { H.run('step(1)'); if (on) A.run('step(1)'); await nap(1); if (f()) return i; } throw new Error('ვერ დაველოდეთ: ' + f); }; net.refuse = refuse; await H.run('Net.host()'); await A.run('Link.getRoom()'); const code = H.run('Net.code');
  const join = async () => { let ok = 0, bad = null; A.ctx.CODE = code; A.run(`(async () => { const [w, H] = await Net.join(CODE, () => {}, { name: 'Giorgi', look: { skin: 1, hair: 2, style: 3, top: 4 } }); Game.enter(w, H); Net.entered(); })()`).then(() => { ok = 1; }, e => { ok = 1; bad = e; }); await until(() => ok, 9000); if (bad) throw bad; on = 1; };
  const both = async () => { const [x, y] = A.run('[G.p.tx + 5, G.p.ty - 5]'), at = p => p.run(`G.w.at(${x}, ${y}) === T.stone && G.w.at(${x + 1}, ${y}) === T.dirt`); A.run(`G.w.set(${x}, ${y}, T.stone)`); H.run(`G.w.set(${x + 1}, ${y}, T.dirt)`); await until(() => at(H) && at(A)); };
  return { net, H, A, until, join, both, code, list: () => A.run('Link.games().map(g => g.code)') };
}

test('მასპინძელს მაშინაც პოულობენ, როცა მისი პირველი „აქ ვარ“ და თამაშის ბარათი დაიკარგა', async () => {
  const lost = { host: 0, card: 0, off: 0 }; const R = await pair('editor', (k, room, d) => k === 'pres' && (d.host && !lost.host++ || d.g && !lost.card++ || d.g === null && !lost.off++)); assert.deepEqual([...R.list()], []); await R.until(() => R.list().includes(R.code)); await R.join(); assert.deepEqual([lost.host > 1, lost.card > 1], [true, true]); await R.both(); assert.ok(R.net.max <= 4096 && R.net.n.emit > 20);
  /* დახურული თამაში სიიდან ქრება, თუმცა პირველი ცნობა ესეც დაიკარგა */ R.H.run('Net.stop()'); await R.until(() => !R.list().length); assert.ok(lost.off >= 2);
});

test('მხოლოდ ნახვის უფლებით გახსნილ გვერდზეც შეიძლება მასპინძლობა', async () => {
  const R = await pair('viewer', (k, room) => room !== '*' && k === 'pres' && Math.random() < .05); await R.until(() => R.list().includes(R.code)); await R.join(); assert.equal(R.H.run('Net.L.solo'), 1); await R.both(); await R.both(); assert.equal(R.net.n.emit, 0); assert.ok(R.net.max <= 4096); assert.equal(R.H.run('G.mates.length'), 1); assert.equal(R.A.run('G.mates[0].name'), R.H.run('G.p.name'));
});

test('თუ პლატფორმამ ოთახი შუა თამაშში დახურა, ორივე იმავე თამაშში თავისით ბრუნდება', async () => {
  const R = await pair('editor', () => 0, 2), ups = p => p.run('Net.up'), room = 'g-' + R.code; await R.join(); await R.both();
  for (const [code, refuse] of [['upstream_error', 0], ['limit_reached', 3]]) { R.net.refuse = refuse; R.net.end(room, code); await R.until(() => !ups(R.H) || !ups(R.A)); await R.until(() => ups(R.H) && ups(R.A) && R.net.R.get(room).size === 2); await R.both(); assert.deepEqual([R.H.run('[G.net, G.mates.length]').join(), R.A.run('[G.net, G.mates.length]').join()], ['1,1', '2,1']); }
  /* უფლება საბოლოოდ წაართვეს: მასპინძელი მარტო აგრძელებს */ R.net.end(room, 'revoked'); await R.until(() => R.H.run('G.net') === 0); assert.equal(R.H.run('G.mode'), 'play'); assert.ok(!R.list().length || await R.until(() => !R.list().length) >= 0);
});

test('როცა კავშირი საერთოდ არ იხსნება, მოთამაშე გასაგებ მიზეზს ხედავს', async () => {
  const R = await pair('editor'); R.net.refuse = 99; await assert.rejects(R.join(), /^Error: offline$/); assert.ok(R.H.run('WHY.offline.length') === 2); R.net.refuse = 0; await R.join(); await R.both();
});
