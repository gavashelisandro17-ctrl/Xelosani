/* Everything visible in the 3D scene: ground, trees, houses, characters.
   Core uses z = north; three.js looks down -z, so north is drawn at -z. */
const Models = (() => {
  const T = THREE, mats = new Map();
  const mat = (color, glow) => {
    const k = color + (glow ? 'g' : '');
    if (!mats.has(k)) mats.set(k, new T.MeshLambertMaterial({ color, flatShading: true, emissive: glow ? color : 0, emissiveIntensity: glow ? 0.8 : 0 }));
    return mats.get(k);
  };
  const G = { box: new T.BoxGeometry(1, 1, 1), ball: new T.IcosahedronGeometry(0.5, 1), smooth: new T.IcosahedronGeometry(0.5, 3), rod: new T.CylinderGeometry(0.5, 0.5, 1, 9), cone: new T.ConeGeometry(0.5, 1, 7) };

  function part(parent, geo, color, pos, size, rot, glow) {
    const m = new T.Mesh(G[geo], mat(color, glow));
    m.position.set(...pos); m.scale.set(...size);
    if (rot) m.rotation.set(...rot);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  // ------------------------------------------------------------------ world
  function world(map, scene) {
    ground(map, scene);
    const water = new T.Mesh(new T.CircleGeometry(Core.LAKE.r * 1.2, 40), new T.MeshPhongMaterial({ color: 0x2f8fa6, specular: 0xffe2b0, shininess: 60, transparent: true, opacity: 0.86 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(Core.LAKE.x, Core.WATER, -Core.LAKE.z);
    scene.add(water);

    const at = p => new T.Vector3(p.x, map.height(p.x, p.z), -p.z);
    const trees = map.props.filter(p => p.kind === 'tree'), pines = trees.filter((_, i) => i % 5 < 2), oaks = trees.filter((_, i) => i % 5 >= 2);
    const crowns = [0x5f9a3c, 0x78ab40, 0x4b8a44, 0xd39a3a];
    many(scene, G.rod, 0x6b4a30, trees, at, [0, 1.2, 0], [0.42, 3, 0.42]);
    many(scene, G.ball, crowns, oaks, at, [0, 3.5, 0], [3.3, 2.7, 3.3]);
    many(scene, G.ball, crowns, oaks, at, [0.5, 4.8, 0.2], [2.2, 2, 2.2]);
    many(scene, G.ball, crowns, oaks, at, [-0.9, 3.9, 0.5], [1.9, 1.7, 1.9]);
    const pine = [0x2f6b4a, 0x387a4e, 0x2a5f49];
    many(scene, G.cone, pine, pines, at, [0, 2.7, 0], [3.2, 2.8, 3.2]);
    many(scene, G.cone, pine, pines, at, [0, 4.2, 0], [2.5, 2.5, 2.5]);
    many(scene, G.cone, pine, pines, at, [0, 5.6, 0], [1.6, 2.1, 1.6]);
    const rocks = map.props.filter(p => p.kind === 'rock');
    many(scene, G.ball, [0x8d8a84, 0x9a9388, 0x7c7f80], rocks, at, [0, 0.35, 0], [2, 1.5, 1.8]);
    many(scene, G.ball, [0x8d8a84, 0x7c7f80], rocks, at, [0.8, 0.15, 0.4], [1, 0.8, 1]);

    // Grass and flowers have no collision, so they live only here.
    const rng = Core.random(5), tufts = [], flowers = [];
    while (tufts.length < 1400 || flowers.length < 260) {
      const x = (rng() - 0.5) * 190, z = (rng() - 0.5) * 190, d = Core.len(x, z);
      if (d < 12 || d > 98 || Core.dist({ x, z }, Core.LAKE) < 22 || pathDistance(x, z) < 2.2) continue;
      const p = { x, z, yaw: rng() * 6, scale: 0.6 + rng() * 0.8 };
      if (tufts.length < 1400) tufts.push(p); else flowers.push(p);
    }
    many(scene, G.cone, [0x7fae45, 0x93b84c, 0x669a3e], tufts, at, [0, 0.2, 0], [0.22, 0.6, 0.22], false);
    many(scene, G.ball, [0xffd75e, 0xf5efe0, 0xe9657b, 0xb58be0], flowers, at, [0, 0.32, 0], [0.24, 0.18, 0.24], false);

    const roofs = [0xb9503a, 0xa8443c, 0xc4683c];
    map.props.filter(p => p.kind === 'house').forEach((p, i) => house(scene, at(p), p.yaw, roofs[i % 3]));
    well(scene);
    const seed = { yaw: 0, scale: 1 };
    for (const s of [[5, 6], [-6, 4], [4, -7]]) fire(scene, at({ x: s[0], z: s[1], ...seed }));
    return { water };
  }

  /** One instanced mesh for the same part of every prop: hundreds of trees in a few draw calls. */
  function many(scene, geo, colors, list, at, offset, size, shadow = true) {
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ flatShading: true }), list.length);
    const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), c = new T.Color(), o = new T.Vector3();
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, p.yaw);
      o.set(...offset).multiplyScalar(p.scale).applyQuaternion(q).add(at(p));
      m.compose(o, q, new T.Vector3(...size).multiplyScalar(p.scale));
      mesh.setMatrixAt(i, m);
      const set = [].concat(colors);
      mesh.setColorAt(i, c.set(set[Math.floor(p.yaw * 37) % set.length]));
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = !shadow;
    scene.add(mesh);
  }

  function pathDistance(x, z) {
    return Math.min(...Core.CAMPS.map(c => {
      const t = Math.max(0, Math.min(1, (x * c.x + z * c.z) / (c.x * c.x + c.z * c.z)));
      return Core.len(x - c.x * t, z - c.z * t);
    }));
  }

  /** Colour of the ground, shared by the 3D mesh and the minimap. */
  function groundColor(map, x, z, out) {
    const mix = (hex, t) => out.lerp(mix.c.set(hex), Math.max(0, Math.min(1, t)));
    mix.c = new T.Color();
    const n = map.noise(x * 0.09 + 90, z * 0.09), f = map.noise(x * 0.7, z * 0.7), d = Core.len(x, z);
    out.set(0x5c8f3a); mix(0x9bb04a, n);
    mix(0xb08a5a, (11 - d - n * 3) / 3);
    mix(0xb08a5a, (2.8 - pathDistance(x, z) - n) / 1.2);
    mix(0xe0c98c, (Core.LAKE.r * 1.42 - Core.dist({ x, z }, Core.LAKE) - n * 2) / 2);
    mix(0x7d8078, (d - 97 + n * 5) / 9);
    mix(0xf4efe6, (d - 119 + n * 6) / 5);
    return out.multiplyScalar(0.92 + f * 0.16);
  }

  function ground(map, scene) {
    const half = 132, cells = 180, geo = new T.PlaneGeometry(half * 2, half * 2, cells, cells).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = -pos.getZ(i);
      pos.setY(i, map.height(x, z));
      groundColor(map, x, z, c).toArray(col, i * 3);
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  function house(scene, pos, yaw, roof) {
    const g = new T.Group();
    g.position.copy(pos); g.rotation.y = Math.PI - yaw;
    part(g, 'box', 0x8f8a80, [0, 0.2, 0], [4.9, 0.6, 4.5]);
    part(g, 'box', 0xf0dfba, [0, 1.6, 0], [4.5, 2.6, 4.1]);
    for (const x of [-2.2, 2.2]) for (const z of [-2, 2]) part(g, 'box', 0x6b4a30, [x, 1.6, z], [0.24, 2.7, 0.24]);
    part(g, 'box', 0x6b4a30, [0, 2.85, 0], [4.7, 0.2, 4.3]);
    const gable = new T.Shape([new T.Vector2(-2.05, 0), new T.Vector2(2.05, 0), new T.Vector2(0, 1.75)]);
    const attic = new T.Mesh(new T.ExtrudeGeometry(gable, { depth: 4.4, bevelEnabled: false }), mat(0xf0dfba));
    attic.rotation.y = Math.PI / 2; attic.position.set(-2.2, 2.9, 0); g.add(attic);
    for (const s of [-1, 1]) part(g, 'box', roof, [0, 3.72, s * 1.2], [5.3, 0.2, 3.1], [s * 0.7, 0, 0]);
    part(g, 'box', 0x8f8a80, [1.4, 4.3, -0.7], [0.6, 1.7, 0.6]);
    part(g, 'box', 0x5a3b26, [0, 1.25, 2.08], [1, 1.9, 0.12]);
    for (const x of [-1.45, 1.45]) { part(g, 'box', 0x6b4a30, [x, 1.75, 2.06], [0.95, 0.95, 0.1]); part(g, 'box', 0xffd37a, [x, 1.75, 2.1], [0.72, 0.72, 0.1], null, true); }
    g.traverse(o => { o.receiveShadow = true; });
    scene.add(g);
  }

  function well(scene) {
    const g = new T.Group();
    part(g, 'rod', 0x9a9388, [0, 0.45, 0], [2.6, 0.9, 2.6]);
    part(g, 'rod', 0x2f7f95, [0, 0.92, 0], [2, 0.04, 2]);
    for (const x of [-1.1, 1.1]) part(g, 'box', 0x6b4a30, [x, 1.5, 0], [0.18, 2.2, 0.18]);
    for (const s of [-1, 1]) part(g, 'box', 0xb9503a, [0, 2.8, s * 0.5], [3, 0.14, 1.25], [s * 0.6, 0, 0]);
    part(g, 'rod', 0x6b4a30, [0, 2.2, 0], [0.14, 2.1, 0.14], [0, 0, Math.PI / 2]);
    scene.add(g);
  }

  function fire(scene, pos) {
    const g = new T.Group();
    g.position.copy(pos);
    part(g, 'rod', 0x6b4a30, [0, 0.9, 0], [0.14, 1.8, 0.14]);
    part(g, 'cone', 0x4a4a4a, [0, 1.85, 0], [0.5, 0.3, 0.5], [Math.PI, 0, 0]);
    part(g, 'cone', 0xffa43c, [0, 2.2, 0], [0.34, 0.7, 0.34], null, true);
    scene.add(g);
  }

  function sky(scene) {
    const geo = new T.SphereGeometry(400, 24, 16), pos = geo.attributes.position, col = [], c = new T.Color(), low = new T.Color(0xffdfae), mid = new T.Color(0x9fd0d8), top = new T.Color(0x3f86b8);
    for (let i = 0; i < pos.count; i++) {
      const h = Math.max(0, pos.getY(i) / 400);
      c.copy(low).lerp(mid, Math.min(1, h * 3.4)).lerp(top, Math.max(0, Math.min(1, h * 1.5 - 0.25)));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const dome = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -1;
    scene.add(dome);
    const rng = Core.random(3), clouds = new T.Group(), m = new T.MeshBasicMaterial({ color: 0xfff3dd, fog: false });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.28 + rng() * 0.3, d = 230 + rng() * 60, y = 75 + rng() * 45;
      for (let k = 0; k < 4; k++) {
        const b = new T.Mesh(G.ball, m);
        b.position.set(Math.sin(a) * d + (k - 1.5) * 13, y + rng() * 4, Math.cos(a) * d + rng() * 8);
        b.scale.set(26 - k * 3, 8 + rng() * 4, 14);
        clouds.add(b);
      }
    }
    scene.add(clouds);
    return { dome, clouds };
  }

  // -------------------------------------------------------------- characters (front is +z)
  function limb(rig, pos, size, color, tip) {
    const p = new T.Group();
    p.position.set(...pos);
    part(p, 'box', color, [0, -size[1] / 2, 0], size);
    if (tip) part(p, 'box', tip, [0, -size[1] + 0.06, 0.03], [size[0] * 1.15, 0.16, size[2] * 1.3]);
    rig.body.add(p); rig.limbs.push(p);
    return p;
  }

  const build = {
    player(r) {
      const b = r.body, skin = 0xeebd96, tunic = 0x2f6fae, dark = 0x274d7a, leather = 0x6a452c;
      part(b, 'box', tunic, [0, 1.12, 0], [0.56, 0.62, 0.34]);
      part(b, 'box', dark, [0, 0.78, 0], [0.62, 0.24, 0.4]);
      part(b, 'box', leather, [0, 0.9, 0], [0.6, 0.1, 0.38]);
      part(b, 'box', 0xffcf5c, [0, 0.9, 0.2], [0.13, 0.12, 0.04]);
      part(b, 'smooth', skin, [0, 1.68, 0.02], [0.44, 0.46, 0.44]);
      part(b, 'ball', 0x7a3f22, [0, 1.79, -0.05], [0.52, 0.4, 0.5]);
      for (const x of [-0.09, 0.09]) part(b, 'box', 0x2a1c14, [x, 1.68, 0.23], [0.05, 0.07, 0.03]);
      r.cape = new T.Group(); r.cape.position.set(0, 1.42, -0.19); b.add(r.cape);
      part(r.cape, 'box', 0xc8403a, [0, -0.5, 0], [0.56, 1, 0.05]);
      limb(r, [-0.16, 0.76, 0], [0.21, 0.76, 0.23], 0x4a4038, leather);
      limb(r, [0.16, 0.76, 0], [0.21, 0.76, 0.23], 0x4a4038, leather);
      r.arm = limb(r, [-0.39, 1.4, 0], [0.17, 0.62, 0.19], tunic, skin);
      const left = limb(r, [0.39, 1.4, 0], [0.17, 0.62, 0.19], tunic, skin);
      for (const x of [-0.37, 0.37]) part(b, 'ball', 0xb9c4cc, [x, 1.42, 0], [0.32, 0.24, 0.34]);
      part(r.arm, 'box', 0xe6edf2, [0, -0.58, 0.68], [0.05, 0.14, 1.05]);
      part(r.arm, 'box', 0xffcf5c, [0, -0.58, 0.14], [0.3, 0.09, 0.08]);
      part(r.arm, 'box', leather, [0, -0.58, 0], [0.07, 0.08, 0.26]);
      part(left, 'rod', 0x8a5a34, [0.13, -0.42, 0.06], [0.68, 0.07, 0.68], [0, 0, Math.PI / 2]);
      part(left, 'ball', 0xb9c4cc, [0.18, -0.42, 0.06], [0.16, 0.24, 0.24]);
    },
    slime(r) {
      part(r.body, 'smooth', 0x6fd05a, [0, 0.45, 0], [1.35, 1, 1.35]);
      part(r.body, 'smooth', 0xb4f09a, [-0.28, 0.78, 0.25], [0.28, 0.16, 0.22]);
      for (const x of [-0.2, 0.2]) { part(r.body, 'smooth', 0xffffff, [x, 0.58, 0.54], [0.25, 0.28, 0.2]); part(r.body, 'smooth', 0x1d2b1a, [x, 0.57, 0.63], [0.12, 0.16, 0.08]); }
      part(r.body, 'box', 0x2f6b2a, [0, 0.33, 0.63], [0.2, 0.05, 0.06]);
    },
    wolf(r) {
      const b = r.body, fur = 0x767b86, dark = 0x4a4e59, light = 0xc9cad0;
      part(b, 'box', fur, [0, 0.82, 0.25], [0.6, 0.62, 0.8]);
      part(b, 'box', fur, [0, 0.76, -0.4], [0.46, 0.48, 0.8]);
      part(b, 'box', dark, [0, 1.12, 0.1], [0.3, 0.14, 1.2]);
      part(b, 'box', fur, [0, 1.16, 0.82], [0.46, 0.44, 0.46], [0.15, 0, 0]);
      part(b, 'box', light, [0, 1.04, 1.16], [0.22, 0.2, 0.36]);
      part(b, 'box', 0x20222a, [0, 1.12, 1.35], [0.1, 0.09, 0.06]);
      for (const x of [-0.15, 0.15]) { part(b, 'cone', dark, [x, 1.48, 0.76], [0.18, 0.32, 0.14]); part(b, 'box', 0xffcf3f, [x * 0.85, 1.22, 1.07], [0.07, 0.05, 0.03], null, true); }
      part(b, 'cone', dark, [0, 0.98, -1.02], [0.28, 0.8, 0.28], [-2, 0, 0]);
      for (const [x, z] of [[-0.2, 0.5], [0.2, 0.5], [0.2, -0.6], [-0.2, -0.6]]) limb(r, [x, 0.62, z], [0.16, 0.62, 0.18], fur, dark);
    },
    golem(r) {
      const b = r.body, rock = 0x8c867b, dark = 0x65625c, moss = 0x6f9440, glow = 0xff8a2b;
      part(b, 'ball', rock, [0, 2.7, 0], [2.7, 2.3, 1.9]);
      part(b, 'ball', dark, [0, 1.7, 0], [1.7, 1.2, 1.4]);
      part(b, 'box', dark, [0, 3.85, 0.35], [0.95, 0.8, 0.85]);
      part(b, 'box', rock, [0, 4.2, 0.4], [1.1, 0.25, 1]);
      part(b, 'ball', moss, [-0.5, 3.65, -0.2], [1.4, 0.5, 1.2]);
      for (const x of [-0.22, 0.22]) part(b, 'box', glow, [x, 3.9, 0.79], [0.2, 0.12, 0.05], null, true);
      part(b, 'ball', glow, [0, 2.75, 0.82], [0.6, 0.6, 0.4], null, true);
      limb(r, [-0.62, 1.55, 0], [0.8, 1.55, 0.9], dark, rock);
      limb(r, [0.62, 1.55, 0], [0.8, 1.55, 0.9], dark, rock);
      for (const x of [1.65, -1.65]) { const a = limb(r, [x, 3.2, 0], [0.7, 1.5, 0.75], dark); part(a, 'ball', rock, [0, -1.8, 0.1], [1.25, 1.3, 1.25]); part(a, 'ball', rock, [0, 0, 0], [1.2, 0.9, 1.1]); }
    },
  };

  function character(kind) {
    const root = new T.Group(), body = new T.Group();
    root.add(body);
    const rig = { root, body, limbs: [], arm: null, cape: null };
    build[kind](rig);
    return rig;
  }

  return { world, sky, character, groundColor, part };
})();
