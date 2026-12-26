'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, randomInt, createHash, createHmac, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');
const MIN = 60e3, DAY = 864e5;
const STATUS = ['new', 'accepted', 'work', 'done', 'cancelled'];
const TOPICS = ['შეკეთება', 'მომსახურება', 'მონტაჟი', 'მოდერნიზაცია', 'ნაწილი'];
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', webp: 'image/webp', woff2: 'font/woff2' };
/* მხოლოდ ეს ფაილები ჩანს გარედან. js/demo.js განზრახ აკრძალულია. */
const PUBLIC = /^\/(index\.html|(css|js|img|fonts|vendor)\/(?!.*\.\.)[\w./-]+\.(css|js|webp|woff2))$/;

class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }
const sha = s => createHash('sha256').update(s).digest('hex');
const derive = promisify(scrypt);
const hash = async p => { const salt = randomBytes(16); return salt.toString('hex') + ':' + (await derive(p, salt, 64)).toString('hex'); };
const same = async (p, h) => { const [s, k] = h.split(':'); return timingSafeEqual(await derive(p, Buffer.from(s, 'hex'), 64), Buffer.from(k, 'hex')); };
/* ქართული მობილური: 5XXXXXXXX. სხვა ქვეყნებში SMS არ იგზავნება. */
const phoneOf = v => { const d = String(v ?? '').replace(/\D/g, '').replace(/^995(?=5\d{8}$)/, ''); return /^5\d{8}$/.test(d) ? d : null; };
const needPhone = v => phoneOf(v) ?? (() => { throw new Fail(400, 'ჩაწერეთ ქართული მობილურის ნომერი: 9 ციფრი, იწყება 5-ით.'); })();
const text = (v, max) => (typeof v === 'string' ? v : '').trim().slice(0, max);

