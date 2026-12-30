/* How every weapon is held, loaded, worked and swung.
   weapon() turns a model into something hands can use: its moving parts, and where a hand goes on it. The rest is choreography:
   lists of keys over time, shared by the hands you see in first person and by the figures. Nothing here changes the rules of match.js.
   Space of a weapon in hand: the grip is at 0, the muzzle points to -z, y is up, metres. Keys use tenths of a metre. */
var MOVES = (() => {
  const T = THREE, U = 0.1, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { list } = ARSENAL;

  /* ---------- what is special about each model, in model units (see kit.js) ----------
     kind: how it is loaded. fin: what makes it ready afterwards. cycle: what moves after every shot. cut: regions [x0, y0, x1, y1, z0, z1] that move.
     sup: where the left hand goes. rake, tilt: how the grip leans, and how the handle lies in the palm. pull: the way a magazine comes out. */
  const STOCK = { rake: 1.12, tilt: 0.95 }, AR = { cut: { slide: [-0.2, 0.1, 0.06, 0.26] }, charge: [-0.05, 0.16], travel: 0.45, cycle: null }, AK = { cut: { slide: [1.1, -0.06, 1.9, 0.12, 0.16, 0.5] }, charge: [1.72, 0.14], travel: 0.5, cycle: 'slide' };
  const BASE = {
    pistol: { thumb: 'flat', kind: 'mag', fin: 'slide', cycle: 'slide', travel: 0.34, sup: ['pair'], stance: 'pistol' },
    smg: { kind: 'mag', fin: 'slide', stance: 'long' }, rifle: { kind: 'mag', fin: 'slide', stance: 'long' }, shotgun: { kind: 'shells', fin: 'pump', cycle: 'pump', stance: 'long' }, sniper: { kind: 'mag', fin: 'bolt', cycle: 'bolt', stance: 'long' }, heavy: { kind: 'mag', fin: 'slide', stance: 'long' },
    knife: { stance: 'knife' }, blade: { stance: 'sword', tilt: 0.42, sup: ['hilt'] }, gear: {}
  };
  const pistolCut = (L, H) => ({ slide: [-0.05, -0.03, L + 0.16, H + 0.3] });
  const W = {
    pocket: { cut: pistolCut(1.28, 0.29) }, service: { cut: pistolCut(1.95, 0.33) }, silenced: { cut: pistolCut(1.85, 0.33) }, handcannon: { cut: pistolCut(2.55, 0.48), travel: 0.45 },
    machinepistol: { cut: pistolCut(1.75, 0.33), sup: ['grip', 1.57, -0.58, 0.02] }, target: { cycle: null, stick: [0.12, -0.3, 0.12, 1.2, 0.36, 0.26], charge: [0.35, 0.3] },
    broomhandle: { kind: 'clip', fin: null, cut: { slide: [0.82, 0.34, 1.2, 0.52] }, travel: 0.4, port: [0.95, 0.44] },
    revolver: { kind: 'wheel', cycle: 'turn', fin: null, cut: { wheel: [0.33, -0.36, 1.2, 0.42] }, wheel: [0.4, 0.03], rake: 0.32 }, snubnose: { kind: 'wheel', cycle: 'turn', fin: null, cut: { wheel: [0.33, -0.36, 1.2, 0.42] }, wheel: [0.4, 0.03], rake: 0.32 },
    flintlock: { kind: 'muzzle', cycle: null, fin: null, muzzle: [3.46, 0.14], rake: 0.62 },

    greasegun: { charge: [1.4, 0.3] }, sidemag: { pull: [-0.34, 0, 0.94], grab: ['under', 1.72, 0, 0.92], sup: ['cup', 2.95], charge: [0.9, 0.24], cut: { mag: [1.2, -0.4, 2.9, 0.4, 0.3, 3] }, rake: 0.6, tilt: 0.4 }, boxsmg: { charge: [1.35, 0.4] }, foldingsmg: { sup: ['grip', 2.1, -0.66, 0.05], charge: [1.2, 0.36] },
    silencedsmg: { charge: [1.0, 0.3] }, helical: { cut: { mag: [1.5, -0.9, 4.4, -0.17] }, grab: ['cup', 2.9, -0.8, 0.28], sup: ['cup', 2.9], charge: [1.2, 0.2] }, compactsmg: { charge: [3.0, 0.27] }, offsetsmg: { sup: ['cup', 2.62, -1], charge: [1.5, 0.42] },
    pdw: { pull: [0, 1, 0], cut: { mag: [-1.62, 0.12, 1.3, 0.44] }, grab: ['over', -0.5, 0.3, 0.2], fin: null, sup: ['grip', 1.62, -0.62, 0.1], rake: 0.1, tilt: 0.1, at: [0.3, -0.66, 0.15], an: 0.15, af: 0.2 }, tommy: { grab: ['side', 1.95, -0.86, 0.28], sup: ['grip', 3.25, -0.6, 0.04], charge: [1.0, 0.36] },

    pump: { ...STOCK, port: [1.0, -0.42] }, breacher: { port: [0.9, -0.42] }, bullpupshotgun: { port: [-0.9, -0.56], cut: { pump: [1.65, -1.2, 2.85, -0.2] }, sup: ['grip', 2.22, -0.84, 0.05] },
    levershotgun: { rake: 0.75, tilt: 0.62, port: [0.95, 0.0, 0.2], fin: 'lever', cycle: 'lever', pivot: [1.0, -0.46], sup: ['cup', 2.7] }, autoshotgun: { cut: { slide: [1.6, -0.06, 1.8, 0.1, 0.1, 0.4] }, port: [1.2, -0.42], fin: 'slide', cycle: 'slide', charge: [1.7, 0.14], travel: 0.5 },
    drumshotgun: { kind: 'mag', fin: 'slide', cycle: null, cut: { mag: [0.8, -1.14, 2.5, 0.56] }, grab: ['side', 1.65, -0.45, 0.48], sup: ['grip', 3.0, -0.42, 0.04], charge: [1.6, 0.6] },
    doublebarrel: { ...STOCK, kind: 'break', fin: null, cycle: null, cut: { barrel: [0.9, -0.62, 7, 0.45] }, hinge: [0.95, -0.24], breech: [0.95, 0.06], sup: ['cup', 2.4] }, sawnoff: { kind: 'break', fin: null, cycle: null, cut: { barrel: [0.9, -0.62, 7, 0.45] }, hinge: [0.95, -0.24], breech: [0.95, 0.06], sup: ['cup', 1.75], rake: 0.5 },
    quadbarrel: { kind: 'break', fin: null, cycle: null, cut: { barrel: [1.02, -0.7, 7, 0.5] }, hinge: [1.0, -0.3], breech: [1.1, 0.0], sup: ['cup', 1.8], rake: 0.5, pairs: 2 }, blunderbuss: { ...STOCK, kind: 'muzzle', fin: null, cycle: null, muzzle: [3.82, 0.18], sup: ['cup', 1.9] },

    stormrifle: { charge: [1.6, 0.26] }, battlerifle: { charge: [1.0, 0.2] }, stubby: AK, fieldrifle: AK, burst: { charge: [0.9, 0.6], sup: ['cup', 2.3] }, bullpup: { sup: ['grip', 2.51, -0.5, 0.0], charge: [1.95, 0.24] }, carbine: AR, grenadier: AR, drumrifle: { ...AR, grab: ['side', 1.92, -1.3, 0.34], sup: ['grip', 3.72, -0.64, 0.12] },
    modular: { sup: ['grip', 3.54, -0.52, 0.08], charge: [1.4, 0.4] },

    musket: { ...STOCK, kind: 'muzzle', fin: null, cycle: null, muzzle: [6.95, 0.12], sup: ['cup', 3.0] }, lever: { rake: 0.95, tilt: 0.8, kind: 'shells', port: [0.95, 0.12, 0.17], fin: 'lever', cycle: 'lever', pivot: [0.95, -0.36], sup: ['cup', 2.6] },
    hunting: { rake: 0.95, tilt: 0.8, kind: 'shells', port: [1.0, 0.3], cut: { bolt: [-0.05, -0.3, 0.4, 0.3, 0.06, 0.7] }, knob: [0.08, -0.14, 0.41], bore: 0.14 }, scout: { rake: 0.5, tilt: 0.25, cut: { bolt: [0.1, -0.3, 0.5, 0.25, 0.06, 0.7], mag: [0.98, -0.66, 1.62, -0.24] }, well: [1.3, -0.3, 0, 0.36], knob: [0.22, -0.14, 0.41], bore: 0.12, sup: ['cup', 2.35] },
    marksman: { fin: 'slide', cycle: 'slide', cut: { slide: [0.9, -0.02, 1.12, 0.12, 0.1, 0.4] }, charge: [1.0, 0.2], travel: 0.45, rake: 0.45 }, whisper: { fin: 'slide', cycle: null, charge: [1.0, 0.2], rake: 0.35 }, bullpupsniper: { cut: { bolt: [-0.5, -0.15, -0.1, 0.2, 0.2, 0.7] }, knob: [-0.3, 0.02, 0.36], bore: 0.02, sup: ['cup', 2.0] },
    chassis: { cut: { bolt: [0.1, -0.3, 0.5, 0.25, 0.06, 0.7] }, knob: [0.27, -0.13, 0.52], bore: 0.18, sup: ['cup', 3.0] }, boltsniper: { rake: 0.42, tilt: 0.2, cut: { bolt: [0.1, -0.35, 0.5, 0.3, 0.08, 0.7], mag: [1.15, -0.85, 2.05, -0.44] }, well: [1.6, -0.5, 0, 0.34], knob: [0.25, -0.16, 0.54], bore: 0.16, sup: ['cup', 2.7] },
    antimateriel: { fin: 'slide', cycle: 'recoil', cut: { recoil: [4.7, -0.5, 8.9, 0.5] }, charge: [2.0, 0.3], sup: ['cup', 3.0] },

    harpoon: { kind: 'shot', fin: null, cut: { shot: [2.5, -0.44, 5.9, 0.44] }, shotAt: 3.6, sup: ['cup', 2.2], spin: null }, watercooled: { lift: 0.07, stance: 'hip', at: [-0.6, -0.12, 0.14], rake: 0, tilt: 0.1, thumb: 'wrap', index: 'wrap', sup: ['spade'], cut: { mag: [0.45, -0.16, 1.4, 0.16, 0.17, 0.95] }, pull: [0, 0, 1], grab: ['under', 0.95, -0.03, 0.75], charge: [1.0, 0.42] },
    revolvinglauncher: { kind: 'wheel', fin: null, cycle: 'turn', cut: { wheel: [0.78, -0.8, 2.26, 0.56] }, wheel: [0.85, -0.12], big: 1, sup: ['grip', 2.92, -0.4, 0.02] }, lightmg: { cut: { mag: [1.2, -1.45, 2.5, -0.28] }, well: [1.85, -0.4, 0, 0.9], grab: ['side', 1.85, -0.95, 0.32], sup: ['cup', 3.5], charge: [1.2, 0.46] },
    flamethrower: { stance: 'hip', fin: null, cut: { mag: [-0.7, -1.5, 2.36, -0.7] }, grab: ['cup', 0.6, -1.05, 0.33], sup: ['grip', 2.84, -0.55, 0.05] }, rocket: { stance: 'tube', kind: 'shot', fin: null, cut: { shot: [3.05, -0.5, 5.4, 0.5] }, shotAt: 3.7, sup: ['cup', 2.75] },
    missilepod: { stance: 'tube', kind: 'shot', fin: null, cut: { shot: [2.6, -0.7, 3.3, 0.7] }, shotAt: 2.95, wide: 1, sup: ['grip', 1.9, -1.0, 0.05] }, deckcannon: { lift: 0.075, elbow: [-0.55, -0.42, 0.05], stance: 'hip', kind: 'muzzle', fin: null, muzzle: [2.62, 0.35], at: [-1.02, 0.35, 0], rake: 0, tilt: 0.1, index: 'wrap', sup: ['axle', 0.7, 0.3, -0.62], ball: 1 },
    railcannon: { cut: { mag: [-1.0, -0.2, 1.25, 0.2] }, pull: [0, 0, -1], grab: ['side', 0.1, 0.0, 0.33], fin: null, sup: ['grip', 2.38, -0.68, 0.04] }, minigun: { lift: 0.02, elbow: [-0.6, -0.34, 0], stance: 'hip', cut: { mag: [0, -1.42, 1.44, -0.33], spin: [1.62, -0.5, 5.6, 0.5] }, well: [0.7, -0.4, 0, 0.9], grab: ['side', 0.7, -0.9, 0.3], fin: null, sup: ['top', 0.8, 1.05] },

    slingshot: { stance: 'sling', elbow: [-0.4, -0.55, 0.1], kind: 'pellet', fin: null, cycle: 'sling', turn: Math.PI - 0.45, sup: ['pouch'], rake: 0, tilt: 0.12, index: 'wrap' }, boomerang: { kind: 'catch', fin: null, cycle: null, sup: null, rake: -0.7, tilt: 0.2, index: 'wrap', stance: 'one' }, waterblaster: { pull: [0, 1, 0], cut: { mag: [-1.15, 0.34, 1.08, 1.34] }, grab: ['over', -0.2, 1.16, 0.3], fin: null, sup: ['cup', 1.85] },
    crossbow: { kind: 'shot', shotAt: 1.7, fin: null, cycle: 'string', sup: ['cup', 1.3] }, raygun: { kind: 'crank', fin: null, cycle: null, cut: { slide: [-0.4, -0.22, 0.08, 0.22] }, charge: [-0.12, 0.08], travel: 0.5 }, plasma: { cut: { mag: [0.8, -0.6, 3.4, -0.06] }, pull: [0.55, -0.83, 0], grab: ['cup', 2.0, -0.32, 0.2], fin: null, sup: ['cup', 2.0] },

    /* blades: how they are held and swung is in blades.js; the four with a style take their swings from the end of this file */
    stiletto: { cut: { fold: [-0.005, -0.3, 3, 0.3] }, pivot: [-0.03, 0] }, flipknife: { cut: { fold: [-0.04, -0.3, 2.8, 0.5] }, pivot: [-0.03, 0] }, butterfly: { rest: { hA: [-0.05, 0.12, 0.27], hB: [-0.05, -0.16, -0.41] } },
    mace: { sup: null }, flail: { sup: null }, scimitar: { sup: null }, katana: {}, longsword: {}, energysword: {}, bat: { style: 'bat' }, warhammer: { stance: 'axe' }, battleaxe: { stance: 'axe' }, guitar: { stance: 'axe' },
    trident: { style: 'thrust', stance: 'pole', sup: ['shaft'] }, halberd: { style: 'pole', stance: 'pole', sup: ['shaft'] }, scythe: { style: 'mow', stance: 'pole', sup: ['shaft'] }, chainsaw: { lift: 0.05, elbow: [-0.7, -0.3, -0.02], stance: 'hip', sup: ['bar', 0.1, 0.92], tilt: 0.2, rake: 0.1, index: 'wrap' }
  };

  /* ---------- keys over time ---------- */
  /* A smooth curve through [time, ...values] that never swings past a key. */
  const track = (keys, t, out = []) => {
    const n = keys.length, m = keys[0].length - 1; let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[Math.min(n - 1, i + 1)], h = b[0] - a[0], s = h > 0 ? Math.min(1, Math.max(0, (t - a[0]) / h)) : 1, p = keys[i - 1], q = keys[i + 2], s2 = s * s, s3 = s2 * s;
    for (let k = 1; k <= m; k++) out[k - 1] = hermite(p && p[k], a[k], b[k], q && q[k], p && a[0] - p[0], h, q && q[0] - b[0], s, s2, s3);
    return out;
  };
  const slope = (d0, d1) => d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
  const hermite = (p, a, b, q, hp, h, hq, s, s2, s3) => { if (h <= 0) return b; const d = (b - a) / h, m0 = p === undefined || !hp ? 0 : slope((a - p) / hp, d), m1 = q === undefined || !hq ? 0 : slope(d, (q - b) / hq); return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * m0 + (3 * s2 - 2 * s3) * b + (s3 - s2) * h * m1; };
  /* The same for a hand: keys are [time, place, x, y, z], and get(place, x, y, z) says where that is now. */
  const near = [null, null, null, null], P4 = ['x', 'y', 'z'], Q4 = ['x', 'y', 'z', 'w'];
  const follow = (keys, t, get, out) => {
    const n = keys.length; let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[Math.min(n - 1, i + 1)], h = b[0] - a[0], s = h > 0 ? Math.min(1, Math.max(0, (t - a[0]) / h)) : 1, s2 = s * s, s3 = s2 * s;
    for (let k = 0; k < 4; k++) { const e = keys[i + k - 1]; near[k] = e ? get(e[1], e[2] || 0, e[3] || 0, e[4] || 0) : null; } const [p, A, , q] = near, Bb = near[2] || A, hp = p && a[0] - keys[i - 1][0], hq = q && keys[i + 2][0] - b[0];
    for (const k of P4) out.p[k] = hermite(p ? p.p[k] : undefined, A.p[k], Bb.p[k], q ? q.p[k] : undefined, hp, h, hq, s, s2, s3);
    out.q.copy(A.q).slerp(Bb.q, s2 * (3 - 2 * s)); const e = s2 * (3 - 2 * s); if (!out.j) out.j = new Float32Array(A.j.length); for (let k = 0; k < out.j.length; k++) out.j[k] = A.j[k] + (Bb.j[k] - A.j[k]) * e;
    return out;
  };

  /* ---------- a weapon in hand ---------- */
  const FWD = V(0, 0, -1), BACK = V(0, 0, 1), UP = V(0, 1, 0), DOWN = V(0, -1, 0), RIGHT = V(1, 0, 0), LEFT = V(-1, 0, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /* Where a plane through o with normal d cuts the model. */
  const slice = (P, o, d) => { const out = []; for (let i = 0; i < P.count; i += 3) { const s = [0, 1, 2].map(k => (P.getX(i + k) - o[0]) * d[0] + (P.getY(i + k) - o[1]) * d[1] + (P.getZ(i + k) - (o[2] || 0)) * d[2]); if ((s[0] > 0) === (s[1] > 0) && (s[1] > 0) === (s[2] > 0)) continue; for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; if ((s[k] > 0) === (s[j] > 0)) continue; const t = s[k] / (s[k] - s[j]), a = i + k, b = i + j; out.push([P.getX(a) + (P.getX(b) - P.getX(a)) * t, P.getY(a) + (P.getY(b) - P.getY(a)) * t, P.getZ(a) + (P.getZ(b) - P.getZ(a)) * t]); } } return out; };
  const frame = (side, o, y, n, s = {}) => { y = y.clone().normalize(); n = n.clone().addScaledVector(y, -n.dot(y)).normalize(); return { side, o, y, n, s, ...Hands.place(side, { o, y, n, an: s.an, tilt: s.tilt }), j: Hands.pose(s) }; };
  /* Copy some runs of vertices out of a geometry; groups stay per material. */
  const pick = (g, runs, ...more) => {
    const A = ['position', 'normal', 'uv', 'uv1', 'edge'], o = new T.BufferGeometry(), all = [[g, runs], ...more.map(m => [m, m.groups.map(q => [q.materialIndex, q.start, q.start + q.count])])], n = all.reduce((s, [, r]) => s + r.reduce((q, [, a, b]) => q + b - a, 0), 0);
    const to = A.map(k => { const s = g.attributes[k].itemSize, a = new Float32Array(n * s); o.setAttribute(k, new T.BufferAttribute(a, s)); return a; }); let at = 0;
    for (let m = 0; m < 6; m++) { const from = at; for (const [src, r] of all) for (const [slot, a, b] of r) if (slot === m) { A.forEach((k, i) => { const q = src.attributes[k], s = q.itemSize; to[i].set(q.array.subarray(a * s, b * s), at * s); }); at += b - a; } if (at > from) o.addGroup(from, at - from, m); }
    o.computeBoundingSphere(); return o;
  };
  /* Loose things a hand brings along. Lying along -z, centred. */
  const thing = fn => { const m = new Kit.Model(); fn(m); const g = m.bake(); g.rotateY(Math.PI / 2); g.scale(U, U, U); return g; }, things = {};
  const PROPS = {
    shell: m => { m.cyl('accent', -0.16, 0, 0, 0.4, 0.105); m.cyl('steel', -0.26, 0, 0, 0.12, 0.112); }, pair: m => { for (const z of [-0.13, 0.13]) { m.cyl('accent', -0.16, 0, z, 0.4, 0.105); m.cyl('steel', -0.26, 0, z, 0.12, 0.112); } },
    round: m => { m.cyl('steel', -0.3, 0, 0, 0.42, 0.06); m.cyl('accent', 0.12, 0, 0, 0.22, 0.05, { r2: 0.015 }); }, wheel: m => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; m.cyl('steel', -0.1, Math.sin(a) * 0.19, Math.cos(a) * 0.19, 0.42, 0.06); m.cyl('accent', 0.32, Math.sin(a) * 0.19, Math.cos(a) * 0.19, 0.12, 0.055, { r2: 0.02 }); } m.cyl('body', -0.28, 0, 0, 0.2, 0.28, { b: 0.04 }); m.cyl('steel', -0.4, 0, 0, 0.14, 0.12); },
    grenades: m => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.5; m.cyl('steel', -0.2, Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0.42, 0.14); m.ball('accent', 0.24, Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0.13, { seg: 12 }); } m.cyl('body', -0.34, 0, 0, 0.16, 0.5, { b: 0.04 }); },
    rod: m => { m.cyl('steel', -1.6, 0, 0, 3.4, 0.04); m.cyl('accent', 1.7, 0, 0, 0.16, 0.075); }, ball: m => { m.ball('steel', 0, 0, 0, 0.2, { seg: 16 }); }, bead: m => { m.ball('steel', 0, 0, 0, 0.1, { seg: 14 }); m.cyl('body', -0.3, 0, 0, 0.3, 0.07); },
    clip: m => { m.box('steel', 0, 0.02, 0, 0.42, 0.1, 0.2); for (let i = 0; i < 5; i++) m.cyl('steel', -0.16 + i * 0.08, -0.2, 0, 0.42, 0.034, { axis: 'y' }); }
  };
  const prop = k => things[k] ||= thing(PROPS[k]);
  let bits; const plain = () => bits ||= [0x2b2e37, 0x2b2e37, 0xd9a441, 0xc98a3a, 0xffd36b, 0x333333].map((c, i) => new T.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: i === 2 || i === 3 ? 0.7 : 0.1 }));
  const stickOf = (h, w, d) => { const m = new Kit.Model(); m.box('body', 0, -h / 2, 0, w, h, d, { r: 0.03, b: 0.03 }); for (let i = 0; i < 4; i++) m.pin('accent', w * 0.14, -h * (0.24 + i * 0.17), d + 0.012, 0.026, { seg: 8 }); m.cyl('accent', -w * 0.36, 0.03, 0, w * 0.72, d * 0.3); m.box('steel', -w * 0.46, -h * 0.5, 0, 0.05, h * 0.94, d * 1.02, { b: 0.01 }); return m.bake(); };

  const made = new Map();
  const weapon = cat => {
    let o = made.get(cat); if (o) return o;
    const a = list[cat], m = new Kit.Model(); m.held = true; MODELS[a.model](m); const g = m.bake(), w = { ...BASE[a.type], ...W[a.model], ...(BLADES[a.model] || {}).grip }, melee = a.act === 'melee' && !a.level, gear = a.act === 'gear', P = g.attributes.position, N = g.attributes.normal;
    const stand = a.stand || (gear && a.model !== 'flashlight' && a.model !== 'binoculars'), h = w.hold || a.hold || m.hold || (gear ? [0, 0] : [0, -0.6]), size = w.size || 1;

    /* Which vertices move. A detail laid over a moving part goes with it. */
    const base = {}; { let n = 0; for (const s of Kit.SLOTS) { base[s] = n; n += m.parts[s].p.length / 3; } }
    const inside = (b, r) => b[0] >= r[0] && b[1] >= r[1] && b[3] <= r[2] && b[4] <= r[3] && (r[4] === undefined || (b[2] >= r[4] && b[5] <= r[5])), tagged = {}, runs = { body: [] };
    for (const e of m.log) if (e.tag) { const b = tagged[e.tag] ||= e.box.slice(); for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], e.box[k]); b[k + 3] = Math.max(b[k + 3], e.box[k + 3]); } }
    for (const e of m.log) { let t = e.tag; if (!t) for (const k in w.cut || {}) if (inside(e.box, w.cut[k])) { t = k; break; } if (!t) for (const k of ['mag', 'pump', 'shot']) { const b = tagged[k]; if (b && inside(e.box, [b[0] - 0.02, b[1] - 0.02, b[3] + 0.02, b[4] - 0.03, b[2] - 0.05, b[5] + 0.05])) { t = k; break; } } (runs[t || 'body'] ||= []).push([Kit.SLOTS.indexOf(e.slot), base[e.slot] + e.from, base[e.slot] + e.to]); }
    /* Handles that are drawn open but held closed. */
    const v = V(), mx = new T.Matrix4(), rot = (px, py, r) => new T.Matrix4().makeTranslation(px, py, 0).multiply(new T.Matrix4().makeRotationZ(r)).multiply(new T.Matrix4().makeTranslation(-px, -py, 0));
    for (const k in w.rest || {}) { mx.copy(rot(...w.rest[k])); for (const [, f, t] of runs[k] || []) for (let i = f; i < t; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mx); P.setXYZ(i, v.x, v.y, v.z); v.fromBufferAttribute(N, i).transformDirection(mx); N.setXYZ(i, v.x, v.y, v.z); } }

    /* Sizes, in model units. */
    let far = -99, near = 99, top = -99, low = 99; for (let i = 0; i < P.count; i++) { far = Math.max(far, P.getX(i)); near = Math.min(near, P.getX(i)); } for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = Math.abs(P.getZ(i)); if (x > h[0] - 0.6 && x < h[0] + 3.2 && z < 0.2) top = Math.max(top, y); }
    let lo = 99, hi = -99; const lens = g.groups.find(q => q.materialIndex === 5); if (lens) for (let i = lens.start; i < lens.start + lens.count; i++) if (P.getY(i) > top - 0.95 && P.getY(i) > 0) { lo = Math.min(lo, P.getY(i)); hi = Math.max(hi, P.getY(i)); }
    const sight = !a.scope && hi - lo > 0.12 && hi - lo < 0.9 && !['pdw', 'waterblaster'].includes(a.model) ? (lo + hi) / 2 : null;
    const turn = stand ? w.turn || 0 : Math.PI / 2 + (a.flip ? Math.PI : 0), M = new T.Matrix4().makeRotationY(turn).multiply(new T.Matrix4().makeTranslation(-h[0], -h[1], 0)).premultiply(new T.Matrix4().makeScale(U * size, U * size, U * size));
    const at = (x, y, z = 0) => V(x, y, z).applyMatrix4(M), dir = (x, y, z = 0) => V(x, y, z).transformDirection(M), fwd = stand ? FWD : dir(a.flip ? -1 : 1, 0), F = {};
    /* Half the thickness of a handle through c that runs along u, seen across (z) and along f. */
    const section = (c, u, f, reach = 0.46, thin = 0.075) => { let z = 0, a0 = 9, a1 = -9; for (const q of slice(P, c, u)) { const k = (q[0] - c[0]) * f[0] + (q[1] - c[1]) * f[1], d = Math.abs(q[2] - (c[2] || 0)); if (Math.abs(k) > reach || d < thin || d > 0.6) continue; z = Math.max(z, d); a0 = Math.min(a0, k); a1 = Math.max(a1, k); } if (a1 < a0) return { an: 0.15, af: 0.2, mid: 0 }; return { an: clamp(z, 0.09, 0.3), af: clamp((a1 - a0) / 2, 0.11, 0.38), mid: clamp((a0 + a1) / 2, -0.2, 0.2) }; };

    /* The right hand. */
    const rake = w.rake ?? m.rake ?? 0.25, hp = w.at || h;
    if (melee) {
      const k = a.flip ? -1 : 1, s = section([h[0], h[1]], [1, 0, 0], [0, 1, 0], 0.5, 0.02), c = at(h[0], h[1] + s.mid);
      const st = { an: s.an * size, af: s.af * size, tilt: w.tilt, thumb: w.thumb, index: w.index, open: w.loose };
      if (w.punch) { const q = section([h[0], 0.02], [0, 1, 0], [1, 0, 0], 0.34, 0.02); F.R = frame(1, at(h[0] + q.mid, 0), UP, LEFT, { an: q.an, af: q.af, tilt: 0 }); } else if (w.rev) F.R = frame(1, c, BACK, RIGHT, st); else F.R = frame(1, c, FWD, LEFT, st);
      if (w.ring) { const q = at(...w.ring).sub(F.R.p).applyQuaternion(F.R.q.clone().invert()).divideScalar(U); F.R = frame(1, F.R.o, F.R.y, F.R.n, { ...st, index: { ring: [q.x, q.y, q.z] } }); }
      F.spin = w.spin ? at(...w.spin) : F.R.o; if (w.pin) F.pin = at(w.rest[w.pin][0], w.rest[w.pin][1]);
      const two = w.supAt || a.sup; if (w.sup && a.two !== 0 && two) { const q = section(two, [1, 0, 0], [0, 1, 0], 0.5, 0.02), c2 = at(two[0], two[1] + q.mid); F.sup = w.sup[0] === 'shaft' ? frame(-1, c2, FWD, UP, { an: q.af, af: q.an, tilt: 0.35 }) : frame(-1, c2, FWD, RIGHT, { an: q.an, af: q.af, tilt: w.supTilt ?? 0.45 }); }
      void k;
    } else {
      const u = [Math.sin(rake), Math.cos(rake), 0], f = [Math.cos(rake), -Math.sin(rake), 0], s = section(hp, u, f), yaw = w.yaw ?? (stand ? 0.15 : 0.3), c = Math.cos(yaw), n = V(-c, 0, -Math.sin(yaw)), an = Math.hypot(s.an * c, s.af * Math.sin(yaw) * 0.8), af = Math.max(s.an, s.af * c);
      const o0 = at(hp[0] + f[0] * s.mid, hp[1] + f[1] * s.mid, hp[2] || 0), y = stand ? V(-u[0] * (w.turn ? -1 : 1), u[1], 0) : dir(...u), st = { an: w.an ?? an, af: w.af ?? af, tilt: w.tilt ?? 0.14, thumb: w.thumb || 'wrap', index: gear ? 'wrap' : w.index };
      let r = frame(1, o0, y, n, st); const tr = m.trigger;
      if (tr && !st.index && !gear) { const q = at(tr[0], tr[1]).sub(r.p).applyQuaternion(r.q.clone().invert()).divideScalar(U); if (Math.abs(q.y) < 0.75 && q.z < -0.3 && q.z > -1.25) { r = frame(1, o0, y, n, { ...st, index: [q.x, q.y, q.z] }); F.safe = frame(1, o0, y, n, { ...st, index: 'point' }); } }
      F.R = r; F.safe ||= r;
      /* How far the wrist is above the fingers: with a straight stock it has to come down to look along the barrel. */
      F.high = Math.max(0, rake - (w.tilt ?? 0.14) - (rake > 0.7 ? -0.08 : 0.12));

      /* The left hand. */
      const pistol = a.slot === 'sidearm' && !a.sup && w.sup && w.sup[0] === 'pair', spec = w.sup || null;
      /* An open hand under the barrel, a fist round a second grip, a hand over a bar. */
      const cup = (x, y0, half) => { let lw = 99, wide = 0.12; const pts = slice(P, [x, 0], [1, 0, 0]).filter(q => Math.abs(q[2]) < 0.45); for (const q of pts) lw = Math.min(lw, q[1]); if (y0 !== undefined) lw = y0; if (lw > 50) lw = h[1]; for (const q of pts) if (q[1] < lw + 0.4) wide = Math.max(wide, Math.abs(q[2])); const an = half ?? clamp(wide * 0.75, 0.13, 0.24); return frame(-1, at(x, lw + an), FWD, V(-0.3, 0.95, 0), { an, af: clamp(wide, 0.13, 0.3), tilt: 0.72, thumb: 'flat', open: 0.06 }); };
      const fist = (x, y, r) => { const u = [Math.sin(r), Math.cos(r), 0], f = [Math.cos(r), -Math.sin(r), 0], s = section([x, y], u, f, 0.4, 0.05); return frame(-1, at(x + f[0] * s.mid, y + f[1] * s.mid), dir(...u), V(0.94, 0, -0.34), { an: s.an, af: s.af, tilt: 0.12 }); };
      const over = (x, y, half = 0.17, wide = 0.2) => frame(-1, at(x, y - half * 0.55), V(-0.25, 0, 1), V(0.62, -0.8, 0), { an: half, af: wide, tilt: 0.1, thumb: 'wrap', open: 0.04 }), side = (x, y, half) => frame(-1, at(x, y), V(0, 1, 0.15), RIGHT, { an: half, af: 0.34, tilt: 0.05, thumb: 'flat', open: 0.3 }), under = (x, y, z) => frame(-1, at(x, y, z), LEFT, UP, { an: 0.14, af: 0.17, tilt: 0 });
      const by = { cup, grip: fist, over, side, under, top: (x, y) => frame(-1, at(x, y), BACK, V(0.2, -1, 0), { an: 0.11, af: 0.12, tilt: 0.2 }), bar: (x, y) => frame(-1, at(x, y), RIGHT, V(0, -1, -0.35), { an: 0.09, af: 0.09, tilt: 0.1 }), axle: (x, y, z) => frame(-1, at(x, y, z), RIGHT, V(0, -1, -0.25), { an: 0.13, af: 0.13, tilt: 0.1 }), spade: () => frame(-1, at(hp[0], hp[1], -(hp[2] || 0)), dir(...u), V(0.95, 0, -0.3), { an: s.an, af: s.af, tilt: 0.1 }) };
      if (pistol) F.sup = frame(-1, o0.clone().addScaledVector(y, -0.019).add(V(0.002, 0, -0.006)), y, V(0.97, 0, -0.24), { an: an + 0.13, af: af + 0.2, tilt: 0.3, thumb: 'flat' });
      else if (spec && spec[0] === 'pouch') F.sup = frame(-1, at(-0.65, 0.48, -1.36), UP, V(0.35, 0, 0.93), { an: 0.07, af: 0.1, tilt: 0 });
      else if (spec) F.sup = by[spec[0]](spec[1], spec[2], spec[3]);
      else if (a.sup || a.slot === 'primary') F.sup = cup(a.sup ? a.sup[0] : Math.min(far - 0.9, h[0] + 2.9), undefined);
      /* A figure has short arms: closer to the body, where the gun allows it. */
      if (F.sup && (!spec || spec[0] === 'cup') && a.slot === 'primary') { const x = spec ? spec[1] : a.sup ? a.sup[0] : Math.min(far - 0.9, h[0] + 2.9), b = tagged.mag || (w.cut && w.cut.mag) || null, x3 = Math.min(x, h[0] + 2.45); F.sup3 = b && w.cut && w.cut.mag ? F.sup : x3 < x - 0.05 && (!tagged.mag || x3 > tagged.mag[3] + 0.3) ? cup(x3) : F.sup; } F.sup3 ||= F.sup;

      /* Loading. */
      if (a.reload) {
        const st = w.stick || m.stick, well = w.well || (st ? [st[0] - st[2] * st[3], st[1] - st[3], st[2], 0.1] : m.well), pull = w.pull || (well ? [-(well[2] || 0) * (st ? 1 : -1), -1, 0] : [0, -1, 0]);
        F.pull = dir(...pull).normalize(); if (st) o = { stick: stickOf(st[3], st[4], st[5]).applyMatrix4(new T.Matrix4().makeRotationZ(-Math.atan(st[2])).setPosition(st[0], st[1], 0)) };
        if (w.grab) F.mag = by[w.grab[0]](w.grab[1], w.grab[2], w.grab[3]); else if (st) F.mag = frame(-1, at(well[0] - st[2] * 0.02, well[1] - 0.06), F.pull.clone().negate(), V(0.8, 0, -0.6), { an: 0.12, af: 0.2, tilt: 0.1 }); else if (well) { const b = tagged.mag, k = well[3] * 0.66; F.mag = frame(-1, at(well[0] + (well[2] || 0) * k * 0.8, well[1] - k), F.pull.clone().negate(), V(0.86, 0, -0.5), { an: b ? clamp(b[5], 0.1, 0.3) : 0.13, af: 0.27, tilt: 0.12 }); }
        const ch = w.charge || [m.eject ? m.eject[0] : h[0] + 0.8, top - 0.05]; F.over = over(ch[0], ch[1] + 0.06, 0.16, 0.2); if (!w.charge && w.fin === 'slide' && a.slot === 'sidearm') F.over = over(0.28, (w.cut ? w.cut.slide[3] - 0.3 : 0.3) + 0.02, 0.16, 0.17);
        if (w.port) { const [x, y, z = 0] = w.port, up = y > 0.25 && !z; F.port = up ? frame(-1, at(x, y + 0.12), V(0.45, 0, 1), V(0.35, -1, 0), { an: 0.08, af: 0.08, tilt: 0.1 }) : frame(-1, at(x, y - (z ? 0.05 : 0.14), z), FWD, z ? V(-0.35, 1, 0) : V(0.2, 1, 0), { an: 0.09, af: 0.09, tilt: 0.25, open: 0.06 }); F.portIn = up ? V(0, -0.02, 0) : z ? V(-0.02, 0.01, -0.02) : V(0, 0.015, -0.02); F.portSeat = at(x, y - (up ? 0.12 : 0) + (up || z ? 0 : 0.02), z); }
        if (w.muzzle) { const [x, y] = w.muzzle; F.muz = frame(-1, at(x + 0.18, y), FWD, V(0.94, 0.34, 0), { an: 0.09, af: 0.09, tilt: 0.2 }); F.muzAt = at(x, y); }
        if (w.kind === 'shot') { const bow = a.model === 'crossbow'; F.shot = bow ? frame(-1, at(w.shotAt, 0.22), V(1, 0, -0.35), V(0, -1, -0.35), { an: 0.07, af: 0.09, tilt: 0.1, open: 0.04 }) : frame(-1, at(w.shotAt, 0), FWD, V(0.45, 0.9, 0), { an: w.wide ? 0.3 : a.model === 'rocket' ? 0.3 : 0.08, af: a.model === 'rocket' || w.wide ? 0.38 : 0.08, tilt: 0.2, open: 0.05 }); }
        if (w.wheel) { const [x, y] = w.wheel; F.wheel = frame(-1, at(x - 0.4, y - 0.1, -0.62), V(0.15, 1, 0.35), V(1, 0, -0.15), { an: w.big ? 0.32 : 0.24, af: w.big ? 0.36 : 0.24, tilt: 0.25 }); F.wheelAt = at(x, y); F.wheelOut = V(w.big ? -0.095 : -0.058, w.big ? -0.03 : -0.018, 0); F.shut = frame(-1, at(x + 0.35, y - 0.1, -0.55), UP, V(1, 0.1, 0), { an: 0.3, af: 0.3, tilt: 0, open: 0.5, thumb: 'flat' }); }
        if (w.breech) { const d = 0.62; F.open = new T.Matrix4().makeTranslation(...at(...w.hinge).toArray()).multiply(new T.Matrix4().makeRotationX(-d)).multiply(new T.Matrix4().makeTranslation(...at(...w.hinge).negate().toArray())); const c = at(w.breech[0] - 0.3, w.breech[1] + 0.02).applyMatrix4(F.open), y = FWD.clone().transformDirection(F.open); F.breech = frame(-1, c, V(1, 0.15, 0.1), V(0.1, -1, 0).addScaledVector(y, 0.35), { an: 0.12, af: 0.18, tilt: 0 }); F.breechAt = at(w.breech[0] + 0.25, w.breech[1]).applyMatrix4(F.open); }
        if (w.knob) { const hand = v => { const c = V(...w.knob); return frame(1, at(c.x, c.y, c.z).applyMatrix4(bolt(v)), V(0, 0.85, -0.5), V(-0.75, -0.1, -0.65), { an: 0.09, af: 0.09, tilt: 0, index: 'wrap' }); }; F.bolt = hand(0); F.boltUp = hand(0.3); F.boltBack = hand(1); }
      }
    }
    F.sup3 ||= F.sup;
    /* Parts as they move, v = 0..1. */
    function bolt(v) { const b = w.bore || 0, r = Math.min(1, v / 0.3) * 1.0, z = Math.max(0, (v - 0.3) / 0.7) * 0.72 * U, c = at(0, b); return new T.Matrix4().makeTranslation(0, c.y, z).multiply(new T.Matrix4().makeRotationZ(r)).multiply(new T.Matrix4().makeTranslation(0, -c.y, 0)); }
    const about = (c, r) => new T.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new T.Matrix4().makeRotationX(r)).multiply(new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z)), travel = (w.travel ?? 0.4) * U, back = d => v => new T.Matrix4().makeTranslation(0, 0, d * v);
    const move = { slide: back(travel), pump: back(0.62 * U), recoil: back(0.32 * U), bolt };
    if (w.pivot && w.cycle === 'lever') { const c = at(...w.pivot); move.lever = v => about(c, v * 0.85); F.lever = (() => { const q = move.lever(1), r = F.safe; return frame(1, r.o.clone().applyMatrix4(q), r.y.clone().transformDirection(q), r.n.clone().transformDirection(q), { ...r.s, index: 'wrap' }); })(); }
    if (w.hinge) { const c = at(...w.hinge); move.barrel = v => about(c, -0.62 * v); }
    if (w.wheel) { const c = F.wheelAt; move.wheel = (v, turn = 0) => { const k = Math.sin(v * Math.PI / 2); return new T.Matrix4().makeTranslation(c.x + F.wheelOut.x * k, c.y + F.wheelOut.y * (1 - Math.cos(v * Math.PI / 2)), c.z).multiply(new T.Matrix4().makeRotationZ(turn)).multiply(new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); }; }
    if (runs.spin) { const c = at(0, 0); move.spin = v => new T.Matrix4().makeTranslation(c.x, c.y, 0).multiply(new T.Matrix4().makeRotationZ(v)).multiply(new T.Matrix4().makeTranslation(-c.x, -c.y, 0)); }
    if (runs.bands) { move.bands = v => new T.Matrix4().makeScale(1, 1, 0.35 + v * 0.65); move.shot = back(-0.09); }
    if (runs.string) { const c = at(1.3, 0).z; move.string = v => new T.Matrix4().makeTranslation(0, 0, c).multiply(new T.Matrix4().makeScale(1, 1, 1 - v * 0.9)).multiply(new T.Matrix4().makeTranslation(0, 0, -c)); }
    if (w.pivot && !move.lever) { const c = at(...w.pivot); move.fold = v => about(c, -v * (w.fold || 3)); }
    if (w.rest) for (const k in w.rest) { const c = at(w.rest[k][0], w.rest[k][1]); move[k] = v => about(c, v); }

    /* Into the hand. */
    const extra = o && o.stick; g.applyMatrix4(M); g.computeBoundingSphere(); g.computeBoundingBox(); if (extra) extra.applyMatrix4(M);
    const parts = {}; for (const k in runs) if (k !== 'body') parts[k] = pick(g, runs[k], ...(k === 'mag' && extra ? [extra] : [])); if (extra && !parts.mag) parts.mag = pick(g, [], extra);
    const pt = m.eject ? at(m.eject[0], m.eject[1], m.eject[2]) : null;
    o = { a, w, stand, geo: g, body: Object.keys(parts).length ? pick(g, runs.body) : g, parts, move, F, kind: a.reload ? w.kind : null, eject: pt, far: (far - h[0]) * U, back: (h[0] - near) * U,
      muzzle: stand ? V(0, 0.15, 0) : V(0, a.act === 'melee' ? 0 : -h[1] * U, -(far - h[0]) * U), top: (top - h[1]) * U, sight: sight == null ? null : (sight - h[1]) * U,
      tip: melee ? at(a.flip ? near + 0.2 : far - 0.05, a.flip ? 0 : tipY(P, far)) : null, root: melee ? at(h[0] + (a.flip ? -1 : 1) * Math.max(0.9, (a.flip ? h[0] - near : far - h[0]) * 0.42), 0) : null };
    made.set(cat, o); return o;
  };
  const tipY = (P, far) => { let y = 0, n = 0; for (let i = 0; i < P.count; i++) if (P.getX(i) > far - 0.12) { y += P.getY(i); n++; } return n ? y / n : 0; };

  /* ---------- loading ----------
     A plan: L, R = where the hands go; G = how the weapon is moved [time, x, y, z, turn about x, y, z]; X = its parts, 0..1;
     carry = [from, to, what, place]: something that goes with the left hand, seated when the hand is at that place; cues = sounds. Times are fractions of the reload. */
  const plan = (o, empty, missing) => {
    const { w, a, F } = o, k = o.kind, L = [[0, 'sup']], R = [[0, 'safe']], X = {}, carry = [], cues = [], hide = {}; let G = [], end = 0.9;
    const side = a.slot === 'sidearm', heavy = a.type === 'heavy', lean = side ? [-0.7, 0.75, -0.5, 0.34, 0.25, -0.42] : heavy ? [-0.4, 0.8, -0.3, 0.16, 0.18, -0.3] : [-0.7, 0.75, -0.35, 0.22, 0.28, -0.42], g = (t, k = 1, dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0) => G.push([t, lean[0] * k + dx, lean[1] * k + dy, lean[2] * k + dz, lean[3] * k + rx, lean[4] * k + ry, lean[5] * k + rz]);
    const l = (...q) => L.push(q), cue = (t, s) => cues.push([t, s]), pull = n => [F.pull.x * n, F.pull.y * n, F.pull.z * n], along = (p, dx, dy, dz) => [p[0] + dx, p[1] + dy, p[2] + dz];
    /* Rack: pull the slide or handle back over the top and let it snap forward. */
    const rack = t => { const d = (w.travel ?? 0.4), s = (0.97 - t) / 0.33; l(t + 0.05 * s, 'over', -0.4, 0.4, 0); l(t + 0.09 * s, 'over'); l(t + 0.11 * s, 'over'); l(t + 0.15 * s, 'over', 0, 0, d); l(t + 0.165 * s, 'over', 0, 0.05, d); l(t + 0.21 * s, 'over', -0.5, 0.45, d + 0.3); X.slide = [[0, side && empty && w.cycle === 'slide' ? 1 : 0], [t + 0.11 * s, side && empty && w.cycle === 'slide' ? 1 : 0], [t + 0.15 * s, 1], [t + 0.17 * s, 1], [t + 0.185 * s, 0]]; cue(t + 0.14 * s, 'back'); cue(t + 0.185 * s, 'shut'); g(t + 0.1 * s, 0.5, 0, -0.25); g(t + 0.15 * s, 0.5, 0, -0.3, 0.18, 0.05); g(t + 0.185 * s, 0.48, 0, -0.2, -0.12, -0.05); };
    if (k === 'mag') {
      const fin = empty && w.fin, i = fin ? 0.55 : 0.68, big = F.mag && w.grab && w.grab[0] === 'side' ? 1.5 : 1, up = F.pull.y > 0.5, off = up ? 1.1 : F.pull.y < -0.5 ? 1.5 : 1.3;
      l(0.07, 'mag', up ? -0.4 : -0.5, up ? 0.6 : -0.35, 0.1); l(0.12, 'mag'); l(0.155, 'mag'); l(0.25, 'mag', ...pull(off)); l(0.32, 'mag', ...along(pull(off * 1.6), -1.0, -1.0, 0.5)); l(0.38, 'belt'); l(0.42, 'belt'); l(i - 0.1, 'mag', ...along(pull(off * 1.15), -0.5, -0.4, 0.3)); l(i - 0.045, 'mag', ...pull(off * 0.62)); l(i, 'mag'); l(i + 0.035, 'mag');
      carry.push([0.145, 0.39, 'mag', 'mag'], [0.405, i + 0.001, 'mag', 'mag']); cue(0.15, 'out'); cue(i - 0.01, 'in'); void big;
      g(0.1); g(0.15, 1.05); g(0.18, 1.08, 0, -0.08, 0, -0.03); g(0.3, 1.1); g(i - 0.05, 1.1); g(i, 1.05, 0, up ? -0.1 : 0.14, 0, up ? -0.03 : 0.05); g(i + 0.05, 1);
      if (fin === 'slide') rack(i + 0.04); else if (fin === 'bolt') { l(i + 0.12, 'sup'); g(i + 0.1, 0.8); Object.assign(X, boltX(i + 0.06, 0.94)); R.push(...boltR(i + 0.06, 0.94)); cue(i + 0.06 + (0.88 - i) * 0.44, 'back'); cue(i + 0.06 + (0.88 - i) * 0.72, 'shut'); g(0.88, 0.5); } else { l(i + 0.08, 'mag', ...pull(0.35)); l(i + 0.1, 'mag', ...pull(0.02)); g(i + 0.1, 0.95, 0, 0.08); }
      l(0.93, 'sup');
    } else if (k === 'shells') {
      const s = w.fin ? 0.24 : 0.06, a0 = w.knob ? 0.2 : 0.1, room = 1 - s - a0, n = clamp(missing, 1, Math.max(1, Math.min(6, Math.floor(room * a.reload / 0.3)))), d = room / n, z = !!(w.port && w.port[2]), top = w.port[1] > 0.25 && !z;
      if (w.knob) { Object.assign(X, { bolt: [[0, 0], [0.07, 0], [0.11, 0.3], [0.17, 1], [1 - s + 0.02, 1], [1 - s + 0.09, 0.3], [1 - s + 0.13, 0], [1, 0]] }); R.push([0.03, 'safe'], [0.07, 'bolt'], [0.11, 'boltUp'], [0.17, 'boltBack'], [0.22, 'safe', 0.4, 0, 0.3], [1 - s - 0.03, 'safe', 0.4, 0, 0.3], [1 - s + 0.02, 'boltBack'], [1 - s + 0.09, 'boltUp'], [1 - s + 0.13, 'bolt'], [0.96, 'safe']); cue(0.15, 'back'); cue(1 - s + 0.09, 'shut'); }
      g(0.1, top ? 0.4 : 1, 0, top ? -0.3 : 0, 0, 0, 0, z ? 0.5 : top ? 0.1 : 0);
      for (let i = 0; i < n; i++) { const t = a0 + i * d; l(t + d * 0.04, 'belt', 0.6, 0.9, -0.4); l(t + d * 0.5, 'port', ...(top ? [-0.3, 0.8, 0.2] : [-0.3, -0.75, 0.45])); l(t + d * 0.7, 'port'); l(t + d * 0.8, 'port', F.portIn.x * 10, F.portIn.y * 10, F.portIn.z * 10); carry.push([t + (i ? d * 0.02 : 0.02), t + d * 0.78, a.type === 'sniper' ? 'round' : 'shell', 'port']); cue(t + d * 0.74, 'shell'); g(t + d * 0.62, top ? 0.4 : 1, 0, top ? -0.3 : 0, 0, 0, 0, z ? 0.5 : top ? 0.1 : 0); g(t + d * 0.78, top ? 0.4 : 1, 0, top ? -0.38 : 0.1, 0, top ? -0.02 : 0.03, 0, z ? 0.5 : top ? 0.1 : 0); }
      const e = 1 - s; l(e + 0.06, 'sup');
      if (w.fin === 'pump') { l(e + 0.08, 'sup'); l(e + 0.13, 'sup', 0, 0, 0.62); l(e + 0.145, 'sup', 0, 0, 0.62); l(e + 0.19, 'sup'); X.pump = [[0, 0], [e + 0.08, 0], [e + 0.13, 1], [e + 0.145, 1], [e + 0.19, 0]]; cue(e + 0.12, 'back'); cue(e + 0.18, 'shut'); g(e + 0.07, 0.5); g(e + 0.13, 0.45, 0, 0, 0.2, 0.05); g(e + 0.19, 0.35, 0, 0, -0.1, -0.03); }
      else if (w.fin === 'lever') { X.lever = [[0, 0], [e + 0.06, 0], [e + 0.12, 1], [e + 0.14, 1], [e + 0.2, 0]]; R.push([e + 0.06, 'safe'], [e + 0.12, 'lever'], [e + 0.14, 'lever'], [e + 0.2, 'safe']); cue(e + 0.11, 'back'); cue(e + 0.19, 'shut'); g(e + 0.06, 0.4); g(e + 0.12, 0.35, 0, 0.1, 0, 0.12); g(e + 0.2, 0.2); }
      else if (w.fin === 'slide') { L.pop(); rack(e - 0.02); l(0.96, 'sup'); }
      end = 0.97;
    } else if (k === 'break') {
      const n = w.pairs || 1; l(0.05, 'sup'); l(0.14, 'fore'); l(0.2, 'fore'); g(0.06, 0.6, 0, 0, 0, 0.05); g(0.14, 0.9, 0, 0.1, 0, 0.1, 0, 0.25); g(0.17, 0.9, 0, 0.0, 0, 0.2, 0, 0.25); X.barrel = [[0, 0], [0.06, 0], [0.14, 1], [0.74, 1], [0.8, 0]]; cue(0.07, 'back'); cue(0.15, 'spill'); cue(0.79, 'shut');
      for (let i = 0; i < n; i++) { const t = 0.24 + i * 0.42 / n, d = 0.42 / n; l(t + d * 0.12, 'belt', 0.6, 0.8, -0.4); l(t + d * 0.64, 'breech', -0.3, 0.6, 0.7); l(t + d * 0.86, 'breech'); l(t + d * 0.96, 'breech', 0, -0.05, -0.12); carry.push([t, t + d * 0.92, 'pair', 'breech']); cue(t + d * 0.9, 'in'); g(t + d * 0.7, 0.95, 0, -0.5, 0, 0.18, 0, 0.25); g(t + d * 0.94, 0.95, 0, -0.56, 0, 0.14, 0, 0.25); }
      l(0.73, 'fore'); l(0.8, 'sup'); g(0.74, 0.9, 0, 0, 0, 0.15, 0, 0.2); g(0.8, 0.5, 0, 0.12, 0, -0.1);
    } else if (k === 'wheel') {
      g(0.1, 0.8, 0, 0, 0, 0.05); X.wheel = [[0, 0], [0.09, 0], [0.16, 1], [0.7, 1], [0.76, 0]]; cue(0.12, 'back'); cue(0.75, 'shut'); cue(0.27, 'spill');
      l(0.08, 'shut', -0.3, 0, 0); l(0.16, 'wheel', -0.1, 0.1, -0.2); l(0.23, 'wheel', -0.15, 0.1, 0.35); l(0.27, 'wheel', -0.1, 0.05, 0.05); g(0.21, 0.7, 0, -0.3, 0.2, 0.75, 0.1, 0.1); g(0.29, 0.7, 0, -0.2, 0.2, 0.8, 0.1, 0.1);
      l(0.38, 'belt'); l(0.42, 'belt'); g(0.42, 0.9, 0, 0, 0, -0.35); l(0.54, 'wheel', -0.1, 0.05, 0.85); l(0.61, 'wheel'); l(0.645, 'wheel'); carry.push([0.4, 0.645, w.big ? 'grenades' : 'wheel', 'wheel']); cue(0.6, 'in'); g(0.6, 0.9, 0, 0.0, 0, -0.38); g(0.645, 0.9, 0, 0.05, -0.05, -0.3); l(0.7, 'shut', -0.35, 0, 0); l(0.76, 'shut', 0.15, 0, 0); g(0.7, 0.9, 0, 0, 0, -0.2); g(0.765, 0.6, 0.12, 0.05, 0, 0, 0, 0.14); l(0.95, 'sup'); end = 0.92;
    } else if (k === 'muzzle') {
      const long = o.far > 0.45, r = long ? 1.15 : 1.0, y = -Math.sin(r) * o.far * 10 * (long ? 0.62 : 0.5) - (long ? 0.4 : 0), up = [0.16, -0.9, y, long ? -1.8 : -0.6, r, 0.05, 0.12], q = (t, dy = 0, dr = 0) => G.push([t, up[1], up[2] + dy, up[3], up[4] + dr, up[5], up[6]]);
      q(0.15); l(0.05, 'sup'); l(0.16, 'belt'); l(0.2, 'belt'); l(0.31, 'muz', -0.2, 0.1, -0.35); l(0.36, 'muz'); l(0.39, 'muz', 0, 0, 0.1); carry.push([0.17, 0.385, w.ball ? 'ball' : 'bead', 'muz']); cue(0.37, 'in'); q(0.36); q(0.39, -0.1);
      const deep = Math.min(2.2, o.far * 5); l(0.46, 'muz', -0.1, 0.2, -deep - 0.2); carry.push([0.45, 0.76, 'rod', 'muzRod']); for (let i = 0; i < 2; i++) { const t = 0.5 + i * 0.13; l(t, 'muz', 0, 0, -deep); l(t + 0.06, 'muz', 0, 0, -0.3); cue(t + 0.055, 'shell'); q(t); q(t + 0.06, -0.12); } l(0.76, 'muz', -0.2, 0.3, -deep - 0.5); q(0.78); l(0.9, 'sup'); G.push([0.92, -0.1, -0.1, 0.1, 0.06, 0.02, 0]); cue(0.93, 'back'); end = 1;
    } else if (k === 'shot') {
      const bow = a.model === 'crossbow', t = bow ? 0.34 : 0.1; g(0.1, 0.7, 0, 0, 0, bow ? -0.1 : 0.05); if (bow) { l(0.1, 'shot', -0.2, 0.35, -0.9); l(0.14, 'shot', 0, 0.1, -0.7); l(0.28, 'shot', 0, 0.1, 0.9); X.string = [[0, 1], [0.14, 1], [0.28, 0]]; cue(0.27, 'back'); g(0.14, 0.7); g(0.28, 0.75, 0, -0.1, 0.25, 0.08); } else X.string = null;
      const far = w.wide ? 1.6 : 2.4; l(t + 0.1, 'belt'); l(t + 0.14, 'belt'); l(0.62, 'shot', -0.4, bow ? 0.7 : -0.5, bow ? -0.3 : -far); l(0.7, 'shot', 0, bow ? 0.2 : 0, bow ? -0.1 : -far * 0.8); l(0.8, 'shot'); l(0.83, 'shot'); carry.push([t + 0.1, 0.801, 'shot', 'shot']); hide.shot = t + 0.1; cue(0.79, 'in'); g(0.62, 0.8); g(0.78, 0.8); g(0.81, 0.8, 0, 0.02, 0.2, 0.04); l(0.95, 'sup'); end = 0.93;
    } else if (k === 'clip') {
      X.slide = [[0, 1], [0.7, 1], [0.76, 0]]; g(0.12, 0.5, 0, -0.5, 0.2, -0.08); l(0.06, 'sup'); l(0.18, 'belt'); l(0.24, 'belt'); l(0.42, 'port', -0.2, 0.9, 0.1); l(0.5, 'port', 0, 0.12, 0); l(0.6, 'port', 0, -0.2, 0); l(0.64, 'port', 0.1, 0.4, 0.3); carry.push([0.2, 0.6, 'clip', 'port']); cue(0.5, 'shell'); cue(0.6, 'in'); cue(0.75, 'shut'); g(0.5, 0.5, 0, -0.5, 0.2, -0.08); g(0.6, 0.5, 0, -0.64, 0.2, -0.12); l(0.88, 'sup');
    } else if (k === 'pellet') {
      l(0.06, 'sup', 0, 0, -1.2); l(0.12, 'sup', -0.3, -0.3, -0.6); l(0.35, 'belt'); l(0.42, 'belt'); l(0.62, 'sup', -0.2, 0, -1.0); l(0.7, 'sup', 0, 0, -1.1); l(0.92, 'sup'); X.bands = [[0, 0], [0.7, 0], [0.92, 1]]; hide.shot = 0.4; carry.push([0.4, 0.68, 'shot', 'sup']); cue(0.66, 'in'); cue(0.86, 'back'); G.push([0.1, 0, -0.2, 0.2, 0, 0, 0.1], [0.7, 0, 0, 0, 0, 0, 0.1]);
    } else if (k === 'crank') {
      const d = w.travel; g(0.12, 0.8); l(0.08, 'over', -0.2, 0.5, 0.1); l(0.14, 'over'); X.slide = [[0, 0], [0.16, 0]]; for (let i = 0; i < 3; i++) { const t = 0.16 + i * 0.22; l(t + 0.02, 'over'); l(t + 0.1, 'over', 0, 0, d); l(t + 0.19, 'over'); X.slide.push([t + 0.02, 0], [t + 0.1, 1], [t + 0.19, 0]); cue(t + 0.09, 'back'); cue(t + 0.18, 'charge'); g(t + 0.1, 0.8, 0, 0, 0.15, 0.06); g(t + 0.19, 0.8, 0, 0, -0.05); } l(0.94, 'sup');
    } else if (k === 'catch') {
      R.length = 0; R.push([0, 'safe'], [0.12, 'safe', -0.4, -0.6, -1.6], [0.3, 'safe', 0.1, -0.2, -0.2], [0.72, 'safe', 0.2, 0.9, -0.9], [0.8, 'safe', 0.2, 0.7, -0.6], [1, 'safe']); X.fly = [[0, 0], [0.55, 0], [0.8, 1]]; cue(0.8, 'in'); return { L: null, R, X, carry, cues, hide, G: [[0, 0, 0, 0, 0, 0, 0], [0.72, 0.2, 0.9, -0.9, 0, 0, 0], [0.8, 0.2, 0.7, -0.6, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0]] };
    }
    if (L[L.length - 1][0] < 1) L.push([1, 'sup']); if (R[R.length - 1][0] < 1) R.push([1, 'safe']);
    G.sort((p, q) => p[0] - q[0]); G = [[0, 0, 0, 0, 0, 0, 0], ...G, ...(G.length && G[G.length - 1][0] > end - 0.02 ? [] : []), [1, 0, 0, 0, 0, 0, 0]];
    return { L: F.sup ? L : null, R, X, carry, cues, hide, G };
  };
  const boltX = (a, b) => { const d = b - a; return { bolt: [[0, 0], [a + d * 0.2, 0], [a + d * 0.32, 0.3], [a + d * 0.48, 1], [a + d * 0.56, 1], [a + d * 0.72, 0.3], [a + d * 0.82, 0], [1, 0]] }; }, boltR = (a, b) => { const d = b - a; return [[a, 'safe'], [a + d * 0.2, 'bolt'], [a + d * 0.32, 'boltUp'], [a + d * 0.48, 'boltBack'], [a + d * 0.56, 'boltBack'], [a + d * 0.72, 'boltUp'], [a + d * 0.82, 'bolt'], [b, 'safe']]; };

  /* ---------- after a shot ---------- the same, in seconds. */
  const cycles = new Map();
  const cycle = o => {
    const { a, w } = o, k = w.cycle; if (!k || a.act === 'melee') return null; let c = cycles.get(a.cat); if (c) return c; const T1 = 60 / a.rpm;
    if (k === 'slide' || k === 'recoil') c = { T: 0.14, X: { [k]: [[0, 0], [0.022, 1], [0.045, 1], [k === 'recoil' ? 0.14 : 0.1, 0]] }, spill: 0.02 };
    else if (k === 'turn') c = { T: Math.min(0.2, T1), X: { turn: [[0, 0], [Math.min(0.2, T1), 1]] } };
    else if (k === 'sling') { const t = Math.min(0.46, T1 * 0.86); c = { T: t, X: { bands: [[0, 1], [0.03, 0], [0.16, 0], [t, 1]] }, L: [[0, 'sup'], [0.05, 'sup'], [0.15, 'sup', 0, 0, -1.0], [t, 'sup']], late: 0.15 }; }
    else if (k === 'string') c = { T: 9, X: { string: [[0, 0], [0.03, 1]] } };
    else if (k === 'pump') { const t = Math.min(0.52, T1 * 0.78), s = 0.12; c = { T: s + t, X: { pump: [[0, 0], [s, 0], [s + t * 0.4, 1], [s + t * 0.48, 1], [s + t * 0.9, 0]] }, L: [[0, 'sup'], [s, 'sup'], [s + t * 0.4, 'sup', 0, 0, 0.62], [s + t * 0.48, 'sup', 0, 0, 0.62], [s + t * 0.9, 'sup']], G: [[0, 0, 0, 0, 0, 0, 0], [s, 0, 0, 0, 0.02, 0, 0], [s + t * 0.4, 0, 0.05, 0.22, 0.1, 0, -0.05], [s + t * 0.9, 0, 0, -0.08, -0.02, 0, 0], [s + t, 0, 0, 0, 0, 0, 0]], spill: s + t * 0.38 }; }
    else if (k === 'lever') { const t = Math.min(0.5, T1 * 0.8), s = 0.08; c = { T: s + t, X: { lever: [[0, 0], [s, 0], [s + t * 0.42, 1], [s + t * 0.5, 1], [s + t * 0.9, 0]] }, R: [[0, 'safe'], [s, 'safe'], [s + t * 0.42, 'lever'], [s + t * 0.5, 'lever'], [s + t * 0.9, 'safe']], G: [[0, 0, 0, 0, 0, 0, 0], [s, 0, 0, 0, 0, 0, 0], [s + t * 0.42, -0.1, 0.12, 0.05, 0.16, 0.03, -0.08], [s + t * 0.9, 0, 0, 0, -0.02, 0, 0], [s + t, 0, 0, 0, 0, 0, 0]], spill: s + t * 0.38 }; }
    else if (k === 'bolt') { const t = Math.min(0.9, T1 * 0.8), s = Math.min(0.14, T1 * 0.12), q = boltX(s, s + t); q.bolt[q.bolt.length - 1][0] = s + t + 0.01; c = { T: s + t, X: q, R: [[0, 'safe'], ...boltR(s, s + t)], G: [[0, 0, 0, 0, 0, 0, 0], [s + t * 0.15, 0, 0.05, 0.1, 0.05, 0.05, -0.1], [s + t * 0.48, -0.1, 0.1, 0.35, 0.12, 0.08, -0.2], [s + t * 0.75, 0, 0.05, 0.1, 0.05, 0.04, -0.12], [s + t, 0, 0, 0, 0, 0, 0]], spill: s + t * 0.46 }; }
    if (c) cycles.set(a.cat, c); return c;
  };

  /* ---------- blades ----------
     The long ones share these. A key: [time, hand x, y, z, blade x, y, z, edge x, y, z] in the space of the eye, metres. Time 0..1 leads up to the hit, 1..2 follows it. */
  const REST = {
    pole: [0.17, -0.22, -0.28, -0.25, 0.3, -0.92, 0, -0.95, -0.31], bat: [0.13, -0.18, -0.42, 0.22, 0.93, -0.3, -0.2, -0.3, -0.93]
  };
  const PATH = {
    cutR: [[0.6, 0.18, 0.0, -0.42, 0.45, 0.88, 0.1, -0.45, 0.1, -0.88], [1, 0.03, -0.12, -0.52, -0.08, 0.36, -0.93, -0.88, -0.44, -0.1], [1.5, -0.11, -0.18, -0.46, -0.6, 0.08, -0.8, -0.72, -0.4, 0.5]],
    cutL: [[0.6, -0.14, -0.02, -0.42, -0.72, 0.66, 0.1, 0.42, 0.2, -0.88], [1, 0.05, -0.12, -0.52, 0.06, 0.34, -0.94, 0.9, -0.4, -0.08], [1.5, 0.18, -0.18, -0.46, 0.52, 0.24, -0.82, 0.8, -0.42, 0.38]],
    smash: [[0.45, 0.1, 0.12, -0.32, 0.12, 0.8, 0.58, -0.05, 0.58, -0.8], [0.72, 0.1, 0.12, -0.34, 0.1, 0.85, 0.5, -0.05, 0.5, -0.85], [1, 0.03, -0.12, -0.5, -0.04, 0.24, -0.97, -0.05, -0.97, -0.24], [1.3, 0.01, -0.2, -0.48, -0.06, 0.04, -1, -0.05, -1, -0.04], [1.6, 0.01, -0.19, -0.48, -0.06, 0.1, -0.99, -0.05, -0.99, -0.1]],
    sweep: [[0.5, 0.17, -0.12, -0.4, 0.62, 0.7, -0.1, -0.4, 0.05, -0.92], [1, 0.05, -0.13, -0.5, -0.05, 0.12, -0.99, -1, -0.1, 0.04], [1.5, -0.12, -0.15, -0.44, -0.84, 0.14, -0.5, -0.5, -0.1, 0.86]],
    back: [[0.5, -0.12, -0.1, -0.38, -0.9, 0.36, 0.1, 0.22, 0.1, -0.97], [1, 0.05, -0.13, -0.5, 0.05, 0.12, -0.99, 1, -0.1, 0.04], [1.5, 0.18, -0.17, -0.44, 0.6, 0.34, -0.72, 0.8, -0.12, 0.6]],
    hew: [[0.5, 0.2, -0.2, -0.36, 0.3, 0.86, -0.42, -0.05, -0.42, -0.9], [0.72, 0.2, -0.18, -0.35, 0.28, 0.9, -0.34, -0.05, -0.34, -0.94], [1, 0.08, -0.19, -0.4, -0.06, 0.2, -0.98, -0.05, -0.98, -0.2], [1.3, 0.05, -0.25, -0.38, -0.07, 0.06, -1, -0.05, -1, -0.06], [1.6, 0.05, -0.24, -0.38, -0.07, 0.1, -0.99, -0.05, -0.99, -0.1]],
    thrust: [[0.6, 0.2, -0.2, -0.14, -0.2, 0.12, -0.97, 0, -0.99, -0.12], [1, 0.1, -0.14, -0.52, -0.12, 0.06, -0.99, 0, -1, -0.06], [1.4, 0.1, -0.15, -0.48, -0.12, 0.04, -0.99, 0, -1, -0.04]],
    mowR: [[0.5, 0.22, -0.2, -0.3, 0.42, 0.42, -0.8, -0.5, 0.1, -0.86], [1, 0.08, -0.17, -0.42, -0.15, 0.3, -0.94, -0.97, -0.2, 0.1], [1.5, -0.1, -0.2, -0.32, -0.88, 0.22, -0.4, -0.38, -0.2, 0.9]],
    mowL: [[0.5, -0.06, -0.14, -0.32, -0.8, 0.4, -0.4, 0.45, 0.1, -0.88], [1, 0.08, -0.17, -0.42, 0.1, 0.3, -0.94, 0.97, -0.2, 0.05], [1.5, 0.28, -0.18, -0.32, 0.85, 0.25, -0.45, 0.45, -0.15, 0.88]]
  };
  const STYLES = { pole: ['hew', 'mowR', 'mowL'], bat: ['sweep', 'back'], thrust: ['thrust'], mow: ['mowR', 'mowL'] };
  const restOf = o => BLADES[o.a.model] ? BLADES[o.a.model].rest : REST[o.w.stance === 'pole' ? 'pole' : 'bat'];
  /* A motion: T = how long, k = its poses in seconds, and what comes with them (see blades.js). The swing number n of a weapon starts from any pose and ends at rest. */
  const EXTRA = ['turn', 'flip', 'toss', 'open', 'L'], retime = (keys, f) => keys.map(k => [f(k[0]), ...k.slice(1)]);
  const swing = (o, n, from) => {
    const a = o.a, own = BLADES[a.model], rest = restOf(o), hit = Math.max(0.05, a.wind || 0.05), every = 60 / a.rpm, after = clamp(every * 0.5, 0.1, 0.2), end = Math.max(Math.min(every * 0.97, hit + after * 2.1 + 0.12), hit + after), s = STYLES[o.w.style];
    const mine = own ? own.cuts[n % own.cuts.length] : s[n % s.length], shared = typeof mine === 'string', c = shared ? { k: PATH[mine] } : mine, f = !shared ? t => t <= 1 ? hit * t : hit + (t - 1) * (end - hit) : t => t <= 1 ? hit * t : hit + (t - 1) * after * 1.2;
    const m = { T: end, hit, k: [[0, ...(from || rest)], ...retime(c.k, f), [end, ...rest]] }; for (const k of EXTRA) if (c[k]) m[k] = retime(c[k], f); if (c.X) { m.X = {}; for (const k in c.X) m.X[k] = retime(c.X[k], f); } return m;
  };
  /* Taking a blade out, looking it over, playing with it. */
  const motion = (o, name, from) => { const own = BLADES[o.a.model], c = own && own[name], rest = c && own.rest; return c ? { ...c, k: c.k.map((k, i) => i === 0 && from ? [k[0], ...from] : k.length > 1 ? k : [k[0], ...rest]) } : null; };
  /* Whoever holds a blade: now = the pose of this moment, and turn, toss, open, X, L as above. */
  const v3 = V(), actor = () => {
    const S = {
      o: null, c: null, t: 0, n: 0, now: [], turn: 0, flip: 0, toss: 0, open: 0, X: {}, L: [0, 0, 0], kind: '', left: 0,
      take(o) { S.o = o; S.n = 0; S.c = null; S.now.length = 0; S.left = 0; S.turn = 0; S.play('draw'); },
      play(kind) { const from = S.now.length ? S.now.slice() : null, c = kind === 'swing' ? swing(S.o, S.n++, from) : motion(S.o, kind, from); if (!c) return false; S.left = Math.atan2(Math.sin(S.turn), Math.cos(S.turn)); S.c = c; S.t = 0; S.kind = kind; return true; },
      step(dt, plain) {
        const { now, X } = S, rest = restOf(S.o); S.t += dt; if (S.c && S.t >= S.c.T) S.c = null; const c = S.c; for (const k in X) delete X[k]; S.turn = S.flip = S.toss = S.open = 0; S.L[0] = S.L[1] = S.L[2] = 0; S.left *= Math.exp(-dt * 22);
        if (!c) { S.kind = ''; for (let i = 0; i < 9; i++) now[i] = rest[i]; } else { track(c.k, S.t, now); if (c.L) track(c.L, S.t, S.L); if (!plain) { for (const k of ['turn', 'flip', 'toss', 'open']) if (c[k]) S[k] = track(c[k], S.t)[0]; if (c.X) for (const k in c.X) X[k] = track(c.X[k], S.t)[0]; if (c.flip) X[S.o.w.pin] = -S.flip; } }
        if (Math.abs(S.left) > 0.01 && !plain) S.turn += S.left; return S;
      },
      /* Where that puts the blade, against where the hand would hold it: writes the place, gives the turn about x. */
      loose(out) { const { F } = S.o, a = S.turn, b = S.flip, c = F.spin, d = F.pin || c; return out.copy(d).applyAxisAngle(RIGHT, a + b).negate().add(v3.subVectors(d, c).applyAxisAngle(RIGHT, a)).add(c), a + b; }
    };
    return S;
  };
  /* The free left hand of a blade, in the space of the eye. */
  const guards = new Map(), guard = o => { const l = BLADES[o.a.model] && BLADES[o.a.model].left; if (!l) return null; let g = guards.get(o); if (!g) guards.set(o, g = frame(-1, V(...l.o), V(...l.y), V(...l.n), { an: 0.12, af: 0.12, ...l.s })); return g; };
  const ez = V(), ex = V(), ey = V(), bz = new T.Matrix4();
  /* Nine numbers of a key to a position and a turn: the blade runs along -z, its edge looks to -y. */
  const stance = (k, p, q) => { ez.set(-k[3], -k[4], -k[5]).normalize(); ey.set(-k[6], -k[7], -k[8]); ey.addScaledVector(ez, -ey.dot(ez)).normalize(); ex.crossVectors(ey, ez); p.set(k[0], k[1], k[2]); return q.setFromRotationMatrix(bz.makeBasis(ex, ey, ez)); };

  /* Shapes that stay for the next match. */
  const kept = () => new Set([...[...made.values()].flatMap(o => [o.geo, o.body, ...Object.values(o.parts)]), ...Object.values(things)]);

  return { weapon, prop, plain, kept, plan, cycle, swing, motion, actor, guard, stance, restOf, track, follow, frame, STYLES, PATH, W, made };
})();
