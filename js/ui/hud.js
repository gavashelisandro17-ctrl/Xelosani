'use strict';
/* ეკრანი თამაშისას: ბროწეულები, მანა, ხელის უჯრები, საათი, დავალება, ბოსის ზოლი, შეტყობინებები */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const ico = (k, cls = '') => `<i class="ic ${cls}" style="${Icons.style(k)}"></i>`;
const btn = (t, act, cls = '', x = '') => `<button type="button" class="bt ${cls}" data-act="${act}" ${x}>${t}</button>`;
const coins = n => `<span class="coin">${Math.floor(n).toLocaleString('en-US')}</span>`;
const UI = {
  dirty: true, face: null, block: 0, modal: 0, log: [], cache: {}, view: null, pool: [], toastL: [], msgT: 0, selT: 0, near: null,
  el: {},
  init() {
    for (const e of $$('[id]')) this.el[e.id] = e; this.size(); addEventListener('resize', () => { this.size(); const a = document.activeElement; if (a?.tagName === 'INPUT' && this.el.menu.contains(a)) a.scrollIntoView({ block: 'center' }); }); const h = this.el.hot; h.innerHTML = ''; this.hotE = []; for (let i = 0; i < 10; i++) { const b = mk('button', 'sl', `<i class="ic"></i><b></b><u>${(i + 1) % 10}</u>`); b.type = 'button'; b.dataset.hot = i; b.setAttribute('aria-label', `Slot ${i + 1}`); h.append(b); this.hotE.push(b); } h.addEventListener('pointerdown', e => { const b = e.target.closest('[data-hot]'); if (!b) return; if (this.view && this.view.slots) return; e.preventDefault(); e.stopPropagation(); Input.slot(+b.dataset.hot); });
    const d = this.el.dial; d.innerHTML = ''; for (let i = 0; i < 7; i++) { const w = mk('i'); w.style.backgroundImage = `var(--u${i})`; d.append(w); } const c = mk('b'); d.append(c); for (let i = 0; i < 40; i++) { const t = mk('span'); t.hidden = true; this.el.float.append(t); this.pool.push(t); }
    this.el.hud.addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) this.key(b.dataset.key); });
    /* როცა ერთი თითი ჯოისტიკზეა, მეორის შეხებას ბრაუზერი დაჭერად არ თვლის */ addEventListener('pointerup', e => { if (e.pointerType !== 'touch' || e.isPrimary || G.mode !== 'play' || this.view || this.menuOn) return; const b = e.target.closest?.('[data-key],#talk'); if (b?.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click(); }); this.touchInit(); this.panelInit?.(); this.menuInit?.();
  },
  /* ერთი ნახატის პიქსელი ეკრანის პიქსელების მთელ რიცხვს უდრის: ჩარჩოები მკვეთრი რჩება */
  size() {
    const d = window.devicePixelRatio || 1, W = innerWidth, H = innerHeight, small = W <= 760 || H <= 560, q = k => Math.max(1, Math.round(k * d)) / d, fit = (W - 8) / 240, S = document.documentElement.style, set = (k, v) => S.setProperty(k, v.toFixed(4) + 'px'); const px = q(W >= 1700 && H >= 950 ? 2.5 : small ? W < 350 ? 1.2 : 1.45 : 2);
    /* ტელეფონზე უჯრა თითისთვისაა: ხელის ზოლი მთელ სიგანეს იკავებს, ჩანთაში ექვსი უჯრა ეტევა */
    set('--px', px); set('--hx', small ? d >= 2 ? Math.min(H <= 560 ? 1.7 : 2, fit) : Math.max(1, Math.min(2, Math.floor(fit))) : Math.min(px, fit)); set('--sx', small ? Math.min(2, (Math.min(W, 560) - 32 * px - 26) / 144) : px);
  },
  show(k, v) { const e = this.el[k]; if (e.hidden === v) e.hidden = !v; },
  set(k, v, f) { if (this.cache[k] === v) return; this.cache[k] = v; f(v); },
  vitals(id, n, val, per, max) { const e = this.el[id]; while (e.children.length < n) e.append(mk('i', '', '<b></b>')); while (e.children.length > n) e.lastChild.remove(); for (let i = 0; i < n; i++) { const f = clamp((val - i * per) / per, 0, 1), q = Math.round((1 - f) * 100); this.set(id + i, q, () => { e.children[i].firstChild.style.clipPath = `inset(${q}% 0 0 0)`; }); } void max; },

  /* ყოველ კადრზე: იცვლება მხოლოდ ის, რაც მართლა შეიცვალა */
  frame(dt) {
    Opt.watch(dt); if (G.mode !== 'play') { this.floats(); return; } Save.tick(); const p = G.p, m = G.w.meta, S = this.set.bind(this); if (!p) return; this.vitals('hp', Math.ceil(p.maxhp / 20), p.hp, 20); this.vitals('mp', Math.ceil(p.maxmp / 20), p.mpv, 20); S('hpn', Math.ceil(p.hp) + '/' + p.maxhp, v => this.el.hpn.textContent = v); S('mpn', Math.floor(p.mpv) + '/' + p.maxmp, v => this.el.mpn.textContent = v); S('low', p.hp < p.maxhp * .3 && !p.dead, v => this.el.hp.classList.toggle('low', v));
    const br = p.breath < p.breathMax - 1 ? Math.max(0, Math.ceil(p.breath / p.breathMax * 10)) : -1; S('br', br, v => { this.el.breath.hidden = v < 0; if (v >= 0) this.el.breath.innerHTML = '<i></i>'.repeat(v); }); S('coins', p.coins, v => this.el.coins.innerHTML = coins(v));
    this.hot(p); this.buffs(p); S('clock', Events.time() + '|' + m.day, () => { this.el.clock.innerHTML = `<b>${Events.time()}</b> Day ${m.day + 1}`; }); S('dial', Math.round(G.t * 180), v => this.el.dial.style.transform = `rotate(${v * 2}deg)`); S('wings', m.wings.map(Number).join(''), () => { m.wings.forEach((w, i) => { this.el.dial.children[i].style.backgroundImage = `var(--${w ? 'q' : 'u'}${i})`; }); this.el.dial.title = `Wings returned: ${wingN()} / 7`; });
    this.boss2(); this.prompt(p); this.floats(); Online.frame(); if (this.msgT > 0 && (this.msgT -= dt) <= 0) this.el.msg.classList.remove('on'); if (this.selT > 0 && (this.selT -= dt) <= 0) this.el.selname.classList.remove('on'); for (let i = this.toastL.length - 1; i >= 0; i--) { const t = this.toastL[i]; if ((t.t -= dt) <= 0) { t.e.remove(); this.toastL.splice(i, 1); } }
    if (every(30)) this.quest2(); this.mini?.(); this.panelFrame?.(); if (G.dawnSave) { G.dawnSave = 0; Save.auto(); }
  },
  hot(p) {
    const v = p.inv.v + '|' + p.sel + '|' + p.inv.s.slice(0, 10).map(s => s ? s.k + s.n : '').join(); if (this.cache.hot === v) return; this.cache.hot = v; this.hotE.forEach((b, i) => { const s = p.inv.s[i], k = s ? s.k : ''; if (b._k !== k) { b._k = k; const ic = b.firstChild; if (k) { ic.style.cssText = Icons.style(k); ic.hidden = false; } else ic.hidden = true; } b.children[1].textContent = s && s.n > 1 ? s.n : ''; b.classList.toggle('on', i === p.sel); });
    const s = p.item, key = s ? itemName(s) + '|' + s.k : ''; if (this.cache.sel !== key + p.sel) { const first = this.cache.sel === undefined; this.cache.sel = key + p.sel; if (s && !first) { const e = this.el.selname; e.textContent = itemName(s); e.style.color = RARITY[ITEMS[s.k].rar]; e.classList.add('on'); this.selT = 1800; } else this.el.selname.classList.remove('on'); }
  },
  sel() { this.cache.sel = null; },
  buffs(p) { const key = p.buffs.map(b => b.k + Math.ceil(b.t / 60 / (b.t > 3600 ? 60 : 1))).join() + (p.poison > 0 ? 'p' : '') + (p.burn > 0 ? 'f' : '') + (G.aura ? 'a' : '') + (p.potT > 0 ? Math.ceil(p.potT / 60) : ''); if (this.cache.buffs === key) return; this.cache.buffs = key; const T1 = t => t > 3600 ? Math.ceil(t / 3600) + ' min' : Math.ceil(t / 60) + ' s'; let h = ''; if (G.aura) h += `<li class="good" title="Warmth of the Mother Pillar: you recover faster and evil spirits stay away">${ico('idol')}<span>Pillar’s Warmth</span></li>`; for (const b of p.buffs) h += `<li title="${esc(ITEMS[b.k].n)}">${ico(b.k)}<span>${T1(b.t)}</span></li>`; if (p.potT > 0) h += `<li class="wait" title="Draught not ready yet">${ico('heal_s')}<span>${T1(p.potT)}</span></li>`; if (p.poison > 0) h += `<li class="bad">${ico('venom')}<span>Venom</span></li>`; if (p.burn > 0) h += `<li class="bad">${ico('spark')}<span>Fire</span></li>`; this.el.buffs.innerHTML = h; },

  /* მფრინავი ტექსტები სამყაროს წერტილებზე */
  toScreen(x, y) { const R = G.R, c = R.cam; return [(x - c.x) / c.w * R.cv.clientWidth, (y - c.y) / c.h * R.cv.clientHeight]; },
  floats() { const L = G.texts, P = this.pool; for (let i = 0; i < P.length; i++) { const t = L[i], e = P[i]; if (!t || G.mode !== 'play') { if (!e.hidden) e.hidden = true; continue; } if (e._t !== t) { e._t = t; e.textContent = t.s; e.style.color = t.c; e.className = t.big ? 'big' : ''; } if (e.hidden) e.hidden = false; const [x, y] = this.toScreen(t.x, t.y), life = t.big ? 70 : 48, k = t.t / life; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${t.t < 6 ? (.6 + t.t * .09).toFixed(2) : 1})`; e.style.opacity = k > .7 ? ((1 - k) / .3).toFixed(2) : 1; } },

  /* ---- შეტყობინებები ---- */
  msg(t, c = '') { const e = this.el.msg; e.textContent = t; e.className = 'on ' + c; this.msgT = 1900 + t.length * 45; this.log.push(t); if (this.log.length > 60) this.log.shift(); },
  got(k, n) { const L = this.toastL; let t = L.find(q => q.k === k); if (t) { t.n += n; t.t = 2600; t.e.lastChild.textContent = '+' + t.n; t.e.classList.remove('pop'); void t.e.offsetWidth; t.e.classList.add('pop'); return; } if (L.length > 5) { L[0].e.remove(); L.shift(); } const e = mk('li', 'pop', (k === 'coin' ? '<i class="ic coinic"></i>' : ico(k)) + `<span>${k === 'coin' ? 'tetri' : esc(ITEMS[k].n)}</span><b>+${n}</b>`); this.el.toasts.append(e); L.push({ k, n, t: 2600, e }); },
  flash(c, a) { const e = this.el.veil; e.style.transition = 'none'; e.style.background = c; e.style.opacity = a * (Game.flashK ?? 1); void e.offsetWidth; e.style.transition = 'opacity .7s'; e.style.opacity = 0; },
  fade(c, f) { const e = this.el.veil; G.paused = true; e.style.background = c; e.style.transition = 'opacity .35s'; e.style.opacity = 1; setTimeout(() => { f?.(); G.paused = false; Input.clear(); setTimeout(() => { e.style.transition = 'opacity .6s'; e.style.opacity = 0; }, 140); }, 380); },
  sleep(on) { const e = this.el.veil; e.style.transition = 'opacity .8s'; e.style.background = '#0b0a1e'; e.style.opacity = on ? .55 : 0; this.show('sleeping', !!on); if (on) this.closePanel?.(); },
  place(k) { const n = PLACEN[k]; if (!n) return; const e = this.el.place; e.innerHTML = `<b>${n[0]}</b><span>${n[1]}</span>`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); if (G.tick > 200) sfx('quest', undefined, undefined, .4); },
  /* ბარათი: აღმოჩენა ან საჩუქარი */
  card(s, t, d, then) { const e = this.el.card; e.innerHTML = `<canvas width="1" height="1"></canvas><div><h2>${esc(t)}</h2><p>${esc(d)}</p>${btn('Got it', 'card-ok', 'pome')}</div>`; this.sprite($('canvas', e), s); e.hidden = false; this.modal = 1; G.paused = true; this.cardThen = then; $('button', e).focus(); },
  sprite(cv, name, i = 0) { const p = Art.src.get(name + i) || Art.src.get(name) || ICON[name]; if (!p) return; cv.width = p.w; cv.height = p.h; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.d.buffer.slice(0)), p.w, p.h), 0, 0); cv.style.setProperty('--w', p.w); cv.style.setProperty('--h', p.h); },

  /* ---- დავალება ---- */
  quest() { this.qDirty = 1; }, quest2() { const m = G.w.meta, q = Quest.cur(), v = q ? Math.min(Quest.val(q), q.n || 1) : 0, key = m.q + '|' + v + (Input.touch ? 't' : Input.padOn ? 'p' : ''); if (this.cache.quest === key && !this.qDirty) return; this.qDirty = 0; this.cache.quest = key; const e = this.el.quest; if (!q) { e.innerHTML = '<b>The Sun Has Returned</b><span>The three realms are yours. Build, travel, and call the guardians again.</span>'; return; } const h = HINT[q.id]; e.innerHTML = `<b>${esc(q.t)}</b><span>${esc(q.d)}${(q.n || 1) > 1 ? ` <em>${v} / ${q.n}</em>` : ''}</span>${h ? `<small>${esc(Input.touch ? h[1] : Input.padOn && h[2] || h[0])}</small>` : ''}`; },
  questDone(q, side) { this.qDirty = 1; const e = mk('li', 'done', `<i></i><div><b>${esc(q.t)}</b><span>${side ? 'Side quest complete' : 'Complete'}${q.c ? `, ${coins(q.c)}` : ''}</span></div>`); this.el.toasts.append(e); this.toastL.push({ k: '*q', n: 0, t: 4200, e }); },

  /* ---- ბოსის ზოლი ---- */
  boss(b) { this.bossO = b; const e = this.el.boss; e.hidden = !b; if (b) { $('b', e).textContent = b.d.n; $('small', e).textContent = b.d.t; this.cache.bhp = null; if (!G.net || bossNear()) this.closePanel?.(); } },
  boss2() { const b = this.bossO; if (!b) return; if (G.net) this.show('boss', !!bossNear()); let hp = b.hp, mx = b.max; if (Array.isArray(b.heads) && !b.open) { hp += b.heads.reduce((s, h) => s + Math.max(0, h.hp || 0), 0); mx += b.heads.reduce((s, h) => s + (h.max || 0), 0); } if (b.hs) { hp += b.hs.reduce((s, h) => s + Math.max(0, h.hp || 0), 0); mx += b.hs.reduce((s, h) => s + (h.max || 0), 0); } this.set('bhp', Math.round(clamp(hp / mx, 0, 1) * 1000), v => { $('i', this.el.boss).style.width = v / 10 + '%'; $('u', this.el.boss).style.width = v / 10 + '%'; }); },

  /* ---- რა შეიძლება აქ გაკეთდეს ---- */
  prompt(p) {
    const e = this.el.prompt, off = this.view || this.modal || p.dead || G.sleep || bossNear(); let u = null; if (!off) { if (every(4) || this.near === undefined) this.near = p.findUse(Input.touch || Input.padOn ? null : { ...Input.I, aim: 1 }); u = this.near; } this.set('actn', u ? u.n : '', v => { const a = this.el.tact; a.classList.toggle('off', !v); $('span', a).textContent = v || 'Use'; }); if (!u || Input.touch) { this.pr = null; if (!e.hidden) e.hidden = true; return; } if (e.hidden) e.hidden = false; this.set('prm', u.n, v => { e.innerHTML = `<kbd>${Input.padOn ? 'B' : 'E'}</kbd>${esc(v)}`; this.prS = [e.offsetWidth, e.offsetHeight]; }); const [x, y] = this.toScreen(u.x, u.y); this.pr = [x, y - 10, ...this.prS]; e.style.transform = `translate(${Math.round(x)}px,${Math.round(y - 10)}px) translate(-50%,-100%)`;
  },

  /* ---- შეხებით მართვა ---- */
  touchInit() {
    const T = this.el.touch; for (const b of $$('[data-t]', T)) { const k = b.dataset.t, dn = e => { e.preventDefault(); e.stopPropagation(); Snd.init(); Input.touch = 1; this.touchMode(1); try { b.setPointerCapture(e.pointerId); } catch { /* არ აქვს */ } Input.btn[k] = 1; Input.btnP[k] = 1; b.classList.add('on'); }, up = () => { Input.btn[k] = 0; b.classList.remove('on'); }; b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault()); }
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.touchMode(1); else if (e.pointerType === 'mouse') this.touchMode(0); }, true); if (matchMedia('(pointer: coarse)').matches) this.touchMode(1);
  },
  touchMode(v) { if (this.touchV === v) return; this.touchV = v; Input.touch = v; document.body.classList.toggle('touch', !!v); this.qDirty = 1; },
  stick(s) { const e = this.el.stick; if (!s) { e.classList.remove('on'); e.style.transform = ''; e.firstElementChild.style.transform = ''; return; } e.classList.add('on'); e.style.left = s.x0 + 'px'; e.style.top = s.y0 + 'px'; e.firstElementChild.style.transform = `translate(${s.x * 40}px,${s.y * 40}px)`; },

  /* ---- სიკვდილი ---- */
  death(by, n) { const e = this.el.death; document.body.classList.toggle('fallen', by !== null); if (by === null) { e.hidden = true; return; } e.innerHTML = `<h2>You fell</h2><p>${by ? `Cause: ${esc(by)}` : 'The maker is resting'}${n ? `. You dropped ${coins(n)}` : ''}</p><p class="wait"></p>`; e.hidden = false; const t = setInterval(() => { if (!G.p || !G.p.dead) { clearInterval(t); e.hidden = true; document.body.classList.remove('fallen'); return; } $('.wait', e).textContent = `You will wake up in ${Math.ceil(G.p.dead / 60)} s`; }, 200); },
};
/* რჩევები პირველი ნაბიჯებისთვის: [კლავიატურა, შეხება] */
const HINT = {
  talk: ['A and D to walk, Space to jump. Press E next to the piper', 'Walk with your left thumb, jump with the button on the right. Tap the piper', 'Left stick to walk, A to jump. Press B next to the piper'], wood: ['1: Axe. Hold the left button on a tree', 'Pick the axe, touch a tree and keep your finger down', 'LB and RB pick the axe. Hold RT next to a tree'], bench: ['Tab: bag and crafting. Put the workbench in a slot and place it with the mouse', 'Open the bag, craft a workbench, pick it and tap the ground', 'Y: bag and crafting. Put the workbench in a bottom slot and place it with RT'], weapon: ['Stand by the workbench and open the bag with Tab', 'Stand by the workbench and open the bag', 'Stand by the workbench and press Y'], pick: ['2: Pickaxe. Stone is under the ground', 'Pick the pickaxe and touch the ground. Stone lies deeper', 'Pick the pickaxe, tilt the stick down and hold RT'], furnace: ['A furnace takes 18 stone and 4 logs', 'A furnace takes 18 stone and 4 logs'], bronze: ['X: Torch. Light your way in the caves', 'Leave torches in the cave and you won’t get lost', 'Leave torches in the cave and you won’t get lost'],
  home: ['F: eat, R: heal. The piper will check your room', 'The piper will check your room', 'D-pad up: heal, down: eat. The piper will check your room'], heart: ['M: map', 'The map is in the top corner', 'Back: map'], w1: ['Press E at the Mother Pillar', 'Tap the Mother Pillar', 'Press B at the Mother Pillar'],
};
