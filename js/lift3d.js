/* 3D ლიფტი: მოდელი იგება კოდით, გარე ფაილების გარეშე.
   Lift3D.hero(canvas, stage, cb)  – მოძრავი ლიფტი მთავარ ეკრანზე
   Lift3D.parts(canvas, cb)        – დაშლილი ხედი ნაწილების კატალოგისთვის */
window.Lift3D = (() => {
  const T = THREE;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lerp = (a, b, k) => a + (b - a) * k;
  const V = (x, y, z) => new T.Vector3(x, y, z);

  /* ---------- მასალები და პრიმიტივები ---------- */
  const std = (color, metalness, roughness, more) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, ...more });

  const palette = () => ({
    steel: std(0xb4bbc0, .9, .34),
    dull: std(0x7f878d, .75, .5),
    dark: std(0x26282b, .5, .55),
    yellow: std(0xffc40c, .1, .42),
    red: std(0xd3231a, .1, .45),
    white: std(0xf6f5f0, 0, .8),
    slab: std(0xdcdcd6, 0, .9),
    wood: std(0xa9683a, 0, .55),
    floor: std(0x3a3d41, .1, .8),
    leaf: std(0x2f7a45, 0, .8),
    lamp: new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d2, emissiveIntensity: 1.5 }),
    glass: std(0xd7ecf2, .1, .06, { transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide }),
  });

  const put = (g, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = !mat.transparent;
    g.add(m);
    return m;
  };
  const box = (g, mat, w, h, d, x, y, z) => put(g, new T.BoxGeometry(w, h, d), mat, x, y, z);
  const soft = (g, mat, w, h, d, x, y, z, r = .03) => put(g, new T.RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z);
  const rod = (g, mat, r, len, x, y, z, axis = 'y', seg = 28) => {
    const m = put(g, new T.CylinderGeometry(r, r, len, seg), mat, x, y, z);
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    return m;
  };
  const ring = (g, mat, r, t, x, y, z) => put(g, new T.TorusGeometry(r, t, 10, 56), mat, x, y, z);

  /* ---------- კვანძები ---------- */
  const CW = 1.24;              // საპირწონის ღერძი
  const R = CW / 2;             // შკივის რადიუსი
  const ropeZ = [-.12, -.04, .04, .12];

  function sheave(M) {
    const g = new T.Group();
    rod(g, M.yellow, R - .02, .34, 0, 0, 0, 'z', 64);
    for (const z of [-.19, .19]) ring(g, M.yellow, R, .035, 0, 0, z);
    for (const z of ropeZ) ring(g, M.dark, R - .012, .014, 0, 0, z);
    for (const s of [-1, 1]) {
      rod(g, M.dark, R * .8, .012, 0, 0, s * .172, 'z', 64);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        const b = box(g, M.yellow, R * .8, .12, .05, Math.cos(a) * R * .42, Math.sin(a) * R * .42, s * .185);
        b.rotation.z = a;
      }
      rod(g, M.steel, .13, .08, 0, 0, s * .2, 'z');
    }
    return g;
  }

  function motor(M) {
    const g = new T.Group();
    rod(g, M.dull, .4, .62, 0, 0, -.66, 'z', 48);
    for (let i = 0; i < 9; i++) ring(g, M.dull, .41, .018, 0, 0, -.9 + i * .06);
    rod(g, M.dark, .33, .16, 0, 0, -1.04, 'z', 40);
    rod(g, M.steel, .07, 1.5, 0, 0, -.35, 'z');
    rod(g, M.red, .46, .07, 0, 0, -.31, 'z', 48);          // სამუხრუჭე დისკი
    soft(g, M.dark, .3, .3, .16, 0, .5, -.31);              // მუხრუჭის ხუნდი
    soft(g, M.dark, .3, .2, .3, .28, .42, -.7);             // კლემების ყუთი
    soft(g, M.dull, .34, .36, .16, 0, -.18, .36);           // საკისრის საყრდენი
    for (const z of [-.72, .36]) box(g, M.dark, .9, .1, .2, 0, -.42, z);
    for (const x of [-.36, .36]) box(g, M.dark, .14, .2, 1.7, x, -.56, -.25);
    return g;
  }

  function doorPair(M, glass) {
    const g = new T.Group();
    g.leaf = [-1, 1].map(s => {
      const d = new T.Group();
      if (glass) {
        box(d, M.glass, .42, 2.02, .02, 0, 1.03, 0);
        for (const x of [-.215, .215]) box(d, M.steel, .03, 2.06, .035, x, 1.03, 0);
        for (const y of [.03, 2.05]) box(d, M.steel, .46, .05, .035, 0, y, 0);
      } else {
        box(d, M.steel, .455, 2.08, .03, 0, 1.04, 0);
        box(d, M.dark, .16, .9, .034, 0, 1.35, 0);
        box(d, M.dull, .455, .16, .036, 0, .09, 0);
      }
      g.add(d);
      return d;
    });
    g.open = k => g.leaf.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (.23 + .44 * k); });
    g.open(0);
    return g;
  }

  function cab(M) {
    const g = new T.Group();
    soft(g, M.dark, 1.62, .12, 1.5, 0, -.06, 0, .02);
    box(g, M.floor, 1.5, .02, 1.4, 0, .01, 0);
    box(g, M.wood, 1.5, 2.2, .04, 0, 1.1, -.71);
    for (const x of [-.375, 0, .375]) box(g, M.dark, .008, 2.2, .045, x, 1.1, -.708);
    for (const s of [-1, 1]) {
      box(g, M.glass, .02, 2.1, 1.36, s * .76, 1.1, 0);
      for (const z of [-.7, 0, .7]) box(g, M.steel, .05, 2.24, .05, s * .77, 1.12, z);
      box(g, M.steel, .05, .1, 1.45, s * .77, .06, 0);
      rod(g, M.steel, .02, 1.2, s * .69, .95, -.03, 'z', 12);
      box(g, M.steel, .29, 2.2, .04, s * .62, 1.1, .71);
    }
    rod(g, M.steel, .02, 1.3, 0, .95, -.64, 'x', 12);
    soft(g, M.dark, 1.62, .1, 1.5, 0, 2.29, 0, .02);
    box(g, M.lamp, 1.2, .02, 1.05, 0, 2.23, 0);
    // კაბინის ჩარჩო
    for (const z of [-.14, .14]) {
      box(g, M.dark, 1.86, .16, .07, 0, 2.5, z);
      box(g, M.dark, 1.86, .14, .07, 0, -.2, z);
      for (const s of [-1, 1]) box(g, M.dark, .05, 2.8, .07, s * .87, 1.15, z);
    }
    soft(g, M.steel, .34, .12, .4, 0, 2.6, 0);
    // სახურავის მოაჯირი
    for (const x of [-.72, .72]) {
      for (const z of [-.66, .66]) rod(g, M.yellow, .018, .5, x, 2.58, z, 'y', 10);
      rod(g, M.yellow, .018, 1.32, x, 2.82, 0, 'z', 10);
    }
    rod(g, M.yellow, .018, 1.44, 0, 2.82, -.66, 'x', 10);
    return g;
  }

  function operator(M) {
    const g = new T.Group();
    box(g, M.dull, 1.6, .2, .05, 0, 0, 0);
    rod(g, M.steel, .015, 1.5, 0, .04, .06, 'x', 10);
    for (const x of [-.7, .7]) rod(g, M.dark, .065, .04, x, -.02, .06, 'z');
    for (const y of [-.082, .042]) box(g, M.dark, 1.4, .012, .02, 0, y, .07);
    rod(g, M.dark, .08, .2, -.42, .2, .0, 'z');
    soft(g, M.dark, .32, .14, .1, .3, .18, .02);
    for (const x of [-.42, -.1, .1, .42]) rod(g, M.steel, .04, .03, x, .05, .09, 'z', 18);
    return g;
  }

  function counterweight(M, paint) {
    const g = new T.Group();
    for (const z of [-.5, .5]) box(g, M.dark, .16, 2.3, .06, 0, 1.15, z);
    for (const y of [.04, 2.26]) box(g, M.dark, .16, .1, 1.06, 0, y, 0);
    for (let i = 0; i < 11; i++) soft(g, paint, .2, .135, .92, 0, .18 + i * .146, 0, .015);
    soft(g, M.steel, .12, .12, .36, 0, 2.36, 0);
    return g;
  }

  function buffer(M) {
    const g = new T.Group();
    box(g, M.dark, .4, .05, .4, 0, .025, 0);
    rod(g, M.dark, .1, .4, 0, .25, 0);
    rod(g, M.steel, .055, .4, 0, .6, 0);
    for (let i = 0; i < 6; i++) { const r = ring(g, M.red, .1, .02, 0, .47 + i * .055, 0); r.rotation.x = Math.PI / 2; }
    rod(g, M.dark, .13, .05, 0, .82, 0);
    return g;
  }

  function governor(M) {
    const g = new T.Group();
    const w = new T.Group();
    ring(w, M.red, .19, .03, 0, 0, 0);
    for (let i = 0; i < 3; i++) { const b = box(w, M.red, .36, .04, .03, 0, 0, 0); b.rotation.z = i * Math.PI / 3; }
    rod(w, M.steel, .05, .1, 0, 0, 0, 'z');
    g.add(w); g.wheel = w;
    for (const z of [-.08, .08]) box(g, M.dark, .1, .34, .02, 0, -.14, z);
    box(g, M.dark, .34, .04, .24, 0, -.3, 0);
    soft(g, M.dark, .12, .1, .1, .22, -.18, 0);
    return g;
  }

  function cabinet(M) {
    const g = new T.Group();
    box(g, M.dull, .74, 1.7, .03, 0, .85, -.14);
    for (const s of [-1, 1]) box(g, M.dull, .03, 1.7, .3, s * .37, .85, 0);
    for (const y of [.015, 1.685]) box(g, M.dull, .74, .03, .3, 0, y, 0);
    const d = new T.Group();
    box(d, M.dull, .72, 1.66, .025, .36, .83, 0);
    soft(d, M.dark, .04, .2, .04, .66, .85, .03);
    d.position.set(-.37, .02, .15); d.rotation.y = -1.95;
    g.add(d);
    for (const y of [.3, .62]) box(g, M.dark, .62, .03, .04, 0, y, -.1);
    for (let i = 0; i < 5; i++) soft(g, i % 2 ? M.dark : M.white, .09, .16, .12, -.24 + i * .12, .34, -.05, .01);
    for (let i = 0; i < 12; i++) box(g, i % 4 ? M.dull : M.red, .035, .07, .06, -.26 + i * .047, .64, -.07);
    return g;
  }
  function inverter(M) {
    const g = new T.Group();
    soft(g, M.dark, .34, .52, .16, 0, 0, 0, .02);
    box(g, M.lamp, .12, .06, .01, 0, .14, .085);
    for (let i = 0; i < 6; i++) box(g, M.dull, .26, .012, .01, 0, -.04 - i * .03, .083);
    return g;
  }
  function board(M) {
    const g = new T.Group();
    box(g, M.leaf, .5, .32, .015, 0, 0, 0);
    for (const [x, y, w, h] of [[-.12, .04, .12, .12], [.1, .07, .08, .05], [.1, -.03, .1, .04], [.2, .06, .04, .1]]) box(g, M.dark, w, h, .03, x, y, .015);
    box(g, M.white, .44, .035, .04, 0, -.13, .02);
    box(g, M.white, .44, .035, .04, 0, .14, .02);
    return g;
  }

  function cop(M) {
    const g = new T.Group();
    soft(g, M.steel, .24, 1.1, .03, 0, 0, 0, .012);
    box(g, M.dark, .16, .16, .01, 0, .4, .018);
    box(g, M.red, .07, .09, .006, 0, .4, .025);
    for (let r = 0; r < 5; r++) for (const x of [-.05, .05]) {
      rod(g, M.dark, .032, .02, x, .2 - r * .1, .018, 'z', 20);
      rod(g, M.lamp, .02, .024, x, .2 - r * .1, .018, 'z', 20);
    }
    rod(g, M.red, .034, .03, 0, -.38, .018, 'z', 20);
    return g;
  }

  function curtain(M) {
    const g = new T.Group();
    for (const s of [-1, 1]) {
      soft(g, M.dark, .035, 2, .05, s * .47, 1.03, 0, .01);
      for (let i = 0; i < 16; i++) box(g, M.red, .006, .03, .02, s * .451, .13 + i * .12, 0);
    }
    return g;
  }

  function shoes(M) {
    const g = new T.Group();
    for (const s of [-1, 1]) for (const y of [0, 2.72]) {
      box(g, M.steel, .04, .2, .24, s * .92, y, 0);
      for (const z of [-.05, .05]) box(g, M.dark, .12, .16, .035, s * .99, y, z);
      rod(g, M.steel, .05, .06, s * .96, y + (y ? .14 : -.14), 0);
    }
    return g;
  }

  function safety(M) {
    const g = new T.Group();
    for (const s of [-1, 1]) {
      for (const z of [-.1, .1]) box(g, M.red, .24, .24, .07, s * .93, 0, z);
      box(g, M.dark, .12, .2, .03, s * .99, .02, -.05);
      box(g, M.dark, .12, .2, .03, s * .99, .02, .05);
      rod(g, M.steel, .018, .3, s * .84, .2, .1, 'y', 10);
    }
    rod(g, M.steel, .018, 1.7, 0, .06, .16, 'x', 10);
    return g;
  }

  function limit(M) {
    const g = new T.Group();
    soft(g, M.yellow, .12, .2, .1, 0, 0, 0, .02);
    const a = box(g, M.steel, .02, .24, .02, -.1, .1, .06); a.rotation.z = .5;
    rod(g, M.dark, .045, .03, -.16, .2, .06, 'z', 20);
    box(g, M.dull, .03, .4, .16, .08, 0, 0);
    return g;
  }

  function rail(M, h) {
    const g = new T.Group();
    box(g, M.steel, .016, h, .12, .05, h / 2, 0);
    box(g, M.steel, .08, h, .016, .01, h / 2, 0);
    return g;
  }

  function person(coat, skin, hair, tall = 1) {
    const g = new T.Group();
    const c = std(coat, 0, .85), s = std(skin, 0, .7), k = std(hair, 0, .9), p = std(0x2b2f3a, 0, .9);
    for (const x of [-.08, .08]) { put(g, new T.CapsuleGeometry(.068, .62, 4, 10), p, x, .4, 0); soft(g, k, .1, .07, .22, x, .04, .03); }
    const b = put(g, new T.CapsuleGeometry(.17, .42, 6, 16), c, 0, 1.06, 0); b.scale.z = .75;
    for (const x of [-1, 1]) { const a = put(g, new T.CapsuleGeometry(.052, .46, 4, 10), c, x * .22, 1.04, .02); a.rotation.z = x * .1; put(g, new T.SphereGeometry(.05, 10, 8), s, x * .25, .75, .03); }
    put(g, new T.CylinderGeometry(.05, .06, .1, 12), s, 0, 1.44, 0);
    put(g, new T.SphereGeometry(.115, 20, 16), s, 0, 1.57, 0);
    const h = put(g, new T.SphereGeometry(.125, 20, 16, 0, 6.3, 0, 1.5), k, 0, 1.59, -.015); h.rotation.x = -.35;
    g.scale.setScalar(tall);
    return g;
  }

  function plant(M) {
    const g = new T.Group();
    put(g, new T.CylinderGeometry(.17, .12, .32, 24), M.white, 0, .16, 0);
    for (let i = 0; i < 9; i++) {
      const l = put(g, new T.SphereGeometry(.09, 10, 8), M.leaf, 0, 0, 0);
      const a = i * 2.4, r = .05 + i * .016;
      l.scale.set(.5, 3 - i * .12, .9);
      l.position.set(Math.cos(a) * r, .62 - i * .015, Math.sin(a) * r);
      l.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5);
    }
    return g;
  }

  /* ---------- რენდერის საერთო ნაწილი ---------- */
  function stageOn(canvas, exposure) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.6 : 2));
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = exposure;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const pm = new T.PMREMGenerator(r);
    scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture;
    scene.environmentIntensity = .75;
    const sun = new T.DirectionalLight(0xfff4e0, 2.3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -8, near: 1, far: 34 });
    scene.add(sun, sun.target);
    return { r, scene, sun, cam: new T.PerspectiveCamera(30, 1, .5, 90) };
  }

  /* ციკლი მუშაობს მხოლოდ მაშინ, როცა კანვასი ჩანს */
  function loop(canvas, r, step) {
    let on = false, last = 0, raf = 0, slow = 0;
    const tick = t => {
      if (!on) return;
      const gap = (t - last) / 1000 || .016;
      last = t; step(Math.min(gap, .1), t / 1000);
      // სუსტ მოწყობილობაზე ხარისხს ვამცირებთ, რომ მოძრაობა მდოვრე დარჩეს
      slow = gap > .034 && gap < 1 ? slow + 1 : Math.max(slow - 1, 0);
      if (slow > 12 && r.getPixelRatio() > .75) { slow = 0; r.setPixelRatio(Math.max(r.getPixelRatio() * .75, .75)); }
      raf = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting === on) return;
      on = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }, { rootMargin: '80px' });
    seen.observe(canvas);
  }

  function numeral(n) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#f6f5f0'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#17181a';
    x.font = '900 250px "Noto Georgian", "Arial Narrow", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillText(n, 128, 220);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return new T.MeshStandardMaterial({ map: t, roughness: .85 });
  }

  /* ---------- მთავარი ეკრანი ---------- */
  function hero(canvas, stage, cb) {
    const N = 8, H = 3.1, TOP = N * H + .9;
    const { r, scene, sun, cam } = stageOn(canvas, 1.08);
    const M = palette();
    const xL = -1.12, xR = 1.5, zB = -.95, zF = .86;

    // შახტის კარკასი
    for (const x of [xL, xR]) for (const z of [zB, zF]) box(scene, M.dark, .09, TOP + 1.6, .09, x, TOP / 2 - .8, z);
    for (const s of [-1, 1]) { const q = rail(M, TOP + 1.4); q.position.set(s * 1.02, -1.5, 0); if (s > 0) q.rotation.y = Math.PI; scene.add(q); }
    for (const z of [-.6, .6]) box(scene, M.steel, .05, TOP + 1.4, .03, CW, TOP / 2 - .8, z);

    const doors = [];
    for (let f = 0; f < N; f++) {
      const g = new T.Group(); g.position.y = f * H; scene.add(g);
      const cx = (xL + xR) / 2, w = xR - xL;
      for (const z of [zB, zF]) box(g, M.dark, w, .09, .09, cx, -.15, z);
      for (const x of [xL, xR]) box(g, M.dark, .09, .09, zF - zB, x, -.15, 0);
      box(g, M.glass, .02, H - .1, zF - zB, xR, H / 2 - .15, -.04);
      box(g, M.glass, .02, H - .1, zF - zB, xL, H / 2 - .15, -.04);
      // სართულის ფილა და კედელი ნომრით
      box(g, M.slab, 4.7, .24, 1.75, -.85, -.12, 1.78);
      box(g, M.yellow, 4.7, .05, .02, -.85, -.03, 2.665);
      box(g, M.white, 1.9, H - .24, .14, -2.2, H / 2 - .12, .98);
      put(g, new T.PlaneGeometry(1.15, 1.15), numeral(f + 1), -2.2, 1.6, 1.056).castShadow = false;
      // კარის პორტალი
      box(g, M.steel, .2, 2.2, .1, -.57, 1.1, .92); box(g, M.steel, .2, 2.2, .1, .57, 1.1, .92);
      box(g, M.steel, 1.34, .26, .1, 0, 2.33, .92);
      box(g, M.dark, .3, .12, .02, 0, 2.33, .98);
      box(g, M.glass, .45, 2.4, .02, -.89, 1.2, .92); box(g, M.glass, .8, 2.4, .02, 1.08, 1.2, .92);
      soft(g, M.dark, .1, .26, .03, .57, 1.12, .98, .01);
      rod(g, M.lamp, .022, .02, .57, 1.17, 1, 'z', 16);
      const d = doorPair(M, true); d.position.z = .87; g.add(d); doors.push(d);
      if (f % 3 === 0) { const p = plant(M); p.position.set(1.2, 0, 1.5); p.scale.setScalar(1.35); g.add(p); }
      if (f % 3 === 1) {
        soft(g, M.wood, 1.3, .08, .4, -2.2, .46, 1.4, .02);
        for (const x of [-2.7, -1.7]) box(g, M.dark, .05, .44, .34, x, .22, 1.4);
      }
    }
    const wait = [[1, 0xd3231a, 0xe0ac86, 0x2a1a12, .98, 1.02], [2, 0x2f5d8a, 0xc98f68, 0x17181a, 1.04, -1.2], [4, 0x2f5d8a, 0xe6b793, 0x5a3218, .96, 1.3], [6, 0x33363b, 0xd7a07a, 0x8a8a8a, 1, 1.0]];
    for (const [f, c, s, h, t, x] of wait) { const p = person(c, s, h, t); p.position.set(x, f * H, 1.75); p.rotation.y = x > 0 ? -2.5 : 2.4; scene.add(p); }

    // ორმო და ბუფერები
    box(scene, M.slab, 5.2, .3, 4, -.6, -1.75, .7);
    for (const x of [0, CW]) { const b = buffer(M); b.position.set(x, -1.6, 0); b.scale.y = .8; scene.add(b); }

    // სამანქანო
    const mach = new T.Group(); mach.position.set(R, TOP + 1.35, 0); scene.add(mach);
    mach.add(motor(M)); const sh = sheave(M); mach.add(sh);
    box(scene, M.slab, 3.1, .18, 2.3, .19, TOP + .02, -.05).visible = false;
    for (const z of [-.95, .42]) box(scene, M.dark, 3, .2, .16, .19, TOP + .62, z);
    const gov = governor(M); gov.position.set(-.8, TOP + 1.03, -.25); scene.add(gov);
    const cbt = cabinet(M); cbt.position.set(-2.1, TOP - .1, 1.5); scene.add(cbt);
    box(scene, M.slab, 4.7, .24, 1.75, -.85, N * H - .12, 1.78);
    box(scene, M.yellow, 4.7, .05, .02, -.85, N * H - .03, 2.665);
    cbt.position.y = N * H;

    // კაბინა
    const car = new T.Group(); scene.add(car); car.add(cab(M));
    const cd = doorPair(M, false); cd.position.z = .76; car.add(cd);
    const op = operator(M); op.position.set(0, 2.24, .74); car.add(op);
    const panel = cop(M); panel.position.set(.62, 1.25, .68); panel.rotation.y = Math.PI; car.add(panel);
    const glow = new T.PointLight(0xffe9bd, 5, 4, 1.8); glow.position.set(0, 1.9, .1); car.add(glow);
    const p1 = person(0x1f6f78, 0xe0ac86, 0x3a2417, 1.02); p1.position.set(-.36, .02, -.2); p1.rotation.y = .25; car.add(p1);
    const p2 = person(0xd3231a, 0xe6b793, 0x7a4a22, .7); p2.position.set(.18, .02, -.3); p2.rotation.y = -.1; car.add(p2);

    const cw = counterweight(M, M.red); cw.position.x = CW; scene.add(cw);
    const ropes = new T.Group(), rCar = [], rCw = []; scene.add(ropes);
    for (const z of ropeZ) { rCar.push(rod(ropes, M.dark, .013, 1, 0, 0, z, 'y', 8)); rCw.push(rod(ropes, M.dark, .013, 1, CW, 0, z, 'y', 8)); }

    /* მართვა: რიგი, მოძრაობა, კარი */
    let y = 0, floor = 1, door = 0, mode = 'idle', trip = null, hold = 0, dir = 0, look = 0, shown = 0;
    const queue = new Set();
    const say = () => cb && cb({ floor: shown, dir, mode, queue: [...queue] });
    function call(n) {
      if (n === floor && mode !== 'move') { mode = 'opening'; hold = 0; say(); return; }
      queue.add(n); say();
    }
    function next() {
      if (!queue.size) return 0;
      const q = [...queue], near = a => a.sort((a, b) => Math.abs(a - floor) - Math.abs(b - floor))[0];
      const same = dir ? q.filter(n => (n - floor) * dir > 0) : [];
      return near(same.length ? same : q);
    }
    function depart() {
      const n = next();
      if (!n) { if (dir) { dir = 0; say(); } return; }
      dir = Math.sign(n - floor);
      trip = { a: y, b: (n - 1) * H, n, t: 0, T: calm ? .01 : 1.1 + Math.abs(n - floor) * .55 };
      mode = 'move'; say();
    }
    function run(dt) {
      if (mode === 'idle') depart();
      else if (mode === 'move') {
        trip.t = Math.min(trip.t + dt / trip.T, 1);
        const k = trip.t, e = k * k * k * (k * (6 * k - 15) + 10);
        y = lerp(trip.a, trip.b, e);
        if (k === 1) { floor = trip.n; queue.delete(floor); mode = 'opening'; hold = 0; say(); }
      } else if (mode === 'opening') {
        door = calm ? 1 : Math.min(door + dt / .75, 1);
        if (door === 1) { hold += dt; if (hold > (queue.size ? .9 : 3.2)) mode = 'closing'; }
      } else if (mode === 'closing') {
        door = calm ? 0 : Math.max(door - dt / .85, 0);
        if (door === 0) { mode = 'idle'; if (!queue.size) dir = 0; say(); }
      }
      const f = Math.round(y / H) + 1;
      if (f !== shown) { shown = f; say(); }
    }

    /* კამერა: მოდელი ჩაჯდეს stage ელემენტის ადგილას */
    let W = 0, HH = 0;
    function fit() {
      const c = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect();
      if (!c.width) return;
      W = c.width; HH = c.height;
      r.setSize(W, HH, false);
      const world = Math.max(6.6, 5.4 * s.height / s.width);   // რამდენი მეტრი ჩანს stage-ის სიმაღლეზე
      cam.fov = 2 * Math.atan(world / s.height * HH / 2 / 15) * 180 / Math.PI;
      cam.aspect = W / HH;
      cam.setViewOffset(W, HH, c.left + W / 2 - (s.left + s.width / 2), c.top + HH / 2 - (s.top + s.height / 2), W, HH);
      cam.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(fit); ro.observe(canvas); ro.observe(stage);

    let mx = 0, sx = 0;
    if (!calm) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mx = e.clientX / innerWidth - .5; }, { passive: true });

    function draw() {
      car.position.y = y;
      cd.open(door);
      doors.forEach((d, i) => d.open(Math.abs(y - i * H) < .02 ? door : 0));
      const cy = (N - 1) * H - y - .4;
      cw.position.y = cy;
      const axle = TOP + 1.35;
      const span = (m, a, b) => { m.scale.y = b - a; m.position.y = (a + b) / 2; };
      rCar.forEach(m => span(m, y + 2.6, axle)); rCw.forEach(m => span(m, cy + 2.4, axle));
      sh.rotation.z = y / R; gov.wheel.rotation.z = -y / .19;
      cam.position.set(5.2 + sx * 3, look + 3.6, 14);
      cam.lookAt(-.45, look + 1.35, .4);
      sun.position.set(7, look + 11, 9); sun.target.position.set(0, look, 0);
      r.render(scene, cam);
    }
    loop(canvas, r, dt => {
      run(dt);
      look = calm ? y : lerp(look, y, 1 - Math.exp(-dt * 4.2));
      sx = lerp(sx, mx, 1 - Math.exp(-dt * 3));
      draw();
    });
    fit(); say();
    return { call, floors: N };
  }

  /* ---------- დაშლილი ხედი ---------- */
  function parts(canvas, cb) {
    const { r, scene, sun, cam } = stageOn(canvas, 1.15);
    const root = new T.Group(); scene.add(root);
    const items = {};
    const PICK = new T.Color(0xffc40c);
    // თითო კვანძს თავისი მასალები აქვს, რომ ცალ-ცალკე გავაფერადოთ
    const add = (id, make, base, ex) => {
      const M = palette();
      M.yellow.color.set(0x9aa1a6); M.yellow.metalness = .7;
      M.red.color.set(0x5d6469); M.red.metalness = .6;
      M.leaf.color.set(0x3c5a4a); M.dark.color.set(0x4a4f54); M.dull.color.set(0x99a1a6); M.dull.metalness = .5; M.wood.color.set(0xc9c4ba);
      const g = make(M); g.position.copy(base); root.add(g);
      const mats = new Set(); g.traverse(m => { if (m.isMesh) { m.userData.id = id; mats.add(m.material); } });
      items[id] = { g, base, ex, mats: [...mats].map(m => ({ m, c: m.color.clone(), o: m.opacity, metal: m.metalness, em: m.emissiveIntensity })), pick: 0, ghost: 0 };
    };
    const two = f => M => { const g = new T.Group(); f(g, M); return g; };

    add('_cab', cab, V(0, 0, 0), V(0, 0, 0));
    add('doors', M => { const d = doorPair(M, false); d.open(.12); return d; }, V(0, 0, .77), V(0, 0, 2.1));
    add('curtain', curtain, V(0, 0, .74), V(0, 0, 1.15));
    add('operator', operator, V(0, 2.24, .76), V(0, .75, 1.5));
    add('cop', cop, V(.62, 1.25, .74), V(1.25, .1, 1.6));
    add('shoes', shoes, V(0, -.2, 0), V(0, 0, -1.1));
    add('safety', safety, V(0, -.36, 0), V(0, -.75, .5));
    add('rails', two((g, M) => { for (const s of [-1, 1]) { const q = rail(M, 5.6); q.position.x = s * 1.06; if (s > 0) q.rotation.y = Math.PI; g.add(q); } }), V(0, -1.4, 0), V(0, 0, -2));
    add('cw', M => counterweight(M, M.red), V(CW, .6, 0), V(1.15, 0, -.2));
    add('ropes', two((g, M) => { for (const z of ropeZ) { rod(g, M.dark, .016, 2, 0, 3.6, z, 'y', 8); rod(g, M.dark, .016, 1.6, CW, 3.8, z, 'y', 8); const a = put(g, new T.TorusGeometry(R, .016, 8, 40, Math.PI), M.dark, R, 4.6, z); a.castShadow = false; } }), V(0, 0, 0), V(0, .35, 0));
    add('sheave', sheave, V(R, 4.6, 0), V(0, .7, 1.1));
    add('motor', motor, V(R, 4.6, 0), V(0, .7, -.45));
    add('governor', governor, V(-.75, 4.4, -.1), V(-.75, .5, .3));
    add('limit', limit, V(-.98, 3.55, .35), V(-1.0, .2, .4));
    add('buffer', two((g, M) => { for (const x of [0, CW]) { const b = buffer(M); b.position.x = x; g.add(b); } }), V(0, -1.4, 0), V(0, -.75, .5));
    add('cabinet', cabinet, V(-2.05, 0, .1), V(-.45, 0, .2));
    add('inverter', inverter, V(-2.15, .98, .06), V(-.45, .15, 1.05));
    add('board', board, V(-2.05, 1.46, .02), V(-.45, .55, 1.05));
    add('_pit', two((g, M) => box(g, M.slab, 5, .1, 3.4, -.3, 0, .2)), V(0, -1.46, 0), V(0, -.8, .4));

    let k = calm ? 1 : 0, kT = 1, sel = null, yaw = .5, yawT = .5, W = 1, HH = 1, dirty = 3;
    const tgt = V(0, 1.6, 0), tgtT = V(0, 1.6, 0);
    let dist = 22, distT = 22;
    const bb = new T.Box3(), tmp = V(0, 0, 0);

    function aim() {
      const asp = W / HH;
      if (!sel) { tgtT.set(.05, 1.55 + .2 * kT, .2); distT = Math.max(17.4, 14.2 / asp) - 2.5 * (1 - kT); return; }
      const it = items[sel], old = it.g.position.clone();
      it.g.position.copy(it.base).addScaledVector(it.ex, kT);
      const ry = root.rotation.y; root.rotation.y = 0; root.updateMatrixWorld(true);
      bb.setFromObject(it.g); bb.getCenter(tgtT);
      const rad = bb.getSize(tmp).length() / 2;
      it.g.position.copy(old); root.rotation.y = ry;
      distT = (2.2 + rad * 4.1) * Math.max(1, .95 / asp);
    }
    function fit() {
      const b = canvas.getBoundingClientRect(); if (!b.width) return;
      W = b.width; HH = b.height; r.setSize(W, HH, false);
      cam.aspect = W / HH; cam.updateProjectionMatrix(); aim(); dirty = 3;
    }
    const ro = new ResizeObserver(fit); ro.observe(canvas);

    const select = id => { sel = items[id] ? id : null; aim(); dirty = 3; };
    const explode = v => { kT = v; aim(); dirty = 3; };

    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: yawT, far: 0 }; });
    addEventListener('pointermove', e => {
      if (!drag) return;
      drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
      yawT = drag.yaw + (e.clientX - drag.x) * .008; dirty = 3;
    });
    addEventListener('pointercancel', () => { drag = null; });
    addEventListener('pointerup', e => {
      if (!drag) return;
      const tap = drag.far < 6; drag = null;
      if (!tap || e.target !== canvas) return;
      const b = canvas.getBoundingClientRect(), ray = new T.Raycaster();
      ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
      const hit = ray.intersectObjects(root.children, true).find(h => !h.object.userData.id.startsWith('_') && !h.object.material.userData.off);
      if (hit) cb.pick(hit.object.userData.id);
    });
    canvas.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); yawT += e.key === 'ArrowLeft' ? -.25 : .25; dirty = 3;
    });

    loop(canvas, r, dt => {
      if (!dirty) return;
      const e = calm ? 1 : 1 - Math.exp(-dt * 5);
      let rest = Math.abs(kT - k) + Math.abs(yawT - yaw) + Math.abs(distT - dist) * .2 + tgt.distanceTo(tgtT);
      k = lerp(k, kT, e); yaw = lerp(yaw, yawT, calm ? 1 : e * 1.6 > 1 ? 1 : e * 1.6); dist = lerp(dist, distT, e); tgt.lerp(tgtT, e);
      for (const id in items) {
        const it = items[id];
        it.g.position.copy(it.base).addScaledVector(it.ex, k);
        const p = +(id === sel), gh = sel && id !== sel ? 1 : 0;
        rest += Math.abs(p - it.pick) + Math.abs(gh - it.ghost);
        it.pick = lerp(it.pick, p, e); it.ghost = lerp(it.ghost, gh, e);
        const fade = 1 - .88 * it.ghost;
        for (const q of it.mats) {
          q.m.color.copy(q.c).lerp(PICK, it.pick * (q.o < 1 ? .3 : .86));
          q.m.metalness = lerp(q.metal, .15, it.pick);
          q.m.opacity = q.o * fade;
          const tr = q.o < 1 || fade < .985;
          if (q.m.transparent !== tr) { q.m.transparent = tr; q.m.needsUpdate = true; }
          q.m.depthWrite = q.o === 1 && fade > .6;
          q.m.userData.off = false;
        }
        it.g.traverse(m => { if (m.isMesh) m.castShadow = it.ghost < .5 && it.mats[0].o === 1 && !m.material.transparent; });
      }
      root.rotation.y = -yaw;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const wx = tgt.x * c - tgt.z * s, wz = tgt.x * s + tgt.z * c;
      cam.position.set(wx, tgt.y + dist * .2, wz + dist * .98);
      cam.lookAt(wx, tgt.y, wz);
      sun.position.set(-5, 13, 9);
      r.render(scene, cam);
      dirty = rest > .004 ? 3 : dirty - 1;
    });
    fit();
    return { select, explode };
  }

  return { hero, parts };
})();
