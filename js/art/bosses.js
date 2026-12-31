'use strict';
/* ბოსები: დიდი სპრაიტები. ნაწილები (თავი, ფრთა, ხელი, მუხლი) ცალკეა და თამაშში მოძრაობს */
const IK = (x0, y0, x1, y1, a, b, side) => {              // ორმუხლა კიდურის იდაყვი
  let dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || .01; const m = (a + b) * .995;
  if (d > m) { x1 = x0 + dx / d * m; y1 = y0 + dy / d * m; dx = x1 - x0; dy = y1 - y0; d = m; }
  const t = clamp((a * a - b * b + d * d) / (2 * d), -a, a), h = Math.sqrt(Math.max(0, a * a - t * t)) * side;
  return [x0 + dx / d * t - dy / d * h, y0 + dy / d * t + dx / d * h, x1, y1];
};
/* ბეწვი: მოკლე ღეროები სხეულის კიდეზე და შიგნით */
function furry(p, r, dens = .2, seed = 5, len = 3) {
  const src = p.d.slice(), at = (x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h ? src[y * p.w + x] : 0, own = new Set(r);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const c = at(x, y); if (!own.has(c)) continue; const h = hashf(x, y, seed); if (h > dens) continue;
    const i = r.indexOf(c), edge = !(at(x, y + 1) >>> 24) || !(at(x - 1, y) >>> 24) || !(at(x + 1, y) >>> 24), k = h < dens * .45 ? r[Math.max(0, i - 1)] : r[Math.min(r.length - 1, i + 1)];
    for (let q = 0; q < len; q++) { const nx = x + (h * 97 % 1 < .5 ? 0 : -1) * (q >> 1), ny = y + q; if (edge || own.has(at(nx, ny))) p.set(nx, ny, k); }
  }
  return p;
}
const giantLimb = (p, a, b, l1, l2, side, w0, w1, w2, r) => { const [ex, ey, tx, ty] = IK(a[0], a[1], b[0], b[1], l1, l2, side); p.limb(a[0], a[1], ex, ey, w0, w1, r); p.limb(ex, ey, tx, ty, w1, w2, r); return [tx, ty, ex, ey]; };
const darker = (r, k = .66) => r.map(c => mixc(mulc(c, k), INK, .12));

