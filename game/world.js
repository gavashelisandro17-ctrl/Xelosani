// The mountain pass: terrain, road, scenery, sky, weather.
'use strict';
const SKIES = {
  Morning: { top: 0x2f78c4, hor: 0xcfe4ee, sun: 0xfff1d6, dir: [.55, .62, .5], si: 3.3, hs: 0xbfdcf5, hg: 0x6d7a4c, hi: 1.15, fog: 0xbdd6e4, fd: .00036, cloud: .55, star: 0, exp: 1.0 },
  Sunset: { top: 0x3f4f92, hor: 0xffa268, sun: 0xffa25a, dir: [-.8, .2, .42], si: 4.0, hs: 0xc9a2b8, hg: 0x6a5140, hi: 1.05, fog: 0xe9a07c, fd: .00044, cloud: .7, star: .15, exp: 1.05 },
  Night: { top: 0x050b1d, hor: 0x233a5e, sun: 0xa9c4ff, dir: [-.4, .6, -.5], si: 1.5, hs: 0x7f9fd8, hg: 0x35405c, hi: 1.25, fog: 0x1c2d4b, fd: .0006, cloud: .3, star: 1, exp: 1.15, night: 1 },
  Snowfall: { top: 0x8296a8, hor: 0xdbe3e8, sun: 0xeaf2ff, dir: [.3, .7, .4], si: 1.7, hs: 0xdde8f2, hg: 0x98a2aa, hi: 1.3, fog: 0xced8df, fd: .0016, cloud: .95, star: 0, exp: .95, snow: 1 },
};
const world = { cows: [], buns: [], uniforms: { time: { value: 0 } } };

