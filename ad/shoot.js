/* node shoot.js poster <რენდერის საქაღალდე> <ფაილი.png>: პოსტის სურათი
   node shoot.js <კადრების საქაღალდე> <გამოსავალი> [fps=30] [წამები მძიმით: მხოლოდ ეს კადრები] */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const poster = process.argv[2] === 'poster'; if (poster) process.argv.splice(2, 1);
const [src, out, fps = 30, only] = process.argv.slice(2), ROOT = path.join(__dirname, '..');
const TY = { html: 'text/html', css: 'text/css', js: 'text/javascript', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
(async () => {
  const s = http.createServer((q, r) => { const u = q.url.split('?')[0]; const f = u.startsWith('/T/') ? path.join(src, u.slice(3)) : path.join(ROOT, u); fs.readFile(f, (e, d) => e ? r.writeHead(404).end() : r.writeHead(200, { 'Content-Type': TY[f.split('.').pop()] || '' }).end(d)); }).listen(0, '127.0.0.1');
  await new Promise(r => s.on('listening', r)); if (!poster) fs.mkdirSync(out, { recursive: true });
  if (poster) {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 540, height: 675 }, deviceScaleFactor: 2 });
    await p.goto(`http://127.0.0.1:${s.address().port}/ad/poster.html?t=/T`); await p.evaluate(() => boot()); await p.screenshot({ path: out }); await b.close(); return s.close();
  }
  const n = fs.readdirSync(path.join(src, 'f')).length;
  const times = only ? only.split(',').map(Number) : Array.from({ length: 18.5 * fps }, (_, i) => i / fps);
  const b = await chromium.launch(), W = Math.min(4, times.length);
  await Promise.all(Array.from({ length: W }, async (_, w) => {
    const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('response', r => r.status() > 399 && console.log(r.status(), r.url()));
    await p.goto(`http://127.0.0.1:${s.address().port}/ad/ad.html?t=/T&n=${n}`); await p.evaluate(() => boot());
    for (let i = w; i < times.length; i += W) { const f = path.join(out, String(i).padStart(4, '0') + '.jpg'); if (!only && fs.existsSync(f)) continue; await p.evaluate(t => at(t), times[i]); await p.screenshot({ path: f, type: 'jpeg', quality: 95 }); }
  }));
  await b.close(); s.close();
})();
