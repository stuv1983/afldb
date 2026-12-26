/**
 * AFLDB-ISSUE-421 — replay the durable discrepancy decisions (`data_issue_adjudications`, migration 120) onto
 * `data_issues`.
 *
 *     AFLDB_IMPORT_DATABASE_URL=<afldb_import DSN> \
 *       node --import tsx tools/migration/replay_data_issue_adjudications.ts            (dry run: report, roll back)
 *     ... --apply                                                                       (commit)
 *     ... --json <file>                                                                 (also write the report)
 *     ... --expect-database <name>      refuse unless connected to exactly this database (review RP LOW-5)
 *
 * Every lock waits at most `lock_timeout` (5 s; a busy import makes the run fail cleanly, nothing committed) and a
 * statement at most `statement_timeout` (300 s).
 *
 * WHEN. docs/production-promotion.md section 8, "Post-promotion state", step 1: after the reinstatement (which brought
 * the ledger back from the pre-cutover backup) and after `replay_admin_overrides('players')` (a replayed date of birth
 * is part of the birth-date evidence). It is idempotent, so it may also be run on a live database after any import;
 * an unchanged ledger and unchanged evidence write nothing.
 *
 * WHAT. For every subject, the LATEST decision (the head of its line) decides:
 *
 *   reopened              nothing is applied: an administrator reversed the acceptance.
 *   accepted              the subject's OPEN row is resolved as that acceptance only when it presents the evidence the
 *                         administrator accepted, for the same stable subject:
 *                           unlinked_player_with_games  the open row under the same issue_key, recording the accepted
 *                                                       reported games, for a person who is still an unlinked backlog
 *                                                       person reporting that figure;
 *                           dob_conflict                the open row of the ONE player the stored durable identity
 *                                                       resolves to, whose every assertion (pass key, source record
 *                                                       key, asserted date, date at detection) was accepted, with the
 *                                                       same stored date.
 *                         Anything else is reported and left open (`evidence_changed`, `unresolved_identity`,
 *                         `ambiguous_identity`). No acceptance is ever moved to another person or another source
 *                         record, and nothing is matched by name.
 *
 * WHAT IT WRITES. Only the open `data_issues` row it resolves (`resolution = 'accepted: <reason>'`, `details.acceptance`
 * naming the ledger row, the ORIGINAL administrator and decision time, and the replay), and for a birth date the D5
 * recompute of that player's `dob_disputed`. It never inserts or deletes a `data_issues` row (no duplicate can appear),
 * never writes the ledger, `data_edits` or `auth_audit_log` (the decision was audited when it was made; a replay is
 * not a new decision), and never links a player or writes a date of birth.
 *
 * CONCURRENCY (review RP MED-1). The heads are read once, but each subject is decided again under the same locks an
 * administrator's acceptance or reopen takes, in the same order: the row locks (backlog: the person, then the issue;
 * birth date: the issue, then the player), then the per-subject advisory lock, then the head is RE-READ. If another
 * decision was committed in between (an audited reopen, or a new acceptance), nothing is applied (`superseded`), and
 * the resolving UPDATE itself refuses a decision that has been superseded.
 *
 * Atomic: one transaction (the caller's when used as a library). No DSN is printed.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import postgres, { type TransactionSql } from 'postgres';

import {
  ADJUDICATION_HEAD_SQL,
  ADJUDICATION_SUBJECT_LOCK_SQL,
  ACCEPTANCE_DETAILS_VERSION,
  ACCEPTANCE_PREFIX,
  ACCEPTANCE_WORKFLOW,
  BACKLOG_ISSUE_KEY_PREFIX,
  BACKLOG_ISSUE_TYPE,
  DOB_ISSUE_TYPE,
  REPLAY_OUTCOMES,
  REPLAY_TOOL,
  backlogEvidenceSql,
  dobEvidenceCoveredSql,
  dobEvidenceSql,
  fingerprintSql,
  playerProfileCountSql,
  subjectPlayersSql,
  type ReplayOutcome,
} from '../../src/lib/data-issue-adjudication';

export type ReplaySubjectResult = {
  adjudicationId: string;
  issueType: string;
  subjectKey: string;
  outcome: ReplayOutcome;
  /** The `data_issues` row resolved, already carrying the acceptance, or found open with other evidence. */
  issueId: string | null;
  playerId: number | null;
};

export type ReplayReport = {
  format: 'afldb.data_issue_adjudication_replay.v1';
  applied: boolean;
  subjects: number;
  counts: Record<ReplayOutcome, number>;
  results: ReplaySubjectResult[];
};

