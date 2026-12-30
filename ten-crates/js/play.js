/* The Play tab and the match around it: input, heads-up display, pause, results.
   The rules live in match.js and the picture in arena.js; this file sits between them and the player. */
var createPlay = ({ game, el, num, thumb, toast, coins, go, view, fit, paper, open }) => {
  const { TIERS, CATS, SKINS, CRATES } = CATALOG, { MODES, LEVELS } = MATCH, { SLOTS, LOAN } = ARSENAL;
  const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), set = game.state.set, touch = matchMedia('(pointer: coarse)').matches;
  const skinName = it => SKINS[it.s].name, catName = it => CATS[SKINS[it.s].cat].name, tint = it => it.loan ? '#d9d5ca' : TIERS[SKINS[it.s].tier].color;
  const catWord = it => catName(it).toLowerCase().replace(/\b(smg|pdw|lmg)\b/g, w => w.toUpperCase());
  const an = t => (/^[aeiou]/i.test(t) ? 'an ' : 'a ') + t;
  let mi = Math.max(0, MAPS.findIndex(m => m.id === set.map)), lobby = null, engine = false;
  const ready = () => { if (!engine) { engine = true; Arena.init(Stage.engine()); lobby = Arena.lobby(); } };

  /* ---------- lobby ---------- */
  const seg = (box, list, key, by) => $(box).append(...list.map((o, i) => { const v = by ? o.id : i, r = el('input', { type: 'radio', name: box, value: String(v), checked: set[key] === v }); r.onchange = () => { set[key] = v; game.save(); words(); Sound.play('step'); }; return el('label', {}, r, el('span', {}, o.name)); }));
  seg('modes', MODES, 'mode', true); seg('levels', LEVELS, 'level');
  const words = () => { $('mode-text').textContent = MODES.find(m => m.id === set.mode).text; $('map-text').textContent = MAPS[mi].text; $('level-text').textContent = `Coins x ${LEVELS[set.level].pay}`; };
  const rack = () => {
    const own = game.loadout(), gun = set.mode === 'gun';
    $('rack').replaceChildren(...SLOTS.map(([k, name]) => { const it = own[k]; return el('button', { type: 'button', style: { '--t': tint(it) }, 'aria-label': `${name}: ${it.loan ? 'loaner ' : skinName(it) + ' '}${catWord(it)}. Change`, onclick: () => choose(k, name) }, thumb({ skin: it.s, wear: it.w, p: it.p }), el('span', { className: 'txt' }, el('span', {}, name), el('b', {}, it.loan ? 'Loaner' : skinName(it)), el('span', { className: 'cat' }, catName(it)))); }), outfitCell());
    if (lobby) { lobby.carry(own.primary); lobby.wear(game.outfit()); } return gun;
  };
  /* The last cell is what the figure wears. */
  const outfitCell = () => {
    const on = game.outfit(), l = Object.values(on).filter(Boolean).map(WARDROBE.get), set = l.length === 4 && l[0].set && l.every(p => p.set === l[0].set) && WARDROBE.setOf(l[0].set), name = set ? set.name : l.length ? 'Your mix' : 'Nothing on';
    return el('button', { type: 'button', className: 'suit', style: { '--t': set ? TIERS[set.tier].color : '#d9d5ca' }, 'aria-label': `Outfit: ${name}. Change`, onclick: () => go('outfit') }, thumb({ outfit: on, bust: true }), el('span', { className: 'txt' }, el('span', {}, 'Outfit'), el('b', {}, name), el('span', { className: 'cat' }, `${l.length} of 4 pieces`)));
  };
  const show = now => { ready(); const m = MAPS[mi]; paper(m.paper); lobby.set(m); Stage.lobby(lobby); $('map-title').textContent = `Play on ${m.name}`; words(); rack(); };
  const turnTo = i => { mi = (i + MAPS.length) % MAPS.length; set.map = MAPS[mi].id; game.save(); Sound.play('step'); show(); layout(); };
  const layout = () => {
    if (document.body.dataset.view !== 'play') return;
    const bar = document.querySelector('.bar').offsetHeight, short = innerHeight <= 520, tall = innerWidth / innerHeight < 0.8, wide = innerWidth > 1100 || short, deck = $('play').querySelector('.deck').getBoundingClientRect(), bottom = short ? $('rack').offsetHeight + 4 : wide ? $('rack').offsetHeight + 40 : innerHeight - deck.top + 2;
    if (lobby) lobby.layout(tall); Stage.setPad(bar + (short ? 0 : wide ? 34 : 26), bottom); fit(MAPS[mi].name, bar + 2, (innerHeight - bar - bottom) * (tall ? 0.35 : wide ? 0.52 : 0.5), tall);
  };
  $('map-prev').onclick = () => turnTo(mi - 1); $('map-next').onclick = () => turnTo(mi + 1);
  { const p = $('play'); let x = null; p.addEventListener('pointerdown', e => { x = e.target === p ? e.clientX : null; if (x != null) p.setPointerCapture(e.pointerId); }); p.addEventListener('pointermove', e => { if (x != null) { lobby && lobby.grab(e.clientX - x); x = e.clientX; } else if (e.pointerType === 'mouse') Stage.point(e.clientX / innerWidth - 0.5, 0); }); p.addEventListener('pointerup', () => { x = null; }); p.addEventListener('pointercancel', () => { x = null; }); }

  /* What goes in a slot: everything you own for it, rarest first, and the loaner. */
  const choose = (slot, name) => {
    const d = $('picker'), now = game.loadout()[slot], own = game.state.items.filter(i => ARSENAL.slotOf(i.s) === slot).sort((a, b) => SKINS[b.s].tier - SKINS[a.s].tier || game.worth(b) - game.worth(a));
    $('pick-h').textContent = name;
    const card = it => { const a = ARSENAL.of(it.s); return el('button', { type: 'button', className: 'tile', 'aria-pressed': it === now, style: { '--t': tint(it) }, onclick: () => { it.loan ? game.unequip(slot) : game.equip(it.i); Sound.play('swap'); d.close(); rack(); } }, thumb({ skin: it.s, wear: it.w, p: it.p }), el('b', {}, it.loan ? 'Loaner' : skinName(it)), el('span', {}, catName(it)), el('span', { className: 'does' }, a.act === 'gear' ? a.text : ARSENAL.facts(a).slice(0, 2).map(([k, v]) => `${k} ${v}`).join(', ')), it.k ? el('span', {}, `${num(it.k)} takedowns`) : null); };
    const from = CRATES.filter(c => c.cats.some(k => ARSENAL.list[k.index].slot === slot)).map(c => c.name);
    $('pick-list').replaceChildren(...own.slice(0, 150).map(card), card(LOAN[slot]));
    $('pick-note').textContent = own.length ? 'Rarity and wear change the looks, never the damage.' : `You have nothing for this slot yet. It comes out of these crates: ${from.join(', ')}.`;
    d.showModal(); d.scrollTop = 0;
  };
  $('start').onclick = () => start();

  /* ================= match ================= */
  let S = null; /* the running session */
  const keys = new Set(), stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, mouse = { fire: false, aim: false }, tap = { fire: false, aim: false, crouch: false };
  const hud = {}, put = (id, v, f) => { if (hud[id] === v) return; hud[id] = v; f($(id), v); }, text = (e, v) => { e.textContent = v; }, hide = (id, v) => put('h-' + id, v, () => { $(id).hidden = v; });

  const start = () => {
    ready(); for (const k in hud) delete hud[k]; keys.clear(); Object.assign(mouse, { fire: false, aim: false }); Object.assign(tap, { fire: false, aim: false, crouch: false }); $('t-aim').classList.remove('on'); $('t-crouch').classList.remove('on');
    const map = MAPS[mi], load = game.loadout();
    const match = MATCH.create({ map, mode: set.mode, level: set.level, loadout: load }), arena = Arena.view(match, { lite: touch, calm: Stage.calm, outfit: game.outfit(), cue: c => Sound.play('c_' + c, null, { gain: 0.6, pan: 0 }) });
    S = { map, match, arena, state: 'load', count: 3, slow: 1, t: 0, ax: 0, ay: 0, load, locked: false, tries: 0, feed: [], frames: 0, spent: 0, good: 0, mult: 0, said: 0 };
    document.body.classList.toggle('touch', touch); view('match'); paper(map.paper);
    for (const id of ['down', 'pause', 'end', 'board']) $(id).hidden = true; $('hud').hidden = true; $('touch').hidden = true; $('feed').replaceChildren(); $('pain').replaceChildren(); $('say').textContent = $('note').textContent = '';
    $('load').hidden = false; $('load-name').textContent = map.name; $('load-text').textContent = match.mode.text; $('load-bar').style.width = '0'; $('load-go').hidden = true;
    lock(); if (touch) full(); radarMap(); wide = 0;
    const steps = arena.warm(), n = steps.length; Stage.off(); const me = S;
    const work = () => { if (S !== me) return; const end = performance.now() + 24; try { do steps.shift()(); while (steps.length && performance.now() < end); } catch (e) { console.error(e); } $('load-bar').style.width = (1 - steps.length / n) * 100 + '%'; if (steps.length) return requestAnimationFrame(work); Stage.play(frame); begin(); };
    requestAnimationFrame(() => requestAnimationFrame(work));
  };
  const begin = () => { if (!touch && !S.locked && !S.free) { S.state = 'wait'; $('load-go').hidden = false; $('load-go').focus({ preventScroll: true }); return; } $('load').hidden = true; $('hud').hidden = false; $('touch').hidden = !touch; S.state = 'count'; };
  const full = () => { try { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch { /* play in the page instead */ } };

  /* Mouse capture. Where the browser refuses it, the plain pointer steers and the screen edges keep turning. */
  const area = $('aim');
  const lock = () => { if (touch || !S) return; const s = S; const fail = () => { if (S !== s || s.locked) return; if (s.had) { if (s.tries++ < 1) setTimeout(() => S === s && !s.locked && s.state === 'pause' && s.wants && lock(), 1300); return; } s.free = true; if (s.state === 'wait') begin(); }; if (!area.requestPointerLock) return fail(); try { const p = area.requestPointerLock(); if (p && p.catch) p.catch(fail); } catch { fail(); } };
  document.addEventListener('pointerlockchange', () => { if (!S) { if (document.pointerLockElement) document.exitPointerLock(); return; } S.locked = document.pointerLockElement === area; if (S.locked) { S.had = true; S.tries = 0; if (S.state === 'wait') begin(); else if (S.state === 'pause' && S.wants) resume(true); } else if (S.state === 'run' || S.state === 'count') pause(); });
  document.addEventListener('pointerlockerror', () => { if (S && !S.locked && !S.had) { S.free = true; if (S.state === 'wait') begin(); } });
  $('load-go').onclick = () => { S.wants = true; lock(); setTimeout(() => { if (S && S.state === 'wait') { S.free = !S.locked; begin(); } }, 700); };

  const pause = () => { if (!S || !['run', 'count'].includes(S.state)) return; S.was = S.state; S.state = 'pause'; S.since = performance.now(); S.wants = false; keys.clear(); mouse.fire = mouse.aim = tap.fire = false; stick.id = null; stick.dx = stick.dy = 0; $('pause').hidden = false; $('board').hidden = true; $('sens').value = set.sens; $('auto').checked = set.auto; $('quit').textContent = S.match.earned() ? `Leave with ${num(S.match.earned())} coins` : 'Leave the match'; $('resume').focus({ preventScroll: true }); };
  const resume = got => { if (!S || S.state !== 'pause') return; if (!got && !touch && !S.free && !S.locked) { S.wants = true; lock(); setTimeout(() => { if (S && S.state === 'pause' && S.wants && !S.locked) toast('Click “Back to the match” once more'); }, 2200); return; } S.wants = false; S.state = S.was; $('pause').hidden = true; };
  $('resume').onclick = () => resume(); $('sens').oninput = e => { set.sens = +e.target.value; game.save(); }; $('auto').onchange = e => { set.auto = e.target.checked; game.save(); };
  const bank = over => { const { match: m } = S, me = m.me; if (S.paid) return; S.paid = true; game.played({ coins: over ? over.coins : m.earned(), won: !!(over && over.mine), kills: me.kills, heads: me.heads, used: me.used, over: !!over }); };
  const quit = to => { if (!S) return; const s = S; bank(null); S = null; if (document.pointerLockElement) document.exitPointerLock(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); s.arena.dispose(); Stage.sharpen(1); document.body.classList.remove('touch'); coins(); if (to) go(to); };
  $('quit').onclick = () => quit('play');
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', () => { if (S && !S.locked) pause(); });

  /* ---------- input ---------- */
  const turn = (dx, dy, k = 1) => { const me = S.match.me; if (S.state !== 'run' && S.state !== 'count') return; const a = S.match.gun(me).a, z = 1 + ((a.zoom || 1) - 1) * me.ads, q = 0.0021 * set.sens * z * k; me.yaw -= dx * q; me.pitch = clamp(me.pitch - dy * q, -1.5, 1.5); S.ax += dx * q; S.ay += dy * q; };
  const point = { x: 0, y: 0 };
  addEventListener('mousemove', e => { if (!S || touch) return; if (S.locked || S.free) turn(clamp(e.movementX, -350, 350), clamp(e.movementY, -350, 350)); point.x = e.clientX; point.y = e.clientY; });
  area.addEventListener('mousedown', e => { if (!S || touch) return; e.preventDefault(); if (e.button === 0) mouse.fire = true; if (e.button === 2) mouse.aim = true; });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.aim = false; });
  area.addEventListener('contextmenu', e => e.preventDefault());
  area.addEventListener('wheel', e => { e.preventDefault(); if (!S || S.state !== 'run') return; const t = performance.now(); if (t - (S.wheel || 0) > 130 && Math.abs(e.deltaY) > 4) { S.wheel = t; S.match.me.in.next = e.deltaY > 0 ? 1 : -1; } }, { passive: false });
  const once = { Space: i => { i.jump = true; }, KeyR: i => { i.reload = true; }, KeyG: i => { i.gear = true; }, KeyE: i => { i.gear = true; }, KeyQ: i => { i.last = true; }, Digit1: i => { i.pick = 0; }, Digit2: i => { i.pick = 1; }, Digit3: i => { i.pick = 2; }, Digit4: i => { i.gear = true; } };
  addEventListener('keydown', e => {
    if (!S || document.querySelector('dialog[open]')) return;
    if (S.state === 'pause') { if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && performance.now() - S.since > 300) { e.preventDefault(); resume(); } return; }
    if (S.state === 'end' || S.state === 'load' || S.state === 'wait') { if (e.code === 'Escape' && S.state !== 'end') quit('play'); return; }
    if (e.ctrlKey || e.metaKey) return; if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (document.pointerLockElement) document.exitPointerLock(); pause(); return; }
    e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'KeyF') S.arena.inspect(); if (once[e.code] && S.state === 'run') once[e.code](S.match.me.in);
  });
  addEventListener('keyup', e => keys.delete(e.code));

  /* Touch: left half is a stick wherever the thumb lands, the rest of the screen looks around. */
  let look = null, wide = 0;
  area.addEventListener('pointerdown', e => { if (!S || e.pointerType === 'mouse') return; e.preventDefault(); area.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * 0.45 && stick.id == null) { Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); const b = $('stick'); b.style.left = e.clientX + 'px'; b.style.top = e.clientY + 'px'; b.classList.add('on'); } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  const drag = e => { if (!S) return; if (e.pointerId === stick.id) { let dx = (e.clientX - stick.x) / 52, dy = (e.clientY - stick.y) / 52; const l = Math.hypot(dx, dy); if (l > 1) { stick.x += (dx - dx / l) * 52; stick.y += (dy - dy / l) * 52; dx /= l; dy /= l; } stick.dx = dx; stick.dy = dy; const b = $('stick'); b.style.left = stick.x + 'px'; b.style.top = stick.y + 'px'; b.firstElementChild.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; } else if (look && look.id === e.pointerId) { turn(e.clientX - look.x, e.clientY - look.y, 2.6 * S.stickyK); look.x = e.clientX; look.y = e.clientY; } };
  const lift = e => { if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; $('stick').classList.remove('on'); $('stick').firstElementChild.style.transform = ''; } if (look && look.id === e.pointerId) look = null; };
  for (const [n, f] of [['pointermove', drag], ['pointerup', lift], ['pointercancel', lift]]) addEventListener(n, f);
  const press = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!S || S.state !== 'run') return; if (id === 't-fire' && !look) look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { b.setPointerCapture(e.pointerId); } catch { /* already gone */ } down(S.match.me.in, b); }); if (up) for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, up); b.addEventListener('contextmenu', e => e.preventDefault()); };
  press('t-fire', () => { tap.fire = true; }, () => { tap.fire = false; }); press('t-aim', (i, b) => { tap.aim = !tap.aim; b.classList.toggle('on', tap.aim); }); press('t-crouch', (i, b) => { tap.crouch = !tap.crouch; b.classList.toggle('on', tap.crouch); });
  press('t-jump', i => { i.jump = true; }); press('t-load', i => { i.reload = true; }); press('t-gear', i => { i.gear = true; }); press('t-swap', i => { i.next = 1; });
  $('t-pause').onclick = () => pause(); area.addEventListener('touchstart', e => e.preventDefault(), { passive: false });

  /* Which enemy is under the crosshair? near: the closest one within a few degrees, for the touch helper. */
  const target = () => {
    const m = S.match, me = m.me, y = m.eye(me), c = Math.cos(me.pitch), d = [-Math.sin(me.yaw) * c, Math.sin(me.pitch), -Math.cos(me.yaw) * c], out = { on: null, near: null }; let best = 0.12, bt = Infinity;
    for (const q of m.foes(me)) { const dx = q.x - me.x, dy = q.y + q.h * 0.6 - y, dz = q.z - me.z, l = Math.hypot(dx, dy, dz), f = (dx * d[0] + dy * d[1] + dz * d[2]) / l; if (f < 0.8) continue; const a = Math.acos(Math.min(1, f)), h = m.touch(q, me.x, y, me.z, ...d, 0.05), t = h ? h.t : 0; if (!h && a > best) continue; if (!m.sees(me, q)) continue; if (t && t < bt) { bt = t; out.on = q; out.t = t; } if (a < best) { best = a; out.near = q; out.dx = dx; out.dy = dy; out.dz = dz; out.l = l; } }
    return out;
  };

  /* ---------- one frame ---------- */
  const frame = raw => {
    const s = S; if (!s) return; const { match: m, arena } = s, me = m.me, size = Stage.size; let dt = raw;
    if (wide !== size.w * 1e4 + size.h) { wide = size.w * 1e4 + size.h; arena.size(size.w, size.h); }
    const aim = me.dead ? { on: null } : target(); s.stickyK = 1;
    if (s.state === 'count') { const c = Math.ceil(s.count); s.count -= dt; if (Math.ceil(s.count) !== c || !s.said) { s.said = 1; const n = Math.ceil(s.count); if (n > 0) { shout(String(n), m.teams ? `You are on the ${me.team ? 'red' : 'blue'} team` : m.mode.name, 1.1); Sound.play('blip'); } else { shout('Go', '', 0.8); Sound.play('go'); s.state = 'run'; } } }
    if (s.state === 'run' || s.state === 'slow') {
      const i = me.in, k = c => keys.has(c) ? 1 : 0; i.mx = clamp(Math.max(k('KeyD'), k('ArrowRight')) - Math.max(k('KeyA'), k('ArrowLeft')) + stick.dx, -1, 1); i.mz = clamp(Math.max(k('KeyW'), k('ArrowUp')) - Math.max(k('KeyS'), k('ArrowDown')) - stick.dy, -1, 1);
      const g = m.gun(me); let auto = false;
      if (touch) { if (aim.near) { s.stickyK = 0.6; if (stick.id != null || look) { const q = Math.min(1, raw * 2.2), yaw = Math.atan2(-aim.dx, -aim.dz), dy = Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw)); me.yaw += dy * q; me.pitch += (Math.atan2(aim.dy, Math.hypot(aim.dx, aim.dz)) - me.pitch) * q * 0.6; } } auto = set.auto && aim.on && (g.a.act !== 'melee' && g.a.act !== 'flame' ? true : aim.t < g.a.reach); if (auto && !g.a.auto) me.hold = false; }
      if (s.free) { const x = point.x / size.w, y = point.y / size.h; turn(x < 0.04 ? -900 * raw : x > 0.96 ? 900 * raw : 0, y < 0.03 ? -400 * raw : y > 0.97 ? 400 * raw : 0); }
      i.fire = s.state === 'run' && (mouse.fire || tap.fire || auto); i.aim = mouse.aim || tap.aim; i.crouch = !!k('KeyC') || tap.crouch; i.run = !!(k('ShiftLeft') || k('ShiftRight')) || stick.dy < -0.86;
      if (s.state === 'slow') { dt *= 0.3; s.t += raw; if (s.t > 1.5) finish(); }
      const n = Math.ceil(dt / 0.0201); for (let q = 0; q < n; q++) m.step(dt / n);
    } else if (s.state === 'pause') dt = 0;
    const evs = m.events.splice(0); arena.delta(s.ax / Math.max(1, raw * 60), s.ay / Math.max(1, raw * 60)); s.ax = s.ay = 0; arena.frame(dt, evs);
    if (S !== s) return; for (const e of evs) if (on[e.e]) on[e.e](e, me, m);
    if (s.state !== 'end') draw(m, me, aim, raw); tune(raw);
  };
  /* Trade resolution for frame rate on slower machines, and give it back when there is room. */
  const tune = raw => { const s = S; if (!s || s.state !== 'run' || window.__still) return; s.frames++; s.spent += raw; if (s.frames < 45) return; const ms = s.spent / s.frames * 1000, k = Stage.sharp; s.frames = s.spent = 0; if (ms > 21) { s.good = 0; if (k > 0.45) Stage.sharpen(k * (ms > 34 ? 0.72 : 0.86)); else if (!s.eased) { s.eased = true; s.arena.ease(true); } } else if (ms < 17.4 && k < 1 && ++s.good > 7) { s.good = 0; Stage.sharpen(k * 1.12); } };

  /* ---------- heads-up display ---------- */
  let shoutT; const shout = (big, small = '', d = 1.6) => { const a = $('say'), b = $('note'); a.textContent = big; b.textContent = small; for (const q of [a, b]) { q.classList.remove('pop'); void q.offsetWidth; q.classList.add('pop'); } clearTimeout(shoutT); shoutT = setTimeout(() => { a.textContent = b.textContent = ''; }, d * 1000); };
  const place = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
  const clock = t => `${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  let radarImg = null; const RP = 5;
  const radarMap = () => { const { map } = S, [W, D] = map.size, c = document.createElement('canvas'); c.width = (W + 2) * RP; c.height = (D + 2) * RP; const x = c.getContext('2d'); x.fillStyle = map.paper; x.fillRect(0, 0, c.width, c.height); const l = map.boxes.filter(b => b.y1 > 0.5 && b.y0 < 2.4).sort((a, b) => a.y1 - b.y1); for (const b of l) { x.fillStyle = b.y1 < 1.4 ? 'rgba(23,21,15,.2)' : 'rgba(23,21,15,.5)'; x.fillRect((b.x0 + W / 2 + 1) * RP, (b.z0 + D / 2 + 1) * RP, (b.x1 - b.x0) * RP, (b.z1 - b.z0) * RP); } radarImg = c; };
  const radar = (m, me) => {
    const c = $('radar'), k = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * k); if (!w) return; if (c.width !== w) c.width = c.height = w; const x = c.getContext('2d'), z = w / 34, [W, D] = S.map.size; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = S.map.colors.edge; x.fillRect(0, 0, w, w); x.translate(w / 2, w * 0.6); x.rotate(me.yaw); x.scale(z, z); x.translate(-me.x, -me.z); x.drawImage(radarImg, -W / 2 - 1, -D / 2 - 1, W + 2, D + 2);
    for (const p of m.ps) { if (p.dead || p === me) continue; const ally = p.team === me.team; if (!ally && !(p.mark > 0) && !(m.time - p.lit < 1.2 && !m.gun(p).a.quiet)) continue; x.fillStyle = p.color; x.strokeStyle = '#fff'; x.lineWidth = 0.35; x.beginPath(); if (ally) x.arc(p.x, p.z, 0.85, 0, 7); else { x.moveTo(p.x, p.z - 1.2); x.lineTo(p.x + 1.1, p.z + 0.8); x.lineTo(p.x - 1.1, p.z + 0.8); x.closePath(); } x.fill(); x.stroke(); }
    x.setTransform(1, 0, 0, 1, w / 2, w * 0.6); x.fillStyle = '#17150f'; x.beginPath(); x.moveTo(0, -w * 0.062); x.lineTo(w * 0.045, w * 0.045); x.lineTo(0, w * 0.018); x.lineTo(-w * 0.045, w * 0.045); x.fill();
  };
  const draw = (m, me, aim, raw) => {
    const g = m.gun(me), a = g.a, L = S.map, dead = me.dead, hp = Math.max(0, Math.ceil(me.hp));
    put('hp-n', hp, text); put('hp-bar', hp, (e, v) => { e.style.transform = `scaleX(${v / 100})`; }); put('hp', hp < 35, (e, v) => e.classList.toggle('low', v)); put('blood', Math.round(clamp((45 - hp) / 45, 0, 1) * 20) / 20 * (dead ? 0 : 1), (e, v) => { e.style.opacity = v; });
    put('ammo-skin', g.item.loan ? 'Loaner' : skinName(g.item), text); put('ammo-cat', catName(g.item), text); put('ammo', tint(g.item), (e, v) => e.style.setProperty('--t', v)); put('ammo-n', a.mag ? String(g.ammo) : '', text); put('ammo-of', a.mag ? (me.load > 0 ? 'Reloading' : `of ${a.mag}`) : '', text); put('ammo-bar', a.mag ? (me.load > 0 ? Math.round((1 - me.load / a.reload) * 50) / 50 : g.ammo / a.mag) : 1, (e, v) => { e.style.transform = `scaleX(${v})`; }); put('ammo-low', a.mag && g.ammo <= a.mag * 0.25 && me.load <= 0, () => $('ammo').classList.toggle('low', !!(a.mag && g.ammo <= a.mag * 0.25 && me.load <= 0)));
    const G = me.gear; hide('gear', !G); if (G) { const w = Math.max(0, me.gearT); put('gear-t', !G.use ? 'On' : me.shieldT > 0 ? me.shieldT.toFixed(0) : w > 0 ? String(Math.ceil(w)) : touch ? 'Ready' : 'G', text); put('gear-bar', G.use && w > 0 ? Math.round((1 - w / G.cool) * 60) / 60 : 1, (e, v) => { e.style.transform = `scaleY(${v})`; }); put('gear-pic', S.load.gear, (e, it) => e.replaceChildren(thumb({ skin: it.s, wear: it.w, p: it.p }))); put('gear', tint(S.load.gear), (e, v) => e.style.setProperty('--t', v)); }
    /* crosshair */
    const h = Stage.size.h, fov = S.arena.cam.fov, sp = a.act === 'melee' || a.act === 'flame' ? 0 : Math.tan(m.spreadOf(me, a) * Math.PI / 180) / Math.tan(fov * Math.PI / 360) * h / 2, scoped = !!a.scope && me.ads > 0.86; put('cross', dead || scoped ? -1 : Math.round(clamp(sp, 3, 90)), (e, v) => { e.hidden = v < 0; e.style.setProperty('--g', v + 'px'); }); put('cross-dot', a.act === 'melee' || a.act === 'flame', () => $('cross').classList.toggle('dot', a.act === 'melee' || a.act === 'flame')); put('cross-on', !!aim.on, () => $('cross').classList.toggle('on', !!aim.on)); hide('scope', !scoped || dead);
    /* score */
    if (m.teams) { put('s-a', String(m.score(0)), text); put('s-b', String(m.score(1)), text); }
    else { const r = m.rank(), top = r[0] === me ? r[1] : r[0], v = p => m.ladder ? Math.min(m.ladder.length, p.stage + 1) : p.kills; put('s-a', String(v(me)), text); put('s-b', String(v(top)), text); put('s-name', m.ladder ? `Weapon ${v(me)} of ${m.ladder.length}` : `You are ${place(r.indexOf(me) + 1)}`, text); $('s-b').style.setProperty('--c', top.color); }
    put('clock', clock(m.left), text); put('clock-low', m.left < 30, () => $('clock').classList.toggle('low', m.left < 30));
    if ((S.beat = (S.beat || 0) + 1) % 2) radar(m, me); if (dead && S.state === 'run') put('down-t', me.back > 0 ? `Back in ${Math.ceil(me.back)}` : '', text);
    const tab = keys.has('Tab') && S.state === 'run', fresh = tab && $('board').hidden; $('board').hidden = !tab; if (fresh || tab && S.beat % 20 === 1) $('board').replaceChildren(table(m));
    for (const p of [...$('pain').children]) { const l = (p.life -= raw); p.style.transform = `rotate(${Math.atan2(-(p.from[0] - me.x), -(p.from[1] - me.z)) * -1 + me.yaw}rad)`; p.style.opacity = clamp(l * 2, 0, 1); if (l <= 0) p.remove(); }
  };
  const table = m => {
    const row = p => el('tr', { className: p === m.me ? 'me' : '' }, el('th', { scope: 'row' }, el('i', { style: { '--c': p.color } }), p.name), el('td', {}, m.ladder ? `${Math.min(m.ladder.length, p.stage + 1)}` : p.kills), el('td', {}, p.deaths), el('td', {}, p.heads)), r = m.rank(), head = (t, c) => el('thead', { style: { '--c': c } }, el('tr', {}, el('th', { scope: 'col' }, t), el('th', { scope: 'col' }, m.ladder ? 'Weapon' : 'Takedowns'), el('th', { scope: 'col' }, 'Deaths'), el('th', { scope: 'col' }, 'Headshots')));
    return el('div', { className: 'tables' }, ...(m.teams ? [0, 1].map(t => el('table', {}, head(`${t ? 'Red' : 'Blue'} ${m.score(t)}`, MATCH.COLORS.team[t]), el('tbody', {}, ...r.filter(p => p.team === t).map(row)))) : [el('table', {}, head(m.mode.name, '#17150f'), el('tbody', {}, ...r.map(row)))]));
  };

  /* ---------- what happened ---------- */
  const at = (x, z, k = 1) => { const me = S.match.me, dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), side = (dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / Math.max(1, d); return { gain: k / (1 + d * 0.11), pan: clamp(side * Math.min(1, d / 4), -0.85, 0.85) }; };
  const from = (p, k) => p === S.match.me ? { gain: k, pan: 0 } : at(p.x, p.z, k);
  const MULTI = ['', '', 'Double', 'Triple', 'Quadruple', 'Unstoppable'], ROW = { 5: 'Five in a row', 10: 'Ten in a row', 15: 'Fifteen in a row' };
  const flash = head => { const e = $('hit'); e.classList.remove('go', 'head'); void e.offsetWidth; e.classList.add('go'); if (head) e.classList.add('head'); };
  const on = {
    fire: ({ p, a }) => Sound.play(a.quiet && a.act === 'gun' ? 'hush' : a.snd, null, from(p, p === S.match.me ? 0.62 : 0.8)),
    step: ({ p }, me) => { if (p === me || p.team !== me.team || !S.match.teams) Sound.play('foot', null, from(p, p === me ? 0.3 : 0.9)); },
    jump: ({ p }) => Sound.play('jump', null, from(p, 0.4)), land: ({ p, v }) => { if (v > 4) Sound.play('foot', null, from(p, 0.9)); },
    reload: ({ p }, me) => { if (p !== me) Sound.play('out', null, from(p, 0.6)); }, loaded: ({ p }, me) => { if (p !== me) Sound.play('into', null, from(p, 0.6)); }, dry: ({ p }, me) => { if (p === me) Sound.play('dry'); }, swap: ({ p }, me) => { if (p === me) Sound.play('swap', null, from(p, 0.7)); },
    hit: ({ p, head, fire }, me, m) => { if (p !== me) return; flash(head); if (!fire || m.time - (S.burnt || 0) > 0.12) { S.burnt = m.time; Sound.play(head ? 'head' : 'hit'); } },
    hurt: ({ p, from: f, n }, me) => { if (p !== me) return; Sound.play('hurt', null, { gain: clamp(n / 40, 0.25, 0.8), pan: 0 }); if (f) { const q = el('i'); q.from = f; q.life = 0.9; $('pain').append(q); while ($('pain').children.length > 5) $('pain').firstChild.remove(); } },
    wall: e => { const d = at(e.x, e.z, 0.55); if (d.gain > 0.1) Sound.play('chip', null, d); }, blast: e => Sound.play('boom', null, at(e.x, e.z, 1.3)), smoke: e => Sound.play('smoke', null, at(e.x, e.z, 1)), bounce: e => Sound.play('bounce', null, at(e.x, e.z, 0.7)), block: ({ p }) => Sound.play('clang', null, from(p, 0.7)),
    gear: ({ p, use }) => Sound.play(use === 'heal' ? 'heal' : 'gear', null, from(p, 0.7)), nogear: ({ p, use }, me) => { if (p === me) { Sound.play('dry'); shout('', use === 'heal' ? 'You are already at full health' : 'No enemy in sight to mark', 1.2); } },
    stage: ({ p }, me, m) => { if (p !== me) return; Sound.play('next'); S.next = m.gun(me).item; },
    spawn: ({ p }, me) => { if (p === me) { $('down').hidden = true; mouse.aim = tap.aim = false; $('t-aim').classList.remove('on'); } },
    kill: ({ p, by, w, head }, me, m) => {
      const self = !by || by === p, it = w && w.item, li = el('li', { className: p === me || by === me ? 'me' : '' }, self ? null : el('b', { style: { '--c': by.color } }, by.name), el('span', { style: { '--t': it ? tint(it) : '#fff' } }, it ? (it.loan ? catName(it) : `${skinName(it)} ${catName(it)}`) : 'Fell', head ? ' to the head' : ''), el('b', { style: { '--c': p.color } }, p.name)); const f = $('feed'); f.append(li); while (f.children.length > (touch ? 3 : 5)) f.firstChild.remove(); setTimeout(() => li.remove(), 5500);
      Sound.play('apart', null, from(p, 0.9));
      if (by === me && p !== me) { const q = MATCH.PAY, n = Math.min(5, me.multi || 1), more = `${p.name} is down${head ? ', headshot' : ''}, +${q.kill + (head ? q.head : 0)}`; Sound.play(n > 1 ? 'multi' : 'kill', n); const big = n > 1 ? MULTI[n] : ROW[me.streak] || ''; shout(big, S.next && m.ladder ? `${more}. Next: ${catWord(S.next)}` : more, big ? 1.9 : 1.5); S.next = null; }
      if (p === me && S.state === 'run') { $('down').hidden = false; hud['down-t'] = null; const mineOwn = self; $('down').style.setProperty('--t', it && !mineOwn ? tint(it) : '#fff'); $('down-who').textContent = mineOwn ? 'You took yourself out' : `${by.name} got you`; $('down-with').textContent = mineOwn || !it ? '' : `with ${an(it.loan ? catWord(it) : `${skinName(it)} ${catWord(it)}`)}`; $('down-pic').replaceChildren(...(mineOwn || !it ? [] : [thumb({ skin: it.s, wear: it.w, p: it.p })])); }
    },
    over: o => { S.over = o; S.state = 'slow'; S.t = 0; bank(o); $('down').hidden = true; shout(headline(o), '', 3); Sound.play(o.mine ? 'victory' : 'defeat'); }
  };
  const headline = o => { const m = S.match; return m.teams ? (o.draw ? 'Draw' : o.mine ? 'You win' : 'You lose') : o.mine ? 'You win' : `${place(o.place + 1)} place`; };

  const finish = () => {
    const { match: m, arena, over: o, map } = S; S.state = 'end'; if (document.pointerLockElement) document.exitPointerLock();
    $('hud').hidden = $('touch').hidden = true; const R = Math.max(...map.size) * 0.5; arena.free((cam, t) => { const a = t * 0.08, tall = cam.aspect < 0.8; cam.fov = tall ? 72 : 50; cam.updateProjectionMatrix(); cam.position.set(Math.sin(a) * R, 17, Math.cos(a) * R); cam.lookAt(0, tall ? -22 : -9, 0); });
    const c = m.teams ? (o.draw ? map.colors.trim : MATCH.COLORS.team[o.won]) : m.ps[o.won].color; $('end').style.setProperty('--c', c); $('end-h').textContent = headline(o); $('end-sub').textContent = m.teams ? `Blue ${o.score[0]}, red ${o.score[1]}, on ${map.name}` : `${m.ps[o.won] === m.me ? 'You' : m.ps[o.won].name} took ${m.mode.name.toLowerCase()} on ${map.name}`;
    const k = m.me.kills, rows = [[`${k} ${k === 1 ? 'takedown' : 'takedowns'}`, k * MATCH.PAY.kill], [`${m.me.heads} ${m.me.heads === 1 ? 'headshot' : 'headshots'}`, m.me.heads * MATCH.PAY.head], [m.teams ? (o.mine ? 'Win' : o.draw ? 'Draw' : 'Lost') : `${place(o.place + 1)} place`, o.bonus], [`${m.level.name} bots`, `x ${m.level.pay}`]];
    $('end-pay').replaceChildren(...rows.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, typeof b === 'number' ? num(b) : b))), el('div', { className: 'sum' }, el('dt', {}, 'Coins earned'), el('dd', {}, num(o.coins))));
    const best = Object.entries(m.me.used).sort((a, b) => b[1] - a[1])[0], it = best && game.state.items.find(i => i.i === +best[0]); $('end-best').replaceChildren(...(it ? [thumb({ skin: it.s, wear: it.w, p: it.p }), el('p', {}, el('b', {}, skinName(it)), ` ${catName(it)}: ${best[1]} ${best[1] === 1 ? 'takedown' : 'takedowns'} this match, ${num(it.k)} in all`)] : [])); $('end-best').hidden = !it; if (it) $('end-best').style.setProperty('--t', tint(it));
    $('end-table').replaceChildren(table(m)); $('end').hidden = false; $('end').scrollTop = 0; coins(); Sound.play('coin'); $('again').focus({ preventScroll: true });
  };
  $('again').onclick = () => { quit(); start(); }; $('to-crates').onclick = () => quit('crates'); $('to-lobby').onclick = () => quit('play');

  return { show, layout, turnTo, start, quit, rack, step: d => turnTo(mi + d), get on() { return !!S; }, get session() { return S; } };
};
