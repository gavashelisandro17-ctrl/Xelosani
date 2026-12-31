'use strict';
/* სრული ეკრანი. პარამეტრი ჩართულია: თამაშში შესვლის დაჭერა ეკრანს თავისით ავსებს (ბრაუზერი ამას მხოლოდ დაჭერაზე უშვებს).
   Esc: სადაც ბრაუზერი კლავიშის დაკავებას რთავს ნებას, პაუზას ხსნის; სადაც არა, ეკრანი პატარავდება და პაუზა მაინც იხსნება. */
const Full = {
  t: -1e9, esc: -1e9, own: 0,
  el: () => document.fullscreenElement || document.webkitFullscreenElement || null,
  can: () => !App.home && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
  on() { return App.home || !!this.el() || matchMedia('(display-mode: fullscreen)').matches; },
  async enter() {
    if (this.on()) return true; if (!this.can()) return false; const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
    try { await f.call(d, { navigationUI: 'hide' }); } catch { return false; } try { await navigator.keyboard?.lock?.(['Escape']); } catch { /* ჩარჩოში აკრძალულია */ } return true;
  },
  async leave() { if (!this.el()) return; this.own = 1; try { navigator.keyboard?.unlock?.(); await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch { this.own = 0; } },
  /* თამაშში შესვლა ან დაბრუნება */
  auto() { if (Opt.v.full && !this.on()) this.enter(); },
  /* ღილაკით არჩეული მდგომარეობა დამახსოვრდება */
  async toggle(v = !this.on()) { Opt.set('full', v ? 1 : 0); if (v) await this.enter(); else await this.leave(); this.paint(); },
  /* ვისაც სრული ეკრანი არ აქვს: iPhone-ის ბრაუზერი ან ჩარჩო, რომელიც კრძალავს */
  why() { return /iPhone|iPod/.test(navigator.userAgent) && window === window.top ? 'This browser has no fullscreen. Add the page to your Home Screen and open it from there.' : 'Fullscreen isn’t allowed on this page. Press F11, or open the game in its own tab.'; },
  paint() { const b = UI.el.fs, on = this.on(), n = on ? 'Leave fullscreen' : 'Fullscreen'; b.hidden = !this.can(); b.setAttribute('aria-label', n); b.title = n + ' (Alt+Enter)'; b.firstElementChild.className = 'gl ' + (on ? 'g-small' : 'g-full'); for (const q of document.querySelectorAll('[data-k="full"]')) q.classList.toggle('on', +q.dataset.v === (Opt.v.full ? 1 : 0)); },
  init() {
    const ch = () => {
      this.t = performance.now(); const own = this.own; this.own = 0; Input.clear(); this.paint(); if (this.el() || own || document.hidden) return;
      if (G.mode === 'play' && !UI.menuOn && this.t - this.esc > 300) UI.key('pause');
    }; for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, ch);
    addEventListener('keydown', e => { if (e.altKey && e.key === 'Enter' && !e.repeat) { e.preventDefault(); this.toggle(); } if (e.key === 'Escape') { if (performance.now() - this.t < 300 && !this.el()) e.stopImmediatePropagation(); else this.esc = performance.now(); } }, true); this.paint();
  },
};
