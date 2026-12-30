/* Shapes for the arenas that are not boxes: trees, tanks, lamps, launch pads, pickups, the parachute.
   Plus the skyline cut-outs, and a coarser copy of any model for when it is far away. */
var Scenery = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
  const mx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));

  /* Add a geometry to a bucket { p, n, u, c }, painted in one colour that is a little darker below. */
  const add = (o, geo, m, col, flat = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); if (flat) g.computeVertexNormals(); g.computeBoundingBox(); const P = g.attributes.position, N = g.attributes.normal, c = new T.Color(col), y0 = g.boundingBox.min.y, h = Math.max(0.01, g.boundingBox.max.y - y0);
    for (let i = 0; i < P.count; i++) { const k = 0.86 + 0.16 * (P.getY(i) - y0) / h; o.p.push(P.getX(i), P.getY(i), P.getZ(i)); o.n.push(N.getX(i), N.getY(i), N.getZ(i)); o.u.push(P.getX(i) / 2.4, (P.getY(i) + P.getZ(i)) / 2.4); o.c.push(c.r * k, c.g * k, c.b * k); }
  };
  const cyl = (a, b, h, n = 14, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open), cone = (r, h, n = 9) => new T.ConeGeometry(r, h, n), ball = (r, n = 2) => new T.IcosahedronGeometry(r, n), box = (w, h, d) => new T.BoxGeometry(w, h, d), ring = (r, t, n = 24) => new T.TorusGeometry(r, t, 8, n);

  /* Every prop stands at 0,0,0. put(geometry, matrix, colour key or hex, flat shading) */
  const PROPS = {
    pine(put) { put(cyl(0.13, 0.19, 0.8, 8), mx(0, 0.4, 0), 'wood'); [[1.2, 1.3, 1.25], [0.95, 1.15, 2.05], [0.66, 1, 2.8]].forEach(([r, h, y], i) => { put(cone(r, h, 9), mx(0, y, 0, 0, i * 0.4), 'leaf', 1); put(cone(r * 0.62, h * 0.62, 9), mx(0, y + h * 0.215, 0, 0, i * 0.4), '#ffffff', 1); }); },
    snowman(put) { put(ball(0.48), mx(0, 0.42, 0), '#ffffff'); put(ball(0.35), mx(0, 1.08, 0), '#ffffff'); put(ball(0.25), mx(0, 1.58, 0), '#ffffff'); put(cone(0.05, 0.3, 8), mx(0, 1.58, 0.34, PI / 2), '#ff8a2a'); for (const x of [-0.09, 0.09]) put(ball(0.03, 1), mx(x, 1.66, 0.22), '#17150f'); for (const y of [0.98, 1.16]) put(ball(0.035, 1), mx(0, y, 0.34), '#17150f'); put(ring(0.24, 0.06), mx(0, 1.36, 0, PI / 2), 'red'); put(cyl(0.3, 0.3, 0.05), mx(0, 1.79, 0), '#1d5f78'); put(cyl(0.18, 0.2, 0.3), mx(0, 1.96, 0), '#1d5f78'); for (const s of [1, -1]) put(cyl(0.02, 0.03, 0.7, 6), mx(s * 0.6, 1.2, 0, 0, 0, -s * 1.1), 'wood'); },
    mast(put) { put(cyl(0.08, 0.13, 6, 10), mx(0, 3, 0), 'trim'); put(cyl(0.06, 0.06, 3.4, 8), mx(0, 1.7, 0, PI / 2), 'trim'); const s = new T.Shape([new T.Vector2(0, 0), new T.Vector2(2, 0.1), new T.Vector2(0, 3.8)]); for (const k of [1, -1]) put(new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), mx(0, 1.8, k * 0.03, 0, -k * PI / 2), k > 0 ? 'wall' : 'deck'); put(box(0.7, 0.36, 0.04), mx(0.4, 5.75, 0), 'red'); },
    chimney(put) { put(box(0.8, 1.5, 0.8), mx(0, 0.75, 0), 'trim'); put(box(1, 0.2, 1), mx(0, 1.6, 0), 'wall'); put(box(0.5, 0.1, 0.5), mx(0, 1.72, 0), '#17150f'); },
    tank(put) { for (const x of [-0.85, 0.85]) for (const z of [-0.85, 0.85]) put(cyl(0.08, 0.1, 1.5, 6), mx(x, 0.75, z), 'trim'); put(box(2.2, 0.12, 2.2), mx(0, 1.5, 0), 'trim'); put(cyl(1.18, 1.24, 2, 20), mx(0, 2.55, 0), 'wood'); for (const y of [1.8, 2.5, 3.2]) put(ring(1.24, 0.035), mx(0, y, 0, PI / 2), 'trim'); put(cone(1.36, 0.75, 20), mx(0, 3.92, 0), 'red'); put(ball(0.1, 1), mx(0, 4.34, 0), 'deck'); },
    vent(put) { put(box(1.2, 0.7, 1.2), mx(0, 0.35, 0), 'mint'); put(cyl(0.3, 0.3, 0.3, 14), mx(0, 0.85, 0), 'wall'); put(ball(0.36, 2), mx(0, 1.05, 0, 0, 0, 0, 1, 0.66, 1), 'wall'); for (let i = 0; i < 8; i++) put(box(0.05, 0.4, 0.05), mx(Math.cos(i * PI / 4) * 0.36, 1.03, Math.sin(i * PI / 4) * 0.36, 0, -i * PI / 4), 'trim'); for (let i = 0; i < 3; i++) put(box(0.9, 0.06, 0.03), mx(0, 0.2 + i * 0.16, 0.61), 'trim'); },
    antenna(put) { put(cyl(0.04, 0.07, 4, 8), mx(0, 2, 0), 'trim'); for (const [y, w] of [[3.8, 0.7], [3.45, 1], [3.1, 1.3]]) put(cyl(0.03, 0.03, w, 6), mx(0, y, 0, 0, 0, PI / 2), 'wall'); put(new T.SphereGeometry(0.42, 16, 8, 0, 6.283, 0, 1.1), mx(0.12, 2, 0.2, PI / 2 - 0.3), 'wall'); put(ball(0.07, 1), mx(0, 4.03, 0), 'red'); },
    lamp(put) { put(cyl(0.16, 0.2, 0.3, 10), mx(0, 0.15, 0), 'trim'); put(cyl(0.06, 0.08, 3.4, 8), mx(0, 1.7, 0), 'trim'); put(cyl(0.05, 0.05, 0.9, 8), mx(0.4, 3.38, 0, 0, 0, PI / 2), 'trim'); put(cone(0.34, 0.3, 14), mx(0.8, 3.3, 0), 'trim'); put(ball(0.15, 2), mx(0.8, 3.14, 0), '#fff3b0'); },
    mug(put) { put(cyl(0.55, 0.5, 1.15, 24), mx(0, 0.58, 0), 'blue'); put(ring(0.55, 0.04), mx(0, 1.16, 0, PI / 2), '#ffffff'); put(cyl(0.5, 0.5, 0.02, 24), mx(0, 1.155, 0), '#4a2c1a'); put(ring(0.3, 0.08), mx(0.6, 0.6, 0), 'blue'); put(ring(0.55, 0.05), mx(0, 0.3, 0, PI / 2, 0, 0, 0.96, 0.96, 1), '#ffffff'); },
    plant(put) { put(cyl(0.6, 0.42, 0.8, 16), mx(0, 0.4, 0), 'deck'); put(cyl(0.54, 0.54, 0.05, 16), mx(0, 0.8, 0), '#4a2c1a'); for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.35 + (i % 3) * 0.28, l = 1.5 + (i % 4) * 0.22; put(ball(0.5, 1), mx(Math.cos(a) * Math.sin(t) * l * 0.5, 0.8 + Math.cos(t) * l * 0.5, Math.sin(a) * Math.sin(t) * l * 0.5, 0, 0, 0).multiply(new T.Matrix4().makeRotationY(-a)).multiply(mx(0, 0, 0, 0, 0, -t, 0.32, l, 0.5)), i % 2 ? '#3f9a57' : '#2c7d49'); } },
    floorlamp(put) { put(cyl(0.45, 0.5, 0.12, 18), mx(0, 0.06, 0), 'trim'); put(cyl(0.05, 0.05, 3, 8), mx(0, 1.5, 0), 'trim'); put(cyl(0.36, 0.75, 0.85, 20, true), mx(0, 3.2, 0), 'deck'); put(cyl(0.34, 0.73, 0.83, 20, true), mx(0, 3.2, 0, 0, 0, 0, -1, 1, 1), '#fff3c8'); put(ball(0.2, 2), mx(0, 3.1, 0), '#fff8dc'); },
    /* A yellow spring pad, the arrow pointing where it throws you. */
    pad(put, b) { const a = Math.atan2(b.to[0] - b.x, b.to[2] - b.z); put(cyl(0.86, 0.92, 0.1, 28), mx(0, 0.05, 0), '#17150f'); put(cyl(0.74, 0.76, 0.1, 28), mx(0, 0.08, 0), '#ffd23f'); for (const k of [-0.2, 0.16]) for (const s of [1, -1]) put(box(0.13, 0.03, 0.48), mx(0, 0, 0, 0, a).multiply(mx(s * 0.15, 0.14, k, 0, -s * 0.75)), '#17150f'); }
  };
  const prop = (o, map, k, at, extra) => PROPS[k]((g, m, c, flat) => add(o, g, at.clone().multiply(m), map.colors[c] || c, flat), extra);

  /* Things to pick up, about half a metre, centred on 0. */
  const PICKUPS = {
    health(put) { put(box(0.52, 0.42, 0.3), mx(), '#ffffff'); put(box(0.3, 0.1, 0.34), mx(), '#23a866'); put(box(0.1, 0.3, 0.34), mx(), '#23a866'); put(ring(0.1, 0.025, 14), mx(0, 0.22, 0), '#17150f'); },
    armor(put) { const s = new T.Shape(); s.moveTo(0, -0.34); s.quadraticCurveTo(0.3, -0.16, 0.28, 0.24); s.quadraticCurveTo(0.12, 0.24, 0, 0.32); s.quadraticCurveTo(-0.12, 0.24, -0.28, 0.24); s.quadraticCurveTo(-0.3, -0.16, 0, -0.34); put(new T.ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), mx(0, 0, -0.04), '#3f74e8'); put(new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }), mx(0, 0.01, -0.1, 0, 0, 0, 0.55, 0.55, 1), '#ffffff'); }
  };
  const pickup = k => { const o = { p: [], n: [], u: [], c: [] }; PICKUPS[k]((g, m, c) => add(o, g, m, c)); return o; };
  const chute = col => {
    const o = { p: [], n: [], u: [], c: [] }; for (let i = 0; i < 10; i++) add(o, new T.SphereGeometry(1.7, 3, 7, i * PI / 5, PI / 5, 0, 1.25), mx(0, 1.5, 0), i % 2 ? '#ffffff' : col);
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3, r = 1.6, y = 2.03; add(o, cyl(0.012, 0.012, Math.hypot(r, y - 0.2), 4), mx(Math.cos(a) * r / 2, (y + 0.2) / 2 + 0.05, Math.sin(a) * r / 2, 0, -a, -Math.atan2(r, y - 0.2)), '#17150f'); } return o;
  };

  /* ---------- skylines: lists of outlines, x from -90 to 90 ---------- */
  const circle = (x, y, r, n = 20, a0 = 0, a1 = 6.283) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const SKY = {
    city: r => { const l = []; for (let x = -92; x < 90;) { const w = 6 + r() * 8, h = 13 + r() * 15, k = r(); l.push(rect(x, 0, w, h)); if (k < 0.25) { l.push(rect(x + w * 0.2, h, w * 0.6, 3), rect(x + w * 0.42, h + 3, w * 0.16, 5)); } else if (k < 0.45) { const c = x + w * 0.6; for (const s of [-1.3, 0.9]) l.push(rect(c + s, h, 0.4, 2.4)); l.push(rect(c - 1.8, h + 2.2, 3.6, 3.2), [[c - 2.2, h + 5.4], [c + 2.2, h + 5.4], [c, h + 7.4]]); } else if (k < 0.6) l.push([[x, h], [x + w, h], [x + w, h + 4]]); else if (k < 0.75) l.push(rect(x + w * 0.3, h, 0.35, 7), rect(x + w * 0.3 - 1, h + 5, 2.35, 0.35), rect(x + w * 0.3 - 0.6, h + 6, 1.55, 0.35)); x += w + (r() < 0.3 ? 1.2 : 0); } return l; },
    peaks: r => { const l = []; for (let x = -100; x < 90;) { const w = 24 + r() * 26, h = 13 + r() * 17, c = x + w * (0.4 + r() * 0.2), q = []; q.push([x, 0], [x + w * 0.12, h * 0.22], [x + w * 0.2, h * 0.3], [c - w * 0.1, h * 0.8], [c, h], [c + w * 0.07, h * 0.82], [c + w * 0.14, h * 0.78], [x + w * 0.85, h * 0.24], [x + w, 0]); l.push(q); x += w * 0.6; } for (let x = -90; x < 90; x += 3 + r() * 7) { const h = 5 + r() * 4; for (let i = 0; i < 3; i++) l.push([[x - 2 + i * 0.45, i * h * 0.27], [x + 2 - i * 0.45, i * h * 0.27], [x, h * 0.45 + i * h * 0.27]]); } return l; },
    home: r => { const l = []; for (let x = -90; x < 90;) { const k = r(); if (k < 0.24) { l.push(rect(x, 0, 24, 6), rect(x - 2, 0, 4, 9), rect(x + 22, 0, 4, 9), rect(x + 1.4, 6, 10.4, 8.4), rect(x + 12.2, 6, 10.4, 8.4)); x += 30; } else if (k < 0.46) { l.push(rect(x + 3, 0, 5, 1), rect(x + 5.1, 0, 0.8, 20), [[x + 1, 20], [x + 10, 20], [x + 7.6, 27], [x + 3.4, 27]]); x += 13; } else if (k < 0.66) { l.push([[x + 1.5, 0], [x + 7.5, 0], [x + 9, 7], [x, 7]]); for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4, c = x + 4.5; l.push([[c, 6], [c + Math.sin(a - 0.12) * 8, 6 + Math.cos(a - 0.12) * 8], [c + Math.sin(a) * 14, 6 + Math.cos(a) * 14], [c + Math.sin(a + 0.12) * 8, 6 + Math.cos(a + 0.12) * 8]]); } x += 15; } else if (k < 0.84) { const h = 20 + r() * 6; l.push(rect(x, 0, 1, h), rect(x + 13, 0, 1, h)); for (let y = 2; y < h; y += 5.4) { l.push(rect(x, y, 14, 0.7)); let q = x + 1.4; while (q < x + 12) { const w = 0.8 + r() * 1.2; l.push(rect(q, y + 0.7, w, 2.6 + r() * 1.7)); q += w + (r() < 0.3 ? 1.6 : 0.1); } } x += 18; } else { l.push(rect(x + 2, 0, 8, 1), rect(x + 5.4, 0, 1.2, 10), circle(x + 6, 14, 5)); x += 14; } } return l; }
  };

  /* A copy with far fewer triangles: corners that share a cell of the grid become one. Bones stay apart. */
  const made = new WeakMap();
  const coarse = (g, cell) => {
    let q = made.get(g); if (q) return q;
    const P = g.attributes.position, S = g.attributes.skinIndex, n = P.count, id = new Int32Array(n), cells = new Map(), sum = [];
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = (((Math.round(x / cell) + 512) * 1024 + Math.round(y / cell) + 512) * 1024 + Math.round(z / cell) + 512) * 16 + (S ? S.getX(i) : 0); let c = cells.get(k); if (c === undefined) { cells.set(k, c = sum.length / 4); sum.push(0, 0, 0, 0); } id[i] = c; c *= 4; sum[c] += x; sum[c + 1] += y; sum[c + 2] += z; sum[c + 3]++; }
    const I = g.index, count = I ? I.count : n, at = i => I ? I.getX(i) : i, slot = new Int32Array(n).fill(-1), used = [], idx = [], groups = [];
    for (const { start, count: c, materialIndex } of g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }]) { const from = idx.length; for (let i = start; i < Math.min(start + c, count); i += 3) { const a = at(i), b = at(i + 1), d = at(i + 2); if (id[a] === id[b] || id[b] === id[d] || id[a] === id[d]) continue; for (const v of [a, b, d]) { if (slot[v] < 0) { slot[v] = used.length; used.push(v); } idx.push(slot[v]); } } groups.push([from, idx.length - from, materialIndex]); }
    q = new T.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize, out = new a.array.constructor(used.length * s); used.forEach((v, i) => { if (k === 'position') { const c = id[v] * 4; for (let j = 0; j < 3; j++) out[i * s + j] = sum[c + j] / sum[c + 3]; } else for (let j = 0; j < s; j++) out[i * s + j] = a.array[v * s + j]; }); q.setAttribute(k, new T.BufferAttribute(out, s, a.normalized)); }
    q.setIndex(idx); if (g.groups.length) for (const [a, b, m] of groups) q.addGroup(a, b, m); q.userData = g.userData; made.set(g, q); return q;
  };
  return { prop, pickup, chute, add, mx, SKY, coarse };
})();
