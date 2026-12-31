'use strict';
/* ონლაინის ეკრანები: მეგობართან შესვლა, საკუთარი სამყაროს გახსნა, მოწვევა, სახელები გმირების თავზე და ჩატი.
   მეგობრისგან მოსული ტექსტი ყოველთვის textContent-ით ან esc()-ით იწერება. */
const WHY = {
  nonet: ['Online play needs a server', 'This copy of the game was opened straight from a file. Open the game on claude.ai, or start your own server: run “node server.js” in the game folder and open the address it shows.'],
  noroom: ['Online play is not available', 'Sign in to Claude and reload this page. If it still does not work, ask the owner of the page to share it with your account.'],
  offline: ['The connection did not open', 'Check your internet connection, then try again. If the internet works, close the game completely and open it once more.'],
  denied: ['This account can’t play online here', 'Ask the owner of this page to share it with your Claude account, then reload it.'],
  lost: ['The connection was lost', 'Your hero and everything you carry are saved. Join again when the connection is back.'],
  left: ['The host closed the game', 'Your hero and everything you carry are saved for next time.'],
  nogame: ['There is no open game with this code', 'Check the code with your friend. Their world must be open to friends, and the game must stay on their screen while you join.'],
  noserver: ['The game server does not answer', 'Check that the server is running, then try again.'],
  bad: ['This code does not work', 'Ask your friend to send the code or the link again.'],
  taken: ['The game could not be opened', 'Try once more.'],
  busy: ['The server is full', 'Too many games are open right now. Try again later.'],
  full: ['This game is full', 'Eight players are already inside. Try again when someone leaves.'],
  version: ['Your games are different versions', 'Reload the page, ask your friend to do the same, and join again.'],
  removed: ['The host removed you from the game', 'Your hero and everything you carry are saved.'],
  behind: ['Your connection fell too far behind', 'Your hero and everything you carry are saved. Join again.'],
  noway: ['Your devices could not reach each other', 'First compare the version on your title screens: you and your friend need the same one. If it is the same, join the same Wi-Fi, or open a hotspot on one phone and connect the other device to it, then try again.'],
  apart: ['The game was not found', 'It is not on this Wi-Fi, and the internet does not answer. Join the same Wi-Fi as your friend or check your internet connection, then try again.'],
  nophone: ['This phone could not open the game', 'Close the app, open it again and invite your friends once more.'],
  noanswer: ['Your friend’s game does not answer', 'Ask your friend to keep the game open on the screen, then try again.'],
};
/* ეს მიზეზები კავშირს ეხება: ეკრანზე ვერსია და კოდიც ჩანს, რომ ორმა მეგობარმა ერთმანეთს შეადაროს */
const LINKY = new Set(['nogame', 'noanswer', 'noway', 'offline', 'apart', 'lost']);
const Online = {
  tags: new Map(), hash: '', me: null, look: 0, sig: '', openT: 0, redo: [], deaf: 0, sec: 0, kept: null, free: null,
  who(s) { return s === Net.slot ? G.p : G.mates.find(q => q.slot === s); },

  /* ---- მისამართი: ბოლოში #play-კოდი. claude.ai-ზე Share-ის ბმულსაც ეს მიჰყვება ---- */
  setHash(c) { this.hash = c ? '#play-' + c : ''; try { if (location.hash !== this.hash) location.hash = this.hash; } catch { /* ჩარჩო არ უშვებს */ } },
  mine(c) { try { if (c) sessionStorage.setItem('samskneli.host', c); return sessionStorage.getItem('samskneli.host'); } catch { return ''; } },
  fromLink(j) { let c = j ? Link.clean(j) : ''; try { if (!c && /^#play-/.test(location.hash)) { c = Link.clean(location.hash); if (c && (c === this.mine() || c === this.kept?.c)) { this.setHash(''); c = ''; } } } catch { /* მისამართი დაფარულია */ } if (!c) return 0; this.hash = '#play-' + c; Menu.st = []; Menu.k = null; this.join(c); return 1; },
  init() {
    addEventListener('hashchange', () => { const h = location.hash; if (h === this.hash || (!h && !this.hash)) return; this.hash = h; const c = /^#play-/.test(h) ? Link.clean(h) : ''; if (!c) return; if (G.mode === 'play') UI.msg('Leave this game first, then open the invitation again', 'dim'); else if (Menu.k && Menu.k !== 'loading') this.join(c); });
    addEventListener('keydown', e => { if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey || e.repeat || !G.net || G.mode !== 'play' || UI.menuOn || UI.view || UI.modal || !UI.el.card.hidden || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target?.tagName || '')) return; e.preventDefault(); this.talk(1); });
    const f = UI.el.say, i = $('input', f); f.addEventListener('submit', e => { e.preventDefault(); const t = i.value.trim(); i.value = ''; if (t) Net.chat(t); this.talk(0); }); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); i.value = ''; this.talk(0); } }); i.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== i) this.talk(0); }, 120));
    const L = Opt.v.me; if (L) { const q = Sync.clean({ n: L.name, l: [L.look?.skin, L.look?.hair, L.look?.style, L.look?.top] }); Menu.look = q.l; Menu.hname = q.n; }
  },

  /* ---- შესვლა ---- */
  async open() { Full.auto(); sfx('ui_ok'); await Link.probe(); Menu.show('online', { L: await Save.list() }); },
  join(code, g) { Menu.show('join', { code, g }); },
  /* მეგობრის თამაში ჯერ არ გვპასუხობს: რა ხდება და რა უნდა გააკეთონ. ბოლო სტრიქონი იმისთვისაა, რომ ორმა მეგობარმა ეკრანები შეადაროს */
  wait(step, code, q) {
    if (q.s < 4) return; const line = `Version ${App.V}. Code ${code}. Servers reached: ${q.up} of ${Far.all}.`; if (!q.up) step('Connecting', .05, 'The internet does not answer yet.', line);
    else if (q.said) step('Opening the way to your friend', .08, 'Your friend’s game answers. This can take a little while.', line); else step('Waiting for your friend', .08, `Nobody answers to ${code} yet. Check the code, and ask your friend to keep the game open on the screen. You get in by yourself as soon as it answers.`, line);
  },
  enter(code, me) { this.me = me; this.at = code; return Menu.play(step => Net.join(code, step, me)).then(ok => { if (ok) this.setHash(Net.code); return ok; }); },
  /* რატომ ვერ გამოვიდა: მიზეზი და შემდეგი ნაბიჯი */
  oops(why, o = {}) { const [t, d] = WHY[why] || ['The game could not be joined', 'Try once more.']; this.setHash(''); if (G.mode !== 'play') { Menu.k = null; Menu.st = []; } Menu.show('oops', { t, d, why, ...o }, 0); },
  /* მეგობრის სამყარო დაიხურა: გმირი ინახება და სათაურზე ვბრუნდებით. again: მასპინძელმა თავიდან გახსნა ან ჩვენ დიდხანს არ ვიყავით — თავისით ისევ შევდივართ */
  async over(why) { const code = this.at, me = this.me, now = Date.now(); await Save.now().catch(e => console.warn(e)); G.net = 0; Menu.hide(); document.body.classList.remove('playing', 'cine'); UI.close(1); UI.el.card.hidden = true; UI.boss(null); UI.modal = UI.block = 0; if (G.mode === 'play') Game.leave(); Demo.show(); this.changed(); if (why === 'again') { this.redo = this.redo.filter(t => now - t < 120000); if (me && this.redo.push(now) < 4) { this.enter(code, me); return; } why = 'lost'; } this.oops(why, { code: why === 'left' || why === 'removed' ? '' : code }); },

  /* ---- მასპინძლობა ---- */
  async invite() {
    if (!UI.menuOn) Menu.pause(); if (G.net) { Menu.show('invite', {}); return; } Menu.show('invite', { wait: 1 }); try { await Net.host(); this.mine(Net.code); this.setHash(Net.code); this.keep({}); this.changed(); if (Menu.k === 'invite') Menu.show('invite', {}, 0); } catch (e) { if (!e.quiet && Menu.k === 'invite') { if (!WHY[e.message]) console.error(e); this.oops(e.message); } }
  },
  /* გვერდი თავიდან ჩაიტვირთა: იგივე სამყარო იგივე კოდით ისევ იხსნება */
  async again(code, key) { try { await Net.host(Link.clean(code), key); this.mine(Net.code); this.setHash(Net.code); this.changed(); UI.msg(`Your world is open to friends again. The code is still ${Net.code}`, 'gold'); } catch (e) { if (!e.quiet) UI.msg('Your world is closed to friends now. Invite them again from the pause menu', 'dim'); } },
  async hostW(id) { if (await Menu.start(id)) this.invite(); },
  /* ---- გახსნილი სამყაროს ჩანაწერი ----
     სანამ ადამიანი კოდს მეგობარს უგზავნის, ტელეფონს თამაშის გვერდის დახურვა შეუძლია. დაბრუნებისას იგივე სამყარო იგივე კოდით თავისით იხსნება: მეგობარს კოდი უკვე აქვს და ელოდება.
     n: ზედიზედ მერამდენედ იხსნება თავისით, რომ გაფუჭებულმა სამყარომ თამაში წრეზე არ ატრიალოს. ჩამკეტი (navigator.locks) ამბობს, რომ ეს სამყარო უკვე გახსნილია სხვა ფანჯარაში */
  keep(o) {
    if (window.claude) return; try {
      if (!o) { this.held = 0; localStorage.removeItem('samskneli.open'); this.free?.(); this.free = null; return; } this.kpT = performance.now(); localStorage.setItem('samskneli.open', JSON.stringify({ c: Net.code, k: Net.key, id: G.w.meta.id, t: Date.now(), n: 0, ...o })); if (this.held) return; this.held = 1;
      navigator.locks?.request('samskneli.open', { ifAvailable: true }, l => l && this.held ? new Promise(f => { this.free = f; }) : 0).catch(() => 0);
    } catch { /* შენახვა აკრძალულია */ }
  },
  async old() {
    let r; try { r = JSON.parse(localStorage.getItem('samskneli.open')); } catch { return null; } if (!r || window.claude || !Link.clean(r.c) || !(Date.now() - r.t < 600000) || r.n > 1) return null; /* კომპიუტერზე დახურული ფანჯარა მართლა დახურულია: იქ მხოლოდ იგივე ფანჯარა ბრუნდება */ if (r.c !== this.mine() && !matchMedia('(pointer: coarse)').matches) return null;
    try { if ((await navigator.locks.query()).held.some(l => l.name === 'samskneli.open')) return null; } catch { /* ძველი ბრაუზერი */ } return (await Save.list()).some(w => w.id === r.id) ? this.kept = r : null;
  },
  async back(r) { try { localStorage.setItem('samskneli.open', JSON.stringify({ ...r, n: r.n + 1, t: Date.now() })); } catch { /* შენახვა აკრძალულია */ } if (!await Menu.start(r.id)) return; await this.again(r.c, r.k); if (G.net === 1) { this.keep({ n: r.n + 1 }); this.invite(); } },
  /* iPhone-ზე დაბრუნების მერე ახალი კავშირი ზოგჯერ აღარ იხსნება, სანამ გვერდი თავიდან არ ჩაიტვირთება. საიტი თუ გვპასუხობს და სერვერებამდე კი ვერ ვაღწევთ, ვინახავთ და თავიდან ვტვირთავთ: კოდი იგივე რჩება */
  async stuck(now) {
    const L = Net.L; if (!App.ios || window.claude || L?.kind !== 'far' || L.net || document.hidden || (G.net === 1 ? G.mates.length : Net.up)) { this.deaf = 0; return; } this.deaf ||= now; if (now - this.deaf < 20000) return; this.deaf = now;
    try { if (Date.now() - (+sessionStorage.getItem('samskneli.fixed') || 0) < 600000) return; await Promise.race([fetch('online?' + Date.now(), { cache: 'no-store' }), nap(5000).then(() => { throw new Error('slow'); })]); if (!G.net || Net.L !== L || L.net) return; sessionStorage.setItem('samskneli.fixed', Date.now()); await Save.now(1); if (G.net === 1) this.keep({}); location.reload(); } catch { /* ინტერნეტი მართლა არ არის */ }
  },
  /* მასპინძელი მარტო აგრძელებს */
  async unhost() { await Net.bye(); Net.stop(); this.changed(); UI.msg('Your world is closed to friends', 'dim'); Menu.show('pause', {}, 0); Menu.st = []; },
  hint() { if (!Input.touch && !Input.padOn) setTimeout(() => { if (G.net && G.mode === 'play') this.line('', 'Press Enter to write to your friends.'); }, 2500); },

  /* ვიღაც შემოვიდა, გავიდა ან კავშირი შეიცვალა */
  changed() {
    const on = !!G.net; if (this.held && G.net !== 1) this.keep(0); document.body.classList.toggle('net', on); if (!on) { this.talk(0); UI.el.log.innerHTML = ''; for (const e of this.tags.values()) e.remove(); this.tags.clear(); UI.show('wait', false); if (this.hash) this.setHash(''); } else if (G.mates.length && !this.met) this.hint(); this.met = on && G.mates.length > 0;
    if (Menu.k === 'invite' && on) this.folks(); if (Menu.k === 'pause') Menu.show('pause', {}, 0);
  },

  /* ---- მოთამაშეების სია ---- */
  /* გვხედავენ თუ არა მეგობრები ამ წამს */
  reach() { const q = $('#o-net', UI.el.menu), L = Net.L; if (!q || !L) return; const own = G.net === 1, on = !own || L.net; q.textContent = L.kind === 'far' ? !own ? 'Friends open the link, or type this code under Play with Friends.' : !on ? 'Connecting to the internet. Friends can join in a moment.' : Input.touch ? 'Friends open the link or type this code. Keep the game on your screen while they join.' : 'Your world is open. Friends open the link, or type this code under Play with Friends.' : (App.port || !own ? 'Friends on this Wi-Fi see the game in their list. ' : '') + (on ? 'From anywhere else, they type this code.' : 'The internet does not answer yet, so friends farther away can’t join.'); },
  folks() {
    const u = $('#o-who', UI.el.menu); if (!u) return; this.reach(); const L = [G.p, ...G.mates].sort((a, b) => (a === G.p ? Net.slot : a.slot) - (b === G.p ? Net.slot : b.slot)); $('#o-n', UI.el.menu).textContent = `${L.length} of ${NMAX}`; u.innerHTML = ''; for (const p of L) {
      const s = p === G.p ? Net.slot : p.slot, li = mk('li', '', `<canvas></canvas><div class="wi"><b></b><small></small></div>${G.net === 1 && s ? btn('Remove', 'o-kick', '', `data-slot="${s}"`) : ''}`); $('b', li).textContent = p.name; $('small', li).textContent = [s ? '' : 'Host', p === G.p ? 'You' : ''].filter(Boolean).join(', '); const q = k => p.eq[k] && ITEMS[p.eq[k].k].set; UI.doll($('canvas', li), heroSpec(p.look, { head: q('head'), body: q('body'), legs: q('legs') }), 0); u.append(li);
    }
  },
  /* claude.ai-ზე ყველა თამაშს ვხედავთ, აპში კი — იმავე Wi-Fi-ზე გახსნილს: სია ყოველ წამს ახლდება */
  async games() {
    const e = UI.el.menu, u = $('#o-games', e); if (!u) return; if (App.on) App.look(1); else { const R = await Link.getRoom(); if (!u.isConnected) return; if (!R) { u.innerHTML = `<li class="none">${WHY.noroom[1]}</li>`; return; } }
    this.sig = null; const f = () => { if (!u.isConnected) { clearInterval(t); if (App.on) App.look(0); return; } const L = Link.games(), s = JSON.stringify(L); if (s === this.sig) return; this.sig = s; u.innerHTML = L.map(g => `<li><div class="wi"><b>${esc(g.hero || 'Friend')}</b><small>${esc(g.world)}, Day ${g.day + 1}. ${g.n} of ${NMAX} players</small></div><div class="wa">${btn('Join', 'o-pick', 'pome', `data-code="${esc(g.code)}"${g.n >= NMAX ? ' disabled' : ''}`)}</div></li>`).join('') || `<li class="none">Nobody ${App.on ? 'on this Wi-Fi ' : ''}has an open game right now. When a friend opens one, it appears here.</li>`; }, t = setInterval(f, 1000); f();
  },

  /* ---- სახელები და ჩატი ---- */
  talk(v) { const f = UI.el.say, i = $('input', f); if (f.hidden === !v) return; f.hidden = !v; UI.el.chat.classList.toggle('on', !!v); Input.clear(); if (v) i.focus(); else i.blur(); },
  line(n, t) { const u = UI.el.log, e = mk('li'), b = mk('b'); b.textContent = n; if (n) e.append(b, ' '); e.append(t); e._t = performance.now(); u.append(e); while (u.children.length > 40) u.firstChild.remove(); u.scrollTop = 1e6; },
  said(slot, t) { const m = this.who(slot); if (!m) return; this.line(m.name, t); if (m !== G.p) { m.say = t; m.sayT = performance.now() + 3000 + t.length * 60; } sfx('ui_tick'); },
  tag(m) { const e = mk('div', '', '<q></q><b></b><u><i></i></u><s></s>'); UI.el.names.append(e); this.tags.set(m.slot, e); return e; },
  frame() {
    if (!G.net) return; const now = performance.now(), R = G.R, W = R.cv.clientWidth, H = R.cv.clientHeight, T = this.tags, al = Game.al ?? 1, side = Input.touch ? 12 : 16;
    for (const m of G.mates) {
      const e = T.get(m.slot) || this.tag(m); if (m.dead) { if (!e.hidden) e.hidden = true; continue; } if (e.hidden) e.hidden = false; if (e._n !== m.name) { e._n = m.name; $('b', e).textContent = m.name; } let x = m.x, y = m.y; if (m._ox !== undefined && Math.abs(m.x - m._ox) + Math.abs(m.y - m._oy) < 60) { x = lerp(m._ox, x, al); y = lerp(m._oy, y, al); }
      let [X, Y] = UI.toScreen(x + m.w / 2, y + m.h - 42); const far = X < -8 || X > W + 8 || Y < 4 || Y > H + 60; if (far) { const [cx, cy] = UI.toScreen(x + m.w / 2, y + m.h / 2), a = Math.atan2(cy - H / 2, cx - W / 2), top = Input.touch ? 130 : 90, bot = H - (Input.touch ? 210 : 96); X = clamp(cx, side + 40, W - side - 40); Y = clamp(cy, top, bot); if (X > W - 270 && Y < 290) { if (Math.abs(cx - W / 2) * H > Math.abs(cy - H / 2) * W) Y = Math.min(bot, 290); else X = W - 270; } $('s', e).style.transform = `rotate(${a.toFixed(2)}rad)`; }
      if (e._f !== far) { e._f = far; e.classList.toggle('far', far); } const hp = Math.round(clamp(m.hp / m.maxhp, 0, 1) * 40); if (e._h !== hp) { e._h = hp; const u = $('u', e); if (u.hidden !== hp >= 40) { u.hidden = hp >= 40; e._s = undefined; } u.firstChild.style.width = hp * 2.5 + '%'; u.firstChild.className = hp < 12 ? 'low' : ''; } const s = m.say && now < m.sayT ? m.say : ''; if (e._s !== s) { e._s = s; const q = $('q', e); q.textContent = s; q.hidden = !s; e._w = s ? e.offsetWidth / 2 + 6 : 0; e._q = q.offsetHeight; e._b = e.offsetHeight - e._q; } if (e._w && !far) { X = clamp(X, e._w, W - e._w); /* ღილაკის მინიშნება სიტყვებს არ ფარავს: სიტყვები მის ზემოთ ადის */ const P = UI.pr, b = Y - e._b, t = b - e._q; let up = 0; if (P && Math.abs(X - P[0]) < e._w + P[2] / 2 && t < P[1] && b > P[1] - P[3]) up = Math.round(b - P[1] + P[3] + 4); if (t - up < 4) up = 0; if (e._u !== up) { e._u = up; e.firstChild.style.transform = up ? `translateY(${-up}px)` : ''; } } e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`;
    }
    if (T.size > G.mates.length) for (const [k, e] of T) if (!G.mates.some(m => m.slot === k)) { e.remove(); T.delete(k); }
    if (every(30)) { /* ფანჯრის ქვეშ დამალული სტრიქონი არ ძველდება: დახურვის მერე წასაკითხი დრო რჩება */ const cov = UI.view || UI.menuOn; for (const e of UI.el.log.children) if (now - e._t > 9000) e.classList.add('off'); else if (cov) e._t = Math.max(e._t, now - 5000); if (Input.touch) { const v = UI.el.vit.offsetHeight; if (v !== this.vh) { this.vh = v; document.body.style.setProperty('--vh', v + 'px'); } } }
    if (now - this.sec > 1000) { this.sec = now; if (this.held && now - this.kpT > 10000) this.keep({}); this.stuck(now); } const w = !Net.up ? G.net === 2 && Net.L.kind === 'far' && Net.L.net ? 'Waiting for the host to come back' : 'Reconnecting' : G.net === 2 && now - Net.heard > 3000 ? 'Waiting for the host' : ''; UI.set('wait', w, v => { UI.el.wait.hidden = !v; UI.el.wait.textContent = v; }); if (G.sleep) UI.set('zzz', Net.fast ? 1 : 0, v => { UI.el.sleeping.textContent = v ? 'Everyone is asleep, and the night flies by. Press any key to wake up' : 'You are asleep. The night flies by only when everyone sleeps. Press any key to wake up'; });
  },
};

Object.assign(Menu.S, {
  online: {
    html: o => {
      const k = Link.kind(); if (k === 'none') return `<div class="sheet"><header><h2>${WHY.nonet[0]}</h2></header><p class="note">${WHY.nonet[1]}</p><div class="acts">${btn('Back', 'm-back', 'pome')}</div></div>`;
      return `<div class="sheet"><header><h2>Play with Friends</h2></header><div class="cols"><section><h3>Join a friend</h3>${k === 'room' || k === 'app' ? `<ul class="worlds" id="o-games" aria-live="polite"><li class="none">Looking for open games${k === 'app' ? ' on this Wi-Fi' : ''}</li></ul>` : ''}<form id="o-form" class="ask" autocomplete="off" novalidate><label class="fld" for="o-code">Code ${k === 'app' ? '' : 'or link '}from your friend<input id="o-code" name="code" maxlength="300" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="k7m3x"${Input.touch ? '' : ' data-af'}></label><button type="submit" class="bt pome">Join</button></form><p class="note" id="o-note" aria-live="polite"></p></section><section><h3>Host your world</h3>${o.L.length ? `<ul class="worlds">${o.L.slice(0, 6).map(w => `<li><div class="wi"><b>${esc(w.name)}</b><small>${esc(w.hero)}. Day ${w.day + 1}, ${wn(w)}</small></div><div class="wa">${btn('Host', 'o-host', 'pome', `data-id="${esc(w.id)}"`)}</div></li>`).join('')}</ul>` : ''}${btn('Host a New World', 'o-new', o.L.length ? '' : 'pome')}<p class="note">Up to ${NMAX} players. Friends bring their own heroes, and your world stays on this device.</p></section></div><div class="acts">${btn('Back', 'm-back')}</div></div>`;
    },
    after(e) { Online.games(); const f = $('#o-form', e); f?.addEventListener('submit', q => { q.preventDefault(); const c = Link.clean($('#o-code', e).value); if (!c) { $('#o-note', e).textContent = 'A code is five letters and digits, like k7m3x.'; return; } sfx('ui_ok'); Online.join(c, Link.games().find(g => g.code === c)); }); },
  },
  join: {
    html: o => `<form class="sheet" id="j-form" autocomplete="off"><header><h2>Join a Friend</h2></header><p class="lead">${o.g ? `${esc(o.g.hero || 'Your friend')} is waiting in “${esc(o.g.world)}”.` : `Game <b class="code">${esc(o.code)}</b>`} Who will you be there?</p>${Menu.heroForm()}<p class="note">If you have been in this world before, you wake up with everything you had.</p><div class="acts"><button type="submit" class="bt pome" data-af>Join Game</button>${btn('Back', 'm-back')}</div></form>`,
    after(e, o) { Menu.heroLive(e); $('#j-form', e).addEventListener('submit', q => { q.preventDefault(); Full.auto(); Snd.init(); Online.enter(o.code, Menu.hero(q.target)); }); },
  },
  invite: {
    html: o => {
      if (o.wait) return `<div class="sheet"><header><h2>Invite Friends</h2></header><p class="note" aria-live="polite">Opening your world to friends</p><div class="acts">${btn('Back', 'm-back')}</div></div>`; const own = G.net === 1, room = Net.L?.kind === 'room', far = Net.L?.kind === 'far', app = App.on, send = far && !!navigator.share, url = room || app ? '' : Link.url(Net.code), near = app && own ? App.url(Net.code).split('#')[0] : '', /* ტელეფონზე ღილაკი კოდის ქვეშვეა, რომ გადახვევა არ დასჭირდეს */ both = `<div class="two">${send ? btn('Send the Link', 'o-share', 'pome') : ''}${btn('Copy Link', 'o-copy', send ? '' : 'pome')}</div>`;
      return `<div class="sheet"><header><h2>${own ? 'Invite Friends' : 'Players'}</h2></header><div class="cols"><section><h3>Game code</h3><p class="code big">${esc(Net.code)}</p>${room ? '<p class="note">Press Share, add your friends and send them the link: it opens this game. They need a Claude account.</p><claude-share hidden><button type="button" class="bt pome">Share</button></claude-share>' : app ? `<div class="two">${btn('Send the Code', 'o-share', 'pome')}</div><p class="note" id="o-net" aria-live="polite"></p>` : `${send ? both : ''}<p class="note"${far ? ' id="o-net" aria-live="polite"' : ''}>Send your friends this link, or let them type the code under Play with Friends.</p><p class="url">${esc(url)}</p>${send ? '' : both}<p class="note" id="o-note" aria-live="polite">${/^https?:\/\/(localhost|127\.|\[::1\])/.test(url) ? 'This address works only on this computer. To play from another one, open the game with the network address that the server shows.' : ''}</p>`}</section><section><h3>Players, <span id="o-n"></span></h3><ul class="folks" id="o-who"></ul>${near ? `<h3>No app?</h3><p class="note">On this Wi-Fi your friends can also play in a browser, at this address:</p><p class="url">${esc(near)}</p>` : ''}</section></div><p class="note">The world does not stop while friends are here, not even in this menu.${own && (app || far) && Input.touch ? ' Keep the game on the screen: if you leave it, the phone stops your world and your friends wait until you come back.' : ''}</p><div class="acts">${btn('Back to the Game', 'm-resume', 'pome', 'data-af')}${btn('Back', 'm-back')}${own ? btn('Stop Hosting', 'o-stop') : ''}</div></div>`;
    },
    after(e, o) { if (!o.wait) Online.folks(); },
  },
  oops: { html: o => `<div class="sheet"><header><h2>${esc(o.t)}</h2></header><p class="note">${esc(o.d)}</p>${LINKY.has(o.why) ? `<p class="fine">Version ${App.V}. ${o.code ? `Code ${esc(o.code)}. ` : ''}Reason: ${esc(o.why)}.</p>` : ''}<div class="acts">${G.mode === 'play' ? btn('Back', 'm-back', 'pome', 'data-af') : `${o.code && Online.me ? btn('Try Again', 'o-again', 'pome', `data-code="${esc(o.code)}" data-af`) : ''}${btn('Back to Title', 'm-title', o.code && Online.me ? '' : 'pome')}`}</div></div>` },
});
Object.assign(ACT, {
  'o-open': () => Online.open(), 'o-pick': b => { sfx('ui_ok'); Online.join(b.dataset.code, Link.games().find(g => g.code === b.dataset.code)); }, 'o-host': b => { Full.auto(); sfx('ui_ok'); Online.hostW(b.dataset.id); }, 'o-new': () => { Full.auto(); sfx('ui_ok'); Menu.show('create', { host: 1 }); }, 'o-invite': () => { sfx('ui_ok'); Online.invite(); }, 'o-stop': b => { b.disabled = true; Online.unhost(); }, 'o-kick': b => { b.disabled = true; Net.kick(+b.dataset.slot); },
  'o-again': b => { Full.auto(); sfx('ui_ok'); Online.enter(b.dataset.code, Online.me); }, 'o-cancel': () => { sfx('ui_close'); Net.cancel(); }, 'o-talk': () => Online.talk(1), 'o-share': () => { sfx('ui_ok'); App.share(Net.code); },
  'o-copy': async b => { const n = $('#o-note', UI.el.menu), t = Link.url(Net.code); try { await navigator.clipboard.writeText(t); n.textContent = 'The link is copied.'; sfx('ui_ok'); } catch { const r = document.createRange(); r.selectNodeContents($('.url', UI.el.menu)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); let ok = 0; try { ok = document.execCommand('copy'); } catch { /* ძველი ბრძანებაც აკრძალულია */ } n.textContent = ok ? 'The link is copied.' : 'The link is selected: copy it by hand.'; } b.blur(); },
});
