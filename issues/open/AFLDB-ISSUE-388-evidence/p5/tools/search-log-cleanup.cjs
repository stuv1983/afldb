// deploy | ISSUE-388 P5 guarded one-transaction delete of tagged search log rows
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// ISSUE-388 P5 (adapted 12 Dec 2026 from p4/tools/search-log-cleanup.cjs; plan 10.2, amendments 15.6, launch review 3.5, owner decision 1):
// count, and (with --delete <expected>) delete, exactly the nl_search_log rows tagged afldb-issue388-p5. REFUSES any other tag. A row with no
// tag, or another run's tag, is outside the authorisation and is never touched.
//   --check            (the default, and the run after every pass) prints the FIVE counts and deletes nothing; exits 1 when a reference exists:
//                        tagged                  nl_search_log rows with the P5 tag
//                        untaggedChildren        rows whose parent_search_id is a tagged row and whose own tag is not the P5 tag (047 :66, NO ACTION)
//                        reviews                 nl_search_review rows for a tagged row (047 :105, NO ACTION)
//                        feedback                nl_search_feedback rows joined to a tagged row by client_ref (049, no foreign key)
//                        healthRefs              app_health_events.related_search_id references to a tagged row (052 :49, SET NULL)
//   --delete <n>       ONE transaction: assert current_database() = afldb_dev; SET LOCAL lock_timeout = '5s' (abort rather than queue); take
//                      migration 081's four table locks in its order (review, feedback, health events, log: lines 115-118) so the zero counts hold
//                      through the delete; the tagged count must EQUAL n (below or above aborts to the owner); the four reference counts must be 0;
//                      DELETE the tagged rows; the deleted count must equal n; otherwise it rolls back and deletes nothing. n may be 0 (the
//                      recorded before/after proof). Before and after counts are printed. All kit servers are stopped first (the caller's duty).
// Owner role (AFLDB_OWNER_DATABASE_URL from the workspace .env copy). Prints counts only; never a DSN.
// Usage: node search-log-cleanup.cjs <workspace-repo> afldb-issue388-p5 [--check | --delete <expected>]
const path = require('node:path');
const { createRequire } = require('node:module');
const { RUN_TAG, readEnv } = require('./lib-telemetry.cjs');

const argv = process.argv.slice(2);
const repo = argv[0];
const tag = argv[1];
const di = argv.indexOf('--delete');
const expected = di > 0 ? Number(argv[di + 1]) : null;
if (tag !== RUN_TAG) throw new Error(`refuse: unexpected run tag (only ${RUN_TAG})`);
if (di > 0 && argv.includes('--check')) throw new Error('refuse: --check and --delete are exclusive');
if (expected !== null && (!Number.isInteger(expected) || expected < 0)) throw new Error('refuse: --delete needs a non-negative integer');
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

async function counts(q) {
  const [r] = await q`
    WITH t AS (SELECT id, client_ref FROM nl_search_log WHERE run_tag = ${tag})
    SELECT (SELECT count(*) FROM t)::int AS tagged,
           (SELECT count(*) FROM nl_search_log c WHERE c.parent_search_id IN (SELECT id FROM t) AND c.run_tag IS DISTINCT FROM ${tag})::int AS untagged_children,
           (SELECT count(*) FROM nl_search_review r WHERE r.search_log_id IN (SELECT id FROM t))::int AS reviews,
           (SELECT count(*) FROM nl_search_feedback f WHERE f.client_ref IN (SELECT client_ref FROM t WHERE client_ref IS NOT NULL))::int AS feedback,
           (SELECT count(*) FROM app_health_events h WHERE h.related_search_id IN (SELECT id FROM t))::int AS health_refs`;
  return { tagged: r.tagged, untaggedChildren: r.untagged_children, reviews: r.reviews, feedback: r.feedback, healthRefs: r.health_refs };
}
const referenced = (c) => c.untaggedChildren + c.reviews + c.feedback + c.healthRefs;

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    if (expected === null) {
      await sql`SET default_transaction_read_only = on`;
      const [{ db }] = await sql`SELECT current_database() AS db`;
      if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
      const c = await counts(sql);
      console.log(JSON.stringify({ at: new Date().toISOString(), mode: 'check', tag, ...c, referencesToTagged: referenced(c) }));
      if (referenced(c) > 0) { console.error('a reference to a tagged row exists: stop and tell the owner (a delete would touch rows outside the authorisation)'); process.exitCode = 1; }
      return;
    }
    const before = await counts(sql);
    const [inTx, deleted] = await sql.begin(async (tx) => {
      const [{ db }] = await tx`SELECT current_database() AS db`;
      if (db !== 'afldb_dev') throw new Error(`abort: database is ${db}`);
      await tx.unsafe("SET LOCAL lock_timeout = '5s'");
      // migration 081's order: child before parent
      await tx.unsafe('LOCK TABLE public.nl_search_review   IN SHARE ROW EXCLUSIVE MODE');
      await tx.unsafe('LOCK TABLE public.nl_search_feedback IN SHARE ROW EXCLUSIVE MODE');
      await tx.unsafe('LOCK TABLE public.app_health_events  IN SHARE ROW EXCLUSIVE MODE');
      await tx.unsafe('LOCK TABLE public.nl_search_log      IN SHARE ROW EXCLUSIVE MODE');
      const c = await counts(tx);
      if (c.tagged !== expected) throw new Error(`abort: ${c.tagged} tagged rows, expected ${expected} (${c.tagged < expected ? 'below: a clear or a reload' : 'above: an unreconciled write'}); nothing deleted`);
      if (referenced(c) > 0) throw new Error(`abort: references to tagged rows (untaggedChildren ${c.untaggedChildren}, reviews ${c.reviews}, feedback ${c.feedback}, healthRefs ${c.healthRefs}); nothing deleted`);
      const rows = await tx`DELETE FROM nl_search_log WHERE run_tag = ${tag} RETURNING 1`;
      if (rows.length !== expected) throw new Error(`abort: would delete ${rows.length}, expected ${expected}; rolled back`);
      return [c.tagged, rows.length];
    });
    const after = await counts(sql);
    console.log(JSON.stringify({ at: new Date().toISOString(), mode: 'delete', tag, before, expected, countInTransaction: inTx, deleted, after }));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
