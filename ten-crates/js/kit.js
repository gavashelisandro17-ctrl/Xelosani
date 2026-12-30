/* Modelling kit. Every item in the game is built from these few primitives.
   Axes: x runs along the item (muzzle / blade tip to the right), y is up, z faces the viewer.
   Each part goes into a material slot; the skin texture is only applied to "paint". */
var Kit = (() => {
  const T = THREE;
  const SLOTS = ['paint', 'body', 'steel', 'accent', 'glow', 'glass'];

  /* Outline: an SVG-like path string (absolute M L H V Q C Z) or a list of [x, y, cornerRadius]. */
  function shape(o) {
    if (o instanceof T.Shape) return o;
    const s = new T.Shape();
    if (typeof o === 'string') {
      const t = o.match(/[MLHVQCZ]|-?\d*\.?\d+/g);
      let i = 0, c = '', x = 0, y = 0;
      const n = () => parseFloat(t[i++]);
      while (i < t.length) {
        if (/[A-Z]/.test(t[i])) c = t[i++];
        if (c === 'M') { x = n(); y = n(); s.moveTo(x, y); c = 'L'; }
        else if (c === 'L') { x = n(); y = n(); s.lineTo(x, y); }
        else if (c === 'H') { x = n(); s.lineTo(x, y); }
        else if (c === 'V') { y = n(); s.lineTo(x, y); }
        else if (c === 'Q') { const a = n(), b = n(); x = n(); y = n(); s.quadraticCurveTo(a, b, x, y); }
        else if (c === 'C') { const a = n(), b = n(), d = n(), e = n(); x = n(); y = n(); s.bezierCurveTo(a, b, d, e, x, y); }
        else if (c === 'Z') { s.closePath(); }
      }
      return s;
    }
    const k = o.length;
    for (let i = 0; i < k; i++) {
      const p = o[i], a = o[(i + k - 1) % k], b = o[(i + 1) % k], r = p[2] || 0;
      if (r) {
        const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
        const ra = Math.min(r, la / 2) / la, rb = Math.min(r, lb / 2) / lb;
        const ax = p[0] + (a[0] - p[0]) * ra, ay = p[1] + (a[1] - p[1]) * ra;
        i ? s.lineTo(ax, ay) : s.moveTo(ax, ay);
        s.quadraticCurveTo(p[0], p[1], p[0] + (b[0] - p[0]) * rb, p[1] + (b[1] - p[1]) * rb);
      } else i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]);
    }
    s.closePath();
    return s;
  }

  /* Closed outline given in polar form, for fluted cylinders, gears and flanges. */
  function polar(n, fn) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = fn(a, i); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return pts;
  }

  class Model {
    constructor() {
      this.parts = Object.fromEntries(SLOTS.map(s => [s, { p: [], n: [], uv: [], e: [] }]));
      this.m = new T.Matrix4(); this.log = []; this.tag = null;
    }

    /* Everything fn adds belongs to a part that can move on its own, such as a magazine. See moves.js. */
    part(tag, fn) { const keep = this.tag; this.tag = tag; fn(this); this.tag = keep; return this; }

    /* Run fn with everything it adds moved / rotated / scaled. */
    at(o, fn) {
      const keep = this.m;
      const s = o.s ?? 1;
      const l = new T.Matrix4().compose(
        new T.Vector3(o.x || 0, o.y || 0, o.z || 0),
        new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
        new T.Vector3(o.sx ?? s, o.sy ?? s, o.sz ?? s));
      this.m = keep.clone().multiply(l);
      fn(this);
      this.m = keep;
      return this;
    }

    /* Same part on the near and the far side. */
    both(z, fn) { this.at({ z }, fn); this.at({ z: -z, sz: -1 }, fn); return this; }

    /* Bake a geometry: creased normals, unfolded side-projected UVs, edge flag for wear. */
    add(slot, geo, edgeFn, crease = 0.62) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const src = g.attributes.position, n = src.count, out = this.parts[slot];
      const P = new Float32Array(n * 3), v = new T.Vector3();
      const flip = this.m.determinant() < 0;
      for (let i = 0; i < n; i++) {
        const j = flip ? i - i % 3 + [0, 2, 1][i % 3] : i;
        v.fromBufferAttribute(src, j).applyMatrix4(this.m);
        P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
      }
      const F = new Float32Array(n), map = new Map(), cos = Math.cos(crease);
      let D = 0; const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { const k = i % 3; if (P[i] < box[k]) box[k] = P[i]; if (P[i] > box[k + 3]) box[k + 3] = P[i]; }
      const from = out.p.length / 3; const key = i => (Math.round(P[i * 3] * 2e3) * 131072 + Math.round(P[i * 3 + 1] * 2e3)) * 131072 + Math.round(P[i * 3 + 2] * 2e3);
      const keys = new Array(n);
      for (let i = 0; i < n; i += 3) {
        const a = i * 3, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2];
        const wx = P[a + 6] - P[a], wy = P[a + 7] - P[a + 1], wz = P[a + 8] - P[a + 2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        F[i] = nx; F[i + 1] = ny; F[i + 2] = nz;
        for (let k = 0; k < 3; k++) {
          const q = keys[i + k] = key(i + k);
          let l = map.get(q); if (!l) map.set(q, l = []);
          l.push(i);
          D = Math.max(D, Math.abs(P[(i + k) * 3 + 2]));
        }
      }
      for (let i = 0; i < n; i += 3) {
        const fx = F[i], fy = F[i + 1], fz = F[i + 2], fl = Math.hypot(fx, fy, fz);
        if (fl < 1e-9) continue;
        const ax = Math.abs(fx) / fl, ay = Math.abs(fy) / fl, az = Math.abs(fz) / fl;
        const e = edgeFn ? edgeFn(g, i) : 0;
        for (let k = 0; k < 3; k++) {
          const q = i + k, x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2];
          let sx = 0, sy = 0, sz = 0;
          for (const j of map.get(keys[q])) {
            const gl = Math.hypot(F[j], F[j + 1], F[j + 2]);
            if (gl > 1e-9 && (F[j] * fx + F[j + 1] * fy + F[j + 2] * fz) / (gl * fl) > cos) { sx += F[j]; sy += F[j + 1]; sz += F[j + 2]; }
          }
          const sl = Math.hypot(sx, sy, sz) || 1;
          out.p.push(x, y, z);
          out.n.push(sx / sl, sy / sl, sz / sl);
          const d = D - Math.abs(z);
          if (az >= 0.45) out.uv.push(x, y);
          else if (ay >= ax) out.uv.push(x, y + Math.sign(fy) * d);
          else out.uv.push(x + Math.sign(fx) * d, y);
          out.e.push(e);
        }
      }
      this.log.push({ slot, from, to: out.p.length / 3, box, tag: this.tag });
      return this;
    }

    /* Flat outline with thickness (centred on z) and chamfered edges. */
    ex(slot, outline, d, o = {}) {
      const s = shape(outline);
      if (o.holes) s.holes = o.holes.map(h => shape(h));
      const b = Math.min(o.b ?? 0.035, d * 0.45);
      const g = new T.ExtrudeGeometry(s, {
        depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b,
        bevelSegments: o.bs || 1, curveSegments: o.seg || 7
      });
      g.translate(0, 0, (o.z || 0) - d / 2 + b);
      return this.add(slot, g, b > 0 ? (q, i) => {
        const p = q.attributes.position, z = [p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)];
        const r = Math.max(...z) - Math.min(...z);
        return r > 1e-5 && r < b * 1.01 ? 1 : 0;
      } : null, o.crease);
    }

    /* Outline in the y/z plane pushed along x. */
    px(slot, outline, x, l, o = {}) {
      return this.at({ x: x + l / 2, y: o.y || 0, z: o.z || 0, ry: Math.PI / 2 }, () => this.ex(slot, outline, l, { ...o, z: 0 }));
    }

    /* Block by centre and size. r rounds the corners seen from the side. */
    box(slot, x, y, z, w, h, d, o = {}) {
      const r = o.r || 0, a = w / 2, c = h / 2;
      return this.at({ x, y, z, rx: o.rx, ry: o.ry, rz: o.rz }, () =>
        this.ex(slot, [[-a, -c, r], [a, -c, r], [a, c, r], [-a, c, r]], d, { b: o.b ?? Math.min(0.03, w / 5, h / 5, d / 5), bs: o.bs }));
    }

    /* Turned part: profile [[position along axis, radius], ...]. */
    lathe(slot, prof, o = {}) {
      /* The outside has to run up the axis for the faces to point outwards. */
      let up = 0;
      for (let i = 1; i < prof.length; i++) up += (prof[i][0] - prof[i - 1][0]) * (prof[i][1] + prof[i - 1][1]);
      if (up < 0) prof = [...prof].reverse();
      const g = new T.LatheGeometry(prof.map(([a, r]) => new T.Vector2(Math.max(r, 0), a)), o.seg || 24, o.from || 0, o.arc || Math.PI * 2);
      const ax = o.axis || 'x';
      if (ax === 'x') g.rotateZ(-Math.PI / 2); else if (ax === 'z') g.rotateX(Math.PI / 2);
      g.translate(o.x || 0, o.y || 0, o.z || 0);
      return this.add(slot, g, null, o.crease ?? 0.5);
    }

    /* Cylinder or cone from (x,y,z) along an axis, with chamfered rims. */
    cyl(slot, x, y, z, l, r, o = {}) {
      const r2 = o.r2 ?? r, b = o.b ?? Math.min(0.03, r * 0.25, l * 0.25);
      return this.lathe(slot, [[0, 0], [0, r - b], [b, r], [l - b, r2], [l, r2 - b], [l, 0]], { x, y, z, axis: o.axis, seg: o.seg || (r > 0.25 ? 28 : r > 0.08 ? 18 : 10) });
    }
    /* Cylinder through the item, centred on z: pins, wheels, drums. */
    pin(slot, x, y, d, r, o = {}) { return this.cyl(slot, x, y, (o.z || 0) - d / 2, d, r, { ...o, axis: 'z' }); }

    /* Open pipe along x. */
    pipe(slot, x, y, z, l, r, ri, o = {}) {
      const b = Math.min(0.025, (r - ri) * 0.3);
      return this.lathe(slot, [[0.02, ri], [0, ri + b], [0, r - b], [b, r], [l - b, r], [l, r - b], [l, ri + b], [l - 0.02, ri], [0.02, ri]], { x, y, z, axis: o.axis, seg: o.seg || 26 });
    }

    /* Round bar bent through points. */
    tube(slot, pts, r, o = {}) {
      const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2] || 0)), !!o.closed, 'catmullrom', o.t ?? 0.5);
      const n = o.n || pts.length * 6;
      this.add(slot, new T.TubeGeometry(c, n, r, o.seg || 10, !!o.closed), null, 1);
      if (!o.closed) for (const q of [pts[0], pts[pts.length - 1]]) this.ball(slot, q[0], q[1], q[2] || 0, r * 0.99, { seg: 10 });
      return this;
    }

    ball(slot, x, y, z, r, o = {}) {
      const g = new T.SphereGeometry(r, o.seg || 22, Math.ceil((o.seg || 22) * 0.6), 0, Math.PI * 2, o.from || 0, o.arc || Math.PI);
      g.scale(o.sx || 1, o.sy || 1, o.sz || 1);
      if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz);
      g.translate(x, y, z);
      return this.add(slot, g, null, 1);
    }

    ring(slot, x, y, z, R, r, o = {}) {
      const g = new T.TorusGeometry(R, r, o.rs || 10, o.seg || 28, o.arc || Math.PI * 2);
      if (o.rot) g.rotateZ(o.rot);
      if (o.axis === 'x') g.rotateY(Math.PI / 2); else if (o.axis === 'y') g.rotateX(Math.PI / 2);
      g.translate(x, y, z);
      return this.add(slot, g, null, 1);
    }

    /* Ground blade between a thick line (spine) and a sharp line (edge). */
    blade(spine, edge, o = {}) {
      const n = o.n || 36, t = (o.t || 0.12) / 2, f = o.ridge ?? 0.55;
      const A = shape(spine).getSpacedPoints(n), B = shape(edge).getSpacedPoints(n);
      const flat = [], grind = [], hone = [], quad = (l, a, b, c, d) => l.push(...a, ...b, ...c, ...a, ...c, ...d);
      const row = i => {
        const a = A[i], b = B[i], k = o.taper ? 1 - o.taper * (i / n) ** 2 : 1;
        return { s: z => [a.x, a.y, z * t * k], r: z => [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, z * t * k], g: (z, w, u) => { const h = f + (1 - f) * u; return [a.x + (b.x - a.x) * h, a.y + (b.y - a.y) * h, z * t * k * w]; }, e: [b.x, b.y, 0] };
      };
      /* Hollow grind: the sides curve in towards the edge, which ends in a short, steeper bevel. */
      const hollow = [[1, 0], [0.7, 0.3], [0.48, 0.6], [0.34, 0.86]];
      for (let i = 0; i < n; i++) {
        const p = row(i), q = row(i + 1);
        for (const z of [1, -1]) {
          const w = (l, a, b, c, d) => z > 0 ? quad(l, a, b, c, d) : quad(l, d, c, b, a);
          if (f > 0) w(flat, p.s(z), p.r(z), q.r(z), q.s(z));
          for (let j = 0; j < 3; j++) w(grind, p.g(z, ...hollow[j]), p.g(z, ...hollow[j + 1]), q.g(z, ...hollow[j + 1]), q.g(z, ...hollow[j]));
          w(hone, p.g(z, ...hollow[3]), p.e, q.e, q.g(z, ...hollow[3]));
        }
        if (o.back !== false) quad(flat, p.s(-1), p.s(1), q.s(1), q.s(-1));
      }
      const mk = l => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l, 3)); return g; };
      /* The paths may run either way round; make the faces point outwards. */
      const fix = l => {
        let s = 0;
        for (let i = 0; i < l.length; i += 9) {
          const nz = (l[i + 3] - l[i]) * (l[i + 7] - l[i + 1]) - (l[i + 4] - l[i + 1]) * (l[i + 6] - l[i]);
          s += nz * (l[i + 2] + l[i + 5] + l[i + 8]);
        }
        if (s < 0) for (let i = 0; i < l.length; i += 9) for (let k = 0; k < 3; k++) [l[i + 3 + k], l[i + 6 + k]] = [l[i + 6 + k], l[i + 3 + k]];
        return l;
      };
      if (flat.length) this.add(o.flat || 'paint', mk(fix(flat)), null, 0.3);
      return this.add(o.grind || 'steel', mk(fix(grind)), null, 0.4).add(o.grind || 'steel', mk(fix(hone)), null, 0.3);
    }
    /* Double-edged blade: centre line plus two edges. */
    dagger(mid, e1, e2, o = {}) {
      for (const e of [e1, e2]) this.blade(mid, e, { ...o, back: false });
      return this;
    }

    /* One geometry with a material group per slot, in modelling units. */
    bake() {
      const all = { p: [], n: [], uv: [], e: [] }, g = new T.BufferGeometry();
      for (const [i, s] of SLOTS.entries()) {
        const q = this.parts[s], c = q.p.length / 3;
        if (!c) continue;
        g.addGroup(all.p.length / 3, c, i);
        for (const k of ['p', 'n', 'uv', 'e']) { const a = all[k], b = q[k]; for (let j = 0; j < b.length; j++) a.push(b[j]); }
      }
      g.setAttribute('position', new T.Float32BufferAttribute(all.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(all.n, 3));
      g.computeBoundingBox();
      const B = g.boundingBox, L = Math.max(B.max.x - B.min.x, (B.max.y - B.min.y) * 1.2), cy = (B.max.y + B.min.y) / 2;
      /* A second set in modelling units, so the grain of the material has the same size on every item. */
      g.setAttribute('uv1', new T.Float32BufferAttribute(all.uv, 2));
      for (let i = 0; i < all.uv.length; i += 2) {
        all.uv[i] = (all.uv[i] - B.min.x) / L;
        all.uv[i + 1] = 0.5 + (all.uv[i + 1] - cy) / L * 2;
      }
      g.setAttribute('uv', new T.Float32BufferAttribute(all.uv, 2));
      g.setAttribute('edge', new T.Float32BufferAttribute(all.e, 1));
      return g;
    }

    /* Baked, tilted and scaled to fit a w x h x d box around the origin. */
    build({ w = 2.4, h = 1.6, tilt = 0, d = 1.6 } = {}) {
      const g = this.bake();
      g.center();
      if (tilt) g.rotateZ(tilt);
      g.computeBoundingBox();
      const S = g.boundingBox.getSize(new T.Vector3());
      const k = Math.min(w / S.x, h / S.y, d / S.z);
      g.center(); g.scale(k, k, k);
      g.computeBoundingBox(); g.computeBoundingSphere();
      return g;
    }
  }

  return { Model, SLOTS, shape, polar };
})();
