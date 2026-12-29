/* One match: players, bots, weapons, damage and score. No rendering: it reports what happened through events. */
var MATCH = (() => {
  const { CATS, SKINS } = CATALOG, RAD = Math.PI / 180;
  const MODES = [
    { id: 'team', name: 'Team match', goal: 40, time: 300, text: 'Four against four. First team to 40 takedowns.' },
    { id: 'ffa', name: 'Free for all', goal: 20, time: 300, text: 'Everyone for themselves. First to 20 takedowns.' },
    { id: 'gun', name: 'Gun game', goal: 15, time: 420, text: 'Every takedown hands you the next weapon. The last one is a knife.' }
  ];
  /* react: seconds before a bot answers. err: how far off it aims at first, settle: how fast that shrinks, miss: what stays. pay: coin factor. */
  const LEVELS = [
    { id: 'easy', name: 'Easy', react: 0.75, err: 7, settle: 1.6, miss: 2.6, turn: 5, dmg: 0.45, head: 0.03, pay: 1 },
    { id: 'normal', name: 'Normal', react: 0.42, err: 5, settle: 2.6, miss: 1.5, turn: 8, dmg: 0.7, head: 0.12, pay: 1.5 },
    { id: 'hard', name: 'Hard', react: 0.22, err: 3, settle: 4.5, miss: 0.75, turn: 13, dmg: 1, head: 0.25, pay: 2 }
  ];
  const NAMES = ['Dato', 'Nika', 'Levan', 'Zura', 'Tamar', 'Irakli', 'Nino', 'Beka', 'Saba', 'Eka', 'Vato', 'Luka', 'Ana', 'Giga', 'Mari', 'Temo', 'Lasha', 'Keti'];
  const COLORS = { team: ['#3f74e8', '#e5483d'], solo: ['#3f74e8', '#e5483d', '#f2b01e', '#1fa58f', '#b05ce0', '#f07a2a', '#e45a9c', '#5b6b7d'] };
  const PAY = { kill: 10, head: 5, win: 150, place: [120, 60, 30] };
  const STAND = 1.75, DUCK = 1.2, WAIT = 3.2;

  const create = ({ map, mode = 'team', level = 1, loadout = {}, random = Math.random, name = 'You', bots = 7, watch = false }) => {
    const world = createWorld(map), M = MODES.find(m => m.id === mode), L = LEVELS[level], teams = mode === 'team', events = [], shots = [], clouds = [], mines = [];
    const rnd = (a = 1, b) => b == null ? random() * a : a + random() * (b - a), pick = l => l[Math.floor(random() * l.length)];
    const say = (e, o) => events.push({ e, ...o });
    let time = 0, over = null, serial = 1;

    /* ---------- weapons ---------- */
    const arm = item => { const a = ARSENAL.of(item.s); return { item, a, ammo: a.mag || 0 }; };
    const someSkin = cats => { const c = pick(cats), r = random(); return { s: CATALOG.draw(c, r < 0.35 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : r < 0.92 ? 3 : r < 0.98 ? 4 : 5, random).id, w: +rnd().toFixed(3), p: Math.floor(rnd(1000)) }; };
    const bySlot = s => CATS.filter(c => ARSENAL.list[c.index].slot === s);
    const PRIM = bySlot('primary'), SIDE = bySlot('sidearm'), BLADE = bySlot('melee');
    const ladder = mode === 'gun' ? (() => { const l = [], add = (a, n) => { const q = [...a]; while (n-- > 0) l.push(someSkin([q.splice(Math.floor(rnd(q.length)), 1)[0]])); }; const of = t => CATS.filter(c => ARSENAL.list[c.index].type === t); add(of('smg'), 2); add(of('rifle'), 3); add(of('shotgun'), 2); add(of('heavy'), 2); add(of('sniper'), 2); add(of('pistol'), 2); add(of('blade'), 1); add(of('knife'), 1); return l; })() : null;

    /* Bots draw from a fixed rack, so every weapon of the match can be made ready before it starts. */
    const rack = ladder ? [] : Array.from({ length: 11 }, () => someSkin(PRIM)), belt = ladder ? [] : Array.from({ length: 5 }, () => someSkin(SIDE)), sheath = ladder ? [] : Array.from({ length: 2 }, () => someSkin(BLADE));

    /* ---------- players ---------- */
    const names = [...NAMES].sort(() => random() - 0.5);
    const ps = Array.from({ length: bots + 1 }, (_, i) => {
      const human = i === 0 && !watch, team = teams ? i % 2 : i;
      return { id: i, human, name: human ? name : names[i], team, color: teams ? COLORS.team[team] : COLORS.solo[i % 8], x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.34, h: STAND, ground: true, yaw: 0, pitch: 0, hp: 0, dead: true, back: 0, kills: 0, deaths: 0, heads: 0, streak: 0, step: 0, stage: 0, coins: 0, shotsFired: 0, shotsHit: 0, used: {}, guns: [], cur: 0, ads: 0, bloom: 0, px: 0, py: 0, hurtAt: -9, seenBy: 0, in: {} };
    });
    const me = watch ? null : ps[0];
    const foes = p => ps.filter(q => q !== p && !q.dead && q.team !== p.team), ally = (p, q) => q.team === p.team;
    const gun = p => p.guns[p.cur], eye = p => p.y + p.h - 0.15;
    const kit = p => {
      if (ladder) return [arm(ladder[Math.min(p.stage, ladder.length - 1)])];
      const l = p.human ? loadout : {}, get = s => arm(l[s] || ARSENAL.LOAN[s]);
      if (p.human) return [get('primary'), get('sidearm'), get('melee')];
      return [arm(pick(rnd() < 0.06 ? sheath : rack)), arm(pick(belt))];
    };
    const gearOf = p => ladder ? null : p.human ? ARSENAL.of((loadout.gear || ARSENAL.LOAN.gear).s) : { use: rnd() < 0.5 ? 'frag' : null, cool: 18 };

    const birth = p => {
      const l = map.spawns.filter(s => !teams || s.team === p.team).concat(teams ? [] : map.spots.map(([x, y, z]) => ({ x, y, z }))), f = foes(p);
      let best = l[0], q = -Infinity;
      for (const s of l) { let v = rnd(6), n = 99; for (const e of f) { const d = Math.hypot(e.x - s.x, e.z - s.z); n = Math.min(n, d); if (d < 26 && world.clear(s.x, s.y + 1.5, s.z, e.x, e.y + 1.5, e.z)) v -= 14; } v += Math.min(n, 24); for (const e of ps) if (!e.dead && Math.hypot(e.x - s.x, e.z - s.z) < 1.2) v -= 60; if (v > q) { q = v; best = s; } }
      Object.assign(p, { x: best.x, y: best.y, z: best.z, vx: 0, vy: 0, vz: 0, h: STAND, ground: true, hp: 100, dead: false, safe: time + 1.2, guns: kit(p), cur: 0, last: 0, cool: 0, swap: 0.35, load: 0, ads: 0, bloom: 0, px: 0, py: 0, streak: 0, lift: 0, spin: 0, burst: 0, hold: false, flash: 0, shieldT: 0, mark: 0, swing: null, lit: 0 });
      p.gear = p.gear && p.human ? p.gear : gearOf(p); p.gearT = p.human ? Math.min(p.gearT || 0, 4) : rnd(5, 15);
      p.yaw = Math.atan2(best.x, best.z); p.pitch = 0; p.ai = p.human ? null : { think: rnd(0.2), path: null, i: 0, foe: null, seen: 0, ex: 0, ey: 0, side: 1, sideT: 0, burst: 0, goal: 0, last: null, stuck: 0, sx: p.x, sz: p.z, click: 0, head: false };
      say('spawn', { p });
    };

    /* ---------- damage ---------- */
    const pay = (p, n) => { p.coins += n; };
    const kill = (p, by, w, head, dir) => {
      p.dead = true; p.back = WAIT; p.deaths++; p.hp = 0; p.streak = 0;
      if (by && by !== p) {
        by.kills++; by.streak++; if (head) by.heads++; pay(by, PAY.kill + (head ? PAY.head : 0));
        by.multi = time - (by.lastKill ?? -9) < 4 ? (by.multi || 1) + 1 : 1; by.lastKill = time;
        const g = w && w.item; if (g && g.i) by.used[g.i] = (by.used[g.i] || 0) + 1;
        if (ladder && w === gun(by)) { by.stage++; if (by.stage < ladder.length) { by.guns = [arm(ladder[by.stage])]; by.cur = 0; by.swap = 0.35; by.load = 0; say('stage', { p: by }); } }
      } else if (by === p && !ladder) p.kills = Math.max(0, p.kills - 1);
      p.killer = by; p.killedWith = w; say('kill', { p, by, w, head, dir });
      check();
    };
    const hurt = (p, n, by, w, o = {}) => {
      if (p.dead || over || (by && by !== p && ally(p, by)) || time < p.safe) return false;
      if (p.shieldT > 0 && o.from) { const a = Math.atan2(-(o.from[0] - p.x), -(o.from[1] - p.z)), d = Math.abs(Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw))); if (d < 1.1) { say('block', { p }); return false; } }
      if (o.head && p.gear && p.gear.model === 'helmet') { n /= w.a.head || 1; }
      if (by && !by.human && p.human) n *= L.dmg;
      p.hp -= n; p.hurtAt = time; say('hurt', { p, by, n, head: !!o.head, from: o.from, dead: p.hp <= 0 });
      if (p.ai && by && by !== p && !p.ai.foe) { p.ai.last = [by.x, by.y, by.z]; p.ai.goal = 0; p.ai.look = time + 1.2; }
      if (p.hp <= 0) kill(p, by, w, !!o.head, o.dir);
      return true;
    };
    const blast = (x, y, z, size, dmg, by, w) => {
      say('blast', { x, y, z, size });
      for (const q of ps) { if (q.dead) continue; const d = Math.hypot(q.x - x, q.y + 0.9 - y, q.z - z); if (d > size) continue; if (!world.clear(x, y + 0.1, z, q.x, q.y + 1, q.z) && !world.clear(x, y + 0.1, z, q.x, q.y + 1.6, q.z)) continue; const k = 1 - d / size * 0.75; const l = Math.max(0.3, d); q.vx += (q.x - x) / l * 5 * k; q.vz += (q.z - z) / l * 5 * k; if (q.ground) { q.vy = 3.5 * k; q.ground = false; } hurt(q, dmg * k * (q === by ? 0.4 : 1), by, w, { from: [x, z], dir: [(q.x - x) / l, 0.6, (q.z - z) / l] }); }
    };

    /* Where does a unit ray meet a player? Head first, then body. */
    const box = { t: 0, head: false };
    const touch = (q, x, y, z, dx, dy, dz, fat = 0) => {
      const hy = q.y + q.h - 0.18, r = 0.21 + fat, ox = x - q.x, oy = y - hy, oz = z - q.z, b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - r * r, h = b * b - c; let t = Infinity, head = false;
      if (h > 0) { const k = -b - Math.sqrt(h); if (k > 0) { t = k; head = true; } }
      const R = 0.31 + fat, A = dx * dx + dz * dz, H = ox * dx + oz * dz, C = ox * ox + oz * oz - R * R, D = H * H - A * C;
      if (A > 1e-6 && D > 0) { const k = (-H - Math.sqrt(D)) / A, yy = y + dy * k - q.y; if (k > 0 && k < t && yy > -fat && yy < q.h - 0.36 + fat) { t = k; head = false; } }
      if (t === Infinity) return null; box.t = t; box.head = head; return box;
    };
    const fogged = (ax, ay, az, bx, by, bz) => clouds.some(c => { const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz || 1, t = Math.min(1, Math.max(0, ((c.x - ax) * dx + (c.y - ay) * dy + (c.z - az) * dz) / l)); return Math.hypot(ax + dx * t - c.x, ay + dy * t - c.y, az + dz * t - c.z) < c.r * 0.85; });
    const aimDir = (p, spread = 0) => { const a = Math.sqrt(random()) * spread * RAD, b = random() * 6.283, yaw = p.yaw + p.py + Math.cos(b) * a, pit = p.pitch + p.px + Math.sin(b) * a, c = Math.cos(pit); return [-Math.sin(yaw) * c, Math.sin(pit), -Math.cos(yaw) * c]; };
    const spreadOf = (p, a) => ((a.hip || 0) + ((a.ads || 0) - (a.hip || 0)) * p.ads) * (p.h < 1.5 ? 0.75 : 1) * (p.ground ? 1 : 2.2) * (1 + Math.min(1, Math.hypot(p.vx, p.vz) / 6) * 0.6 * (1 - p.ads * 0.6)) + p.bloom * (1 - p.ads * 0.55);

    const bullet = (p, g, d) => {
      const a = g.a, x = p.x, y = eye(p), z = p.z, w = world.ray(x, y, z, ...d, 160), wall = w ? { t: w.t, nx: w.nx, ny: w.ny, nz: w.nz, c: w.box.tint || w.box.c } : null, end = wall ? wall.t : 160, got = [];
      for (const q of ps) { if (q === p || q.dead || ally(p, q)) continue; const h = touch(q, x, y, z, ...d); if (h && h.t < end) got.push([h.t, q, h.head]); }
      got.sort((m, n) => m[0] - n[0]); const use = a.pierce ? got : got.slice(0, 1);
      for (const [t, q, head] of use) { const f = t <= a.near ? 1 : t >= a.far ? a.low : 1 + (a.low - 1) * (t - a.near) / (a.far - a.near); hurt(q, a.dmg * f * (head ? a.head : 1), p, g, { head, from: [x, z], dir: d }); say('hit', { p, q, head, x: x + d[0] * t, y: y + d[1] * t, z: z + d[2] * t, d }); }
      const stop = use.length && !a.pierce ? use[0][0] : end;
      if (!use.length && wall) say('wall', { x: x + d[0] * end, y: y + d[1] * end, z: z + d[2] * end, nx: wall.nx, ny: wall.ny, nz: wall.nz, c: wall.c, p });
      say('trace', { p, x: x + d[0] * stop, y: y + d[1] * stop, z: z + d[2] * stop, beam: a.beam }); return use.length;
    };
    const launch = (p, g, d, o = {}) => { const a = g.a || {}; shots.push({ id: serial++, type: o.type || a.shot, p, g, x: p.x + d[0] * 0.5, y: eye(p) - 0.06 + d[1] * 0.5, z: p.z + d[2] * 0.5, vx: d[0] * (o.speed || a.speed), vy: d[1] * (o.speed || a.speed) + (o.lob || 0), vz: d[2] * (o.speed || a.speed), fall: o.fall ?? a.fall, life: o.life || 4, size: o.size || a.size || 0, blast: o.blast || a.blast || 0, dmg: o.dmg ?? a.dmg ?? 0, bounce: o.bounce || 0, head: a.head || 1, spin: 0 }); };
    const melee = (p, g) => {
      const a = g.a, d = aimDir(p), got = []; for (const q of foes(p)) { const x = q.x - p.x, z = q.z - p.z, y = q.y + q.h * 0.6 - eye(p), l = Math.hypot(x, y, z), f = (x * d[0] + y * d[1] + z * d[2]) / (l || 1); if (l < a.reach + 0.35 && (l < 0.8 || f > Math.cos(a.arc * RAD)) && world.clear(p.x, eye(p), p.z, q.x, q.y + 1.2, q.z)) got.push([l, q]); }
      got.sort((m, n) => m[0] - n[0]); for (const [, q] of got.slice(0, a.arc > 80 ? 3 : 1)) { const behind = Math.cos(q.yaw - p.yaw) > 0.45 ? a.back : 1; if (hurt(q, a.dmg * behind, p, g, { from: [p.x, p.z], dir: d })) say('hit', { p, q, head: behind > 1.4, x: q.x, y: q.y + 1.2, z: q.z, d, blade: true }); }
      if (!got.length) { const w = world.ray(p.x, eye(p), p.z, ...d, a.reach); if (w) say('wall', { x: p.x + d[0] * w.t, y: eye(p) + d[1] * w.t, z: p.z + d[2] * w.t, nx: w.nx, ny: w.ny, nz: w.nz, c: w.box.tint || w.box.c, p, blade: true }); }
    };

    const reload = p => { const g = gun(p); if (!g || !g.a.mag || p.load > 0 || p.swap > 0 || g.ammo >= g.a.mag) return; p.load = g.a.reload; p.burst = 0; say('reload', { p, g }); };
    const change = (p, i) => { if (i === p.cur || !p.guns[i]) return; p.last = p.cur; p.cur = i; p.swap = 0.34; p.load = 0; p.ads = 0; p.burst = 0; p.spin = 0; p.swing = null; say('swap', { p, g: gun(p) }); };
    const shoot = (p, g) => {
      const a = g.a; p.cool = 60 / a.rpm; p.shotsFired++; p.lit = time; if (p.safe > time) p.safe = time;
      say('fire', { p, g, a });
      if (a.act === 'melee') { p.swing = { t: a.wind || 0.001, g }; return; }
      g.ammo--;
      if (a.act === 'flame') { const d = aimDir(p); for (const q of foes(p)) { const x = q.x - p.x, y = q.y + 1 - eye(p), z = q.z - p.z, l = Math.hypot(x, y, z); if (l < a.reach && (x * d[0] + y * d[1] + z * d[2]) / l > Math.cos((a.arc + 14 / Math.max(1, l)) * RAD) && world.clear(p.x, eye(p), p.z, q.x, q.y + 1, q.z)) { hurt(q, a.dmg, p, g, { from: [p.x, p.z], dir: d }); say('hit', { p, q, head: false, x: q.x, y: q.y + 1, z: q.z, d, fire: true }); } } }
      else { const s = spreadOf(p, a); let hit = 0; if (a.act === 'shot') launch(p, g, aimDir(p, s)); else for (let i = 0; i < (a.pellets || 1); i++) hit += bullet(p, g, aimDir(p, s)); if (hit) p.shotsHit++; }
      const k = a.kick * RAD * (p.h < 1.5 ? 0.75 : 1) * (1 - p.ads * 0.25); p.px += k; p.py += (random() - 0.5) * k * 0.7; p.bloom = Math.min(3.2, p.bloom + (a.auto || a.burst ? 0.16 : 0.5));
    };

    const useGear = p => {
      const g = p.gear; if (!g || !g.use || p.gearT > 0 || p.dead) return; const d = aimDir(p); let ok = true;
      const w = p.human ? { a: g, item: loadout.gear || ARSENAL.LOAN.gear } : { a: g, item: ARSENAL.LOAN.gear };
      if (g.use === 'frag') launch(p, w, d, { type: 'frag', speed: 17, lob: 3, fall: 14, life: 1.6, bounce: 0.45, blast: 115, size: 5.4, dmg: 0 });
      else if (g.use === 'smoke') launch(p, w, d, { type: 'smoke', speed: 16, lob: 3, fall: 14, life: 1.1, bounce: 0.35 });
      else if (g.use === 'charge') mines.push({ id: serial++, p, w, x: p.x, y: p.y, z: p.z, arm: time + 0.8 });
      else if (g.use === 'heal') { if (p.hp >= 99) ok = false; else p.hp = 100; }
      else if (g.use === 'shield') p.shieldT = 5;
      else if (g.use === 'flash') for (const q of foes(p)) { const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z); if (l < 22 && (x * d[0] + z * d[2]) / l > 0.75 && world.clear(p.x, eye(p), p.z, q.x, q.y + 1.5, q.z)) { q.flash = 3; if (q.ai) q.ai.foe = null; } }
      else if (g.use === 'scan') for (const q of foes(p)) q.mark = 6;
      else if (g.use === 'spot') { let n = 0; for (const q of foes(p)) { const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z); if ((x * d[0] + z * d[2]) / l > 0.6 && world.clear(p.x, eye(p), p.z, q.x, q.y + 1.5, q.z)) { q.mark = 8; n++; } } ok = n > 0; }
      if (ok) { p.gearT = g.cool; p.lit = time; say('gear', { p, use: g.use, w }); } else say('nogear', { p, use: g.use });
    };

    /* ---------- one player, one tick ---------- */
    const act = (p, dt) => {
      const i = p.in, g = gun(p), a = g.a;
      for (const k of ['cool', 'swap', 'gearT', 'flash', 'shieldT', 'mark']) if (p[k] > 0) p[k] -= dt;
      const calm = Math.exp(-dt * 7); p.px *= calm; p.py *= calm; p.bloom *= Math.exp(-dt * 5);
      const mask = p.gear && p.gear.model === 'gasmask'; if (p.hp < 100 && time - p.hurtAt > (mask ? 2.5 : 5)) p.hp = Math.min(100, p.hp + dt * (mask ? 44 : 22));

      if (i.pick != null) { change(p, i.pick); i.pick = null; }
      if (i.next) { const n = p.guns.length; change(p, (p.cur + i.next + n) % n); i.next = 0; }
      if (i.last) { change(p, p.last); i.last = false; }
      if (i.reload) { reload(p); i.reload = false; }
      if (i.gear) { useGear(p); i.gear = false; }
      if (p.load > 0 && (p.load -= dt) <= 0) { g.ammo = a.mag; p.load = 0; say('loaded', { p }); }

      const canAim = a.act !== 'melee' && a.act !== 'flame' && p.swap <= 0 && p.load <= 0, want = i.aim && canAim ? 1 : 0; p.ads += Math.sign(want - p.ads) * Math.min(Math.abs(want - p.ads), dt / (a.scope ? 0.22 : 0.15));
      const low = i.crouch ? DUCK : STAND; if (low < p.h) p.h = Math.max(low, p.h - dt * 5); else if (low > p.h) { const h = Math.min(low, p.h + dt * 5); if (!world.at(p.x, p.y + 0.02, p.z, p.r - 0.01, h)) p.h = h; }

      /* legs */
      const m = Math.hypot(i.mx || 0, i.mz || 0), k = m > 1 ? 1 / m : 1, mx = (i.mx || 0) * k, mz = (i.mz || 0) * k, run = i.run && mz > 0.5 && p.ads < 0.1 && !i.fire && p.h > 1.6; p.run = run && m > 0;
      const v = 5.4 * a.move * (run ? 1.32 : 1) * (p.h < 1.5 ? 0.5 : 1) * (1 - p.ads * 0.4) * (p.flash > 0 && !p.human ? 0.5 : 1), s = Math.sin(p.yaw), c = Math.cos(p.yaw), tx = (mx * c - mz * s) * v, tz = (-mx * s - mz * c) * v, q = 1 - Math.exp(-dt * (p.ground ? 13 : 2.6));
      p.vx += (tx - p.vx) * q; p.vz += (tz - p.vz) * q;
      if (i.jump && p.ground) { p.vy = 6.1; p.ground = false; say('jump', { p }); } i.jump = false;
      const ox = p.x, oz = p.z, air = !p.ground; world.move(p, dt); if (air && p.ground) say('land', { p, v: p.landed || 0 });
      if (p.ground) { p.step += Math.hypot(p.x - ox, p.z - oz); if (p.step > (run ? 2.5 : 2)) { p.step = 0; if (p.h > 1.5) say('step', { p }); } }

      /* trigger */
      if (p.swing && (p.swing.t -= dt) <= 0) { const w = p.swing.g; p.swing = null; if (w === g) melee(p, w); }
      if (a.spin) p.spin = Math.min(1, Math.max(0, p.spin + (i.fire && g.ammo > 0 && p.load <= 0 ? dt : -dt) / a.spin));
      const ready = p.cool <= 0 && p.swap <= 0 && p.load <= 0;
      if (p.burst > 0 && ready) { if (g.ammo > 0) { shoot(p, g); if (--p.burst === 0) p.cool = a.gap; } else p.burst = 0; }
      else if (i.fire && ready) {
        if (a.mag && g.ammo <= 0) { if (!p.hold || p.human) { if (!p.hold) say('dry', { p }); reload(p); } }
        else if ((a.auto || !p.hold || a.act === 'melee') && !(a.spin && p.spin < 1)) { if (a.burst) { p.burst = a.burst - 1; shoot(p, g); } else { shoot(p, g); if (p.cool > dt) p.cool += 0; } }
      }
      if (a.mag && g.ammo <= 0 && p.load <= 0 && p.cool <= 0 && p.swap <= 0 && !p.dead) reload(p);
      p.hold = !!i.fire;
    };

    /* ---------- bots ---------- */
    const sees = (p, q) => { const y = eye(p); return (world.clear(p.x, y, p.z, q.x, q.y + q.h - 0.2, q.z) || world.clear(p.x, y, p.z, q.x, q.y + 0.9, q.z)) && !fogged(p.x, y, p.z, q.x, q.y + 1.2, q.z); };
    const angle = d => Math.atan2(Math.sin(d), Math.cos(d));
    const think = (p, dt) => {
      const o = p.ai, i = p.in, g = gun(p), a = g.a, melees = a.act === 'melee', range = melees ? 1 : a.act === 'flame' ? 5 : a.type === 'shotgun' ? 6 : a.type === 'sniper' ? 22 : a.type === 'smg' || a.type === 'pistol' ? 10 : 15;
      i.jump = false; i.fire = false; i.aim = false; i.crouch = false; i.run = false;
      if ((o.think -= dt) <= 0) {
        o.think = 0.1 + rnd(0.08);
        if (p.flash <= 0) {
          let best = null, s = Infinity;
          for (const q of foes(p)) { const d = Math.hypot(q.x - p.x, q.z - p.z), t = Math.abs(angle(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - p.yaw)); if (q !== o.foe && t > 1.15 && d > 4 && !(time - q.lit < 0.5 && d < 18 && !(gun(q).a.quiet))) continue; if (!sees(p, q)) continue; const v = d - (q === o.foe ? 6 : 0) + (q.hp < 40 ? -3 : 0); if (v < s) { s = v; best = q; } }
          if (best) { if (best !== o.foe) { o.foe = best; o.since = time; const e = L.err * RAD * (0.6 + rnd(0.8)), t = rnd(6.283); o.ex = Math.cos(t) * e; o.ey = Math.sin(t) * e * 0.6; o.head = rnd() < L.head; } o.seen = time; o.last = [best.x, best.y, best.z]; }
          else if (o.foe && (time - o.seen > 0.7 || o.foe.dead)) { o.foe = null; o.goal = 0; }
        }
        /* noises */
        if (!o.foe && !o.last) for (const q of foes(p)) if (time - q.lit < 0.3 && !gun(q).a.quiet && Math.hypot(q.x - p.x, q.z - p.z) < 26 && rnd() < 0.25) { o.last = [q.x, q.y, q.z]; o.goal = 0; }
      }
      const f = o.foe && !o.foe.dead ? o.foe : null; let yaw = p.yaw, pitch = 0;
      if (f) {
        const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz), sp = a.act === 'shot' ? a.speed : 0, lead = sp ? d / sp * 0.85 : 0, ty = o.head ? f.y + f.h - 0.18 : a.blast ? f.y + 0.4 : f.y + f.h * 0.58;
        const ax = dx + f.vx * lead, az = dz + f.vz * lead, k = Math.exp(-dt * L.settle), m = L.miss * RAD; o.wob = (o.wob || rnd(9)) + dt; const wx = Math.sin(o.wob * 1.7) * m, wy = Math.cos(o.wob * 2.3) * m * 0.5; o.ex = wx + (o.ex - wx) * k; o.ey = wy + (o.ey - wy) * k;
        yaw = Math.atan2(-ax, -az) + o.ex; pitch = Math.atan2(ty - eye(p), d) + o.ey + (sp ? a.fall * d / (2 * sp * sp) : 0);
        const late = time - o.since > L.react, off = Math.abs(angle(Math.atan2(-ax, -az) - p.yaw)), wide = Math.atan2(0.55, d) + (melees ? 0.5 : 0.05 + (a.pellets ? 0.05 : 0)) + L.miss * RAD * 0.6;
        /* feet: keep the distance that suits the weapon, and don't stand still */
        if ((o.sideT -= dt) <= 0) { o.sideT = 0.5 + rnd(1.1); o.side = rnd() < 0.16 ? 0 : rnd() < 0.5 ? -1 : 1; if (rnd() < 0.08 && L.pay > 1) i.jump = true; }
        const close = d > range * 1.35 ? 1 : d < range * 0.55 && !melees ? -0.8 : 0;
        if (melees || a.act === 'flame' ? d > (melees ? a.reach * 0.7 : 4) : false) { i.mz = 1; i.mx = o.side * 0.35; i.run = d > 6; if (p.bump && p.ground) i.jump = true; if (d > 7 && !world.clear(p.x, p.y + 0.7, p.z, f.x, f.y + 0.7, f.z)) follow(p, dt, [f.x, f.y, f.z], false); }
        else { i.mz = close; i.mx = o.side; if (p.bump) { o.side = -o.side; o.sideT = 0.6; } if (a.type === 'sniper' && d > 14) { i.mx *= 0.25; i.crouch = o.side === 0; } }
        i.aim = !melees && d > 9 && late;
        if (late && off < wide && (melees ? d < a.reach + 0.2 : a.act !== 'flame' || d < a.reach) && !(a.blast && d < 4)) {
          if (a.auto || a.burst) { if ((o.burst -= dt) > 0) i.fire = true; else if (o.burst < -(0.14 + rnd(0.3)) * (d > 16 ? 1.6 : 0.8)) o.burst = 0.25 + rnd(0.6); }
          else if ((o.click -= dt) <= 0) { i.fire = true; o.click = Math.max(60 / a.rpm, 0.16) + rnd(0.14) + (a.type === 'sniper' ? 0.25 : 0); p.hold = false; }
        }
        if (g.ammo <= 0 && a.mag && d < 14 && p.guns[1] && p.cur === 0 && a.reload > 1.5 && p.load > 0.9) i.pick = 1;
        if (p.gear && p.gear.use === 'frag' && p.gearT <= 0 && d > 8 && d < 18 && rnd() < dt * 0.25) i.gear = true;
      } else {
        if (p.cur === 1 && p.load <= 0) i.pick = 0; else if (a.mag && g.ammo < a.mag * 0.4) i.reload = true;
        if (!o.path || time > o.goal) {
          const near = foes(p).sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z)), hunt = near.length && rnd() < 0.4 ? near[0] : null;
          const t = o.last || (hunt ? [hunt.x + rnd(-6, 6), hunt.y, hunt.z + rnd(-6, 6)] : pick(map.spots)); o.last = null; o.path = world.path(p.x, p.y, p.z, ...t); o.i = 0; o.goal = time + 14;
        }
        yaw = follow(p, dt, null, true) ?? yaw; i.run = !melees || true;
        if (o.look > time && o.last) yaw = Math.atan2(-(o.last[0] - p.x), -(o.last[2] - p.z));
      }
      const t = 1 - Math.exp(-dt * L.turn * (f ? 1 : 0.8)); p.yaw += angle(yaw - p.yaw) * t; p.pitch += (Math.max(-1.3, Math.min(1.3, pitch)) - p.pitch) * t;
      /* not getting anywhere? */
      if ((o.stuck += dt) > 1) { if (Math.hypot(p.x - o.sx, p.z - o.sz) < 0.35 && !f) { o.path = null; o.goal = 0; i.jump = true; p.stuckCount = (p.stuckCount || 0) + 1; } o.stuck = 0; o.sx = p.x; o.sz = p.z; }
    };
    /* Walk along the path; returns the direction to look in. */
    const follow = (p, dt, to, look) => {
      const o = p.ai, i = p.in; if (to && (!o.path || time > (o.re || 0))) { o.path = world.path(p.x, p.y, p.z, ...to); o.i = 0; o.re = time + 0.8; }
      i.mx = i.mz = 0; if (!o.path) return null;
      while (o.i < o.path.length && Math.hypot(o.path[o.i][0] - p.x, o.path[o.i][2] - p.z) < (o.i < o.path.length - 1 ? 0.18 : 0.42) && Math.abs(o.path[o.i][1] - p.y) < 1) o.i++;
      if (o.i >= o.path.length) { o.path = null; o.goal = 0; return null; }
      const n = o.path[o.i], dx = n[0] - p.x, dz = n[2] - p.z, w = Math.atan2(-dx, -dz), r = angle(w - p.yaw); i.mz = Math.cos(r); i.mx = -Math.sin(r); return w;
    };

    /* ---------- things in flight ---------- */
    const fly = dt => {
      for (const s of [...shots]) {
        s.life -= dt; s.vy -= s.fall * dt; s.spin += dt; let l = Math.hypot(s.vx, s.vy, s.vz) * dt, done = false; const v = Math.hypot(s.vx, s.vy, s.vz) || 1, d = [s.vx / v, s.vy / v, s.vz / v];
        const grenade = s.type === 'frag' || s.type === 'smoke', w = world.ray(s.x, s.y, s.z, ...d, l + 0.06), wt = w ? w.t : Infinity, wn = w && [w.nx, w.ny, w.nz], wc = w && (w.box.tint || w.box.c); let q = null, qt = l, head = false;
        if (!grenade) for (const e of ps) { if (e === s.p || e.dead || ally(e, s.p)) continue; const h = touch(e, s.x, s.y, s.z, ...d, s.blast ? 0.12 : 0.07); if (h && h.t < Math.min(qt, wt)) { qt = h.t; q = e; head = h.head; } }
        if (q) { s.x += d[0] * qt; s.y += d[1] * qt; s.z += d[2] * qt; if (hurt(q, s.dmg * (head ? s.head : 1), s.p, s.g, { head, from: [s.x - d[0] * 3, s.z - d[2] * 3], dir: d })) say('hit', { p: s.p, q, head, x: s.x, y: s.y, z: s.z, d }); s.p.shotsHit++; done = true; }
        else if (wt <= l + 0.05) {
          s.x += d[0] * Math.max(0, wt - 0.05); s.y += d[1] * Math.max(0, wt - 0.05); s.z += d[2] * Math.max(0, wt - 0.05);
          if (s.bounce) { const n = s.vx * wn[0] + s.vy * wn[1] + s.vz * wn[2]; s.vx = (s.vx - 2 * n * wn[0]) * (wn[0] ? s.bounce : 0.75); s.vy = (s.vy - 2 * n * wn[1]) * (wn[1] ? s.bounce : 0.9); s.vz = (s.vz - 2 * n * wn[2]) * (wn[2] ? s.bounce : 0.75); if (v > 2) say('bounce', { x: s.x, y: s.y, z: s.z }); }
          else { done = true; if (!s.blast) say('wall', { x: s.x, y: s.y, z: s.z, nx: wn[0], ny: wn[1], nz: wn[2], c: wc, p: s.p, type: s.type }); }
        } else { s.x += d[0] * l; s.y += d[1] * l; s.z += d[2] * l; }
        if (s.life <= 0 && !done) done = true;
        if (done) { shots.splice(shots.indexOf(s), 1); if (s.type === 'smoke') { clouds.push({ id: s.id, x: s.x, y: s.y + 1.2, z: s.z, r: 3.4, life: 9 }); say('smoke', { x: s.x, y: s.y, z: s.z }); } else if (s.blast) blast(s.x, s.y, s.z, s.size, s.blast, s.p, s.g); say('gone', { s }); }
      }
      for (const c of [...clouds]) if ((c.life -= dt) <= 0) clouds.splice(clouds.indexOf(c), 1);
      for (const m of [...mines]) if (time > m.arm && foes(m.p).some(q => Math.hypot(q.x - m.x, q.y - m.y, q.z - m.z) < 2.4)) { mines.splice(mines.indexOf(m), 1); blast(m.x, m.y + 0.3, m.z, 5, 130, m.p, m.w); }
    };

    /* ---------- score ---------- */
    const score = t => teams ? ps.reduce((n, p) => n + (p.team === t ? p.kills : 0), 0) : 0;
    const rank = () => [...ps].sort((a, b) => (ladder ? b.stage - a.stage : 0) || b.kills - a.kills || a.deaths - b.deaths);
    const finish = () => {
      if (over) return; const r = rank(), s = [score(0), score(1)], won = teams ? (s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1) : r[0].id, mine = me && (teams ? won === me.team : won === me.id), place = me ? r.indexOf(me) : -1;
      const bonus = !me ? 0 : teams ? (mine ? PAY.win : won < 0 ? PAY.win / 2 : 0) : place === 0 ? PAY.win : (PAY.place[place - 1] || 0);
      over = { won, mine, place, draw: teams && won < 0, score: s, rank: r, bonus, coins: me ? Math.round((me.coins + bonus) * L.pay) : 0 }; say('over', over);
    };
    const check = () => { if (over) return; if (teams ? score(0) >= M.goal || score(1) >= M.goal : ladder ? ps.some(p => p.stage >= ladder.length) : ps.some(p => p.kills >= M.goal)) finish(); };

    ps.forEach(birth);
    return {
      stock: ladder || [...rack, ...belt, ...sheath, ARSENAL.LOAN.gear], mine: ['primary', 'sidearm', 'melee', 'gear'].map(s => loadout[s] || ARSENAL.LOAN[s]),
      world, map, mode: M, level: L, ps, me, shots, clouds, mines, events, ladder, teams, gun, eye, spreadOf, score, rank, finish, foes, sees, touch,
      get time() { return time; }, get left() { return Math.max(0, M.time - time); }, get over() { return over; },
      /* Coins for what has been done so far, for leaving early. */
      earned: () => me ? Math.round(me.coins * L.pay) : 0,
      step(dt) {
        time += dt; if (over) { for (const p of ps) p.vx = p.vz = 0; return; }
        for (const p of ps) { if (p.dead) { if ((p.back -= dt) <= 0) birth(p); continue; } if (p.ai) think(p, dt); act(p, dt); }
        fly(dt); if (time >= M.time) finish();
      }
    };
  };
  return { MODES, LEVELS, PAY, COLORS, create };
})();
