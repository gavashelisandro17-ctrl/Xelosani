// Race logic, driving physics, rivals, camera, effects and interface.
'use strict';
{
const $ = id => document.getElementById(id), T = track, L = T.L, LAPS = 3;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('jvari.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('jvari.' + k, JSON.stringify(v)); } catch {} } };
const fmt = t => t == null ? '–' : `${Math.floor(t / 60)}:${(Math.floor(t * 100) / 100 % 60).toFixed(2).padStart(5, '0')}`;
const MODES = { Race: 'race', 'Time trial': 'trial' };
const opt = Object.assign({ car: 'Mgeli', paint: 'Red', sky: 'Morning', mode: 'Race' }, store.get('options', {}));
if (!CARS[opt.car]) opt.car = 'Mgeli'; if (!PAINTS[opt.paint]) opt.paint = 'Red'; if (!SKIES[opt.sky]) opt.sky = 'Morning'; if (!MODES[opt.mode]) opt.mode = 'Race';

let renderer, scene, cam, spot, state = 'menu', clock = 0, raceT = 0, count = 0, me, rivals = [], ghost, view = 0, shake = 0, order = [], muted = false;
const G = window.game = { get state() { return state; }, get me() { return me; }, get rivals() { return rivals; }, get time() { return raceT; } };

// ------------------------------------------------------------ particles and skid marks
const fx = (() => {
  const N = 700, p = new Float32Array(N * 3), c = new Float32Array(N * 4), s = new Float32Array(N), q = Array.from({ length: N }, () => ({ l: 0 })); let n = 0, pts;
  const S = 900, sp = new Float32Array(S * 12), sc = new Float32Array(S * 16), last = [null, null]; let m = 0, marks;
  return {
    init() {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('tint', new THREE.BufferAttribute(c, 4)); g.setAttribute('size', new THREE.BufferAttribute(s, 1));
      pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 } }, vertexShader: 'attribute vec4 tint;attribute float size;uniform float h;varying vec4 v;void main(){v=tint;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;vec4 q=projectionMatrix*vec4(m.xyz*(1.-min(.8,size*.7/length(m.xyz))),1.);gl_Position.z=q.z/q.w*gl_Position.w;gl_PointSize=min(size*h/max(-m.z,.1),380.);}', fragmentShader: 'varying vec4 v;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v.rgb,v.a*smoothstep(1.,.1,r));\n#include <colorspace_fragment>\n}' }));
      pts.frustumCulled = false; scene.add(pts);
      const k = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < S; i++) ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
      k.setAttribute('position', new THREE.BufferAttribute(sp, 3)); k.setAttribute('color', new THREE.BufferAttribute(sc, 4)); k.setIndex(ix);
      marks = new THREE.Mesh(k, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })); marks.frustumCulled = false; scene.add(marks);
    },
    size(h) { pts.material.uniforms.h.value = h; },
    emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0) { Object.assign(q[n], { x, y, z, vx, vy, vz, l: life, L: life, s0, s1, r, g, b, a, grav }); n = (n + 1) % N; },
    skid(w, x, y, z, h, a) {
      if (a <= 0) { last[w] = null; return; }
      const cx = Math.cos(h) * .12, sz = -Math.sin(h) * .12, e = [x + cx, y, z + sz, x - cx, y, z - sz], o = last[w];
      if (o && Math.hypot(x - o.x, z - o.z) < .35) return;
      if (o) { sp.set(o.e, m * 12); sp.set(e, m * 12 + 6); for (let i = 0; i < 4; i++) sc.set([.02, .02, .025, i < 2 ? o.a : a], m * 16 + i * 4); m = (m + 1) % S; marks.geometry.attributes.position.needsUpdate = marks.geometry.attributes.color.needsUpdate = true; }
      last[w] = { x, z, e, a };
    },
    clear() { sc.fill(0); marks.geometry.attributes.color.needsUpdate = true; q.forEach(o => o.l = 0); last[0] = last[1] = null; },
    step(dt) {
      for (let i = 0; i < N; i++) { const o = q[i]; if (o.l <= 0) { s[i] = 0; c[i * 4 + 3] = 0; continue; } o.l -= dt; o.vy -= o.grav * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const t = Math.max(0, o.l / o.L); p.set([o.x, o.y, o.z], i * 3); c.set([o.r, o.g, o.b, o.a * t], i * 4); s[i] = lerp(o.s1, o.s0, t); }
      for (const k of ['position', 'tint', 'size']) pts.geometry.attributes[k].needsUpdate = true;
    } };
})();

