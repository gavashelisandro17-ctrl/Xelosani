#!/usr/bin/env node
'use strict';
/* sw.js-ში წერს, რა ფაილებისგან შედგება თამაში და რა ვერსიაა. თამაშის ყოველი ცვლილების მერე: node app/stamp.js (app/build.sh თვითონაც უშვებს) */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'); const ROOT = path.join(__dirname, '..'), at = f => path.join(ROOT, f);
const walk = d => fs.readdirSync(at(d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(css|js|png|woff2)$/.test(e.name) ? [`${d}/${e.name}`] : []);
function stamp() {
  const L = ['index.html', 'manifest.webmanifest', ...['css', 'fonts', 'icons', 'js'].flatMap(walk)], h = crypto.createHash('sha256'); for (const f of L) h.update(f + '\0').update(fs.readFileSync(at(f))).update('\0');
  const old = fs.readFileSync(at('sw.js'), 'utf8'), now = old.replace(/^const V = .*$/m, () => `const V = '${h.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(L).replaceAll('"', "'").replaceAll(',', ', ')};`); return { old, now, files: L };
}
module.exports = { stamp };
if (require.main === module) { const { old, now, files } = stamp(); if (old !== now) fs.writeFileSync(at('sw.js'), now); console.log(`${files.length} ფაილი, ${now.match(/V = '(\w+)'/)[1]}`); }