type Head = {
  id: string; issueType: string; subjectKey: string; decision: string; reason: string; adminUserId: number;
  createdAt: string; fingerprint: string;
};

/** The resolution write, shared by both kinds. `$1` issue id, `$2` adjudication id. */
const RESOLVE_SQL = `
  UPDATE data_issues d
     SET resolved_at = now(),
         resolution = '${ACCEPTANCE_PREFIX}' || a.reason,
         details = coalesce(d.details, '{}'::jsonb) || jsonb_build_object('acceptance', jsonb_build_object(
           'version', ${ACCEPTANCE_DETAILS_VERSION}, 'workflow', a.workflow, 'adjudication_id', a.id,
           'admin_user_id', a.admin_user_id, 'reason', a.reason,
           'decided_at', to_char(a.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
           'replayed', jsonb_build_object('tool', '${REPLAY_TOOL}',
                                          'at', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))
           || CASE WHEN a.issue_type = '${DOB_ISSUE_TYPE}'
                   THEN jsonb_build_object('stored_dob', a.evidence -> 'stored_dob') ELSE '{}'::jsonb END)
    FROM data_issue_adjudications a
   WHERE d.id = $1::bigint AND a.id = $2::bigint AND d.resolved_at IS NULL
     -- Review RP MED-1: never apply a decision that has since been superseded (reopened, or accepted again).
     AND a.decision = 'accepted'
     AND NOT EXISTS (SELECT 1 FROM data_issue_adjudications n WHERE n.supersedes_id = a.id)
  RETURNING d.id::text AS id`;

/**
 * Review RP MED-1: with the subject's row locks held, take the advisory lock an acceptance and a reopen take, and
 * re-read the head. True when the decision being replayed is still the subject's standing acceptance.
 */
async function stillHead(tx: TransactionSql, head: Head): Promise<boolean> {
  await tx.unsafe(ADJUDICATION_SUBJECT_LOCK_SQL, [head.issueType, head.subjectKey]);
  const [now] = await tx.unsafe<{ id: string; decision: string }[]>(ADJUDICATION_HEAD_SQL, [head.issueType, head.subjectKey]);
  return now !== undefined && now.id === head.id && now.decision === 'accepted';
}

async function alreadyApplied(tx: TransactionSql, head: Head, playerId: number | null): Promise<string | null> {
  const rows = head.issueType === BACKLOG_ISSUE_TYPE
    ? await tx<{ id: string }[]>`
        SELECT id::text AS id FROM data_issues
         WHERE issue_type = ${BACKLOG_ISSUE_TYPE} AND issue_key = ${head.subjectKey} AND resolved_at IS NOT NULL
           AND details -> 'acceptance' ->> 'adjudication_id' = ${head.id}
         ORDER BY data_issues.id DESC LIMIT 1`
    : await tx<{ id: string }[]>`
        SELECT id::text AS id FROM data_issues
         WHERE issue_type = ${DOB_ISSUE_TYPE} AND entity_type = 'player' AND entity_id = ${playerId}
           AND resolved_at IS NOT NULL AND details -> 'acceptance' ->> 'adjudication_id' = ${head.id}
         ORDER BY data_issues.id DESC LIMIT 1`;
  return rows[0]?.id ?? null;
}

async function replayBacklog(tx: TransactionSql, head: Head): Promise<ReplaySubjectResult> {
  const base = { adjudicationId: head.id, issueType: head.issueType, subjectKey: head.subjectKey, playerId: null };
  const playerUrl = head.subjectKey.slice(BACKLOG_ISSUE_KEY_PREFIX.length);
  // Lock order as the acceptance and the writer: the person, then the issue.
  const [person] = await tx<{ playerId: number | null; backlog: boolean; games: number | null }[]>`
    SELECT player_id AS "playerId", is_matching_backlog AS backlog, reported_games AS games
      FROM draft_persons
     WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru') AND player_url = ${playerUrl}
     FOR UPDATE`;
  const [open] = await tx.unsafe<{ id: string; fingerprint: string; games: unknown }[]>(`
    SELECT d.id::text AS id, ${fingerprintSql(backlogEvidenceSql('d'))} AS fingerprint,
           d.details -> 'reported_games' AS games
      FROM data_issues d
     WHERE d.issue_type = '${BACKLOG_ISSUE_TYPE}' AND d.issue_key = $1 AND d.resolved_at IS NULL
     FOR UPDATE`, [head.subjectKey]);
  if (!open) {
    const done = await alreadyApplied(tx, head, null);
    return { ...base, outcome: done ? 'already_applied' : 'no_open_issue', issueId: done };
  }
  const personAgrees = person !== undefined && person.playerId === null && person.backlog
    && person.games !== null && open.games === person.games;
  if (!(await stillHead(tx, head))) return { ...base, outcome: 'superseded', issueId: open.id };
  if (open.fingerprint !== head.fingerprint || !personAgrees) {
    return { ...base, outcome: 'evidence_changed', issueId: open.id };
  }
  const resolved = await tx.unsafe<{ id: string }[]>(RESOLVE_SQL, [open.id, head.id]);
  if (resolved.length !== 1) return { ...base, outcome: 'superseded', issueId: open.id };
  return { ...base, outcome: 'applied', issueId: open.id };
}

