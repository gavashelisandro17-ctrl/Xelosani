/* კინო-სცენა: სქროლი კადრებს ატრიალებს, ფოიედან კაბინაში შესვლამდე. კადრები: img/film/00.webp … */
{
  const N = window.SITE.film;
  const $ = id => document.getElementById(id);
  const box = $('film'), cv = $('reel'), g = cv.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const acts = [...box.querySelectorAll('.act')];
  const img = [];
  let want = 0, at = 0, W = 0, H = 0, raf = 0, drawn = -1;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ჯერ ყოველი მე-8 კადრი, მერე შუალედები: მოძრაობა მაშინვე მუშაობს
  const order = [0, N - 1]; for (const s of [8, 4, 2, 1]) for (let i = 0; i < N; i += s) if (!order.includes(i)) order.push(i);
  function fetchNext() {
    const i = order.shift(); if (i === undefined) return;
    const m = new Image();
    m.onload = async () => { try { await m.decode(); } catch {} img[i] = m; drawn = -1; go(); fetchNext(); };
    m.onerror = fetchNext;
    m.src = `img/film/${String(i).padStart(2, '0')}.webp`;
  }
  const nearest = i => { for (let d = 0; d < N; d++) { if (img[i - d]) return i - d; if (img[i + d]) return i + d; } return -1; };

  function size() {
    const r = cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 1.5);
    W = cv.width = Math.round(r.width * k); H = cv.height = Math.round(r.height * k); drawn = -1; go();
  }
  function paint(t) {
    const i = nearest(Math.round(t * (N - 1))); if (i < 0 || i === drawn) return;
    const m = img[i], s = Math.max(W / m.width, H / m.height), w = m.width * s, h = m.height * s;
    // ვიწრო ეკრანზე კადრი ლიფტს მიჰყვება: ჯერ მარჯვნივაა, მერე ცენტრში, ბოლოს პანელზე
    const f = i / (N - 1), fx = f < .42 ? .69 - .19 * (f / .42) : f < .74 ? .5 : .5 + .10 * ((f - .74) / .26);
    g.drawImage(m, clamp(W / 2 - w * fx, W - w, 0), (H - h) / 2, w, h);
    if (drawn < 0) cv.classList.add('on');
    drawn = i;
  }
  function step() {
    raf = 0;
    const d = want - at; at = calm || Math.abs(d) < .0006 ? want : at + d * .16;
    paint(at);
    for (const a of acts) {
      const i = +a.dataset.in, o = +a.dataset.out;
      const v = Math.min(clamp((at - i) / .06, 0, 1), clamp((o - at) / .06, 0, 1));
      a.style.opacity = v; a.style.visibility = v < .02 ? 'hidden' : 'visible';
      a.style.transform = `translateY(${(at < i + .06 && i > 0 ? 1 - v : v - 1) * 26}px)`;
    }
    if (at !== want) go();
  }
  const go = () => { raf ||= requestAnimationFrame(step); };
  function scroll() {
    const r = box.getBoundingClientRect(), len = r.height - innerHeight;
    want = len > 0 ? clamp(-r.top / len, 0, 1) : 0;
    document.body.classList.toggle('past', r.bottom < 90);
    go();
  }

  if (calm) { box.classList.add('still'); acts.forEach(a => { a.removeAttribute('style'); }); }
  else {
    const ro = new ResizeObserver(size); ro.observe(cv);
    fetchNext(); fetchNext(); fetchNext();
  }
  addEventListener('scroll', calm ? () => document.body.classList.toggle('past', box.getBoundingClientRect().bottom < 90) : scroll, { passive: true });
  if (!calm) scroll();

  // „შედით ლიფტში“: ავტომატური გასეირნება; მომხმარებლის ნებისმიერი ჟესტი აჩერებს
  let auto = 0;
  const stop = () => { cancelAnimationFrame(auto); auto = 0; };
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, stop, { passive: true });
  $('enter').onclick = () => {
    const a = scrollY, b = box.offsetTop + box.offsetHeight - innerHeight, t0 = performance.now(), T = 7500;
    if (calm) { $('services').scrollIntoView(); return; }
    const run = t => {
      const k = clamp((t - t0) / T, 0, 1), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      scrollTo({ top: a + (b - a) * e, behavior: 'instant' });
      auto = k < 1 ? requestAnimationFrame(run) : 0;
    };
    auto = requestAnimationFrame(run);
  };

  /* სართულები: პანელი კადრში, მენიუ და ეკრანი თავში */
  const led = $('led'), cop = $('cop');
  const secs = [...document.querySelectorAll('[data-floor]')];
  const names = { services: 'სერვისი', catalog: 'კატალოგი', interior: 'ინტერიერი', install: 'შახტის ზომა', parts: 'ნაწილები', diagnose: 'დიაგნოსტიკა', care: 'მოვლა', contact: 'კონტაქტი' };
  const html = secs.map(s => `<a href="#${s.id}"><i>${s.dataset.floor}</i>${names[s.id]}</a>`).join('');
  $('floors').innerHTML = cop.innerHTML = html;
  const open = on => { cop.hidden = !on; led.setAttribute('aria-expanded', on); };
  led.onclick = () => open(cop.hidden);
  cop.onclick = e => e.target.closest('a') && open(false);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !cop.hidden) { open(false); led.focus(); } });
  addEventListener('click', e => { if (!cop.hidden && !e.target.closest('#cop,#led')) open(false); });

  let last = scrollY, idle = 0;
  addEventListener('scroll', () => {
    const mid = innerHeight * .45; let f = 8;
    for (const s of secs) if (s.getBoundingClientRect().top < mid) f = s.dataset.floor;
    if (led.lastChild.textContent !== String(f)) led.lastChild.textContent = f;
    led.firstChild.className = scrollY > last ? 'down' : 'up'; last = scrollY;
    clearTimeout(idle); idle = setTimeout(() => { led.firstChild.className = ''; }, 180);
    for (const l of cop.children) l.toggleAttribute('aria-current', l.firstChild.textContent === String(f));
  }, { passive: true });

  /* ლოგო: კაბინა ადის ჩატვირთვისას, მაუსის მიტანისას და ფუტერის გამოჩენისას */
  document.querySelectorAll('.mark').forEach(m => {
    const play = c => { if (!m.classList.contains('go') && !m.classList.contains('trip')) m.classList.add(c); };
    m.addEventListener('animationend', e => { if (e.animationName === 'open' && e.target.matches('.dr')) m.classList.remove('go', 'trip'); });
    m.parentNode.addEventListener('pointerenter', () => play('trip'));
    if (m.closest('footer')) new IntersectionObserver(es => es.forEach(e => e.isIntersecting && play('go')), { threshold: .6 }).observe(m);
  });
}
