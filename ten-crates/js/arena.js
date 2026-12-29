/* Everything you see in a match: the map, the soldiers, the weapon in your hands and the effects.
   It draws with the renderer and the skin materials of stage.js. */
var Arena = (() => {
  const T = THREE, U = 0.1, { SKINS } = CATALOG, FIN = FINISHES.list;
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

  /* ---------- the horizon: paper cut-outs behind the walls ---------- */
  const cutouts = {
    port: r => { const l = [], X = x => l.push(x); for (let x = -90; x < 90;) { const k = r(); if (k < 0.4) { const h = 20 + r() * 8, w = 15 + r() * 5; X([[x, 0], [x + 1.4, 0], [x + 2.6, h], [x + 1, h]]); X([[x + w, 0], [x + w + 1.4, 0], [x + w + 0.4, h], [x + w - 1.2, h]]); X([[x - 9, h], [x + w + 7, h], [x + w + 7, h + 1.6], [x - 9, h + 1.6]]); X([[x + 1, h + 1.6], [x + 2.4, h + 1.6], [x + w * 0.55, h + 7], [x + w * 0.45, h + 7]]); X([[x - 5, h - 8], [x - 1, h - 8], [x - 1, h - 5], [x - 5, h - 5]]); X([[x - 3.2, h - 5], [x - 2.8, h - 5], [x - 2.8, h], [x - 3.2, h]]); x += w + 14; } else { const w = 7 + r() * 3, n = 2 + r() * 4 | 0; for (let i = 0; i < n; i++) X([[x + (i % 2) * 1.2, i * 3.6], [x + w + (i % 2) * 1.2, i * 3.6], [x + w + (i % 2) * 1.2, i * 3.6 + 3.3], [x + (i % 2) * 1.2, i * 3.6 + 3.3]]); x += w + 3; } } return l; },
    town: r => { const l = []; for (let x = -90; x < 90;) { const w = 7 + r() * 9, h = 10 + r() * 9, k = r(); if (k < 0.3) { const c = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; c.push([x + w / 2 + Math.cos(a) * w * 0.44, h + Math.sin(a) * w * 0.44]); } l.push([[x, 0], [x + w, 0], [x + w, h], [x, h]], c, [[x + w / 2 - 0.25, h + w * 0.4], [x + w / 2 + 0.25, h + w * 0.4], [x + w / 2 + 0.1, h + w * 0.44 + 3.4], [x + w / 2 - 0.1, h + w * 0.44 + 3.4]]); } else if (k < 0.6) l.push([[x, 0], [x + w, 0], [x + w, h], [x + w / 2, h + w * 0.34], [x, h]]); else if (k < 0.78) { const t = w * 0.4; l.push([[x, 0], [x + t, 0], [x + t, h + 9], [x, h + 9]], [[x - 0.8, h + 9], [x + t + 0.8, h + 9], [x + t / 2, h + 14]]); } else l.push([[x, 0], [x + w, 0], [x + w, h - 2], [x + w - 1.6, h - 2], [x + w - 1.6, h], [x + 1.6, h], [x + 1.6, h - 2], [x, h - 2]]); x += w + r() * 2; } return l; },
    toys: r => { const l = []; for (let x = -90; x < 90;) { const k = r(); if (k < 0.35) { const n = 2 + r() * 3 | 0, s = 6; for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) l.push([[x + j * (s + 0.4) + i * s * 0.53, i * (s + 0.4)], [x + j * (s + 0.4) + i * s * 0.53 + s, i * (s + 0.4)], [x + j * (s + 0.4) + i * s * 0.53 + s, i * (s + 0.4) + s], [x + j * (s + 0.4) + i * s * 0.53, i * (s + 0.4) + s]]); x += n * 6.4 + 3; } else if (k < 0.6) { const c = x + 5, h = 24; l.push([[c - 3, 3], [c + 3, 3], [c + 3.4, 14], [c + 2, h - 3], [c, h + 2], [c - 2, h - 3], [c - 3.4, 14]], [[c - 3, 3], [c - 3.3, 11], [c - 6.5, 0]], [[c + 3, 3], [c + 3.3, 11], [c + 6.5, 0]]); x += 15; } else if (k < 0.8) { const o = [], q = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * i / 16; o.push([x + 9 + Math.cos(a) * 9, 7 + Math.sin(a) * 9]); q.unshift([x + 9 + Math.cos(a) * 4.4, 7 + Math.sin(a) * 4.4]); } l.push([[x + 18, 0], ...o, [x, 0], [x + 4.6, 0], ...q, [x + 13.4, 0]]); x += 21; } else { const c = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; c.push([x + 7 + Math.cos(a) * 7, 7 + Math.sin(a) * 7]); } l.push(c); x += 16; } } return l; }
  };
  const horizon = map => {
    const g = new T.Group(), flat = c => new T.MeshBasicMaterial({ color: c, fog: false, side: T.DoubleSide, toneMapped: false });
    [[map.colors.farther, 74, 11, 1.25], [map.colors.far, 60, 5, 0.86]].forEach(([c, dist, seed, k]) => { for (let s = 0; s < 4; s++) { const geo = new T.ShapeGeometry(cutouts[map.sky](seeded(seed * 97 + s * 31)).map(p => new T.Shape(p.map(([x, y]) => new T.Vector2(x * k, y * k))))), m = new T.Mesh(geo, flat(c)); m.position.set(Math.sin(s * Math.PI / 2) * dist, 0, Math.cos(s * Math.PI / 2) * dist); m.rotation.y = s * Math.PI / 2 + Math.PI; g.add(m); } });
    const w = lettering(map.name.toUpperCase(), '#ffffff'), h = 15; for (const s of [0, 1]) { const m = new T.Mesh(new T.PlaneGeometry(h * w.k, h), new T.MeshBasicMaterial({ map: w.t, transparent: true, fog: false, toneMapped: false, depthWrite: false })); m.position.set(0, 21, s ? 67 : -67); m.rotation.y = s ? Math.PI : 0; g.add(m); }
    return g;
  };

  /* The whole map as a group. Built once per map, used by the match and by the little model in the lobby. */
  const models = new Map();
  const model = map => {
    let g = models.get(map.id); if (g) return g;
    g = new T.Group(); const by = new Map(), get = m => { let o = by.get(m); if (!o) by.set(m, o = bucket()); return o; }, r = seeded(17);
    for (const b of map.boxes) if (!b.prop) block(get(b.m), b, new T.Color(map.colors[b.c]).multiplyScalar(0.97 + r() * 0.06), b.y0 <= 0);
    const f = get('floor'), [W, D] = map.size, c = new T.Color(map.colors.floor), cc = [c.r, c.g, c.b]; quad(f, [[-W / 2, 0, -D / 2], [W / 2, 0, -D / 2], [W / 2, 0, D / 2], [-W / 2, 0, D / 2]], [0, 1, 0], [cc, cc, cc, cc], v => [v[0] / TILE, v[2] / TILE]);
    for (const [m, o] of by) g.add(meshOf(o, surface(m)));
    /* Contact shadows where blocks meet the floor. */
    const p = [], a = [], q = (x0, z0, x1, z1, w) => { const y = 0.012, i = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], o = [[x0 - w, z0 - w], [x1 + w, z0 - w], [x1 + w, z1 + w], [x0 - w, z1 + w]]; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; for (const [v, al] of [[i[k], 0.3], [i[n], 0.3], [o[n], 0], [i[k], 0.3], [o[n], 0], [o[k], 0]]) { p.push(v[0], y, v[1]); a.push(0, 0, 0, al); } } };
    for (const b of map.boxes) if (b.y0 <= 0) q(b.x0, b.z0, b.x1, b.z1, Math.min(0.5, (b.y1 - b.y0) * 0.35));
    const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute(p, 3)); ag.setAttribute('color', new T.Float32BufferAttribute(a, 4)); const am = new T.Mesh(ag, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); am.renderOrder = 1; g.add(am);
    for (const s of map.signs) { const w = lettering(s.text, map.colors[s.c] || '#ffffff'), m = new T.Mesh(new T.PlaneGeometry(s.h * w.k, s.h), new T.MeshStandardMaterial({ map: w.t, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false })); m.position.set(s.x, s.y, s.z); m.rotation.y = s.turn * Math.PI / 2; m.receiveShadow = true; g.add(m); }
    for (const c of map.crates) { const m = K.crate(c.ci); m.position.set(c.x, c.y, c.z); m.rotation.y = c.turn * Math.PI / 2; m.scale.setScalar(c.s); g.add(m); }
    models.set(map.id, g); return g;
  };

  /* ---------- weapons in hand: grip at the origin, barrel along -z, metres ---------- */
  const raws = new Map();
  const raw = cat => {
    let o = raws.get(cat); if (o) return o;
    const a = ARSENAL.list[cat], m = new Kit.Model(); MODELS[a.model](m); const g = m.bake(), h = a.hold || m.hold || (a.act === 'gear' ? [0, 0] : [0, -0.6]), P = g.attributes.position, stand = a.stand || (a.act === 'gear' && a.model !== 'flashlight' && a.model !== 'binoculars');
    let far = -99, top = -99, low = 99; for (let i = 0; i < P.count; i++) far = Math.max(far, P.getX(i));
    const pistol = a.slot === 'sidearm', sx = a.sup ? a.sup[0] : pistol ? h[0] + 0.1 : Math.min(far - 0.9, h[0] + 2.9);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = Math.abs(P.getZ(i)); if (x > h[0] - 0.6 && x < h[0] + 3.2 && z < 0.2) top = Math.max(top, y); }
    /* Underside where the left hand goes: cut the model at that x. */
    for (let i = 0; i < P.count; i += 3) for (let k = 0; k < 3; k++) { const a = i + k, b = i + (k + 1) % 3, x0 = P.getX(a), x1 = P.getX(b); if ((x0 - sx) * (x1 - sx) > 0) continue; const t = x1 === x0 ? 0 : (sx - x0) / (x1 - x0); if (Math.abs(P.getZ(a) + (P.getZ(b) - P.getZ(a)) * t) < 0.4) low = Math.min(low, P.getY(a) + (P.getY(b) - P.getY(a)) * t); }
    if (low > 50) low = h[1];
    /* A sight you can look through: aim along the middle of its glass. */
    let lo = 99, hi = -99; const lens = g.groups.find(q => q.materialIndex === 5); if (lens) for (let i = lens.start; i < lens.start + lens.count; i++) if (P.getY(i) > top - 0.95 && P.getY(i) > 0) { lo = Math.min(lo, P.getY(i)); hi = Math.max(hi, P.getY(i)); }
    const sight = !a.scope && hi - lo > 0.12 && hi - lo < 0.9 ? (lo + hi) / 2 : null;
    const sy = a.sup ? a.sup[1] : pistol ? h[1] - 0.16 : low - 0.1; g.translate(-h[0], -h[1], 0); if (a.flip) g.rotateY(Math.PI); if (!stand) g.rotateY(Math.PI / 2); g.scale(U, U, U); g.computeBoundingSphere(); g.computeBoundingBox();
    const k = a.flip ? -1 : 1;
    o = { geo: g, a, stand, muzzle: stand ? V(0, 0.15, 0) : V(0, a.act === 'melee' ? 0 : -h[1] * U, -(far - h[0]) * U), top: (top - h[1]) * U, sight: sight == null ? null : (sight - h[1]) * U, sup: a.sup || pistol || a.slot === 'primary' ? V(pistol && !a.sup ? -0.028 : 0, (sy - h[1]) * U, -(sx - h[0]) * U * k) : null };
    raws.set(cat, o); return o;
  };

  /* ---------- soldiers: chunky toy figures, one skinned mesh each ---------- */
  const BIG = V(1.18, 1.18, 1.18); /* a touch oversized, so the skins read from afar */
  const B = { pelvis: 0, torso: 1, head: 2, armR: 3, foreR: 4, armL: 5, foreL: 6, thighR: 7, shinR: 8, thighL: 9, shinL: 10 }, BN = 11;
  const LIMB = { arm: 2.7, fore: 2.7, thigh: 3.8, shin: 3.7 };
  /* One figure for everybody: a bare vinyl toy. One rounded block for a body, tubes with ring joints for limbs, mittens for hands.
     Nothing worn, and nothing but a face for detail. */
  const SKIN = '#eeb088', SHADE = '#c97f5b', HAIR = '#4b2a1a';
  const figure = () => {
    const make = () => ({ p: [], n: [], c: [], i: [] }), all = make(), hull = make(), C = { paint: SKIN, accent: SHADE, body: HAIR, glow: '#ffffff', glass: '#17150f' };
    const part = (bone, fn, detail) => { const m = new Kit.Model(); fn(m); for (const s of Object.keys(C)) { const q = m.parts[s], c = new T.Color(C[s]); for (const o of detail ? [all] : [all, hull]) { for (let i = 0; i < q.p.length; i++) { o.p.push(q.p[i] * U); o.n.push(q.n[i]); } for (let i = 0; i < q.p.length; i += 3) { o.c.push(c.r, c.g, c.b); o.i.push(bone, 0, 0, 0); } } } };
    /* Rounded block: e = 1 is a ball, towards 0 it turns into a box. */
    const blob = (m, slot, x, y, z, w, h, d, e, seg = 28) => { const g = new T.SphereGeometry(1, seg, seg >> 1), P = g.attributes.position, f = v => Math.sign(v) * Math.abs(v) ** e; for (let i = 0; i < P.count; i++) P.setXYZ(i, f(P.getX(i)) * w / 2, f(P.getY(i)) * h / 2, f(P.getZ(i)) * d / 2); g.translate(x, y, z); const q = m.parts[slot], from = q.p.length; m.add(slot, g, null, 0.2); const c = [x, y, z], a = [w / 2, h / 2, d / 2], n = [0, 0, 0]; for (let i = from; i < q.p.length; i += 3) { for (let k = 0; k < 3; k++) { const t = (q.p[i + k] - c[k]) / a[k]; n[k] = Math.sign(t) * Math.abs(t) ** (2 / e - 1) / a[k]; } const l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) q.n[i + k] = n[k] / l; } };
    const ring = (m, y, r) => m.cyl('accent', 0, y - 0.09, 0, 0.18, r, { axis: 'y', b: 0.05, seg: 14 });
    part(B.torso, m => { blob(m, 'paint', 0, 1.2, 0, 4, 7, 2.7, 0.42); });
    part(B.head, m => { blob(m, 'paint', 0, 1.5, 0, 3, 2.9, 2.8, 0.62); blob(m, 'body', 0, 2.55, 0.2, 2.9, 1.25, 2.75, 0.75); blob(m, 'body', 0, 1.95, 0.72, 2.8, 1.9, 1.5, 0.7); for (const [x, y, z, r] of [[0.1, 3.0, -0.86, 0.54], [-0.62, 2.88, -0.78, 0.45], [0.76, 2.84, -0.72, 0.43]]) m.ball('body', x, y, z, r, { seg: 12, sy: 0.85, sz: 1.15 }); for (const x of [-1, 1]) m.ball('paint', x * 1.5, 1.35, 0.0, 0.42, { seg: 16, sx: 0.55, sy: 1.2 }); });
    part(B.head, m => {
      for (const x of [-1, 1]) {
        m.ball('accent', x * 1.65, 1.35, -0.12, 0.23, { seg: 12, sx: 0.5, sy: 1.25 });
        m.ball('glow', x * 0.55, 1.7, -1.3, 0.36, { seg: 14, sy: 1.2, sz: 0.4 }); m.ball('glass', x * 0.5, 1.68, -1.43, 0.2, { seg: 12, sy: 1.25, sz: 0.35 });
        m.box('body', x * 0.58, 2.3, -1.28, 0.84, 0.24, 0.26, { r: 0.1, b: 0.08, rz: x * 0.14 });
      }
      m.ball('accent', 0, 1.22, -1.42, 0.3, { seg: 16, sy: 0.85, sz: 0.9 }); m.tube('body', [[-0.4, 0.72, -1.3], [0, 0.6, -1.33], [0.4, 0.72, -1.3]], 0.07);
    }, true);
    for (const [s, k] of [['R', 1], ['L', -1]]) {
      part(B['arm' + s], m => { m.ball('paint', 0, 0, 0, 0.8, { seg: 14 }); m.cyl('paint', 0, -LIMB.arm, 0, LIMB.arm, 0.62, { axis: 'y', r2: 0.78, b: 0.02, seg: 14 }); m.ball('paint', 0, -LIMB.arm, 0, 0.62, { seg: 14 }); ring(m, -LIMB.arm + 0.35, 0.68); });
      part(B['fore' + s], m => { m.cyl('paint', 0, -LIMB.fore, 0, LIMB.fore, 0.58, { axis: 'y', r2: 0.62, b: 0.02, seg: 14 }); ring(m, -LIMB.fore + 0.85, 0.66); m.ball('paint', 0, -LIMB.fore, 0, 0.86, { seg: 14 }); m.ball('paint', -k * 0.5, -LIMB.fore + 0.25, -0.5, 0.34, { seg: 14, sy: 1.4 }); });
      part(B['thigh' + s], m => { m.ball('paint', 0, 0, 0, 0.88, { seg: 14 }); m.cyl('paint', 0, -LIMB.thigh, 0, LIMB.thigh, 0.8, { axis: 'y', r2: 0.88, b: 0.02, seg: 14 }); m.ball('paint', 0, -LIMB.thigh, 0, 0.8, { seg: 14 }); ring(m, -LIMB.thigh + 0.4, 0.86); });
      part(B['shin' + s], m => { m.cyl('paint', 0, -LIMB.shin, 0, LIMB.shin, 0.74, { axis: 'y', r2: 0.8, b: 0.02, seg: 14 }); ring(m, -LIMB.shin + 0.5, 0.81); blob(m, 'paint', 0, -LIMB.shin - 0.4, -0.45, 1.7, 1.15, 2.6, 0.65, 18); });
    }
    const bake = o => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(o.i, 4)); const w = new Float32Array(o.i.length); for (let i = 0; i < w.length; i += 4) w[i] = 1; g.setAttribute('skinWeight', new T.BufferAttribute(w, 4)); return g; };
    return { all: bake(all), hull: bake(hull) };
  };
  let body = null; const figureOf = () => body || (body = figure());

  const m1 = new T.Matrix4(), m2 = new T.Matrix4(), q1 = new T.Quaternion(), e1 = new T.Euler(), one = V(1, 1, 1), vx = V(), vy = V(), vz = V();
  /* Bone from a to b: its -y axis points along the limb, its front follows `front`. */
  const limb = (out, a, b, front) => { vy.subVectors(a, b).normalize(); vz.copy(front).negate(); vx.crossVectors(vy, vz).normalize(); vz.crossVectors(vx, vy); return out.makeBasis(vx, vy, vz).setPosition(a); };
  const mid = V(), dirv = V(), pole = V();
  /* Elbow or knee between a and b, pushed towards p. */
  const joint = (out, a, b, l1, l2, p) => { dirv.subVectors(b, a); const d = clamp(dirv.length(), 0.01, (l1 + l2) * 0.999); dirv.normalize(); const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); pole.copy(p).addScaledVector(dirv, -p.dot(dirv)).normalize(); out.copy(a).addScaledVector(dirv, x).addScaledVector(pole, h); b.copy(a).addScaledVector(dirv, d); return out; };

  const soldier = (color, o = {}) => {
    const bones = Array.from({ length: BN }, () => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), skel = new T.Skeleton(bones, bones.map(() => new T.Matrix4())), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.02 });
    const mesh = new T.SkinnedMesh(figureOf().all, mat); mesh.bindMode = 'detached'; mesh.bind(skel, new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    const root = new T.Group(); root.add(mesh);
    /* Everybody looks the same, so the colour of the outline tells the teams apart. It keeps its width on screen. */
    const line = new T.SkinnedMesh(body.hull, new T.MeshBasicMaterial({ color, side: T.BackSide, fog: false, toneMapped: false })); line.material.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz -= normalize(transformedNormal) * (0.012 + 0.0053 / projectionMatrix[1][1] * min(-mvPosition.z, 40.0));\ngl_Position = projectionMatrix * mvPosition;'); }; line.bindMode = 'detached'; line.bind(skel, new T.Matrix4()); line.frustumCulled = false; root.add(line);
    let ghost = null; if (o.ghost) { ghost = new T.SkinnedMesh(mesh.geometry, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthFunc: T.GreaterDepth, depthWrite: false, fog: false, toneMapped: false })); ghost.bindMode = 'detached'; ghost.bind(skel, new T.Matrix4()); ghost.frustumCulled = false; ghost.visible = false; ghost.renderOrder = 3; root.add(ghost); }
    const gun = new T.Mesh(); gun.matrixAutoUpdate = false; gun.castShadow = true; gun.visible = false; gun.frustumCulled = false; root.add(gun);
    let held = null; const G = new T.Matrix4(), W = new T.Matrix4(), hipR = V(), foot = V(), a1 = V(), b1 = V(), knee = V(), fwd = V(0, 0, -1), down = V(), hand = V(), sh = V();
    const S = { root, mesh, gun, bones, ghost, mat, phase: 0, swing: 9, kick: 0, tilt: 0,
      carry(item) { held = raw(SKINS[item.s].cat); gun.geometry = held.geo; gun.material = K.materials(FIN[SKINS[item.s].finish]); gun.visible = true; S.item = item; },
      get held() { return held; },
      /* s: { pitch, vf, vs, h, ground, dt } in the soldier's own frame. at: world matrix. */
      pose(at, s) {
        const sp = Math.hypot(s.vf, s.vs), move = clamp(sp / 4), dt = s.dt; S.phase += sp * dt * 2.25; S.swing += dt; S.kick *= Math.exp(-dt * 12); S.tilt = lerp(S.tilt, clamp(s.vf / 8, -0.12, 0.2), 1 - Math.exp(-dt * 8));
        const ph = S.phase, drop = (1.75 - s.h) * 7.6, bob = Math.abs(Math.sin(ph)) * 0.35 * move, breathe = Math.sin((s.time || 0) * 2) * 0.06, hy = 8.75 - drop - (s.ground ? bob : 0), pit = clamp(s.pitch, -1.2, 1.2);
        const set = (i, m) => bones[i].matrixWorld.multiplyMatrices(W, m);
        W.multiplyMatrices(at, m1.makeScale(1, 1, 1));
        set(B.pelvis, m1.makeRotationFromEuler(e1.set(-S.tilt * 0.5, 0, Math.sin(ph) * 0.05 * move)).setPosition(0, hy * U, 0));
        const lean = -S.tilt * 0.7 + pit * 0.3 - drop * 0.045; m2.makeRotationFromEuler(e1.set(lean, Math.sin(ph) * 0.06 * move, 0)).setPosition(0, (hy + 0.9) * U, 0); set(B.torso, m2);
        const up = m2.clone(); a1.set(0, 4.75 * U, 0).applyMatrix4(up); set(B.head, m1.makeRotationFromEuler(e1.set(pit * 0.85, 0, 0)).setPosition(a1));
        /* legs */
        for (const [i, side] of [[B.thighR, 1], [B.thighL, -1]]) {
          const c = ph + (side > 0 ? 0 : Math.PI), st = Math.cos(c) * 2.9 * move, lift = Math.max(0, Math.sin(c)) * 1.7 * move, f = sp > 0.1 ? s.vf / sp : 0, r = sp > 0.1 ? s.vs / sp : 0;
          hipR.set(side * 0.95 * U, (hy - 0.35) * U, 0); foot.set((side * (1.05 + drop * 0.1) + st * r * 0.8) * U, (0.98 + (s.ground ? lift : 1.6 + side * 0.7)) * U, (-st * f + (s.ground ? 0 : side * 1.1) - drop * 0.25 * side) * U);
          joint(knee, hipR, foot, LIMB.thigh * U, LIMB.shin * U, fwd); set(i, limb(m1, hipR, knee, fwd)); set(i + 1, limb(m1, knee, foot, fwd));
        }
        /* weapon, then arms reaching for it */
        const a = held && held.a, two = held && held.sup, long = a && a.slot === 'primary', big = a && a.act === 'melee' && !a.level;
        G.makeRotationFromEuler(e1.set(pit * 0.7, 0, 0)); sh.set(0, 3.75 * U, 0).applyMatrix4(up);
        if (big) { const w = clamp(S.swing / 0.34), k = S.swing < 0.34 ? Math.sin(w * Math.PI) : 0, knife = a.type === 'knife'; hand.set((1.7 - k * 2.4) * U, (-1.4 - k * 0.4) * U, (-3.2 - k * 1.6) * U).applyMatrix4(G).add(sh); m1.makeRotationFromEuler(e1.set((knife ? 0.35 : 1.0) - k * 1.5 + pit * 0.7, 0.1 + k * 1.1, -0.15 + k * 0.5)).setPosition(hand); }
        else if (long || (a && a.level)) { const z = a.type === 'heavy' ? -1.3 : 0; hand.set(0.95 * U, (-1.05 + z * 0.8) * U, (-2.3 + S.kick) * U).applyMatrix4(G).add(sh); m1.makeRotationFromEuler(e1.set(pit * 0.7 + pit * 0.3 + S.kick * 0.05, 0.06, 0)).setPosition(hand); }
        else { hand.set((two ? 0.35 : 1.1) * U, 0.15 * U, (-4.6 + S.kick) * U).applyMatrix4(G).add(sh); m1.makeRotationFromEuler(e1.set(pit + S.kick * 0.12, 0, 0)).setPosition(hand); }
        const gm = m1.clone().scale(BIG); gun.matrix.multiplyMatrices(W, gm); gun.matrixWorldNeedsUpdate = true;
        for (const side of [1, -1]) {
          a1.set(side * 2.15 * U, 3.7 * U, 0).applyMatrix4(up);
          if (side > 0) b1.copy(hand); else if (two) b1.copy(held.sup).applyMatrix4(gm); else b1.set(-1.6 * U, (-3.3 + Math.sin(ph) * 0.6 * move) * U, (-1.6 + Math.cos(ph) * 0.8 * move) * U).add(sh);
          down.set(side * 0.7, -1, 0.35); joint(knee, a1, b1, LIMB.arm * U, LIMB.fore * U, down); const i = side > 0 ? B.armR : B.armL; set(i, limb(m1, a1, knee, fwd)); set(i + 1, limb(m1, knee, b1, fwd));
        }
        root.visible = true;
      }
    };
    return S;
  };

  /* ---------- a match on screen ---------- */
  const view = (match, o = {}) => {
    const R = K.R, map = match.map, S = new T.Scene(), H = new T.Scene(), paper = new T.Color(map.paper), lite = !!o.lite;
    S.background = paper; S.fog = new T.Fog(paper, 34, 150);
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
    const actors = match.ps.map(p => { const s = soldier(p.color, { ghost: true }); s.root.visible = false; S.add(s.root); const disc = new T.Mesh(discG, discM); disc.rotation.x = -Math.PI / 2; S.add(disc); return { p, s, disc, at: new T.Matrix4(), bits: null, item: null, hit: 0 }; });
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
    const stepActor = (a, dt) => {
      const { p, s } = a, own = p === match.me; s.mat.emissive.setScalar(a.hit > 0 ? a.hit * 3.2 : 0); a.hit = Math.max(0, a.hit - dt); a.disc.visible = !p.dead && !(own && !o.free);
      if (p.dead) { if (a.bits) { stepBits(a, dt); s.root.visible = a.dead < 2.9; } else s.root.visible = false; s.ghost.visible = false; return; }
      a.bits = null; const g = match.gun(p); if (a.item !== g.item) { a.item = g.item; s.carry(g.item); }
      if (own && !o.free) { s.root.visible = false; if (!a.pre) return; }
      const c = Math.cos(p.yaw), n = Math.sin(p.yaw); a.lift = (a.lift || 0); m1.makeRotationY(p.yaw).setPosition(p.x, p.y - (p.lift || 0), p.z); a.at.copy(m1);
      s.pose(a.at, { pitch: p.pitch, vf: -(p.vx * n + p.vz * c), vs: p.vx * c - p.vz * n, h: p.h, ground: p.ground, dt, time: time + p.id }); if (own && !o.free) s.root.visible = false;
      a.disc.position.set(p.x, p.y + 0.02, p.z); const m = p.mark > 0 && match.me && p.team !== match.me.team; s.ghost.visible = m; if (m) s.ghost.material.color.set(p.color);
    };

    /* ---------- the weapon in your hands ---------- */
    const hands = new T.Group(); H.add(hands); const wpn = new T.Mesh(), arms = {}, held = { item: null, raw: null, mats: null };
    hands.add(wpn);
    const glove = side => { const g = new T.Group(), sub = [new Kit.Model(), new Kit.Model()], [h, f] = sub; h.box('accent', 0, 0, 0, 0.92, 0.98, 0.98, { r: 0.34, b: 0.3, bs: 3 }); for (let i = 0; i < 4; i++) h.box('accent', -side * 0.2, 0.32 - i * 0.23, -0.42, 0.66, 0.24, 0.42, { r: 0.1, b: 0.09, bs: 2 }); h.box('accent', -side * 0.36, 0.42, 0.02, 0.32, 0.34, 0.72, { r: 0.12, b: 0.1, bs: 2 }); f.cyl('accent', 0, 0, 0.15, 6.7, 0.42, { axis: 'z', r2: 0.72, b: 0.08, seg: 22 }); /* bare, like the figure */ const c = SKIN, mk = m => { const q = m.bake(); q.scale(U, U, U); return new T.Mesh(q, [new T.MeshStandardMaterial({ color: c, roughness: 0.7 }), new T.MeshStandardMaterial({ color: 0x2b2e37, roughness: 0.6 }), K.glass, new T.MeshStandardMaterial({ color: c, roughness: 0.6 }), K.glass, K.glass]); }; g.hand = mk(h); g.sleeve = mk(f); g.add(g.hand, g.sleeve); g.side = side; hands.add(g); return g; };
    if (match.me) { arms.R = glove(1); arms.L = glove(-1); }
    const lens = new T.MeshStandardMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3, depthWrite: false });
    const flash = new T.Mesh(new T.ShapeGeometry(new T.Shape(Kit.polar(16, (a, i) => i % 2 ? 0.42 : 1).map(([x, y]) => new T.Vector2(x, y)))), new T.MeshBasicMaterial({ color: 0xfff3c4, side: T.DoubleSide, toneMapped: false })); flash.visible = false; hands.add(flash);
    const extra = new T.Mesh(); extra.visible = false; H.add(extra);
    const anim = { swap: 1, kick: 0, kx: 0, swing: 9, dir: 1, inspect: 9, gear: 9, bob: 0, sway: [0, 0], flash: 0, spin: 0, use: null, land: 0 };
    const REST = { pistol: [0.1, -0.135, -0.42, 0, 0.05, 0], long: [0.135, -0.165, -0.34, 0, 0.045, 0.02], heavy: [0.19, -0.23, -0.36, 0.02, 0.05, 0.03], knife: [0.14, -0.15, -0.36, 0.55, 0.5, 0.15], blade: [0.17, -0.25, -0.44, 0.95, 0.25, 0.1], saw: [0.15, -0.17, -0.34, 0.1, 0.32, 0], mini: [0.2, -0.24, -0.4, 0.03, 0.16, 0], stand: [0.13, -0.17, -0.42, -0.1, 0.25, 0] };
    const hold = item => { if (held.item === item) return; if (held.mats) K.drop(held.mats); held.item = item; const s = SKINS[item.s]; held.raw = raw(s.cat); held.mats = K.materials(FIN[s.finish], item.w, item.p, !match.ladder && !lite); wpn.geometry = held.raw.geo; wpn.material = held.mats.map((m, i) => i === 5 ? lens : m); anim.swap = 0; anim.inspect = 9; };
    const orient = (g, x, y, z, dx, dy, dz) => { g.position.set(x, y, z); g.sleeve.quaternion.setFromUnitVectors(Z, P.set(dx, dy, dz).normalize()); };
    const stepHands = (p, dt) => {
      const g = match.gun(p); hold(g.item); const r = held.raw, a = r.a, melee = a.act === 'melee'; for (const k of ['swap', 'swing', 'inspect', 'gear']) anim[k] += dt * (k === 'swap' ? 3.6 : 1);
      const base = REST[r.stand ? 'stand' : a.level ? 'saw' : a.type === 'knife' ? 'knife' : melee ? 'blade' : a.spin ? 'mini' : a.type === 'heavy' ? 'heavy' : a.slot === 'sidearm' ? 'pistol' : 'long'], ads = smooth(p.ads), tall = cam.aspect < 0.8;
      anim.kick *= Math.exp(-dt * 13); anim.kx *= Math.exp(-dt * 10); anim.land *= Math.exp(-dt * 9); const sp = Math.hypot(p.vx, p.vz), k = p.ground ? clamp(sp / 5.4) : 0; anim.bob += sp * dt * 1.7; const b = (1 - ads * 0.85) * k, bx = Math.sin(anim.bob) * 0.007 * b, by = -Math.abs(Math.cos(anim.bob)) * 0.008 * b, idle = Math.sin(time * 1.6) * 0.0018 * (1 - ads);
      let [x, y, z, rx, ry, rz] = base; if (tall) { x *= 0.62; z -= 0.12; }
      const ax = 0, ay = r.sight == null ? -r.top - 0.012 : -r.sight, az = a.slot === 'sidearm' ? -0.5 : -0.3; x = lerp(x, ax, ads); y = lerp(y, ay, ads); z = lerp(z, az, ads); rx *= 1 - ads; ry *= 1 - ads; rz *= 1 - ads;
      const run = anim.run = lerp(anim.run || 0, p.run && !melee ? 1 : 0, 1 - Math.exp(-dt * 9)); ry += run * 0.5; rx -= run * 0.22; x += run * 0.02; y -= run * 0.03;
      const sw = 1 - clamp(anim.swap); y -= smooth(sw) * 0.24; rx -= smooth(sw) * 0.7;
      let lx = 0, ly = 0;
      if (p.load > 0) { const t = 1 - p.load / a.reload, w = smooth(clamp(t * 5)) * smooth(clamp((1 - t) * 5)); y -= w * 0.05; rx += w * 0.32; rz -= w * 0.55; ry += w * 0.25; const d = Math.sin(clamp((t - 0.18) / 0.5) * Math.PI); lx = -d * 0.05; ly = -d * 0.17; if (Math.abs(t - 0.62) < 0.05) y += 0.012; }
      if (anim.inspect < 3.2) { const t = anim.inspect / 3.2, w = smooth(clamp(t * 6)) * smooth(clamp((1 - t) * 6)); x = lerp(x, -0.02, w * 0.8); y = lerp(y, melee ? -0.16 : -0.1, w); z = lerp(z, z - 0.13, w); ry += w * (0.75 + Math.sin(t * 9) * 0.55); rz += w * Math.sin(t * 7) * 0.3; rx += w * 0.12; }
      if (melee && !a.level && anim.swing < 0.42) { const t = clamp(anim.swing / 0.42), w = Math.sin(t * Math.PI), s = smooth(clamp(t * 1.7)), d = anim.dir; if (a.poke) { z -= w * 0.32; rx -= w * (base[3] - 0.05); ry -= w * base[4]; x -= w * 0.09; y += w * 0.06; } else { x -= w * (0.1 + s * 0.22); y += w * 0.09; z -= w * 0.12; rx -= w * 0.75; ry += w * (0.3 + s * 1.5) * d; rz += w * 0.9 * d; } }
      if (a.level && p.lit > match.time - 0.12) { x += rnd(-0.003, 0.003); y += rnd(-0.003, 0.003); z -= 0.03; }
      z += anim.kick * 0.05; rx += anim.kick * 0.075 * (1 - ads * 0.5); ry += anim.kx * 0.02; y -= anim.land * 0.05;
      anim.sway[0] = lerp(anim.sway[0], clamp(o.dx || 0, -0.05, 0.05), 1 - Math.exp(-dt * 10)); anim.sway[1] = lerp(anim.sway[1], clamp(o.dy || 0, -0.05, 0.05), 1 - Math.exp(-dt * 10)); const sway = 1 - ads * 0.7;
      hands.position.set(x + bx + anim.sway[0] * 0.35 * sway, y + by + idle - anim.sway[1] * 0.3 * sway, z); hands.rotation.set(rx - anim.sway[1] * 0.8 * sway, ry + anim.sway[0] * 0.9 * sway, rz + bx * 1.5);
      orient(arms.R, 0, 0, 0, 0.32, -0.62 - (melee ? 0.3 : 0), 0.8); arms.R.hand.rotation.set(melee ? 0 : 0.2, 0, 0);
      const L = arms.L, two = r.sup && anim.gear > 0.62 && !(p.shieldT > 0) && a.two !== 0 && r.sup.y < 0.05; /* an arm reaching for a handle on top would hide the weapon */ L.visible = !!two; if (two) { const u = r.sup, pistol = a.slot === 'sidearm' && !a.sup; orient(L, u.x + lx, u.y + ly, u.z, pistol ? -0.5 : -0.42, pistol ? -0.55 : -0.66, 0.62 + Math.min(0.5, -u.z)); L.hand.rotation.set(0, 0, pistol ? 0 : 1.1); }
      hands.visible = !(a.scope && ads > 0.86);
      /* flash at the muzzle */
      anim.flash -= dt; flash.visible = anim.flash > 0; if (flash.visible) { flash.position.copy(r.muzzle); flash.position.z -= 0.03; }
      /* gear in the left hand */
      const gear = p.gear, shield = p.shieldT > 0; extra.visible = shield || (anim.use && anim.gear < 0.6); if (extra.visible) { if (extra.userData.item !== anim.item) { const s = SKINS[anim.item.s]; extra.geometry = raw(s.cat).geo; extra.material = K.materials(FIN[s.finish]); extra.userData.item = anim.item; } const t = clamp(anim.gear / 0.6), w = Math.sin(t * Math.PI); if (shield) { const q = smooth(clamp(anim.gear * 4)) * smooth(clamp(p.shieldT * 4)); extra.position.set(-0.17, -0.42 + q * 0.27, -0.42); extra.rotation.set(-0.1, 0.35, 0); extra.scale.setScalar(1); } else { extra.position.set(-0.13, -0.3 + w * 0.22, -0.34 - t * 0.12); extra.rotation.set(-w * 0.5, 0.4, 0.1); extra.scale.setScalar(0.55); } }
    };

    /* ---------- things in the air and on the floor ---------- */
    const flying = new Map(), glowM = c => new T.MeshBasicMaterial({ color: c, toneMapped: false });
    const shapes = { ray: [new T.CapsuleGeometry(0.05, 0.4, 3, 8).rotateX(Math.PI / 2), glowM('#fff27a')], plasma: [new T.IcosahedronGeometry(0.1, 1), glowM('#8dfcff')], water: [new T.IcosahedronGeometry(0.075, 1), glowM('#5cc4ff')], pellet: [new T.IcosahedronGeometry(0.055, 1), new T.MeshStandardMaterial({ color: '#2b2e37' })], ball: [new T.IcosahedronGeometry(0.16, 2), new T.MeshStandardMaterial({ color: '#24262c', roughness: 0.4, metalness: 0.4 })], shell: [new T.IcosahedronGeometry(0.085, 1), new T.MeshStandardMaterial({ color: '#4a5a34' })], bolt: [new T.CylinderGeometry(0.014, 0.014, 0.8, 6).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: '#d8dbe0', metalness: 0.6, roughness: 0.3 })], rocket: [new T.ConeGeometry(0.075, 0.42, 10).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#d5402b' })] };
    const stepShots = dt => {
      for (const s of match.shots) { let m = flying.get(s.id); if (!m) { const c = shapes[s.type]; if (c) m = new T.Mesh(c[0], c[1]); else { const it = s.g.item, r = raw(SKINS[it.s].cat); m = new T.Mesh(r.geo, K.materials(FIN[SKINS[it.s].finish])); if (s.type !== 'boomerang') m.scale.setScalar(0.8); } m.castShadow = true; flying.set(s.id, m); S.add(m); } m.userData.live = time; m.position.set(s.x, s.y, s.z); if (s.type === 'frag' || s.type === 'smoke') m.rotation.set(s.spin * 7, s.spin * 5, 0); else if (s.type === 'boomerang') m.rotation.set(Math.PI / 2, 0, s.spin * 26); else m.lookAt(s.x - s.vx, s.y - s.vy, s.z - s.vz); if (s.type === 'rocket') puff(s.x, s.y, s.z, Math.random() < 0.3 ? '#ffb74a' : '#ffffff', { d: 0.5, s1: 0.16, vy: 0.2 }); }
      for (const s of match.mines) { let m = flying.get('m' + s.id); if (!m) { const it = s.w.item; m = new T.Mesh(raw(SKINS[it.s].cat).geo, K.materials(FIN[SKINS[it.s].finish])); m.rotation.x = -Math.PI / 2; m.castShadow = true; flying.set('m' + s.id, m); S.add(m); } m.userData.live = time; m.position.set(s.x, s.y + 0.08, s.z); }
      for (const [id, m] of flying) if (m.userData.live !== time) { S.remove(m); flying.delete(id); }
    };

    /* ---------- events ---------- */
    const tip = p => { const a = actorOf(p), r = a.s.held || raw(SKINS[match.gun(p).item.s].cat); if (p === match.me && !o.free) { const q = held.raw || r; hands.updateMatrixWorld(); const v = q.muzzle.clone().applyMatrix4(hands.matrixWorld); const f = Math.tan(cam.fov * Math.PI / 360) / Math.tan(hcam.fov * Math.PI / 360); v.x *= f; v.y *= f; return v.applyMatrix4(cam.matrixWorld); } return r.muzzle.clone().applyMatrix4(a.s.gun.matrix); };
    const on = {
      spawn: ({ p }) => { actorOf(p).bits = null; actorOf(p).item = null; if (p !== match.me) for (let i = 0; i < 5; i++) puff(p.x + rnd(-0.3, 0.3), p.y + 0.2, p.z + rnd(-0.3, 0.3), '#ffffff', { s1: 0.3, vy: 1.4 }); },
      fire: ({ p, a }) => {
        const s = actorOf(p).s; s.kick = 0.6; if (a.act === 'melee') s.swing = 0; if (p === match.me) { anim.inspect = 9; if (a.act === 'melee') { anim.swing = 0; anim.dir = -anim.dir; } else { anim.kick = Math.min(1.6, anim.kick + 0.45 + a.kick * 0.22); anim.kx = rnd(-1, 1); } }
        if (a.act === 'gun' && !a.quiet) { if (p === match.me && !o.free) { anim.flash = 0.045; flash.rotation.z = rnd(0, 6); flash.scale.setScalar(rnd(0.05, 0.075) * (a.type === 'shotgun' || a.type === 'sniper' ? 1.5 : 1)); } else { const t = tip(p); puff(t.x, t.y, t.z, '#fff0b0', { d: 0.07, s0: 0.05, s1: a.type === 'shotgun' ? 0.24 : 0.15, vy: 0 }); } }
        if (a.act === 'flame') { const t = tip(p), c = Math.cos(p.pitch), d = [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c]; for (let i = 0; i < 2; i++) puff(t.x, t.y, t.z, ['#ff8a1f', '#ffd23d', '#ff5a2a'][Math.random() * 3 | 0], { d: 0.62, s0: 0.05, s1: rnd(0.3, 0.55), vx: d[0] * 19 + rnd(-1.6, 1.6), vy: d[1] * 19 + rnd(-0.6, 1.8), vz: d[2] * 19 + rnd(-1.6, 1.6) }); }
      },
      trace: e => { const a = tip(e.p); P.set(e.x, e.y, e.z); if (e.beam) line(a, P, '#8dfcff', 0.05, 0.35, true); else if (e.p !== match.me || Math.random() < 0.7) line(a, P, '#fff6d8', 0.014, clamp(a.distanceTo(P) / 260, 0.03, 0.12)); },
      wall: e => { const c = colorOf(e.c); chip(e.x, e.y, e.z, [c, '#ffffff', c], e.blade ? 8 : e.type === 'water' ? 5 : 5, 1.5, [e.nx, e.ny, e.nz]); if (e.type !== 'water') mark(e, e.blade ? 0.07 : rnd(0.028, 0.045)); if (!e.blade) puff(e.x + e.nx * 0.05, e.y + e.ny * 0.05, e.z + e.nz * 0.05, e.type === 'water' ? '#9adcff' : '#ffffff', { d: 0.3, s0: 0.02, s1: 0.11, vy: 0.3 }); },
      hit: e => { actorOf(e.q).hit = 0.12; chip(e.x, e.y, e.z, CONFETTI, e.fire ? 2 : e.head ? 16 : 8, e.head ? 2.6 : 1.8, e.d && [e.d[0] * 0.6, 0.3, e.d[2] * 0.6]); },
      block: ({ p }) => { shake = Math.max(shake, 0.12); if (p === match.me) anim.gear = Math.max(anim.gear, 0.3); },
      kill: e => { const a = actorOf(e.p); if (e.p === match.me && !o.free) { a.at.makeRotationY(e.p.yaw).setPosition(e.p.x, e.p.y, e.p.z); a.s.carry(match.gun(e.p).item); a.s.pose(a.at, { pitch: 0, vf: 0, vs: 0, h: e.p.h, ground: true, dt: 0.01 }); } a.s.root.visible = true; topple(a, e.dir); chip(e.p.x, e.p.y + 1, e.p.z, CONFETTI, lite ? 16 : 30, 3, e.dir && [e.dir[0], 0.6, e.dir[2]]); },
      blast: e => { const n = lite ? 12 : 22; for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(1, e.size * 2.2); puff(e.x, e.y + 0.2, e.z, ['#fff3c4', '#ffb74a', '#ff7a2f', '#ffffff'][i % 4], { d: rnd(0.45, 0.95), s0: 0.2, s1: rnd(0.4, 0.95) * e.size / 4.5, vx: Math.cos(a) * v, vy: rnd(0.5, 5), vz: Math.sin(a) * v }); } chip(e.x, e.y + 0.2, e.z, ['#17150f', '#ffb74a', '#ffffff'], lite ? 18 : 34, 5); const d = Math.hypot(cam.position.x - e.x, cam.position.y - e.y, cam.position.z - e.z); shake = Math.max(shake, clamp(1.3 - d / 16)); },
      smoke: e => { for (let i = 0; i < (lite ? 22 : 34); i++) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 2.9; puff(e.x + Math.cos(a) * r, e.y + rnd(0.3, 2.9), e.z + Math.sin(a) * r, ['#ffffff', '#f3efe6', '#e6e2d8'][i % 3], { d: rnd(8.2, 9), s1: rnd(0.8, 1.35), hold: 1, vy: 0.02 }); } },
      gear: ({ p, use, w }) => { if (p === match.me) { anim.use = use; anim.gear = 0; anim.item = w.item; } if (use === 'heal') for (let i = 0; i < 8; i++) puff(p.x + rnd(-0.4, 0.4), p.y + rnd(0.2, 1.6), p.z + rnd(-0.4, 0.4), '#8ee6a2', { s1: 0.12, vy: 1.6 }); if (use === 'flash') { const t = V(p.x, match.eye(p), p.z); for (let i = 0; i < 5; i++) line(t, V(p.x - Math.sin(p.yaw + (i - 2) * 0.14) * 16, match.eye(p), p.z - Math.cos(p.yaw + (i - 2) * 0.14) * 16), '#ffffff', 0.12, 0.4, true); } },
      land: ({ p, v }) => { if (p === match.me) anim.land = clamp(v / 9); if (v > 7) for (let i = 0; i < 4; i++) puff(p.x + rnd(-0.3, 0.3), p.y + 0.05, p.z + rnd(-0.3, 0.3), '#ffffff', { d: 0.4, s1: 0.16 }); },
      stage: ({ p }) => { if (p !== match.me) return; }
    };

    const eyeOf = V(), look = V(), dead = { t: 0, x: 0, y: 0, z: 0 };
    const frame = (dt, evs) => {
      time += dt; const me = match.me;
      for (const p of match.ps) if (p.lift) { p.lift *= Math.exp(-dt * 13); if (Math.abs(p.lift) < 0.002) p.lift = 0; }
      /* camera */
      shake = o.calm ? 0 : shake * Math.exp(-dt * 6); const sx = shake * Math.sin(time * 71) * 0.03, sy = shake * Math.cos(time * 83) * 0.03;
      let fov = cam.aspect < 1 ? 78 : 62;
      if (o.free) o.free(cam, time); else if (me.dead) { dead.t += dt; const k = smooth(clamp(dead.t / 0.8)), b = me.killer && me.killer !== me && !me.killer.dead ? me.killer : null, fx = Math.sin(me.yaw), fz = Math.cos(me.yaw); let d = 3.2 * k; const h = 1.6 + k * 1.1, w = match.world.ray(me.x, me.y + h, me.z, fx, 0.0001, fz, d + 0.3); if (w) d = Math.max(0, w.t - 0.3); eyeOf.set(me.x + fx * d, me.y + h, me.z + fz * d); cam.position.copy(eyeOf); if (b) look.lerp(P.set(b.x, b.y + 1.2, b.z), 1 - Math.exp(-dt * 6)); else look.lerp(P.set(me.x, me.y + 0.5, me.z), 1 - Math.exp(-dt * 6)); cam.lookAt(look); }
      else { dead.t = 0; const land = anim.land * 0.09; cam.position.set(me.x, match.eye(me) - (me.lift || 0) - land, me.z); cam.rotation.set(clamp(me.pitch + me.px, -1.55, 1.55) + sy, me.yaw + me.py + sx, sx * 0.6); look.set(me.x - Math.sin(me.yaw) * 5, me.y + 1.5, me.z - Math.cos(me.yaw) * 5); const g = match.gun(me).a, t = Math.tan(fov * Math.PI / 360) * lerp(1, g.zoom || 1, smooth(me.ads)); fov = Math.atan(t) * 360 / Math.PI + (me.run ? 3 : 0); }
      if (!o.free) { cam.fov = me.ads > 0 ? fov : lerp(cam.fov, fov, 1 - Math.exp(-dt * 12)); cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
      if (me && !me.dead && !o.free) stepHands(me, dt);
      for (const e of evs) if (on[e.e]) on[e.e](e);
      for (const a of actors) stepActor(a, dt);
      stepShots(dt); stepParticles(dt);
      if (o.slow && (o.beat = (o.beat || 0) + 1) % 3 === 0) sun.shadow.needsUpdate = true;
      R.autoClear = true; R.render(S, cam);
      if (me && !me.dead && !o.free && !match.over) { R.autoClear = false; R.shadowMap.autoUpdate = false; R.clearDepth(); R.render(H, hcam); R.shadowMap.autoUpdate = true; R.autoClear = true; }
    };
    return {
      cam, scene: S, frame, anim, actors, hands, raw: () => held.raw,
      size(w, h) { cam.aspect = hcam.aspect = w / h; hcam.fov = w < h ? 66 : 52; hcam.updateProjectionMatrix(); cam.updateProjectionMatrix(); },
      inspect() { if (match.me && !match.me.dead && !(match.me.load > 0)) anim.inspect = 0; },
      delta(x, y) { o.dx = x; o.dy = y; },
      /* Hand the camera to fn(cam, time), and show your own figure too. */
      free(fn) { o.free = fn; },
      /* Weak machine: shadows every third frame. */
      ease(on) { sun.shadow.autoUpdate = !on; o.slow = on; },
      /* Upload and compile everything up front, a step at a time, so the match starts smoothly. */
      warm() {
        const l = [], seen = new Set(), add = it => { if (!it || seen.has(it.s)) return; seen.add(it.s); const s = SKINS[it.s]; l.push(() => { raw(s.cat); const m = K.materials(FIN[s.finish]); if (m[0].map) R.initTexture(m[0].map); if (m[0].emissiveMap) R.initTexture(m[0].emissiveMap); }); };
        for (const it of match.stock) add(it); for (const p of match.ps) for (const g of p.guns) add(g.item); if (match.me && !match.ladder) for (const it of match.mine) l.push(() => { const s = SKINS[it.s]; raw(s.cat); K.drop(K.materials(FIN[s.finish], it.w, it.p, !lite)); });
        l.push(() => { for (const a of actors) { a.item = match.gun(a.p).item; a.s.carry(a.item); a.s.pose(new T.Matrix4(), { pitch: 0, vf: 0, vs: 0, h: 1.75, ground: true, dt: 0.01 }); } }, () => R.compile(S, cam), () => { if (match.me) stepHands(match.me, 0.01); R.compile(H, hcam); }); return l;
      },
      dispose() { if (held.mats) K.drop(held.mats); S.remove(world); sun.shadow.map && sun.shadow.map.dispose(); 
        /* Weapons, figures and the map are kept for the next match; everything else goes. */
        const kept = new Set([...(body ? Object.values(body) : []), ...[...raws.values()].map(r => r.geo)]), free = m => { if (m.isInstancedMesh) m.dispose(); if (m.isSkinnedMesh) { m.skeleton.dispose(); m.material.dispose(); } if (m.geometry && !kept.has(m.geometry)) m.geometry.dispose(); };
        S.traverse(free); H.traverse(free); for (const [g, m] of Object.values(shapes)) { g.dispose(); m.dispose(); }
      }
    };
  };

  /* ---------- the lobby: a model of the map on the table, and the soldier you play ---------- */
  const lobby = () => {
    const group = new T.Group(), table = new T.Group(), base = new T.Mesh(new T.BoxGeometry(1, 0.16, 1), new T.MeshStandardMaterial({ roughness: 0.8 })), man = soldier('#3f74e8'), at = new T.Matrix4(), side = V();
    group.add(table, base, man.root); table.add(base); base.castShadow = base.receiveShadow = true; base.position.y = -0.08; let shown = null, turn = 0, held = 0, wide = true, drop = 0;
    return {
      group, paper: '#ffffff',
      set(map) { if (shown) table.remove(shown); shown = model(map); shown.position.set(0, 0.02, 0); table.add(shown); base.scale.set(map.size[0] + 3.4, 6, map.size[1] + 3.4); base.position.y = -0.54; base.material.color.set(map.colors.trim); this.paper = map.paper; table.scale.setScalar(7.6 / 52); drop = 1; },
      carry(item) { man.carry(item); },
      grab(dx) { turn += dx * 0.008; held = 1.5; },
      layout(tall) { wide = !tall; },
      step(dt, time, pointer) {
        if (shown && shown.parent !== table) { shown.position.set(0, 0.02, 0); table.add(shown); }
        held = Math.max(0, held - dt); if (!held) turn *= Math.exp(-dt * 0.8); drop *= Math.exp(-dt * 9);
        table.rotation.y = -0.42 + turn + Math.sin(time * 0.25) * 0.06 + pointer.x * 0.16; table.position.set(wide ? 0.35 : 0.3, 0.16 + drop * 0.5, -0.9);
        side.set(wide ? -3.5 : -2.4, 0, wide ? 2.0 : 2.7); at.makeRotationY(Math.PI + 0.62 + pointer.x * 0.35 + Math.sin(time * 0.5) * 0.05).scale(SC1.setScalar(wide ? 1.6 : 1.45)).setPosition(side);
        man.pose(at, { pitch: 0, vf: 0, vs: 0, h: 1.75, ground: true, dt, time });
      }
    };
  };
  const SC1 = V();

  return { init(k) { K = k; }, model, raw, soldier, view, lobby, B };
})();
