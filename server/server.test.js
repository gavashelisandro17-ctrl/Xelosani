'use strict';
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp, phoneOf } = require('./server.js');
const { smsoffice } = require('./sms.js');

const open = [];
after(() => open.forEach(s => { s.close(); s.closeAllConnections(); }));
async function boot(opt = {}) {
  const sent = []; let t = Date.now();
  const app = createApp({ admins: ['555000001'], send: async (p, m) => { sent.push([p, m]); }, now: () => t, ...opt });
  await new Promise(r => app.listen(0, '127.0.0.1', r)); open.push(app);
  const base = `http://127.0.0.1:${app.address().port}`;
  const client = () => { let sid = ''; return async (url, body, headers = {}) => {
    const r = await fetch(base + url, body ? { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', cookie: sid, ...headers } } : { headers: { cookie: sid } });
    const c = r.headers.get('set-cookie'); if (c) sid = c.split(';')[0];
    return { s: r.status, c, ...(await r.json().catch(() => ({}))) };
  }; };
  const code = () => sent.at(-1)[1].match(/\d{6}/)[0];
  const join = async (phone, name = 'ნინო', password = 'paroli-123') => { const c = client(); await c('/api/code', { phone }); const r = await c('/api/confirm', { phone, name, password, code: code() }); assert.equal(r.s, 200); return c; };
  return { base, client, sent, code, join, skip: ms => { t += ms; } };
}

test('ნომრის ფორმატი', () => {
  assert.equal(phoneOf('+995 555 27 72 33'), '555277233');
  assert.equal(phoneOf('555-27-72-33'), '555277233');
  for (const b of ['', '322123456', '+7 9161234567', '55512', '+44 7911 123456', null]) assert.equal(phoneOf(b), null);
});

test('რეგისტრაცია, შესვლა, გასვლა', async () => {
  const a = await boot(), c = a.client();
  assert.equal((await c('/api/me')).user, null);
  assert.equal((await c('/api/code', { phone: '+995 555 11 22 33' })).s, 200);
  assert.equal(a.sent[0][0], '555112233');
  const r = await c('/api/confirm', { phone: '555112233', name: 'ნინო', password: 'paroli-123', code: a.code() });
  assert.deepEqual(r.user, { name: 'ნინო', phone: '555112233', admin: false });
  assert.match(r.c, /HttpOnly; SameSite=Lax/);
  assert.equal((await c('/api/me')).user.name, 'ნინო');
  await c('/api/logout', {}); assert.equal((await c('/api/me')).user, null);
  assert.equal((await c('/api/login', { phone: '555112233', password: 'araswori1' })).s, 401);
  assert.equal((await c('/api/login', { phone: '555999999', password: 'paroli-123' })).s, 401);
  assert.equal((await c('/api/login', { phone: '555112233', password: 'paroli-123' })).s, 200);
});

test('კოდი: არასწორი, ვადაგასული, ერთჯერადი, მცდელობის ლიმიტი', async () => {
  const a = await boot(), c = a.client(), phone = '555112233', name = 'ა', password = 'paroli-123';
  const wrong = x => x === '000000' ? '000001' : '000000';
  await c('/api/code', { phone }); const k = a.code();
  assert.equal((await c('/api/confirm', { phone, name, password: 'mokle', code: k })).s, 400);
  for (let i = 0; i < 5; i++) assert.equal((await c('/api/confirm', { phone, name, password, code: wrong(k) })).s, 400);
  assert.equal((await c('/api/confirm', { phone, name, password, code: k })).s, 400, '5 შეცდომის შემდეგ სწორი კოდიც აღარ მიიღება');
  a.skip(61e3); await c('/api/code', { phone }); a.skip(301e3);
  assert.equal((await c('/api/confirm', { phone, name, password, code: a.code() })).s, 400);
  await c('/api/code', { phone }); const ok = a.code();
  assert.equal((await c('/api/confirm', { phone: '555445566', name, password, code: ok })).s, 400, 'სხვა ნომრის კოდი');
  assert.equal((await c('/api/confirm', { phone, name, password, code: ok })).s, 200);
  assert.equal((await c('/api/confirm', { phone, name, password, code: ok, mode: 'reset' })).s, 400, 'კოდი ერთჯერადია');
});

test('SMS-ის ლიმიტები', async () => {
  const a = await boot({ dailySms: 7 }), c = a.client();
  assert.equal((await c('/api/code', { phone: '555112233' })).s, 200);
  assert.equal((await c('/api/code', { phone: '555112233' })).s, 429);
  for (let i = 0; i < 4; i++) { a.skip(61e3); assert.equal((await c('/api/code', { phone: '555112233' })).s, 200); }
  a.skip(61e3); assert.equal((await c('/api/code', { phone: '555112233' })).s, 429);
  for (const p of ['555000010', '555000011']) assert.equal((await c('/api/code', { phone: p })).s, 200);
  assert.equal((await c('/api/code', { phone: '555000012' })).s, 503);
  assert.equal(a.sent.length, 7);
});

test('პაროლის აღდგენა ძველ სესიებს ხურავს', async () => {
  const a = await boot(), phone = '555112233', old = await a.join(phone), c = a.client();
  a.skip(61e3); await c('/api/code', { phone });
  assert.equal((await c('/api/confirm', { phone, name: 'x', password: 'axali-12345', code: a.code() })).s, 409);
  a.skip(61e3); await c('/api/code', { phone });
  assert.equal((await c('/api/confirm', { phone, mode: 'reset', password: 'axali-12345', code: a.code() })).s, 200);
  assert.equal((await old('/api/me')).user, null);
  assert.equal((await a.client()('/api/login', { phone, password: 'paroli-123' })).s, 401);
  assert.equal((await a.client()('/api/login', { phone, password: 'axali-12345' })).s, 200);
});

test('პაროლის გამოცნობა იბლოკება', async () => {
  const a = await boot(); await a.join('555112233'); const c = a.client();
  for (let i = 0; i < 8; i++) assert.equal((await c('/api/login', { phone: '555112233', password: 'arasworia' + i })).s, 401);
  assert.equal((await c('/api/login', { phone: '555112233', password: 'paroli-123' })).s, 429);
});

test('შეკვეთები: ისტორია, სხვისი არ ჩანს, მფლობელი ხედავს ყველას', async () => {
  const a = await boot(), guest = a.client(), o = { name: 'გიო', phone: '+995 555 11 22 33', topic: 'ნაწილი', items: [['ნაწილი', 'ბაგირი']], note: '<b>x</b>' };
  assert.equal((await guest('/api/orders')).s, 401);
  assert.equal((await guest('/api/orders', o)).id, 1);
  assert.deepEqual(a.sent[0], ['555000001', 'Ga-Lift: შეკვეთა №1, ნაწილი, +995 555 11 22 33']);
  assert.equal((await guest('/api/orders', { ...o, name: '' })).s, 400);
  const me = await a.join('555112233'), other = await a.join('555445566', 'სხვა'), boss = await a.join('555000001', 'მფლობელი');
  await me('/api/orders', { ...o, topic: 'შეკეთება' });
  assert.deepEqual((await me('/api/orders')).orders.map(x => x.id), [2, 1], 'რეგისტრაციამდე გაგზავნილიც ჩანს');
  assert.deepEqual((await other('/api/orders')).orders, []);
  for (const u of [other, guest]) { assert.equal((await u('/api/admin/orders')).s, 403); assert.equal((await u('/api/admin/users')).s, 403); assert.equal((await u('/api/admin/order', { id: 1, status: 'done' })).s, 403); }
  assert.equal((await boss('/api/admin/orders')).orders.length, 2);
  assert.equal((await boss('/api/admin/order', { id: 2, status: 'done', price: '350', reply: 'მზადაა' })).s, 200);
  assert.equal((await boss('/api/admin/order', { id: 2, status: 'done', price: 'ბევრი' })).s, 400);
  const x = (await me('/api/orders')).orders[0]; assert.deepEqual([x.status, x.price, x.reply], ['done', 350, 'მზადაა']);
  assert.equal((await boss('/api/admin/users')).users.find(u => u.phone === '555112233').paid, 350);
});

test('სხვა საიტიდან მოთხოვნა და დახურული ფაილები', async () => {
  const a = await boot({ origin: 'https://ga-lift.ge' }), c = a.client();
  assert.equal((await c('/api/code', { phone: '555112233' }, { origin: 'https://evil.example' })).s, 403);
  assert.equal((await c('/api/code', { phone: '555112233' }, { 'Content-Type': 'text/plain' })).s, 403);
  for (const f of ['/server/server.js', '/.env', '/data/ga-lift.db', '/js/demo.js', '/package.json', '/js/../server/server.js', '/js/%2e%2e/.env'])
    assert.equal(await new Promise(r => http.get({ port: new URL(a.base).port, host: '127.0.0.1', path: f }, x => { x.resume(); r(x.statusCode); })), 404, f);
  assert.equal((await fetch(a.base + '/')).status, 200);
  assert.equal((await fetch(a.base + '/js/app.js')).status, 200);
  assert.equal((await c('/api/orders', { note: 'x'.repeat(40000) })).s, 413);
});

test('SMS ვერ გაიგზავნა: შეცდომა ჩანს და ხელახლა ცდა შეიძლება', async () => {
  let bad = true; const a = await boot({ send: async () => { if (bad) throw new Error('x'); } }), c = a.client();
  assert.equal((await c('/api/code', { phone: '555112233' })).s, 502); bad = false;
  assert.equal((await c('/api/code', { phone: '555112233' })).s, 200);
});

test('smsoffice ადაპტერი', async () => {
  let got; const s = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { got = Object.fromEntries(new URLSearchParams(b)); r.end(JSON.stringify(got.key === 'ok' ? { Success: true, ErrorCode: 0 } : { Success: false, ErrorCode: 500 })); }); });
  await new Promise(r => s.listen(0, r)); open.push(s); const url = `http://127.0.0.1:${s.address().port}/`;
  await smsoffice({ key: 'ok', sender: 'Ga-Lift', url })('555112233', 'კოდი 1');
  assert.deepEqual(got, { key: 'ok', sender: 'Ga-Lift', destination: '995555112233', content: 'კოდი 1', urgent: 'true' });
  await assert.rejects(smsoffice({ key: 'no', sender: 'x', url })('555112233', 'x'), /500/);
});
