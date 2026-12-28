// Three rally cars, modelled from side profiles.  Forward is +z, up is +y.
'use strict';
const CARS = {
  Artsivi: { note: 'Eagle. Fastest on the straights, light at the back.', top: 65, acc: 16.5, grip: 8.2, turn: 1, bars: [95, 78, 62],
    W: 1.86, tail: [[-2.15, .42], [-2.2, .82], [-1.95, .92]], nose: [[.85, .86], [1.6, .76], [2.05, .62], [2.2, .42]], cab: [[.95, .84], [.02, 1.27], [-.62, 1.26], [-1.72, .9]], wing: [1.13, -2], wheel: [1.33, -1.32] },
  Mgeli: { note: 'Wolf. Short, eager and balanced everywhere.', top: 62.5, acc: 17.8, grip: 9.4, turn: 1.08, bars: [82, 90, 80],
    W: 1.84, tail: [[-1.92, .42], [-1.98, .88], [-1.9, .98]], nose: [[.95, .94], [1.6, .87], [1.92, .74], [2.02, .44]], cab: [[1.02, .92], [.3, 1.46], [-1.38, 1.43], [-1.88, .96]], wing: [1.5, -1.72], wheel: [1.27, -1.26] },
  Datvi: { note: 'Bear. Boxy, stubborn, grips like nothing else.', top: 60.5, acc: 16.8, grip: 11, turn: 1.1, bars: [68, 80, 98],
    W: 1.8, tail: [[-2.12, .44], [-2.16, .9], [-2.1, .97]], nose: [[.8, .95], [1.9, .91], [2.06, .86], [2.1, .44]], cab: [[.82, .94], [.32, 1.47], [-.92, 1.46], [-1.36, .97]], wing: null, wheel: [1.3, -1.24] },
};
const PAINTS = { Red: 0xc8141c, White: 0xeef0ee, Blue: 0x1557a8, Yellow: 0xf0b400, Green: 0x14663f, Graphite: 0x3a3f45 };

