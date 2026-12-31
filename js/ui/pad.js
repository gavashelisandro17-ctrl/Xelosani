'use strict';
/* გეიმპადი მენიუებსა და ფანჯრებში: ბერკეტი კურსორს ამოძრავებს, ჯვარი ღილაკიდან ღილაკზე გადადის,
   A აჭერს, X მაუსის მარჯვენა ღილაკია, B უკან აბრუნებს. თამაშის დროს ბრძანებებს Input.gamepad კითხულობს.
   ორივე ერთსა და იმავე მეხსიერებას იყენებს (Input.g0 … g15), რომ ერთი დაჭერა ორჯერ არ ჩაითვალოს. */
const Pad = {
  x: 0, y: 0, key: '', over: null, hot: null, el: null, rep: 0, shk: 0, off: 0,
  get() { if (this.off || !navigator.getGamepads) return null; try { for (const g of navigator.getGamepads()) if (g && g.connected !== false) return g; } catch { this.off = 1; /* ჩარჩოში ჩასმულ გვერდს შეიძლება ეკრძალებოდეს */ } return null; },
  ui() { return G.mode !== 'play' || UI.menuOn || !!UI.view || !UI.el.card.hidden; },
  root() { return !UI.el.card.hidden ? UI.el.card : UI.menuOn ? UI.el.menu : UI.el.panel; },
  use(v) { if (Input.padOn === v) return; Input.padOn = v; UI.qDirty = 1; UI.cache.prm = null; if (v) { Input.touch = 0; UI.touchMode(0); } else this.show(0); },
  show(v) { if (!this.el) { if (!v) return; this.el = mk('div'); this.el.id = 'pad'; this.el.setAttribute('aria-hidden', 'true'); document.body.append(this.el); } if (this.on !== v) { this.on = v; this.el.hidden = !v; document.body.classList.toggle('pad-on', !!v); } if (!v) { this.key = ''; this.mark(null); this.over = null; } },
  mark(e) { if (e === this.hot) return; this.hot?.classList.remove('pad-h'); this.hot = e; e?.classList.add('pad-h'); },
  ev(bt) { return { bubbles: true, cancelable: true, composed: true, clientX: this.x, clientY: this.y, button: bt, buttons: bt ? 2 : 1, pointerId: 990, pointerType: 'mouse', isPrimary: true }; },
  frame(dt) {
    const g = this.get(); if (!g) { this.show(0); return; } const b = i => !!g.buttons[i]?.pressed, dz = v => Math.abs(v || 0) < .22 ? 0 : v, lx = dz(g.axes[0]), ly = dz(g.axes[1]), rx = dz(g.axes[2]), ry = dz(g.axes[3]); if (lx || ly || rx || ry || g.buttons.some(q => q.pressed)) this.use(1); this.rumble(g);
    if (!Input.padOn || !this.ui()) { this.show(0); return; } this.show(1); const ed = i => { const k = 'g' + i, v = b(i), r = v && !Input[k]; Input[k] = v; return r; }, now = performance.now(), map = UI.view?.k === 'map', card = !UI.el.card.hidden;
    const key = card ? 'card' : UI.menuOn ? 'm' + Menu.k : UI.view ? 'v' + UI.view.k : ''; if (key !== this.key) { this.key = key; this.home(); } const n = Math.hypot(lx, ly); if (n) { const s = Math.min(1, n) ** 2 * .8 * dt; this.to(this.x + lx / n * s, this.y + ly / n * s); }
    const X = b(15) - b(14), Y = b(13) - b(12); if (X || Y) { if (now >= this.rep) { this.rep = now + (this.rep ? 110 : 320); this.jump(X, X ? 0 : Y); } } else this.rep = 0;
    if (map) { if (rx || ry) { MapV.cx += rx * dt * .7 / MapV.z; MapV.cy += ry * dt * .7 / MapV.z; MapV.full(); } if (b(7) || b(6)) MapV.zoom(1 + (b(7) ? 1 : -1) * dt * .0018); } else if (ry) { const s = this.scroller(); if (s) { s.scrollTop += ry * dt * .9; this.to(this.x, this.y); } }
    const T = ed(5) - ed(4); if (T) { const L = $$('.tabs button', this.root()).filter(e => e.offsetParent), i = L.findIndex(e => e.classList.contains('on')); if (L.length) L[mod(i + T, L.length)].click(); } const a = ed(0), r = ed(7), x = ed(2), c = ed(1), y = ed(3), s = ed(9); for (const i of [6, 8, 10, 11, 12, 13, 14, 15]) ed(i);
    if (card) { if (a || c || s) ACT['card-ok'](); return; } if (a || (r && !map)) this.press(0); else if (x) this.press(2); else if (c || s || (y && UI.view)) { if (UI.hand) { UI.hand = null; UI.paint(); UI.el.ghost.hidden = true; } else if (UI.view) UI.close(); else Menu.back(); }
  },
  /* ფანჯრის გახსნისას კურსორი მთავარ ღილაკზე დგება */
  home() { const r = this.root(), L = this.items(), f = document.activeElement, e = L.includes(f) ? f : L.find(q => q.matches('[data-af]')) || L.find(q => q.closest('.body')) || L[0]; this.over = null; if (e) this.at(e); else this.to(innerWidth / 2, innerHeight / 2); },
  items() { const L = [...this.root().querySelectorAll('button,input:not([type=radio]),label.opt,[data-act]')]; if (UI.view?.slots && !UI.menuOn) L.push(...UI.hotE); return L.filter(e => !e.disabled && e.offsetParent !== null && e.offsetWidth > 3); },
  at(e) { const q = e.getBoundingClientRect(); this.to(q.left + Math.min(q.width / 2, 160), q.top + q.height / 2); },
  scroller() { let e = document.elementFromPoint(this.x, this.y); while (e && e !== document.body) { if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; e = e.parentElement; } return [this.root(), ...this.root().querySelectorAll('*')].find(q => q.scrollHeight > q.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(q).overflowY)); },
  jump(dx, dy) {
    const r = this.over?.closest?.('input[type=range]'); if (r && dx) { r.value = +r.value + dx * r.step; this.fire(r); return; } let best = null, c = 1e9; for (const e of this.items()) { const q = e.getBoundingClientRect(), X = q.left + Math.min(q.width / 2, 160) - this.x, Y = q.top + q.height / 2 - this.y, a = X * dx + Y * dy, o = Math.abs(X * dy) + Math.abs(Y * dx); if (a < 6) continue; const s = a + o * 2.4; if (s < c) { c = s; best = e; } } if (best) { best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); this.at(best); }
  },
  fire(r) { for (const t of ['input', 'change']) r.dispatchEvent(new Event(t, { bubbles: true })); },
  to(x, y) {
    this.x = clamp(x, 1, innerWidth - 2); this.y = clamp(y, 1, innerHeight - 2); this.el.style.transform = `translate(${Math.round(this.x)}px,${Math.round(this.y)}px)`; const e = document.elementFromPoint(this.x, this.y), o = this.ev(-1); o.buttons = 0; if (e !== this.over) { if (this.over?.isConnected) this.over.dispatchEvent(new PointerEvent('pointerout', { ...o, relatedTarget: e })); this.mark(e?.closest('button,label.opt,input') || null); e?.dispatchEvent(new PointerEvent('pointerover', { ...o, relatedTarget: this.over })); this.over = e; } e?.dispatchEvent(new PointerEvent('pointermove', o));
  },
  press(bt) {
    const e = document.elementFromPoint(this.x, this.y); if (!e) return; const r = e.closest('input[type=range]'); if (r) { const q = r.getBoundingClientRect(); r.value = +r.min + clamp((this.x - q.left - 8) / (q.width - 16), 0, 1) * (r.max - r.min); this.fire(r); return; }
    const o = this.ev(bt); e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); if (!bt) e.closest('button,label,input,a,[data-act]')?.click();
  },
  rumble(g) { const s = G.shake || 0; if (G.mode === 'play' && Input.padOn && s > this.shk + 1.2 && Opt.v.shake) { try { g.vibrationActuator?.playEffect?.('dual-rumble', { duration: 150, strongMagnitude: Math.min(1, s / 9), weakMagnitude: Math.min(1, s / 12) })?.catch?.(() => 0); } catch { /* ვიბრაცია არ აქვს */ } } this.shk = s; },
};
