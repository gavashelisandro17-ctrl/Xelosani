'use strict';
/* გვერდი, როგორც აპი: ფაილების სია, ხატულები და უინტერნეტოდ გახსნა (sw.js) */
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'); const { ROOT, load } = require('./load.js'), { stamp } = require('../app/stamp.js'), { start } = require('../server.js'); const read = f => fs.readFileSync(path.join(ROOT, f));

test('sw.js იმ ფაილებს ინახავს, რომლებიც თამაშს სჭირდება, და ვერსიაც ახალია', async () => {
  const { old, now, files } = stamp(); assert.equal(old, now, 'თამაში შეიცვალა: გაუშვი node app/stamp.js');
  const page = String(read('index.html')), css = String(read('css/game.css')), man = JSON.parse(read('manifest.webmanifest')), need = [...[...page.matchAll(/<(?:script|link)[^>]* (?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => !u.startsWith('data:')), ...[...css.matchAll(/url\(["']?([^"')]+)/g)].map(m => m[1]).filter(u => !u.startsWith('data:')).map(u => path.posix.join('css', u)), ...man.icons.map(i => i.src)]; assert.ok(need.length > 50); for (const f of need) assert.ok(files.includes(f), f);
  for (const i of man.icons) { const b = read(i.src); assert.equal(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), i.sizes, i.src); } assert.equal(read('icons/touch-180.png').readUInt32BE(16), 180);
  const s = await start(0, '127.0.0.1'); try { for (const f of ['sw.js', ...files]) { const r = await fetch(`http://127.0.0.1:${s.address().port}/${f}?x`), b = Buffer.from(await r.arrayBuffer()); assert.equal(r.status, 200, f); assert.ok(b.equals(read(f)), f); assert.match(r.headers.get('content-type'), { '.js': /^text\/javascript/, '.css': /^text\/css/, '.html': /^text\/html/, '.png': /^image\/png/, '.woff2': /^font\/woff2/, '.webmanifest': /^application\/manifest\+json/ }[path.extname(f)], f); } } finally { s.close(); s.closeAllConnections(); }
});

test('ვერსია ერთია: მეგობრები მას სათაურის ეკრანზე ადარებენ, Android კი განახლებისას კითხულობს', () => {
  const { run } = load(), v = run('App.V'), man = String(read('app/AndroidManifest.xml')); assert.match(v, /^\d+\.\d+$/); assert.equal(man.match(/versionName="([^"]+)"/)[1], v); assert.ok(+man.match(/versionCode="(\d+)"/)[1] >= 3);
});

test('დაყენებული თამაში უინტერნეტოდ იხსნება, ახალი ვერსია კი ძველს მთლიანად ცვლის', async () => {
  const HOME = 'https://example.org/game/', disk = new Map(), net = { on: 1, bad: '' }, asked = [];
  const caches = { open: async n => { const M = disk.get(n) || disk.set(n, new Map()).get(n), k = f => new URL(f, HOME).href; return { put: async (f, r) => { M.set(k(f), r); }, match: async f => M.get(k(f)) }; }, keys: async () => [...disk.keys()], delete: async n => disk.delete(n) };
  const boot = src => { const on = {}, box = { caches, URL, Error, location: new URL(HOME + 'sw.js'), skipped: 0, addEventListener: (k, f) => { on[k] = f; }, skipWaiting: () => { box.skipped++; }, fetch: async (q, o) => { const u = typeof q === 'string' ? q : q.url; asked.push([u, o?.cache]); if (!net.on) throw new TypeError('offline'); const f = u.split('?')[0]; return { ok: f !== net.bad, status: f === net.bad ? 404 : 200, body: f + src.length }; } }; vm.runInNewContext(src, box); const wait = async (k, e = {}) => { let p; on[k]({ ...e, waitUntil: q => { p = q; }, respondWith: q => { p = q; } }); return p; }; return { box, wait, get: u => wait('fetch', { request: { method: 'GET', url: u } }) }; };
  const src = String(read('sw.js')), n = stamp().files.length, A = boot(src); await A.wait('install'); assert.equal(asked.length, n); assert.ok(asked.every(([u, c]) => /\?[0-9a-f]{12}$/.test(u) && c === 'no-store')); await A.wait('activate');
  net.on = 0; for (const [u, f] of [['', 'index.html'], ['index.html', 'index.html'], ['js/main.js?v=3', 'js/main.js'], ['fonts/sans-latin.woff2', 'fonts/sans-latin.woff2']]) assert.equal((await A.get(HOME + u)).body, f + src.length);
  /* კავშირის შემოწმება, სხვისი მისამართი და გაგზავნა მას არ ეხება */ for (const u of [HOME + 'online', 'https://example.org/js/main.js', 'https://other.example/game/js/main.js']) assert.equal(await A.get(u), undefined, u); assert.equal(await A.wait('fetch', { request: { method: 'POST', url: HOME } }), undefined);
  /* ახალი ვერსია: ნახევრად ჩამოტვირთული არ ირთვება და ძველი რჩება */ net.on = 1; const next = src.replace(/V = '\w+'/, "V = '0123456789ab'") + ' '; net.bad = 'js/main.js'; await assert.rejects(boot(next).wait('install'), /js\/main\.js: 404/); net.on = 0; assert.equal((await A.get(HOME)).body, 'index.html' + src.length); net.on = 1; net.bad = ''; const B = boot(next); await B.wait('install'); await B.wait('message', { data: 'go' }); assert.equal(B.box.skipped, 1); await B.wait('activate'); assert.deepEqual([...disk.keys()], ['three-realms-0123456789ab']); net.on = 0; assert.equal((await B.get(HOME)).body, 'index.html' + next.length);
});

test('iPhone: დაყენების ღილაკი მხოლოდ იქ ჩანს, სადაც მუშაობს', () => {
  const { ctx, run } = load(); Object.assign(ctx, { top: ctx.window }); const ask = (o = {}) => { Object.assign(ctx, { O: { ios: true, home: false, ...o.app } }); run('Object.assign(App, O)'); ctx.location.protocol = o.p || 'https:'; ctx.top = o.top || ctx.window; ctx.claude = o.claude; return run('App.ask()'); };
  assert.equal(ask(), true); assert.equal(ask({ app: { ios: false } }), false); assert.equal(ask({ app: { home: true } }), false, 'უკვე დაყენებულია'); assert.equal(ask({ p: 'http:' }), false); assert.equal(ask({ claude: {} }), false); assert.equal(ask({ top: {} }), false);
  run('App.home = true'); ctx.document.fullscreenEnabled = true; assert.deepEqual([run('Full.can()'), run('Full.on()')], [false, true]); run('App.home = false'); assert.deepEqual([run('Full.can()'), run('Full.on()')], [true, false]);
});

test('iPhone-ის მთავარი ეკრანიდან გახსნილი თამაში ფაილს „Share“-ით ინახავს', async () => {
  const { ctx, run } = load(), got = []; ctx.File = File; ctx.navigator.canShare = o => o.files.length === 1; ctx.navigator.share = async o => { got.push(o.files[0]); if (got.length > 1) throw new DOMException('no', 'AbortError'); };
  run("App.home = true; Save.list = async () => [{ id: 'a', name: 'My World' }]; Save.read = async () => new Uint8Array([0x1f, 0x8b, 7])"); await run("Save.exportW('a')"); assert.equal(got[0].name, 'My-World.samskneli'); assert.deepEqual([...new Uint8Array(await got[0].arrayBuffer())], [0x1f, 0x8b, 7]); await assert.rejects(run("Save.exportW('a')"), { name: 'AbortError' });
});

test('ტელეფონის ეკრანი თამაშისას არ ქრება, ხმა კი ზარის მერე ბრუნდება', async () => {
  const { ctx, run } = load(), L = []; let bad = 0; ctx.navigator.wakeLock = { request: async k => { if (bad) { L.push('no'); throw new Error('no'); } L.push(k); const l = new EventTarget(); l.release = async () => { L.push('off'); l.dispatchEvent(new Event('release')); }; ctx.LOCK = l; return l; } }; const go = async s => { run(s); await run('App.awake()'); return L.splice(0).join(); };
  assert.equal(await go("G.mode = 'menu'"), ''); assert.equal(await go("G.mode = 'play'; UI.menuOn = 0"), 'screen'); assert.equal(await go(''), ''); assert.equal(await go('UI.menuOn = 1'), 'off'); assert.equal(await go('G.net = 1'), 'screen', 'მეგობრებთან პაუზაც თამაშია'); await ctx.LOCK.release(); L.length = 0; assert.equal(await go(''), 'screen', 'სისტემამ მოხსნა და თამაში ისევ იკავებს'); assert.equal(await go('document.hidden = true'), 'off'); bad = 1; run('document.hidden = false'); for (let i = 0; i < 9; i++) await run('App.awake()'); assert.equal(L.length, 6, 'აკრძალულს დაუსრულებლად არ ითხოვს');
  for (const [s, n] of [['interrupted', 1], ['suspended', 1], ['running', 0]]) { let k = 0; ctx.WAVE = { state: s, resume: async () => { k++; } }; run('Snd.ctx = WAVE; Snd.init()'); assert.equal(k, n, s); }
});

test('ეკრანი თითით არ დიდდება: ბრაუზერს მხოლოდ სიების გადაფურცვლა რჩება', () => {
  const view = String(read('index.html')).match(/<meta name="viewport" content="([^"]+)"/)[1].split(/,\s*/); for (const k of ['width=device-width', 'initial-scale=1', 'maximum-scale=1', 'user-scalable=no']) assert.ok(view.includes(k), k);
  const css = String(read('css/game.css')).replace(/\/\*[^]*?\*\//g, ''), R = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, s, b]) => s.trim().split(/\s*,\s*/).map(q => [q, b])), end = q => q.split(/[\s>~+]+/).pop(), act = b => b.match(/touch-action:\s*([^;]+)/)?.[1].trim();
  /* Safari ყოველ გადასაფურცლ ელემენტზე ათვლას თავიდან იწყებს: ვისაც თავისი წესი არ აქვს, იქ გვერდი ისევ დიდდება */
  const own = new Set(R.filter(([, b]) => act(b) === 'pan-y').map(([q]) => end(q))), rolls = R.filter(([, b]) => /overflow(-y)?:\s*(auto|scroll)/.test(b)).map(([q]) => q); assert.ok(rolls.length >= 7); for (const q of rolls) assert.ok(own.has(end(q)), q + ': touch-action: pan-y აკლია');
  for (const [q, b] of R) { const v = act(b); if (v && !q.startsWith('html.big')) assert.match(v, /^(none|pan-y)$/, q); } assert.ok(R.some(([q, b]) => q === 'html' && act(b) === 'none')); assert.ok(R.some(([q, b]) => q === 'html.big' && /^manipulation !important$/.test(act(b))), 'უკვე გადიდებული გვერდი თითებით უნდა დაპატარავდეს');
  /* 16 პიქსელზე პატარა ტექსტის ველზე iPhone გვერდს თავისით ადიდებს */ for (const q of ['.fld input', '#say input']) assert.ok(R.some(([s, b]) => s === q && +b.match(/font-size:\s*(\d+)px/)?.[1] >= 16), q);
});

test('iPhone: სწრაფი შეხებები გვერდს არ ადიდებს, ღილაკები კი თითო შეხებაზე ზუსტად ერთხელ იჭირება', () => {
  const { ctx, run, tell } = load(), eye = { scale: 1, width: 390, addEventListener: (k, f) => { eye.see = f; } }, html = ctx.document.documentElement; let t = 1e5, big = null; Object.assign(ctx, { performance: { now: () => t }, visualViewport: eye, getComputedStyle: e => ({ overflowY: e.roll ? 'auto' : 'visible' }) }); html.clientWidth = 390; html.classList.toggle = (k, v) => { if (k === 'big') big = v; };
  const mk = (kind, up = null, o = {}) => { const e = { kind, n: 0, value: '', scrollHeight: 50, clientHeight: 50, parentElement: up, isConnected: true, matches: () => kind === 'text', closest: q => kind === (q.startsWith('#c') ? 'field' : 'button') ? e : null, click() { e.n++; }, ...o }; return e; };
  const send = (k, target, pts, all = pts) => { const e = { target, cancelable: true, off: 0, preventDefault() { e.off = 1; e.defaultPrevented = true; }, changedTouches: pts.map(([clientX, clientY]) => ({ clientX, clientY })), touches: all }; tell(k, e); return e.off; };
  /* შეხება: რა შეჩერდა დასაწყისში და ბოლოს */ const tap = (e, x = 50, y = 50, wait = 80) => { t += wait; const a = send('touchstart', e, [[x, y]]); t += 30; return [a, send('touchend', e, [[x, y]], [])].join(''); }, rest = () => { t += 2000; };
  const go = mk('button'), field = mk('field'), text = mk('text'), list = mk('list', null, { roll: 1, scrollHeight: 900, clientHeight: 200, scrollTop: 0 }), row = mk('button', list), bar = mk('range', list, { type: 'range', value: '0.5' });
  run('App.still()'); assert.equal(tap(go) + tap(go), '0000', 'სხვა ბრაუზერებში ყველაფერი ძველებურია'); ctx.ongesturestart = null; run('App.still()'); rest();
  assert.equal(tap(go), '00'); assert.equal(go.n, 0, 'პირველს თვითონ ბრაუზერი აჭერს'); for (let i = 1; i < 6; i++) { assert.equal(tap(go), '11'); assert.equal(go.n, i); } rest(); assert.equal(tap(go), '00'); assert.equal(go.n, 5); rest();
  for (let i = 0; i < 3; i++) assert.equal(tap(field)[0], '1', 'თამაშის არე მთლიანად ჩვენია'); rest(); assert.equal(tap(text) + tap(text), '0000', 'ტექსტში სიტყვა ორი შეხებით ირჩევა'); rest();
  assert.equal(send('touchstart', go, [[90, 90]], [[50, 50], [90, 90]]), 1); assert.equal(send('touchmove', go, [[95, 95]], [[50, 50], [95, 95]]), 1); send('touchend', go, [[95, 95]], []); for (const k of ['gesturestart', 'gesturechange', 'gestureend']) assert.equal(send(k, go, [[0, 0]]), 1, k); rest();
  /* სია: სხვაგან დადებულ თითს გადაფურცვლა შეუძლია; იმავე ადგილას განმეორებულს სია ჩვენი ხელით მიჰყვება */ assert.equal(tap(row), '00'); assert.equal(tap(row, 50, 150), '01'); assert.equal(row.n, 1); assert.equal(tap(row, 50, 150), '11'); assert.equal(row.n, 2); t += 80; assert.equal(send('touchstart', row, [[50, 150]]), 1); send('touchmove', row, [[50, 110]]); send('touchmove', row, [[50, 90]]); send('touchend', row, [[50, 90]], []); assert.deepEqual([list.scrollTop, row.n], [60, 2]);
  /* მოძრავ სიას შეხება მხოლოდ აჩერებს; კოდით ერთხელ გადაწეული სია მოძრავი არაა */ tell('scroll', {}); t += 20; tell('scroll', {}); assert.equal(tap(row, 50, 90, 40), '01'); assert.equal(row.n, 2); t += 80; assert.equal(send('touchstart', row, [[50, 90]]), 0, 'და მაშინვე ისევ იფურცლება'); send('touchend', row, [[50, 20]], []); rest(); tap(row); tell('scroll', {}); assert.equal(tap(row, 50, 150, 60), '01'); assert.equal(row.n, 3); rest();
  /* სანამ თითი ეკრანზეა, სიას თავიდან ხატავენ: ახალი ღილაკი იმავე ადგილასაა */ const old = mk('button'); tap(go); t += 60; send('touchstart', old, [[50, 50]]); old.isConnected = false; ctx.document.elementFromPoint = () => go; go.n = 0; send('touchend', old, [[50, 50]], []); assert.deepEqual([old.n, go.n], [0, 1]); go.n = 5; rest();
  /* სლაიდერი */ assert.equal(tap(bar) + tap(bar), '0001'); t += 80; assert.equal(send('touchstart', bar, [[50, 50]]), 0); bar.value = '0.6'; assert.equal(send('touchend', bar, [[55, 50]], []), 0, 'გადაწეული სლაიდერი თავის საქმეს ამთავრებს'); rest();
  /* გვერდი უკვე გადიდებულია: არაფერი იკრძალება, სანამ არ დაპატარავდება */ eye.scale = 1.8; eye.width = 216; eye.see(); assert.equal(big, true); assert.equal(tap(field) + tap(go) + tap(go), '000000'); assert.equal(send('gesturestart', go, [[0, 0]]), 0); eye.scale = 1; eye.width = 390; eye.see(); assert.equal(big, false); rest(); assert.equal(tap(go) + tap(go), '0011');
});

test('ღია ჩატს თამაშზე შეხება ხურავს და სხვას არაფერს აკეთებს', () => {
  const { ctx, run } = load(), on = {}; ctx.CV = { addEventListener: (k, f) => { on[k] = f; }, setPointerCapture() {} }; run("Input.init(CV); G.mode = 'play'; UI.outside = UI.touchMode = UI.stick = Snd.init = () => 0; UI.el.say = { hidden: false }; globalThis.N = 0; Online.talk = v => { N++; UI.el.say.hidden = !v; }");
  const tap = () => { on.pointerdown({ pointerType: 'touch', clientX: 900, clientY: 300, pointerId: 1, preventDefault() {} }); return [run('N'), run('Input.taps.size')]; }; assert.deepEqual(tap(), [1, 0]); assert.deepEqual(tap(), [1, 1]);
});

test('ახალი ვერსია თავისით ირთვება: მაშინვე იძებნება, თამაშს არ წყვეტს და გვერდს ზედიზედ არ ახლებს', async () => {
  const { ctx, run } = load(), L = [], on = {}, box = new Map(), got = (...a) => assert.deepEqual(L.splice(0), a), reg = { addEventListener: (k, f) => { on[k] = f; }, update: async () => { L.push('update'); throw new Error('offline'); } }; ctx.navigator.serviceWorker = { controller: {}, addEventListener: (k, f) => { on[k] = f; }, register: async f => { L.push(f); return reg; } };
  ctx.location.protocol = 'https:'; ctx.location.reload = () => { L.push('reload'); }; ctx.document.readyState = 'complete'; ctx.sessionStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => { box.set(k, String(v)); } }; run('App.home = false; App.keep()'); await new Promise(setImmediate); got('sw.js', 'update');
  const w = reg.installing = { state: 'installing', addEventListener: (k, f) => { w.f = f; }, postMessage: m => { L.push(m); } }; on.updatefound(); w.f(); got(); w.state = 'installed'; w.f(); got('go');
  run("G.mode = 'play'; Menu.k = null"); on.controllerchange(); got(); run("G.mode = 'menu'; Menu.k = 'title'; App.renew()"); got('reload'); on.controllerchange(); got(); box.set('renew', String(Date.now() - 2e5)); on.controllerchange(); got('reload'); ctx.sessionStorage = null; on.controllerchange(); got('reload');
});