// ------------------------------------------------------------ input
const keys = {}, MAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'hand', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const playing = state === 'race' || state === 'count';
  if (MAP[e.code]) { if (playing) { keys[MAP[e.code]] = true; e.preventDefault(); } return; }
  if (e.repeat) return;
  if (e.code === 'KeyC' && playing) view = (view + 1) % 3;
  if (e.code === 'KeyM') sound.mute(muted = !muted);
  if (e.code === 'KeyF') fullscreen();
  if (e.code === 'KeyR' && state === 'race') rescue();
  if (e.code === 'Escape' || e.code === 'KeyP') playing ? pause() : state === 'pause' && resume();
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k, on = v => e => { e.preventDefault(); keys[k] = v; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', on(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, on(false)); b.addEventListener('contextmenu', e => e.preventDefault());
});
const letGo = () => { for (const k in keys) keys[k] = false; };
addEventListener('blur', () => { letGo(); if (state === 'race' || state === 'count') pause(); });
function readInput() {
  const i = { steer: (keys.left ? 1 : 0) - (keys.right ? 1 : 0), gas: keys.up ? 1 : 0, brake: keys.down ? 1 : 0, hand: !!keys.hand, nitro: !!keys.nitro };
  if (touch && !keys.down && (keys.hand || keys.nitro)) i.gas = 1;   // one thumb: drift and nitro keep the gas on
  const p = navigator.getGamepads?.()?.[0];
  if (p) { const a = p.axes[0] || 0, b = n => p.buttons[n]?.value || 0; if (Math.abs(a) > .12) i.steer = -a; i.gas = Math.max(i.gas, b(7)); i.brake = Math.max(i.brake, b(6)); i.hand ||= b(0) > .5; i.nitro ||= b(1) > .5 || b(5) > .5; }
  return i;
}
// Drives the player's car before and after the race; also used by the tests.
function autopilot(c) {
  const v = Math.max(0, c.vf), s = c.s + 9 + v * .42, o = T.pos(s, T.f(T.line, s) * .8), d = wrapA(Math.atan2(o.x - c.x, o.z - c.z) - c.h), want = T.f(T.vmax, c.s + v * .25) * .97;
  return { steer: clamp(d * 3.2, -1, 1), gas: v < want ? 1 : 0, brake: v > want + 2 ? .8 : 0, hand: false, nitro: false };
}

// ------------------------------------------------------------ cars on the track
function newDriver(name, paint, no, slot, label) {
  const car = makeCar(name, paint, no); scene.add(car.root);
  const s = -(7 + slot * 8), lat = slot % 2 ? -3 : 3, o = T.pos(s, lat);
  return { car, name: label, x: o.x, z: o.z, h: o.h, vx: 0, vz: 0, vf: 0, vl: 0, yaw: 0, st: 0, slip: 0, prog: s, s: s + L, lat, i: T.at(Math.round(s / T.ds)), laps: [], lapAt: 0, done: null, nos: .35, drift: 0, score: 0, slow: 0, side: 0, v: 0, lv: 0 };
}
function removeCar(c) { scene.remove(c.root); c.root.traverse(o => { if (o.isSprite) o.material.dispose(); }); c.paint.dispose(); }
function follow(c) {               // update distance travelled from the world position
  const p = T.project(c.x, c.z, c.i); let d = p.s - c.s; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
  c.prog += d; c.s = p.s; c.i = p.i; c.lat = p.lat; c.th = p.h;
}
function drive(c, inp, dt) {
  const k = c.car.spec, snow = world.now.snow ? .72 : 1, fast = Math.abs(c.vf);
  c.st = damp(c.st, inp.steer, Math.abs(inp.steer) > Math.abs(c.st) ? 7 : 12, dt);
  const fx_ = Math.sin(c.h), fz = Math.cos(c.h); let vf = c.vx * fx_ + c.vz * fz, vl = c.vx * fz - c.vz * fx_;   // forward, left
  const verge = Math.abs(c.lat) > HALF + .4; c.verge = verge;
  c.boost = inp.nitro && c.nos > 0 && vf > 5 && (c.boost || c.nos > .06); if (c.boost) c.nos = Math.max(0, c.nos - dt / 3.4);
  const top = (k.top + (c.boost ? 15 : 0) + (c.tow ? 4 : 0)) * (verge ? .62 : 1);
  if (inp.gas) vf += inp.gas * (k.acc + (c.boost ? 15 : 0)) * snow ** .5 * (vf < top ? 1 - (Math.max(vf, 0) / top) ** 2.2 : 0) * dt;
  if (vf > top) vf -= (vf - top) * (verge ? 1.6 : .7) * dt;
  if (inp.brake) vf = vf > .5 ? Math.max(0, vf - 31 * snow * inp.brake * dt) : Math.max(-11, vf - 11 * inp.brake * dt);
  if (!inp.gas && !inp.brake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (1.2 + fast * .07) * dt);
  vf -= T.f(T.slope, c.s) * Math.cos(c.h - c.th) * 5 * dt;
  // drifting: the handbrake breaks the tail loose, countersteer or let go to catch it
  if (inp.hand && vf > 13 && Math.abs(c.st) > .25) c.drift = 1;
  else if (c.drift && (Math.abs(vl) < 2.2 || vf < 9)) c.drift = 0;
  if (inp.hand) vf -= Math.min(Math.max(vf, 0), 5 * dt);
  const lim = (c.drift ? 47 : 33) * snow ** .5 * k.turn, yawT = c.st * Math.sign(vf || 1) * Math.min(Math.abs(vf) / 7.5, 2.1, lim / Math.max(fast, 1));
  c.yaw = damp(c.yaw, yawT, c.drift ? 6 : 9, dt); c.h = wrapA(c.h + c.yaw * dt);
  const g = (c.drift ? (inp.hand ? 1.7 : 2.7) : k.grip) * snow * (verge ? .7 : 1), was = Math.abs(vl); vl *= Math.exp(-g * dt); if (c.drift && inp.gas) vf += (was - Math.abs(vl)) * .62;
  const nx = Math.sin(c.h), nz = Math.cos(c.h);
  // the velocity keeps its old direction; only grip bends it towards the nose
  const wx = fx_ * vf + fz * vl, wz = fz * vf - fx_ * vl; c.vx = wx; c.vz = wz; c.x += wx * dt; c.z += wz * dt;
  follow(c);
  const over = Math.abs(c.lat) - (WALL - .55);
  if (over > 0) {
    const s = Math.sign(c.lat), lx = Math.cos(c.th) * s, lz = -Math.sin(c.th) * s; c.x -= lx * over; c.z -= lz * over; c.lat -= s * over;
    const vn = c.vx * lx + c.vz * lz;
    if (vn > 0) {
      const tx = Math.sin(c.th), tz = Math.cos(c.th), vt = (c.vx * tx + c.vz * tz) * (1 - Math.min(.3, vn / 42)) * (1 - .5 * dt); c.vx = tx * vt - lx * vn * .28; c.vz = tz * vt - lz * vn * .28;
      const dir = Math.cos(c.h - c.th) >= 0 ? c.th : wrapA(c.th + Math.PI); c.h = wrapA(c.h + wrapA(dir - c.h) * Math.min(.5, vn * .05 + dt * 3)); c.yaw *= .5;
      if (vn > 1.5) { const p = Math.min(1, vn / 16); hit(p); for (let i = 0; i < 6 + p * 18; i++) fx.emit(c.x + lx * .9, c.y + .5, c.z + lz * .9, c.vx * .5 - lx * Math.random() * 6 + (Math.random() - .5) * 6, Math.random() * 6, c.vz * .5 - lz * Math.random() * 6 + (Math.random() - .5) * 6, .5, .13, .04, 1, .7, .3, 1, 14); }
    }
  }
  c.vf = c.vx * nx + c.vz * nz; c.vl = c.vx * nz - c.vz * nx; c.v = c.vf;
  const slip = Math.abs(c.vl); c.slip = slip;
  if (c.drift && slip > 4 && !verge) { c.nos = Math.min(1, c.nos + dt * slip * .017); c.score += slip * Math.abs(c.vf) * dt * .6; }
  else if (c.score) { c.hold = (c.hold || 0) + dt; if (c.hold > .35) { if (c.score > 60 && state === 'race') say(`Drift ${Math.round(c.score / 10) * 10}`); c.score = 0; c.hold = 0; } }
}
let lastHit = 0;
function hit(p) { if (clock - lastHit < .12) return; lastHit = clock; sound.thud(p); shake = Math.max(shake, p * .8); }

