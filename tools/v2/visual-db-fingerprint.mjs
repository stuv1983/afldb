/**
 * Read-only fingerprint of the tables a visual-state run can touch, for proving a database was NOT changed
 * (the source clone and template are compared before and after a run). Invoke through isolated-pg run:
 *
 *   node node_modules/tsx/dist/cli.mjs tools/v2/isolated-pg.ts run <db> -- node tools/v2/visual-db-fingerprint.mjs
 *
 * Prints one `table rows md5` line per table and a combined digest. Opens one READ ONLY transaction.
 *
 * AFLDB-ISSUE-362 (the repository is public): an authentication/beta table (auth_users here) prints
 * `table rows host-only` and its digest never reaches stdout or the combined digest. Set
 * AFLDB_FP_HOST_ONLY=<path outside the repository> to keep those digests in a 0600 file, then compare two
 * such files on the host (`cmp -s a b && echo EQUAL || echo DIFFER`); record only EQUAL/DIFFER. Without it the
 * output says plainly that those tables were neither retained nor compared. A target inside the repository is
 * refused (a host-only file must never be committable).
 */
import { createHash } from 'node:crypto';
import { existsSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { HOST_ONLY_FILE, isSensitiveTable } from '../dev/evidence-check.mjs';

export const FINGERPRINT_TABLES = ['award_proposals', 'award_proposal_decisions', 'award_winners', 'derived_award_results',
  'derived_award_projections', 'brownlow_season_votes', 'brownlow_round_votes', 'brownlow_eligibility_decisions',
  'data_edits', 'data_issues', 'data_submissions', 'data_submission_rows', 'matches', 'player_match_stats',
  'match_period_scores', 'players', 'external_identities', 'import_batches', 'canonical_applications',
  'promotion_candidates', 'import_rejections', 'site_settings', 'auth_users', 'staging.source_records',
  'staging.source_record_versions', 'staging.afl_api_match', 'staging.afl_api_brownlow_vote'];
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Pure formatter: stdout lines (counts and non-sensitive digests only) and the host-only lines. A sensitive
 * table's digest is never in `stdout` and never in the combined digest.
 *
 * @param {string} database
 * @param {{ table: string, rows: number, digest: string }[]} rows
 * @returns {{ stdout: string[], hostOnly: string[] }}
 */
export function formatFingerprint(database, rows) {
  const out = [`database ${database}`];
  const hostOnly = [];
  for (const { table, rows: n, digest } of rows) {
    if (isSensitiveTable(table)) {
      out.push(`${table} ${n} host-only`);
      hostOnly.push(`${table} ${n} ${digest}`);
    } else {
      out.push(`${table} ${n} ${digest}`);
    }
  }
  const combined = createHash('sha256').update(out.slice(1).join('\n')).digest('hex');
  return { stdout: [...out, `combined ${combined}`], hostOnly };
}

/**
 * Where the host-only digests go: a *.host-only file outside the repository, or nowhere (said plainly).
 *
 * @param {string | undefined} target
 * @param {number} count
 * @param {string} [repoRoot]
 * @returns {{ write: boolean, line: string }}
 */
export function hostOnlyDisposition(target, count, repoRoot = REPO_ROOT) {
  if (!count) return { write: false, line: 'host-only digests: none (no authentication table fingerprinted)' };
  if (!target) {
    return { write: false, line: `host-only digests: ${count} table(s) NOT RETAINED and NOT COMPARED (set AFLDB_FP_HOST_ONLY=<file>.host-only outside the repository to compare them)` };
  }
  if (!HOST_ONLY_FILE.test(target)) throw new Error('AFLDB_FP_HOST_ONLY must name a *.host-only file (kept off the repository)');
  const abs = resolve(target).toLowerCase();
  const root = resolve(repoRoot).toLowerCase();
  if (abs === root || abs.startsWith(root + sep) || abs.startsWith(`${root}/`)) {
    throw new Error('AFLDB_FP_HOST_ONLY must be outside the repository checkout');
  }
  return { write: true, line: `host-only digests: ${count} table(s) written to the AFLDB_FP_HOST_ONLY file (not printed)` };
}

async function main() {
  if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Error('Isolated runner required');
  const { default: postgres } = await import('postgres');
  const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL ?? '', { max: 1, onnotice: () => {} });
  try {
    const { database, rows } = await sql.begin('ISOLATION LEVEL REPEATABLE READ READ ONLY', async (tx) => {
      const [db] = await tx`SELECT current_database() AS name`;
      const found = [];
      for (const table of FINGERPRINT_TABLES) {
        const [row] = await tx.unsafe(`SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t::text), '')) AS digest FROM ${table} t`);
        found.push({ table, rows: row.rows, digest: row.digest });
      }
      return { database: db.name, rows: found };
    });
    const result = formatFingerprint(database, rows);
    console.log(result.stdout.join('\n'));
    const target = process.env.AFLDB_FP_HOST_ONLY;
    const disposition = hostOnlyDisposition(target, result.hostOnly.length);
    if (disposition.write && target) writeFileSync(target, `${result.hostOnly.join('\n')}\n`, { mode: 0o600, flag: 'wx' });
    console.log(disposition.line);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(import.meta.url))) {
  await main();
}
