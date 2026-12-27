import 'server-only';

import postgres from 'postgres';

import { authSql } from '@/db/authClient';
import { sql } from '@/db/client';
import { recordDataEdit } from '@/db/queries/audit-log';
import { resolvePlayerIdentity } from '@/db/queries/player-identity';
import {
  ACCEPTANCE_DETAILS_VERSION,
  ACCEPTANCE_PREFIX,
  ACCEPTANCE_WORKFLOW,
  ADJUDICATION_HEAD_SQL,
  ADJUDICATION_SUBJECT_LOCK_SQL,
  BACKLOG_ISSUE_KEY_PREFIX,
  BACKLOG_ISSUE_TYPE,
  DOB_INTERNAL_ISSUE_TYPE,
  DOB_ISSUE_TYPE,
  REOPENED_DETAILS_KEY,
  REOPENED_FROM_DETAILS_KEY,
  REPLAYABLE_ACCEPTANCES_SQL,
  backlogEvidenceSql,
  dobEvidenceSql,
  fingerprintSql,
  subjectPlayersSql,
} from '@/lib/data-issue-adjudication';

export {
  ACCEPTANCE_PREFIX, ACCEPTANCE_WORKFLOW, BACKLOG_ISSUE_KEY_PREFIX, BACKLOG_ISSUE_TYPE, DOB_INTERNAL_ISSUE_TYPE, DOB_ISSUE_TYPE,
} from '@/lib/data-issue-adjudication';

/**
 * AFLDB-ISSUE-419: the administrative workflow for the player discrepancies that AFLDB-ISSUE-416
 * round 2 records, so that adjudicating one needs no operator SQL.
 *
 * TWO WRITERS OWN THE ISSUES; THIS MODULE ONLY READS THEM AND RECORDS A DECISION ON THEM.
 *
 *  - `unlinked_player_with_games` (tools/rebuild/draftguru/backlog_issues.sql, run by both
 *    import_draftguru.py write paths): one keyed issue per DraftGuru matching-backlog person,
 *    `issue_key = 'draftguru-person:' || player_url`.
 *  - `dob_conflict` (tools/migration/enrich_birth_dates_afltables.py, and the two legacy passes):
 *    one open row per player (migration 072), assertions under `details.disputed_by.<pass>`.
 *
 * ACCEPTANCE IS THE ONLY MUTATION, and it is shaped so that each writer already respects it
 * (owner decision OD-G6, rules 4-7):
 *
 *  - It resolves the ONE open row (`resolved_at`, `resolution = 'accepted: <reason>'`) and adds
 *    `details.acceptance` (who, under which workflow, why). It never deletes a row, never edits
 *    the evidence the writer recorded, and never touches an already resolved row.
 *  - The backlog writer files nothing for a person whose latest resolved row carries a non-writer
 *    resolution recorded against the same `details.reported_games`. `accepted: ` can never be one
 *    of the writer's own resolutions (they begin `linked to player ` or are three fixed strings),
 *    and the evidence is left exactly as the writer stored it, so an unchanged re-import files
 *    nothing and a changed `reported_games` opens a new issue (rule 5).
 *  - The birth-date writer never refiles an assertion whose fingerprint (profile path, asserted
 *    date, stored date) appears in a RESOLVED row for the player, whatever the resolution text. The
 *    stored date is the one an acceptance kept (`details.acceptance.stored_dob`), else the one held
 *    at detection. Keeping `details.disputed_by` untouched is what makes the acceptance an
 *    adjudication of exactly the assertions shown; a new date, a new page or a move of the stored
 *    date is a new fingerprint and is filed again.
 *
 * WHAT IT NEVER DOES. No player is linked, unlinked or created; `draft_persons`, `draft_picks`
 * and `player_link_resolutions` are not written (identity decisions stay in /admin/player-links).
 * `players.dob` is never written: accepting a birth-date disagreement keeps the stored date. The
 * only player column touched is `dob_disputed`, recomputed for that one player by the writers' own
 * rule (migration 072 section 11, D5) so the flag still equals "has an open birth-date issue".
 *
 * AUDIT. The decision is durable in the resolved row itself (resolution, resolved_at and
 * `details.acceptance.admin_user_id`), in the same import-role transaction. A birth-date acceptance
 * also changes `players.dob_disputed`, so it writes the required `data_edits` row (table `players`,
 * a reference table for the season seal) in that transaction too; `data_edits` admits no
 * `draft_persons` row, so a backlog acceptance has no data_edits row (no player exists to audit
 * against, and auditing it against `draft_picks` would make the DraftGuru reload guard treat the
 * picks as administrator-edited). The Server Actions add the administrative activity row
 * (`auth_audit_log`, `data_issue.accepted`) on the auth pool, as every player-links action does.
 * What survives a killed process (tests/integration/player-discrepancy-durability.test.ts): before COMMIT is
 * sent, nothing; once it is sent, the whole decision with its ledger row (and, for a birth date, its
 * `data_edits` row), or nothing, never a part. The activity row is a second transaction after that: at most
 * one, never without the decision, and it can be missing, because the ledger is the required audit.
 *
 * DURABILITY (AFLDB-ISSUE-421). `data_issues` is import-writable and REBUILT: a rebuild and promotion
 * replace it, and its writers file every discrepancy open again. So every decision is also appended,
 * in the same transaction, to `data_issue_adjudications` (migration 120): a production-owned,
 * append-only ledger the promotion reinstates. It names the subject by STABLE identity only (the
 * backlog `issue_key`, or the player's durable `afltables:`/`manual_admin_edit:` identity from
 * player-identity.ts; a birth-date acceptance is refused for a player with none, or with an ambiguous
 * one) and carries the adjudicated evidence by value with its fingerprint, so no transient id is
 * needed to put it back. `tools/migration/replay_data_issue_adjudications.ts` re-applies each
 * standing acceptance whose evidence is unchanged; changed evidence stays open and the earlier
 * acceptance stays in the ledger as history. The ledger row is also the transactional audit of who
 * decided what and why (review RE LOW-2 / Q4): it commits with the resolution or not at all.
 *
 * REOPEN (AFLDB-ISSUE-419 Q2). The audited reversal of a standing acceptance: a `reopened` ledger
 * row superseding it, a `details.reopened` marker on the resolved row (which is kept), and a new open
 * row carrying the same evidence. The writers then treat the evidence as open again.
 *
 * Reads run on the public client, and app read is fail-closed (a table is readable by afldb_app only
 * through an explicit grant_app_read()): `data_issues`, `draft_persons`, `draft_picks` and
 * `player_birth_evidence` are app-readable through migrations 039 and 056, and the AFLDB-ISSUE-421
 * ledger `data_issue_adjudications` (the decision history the page shows) through migration 120 itself.
 *
 * CURATOR LINKING DECISIONS ARE NOT READ ON THE PUBLIC CLIENT (AFLDB-ISSUE-425). The page needs the
 * latest `player_link_resolutions` decision per DraftGuru pick, and for a confirmed-unlinked identity
 * its administrator id and note. Those are read on the AUTH pool (`afldb_auth`, SELECT since
 * migration 056, the role the player-links review already reads them with: `listConfirmedUnlinked`),
 * first, and handed to the public-client query as constant-shaped parameters (pick ids only). So the
 * page works whether or not `afldb_app` can read `player_link_resolutions`: under migration 119's
 * table grant, and after a later migration revokes it. The two snapshots are separate; a decision
 * recorded between them shows on the next render (display only: every mutation re-checks its own
 * preconditions under row locks). Nothing here reads `data_overrides`.
 *
 * Writes run as `afldb_import` on a short-lived connection, exactly like `confirmUnlinked`.
 */

export const ACCEPTANCE_REASON_MIN_LENGTH = 10;
export const ACCEPTANCE_REASON_MAX_LENGTH = 1000;
/**
 * The backlog writer's own resolutions (tools/rebuild/draftguru/backlog_issues.sql). A resolved row
 * carrying one of these, or one beginning {@link WRITER_LINK_RESOLUTION_PREFIX}, or a blank
 * resolution, is NOT an acceptance. Restated here for the read model; a DB-free source contract
 * (tests/player-link-mutations.test.ts, AFLDB-ISSUE-419 block) fails if the writer's text drifts from these.
 */
export const WRITER_FIXED_RESOLUTIONS = [
  'no longer reported as having played a senior game',
  'no longer carried by the DraftGuru source',
  'superseded by keyed tracking (AFLDB-ISSUE-416)',
] as const;
export const WRITER_LINK_RESOLUTION_PREFIX = 'linked to player ';
export const DISCREPANCY_PAGE_SIZE = 100;

export type AcceptanceReason = { ok: true; reason: string } | { ok: false; error: string };

/** The reason is required: trimmed, line endings normalised, 10 to 1,000 characters. */
export function validateAcceptanceReason(raw: unknown): AcceptanceReason {
  const reason = (typeof raw === 'string' ? raw : '').replace(/\r\n?/g, '\n').trim();
  if (reason.length === 0) return { ok: false, error: 'A resolution reason is required. Nothing was changed.' };
  if (reason.length < ACCEPTANCE_REASON_MIN_LENGTH) {
    return { ok: false, error: `The resolution reason must be at least ${ACCEPTANCE_REASON_MIN_LENGTH} characters. Nothing was changed.` };
  }
  if (reason.length > ACCEPTANCE_REASON_MAX_LENGTH) {
    return { ok: false, error: `The resolution reason is limited to ${ACCEPTANCE_REASON_MAX_LENGTH} characters. Nothing was changed.` };
  }
  return { ok: true, reason };
}

/** `data_issues.id` as decimal text (int8): a positive bigint, never a JS number. */
export function isIssueId(value: string): boolean {
  return /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;
}

/** True when a resolved backlog row is an acceptance in the writer's sense (OD-G6 rule 4). */
export function isAcceptanceResolution(resolution: string | null): boolean {
  if (resolution === null || resolution.trim() === '') return false;
  if (resolution.startsWith(WRITER_LINK_RESOLUTION_PREFIX)) return false;
  return !(WRITER_FIXED_RESOLUTIONS as readonly string[]).includes(resolution);
}

type Tx = postgres.TransactionSql;

