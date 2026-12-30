/* A hand with a palm, a thumb and four fingers that close round whatever it holds.
   One hand is one skinned mesh. A pose is a list of joints, worked out from the thickness of the handle, so the fingers lie on it.
   Everything here is in tenths of a metre, in the space of the palm: +x is the back of the hand, +y the side of the thumb, -z where the fingers point.
   That is a right hand; a left hand is its mirror image. */
var Hands = (() => {
  const T = THREE, U = 0.1, V = (x, y, z) => new T.Vector3(x, y, z);
  const PALM = 0.17, HZ = -0.3; /* half the thickness of the palm, and how far in front of its middle a handle lies */
  const WRIST = [0.03, -0.03, 0.6];
  const ROOT = [[0.04, 0.35, -0.37], [0.05, 0.117, -0.43], [0.05, -0.117, -0.41], [0.03, -0.335, -0.32]];
  const LEN = [[0.43, 0.29, 0.21], [0.47, 0.32, 0.22], [0.43, 0.3, 0.21], [0.35, 0.24, 0.19]], RAD = [[0.128, 0.122, 0.114, 0.1], [0.132, 0.126, 0.117, 0.102], [0.128, 0.122, 0.113, 0.1], [0.115, 0.108, 0.1, 0.09]];
  const TROOT = [-0.1, 0.26, 0.33], TLEN = [0.4, 0.32, 0.25], TRAD = [0.2, 0.155, 0.142, 0.115];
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

  /* ---------- the mesh ---------- */
  /* flip: a mirror image turns triangles inside out, so these are wound the other way. */
  const build = (skin, nail, flip, lean) => {
    const P = [], N = [], C = [], B = [], I = [], col = new T.Color(), v = V(), n = V();
    const ring = (bone, seg, rows, tint) => { /* rows of [height along the bone, radius, height of the normal], turned round +z */
      const base = P.length / 3; col.set(tint); for (const [h, r, nz] of rows) for (let j = 0; j < seg; j++) { const a = j / seg * 6.2832, k = Math.sqrt(1 - nz * nz); P.push(Math.cos(a) * r, Math.sin(a) * r, h); N.push(Math.cos(a) * k, Math.sin(a) * k, nz); C.push(col.r, col.g, col.b, 1); B.push(bone); }
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * seg + j, b = base + i * seg + (j + 1) % seg; I.push(a, b, a + seg, b, b + seg, a + seg); }
    };
    const E = lean ? 2 : 4, capsule = (bone, len, r0, r1, seg = 12) => { if (lean) seg = 8; const rows = []; for (let i = 0; i <= E; i++) { const a = (i / E - 1) * 1.5; rows.push([Math.sin(a) * r0, Math.cos(a) * r0, Math.sin(a)]); } const s = (r0 - r1) / len; rows.push([len * 0.5, (r0 + r1) / 2, s]); for (let i = 0; i <= E; i++) { const a = i / E * 1.5; rows.push([len + Math.sin(a) * r1, Math.cos(a) * r1, Math.sin(a)]); } ring(bone, seg, rows, skin); };
    /* A rounded block: e = 1 is a ball, towards 0 a box. */
    const blob = (bone, x, y, z, a, b, c, e, tint = skin, rot) => {
      const w = lean ? 14 : 22, h = lean ? 8 : 14, base = P.length / 3; col.set(tint);
      for (let i = 0; i <= h; i++) for (let j = 0; j < w; j++) { const t = (i / h - 0.5) * Math.PI, u = j / w * 6.2832, X = spow(Math.cos(t), e) * spow(Math.cos(u), e), Y = spow(Math.sin(t), e), Z = spow(Math.cos(t), e) * spow(Math.sin(u), e); v.set(X * a, Y * b, Z * c); n.set(spow(X, 2 / e - 1) / a, spow(Y, 2 / e - 1) / b, spow(Z, 2 / e - 1) / c).normalize(); if (rot) { v.applyEuler(rot); n.applyEuler(rot); } P.push(v.x + x, v.y + y, v.z + z); N.push(n.x, n.y, n.z); C.push(col.r, col.g, col.b, 1); B.push(bone); }
      for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const p = base + i * w + j, q = base + i * w + (j + 1) % w; I.push(p, p + w, q, q, p + w, q + w); }
    };
    for (let f = 0; f < 4; f++) for (let k = 0; k < 3; k++) capsule(f * 3 + k, LEN[f][k], RAD[f][k], RAD[f][k + 1]);
    for (let k = 0; k < 3; k++) capsule(12 + k, TLEN[k], TRAD[k], TRAD[k + 1], 14);
    /* Nails: x of a finger bone is the back of the finger. */
    if (nail) { for (let f = 0; f < 4; f++) blob(f * 3 + 2, RAD[f][3] * 0.72, 0, LEN[f][2] * 0.86, RAD[f][3] * 0.38, RAD[f][3] * 0.66, 0.095, 0.75, nail); blob(14, TRAD[3] * 0.74, 0, TLEN[2] * 0.8, TRAD[3] * 0.36, TRAD[3] * 0.7, 0.12, 0.75, nail); }
    /* Palm, ball of the thumb, outer edge, wrist. */
    blob(SEG, 0.02, 0.0, 0.04, 0.2, 0.47, 0.52, 0.62); blob(SEG, -0.05, 0.2, 0.28, 0.2, 0.25, 0.3, 0.85, skin, new T.Euler(0.5, 0, 0)); blob(SEG, -0.05, -0.27, 0.16, 0.17, 0.19, 0.38, 0.9); blob(SEG, WRIST[0], WRIST[1], WRIST[2] - 0.08, 0.235, 0.32, 0.32, 0.9);
    const g = new T.BufferGeometry(), c = P.length / 3, S = new Uint8Array(c * 4), W = new Uint8Array(c * 4); for (let i = 0; i < c; i++) { S[i * 4] = B[i]; W[i * 4] = 255; }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); g.setAttribute('skinIndex', new T.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); if (flip) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I);
    return g;
  };
  /* The forearm runs along +z from the wrist. */
  const forearm = skin => { const g = new T.LatheGeometry([[0.0, -0.24], [0.16, -0.22], [0.27, -0.1], [0.3, 0.05], [0.315, 0.3], [0.36, 0.9], [0.43, 1.9], [0.47, 3], [0.5, 5], [0.52, 7]].map(([r, z]) => new T.Vector2(r, z)), 24); g.rotateX(Math.PI / 2); g.scale(0.88 * U, 1.04 * U, U); g.computeVertexNormals(); return g; };

  /* side: 1 right, -1 left. material: anything with vertexColors. */
  const make = (side, skin, nail, material, lean) => {
    const bones = Array.from({ length: SEG + 1 }, () => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new T.Skeleton(bones, bones.map(() => new T.Matrix4())), mesh = new T.SkinnedMesh(build(skin, nail, side < 0, lean), material); mesh.bindMode = 'detached'; mesh.bind(skel, new T.Matrix4()); mesh.frustumCulled = false;
    const at = new T.Matrix4(), l = new T.Matrix4(), a = V(), b = V(), back = V(), sideways = V(), wrist = V();
    return {
      mesh, side, wrist,
      /* p, q: the palm in the space of the mesh's parent; j: joints from pose(). */
      set(p, q, j) {
        at.compose(p, q, a.set(U * side, U, U)); wrist.set(...WRIST).applyMatrix4(at); bones[SEG].matrixWorld.copy(at);
        for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) {
          const i = (f * 4 + k) * 3; a.set(j[i], j[i + 1], j[i + 2]); b.set(j[i + 3], j[i + 4], j[i + 5]).sub(a); const len = b.length() || 1e-3; b.divideScalar(len);
          /* The back of a finger looks away from what it holds; the thumb's nail looks away from the fingers. */
          if (f < 4) sideways.set(0, 1, 0); else sideways.set(b.z * 0.9 + 0.2, 0.25, -b.x + 0.1); back.crossVectors(b, sideways); if (back.lengthSq() < 1e-4) back.set(1, 0, 0); back.normalize(); sideways.crossVectors(b, back);
          l.makeBasis(back, sideways, b.multiplyScalar(len / (f < 4 ? LEN[f][k] : TLEN[k]))).setPosition(a); bones[f * 3 + k].matrixWorld.multiplyMatrices(at, l);
        }
      }
    };
  };
  /* A closed hand as one stiff shape in units of the palm, for figures. g makes it thicker, like a glove. */
  const fists = new Map();
  const fist = (side, g = 0) => {
    const key = side + '/' + g; let o = fists.get(key); if (o) return o; const h = make(side, '#fff', null, null, true), G = h.mesh.geometry, P = G.attributes.position, N = G.attributes.normal, S = G.attributes.skinIndex, v = V(), n = V();
    h.set(V(), new T.Quaternion(), pose({ an: 0.15, af: 0.17, thumb: 'wrap' })); for (let i = 0; i < P.count; i++) { const m = h.mesh.skeleton.bones[S.getX(i)].matrixWorld; v.fromBufferAttribute(P, i).applyMatrix4(m).divideScalar(U); n.fromBufferAttribute(N, i).transformDirection(m); v.addScaledVector(n, g); P.setXYZ(i, v.x, v.y, v.z); N.setXYZ(i, n.x, n.y, n.z); }
    o = new T.BufferGeometry(); o.setAttribute('position', P); o.setAttribute('normal', N); o.setIndex(G.index); fists.set(key, o); return o;
  };
  return { pose, place, make, fist, forearm, JOINTS, PALM, HZ, WRIST, ROOT };
})();
