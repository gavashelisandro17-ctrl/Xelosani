/* Art toolkit: painted textures, geometry helpers and smooth organic shapes. Everything is made in code, no image files. */
const Art = (() => {
  const T = THREE;

  // ------------------------------------------------------------- tileable noise
  function noise(size, cells, seed, octaves = 4, stretch = 1) {
    const out = new Float32Array(size * size), rng = Core.random(seed);
    let amp = 1, total = 0;
    for (let o = 0, cx = cells, cy = Math.max(1, Math.round(cells / stretch)); o < octaves; o++, cx *= 2, cy *= 2, amp *= 0.5) {
      const g = Float32Array.from({ length: cx * cy }, rng);
      total += amp;
      for (let y = 0, i = 0; y < size; y++) {
        const v = y / size * cy, y0 = Math.floor(v), fy = Core.smooth(0, 1, v - y0), r0 = y0 * cx, r1 = (y0 + 1) % cy * cx;
        for (let x = 0; x < size; x++, i++) {
          const u = x / size * cx, x0 = Math.floor(u), fx = Core.smooth(0, 1, u - x0), x1 = (x0 + 1) % cx;
          const a = g[r0 + x0] + (g[r0 + x1] - g[r0 + x0]) * fx, b = g[r1 + x0] + (g[r1 + x1] - g[r1 + x0]) * fx;
          out[i] += (a + (b - a) * fy) * amp;
        }
      }
    }
    return out.map(v => v / total);
  }
  /** Tileable cells: distance to the nearest point, and to the border between cells. */
  function cells(size, n, seed) {
    const rng = Core.random(seed), pts = Array.from({ length: n * n }, () => [rng(), rng(), rng()]);
    const near = new Float32Array(size * size), edge = new Float32Array(size * size), id = new Float32Array(size * size);
    for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
      const u = x / size * n, v = y / size * n, cx = Math.floor(u), cy = Math.floor(v);
      let a = 9, b = 9, k = 0;
      for (let j = -1; j < 2; j++) for (let q = -1; q < 2; q++) {
        const p = pts[(cy + j + n) % n * n + (cx + q + n) % n], d = Math.hypot(cx + q + p[0] - u, cy + j + p[1] - v);
        if (d < a) { b = a; a = d; k = p[2]; } else if (d < b) b = d;
      }
      near[i] = a; edge[i] = b - a; id[i] = k;
    }
    return { near, edge, id };
  }

  function texture(size, paint, srgb = true) {
    const d = new Uint8Array(size * size * 4), px = [0, 0, 0, 255];
    for (let i = 0; i < size * size; i++) {
      px[3] = 255;
      paint(i, px, i % size, Math.floor(i / size));
      for (let k = 0; k < 4; k++) d[i * 4 + k] = Math.max(0, Math.min(255, px[k]));
    }
    return finish(new T.DataTexture(d, size, size), srgb);
  }
  function finish(t, srgb) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }
  function normals(h, size, strength) {
    return texture(size, (i, p, x, y) => {
      const at = (a, b) => h[(b + size) % size * size + (a + size) % size];
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y - 1) - at(x, y + 1)) * strength, l = Math.hypot(dx, dy, 1);
      p[0] = (dx / l + 1) * 127.5; p[1] = (dy / l + 1) * 127.5; p[2] = (1 / l + 1) * 127.5;
    }, false);
  }

  /** Leaf card: drawn on a canvas, then given one flat colour outside the leaves so edges have no dark rim. */
  function leaves(kind) {
    const S = 256, c = document.createElement('canvas'), rng = Core.random(kind === 'oak' ? 4 : 8);
    c.width = c.height = S;
    const g = c.getContext('2d');
    const leaf = (x, y, a, l, w, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, l * 0.45, 0, l); g.quadraticCurveTo(-w, l * 0.45, 0, 0); g.fill(); g.strokeStyle = '#ffffff30'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l * 0.9); g.stroke(); g.restore(); };
    if (kind === 'oak') {
      for (let i = 0; i < 190; i++) {
        const a = rng() * 6.28, d = Math.sqrt(rng()) * 92, s = 105 + rng() * 105;
        leaf(128 + Math.sin(a) * d, 128 + Math.cos(a) * d, -a + (rng() - 0.5) * 2, 26 + rng() * 14, 12 + rng() * 6, `rgb(${s},${s + 14},${s * 0.86})`);
      }
    } else {
      g.strokeStyle = '#6b5a45'; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 236); g.stroke();
      for (let y = 6; y < 236; y += 11) for (const s of [-1, 1]) {
        const l = (1 - y / 262) * 118 + 10;
        for (let t = 0; t < l; t += 5) {
          const v = 95 + rng() * 85 + t * 0.35;
          for (const k of [-0.55, 0.55]) leaf(128 + s * t, y + t * 0.32, -s * (1.15 + k), 15 + rng() * 7, 3.4, `rgb(${v * 0.92},${v + 10},${v * 0.95})`);
        }
      }
    }
    const src = g.getImageData(0, 0, S, S).data;
    return texture(S, (i, p) => { const a = src[i * 4 + 3], k = a > 40 ? 1 : 0; for (let j = 0; j < 3; j++) p[j] = k ? src[i * 4 + j] : 140; p[3] = a; });
  }

  // ---------------------------------------------------------------- textures
  const S = 256, once = {};
  const lazy = (name, make) => Object.defineProperty(tex, name, { get: () => once[name] || (once[name] = make()) });
  const tex = {};
  const surface = (h, strength, paint) => ({ map: texture(S, paint), normalMap: normals(h, S, strength) });

  lazy('turf', () => { const a = noise(S, 32, 1, 3, 0.6), b = noise(S, 8, 2, 4); return surface(a, 5, (i, p) => { const v = 150 + a[i] * 110 + (b[i] - 0.5) * 70; p[0] = v; p[1] = v * 1.02; p[2] = v * 0.94; }); });
  lazy('dirt', () => { const n = noise(S, 16, 3, 5), c = cells(S, 14, 4), h = n.map((v, i) => v * 0.6 + (c.id[i] > 0.62 ? Math.max(0, 0.42 - c.near[i]) * 0.8 : 0)); return surface(h, 5, (i, p) => { const v = 130 + h[i] * 170; p[0] = v; p[1] = v * 0.98; p[2] = v * 0.94; }); });
  lazy('rock', () => { const n = noise(S, 6, 5, 6), c = cells(S, 5, 6), h = n.map((v, i) => v + Math.min(0.12, c.edge[i]) * 2.4); return surface(h, 7, (i, p) => { const v = 60 + h[i] * 165; p[0] = v; p[1] = v * 0.98; p[2] = v * 0.94; }); });
  lazy('bark', () => { const n = noise(S, 24, 7, 4, 7), h = n.map(v => Math.abs(v - 0.5) * 2); return surface(h, 9, (i, p) => { const v = 70 + h[i] * 190; p[0] = v; p[1] = v * 0.9; p[2] = v * 0.78; }); });
  lazy('plaster', () => { const n = noise(S, 5, 9, 6), f = noise(S, 48, 10, 2), h = n.map((v, i) => v * 0.7 + f[i] * 0.3); return surface(h, 3, (i, p) => { const v = 175 + h[i] * 85; p[0] = v; p[1] = v * 0.97; p[2] = v * 0.9; }); });
  lazy('wood', () => { const n = noise(S, 32, 11, 4, 14), h = n.map((v, i) => { const x = i % S % 64; return v * 0.6 + (x < 3 ? 0 : 0.5); }); return surface(h, 5, (i, p) => { const v = 50 + h[i] * 175; p[0] = v; p[1] = v * 0.93; p[2] = v * 0.84; }); });
  lazy('stone', () => {
    const n = noise(S, 12, 12, 4), h = new Float32Array(S * S), shade = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      const y = Math.floor(i / S), row = Math.floor(y / 42.67), x = (i % S + (row % 2) * 32) % S, u = x % 64, v = y % 42.67, e = Math.min(u, 64 - u, v, 42.67 - v);
      h[i] = Math.min(1, e / 7) * 0.7 + n[i] * 0.5; shade[i] = (Math.sin(row * 13 + Math.floor(x / 64) * 7.7) + 1) * 0.12;
    }
    return surface(h, 5, (i, p) => { const v = 40 + h[i] * 135 + shade[i] * 160; p[0] = v; p[1] = v * 0.97; p[2] = v * 0.92; });
  });
  lazy('tiles', () => {
    const n = noise(S, 20, 13, 3), h = new Float32Array(S * S), shade = new Float32Array(S * S), rng = Core.random(14), r = Array.from({ length: 64 }, rng);
    for (let i = 0; i < S * S; i++) {
      const y = Math.floor(i / S), row = Math.floor(y / 64), x = (i % S + (row % 2) * 21.33) % S, u = x % 42.67 / 42.67 - 0.5, v = y % 64 / 64, low = 0.86 - Math.sqrt(Math.max(0, 0.25 - u * u)) * 0.4;
      h[i] = (1 - v) * 0.55 + (Math.abs(u) > 0.45 ? 0 : 0.3) + n[i] * 0.25 + (1 - v > low ? 0.25 : 0); shade[i] = r[(row * 7 + Math.floor(x / 42.67)) % 64];
    }
    return surface(h, 5, (i, p) => { const v = 95 + h[i] * 80 + shade[i] * 75; p[0] = v; p[1] = v * 0.96; p[2] = v * 0.92; });
  });
  lazy('fur', () => { const n = noise(S, 40, 15, 3, 5); return surface(n, 3.5, (i, p) => { p[0] = p[1] = p[2] = 165 + n[i] * 90; }); });
  lazy('cloth', () => { const h = new Float32Array(S * S).map((_, i) => (Math.sin(i % S * 0.785) + Math.sin(Math.floor(i / S) * 0.785)) * 0.25 + 0.5), n = noise(S, 6, 16, 4); return surface(h, 0.45, (i, p) => { p[0] = p[1] = p[2] = 180 + n[i] * 90; }); });
  lazy('oak', () => leaves('oak'));
  lazy('pine', () => leaves('pine'));
  lazy('glow', () => texture(64, (i, p, x, y) => { const d = Math.hypot(x - 31.5, y - 31.5) / 32, v = Math.pow(Math.max(0, 1 - d), 2.2) * 255; p[0] = p[1] = p[2] = 255; p[3] = v; }));

  // --------------------------------------------------------------- materials
  const mats = {};
  function mat(name) {
    if (mats[name]) return mats[name];
    const std = (t, o) => new T.MeshStandardMaterial({ ...t, vertexColors: true, roughness: 0.9, ...o });
    const make = {
      rock: () => std(tex.rock, { roughness: 0.92 }), bark: () => std(tex.bark), plaster: () => std(tex.plaster), wood: () => std(tex.wood, { roughness: 0.8 }),
      stone: () => std(tex.stone), tiles: () => std(tex.tiles, { roughness: 0.75 }), fur: () => std(tex.fur, { roughness: 0.8 }), cloth: () => std(tex.cloth, { side: T.DoubleSide }),
      metal: () => std({}, { metalness: 0.95, roughness: 0.3 }), gold: () => std({}, { metalness: 1, roughness: 0.26 }),
      glow: () => new T.MeshBasicMaterial({ vertexColors: true }), shiny: () => std({}, { roughness: 0.12 }),
    };
    return mats[name] = make[name]();
  }

  // ---------------------------------------------------------------- geometry
  /** Collects coloured shapes and merges them into one mesh per material, so a detailed model stays cheap to draw. */
  class Kit {
    constructor() { this.sets = {}; }
    add(material, geo, color, pos = [0, 0, 0], rot, scale) {
      let g = geo.index ? geo.toNonIndexed() : geo.clone();
      const m = new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0]))), new T.Vector3(...(scale || [1, 1, 1])));
      g.applyMatrix4(m);
      if (!g.attributes.color) {
        const c = Array.isArray(color) ? { r: color[0], g: color[1], b: color[2] } : new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
        g.setAttribute('color', new T.BufferAttribute(a, 3));
      }
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      (this.sets[material] = this.sets[material] || []).push(g);
      return this;
    }
    merged() { return Object.entries(this.sets).map(([m, list]) => [m, T.mergeGeometries(list)]); }
    into(parent) {
      if (!this.done) this.done = this.merged();
      for (const [m, g] of this.done) { const mesh = new T.Mesh(g, mat(m)); mesh.castShadow = m !== 'glow'; mesh.receiveShadow = true; parent.add(mesh); }
      return parent;
    }
  }
  /** Box whose texture keeps its real size on every face. */
  function box(w, h, d, tile = 0.5) {
    const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, f = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < 24; i++) { const s = f[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * s[0] * tile, uv.getY(i) * s[1] * tile); }
    return g;
  }
  const ball = (r, w = 20, h = 14) => new T.SphereGeometry(r, w, h);
  const rod = (top, bottom, h, n = 14, open = false) => new T.CylinderGeometry(top, bottom, h, n, 1, open);
  const pill = (r, l) => new T.CapsuleGeometry(r, l, 6, 14);
  const lathe = (pts, n = 24) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n);

  /** Turns a distance function into a smooth mesh (surface nets). paint(x, y, z, normal) returns the colour. */
  function blob(f, min, max, step, paint) {
    const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / step) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k);
    const v = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(v.length).fill(-1), pos = [], nor = [], uv = [], col = [], idx = [];
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f(min[0] + i * step, min[1] + j * step, min[2] + k * step);
    const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
      let c = 0, x = 0, y = 0, z = 0;
      for (const [a, b] of edges) {
        const p = corners[a], q = corners[b], va = v[at(i + p[0], j + p[1], k + p[2])], vb = v[at(i + q[0], j + q[1], k + q[2])];
        if ((va < 0) === (vb < 0)) continue;
        const t = va / (va - vb);
        x += p[0] + (q[0] - p[0]) * t; y += p[1] + (q[1] - p[1]) * t; z += p[2] + (q[2] - p[2]) * t; c++;
      }
      if (!c) continue;
      const X = min[0] + (i + x / c) * step, Y = min[1] + (j + y / c) * step, Z = min[2] + (k + z / c) * step, e = step * 0.5;
      const N = [f(X + e, Y, Z) - f(X - e, Y, Z), f(X, Y + e, Z) - f(X, Y - e, Z), f(X, Y, Z + e) - f(X, Y, Z - e)], l = Math.hypot(...N) || 1;
      for (let q = 0; q < 3; q++) N[q] /= l;
      id[at(i, j, k)] = pos.length / 3;
      pos.push(X, Y, Z); nor.push(...N); uv.push(X + Z, Y + Z * 0.35); col.push(...paint(X, Y, Z, N));
    }
    const quad = (a, b, c, d) => {
      const P = q => [pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]], A = P(a), B = P(b), C = P(c), u = B.map((s, i) => s - A[i]), w = C.map((s, i) => s - A[i]);
      const dot = (u[1] * w[2] - u[2] * w[1]) * nor[a * 3] + (u[2] * w[0] - u[0] * w[2]) * nor[a * 3 + 1] + (u[0] * w[1] - u[1] * w[0]) * nor[a * 3 + 2];
      if (dot > 0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    };
    for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
      const s = v[at(i, j, k)] < 0;
      if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]);
      if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i - 1, j, k)]);
      if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]);
    }
    const g = new T.BufferGeometry();
    for (const [name, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(name, new T.Float32BufferAttribute(a, s));
    return g.setIndex(idx);
  }
  // distance functions
  const D = {
    ball: (x, y, z, c, r) => { const k = Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]); return (k - 1) * Math.min(...r); },
    bone: (x, y, z, a, b, ra, rb) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)));
      return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t);
    },
    block: (x, y, z, c, h, r) => { const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(0, Math.max(a, b, d)) - r; },
    join: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
  };
  /** Cheap 3D noise in -1..1 */
  const wob = (x, y, z) => (Math.sin(x * 1.7 + Math.sin(z * 2.3 + y)) + Math.sin(y * 2.1 + Math.sin(x * 1.9 + 1)) + Math.sin(z * 1.8 + Math.sin(y * 2.7 + 2))) / 3;
  const rgb = hex => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
  const mix = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };

  return { tex, mat, Kit, box, ball, rod, pill, lathe, blob, D, wob, rgb, mix };
})();
