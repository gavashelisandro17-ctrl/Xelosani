/* ანგარიში: რეგისტრაცია ნომრით და SMS-კოდით, შეკვეთების ისტორია, მფლობელის სია */
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const box = $('acct'), btn = $('user');
  const ST = { new: 'ახალი', accepted: 'მიღებულია', work: 'სრულდება', done: 'შესრულებულია', cancelled: 'გაუქმებულია' };
  let user = null, demo = null, on = false, view = 'login', draft = {}, tab = 'mine', timer;

  async function api(path, body) {
    if (demo) return demo(path, body);
    let r, j;
    try {
      r = await fetch('api/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
      j = await r.json();
    } catch { throw new Error('კავშირი ვერ დამყარდა. შეამოწმეთ ინტერნეტი და სცადეთ ხელახლა.'); }
    if (r.status === 401 && user) setUser(null);
    if (!r.ok) throw new Error(j.error);
    return j;
  }

  function setUser(u) {
    user = u;
    btn.lastElementChild.textContent = u ? u.name.split(' ')[0] : 'შესვლა';
    btn.setAttribute('aria-label', u ? 'ჩემი ანგარიში: ' + u.name : 'შესვლა ან რეგისტრაცია');
    if (!u) return;
    for (const [id, v] of [['who', u.name], ['tel', u.phone]]) if (!$(id).value) { $(id).value = v; $(id).dispatchEvent(new Event('input', { bubbles: true })); }
  }

  const field = (id, label, attrs) => `<div class="f"><label for="${id}">${label}</label><input id="${id}" name="${id}" ${attrs}></div>`;
  const tel = () => field('a-tel', 'მობილურის ნომერი', `type="tel" inputmode="tel" autocomplete="username" placeholder="5__ __ __ __" value="${esc(draft.phone)}"`);
  const pass = (label, mode) => field('a-pw', label, `type="password" autocomplete="${mode}"`) + (mode === 'new-password' ? '<small>მინიმუმ 8 სიმბოლო</small>' : '');
  const go = (v, t) => `<button type="button" class="lk" data-view="${v}">${t}</button>`;
  const VIEWS = {
    login: () => ['შესვლა', '', tel() + pass('პაროლი', 'current-password'), 'შედით', go('reset', 'პაროლი დამავიწყდა') + go('join', 'რეგისტრაცია')],
    join: () => ['რეგისტრაცია', 'ნახავთ შეკვეთების ისტორიას და თითოეულის სტატუსს.', field('a-name', 'სახელი', `autocomplete="name" value="${esc(draft.name)}"`) + tel() + pass('პაროლი', 'new-password'), 'მიიღეთ კოდი', go('login', 'უკვე მაქვს ანგარიში')],
    reset: () => ['ახალი პაროლი', 'ნომერს SMS-კოდით დავადასტურებთ.', tel() + pass('ახალი პაროლი', 'new-password'), 'მიიღეთ კოდი', go('login', 'უკან, შესვლაზე')],
    code: () => ['ჩაწერეთ კოდი', `6-ციფრიანი კოდი გაიგზავნა ნომერზე ${esc(draft.phone)}. მოქმედებს 5 წუთი.`, field('a-code', 'კოდი SMS-დან', 'class="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*"'), 'დაადასტურეთ', `<button type="button" class="lk" id="again" disabled></button>` + go(draft.mode, 'ნომრის შეცვლა')],
  };

  function draw(v) {
    view = v; clearInterval(timer); box.classList.remove('wide');
    const [h, p, f, b, links] = VIEWS[v]();
    box.innerHTML = `<form class="in" novalidate><button type="button" class="x" data-close>დახურვა</button><h2 id="accth">${h}</h2>${p ? `<p>${p}</p>` : ''}
      ${demo ? `<p class="demo" id="demo">${v === 'code' ? `საცდელი რეჟიმი: SMS არ იგზავნება. თქვენი კოდია <b>${demo.code()}</b>` : 'საცდელი რეჟიმი: ანგარიში და შეკვეთები მხოლოდ ამ ბრაუზერში ინახება, პაროლი არ მოწმდება.'}</p>` : ''}
      ${f}<p class="err" role="alert" hidden></p><button class="btn">${b}</button><div class="lks">${links}</div></form>`;
    if (v === 'code') {
      let s = 60; const a = $('again');
      const tick = () => { a.disabled = s > 0; a.textContent = s > 0 ? `ახალი კოდი ${s} წამში` : 'გამომიგზავნეთ ახალი კოდი'; if (s-- <= 0) clearInterval(timer); };
      tick(); timer = setInterval(tick, 1000);
      a.onclick = () => submit(async () => { await api('code', { phone: draft.phone }); draw('code'); });
      $('a-code').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); if (e.target.value.length === 6) box.querySelector('form').requestSubmit(); };
    }
    [...box.querySelectorAll('input')].find(i => !i.value)?.focus();
  }

  let busy = false;
  async function submit(fn) {
    if (busy) return; busy = true;
    const b = box.querySelector('.btn'), err = box.querySelector('.err');
    err.hidden = true; b?.setAttribute('aria-busy', 'true');
    try { await fn(); } catch (e) { if (err.isConnected) { err.textContent = e.message; err.hidden = false; if (view === 'code') { $('a-code').value = ''; $('a-code').focus(); } } }
    finally { busy = false; b?.removeAttribute('aria-busy'); }
  }

  box.addEventListener('submit', e => {
    e.preventDefault();
    const val = id => $(id)?.value ?? '';
    if (e.target.matches('.adm')) return edit(e.target);
    submit(async () => {
      if (view === 'code') {
        const r = await api('confirm', { ...draft, code: val('a-code') });
        draft = {}; setUser(r.user); return home();
      }
      const phone = val('a-tel').trim(), password = val('a-pw'), name = val('a-name').trim();
      draft = { phone, name: name || draft.name, mode: view };
      if (view === 'login') { const r = await api('login', { phone, password }); draft = {}; setUser(r.user); return home(); }
      if (view === 'join' && !name) throw new Error('ჩაწერეთ სახელი.');
      if (password.length < 8) throw new Error('პაროლი მინიმუმ 8 სიმბოლო უნდა იყოს.');
      draft.password = password;
      await api('code', { phone }); draw('code');
    });
  });
  box.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) { if (e.target === box) box.close(); return; }
    if ('close' in t.dataset) box.close();
    else if (t.dataset.view) { draft = { phone: $('a-tel')?.value ?? draft.phone, name: draft.name }; draw(t.dataset.view); }
    else if (t.dataset.tab) { tab = t.dataset.tab; home(); }
    else if (t.id === 'out') { try { await api('logout', {}); } catch {} setUser(null); draw('login'); }
    else if (t.id === 'first') { box.close(); $('contact').scrollIntoView(); }
  });
  box.addEventListener('close', () => { clearInterval(timer); draft = {}; });

  /* ---------- შეკვეთები ---------- */
  /* თვეები ხელით: ზოგ ბრაუზერს ქართული ენა არ აქვს */
  const MON = 'იანვარი თებერვალი მარტი აპრილი მაისი ივნისი ივლისი აგვისტო სექტემბერი ოქტომბერი ნოემბერი დეკემბერი'.split(' ');
  const when = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${d.getDate()} ${MON[d.getMonth()]}, ${d.getFullYear()}, ${z(d.getHours())}:${z(d.getMinutes())}`; };
  const gel = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + ' ₾';
  const lines = o => [...(o.address ? [['მისამართი', o.address]] : []), ...o.items, ...(o.note ? [['აღწერა', o.note]] : [])].map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('');
  const top = o => `<header><b>№${o.id}, ${esc(o.topic)}</b><time>${when(o.at)}</time></header>`;
  const mine = o => `<li class="ord">${top(o)}<p class="st ${o.status}">${ST[o.status]}</p><dl>${lines(o)}${o.price != null ? `<dt>თანხა</dt><dd><b>${gel(o.price)}</b></dd>` : ''}${o.reply ? `<dt>პასუხი</dt><dd>${esc(o.reply)}</dd>` : ''}</dl></li>`;
  const every = o => `<li class="ord">${top(o)}<p class="st ${o.status}">${ST[o.status]}</p><dl><dt>მომხმარებელი</dt><dd>${esc(o.name)}${o.account ? '' : ' (რეგისტრაციის გარეშე)'}</dd><dt>ტელეფონი</dt><dd><a href="tel:${esc(o.phone.replace(/[^\d+]/g, ''))}">${esc(o.phone)}</a></dd>${lines(o)}</dl>
    <form class="adm" data-id="${o.id}"><label>სტატუსი<select name="status">${Object.entries(ST).map(([k, n]) => `<option value="${k}"${k === o.status ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>თანხა, ₾<input name="price" inputmode="numeric" value="${o.price ?? ''}"></label><label class="grow">პასუხი მომხმარებელს<input name="reply" maxlength="1000" value="${esc(o.reply)}"></label><button class="btn">შეინახეთ</button></form></li>`;

  async function home() {
    view = 'home'; clearInterval(timer);
    const tabs = user.admin ? [['mine', 'ჩემი'], ['all', 'ყველა შეკვეთა'], ['users', 'მომხმარებლები']] : [];
    if (!user.admin) tab = 'mine';
    box.classList.toggle('wide', user.admin);
    box.innerHTML = `<div class="in"><button type="button" class="x" data-close>დახურვა</button><h2 id="accth">${tab === 'mine' ? 'ჩემი შეკვეთები' : tab === 'all' ? 'ყველა შეკვეთა' : 'მომხმარებლები'}</h2>
      <p>${esc(user.name)}, ${esc(user.phone)} <button type="button" class="lk" id="out">გასვლა</button></p>
      ${demo ? '<p class="demo">საცდელი რეჟიმი: მონაცემები მხოლოდ ამ ბრაუზერშია. აქ მფლობელის ხედიც ჩანს, ნამდვილ საიტზე ის მხოლოდ თქვენს ნომერზე გაიხსნება.</p>' : ''}
      ${tabs.length ? `<div class="chips">${tabs.map(([k, n]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${n}</button>`).join('')}</div>` : ''}
      <p class="err" role="alert" hidden></p><div id="rows" aria-busy="true"></div></div>`;
    const at = tab;
    try {
      const d = await api(at === 'mine' ? 'orders' : at === 'all' ? 'admin/orders' : 'admin/users');
      if (view !== 'home' || at !== tab || !$('rows')) return;
      const r = $('rows'); r.removeAttribute('aria-busy');
      if (at === 'users') r.innerHTML = `<div class="tw"><table><thead><tr><th>სახელი</th><th>ტელეფონი</th><th>შეკვეთა</th><th>თანხა</th></tr></thead><tbody>${d.users.map(u => `<tr><td>${esc(u.name)}</td><td><a href="tel:+995${esc(u.phone)}">${esc(u.phone)}</a></td><td>${u.orders}</td><td>${gel(u.paid ?? 0)}</td></tr>`).join('')}</tbody></table></div>`;
      else r.innerHTML = d.orders.length ? `<ul>${d.orders.map(at === 'mine' ? mine : every).join('')}</ul>` : at === 'mine' ? '<p>ჯერ შეკვეთა არ გაქვთ.</p><button type="button" class="btn" id="first">შეავსეთ განაცხადი</button>' : '<p>ჯერ არავის შეუკვეთავს.</p>';
    } catch (e) { if (!user) return draw('login'); const p = box.querySelector('.err'); if (p) { p.textContent = e.message; p.hidden = false; $('rows').removeAttribute('aria-busy'); } }
  }
  async function edit(f) {
    const b = f.querySelector('.btn'), li = f.closest('li'), v = Object.fromEntries(new FormData(f));
    try {
      await api('admin/order', { id: +f.dataset.id, ...v });
      b.textContent = 'შენახულია'; const s = li.querySelector('.st'); s.className = 'st ' + v.status; s.textContent = ST[v.status];
    } catch (e) { b.textContent = 'შეინახეთ'; const p = box.querySelector('.err'); p.textContent = e.message; p.hidden = false; p.scrollIntoView({ block: 'center' }); }
  }
  box.addEventListener('input', e => { const b = e.target.closest('.adm')?.querySelector('.btn'); if (b) b.textContent = 'შეინახეთ'; });

  btn.onclick = () => { box.showModal(); user ? home() : draw('login'); };

  /* განაცხადის ფორმა იყენებს ამას. სერვერის გარეშე on = false და რჩება WhatsApp/ელფოსტა. */
  window.Account = {
    get on() { return on; }, get demo() { return !!demo; }, get user() { return user; },
    order: o => api('orders', o),
  };

  const ready = u => { on = true; btn.hidden = false; $('asksend').textContent = 'გაგზავნეთ განაცხადი'; setUser(u); };
  (async () => {
    try {
      const r = await fetch('api/me');
      if (r.ok && /json/.test(r.headers.get('content-type'))) return ready((await r.json()).user);
    } catch {}
    /* სერვერი არ არის: საჩვენებელი ვერსია. სერვერი demo.js-ს არ გასცემს. */
    const s = document.createElement('script'); s.src = 'js/demo.js';
    s.onload = async () => { demo = window.demoApi; ready((await demo('me')).user); };
    document.body.append(s);
  })();
}