function rival(r, dt) {
  const go = state !== 'count' && state !== 'menu';
  const gap = me.prog - r.prog, pull = me.done ? 1 : 1 + clamp(gap / 900, -.07, .06), sn = world.now.snow ? .87 : 1;
  let want = go ? T.f(T.vmax, r.s + r.v * .15) * r.skill * pull * sn : 0, lane = T.f(T.line, r.s + 14) + r.bias;
  const avoid = (ds, lat, vv, w) => { if (ds > 0 && ds < 8 + r.v * .45 && Math.abs(lat - r.lat) < w) { if (!r.side) r.side = lat > 0 ? -1 : 1; lane = lat + r.side * (w + .5); if (Math.abs(lane) > 6) { r.side *= -1; lane = lat + r.side * (w + .5); } if (ds < 7 && Math.abs(lat - r.lat) < 1.9) want = Math.min(want, vv * .97); return true; } };
  let busy = false;
  for (const o of [me, ...rivals]) if (o !== r) busy = avoid(o.prog - r.prog, o.lat, o.v, 2.5) || busy;
  for (const c of world.cows) { let d = c.s - r.s; if (d < -L / 2) d += L; if (d > 0 && d < 55) busy = avoid(Math.min(d, 9), c.lat, 40, 3.1) || busy; }
  if (!busy) r.side = 0;
  const a = want > r.v ? 15.5 * (1 - (r.v / 74) ** 2) : -26; r.v = a > 0 ? Math.min(want, r.v + a * dt) : Math.max(want, r.v + a * dt); if (r.slow > 0) r.slow -= dt;
  const lt = clamp((clamp(lane, -5.8, 5.8) - r.lat) * 1.3, -5, 5) * Math.min(1, r.v / 14); r.lv = damp(r.lv, lt, 5, dt); r.lat = clamp(r.lat + r.lv * dt, -9, 9);
  const k = T.f(T.k, r.s), adv = r.v * dt / Math.max(.5, 1 - k * r.lat); r.prog += adv; r.s = ((r.prog % L) + L) % L;
  const o = T.pos(r.s, r.lat); r.x = o.x; r.z = o.z; r.y = o.y; const slide = clamp(k * r.v * r.v / 27, -1, 1); r.st = clamp(k * 24, -1, 1);
  r.h = o.h + Math.atan2(r.lv, Math.max(r.v, 6)) + slide * Math.abs(slide) * .16; r.vf = r.v; r.i = Math.round(r.s / T.ds) % T.N;
  r.car.pose(r.x, r.y, r.z, r.h, Math.atan(T.f(T.slope, r.s)), clamp(slide * .05, -.06, .06), r.st, r.v, dt); r.car.lights(world.now.night, a < 0); r.car.root.visible = state !== 'menu';
  if (Math.abs(slide) > .8 && r.v > 18 && Math.random() < dt * 22) smoke(r, .22);
}
function smoke(c, a) { const w = Math.random() < .5 ? 1 : -1, sn = world.now.snow || c.verge, dk = world.now.night ? .35 : 1, x = c.x - Math.sin(c.h) * 1.3 + Math.cos(c.h) * w * .75, z = c.z - Math.cos(c.h) * 1.3 - Math.sin(c.h) * w * .75, col = world.now.snow ? [.95, .97, 1] : c.verge ? [.62, .54, .4] : [.86, .86, .88]; fx.emit(x, c.y + .2, z, c.vf * Math.sin(c.h) * .18 + (Math.random() - .5) * 2, .8 + Math.random() * 1.4, c.vf * Math.cos(c.h) * .18 + (Math.random() - .5) * 2, .7 + Math.random() * .5, .7, 3.4, col[0] * dk, col[1] * dk, col[2] * dk, a * (sn ? 1.3 : 1)); }

