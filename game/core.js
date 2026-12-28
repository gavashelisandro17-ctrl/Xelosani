// Maths, geometry helpers and the race track itself.
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const wrapA = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), a), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), a), b);
}
const fbm = (x, y, n = 5) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
const ridge = (x, y, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * (1 - Math.abs(2 * noise(x, y) - 1)); x = x * 2.1 + 5; y = y * 2.1 + 31; a *= .5; } return s; };

// Join many coloured parts into one non-indexed geometry. part = [geometry, hex, x,y,z, rx,ry,rz, sx,sy,sz]
function build(parts) {
  const pos = [], nor = [], col = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (const [g0, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
    c.set(hex);
    const n = g.attributes.position.count, vc = g.attributes.color;
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
    for (let i = 0; i < n; i++) vc ? col.push(vc.getX(i), vc.getY(i), vc.getZ(i)) : col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 8, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);

// Smooth normals between faces closer than `deg`, keep harder edges crisp.
function crease(g, deg = 38) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, n = p.count, lim = Math.cos(deg * Math.PI / 180), F = [], at = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), key = i => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    const f = b.clone().cross(c); F.push([f, f.clone().normalize()]);
    for (let k = 0; k < 3; k++) { const s = key(i + k); at.has(s) || at.set(s, []); at.get(s).push(i / 3); }
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const me = F[i / 3 | 0][1]; a.set(0, 0, 0);
    for (const f of at.get(key(i))) if (F[f][1].dot(me) > lim) a.add(F[f][0]);
    if (a.lengthSq() < 1e-14) a.copy(me);
    a.normalize().toArray(out, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- track
const HALF = 7, WALL = 10.4;           // half road width, distance of the guardrail from the centre
const track = (() => {
  const P = [[0, 390, 9], [230, 382, 9], [375, 325, 14], [440, 205, 24], [372, 95, 34], [425, -40, 46], [395, -205, 60], [270, -300, 70], [130, -265, 78], [62, -140, 83],
    [-50, -112, 86], [-112, -240, 87], [-230, -355, 80], [-385, -328, 66], [-450, -195, 50], [-352, -90, 39], [-315, 25, 30], [-425, 115, 22], [-452, 250, 15], [-375, 352, 10], [-220, 388, 9]];
  const curve = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[2], p[1])), true, 'centripetal');
  curve.arcLengthDivisions = 3000;
  const L0 = curve.getLength(), N = Math.round(L0 / 2), pts = curve.getSpacedPoints(N).slice(0, N);
  const T = { N, x: [], y: [], z: [], tx: [], tz: [], h: [], k: [], slope: [], line: [], vmax: [] };
  const at = i => ((i % N) + N) % N;
  for (let i = 0; i < N; i++) { let y = 0; for (let j = -12; j <= 12; j++) y += pts[at(i + j)].y / 25; T.x.push(pts[i].x); T.z.push(pts[i].z); T.y.push(y); }
  let L = 0; for (let i = 0; i < N; i++) L += Math.hypot(T.x[at(i + 1)] - T.x[i], T.z[at(i + 1)] - T.z[i]);
  const ds = L / N;
  for (let i = 0; i < N; i++) {
    const dx = T.x[at(i + 1)] - T.x[at(i - 1)], dz = T.z[at(i + 1)] - T.z[at(i - 1)], l = Math.hypot(dx, dz);
    T.tx.push(dx / l); T.tz.push(dz / l); T.h.push(Math.atan2(dx, dz)); T.slope.push((T.y[at(i + 1)] - T.y[at(i - 1)]) / l);
  }
  const raw = T.h.map((h, i) => wrapA(T.h[at(i + 1)] - T.h[at(i - 1)]) / (2 * ds));
  const blur = (a, r) => a.map((_, i) => { let s = 0; for (let j = -r; j <= r; j++) s += a[at(i + j)]; return s / (2 * r + 1); });
  T.k = blur(raw, 4);
  T.line = blur(blur(raw, 14).map(k => clamp(k * 330, -4.4, 4.4)), 12);   // racing line: + is left
  T.vmax = T.k.map(k => Math.min(63, Math.sqrt(27 / Math.max(Math.abs(k), 1e-4))));
  for (let p = 0; p < 2; p++) for (let i = N - 1; i >= 0; i--) T.vmax[i] = Math.min(T.vmax[i], Math.sqrt(T.vmax[at(i + 1)] ** 2 + 2 * 13 * ds));
  Object.assign(T, { L, ds, at,
    // value of array `a` at distance s, linearly interpolated
    f(a, s) { s = ((s % L) + L) % L / ds; const i = Math.floor(s), t = s - i; return lerp(a[i % N], a[(i + 1) % N], t); },
    head(s) { s = ((s % L) + L) % L / ds; const i = Math.floor(s) % N; return T.h[i] + wrapA(T.h[at(i + 1)] - T.h[i]) * (s % 1); },
    pos(s, lat, o = {}) { const h = T.head(s); o.h = h; o.x = T.f(T.x, s) + Math.cos(h) * lat; o.z = T.f(T.z, s) - Math.sin(h) * lat; o.y = T.f(T.y, s); return o; },
    nearest(x, z) { let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; },
    // project a point near sample `hint`: distance along the track and offset to its left
    project(x, z, hint) {
      let b = hint, bd = 1e9;
      for (let j = -14; j <= 14; j++) { const i = at(hint + j), d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } }
      const dx = x - T.x[b], dz = z - T.z[b], along = dx * T.tx[b] + dz * T.tz[b], s = b * ds + along;
      const h = T.head(s), cx = T.f(T.x, s), cz = T.f(T.z, s);
      return { i: b, s: ((s % L) + L) % L, lat: (x - cx) * Math.cos(h) - (z - cz) * Math.sin(h), h };
    } });
  return T;
})();