function createApp({ file = ':memory:', send, admins = [], origin = '', secure = false, proxy = false, dailySms = 200, now = Date.now } = {}) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, phone TEXT UNIQUE NOT NULL, name TEXT NOT NULL, pass TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, until INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS codes(phone TEXT PRIMARY KEY, code TEXT NOT NULL, until INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS log(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, who TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS log_i ON log(kind, who, at);
    CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, phone TEXT NOT NULL, name TEXT NOT NULL,
      topic TEXT NOT NULL, address TEXT NOT NULL, items TEXT NOT NULL, note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', price INTEGER, reply TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS orders_u ON orders(user_id, id);`);
  const q = (sql, ...a) => db.prepare(sql).get(...a);
  const rows = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const secret = randomBytes(32);
  const mac = (phone, code) => createHmac('sha256', secret).update(phone + ':' + code).digest('hex');
  const count = (kind, who, span) => q('SELECT count(*) n FROM log WHERE kind = ? AND who = ? AND at > ?', kind, who, now() - span).n;
  const note = (kind, who) => run('INSERT INTO log(kind, who, at) VALUES(?, ?, ?)', kind, who, now());
  const clean = () => { run('DELETE FROM log WHERE at < ?', now() - DAY); run('DELETE FROM codes WHERE until < ?', now()); run('DELETE FROM sessions WHERE until < ?', now()); };
  const pub = u => u && { name: u.name, phone: u.phone, admin: admins.includes(u.phone) };
  const order = o => ({ ...o, items: JSON.parse(o.items) });
  const dummy = hash(randomBytes(16).toString('hex'));

  const login = (res, id) => {
    const t = randomBytes(32).toString('hex');
    run('INSERT INTO sessions VALUES(?, ?, ?)', sha(t), id, now() + 30 * DAY);
    res.setHeader('Set-Cookie', `sid=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure ? '; Secure' : ''}`);
  };

  const api = {
    'GET /api/me': ({ user }) => ({ user: pub(user) ?? null }),

    /* პასუხი ერთნაირია, რეგისტრირებულია ნომერი თუ არა */
    'POST /api/code': async ({ body, ip }) => {
      const phone = needPhone(body.phone);
      clean();
      if (count('sms', phone, MIN)) throw new Fail(429, 'კოდი უკვე გაიგზავნა. ახლის მოთხოვნა ერთ წუთში შეგიძლიათ.');
      if (count('sms', phone, DAY) >= 5 || count('smsip', ip, 60 * MIN) >= 10) throw new Fail(429, 'ძალიან ბევრი მოთხოვნაა. სცადეთ მოგვიანებით ან დაგვირეკეთ.');
      if (count('smsall', '*', DAY) >= dailySms) throw new Fail(503, 'SMS დროებით ვერ იგზავნება. დაგვირეკეთ, გთხოვთ.');
      const code = String(randomInt(1e6)).padStart(6, '0');
      note('sms', phone); note('smsip', ip); note('smsall', '*');
      run('INSERT OR REPLACE INTO codes VALUES(?, ?, ?, 0)', phone, mac(phone, code), now() + 5 * MIN);
      try { await send(phone, `Ga-Lift: თქვენი კოდია ${code}`); }
      catch (e) {
        console.error('SMS ვერ გაიგზავნა:', e.message);
        run('DELETE FROM codes WHERE phone = ?', phone); run("DELETE FROM log WHERE kind = 'sms' AND who = ? AND at > ?", phone, now() - MIN);
        throw new Fail(502, 'SMS ვერ გაიგზავნა. სცადეთ ხელახლა ან დაგვირეკეთ.');
      }
      return { ok: true };
    },

    'POST /api/confirm': async ({ body, res }) => {
      const phone = needPhone(body.phone), reset = body.mode === 'reset', name = text(body.name, 80), pw = body.password;
      if (!reset && !name) throw new Fail(400, 'ჩაწერეთ სახელი.');
      if (typeof pw !== 'string' || pw.length < 8 || pw.length > 200) throw new Fail(400, 'პაროლი მინიმუმ 8 სიმბოლო უნდა იყოს.');
      const c = q('SELECT * FROM codes WHERE phone = ?', phone);
      if (!c || c.until < now() || c.tries >= 5) throw new Fail(400, 'კოდს ვადა გაუვიდა. მოითხოვეთ ახალი.');
      run('UPDATE codes SET tries = tries + 1 WHERE phone = ?', phone);
      if (!timingSafeEqual(Buffer.from(c.code), Buffer.from(mac(phone, String(body.code ?? ''))))) throw new Fail(400, 'კოდი არასწორია. გადაამოწმეთ SMS.');
      run('DELETE FROM codes WHERE phone = ?', phone);
      const had = q('SELECT id FROM users WHERE phone = ?', phone);
      if (had && !reset) throw new Fail(409, 'ეს ნომერი უკვე რეგისტრირებულია. შედით ან აღადგინეთ პაროლი.');
      if (!had && reset) throw new Fail(404, 'ამ ნომრით ანგარიში არ არსებობს. დარეგისტრირდით.');
      const h = await hash(pw);
      let id = had?.id;
      if (had) { run('UPDATE users SET pass = ? WHERE id = ?', h, id); run('DELETE FROM sessions WHERE user_id = ?', id); run("DELETE FROM log WHERE kind = 'bad' AND who = ?", phone); }
      else {
        id = run('INSERT INTO users(phone, name, pass, at) VALUES(?, ?, ?, ?)', phone, name, h, now()).lastInsertRowid;
        run('UPDATE orders SET user_id = ? WHERE user_id IS NULL AND phone = ?', id, phone);
      }
      login(res, id);
      return { user: pub(q('SELECT * FROM users WHERE id = ?', id)) };
    },

    'POST /api/login': async ({ body, ip, res }) => {
      const phone = needPhone(body.phone);
      if (count('bad', phone, 15 * MIN) >= 8 || count('bad', ip, 15 * MIN) >= 30) throw new Fail(429, 'ძალიან ბევრი მცდელობაა. სცადეთ 15 წუთში ან აღადგინეთ პაროლი SMS-ით.');
      note('bad', phone); note('bad', ip);
      const u = q('SELECT * FROM users WHERE phone = ?', phone);
      const ok = await same(typeof body.password === 'string' ? body.password.slice(0, 200) : '', u?.pass ?? await dummy);
      if (!u || !ok) throw new Fail(401, 'ნომერი ან პაროლი არასწორია.');
      run("DELETE FROM log WHERE kind = 'bad' AND who = ?", phone);
      login(res, u.id);
      return { user: pub(u) };
    },

    'POST /api/logout': ({ token, res }) => {
      if (token) run('DELETE FROM sessions WHERE token = ?', sha(token));
      res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
      return { ok: true };
    },

    'GET /api/orders': ({ user }) => {
      if (!user) throw new Fail(401, 'ჯერ შედით ანგარიშში.');
      return { orders: rows('SELECT id, topic, address, items, note, status, price, reply, at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 200', user.id).map(order) };
    },

    'POST /api/orders': ({ body, user, ip }) => {
      const name = text(body.name, 80), phone = text(body.phone, 30);
      if (!name || phone.replace(/\D/g, '').length < 9) throw new Fail(400, 'საჭიროა სახელი და ტელეფონის ნომერი.');
      if (!TOPICS.includes(body.topic)) throw new Fail(400, 'აირჩიეთ, რა გჭირდებათ.');
      if (count('order', ip, 60 * MIN) >= 20) throw new Fail(429, 'ძალიან ბევრი განაცხადია. დაგვირეკეთ, გთხოვთ.');
      note('order', ip);
      const items = (Array.isArray(body.items) ? body.items : []).slice(0, 40).map(i => [text(i?.[0], 40), text(i?.[1], 200)]).filter(i => i[1]);
      const id = Number(run('INSERT INTO orders(user_id, phone, name, topic, address, items, note, at) VALUES(?, ?, ?, ?, ?, ?, ?, ?)',
        user?.id ?? null, phoneOf(phone) ?? phone, name, body.topic, text(body.address, 200), JSON.stringify(items), text(body.note, 2000), now()).lastInsertRowid);
      if (count('notify', '*', DAY) < 50) { // მფლობელს SMS; შეკვეთა მაშინაც ინახება, თუ SMS ვერ გაიგზავნა
        note('notify', '*');
        for (const a of admins) Promise.resolve().then(() => send(a, `Ga-Lift: შეკვეთა №${id}, ${body.topic}, ${phone}`)).catch(e => console.error('შეტყობინება ვერ გაიგზავნა:', e.message));
      }
      return { id };
    },

    'GET /api/admin/orders': ({ user }) => (boss(user), { orders: rows('SELECT o.*, u.name AS account FROM orders o LEFT JOIN users u ON u.id = o.user_id ORDER BY o.id DESC LIMIT 500').map(order) }),
    'GET /api/admin/users': ({ user }) => (boss(user), { users: rows('SELECT u.name, u.phone, u.at, count(o.id) AS orders, sum(o.price) AS paid FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY u.id ORDER BY u.id DESC LIMIT 1000') }),
    'POST /api/admin/order': ({ user, body }) => {
      boss(user);
      if (!STATUS.includes(body.status)) throw new Fail(400, 'უცნობი სტატუსი.');
      const price = body.price === '' || body.price == null ? null : Number(body.price);
      if (price !== null && !(Number.isSafeInteger(price) && price >= 0)) throw new Fail(400, 'თანხა ჩაწერეთ მთელი რიცხვით, ლარებში.');
      if (!run('UPDATE orders SET status = ?, price = ?, reply = ? WHERE id = ?', body.status, price, text(body.reply, 1000), Number(body.id) || 0).changes) throw new Fail(404, 'შეკვეთა ვერ მოიძებნა.');
      return { ok: true };
    },
  };
  const boss = u => { if (!pub(u)?.admin) throw new Fail(403, 'ეს გვერდი მხოლოდ მფლობელისთვისაა.'); };

  const read = req => new Promise((ok, no) => {
    let s = '', n = 0;
    req.setEncoding('utf8');
    req.on('data', c => { n += Buffer.byteLength(c); if (n > 32768) { no(new Fail(413, 'მონაცემები ძალიან დიდია.')); req.pause(); } else s += c; });
    req.on('end', () => { try { const j = JSON.parse(s); if (!j || typeof j !== 'object') throw 0; ok(j); } catch { no(new Fail(400, 'მოთხოვნა არასწორია.')); } });
    req.on('error', no);
  });

  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    const json = (status, o) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
    const url = req.url.split('?')[0];
    try {
      if (url.startsWith('/api/')) {
        const go = api[req.method + ' ' + url];
        if (!go) throw new Fail(404, 'მისამართი ვერ მოიძებნა.');
        let body = {};
        if (req.method === 'POST') {
          /* სხვა საიტიდან გამოგზავნილი მოთხოვნა არ მიიღება */
          if (!/^application\/json/.test(req.headers['content-type'] ?? '') || (origin && req.headers.origin && req.headers.origin !== origin)) throw new Fail(403, 'მოთხოვნა უარყოფილია.');
          body = await read(req);
        }
        const token = /(?:^|;\s*)sid=([0-9a-f]{64})/.exec(req.headers.cookie ?? '')?.[1];
        const user = token && q('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.until > ?', sha(token), now());
        const ip = (proxy && String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim()) || req.socket.remoteAddress;
        return json(200, await go({ body, user, token, ip, res }));
      }
      const f = url === '/' ? '/index.html' : url;
      if (!['GET', 'HEAD'].includes(req.method) || !PUBLIC.test(f) || f === '/js/demo.js') throw new Fail(404, 'გვერდი ვერ მოიძებნა.');
      const full = path.join(ROOT, f), st = fs.statSync(full, { throwIfNoEntry: false });
      if (!st?.isFile()) throw new Fail(404, 'გვერდი ვერ მოიძებნა.');
      const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
      res.setHeader('ETag', tag);
      res.setHeader('Cache-Control', /\.(webp|woff2)$/.test(f) ? 'public, max-age=86400' : 'no-cache');
      if (req.headers['if-none-match'] === tag) return res.writeHead(304).end();
      res.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()], 'Content-Length': st.size });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(full).on('error', () => res.destroy()).pipe(res);
    } catch (e) {
      if (!(e instanceof Fail)) console.error(e);
      if (!res.headersSent) json(e.status ?? 500, { error: e instanceof Fail ? e.message : 'სერვერის შეცდომა. სცადეთ ხელახლა.' });
    }
  });
  server.on('close', () => db.close());
  return server;
}