function contacts() {
  for (const r of rivals) {
    const ds = r.prog - me.prog, dl = r.lat - me.lat; if (Math.abs(ds) > 4.3 || Math.abs(dl) > 1.9 || Math.abs(wrapA(me.h - me.th)) > 2.4) continue;
    const tx = Math.sin(me.th), tz = Math.cos(me.th), along = me.vx * tx + me.vz * tz;
    if (4.3 - Math.abs(ds) < (1.9 - Math.abs(dl)) * 1.6) {       // nose to tail
      const rel = ds > 0 ? along - r.v : r.v - along; r.prog += Math.sign(ds) * (4.3 - Math.abs(ds)) * .6; r.s = ((r.prog % L) + L) % L;
      if (rel > 0) { const j = rel * .62 * Math.sign(ds); me.vx -= tx * j; me.vz -= tz * j; r.v = Math.max(0, r.v + j); if (rel > 2) hit(Math.min(1, rel / 18)); }
    } else { const s = Math.sign(dl) || 1, o = 1.9 - Math.abs(dl), lx = Math.cos(me.th), lz = -Math.sin(me.th); r.lat += s * o * .5; me.x -= lx * s * o * .5; me.z -= lz * s * o * .5; const vl = me.vx * lx + me.vz * lz, rel = (vl - r.lv) * s; if (rel > 0) { me.vx -= lx * s * rel * .7; me.vz -= lz * s * rel * .7; r.lv += s * rel * .6; if (rel > 1.5) hit(Math.min(.8, rel / 12)); } }
  }
  for (let i = 0; i < rivals.length; i++) for (let j = i + 1; j < rivals.length; j++) { const a = rivals[i], b = rivals[j], ds = b.prog - a.prog, dl = b.lat - a.lat; if (Math.abs(ds) < 4.4 && Math.abs(dl) < 1.95) { const s = Math.sign(dl) || 1, o = (1.95 - Math.abs(dl)) * .15; a.lat -= s * o; b.lat += s * o; const back = ds > 0 ? a : b, front = ds > 0 ? b : a; if (Math.abs(dl) < 1.2) back.v = Math.min(back.v, front.v * .985); } }
}
function animals(dt) {
  for (const c of world.cows) {
    if (c.hop > 0) c.hop -= dt; else c.lat = damp(c.lat, c.home + Math.sin(clock * .22 + c.ph) * 3, 1, dt);
    const o = T.pos(c.s, c.lat), up = c.hop > 0 ? Math.max(0, Math.sin((1.6 - c.hop) * Math.PI / .5) * (c.hop > 1.1 ? 1.1 : 0)) : 0; c.m.position.set(o.x, o.y + up, o.z); c.m.rotation.set(0, o.h + (Math.cos(clock * .22 + c.ph) > 0 ? 1.4 : -1.4), Math.sin(clock * 3 + c.ph) * .015);
    if (Math.hypot(me.x - o.x, me.z - o.z) < 1.9 && c.hop <= 0 && state === 'race') { c.hop = 1.6; const s = c.lat > me.lat ? 1 : -1; c.lat = clamp(c.lat + s * 3, -9, 9); const f = Math.abs(me.vf) > 8 ? .45 : .8; me.vx *= f; me.vz *= f; hit(.5); sound.moo(); say('Mooo!'); }
  }
  for (const b of world.buns) { if (b.t > 0) b.t -= dt; else if (state === 'race' && Math.hypot(me.x - b.x, me.z - b.z) < 2.1) { b.t = 14; me.nos = Math.min(1, me.nos + .3); sound.chime(); if ((me.buns = (me.buns || 0) + 1) < 4) say('Khinkali! Nitro up'); } }
}

