'use strict';
// Analysis only (not the frozen normaliser): is the remaining /admin/settings cand-vs-base difference, after removing
// the declared Site design section, made only of React tree-position tokens ($ACTION_KEY values, useId ids)?
const fs = require('node:fs'); const path = require('node:path');
const out = process.argv[2];
const cand = fs.readFileSync(path.join(out, 'norm/cand/staff-private/admin-settings.html'), 'utf8');
const base = fs.readFileSync(path.join(out, 'norm/base/staff-private/admin-settings.html'), 'utf8');
function strip(html) {
  const open = html.search(/<(section|div)[^>]*\sdata-site-design-settings[\s=>]/);
  const tag = html.slice(open + 1).match(/^(section|div)/)[1];
  const re = new RegExp('<' + tag + '[\\s>]|</' + tag + '>', 'g'); re.lastIndex = open; let depth = 0; let m;
  while ((m = re.exec(html))) { if (m[0].startsWith('</')) { depth -= 1; if (depth === 0) return html.slice(0, open) + html.slice(re.lastIndex); } else depth += 1; }
  throw new Error('unbalanced');
}
const mask = (s) => s.replace(/(\$ACTION_KEY" value=")k[0-9a-f]+/g, '$1[key]').replace(/_R_[A-Za-z0-9]+_/g, '_R_[id]_');
const sc = strip(cand);
const c = mask(sc); const b = mask(base);
const count = (s, re) => (s.match(re) || []).length;
let firstAt = null;
if (c !== b) { let i = 0; while (i < Math.min(c.length, b.length) && c[i] === b[i]) i += 1; firstAt = i; }
console.log(JSON.stringify({ equalAfterMask: c === b, firstDiffAfterMask: firstAt,
  candActionKeys: count(sc, /\$ACTION_KEY/g), baseActionKeys: count(base, /\$ACTION_KEY/g),
  candUseIds: count(sc, /_R_[A-Za-z0-9]+_/g), baseUseIds: count(base, /_R_[A-Za-z0-9]+_/g), lengths: [c.length, b.length] }));
