// Stream data (c1226): the stored date is corrected (the real data-editor function saveEdit) while a birth-date issue is open; the acceptance is then made
// against the evidence shown; the REAL stage runs again on the unchanged source. Expected: nothing is filed again. Under `isolated-pg run <copy>`.
import { spawnSync } from 'node:child_process';
import postgres from 'postgres';

const q = await import(`${process.cwd()}/src/db/queries/player-discrepancies.ts`);
const e = await import(`${process.cwd()}/src/db/queries/data-edits.ts`);
const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL!, { max: 1, onnotice: () => {} });
const [{ db }] = await sql`SELECT current_database() AS db`;
if (!/^afldb_v2_c1226d[a-z0-9]*_test$/.test(db)) throw new Error(`refusing: ${db}`);
const label = process.argv[2];
const [who] = await sql`INSERT INTO auth_users (email, role) VALUES ('c1226d-race@example.invalid', 'super_admin')
  ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
const [issue] = await sql`SELECT id::text AS id, entity_id::int AS pid FROM data_issues WHERE issue_type = 'dob_conflict' AND resolved_at IS NULL ORDER BY id DESC LIMIT 1`;
const state = async (step: string) => {
  const [p] = await sql`SELECT dob_disputed AS disputed, (SELECT array_agg(a ->> 'existing_at_detection' = p.dob::text) FROM data_issues d,
      jsonb_each(d.details -> 'disputed_by') k(key, v), jsonb_array_elements(k.v) a WHERE d.entity_id = p.id AND d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL)
      AS "detectionEqualsStored", (SELECT count(*)::int FROM data_issues d WHERE d.entity_id = p.id AND d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL) AS open,
      (SELECT count(*)::int FROM data_issues d WHERE d.entity_id = p.id AND d.issue_type = 'dob_conflict' AND d.resolution LIKE 'accepted: %') AS accepted
    FROM players p WHERE id = ${issue.pid}`;
  console.log(step, JSON.stringify(p)); return p;
};
const stage = () => {
  const r = spawnSync(process.env.AFLDB_PYTHON!, ['tools/migration/enrich_birth_dates_afltables.py', '--label', label], { encoding: 'utf8' });
  console.log(`  stage rc=${r.status} ${(r.stdout + r.stderr).split('\n').filter((l) => /filed|Error/.test(l)).join(' ').trim()}`);
};
await state('0 open');
const [{ next }] = await sql`SELECT (dob + 40)::text AS next FROM players WHERE id = ${issue.pid}`;
const saved = await e.saveEdit({ entityKey: 'players', rowId: issue.pid, groupKey: 'dob', raw: { dob: next, dob_confidence: 'sourced' },
  note: 'Synthetic correction of the stored date (rehearsal).', adminUserId: who.id });
console.log('1 saveEdit', JSON.stringify({ ok: saved.ok, error: saved.error })); await state('1 stored date corrected');
stage(); await state('2 stage, issue still open');
const token = await q.readBirthDateEvidenceToken(sql, issue.id);
const a = await q.acceptBirthDateDiscrepancy({ issueId: issue.id, evidenceToken: token, reason: 'Synthetic acceptance: the corrected date is kept.', adminUserId: who.id });
console.log('3 accept', JSON.stringify({ ok: a.ok, error: a.error })); await state('3 accepted');
stage(); const end = await state('4 stage again, unchanged source');
console.log(end.open === 0 ? 'MOVED-OK the acceptance holds on an unchanged source' : 'MOVED-DEFECT the accepted discrepancy was filed again on an unchanged source');
await sql.end(); process.exit(0);
