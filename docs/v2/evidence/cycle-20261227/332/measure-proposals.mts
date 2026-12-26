/**
 * AFLDB-ISSUE-332 measurement: what a review-first (`--apply` alone) settle of a real snapshot proposes.
 * Usage (from the repository root, isolated database only):
 *   isolated-pg run <name>_test -- node --import tsx <this file> <snapshot parent dir> <label>
 * It writes the proposals to that private copy and prints counts only: no row content.
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import postgres from 'postgres';

const [root, label] = process.argv.slice(2);
const load = (path: string) => import(pathToFileURL(join(process.cwd(), path)).href);
const url = process.env.AFLDB_IMPORT_DATABASE_URL ?? '';
if (!/_test$/.test(new URL(url).pathname)) throw new Error('refused: not a *_test database');

const { loadAflApiSettleBundle } = await load('tools/current-season/settle-afl-api.ts');
const { runSettleAflApi } = await load('src/lib/acquisition/settle-afl-api.ts');
const { parseSourceFamilyRegistry } = await load('src/lib/acquisition/source-families.ts');
const { readFileSync, symlinkSync, mkdirSync, existsSync } = await import('node:fs');

const local = join(process.cwd(), 'data/sources/afl_api/matches', label);
if (!existsSync(local)) { mkdirSync(join(local, '..'), { recursive: true }); symlinkSync(join(root, label), local); }
const { bundle } = loadAflApiSettleBundle(process.cwd(), label);
const registry = parseSourceFamilyRegistry(JSON.parse(readFileSync('data/reference/source-families.json', 'utf8')));
const sql = postgres(url, { max: 1, onnotice: () => {} });
const result = await runSettleAflApi(sql, {
  bundle, registry, apply: true, autoApply: false, requireCompleteSource: false, inProgressSeasons: [bundle.season],
});
const c = result.counters;
console.log(JSON.stringify({
  label, units: bundle.units.length, applied: result.applied, halt: result.halt?.reason ?? null, batch: result.batchId,
  counters: Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v === 'number' && v !== 0)),
}, null, 1));
console.log('candidates by verb and target:');
for (const r of await sql`
  SELECT verb, target_table AS target, count(*)::int AS n FROM promotion_candidates c JOIN sources s ON s.id = c.source_id
   WHERE s.key = 'afl_api' AND c.status = 'pending' GROUP BY 1, 2 ORDER BY 3 DESC`) console.log(`  ${r.n}\t${r.verb} ${r.target}`);
console.log('fields whose proposed value differs from the stored one, player_match_stats proposals:');
for (const r of await sql`
  WITH f AS (
    SELECT c.id, e.key, e.value AS proposed, to_jsonb(p) -> e.key AS stored
      FROM promotion_candidates c JOIN sources s ON s.id = c.source_id
      JOIN player_match_stats p ON p.id = c.target_id
      CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(c.proposed_fields->'proposed') = 'object'
                                         THEN c.proposed_fields->'proposed' ELSE c.proposed_fields END) e
     WHERE s.key = 'afl_api' AND c.status = 'pending' AND c.target_table = 'player_match_stats' AND c.verb = 'corrected')
  SELECT key, count(*)::int AS n, count(*) FILTER (WHERE proposed = 'null'::jsonb)::int AS nulls,
         count(DISTINCT id)::int AS rows
    FROM f WHERE stored IS NOT NULL AND proposed IS DISTINCT FROM stored GROUP BY 1 ORDER BY 2 DESC`) {
  console.log(`  ${r.n}\t${r.key}\t(proposes no value: ${r.nulls})`);
}
await sql.end();
