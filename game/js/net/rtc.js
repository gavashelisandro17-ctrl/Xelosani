'use strict';
/* პირდაპირი კავშირი ინტერნეტით (WebRTC): საკუთარი სერვერი არ სჭირდება.
   მასპინძელი და სტუმარი ერთმანეთს ან PeerJS-ის უფასო საჯარო გამცნობთან პოულობენ, ან გადამცემებით (js/net/relay.js). გამცნობი მხოლოდ თამაშის კოდს და ქსელის მისამართებს ხედავს; თამაში მათ შორის პირდაპირ და დაშიფრულად მიდის.
   თუ ორი ქსელი პირდაპირ გზას არ იძლევა, იცდება PeerJS-ისვე შუამავალი (turn). პაკეტი შეიძლება დაიკარგოს: სანდოობას js/net/net.js უზრუნველყოფს. */
const Rtc = {
  SIGN: 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.5', PRE: 'three-realms-', PACE: { every: 3, rate: 70, burst: 90 },
  ICE: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }],
  can: () => typeof RTCPeerConnection === 'function', rnd: n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => (v % 36).toString(36)).join(''),

  /* გამცნობი: სახელით ვეწერებით და ერთმანეთს წერილებს ვუგზავნით. key: გასაღები, რომლითაც იგივე სახელი ისევ ჩვენია */
  sign(id, on, key = this.rnd(14)) {
    let t = 0; const S = { up: 0, say(type, dst, payload) { if (S.up) c.send(JSON.stringify({ type, dst, payload })); }, close() { S.up = 0; clearInterval(beat); clearTimeout(t); c.close(); } }, ping = () => c.send('{"type":"HEARTBEAT"}'), up = () => { clearTimeout(t); if (S.up) return; S.up = 1; c.ok(); ping(); on.up(); };
    const c = new Cord(`${this.SIGN}&id=${id}&token=${key}`, '', {
      /* გამცნობი „OPEN“-ს მხოლოდ ახალს უგზავნის. ვინც იმავე სახელით ბრუნდება, სანამ მისი ძველი კავშირი იქ ჯერ ცოცხლად ითვლება (წუთამდე), სიჩუმე ხვდება, თუმცა უკვე ჩაწერილია. უარი კი მაშინვე მოდის */
      open() { t = setTimeout(up, 1200); },
      data(d) { let m; try { m = JSON.parse(d); } catch { return; } if (m.type === 'OPEN') up(); else if (m.type === 'ID-TAKEN') { clearTimeout(t); on.no('taken'); } else if (typeof m.src === 'string') { up(); on.mail(m.type, m.src, m.payload); } },
      shut(n) { clearTimeout(t); S.up = 0; on.down?.(n); },
    }), beat = setInterval(() => { if (S.up) ping(); }, 5000); return S;
  },

  /* ერთი კავშირი ერთ მოწყობილობასთან. first: ვინც რეკავს, არხსაც ის ხსნის */
  peer(S, to, first, on) {
    const pc = new RTCPeerConnection({ iceServers: this.ICE }), wait = [], mine = []; let ch = null, dead = 0, known = 0, told = 0;
    const P = {
      n: 0, get live() { return ch?.readyState === 'open'; }, send(t) { if (P.live && ch.bufferedAmount < 160000) try { ch.send(t); } catch { /* ახლახან დაიხურა */ } },
      async take(k, d) { try { if (k === 'CANDIDATE') { if (known) await pc.addIceCandidate(d.c); else wait.push(d.c); return; } await pc.setRemoteDescription(d.sdp); known = 1; for (const c of wait.splice(0)) await pc.addIceCandidate(c); if (k === 'OFFER') { await pc.setLocalDescription(); tell('ANSWER'); } } catch (e) { if (dead) return; console.warn(e); if (k !== 'CANDIDATE') end(); } },
      close() { if (dead) return; dead = 1; pc.close(); },
    }, end = () => { if (dead) return; P.close(); on.end(); }, tell = k => { if (dead) return; S.say(k, to, { sdp: pc.localDescription }); told = 1; for (const c of mine.splice(0)) S.say('CANDIDATE', to, { c }); }, bind = c => { ch = c; c.onopen = () => { if (!dead) on.open?.(); }; c.onclose = end; c.onmessage = e => { if (!dead && typeof e.data === 'string') on.text(e.data); }; };
    pc.onicecandidate = e => { if (!e.candidate) return; const c = e.candidate.toJSON(); if (told) S.say('CANDIDATE', to, { c }); else mine.push(c); }; pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'failed') end(); else on.state?.(s); }; pc.ondatachannel = e => bind(e.channel);
    if (first) { bind(pc.createDataChannel('game', { ordered: false, maxPacketLifeTime: 500 })); pc.setLocalDescription().then(() => tell('OFFER'), end); } return P;
  },

  /* მასპინძელი. cb.net(1|0): გამცნობთან ვწერივართ თუ არა */
  host(o, cb) {
    const M = new Map(), all = t => { for (const p of M.values()) p.send(t); }; let dead = 0; const L = {
      net: 0, text: all, drop(k) { const p = M.get(k); if (!p) return; p.send('B'); setTimeout(() => { p.close(); if (M.get(k) === p) M.delete(k); }, 400); },
      close() { if (dead) return; dead = 1; S.close(); for (const t of [0, 120, 260]) setTimeout(all, t, 'B'); setTimeout(() => { for (const p of M.values()) p.close(); M.clear(); }, 500); },
      /* წერილი სტუმრისგან. s: საიდანაც მოვიდა, პასუხიც იქით მიდის */
      mail(s, k, from, d) {
        if (dead || !d || typeof d !== 'object') return; let p = M.get(from); if (k === 'OFFER') {
          if (p) p.close(); else if (M.size > NMAX + 6) return; const out = () => { clearTimeout(t); if (M.get(from) !== me) return; M.delete(from); cb.gone?.(from); }, me = p = Rtc.peer(s, from, 0, { end: out, text(t) { if (t === 'Q') { me.close(); out(); return; } const i = t.indexOf(':'), n = +t.slice(1, i); if (t[0] !== 'S' || !(n > me.n) || t.length > 16384) return; me.n = n; let q; try { q = JSON.parse(t.slice(i + 1)); } catch { return; } cb.state(from, q); } });
          /* ვინც დარეკა და ვეღარ შემოვიდა, ადგილს სამუდამოდ არ იკავებს */ const t = setTimeout(() => { if (me.live) return; me.close(); if (M.get(from) === me) M.delete(from); }, 30000); M.set(from, p);
        } if (p) p.take(k, d);
      },
    }, net = v => { if (L.net !== v) { L.net = v; cb.net?.(v); } }, S = this.sign(this.PRE + o.code, { up: () => net(1), down: () => net(0), no: why => { net(0); cb.no?.(why); }, mail: (k, from, d) => L.mail(S, k, from, d) }, o.key); return L;
  },

  /* სტუმრის ერთი ცდა. via: მზა ფოსტა (გადამცემით); თუ არ არის, PeerJS-ის გამცნობს ვეკითხებით.
     on: open() · text(t) · end(nogame | noanswer | noway | offline | cut) */
  dial(code, via, on) {
    let p = null, said = 0, live = 0, dead = 0, n = 0, slow = 0, S = via; const A = {
      via: !!via, get said() { return said; }, state(d) { p?.send(`S${++n}:${JSON.stringify(d)}`); }, mail(k, d) { if (dead || !p || !d || typeof d !== 'object') return; if (k === 'ANSWER') said = 1; p.take(k, d); },
      close(bye) { if (dead) return; dead = 1; clearTimeout(t); clearTimeout(slow); if (!via) S?.close(); const q = p; if (!q) return; if (bye) { q.send('Q'); setTimeout(() => q.close(), 200); } else q.close(); },
    }, end = why => { if (dead) return; A.close(); on.end(why); }, t = setTimeout(() => end(said ? 'noway' : 'noanswer'), 14000);
    const call = () => { p = this.peer(S, this.PRE + code, 1, { open() { live = 1; clearTimeout(t); /* ფოსტა ცოტა ხანს კიდევ გვჭირდება: მოკლე გზა ზოგჯერ მერე იპოვება */ if (!via) setTimeout(() => S.close(), 6000); on.open(); }, end: () => end(live ? 'cut' : 'noway'), state(s) { if (!live) return; clearTimeout(slow); slow = s === 'disconnected' ? setTimeout(end, 2500, 'cut') : 0; }, text(t) { if (!dead) on.text(t); } }); };
    if (via) call(); else S = this.sign(this.PRE + 'guest-' + this.rnd(12), { up() { on.net?.(); if (!p) call(); }, down(k) { if (!p && k > 2) end('offline'); }, no: end, mail(k, from, d) { if (k !== 'EXPIRE') A.mail(k, d); else if (!said && !live) end('nogame'); } }); return A;
  },
};