module.exports = { createApp, phoneOf };

if (require.main === module) {
  try { process.loadEnvFile(path.join(ROOT, '.env')); } catch {}
  const sms = require('./sms.js'), E = process.env, prod = E.NODE_ENV === 'production';
  const miss = ['SMSOFFICE_KEY', 'SMS_SENDER', 'SITE_URL', 'ADMIN_PHONES'].filter(k => !E[k]);
  if (prod && miss.length) { console.error('აკლია პარამეტრი:', miss.join(', ')); process.exit(1); }
  const admins = (E.ADMIN_PHONES ?? '').split(',').filter(s => s.trim()).map(s => phoneOf(s) ?? (console.error('ADMIN_PHONES: არასწორი ნომერი', s), process.exit(1)));
  const file = path.resolve(ROOT, E.DB_FILE || 'data/ga-lift.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const app = createApp({
    file, admins, proxy: E.TRUST_PROXY === '1', dailySms: Number(E.SMS_DAILY_LIMIT) || 200,
    secure: prod, origin: prod ? new URL(E.SITE_URL).origin : '',
    send: E.SMSOFFICE_KEY ? sms.smsoffice({ key: E.SMSOFFICE_KEY, sender: E.SMS_SENDER }) : sms.terminal,
  });
  const port = Number(E.PORT) || 3000;
  app.listen(port, () => console.log(`Ga-Lift: http://localhost:${port}${E.SMSOFFICE_KEY ? '' : ' (SMS მხოლოდ ტერმინალში იბეჭდება)'}`));
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { app.close(() => process.exit(0)); app.closeAllConnections(); });
}
