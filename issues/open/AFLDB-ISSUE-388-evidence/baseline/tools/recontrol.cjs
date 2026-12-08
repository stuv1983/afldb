'use strict';
// Re-runs the two-build control over already-fetched raw HTML with the current normaliser.
// Prints only verdicts. With --write it also rewrites <out>/norm/** and the norm fields of
// <out>/control.json (raw hashes, statuses and byte counts are kept from the fetch).
// Usage: node recontrol.cjs <out-dir> <normaliser> <buildIdA> <buildIdB> [--write]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const [out, normaliser, idA, idB, flag] = process.argv.slice(2);
const write = flag === '--write';
const { normaliseHtml } = require(normaliser);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const ids = { a: idA, b: idB };
const controlFile = path.join(out, 'control.json');
const control = JSON.parse(fs.readFileSync(controlFile, 'utf8'));
let unequal = 0;
for (const rec of control) {
  const kind = rec.audience === 'admin' ? 'staff-private' : 'committable';
  const norm = {};
  for (const b of ['a', 'b']) {
    const raw = fs.readFileSync(path.join(out, 'html', b, kind, `${rec.name}.html`));
    if (sha(raw) !== rec[b].rawSha256) throw new Error(`raw hash mismatch ${b} ${rec.name}`);
    norm[b] = normaliseHtml(raw.toString('utf8'), { buildId: ids[b] });
    if (write) {
      fs.writeFileSync(path.join(out, 'norm', b, kind, `${rec.name}.html`), norm[b], { mode: 0o600 });
      rec[b].normSha256 = sha(norm[b]);
    }
  }
  const equal = sha(norm.a) === sha(norm.b);
  if (write) rec.equal = equal;
  if (!equal) unequal += 1;
  console.log(kind.padEnd(14), rec.name.padEnd(18), equal ? 'EQUAL' : 'DIFFER');
}
if (write) fs.writeFileSync(controlFile, JSON.stringify(control, null, 2));
console.log('normaliser sha256', sha(fs.readFileSync(normaliser)), 'unequal', unequal);
