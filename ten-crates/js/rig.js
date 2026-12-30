/* What a pair of hands does with a weapon at this very moment: where each hand is, how the weapon tilts, where its moving parts are.
   It follows the choreography of moves.js and works in the space of the weapon, so the hands on your screen and the figures share it. */
var Rig = (() => {
  const T = THREE, U = 0.1, { track, follow } = MOVES, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t);
  const ONE = V(1, 1, 1), spot = () => ({ p: V(), q: new T.Quaternion(), j: new Float32Array(Hands.JOINTS * 3) });
  const copy = (a, b) => { a.p.copy(b.p); a.q.copy(b.q); a.j.set(b.j); return a; }, ZERO = [0, 0, 0, 0, 0, 0];

  /* far: a figure, with shorter arms than yours. */
  const create = far => {
    const m1 = new T.Matrix4(), m2 = new T.Matrix4(), m3 = new T.Matrix4(), v1 = V(), v2 = V(), q1 = new T.Quaternion(), ring = Array.from({ length: 12 }, spot); let at = 0;
    const S = {
      o: null, R: spot(), L: spot(), two: false, X: {}, g: [...ZERO], turn: 0, trig: 0, plan: null, was: -1, prop: null, cues: [],
      /* Matrices of the parts, in the space of the weapon; null = out of sight. */
      parts: {}, belt: V(-0.25, -0.55, 0.1),
      set(o) { if (S.o === o) return; S.o = o; S.plan = null; S.was = -1; S.turn = 0; S.prop = null; S.parts = {}; for (const k in o.parts) S.parts[k] = new T.Matrix4(); S.shown = {}; },
      /* s: { load: 0..1 or -1, empty, missing, since: seconds since the last shot, ammo, trigger: 0..1, spin } */
      step(o, s) {
        S.set(o); const { F, a, w, move } = o, X = S.X; S.cues.length = 0; for (const k in X) delete X[k]; S.prop = null; for (let i = 0; i < 6; i++) S.g[i] = 0;
        const sup = far ? F.sup3 : F.sup, loading = s.load >= 0 && o.kind;
        if (loading && !(S.was >= 0 && s.load >= S.was)) { S.plan = MOVES.plan(o, s.empty, s.missing); S.was = 0; } const P = loading ? S.plan : null, t = s.load;
        const c = !loading && MOVES.cycle(o), ct = c && s.since < c.T ? s.since : -1;
        /* Parts. */
        if (P) for (const k in P.X) { if (P.X[k]) X[k] = track(P.X[k], t)[0]; } else if (ct >= 0) for (const k in c.X) X[k] = track(c.X[k], ct)[0]; else if (a.reload && s.ammo <= 0 && w.cycle === 'slide' && a.slot === 'sidearm') X.slide = 1; else if (w.cycle === 'string') X.string = s.ammo > 0 ? 0 : 1; if (S.parts.bands) { if (X.bands === undefined) X.bands = s.ammo > 0 ? 1 : 0; X.shot = 1 - X.bands; }
        if (X.turn !== undefined) X.angle = (S.turn - 1 + smooth(X.turn)) * Math.PI / 3; else X.angle = S.turn * Math.PI / 3; if (o.parts.spin) X.spin = s.spin || 0;
        const get = (place, x, y, z) => {
          const r = ring[at = (at + 1) % ring.length];
          if (place === 'belt') { copy(r, F.mag || F.port || sup || F.R); r.p.copy(S.belt); }
          else if (place === 'fore') { copy(r, sup); m1.copy(move.barrel(X.barrel || 0)); r.p.applyMatrix4(m1); r.q.premultiply(q1.setFromRotationMatrix(m1)); }
          else copy(r, place === 'sup' ? sup : F[place] || F.R);
          r.p.x += x * U; r.p.y += y * U; r.p.z += z * U; return r;
        };
        /* Hands. */
        S.two = !!sup; const LK = P ? P.L : ct >= 0 ? c.L : null, RK = P ? P.R : ct >= 0 ? c.R : null, lt = P ? t : ct;
        if (sup) { if (LK) follow(LK, lt, get, S.L); else copy(S.L, sup); }
        S.trig = Math.max(s.trigger || 0, 0);
        if (RK) follow(RK, lt, get, S.R); else { copy(S.R, F.R); if (F.safe && F.safe !== F.R && S.trig < 1) for (let i = 0; i < S.R.j.length; i++) S.R.j[i] = F.safe.j[i] + (F.R.j[i] - F.safe.j[i]) * S.trig; }
        const G = P ? P.G : ct >= 0 ? c.G : null; if (G) track(G, lt, S.g);
        /* Where the loose things are. */
        for (const k in S.parts) { const m = S.parts[k], v = X[k === 'spin' ? 'spin' : k] || 0; if (k === 'wheel') m.copy(move.wheel(v, X.angle)); else if (move[k]) m.copy(move[k](v)); else m.identity(); S.shown[k] = !(k === 'shot' && !P && (s.ammo <= 0 || ct >= 0 && c.late && ct < c.late)); }
        if (P) {
          for (const k of ['mag', 'shot']) if (S.parts[k]) { let now = null, before = false, after = false; for (const e of P.carry) if (e[2] === k) { if (t >= e[0] && t < e[1]) now = e; else if (t >= e[1]) before = true; else after = true; } if (now) { this.bring(S.parts[k], get(now[3], 0, 0, 0)); S.shown[k] = true; } else S.shown[k] = !(after && (before || k === 'shot')) && !(k === 'shot' && P.hide.shot !== undefined && t < P.hide.shot); }
          for (const e of P.carry) if (t >= e[0] && t < e[1] && e[2] !== 'mag' && e[2] !== 'shot') { const place = e[3] === 'muzRod' ? 'muz' : e[3]; this.bring(m2, get(place, 0, 0, 0)); S.prop = { key: e[2], m: m3.copy(m2).multiply(this.seat(e[3], m1)) }; break; }
          for (const e of P.cues) if (e[0] <= t && e[0] > S.was) S.cues.push(e[1]);
        }
        S.was = loading ? t : -1; return S;
      },
      /* From where the left hand would be with the thing in its place, to where it is now. */
      bring(m, home) { m.compose(S.L.p, S.L.q, ONE).multiply(m1.compose(home.p, home.q, ONE).invert()); return m; },
      /* Where a loose thing sits once it is in. */
      seat(place, m) {
        const { F } = S.o; if (place === 'port') return m.makeTranslation(F.portSeat.x, F.portSeat.y, F.portSeat.z); if (place === 'muz') return m.makeTranslation(F.muzAt.x, F.muzAt.y, F.muzAt.z); if (place === 'muzRod') return m.makeTranslation(F.muzAt.x, F.muzAt.y, F.muzAt.z + 0.15);
        if (place === 'breech') return m.extractRotation(F.open).setPosition(F.breechAt); if (place === 'wheel') return m.makeTranslation(F.wheelAt.x + F.wheelOut.x, F.wheelAt.y + F.wheelOut.y, F.wheelAt.z); const o = F[place] ? F[place].o : v1.set(0, 0, 0); return m.makeTranslation(o.x, o.y, o.z);
      },
      shot() { S.turn++; }
    };
    return S;
  };
  /* The middle of what a hand holds, for figures whose hands are simpler. */
  const grip = (out, h, side) => out.set(-side * (Hands.PALM + 0.15) * U, 0, Hands.HZ * U).applyQuaternion(h.q).add(h.p);
  return { create, grip, spot, copy };
})();
