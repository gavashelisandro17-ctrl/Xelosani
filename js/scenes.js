/* აკავშირებს 3D სცენებს გვერდის ღილაკებთან. WebGL-ის გარეშე გვერდი ჩვეულებრივ მუშაობს. */
{
  const $ = id => document.getElementById(id);
  const boot = async () => {
    try { await Promise.race([document.fonts.load('900 60px "Noto Georgian"', '18'), new Promise(r => setTimeout(r, 1500))]); } catch {}

    try {
      const led = $('led'), keys = $('keys');
      const lift = Lift3D.hero($('lift'), $('stage'), s => {
        led.lastChild.textContent = s.floor;
        led.firstChild.className = s.dir > 0 ? 'up' : s.dir < 0 ? 'down' : '';
        for (const b of keys.children) b.classList.toggle('lit', s.queue.includes(+b.value));
      });
      for (let n = lift.floors; n; n--) {
        const b = document.createElement('button');
        b.type = 'button'; b.value = b.textContent = n; b.ariaLabel = `სართული ${n}`;
        b.onclick = () => lift.call(n);
        keys.append(b);
      }
      $('lift').classList.add('on');
      setTimeout(() => lift.call(5), 500);
    } catch (e) { console.warn('3D ვერ ჩაირთო', e); document.body.classList.add('flat'); }

    try {
      const view = Lift3D.parts($('exploded'), { pick: id => window.pickPart(id, true) });
      window.partsView = view;
      if (window.currentPart) view.select(window.currentPart);
      $('burst').oninput = e => view.explode(+e.target.value);
    } catch (e) { document.body.classList.add('flat'); }
  };
  boot();
}