/**
 * The birth-date evidence token: md5 over everything the decision row displays, so an acceptance can only be
 * recorded against exactly what the administrator reviewed. That is the issue's `details` (assertions, pass keys,
 * snapshot), the stored date and its confidence, and every `player_birth_evidence` row shown beside it (review
 * RE LOW-1: the stored date was not covered, so "keep the stored date" could be recorded against a date nobody saw).
 * Aliases: `d` = data_issues, `p` = players. Constant SQL; nothing from input.
 */
const DOB_EVIDENCE_TOKEN_SQL = `md5(concat_ws('|',
    coalesce(d.details::text, ''),
    coalesce(p.dob::text, ''),
    coalesce(p.dob_confidence::text, ''),
    coalesce((SELECT string_agg(concat_ws(',', e.id, e.source_id, e.evidence_type, e.dob, e.external_id, e.occurrences,
                                          e.notes, e.id = p.dob_evidence_id), ';' ORDER BY e.id)
                FROM player_birth_evidence e WHERE e.player_id = p.id), '')))`;

/** The current evidence token of one birth-date issue (the page's own value), or null for an unknown issue. */
export async function readBirthDateEvidenceToken(executor: Pick<postgres.Sql, 'unsafe'>, issueId: string): Promise<string | null> {
  if (!isIssueId(issueId)) return null;
  const [row] = await executor.unsafe<{ token: string }[]>(`
    SELECT ${DOB_EVIDENCE_TOKEN_SQL} AS token
      FROM data_issues d LEFT JOIN players p ON p.id = d.entity_id
     WHERE d.id = $1::bigint AND d.issue_type = '${DOB_ISSUE_TYPE}'`, [issueId]);
  return row?.token ?? null;
}

/** Bounded waits for an acceptance (review RE LOW-3): never queue silently behind a running importer. */
export const ACCEPTANCE_LOCK_TIMEOUT = '5s';
export const ACCEPTANCE_STATEMENT_TIMEOUT = '30s';
export const ACCEPTANCE_BUSY =
  'Another process (usually an import or the birth-date stage) is updating this record right now. Nothing was changed; try again in a minute.';
/** The connection died before the server confirmed the COMMIT: the decision may be stored, so never say that it is not. */
export const ACCEPTANCE_UNKNOWN =
  'The database connection was lost, so it is not known whether the decision was recorded. '
  + 'Reload this page and look at the issue before you do anything else.';

/* ------------------------------------------------------------------ *
 * Read model: source-reported games for unlinked DraftGuru people
 * ------------------------------------------------------------------ */

/**
 * - `open`: an open issue; the administrator decides (accept, or link the person in Player links).
 * - `accepted`: the latest resolved row is an acceptance recorded against the games the source
 *   still reports; the writer files nothing.
 * - `reopen_pending`: an acceptance exists but the source now reports a different figure; the next
 *   import opens a new issue (OD-G6 rule 5).
 * - `not_recorded`: in the backlog with no open issue and no standing acceptance; the next import
 *   opens one (the writer has not run since).
 */
export type BacklogStatus = 'open' | 'accepted' | 'reopen_pending' | 'not_recorded';
export const BACKLOG_STATUS_FILTERS = ['open', 'accepted', 'all'] as const;
export type BacklogStatusFilter = (typeof BACKLOG_STATUS_FILTERS)[number];

export type DraftPickSummary = { draftYear: number | null; draftKind: string | null; pickNumber: number | null };

export type BacklogDiscrepancyRow = {
  draftPersonId: number;
  playerUrl: string;
  displayName: string;
  /** As the DraftGuru source reports them today. NULL is "not recorded", never zero. */
  reportedGames: number | null;
  reportedGoals: number | null;
  linkStatus: string;
  picks: DraftPickSummary[];
  /** The latest administrator linking decision on any of the person's picks is "confirmed unlinked". */
  confirmedUnlinked: boolean;
  status: BacklogStatus;
  openIssue: {
    id: string;
    detectedAt: string;
    description: string;
    /** `details.reported_games` as the writer recorded it on its last refresh. */
    recordedGames: number | null;
  } | null;
  latestResolved: {
    id: string;
    resolvedAt: string;
    resolution: string | null;
    recordedGames: number | null;
    acceptedBy: number | null;
    /** The ledger decision this acceptance carries (AFLDB-ISSUE-421); null for a pre-ledger or writer resolution. */
    adjudicationId: string | null;
    /** An administrator reopened this acceptance (`details.reopened`). */
    reopened: boolean;
  } | null;
  issueRows: number;
  /** The subject's ledger history, oldest first (AFLDB-ISSUE-421): every decision, superseded ones included. */
  adjudications: AdjudicationEntry[];
  /** A standing acceptance recorded through the ledger that an administrator may reopen now. */
  reopenable: boolean;
};

/**
 * One ledger decision as the page shows it. `state` of the latest decision: `standing` (an acceptance the current
 * evidence still matches), `evidence_changed` (an acceptance the source has since moved past: superseded by changed
 * evidence, kept as history), `awaiting_replay` (review RP MED-2: an acceptance the current evidence still matches
 * but that is not on this database's issues yet, because the post-promotion replay has not run here), `reopened` (an
 * administrator reversed it). Every earlier decision is `superseded`.
 */
export type AdjudicationEntry = {
  id: string;
  decision: 'accepted' | 'reopened';
  reason: string;
  adminUserId: number;
  createdAt: string;
  supersedesId: string | null;
  evidence: Record<string, unknown>;
  state: 'standing' | 'evidence_changed' | 'awaiting_replay' | 'reopened' | 'superseded';
};

type RawAdjudication = Omit<AdjudicationEntry, 'state'>;

/** SQL: the subject's ledger rows as a JSON array, oldest first. `$subject` is a constant SQL expression. */
const ADJUDICATIONS_JSON_SQL = (issueType: string, subjectPredicate: string) => `coalesce((
  SELECT jsonb_agg(jsonb_build_object(
           'id', a.id::text, 'decision', a.decision, 'reason', a.reason, 'adminUserId', a.admin_user_id,
           'createdAt', to_char(a.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
           'supersedesId', a.supersedes_id::text, 'evidence', a.evidence) ORDER BY a.id)
    FROM data_issue_adjudications a
   WHERE a.issue_type = '${issueType}' AND ${subjectPredicate}), '[]'::jsonb)`;

/**
 * Label each decision; `headStanding` says whether the latest acceptance still matches the current evidence, and
 * `awaitingReplay` (the ids {@link REPLAYABLE_ACCEPTANCES_SQL} returns) which acceptances the replay would put back now.
 */
export function labelAdjudications(
  raw: unknown,
  headStanding: (head: RawAdjudication) => boolean,
  awaitingReplay: ReadonlySet<string> = new Set(),
): AdjudicationEntry[] {
  const rows = Array.isArray(raw) ? raw as RawAdjudication[] : [];
  return rows.map((row, i) => {
    if (i < rows.length - 1) return { ...row, state: 'superseded' as const };
    if (row.decision === 'reopened') return { ...row, state: 'reopened' as const };
    if (awaitingReplay.has(row.id)) return { ...row, state: 'awaiting_replay' as const };
    return { ...row, state: headStanding(row) ? 'standing' as const : 'evidence_changed' as const };
  });
}

/**
 * Review RP MED-2: the standing acceptances the post-promotion replay would put back on this database now, by ledger
 * id, from {@link REPLAYABLE_ACCEPTANCES_SQL} (read-only). Empty once the replay has run; the page shows a banner while
 * it is not.
 */
async function acceptancesAwaitingReplay(tx: postgres.TransactionSql): Promise<Set<string>> {
  const rows = await tx.unsafe<{ adjudicationId: string }[]>(REPLAYABLE_ACCEPTANCES_SQL);
  return new Set(rows.map((r) => r.adjudicationId));
}

export type BacklogDiscrepancyPage = {
  filter: BacklogStatusFilter;
  after: number | null;
  rows: BacklogDiscrepancyRow[];
  nextAfter: number | null;
  counts: Record<BacklogStatus, number>;
  /** Open keyed issues whose person is no longer in the backlog: the next import resolves them. */
  openOutsideBacklog: number;
  /** The latest completed DraftGuru import: what "the source reports" means on this page. */
  snapshot: { notes: string | null; completedAt: string | null } | null;
  /**
   * Review RP MED-2: standing ledger acceptances (both issue types) the post-promotion replay would put back on this
   * database now. Not zero means the replay has not been run here since the last import, rebuild or promotion.
   */
  awaitingReplay: number;
};

const ACCEPTANCE_SQL_PREDICATE = (alias: string) => `
  ${alias}.resolution IS NOT NULL AND btrim(${alias}.resolution) <> ''
  AND NOT starts_with(${alias}.resolution, '${WRITER_LINK_RESOLUTION_PREFIX}')
  AND ${alias}.resolution NOT IN (${WRITER_FIXED_RESOLUTIONS.map((s) => `'${s.replace(/'/g, "''")}'`).join(', ')})`;

/* ------------------------------------------------------------------ *
 * Curator linking decisions, read on the auth pool (AFLDB-ISSUE-425)
 * ------------------------------------------------------------------ */

/** What the decision reads need: `unsafe` with parameters (the auth pool, or a test's own connection). */
export type LinkDecisionExecutor = Pick<postgres.Sql, 'unsafe'>;

/**
 * SQL: the LATEST linking decision of every DraftGuru pick (`target_table = 'draft_picks'`), newest by
 * `created_at` then `id`, the ordering the player-links review uses. `extra` names further columns of
 * `player_link_resolutions` to carry; constant text from this module only, never input.
 */
const LATEST_PICK_DECISION_SQL = (extra: string) => `
  SELECT DISTINCT ON (r.target_id) r.target_id, r.action, r.created_at${extra}
    FROM player_link_resolutions r
   WHERE r.target_table = 'draft_picks'
   ORDER BY r.target_id, r.created_at DESC, r.id DESC`;

/**
 * The DraftGuru picks whose latest linking decision is "confirmed unlinked", as decimal pick ids. Reads
 * only `target_table`, `target_id`, `action`, `created_at` and `id`: no note and no administrator.
 */
export async function readConfirmedUnlinkedPickIds(executor: LinkDecisionExecutor = authSql): Promise<string[]> {
  const rows = await executor.unsafe<{ pickId: string }[]>(`
    SELECT latest.target_id::text AS "pickId"
      FROM (${LATEST_PICK_DECISION_SQL('')}) latest
     WHERE latest.action = 'confirmed_unlinked'
     ORDER BY latest.target_id`);
  return rows.map((r) => r.pickId);
}

