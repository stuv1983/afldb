// Stream 429 (c24b): plans and timings of the season page's two reads, as afldb_app, read only. The SQL is taken from the
// source files, not retyped. Run: isolated-pg run <db> -- node --import tsx explain.mts (cwd = checkout).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const postgres = createRequire(process.cwd() + '/package.json')('postgres');
const played = await import(pathToFileURL(process.cwd() + '/src/lib/fixtures/played.ts').href);
const src = readFileSync('src/db/queries/fixtures.ts', 'utf8');
const pick = (name: string) => new RegExp('const ' + name + ' = `([\\s\\S]*?)`;').exec(src)![1]
  .replace('${PLAYED_RESOLUTION_LATERAL}', played.PLAYED_RESOLUTION_LATERAL)
  .replace('${PROVIDER_MATCH_SOURCE_KEY}', played.PROVIDER_MATCH_SOURCE_KEY);
const page = `SELECT ${pick('PUBLIC_FIXTURE_COLUMNS')} ${pick('PUBLIC_FIXTURE_FROM')} WHERE f.season = 2026 AND f.status <> 'void' ${pick('PUBLIC_FIXTURE_ORDER')}`;
const identity = `${played.MATCH_IDENTITY_SELECT} WHERE m.season = 2026 ORDER BY m.id`;
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
await sql.unsafe('SET ROLE afldb_app'); await sql.unsafe('SET default_transaction_read_only = on');
console.log('role', (await sql.unsafe('select current_user u'))[0].u);
for (const [label, q] of [['fixtures + round/pair counts', page], ['identity facts (new, once per page)', identity]] as const) {
  await sql.unsafe(q);
  console.log(`\n== ${label}`);
  for (const r of await sql.unsafe(`EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) ${q}`)) console.log(r['QUERY PLAN']);
}
const [rows, matches] = [await sql.unsafe(page), await sql.unsafe(identity)];
const t = performance.now(); const evidence = played.fixtureIdentityEvidence(rows, matches);
console.log(`\nin-memory matching: ${rows.length} fixtures x ${matches.length} results, ${(performance.now() - t).toFixed(2)} ms`);
const tally: Record<string, number> = {};
for (const r of rows) { const b = played.resolveBinding({ ...r, identity: evidence.get(r.fixtureKey) }); const k = `${b.state}/${b.via}`; tally[k] = (tally[k] ?? 0) + 1; }
console.log('2026 resolution', JSON.stringify(tally));
await sql.end();