function makeWorld(scene) {
  const R = rng(7), T = track, V = THREE.Vector3;
  const vcol = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .92, ...o });

  // --- terrain
  const SIZE = 1800, SEG = 250, CELL = SIZE / SEG, W = SEG + 1, H = new Float32Array(W * W), D = new Float32Array(W * W);
  const wild = (x, z) => {
    const r = Math.hypot(x, z);
    let h = 18 + fbm(x / 210 + 40, z / 210 + 12) * 70 + smooth(-150, -420, z) * 38;
    h += smooth(480, 880, r) * (60 + 260 * ridge(x / 330 + 3, z / 330 + 8));
    h += 78 * Math.exp(-((x - 175) ** 2 + (z + 60) ** 2) / 8200);                 // the church hill
    const lake = Math.hypot((x + 40) / 1.35, z - 190) + (fbm(x / 60, z / 60, 2) - .4) * 60;
    return lerp(-14, h, smooth(70, 200, lake));
  };
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2;
    let best = 1e9, sw = 0, sy = 0;
    for (let k = 0; k < T.N; k++) { const d = (T.x[k] - x) ** 2 + (T.z[k] - z) ** 2; if (d < best) best = d; if (d < 14400) { const w = 1 / (d * d + 9); sw += w; sy += w * T.y[k]; } }
    const d = Math.sqrt(best), w = wild(x, z), n = j * W + i; D[n] = d;
    H[n] = sw ? lerp(sy / sw - .45, w, smooth(20, 95, d)) : w;
  }
  const sample = (A, x, z) => {
    const u = clamp((x + SIZE / 2) / CELL, 0, SEG - .001), v = clamp((z + SIZE / 2) / CELL, 0, SEG - .001), i = u | 0, j = v | 0, a = u - i, b = v - j;
    return lerp(lerp(A[j * W + i], A[j * W + i + 1], a), lerp(A[(j + 1) * W + i], A[(j + 1) * W + i + 1], a), b);
  };
  world.height = (x, z) => sample(H, x, z);
  const dist = (x, z) => sample(D, x, z);
  const steep = (x, z) => Math.hypot(world.height(x + 4, z) - world.height(x - 4, z), world.height(x, z + 4) - world.height(x, z - 4)) / 8;

  const land = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  for (let n = 0; n < W * W; n++) land.attributes.position.setY(n, H[n]);
  land.setAttribute('color', new THREE.BufferAttribute(new Float32Array(W * W * 3), 3));
  const ground = new THREE.Mesh(land, vcol({ roughness: 1 })); ground.receiveShadow = true; scene.add(ground);

  // --- far range, with one great snow peak to the north
  const RA = 360, RR = 34, far = new THREE.BufferGeometry(), fp = [], fi = [];
  for (let r = 0; r <= RR; r++) for (let a = 0; a <= RA; a++) {
    const t = r / RR, th = a / RA * 2 * Math.PI, rad = 950 + t * 1500, aa = a % RA / RA * 2 * Math.PI, cx = Math.cos(aa) * 5, cz = Math.sin(aa) * 5;
    const env = Math.sin(Math.PI * Math.min(1, t * 1.05)) ** .8, da = Math.abs(wrapA(aa + Math.PI / 2 - .32));
    const y = -60 + env * (150 + 560 * ridge(cx + t * 2.2 + 11, cz + t * 2.2 + 4)) + 640 * Math.exp(-((da / .2) ** 2) - ((t - .55) / .27) ** 2) + env * 130 * (ridge(cx * 5 + t * 11, cz * 5 + t * 11) - .5);
    fp.push(Math.cos(th) * rad, y, Math.sin(th) * rad);
    if (r < RR && a < RA) { const n = r * (RA + 1) + a, m = n + RA + 1; fi.push(n, n + 1, m, m, n + 1, m + 1); }
  }
  far.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); far.setIndex(fi); far.computeVertexNormals();
  far.setAttribute('color', new THREE.BufferAttribute(new Float32Array(fp.length), 3));
  const peaks = new THREE.Mesh(far, vcol({ side: THREE.DoubleSide, roughness: 1 })); scene.add(peaks);

  const C = h => new THREE.Color(h), tmp = C(0);
  world.paint = snow => {
    const g1 = C(snow ? 0xe9eff3 : 0x6f9440), g2 = C(snow ? 0xd3dfe7 : 0x4f7a35), g3 = C(snow ? 0xdde6ec : 0xa39c55), rock = C(snow ? 0x7c858d : 0x857d74), white = C(0xf6f9fb), sand = C(snow ? 0xb7c6cf : 0xb5a57c);
    const c = land.attributes.color;
    for (let n = 0; n < W * W; n++) {
      const x = n % W * CELL - SIZE / 2, z = (n / W | 0) * CELL - SIZE / 2, h = H[n], s = steep(x, z), f = fbm(x / 70, z / 70, 3);
      tmp.copy(g1).lerp(g2, smooth(.3, .55, f)).lerp(g3, smooth(55, 150, h + f * 50));
      tmp.lerp(rock, smooth(.62, .95, s)).lerp(white, smooth(165, 215, h + f * 70) * (1 - smooth(1.1, 1.7, s)));
      tmp.lerp(sand, 1 - smooth(1, 4, h)); tmp.multiplyScalar(.9 + hash2(n, 3) * .2);
      c.setXYZ(n, tmp.r, tmp.g, tmp.b);
    }
    c.needsUpdate = true;
    const fc = far.attributes.color, p = far.attributes.position, nn = far.attributes.normal, base = C(snow ? 0x8a969f : 0x5d6b5a);
    for (let n = 0; n < p.count; n++) { const f = noise(n * .37, n * .11) * 110; tmp.copy(base).lerp(rock, smooth(100, 260, p.getY(n) + f)).lerp(white, smooth(270, 400, p.getY(n) + f + Math.abs(nn.getY(n)) * 60)); fc.setXYZ(n, tmp.r, tmp.g, tmp.b); }
    fc.needsUpdate = true;
  };

  // --- lake
  const water = new THREE.Mesh(new THREE.PlaneGeometry(620, 460), new THREE.MeshStandardMaterial({ color: 0x1f6f80, roughness: .12, metalness: .55, transparent: true, opacity: .93 }));
  water.rotation.x = -Math.PI / 2; water.position.set(-40, 0, 190); scene.add(water); world.water = water;

  // --- ribbons along the track. sec = [[lat, dy], ...]
  const ribbon = (sec, mat, { from = 0, to = T.N, vScale = 1 / 12, off = 0 } = {}) => {
    const p = [], uv = [], ix = [], m = sec.length;
    for (let i = from; i <= to; i++) {
      const k = T.at(i), o = T.pos(k * T.ds, 0), c = Math.cos(o.h), s = Math.sin(o.h);
      sec.forEach(([lat, dy], j) => { p.push(o.x + c * lat, o.y + dy + off, o.z - s * lat); uv.push(j / (m - 1), i * T.ds * vScale); });
      if (i < to) for (let j = 0; j < m - 1; j++) { const a = (i - from) * m + j, b = a + m; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const me = new THREE.Mesh(g, mat); me.receiveShadow = true; scene.add(me); return me;
  };
  const speck = (g, w, h, n, cols, a) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[R() * cols.length | 0]; g.globalAlpha = a * R(); g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } g.globalAlpha = 1; };
  const asphalt = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#55585c'; g.fillRect(0, 0, w, h); speck(g, w, h, 16000, ['#2f3134', '#85888c', '#6d7074'], .6);
    for (const x of [.3, .7]) { const q = g.createLinearGradient((x - .13) * w, 0, (x + .13) * w, 0); q.addColorStop(0, '#0000'); q.addColorStop(.5, '#0004'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    g.fillStyle = '#f1efe6'; g.fillRect(12, 0, 9, h); g.fillRect(w - 21, 0, 9, h); g.fillRect(w / 2 - 4, 0, 8, h * .5);
  }, true);
  const gravel = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a8f78'; g.fillRect(0, 0, w, h); speck(g, w, h, 9000, ['#6e6552', '#c4b99f', '#847a64'], .9); }, true);
  world.roadMat = new THREE.MeshStandardMaterial({ map: asphalt, roughness: .82 });
  world.vergeMat = new THREE.MeshStandardMaterial({ map: gravel, roughness: 1 });
  ribbon([[-13.5, -.75], [-10.8, -.06], [-6.9, -.02]], world.vergeMat, { vScale: 1 / 4 });
  ribbon([[6.9, -.02], [10.8, -.06], [13.5, -.75]], world.vergeMat, { vScale: 1 / 4 });
  ribbon([[-HALF, 0], [HALF, 0]], world.roadMat);
  // kerbs on the inside of every real corner
  const kerbT = canvasTex(8, 64, g => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 8, 64); g.fillStyle = '#cf2027'; g.fillRect(0, 0, 8, 32); }, true), kerbM = new THREE.MeshStandardMaterial({ map: kerbT, roughness: .7 });
  for (const side of [1, -1]) for (let i = 0; i < T.N; i++) if (T.k[i] * side > .0085) { let e = i; while (e < T.N && T.k[e] * side > .0085) e++; if (e - i > 8) ribbon(side > 0 ? [[6.5, .02], [7.2, .1], [7.7, .0]] : [[-7.7, .0], [-7.2, .1], [-6.5, .02]], kerbM, { from: i, to: e, vScale: 1 / 3 }); i = e; }

  // --- the avalanche gallery (a concrete snow shed over the road)
  const gi = T.nearest(428, -110), g0 = gi - 36, g1 = gi + 36; world.gallery = [g0 * T.ds, g1 * T.ds];
  const inGallery = i => i > g0 - 1 && i < g1 + 1;
  // --- guardrails
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9ced2, metalness: .75, roughness: .38, side: THREE.DoubleSide });
  for (const s of [1, -1]) ribbon([[11.05, .42], [10.95, .52], [11.05, .62], [10.95, .72], [11.05, .82]].map(([l, y]) => [l * s, y]), steel).castShadow = true;

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(0, 0, 0, 'YXZ');
  const inst = (geo, mat, list, shadow = true) => {      // list: [x,y,z, ry, scale, hex?]
    const me = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, ry = 0, s = 1, hex], i) => { M.compose(new V(x, y, z), Q.setFromEuler(E3.set(0, ry, 0)), Array.isArray(s) ? new V(...s) : new V(s, s, s)); me.setMatrixAt(i, M); if (hex != null) me.setColorAt(i, C(hex)); });
    me.castShadow = shadow; me.receiveShadow = true; me.frustumCulled = false; scene.add(me); return me;
  };
  const posts = [], reflect = [];
  for (let i = 0; i < T.N; i += 2) for (const s of [1, -1]) { const o = T.pos(i * T.ds, 11.2 * s); posts.push([o.x, o.y + .25, o.z, o.h]); if (i % 12 === 0) { const q = T.pos(i * T.ds, 10.9 * s); reflect.push([q.x, q.y + .95, q.z, q.h, 1, s > 0 ? 0xffffff : 0xff3b30]); } }
  inst(box(.12, 1.3, .16), new THREE.MeshStandardMaterial({ color: 0x8d9398, metalness: .5, roughness: .6 }), posts, false);
  inst(box(.1, .16, .1), new THREE.MeshBasicMaterial(), reflect, false);

  const shed = [], pil = [], wall = [], lamps = [];
  for (let i = g0; i <= g1; i += 2) { const o = T.pos(i * T.ds, 0); shed.push([o.x, o.y + 7.1, o.z, o.h]); const w = T.pos(i * T.ds, -12.4); wall.push([w.x, w.y + 3, w.z, w.h]); if (i % 4 === 0) { const q = T.pos(i * T.ds, 12.3); pil.push([q.x, q.y + 3, q.z, q.h]); } if (i % 6 === 0) { const q = T.pos(i * T.ds, 0); lamps.push([q.x, q.y + 6.45, q.z, q.h]); } }
  const conc = vcol({ roughness: .95 });
  inst(build([[box(27, 1, 4.6), 0xa9a59c, 0, 0, 0], [box(27.4, .5, 4.6), 0x8d9a62, 0, .7, 0], [box(25, .5, .7), 0x8f8b83, 0, -.6, 0]]), conc, shed);
  inst(box(1, 7.4, 4.6), new THREE.MeshStandardMaterial({ color: 0x9b978e, roughness: 1 }), wall);
  inst(build([[box(1.1, 7.4, 1.1), 0xb3afa6], [box(1.4, .8, 1.5), 0xcf2027, 0, -2.2]]), conc, pil);
  world.lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 }); inst(box(1.6, .12, .5), world.lampMat, lamps, false);

  // --- trees and rocks
  const pine = build([[cyl(.22, .34, 1.8, 6), 0x5b4330, 0, .8], [cyl(0, 2.1, 3.4, 8), 0x2f5a35, 0, 3], [cyl(0, 1.65, 3, 8), 0x37683c, 0, 4.7, 0, 0, .4], [cyl(0, 1.1, 2.5, 8), 0x427545, 0, 6.3, 0, 0, .9]]);
  const leaf = build([[cyl(.2, .32, 2.6, 6), 0x6a5138, 0, 1.2], [new THREE.IcosahedronGeometry(1.8, 1), 0x7c9b3e, 0, 3.9, 0, 0, 0, 0, 1, 1.15, 1], [new THREE.IcosahedronGeometry(1.25, 1), 0x91ad48, .9, 3.3, .5], [new THREE.IcosahedronGeometry(1.1, 1), 0x6d8d38, -.9, 3.4, -.4]]);
  const rockG = build([[new THREE.IcosahedronGeometry(1, 0), 0x8b847a, 0, .3, 0, .3, .2, 0, 1, .75, 1.25], [new THREE.IcosahedronGeometry(.6, 0), 0x79736a, 1, .15, .4]]);
  const pines = [], leaves = [], rocks = [];
  for (let n = 0; n < 60000 && pines.length < 2300; n++) {
    const x = (R() - .5) * 1700, z = (R() - .5) * 1700, d = dist(x, z), y = world.height(x, z);
    if (d < 17 || y < 2.5 || y > 175 || steep(x, z) > .85 || Math.hypot(x - 175, z + 60) < 42) continue;
    const dense = fbm(x / 95 + 7, z / 95, 3); if (dense < .43 + R() * .14 || (d > 330 && R() < .5)) continue;
    const s = .8 + R() * .85; (y < 38 && R() < .35 ? leaves : pines).push([x, y - .15, z, R() * 6, [s, s * (.9 + R() * .4), s]]);
  }
  for (let n = 0; n < 4000 && rocks.length < 320; n++) { const x = (R() - .5) * 1300, z = (R() - .5) * 1300, d = dist(x, z); if (d < 15 || world.height(x, z) < -1 || d > 260) continue; const s = .5 + R() * R() * 3.6; rocks.push([x, world.height(x, z), z, R() * 6, [s, s, s]]); }
  // grass tufts and wild flowers beside the road
  const blade = (h, x, z, a) => [new THREE.ConeGeometry(.09, h, 3).translate(0, h / 2, 0), 0x6f9a3a, x, 0, z, a, x * 9];
  const tuft = f => build([blade(.8, 0, 0, .1), blade(.65, .18, .1, .35), blade(.6, -.18, .08, .3), blade(.7, .05, -.18, .3), blade(.5, -.1, -.2, .4), ...(f ? [[new THREE.IcosahedronGeometry(.13, 0), f, .1, .78, .12], [new THREE.IcosahedronGeometry(.11, 0), f, -.2, .66, .05], [new THREE.IcosahedronGeometry(.1, 0), f, .1, .7, -.24]] : [])]);
  world.treeMat = vcol();
  for (const [f, num] of [[0, 1500], [0xe2453c, 420], [0xf5c93b, 420], [0xf4f1ff, 380]]) {
    const l = []; for (let n = 0; n < num * 4 && l.length < num; n++) { const s = R() * T.L, o = T.pos(s, (R() < .5 ? 1 : -1) * (13.8 + R() * R() * 26)); if (dist(o.x, o.z) < 13.4 || (f && fbm(o.x / 30 + f % 97, o.z / 30, 2) < .42)) continue; l.push([o.x, world.height(o.x, o.z) - .05, o.z, R() * 6, .8 + R() * .9]); }
    const me = inst(tuft(f), world.treeMat, l, false); (world.tufts ||= []).push(me);
  } inst(pine, world.treeMat, pines); inst(leaf, world.treeMat, leaves); inst(rockG, vcol(), rocks);

  // --- the church on the hill, in the manner of the old Georgian domed churches
  const st = 0xd2bd95, st2 = 0xb89f76, roof = 0x7d6e63, dk = 0x3b3129;
  const gable = (w, h, d) => { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
  const arch = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; arch.push([box(.5, 3.6, .3), i % 2 ? st2 : dk, Math.sin(a) * 3.12, 17.2, Math.cos(a) * 3.12, 0, a]); }
  const church = build([[box(26, 1.4, 34), 0x9c917f, 0, -1.6], [box(9, 10, 20), st, 0, 4], [box(17, 10, 8), st, 0, 4], [gable(10, 4, 20.8), roof, 0, 9], [gable(9, 4, 17.8), roof, 0, 9, 0, 0, Math.PI / 2], [cyl(3.1, 3.1, 7, 12), st, 0, 16.5], ...arch, [cyl(.05, 3.9, 7, 12), roof, 0, 23.4], [box(.25, 2, .25), 0xe6c35c, 0, 27.6], [box(1.1, .25, .25), 0xe6c35c, 0, 27.9],
    [box(1.8, 3.6, .3), dk, 0, 1.4, 10.05], [box(.7, 2.8, .3), dk, 0, 6.2, 10.05], [box(.3, 3, .7), dk, 8.55, 5, 0], [box(.3, 3, .7), dk, -8.55, 5, 0], [box(5, 9, 5), st2, 15, 3.4, 9], [cyl(.1, 4, 4.5, 4), roof, 15, 10, 9, 0, Math.PI / 4]]);
  const cm = new THREE.Mesh(church, vcol()); cm.position.set(175, world.height(175, -60) + 1, -60); cm.rotation.y = .5; cm.castShadow = cm.receiveShadow = true; scene.add(cm);

  // --- villages: Svan watchtowers and houses
  const slit = []; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; slit.push([box(.35, 1.1, .2), dk, Math.sin(a) * 2.42, 9, Math.cos(a) * 2.42, 0, a], [box(.35, 1.1, .2), dk, Math.sin(a) * 2.2, 13, Math.cos(a) * 2.2, 0, a]); for (const o of [-1.4, 0, 1.4]) slit.push([box(.7, 1.2, .15), dk, Math.sin(a) * 2.76 + Math.cos(a) * o, 17.3, Math.cos(a) * 2.76 - Math.sin(a) * o, 0, a]); }
  const tower = build([[cyl(2.9, 3.9, 16, 4), 0xa79a86, 0, 8, 0, 0, Math.PI / 4], [box(5.4, 2.8, 5.4), 0xb8ab96, 0, 17.2], ...slit, [gable(6.2, 2, 6.2), 0x6b625a, 0, 18.6]]);
  const house = build([[box(8, 5, 6), 0xffffff, 0, 2], [gable(7.2, 2.6, 9.2), 0xa8452f, 0, 4.5, 0, 0, Math.PI / 2], [box(8.2, .2, 1.8), 0x7a5637, 0, 2.6, 3.8], ...[-3.8, -1.3, 1.3, 3.8].map(x => [box(.18, 4.4, .18), 0x7a5637, x, 2.2, 4.6]), ...[-2.5, 0, 2.5].map(x => [box(1, 1.4, .1), 0x4f8fa0, x, 3.4, 3.05]), [box(1.2, 2, .1), 0x5a3b26, 0, .9, 3.05]]);
  const towers = [], houses = [], tones = [0xefe2c8, 0xe8d3ae, 0xd9dfd8, 0xf2ebdd];
  for (const [vx, vz, nt, nh] of [[-265, -275, 4, 8], [330, 235, 1, 9], [-330, 250, 2, 9], [300, -215, 4, 4], [-95, 440, 1, 7], [-505, -90, 3, 5]])
    for (let n = 0, a = 0, b = 0; n < 500 && (a < nt || b < nh); n++) {
      const x = vx + (R() - .5) * 130, z = vz + (R() - .5) * 130, d = dist(x, z); if (d < 23 || steep(x, z) > .55 || world.height(x, z) < 3 || [...towers, ...houses].some(o => Math.hypot(o[0] - x, o[2] - z) < 14)) continue;
      const face = T.nearest(x, z), ry = Math.atan2(T.x[face] - x, T.z[face] - z); a < nt ? (a++, towers.push([x, world.height(x, z) - .8, z, ry + .3, .9 + R() * .3])) : (b++, houses.push([x, world.height(x, z), z, ry, 1, tones[R() * 4 | 0]]));
    }
  inst(tower, vcol(), towers); inst(house, vcol(), houses);

  // --- start line: gantry, chequers, crowd, flags
  const banner = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#cf2027'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'italic 800 92px "Barlow Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('JVARI PASS RALLY', w / 2, h / 2 + 6); for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) { g.fillRect(i * 16, j * 16, 16, 16); g.fillRect(w - 96 + i * 16, j * 16, 16, 16); } });
  const flag = canvasTex(192, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8112d'; g.fillRect(w / 2 - 12, 0, 24, h); g.fillRect(0, h / 2 - 12, w, 24); for (const x of [.22, .78]) for (const y of [.2, .8]) { g.fillRect(x * w - 14, y * h - 4, 28, 8); g.fillRect(x * w - 4, y * h - 14, 8, 28); } });
  const gan = new THREE.Group(), so = T.pos(0, 0); gan.position.set(so.x, so.y, so.z); gan.rotation.y = so.h; scene.add(gan);
  const frame = new THREE.Mesh(build([[box(.7, 8.4, .7), 0xe9ebec, 12, 4], [box(.7, 8.4, .7), 0xe9ebec, -12, 4], [box(25.4, 2.4, .6), 0x30353a, 0, 7.4], [box(3.4, 1, .3), 0x16181a, 0, 5.6, -.2]]), vcol({ roughness: .5 })); frame.castShadow = true; gan.add(frame);
  for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(24.4, 2.1), new THREE.MeshStandardMaterial({ map: banner, roughness: .7 })); b.position.set(0, 7.4, .33 * s); if (s < 0) b.rotation.y = Math.PI; gan.add(b); }
  world.lights = [0, 1, 2].map(i => { const l = new THREE.Mesh(new THREE.CircleGeometry(.36, 20), new THREE.MeshBasicMaterial({ color: 0x331111 })); l.rotation.y = Math.PI; l.position.set(1 - i, 5.6, -.37); gan.add(l); return l; });
  const chk = canvasTex(256, 64, g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#f6f6f2' : '#17191b'; g.fillRect(i * 16, j * 16, 16, 16); } });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: chk, roughness: .8 })); line.position.y = .03; line.receiveShadow = true; gan.add(line);
  world.flags = [];
  const pole = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: .4, roughness: .4 }), fm = new THREE.MeshStandardMaterial({ map: flag, side: THREE.DoubleSide, roughness: .8 });
  for (let i = -3; i <= 3; i++) for (const s of [1, -1]) if (i) { const o = T.pos(i * 17, 13.2 * s), p = new THREE.Mesh(cyl(.07, .09, 9), pole); p.position.set(o.x, o.y + 4, o.z); scene.add(p); const f = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.8, 8, 1).translate(1.35, 0, 0), fm); f.position.set(o.x, o.y + 7.4, o.z); f.rotation.y = .5; scene.add(f); world.flags.push(f); }
  const person = build([[cyl(.24, .3, .85, 7), 0xffffff, 0, 1.15], [new THREE.IcosahedronGeometry(.19, 1), 0xd9a582, 0, 1.8], [box(.38, .75, .26), 0x2f3b4c, 0, .38], [box(.12, .62, .12), 0xffffff, .33, 1.55, 0, 0, 0, -.5], [box(.12, .62, .12), 0xffffff, -.33, 1.55, 0, 0, 0, .5]]);
  const crowd = []; for (let i = 0; i < 210; i++) { const s = i % 2 ? 1 : -1, row = i % 3, o = T.pos(-58 + R() * 120, s * (12.7 + row * 1.1)); crowd.push([o.x, o.y - .35 + row * .1, o.z, o.h - s * Math.PI / 2 + (R() - .5) * .5, .92 + R() * .16, [0xcf2027, 0xf4f1ea, 0x2c5a8c, 0xe5b93c, 0x3f7d5b, 0x8a4a75, 0xe0763f][R() * 7 | 0]]); }
  world.crowd = inst(person, vcol(), crowd); world.crowdList = crowd;

  // --- corner arrows
  const arrow = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#cf2027'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 19; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(74 + i * 70, 12); g.lineTo(36 + i * 70, 48); g.lineTo(74 + i * 70, 84); g.stroke(); } });
  const am = new THREE.MeshStandardMaterial({ map: arrow, roughness: .5, emissiveMap: arrow, emissive: 0xffffff, emissiveIntensity: .12 }), ag = new THREE.PlaneGeometry(3.6, 1.35), ar = ag.clone(); ar.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = 1 - v; });
  for (let i = 0, last = -99; i < T.N; i++) if (Math.abs(T.k[i]) > .0125 && i - last > 7 && !inGallery(i)) { last = i; const left = T.k[i] > 0, o = T.pos(i * T.ds, left ? -11.7 : 11.7), b = new THREE.Mesh(left ? ag : ar, am); b.position.set(o.x, o.y + 1.75, o.z); b.rotation.y = o.h + Math.PI + (left ? .55 : -.55); scene.add(b); }

  // --- animals
  const cowG = h => build([[box(.85, .85, 1.7), h, 0, 1.15], [box(.87, .45, .6), 0xf3ece0, 0, 1.2, .1], [box(.45, .5, .65), h, 0, 1.6, 1.1], [box(.47, .22, .2), 0xe3b2a0, 0, 1.42, 1.38], [cyl(.02, .06, .3, 5), 0xe9e0c9, .25, 1.95, 1.05, 0, 0, -.5], [cyl(.02, .06, .3, 5), 0xe9e0c9, -.25, 1.95, 1.05, 0, 0, .5], ...[[.28, .65], [-.28, .65], [.28, -.65], [-.28, -.65]].map(([x, z]) => [box(.2, .8, .2), h, x, .38, z]), [box(.08, .8, .08), 0x4a3426, 0, 1.1, -.9, .15]]);
  for (const [f, lat, hex] of [[.17, 2, 0x8a4f2b], [.475, -3, 0x3a302b], [.63, 3, 0xa8683a], [.86, -2, 0x5c3b28]]) { const m = new THREE.Mesh(cowG(hex), vcol()); m.castShadow = true; scene.add(m); world.cows.push({ m, s: f * T.L, home: lat, lat, ph: R() * 6, hop: 0 }); }
  const sheep = build([[new THREE.IcosahedronGeometry(.55, 1), 0xf1ece0, 0, .75, 0, 0, 0, 0, .85, .8, 1.2], [box(.26, .32, .36), 0x2e2926, 0, .95, .72], ...[[.2, .35], [-.2, .35], [.2, -.35], [-.2, -.35]].map(([x, z]) => [box(.1, .5, .1), 0x2e2926, x, .25, z])]), flock = [];
  for (const [f, side] of [[.04, 1], [.3, 1], [.56, -1], [.7, 1], [.93, -1]]) for (let i = 0; i < 26; i++) { const o = T.pos(f * T.L + (R() - .5) * 44, side * (17 + R() * 20)); if (dist(o.x, o.z) > 14 && world.height(o.x, o.z) > 1) flock.push([o.x, world.height(o.x, o.z), o.z, R() * 6, .9 + R() * .3]); }
  inst(sheep, vcol(), flock);

  // --- khinkali: the dumplings that refill your nitro
  const prof = [[0, 0], [.42, .02], [.62, .16], [.66, .34], [.5, .56], [.24, .74], [.13, .86], [.2, .98], [.19, 1.08], [0, 1.12]].map(p => new THREE.Vector2(...p)), bun = new THREE.LatheGeometry(prof, 48), bp = bun.attributes.position;
  for (let i = 0; i < bp.count; i++) { const y = bp.getY(i), a = Math.atan2(bp.getX(i), bp.getZ(i)), r = 1 + .1 * Math.cos(a * 16) * smooth(.12, .5, y); bp.setX(i, bp.getX(i) * r); bp.setZ(i, bp.getZ(i) * r); }
  bun.computeVertexNormals();
  const bm = new THREE.MeshStandardMaterial({ color: 0xfff0d2, roughness: .45, emissive: 0xffd58a, emissiveIntensity: .28 }), halo = new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: .75 }), hg = new THREE.TorusGeometry(.95, .05, 6, 32).rotateX(Math.PI / 2);
  for (let i = 0; i < 15; i++) { const s = (i + .8) / 15 * T.L, o = T.pos(s, T.f(T.line, s) * .5 + [0, 3.2, -3.2][i % 3]), m = new THREE.Group(); m.add(new THREE.Mesh(bun, bm), new THREE.Mesh(hg, halo)); m.children[0].castShadow = true; m.position.set(o.x, o.y + .5, o.z); scene.add(m); world.buns.push({ m, x: o.x, z: o.z, y: o.y + .5, t: 0 }); }

  // --- hot-air balloons
  world.balloons = [];
  const env = new THREE.SphereGeometry(9, 24, 16), ep = env.attributes.position; for (let i = 0; i < ep.count; i++) { const y = ep.getY(i); if (y < 0) { const k = 1 - .62 * (-y / 9) ** 1.6; ep.setX(i, ep.getX(i) * k); ep.setZ(i, ep.getZ(i) * k); ep.setY(i, y * 1.3); } }
  for (const [x, y, z, a, b] of [[-60, 120, 60, 0xcf2027, 0xf7f3ea], [250, 165, 60, 0xe9b93a, 0x2c5a8c], [-250, 150, -150, 0xf7f3ea, 0xe0763f]]) {
    const g = env.toNonIndexed(), c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) { const t = i - i % 3, q = g.attributes.position, an = Math.atan2(q.getX(t) + q.getX(t + 1) + q.getX(t + 2), q.getZ(t) + q.getZ(t + 1) + q.getZ(t + 2)); C(Math.floor((an + Math.PI) / (Math.PI / 6)) % 2 ? a : b).toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Group(), e = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 })), k = new THREE.Mesh(box(2.2, 1.6, 2.2), new THREE.MeshStandardMaterial({ color: 0x7b5633 })); k.position.y = -16; m.add(e, k); m.position.set(x, y, z); scene.add(m); world.balloons.push({ m, y, ph: R() * 6 });
  }

  // --- sky
  const su = world.sky = { top: { value: C(0) }, hor: { value: C(0) }, sun: { value: C(0) }, dir: { value: new V(0, 1, 0) }, cloud: { value: 0 }, star: { value: 0 }, time: world.uniforms.time };
  const skyM = new THREE.ShaderMaterial({ uniforms: su, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,dir;uniform float cloud,star,time;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.65));float s=max(dot(v,normalize(dir)),0.);
