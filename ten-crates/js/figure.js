/* The toy figure and everything it can wear, as geometry.
   The body is a handful of rigid chunks, one per bone; a garment adds chunks and hides the parts of the body it covers.
   Units while modelling: 1 = 10 cm. y is up, -z is the front, and every chunk is drawn in the space of its own bone. */
var Figure = (() => {
  const T = THREE, U = 0.1, { SLOTS } = WARDROBE;
  const B = { pelvis: 0, torso: 1, head: 2, armR: 3, foreR: 4, armL: 5, foreL: 6, thighR: 7, shinR: 8, thighL: 9, shinL: 10, handR: 11, handL: 12, footR: 13, footL: 14 }, BN = 15;
  const LIMB = { arm: 2.7, fore: 2.7, thigh: 3.8, shin: 3.7 };
  const SKIN = '#eeb088', SHADE = '#c97f5b', HAIR = '#4b2a1a', INK = '#17150f', PI = Math.PI;
  const mix = (a, b, t) => a + (b - a) * t, unit = t => Math.min(1, Math.max(0, t)), soft = t => { t = unit(t); return t * t * (3 - 2 * t); }, pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;

  /* ---------- shapes the kit does not have ---------- */
  /* The two rounded blocks everything sits on: centre, half sizes, roundness (1 = ball, 0 = box). */
  const TRUNK = { c: [0, 1.2, 0], a: [2, 3.5, 1.35], e: 0.42 }, HEAD = { c: [0, 1.5, 0], a: [1.5, 1.45, 1.4], e: 0.62 };
  const blob = (m, slot, x, y, z, w, h, d, e, seg = 24) => {
    const g = new T.SphereGeometry(1, seg, seg >> 1), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setXYZ(i, pow(P.getX(i), e) * w / 2, pow(P.getY(i), e) * h / 2, pow(P.getZ(i), e) * d / 2);
    const q = m.parts[slot], from = q.p.length, straight = m.m.equals(new T.Matrix4()); g.translate(x, y, z); m.add(slot, g, null, straight ? 0.2 : 1.1);
    if (!straight) return m;
    /* Exact normals: facets would show on such large smooth shapes. */
    const c = [x, y, z], a = [w / 2, h / 2, d / 2], n = [0, 0, 0];
    for (let i = from; i < q.p.length; i += 3) { for (let k = 0; k < 3; k++) { const t = (q.p[i + k] - c[k]) / a[k]; n[k] = pow(t, 2 / e - 1) / a[k]; } const l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) q.n[i + k] = n[k] / l; }
    return m;
  };
  const geo = l => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l, 3)); return g; };
  const quad = (l, a, b, c, d) => l.push(...a, ...b, ...c, ...a, ...c, ...d);

  /* A layer over a rounded block, g off its surface, from height y0 to y1. Heights may be functions of the way
     round the body: 0 = front, PI / 2 = side, PI = back. o.open(y) leaves a gap of that half width at the front,
     o.x = [x0, x1] keeps only a strip of the front (o.back: of the back), o.th is the thickness of the hem. */
  const outlines = new Map(), profiles = new Map();
  const outline = (a, d, e) => {
    const k = [a, d, e].join(); let o = outlines.get(k); if (o) return o;
    const N = 240, X = [], Z = [], S = [0]; for (let i = 0; i <= N; i++) { const t = i / N * 2 * PI; X.push(pow(Math.sin(t), e)); Z.push(-pow(Math.cos(t), e)); if (i) S.push(S[i - 1] + Math.hypot((X[i] - X[i - 1]) * a, (Z[i] - Z[i - 1]) * d)); }
    const L = S[N]; o = { L, at(w) { w = ((w % (2 * PI)) + 2 * PI) % (2 * PI); const s = w / (2 * PI) * L; let lo = 0, hi = N; while (hi - lo > 1) { const c = lo + hi >> 1; if (S[c] <= s) lo = c; else hi = c; } const t = (s - S[lo]) / (S[hi] - S[lo] || 1); return [mix(X[lo], X[hi], t), mix(Z[lo], Z[hi], t)]; } };
    outlines.set(k, o); return o;
  };
  const profile = (r, h, e) => {
    const k = [r, h, e].join(); let o = profiles.get(k); if (o) return o;
    const N = 200, Y = [], R = [], S = [0]; for (let i = 0; i <= N; i++) { const t = (i / N - 0.5) * PI; Y.push(pow(Math.sin(t), e)); R.push(Math.abs(Math.cos(t)) ** e); if (i) S.push(S[i - 1] + Math.hypot((Y[i] - Y[i - 1]) * h, (R[i] - R[i - 1]) * r)); }
    R[0] = R[N] = 0;
    const find = (A, v, C) => { let lo = 0, hi = N; if (v <= A[0]) return C[0]; if (v >= A[N]) return C[N]; while (hi - lo > 1) { const c = lo + hi >> 1; if (A[c] <= v) lo = c; else hi = c; } return mix(C[lo], C[hi], (v - A[lo]) / (A[hi] - A[lo] || 1)); };
    o = { len: y => find(Y, y, S), y: s => find(S, s, Y), r: s => find(S, s, R) };
    profiles.set(k, o); return o;
  };
  const shell = (m, slot, on, y0, y1, g, o = {}) => {
    const G = typeof g === 'function' ? g : () => g, { c, a, e } = on; g = Math.max(G(-1), G(3)); const O = outline(a[0] + g, a[2] + g, e), h = a[1] + g, F = profile((a[0] + a[2]) / 2, h, e), th = o.th ?? Math.min(0.2, g + 0.02);
    const val = (f, w) => typeof f === 'function' ? f(w > PI ? 2 * PI - w : w, w > PI ? -1 : 1) : f, W = x => x / O.L * 2 * PI, turn = o.back ? PI : 0;
    const from = o.open ? y => W(o.open(y)) : o.x ? () => W(o.x[0]) + turn : () => 0, to = o.open ? y => 2 * PI - W(o.open(y)) : o.x ? () => W(o.x[1]) + turn : () => 2 * PI, ends = o.open || o.x, my = (Math.max(c[1] - h, val(y0, 0)) + Math.min(c[1] + h, val(y1, 0))) / 2;
    const seg = o.seg || (o.x ? Math.max(2, Math.ceil((o.x[1] - o.x[0]) / 0.4)) : 44);
    const span = F.len((val(y1, PI / 2) - c[1]) / h) - F.len((val(y0, PI / 2) - c[1]) / h), rows = o.rows || Math.min(16, Math.max(1, Math.ceil(Math.abs(span) / 0.42)));
    const out = [], inn = [];
    for (let i = 0; i <= rows; i++) {
      const A = [], I = []; out.push(A); inn.push(I);
      for (let j = 0; j <= seg; j++) {
        const w0 = mix(from(my), to(my), j / seg), s = mix(F.len((val(y0, w0) - c[1]) / h), F.len((val(y1, w0) - c[1]) / h), i / rows), y = c[1] + F.y(s) * h, r = F.r(s), [ux, uz] = O.at(mix(from(y), to(y), j / seg)), q = Math.min(1, r * 1.6), g = G(y);
        A.push([c[0] + ux * (a[0] * r + g * q), y, c[2] + uz * (a[2] * r + g * q)]); I.push([c[0] + ux * (a[0] * r + (g - th) * q), y, c[2] + uz * (a[2] * r + (g - th) * q)]);
      }
    }
    const l = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { quad(l, out[i][j], out[i + 1][j], out[i + 1][j + 1], out[i][j + 1]); if (o.lined) quad(l, inn[i][j], inn[i][j + 1], inn[i + 1][j + 1], inn[i + 1][j]); }
    for (let j = 0; j < seg; j++) { quad(l, inn[0][j], out[0][j], out[0][j + 1], inn[0][j + 1]); quad(l, out[rows][j], inn[rows][j], inn[rows][j + 1], out[rows][j + 1]); }
    if (ends) for (let i = 0; i < rows; i++) { quad(l, inn[i][0], inn[i + 1][0], out[i + 1][0], out[i][0]); quad(l, out[i][seg], out[i + 1][seg], inn[i + 1][seg], inn[i][seg]); }
    return m.add(slot, geo(l), null, 0.95);
  };
  const trunk = (m, s, y0, y1, g, o) => shell(m, s, TRUNK, y0, y1, g, o), scalp = (m, s, y0, y1, g, o) => shell(m, s, HEAD, y0, y1, g, o);

  /* A lock, tail or cord: a tube through points whose thickness changes along the way. */
  const strand = (m, slot, pts, radii, o = {}) => {
    const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n = o.n || pts.length * 4, seg = o.seg || 10, f = c.computeFrenetFrames(n), rings = [], q = new T.Vector3(), t = new T.Vector3();
    const put = (p, k, r) => { const l = []; for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI; q.copy(p).addScaledVector(f.normals[k], Math.cos(a) * r).addScaledVector(f.binormals[k], Math.sin(a) * r * (o.flat || 1)); l.push([q.x, q.y, q.z]); } rings.push(l); };
    const R = k => { const x = k / n * (radii.length - 1), i = Math.min(radii.length - 2, x | 0); return mix(radii[i], radii[i + 1], x - i); };
    for (let k = 0; k <= n; k++) {
      const p = c.getPointAt(k / n);
      if (!k) { t.copy(p).addScaledVector(f.tangents[0], -R(0) * 0.9); put(t, 0, 0.001); t.copy(p).addScaledVector(f.tangents[0], -R(0) * 0.6); put(t, 0, R(0) * 0.75); }
      put(p, k, R(k));
      if (k === n) { t.copy(p).addScaledVector(f.tangents[n], R(n) * 0.6); put(t, n, R(n) * 0.75); t.copy(p).addScaledVector(f.tangents[n], R(n) * 0.9); put(t, n, 0.001); }
    }
    const l = []; for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) quad(l, rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]);
    return m.add(slot, geo(l), null, 1.1);
  };
  const UP = new T.Vector3(0, 1, 0);
  const cone = (m, slot, p, d, r, len, seg = 9) => { const g = new T.ConeGeometry(r, len, seg, 1); g.translate(0, len / 2, 0); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, new T.Vector3(...d).normalize())); g.translate(...p); return m.add(slot, g, null, 1); };
  /* A closed plate given by its upper side; th is measured along y (or along z for hanging cloth). */
  const plate = (m, slot, at, nu, nv, th, o = {}) => {
    const g = [0, 1].map(k => Array.from({ length: nv + 1 }, (_, v) => Array.from({ length: nu + 1 }, (_, u) => { const p = at(u / nu, v / nv); return k ? o.hang ? [p[0], p[1], p[2] + th] : [p[0], p[1] - th, p[2]] : p; }))), l = [], [A, D] = g;
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { quad(l, A[v][u], A[v][u + 1], A[v + 1][u + 1], A[v + 1][u]); quad(l, D[v][u], D[v + 1][u], D[v + 1][u + 1], D[v][u + 1]); }
    for (let u = 0; u < nu; u++) { quad(l, A[nv][u], A[nv][u + 1], D[nv][u + 1], D[nv][u]); quad(l, A[0][u + 1], A[0][u], D[0][u], D[0][u + 1]); }
    if (!o.round) for (let v = 0; v < nv; v++) { quad(l, A[v][nu], A[v][nu].map((x, i) => D[v][nu][i]), D[v + 1][nu], A[v + 1][nu]); quad(l, A[v + 1][0], D[v + 1][0], D[v][0], A[v][0]); }
    return m.add(slot, geo(o.flip ? turned(l) : l), null, 0.9);
  };
  const turned = l => { for (let i = 0; i < l.length; i += 9) for (let k = 0; k < 3; k++) [l[i + 3 + k], l[i + 6 + k]] = [l[i + 6 + k], l[i + 3 + k]]; return l; };
  /* Hat brim: from radius r0 out to r1, lifted by lift(angle, 0..1). Angle 0 = front. */
  const brim = (m, slot, y, z, r0, r1, lift, th = 0.16, o = {}) => plate(m, slot, (u, v) => { const a = u * 2 * PI, r = mix(r0, typeof r1 === 'function' ? r1(a) : r1, v); return [Math.sin(a) * r * (o.sx || 1), y + lift(a, v), z - Math.cos(a) * r]; }, 48, o.nv || 5, th, { round: true, flip: true });
  const tubeY = (m, s, y0, y1, r0, r1 = r0, o = {}) => m.cyl(s, o.x || 0, y0, o.z || 0, y1 - y0, r0, { axis: 'y', r2: r1, b: o.b ?? 0.05, seg: o.seg || 18 });
  /* A limb in one piece: from y (radius r0) up to the joint at 0 (radius r1), with round ends where asked. */
  const limb = (m, s, y, r0, r1, o = {}) => {
    const l = [], arc = (h, r, k) => { for (let i = 1; i <= 5; i++) { const a = i / 5 * PI / 2; l.push([h + k * r * Math.sin(a), i === 5 ? 0 : r * Math.cos(a)]); } };
    if (o.low) { arc(y, r0, -1); l.reverse(); } else l.push([y, 0], [y, r0]); if (o.low) l.push([y, r0]); l.push([0, r1]); if (o.up) arc(0, r1, 1); else l.push([0, 0]);
    return m.lathe(s, l, { axis: 'y', seg: o.seg || 20 });
  };

  /* ---------- the body ---------- */
  const WAIST = -0.8;
  const body = {
    torso: d => d.torso(m => trunk(m, 'paint', WAIST, 9, 0, { th: 0 })),
    hips: d => d.torso(m => trunk(m, 'paint', -9, WAIST, 0, { th: 0 })),
    head: d => d.head(m => blob(m, 'paint', 0, 1.5, 0, 3, 2.9, 2.8, 0.62, 28)),
    ears: d => { d.head(m => { for (const x of [-1, 1]) m.ball('paint', x * 1.5, 1.35, 0, 0.42, { seg: 16, sx: 0.55, sy: 1.2 }); }); d.head(m => { for (const x of [-1, 1]) m.ball('accent', x * 1.65, 1.35, -0.12, 0.23, { seg: 12, sx: 0.5, sy: 1.25 }); }, 1); },
    eyes: d => d.head(m => { for (const x of [-1, 1]) { m.ball('glow', x * 0.55, 1.7, -1.3, 0.36, { seg: 14, sy: 1.2, sz: 0.4 }); m.ball('glass', x * 0.5, 1.68, -1.43, 0.2, { seg: 12, sy: 1.25, sz: 0.35 }); } }, 1),
    brows: d => d.head(m => { for (const x of [-1, 1]) m.box('body', x * 0.58, 2.3, -1.28, 0.84, 0.24, 0.26, { r: 0.1, b: 0.08, rz: x * 0.14 }); }, 1),
    nose: d => d.head(m => m.ball('accent', 0, 1.22, -1.42, 0.3, { seg: 16, sy: 0.85, sz: 0.9 }), 1),
    mouth: d => d.head(m => m.tube('body', [[-0.4, 0.72, -1.3], [0, 0.6, -1.33], [0.4, 0.72, -1.3]], 0.07), 1),
    arm: d => d.arms(m => { limb(m, 'paint', -LIMB.arm, 0.62, 0.79, { up: 1, low: 1 }); tubeY(m, 'accent', -LIMB.arm + 0.26, -LIMB.arm + 0.44, 0.68, 0.68, { seg: 14 }); }),
    fore: d => d.fores(m => { limb(m, 'paint', -LIMB.fore, 0.58, 0.62, { up: 1 }); tubeY(m, 'accent', -LIMB.fore + 0.76, -LIMB.fore + 0.94, 0.66, 0.66, { seg: 14 }); }),
    hand: d => { d.hands((m, k) => hand(m, 'paint', k), 'detail'); d.hands((m, k) => mitten(m, 'paint', k), 'shape'); },
    thigh: d => d.thighs(m => { limb(m, 'paint', -LIMB.thigh, 0.8, 0.88, { up: 1, low: 1 }); tubeY(m, 'accent', -LIMB.thigh + 0.31, -LIMB.thigh + 0.49, 0.86, 0.86, { seg: 14 }); }),
    shin: d => d.shins(m => { limb(m, 'paint', -LIMB.shin, 0.74, 0.8, { up: 1 }); tubeY(m, 'accent', -LIMB.shin + 0.41, -LIMB.shin + 0.59, 0.81, 0.81, { seg: 14 }); }),
    foot: d => d.shins(m => blob(m, 'paint', 0, -LIMB.shin - 0.4, -0.45, 1.7, 1.15, 2.6, 0.65, 18))
  };
  /* A fist that holds things: see hands.js. FIST is its size; its own bone lies in the palm. */
  const FIST = 1.32, hand = (m, s, k, g = 0) => { const f = Hands.fist(k, g / FIST).clone(); f.scale(FIST, FIST, FIST); m.add(s, f, null, 1.1); };
  /* Its outline is drawn from a plain block: lines between the fingers would be a mess. */
  const mitten = (m, s, k, g = 0) => blob(m, s, -k * 0.17 * FIST, 0.01, -0.02 * FIST, 0.72 * FIST + g, 0.94 * FIST + g, 1.04 * FIST + g, 0.7, 14);
  /* From the space of a hand to that of its forearm, when the hand hangs in line with it. */
  const HANG = new T.Matrix4().set(1, 0, 0, 0, 0, 0, 1, -LIMB.fore - 0.12, 0, -1, 0, 0, 0, 0, 0, 1);

  /* ---------- hair and hats ---------- */
  /* Where hair starts: at the forehead, above the ear, at the neck. */
  const line = (f, s, b) => w => w < 1.4 ? mix(f, s, soft((w - 0.75) / 0.6)) : mix(s, b, soft((w - 1.75) / 0.6));
  const cap = (m, s, g, f = 2.4, sd = 1.75, b = 0.4, o = {}) => scalp(m, s, line(f, sd, b), 9, g, { th: g + 0.06, ...o });
  /* Points spread over the scalp, skipping the face: [position, direction outwards]. */
  const spots = (n, g, keep) => { const l = []; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r], p = d.map((v, k) => HEAD.c[k] + pow(v, 0.75) * (HEAD.a[k] + g)); if (keep(p)) l.push([p, d]); } return l; };
  const hairy = p => p[2] < -0.5 ? p[1] > 2.45 : p[2] < 0.35 ? p[1] > 2.0 : p[1] > 0.6;
  const bun = (d, s, back = 0.4) => d.head(m => cap(m, s, 0.13, 2.4, 1.75, back));

  const hair = {
    quiff: d => { d.head(m => { blob(m, 'paint', 0, 2.55, 0.2, 2.9, 1.25, 2.75, 0.75); blob(m, 'paint', 0, 1.95, 0.72, 2.8, 1.9, 1.5, 0.7); for (const [x, y, z, r] of [[0.1, 3.0, -0.86, 0.54], [-0.62, 2.88, -0.78, 0.45], [0.76, 2.84, -0.72, 0.43]]) m.ball('paint', x, y, z, r, { seg: 12, sy: 0.85, sz: 1.15 }); }); },
    buzz: d => d.head(m => cap(m, 'paint', 0.1, 2.35, 1.7, 0.35)),
    part: d => d.head(m => { cap(m, 'paint', 0.2, 2.45, 1.6, 0.3); blob(m, 'paint', -0.45, 2.95, -0.55, 2.5, 0.85, 1.9, 0.8); m.at({ x: -0.75, y: 2.72, z: -1.05, rz: 0.35 }, () => blob(m, 'paint', 0, 0, 0, 1.7, 0.7, 0.9, 0.9)); blob(m, 'paint', 1.05, 2.72, -0.6, 0.9, 0.8, 1.5, 0.85); }),
    bowl: d => d.head(m => { scalp(m, 'paint', w => 1.98 - 0.75 * soft((w - 1.2) / 1), 9, 0.36, { th: 0.42 }); }),
    flattop: d => d.head(m => { cap(m, 'paint', 0.12, 2.4, 1.6, 0.4); blob(m, 'paint', 0, 3.05, -0.02, 2.95, 1.5, 2.75, 0.32); }),
    curls: d => d.head(m => { cap(m, 'paint', 0.12); for (const [p] of spots(64, 0.12, hairy)) m.ball('paint', ...p, 0.46 + (p[0] * 7.3 % 0.1), { seg: 9 }); }),
    spikes: d => d.head(m => { cap(m, 'paint', 0.16); for (const [p, n] of spots(46, -0.1, hairy)) cone(m, 'paint', p, [n[0] * 0.8, n[1] + 0.75, n[2] * 0.8 - 0.1], 0.5, 1.35 + (p[0] * 3.1 % 0.3), 8); }),
    ponytail: d => { bun(d, 'paint'); d.head(m => { m.at({ x: 0, y: 2.55, z: 1.45, rx: 0.9 }, () => m.cyl('accent', 0, -0.16, 0, 0.36, 0.5, { axis: 'y', b: 0.1, seg: 16 })); strand(m, 'paint', [[0, 2.5, 1.4], [0, 2.75, 2.1], [0, 1.9, 2.65], [0, 0.6, 2.5], [0.1, -0.7, 2.25]], [0.32, 0.62, 0.72, 0.6, 0.12], { seg: 14 }); strand(m, 'paint', [[-0.9, 2.75, -1.2], [-1.35, 2.2, -1.3], [-1.5, 1.6, -1.05]], [0.3, 0.24, 0.05]); }); },
    bun: d => { bun(d, 'paint'); d.head(m => { m.cyl('accent', 0, 2.95, 0.35, 0.3, 0.46, { axis: 'y', b: 0.1, seg: 16 }); m.ball('paint', 0, 3.6, 0.35, 0.72, { seg: 18, sy: 0.88 }); }); },
    long: d => d.head(m => { cap(m, 'paint', 0.24, 2.5, 1.3, -0.1); blob(m, 'paint', 0, 0.35, 1.72, 3.5, 4.3, 0.95, 0.6); for (const x of [-1, 1]) { strand(m, 'paint', [[x * 0.25, 3.05, -1.0], [x * 1.2, 2.65, -1.3], [x * 1.72, 1.6, -0.85], [x * 1.78, 0.4, -0.35], [x * 1.62, -0.75, -0.2]], [0.3, 0.42, 0.44, 0.42, 0.12]); strand(m, 'paint', [[x * 1.55, 2.3, 0.3], [x * 1.85, 1, 0.6], [x * 1.75, -1.1, 1.1]], [0.4, 0.62, 0.2]); } }),
    dreads: d => { bun(d, 'paint'); d.head(m => { for (let i = 0; i < 15; i++) { const a = -2.35 + i / 14 * 4.7, x = Math.sin(a), z = Math.cos(a), low = -0.4 - 0.9 * soft((z + 0.4) / 1.2), r0 = 1.15, k = i % 2 ? 0.16 : 0; const e = [x * (2.02 + k), low, z * (1.8 + k) + 0.1]; strand(m, 'paint', [[x * 0.5, 3.05, z * 0.5], [x * 1.5, 2.75, z * 1.4 + 0.05], [x * (1.92 + k), 1.4, z * (1.72 + k) + 0.05], e], [0.2, 0.27, 0.25, 0.2], { seg: 7, n: 9 }); m.cyl('accent', e[0], e[1] + 0.05, e[2], 0.28, 0.27, { axis: 'y', b: 0.06, seg: 8 }); } }); },
    afro: d => d.head(m => { scalp(m, 'paint', line(2.55, 1.5, 0.2), 9, 0.5, { th: 0.5 }); const n = 74; for (const [p] of spots(n, 0.72, hairy)) m.ball('paint', p[0], p[1] + 0.12, p[2] + 0.1, 0.78, { seg: 10 }); }),
    pompadour: d => d.head(m => { cap(m, 'paint', 0.17, 2.45, 1.4, 0.3); m.at({ x: 0, y: 3.12, z: -0.75, rx: 0.32 }, () => blob(m, 'paint', 0, 0, 0, 2.75, 1.45, 2.5, 0.8)); strand(m, 'paint', [[1.1, 3.0, -1.7], [0.4, 3.55, -1.95], [-0.5, 3.55, -1.95], [-1.15, 3.0, -1.6]], [0.3, 0.5, 0.5, 0.3], { seg: 12 }); }),
    mohawk: d => d.head(m => { cap(m, 'accent', 0.07, 2.4, 1.7, 0.4); for (let i = 0; i < 9; i++) { const a = -0.72 + i / 8 * 2.35, c = Math.cos(a), s = Math.sin(a), l = 1.35 + 0.55 * Math.sin(i / 8 * PI); m.at({ x: 0, y: 1.5 + c * 1.1, z: s * 1.1, sx: 0.5 }, () => cone(m, 'paint', [0, 0, 0], [0, c, s], 0.62, l + 0.3, 10)); } }),
    pigtails: d => { bun(d, 'paint'); d.head(m => { for (const x of [-1, 1]) { strand(m, 'paint', [[x * 0.2, 2.95, -1.05], [x * 0.9, 2.65, -1.3], [x * 1.45, 2.0, -0.95]], [0.36, 0.36, 0.1]); m.ball('accent', x * 1.62, 2.35, 0.45, 0.44, { seg: 14 }); strand(m, 'paint', [[x * 1.6, 2.4, 0.45], [x * 2.35, 2.6, 0.5], [x * 2.75, 1.7, 0.45], [x * 2.6, 0.5, 0.4], [x * 2.75, -0.35, 0.35]], [0.3, 0.6, 0.72, 0.58, 0.1], { seg: 14 }); } }); },

    /* from here on: the headgear of the sets. body = the hair or lining that shows below it. */
    headband: d => d.head(m => { cap(m, 'paint', 0.15, 2.5, 1.55, 0.3); for (const [x, y, z, r] of [[0.2, 3.0, -0.9, 0.42], [-0.5, 2.95, -0.8, 0.4], [0.8, 2.85, -0.6, 0.4]]) m.ball('paint', x, y, z, r, { seg: 12, sz: 1.2 }); scalp(m, 'accent', 1.95, 2.45, 0.26, { th: 0.2 }); m.ball('accent', 0, 2.15, 1.78, 0.3, { seg: 12 }); for (const x of [-1, 1]) strand(m, 'accent', [[0, 2.15, 1.8], [x * 0.4, 1.7, 2.15], [x * 0.6, 0.6, 2.2]], [0.16, 0.26, 0.22], { flat: 0.35, seg: 8 }); }),
    cowboyhat: d => { d.head(m => { cap(m, 'body', 0.14, 2.3, 1.55, 0.25); }); d.head(m => { brim(m, 'paint', 2.5, 0.05, 1.45, a => 2.95 + 0.25 * Math.cos(a * 2), (a, v) => 0.12 + 1.15 * Math.abs(Math.sin(a)) ** 2.5 * v * v - 0.22 * Math.cos(a) ** 2 * v * v, 0.18, { sx: 0.95 }); for (const x of [-1, 1]) blob(m, 'paint', x * 0.52, 3.35, 0.05, 1.95, 1.9, 2.9, 0.62); blob(m, 'paint', 0, 3.1, 0.05, 2.95, 1.6, 2.85, 0.6); scalp(m, 'accent', 2.45, 2.85, 0.16, { th: 0.2 }); m.box('accent', 0.0, 2.72, -1.5, 0.42, 0.36, 0.2, { r: 0.06 }); }); },
    tricorn: d => d.head(m => { cap(m, 'body', 0.14, 2.3, 1.4, 0); m.ball('body', 0, 0.35, 1.6, 0.42, { seg: 14, sy: 1.6 }); const up = (a, v) => (0.15 + 1.25 * (0.5 + 0.5 * Math.cos(3 * a))) * v ** 1.5, R = a => 2.55 - 0.55 * (0.5 + 0.5 * Math.cos(3 * a)) + 0.35 * (0.5 - 0.5 * Math.cos(3 * a)); brim(m, 'paint', 2.5, 0.1, 1.4, R, up, 0.16); blob(m, 'paint', 0, 3.0, 0.1, 2.9, 1.7, 2.8, 0.7); const pts = []; for (let i = 0; i < 36; i++) { const a = i / 36 * 2 * PI, r = R(a); pts.push([Math.sin(a) * r, 2.45 + up(a, 1), 0.1 - Math.cos(a) * r]); } m.tube('accent', pts, 0.11, { closed: true, n: 72, seg: 7 }); m.ball('glow', 0, 3.42, -1.92, 0.33, { seg: 14, sz: 0.5 }); m.box('glow', 0, 3.12, -1.86, 0.34, 0.24, 0.2, { r: 0.05 }); for (const x of [-1, 1]) { m.ball('glass', x * 0.13, 3.42, -2.05, 0.09, { seg: 8 }); m.at({ x: 0, y: 3.2, z: -1.8, rz: x * 0.6 }, () => m.box('glow', 0, 0, 0, 1.15, 0.13, 0.1, { r: 0.05 })); } }),
    helm: d => { d.cover('ears', 'eyes', 'brows', 'nose', 'mouth'); d.head(m => { scalp(m, 'paint', -0.02, 9, 0.24, { th: 0.24 }); scalp(m, 'glass', 1.55, 1.9, 0.27, { x: [-1.35, 1.35], th: 0.1 }); scalp(m, 'paint', 1.9, 2.15, 0.36, { x: [-1.6, 1.6], th: 0.2 }); scalp(m, 'paint', 1.28, 1.55, 0.36, { x: [-1.6, 1.6], th: 0.2 }); m.box('paint', 0, 1.0, -1.72, 0.26, 1.5, 0.22, { r: 0.05 }); for (const x of [-1, 1]) m.pin('body', x * 1.62, 1.75, 0, 0.36, { z: 0 }); for (const x of [-1, 1]) m.at({ x: x * 1.72, y: 1.75, z: 0 }, () => m.ball('body', 0, 0, 0, 0.26, { seg: 12 })); for (let i = 0; i < 6; i++) for (const x of [-1, 1]) m.ball('glass', x * (0.42 + (i % 3) * 0.28), 0.95 - (i / 3 | 0) * 0.32, -1.64, 0.085, { seg: 8 }); m.at({ sx: 0.62 }, () => strand(m, 'accent', [[0, 2.9, -1.2], [0, 3.75, -0.6], [0, 3.75, 0.8], [0, 2.7, 1.9], [0, 1.2, 2.2]], [0.3, 0.6, 0.72, 0.6, 0.15], { seg: 14 })); }); },
    hood: d => { d.cover('ears', 'nose', 'mouth'); d.head(m => { scalp(m, 'paint', -0.05, 1.32, 0.2, { th: 0.2 }); m.ball('paint', 0, 1.12, -1.5, 0.36, { seg: 14, sz: 0.8 }); scalp(m, 'paint', 2.12, 9, 0.2, { th: 0.2 }); scalp(m, 'paint', 1.3, 2.14, 0.2, { th: 0.2, open: () => 1.22 }); scalp(m, 'accent', 2.2, 2.62, 0.3, { th: 0.2 }); m.ball('accent', 0, 2.4, 1.72, 0.32, { seg: 12 }); for (const [x, y] of [[-1, 0.5], [1, 0.1]]) strand(m, 'accent', [[0, 2.4, 1.8], [x * 0.5, 2.1, 2.3], [x * 0.8, y + 0.7, 2.6], [x * 1.1, y, 2.75]], [0.18, 0.3, 0.3, 0.2], { flat: 0.35, seg: 8 }); m.box('steel', 0, 2.42, -1.74, 0.95, 0.42, 0.14, { r: 0.08 }); }); },
    kabuto: d => { d.cover('ears'); d.head(m => { cap(m, 'body', 0.1, 2.3, 1.5, 0.3); scalp(m, 'paint', w => 2.3 - 0.15 * soft((w - 1) / 1.5), 9, 0.4, { th: 0.3 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8; strand(m, 'accent', [[0, 3.38, 0], [Math.sin(a) * 1.25, 3.05, Math.cos(a) * 1.2], [Math.sin(a) * 1.88, 2.4, Math.cos(a) * 1.78]], [0.06, 0.07, 0.07], { seg: 6, n: 8 }); } m.ball('accent', 0, 3.4, 0, 0.28, { seg: 12, sy: 0.6 }); for (let i = 0; i < 4; i++) scalp(m, i % 2 ? 'body' : 'paint', 1.85 - i * 0.55, 2.35 - i * 0.55, 0.46 + i * 0.17, { th: 0.18, open: () => 2.0 + i * 0.1 }); for (const x of [-1, 1]) m.at({ x: x * 1.62, y: 2.0, z: -1.05, ry: x * 0.7 }, () => m.box('paint', 0, 0, 0, 0.5, 0.95, 0.16, { r: 0.12 })); brim(m, 'body', 2.45, -0.15, 1.5, a => 1.55 + 0.95 * Math.max(0, Math.cos(a)) ** 2, (a, v) => -0.2 * v, 0.14); for (const x of [-1, 1]) m.at({ x: 0, y: 2.75, z: -1.98, sx: x, rx: -0.12 }, () => m.ex('accent', 'M 0 0 Q 1.3 0.1 1.55 2.1 Q 0.8 1.0 0 0.75 Z', 0.16, { b: 0.05 })); m.pin('accent', 0, 3.05, 0.26, 0.42, { z: -2.02 }); }); },
    toque: d => { d.head(m => { cap(m, 'body', 0.13, 2.35, 1.6, 0.3); scalp(m, 'paint', 2.15, 2.8, 0.24, { th: 0.24 }); m.cyl('paint', 0, 2.45, 0, 0.9, 1.58, { axis: 'y', r2: 1.62, b: 0.1, seg: 32 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; m.ball('paint', Math.sin(a) * 1.15, 3.95, Math.cos(a) * 1.15, 0.92, { seg: 14, sy: 0.95 }); } m.ball('paint', 0, 4.25, 0, 1.35, { seg: 18, sy: 0.75 }); tubeY(m, 'accent', 2.42, 2.55, 1.72, 1.72, { seg: 32 }); }); },
    cap: d => d.head(m => { cap(m, 'body', 0.14, 2.45, 1.5, 0.2); for (const [x, y, z] of [[-0.7, 2.6, -1.3], [0, 2.7, -1.4], [0.65, 2.6, -1.3]]) m.ball('body', x, y, z, 0.42, { seg: 12, sy: 0.8 }); scalp(m, 'paint', w => 2.6 - 0.75 * soft((w - 0.6) / 1.6), 9, 0.26, { th: 0.26 }); brim(m, 'paint', 1.98, 0.5, 1.2, a => 1.25 + 1.55 * Math.max(0, -Math.cos(a)) ** 1.2, (a, v) => -0.35 * v * v, 0.16); m.ball('accent', 0, 3.25, 0, 0.2, { seg: 10, sy: 0.6 }); scalp(m, 'accent', 2.62, 2.95, 0.29, { x: [-0.55, 0.55], th: 0.1 }); }),
    bandana: d => { d.cover('mouth'); d.head(m => { cap(m, 'body', 0.13, 2.4, 1.2, 0); scalp(m, 'paint', w => 2.2 - 0.3 * soft((w - 0.8) / 1.4), 9, 0.2, { th: 0.2 }); m.ball('paint', 0, 1.95, 1.72, 0.32, { seg: 12 }); for (const x of [-1, 1]) strand(m, 'paint', [[0, 1.95, 1.75], [x * 0.5, 1.5, 2.1], [x * 0.75, 0.7, 2.1]], [0.16, 0.34, 0.1], { flat: 0.4, seg: 8 }); blob(m, 'body', 0, 0.28, -1.0, 2.5, 1.35, 1.25, 0.8); for (const x of [-1, 1]) { strand(m, 'body', [[0, 0.98, -1.5], [x * 0.55, 0.92, -1.5], [x * 0.95, 0.55, -1.3]], [0.2, 0.22, 0.08], { seg: 8 }); strand(m, 'body', [[x * 1.5, 1.5, -0.35], [x * 1.42, 0.7, -0.7], [x * 0.9, 0.2, -1.1]], [0.16, 0.3, 0.4], { seg: 8 }); } }); d.head(m => { for (let i = 0; i < 7; i++) { const x = -1.2 + i * 0.4; m.ball('glow', x, 2.45 + (i % 2) * 0.3, -1.5 + Math.abs(x) ** 3 * 0.14 + (i % 2) * 0.1, 0.09, { seg: 8 }); } }, 1); },
    bubble: d => { d.cover('ears'); d.head(m => { scalp(m, 'paint', -0.12, 9, 0.62, { th: 0.5, open: y => 1.35 * Math.sqrt(Math.max(0, 1 - Math.abs((y - 1.55) / 1.15) ** 3.2)), rows: 22, seg: 48 }); const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * PI; pts.push([pow(Math.sin(a), 0.66) * 1.42, 1.55 + pow(Math.cos(a), 0.66) * 1.16, -2.0 + Math.abs(pow(Math.sin(a), 0.66)) ** 4 * 0.3]); } m.tube('accent', pts, 0.13, { closed: true, n: 56, seg: 7 }); for (const x of [-1, 1]) { m.at({ x: x * 2.05, y: 1.5, z: 0 }, () => m.ball('accent', 0, 0, 0, 0.5, { seg: 14, sx: 0.5 })); } }); },
    fedora: d => d.head(m => { cap(m, 'body', 0.12, 2.35, 1.45, 0.2); brim(m, 'paint', 2.42, 0.0, 1.4, 2.62, (a, v) => 0.12 + (0.24 * Math.max(0, -Math.cos(a)) - 0.06 * Math.max(0, Math.cos(a)) + 0.12 * Math.abs(Math.sin(a))) * v * v, 0.16, { sx: 0.96 }); blob(m, 'paint', 0, 3.0, 0.05, 2.95, 1.55, 2.85, 0.55); for (const x of [-1, 1]) blob(m, 'paint', x * 0.62, 3.3, 0.1, 1.6, 1.4, 2.5, 0.7); scalp(m, 'accent', 2.42, 2.88, 0.15, { th: 0.2 }); m.at({ x: 1.6, y: 2.95, z: -0.3, rz: -0.25, rx: 0.3 }, () => m.box('accent', 0, 0, 0, 0.14, 1.0, 0.36, { r: 0.05 })); }),
    crown: d => { d.cover('mouth'); d.head(m => { cap(m, 'body', 0.2, 2.35, 1.2, -0.2); blob(m, 'body', 0, 0.75, 0.85, 3.45, 2.7, 1.9, 0.9); blob(m, 'body', 0, 0.2, -1.0, 2.3, 1.5, 1.25, 0.85); for (const x of [-1, 1]) { strand(m, 'body', [[0, 0.98, -1.5], [x * 0.55, 0.95, -1.52], [x * 1.05, 0.75, -1.35]], [0.2, 0.22, 0.08], { seg: 8 }); strand(m, 'body', [[x * 1.5, 1.6, -0.35], [x * 1.45, 0.7, -0.65], [x * 0.9, 0.1, -1.1]], [0.2, 0.34, 0.4], { seg: 8 }); } blob(m, 'accent', 0, 3.1, 0, 2.7, 1.4, 2.55, 0.9); scalp(m, 'paint', 2.4, 2.9, 0.34, { th: 0.24 }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, x = Math.sin(a) * 1.62, z = -Math.cos(a) * 1.52; m.at({ x, y: 2.8, z, ry: -a }, () => m.ex('paint', [[-0.52, 0], [0.52, 0], [0, 1.0]], 0.18, { b: 0.04 })); m.ball('paint', x, 3.85, z, 0.2, { seg: 10 }); m.ball(i % 2 ? 'glow' : 'accent', x * 1.08, 2.68, z * 1.08, 0.16, { seg: 10 }); } }); }
  };
  const garments = { hair };

  /* ---------- shirts, jackets and armour ---------- */
  const NECK = 4.72;
  const sleeves = (d, s, len, g, o = {}) => {
    const r = 0.8 + g, e = 0.64 + g;
    if (len === 'short') { const y = -(o.to || 1.8); d.arms(m => { limb(m, s, y, r + 0.1, r + 0.02, { up: 1 }); if (o.trim) tubeY(m, o.trim, y - 0.05, y + 0.25, r + 0.15); }); d.hole('arms', y - 0.06, r); return; }
    const end = o.end || 2.05; d.cover('arm');
    d.arms(m => { limb(m, s, -LIMB.arm, e + 0.04, r + 0.02, { up: 1, low: 1 }); });
    d.fores(m => { limb(m, s, -end, o.wide ? e + o.wide : e - 0.02, e + 0.04, { up: 1 }); if (o.cuff) tubeY(m, o.cuff, -end - 0.08, -end + (o.cuffH || 0.35), e + (o.wide || 0) + 0.08); }); d.hole('fores', -end - 0.09, e + (o.wide || 0) - 0.06);
  };
  /* Worn over the trousers: the hem stands off further than any waistband. */
  const over = (g, h = 0.27) => y => Math.max(g, g + (h - g) * soft((0.75 - y) / 1.2));
  /* The usual top: body, neck and hem openings. */
  const top = (d, s, y0, g, o = {}) => { d.torso(m => trunk(m, s, y0, 9, o.over ? over(g, o.over) : g, { th: g + 0.02, ...o })); d.hole('torso', y0 + 0.02, 1.92, { sz: 0.64 }); if (!o.shut) d.hole('torso', 4.76 + g, 1.25, { sz: 0.75 }); };
  /* Ring that stands up round the neck. */
  const collar = (m, s, r, y0, y1, o = {}) => m.at({ x: 0, y: 0, z: o.z || 0, sz: 0.86 }, () => m.lathe(s, [[y0, r + 0.12], [y1 - 0.08, r + 0.06], [y1, r], [y1, r - 0.16], [y0, r - 0.16], [y0, r + 0.12]], { axis: 'y', seg: 30 }));
  const lapels = (m, s, x0, x1, y0, y1, w, g = 0.3) => { for (const k of [-1, 1]) m.tube(s, [[k * x0, y0, -1.35 - g], [k * mix(x0, x1, 0.5), mix(y0, y1, 0.5), -1.37 - g], [k * x1, y1, -1.18 - g]], w, { seg: 8 }); };
  const buttons = (m, s, x, ys, g, r = 0.13) => { for (const y of ys) m.ball(s, x, y, -1.35 - g, r, { seg: 10, sz: 0.5 }); };
  /* Cloth hanging from the hips, split between the thighs so that it follows the legs. */
  const skirt = (d, s, len, g, o = {}) => {
    const f = o.flare || 0.2, t = h => soft((-h - 0.3) / Math.max(1.6, len)), rx = h => 1.05 + g + f * unit(-h / len), rz = h => mix(1.5 + g, rx(h), t(h)), e = h => mix(0.66, 1, t(h)), at = (h, a, k) => [pow(Math.sin(a), e(h)) * rx(h) * k, h, -pow(Math.cos(a), e(h)) * rz(h) * k];
    d.thighs(m => { wrap(m, s, [[0.45, 0.4], [0.45, 1], [0, 1], ...[0.2, 0.4, 0.6, 0.8].map(q => [-len * q, 1]), [-len, 1], [-len, 0.94], [-len + 0.03, 0.5]], at); if (o.trim) wrap(m, o.trim, [[-len + 0.2, 0.98], [-len + 0.17, 1.035], [-len - 0.03, 1.035], [-len - 0.05, 0.98], [-len - 0.03, 0.9]], at); });
    /* Whatever is worn below has to stay inside, down to the hem. */
    d.hang((x, y, z) => { if (y < -len - 0.35 || y > 0.5) return 1; const p = 2 / e(y), room = 0.93 + Math.max(0, -len - y); return Math.min(1, room / ((Math.abs(x) / rx(y)) ** p + (Math.abs(z) / rz(y)) ** p) ** (1 / p)); });
  };
  const star = (n, r, q) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * PI + PI / 2, k = i % 2 ? q : r; return [Math.cos(a) * k, Math.sin(a) * k]; });

  const shirt = {
    tee: d => { top(d, 'paint', -1.35, 0.08); sleeves(d, 'paint', 'short', 0.12); d.torso(m => collar(m, 'accent', 1.28, 4.5, 4.92)); },
    tank: d => { d.torso(m => { const strap = w => { const q = Math.min(w, PI - w); return q > 0.36 && q < 0.86 ? 9 : q >= 0.86 ? 2.9 : 3.5; }; trunk(m, 'paint', -1.35, strap, 0.08, { th: 0.1, seg: 64, lined: true }); }); d.hole('torso', -1.33, 1.92, { sz: 0.64 }); d.hole('torso', 2.7, 1.9, { sz: 0.64 }); },
    hoodie: d => { top(d, 'paint', -1.6, 0.2, { over: 0.27 }); sleeves(d, 'paint', 'long', 0.18, { cuff: 'accent' }); d.torso(m => { trunk(m, 'accent', -1.75, -1.3, 0.31, { th: 0.28 }); trunk(m, 'accent', -1.05, 0.75, 0.36, { x: [-1.15, 1.15], th: 0.14 }); blob(m, 'paint', 0, 4.35, 1.45, 3.1, 1.7, 1.4, 0.85); collar(m, 'paint', 1.5, 4.35, 5.0, { z: 0.1 }); for (const x of [-1, 1]) { strand(m, 'body', [[x * 0.42, 4.45, -1.55], [x * 0.46, 3.6, -1.62], [x * 0.44, 2.7, -1.62]], [0.08, 0.08, 0.08], { seg: 6 }); m.ball('body', x * 0.44, 2.65, -1.62, 0.13, { seg: 8 }); } }); },
    sweater: d => { top(d, 'paint', -1.4, 0.18, { over: 0.27 }); sleeves(d, 'paint', 'long', 0.17, { cuff: 'accent', cuffH: 0.5 }); d.torso(m => { trunk(m, 'accent', -1.55, -1.0, 0.31, { th: 0.28 }); collar(m, 'accent', 1.36, 4.45, 5.05); trunk(m, 'accent', 2.05, 2.75, 0.21, { th: 0.12 }); trunk(m, 'body', 1.15, 1.85, 0.21, { th: 0.12 }); }); },
    jersey: d => { top(d, 'paint', -1.5, 0.13, { over: 0.26 }); sleeves(d, 'paint', 'short', 0.16, { to: 2.0, trim: 'accent' }); d.torso(m => { trunk(m, 'accent', -1.6, -1.28, 0.3, { th: 0.28 }); collar(m, 'accent', 1.3, 4.48, 4.92); for (const z of [-1, 1]) m.at({ x: 0, y: 1.6, z: z * 1.5, ry: z > 0 ? PI : 0 }, () => { m.at({ sy: 1.45 }, () => { m.ring('body', -0.62, 0, 0, 0.5, 0.15, { seg: 22, rs: 7 }); }); m.box('body', 0.72, 0, 0, 0.3, 1.72, 0.2, { r: 0.08 }); m.box('body', 0.93, 0.62, 0, 0.42, 0.26, 0.2, { r: 0.08, rz: -0.7 }); }); }); },
    buttonup: d => { top(d, 'paint', -1.4, 0.13, { over: 0.26 }); sleeves(d, 'paint', 'long', 0.13, { cuff: 'paint', cuffH: 0.6 }); d.torso(m => { trunk(m, 'paint', -1.4, 4.5, over(0.19, 0.32), { x: [-0.27, 0.27], th: 0.1 }); buttons(m, 'body', 0, [3.6, 2.6, 1.6], 0.2, 0.12); buttons(m, 'body', 0, [0.6, -0.4], 0.28, 0.12); collar(m, 'paint', 1.3, 4.5, 4.98); for (const x of [-1, 1]) m.at({ x: x * 0.62, y: 4.38, z: -1.42, rz: x * 0.5, rx: -0.25 }, () => m.box('paint', 0, 0, 0, 1.05, 0.55, 0.14, { r: 0.08 })); trunk(m, 'accent', 1.7, 2.75, 0.18, { x: [0.65, 1.55], th: 0.08 }); }); },
    bomber: d => { top(d, 'paint', -1.1, 0.26); sleeves(d, 'paint', 'long', 0.24, { end: 1.75, cuff: 'accent', cuffH: 0.45 }); d.torso(m => { trunk(m, 'accent', -1.75, -1.05, 0.28, { th: 0.26 }); collar(m, 'accent', 1.42, 4.4, 5.05); trunk(m, 'body', -1.7, 4.55, 0.32, { x: [-0.09, 0.09], th: 0.1 }); m.ball('body', 0, 4.1, -1.7, 0.16, { seg: 8 }); for (const x of [-1, 1]) m.at({ x: x * 1.25, y: 0.35, z: -1.58, rz: x * -0.42 }, () => m.box('accent', 0, 0, 0, 0.2, 1.15, 0.16, { r: 0.08 })); }); },
    puffer: d => { d.torso(m => { for (let i = 0; i < 5; i++) blob(m, 'paint', 0, -0.95 + i * 1.18, 0, 4.9 - (i > 3 ? 0.4 : 0), 1.6, 3.65 - (i > 3 ? 0.2 : 0), 0.5); trunk(m, 'accent', -1.6, 4.4, 0.16); collar(m, 'accent', 1.5, 4.3, 5.2); trunk(m, 'body', -1.5, 4.4, 0.5, { x: [-0.1, 0.1], th: 0.2 }); }); d.hole('torso', -1.78, 1.95, { sz: 0.66 }); d.hole('torso', 5.02, 1.28, { sz: 0.82 }); d.cover('arm'); d.arms(m => { for (let i = 0; i < 3; i++) blob(m, 'paint', 0, 0.05 - i * 1.05, 0, 2.35 - i * 0.12, 1.45, 2.35 - i * 0.12, 0.62, 18); }); d.fores(m => { for (let i = 0; i < 2; i++) blob(m, 'paint', 0, -0.35 - i * 1.0, 0, 2.0 - i * 0.1, 1.4, 2.0 - i * 0.1, 0.62, 18); tubeY(m, 'accent', -2.15, -1.6, 0.78); }); d.hole('fores', -2.17, 0.66); },

    gi: d => { d.torso(m => { trunk(m, 'paint', -1.7, 9, over(0.17), { th: 0.2, open: y => 0.02 + 0.95 * soft((y - 1.6) / 3) }); lapels(m, 'body', 0.12, 1.12, 1.3, 4.55, 0.17, 0.14); m.tube('body', [[0.1, 1.35, -1.53], [-0.5, 0.2, -1.54], [-1.0, -1.6, -1.5]], 0.13, { seg: 8 }); trunk(m, 'accent', -0.75, -0.2, 0.34, { th: 0.2 }); m.ball('accent', 0, -0.48, -1.72, 0.32, { seg: 12, sx: 1.2 }); for (const x of [-1, 1]) m.at({ x: x * 0.35, y: -1.25, z: -1.72, rz: x * 0.32 }, () => m.box('accent', 0, 0, 0, 0.32, 1.35, 0.14, { r: 0.06 })); }); sleeves(d, 'paint', 'long', 0.18, { end: 1.35, wide: 0.2 }); skirt(d, 'paint', 1.35, 0.2); d.hole('torso', 4.9, 1.2, { sz: 0.8 }); d.hole('torso', -1.66, 1.9, { sz: 0.62 }); },
    cowboy: d => { top(d, 'paint', -1.4, 0.08); sleeves(d, 'paint', 'long', 0.13, { cuff: 'paint', cuffH: 0.55 }); d.torso(m => { trunk(m, 'accent', -1.0, 4.45, 0.3, { th: 0.2, open: y => 0.75 + 0.3 * soft((y - 1) / 3), lined: true }); buttons(m, 'glow', 0, [2.4, 1.4, 0.4, -0.6], 0.14, 0.11); collar(m, 'body', 1.42, 4.3, 4.95); m.at({ x: 0, y: 4.45, z: -1.62, rx: 0.12 }, () => m.ex('body', [[-1.25, 0.1, 0.1], [1.25, 0.1, 0.1], [0, -1.25, 0.15]], 0.2, { b: 0.07 })); m.at({ x: 1.45, y: 2.7, z: -1.74 }, () => m.ex('steel', star(5, 0.48, 0.24), 0.16, { b: 0.04 })); trunk(m, 'accent', -1.6, -1.1, 0.29, { th: 0.2 }); m.box('steel', 0, -1.35, -1.7, 0.8, 0.55, 0.16, { r: 0.12 }); }); },
    pirate: d => { d.torso(m => { trunk(m, 'body', -1.4, 9, 0.1); trunk(m, 'paint', -1.8, 4.6, 0.28, { th: 0.2, open: y => 0.62 + 0.42 * soft((y - 1.5) / 3) }); for (const x of [-1, 1]) { m.tube('accent', [[x * 0.68, -1.75, -1.66], [x * 0.68, 1.2, -1.68], [x * 1.04, 4.35, -1.5]], 0.11, { seg: 7 }); for (let i = 0; i < 4; i++) m.ball('accent', x * (1.02 + i * 0.06), -0.1 + i * 1.05, -1.7, 0.17, { seg: 10, sz: 0.5 }); } blob(m, 'body', 0, 3.7, -1.5, 1.05, 1.5, 0.5, 0.8); blob(m, 'body', 0, 2.8, -1.48, 0.8, 1.0, 0.45, 0.8); collar(m, 'paint', 1.5, 4.3, 5.05, { z: 0.08 }); trunk(m, 'glass', -1.2, -0.55, 0.36, { th: 0.2 }); m.box('accent', 0, -0.88, -1.8, 0.85, 0.72, 0.16, { r: 0.1 }); m.box('glass', 0, -0.88, -1.88, 0.45, 0.34, 0.1, { r: 0.05 }); }); sleeves(d, 'paint', 'long', 0.2, { end: 1.9 }); d.fores(m => { tubeY(m, 'paint', -1.95, -0.95, 1.08, 1.0); tubeY(m, 'accent', -1.12, -0.9, 1.08); tubeY(m, 'body', -2.35, -1.9, 0.85, 0.7); }); skirt(d, 'paint', 2.6, 0.28, { flare: 0.45, trim: 'accent' }); d.hole('torso', 4.88, 1.22, { sz: 0.8 }); d.shine('accent', 'metal'); },
    plate: d => { d.shine('paint', 'metal'); d.shine('body', 'metal'); d.cover('arm'); d.torso(m => { trunk(m, 'paint', -0.6, 9, 0.24); blob(m, 'paint', 0, 2.5, -0.75, 3.4, 3.4, 2.2, 0.75); trunk(m, 'accent', -2.3, 3.7, 0.52, { x: [-0.95, 0.95], th: 0.4 }); trunk(m, 'accent', -2.3, 3.7, 0.3, { x: [-0.95, 0.95], th: 0.2, back: true }); m.box('body', 0, 2.1, -1.98, 0.3, 2.3, 0.16, { r: 0.05 }); m.box('body', 0, 2.55, -1.98, 1.3, 0.3, 0.16, { r: 0.05 }); trunk(m, 'glass', -1.0, -0.45, 0.6, { th: 0.5 }); m.box('body', 0, -0.72, -2.0, 0.7, 0.6, 0.16, { r: 0.1 }); trunk(m, 'glass', -1.7, -0.6, 0.1); collar(m, 'paint', 1.5, 4.4, 5.1); }); d.arms(m => { for (let i = 0; i < 3; i++) blob(m, 'paint', 0.0, 0.2 - i * 0.62, 0, 2.5 - i * 0.2, 1.15, 2.4 - i * 0.18, 0.75, 20); tubeY(m, 'glass', -LIMB.arm, -1.0, 0.7, 0.75); m.ball('paint', 0, -LIMB.arm, 0, 0.86, { seg: 16 }); }); d.fores((m, k) => { tubeY(m, 'paint', -2.0, 0, 0.98, 0.78); tubeY(m, 'paint', -2.1, -1.85, 1.08); for (let i = 0; i < 2; i++) blob(m, 'paint', k * 0.2, -2.5 - i * 0.35, 0.0, 1.75, 0.6, 1.8, 0.7, 14); }); d.palm('glass', 0.04); d.hole('torso', 4.98, 1.28, { sz: 0.82 }); d.hole('torso', -1.72, 1.9, { sz: 0.64 }); },
    ninja: d => { d.torso(m => { trunk(m, 'paint', -1.7, 9, over(0.16, 0.25), { th: 0.18 }); m.tube('body', [[-1.1, 4.6, -1.25], [-0.2, 2.6, -1.56], [0.9, 0.3, -1.55]], 0.15, { seg: 8 }); m.tube('body', [[1.1, 4.6, -1.25], [0.45, 3.2, -1.54], [0.0, 2.4, -1.55]], 0.15, { seg: 8 }); trunk(m, 'accent', -0.95, -0.1, 0.32, { th: 0.2 }); m.at({ x: 1.5, y: -0.55, z: -1.68 }, () => { m.ball('accent', 0, 0, 0, 0.34, { seg: 12 }); strand(m, 'accent', [[0, 0, 0], [0.2, -0.9, -0.1], [0.1, -1.9, -0.05]], [0.18, 0.3, 0.26], { flat: 0.35, seg: 8 }); strand(m, 'accent', [[0, 0, 0], [0.55, -0.7, -0.05], [0.7, -1.4, 0]], [0.18, 0.28, 0.24], { flat: 0.35, seg: 8 }); }); m.at({ x: 0, y: 1.9, z: 1.85, rz: -0.72 }, () => { m.box('glass', 0, -0.7, 0, 0.42, 5.6, 0.34, { r: 0.12 }); m.box('steel', 0, 2.2, 0, 0.85, 0.16, 0.6, { r: 0.05 }); m.cyl('accent', 0, 2.25, 0, 1.55, 0.2, { axis: 'y', seg: 12 }); m.ball('steel', 0, 3.85, 0, 0.22, { seg: 10 }); }); m.at({ x: 0, y: 1.9, z: 0 }, () => m.tube('glass', [[1.75, 2.35, 1.2], [1.6, 2.5, -1.0], [0, 0.4, -1.58], [-1.95, -1.6, -1.2], [-2.1, -1.8, 0.8]], 0.12, { seg: 7 })); collar(m, 'paint', 1.36, 4.4, 5.0); }); sleeves(d, 'paint', 'long', 0.14, { end: 1.0 }); d.fores((m, k) => { for (let i = 0; i < 4; i++) tubeY(m, 'body', -2.15 + i * 0.42, -1.75 + i * 0.42, 0.78 + i * 0.02, 0.8 + i * 0.02, { b: 0.1 }); }); d.palm('paint', 0.03); d.hole('torso', 4.9, 1.15, { sz: 0.8 }); d.hole('torso', -1.68, 1.9, { sz: 0.64 }); },
    samurai: d => { d.torso(m => { trunk(m, 'body', -1.6, 9, 0.1); for (let i = 0; i < 5; i++) { trunk(m, i % 2 ? 'body' : 'paint', -1.35 + i * 1.02, -0.2 + i * 1.02, 0.34 - i * 0.01, { th: 0.24 }); trunk(m, 'accent', -0.42 + i * 1.02, -0.3 + i * 1.02, 0.37, { th: 0.1 }); } for (const x of [-1, 1]) m.tube('accent', [[x * 1.15, 3.7, -1.72], [x * 1.2, 4.75, -1.1], [x * 1.2, 4.95, 0], [x * 1.15, 4.6, 1.3], [x * 1.1, 3.7, 1.7]], 0.17, { seg: 8 }); trunk(m, 'accent', -0.95, -0.4, 0.46, { th: 0.2 }); m.ball('accent', 0, -0.68, -1.9, 0.3, { seg: 12, sx: 1.4 }); m.pin('accent', 0, 2.4, 0.2, 0.5, { z: -1.72 }); collar(m, 'accent', 1.32, 4.4, 4.95); }); sleeves(d, 'body', 'long', 0.14, { end: 1.9 }); d.arms((m, k) => { for (let i = 0; i < 4; i++) m.at({ x: k * (0.62 + i * 0.09), y: 0.35 - i * 0.62, z: 0, rz: k * 0.16 }, () => { m.box(i % 2 ? 'body' : 'paint', 0, 0, 0, 0.95, 0.66, 2.35, { r: 0.12, b: 0.08 }); m.box('accent', k * 0.03, -0.3, 0, 0.96, 0.1, 2.38, { r: 0.03 }); }); }); d.fores((m, k) => { m.at({ x: k * 0.25, y: -1.05, z: -0.15 }, () => { m.box('paint', 0, 0, 0, 1.35, 1.5, 1.5, { r: 0.2, b: 0.2, bs: 3 }); }); tubeY(m, 'accent', -1.95, -1.72, 0.86); tubeY(m, 'accent', -0.42, -0.2, 0.9); }); d.palm('body', 0.03); d.hang((x, y, z) => y < -2.4 || y > 0.5 ? 1 : Math.min(1, (1.08 + 0.19 * Math.max(0, -y) + Math.max(0, -1.7 - y)) / Math.hypot(x, z))); d.thighs((m, k) => { m.at({ x: 0, sz: 1 }, () => { for (let i = 0; i < 3; i++) { m.lathe(i % 2 ? 'body' : 'paint', [[-0.5 - i * 0.62, 1.42 + i * 0.12], [0.22 - i * 0.62, 1.28 + i * 0.12], [0.22 - i * 0.62, 0.95], [-0.48 - i * 0.62, 0.95], [-0.5 - i * 0.62, 1.42 + i * 0.12]], { axis: 'y', seg: 8, crease: 0.4 }); tubeY(m, 'accent', -0.54 - i * 0.62, -0.42 - i * 0.62, 1.45 + i * 0.12, 1.45 + i * 0.12, { seg: 8 }); } }); }); d.hole('torso', 4.88, 1.15, { sz: 0.8 }); },
    chef: d => { top(d, 'paint', -1.7, 0.16, { over: 0.26 }); sleeves(d, 'paint', 'long', 0.16, { end: 1.95, cuff: 'paint', cuffH: 0.7 }); d.fores(m => tubeY(m, 'accent', -1.32, -1.2, 0.93)); d.torso(m => { trunk(m, 'paint', -1.7, 4.4, over(0.24, 0.34), { x: [-1.15, 1.0], th: 0.1 }); m.tube('accent', [[-1.15, 4.35, -1.45], [-1.18, 1.4, -1.6], [-1.17, 0, -1.67], [-1.16, -1.65, -1.65]], 0.06, { seg: 6 }); for (const x of [-0.75, 0.65]) buttons(m, 'body', x, [3.1, 2.1, 1.1, 0.1], 0.26, 0.15); collar(m, 'accent', 1.44, 4.4, 4.98); for (const [x, r] of [[-1, 0.5], [1, -0.35]]) m.at({ x: x * 0.28, y: 4.1, z: -1.68, rz: r }, () => m.box('accent', 0, -0.3, 0, 0.46, 0.95, 0.14, { r: 0.08 })); m.ball('accent', 0, 4.4, -1.62, 0.28, { seg: 10 }); }); },
    skater: d => { top(d, 'paint', -1.75, 0.17, { over: 0.27 }); sleeves(d, 'accent', 'long', 0.1, { cuff: 'accent' }); d.arms(m => { limb(m, 'paint', -2.0, 1.12, 1.0, { up: 1 }); }); d.torso(m => { collar(m, 'body', 1.32, 4.48, 4.92); m.at({ x: 0, y: 2.0, z: -1.58 }, () => { m.pin('body', 0, 0, 0.12, 1.0, {}); for (const x of [-1, 1]) m.ball('accent', x * 0.36, 0.25, -0.06, 0.16, { seg: 10, sy: 1.5, sz: 0.5 }); m.tube('accent', [[-0.55, -0.25, -0.08], [0, -0.62, -0.08], [0.55, -0.25, -0.08]], 0.09, { seg: 6 }); }); }); },
    biker: d => { top(d, 'paint', -1.45, 0.24, { over: 0.28 }); sleeves(d, 'paint', 'long', 0.2, { end: 1.95 }); d.fores(m => { tubeY(m, 'accent', -1.98, -1.86, 0.9); m.box('accent', 0, -1.4, -0.82, 0.12, 0.9, 0.1, { r: 0.04 }); }); d.arms((m, k) => { m.at({ x: -k * 0.1, y: 1.0, z: 0, rz: -k * 0.12 }, () => m.box('paint', 0, 0, 0, 1.0, 0.16, 0.75, { r: 0.08 })); m.ball('accent', k * 0.22, 1.08, 0, 0.12, { seg: 8 }); for (let i = 0; i < 3; i++) tubeY(m, 'paint', -2.5 + i * 0.32, -2.28 + i * 0.32, 0.92, 0.92, { b: 0.1 }); }); d.torso(m => { m.tube('accent', [[0.62, 3.9, -1.58], [0.3, 1.5, -1.64], [-0.15, -1.4, -1.62]], 0.08, { seg: 6 }); trunk(m, 'body', 2.6, 4.7, 0.3, { open: null, x: [-0.42, 0.42], th: 0.1 }); for (const x of [-1, 1]) { m.at({ x: x * 0.98, y: 3.55, z: -1.62, rz: x * -0.32 }, () => m.ex('paint', [[-0.5, 1.0, 0.1], [0.42, 1.0, 0.1], [0.5, -0.2, 0.1], [-0.05 * x, -1.0, 0.1], [-0.5, -0.2, 0.1]], 0.2, { b: 0.06 })); m.ball('accent', x * 1.05, 4.25, -1.72, 0.1, { seg: 8 }); m.at({ x: x * 1.3, y: 0.3, z: -1.62, rz: x * -0.5 }, () => m.box('accent', 0, 0, 0, 0.95, 0.12, 0.12, { r: 0.04 })); } collar(m, 'paint', 1.48, 4.35, 5.1); trunk(m, 'paint', -1.75, -1.15, 0.33, { th: 0.26 }); m.box('accent', 0.1, -1.45, -1.76, 0.75, 0.6, 0.14, { r: 0.08 }); m.box('glass', 0.1, -1.45, -1.82, 0.42, 0.28, 0.1, { r: 0.04 }); m.at({ x: 0, y: 1.8, z: 1.66 }, () => m.ex('accent', star(5, 1.05, 0.46), 0.14, { b: 0.04 })); }); d.shine('accent', 'metal'); },
    space: d => { top(d, 'paint', -1.9, 0.38, { th: 0.3, over: 0.46 }); sleeves(d, 'paint', 'long', 0.32, { end: 1.9 }); d.arms(m => { tubeY(m, 'accent', -1.55, -1.15, 1.16); m.ball('paint', 0, -LIMB.arm, 0, 1.06, { seg: 16 }); }); d.fores(m => tubeY(m, 'accent', -1.98, -1.6, 1.04)); d.palm('glass', 0.1); d.torso(m => { collar(m, 'accent', 1.75, 4.55, 5.15); m.box('body', 0, 2.1, -1.95, 2.3, 1.7, 0.6, { r: 0.15, b: 0.1 }); m.box('glass', -0.45, 2.45, -2.26, 0.95, 0.55, 0.1, { r: 0.08 }); for (const [x, c] of [[0.45, 'accent'], [0.85, 'glow']]) m.ball(c, x, 2.45, -2.26, 0.16, { seg: 10, sz: 0.6 }); for (let i = 0; i < 3; i++) m.box(i === 1 ? 'accent' : 'glow', -0.65 + i * 0.65, 1.65, -2.26, 0.42, 0.22, 0.12, { r: 0.04 }); for (const x of [-1, 1]) m.tube('glass', [[x * 0.85, 1.35, -2.15], [x * 1.5, 0.5, -2.1], [x * 2.2, 0.7, -0.9], [x * 2.2, 1.4, 1.2]], 0.15, { seg: 8 }); m.box('paint', 0, 1.7, 2.45, 3.5, 4.9, 1.5, { r: 0.35, b: 0.25, bs: 3 }); m.box('body', 0, 0.6, 3.2, 2.2, 1.2, 0.14, { r: 0.1 }); m.box('accent', 0, 2.9, 3.2, 2.2, 0.3, 0.14, { r: 0.08 }); trunk(m, 'accent', -1.95, -1.5, 0.52, { th: 0.4 }); }); },
    suit: d => { d.torso(m => { trunk(m, 'body', -1.4, 9, 0.1); trunk(m, 'paint', -1.9, 4.65, 0.26, { th: 0.2, open: y => 0.03 + 0.92 * soft((y - 0.9) / 3.4) }); for (const x of [-1, 1]) { m.at({ x: x * 0.98, y: 2.75, z: -1.62, rz: x * -0.27 }, () => m.ex('paint', x > 0 ? [[-0.3, 1.75, 0.05], [0.3, 1.75, 0.05], [0.62, 0.85, 0.05], [0.3, 0.7, 0.05], [-0.22, -1.8, 0.05]] : [[0.3, 1.75, 0.05], [0.22, -1.8, 0.05], [-0.3, 0.7, 0.05], [-0.62, 0.85, 0.05], [-0.3, 1.75, 0.05]], 0.18, { b: 0.05 })); } m.at({ x: 0, y: 2.6, z: -1.52 }, () => m.ex('accent', [[-0.17, 1.55], [0.17, 1.55], [0.32, -0.9, 0.05], [0, -1.4], [-0.32, -0.9, 0.05]], 0.14, { b: 0.05 })); m.ball('accent', 0, 4.25, -1.55, 0.27, { seg: 12 }); collar(m, 'body', 1.32, 4.45, 5.0); collar(m, 'paint', 1.5, 4.3, 4.85, { z: 0.12 }); buttons(m, 'glass', 0.12, [0.45, -0.5], 0.3, 0.16); m.at({ x: 1.42, y: 2.35, z: -1.68, rz: 0.12 }, () => { m.box('glow', 0, 0.12, 0, 0.62, 0.3, 0.1, { r: 0.03 }); m.box('paint', 0, -0.08, -0.03, 0.75, 0.14, 0.1, { r: 0.03 }); }); m.ball('accent', -1.35, 3.4, -1.72, 0.2, { seg: 10 }); }); d.torso(m => { for (const b of [false, true]) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.6; if (b || Math.abs(x) > 0.5) trunk(m, 'glow', b || Math.abs(x) > 1 ? -1.85 : -1.85, b ? 4.3 : Math.abs(x) > 1.2 ? 2.0 : 0.6, 0.275, { x: [x - 0.025, x + 0.025], th: 0.05, back: b }); } }, 1); sleeves(d, 'paint', 'long', 0.2, { end: 1.9 }); d.fores(m => tubeY(m, 'body', -2.1, -1.8, 0.76)); skirt(d, 'paint', 0.95, 0.24, { flare: 0.12 }); d.hole('torso', 4.88, 1.2, { sz: 0.8 }); },
    royal: d => { d.torso(m => { trunk(m, 'accent', -1.9, 9, 0.12); trunk(m, 'paint', -1.95, 4.5, 0.3, { th: 0.2, open: y => 0.55 + 0.3 * soft((y - 2) / 2) }); for (const x of [-1, 1]) m.tube('accent', [[x * 0.72, -1.9, -1.6], [x * 0.7, 1.0, -1.66], [x * 0.95, 4.0, -1.52]], 0.24, { seg: 9 }); buttons(m, 'body', 0, [3.0, 2.1, 1.2, 0.3], 0.16, 0.16); trunk(m, 'body', -1.05, -0.55, 0.4, { th: 0.2 }); m.at({ sz: 0.8 }, () => m.lathe('accent', [[3.5, 2.75], [3.9, 2.85], [4.5, 2.35], [5.0, 1.55], [5.0, 1.1], [3.5, 1.2]], { axis: 'y', seg: 34, crease: 0.9 })); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; m.ball('glass', Math.sin(a) * (2.72 - (i % 2) * 0.32), 4.0 + (i % 2) * 0.55, -Math.cos(a) * (2.16 - (i % 2) * 0.24), 0.14, { seg: 8, sy: 1.5 }); } m.ball('body', 0, 3.75, -2.3, 0.36, { seg: 14, sz: 0.6 }); m.at({}, () => plate(m, 'paint', (u, v) => { const w = (u - 0.5) * 2, y = 4.0 - v * 9.6; return [w * (2.0 + v * 1.1), y, 1.75 + 1.15 * v ** 0.8 - w * w * (0.9 - 0.4 * v) + Math.sin(u * PI * 5) * 0.12 * v]; }, 20, 8, 0.2, { hang: true, flip: true })); m.at({}, () => plate(m, 'accent', (u, v) => { const w = (u - 0.5) * 2, y = -5.35 - v * 0.75; return [w * 3.16, y, 2.84 + 0.1 * v - w * w * 0.5 + Math.sin(u * PI * 5) * 0.12]; }, 20, 1, 0.36, { hang: true, flip: true })); }); sleeves(d, 'paint', 'long', 0.22, { end: 1.8, wide: 0.15 }); d.fores(m => { tubeY(m, 'accent', -1.95, -1.35, 1.14, 1.1, { b: 0.18 }); }); d.shine('body', 'metal'); d.hole('torso', 5.0, 1.15, { sz: 0.8 }); }
  };
  garments.shirt = shirt;

  /* ---------- trousers ---------- */
  const TOP = -0.62;
  const seat = (d, s, y1, g, o = {}) => { d.cover('hips'); d.torso(m => trunk(m, s, -9, y1, y => g - 0.62 * soft((-1.25 - y) / 0.95), { th: g + 0.02 })); if (o.band) d.torso(m => trunk(m, o.band, y1 - (o.h || 0.42), y1 + 0.04, g + 0.05, { th: g + 0.08 })); d.hole('torso', y1 + 0.03, 1.94, { sz: 0.65 }); };
  /* Upper part of a trouser leg: as deep as the seat at the top, round at the bottom. r1 = radius at y. */
  const onThigh = (r0, r1, h, a, y = -LIMB.thigh, k = 1) => { const t = soft((-h - 0.5) / 2.2), rx = mix(r0, r1, unit(h / y)), rz = mix(1.46 + (r0 - 1) * 0.4, rx, t), e = mix(0.66, 1, t); return [pow(Math.sin(a), e) * rx * k, h, -pow(Math.cos(a), e) * rz * k]; };
  /* Skin over rings of points; at(h, a, k) = the point at height h, angle a, k times as far out. */
  const wrap = (m, s, rows, at) => {
    const seg = 28, l = [], R = rows.map(([h, k]) => Array.from({ length: seg + 1 }, (_, i) => at(h, i / seg * 2 * PI, k))).reverse();
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) quad(l, R[i][j], R[i + 1][j], R[i + 1][j + 1], R[i][j + 1]);
    return m.add(s, geo(l), null, 0.95);
  };
  const thigh = (m, s, r0, r1, y = -LIMB.thigh, round) => wrap(m, s, [...[[0.45, 0.4], [0.45, 1], [-0.2, 1], [-0.75, 1], [-1.3, 1], [-1.85, 1], [-2.5, 1], [-3.1, 1]].filter(q => q[0] > y + 0.3), [y, 1], ...(round ? [18, 36, 54, 72, 90].map(a => [y - r1 * Math.sin(a * PI / 180), Math.cos(a * PI / 180)]) : [[y, 0.9]])], (h, a, k) => onThigh(r0, r1, h, a, y, k));
  /* Trouser legs down to y on the shin; r0 hip, r1 knee, r2 hem. */
  const legs = (d, s, r0, r1, r2, end = 3.35, o = {}) => { d.cover('thigh'); d.thighs(m => { thigh(m, s, r0, r1, -LIMB.thigh, true); }); d.shins(m => { limb(m, s, -end, r2, r1, { up: 1 }); if (o.cuff) tubeY(m, o.cuff, -end - 0.06, -end + (o.h || 0.45), r2 + 0.08, r2 + 0.08, { b: 0.08 }); }); d.hole('shins', -end - 0.07, r2 - 0.06); };
  const short = (d, s, y, r0, r1, o = {}) => { d.thighs(m => { thigh(m, s, r0, r1, -y); if (o.hem) tubeY(m, o.hem, -y - 0.05, -y + (o.h || 0.3), r1 + 0.05); }); d.hole('thighs', -y - 0.06, r1 - 0.08); };
  const cords = (d, s, y, g) => d.torso(m => { for (const x of [-1, 1]) { strand(m, s, [[x * 0.12, y, -1.38 - g], [x * 0.3, y - 0.5, -1.5 - g], [x * 0.26, y - 1.05, -1.48 - g]], [0.07, 0.07, 0.07], { seg: 6 }); m.ball(s, x * 0.26, y - 1.1, -1.48 - g, 0.11, { seg: 8 }); } });
  const pants = {
    jeans: d => { seat(d, 'paint', TOP, 0.15, { band: 'accent', h: 0.4 }); legs(d, 'paint', 1.0, 0.94, 0.98, 3.3, { cuff: 'accent', h: 0.5 }); d.torso(m => { m.ball('body', 0, TOP - 0.18, -1.56, 0.15, { seg: 10, sz: 0.5 }); for (const x of [-1, 1]) { trunk(m, 'accent', -1.95, -1.1, 0.17, { x: [x > 0 ? 0.45 : -1.45, x > 0 ? 1.45 : -0.45], th: 0.08, back: true }); m.tube('accent', [[x * 0.75, TOP - 0.42, -1.5], [x * 1.15, -1.45, -1.52], [x * 1.85, -1.55, -1.25]], 0.05, { seg: 5 }); } }); },
    joggers: d => { seat(d, 'paint', TOP, 0.17, { band: 'accent', h: 0.5 }); legs(d, 'paint', 1.06, 0.98, 0.84, 3.2, { cuff: 'accent', h: 0.62 }); cords(d, 'body', TOP - 0.2, 0.22); },
    shorts: d => { seat(d, 'paint', TOP, 0.16, { band: 'accent', h: 0.4 }); short(d, 'paint', 2.9, 1.06, 1.24, { hem: 'accent', h: 0.24 }); d.thighs((m, k) => m.box('accent', k * 1.1, -1.5, 0, 0.2, 0.95, 0.95, { r: 0.1 })); },
    track: d => { seat(d, 'paint', TOP, 0.15, { band: 'accent', h: 0.45 }); legs(d, 'paint', 1.02, 0.96, 0.92, 3.4); for (const w of ['thighs', 'shins']) d[w]((m, k) => { for (const z of [-0.2, 0.2]) m.box('body', k * (w === 'thighs' ? 0.965 : 0.915), w === 'thighs' ? -1.95 : -1.75, z, 0.14, w === 'thighs' ? 4.0 : 3.4, 0.16, { r: 0.02, rz: k * 0.012 }); }); cords(d, 'body', TOP - 0.2, 0.2); },
    cargo: d => { seat(d, 'paint', TOP, 0.18, { band: 'accent', h: 0.4 }); legs(d, 'paint', 1.08, 1.02, 0.9, 3.25, { cuff: 'accent', h: 0.3 }); d.thighs((m, k) => { m.box('accent', k * 1.08, -2.0, 0, 0.42, 1.45, 1.3, { r: 0.12, b: 0.08 }); m.box('accent', k * 1.16, -1.42, 0, 0.42, 0.42, 1.4, { r: 0.08, b: 0.06 }); m.ball('body', k * 1.38, -1.5, 0, 0.1, { seg: 8 }); }); d.torso(m => { trunk(m, 'body', TOP - 0.4, TOP - 0.02, 0.26, { th: 0.12 }); m.box('steel', 0, TOP - 0.2, -1.64, 0.6, 0.44, 0.12, { r: 0.08 }); }); },
    swim: d => { seat(d, 'paint', TOP - 0.1, 0.14, { band: 'accent', h: 0.3 }); short(d, 'paint', 1.7, 1.03, 1.2); d.thighs((m, k) => m.box('accent', k * 1.1, -0.85, 0, 0.12, 1.65, 0.3, { r: 0.03, rz: k * -0.1 })); cords(d, 'accent', TOP - 0.3, 0.18); },
    baggy: d => { seat(d, 'paint', TOP, 0.22, { band: 'accent', h: 0.42 }); legs(d, 'paint', 1.18, 1.26, 1.3, 3.55, { cuff: 'accent', h: 0.26 }); },

    chaps: d => { seat(d, 'paint', TOP, 0.15); legs(d, 'paint', 1.0, 0.93, 0.9, 3.4); d.torso(m => { trunk(m, 'accent', TOP - 0.5, TOP + 0.05, 0.22, { th: 0.2 }); m.box('body', 0, TOP - 0.22, -1.62, 0.85, 0.6, 0.16, { r: 0.12 }); for (const x of [-1, 1]) trunk(m, 'accent', -2.2, TOP - 0.3, 0.2, { x: x > 0 ? [0.55, 1.9] : [-1.9, -0.55], th: 0.12 }); }); d.thighs((m, k) => { m.lathe('accent', [[-LIMB.thigh, 1.12], [0.3, 1.14], [0.3, 0.9], [-LIMB.thigh, 0.9], [-LIMB.thigh, 1.12]], { axis: 'y', seg: 20, from: k > 0 ? -0.5 : -PI * 0.84 + 0.02, arc: PI * 1.3 }); for (let i = 0; i < 7; i++) m.at({ x: k * 1.18, y: -0.6 - i * 0.5, z: 0.1, rz: k * 0.7 }, () => m.box('accent', 0, -0.2, 0, 0.12, 0.55, 0.3, { r: 0.04 })); }); d.shins((m, k) => { m.lathe('accent', [[-3.1, 1.3], [0.2, 1.08], [0.2, 0.86], [-3.1, 0.86], [-3.1, 1.3]], { axis: 'y', seg: 20, from: k > 0 ? -0.5 : -PI * 0.84 + 0.02, arc: PI * 1.3 }); for (let i = 0; i < 6; i++) m.at({ x: k * 1.18, y: -0.3 - i * 0.5, z: 0.1, rz: k * 0.7 }, () => m.box('accent', 0, -0.2, 0, 0.12, 0.55, 0.3, { r: 0.04 })); m.ball('body', k * 1.18, -1.2, -0.45, 0.17, { seg: 10 }); }); d.shine('body', 'metal'); },
    breeches: d => { seat(d, 'paint', TOP, 0.18, { band: 'accent', h: 0.4 }); d.cover('thigh', 'shin'); d.thighs(m => { wrap(m, 'paint', [[0.45, 0.4], [0.45, 1], [0, 1], [-0.6, 1.02], [-1.4, 1.08], [-2.2, 1.13], [-2.8, 1.14], [-3.3, 1.08], [-3.65, 0.97], [-3.9, 0.8], [-4, 0.5]], (h, a, k) => onThigh(1.06, 1.14, h, a, -LIMB.thigh, k)); }); d.shins((m, k) => { tubeY(m, 'accent', -0.75, -0.3, 0.98); tubeY(m, 'paint', -0.5, 0, 0.9, 0.98); tubeY(m, 'body', -LIMB.shin, -0.5, 0.76, 0.84); m.ball('accent', k * 0.95, -0.52, 0, 0.2, { seg: 10 }); }); d.hole('shins', -3.72, 0.66); },
    greaves: d => { d.shine('paint', 'metal'); d.shine('body', 'metal'); seat(d, 'accent', TOP, 0.15); d.cover('thigh', 'shin'); d.thighs(m => { thigh(m, 'accent', 0.98, 0.84); tubeY(m, 'paint', -3.2, -1.25, 1.02, 1.18, { b: 0.1 }); tubeY(m, 'body', -1.42, -1.2, 1.24); blob(m, 'paint', 0, -LIMB.thigh, -0.18, 2.1, 1.35, 2.0, 0.8, 18); m.ball('body', 0, -LIMB.thigh, -1.18, 0.24, { seg: 10 }); }); d.shins(m => { tubeY(m, 'paint', -3.3, -0.5, 0.92, 1.04, { b: 0.1 }); m.box('paint', 0, -1.9, -0.95, 0.24, 2.5, 0.3, { r: 0.05 }); tubeY(m, 'accent', -3.7, -3.2, 0.78); }); d.hole('shins', -3.72, 0.66); },
    ninjapants: d => { seat(d, 'paint', TOP, 0.16); d.cover('thigh', 'shin'); d.thighs((m, k) => { thigh(m, 'paint', 1.04, 1.12, -LIMB.thigh, true); if (k > 0) { tubeY(m, 'body', -2.75, -2.45, 1.19); m.box('body', 1.15, -2.4, 0, 0.45, 1.1, 1.0, { r: 0.1 }); for (const z of [-0.25, 0.25]) m.box('steel', 1.2, -1.75, z, 0.16, 0.7, 0.12, { r: 0.03 }); } }); d.shins(m => { limb(m, 'paint', -1.1, 0.95, 1.12, { up: 1 }); for (let i = 0; i < 6; i++) tubeY(m, 'body', -3.65 + i * 0.44, -3.23 + i * 0.44, 0.84 + i * 0.022, 0.86 + i * 0.022, { b: 0.1 }); tubeY(m, 'accent', -1.12, -0.88, 1.03); }); d.hole('shins', -3.67, 0.72); },
    hakama: d => { seat(d, 'paint', TOP, 0.2, { band: 'accent', h: 0.5 }); d.cover('thigh', 'shin'); const pleat = (m, y0, y1, r0, r1) => { const n = 60, l = [], P = (a, y, r) => [Math.sin(a) * r, y, -Math.cos(a) * r]; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, k = j => 1 - 0.07 * (j % 4 === 0 ? 1 : (j % 4) === 1 ? 0.4 : 0); quad(l, P(a, y0, r0 * k(i)), P(a, y1, r1 * k(i)), P(b, y1, r1 * k(i + 1)), P(b, y0, r0 * k(i + 1))); quad(l, [0, y0 + 0.15, 0], P(a, y0, r0 * k(i)), P(b, y0, r0 * k(i + 1)), [0, y0 + 0.15, 0]); } m.add('paint', geo(l), null, 0.4); }; d.thighs(m => { thigh(m, 'paint', 1.08, 1.2, -2.2); pleat(m, -LIMB.thigh - 0.2, -1.35, 1.34, 1.2); }); d.shins(m => { pleat(m, -3.1, 0.55, 1.52, 1.3); tubeY(m, 'accent', -LIMB.shin, -2.9, 0.74); }); d.hole('shins', -3.1, 1.3); },
    leather: d => { seat(d, 'paint', TOP, 0.15, { band: 'accent', h: 0.42 }); legs(d, 'paint', 1.0, 0.92, 0.88, 3.4); d.thighs((m, k) => { for (let i = 0; i < 3; i++) m.at({ x: 0, y: -3.0 + i * 0.36, z: -0.66 }, () => m.box('accent', 0, 0, 0, 1.25, 0.26, 0.62, { r: 0.1, b: 0.1 })); m.box('accent', k * 0.96, -1.7, 0, 0.14, 3.2, 0.12, { r: 0.03 }); }); d.torso(m => { m.tube('body', [[1.0, TOP - 0.3, -1.6], [1.55, -1.7, -1.62], [2.1, -1.5, -0.7], [2.15, TOP - 0.3, 0.5]], 0.08, { seg: 6, n: 30 }); m.box('body', 0, TOP - 0.2, -1.6, 0.6, 0.5, 0.14, { r: 0.08 }); }); d.shine('body', 'metal'); },
    spacepants: d => { seat(d, 'paint', TOP, 0.34, { band: 'body', h: 0.5 }); legs(d, 'paint', 1.2, 1.14, 1.08, 3.4); d.thighs((m, k) => { tubeY(m, 'accent', -3.1, -2.7, 1.24); m.box('body', k * 1.12, -1.7, 0, 0.4, 1.0, 1.1, { r: 0.1 }); }); d.shins(m => { m.box('body', 0, -0.35, -1.0, 1.2, 1.1, 0.36, { r: 0.18, b: 0.1 }); tubeY(m, 'accent', -2.5, -2.15, 1.16); }); },
    suitpants: d => { seat(d, 'paint', TOP, 0.15, { band: 'accent', h: 0.36 }); legs(d, 'paint', 1.02, 0.96, 0.98, 3.5); const A = Array.from({ length: 8 }, (_, i) => (i + 0.5) / 8 * 2 * PI); d.thighs(m => A.forEach(a => m.tube('glow', [-0.4, -1.3, -2.2, -3.8].map(y => onThigh(1.02, 0.96, y, a)), 0.03, { n: 6, seg: 4 })), 1); d.shins(m => A.forEach(a => m.at({ ry: -a }, () => m.box('glow', 0, -1.52, -0.97, 0.06, 3.05, 0.05, { b: 0 }))), 1); }
  };
  garments.pants = pants;

  /* ---------- shoes ---------- */
  const GROUND = -4.68, FT = { x: 0, z: -0.45 };
  /* Flat slab in the outline of a foot. */
  const sole = (m, s, y0, y1, w = 1.86, l = 2.85, o = {}) => m.at({ x: 0, y: (y0 + y1) / 2, z: FT.z + (o.z || 0), rx: PI / 2 }, () => { const P = []; for (let i = 0; i < 30; i++) { const a = i / 30 * 2 * PI; P.push([pow(Math.cos(a), 0.72) * w / 2, pow(Math.sin(a), 0.72) * l / 2]); } m.ex(s, P, y1 - y0, { b: Math.min(0.06, (y1 - y0) / 3), crease: 0.8 }); });
  const upper = (m, s, g = 0.08, o = {}) => blob(m, s, 0, -4.02 + (o.y || 0), FT.z + (o.z || 0), 1.72 + g * 2, 1.2 + g + (o.h || 0), 2.62 + g * 2 + (o.l || 0), 0.66, 22);
  const shaft = (d, s, y, r0, r1, o = {}) => { d.shins(m => { tubeY(m, s, -4.0, y, r0, r1, { seg: 20 }); if (o.rim) tubeY(m, o.rim, y - 0.18, y + 0.1, r1 + 0.06); }); d.hole('shins', y + (o.rim ? 0.11 : 0.02), r1 - 0.1); };
  const laces = (m, s, n, y, z, dy, dz, w = 0.72) => { for (let i = 0; i < n; i++) m.box(s, 0, y + i * dy, z + i * dz, w, 0.13, 0.13, { r: 0.05 }); };
  const shod = (d, fn) => { d.cover('foot'); d.shins(fn); };
  const shoes = {
    sneaker: d => { shod(d, (m, k) => { sole(m, 'accent', GROUND, -4.3, 1.98, 2.98); upper(m, 'paint', 0.1); m.at({ x: 0, y: -4.25, z: -1.5 }, () => blob(m, 'accent', 0, 0, 0, 1.75, 0.62, 0.95, 0.7, 16)); laces(m, 'glow', 3, -3.42, -1.02, -0.13, -0.26); for (const x of [-1, 1]) m.at({ x: x * 0.93, y: -3.98, z: -0.3, rx: 0.6 }, () => m.box('body', 0, 0, 0, 0.16, 0.26, 1.15, { r: 0.05 })); m.at({ x: 0, y: -3.35, z: -0.72, rx: -0.5 }, () => m.box('paint', 0, 0, 0, 0.9, 0.7, 0.2, { r: 0.12 })); }); shaft(d, 'paint', -3.25, 0.98, 0.92, { rim: 'body' }); },
    boot: d => { shod(d, m => { sole(m, 'accent', GROUND, -4.28, 2.0, 3.0); m.at({ x: 0, y: -4.45, z: 0.72 }, () => m.box('accent', 0, 0, 0, 1.6, 0.45, 0.7, { r: 0.1 })); upper(m, 'paint', 0.12); laces(m, 'body', 5, -3.6, -1.18, 0.24, 0.07, 0.8); }); shaft(d, 'paint', -2.45, 0.98, 0.98, { rim: 'accent' }); },
    loafer: d => { shod(d, m => { sole(m, 'accent', GROUND, -4.42, 1.92, 2.95); m.at({ x: 0, y: -4.5, z: 0.65 }, () => m.box('accent', 0, 0, 0, 1.5, 0.36, 0.75, { r: 0.1 })); upper(m, 'paint', 0.08, { y: -0.08, h: -0.1 }); m.at({ x: 0, y: -3.72, z: -1.0, rx: 0.42 }, () => { m.box('paint', 0, 0, 0, 1.4, 0.2, 0.55, { r: 0.08 }); m.box('body', 0, 0.12, 0, 0.7, 0.12, 0.2, { r: 0.05 }); }); }); shaft(d, 'paint', -3.55, 0.95, 0.88); d.shine('body', 'metal'); },
    flipflop: d => { d.shins(m => { sole(m, 'paint', GROUND - 0.02, -4.44, 1.95, 2.95); for (const x of [-1, 1]) m.tube('accent', [[0, -3.72, -1.45], [x * 0.55, -3.55, -0.95], [x * 0.9, -3.95, -0.2], [x * 0.93, -4.4, 0.05]], 0.11, { seg: 7 }); m.ball('accent', 0, -3.72, -1.45, 0.16, { seg: 8 }); }); },
    rainboot: d => { shod(d, m => { sole(m, 'accent', GROUND, -4.32, 2.02, 3.05); upper(m, 'paint', 0.14); }); shaft(d, 'paint', -1.9, 1.0, 1.08, { rim: 'accent' }); },
    hightop: d => { shod(d, m => { sole(m, 'accent', GROUND, -4.28, 1.98, 2.98); upper(m, 'paint', 0.09); blob(m, 'accent', 0, -4.2, -1.42, 1.8, 0.72, 1.05, 0.7, 16); laces(m, 'body', 5, -3.58, -1.12, 0.22, 0.09, 0.66); }); shaft(d, 'paint', -2.65, 0.96, 0.95, { rim: 'accent' }); d.shins((m, k) => m.at({ x: k * 0.94, y: -3.2, z: 0.05, ry: PI / 2 }, () => m.pin('accent', 0, 0, 0.12, 0.34, {}))); },
    slipper: d => shod(d, m => { sole(m, 'accent', GROUND, -4.45, 1.95, 2.95); blob(m, 'paint', 0, -3.95, -0.42, 2.1, 1.5, 3.0, 0.8); for (const x of [-1, 1]) { m.at({ x: x * 0.42, y: -3.35, z: -0.85, rx: 0.55, rz: x * -0.14 }, () => { blob(m, 'paint', 0, 0.6, 0, 0.55, 1.6, 0.32, 0.9, 14); blob(m, 'body', 0, 0.62, -0.1, 0.3, 1.15, 0.2, 0.9, 12); }); m.ball('glass', x * 0.4, -3.75, -1.72, 0.13, { seg: 8 }); } m.ball('body', 0, -4.0, -1.92, 0.17, { seg: 10 }); m.ball('accent', 0, -3.9, 1.1, 0.42, { seg: 12 }); }),
    skate: d => { shod(d, m => { m.at({ y: 0.34 }, () => { sole(m, 'accent', -4.5, -4.3, 1.8, 2.8); }); blob(m, 'paint', 0, -3.62, FT.z, 1.9, 1.15, 2.75, 0.66, 20); m.box('accent', 0, -4.2, -0.45, 0.6, 0.28, 2.1, { r: 0.06 }); for (const z of [-1.35, 0.45]) for (const x of [-1, 1]) m.at({ x: x * 0.62, y: -4.36, z, ry: PI / 2 }, () => { m.pin('body', 0, 0, 0.4, 0.33, { b: 0.08 }); m.pin('glow', 0, 0, 0.46, 0.13, {}); }); m.ball('accent', 0, -4.05, -1.85, 0.3, { seg: 12 }); laces(m, 'accent', 5, -3.3, -1.15, 0.22, 0.09, 0.66); }); d.shins(m => tubeY(m, 'paint', -3.7, -2.4, 0.96, 0.94)); d.shins(m => tubeY(m, 'accent', -2.55, -2.3, 1.0)); d.hole('shins', -2.29, 0.84); },

    sandal: d => d.shins(m => { sole(m, 'paint', GROUND - 0.02, -4.42, 1.98, 3.0); for (const z of [-1.0, 0.35]) m.tube('accent', [[-0.92, -4.4, z], [-0.75, -3.75, z], [0, -3.5 - (z < 0 ? 0.08 : -0.1), z], [0.75, -3.75, z], [0.92, -4.4, z]], 0.13, { seg: 7 }); m.lathe('accent', [[-3.55, 0.88], [-3.3, 0.88], [-3.3, 0.72], [-3.55, 0.72], [-3.55, 0.88]], { axis: 'y', seg: 20 }); }),
    cowboot: d => { shod(d, m => { sole(m, 'accent', GROUND + 0.08, -4.42, 1.75, 3.0); m.at({ x: 0, y: -4.45, z: 0.62 }, () => m.box('accent', 0, 0, 0, 1.4, 0.5, 0.75, { r: 0.1 })); upper(m, 'paint', 0.08); m.at({ x: 0, y: -4.2, z: -1.75 }, () => blob(m, 'paint', 0, 0, 0, 1.25, 0.72, 1.5, 0.9, 16)); m.tube('body', [[-0.5, -3.75, -1.3], [0, -3.5, -1.12], [0.5, -3.75, -1.3]], 0.06, { seg: 6 }); m.at({ x: 0, y: -4.0, z: 1.0 }, () => { m.box('body', 0, 0, 0.12, 0.2, 0.16, 0.5, { r: 0.05 }); m.at({ z: 0.5, ry: PI / 2 }, () => m.ex('body', star(6, 0.34, 0.16), 0.1, { b: 0.02 })); }); tubeY(m, 'body', -3.75, -3.6, 1.02); }); d.shins(m => m.lathe('paint', [[-4.0, 0.95], [-2.0, 1.12], [-2.0, 0.92], [-4.0, 0.7]], { axis: 'y', seg: 22 })); d.shins(m => { for (const z of [-1, 1]) m.at({ x: 0, y: -2.0, z: z * 1.0 }, () => m.ball('paint', 0, 0, 0, 0.5, { seg: 14, sz: 0.3, sx: 1.4 })); m.tube('body', [[-0.6, -2.7, -0.96], [0, -3.2, -0.98], [0.6, -2.7, -0.96]], 0.06, { seg: 6 }); m.tube('body', [[-0.6, -2.35, -1.0], [0, -2.85, -1.03], [0.6, -2.35, -1.0]], 0.06, { seg: 6 }); }); d.hole('shins', -1.98, 0.98); d.shine('body', 'metal'); },
    bucketboot: d => { shod(d, m => { sole(m, 'accent', GROUND, -4.36, 1.92, 2.95); m.at({ x: 0, y: -4.48, z: 0.65 }, () => m.box('accent', 0, 0, 0, 1.5, 0.4, 0.75, { r: 0.1 })); upper(m, 'paint', 0.1); tubeY(m, 'accent', -3.72, -3.4, 1.0); m.box('body', 0, -3.56, -1.0, 0.6, 0.46, 0.14, { r: 0.08 }); m.lathe('paint', [[-4.0, 0.92], [-2.3, 1.02], [-2.3, 0.8], [-4.0, 0.6]], { axis: 'y', seg: 22 }); m.lathe('paint', [[-2.75, 1.3], [-1.75, 1.5], [-1.75, 1.25], [-2.6, 0.95], [-2.75, 1.3]], { axis: 'y', seg: 24 }); tubeY(m, 'accent', -2.82, -2.66, 1.32); }); d.hole('shins', -2.0, 1.28); d.shine('body', 'metal'); },
    sabaton: d => { d.shine('paint', 'metal'); shod(d, m => { sole(m, 'accent', GROUND, -4.42, 1.85, 2.95); for (let i = 0; i < 5; i++) blob(m, 'paint', 0, -4.05 - i * 0.05, 0.35 - i * 0.5, 1.95 - i * 0.12, 1.25 - i * 0.12, 1.05, 0.66, 16); cone(m, 'paint', [0, -4.28, -1.85], [0, -0.06, -1], 0.52, 0.85, 14); tubeY(m, 'paint', -3.7, -3.1, 1.0, 0.96, { b: 0.1 }); }); d.hole('shins', -3.09, 0.86); },
    tabi: d => { shod(d, m => { sole(m, 'accent', GROUND, -4.45, 1.86, 2.85); upper(m, 'paint', 0.05); for (const [x, w] of [[-0.35, 0.95], [0.52, 0.62]]) blob(m, 'paint', x, -4.15, -1.55, w, 0.75, 0.9, 0.8, 14); tubeY(m, 'accent', -3.62, -3.38, 0.9); }); shaft(d, 'paint', -3.0, 0.9, 0.9); },
    suneate: d => { d.shins(m => { sole(m, 'body', GROUND - 0.02, -4.42, 1.98, 3.0); blob(m, 'glow', 0, -4.05, FT.z, 1.8, 1.2, 2.7, 0.66, 18); for (const z of [-0.95, 0.35]) m.tube('body', [[-0.95, -4.4, z], [-0.8, -3.72, z], [0, -3.42 + (z > 0 ? 0.1 : -0.1), z], [0.8, -3.72, z], [0.95, -4.4, z]], 0.13, { seg: 7 }); tubeY(m, 'body', -3.6, -3.35, 0.92); for (let i = -1; i <= 1; i++) m.at({ ry: i * 0.62 }, () => { m.box('paint', 0, -2.0, -0.98, 0.52, 2.5, 0.22, { r: 0.1, b: 0.06 }); }); tubeY(m, 'accent', -2.75, -2.5, 1.12); tubeY(m, 'accent', -1.5, -1.25, 1.14); tubeY(m, 'glow', -3.4, -0.8, 0.88); }); d.cover('foot'); d.hole('shins', -0.79, 0.76); },
    moonboot: d => { shod(d, m => { sole(m, 'body', GROUND, -4.2, 2.3, 3.3); blob(m, 'paint', 0, -3.85, FT.z, 2.25, 1.6, 3.15, 0.68, 22); for (let i = 0; i < 3; i++) tubeY(m, i === 1 ? 'accent' : 'paint', -3.5 + i * 0.52, -2.95 + i * 0.52, 1.24 - i * 0.02, 1.24 - i * 0.02, { b: 0.16, seg: 22 }); }); d.hole('shins', -1.9, 1.05); },
    spats: d => { shod(d, m => { sole(m, 'body', GROUND, -4.42, 1.86, 2.95); m.at({ x: 0, y: -4.5, z: 0.65 }, () => m.box('body', 0, 0, 0, 1.45, 0.36, 0.72, { r: 0.1 })); upper(m, 'paint', 0.06); blob(m, 'accent', 0, -3.86, 0.05, 1.98, 1.15, 1.85, 0.7, 18); tubeY(m, 'accent', -3.7, -3.0, 1.0, 0.94, { b: 0.08 }); }); d.shins((m, k) => { for (let i = 0; i < 3; i++) m.ball('paint', k * (1.0 - i * 0.012), -3.85 + i * 0.32, -0.15, 0.09, { seg: 8 }); }); d.hole('shins', -2.99, 0.84); },
    curlshoe: d => { shod(d, m => { sole(m, 'accent', GROUND, -4.45, 1.82, 2.85); upper(m, 'paint', 0.07); strand(m, 'paint', [[0, -4.12, -1.3], [0, -4.1, -2.05], [0, -3.7, -2.5], [0, -3.3, -2.3], [0, -3.38, -2.02]], [0.62, 0.42, 0.28, 0.2, 0.14], { seg: 12 }); m.ball('accent', 0, -3.42, -1.95, 0.24, { seg: 12 }); m.ball('accent', 0, -3.45, -1.05, 0.3, { seg: 12, sz: 0.6 }); tubeY(m, 'accent', -3.75, -3.35, 1.0, 1.04, { b: 0.14 }); }); d.hole('shins', -3.34, 0.88); }
  };
  garments.shoes = shoes;

  /* ---------- from chunks to meshes ---------- */
  const PAIRS = { arms: ['armR', 'armL'], fores: ['foreR', 'foreL'], hands: ['handR', 'handL'], thighs: ['thighR', 'thighL'], shins: ['shinR', 'shinL'], torso: ['torso'], head: ['head'] };
  const GLOVE = 64, METAL = 0, GLOSS = 128, MATT = 255, CLOTH = 240, HIDE = 226, HAIRY = 212; /* kept in the alpha of the vertex colour, see coat() */
  /* A kit model whose boxes have fewer, still round enough, corners: a crowd is wearing these. */
  const model = () => { const m = new Kit.Model(), ex = m.ex; m.box = function (...a) { m.ex = (s, o, d, q) => ex.call(m, s, o, d, { ...q, seg: 2 }); try { return Kit.Model.prototype.box.apply(m, a); } finally { delete m.ex; } }; return m; };
  /* Run a builder and gather what it draws, bone by bone. */
  const collect = fn => {
    const o = { chunks: [], cover: new Set(), shine: { steel: METAL, glass: GLOSS }, palm: null }, d = {
      cover: (...l) => l.forEach(c => o.cover.add(c)), shine: s => { o.shine[s] = METAL; },
      /* Gloves. In first person the hand is drawn differently, so these are marked and can be left out. */
      palm: (s, g) => { o.palm = s; o.cover.add('hand'); PAIRS.hands.forEach((b, i) => { const m = model(); hand(m, s, i ? -1 : 1, g); o.chunks.push({ bone: B[b] + GLOVE, parts: m.parts, kind: 'detail' }); }); d.hands((m, k) => mitten(m, s, k, g), 'shape'); },
      hang: f => { o.hang = f; },
      /* Openings are only drawn when a garment is shown on its own. */
      hole: (w, y, r, q = {}) => PAIRS[w].forEach(b => { const m = new Kit.Model(); m.at({ y, z: q.z || 0, sz: q.sz || 1 }, () => m.cyl('glass', 0, -0.02, 0, 0.04, r, { axis: 'y', b: 0, seg: 24 })); o.chunks.push({ bone: B[b], parts: m.parts, kind: 'hole' }); })
    };
    for (const w in PAIRS) d[w] = (f, kind) => PAIRS[w].forEach((b, i) => { const m = model(); f(m, i ? -1 : 1); o.chunks.push({ bone: B[b], parts: m.parts, kind: kind === 1 ? 'detail' : kind || 'solid' }); });
    fn(d); return o;
  };
  /* Vertices that share position, normal and colour are stored once. */
  const buffer = () => {
    const o = { P: [], N: [], C: [], T: [], B: [], I: [] }, K = []; let size = 1 << 13, table = new Int32Array(size).fill(-1), n = 0; const q = new Int32Array(10), R = Math.round;
    const hash = (A, i) => { let h = 17; for (let k = 0; k < 10; k++) h = Math.imul(h ^ A[i + k], 0x9e3779b1) ^ h >>> 15; return h >>> 0; };
    o.put = (x, y, z, a, b, c, col, u, v, bone) => {
      q[0] = R(x * 500); q[1] = R(y * 500); q[2] = R(z * 500); q[3] = R(a * 40); q[4] = R(b * 40); q[5] = R(c * 40); q[6] = col.key; q[7] = R(u * 300); q[8] = R(v * 300); q[9] = bone;
      let h = hash(q, 0) & size - 1;
      for (; table[h] >= 0; h = h + 1 & size - 1) { const e = table[h] * 10; let k = 0; while (k < 10 && K[e + k] === q[k]) k++; if (k === 10) { o.I.push(table[h]); return; } }
      table[h] = n; for (let k = 0; k < 10; k++) K.push(q[k]); o.P.push(x, y, z); o.N.push(a, b, c); o.C.push(col[0], col[1], col[2], col[3]); o.T.push(u, v); o.B.push(bone); o.I.push(n++);
      if (n * 2 > size) { size *= 2; table = new Int32Array(size).fill(-1); for (let i = 0; i < n; i++) { let g = hash(K, i * 10) & size - 1; while (table[g] >= 0) g = g + 1 & size - 1; table[g] = i; } }
    };
    o.done = () => ({ P: new Float32Array(o.P), N: new Float32Array(o.N), C: new Uint8Array(o.C), T: new Float32Array(o.T), B: new Uint8Array(o.B), I: n > 65535 ? new Uint32Array(o.I) : new Uint16Array(o.I) });
    return o;
  };
  const tone = (c, shine) => { const k = new T.Color(c), l = [k.r, k.g, k.b].map(v => Math.round(v * 255)); l.push(shine); l.key = l[0] << 23 ^ l[1] << 15 ^ l[2] << 7 ^ l[3] >> 1; return l; };
  const blend = (stops, v, shine) => { let i = 0; while (i < stops.length - 2 && v > stops[i + 1][0]) i++; const [a, b] = [stops[i], stops[i + 1]]; return tone(new T.Color(a[1]).lerp(new T.Color(b[1]), Math.round(unit((v - a[0]) / (b[0] - a[0])) * 24) / 24), shine); };
  const pack = (fn, colors, o = {}) => {
    const c = collect(fn), out = { skin: buffer(), cloth: buffer(), hull: buffer(), hole: buffer(), cover: c.cover, palm: c.palm && colors[c.palm], hang: c.hang, fin: o.fin ?? null }, feel = s => o.feel?.[s] ?? o.feel?.rest ?? MATT, white = tone('#ffffff', feel('paint')), none = tone('#000000', 0);
    for (const { bone, parts, kind } of c.chunks) for (const s of Kit.SLOTS) {
      const q = parts[s], n = q.p.length / 3; if (!n) continue;
      const flat = tone(colors[s], c.shine[s] ?? feel(s)), cloth = s === 'paint' && out.fin != null, round = bone !== B.torso && bone !== B.head, to = kind === 'hole' ? out.hole : cloth ? out.cloth : out.skin, A = bone === B.torso ? 1.7 : 0.55, D = bone === B.torso ? 1.1 : 0.55;
      for (let i = 0; i < n; i += 3) {
        let f = 0;
        if (cloth) { const w = i * 3, gx = q.n[w] + q.n[w + 3] + q.n[w + 6], gy = q.n[w + 1] + q.n[w + 4] + q.n[w + 7], gz = q.n[w + 2] + q.n[w + 5] + q.n[w + 8]; f = Math.abs(gy) > Math.hypot(gx, gz) * 1.6 ? 2 : Math.abs(gx) > Math.abs(gz) * 1.05 ? 1 : 0; }
        /* Round arms and legs: the print goes round them, with the seam at the back. */
        const mid = cloth && round && f < 2 ? Math.atan2(q.p[i * 3] + q.p[i * 3 + 3] + q.p[i * 3 + 6], -(q.p[i * 3 + 2] + q.p[i * 3 + 5] + q.p[i * 3 + 8])) : 0;
        for (let j = i; j < i + 3; j++) {
          const x = q.p[j * 3], y = q.p[j * 3 + 1], z = q.p[j * 3 + 2], a = q.n[j * 3], b = q.n[j * 3 + 1], e = q.n[j * 3 + 2];
          /* The print is wrapped round the body from the front. */
          const u = !cloth ? 0 : (round && f < 2 ? (mid + Math.atan2(Math.sin(Math.atan2(x, -z) - mid), Math.cos(Math.atan2(x, -z) - mid))) * 1.02 : f === 1 ? Math.sign(a) * (A + z + D) : x) / 6.4 + 0.5, v = !cloth ? 0 : (f === 2 ? y - z : y) / 3.2 + 0.13;
          const col = cloth ? white : o.grad && s === 'paint' ? blend(o.grad, o.across ? x : y, feel('paint')) : flat;
          if (kind !== 'shape') to.put(x, y, z, a, b, e, col, u, v, bone); if (kind === 'solid' || kind === 'shape') out.hull.put(x, y, z, a, b, e, none, 0, 0, bone);
        }
      }
    }
    for (const k of ['skin', 'cloth', 'hull', 'hole']) out[k] = out[k].done();
    return out;
  };

  /* Finished garments are kept, the ones used longest ago make room. */
  const packs = new Map(), made = (k, fn) => { let p = packs.get(k); if (p) packs.delete(k); else p = fn(); packs.set(k, p); if (packs.size > 90) packs.delete(packs.keys().next().value); return p; };
  const bare = part => made('body:' + part, () => pack(body[part], { paint: SKIN, accent: SHADE, body: HAIR, steel: '#c3c8ce', glow: '#ffffff', glass: INK }));
  const quiff = () => made('body:quiff', () => pack(hair.quiff, { paint: HAIR, accent: HAIR, body: HAIR, steel: HAIR, glow: HAIR, glass: HAIR }, { feel: { rest: HAIRY } }));
  const TUCKED = ['tee', 'tank', 'cowboy']; /* shirts worn inside the trousers */
  /* What a garment is made of: hats sit on hair, armour and helmets are lacquered, leather has a grain. */
  const HATS = 'cowboyhat tricorn toque cap bandana fedora crown'.split(' '), HARD = 'kabuto helm bubble'.split(' '), LEATHER = 'biker leather samurai suneate'.split(' ');
  const feelOf = ({ slot, style }) => HARD.includes(style) ? { rest: MATT } : HATS.includes(style) ? { rest: CLOTH, body: HAIRY, glow: MATT } : slot === 'shoes' || LEATHER.includes(style) ? { rest: HIDE, glow: MATT } : slot !== 'hair' || style === 'hood' ? { rest: CLOTH } : { rest: CLOTH, paint: HAIRY };
  const garment = id => made(id, () => { const p = WARDROBE.get(id), [a, b = a, c = b] = p.c, build = garments[p.slot][p.style]; if (!build) throw new Error('No pattern for ' + p.slot + ' ' + p.style); const g = pack(build, { paint: a, accent: b, body: c, steel: '#c3c8ce', glow: p.white || '#ffffff', glass: INK }, { fin: p.f, grad: p.grad, across: p.across, feel: feelOf(p) }); if (p.slot === 'shirt' && !TUCKED.includes(p.style)) g.hang ||= () => 1; return g; });

  /* Join packs into one geometry. at = a matrix per bone for a figure that stands still, or null for one with bones. */
  const V = new T.Vector3(), N3 = new T.Matrix3();
  const join = (list, o = {}) => {
    const runs = [[null, []]]; for (const p of list) { runs[0][1].push(p.skin); if (o.holes) runs[0][1].push(p.hole); if (p.fin != null && !o.hull) runs.push([p.fin, [p.cloth]]); }
    if (o.hull) runs.splice(0, 9, [null, list.map(p => p.hull)]);
    const keep = b => !o.bones || o.bones.includes(b); let nv = 0, ni = 0; for (const [, l] of runs) for (const q of l) { nv += q.B.length; ni += q.I.length; }
    const P = new Float32Array(nv * 3), N = new Int16Array(nv * 4), C = new Uint8Array(nv * 4), UV = new Float32Array(nv * 2), S = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), g = new T.BufferGeometry(), fins = [];
    let v = 0, t = 0;
    for (const [fin, l] of runs) {
      const from = t;
      for (const q of l) {
        const base = v;
        for (let i = 0; i < q.B.length; i++, v++) {
          const b = q.B[i] % GLOVE; let x = q.P[i * 3], y = q.P[i * 3 + 1], z = q.P[i * 3 + 2], a = q.N[i * 3], c = q.N[i * 3 + 1], e = q.N[i * 3 + 2];
          if (o.at && o.at[b]) { V.set(x, y, z).applyMatrix4(o.at[b]); ({ x, y, z } = V); V.set(a, c, e).applyMatrix3(N3.getNormalMatrix(o.at[b])).normalize(); a = V.x; c = V.y; e = V.z; } else { x *= U; y *= U; z *= U; }
          P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; N[v * 4] = a * 32767; N[v * 4 + 1] = c * 32767; N[v * 4 + 2] = e * 32767; C[v * 4] = q.C[i * 4]; C[v * 4 + 1] = q.C[i * 4 + 1]; C[v * 4 + 2] = q.C[i * 4 + 2]; C[v * 4 + 3] = q.C[i * 4 + 3]; UV[v * 2] = q.T[i * 2]; UV[v * 2 + 1] = q.T[i * 2 + 1]; S[v * 4] = b; W[v * 4] = 255;
          /* Shoes are drawn in the space of the shin; below the ankle they follow the foot. */
          if (!o.at && (b === B.shinR || b === B.shinL)) { const k = Math.min(1, Math.max(0, (-3.15 - q.P[i * 3 + 1]) / 0.5)), w = Math.round(k * k * (3 - 2 * k) * 255); S[v * 4 + 1] = b === B.shinR ? B.footR : B.footL; W[v * 4] = 255 - w; W[v * 4 + 1] = w; }
        }
        for (let i = 0; i < q.I.length; i += 3) if (keep(q.B[q.I[i]])) { I[t++] = base + q.I[i]; I[t++] = base + q.I[i + 1]; I[t++] = base + q.I[i + 2]; }
      }
      if (t > from || !fins.length) { g.addGroup(from, t - from, fins.length); fins.push(fin); }
    }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true));
    if (!o.hull) { g.setAttribute('color', new T.BufferAttribute(C, 4, true)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); }
    if (!o.at) { g.setAttribute('skinIndex', new T.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); }
    g.setIndex(new T.BufferAttribute(t < ni ? I.slice(0, t) : I, 1)); g.userData.fins = fins; return g;
  };
  /* The outline and the shadow need the shape, not the details: points close together become one. */
  const rough = (g, cell = 0.05) => {
    const p = g.attributes.position.array, n = g.attributes.normal.array, b = g.attributes.skinIndex.array, bw = g.attributes.skinWeight.array, idx = g.index.array, seen = new Map(), to = new Uint32Array(p.length / 3), P = [], N = [], S = [], W = [], K = [], I = [], q = v => Math.round(v / cell) + 512;
    for (let i = 0; i < to.length; i++) {
      const x = n[i * 4], y = n[i * 4 + 1], z = n[i * 4 + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), side = ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5;
      const key = ((q(p[i * 3]) * 1024 + q(p[i * 3 + 1])) * 1024 + q(p[i * 3 + 2])) * 66 + b[i * 4] * 6 + side; let k = seen.get(key);
      if (k === undefined) { seen.set(key, k = K.length); K.push(0); P.push(0, 0, 0); N.push(0, 0, 0); S.push(b[i * 4], b[i * 4 + 1], 0, 0); W.push(0, 0, 0, 0); }
      to[i] = k; K[k]++; W[k * 4 + 1] += bw[i * 4 + 1]; for (let j = 0; j < 3; j++) { P[k * 3 + j] += p[i * 3 + j]; N[k * 3 + j] += n[i * 4 + j]; }
    }
    for (let k = 0; k < K.length; k++) { W[k * 4 + 1] = Math.round(W[k * 4 + 1] / K[k]); W[k * 4] = 255 - W[k * 4 + 1]; const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; for (let j = 0; j < 3; j++) { P[k * 3 + j] /= K[k]; N[k * 3 + j] /= l; } }
    const once = new Set(); for (let i = 0; i < idx.length; i += 3) { const u = to[idx[i]], v = to[idx[i + 1]], w = to[idx[i + 2]]; if (u === v || v === w || w === u) continue; const m = Math.min(u, v, w), key = m === u ? (u * 65536 + v) * 65536 + w : m === v ? (v * 65536 + w) * 65536 + u : (w * 65536 + u) * 65536 + v; if (once.has(key)) continue; once.add(key); I.push(u, v, w); }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setAttribute('skinIndex', new T.Uint8BufferAttribute(S, 4)); o.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(W), 4, true)); o.setIndex(I); return o;
  };
  /* Trousers under a coat, a skirt or an untucked shirt, pulled in where they would poke through. */
  const tuck = (p, f) => { const pull = q => { const P = q.P.slice(); for (let i = 0; i < q.B.length; i++) if (q.B[i] === B.thighR || q.B[i] === B.thighL) { const k = f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); P[i * 3] *= k; P[i * 3 + 2] *= k; } else if (q.B[i] === B.torso && P[i * 3 + 1] < 0) { P[i * 3] *= 0.89; P[i * 3 + 2] *= 0.89; } return { ...q, P }; }; return { ...p, skin: pull(p.skin), cloth: pull(p.cloth), hull: pull(p.hull) }; };
  /* What there is to draw for an outfit: the clothes, and the parts of the body they leave free. */
  const layers = o => { const l = SLOTS.map(([k]) => o && o[k]).filter(id => id && WARDROBE.get(id)).map(garment), hang = l.map(p => p.hang).find(Boolean), hid = new Set(l.flatMap(p => [...p.cover])); return [...Object.keys(body).filter(k => !hid.has(k)).map(bare), ...(o && WARDROBE.get(o.hair) ? [] : [quiff()]), ...l].map(p => hang && !p.hang ? tuck(p, hang) : p); };

  /* At ease: where every bone is when the figure just stands there. */
  const REST = (() => {
    const at = [], set = (b, x, y, z, rx = 0, rz = 0) => { at[b] = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, 0, rz)).setPosition(x, y, z); };
    set(B.pelvis, 0, 8.75, 0); set(B.torso, 0, 9.65, 0); set(B.head, 0, 14.4, 0);
    for (const [s, k] of [['R', 1], ['L', -1]]) { const a = 0.34, f = 0.16, x = k * 2.15, y = 13.35, ex = x + k * Math.sin(a) * LIMB.arm, ey = y - Math.cos(a) * LIMB.arm; set(B['arm' + s], x, y, 0, 0, k * a); set(B['fore' + s], ex, ey, 0, 0.22, k * f); at[B['hand' + s]] = at[B['fore' + s]].clone().multiply(HANG); const h = 0.075, kx = k * 0.95 + k * Math.sin(h) * LIMB.thigh, ky = 8.4 - Math.cos(h) * LIMB.thigh; set(B['thigh' + s], k * 0.95, 8.4, 0, 0, k * h); set(B['shin' + s], kx, ky, 0); }
    return at;
  })();
  const fit = (g, w, h, d) => { g.computeBoundingBox(); const s = g.boundingBox.getSize(new T.Vector3()), k = Math.min(w / s.x, h / s.y, d / s.z); g.center(); g.scale(k, k, k); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
  const VIEW = { hair: [0, 0], shirt: [0, 0], pants: [0, 0], shoes: [0.95, 0.34] }; /* extra turn and tilt for a single piece */
  const turned2 = (yaw, tilt) => { const m = new T.Matrix4().makeRotationY(tilt ? 0.42 : 0).multiply(new T.Matrix4().makeRotationX(tilt)).multiply(new T.Matrix4().makeRotationY(PI + yaw - (tilt ? 0.42 : 0))); return REST.map(b => m.clone().multiply(b)); };

  /* Skin is smooth and matt like vinyl; the alpha of the vertex colour makes a part glossy or metal, or gives it a weave, a hide or strands of hair. */
  const coat = (fin, tex, own) => {
    const t = fin == null ? null : tex(fin), f = fin == null ? null : FINISHES.list[fin];
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: f ? Math.max(0.34, Math.min(0.85, f.r + 0.15)) : 0.6, metalness: f && f.m > 0.5 ? 0.85 : 0.02, map: t ? t.map : null });
    if (t && t.light) { m.emissiveMap = t.light; m.emissive.set(0xffffff); m.emissiveIntensity = 0.9; }
    const u = { uWeave: { value: TEXTURES.grain('weave') }, uStrand: { value: TEXTURES.grain('brush') }, uGrit: { value: TEXTURES.grain('grit') }, uFold: { value: TEXTURES.grain('fold') } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vOn = normal;');
      /* Laid on from the three sides, in the space of each bone, so it moves with the arm. */
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D uWeave, uStrand, uGrit, uFold; varying vec3 vAt, vOn; vec3 knit;
          vec3 side(vec2 p, float k) { return (k > 0.92 ? texture2D(uWeave, p * 2.6).xyz * 0.5 + texture2D(uFold, p * 1.15).xyz * vec3(1.0, 1.0, 0.4) - vec3(0.25, 0.25, 0.2) : k > 0.855 ? texture2D(uGrit, p * 3.0).xyz : texture2D(uStrand, p.yx * vec2(1.6, 3.4)).xyz) - 0.5; }
          ${TEXTURES.LEAN}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          knit = vec3(0.0); float made = vColor.a; vec2 lay = vAt.xy; if (made > 0.8 && made < 0.97) { vec3 w = abs(vOn); lay = w.x > w.y && w.x > w.z ? vAt.zy : w.y > w.z ? vAt.xz : vAt.xy; w = pow(w, vec3(6.0)); w /= w.x + w.y + w.z; vec3 q = side(vAt.zy, made) * w.x + side(vAt.xz, made) * w.y + side(vAt.xy, made) * w.z; knit = q; diffuseColor.rgb *= 1.0 + knit.z * (made < 0.855 ? 1.2 : 0.8); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (knit != vec3(0.0)) normal = lean(normal, lay, knit.xy * (made < 0.855 ? 1.3 : 1.5));')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + knit.z * 0.3, 0.05, 1.0); float shine = 1.0 - vColor.a; roughnessFactor = mix(roughnessFactor, shine > 0.75 ? 0.3 : 0.14, step(0.25, shine));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.92, step(0.75, shine));');
    };
    m.customProgramCacheKey = () => 'toy'; m.userData.own = !!own; return m;
  };

  return {
    B, BN, LIMB, U, SKIN, HAIR, FIST, HANG, coat,
    /* A dressed figure with bones, and the shape its outline is drawn from. */
    dress(o) { const l = layers(o); return { geo: join(l), hull: rough(join(l, { hull: true })) }; },
    /* The same, standing still and facing the viewer, scaled to fit a frame. */
    still(o, w = 2.4, h = 1.72, d = 1.7) { return fit(join(layers(o), { at: turned2(0, 0) }), w, h, d); },
    /* One piece on its own; hair and hats sit on a head. */
    piece(id, w = 2.3, h = 1.6, d = 1.9) { const p = WARDROBE.get(id), g = garment(id), l = [g]; if (p.slot === 'hair') l.unshift(...['head', 'ears', 'eyes', 'brows', 'nose', 'mouth'].filter(k => !g.cover.has(k)).map(bare)); return fit(join(l, { at: turned2(...VIEW[p.slot]), holes: true }), w, h, d); },
    /* The sleeve seen in first person: along z, the hand at 0. palm = colour of the glove, if there is one. */
    sleeve(id, side) {
      if (!WARDROBE.get(id)) return null; const g = garment(id), S = side > 0 ? 'R' : 'L', k = 0.8 * U, at = [], m = z => new T.Matrix4().set(k, 0, 0, 0, 0, 0, -k, 0, 0, U, 0, z * U, 0, 0, 0, 1);
      at[B['fore' + S]] = m(2.7); at[B['arm' + S]] = m(5.4); return { geo: join([g], { at, bones: [B['fore' + S], B['arm' + S]] }), palm: g.palm };
    },
    /* Prepare the clothes of an outfit one at a time, so that nothing stalls. */
    steps: o => SLOTS.map(([k]) => o && o[k]).filter(id => WARDROBE.get(id)).map(id => () => { garment(id); }),
    garments
  };
})();