type ConfirmedUnlinkedPickDecision = { pickId: string; decidedAtPrecise: string; decidedBy: number | null; note: string | null };

/** The same picks with the decision's time (microseconds, UTC), administrator id and note, for the page's identity view. */
async function readConfirmedUnlinkedPickDecisions(executor: LinkDecisionExecutor): Promise<ConfirmedUnlinkedPickDecision[]> {
  return executor.unsafe<ConfirmedUnlinkedPickDecision[]>(`
    SELECT latest.target_id::text AS "pickId",
           to_char(latest.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "decidedAtPrecise",
           latest.admin_user_id AS "decidedBy", latest.note
      FROM (${LATEST_PICK_DECISION_SQL(', r.admin_user_id, r.note')}) latest
     WHERE latest.action = 'confirmed_unlinked'
     ORDER BY latest.target_id`);
}

/** A list of decimal ids as one constant-shaped text parameter, for `string_to_array($n::text, ',')::bigint[]`. */
function idListParam(ids: readonly string[]): string {
  for (const id of ids) {
    if (!/^[1-9]\d{0,18}$/.test(id)) throw new Error(`not a positive decimal id: ${JSON.stringify(id)}`);
  }
  return ids.join(',');
}

/**
 * The backlog people (the writer's population: `draft_persons.is_matching_backlog`), each with its
 * issue state. One snapshot (repeatable read, read only) for counts and page.
 */
