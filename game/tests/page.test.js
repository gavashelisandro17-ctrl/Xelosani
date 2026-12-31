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
