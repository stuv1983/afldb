// diff367.mjs <dirA> <dirB> [n]: URLs whose body or status differs once per-request values are removed; prints the differing text.
import { readFileSync } from 'node:fs';
const [a, b, n = '12'] = process.argv.slice(2); const A = JSON.parse(readFileSync(`${a}/index.json`)), B = JSON.parse(readFileSync(`${b}/index.json`));
const norm = (s) => s.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "UUID").replace(/"latencyMs":\d+/g, "L").replace(/nonce="[^"]*"/g, 'nonce').replace(/nonce-[\w+/=-]+/g, 'nonce').replace(/\\"nonce\\":\\"[^"\\]*\\"/g, 'nonce').replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z?/g, 'TS').replace(/"(uptime|durationMs|elapsedMs|ms)":[\d.]+/g, '$1').replace(/\b\d+(\.\d+)? ?ms\b/g, 'MS');
// RSC chunks may be split at other places: compare the joined flight text and the markup without the script tags
const parts = (s) => { const f = [...s.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map((m) => m[1]).join(''); return { html: s.replace(/<script\b[\s\S]*?<\/script>/g, ''), flight: f.split('\\n').map((l) => l.replace(/^[0-9a-f]+:/, '').replace(/\$L?[0-9a-f]+/g, '$')).sort().join('\n') }; };
let same = 0; const diff = [];
for (const u of Object.keys(A)) { const x = A[u], y = B[u]; if (x.error || y?.error || !y) { diff.push([u, 'ERROR', x.error, y?.error]); continue; }
  const p = parts(norm(readFileSync(`${a}/${x.h}`, 'utf8'))), q = parts(norm(readFileSync(`${b}/${y.h}`, 'utf8')));
  if (x.status === y.status && x.loc === y.loc && p.html === q.html && p.flight === q.flight) { same++; continue; }
  const t = (s) => s.replace(/></g, '>\n<').split('\n'); const pa = new Set(t(p.html)), qa = t(q.html).filter((l) => !pa.has(l));
  diff.push([u, `${x.status}->${y.status}`, p.html === q.html ? 'markup same, flight differs' : qa.slice(0, 3).map((l) => l.replace(/<[^>]*>/g, ' ').trim().slice(0, 160)).join(' | ')]); }
console.log(`${a} vs ${b}: same ${same}, different ${diff.length}`); const g = {}; for (const [u] of diff) { const k = u.split('?')[0].split('/').slice(0, 2).join('/') + (u.includes('?') ? '?' : ''); g[k] = (g[k] ?? 0) + 1; }
console.log(JSON.stringify(g)); for (const d of diff.slice(0, +n)) console.log(d.join('  '));
