// Stream G (c24, ISSUE-427): order-independent content fingerprints of the importer-affected NON-auth tables.
// Timestamp columns are replaced by their NULL-ness (they record when, not what). Output JSON to --out (host only,
// 0600); committed evidence carries only EQUAL/DIFFER and row counts. DSN from the environment, never argv.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire('/mnt/ssd/afldb-cycle-20261224/G/src/package.json');
const postgres = require('postgres');
const out = process.argv[process.argv.indexOf('--out') + 1];
const TABLES = ['players', 'draft_persons', 'draft_picks', 'external_identities', 'data_overrides', 'data_issues',
  'sources', 'clubs', 'import_batches', 'import_rejections'];
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const res = {};
for (const t of TABLES) {
  const cols = await sql`
    SELECT column_name AS c, data_type AS d FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = ${t} ORDER BY ordinal_position`;
  if (!cols.length) { res[t] = null; continue; }
  const expr = cols.map(({ c, d }) => (/^timestamp/.test(d)
    ? `("${c}" IS NULL)::text` : `coalesce("${c}"::text, '\\N')`)).join(` || '|' || `);
  const [r] = await sql.unsafe(`SELECT count(*)::int AS rows, md5(coalesce(string_agg(x, E'\\n' ORDER BY x), '')) AS digest
                                  FROM (SELECT ${expr} AS x FROM "${t}") s`);
  res[t] = r;
}
writeFileSync(out, JSON.stringify(res, null, 1), { mode: 0o600 });
await sql.end();