async function resolveSubjectPlayer(tx: TransactionSql, subjectKey: string): Promise<number[]> {
  // The reverse of player-identity.ts resolvePlayerIdentity (one shared fragment): the same trusted rows, never a name.
  const [row] = await tx.unsafe<{ players: number[] }[]>(`SELECT ${subjectPlayersSql('$1::text')} AS players`, [subjectKey]);
  return (row?.players ?? []).map(Number);
}

async function replayDob(tx: TransactionSql, head: Head): Promise<ReplaySubjectResult> {
  const base = { adjudicationId: head.id, issueType: head.issueType, subjectKey: head.subjectKey };
  const players = await resolveSubjectPlayer(tx, head.subjectKey);
  if (players.length === 0) return { ...base, outcome: 'unresolved_identity', issueId: null, playerId: null };
  if (players.length > 1) return { ...base, outcome: 'ambiguous_identity', issueId: null, playerId: null };
  const playerId = players[0];
  // resolvePlayerIdentity refuses a player holding more than one AFL Tables profile (an unreconciled merge); so does
  // the replay: which person the acceptance was about is then not settled.
  const [{ profiles }] = await tx.unsafe<{ profiles: number }[]>(`SELECT ${playerProfileCountSql('$1::int')} AS profiles`, [playerId]);
  if (profiles > 1) return { ...base, outcome: 'ambiguous_identity', issueId: null, playerId };
  // Lock order as the acceptance and the birth-date passes: the issue, then the player.
  const [open] = await tx<{ id: string }[]>`
    SELECT id::text AS id FROM data_issues
     WHERE entity_type = 'player' AND entity_id = ${playerId} AND issue_type = ${DOB_ISSUE_TYPE} AND resolved_at IS NULL
     FOR UPDATE`;
  if (!open) {
    const done = await alreadyApplied(tx, head, playerId);
    return { ...base, outcome: done ? 'already_applied' : 'no_open_issue', issueId: done, playerId };
  }
  await tx`SELECT id FROM players WHERE id = ${playerId} FOR UPDATE`;
  if (!(await stillHead(tx, head))) return { ...base, outcome: 'superseded', issueId: open.id, playerId };
  const [cover] = await tx.unsafe<{ covered: boolean }[]>(`
    SELECT ${dobEvidenceCoveredSql('a.evidence', dobEvidenceSql('d', 'p'))} AS covered
      FROM data_issues d JOIN players p ON p.id = d.entity_id, data_issue_adjudications a
     WHERE d.id = $1::bigint AND a.id = $2::bigint`, [open.id, head.id]);
  if (cover?.covered !== true) return { ...base, outcome: 'evidence_changed', issueId: open.id, playerId };
  const resolved = await tx.unsafe<{ id: string }[]>(RESOLVE_SQL, [open.id, head.id]);
  if (resolved.length !== 1) return { ...base, outcome: 'superseded', issueId: open.id, playerId };
  // D5 (migration 072 section 11): the flag equals "has an open birth-date issue", for this player only.
  await tx`
    UPDATE players p
       SET dob_disputed = EXISTS (
             SELECT 1 FROM data_issues d
              WHERE d.entity_type = 'player' AND d.entity_id = p.id
                AND d.issue_type IN ('dob_conflict', 'dob_internal_conflict') AND d.resolved_at IS NULL)
     WHERE p.id = ${playerId}`;
  return { ...base, outcome: 'applied', issueId: open.id, playerId };
}

