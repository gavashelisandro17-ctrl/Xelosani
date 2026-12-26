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

  const burger = $('burger'), menu = $('menu');
  const toggle = on => { menu.classList.toggle('open', on); burger.setAttribute('aria-expanded', on); burger.textContent = on ? 'დახურვა' : 'მენიუ'; };
  burger.onclick = () => toggle(!menu.classList.contains('open'));
  menu.onclick = e => e.target.closest('a') && toggle(false);
  addEventListener('keydown', e => e.key === 'Escape' && toggle(false));

  /* ---------- განაცხადი: ინახება ამ ბრაუზერში ---------- */
  const fields = ['who', 'tel', 'adr', 'topic', 'msg'];
  let req = { parts: [], plan: '', sign: '', f: {} };
  try { req = { ...req, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
  req.parts = req.parts.filter(part);
  fields.forEach(i => { if (req.f[i]) $(i).value = req.f[i]; });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(req)); } catch {} };
  const setTopic = t => { $('topic').value = t; req.f.topic = t; };

  function bag() {
    const rows = [
      ...(req.sign ? [['sign', 'ნიშანი', req.sign]] : []),
      ...(req.plan ? [['plan', 'ახალი ლიფტი', req.plan]] : []),
      ...req.parts.map(id => [id, 'ნაწილი', part(id).n]),
    ];
    $('bag').innerHTML = rows.map(([k, a, b]) => `<li><span>${a}</span><b>${esc(b)}</b><button type="button" data-drop="${k}" aria-label="${esc(b)}: ამოშლა">ამოშლა</button></li>`).join('');
    $('dock').hidden = !rows.length;
    $('dock').textContent = `განაცხადი: ${rows.length}`;
    $('ready').hidden = true;
    save();
  }
  $('bag').onclick = e => {
    const k = e.target.dataset.drop; if (!k) return;
    if (k === 'sign' || k === 'plan') req[k] = ''; else req.parts = req.parts.filter(p => p !== k);
    bag(); list();
  };
  $('ask').oninput = e => { req.f[e.target.name] = e.target.value; $('ready').hidden = true; e.target.removeAttribute('aria-invalid'); save(); };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-topic]'); if (a) { setTopic(a.dataset.topic); save(); }
  });

  $('ask').onsubmit = e => {
    e.preventDefault();
    const v = i => $(i).value.trim();
    const bad = !v('who') ? ['who', 'ჩაწერეთ სახელი, რომ ვიცოდეთ, ვის მივმართოთ.']
      : v('tel').replace(/\D/g, '').length < 9 ? ['tel', 'ტელეფონის ნომერი არასრულია: საჭიროა მინიმუმ 9 ციფრი.'] : null;
    $('err').hidden = !bad;
    if (bad) { $('err').textContent = bad[1]; $(bad[0]).setAttribute('aria-invalid', 'true'); $(bad[0]).focus(); return; }
    const text = [
      `განაცხადი: ${v('topic')}`, `სახელი: ${v('who')}`, `ტელეფონი: ${v('tel')}`,
      v('adr') && `მისამართი: ${v('adr')}`, req.sign && `ნიშანი: ${req.sign}`, req.plan && `ახალი ლიფტი: ${req.plan}`,
      req.parts.length && `ნაწილები: ${req.parts.map(p => part(p).n).join(', ')}`, v('msg') && `აღწერა: ${v('msg')}`,
    ].filter(Boolean).join('\n');
    $('text').textContent = text;
    $('wa').href = `https://wa.me/${S.contact.whatsapp}?text=${encodeURIComponent(text)}`;
    $('mail').href = `mailto:${S.contact.email}?subject=${encodeURIComponent('განაცხადი: ' + v('topic'))}&body=${encodeURIComponent(text)}`;
    $('copy').textContent = 'დააკოპირეთ';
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
      <h4>შესამოწმებელი ნაწილები</h4><div class="chips">${s.parts.map(p => `<button type="button" data-part="${p}">${part(p).n}</button>`).join('')}</div>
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
    const id = e.target.dataset.part; if (!id) return;
    $('parts').scrollIntoView({ behavior: smooth }); pickPart(id, true);
  });
  sign(0);

  /* ---------- ნაწილები ---------- */
  let group = '', cur = null;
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
        <button type="button" class="nm" aria-expanded="${on}" data-pick="${p.id}"><b>${p.n}</b><span>${S.groups[p.g]}</span></button>
        ${on ? `<div class="more"><p>${p.d}</p><dl><dt>როდის იცვლება</dt><dd>${p.w}</dd><dt>რა მოგვწეროთ</dt><dd>${p.ask}</dd></dl>
        <button type="button" class="btn${got ? ' line' : ''}" data-add="${p.id}">${got ? 'ამოშალეთ განაცხადიდან' : 'დაამატეთ განაცხადს'}</button></div>` : ''}</li>`;
    }).join('');
  }
  window.pickPart = (id, reveal) => {
    cur = window.currentPart = id;
    if (id && reveal && !$('list').querySelector(`[data-id="${id}"]`)) { group = ''; $('find').value = ''; }
    list();
    window.partsView?.select(id);
    $('whole').hidden = !id;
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
      pickPart(id === cur ? null : id);
      $('list').querySelector(`[data-pick="${id}"]`)?.focus({ preventScroll: true });
    } else {
      const id = b.dataset.add;
      req.parts = req.parts.includes(id) ? req.parts.filter(p => p !== id) : [...req.parts, id];
      if (req.parts.length && !req.sign) setTopic('ნაწილი');
      bag(); list();
      $('list').querySelector(`[data-add="${id}"]`)?.focus({ preventScroll: true });
    }
  };
  $('whole').onclick = () => pickPart(null);
  list();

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
    draw(z);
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
