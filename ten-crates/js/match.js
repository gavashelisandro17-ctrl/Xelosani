/* One match: players, bots, weapons, damage and score. No rendering: it reports what happened through events. */
var MATCH = (() => {
  const { CATS, SKINS } = CATALOG, RAD = Math.PI / 180;
  const MODES = [
    { id: 'team', name: 'Team match', goal: 40, time: 300, text: 'Four against four. First team to 40 takedowns.' },
    { id: 'ffa', name: 'Free for all', goal: 20, time: 300, text: 'Everyone for themselves. First to 20 takedowns.' },
    { id: 'gun', name: 'Gun game', goal: 15, time: 420, text: 'Every takedown hands you the next weapon. The last one is a knife.' },
    { id: 'crate', name: 'Crate run', goal: 4, time: 360, text: 'One crate, two bases. Carry it home four times.' },
    { id: 'hold', name: 'Hold the spot', goal: 100, time: 360, text: 'Stand in the ring to score. It moves on every 45 seconds. First to 100.' },
    { id: 'waves', name: 'Waves', goal: 10, time: 1500, text: 'Four of you against ten waves. Giants come with the fifth and the last.' }
  ];
  /* Who comes in the waves. */
  const KINDS = { plain: { hp: 70, size: 1, move: 1 }, runner: { hp: 45, size: 0.92, move: 1.12 }, tank: { hp: 230, size: 1.3, move: 0.8 }, giant: { hp: 1300, size: 2.1, move: 0.72 } };
  /* What a row of takedowns brings. In the waves they come easier. */
  const PERKS = { 3: 'scan', 5: 'armor', 7: 'rage', 10: 'rain' }, WAVE_PERKS = { 8: 'scan', 15: 'armor', 25: 'rage', 40: 'rain', 60: 'rage', 80: 'rain' };
  const SUPPLY = ['armor', 'rage', 'fast', 'coins'], RING = 45;
  /* react: seconds before a bot answers. err: how far off it aims at first, settle: how fast that shrinks, miss: what stays. pay: coin factor. */
  const LEVELS = [
    { id: 'easy', name: 'Easy', react: 0.75, err: 7, settle: 1.6, miss: 2.6, turn: 5, dmg: 0.45, head: 0.03, pay: 1 },
    { id: 'normal', name: 'Normal', react: 0.42, err: 5, settle: 2.6, miss: 1.5, turn: 8, dmg: 0.7, head: 0.12, pay: 1.5 },
    { id: 'hard', name: 'Hard', react: 0.22, err: 3, settle: 4.5, miss: 0.75, turn: 13, dmg: 1, head: 0.25, pay: 2 }
  ];
  const NAMES = ['Dato', 'Nika', 'Levan', 'Zura', 'Tamar', 'Irakli', 'Nino', 'Beka', 'Saba', 'Eka', 'Vato', 'Luka', 'Ana', 'Giga', 'Mari', 'Temo', 'Lasha', 'Keti'];
  const COLORS = { team: ['#3f74e8', '#e5483d'], solo: ['#3f74e8', '#e5483d', '#f2b01e', '#1fa58f', '#b05ce0', '#f07a2a', '#e45a9c', '#5b6b7d'] };
  const PAY = { kill: 10, head: 5, win: 150, place: [120, 60, 30], run: 40, supply: 60, wave: 15 };
  const STAND = 1.75, DUCK = 1.2, WAIT = 3.2, GRAVITY = 17;

  const create = ({ map, mode = 'team', level = 1, loadout = {}, random = Math.random, name = 'You', bots = mode === 'waves' ? 11 : 7, watch = false }) => {
    const world = createWorld(map), M = MODES.find(m => m.id === mode), L = LEVELS[level], teams = mode !== 'ffa' && mode !== 'gun', waves = mode === 'waves', events = [], shots = [], clouds = [], mines = [];
    const rnd = (a = 1, b) => b == null ? random() * a : a + random() * (b - a), pick = l => l[Math.floor(random() * l.length)];
    const say = (e, o) => events.push({ e, ...o });
    let time = 0, over = null, serial = 1, fallen = 0, last = null;

    /* ---------- weapons ---------- */
    const arm = item => { const a = ARSENAL.of(item.s); return { item, a, ammo: a.mag || 0 }; };
    const someSkin = cats => { const c = pick(cats), r = random(); return { s: CATALOG.draw(c, r < 0.35 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : r < 0.92 ? 3 : r < 0.98 ? 4 : 5, random).id, w: +rnd().toFixed(3), p: Math.floor(rnd(1000)) }; };
    const bySlot = s => CATS.filter(c => ARSENAL.list[c.index].slot === s);
    const PRIM = bySlot('primary'), SIDE = bySlot('sidearm'), BLADE = bySlot('melee'), BIG = PRIM.filter(c => { const a = ARSENAL.list[c.index]; return a.type === 'heavy' && a.act === 'gun' && a.auto; });
    const ladder = mode === 'gun' ? (() => { const l = [], add = (a, n) => { const q = [...a]; while (n-- > 0) l.push(someSkin([q.splice(Math.floor(rnd(q.length)), 1)[0]])); }; const of = t => CATS.filter(c => ARSENAL.list[c.index].type === t); add(of('smg'), 2); add(of('rifle'), 3); add(of('shotgun'), 2); add(of('heavy'), 2); add(of('sniper'), 2); add(of('pistol'), 2); add(of('blade'), 1); add(of('knife'), 1); return l; })() : null;

    /* Bots draw from a fixed rack, so every weapon of the match can be made ready before it starts. */
    const rack = ladder ? [] : Array.from({ length: 11 }, () => someSkin(PRIM)), belt = ladder ? [] : Array.from({ length: 5 }, () => someSkin(SIDE)), sheath = ladder ? [] : Array.from({ length: waves ? 3 : 2 }, () => someSkin(BLADE)), big = waves ? Array.from({ length: 2 }, () => someSkin(BIG)) : [];

    /* ---------- players ---------- */
    const names = [...NAMES].sort(() => random() - 0.5);
    const ps = Array.from({ length: bots + 1 }, (_, i) => {
      const human = i === 0 && !watch, team = waves ? (i < 4 ? 0 : 1) : teams ? i % 2 : i;
      return { id: i, human, name: human ? name : names[i], team, color: teams ? COLORS.team[team] : COLORS.solo[i % 8], x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.34, h: STAND, ground: true, yaw: 0, pitch: 0, hp: 0, dead: true, back: 0, kills: 0, deaths: 0, heads: 0, streak: 0, step: 0, stage: 0, coins: 0, shotsFired: 0, shotsHit: 0, used: {}, guns: [], cur: 0, ads: 0, bloom: 0, px: 0, py: 0, hurtAt: -9, seenBy: 0, in: {}, size: 1, max: 100, armor: 0, rage: 0, fast: 0, slideT: 0, slid: -9, climb: null, fly: 0, kind: waves && i > 3 ? (i === bots ? 'giant' : 'plain') : null, xp: 0, tally: {}, by: new Map() };
    });
    const me = watch ? null : ps[0];
    const foes = p => ps.filter(q => q !== p && !q.dead && q.team !== p.team), ally = (p, q) => q.team === p.team;
    const gun = p => p.guns[p.cur], eye = p => p.y + (p.h - 0.15) * p.size;
    const count = (p, k, n = 1) => { p.tally[k] = (p.tally[k] || 0) + n; };
    /* Medals are for the person at the controls. */
    const medal = (p, id) => { if (p !== me) return; count(p, 'm:' + id); p.xp += RANKS.MEDALS[id][2]; say('medal', { p, id }); };
    const kit = p => {
      if (ladder) return [arm(ladder[Math.min(p.stage, ladder.length - 1)])];
      const l = p.human ? loadout : {}, get = s => arm(l[s] || ARSENAL.LOAN[s]);
      if (p.human) return [get('primary'), get('sidearm'), get('melee')];
      if (p.kind) return p.kind === 'runner' ? [arm(pick(sheath))] : p.kind === 'plain' ? [arm(pick(rack))] : [arm(big[p.kind === 'giant' ? 0 : 1])];
      return [arm(pick(rnd() < 0.06 ? sheath : rack)), arm(pick(belt))];
    };
    const gearOf = p => ladder || p.kind ? null : p.human ? ARSENAL.of((loadout.gear || ARSENAL.LOAN.gear).s) : { use: rnd() < 0.5 ? 'frag' : null, cool: 18 };

    const birth = p => {
      const l = map.spawns.filter(s => !teams || s.team === p.team).concat(teams && !p.kind ? [] : map.spots.map(([x, y, z]) => ({ x, y, z }))), f = foes(p), K = KINDS[p.kind];
      let best = l[0], q = -Infinity;
      for (const s of l) { let v = rnd(6), n = 99; for (const e of f) { const d = Math.hypot(e.x - s.x, e.z - s.z); n = Math.min(n, d); if (d < 26 && world.clear(s.x, s.y + 1.5, s.z, e.x, e.y + 1.5, e.z)) v -= 14; } v += Math.min(n, 24); for (const e of ps) if (!e.dead && Math.hypot(e.x - s.x, e.z - s.z) < 1.2) v -= 60; if (v > q) { q = v; best = s; } }
      Object.assign(p, { x: best.x, y: best.y, z: best.z, vx: 0, vy: 0, vz: 0, h: STAND, ground: true, hp: 100, dead: false, safe: time + 1.2, guns: kit(p), cur: 0, last: 0, cool: 0, swap: 0.35, load: 0, ads: 0, bloom: 0, px: 0, py: 0, streak: 0, lift: 0, spin: 0, burst: 0, hold: false, flash: 0, shieldT: 0, mark: 0, swing: null, lit: 0, armor: 0, rage: 0, fast: 0, slideT: 0, slideCool: 0, climb: null, fly: 0, tag: null, killer: null, quake: false });
      p.by.clear(); if (waves && p.ai && !K) p.max = p.hp = 170; if (K) { p.size = K.size; p.max = p.hp = K.hp * [0.8, 1, 1.25][level] * (1 + W.n * 0.05); p.stomp = 3; }
      p.gear = p.gear && p.human ? p.gear : gearOf(p); p.gearT = p.human ? Math.min(p.gearT || 0, 4) : rnd(5, 15);
      p.yaw = Math.atan2(best.x, best.z); p.pitch = 0; p.ai = p.human ? null : { think: rnd(0.2), path: null, i: 0, foe: null, seen: 0, ex: 0, ey: 0, side: 1, sideT: 0, burst: 0, goal: 0, last: null, stuck: 0, sx: p.x, sz: p.z, click: 0, head: false, duck: 0 };
      say('spawn', { p });
    };

    /* ---------- damage ---------- */
    const pay = (p, n) => { p.coins += n; };
    const kill = (p, by, w, head, dir, how = {}) => {
      p.dead = true; p.back = waves ? (p.kind ? 1.6 : 10) : WAIT; p.deaths++; p.hp = 0; p.streak = 0; last = { p, by, time };
      if (by && by !== p) {
        const a = w && w.a, d = Math.hypot(by.x - p.x, by.z - p.z), revenge = by.killer === p;
        by.kills++; by.streak++; if (head) by.heads++; pay(by, waves ? (p.kind === 'giant' ? 60 : 3) : PAY.kill + (head ? PAY.head : 0));
        by.multi = time - (by.lastKill ?? -9) < 4 ? (by.multi || 1) + 1 : 1; by.lastKill = time;
        const g = w && w.item; if (g && g.i) by.used[g.i] = (by.used[g.i] || 0) + 1;
        if (by === me) {
          by.xp += 20 + (head ? 10 : 0); count(by, 'kills'); if (head) count(by, 'heads'); if (a) { count(by, 'type:' + a.type); if (a.slot === 'melee') count(by, 'slot:melee'); if (how.blast || a.use === 'charge') count(by, 'blast'); }
          if (!fallen) medal(by, 'first'); if (revenge) { medal(by, 'payback'); by.killer = null; } if (d > 28 && !how.blast) medal(by, 'long'); if (how.behind) medal(by, 'behind'); if (by.hp <= 15 && !by.dead) medal(by, 'thread');
          if (!p.ground && !how.blast) medal(by, 'air'); if (!by.ground && !by.dead) medal(by, 'hop'); if (by.slideT > 0 || time - by.slid < 0.5) medal(by, 'slide'); if (how.shot && how.shot === by.lastShot) medal(by, 'birds'); by.lastShot = how.shot; if (C && C.by === p) medal(by, 'stop'); if (p.kind === 'giant') medal(by, 'giant');
          const m = { 2: 'double', 3: 'triple', 4: 'quad' }[by.multi] || (by.multi === 5 && 'wild'); if (m) medal(by, m); const r = { 5: 'five', 10: 'ten', 15: 'fifteen' }[by.streak]; if (r) medal(by, r);
        }
        if (!p.human) for (const [q, t] of p.by) if (q === me && q !== by && time - t < 6) { q.xp += 10; count(q, 'assists'); say('assist', { p: q, q: p }); }
        const perk = !ladder && (waves ? WAVE_PERKS : PERKS)[by.streak]; if (perk && (by.human || perk === 'armor' || perk === 'rage')) grant(by, perk);
        if (p.kind === 'giant') { for (const q of ps) if (q.team === by.team) count(q, 'giants'); }
        if (ladder && w === gun(by) && !by.dead) { by.stage++; if (by.stage < ladder.length) { by.guns = [arm(ladder[by.stage])]; by.cur = 0; by.swap = 0.35; by.load = 0; say('stage', { p: by }); } }
      } else if (by === p && !ladder && !waves) p.kills = Math.max(0, p.kills - 1);
      fallen++; p.killer = by; p.killedWith = w; say('kill', { p, by, w, head, dir, how });
      check();
    };
    const hurt = (p, n, by, w, o = {}) => {
      if (p.dead || over || (by && by !== p && ally(p, by)) || time < p.safe) return false;
      if (p.shieldT > 0 && o.from) { const a = Math.atan2(-(o.from[0] - p.x), -(o.from[1] - p.z)), d = Math.abs(Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw))); if (d < 1.1) { say('block', { p }); return false; } }
      if (o.head && p.gear && p.gear.model === 'helmet') { n /= w.a.head || 1; }
      if (by && by !== p) { if (by.rage > 0) n *= 2; if (!by.human && p.human) n *= L.dmg; if (by.kind) n *= p.human ? 0.42 + W.n * 0.04 : 0.2 + W.n * 0.028; p.by.set(by, time); if (!o.lava) p.tag = { by, w, t: time }; }
      if (p.armor > 0) { const k = Math.min(p.armor, n * 0.65); p.armor -= k; n -= k; }
      p.hp -= n; p.hurtAt = time; say('hurt', { p, by, n, head: !!o.head, from: o.from, dead: p.hp <= 0 });
      if (p.ai && by && by !== p && !p.ai.foe) { p.ai.last = [by.x, by.y, by.z]; p.ai.goal = 0; p.ai.look = time + 1.2; }
      if (p.hp <= 0) kill(p, by, w, !!o.head, o.dir, o);
      return n || 0.1;
    };
    const blast = (x, y, z, size, dmg, by, w) => {
      say('blast', { x, y, z, size }); const shot = {};
      for (const q of ps) { if (q.dead) continue; const d = Math.hypot(q.x - x, q.y + 0.9 - y, q.z - z); if (d > size) continue; if (!world.clear(x, y + 0.1, z, q.x, q.y + 1, q.z) && !world.clear(x, y + 0.1, z, q.x, q.y + 1.6, q.z)) continue; const k = 1 - d / size * 0.75; const l = Math.max(0.3, d); const h = k / q.size; q.vx += (q.x - x) / l * 5 * h; q.vz += (q.z - z) / l * 5 * h; const up = q.ground; const n = hurt(q, dmg * k * (q === by ? 0.4 : 1), by, w, { blast: true, shot, from: [x, z], dir: [(q.x - x) / l, 0.6, (q.z - z) / l] }); if (up && !q.dead && q.size < 2) { q.vy = 3.5 * h; q.ground = false; } if (n && q !== by) say('hit', { p: by, q, n, head: false, x: q.x, y: q.y + 1.1 * q.size, z: q.z, blast: true }); }
    };

    /* Where does a unit ray meet a player? Head first, then body. */
    const box = { t: 0, head: false };
    const touch = (q, x, y, z, dx, dy, dz, fat = 0) => {
      const S = q.size, hy = q.y + (q.h - 0.18) * S, r = 0.21 * S + fat, ox = x - q.x, oy = y - hy, oz = z - q.z, b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - r * r, h = b * b - c; let t = Infinity, head = false;
      if (h > 0) { const k = -b - Math.sqrt(h); if (k > 0) { t = k; head = true; } }
      const R = 0.31 * S + fat, A = dx * dx + dz * dz, H = ox * dx + oz * dz, C = ox * ox + oz * oz - R * R, D = H * H - A * C;
      if (A > 1e-6 && D > 0) { const k = (-H - Math.sqrt(D)) / A, yy = y + dy * k - q.y; if (k > 0 && k < t && yy > -fat && yy < (q.h - 0.36) * S + fat) { t = k; head = false; } }
      if (t === Infinity) return null; box.t = t; box.head = head; return box;
    };
    const fogged = (ax, ay, az, bx, by, bz) => clouds.some(c => { const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz || 1, t = Math.min(1, Math.max(0, ((c.x - ax) * dx + (c.y - ay) * dy + (c.z - az) * dz) / l)); return Math.hypot(ax + dx * t - c.x, ay + dy * t - c.y, az + dz * t - c.z) < c.r * 0.85; });
    const aimDir = (p, spread = 0) => { const a = Math.sqrt(random()) * spread * RAD, b = random() * 6.283, yaw = p.yaw + p.py + Math.cos(b) * a, pit = p.pitch + p.px + Math.sin(b) * a, c = Math.cos(pit); return [-Math.sin(yaw) * c, Math.sin(pit), -Math.cos(yaw) * c]; };
    const spreadOf = (p, a) => ((a.hip || 0) + ((a.ads || 0) - (a.hip || 0)) * p.ads) * (p.h < 1.5 ? 0.75 : 1) * (p.ground ? 1 : 2.2) * (1 + Math.min(1, Math.hypot(p.vx, p.vz) / 6) * 0.6 * (1 - p.ads * 0.6)) + p.bloom * (1 - p.ads * 0.55);

    const bullet = (p, g, d, shot = {}) => {
      const a = g.a, x = p.x, y = eye(p), z = p.z, w = world.ray(x, y, z, ...d, 160), wall = w ? { t: w.t, nx: w.nx, ny: w.ny, nz: w.nz, c: w.box.tint || w.box.c } : null, end = wall ? wall.t : 160, got = [];
      for (const q of ps) { if (q === p || q.dead || ally(p, q)) continue; const h = touch(q, x, y, z, ...d); if (h && h.t < end) got.push([h.t, q, h.head]); }
      got.sort((m, n) => m[0] - n[0]); const use = a.pierce ? got : got.slice(0, 1);
      for (const [t, q, head] of use) { const f = t <= a.near ? 1 : t >= a.far ? a.low : 1 + (a.low - 1) * (t - a.near) / (a.far - a.near); const n = hurt(q, a.dmg * f * (head ? a.head : 1), p, g, { head, shot, from: [x, z], dir: d }); say('hit', { p, q, n, head, x: x + d[0] * t, y: y + d[1] * t, z: z + d[2] * t, d }); }
      const stop = use.length && !a.pierce ? use[0][0] : end;
      if (!use.length && wall) say('wall', { x: x + d[0] * end, y: y + d[1] * end, z: z + d[2] * end, nx: wall.nx, ny: wall.ny, nz: wall.nz, c: wall.c, p });
      say('trace', { p, x: x + d[0] * stop, y: y + d[1] * stop, z: z + d[2] * stop, beam: a.beam }); return use.length;
    };
    const launch = (p, g, d, o = {}) => { const a = g.a || {}; shots.push({ id: serial++, type: o.type || a.shot, p, g, x: p.x + d[0] * 0.5, y: eye(p) - 0.06 + d[1] * 0.5, z: p.z + d[2] * 0.5, vx: d[0] * (o.speed || a.speed), vy: d[1] * (o.speed || a.speed) + (o.lob || 0), vz: d[2] * (o.speed || a.speed), fall: o.fall ?? a.fall, life: o.life || 4, size: o.size || a.size || 0, blast: o.blast || a.blast || 0, dmg: o.dmg ?? a.dmg ?? 0, bounce: o.bounce || 0, head: a.head || 1, spin: 0 }); };
    const melee = (p, g) => {
      const a = g.a, d = aimDir(p), got = []; for (const q of foes(p)) { const x = q.x - p.x, z = q.z - p.z, y = q.y + q.h * 0.6 * q.size - eye(p), l = Math.hypot(x, y, z), f = (x * d[0] + y * d[1] + z * d[2]) / (l || 1); if (l < a.reach + 0.35 + (p.size + q.size - 2) * 0.6 && (l < 0.8 || f > Math.cos(a.arc * RAD)) && world.clear(p.x, eye(p), p.z, q.x, q.y + 1.2, q.z)) got.push([l, q]); }
      got.sort((m, n) => m[0] - n[0]); for (const [, q] of got.slice(0, a.arc > 80 ? 3 : 1)) { const behind = Math.cos(q.yaw - p.yaw) > 0.45 ? a.back : 1; const n = hurt(q, a.dmg * behind, p, g, { from: [p.x, p.z], dir: d, behind: behind > 1 }); if (n) say('hit', { p, q, n, head: behind > 1.4, x: q.x, y: q.y + 1.2, z: q.z, d, blade: true }); }
      if (!got.length) { const w = world.ray(p.x, eye(p), p.z, ...d, a.reach); if (w) say('wall', { x: p.x + d[0] * w.t, y: eye(p) + d[1] * w.t, z: p.z + d[2] * w.t, nx: w.nx, ny: w.ny, nz: w.nz, c: w.box.tint || w.box.c, p, blade: true }); }
    };

    const reload = p => { const g = gun(p); if (!g || !g.a.mag || p.load > 0 || p.swap > 0 || g.ammo >= g.a.mag) return; p.load = g.a.reload; p.burst = 0; say('reload', { p, g }); };
    const change = (p, i) => { if (i === p.cur || !p.guns[i]) return; p.last = p.cur; p.cur = i; p.swap = 0.34; p.load = 0; p.ads = 0; p.burst = 0; p.spin = 0; p.swing = null; say('swap', { p, g: gun(p) }); };
    const shoot = (p, g) => {
      const a = g.a; p.cool = 60 / a.rpm; p.shotsFired++; p.lit = time; if (p.safe > time) p.safe = time;
      say('fire', { p, g, a });
      if (a.act === 'melee') { p.swing = { t: a.wind || 0.001, g }; return; }
      g.ammo--;
      if (a.act === 'flame') { const d = aimDir(p); for (const q of foes(p)) { const x = q.x - p.x, y = q.y + 1 - eye(p), z = q.z - p.z, l = Math.hypot(x, y, z); if (l < a.reach && (x * d[0] + y * d[1] + z * d[2]) / l > Math.cos((a.arc + 14 / Math.max(1, l)) * RAD) && world.clear(p.x, eye(p), p.z, q.x, q.y + 1, q.z)) { const n = hurt(q, a.dmg, p, g, { from: [p.x, p.z], dir: d }); say('hit', { p, q, n, head: false, x: q.x, y: q.y + 1, z: q.z, d, fire: true }); } } }
      else { const s = spreadOf(p, a); let hit = 0; if (a.act === 'shot') launch(p, g, aimDir(p, s)); else { const one = {}; for (let i = 0; i < (a.pellets || 1); i++) hit += bullet(p, g, aimDir(p, s), one); } if (hit) p.shotsHit++; }
      const k = a.kick * RAD * (p.h < 1.5 ? 0.75 : 1) * (1 - p.ads * 0.25); p.px += k; p.py += (random() - 0.5) * k * 0.7; p.bloom = Math.min(3.2, p.bloom + (a.auto || a.burst ? 0.16 : 0.5));
    };

    const useGear = p => {
      const g = p.gear; if (!g || !g.use || p.gearT > 0 || p.dead) return; const d = aimDir(p); let ok = true;
      const w = p.human ? { a: g, item: loadout.gear || ARSENAL.LOAN.gear } : { a: g, item: ARSENAL.LOAN.gear };
      if (g.use === 'frag') launch(p, w, d, { type: 'frag', speed: 17, lob: 3, fall: 14, life: 1.6, bounce: 0.45, blast: 115, size: 5.4, dmg: 0 });
      else if (g.use === 'smoke') launch(p, w, d, { type: 'smoke', speed: 16, lob: 3, fall: 14, life: 1.1, bounce: 0.35 });
      else if (g.use === 'charge') mines.push({ id: serial++, p, w, x: p.x, y: p.y, z: p.z, arm: time + 0.8 });
      else if (g.use === 'heal') { if (p.hp >= p.max - 1) ok = false; else p.hp = p.max; }
      else if (g.use === 'shield') p.shieldT = 5;
      else if (g.use === 'flash') for (const q of foes(p)) { const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z); if (l < 22 && (x * d[0] + z * d[2]) / l > 0.75 && world.clear(p.x, eye(p), p.z, q.x, q.y + 1.5, q.z)) { q.flash = 3; if (q.ai) q.ai.foe = null; } }
      else if (g.use === 'scan') for (const q of foes(p)) q.mark = 6;
      else if (g.use === 'spot') { let n = 0; for (const q of foes(p)) { const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z); if ((x * d[0] + z * d[2]) / l > 0.6 && world.clear(p.x, eye(p), p.z, q.x, q.y + 1.5, q.z)) { q.mark = 8; n++; } } ok = n > 0; }
      if (ok) { p.gearT = g.cool; p.lit = time; say('gear', { p, use: g.use, w }); } else say('nogear', { p, use: g.use });
    };

    /* ---------- one player, one tick ---------- */
    const act = (p, dt) => {
      const i = p.in, g = gun(p), a = g.a;
      for (const k of ['cool', 'swap', 'gearT', 'flash', 'shieldT', 'mark', 'rage', 'fast', 'slideCool', 'fly']) if (p[k] > 0) p[k] -= dt;
      const calm = Math.exp(-dt * 7); p.px *= calm; p.py *= calm; p.bloom *= Math.exp(-dt * 5);
      const mask = p.gear && p.gear.model === 'gasmask'; if (!p.kind && p.hp < p.max && time - p.hurtAt > (mask ? 2.5 : 5)) p.hp = Math.min(p.max, p.hp + dt * (mask ? 44 : 22));

      if (i.pick != null) { change(p, i.pick); i.pick = null; }
      if (i.next) { const n = p.guns.length; change(p, (p.cur + i.next + n) % n); i.next = 0; }
      if (i.last) { change(p, p.last); i.last = false; }
      if (i.reload) { reload(p); i.reload = false; }
      if (i.gear) { useGear(p); i.gear = false; }
      if (p.load > 0 && (p.load -= dt) <= 0) { g.ammo = a.mag; p.load = 0; say('loaded', { p }); }

      const canAim = a.act !== 'melee' && a.act !== 'flame' && p.swap <= 0 && p.load <= 0, want = i.aim && canAim ? 1 : 0; p.ads += Math.sign(want - p.ads) * Math.min(Math.abs(want - p.ads), dt / (a.scope ? 0.22 : 0.15));
      const low = i.crouch || p.slideT > 0 ? DUCK : STAND; if (low < p.h) p.h = Math.max(low, p.h - dt * (p.slideT > 0 ? 9 : 5)); else if (low > p.h) { const h = Math.min(low, p.h + dt * 5); if (!world.at(p.x, p.y + 0.02, p.z, p.r - 0.01, h)) p.h = h; }

      /* legs */
      const m = Math.hypot(i.mx || 0, i.mz || 0), k = m > 1 ? 1 / m : 1, mx = (i.mx || 0) * k, mz = (i.mz || 0) * k, run = i.run && mz > 0.5 && p.ads < 0.1 && !i.fire && p.h > 1.6; p.run = run && m > 0;
      const K = KINDS[p.kind], v = 5.4 * a.move * (run ? 1.32 : 1) * (p.h < 1.5 ? 0.5 : 1) * (1 - p.ads * 0.4) * (p.flash > 0 && !p.human ? 0.5 : 1) * (p.fast > 0 ? 1.3 : 1) * (C && C.by === p ? 0.88 : 1) * (K ? K.move : 1), s = Math.sin(p.yaw), c = Math.cos(p.yaw), wx = mx * c - mz * s, wz = -mx * s - mz * c, ice = p.ground && world.slick(p.x, p.y, p.z);
      /* Crouch at a run and you slide. A jump out of it keeps the speed. */
      const pace = Math.hypot(p.vx, p.vz), press = i.slide || (i.crouch && !p.low); p.low = i.crouch; i.slide = false;
      if (press && p.ground && !p.kind && pace > 5.3 && p.slideCool <= 0 && p.h > 1.6) { p.slideT = p.slideMax = 0.8; const k = Math.max(pace * 1.12, 8.4) / pace; p.vx *= k; p.vz *= k; count(p, 'slides'); say('slide', { p }); }
      if (p.slideT > 0) { p.slideT -= dt * (ice ? 0.45 : 1); const f = Math.exp(-dt * (ice ? 0.2 : 0.75)), q = dt * 3; p.vx = p.vx * f + wx * q; p.vz = p.vz * f + wz * q; if (!p.ground || Math.hypot(p.vx, p.vz) < 3 || p.slideT <= 0) { p.slideT = 0; p.slideCool = 0.45; p.slid = time; } }
      else if (p.fly > 0) { if (p.human) { p.vx += wx * dt * 5; p.vz += wz * dt * 5; } }
      else { const q = 1 - Math.exp(-dt * (p.ground ? (ice ? 2 : 13) : 2.6)), g = ice ? 1.1 : 1; p.vx += (wx * v * g - p.vx) * q; p.vz += (wz * v * g - p.vz) * q; }
      if (i.jump && p.ground && !p.climb) { p.vy = p.quake ? 7.4 : 6.1; p.ground = false; if (p.slideT > 0) { p.slideT = 0; p.slideCool = 0.45; p.slid = time; } say('jump', { p }); } i.jump = false;
      const ox = p.x, oz = p.z, air = !p.ground;
      /* Against a ledge in the air, with your weight forward: up and over. */
      if (air && !p.climb && p.human && (i.mz || 0) > 0.3 && p.vy < 3.6) { const l = world.ledge(p, -s, -c, DUCK); if (l) { p.climb = { t: 0, d: 0.2 + (l.y - p.y) * 0.16, from: [p.x, p.y, p.z], to: [l.x, l.y, l.z] }; p.fly = 0; say('climb', { p }); } }
      if (p.climb) { const m = p.climb; m.t += dt; const k = Math.min(1, m.t / m.d), u = Math.min(1, k * 1.5), f = Math.max(0, k * 1.6 - 0.6); p.y = m.from[1] + (m.to[1] - m.from[1]) * (1 - (1 - u) * (1 - u)); p.x = m.from[0] + (m.to[0] - m.from[0]) * f; p.z = m.from[2] + (m.to[2] - m.from[2]) * f; p.vx = -s * 3.4; p.vz = -c * 3.4; p.vy = 0; p.ground = false; if (k >= 1) { p.climb = null; p.y += 0.002; if (world.at(p.x, p.y, p.z, p.r - 0.01, p.h)) p.h = DUCK; } }
      else world.move(p, dt);
      if (air && p.ground) { p.fly = 0; say('land', { p, v: p.landed || 0 }); if (p.quake) { p.quake = false; stomp(p); } }
      if (p.ground) under(p);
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
    const sees = (p, q) => { const y = eye(p); return (world.clear(p.x, y, p.z, q.x, q.y + (q.h - 0.2) * q.size, q.z) || world.clear(p.x, y, p.z, q.x, q.y + 0.9, q.z)) && !fogged(p.x, y, p.z, q.x, q.y + 1.2, q.z); };
    const angle = d => Math.atan2(Math.sin(d), Math.cos(d));
    const think = (p, dt) => {
      const o = p.ai, i = p.in, g = gun(p), a = g.a, melees = a.act === 'melee', range = melees ? 1 : a.act === 'flame' ? 5 : a.type === 'shotgun' ? 6 : a.type === 'sniper' ? 22 : a.type === 'smg' || a.type === 'pistol' ? 10 : 15;
      i.jump = false; i.fire = false; i.aim = false; i.crouch = false; i.run = false;
      if ((o.think -= dt) <= 0) {
        o.think = 0.1 + rnd(0.08);
        if (p.flash <= 0) {
          let best = null, s = Infinity;
          for (const q of foes(p)) { const d = Math.hypot(q.x - p.x, q.z - p.z), t = Math.abs(angle(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - p.yaw)); if (q !== o.foe && t > 1.15 && d > 4 && !(time - q.lit < 0.5 && d < 18 && !(gun(q).a.quiet))) continue; if (!sees(p, q)) continue; const v = d - (q === o.foe ? 6 : 0) + (q.hp < 40 ? -3 : 0) - (C && C.by === q ? 12 : 0); if (v < s) { s = v; best = q; } }
          if (best) { if (best !== o.foe) { o.foe = best; o.since = time; const e = L.err * RAD * (0.6 + rnd(0.8)), t = rnd(6.283); o.ex = Math.cos(t) * e; o.ey = Math.sin(t) * e * 0.6; o.head = rnd() < L.head; } o.seen = time; o.last = [best.x, best.y, best.z]; }
          else if (o.foe && (time - o.seen > 0.7 || o.foe.dead)) { o.foe = null; o.goal = 0; }
        }
        /* noises */
        if (!o.foe && !o.last) for (const q of foes(p)) if (time - q.lit < 0.3 && !gun(q).a.quiet && Math.hypot(q.x - p.x, q.z - p.z) < 26 && rnd() < 0.25) { o.last = [q.x, q.y, q.z]; o.goal = 0; }
      }
      const f = o.foe && !o.foe.dead ? o.foe : null; let yaw = p.yaw, pitch = 0;
      if (f) {
        const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz), sp = a.act === 'shot' ? a.speed : 0, lead = sp ? d / sp * 0.85 : 0, ty = o.head ? f.y + (f.h - 0.18) * f.size : a.blast ? f.y + 0.4 : f.y + f.h * 0.58 * f.size;
        const ax = dx + f.vx * lead, az = dz + f.vz * lead, k = Math.exp(-dt * L.settle), m = L.miss * RAD; o.wob = (o.wob || rnd(9)) + dt; const wx = Math.sin(o.wob * 1.7) * m, wy = Math.cos(o.wob * 2.3) * m * 0.5; o.ex = wx + (o.ex - wx) * k; o.ey = wy + (o.ey - wy) * k;
        yaw = Math.atan2(-ax, -az) + o.ex; pitch = Math.atan2(ty - eye(p), d) + o.ey + (sp ? a.fall * d / (2 * sp * sp) : 0);
        const late = time - o.since > L.react, off = Math.abs(angle(Math.atan2(-ax, -az) - p.yaw)), wide = Math.atan2(0.55, d) + (melees ? 0.5 : 0.05 + (a.pellets ? 0.05 : 0)) + L.miss * RAD * 0.6;
        /* feet: keep the distance that suits the weapon, and don't stand still */
        if ((o.sideT -= dt) <= 0) { o.sideT = 0.5 + rnd(1.1); o.side = rnd() < 0.16 ? 0 : rnd() < 0.5 ? -1 : 1; if (rnd() < 0.08 && L.pay > 1) i.jump = true; }
        const close = d > range * 1.35 ? 1 : d < range * 0.55 && !melees ? -0.8 : 0;
        if (melees || a.act === 'flame' ? d > (melees ? a.reach * 0.7 : 4) : false) { i.mz = 1; i.mx = o.side * 0.35; i.run = d > 6; if (p.bump && p.ground) i.jump = true; if (d > 7 && !world.clear(p.x, p.y + 0.7, p.z, f.x, f.y + 0.7, f.z)) follow(p, dt, [f.x, f.y, f.z], false); }
        else { i.mz = close; i.mx = o.side; if (p.bump) { o.side = -o.side; o.sideT = 0.6; } if (a.type === 'sniper' && d > 14) { i.mx *= 0.25; i.crouch = o.side === 0; } }
        /* The one with the crate keeps walking, and nobody backs into the lava. */
        if (C && C.by === p) { const e = home(p.team); follow(p, dt, [e.x, e.y, e.z], false); i.run = true; }
        else if (Z && !inside(p) && d > 7 && o.side) { follow(p, dt, [Z.x, Z.y, Z.z], false); }
        else if (map.lava) { const m = Math.hypot(i.mx, i.mz) || 1, s = Math.sin(p.yaw), c = Math.cos(p.yaw), wx = (i.mx * c - i.mz * s) / m, wz = (-i.mx * s - i.mz * c) / m; if ([0.5, 1.1].some(k => world.hot(p.x + wx * k, p.y, p.z + wz * k))) { if (world.hot(p.x - wx * 0.8, p.y, p.z - wz * 0.8)) i.mx = i.mz = 0; else { i.mx = -i.mx; i.mz = -i.mz; o.side = -o.side; } } }
        if (p.kind === 'giant' && (p.stomp -= dt) <= 0 && d < 7 && p.ground) { p.stomp = 5 + rnd(3); i.jump = p.quake = true; }
        if (!p.kind && L.pay > 1 && o.duck <= 0 && d > 7 && d < 20 && p.run && rnd() < dt * 0.5) { o.duck = 0.5; } if (o.duck > 0) { o.duck -= dt; i.crouch = true; }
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
          const w = want(p), t = w || o.last || (hunt ? [hunt.x + rnd(-6, 6), hunt.y, hunt.z + rnd(-6, 6)] : pick(map.spots)); o.last = null; o.path = world.path(p.x, p.y, p.z, ...t, p.size > 1.5); o.i = 0; o.goal = time + (w ? 1.2 + rnd() : 14);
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
      const o = p.ai, i = p.in; if (to && (!o.path || time > (o.re || 0))) { o.path = world.path(p.x, p.y, p.z, ...to, p.size > 1.5); o.i = 0; o.re = time + 0.8; }
      i.mx = i.mz = 0; if (!o.path) return null;
      while (o.i < o.path.length && Math.hypot(o.path[o.i][0] - p.x, o.path[o.i][2] - p.z) < (o.i < o.path.length - 1 ? 0.18 : 0.42) && Math.abs(o.path[o.i][1] - p.y) < 1) o.i++;
      if (o.i >= o.path.length) { o.path = null; o.goal = 0; return null; }
      const n = o.path[o.i], dx = n[0] - p.x, dz = n[2] - p.z, w = Math.atan2(-dx, -dz), r = angle(w - p.yaw); i.mz = Math.cos(r); i.mx = -Math.sin(r); return w;
    };

    /* Where the mode, or what lies about, wants a bot to be. null: go wherever you like. */
    const near = (p, q) => Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(q.y - p.y);
    const want = p => {
      const o = p.ai, at = q => [q.x, q.y, q.z], role = p.id % 4;
      if (C) { if (C.by === p) return at(home(p.team)); if (C.by) { const mate = ally(p, C.by); return mate ? (role < 2 ? [C.by.x + rnd(-3, 3), C.by.y, C.by.z + rnd(-3, 3)] : null) : role < 3 ? at(C.by) : at(home(C.by.team)); } if (C.wait <= 0 && role < 3) return at(C); }
      const d = drops.find(d => d.down && near(p, d) < 22 && (p.id + d.id) % 3 === 0); if (d) return at(d);
      if (p.hp < p.max * 0.5 && !p.kind) { const h = items.find(i => i.k === 'health' && i.t <= 0 && near(p, i) < 16); if (h) return at(h); }
      if (Z && role < 3) return inside(p) ? (o.idle = !o.idle) ? [Z.x + rnd(-2, 2), Z.y, Z.z + rnd(-2, 2)] : null : at(Z);
      if (W && p.kind) { const l = foes(p).sort((a, b) => near(p, a) - near(p, b)); return l.length ? at(l[0]) : null; }
      if (W && me && !me.dead && role % 2 && near(p, me) > 9) return [me.x + rnd(-4, 4), me.y, me.z + rnd(-4, 4)];
      return null;
    };

    /* ---------- the ground: lava, launch pads, things to pick up ---------- */
    const items = ladder ? [] : (map.items || []).map(([k, x, y, z], i) => ({ id: i, k, x, y, z, t: 0 })), drops = [], rains = [];
    const under = p => {
      if (map.lava && world.hot(p.x, p.y, p.z)) { const t = p.tag && time - p.tag.t < 6 ? p.tag : null; p.vy = 6.4; p.ground = false; say('burn', { p }); if (time > p.safe && !over) { hurt(p, p.kind === 'giant' ? 5 : waves && p.ai && !p.kind ? 7 : 24, t && t.by, t && t.w, { lava: true }); if (p.dead) return; } }
      for (const b of map.pads || []) if (p.ground && Math.abs(p.y - b.y) < 0.4 && Math.hypot(p.x - b.x, p.z - b.z) < b.r + 0.1) {
        const top = Math.max(b.y, b.to[1]) + (b.up || 1.5), t = Math.sqrt(2 * (top - b.y) / GRAVITY) + Math.sqrt(2 * (top - b.to[1]) / GRAVITY); p.vy = Math.sqrt(2 * GRAVITY * (top - b.y)); p.vx = (b.to[0] - b.x) / t; p.vz = (b.to[2] - b.z) / t; p.ground = false; p.fly = t + 0.15; p.slideT = 0; count(p, 'pads'); say('pad', { p, b });
        if (p.ai && p.ai.path) { const k = p.ai.path.findIndex((n, i) => i >= p.ai.i && Math.hypot(n[0] - b.to[0], n[2] - b.to[2]) < 1.2 && Math.abs(n[1] - b.to[1]) < 1); if (k >= 0) p.ai.i = k; else { p.ai.path = null; p.ai.goal = 0; } }
      }
    };
    const grant = (p, k) => {
      if (k === 'armor') p.armor = 100; else if (k === 'rage') p.rage = 14; else if (k === 'fast') p.fast = 16; else if (k === 'coins') pay(p, PAY.supply);
      else if (k === 'scan') { for (const q of foes(p)) q.mark = 7; } else if (k === 'rain') rains.push({ p, n: 10, t: 0.4 });
      say('perk', { p, k });
    };
    const lying = dt => {
      for (const i of items) { if (i.t > 0) { i.t -= dt; continue; } for (const p of ps) if (!p.dead && !p.kind && Math.hypot(p.x - i.x, p.z - i.z) < 0.9 && Math.abs(p.y - i.y) < 1.2 && (i.k === 'health' ? p.hp < p.max - 1 : p.armor < 60)) { if (i.k === 'health') p.hp = Math.min(p.max, p.hp + 50); else p.armor = Math.min(100, p.armor + 50); i.t = 24; say('item', { p, k: i.k, i }); break; } }
      if (map.drops && !ladder && (dropT -= dt) <= 0) { dropT = 34 + rnd(10); const l = map.drops.filter(([x, , z]) => !drops.some(d => d.x === x && d.z === z)); if (l.length) { const [x, y, z] = pick(l), d = { id: serial++, x, y, z, up: 26, k: pick(SUPPLY), down: false, life: 45 }; drops.push(d); say('drop', { d }); } }
      for (const d of [...drops]) {
        if (!d.down) { d.up -= dt * 4.6; if (d.up <= 0) { d.up = 0; d.down = true; say('landed', { d }); } else continue; }
        const p = ps.find(p => !p.dead && !p.kind && Math.hypot(p.x - d.x, p.z - d.z) < 1.35 && Math.abs(p.y - d.y) < 1.4);
        if (p) { drops.splice(drops.indexOf(d), 1); if (!p.human && d.k === 'coins') d.k = 'armor'; count(p, 'supplies'); medal(p, 'supply'); say('supply', { p, d }); grant(p, d.k); } else if ((d.life -= dt) <= 0) { drops.splice(drops.indexOf(d), 1); say('faded', { d }); }
      }
      for (const r of [...rains]) if ((r.t -= dt) <= 0) { r.t = 0.28; if (r.n-- <= 0) { rains.splice(rains.indexOf(r), 1); continue; } const l = foes(r.p), q = l.length && pick(l), w = { a: { blast: 95, size: 4.4, type: 'gear' }, item: ARSENAL.LOAN.gear }; if (!q) r.n++; else shots.push({ id: serial++, type: 'rocket', p: r.p, g: w, x: q.x + rnd(-1.6, 1.6), y: q.y + 26, z: q.z + rnd(-1.6, 1.6), vx: 0, vy: -32, vz: 0, fall: 0, life: 2, size: 4.4, blast: 95, dmg: 0, bounce: 0, head: 1, spin: 0 }); }
    };
    let dropT = 18;
    /* A giant lands: everyone on the ground nearby is thrown off their feet. Jump, and it passes under you. */
    const stomp = p => { say('quake', { p, x: p.x, y: p.y, z: p.z, size: 7 }); for (const q of foes(p)) { const x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z) || 1; if (d < 7 && q.ground && Math.abs(q.y - p.y) < 1) { const k = 1 - d / 7 * 0.6; q.vx += x / d * 7 * k; q.vz += z / d * 7 * k; q.vy = 5 * k; q.ground = false; hurt(q, 60 * k, p, gun(p), { from: [p.x, p.z], dir: [x / d, 0.6, z / d], quake: true }); } } };

    /* ---------- the crate to carry ---------- */
    const home = t => ({ x: map.base[0] * (t ? -1 : 1), y: map.base[2] || 0, z: map.base[1] * (t ? -1 : 1) });
    const C = mode === 'crate' ? { x: map.heart[0], y: map.heart[1], z: map.heart[2], by: null, home: true, back: 0, wait: 6, caps: [0, 0], ci: Math.floor(rnd(CATALOG.CRATES.length)) } : null;
    const haul = dt => {
      const reset = w => { Object.assign(C, { x: map.heart[0], y: map.heart[1], z: map.heart[2], by: null, home: true, back: 0, wait: w }); };
      if (C.by) {
        const p = C.by; p.mark = 0.3;
        if (p.dead) { const h = world.ray(p.x, p.y + 0.5, p.z, 0.0001, -1, 0.0001, 40); Object.assign(C, { x: p.x, y: h ? Math.max(0, p.y + 0.5 - h.t) : 0, z: p.z, by: null, home: false, back: 14 }); if (world.hot(C.x, C.y, C.z)) { reset(1); say('crateback', {}); } else say('dropped', { p }); return; }
        C.x = p.x; C.y = p.y; C.z = p.z; const h = home(p.team);
        if (Math.hypot(h.x - p.x, h.z - p.z) < 2.4 && Math.abs(h.y - p.y) < 1.5) { C.caps[p.team]++; pay(p, PAY.run); p.xp += p === me ? 50 : 0; count(p, 'runs'); medal(p, 'run'); say('run', { p, team: p.team }); reset(5); check(); }
        return;
      }
      if (C.wait > 0) { if ((C.wait -= dt) <= 0) say('crateup', {}); return; }
      if (!C.home && (C.back -= dt) <= 0) { reset(0.5); say('crateback', {}); return; }
      let b = null, q = 1.3; for (const p of ps) if (!p.dead && Math.abs(p.y - C.y) < 1.4) { const d = Math.hypot(p.x - C.x, p.z - C.z); if (d < q) { q = d; b = p; } } if (b) { C.by = b; C.home = false; say('taken', { p: b }); }
    };

    /* ---------- the ring to stand in ---------- */
    const Z = mode === 'hold' ? { i: 0, x: 0, y: 0, z: 0, r: 3.4, t: RING, pts: [0, 0], who: -1, both: false } : null;
    const ring = i => { const l = map.rings; Z.i = i % l.length; [Z.x, Z.y, Z.z] = l[Z.i]; Z.t = RING; Z.who = Z.last = -1; }; if (Z) ring(0);
    const inside = p => Math.hypot(p.x - Z.x, p.z - Z.z) < Z.r && Math.abs(p.y - Z.y) < 1.7;
    const holding = dt => {
      if ((Z.t -= dt) <= 0) { ring(Z.i + 1); say('moved', {}); }
      const n = [0, 0]; for (const p of ps) if (!p.dead && inside(p)) n[p.team]++; const who = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1; Z.both = n[0] > 0 && n[1] > 0;
      if (who !== Z.who) { Z.who = who; if (who >= 0 && who !== Z.last) { Z.last = who; say('held', { team: who }); } }
      if (who >= 0) { Z.pts[who] += dt; if (me && !me.dead && me.team === who && inside(me)) { count(me, 'hold', dt); me.xp += dt * 3; me.coins += dt; } check(); }
    };

    /* ---------- waves ---------- */
    const W = waves ? { n: 0, cleared: 0, queue: [], rest: 5, left: 0, boss: null } : null;
    const horde = dt => {
      const them = ps.filter(p => p.kind), us = ps.filter(p => !p.kind), giant = them[them.length - 1];
      if (W.rest > 0) {
        if ((W.rest -= dt) > 0) return; const n = ++W.n, c = Math.min(26, 5 + n * 2); W.queue = Array.from({ length: c }, (_, i) => n > 3 && i % 6 === 5 ? 'tank' : n > 1 && i % 4 === 2 ? 'runner' : 'plain');
        if (n % 5 === 0) { giant.max = 0; birth(giant); W.boss = giant; say('giant', { p: giant }); } else W.boss = null; say('wave', { n, count: c });
      }
      let up = them.filter(p => !p.dead).length; const most = Math.min(7, 2 + W.n);
      for (const p of them) if (p.dead && p !== giant && (p.back -= dt) <= 0 && W.queue.length && up < most) { up++; p.kind = W.queue.shift(); birth(p); p.ai.goal = 0; }
      const alive = them.filter(p => !p.dead).length; W.left = W.queue.length + alive; if (W.boss && W.boss.dead) W.boss = null;
      if (us.every(p => p.dead)) return finish();
      if (!W.left) {
        W.cleared = W.n; W.boss = null; for (const p of us) { count(p, 'waves'); pay(p, PAY.wave); if (p.dead) p.back = Math.min(p.back, 0.4); else { p.hp = p.max; for (const g of p.guns) g.ammo = g.a.mag || 0; } } if (me) medal(me, 'wave');
        say('cleared', { n: W.n }); if (W.n >= M.goal) return finish(); W.rest = 8;
      }
    };

    /* ---------- things in flight ---------- */
    const fly = dt => {
      for (const s of [...shots]) {
        s.life -= dt; s.vy -= s.fall * dt; s.spin += dt; let l = Math.hypot(s.vx, s.vy, s.vz) * dt, done = false; const v = Math.hypot(s.vx, s.vy, s.vz) || 1, d = [s.vx / v, s.vy / v, s.vz / v];
        const grenade = s.type === 'frag' || s.type === 'smoke', w = world.ray(s.x, s.y, s.z, ...d, l + 0.06), wt = w ? w.t : Infinity, wn = w && [w.nx, w.ny, w.nz], wc = w && (w.box.tint || w.box.c); let q = null, qt = l, head = false;
        if (!grenade) for (const e of ps) { if (e === s.p || e.dead || ally(e, s.p)) continue; const h = touch(e, s.x, s.y, s.z, ...d, s.blast ? 0.12 : 0.07); if (h && h.t < Math.min(qt, wt)) { qt = h.t; q = e; head = h.head; } }
        if (q) { s.x += d[0] * qt; s.y += d[1] * qt; s.z += d[2] * qt; const n = s.dmg && hurt(q, s.dmg * (head ? s.head : 1), s.p, s.g, { head, from: [s.x - d[0] * 3, s.z - d[2] * 3], dir: d }); if (n) say('hit', { p: s.p, q, n, head, x: s.x, y: s.y, z: s.z, d }); s.p.shotsHit++; done = true; }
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
    const score = t => C ? C.caps[t] : Z ? Math.floor(Z.pts[t]) : W ? (t ? W.left : W.cleared) : teams ? ps.reduce((n, p) => n + (p.team === t ? p.kills : 0), 0) : 0;
    const rank = () => [...ps].sort((a, b) => (ladder ? b.stage - a.stage : 0) || b.kills - a.kills || a.deaths - b.deaths);
    const finish = () => {
      if (over) return; const r = rank(), s = [score(0), score(1)], won = W ? (W.cleared >= M.goal ? 0 : 1) : teams ? (s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1) : r[0].id, mine = me && (teams ? won === me.team : won === me.id), place = me ? r.indexOf(me) : -1;
      const bonus = !me ? 0 : W ? W.cleared * 10 + (mine ? PAY.win * 1.5 : 0) : teams ? (mine ? PAY.win : won < 0 ? PAY.win / 2 : 0) : place === 0 ? PAY.win : (PAY.place[place - 1] || 0);
      over = { won, mine, place, draw: teams && won < 0, score: s, rank: r, bonus, coins: me ? Math.round((me.coins + bonus) * L.pay) : 0, xp: me ? Math.round((me.xp + 100 + (mine ? 150 : 0)) * L.pay) : 0, last: last && time - last.time < 0.5 ? last : null }; say('over', over);
    };
    const check = () => { if (over || W) return; if (teams ? score(0) >= M.goal || score(1) >= M.goal : ladder ? ps.some(p => p.stage >= ladder.length) : ps.some(p => p.kills >= M.goal)) finish(); };

    ps.forEach(p => { if (p.kind) p.back = 0; else birth(p); });
    return {
      stock: ladder || [...rack, ...belt, ...sheath, ...big, ARSENAL.LOAN.gear], mine: ['primary', 'sidearm', 'melee', 'gear'].map(s => loadout[s] || ARSENAL.LOAN[s]),
      world, map, mode: M, level: L, ps, me, shots, clouds, mines, events, ladder, teams, gun, eye, spreadOf, score, rank, finish, foes, sees, touch, items, drops, crate: C, ring: Z, waves: W, home, inside, give: grant,
      get time() { return time; }, get left() { return Math.max(0, M.time - time); }, get over() { return over; },
      /* Coins for what has been done so far, for leaving early. */
      earned: () => me ? Math.round(me.coins * L.pay) : 0, learned: () => me ? Math.round(me.xp * L.pay) : 0,
      step(dt) {
        time += dt; if (over) { for (const p of ps) p.vx = p.vz = 0; return; }
        for (const p of ps) { if (p.dead) { if (!p.kind && (p.back -= dt) <= 0) birth(p); continue; } if (p.ai) think(p, dt); act(p, dt); if (over) return; }
        fly(dt); lying(dt); if (C) haul(dt); if (Z) holding(dt); if (W) horde(dt); if (over) return; if (time >= M.time) finish();
      }
    };
  };
  return { MODES, LEVELS, PAY, COLORS, KINDS, RING, create };
})();
