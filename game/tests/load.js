'use strict';
/* თამაშის ფაილები ბრაუზერის გარეშე. ყველა ფაილი ერთ საერთო არეში სრულდება, ზუსტად როგორც <script>-ებით;
   ეკრანის ნაცვლად ჩუმი შემცვლელები დგას, ამიტომ წესები, ბრძოლა და გენერაცია Node-შიც მოწმდება. */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const files = () => [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const quiet = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : t[k] ?? (t[k] = quiet()), apply: () => undefined, set: (t, k, v) => { t[k] = v; return true; } });

function load() {
  const el = () => ({ style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, addEventListener() {}, setAttribute() {}, getContext: () => quiet(), querySelector: () => null, querySelectorAll: () => [] });
  const news = {}, box = { console, performance, setTimeout, clearTimeout, setInterval, clearInterval, structuredClone, CompressionStream, DecompressionStream, Blob, Response, TextEncoder, TextDecoder, URL, crypto, btoa, atob, location: { href: 'http://localhost/', protocol: 'http:', hash: '' }, requestAnimationFrame() {}, addEventListener() {}, removeEventListener() {}, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, navigator: {}, matchMedia: () => ({ matches: false, addEventListener() {} }), document: { hidden: false, documentElement: el(), body: el(), createElement: el, addEventListener(k, f) { (news[k] ??= []).push(f); }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null } };
  box.window = box; box.globalThis = box; const ctx = vm.createContext(box);
  for (const f of files()) new vm.Script(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f }).runInContext(ctx);
  /* tell: ბრაუზერის ამბავი, მაგალითად visibilitychange */ return { ctx, tell: (k, e = {}) => { for (const f of news[k] || []) f(e); }, run: (code, name = 'test') => new vm.Script(code, { filename: name }).runInContext(ctx) };
}

/* სათამაშო მდგომარეობა ხატვის გარეშე */
/* bare: სამყაროს გარეშე, მაგალითად სტუმრისთვის, რომელიც მას მასპინძლისგან მიიღებს */
async function sim({ size = 'small', seed = 7, diff = 'normal', hero, luck = 1, bare = 0 } = {}) {
  const L = load(); L.ctx.OPT = { size, seed, diff, hero, bare };
  /* შემთხვევითობაც მეორდება, რომ ცდის შედეგი ყოველთვის ერთი იყოს */
  L.ctx.LUCK = luck; L.run('{ let s = LUCK * 7919 >>> 0; Math.random = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }');
  await L.run(`(async () => {
    artObjects(); artCreatures(); artFx();
    G.R = { cam: { x: 0, y: 0, w: 640, h: 360 }, dropChunks() {}, dirty() {}, sees: () => false, chunks: new Map(), q: null, lost: 0 }; G.cam = G.R.cam;
    G.light = { dyn: [], cur: null, at: () => 1, add() {}, lum: () => 1 }; G.light.cur = G.light.dyn; G.sky = {};
    globalThis.LOG = []; for (const k of ['got','close','death','open','chest','talk','flash','fade','sleep','place','pillar','card','quest','questDone','boss','stick','sel','touchMode','key','msg','house']) UI[k] = (...a) => { LOG.push([k, ...a]); if (k === 'fade') a[1](); };
    globalThis.I0 = { x: 0, y: 0, ax: 0, ay: 0, exact: 1 }; Input.poll = () => I0;
    globalThis.step = n => { for (let i = 0; i < n; i++) { Game.tick(); Game.time += 1 / 60; } };
    /* სწორი მოედანი ცდებისთვის: ქვის იატაკი, ზემოთ ცარიელი */
    globalThis.arena = (x0 = G.w.meta.spawnX + 70, n = 90) => { const w = G.w, y0 = w.surf[x0 + (n >> 1)]; for (let x = x0; x < x0 + n; x++) for (let y = y0 - 34; y < y0 + 8; y++) { const i = y * w.w + x; w.tile[i] = y < y0 ? 0 : T.stone; w.wall[i] = 0; w.liq[i] = 0; w.data[i] = 0; } for (let x = x0; x < x0 + n; x++) w.surf[x] = y0; G.mobs = []; G.shots = []; G.drops = []; G.p.goto(x0 + 20, y0 - 1); G.p.vx = G.p.vy = 0; return { x0, y0, n }; };
    /* გამიზნე და გააკეთე */
    const REST = { x: 0, y: 0, use: 0, useP: 0, jump: 0, jumpP: 0, shield: 0, alt: 0, altP: 0, hookP: 0, healP: 0, manaP: 0, foodP: 0 };
    globalThis.act = (o, n = 1) => { for (let i = 0; i < n; i++) { Object.assign(I0, REST, o); if (i) for (const k in I0) if (k.length > 1 && k.endsWith('P')) I0[k] = 0; step(1); } Object.assign(I0, REST); };
    globalThis.hold = (k, n = 1, lv) => { G.p.inv.s[0] = SLOT(k, n, lv); G.p.sel = 0; G.p.inv.v++; };
    if (OPT.bare) return; const w = await Game.make({ size: OPT.size, seed: OPT.seed, name: 't', diff: OPT.diff, id: 't' }); Game.enter(w, OPT.hero || {});
  })()`); return L;
}
module.exports = { load, sim, files, ROOT };