// ------------------------------------------------------------ race flow
function field() {
  for (const r of [me, ...rivals]) if (r) removeCar(r.car); if (ghost) { removeCar(ghost.car); ghost = null; }
  const race = opt.mode === 'Race'; me = newDriver(opt.car, PAINTS[opt.paint], 7, race ? 5 : 0, 'You'); follow(me); me.y = T.f(T.y, me.s);
  const names = ['Nino', 'Levan', 'Tamar', 'Giorgi', 'Ketevan'], cars = Object.keys(CARS), cols = Object.keys(PAINTS).filter(p => p !== opt.paint);
  rivals = race ? names.map((n, i) => Object.assign(newDriver(cars[(i + 1) % 3], PAINTS[cols[i % cols.length]], [21, 14, 88, 32, 5][i], i, n), { skill: .985 - i * .017, bias: (i % 3 - 1) * 1.1 })) : [];
  raceT = 0; fx.clear(); world.buns.forEach(b => b.t = 0); settle(0);
}
function settle(dt) { rivals.forEach(r => rival(r, dt)); posePlayer(dt); }
function posePlayer(dt) {
  const c = me; c.y = T.f(T.y, c.s); const pitch = Math.atan(T.f(T.slope, c.s)) * Math.cos(c.h - c.th);
  c.car.pose(c.x, c.y, c.z, c.h, pitch, clamp((c.yaw || 0) * (c.vf || 0) * .0014, -.07, .07), c.st, c.vf, dt); c.car.lights(world.now.night, c.inp?.brake > 0 || c.inp?.hand);
}
const ghostKey = () => `ghost.${opt.sky}`, bestKey = () => `best.${opt.sky}`;
function start() {
  sound.start(); field(); state = 'count'; count = 3.6; $('menu').hidden = $('card').hidden = true; $('hud').hidden = false; $('touch').hidden = !touch; document.body.classList.toggle('touch', touch); $('last').textContent = ''; $('msg').textContent = ''; $('pos').style.visibility = opt.mode === 'Race' ? '' : 'hidden'; me.rec = []; letGo(); document.activeElement?.blur();
  const g = opt.mode === 'Race' ? null : store.get(ghostKey()); if (g?.p?.length) { const car = makeCar(CARS[g.car] ? g.car : 'Mgeli', 0xffffff, 'G'); car.root.traverse(o => { if (o.isSprite) { o.visible = false; o.scale.setScalar(0); } else if (o.material) { o.material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false }); o.castShadow = false; } }); car.root.visible = false; scene.add(car.root); ghost = { car, p: g.p }; }
  say(touch ? 'Hold Front to drive' : 'Arrows drive, Space drifts, Shift is nitro'); popT = 4.5;
  camReady = false; resize();
}
function toMenu() { state = 'menu'; field(); $('menu').hidden = false; $('hud').hidden = $('touch').hidden = $('card').hidden = true; lights(0); drawMenu(); resize(); }
let back = 'race';
function card(title, body, btns) { $('ct').textContent = title; $('cb').innerHTML = body; $('cr').replaceChildren(...btns.map(([t, f]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; return b; })); $('card').hidden = false; $('cr').firstChild.focus({ preventScroll: true }); }
const HELP = touch ? '<dl><dt>Front</dt><dd>drive forward</dd><dt>Back</dt><dd>brake, then reverse</dd><dt>Drift</dt><dd>hold while steering; it fills the nitro</dd><dt>Nitro</dt><dd>extra speed</dd><dt>Khinkali</dt><dd>drive through one for a nitro refill</dd></dl>' : '<dl><dt>Arrows or WASD</dt><dd>drive</dd><dt>Space</dt><dd>drift; it fills the nitro</dd><dt>Shift or N</dt><dd>nitro</dd><dt>C</dt><dd>change camera</dd><dt>R</dt><dd>back to the road</dd><dt>M</dt><dd>sound on or off</dd><dt>F</dt><dd>full screen</dd><dt>P or Esc</dt><dd>pause</dd></dl>';
function pause() { back = state; state = 'pause'; letGo(); card('Paused', HELP + '<div class="row alt"><button id="snd"></button><button id="camb"></button><button id="rst">Reset car</button></div>', [['Continue', resume], ['Restart', start], ['Menu', toMenu]]);
  const label = () => { $('snd').textContent = `Sound: ${muted ? 'off' : 'on'}`; $('camb').textContent = `Camera: ${['near', 'far', 'bonnet'][view]}`; }; label();
  $('snd').onclick = () => { sound.mute(muted = !muted); label(); }; $('camb').onclick = () => { view = (view + 1) % 3; camera(.016); label(); }; $('rst').onclick = () => { if (back === 'race') rescue(); resume(); };
}
// full screen, where the browser offers it (iPhones do not)
const root = document.documentElement, fsOn = () => document.fullscreenElement || document.webkitFullscreenElement, askFs = root.requestFullscreen || root.webkitRequestFullscreen;
async function fullscreen() {
  try { if (fsOn()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else await askFs.call(root); } catch { say('Full screen is not available here'); }
}
document.querySelectorAll('[data-fs]').forEach(b => { b.hidden = !askFs || !(document.fullscreenEnabled || document.webkitFullscreenEnabled); b.onclick = () => { b.blur(); fullscreen(); }; });
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => document.querySelectorAll('[data-fs]').forEach(b => { b.setAttribute('aria-label', fsOn() ? 'Leave full screen' : 'Full screen'); b.querySelector('path').setAttribute('d', fsOn() ? 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5' : 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'); }));
function resume() { $('card').hidden = true; state = back; last = performance.now(); }
function rescue() { const o = T.pos(me.s, 0); Object.assign(me, { x: o.x, z: o.z, h: o.h, vx: 0, vz: 0, vf: 0, yaw: 0, drift: 0 }); follow(me); }
function lights(n) { world.lights.forEach((l, i) => l.material.color.set(n === 4 ? 0x35e06a : i < n ? 0xff2a1a : 0x331111)); }
let popT = 0; function say(t) { $('pop').textContent = t; $('pop').style.opacity = 1; popT = 1.5; }

