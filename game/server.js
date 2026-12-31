#!/usr/bin/env node
'use strict';
/* Three Realms-ის სერვერი: აძლევს თამაშის ფაილებს და ერთი კოდით შესულ მეგობრებს ერთმანეთს უკავშირებს.
   გაშვება: node server.js [პორტი]. არაფრის დაყენება არ სჭირდება. სამყაროს თვითონ არ ინახავს: ის მასპინძლის ბრაუზერშია. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), crypto = require('node:crypto'), os = require('node:os');
const ROOT = __dirname, MIME = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8' };
const MAX = { msg: 16384, games: 300, guests: 7, sockets: 2000, perIp: 48, rate: 240, bytes: 900000, wait: 30000 };

/* ---- ფაილები: მხოლოდ თამაშის გვერდი და მისი css, fonts, icons, js ---- */
const cache = new Map(), ONLINE = /(^|\/)online$/;
function file(url) {
  let p; try { p = decodeURIComponent(new URL(url, 'http://x').pathname); } catch { return null; } if (p === '/' || p === '') p = '/index.html'; if (!/^\/(index\.html|sw\.js|manifest\.webmanifest|(css|fonts|icons|js)\/[\w./-]+)$/.test(p) || p.includes('..') || p.includes('//')) return null; const f = path.join(ROOT, p), type = MIME[path.extname(f)]; if (!type) return null;
  let s; try { s = fs.statSync(f); if (!s.isFile() || !fs.realpathSync(f).startsWith(fs.realpathSync(ROOT) + path.sep)) return null; } catch { return null; } let c = cache.get(f); if (!c || c.t !== s.mtimeMs || c.n !== s.size) { const body = fs.readFileSync(f); c = { t: s.mtimeMs, n: s.size, type, body, gz: /^(text|image\/svg)/.test(type) ? zlib.gzipSync(body) : null, tag: '"' + crypto.createHash('sha1').update(body).digest('base64url').slice(0, 20) + '"' }; cache.set(f, c); } return c;
}
function serve(q, r) {
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; } /* გვერდი კითხულობს, არის თუ არა აქ სერვერი (Link.probe) */ if (ONLINE.test(q.url.split('?')[0])) { r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }).end('Three Realms'); return; } const c = file(q.url); if (!c) { r.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found'); return; }
  const h = { 'Content-Type': c.type, 'Cache-Control': 'no-cache', ETag: c.tag, 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding' }; if (q.headers['if-none-match'] === c.tag) { r.writeHead(304, h).end(); return; } const gz = c.gz && /\bgzip\b/.test(q.headers['accept-encoding'] || ''), b = gz ? c.gz : c.body; if (gz) h['Content-Encoding'] = 'gzip'; h['Content-Length'] = b.length; r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : b);
}

/* ---- WebSocket (RFC 6455): ტექსტური შეტყობინებები ---- */
class Sock {
  constructor(s, ip) { this.s = s; this.ip = ip; this.buf = Buffer.alloc(0); this.parts = []; this.size = 0; this.on = 1; this.seen = Date.now(); this.n = 0; this.b = 0; this.id = crypto.randomBytes(6).toString('hex'); s.on('data', d => this.data(d)); s.on('error', () => this.kill()); s.on('end', () => this.kill()); s.on('close', () => this.kill()); s.setNoDelay(true); }
  frame(op, d) { const n = d.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : null; if (h && this.on) { if (this.s.writableLength > 4e6) { this.kill(); return; } this.s.write(Buffer.concat([h, d])); } }
  send(t) { this.frame(1, Buffer.from(t)); }
  close(code = 1000) { if (this.on) { this.frame(8, Buffer.from([code >> 8, code & 255])); this.s.end(); this.kill(1); } }
  kill(soft) { if (!this.on) return; this.on = 0; if (!soft) this.s.destroy(); else setTimeout(() => this.s.destroy(), 2000).unref(); this.gone?.(); }
  data(d) {
    if (!this.on) return; this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; while (this.on) {
      const b = this.buf; if (b.length < 2) return; const fin = b[0] & 128, op = b[0] & 15, mask = b[1] & 128; let n = b[1] & 127, o = 2; if (!mask || b[0] & 112) { this.close(1002); return; } if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); o = 4; } else if (n === 127) { this.close(1009); return; } if (n > MAX.msg) { this.close(1009); return; } if (b.length < o + 4 + n) return;
      const k = b.subarray(o, o + 4), p = Buffer.from(b.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) p[i] ^= k[i & 3]; this.buf = b.subarray(o + 4 + n); this.seen = Date.now(); if (op === 8) { this.close(); return; } if (op === 9) { this.frame(10, p); continue; } if (op === 10) continue; if (op === 2 || op > 2 || (op === 1 && this.parts.length) || (op === 0 && !this.parts.length)) { this.close(1003); return; }
      this.parts.push(p); this.size += n; if (this.size > MAX.msg) { this.close(1009); return; } if (!fin) continue; const t = Buffer.concat(this.parts).toString('utf8'); this.parts = []; this.size = 0; this.n++; this.b += t.length; if (this.n > MAX.rate || this.b > MAX.bytes) continue; if (t) this.text?.(t);
    }
  }
}

