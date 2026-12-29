(() => {
  const { TIERS, CRATES, CATS, SKINS, wearOf } = CATALOG, FIN = FINISHES.list;
  const $ = id => document.getElementById(id), body = document.body;
  let store; try { store = window.localStorage; } catch { store = { getItem: () => null, setItem() {} }; }
  const secure = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
  const game = createGame(store, secure);
  const num = n => Math.round(n).toLocaleString('en-US');
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); } e.append(...kids.filter(k => k != null)); return e; };

  let ci = 0, busy = false, n = 1, back = null, again = null, play = null;

  /* ---------- small things ---------- */
  let toastT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); };
  let shownCoins = null;
  const coins = (v = game.state.coins) => { if (v === shownCoins) return; $('coins').textContent = v >= 1e6 && innerWidth < 430 ? (v / 1e6).toFixed(2) + 'M' : num(v); if (shownCoins != null && v > shownCoins) { const c = document.querySelector('.coins'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } shownCoins = v; $('count').textContent = game.state.items.length ? num(game.state.items.length) : ''; openLabel(); };
  const free = () => { const ms = game.freeIn(), b = $('free'); b.disabled = ms > 0; const s = Math.ceil(ms / 1000); const t = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`, [l, k] = ms > 0 ? [`Free coins in ${t}`, `Free ${t}`] : [`Get ${game.FREE} free coins`, `Free ${game.FREE}`]; if (b.dataset.t !== l) { b.dataset.t = l; b.setAttribute('aria-label', l); b.replaceChildren(el('span', { className: 'long' }, l), el('span', { className: 'short' }, k)); } };
  $('free').onclick = () => { const g = game.claim(); if (g) { Sound.play('coin'); coins(); toast(`${g} coins added`); } free(); };
  setInterval(free, 1000);
  Sound.on = game.state.sound; $('sound').setAttribute('aria-pressed', game.state.sound);
  $('sound').onclick = () => { const v = !game.state.sound; game.setSound(v); Sound.on = v; $('sound').setAttribute('aria-pressed', v); };
  const ask = (text, ok) => new Promise(r => { $('ask-t').textContent = text; $('ask-ok').textContent = ok; const d = $('ask'); d.returnValue = ''; $('ask-ok').onclick = () => d.close('ok'); d.onclose = () => r(d.returnValue === 'ok'); d.showModal(); });
  document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) c.closest('dialog').close(''); if (e.target.nodeName === 'DIALOG') e.target.close(''); });

  /* Thumbnails are drawn when they scroll into sight. */
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); const c = e.target, r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.min(400, Math.round((r.width || 150) * k)); Stage.thumb(c, { ...c.want, w, h: Math.round(w / 1.4) }); } }), { rootMargin: '200px' });
  const thumb = o => { const c = el('canvas', { width: 14, height: 10 }); c.setAttribute('aria-hidden', 'true'); c.want = o; seen.observe(c); return c; };

  /* ---------- giant lettering behind the object ---------- */
  const giant = $('giant');
  const fit = (text, top, height, split) => {
    const words = text.split(' '), tall = innerWidth / innerHeight < 0.8;
    giant.replaceChildren(...(split && tall && words.length > 1 ? words.map(w => el('span', { style: { display: 'block' } }, w)) : [text]));
    giant.style.fontSize = '100px'; const w = giant.offsetWidth, h = giant.offsetHeight, k = Math.min(innerWidth * 0.95 / w, height / h);
    giant.style.fontSize = 100 * k + 'px'; giant.style.top = top + Math.max(0, height - h * k) / 2 + 'px';
  };

  /* ---------- crates ---------- */
  const openLabel = () => { const c = CRATES[ci], cost = c.price * n; $('open').textContent = game.canOpen(ci, n) ? `Open for ${num(cost)} coins` : `You need ${num(cost - game.state.coins)} more coins`; };
  const shelf = $('shelf');
  shelf.append(...CRATES.map((c, i) => el('button', { type: 'button', onclick: () => pick(i), style: { '--c': c.paper } }, el('b', {}, c.name), el('span', {}, num(c.price)))));
  const paper = c => { document.documentElement.style.setProperty('--paper', c); document.querySelector('meta[name=theme-color]').content = c; };
  const pick = (i, now) => {
    ci = (i + 10) % 10; const c = CRATES[ci]; if (!now) paper(c.paper); Stage.pick(ci, now); $('crate-text').textContent = c.text; $('crate-title').textContent = `${c.name} crate, ${num(c.price)} coins`;
    [...shelf.children].forEach((b, k) => b.setAttribute('aria-pressed', k === ci));
    const b = shelf.children[ci]; shelf.scrollTo({ left: b.offsetLeft - (shelf.clientWidth - b.offsetWidth) / 2, behavior: now || Stage.calm ? 'auto' : 'smooth' });
    if (!now) Sound.play('step'); openLabel(); layout();
  };
  const layout = () => {
    const v = body.dataset.view, bar = document.querySelector('.bar').offsetHeight;
    if (v === 'play') play.layout();
    else if (v === 'home') { const deck = document.querySelector('#home .deck'), short = innerHeight <= 520, wide = innerWidth > 1100 || short, tall = innerWidth / innerHeight < 0.8, bottom = short ? 64 : wide ? 130 : innerHeight - deck.getBoundingClientRect().top + 4; Stage.setPad(bar + (short ? 6 : wide ? 60 : 20), bottom); fit(CRATES[ci].name, bar + 4, (innerHeight - bar - bottom) * (tall ? 0.34 : wide ? 0.62 : 0.55)); }
    else if (v === 'reel') Stage.setPad(20, 60);
    /* Stacked cards on a phone: each colour band ends where its card does. */
    const cs = v === 'show' ? [...document.querySelectorAll('.card')].map(c => c.getBoundingClientRect()) : [];
    $('bands').style.gridTemplateRows = cs.length > 1 && cs[1].top > cs[0].top ? `${cs[0].bottom}px ${cs[1].height}px 1fr` : '';
    if (v === 'show' && giant.dataset.text) { const w = document.querySelector('.win').getBoundingClientRect(); fit(giant.dataset.text, w.top, Math.min(w.height, innerHeight * 0.6), true); }
  };
  addEventListener('resize', layout);
  $('prev').onclick = () => pick(ci - 1); $('next').onclick = () => pick(ci + 1);
  document.querySelectorAll('input[name=n]').forEach(r => r.onchange = () => { n = +r.value; openLabel(); });
  $('fast').checked = !!game.state.fast; $('fast').onchange = e => { game.state.fast = e.target.checked; game.save(); };
  $('open').onclick = () => open(ci, n);
  /* Swipe across the crates, and let the picked one follow the pointer a little. */
  let sx = null; const home = $('home');
  home.addEventListener('pointerdown', e => { sx = e.target === home ? e.clientX : null; });
  home.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 40) pick(ci + (e.clientX < sx ? 1 : -1)); sx = null; });
  home.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') Stage.point(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); });
  home.style.touchAction = 'pan-y';

  /* ---------- opening ---------- */
  const open = async (i, k) => {
    if (busy) return;
    if (!game.canOpen(i, k)) { Sound.play('no'); toast(game.freeIn() ? 'Not enough coins. Play a match or sell a skin.' : `Not enough coins. Take the ${game.FREE} free ones in the bar above.`); return; }
    busy = true; if (i !== ci) pick(i);
    const drops = game.open(i, k); coins(game.state.coins - drops.reduce((a, d) => a + d.bonus, 0));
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
  const stageShow = (list, fromReel) => { const wins = [...document.querySelectorAll('.win')]; Stage.show(list.map((o, i) => ({ ...o, box: () => wins[i].getBoundingClientRect() })), fromReel); wins.forEach(grab); };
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
  const sellOne = (d, b) => { const v = game.sell([d.i]); if (!v) return; d.sold = true; Sound.play('coin'); coins(); b.disabled = true; b.textContent = `Sold for ${num(v)}`; };

  const reveal = drops => {
    const best = Math.max(...drops.map(d => SKINS[d.s].tier)), solo = drops.length === 1;
    $('cards').replaceChildren(...drops.map(d => {
      const s = SKINS[d.s], equip = equipButton(d), sell = el('button', { className: 'line', type: 'button' }, `Sell for ${num(game.worth(d))}`); sell.onclick = () => { sellOne(d, sell); equip.remove(); if (drops.every(q => q.sold)) sellAll.disabled = true; };
      return el('article', { className: 'card' + (solo ? ' solo' : '') }, el('div', { className: 'win' }), el('div', { className: 'info' },
        d.fresh ? el('span', { className: 'new' }, el('span', { className: 'long' }, `New skin, ${num(d.bonus)} coins bonus`), el('span', { className: 'short' }, `New, +${num(d.bonus)}`)) : null,
        el('span', { className: 'kind' }, el('span', { className: 'tier' }, TIERS[s.tier].name + ' '), CATS[s.cat].name), el('h2', {}, s.name),
        facts(['Wear', `${wearOf(d.w).name}, ${d.w.toFixed(3)}`], ['Pattern', d.p, 'pat'], ['Worth', num(game.worth(d)), 'pat']), solo ? facts(...battle(d.s)) : null, wearLine(d.w), el('div', { className: 'pair' }, equip, sell)));
    }));
    const sellAll = el('button', { className: 'line', type: 'button', onclick: () => { let v = 0; drops.forEach(d => { if (!d.sold) { v += game.sell([d.i]); d.sold = true; } }); Sound.play('coin'); coins(); toast(`Sold for ${num(v)} coins`); document.querySelectorAll('.card .equip').forEach(b => b.remove()); document.querySelectorAll('.card .line').forEach(b => { b.disabled = true; b.textContent = 'Sold'; }); sellAll.disabled = true; } }, 'Sell all three');
    const acts = [];
    if (!solo) acts.push(sellAll);
    acts.push(el('button', { className: 'line', type: 'button', onclick: () => leave() }, solo ? 'Keep it' : 'Done'));
    if (again) acts.push(el('button', { className: 'main', type: 'button', onclick: () => open(again.i, again.k) }, `Open ${again.k > 1 ? 'three more' : 'another'} for ${num(CRATES[again.i].price * again.k)}`));
    $('acts').replaceChildren(...acts);
    back = again ? 'home' : 'trade';
    bands(drops.map(d => SKINS[d.s].tier)); giant.dataset.text = solo ? SKINS[drops[0].s].name : '';
    view('show'); stageShow(drops.map(d => ({ skin: d.s, wear: d.w, p: d.p })), !!again); coins(); Sound.play('win', best);
    if (best > 2) { const c = TIERS[best].color; [0, 260, 520].slice(0, best - 2).forEach(t => setTimeout(() => Stage.burst(0, -0.6, 60, ['#ffffff', '#17150f', c, CRATES[ci].paper], 0.8 + best * 0.08), t + 120)); }
    $('acts').lastElementChild.focus({ preventScroll: true });
  };

  /* One owned item, opened from the inventory. */
  const inspect = it => {
    const s = SKINS[it.s];
    $('cards').replaceChildren(el('article', { className: 'card solo' }, el('div', { className: 'win' }), el('div', { className: 'info' }, el('span', { className: 'kind' }, `${TIERS[s.tier].name} ${CATS[s.cat].name}`), el('h2', {}, s.name),
      facts(['Wear', `${wearOf(it.w).name}, ${it.w.toFixed(3)}`], ['Pattern', it.p], ['Crate', CRATES[s.crate].name], ['Worth', num(game.worth(it))], ...(it.k ? [['Takedowns', num(it.k)]] : [])), facts(...battle(it.s)), wearLine(it.w))));
    $('acts').replaceChildren(el('button', { className: 'line', type: 'button', onclick: () => { const v = game.sell([it.i]); Sound.play('coin'); coins(); toast(`Sold for ${num(v)} coins`); leave(); } }, `Sell for ${num(game.worth(it))}`), el('button', { className: 'line', type: 'button', onclick: () => leave() }, el('span', { className: 'long' }, 'Back to inventory'), el('span', { className: 'short' }, 'Back')), equipButton(it, 'main'));
    back = 'inventory'; bands([s.tier], true); giant.dataset.text = s.name; view('show'); stageShow([{ skin: it.s, wear: it.w, p: it.p }]);
  };

  /* A whole category: all six skins, any wear. */
  const study = (cat, tier, from) => {
    const c = CATS[cat]; let wear = 0.05;
    const kind = el('span', { className: 'kind' }), name = el('h2', {}), does = facts(...battle(c.skins[0].id)), range = el('input', { type: 'range', min: 0, max: 100, value: 5, id: 'try-wear', oninput: e => { wear = e.target.value / 100; Stage.wear(wear); info(); } }), what = el('dl', {});
    let s; const info = () => { what.replaceChildren(...facts(['Worth', num(CATALOG.value(s, wear))], ['Wear', wearOf(wear).name], ['Found', `${game.state.seen[s.id] || 0} times`]).children); };
    const picks = c.skins.map((k, t) => el('button', { type: 'button', title: k.name, 'aria-label': `${k.name}, ${TIERS[t].name}`, onclick: () => set(t), style: { '--t': TIERS[t].color } }, thumb({ skin: k.id })));
    const set = (t, first) => { s = c.skins[t]; kind.textContent = `${TIERS[t].name} ${c.name}`; name.textContent = s.name; picks.forEach((b, i) => b.setAttribute('aria-pressed', i === t)); bands([t], true); giant.dataset.text = s.name; info(); if (!first) { Stage.dress({ skin: s.id, wear }); Sound.play('step'); layout(); } };
    $('cards').replaceChildren(el('article', { className: 'card solo' }, el('div', { className: 'win' }), el('div', { className: 'info' }, kind, name, what, does, el('div', { className: 'picks' }, ...picks), el('label', { className: 'try' }, 'Try the wear', range))));
    $('acts').replaceChildren(el('button', { className: 'main', type: 'button', onclick: () => leave() }, from === 'home' ? 'Back to the crate' : 'Back to collection'));
    back = from; set(tier, true); view('show'); stageShow([{ skin: s.id, wear }]);
  };

  /* ---------- crate contents ---------- */
  const pct = v => +(v * 100).toFixed(1) + '%';
  $('inside').onclick = () => {
    const c = CRATES[ci], d = $('contents'); $('con-h').textContent = c.name; d.querySelector('.head').style.setProperty('--c', c.paper);
    $('con-odds').replaceChildren(el('div', { className: 'barline', 'aria-hidden': 'true' }, ...TIERS.map(t => el('i', { style: { flex: `${t.odds} 0 3px`, '--t': t.color } }))), el('ul', {}, ...TIERS.map(t => el('li', { style: { '--t': t.color } }, t.name, el('b', {}, pct(t.odds))))));
    $('con-list').replaceChildren(...c.cats.map(k => el('section', { className: 'rowcat' }, el('h3', {}, k.name, el('span', {}, `${game.found(k.index)} of 6 found`)), el('div', { className: 'six' }, ...k.skins.map((s, t) => el('button', { type: 'button', style: { '--t': TIERS[t].color }, onclick: () => { d.close(); study(k.index, t, 'home'); } }, thumb({ skin: s.id }), el('span', {}, s.name)))))));
    d.showModal(); d.scrollTop = 0;
  };

  /* ---------- inventory ---------- */
  const opt = (sel, all, list) => sel.append(el('option', { value: '' }, all), ...list.map((t, i) => el('option', { value: i }, t.name)));
  opt($('inv-tier'), 'All', TIERS); opt($('inv-crate'), 'All', CRATES); opt($('col-crate'), 'All', CRATES);
  let page = 60;
  const tile = (it, props) => { const s = SKINS[it.s]; return el('button', { type: 'button', className: 'tile', style: { '--t': TIERS[s.tier].color }, ...props }, thumb({ skin: it.s, wear: it.w, p: it.p }), el('b', {}, s.name), el('span', {}, CATS[s.cat].name), game.used(it.i) ? el('span', { className: 'worn' }, 'Equipped') : null, el('span', { className: 'meta' }, el('span', {}, wearOf(it.w).name), el('span', {}, num(game.worth(it))))); };
  const listed = () => { const t = $('inv-tier').value, c = $('inv-crate').value, by = { new: (a, b) => b.i - a.i, value: (a, b) => game.worth(b) - game.worth(a), tier: (a, b) => SKINS[b.s].tier - SKINS[a.s].tier || game.worth(b) - game.worth(a), wear: (a, b) => a.w - b.w }[$('inv-sort').value]; return game.state.items.filter(i => (t === '' || SKINS[i.s].tier === +t) && (c === '' || SKINS[i.s].crate === +c)).sort(by); };
  const nothing = (t, b) => el('div', { className: 'none' }, el('p', {}, t), b ? el('button', { className: 'main', type: 'button', onclick: () => go('home') }, 'Go to the crates') : null);
  const inventory = () => {
    const all = game.state.items, l = listed(), out = l.filter(i => !game.used(i.i)), v = out.reduce((a, i) => a + game.worth(i), 0);
    $('inv-sum').textContent = all.length ? `${num(all.length)} ${all.length === 1 ? 'skin' : 'skins'}, worth ${num(game.total())} coins` : '';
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
    const full = CATS.filter(c => game.found(c.index) === 6).length;
    $('col-sum').textContent = `${num(game.foundAll())} of 600 skins found. ${full} of 100 categories complete.`;
    for (const c of CRATES) {
      if (only !== '' && c.index !== +only) continue;
      const cats = c.cats.filter(k => !q || k.name.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || k.skins.some(s => s.name.toLowerCase().includes(q)));
      if (!cats.length) continue;
      out.push(el('div', { className: 'set' }, el('h3', {}, c.name), el('span', {}, `${c.cats.reduce((a, k) => a + game.found(k.index), 0)} of 60`)), el('div', { className: 'grid' }, ...cats.map(k => {
        const hit = q ? k.skins.find(s => s.name.toLowerCase().includes(q)) : null, got = k.skins.filter(s => game.state.seen[s.id]), top = got[got.length - 1], n = got.length;
        return el('button', { type: 'button', className: 'tile' + (top ? '' : ' blank'), style: { '--t': top ? TIERS[top.tier].color : '' }, onclick: () => study(k.index, hit ? hit.tier : top ? top.tier : 0, 'collection') }, thumb(top ? { skin: top.id } : { skin: k.skins[0].id, clay: true }), el('b', {}, k.name), el('span', {}, hit ? hit.name : n ? `${n} of 6 found` : 'Not found yet'),
          el('span', { className: 'pips', 'aria-hidden': 'true' }, ...k.skins.map((s, t) => el('i', { className: game.state.seen[s.id] ? 'got' : '', style: { '--p': TIERS[t].color } }))));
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

  /* ---------- views ---------- */
  const pages = { inventory, collection, trade };
  play = createPlay({ game, el, num, thumb, toast, coins, fit, paper, go: v => go(v), view: v => view(v) });
  window.TenCrates = { game, play }; /* for the console and the browser checks */
  const view = v => {
    const was = body.dataset.view; body.dataset.view = v; giant.style.display = v === 'play' || v === 'home' || v === 'reel' || (v === 'show' && giant.dataset.text) ? '' : 'none';
    document.querySelectorAll('[data-tab]').forEach(a => { const on = a.dataset.tab === v || (v === 'show' && a.dataset.tab === back); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    if (pages[v]) { Stage.off(); pages[v](); if (was !== v) scrollTo(0, kept[v] || 0); }
    if (v === 'home') { giant.dataset.text = ''; paper(CRATES[ci].paper); Stage.shop(); }
    if (v === 'play') { giant.dataset.text = ''; play.show(); }
    layout();
  };
  const kept = {}; addEventListener('scroll', () => { if (pages[body.dataset.view]) kept[body.dataset.view] = scrollY; }, { passive: true });
  const HASH = { play: '', home: 'crates' }, VIEW = { '': 'play', crates: 'home' };
  const go = v => { v = VIEW[v] || v; const h = HASH[v] ?? v; if (location.hash.slice(1) === h) view(v); else location.hash = h; };
  const leave = () => { const v = back || 'home', h = location.hash.slice(1); (VIEW[h] || h) === v ? view(v) : go(v); };
  const route = () => { if (busy) return; if (play.on) play.quit(); const h = location.hash.slice(1); view(pages[h] ? h : VIEW[h] || 'play'); };
  addEventListener('hashchange', route);
  document.querySelectorAll('a[href="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); if (!busy) go('play'); }));
  document.querySelectorAll('[data-tab]').forEach(a => a.addEventListener('click', e => { if (busy) e.preventDefault(); else if (location.hash === a.getAttribute('href')) route(); }));
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || /INPUT|SELECT/.test(e.target.nodeName) && e.target.type !== 'radio' && e.target.type !== 'checkbox') return;
    const v = body.dataset.view;
    if (v === 'home' && e.target.type !== 'radio' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); pick(ci + (e.key === 'ArrowRight' ? 1 : -1)); }
    if (v === 'play' && e.target.type !== 'radio' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); play.step(e.key === 'ArrowRight' ? 1 : -1); }
    if (v === 'show' && e.key === 'Escape') leave();
    if (v === 'reel' && (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); Stage.skip(); }
  });

  Stage.cb.tick = () => Sound.play('tick'); Stage.cb.sound = (a, b) => Sound.play(a, b);

  /* The crate lettering is painted on canvas, so the font has to be there first. */
  Promise.race([document.fonts.load('900 60px "Big Shoulders Stencil"'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(() => {
    try { Stage.init($('stage')); } catch (e) { console.error(e); $('map-text').textContent = 'This game needs WebGL, and this browser has it switched off. Turn on hardware acceleration, or try another browser.'; $('open').disabled = $('start').disabled = true; return; }
    const first = CRATES.findIndex(c => c.id === game.state.last); pick(first < 0 ? 0 : first, true); coins(); free(); route();
    addEventListener('pagehide', () => { game.state.last = CRATES[ci].id; game.save(); });
  });
})();
