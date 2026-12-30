'use strict';
/* საერთო მუდმივები, მათემატიკა, შემთხვევითობა, ხმაური.
   ყველა ფაილი ჩვეულებრივი <script>-ია და ერთ სივრცეს იზიარებს: ასე თამაში პირდაპირ ფაილიდანაც იხსნება. */
const TILE = 16;                 // ერთი ბლოკი პიქსელებში
const TAU = Math.PI * 2;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const ramp01 = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const approach = (v, to, step) => v < to ? Math.min(v + step, to) : Math.max(v - step, to);
const turn = (a, b, step) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + clamp(d, -step, step); };
const mod = (a, n) => ((a % n) + n) % n;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const chance = p => Math.random() < p;
const pick = a => a[Math.floor(Math.random() * a.length)];

/* განმეორებადი შემთხვევითობა: ერთი და იგივე seed ერთსა და იმავე სამყაროს იძლევა */
class RNG {
  constructor(seed) { this.s = (seed >>> 0) || 1; }
  next() {
    let t = this.s = (this.s + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { a = Math.ceil(a); b = Math.floor(b); return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p) { return this.next() < p; }
  pick(a) { return a[Math.floor(this.next() * a.length)]; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}

const hash2 = (x, y, s = 0) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return (h ^ h >>> 16) >>> 0;
};
const hashf = (x, y, s = 0) => hash2(x, y, s) / 4294967296;
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/* გრადიენტული ხმაური; per ≤ 256 უკიდურესობების გარეშე გამეორებად ტექსტურას იძლევა */
class Noise {
  constructor(seed) {
    const r = new RNG(seed), b = Uint8Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = r.int(0, i), t = b[i]; b[i] = b[j]; b[j] = t; }
    this.p = new Uint8Array(512).map((_, i) => b[i & 255]);
  }
  at(x, y, per = 256) {
    const p = this.p, xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const x0 = mod(xi, per), y0 = mod(yi, per), x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const g = (h, a, b) => { switch (h & 7) { case 0: return a + b; case 1: return a - b; case 2: return b - a; case 3: return -a - b; case 4: return a * 1.41; case 5: return -a * 1.41; case 6: return b * 1.41; default: return -b * 1.41; } };
    const a = g(p[p[x0] + y0], xf, yf), b = g(p[p[x1] + y0], xf - 1, yf);
    const c = g(p[p[x0] + y1], xf, yf - 1), d = g(p[p[x1] + y1], xf - 1, yf - 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  fbm(x, y, oct = 3, per = 256) {
    let s = 0, a = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += this.at(x, y, per) * a; n += a; a *= .5; x *= 2; y *= 2; per = Math.min(256, per * 2); }
    return s / n;
  }
  ridge(x, y, oct = 3) {
    let s = 0, a = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += (1 - Math.abs(this.at(x, y)) * 2) * a; n += a; a *= .5; x *= 2; y *= 2; }
    return s / n;
  }
}

/* თამაშის საერთო მდგომარეობა */
const G = {
  mode: 'boot',            // boot | menu | play
  paused: false,
  w: null, p: null,        // სამყარო და მოთამაშე
  mobs: [], npcs: [], shots: [], drops: [], fx: [], texts: [], falls: [],
  boss: null, tick: 0, shake: 0, slow: 0,
  net: 0,                  // 0 მარტო | 1 მასპინძელი | 2 სტუმარი
  mates: [], tgt: null,    // მეგობრების გმირები; ვის უყურებს ახლა მტერი
};
/* ბოსი, რომელსაც მე ვებრძვი: ონლაინში შეიძლება მეგობარი შორს იბრძოდეს */
const bossNear = () => G.boss && (!G.net || !G.p || dist(G.boss.x, G.boss.y, G.p.x, G.p.y) < 1800) ? G.boss : null;
/* უახლოესი ცოცხალი გმირი: ჩემი ან მეგობრის */
const heroNear = (x, y) => { let b = G.p, bd = b && !b.dead ? dist(x, y, b.cx, b.cy) : 1e9; for (const q of G.mates) { if (q.dead) continue; const d = dist(x, y, q.cx, q.cy); if (d < bd) { bd = d; b = q; } } return b; };
/* კადრში: გავიდა თუ არა n ნაბიჯი. ნელ ეკრანზე ერთ კადრში რამდენიმე ნაბიჯია, ამიტომ ნაშთით შემოწმება ზოგჯერ აცდებოდა */
const every = n => Math.floor(G.tick / n) !== Math.floor(G.tickP / n);
