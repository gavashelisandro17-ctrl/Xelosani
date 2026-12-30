'use strict';
/* პიქსელ-არტის „ფუნჯი“: ყველა გამოსახულება კოდით იხატება, გარე სურათები არ გამოიყენება. */

const rgb = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const hex = s => {
  if (typeof s === 'number') return s;
  let h = s.slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h.slice(0, 6), 16), a = h.length > 6 ? parseInt(h.slice(6), 16) : 255;
  return rgb(n >> 16, n >> 8 & 255, n & 255, a);
};
const mixc = (a, b, t) => {
  const f = s => Math.round(lerp(a >>> s & 255, b >>> s & 255, t));
  return (f(24) << 24 | f(16) << 16 | f(8) << 8 | f(0)) >>> 0;
};
const mulc = (c, k) => {
  const f = s => clamp(Math.round((c >>> s & 255) * k), 0, 255);
  return ((c & 0xff000000) | f(16) << 16 | f(8) << 8 | f(0)) >>> 0;
};
const cssc = c => `rgba(${c & 255},${c >>> 8 & 255},${c >>> 16 & 255},${(c >>> 24) / 255})`;
const ramp = s => s.split(' ').map(hex);           // მუქიდან ღიისკენ
const INK = hex('#1b1226');                        // კონტური: მუქი ბადრიჯნისფერი, არა შავი
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - .47);

class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  set(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; return this; }
  get(x, y) { x = Math.floor(x); y = Math.floor(y); return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  dots(c, ...xy) { for (let i = 0; i < xy.length; i += 2) this.set(xy[i], xy[i + 1], c); return this; }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.set(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), c);
    return this;
  }
  /* ტონი განათების მიხედვით: შუქი ზემოდან-მარცხნიდან */
  tone(r, k, x, y, dither = .5) {
    const t = clamp(k, 0, .999) * r.length + BAYER[(y & 3) * 4 + (x & 3)] * dither;
    return r[clamp(Math.floor(t), 0, r.length - 1)];
  }
  ball(cx, cy, rx, ry, r, o = {}) {
    const { lx = -.45, ly = -.75, amb = .5, dif = .52, dither = .5, clip } = o;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry, q = nx * nx + ny * ny;
      if (q > 1 || (clip && !clip(x, y))) continue;
      const nz = Math.sqrt(1 - q);
      this.set(x, y, this.tone(r, amb + dif * (nx * lx + ny * ly + nz * .35), x, y, dither));
    }
    return this;
  }
  /* კიდური: ცვლადი სისქის კაფსულა ცილინდრული ჩრდილით */
  limb(x0, y0, x1, y1, r0, r1, r, o = {}) {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1e-6, m = Math.max(r0, r1) + 1, len = Math.sqrt(L);
    for (let y = Math.floor(Math.min(y0, y1) - m); y <= Math.max(y0, y1) + m; y++)
      for (let x = Math.floor(Math.min(x0, x1) - m); x <= Math.max(x0, x1) + m; x++) {
        const px = x + .5 - x0, py = y + .5 - y0, t = clamp((px * dx + py * dy) / L, 0, 1);
        const qx = px - dx * t, qy = py - dy * t, rr = lerp(r0, r1, t), q = Math.hypot(qx, qy);
        if (q > rr) continue;
        const k = .5 + .42 * (-(qx * .5 + qy * .8) / rr) + (o.bias ?? 0);
        this.set(x, y, this.tone(r, len < .01 ? .6 : k, x, y, o.dither ?? .4));
      }
    return this;
  }
  poly(pts, c) {
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const span = Math.max(1, y1 - y0);
    for (let y = Math.floor(y0); y <= y1; y++) {
      const xs = [], yc = y + .5;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) {
        if (Array.isArray(c)) {
          const u = (x - xs[i]) / Math.max(1, xs[i + 1] - xs[i]);
          this.set(x, y, this.tone(c, .85 - .35 * (y - y0) / span - .35 * u, x, y));
        } else this.set(x, y, c);
      }
    }
    return this;
  }
  /* ასოებით დახატული სპრაიტი: pal = {სიმბოლო: ფერი} */
  art(x, y, rows, pal, flip = false) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = pal[row[i]]; if (c !== undefined) this.set(x + (flip ? row.length - 1 - i : i), y + j, typeof c === 'string' ? hex(c) : c); } });
    return this;
  }
  /* კონტური: თითოეული კიდე მეზობელი ფერის ჩამუქებული ვერსიაა */
  outline(k = .32, base = INK) {
    const src = this.d.slice(), { w, h } = this;
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? src[y * w + x] : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[y * w + x] >>> 24) continue;
      const n = at(x, y + 1) || at(x + 1, y) || at(x - 1, y) || at(x, y - 1);
      if (n >>> 24 > 200) this.d[y * w + x] = mixc(base, n | 0xff000000, k) | 0xff000000;
    }
    return this;
  }
  /* შიდა ხმაური: ბეწვი, ხე, ქვა */
  grain(amount, seed = 1, only) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.get(x, y); if (!(c >>> 24) || (only && !only(c, x, y))) continue;
      const v = hashf(x, y, seed);
      if (v < amount) this.set(x, y, mulc(c, .82)); else if (v > 1 - amount * .7) this.set(x, y, mulc(c, 1.16));
    }
    return this;
  }
  map(f) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.d[y * this.w + x]; if (c >>> 24) this.d[y * this.w + x] = f(c, x, y); } return this; }
  blit(s, ox = 0, oy = 0, flip = false) {
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = s.d[y * s.w + x]; if (c >>> 24) this.set(ox + (flip ? s.w - 1 - x : x), oy + y, c); }
    return this;
  }
  flip() { const o = new Pix(this.w, this.h); return o.blit(this, 0, 0, true); }
  clone() { const o = new Pix(this.w, this.h); o.d.set(this.d); return o; }
  bytes() { return new Uint8Array(this.d.buffer); }
  canvas() {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer.slice(0)), this.w, this.h), 0, 0);
    return c;
  }
}
