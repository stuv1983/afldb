// analyse367.mjs <dir> <a:b> ...: compares states of one crawl directory. Writes per-URL digests and the full list of differing URLs, prints totals.
import { readFileSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const [dir, ...pairs] = process.argv.slice(2); const idx = {}, dig = {};
const norm = (s) => s.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, 'UUID').replace(/"latencyMs":\d+/g, 'L').replace(/nonce="[^"]*"/g, 'nonce').replace(/nonce-[\w+/=-]+/g, 'nonce').replace(/\\"nonce\\":\\"[^"\\]*\\"/g, 'nonce')
  .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z?/g, 'TS').replace(/"(uptime|durationMs|elapsedMs|ms)":[\d.]+/g, '$1').replace(/\b\d+(\.\d+)? ?ms\b/g, 'MS');
const parts = (s) => { const f = [...s.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map((m) => m[1]).join(''); return s.replace(/<script\b[\s\S]*?<\/script>/g, '') + '\n#FLIGHT\n' + f.split('\\n').map((l) => l.replace(/^[0-9a-f]+:/, '').replace(/\$L?[0-9a-f]+/g, '$')).sort().join('\n'); };
function load(s) { if (dig[s]) return; idx[s] = JSON.parse(readFileSync(`${dir}/${s}/index.json`)); dig[s] = {}; const st = {};
  for (const [u, x] of Object.entries(idx[s])) { st[x.error ? 'error' : x.status] = (st[x.error ? 'error' : x.status] ?? 0) + 1; dig[s][u] = x.error ? 'ERROR ' + x.error : `${x.status} ${x.loc ?? ''} ` + createHash('sha256').update(parts(norm(readFileSync(`${dir}/${s}/${x.h}`, 'utf8')))).digest('hex'); }
  writeFileSync(`${dir}/${s}.digests.json`, JSON.stringify(dig[s], null, 0)); console.log(`STATE ${s}: ${Object.keys(dig[s]).length} URLs ${JSON.stringify(st)}`); }
const kind = (u) => { const [p, q = ''] = u.split('?'); const k = '/' + p.split('/')[1]; return p.startsWith('/players/') && !p.includes('/compare') ? (p.endsWith('/matches') ? '/players/x/matches' : '/players/x') : p === '/players/compare' || p === '/clubs/compare' ? p : p.startsWith('/records/') ? p : p.startsWith('/api/') ? '/' + p.split('/').slice(1, 3).join('/') : k + (q ? '?' : ''); };
const D = {};
for (const pr of pairs) { const [a, b] = pr.split(':'); load(a); load(b); const U = Object.keys(dig[a]); const d = U.filter((u) => dig[a][u] !== dig[b][u] || dig[a][u].startsWith('ERROR')); D[pr] = new Set(d);
  const g = {}; for (const u of U) { const k = kind(u); (g[k] ??= [0, 0])[1]++; if (D[pr].has(u)) g[k][0]++; }
  writeFileSync(`${dir}/diff-${a}-${b}.json`, JSON.stringify(d, null, 1)); console.log(`COMPARE ${a} : ${b}  same ${U.length - d.length}  different ${d.length}`); console.log('  ' + Object.entries(g).filter(([, v]) => v[0]).map(([k, v]) => `${k} ${v[0]}/${v[1]}`).join(', ')); if (d.length < 12) for (const u of d) console.log('  ' + u); }
// pages fed by the derived tables: unchanged by acceptance alone, changed by the recompute that follows it
if (D['base:flip'] && D['base:accepted']) { const only = [...D['flip:accepted']]; const derivedOnly = only.filter((u) => !D['base:flip'].has(u)); writeFileSync(`${dir}/fed-by-derived.json`, JSON.stringify(only, null, 1));
  const g = {}; for (const u of only) g[kind(u)] = (g[kind(u)] ?? 0) + 1; console.log(`FED-BY-DERIVED: changed by the recompute alone (flip:accepted) ${only.length}; of these not changed at all by acceptance before it ${derivedOnly.length}`); console.log('  ' + JSON.stringify(g));
  for (const s of ['base:unaccepted-settle', 'base:unaccepted-import']) if (D[s]) console.log(`  of those ${only.length}, different in ${s}: ${only.filter((u) => D[s].has(u)).length} ${JSON.stringify(only.filter((u) => D[s].has(u)))}`); }
