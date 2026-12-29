/* The small parts that make a model look machined: screws, seams, stampings, checkering, knurling, sling loops.
   Flat marks are quads a hair above the surface and cost two triangles a stroke. d is always the full
   thickness of the part they sit on; marks go on both sides, and lettering reads the right way round on each. */
var Trim = (() => {
  const T = THREE, LIFT = 0.007, { polar } = Kit;
  const mesh = l => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l, 3)); return g; };
  /* Flat triangles facing the viewer, whichever way their corners run. */
  const flat = (m, slot, tris) => { const l = []; for (const [a, b, c] of tris) { const s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(s) < 1e-9) continue; for (const p of s > 0 ? [a, b, c] : [a, c, b]) l.push(p[0], p[1], 0); } if (l.length) m.add(slot, mesh(l)); };
  const points = o => typeof o === 'string' ? Kit.shape(o).getPoints(6).map(p => [p.x, p.y]) : o;

  /* A stroke of width w through points, with mitred corners. */
  const strip = (pts, w) => {
    const n = pts.length, A = [], B = [], out = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[i - 1], b = pts[i + 1], u = a && [p[0] - a[0], p[1] - a[1]], v = b && [b[0] - p[0], b[1] - p[1]];
      const N = q => { const l = Math.hypot(q[0], q[1]) || 1; return [-q[1] / l, q[0] / l]; }, x = u ? N(u) : N(v), y = v ? N(v) : x;
      const s = [x[0] + y[0], x[1] + y[1]], k = w / Math.max(0.7, s[0] * s[0] + s[1] * s[1]);
      A.push([p[0] + s[0] * k, p[1] + s[1] * k]); B.push([p[0] - s[0] * k, p[1] - s[1] * k]);
    }
    for (let i = 0; i < n - 1; i++) out.push([A[i], B[i], B[i + 1]], [A[i], B[i + 1], A[i + 1]]);
    return out;
  };
  /* Seam or engraved line. */
  const line = (m, slot, path, w, d) => m.both(d / 2 + LIFT, () => flat(m, slot, strip(points(path), w)));
  const fan = (cx, cy, r, n, o = 0) => { const p = polar(n, () => r).map(([x, y]) => { const c = Math.cos(o), s = Math.sin(o); return [cx + x * c - y * s, cy + x * s + y * c]; }); return p.slice(2).map((_, i) => [p[0], p[i + 1], p[i + 2]]); };
  const disc = (m, slot, x, y, r, d, n = 12) => m.both(d / 2 + LIFT, () => flat(m, slot, fan(x, y, r, n)));

  /* Stencil lettering on a 3 by 5 grid: each pair of digits is a point, a slash lifts the pen. */
  const FONT = { 0: '0004242000', 1: '031410', 2: '042422020020', 3: '04242000/0222', 4: '040222/2420', 5: '240402222000', 6: '240400202202', 7: '042410', 8: '0004242000/0222', 9: '220204242000', A: '00042420/0222', B: '00041423120212211000', C: '24040020', D: '00041423211000', E: '24040020/0212', F: '240400/0212', G: '240400202212', H: '0004/2420/0222', I: '1014', J: '24201001', K: '0004/240220', L: '040020', M: '0004122420', N: '00042024', O: '0004242000', P: '0004242202', Q: '0004242000/1120', R: '0004242202/1220', S: '240402222000', T: '0424/1014', U: '04002024', V: '041024', W: '0400122024', X: '0024/0420', Y: '041224/1210', Z: '04240020', '-': '0222', '/': '0024', '+': '0222/1113' };
  const letters = (text, h) => {
    const s = h / 4, out = []; let x = 0;
    for (const c of text) { if (c === ' ') { x += 2; continue; } if (c === '.') { const q = [[x, 0], [x + 0.7, 0], [x + 0.7, 0.7], [x, 0.7]]; out.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); x += 1.7; continue; } for (const l of FONT[c].split('/')) out.push(...strip(l.match(/../g).map(p => [x + +p[0], +p[1]]), 0.68)); x += c === 'I' ? 3 : 3.1; }
    return out.map(t => t.map(p => [(p[0] - (x - 1.1) / 2) * s, (p[1] - 2) * s]));
  };
  /* Marking centred on x, y. Steel letters get a small dark plate, so they read on any pattern. side: 1 near side only. */
  const stamp = (m, slot, text, x, y, h, d, o = {}) => {
    const l = letters(text, h), W = Math.max(...l.flat().map(p => p[0])) + h * 0.36, H = h * 0.82, c = h * 0.22, plate = [[-W + c, -H], [W - c, -H], [W, -H + c], [W, H - c], [W - c, H], [-W + c, H], [-W, H - c], [-W, -H + c]];
    const go = q => m.at(q, () => { if (slot === 'steel' && !o.bare) flat(m, 'body', plate.slice(2).map((_, i) => [plate[0], plate[i + 1], plate[i + 2]])); m.at({ z: 0.004 }, () => flat(m, slot, l)); });
    go({ x, y, z: d / 2 + LIFT, rz: o.rz }); if (!o.side) go({ x, y, z: -d / 2 - LIFT, ry: Math.PI, rz: o.rz && -o.rz });
  };

  /* Screw through the item with a dark slot, cross or hex socket. */
  const screw = (m, x, y, d, r = 0.05, o = {}) => {
    const D = d + (o.up ?? 0.04), k = o.kind || 'hex', a = o.a ?? (x * 7 + y * 5) % 3;
    m.pin(o.slot || 'steel', x, y, D, r, { seg: 12, b: r * 0.25 });
    m.both(D / 2 + 0.004, () => flat(m, 'body', k === 'hex' ? fan(x, y, r * 0.5, 6, a) : (k === 'cross' ? [0, Math.PI / 2] : [0]).flatMap(q => { const c = Math.cos(a + q) * r * 0.72, s = Math.sin(a + q) * r * 0.72; return strip([[x - c, y - s], [x + c, y + s]], r * 0.3); })));
  };
  const screws = (m, d, r, kind, ...p) => p.forEach(([x, y]) => screw(m, x, y, d, r, { kind }));

  /* Checkering: rows of small pyramids on a tilted field, both sides. */
  const checker = (m, slot, x, y, w, h, d, o = {}) => {
    /* Pointed diamonds that share their edges, every other cell of a grid. */
    const s = (o.s || 0.085) * 0.46, nx = Math.max(3, Math.round(w / s)), ny = Math.max(3, Math.round(h / s)), a = w / nx, b = h / ny, t = (o.t || 0.03) * 0.62, l = [];
    for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) {
      if ((i + j) % 2 === 0) continue;
      const k = j * b - h / 2, cx = i * a - w / 2 + (o.bow || 0) * (1 - (2 * k / h) ** 2), u = a * 0.95, v = b * 0.95, c = [[cx, k - v], [cx + u, k], [cx, k + v], [cx - u, k]];
      for (let n = 0; n < 4; n++) l.push(...c[n], 0, ...c[(n + 1) % 4], 0, cx, k, t);
    }
    m.both(d / 2, () => m.at({ x, y, rz: o.rz || 0 }, () => m.add(slot, mesh(l), null, 0.1)));
  };
  /* Raised cross ribs, near and far side in one. */
  const ribs = (m, slot, x0, x1, n, y, w, h, d, rz = 0) => { for (let i = 0; i < n; i++) m.box(slot, x0 + (x1 - x0) * (n > 1 ? i / (n - 1) : 0.5), y, 0, w, h, d, { b: Math.min(w, h) * 0.3, rz }); };

  /* Knurled knob or ring along an axis. */
  const knob = (m, slot, x, y, z, l, r, o = {}) => {
    const n = o.n || 16, g = polar(n * 2, (a, i) => i % 2 ? r : r * 0.9), ax = o.axis || 'x';
    m.at({ x, y, z, ry: ax === 'x' ? Math.PI / 2 : 0, rx: ax === 'y' ? -Math.PI / 2 : 0 }, () => m.ex(slot, g, l, { z: ax === 'z' && !z ? 0 : l / 2, b: o.b ?? Math.min(0.02, l * 0.2) }));
  };
  /* Stud and ring for a sling. */
  const loop = (m, x, y, r = 0.12, o = {}) => { const s = o.up ? 1 : -1; m.cyl('steel', x, y - s * 0.03, 0, s * 0.09, 0.05, { axis: 'y', b: 0 }); m.ring('steel', x, y + s * (0.05 + r), 0, r, 0.026, { rs: 6, seg: 16 }); };
  /* Quick-release socket: a dark hole in a steel rim. */
  const socket = (m, x, y, d, r = 0.07) => { m.pin('steel', x, y, d + 0.024, r, { seg: 14, b: 0.008 }); disc(m, 'body', x, y, r * 0.62, d + 0.026); };
  /* Safety lever with its two marks. */
  const lever = (m, x, y, d, o = {}) => {
    const a = o.a ?? 0.35, l = o.l || 0.24, s = o.slot || 'steel', up = o.up ?? 0.07;
    m.pin(s, x, y, d + up, l * 0.3, { seg: 14 });
    m.both(d / 2 + up / 2, () => m.at({ x, y, rz: a }, () => m.ex(s, [[-l * 0.14, -l * 0.16], [l * 0.9, -l * 0.11, 0.02], [l * 0.9, l * 0.11, 0.02], [-l * 0.14, l * 0.16]], 0.045, { b: 0.012 })));
    if (o.marks !== false) { disc(m, o.on || 'accent', x + Math.cos(a) * l * 1.18, y + Math.sin(a) * l * 1.18, l * 0.11, d, 8); disc(m, 'steel', x + Math.cos(a - 1.1) * l * 1.18, y + Math.sin(a - 1.1) * l * 1.18, l * 0.11, d, 8); }
  };
  /* Push button in a collar. */
  const button = (m, x, y, d, r = 0.06) => { m.pin('steel', x, y, d + 0.03, r * 1.25, { seg: 14, b: 0.01 }); m.pin('body', x, y, d + 0.06, r * 0.86, { seg: 12, b: 0.01 }); };
  /* Bore of a barrel, seen from the front. */
  const bore = (m, x, y, r, z = 0) => m.cyl('body', x - 0.012, y, z, 0.018, r, { b: 0, seg: 16 });
  /* Notches along the back of a blade: dark cuts across the spine. */
  const jimps = (m, x0, y0, x1, y1, n, t, o = {}) => { const a = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0.5; m.box(o.slot || 'body', x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 0, o.w || 0.035, o.h || 0.06, t + 0.012, { b: 0, rz: a }); } };
  /* Handle pin with a pattern in it. */
  const mosaic = (m, x, y, d, r = 0.08, slot = 'accent') => { m.pin('steel', x, y, d + 0.03, r, { seg: 18, b: 0.012 }); m.both(d / 2 + 0.019, () => { flat(m, 'body', fan(x, y, r * 0.74, 14)); }); m.both(d / 2 + 0.024, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; flat(m, slot, fan(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.18, 6)); } flat(m, 'steel', fan(x, y, r * 0.18, 6)); }); };

  return { line, disc, stamp, screw, screws, checker, ribs, knob, loop, socket, lever, button, bore, jimps, mosaic };
})();
