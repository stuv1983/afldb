'use strict';
// ISSUE-388 P1.0: assemble the copy-out set from a capture output (host side).
// Staff HTML is NEVER copied: only its SHA-256 (raw and normalised) is written.
// Usage: node export.cjs <out-dir> <export-dir> <tools-dir> <route-table-a> <route-table-b>
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const [out, exp, tools, rtA, rtB] = process.argv.slice(2);
const { redactEmails, EMAIL } = require(path.join(tools, 'redact-emails.cjs'));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
if (fs.existsSync(exp)) throw new Error(`export dir exists: ${exp}`);
for (const d of ['html/raw-redacted', 'html/normalised-redacted', 'images']) fs.mkdirSync(path.join(exp, d), { recursive: true });

for (const f of fs.readdirSync(path.join(out, 'html/a/committable')).sort()) {
  fs.writeFileSync(path.join(exp, 'html/raw-redacted', f), redactEmails(fs.readFileSync(path.join(out, 'html/a/committable', f), 'utf8')));
  fs.writeFileSync(path.join(exp, 'html/normalised-redacted', f), redactEmails(fs.readFileSync(path.join(out, 'norm/a/committable', f), 'utf8')));
}
const staff = [];
for (const b of ['a', 'b']) {
  for (const f of fs.readdirSync(path.join(out, 'html', b, 'staff-private')).sort()) {
    staff.push(`${sha(fs.readFileSync(path.join(out, 'html', b, 'staff-private', f)))}  ${path.join(out, 'html', b, 'staff-private', f)}`);
    staff.push(`${sha(fs.readFileSync(path.join(out, 'norm', b, 'staff-private', f)))}  ${path.join(out, 'norm', b, 'staff-private', f)}`);
  }
}
fs.writeFileSync(path.join(exp, 'staff-html.sha256'), staff.join('\n') + '\n');
for (const [src, dst] of [['control.json', 'control.json'], ['computed-style.json', 'computed-style.json'], ['css-bytes.json', 'css-bytes.json'], ['meta.json', 'capture-meta.json']]) {
  fs.copyFileSync(path.join(out, src), path.join(exp, dst));
}
fs.copyFileSync(rtA, path.join(exp, 'route-table-a.txt'));
fs.copyFileSync(rtB, path.join(exp, 'route-table-b.txt'));
for (const f of fs.readdirSync(path.join(out, 'images')).sort()) fs.copyFileSync(path.join(out, 'images', f), path.join(exp, 'images', f));

// Address check over every text file in the export.
let hits = 0;
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'images') walk(p); continue; }
    const m = fs.readFileSync(p, 'utf8').match(new RegExp(EMAIL.source, 'g'));
    if (m) { hits += m.length; console.log('ADDRESS', p, m.length); }
  }
};
walk(exp);
console.log('address hits:', hits, 'images:', fs.readdirSync(path.join(exp, 'images')).length);
