'use strict';
/* server.js: რომელ ფაილებს აძლევს და როგორ აკავშირებს მეგობრებს */
const { test } = require('node:test'), assert = require('node:assert/strict'); const { start, address, games } = require('../server.js'), { get, files, rooms, nap } = require('./talk.js');

test('სერვერი მხოლოდ თამაშის ფაილებს აძლევს', async () => {
  const s = await start(0, '127.0.0.1'), port = s.address().port; await files(port); const z = await get(port, '/js/main.js', { 'accept-encoding': 'gzip' }), f = await get(port, '/js/main.js'); assert.equal(z.h['content-encoding'], 'gzip'); assert.ok(z.n < f.n); assert.equal((await get(port, '/js/main.js', { 'if-none-match': f.h.etag })).code, 304); await new Promise(k => s.close(k));
});

test('სერვერი ერთი კოდის მოთამაშეებს აკავშირებს, გაწყვეტილს აბრუნებს და უცხო გვერდს არ უშვებს', async () => {
  const s = await start(0, '127.0.0.1'); await rooms(s.address().port); await nap(60); assert.equal(games.size, 1); await new Promise(k => { s.close(k); s.closeAllConnections?.(); }); assert.equal(games.size, 0);
});

test('შუამავლის უკან მდგომი მისამართი მხოლოდ ახლო შუამავალს ეჯერება', () => { assert.equal(address('10.1.2.3', '5.5.5.5, 7.7.7.7'), '7.7.7.7'); assert.equal(address('::ffff:127.0.0.1', '7.7.7.7'), '7.7.7.7'); assert.equal(address('8.8.8.8', '7.7.7.7'), '8.8.8.8'); assert.equal(address('172.32.0.1', '7.7.7.7'), '172.32.0.1'); assert.equal(address('127.0.0.1', undefined), '127.0.0.1'); });