function lapCheck(c) {
  const n = Math.floor(c.prog / L); if (n <= c.laps.length - 1 || c.done) return;
  if (n === 0 && !c.laps.length) { c.laps.push(raceT); if (c === me) me.rec = []; return; }     // crossed the start line
  if (n < c.laps.length) return;
  const t = raceT - c.laps[c.laps.length - 1]; c.laps.push(raceT); if (c === me) {
    const b = store.get(bestKey()), rec = b == null || t < b; if (rec) store.set(bestKey(), t);
    $('last').textContent = `Last ${fmt(t)}   Best ${fmt(rec ? t : b)}`; sound.beep(880, .4); say(rec ? `Best lap ${fmt(t)}` : `Lap ${fmt(t)}`);
    if (opt.mode !== 'Race') { if (rec || !store.get(ghostKey())) { store.set(ghostKey(), { car: opt.car, p: me.rec }); if (ghost) ghost.p = me.rec; } me.rec = []; }
  }
  if (opt.mode === 'Race' && c.laps.length > LAPS) { c.done = raceT; if (c === me) finish(); }
}
function finish() {
  state = 'over'; me.finishAt = clock; $('touch').hidden = true;
  const all = [me, ...rivals].map(c => ({ n: c.name, me: c === me, t: c.done ?? raceT + (L * LAPS - c.prog) / Math.max(38, c.prog / raceT) })).sort((a, b) => a.t - b.t), p = all.findIndex(a => a.me);
  const laps = me.laps.slice(1).map((t, i) => t - me.laps[i]); G.result = { place: p + 1, laps };
  setTimeout(() => { if (state === 'over') card(['You won the rally', 'Second place', 'Third place'][p] || `You finished ${p + 1}th`, `<table>${all.map((a, i) => `<tr${a.me ? ' class="me"' : ''}><td>${i + 1}<td>${a.n}<td>${fmt(a.t)}</tr>`).join('')}</table><p>Your laps: ${laps.map(fmt).join(', ')}</p>`, [['Race again', start], ['Menu', toMenu]]); }, 1600);
}

// ------------------------------------------------------------ simulation step
let recT = 0, tick3 = 9;
function step(dt) {
  clock += dt;
  if (state === 'count') {
    count -= dt; const n = Math.ceil(count); if (n !== tick3 && n <= 3 && n > 0) { tick3 = n; $('msg').textContent = n; sound.beep(); lights(4 - n); }
    if (count <= 0) { state = 'race'; tick3 = 9; $('msg').textContent = 'Go!'; lights(4); sound.beep(1040, .5); me.goT = 1; }
    me.inp = readInput(); me.vf = 0;
  } else if (state === 'race' || state === 'over') {
    raceT += dt; if (me.goT > 0 && (me.goT -= dt) <= 0) $('msg').textContent = '';
    me.inp = state === 'over' || G.auto ? autopilot(me) : readInput(); drive(me, me.inp, dt);
    me.tow = rivals.some(r => { const d = r.prog - me.prog; return d > 4 && d < 20 && Math.abs(r.lat - me.lat) < 1.6; });
    contacts(); lapCheck(me); rivals.forEach(lapCheck);
    if (opt.mode !== 'Race' && me.laps.length && (recT += dt) >= .1) { recT -= .1; me.rec.push(+me.x.toFixed(2), +me.z.toFixed(2), +me.h.toFixed(3)); }
    if (ghost && me.laps.length) { const u = (raceT - me.laps[me.laps.length - 1]) * 10, i = Math.floor(u) * 3, f = u % 1, g = ghost.p; ghost.car.root.visible = i + 5 < g.length && Math.hypot(g[i] - me.x, g[i + 1] - me.z) > 5; if (i + 5 < g.length) { const x = lerp(g[i], g[i + 3], f), z = lerp(g[i + 1], g[i + 4], f); ghost.i = T.project(x, z, ghost.i ?? 0).i; ghost.car.pose(x, T.y[ghost.i], z, g[i + 2] + wrapA(g[i + 5] - g[i + 2]) * f, 0, 0, 0, 30, dt); } else ghost.i = 0; }
    effects(dt);
  }
  rivals.forEach(r => rival(r, dt)); posePlayer(dt); animals(dt); fx.step(dt);
}
function effects(dt) {
  const c = me, s = Math.sin(c.h), k = Math.cos(c.h), sl = clamp((c.slip - 3.5) / 9, 0, 1) + (c.inp.brake && c.vf > 14 ? .35 : 0), hard = sl > .05 && c.vf > 7;
  for (const w of [0, 1]) { const q = w ? -1 : 1, zr = c.car.spec.wheel[1]; fx.skid(w, c.x + s * zr + k * q * .78, c.y + .035, c.z + k * zr - s * q * .78, c.h, hard && !c.verge ? Math.min(.62, sl * .75) : 0); }
  if (hard && Math.random() < sl * dt * 75) smoke(c, .34); if ((c.verge || world.now.snow) && c.vf > 9 && Math.random() < dt * 45) smoke(c, .3);
  if (c.boost) for (const q of [.5, -.5]) if (Math.random() < dt * 75) fx.emit(c.x - s * 2.15 + k * q, c.y + .3, c.z - k * 2.15 - s * q, c.vx - s * 7, .2, c.vz - k * 7, .11, .5, .1, .5, .75, 1, .95);
}

