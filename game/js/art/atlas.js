'use strict';
/* ყველა სპრაიტის ერთ ტექსტურაში ჩალაგება */
const SPR = {};                      // სახელი → {x, y, w, h} ან კადრების მასივი
const Art = {
  size: 2048, list: [], bytes: null, u: null, bg: null, mats: null, edges: null,
  add(name, pix, i) { this.list.push({ name, pix, i }); return pix; },
  frames(name, list) { list.forEach((p, i) => this.add(name, p, i)); },
  pack() {
    const S = this.size; this.u = new Uint32Array(S * S); this.bytes = new Uint8Array(this.u.buffer);
    let x = 1, y = 1, row = 0;
    for (const s of [...this.list].sort((a, b) => b.pix.h - a.pix.h || b.pix.w - a.pix.w)) {
      const { w, h } = s.pix;
      if (x + w + 1 > S) { x = 1; y += row + 1; row = 0; }
      if (y + h + 1 > S) throw new Error('The atlas is full: ' + s.name);
      this.put(s.pix, x, y); const r = { x, y, w, h };
      if (s.i === undefined) SPR[s.name] = r; else (SPR[s.name] ??= [])[s.i] = r;
      x += w + 1; row = Math.max(row, h);
    }
    this.used = y + row; this.src = new Map(this.list.map(s => [s.name + (s.i ?? ''), s.pix])); this.list = [];
  },
  /* წინასწარ გამრავლებული ალფა */
  put(p, x, y) {
    const S = this.size;
    for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
      const c = p.d[j * p.w + i], a = c >>> 24;
      this.u[(y + j) * S + x + i] = a === 255 ? c : a === 0 ? 0 : mulc(c, a / 255);
    }
  },
  cut(s) { const o = new Uint32Array(s.w * s.h); for (let j = 0; j < s.h; j++) o.set(this.u.subarray((s.y + j) * this.size + s.x, (s.y + j) * this.size + s.x + s.w), j * s.w); return new Uint8Array(o.buffer); },
};

/* საერთო ფერები: მინანქარი, ხე, ლითონი */
const C = {
  wood: ramp('#3f2527 #67402f #8a5a3a #a87446 #c4925c'), spruce: ramp('#2f2430 #4f3c42 #6d5654 #8a7268 #a89283'),
  gold: ramp('#7a3f16 #b8741f #e8a832 #ffd45c #fff2ae'), iron: ramp('#2c2f45 #4a5070 #737c9c #a3adc8 #d8e0f0'),
  bronze: ramp('#4e2620 #85472a #bb7436 #e2a350 #ffd98c'), bulat: ramp('#1f2740 #3a4a72 #5f7aa8 #97b6d8 #e2f2ff'),
  sky: ramp('#1c3f7c #2f6fc0 #58a4ea #9ad6ff #eafaff'), almuri: ramp('#5e1410 #a82c14 #ea641c #ffac44 #fff0a8'),
  sun: ramp('#a04c10 #e08a1c #ffc23c #ffe67e #fffbe0'), stone: ramp('#33314a #484762 #5e5d7b #757593 #9091ab'),
  clay: ramp('#5e2a2c #8c4236 #b86244 #d98a5c #f0b684'), red: ramp('#4a1228 #7c1d36 #b03048 #da5560 #f59a94'),
  lapis: ramp('#152456 #233f8c #3664c2 #5c95e6 #a5d0ff'), teal: ramp('#0d3f4a #17696e #26988f #58cdb8 #b5f7e2'),
  green: ramp('#173f38 #24644a #37905a #65bd68 #a8e08a'), purple: ramp('#24123c #43246a #6c3f9e #9d6fd0 #d6b4ff'),
  white: ramp('#8c93b4 #b4bcd6 #d6dcec #eef1f9 #ffffff'), bone: ramp('#6a5a5c #9a8a7e #c8baa2 #e6dcc4 #fbf6e6'),
  leather: ramp('#3a2024 #5c3630 #82503e #a9714f #cf9a6c'), dark: ramp('#120d1c #211a30 #352c48 #4f4566 #746a90'),
  skin: ramp('#9a5a48 #c98062 #eaa983 #f8c9a4 #ffe2c6'), wool: ramp('#8a7f8c #b8aeb4 #dcd4d2 #f3eeea #ffffff'),
  fire: ramp('#b42810 #f0641c #ffa63c #ffe07a #fffbe0'), pink: ramp('#6e1f48 #a83a66 #d8637a #f39aa0 #ffd4cc'),
};
const cc = s => hex(s);
const newPix = (w, h, f) => { const p = new Pix(w, h); f(p); return p; };
const oPix = (w, h, f, k) => newPix(w, h, p => { f(p); p.outline(k); });

/* ბორჯღალი: შვიდფრთიანი მზის ნიშანი. lit — რამდენი ფრთაა დაბრუნებული */
const WING = ['#4fc070', '#d9a066', '#3cc7c0', '#a86fe0', '#e8f2ff', '#e8503c', '#ffd24a'].map(hex);
function borjgali(p, cx, cy, R, o = {}) {
  const { n = 7, lit = 7, col, dim = hex('#5a4a5e'), core = C.gold, spin = 1.15, rot = -.3, hole = .3 } = o;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const dx = x + .5 - cx, dy = y + .5 - cy, r = Math.hypot(dx, dy) / R; if (r > 1 || r < hole) continue;
    const a = mod(Math.atan2(dy, dx) - rot - spin * r * 1.1, TAU) / TAU * n, i = Math.floor(a), f = a - i;
    const wd = .62 * (1 - Math.pow(Math.max(0, r - .55) / .45, 2) * .85); if (f > wd) continue;
    let c = i < lit ? (col ? col[i % col.length] : hex('#ffcf4a')) : dim;
    c = f < wd * .3 ? mulc(c, 1.25) : f > wd * .72 ? mulc(c, .68) : c;
    p.set(x, y, c);
  }
  p.ball(cx, cy, R * hole * .95, R * hole * .95, core, { amb: .62 });
  return p;
}
