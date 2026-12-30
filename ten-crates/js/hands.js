/* A hand with a palm, a thumb and four fingers that close round whatever it holds.
   A hand and its arm are one skinned mesh. A pose is a list of joints, worked out from the thickness of the handle, so the fingers lie on it.
   Everything here is in tenths of a metre, in the space of the palm: +x is the back of the hand, +y the side of the thumb, -z where the fingers point.
   That is a right hand; a left hand is its mirror image. */
var Hands = (() => {
  const T = THREE, U = 0.1, V = (x, y, z) => new T.Vector3(x, y, z);
  const PALM = 0.17, HZ = -0.3; /* half the thickness of the palm, and how far in front of its middle a handle lies */
  const WRIST = [0.03, -0.03, 0.6];
  const ROOT = [[0.04, 0.35, -0.37], [0.05, 0.117, -0.43], [0.05, -0.117, -0.41], [0.03, -0.335, -0.32]];
  const LEN = [[0.42, 0.28, 0.2], [0.46, 0.31, 0.21], [0.43, 0.29, 0.2], [0.34, 0.22, 0.18]], RAD = [[0.118, 0.108, 0.099, 0.084], [0.12, 0.11, 0.101, 0.086], [0.116, 0.106, 0.097, 0.083], [0.103, 0.094, 0.086, 0.074]];
  const TROOT = [-0.1, 0.26, 0.33], TLEN = [0.4, 0.32, 0.25], TRAD = [0.175, 0.138, 0.128, 0.102];
  const SEG = 15, JOINTS = 20; /* five fingers of three bones, four joints each; bone 15 is the palm */

  /* ---------- poses ---------- */
  const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  /* Walk along the outline round the handle, a finger's thickness off it, until the next joint is one bone away. */
  const walk = (out, from, len, y1, c, ex, ez, a0, dir) => {
    let a = a0, best = 9, at = a0; for (let i = 0; i < 110; i++, a += dir * 0.045) { const x = c[0] + ex * spow(Math.cos(a), 0.72), z = c[1] - ez * spow(Math.sin(a), 0.72), d = Math.hypot(x - from[0], y1 - from[1], z - from[2]); if (Math.abs(d - len) < best) { best = Math.abs(d - len); at = a; } if (d >= len) break; }
    out.push([c[0] + ex * spow(Math.cos(at), 0.72), y1, c[1] - ez * spow(Math.sin(at), 0.72)]); return at;
  };
  /* o: an, af = half the thickness of the handle across the palm and along the fingers; tilt = how far it leans towards the fingers;
     thumb: 'wrap' round the handle, 'along' its back, 'flat' beside it, 'side' = along it, across from the fingers;
     index: 'wrap', 'point', 'along' the back of the handle, the place of a trigger in palm space, or { ring: the middle of a ring it goes through };
     up: how many fingers are stretched; open: 0..1. */
  const pose = (o = {}) => {
    const an = o.an ?? 0.16, af = o.af ?? 0.16, tilt = o.tilt || 0, tan = Math.tan(tilt), cos = Math.cos(tilt), hx = -(PALM + an), open = o.open || 0, J = [];
    for (let f = 0; f < 4; f++) {
      const R = RAD[f], r = R[1] * 1.02 + 0.006, y = ROOT[f][1], c = [hx, HZ - y * tan], ex = an + r, ez = af / cos + r, l = [ROOT[f].slice()];
      if (f < (o.up || 0)) { for (let k = 0; k < 3; k++) l.push([l[k][0] - 0.012 * k, l[k][1] * (o.up > 2 ? 1.05 : 0.97), l[k][2] - LEN[f][k]]); }
      else if (f === 0 && o.index && o.index.ring) { const [x, y0, z] = o.index.ring; l.push([x + 0.33, y0 * 0.75 + y * 0.25, z - 0.12], [x + 0.04, y0, z - 0.05], [x - 0.16, y0 - 0.02, z + 0.06]); }
      else if (f === 0 && o.index === 'along') { for (let k = 0, s = 0; k < 3; k++) { s += LEN[0][k]; const yy = y + cos * s, off = af + r * 0.9; l.push([hx * [0.55, 0.92, 1][k], yy + Math.sin(tilt) * off * (k ? 1 : 0.8), HZ - yy * tan + cos * off + 0.02]); } }
      else if (f === 0 && Array.isArray(o.index)) {
        /* Along the frame, then round to the front of the trigger. */
        const [tx, ty, tz] = o.index, side = Math.max(tx + (o.slab ?? 0.17) + r, -0.04); l.push([side * 0.8 + 0.01, ROOT[0][1] * 0.45 + ty * 0.55, ROOT[0][2] - 0.36], [side - 0.05, ty, Math.min(tz - 0.05, ROOT[0][2] - 0.5)], [tx + 0.02, ty - 0.01, tz - 0.02]);
      } else if (f === 0 && o.index === 'point') { const side = hx + (o.slab ?? 0.17) + r; l.push([side + 0.05, y + 0.02, -0.78], [side + 0.03, y + 0.03, -1.05], [side + 0.0, y + 0.02, -1.25]); }
      else { let a = 0; for (let k = 0; k < 3; k++) a = walk(l, l[k], LEN[f][k], y * (1 - 0.05 * (k + 1)), c, ex + open * (0.1 + 0.16 * k), ez + open * (0.12 + 0.1 * k), a, 1); }
      J.push(...l);
    }
    const r = TRAD[2], l = [TROOT.slice()], back = y => HZ - y * tan + af / cos + r;
    if (o.thumb === 'along') { l.push([hx * 0.55, 0.56, Math.min(0.24, back(0.56) + 0.03)]); const d = [0, cos, -Math.sin(tilt)]; for (let k = 1; k < 3; k++) l.push([hx + (k === 1 ? 0.06 : 0.02), l[k][1] + d[1] * TLEN[k], back(l[k][1] + d[1] * TLEN[k]) - 0.02]); }
    else if (o.thumb === 'side') { const x = hx - an - r * 0.75, at = y => [x, y, HZ - y * tan + 0.05], b = at(0.4), c = at(0.4 + cos * TLEN[2] * 1.05); l.push([-0.36, 0.42, (0.33 + b[2]) * 0.5 + 0.12], b, c); }
    else if (o.thumb === 'flat') { const x = hx - an * 0.6 - r; l.push([Math.max(x + 0.12, -0.34), 0.46, 0.06], [x, 0.52, -0.22], [x - 0.02, 0.5, -0.47]); }
    else { const ty = [0.4, 0.47, 0.43]; let a = -0.35; for (let k = 0; k < 3; k++) { const c = [hx, HZ - ty[k] * tan * 0.8]; a = walk(l, l[k], TLEN[k], ty[k], c, an + r + open * 0.14 * (k + 1), af / cos + r + open * 0.1, a, -1); } }
    J.push(...l); return Float32Array.from(J.flat());
  };

  /* Where the palm has to be so that a handle at o, running along y (towards the thumb), rests against it. n points from the palm into the handle. */
  const vx = V(), vy = V(), vz = V(), vf = V(), bm = new T.Matrix4();
  const place = (side, { o, y, n, an = 0.16, tilt = 0 }) => {
    vf.crossVectors(side > 0 ? n : y, side > 0 ? y : n).normalize(); const c = Math.cos(tilt), s = Math.sin(tilt);
    vy.copy(y).multiplyScalar(c).addScaledVector(vf, -s).normalize(); vz.copy(y).multiplyScalar(-s).addScaledVector(vf, -c).normalize(); vx.crossVectors(vy, vz);
    const q = new T.Quaternion().setFromRotationMatrix(bm.makeBasis(vx, vy, vz)), p = V(-side * (PALM + an) * U, 0, HZ * U).applyQuaternion(q).negate().add(o);
    return { p, q };
  };

  /* ---------- bones ---------- */
  /* Fifteen finger bones for a list of joints; at = the palm. The back of a finger looks away from what it holds, the thumb's nail away from the fingers. */
  const FOREARM = SEG + 1, UPPER = SEG + 2, REACH = 2.7, bl = new T.Matrix4(), ba = V(), bb = V(), bk = V(), bs = V();
  const frames = (at, j, put) => {
    for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) {
      const i = (f * 4 + k) * 3; ba.set(j[i], j[i + 1], j[i + 2]); bb.set(j[i + 3], j[i + 4], j[i + 5]).sub(ba); const len = bb.length() || 1e-3; bb.divideScalar(len);
      if (f < 4) bs.set(0, 1, 0); else bs.set(bb.z * 0.9 + 0.2, 0.25, -bb.x + 0.1); bk.crossVectors(bb, bs); if (bk.lengthSq() < 1e-4) bk.set(1, 0, 0); bk.normalize(); bs.crossVectors(bb, bk);
      put(f * 3 + k).multiplyMatrices(at, bl.makeBasis(bk, bs, bb.multiplyScalar(len / (f < 4 ? LEN[f][k] : TLEN[k]))).setPosition(ba));
    }
  };

  /* ---------- the skin ----------
     One surface from the fingertips to the shoulder, drawn round a hand at rest: fingers a little apart and half bent. */
  const REST = (() => {
    const l = []; for (let f = 0; f < 4; f++) { let p = ROOT[f].slice(), a = 0.26; const s = [0.13, 0.03, -0.07, -0.2][f]; l.push(...p); for (let k = 0; k < 3; k++, a += 0.36) { p = [p[0] - Math.sin(a) * LEN[f][k], p[1] + Math.cos(a) * Math.sin(s) * LEN[f][k], p[2] - Math.cos(a) * Math.cos(s) * LEN[f][k]]; l.push(...p); } }
    let p = TROOT.slice(); l.push(...p); [[-0.36, 0.76, -0.54], [-0.24, 0.52, -0.82], [-0.18, 0.4, -0.9]].forEach((d, k) => { p = p.map((v, i) => v + d[i] * TLEN[k]); l.push(...p); }); return l;
  })();
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  /* A bone with flesh on it: thicker at the ends. */
  const bone = (x, y, z, ax, ay, az, bx, by, bz, r0, r1, waist = 0) => { const dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - mix(r0, r1, t) * (1 - waist * Math.sin(t * Math.PI)); };
  /* Half the width and thickness of the arm at z. */
  const ARM = [[0.4, 0.15, 0.25], [0.62, 0.155, 0.225], [0.95, 0.175, 0.225], [1.5, 0.245, 0.27], [2.1, 0.305, 0.32], [2.7, 0.325, 0.345], [3.3, 0.335, 0.34], [4.2, 0.39, 0.39], [5.4, 0.43, 0.43], [7, 0.44, 0.44]];
  const girth = (z, k) => { let i = 0; while (i < ARM.length - 2 && z > ARM[i + 1][0]) i++; const t = clamp((z - ARM[i][0]) / (ARM[i + 1][0] - ARM[i][0])); return mix(ARM[i][k], ARM[i + 1][k], t * t * (3 - 2 * t)); };
  const finger = (f, x, y, z) => { let d = 9; for (let k = 0; k < 3; k++) { const i = (f * 4 + k) * 3, R = f < 4 ? RAD[f] : TRAD, e = bone(x, y, z, REST[i], REST[i + 1], REST[i + 2], REST[i + 3], REST[i + 4], REST[i + 5], R[k], R[k + 1], k < 2 ? 0.07 : 0.02); d = k ? smin(d, e, 0.03) : e; } return d; };
  const palm = (x, y, z) => {
    let d = 9; for (let f = 0; f < 4; f++) { const [a, b, c] = ROOT[f]; d = smin(d, bone(x, y, z, 0.01, b * 0.5, 0.5, a - 0.005, b, c + 0.03, 0.14, 0.13), 0.12); }
    d = smin(d, bone(x, y, z, -0.04, 0.1, 0.52, -0.1, 0.29, 0.2, 0.14, 0.18), 0.1); d = smin(d, bone(x, y, z, -0.04, -0.17, 0.5, -0.05, -0.27, 0.0, 0.13, 0.14), 0.1); d = smin(d, bone(x, y, z, -0.05, 0.27, -0.25, -0.05, -0.27, -0.18, 0.105, 0.1), 0.08);
    if (z > 0.2) { const zz = Math.max(z, 0.4), rx = girth(zz, 1), ry = girth(zz, 2); let e = (Math.hypot((x - 0.01) / rx, y / ry) - 1) * Math.min(rx, ry); if (z < 0.4) e = Math.hypot(Math.max(e, 0), 0.4 - z) + Math.min(e, 0); d = smin(d, e, 0.16); d = smin(d, Math.hypot(x - 0.1, y + 0.13, (z - 0.7) * 0.7) - 0.085, 0.07); }
    return d;
  };
  const solid = (x, y, z) => { let d = palm(x, y, z); if (z < 0.6) { let n = 9; for (let f = 0; f < 5; f++) { const e = finger(f, x, y, z); if (e < 0.4) n = Math.min(n, smin(d, e, f < 4 ? 0.09 : 0.16)); } d = Math.min(d, n); if (d < 0.3) for (let f = 0; f < 4; f++) { const R = ROOT[f]; d = smin(d, Math.hypot(x - R[0] - 0.035, y - R[1], z - R[2] - 0.02) - RAD[f][0] * 0.92, 0.05); } } return d; };
  /* Walk a grid, put a point in every cell the surface runs through, and join them up. Along the arm the cells get longer. */
  let surface = null; const skin = () => {
    if (surface) return surface; const h = 0.04, X = [], Y = [], Z = []; for (let v = -0.84; v < 0.52; v += h) X.push(v); for (let v = -0.66; v < 1.04; v += h) Y.push(v); for (let v = -1.36; v < 7;) { Z.push(v); v += v < 0.8 ? h : Math.min(0.24, h + (v - 0.8) * 0.12); }
    const a = X.length, b = Y.length, c = Z.length, F = new Float32Array(a * b * c), id = new Int32Array(a * b * c).fill(-1), P = [], N = [], I = [], at = (i, j, k) => i + a * (j + b * k); const D = 5; /* in blocks: one that is far from the skin needs one look only */
    for (let k = 0; k < c; k += D) for (let j = 0; j < b; j += D) for (let i = 0; i < a; i += D) {
      const i1 = Math.min(a, i + D), j1 = Math.min(b, j + D), k1 = Math.min(c, k + D), v = solid((X[i] + X[i1 - 1]) / 2, (Y[j] + Y[j1 - 1]) / 2, (Z[k] + Z[k1 - 1]) / 2), far = Math.abs(v) > Math.hypot(X[i1 - 1] - X[i], Y[j1 - 1] - Y[j], Z[k1 - 1] - Z[k]) * 0.62 + 0.09;
      for (let r = k; r < k1; r++) for (let q = j; q < j1; q++) for (let p = i; p < i1; p++) F[at(p, q, r)] = far ? v : solid(X[p], Y[q], Z[r]);
    }
    const grad = (x, y, z, e = 0.006) => { const g = [solid(x + e, y, z) - solid(x - e, y, z), solid(x, y + e, z) - solid(x, y - e, z), solid(x, y, z + e) - solid(x, y, z - e)], l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l, l / (2 * e)]; };
    for (let k = 0; k < c - 1; k++) for (let j = 0; j < b - 1; j++) for (let i = 0; i < a - 1; i++) {
      let n = 0, x = 0, y = 0, z = 0; const f = q => F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
      for (let q = 0; q < 8; q++) for (let m = 1; m < 8; m <<= 1) { if (q & m) continue; const u = f(q), v = f(q | m); if (u < 0 === v < 0) continue; const t = u / (u - v), w = (e, m) => (q & m ? 1 : 0) + (e === m ? t : 0); n++; x += mix(X[i], X[i + 1], w(m, 1)); y += mix(Y[j], Y[j + 1], w(m, 2)); z += mix(Z[k], Z[k + 1], w(m, 4)); }
      if (!n) continue; x /= n; y /= n; z /= n; for (let r = 0; r < 3; r++) { const g = grad(x, y, z), d = clamp(solid(x, y, z) / Math.max(0.5, g[3]), -0.03, 0.03); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } const g = grad(x, y, z, 0.012); id[at(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(g[0], g[1], g[2]);
    }
    const S = [1, a, a * b]; for (let k = 1; k < c - 1; k++) for (let j = 1; j < b - 1; j++) for (let i = 1; i < a - 1; i++) { const o = at(i, j, k), s = F[o] < 0; for (let m = 0; m < 3; m++) { if (F[o + S[m]] < 0 === s) continue; const u = S[(m + 1) % 3], v = S[(m + 2) % 3], q = [id[o], id[o - u], id[o - u - v], id[o - v]]; if (q.some(e => e < 0)) continue; if (s) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
    /* Which bones a point follows, and how the skin is tinted there: x = redder, y = in a fold. */
    const B = [], W = [], K = [], w = new Float32Array(UPPER + 1);
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2]; w.fill(0); let left = 1, red = 0;
      if (z < 0.62) { const near = [0, 1, 2, 3, 4].map(f => finger(f, x, y, z)), best = near.indexOf(Math.min(...near)), wide = best < 4 ? 0.1 : 0.17, o = best * 12, L = best < 4 ? LEN[best] : TLEN, R = best < 4 ? RAD[best] : TRAD, cut = k => { const p = o + k * 3, d0 = k ? [REST[p] - REST[p - 3], REST[p + 1] - REST[p - 2], REST[p + 2] - REST[p - 1]] : [0, 0, 0], d1 = [REST[p + 3] - REST[p], REST[p + 4] - REST[p + 1], REST[p + 5] - REST[p + 2]], l0 = Math.hypot(...d0) || 1, l1 = Math.hypot(...d1), n = d1.map((v, e) => v / l1 + d0[e] / l0), l = Math.hypot(...n); return ((x - REST[p]) * n[0] + (y - REST[p + 1]) * n[1] + (z - REST[p + 2]) * n[2]) / l; };
        const c0 = cut(0), c1 = cut(1), c2 = cut(2), on = soft(-wide * 0.9, wide, c0) * (1 - soft(0.03, 0.12, near[best])), t1 = soft(-0.075, 0.075, c1), t2 = soft(-0.065, 0.065, c2); w[best * 3] = on * (1 - t1); w[best * 3 + 1] = on * t1 * (1 - t2); w[best * 3 + 2] = on * t1 * t2; left = 1 - on;
        red = Math.max(...[c0, c1, c2].map((c, k) => Math.exp(-((c / R[k]) ** 2) * 2.2) * (k ? 0.6 : 0.5) * (N[i] > 0 ? 1 : 0.35))) * soft(-0.16, -0.04, -near[best]) + soft(0.02, L[2], c2) * 0.55; }
      const arm = soft(0.42, 0.84, z), up = soft(0.6 + REACH - 0.36, 0.6 + REACH + 0.36, z); w[SEG] = left * (1 - arm); w[FOREARM] = left * arm * (1 - up); w[UPPER] = left * arm * up;
      const top = [...w.keys()].sort((p, q) => w[q] - w[p]).slice(0, 4); let sum = 0; for (const q of top) sum += w[q]; for (const q of top) { B.push(q); W.push(w[q] / sum); }
      if (N[i] < -0.3 && z < 0.55) red = Math.max(red, 0.3 * soft(0.3, 0.8, -N[i])); K.push(clamp(red), clamp(solid(x + N[i] * 0.09, y + N[i + 1] * 0.09, z + N[i + 2] * 0.09) / 0.09));
    }
    return surface = { P, N, I, B, W, K };
  };
  const atBind = new T.Matrix4(), bindOf = (() => { const l = Array.from({ length: UPPER + 1 }, () => new T.Matrix4()); frames(atBind, REST, i => l[i]); l[FOREARM].makeTranslation(...WRIST); l[UPPER].makeTranslation(WRIST[0], WRIST[1], WRIST[2] + REACH); return l; })(), undo = bindOf.map(m => m.clone().invert());

  /* flip: a mirror image turns triangles inside out, so these are wound the other way. nail = null: a glove. */
  const build = (tint, nail, flip) => {
    const s = skin(), P = s.P.slice(), N = s.N.slice(), I = s.I.slice(), B = s.B.slice(), W = s.W.slice(), C = [], col = new T.Color(), v = V(), n = V(), base = new T.Color(tint), warm = base.clone().multiply(new T.Color(1, 0.72, 0.66));
    for (let i = 0; i < s.K.length; i += 2) { col.copy(base); if (nail) col.lerp(warm, s.K[i] * 0.55); col.multiplyScalar(0.72 + 0.28 * s.K[i + 1]); C.push(col.r, col.g, col.b, 1); }
    if (!nail) for (let i = 0; i < P.length; i++) P[i] += N[i] * 0.018;
    /* Nails: thin shells on the back of the last bone, with a lighter edge. */
    if (nail) for (let f = 0; f < 5; f++) { const r = (f < 4 ? RAD[f] : TRAD)[3], l = (f < 4 ? LEN[f] : TLEN)[2], b = f * 3 + 2, w = 10, h = 8, base = P.length / 3, light = new T.Color(nail), edge = light.clone().lerp(new T.Color('#fff6ee'), 0.6); for (let i = 0; i <= h; i++) for (let j = 0; j <= w; j++) { const u = j / w * 2 - 1, t = i / h, half = 0.92 * Math.min(1, 0.55 + 2.2 * Math.sqrt(t * 1.02)), a = u * half, z = l * 0.62 + (l * 0.38 + r * 0.8) * t - (t > 0.5 ? r * 0.22 * u * u * (t - 0.5) * 2 : 0), q = z > l ? Math.sqrt(Math.max(0.05, 1 - ((z - l) / r) ** 2 * 0.72)) : 1, lift = 1.035 - 0.05 * (Math.abs(u) > 0.99 || i === 0 || i === h ? 1 : 0); v.set(Math.cos(a) * r * lift * q, Math.sin(a) * r * lift, z); n.set(Math.cos(a), Math.sin(a) * 0.85, z > l ? (z - l) / r * 0.6 : 0).normalize(); v.applyMatrix4(bindOf[b]); n.transformDirection(bindOf[b]); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); col.copy(t > 0.86 ? edge : light); C.push(col.r, col.g, col.b, 1); B.push(b, 0, 0, 0); W.push(1, 0, 0, 0); }
      for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const p = base + i * (w + 1) + j, q = p + 1; I.push(p, q, p + w + 1, q, q + w + 1, p + w + 1); } }
    if (flip) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); g.setAttribute('skinIndex', new T.BufferAttribute(Uint8Array.from(B), 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
  };
  /* side: 1 right, -1 left. material: anything with vertexColors. */
  const make = (side, tint, nail, material) => {
    const bones = Array.from({ length: UPPER + 1 }, () => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new T.Skeleton(bones, undo.map(m => m.clone())), mesh = new T.SkinnedMesh(build(tint, nail, side < 0), material); mesh.bindMode = 'detached'; mesh.bind(skel, new T.Matrix4()); mesh.frustumCulled = false;
    const at = new T.Matrix4(), a = V(), b = V(), c = V(), z = V(), wrist = V(), put = i => bones[i].matrixWorld;
    const along = (m, from, dir, len) => { /* z along dir, turned as little as possible from b (the side of the thumb) */ c.crossVectors(b, dir).normalize(); b.crossVectors(dir, c).normalize(); return m.makeBasis(a.copy(c).multiplyScalar(U * side), z.copy(b).multiplyScalar(U), c.copy(dir).multiplyScalar(U * len)).setPosition(from); };
    return {
      mesh, side, wrist, fore: bones[FOREARM].matrixWorld, upper: bones[UPPER].matrixWorld,
      /* p, q: the palm in the space of the mesh's parent; j: joints from pose(). */
      set(p, q, j) { at.compose(p, q, a.set(U * side, U, U)); wrist.set(...WRIST).applyMatrix4(at); bones[SEG].matrixWorld.copy(at); frames(at, j, put); },
      /* Where the elbow and the shoulder are; the arm turns with the hand. */
      reach(q, elbow, shoulder) { const d = V().subVectors(elbow, wrist), l = d.length(); b.set(0, 1, 0).applyQuaternion(q); along(bones[FOREARM].matrixWorld, wrist, d.divideScalar(l), l / (REACH * U)); d.subVectors(shoulder, elbow); const u = d.length(); along(bones[UPPER].matrixWorld, elbow, d.divideScalar(u || 1), Math.max(1, u / 0.4)); /* long enough to end behind your back */ }
    };
  };
  /* A closed hand as one stiff shape in units of the palm, for figures. g makes it thicker, like a glove. */
  const fists = new Map();
  const fist = (side, g = 0) => {
    const key = side + '/' + g; let o = fists.get(key); if (o) return o; const P = [], N = [], I = [], v = V(), n = V(), l = Array.from({ length: 15 }, () => new T.Matrix4()), one = new T.Matrix4(); frames(one, pose({ an: 0.15, af: 0.17, thumb: 'wrap' }), i => l[i]);
    const net = (m, w, rows, at) => { const base = P.length / 3; for (let i = 0; i <= rows; i++) for (let j = 0; j < w; j++) { at(i / rows, j / w * 6.2832); v.applyMatrix4(m); n.transformDirection(m); v.addScaledVector(n, g); P.push(v.x * side, v.y, v.z); N.push(n.x * side, n.y, n.z); } for (let i = 0; i < rows; i++) for (let j = 0; j < w; j++) { const a = base + i * w + j, b = base + i * w + (j + 1) % w, t = side < 0 ? [a, a + w, b, b, a + w, b + w] : [a, b, a + w, b, b + w, a + w]; I.push(...t); } };
    const capsule = (m, len, r0, r1) => net(m, 8, 5, (i, a) => { const k = [-1.5, -0.7, 0, 0, 0.7, 1.5][Math.round(i * 5)], end = i > 0.5, r = end ? r1 : r0, c = Math.cos(k); v.set(Math.cos(a) * r * c, Math.sin(a) * r * c, (end ? len : 0) + Math.sin(k) * r); n.set(Math.cos(a) * c, Math.sin(a) * c, Math.sin(k)); });
    const blob = (x, y, z, a, b, c, e) => net(one, 14, 8, (i, u) => { const t = (i - 0.5) * Math.PI, X = spow(Math.cos(t), e) * spow(Math.cos(u), e), Y = spow(Math.sin(t), e), Z = spow(Math.cos(t), e) * spow(Math.sin(u), e); v.set(X * a + x, Y * b + y, -Z * c + z); n.set(spow(X, 2 / e - 1) / a, spow(Y, 2 / e - 1) / b, -spow(Z, 2 / e - 1) / c).normalize(); });
    for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) capsule(l[f * 3 + k], (f < 4 ? LEN[f] : TLEN)[k], (f < 4 ? RAD[f] : TRAD)[k] * 1.08, (f < 4 ? RAD[f] : TRAD)[k + 1] * 1.08);
    blob(0.02, 0, 0.04, 0.2, 0.47, 0.52, 0.62); blob(-0.05, -0.27, 0.16, 0.17, 0.19, 0.38, 0.9); blob(WRIST[0], WRIST[1], WRIST[2] - 0.08, 0.235, 0.32, 0.32, 0.9);
    o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setIndex(I); fists.set(key, o); return o;
  };
  return { pose, place, make, fist, JOINTS, PALM, HZ, WRIST, ROOT, REACH };
})();
