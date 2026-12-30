/* Your own hands, and the weapon in them, as you see them. The camera sits at 0 and looks along -z; metres.
   moves.js says what the hands do, rig.js says where that puts them, this file adds the way you walk, aim and look around, and draws it. */
var First = (() => {
  const T = THREE, U = 0.1, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { SKINS } = CATALOG, FIN = FINISHES.list, { track } = MOVES, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a);
  const ONE = V(1, 1, 1);
  /* Everything that is thrown about and comes to rest: a weight on a spring, w = how fast, z = how soon it stops swinging. */
  const spring = (w, z) => ({ x: 0, v: 0, step(to, dt) { for (let n = Math.ceil(dt / 0.006), h = dt / n; n-- > 0;) { this.v += (w * w * (to - this.x) - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; }, hit(d) { this.v += d * w * 1.65; } });
  /* Where the grip is when nothing happens: x, y, z, turn about x, y, z. */
  const REST = { pistol: [0.085, -0.108, -0.4, 0.03, 0.12, -0.04], long: [0.12, -0.155, -0.37, 0.01, 0.05, 0.02], hip: [0.16, -0.23, -0.44, 0.05, 0.1, 0], tube: [0.18, -0.13, -0.35, 0.01, 0.07, 0.02], one: [0.17, -0.18, -0.44, 0.1, 0.35, 0], sling: [0.1, -0.2, -0.6, -0.04, 0.06, 0], stand: [0.13, -0.19, -0.46, -0.1, 0.25, 0] };
  /* Looking a weapon over: keys of [time, x, y, z, turns]. */
  const LOOK = {
    gun: [[0, 0, 0, 0, 0, 0, 0], [0.45, -0.9, 0.75, -0.5, 0.1, 0.95, 0.12], [1.25, -0.8, 0.8, -0.5, 0.05, 1.1, 0.3], [1.75, -0.9, 0.75, -0.3, 0.25, -0.5, -0.5], [2.5, -0.9, 0.8, -0.3, 0.2, -0.65, -0.6], [3, 0, 0, 0, 0, 0, 0]],
    blade: [[0, 0, 0, 0, 0, 0, 0], [0.4, -0.9, 0.2, -0.3, -0.35, 0.5, 0.5], [1.15, -0.8, 0.25, -0.3, -0.3, 0.7, 1.1], [1.7, -0.9, 0.2, -0.2, -0.35, 0.0, -0.7], [2.4, -0.9, 0.2, -0.2, -0.35, 0.1, -0.9], [3, 0, 0, 0, 0, 0, 0]]
  };
  /* Things used with the left hand: [time, x, y, z, turns] of the thing. The event comes when it is used, so it is up at once. */
  const USE = {
    throw: { T: 0.42, k: [[0, -0.2, -0.16, -0.3, 0.5, 0.3, 0.2], [0.1, -0.12, -0.02, -0.52, -0.5, 0.2, 0.1], [0.2, -0.06, -0.1, -0.6, -1.0, 0.1, 0], [0.42, -0.14, -0.42, -0.36, -0.9, 0.2, 0]], gone: 0.09 },
    show: { T: 0.95, k: [[0, -0.2, -0.4, -0.36, 0.3, 0.3, 0.2], [0.14, -0.13, -0.14, -0.46, 0, 0.25, 0], [0.62, -0.125, -0.13, -0.46, 0.05, 0.2, 0.03], [0.95, -0.2, -0.46, -0.34, 0.3, 0.3, 0.2]] },
    point: { T: 0.8, k: [[0, -0.2, -0.36, -0.36, 0.3, -0.1, 0], [0.09, -0.12, -0.12, -0.5, 0, -0.06, 0], [0.5, -0.12, -0.12, -0.48, 0, -0.04, 0], [0.8, -0.2, -0.46, -0.34, -0.3, 0, 0]] },
    look: { T: 0.95, k: [[0, -0.12, -0.34, -0.3, -0.4, 0, 0], [0.16, -0.045, -0.085, -0.3, 0, 0, 0], [0.6, -0.045, -0.08, -0.3, 0, 0, 0], [0.95, -0.16, -0.46, -0.3, -0.4, 0, 0]] }
  };
  const KIND = { frag: 'throw', smoke: 'throw', charge: 'throw', heal: 'show', scan: 'show', flash: 'point', spot: 'look' };

  /* K: what stage.js lends. o: { outfit, calm, own(item) -> materials, cue(name) } */
  const create = (K, o = {}) => {
    const root = new T.Group(), hands = new T.Group(), wpn = new T.Group(), body = new T.Mesh(), parts = {}, rig = Rig.create(false), arms = {}, held = { item: null, o: null, mats: null }; root.add(hands); hands.add(wpn); wpn.add(body);
    const lens = new T.MeshStandardMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3, depthWrite: false });
    const prop = new T.Mesh(new T.BufferGeometry(), MOVES.plain()); prop.matrixAutoUpdate = false; prop.visible = false; wpn.add(prop);
    const hues = c => ({ skin: c, nail: '#' + new T.Color(c).lerp(new T.Color('#ffe9dc'), 0.45).getHexString() });
    for (const side of [1, -1]) {
      const sl = Figure.sleeve(o.outfit && o.outfit.shirt, side), h = sl && sl.palm ? { skin: sl.palm, nail: null } : hues(Figure.SKIN), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), hand = Hands.make(side, h.skin, h.nail, mat);
      hands.add(hand.mesh); const A = arms[side > 0 ? 'R' : 'L'] = { hand, side, sleeve: null, el: V(), dir: V(), on: false }; if (sl) hands.add(A.sleeve = sleeve(sl, side));
    }
    /* A sleeve bends at the elbow like the arm inside it. It is cut for the figures, whose arms are thicker: taken in here, most at the cuff. */
    function sleeve(sl, side) {
      const g = sl.geo, P = g.attributes.position, S = new Uint8Array(P.count * 4), W = new Float32Array(P.count * 4), e = Hands.REACH * U; for (let i = 0; i < P.count; i++) { const z = P.getZ(i), t = smooth(clamp((z - e) / 0.08 + 0.5)), f = lerp(0.56, 0.72, smooth(clamp(z / 0.16))); P.setXY(i, P.getX(i) * f, P.getY(i) * f); S[i * 4 + 1] = 1; W[i * 4] = 1 - t; W[i * 4 + 1] = t; } g.setAttribute('skinIndex', new T.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4));
      const bones = [0, 1].map(() => { const b = new T.Bone(); b.matrixAutoUpdate = false; return b; }), m = new T.SkinnedMesh(g, g.userData.fins.map(f => Figure.coat(f, K.cloth))), k = new T.Matrix4().makeScale(side / U, 1 / U, 1 / U); m.bindMode = 'detached'; m.bind(new T.Skeleton(bones, [new T.Matrix4(), new T.Matrix4().makeTranslation(0, 0, -e)]), new T.Matrix4()); m.frustumCulled = false;
      m.userData.follow = h => { bones[0].matrixWorld.multiplyMatrices(h.fore, k); bones[1].matrixWorld.multiplyMatrices(h.upper, k); }; return m;
    }
    const flash = new T.Mesh(new T.ShapeGeometry(new T.Shape(Kit.polar(16, (a, i) => i % 2 ? 0.42 : 1).map(([x, y]) => new T.Vector2(x, y)))), new T.MeshBasicMaterial({ color: 0xfff3c4, side: T.DoubleSide, toneMapped: false })); flash.visible = false; hands.add(flash);
    const extra = new T.Mesh(); extra.visible = false; root.add(extra);
    /* The path of an edge, cut from white paper. */
    const TR = 14, trail = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false })); { const g = trail.geometry, I = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(TR * 6), 3).setUsage(T.DynamicDrawUsage)); const c = new Float32Array(TR * 8).fill(1); for (let i = 0; i < TR; i++) { const a = (1 - i / (TR - 1)) ** 1.6 * 0.72; c[i * 8 + 3] = 0; c[i * 8 + 7] = a; } g.setAttribute('color', new T.BufferAttribute(c, 4)); for (let i = 0; i < TR - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); trail.frustumCulled = false; trail.visible = false; trail.renderOrder = 4; root.add(trail); }
    /* Empty cases. */
    const CN = 14, cases = new T.InstancedMesh(new T.CylinderGeometry(0.0062, 0.0062, 0.026, 8), new T.MeshStandardMaterial({ roughness: 0.35, metalness: 0.75 }), CN), brass = Array.from({ length: CN }, () => ({ t: 9, p: V(), v: V(), r: 0, w: 0, s: 1 })); let ck = 0; cases.frustumCulled = false; cases.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i < CN; i++) { cases.setColorAt(i, new T.Color('#e2ab4a')); cases.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0)); } root.add(cases);

    const anim = { swap: 0, inspect: 9, freeze: 0, still: 0, since: 9, land: 0, bob: 0, flash: 0, run: 0, gear: 9, use: null, item: null, spill: -1, spin: 0, fired: 9 }, act = MOVES.actor();
    const S = { kick: spring(20, 0.6), side: spring(17, 0.5), yaw: spring(12, 0.62), pitch: spring(12, 0.62), lift: spring(13, 0.5), roll: spring(9, 0.8), slow: o.calm ? 0.3 : 1 };
    const m1 = new T.Matrix4(), m2 = new T.Matrix4(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), v1 = V(), v2 = V(), e1 = new T.Euler(), pos = V(), Zp = V(0, 0, 1), L = Rig.spot(), lk = [], sp9 = [], WIDE = new Map();
    const hold = item => {
      if (held.item === item) return; if (held.mats) K.drop(held.mats); held.item = item; const s = SKINS[item.s], w = held.o = MOVES.weapon(s.cat); held.mats = o.own ? o.own(item) : K.materials(FIN[s.finish]); const mats = held.mats.map((m, i) => i === 5 ? lens : m);
      body.geometry = w.body; body.material = mats; for (const k in parts) { wpn.remove(parts[k]); delete parts[k]; } for (const k in w.parts) { const m = new T.Mesh(w.parts[k], mats); m.matrixAutoUpdate = false; wpn.add(m); parts[k] = m; }
      Object.assign(anim, { swap: 0, inspect: 9, since: 9, fired: 9 }); anim.still = 0; if (w.a.act === 'melee' && !w.a.level) act.take(w);
    };
    /* An arm of real length. The shoulder is beside the neck, and comes along when the hand is far out; of all the places the elbow could be,
       it takes the one that keeps the wrist straightest and hangs down. What is left over is never more than a wrist can bend. */
    const FORE = Hands.REACH * U, UPPER = 0.29, BEND = 0.9, sh = V(), own = V(), dn = V(), hz = V(), mid = V(), mh = new T.Matrix4(); let pace = 0.016;
    const arm = (A, p, q, j, to) => {
      const { hand, side, el } = A, W = hand.wrist; hand.set(p, q, j); mh.copy(hands.matrix).invert(); own.copy(sh.set(side * 0.2, -0.27, 0.06).applyMatrix4(mh)); dn.set(to ? to[0] : side * 0.42, to ? to[1] : -0.8, to ? to[2] : 0.25).normalize().transformDirection(mh); hz.set(0, 0, 1).applyQuaternion(q);
      mid.subVectors(W, sh); let d = mid.length(); mid.divideScalar(d || 1); const D = clamp(d, 0.5, (FORE + UPPER) * 0.97); if (D !== d) { sh.copy(W).addScaledVector(mid, -D); d = D; }
      const along = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d), r = Math.sqrt(Math.max(0.0004, UPPER * UPPER - along * along)); el.copy(hz).multiplyScalar(0.9).addScaledVector(dn, 1); el.addScaledVector(mid, -el.dot(mid)); if (el.lengthSq() < 1e-6) el.copy(dn); el.normalize().multiplyScalar(r).addScaledVector(mid, along).add(sh);
      /* The wrist. */
      v1.subVectors(el, W).normalize(); const c = clamp(v1.dot(hz), -1, 1), a = Math.acos(c); if (a > BEND) { v2.copy(v1).addScaledVector(hz, -c).normalize(); const b = BEND + (1 - Math.exp(-(a - BEND) * 1.2)) * 0.25; v1.copy(hz).multiplyScalar(Math.cos(b)).addScaledVector(v2, Math.sin(b)); }
      /* An elbow is heavy: it never jumps from one side to the other. */
      v1.transformDirection(hands.matrix); if (A.on) { const t = A.dir.angleTo(v1), most = 17 * pace; if (t > most) v1.lerp(A.dir, 1 - most / t).normalize(); } A.dir.copy(v1); A.on = true; v1.transformDirection(mh); el.copy(W).addScaledVector(v1, FORE); hand.reach(q, el, own); if (A.sleeve) A.sleeve.userData.follow(hand);
    };
    /* A fist gives way round a long handle: when the arm wants to come from below, the handle lies further across the palm. */
    const slant = new WeakMap(), give = (side, h, f) => {
      let s = slant.get(f); if (s === undefined) { const k = f.s || {}; slant.set(f, s = k.index || k.thumb === 'side' ? null : MOVES.frame(side, f.o, f.y, f.n, { ...k, tilt: (k.tilt || 0) + 0.52 })); } if (!s) return;
      v1.set(side * 0.27, -0.48, -0.02).applyMatrix4(m1.copy(hands.matrix).invert()).sub(h.p).normalize().applyQuaternion(q1.copy(h.q).invert()); const e = smooth(clamp(-v1.y / 0.75)); if (e <= 0) return;
      h.p.addScaledVector(v2.subVectors(s.p, f.p), e); h.q.slerp(s.q, e); for (let i = 0; i < h.j.length; i++) h.j[i] += (s.j[i] - h.j[i]) * e;
    };
    /* The fingers let go a little: every joint moves away from the handle. */
    const loosen = (j, k) => { if (k > 0) for (let f = 0; f < 5; f++) for (let i = 1; i < 4; i++) { const n = (f * 4 + i) * 3; j[n] += (f < 4 ? 0.1 : -0.18) * i * k; j[n + 2] -= (f < 4 ? 0.16 : 0.02) * i * k; j[n + 1] += f < 4 ? 0 : 0.05 * i * k; } };
    const spill = w => { if (!w.eject || o.calm) return; const n = w.a.type === 'shotgun' ? 1.9 : w.a.type === 'sniper' || w.a.type === 'heavy' ? 1.5 : 1, k = ck = (ck + 1) % CN, b = brass[k]; b.t = 0; b.s = n; hands.updateMatrix(); b.p.copy(w.eject).applyMatrix4(hands.matrix); b.v.set(rnd(0.7, 1.15), rnd(0.7, 1.2), rnd(0.05, 0.4)); b.r = rnd(0, 6); b.w = rnd(14, 26); cases.setColorAt(k, new T.Color(w.a.type === 'shotgun' ? '#2f8f5b' : '#e2ab4a')); cases.instanceColor.needsUpdate = true; };

    const F = {
      root, hands, anim, act, held, rig, wpn, arms,
      hold,
      /* What just happened to you. */
      fire(a) { anim.inspect = 9; anim.fired = 0; if (a.act === 'melee') { if (a.level) return; act.play('swing'); anim.freeze = 0; return; } anim.since = 0; rig.shot(); S.kick.hit(Math.max(0.12, Math.min(1, 1.5 - S.kick.x)) * (0.55 + a.kick * 0.26)); S.side.hit(rnd(-1, 1) * (0.5 + a.kick * 0.2)); const c = MOVES.cycle(held.o); anim.spill = held.o.kind === 'mag' || (c && c.spill) ? (c && c.spill) || 0.01 : -1; if (a.act === 'gun' && !a.quiet) { anim.flash = 0.045; flash.rotation.z = rnd(0, 6); flash.scale.setScalar(rnd(0.05, 0.075) * (a.type === 'shotgun' || a.type === 'sniper' ? 1.5 : 1)); } },
      bite() { if (!o.calm) anim.freeze = 0.055; },
      gear(use, item) { anim.use = use; anim.gear = 0; anim.item = item; },
      inspect() { const a = held.o && held.o.a; if (a && a.act === 'melee' && !a.level && act.play('look')) return; anim.inspect = 0; },
      land(v) { anim.land = v; S.lift.hit(-v * 0.022); },
      /* The place shots come from, in the space of the eye. */
      muzzle(out) { hands.updateMatrix(); return out.copy(held.o.muzzle).applyMatrix4(hands.matrix); },
      step(p, g, dt, time, aspect, dx = 0, dy = 0) {
        hold(g.item); const w = held.o, a = w.a, melee = a.act === 'melee' && !a.level, ads = smooth(p.ads || 0), tall = aspect < 0.8;
        pace = dt; for (const k of ['swap', 'inspect', 'since', 'gear', 'fired']) anim[k] += dt; const still = anim.freeze > 0; if (still) anim.freeze -= dt;
        anim.land *= Math.exp(-dt * 9); const sp = Math.hypot(p.vx, p.vz), k = p.ground ? clamp(sp / 5.4) : 0, yaw = p.yaw || 0;
        /* Steps: from side to side once for every two feet, down with each of them. */
        anim.bob += sp * dt * 1.7; anim.pace = lerp(anim.pace || 0, k, 1 - Math.exp(-dt * 10)); anim.run = lerp(anim.run, p.run && !melee && !(p.load > 0) ? 1 : 0, 1 - Math.exp(-dt * 9)); const run = anim.run, b = (1 - ads * 0.88) * anim.pace * S.slow * (1 + run * 1.1), foot = Math.sin(anim.bob), step2 = Math.cos(anim.bob * 2), bx = foot * 0.0085 * b, by = (step2 * 0.5 - 0.5) * 0.009 * b, air = 1 - ads * 0.85, idle = (Math.sin(time * 1.6) * 0.0021 + Math.sin(time * 0.73 + 1) * 0.0012) * air;
        const tt = clamp(anim.swap / 0.34) - 1, sw = -(2.4 * tt * tt * tt + 1.4 * tt * tt); /* up a little too far, then into place */
        const kick = S.kick.step(0, dt), side = S.side.step(0, dt), turnX = S.yaw.step(clamp(dx * 1.1, -0.06, 0.06), dt), turnY = S.pitch.step(clamp(dy * 1.1, -0.06, 0.06), dt), lift = S.lift.step(p.ground ? 0 : clamp((p.vy || 0) * -0.0042, -0.02, 0.028) * S.slow, dt), roll = S.roll.step(clamp((p.vx * Math.cos(yaw) - p.vz * Math.sin(yaw)) * -0.011, -0.07, 0.07) * S.slow, dt);
        const sway = 1 - ads * 0.7, X0 = bx + turnX * 0.4 * sway, Y0 = by + idle - turnY * 0.34 * sway + lift * (1 - ads * 0.6);
        /* Loading, working the action. */
        const load = p.load > 0 && a.reload ? 1 - p.load / a.reload : -1; anim.spin += (p.spin || 0) * dt * 26; if (load < 0 || !anim.was) { anim.empty = g.ammo <= 0; anim.missing = Math.max(1, (a.mag || 1) - g.ammo); } anim.was = load >= 0; hands.updateMatrix(); rig.belt.set(-0.22, -0.52, -0.08).applyMatrix4(m1.copy(hands.matrix).invert());
        anim.trig = lerp(anim.trig || 0, anim.fired < 0.7 || p.ads > 0.1 ? 1 : 0, 1 - Math.exp(-dt * (anim.fired < 0.7 ? 60 : 9))); const r = rig.step(w, { load, empty: anim.empty, missing: anim.missing, since: anim.since, ammo: g.ammo, trigger: anim.trig, spin: anim.spin }); if (o.cue) for (const c of r.cues) { if (c === 'spill') continue; o.cue(c); } if (load >= 0) for (const c of r.cues) if (c === 'spill') for (let i = 0; i < 3; i++) spill({ ...w, eject: w.F.wheelAt || (w.F.breechAt || w.eject) });
        if (anim.spill >= 0 && anim.since >= anim.spill) { anim.spill = -1; spill(w); }
        const look = anim.inspect < 3 ? anim.inspect : -1, thin = tall ? 0.7 : 1; let px, py, pz;
        if (melee) {
          /* A hand on a path, with the edge leading. Left alone, it starts to play. */
          const own = BLADES[a.model], c0 = act.step(still ? 0 : dt, o.calm).c; if (own && own.idle && !o.calm) { anim.still = c0 || sp > 1 || anim.slide > 0.1 ? Math.min(anim.still || 0, c0 && act.kind === 'idle' ? -2 : 1) : (anim.still || 0) + dt; if (anim.still > 5.5) act.play('idle'); }
          const now = act.now, c = act.c, drop = own && own.draw ? 0 : sw; MOVES.stance(now, pos, q1); px = pos.x * thin; py = pos.y - drop * 0.3; pz = pos.z - (tall ? 0.08 : 0);
          if (look >= 0) { track(LOOK.blade, look, lk); px += lk[0] * U; py += lk[1] * U; pz += lk[2] * U; q1.premultiply(q2.setFromEuler(e1.set(lk[3], lk[4], 0))).multiply(q2.setFromEuler(e1.set(0, 0, lk[5]))); }
          q1.premultiply(q2.setFromEuler(e1.set(-drop * 0.9 - turnY * 0.9 + lift * 1.5 + step2 * 0.008 * b, turnX + foot * 0.012 * b, drop * 0.3 + roll + foot * 0.02 * b)));
          for (const k in act.X) if (r.parts[k]) r.parts[k].copy(w.move[k](act.X[k]));
          /* The white streak behind the edge. */
          const hit = c && c.hit, show = hit && !o.calm && act.t > hit * 0.62 && act.t < hit + 0.17; trail.visible = !!show; if (show) { const P = trail.geometry.attributes.position, step = Math.min(0.1, hit) / TR * 1.15; for (let i = 0; i < TR; i++) { const s = track(c.k, Math.max(hit * 0.45, act.t - i * step), sp9); MOVES.stance(s, v2, q2); v2.x = v2.x * thin + X0; v2.y += Y0; v2.z -= tall ? 0.08 : 0; v1.copy(w.root).applyQuaternion(q2).add(v2); P.setXYZ(i * 2, v1.x, v1.y, v1.z); v1.copy(w.tip).applyQuaternion(q2).add(v2); P.setXYZ(i * 2 + 1, v1.x, v1.y, v1.z); } P.needsUpdate = true; trail.material.opacity = clamp((hit + 0.17 - act.t) / 0.09); }
          hands.position.set(px + X0, py + Y0, pz); hands.quaternion.copy(q1);
        } else {
          trail.visible = false; const base = REST[w.w.stance || (w.stand ? 'stand' : 'long')] || REST.long; let [x, y, z, rx, ry, rz] = base; y += w.w.lift || 0; if (tall) { const s = w.w.stance; x *= s === 'one' ? 0.2 : s === 'sling' ? 1.1 : 0.6; if (s === 'sling') y -= 0.04 * (1 - ads); z -= 0.12; }
          const ay = (w.sight == null ? -w.top - 0.012 : -w.sight) - (w.F.high > 0.3 ? 0.008 : 0), az = a.slot === 'sidearm' ? -0.5 : -0.3; x = lerp(x, 0, ads); y = lerp(y, ay, ads); z = lerp(z, az, ads); rx *= 1 - ads; ry *= 1 - ads; rz *= 1 - ads;
          ry += run * (0.5 + foot * 0.09); rx -= run * 0.22; x += run * (0.02 + foot * 0.012); y -= run * 0.03; { const mid = ads * (1 - ads) * 4; rz += mid * 0.07; y -= mid * 0.012; } y -= sw * 0.26; rx -= sw * 0.75; rz += sw * 0.25;
          const G = r.g; x += G[0] * U; y += G[1] * U; z += G[2] * U; rx += G[3]; ry += G[4]; rz += G[5];
          if (look >= 0) { track(LOOK.gun, look, lk); const s = a.slot === 'primary' ? 1 : 0.8; x += lk[0] * U * s; y += lk[1] * U; z += lk[2] * U; rx += lk[3]; ry += lk[4]; rz += lk[5]; }
          if (a.level && p.lit > time - 0.12) { x += rnd(-0.003, 0.003); y += rnd(-0.003, 0.003); z -= 0.03; }
          z += kick * 0.058; y += kick * 0.006 * (1 - ads); rx += kick * 0.085 * (1 - ads * 0.5); ry += side * 0.022; rz += side * 0.03 * (1 - ads * 0.6);
          hands.position.set(x + X0, y + Y0, z); hands.rotation.set(rx + (-turnY * 0.95 + lift * 2.2) * sway + (step2 * 0.008 * b + Math.sin(time * 1.6 - 0.7) * 0.004 * air), ry + turnX * 1.05 * sway + foot * 0.012 * b, rz + (roll - turnX * 0.5) * sway + foot * 0.018 * b);
        }
        /* Sliding tips the weapon; climbing takes it out of the way. */
        anim.slide = lerp(anim.slide || 0, p.slideT > 0 && !(p.ads > 0.3) ? 1 : 0, 1 - Math.exp(-dt * 12)); const cl = p.climb ? Math.sin(Math.min(1, p.climb.t / p.climb.d) * Math.PI) : 0; if (anim.slide > 0.01) { hands.position.y -= anim.slide * 0.02; hands.position.x -= anim.slide * 0.03; hands.rotateZ(anim.slide * 0.34); } if (cl) { hands.position.y -= cl * 0.2; hands.rotateX(-cl * 0.5); }
        hands.updateMatrix();
        /* A thing in the air, or spinning round a finger. */
        let away = 0; if (a.model === 'boomerang') { const f = r.X.fly === undefined ? (g.ammo > 0 ? 1 : 0) : r.X.fly; away = 1 - f; wpn.visible = f > 0.02; } else wpn.visible = true;
        if (melee && (act.turn || act.flip || act.toss)) { wpn.rotation.set(act.loose(wpn.position), 0, 0); if (act.toss) wpn.position.add(v2.set(0, act.toss, 0).applyQuaternion(q2.copy(hands.quaternion).invert())); }
        else if (away) { const c = w.F.R.o; wpn.position.set(0, away * 0.35, -away * 1.6); wpn.rotation.set(0, away * 14, 0); v1.copy(c).applyEuler(wpn.rotation); wpn.position.add(c).sub(v1); } else { wpn.position.set(0, 0, 0); wpn.rotation.set(0, 0, 0); }
        for (const k in parts) { const m = parts[k]; m.visible = r.shown[k]; if (m.visible) { m.matrix.copy(r.parts[k]); m.matrixWorldNeedsUpdate = true; } }
        prop.visible = !!r.prop; if (r.prop) { prop.geometry = MOVES.prop(r.prop.key); prop.matrix.copy(r.prop.m); prop.matrixWorldNeedsUpdate = true; }
        if (ads > 0 && w.F.high > 0 && load < 0) { const c = MOVES.cycle(w); q1.setFromAxisAngle(v1.set(1, 0, 0), w.F.high * ads * (c && c.R ? smooth(clamp((anim.since - c.T) * 6 + 1)) : 1)); r.R.p.sub(w.F.R.o).applyQuaternion(q1).add(w.F.R.o); r.R.p.y -= 0.012 * ads; r.R.q.premultiply(q1); }
        if (melee) { give(1, r.R, w.F.R); loosen(r.R.j, act.open); } arm(arms.R, r.R.p, r.R.q, r.R.j);
        /* The left hand: on the weapon, or busy with something else. */
        let two = r.two && (!w.stand || a.model === 'slingshot'), using = false; const shield = p.shieldT > 0, u = !shield && anim.use && USE[KIND[anim.use]];
        if ((u && anim.gear < u.T) || shield) {
          if (extra.userData.item !== anim.item && anim.item) { const s = SKINS[anim.item.s]; extra.geometry = MOVES.weapon(s.cat).geo; extra.material = K.materials(FIN[s.finish]); extra.userData.item = anim.item; }
          const gw = anim.item && MOVES.weapon(SKINS[anim.item.s].cat), f = shield ? null : track(u.k, anim.gear, lk);
          if (shield) { const q = smooth(clamp(anim.gear * 5)) * smooth(clamp(p.shieldT * 4)); extra.position.set(-0.2, -0.46 + q * 0.27, -0.46); extra.rotation.set(-0.1, 0.3, 0); } else { extra.position.set(f[0], f[1], f[2]); extra.rotation.set(f[3], f[4], f[5]); } extra.scale.setScalar(shield ? 1 : 0.62); extra.updateMatrix(); extra.visible = !(u && u.gone && anim.gear > u.gone);
          if (gw) { let h = WIDE.get(gw); if (!h) { const R = gw.F.R; WIDE.set(gw, h = MOVES.frame(-1, R.o, R.y, V(-R.n.x, R.n.y, R.n.z), { ...R.s, an: Math.min(0.3, R.s.an * (shield ? 1 : 0.7)), af: R.s.af * (shield ? 1 : 0.7), index: 'wrap' })); } v1.copy(h.o).multiplyScalar(extra.scale.x).applyQuaternion(extra.quaternion).add(extra.position); q2.copy(extra.quaternion).multiply(h.q); v2.copy(h.p).sub(h.o).applyQuaternion(extra.quaternion).add(v1); m2.compose(v2, q2, ONE).premultiply(m1.copy(hands.matrix).invert()); m2.decompose(L.p, L.q, v1); L.j.set(h.j); if (u && u.gone && anim.gear > u.gone) loosen(L.j, 1); using = true; }
        } else extra.visible = false;
        if (!using) { Rig.copy(L, r.L); if (melee && r.two && w.F.sup) give(-1, L, w.F.sup); }
        if (melee && !using) {
          /* The free hand of a blade stays where it guards you, and gives way when the other one strikes. */
          const g = MOVES.guard(w), l = act.L; q2.copy(hands.quaternion).invert();
          if (g) { const up = smooth(clamp(anim.swap / 0.3)), rest = MOVES.restOf(w); Rig.copy(L, g); L.p.x = L.p.x * thin + l[0] + X0 * 0.7 - (act.now[0] - rest[0]) * 0.08; L.p.y += l[1] + Y0 * 0.7 - (1 - up) * 0.3 - (cl || 0) * 0.2; L.p.z += l[2] + (act.now[2] - rest[2]) * -0.15 - (tall ? 0.08 : 0); L.p.sub(hands.position).applyQuaternion(q2); L.q.premultiply(q2); two = true; }
          else if (two && (l[0] || l[1] || l[2])) L.p.add(v1.set(...l).applyQuaternion(q2));
        }
        two = using || (two && !(anim.gear < 0.2)); const back = u && !using ? clamp(1 - (anim.gear - u.T) / 0.22) : 0; if (back > 0 && !using) L.p.addScaledVector(v1.set(-0.3, -1, 0.3).applyQuaternion(q2.copy(hands.quaternion).invert()), smooth(back) * 0.3);
        arms.L.hand.mesh.visible = two || using; if (!(two || using)) arms.L.on = false; if (arms.L.sleeve) arms.L.sleeve.visible = two || using; if (two || using) arm(arms.L, L.p, L.q, L.j, using ? null : w.w.elbow);
        anim.flash -= dt; flash.visible = anim.flash > 0; if (flash.visible) { flash.position.copy(w.muzzle); flash.position.z -= 0.03; }
        for (let i = 0; i < CN; i++) { const c = brass[i]; if (c.t > 0.8) continue; c.t += dt; c.v.y -= 7 * dt; c.p.addScaledVector(c.v, dt); c.r += c.w * dt; const s = c.t > 0.75 ? 0 : c.s; cases.setMatrixAt(i, m1.compose(c.p, q2.setFromEuler(e1.set(1.3, c.r, c.r * 0.6)), v1.setScalar(s))); cases.instanceMatrix.needsUpdate = true; }
        root.visible = !(a.scope && ads > 0.86);
      },
      dispose() { if (held.mats) K.drop(held.mats); }
    };
    return F;
  };
  return { create, REST, LOOK };
})();
