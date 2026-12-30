/* Everything 3D: the row of crates, the opening, the reel, the showcase and the thumbnails.
   One transparent canvas; the flat paper colours behind it are plain page backgrounds. */
var Stage = (() => {
  const T = THREE, { TIERS, CRATES, CATS, SKINS } = CATALOG, FIN = FINISHES.list, BOXES = [...CRATES, ...WARDROBE.PACKS];
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let canvas, R, scene, cam, env, key, hemi, floor, size = { w: 1, h: 1, dpr: 1 }, pad = { top: 64, bottom: 220 };
  let mode = 'shop', time = 0, speed = 1;
  const uTime = { value: 0 };

  /* ---------- clock-driven tweens, so a skip can fast-forward everything ---------- */
  const tweens = new Set();
  const tween = (d, fn) => new Promise(ok => { const t = { t: 0, d, fn, ok }; tweens.add(t); fn(0); });
  const wait = d => tween(d, () => {});
  const ease = { out: t => 1 - (1 - t) ** 3, inOut: t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2 };

  /* ---------- textures and materials ---------- */
  let wearTex;
  const makeWear = () => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const x = c.getContext('2d'), im = x.createImageData(512, 512); let s = 9;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = Array.from({ length: 65 * 65 }, r);
    const n = (u, v) => { const a = u | 0, b = v | 0; u -= a; v -= b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (i, j) => g[(i & 63) + (j & 63) * 65]; return lerp(lerp(q(a, b), q(a + 1, b), u), lerp(q(a, b + 1), q(a + 1, b + 1), u), v); };
    for (let j = 0, i = 0; j < 512; j++) for (let k = 0; k < 512; k++, i += 4) { const v = n(k / 64, j / 64) * 0.4 + n(k / 16, j / 16) * 0.32 + n(k / 8, j / 8) * 0.28; im.data[i] = im.data[i + 1] = im.data[i + 2] = 60 + v * 195; im.data[i + 3] = 255; }
    x.putImageData(im, 0, 0);
    for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(${r() * 50 | 0},0,0,${0.25 + r() * 0.6})`; x.lineWidth = 0.5 + r() * 1.3; const a = r() * 512, b = r() * 512, d = (r() - 0.5) * 0.9, l = 14 + r() * 80; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(d) * l, b + Math.sin(d) * l); x.stroke(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    return t;
  };

  /* Painted surface that wears through to bare metal, first along the chamfers. */
  const surface = o => {
    const M = o.cc || o.ir ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
    const m = new M({ map: o.map, color: o.color || 0xffffff, metalness: o.m, roughness: o.r, envMapIntensity: 1 });
    if (o.cc) { m.clearcoat = 1; m.clearcoatRoughness = 0.12; }
    if (o.ir) { m.iridescence = 1; m.iridescenceIOR = 1.6; m.iridescenceThicknessRange = [180, 520]; }
    if (o.bu) { m.bumpMap = o.map; m.bumpScale = o.bu; }
    if (o.light) { m.emissiveMap = o.light; m.emissive.set(0xffffff); m.emissiveIntensity = 1.1; }
    const u = { uWear: { value: o.wear }, uBare: { value: new T.Color(o.bare) }, uWearTex: { value: wearTex }, uFine: { value: TEXTURES.grain(o.grain || (o.m > 0.6 ? 'brush' : 'grit')) }, /* how fine, how deep, how much of it shows as light and dark, and how blotchy */ uGrain: { value: new T.Vector4(...o.fine || (o.m > 0.6 ? [0.5, 0.3, 0.32, 0.26] : [0.7, 0.26, 0.24, 0.3])) } };
    m.userData = { u, fx: o.fx };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float edge; attribute vec2 uv1; varying float vEdge; varying vec2 vRaw, vReal;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvEdge = edge; vRaw = uv; vReal = uv1;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWear; uniform vec3 uBare; uniform sampler2D uWearTex, uFine; uniform vec4 uGrain; varying float vEdge; varying vec2 vRaw, vReal; float gone, smear; vec4 fine;\n' + TEXTURES.LEAN)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float wn = texture2D(uWearTex, vRaw * vec2(3.0, 1.5)).r; fine = texture2D(uFine, vReal * uGrain.x); smear = texture2D(uWearTex, vReal * uGrain.x * 0.21).r - 0.6;
          float wt = uWear * uWear * 0.62 + uWear * 0.12;
          float et = 0.16 + uWear * 0.72;
          gone = max(1.0 - smoothstep(wt, wt + 0.05, wn), vEdge * (1.0 - smoothstep(et, et + 0.1, wn)));
          gone *= smoothstep(0.0, 0.06, uWear);
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.18 * uWear * (1.0 - wn)), uBare * (0.8 + 0.4 * fine.b), gone) * (1.0 + (fine.b - 0.5) * uGrain.z + smear * uGrain.w) * (1.0 - 1.9 * gone * (1.0 - gone));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor + uWear * 0.25 * (1.0 - wn) + smear * 0.34 + (fine.b - 0.5) * uGrain.z, 0.42 + (fine.b - 0.5) * 0.3, gone), 0.04, 1.0);')
        /* Grain in the paint, and a step down where it has chipped off. */
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec2 rim = vec2(0.0); if (gone > 0.02 && gone < 0.98) { vec2 q = vRaw * vec2(3.0, 1.5); rim = (vec2(texture2D(uWearTex, q + vec2(0.003, 0.0)).r, texture2D(uWearTex, q + vec2(0.0, 0.003)).r) - wn) * -9.0 * gone * (1.0 - gone); }\nnormal = lean(normal, vReal, (fine.xy * 2.0 - 1.0) * uGrain.y + clamp(rim, -0.5, 0.5));')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.85, gone);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - gone;');
    };
    m.customProgramCacheKey = () => 'wear';
    return m;
  };

  /* Painted textures by size. The small set stays; only a few large ones are kept. */
  const small = new Map(), large = new Map();
  const textures = (f, big) => {
    const store = big ? large : small;
    let t = store.get(f.id);
    if (t) { store.delete(f.id); store.set(f.id, t); return t; }
    const r = FINISHES.render(f, big ? 1024 : 512), mk = c => { const q = new T.CanvasTexture(c); q.colorSpace = T.SRGBColorSpace; q.wrapS = q.wrapT = T.MirroredRepeatWrapping; q.anisotropy = 8; return q; };
    t = { map: mk(r.color), light: r.light && mk(r.light) };
    store.set(f.id, t);
    if (big && store.size > 5) { const k = store.keys().next().value, o = store.get(k); store.delete(k); o.map.dispose(); if (o.light) o.light.dispose(); }
    return t;
  };
  /* The pattern number shifts the artwork, so two copies of a skin rarely look the same. */
  const shifted = (tex, p) => { const t = tex.clone(); t.offset.set((p / 1000 - 0.5) * 0.5, ((p * 7 % 1000) / 1000 - 0.5) * 0.22); t.needsUpdate = true; return t; };

  const plain = (c, m, r) => new T.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
  /* Grain of the unpainted parts: moulded polymer, brushed steel, woven handle scales. Height in red, roughness in green. */
  const grains = new Map();
  const grain = k => {
    let t = grains.get(k); if (t) return t;
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), h = new Float32Array(N * N).fill(0.5); let s = 31;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647, put = (i, j, v) => { h[(i & 255) + (j & 255) * N] += v; };
    if (k === 'body') for (let n = 0; n < 5200; n++) { const i = r() * N | 0, j = r() * N | 0, v = 0.16 + r() * 0.26; for (const [a, b, q] of [[0, 0, 1], [1, 0, 0.7], [0, 1, 0.7], [1, 1, 0.45]]) put(i + a, j + b, v * q); }
    else if (k === 'steel') for (let n = 0; n < 3400; n++) { const i = r() * N | 0, j = r() * N | 0, l = 30 + r() * 150 | 0, v = (r() - 0.5) * 0.14; for (let a = 0; a < l; a++) put(i + a, j, v * Math.sin(a / l * Math.PI)); }
    else for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i >> 3, b = j >> 3, over = (a + b) % 2, u = (i & 7) / 7 - 0.5, v = (j & 7) / 7 - 0.5; h[i + j * N] = 0.5 + 0.34 * Math.sqrt(Math.max(0, 1 - 3.6 * (over ? v * v : u * u))) + (r() - 0.5) * 0.08; }
    for (let i = 0; i < N * N; i++) { const v = clamp(h[i]); im.data[i * 4] = v * 255; im.data[i * 4 + 1] = 255 * clamp(k === 'steel' ? 0.8 + (v - 0.5) * 1.2 : 1.08 - v * 0.25); im.data[i * 4 + 2] = 0; im.data[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0); t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.channel = 1; t.repeat.set(...k === 'steel' ? [1.2, 2.6] : k === 'body' ? [3, 3] : [2.1, 2.1]); grains.set(k, t); return t;
  };
  const grained = (m, k, b) => { m.bumpMap = m.roughnessMap = grain(k); m.bumpScale = b; return m; };
  let glassMat;
  const partSets = new Map();
  const parts = f => {
    let p = partSets.get(f.id);
    if (!p) partSets.set(f.id, p = [grained(plain(f.b, 0.25, 0.55), 'body', 0.7), grained(plain(f.s, 1, 0.3), 'steel', 0.12), grained(plain(f.a, f.tier > 3 ? 0.6 : 0.1, 0.46), 'accent', 0.8), new T.MeshStandardMaterial({ color: 0x111111, emissive: f.g, emissiveIntensity: 1.2 }), glassMat]);
    return p;
  };
  const stock = new Map();
  /* Materials for one item. Without wear the shared showroom copy is used. */
  const materials = (f, wear, p, big) => {
    const mk = () => { const t = textures(f, big), s = p == null ? t : { map: shifted(t.map, p), light: t.light && shifted(t.light, p) }; return surface({ ...f, map: s.map, light: s.light, bare: f.s, wear }); };
    if (wear == null) { let m = stock.get(f.id); if (!m) { wear = 0.12; stock.set(f.id, m = mk()); } return [m, ...parts(f)]; }
    return [mk(), ...parts(f)];
  };
  const drop = mats => { const m = mats[0]; if (!m || !m.userData.u || [...stock.values()].includes(m)) return; if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); };

  const geos = new Map();
  const geometry = cat => { let g = geos.get(cat); if (!g) { const m = new Kit.Model(); MODELS[CATS[cat].model](m); geos.set(cat, g = m.build({ tilt: CATS[cat].tilt })); } return g; };
  /* Clothes. A reference is the id of a piece, 'set:…' for a complete set, or an outfit to see on the figure. */
  const cloths = new Map(), coats = new Map(), cloth = f => textures(FIN[f], false), coat = f => { let m = coats.get(f); if (!m) coats.set(f, m = Figure.coat(f, cloth)); return m; };
  const wearKey = o => o.c || 'on:' + Object.values(o.outfit).join('/');
  const wearGeometry = o => {
    const k = wearKey(o); let g = cloths.get(k); if (g) { cloths.delete(k); cloths.set(k, g); return g; }
    const w = o.c && WARDROBE.get(o.c); cloths.set(k, g = !w ? Figure.still(o.outfit) : w.pieces ? Figure.still(WARDROBE.outfit(w)) : Figure.piece(o.c));
    if (cloths.size > 90) { const [q, old] = cloths.entries().next().value; cloths.delete(q); old.dispose(); }
    return g;
  };
  const tierOf = ref => typeof ref === 'number' ? SKINS[ref].tier : WARDROBE.get(ref).tier;
  /* o = { skin, wear, p } for a weapon, { c } for clothes, { outfit } for the whole figure. */
  const itemMesh = (o, big) => { const s = SKINS[o.skin], g = s ? geometry(s.cat) : wearGeometry(o), m = new T.Mesh(g, s ? materials(FIN[s.finish], o.wear, o.p, big) : g.userData.fins.map(coat)); m.castShadow = false; return m; };
  const refMesh = ref => itemMesh(typeof ref === 'number' ? { skin: ref } : { c: ref });
  const animate = m => { const q = m.material[0], fx = q.userData.fx; if (!fx) return; q.emissiveIntensity = fx === 'pulse' ? 1.15 + Math.sin(time * 2.4) * 0.55 : fx === 'twinkle' ? 1.1 + Math.sin(time * 5) * 0.35 : 1.25 + Math.sin(time * 1.3) * 0.4; if (fx === 'drift' && q.emissiveMap) q.emissiveMap.offset.x = Math.sin(time * 0.25) * 0.12; };

  /* ---------- studio ---------- */
  const studio = () => {
    const s = new T.Scene(); s.background = new T.Color(0.42, 0.43, 0.45);
    const pan = (x, y, z, w, h, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i, i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    pan(0, 8, 3, 11, 4, 7); pan(-8, 3, 4, 2.4, 9, 6); pan(8, 1, 5, 1.6, 9, 5); pan(0, 2, 10, 9, 1.2, 2.2); pan(0, -8, 0, 16, 16, 0.55); pan(4, 4, -8, 4, 6, 3);
    /* Two strips below eye level, for the bevels that face down: blades, chins, undersides. */
    pan(-1, -4.2, 9, 13, 1.1, 2.6); pan(1, -8, 2.2, 13, 1.6, 3.4);
    return new T.PMREMGenerator(R).fromScene(s, 0.025).texture;
  };

  /* ---------- crates ---------- */
  const crates = [], STEP = 7.6;
  let shelf, shelfX = 0, picked = 0, pointer = { x: 0, y: 0 };
  const decal = c => {
    const k = document.createElement('canvas'), [W, H] = c.size, w = 1024, h = Math.round(w * (H * 0.62) / (W * 0.66)); k.width = w; k.height = h;
    const x = k.getContext('2d'); x.fillStyle = c.colors.ink; x.textBaseline = 'alphabetic'; x.textAlign = 'center';
    const name = c.name.toUpperCase(); let f = h * 0.62; const font = n => `900 ${n}px "Big Shoulders Stencil", "Arial Narrow", sans-serif`;
    x.font = font(f); f *= Math.min(1, w * 0.96 / x.measureText(name).width); x.font = font(f); x.fillText(name, w / 2, h * 0.36 + f * 0.36);
    const y = h * 0.86, g = h * 0.13; x.font = font(h * 0.15); x.textAlign = 'left'; x.fillText('NO. ' + (c.index + 1), w * 0.03, y + g * 0.45); x.textAlign = 'right'; x.fillText('100 SKINS', w * 0.97, y + g * 0.45);
    for (const q of [-0.6, 0.6]) { const a = w / 2 + q * g * 1.5; x.beginPath(); x.moveTo(a, y - g); x.lineTo(a + g * 0.62, y - g * 0.2); x.lineTo(a + g * 0.2, y - g * 0.2); x.lineTo(a + g * 0.2, y + g * 0.6); x.lineTo(a - g * 0.2, y + g * 0.6); x.lineTo(a - g * 0.2, y - g * 0.2); x.lineTo(a - g * 0.62, y - g * 0.2); x.fill(); }
    const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(W * 0.66, H * 0.62), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.position.set(0, H * (c.style === 'toy' || c.style === 'cooler' ? 0.6 : 0.46), c.size[2] / 2 + (c.style === 'case' ? 0.012 : 0.03)); return m;
  };
  const makeCrate = c => {
    const g = CrateModel(c), k = c.colors, wood = c.style === 'wood' || c.style === 'chest';
    const mats = [surface({ map: wood ? TEXTURES.wood(k.paint, '#2a1a0e', '#e0b983') : null, bu: wood ? 1.4 : 0, grain: wood ? 'brush' : 'grit', fine: wood ? [0.9, 0.3, 0.3, 0.4] : c.style === 'toy' || c.style === 'cooler' ? [2.2, 0.16, 0.08, 0.1] : [1.5, 0.3, 0.26, 0.6], color: wood ? 0xffffff : k.paint, m: c.style === 'steel' || c.style === 'can' ? 0.35 : 0.02, r: wood ? 0.85 : c.style === 'toy' || c.style === 'cooler' ? 0.28 : 0.55, bare: wood ? k.paint : '#9a9da1', wear: wood ? 0 : c.style === 'toy' || c.style === 'cooler' ? 0 : 0.34 }),
      plain(k.body, 0.1, 0.65), plain('#a9adb2', 1, 0.35), plain(k.accent, c.style === 'chest' ? 0.7 : 0.05, 0.5), plain('#fff', 0, 1), glassMat];
    const box = new T.Group(), body = new T.Mesh(g.body, mats), lid = new T.Mesh(g.lid, mats), hinge = new T.Group();
    hinge.position.set(0, g.H, -g.D / 2); hinge.add(lid); box.add(body, hinge, decal(c)); body.castShadow = lid.castShadow = body.receiveShadow = lid.receiveShadow = true;
    const glow = glowOf(g); box.add(glow);
    return { box, hinge, glow, g, lift(t) { hinge.rotation.x = -ease.back(t) * 1.95; }, shut() { hinge.rotation.x = 0; } };
  };
  /* Light spilling out once the lid moves. */
  const glowOf = g => {
    const glow = new T.Mesh(new T.CylinderGeometry(g.W * 0.95, g.W * 0.42, 3.4, 4, 1, true, Math.PI / 4), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { a: { value: 0 } }, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float h; uniform float a; void main(){ gl_FragColor = vec4(1.0, 1.0, 1.0, a * pow(1.0 - h, 1.6)); }' }));
    glow.scale.z = g.D / g.W; glow.position.y = g.H + 1.5; glow.visible = false; return glow;
  };

  /* Packs: printed foil. The front carries the name and three things that may be inside. */
  const label = (p, art) => {
    const k = document.createElement('canvas'), w = k.width = 768, h = k.height = Math.round(768 * p.size[1] / p.size[0]), x = k.getContext('2d'), c = p.colors, big = n => `900 ${n}px "Big Shoulders Stencil", "Arial Narrow", sans-serif`;
    x.fillStyle = c.paint; x.fillRect(0, 0, w, h); x.fillStyle = c.accent; x.fillRect(0, 0, w, h * 0.135); x.fillRect(0, h * 0.9, w, h * 0.1);
    x.save(); x.beginPath(); x.rect(0, h * 0.135, w, h * 0.765); x.clip(); x.translate(w / 2, h * 0.57); x.globalAlpha = 0.13; x.fillStyle = '#ffffff'; for (let i = 0; i < 14; i++) { x.rotate(Math.PI / 7); x.beginPath(); x.moveTo(0, 0); x.lineTo(-w * 0.17, -h); x.lineTo(w * 0.17, -h); x.fill(); } x.restore();
    x.textAlign = 'center'; x.fillStyle = c.ink; const word = p.name.replace(/ Pack$/, '').toUpperCase(); let f = h * 0.27; x.font = big(f); f *= Math.min(1, w * 0.88 / x.measureText(word).width); x.font = big(f); x.fillText(word, w / 2, h * 0.165 + f * 0.86);
    const top = h * 0.17 + f * 0.86, room = h * 0.885 - top;
    if (art) for (const [i, at, s] of p.slot ? [[0, 0.29, 0.62], [1, 0.71, 0.62], [2, 0.5, 0.86]] : [[0, 0.23, 0.86], [1, 0.77, 0.86], [2, 0.5, 1]]) { const a = art[i], H = room * s, W = H * a.width / a.height, sc = p.slot ? Math.min(1, w * (i === 2 ? 0.86 : 0.6) / W) : 1.12; x.drawImage(a, w * at - W * sc / 2, p.slot ? (i === 2 ? h * 0.885 - H * sc : top + room * 0.02) : h * 0.885 - H * sc * 0.97, W * sc, H * sc); }
    x.fillStyle = '#17150f'; x.font = '750 34px "Sofia Sans Semi Condensed", "Arial Narrow", sans-serif'; x.fillText(p.slot ? '1 piece inside' : '1 complete set inside', w / 2, h * 0.9 - 14 + h * 0.05 * 0.72);
    x.globalAlpha = 0.5; for (let i = 0; i < 22; i++) x.fillRect(i * w / 22 + 5, h * 0.1335 - 2, w / 44, 4);
    return k;
  };
  const makePack = p => {
    const g = PackModel(p), map = new T.CanvasTexture(label(p)); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const foil = new T.MeshStandardMaterial({ map, metalness: 0.42, roughness: 0.3, envMapIntensity: 1.15, side: T.DoubleSide }), box = new T.Group(), tilt = new T.Group(), body = new T.Mesh(g.body, foil), strip = new T.Mesh(g.strip, foil), hinge = new T.Group();
    hinge.position.y = g.H; hinge.add(strip); tilt.add(body, hinge); box.add(tilt); body.castShadow = strip.castShadow = true; tilt.rotation.x = -0.07;
    const glow = glowOf(g); tilt.add(glow);
    /* The strip is pulled off to the right and drops. */
    const lift = t => { const k = ease.inOut(Math.min(1, t * 1.6)), f = Math.max(0, t - 0.45) / 0.55; hinge.position.set(k * 1.9, g.H + Math.sin(k * Math.PI / 2) * 0.55 - f * f * 5.5, k * 0.5); hinge.rotation.set(f * 1.4, -k * 0.5, -k * 0.95 - f * 1.2); };
    return { box, hinge, glow, g, lift, shut() { hinge.position.set(0, g.H, 0); hinge.rotation.set(0, 0, 0); }, print() { foil.map.image = label(p, p.cover.map(c => paintThumb(p.slot ? { c, w: 560, h: 400 } : { c, w: 300, h: 560 }))); foil.map.needsUpdate = true; } };
  };

  /* ---------- paper confetti ---------- */
  let bits, bitData = [], bitAt = 0;
  const burst = (x, y, n, cols, power = 1) => {
    if (calm) return;
    for (let i = 0; i < n; i++) { const b = bitData[bitAt = (bitAt + 1) % bitData.length]; const a = Math.random() * Math.PI * 2, v = (1.5 + Math.random() * 4.5) * power; Object.assign(b, { on: 1, x: x + Math.cos(a) * 0.3, y, z: (Math.random() - 0.3) * 0.8, vx: Math.cos(a) * v, vy: 2 + Math.random() * 6 * power, vz: Math.random() * 2, r: Math.random() * 6, s: 0.05 + Math.random() * 0.1, w: (Math.random() - 0.5) * 14, k: 0.5 + Math.random() }); bits.setColorAt(b.i, new T.Color(cols[i % cols.length])); }
    bits.instanceColor.needsUpdate = true;
  };
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), V2 = new T.Vector3(), E = new T.Euler();
  const stepBits = dt => { let any = false; for (const b of bitData) { if (b.on) { any = true; b.vy -= 9 * dt; b.vx *= 1 - 1.4 * dt; b.vy *= 1 - 1.1 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.w * dt; if (b.y < -7) b.on = 0; } const s = b.on ? b.s : 0; M4.compose(V.set(b.x || 0, b.y || 0, b.z || 0), Q.setFromEuler(E.set(b.r || 0, (b.r || 0) * 0.7, b.k || 0)), V2.set(s, s * 1.5, s)); bits.setMatrixAt(b.i, M4); } bits.visible = any; if (any) bits.instanceMatrix.needsUpdate = true; };

  /* ---------- camera ---------- */
  /* Fit w x h world units into the free part of the screen, between the bars. */
  const view = { x: 0, y: 0, w: 6, h: 4, tilt: 0 }, want = { ...view };
  const frame = () => {
    const fh = Math.max(140, size.h - pad.top - pad.bottom), k = Math.tan(cam.fov * Math.PI / 360), d = Math.max(view.h * size.h / fh / 2 / k, view.w / 2 / k / (size.w / size.h));
    cam.position.set(view.x, view.y + Math.sin(view.tilt) * d, Math.cos(view.tilt) * d); cam.lookAt(view.x, view.y, 0);
    cam.setViewOffset(size.w, size.h, 0, (pad.bottom - pad.top) / 2, size.w, size.h);
  };
  /* World point on z = 0 behind a screen pixel, and world units per pixel there. */
  const unit = () => { const k = Math.tan(cam.fov * Math.PI / 360) * cam.position.length() * 2 / size.h; return k; };

  /* ---------- reel ---------- */
  const SP = 3, LAND = 38, SLOTS_N = 44;
  let reel = null, plateGeo, plateMats, shadeMats, markMat;
  /* A varied but small set of skins to run past, so textures are ready before the reel starts. */
  const lineup = new Map();
  const poolFor = ci => { let p = lineup.get(ci); if (p) return p; p = BOXES[ci].pack ? BOXES[ci].tiers.map((l, t) => [...l].sort(() => Math.random() - 0.5).slice(0, 6 - t).map(q => q.pieces ? 'set:' + q.id : q.id)) : [6, 5, 4, 3, 2, 1].map((n, t) => { const o = [...Array(10).keys()]; for (let i = 9; i; i--) { const j = Math.random() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } return o.slice(0, n).map(k => CATALOG.draw(CRATES[ci].cats[k], t).id); }); lineup.set(ci, p); return p; };
  const randomSkin = ci => { let r = Math.random() * 1.06, t = 0; const o = [0.44, 0.28, 0.18, 0.09, 0.045, 0.025]; while (t < 5 && (r -= o[t]) > 0) t++; const p = poolFor(ci)[t]; return p[Math.random() * p.length | 0]; };

  const slotMesh = skin => {
    const g = new T.Group(), plate = new T.Mesh(plateGeo, plateMats[tierOf(skin)]), it = refMesh(skin), sh = new T.Group(), flat = new T.Mesh(it.geometry, shadeMats[tierOf(skin)]);
    /* The shadow is the item itself, pressed flat onto the plate. */
    flat.rotation.order = it.rotation.order; sh.add(flat); sh.scale.set(0.96, 0.96, 0.001);
    plate.position.z = -0.9; sh.position.set(0.1, -0.15, -0.88); g.add(plate, sh, it); g.userData = { it, sh, plate }; return g;
  };
  const buildReel = (ci, drops) => {
    const g = new T.Group(); scene.add(g);
    reel = { g, rows: drops.map((d, i) => ({ y: ((drops.length - 1) / 2 - i) * 2.35, x: 0, live: new Map(), last: 0, skins: Array.from({ length: SLOTS_N }, (_, k) => k === LAND ? d.c ?? d.s : randomSkin(ci)) })) };
    for (const s of [1, -1]) { const m = new T.Mesh(new T.ShapeGeometry(Kit.shape([[-0.17, 0], [0.17, 0], [0, -0.26]])), markMat); m.position.set(0, s * (drops.length * 2.35 / 2 + 0.24), 0.4); if (s < 0) m.rotation.z = Math.PI; g.add(m); }
  };
  const stepReel = () => {
    const half = view.w / 2 * Math.max(1, (size.w / size.h) / (view.w / view.h)) + SP * 1.2;
    for (const r of reel.rows) {
      const a = Math.floor((r.x - half) / SP), b = Math.ceil((r.x + half) / SP);
      for (const [k, m] of r.live) if (k < a || k > b) { reel.g.remove(m); r.live.delete(k); }
      for (let k = Math.max(a, 0); k <= Math.min(b, SLOTS_N - 1); k++) if (!r.live.has(k)) { const m = slotMesh(r.skins[k]); r.live.set(k, m); reel.g.add(m); }
      for (const [k, m] of r.live) { const d = k * SP - r.x, near = clamp(1 - Math.abs(d) / SP); m.position.set(d, r.y, 0); m.userData.it.rotation.set(0.12, -0.42 + d * 0.09, 0); m.userData.it.position.z = near * 0.35; m.userData.sh.children[0].rotation.copy(m.userData.it.rotation); m.scale.setScalar((r.hide != null && k !== LAND ? r.hide : 1) * (1 + near * 0.06)); animate(m.userData.it); }
      const at = Math.round(r.x / SP); if (at !== r.last) { r.last = at; if (cb.tick) cb.tick(r.speed || 0); }
    }
  };
  const clearReel = () => { if (reel) { scene.remove(reel.g); reel = null; } };

  /* ---------- showcase ---------- */
  let shown = [], spin = { x: 0, y: 0, vx: 0, vy: 0, zoom: 1, held: false, idle: 0 };
  const clearShow = () => { for (const s of shown) { scene.remove(s.mesh); drop(s.mesh.material); } shown = []; };
  const cb = {};

  /* ---------- thumbnails ---------- */
  let tScene, tCam, clay; const queue = [], done = new Map();
  const thumbKey = o => [o.skin ?? wearKey(o), o.bust ? 'b' : o.legs ? 'l' : '', o.clay ? 'c' : o.wear ?? '', o.p ?? '', o.w, o.h].join('|');
  const blit = (cv, src) => { cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); cv.dataset.ready = 1; };
  const paintThumb = o => {
    const m = itemMesh(o), mats = m.material; if (o.clay) m.material = o.skin == null ? clay[0] : clay;
    m.rotation.set(0.12, -0.42, 0); tScene.add(m); if (o.bust || o.legs) { m.scale.setScalar(1.95); m.position.y = o.bust ? -0.92 : 0.82; }
    const w = Math.min(o.w, canvas.width), h = Math.min(o.h, canvas.height), pr = R.getPixelRatio(), slim = o.outfit || (o.c && WARDROBE.get(o.c).pieces); tCam.aspect = w / h; tCam.position.z = Math.max(4.35, (slim ? 2.6 : 5.9) / tCam.aspect); tCam.updateProjectionMatrix();
    R.setViewport(0, 0, w / pr, h / pr); R.setScissor(0, 0, w / pr, h / pr); R.setScissorTest(true); R.clear(); R.render(tScene, tCam);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
    R.setScissorTest(false); R.setViewport(0, 0, size.w, size.h); tScene.remove(m); if (o.wear != null) drop(mats);
    return c;
  };
  const stepThumbs = () => {
    const end = performance.now() + (mode === 'off' ? 14 : 6); let n = 0;
    while (queue.length && (n++ === 0 || performance.now() < end)) { const o = queue.shift(); if (!o.cv.isConnected) continue; const k = thumbKey(o); let c = done.get(k); if (!c) { c = paintThumb(o); done.set(k, c); if (done.size > 160) done.delete(done.keys().next().value); } blit(o.cv, c); }
    return n > 0;
  };

  /* Build geometry and textures of the picked crate while nothing else is going on. */
  const warm = [];
  let printed = false;
  const prepare = ci => {
    warm.length = 0; const p = BOXES[ci];
    if (!p.pack) return prepareCrate(ci);
    if (!printed) { printed = true; const l = crates.slice(CRATES.length), i = ci - CRATES.length; for (const q of [l[i], ...l.filter((_, k) => k !== i)]) { q.printing = true; } }
    for (const q of [crates[ci], ...crates.slice(CRATES.length)]) if (q.printing) warm.push(() => { if (q.printing) { q.printing = false; q.print(); } });
    for (const t of poolFor(ci)) for (const c of t) warm.push(() => { for (const f of wearGeometry({ c }).userData.fins) { const m = coat(f); if (m.map) R.initTexture(m.map); } });
  };
  const prepareCrate = ci => { for (const c of CRATES[ci].cats) if (!geos.has(c.index)) warm.push(() => geometry(c.index)); for (const t of poolFor(ci)) for (const s of t) { const f = FIN[SKINS[s].finish]; if (!stock.has(f.id)) warm.push(() => { const m = materials(f)[0]; R.initTexture(m.map); if (m.emissiveMap) R.initTexture(m.emissiveMap); }); } };

  /* ---------- loop ---------- */
  let last = 0, sharp = 1, frameFn = null, lob = null;
  const loop = now => {
    requestAnimationFrame(loop);
    const raw = Math.min(0.05, (now - last) / 1000 || 0), dt = raw * speed; last = now; time += raw; uTime.value = time;
    for (const t of [...tweens]) { t.t += dt; const k = clamp(t.t / t.d); t.fn(k); if (k === 1) { tweens.delete(t); t.ok(); } }
    if (queue.length) stepThumbs();
    if (warm.length && !tweens.size && !spin.held) { const end = performance.now() + 5; do warm.shift()(); while (warm.length && performance.now() < end); }
    if (mode === 'off') return;
    if (mode === 'play') { frameFn(raw); return; }

    const k = 1 - Math.exp(-raw * 6);
    for (const q of ['x', 'y', 'w', 'h', 'tilt']) view[q] = lerp(view[q], want[q], k);
    if (mode === 'shop') {
      shelfX = lerp(shelfX, picked * STEP, 1 - Math.exp(-raw * 7)); shelf.position.x = -shelfX;
      crates.forEach((c, i) => { const d = i - shelfX / STEP, on = clamp(1 - Math.abs(d)); c.box.visible = Math.abs(d) < 1.6; if (!c.busy) { c.box.rotation.y = -d * 0.42 + on * (-0.38 + Math.sin(time * 0.6) * 0.07 + pointer.x * 0.25); const s = lerp(0.8, 1, on); c.box.scale.setScalar(s); } });
    }
    if (mode === 'lobby') lob.step(raw, time, pointer);
    if (reel) stepReel();
    if (shown.length) {
      if (!spin.held) { spin.idle += raw; spin.y += spin.vy * raw; spin.x += spin.vx * raw; const f = Math.exp(-raw * 2.6); spin.vy *= f; spin.vx *= f; if (spin.idle > 2.5) { spin.x = lerp(spin.x, 0, raw * 0.8); } }
      const u = unit();
      for (const s of shown) {
        const r = s.box(); if (!r || !r.width) continue;
        const px = r.left + r.width / 2, py = r.top + r.height / 2, tx = (px - size.w / 2) * u + view.x, ty = (size.h / 2 - py) * u - (pad.bottom - pad.top) / 2 * u + view.y, ts = Math.min(r.width * u / 2.55, r.height * u / 1.75) * spin.zoom;
        const q = s.now ? 1 : 1 - Math.exp(-raw * 7); s.now = false; s.mesh.position.x = lerp(s.mesh.position.x, tx, q); s.mesh.position.y = lerp(s.mesh.position.y, ty, q); s.mesh.position.z = lerp(s.mesh.position.z, 0, q); s.mesh.scale.setScalar(lerp(s.mesh.scale.x, ts, q));
        s.mesh.rotation.set(0.12 + spin.x, -0.42 + spin.y + (calm ? 0 : Math.sin(time * 0.7 + s.i) * 0.22), 0); animate(s.mesh);
      }
    }
    stepBits(raw); frame(); R.render(scene, cam);
  };

  const resize = () => {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.75) * sharp;
    if (w === size.w && h === size.h && dpr === size.dpr) return;
    size = { w, h, dpr }; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); aim();
  };
  const aim = () => {
    const tall = size.w / size.h < 0.8, n = reel ? reel.rows.length : 1;
    if (mode === 'shop') { const b = BOXES[picked]; Object.assign(want, { x: 0, y: b.pack ? 1.32 : tall ? 1.05 : 1.12, w: tall ? Math.max(4.1, b.size[0] * 1.38) : Math.max(6.4, b.size[0] * 1.95), h: b.pack ? 3.62 : tall ? 3.3 : 3.15, tilt: 0.2 }); }
    if (mode === 'reel') Object.assign(want, { x: 0, y: 0, w: tall ? 4 : 10, h: n * 2.35 + 1.1, tilt: 0 });
    if (mode === 'lobby') Object.assign(want, { x: 0, y: tall ? 1.55 : 1.2, w: tall ? 8.3 : 11, h: tall ? 6.4 : 5.7, tilt: tall ? 0.66 : 0.56 });
    if (mode === 'show') Object.assign(want, { x: 0, y: 0, w: 4, h: 3, tilt: 0 });
  };
  const go = m => { mode = m; aim(); shelf.visible = m === 'shop'; floor.visible = m === 'shop' || m === 'lobby'; if (lob) lob.group.visible = m === 'lobby'; };

  return {
    cb, calm,
    init(cv) {
      canvas = cv; R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.0; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setClearColor(0, 0);
      env = studio(); wearTex = makeWear(); glassMat = new T.MeshStandardMaterial({ color: 0x1b2a3a, metalness: 0.6, roughness: 0.06 });
      const light = s => { s.environment = env; s.environmentIntensity = 0.95; const k = new T.DirectionalLight(0xfffaf0, 1.9), h = new T.HemisphereLight(0xffffff, 0xffffff, 0.35); k.position.set(-3, 7, 6); s.add(k, k.target, h); return [k, h]; };
      scene = new T.Scene(); [key, hemi] = light(scene); cam = new T.PerspectiveCamera(26, 1, 0.5, 120);
      key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 6, bottom: -4, near: 1, far: 24 }); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
      floor = new T.Mesh(new T.PlaneGeometry(60, 30), new T.ShadowMaterial({ opacity: 0.26 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      tScene = new T.Scene(); light(tScene); tCam = new T.PerspectiveCamera(24, 1.4, 0.5, 30); const cl = plain('#8b8f94', 0, 0.9), cd = plain('#6d7176', 0, 0.9); clay = [cl, cd, cl, cd, cl, cd];
      bits = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), 220); bits.frustumCulled = false; bits.visible = false; for (let i = 0; i < 220; i++) { bitData.push({ i, on: 0 }); bits.setColorAt(i, new T.Color('#fff')); } scene.add(bits);
      plateGeo = new T.ShapeGeometry(Kit.shape([[-1.4, -1.04, 0.14], [1.4, -1.04, 0.14], [1.4, 1.04, 0.14], [-1.4, 1.04, 0.14]])); plateMats = TIERS.map(t => new T.MeshBasicMaterial({ color: t.color, toneMapped: false })); shadeMats = TIERS.map(t => new T.MeshBasicMaterial({ color: new T.Color(t.color).multiplyScalar(0.62), toneMapped: false, side: T.DoubleSide })); markMat = new T.MeshBasicMaterial({ color: '#17150f', toneMapped: false });
      shelf = new T.Group(); scene.add(shelf); BOXES.forEach((c, i) => { const q = c.pack ? makePack(c) : makeCrate(c); q.box.position.x = i * STEP; shelf.add(q.box); crates.push(q); });
      size = { w: 0, h: 0, dpr: 0 }; resize(); addEventListener('resize', resize); Object.assign(view, want); requestAnimationFrame(loop);
    },
    /* Space taken by the bars above and below the scene, in pixels. */
    setPad(top, bottom) { pad = { top, bottom }; aim(); },
    pick(i, now) { picked = i; if (now) shelfX = i * STEP; aim(); hemi.groundColor.set(BOXES[i].paper); prepare(i); },
    point(x, y) { pointer = { x, y }; },
    shop() { clearReel(); clearShow(); speed = 1; go('shop'); },
    /* The lobby: a group with a step function, standing where the crates stand. */
    lobby(o) { clearReel(); clearShow(); speed = 1; if (lob !== o) { lob = o; scene.add(o.group); } const was = mode; go('lobby'); hemi.groundColor.set(o.paper); if (was !== 'lobby') Object.assign(view, want); },
    /* Hand the canvas to a match. fn(dt) draws one frame. */
    play(fn) { clearReel(); clearShow(); mode = 'play'; frameFn = fn; },
    /* Share of the full resolution to draw at, 0.4 to 1. */
    sharpen(k) { sharp = clamp(k, 0.4, 1); resize(); },
    /* What arena.js needs to draw with the same renderer and paint. */
    engine() { const made = new Map(); return { R, env, glass: glassMat, materials, drop, cloth, crate: ci => { let q = made.get(ci); if (!q) { const c = makeCrate(CRATES[ci]); c.box.remove(c.glow); made.set(ci, q = c.box); } return q.clone(); } }; },
    get size() { return size; }, get sharp() { return sharp; },
    off() { if (mode === 'show') clearShow(); clearReel(); mode = 'off'; },
    skip() { speed = 14; },
    burst,

    /* Lid up, reel out, land on the drops. Resolves when the reel has stopped. */
    async open(ci, drops, fast) {
      const c = crates[ci], cr = BOXES[ci]; speed = 1; c.busy = true;
      while (warm.length) { const end = performance.now() + 10; do warm.shift()(); while (warm.length && performance.now() < end); await new Promise(requestAnimationFrame); }
      for (const d of drops) refMesh(d.c ?? d.s);
      const y0 = c.box.rotation.y, shake = calm || fast ? 0.15 : 0.75, base = c.box.scale.x;
      if (cb.sound) cb.sound(cr.pack ? 'crackle' : 'latch');
      await tween(shake, t => { const a = calm ? 0 : t * 0.05; c.box.rotation.z = Math.sin(t * 70) * a; c.box.position.y = Math.abs(Math.sin(t * 38)) * a * 1.4; c.box.rotation.y = lerp(y0, -0.16, ease.inOut(t)); c.box.scale.setScalar(base * (1 + t * 0.06)); });
      c.box.rotation.z = c.box.position.y = 0; c.glow.visible = true; if (cb.sound) cb.sound(cr.pack ? 'rip' : 'lid');
      burst(0, c.g.H + 0.3, 46, [cr.paper, '#ffffff', cr.colors.paint, cr.colors.accent], 0.9);
      await tween(fast ? 0.3 : 0.62, t => { c.lift(t); c.glow.material.uniforms.a.value = Math.sin(Math.min(1, t * 1.3) * Math.PI / 2) * 0.75; });
      buildReel(ci, drops); mode = 'reel'; aim(); floor.visible = false; reel.g.position.y = 0; reel.g.scale.setScalar(0.01);
      const from = { p: c.box.position.y }; const D = calm || fast ? 0.7 : 5.6;
      const runs = reel.rows.map((r, i) => { const end = LAND * SP + (Math.random() - 0.5) * SP * 0.74, d = D + i * (fast ? 0.15 : 0.7), start = calm || fast ? end - SP * 7 : 0; let p = start; return tween(d, t => { const q = lerp(start, end, 1 - (1 - t) ** 3.6); r.speed = Math.abs(q - p); p = q; r.x = q; }).then(() => { if (cb.sound) cb.sound('land', tierOf(drops[i].c ?? drops[i].s)); return tween(0.28, t => { r.x = lerp(end, LAND * SP, ease.inOut(t)); }); }); });
      tween(0.55, t => { const q = ease.inOut(t); c.box.position.y = from.p - q * 5.5; if (cr.pack) c.box.position.z = Math.min(1, t * 6) * 1.3; c.box.scale.setScalar(base * (1 - q * 0.5)); c.glow.material.uniforms.a.value = 0.75 * (1 - q); reel.g.scale.setScalar(ease.out(t)); }).then(() => { shelf.visible = false; c.box.position.y = c.box.position.z = 0; c.shut(); c.glow.visible = false; c.busy = false; });
      await Promise.all(runs);
      speed = 1;
      /* The detailed textures are painted here, while the picture stands still. */
      for (const d of drops) if (!d.c) textures(FIN[SKINS[d.s].finish], true);
      await wait(calm || fast ? 0.1 : 0.3);
    },

    /* Put items on show. box() returns the screen rectangle each one should fill. */
    show(list, fromReel) {
      const old = fromReel && reel ? reel.rows.map(r => { const m = r.live.get(LAND); return m && { p: m.getWorldPosition(new T.Vector3()), s: m.scale.x }; }) : null;
      clearShow(); spin = { x: 0, y: 0, vx: 0, vy: 0, zoom: 1, held: false, idle: 0 };
      shown = list.map((o, i) => { const mesh = itemMesh({ wear: 0.05, p: 500, ...o }, true); scene.add(mesh); if (old && old[i]) { mesh.position.copy(old[i].p); mesh.position.z = 0.35; mesh.scale.setScalar(old[i].s); } return { mesh, box: o.box, i, now: !old }; });
      if (old) { const g = reel.rows; tween(0.3, t => g.forEach(r => { r.hide = Math.max(0.001, 1 - ease.out(t)); })).then(() => clearReel()); for (const r of g) { const m = r.live.get(LAND); if (m) { m.userData.it.visible = m.userData.sh.visible = m.userData.plate.visible = false; } } }
      else clearReel();
      go('show');
    },
    /* Swap the skin of the shown item without moving it. */
    dress(o, i = 0) { const s = shown[i]; if (!s) return; const m = itemMesh({ wear: 0.05, p: 500, ...o }, true); m.position.copy(s.mesh.position); m.scale.copy(s.mesh.scale); if (o.outfit && !calm) m.scale.multiplyScalar(0.93); scene.remove(s.mesh); drop(s.mesh.material); scene.add(m); s.mesh = m; },
    wear(v) { for (const s of shown) s.mesh.material[0].userData.u.uWear.value = v; },
    grab(on) { spin.held = on; spin.idle = 0; },
    turn(dx, dy, dt) { spin.y += dx * 0.009; spin.x = clamp(spin.x + dy * 0.007, -1.2, 1.2); spin.vy = dx * 0.009 / Math.max(dt, 0.008); spin.vx = 0; spin.idle = 0; },
    zoom(k) { spin.zoom = clamp(spin.zoom * k, 0.7, 2.6); },
    thumb(cv, o) { const k = thumbKey(o); if (done.has(k)) blit(cv, done.get(k)); else queue.push({ ...o, cv }); },
    get mode() { return mode; },
    get idle() { return !queue.length && !warm.length && !tweens.size; },
    info: () => R.info
  };
})();