function artBosses(many) {
  /* ---- ოჩოკოჩი: ბეწვიანი ტყის კაცი, მკერდზე ძვლის ნაჯახით ---- */
  const OF = ramp('#2f1416 #5a261c #8a4426 #b86a34 #dc9a56'), OS = ramp('#3a2028 #6a4038 #9a6a50 #c89470');
  const ocho = (p, o) => {
    const W = p.w / 2, gy = p.h - 3, cx = W + (o.x || 0), hip = gy - 22 + (o.crouch || 0), sh = hip - 26 + (o.crouch || 0) * .35, lean = o.lean || 0, sx = cx + lean, bk = darker(OF);
    giantLimb(p, [sx - 13, sh + 5], [cx + o.lb[0], gy + o.lb[1]], 21, 21, 1, 6.4, 5.6, 5, bk); giantLimb(p, [cx - 6, hip], [cx + o.fb[0], gy - 3 + o.fb[1]], 13, 12, -1, 7.4, 5.6, 4.6, bk); p.ball(cx + o.fb[0] + 2, gy - 1.6 + o.fb[1], 6.4, 3.4, darker(OS));
    p.limb(cx, hip - 2, sx + 1, sh + 6, 13, 17, OF); p.ball(sx + 1, sh + 4, 18.5, 13, OF); p.ball(cx + 1, hip - 5, 13.6, 11, OF);
    giantLimb(p, [cx + 6, hip], [cx + o.ff[0], gy - 3 + o.ff[1]], 13, 12, -1, 7.8, 6, 5, OF); p.ball(cx + o.ff[0] + 2.4, gy - 1.6 + o.ff[1], 7, 3.6, OS);
    /* მკერდის ნაჯახი */
    p.poly([[sx + 5, sh + 6], [sx + 20, sh - 1], [sx + 25, sh + 9], [sx + 19, sh + 19], [sx + 6, sh + 14]], C.bone); p.line(sx + 21, sh, sx + 25, sh + 9, C.bone[4]); p.line(sx + 25, sh + 9, sx + 19, sh + 18, C.bone[4]); p.line(sx + 7, sh + 10, sx + 21, sh + 9, C.bone[1]);
    furry(p, OF, .3, 3, 4); furry(p, bk, .2, 4, 3);
    /* თავი */
    const hx = sx + 9 + (o.hx || 0), hy = sh - 7 + (o.hy || 0); p.ball(hx - 2, hy, 11, 10.4, OF); p.ball(hx + 4, hy + 2, 7.4, 6.8, OS); p.poly([[hx + 8, hy], [hx + 14, hy + 4], [hx + 9, hy + 6]], OS); p.line(hx - 1, hy - 3, hx + 10, hy - 1, OF[0]); p.line(hx - 1, hy - 4, hx + 10, hy - 2, OF[1]);
    p.rect(Math.floor(hx + 1), Math.floor(hy - 1), 3, 2, o.eye || hex('#ffe04a')); p.rect(Math.floor(hx + 6), Math.floor(hy - 1), 2, 2, o.eye || hex('#ffe04a')); p.dots(INK, hx + 2, hy, hx + 7, hy);
    if (o.roar) { p.ball(hx + 6, hy + 7.6, 4.4, 3.2, [hex('#4a1020')]); p.dots(C.bone[4], hx + 3, hy + 5, hx + 9, hy + 5, hx + 4, hy + 9, hx + 8, hy + 9); } else { p.line(hx + 3, hy + 6, hx + 10, hy + 6, OS[0]); p.dots(C.bone[4], hx + 4, hy + 5, hx + 9, hy + 5); }
    for (let i = 0; i < 9; i++) p.line(hx - 1 + i, hy + 8 + (i % 2), hx + i * .7, hy + 14 + (i * 7 % 5), OF[1 + i % 3]);
    for (const d of [1, 0]) { let x = hx - 1 - d * 6, y = hy - 8, a = -1.75; for (let i = 0; i < 19; i++) { p.ball(x, y, 3.5 - i * .13, 3.5 - i * .13, i % 4 === 3 ? [C.bone[0], C.bone[1]] : d ? darker(C.bone, .8) : C.bone); x += Math.cos(a) * 1.5; y += Math.sin(a) * 1.5; a -= .1; } }
    const [tx, ty] = giantLimb(p, [sx + 12, sh + 6], [cx + o.la[0], gy + o.la[1]], 21, 21, 1, 7, 6.2, 5.4, OF); furry(p, OF, .12, 8, 3); p.ball(tx, ty, 6.4, 5.4, OS); for (let i = -1; i < 2; i++) p.limb(tx + i * 3.4, ty + 3, tx + i * 4 + 1, ty + 8, 1.2, .5, C.dark);
  };
  const OW = [0, 1, 2, 3].map(i => { const a = i / 4 * TAU, s = Math.sin(a), c = Math.cos(a); return { ff: [8 + s * 12, -Math.max(0, c) * 5], fb: [-8 - s * 12, -Math.max(0, -c) * 5], la: [17 - s * 9, -8], lb: [-20 + s * 9, -9], crouch: Math.abs(c) * 2 }; });
  Art.frames('ocho', [{ ff: [9, 0], fb: [-9, 0], la: [19, -9], lb: [-22, -10] }, ...OW, { ff: [12, 0], fb: [-12, 0], la: [20, -4], lb: [-24, -5], crouch: 9, hy: 3 }, { ff: [6, -4], fb: [-14, 0], la: [32, -58], lb: [-28, -56], roar: 1 }, { ff: [10, 0], fb: [-10, 0], la: [22, -76], lb: [-10, -76], roar: 1, crouch: -2 }, { ff: [14, 0], fb: [-15, 0], la: [36, -28], lb: [-28, -34], lean: 9, crouch: 5, roar: 1 }, { ff: [10, 0], fb: [-9, 0], la: [16, -3], lb: [-21, -4], crouch: 5, hy: 4, hx: 1, eye: hex('#ffffff') }].map(o => { const p = new Pix(96, 92); ocho(p, o); return p.outline(.25); }));

  /* ---- ბაყბაყდევი: სამთავიანი გოლიათი ---- */
  const DS = ramp('#1e2038 #3a3f5e #5d668a #8a94b4 #bcc6da'), DF = ramp('#2a1a24 #4c2e34 #74503e #a07850');
  const devi = (p, o) => {
    const gy = p.h - 3, cx = p.w / 2 + (o.x || 0), hip = gy - 31 + (o.crouch || 0), sh = hip - 34 + (o.crouch || 0) * .3, lean = o.lean || 0, sx = cx + lean, bk = darker(DS);
    giantLimb(p, [sx - 21, sh + 7], [cx + o.lb[0], gy + o.lb[1]], 25, 24, 1, 8, 6.6, 6, bk); p.ball(...giantLimb(p, [sx - 21, sh + 7], [cx + o.lb[0], gy + o.lb[1]], 25, 24, 1, 8, 6.6, 6, bk).slice(0, 2), 7, 6.4, bk);
    giantLimb(p, [cx - 9, hip], [cx + o.fb[0], gy - 5 + o.fb[1]], 17, 16, -1, 9.6, 7.4, 6, bk); p.ball(cx + o.fb[0] + 3, gy - 2.4 + o.fb[1], 8.6, 4.4, bk);
    p.limb(cx, hip - 2, sx, sh + 8, 17, 23, DS); p.ball(sx, sh + 5, 26, 16, DS); p.ball(cx + 1, hip - 9, 20, 15, DS); p.ball(cx + 5, hip - 10, 11, 10, ramp('#4a5278 #7a84a8 #a8b2cc #d4dcea')); p.dots(DS[0], cx + 6, hip - 8, cx + 6, hip - 7);
    p.line(sx - 9, sh + 13, sx + 1, sh + 15, DS[1]); p.line(sx + 5, sh + 15, sx + 16, sh + 13, DS[1]);
    p.poly([[cx - 21, hip - 4], [cx + 21, hip - 4], [cx + 23, hip + 14], [cx + 12, hip + 10], [cx + 4, hip + 17], [cx - 5, hip + 11], [cx - 14, hip + 16], [cx - 24, hip + 9]], DF); furry(p, DF, .35, 7, 4); p.rect(cx - 21, hip - 6, 42, 4, C.leather[1]).rect(cx - 21, hip - 6, 42, 1, C.leather[3]); p.ball(cx + 3, hip - 4, 5, 4.4, C.bone); p.dots(INK, cx + 1, hip - 5, cx + 5, hip - 5, cx + 3, hip - 3);
    giantLimb(p, [cx + 9, hip + 3], [cx + o.ff[0], gy - 5 + o.ff[1]], 15, 15, -1, 9.4, 7.6, 6.4, DS); p.ball(cx + o.ff[0] + 3.4, gy - 2.4 + o.ff[1], 9.4, 4.8, DS); for (let i = 0; i < 3; i++) p.ball(cx + o.ff[0] + 6 + i * 2.6, gy - 1.4 + o.ff[1], 1.6, 1.6, C.bone);
    const S = [sx + 21, sh + 8], H = [cx + o.la[0], gy + o.la[1]], [tx, ty] = IK(...S, ...H, 25, 24, 1).slice(2);
    if (o.club !== undefined) { const a = o.club, q = (d, w) => [tx + Math.cos(a) * d - Math.sin(a) * w, ty + Math.sin(a) * d + Math.cos(a) * w]; p.limb(...q(-12, 0), ...q(16, 0), 2.6, 3.4, C.wood); p.limb(...q(16, 0), ...q(40, 0), 4.6, 9.4, C.wood); for (const [d, w] of [[24, 6], [24, -6], [32, 8], [32, -8], [38, 5], [38, -5], [30, 0]]) { const [x, y] = q(d, w), [x2, y2] = q(d + (w ? 0 : 0), w * 1.7); p.limb(x, y, x2, y2, 2.2, .6, C.iron); } p.limb(...q(15, -5), ...q(15, 5), 1.4, 1.4, C.iron); }
    giantLimb(p, S, H, 25, 24, 1, 8.6, 7.2, 6.6, DS); p.ball(tx, ty, 7.6, 7, DS); for (let i = -1; i < 2; i++) p.line(tx - 3, ty + i * 3, tx + 4, ty + i * 3 + 1, DS[1]);
    for (const [x, y] of [[-14, 8], [15, 6], [-6, 2]]) p.ball(sx + x, sh + y, 2, 1.4, [DS[1]]);
    p.poly([[sx - 23, sh - 4], [sx + 23, sh - 4], [sx + 14, sh + 5], [sx - 13, sh + 5]], DF); furry(p, DF, .2, 9, 3);
  };
  const DW = [0, 1, 2, 3].map(i => { const a = i / 4 * TAU, s = Math.sin(a), c = Math.cos(a); return { ff: [12 + s * 13, -Math.max(0, c) * 6], fb: [-13 - s * 13, -Math.max(0, -c) * 6], la: [32 - s * 5, -36], lb: [-34 + s * 8, -22], club: -1.9 + s * .12, crouch: Math.abs(c) * 2 }; });
  Art.frames('devi', [{ ff: [13, 0], fb: [-14, 0], la: [34, -36], lb: [-35, -22], club: -1.9 }, ...DW, { ff: [16, 0], fb: [-17, 0], la: [10, -100], lb: [-32, -62], club: -2.4, crouch: 2, lean: -4 }, { ff: [22, 0], fb: [-18, 0], la: [40, -17], lb: [-18, -30], club: .12, crouch: 11, lean: 8 }, { ff: [15, 0], fb: [-15, 0], la: [20, -98], lb: [-24, -98], crouch: 1 }].map(o => { const p = new Pix(136, 136); devi(p, o); return p.outline(.25); }));
  const dhead = (k, open, r) => oPix(38, 42, p => {
    const cx = 18, cy = 23; p.limb(18, 34, 18, 42, 7, 8, r); p.ball(cx, cy, 12.6, 12, r); p.ball(cx + 3, cy + 7, 9.6, 6.6, r);
    for (const d of [-1, 1]) p.poly([[cx + d * 11, cy - 3], [cx + d * 17, cy - 7], [cx + d * 12, cy + 4]], r);
    const hair = [ramp('#3a1420 #6e2430 #a83c3c'), ramp('#1c1626 #362c44 #544866'), ramp('#5a4230 #8a6a48 #bc9a68')][k]; for (let i = 0; i < 20; i++) p.limb(cx - 11 + i * 1.15, cy - 7 - Math.sin(i / 19 * Math.PI) * 4, cx - 13 + i * 1.35, cy - 10 - Math.sin(i / 19 * Math.PI) * 7 - i % 3 * 2, 1.7, .7, hair);
    for (let i = 0; i < 9; i++) p.ball(cx + 2 + [0, 0, 1][k] + Math.sin(i * .1) * 3 * (k - 1), cy - 11 - i * 1.15, 3.6 - i * .34, 3.2 - i * .3, i % 3 === 2 ? [C.bone[1]] : C.bone);
    p.line(cx - 7, cy - 4, cx + 1, cy - 2, r[0]).line(cx + 5, cy - 2, cx + 12, cy - 4, r[0]).line(cx - 7, cy - 3, cx + 1, cy - 1, r[0]);
    const e = [hex('#ffd24a'), hex('#ff7a50'), hex('#8af0a8')][k]; p.rect(cx - 5, cy - 1, 4, 3, e).rect(cx + 6, cy - 1, 4, 3, e); p.rect(cx - 3, cy - 1, 1, 3, INK).rect(cx + 8, cy - 1, 1, 3, INK);
    p.ball(cx + 3.4, cy + 4, 3.8, 3, r); p.dots(r[0], cx + 2, cy + 5, cx + 5, cy + 5);
    if (open) { p.ball(cx + 3, cy + 11, 7.4, 5, [hex('#4a1020')]); p.ball(cx + 3, cy + 13.6, 4.4, 2, [C.red[2]]); for (const x of [-3, 0, 4, 8]) p.poly([[cx + x, cy + 7], [cx + x + 3, cy + 7], [cx + x + 1.5, cy + 10]], C.bone[4]); p.poly([[cx - 3, cy + 15], [cx - 1, cy + 9], [cx + 1, cy + 15]], C.bone[4]); p.poly([[cx + 6, cy + 15], [cx + 8, cy + 9], [cx + 10, cy + 15]], C.bone[4]); }
    else { p.line(cx - 4, cy + 10, cx + 11, cy + 10, r[0]); p.poly([[cx - 3, cy + 10], [cx - 1.5, cy + 4], [cx, cy + 10]], C.bone[4]); p.poly([[cx + 7, cy + 10], [cx + 8.5, cy + 4], [cx + 10, cy + 10]], C.bone[4]); }
  }, .25);
  const DH = [DS, ramp('#2a2840 #4a4668 #706c94 #9e9abc #ccc8de'), ramp('#1c2c38 #34505c #587c84 #86aaac #b8d6d0')];
  Art.frames('devi_h', DH.flatMap((r, k) => [dhead(k, 0, r), dhead(k, 1, r)])); Art.add('devi_stump', oPix(22, 14, p => { p.limb(11, 6, 11, 14, 7.4, 8, DS); p.ball(11, 5, 7, 3, C.red); p.ball(11, 5, 3, 1.4, C.bone); }));

  /* ---- კოლხეთის ვეშაპი: წყლის გველი, ყელზე საწმისი ---- */
  const VS = ramp('#0c2c30 #14505077 #1f7a6a #4cb088 #a4e4a8'.replace('77', '')), VB = ramp('#8a6a34 #c49a4c #ecd084 #fff2bc');
  const vhead = open => oPix(74, 58, p => {
    const j = open ? 9 : 1; p.limb(8, 30, 30, 28, 14, 14, VS);
    p.limb(28, 33 + j * .5, 62, 39 + j, 8, 4, VS); p.limb(30, 36 + j * .5, 60, 41 + j, 5, 2.4, VB); if (open) { p.poly([[30, 30], [66, 28], [62, 40 + j], [32, 38 + j * .6]], hex('#5a1428')); p.limb(34, 38, 58, 39, 2.4, 1, C.red); for (const x of [44, 51, 58, 63]) { p.poly([[x, 28], [x + 4, 28], [x + 2, 34]], C.bone[4]); p.poly([[x - 2, 38 + j], [x + 1, 38 + j], [x, 32 + j]], C.bone[4]); } }
    p.limb(26, 25, 66, 25, 11, 5.6, VS); p.ball(66, 23.6, 5, 4.6, VS); p.dots(INK, 68, 22, 69, 22); p.ball(30, 20, 12, 10, VS); if (!open) for (const x of [46, 54, 62]) p.poly([[x, 30], [x + 4, 30], [x + 2, 36]], C.bone[4]);
    p.ball(39, 18.6, 5, 4.2, [VS[0]]); p.ball(39.4, 19, 3.6, 3, C.gold, { amb: .7 }); p.rect(40, 17, 1, 5, INK); p.line(33, 14, 46, 16, VS[4]);
    for (let i = 0; i < 6; i++) p.poly([[26 - i * 5, 12 + i], [19 - i * 5, -1 + i * 2], [31 - i * 5, 13 + i]], i & 1 ? C.gold : C.red); for (const [x, y, d] of [[30, 12, -1], [24, 14, -1]]) p.limb(x, y, x - 13, y - 11, 2.6, .6, C.bone);
    p.limb(64, 28, 60, 44 + j, .9, .5, VB); p.limb(60, 28, 52, 46 + j, .9, .5, VB);
    for (let y = 12; y < 42; y += 4) for (let x = 6; x < 30; x += 5) if (VS.includes(p.get(x + (y & 4 ? 2 : 0), y))) p.dots(VS[3], x + (y & 4 ? 2 : 0), y, x + 1 + (y & 4 ? 2 : 0), y + 1);
  }, .25);
  Art.frames('vesh_h', [vhead(0), vhead(1)]);
  const vseg = (R, fin) => oPix(40, 48, p => {
    const cy = 27; if (fin) p.poly([[8, cy - R + 4], [9, cy - R - 12], [17, cy - R - 4], [23, cy - R - 13], [28, cy - R - 3], [33, cy - R + 4]], C.red);
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = 1; x < 39; x++) {
      const v = (y + .5 - cy) / R; if (Math.abs(v) > Math.sqrt(1 - Math.pow(Math.abs(x - 19.5) / 21, 3))) continue; const row = Math.floor((y + 40) / 4), sx = mod(x + (row & 1) * 4, 8), sy = mod(y, 4), edge = sy === 3 ? 1 : (sx === 0 || sx === 7) && sy > 0 ? 1 : 0;
      p.set(x, y, v > .5 ? p.tone(VB, 1 - (v - .5) * 1.2 - (x % 6 < 1 ? .32 : 0), x, y) : p.tone(VS, .66 - Math.abs(v + .35) * .5 - edge * .2 + (sy === 0 && sx > 1 && sx < 5 ? .16 : 0), x, y));
    }
    if (fin) for (const x of [12, 19, 26]) p.line(x, cy - R + 2, x + 1, cy - R - 7, C.red[0]);
  }, .25);
  Art.frames('vesh_b', [vseg(15, 1), vseg(15, 0), vseg(12.5, 1), vseg(10, 0), vseg(7.5, 1)]);
  Art.add('vesh_f', oPix(46, 50, p => { p.limb(9, 26, 39, 24, 15, 15, C.gold); for (let i = 0; i < 90; i++) { const x = 5 + hashf(i, 1) * 36, y = 10 + hashf(i, 2) * 32; p.ball(x, y, 3, 2.8, C.sun); } }));
  Art.add('vesh_t', oPix(52, 44, p => { p.limb(50, 22, 22, 22, 7, 3, VS); p.poly([[24, 20], [4, 2], [10, 20], [2, 24], [10, 26], [5, 42], [24, 25]], C.red); for (const [x, y] of [[6, 5], [4, 24], [7, 40]]) p.line(23, 22, x, y, C.red[0]); }));

  /* ---- ქაჯთა დედოფალი ---- */
  const QS = ramp('#4a4a86 #7474b8 #a4a4dc #d2d2f6 #ffffff'), QR = ramp('#1a0e30 #341a56 #5a2c86 #8c4cc0 #c48cf0'), QH = ramp('#0c0816 #1a1230 #2e2050 #4a3478');
  const queen = (p, i, a, cast) => {
    const cx = 34, sy = 30, w = Math.sin(a) * 3, bob = Math.cos(a) * 1.2, y0 = sy + bob;
    for (let k = 0; k < 7; k++) p.limb(cx - 4 - k, y0 - 14 + k * 2, cx - 14 - k * 1.7 + Math.sin(a + k * .5) * 3, y0 + 18 + k * 4, 4.6, 1.4, QH);
    if (cast) { p.limb(cx + 6, y0 + 1, cx + 17, y0 - 9, 3, 3.6, QR); p.limb(cx - 6, y0 + 1, cx - 17, y0 - 8, 3, 3.6, darker(QR, .8)); p.limb(cx + 17, y0 - 9, cx + 22, y0 - 15, 1.7, 1.3, QS); p.limb(cx - 17, y0 - 8, cx - 22, y0 - 14, 1.7, 1.3, QS); p.poly([[cx + 12, y0 - 7], [cx + 19, y0 - 9], [cx + 17, y0 + 11]], QR); p.poly([[cx - 12, y0 - 6], [cx - 19, y0 - 8], [cx - 17, y0 + 11]], QR); }
    p.poly([[cx - 6, y0 + 10], [cx + 6, y0 + 10], [cx + 16 + w, 76], [cx + 8 + w * 1.5, 82], [cx + 2 + w, 77], [cx - 5 + w * 1.5, 84], [cx - 10 + w, 77], [cx - 18 + w * 1.4, 80]], QR);
    for (let k = -2; k < 3; k++) p.line(cx + k * 2, y0 + 14, cx + k * 6 + w, 76, k & 1 ? QR[0] : QR[3]);
    p.limb(cx, y0, cx, y0 + 11, 7, 4.8, QR); p.poly([[cx - 4, y0 - 4], [cx + 4, y0 - 4], [cx, y0 + 5]], QS); p.rect(cx - 5, y0 + 10, 11, 2, C.gold[3]); p.ball(cx, y0 + 11, 2, 2, ramp('#c04cff #f0b0ff #ffffff')); p.line(cx - 6, y0 - 4, cx, y0 + 6, C.gold[3]).line(cx + 6, y0 - 4, cx, y0 + 6, C.gold[2]); p.line(cx - 17 + w * 1.2, 77, cx + 15 + w, 74, C.gold[1]);
    if (!cast) { p.limb(cx + 7, y0, cx + 12, y0 + 11, 3, 3.6, QR); p.limb(cx + 12, y0 + 12, cx + 9, y0 + 18, 1.5, 1.3, QS); p.limb(cx - 7, y0, cx - 11, y0 + 12, 3, 3.6, darker(QR, .8)); p.limb(cx - 11, y0 + 12, cx - 8, y0 + 18, 1.5, 1.3, QS); }
    p.limb(cx, y0 - 4, cx + .6, y0 - 9, 2, 2, QS); const hy = y0 - 14; p.ball(cx - 1, hy - .6, 8.4, 8.8, QH); p.ball(cx + 1, hy + .6, 6.4, 7, QS, { amb: .62 }); for (let x = -6; x < 7; x++) { const q = Math.floor(3 - Math.abs(x - 1) * .5); for (let y = 0; y < 4 + (x < -2 ? 4 : x > 5 ? 4 : 0) - (q > 1 ? 1 : 0); y++) p.set(cx + x + 1, hy - 6 + y, QH[1 + (x + y & 1)]); }
    p.rect(cx - 1, hy, 3, 2, hex('#ff50c8')).rect(cx + 4, hy, 3, 2, hex('#ff50c8')); p.dots(hex('#ffe0fa'), cx, hy, cx + 5, hy); p.line(cx - 2, hy - 2, cx + 1, hy - 1, QH[0]).line(cx + 4, hy - 1, cx + 7, hy - 2, QH[0]); p.line(cx + 1, hy + 4, cx + 4, hy + 4, C.red[2]);
    for (let k = 0; k < 7; k++) { const h = 8 + (3 - Math.abs(k - 3)) * 4, x = cx - 6 + k * 2.2; p.poly([[x - 1.6, hy - 4], [x + 1.6, hy - 4], [x + (k - 3) * .9, hy - 5 - h]], k & 1 ? C.dark : ramp('#241540 #4a2a80 #8a5cd0 #d0a8ff')); } p.rect(cx - 7, hy - 5, 16, 2, C.gold[3]); p.ball(cx + 1, hy - 5, 2, 2, ramp('#c02880 #ff70c0 #ffe0f4'));
  };
  many('queen', 72, 88, 4, (p, i, a) => queen(p, i, a, 0), .25); many('queen_c', 72, 88, 4, (p, i, a) => queen(p, i, a, 1), .25);

  /* ---- ფასკუნჯი: მფრინავი გოლიათი ---- */
  const PF = ramp('#5a2c1c #96542a #cc8a3c #f0c068 #fff0b8'), PW = ramp('#2c3a78 #4a68b8 #7c9ee4 #b8d2ff #f2f8ff');
  const pask = (p, o) => {
    for (let k = 0; k < 6; k++) p.limb(38, 48, 4 + k * 2.6, 34 + k * 7 + (o.tail || 0), 4, 1.8, k & 1 ? PW : PF);
    for (const [x, d] of [[50, 0], [62, 3]]) { p.limb(x, 58, x + 2 + (o.claw ? 10 : -4), 70 + d + (o.claw ? 4 : 0), 4.4, 2.6, PF); const fx = x + 2 + (o.claw ? 10 : -4), fy = 71 + d + (o.claw ? 4 : 0); for (const a of [-.7, .1, .9]) p.limb(fx, fy, fx + Math.cos(a + .9) * 9, fy + Math.sin(a + .9) * 7, 1.9, .5, C.dark); }
    p.limb(42, 50, 74, 42, 14, 15, PF); p.ball(70, 44, 16, 15, PF); p.ball(74, 48, 11, 11, C.white); for (let i = 0; i < 70; i++) { const x = 34 + hashf(i, 1) * 50, y = 34 + hashf(i, 2) * 28, c = p.get(x, y); if (c >>> 24) { p.line(x, y, x - 2, y + 2, mulc(c, .8)); p.set(x + 1, y, mulc(c, 1.15)); } }
    const hx = 90 + (o.hx || 0), hy = 25 + (o.hy || 0); p.limb(76, 38, hx - 3, hy + 3, 11, 8, C.white); for (let i = 0; i < 18; i++) p.limb(76 + hashf(i, 4) * 14 - 3, 24 + hashf(i, 5) * 18, 72 + hashf(i, 4) * 12 - 6, 30 + hashf(i, 5) * 20, 2, .7, i % 3 ? C.white : PF);
    p.ball(hx, hy, 11, 9.6, C.white); for (let i = 0; i < 5; i++) p.limb(hx - 4 - i, hy - 6 + i, hx - 17 - i * 2, hy - 15 + i * 5, 2.4, .8, i & 1 ? PW : PF);
    p.poly([[hx + 6, hy - 6], [hx + 17, hy - 3], [hx + 22, hy + 7], [hx + 17, hy + 5], [hx + 8, hy + 5]], C.gold); if (o.open) p.poly([[hx + 7, hy + 7], [hx + 17, hy + 12], [hx + 7, hy + 12]], C.gold); else p.line(hx + 7, hy + 4, hx + 18, hy + 5, C.gold[0]);
    p.line(hx, hy - 4, hx + 9, hy - 2, PF[0]).line(hx, hy - 5, hx + 9, hy - 3, PF[1]); p.rect(hx + 3, hy - 2, 4, 3, hex('#ff8a2a')).rect(hx + 5, hy - 2, 1, 3, INK);
  };
  Art.frames('pask', [{}, { open: 1, hx: 2, hy: -1 }, { claw: 1, hx: 3, hy: 6, tail: -8, open: 1 }].map(o => { const p = new Pix(118, 92); pask(p, o); return p.outline(.25); }));
  many('pask_w', 110, 120, 6, (p, i, a) => {
    const t = Math.sin(a), e = -.35 - t * .95, ox = 94, oy = 60, ex = ox - Math.cos(e) * 34, ey = oy + Math.sin(e) * 34, e2 = e * .55 + .1 - Math.cos(a) * .35, tx = ex - Math.cos(e2) * 40, ty = ey + Math.sin(e2) * 40;
    for (let k = 0; k < 15; k++) { const u = k / 14, bx = u < .5 ? lerp(ox, ex, u * 2) : lerp(ex, tx, u * 2 - 1), by = u < .5 ? lerp(oy, ey, u * 2) : lerp(ey, ty, u * 2 - 1), an = lerp(1.45, e2 < 0 ? 2.7 : 3.05, u * u) - e * .16, L = 24 + u * 20; p.limb(bx, by, bx + Math.cos(an) * L, by + Math.sin(an) * L, 4.4, 2, k & 1 ? PW : PW.map(c => mulc(c, .88))); }
    for (let k = 0; k < 12; k++) { const u = k / 11, bx = u < .5 ? lerp(ox, ex, u * 2) : lerp(ex, tx, u * 2 - 1), by = u < .5 ? lerp(oy, ey, u * 2) : lerp(ey, ty, u * 2 - 1), an = lerp(1.4, 2.6, u); p.limb(bx, by, bx + Math.cos(an) * (15 + u * 6), by + Math.sin(an) * (15 + u * 6), 3.8, 1.8, k & 1 ? C.white : PF); }
    p.limb(ox, oy, ex, ey, 7, 5.6, PF); p.limb(ex, ey, tx, ty, 5.6, 2.4, PF);
  }, .25);

  /* ---- როკაპი: მიჯაჭვული დედაბერი ---- */
  const RS = ramp('#26302c #445448 #6c8062 #9cae7e #d0d8a4'), RR = ramp('#1c0f1a #3a1c2c #5e2c3c #8a4450');
  const rok = open => oPix(120, 128, p => {
    const cx = 58, hy = 42; for (let i = 0; i < 26; i++) { const a = -2.9 + i / 25 * 2.7, L = 32 + hashf(i, 3) * 16; p.limb(cx + Math.cos(a) * 14, hy + Math.sin(a) * 12, cx + Math.cos(a) * L + (i % 3 - 1) * 4, hy + Math.sin(a) * L * .8 + 12 + hashf(i, 5) * 20, 5.4, 1, i & 1 ? C.wool : darker(C.wool, .8)); }
    p.poly([[cx - 26, 72], [cx + 26, 72], [cx + 42, 127], [cx + 24, 118], [cx + 12, 127], [cx - 4, 117], [cx - 20, 127], [cx - 42, 121]], RR); p.limb(cx - 2, 78, cx + 2, 104, 21, 16, RR); p.limb(cx - 26, 80, cx + 26, 80, 10, 10, RR); p.grain(.07, 5, c => RR.includes(c)); p.limb(cx, 56, cx, 74, 8, 10, RS); for (let i = 0; i < 9; i++) p.ball(cx - 14 + i * 3.5, 76 + Math.sin(i / 8 * Math.PI) * 7, 2.4, 2.4, i & 1 ? C.bone : C.red);
    for (const [y, d] of [[90, 1], [104, -1]]) for (let i = 0; i < 13; i++) p.ball(cx - 30 + i * 5, y + d * (i - 6) * 1.1, 3.2, 2.3, i & 1 ? C.iron : [C.iron[1], C.iron[2]]);
    p.ball(cx, hy, 20, 21, RS); p.ball(cx + 5, hy + 12, 14, 10, RS); p.limb(cx + 8, hy - 1, cx + 24, hy + 8, 5, 3, RS); p.ball(cx + 22, hy + 8, 2.4, 2, [RS[4]]); p.ball(cx + 12, hy + 5, 1.8, 1.6, RR);
    p.line(cx - 12, hy - 9, cx + 1, hy - 4, RS[0]).line(cx - 12, hy - 10, cx + 1, hy - 5, RS[0]).line(cx + 6, hy - 4, cx + 17, hy - 9, RS[0]); p.ball(cx - 6, hy - 1, 5.4, 4.4, [RS[0]]); p.ball(cx + 12, hy - 1, 4.4, 4, [RS[0]]); p.ball(cx - 5.6, hy - 1, 3.6, 3, C.fire, { amb: .75 }); p.ball(cx + 12.4, hy - 1, 3, 2.8, C.fire, { amb: .75 }); p.rect(cx - 5, hy - 3, 1, 4, INK).rect(cx + 13, hy - 3, 1, 4, INK);
    if (open) { p.ball(cx + 4, hy + 17, 12, 8.4, [hex('#3a0c18')]); p.ball(cx + 4, hy + 21, 7, 3, C.red); for (const x of [-5, 1, 7, 12]) p.poly([[cx + x, hy + 10], [cx + x + 4, hy + 10], [cx + x + 2, hy + 17]], C.iron[4]); for (const x of [-4, 3, 9]) p.poly([[cx + x, hy + 25], [cx + x + 4, hy + 25], [cx + x + 2, hy + 18]], C.iron[3]); } else { p.line(cx - 7, hy + 15, cx + 16, hy + 14, RS[0]).line(cx - 7, hy + 16, cx + 16, hy + 15, INK); p.poly([[cx - 4, hy + 16], [cx, hy + 16], [cx - 2, hy + 23]], C.iron[4]); p.poly([[cx + 9, hy + 15], [cx + 13, hy + 15], [cx + 11, hy + 8]], C.iron[4]); }
    for (const [x, y] of [[-12, 6], [-8, 11], [15, 12]]) p.line(cx + x, hy + y, cx + x + 4, hy + y + 1, RS[1]); for (let i = 0; i < 10; i++) p.limb(cx - 16 + i * 3.4, hy - 15 - Math.sin(i / 9 * Math.PI) * 5, cx - 22 + i * 4, hy - 6 + Math.abs(i - 5) * 2 - 8, 3.4, 1, i & 1 ? C.wool : darker(C.wool, .85));
  }, .25);
  Art.frames('rok', [rok(0), rok(1)]);
  Art.frames('rok_h', [
    oPix(60, 56, p => { p.limb(30, 54, 30, 40, 8, 9, RS); p.ball(30, 32, 13, 12, RS); for (const [a, l] of [[-2.7, 20], [-2.05, 26], [-1.55, 28], [-1.05, 25], [-.35, 19]]) { const x = 30 + Math.cos(a) * 12, y = 32 + Math.sin(a) * 10, x2 = 30 + Math.cos(a) * l, y2 = 32 + Math.sin(a) * l; p.limb(x, y, x2, y2, 4.2, 3, RS); p.limb(x2, y2, 30 + Math.cos(a) * (l + 8), 32 + Math.sin(a) * (l + 8), 2.4, .5, C.dark); } p.ball(30, 47, 11, 4, C.iron); p.ball(30, 47, 8, 2.4, [C.iron[1]]); }, .25),
    oPix(60, 56, p => { p.limb(30, 4, 30, 16, 8, 9, RS); p.ball(30, 30, 16, 14, RS); for (let i = 0; i < 4; i++) { p.limb(17 + i * 8.4, 32, 18 + i * 8, 42, 4.8, 4.4, RS); p.line(13 + i * 8.6, 26, 14 + i * 8.6, 42, RS[0]); } p.limb(45, 24, 40, 36, 4.4, 3.6, RS); p.ball(30, 11, 11, 4, C.iron); p.ball(30, 11, 8, 2.4, [C.iron[1]]); }, .25)]);
  Art.frames('link', [oPix(14, 10, p => { p.ball(7, 5, 6, 4, C.iron); p.ball(7, 5, 3, 1.4, [0]); }), oPix(14, 6, p => p.limb(3, 3, 11, 3, 1.8, 1.8, C.iron))]);

  /* ---- გველეშაპი: მზის მყლაპავი ---- */
  const GS = ramp('#14101e #2c1c38 #4a2a50 #743c5c #a85a60'), GB = ramp('#5a1c1c #a03c20 #e07c30 #ffc060 #fff0b0');
  const ghead = (open, k) => oPix(92, 72, p => {
    const j = open ? 12 : 1, r = [GS, ramp('#141a2e #1f2f50 #2f4c74 #4a7494 #84acb4'), ramp('#1a1420 #3a1f2a #64303a #964a44 #cc7c54')][k];
    for (let i = 0; i < 4; i++) p.limb(30 - i * 5, 18 + i * 7, 6 - i * 2, 4 + i * 12, 3.6, .7, i ? C.bone : C.dark); p.limb(6, 38, 34, 36, 17, 17, r);
    p.limb(32, 42 + j * .5, 74, 50 + j, 9.6, 4.6, r); if (open) { p.poly([[34, 38], [82, 34], [76, 50 + j], [36, 48 + j * .6]], hex('#5a1020')); p.limb(40, 48, 70, 49, 3, 1.4, C.red); for (const x of [50, 58, 66, 74]) { p.poly([[x, 34], [x + 5, 34], [x + 2.4, 43]], C.bone[4]); p.poly([[x - 2, 48 + j], [x + 2, 48 + j], [x, 40 + j]], C.bone[4]); } }
    p.limb(32, 31, 80, 31, 13, 6.4, r); p.ball(81, 29, 6, 5.4, r); p.dots(C.fire[2], 83, 27, 84, 27); p.ball(38, 25, 15, 12, r); if (!open) for (const x of [52, 61, 70, 78]) p.poly([[x, 37], [x + 5, 37], [x + 2.4, 45]], C.bone[4]);
    p.ball(48, 23, 6.6, 5, [INK]); const e = [C.fire, C.sky, C.green][k]; p.ball(48.4, 23.4, 5, 3.6, e, { amb: .78 }); p.rect(49, 20, 1, 7, INK); p.line(38, 16, 56, 20, r[4]).line(38, 17, 56, 21, r[0]);
    for (let i = 0; i < 6; i++) p.poly([[40 + i * 7, 21 + i], [36 + i * 7, 13 + i * 1.6], [45 + i * 7, 22 + i]], r[1]); for (const d of [0, 1]) for (let i = 0; i < 16; i++) p.ball(34 - d * 6 - i * 1.9, 16 - i * .9 + d * 3 - Math.sin(i / 15 * 2.4) * 5, 3.6 - i * .2, 3.4 - i * .2, i % 4 === 3 ? [C.bone[1]] : C.bone);
    for (let y = 22; y < 56; y += 5) for (let x = 8; x < 34; x += 6) if (r.includes(p.get(x + (y % 10 < 5 ? 3 : 0), y))) p.limb(x + (y % 10 < 5 ? 3 : 0), y, x + 2 + (y % 10 < 5 ? 3 : 0), y + 1, 1.3, .8, [r[3]]);
  }, .25);
  Art.frames('gvel_h', [0, 1, 2].flatMap(k => [ghead(0, k), ghead(1, k)]));
  Art.frames('gvel_n', [16, 14, 12].map(R => oPix(R * 2 + 6, R * 2 + 12, p => { const c = R + 3, cy = R + 9; p.poly([[c - 6, cy - R + 2], [c - 3, cy - R - 8], [c + 7, cy - R + 2]], C.bone); for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(c - R); x <= c + R; x++) { const u = (x + .5 - c) / R, v = (y + .5 - cy) / R; if (u * u + v * v > 1) continue; p.set(x, y, v > .38 ? p.tone(GB, .95 - v * .5 - Math.abs(u) * .2, x, y) : p.tone(GS, .74 - v * .42 - Math.abs(u) * .15 + ((x + (y >> 2 & 1) * 3) % 6 < 2 && (y & 3) < 2 ? .2 : 0), x, y)); } }, .25)));
  Art.frames('gvel_b', [0, 1].map(k => oPix(220, 170, p => {
    const lx = 40; for (let i = 0; i < 20; i++) p.limb(70 - i * 3.4, 128 + Math.sin(i * .3) * 9, 66 - i * 3.4, 129 + Math.sin(i * .3 + .3) * 9, 20 - i * .85, 19 - i * .85, GS);
    for (const [x, r] of [[78, darker(GS)], [146, darker(GS)]]) { p.limb(x, 112, x - 8, 146, 18, 11, r); p.limb(x - 8, 146, x + 4, 162, 10, 8, r); p.ball(x + 8, 164, 13, 6, r); }
    p.limb(78, 98, 146, 86, 44, 48, GS); p.ball(148, 84, 46, 44, GS); p.ball(128, 104, 48, 42, GB, { amb: .56 }); for (let y = 66; y < 150; y += 9) for (let x = 78; x < 178; x++) { const c = p.get(x, y); if (GB.includes(c)) { p.set(x, y, mulc(c, .72)); p.set(x, y + 1, mulc(p.get(x, y + 1), 1.1)); } }
    for (const [x, d] of [[92, 0], [162, 4]]) { p.limb(x, 112, x - 4 + d, 144, 19, 12, GS); p.limb(x - 4 + d, 144, x + 6 + d, 161, 11, 9, GS); p.ball(x + 12 + d, 163, 15, 6.6, GS); for (let i = 0; i < 4; i++) p.limb(x + 4 + d + i * 6, 163, x + 8 + d + i * 6.4, 168, 2.6, .8, C.bone); }
    for (let i = 0; i < 9; i++) p.poly([[44 + i * 15, 62 - Math.sin(i / 8 * 2.4) * 18 + (i < 3 ? (3 - i) * 14 : 0)], [48 + i * 15, 38 - Math.sin(i / 8 * 2.4) * 20 + (i < 3 ? (3 - i) * 14 : 0)], [60 + i * 15, 62 - Math.sin(i / 8 * 2.4) * 18 + (i < 3 ? (3 - i) * 12 : 0)]], C.bone);
    for (let y = 44; y < 130; y += 6) for (let x = 44; x < 196; x += 9) { const X = x + (y / 6 & 1 ? 4 : 0); if (GS.includes(p.get(X, y))) p.limb(X, y, X + 3, y + 1.4, 1.8, 1, [GS[k ? 4 : 3]]); }
  }, .25)));
  many('gvel_w', 156, 208, 4, (p, i, a) => {
    const t = Math.sin(a), ox = 146, oy = 146, e = 1.05 + t * .55, ex = ox - Math.cos(e) * 58, ey = oy - Math.sin(e) * 58, tips = [0, 1, 2, 3].map(k => { const q = e + .55 - k * .52 - t * .1, L = 74 - k * 5; return [ex - Math.cos(q) * L, ey - Math.sin(q) * L + k * 10]; });
    const mem = ramp('#2c0c1c #5a1826 #8c2c2c #c0503a'); for (let k = 0; k < 3; k++) p.poly([[ex, ey], tips[k], [lerp(tips[k][0], tips[k + 1][0], .5) + 9, lerp(tips[k][1], tips[k + 1][1], .5) + 2], tips[k + 1]], mem); p.poly([[ex, ey], tips[3], [lerp(tips[3][0], ox, .5), lerp(tips[3][1], oy, .5) - 2], [ox, oy]], mem);
    for (const q of tips) p.limb(ex, ey, q[0], q[1], 3, 1, GS); p.limb(ox, oy, ex, ey, 8, 5, GS); p.limb(ex, ey, ex + 2, ey - 12, 2.6, .6, C.bone);
  }, .25);
  Art.add('sunball', newPix(64, 64, p => { p.ball(32, 32, 17, 17, C.sun, { amb: .8 }); borjgali(p, 32, 32, 30, { col: [hex('#ffd24a')], core: C.sun, hole: .42 }); }));
}
