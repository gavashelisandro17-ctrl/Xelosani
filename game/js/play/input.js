'use strict';
/* მართვა: კლავიატურა, მაუსი, შეხება და გეიმპადი ერთ I ობიექტად იკრიბება ყოველ ნაბიჯზე */
const KEYS = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], jump: ['Space'], shield: ['ShiftLeft', 'ShiftRight'], hook: ['KeyQ'], act: ['KeyE'],
  heal: ['KeyR'], mana: ['KeyC'], food: ['KeyF'], torch: ['KeyX'], bag: ['Tab', 'KeyI'], map: ['KeyM'], quest: ['KeyJ'], pause: ['Escape', 'KeyP'], use: ['KeyK'],
};
const KEYN = { KeyA: 'A', KeyD: 'D', KeyW: 'W', KeyS: 'S', Space: 'Space', ShiftLeft: 'Shift', KeyQ: 'Q', KeyE: 'E', KeyR: 'R', KeyC: 'C', KeyF: 'F', KeyX: 'X', Tab: 'Tab', KeyI: 'I', KeyM: 'M', KeyJ: 'J', Escape: 'Esc', KeyP: 'P', KeyK: 'K' };
const Input = {
  held: new Set(), hit: new Set(), mx: 0, my: 0, lmb: 0, rmb: 0, lmbP: 0, rmbP: 0, mouse: 0, touch: 0, padOn: 0, wheel: 0, stick: null, taps: new Map(), btn: {}, btnP: {}, look: 0, code: {},
  I: { x: 0, y: 0, ax: 0, ay: 0 },
  init(cv) {
    for (const a in KEYS) for (const c of KEYS[a]) this.code[c] = a; const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');
    addEventListener('keydown', e => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; this.touch = 0; Pad.use(0); const a = this.code[e.code]; if (G.mode !== 'play') { if (a === 'pause') UI.back?.(); return; } if (/^Digit\d$/.test(e.code)) { this.slot((+e.code[5] + 9) % 10); return; } if (!a) return; if (a === 'bag' || a === 'jump' || a === 'up' || a === 'down') { if (!(UI.modal && a === 'jump')) e.preventDefault(); } if (e.repeat) return; this.held.add(a); if (UI.key?.(a)) { this.held.delete(a); return; } this.hit.add(a); });
    addEventListener('keyup', e => { const a = this.code[e.code]; if (a) this.held.delete(a); }); addEventListener('blur', () => this.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      Snd.init(); if (G.mode !== 'play') return; e.preventDefault(); if (e.pointerType === 'mouse') { this.touch = 0; this.mouse = 1; this.mx = e.clientX; this.my = e.clientY; if (UI.outside?.(e.button)) return; if (e.button === 0) this.lmb = this.lmbP = 1; else if (e.button === 2) this.rmb = this.rmbP = 1; else if (e.button === 1) this.hit.add('hook'); return; }
      this.touch = 1; UI.touchMode?.(1); if (UI.outside?.(0)) return; try { cv.setPointerCapture(e.pointerId); } catch { /* ძველი ბრაუზერი */ } const L = e.clientX < innerWidth * .42 && e.clientY > innerHeight * .34; if (L && !this.stick) { this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; UI.stick?.(this.stick); return; } this.taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: G.tick, x0: e.clientX, y0: e.clientY, fresh: 1 });
    });
    addEventListener('pointermove', e => {
      if (e.isTrusted && this.padOn && (e.movementX || e.movementY || e.pointerType !== 'mouse')) Pad.use(0); if (e.pointerType === 'mouse') { this.mx = e.clientX; this.my = e.clientY; this.mouse = 1; return; } const s = this.stick; if (s && s.id === e.pointerId) { const R = 46; let dx = e.clientX - s.x0, dy = e.clientY - s.y0; const d = Math.hypot(dx, dy); if (d > R * 1.5) { s.x0 = e.clientX - dx / d * R * 1.5; s.y0 = e.clientY - dy / d * R * 1.5; } if (d > R) { dx *= R / d; dy *= R / d; } s.x = dx / R; s.y = dy / R; UI.stick?.(s); return; } const t = this.taps.get(e.pointerId); if (t) { t.x = e.clientX; t.y = e.clientY; }
    });
    const up = e => { if (e.pointerType === 'mouse') { if (e.button === 0) this.lmb = 0; else if (e.button === 2) this.rmb = 0; return; } if (this.stick && this.stick.id === e.pointerId) { this.stick = null; UI.stick?.(null); } this.taps.delete(e.pointerId); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { if (G.mode !== 'play') return; e.preventDefault(); this.wheel += e.deltaY; if (Math.abs(this.wheel) > 40) { this.slot(mod(G.p.sel + Math.sign(this.wheel), 10)); this.wheel = 0; } }, { passive: false });
  },
  clear() { this.held.clear(); this.hit.clear(); this.lmb = this.rmb = this.lmbP = this.rmbP = 0; this.stick = null; this.taps.clear(); this.btn = {}; this.btnP = {}; UI.stick?.(null); },
  slot(i) { const p = G.p; if (!p || p.dead || G.sleep) return; if (p.sel !== i) { p.sel = i; sfx('ui_tick'); UI.sel?.(); } },
  world(x, y) { const R = G.R, c = R.cam; return [c.x + x / R.cv.clientWidth * c.w, c.y + y / R.cv.clientHeight * c.h]; },
  /* შეხებისა და გეიმპადისთვის: გონივრული დამიზნება ნივთის მიხედვით */
  smart(p, dx, dy, it) {
    const w = G.w, cx = p.cx, cy = p.y + 11, D = Math.hypot(dx, dy) > .3; if (it && (it.kind === 'melee' || it.kind === 'bow' || it.kind === 'magic' || it.kind === 'throw')) { const far = it.kind === 'melee' ? (it.reach || 30) + 46 : 330; let b = far, t = null; for (const m of G.mobs) { if (m.dead || m.hidden || m.safe || m.friend || m.d.passive || (m.d.mild && m.aggro <= 0)) continue; const X = m.x + m.w / 2, Y = m.y + m.h / 2, q = dist(cx, cy, X, Y) - m.w / 2 - (D && (X - cx) * dx < 0 ? -60 : 0); if (q < b && (m.boss || m.main || m.d.ghost || Phys.sees(w, cx, cy, X, Y))) { b = q; t = [X, Y - (it.kind === 'bow' ? q * .03 : 0)]; } } if (t) return t; return D ? [cx + dx * 90, cy + dy * 90] : [cx + p.dir * 90, cy]; }
    if (it && it.pick) { const x0 = Math.floor((p.x + 1) / 16), x1 = Math.floor((p.x + p.w - 1) / 16), fy = p.ty, ok = (x, y) => w.solid(x, y) && w.def(x, y).tier < 90 && w.def(x, y).tool !== 'axe', C = (x, y) => [x * 16 + 8, y * 16 + 8], hor = Math.abs(dx) > Math.abs(dy) || !D, s = D && dx ? Math.sign(dx) : p.dir; let L = []; if (!hor && dy > 0) for (const y of [1, 2, 3]) for (const x of [x0, x1]) L.push([x, fy + y]); else if (!hor) for (const y of [2, 3, 4]) for (const x of [x0, x1]) L.push([x, fy - y]); else { const X = s > 0 ? x1 : x0; if (D && dy > .38) for (const k of [1, 2]) L.push([X + s * k, fy + 1], [X + s * k, fy], [X + s * k, fy - 1]); else if (D && dy < -.38) for (const k of [1, 2]) L.push([X + s * k, fy - 2], [X + s * k, fy - 1], [X + s * k, fy]); else for (const k of [1, 2, 3, 4]) L.push([X + s * k, fy - 1], [X + s * k, fy]); } for (const [x, y] of L) if (ok(x, y)) return C(x, y); return D ? [cx + dx * 60, cy + dy * 60] : [cx + p.dir * 40, cy]; }
    if (it && it.place && !it.furn) { const s = p.dir, X = Math.floor((cx + s * 14) / 16); if (D && dy > .5) return [cx, p.y + p.h + 8]; return [X * 16 + 8, (p.ty + 1) * 16 + 8]; } return D ? [cx + dx * 60, cy + dy * 60] : [cx + p.dir * 44, cy + 6];
  },
  gamepad(I) {
    const g = this.padOn && Pad.get(); if (!g || Pad.ui()) return; const b = i => !!g.buttons[i]?.pressed, ed = (i, f) => { const k = 'g' + i, v = b(i); if (v && !this[k]) f(); this[k] = v; }, dz = v => Math.abs(v) < .22 ? 0 : v, lx = dz(g.axes[0] || 0), ly = dz(g.axes[1] || 0), rx = dz(g.axes[2] || 0), ry = dz(g.axes[3] || 0); if (G.sleep) { if (g.buttons.some((q, i) => q.pressed && !this['g' + i])) { G.sleep = 0; UI.sleep(0); } for (let i = 0; i < 16; i++) this['g' + i] = b(i); return; }
    if (lx) I.x = lx; if (ly) I.y = ly; if (b(0)) I.jump = 1; ed(0, () => I.jumpP = 1); const p = G.p, it = p.item && ITEMS[p.item.k]; if (b(7) || b(2)) { I.use = 1; } ed(7, () => I.useP = 1); ed(2, () => I.useP = 1); if (b(6)) I.shield = 1; ed(1, () => { I.altP = 1; I.aim = 0; I.strict = 0; }); ed(5, () => this.slot((p.sel + 1) % 10)); ed(4, () => this.slot((p.sel + 9) % 10)); ed(3, () => UI.key?.('bag')); ed(9, () => UI.key?.('pause')); ed(8, () => UI.key?.('map')); ed(10, () => UI.key?.('quest')); ed(12, () => I.healP = 1); ed(13, () => I.foodP = 1); ed(14, () => I.manaP = 1); ed(15, () => I.hookP = 1); ed(11, () => I.hookP = 1);
    I.touch = 1; I.exact = 0; { const a = rx || ry ? [p.cx + rx * 90, p.y + 11 + ry * 90] : this.smart(p, lx, ly, it); I.ax = a[0]; I.ay = a[1]; }
  },
  poll() {
    const I = this.I, h = this.held, hit = this.hit, p = G.p, w = G.w; for (const k of ['jump', 'jumpP', 'use', 'useP', 'alt', 'altP', 'shield', 'hookP', 'healP', 'manaP', 'foodP', 'aim', 'strict']) I[k] = 0; I.touch = this.touch; I.exact = this.touch ? 0 : 1; I.x = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0); I.y = (h.has('down') ? 1 : 0) - (h.has('up') ? 1 : 0);
    const cy = Math.floor((p.y + p.h * .6) / 16), onC = p.climb || CLIMB[w.at(p.tx, cy)] || CLIMB[w.at(p.tx, p.ty)], block = UI.block; I.jump = h.has('jump') || (h.has('up') && !onC) ? 1 : 0; I.jumpP = hit.has('jump') || (hit.has('up') && !onC) ? 1 : 0; I.shield = h.has('shield') ? 1 : 0; I.hookP = hit.has('hook') ? 1 : 0; I.healP = hit.has('heal') ? 1 : 0; I.manaP = hit.has('mana') ? 1 : 0; I.foodP = hit.has('food') ? 1 : 0; if (hit.has('torch')) this.torch();
    if (hit.has('act')) { I.altP = 1; I.aim = this.touch ? 0 : 1; }
    if (this.touch) {
      const s = this.stick, B = this.btn, P = this.btnP, it = p.item && ITEMS[p.item.k]; if (s) { if (Math.abs(s.x) > .25) I.x = clamp(s.x * 1.4, -1, 1); if (Math.abs(s.y) > .42) I.y = clamp(s.y * 1.3, -1, 1); } if (B.jump) I.jump = 1; if (P.jump) I.jumpP = 1; if (B.shield) I.shield = 1; if (P.hook) I.hookP = 1; if (P.heal) I.healP = 1; if (P.act) { I.altP = 1; I.aim = 0; } const a = this.smart(p, s ? s.x : 0, s ? s.y : 0, it); I.ax = a[0]; I.ay = a[1]; if (P.hook) { I.ax = p.cx + (s && Math.abs(s.x) > .3 ? s.x : p.dir * .55) * 100; I.ay = p.cy + (s && s.y > .3 ? s.y : -.85) * 100; } if (B.use || P.use) { I.use = 1; I.useP = P.use ? 1 : 0; }
      for (const t of this.taps.values()) { const [x, y] = this.world(t.x, t.y); I.ax = x; I.ay = y; I.exact = 1; if (t.fresh) { t.fresh = 0; I.aim = 1; I.strict = 1; if (p.findUse(I)) { I.altP = 1; t.done = 1; break; } I.useP = 1; I.strict = 0; } if (!t.done) I.use = 1; break; }
    } else {
      const [x, y] = this.world(this.mx, this.my); I.ax = x; I.ay = y; if (!block) { if (this.lmb || this.lmbP || h.has('use')) I.use = 1; if (this.lmbP || hit.has('use')) I.useP = 1; if (this.rmb) I.alt = 1; if (this.rmbP) { I.altP = 1; I.alt = 1; I.aim = 1; I.strict = 1; } }
    }
    this.gamepad(I); this.lmbP = this.rmbP = 0; hit.clear(); this.btnP = {}; if (UI.modal || G.sleep) for (const k in I) if (k !== 'ax' && k !== 'ay' && k !== 'exact' && k !== 'touch') I[k] = 0; if (G.sleep && (h.size || this.lmb || this.taps.size)) { G.sleep = 0; UI.sleep(0); } return I;
  },
  /* X: ჩირაღდანი ერთი დაჭერით */
  torch() { const p = G.p, i = p.inv.s.findIndex(s => s && (s.k === 'torch' || s.k === 'bluetorch')); if (i < 0) { UI.msg('You have no torches', 'dim'); return; } if (i < 10) { this.back = p.sel; this.slot(i); return; } const s = p.inv.s, k = s.findIndex((v, q) => q < 10 && !v), j = k < 0 ? 9 : k;[s[i], s[j]] = [s[j], s[i]]; p.inv.v++; this.slot(j); },
};