export async function listBacklogDiscrepancies(
  input: { filter: BacklogStatusFilter; after: number | null; pageSize?: number },
  executor: postgres.Sql = sql,
  decisions: LinkDecisionExecutor = authSql,
): Promise<BacklogDiscrepancyPage> {
  if (!(BACKLOG_STATUS_FILTERS as readonly string[]).includes(input.filter)) {
    throw new Error(`unknown backlog status filter: ${String(input.filter)}`);
  }
  const pageSize = input.pageSize ?? DISCREPANCY_PAGE_SIZE;
  // AFLDB-ISSUE-425: the confirmed-unlinked picks come from the auth pool, before the public-client snapshot.
  const confirmedUnlinkedPicks = idListParam(await readConfirmedUnlinkedPickIds(decisions));
  // Constant SQL: the predicate text is built from module constants only, never from input.
  const statusCase = `
    CASE WHEN o.id IS NOT NULL THEN 'open'
         WHEN l.id IS NOT NULL AND (${ACCEPTANCE_SQL_PREDICATE('l')})
              AND l.details -> 'reported_games' = to_jsonb(p.reported_games) THEN 'accepted'
         WHEN l.id IS NOT NULL AND (${ACCEPTANCE_SQL_PREDICATE('l')}) THEN 'reopen_pending'
         ELSE 'not_recorded' END`;
  const base = `
    WITH dg AS (SELECT id FROM sources WHERE key = 'draftguru'),
    people AS (
      SELECT p.id, p.player_url, p.display_name_raw, p.reported_games, p.reported_goals,
             p.link_status::text AS link_status, '${BACKLOG_ISSUE_KEY_PREFIX}' || p.player_url AS issue_key
        FROM draft_persons p
       WHERE p.source_id = (SELECT id FROM dg) AND p.is_matching_backlog
    ),
    -- One pass over the issue type each (resolved rows have no per-key index): the open row per key
    -- (unique, migration 076), the LATEST resolved row per key (the writer's own ordering) and the count.
    open_rows AS (
      SELECT d.id, d.issue_key, d.detected_at, d.description, d.details FROM data_issues d
       WHERE d.issue_type = '${BACKLOG_ISSUE_TYPE}' AND d.resolved_at IS NULL AND d.issue_key IS NOT NULL
    ),
    last_rows AS (
      SELECT DISTINCT ON (d.issue_key) d.id, d.issue_key, d.resolved_at, d.resolution, d.details FROM data_issues d
       WHERE d.issue_type = '${BACKLOG_ISSUE_TYPE}' AND d.resolved_at IS NOT NULL AND d.issue_key IS NOT NULL
       ORDER BY d.issue_key, d.resolved_at DESC, d.id DESC
    ),
    history AS (
      SELECT d.issue_key, count(*)::int AS n FROM data_issues d
       WHERE d.issue_type = '${BACKLOG_ISSUE_TYPE}' AND d.issue_key IS NOT NULL GROUP BY d.issue_key
    ),
    classified AS (
      SELECT p.*, o.id AS open_id, o.detected_at AS open_detected_at, o.description AS open_description,
             o.details -> 'reported_games' AS open_games,
             l.id AS last_id, l.resolved_at AS last_resolved_at, l.resolution AS last_resolution,
             l.details -> 'reported_games' AS last_games,
             l.details -> 'acceptance' -> 'admin_user_id' AS last_accepted_by,
             l.details -> 'acceptance' ->> 'adjudication_id' AS last_adjudication_id,
             coalesce(l.details ? '${REOPENED_DETAILS_KEY}', false) AS last_reopened,
             coalesce(h.n, 0) AS issue_rows,
             ${statusCase} AS status
        FROM people p
        LEFT JOIN open_rows o ON o.issue_key = p.issue_key
        LEFT JOIN last_rows l ON l.issue_key = p.issue_key
        LEFT JOIN history h ON h.issue_key = p.issue_key
    )`;

  return executor.begin(async (tx) => {
    await tx.unsafe('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const awaiting = await acceptancesAwaitingReplay(tx);
    const countRows = await tx.unsafe<{ status: BacklogStatus; n: number }[]>(
      `${base} SELECT status, count(*)::int AS n FROM classified GROUP BY status`,
    );
    // Open keyed issues whose person is no longer in the backlog, WITHOUT joining issues to people: right after a
    // DraftGuru reload the statistics are stale (draft_persons estimated at 1 row) and any issue-to-person join here was
    // planned as a nested-loop anti join over every open issue x every backlog person (6.2M comparisons; 1.3-4.3 s at
    // 3,516 people on a private copy, past the app role's 5 s statement timeout in the integration run). There is at
    // most one open row per key (uq_data_issues_open_by_key) and one person per key (draft_persons_source_uq), and a
    // backlog person is classified 'open' exactly when its key has an open row, so the outside count is the open keyed
    // rows minus counts.open, in the same snapshot.
    const [openKeyed] = await tx.unsafe<{ n: number }[]>(`
      SELECT count(*)::int AS n FROM data_issues d
       WHERE d.issue_type = '${BACKLOG_ISSUE_TYPE}' AND d.resolved_at IS NULL
         AND starts_with(d.issue_key, '${BACKLOG_ISSUE_KEY_PREFIX}')`);
    const [snapshot] = await tx.unsafe<{ notes: string | null; completedAt: string | null }[]>(`
      SELECT b.notes, to_char(b.completed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "completedAt"
        FROM import_batches b
       WHERE b.source_id = (SELECT id FROM sources WHERE key = 'draftguru') AND b.status = 'completed'
       ORDER BY b.completed_at DESC NULLS LAST, b.id DESC LIMIT 1`);
    const statuses: BacklogStatus[] = input.filter === 'all'
      ? ['open', 'accepted', 'reopen_pending', 'not_recorded']
      : input.filter === 'open' ? ['open', 'reopen_pending', 'not_recorded'] : ['accepted'];
    const raw = await tx.unsafe<RawBacklogRow[]>(`
      ${base}
      SELECT c.id AS "draftPersonId", c.player_url AS "playerUrl", c.display_name_raw AS "displayName",
             c.reported_games AS "reportedGames", c.reported_goals AS "reportedGoals", c.link_status AS "linkStatus",
             c.status,
             c.open_id::text AS "openId",
             to_char(c.open_detected_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "openDetectedAt",
             c.open_description AS "openDescription",
             CASE WHEN jsonb_typeof(c.open_games) = 'number' THEN (c.open_games #>> '{}')::int END AS "openGames",
             c.last_id::text AS "lastId",
             to_char(c.last_resolved_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "lastResolvedAt",
             c.last_resolution AS "lastResolution",
             CASE WHEN jsonb_typeof(c.last_games) = 'number' THEN (c.last_games #>> '{}')::int END AS "lastGames",
             CASE WHEN jsonb_typeof(c.last_accepted_by) = 'number' THEN (c.last_accepted_by #>> '{}')::int END AS "lastAcceptedBy",
             c.last_adjudication_id AS "lastAdjudicationId", c.last_reopened AS "lastReopened",
             ${ADJUDICATIONS_JSON_SQL(BACKLOG_ISSUE_TYPE, 'a.subject_key = c.issue_key')} AS adjudications,
             c.issue_rows AS "issueRows",
             coalesce((SELECT jsonb_agg(jsonb_build_object('draftYear', k.draft_year, 'draftKind', k.draft_kind,
                                                           'pickNumber', k.pick_number)
                                        ORDER BY k.draft_year, k.draft_kind, k.pick_number NULLS LAST, k.id)
                         FROM draft_picks k WHERE k.draft_person_id = c.id), '[]'::jsonb) AS picks,
             EXISTS (SELECT 1 FROM draft_picks k
                      WHERE k.draft_person_id = c.id
                        AND k.id = ANY(string_to_array($4::text, ',')::bigint[])) AS "confirmedUnlinked"
        FROM classified c
       WHERE c.status = ANY(string_to_array($1::text, ','))
         AND ($2::int IS NULL OR c.id > $2::int)
       ORDER BY c.id
       LIMIT $3`, [statuses.join(','), input.after, pageSize + 1, confirmedUnlinkedPicks]);

    const counts: Record<BacklogStatus, number> = { open: 0, accepted: 0, reopen_pending: 0, not_recorded: 0 };
    for (const row of countRows) counts[row.status] = Number(row.n);
    const rows = raw.slice(0, pageSize).map((r) => projectBacklogRow(r, awaiting));
    return {
      filter: input.filter,
      after: input.after,
      rows,
      nextAfter: raw.length > pageSize ? rows[rows.length - 1].draftPersonId : null,
      counts,
      openOutsideBacklog: Math.max(0, Number(openKeyed?.n ?? 0) - counts.open),
      snapshot: snapshot ?? null,
      awaitingReplay: awaiting.size,
    };
  });
}

type RawBacklogRow = {
  draftPersonId: number; playerUrl: string; displayName: string; reportedGames: number | null;
  reportedGoals: number | null; linkStatus: string; status: BacklogStatus; openId: string | null;
  openDetectedAt: string | null; openDescription: string | null; openGames: number | null; lastId: string | null;
  lastResolvedAt: string | null; lastResolution: string | null; lastGames: number | null; lastAcceptedBy: number | null;
  lastAdjudicationId: string | null; lastReopened: boolean; adjudications: unknown;
  issueRows: number; picks: DraftPickSummary[]; confirmedUnlinked: boolean;
};

function projectBacklogRow(r: RawBacklogRow, awaiting: ReadonlySet<string>): BacklogDiscrepancyRow {
  const adjudications = labelAdjudications(r.adjudications, (h) => h.evidence?.reported_games === r.reportedGames, awaiting);
  const head = adjudications.at(-1);
  return {
    draftPersonId: r.draftPersonId,
    playerUrl: r.playerUrl,
    displayName: r.displayName,
    reportedGames: r.reportedGames,
    reportedGoals: r.reportedGoals,
    linkStatus: r.linkStatus,
    picks: Array.isArray(r.picks) ? r.picks : [],
    confirmedUnlinked: r.confirmedUnlinked === true,
    status: r.status,
    openIssue: r.openId === null ? null : {
      id: r.openId, detectedAt: r.openDetectedAt ?? '', description: r.openDescription ?? '', recordedGames: r.openGames,
    },
    latestResolved: r.lastId === null ? null : {
      id: r.lastId, resolvedAt: r.lastResolvedAt ?? '', resolution: r.lastResolution, recordedGames: r.lastGames,
      acceptedBy: r.lastAcceptedBy, adjudicationId: r.lastAdjudicationId, reopened: r.lastReopened === true,
    },
    issueRows: Number(r.issueRows),
    adjudications,
    reopenable: r.status === 'accepted' && r.lastAdjudicationId !== null && r.lastReopened !== true
      && head !== undefined && head.id === r.lastAdjudicationId && head.state === 'standing',
  };
}

/* ------------------------------------------------------------------ *
 * Read model: confirmed-unlinked DraftGuru identities
 * ------------------------------------------------------------------ */

export type ConfirmedUnlinkedIdentityRow = {
  draftPersonId: number;
  playerUrl: string;
  displayName: string;
  reportedGames: number | null;
  isMatchingBacklog: boolean;
  decidedAt: string;
  decidedBy: number | null;
  note: string | null;
  /** The person's data-quality issue state, independent of the linking decision (OD-G6). */
  openIssueId: string | null;
  latestResolution: string | null;
};

/**
 * People whose latest linking decision (any pick) is "confirmed unlinked". A linking decision, not a
 * data-quality one: with recorded games such a person stays in the backlog and keeps an issue
 * (OD-G6 rules 2 and 7). Bounded to {@link DISCREPANCY_PAGE_SIZE} rows, newest decision first.
 */
export async function listConfirmedUnlinkedIdentities(
  executor: postgres.Sql = sql,
  limit = DISCREPANCY_PAGE_SIZE,
  decisions: LinkDecisionExecutor = authSql,
): Promise<{ rows: ConfirmedUnlinkedIdentityRow[]; total: number }> {
  // AFLDB-ISSUE-425: the decisions (with administrator id and note) come from the auth pool, first; the public
  // client only maps their pick ids to people and reads each person's issue state.
  const decided = await readConfirmedUnlinkedPickDecisions(decisions);
  const byPick = new Map(decided.map((d) => [d.pickId, d]));
  return executor.begin(async (tx) => {
    await tx.unsafe('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const picks = await tx.unsafe<{
      pickId: string; draftPersonId: number; playerUrl: string; displayName: string;
      reportedGames: number | null; isMatchingBacklog: boolean;
    }[]>(`
      SELECT k.id::text AS "pickId", p.id AS "draftPersonId", p.player_url AS "playerUrl",
             p.display_name_raw AS "displayName", p.reported_games AS "reportedGames",
             p.is_matching_backlog AS "isMatchingBacklog"
        FROM draft_picks k
        JOIN draft_persons p ON p.id = k.draft_person_id
       WHERE k.id = ANY(string_to_array($1::text, ',')::bigint[])
         AND p.source_id = (SELECT id FROM sources WHERE key = 'draftguru')`, [idListParam([...byPick.keys()])]);

    // One row per person: its most recent confirmed-unlinked decision (ties: the lower pick id, deterministically).
    type Person = (typeof picks)[number] & ConfirmedUnlinkedPickDecision;
    const people = new Map<number, Person>();
    for (const pick of picks) {
      const decision = byPick.get(pick.pickId);
      if (!decision) continue;
      const candidate: Person = { ...pick, ...decision };
      const held = people.get(pick.draftPersonId);
      if (!held || candidate.decidedAtPrecise > held.decidedAtPrecise
        || (candidate.decidedAtPrecise === held.decidedAtPrecise && BigInt(candidate.pickId) < BigInt(held.pickId))) {
        people.set(pick.draftPersonId, candidate);
      }
    }
    // Newest decision first, then person id (the previous single-query ordering).
    const chosen = [...people.values()]
      .sort((a, b) => (a.decidedAtPrecise < b.decidedAtPrecise ? 1 : a.decidedAtPrecise > b.decidedAtPrecise ? -1
        : a.draftPersonId - b.draftPersonId))
      .slice(0, Math.max(0, limit));

    const state = chosen.length === 0 ? [] : await tx.unsafe<{
      draftPersonId: number; openIssueId: string | null; latestResolution: string | null;
    }[]>(`
      SELECT p.id AS "draftPersonId",
             (SELECT o.id::text FROM data_issues o
               WHERE o.issue_type = '${BACKLOG_ISSUE_TYPE}' AND o.resolved_at IS NULL
                 AND o.issue_key = '${BACKLOG_ISSUE_KEY_PREFIX}' || p.player_url) AS "openIssueId",
             (SELECT r.resolution FROM data_issues r
               WHERE r.issue_type = '${BACKLOG_ISSUE_TYPE}' AND r.resolved_at IS NOT NULL
                 AND r.issue_key = '${BACKLOG_ISSUE_KEY_PREFIX}' || p.player_url
               ORDER BY r.resolved_at DESC, r.id DESC LIMIT 1) AS "latestResolution"
        FROM draft_persons p
       WHERE p.id = ANY(string_to_array($1::text, ',')::bigint[])`,
    [idListParam(chosen.map((p) => String(p.draftPersonId)))]);
    const stateByPerson = new Map(state.map((s) => [Number(s.draftPersonId), s]));

    const rows: ConfirmedUnlinkedIdentityRow[] = chosen.map((p) => ({
      draftPersonId: p.draftPersonId,
      playerUrl: p.playerUrl,
      displayName: p.displayName,
      reportedGames: p.reportedGames,
      isMatchingBacklog: p.isMatchingBacklog,
      // The same second-precision UTC text as before (to_char without fractions truncates).
      decidedAt: `${p.decidedAtPrecise.slice(0, 19)}Z`,
      decidedBy: p.decidedBy,
      note: p.note,
      openIssueId: stateByPerson.get(p.draftPersonId)?.openIssueId ?? null,
      latestResolution: stateByPerson.get(p.draftPersonId)?.latestResolution ?? null,
    }));
    return { rows, total: people.size };
  });
}

/* ------------------------------------------------------------------ *
 * Read model: birth-date disagreements
 * ------------------------------------------------------------------ */

export const DOB_STATUS_FILTERS = ['open', 'accepted'] as const;
export type DobStatusFilter = (typeof DOB_STATUS_FILTERS)[number];

export type DobAssertion = {
  passKey: string;
  source: string | null;
  evidenceType: string | null;
  snapshot: string | null;
  externalId: string | null;
  asserted: string | null;
  /** The date the player held when the writer first detected the assertion; null = no recorded date. */
  existingAtDetection: string | null;
};

export type DobEvidenceRow = {
  source: string; evidenceType: string; dob: string; externalId: string | null; occurrences: number;
  notes: string | null; isStored: boolean;
};

export type DobDiscrepancyRow = {
  issueId: string;
  playerId: number;
  playerName: string;
  playerSlug: string | null;
  /** The stored date; null = unknown (never shown as a date). */
  storedDob: string | null;
  dobConfidence: string | null;
  dobDisputed: boolean;
  detectedAt: string;
  resolvedAt: string | null;
  resolution: string | null;
  acceptedBy: number | null;
  /** {@link DOB_EVIDENCE_TOKEN_SQL}: the stale-form token an acceptance must present. */
  evidenceToken: string;
  assertions: DobAssertion[];
  evidence: DobEvidenceRow[];
  /** AFLDB-ISSUE-421: the ledger decision this acceptance carries; null for a pre-ledger resolution or an open row. */
  adjudicationId: string | null;
  /** An administrator reopened this acceptance: who, when and why. */
  reopened: { adjudicationId: string | null; adminUserId: number | null; reason: string | null; at: string | null } | null;
  /** This open row was filed by a reopen of that resolved row. */
  reopenedFromIssueId: string | null;
  /** The player's ledger history for birth dates (every durable identity the player holds), oldest first. */
  adjudications: AdjudicationEntry[];
  /** A standing acceptance recorded through the ledger that an administrator may reopen now. */
  reopenable: boolean;
};

/** SQL: the durable identity strings player `p` holds (player-identity.ts resolvePlayerIdentity's two kinds). */
const PLAYER_IDENTITY_KEYS_SQL = `ARRAY(
  SELECT CASE s.key WHEN 'afltables' THEN 'afltables:' ELSE 'manual_admin_edit:' END || e.external_id
    FROM external_identities e JOIN sources s ON s.id = e.source_id
   WHERE e.player_id = p.id AND e.status IN ('unique', 'resolved')
     AND ((s.key = 'afltables' AND e.match_method = 'afltables_profile_url') OR s.key = 'manual_admin_edit'))`;

/**
 * Open `dob_conflict` rows (every pass key), or the most recent resolved ones, each with its
 * assertions and the player's recorded birth evidence. Bounded to {@link DISCREPANCY_PAGE_SIZE}.
 */
export async function listBirthDateDisagreements(
  input: { filter: DobStatusFilter; limit?: number },
  executor: postgres.Sql = sql,
): Promise<{
  filter: DobStatusFilter; rows: DobDiscrepancyRow[]; counts: { open: number; accepted: number; resolvedOther: number };
  /** Review RP MED-2: as {@link BacklogDiscrepancyPage.awaitingReplay}. */
  awaitingReplay: number;
}> {
  if (!(DOB_STATUS_FILTERS as readonly string[]).includes(input.filter)) {
    throw new Error(`unknown birth-date status filter: ${String(input.filter)}`);
  }
  const limit = input.limit ?? DISCREPANCY_PAGE_SIZE;
  return executor.begin(async (tx) => {
    await tx.unsafe('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const awaiting = await acceptancesAwaitingReplay(tx);
    const [counts] = await tx.unsafe<{ open: number; accepted: number; resolvedOther: number }[]>(`
      SELECT count(*) FILTER (WHERE resolved_at IS NULL)::int AS open,
             count(*) FILTER (WHERE resolved_at IS NOT NULL AND starts_with(resolution, '${ACCEPTANCE_PREFIX}'))::int AS accepted,
             count(*) FILTER (WHERE resolved_at IS NOT NULL AND NOT coalesce(starts_with(resolution, '${ACCEPTANCE_PREFIX}'), false))::int AS "resolvedOther"
        FROM data_issues WHERE entity_type = 'player' AND issue_type = '${DOB_ISSUE_TYPE}'`);
    const raw = await tx.unsafe<(Omit<DobDiscrepancyRow, 'assertions' | 'evidence' | 'adjudications' | 'reopenable'> & {
      assertions: unknown; evidence: unknown; adjudications: unknown; playerHasOpen: boolean; currentEvidence: unknown;
    })[]>(`
      SELECT d.id::text AS "issueId", d.entity_id::int AS "playerId", p.display_name AS "playerName", p.slug AS "playerSlug",
             p.dob::text AS "storedDob", p.dob_confidence::text AS "dobConfidence", coalesce(p.dob_disputed, false) AS "dobDisputed",
             to_char(d.detected_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "detectedAt",
             to_char(d.resolved_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "resolvedAt",
             d.resolution,
             CASE WHEN jsonb_typeof(d.details -> 'acceptance' -> 'admin_user_id') = 'number'
                  THEN (d.details -> 'acceptance' ->> 'admin_user_id')::int END AS "acceptedBy",
             ${DOB_EVIDENCE_TOKEN_SQL} AS "evidenceToken",
             d.details -> 'acceptance' ->> 'adjudication_id' AS "adjudicationId",
             CASE WHEN jsonb_typeof(d.details -> '${REOPENED_DETAILS_KEY}') = 'object' THEN jsonb_build_object(
                    'adjudicationId', d.details -> '${REOPENED_DETAILS_KEY}' ->> 'adjudication_id',
                    'adminUserId', CASE WHEN jsonb_typeof(d.details -> '${REOPENED_DETAILS_KEY}' -> 'admin_user_id') = 'number'
                                        THEN (d.details -> '${REOPENED_DETAILS_KEY}' ->> 'admin_user_id')::int END,
                    'reason', d.details -> '${REOPENED_DETAILS_KEY}' ->> 'reason',
                    'at', d.details -> '${REOPENED_DETAILS_KEY}' ->> 'at') END AS reopened,
             d.details -> '${REOPENED_FROM_DETAILS_KEY}' ->> 'issue_id' AS "reopenedFromIssueId",
             ${ADJUDICATIONS_JSON_SQL(DOB_ISSUE_TYPE, `a.subject_key = ANY(${PLAYER_IDENTITY_KEYS_SQL})`)} AS adjudications,
             EXISTS (SELECT 1 FROM data_issues o
                      WHERE o.entity_type = 'player' AND o.entity_id = d.entity_id AND o.issue_type = '${DOB_ISSUE_TYPE}'
                        AND o.resolved_at IS NULL) AS "playerHasOpen",
             ${dobEvidenceSql('d', 'p')} AS "currentEvidence",
             coalesce((
               SELECT jsonb_agg(jsonb_build_object(
                        'passKey', k.pass_key, 'source', a.item ->> 'source', 'evidenceType', a.item ->> 'evidence_type',
                        'snapshot', a.item ->> 'snapshot', 'externalId', a.item ->> 'external_id',
                        'asserted', a.item ->> 'asserted', 'existingAtDetection', a.item ->> 'existing_at_detection')
                      ORDER BY k.pass_key, a.item ->> 'external_id', a.item ->> 'asserted')
                 FROM jsonb_each(CASE WHEN jsonb_typeof(d.details -> 'disputed_by') = 'object'
                                      THEN d.details -> 'disputed_by' ELSE '{}'::jsonb END) AS k(pass_key, assertions),
                      jsonb_array_elements(CASE WHEN jsonb_typeof(k.assertions) = 'array' THEN k.assertions
                                                ELSE '[]'::jsonb END) AS a(item)), '[]'::jsonb) AS assertions,
             coalesce((
               SELECT jsonb_agg(jsonb_build_object(
                        'source', s.key, 'evidenceType', e.evidence_type, 'dob', e.dob::text, 'externalId', e.external_id,
                        'occurrences', e.occurrences, 'notes', e.notes, 'isStored', e.id = p.dob_evidence_id)
                      ORDER BY e.dob, s.key, e.id)
                 FROM player_birth_evidence e JOIN sources s ON s.id = e.source_id
                WHERE e.player_id = p.id), '[]'::jsonb) AS evidence
        FROM data_issues d
        LEFT JOIN players p ON p.id = d.entity_id
       WHERE d.entity_type = 'player' AND d.issue_type = '${DOB_ISSUE_TYPE}'
         AND (CASE WHEN $1::text = 'open' THEN d.resolved_at IS NULL
                   ELSE d.resolved_at IS NOT NULL AND starts_with(d.resolution, '${ACCEPTANCE_PREFIX}') END)
       ORDER BY CASE WHEN $1::text = 'open' THEN d.id END ASC, d.resolved_at DESC NULLS LAST, d.id DESC
       LIMIT $2`, [input.filter, limit]);
    const rows: DobDiscrepancyRow[] = raw.map(({ playerHasOpen, currentEvidence, ...r }) => {
      // The latest decision stands while the row it resolved still presents the accepted evidence (a resolved row's
      // evidence no longer changes), or, for an open row, never: an open row is by definition not covered.
      const adjudications = labelAdjudications(r.adjudications, (h) =>
        r.resolvedAt !== null && h.id === r.adjudicationId
        && JSON.stringify(h.evidence) === JSON.stringify(currentEvidence), awaiting);
      const head = adjudications.at(-1);
      return {
        ...r,
        playerName: r.playerName ?? `player ${r.playerId}`,
        assertions: Array.isArray(r.assertions) ? r.assertions as DobAssertion[] : [],
        evidence: Array.isArray(r.evidence) ? r.evidence as DobEvidenceRow[] : [],
        adjudications,
        reopenable: r.resolvedAt !== null && r.adjudicationId !== null && r.reopened === null && !playerHasOpen
          && head !== undefined && head.id === r.adjudicationId && head.state === 'standing',
      };
    });
    return {
      filter: input.filter, rows, counts: counts ?? { open: 0, accepted: 0, resolvedOther: 0 }, awaitingReplay: awaiting.size,
    };
  });
}

/* ------------------------------------------------------------------ *
 * Read model: internal birth-date conflicts (AFLDB-ISSUE-426)
 * ------------------------------------------------------------------ */

export const INTERNAL_DOB_STATUS_FILTERS = ['open', 'resolved'] as const;
export type InternalDobStatusFilter = (typeof INTERNAL_DOB_STATUS_FILTERS)[number];

/** One date the club register asserts; `registerRows` null = not recorded (a version-1 row), never zero. */
export type InternalDobAssertion = { date: string; registerRows: number | null };

export type InternalDobConflictRow = {
  issueId: string;
  playerId: number;
  playerName: string;
  playerSlug: string | null;
  /** The stored (canonical) date; null = unknown (never shown as a date). */
  storedDob: string | null;
  dobConfidence: string | null;
  dobDisputed: boolean;
  detectedAt: string;
  resolvedAt: string | null;
  resolution: string | null;
  /** 2 for the AFLDB-ISSUE-426 evidence shape; null for a version-1 row, which records the dates only. */
  detailsVersion: number | null;
  /** The AFL Tables profile the register rows were matched on (the source record key); null = not recorded. */
  externalId: string | null;
  asserted: InternalDobAssertion[];
  /** The stored date when the writer last recorded the conflict; null = none recorded then (or a version-1 row). */
  existingAtDetection: string | null;
  evidence: DobEvidenceRow[];
  /** A resolved row with no AFLDB-ISSUE-421 ledger link: a promotion loses it (the residual-loss gate counts it). */
  unledgered: boolean;
};

/**
 * `dob_internal_conflict` rows (tools/migration/enrich_birth_dates.py, the legacy register pass): the register itself
 * asserts more than one date of birth for one player, and no date was applied. Every asserted date with its register
 * row count, the profile path, the stored date and the player's recorded birth evidence. Read only; bounded to
 * {@link DISCREPANCY_PAGE_SIZE}.
 */
export async function listInternalBirthDateConflicts(
  input: { filter: InternalDobStatusFilter; limit?: number },
  executor: postgres.Sql = sql,
): Promise<{ filter: InternalDobStatusFilter; rows: InternalDobConflictRow[]; counts: { open: number; resolved: number } }> {
  if (!(INTERNAL_DOB_STATUS_FILTERS as readonly string[]).includes(input.filter)) {
    throw new Error(`unknown internal birth-date status filter: ${String(input.filter)}`);
  }
  const limit = input.limit ?? DISCREPANCY_PAGE_SIZE;
  return executor.begin(async (tx) => {
    await tx.unsafe('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const [counts] = await tx.unsafe<{ open: number; resolved: number }[]>(`
      SELECT count(*) FILTER (WHERE resolved_at IS NULL)::int AS open,
             count(*) FILTER (WHERE resolved_at IS NOT NULL)::int AS resolved
        FROM data_issues WHERE entity_type = 'player' AND issue_type = '${DOB_INTERNAL_ISSUE_TYPE}'`);
    const raw = await tx.unsafe<(Omit<InternalDobConflictRow, 'asserted' | 'evidence'> & { asserted: unknown; evidence: unknown })[]>(`
      SELECT d.id::text AS "issueId", d.entity_id::int AS "playerId", p.display_name AS "playerName", p.slug AS "playerSlug",
             p.dob::text AS "storedDob", p.dob_confidence::text AS "dobConfidence", coalesce(p.dob_disputed, false) AS "dobDisputed",
             to_char(d.detected_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "detectedAt",
             to_char(d.resolved_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "resolvedAt",
             d.resolution,
             CASE WHEN jsonb_typeof(d.details -> 'version') = 'number' THEN (d.details ->> 'version')::int END AS "detailsVersion",
             CASE WHEN jsonb_typeof(d.details -> 'external_id') = 'string' THEN d.details ->> 'external_id' END AS "externalId",
             CASE WHEN jsonb_typeof(d.details -> 'existing_at_detection') = 'string'
                  THEN d.details ->> 'existing_at_detection' END AS "existingAtDetection",
             (d.resolved_at IS NOT NULL AND (d.details -> 'acceptance' ->> 'adjudication_id') IS NULL
               AND NOT coalesce(d.details ? '${REOPENED_DETAILS_KEY}', false)) AS unledgered,
             coalesce((
               SELECT jsonb_agg(jsonb_build_object(
                        'date', x.value,
                        'registerRows', CASE WHEN jsonb_typeof(d.details -> 'occurrences' -> x.value) = 'number'
                                             THEN d.details -> 'occurrences' -> x.value END)
                      ORDER BY x.value)
                 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(d.details -> 'dates') = 'array'
                                                     THEN d.details -> 'dates' ELSE '[]'::jsonb END) AS x(value)), '[]'::jsonb) AS asserted,
             coalesce((
               SELECT jsonb_agg(jsonb_build_object(
                        'source', s.key, 'evidenceType', e.evidence_type, 'dob', e.dob::text, 'externalId', e.external_id,
                        'occurrences', e.occurrences, 'notes', e.notes, 'isStored', e.id = p.dob_evidence_id)
                      ORDER BY e.dob, s.key, e.id)
                 FROM player_birth_evidence e JOIN sources s ON s.id = e.source_id
                WHERE e.player_id = p.id), '[]'::jsonb) AS evidence
        FROM data_issues d
        LEFT JOIN players p ON p.id = d.entity_id
       WHERE d.entity_type = 'player' AND d.issue_type = '${DOB_INTERNAL_ISSUE_TYPE}'
         AND (CASE WHEN $1::text = 'open' THEN d.resolved_at IS NULL ELSE d.resolved_at IS NOT NULL END)
       ORDER BY CASE WHEN $1::text = 'open' THEN d.id END ASC, d.resolved_at DESC NULLS LAST, d.id DESC
       LIMIT $2`, [input.filter, limit]);
    const rows: InternalDobConflictRow[] = raw.map((r) => ({
      ...r,
      playerName: r.playerName ?? `player ${r.playerId}`,
      asserted: Array.isArray(r.asserted) ? r.asserted as InternalDobAssertion[] : [],
      evidence: Array.isArray(r.evidence) ? r.evidence as DobEvidenceRow[] : [],
    }));
    return { filter: input.filter, rows, counts: counts ?? { open: 0, resolved: 0 } };
  });
}

/* ------------------------------------------------------------------ *
 * Mutations
 * ------------------------------------------------------------------ */

export type AcceptanceResult =
  /** `subjectKey`: the ledger subject (review RP LOW-2), the durable name of what was decided; `issueId` is local. */
  | { ok: true; issueId: string; resolution: string; adjudicationId: string; subjectKey: string; dataEditId?: string }
  | { ok: false; error: string };

const STALE = 'The evidence changed since this page was loaded. Reload it, review the current evidence and decide again. Nothing was changed.';

/**
 * AFLDB-ISSUE-421: append one decision to the ledger, in the caller's transaction, after the caller has locked the
 * issue row. The head of the subject's line is locked and becomes `supersedes_id`, so the line stays linear (two
 * unique indexes in migration 120 back that up). For an acceptance the evidence is computed from the locked issue row
 * by the shared fragment the replay also uses; a reopen copies the evidence of the acceptance it reverses.
 */
async function appendAdjudication(tx: Tx, input: {
  issueType: typeof BACKLOG_ISSUE_TYPE | typeof DOB_ISSUE_TYPE;
  subjectKey: string;
  decision: 'accepted' | 'reopened';
  reason: string;
  adminUserId: number;
  /** accepted: the locked issue row the evidence is read from. */
  issueId?: string;
  /** reopened: the head the caller verified (it must still be the head). */
  expectHeadId?: string;
}): Promise<{ id: string; supersedesId: string | null } | null> {
  await tx.unsafe(ADJUDICATION_SUBJECT_LOCK_SQL, [input.issueType, input.subjectKey]);
  const [head] = await tx.unsafe<{ id: string; decision: string }[]>(ADJUDICATION_HEAD_SQL, [input.issueType, input.subjectKey]);
  if (input.expectHeadId !== undefined && head?.id !== input.expectHeadId) return null;
  const supersedesId = head?.id ?? null;
  const columns = `INSERT INTO data_issue_adjudications
      (issue_type, subject_key, decision, reason, evidence, evidence_fingerprint, supersedes_id, admin_user_id, workflow)`;
  const params = [input.issueType, input.subjectKey, input.decision, input.reason, supersedesId, input.adminUserId,
    ACCEPTANCE_WORKFLOW];
  let rows: { id: string }[];
  if (input.decision === 'reopened') {
    rows = await tx.unsafe<{ id: string }[]>(`${columns}
      SELECT $1, $2, $3, $4, h.evidence, h.evidence_fingerprint, $5::bigint, $6::int, $7
        FROM data_issue_adjudications h WHERE h.id = $5::bigint
      RETURNING id::text AS id`, params);
  } else {
    const evidence = input.issueType === BACKLOG_ISSUE_TYPE ? backlogEvidenceSql('d') : dobEvidenceSql('d', 'p');
    rows = await tx.unsafe<{ id: string }[]>(`${columns}
      SELECT $1, $2, $3, $4, ev.e, ${fingerprintSql('ev.e')}, $5::bigint, $6::int, $7
        FROM (SELECT ${evidence} AS e
                FROM data_issues d LEFT JOIN players p ON p.id = d.entity_id AND d.entity_type = 'player'
               WHERE d.id = $8::bigint) ev
      RETURNING id::text AS id`, [...params, input.issueId ?? null]);
  }
  if (rows.length !== 1) return null;
  return { id: rows[0].id, supersedesId };
}

/**
 * Accept an open `unlinked_player_with_games` issue, inside the caller's import-role transaction.
 * Locks the person first (the order `resolveLockedLink` uses), then the issue, and re-checks both:
 * the person must still be an unlinked backlog person whose reported games equal what the issue
 * recorded and what the administrator was shown. Writes only `data_issues`.
 */
export async function acceptBacklogDiscrepancyLocked(tx: Tx, input: {
  issueId: string;
  expectedReportedGames: number;
  reason: string;
  adminUserId: number;
}): Promise<AcceptanceResult> {
  const checked = validateAcceptanceReason(input.reason);
  if (!checked.ok) return checked;
  if (!isIssueId(input.issueId)) return { ok: false, error: 'Unknown issue. Nothing was changed.' };
  if (!Number.isInteger(input.expectedReportedGames)) return { ok: false, error: STALE };

  const [first] = await tx<{ issueKey: string | null }[]>`
    SELECT issue_key AS "issueKey" FROM data_issues
     WHERE id = ${input.issueId}::bigint AND issue_type = ${BACKLOG_ISSUE_TYPE}`;
  if (!first) return { ok: false, error: 'Unknown issue. Nothing was changed.' };
  if (!first.issueKey?.startsWith(BACKLOG_ISSUE_KEY_PREFIX)) {
    return { ok: false, error: 'Only a keyed DraftGuru backlog issue can be accepted here. Nothing was changed.' };
  }
  const playerUrl = first.issueKey.slice(BACKLOG_ISSUE_KEY_PREFIX.length);
  const [person] = await tx<{ id: number; playerId: number | null; backlog: boolean; games: number | null }[]>`
    SELECT id, player_id AS "playerId", is_matching_backlog AS backlog, reported_games AS games
      FROM draft_persons
     WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru') AND player_url = ${playerUrl}
     FOR UPDATE`;
  const [issue] = await tx<{ resolvedAt: string | null; games: unknown; key: string | null }[]>`
    SELECT resolved_at::text AS "resolvedAt", details -> 'reported_games' AS games, issue_key AS key
      FROM data_issues
     WHERE id = ${input.issueId}::bigint AND issue_type = ${BACKLOG_ISSUE_TYPE}
     FOR UPDATE`;
  if (!issue || issue.key !== first.issueKey) return { ok: false, error: STALE };
  if (issue.resolvedAt !== null) return { ok: false, error: 'This issue is already resolved. Nothing was changed.' };
  if (!person || person.playerId !== null || !person.backlog) {
    return { ok: false, error: 'This person is no longer an unlinked backlog person; the next import resolves the issue. Nothing was changed.' };
  }
  const recorded = typeof issue.games === 'number' ? issue.games : null;
  if (person.games === null || recorded !== person.games || recorded !== input.expectedReportedGames) {
    return { ok: false, error: STALE };
  }

  // AFLDB-ISSUE-421: the durable decision first, keyed on the issue key and the games on the locked row. It is the
  // record a rebuild and promotion carries across (the resolved row below is rebuilt data), and the transactional
  // audit of this acceptance (review RE LOW-2 / Q4): it commits with the resolution or not at all.
  const ledger = await appendAdjudication(tx, {
    issueType: BACKLOG_ISSUE_TYPE, subjectKey: first.issueKey, decision: 'accepted', reason: checked.reason,
    adminUserId: input.adminUserId, issueId: input.issueId,
  });
  if (!ledger) return { ok: false, error: STALE };

  const resolution = `${ACCEPTANCE_PREFIX}${checked.reason}`;
  const updated = await tx<{ id: string }[]>`
    UPDATE data_issues
       SET resolved_at = now(),
           resolution = ${resolution},
           details = coalesce(details, '{}'::jsonb) || jsonb_build_object('acceptance', jsonb_build_object(
             'version', ${ACCEPTANCE_DETAILS_VERSION}::int, 'workflow', ${ACCEPTANCE_WORKFLOW}::text,
             'adjudication_id', ${ledger.id}::bigint,
             'admin_user_id', ${input.adminUserId}::int, 'reason', ${checked.reason}::text))
     WHERE id = ${input.issueId}::bigint AND resolved_at IS NULL
    RETURNING id::text AS id`;
  // Unreachable while the row lock holds; throwing (not returning) rolls the ledger row back with it.
  if (updated.length !== 1) throw new Error('the locked issue row was not resolved');
  return { ok: true, issueId: input.issueId, resolution, adjudicationId: ledger.id, subjectKey: first.issueKey };
}

/**
 * Accept an open `dob_conflict` (keep the stored date), inside the caller's import-role
 * transaction. The administrator must present the evidence token they reviewed; the assertions are
 * left exactly as recorded, which is what makes them adjudicated for every birth-date pass.
 * `players.dob` is never written; `dob_disputed` is recomputed for this player only, and the
 * required `data_edits` row records it.
 */
export async function acceptBirthDateDiscrepancyLocked(tx: Tx, input: {
  issueId: string;
  evidenceToken: string;
  reason: string;
  adminUserId: number;
}): Promise<AcceptanceResult> {
  const checked = validateAcceptanceReason(input.reason);
  if (!checked.ok) return checked;
  if (!isIssueId(input.issueId)) return { ok: false, error: 'Unknown issue. Nothing was changed.' };

  const [issue] = await tx<{ playerId: number; resolvedAt: string | null; entityType: string; assertions: number }[]>`
    SELECT entity_id::int AS "playerId", resolved_at::text AS "resolvedAt", entity_type AS "entityType",
           (SELECT count(*)::int
              FROM jsonb_each(CASE WHEN jsonb_typeof(details -> 'disputed_by') = 'object'
                                   THEN details -> 'disputed_by' ELSE '{}'::jsonb END) AS k(pass_key, assertions),
                   jsonb_array_elements(CASE WHEN jsonb_typeof(k.assertions) = 'array' THEN k.assertions
                                             ELSE '[]'::jsonb END) AS a(item)) AS assertions
      FROM data_issues
     WHERE id = ${input.issueId}::bigint AND issue_type = ${DOB_ISSUE_TYPE}
     FOR UPDATE`;
  if (!issue || issue.entityType !== 'player') return { ok: false, error: 'Unknown issue. Nothing was changed.' };
  if (issue.resolvedAt !== null) return { ok: false, error: 'This issue is already resolved. Nothing was changed.' };
  // Review RE LOW-4: nothing recorded to adjudicate (a legacy-shape row, or an empty disputed_by), nothing to accept.
  if (!(issue.assertions > 0)) {
    return { ok: false, error: 'This issue records no source assertion, so there is nothing to accept here. Nothing was changed.' };
  }

  const [before] = await tx<{ disputed: boolean; dob: string | null }[]>`
    SELECT dob_disputed AS disputed, dob::text AS dob FROM players WHERE id = ${issue.playerId} FOR UPDATE`;
  if (!before) return { ok: false, error: 'The player no longer exists. Nothing was changed.' };
  // Review RE LOW-1: compared only now, with both rows locked, over what the page displayed (stored date included).
  if (await readBirthDateEvidenceToken(tx, input.issueId) !== input.evidenceToken) return { ok: false, error: STALE };

  // AFLDB-ISSUE-421: the decision is keyed on the player's DURABLE identity, never on players.id, which a rebuild and
  // promotion renumbers. A player with none (or, refusing to choose, more than one) cannot carry an acceptance across
  // a promotion, so none is recorded: the identity is reconciled first (Draft admin, attach an AFL Tables identity).
  const identity = await resolvePlayerIdentity(tx, issue.playerId);
  if (!identity.ok) return { ok: false, error: `${identity.error} Nothing was changed.` };
  if (identity.identity === null) {
    return {
      ok: false,
      error: 'This player has no durable identity (no AFL Tables profile and no administrator token), so an acceptance '
        + 'could not be carried across a rebuild and promotion. Attach the identity first. Nothing was changed.',
    };
  }
  const ledger = await appendAdjudication(tx, {
    issueType: DOB_ISSUE_TYPE, subjectKey: identity.identity, decision: 'accepted', reason: checked.reason,
    adminUserId: input.adminUserId, issueId: input.issueId,
  });
  if (!ledger) return { ok: false, error: STALE };

  const resolution = `${ACCEPTANCE_PREFIX}${checked.reason}`;
  const updated = await tx<{ id: string }[]>`
    UPDATE data_issues
       SET resolved_at = now(),
           resolution = ${resolution},
           details = coalesce(details, '{}'::jsonb) || jsonb_build_object('acceptance', jsonb_build_object(
             'version', ${ACCEPTANCE_DETAILS_VERSION}::int, 'workflow', ${ACCEPTANCE_WORKFLOW}::text,
             'adjudication_id', ${ledger.id}::bigint,
             'admin_user_id', ${input.adminUserId}::int, 'reason', ${checked.reason}::text,
             'stored_dob', ${before.dob}::text))
     WHERE id = ${input.issueId}::bigint AND resolved_at IS NULL
    RETURNING id::text AS id`;
  if (updated.length !== 1) throw new Error('the locked issue row was not resolved');
  // D5 (migration 072 section 11): the flag equals "has an open birth-date issue", for this player only.
  const [after] = await tx<{ disputed: boolean }[]>`
    UPDATE players p
       SET dob_disputed = EXISTS (
             SELECT 1 FROM data_issues d
              WHERE d.entity_type = 'player' AND d.entity_id = p.id
                AND d.issue_type IN ('dob_conflict', 'dob_internal_conflict') AND d.resolved_at IS NULL)
     WHERE p.id = ${issue.playerId}
    RETURNING dob_disputed AS disputed`;
  const receipt = await recordDataEdit(tx, {
    tableName: 'players',
    rowId: issue.playerId,
    fieldGroup: 'dob_conflict_accepted',
    // data_issue_id is this database's row; adjudication_id is the durable link that survives a promotion.
    oldValues: { data_issue_id: input.issueId, resolved: false, dob_disputed: before.disputed, dob: before.dob },
    newValues: {
      data_issue_id: input.issueId, adjudication_id: ledger.id, resolved: true, resolution,
      dob_disputed: after!.disputed, dob: before.dob,
    },
    adminUserId: input.adminUserId,
    note: checked.reason,
    // players is a reference table for the season seal: nothing season-bearing is written.
    seal: { kind: 'reference' },
  });
  return {
    ok: true, issueId: input.issueId, resolution, adjudicationId: ledger.id, subjectKey: identity.identity, dataEditId: receipt.id,
  };
}

/* ------------------------------------------------------------------ *
 * Audited reopen (AFLDB-ISSUE-419 Q2, AFLDB-ISSUE-421)
 * ------------------------------------------------------------------ */

export type ReopenResult =
  | { ok: true; resolvedIssueId: string; openIssueId: string; adjudicationId: string; subjectKey: string; dataEditId?: string }
  | { ok: false; error: string };

/**
 * Reverse a standing acceptance, inside the caller's import-role transaction, with a required reason. It keeps every
 * row: the ledger gets a `reopened` decision naming the acceptance it supersedes; the resolved row keeps its
 * resolution and evidence and gains `details.reopened`; a NEW open row carries the same evidence (and
 * `details.reopened_from`), so the writer that owns the issue takes it over on its next run. For a birth date,
 * `dob_disputed` is recomputed and a `data_edits` row records it.
 *
 * Refused when the row is not an acceptance recorded through the ledger, when a later decision exists for the subject,
 * when the subject already has an open issue (decide that one instead), and, for the backlog, when the person is no
 * longer an unlinked backlog person (the writer would resolve the reopened row at once).
 */
export async function reopenDiscrepancyLocked(tx: Tx, input: {
  issueType: typeof BACKLOG_ISSUE_TYPE | typeof DOB_ISSUE_TYPE;
  issueId: string;
  reason: string;
  adminUserId: number;
}): Promise<ReopenResult> {
  const checked = validateAcceptanceReason(input.reason);
  if (!checked.ok) return checked;
  if (!isIssueId(input.issueId)) return { ok: false, error: 'Unknown issue. Nothing was changed.' };
  const notReopenable = 'Only an acceptance recorded through this page (or replayed from its ledger) can be reopened here. Nothing was changed.';

  // Lock order as the acceptance: for the backlog the person first, then the issue row.
  if (input.issueType === BACKLOG_ISSUE_TYPE) {
    const [peek] = await tx<{ issueKey: string | null }[]>`
      SELECT issue_key AS "issueKey" FROM data_issues WHERE id = ${input.issueId}::bigint AND issue_type = ${BACKLOG_ISSUE_TYPE}`;
    if (!peek) return { ok: false, error: 'Unknown issue. Nothing was changed.' };
    if (peek.issueKey?.startsWith(BACKLOG_ISSUE_KEY_PREFIX)) {
      await tx`
        SELECT id FROM draft_persons
         WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru')
           AND player_url = ${peek.issueKey.slice(BACKLOG_ISSUE_KEY_PREFIX.length)}
         FOR UPDATE`;
    }
  }
  const [row] = await tx<{
    resolvedAt: string | null; resolution: string | null; entityType: string; entityId: number | null;
    issueKey: string | null; adjudicationId: string | null; reopened: boolean;
  }[]>`
    SELECT resolved_at::text AS "resolvedAt", resolution, entity_type AS "entityType", entity_id::int AS "entityId",
           issue_key AS "issueKey", details -> 'acceptance' ->> 'adjudication_id' AS "adjudicationId",
           coalesce(details ? ${REOPENED_DETAILS_KEY}, false) AS reopened
      FROM data_issues
     WHERE id = ${input.issueId}::bigint AND issue_type = ${input.issueType}
     FOR UPDATE`;
  if (!row) return { ok: false, error: 'Unknown issue. Nothing was changed.' };
  if (row.resolvedAt === null || !row.resolution?.startsWith(ACCEPTANCE_PREFIX) || row.adjudicationId === null) {
    return { ok: false, error: notReopenable };
  }
  if (row.reopened) return { ok: false, error: 'This acceptance has already been reopened. Nothing was changed.' };

  // Review RP LOW-1: the subject is the one the ledger recorded for THIS acceptance, not one derived again from the
  // player's identity now (a token-only player that later gains an AFL Tables profile would otherwise be looked up
  // under a key it was never accepted under). It must still name this row's subject.
  const [accepted] = await tx<{ subjectKey: string }[]>`
    SELECT subject_key AS "subjectKey" FROM data_issue_adjudications
     WHERE id = ${row.adjudicationId}::bigint AND issue_type = ${input.issueType} AND decision = 'accepted'`;
  if (!accepted) return { ok: false, error: notReopenable };
  const subjectKey = accepted.subjectKey;
  let playerId: number | null = null;
  if (input.issueType === BACKLOG_ISSUE_TYPE) {
    if (!row.issueKey?.startsWith(BACKLOG_ISSUE_KEY_PREFIX) || row.issueKey !== subjectKey) {
      return { ok: false, error: notReopenable };
    }
    const [person] = await tx<{ playerId: number | null; backlog: boolean }[]>`
      SELECT player_id AS "playerId", is_matching_backlog AS backlog
        FROM draft_persons
       WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru')
         AND player_url = ${subjectKey.slice(BACKLOG_ISSUE_KEY_PREFIX.length)}`;
    if (!person || person.playerId !== null || !person.backlog) {
      return { ok: false, error: 'This person is no longer an unlinked backlog person, so there is nothing to reopen. Nothing was changed.' };
    }
    const [open] = await tx<{ id: string }[]>`
      SELECT id::text AS id FROM data_issues
       WHERE issue_type = ${BACKLOG_ISSUE_TYPE} AND issue_key = ${subjectKey} AND resolved_at IS NULL`;
    if (open) return { ok: false, error: `Issue ${open.id} is already open for this person; decide that one instead. Nothing was changed.` };
  } else {
    if (row.entityType !== 'player' || row.entityId === null) return { ok: false, error: notReopenable };
    playerId = row.entityId;
    const [subject] = await tx.unsafe<{ players: number[] }[]>(`SELECT ${subjectPlayersSql('$1::text')} AS players`, [subjectKey]);
    const players = (subject?.players ?? []).map(Number);
    if (players.length !== 1 || players[0] !== playerId) {
      return {
        ok: false,
        error: `The identity this acceptance was recorded under (${subjectKey}) no longer belongs to this player alone; `
          + 'reconcile the player\'s identities first. Nothing was changed.',
      };
    }
    const [open] = await tx<{ id: string }[]>`
      SELECT id::text AS id FROM data_issues
       WHERE entity_type = 'player' AND entity_id = ${playerId} AND issue_type = ${DOB_ISSUE_TYPE} AND resolved_at IS NULL
       FOR UPDATE`;
    if (open) return { ok: false, error: `Issue ${open.id} is already open for this player; decide that one instead. Nothing was changed.` };
  }

  // Review RP round 2 R2-LOW-2: one lock order for every decision on a subject — the issue row, then (birth date) the
  // player row, then the per-subject advisory lock — the order the acceptance and the replay take. Locking the player
  // only after the subject lock let a concurrent acceptance (player, then subject) and this reopen (subject, then
  // player) deadlock (40P01).
  const [before] = playerId === null ? [null] : await tx<{ disputed: boolean; dob: string | null }[]>`
    SELECT dob_disputed AS disputed, dob::text AS dob FROM players WHERE id = ${playerId} FOR UPDATE`;
  if (playerId !== null && !before) return { ok: false, error: 'The player no longer exists. Nothing was changed.' };

  await tx.unsafe(ADJUDICATION_SUBJECT_LOCK_SQL, [input.issueType, subjectKey]);
  const [head] = await tx.unsafe<{ id: string; decision: string }[]>(ADJUDICATION_HEAD_SQL, [input.issueType, subjectKey]);
  if (!head || head.id !== row.adjudicationId || head.decision !== 'accepted') {
    return { ok: false, error: 'A later decision has been recorded for this discrepancy; reload the page. Nothing was changed.' };
  }

  const ledger = await appendAdjudication(tx, {
    issueType: input.issueType, subjectKey, decision: 'reopened', reason: checked.reason,
    adminUserId: input.adminUserId, expectHeadId: head.id,
  });
  if (!ledger) return { ok: false, error: 'A later decision has been recorded for this discrepancy; reload the page. Nothing was changed.' };

  const marker = { adjudication_id: ledger.id, admin_user_id: input.adminUserId, reason: checked.reason };
  await tx`
    UPDATE data_issues
       SET details = coalesce(details, '{}'::jsonb)
                     || jsonb_build_object(${REOPENED_DETAILS_KEY}::text, ${tx.json(marker)}::jsonb || jsonb_build_object('at', now()))
     WHERE id = ${input.issueId}::bigint`;
  const [opened] = await tx<{ id: string }[]>`
    INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, issue_key)
    SELECT entity_type, entity_id, issue_type, severity, description,
           -- The backlog writer owns its open row's details and would refresh a marker away on the next import (a
           -- needless write), so the backlog row is filed exactly as the writer files it; the ledger and the resolved
           -- row's marker record the reopen. The birth-date passes keep unknown keys, so that row names its origin.
           (coalesce(details, '{}'::jsonb) - 'acceptance' - ${REOPENED_DETAILS_KEY}::text)
             || CASE WHEN issue_type = ${DOB_ISSUE_TYPE}
                     THEN jsonb_build_object(${REOPENED_FROM_DETAILS_KEY}::text,
                            jsonb_build_object('issue_id', id, 'adjudication_id', ${ledger.id}::bigint))
                     ELSE '{}'::jsonb END,
           issue_key
      FROM data_issues WHERE id = ${input.issueId}::bigint
    RETURNING id::text AS id`;

  if (playerId === null) {
    return { ok: true, resolvedIssueId: input.issueId, openIssueId: opened.id, adjudicationId: ledger.id, subjectKey };
  }
  const [after] = await tx<{ disputed: boolean }[]>`
    UPDATE players p
       SET dob_disputed = EXISTS (
             SELECT 1 FROM data_issues d
              WHERE d.entity_type = 'player' AND d.entity_id = p.id
                AND d.issue_type IN ('dob_conflict', 'dob_internal_conflict') AND d.resolved_at IS NULL)
     WHERE p.id = ${playerId}
    RETURNING dob_disputed AS disputed`;
  const receipt = await recordDataEdit(tx, {
    tableName: 'players',
    rowId: playerId,
    fieldGroup: 'dob_conflict_reopened',
    oldValues: { data_issue_id: input.issueId, adjudication_id: head.id, resolved: true, dob_disputed: before!.disputed, dob: before!.dob },
    newValues: {
      data_issue_id: opened.id, adjudication_id: ledger.id, resolved: false, reopened_from: input.issueId,
      dob_disputed: after!.disputed, dob: before!.dob,
    },
    adminUserId: input.adminUserId,
    note: checked.reason,
    seal: { kind: 'reference' },
  });
  return {
    ok: true, resolvedIssueId: input.issueId, openIssueId: opened.id, adjudicationId: ledger.id, subjectKey, dataEditId: receipt.id,
  };
}

async function withImportTransaction<T extends { ok: boolean }>(
  run: (tx: Tx) => Promise<T | { ok: false; error: string }>,
  verb = 'acceptance',
): Promise<T | { ok: false; error: string }> {
  const importUrl = process.env.AFLDB_IMPORT_DATABASE_URL;
  if (!importUrl) return { ok: false, error: 'AFLDB_IMPORT_DATABASE_URL is not configured.' };
  const importSql = postgres(importUrl, { max: 1, onnotice: () => {} });
  // Set when the callback has returned, which is when the driver sends COMMIT and not before.
  let decided: T | { ok: false; error: string } | null = null;
  try {
    return (await importSql.begin(async (tx) => {
      await tx`SELECT set_config('lock_timeout', ${ACCEPTANCE_LOCK_TIMEOUT}, true),
                      set_config('statement_timeout', ${ACCEPTANCE_STATEMENT_TIMEOUT}, true)`;
      const result = await run(tx);
      decided = result;
      return result;
    })) as T | { ok: false; error: string };
  } catch (error) {
    // After COMMIT was sent only an ERROR answered by the server proves a rollback. Anything else (a closed or reset
    // connection whatever its code, a FATAL shutdown) leaves the outcome unknown. A refusal had written nothing.
    const sent = decided as T | { ok: false; error: string } | null;
    if (sent !== null && (error as { severity?: unknown } | null)?.severity !== 'ERROR') {
      return sent.ok ? { ok: false, error: ACCEPTANCE_UNKNOWN } : sent;
    }
    // 55P03 lock_not_available (lock_timeout), 57014 query_canceled (statement_timeout) and 40P01 deadlock_detected
    // (review RE round 2, R2-I2): a clean, retryable refusal. The transaction rolled back before this runs.
    const code = (error as { code?: unknown } | null)?.code;
    if (code === '55P03' || code === '57014' || code === '40P01') return { ok: false, error: ACCEPTANCE_BUSY };
    // postgres.js: CONNECTION_CLOSED / _ENDED / _DESTROYED; PostgreSQL: 57P01-57P03, class 08. (CONNECT_TIMEOUT and a
    // refused connection happen before anything is sent and keep the generic wording.)
    if (typeof code === 'string' && /^(CONNECTION_|57P0[123]$|08)/.test(code)) return { ok: false, error: ACCEPTANCE_UNKNOWN };
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `The ${verb} could not be recorded: ${message}` };
  } finally {
    await importSql.end({ timeout: 5 });
  }
}

/** {@link acceptBacklogDiscrepancyLocked} on its own short-lived import-role connection. */
export function acceptBacklogDiscrepancy(input: Parameters<typeof acceptBacklogDiscrepancyLocked>[1]): Promise<AcceptanceResult> {
  return withImportTransaction<AcceptanceResult>((tx) => acceptBacklogDiscrepancyLocked(tx, input));
}

/** {@link acceptBirthDateDiscrepancyLocked} on its own short-lived import-role connection. */
export function acceptBirthDateDiscrepancy(input: Parameters<typeof acceptBirthDateDiscrepancyLocked>[1]): Promise<AcceptanceResult> {
  return withImportTransaction<AcceptanceResult>((tx) => acceptBirthDateDiscrepancyLocked(tx, input));
}

/** {@link reopenDiscrepancyLocked} on its own short-lived import-role connection. */
export function reopenDiscrepancy(input: Parameters<typeof reopenDiscrepancyLocked>[1]): Promise<ReopenResult> {
  return withImportTransaction<ReopenResult>((tx) => reopenDiscrepancyLocked(tx, input), 'reopen');
}
