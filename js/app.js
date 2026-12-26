{
  const S = window.SITE;
  const $ = id => document.getElementById(id);
  const all = q => document.querySelectorAll(q);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const part = id => S.parts.find(p => p.id === id);
  const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const KEY = 'xelosani-request';

  /* ---------- კონტაქტი და მენიუ ---------- */
  all('[data-tel]').forEach(a => { a.href = 'tel:' + S.contact.phone.replace(/\s/g, ''); a.textContent = S.contact.phone; });
  all('[data-mail]').forEach(a => { a.href = 'mailto:' + S.contact.email; a.textContent = S.contact.email; });
  all('[data-area]').forEach(a => { a.textContent = S.contact.area; });

  /* ---------- განაცხადი: ინახება ამ ბრაუზერში ---------- */
  const fields = ['who', 'tel', 'adr', 'topic', 'msg'];
  let req = { parts: [], models: [], plan: '', look: '', sign: '', f: {} };
  try { req = { ...req, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
  req.parts = req.parts.filter(part); req.models = req.models.filter(i => S.models.some(m => m.id === i));
  const model = id => S.models.find(m => m.id === id);
  fields.forEach(i => { if (req.f[i]) $(i).value = req.f[i]; });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(req)); } catch {} };
  const setTopic = t => { $('topic').value = t; req.f.topic = t; };

  const chosen = () => [
      ...(req.sign ? [['sign', 'ნიშანი', req.sign]] : []),
      ...req.models.map(id => ['m:' + id, 'მოდელი', model(id).n]),
      ...(req.look ? [['look', 'ინტერიერი', req.look]] : []),
      ...(req.plan ? [['plan', 'შახტა', req.plan]] : []),
      ...req.parts.map(id => [id, 'ნაწილი', part(id).n]),
  ];
  function bag() {
    const rows = chosen();
    $('bag').innerHTML = rows.map(([k, a, b]) => `<li><span>${a}</span><b>${esc(b)}</b><button type="button" data-drop="${k}" aria-label="${esc(b)}: ამოშლა">ამოშლა</button></li>`).join('');
    $('dock').hidden = !rows.length;
    $('dock').textContent = `განაცხადი: ${rows.length}`;
    $('ready').hidden = true;
    save();
  }
  $('bag').onclick = e => {
    const k = e.target.dataset.drop; if (!k) return;
    if (k.startsWith('m:')) req.models = req.models.filter(m => 'm:' + m !== k); else if (['sign', 'plan', 'look'].includes(k)) req[k] = ''; else req.parts = req.parts.filter(p => p !== k);
    bag(); list();
  };
  $('ask').oninput = e => { req.f[e.target.name] = e.target.value; $('ready').hidden = true; e.target.removeAttribute('aria-invalid'); save(); };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-topic]'); if (a) { setTopic(a.dataset.topic); save(); }
  });

  let sending = false;
  $('ask').onsubmit = async e => {
    e.preventDefault();
    if (sending) return;
    const v = i => $(i).value.trim();
    const bad = !v('who') ? ['who', 'ჩაწერეთ სახელი, რომ ვიცოდეთ, ვის მივმართოთ.']
      : v('tel').replace(/\D/g, '').length < 9 ? ['tel', 'ტელეფონის ნომერი არასრულია: საჭიროა მინიმუმ 9 ციფრი.'] : null;
    $('err').hidden = !bad;
    if (bad) { $('err').textContent = bad[1]; $(bad[0]).setAttribute('aria-invalid', 'true'); $(bad[0]).focus(); return; }
    const text = [
      `განაცხადი: ${v('topic')}`, `სახელი: ${v('who')}`, `ტელეფონი: ${v('tel')}`,
      v('adr') && `მისამართი: ${v('adr')}`, req.sign && `ნიშანი: ${req.sign}`, req.models.length && `მოდელი: ${req.models.map(m => model(m).n).join(', ')}`, req.look && `ინტერიერი: ${req.look}`, req.plan && `შახტა: ${req.plan}`,
      req.parts.length && `ნაწილები: ${req.parts.map(p => part(p).n).join(', ')}`, v('msg') && `აღწერა: ${v('msg')}`,
    ].filter(Boolean).join('\n');
    $('text').textContent = text;
    $('wa').href = `https://wa.me/${S.contact.whatsapp}?text=${encodeURIComponent(text)}`;
    $('mail').href = `mailto:${S.contact.email}?subject=${encodeURIComponent('განაცხადი: ' + v('topic'))}&body=${encodeURIComponent(text)}`;
    $('copy').textContent = 'დააკოპირეთ';
    /* სერვერი თუ მუშაობს, განაცხადი ბაზაში ინახება. თუ არა, რჩება WhatsApp და ელფოსტა. */
    const A = window.Account;
    let head = 'განაცხადი მზადაა, აირჩიეთ გაგზავნის გზა', more = '';
    if (A?.on) {
      sending = true; $('asksend').setAttribute('aria-busy', 'true');
      try {
        const { id } = await A.order({ name: v('who'), phone: v('tel'), address: v('adr'), topic: v('topic'), note: v('msg'), items: chosen().map(([, a, b]) => [a, b]) });
        head = A.demo ? `საცდელი განაცხადი №${id} შენახულია ამ ბრაუზერში` : `განაცხადი №${id} მიღებულია`;
        more = (A.demo ? 'ნამდვილი გაგზავნისთვის გამოიყენეთ WhatsApp ან ელფოსტა.' : 'დაგიკავშირდებით მითითებულ ნომერზე. სურვილისამებრ, ასლი WhatsApp-ითაც გამოგვიგზავნეთ.') + (A.user ? ' სტატუსს ნახავთ თქვენს ანგარიშში.' : ' დარეგისტრირდით იმავე ნომრით და ნახავთ სტატუსს.');
        Object.assign(req, { parts: [], models: [], plan: '', look: '', sign: '' }); req.f.msg = ''; $('msg').value = '';
        bag(); list();
      } catch (x) { head = 'განაცხადი ვერ გაიგზავნა'; more = `${x.message} შეგიძლიათ WhatsApp-ით ან ელფოსტით გამოგვიგზავნოთ.`; }
      sending = false; $('asksend').removeAttribute('aria-busy');
    }
    $('readyh').textContent = head; $('readyp').textContent = more; $('readyp').hidden = !more;
    $('ready').hidden = false; $('ready').focus({ preventScroll: true });
    $('ready').scrollIntoView({ block: 'nearest', behavior: smooth });
  };
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('text').textContent); $('copy').textContent = 'დაკოპირდა'; }
    catch { getSelection().selectAllChildren($('text')); $('copy').textContent = 'მონიშნულია, დააკოპირეთ'; }
  };

  /* ---------- დიაგნოსტიკა ---------- */
  const level = [
    ['დაგეგმეთ ვიზიტი', 'ლიფტი შეიძლება მუშაობდეს'],
    ['გამოიძახეთ დღესვე', 'მოერიდეთ ლიფტით სარგებლობას'],
    ['გააჩერეთ ლიფტი', 'ხელოსნის მოსვლამდე არ ჩართოთ'],
  ];
  function sign(i) {
    const s = S.symptoms[i];
    [...$('signs').children].forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    $('verdict').className = 'verdict l' + s.stop;
    $('verdict').innerHTML = `
      <div class="lv"><h3>${level[s.stop][0]}</h3><p>${level[s.stop][1]}</p></div>
      <h4>სავარაუდო მიზეზი</h4><ul>${s.why.map(w => `<li>${w}</li>`).join('')}</ul>
      <h4>ახლა</h4><p>${s.now}</p>
      <h4>შესამოწმებელი ნაწილები</h4><div class="mini">${s.parts.map(p => `<button type="button" data-part="${p}"><img src="img/parts/${p}.webp" alt="" loading="lazy">${part(p).n}</button>`).join('')}</div>
      <button type="button" class="btn" id="send">დაამატეთ განაცხადს</button>`;
    $('send').onclick = () => { req.sign = s.q; setTopic('შეკეთება'); bag(); $('contact').scrollIntoView({ behavior: smooth }); };
  }
  $('signs').innerHTML = S.symptoms.map((s, i) => `<button type="button" data-i="${i}">${s.q}</button>`).join('');
  $('signs').onclick = e => {
    const i = e.target.dataset.i; if (!i) return;
    sign(+i);
    if (innerWidth < 800) $('verdict').scrollIntoView({ block: 'start', behavior: smooth });
  };
  $('verdict').addEventListener('click', e => {
    const id = e.target.closest('[data-part]')?.dataset.part; if (!id) return;
    $('parts').scrollIntoView({ behavior: smooth }); pickPart(id, true);
  });
  sign(0);

  /* ---------- ნაწილები ---------- */
  let group = '', cur = 'motor';
  $('chips').innerHTML = [['', 'ყველა'], ...Object.entries(S.groups)].map(([k, n]) => `<button type="button" data-g="${k}">${n}</button>`).join('');
  $('chips').onclick = e => { if (e.target.dataset.g === undefined) return; group = e.target.dataset.g; list(); };
  $('find').oninput = () => list();
  const seek = p => [p.n, p.d, p.w, S.groups[p.g]].join(' ').toLowerCase();

  function list() {
    [...$('chips').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.g === group));
    // ქართული ბრუნვის ნიშანი ძებნას ხელს არ უნდა უშლიდეს: „კარის“ → „კარ“
    const words = $('find').value.toLowerCase().split(/\s+/).filter(Boolean).map(w => w.length > 3 ? w.replace(/(ების|ები|ის|ი|ა)$/, '') : w);
    const hit = S.parts.filter(p => (!group || p.g === group) && words.every(w => seek(p).includes(w)));
    $('none').hidden = hit.length > 0;
    $('list').innerHTML = hit.map(p => {
      const on = p.id === cur, got = req.parts.includes(p.id);
      return `<li class="${on ? 'on' : ''}" data-id="${p.id}">
        <button type="button" class="nm" aria-expanded="${on}" data-pick="${p.id}"><img src="img/parts/${p.id}.webp" alt="" loading="lazy" width="72" height="54"><b>${p.n}</b><span>${S.groups[p.g]}</span></button>
        ${on ? `<div class="more"><p>${p.d}</p><dl><dt>როდის იცვლება</dt><dd>${p.w}</dd><dt>რა მოგვწეროთ</dt><dd>${p.ask}</dd></dl>
        <button type="button" class="btn${got ? ' line' : ''}" data-add="${p.id}">${got ? 'ამოშალეთ განაცხადიდან' : 'დაამატეთ განაცხადს'}</button></div>` : ''}</li>`;
    }).join('');
  }
  function photo(id) {
    const im = $('photo'); if (!id || im.dataset.id === id) return;
    im.dataset.id = id; im.src = `img/parts/${id}.webp`; im.alt = part(id).n;
    im.getAnimations().forEach(a => a.cancel());
    if (smooth === 'smooth') im.animate([{ opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  window.pickPart = (id, reveal) => {
    cur = window.currentPart = id;
    if (id && reveal && !$('list').querySelector(`[data-id="${id}"]`)) { group = ''; $('find').value = ''; }
    list();
    window.partsView?.select(id);
    photo(id);
    const li = id && $('list').querySelector('.on');
    if (li) { // სიის შიგნით ჩამოწევა ისე, რომ გვერდი არ ამოძრავდეს
      const box = $('list'), top = li.offsetTop - box.offsetTop;
      if (box.scrollHeight > box.clientHeight + 4) box.scrollTo({ top: top - 60, behavior: smooth });
    }
  };
  $('list').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pick) {
      const id = b.dataset.pick;
      pickPart(id);
      $('list').querySelector(`[data-pick="${id}"]`)?.focus({ preventScroll: true });
    } else {
      const id = b.dataset.add;
      req.parts = req.parts.includes(id) ? req.parts.filter(p => p !== id) : [...req.parts, id];
      if (req.parts.length && !req.sign) setTopic('ნაწილი');
      bag(); list();
      $('list').querySelector(`[data-add="${id}"]`)?.focus({ preventScroll: true });
    }
  };
  window.currentPart = cur; photo(cur); list();

  /* ---------- მოდელების კატალოგი ---------- */
  let use = '', duel = [];
  const val = (m, [k, , u]) => `${m[k]}${u ? ' ' + u : ''}`;
  $('uses2').innerHTML = [['', 'ყველა'], ...Object.entries(S.uses).map(([k, u]) => [k, u.n])].map(([k, n]) => `<button type="button" data-u="${k}">${n}</button>`).join('');
  $('models').innerHTML = S.models.map(m => `<article data-id="${m.id}"><button type="button" class="pic" data-open="${m.id}" aria-label="${m.n}: სრული მონაცემები"><img src="img/models/${m.id}-hall.webp" alt="" loading="lazy"><img src="img/models/${m.id}-cab.webp" alt="" loading="lazy"></button>
    <h3>${m.n}</h3><p>${m.kg} კგ, ${m.p} ადამიანი, ${m.v} მ/წმ</p><label><input type="checkbox" id="cmp-${m.id}" value="${m.id}"> შედარება</label></article>`).join('');
  const morph = f => (document.startViewTransition && smooth === 'smooth' ? document.startViewTransition(f) : f());
  const shelf = () => {
    [...$('uses2').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.u === use));
    [...$('models').children].forEach(a => { a.hidden = !!use && model(a.dataset.id).use !== use; });
  };
  [...$('models').children].forEach(a => { a.style.viewTransitionName = 'm-' + a.dataset.id; });
  $('uses2').onclick = e => { if (e.target.dataset.u === undefined) return; use = e.target.dataset.u; morph(shelf); };
  $('models').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) sheet(b.dataset.open); });
  $('models').addEventListener('change', e => {
    const id = e.target.value;
    duel = e.target.checked ? [...duel, id] : duel.filter(x => x !== id);
    if (duel.length > 3) $('cmp-' + duel.shift()).checked = false;
    versus();
  });
  function versus() {
    const ms = duel.map(model);
    $('versus').innerHTML = !ms.length ? '' : ms.length === 1 ? `<p>მონიშნულია ${ms[0].n}. მონიშნეთ კიდევ ერთი მოდელი.</p>`
      : `<div class="scroll"><table><thead><tr><th></th>${ms.map(m => `<th scope="col"><img src="img/models/${m.id}-hall.webp" alt="">${m.n}</th>`).join('')}</tr></thead><tbody>${S.rows.map(r => {
        const same = ms.every(m => m[r[0]] === ms[0][r[0]]);
        return `<tr class="${same ? 'same' : ''}"><th scope="row">${r[1]}</th>${ms.map(m => `<td>${val(m, r)}</td>`).join('')}</tr>`;
      }).join('')}</tbody></table></div>`;
  }
  const dlg = $('sheet');
  function sheet(id) {
    const m = model(id), got = req.models.includes(id);
    dlg.innerHTML = `<div class="gal" tabindex="0" aria-label="ფოტოები"><img src="img/models/${id}-hall.webp" alt="${m.n}, ხედი სართულიდან"><img src="img/models/${id}-cab.webp" alt="${m.n}, კაბინა შიგნიდან"></div>
      <div class="txt"><button type="button" class="x" data-x aria-label="დახურვა">დახურვა</button><h2 id="sheett">${m.n}</h2><p>${m.d}</p>
      <dl>${S.rows.map(r => `<div><dt>${r[1]}</dt><dd>${val(m, r)}</dd></div>`).join('')}</dl>
      <button type="button" class="btn" data-get="${id}">${got ? 'ამოშალეთ განაცხადიდან' : 'დაამატეთ განაცხადს'}</button></div>`;
    dlg.showModal();
  }
  dlg.onclick = e => {
    if (e.target === dlg || e.target.closest('[data-x]')) { dlg.close(); return; }
    const id = e.target.dataset.get; if (!id) return;
    const has = req.models.includes(id);
    req.models = has ? req.models.filter(x => x !== id) : [...req.models, id];
    if (!has) setTopic('მონტაჟი');
    e.target.textContent = has ? 'დაამატეთ განაცხადს' : 'ამოშალეთ განაცხადიდან'; bag();
  };
  shelf();

  /* ---------- ინტერიერი: კარი იხურება, სურათი იცვლება, კარი იღება ---------- */
  const look = { w: 'oak', f: 'terrazzo' };
  const sw = (box, a, k) => { $(box).innerHTML = a.map(([id, n, c]) => `<button type="button" data-k="${k}" value="${id}"><i style="background:${c}"></i>${n}</button>`).join(''); };
  sw('walls', S.walls, 'w'); sw('grounds', S.floors, 'f');
  let turn = 0;
  async function dress() {
    for (const b of all('.sw button')) b.setAttribute('aria-pressed', look[b.dataset.k] === b.value);
    const my = ++turn, src = `img/interior/${look.w}-${look.f}.webp`, im = $('look'), next = new Image();
    next.src = src; const got = next.decode().catch(() => {});
    if (smooth === 'smooth') { $('cabin').classList.add('shut'); await Promise.all([got, new Promise(r => setTimeout(r, 620))]); } else await got;
    if (my !== turn) return;
    im.src = src; im.alt = 'კაბინა: ' + lookName(); await im.decode().catch(() => {});
    $('cabin').classList.remove('shut');
  }
  const lookName = () => `${S.walls.find(x => x[0] === look.w)[1]}, ${S.floors.find(x => x[0] === look.f)[1]}`;
  for (const i of ['walls', 'grounds']) $(i).onclick = e => { const b = e.target.closest('button'); if (!b || look[b.dataset.k] === b.value) return; look[b.dataset.k] = b.value; dress(); };
  for (const b of all('.sw button')) b.setAttribute('aria-pressed', look[b.dataset.k] === b.value);
  $('addlook').onclick = () => { req.look = lookName(); if (!req.models.length) setTopic('მოდერნიზაცია'); bag(); $('contact').scrollIntoView({ behavior: smooth }); };

  /* ---------- მონტაჟის კალკულატორი ---------- */
  const st = { use: 'flat', fl: 9, kg: 630, v: 1 };
  const seg = (box, opts) => { $(box).innerHTML = opts.map(([k, n]) => `<button type="button" value="${k}">${n}</button>`).join(''); };
  const num = (n, d = 1) => n.toFixed(d).replace(/\.?0+$/, m => m[0] === '.' ? '' : d ? '' : m).replace('.', ',');
  seg('uses', Object.entries(S.uses).map(([k, u]) => [k, u.n]));
  seg('kgs', Object.keys(S.sizes).map(k => [k, k]));
  seg('vs', [.63, 1, 1.6, 2.5].map(v => [v, num(v, 2)]));
  const press = (box, v) => [...$(box).children].forEach(b => b.setAttribute('aria-pressed', b.value === String(v)));
  const pick = (box, f) => { $(box).onclick = e => { if (e.target.value) { f(e.target.value); plan(); } }; };
  pick('uses', k => { const u = S.uses[k]; Object.assign(st, { use: k, fl: u.fl, kg: u.kg, v: u.v }); $('fl').value = u.fl; });
  pick('kgs', k => { st.kg = +k; });
  pick('vs', k => { st.v = +k; });
  $('fl').oninput = e => { st.fl = +e.target.value; plan(); };

  // დრო ბოლოდან ბოლომდე: აჩქარება 0,6 მ/წმ², პლუს 1,5 წმ მდოვრე დაძვრასა და გაჩერებაზე
  const ride = (h, v, a = .6) => (h < v * v / a ? 2 * Math.sqrt(h / a) : h / v + v / a) + 1.5;

  function plan() {
    const z = S.sizes[st.kg], h = (st.fl - 1) * 3, t = ride(h, st.v);
    // საპირწონე ტვირთის ნახევარს აწონასწორებს; სისტემის მქკ ~0,65
    const kw = st.kg * .5 * 9.81 * st.v / .65 / 1000;
    press('uses', st.use); press('kgs', st.kg); press('vs', st.v);
    $('flv').textContent = st.fl;
    const faster = [1, 1.6, 2.5].find(v => v > st.v && ride(h, v) <= 35);
    $('tip').textContent = t > 40 && faster ? `ბოლო სართულამდე ${Math.round(t)} წამი ბევრია. ${num(faster)} მ/წმ სიჩქარით ${Math.round(ride(h, faster))} წამი იქნება.`
      : t > 40 ? `ბოლო სართულამდე ${Math.round(t)} წამი ბევრია. აირჩიეთ მეტი სიჩქარე.`
      : st.v >= 1.6 && h < 12 ? 'ამ სიმაღლეზე კაბინა სრულ სიჩქარეს თითქმის ვერ აკრეფს. 1 მ/წმ საკმარისია.'
      : st.fl > 5 && st.kg < 450 ? 'ამ სიმაღლის შენობაში 4-ადგილიანი კაბინა მალე რიგს შექმნის. განიხილეთ 630 კგ.' : '';
    $('facts').innerHTML = [
      [z.p, 'ადამიანი კაბინაში'], [Math.round(t) + ' წმ', `1-ლიდან მე-${st.fl} სართულამდე`],
      [h + ' მ', 'ასვლის სიმაღლე'], ['≈ ' + num(kw, kw < 10 ? 1 : 0) + ' კვტ', 'ძრავის სიმძლავრე'],
    ].map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('');
    draw(z); tower(h, t);
  }

  function draw(z) {
    const [sw, sd] = z.shaft, [cw, cd] = z.cab, wall = 200;
    const k = Math.min(250 / (sw + 400), 300 / (sd + 400)), X = 270, Y = 32, px = n => n * k;
    const W = px(sw), D = px(sd), w = px(cw), d = px(cd), t = px(wall), dr = px(z.door);
    const x0 = X - W / 2, cx = x0 + W - px(110) - w, cy = Y + t + D - px(150) - d;
    const mid = cx + w / 2, yb = Y + t + D, H = yb + t + 62;
    const cols = cw >= 1300 ? 3 : 2, rows = Math.ceil(z.p / cols), ry = Math.min(d / rows, 30);
    const men = Array.from({ length: z.p }, (_, i) => {
      const c = i % cols, r = Math.floor(i / cols), n = r === rows - 1 && z.p % cols ? z.p % cols : cols;
      return `<g transform="translate(${mid + (c - (n - 1) / 2) * (w / cols)} ${cy + d / 2 + (r - (rows - 1) / 2) * (d / rows)}) scale(${Math.min(1, ry / 19)})"><ellipse rx="13" ry="7.5"/><circle r="5.5"/></g>`;
    }).join('');
    const dimH = (a, b, y, s) => `<path class="dim" d="M${a} ${y - 5}v10M${b} ${y - 5}v10M${a} ${y}H${b}"/><text x="${(a + b) / 2}" y="${y + 19}">${s}</text>`;
    const dimV = (a, b, x, s, l) => `<path class="dim" d="M${x - 5} ${a}h10M${x - 5} ${b}h10M${x} ${a}V${b}"/><text x="${x + (l ? -10 : 10)}" y="${(a + b) / 2 + 5}" style="text-anchor:${l ? 'end' : 'start'}">${s}</text>`;
    const e = $('draw');
    e.setAttribute('viewBox', `60 14 420 400`);
    e.innerHTML = `<g transform="translate(0 ${(400 - H) / 2})">
      <path class="wall" fill-rule="evenodd" d="M${x0 - t} ${Y}h${W + 2 * t}v${D + 2 * t}h${-W - 2 * t}zM${x0} ${Y + t}h${W}v${D}h${-W}zM${mid - dr / 2} ${yb}h${dr}v${t + 1}h${-dr}z"/>
      <rect class="cwt" x="${x0 + px(70)}" y="${cy + d / 2 - px(450)}" width="${px(150)}" height="${px(900)}"/>
      <rect class="car" x="${cx}" y="${cy}" width="${w}" height="${d}"/>
      <path class="door" d="M${mid - dr / 2} ${cy + d + 3}h${dr / 2 - 1}m2 0h${dr / 2 - 1}M${mid - dr / 2} ${yb + 3}h${dr / 2 - 1}m2 0h${dr / 2 - 1}"/>
      <g class="men">${men}</g>
      ${dimH(x0, x0 + W, yb + t + 16, `შახტა ${sw} მმ`)}
      ${dimV(Y + t, yb, x0 - t - 16, sd, 1)}
      ${dimV(cy, cy + d, x0 + W + t + 16, cd)}
      <text x="${cx + w / 2}" y="${Y - 10}">კაბინა ${cw} × ${cd}</text></g>`;
  }
  // კაბინა ნამდვილ დროში: ტრაპეციული სიჩქარე იმავე აჩქარებით, რაც გაანგარიშებაში
  let trip = null, run = 0, up = false;
  function tower(h, T) {
    $('lv').innerHTML = Array.from({ length: st.fl }, (_, i) => `<i>${st.fl < 13 || i % 5 === 4 || !i ? i + 1 : ''}</i>`).reverse().join('');
    $('tower').style.setProperty('--n', st.fl);
    cancelAnimationFrame(run); up = false; trip = { h, T }; $('car').style.setProperty('--p', 0); $('ride').textContent = 'გაუშვით';
  }
  $('ride').onclick = () => {
    const { h, T } = trip, a = .6, v = Math.min(st.v, Math.sqrt(h * a)), ta = v / a, tt = h / v + ta, t0 = performance.now(), from = up;
    cancelAnimationFrame(run);
    const go = now => {
      const s = (now - t0) / 1000, t = Math.max(0, Math.min(s - .75, tt));
      const x = t < ta ? a * t * t / 2 : t < tt - ta ? v * (t - ta / 2) : h - a * (tt - t) ** 2 / 2, p = x / h;
      $('car').style.setProperty('--p', from ? 1 - p : p);
      $('ride').textContent = `${Math.min(s, T).toFixed(1).replace('.', ',')} წმ`;
      if (s < T) run = requestAnimationFrame(go); else { up = !from; }
    };
    run = requestAnimationFrame(go);
  };
  $('plan').onsubmit = e => {
    e.preventDefault();
    req.plan = `${S.uses[st.use].n}, ${st.fl} სართული, ${st.kg} კგ, ${num(st.v, 2)} მ/წმ`;
    setTopic('მონტაჟი'); bag(); $('contact').scrollIntoView({ behavior: smooth });
  };
  plan();

  /* ---------- წლის გეგმა ---------- */
  const due = (c, m) => m % c.m === 0;
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  $('year').innerHTML = `<div class="row hd"><span></span>${S.months.map((m, i) => `<button type="button" data-m="${i + 1}" aria-label="${m}">${roman[i]}</button>`).join('')}</div>`
    + S.care.map(c => `<div class="row"><p>${c.t}<small>${c.f}</small></p>${S.months.map((_, i) => `<i data-m="${i + 1}" class="${due(c, i + 1) ? 'f' + c.m : ''}"></i>`).join('')}</div>`).join('');
  function month(m) {
    all('#year [data-m]').forEach(x => x.classList.toggle('now', +x.dataset.m === m));
    all('#year .hd button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.m === m));
    all('#year .row:not(.hd)').forEach((r, i) => r.classList.toggle('off', !due(S.care[i], m)));
    const n = S.care.filter(c => due(c, m)).length;
    $('sum').textContent = `${S.months[m - 1]}: ${n} სამუშაო${n === S.care.length ? ', წლის ყველაზე სრული შემოწმება' : ''}`;
  }
  $('year').onclick = e => { if (e.target.dataset.m) month(+e.target.dataset.m); };
  month(new Date().getMonth() + 1);

  bag();
}
