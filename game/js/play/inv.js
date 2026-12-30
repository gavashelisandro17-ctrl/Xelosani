'use strict';
/* ინვენტარი და დამზადება */
class Inv {
  constructor(n = 40) { this.s = Array(n).fill(null); this.v = 0; }
  max(k) { return ITEMS[k].stack; }
  room(k, n = 1, lv) { const m = this.max(k); for (const s of this.s) if (!s || (s.k === k && s.n < m && !lv && !s.lv)) return true; return false; }
  /* აბრუნებს, რამდენი ვერ ჩაეტია */
  add(k, n = 1, lv) {
    const m = this.max(k), order = ITEMS[k].kind === 'mat' ? [...this.s.keys()].slice(10).concat([...this.s.keys()].slice(0, 10)) : [...this.s.keys()];
    if (!lv) for (const s of this.s) if (n > 0 && s && s.k === k && !s.lv && s.n < m) { const a = Math.min(n, m - s.n); s.n += a; n -= a; }
    for (const i of order) if (n > 0 && !this.s[i]) { const a = Math.min(n, m); this.s[i] = SLOT(k, a, lv); n -= a; } this.v++; return n;
  }
  count(k) { let c = 0; const g = groupOf(k); for (const s of this.s) if (s && g.includes(s.k)) c += s.n; return c; }
  take(k, n = 1) { const g = groupOf(k); for (const e of g) for (let i = this.s.length - 1; i >= 0; i--) { const s = this.s[i]; if (n > 0 && s && s.k === e) { const a = Math.min(n, s.n); s.n -= a; n -= a; if (!s.n) this.s[i] = null; } } this.v++; return n; }
  use(i, n = 1) { const s = this.s[i]; if (!s) return; s.n -= n; if (s.n <= 0) this.s[i] = null; this.v++; }
  sort() {
    const o = ['tool', 'melee', 'bow', 'magic', 'throw', 'ammo', 'hook', 'shield', 'armor', 'acc', 'use', 'summon', 'wing', 'potion', 'food', 'up', 'mat', 'tile', 'wall'], L = this.s.slice(10).filter(Boolean), M = []; for (const s of L) { const t = !s.lv && M.find(q => q.k === s.k && !q.lv && q.n < this.max(s.k)); if (t) { const a = Math.min(s.n, this.max(s.k) - t.n); t.n += a; s.n -= a; } if (s.n) M.push(s); }
    M.sort((a, b) => o.indexOf(ITEMS[a.k].kind) - o.indexOf(ITEMS[b.k].kind) || (ITEMS[b.k].rar - ITEMS[a.k].rar) || (a.k < b.k ? -1 : a.k > b.k ? 1 : b.n - a.n)); for (let i = 10; i < this.s.length; i++) this.s[i] = M[i - 10] || null; this.v++;
  }
}
const Craft = {
  st: new Set(), chests: [],
  /* რა სადგურები და ზანდუკებია ახლოს */
  scan(p = G.p, w = G.w) {
    const cx = Math.floor((p.x + p.w / 2) / 16), cy = Math.floor((p.y + p.h / 2) / 16), S = new Set(['']), C = []; for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 9; x <= cx + 9; x++) { const d = w.def(x, y); if (d.st && Math.abs(x - cx) < 7) S.add(d.st); if (d.chest && !(w.data[y * w.w + x] & 31)) { const c = w.chests.get(y * w.w + x); if (c && !c.fresh) C.push(c); } }
    if (S.has('campfire')) S.add('hearth'); this.st = S; this.chests = C; return S;
  },
  have(k) { let c = G.p.inv.count(k); const g = groupOf(k); for (const b of this.chests) for (const s of b.items) if (s && g.includes(s.k)) c += s.n; return c; },
  can(r) { return this.st.has(r.st) && r.need.every(([k, n]) => this.have(k) >= n); },
  pay(need, m = 1) { for (const [k, n] of need) { let left = G.p.inv.take(k, n * m); const g = groupOf(k); for (const b of this.chests) for (let i = 0; i < b.items.length && left > 0; i++) { const s = b.items[i]; if (s && g.includes(s.k)) { const a = Math.min(left, s.n); s.n -= a; left -= a; if (!s.n) b.items[i] = null; } } } },
  make(r, m = 1) {
    let k = 0; while (k < m && this.can(r)) { if (!G.p.inv.room(r.out, r.n)) { if (!k) UI.msg('ადგილი აღარ არის', 'bad'); break; } this.pay(r.need); const left = G.p.inv.add(r.out, r.n); if (left) Drops.add(G.p.cx, G.p.cy, r.out, left); k++; }
    if (k) { sfx('craft'); Quest.on('craft', r.out, k * r.n); G.stat.craft = (G.stat.craft || 0) + k; G.made.add(r.out); } return k;
  },
};
/* ნივთის აღწერა: სტრიქონები ეკრანისთვის */
const STN = { bench: 'დაზგა', furnace: 'ქურა', anvil: 'გრდემლი', hearth: 'კერა', cauldron: 'ჯადოსნური ქვაბი', loom: 'საქსოვი დაზგა', enamel: 'მინანქრის მაგიდა', qvevri: 'ქვევრი', forge: 'ცისმჭედლის ქურა', '': 'ხელით' };
const STTXT = { speed: ['სიჩქარე', 1], melee: ['ახლო ბრძოლის ზიანი', 1], ranged: ['შორი ბრძოლის ზიანი', 1], magic: ['ჯადოს ზიანი', 1], dmg: ['ზიანი', 1], jump: ['ხტომის სიმაღლე', 1], mine: ['თხრის სიჩქარე', 1], luck: ['იღბალი', 1], def: ['დაცვა', 0], crit: ['კრიტიკული შანსი', 2], hp: ['მაქს. სიცოცხლე', 0], mp: ['მაქს. მანა', 0], regen: ['სიცოცხლის აღდგენა', 3], mregen: ['მანის აღდგენა', 3], kb: ['უკუგდება', 1] };
const itemName = s => ITEMS[s.k].n + (s.lv ? ' +' + s.lv : '');
function itemLines(s) {
  const it = ITEMS[s.k], L = [], lv = s.lv || 0, up = 1 + lv * .06, pc = v => (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
  if (it.dmg && it.kind !== 'ammo') { const spd = it.ut < 14 ? 'ძალიან სწრაფი' : it.ut < 20 ? 'სწრაფი' : it.ut < 27 ? 'საშუალო სისწრაფე' : 'ნელი'; L.push([`${Math.round(it.dmg * up)} ზიანი`, 'num'], [spd, '']); } if (it.kind === 'ammo') L.push([`+${it.dmg} ზიანი ისარზე`.replace('ისარზე', it.am === 'arrow' ? 'მშვილდისთვის' : it.am === 'bullet' ? 'ხირიმისთვის' : 'შურდულისთვის'), 'num']);
  if (it.pick) L.push([`თხრის ძალა ${Math.round(it.pick * up)}`, 'num']); if (it.axe) L.push([`ჭრის ძალა ${Math.round(it.axe * up)}`, 'num']); if (it.mp && it.kind === 'magic') L.push([`${it.mp} მანა`, 'mana']); if (it.def) L.push([`+${it.def + lv} დაცვა`, 'num']); if (it.block) L.push([`იცავს დარტყმის ${Math.round(it.block * 100)}%-ს`, 'num']);
  if (it.kind === 'food' || it.kind === 'potion') { if (it.hp) L.push([`+${it.hp} სიცოცხლე`, 'good']); if (it.mp) L.push([`+${it.mp} მანა`, 'mana']); } if (it.kind === 'armor') { for (const k in it.st) if (STTXT[k]) L.push([`+${it.st[k]} ${STTXT[k][0]}`, 'good']); const S = SETS[it.set]; L.push([`კომპლექტი „${S.n}“: ${S.t}`, 'dim']); }
  if (it.kind === 'food' && it.st && it.t) for (const k in it.st) { const q = STTXT[k]; if (q) L.push([`${q[1] === 1 ? pc(it.st[k]) : '+' + it.st[k] + (q[1] === 2 ? '%' : '')} ${q[0]}, ${Math.round(it.t / 60)} წთ`, 'good']); } if (it.kind === 'potion' && it.t) L.push([`${Math.round(it.t / 60)} წუთი`, 'dim']);
  if (it.d) L.push([it.d, 'desc']); if (it.kind === 'mat') L.push(['მასალა', 'dim']); if (it.furn) L.push(['იდგმება სამყაროში', 'dim']); return L;
}
