/* Game rules for the browser version: a JavaScript port of Assets/Game/Core. No drawing code here.
   Ground coordinates: x = east, z = north. Yaw 0 = north, clockwise. */
const Core = (() => {
  const TICK = 1 / 30, MAX_LEVEL = 20;
  const PLAYER = { speed: 6, radius: 0.4, jump: 7, gravity: 20, respawn: 5 };
  const LEASH = 26, PLAYABLE = 100, VILLAGE = 22, WATER = -0.6;
  const LAKE = { x: 55, z: -45, r: 14 };

  const ABILITIES = {
    slash: { name: 'დარტყმა', range: 2.5, cooldown: 0.7, mult: 1, mana: 0 },
    firebolt: { name: 'ცეცხლი', range: 18, cooldown: 3, mult: 2.2, mana: 12 },
    heal: { name: 'განკურნება', range: 0, cooldown: 9, heal: 0.35, mana: 20 },
  };
  const MOBS = {
    slime: { name: 'მწვანე ლორწო', level: 1, hp: 55, power: 6, xp: 20, speed: 2.5, radius: 0.6, aggro: 5, interval: 1.6, respawn: 12 },
    wolf: { name: 'ტყის მგელი', level: 3, hp: 150, power: 11, xp: 45, speed: 5.2, radius: 0.7, aggro: 9, interval: 1.5, respawn: 18 },
    golem: { name: 'ქვის გოლემი', level: 6, hp: 1100, power: 26, xp: 300, speed: 3.2, radius: 1.5, aggro: 11, interval: 2.2, respawn: 60 },
  };
  const CAMPS = [
    { kind: 'slime', x: 38, z: 24, r: 12, count: 7 },
    { kind: 'wolf', x: -58, z: 8, r: 15, count: 6 },
    { kind: 'golem', x: -5, z: 78, r: 13, count: 1 },
  ];
  const QUESTS = [
    { title: 'ლორწოების შემოსევა', hint: 'სოფლის ჩრდილო-აღმოსავლეთით', target: 'slime', count: 8, xp: 100 },
    { title: 'მგლების ხროვა', hint: 'დასავლეთის ტყეში', target: 'wolf', count: 8, xp: 150 },
    { title: 'ქვის გული', hint: 'შორს, ჩრდილოეთით', target: 'golem', count: 1, xp: 400 },
  ];

  const xpToNext = l => 60 * l;
  const len = (x, z) => Math.sqrt(x * x + z * z);
  const dist = (a, b) => len(a.x - b.x, a.z - b.z);
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const random = seed => () => {       // small seeded generator, same numbers on every device
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  class WorldMap {
    constructor(seed) {
      this.seed = seed;
      const rng = random(seed), props = this.props = [];
      props.push({ kind: 'well', x: 0, z: 0, r: 1.4, scale: 1, yaw: 0 }, { kind: 'lake', x: LAKE.x, z: LAKE.z, r: LAKE.r, scale: 1, yaw: 0 });
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + Math.PI / 6;
        props.push({ kind: 'house', x: Math.sin(a) * 14, z: Math.cos(a) * 14, r: 3.4, scale: 1, yaw: a + Math.PI });
      }
      for (let tries = 0, placed = 0; placed < 260 && tries < 5000; tries++) {
        const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * (PLAYABLE + 8), rock = rng() < 0.25, scale = 0.8 + rng() * 0.7, yaw = rng() * 6.28;
        const p = { x: Math.sin(a) * d, z: Math.cos(a) * d };
        if (d < VILLAGE + 3 || dist(p, LAKE) < LAKE.r * 1.5 || Math.abs(d - PLAYABLE) < 3.5) continue;
        if (CAMPS.some(c => dist(p, c) < c.r) || props.some(o => dist(p, o) < o.r + 3.5)) continue;
        props.push({ kind: rock ? 'rock' : 'tree', ...p, r: (rock ? 1 : 0.5) * scale, scale, yaw });
        placed++;
      }
    }

    height(x, z) {
      const d = len(x, z);
      let h = ((this.noise(x * 0.035, z * 0.035) - 0.35) * 9 + (this.noise(x * 0.11 + 50, z * 0.11) - 0.5) * 1.6) * smooth(VILLAGE, 48, d);
      h += smooth(PLAYABLE - 4, PLAYABLE + 25, d) * 26;
      const lake = len(x - LAKE.x, z - LAKE.z);
      h *= smooth(LAKE.r * 1.3, LAKE.r * 2, lake);
      return h - 3 * (1 - smooth(LAKE.r * 0.6, LAKE.r * 1.2, lake));
    }

    /** Moves e to (x, z), pushed out of obstacles and kept inside the world. */
    move(e, x, z) {
      for (const o of this.props) {
        const dx = x - o.x, dz = z - o.z, min = o.r + e.radius, d = len(dx, dz);
        if (d >= min) continue;
        if (d < 1e-4) { x = o.x + min; z = o.z; } else { x = o.x + dx * min / d; z = o.z + dz * min / d; }
      }
      const d = len(x, z);
      if (d > PLAYABLE) { x *= PLAYABLE / d; z *= PLAYABLE / d; }
      e.x = x; e.z = z;
    }

    noise(x, z) {
      const xi = Math.floor(x), zi = Math.floor(z), u = smooth(0, 1, x - xi), v = smooth(0, 1, z - zi);
      const h = (i, j) => this.hash(i, j);
      const a = h(xi, zi) + (h(xi + 1, zi) - h(xi, zi)) * u, b = h(xi, zi + 1) + (h(xi + 1, zi + 1) - h(xi, zi + 1)) * u;
      return a + (b - a) * v;
    }

    hash(x, z) {
      let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(this.seed, 69069)) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
      return ((h ^ (h >>> 16)) & 0xffff) / 65535;
    }
  }

  class World {
    constructor(seed = 1) {
      this.rng = random(seed + 1000);
      this.map = new WorldMap(seed);
      this.entities = [];
      this.events = [];      // what happened; the reader empties it
      this.nextId = 1;
      for (const c of CAMPS) for (let i = 0; i < c.count; i++) {
        const t = MOBS[c.kind], a = this.rng() * 6.283, d = c.count === 1 ? 0 : Math.sqrt(this.rng()) * c.r * 0.85;
        const m = this.add({ kind: c.kind, mob: t, name: t.name, level: t.level, hp: t.hp, maxHp: t.hp, power: t.power, radius: t.radius,
          state: 'idle', timer: 0, attack: 0, attackers: new Set(), yaw: this.rng() * 6.283 });
        this.map.move(m, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d);
        m.home = { x: m.x, z: m.z }; m.wander = m.home;
        this.place(m, m.x, m.z);
      }
    }

    add(e) {
      Object.assign(e, { id: this.nextId++, x: 0, z: 0, px: 0, pz: 0, air: 0, pair: 0, vy: 0, sinceCombat: 999, bank: 0, respawnIn: 0, yaw: e.yaw || 0 });
      this.entities.push(e);
      return e;
    }
    find(id) { return this.entities.find(e => e.id === id) || null; }
    place(e, x, z) { e.x = e.px = x; e.z = e.pz = z; }

    // ---- commands
    addPlayer(name, saved) {
      const p = this.add({ kind: 'player', name, radius: PLAYER.radius, level: 1, xp: 0, quest: 0, questCount: 0, input: { x: 0, z: 0 }, cd: { slash: 0, firebolt: 0, heal: 0 } });
      const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
      if (saved) {
        p.level = Math.max(1, int(saved.level, MAX_LEVEL));
        p.xp = int(saved.xp, xpToNext(p.level) - 1);
        p.quest = int(saved.quest, QUESTS.length);
        if (QUESTS[p.quest]) p.questCount = int(saved.questCount, QUESTS[p.quest].count - 1);
      }
      this.applyLevel(p);
      this.spawn(p);
      return p;
    }
    spawn(p) { const a = Math.PI + (this.rng() - 0.5); this.place(p, Math.sin(a) * 5, Math.cos(a) * 5); p.yaw = 0; }

    setMove(p, x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) x = z = 0;
      const l = len(x, z);
      if (l > 1) { x /= l; z /= l; }
      p.input.x = x; p.input.z = z;
    }
    jump(p) { if (p.hp > 0 && p.air <= 0) { p.vy = PLAYER.jump; return true; } return false; }

    cast(p, id, targetId) {
      const a = ABILITIES[id];
      if (!a || p.hp <= 0 || p.cd[id] > 0) return false;
      if (p.mana < a.mana) return this.fail(p, 'მანა არ გყოფნის');
      let t = p;
      if (!a.heal) {
        t = this.find(targetId);
        if (!t || !t.mob || t.hp <= 0) return this.fail(p, 'მტერი ახლოს არ არის');
        if (dist(p, t) - t.radius > a.range) return this.fail(p, 'მიუახლოვდი მტერს');
      }
      p.mana -= a.mana;
      p.cd[id] = a.cooldown;
      this.events.push({ type: 'cast', source: p, target: t, ability: id });
      if (a.heal) {
        const n = Math.min(p.maxHp - p.hp, Math.floor(p.maxHp * a.heal));
        p.hp += n;
        this.events.push({ type: 'heal', source: p, target: p, amount: n });
      } else {
        p.yaw = Math.atan2(t.x - p.x, t.z - p.z);
        t.attackers.add(p.id);
        this.hit(p, t, a.mult);
      }
      return true;
    }
    fail(p, text) { this.events.push({ type: 'error', source: p, target: p, text }); return false; }

    // ---- simulation
    tick() {
      const dt = TICK;
      for (const e of this.entities) {
        e.px = e.x; e.pz = e.z; e.pair = e.air;
        if (e.hp <= 0) { if ((e.respawnIn -= dt) <= 0) this.respawn(e); continue; }
        e.sinceCombat += dt;
        if (e.mob) this.tickMob(e, dt); else this.tickPlayer(e, dt);
      }
    }

    tickPlayer(p, dt) {
      for (const k in p.cd) p.cd[k] = Math.max(0, p.cd[k] - dt);
      if (len(p.input.x, p.input.z) > 0.01) {
        this.map.move(p, p.x + p.input.x * PLAYER.speed * dt, p.z + p.input.z * PLAYER.speed * dt);
        p.yaw = Math.atan2(p.input.x, p.input.z);
      }
      if (p.air > 0 || p.vy > 0) {
        p.air += p.vy * dt; p.vy -= PLAYER.gravity * dt;
        if (p.air <= 0) p.air = p.vy = 0;
      }
      p.mana = Math.min(p.maxMana, p.mana + 3 * dt);
      this.regen(p, p.sinceCombat > 5 ? 0.06 : 0.005, dt);
    }

    tickMob(m, dt) {
      m.attack -= dt; m.timer -= dt;
      if (m.state === 'idle') {
        this.regen(m, 0.05, dt);
        const seen = this.nearestPlayer(m, m.mob.aggro);
        if (seen) return this.chase(m, seen);
        if (m.timer <= 0) {
          const a = this.rng() * 6.283, d = this.rng() * 4;
          m.timer = 3 + this.rng() * 5;
          m.wander = { x: m.home.x + Math.sin(a) * d, z: m.home.z + Math.cos(a) * d };
        }
        this.step(m, m.wander, 0.35, 0.3, dt);
      } else if (m.state === 'chase') {
        const t = this.find(m.target);
        if (!t || t.hp <= 0 || len(t.x, t.z) < VILLAGE || dist(m, m.home) > LEASH) {
          m.state = 'return'; m.timer = 12; m.attackers.clear();
          return;
        }
        const reach = m.radius + t.radius + 0.9;
        this.step(m, t, 1, reach * 0.9, dt);
        m.yaw = Math.atan2(t.x - m.x, t.z - m.z);
        if (dist(m, t) <= reach && m.attack <= 0) { m.attack = m.mob.interval; this.hit(m, t, 1); }
      } else {
        this.regen(m, 0.3, dt);
        this.step(m, m.home, 1.3, 0.5, dt);
        if (m.timer <= 0) this.place(m, m.home.x, m.home.z);
        if (dist(m, m.home) < 1) { m.state = 'idle'; m.hp = m.maxHp; m.wander = m.home; }
      }
    }

    step(m, to, speed, stopAt, dt) {
      const dx = to.x - m.x, dz = to.z - m.z, d = len(dx, dz);
      let mx = 0, mz = 0;
      if (d > stopAt) {
        const s = Math.min(m.mob.speed * speed * dt, d - stopAt) / d;
        mx = dx * s; mz = dz * s; m.yaw = Math.atan2(dx, dz);
      }
      for (const o of this.entities) {
        if (o === m || !o.mob || o.hp <= 0) continue;
        const ax = m.x - o.x, az = m.z - o.z, l = len(ax, az), over = m.radius + o.radius - l;
        if (over <= 0) continue;
        const s = Math.min(over, 2 * dt);
        if (l < 1e-4) mx += m.id < o.id ? s : -s; else { mx += ax / l * s; mz += az / l * s; }
      }
      this.map.move(m, m.x + mx, m.z + mz);
    }

    chase(m, t) { m.state = 'chase'; m.target = t.id; m.attack = Math.max(m.attack, 0.5); }

    hit(from, to, mult) {
      const crit = !from.mob && this.rng() < 0.1;
      const amount = Math.max(1, Math.round(from.power * mult * (0.9 + 0.2 * this.rng()) * (crit ? 1.5 : 1)));
      to.hp = Math.max(0, to.hp - amount);
      from.sinceCombat = to.sinceCombat = 0;
      this.events.push({ type: 'damage', source: from, target: to, amount, crit });
      if (to.hp === 0) this.die(from, to);
      else if (to.mob && to.state !== 'chase') this.chase(to, from);
    }

    die(killer, e) {
      e.respawnIn = e.mob ? e.mob.respawn : PLAYER.respawn;
      e.air = e.vy = 0;
      this.events.push({ type: 'death', source: killer, target: e });
      if (!e.mob) return;
      for (const id of e.attackers) {
        const p = this.find(id);
        if (!p || p.hp <= 0 || dist(p, e) > 40) continue;
        this.gainXp(p, e.mob.xp);
        const q = QUESTS[p.quest];
        if (q && q.target === e.kind && ++p.questCount >= q.count) {
          p.quest++; p.questCount = 0;
          this.events.push({ type: 'quest', source: p, target: p, text: q.title });
          this.gainXp(p, q.xp);
        }
      }
      e.attackers.clear();
    }

    gainXp(p, xp) {
      if (p.level >= MAX_LEVEL) return;
      p.xp += xp;
      while (p.level < MAX_LEVEL && p.xp >= xpToNext(p.level)) {
        p.xp -= xpToNext(p.level); p.level++;
        this.applyLevel(p);
        this.events.push({ type: 'level', source: p, target: p, amount: p.level });
      }
      if (p.level >= MAX_LEVEL) p.xp = 0;
    }

    applyLevel(p) {
      const n = p.level - 1;
      p.hp = p.maxHp = 100 + 20 * n; p.mana = p.maxMana = 50 + 8 * n; p.power = 10 + 3 * n;
    }
    regen(e, rate, dt) {
      if (e.hp >= e.maxHp) { e.bank = 0; return; }
      e.bank += e.maxHp * rate * dt;
      const whole = Math.floor(e.bank);
      e.bank -= whole; e.hp = Math.min(e.maxHp, e.hp + whole);
    }
    nearestPlayer(m, range) {
      let best = null;
      for (const e of this.entities) {
        if (e.mob || e.hp <= 0 || len(e.x, e.z) < VILLAGE) continue;
        const d = dist(e, m);
        if (d < range) { range = d; best = e; }
      }
      return best;
    }
    respawn(e) {
      e.hp = e.maxHp; e.sinceCombat = 999;
      if (e.mob) { e.state = 'idle'; e.wander = e.home; this.place(e, e.home.x, e.home.z); }
      else { e.mana = e.maxMana; this.spawn(e); }
      this.events.push({ type: 'respawn', source: e, target: e });
    }
  }

  return { World, ABILITIES, MOBS, CAMPS, QUESTS, PLAYER, LAKE, TICK, MAX_LEVEL, PLAYABLE, VILLAGE, WATER, xpToNext, dist, len, smooth, random };
})();
if (typeof module !== 'undefined') module.exports = Core;
