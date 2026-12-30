(() => {
  const { TIERS, CRATES, CATS, SKINS, wearOf } = CATALOG, { PACKS, PIECES, SETS } = WARDROBE, BOXES = [...CRATES, ...PACKS];
  const $ = id => document.getElementById(id), body = document.body;
  let store; try { store = window.localStorage; } catch { store = { getItem: () => null, setItem() {} }; }
  const secure = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
  const game = createGame(store, secure);
  const num = n => Math.round(n).toLocaleString('en-US');
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.filter(k => k != null)); return e; };

  let ci = 0, busy = false, n = 1, back = null, again = null, play = null;

  /* ---------- small things ---------- */
  let toastT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => { $('toast').classList.remove('on'); tellNext(); }, 2600); };
  /* What opening or trading finished along the way: one after the other. */
  const tellNext = () => { if (body.dataset.view === 'reel' || !game.news.length) return; const t = game.news.shift(); toast(t); Sound.play(t.startsWith('Level') ? 'level' : 'medal'); };
  let shownCoins = null;
  const coins = (v = game.state.coins) => { if (v === shownCoins) return; $('coins').textContent = v >= 1e6 && innerWidth < 430 ? (v / 1e6).toFixed(2) + 'M' : num(v); if (shownCoins != null && v > shownCoins) { const c = document.querySelector('.coins'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } shownCoins = v; $('count').textContent = game.state.items.length ? num(game.state.items.length) : ''; openLabel(); };
  const badge = () => { const a = game.rank(); $('badge-n').textContent = a.level; $('badge-bar').style.transform = `scaleX(${a.into / a.need})`; $('badge').setAttribute('aria-label', `Career, level ${a.level}`); };
  const free = () => { const ms = game.freeIn(), b = $('free'); b.disabled = ms > 0; const s = Math.ceil(ms / 1000); const t = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`, [l, k] = ms > 0 ? [`Free coins in ${t}`, `Free ${t}`] : [`Get ${game.FREE} free coins`, `Free ${game.FREE}`]; if (b.dataset.t !== l) { b.dataset.t = l; b.setAttribute('aria-label', l); b.replaceChildren(el('span', { className: 'long' }, l), el('span', { className: 'short' }, k)); } };
  $('free').onclick = () => { const g = game.claim(); if (g) { Sound.play('coin'); coins(); toast(`${g} coins added`); } free(); };
  setInterval(free, 1000);
  Sound.on = game.state.sound; $('sound').setAttribute('aria-pressed', game.state.sound);
  $('sound').onclick = () => { const v = !game.state.sound; game.setSound(v); Sound.on = v; $('sound').setAttribute('aria-pressed', v); };
  const ask = (text, ok) => new Promise(r => { $('ask-t').textContent = text; $('ask-ok').textContent = ok; const d = $('ask'); d.returnValue = ''; $('ask-ok').onclick = () => d.close('ok'); d.onclose = () => r(d.returnValue === 'ok'); d.showModal(); });
  document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) c.closest('dialog').close(''); if (e.target.nodeName === 'DIALOG') e.target.close(''); });

  /* Thumbnails are drawn when they scroll into sight. */
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); const c = e.target, r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.min(400, Math.round((r.width || 150) * k)); Stage.thumb(c, { ...c.want, w, h: Math.round(w / (c.want.ratio || 1.4)) }); } }), { rootMargin: '200px' });
  const thumb = o => { const c = el('canvas', { width: 14, height: 10 }); c.setAttribute('aria-hidden', 'true'); c.want = o; seen.observe(c); return c; };

  /* ---------- giant lettering behind the object ---------- */
  const giant = $('giant');
  const fit = (text, top, height, split, box = { left: 0, width: innerWidth }) => {
    const words = text.split(' '), tall = innerWidth / innerHeight < 0.8;
    giant.replaceChildren(...(split && tall && words.length > 1 ? words.map(w => el('span', { style: { display: 'block' } }, w)) : [text]));
    giant.style.fontSize = '100px'; const w = giant.offsetWidth, h = giant.offsetHeight, k = Math.min(box.width * 0.95 / w, height / h); giant.style.left = box.left + box.width / 2 + 'px';
    giant.style.fontSize = 100 * k + 'px'; giant.style.top = top + Math.max(0, height - h * k) / 2 + 'px';
  };

  /* ---------- crates ---------- */
  const openLabel = () => { const c = BOXES[ci], cost = c.price * n; $('open').textContent = game.canOpen(ci, n) ? `Open for ${num(cost)} coins` : `You need ${num(cost - game.state.coins)} more coins`; const k = game.state.keys; $('key').hidden = !k; $('key').textContent = `Open one with a key (${k} left)`; };
  const shelf = $('shelf'), isShop = v => v === 'home' || v === 'packs', group = () => BOXES[ci].pack ? 1 : 0, last = [0, CRATES.length];
  /* Crates and packs share this screen: the shelf holds the ones of the kind you are looking at. */
  let filled = -1;
  const fill = () => {
    const g = group(); if (filled === g) return; filled = g; $('n1').textContent = g ? '1 pack' : '1 crate'; $('n3').textContent = g ? '3 packs' : '3 crates';
    shelf.classList.toggle('few', !!g); shelf.replaceChildren(...(g ? PACKS : CRATES).map(c => el('button', { type: 'button', onclick: () => pick(c.index), style: { '--c': c.paper } }, el('b', {}, c.name.replace(/ Pack$/, '')), el('span', {}, num(c.price)))));
  };
  const paper = c => { document.documentElement.style.setProperty('--paper', c); document.querySelector('meta[name=theme-color]').content = c; };
  const pick = (i, now, quiet) => {
    const from = group() ? CRATES.length : 0, len = group() ? PACKS.length : CRATES.length; if (i === from - 1 && !quiet) i = from + len - 1; else if (i === from + len && !quiet) i = from;
    ci = i; last[group()] = i; fill(); const c = BOXES[ci]; if (!now) paper(c.paper); Stage.pick(ci, now); $('crate-text').textContent = c.text; $('crate-title').textContent = c.pack ? `${c.name}, ${num(c.price)} coins` : `${c.name} crate, ${num(c.price)} coins`;
    $('inside').textContent = !c.pack ? 'See all 100 skins and odds' : c.slot ? 'See all 24 pieces and odds' : 'See all 6 sets and odds';
    const k = ci - (c.pack ? CRATES.length : 0); [...shelf.children].forEach((b, q) => b.setAttribute('aria-pressed', q === k));
    const b = shelf.children[k]; shelf.scrollTo({ left: b.offsetLeft - (shelf.clientWidth - b.offsetWidth) / 2, behavior: now || quiet || Stage.calm ? 'auto' : 'smooth' });
    if (!now && !quiet) Sound.play('step'); openLabel(); layout();
  };
  const layout = () => {
    const v = body.dataset.view, bar = document.querySelector('.bar').offsetHeight;
    if (v === 'play') play.layout();
    else if (isShop(v)) { const deck = document.querySelector('#home .deck'), short = innerHeight <= 520, wide = innerWidth > 1100 || short, tall = innerWidth / innerHeight < 0.8, bottom = short ? 64 : wide ? 130 : innerHeight - deck.getBoundingClientRect().top + 4; Stage.setPad(bar + (short ? 6 : wide ? 60 : 20), bottom); fit(BOXES[ci].name.replace(/ Pack$/, ''), bar + 4, (innerHeight - bar - bottom) * (tall ? 0.34 : wide ? 0.62 : 0.55)); }
    else if (v === 'reel') Stage.setPad(20, 60);
    else if (v === 'outfit') { const f = $('fig').getBoundingClientRect(); Stage.setPad(bar, 0); fit(giant.dataset.text, f.top + 6, f.height * 0.42, false, f); }
    /* Stacked cards on a phone: each colour band ends where its card does. */
    const cs = v === 'show' ? [...document.querySelectorAll('.card')].map(c => c.getBoundingClientRect()) : [];
    $('bands').style.gridTemplateRows = cs.length > 1 && cs[1].top > cs[0].top ? `${cs[0].bottom}px ${cs[1].height}px 1fr` : '';
    if (v === 'show' && giant.dataset.text) { const w = document.querySelector('#cards .win').getBoundingClientRect(); fit(giant.dataset.text, w.top, Math.min(w.height, innerHeight * 0.6), true); }
  };
  addEventListener('resize', layout);
  $('prev').onclick = () => pick(ci - 1); $('next').onclick = () => pick(ci + 1);
  document.querySelectorAll('input[name=n]').forEach(r => r.onchange = () => { n = +r.value; openLabel(); });
  $('fast').checked = !!game.state.fast; $('fast').onchange = e => { game.state.fast = e.target.checked; game.save(); };
  $('open').onclick = () => open(ci, n); $('key').onclick = () => open(ci, 1, true);
  /* Swipe across the crates, and let the picked one follow the pointer a little. */
  let sx = null; const home = $('home');
  home.addEventListener('pointerdown', e => { sx = e.target === home ? e.clientX : null; });
  home.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 40) pick(ci + (e.clientX < sx ? 1 : -1)); sx = null; });
  home.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') Stage.point(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); });
  home.style.touchAction = 'pan-y';

  /* ---------- opening ---------- */
  const open = async (i, k, byKey = false) => {
    if (busy) return;
    if (!byKey && !game.canOpen(i, k)) { Sound.play('no'); toast(game.freeIn() ? 'Not enough coins. Play a match or sell a skin.' : `Not enough coins. Take the ${game.FREE} free ones in the bar above.`); return; }
    busy = true; if (i !== ci) pick(i, false, true);
    const drops = game.open(i, k, byKey); if (!drops) { busy = false; return; } coins(game.state.coins - drops.reduce((a, d) => a + d.bonus, 0));
    Stage.shop(); view('reel');
    /* The skins are already paid for and saved, so they are shown even if the animation breaks. */
    try { await Stage.open(i, drops, game.state.fast); } catch (e) { console.error(e); }
    busy = false;
    again = { i, k }; reveal(drops);
  };
  $('skip').onclick = () => Stage.skip();
  $('reel').parentElement.addEventListener('pointerdown', e => { if (body.dataset.view === 'reel' && e.target === body) Stage.skip(); });

  /* ---------- showcase ---------- */
  const wearLine = w => { const g = el('div', { className: 'gauge' }, el('i', { style: { left: w * 100 + '%' } })); g.setAttribute('aria-hidden', 'true'); return g; };
  const facts = (...p) => el('dl', {}, ...p.map(([a, b, c]) => el('div', c ? { className: c } : {}, el('dt', {}, a), el('dd', {}, b))));
  const bands = (tiers, still) => { const b = $('bands'); b.classList.toggle('still', !!still); b.replaceChildren(...tiers.map(t => el('i', { style: { '--tier': TIERS[t].color } }))); };
  const stageShow = (list, fromReel) => { const wins = [...document.querySelectorAll('#cards .win')]; Stage.show(list.map((o, i) => ({ ...o, box: () => wins[i].getBoundingClientRect() })), fromReel); wins.forEach(grab); };
  const grab = w => {
    const p = new Map(); let t = 0, gap = 0;
    w.onpointerdown = e => { w.setPointerCapture(e.pointerId); p.set(e.pointerId, [e.clientX, e.clientY]); t = e.timeStamp; Stage.grab(true); };
    w.onpointermove = e => { const o = p.get(e.pointerId); if (!o) return; if (p.size === 1) Stage.turn(e.clientX - o[0], e.clientY - o[1], (e.timeStamp - t) / 1000); p.set(e.pointerId, [e.clientX, e.clientY]); t = e.timeStamp; if (p.size === 2) { const [a, b] = [...p.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) Stage.zoom(d / gap); gap = d; } };
    w.onpointerup = w.onpointercancel = e => { p.delete(e.pointerId); gap = 0; if (!p.size) Stage.grab(false); };
    w.onwheel = e => { e.preventDefault(); Stage.zoom(Math.exp(-e.deltaY * 0.0012)); };
  };
  /* What an item does in a match, and the button that takes it along. */
  const battle = s => { const a = ARSENAL.of(s); return a.act === 'gear' ? [['Gear', a.text, 'long-fact']] : ARSENAL.facts(a); };
  const equipButton = (it, cls = 'line') => { const b = el('button', { className: cls, type: 'button' }), draw = () => { const on = game.used(it.i); b.textContent = on ? 'Equipped' : 'Equip'; b.disabled = on; }; b.onclick = () => { if (!game.equip(it.i)) return; Sound.play('swap'); document.dispatchEvent(new Event('equip')); toast(`${SKINS[it.s].name} is your ${ARSENAL.SLOTS.find(k => k[0] === ARSENAL.slotOf(it.s))[1].toLowerCase()} now`); }; b.redraw = draw; b.classList.add('equip'); draw(); return b; };
  document.addEventListener('equip', () => document.querySelectorAll('.equip').forEach(b => b.redraw()));

  /* What the pieces are called when you talk about one of them. */
  const kindOf = o => o.pieces ? 'set' : { hair: o.set ? 'headgear' : 'hairstyle', shirt: 'top', pants: 'pants', shoes: 'shoes' }[o.slot];
  const wearButton = (ref, cls = 'line', done) => { const o = WARDROBE.get(ref), b = el('button', { className: cls + ' puton', type: 'button' }); b.redraw = () => { const on = game.wears(ref); b.textContent = on ? 'You’re wearing it' : o.pieces ? 'Wear the set' : `Wear ${/s$/.test(o.name) && o.slot !== 'shirt' ? 'them' : 'it'}`; b.disabled = on; }; b.onclick = () => { if (!game.wear(ref)) return; Sound.play('swap'); document.querySelectorAll('.puton').forEach(q => q.redraw()); if (done) done(); }; b.redraw(); return b; };

  /* The two kinds of drop: a skin with wear and pattern, or something to put on. */
  const skinCard = (d, solo) => {
    const s = SKINS[d.s], equip = equipButton(d);
    return { tier: s.tier, name: s.name, look: { skin: d.s, wear: d.w, p: d.p }, worth: game.worth(d), take: () => game.sell([d.i]), use: equip, body: [
      d.fresh ? el('span', { className: 'new' }, el('span', { className: 'long' }, `New skin, ${num(d.bonus)} coins bonus`), el('span', { className: 'short' }, `New, +${num(d.bonus)}`)) : null,
      el('span', { className: 'kind' }, el('span', { className: 'tier' }, TIERS[s.tier].name + ' '), CATS[s.cat].name), el('h2', {}, s.name),
      facts(['Wear', `${wearOf(d.w).name}, ${d.w.toFixed(3)}`], ['Pattern', d.p, 'pat'], ['Worth', num(game.worth(d)), 'pat']), solo ? facts(...battle(d.s)) : null, wearLine(d.w)] };
  };
  const clothesCard = (d, solo, i) => {
    const o = WARDROBE.get(d.c), v = WARDROBE.value(o), f = d.fresh.length, news = !f ? null : !o.pieces ? `New ${kindOf(o)}` : f === 4 ? 'New set' : `${f} new ${f === 1 ? 'piece' : 'pieces'}`;
    return { tier: o.tier, name: o.name, look: { c: d.c }, worth: v, take: () => (o.pieces || [o]).reduce((a, p) => a + game.shed(p.id), 0), use: wearButton(d.c, 'line', () => Stage.dress({ outfit: game.outfit() }, i)), body: [
      news ? el('span', { className: 'new' }, el('span', { className: 'long' }, `${news}, ${num(d.bonus)} coins bonus`), el('span', { className: 'short' }, `New, +${num(d.bonus)}`)) : null,
      el('span', { className: 'kind' }, el('span', { className: 'tier' }, TIERS[o.tier].name + ' '), kindOf(o)), el('h2', {}, o.name),
      facts(['Worth', num(v)], ...(o.pieces ? [] : [['You have', num(game.owns(o.id))]])), o.pieces && solo ? el('p', { className: 'four' }, o.pieces.map(p => p.name).join(', ')) : null] };
  };

  const reveal = drops => {
    const solo = drops.length === 1, cards = drops.map((d, i) => (d.c ? clothesCard : skinCard)(d, solo, i)), best = Math.max(...cards.map(c => c.tier));
    const sold = (c, b) => { c.gone = true; c.use.remove(); b.disabled = true; if (cards.every(q => q.gone)) sellAll.disabled = true; };
    $('cards').replaceChildren(...cards.map(c => {
      c.sell = el('button', { className: 'line', type: 'button', onclick: () => { const v = c.take(); if (!v) return; Sound.play('coin'); coins(); c.sell.textContent = `Sold for ${num(v)}`; sold(c, c.sell); } }, `Sell for ${num(c.worth)}`);
      return el('article', { className: 'card' + (solo ? ' solo' : '') }, el('div', { className: 'win' }), el('div', { className: 'info' }, ...c.body, el('div', { className: 'pair' }, c.use, c.sell)));
    }));
    const sellAll = el('button', { className: 'line', type: 'button', onclick: () => { let v = 0; for (const c of cards) if (!c.gone) { v += c.take(); c.sell.textContent = 'Sold'; sold(c, c.sell); } Sound.play('coin'); coins(); toast(`Sold for ${num(v)} coins`); } }, 'Sell all three');
    const acts = [], box = again && BOXES[again.i];
    if (!solo) acts.push(sellAll);
    acts.push(el('button', { className: 'line', type: 'button', onclick: () => leave() }, solo ? 'Keep it' : 'Done'));
    if (again) acts.push(el('button', { className: 'main', type: 'button', onclick: () => open(again.i, again.k) }, `Open ${again.k > 1 ? 'three more' : 'another'} for ${num(box.price * again.k)}`));
    $('acts').replaceChildren(...acts);
    back = again ? box.pack ? 'packs' : 'home' : 'trade';
    bands(cards.map(c => c.tier)); giant.dataset.text = solo ? cards[0].name : '';
    view('show'); stageShow(cards.map(c => c.look), !!again); coins(); Sound.play('win', best);
    if (best > 2) { const c = TIERS[best].color; [0, 260, 520].slice(0, best - 2).forEach(t => setTimeout(() => Stage.burst(0, -0.6, 60, ['#ffffff', '#17150f', c, BOXES[ci].paper], 0.8 + best * 0.08), t + 120)); }
    $('acts').lastElementChild.focus({ preventScroll: true }); badge(); if (game.news.length) setTimeout(tellNext, 900);
  };

  /* One owned item, opened from the inventory. */
  const inspect = it => {
    const s = SKINS[it.s];
    $('cards').replaceChildren(el('article', { className: 'card solo' }, el('div', { className: 'win' }), el('div', { className: 'info' }, el('span', { className: 'kind' }, `${TIERS[s.tier].name} ${CATS[s.cat].name}`), el('h2', {}, s.name),
      facts(['Wear', `${wearOf(it.w).name}, ${it.w.toFixed(3)}`], ['Pattern', it.p], ['Crate', CRATES[s.crate].name], ['Worth', num(game.worth(it))], ...(it.k ? [['Takedowns', num(it.k)]] : [])), facts(...battle(it.s)), wearLine(it.w))));
    $('acts').replaceChildren(el('button', { className: 'line', type: 'button', onclick: () => { const v = game.sell([it.i]); Sound.play('coin'); coins(); toast(`Sold for ${num(v)} coins`); leave(); } }, `Sell for ${num(game.worth(it))}`), el('button', { className: 'line', type: 'button', onclick: () => leave() }, el('span', { className: 'long' }, 'Back to inventory'), el('span', { className: 'short' }, 'Back')), equipButton(it, 'main'));
    back = 'inventory'; bands([s.tier], true); giant.dataset.text = s.name; view('show'); stageShow([{ skin: it.s, wear: it.w, p: it.p }]);
  };

  /* A whole category: all ten skins, any wear. */
  const study = (cat, skin, from) => {
    const c = CATS[cat]; let wear = 0.05;
    const kind = el('span', { className: 'kind' }), name = el('h2', {}), does = facts(...battle(c.skins[0].id)), range = el('input', { type: 'range', min: 0, max: 100, value: 5, id: 'try-wear', oninput: e => { wear = e.target.value / 100; Stage.wear(wear); info(); } }), what = el('dl', {});
    let s; const info = () => { what.replaceChildren(...facts(['Worth', num(CATALOG.value(s, wear))], ['Wear', wearOf(wear).name], ['Found', (n => n === 1 ? 'once' : n ? `${num(n)} times` : 'not yet')(game.state.seen[s.id] || 0)]).children); };
    const picks = c.skins.map(k => el('button', { type: 'button', title: k.name, 'aria-label': `${k.name}, ${TIERS[k.tier].name}`, onclick: () => set(k), style: { '--t': TIERS[k.tier].color } }, thumb({ skin: k.id })));
    const set = (k, first) => { s = k; kind.textContent = `${TIERS[k.tier].name} ${c.name}`; name.textContent = s.name; picks.forEach((b, i) => b.setAttribute('aria-pressed', c.skins[i] === k)); bands([k.tier], true); giant.dataset.text = s.name; info(); if (!first) { Stage.dress({ skin: s.id, wear }); Sound.play('step'); layout(); } };
    $('cards').replaceChildren(el('article', { className: 'card solo' }, el('div', { className: 'win' }), el('div', { className: 'info' }, kind, name, what, does, el('div', { className: 'picks ten' }, ...picks), el('label', { className: 'try' }, 'Try the wear', range))));
    $('acts').replaceChildren(el('button', { className: 'main', type: 'button', onclick: () => leave() }, from === 'home' ? 'Back to the crate' : 'Back to collection'));
    back = from; set(SKINS[skin], true); view('show'); stageShow([{ skin: s.id, wear }]);
  };

  /* Something from a pack, before or after you own it: the piece itself, and how it looks on the figure. */
  const studyWear = (ref, from) => {
    const o = WARDROBE.get(ref), on = o.pieces ? WARDROBE.outfit(o) : { ...game.outfit(), [o.slot]: o.id }, looks = o.pieces ? [['The set', { c: ref }], ...o.pieces.map(p => [p.name, { c: p.id }])] : [[o.name, { c: ref }], ['On the figure', { outfit: on }]];
    const picks = looks.map(([t, l], k) => el('button', { type: 'button', title: t, 'aria-label': t, 'aria-pressed': k === 0, style: { '--t': TIERS[o.tier].color }, onclick: () => { picks.forEach((b, q) => b.setAttribute('aria-pressed', q === k)); Stage.dress(l); Sound.play('step'); } }, thumb(l)));
    const have = o.pieces ? `${o.pieces.filter(p => game.owns(p.id)).length} of 4 pieces` : num(game.owns(o.id)), mine = (o.pieces || [o]).some(p => game.owns(p.id));
    $('cards').replaceChildren(el('article', { className: 'card solo' }, el('div', { className: 'win' }), el('div', { className: 'info' }, el('span', { className: 'kind' }, `${TIERS[o.tier].name} ${kindOf(o)}`), el('h2', {}, o.name), facts(['Worth', num(WARDROBE.value(o))], ['You have', have], ['Comes from', PACKS[o.pack].name]), el('div', { className: 'picks' }, ...picks))));
    $('acts').replaceChildren(...(mine ? [wearButton(ref)] : []), el('button', { className: 'main', type: 'button', onclick: () => leave() }, from === 'outfit' ? 'Back to your outfit' : 'Back to the pack'));
    back = from; bands([o.tier], true); giant.dataset.text = o.name; view('show'); stageShow([{ c: ref }]);
  };

  /* ---------- crate contents ---------- */
  const pct = v => +(v * 100).toFixed(1) + '%';
  const packList = (c, d) => {
    const cell = (ref, o, name) => el('button', { type: 'button', style: { '--t': TIERS[o.tier].color }, onclick: () => { d.close(); studyWear(ref, 'packs'); } }, thumb({ c: ref }), el('span', {}, name));
    return c.tiers.map((l, t) => { const o = l[0], set = o.pieces, all = set || l; return el('section', { className: 'rowcat' }, el('h3', {}, set ? o.name : TIERS[t].name, el('span', {}, `${all.filter(p => game.state.found[p.id]).length} of ${all.length} found`)), el('div', { className: 'six' }, ...(set ? [cell('set:' + o.id, o, 'The whole set'), ...set.map(p => cell(p.id, p, p.name))] : l.map(p => cell(p.id, p, p.name))))); }).reverse();
  };
  $('inside').onclick = () => {
    const c = BOXES[ci], d = $('contents'); $('con-h').textContent = c.name; d.querySelector('.head').style.setProperty('--c', c.paper);
    $('con-odds').replaceChildren(el('div', { className: 'barline', 'aria-hidden': 'true' }, ...TIERS.map(t => el('i', { style: { flex: `${t.odds} 0 3px`, '--t': t.color } }))), el('ul', {}, ...TIERS.map(t => el('li', { style: { '--t': t.color } }, t.name, el('b', {}, pct(t.odds))))));
    $('con-list').replaceChildren(...c.pack ? packList(c, d) : c.cats.map(k => el('section', { className: 'rowcat' }, el('h3', {}, k.name, el('span', {}, `${game.found(k.index)} of ${k.skins.length} found`)), el('div', { className: 'six ten' }, ...k.skins.map(s => el('button', { type: 'button', style: { '--t': TIERS[s.tier].color }, onclick: () => { d.close(); study(k.index, s.id, 'home'); } }, thumb({ skin: s.id }), el('span', {}, s.name)))))));
    d.showModal(); d.scrollTop = 0;
  };

  /* ---------- outfit ---------- */
  const KINDS = [...WARDROBE.SLOTS, ['sets', 'Sets']]; let kindNow = 'sets', chosen = null;
  const toPack = i => { pick(CRATES.length + i, false, true); go('packs'); };
  const mirror = () => {
    const on = Object.values(game.outfit()).filter(Boolean).map(WARDROBE.get), set = on.length === 4 && on[0].set && on.every(p => p.set === on[0].set) ? WARDROBE.setOf(on[0].set) : null, o = chosen && WARDROBE.get(chosen), box = $('fig-info');
    giant.dataset.text = set ? set.name : 'Outfit'; $('cl-bare').disabled = !on.length;
    const sp = game.spares(); $('cl-spares').hidden = !sp.n; $('cl-spares').textContent = `Sell ${num(sp.n)} ${sp.n === 1 ? 'spare' : 'spares'} for ${num(sp.sum)}`;
    if (!o || !game.wears(chosen)) box.replaceChildren(el('span', { className: 'kind' }, on.length ? `${on.length} of 4 pieces on` : 'Nothing on. Pick something from the closet.'));
    else if (o.pieces) box.replaceChildren(el('span', { className: 'kind' }, `${TIERS[o.tier].name} set`), el('h2', {}, o.name));
    else { const v = WARDROBE.value(o), k = game.owns(o.id); box.replaceChildren(el('span', { className: 'kind' }, `${TIERS[o.tier].name} ${kindOf(o)}${k > 1 ? `, you have ${num(k)}` : ''}`), el('h2', {}, o.name), el('div', { className: 'pair' }, el('button', { className: 'line', type: 'button', onclick: () => { game.bare(o.slot); chosen = null; dressed(); } }, 'Take off'), el('button', { className: 'line', type: 'button', onclick: async () => { if (k === 1 && !(await ask(`Sell your only ${o.name} for ${num(v)} coins?`, 'Sell it'))) return; game.shed(o.id); if (k === 1) chosen = null; Sound.play('coin'); coins(); dressed(true); } }, `Sell ${k > 1 ? 'one ' : ''}for ${num(v)}`))); }
    layout();
  };
  /* Something changed: dress the figure, mark the tiles. */
  const dressed = refill => { Stage.dress({ outfit: game.outfit() }); Sound.play('swap'); if (refill) closet(); else [...$('cl-grid').children].forEach(b => b.mark && b.mark()); mirror(); };
  const closet = () => {
    const slot = kindNow, have = p => game.owns(p.id), put = ref => { chosen = ref; game.wear(ref); dressed(); };
    [...$('cl-tabs').children].forEach(b => b.setAttribute('aria-pressed', b.value === slot));
    const make = (o, ref, n, sub, props = {}) => { const b = el('button', { type: 'button', className: 'tile' + (n ? '' : ' blank'), style: { '--t': n ? TIERS[o.tier].color : '' }, onclick: () => n ? put(ref) : studyWear(ref, 'outfit') }, thumb({ c: ref, clay: !n, ...props }), el('b', {}, o.name), el('span', { className: 'meta' }, el('span', {}, sub), el('span', {}, n > 1 && !o.pieces ? `x${num(n)}` : ''))); b.mark = () => b.setAttribute('aria-pressed', game.wears(ref)); b.mark(); return b; };
    let l;
    if (slot === 'sets') l = SETS.map(o => [o, o.pieces.filter(have).length]).sort((a, b) => b[1] - a[1] || b[0].tier - a[0].tier).map(([o, n]) => make(o, 'set:' + o.id, n, n ? `${n} of 4 pieces` : PACKS[o.pack].name, { ratio: 1 }));
    else {
      const all = PIECES.filter(p => p.slot === slot), none = el('button', { type: 'button', className: 'tile', onclick: () => { chosen = null; game.bare(slot); dressed(); } }, thumb({ outfit: {}, bust: slot === 'hair' || slot === 'shirt', legs: slot === 'pants' || slot === 'shoes' }), el('b', {}, slot === 'hair' ? 'Own hair' : 'Nothing'), el('span', { className: 'meta' }, 'Always yours')); none.mark = () => none.setAttribute('aria-pressed', !game.outfit()[slot]); none.mark();
      l = [none, ...all.filter(have).sort((a, b) => b.tier - a.tier).map(p => make(p, p.id, have(p), TIERS[p.tier].name)), ...all.filter(p => !have(p)).sort((a, b) => a.tier - b.tier).map(p => make(p, p.id, 0, PACKS[p.pack].name))];
    }
    $('cl-grid').className = 'grid' + (slot === 'sets' ? ' tall' : ''); $('cl-grid').replaceChildren(...l);
  };
  $('cl-tabs').append(...KINDS.map(([k, t]) => el('button', { type: 'button', value: k, onclick: () => { kindNow = k; Sound.play('step'); closet(); $('cl-scroll').scrollTop = 0; } }, t)));
  $('cl-bare').onclick = () => { chosen = null; game.bare(); dressed(); };
  $('cl-spares').onclick = async () => { const sp = game.spares(); if (await ask(`Sell ${num(sp.n)} ${sp.n === 1 ? 'spare piece' : 'spare pieces'} for ${num(sp.sum)} coins? You keep one of each.`, 'Sell them')) { game.shedSpares(); Sound.play('coin'); coins(); closet(); mirror(); } };
  const outfit = () => { paper('#8fcbe0'); closet(); mirror(); Stage.show([{ outfit: game.outfit(), box: () => $('fig').getBoundingClientRect() }]); grab($('fig')); };

  /* ---------- inventory ---------- */
  const opt = (sel, all, list) => sel.append(el('option', { value: '' }, all), ...list.map((t, i) => el('option', { value: i }, t.name)));
  opt($('inv-tier'), 'All', TIERS); opt($('inv-crate'), 'All', CRATES); opt($('col-crate'), 'All', CRATES);
  let page = 60;
  const tile = (it, props) => { const s = SKINS[it.s]; return el('button', { type: 'button', className: 'tile', style: { '--t': TIERS[s.tier].color }, ...props }, thumb({ skin: it.s, wear: it.w, p: it.p }), el('b', {}, s.name), el('span', {}, CATS[s.cat].name), game.used(it.i) ? el('span', { className: 'worn' }, 'Equipped') : null, el('span', { className: 'meta' }, el('span', {}, wearOf(it.w).name), el('span', {}, num(game.worth(it))))); };
  const listed = () => { const t = $('inv-tier').value, c = $('inv-crate').value, by = { new: (a, b) => b.i - a.i, value: (a, b) => game.worth(b) - game.worth(a), tier: (a, b) => SKINS[b.s].tier - SKINS[a.s].tier || game.worth(b) - game.worth(a), wear: (a, b) => a.w - b.w }[$('inv-sort').value]; return game.state.items.filter(i => (t === '' || SKINS[i.s].tier === +t) && (c === '' || SKINS[i.s].crate === +c)).sort(by); };
  const nothing = (t, b) => el('div', { className: 'none' }, el('p', {}, t), b ? el('button', { className: 'main', type: 'button', onclick: () => go('home') }, 'Go to the crates') : null);
  const inventory = () => {
    const all = game.state.items, l = listed(), out = l.filter(i => !game.used(i.i)), v = out.reduce((a, i) => a + game.worth(i), 0);
    $('inv-sum').textContent = all.length ? `${num(all.length)} ${all.length === 1 ? 'skin' : 'skins'}, worth ${num(all.reduce((a, i) => a + game.worth(i), 0))} coins` : '';
    $('inv-sell').hidden = !out.length; $('inv-sell').textContent = `Sell these ${num(out.length)} for ${num(v)}`;
    $('inv-sell').onclick = async () => { if (await ask(`Sell ${num(out.length)} ${out.length === 1 ? 'skin' : 'skins'} for ${num(v)} coins? What you have equipped stays. You can’t undo this.`, 'Sell them')) { game.sell(out.map(i => i.i)); Sound.play('coin'); coins(); inventory(); } };
    $('inv-grid').replaceChildren(...(l.length ? l.slice(0, page).map(i => tile(i, { onclick: () => inspect(i) })) : [nothing(all.length ? 'Nothing matches these filters.' : 'No skins yet. What you pull out of a crate lands here.', !all.length)]));
    $('inv-more').style.display = l.length > page ? 'block' : 'none';
  };
  for (const id of ['inv-tier', 'inv-crate', 'inv-sort']) $(id).onchange = () => { page = 60; inventory(); };
  $('inv-more').onclick = () => { page += 60; inventory(); };

  /* ---------- collection ---------- */
  const collection = () => {
    const q = $('col-find').value.trim().toLowerCase(), only = $('col-crate').value, out = [];
    const full = CATS.filter(c => game.found(c.index) === c.skins.length).length;
    $('col-sum').textContent = `${num(game.foundAll())} of ${num(SKINS.length)} skins found. ${full} of 100 categories complete.`;
    for (const c of CRATES) {
      if (only !== '' && c.index !== +only) continue;
      const cats = c.cats.filter(k => !q || k.name.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || k.skins.some(s => s.name.toLowerCase().includes(q)));
      if (!cats.length) continue;
      out.push(el('div', { className: 'set' }, el('h3', {}, c.name), el('span', {}, `${c.cats.reduce((a, k) => a + game.found(k.index), 0)} of 100`)), el('div', { className: 'grid' }, ...cats.map(k => {
        const hit = q ? k.skins.find(s => s.name.toLowerCase().includes(q)) : null, got = k.skins.filter(s => game.state.seen[s.id]), top = got[got.length - 1], n = got.length;
        return el('button', { type: 'button', className: 'tile' + (top ? '' : ' blank'), style: { '--t': top ? TIERS[top.tier].color : '' }, onclick: () => study(k.index, (hit || top || k.skins[0]).id, 'collection') }, thumb(top ? { skin: top.id } : { skin: k.skins[0].id, clay: true }), el('b', {}, k.name), el('span', {}, hit ? hit.name : n ? `${n} of ${k.skins.length} found` : 'Not found yet'),
          el('span', { className: 'pips', 'aria-hidden': 'true' }, ...k.skins.map(s => el('i', { className: game.state.seen[s.id] ? 'got' : '', style: { '--p': TIERS[s.tier].color } }))));
      })));
    }
    $('col-list').replaceChildren(...(out.length ? out : [nothing(`Nothing called “${$('col-find').value.trim()}”.`)]));
  };
  $('col-find').oninput = collection; $('col-crate').onchange = collection;

  /* ---------- trade up ---------- */
  let tTier = 0, bench = [];
  const trade = () => {
    const items = game.state.items, per = TIERS.map((_, t) => items.filter(i => SKINS[i.s].tier === t)), mine = per[tTier].sort((a, b) => game.worth(a) - game.worth(b)), next = TIERS[tTier + 1];
    bench = bench.filter(i => mine.some(k => k.i === i));
    $('tr-tiers').replaceChildren(...TIERS.slice(0, 5).map((t, k) => el('button', { type: 'button', 'aria-pressed': k === tTier, style: { '--t': t.color }, onclick: () => { tTier = k; bench = []; trade(); } }, t.name, el('span', {}, `${num(per[k].length)} owned`))));
    const toggle = i => { if (bench.includes(i)) bench = bench.filter(k => k !== i); else if (bench.length < game.TRADE) bench.push(i); else return toast('The bench holds five. Take one off first.'); Sound.play('step'); trade(); };
    $('tr-slots').replaceChildren(...Array.from({ length: game.TRADE }, (_, k) => { const it = mine.find(i => i.i === bench[k]); return it ? el('button', { type: 'button', 'aria-label': `Remove ${SKINS[it.s].name} ${CATS[SKINS[it.s].cat].name}`, style: { '--t': TIERS[tTier].color }, onclick: () => toggle(it.i) }, thumb({ skin: it.s, wear: it.w, p: it.p })) : el('span', {}); }));
    $('tr-go').textContent = `Trade five for one ${next.name}`; $('tr-go').disabled = bench.length < game.TRADE; $('tr-fill').disabled = mine.filter(i => !game.used(i.i) || bench.includes(i.i)).length < game.TRADE;
    $('tr-fill').onclick = () => { for (const i of mine) if (bench.length < game.TRADE && !bench.includes(i.i) && !game.used(i.i)) bench.push(i.i); trade(); };
    $('tr-grid').replaceChildren(...(mine.length ? mine.slice(0, 120).map(i => tile(i, { 'aria-pressed': bench.includes(i.i), onclick: () => toggle(i.i) })) : [nothing(`You have no ${TIERS[tTier].name.toLowerCase()} skins to trade.`, true)]));
  };
  $('tr-go').onclick = () => { const got = game.trade(bench); if (!got) return; bench = []; again = null; reveal([got]); };

  /* ---------- career ---------- */
  /* What stands on each trophy's plinth. */
  const CUPS = { kills: 47, heads: 37, won: 57, 'm:triple': 52, 'm:ten': 36, 'm:long': 34, 'm:payback': 81, 'slot:melee': 95, blast: 75, 'm:slide': 16, runs: 33, hold: 71, waves: 83, giants: 55, supplies: 31, opened: 25, skins: 86, missions: 30 };
  const keysOf = k => k === 1 ? 'a key' : `${k} keys`;
  const career = () => {
    const a = game.rank(), st = game.state, next = RANKS.reward(a.level + 1); $('ca-h').textContent = `Level ${a.level}`; $('ca-title').textContent = a.title; $('ca-xp').textContent = a.top ? `${num(st.xp)} XP in all` : `${num(a.into)} of ${num(a.need)} XP`; $('ca-bar').style.transform = `scaleX(${a.into / a.need})`;
    $('ca-next').textContent = (a.top ? 'You reached the last level.' : `Level ${a.level + 1} pays ${num(next.coins)} coins${next.keys ? ` and ${keysOf(next.keys)}` : ''}.`) + (st.keys ? ` You have ${keysOf(st.keys)}. A key opens any crate or pack.` : ' Every fifth level brings a key that opens any crate or pack.');
    const from = Math.max(1, Math.min(RANKS.MAX - 9, a.level - 1)); $('ca-steps').replaceChildren(...Array.from({ length: 10 }, (_, i) => { const l = from + i, p = RANKS.reward(l), t = RANKS.title(l); return el('div', { role: 'listitem', className: l < a.level ? 'past' : l === a.level ? 'now' : '' }, el('b', {}, String(l)), el('span', {}, l === 1 ? 'Start' : num(p.coins)), el('span', { className: p.keys ? 'key' : '' }, p.keys ? `${p.keys} ${p.keys === 1 ? 'key' : 'keys'}` : ''), el('small', {}, l > 1 && t !== RANKS.title(l - 1) ? t : '')); }));
    $('ca-swap').textContent = st.swaps ? 'You can swap one for another' : 'Finish a match to swap again';
    $('ca-quests').replaceChildren(...game.quests().map(q => el('li', {}, el('span', {}, q.text), el('b', {}, `${Math.floor(q.had)} of ${q.goal}`), el('i', {}, el('i', { style: { transform: `scaleX(${q.had / q.goal})` } })), el('span', { className: 'pays' }, `${num(q.coins)} coins, ${num(q.xp)} XP`), el('button', { type: 'button', className: 'line', disabled: !st.swaps, 'aria-label': `Swap this mission: ${q.text}`, onclick: () => { if (game.swap(q.i)) { Sound.play('swap'); career(); } } }, 'Swap'))));
    $('ca-won').textContent = `${Object.values(st.trophies).reduce((x, n) => x + n, 0)} of ${RANKS.TROPHIES.length * 3}`;
    $('ca-trophies').replaceChildren(...RANKS.TROPHIES.map(t => { const k = st.trophies[t.key] || 0, n = Math.floor(game.total(t.key)), aim = t.n[Math.min(k, 2)]; return el('div', { className: 'tile cup' + (k ? '' : ' blank'), style: { '--t': k ? RANKS.STEPS[k - 1][1] : '' } }, thumb({ skin: CATS[CUPS[t.key]].skins[0].id, clay: true }), el('b', {}, t.name), el('span', {}, t.text), el('span', { className: 'meta' }, el('span', {}, k > 2 ? num(n) : `${num(n)} of ${num(aim)}`), el('span', {}, k ? RANKS.STEPS[k - 1][0] : '')), el('i', { className: 'bar2' }, el('i', { style: { transform: `scaleX(${Math.min(1, n / aim)})` } }))); }));
    const b = st.best || {}, by = b.modes || {}; $('ca-records').replaceChildren(...[['Takedowns', st.stats.kills], ['Headshots', st.stats.heads], ['Most in one match', b.kills || 0], ['Longest row', b.streak || 0], ['Matches finished', st.stats.played], ['Matches won', st.stats.won], ...MATCH.MODES.filter(m => by[m.id]).map(m => [m.name, `${by[m.id][1]} of ${by[m.id][0]} won`]), ...(b.wave ? [['Most waves cleared', b.wave]] : [])].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, typeof v === 'number' ? num(v) : v))));
  };

  /* ---------- views ---------- */
  const pages = { career, inventory, collection, trade };
  play = createPlay({ game, el, num, thumb, toast, coins, fit, paper, go: v => go(v), view: v => view(v) });
  window.TenCrates = { game, play }; /* for the console and the browser checks */
  const view = v => {
    const was = body.dataset.view; body.dataset.view = v; giant.style.display = v === 'play' || isShop(v) || v === 'outfit' || v === 'reel' || (v === 'show' && giant.dataset.text) ? '' : 'none';
    document.querySelectorAll('[data-tab]').forEach(a => { const on = a.dataset.tab === v || (v === 'show' && a.dataset.tab === back); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    if (v !== 'reel' && v !== 'match') badge();
    if (pages[v]) { Stage.off(); if (v === 'career') paper('#ffcb3d'); pages[v](); if (was !== v) scrollTo(0, kept[v] || 0); }
    if (isShop(v)) { giant.dataset.text = ''; if (group() !== (v === 'packs' ? 1 : 0)) pick(last[v === 'packs' ? 1 : 0], true, true); openLabel(); paper(BOXES[ci].paper); Stage.shop(); }
    if (v === 'outfit') outfit();
    if (v === 'play') { giant.dataset.text = ''; play.show(); }
    layout();
  };
  const kept = {}; addEventListener('scroll', () => { if (pages[body.dataset.view]) kept[body.dataset.view] = scrollY; }, { passive: true });
  const HASH = { play: '', home: 'crates' }, VIEW = { '': 'play', crates: 'home' };
  const go = v => { v = VIEW[v] || v; const h = HASH[v] ?? v; if (location.hash.slice(1) === h) view(v); else location.hash = h; };
  const leave = () => { const v = back || 'home', h = location.hash.slice(1); (VIEW[h] || h) === v ? view(v) : go(v); };
  const route = () => { if (busy) return; if (play.on) play.quit(); const h = location.hash.slice(1); view(pages[h] || h === 'packs' || h === 'outfit' ? h : VIEW[h] || 'play'); };
  addEventListener('hashchange', route);
  document.querySelectorAll('a[href="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); if (!busy) go('play'); }));
  document.querySelectorAll('[data-tab]').forEach(a => a.addEventListener('click', e => { if (busy) e.preventDefault(); else if (location.hash === a.getAttribute('href')) route(); }));
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || /INPUT|SELECT/.test(e.target.nodeName) && e.target.type !== 'radio' && e.target.type !== 'checkbox') return;
    const v = body.dataset.view;
    if (isShop(v) && e.target.type !== 'radio' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); pick(ci + (e.key === 'ArrowRight' ? 1 : -1)); }
    if (v === 'play' && e.target.type !== 'radio' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); play.step(e.key === 'ArrowRight' ? 1 : -1); }
    if (v === 'show' && e.key === 'Escape') leave();
    if (v === 'reel' && (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); Stage.skip(); }
  });

  Stage.cb.tick = () => Sound.play('tick'); Stage.cb.sound = (a, b) => Sound.play(a, b);

  /* The crate lettering is painted on canvas, so the font has to be there first. */
  Promise.race([document.fonts.load('900 60px "Big Shoulders Stencil"'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(() => {
    try { Stage.init($('stage')); } catch (e) { console.error(e); $('map-text').textContent = 'This game needs WebGL, and this browser has it switched off. Turn on hardware acceleration, or try another browser.'; $('open').disabled = $('start').disabled = true; return; }
    const first = CRATES.findIndex(c => c.id === game.state.last); fill(); pick(first < 0 ? 0 : first, true); coins(); free(); route();
    addEventListener('pagehide', () => { game.state.last = CRATES[last[0]].id; game.save(); });
  });
})();