// ------------------------------------------------------------ camera
let camReady = false, cx = 0, cz = 0, ch = 0; const look = new THREE.Vector3();
function camera(dt) {
  shake = Math.max(0, shake - dt * 2.4); const c = me, jit = calm ? 0 : shake * .22 + (c.boost ? .018 : 0), portrait = innerHeight > innerWidth;
  if (state === 'menu') {
    const a = calm ? .75 : .85 + Math.sin(clock * .16) * .55, r = portrait ? Math.max(8.2, 6.2 / cam.aspect) : 6.7; cam.position.set(c.x + Math.sin(c.h + a) * r, c.y + 1.35, c.z + Math.cos(c.h + a) * r); look.set(c.x, c.y + .75, c.z); cam.fov = 42; cam.lookAt(look); cam.updateProjectionMatrix(); return;
  }
  if (state === 'over') { const a = (clock - me.finishAt) * .4 + 2.6; cam.position.set(c.x + Math.sin(c.h + a) * 8, c.y + 2.4, c.z + Math.cos(c.h + a) * 8); cam.fov = damp(cam.fov, 50, 3, dt); cam.lookAt(c.x, c.y + .8, c.z); cam.updateProjectionMatrix(); return; }
  const sp = Math.max(0, c.vf), dir = c.vf > 6 ? c.h + clamp(Math.atan2(c.vl, c.vf) * .55, -.5, .5) : c.h; if (!camReady) { ch = c.h; camReady = true; }
  ch += wrapA(dir - ch) * (1 - Math.exp(-(view === 2 ? 40 : 7.5) * dt)); const s = Math.sin(ch), k = Math.cos(ch), [d, h, ah] = [[5.7 + sp * .017, 2.15, 9], [9.2 + sp * .03, 3.7, 9], [-.35, 1.12, 20]][view], q = view === 2 ? c.h : ch, S = Math.sin(q), K = Math.cos(q);
  const intro = state === 'count' ? smooth(.6, 3.6, count) * (calm ? 0 : 1) : 0;
  const far = portrait && view < 2 ? d * 1.35 : d;
  cam.position.set(c.x - S * (far + intro * 7) + K * intro * 5 + (Math.random() - .5) * jit, c.y + h + intro * 3 + (Math.random() - .5) * jit, c.z - K * (far + intro * 7) - S * intro * 5 + (Math.random() - .5) * jit);
  const ty = T.f(T.y, c.s + ah); look.set(c.x + S * ah, lerp(c.y, ty, .75) + (view === 2 ? 1 : 1.0), c.z + K * ah); cam.lookAt(look);
  c.car.chassis.visible = view !== 2; c.car.wheels.forEach(w => w.visible = view !== 2); const base = portrait ? 72 : 58; cam.fov = damp(cam.fov, base + sp * .2 + (c.boost ? 9 : 0), 5, dt); cam.updateProjectionMatrix();
}

// ------------------------------------------------------------ interface
const mapC = $('map').getContext('2d'); let bx;
function drawMap() {
  if (!bx) { const a = Math.min(...T.x), b = Math.max(...T.x), c = Math.min(...T.z), d = Math.max(...T.z), k = 264 / Math.max(b - a, d - c); bx = (x, z) => [150 + (x - (a + b) / 2) * k, 150 + (z - (c + d) / 2) * k]; bx.p = new Path2D(); for (let i = 0; i < T.N; i += 4) bx.p.lineTo(...bx(T.x[i], T.z[i])); bx.p.closePath(); }
  const g = mapC; g.clearRect(0, 0, 300, 300); g.lineJoin = 'round'; g.strokeStyle = '#000a'; g.lineWidth = 15; g.stroke(bx.p); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke(bx.p);
  const [sx, sy] = bx(T.x[0], T.z[0]); g.fillStyle = '#16191c'; g.fillRect(sx - 3, sy - 11, 6, 22);
  const dot = (c, f, r) => { const [x, y] = bx(c.x, c.z); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = 3; g.strokeStyle = '#16191c'; g.stroke(); };
  rivals.forEach(r => dot(r, '#' + r.car.paint.color.getHexString(), 8)); dot(me, '#cf2027', 12); const [x, y] = bx(me.x, me.z); g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = '#fff'; g.fill();
}
let rpm = 900, gear = 1, hudT = 0;
const text = (id, v) => { const e = $(id); if (e.textContent !== String(v)) e.textContent = v; };
function hud(dt) {
  const v = Math.abs(me.vf), tops = [0, 13, 22, 32, 43, 55, 90], on = state === 'race' || state === 'over' || state === 'count';
  if (v > tops[gear] && gear < 6) gear++; else if (gear > 1 && v < tops[gear - 1] * .9) gear--;
  const idle = state === 'count' && me.inp?.gas ? 5200 + Math.sin(clock * 30) * 300 : 950, target = v < 1 ? idle : 2300 + 5200 * clamp((v - tops[gear - 1] * .7) / ((gear === 6 ? 72 : tops[gear]) - tops[gear - 1] * .7), 0, 1.05);
  rpm = damp(rpm, target, 12, dt); sound.engine(rpm, me.inp?.gas || 0, v, me.verge ? 0 : (me.slip - 3) / 9, me.boost, on);
  if (popT > 0 && (popT -= dt) <= 0) $('pop').style.opacity = 0;
  if ((hudT += dt) < .05 || !on) return; hudT = 0;
  if (state !== 'over') { order = [me, ...rivals].sort((a, b) => (a.done ?? 1e9) - (b.done ?? 1e9) || b.prog - a.prog); }
  $('pos').innerHTML = `<b>${order.indexOf(me) + 1}</b><span>of ${order.length}</span>`;
  const lap = Math.max(1, me.laps.length); text('lapn', opt.mode === 'Race' ? `Lap ${Math.min(lap, LAPS)} of ${LAPS}` : `Lap ${lap}`); text('time', fmt(me.done ?? (opt.mode === 'Race' ? raceT : me.laps.length ? raceT - me.laps[me.laps.length - 1] : 0)));
  const wrong = state === 'race' && me.vf > 6 && Math.cos(me.h - me.th) < -.3; if (wrong) text('msg', 'Turn around'); else if (!(me.goT > 0) && state === 'race') text('msg', '');
  text('kmh', Math.round(v * 3.6)); text('gear', me.vf < -1 ? 'R' : gear); $('rev').style.strokeDasharray = `${clamp(rpm / 78, 0, 100)} 200`; $('rev').style.stroke = rpm > 6900 ? '#ff4a3d' : '#fff'; $('nos').style.strokeDasharray = `${me.nos * 100} 200`; drawMap();
}
function pick(id, names, key, after) {
  $(id).replaceChildren(...names.map(n => { const b = document.createElement('button'); b.type = 'button'; b.id = `${id}-${n.replace(' ', '-')}`; if (id === 'paints') { b.style.setProperty('--c', '#' + PAINTS[n].toString(16).padStart(6, '0')); b.setAttribute('aria-label', n); } else b.textContent = n; b.onclick = () => { opt[key] = n; store.set('options', opt); after(); drawMenu(); }; return b; }));
}
function drawMenu() {
  for (const [id, k] of [['cars', 'car'], ['paints', 'paint'], ['skies', 'sky'], ['modes', 'mode']]) for (const b of $(id).children) b.setAttribute('aria-pressed', b.id === `${id}-${opt[k].replace(' ', '-')}`);
  const c = CARS[opt.car]; $('note').textContent = c.note; $('bars').innerHTML = ['Top speed', 'Pull', 'Grip'].map((n, i) => `<span>${n}</span><i style="--w:${c.bars[i]}%"></i>`).join('');
  const b = store.get(bestKey()); $('best').textContent = (opt.mode === 'Race' ? 'Five rivals, three laps.' : 'Just you and the ghost of your best lap.') + (b ? ` Best lap here: ${fmt(b)}.` : ''); $('go').textContent = opt.mode === 'Race' ? 'Start race' : 'Start time trial';
}
function sky() { world.setSky(opt.sky, renderer); scene.environment = world.envTex; scene.environmentIntensity = 1; spot.intensity = world.now.night ? 900 : 0; }