/* ---- თამაშები: კოდი → მასპინძელი და სტუმრები ---- */
const games = new Map(), socks = new Set(), ips = new Map(), CODE = /^[a-z2-9]{5}$/;
const drop = (g, why = 'B') => { if (games.get(g.code) !== g) return; games.delete(g.code); clearTimeout(g.t); if (g.host) { g.host.game = null; g.host.host = 0; g.host = null; } for (const c of g.guests.values()) { c.game = null; c.send(why); c.close(); } };
function first(c, t) {
  if (t[0] === 'P') { c.send('P'); return; } const fail = e => { c.send('E' + e); c.close(); }; if (t[0] === 'H') {
    const [code, key] = t.slice(1).split(':'); if (!CODE.test(code) || !key || key.length > 64) return fail('bad'); let g = games.get(code); if (g && g.key !== key) return fail('taken'); if (!g) { if (games.size >= MAX.games) return fail('busy'); g = { code, key, host: null, guests: new Map(), t: 0 }; games.set(code, g); } else if (g.host) { const old = g.host; old.game = null; old.close(); }
    clearTimeout(g.t); g.host = c; c.game = g; c.host = 1; if (c.lan) c.send('A' + c.lan); c.send('O' + c.id); for (const k of g.guests.keys()) c.send('+' + k); for (const q of g.guests.values()) q.send('U'); return;
  }
  if (t[0] === 'J') { const g = games.get(t.slice(1)); if (!g) return fail('nogame'); if (g.guests.size >= MAX.guests + 1) return fail('full'); g.guests.set(c.id, c); c.game = g; c.send('O' + c.id); g.host?.send('+' + c.id); return; } fail('bad');
}
function text(c, t) {
  const g = c.game, k = t[0]; if (!g) { first(c, t); return; } if (k === 'P') { c.send('P'); return; }
  if (c.host) { if (k === 'M') for (const q of g.guests.values()) q.send(t); else if (k === 'X') { const q = g.guests.get(t.slice(1)); if (q) { q.send('B'); q.close(); } } else if (k === 'Q') drop(g); } else if (k === 'S') g.host?.send(`S${c.id}:${t.slice(1)}`); else if (k === 'Q') c.close();
}
function gone(c) {
  socks.delete(c); const n = (ips.get(c.ip) || 1) - 1; if (n) ips.set(c.ip, n); else ips.delete(c.ip); const g = c.game; if (!g) return; c.game = null; if (c.host) { if (g.host !== c) return; g.host = null; for (const q of g.guests.values()) q.send('D'); g.t = setTimeout(() => drop(g), MAX.wait); } else { g.guests.delete(c.id); g.host?.send('-' + c.id); }
}
/* ჰოსტინგზე ყველა კავშირი ერთი შუამავლის მისამართიდან მოდის: მაშინ ნამდვილ მისამართს თვითონ ის გვეუბნება */
const NEAR = /^(::ffff:)?(10|127|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.|^::1$|^f[cd]/i, address = (a, fwd) => { const f = String(fwd || '').split(',').pop().trim(); return f && NEAR.test(a) ? f.slice(0, 45) : a; };
function upgrade(q, s) {
  const no = n => { s.end(`HTTP/1.1 ${n} ${http.STATUS_CODES[n]}\r\nConnection: close\r\n\r\n`); s.destroySoon?.(); }, key = q.headers['sec-websocket-key'], from = q.headers.origin, ip = address(s.remoteAddress || '', q.headers['x-forwarded-for']); if (!ONLINE.test(q.url.split('?')[0])) return no(404); if (!key || !/websocket/i.test(q.headers.upgrade || '') || q.headers['sec-websocket-version'] !== '13') return no(400);
  /* სხვა საიტის გვერდი აქ ვერ შემოვა */
  if (from) { let h; try { h = new URL(from).host; } catch { return no(403); } if (h !== q.headers.host && h !== q.headers['x-forwarded-host'] && !(process.env.ORIGINS || '').split(',').includes(from)) return no(403); } if (socks.size >= MAX.sockets || (ips.get(ip) || 0) >= MAX.perIp) return no(503);
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); s.setTimeout(0); const c = new Sock(s, ip); if (/^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(q.headers.host || '')) { const a = lan()[0]; if (a) c.lan = `http://${a}:${s.localPort}/`; } socks.add(c); ips.set(ip, (ips.get(ip) || 0) + 1); c.text = t => text(c, t); c.gone = () => gone(c);
}
const lan = () => Object.values(os.networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal).map(a => a.address);
function start(port = 0, host) {
  const srv = http.createServer(serve); srv.on('upgrade', upgrade); srv.headersTimeout = 15000; const beat = setInterval(() => { const now = Date.now(); for (const c of socks) { c.n = c.b = 0; if (now - c.seen > 40000 || (!c.game && now - c.seen > 10000)) c.kill(); else if (now - c.seen > 12000) c.frame(9, Buffer.alloc(0)); } }, 1000); beat.unref(); srv.on('close', () => { clearInterval(beat); for (const c of socks) c.kill(); for (const g of games.values()) clearTimeout(g.t); games.clear(); });
  return new Promise((ok, no) => { srv.once('error', no); srv.listen(port, host, () => ok(srv)); });
}
module.exports = { start, address, MAX, games };

if (require.main === module) {
  const port = Number(process.argv[2] || process.env.PORT || 8080); start(port, process.env.HOST).then(srv => { const p = srv.address().port, L = lan().map(a => `  http://${a}:${p}`); console.log(`Three Realms is ready:\n  http://localhost:${p}${L.length ? '\nFriends on the same network open:\n' + L.join('\n') : ''}`); }, e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is taken. Try: node server.js ${port + 1}` : e.message); process.exit(1); });
}
