// Stream G (c24, ISSUE-427): per-column fingerprints (host only), to explain a table-level DIFFER without printing
// content. --table t [--key col] : one md5 per column over the rows ordered by the key (default id), plus a
// key-independent digest of the table without the key column. Output JSON (0600) to --out.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire('/mnt/ssd/afldb-cycle-20261224/G/src/package.json');
const postgres = require('postgres');
const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : f; };
const tables = arg('table').split(',');
const key = arg('key', 'id');
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const out = {};
for (const t of tables) {
  const cols = await sql`SELECT column_name AS c, data_type AS d FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = ${t} ORDER BY ordinal_position`;
  const res = { perColumn: {} };
  for (const { c, d } of cols) {
    const e = /^timestamp/.test(d) ? `("${c}" IS NULL)::text` : `coalesce("${c}"::text, '\\N')`;
    const [r] = await sql.unsafe(`SELECT md5(coalesce(string_agg(${e}, E'\\n' ORDER BY "${key}"), '')) AS h FROM "${t}"`);
    res.perColumn[c] = r.h;
  }
  const rest = cols.filter(({ c }) => c !== key).map(({ c, d }) => (/^timestamp/.test(d) ? `("${c}" IS NULL)::text` : `coalesce("${c}"::text, '\\N')`)).join(` || '|' || `);
  const [w] = await sql.unsafe(`SELECT count(*)::int AS rows, md5(coalesce(string_agg(x, E'\\n' ORDER BY x), '')) AS h FROM (SELECT ${rest} AS x FROM "${t}") s`);
  res.withoutKey = w;
  out[t] = res;
}
writeFileSync(arg('out'), JSON.stringify(out, null, 1), { mode: 0o600 });
await sql.end();
