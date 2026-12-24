// Stream J (cycle 24 Dec 2026, AFLDB-ISSUE-426): qualification probes for provisional migration 122 on DISPOSABLE
// isolated databases only (run inside `isolated-pg run afldb_v2_j426q*_test --`). Never prints a DSN.
//   node q122.mjs defs                         the two constraint definitions and the migration ledger tail
//   node q122.mjs seed-admin                   synthetic admin id 900426 (OVERRIDING SYSTEM VALUE), idempotent
//   node q122.mjs probe120                     a 120 ledger refuses a dob_internal_conflict row
//   node q122.mjs probe122                     a 122 ledger admits it under the 120 rules, nothing else relaxed
//   node q122.mjs precond <sqlfile>            122 refuses to run on a hand-altered ledger (rolled back)
//   node q122.mjs rollback <expect ok|fail>    the documented rollback (re-create 120's constraints), rolled back
//   node q122.mjs count                        ledger rows by type (counts only)
import { createRequire } from 'node:module';
// Resolved from the checkout the probe runs in (cwd), not from this script's directory.
const postgres = createRequire(`${process.cwd()}/`)('postgres');
import { readFileSync } from 'node:fs';

const [mode, arg] = process.argv.slice(2);
const ownerUrl = process.env.AFLDB_TEST_DATABASE_URL;
const importUrl = process.env.AFLDB_TEST_IMPORT_DATABASE_URL;
const name = new URL(ownerUrl).pathname.slice(1);
if (!/^afldb_v2_j426[a-z0-9_]*_test$/.test(name) || new URL(ownerUrl).hostname !== '127.0.0.1') {
  throw new Error('refusing: not a J disposable database');
}
const owner = postgres(ownerUrl, { max: 1, onnotice: () => {} });
const imp = postgres(importUrl, { max: 1, onnotice: () => {} });
const out = (k, v) => console.log(JSON.stringify({ db: name, check: k, ...v }));
const ADMIN = 900426;
const EVIDENCE = { external_id: 'players/Q/Q426_Fixture.html', dates: ['1950-03-03', '1950-04-04'],
  occurrences: { '1950-03-03': 1, '1950-04-04': 2 }, stored_dob: '1950-03-03' };

async function attempt(label, fn, expectCode) {
  try {
    const r = await fn();
    out(label, { outcome: 'ok', expected: expectCode ?? 'ok', pass: expectCode === undefined, rows: Array.isArray(r) ? r.length : null });
  } catch (e) {
    out(label, { outcome: 'error', code: e.code ?? null, constraint: e.constraint_name ?? null,
      message: String(e.message).slice(0, 160), expected: expectCode ?? 'ok', pass: expectCode !== undefined && e.code === expectCode });
  }
}
const ins = (db, row) => db`
  INSERT INTO data_issue_adjudications (issue_type, subject_key, decision, reason, evidence, evidence_fingerprint,
                                        supersedes_id, admin_user_id, workflow)
  VALUES (${row.type}, ${row.subject}, ${row.decision ?? 'accepted'}, 'J qualification fixture reason',
          ${JSON.stringify(row.evidence ?? EVIDENCE)}::text::jsonb,
          ${row.fingerprint ?? null}::text, ${row.supersedes ?? null}::bigint, ${ADMIN}, 'AFLDB-ISSUE-419')
  RETURNING id::text AS id`;
// The fingerprint is md5 of the canonical jsonb text: let the database compute it, exactly as the application does.
const insFp = (db, row) => db`
  INSERT INTO data_issue_adjudications (issue_type, subject_key, decision, reason, evidence, evidence_fingerprint,
                                        supersedes_id, admin_user_id, workflow)
  SELECT ${row.type}, ${row.subject}, ${row.decision ?? 'accepted'}, 'J qualification fixture reason', e, md5(e::text),
         ${row.supersedes ?? null}::bigint, ${ADMIN}, 'AFLDB-ISSUE-419'
    FROM (SELECT ${JSON.stringify(row.evidence ?? EVIDENCE)}::text::jsonb AS e) x
  RETURNING id::text AS id`;

