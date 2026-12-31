'use strict';
/* აპის ქსელის ნაწილი (app/src): ტელეფონი სერვერია, სხვა ტელეფონთან რეკავს და იმავე Wi-Fi-ზე თამაშებს პოულობს.
   Android აქ არ სჭირდება, Java კი აუცილებელია: თუ javac არ არის, ცდა გამოტოვებულია */
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawn, spawnSync } = require('node:child_process');
const { files, rooms, nap } = require('./talk.js'), { start } = require('../server.js'), { ROOT } = require('./load.js'); const env = { ...process.env, JAVA_TOOL_OPTIONS: '', _JAVA_OPTIONS: '' }, skip = spawnSync('javac', ['-version'], { env }).error ? 'javac არ არის' : false; let dir, srv; const live = new Set();
const bench = (...a) => { const p = spawn('java', ['-cp', dir, 'ge.samskneli.threerealms.Bench', ...a], { env, stdio: ['pipe', 'pipe', 'inherit'] }), L = p.L = []; let s = ''; live.add(p); p.stdout.on('data', d => { s += d; const q = s.split('\n'); s = q.pop(); L.push(...q); }); p.say = t => p.stdin.write(t + '\n'); p.until = async f => { for (let i = 0; i < 800; i++) { const l = L.find(f); if (l) return l; await nap(10); } throw new Error('ვერ დაველოდეთ: ' + JSON.stringify(L)); }; return p; };
before(() => { if (skip) return; dir = fs.mkdtempSync(path.join(os.tmpdir(), 'realms-')); const S = path.join(ROOT, 'app/src/ge/samskneli/threerealms'), r = spawnSync('javac', ['-nowarn', '-Xlint:-options', '--release', '8', '-encoding', 'UTF-8', '-d', dir, ...['Ws', 'Lan', 'Air'].map(n => path.join(S, n + '.java')), path.join(ROOT, 'app/test/Bench.java')], { env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); });
after(() => { srv?.close(); srv?.closeAllConnections?.(); for (const p of live) p.kill(); if (dir) fs.rmSync(dir, { recursive: true, force: true }); });

test('ტელეფონის სერვერი ზუსტად ისე ლაპარაკობს, როგორც server.js', { skip }, async () => { const p = bench('serve', ROOT), port = +(await p.until(l => l.startsWith('port '))).slice(5); await files(port); await rooms(port); p.kill(); });

test('ტელეფონი სხვა სერვერთან რეკავს, წერს და იღებს', { skip }, async () => {
  srv = await start(0, '127.0.0.1'); const port = String(srv.address().port), H = bench('dial', '127.0.0.1', port), a = bench('dial', '127.0.0.1', port); await Promise.all([H, a].map(p => p.until(l => l === 'open'))); H.say('Habcde:secret'); await H.until(l => l.startsWith('text O')); a.say('Jabcde'); const id = (await a.until(l => l.startsWith('text O'))).slice(6), long = 'ა'.repeat(4000);
  await H.until(l => l === 'text +' + id); H.say('M{"t":"' + long + '"}'); await a.until(l => l === 'text M{"t":"' + long + '"}'); a.say('S{"x":1}'); await H.until(l => l === `text S${id}:{"x":1}`); a.say('close'); await H.until(l => l === 'text -' + id); await a.until(l => l === 'gone'); H.say('Q'); H.say('close'); await H.until(l => l === 'gone');
});

test('იმავე Wi-Fi-ზე გახსნილი თამაში თავისით იპოვება', { skip: skip || (!Object.values(os.networkInterfaces()).flat().some(a => a.family === 'IPv4' && !a.internal) && 'ქსელი არ არის') }, async () => {
  const port = String(20000 + process.pid % 20000), a = bench('air', port), b = bench('air', port); a.say('look 1'); b.say('card {"code":"k7m3x","port":8321}'); const l = await a.until(q => q.startsWith('found ')); assert.match(l, /^found [\d.]+ \{"code":"k7m3x","port":8321\}$/);
  /* თამაში დაიხურა: აღარავინ იძახის */ b.say('card '); await nap(1300); const n = a.L.length; await nap(1500); assert.equal(a.L.length, n);
});
