'use strict';
/* ინტერნეტის გზა მეგობრამდე: პირდაპირი (js/net/rtc.js) და სარეზერვო, გადამცემებით (js/net/relay.js). ორივე ერთდროულად იცდება.
   სტუმარი იმ გზით შედის, რომელიც პირველი გაიხსნა. თუ ეს გადამცემია, პირდაპირს მერეც ეძებს და იპოვის თუ არა, მასზე გადადის; თუ გზა შუა თამაშში გაწყდა, მეორეზე თავისით გადადის.
   მოთამაშეს მისი ნიშანი ცნობს და არა გზა (js/net/net.js), ამიტომ გზის შეცვლა თამაშს არ ეტყობა.
   მასპინძელი შეიძლება იმ წუთში არც იყოს: ტელეფონი თამაშს აჩერებს, სანამ კოდს მეგობარს უგზავნის. ამიტომ სტუმარი კარგა ხანს ელოდება და როგორც კი თამაში იქ ეკრანს დაუბრუნდება, თავისით შედის. */
const Far = {
  /* რამდენ ხანს ელოდება: შესვლისას და შუა თამაშში */ WAIT: 300000, BACK: 150000, MAX: 3800, can: () => Rtc.can() || Relay.can(),
  /* რამდენ სერვერს შეიძლება მივწვდეთ */ get all() { return (Relay.can() ? Relay.HUBS.length : 0) + (Rtc.can() ? 1 : 0); },

  /* cb.net(): შეიცვალა, რამდენ სერვერზე ვართ ჩაწერილი. cb.no(მიზეზი): ვერ გაიხსნება */
  host(o, cb) {
    const net = () => cb.net?.(), rel = Relay.can() ? Relay.host(o, { state: cb.state, gone: cb.gone, net, mail: (S, k, from, d) => rtc?.mail(S, k, from, d) }) : null, rtc = Rtc.can() ? Rtc.host(o, { state: cb.state, gone: cb.gone, net, no: why => { if (!rel) cb.no?.(why); } }) : null, P = () => (rel?.n ? Relay : Rtc).PACE;
    return { kind: 'far', host: true, id: '', max: this.MAX, get every() { return P().every; }, get rate() { return P().rate; }, get burst() { return P().burst; }, get busy() { return !!rel?.busy; }, get net() { return (rel?.up || 0) + (rtc?.net || 0); }, cast(d) { const t = 'M' + JSON.stringify(d); rtc?.text(t); rel?.text(t); }, state() {}, info() {}, poll() {}, drop(k) { rtc?.drop(k); rel?.drop(k); }, close() { rtc?.close(); rel?.close(); } };
  },

  /* cb.note({ up, s, said }): სანამ ველოდებით — რამდენ სერვერს მივწვდით, რამდენი წამია და გვიპასუხა თუ არა მასპინძელმა. cb.quit: აქ იდება გაუქმება */
  join(o, cb) {
    return new Promise((ok, no) => {
      /* via: 1 გადამცემი, 2 პირდაპირი, 0 გზა ჯერ (ან აღარ) არის. A: მიმდინარე პირდაპირი ცდა, D: გახსნილი პირდაპირი გზა */
      const t0 = performance.now(); let via = 0, open = 0, dead = 0, heard = t0, from = t0, seen = t0, next = t0, A = null, D = null, bad = 0, sign = 0, said = 0, why = 'nogame';
      const P = () => (via === 1 ? Relay : Rtc).PACE, up = () => (rel?.up || 0) + sign, L = { kind: 'far', host: false, id: '', max: this.MAX, wait: this.BACK + 20000, get every() { return P().every; }, get rate() { return P().rate; }, get burst() { return P().burst; }, get via() { return via; }, get net() { return up(); }, cast() {}, state(d) { if (via === 2) D.state(d); else if (via === 1) rel.state(d); }, info() {}, drop() {}, poll() { check(); }, close() { stop(1); } };
      const stop = bye => { if (dead) return; dead = 1; clearInterval(T); Cord.heard.delete(back); A?.close(); D?.close(bye); rel?.close(bye); }, end = w => { if (dead) return; stop(); if (open) cb.end?.(w); else no(new Error(w)); };
      const use = v => { const was = via; via = v; said = 1; heard = seen = performance.now(); if (!open) { open = 1; ok(L); } else if (!was) cb.up?.(1); };
      /* გზა გაწყდა: ორივეს თავიდან ვეძებთ */
      const lose = () => { if (dead || !via) return; if (via === 2) { bad++; D?.close(); D = null; } via = 0; from = next = performance.now(); rel?.again(); cb.up?.(0); };
      const got = (v, t) => { if (dead) return; if (t === 'B') { end(open ? 'left' : 'nogame'); return; } if (v !== via || t[0] !== 'M') return; heard = performance.now(); let q; try { q = JSON.parse(t.slice(1)); } catch { return; } cb.cast(q); };
      const call = post => {
        const a = A = Rtc.dial(o.code, post, {
          net() { sign = 1; }, text(t) { if (a === D) got(2, t); }, open() { if (dead || a !== A) { a.close(); return; } A = null; D?.close(); D = a; use(2); rel?.rest(); },
          end(w) { if (dead) return; if (a === D) { D = null; lose(); return; } if (a !== A) return; A = null; why = w; if (w === 'offline') sign = 0; if (w === 'noway' || (w === 'noanswer' && post)) bad++; if (w === 'noway') said = 1; next = performance.now() + (via ? 15000 * bad : w === 'nogame' ? 2000 : w === 'offline' ? 3000 : 800); },
        });
      };
      /* ტელეფონი ეკრანზე დაბრუნდა ან ქსელი შეიცვალა: ძველი გზა ალბათ აღარ არის და ახალიც შეიძლება გამოჩნდეს */
      const back = () => { const now = performance.now(); bad = 0; next = now; if (via) heard = Math.min(heard, now - 2500); seen = now; A?.close(); A = null; };
      const check = () => {
        if (dead) return; const now = performance.now(), gap = now - seen; seen = now; /* გაჩერებული ჩვენი გვერდი იყო და არა მასპინძელი */ if (gap > 2500) { heard += gap; from += gap; } if (via && now - heard > 4000) lose(); const direct = Rtc.can() && !A && now >= next, post = direct && rel?.live ? rel.post() : null;
        if (via) { if (via === 1 && direct && bad < 4) call(post); return; } const s = now - from; if (s > (open ? this.BACK : this.WAIT)) { end(open ? 'lost' : why); return; } if (!open && !up() && s > 15000) { end('offline'); return; } if (!open && bad > 2 && !rel?.live) { end('noway'); return; } if (direct) call(post); cb.note?.({ up: up(), s: s / 1000, said });
      };
      const rel = Relay.can() ? Relay.join(o, { /* მასპინძელი აქ არის. ძველი ცდა, რომელსაც ჯერ არავინ უპასუხა, მას აღარ სჭირდება */ open() { if (dead) return; use(1); if (A && !A.via && !A.said) { A.close(); A = null; } next = performance.now(); }, text: t => got(1, t), cut() { if (via === 1) lose(); }, mail(k, d) { if (A?.via) A.mail(k, d); else if (D?.via) D.mail(k, d); } }) : null, T = setInterval(check, 250); cb.quit = () => end('quiet'); Cord.heard.add(back); check();
    });
  },
};
