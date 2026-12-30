/* What the maps are made of. Every material is painted here, pixel by pixel, from a few lines of arithmetic: no image files.
   A painter gets one point of a square that repeats without a seam and says
     h   how high it is, in metres           k   how light it is (times r, g, b: a slight tint)
     q   how rough it is, 0 mirror 1 chalk   b   how much of the bare material shows through the paint
   size: metres across, long: runs along the longer side of a box, fit: a whole number of these, in metres, on every side of a box.
   The colour itself comes from the box, so one brick serves every wall. The slopes of h become a normal map, so light plays over it.
   Painting takes a while, so it is done in slices: a material is plain first and gets its texture when it is ready. */
var TEXTURES = (() => {
  const T = THREE, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, step = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t, { min, max, abs, floor, sin, cos, hypot, sqrt, PI } = Math, TAU = PI * 2;
  const UNIT = 2.4; /* metres per unit of the maps' texture coordinates */
  const N = 512, M = 511, L = 9;
  const DICE = new Float32Array(4096); { let s = 91; for (let i = 0; i < 4096; i++) DICE[i] = (s = s * 48271 % 2147483647) / 2147483647; }
  const dice = (a, b = 0) => DICE[a * 127 + b * 911 & 4095];

  /* ---------- noise that repeats ---------- */
  let field = null;
  const layer = (out, n, amp, seed, N = 512) => { /* smooth noise with n cells across */
    const w = N / n, tx = new Float32Array(N), ix = new Int32Array(N), jx = new Int32Array(N); for (let i = 0; i < N; i++) { const f = i / w, a = floor(f), t = f - a; ix[i] = a; jx[i] = (a + 1) % n; tx[i] = t * t * (3 - 2 * t); }
    for (let y = 0, o = 0; y < N; y++) { const a = ix[y], b = jx[y], t = tx[y]; for (let x = 0; x < N; x++, o++) { const p = ix[x], q = jx[x], u = tx[x], A = dice(p + a * n + seed, a + seed), B = dice(q + a * n + seed, a + seed), C = dice(p + b * n + seed, b + seed), D = dice(q + b * n + seed, b + seed), l = A + (B - A) * u, m = C + (D - C) * u; out[o] += (l + (m - l) * t - 0.5) * amp; } }
  };
  const cells = (n, seed) => { /* distance to the nearest and the second nearest of n x n scattered points, and which one it is */
    const one = new Float32Array(N * N), two = new Float32Array(N * N), id = new Uint16Array(N * N), k = n / N;
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const u = x * k, v = y * k, a = floor(u), b = floor(v); let p = 9, q = 9, w = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const c = (a + i + n) % n, d = (b + j + n) % n, e = c + d * n + seed, r = a + i + dice(e, 1) - u, s = b + j + dice(e, 2) - v, l = r * r + s * s; if (l < p) { q = p; p = l; w = e; } else if (l < q) q = l; } one[o] = sqrt(p); two[o] = sqrt(q); id[o] = w; }
    return { one, two, id };
  };
  const JOBS = [f => { f.a = new Float32Array(N * N).fill(0.5); }, f => layer(f.a, 4, 0.62, 3), f => layer(f.a, 8, 0.36, 5), f => layer(f.a, 16, 0.22, 7), f => layer(f.a, 32, 0.14, 11), f => layer(f.a, 64, 0.08, 13), f => { f.g = new Float32Array(N * N).fill(0.5); layer(f.g, 128, 0.6, 17); }, f => { layer(f.g, 256, 0.5, 19); }, f => { f.big = cells(5, 40); }, f => { f.small = cells(26, 300); }];
  /* a: clouds, g: fine grain; both 0..1 around a half. m stretches them m times finer. */
  const a = (x, y, m = 1, s = 0) => field.a[((y * m + s * 131) & M) << L | (x * m + s * 57) & M], g = (x, y, s = 0) => field.g[(y + s * 71 & M) << L | x + s * 37 & M];

  /* ---------- shapes used by several painters ---------- */
  let h, k, q, b, r, G, B, d, id, fx, fy;
  /* Courses of blocks: how far inside its block a point is (d, metres), which block (id) and where in it (fx, fy). */
  const courses = (u, v, size, rows, cols, shift, round) => { const y = v * rows, j = floor(y), c = u * cols + (j % 2) * shift, i = floor(c); fx = c - i; fy = y - j; id = (i % cols) + j * 37 + 5; const w = size / cols, l = size / rows, dx = min(fx, 1 - fx) * w, dy = min(fy, 1 - fy) * l, p = max(0, round - dx), s = max(0, round - dy); d = p > 0 && s > 0 ? round - hypot(p, s) : min(dx, dy); };
  /* Paint that has come off in places: likelier where e is high. */
  const worn = (x, y, e, much) => step(0.02, 0.05, a(x, y, 2, 3) * 0.6 + a(x, y, 7, 5) * 0.4 + e * 0.16 - 0.82 + much);
  const boards = (x, y, u, v, size, rows, seed) => { /* long boards along u, with grain, knots, nails and a joint somewhere */
    const f = v * rows, j = floor(f), t = f - j, w = size / rows, s = dice(j + seed, 3), p = (u + s) % 1, e = min(t, 1 - t) * w, end = min(p, 1 - p) * size, X = floor(x + s * N) & M; d = min(e, end); id = j + seed;
    const kn = dice(j + seed, 9), ku = (p - 0.2 - kn * 0.6) * size, kv = (t - 0.3 - dice(j + seed, 8) * 0.4) * w, kd = kn > 0.35 ? hypot(ku * 0.55, kv) : 9, pull = Math.exp(-kd * kd * 900) * 0.9;
    const bend = (field.a[(y & M) << L | (X >> 1) & M] - 0.5) * 2.2 + (field.a[(j * 90 & M) << L | X] - 0.5) * 1.6, ring = t * 5.2 + bend + s * 7 + pull * 3, line = 0.5 + 0.5 * sin(ring * TAU), fine = field.g[(y * 2 + j * 40 & M) << L | (x >> 4) + j * 19 & M];
    const gap = step(0.002, 0.009, d), knot = kd < 9 ? 1 - step(0.018, 0.034, kd) : 0; k = mix(0.42, (0.87 + (dice(j + seed, 4) - 0.5) * 0.16) * (0.9 + 0.1 * line) * (0.86 + 0.28 * fine) * (1 - knot * 0.34), gap); h = gap * 0.007 + line * 0.0007 + (fine - 0.5) * 0.0022 - knot * 0.0012 - step(0.35, 0.5, abs(t - 0.5)) * 0.0014; q = 0.66 + (1 - line) * 0.12 + (fine - 0.5) * 0.3; r = 1; G = 1 - (1 - line) * 0.03; B = 1 - (1 - line) * 0.07 - knot * 0.06;
    for (const z of [0.028, 1 - 0.028]) for (const o of [0.25, 0.75]) { const n = hypot((p - z) * size, (t - o) * w); if (n < 0.011) { k *= 0.45; q = 0.4; h -= 0.001 * (1 - n / 0.011); } }
  };

  /* ---------- the painters: size in metres, grain up close, bare colour, then the paint itself ---------- */
  const PAINT = {
    /* Poured slabs with joints, a few cracks and what a dock spills on them. */
    concrete: { size: 4.8, fine: 'grit', bare: '#c9bdb0', fn(x, y, u, v) {
      courses(u, v, 4.8, 2, 2, 0, 0.02); const c = field.big, o = (y & M) << L | x & M, crack = (1 - step(0.004, 0.03, (c.two[o] - c.one[o]) * (0.5 + a(x, y, 3)))) * step(0.5, 0.62, a(x, y, 1, 9)), pit = 1 - step(0.1, 0.2, field.small.one[(y * 2 & M) << L | x * 2 & M] + dice(field.small.id[(y * 2 & M) << L | x * 2 & M], 6)), cl = a(x, y), edge = step(0.006, 0.018, d);
      h = edge * 0.012 + (cl - 0.5) * 0.007 + (g(x, y) - 0.5) * 0.004 - crack * 0.01 - pit * 0.005; const oil = step(0.67, 0.76, a(x, y, 1, 21)); k = mix(0.36, 0.82 + (cl - 0.5) * 0.44 + (dice(id, 2) - 0.5) * 0.13 + (g(x, y) - 0.5) * 0.26, edge) * (1 - crack * 0.6) * (1 - pit * 0.3) * (1 - oil * 0.34); q = 0.86 - oil * 0.42 - (cl - 0.5) * 0.3; b = worn(x, y, 1 - step(0, 0.05, d), 0.0) * 0.55;
    } },
    /* Painted brick. The paint has gone from some corners. */
    brick: { size: 2.4, fine: 'grit', bare: '#efe3d6', fn(x, y, u, v) {
      courses(u, v, 2.4, 8, 4, 0.5, 0.03); d += (a(x, y, 3) - 0.5) * 0.016; const p = step(0.006, 0.026, d), e = 1 - step(0.008, 0.05, d), n = a(x, y, 2, 2), t = dice(id, 1), pit = step(0.7, 0.8, g(x, y, 3)) * p; h = p * (0.013 + t * 0.005 + (fx - 0.5) * (dice(id, 5) - 0.5) * 0.008) + (n - 0.5) * 0.005 + (g(x, y) - 0.5) * 0.0026 - pit * 0.0016;
      k = mix(0.56 + (g(x, y, 5) - 0.5) * 0.24, 0.76 + t * 0.22 + (n - 0.5) * 0.24 + (g(x, y) - 0.5) * 0.14, p) * (1 - pit * 0.16); r = 1 + (dice(id, 7) - 0.5) * 0.04; B = 1 - (dice(id, 8) - 0.5) * 0.06; q = mix(0.95, 0.68 + (n - 0.5) * 0.3, p); b = p * worn(x, y, e, 0.0) * 0.8;
    } },
    /* Cast wall panels: joints, tie holes, bubbles, and rain that ran down. */
    cast: { size: 2.4, fit: 1.2, fine: 'grit', bare: '#b7aea3', fn(x, y, u, v) {
      courses(u, v, 2.4, 2, 2, 0, 0.012); const n = a(x, y), hx = min(abs(fx - 0.14), abs(fx - 0.86)) * 1.2, hy = min(abs(fy - 0.16), abs(fy - 0.84)) * 1.2, hole = hypot(hx, hy), o = (y * 2 & M) << L | x * 2 & M, c = field.small, bub = (1 - step(0.06, 0.13, c.one[o])) * (dice(c.id[o], 4) > 0.72 ? 1 : 0), edge = step(0.005, 0.016, d), seam = abs(((v * 24) % 1) - 0.5) * 0.1, run = field.a[(y >> 3 & M) << L | x * 5 & M], drip = step(0.58, 0.72, run) * step(0.35, 0.65, a(x, y, 1, 4));
      const cup = 1 - step(0.02, 0.026, hole); h = edge * 0.012 + (n - 0.5) * 0.004 + (g(x, y) - 0.5) * 0.0012 + (seam < 0.004 ? 0.0012 : 0) - bub * 0.0035 - cup * 0.014 + (hole > 0.026 && hole < 0.036 ? -0.0015 : 0);
      k = mix(0.5, 0.93 + (n - 0.5) * 0.16 + (dice(id, 3) - 0.5) * 0.05 + (g(x, y) - 0.5) * 0.07, edge) * (1 - bub * 0.22) * (1 - cup * 0.52) * (1 - drip * 0.12); q = 0.78 + (n - 0.5) * 0.24 - drip * 0.14; b = worn(x, y, 1 - step(0, 0.03, d), -0.05) * 0.5;
    } },
    /* Thick paint on steel: orange peel, scratches, chips with the primer round them. */
    steel: { size: 2.4, fine: 'grit', soft: 0.45, bare: '#aeb4bd', fn(x, y) {
      const n = a(x, y), t = field.g[(y * 2 & M) << L | (x >> 3) & M], scr = step(0.84, 0.9, t) * step(0.58, 0.7, a(x, y, 1, 7)), c = worn(x, y, 0, -0.03), ring = worn(x, y, 0, 0) * (1 - c), run = step(0.56, 0.7, field.a[(y >> 3 & M) << L | x * 6 & M]) * step(0.4, 0.7, a(x, y, 1, 4)); h = (n - 0.5) * 0.012 + (g(x, y) - 0.5) * 0.001 - c * 0.0018 - scr * 0.0006; k = 0.93 + (n - 0.5) * 0.3 - ring * 0.3 - scr * 0.05 - run * 0.12 + (g(x, y) - 0.5) * 0.08; q = 0.44 + (n - 0.5) * 0.3 + scr * 0.18 + c * 0.1; b = max(c, scr * 0.35);
    } },
    /* Boards. */
    plank: { size: 2.4, long: 1, fine: 'brush', bare: '#caa27a', fn(x, y, u, v) { boards(x, y, u, v, 2.4, 8, 10); b = worn(x, y, 1 - step(0, 0.03, d), -0.01) * 0.6; } },
    /* The same, waxed. */
    varnish: { size: 2.4, long: 1, fine: 'brush', soft: 0.5, bare: '#ffffff', fn(x, y, u, v) { boards(x, y, u, v, 2.4, 4, 60); q = 0.34 + (q - 0.7) * 0.4; h *= 0.6; } },
    /* Wind ripples and small stones. */
    sand: { size: 4.8, fine: 'grit', bare: '#b98a4a', fn(x, y, u, v) {
      const w = a(x, y), z = ((v * 30 + (w - 0.5) * 3.4 + (a(x, y, 2, 6) - 0.5) * 1.6) % 1 + 1) % 1, wave = z < 0.68 ? z / 0.68 : (1 - z) / 0.32, much = 0.25 + 0.75 * step(0.36, 0.6, a(x, y, 1, 13)), o = (y & M) << L | x & M, c = field.small, big = dice(c.id[o], 6), wide = 0.08 + (big - 0.9) * 2.4, s = big > 0.93 ? 1 - step(wide * 0.6, wide, c.one[o] + (g(x, y) - 0.5) * 0.1) : 0; h = wave * 0.017 * much + (w - 0.5) * 0.03 + (g(x, y) - 0.5) * 0.004 + s * 0.02;
      k = 0.74 + wave * 0.17 * much + (w - 0.5) * 0.34 + (g(x, y) - 0.5) * 0.3; if (s > 0.1) { k = 0.62 + big * 0.3; B = 1.5; G = 1.12; } q = 0.95 - s * 0.25; b = 0;
    } },
    /* Old blocks cut by hand, no two rows alike. */
    ashlar: { size: 3.2, fine: 'grit', bare: '#fff0c9', fn(x, y, u, v) {
      const ROW = [0, 0.17, 0.3, 0.5, 0.64, 0.84, 1], COL = [4, 5, 3, 5, 3, 4]; let j = 0; while (v >= ROW[j + 1]) j++; const n = COL[j], rh = (ROW[j + 1] - ROW[j]) * 3.2; let c = u * n + dice(j, 2), i = floor(c); fx = c - i; i %= n; const cut = dice(i + j * 9, 3); id = i + j * 13 + 7; fy = (v - ROW[j]) / (ROW[j + 1] - ROW[j]); const w = 3.2 / n, R = 0.035 + cut * 0.03, dx = min(fx, 1 - fx) * w, dy = min(fy, 1 - fy) * rh, p = max(0, R - dx), s = max(0, R - dy); d = (p > 0 && s > 0 ? R - hypot(p, s) : min(dx, dy)) + (a(x, y, 2) - 0.5) * 0.03;
      const f = step(0.004, 0.04, d), z = a(x, y, 2, 4), pit = step(0.62, 0.8, a(x, y, 5, 8)) * f; h = f * (0.02 + cut * 0.012) + (z - 0.5) * 0.016 + (g(x, y) - 0.5) * 0.004 - pit * 0.005; k = mix(0.6, 0.86 + cut * 0.13 + (z - 0.5) * 0.18 + (g(x, y) - 0.5) * 0.1, f) * (1 - pit * 0.12); r = 1.0; G = 1 - (dice(id, 5) - 0.5) * 0.06; B = 1 - (dice(id, 5) - 0.5) * 0.16; q = 0.92; b = f * worn(x, y, 1 - step(0, 0.06, d), -0.02) * 0.6;
    } },
    /* Limewash on clay: brushed, cracked by the sun, flaking. */
    clay: { size: 2.4, fine: 'grit', bare: '#e8b58c', fn(x, y) {
      const n = a(x, y), s = field.small, o = (y & M) << L | x & M, web = (1 - step(0.02, 0.09, s.two[o] - s.one[o])) * step(0.5, 0.64, a(x, y, 1, 17)), c = worn(x, y, 0, -0.005), br = field.g[(y >> 2 & M) << L | x * 2 & M]; h = (n - 0.5) * 0.012 + (g(x, y) - 0.5) * 0.0016 + (br - 0.5) * 0.0012 - web * 0.0024 - c * 0.004; k = 0.88 + (n - 0.5) * 0.42 + (br - 0.5) * 0.14 - web * 0.34; q = 0.9; b = c * 0.75;
    } },
    /* Glazed courtyard tiles with a star in every other one. */
    glaze: { size: 2.4, fit: 0.8, fine: 'grit', soft: 0.3, bare: '#c9b48a', fn(x, y, u, v) {
      courses(u, v, 2.4, 6, 6, 0, 0.012); const i = floor(u * 6), j = floor(v * 6), X = abs(fx - 0.5), Y = abs(fy - 0.5), star = min(max(X, Y), (X + Y) * 0.7071), odd = (i + j) % 2, f = step(0.003, 0.012, d), n = a(x, y, 2), line = star > 0.25 && star < 0.3, chip = worn(x, y, 1 - step(0, 0.03, d), 0.02); h = f * 0.006 + (dice(id, 2) - 0.5) * 0.002 + (n - 0.5) * 0.0024 - chip * 0.003;
      k = mix(0.55, 0.92 + (dice(id, 3) - 0.5) * 0.12 + (n - 0.5) * 0.12, f); r = G = B = 1; if (f > 0.5 && odd) { if (star < 0.25) { r = 0.32; G = 0.62; B = 0.72; } else if (!line && star > 0.3) { r = 0.98; G = 0.93; B = 0.86; } } else if (f > 0.5 && X + Y > 0.86) { r = 0.8; G = 0.36; B = 0.26; } q = mix(0.92, 0.3 + (n - 0.5) * 0.3, f); b = chip * f;
    } },
    /* Loop pile, with moons, dots and stars woven into it. */
    carpet: { size: 3.2, fine: 'weave', bare: '#ffffff', fn(x, y, u, v) {
      const n = 96, j = floor(v * n), c = u * n + (j % 2) * 0.5, i = floor(c), X = c - i - 0.5, Y = v * n - j - 0.5, l = 1 - min(1, hypot(X, Y * 1.1) * 1.75), cu = u * 4, cv = v * 4, I = floor(cu), J = floor(cv), P = cu - I - 0.5, Q = cv - J - 0.5, z = (I * 5 + J * 3) % 4, R = hypot(P, Q), A = Math.atan2(Q, P); let m = 0; if (z === 0) m = R < 0.2 ? 1 : 0; else if (z === 1) m = R < 0.3 * (0.72 + 0.28 * cos(A * 5 + 1.57)) ? -1 : 0; else if (z === 2) m = R < 0.27 && hypot(P - 0.12, Q - 0.06) > 0.2 ? 1 : 0; else m = R > 0.17 && R < 0.24 ? -1 : 0;
      const t = dice(i % n + j * 7, 2); h = l * 0.009 + (t - 0.5) * 0.004 + (a(x, y) - 0.5) * 0.01 + abs(m) * 0.003; k = (0.66 + 0.3 * l) * (0.94 + (t - 0.5) * 0.18 + (a(x, y) - 0.5) * 0.24) * (m > 0 ? 1.12 : m < 0 ? 0.76 : 1); q = 0.98; b = m > 0 ? 0.42 : 0;
    } },
    /* Wallpaper: stripes with little stars, pressed into the paper. */
    stripes: { size: 2.4, fine: 'weave', soft: 0.4, bare: '#ffffff', fn(x, y, u, v) {
      const c = u * 6, i = floor(c), X = c - i - 0.5, odd = i % 2, n = a(x, y), R0 = (v * 6 + odd * 0.5) % 1 - 0.5, R = hypot(X, R0), A = Math.atan2(R0, X), star = odd && R < 0.17 * (0.7 + 0.3 * cos(A * 5 - 1.57)) ? 1 : 0, rib = abs(abs(X) - 0.5) < 0.03 ? 1 : 0; h = star * 0.003 + rib * 0.002 + (n - 0.5) * 0.004 + (g(x, y) - 0.5) * 0.0008; k = (odd ? 0.99 : 0.88) + (n - 0.5) * 0.08; q = 0.86 - star * 0.4; b = star * 0.8 + rib * 0.3;
    } },
    /* Wallpaper: leaves on a stalk. */
    leaves: { size: 2.4, fine: 'weave', soft: 0.4, bare: '#ffffff', fn(x, y, u, v) {
      const c = u * 4, i = floor(c), X = c - i - 0.5 + 0.09 * sin((v * 2 + (i % 2) * 0.5) * TAU), n = a(x, y); let m = abs(X) < 0.018 ? 1 : 0, rib = 0; const V = v * 10 + (i % 2) * 0.5, j = floor(V), s = j % 2 ? 1 : -1, P = X * s, Q = V - j - 0.5; { const l = (P * 0.86 + Q * 0.2) / 0.36, w = (Q * 0.4 - P * 0.42 + 0.02) / 0.14; if (l > 0 && l < 1) { const e = sin(l * PI) * 0.9; if (abs(w) < e) { m = 1; rib = abs(w) < 0.08 ? 1 : 0; } } } h = m * 0.003 - rib * 0.0015 + (n - 0.5) * 0.004; k = (m ? 0.8 : 0.98) + (n - 0.5) * 0.08 + rib * 0.1; q = 0.85 - m * 0.25; b = m ? 0 : 0.16;
    } },
    /* Toy blocks: enamel over beech. The grain still shows, and corners have been chewed. */
    toy: { size: 2.4, long: 1, fine: 'brush', soft: 0.4, bare: '#e8c391', fn(x, y, u, v) {
      const n = a(x, y), ring = v * 9 + (field.a[(y & M) << L | (x >> 1) & M] - 0.5) * 6, l = 0.5 + 0.5 * sin(ring * TAU), f = field.g[(y * 2 & M) << L | (x >> 3) & M], c = worn(x, y, 0, -0.05), dent = step(0.7, 0.82, a(x, y, 4, 9)); h = l * 0.0016 + (f - 0.5) * 0.0018 + (n - 0.5) * 0.004 - c * 0.002 - dent * 0.003; k = 0.93 + (n - 0.5) * 0.2 - (1 - l) * 0.08 + (f - 0.5) * 0.12; q = 0.36 + (f - 0.5) * 0.3 + dent * 0.16 + c * 0.3; b = c;
    } },
    /* Stones in tar, patched, with cracks that were sealed again. */
    asphalt: { size: 4.8, fine: 'grit', bare: '#4d5670', fn(x, y) {
      const o = (y & M) << L | x & M, p = (y * 5 & M) << L | x * 5 & M, s = field.small, c = field.big, n = a(x, y), st = 1 - step(0.15, 0.5, s.one[p]), t = dice(s.id[p], 5), wob = (a(x, y, 4) - 0.5) * 0.12, cr = 1 - step(0.018, 0.05, abs(c.two[o] - c.one[o] + wob)), tar = cr * step(0.46, 0.56, a(x, y, 1, 9)), patch = step(0.6, 0.62, a(x, y, 1, 23)); h = st * 0.0026 * (0.4 + t) + (n - 0.5) * 0.02 + (g(x, y) - 0.5) * 0.003 + tar * 0.004 - patch * 0.004; k = 0.72 + st * (t - 0.4) * 0.5 + (n - 0.5) * 0.3 - patch * 0.16; q = 0.9 - tar * 0.4 - patch * 0.06; b = tar * 0.85;
    } },
    /* Roofing felt in strips, sown with grit. */
    felt: { size: 3, fine: 'grit', bare: '#8b8272', fn(x, y, u, v) {
      const f = v * 3, j = floor(f), t = f - j, lap = t < 0.045 ? 1 - t / 0.045 : 0, n = a(x, y), p = (y * 4 & M) << L | x * 4 & M, s = field.small, st = 1 - step(0.2, 0.55, s.one[p]), z = dice(s.id[p], 3), pool = step(0.62, 0.7, a(x, y, 1, 12)); h = (1 - t) * 0.006 + st * 0.0035 + (n - 0.5) * 0.014; k = 0.82 + st * (z - 0.4) * 0.42 + (n - 0.5) * 0.3 - lap * 0.45 + (dice(j, 6) - 0.5) * 0.06 - pool * 0.1; q = 0.94 - pool * 0.36; b = 0;
    } },
    /* Trodden snow. */
    snow: { size: 4.8, fine: 'grit', bare: '#bfe0ee', fn(x, y) {
      const n = a(x, y), m = a(x, y, 2, 6), o = (y & M) << L | x & M, s = field.small, clod = step(0.6, 0.72, a(x, y, 6, 4)) * (dice(s.id[o], 7) > 0.6 ? 1 : 0); h = (n - 0.5) * 0.13 + (m - 0.5) * 0.05 + (g(x, y) - 0.5) * 0.007 + clod * 0.007; const low = step(0.52, 0.3, n); k = 0.985 + (g(x, y) - 0.5) * 0.05; b = step(0.54, 0.26, n) * 0.62 + step(0.5, 0.3, m) * 0.26; q = 0.62 + (g(x, y, 4) - 0.5) * 0.7 + low * 0.1;
    } },
    /* Blocks cut from it. */
    igloo: { size: 2.4, fine: 'grit', bare: '#a9d6ea', fn(x, y, u, v) {
      courses(u, v, 2.4, 6, 4, 0.5, 0.075); d += (a(x, y, 2) - 0.5) * 0.03; const f = step(-0.004, 0.075, d), n = a(x, y, 2, 3), saw = field.g[(y >> 2 & M) << L | x * 2 & M]; h = f * 0.034 + (dice(id, 2) - 0.5) * 0.01 + (n - 0.5) * 0.018 + (saw - 0.5) * 0.003; k = 0.97 + (dice(id, 3) - 0.5) * 0.05 - (1 - f) * 0.04; q = 0.75; b = (1 - f) * 0.75 + step(0.5, 0.3, n) * 0.2;
    } },
    /* Paint with frost creeping over it. */
    frost: { size: 2.4, long: 1, fine: 'brush', soft: 0.6, bare: '#f4fbff', fn(x, y, u, v) {
      const n = a(x, y), z = a(x, y, 3, 5), l = 0.5 + 0.5 * sin((v * 11 + (field.a[(y & M) << L | (x >> 1) & M] - 0.5) * 6) * TAU), ice = step(0.53, 0.7, n * 0.62 + z * 0.24 + g(x, y) * 0.14); h = l * 0.0014 + (z - 0.5) * 0.004 + ice * 0.0035 + ice * (g(x, y, 2) - 0.5) * 0.004; k = 0.95 + (z - 0.5) * 0.12 - (1 - l) * 0.04; q = mix(0.5, 0.78, ice); b = ice * 0.72;
    } },
    /* Oak blocks laid in a basket weave. */
    parquet: { size: 2.4, fine: 'brush', soft: 0.6, bare: '#ffffff', fn(x, y, u, v) {
      const c = u * 4, e = v * 4, i = floor(c), j = floor(e), turn = (i + j) % 2, p = turn ? e - j : c - i, s = turn ? c - i : e - j, F = s * 5, n = floor(F), t = F - n, w = 0.12; id = (turn ? 50 : 0) + i * 23 + j * 41 + n; const X = turn ? y : x, Y = turn ? x : y, dd = min(min(t, 1 - t) * w, min(p, 1 - p) * 0.6), f = field.g[(Y * 2 + id * 9 & M) << L | (X >> 3) + id * 5 & M], ring = 0.5 + 0.5 * sin((t * 2.4 + (field.a[(Y + id * 31 & M) << L | (X >> 1) & M] - 0.5) * 5) * TAU), gap = step(0.0008, 0.005, dd);
      h = gap * 0.0024 + (dice(id, 4) - 0.5) * 0.0012 + (f - 0.5) * 0.0012; k = mix(0.38, (0.7 + dice(id, 1) * 0.3) * (0.86 + ring * 0.14) * (0.84 + f * 0.32), gap); G = 1 - (dice(id, 5) - 0.5) * 0.05; B = 1 - dice(id, 5) * 0.12; q = 0.36 + (f - 0.5) * 0.24 + (a(x, y) - 0.5) * 0.3 + (1 - gap) * 0.3; b = 0;
    } },
    /* Upholstery: coarse weave, stitched into squares with a button at every corner. */
    fabric: { size: 1.8, fit: 0.9, fine: 'weave', bare: '#ffffff', fn(x, y, u, v) {
      const n = 60, i = floor(u * n), j = floor(v * n), X = u * n - i - 0.5, Y = v * n - j - 0.5, over = (i + j) % 2, t = over ? 1 - 1.6 * Y * Y * 2 : 1 - 1.6 * X * X * 2, U = u * 2 + v * 2, W = u * 2 - v * 2, P = abs(((U % 1) + 1) % 1 - 0.5), Q = abs(((W % 1) + 1) % 1 - 0.5), s = 0.5 - max(P, Q), btn = hypot(0.5 - P, 0.5 - Q), puff = 1 - Math.pow(1 - min(1, s * 2), 3); h = t * 0.0022 + puff * 0.034 - (1 - step(0, 0.02, s)) * 0.004 + (btn < 0.05 ? 0.012 * sqrt(1 - btn / 0.05) : 0); k = (0.82 + 0.16 * t) * (0.86 + 0.14 * step(0, 0.09, s)) + (dice(over ? j : i, 8) - 0.5) * 0.08; if (btn < 0.05) k *= 0.8; q = 0.96; b = 0;
    } },
    /* Book cloth and leather. */
    leather: { size: 1.6, fine: 'grit', bare: '#d9b98f', fn(x, y) {
      const s = field.small, o = (y * 2 & M) << L | x * 2 & M, c = s.two[o] - s.one[o], n = a(x, y), w = worn(x, y, 0, -0.02); h = step(0, 0.3, c) * 0.003 + (n - 0.5) * 0.006; k = 0.86 + step(0, 0.2, c) * 0.1 + (n - 0.5) * 0.16; q = 0.5 + (1 - step(0, 0.2, c)) * 0.25 + (n - 0.5) * 0.2; b = w * 0.4;
    } },
    /* Trees, tanks, lamps and pickups: painted by hand. */
    soft: { size: 1.2, fine: 'brush', soft: 0.5, bare: '#ffffff', fn(x, y) { const n = a(x, y), f = field.g[(y * 2 & M) << L | (x >> 2) & M]; h = (n - 0.5) * 0.005 + (f - 0.5) * 0.0012; k = 0.95 + (n - 0.5) * 0.14 + (f - 0.5) * 0.08; q = 0.62 + (n - 0.5) * 0.3; b = 0; } },
    /* The lake: clear, with cracks that go down, white scratches and snow blown over it. */
    ice: { size: 7, fine: 'grit', soft: 0.25, bare: '#f6fcff', fn(x, y) {
      const o = (y & M) << L | x & M, c = field.big, s = field.small, wob = (a(x, y, 4) - 0.5) * 0.16, n = a(x, y), deep = c.two[o] - c.one[o] + wob * 0.6, cr = 1 - step(0.004, 0.03, abs(deep)), halo = 1 - step(0, 0.26, abs(deep)), web = (1 - step(0.01, 0.06, s.two[o] - s.one[o] + wob * 0.3)) * step(0.52, 0.66, a(x, y, 1, 8)), scr = step(0.8, 0.87, field.g[(y * 2 + (x >> 3) & M) << L | (x >> 4) & M]) * step(0.45, 0.6, a(x, y, 2, 3)), snow = step(0.6, 0.76, a(x, y, 1, 15) * 0.8 + g(x, y) * 0.2), bub = (dice(s.id[o], 5) > 0.82 ? 1 : 0) * (1 - step(0.1, 0.24, s.one[o]));
      h = (n - 0.5) * 0.012 - cr * 0.003 + snow * 0.01 + snow * (g(x, y) - 0.5) * 0.006; k = 0.8 + n * 0.24 - halo * 0.02; r = 0.86 + n * 0.14; b = clamp(cr * 0.75 + halo * 0.16 + web * 0.4 + scr * 0.4 + snow * 0.9 + bub * 0.35); q = 0.07 + web * 0.2 + scr * 0.25 + cr * 0.2 + snow * 0.75 + (n - 0.5) * 0.1;
    } }
  };

  /* ---------- up close: a small tile of grain laid over everything. r, g slopes, b light ---------- */
  const grains = {};
  const grain = kind => {
    if (grains[kind]) return grains[kind]; const n = 256, H = new Float32Array(n * n), out = new Uint8Array(n * n * 4); let s = 5; const z = () => (s = s * 48271 % 2147483647) / 2147483647, add = (i, j, v) => { H[(i & 255) + (j & 255) * n] += v; };
    if (kind === 'grit') { for (let i = 0; i < 9000; i++) { const p = z() * n | 0, t = z() * n | 0, v = (z() - 0.42) * 0.8, w = z() < 0.12 ? 2 : 1; for (let e = -w; e <= w; e++) for (let f = -w; f <= w; f++) add(p + e, t + f, v * max(0, 1 - hypot(e, f) / (w + 0.6))); } }
    else if (kind === 'brush') { for (let i = 0; i < 5200; i++) { const p = z() * n | 0, t = z() * n | 0, l = 20 + z() * 110 | 0, v = (z() - 0.5) * 0.5; for (let e = 0; e < l; e++) add(p + e, t, v * sin(e / l * PI)); } }
    else if (kind === 'fold') { const c = new Float32Array(n * n).fill(0.5), e = new Float32Array(n * n).fill(0.5); layer(c, 4, 1, 33, n); layer(e, 4, 1, 37, n); layer(e, 8, 0.6, 39, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = i + j * n, u = c[o] - 0.5, r = 1 - abs(sin((j * 6 / n + i * 2 / n + u * 1.1) * PI)), s = 1 - abs(sin((j * 4 / n - i * 3 / n + u * 1.3) * PI)); H[o] = Math.pow(r, 1.8) * step(0.45, 0.75, e[o]) * 4.5 + Math.pow(s, 1.8) * step(0.55, 0.25, e[o]) * 4.5; } }
    else for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = i >> 3, t = j >> 3, over = (p + t) % 2, e = (i & 7) / 7 - 0.5, f = (j & 7) / 7 - 0.5; H[i + j * n] = 1.2 * sqrt(max(0, 1 - 3.4 * (over ? f * f : e * e))) + (z() - 0.5) * 0.3; }
    let m = 0; for (const v of H) m += v; m /= n * n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = i + j * n, dx = H[(i + 1 & 255) + j * n] - H[(i - 1 & 255) + j * n], dy = H[i + (j + 1 & 255) * n] - H[i + (j - 1 & 255) * n], l = 1 / hypot(dx, dy, 1.5); out[o * 4] = 127.5 - dx * l * 127; out[o * 4 + 1] = 127.5 - dy * l * 127; out[o * 4 + 2] = clamp(0.5 + (H[o] - m) * 0.3) * 255; out[o * 4 + 3] = 255; }
    return grains[kind] = texture(out, n);
  };
  const texture = (data, n, colour) => { const t = new T.DataTexture(data, n, n, T.RGBAFormat); if (colour) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  let blank, level, cloud;
  const plain = () => { if (blank) return; const f = (c, colour) => { const p = new Uint8Array(16); for (let i = 0; i < 16; i++) p[i] = c[i % 4]; return texture(p, 2, colour); }; blank = f([242, 242, 242, 255], true); level = f([128, 128, 200, 0]); const n = 128, p = new Uint8Array(n * n * 4), l = new Float32Array(n * n).fill(0.5); [[4, 0.6], [8, 0.4], [16, 0.3], [32, 0.2]].forEach(([c, v], i) => layer(l, c, v, 3 + i * 2, n)); for (let i = 0; i < n * n; i++) { p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = clamp(l[i]) * 255; p[i * 4 + 3] = 255; } cloud = texture(p, n); };

  /* ---------- the material ---------- */
  const mats = new Map(), queue = [];
  const material = (name, o = {}) => {
    let m = mats.get(name); if (m) return m; plain(); const def = PAINT[name];
    m = new T.MeshStandardMaterial({ map: blank, normalMap: level, vertexColors: !o.colour, color: o.colour || 0xffffff, roughness: 1, metalness: o.metal || 0 });
    const u = { uFine: { value: grain(def.fine) }, uCloud: { value: cloud }, uBare: { value: new T.Color(def.bare) }, uScale: { value: new T.Vector2(def.size / 0.42, def.size / 19) }, uSoft: { value: def.soft ?? 1 } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uFine, uCloud; uniform vec3 uBare; uniform vec2 uScale; uniform float uSoft;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nvec4 made = texture2D(normalMap, vNormalMapUv), fine = texture2D(uFine, vMapUv * uScale.x); float cloudy = texture2D(uCloud, vMapUv * uScale.y).r - 0.5, light = 1.0 + (fine.b - 0.5) * 0.42 * uSoft;')
        /* Large soft patches keep the repeat out of sight. */
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= light * (1.0 + cloudy * 0.26); diffuseColor.rgb = mix(diffuseColor.rgb, uBare * (0.86 + cloudy * 0.2) * light, made.a);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(made.b + cloudy * 0.2 + (fine.b - 0.5) * 0.3 * uSoft, 0.05, 1.0);')
        .replace('#include <normal_fragment_maps>', 'vec3 tilt; tilt.xy = made.xy * 2.0 - 1.0 + (fine.xy * 2.0 - 1.0) * 0.55 * uSoft; tilt.z = sqrt(max(0.05, 1.0 - dot(tilt.xy, tilt.xy))); normal = normalize(tbn * tilt);');
    };
    m.customProgramCacheKey = () => 'made'; m.userData.size = def.size; mats.set(name, m); queue.push({ name, m, def, y: 0, pass: 0 }); return m;
  };

  /* Shader text: tip a normal by the slopes s of a texture laid out by uv. For the materials of stage.js and figure.js. */
  const LEAN = 'vec3 lean(vec3 n, vec2 uv, vec2 s) { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), p = cross(b, n), q = cross(n, a); vec2 u = dFdx(uv), v = dFdy(uv); vec3 t = p * u.x + q * v.x, w = p * u.y + q * v.y; float d = max(dot(t, t), dot(w, w)); return d == 0.0 ? n : normalize(n + (t * s.x + w * s.y) * inversesqrt(d)); }\n';
  /* Sawn wood for the crates: colours a (the wood), b (dark), c (light). */
  const woods = new Map();
  const wood = (a, b, c) => {
    const key = a + b + c; if (woods.has(key)) return woods.get(key); const n = 512, l = new Float32Array(n * n).fill(0.5), f = new Float32Array(n * n).fill(0.5); layer(l, 4, 0.6, 21); layer(l, 8, 0.4, 23); layer(l, 32, 0.12, 25); layer(f, 128, 0.7, 27); layer(f, 256, 0.6, 29); const [A, B, C] = [a, b, c].map(v => { const k = new T.Color(v); return [k.r, k.g, k.b]; }), out = new Uint8Array(n * n * 4), knots = Array.from({ length: 7 }, (_, i) => [dice(i, 31) * n, dice(i, 32) * n, 7 + dice(i, 33) * 9]);
    for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o++) { let pull = 0, dark = 0; for (const [p, q, s] of knots) { const e = min(abs(x - p), n - abs(x - p)) / 2.6, w = min(abs(y - q), n - abs(y - q)), d = hypot(e, w) / s; if (d < 4) { pull += Math.exp(-d * d * 0.6) * 1.6; dark = max(dark, 1 - step(0.55, 1, d)); } }
      const z = y / n * 22 + (l[y * n + (x >> 1)] - 0.5) * 9 + pull * 2, s = z - floor(z), ring = s < 0.75 ? s / 0.75 : (1 - s) / 0.25, fine = f[(y * 2 & 511) * n + (x >> 4)], big = l[(y + 200 & 511) * n + x], t = clamp((ring - 0.45) * 0.34 + (fine - 0.5) * 0.7 + (big - 0.5) * 0.5 + dark * 0.75, -0.55, 0.8); for (let i = 0; i < 3; i++) out[o * 4 + i] = 255 * Math.pow(clamp(t > 0 ? mix(A[i], B[i], t * 0.75) : mix(A[i], C[i], -t)), 0.4545); out[o * 4 + 3] = 255; }
    const t = texture(out, n, true); t.repeat.set(1.5, 2.5); woods.set(key, t); return t;
  };

  /* ---------- lava: crusts drifting on a glow that never holds still ---------- */
  const heat = { value: 0 }; let melt;
  const lava = () => {
    if (melt) return melt; plain(); const def = { size: 7, fn(x, y) { const o = (y & M) << L | x & M, c = field.big, s = field.small, w = (a(x, y, 3) - 0.5) * 0.34 + (a(x, y, 8) - 0.5) * 0.12; h = 0; k = 1; r = clamp(c.two[o] - c.one[o] + w * 0.5); G = clamp(a(x, y, 4) * 0.7 + g(x, y) * 0.3); B = clamp(s.two[o] - s.one[o] + w * 0.6); q = 1; } };
    melt = new T.MeshBasicMaterial({ map: blank, toneMapped: false }); const u = { uCloud: { value: cloud }, uTime: heat };
    melt.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCloud; uniform float uTime;').replace('#include <map_fragment>', `
      vec2 at = vMapUv + vec2(sin(uTime * 0.13) * 0.05 + uTime * 0.004, cos(uTime * 0.11) * 0.05); vec2 sway = vec2(texture2D(uCloud, at * 0.9 + uTime * 0.013).r, texture2D(uCloud, at * 0.9 - uTime * 0.011).r) - 0.5; vec3 c = texture2D(map, at + sway * 0.06).rgb;
      float beat = texture2D(uCloud, at * 0.8 + vec2(uTime * 0.03, -uTime * 0.021)).r - 0.5, rim = c.r + beat * 0.16, crack = 1.0 - smoothstep(0.0, 0.1, rim), warm = 1.0 - smoothstep(0.02, 0.42, rim), vein = 1.0 - smoothstep(0.0, 0.09, c.b);
      float glow = clamp(crack * 0.5 + warm * 0.42 + vein * (0.16 + beat * 0.9 + warm * 0.2) + (c.g - 0.5) * 0.5 + 0.16 + beat * 0.3, 0.0, 1.0);
      vec3 hot = mix(vec3(0.17, 0.02, 0.012), vec3(0.62, 0.05, 0.012), smoothstep(0.02, 0.26, glow)); hot = mix(hot, vec3(1.0, 0.17, 0.012), smoothstep(0.24, 0.5, glow)); hot = mix(hot, vec3(1.0, 0.42, 0.04), smoothstep(0.5, 0.78, glow)); hot = mix(hot, vec3(1.0, 0.8, 0.24), smoothstep(0.78, 1.0, glow)); diffuseColor.rgb = hot;`); };
    melt.customProgramCacheKey = () => 'melt'; queue.push({ name: 'lava', m: melt, def, flat: true, y: 0, pass: 0 }); return melt;
  };

  /* ---------- painting, a few rows at a time ---------- */
  let hot = null;
  const row = j => { /* true when the material is finished */
    const { def } = j;
    if (!field) field = { n: 0 }; if (field.n < JOBS.length) { JOBS[field.n++](field); return false; }
    if (!hot) hot = { H: new Float32Array(N * N), A: new Uint8Array(N * N * 4), Z: new Uint8Array(N * N * 4) }; const { H, A, Z } = hot;
    const until = min(N, j.y + 16), srgb = j.flat ? v => v * 255 : v => 255 * Math.pow(v <= 0 ? 0 : v > 1 ? 1 : v, 0.4545);
    if (j.pass === 0) { for (let y = j.y; y < until; y++) for (let x = 0, o = y * N; x < N; x++, o++) { r = G = B = 1; b = 0; def.fn(x, y, x / N, y / N); H[o] = h; A[o * 4] = srgb(k * r); A[o * 4 + 1] = srgb(k * G); A[o * 4 + 2] = srgb(k * B); A[o * 4 + 3] = 255; Z[o * 4 + 2] = clamp(q, 0.04, 1) * 255; Z[o * 4 + 3] = clamp(b) * 255; } }
    else { const e = N / def.size / 2; for (let y = j.y; y < until; y++) for (let x = 0, o = y * N; x < N; x++, o++) { const dx = (H[y * N + (x + 1 & M)] - H[y * N + (x - 1 & M)]) * e, dy = (H[(y + 1 & M) * N + x] - H[(y - 1 & M) * N + x]) * e, l = 1 / sqrt(dx * dx + dy * dy + 1); Z[o * 4] = 127.5 - dx * l * 127; Z[o * 4 + 1] = 127.5 - dy * l * 127; } }
    if ((j.y = until) < N) return false; j.y = 0; if (j.flat) { j.m.map = texture(A, N); j.m.map.repeat.setScalar(UNIT / def.size); hot = null; return true; } if (j.pass++ === 0) return false;
    j.m.map = texture(A, N, true); j.m.normalMap = texture(Z, N); for (const t of [j.m.map, j.m.normalMap]) t.repeat.setScalar(UNIT / def.size); hot = null; return true;
  };
  const next = () => { if (queue.length && row(queue[0])) queue.shift(); if (!queue.length && field) field = null; };
  /* What is left to paint and to hand to the graphics card, in small steps. */
  const steps = R => { const l = []; if (!queue.length) return l; const mine = queue.map(j => j.m), n = JOBS.length + queue.length * (N / 8 + 2); for (let i = 0; i < n; i++) l.push(next); l.push(() => { while (queue.length) next(); }, ...mine.flatMap(m => [() => R.initTexture(m.map), () => m.normalMap && R.initTexture(m.normalMap)])); return l; };
  /* Paint for so many milliseconds. True while there is more to do. */
  const work = ms => { const t = performance.now(); while (queue.length && performance.now() - t < ms) next(); return queue.length > 0; };

  return { UNIT, material, lava, heat, work, steps, grain, PAINT, get busy() { return queue.length; }, wood, LEAN };
})();