/** Replay every subject's latest decision, inside the caller's transaction. Writes only as described above. */
export async function replayDataIssueAdjudications(tx: TransactionSql): Promise<Omit<ReplayReport, 'applied'>> {
  // `data_issue_adjudications.id`: a bare `id` in ORDER BY is the text output column, and '9' sorts after '10'.
  const heads = await tx<Head[]>`
    SELECT DISTINCT ON (issue_type, subject_key)
           id::text AS id, issue_type AS "issueType", subject_key AS "subjectKey", decision, reason,
           admin_user_id AS "adminUserId", created_at::text AS "createdAt", evidence_fingerprint AS fingerprint
      FROM data_issue_adjudications
     ORDER BY issue_type, subject_key, data_issue_adjudications.id DESC`;
  const results: ReplaySubjectResult[] = [];
  for (const head of heads) {
    if (head.decision === 'reopened') {
      results.push({ adjudicationId: head.id, issueType: head.issueType, subjectKey: head.subjectKey, outcome: 'reopened',
        issueId: null, playerId: null });
    } else if (head.issueType === BACKLOG_ISSUE_TYPE) {
      results.push(await replayBacklog(tx, head));
    } else if (head.issueType === DOB_ISSUE_TYPE) {
      results.push(await replayDob(tx, head));
    } else {
      throw new Error(`replay: unknown issue type ${head.issueType} in the ledger`);
    }
  }
  const counts = Object.fromEntries(REPLAY_OUTCOMES.map((o) => [o, 0])) as Record<ReplayOutcome, number>;
  for (const r of results) counts[r.outcome] += 1;
  return { format: 'afldb.data_issue_adjudication_replay.v1', subjects: heads.length, counts, results };
}

/** The one-line summary the CLI prints (and the promotion record keeps). */
export function replaySummary(report: ReplayReport): string {
  return `data_issue adjudications (${report.applied ? 'APPLIED' : 'dry run, rolled back'}): ${report.subjects} subject(s); `
    + REPLAY_OUTCOMES.map((o) => `${o} ${report.counts[o]}`).join(', ');
}

class DryRunRollback extends Error {}

/** Lock and statement bounds of a CLI run (review RP LOW-5): a busy import fails the run cleanly, nothing committed. */
export const REPLAY_LOCK_TIMEOUT = '5s';
export const REPLAY_STATEMENT_TIMEOUT = '300s';

export type ReplayArgs = { apply: boolean; jsonOut?: string; expectDatabase?: string };

/** Parse the CLI arguments; null on a usage error. */
export function parseReplayArgs(argv: readonly string[]): ReplayArgs | null {
  const out: ReplayArgs = { apply: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') out.apply = true;
    else if ((arg === '--json' || arg === '--expect-database') && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      if (arg === '--json') out.jsonOut = argv[i + 1]; else out.expectDatabase = argv[i + 1];
      i += 1;
    } else return null;
  }
  return out;
}

async function main(argv: string[]): Promise<number> {
  const args = parseReplayArgs(argv);
  if (!args) {
    console.error('usage: replay_data_issue_adjudications.ts [--apply] [--json <file>] [--expect-database <name>]');
    return 2;
  }
  const { apply, jsonOut, expectDatabase } = args;
  const dsn = process.env.AFLDB_IMPORT_DATABASE_URL;
  if (!dsn) {
    console.error('AFLDB_IMPORT_DATABASE_URL is not set (the replay runs as the import role).');
    return 2;
  }
  const db = postgres(dsn, { max: 1, onnotice: () => {} });
  let report: ReplayReport | null = null;
  try {
    await db.begin(async (tx) => {
      await tx`SELECT set_config('lock_timeout', ${REPLAY_LOCK_TIMEOUT}, true),
                      set_config('statement_timeout', ${REPLAY_STATEMENT_TIMEOUT}, true)`;
      const [who] = await tx<{ db: string; role: string }[]>`SELECT current_database() AS db, current_user AS role`;
      console.log(`replay: database ${who.db} as ${who.role} (workflow ${ACCEPTANCE_WORKFLOW})`);
      if (expectDatabase !== undefined && who.db !== expectDatabase) {
        throw new Error(`connected to ${who.db}, not the expected ${expectDatabase}; nothing was read or written`);
      }
      report = { ...(await replayDataIssueAdjudications(tx)), applied: apply };
      if (!apply) throw new DryRunRollback();
    }).catch((error: unknown) => { if (!(error instanceof DryRunRollback)) throw error; });
  } finally {
    await db.end({ timeout: 5 });
  }
  const final = report as ReplayReport | null;
  if (!final) return 1;
  for (const r of final.results) {
    if (r.outcome !== 'applied' && r.outcome !== 'already_applied') {
      console.log(`  ${r.outcome}: adjudication ${r.adjudicationId} ${r.issueType} ${r.subjectKey}`
        + `${r.issueId ? ` (issue ${r.issueId})` : ''}`);
    }
  }
  console.log(replaySummary(final));
  if (jsonOut) writeFileSync(jsonOut, `${JSON.stringify(final, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (error: unknown) => {
    console.error(`replay failed (nothing committed): ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
