/* Everything visible in the 3D scene: ground, grass, water, trees, houses, sky and characters.
   Core uses z = north; three.js looks down -z, so north is drawn at -z. */
const Models = (() => {
  const T = THREE, { tex, mat, Kit, box, ball, rod, pill, lathe, blob, D, wob, rgb, mix } = Art;
  const SUN = new T.Vector3(-46, 33, -12).normalize();
  const shared = { time: { value: 0 }, center: { value: new T.Vector2() }, sun: { value: SUN }, sunView: { value: new T.Vector3() }, hero: { value: 9 } };
  const HALF = 132, GRID = 181;

  function pathDistance(x, z) {
    return Math.min(...Core.CAMPS.map(c => {
      const t = Math.max(0, Math.min(1, (x * c.x + z * c.z) / (c.x * c.x + c.z * c.z)));
      return Core.len(x - c.x * t, z - c.z * t);
    }));
  }
  const PAL = Object.fromEntries(Object.entries({ grass: 0x4c8238, meadow: 0x7fa045, dirt: 0x9c7a52, sand: 0xcdb581, stone: 0x87837b, snow: 0xf2f1ec }).map(([k, v]) => [k, new T.Color(v)]));
  /** Colour of the ground, shared by the 3D mesh, the grass and the minimap. Returns how bare (no grass) it is, 0 to 1. */
  function groundColor(map, x, z, out) {
    let bare = 0;
    const put = (c, t) => { t = Math.max(0, Math.min(1, t)); out.lerp(PAL[c], t); if (c !== 'meadow') bare = Math.max(bare, t); };
    const n = map.noise(x * 0.09 + 90, z * 0.09), d = Core.len(x, z);
    out.copy(PAL.grass); put('meadow', n);
    put('dirt', (11 - d - n * 3) / 3);
    put('dirt', (2.8 - pathDistance(x, z) - n) / 1.2);
    put('sand', (Core.LAKE.r * 1.42 - Core.dist({ x, z }, Core.LAKE) - n * 2) / 2);
    put('stone', (d - 100 + n * 5) / 9);
    put('snow', (d - 119 + n * 6) / 5);
    return bare;
  }

  // ------------------------------------------------------------------ ground
  function ground(map, scene) {
    const geo = new T.PlaneGeometry(HALF * 2, HALF * 2, GRID - 1, GRID - 1).rotateX(-Math.PI / 2), pos = geo.attributes.position, n = pos.count;
    const col = new Float32Array(n * 3), bare = new Float32Array(n), info = new Uint16Array(n * 4), tint = new Uint8Array(n * 4), c = new T.Color(), half = T.DataUtils.toHalfFloat;
    for (let i = 0; i < n; i++) pos.setY(i, map.height(pos.getX(i), -pos.getZ(i)));
    geo.computeVertexNormals();
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), z = -pos.getZ(i);
      let b = groundColor(map, x, z, c);
      const steep = Core.smooth(0.86, 0.7, geo.attributes.normal.getY(i));
      c.lerp(PAL.stone, steep); b = Math.max(b, steep);
      c.toArray(col, i * 3); bare[i] = b;
      info[i * 4] = half(pos.getY(i)); info[i * 4 + 1] = half(b); info[i * 4 + 3] = half(1);
      const s = c.clone().convertLinearToSRGB();
      tint.set([s.r * 255, s.g * 255, s.b * 255, 255], i * 4);
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.setAttribute('bare', new T.BufferAttribute(bare, 1));
    const data = (a, type) => { const t = new T.DataTexture(a, GRID, GRID, T.RGBAFormat, type); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
    shared.info = { value: data(info, T.HalfFloatType) };
    shared.tint = { value: data(tint, T.UnsignedByteType) };
    shared.tint.value.colorSpace = T.SRGBColorSpace;

    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tA: { value: tex.turf.map }, tB: { value: tex.dirt.map }, nA: { value: tex.turf.normalMap }, nB: { value: tex.dirt.normalMap } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float bare; varying float vBare; varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBare = bare; vW = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBare; varying vec2 vW; uniform sampler2D tA, tB, nA, nB;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float b1 = dot(texture2D(tB, vW * 0.31).rgb, vec3(0.333));
          float bw = smoothstep(0.3, 0.7, vBare + (b1 - 0.6) * 0.8);
          vec3 det = mix(texture2D(tA, vW * 0.33).rgb * texture2D(tA, vW * 0.071).rgb * 1.75, texture2D(tB, vW * 0.31).rgb * texture2D(tB, vW * 0.057).rgb * 2.3, bw);
          float near = 1.0 - smoothstep(35.0, 95.0, vViewPosition.z);
          diffuseColor.rgb *= mix(vec3(0.72), det, 0.35 + 0.65 * near);`)
        .replace('#include <normal_fragment_maps>', `vec2 dn = mix(texture2D(nA, vW * 0.33).xy, texture2D(nB, vW * 0.31).xy, bw) * 2.0 - 1.0;
          normal = normalize(normal + (viewMatrix * vec4(dn.x, 0.0, dn.y, 0.0)).xyz * 0.7 * near);`);
    };
    const mesh = new T.Mesh(geo, m);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // ------------------------------------------------------------------- grass
  /** One patch of blades that wraps around the player; the graphics chip places, bends and colours each tuft. */
  function grass(scene) {
    const R = 27, COUNT = 15000, rng = Core.random(5), geo = new T.InstancedBufferGeometry(), p = [], idx = [];
    for (let b = 0; b < 5; b++) {
      const a = b * 1.256 + rng(), lean = 0.1 + rng() * 0.22, h = 0.62 + rng() * 0.38, ox = Math.sin(a * 3) * 0.13, oz = Math.cos(a * 3) * 0.13, w = 0.022, k = p.length / 3;
      for (const [t, s] of [[0, -1], [0, 1], [0.55, -0.8], [0.55, 0.8], [1, 0]]) p.push(ox + Math.cos(a) * s * w + Math.sin(a) * lean * t * t, h * t, oz - Math.sin(a) * s * w + Math.cos(a) * lean * t * t);
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    geo.setAttribute('seed', new T.InstancedBufferAttribute(Float32Array.from({ length: COUNT * 4 }, rng), 4));
    geo.setIndex(idx);
    geo.instanceCount = COUNT;
    const m = new T.MeshLambertMaterial({ side: T.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uT: shared.time, uC: shared.center, tInfo: shared.info, tTint: shared.tint, uSV: shared.sunView });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 seed; uniform float uT; uniform vec2 uC; uniform sampler2D tInfo, tTint; varying vec3 vG; varying float vH;')
        .replace('#include <begin_vertex>', `
          vec2 q = mod(seed.xy * ${R * 2}.0 - uC + ${R}.0, ${R * 2}.0) - ${R}.0 + uC;
          vec2 uvG = (q / ${HALF * 2}.0 + 0.5) * ${(GRID - 1) / GRID} + ${0.5 / GRID};
          vec4 inf = texture2D(tInfo, uvG);
          float far = length(q - uC) / ${R}.0;
          float grow = (0.32 + seed.z * 0.42) * (1.0 - smoothstep(0.22, 0.5, inf.g)) * (1.0 - smoothstep(0.7, 1.0, far));
          float an = seed.w * 6.283, ca = cos(an), sa = sin(an);
          vec3 transformed = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * vec3(1.3, 1.0, 1.3);
          transformed *= grow;
          float wind = sin(uT * 1.7 + q.x * 0.35 + q.y * 0.22) * 0.5 + sin(uT * 3.9 + q.x * 1.3 + seed.z * 6.0) * 0.22 + 0.35;
          transformed.xz += vec2(0.34, 0.14) * wind * position.y * position.y * grow;
          vec2 away = q - uC; float push = max(0.0, 1.0 - length(away) / 0.8);
          transformed.xz += normalize(away + 0.001) * push * 0.35 * position.y; transformed.y *= 1.0 - push * 0.6;
          transformed += vec3(q.x, inf.r - 0.03, q.y);
          vG = texture2D(tTint, uvG).rgb * mix(0.8, 1.25, seed.z); vH = position.y;
          if (seed.w > 0.985) vG = mix(vG, seed.z > 0.6 ? vec3(0.95, 0.75, 0.2) : seed.z > 0.3 ? vec3(0.95, 0.9, 0.85) : vec3(0.7, 0.3, 0.75), smoothstep(0.55, 0.8, vH));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; varying float vH; uniform vec3 uSV;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vG * mix(vec3(0.5, 0.55, 0.45), vec3(1.2, 1.42, 0.8), vH);')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.3, 0.35, 0.36); totalEmissiveRadiance += diffuseColor.rgb * vH * pow(max(dot(-normalize(vViewPosition), uSV), 0.0), 5.0) * 1.3;');
    };
    const mesh = new T.Mesh(geo, m);
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    scene.add(mesh);
    return k => { geo.instanceCount = Math.floor(COUNT * k); };
  }

  // ------------------------------------------------------------------- water
  const SKY = `
    float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += vn(p) * a; p = p * 2.03 + 17.1; a *= 0.5; } return s; }
    vec3 skyColor(vec3 d, vec3 sun, float t, float detail) {
      float h = max(d.y, 0.0), s = max(dot(d, sun), 0.0);
      vec3 c = mix(vec3(0.72, 0.74, 0.70), vec3(0.30, 0.52, 0.74), smoothstep(0.0, 0.3, h));
      c = mix(c, vec3(0.10, 0.25, 0.50), smoothstep(0.25, 0.95, h));
      c = mix(c, vec3(1.0, 0.72, 0.42), pow(s, 5.0) * 0.55 * (1.0 - h * 0.6));
      if (detail > 0.5 && d.y > 0.02) {
        vec2 p = d.xz / (d.y + 0.18) * 1.15 + vec2(t * 0.006, 0.0);
        float n = fbm(p), k = smoothstep(0.47, 0.72, n), lit = clamp((n - fbm(p + sun.xz * 0.14)) * 3.2 + 0.62, 0.0, 1.0);
        c = mix(c, mix(vec3(0.50, 0.54, 0.62), vec3(1.25, 1.08, 0.9), lit), k * smoothstep(0.02, 0.2, d.y) * 0.92);
      }
      return c;
    }`;
  function water(scene) {
    const m = new T.ShaderMaterial({
      transparent: true, fog: true,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uT: shared.time, uS: shared.sun, tInfo: shared.info },
      vertexShader: `varying vec3 vP; #include <fog_pars_vertex>
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
        }`.replace(/; #include/g, ';\n#include').replace(/#include <fog_vertex>/, '\n#include <fog_vertex>\n'),
      fragmentShader: `varying vec3 vP; uniform float uT; uniform vec3 uS; uniform sampler2D tInfo;
        #include <fog_pars_fragment>
        ${SKY}
        float wave(vec2 p) { return vn(p * 1.1 + uT * vec2(0.35, 0.2)) + vn(p * 2.3 - uT * vec2(0.3, 0.45)) * 0.5 + vn(p * 5.1 + uT * 0.6) * 0.22; }
        void main() {
          float depth = vP.y - texture2D(tInfo, (vP.xz / ${HALF * 2}.0 + 0.5) * ${(GRID - 1) / GRID} + ${0.5 / GRID}).r;
          if (depth < 0.0) discard;
          vec2 e = vec2(0.08, 0.0); float w = wave(vP.xz);
          vec3 n = normalize(vec3((w - wave(vP.xz + e.xy)) * 1.1, 1.0, (w - wave(vP.xz + e.yx)) * 1.1));
          vec3 v = normalize(cameraPosition - vP), r = reflect(-v, n); r.y = abs(r.y);
          float f = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          vec3 deep = mix(vec3(0.10, 0.36, 0.34), vec3(0.01, 0.09, 0.13), smoothstep(0.0, 2.0, depth));
          vec3 c = mix(deep, skyColor(r, uS, uT, 1.0), f) + vec3(1.0, 0.8, 0.5) * pow(max(dot(r, uS), 0.0), 260.0) * 7.0;
          float foam = smoothstep(0.32, 0.0, depth + (vn(vP.xz * 2.2 + uT * 0.3) - 0.5) * 0.3 + sin(uT * 1.1) * 0.04);
          c = mix(c, vec3(0.9, 0.93, 0.9), foam * 0.75);
          gl_FragColor = vec4(c, max(smoothstep(0.0, 0.5, depth) * 0.72 + f * 0.4 + 0.2, foam));
          gl_FragColor.a = min(gl_FragColor.a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const mesh = new T.Mesh(new T.CircleGeometry(Core.LAKE.r * 1.35, 48).rotateX(-Math.PI / 2), m);
    mesh.position.set(Core.LAKE.x, Core.WATER, -Core.LAKE.z);
    scene.add(mesh);
  }

  // ------------------------------------------------------------------- trees
  // Leaves and branches between the camera and the hero dissolve, so the hero is always visible.
  const FADE = `float vz = vViewPosition.z; vec2 vc = vViewPosition.xy / vz;
          float keep = max(smoothstep(uHero * 0.92, uHero * 1.15, vz), smoothstep(0.28, 0.5, length(vc))) * smoothstep(0.8, 3.0, vz);
          if (keep < fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(0.0671, 0.00584)))) + 0.004) discard;`;
  function trunkMaterial() {
    const m = mat('bark').clone();
    m.onBeforeCompile = s => {
      s.uniforms.uHero = shared.hero;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHero;').replace('#include <alphatest_fragment>', FADE);
    };
    return m;
  }
  function leafMaterial(map, sway) {
    const m = new T.MeshLambertMaterial({ map, alphaTest: 0.42, side: T.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uT: shared.time, uSV: shared.sunView, uHero: shared.hero });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = instanceMatrix[3].x + instanceMatrix[3].z;
        transformed += vec3(sin(uT * 1.3 + ph + position.y), sin(uT * 2.1 + position.x * 2.0 + ph) * 0.5, cos(uT * 1.1 + ph + position.x)) * ${sway} * (0.3 + 0.7 * length(uv - 0.5));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSV; uniform float uHero;')
        .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
${FADE}`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.16, 0.19, 0.17), vec3(0.34, 0.4, 0.42), normal.y * 0.5 + 0.5); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.2, 1.1, 0.5) * pow(max(dot(-normalize(vViewPosition), uSV), 0.0), 4.0) * 0.9;');
    };
    return m;
  }
  /** Leaf cards whose normals point away from the crown's middle, so the crown is lit like one soft volume. */
  function cards(list, center) {
    const g = T.mergeGeometries(list.map(c => new T.PlaneGeometry(c.w, c.h, 1, c.bend ? 2 : 1).applyMatrix4(c.m)));
    const p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(center(p.getY(i))).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  function trunk(limbs) {
    const k = new Kit();
    for (const [a, b, ra, rb] of limbs) {
      const A = new T.Vector3(...a), B = new T.Vector3(...b), l = A.distanceTo(B), g = rod(rb, ra, l, 9, true), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * l * 0.5);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
      k.add('bark', g, 0xb39a82, A.add(B).multiplyScalar(0.5).toArray());
    }
    return k.merged()[0][1];
  }
  function treeShapes(rng) {
    const oak = v => {
      const limbs = [[[0, -0.5, 0], [0.06, 0.35, 0], 0.42, 0.25], [[0.06, 0.3, 0], [0.12, 2.3, 0.05], 0.26, 0.19], [[0.12, 2.2, 0.05], [0, 4.2, 0], 0.19, 0.07]], puffs = [[0, 4.7, 0, 1.25]];
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256 + rng() * 0.7 + v, r = 1.15 + rng() * 0.55, y = 3 + rng() * 1.1;
        limbs.push([[0.1, 1.7 + i * 0.25, 0.04], [Math.sin(a) * r, y, Math.cos(a) * r], 0.1, 0.035]);
        puffs.push([Math.sin(a) * r, y + 0.25, Math.cos(a) * r, 0.95 + rng() * 0.3]);
      }
      const list = [];
      for (const [x, y, z, r] of puffs) for (let i = 0; i < 17; i++) {
        const d = new T.Vector3(rng() - 0.5, rng() - 0.42, rng() - 0.5).normalize(), q = new T.Quaternion().setFromEuler(new T.Euler(rng() * 6, rng() * 6, rng() * 6)), s = 1.05 + rng() * 0.55;
        list.push({ w: s, h: s, m: new T.Matrix4().compose(d.multiplyScalar(r * (0.55 + rng() * 0.4)).add(new T.Vector3(x, y, z)), q, new T.Vector3(1, 0.9, 1)) });
      }
      return [trunk(limbs), cards(list, () => new T.Vector3(0, 3.3, 0))];
    };
    const pine = () => {
      const list = [], up = new T.Vector3(0, 1, 0);
      for (let k = 0; k < 11; k++) {
        const y = 1.25 + k * 0.5, r = 1.95 * Math.pow(1 - k / 11.6, 0.85), n = Math.max(4, Math.round(9 - k * 0.45));
        for (let i = 0; i < n; i++) {
          const m = new T.Matrix4().makeTranslation(0, r / 2, 0);       // the card starts at the trunk
          m.premultiply(new T.Matrix4().makeRotationX(Math.PI / 2 + 0.34 + rng() * 0.2)).premultiply(new T.Matrix4().makeRotationAxis(up, i / n * 6.283 + k * 0.9 + rng() * 0.3)).setPosition(0, 0, 0);
          const off = new T.Vector3(0, r / 2, 0).applyMatrix4(new T.Matrix4().extractRotation(m));
          m.setPosition(off.x, y + off.y, off.z);
          list.push({ w: r * 0.95, h: r * 1.05, m });
        }
      }
      for (let i = 0; i < 3; i++) list.push({ w: 0.55, h: 1.3, m: new T.Matrix4().makeRotationY(i * 1.05).multiply(new T.Matrix4().makeRotationZ(Math.PI * 0)).setPosition(0, 6.9, 0) });
      return [trunk([[[0, -0.5, 0], [0, 0.4, 0], 0.32, 0.2], [[0, 0.3, 0], [0, 6.6, 0], 0.2, 0.03]]), cards(list, y => new T.Vector3(0, y - 0.75, 0))];
    };
    return { oak: [oak(0), oak(2)], pine: [pine()] };
  }

  /** One instanced mesh for the same part of every prop: hundreds of trees in a few draw calls. */
  function many(scene, geo, material, list, at, colors, shadow = true) {
    if (!list.length) return;
    const mesh = new T.InstancedMesh(geo, material, list.length), m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), c = new T.Color();
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, p.yaw);
      mesh.setMatrixAt(i, m.compose(at(p), q, new T.Vector3(p.scale, p.scale * (0.92 + (p.yaw * 7 % 1) * 0.2), p.scale)));
      mesh.setColorAt(i, c.set(colors[Math.floor(p.yaw * 37) % colors.length]));
    });
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    scene.add(mesh);
  }

  function boulder(seed) {
    const s = seed * 5.3;
    const f = (x, y, z) => D.block(x, y, z, [0, 0.35, 0], [0.92, 0.72, 0.82], 0.36) + wob(x * 1.7 + s, y * 1.7, z * 1.7 + s) * 0.2 + Math.abs(wob(x * 3.4, y * 3.4 + s, z * 3.4)) * 0.12;
    const a = rgb(0xb5ada1), b = rgb(0x8f8a82), moss = rgb(0x6d8a3c);
    return blob(f, [-1.5, -0.8, -1.5], [1.5, 1.6, 1.5], 0.125, (x, y, z, n) => mix(mix(b, a, wob(x * 3, y * 3, z * 3) + 0.5), moss, (n[1] - 0.62) * 3 + wob(x * 5 + s, y, z * 5) * 0.8));
  }

  // ------------------------------------------------------------------ village
  function houseKit(roof) {
    const k = new Kit(), beam = 0x8a6242, dark = 0x5e4330;
    k.add('stone', box(4.75, 0.9, 4.35), 0xc4bcae, [0, 0.15, 0]);
    k.add('plaster', box(4.4, 2.5, 4), 0xf3e3c4, [0, 1.75, 0]);
    const gable = new T.Shape([new T.Vector2(-2, 0), new T.Vector2(2, 0), new T.Vector2(0, 2.15)]), attic = new T.ExtrudeGeometry(gable, { depth: 4.4, bevelEnabled: false });
    k.add('plaster', attic, 0xf3e3c4, [-2.2, 3, 0], [0, Math.PI / 2, 0]);
    for (const x of [-2.2, 2.2]) {
      for (const z of [-2, 0, 2]) k.add('wood', box(0.22, 2.6, 0.22), beam, [x, 1.75, z]);
      for (const y of [0.65, 2.98]) k.add('wood', box(0.2, 0.2, 4.3), beam, [x, y, 0]);
      for (const s of [-1, 1]) { k.add('wood', box(0.16, 2.2, 0.16), beam, [x, 1.8, s], [s * 0.72, 0, 0]); k.add('wood', box(0.18, 2.9, 0.18), beam, [x, 4, s * 1.02], [-s * 0.82, 0, 0]); }
      k.add('wood', box(0.16, 2, 0.16), beam, [x, 4, 0]);
    }
    for (const z of [-2, 2]) { for (const y of [0.65, 2.98]) k.add('wood', box(4.6, 0.2, 0.2), beam, [0, y, z]); for (const x of [-0.72, 0.72]) k.add('wood', box(0.17, 2.4, 0.17), beam, [x, 1.8, z]); }
    // Roof: overlapping rows of tiles.
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9, z = s * (2.55 * (1 - t) + 0.04), y = 2.55 + t * 2.75;
      k.add('tiles', box(5.3, 0.09, 0.5), roof, [Math.sin(i * 7) * 0.03, y, z], [s * 0.72, 0, 0]);
    }
    k.add('wood', box(5.35, 0.16, 0.22), dark, [0, 5.35, 0]);
    for (const x of [-2.6, 2.6]) for (const s of [-1, 1]) k.add('wood', box(0.1, 0.24, 3.7), dark, [x, 3.9, s * 1.33], [s * 0.823, 0, 0]);
    k.add('stone', box(0.75, 2.6, 0.75), 0xb9b0a2, [1.35, 4.8, -0.85]); k.add('stone', box(0.92, 0.18, 0.92), 0xa39a8c, [1.35, 6.05, -0.85]);
    // Door, step, porch lamp, windows with frames and flower boxes.
    k.add('wood', box(1.05, 1.95, 0.12), 0x9a5f38, [0, 1.35, 2.06]);
    for (const y of [0.85, 1.85]) k.add('metal', box(0.7, 0.07, 0.03), 0x3a3a3e, [-0.14, y, 2.14]);
    k.add('gold', ball(0.055, 10, 8), 0xd9a441, [0.36, 1.35, 2.16]);
    k.add('stone', box(1.6, 0.35, 0.8), 0xb9b0a2, [0, 0.12, 2.5]);
    const window = (x, y, z, turn) => {
      const w = new Kit();
      w.add('glow', box(0.74, 0.8, 0.05), [2, 0.92, 0.2], [0, 0, 0]);
      for (const [a, b, c, d] of [[0, 0.46, 1, 0.12], [0, -0.46, 1, 0.12], [-0.44, 0, 0.12, 0.9], [0.44, 0, 0.12, 0.9], [0, 0, 0.05, 0.8], [0, 0, 0.8, 0.05]]) w.add('wood', box(c, d, 0.1), dark, [a, b, 0.05]);
      for (const s of [-1, 1]) w.add('wood', box(0.36, 0.95, 0.06), 0x4f7a78, [s * 0.7, 0, 0.06], [0, s * -0.25, 0]);
      w.add('wood', box(1, 0.2, 0.28), beam, [0, -0.62, 0.18]);
      for (let i = 0; i < 9; i++) { w.add('cloth', ball(0.1, 7, 5), 0x4c7a34, [-0.42 + i * 0.105, -0.48, 0.18 + (i % 2) * 0.08]); w.add('cloth', ball(0.06, 7, 5), [0xe0455a, 0xf2c14a, 0xf0e6ea][i % 3], [-0.42 + i * 0.105, -0.38, 0.22 + (i % 3) * 0.04]); }
      for (const [m, g] of w.merged()) k.add(m, g, 0, [x, y, z], [0, turn, 0]);
    };
    for (const x of [-1.45, 1.45]) window(x, 1.85, 2.04, 0);
    window(2.24, 1.85, 0, Math.PI / 2); window(-2.24, 1.85, 0, -Math.PI / 2); window(0, 1.85, -2.04, Math.PI);
    // Barrel and crates by the wall.
    const barrel = lathe([[0, 0], [0.27, 0], [0.34, 0.22], [0.36, 0.42], [0.34, 0.62], [0.27, 0.84], [0, 0.84]], 18);
    k.add('wood', barrel, 0xa8713f, [2.05, 0, 2.5]); for (const y of [0.15, 0.68]) k.add('metal', new T.TorusGeometry(0.325, 0.022, 6, 22), 0x55555c, [2.05, y, 2.5], [Math.PI / 2, 0, 0]);
    k.add('wood', box(0.62, 0.62, 0.62), 0xb98a55, [-2.1, 0.3, 2.45], [0, 0.3, 0]);
    k.add('wood', box(0.42, 0.42, 0.42), 0xa87a48, [-2.05, 0.82, 2.45], [0, 0.8, 0]);
    return k;
  }

  function village(map, scene, at) {
    const roofs = [0xc05a40, 0x9f4038, 0xc77a45].map(houseKit);
    map.props.filter(p => p.kind === 'house').forEach((p, i) => { const g = roofs[i % 3].into(new T.Group()); g.position.copy(at(p)); g.rotation.y = Math.PI - p.yaw; scene.add(g); });

    const k = new Kit(), stone = lathe([[0.98, 0], [1.34, 0], [1.3, 0.8], [1.4, 0.82], [1.4, 1], [0.98, 1], [0.98, 0]], 30), uv = stone.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 1.4);
    k.add('stone', stone, 0xc4bcae).add('shiny', rod(0.98, 0.98, 0.02, 28), 0x1c4a52, [0, 0.62, 0]);
    for (const x of [-1.15, 1.15]) k.add('wood', box(0.2, 2.5, 0.2), 0x8a6242, [x, 1.6, 0]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add('tiles', box(3, 0.08, 0.42), 0xb5533e, [0, 2.72 + i * 0.2, s * (1.02 - i * 0.28)], [s * 0.62, 0, 0]);
    k.add('wood', rod(0.1, 0.1, 2.3, 12), 0x8a6242, [0, 2.25, 0], [0, 0, Math.PI / 2]).add('cloth', rod(0.018, 0.018, 1, 6), 0xcbb58a, [0, 1.75, 0.08]);
    k.add('wood', rod(0.2, 0.16, 0.32, 14), 0xa8713f, [0, 1.12, 0.08]).add('metal', new T.TorusGeometry(0.19, 0.015, 6, 18), 0x55555c, [0, 1.2, 0.08], [Math.PI / 2, 0, 0]);
    scene.add(k.into(new T.Group()));

    // Torches: iron basket on a post, with an animated flame.
    const post = new Kit().add('wood', box(0.16, 2, 0.16), 0x8a6242, [0, 0.95, 0]).add('stone', rod(0.24, 0.34, 0.3, 10), 0xb0a798, [0, 0.05, 0]).add('metal', lathe([[0.06, 0], [0.2, 0.1], [0.27, 0.32], [0.24, 0.32], [0.05, 0.1]], 12), 0x3f3f45, [0, 1.92, 0]);
    const fires = [];
    for (const [x, z] of [[5, 6], [-6, 4], [4, -7], [-4.5, -7], [18.5, 11.5], [-21, 3], [-1.6, 21]]) {
      const g = post.into(new T.Group()), p = at({ x, z });
      g.position.copy(p); scene.add(g);
      p.y += 2.45; fires.push(p);
    }
    const flame = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: shared.time },
      vertexShader: 'varying vec2 vU; varying float vI; void main() { vU = uv; vec4 c = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vI = c.x + c.z; vec4 v = viewMatrix * c; v.xy += position.xy * vec2(0.8, 1.25); gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec2 vU; varying float vI; uniform float uT; ${SKY}
        void main() { vec2 p = vU - vec2(0.5, 0.0); float n = fbm(vec2(p.x * 4.0 + vI, vU.y * 3.0 - uT * 2.6)); p.x += (n - 0.5) * 0.5 * vU.y;
          float w = 0.3 * sqrt(max(vU.y * 1.6, 0.0)) * (1.0 - vU.y), k = smoothstep(w, w * 0.2, abs(p.x)) * smoothstep(1.0, 0.5, vU.y + n * 0.4) * smoothstep(0.0, 0.12, vU.y);
          gl_FragColor = vec4(mix(vec3(3.2, 0.7, 0.08), vec3(4.5, 2.6, 0.8), k * (1.0 - vU.y)) * k, k); 
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), flame, fires.length);
    fires.forEach((p, i) => mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(p.x, p.y + 0.12, p.z)));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return fires;
  }

  /** Drifting pollen that catches the light. */
  function motes(scene) {
    const n = 160, rng = Core.random(11), g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, rng), 3));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: shared.time, uP: { value: new T.Vector3() } },
      vertexShader: `uniform float uT; uniform vec3 uP; varying float vA;
        void main() { vec3 b = vec3(26.0, 7.0, 26.0), p = position * b + vec3(uT * 0.35, sin(uT * 0.4 + position.x * 30.0) * 0.5, sin(uT * 0.3 + position.z * 20.0)); p = mod(p - uP + b * 0.5, b) - b * 0.5 + uP;
          vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(46.0 / -v.z, 1.0, 9.0); vA = (0.45 + 0.55 * sin(uT * 1.6 + position.y * 40.0)) * smoothstep(1.0, 4.0, -v.z); }`,
      fragmentShader: `varying float vA; void main() { float d = 1.0 - length(gl_PointCoord - 0.5) * 2.0; if (d < 0.0) discard; gl_FragColor = vec4(vec3(1.5, 1.2, 0.6) * d * d * vA, 1.0);
        #include <colorspace_fragment>
        }`,
    });
    const p = new T.Points(g, m);
    p.frustumCulled = false;
    scene.add(p);
    return m.uniforms.uP.value;
  }

  function sky(scene, renderer) {
    const shader = clouds => new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uT: shared.time, uS: shared.sun },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform float uT; uniform vec3 uS; ${SKY}
        void main() { vec3 d = normalize(vD); float s = max(dot(d, uS), 0.0); vec3 c = skyColor(d, uS, uT, ${clouds}); 
          c += vec3(1.0, 0.75, 0.4) * (pow(s, 1800.0) * 24.0 + pow(s, 90.0) * 0.5);
          ${clouds === '0.0' ? 'if (d.y < 0.0) c = mix(c, vec3(0.16, 0.19, 0.09), smoothstep(0.0, -0.25, d.y));' : ''}
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const dome = new T.Mesh(new T.SphereGeometry(400, 32, 20), shader('1.0'));
    dome.renderOrder = -1; dome.frustumCulled = false;
    scene.add(dome);
    // The same sky lights the scene and reflects in metal.
    const env = new T.Scene(), pm = new T.PMREMGenerator(renderer);
    env.add(new T.Mesh(new T.SphereGeometry(50, 32, 20), shader('0.0')));
    scene.environment = pm.fromScene(env, 0.02).texture;
    scene.environmentIntensity = 0.75;
    pm.dispose();
    return dome;
  }

  function world(map, scene, renderer) {
    const at = p => new T.Vector3(p.x, map.height(p.x, p.z), -p.z), rng = Core.random(21);
    const dome = sky(scene, renderer);
    ground(map, scene);
    const setGrass = grass(scene);
    water(scene);
    const shapes = treeShapes(rng), trees = map.props.filter(p => p.kind === 'tree'), white = [0xffffff, 0xe8ddd2, 0xd9cec4];
    const bark = trunkMaterial(), oakLeaf = leafMaterial(tex.oak, 0.07), pineLeaf = leafMaterial(tex.pine, 0.04);
    const oaks = trees.filter((_, i) => i % 5 >= 2), pines = trees.filter((_, i) => i % 5 < 2);
    shapes.oak.forEach(([wood, leaf], v) => {
      const list = oaks.filter((_, i) => i % 2 === v);
      many(scene, wood, bark, list, at, white);
      many(scene, leaf, oakLeaf, list, at, [0x86ad3f, 0x9fba48, 0x739c3b, 0x8fb545, 0xd99a35, 0x7da541]);
    });
    many(scene, shapes.pine[0][0], bark, pines, at, white);
    many(scene, shapes.pine[0][1], pineLeaf, pines, at, [0x5c8a55, 0x6b965a, 0x527f56]);
    const rocks = map.props.filter(p => p.kind === 'rock');
    for (let v = 0; v < 3; v++) many(scene, boulder(v), mat('rock'), rocks.filter((_, i) => i % 3 === v), at, white);
    const fires = village(map, scene, at), mote = motes(scene);
    return {
      fires, setGrass,
      update(time, focus, cam) {
        shared.time.value = time;
        shared.center.value.set(focus.x, focus.z);
        shared.sunView.value.copy(SUN).transformDirection(cam.matrixWorldInverse);
        shared.hero.value = cam.position.distanceTo(focus);
        dome.position.copy(cam.position);
        mote.copy(focus).y += 2.5;
      },
    };
  }

  // -------------------------------------------------------------- characters (front is +z)
  // Each part is built once per kind and shared. A joint is a group; limbs are { top, low, phase, arm }.
  const cache = {};
  function joint(parent, pos, name, make) {
    const g = new T.Group();
    g.position.set(...pos);
    if (make) (cache[name] = cache[name] || (() => { const k = new Kit(); make(k); return k; })()).into(g);
    parent.add(g);
    return g;
  }

  const STEEL = 0xc3cad2, GOLD = 0xe0a93c, CLOTH = 0x2a5aa8, RED = 0xa8201f, LEATHER = 0x5e3d27, DARK = 0x24262c;
  const build = {
    player(r) {
      const b = r.body;
      joint(b, [0, 0, 0], 'pTorso', k => {
        k.add('metal', lathe([[0, 0.98], [0.2, 0.98], [0.215, 1.06], [0.25, 1.2], [0.27, 1.32], [0.235, 1.45], [0.13, 1.52], [0, 1.53]]), STEEL, [0, 0, 0], null, [1, 1, 0.76]);
        k.add('metal', new T.TorusGeometry(0.125, 0.035, 8, 20), STEEL, [0, 1.52, 0], [Math.PI / 2, 0, 0]);
        k.add('cloth', lathe([[0.2, 1.02], [0.235, 0.95], [0.285, 0.74], [0.3, 0.68]], 28), CLOTH, [0, 0, 0], null, [1, 1, 0.84]);
        k.add('cloth', box(0.2, 0.74, 0.02, 4), 0xe8e0cf, [0, 1.13, 0.2], [0.02, 0, 0]);
        k.add('gold', new T.TorusGeometry(0.06, 0.014, 6, 4), GOLD, [0, 1.28, 0.222], [0.02, 0, 0]);
        k.add('gold', new T.TorusGeometry(0.3, 0.012, 6, 30), GOLD, [0, 0.685, 0], [Math.PI / 2, 0, 0], [1, 0.84, 1]);
        k.add('cloth', new T.TorusGeometry(0.212, 0.036, 8, 26), LEATHER, [0, 0.995, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1.1]);
        k.add('gold', box(0.1, 0.09, 0.03), GOLD, [0, 0.995, 0.205]);
        for (const x of [-0.17, 0.2]) k.add('cloth', box(0.1, 0.13, 0.08), LEATHER, [x, 0.93, x > 0 ? 0.1 : 0.12]);
      });
      r.head = joint(b, [0, 1.58, 0], 'pHead', k => {
        k.add('metal', lathe([[0.1, -0.05], [0.135, 0], [0.145, 0.1], [0.143, 0.2], [0.115, 0.29], [0.06, 0.34], [0, 0.355]]), STEEL, [0, 0, 0], null, [1, 1, 1.12]);
        k.add('metal', lathe([[0.142, 0], [0.152, 0.03], [0.15, 0.14], [0.13, 0.17]], 24), 0xdfe5ea, [0, -0.01, 0.022], null, [1, 1, 1.12]);
        k.add('shiny', box(0.2, 0.022, 0.05), 0x050506, [0, 0.165, 0.147]);
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.add('shiny', ball(0.007, 6, 5), 0x050506, [s * 0.045, 0.03 + i * 0.024, 0.183]);
        k.add('gold', box(0.018, 0.2, 0.02), GOLD, [0, 0.07, 0.19]).add('gold', box(0.23, 0.016, 0.03), GOLD, [0, 0.19, 0.152]);
        k.add('gold', rod(0.018, 0.026, 0.08, 8), GOLD, [0, 0.38, -0.02]);
        for (let i = 0; i < 9; i++) { const t = i / 8; k.add('cloth', ball(0.062 - t * 0.026, 9, 7), RED, [Math.sin(i * 2) * 0.012, 0.43 + Math.sin(t * 2.4) * 0.1 - t * t * 0.24, -0.03 - t * 0.32], [0.5, 0, 0], [0.75, 1, 1.35]); }
      });
      const leg = x => {
        const top = joint(b, [x, 0.92, 0], 'pThigh', k => { k.add('cloth', pill(0.085, 0.28), 0x3a3c44, [0, -0.2, 0]).add('metal', rod(0.105, 0.088, 0.26, 16, true), STEEL, [0, -0.2, 0.012]); k.add('metal', ball(0.085, 14, 10), 0xdfe5ea, [0, -0.43, 0.03], null, [0.95, 1, 1]); });
        const low = joint(top, [0, -0.43, 0], 'pShin', k => { k.add('metal', lathe([[0.062, -0.4], [0.07, -0.3], [0.088, -0.14], [0.078, -0.02], [0.06, 0]], 16), STEEL); k.add('metal', ball(0.075, 14, 10), STEEL, [0, -0.43, 0.06], null, [0.9, 0.7, 1.75]).add('cloth', box(0.13, 0.03, 0.27), DARK, [0, -0.482, 0.055]); });
        return { top, low, phase: x > 0 ? 0 : Math.PI, arm: false };
      };
      const arm = x => {
        const s = Math.sign(x), top = joint(b, [x, 1.42, 0], 'pArm' + s, k => {
          k.add('cloth', pill(0.062, 0.2), CLOTH, [0, -0.15, 0]);
          for (let i = 0; i < 3; i++) k.add('metal', new T.SphereGeometry(0.135 - i * 0.012, 18, 10, 0, 6.283, 0, 1.45), i ? STEEL : 0xdfe5ea, [s * (0.01 + i * 0.012), -0.01 - i * 0.05, 0], [0, 0, -s * 0.35], [1, 0.8, 1]);
          k.add('gold', new T.TorusGeometry(0.128, 0.009, 6, 22), GOLD, [s * 0.012, 0.004, 0], [Math.PI / 2, s * 0.35, 0]);
        });
        const low = joint(top, [0, -0.29, 0], 'pFore' + s, k => {
          k.add('metal', ball(0.066, 12, 9), STEEL).add('metal', rod(0.075, 0.052, 0.22, 16), STEEL, [0, -0.13, 0]).add('metal', ball(0.06, 12, 9), 0x8d949c, [0, -0.28, 0.01], null, [0.85, 1.1, 1]);
          if (s < 0) {
            k.add('metal', new T.CylinderGeometry(0.036, 0.046, 0.86, 4).rotateY(Math.PI / 4), 0xf1f5f8, [0, -0.29, 0.62], [Math.PI / 2, 0, 0], [0.32, 1, 1]);
            k.add('metal', new T.ConeGeometry(0.036, 0.13, 4).rotateY(Math.PI / 4), 0xf1f5f8, [0, -0.29, 1.115], [Math.PI / 2, 0, 0], [0.32, 1, 1]);
            k.add('gold', pill(0.02, 0.24), GOLD, [0, -0.29, 0.18], [0, 0, 0]).add('cloth', rod(0.019, 0.019, 0.2, 10), LEATHER, [0, -0.29, 0.06], [Math.PI / 2, 0, 0]).add('gold', ball(0.032, 12, 9), GOLD, [0, -0.29, -0.06]);
          } else {
            const sh = new T.Shape(); sh.moveTo(0, -0.42); sh.quadraticCurveTo(0.26, -0.16, 0.25, 0.24); sh.quadraticCurveTo(0, 0.34, -0.25, 0.24); sh.quadraticCurveTo(-0.26, -0.16, 0, -0.42);
            const plate = (scale, depth) => new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 14 }).scale(scale, scale, 1);
            const put = (m, g, c, out, y = -0.14) => k.add(m, g, c, [out, y, 0.03], [0, Math.PI / 2, 0]);
            put('metal', plate(1, 0.03), STEEL, 0.075); put('shiny', plate(0.88, 0.012), CLOTH, 0.112);
            put('gold', box(0.045, 0.52, 0.02), GOLD, 0.142, -0.12); put('gold', box(0.34, 0.045, 0.02), GOLD, 0.142, -0.05); put('gold', ball(0.062, 14, 10), GOLD, 0.15, -0.05);
          }
        });
        return { top, low, phase: x > 0 ? Math.PI : 0, arm: true };
      };
      const right = arm(-0.32);
      r.limbs.push(leg(-0.11), leg(0.11), right, arm(0.32));
      r.arm = right;
      // Cape: one cloth sheet, bent every frame.
      const g = new T.PlaneGeometry(0.6, 1.12, 8, 9).translate(0, -0.56, 0), m = new T.MeshStandardMaterial({ ...tex.cloth, color: RED, side: T.DoubleSide, roughness: 0.85 });
      r.cape = new T.Mesh(g, m);
      r.cape.position.set(0, 1.47, -0.19); r.cape.castShadow = r.cape.receiveShadow = true;
      r.capeRest = g.attributes.position.array.slice();
      b.add(r.cape);
    },

    slime(r) {
      const geo = cache.slime || (cache.slime = blob((x, y, z) => {
        let d = D.join(D.ball(x, y, z, [0, 0.4, 0], [0.62, 0.55, 0.62]), D.ball(x, y, z, [0, 0.1, 0], [0.82, 0.16, 0.8]), 0.3);
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4; d = D.join(d, D.ball(x, y, z, [Math.sin(a) * 0.74, 0.07, Math.cos(a) * 0.72], [0.17, 0.11, 0.17]), 0.16); }
        return Math.max(d, -y);
      }, [-1.1, -0.12, -1.1], [1.1, 1.15, 1.1], 0.06, (x, y) => mix(rgb(0x0f6a24), rgb(0x5fd030), y * 1.15)));
      const jelly = cache.jelly || (cache.jelly = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, transparent: true, opacity: 0.86, envMapIntensity: 1.1 }));
      jelly.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5); totalEmissiveRadiance += vec3(0.12, 0.5, 0.06) * rim * 0.7 + diffuseColor.rgb * 0.12;'); };
      const m = new T.Mesh(geo, jelly);
      m.castShadow = true;
      r.body.add(m);
      joint(r.body, [0, 0, 0], 'sIn', k => {
        k.add('shiny', ball(0.2), 0x0f5a22, [0.05, 0.38, -0.08]);
        for (const x of [-0.2, 0.2]) k.add('shiny', ball(0.13), 0xf7fbef, [x, 0.55, 0.47], null, [1, 1.12, 0.8]).add('shiny', ball(0.075), 0x10180e, [x * 0.95, 0.55, 0.555], null, [0.9, 1.15, 0.6]).add('glow', ball(0.02, 8, 6), [2, 2, 2], [x * 0.95 + 0.03, 0.6, 0.6]);
        k.add('shiny', new T.TorusGeometry(0.085, 0.018, 8, 16, Math.PI), 0x12401a, [0, 0.37, 0.59], [0.2, 0, Math.PI]);
        for (const [x, y, z, s] of [[-0.3, 0.3, 0.2, 0.05], [0.3, 0.62, -0.1, 0.06], [0.12, 0.75, 0.1, 0.035], [-0.2, 0.65, -0.2, 0.045]]) k.add('shiny', ball(s, 10, 8), 0xd4ff9a, [x, y, z]);
      });
    },

    wolf(r) {
      const b = r.body, back = rgb(0x4c4f59), side = rgb(0x8d8f98), belly = rgb(0xd0cbc2), fur = (x, y, z) => Math.sin(x * 34 + wob(x * 6, y * 6, z * 6) * 5) * Math.sin(y * 30 + z * 9) * 0.008 + wob(x * 9, y * 9, z * 9) * 0.012;
      const paint = (lo, hi) => (x, y, z, n) => { const t = n[1] * 0.45 + (y - lo) / (hi - lo) * 0.6 + wob(x * 14, y * 8, z * 8) * 0.12; return t < 0.35 ? mix(belly, side, t / 0.35 + 0.1) : mix(side, back, (t - 0.35) * 2.2); };
      joint(b, [0, 0, 0], 'wBody', k => k.add('fur', blob((x, y, z) => {
        x = Math.abs(x);
        let d = D.join(D.ball(x, y, z, [0, 0.86, 0.32], [0.27, 0.34, 0.42]), D.bone(x, y, z, [0, 0.88, 0.2], [0, 0.88, -0.45], 0.24, 0.2), 0.2);
        d = D.join(d, D.ball(x, y, z, [0.07, 0.83, -0.5], [0.2, 0.28, 0.28]), 0.18);
        d = D.join(d, D.bone(x, y, z, [0, 0.98, 0.42], [0, 1.2, 0.74], 0.25, 0.17), 0.18);
        d = D.join(d, D.ball(x, y, z, [0.15, 0.78, 0.4], [0.13, 0.26, 0.17]), 0.1);
        for (let i = 0; i < 5; i++) d = D.join(d, D.ball(x, y, z, [0, 1.14 - i * 0.025, 0.45 - i * 0.2], [0.07, 0.11 - i * 0.012, 0.13]), 0.08);   // raised hackles
        return d + fur(x, y, z);
      }, [-0.45, 0.4, -0.95], [0.45, 1.5, 1.05], 0.05, paint(0.6, 1.15)), 0));
      r.head = joint(b, [0, 1.2, 0.76], 'wHead', k => {
        k.add('fur', blob((x, y, z) => {
          x = Math.abs(x);
          let d = D.join(D.ball(x, y, z, [0, 0.03, 0.1], [0.165, 0.15, 0.2]), D.bone(x, y, z, [0, -0.02, 0.2], [0, -0.05, 0.46], 0.095, 0.058), 0.09);
          d = D.join(d, D.ball(x, y, z, [0.13, -0.05, 0.02], [0.09, 0.13, 0.13]), 0.07);
          d = D.join(d, D.bone(x, y, z, [0, -0.1, 0.12], [0, -0.115, 0.4], 0.055, 0.035), 0.03);
          d = D.join(d, D.ball(x, y, z, [0.07, 0.1, 0.23], [0.05, 0.025, 0.06]), 0.04);
          return d + fur(x, y, z) * 0.6;
        }, [-0.3, -0.3, -0.24], [0.3, 0.3, 0.62], 0.032, (x, y, z, n) => mix(z > 0.25 ? mix(belly, side, n[1] + 0.35) : paint(-0.15, 0.2)(x, y, z, n), back, n[1] > 0.4 && Math.abs(x) < 0.07 ? 0.8 : 0)), 0);
        for (const s of [-1, 1]) {
          k.add('fur', new T.ConeGeometry(0.075, 0.2, 9), 0x44464f, [s * 0.105, 0.2, 0.03], [-0.15, 0, -s * 0.2], [1, 1, 0.55]).add('cloth', new T.ConeGeometry(0.045, 0.14, 8), 0x9a7f78, [s * 0.105, 0.19, 0.055], [-0.12, 0, -s * 0.2], [1, 1, 0.5]);
          k.add('glow', ball(0.024, 10, 8), [3, 1.7, 0.15], [s * 0.078, 0.062, 0.262]).add('shiny', ball(0.011, 8, 6), 0x050505, [s * 0.082, 0.062, 0.283]);
          k.add('shiny', new T.ConeGeometry(0.012, 0.05, 6), 0xf6f0e0, [s * 0.038, -0.1, 0.445], [Math.PI, 0, 0]);
        }
        k.add('shiny', ball(0.034, 12, 9), 0x0c0c0e, [0, -0.022, 0.515], null, [1.1, 0.8, 0.8]);
      });
      r.tail = joint(b, [0, 0.98, -0.72], 'wTail', k => k.add('fur', blob((x, y, z) => D.join(D.bone(x, y, z, [0, 0, 0], [0, -0.16, -0.3], 0.06, 0.11), D.bone(x, y, z, [0, -0.16, -0.3], [0, -0.42, -0.5], 0.11, 0.025), 0.06) + fur(x, y, z), [-0.2, -0.55, -0.65], [0.2, 0.15, 0.12], 0.04, (x, y, z, n) => mix(back, belly, -y * 1.6 - n[1] * 0.3)), 0));
      const leg = (x, z, hind) => {
        const top = joint(b, [x, 0.72, z], 'wTop' + hind, k => k.add('fur', blob((X, Y, Z) => D.bone(X, Y, Z, [0, 0.05, 0], [0, -0.34, hind ? -0.1 : 0.02], hind ? 0.145 : 0.115, 0.062) + fur(X, Y, Z), [-0.22, -0.46, -0.28], [0.22, 0.25, 0.22], 0.045, paint(-0.5, 0.2)), 0));
        const low = joint(top, [0, -0.34, hind ? -0.1 : 0.02], 'wLow' + hind, k => k.add('fur', blob((X, Y, Z) => D.join(D.bone(X, Y, Z, [0, 0, 0], [0, -0.31, hind ? 0.08 : 0], 0.062, 0.042), D.ball(X, Y, Z, [0, -0.335, hind ? 0.13 : 0.05], [0.062, 0.042, 0.095]), 0.05), [-0.14, -0.42, -0.14], [0.14, 0.12, 0.28], 0.034, (X, Y) => mix(belly, side, Y + 0.45)), 0));
        return { top, low, phase: (x > 0) === (z > 0) ? 0 : Math.PI, arm: false, hind };
      };
      r.limbs.push(leg(-0.17, 0.42, 0), leg(0.17, 0.42, 0), leg(0.17, -0.5, 1), leg(-0.17, -0.5, 1));
    },

    golem(r) {
      const b = r.body, light = rgb(0xd2c9b8), dark = rgb(0x8f8a81), moss = rgb(0x6a8a35), hot = [3.4, 0.85, 0.1];
      const rough = (x, y, z) => wob(x * 2.6, y * 2.6, z * 2.6) * 0.09 + Math.abs(wob(x * 5.2 + 3, y * 5.2, z * 5.2)) * 0.07;
      const crack = (x, y, z) => Math.abs(wob(x * 2.9 + 1.7, y * 2.4 + 0.6, z * 2.9));
      const paint = glow => (x, y, z, n) => { const c = crack(x, y, z); if (glow && n[1] < 0.5 && c < 0.032) return mix(hot, dark, c / 0.032); return mix(mix(dark, light, wob(x * 4, y * 4, z * 4) * 0.5 + 0.45), moss, (n[1] - 0.45) * 2.6 + wob(x * 6, y * 2, z * 6) * 0.7); };
      const stone = (k, f, min, max, glow = true, step = 0.08) => k.add('rock', blob((x, y, z) => f(x, y, z) + rough(x, y, z) + Math.max(0, 0.05 - crack(x, y, z)) * 0.9, min, max, step, paint(glow)), 0);
      joint(b, [0, 0, 0], 'gBody', k => stone(k, (x, y, z) => {
        let d = D.block(x, y, z, [0, 2.65, 0], [1.2, 0.82, 0.78], 0.5);
        d = D.join(d, D.block(x, y, z, [0, 1.72, 0], [0.7, 0.55, 0.55], 0.3), 0.25);
        for (const s of [-1, 1]) d = D.join(d, D.ball(x, y, z, [s * 0.95, 3.25, -0.12], [0.52, 0.42, 0.55]), 0.16);
        return d;
      }, [-1.7, 1, -1.2], [1.7, 3.95, 1.2]));
      joint(b, [0, 0, 0], 'gCore', k => { k.add('glow', new T.IcosahedronGeometry(0.27, 0), [1.9, 0.42, 0.03], [0, 2.7, 0.78]); for (let i = 0; i < 7; i++) { const a = i * 0.898; k.add('rock', new T.DodecahedronGeometry(0.15, 0), 0x6b675f, [Math.sin(a) * 0.38, 2.7 + Math.cos(a) * 0.38, 0.8], [i, i * 2, 0]); } });
      r.head = joint(b, [0, 3.55, 0.42], 'gHead', k => {
        stone(k, (x, y, z) => D.join(D.block(x, y, z, [0, 0.18, 0], [0.42, 0.4, 0.4], 0.16), D.block(x, y, z, [0, 0.4, 0.2], [0.44, 0.1, 0.3], 0.07), 0.06), [-0.7, -0.5, -0.7], [0.7, 0.9, 0.8], false, 0.06);
        for (const s of [-1, 1]) k.add('glow', ball(0.075, 10, 8), [4, 1.4, 0.2], [s * 0.18, 0.21, 0.42], [0, 0, s * 0.3], [1.35, 0.6, 0.6]);
      });
      const leg = x => {
        const top = joint(b, [x, 1.45, 0], 'gThigh', k => stone(k, (X, Y, Z) => D.block(X, Y, Z, [0, -0.3, 0], [0.38, 0.48, 0.4], 0.2), [-0.65, -1, -0.65], [0.65, 0.45, 0.65]));
        const low = joint(top, [0, -0.72, 0], 'gShin', k => stone(k, (X, Y, Z) => D.join(D.block(X, Y, Z, [0, -0.25, 0], [0.42, 0.45, 0.42], 0.18), D.block(X, Y, Z, [0, -0.58, 0.14], [0.46, 0.16, 0.6], 0.12), 0.12), [-0.75, -0.9, -0.7], [0.75, 0.45, 1]));
        return { top, low, phase: x > 0 ? 0 : Math.PI, arm: false };
      };
      const arm = x => {
        const top = joint(b, [x, 3.1, 0], 'gArm', k => stone(k, (X, Y, Z) => D.bone(X, Y, Z, [0, 0, 0], [0, -0.85, 0], 0.42, 0.3), [-0.65, -1.4, -0.65], [0.65, 0.65, 0.65]));
        const low = joint(top, [0, -0.95, 0], 'gFist', k => stone(k, (X, Y, Z) => D.join(D.bone(X, Y, Z, [0, 0, 0], [0, -0.55, 0.08], 0.32, 0.46), D.block(X, Y, Z, [0, -0.95, 0.12], [0.48, 0.42, 0.48], 0.2), 0.15), [-0.8, -1.6, -0.75], [0.8, 0.5, 0.95]));
        return { top, low, phase: x > 0 ? Math.PI : 0, arm: true };
      };
      r.limbs.push(leg(-0.55), leg(0.55), arm(-1.5), arm(1.5));
    },
  };

  function character(kind) {
    const root = new T.Group(), body = new T.Group();
    root.add(body);
    const rig = { root, body, limbs: [], arm: null, cape: null, head: null, tail: null };
    build[kind](rig);
    return rig;
  }

  return { world, character, groundColor, SUN };
})();