// ------------------------------------------------------------ main loop
let ratio = Math.min(devicePixelRatio || 1, 1.75), slowT = 0, frames = 0;
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h;
  // keep the car in the part of the screen the menu leaves free
  if (state === 'menu') { const m = $('menu').getBoundingClientRect(); if (m.width >= w - 1) cam.setViewOffset(w, h, 0, m.height / 2, w, h); else cam.setViewOffset(w, h, -m.width / 2, 0, w, h); } else cam.clearViewOffset();
  cam.updateProjectionMatrix(); fx.size(h * ratio * .9);
}
let last = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; if (G.hold) return;
  if (state !== 'pause') { acc = Math.min(acc + dt, .1); while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; } }
  render(state === 'pause' ? 0 : dt);
  // lower the resolution if this machine cannot keep up
  slowT += dt; if (++frames === 60) { if (slowT > 60 / 38 && ratio > .7 && document.visibilityState === 'visible') { ratio = Math.max(.7, ratio * .82); resize(); } slowT = frames = 0; }
}
function render(dt) {
  if (dt) camera(dt); hud(dt); world.tick(clock, cam);
  const d = world.sky.dir.value, u = 150 / 2048, f = me, ox = Math.round((f.x + Math.sin(f.h) * 32) / u / 8) * u * 8, oz = Math.round((f.z + Math.cos(f.h) * 32) / u / 8) * u * 8; world.sun.target.position.set(ox, f.y, oz); world.sun.position.set(ox + d.x * 260, f.y + d.y * 260, oz + d.z * 260); world.sun.target.updateMatrixWorld();
  spot.position.set(f.x + Math.sin(f.h) * 1.8, f.y + 1, f.z + Math.cos(f.h) * 1.8); spot.target.position.set(f.x + Math.sin(f.h) * 24, f.y + .2, f.z + Math.cos(f.h) * 24); spot.target.updateMatrixWorld();
  renderer.render(scene, cam);
}
Object.assign(G, { step, render, start, toMenu, say, set(o) { Object.assign(opt, o); sky(); field(); drawMenu(); }, info: () => renderer.info.render });

function boot() {
  try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { $('load').querySelector('p').textContent = 'This game needs WebGL, which this browser has turned off.'; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(50, 1, .15, 6000); makeWorld(scene); fx.init();
  spot = new THREE.SpotLight(0xffecc4, 0, 130, .52, .6, 1.5); scene.add(spot, spot.target);
  sky(); field();
  pick('cars', Object.keys(CARS), 'car', field); pick('paints', Object.keys(PAINTS), 'paint', field); pick('skies', Object.keys(SKIES), 'sky', sky); pick('modes', Object.keys(MODES), 'mode', field);
  $('go').onclick = start; $('pauseb').onclick = () => (state === 'race' || state === 'count') && pause(); drawMenu(); $('menu').hidden = false; addEventListener('resize', resize); resize(); render(.016); G.ready = true;
  $('load').classList.add('off'); requestAnimationFrame(frame);
}
// signs are painted on canvases, so give the lettering a moment to arrive
const fonts = document.fonts?.load('italic 800 90px "Barlow Condensed"') ?? Promise.resolve();
Promise.race([fonts, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(() => setTimeout(boot, 30));
}
