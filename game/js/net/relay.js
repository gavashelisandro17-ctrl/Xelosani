'use strict';
/* სარეზერვო გზა ინტერნეტით: უფასო საჯარო გადამცემები (MQTT 3.1.1, WebSocket-ით). მობილური ინტერნეტი ორ ტელეფონს ერთმანეთთან პირდაპირ ხშირად არ უშვებს, გადამცემამდე კი ორივე აღწევს.
   — ყველა სერვერს ერთდროულად ვუკავშირდებით: რომელიმე თუ არ მუშაობს ან ქსელი კეტავს, დანარჩენი რჩება. სტუმარი იმას ირჩევს, საიდანაც მასპინძლის პასუხი პირველი მოვიდა.
   — გადამცემზე ყველაფერს სხვებიც ხედავენ, ამიტომ ყველა შეტყობინება დაშიფრულია (AES-GCM). გასაღებიც და თემის სახელიც თამაშის კოდიდან გამოითვლება: თვითონ კოდი სერვერმა არ იცის.
   თემები: g — სტუმრებისგან, c — მასპინძლის მოკლე პასუხები, m — თამაშის პაკეტები ყველასთვის.
   სტუმარი: J (აქ ხარ?) · S (მდგომარეობა) · W (წერილი პირდაპირი გზისთვის, წინ ცდის ნომრით) · Q (წავედი). მასპინძელი: O (აქ ვარ) · W · X (აღარ გისმენ) · M (პაკეტი) · B (თამაში დაიხურა) */
