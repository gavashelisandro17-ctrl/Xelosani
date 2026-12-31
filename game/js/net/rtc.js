'use strict';
/* პირდაპირი კავშირი ინტერნეტით (WebRTC): საკუთარი სერვერი არ სჭირდება.
   მასპინძელი და სტუმარი ერთმანეთს PeerJS-ის უფასო საჯარო გამცნობთან პოულობენ. ის მხოლოდ თამაშის კოდს და ქსელის მისამართებს ხედავს; თამაში მათ შორის პირდაპირ და დაშიფრულად მიდის.
   თუ ორი ქსელი პირდაპირ გზას არ იძლევა, იცდება PeerJS-ისვე შუამავალი (turn). პაკეტი შეიძლება დაიკარგოს: სანდოობას js/net/net.js უზრუნველყოფს. */
const Rtc = {
  SIGN: 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.5', PRE: 'three-realms-', PACE: { every: 3, rate: 70, burst: 90, max: 3800 },
  ICE: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }],
  can: () => typeof RTCPeerConnection === 'function', rnd: n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => (v % 36).toString(36)).join(''),

  /* გამცნობი: სახელით ვეწერებით და ერთმანეთს წერილებს ვუგზავნით. გაწყვეტილი თავისით ბრუნდება */
  sign(id, on) {
    const key = this.rnd(14); let ws = null, dead = 0, n = 0, t = 0; const S = { up: 0, say(type, dst, payload) { if (S.up) ws.send(JSON.stringify({ type, dst, payload })); }, close() { dead = 1; S.up = 0; clearInterval(beat); clearTimeout(t); ws?.close(); } };
    const go = () => {
      let me; try { me = ws = new WebSocket(`${this.SIGN}&id=${id}&token=${key}`); } catch { setTimeout(() => { if (!dead) on.no('offline'); }); return; }
      me.onmessage = e => { let m; if (dead || me !== ws) return; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'OPEN') { S.up = 1; n = 0; on.up(); } else if (m.type === 'ID-TAKEN') on.no('taken'); else if (typeof m.src === 'string') on.mail(m.type, m.src, m.payload); };
      me.onclose = () => { if (dead || me !== ws) return; S.up = 0; on.down?.(++n); if (!dead) t = setTimeout(go, Math.min(15000, 600 << Math.min(n, 5))); };
    }, beat = setInterval(() => { if (S.up) ws.send('{"type":"HEARTBEAT"}'); }, 5000); go(); return S;
  },

  /* ერთი კავშირი ერთ მოწყობილობასთან. first: ვინც რეკავს, არხსაც ის ხსნის */
  peer(S, to, first, on) {
    const pc = new RTCPeerConnection({ iceServers: this.ICE }), wait = [], mine = []; let ch = null, dead = 0, known = 0, told = 0;
    const P = {
      n: 0, send(t) { if (ch?.readyState === 'open' && ch.bufferedAmount < 160000) try { ch.send(t); } catch { /* ახლახან დაიხურა */ } },
      async take(k, d) { try { if (k === 'CANDIDATE') { if (known) await pc.addIceCandidate(d.c); else wait.push(d.c); return; } await pc.setRemoteDescription(d.sdp); known = 1; for (const c of wait.splice(0)) await pc.addIceCandidate(c); if (k === 'OFFER') { await pc.setLocalDescription(); tell('ANSWER'); } } catch (e) { if (dead) return; console.warn(e); if (k !== 'CANDIDATE') end(); } },
      close() { if (dead) return; dead = 1; pc.close(); },
    }, end = () => { if (dead) return; P.close(); on.end(); }, tell = k => { if (dead) return; S.say(k, to, { sdp: pc.localDescription }); told = 1; for (const c of mine.splice(0)) S.say('CANDIDATE', to, { c }); }, bind = c => { ch = c; c.onopen = () => { if (!dead) on.open?.(); }; c.onclose = end; c.onmessage = e => { if (!dead && typeof e.data === 'string') on.text(e.data); }; };
    pc.onicecandidate = e => { if (!e.candidate) return; const c = e.candidate.toJSON(); if (told) S.say('CANDIDATE', to, { c }); else mine.push(c); }; pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'failed') end(); else on.state?.(s); }; pc.ondatachannel = e => bind(e.channel);
    if (first) { bind(pc.createDataChannel('game', { ordered: false, maxPacketLifeTime: 500 })); pc.setLocalDescription().then(() => tell('OFFER'), end); } return P;
  },

  /* მასპინძელი. cb.net(1|0): გამცნობთან ვწერივართ თუ არა */
  host(o, cb) {
    const M = new Map(), all = t => { for (const p of M.values()) p.send(t); }; let dead = 0; const L = {
      kind: 'rtc', host: true, id: '', ...this.PACE, net: 0, cast(d) { all('M' + JSON.stringify(d)); }, state() {}, info() {}, poll() {},
      drop(k) { const p = M.get(k); if (!p) return; p.send('B'); setTimeout(() => { p.close(); if (M.get(k) === p) M.delete(k); }, 400); }, close() { if (dead) return; dead = 1; S.close(); for (const t of [0, 120, 260]) setTimeout(all, t, 'B'); setTimeout(() => { for (const p of M.values()) p.close(); M.clear(); }, 500); },
    }, net = v => { if (L.net !== v) { L.net = v; cb.net?.(v); } };
    const S = this.sign(this.PRE + o.code, {
      up: () => net(1), down: () => net(0), no: why => { net(0); cb.no?.(why); }, mail(k, from, d) {
        if (dead || !d || typeof d !== 'object') return; let p = M.get(from); if (k === 'OFFER') {
          if (p) p.close(); else if (M.size > NMAX + 4) return; const me = p = Rtc.peer(S, from, 0, { end() { if (M.get(from) !== me) return; M.delete(from); cb.gone?.(from); }, text(t) { if (t === 'Q') { me.close(); this.end(); return; } const i = t.indexOf(':'), n = +t.slice(1, i); if (t[0] !== 'S' || !(n > me.n) || t.length > 16384) return; me.n = n; let q; try { q = JSON.parse(t.slice(i + 1)); } catch { return; } cb.state(from, q); } }); M.set(from, p);
        } if (p) p.take(k, d);
      },
    }); return L;
  },

  /* სტუმარი: კოდით რეკავს; თუ კავშირი შუა თამაშში გაწყდა, 24 წამი ხელახლა რეკავს */
  join(o, cb) {
    return new Promise((ok, no) => {
      let A = null, cur = null, dead = 0, open = 0, at = 0, n = 0, gone = 0, slow = 0; const L = { kind: 'rtc', host: false, id: '', ...this.PACE, cast() {}, state(d) { cur?.send(`S${++n}:${JSON.stringify(d)}`); }, info() {}, drop() {}, poll() {}, close() { const p = cur; cur = null; stop(); if (p) { p.send('Q'); setTimeout(() => p.close(), 200); } } };
      const hang = () => { if (!A) return; clearTimeout(A.t); A.S.close(); A.p?.close(); A = null; }, stop = () => { dead = 1; clearTimeout(slow); hang(); cur?.close(); }, end = why => { if (dead) return; stop(); if (open) cb.end?.(why); else no(new Error(why)); };
      const lost = () => { cur?.close(); cur = null; clearTimeout(slow); slow = 0; if (dead) return; if (!at) { at = performance.now(); cb.up?.(0); } again(500); }, again = ms => { hang(); if (performance.now() - at > 24000) { end(gone > 2 ? 'left' : 'lost'); return; } setTimeout(() => { if (!dead && !cur && !A) call(); }, ms); }, fail = why => { if (open) again(1500); else end(why); };
      const call = () => {
        const a = A = { p: null, said: 0, t: setTimeout(() => fail(a.said ? 'noway' : 'noanswer'), 20000) }; a.S = this.sign(this.PRE + 'guest-' + this.rnd(12), {
          up: () => { if (a !== A || a.p) return; a.p = this.peer(a.S, this.PRE + o.code, 1, {
            open: () => { if (a !== A || dead) return; /* გამცნობი ცოტა ხანს კიდევ გვჭირდება: მოკლე გზა ზოგჯერ მერე იპოვება */ cur = a.p; A = null; clearTimeout(a.t); setTimeout(() => a.S.close(), 6000); at = gone = 0; if (open) cb.up?.(1); else { open = 1; ok(L); } }, end: () => { if (cur && a.p === cur) lost(); else if (a === A) fail('noway'); }, state: s => { if (a.p !== cur || !cur) return; clearTimeout(slow); slow = s === 'disconnected' ? setTimeout(lost, 2500) : 0; },
            text: t => { if (a.p !== cur) return; if (t === 'B') { end('left'); return; } if (t[0] !== 'M') return; let q; try { q = JSON.parse(t.slice(1)); } catch { return; } cb.cast(q); },
          }); }, down: k => { if (a === A && !a.p && k > 2) fail('offline'); }, no: why => { if (a === A) fail(why); },
          mail: (k, from, d) => { if (!a.p || (a !== A && a.p !== cur)) return; if (k === 'EXPIRE') { if (a !== A || a.said) return; if (open) { gone++; again(500); } else end('nogame'); return; } if (!d || typeof d !== 'object') return; if (k === 'ANSWER') a.said = 1; a.p.take(k, d); },
        });
      }; call();
    });
  },
};
