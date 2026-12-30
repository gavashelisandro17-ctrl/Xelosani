/* Everything you see in a match: the map, the soldiers, the weapon in your hands and the effects.
   It draws with the renderer and the skin materials of stage.js. */
var Arena = (() => {
  const T = THREE, U = 0.1, { SKINS } = CATALOG, FIN = FINISHES.list;
  const { coarse } = Scenery, FARG = 0.02, FARB = 0.07, FARH = 0.085; /* how coarse things get when they are far away: weapons, figures, outlines */
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t);
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const seeded = s => () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
  let K; /* renderer, light and materials from Stage */

  /* ---------- surfaces: grey artwork, tinted by the colour of each box ---------- */
  const TILE = 2.4, surfaces = new Map();
  const art = {
    plain: () => {},
    panel: (x, r) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const a = i * 256, b = j * 256, v = 232 + r() * 16 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(a, b, 256, 256); x.fillStyle = '#bdbdbd'; x.fillRect(a, b, 256, 4); x.fillRect(a, b, 4, 256); x.fillStyle = '#fff'; x.fillRect(a + 4, b + 4, 252, 3); x.fillRect(a + 4, b + 4, 3, 252); for (const [u, w] of [[22, 22], [234, 22], [22, 234], [234, 234]]) { x.fillStyle = '#a8a8a8'; x.beginPath(); x.arc(a + u, b + w, 6, 0, 7); x.fill(); } } },
    brick: (x, r) => { x.fillStyle = '#c9c9c9'; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const v = 226 + r() * 26 | 0, a = i * 128 + (j % 2) * 64; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.roundRect(a + 3, j * 64 + 3, 122, 58, 7); x.fill(); if (a < 0 || a > 384) { x.beginPath(); x.roundRect((a + 512) % 512 - (a > 384 ? 512 : 0) + 3, j * 64 + 3, 122, 58, 7); x.fill(); } } },
    plank: (x, r) => { for (let i = 0; i < 6; i++) { const h = 512 / 6, v = 222 + r() * 30 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, i * h, 512, h); x.fillStyle = '#9f9f9f'; x.fillRect(0, i * h, 512, 4); x.fillStyle = '#fff'; x.fillRect(0, i * h + 4, 512, 3); x.strokeStyle = 'rgba(0,0,0,.09)'; for (let k = 0; k < 5; k++) { const y = i * h + 14 + r() * (h - 24); x.lineWidth = 1 + r() * 2.5; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(170, y + (r() - 0.5) * 16, 340, y + (r() - 0.5) * 16, 512, y); x.stroke(); } const j = r() * 512; x.fillStyle = '#a6a6a6'; x.fillRect(j, i * h, 4, h); } },
    tile: (x, r) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 226 + r() * 26 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 128, j * 128, 128, 128); x.fillStyle = '#c0c0c0'; x.fillRect(i * 128, j * 128, 128, 4); x.fillRect(i * 128, j * 128, 4, 128); } },
    floor: (x, r) => { x.fillStyle = '#efefef'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(0,0,0,${0.012 + r() * 0.022})`; const a = r() * 512, b = r() * 512, s = 30 + r() * 90; for (const u of [0, 512, -512]) for (const w of [0, 512, -512]) { x.beginPath(); x.ellipse(a + u, b + w, s, s * 0.6, a, 0, 7); x.fill(); } } x.fillStyle = '#d2d2d2'; x.fillRect(0, 0, 512, 5); x.fillRect(0, 0, 5, 512); x.fillStyle = '#fff'; x.fillRect(5, 5, 507, 3); x.fillRect(5, 5, 3, 507); }
  };
  const surface = name => {
    let m = surfaces.get(name); if (m) return m;
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = seeded(name.length * 77 + 3); x.fillStyle = '#ececec'; x.fillRect(0, 0, 512, 512); art[name](x, r);
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.14)'; x.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    surfaces.set(name, m = new T.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.82, metalness: 0 })); return m;
  };

  /* ---------- boxes with softened edges, gathered into one mesh per surface ---------- */
  const bucket = () => ({ p: [], n: [], u: [], c: [] });
  const quad = (o, v, n, cols, uv) => { const e = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]], a = e(v[0], v[1]), b = e(v[0], v[2]), k = (a[1] * b[2] - a[2] * b[1]) * n[0] + (a[2] * b[0] - a[0] * b[2]) * n[1] + (a[0] * b[1] - a[1] * b[0]) * n[2]; const idx = v.length === 3 ? (k > 0 ? [0, 1, 2] : [0, 2, 1]) : k > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of idx) { o.p.push(...v[i]); o.n.push(...n); o.c.push(...cols[i]); o.u.push(...uv(v[i])); } };
  const block = (o, b, col, floor) => {
    const lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1], ch = Math.min(0.055, ...[0, 1, 2].map(i => (hi[i] - lo[i]) * 0.22)), base = new T.Color(col), H = hi[1] - lo[1];
    const P = (s, a) => [0, 1, 2].map(i => i === a ? (s[i] > 0 ? hi[i] : lo[i]) : s[i] > 0 ? hi[i] - ch : lo[i] + ch);
    /* Darker towards the ground, lighter on the edges: cheap, and it reads as a painted block. */
    const shade = (v, k = 1) => { const g = k * (H > 0.6 ? lerp(floor ? 0.8 : 0.9, 1.02, clamp((v[1] - lo[1]) / Math.min(H, 2.6))) : 1); return [base.r * g, base.g * g, base.b * g]; };
    const map = a => a === 0 ? v => [v[2] / TILE, v[1] / TILE] : a === 1 ? v => [v[0] / TILE, v[2] / TILE] : v => [v[0] / TILE, v[1] / TILE];
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      if (a === 1 && s < 0 && floor) continue;
      const [i, j] = [0, 1, 2].filter(k => k !== a), S = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const q = [0, 0, 0]; q[a] = s; q[i] = u; q[j] = v; return P(q, a); }), n = [0, 0, 0]; n[a] = s; quad(o, S, n, S.map(v => shade(v)), map(a));
    }
    for (const [a, b2, c] of [[0, 1, 2], [1, 2, 0], [0, 2, 1]]) for (const s of [1, -1]) for (const t of [1, -1]) {
      const mk = (e, w) => { const q = [0, 0, 0]; q[a] = s; q[b2] = t; q[c] = e; return P(q, w); }, S = [mk(-1, a), mk(1, a), mk(1, b2), mk(-1, b2)], n = [0, 0, 0]; n[a] = s * 0.7071; n[b2] = t * 0.7071; quad(o, S, n, S.map(v => shade(v, 1.16)), map(a));
    }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) { const S = [0, 1, 2].map(a => P([x, y, z], a)); quad(o, S, [x * 0.577, y * 0.577, z * 0.577], S.map(v => shade(v, 1.16)), map(0)); }
  };
  const meshOf = (o, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3)); const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; return q; };

  /* Stencilled lettering. */
  const words = new Map();
  const lettering = (text, col) => {
    const k = text + col; let m = words.get(k); if (m) return m;
    const c = document.createElement('canvas'), x = c.getContext('2d'), f = '900 220px "Big Shoulders Stencil", "Arial Narrow", sans-serif'; x.font = f; const w = Math.ceil(x.measureText(text).width) + 16; c.width = w; c.height = 190; x.font = f; x.fillStyle = col; x.textBaseline = 'alphabetic'; x.fillText(text, 8, 175);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m = { t, k: w / 190 }; words.set(k, m); return m;
  };

  /* ---------- floors that do something ---------- */
  let hotT, hotM, iceM;
  const lava = () => {
    if (hotM) return hotM; const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const x = c.getContext('2d'), r = seeded(41); x.fillStyle = '#ff6a1f'; x.fillRect(0, 0, n, n);
    /* Dark plates drifting on bright cracks. The pattern repeats without a seam. */
    const seeds = Array.from({ length: 15 }, () => [r() * n, r() * n]), img = x.createImageData(n, n), d = img.data, stops = [[0, 255, 226, 122], [9, 255, 196, 60], [20, 255, 138, 36], [52, 247, 92, 28], [120, 232, 74, 24]];
    for (let v = 0, i = 0; v < n; v++) for (let u = 0; u < n; u++, i += 4) {
      const wu = u + Math.sin(v / n * 6.283 * 3) * 9, wv = v + Math.sin(u / n * 6.283 * 2) * 11; let a = 1e9, b = 1e9; for (const [p, q] of seeds) { let e = Math.abs(wu - p) % n, f = Math.abs(wv - q) % n; e = Math.min(e, n - e); f = Math.min(f, n - f); const l = e * e + f * f; if (l < a) { b = a; a = l; } else if (l < b) b = l; }
      const t = Math.sqrt(b) - Math.sqrt(a); let k = 1; while (k < 4 && t > stops[k][0]) k++; const A = stops[k - 1], B = stops[k], m = clamp((t - A[0]) / (B[0] - A[0])); for (let j = 0; j < 3; j++) d[i + j] = lerp(A[j + 1], B[j + 1], m); d[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    hotT = new T.CanvasTexture(c); hotT.colorSpace = T.SRGBColorSpace; hotT.wrapS = hotT.wrapT = T.RepeatWrapping; hotT.anisotropy = 8; return hotM = new T.MeshBasicMaterial({ map: hotT, toneMapped: false });
  };
  const ice = () => {
    if (iceM) return iceM; const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const x = c.getContext('2d'), r = seeded(23); x.fillStyle = '#a9def0'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.08})`; x.beginPath(); x.ellipse(r() * n, r() * n, 20 + r() * 80, 10 + r() * 40, r() * 3, 0, 7); x.fill(); } x.lineCap = 'round';
    for (let i = 0; i < 46; i++) { x.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; x.lineWidth = 1 + r() * 2.4; const a = r() * n, b = r() * n, t = r() * 6.28, q = 50 + r() * 190; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * q * 0.5 + (r() - 0.5) * 60, b + Math.sin(t) * q * 0.5 + (r() - 0.5) * 60, a + Math.cos(t) * q, b + Math.sin(t) * q); x.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return iceM = new T.MeshStandardMaterial({ map: t, roughness: 0.16, metalness: 0.12 });
  };
  const sheet = (l, y, m, size) => { const p = [], u = [], n = []; for (const [x0, z0, x1, z1] of l) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { p.push(x, y, z); u.push(x / size, z / size); n.push(0, 1, 0); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); const q = new T.Mesh(g, m); q.receiveShadow = true; return q; };
  const flow = time => { if (hotT) hotT.offset.set(Math.sin(time * 0.13) * 0.12 + time * 0.006, Math.cos(time * 0.11) * 0.12); };

  /* ---------- the horizon: paper cut-outs behind the walls ---------- */
  const cutouts = {
    ...Scenery.SKY,
    port: r => { const l = [], X = x => l.push(x); for (let x = -90; x < 90;) { const k = r(); if (k < 0.4) { const h = 20 + r() * 8, w = 15 + r() * 5; X([[x, 0], [x + 1.4, 0], [x + 2.6, h], [x + 1, h]]); X([[x + w, 0], [x + w + 1.4, 0], [x + w + 0.4, h], [x + w - 1.2, h]]); X([[x - 9, h], [x + w + 7, h], [x + w + 7, h + 1.6], [x - 9, h + 1.6]]); X([[x + 1, h + 1.6], [x + 2.4, h + 1.6], [x + w * 0.55, h + 7], [x + w * 0.45, h + 7]]); X([[x - 5, h - 8], [x - 1, h - 8], [x - 1, h - 5], [x - 5, h - 5]]); X([[x - 3.2, h - 5], [x - 2.8, h - 5], [x - 2.8, h], [x - 3.2, h]]); x += w + 14; } else { const w = 7 + r() * 3, n = 2 + r() * 4 | 0; for (let i = 0; i < n; i++) X([[x + (i % 2) * 1.2, i * 3.6], [x + w + (i % 2) * 1.2, i * 3.6], [x + w + (i % 2) * 1.2, i * 3.6 + 3.3], [x + (i % 2) * 1.2, i * 3.6 + 3.3]]); x += w + 3; } } return l; },
    town: r => { const l = []; for (let x = -90; x < 90;) { const w = 7 + r() * 9, h = 10 + r() * 9, k = r(); if (k < 0.3) { const c = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; c.push([x + w / 2 + Math.cos(a) * w * 0.44, h + Math.sin(a) * w * 0.44]); } l.push([[x, 0], [x + w, 0], [x + w, h], [x, h]], c, [[x + w / 2 - 0.25, h + w * 0.4], [x + w / 2 + 0.25, h + w * 0.4], [x + w / 2 + 0.1, h + w * 0.44 + 3.4], [x + w / 2 - 0.1, h + w * 0.44 + 3.4]]); } else if (k < 0.6) l.push([[x, 0], [x + w, 0], [x + w, h], [x + w / 2, h + w * 0.34], [x, h]]); else if (k < 0.78) { const t = w * 0.4; l.push([[x, 0], [x + t, 0], [x + t, h + 9], [x, h + 9]], [[x - 0.8, h + 9], [x + t + 0.8, h + 9], [x + t / 2, h + 14]]); } else l.push([[x, 0], [x + w, 0], [x + w, h - 2], [x + w - 1.6, h - 2], [x + w - 1.6, h], [x + 1.6, h], [x + 1.6, h - 2], [x, h - 2]]); x += w + r() * 2; } return l; },
    toys: r => { const l = []; for (let x = -90; x < 90;) { const k = r(); if (k < 0.35) { const n = 2 + r() * 3 | 0, s = 6; for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) l.push([[x + j * (s + 0.4) + i * s * 0.53, i * (s + 0.4)], [x + j * (s + 0.4) + i * s * 0.53 + s, i * (s + 0.4)], [x + j * (s + 0.4) + i * s * 0.53 + s, i * (s + 0.4) + s], [x + j * (s + 0.4) + i * s * 0.53, i * (s + 0.4) + s]]); x += n * 6.4 + 3; } else if (k < 0.6) { const c = x + 5, h = 24; l.push([[c - 3, 3], [c + 3, 3], [c + 3.4, 14], [c + 2, h - 3], [c, h + 2], [c - 2, h - 3], [c - 3.4, 14]], [[c - 3, 3], [c - 3.3, 11], [c - 6.5, 0]], [[c + 3, 3], [c + 3.3, 11], [c + 6.5, 0]]); x += 15; } else if (k < 0.8) { const o = [], q = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; o.push([x + 9 + Math.cos(a) * 9, 7 + Math.sin(a) * 9]); q.unshift([x + 9 + Math.cos(a) * 4.4, 7 + Math.sin(a) * 4.4]); } l.push([[x + 18, 0], ...o, [x, 0], [x + 4.6, 0], ...q, [x + 13.4, 0]]); x += 21; } else { const c = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; c.push([x + 7 + Math.cos(a) * 7, 7 + Math.sin(a) * 7]); } l.push(c); x += 16; } } return l; }
  };
  const horizon = map => {
    const low = Scenery.SKY[map.sky] ? 0.6 : 1, g = new T.Group(), flat = c => new T.MeshBasicMaterial({ color: c, fog: false, side: T.DoubleSide, toneMapped: false });
    [[map.colors.farther, 74, 11, 1.25], [map.colors.far, 60, 5, 0.86]].forEach(([c, dist, seed, k]) => { for (let s = 0; s < 4; s++) { const geo = new T.ShapeGeometry(cutouts[map.sky](seeded(seed * 97 + s * 31)).map(p => new T.Shape(p.map(([x, y]) => new T.Vector2(x * k, y * k * (k < 1 ? low : 1)))))), m = new T.Mesh(geo, flat(c)); m.position.set(Math.sin(s * Math.PI / 2) * dist, 0, Math.cos(s * Math.PI / 2) * dist); m.rotation.y = s * Math.PI / 2 + Math.PI; g.add(m); } });
    const w = lettering(map.name.toUpperCase(), '#ffffff'), h = 15; for (const s of [0, 1]) { const m = new T.Mesh(new T.PlaneGeometry(h * w.k, h), new T.MeshBasicMaterial({ map: w.t, transparent: true, fog: false, toneMapped: false, depthWrite: false })); m.position.set(0, 21, s ? 67 : -67); m.rotation.y = s ? Math.PI : 0; g.add(m); }
    return g;
  };

  /* The whole map as a group. Built once per map, used by the match and by the little model in the lobby. */
  const models = new Map();
  /* Things that never move, joined by material: one draw call instead of one per part. Their shadow is one plain shape. */
  const fuse = list => {
    const by = new Map(), solid = [], v = V(), n3 = new T.Matrix3();
    for (const top of list) { top.updateMatrixWorld(true); top.traverse(m => {
      if (!m.isMesh) return; const G = m.geometry, P = G.attributes, I = G.index, count = I ? I.count : P.position.count, names = Object.keys(P).sort(); n3.getNormalMatrix(m.matrixWorld);
      for (const { start, count: c, materialIndex: k } of G.groups.length ? G.groups : [{ start: 0, count, materialIndex: 0 }]) {
        const mat = Array.isArray(m.material) ? m.material[k] : m.material, id = mat.uuid + names; let o = by.get(id); if (!o) by.set(id, o = { mat, a: Object.fromEntries(names.map(q => [q, { size: P[q].itemSize, l: [] }])) });
        for (let i = start, e = Math.min(start + c, count); i < e; i++) { const j = I ? I.getX(i) : i; for (const q of names) { const A = P[q], l = o.a[q].l; if (q === 'position') { v.fromBufferAttribute(A, j).applyMatrix4(m.matrixWorld); l.push(v.x, v.y, v.z); solid.push(v.x, v.y, v.z); } else if (q === 'normal') { v.fromBufferAttribute(A, j).applyMatrix3(n3).normalize(); l.push(v.x, v.y, v.z); } else for (let s = 0; s < A.itemSize; s++) l.push(A.getComponent(j, s)); } }
      }
    }); }
    if (!solid.length) return []; const cast = new T.BufferGeometry(); cast.setAttribute('position', new T.Float32BufferAttribute(solid, 3)); const shade = new T.Mesh(cast, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); shade.castShadow = true;
    return [shade, ...[...by.values()].map(({ mat, a }) => { const g = new T.BufferGeometry(); for (const q in a) g.setAttribute(q, new T.Float32BufferAttribute(a[q].l, a[q].size)); const m = new T.Mesh(g, mat); m.receiveShadow = true; return m; })];
  };
  const model = map => {
    let g = models.get(map.id); if (g) return g;
    g = new T.Group(); const by = new Map(), get = m => { let o = by.get(m); if (!o) by.set(m, o = bucket()); return o; }, r = seeded(17);
    for (const b of map.boxes) if (!b.prop) block(get(b.m), b, new T.Color(map.colors[b.c]).multiplyScalar(0.97 + r() * 0.06), b.y0 <= 0);
    const f = get('floor'), [W, D] = map.size, c = new T.Color(map.colors.floor), cc = [c.r, c.g, c.b]; quad(f, [[-W / 2, 0, -D / 2], [W / 2, 0, -D / 2], [W / 2, 0, D / 2], [-W / 2, 0, D / 2]], [0, 1, 0], [cc, cc, cc, cc], v => [v[0] / TILE, v[2] / TILE]);
    for (const p of map.props) Scenery.prop(get('plain'), map, p.kind, Scenery.mx(p.x, p.y, p.z, 0, p.turn, 0, p.s)); for (const b of map.pads) Scenery.prop(get('plain'), map, 'pad', Scenery.mx(b.x, b.y, b.z), b);
    if (map.lava) g.add(sheet(map.lava, 0.03, lava(), 6)); if (map.ice) g.add(sheet(map.ice, 0.02, ice(), 7));
    for (const [m, o] of by) g.add(meshOf(o, surface(m)));
    /* Contact shadows where blocks meet the floor. */
    const p = [], a = [], q = (x0, z0, x1, z1, w) => { const y = 0.012, i = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], o = [[x0 - w, z0 - w], [x1 + w, z0 - w], [x1 + w, z1 + w], [x0 - w, z1 + w]]; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; for (const [v, al] of [[i[k], 0.3], [i[n], 0.3], [o[n], 0], [i[k], 0.3], [o[n], 0], [o[k], 0]]) { p.push(v[0], y, v[1]); a.push(0, 0, 0, al); } } };
    for (const b of map.boxes) if (b.y0 <= 0 && !b.ghost) q(b.x0, b.z0, b.x1, b.z1, Math.min(0.5, (b.y1 - b.y0) * 0.35));
    const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute(p, 3)); ag.setAttribute('color', new T.Float32BufferAttribute(a, 4)); const am = new T.Mesh(ag, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); am.renderOrder = 1; g.add(am);
    for (const s of map.signs) { const w = lettering(s.text, map.colors[s.c] || '#ffffff'), m = new T.Mesh(new T.PlaneGeometry(s.h * w.k, s.h), new T.MeshStandardMaterial({ map: w.t, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false })); m.position.set(s.x, s.y, s.z); m.rotation.y = s.turn * Math.PI / 2; m.receiveShadow = true; g.add(m); }
    const l = map.crates.map(c => { const m = K.crate(c.ci); m.position.set(c.x, c.y, c.z); m.rotation.y = c.turn * Math.PI / 2; m.scale.setScalar(c.s); return m; }); g.add(...fuse(l));
    models.set(map.id, g); return g;
  };

  /* ---------- weapons in hand: grip at the origin, barrel along -z, metres ---------- */
  const raw = MOVES.weapon;

  /* ---------- soldiers: the toy figure of figure.js, moved bone by bone ---------- */
  const BIG = V(1.18, 1.18, 1.18); /* a touch oversized, so the skins read from afar */
  /* How a weapon is carried: turn of the chest, then the grip from between the shoulders (tenths of a metre) and its turns. */
  const HOLD = { pistol: [-0.12, 0.3, -0.25, -4.7, 0, 0, 0], long: [-0.78, 1.2, -0.75, -3.0, 0, 0.03, 0], hip: [-0.55, 1.5, -2.7, -2.0, 0.02, 0.1, 0], tube: [-0.8, 2.15, 0, -1.7, 0, 0.02, 0], one: [0.1, 2.0, -0.7, -2.9, 0.25, 0.25, 0], sling: [0.45, 0.6, -0.4, -4.8, 0, 0, 0], stand: [0, 1.5, -1.0, -3.6, 0, 0, 0] };
  const CHEST = { sword: -0.25, axe: -0.3, pole: -0.6 }, PLAIN = {}, GUARD = [-1.5, -1.0, -2.7];
  /* From the space of your own eye, in which blades are swung, to that of a figure's shoulders. */
  const swung = (k, p) => p.set(k[0] * 1.15 + 0.03, k[1] * (k[1] > 0 ? 2.4 : 0.85) - 0.01, k[2] * 0.8);
  const { B, BN, LIMB, FIST, HANG } = Figure, DANGLE = HANG.clone().setPosition(0, HANG.elements[13] * U, 0);

  const m1 = new T.Matrix4(), m2 = new T.Matrix4(), q1 = new T.Quaternion(), e1 = new T.Euler(), one = V(1, 1, 1), vx = V(), vy = V(), vz = V();
  /* Bone from a to b: its -y axis points along the limb, its front follows `front`. */
  const limb = (out, a, b, front) => { vy.subVectors(a, b).normalize(); vz.copy(front).negate(); vx.crossVectors(vy, vz).normalize(); vz.crossVectors(vx, vy); return out.makeBasis(vx, vy, vz).setPosition(a); };
  const dirv = V(), pole = V(), SC1 = V();
  /* Elbow or knee between a and b, pushed towards p. */
  const joint = (out, a, b, l1, l2, p) => { dirv.subVectors(b, a); const d = clamp(dirv.length(), 0.01, (l1 + l2) * 0.999); dirv.normalize(); const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); pole.copy(p).addScaledVector(dirv, -p.dot(dirv)).normalize(); out.copy(a).addScaledVector(dirv, x).addScaledVector(pole, h); b.copy(a).addScaledVector(dirv, d); return out; };

  const soldier = (color, o = {}) => {
    const bones = Array.from({ length: BN }, () => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new T.Skeleton(bones, bones.map(() => new T.Matrix4()));
    const mesh = new T.SkinnedMesh(new T.BufferGeometry(), []); mesh.bindMode = 'detached'; mesh.bind(skel, new T.Matrix4()); mesh.frustumCulled = false; mesh.receiveShadow = true;
    const root = new T.Group(); root.add(mesh);
    /* Everybody wears what they like, so the colour of the outline tells the teams apart. It keeps its width on screen. */
    const line = new T.SkinnedMesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color, side: T.BackSide, fog: false, toneMapped: false })); line.material.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz -= normalize(transformedNormal) * (0.012 + 0.0053 / projectionMatrix[1][1] * min(-mvPosition.z, 40.0));\ngl_Position = projectionMatrix * mvPosition;'); }; line.bindMode = 'detached'; line.bind(skel, new T.Matrix4()); line.frustumCulled = false; root.add(line); /* it is the simpler shape, so it casts the shadow too */ line.castShadow = true; line.material.shadowSide = T.BackSide;
    let ghost = null; if (o.ghost) { ghost = new T.SkinnedMesh(mesh.geometry, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthFunc: T.GreaterDepth, depthWrite: false, fog: false, toneMapped: false })); ghost.bindMode = 'detached'; ghost.bind(skel, new T.Matrix4()); ghost.frustumCulled = false; ghost.visible = false; ghost.renderOrder = 3; root.add(ghost); }
    const gun = new T.Mesh(); gun.matrixAutoUpdate = false; gun.castShadow = true; gun.visible = false; gun.frustumCulled = false; root.add(gun);
    const parts = new T.Group(), prop = new T.Mesh(new T.BufferGeometry(), MOVES.plain()), off = new T.Mesh(); parts.matrixAutoUpdate = prop.matrixAutoUpdate = off.matrixAutoUpdate = false; parts.visible = prop.visible = off.visible = false; off.castShadow = true; off.frustumCulled = false; parts.add(prop); root.add(parts, off);
    let held = null, split = false; const G = new T.Matrix4(), W = new T.Matrix4(), hipR = V(), foot = V(), a1 = V(), b1 = V(), knee = V(), fwd = V(0, 0, -1), down = V(), hand = V(), sh = V(), q2 = new T.Quaternion(), palm = V(), rig = Rig.create(true), act = MOVES.actor(), now = act.now, spin = new T.Matrix4(), flat = new T.Matrix4(), gunM = new T.Matrix4(), t1 = V(), mirrored = new Map(); let chest = 0, busyT = 0;
    /* Loose parts are only drawn while they move. */
    const loose = on => { if (split === on) return; split = on; parts.visible = on; gun.geometry = on ? held.body : held.geo; if (on && parts.userData.of !== held) { for (const m of [...parts.children]) if (m !== prop) parts.remove(m); for (const k in held.parts) { const m = new T.Mesh(held.parts[k], gun.material); m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = true; m.userData.k = k; parts.add(m); } parts.userData.of = held; } for (const m of parts.children) if (m !== prop) m.material = gun.material; };
    const S = { root, mesh, gun, bones, ghost, act, phase: 0, kick: 0, tilt: 0, since: 9, up: 9, use: null, useT: 9, spin: 0,
      /* Get dressed. Geometry and materials belong to this figure alone. */
      wear(outfit) { const k = JSON.stringify(outfit || {}); if (k === S.worn) return; S.worn = k; const { geo, hull } = Figure.dress(outfit); for (const g of [mesh.geometry, line.geometry, ...(S.near || []), ...(S.away || [])]) g.dispose(); mesh.material.forEach(m => m.dispose()); S.near = [geo, hull]; S.away = null; S.far = false; mesh.geometry = geo; line.geometry = hull; if (ghost) ghost.geometry = geo; mesh.material = geo.userData.fins.map(f => Figure.coat(f, K.cloth)); },
      /* Fewer triangles for the far end of the map; seen: false leaves only the shadow. */
      detail(far, seen = true) { mesh.visible = seen; if (far === S.far || !S.near) return; S.far = far; gun.castShadow = !far; if (far && !S.away) S.away = [coarse(S.near[0], FARB), coarse(S.near[1], FARH)]; [mesh.geometry, line.geometry] = far ? S.away : S.near; if (ghost) ghost.geometry = mesh.geometry; if (held) { if (split) loose(false); gun.geometry = far ? coarse(held.geo, FARG) : held.geo; } },
      tint(c) { if (S.tone !== c) { S.tone = c; line.material.color.set(c); } },
      flash(v) { for (const m of mesh.material) m.emissiveMap ? m.emissiveIntensity = 0.9 + v : m.emissive.setScalar(v); },
      carry(item) { if (split) loose(false); held = raw(SKINS[item.s].cat); gun.geometry = S.far ? coarse(held.geo, FARG) : held.geo; gun.material = K.materials(FIN[SKINS[item.s].finish]); gun.visible = true; S.item = item; parts.userData.of = null; S.since = 9; S.up = 0; if (held.a.act === 'melee' && !held.a.level) act.take(held); },
      /* A shot, or a swing. */
      fire() { if (!held) return; S.kick = 0.6; S.since = 0; if (held.a.act === 'melee' && !held.a.level) act.play('swing'); else rig.shot(); },
      /* Something from the pocket, in the left hand. */
      gear(use, item) { S.use = use; S.useT = 0; const g = S.gadget = raw(SKINS[item.s].cat); off.geometry = g.geo; off.material = K.materials(FIN[SKINS[item.s].finish]); },
      get held() { return held; },
      /* s: { pitch, vf, vs, h, ground, dt } in the soldier's own frame, and what the hands are busy with: load 0..1 or -1, empty, missing, ammo, spin, shield. at: world matrix. */
      pose(at, s) {
        const sp = Math.hypot(s.vf, s.vs), move = clamp(sp / 4), dt = s.dt; S.phase += sp * dt * 2.25; S.kick *= Math.exp(-dt * 12); S.tilt = lerp(S.tilt, clamp(s.vf / 8, -0.12, 0.2), 1 - Math.exp(-dt * 8));
        S.sl = lerp(S.sl || 0, s.slide ? 1 : 0, 1 - Math.exp(-dt * 14)); const own = held && BLADES[held.a.model], body = own ? own.body : PLAIN, sl = S.sl, ph = S.phase; S.low = lerp(S.low || 0, (body.low || 0) * (1 - sl), 1 - Math.exp(-dt * 8)); const drop = (1.75 - s.h) * 7.6 + sl * 1.7 + S.low, bob = Math.abs(Math.sin(ph)) * 0.35 * move, breathe = Math.sin((s.time || 0) * 2) * 0.06, hy = 8.75 - drop - (s.ground ? bob : 0), pit = clamp(s.pitch, -1.2, 1.2);
        const set = (i, m) => bones[i].matrixWorld.multiplyMatrices(W, m);
        W.multiplyMatrices(at, m1.makeScale(1, 1, 1));
        set(B.pelvis, m1.makeRotationFromEuler(e1.set(-S.tilt * 0.5, 0, Math.sin(ph) * 0.05 * move)).setPosition(0, hy * U, 0));
        const a = held && held.a, style = held && (held.w.stance || (a.slot === 'sidearm' ? 'pistol' : 'long')), blade = a && a.act === 'melee' && !a.level, base = HOLD[style] || HOLD.long; S.since += dt; S.up += dt; S.useT += dt; S.spin += (s.spin || 0) * dt * 26;
        const busy = s.load >= 0 ? 1 : 0; busyT = lerp(busyT, busy, 1 - Math.exp(-dt * 10)); let turn = blade ? body.chest ?? CHEST[style] ?? -0.2 : a ? base[0] * (1 - busyT * 0.35) : 0;
        /* The chest goes with a swing. */
        if (blade) { act.step(dt); turn += clamp((now[0] - MOVES.restOf(held)[0]) * 2.2, -0.6, 0.6); }
        chest = lerp(chest, turn, 1 - Math.exp(-dt * (blade && act.c ? 30 : 12)));
        const lean = -S.tilt * 0.7 + pit * 0.3 - drop * 0.045 + sl * 0.78; m2.makeRotationFromEuler(e1.set(lean, Math.sin(ph) * 0.06 * move + chest, 0)).setPosition(0, (hy + 0.9) * U, 0); set(B.torso, m2);
        const up = m2.clone(); flat.makeRotationFromEuler(e1.set(lean, 0, 0)).setPosition(0, (hy + 0.9) * U, 0); a1.set(0, 4.75 * U, 0).applyMatrix4(up); set(B.head, m1.makeRotationFromEuler(e1.set(pit * 0.85, blade ? 0 : chest * 0.12, 0)).setPosition(a1));
        /* legs */
        for (const [i, side] of [[B.thighR, 1], [B.thighL, -1]]) {
          const c = ph + (side > 0 ? 0 : Math.PI), st = Math.cos(c) * 2.9 * move, lift = Math.max(0, Math.sin(c)) * 1.7 * move, f = sp > 0.1 ? s.vf / sp : 0, r = sp > 0.1 ? s.vs / sp : 0;
          hipR.set(side * 0.95 * U, (hy - 0.35) * U, 0); foot.set((side * (1.05 + drop * 0.1) + st * r * 0.8) * U, (0.98 + (s.ground ? lift : 1.6 + side * 0.7)) * U, (-st * f + (s.ground ? 0 : side * 1.1) - (drop - S.low) * 0.25 * side - (body.feet || 0) * 0.5 * side * (1 - move) * (1 - sl)) * U); if (sl > 0.01) { t1.set(side * 1.15 * U, (side > 0 ? 1.7 : 1.05) * U, (side > 0 ? -6.6 : -2.6) * U); foot.lerp(t1, sl); }
          joint(knee, hipR, foot, LIMB.thigh * U, LIMB.shin * U, fwd); set(i, limb(m1, hipR, knee, fwd)); set(i + 1, limb(m1, knee, foot, fwd));
        }
        /* the weapon, then hands that reach for it */
        G.makeRotationFromEuler(e1.set(pit * 0.7, 0, 0)); sh.set(0, 3.75 * U, 0).applyMatrix4(flat); const low = 1 - smooth(clamp(S.up / 0.3));
        if (held) {
          rig.belt.set(-1.7 * U, -4.2 * U, -1.5 * U).add(sh).applyMatrix4(m1.copy(gunM).invert());
          const r = rig.step(held, { load: busy && !blade ? s.load : -1, empty: s.empty, missing: s.missing, since: S.since, ammo: s.ammo ?? 1, trigger: 1, spin: S.spin });
          if (blade) { const down = own && own.draw ? 0 : low; swung(now, hand); MOVES.stance(now, t1, q1); hand.y -= down * 0.2; q1.premultiply(q2.setFromEuler(e1.set(-down * 0.8 + pit * 0.75, 0, 0))); hand.applyMatrix4(G).add(sh); hand.y += breathe * 0.02; }
          else {
            const g = r.g, k = 0.75; let [, x, y, z, rx, ry, rz] = base; if (style === 'tube') y = 1.7 - held.muzzle.y * 11.8; if (style === 'long') z = -Math.min(3.1, 0.7 + held.back * 9); if (held.w.stance === 'hip' && a.level) { y = -2.0; z = -2.2; }
            x += g[0] * k - busyT * 0.4; y += g[1] * k * 0.7 - low * 2.6; z += g[2] * k * 0.6 + S.kick * (a.type === 'pistol' ? 1 : 0.7); hand.set(x * U, y * U + breathe * 0.02, z * U).applyMatrix4(G).add(sh); q1.setFromEuler(e1.set(rx + g[3] - low * 0.9 + pit + S.kick * (style === 'pistol' ? 0.14 : 0.05), ry + g[4], rz + g[5]));
          }
          gunM.compose(hand, q1, BIG); gun.matrix.multiplyMatrices(W, gunM); gun.matrixWorldNeedsUpdate = true;
          /* A blade that spins, flies or folds. */
          if (blade && (act.turn || act.flip || act.toss)) { spin.makeRotationX(act.loose(t1)).setPosition(t1); gun.matrix.multiply(spin); gun.matrix.elements[13] += act.toss; }
          let bits = false; if (blade) for (const k in act.X) { bits = true; if (r.parts[k]) r.parts[k].copy(held.move[k](act.X[k])); }
          const show = !!r.prop || bits || s.load >= 0 && !blade || !!(held.parts.spin && s.spin > 0) || !!(held.parts.shot && (s.ammo ?? 1) <= 0); loose(show && !S.far); gun.visible = !(a.model === 'boomerang' && (s.ammo ?? 1) <= 0 && !(r.X.fly > 0.9));
          if (split) { parts.matrix.copy(gun.matrix); parts.matrixWorldNeedsUpdate = true; for (const m of parts.children) if (m !== prop) { const k = m.userData.k; m.visible = r.shown[k]; m.matrix.copy(r.parts[k]); } prop.visible = !!r.prop; if (r.prop) { prop.geometry = MOVES.prop(r.prop.key); prop.matrix.copy(r.prop.m); } }
        }
        /* The left hand may be busy with something else. */
        const using = !!s.shield || (S.use && S.useT < 0.55), t = clamp(S.useT / 0.55); off.visible = false;
        for (const side of [1, -1]) {
          const h = held && (side > 0 ? rig.R : rig.two && !using ? rig.L : null), i = side > 0 ? B.armR : B.armL, hb = side > 0 ? B.handR : B.handL; a1.set(side * 2.15 * U, 3.7 * U, 0).applyMatrix4(up); let q = null;
          if (h) { Rig.grip(b1, h, side).applyMatrix4(gunM); q = q1.setFromRotationMatrix(m1.extractRotation(gunM)).multiply(h.q); }
          else if (side < 0 && using) {
            /* Hold it out in front, or throw it. */
            const thrown = !s.shield && ['frag', 'smoke', 'charge'].includes(S.use), w = Math.sin(t * Math.PI), u = smooth(t); b1.set((s.shield ? -0.5 : -1.0) * U, (s.shield ? -0.6 : thrown ? 1.6 - u * 3.8 : -0.6 + w * 0.5) * U, (s.shield ? -3.2 : thrown ? -3.4 - w * 1.4 : -4) * U).applyMatrix4(G).add(sh); const g = S.gadget;
            if (g) { off.visible = !(thrown && t > 0.14); let L = mirrored.get(g); if (!L) { const R = g.F.R; mirrored.set(g, L = MOVES.frame(-1, R.o, R.y, V(-R.n.x, R.n.y, R.n.z), { ...R.s, index: 'wrap' })); } q1.setFromEuler(e1.set(pit * 0.9, 0.15, 0)); const s1 = s.shield ? 1.3 : 0.8; m1.compose(t1.copy(L.o).multiplyScalar(-s1).applyQuaternion(q1).add(b1), q1, SC1.setScalar(s1)); if (s.shield) m1.multiply(m2.makeTranslation(0, 0, -0.07)); off.matrix.multiplyMatrices(W, m1); off.matrixWorldNeedsUpdate = true; q = q1.multiply(L.q); }
          }
          else if (blade && side < 0) { const l = body.left || GUARD; b1.set((l[0] + act.L[0] * 10) * U, (l[1] + act.L[1] * 10 + Math.sin(ph) * 0.3 * move) * U, (l[2] + act.L[2] * 10 + Math.cos(ph) * 0.4 * move) * U).add(sh); }
          else b1.set(side * 2.55 * U, (-4.9 + Math.sin(ph) * 0.6 * move) * U, (-0.7 + side * Math.cos(ph) * 1.3 * move) * U).add(sh);
          /* The arm ends in the heel of the hand; the hand closes round the handle. */
          if (q) { palm.set(-side * (Hands.PALM + 0.15), 0, Hands.HZ).multiplyScalar(FIST * U).applyQuaternion(q); palm.subVectors(b1, palm); q2.copy(q); b1.set(0, 0, 0.36 * FIST * U).applyQuaternion(q).add(palm); t1.copy(b1); }
          if (blade && side < 0 && rig.two) down.set(-1.5, -0.7, -0.5); else down.set(side * (style === 'long' && !blade ? 0.95 : 0.7), -1, 0.35); joint(knee, a1, b1, LIMB.arm * U, LIMB.fore * U, down); set(i, limb(m1, a1, knee, fwd)); limb(m1, knee, b1, fwd); set(i + 1, m1);
          if (q) { palm.add(b1).sub(t1); set(hb, m1.compose(palm, q2, one)); } else { set(hb, m1.multiply(DANGLE)); }
        }
        root.visible = true;
      }
    };
    if (o.outfit) S.wear(o.outfit);
    return S;
  };

  /* ---------- a match on screen ---------- */
  const view = (match, o = {}) => {
    const R = K.R, map = match.map, S = new T.Scene(), H = new T.Scene(), paper = new T.Color(map.paper), lite = !!o.lite;
    S.background = paper; S.fog = new T.Fog(paper, 34, 150);
    const FAR = lite ? 9 : 14, seenBy = new T.Frustum(), eyeM = new T.Matrix4(), orb = new T.Sphere(V(), 1.5);
    const lights = (s, k) => { s.environment = K.env; s.environmentIntensity = 0.5 * k; const h = new T.HemisphereLight(0xffffff, map.colors.floor, 1.15 * k), d = new T.DirectionalLight(0xfff4e2, 2.5 * k); d.position.set(-22, 40, 17); s.add(h, d, d.target); return d; };
    const sun = lights(S, 1), sun2 = lights(H, 1); sun2.position.set(-2, 4, 3);
    sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1536 : 2048); const L = Math.hypot(map.size[0], map.size[1]) / 2 + 1; Object.assign(sun.shadow.camera, { left: -L, right: L, top: L * 0.86, bottom: -L * 0.86, near: 5, far: 95 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.4;
    const world = model(map); S.add(world, horizon(map)); { const g = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshBasicMaterial({ color: map.colors.far, toneMapped: false, fog: false })); g.rotation.x = -Math.PI / 2; g.position.y = -0.06; S.add(g); }
    const cam = new T.PerspectiveCamera(62, 1, 0.05, 260), hcam = new T.PerspectiveCamera(52, 1, 0.01, 8); S.add(cam); cam.rotation.order = 'YXZ';
    let time = 0, shake = 0;

    /* ---------- particles: paper chips, puffs, tracers, marks ---------- */
    const pool = (n, geo, mat) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); const z = new T.Matrix4().makeScale(0, 0, 0), c = new T.Color(1, 1, 1); for (let i = 0; i < n; i++) { m.setMatrixAt(i, z); m.setColorAt(i, c); } S.add(m); return { m, l: Array.from({ length: n }, () => ({ on: 0 })), k: 0, next() { this.k = (this.k + 1) % n; return this.k; } }; };
    const flatm = () => new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false });
    const chips = pool(lite ? 260 : 460, new T.PlaneGeometry(1, 1), flatm()), puffs = pool(lite ? 150 : 260, new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: 1, flatShading: true })), lines = pool(36, new T.BoxGeometry(1, 1, 1), flatm()), marks = pool(140, new T.CircleGeometry(1, 9), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    const col = new T.Color(), P = V(), Q = new T.Quaternion(), SC = V(), Mx = new T.Matrix4(), Z = V(0, 0, 1), rnd = (a, b) => a + Math.random() * (b - a);
    const chip = (x, y, z, c, n, pow, dir) => { for (let i = 0; i < n; i++) { const k = chips.next(), b = chips.l[k]; Object.assign(b, { on: 1, t: 0, d: rnd(0.5, 1.3), x, y, z, vx: rnd(-1, 1) * pow + (dir ? dir[0] * pow : 0), vy: rnd(0, 1.4) * pow + (dir ? dir[1] * pow : 0), vz: rnd(-1, 1) * pow + (dir ? dir[2] * pow : 0), s: rnd(0.025, 0.07), r: rnd(0, 6), w: rnd(-12, 12), f: 9 }); chips.m.setColorAt(k, col.set(Array.isArray(c) ? c[i % c.length] : c)); } chips.m.instanceColor.needsUpdate = true; };
    const puff = (x, y, z, c, q) => { const k = puffs.next(), b = puffs.l[k]; Object.assign(b, { on: 1, t: 0, d: 0.6, x, y, z, vx: 0, vy: 0.5, vz: 0, s0: 0.05, s1: 0.4, r: rnd(0, 6), hold: 0, ...q }); puffs.m.setColorAt(k, col.set(c)); puffs.m.instanceColor.needsUpdate = true; return b; };
    const line = (a, b, c, w = 0.012, d = 0.06, beam) => { const k = lines.next(); Object.assign(lines.l[k], { on: 1, t: 0, d, a: a.clone(), b: b.clone(), w, beam }); lines.m.setColorAt(k, col.set(c)); lines.m.instanceColor.needsUpdate = true; };
    const mark = (e, s) => { const k = marks.next(); Q.setFromUnitVectors(Z, P.set(e.nx, e.ny, e.nz)); Mx.compose(P.set(e.x + e.nx * 0.006, e.y + e.ny * 0.006, e.z + e.nz * 0.006), Q, SC.set(s, s, s)); marks.m.setMatrixAt(k, Mx); marks.m.setColorAt(k, col.set(colorOf(e.c)).multiplyScalar(0.42)); marks.m.instanceMatrix.needsUpdate = marks.m.instanceColor.needsUpdate = true; };
    const colorOf = c => map.colors[c] || c || '#ffffff', CONFETTI = ['#ffffff', '#ffd23f', '#17150f']; /* never red: this is a toy box */
    const stepParticles = dt => {
      let any = false; chips.l.forEach((b, i) => { if (!b.on) return; any = true; b.t += dt; b.vy -= b.f * dt; const f = Math.exp(-dt * 1.6); b.vx *= f; b.vz *= f; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.02) { b.y = 0.02; b.vy = 0; b.vx *= 0.8; b.vz *= 0.8; b.w = 0; } b.r += b.w * dt; if (b.t > b.d) b.on = 0; const s = b.on ? b.s * Math.min(1, (b.d - b.t) * 4) : 0; Mx.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(e1.set(b.r, b.r * 0.7, b.r * 0.3)), SC.set(s, s * 1.5, s)); chips.m.setMatrixAt(i, Mx); }); if (any) chips.m.instanceMatrix.needsUpdate = true;
      any = false; puffs.l.forEach((b, i) => { if (!b.on) return; any = true; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const f = Math.exp(-dt * 2.4); b.vx *= f; b.vy *= f; b.vz *= f; const k = b.t / b.d; if (k >= 1) b.on = 0; const g = b.hold ? Math.min(1, b.t * 3) * Math.min(1, (b.d - b.t) * 1.4) : k < 0.35 ? smooth(k / 0.35) : 1 - smooth((k - 0.35) / 0.65), s = b.on ? (b.hold ? b.s1 * g : lerp(b.s0, b.s1, g)) : 0; Mx.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(e1.set(b.r, b.r + b.t * 0.6, 0)), SC.set(s, s, s)); puffs.m.setMatrixAt(i, Mx); }); if (any) puffs.m.instanceMatrix.needsUpdate = true;
      any = false; lines.l.forEach((b, i) => { if (!b.on) return; any = true; b.t += dt; const k = b.t / b.d; if (k >= 1) b.on = 0; const len = b.a.distanceTo(b.b), L2 = b.beam ? len : Math.min(len, 5), c = b.beam ? len / 2 : lerp(L2 / 2, len - L2 / 2, clamp(k)); P.lerpVectors(b.a, b.b, len ? c / len : 0); Q.setFromUnitVectors(Z, SC.subVectors(b.b, b.a).normalize()); const w = b.on ? b.w * (b.beam ? 1 - k : 1) : 0; Mx.compose(P, Q, SC.set(w, w, b.on ? L2 : 0)); lines.m.setMatrixAt(i, Mx); }); if (any) lines.m.instanceMatrix.needsUpdate = true;
    };

    /* ---------- everyone else ---------- */
    const discG = new T.CircleGeometry(0.42, 20), discM = new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const actors = match.ps.map(p => { const s = soldier(p.color, { ghost: true }), outfit = p === match.me ? o.outfit || {} : p.kind === 'giant' ? WARDROBE.outfit(WARDROBE.SETS[Math.random() * WARDROBE.SETS.length | 0]) : WARDROBE.stranger(Math.random); s.root.visible = false; S.add(s.root); const disc = new T.Mesh(discG, discM); disc.rotation.x = -Math.PI / 2; S.add(disc); return { p, s, disc, outfit, at: new T.Matrix4(), bits: null, item: null, hit: 0 }; });
    const actorOf = p => actors[p.id];
    /* A toy that is hit topples over in one piece, lies there for a moment and shrinks away. The weapon flies off. */
    const topple = (a, dir) => {
      const { p, s } = a, w = match.world, base = m1.makeTranslation(p.x, p.y, p.z).invert(), rel = s.bones.map(b => base.clone().multiply(b.matrixWorld)), g = { p: V(), q: new T.Quaternion(), v: V(rnd(-1.4, 1.4), rnd(2.5, 4), rnd(-1.4, 1.4)), w: V(rnd(-8, 8), rnd(-5, 5), rnd(-8, 8)) }; s.gun.matrix.decompose(g.p, g.q, SC);
      let x = dir ? dir[0] : Math.sin(p.yaw), z = dir ? dir[2] : Math.cos(p.yaw), l = Math.hypot(x, z); if (l < 0.05) { x = Math.sin(p.yaw); z = Math.cos(p.yaw); l = 1; } x /= l; z /= l;
      const free = ([x, z]) => { let n = 0; for (const d of [0.5, 0.9, 1.3, 1.7]) { if (w.at(p.x + x * d, p.y + 0.12, p.z + z * d, 0.2, 0.3)) break; n++; } return n; }, way = [[x, z], [z, -x], [-z, x], [-x, -z]].reduce((m, d) => free(d) > free(m) ? d : m), hit = w.ray(p.x, p.y + 0.3, p.z, 0.0001, -1, 0.0001, 30);
      a.bits = { rel, gun: g, axis: V(way[1], 0, -way[0]), turn: 0.06, spin: 1.6, y: p.y, vy: p.ground ? 1.2 : 0, floor: hit ? p.y + 0.3 - hit.t : p.y, x: p.x, z: p.z }; a.dead = 0;
    };
    const FLAT = Math.PI / 2, MIDDLE = 0.9;
    const stepBits = (a, dt) => {
      const b = a.bits, g = b.gun; a.dead += dt; const k = Math.max(1e-3, 1 - smooth(clamp((a.dead - 2.3) / 0.6)));
      b.vy -= 15 * dt; b.y += b.vy * dt; if (b.y < b.floor) { b.y = b.floor; b.vy = 0; } b.spin += Math.sin(b.turn) * 13 * dt; b.turn += b.spin * dt; if (b.turn > FLAT) { b.turn = FLAT; b.spin = b.spin > 1 ? -b.spin * 0.24 : 0; }
      m1.makeRotationAxis(b.axis, b.turn).setPosition(b.x, b.y + Math.sin(b.turn) * 0.15 * k, b.z); m1.multiply(m2.makeTranslation(0, MIDDLE * (1 - k), 0)).scale(SC.setScalar(k)); b.rel.forEach((r, i) => a.s.bones[i].matrixWorld.multiplyMatrices(m1, r));
      g.v.y -= 15 * dt; const ox = g.p.x, oz = g.p.z; g.p.addScaledVector(g.v, dt); if (g.p.y < b.floor + 0.06) { g.p.y = b.floor + 0.06; g.v.y = g.v.y < -1.2 ? g.v.y * -0.36 : 0; g.v.x *= 0.72; g.v.z *= 0.72; g.w.multiplyScalar(0.6); } if (match.world.at(g.p.x, g.p.y, g.p.z, 0.05, 0.1)) { g.p.x = ox; g.p.z = oz; g.v.x *= -0.4; g.v.z *= -0.4; } const w = g.w.length(); if (w > 0.01) g.q.premultiply(Q.setFromAxisAngle(SC.copy(g.w).divideScalar(w), w * dt)); a.s.gun.matrix.compose(g.p, g.q, SC.setScalar(k)); a.s.gun.matrixWorldNeedsUpdate = true;
    };
    /* What the hands are doing: loading starts with what was in the weapon. */
    const busy = (a, p, g) => { const load = p.load > 0 && g.a.reload ? 1 - p.load / g.a.reload : -1; if (load < 0 || !a.was) { a.empty = g.ammo <= 0; a.missing = Math.max(1, (g.a.mag || 1) - g.ammo); } a.was = load >= 0; return { load, empty: a.empty, missing: a.missing, ammo: g.a.mag ? g.ammo : 1, spin: p.spin || 0, shield: p.shieldT > 0 && a.s.gadget }; };
    const stepActor = (a, dt) => {
      const { p, s } = a, own = p === match.me; s.flash(a.hit > 0 ? a.hit * 3.2 : 0); a.hit = Math.max(0, a.hit - dt); a.disc.visible = !p.dead && !(own && !o.free);
      if (p.dead) { if (a.bits) { if (!s.mesh.visible) s.detail(s.far); stepBits(a, dt); s.root.visible = a.dead < 2.9; } else s.root.visible = false; s.ghost.visible = false; return; }
      a.bits = null; const g = match.gun(p); if (a.item !== g.item) { a.item = g.item; s.carry(g.item); }
      if (own && !o.free) { s.root.visible = false; if (!a.pre) return; }
      const k = p.size, d = Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z) / k; orb.center.set(p.x, p.y + 0.95 * k, p.z); orb.radius = 1.5 * k; const seen = seenBy.intersectsSphere(orb); s.detail(!seen && d > 3 || d > (s.far ? FAR - 1.5 : FAR), seen); s.tint(p.rage > 0 && Math.sin(time * 14) > 0 ? '#ffd23f' : p.color);
      const c = Math.cos(p.yaw), n = Math.sin(p.yaw); a.lift = (a.lift || 0); m1.makeRotationY(p.yaw).scale(SC.setScalar(k)).setPosition(p.x, p.y - (p.lift || 0), p.z); a.at.copy(m1); a.disc.scale.setScalar(k);
      s.pose(a.at, { pitch: p.pitch, vf: -(p.vx * n + p.vz * c) / k, vs: (p.vx * c - p.vz * n) / k, slide: p.slideT > 0, h: p.h, ground: p.ground, dt, time: time + p.id, ...busy(a, p, g) }); if (own && !o.free) s.root.visible = false;
      a.disc.position.set(p.x, p.y + 0.02, p.z); const m = p.mark > 0 && match.me && p.team !== match.me.team; s.ghost.visible = m; if (m) s.ghost.material.color.set(p.color);
    };

    /* ---------- the weapon in your hands: first.js ---------- */
    const mine = match.me ? First.create(K, { outfit: o.outfit, calm: o.calm, cue: o.cue, own: item => K.materials(FIN[SKINS[item.s].finish], item.w, item.p, !match.ladder && !lite) }) : null, anim = mine ? mine.anim : { land: 0 }; if (mine) H.add(mine.root);

    /* ---------- things in the air and on the floor ---------- */
    const flying = new Map(), glowM = c => new T.MeshBasicMaterial({ color: c, toneMapped: false });
    const shapes = { ray: [new T.CapsuleGeometry(0.05, 0.4, 3, 8).rotateX(Math.PI / 2), glowM('#fff27a')], plasma: [new T.IcosahedronGeometry(0.1, 1), glowM('#8dfcff')], water: [new T.IcosahedronGeometry(0.075, 1), glowM('#5cc4ff')], pellet: [new T.IcosahedronGeometry(0.055, 1), new T.MeshStandardMaterial({ color: '#2b2e37' })], ball: [new T.IcosahedronGeometry(0.16, 2), new T.MeshStandardMaterial({ color: '#24262c', roughness: 0.4, metalness: 0.4 })], shell: [new T.IcosahedronGeometry(0.085, 1), new T.MeshStandardMaterial({ color: '#4a5a34' })], bolt: [new T.CylinderGeometry(0.014, 0.014, 0.8, 6).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: '#d8dbe0', metalness: 0.6, roughness: 0.3 })], rocket: [new T.ConeGeometry(0.075, 0.42, 10).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#d5402b' })] };
    const stepShots = dt => {
      for (const s of match.shots) { let m = flying.get(s.id); if (!m) { const c = shapes[s.type]; if (c) m = new T.Mesh(c[0], c[1]); else { const it = s.g.item, r = raw(SKINS[it.s].cat); m = new T.Mesh(r.geo, K.materials(FIN[SKINS[it.s].finish])); if (s.type !== 'boomerang') m.scale.setScalar(0.8); } m.castShadow = true; flying.set(s.id, m); S.add(m); } m.userData.live = time; m.position.set(s.x, s.y, s.z); if (s.type === 'frag' || s.type === 'smoke') m.rotation.set(s.spin * 7, s.spin * 5, 0); else if (s.type === 'boomerang') m.rotation.set(Math.PI / 2, 0, s.spin * 26); else m.lookAt(s.x - s.vx, s.y - s.vy, s.z - s.vz); if (s.type === 'rocket') puff(s.x, s.y, s.z, Math.random() < 0.3 ? '#ffb74a' : '#ffffff', { d: 0.5, s1: 0.16, vy: 0.2 }); }
      for (const s of match.mines) { let m = flying.get('m' + s.id); if (!m) { const it = s.w.item; m = new T.Mesh(raw(SKINS[it.s].cat).geo, K.materials(FIN[SKINS[it.s].finish])); m.rotation.x = -Math.PI / 2; m.castShadow = true; flying.set('m' + s.id, m); S.add(m); } m.userData.live = time; m.position.set(s.x, s.y + 0.08, s.z); }
      stepGoods(dt);
      for (const [id, m] of flying) if (m.userData.live !== time) { S.remove(m); flying.delete(id); }
    };

    /* ---------- what the mode and the map put on the floor ---------- */
    const beamG = new T.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), glow = (c, a) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: a, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
    const goods = match.items.map(i => { const g = meshOf(Scenery.pickup(i.k), surface('plain')); g.matrixAutoUpdate = true; g.receiveShadow = false; const f = new T.Mesh(new T.RingGeometry(0.42, 0.55, 24), glow(i.k === 'health' ? '#23a866' : '#3f74e8', 0.75)); f.rotation.x = -Math.PI / 2; f.position.set(i.x, i.y + 0.035, i.z); S.add(g, f); return { i, g, f, k: 0 }; });
    const LOOT = { armor: '#3f74e8', rage: '#ffb01f', fast: '#28b7a5', coins: '#ffcb3d', scan: '#b05ce0', rain: '#f07a2a' }, falls = new Map();
    const crateUp = (ci, s) => { const m = K.crate(ci), g = new T.Group(); m.scale.setScalar(s); g.add(m); return g; };
    const bands = []; const band = (r, h, c, x, y, z) => { const m = new T.Mesh(beamG, glow(c, 0.34)); m.scale.set(r, h, r); const f = new T.Mesh(new T.RingGeometry(r - 0.14, r, 56), glow(c, 0.9)); f.rotation.x = -Math.PI / 2; const b = { m, f, at(x, y, z) { m.position.set(x, y + 0.03, z); f.position.set(x, y + 0.045, z); }, tint(c) { m.material.color.set(c); f.material.color.set(c); } }; b.at(x, y, z); S.add(m, f); bands.push(b); return b; };
    const zone = match.ring && band(match.ring.r, 0.55, '#ffffff', match.ring.x, match.ring.y, match.ring.z), prize = match.crate && crateUp(match.crate.ci, 0.62); if (prize) { S.add(prize); for (const t of [0, 1]) { const h = match.home(t); band(2.4, 0.3, MATCH.COLORS.team[t], h.x, h.y, h.z); } }
    const back = new T.Matrix4(), ray2 = new T.Mesh(beamG, glow('#ffffff', 0.22)); if (prize) S.add(ray2);
    const stepGoods = dt => {
      for (const q of goods) { const on = q.i.t <= 0; q.k = lerp(q.k, on ? 1 : 0, 1 - Math.exp(-dt * 9)); q.g.visible = q.k > 0.02; q.g.position.set(q.i.x, q.i.y + 0.62 + Math.sin(time * 2.4 + q.i.id) * 0.06, q.i.z); q.g.rotation.y = time * 1.5 + q.i.id; q.g.scale.setScalar(q.k); q.f.material.opacity = 0.2 + 0.55 * q.k; }
      for (const d of match.drops) {
        let f = falls.get(d.id); if (!f) { const g = crateUp((d.id * 7) % CATALOG.CRATES.length, 0.5), c = meshOf(Scenery.chute(LOOT[d.k]), surface('plain')); c.matrixAutoUpdate = true; c.material = surface('plain').clone(); c.material.side = T.DoubleSide; const b = new T.Mesh(beamG, glow(LOOT[d.k], 0.3)); b.scale.set(0.5, 30, 0.5); b.position.set(d.x, d.y, d.z); g.add(c); S.add(g, b); falls.set(d.id, f = { g, c, b, t: 0 }); }
        f.live = time; f.g.position.set(d.x + Math.sin(time * 1.1) * 0.25 * Math.min(1, d.up), d.y + d.up, d.z); f.g.rotation.set(Math.sin(time * 1.3) * 0.07 * Math.min(1, d.up), time * 0.4, 0); if (d.down) f.t += dt; const k = Math.max(0.001, 1 - f.t * 1.6); f.c.scale.set(1 + f.t * 0.7, k, 1 + f.t * 0.7); f.c.visible = k > 0.01; f.b.material.opacity = 0.22 + Math.sin(time * 5) * 0.08; if (d.life < 6) f.g.visible = d.life % 0.5 > 0.2;
      }
      for (const [id, f] of falls) if (f.live !== time) { S.remove(f.g, f.b); f.c.geometry.dispose(); f.c.material.dispose(); f.b.material.dispose(); falls.delete(id); }
      if (zone) { const Z = match.ring, c = Z.both ? '#ffd23f' : Z.who < 0 ? '#ffffff' : MATCH.COLORS.team[Z.who]; zone.at(Z.x, Z.y, Z.z); zone.tint(c); zone.m.scale.y = 0.55 + Math.sin(time * 4) * 0.08; zone.m.material.opacity = Z.who < 0 ? 0.28 : 0.42; }
      if (prize) {
        const C = match.crate, p = C.by; prize.visible = !(C.wait > 0) && !(p && p === match.me && !o.free); ray2.visible = !p && prize.visible; ray2.position.set(C.x, C.y, C.z); ray2.scale.set(0.8, 24, 0.8); ray2.material.opacity = 0.18 + Math.sin(time * 4) * 0.06;
        if (p && !p.dead) { back.multiplyMatrices(actorOf(p).s.bones[B.torso].matrixWorld, m1.makeTranslation(0, 0.02, 0.46)); back.decompose(prize.position, prize.quaternion, SC); prize.children[0].scale.setScalar(0.46); } else { prize.position.set(C.x, C.y + (C.home ? 0.28 + Math.sin(time * 2) * 0.08 : 0), C.z); prize.quaternion.setFromAxisAngle(Q2.set(0, 1, 0), time * 0.8); prize.children[0].scale.setScalar(0.62); }
      }
      /* Lava spits now and then. */
      if (map.lava && !o.calm && (heatT -= dt) <= 0) { heatT = lite ? 0.24 : 0.11; const l = map.lava[Math.random() * map.lava.length | 0], x = rnd(l[0], l[2]), z = rnd(l[1], l[3]); if (!match.world.at(x, 0.05, z, 0.1, 0.4)) puff(x, 0.05, z, ['#ffb52e', '#ff8a24', '#ffe27a'][Math.random() * 3 | 0], { d: rnd(0.5, 0.9), s0: 0.05, s1: rnd(0.08, 0.17), vy: rnd(1, 2.4) }); }
      for (const p of match.ps) if (!p.dead) { const mine = p === match.me && !o.free; if (p.slideT > 0 && Math.random() < 0.6) puff(p.x + rnd(-0.2, 0.2), p.y + 0.05, p.z + rnd(-0.2, 0.2), '#ffffff', { d: 0.45, s1: rnd(0.1, 0.2), vy: 0.5 }); if (p.fast > 0 && !mine && Math.random() < 0.3) puff(p.x, p.y + rnd(0.3, 1.4), p.z, LOOT.fast, { d: 0.4, s1: 0.12, vy: 0 }); if (p.rage > 0 && !mine && Math.random() < 0.35) puff(p.x + rnd(-0.3, 0.3), p.y + rnd(0.4, 1.6), p.z + rnd(-0.3, 0.3), LOOT.rage, { d: 0.5, s1: 0.11, vy: 1.4 }); }
      flow(time);
    };
    let heatT = 0; const Q2 = V();
    const burst = (x, y, z, c, n, r, vy) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; puff(x + Math.cos(a) * r * 0.4, y + 0.06, z + Math.sin(a) * r * 0.4, Array.isArray(c) ? c[i % c.length] : c, { d: 0.55, s0: 0.05, s1: 0.2, vx: Math.cos(a) * r * 2, vz: Math.sin(a) * r * 2, vy }); } };

    /* ---------- events ---------- */
    const tip = p => { const a = actorOf(p), r = a.s.held || raw(SKINS[match.gun(p).item.s].cat); if (p === match.me && !o.free && mine.held.o) { const v = mine.muzzle(V()); const f = Math.tan(cam.fov * Math.PI / 360) / Math.tan(hcam.fov * Math.PI / 360); v.x *= f; v.y *= f; return v.applyMatrix4(cam.matrixWorld); } return r.muzzle.clone().applyMatrix4(a.s.gun.matrix); };
    const on = {
      spawn: ({ p }) => { actorOf(p).bits = null; actorOf(p).item = null; actorOf(p).s.far = null; actorOf(p).s.detail(false); if (p !== match.me) for (let i = 0; i < 5; i++) puff(p.x + rnd(-0.3, 0.3), p.y + 0.2, p.z + rnd(-0.3, 0.3), '#ffffff', { s1: 0.3, vy: 1.4 }); },
      fire: ({ p, a }) => {
        actorOf(p).s.fire(); if (p === match.me && mine.held.o) mine.fire(a);
        if (a.act === 'gun' && !a.quiet) { if (p !== match.me || o.free) { const t = tip(p); puff(t.x, t.y, t.z, '#fff0b0', { d: 0.07, s0: 0.05, s1: a.type === 'shotgun' ? 0.24 : 0.15, vy: 0 }); } }
        if (a.act === 'flame') { const t = tip(p), c = Math.cos(p.pitch), d = [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c]; for (let i = 0; i < 2; i++) puff(t.x, t.y, t.z, ['#ff8a1f', '#ffd23d', '#ff5a2a'][Math.random() * 3 | 0], { d: 0.62, s0: 0.05, s1: rnd(0.3, 0.55), vx: d[0] * 19 + rnd(-1.6, 1.6), vy: d[1] * 19 + rnd(-0.6, 1.8), vz: d[2] * 19 + rnd(-1.6, 1.6) }); }
      },
      trace: e => { const a = tip(e.p); P.set(e.x, e.y, e.z); if (e.beam) line(a, P, '#8dfcff', 0.05, 0.35, true); else if (e.p !== match.me || Math.random() < 0.7) line(a, P, '#fff6d8', 0.014, clamp(a.distanceTo(P) / 260, 0.03, 0.12)); },
      wall: e => { if (e.blade && e.p === match.me) mine.bite(); const c = colorOf(e.c); chip(e.x, e.y, e.z, [c, '#ffffff', c], e.blade ? 8 : e.type === 'water' ? 5 : 5, 1.5, [e.nx, e.ny, e.nz]); if (e.type !== 'water') mark(e, e.blade ? 0.07 : rnd(0.028, 0.045)); if (!e.blade) puff(e.x + e.nx * 0.05, e.y + e.ny * 0.05, e.z + e.nz * 0.05, e.type === 'water' ? '#9adcff' : '#ffffff', { d: 0.3, s0: 0.02, s1: 0.11, vy: 0.3 }); },
      hit: e => { if (e.blade && e.p === match.me) mine.bite(); actorOf(e.q).hit = 0.12; chip(e.x, e.y, e.z, CONFETTI, e.fire ? 2 : e.head ? 16 : 8, e.head ? 2.6 : 1.8, e.d && [e.d[0] * 0.6, 0.3, e.d[2] * 0.6]); },
      block: ({ p }) => { shake = Math.max(shake, 0.12); },
      kill: e => { const a = actorOf(e.p); if (e.p === match.me && !o.free) { a.at.makeRotationY(e.p.yaw).setPosition(e.p.x, e.p.y, e.p.z); a.s.carry(match.gun(e.p).item); a.s.pose(a.at, { pitch: 0, vf: 0, vs: 0, h: e.p.h, ground: true, dt: 0.01 }); } a.s.root.visible = true; topple(a, e.dir); chip(e.p.x, e.p.y + 1, e.p.z, CONFETTI, lite ? 16 : 30, 3, e.dir && [e.dir[0], 0.6, e.dir[2]]); },
      blast: e => { const n = lite ? 12 : 22; for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(1, e.size * 2.2); puff(e.x, e.y + 0.2, e.z, ['#fff3c4', '#ffb74a', '#ff7a2f', '#ffffff'][i % 4], { d: rnd(0.45, 0.95), s0: 0.2, s1: rnd(0.4, 0.95) * e.size / 4.5, vx: Math.cos(a) * v, vy: rnd(0.5, 5), vz: Math.sin(a) * v }); } chip(e.x, e.y + 0.2, e.z, ['#17150f', '#ffb74a', '#ffffff'], lite ? 18 : 34, 5); const d = Math.hypot(cam.position.x - e.x, cam.position.y - e.y, cam.position.z - e.z); shake = Math.max(shake, clamp(1.3 - d / 16)); },
      smoke: e => { for (let i = 0; i < (lite ? 22 : 34); i++) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 2.9; puff(e.x + Math.cos(a) * r, e.y + rnd(0.3, 2.9), e.z + Math.sin(a) * r, ['#ffffff', '#f3efe6', '#e6e2d8'][i % 3], { d: rnd(8.2, 9), s1: rnd(0.8, 1.35), hold: 1, vy: 0.02 }); } },
      gear: ({ p, use, w }) => { actorOf(p).s.gear(use, w.item); if (p === match.me) mine.gear(use, w.item); if (use === 'heal') for (let i = 0; i < 8; i++) puff(p.x + rnd(-0.4, 0.4), p.y + rnd(0.2, 1.6), p.z + rnd(-0.4, 0.4), '#8ee6a2', { s1: 0.12, vy: 1.6 }); if (use === 'flash') { const t = V(p.x, match.eye(p), p.z); for (let i = 0; i < 5; i++) line(t, V(p.x - Math.sin(p.yaw + (i - 2) * 0.14) * 16, match.eye(p), p.z - Math.cos(p.yaw + (i - 2) * 0.14) * 16), '#ffffff', 0.12, 0.4, true); } },
      land: ({ p, v }) => { if (p === match.me) mine.land(clamp(v / 9)); if (v > 7) for (let i = 0; i < 4; i++) puff(p.x + rnd(-0.3, 0.3), p.y + 0.05, p.z + rnd(-0.3, 0.3), '#ffffff', { d: 0.4, s1: 0.16 }); },
      pad: ({ p, b }) => { burst(b.x, b.y, b.z, ['#ffd23f', '#ffffff'], lite ? 8 : 14, 1, 2.4); },
      burn: ({ p }) => { burst(p.x, 0.05, p.z, ['#ffb52e', '#ff8a24', '#ffe27a'], 10, 0.8, 3.4); if (p === match.me) shake = Math.max(shake, 0.5); },
      slide: ({ p }) => { if (p !== match.me || o.free) for (let i = 0; i < 4; i++) puff(p.x, p.y + 0.06, p.z, '#ffffff', { d: 0.5, s1: 0.2, vx: rnd(-1, 1), vz: rnd(-1, 1) }); },
      climb: ({ p }) => { chip(p.x - Math.sin(p.yaw) * 0.4, p.climb ? p.climb.to[1] : p.y + 1, p.z - Math.cos(p.yaw) * 0.4, ['#ffffff'], 5, 1); },
      quake: e => { burst(e.x, e.y, e.z, ['#ffffff', map.colors.floor], lite ? 20 : 34, 3.4, 1.4); chip(e.x, e.y + 0.1, e.z, [map.colors.floor, '#ffffff'], lite ? 14 : 26, 4); shake = Math.max(shake, clamp(1.6 - Math.hypot(cam.position.x - e.x, cam.position.z - e.z) / 14)); },
      item: ({ p, k, i }) => { burst(i.x, i.y + 0.5, i.z, [k === 'health' ? '#8ee6a2' : '#8db4ff', '#ffffff'], 8, 0.5, 1.2); },
      landed: ({ d }) => { burst(d.x, d.y, d.z, ['#ffffff', LOOT[d.k]], 14, 1.2, 1); chip(d.x, d.y + 0.2, d.z, [LOOT[d.k], '#ffffff'], 12, 2); },
      supply: ({ d }) => { chip(d.x, d.y + 0.5, d.z, [LOOT[d.k], '#ffffff', '#17150f'], lite ? 20 : 36, 3.6); burst(d.x, d.y + 0.3, d.z, LOOT[d.k], 10, 0.8, 2); },
      perk: ({ p, k }) => { if (p !== match.me || o.free) burst(p.x, p.y + 0.4, p.z, [LOOT[k], '#ffffff'], 10, 0.6, 2.4); },
      run: ({ p, team }) => { const h = match.home(team); chip(h.x, h.y + 0.6, h.z, [MATCH.COLORS.team[team], '#ffffff', '#ffd23f'], lite ? 40 : 80, 5.5); },
      giant: ({ p }) => { shake = Math.max(shake, 0.5); burst(p.x, p.y, p.z, '#ffffff', 20, 2.4, 2); }
    };

    let tip2 = 0; const spotOn = V(); const eyeOf = V(), look = V(), dead = { t: 0, x: 0, y: 0, z: 0 };
    const frame = (dt, evs) => {
      time += dt; const me = match.me;
      for (const p of match.ps) if (p.lift) { p.lift *= Math.exp(-dt * 13); if (Math.abs(p.lift) < 0.002) p.lift = 0; }
      /* camera */
      shake = o.calm ? 0 : shake * Math.exp(-dt * 6); const sx = shake * Math.sin(time * 71) * 0.03, sy = shake * Math.cos(time * 83) * 0.03;
      let fov = cam.aspect < 1 ? 78 : 62;
      if (o.free) o.free(cam, time); else if (me.dead) { dead.t += dt; const k = smooth(clamp(dead.t / 0.8)), b = me.killer && me.killer !== me && !me.killer.dead ? me.killer : null, fx = Math.sin(me.yaw), fz = Math.cos(me.yaw); let d = 3.2 * k; const h = 1.6 + k * 1.1, w = match.world.ray(me.x, me.y + h, me.z, fx, 0.0001, fz, d + 0.3); if (w) d = Math.max(0, w.t - 0.3); eyeOf.set(me.x + fx * d, me.y + h, me.z + fz * d); cam.position.copy(eyeOf); if (b) look.lerp(P.set(b.x, b.y + 1.2, b.z), 1 - Math.exp(-dt * 6)); else look.lerp(P.set(me.x, me.y + 0.5, me.z), 1 - Math.exp(-dt * 6)); cam.lookAt(look); }
      else { dead.t = 0; const land = anim.land * 0.09, C = me.climb, up = C ? Math.sin(Math.min(1, C.t / C.d) * Math.PI) : 0; tip2 = lerp(tip2, me.slideT > 0 ? 1 : 0, 1 - Math.exp(-dt * 10)); cam.position.set(me.x, match.eye(me) - (me.lift || 0) - land, me.z); cam.rotation.set(clamp(me.pitch + me.px - (o.calm ? 0 : up * 0.1), -1.55, 1.55) + sy, me.yaw + me.py + sx, sx * 0.6 + (o.calm ? 0 : tip2 * 0.055 + up * 0.04)); look.set(me.x - Math.sin(me.yaw) * 5, me.y + 1.5, me.z - Math.cos(me.yaw) * 5); const g = match.gun(me).a, t = Math.tan(fov * Math.PI / 360) * lerp(1, g.zoom || 1, smooth(me.ads)); fov = Math.atan(t) * 360 / Math.PI + (o.calm ? 0 : me.slideT > 0 ? 8 : me.fly > 0 ? 7 : me.fast > 0 && me.run ? 6 : me.run ? 3 : 0); }
      if (!o.free) { cam.fov = me.ads > 0 ? fov : lerp(cam.fov, fov, 1 - Math.exp(-dt * 12)); cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); seenBy.setFromProjectionMatrix(eyeM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      if (me && !me.dead && !o.free) mine.step(me, match.gun(me), dt, match.time, cam.aspect, o.dx, o.dy);
      for (const e of evs) if (on[e.e]) on[e.e](e);
      for (const a of actors) stepActor(a, dt);
      stepShots(dt); stepParticles(dt);
      if (o.slow && (o.beat = (o.beat || 0) + 1) % 3 === 0) sun.shadow.needsUpdate = true;
      R.autoClear = true; R.render(S, cam);
      if (me && !me.dead && !o.free && !match.over) { R.autoClear = false; R.shadowMap.autoUpdate = false; R.clearDepth(); R.render(H, hcam); R.shadowMap.autoUpdate = true; R.autoClear = true; }
    };
    return {
      cam, scene: S, frame, anim, actors, mine,
      size(w, h) { cam.aspect = hcam.aspect = w / h; hcam.fov = w < h ? 66 : 52; hcam.updateProjectionMatrix(); cam.updateProjectionMatrix(); },
      /* Where a point of the world is on the screen: x and y from 0 to 1, and z < 0 when it is behind you. */
      project(x, y, z, out) { spotOn.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); const d = -spotOn.z; spotOn.applyMatrix4(cam.projectionMatrix); out.x = (spotOn.x + 1) / 2; out.y = (1 - spotOn.y) / 2; out.z = d; return out; },
      inspect() { if (match.me && !match.me.dead && !(match.me.load > 0)) mine.inspect(); },
      delta(x, y) { o.dx = x; o.dy = y; },
      /* Hand the camera to fn(cam, time), and show your own figure too. */
      free(fn) { o.free = fn; },
      /* Weak machine: shadows every third frame. */
      ease(on) { sun.shadow.autoUpdate = !on; o.slow = on; },
      /* Upload and compile everything up front, a step at a time, so the match starts smoothly. */
      warm() {
        const l = actors.flatMap(a => [...Figure.steps(a.outfit), () => { a.s.wear(a.outfit); a.s.detail(true); a.s.detail(false); for (const m of a.s.mesh.material) if (m.map) R.initTexture(m.map); }]), seen = new Set(), add = it => { if (!it || seen.has(it.s)) return; seen.add(it.s); const s = SKINS[it.s]; l.push(() => { coarse(raw(s.cat).geo, FARG); const m = K.materials(FIN[s.finish]); if (m[0].map) R.initTexture(m[0].map); if (m[0].emissiveMap) R.initTexture(m[0].emissiveMap); }); };
        for (const it of match.stock) add(it); for (const p of match.ps) for (const g of p.guns) add(g.item); if (match.me && !match.ladder) for (const it of match.mine) l.push(() => { const s = SKINS[it.s]; raw(s.cat); K.drop(K.materials(FIN[s.finish], it.w, it.p, !lite)); });
        l.push(() => { for (const a of actors) { a.item = (match.gun(a.p) || match.gun(match.ps[0])).item; a.s.carry(a.item); a.s.pose(new T.Matrix4(), { pitch: 0, vf: 0, vs: 0, h: 1.75, ground: true, dt: 0.01 }); } }, () => R.compile(S, cam), () => { if (match.me) mine.step(match.me, match.gun(match.me), 0.01, 0, cam.aspect); R.compile(H, hcam); }); return l;
      },
      dispose() { if (mine) mine.dispose(); S.remove(world); sun.shadow.map && sun.shadow.map.dispose(); 
        /* Weapons and the map are kept for the next match; everything else goes. */
        const kept = MOVES.kept(), free = m => { if (m.isInstancedMesh) m.dispose(); if (m.isSkinnedMesh) { m.skeleton.dispose(); [m.material].flat().forEach(q => q.dispose()); } if (m.geometry && !kept.has(m.geometry)) m.geometry.dispose(); };
        S.traverse(free); H.traverse(free); for (const [g, m] of Object.values(shapes)) { g.dispose(); m.dispose(); } for (const a of actors) for (const g of [...(a.s.near || []), ...(a.s.away || [])]) g.dispose();
      }
    };
  };

  /* ---------- the lobby: a model of the map on the table, and the soldier you play ---------- */
  const lobby = () => {
    const group = new T.Group(), table = new T.Group(), base = new T.Mesh(new T.BoxGeometry(1, 0.16, 1), new T.MeshStandardMaterial({ roughness: 0.8 })), man = soldier('#3f74e8', { outfit: {} }), at = new T.Matrix4(), side = V();
    group.add(table, base, man.root); table.add(base); base.castShadow = base.receiveShadow = true; base.position.y = -0.08; let shown = null, turn = 0, held = 0, wide = true, drop = 0;
    return {
      group, paper: '#ffffff',
      set(map) { if (shown) table.remove(shown); shown = model(map); shown.position.set(0, 0.02, 0); table.add(shown); base.scale.set(map.size[0] + 3.4, 6, map.size[1] + 3.4); base.position.y = -0.54; base.material.color.set(map.colors.trim); this.paper = map.paper; table.scale.setScalar(7.6 / 52); drop = 1; },
      carry(item) { man.carry(item); }, wear(outfit) { man.wear(outfit); },
      grab(dx) { turn += dx * 0.008; held = 1.5; },
      layout(tall) { wide = !tall; },
      step(dt, time, pointer) {
        if (shown && shown.parent !== table) { shown.position.set(0, 0.02, 0); table.add(shown); }
        flow(time); held = Math.max(0, held - dt); if (!held) turn *= Math.exp(-dt * 0.8); drop *= Math.exp(-dt * 9);
        table.rotation.y = -0.42 + turn + Math.sin(time * 0.25) * 0.06 + pointer.x * 0.16; table.position.set(wide ? 0.35 : 0.3, 0.16 + drop * 0.5, -0.9);
        side.set(wide ? -3.5 : -2.4, 0, wide ? 2.0 : 2.7); at.makeRotationY(Math.PI + 0.62 + pointer.x * 0.35 + Math.sin(time * 0.5) * 0.05).scale(SC1.setScalar(wide ? 1.6 : 1.45)).setPosition(side);
        man.pose(at, { pitch: 0, vf: 0, vs: 0, h: 1.75, ground: true, dt, time });
      }
    };
  };

  return { init(k) { K = k; }, get kit() { return K; }, model, raw, soldier, view, lobby, B };
})();