const TXT = new TextDecoder();
const Relay = {
  HUBS: ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://mqtt.eclipseprojects.io/mqtt', 'wss://test.mosquitto.org:8081/mqtt'],
  /* საჯარო სერვერს პირდაპირ გზაზე ნაკლები ერგება */ PACE: { every: 5, rate: 26, burst: 24 }, can: () => Relay.HUBS.length > 0 && !!globalThis.crypto?.subtle && typeof WebSocket === 'function',

  /* ---- შიფრი ---- */
  async keys(code) {
    const C = crypto.subtle, b = await C.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: UTF.encode('three realms relay 1'), iterations: 100000 }, await C.importKey('raw', UTF.encode(code), 'PBKDF2', false, ['deriveBits']), 384);
    return { top: 'tr/' + [...new Uint8Array(b, 0, 16)].map(v => v.toString(16).padStart(2, '0')).join('') + '/', key: await C.importKey('raw', new Uint8Array(b, 16, 32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  },
  /* ბრაუზერის შემკუმშავი აქ არ გვჭირდება: პაკეტი ნახევარი კილობაიტია, ის კი ყოველ პაკეტს რამდენიმე კადრით აყოვნებს */
  async seal(K, t) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, K.key, UTF.encode(t))), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; },
  async unseal(K, b) { return TXT.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, K.key, b.subarray(12))); },

  /* ---- MQTT ---- */
  str(s) { const b = UTF.encode(s); return [b.length >> 8, b.length & 255, ...b]; },
  pack(head, ...P) { let n = 0; for (const p of P) n += p.length; const h = [head]; let v = n; do { h.push(v > 127 ? v & 127 | 128 : v); v >>= 7; } while (v); const o = new Uint8Array(h.length + n); o.set(h); n = h.length; for (const p of P) { o.set(p, n); n += p.length; } return o; },
  /* ერთი სერვერი. on: up(H) · down(H) · msg(H, თემა, ბაიტები) */
  hub(url, on) {
    const subs = new Set(), pid = () => { id = id % 65535 + 1; return [id >> 8, id & 255]; }, ask = t => c.send(Relay.pack(0x82, pid(), Relay.str(t), [0])); let buf = new Uint8Array(0), id = 0, heard = 0; const H = {
      url, up: 0, skip: 0, get load() { return c.load; }, sub(t) { if (subs.has(t)) return; subs.add(t); if (H.up) ask(t); }, unsub(t) { if (subs.delete(t) && H.up) c.send(Relay.pack(0xa2, pid(), Relay.str(t))); },
      /* lazy: თამაშის პაკეტი. ნელ ხაზზე ის რიგში არ დგება: მალე უფრო ახალი მოვა */ pub(t, b, lazy) { if (H.up && !(lazy && c.load > 100000)) c.send(Relay.pack(0x30, Relay.str(t), b)); }, close() { clearInterval(beat); if (H.up) c.send(new Uint8Array([0xe0, 0])); H.up = 0; c.close(); },
    }, take = (h, b) => {
      const k = h >> 4; if (k === 2) { if (b[1]) { c.cut(); return; } H.up = 1; c.ok(); for (const t of subs) ask(t); on.up(H); } else if (k === 9 && b[2] === 128) { /* ეს სერვერი უსმენს, მაგრამ გვიკრძალავს */ H.close(); on.down(H); } else if (k === 3 && !(h & 1)) { const n = b[0] << 8 | b[1]; on.msg(H, TXT.decode(b.subarray(2, 2 + n)), b.slice(2 + n + (h & 6 ? 2 : 0))); }
    }, c = new Cord(url, 'mqtt', {
      open() { buf = new Uint8Array(0); c.send(Relay.pack(0x10, Relay.str('MQTT'), [4, 2, 0, 60], Relay.str('tr' + Rtc.rnd(18)))); },
      data(d) {
        if (typeof d === 'string') return; heard = performance.now(); d = new Uint8Array(d); if (buf.length) { const q = new Uint8Array(buf.length + d.length); q.set(buf); q.set(d, buf.length); d = q; } let i = 0; for (;;) {
          let n = 0, s = 0, j = i + 1, b = 128; while (b & 128 && j < d.length && s < 28) { b = d[j++]; n |= (b & 127) << s; s += 7; } if (b & 128) { if (s >= 28) { c.cut(); return; } break; } if (n > 200000) { c.cut(); return; } if (j + n > d.length) break; const h = d[i]; i = j + n; take(h, d.subarray(j, i)); if (i >= d.length) break;
        } buf = d.slice(i);
      },
      shut() { if (!H.up) return; H.up = 0; on.down(H); },
    }), /* სიჩუმეში ვეკითხებით, ისევ იქ არის თუ არა: ქსელის შეცვლისას ძველი კავშირი უხმოდ კვდება */ beat = setInterval(() => { const q = H.up ? performance.now() - heard : 0; if (q > 13000) c.cut(); else if (q > 4000) c.send(new Uint8Array([0xc0, 0])); }, 5000); return H;
  },

  /* ორივე მხარის საერთო ნაწილი: ყველა სერვერი, შიფრი და რიგი. own: თემა, რომელსაც ყოველთვის ვუსმენთ */
  base(o, own, on) {
    const B = { K: null, H: [], dead: 0, lag: 0, late: 0, get up() { let n = 0; for (const h of B.H) n += h.up; return n; },
      /* to: სად გაიგზავნოს, იმ წამს, როცა უკვე დაშიფრულია */ send(ch, t, to, lazy) { if (!B.K || (lazy && B.lag > 6)) return; B.lag++; out = out.then(() => Relay.seal(B.K, t)).then(b => { for (const h of to()) h.pub(B.K.top + ch, b, lazy); }).catch(e => console.warn(e)).finally(() => { B.lag--; }); },
      close() { B.dead = 1; clearInterval(T); setTimeout(() => { for (const h of B.H) h.close(); }, 900); },
    }, T = setInterval(() => on.beat(), 1000); let out = Promise.resolve(), inn = out;
    Relay.keys(o.code).then(K => { if (B.dead) return; B.K = K; for (const u of Relay.HUBS) { const h = Relay.hub(u, { up: h => { if (!B.dead) on.up(h); }, down: h => { if (!B.dead) on.down(h); }, msg(h, t, b) { if (B.dead || B.late > 300 || !t.startsWith(K.top)) return; const ch = t.slice(K.top.length); if (!on.want(h, ch)) return; B.late++; inn = inn.then(() => Relay.unseal(K, b)).then(s => { if (!B.dead) on.text(h, s); }).catch(() => 0).finally(() => { B.late--; }); } }); h.sub(K.top + own); B.H.push(h); } }, e => console.warn(e)); return B;
  },

  /* მასპინძელი. on: state(გზა, o) · gone(გზა) · mail(ფოსტა, სახე, გზა, d) · net() */
  host(o, on) {
    const M = new Map(); let seen = performance.now(); const B = Relay.base(o, 'g', {
      up: () => on.net(), down: () => on.net(), want: () => 1, beat() { const now = performance.now(), gap = now - seen; seen = now; for (const [id, g] of M) { if (gap > 2500) g.at += gap; if (now - g.at > 7000) { M.delete(id); on.gone?.('r:' + id); } } },
      text(h, t) {
        const i = t.indexOf(':'), id = i < 0 ? t.slice(1) : t.slice(1, i), r = i < 0 ? '' : t.slice(i + 1), j = r.indexOf(':'); if (!/^[a-z0-9]{10}$/.test(id)) return; switch (t[0]) {
          case 'J': B.send('c', 'O' + id, () => [h]); break; case 'Q': if (M.delete(id)) on.gone?.('r:' + id); break;
          case 'S': { const n = +r.slice(0, j); let g = M.get(id), q; if (!g) { if (M.size > NMAX + 4) return; M.set(id, g = { n: 0 }); } if (!(n > g.n)) return; Object.assign(g, { n, h, at: performance.now() }); try { q = JSON.parse(r.slice(j + 1)); } catch { return; } on.state('r:' + id, q); break; }
          case 'W': { let q; try { q = JSON.parse(r.slice(j + 1)); } catch { return; } on.mail({ say: (k, to, d) => B.send('c', `W${id}:${r[0]}${k}:${JSON.stringify(d)}`, () => [h]) }, r.slice(1, j), 'd:' + id + r[0], q); break; } default: break;
        }
      },
    });
    return { get up() { return B.up; }, get n() { return M.size; }, /* ხაზი ვერ ასწრებს: რასაც მოცდა შეუძლია, მოიცდის */ get busy() { if (B.lag > 3) return true; for (const g of M.values()) if (g.h?.load > 40000) return true; return false; }, /* მხოლოდ იქ, სადაც ვინმე უსმენს. ბოლო სტრიქონი: ვისგან რომელი ნომერი მოგვივიდა */ text(t) { if (M.size) B.send('m', t + '\n' + [...M].map(([id, g]) => id + g.n).join(), () => new Set([...M.values()].map(g => g.h)), 1); }, drop(k) { const id = k.slice(2), g = k.startsWith('r:') && M.get(id); if (!g) return; M.delete(id); B.send('c', 'X' + id, () => [g.h]); }, close() { if (B.dead) return; for (const t of [0, 150, 400]) setTimeout(() => B.send('c', 'B', () => B.H), t); B.close(); } };
  },

  /* სტუმარი. on: open() — მასპინძელმა გვიპასუხა · text(t) · cut() — არჩეული სერვერი გაითიშა · mail(სახე, d) */
  join(o, on) {
    const id = Rtc.rnd(10), hi = L => B.send('g', 'J' + id, () => L); let n = 0, at = performance.now(), k = 0, w = 0, q = '', /* pn, pt: რომელ ჩვენს ნომერს ველოდებით უკან და როდიდან; slow: ზედიზედ რამდენჯერ დააგვიანდა */ pn = 0, pt = 0, slow = 0, calm = 0, rest = 30000, last = at; const R = {
      cur: null, live: null, seek: 1, get up() { return B.up; }, get of() { return Relay.HUBS.length; },
      /* ეძებს თავიდან. ის სერვერი, რომელმაც ახლა გვიღალატა, ცოტა ხანს ბოლო რიგშია */ again() { const now = performance.now(), h = R.cur; if (h) { h.unsub(B.K.top + 'm'); h.skip = Math.max(h.skip, now + 15000); } R.cur = R.live = null; R.seek = 1; at = now; k = 0; hi(B.H); },
      rest() { R.seek = 0; const h = R.cur; if (!h) return; h.unsub(B.K.top + 'm'); B.send('g', 'Q' + id, () => [h]); R.cur = null; }, state(d) { const h = R.cur; if (!h) return; n++; if (!pn) { pn = n; pt = performance.now(); } B.send('g', `S${id}:${n}:${JSON.stringify(d)}`, () => [h], 1); },
      /* ფოსტა ერთი პირდაპირი ცდისთვის. q: ცდის ნომერი, რომ ძველის დაგვიანებული პასუხი ახალს არ შეერიოს */ post() { const me = q = (++w % 36).toString(36); return { say(k, to, d) { const h = R.live; if (h) B.send('g', `W${id}:${me}${k}:${JSON.stringify(d)}`, () => [h]); } }; }, close(bye) { if (B.dead) return; if (bye) for (const t of [0, 150]) setTimeout(() => B.send('g', 'Q' + id, () => B.H), t); B.close(); },
    }, B = Relay.base(o, 'c', {
      up(h) { if (R.seek) hi([h]); }, down(h) { if (h === R.live) R.live = null; if (h === R.cur) { R.cur = null; on.cut(); } }, want: (h, ch) => ch === 'c' || h === R.cur,
      beat() {
        const now = performance.now(), h = R.cur; if (now - last > 2500) pn = slow = 0; last = now; if (R.seek && (now - at < 20000 || ++k % 2)) hi(B.H);
        /* უფასო სერვერი ზოგჯერ პაკეტებს აყოვნებს და თამაში უკან რჩება: სხვაზე გადავდივართ. თუ ყველგან ასეა, ქსელია ნელი და ხშირად არ დავხტივართ */ if (h && now > calm && (slow > 2 || (pn && now - pt > 6000))) { calm = now + rest; rest *= 2; h.skip = now + 60000; on.cut(); }
      },
      text(h, t) {
        const c = t[0]; if (c === 'M') { if (h !== R.cur) return; const i = t.lastIndexOf('\n'), j = t.indexOf(id, i); if (pn && i > 0 && j > 0 && parseInt(t.slice(j + 10), 10) >= pn) { slow = performance.now() - pt > 2500 ? slow + 1 : 0; pn = 0; } on.text(i > 0 ? t.slice(0, i) : t); return; } if (c === 'B') { on.text('B'); return; } const i = t.indexOf(':'), to = i < 0 ? t.slice(1) : t.slice(1, i); if (to !== id) return; if (c === 'X') on.text('B'); else if (c === 'W') { const r = t.slice(i + 1), j = r.indexOf(':'); if (r[0] !== q) return; let d; try { d = JSON.parse(r.slice(j + 1)); } catch { return; } on.mail(r.slice(1, j), d); }
        else if (c === 'O') { const now = performance.now(); R.live ??= h; if (!R.seek || (now < h.skip && now - at < 2500)) return; R.seek = pn = slow = 0; R.cur = R.live = h; h.sub(B.K.top + 'm'); on.open(); }
      },
    }); return R;
  },
};
