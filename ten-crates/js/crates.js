/* The ten crates: a hollow body plus a lid that turns on its back edge.
   Body: floor at y = 0. Lid: origin on the hinge, reaching forward along +z. */
var CrateModel = (() => {
  const { Model } = Kit;
  const rect = (w, d, r, x = 0, z = 0) => [[x - w / 2, z - d / 2, r], [x + w / 2, z - d / 2, r], [x + w / 2, z + d / 2, r], [x - w / 2, z + d / 2, r]];
  /* Plan view outline (x, -z) raised from y to y + h. */
  const up = (m, slot, outline, y, h, o = {}) => m.at({ y: y + h / 2, rx: -Math.PI / 2 }, () => m.ex(slot, outline, h, o));
  const tub = (m, W, H, D, r, t, o = {}) => { up(m, o.slot || 'paint', rect(W, D, r), 0, H, { b: o.b ?? 0.05, bs: 2, holes: [rect(W - t * 2, D - t * 2, Math.max(0.01, r - t))] }); up(m, 'body', rect(W - t, D - t, r), 0.02, 0.1, { b: 0 }); };
  const cap = (m, W, h, D, r, t, o = {}) => m.at({ z: D / 2 }, () => { up(m, o.slot || 'paint', rect(W, D, r), 0, h * 0.7, { b: 0.02, holes: [rect(W - t * 2, D - t * 2, Math.max(0.01, r - t))] }); up(m, o.slot || 'paint', rect(W, D, r), h * 0.45, h * 0.55, { b: o.b ?? 0.07, bs: 3 }); up(m, 'body', rect(W - t * 2, D - t * 2, r), h * 0.4, 0.04, { b: 0 }); });
  const S = {};

  S.case = (b, l, W, H, D) => {
    tub(b, W, H, D, 0.22, 0.12); const n = Math.round(W / 0.42), h = H * 0.3;
    for (let i = 0; i <= n; i++) { const x = -W / 2 + 0.3 + (W - 0.6) * i / n; if (Math.abs(x) > W * 0.36) b.both(D / 2, m => m.box('paint', x, H * 0.42, 0, 0.12, H * 0.66, 0.1, { r: 0.04, b: 0.03 })); }
    b.both(D / 2, m => m.box('paint', 0, H - 0.05, 0.02, W - 0.4, 0.1, 0.1, { r: 0.03 })); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('body', x * (W / 2 - 0.1), 0.12, z * (D / 2 - 0.1), 0.3, 0.26, 0.3, { r: 0.08, b: 0.06 });
    b.tube('body', [[-0.34, H * 0.8, D / 2], [-0.32, H * 0.8, D / 2 + 0.2], [0.32, H * 0.8, D / 2 + 0.2], [0.34, H * 0.8, D / 2]], 0.055, { t: 0.2 });
    cap(l, W, h, D, 0.22, 0.12); for (const x of [-W * 0.28, 0, W * 0.28]) l.box('paint', x, h, D / 2, W * 0.2, 0.06, D - 0.44, { r: 0.02, b: 0.025 }); for (const x of [-W * 0.32, W * 0.32]) { l.box('accent', x, -0.02, D + 0.05, 0.28, h + 0.16, 0.1, { r: 0.05, b: 0.03 }); l.box('steel', x, -0.02, D + 0.1, 0.16, 0.08, 0.05, { r: 0.02 }); } l.at({ z: D / 2 }, m => m.box('body', 0, 0.0, 0, W + 0.04, 0.05, D + 0.04, { b: 0.015, r: 0 }));
    return h;
  };
  S.steel = (b, l, W, H, D) => {
    const wave = (w, z, s) => { const p = [], n = Math.round(w / 0.36); for (let i = 0; i < n; i++) { const x = -w / 2 + w * i / n, k = w / n; p.push([x, z], [x + k * 0.2, z + s * 0.07], [x + k * 0.5, z + s * 0.07], [x + k * 0.7, z]); } p.push([w / 2, z]); return p; };
    const F = wave(W - 0.2, D / 2 - 0.09, 1), B = wave(W - 0.2, -D / 2 + 0.09, -1).reverse(); up(b, 'paint', [...F.map(([x, z]) => [x, -z]), ...B.map(([x, z]) => [x, -z])], 0.05, H - 0.1, { b: 0, holes: [rect(W - 0.5, D - 0.5, 0.02)] }); up(b, 'body', rect(W - 0.3, D - 0.3, 0.02), 0.02, 0.1, { b: 0 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box('paint', x * (W / 2 - 0.08), H / 2, z * (D / 2 - 0.08), 0.17, H, 0.17, { b: 0.025 }); for (const y of [0.09, H - 0.09]) b.box('body', x * (W / 2 - 0.07), y, z * (D / 2 - 0.07), 0.24, 0.2, 0.24, { b: 0.03 }); }
    for (const y of [0.08, H - 0.07]) { b.both(D / 2 - 0.07, m => m.box('paint', 0, y, 0, W - 0.2, 0.13, 0.13, { b: 0.02 })); for (const x of [-1, 1]) b.box('paint', x * (W / 2 - 0.07), y, 0, 0.13, 0.13, D - 0.2, { b: 0.02 }); }
    const h = 0.24; l.at({ z: D / 2 }, m => { up(m, 'paint', rect(W, D, 0.02), 0, h * 0.7, { b: 0.03 }); up(m, 'body', rect(W - 0.4, D - 0.4, 0.02), -0.03, 0.06, { b: 0 }); const n = Math.round(W / 0.4); for (let i = 0; i < n; i++) m.box('paint', -W / 2 + W * (i + 0.5) / n, h * 0.76, 0, W / n * 0.55, 0.1, D - 0.3, { b: 0.02 }); });
    for (const x of [-W * 0.38, W * 0.38]) { l.box('accent', x, -0.12, D + 0.05, 0.1, 0.62, 0.07, { b: 0.02 }); l.box('steel', x, -0.36, D + 0.08, 0.26, 0.1, 0.09, { r: 0.03 }); } return h;
  };
  S.can = (b, l, W, H, D) => {
    tub(b, W, H, D, 0.09, 0.1); b.both(D / 2 + 0.01, m => { m.ex('paint', rect(W - 0.34, H - 0.42, 0.12, 0, H * 0.46), 0.08, { b: 0.035, bs: 2, holes: [rect(W - 0.56, H - 0.64, 0.08, 0, H * 0.46)] }); }); for (const x of [-1, 1]) b.box('body', x * W / 2, H * 0.55, 0, 0.09, H * 0.5, D * 0.45, { r: 0.04 }); b.box('body', 0, 0.05, 0, W + 0.04, 0.1, D + 0.04, { b: 0.03 });
    const h = 0.3; cap(l, W + 0.1, h, D + 0.1, 0.1, 0.1, { b: 0.06 }); l.tube('body', [[-0.55, h, D / 2], [-0.5, h + 0.28, D / 2], [0.5, h + 0.28, D / 2], [0.55, h, D / 2]], 0.055, { t: 0.25 }); l.box('accent', 0, h + 0.28, D / 2, 0.62, 0.15, 0.18, { r: 0.06, b: 0.05 }); l.box('steel', 0, -0.02, D + 0.12, 0.5, 0.36, 0.1, { r: 0.05, b: 0.03 }); l.box('body', 0, -0.1, D + 0.17, 0.32, 0.12, 0.06, { r: 0.04 }); return h;
  };
  S.wood = (b, l, W, H, D) => {
    const n = 4, k = (H - 0.06) / n; for (let i = 0; i < n; i++) { const y = 0.05 + k * (i + 0.5); b.both(D / 2 - 0.06, m => m.box('paint', 0, y, 0, W - 0.04, k - 0.035, 0.1, { b: 0.018 })); for (const x of [-1, 1]) b.box('paint', x * (W / 2 - 0.06), y, 0, 0.1, k - 0.035, D - 0.24, { b: 0.018 }); }
    up(b, 'body', rect(W - 0.2, D - 0.2, 0), 0.0, 0.14, { b: 0 }); b.both(D / 2 - 0.13, m => m.box('body', 0, H / 2, 0, W - 0.2, H - 0.06, 0.03, { b: 0 })); for (const x of [-1, 1]) b.box('body', x * (W / 2 - 0.13), H / 2, 0, 0.03, H - 0.06, D - 0.2, { b: 0 });
    b.both(D / 2 + 0.02, m => { for (const x of [-1, 1]) { m.box('accent', x * (W / 2 - 0.16), H / 2, 0, 0.26, H, 0.08, { b: 0.02 }); for (const y of [0.14, H - 0.14]) for (const q of [-0.06, 0.06]) m.pin('steel', x * (W / 2 - 0.16) + q, y, 0.1, 0.025, { seg: 8 }); } }); for (const x of [-1, 1]) { b.box('accent', x * (W / 2 + 0.02), H * 0.62, 0, 0.08, 0.16, D * 0.66, { b: 0.02 }); b.tube('accent', [[x * (W / 2 + 0.06), H * 0.62, -0.28], [x * (W / 2 + 0.16), H * 0.42, -0.16], [x * (W / 2 + 0.16), H * 0.42, 0.16], [x * (W / 2 + 0.06), H * 0.62, 0.28]], 0.035); }
    const h = 0.22, p = 5; for (let i = 0; i < p; i++) l.box('paint', 0, 0.05, D * (i + 0.5) / p, W + 0.06, 0.09, D / p - 0.03, { b: 0.018 }); l.box('body', 0, 0.0, D / 2, W - 0.16, 0.03, D - 0.16, { b: 0 }); for (const x of [-1, 1]) { l.box('accent', x * (W / 2 - 0.16), 0.13, D / 2, 0.26, 0.09, D + 0.04, { b: 0.02 }); for (let i = 0; i < p; i++) l.cyl('steel', x * (W / 2 - 0.16), 0.17, D * (i + 0.5) / p, 0.02, 0.028, { axis: 'y', seg: 8 }); } for (const x of [-0.5, 0.5]) l.box('steel', x, -0.06, D + 0.06, 0.16, 0.34, 0.05, { r: 0.03 }); return h;
  };
  S.chest = (b, l, W, H, D) => {
    const n = 3, k = (H - 0.04) / n; for (let i = 0; i < n; i++) { const y = 0.04 + k * (i + 0.5); b.both(D / 2 - 0.06, m => m.box('paint', 0, y, 0, W - 0.02, k - 0.025, 0.12, { b: 0.02 })); for (const x of [-1, 1]) b.box('paint', x * (W / 2 - 0.06), y, 0, 0.12, k - 0.025, D - 0.26, { b: 0.02 }); } up(b, 'body', rect(W - 0.2, D - 0.2, 0), 0, 0.14, { b: 0 }); b.both(D / 2 - 0.14, m => m.box('body', 0, H / 2, 0, W - 0.2, H - 0.04, 0.03, { b: 0 }));
    const X = [-W / 2 + 0.12, -W * 0.2, W * 0.2, W / 2 - 0.12]; for (const x of X) { b.both(D / 2 + 0.01, m => { m.box('accent', x, H / 2, 0, 0.18, H + 0.02, 0.06, { b: 0.015 }); for (const y of [0.15, H * 0.5, H - 0.15]) m.ball('steel', x, y, 0.03, 0.045, { seg: 10 }); }); } b.box('accent', 0, 0.06, 0, W + 0.05, 0.12, D + 0.05, { b: 0.02 }); b.box('accent', 0, H - 0.05, 0, W + 0.03, 0.1, D + 0.03, { b: 0.015 }); for (const x of [-1, 1]) b.ring('steel', x * (W / 2 + 0.08), H * 0.5, 0, 0.17, 0.035, { axis: 'x' });
    const arc = (r, q = 0.62) => { const p = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; p.push([Math.cos(a) * r, Math.sin(a) * r * q]); } return p; }, h = D / 2 * 0.62; l.at({ z: D / 2 }, m => { m.px('paint', arc(D / 2 - 0.02), -W / 2 + 0.02, W - 0.04, { b: 0.02, crease: 0.1, holes: [arc(D / 2 - 0.16).map(([a, c]) => [a, c + 0.02])] }); for (const x of X) m.px('accent', arc(D / 2 + 0.03, 0.635), x - 0.09, 0.18, { b: 0.015, holes: [arc(D / 2 - 0.1).map(([a, c]) => [a, c + 0.01])] }); for (const x of [-1, 1]) m.px('paint', arc(D / 2 - 0.05), x * (W / 2 - 0.1) - 0.04, 0.08, { b: 0.01 }); });
    l.box('steel', 0, -0.04, D + 0.06, 0.42, 0.46, 0.09, { r: 0.08, b: 0.03 }); l.pin('body', 0, -0.02, 0.02, 0.06, { z: D + 0.11 }); l.box('body', 0, -0.12, D + 0.11, 0.045, 0.14, 0.02, { b: 0 }); return h;
  };
  S.toy = (b, l, W, H, D) => {
    tub(b, W, H, D, 0.34, 0.14, { b: 0.1 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.ball('body', x * (W / 2 - 0.3), 0.0, z * (D / 2 - 0.3), 0.2, { seg: 18 }); up(b, 'accent', rect(W + 0.06, D + 0.06, 0.36), 0.16, 0.16, { b: 0.05, bs: 2, holes: [rect(W - 0.1, D - 0.1, 0.3)] });
    const h = 0.42; cap(l, W + 0.12, h, D + 0.12, 0.4, 0.14, { slot: 'body', b: 0.16 }); l.ball('accent', 0, h + 0.14, D / 2, 0.24); l.cyl('paint', 0, h - 0.04, D / 2, 0.08, 0.32, { axis: 'y' }); const st = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.26 : 0.13; st.push([Math.cos(a) * r, Math.sin(a) * r, 0.03]); } l.at({ y: 0.02, z: D + 0.1, rz: Math.PI }, m => m.ex('accent', st, 0.14, { b: 0.04, bs: 2 })); return h;
  };
  S.cooler = (b, l, W, H, D) => {
    tub(b, W, H, D, 0.26, 0.16, { b: 0.08 }); up(b, 'accent', rect(W + 0.03, D + 0.03, 0.27), 0.14, 0.12, { b: 0.02, holes: [rect(W - 0.1, D - 0.1, 0.2)] }); b.cyl('steel', W / 2 - 0.02, 0.4, 0, 0.12, 0.09); for (const x of [-1, 1]) b.box('body', x * (W / 2 + 0.03), H * 0.72, 0, 0.12, 0.2, 0.7, { r: 0.05, b: 0.04 });
    const h = 0.4; cap(l, W + 0.08, h, D + 0.08, 0.3, 0.16, { slot: 'accent', b: 0.13 }); l.at({ z: D / 2 }, m => { up(m, 'paint', rect(W - 0.7, D - 0.6, 0.16), h - 0.02, 0.06, { b: 0.025 }); }); l.box('body', 0, -0.04, D + 0.1, 0.36, 0.3, 0.1, { r: 0.06, b: 0.04 }); for (const x of [-1, 1]) l.cyl('steel', x * (W / 2 + 0.02) - 0.05, 0.12, D / 2, 0.14, 0.1); l.tube('steel', [[-(W / 2 + 0.1), 0.12, D / 2], [-(W / 2 + 0.08), h + 0.3, D / 2], [-W * 0.36, h + 0.44, D / 2], [W * 0.36, h + 0.44, D / 2], [W / 2 + 0.08, h + 0.3, D / 2], [W / 2 + 0.1, 0.12, D / 2]], 0.045, { t: 0.3, n: 50 }); l.cyl('body', -0.45, h + 0.45, D / 2, 0.9, 0.09); return h;
  };

  return (c) => {
    const b = new Model(), l = new Model(), [W, H, D] = c.size;
    const h = S[c.style](b, l, W, H, D);
    return { body: b.bake(), lid: l.bake(), W, H, D, h };
  };
})();

/* A foil packet: pillow-shaped, crimped shut and saw-toothed at both ends. The strip along the top tears off. */
var PackModel = c => {
  const T = THREE, [W, H, D] = c.size, TEAR = H - 0.4, SEAL = 0.3, NU = 44;
  const deep = (u, y) => { const x = Math.abs(u * 2 - 1), e = Math.min(1, Math.max(0, (Math.min(y, H - y) - SEAL) / 0.95)), k = Math.sin(e * Math.PI / 2) ** 0.7; return 0.016 + D / 2 * (1 - x ** 3.2) ** 0.62 * k * (1 + 0.035 * Math.sin(u * 31 + y * 2) * (1 - e) + 0.02 * Math.sin(u * 9 - y * 5)); };
  const sheet = (y0, y1, teeth) => {
    const nv = Math.max(6, Math.ceil((y1 - y0) / 0.055)), P = [], uv = [], I = [];
    for (const side of [1, -1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= NU; i++) {
      const u = i / NU; let y = y0 + (y1 - y0) * j / nv; const seal = Math.min(y, H - y) < SEAL; let z = deep(u, y) + (seal ? 0.012 * (j % 2) : 0);
      if ((j === 0 && teeth < 0) || (j === nv && teeth > 0)) y += (i % 2 ? 0.05 : 0) * -teeth;
      P.push((u - 0.5) * W * (1 - 0.03 * Math.sin(Math.min(1, Math.min(y, H - y) / H * 2) * Math.PI / 2)), y, z * side); uv.push(side > 0 ? u : 1 - u, y / H);
    }
    const n = (nv + 1) * (NU + 1), q = (a, b, c, d, f) => f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
    for (let s = 0; s < 2; s++) for (let j = 0; j < nv; j++) for (let i = 0; i < NU; i++) { const a = s * n + j * (NU + 1) + i; q(a, a + 1, a + NU + 2, a + NU + 1, !s); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  return { body: sheet(0, TEAR, -1), strip: sheet(TEAR, H, 1).translate(0, -TEAR, 0), W, H: TEAR, D };
};