try {
  if (mode === 'defs') {
    const defs = await owner`
      SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conrelid = 'public.data_issue_adjudications'::regclass ORDER BY conname`;
    for (const d of defs) out('constraint', { name: d.conname, def: d.def });
    const [m] = await owner`SELECT count(*)::int AS n, max(name) AS max FROM afldb_meta.schema_migrations`;
    out('migrations', { count: m.n, max: m.max });
  } else if (mode === 'seed-admin') {
    await owner`INSERT INTO auth_users (id, email, role) OVERRIDING SYSTEM VALUE
                VALUES (${ADMIN}, ${`j426-q-${name}@example.invalid`}, 'super_admin') ON CONFLICT (id) DO NOTHING`;
    out('seed-admin', { id: ADMIN });
  } else if (mode === 'count') {
    const rows = await owner`SELECT issue_type, decision, count(*)::int AS n FROM data_issue_adjudications GROUP BY 1, 2 ORDER BY 1, 2`;
    out('ledger-counts', { rows });
  } else if (mode === 'probe120') {
    await attempt('120-refuses-internal-type', () => insFp(imp, { type: 'dob_internal_conflict', subject: 'afltables:players/Q/Q426_Fixture.html' }), '23514');
    await attempt('120-admits-dob-conflict', () => imp.begin(async (tx) => { await insFp(tx, { type: 'dob_conflict', subject: 'afltables:players/Q/Q426_Probe.html',
      evidence: { assertions: [], stored_dob: null } }); throw Object.assign(new Error('rolled back on purpose'), { code: 'ROLLBACK_OK' }); }), 'ROLLBACK_OK');
  } else if (mode === 'probe122') {
    const S = 'afltables:players/Q/Q426_Fixture.html';
    let accepted = null;
    await attempt('122-admits-internal-accept', async () => { const r = await insFp(imp, { type: 'dob_internal_conflict', subject: S }); accepted = r[0].id; return r; });
    await attempt('122-admits-internal-manual-subject', () => insFp(imp, { type: 'dob_internal_conflict', subject: 'manual_admin_edit:j426-fixture-token',
      evidence: { ...EVIDENCE, external_id: null, stored_dob: null } }));
    await attempt('122-refuses-internal-bare-player-subject', () => insFp(imp, { type: 'dob_internal_conflict', subject: 'player 1' }), '23514');
    await attempt('122-refuses-internal-draftguru-subject', () => insFp(imp, { type: 'dob_internal_conflict', subject: 'draftguru-person:/players/x' }), '23514');
    await attempt('122-refuses-backlog-afltables-subject', () => insFp(imp, { type: 'unlinked_player_with_games', subject: S, evidence: { reported_games: 3 } }), '23514');
    await attempt('122-refuses-unknown-type', () => insFp(imp, { type: 'dob_other', subject: S }), '23514');
    await attempt('122-refuses-bad-fingerprint', () => ins(imp, { type: 'dob_internal_conflict', subject: 'afltables:players/Q/Q426_Other.html', fingerprint: 'x' }), '23514');
    await attempt('122-refuses-second-first-decision', () => insFp(imp, { type: 'dob_internal_conflict', subject: S }), '23505');
    let dob = null;
    await attempt('122-admits-dob-conflict-same-subject', async () => { const r = await insFp(imp, { type: 'dob_conflict', subject: S,
      evidence: { assertions: [], stored_dob: '1950-03-03' } }); dob = r[0].id; return r; });
    await attempt('122-refuses-cross-type-reopen', () => insFp(imp, { type: 'dob_internal_conflict', subject: S, decision: 'reopened', supersedes: dob }), '23503');
    await attempt('122-admits-same-type-reopen', () => insFp(imp, { type: 'dob_internal_conflict', subject: S, decision: 'reopened', supersedes: accepted }));
    await attempt('122-refuses-second-supersede', () => insFp(imp, { type: 'dob_internal_conflict', subject: S, decision: 'accepted', supersedes: accepted }), '23505');
    await attempt('122-import-refused-update', () => imp`UPDATE data_issue_adjudications SET reason = 'changed reason here' WHERE id = ${accepted}::bigint`, '42501');
    await attempt('122-import-refused-delete', () => imp`DELETE FROM data_issue_adjudications WHERE id = ${accepted}::bigint`, '42501');
    await attempt('122-owner-refused-update', () => owner`UPDATE data_issue_adjudications SET reason = 'changed reason here' WHERE id = ${accepted}::bigint`, 'P0001');
    await attempt('122-owner-refused-delete', () => owner`DELETE FROM data_issue_adjudications WHERE id = ${accepted}::bigint`, 'P0001');
  } else if (mode === 'precond') {
    const file = readFileSync(arg, 'utf8');
    // A hand-altered ledger: the issue_type CHECK replaced by a different (wider) one. 122 must refuse, and the
    // transaction leaves the database unchanged.
    await attempt('122-refuses-altered-type-check', () => owner.begin(async (tx) => {
      await tx.unsafe(`ALTER TABLE data_issue_adjudications DROP CONSTRAINT data_issue_adjudications_issue_type_check,
        ADD CONSTRAINT data_issue_adjudications_issue_type_check CHECK (issue_type IN ('unlinked_player_with_games', 'dob_conflict', 'x'))`);
      await tx.unsafe(file);
    }), 'P0001');
    await attempt('122-refuses-missing-subject-check', () => owner.begin(async (tx) => {
      await tx.unsafe('ALTER TABLE data_issue_adjudications DROP CONSTRAINT data_issue_adjudications_subject_ck');
      await tx.unsafe(file);
    }), 'P0001');
    const [t] = await owner`SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
                             WHERE conname = 'data_issue_adjudications_issue_type_check'`;
    out('precond-left-unchanged', { def: t.def });
  } else if (mode === 'rollback') {
    const ROLLBACK = `ALTER TABLE data_issue_adjudications
      DROP CONSTRAINT data_issue_adjudications_issue_type_check,
      ADD CONSTRAINT data_issue_adjudications_issue_type_check CHECK (issue_type IN ('unlinked_player_with_games', 'dob_conflict')),
      DROP CONSTRAINT data_issue_adjudications_subject_ck,
      ADD CONSTRAINT data_issue_adjudications_subject_ck CHECK (
           (issue_type = 'unlinked_player_with_games' AND subject_key ~ '^draftguru-person:.+$')
        OR (issue_type = 'dob_conflict' AND subject_key ~ '^(afltables:.+|manual_admin_edit:.+)$'))`;
    await attempt(`rollback-expect-${arg}`, () => owner.begin(async (tx) => {
      await tx.unsafe(ROLLBACK);
      throw Object.assign(new Error('rolled back on purpose'), { code: 'ROLLBACK_OK' });
    }), arg === 'ok' ? 'ROLLBACK_OK' : '23514');
  } else {
    throw new Error(`unknown mode ${mode}`);
  }
} finally {
  await owner.end({ timeout: 5 });
  await imp.end({ timeout: 5 });
}