const carGeo = {};
function carParts(name) {
  if (carGeo[name]) return carGeo[name];
  const c = CARS[name], W = c.W, r = .43, [wf, wr] = c.wheel, V2 = (x, y) => new THREE.Vector2(x, y), top = c.nose[0][1];
  // pull corners in at nose, tail and roof so the slab becomes a body
  const taper = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); let k = 1 - .15 * smooth(1.35, 2.3, Math.abs(z)) - .05 * smooth(.62, 1, y) - .23 * smooth(.92, 1.5, y); if (y < .36) k -= .05 * (.36 - y) / .2; p.setX(i, p.getX(i) * k); } return g; };
  // extrude a (z, y) outline across the car, centred
  const slab = (sh, w, bev = 0, seg = 3) => taper(crease(new THREE.ExtrudeGeometry(sh, { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: seg, curveSegments: 14 }).applyMatrix4(new THREE.Matrix4().set(0, 0, -1, w / 2 - bev, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)), 42));
  const b = new THREE.Shape(), y0 = .24, a0 = Math.asin((y0 - .34) / r), dx = Math.cos(a0) * r, [tz, ty] = c.tail[0];
  b.moveTo(tz + .03, y0);
  for (const w of [wr, wf]) { b.lineTo(w - dx, y0); b.absarc(w, .34, r, Math.PI - a0, a0, true); }
  const n = c.nose; b.lineTo(n[3][0] - .06, y0); b.lineTo(...n[3]); b.splineThru([n[2], n[1], n[0]].map(p => V2(...p)));
  b.lineTo(c.cab[3][0], c.tail[2][1]); b.lineTo(...c.tail[2]); b.lineTo(...c.tail[1]); b.lineTo(tz, ty);
  const body = slab(b, W, .07);
  const [cw, rf, rr, dk] = c.cab, cab = new THREE.Shape([V2(cw[0], cw[1] - .12), V2(...rf), V2(...rr), V2(dk[0], dk[1] - .12)]);
  const cabin = slab(cab, W - .1, .05);
  // windows sit a hair proud of the cabin
  const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)], bl = top + .03, G = 0x0c1217;
  const onF = y => lerp(cw[0], rf[0], (y - cw[1]) / (rf[1] - cw[1])), onR = y => lerp(dk[0], rr[0], (y - dk[1]) / (rr[1] - dk[1])), yt = Math.min(rf[1], rr[1]) - .07, mid = lerp(onF(bl), onR(bl), .5);
  const pane = pts => slab(new THREE.Shape(pts.map(p => V2(...p))), W - .072);
  const glass = [[pane([[onF(bl) - .16, bl], [onF(yt) - .1, yt], [mid + .05, yt], [mid + .05, bl]]), G], [pane([[mid - .05, bl], [mid - .05, yt], [onR(yt) + .12, yt], [onR(bl) + .2, bl]]), G]];
  const screen = (p, q, o) => { const s = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (p[1] - q[1]) / s * -o, ny = Math.abs(q[0] - p[0]) / s, a = mix(p, q, .13), e = mix(p, q, .9), t = .02; return slab(new THREE.Shape([a, e, [e[0] - nx * .05, e[1] - .05], [a[0] - nx * .05, a[1] - .05]].map((v, i) => i < 2 ? V2(v[0] + Math.abs(nx) * o * t, v[1] + ny * t) : V2(...v))), W - .3); };
  glass.push([screen(cw, rf, 1), G], [screen(dk, rr, -1), G]);
  const nz = n[3][0], hy = (n[2][1] + n[3][1]) / 2 + .03, t1 = c.tail[1], D = 0x15181b, trim = [
    [box(W * .8, .1, .5), D, 0, .24, nz - .2], [box(W * .84, .16, .3), D, 0, .3, tz + .1], [box(W * .55, .17, .1), D, 0, .42, nz - .02], [box(.08, .07, 1.5), D, W / 2 - .02, .27, 0], [box(.08, .07, 1.5), D, -W / 2 + .02, .27, 0],
    [box(.46, .12, .02), 0xf2f2ee, 0, .52, t1[0] - .03], [box(.42, .11, .02), 0xf2f2ee, 0, .36, nz + .04],
    [box(.2, .13, .12), D, W / 2 + .06, cw[1] + .12, cw[0] - .42], [box(.2, .13, .12), D, -W / 2 - .06, cw[1] + .12, cw[0] - .42],
    [cyl(.05, .05, .2, 10), 0x9aa0a5, .5, .28, tz - .03, Math.PI / 2], [cyl(.05, .05, .2, 10), 0x9aa0a5, -.5, .28, tz - .03, Math.PI / 2],
    [box(W - .3, .46, (wf - wr) + .9), 0x0b0c0d, 0, .5, (wf + wr) / 2]];
  if (c.wing) { const [y, z] = c.wing; trim.push([box(W * .84, .045, .34), D, 0, y, z, -.12], [box(.04, y - t1[1] + .12, .22), D, .5, (y + t1[1]) / 2 - .02, z + .05], [box(.04, y - t1[1] + .12, .22), D, -.5, (y + t1[1]) / 2 - .02, z + .05]); }
  else { for (const s of [1, -1]) trim.push([box(.05, .05, 1.35), 0xb9bec2, s * .56, rf[1] + .08, -.3]); for (let i = 0; i < 4; i++) trim.push([box(1.16, .04, .05), 0xb9bec2, 0, rf[1] + .1, -.85 + i * .37]); }
  const pods = name === 'Artsivi' ? [] : [-.45, -.15, .15, .45];
  for (const x of pods) trim.push([cyl(.13, .11, .1, 14), D, x, hy + .2, nz + .02, Math.PI / 2]);
  const front = build([...[1, -1].map(s => [box(.4, .13, .08), 0xffffff, s * W * .29, hy, (n[2][0] + nz) / 2 - .005]), ...pods.map(x => [cyl(.105, .105, .02, 14), 0xffffff, x, hy + .2, nz + .08, Math.PI / 2])]);
  const rear = build([1, -1].map(s => [box(.44, .13, .06), 0xffffff, s * W * .29, t1[1] - .12, t1[0] + .01]));
  const spokes = []; for (let i = 0; i < 6; i++) spokes.push([box(.05, .2, .05), 0xd8dcdf, .14, Math.cos(i * Math.PI / 3) * .11, Math.sin(i * Math.PI / 3) * .11, i * Math.PI / 3]);
  const tyre = new THREE.LatheGeometry([[.2, -.13], [.31, -.13], [.34, -.1], [.34, .1], [.31, .13], [.2, .13]].map(p => V2(...p)), 24).rotateZ(Math.PI / 2);
  const wheel = build([[tyre, 0x17181a], [cyl(.22, .22, .16, 18).rotateZ(Math.PI / 2), 0x2a2d30], [new THREE.TorusGeometry(.21, .022, 6, 22).rotateY(Math.PI / 2), 0xd8dcdf, .13], [cyl(.05, .05, .32, 8).rotateZ(Math.PI / 2), 0xd8dcdf], ...spokes, ...spokes.map(s => { s = [...s]; s[2] = -.14; return s; })]);
  return carGeo[name] = { paint: build([[body, 0xffffff], [cabin, 0xffffff]]), glass: build(glass), trim: build(trim), front, rear, wheel, hy, nz, tz: t1[0], ty: t1[1] };
}
const carMat = {
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .5, envMapIntensity: 1.4 }),
  trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .25 }), wheel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .2, side: THREE.DoubleSide }),
  front: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  shade: null, glow: null,
};
const numberTex = n => canvasTex(128, 128, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = '#16181a'; g.font = 'italic 800 84px "Barlow Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 60, 70); });

function makeCar(name, color, number) {
  const P = carParts(name), spec = CARS[name], root = new THREE.Group(), chassis = new THREE.Group(), A = THREE.AdditiveBlending;
  if (!carMat.glow) {
    carMat.glow = canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.25, '#fff9'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
    carMat.shade = new THREE.MeshBasicMaterial({ map: canvasTex(64, 128, g => { g.filter = 'blur(9px)'; g.fillStyle = '#000'; g.fillRect(14, 16, 36, 96); }), transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  const paint = new THREE.MeshPhysicalMaterial({ color, vertexColors: true, roughness: .32, metalness: .15, clearcoat: 1, clearcoatRoughness: .05 }), tail = new THREE.MeshBasicMaterial({ color: 0x8a0d10, toneMapped: false });
  const add = (g, m, sh) => { const x = new THREE.Mesh(g, m); x.castShadow = !!sh; chassis.add(x); return x; };
  const shell = add(P.paint, paint, true); shell.receiveShadow = true; add(P.glass, carMat.glass); add(P.trim, carMat.trim, true); add(P.front, carMat.front); add(P.rear, tail);
  const nm = new THREE.MeshStandardMaterial({ map: numberTex(number), transparent: true, roughness: .4, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const s of [1, -1]) { const d = add(new THREE.CircleGeometry(.23, 24), nm); d.position.set(s * (spec.W / 2 + .004), .6, -.1); d.rotation.y = s * Math.PI / 2; }
  const sprite = (hex, x, y, z, s) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: carMat.glow, color: hex, blending: A, depthWrite: false, transparent: true, fog: false })); p.position.set(x, y, z); p.scale.setScalar(s); chassis.add(p); return p; };
  const fr = [1, -1].map(s => sprite(0xfff1cf, s * spec.W * .29, P.hy, P.nz + .15, 1.5)), rr = [1, -1].map(s => sprite(0xff2018, s * spec.W * .29, P.ty - .12, P.tz - .1, .9));
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(9, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: carMat.glow, color: 0xffe9b8, blending: A, transparent: true, opacity: .32, depthWrite: false, fog: false })); beam.position.set(0, .07, 11.5); root.add(beam);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(3, 5.7).rotateX(-Math.PI / 2), carMat.shade); sh.position.y = .045; sh.renderOrder = 1; root.add(sh);
  const wheels = [[1, 0], [-1, 0], [1, 1], [-1, 1]].map(([s, b]) => { const w = new THREE.Mesh(P.wheel, carMat.wheel); w.castShadow = true; w.rotation.order = 'YXZ'; w.position.set(s * (spec.W / 2 - .13), .34, spec.wheel[b]); root.add(w); return w; });
  root.add(chassis); root.rotation.order = 'YXZ';
  return { root, chassis, wheels, paint, spec, name, P, spin: 0,
    lights(night, brake) { fr.forEach(s => { s.visible = true; s.material.opacity = night ? .9 : .18; }); rr.forEach(s => { s.visible = brake || !!night; s.material.opacity = brake ? .95 : .4; }); tail.color.set(brake ? 0xff3322 : night ? 0xc01612 : 0x7d0d10); beam.visible = !!night; },
    // place on the road
    pose(x, y, z, h, pitch, roll, steer, v, dt) {
      root.position.set(x, y, z); root.rotation.set(-pitch, h, 0); chassis.rotation.z = damp(chassis.rotation.z, roll, 9, dt); this.spin += v * dt / .34;
      wheels.forEach((w, i) => { w.rotation.y = i < 2 ? steer * .5 : 0; w.rotation.x = this.spin; });
    } };
}
