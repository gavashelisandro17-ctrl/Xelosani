'use strict';
/* კავშირი მეგობრებთან. გზა რამდენიმეა, ბრძანებები კი ერთი და იგივე:
   room — claude.ai-ზე გახსნილი გვერდის ოთახი, ws — საკუთარი სერვერი (server.js), far — ინტერნეტით, საკუთარი სერვერის გარეშე (js/net/far.js),
   app — ტელეფონის აპი: იმავე Wi-Fi-ზე ტელეფონი თვითონ არის სერვერი, სხვა ქსელიდან კი far-ით შემოდიან (js/app.js).
   მასპინძელი ერთ პაკეტს ყველას უგზავნის (cast), სტუმარი მხოლოდ თავის უახლეს მდგომარეობას (state): ძველი ახლით იცვლება.
   პაკეტი შეიძლება დაიკარგოს ან ორჯერ მოვიდეს: სანდოობას js/net/net.js უზრუნველყოფს.
   solo: ერთდროულად მხოლოდ ერთი პაკეტია გზაში, მეორე პირველს ცვლის (იხ. cast).
   cb: state(peer, o) · cast(o) · gone(peer) · up(1|0) · end(მიზეზი) · net() და note(…): იხ. js/net/far.js */
const CODEC = 'abcdefghjkmnpqrstuvwxyz23456789';
const Link = {
  room: null, roomP: null, mine: null, served: null, guess: 0,
  kind() { return window.claude?.use ? 'room' : App.on ? 'app' : !/^https?:$/.test(location.protocol) ? 'none' : this.served === 0 && Far.can() ? 'far' : 'ws'; },
  /* ამ მისამართზე თამაშის სერვერია თუ უბრალო საიტი? პასუხი თუ არ მოვიდა, https საიტად ითვლება (საკუთარი სერვერი http-ზეა) და მერე ისევ ვიკითხავთ */
  async probe() { if ((this.served !== null && !this.guess) || !/^(ws|far)$/.test(this.kind())) return; try { const r = await Promise.race([fetch('online', { cache: 'no-store' }), nap(5000).then(() => { throw new Error('slow'); })]); this.served = r.ok && /^Three Realms/.test(await r.text()) ? 1 : 0; this.guess = 0; } catch { if (location.protocol === 'https:') { this.served = 0; this.guess = 1; } } },
  code() { const a = crypto.getRandomValues(new Uint32Array(5)); return [...a].map(v => CODEC[v % CODEC.length]).join(''); },
  clean(s) { const c = String(s || '').toLowerCase().replace(/^.*play-/, '').replace(/[^a-z0-9]/g, ''); return c.length === 5 && [...c].every(q => CODEC.includes(q)) ? c : ''; },
  /* lan: როცა მასპინძელმა თამაში localhost-ით გახსნა, სერვერი ქსელის მისამართს გვეუბნება */
  lan: '', url(code) { try { return (this.lan || location.href.split('#')[0]) + '#play-' + code; } catch { return '#play-' + code; } },
  /* მასპინძელი: { host: 1, code, key, again }; სტუმარი: { code } */
  async open(o, cb) { await this.probe(); if (cb.off) throw new Error('quiet'); const k = this.kind(); if (k === 'none') throw new Error('nonet'); return k === 'room' ? this.viaRoom(o, cb) : k === 'app' ? this.viaApp(o, cb) : k === 'far' ? this.viaFar(o, cb) : this.viaWs(o, cb); },

  /* ---- claude.ai ---- */
  getRoom() { return this.roomP ??= Promise.resolve(window.claude?.use?.('room')).then(r => { if (!r) this.roomP = null; return this.room = r || null; }, () => { this.roomP = null; return null; }); },
  async viaRoom(o, cb) {
    const base = await this.getRoom(); if (!base) throw new Error('noroom');
    /* GONE: ამ გვერდზე ოთახი აღარ იქნება. სხვა შეცდომა დროებითია და შესვლა მეორდება */
    const GONE = /^(revoked|not_granted|capability_|transform_error)/, enter = async n => { for (let i = 0; ; i++) try { return await base.join('g-' + o.code); } catch (e) { if (i >= n || e?.code === 'not_permitted' || GONE.test(e?.code || '')) throw e; await nap(400 << i); } };
    let R; try { R = await enter(2); } catch (e) { const c = e?.code || ''; throw new Error(c === 'not_permitted' || c === 'not_granted' ? 'denied' : GONE.test(c) ? 'noroom' : 'offline'); }
    let dead = 0, busy = 0, falls = [], host = null, heard, last = new Map(), seen = new Map(), down = 0, up = 1, card = null, beat = 0, beatT = 0; const t0 = performance.now(), off = () => { dead = 1; try { R.leave().catch(() => 0); } catch { /* უკვე დახურულია */ } if (!o.host) return; if (Link.mine === L) Link.mine = null; const f = () => { if (!Link.mine) base.presence({ g: null }).catch(() => 0); }; for (const t of [0, 1500, 4500]) setTimeout(f, t); }, end = why => { if (dead) return; off(); cb.end?.(why); }, hear = m => { if (dead || o.host || m.sameTab) return; if (!host) { const q = R.peers().find(v => v.peer === m.peer); if (q?.presence.host !== 1) return; host = m.peer; } if (m.peer === host) cb.cast(m.data); }, bind = () => { R.on('m', hear, bad); if (o.host) R.presence({ host: 1 }).catch(() => 0); },
      /* პლატფორმამ ოთახი შუა თამაშში დახურა: იმავე სახელით ვბრუნდებით. ვინც ვიყავით, ის ვრჩებით */
      bad = async e => {
        const c = e?.code || ''; if (dead || busy) return; if (c === 'not_permitted' || GONE.test(c)) { end(c === 'not_permitted' || c === 'not_granted' ? 'denied' : 'lost'); return; } const now = performance.now(); falls = falls.filter(t => now - t < 60000); if (falls.push(now) > 8) { end('lost'); return; } busy = 1; if (up) { up = 0; cb.up?.(0); }
        try { R = await enter(5); } catch { busy = 0; end('lost'); return; } busy = 0; if (dead) { R.leave().catch(() => 0); return; } down = beatT = 0; if (host) seen.set(host, performance.now()); bind();
      };
    const L = {
      kind: 'room', host: !!o.host, every: 5, rate: 30, burst: 45, max: 3800, id: '',
      /* ვისაც გვერდზე მხოლოდ ნახვის უფლება აქვს, შეტყობინებას ვერ აგზავნის, თავის მდგომარეობას კი აჩვენებს: ისიც მასპინძლობს, ოღონდ ნელა */
      solo: 0, cast(d) { if (dead || busy) return; if (L.solo) { R.presence({ h: d }).catch(() => 0); return; } R.emit('m', d).catch(e => { const c = e?.code || ''; if (c === 'not_permitted') L.solo = 1; else if (GONE.test(c)) end('lost'); }); },
      state(d) { if (!dead && !busy) R.presence({ n: d }).catch(() => 0); },
      info(g) { card = g; if (!dead) base.presence({ g }).catch(() => 0); },
      /* შეტყობინება შეიძლება დაიკარგოს: „აქ ვარ“ და თამაშის ბარათი ყოველ სამ წამში მეორდება */
      again(now) { if (now - beatT < 3000) return; beatT = now; beat = (beat + 1) % 10; if (!L.solo) R.presence({ host: 1, b: beat }).catch(() => 0); if (card) base.presence({ g: { ...card, b: beat } }).catch(() => 0); },
      drop() { /* ოთახიდან ვერავის გავუშვებთ: მასპინძელი უბრალოდ აღარ უსმენს */ },
      close() { if (!dead) off(); },
      /* ყოველ ნაბიჯზე: ვინ არის აქ და რა შეცვალა. დამალულ ჩანართში onPeers დუმს, ეს კი მუშაობს */
      poll() {
        if (dead || busy) return; const now = performance.now(), on = R.connected(); if (!on) { down ||= now; if (up && now - down > 2000) { up = 0; cb.up?.(0); } } else { down = 0; if (!up) { up = 1; cb.up?.(1); } }
        const P = R.peers(), here = new Set(); for (const q of P) { if (q.sameTab) { L.id = q.peer; continue; } here.add(q.peer); if (o.host) { if (last.get(q.peer) !== q) { last.set(q.peer, q); if (q.presence.n) cb.state(q.peer, q.presence.n); } } else { if (!host && q.presence.host === 1) host = q.peer; const h = q.presence.h; if (q.peer === host && h && h !== heard) { heard = h; cb.cast(h); if (dead) return; } } }
        if (o.host) { L.again(now); for (const k of last.keys()) if (!here.has(k)) { last.delete(k); cb.gone?.(k); } } else if (host) { if (here.has(host)) seen.set(host, now); else if (on && now - (seen.get(host) || t0) > 9000) end('left'); } else if (on && now - t0 > 14000) end('nogame');
      },
    };
    if (o.host) Link.mine = L; bind();
    return L;
  },
  /* გახსნილი თამაშების სია: claude.ai-ზე ერთმანეთს ვხედავთ, აპში კი — ვინც იმავე Wi-Fi-ზეა */
  games() { const L = []; for (const g of App.on ? App.games() : this.room ? this.room.peers().filter(q => !q.sameTab).map(q => q.presence.g) : []) { if (!g || typeof g !== 'object' || !this.clean(g.code)) continue; L.push({ code: this.clean(g.code), world: String(g.world || 'World').slice(0, 28), hero: String(g.hero || '').slice(0, 18), n: clamp(g.n | 0, 1, 8), day: clamp(g.day | 0, 0, 99999), v: g.v | 0 }); } return L; },

  /* ---- ინტერნეტით ---- */
  viaFar(o, cb) {
    if (!o.host) return Far.join(o, cb); return new Promise((ok, no) => { let t = 0; const bad = why => { if (!t) return; clearTimeout(t); t = 0; L.close(); no(new Error(why)); }, L = Far.host(o, { ...cb, net() { if (t && L.net) { clearTimeout(t); t = 0; ok(L); } cb.net?.(); }, no: bad }); t = setTimeout(bad, 12000, 'offline'); /* გვერდი თავიდან ჩაიტვირთა და სამყარო ისევ იხსნება: ინტერნეტს თამაშში ველოდებით */ if (o.again) { clearTimeout(t); t = 0; ok(L); } });
  },

  /* ---- აპი ---- */
  async viaApp(o, cb) {
    if (!o.host) {
      const local = at => this.viaWs({ ...o, at }, cb), at = await App.seek(o.code) || App.near.get(o.code)?.at; if (at) try { return await local(at); } catch (e) { if (e.message !== 'noserver' && e.message !== 'nogame') throw e; } if (cb.off || !Far.can()) throw new Error(cb.off ? 'quiet' : 'nogame');
      /* აქ არ არის: ინტერნეტით ვეძებთ, თან ამ Wi-Fi-საც ვუსმენთ. ვინც პირველი გამოჩნდება */
      let t = 0, done = 0, busy = 0; const far = { ...cb }; cb.quit = () => { done = 1; far.quit?.(); }; App.look(1); try { return await new Promise((ok, no) => { t = setInterval(() => { const g = App.near.get(o.code); if (busy || !g || performance.now() - g.t > 6000) return; busy = 1; local(g.at).then(l => { if (done) { l.close(); return; } cb.quit(); ok(l); }, () => { busy = 0; }); }, 1000); Far.join(o, far).then(l => { if (done) { l.close(); return; } done = 1; ok(l); }, no); }); } catch (e) { throw e.message === 'offline' ? new Error('apart') : e; } finally { clearInterval(t); App.look(0); }
    }
    /* ერთი თამაში ორივე გზით: ახლობლები ამ ტელეფონის სერვერზე, დანარჩენები ინტერნეტით */
    App.port = Droid.host(); let near = null; if (App.port) try { near = await this.viaWs({ ...o, at: '127.0.0.1:' + App.port }, { ...cb, up() {}, end() { near = null; } }); } catch (e) { console.warn(e); } const far = Far.can() ? Far.host(o, cb) : null; if (!near && !far) throw new Error('nophone');
    return { kind: 'app', host: true, id: '', max: Far.MAX, get every() { return (far || Rtc.PACE).every; }, get rate() { return (far || Rtc.PACE).rate; }, get burst() { return (far || Rtc.PACE).burst; }, get busy() { return !!far?.busy; }, get net() { return far?.net || 0; }, cast(d) { near?.cast(d); far?.cast(d); }, state() {}, info(g) { App.card(g); }, drop(k) { near?.drop(k); far?.drop(k); }, poll() {}, close() { near?.close(); far?.close(); App.card(null); Droid.unhost(); } };
  },

  /* ---- საკუთარი სერვერი. at: აპში ჩართული სერვერის მისამართი („ip:პორტი“) ---- */
  viaWs(o, cb) {
    return new Promise((ok, no) => {
      let ws, open = 0, dead = 0, tries = 0, at = 0, alive = 0; const secret = o.key || Rtc.rnd(18), end = why => { if (dead) return; dead = 1; clearInterval(tick); try { ws?.close(); } catch { /* არ იყო ღია */ } if (open) cb.end?.(why); else no(new Error(why)); };
      const say = s => { if (ws?.readyState === 1 && ws.bufferedAmount < 400000) ws.send(s); };
      const L = { kind: 'ws', host: !!o.host, every: 3, rate: 90, burst: 120, max: 12000, id: '', cast(d) { say('M' + JSON.stringify(d)); }, state(d) { say('S' + JSON.stringify(d)); }, info() { }, drop(peer) { say('X' + peer); }, poll() { }, close() { dead = 1; clearInterval(tick); if (ws?.readyState === 1) ws.send('Q'); ws?.close(); } };
      const on = d => {
        alive = performance.now(); const k = d[0], v = d.slice(1); switch (k) {
          case 'O': L.id = v; tries = 0; at = 0; if (!open) { open = 1; ok(L); } else cb.up?.(1); break; case 'A': if (/^http:\/\/[\d.]+:\d+\/$/.test(v)) Link.lan = v; break; case 'E': end(v === 'nogame' && open ? 'left' : v); break; case 'B': end('left'); break; case 'D': cb.up?.(0); break; case 'U': cb.up?.(1); break; case '-': cb.gone?.(v); break;
          case 'S': { const i = v.indexOf(':'); let q; try { q = JSON.parse(v.slice(i + 1)); } catch { return; } cb.state?.(v.slice(0, i), q); break; } case 'M': { let q; try { q = JSON.parse(v); } catch { return; } cb.cast?.(q); break; } default: break;
        }
      };
      const go = () => {
        try { if (o.at) ws = new Wire(o.at); else { const u = new URL('online', location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.hash = ''; u.search = ''; ws = new WebSocket(u); } } catch { end('noserver'); return; } const me = ws; me.onopen = () => { alive = performance.now(); me.send(o.host ? `H${o.code}:${secret}` : 'J' + o.code); }; me.onmessage = e => { if (me === ws && typeof e.data === 'string') on(e.data); };
        me.onclose = me.onerror = () => { if (dead || me !== ws) return; ws = null; if (!open) { end('noserver'); return; } if (!at) { at = performance.now(); cb.up?.(0); } if (performance.now() - at > 24000) { end('lost'); return; } setTimeout(() => { if (!dead && !ws) go(); }, Math.min(4000, 400 * ++tries)); };
      };
      const tick = setInterval(() => { if (!ws || ws.readyState !== 1) return; if (performance.now() - alive > 15000) { const q = ws; ws = null; q.onclose = q.onerror = null; q.close(); at ||= performance.now(); cb.up?.(0); go(); return; } ws.send('P'); }, 4000); go();
    });
  },
};
