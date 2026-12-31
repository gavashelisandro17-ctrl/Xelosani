'use strict';
/* განათება: წყაროები ბადეზე და ოთხმხრივი გავრცელება. შედეგი რენდერერის ტექსტურაში იწერება */
class Light {
  constructor() { this.dyn = []; this.dyd = []; this.cur = this.dyn; this.n = 0; this.min = 0; }
  /* მოძრავი წყარო პიქსელებში. dyn: ნაბიჯის დროს დამატებული, dyd: ხატვისას */
  add(x, y, r, g, b) { this.cur.push(x, y, r, g, b); }
  alloc(n) { this.n = n; for (const k of ['r', 'g', 'b', 'a']) this[k] = new Float32Array(n); this.s = new Uint8Array(n); }
  /* sky: [r,g,b] დღის სინათლე; under: ქვესკნელის ფონი */
  run(w, R, sky, o = {}) {
    const lw = R.lw, lh = R.lh, n = lw * lh; if (this.n !== n) this.alloc(n);
    const { r, g, b, a, s } = this, W = w.w, H = w.h, ox = Math.floor(R.cam.x / 16) - LM, oy = Math.floor(R.cam.y / 16) - LM; R.lx = ox; R.ly = oy;
    const { tile, wall, liq, flag, surf } = w, m = this.min + (o.night ? .16 : 0), under = w.meta.under + 8, fl = 1 + Math.sin(R.time * 9) * .025 + Math.sin(R.time * 23) * .02;
    for (let y = 0; y < lh; y++) {
      const ty = y + oy; for (let x = 0; x < lw; x++) {
        const k = y * lw + x, tx = clamp(x + ox, 0, W - 1), i = clamp(ty, 0, H - 1) * W + tx, t = ty < 0 ? 0 : tile[i], wl = ty < 0 ? 0 : wall[i], sol = OPAQUE[t], d = TILES[t]; let R0 = m, G0 = m, B0 = m * 1.15;
        s[k] = SOLID[t] && OPAQUE[t] ? 1 : 0; a[k] = sol ? .66 : liq[i] > 60 ? (flag[i] & 1 ? .9 : .84) : .925;
        if (!sol && (!wl || WCLEAR[wl])) { if (ty < surf[tx] + 10) { R0 = Math.max(R0, sky[0]); G0 = Math.max(G0, sky[1]); B0 = Math.max(B0, sky[2]); } else if (ty > under) { R0 = Math.max(R0, .3); G0 = Math.max(G0, .1); B0 = Math.max(B0, .075); } else { R0 = Math.max(R0, .035); G0 = Math.max(G0, .035); B0 = Math.max(B0, .055); } }
        if (d.light) { const L = d.light, f = d.flame ? fl : 1; if (L[0] * f > R0) R0 = L[0] * f; if (L[1] * f > G0) G0 = L[1] * f; if (L[2] * f > B0) B0 = L[2] * f; }
        if (liq[i] > 20 && flag[i] & 1) { R0 = Math.max(R0, .95); G0 = Math.max(G0, .42); B0 = Math.max(B0, .12); }
        r[k] = R0; g[k] = G0; b[k] = B0;
      }
    }
    for (const D of [this.dyn, this.dyd]) for (let q = 0; q < D.length; q += 5) {
      const fx = D[q] / 16 - .5 - ox, fy = D[q + 1] / 16 - .5 - oy, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = x0 + i, y = y0 + j; if (x < 0 || y < 0 || x >= lw || y >= lh) continue; const c = .86 + .14 * (i ? u : 1 - u) * (j ? v : 1 - v) * 2, p = (i ? u : 1 - u) * (j ? v : 1 - v), e = Math.min(1, .55 + p * .9) * c, k = y * lw + x; if (D[q + 2] * e > r[k]) r[k] = D[q + 2] * e; if (D[q + 3] * e > g[k]) g[k] = D[q + 3] * e; if (D[q + 4] * e > b[k]) b[k] = D[q + 4] * e; }
    } this.dyd.length = 0;
    for (let it = 0; it < 2; it++) for (const c of [r, g, b]) {
      const w1 = c === r ? -.012 : c === b ? .012 : 0;
      for (let y = 0; y < lh; y++) { let v = 0; for (let k = y * lw, e = k + lw; k < e; k++) { v *= a[k] === .84 ? .84 + w1 * 3 : a[k]; if (c[k] > v) v = c[k]; else c[k] = v; } v = 0; for (let k = y * lw + lw - 1, e = y * lw; k >= e; k--) { v *= a[k] === .84 ? .84 + w1 * 3 : a[k]; if (c[k] > v) v = c[k]; else c[k] = v; } }
      for (let x = 0; x < lw; x++) { let v = 0; for (let k = x; k < n; k += lw) { v *= a[k] === .84 ? .84 + w1 * 3 : a[k]; if (c[k] > v) v = c[k]; else c[k] = v; } v = 0; for (let k = n - lw + x; k >= 0; k -= lw) { v *= a[k] === .84 ? .84 + w1 * 3 : a[k]; if (c[k] > v) v = c[k]; else c[k] = v; } }
    }
    const L = R.light; for (let k = 0, p = 0; k < n; k++, p += 4) { L[p] = Math.sqrt(Math.min(2, r[k]) * .5) * 255; L[p + 1] = Math.sqrt(Math.min(2, g[k]) * .5) * 255; L[p + 2] = Math.sqrt(Math.min(2, b[k]) * .5) * 255; L[p + 3] = s[k] ? 255 : 0; }
  }
  /* სინათლის სიძლიერე ბლოკზე: მტრების გაჩენა და რუკა */
  at(R, tx, ty) { const x = tx - R.lx, y = ty - R.ly; if (x < 0 || y < 0 || x >= R.lw || y >= R.lh) return 0; const k = y * R.lw + x; return Math.max(this.r[k], this.g[k], this.b[k]); }
  /* რუკაზე აღმოჩენილი ადგილები */
  reveal(w, R) {
    const x0 = Math.max(0, R.lx + LM - 1), y0 = Math.max(0, R.ly + LM - 1), x1 = Math.min(w.w - 1, R.lx + R.lw - LM), y1 = Math.min(w.h - 1, R.ly + R.lh - LM);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (y - R.ly) * R.lw + x - R.lx, v = Math.min(255, Math.max(this.r[k], this.g[k], this.b[k]) * 330), i = y * w.w + x; if (v > w.seen[i] + 12) { w.seen[i] = v; w.mapDirty.add((y / CH | 0) * w.cw + (x / CH | 0)); } }
  }
}
