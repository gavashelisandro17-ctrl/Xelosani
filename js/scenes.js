/* დაშლილი 3D ხედი იტვირთება მხოლოდ მაშინ, როცა მომხმარებელი „სად დგას“-ს დააჭერს. */
{
  const $ = id => document.getElementById(id);
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  let ready;
  const show = async on => {
    $('v3').setAttribute('aria-pressed', on); $('v2').setAttribute('aria-pressed', !on);
    $('view').classList.toggle('deep', on);
    if (!on) return;
    ready ||= (async () => {
      await load('vendor/three.min.js'); await load('js/lift3d.js');
      const v = Lift3D.parts($('exploded'), { pick: id => window.pickPart(id, true) });
      $('burst').oninput = e => v.explode(+e.target.value);
      return v;
    })();
    try { window.partsView = await ready; window.partsView.select(window.currentPart); }
    catch (e) { console.warn('3D ვერ ჩაირთო', e); $('v3').hidden = true; show(false); }
  };
  $('v3').onclick = () => show(true);
  $('v2').onclick = () => show(false);
}