c+=sun*(pow(s,900.)*7.+pow(s,60.)*.35+pow(s,7.)*.16*(1.-star));
if(star>0.&&v.y>0.){vec2 g=vec2(atan(v.x,v.z)*90.,v.y*150.);vec2 f=fract(g)-.5;float r=h(floor(g));c+=star*step(.965,r)*smoothstep(.22,0.,length(f))*(.5+.5*sin(time*2.+r*900.))*smoothstep(.02,.3,v.y)*1.4;}
if(v.y>.015){vec2 p=v.xz/(v.y+.14)*1.25+time*.004;float a=smoothstep(.86-cloud*.52,1.02-cloud*.36,fb(p)+.12*fb(p*3.));float lit=smoothstep(.2,.8,fb(p+normalize(dir).xz*.22));vec3 k=mix(mix(hor,vec3(1),.55)*mix(1.,.28,star)+sun*.18*(1.-star),mix(top,hor,.55),lit*.75);c=mix(c,k,a*smoothstep(.015,.2,v.y)*.88);}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyM); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky); world.skyMesh = sky;
  const envScene = new THREE.Scene(), es = sky.clone(); es.scale.setScalar(50); envScene.add(es, new THREE.Mesh(new THREE.CircleGeometry(48, 32).rotateX(-Math.PI / 2).translate(0, -4, 0), world.envGround = new THREE.MeshBasicMaterial({ color: 0x555555 })));

  const sun = world.sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 520 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi); scene.fog = new THREE.FogExp2(0xffffff, .0004);

  // --- falling snow, wrapped around the camera in the shader
  const sn = new Float32Array(7000 * 3).map(() => Math.random()), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sn, 3));
  const flakes = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: world.uniforms.time, cam: { value: new V() } }, vertexShader: 'uniform float time;uniform vec3 cam;varying float a;void main(){vec3 b=vec3(70.,34.,70.);vec3 p=position*b+vec3(sin(time+position.y*40.)*1.5+time*3.,-time*7.,cos(time*.8+position.x*40.)*1.5);p=mod(p-cam+b*.5,b)-b*.5+cam;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(90./-m.z+1.,14.);a=smoothstep(36.,16.,-m.z)*smoothstep(.5,3.,-m.z);}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,a*smoothstep(.5,.15,r)*.9);}' }));
  flakes.frustumCulled = false; scene.add(flakes); world.flakes = flakes;

  world.setSky = (name, renderer) => {
    const k = SKIES[name]; world.now = k;
    su.top.value.set(k.top); su.hor.value.set(k.hor); su.sun.value.set(k.sun); su.dir.value.set(...k.dir).normalize(); su.cloud.value = k.cloud; su.star.value = k.star;
    sun.color.set(k.sun); sun.intensity = k.si; hemi.color.set(k.hs); hemi.groundColor.set(k.hg); hemi.intensity = k.hi; scene.fog.color.set(k.fog); scene.fog.density = k.fd; renderer.toneMappingExposure = k.exp;
    if (world.snowy !== !!k.snow) { world.snowy = !!k.snow; world.paint(world.snowy); }
    world.roadMat.color.set(k.snow ? 0xe4ebf0 : 0xffffff); world.roadMat.roughness = k.snow ? .55 : .82; world.vergeMat.color.set(k.snow ? 0xffffff : 0xd8d2c0); world.vergeMat.map = k.snow ? null : gravel; world.vergeMat.needsUpdate = true;
    world.treeMat.color.set(0xffffff); world.treeMat.emissive.set(k.snow ? 0x9fb2bf : 0); world.treeMat.emissiveIntensity = .55; world.tufts.forEach(t => t.visible = !k.snow); water.material.color.set(k.night ? 0x10283f : k.snow ? 0xa9c3cf : 0x1f6f80); world.lampMat.color.set(k.night ? 0xfff0cc : 0xffe2b0); flakes.visible = !!k.snow;
    world.envGround.color.set(k.hg).multiplyScalar(.6);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(envScene, .02); world.env?.dispose(); world.env = rt; world.envTex = rt.texture; pm.dispose();
  };
  world.tick = (t, cam) => {
    world.uniforms.time.value = t; flakes.material.uniforms.cam.value.copy(cam.position); water.position.y = Math.sin(t * .5) * .05;
    world.flags.forEach((f, n) => { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2 - t * 6 + n) * .16 * p.getX(i)); p.needsUpdate = true; });
    world.balloons.forEach(b => { b.m.position.y = b.y + Math.sin(t * .25 + b.ph) * 6; b.m.rotation.y = t * .05; });
    if (cam.position.distanceTo(gan.position) < 220) { for (let i = 0; i < crowd.length; i++) { const [x, y, z, ry, s] = crowd[i]; M.compose(new V(x, y + Math.abs(Math.sin(t * 5 + i * 1.7)) * .22, z), Q.setFromEuler(E3.set(0, ry, 0)), new V(s, s, s)); world.crowd.setMatrixAt(i, M); } world.crowd.instanceMatrix.needsUpdate = true; }
    for (const b of world.buns) { b.m.visible = b.t <= 0; b.m.rotation.y = t * 1.6; b.m.position.y = b.y + Math.sin(t * 2.5 + b.x) * .15; }
  };
}
