'use strict';
/* ტელეფონის აპი (იხ. app/): იგივე თამაში Android-ის გარსში. window.Droid გარსის მხარეა; ბრაუზერში ის არ არსებობს და აქედან არაფერი ირთვება.
   გარსი აკეთებს იმას, რასაც ბრაუზერი ვერ შეძლებს: ტელეფონს სერვერად აქცევს, იმავე Wi-Fi-ზე თამაშებს პოულობს, ფაილს ინახავს და კოდს მეგობარს უგზავნის. */
const App = {
  /* V: ვერსია, რომელსაც მოთამაშე ხედავს (იგივეა app/AndroidManifest.xml-ში). SITE: საიტი, სადაც თამაში ბრაუზერით იხსნება: მეგობარს ბმული იქ მიიყვანს */
  V: '1.2', SITE: 'https://gavashelisandro17-ctrl.github.io/Xelosani/',
  on: !!window.Droid, port: 0, wires: new Map(), near: new Map(), saving: null, looks: 0, lock: null, miss: 0, fresh: 0,
  /* ios: iPhone ან iPad (ის თავს Mac-ად ასაღებს). home: თამაში მთავარი ეკრანიდანაა გახსნილი */
  ios: /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), home: navigator.standalone === true, pad: () => !/iPhone|iPod/.test(navigator.userAgent),
  init() { this.still(); if (!this.on) { this.keep(); this.apple(); return; } document.body.classList.add('app'); Object.assign(Full, { can: () => false, on: () => true, auto() {}, why: () => '' }); },

  /* საიტიდან გახსნილი თამაში ტელეფონში რჩება (sw.js): მთავარ ეკრანზე დამატებული უინტერნეტოდაც იხსნება. claude.ai-ზე და http-ზე ეს აკრძალულია */
  keep() {
    if (window.claude || location.protocol !== 'https:') return; const f = async () => { try { const S = navigator.serviceWorker, was = S.controller; S.addEventListener('controllerchange', () => { if (was) { this.fresh = 1; this.renew(); } }); const r = await S.register('sw.js'), go = w => { if (w?.state === 'installed' && S.controller) w.postMessage('go'); }; go(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => go(w)); }); /* Chrome ახალ ვერსიას თვითონ მხოლოდ ნახევარი წუთის მერე ეძებს */ await r.update(); } catch { /* ამ ბრაუზერში არ არის */ } };
    if (document.readyState === 'complete') f(); else addEventListener('load', f); if (this.home || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => 0);
  },

  /* ახალი ვერსია უკვე ჩამოტვირთულია: სათაურზე გვერდი თავისით ახლდება, თამაშს კი არავინ აწყვეტინებს.
     ორ წუთში მეორედ აღარ: საიტი შეცვლის პირველ წუთებში ხან ძველ ფაილს იძლევა და ხან ახალს */
  renew() { if (!this.fresh || G.mode === 'play' || Menu.k !== 'title') return; this.fresh = 0; try { const n = Date.now(); if (n - sessionStorage.getItem('renew') < 120000) return; sessionStorage.setItem('renew', n); } catch { /* აკრძალულია */ } location.reload(); },

  /* iPhone-ზე App Store-ის გარეშე თამაში მხოლოდ ასე დგება: ბრაუზერის „Share“-დან მთავარ ეკრანზე. სათაურზე ღილაკი ნაბიჯებს აჩვენებს; claude.ai-ზე, http-ზე და სხვა გვერდის ჩარჩოში მას აზრი არ აქვს */
  ask() { return this.ios && !this.home && !window.claude && location.protocol === 'https:' && window === window.top; },
  apple() {
    const b = UI.el.inst; b.hidden = !this.ask(); b.textContent = `Install on ${this.pad() ? 'iPad' : 'iPhone'}`;
    /* დახურული კლავიატურა გვერდს ზოგჯერ აწეულს ტოვებს */ if (this.ios) addEventListener('focusout', () => setTimeout(() => { if (document.activeElement?.tagName !== 'INPUT') scrollTo(0, 0); }, 80));
    if (navigator.wakeLock && matchMedia('(pointer: coarse)').matches) { addEventListener('touchend', () => this.awake(), { passive: true }); setInterval(() => this.awake(), 5000); }
  },
  /* ეკრანი ადგილზე დგას. გადიდებას css კრძალავს (touch-action), iPhone-ზე კი ეს არ კმარა: ზედიზედ სწრაფ შეხებაზე Safari გვერდს ადიდებს ან ლინზას ხსნის.
     ამიტომ იქ თამაშის არეში ყოველი შეხება მხოლოდ ჩვენია, მენიუში კი — სწრაფი მეორე: Safari-მდე ის არ მიდის და ღილაკს ჩვენ ვაჭერთ.
     big: გვერდი უკვე გადიდებულია (ძველი ვერსიიდან მოჰყვა ან ტელეფონის პარამეტრია). მაშინ არაფერს ვკრძალავთ, რომ თითებით დაპატარავდეს */
  still() {
    const D = document, E = D.documentElement, V = window.visualViewport, big = () => !!V && V.scale > 1.02 && V.width * 1.02 < E.clientWidth, see = () => E.classList.toggle('big', big()); V?.addEventListener('resize', see); see(); if (!this.ios && !('ongesturestart' in window)) return;
    const on = (k, f, passive = false) => D.addEventListener(k, f, { capture: true, passive }), no = e => { if (e.cancelable && !big()) e.preventDefault(); return e.defaultPrevented; }, now = () => performance.now(), far = (f, q) => Math.hypot(f.clientX - q.x, f.clientY - q.y);
    const rolls = e => { for (; e && e !== D.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null; };
    let tap = null, last = null, up = -1e9, roll = -1e9, runs = false; for (const k of ['gesturestart', 'gesturechange', 'gestureend']) on(k, no); on('touchmove', e => { if (e.touches.length > 1) no(e); else if (tap?.box) { const y = e.changedTouches[0].clientY; tap.box.scrollTop += tap.Y - y; tap.Y = y; } }); on('touchcancel', () => { tap = last = null; }, true); on('scroll', () => { const n = now(); runs = n - roll < 100; roll = n; }, true);
    on('touchstart', e => {
      const t = e.target, f = e.changedTouches[0], n = now(); tap = null; if (big()) return; if (e.touches.length > 1 || t.closest('#c,.mapc,[data-t],[data-b],[data-hot]')) { last = null; no(e); return; }
      /* fast: წინა შეხება ახლახან იყო; ტექსტის ველს ის თვითონ სჭირდება. go: მოძრავი სიის გასაჩერებელი შეხება ღილაკს არ აჭერს */
      const fast = n - up < 500 && !t.matches('input:not([type=checkbox],[type=radio],[type=range])'); tap = { t, x: f.clientX, y: f.clientY, v: t.value, fast, go: !runs || n - roll > 100 };
      /* სიას თვითონ ბრაუზერი ფურცლავს და მხოლოდ შეხების ბოლო ჩერდება; იმავე ადგილას მაშინვე განმეორებულს კი ჩვენ მივყვებით (box) */
      if (!fast || t.type === 'range') return; const box = rolls(t); if (box && !(last && n - up < 360 && far(f, last) < 45)) return; if ((tap.held = no(e))) { tap.box = box; tap.Y = f.clientY; }
    });
    on('touchend', e => { const q = tap, f = e.changedTouches[0]; tap = last = null; up = now(); if (!q || e.touches.length || far(f, q) > 12) return; if (q.go) last = q; if (!q.fast || q.t.value !== q.v || !(no(e) || q.held) || !q.go) return; (q.t.isConnected ? q.t : D.elementFromPoint(f.clientX, f.clientY))?.closest('button,input,label,[data-act],[data-key]')?.click(); });
  },
  /* თამაშისას ტელეფონის ეკრანი თავისით არ ქრება, თორემ სამყარო მეგობრებისთვისაც ჩერდება (აპში ამას გარსი უვლის). პაუზაზე მარტო მოთამაშის ეკრანი ისევ ისვენებს */
  async awake() {
    const v = !document.hidden && G.mode === 'play' && (!!G.net || !UI.menuOn), old = this.lock; if (v === !!old || (v && this.miss > 5)) return; if (!v) { this.lock = null; old.release?.().catch(() => 0); return; }
    const me = this.lock = {}; try { const l = await navigator.wakeLock.request('screen'); if (this.lock !== me) { l.release().catch(() => 0); return; } this.lock = l; this.miss = 0; l.addEventListener('release', () => { if (this.lock === l) this.lock = null; }); } catch { this.miss++; if (this.lock === me) this.lock = null; }
  },

  /* გარსიდან მოსული ამბები: რაც ერთად დაგროვდა, ერთად მოდის */
  hear(L) { for (const [k, id, t] of L) if (k === 'found') this.found(t); else if (k === 'saved') { const f = this.saving; this.saving = null; f?.(id); } else { const w = this.wires.get(id); if (w) w.hear(k, t); else if (k === 'open') Droid.hang(id); } },

  /* ტელეფონის „უკან“. 0: აქ უკან წასასვლელი აღარ არის და აპი იხურება */
  back() {
    if (!UI.el.say.hidden) { Online.talk(0); return 1; } if (Menu.k === 'loading') { Net.cancel(); return 1; } if (Menu.k === 'ending') { Menu.skip?.(); return 1; } if (Menu.k === 'title' || Menu.k === 'fail' || (!Menu.k && G.mode !== 'play')) return 0;
    if (Menu.k) Menu.back(); else if (G.sleep) { G.sleep = 0; UI.sleep(0); } else UI.key('pause'); return 1;
  },

  /* ---- თამაშები იმავე Wi-Fi-ზე ---- */
  look(v) { this.looks = Math.max(0, this.looks + (v ? 1 : -1)); Droid.find(this.looks > 0); },
  found(t) { const i = t.indexOf(' '), ip = t.slice(0, i); let g; try { g = JSON.parse(t.slice(i + 1)); } catch { return; } const code = Link.clean(g?.code), port = int(g?.port, 1, 65535); if (code && port && !(G.net === 1 && code === Net.code) && (this.near.size < 60 || this.near.has(code))) this.near.set(code, { ...g, code, at: ip + ':' + port, t: performance.now() }); },
  games() { const now = performance.now(); return [...this.near.values()].filter(g => now - g.t < 6000); },
  async seek(code, ms = 1700) { this.look(1); try { for (let t = 0; t < ms; t += 100) { const g = this.near.get(code); if (g && performance.now() - g.t < 6000) return g.at; await nap(100); } return ''; } finally { this.look(0); } },
  card(g) { Droid.card(g ? JSON.stringify({ ...g, port: this.port }) : ''); },
  /* ვისაც აპი არ აქვს, იმავე Wi-Fi-დან ბრაუზერით შემოდის */
  url(code) { const a = Droid.address(); return a && this.port ? `http://${a}:${this.port}/#play-${code}` : ''; },
  /* საიტზე „Share“ თამაშის ზემოთ იხსნება და გვერდი არ ჩერდება; აპში კი ბმული საიტისაა, რომ iPhone-ზეც გაიხსნას */
  share(code) { const t = 'Play Three Realms with me!'; if (this.on) Droid.share(`${t} Open the game, choose Play with Friends and type this code: ${code}\nOn iPhone, or without the app, open ${this.SITE}#play-${code}`); else navigator.share({ title: 'Three Realms', text: `${t} Open the link, or type this code in the game: ${code}`, url: Link.url(code) }).catch(() => 0); },

  /* ---- ფაილი: სად შეინახოს, მოთამაშე თვითონ ირჩევს ---- */
  save(name, b) { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); this.saving?.(0); return new Promise((ok, no) => { this.saving = v => { if (v > 0) ok(); else no(Object.assign(new Error('the phone could not write the file'), v ? 0 : { name: 'AbortError' })); }; Droid.save(name, btoa(s)); }); },
};

/* WebSocket-ის მსგავსი კავშირი, რომელსაც გარსი ატარებს. at: „ip:პორტი“ */
class Wire {
  constructor(at) { this.readyState = 0; this.bufferedAmount = 0; this.id = Droid.dial(at); App.wires.set(this.id, this); }
  hear(k, t) { if (k === 'open') { this.readyState = 1; this.onopen?.(); } else if (k === 'text') this.onmessage?.({ data: t }); else { this.readyState = 3; App.wires.delete(this.id); this.onclose?.(); } }
  send(t) { if (this.readyState === 1) this.bufferedAmount = Droid.send(this.id, t); }
  close() { if (this.readyState === 3) return; this.readyState = 3; App.wires.delete(this.id); Droid.hang(this.id); }
}
