'use strict';
/* შემთხვევითი მოთამაშე: ყველა ნივთს ხმარობს ყველა ადგილას და ღილაკებს უწესრიგოდ აჭერს.
   თამაში არ უნდა გაჩერდეს და არც უაზრო რიცხვები უნდა გაჩნდეს. */
const { test } = require('node:test'), assert = require('node:assert/strict'); const { sim } = require('./load.js');
const N = +process.env.ROUNDS || 150;

for (const seed of [3, 11, 29]) test(`შემთხვევითი თამაში, თესლი ${seed}`, async () => {
  const L = await sim({ seed, luck: seed, diff: ['easy', 'normal', 'hard'][seed % 3] }); L.ctx.N = N; const r = L.run(`(() => {
    const w = G.w, m = w.meta, p = G.p, K = Object.keys(ITEMS), bad = [], used = new Set(), seen = new Set(); let where = '', worst = 0;
    const spot = () => { for (let q = 0; q < 900; q++) { const x = randInt(20, w.w - 20), y = randInt(24, w.h - 24); if (!w.solid(x, y) && !w.solid(x, y - 1) && (w.solid(x, y + 1) || chance(.02))) return [x, y]; } return [m.spawnX, m.py - 1]; };
    const fin = o => Number.isFinite(o.x) && Number.isFinite(o.y) && Number.isFinite(o.vx ?? 0) && Number.isFinite(o.vy ?? 0);
    for (let r = 0; r < N && !bad.length; r++) {
      const [x, y] = spot(); p.goto(x, y); p.dead = 0; p.hpUp = randInt(0, 14); p.calc(); p.hp = p.maxhp; m.clock = Math.random(); G.won = 0; if (chance(.2)) m.wings[randInt(0, 6)] = chance(.6);
      for (let i = 0; i < 10; i++) { const k = K[(r * 10 + i) % K.length]; p.inv.s[i] = SLOT(k, Math.min(ITEMS[k].stack || 1, randInt(1, 30)), ITEMS[k].kind === 'melee' || ITEMS[k].kind === 'bow' ? randInt(0, 4) : 0); used.add(k); } p.inv.v++;
      if (chance(.4)) for (const s of ['head', 'body', 'legs', 'shield', 'hook']) { const L = K.filter(k => (ITEMS[k].slot || ITEMS[k].kind) === s); if (L.length) p.eq[s] = SLOT(pick(L), 1); } if (chance(.4)) p.eq.acc = [0, 1, 2, 3].map(() => { const L = K.filter(k => ITEMS[k].kind === 'acc'); return chance(.6) ? SLOT(pick(L), 1) : null; }); p.calc();
      if (chance(.5)) { const k = pick(Object.keys(MOBS).filter(k => !MOBS[k].boss)), M = Mobs.make(k, p.cx + rand(-160, 160), p.y); M.aggro = 600; } if (chance(.07) && !G.boss) { const k = pick(Object.keys(BOSS)); where = 'boss ' + k; Bosses.call(k, null); } if (chance(.05) && G.boss) G.boss.hp = 1;
      if (!G.pet && r > 3) { m.pet = { on: 1 }; Pet.make(p.cx, p.y); } if (chance(.4)) for (const k of ['coin', 'seed', 'dewdrop', 'wood']) Drops.add(p.cx + rand(-120, 120), p.y, k, 1);
      const o = {}; for (let t = 0; t < 130; t++) {
        if (t % 13 === 0) { p.sel = randInt(0, 9); const a = rand(TAU), d = rand(10, 90); Object.assign(o, { x: pick([-1, 0, 1]), y: pick([-1, 0, 0, 1]), ax: p.cx + Math.cos(a) * d, ay: p.cy + Math.sin(a) * d, use: chance(.75) ? 1 : 0, useP: 1, jump: chance(.4) ? 1 : 0, jumpP: 1, shield: chance(.15) ? 1 : 0, alt: chance(.2) ? 1 : 0, altP: chance(.3) ? 1 : 0, hookP: chance(.15) ? 1 : 0, healP: chance(.05) ? 1 : 0, foodP: chance(.05) ? 1 : 0, manaP: chance(.05) ? 1 : 0 }); }
        else { o.useP = o.jumpP = o.altP = o.hookP = o.healP = o.foodP = o.manaP = 0; }
        where = r + ' ' + (p.item ? p.item.k : '-') + ' ' + G.place; const t0 = performance.now(); act(o); worst = Math.max(worst, performance.now() - t0); seen.add(G.place);
      }
      if (![p, ...G.mobs, ...G.drops, ...G.shots, ...G.fx].every(fin)) bad.push('რიცხვი: ' + where + ' ' + JSON.stringify([p, ...G.mobs, ...G.drops, ...G.shots].filter(q => !fin(q)).map(q => q.k || 'hero'))); if (p.x < 0 || p.x > w.w * 16 || p.y > w.h * 16) bad.push('გმირი სამყაროს გარეთ: ' + where); if (p.hp !== p.hp || p.mpv !== p.mpv || p.coins !== p.coins) bad.push('გმირი: ' + where); if (p.inv.s.some(s => s && !(s.n > 0))) bad.push('ცარიელი ნივთი: ' + where); if (G.mobs.length > 120 || G.drops.length > 900) bad.push('ძალიან ბევრი: ' + G.mobs.length + ' ' + G.drops.length);
    }
    for (let i = 0; i < w.tile.length; i++) if (!TILES[w.tile[i]] || w.liq[i] > 255) { bad.push('უჯრა ' + i); break; }
    const z = Save.pack(w, Save.hero()), u = Save.unpack(z); if (u.w.tile.some((t, i) => t !== w.tile[i])) bad.push('შენახვა'); return { bad, used: used.size, all: K.length, seen: [...seen], worst: Math.round(worst) }; })()`), s = JSON.stringify(r);
  if (process.env.SHOW) console.log(s); assert.equal(JSON.stringify([...r.bad]), '[]', s); assert.ok(r.seen.length >= 6, s);
});
