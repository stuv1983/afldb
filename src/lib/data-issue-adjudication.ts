/**
 * AFLDB-ISSUE-421: the durable discrepancy-adjudication ledger (`data_issue_adjudications`, migration 120), shared
 * by the AFLDB-ISSUE-419 admin workflow (`src/db/queries/player-discrepancies.ts`) and the post-promotion replay
 * (`tools/migration/replay_data_issue_adjudications.ts`).
 *
 * Pure: constants and constant SQL fragments only, no database client and no `server-only`, so a tools script can
 * import it. Every SQL fragment is built from module constants; nothing from input is ever interpolated.
 *
 * WHY A LEDGER. `data_issues` is import-writable, so a rebuild and promotion keeps the REBUILT copy, whose writers
 * file every discrepancy open again. A human decision recorded only on a `data_issues` row (its `resolution`) is lost
 * there. The ledger is production-owned (reinstated on promotion, tools/db/promotion-inventory.ts) and keyed on
 * stable identity plus the adjudicated evidence, so the replay can put each standing acceptance back on exactly the
 * rebuilt row that presents the same evidence for the same subject, and on nothing else.
 *
 *   subject       unlinked_player_with_games: the writer's issue_key, `draftguru-person:<player_url>`.
 *                 dob_conflict: the player's durable identity, `afltables:<profile path>` or
 *                 `manual_admin_edit:<token>` (player-identity.ts resolvePlayerIdentity). Never a players.id.
 *   evidence      backlog: `{"reported_games": n}`, the figure the discrepancy is about (OD-G6 rule 4).
 *                 birth date: every assertion under every pass key, reduced to the writers' own fingerprint fields
 *                 plus the pass key and its source record key (`external_id`), and the stored date the decision
 *                 kept. Built by ONE SQL fragment per kind, used by the acceptance and by the replay alike.
 *   fingerprint   md5(evidence::text). jsonb text is canonical (keys sorted), so equal evidence has an equal
 *                 fingerprint on every database; migration 120 checks it.
 */

export const BACKLOG_ISSUE_TYPE = 'unlinked_player_with_games';
export const DOB_ISSUE_TYPE = 'dob_conflict';
/**
 * AFLDB-ISSUE-426: the club register itself asserts more than one date of birth for one player
 * (tools/migration/enrich_birth_dates.py, the legacy register pass only; the canonical rebuild never files it). Not a
 * ledger type under migration 120: a human resolution of one is counted by {@link UNLEDGERED_RESOLUTIONS_SQL} as a
 * resolution a promotion would lose.
 */
export const DOB_INTERNAL_ISSUE_TYPE = 'dob_internal_conflict';
export const BACKLOG_ISSUE_KEY_PREFIX = 'draftguru-person:';
/** Every acceptance's resolution starts with this, so it can never collide with a writer's own resolution. */
export const ACCEPTANCE_PREFIX = 'accepted: ';
export const ACCEPTANCE_WORKFLOW = 'AFLDB-ISSUE-419';
/** `details.acceptance.version` written since the ledger exists (version 1 had no `adjudication_id`). */
export const ACCEPTANCE_DETAILS_VERSION = 2;
/**
 * The key an audited reopen adds to the resolved row it reverses (the row itself, its resolution and its evidence are
 * kept). The birth-date passes do not count a resolved row carrying it as an adjudication.
 */
export const REOPENED_DETAILS_KEY = 'reopened';
/** The key a reopen puts on the new open row: which resolved row and which ledger decision it came from. */
export const REOPENED_FROM_DETAILS_KEY = 'reopened_from';
export const ADJUDICATION_LEDGER = 'data_issue_adjudications';
export const REPLAY_TOOL = 'tools/migration/replay_data_issue_adjudications.ts';

export type AdjudicationIssueType = typeof BACKLOG_ISSUE_TYPE | typeof DOB_ISSUE_TYPE;
export type AdjudicationDecision = 'accepted' | 'reopened';

/**
 * The backlog evidence of one `data_issues` row (alias `alias`): the reported games the writer recorded. A missing or
 * non-numeric figure is JSON null, which never equals an accepted figure.
 */
export function backlogEvidenceSql(alias: string): string {
  return `jsonb_build_object('reported_games',
    CASE WHEN jsonb_typeof(${alias}.details -> 'reported_games') = 'number' THEN ${alias}.details -> 'reported_games'
         ELSE 'null'::jsonb END)`;
}

/**
 * The birth-date evidence of one `dob_conflict` row (alias `d`) for its player (alias `p`): every assertion under every
 * pass key of `details.disputed_by`, as `{pass_key, external_id, asserted, existing_at_detection}` (absent fields are
 * JSON null), sorted, and the stored date as `YYYY-MM-DD` or null. The order and the fields are fixed so the text, and
 * so the fingerprint, is identical wherever it is computed.
 */
export function dobEvidenceSql(d: string, p: string): string {
  return `jsonb_build_object(
    'assertions', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'pass_key', k.pass_key,
               'external_id', coalesce(a.item -> 'external_id', 'null'::jsonb),
               'asserted', coalesce(a.item -> 'asserted', 'null'::jsonb),
               'existing_at_detection', coalesce(a.item -> 'existing_at_detection', 'null'::jsonb))
             ORDER BY k.pass_key, a.item ->> 'external_id', a.item ->> 'asserted', a.item ->> 'existing_at_detection')
        FROM jsonb_each(CASE WHEN jsonb_typeof(${d}.details -> 'disputed_by') = 'object'
                             THEN ${d}.details -> 'disputed_by' ELSE '{}'::jsonb END) AS k(pass_key, assertions),
             jsonb_array_elements(CASE WHEN jsonb_typeof(k.assertions) = 'array' THEN k.assertions
                                       ELSE '[]'::jsonb END) AS a(item)
       WHERE jsonb_typeof(a.item) = 'object'), '[]'::jsonb),
    'stored_dob', CASE WHEN ${p}.dob IS NULL THEN 'null'::jsonb ELSE to_jsonb(to_char(${p}.dob, 'YYYY-MM-DD')) END)`;
}

/** The fingerprint of an evidence expression: the same function migration 120's CHECK uses. */
export function fingerprintSql(evidence: string): string {
  return `md5((${evidence})::text)`;
}

/**
 * Whether an accepted birth-date evidence `accepted` covers the evidence `current` presents: the same stored date, at
 * least one assertion, and every current assertion among the accepted ones (jsonb array containment of complete
 * four-field objects, so a different source record, a different asserted date or a different date at detection is
 * not covered). An assertion that has since disappeared does not stop the cover; a new one does.
 */
export function dobEvidenceCoveredSql(accepted: string, current: string): string {
  // Every operand is parenthesised: `->` and `@>` share one precedence level and associate left, so an unbracketed
  // `a -> 'x' @> b -> 'x'` parses as `((a -> 'x') @> b) -> 'x'` (a boolean `->`, refused by the server).
  return `(((${current}) -> 'stored_dob') = ((${accepted}) -> 'stored_dob')
    AND jsonb_array_length((${current}) -> 'assertions') > 0
    AND ((${accepted}) -> 'assertions') @> ((${current}) -> 'assertions'))`;
}

/**
 * The latest decision for one subject (the head of its line): `$1` issue type, `$2` subject key. Not a row lock (the
 * append-only grant withholds UPDATE): take {@link ADJUDICATION_SUBJECT_LOCK_SQL} first, then read the head.
 * The table name in ORDER BY matters: a bare `id` there is the text OUTPUT column, by which '9' comes after '10'.
 */
export const ADJUDICATION_HEAD_SQL = `
  SELECT id::text AS id, decision, evidence, evidence_fingerprint AS "evidenceFingerprint", reason,
         admin_user_id AS "adminUserId",
         to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "createdAt"
    FROM ${ADJUDICATION_LEDGER}
   WHERE issue_type = $1 AND subject_key = $2
   ORDER BY ${ADJUDICATION_LEDGER}.id DESC
   LIMIT 1`;

/**
 * Serialises decisions on ONE subject (`$1` issue type, `$2` subject key) for the rest of the transaction. The ledger
 * is append-only, so afldb_import holds no UPDATE on it and cannot take a row lock (`SELECT ... FOR UPDATE` needs
 * UPDATE): a transaction-scoped advisory lock on the subject is taken instead, before the head is read. The unique
 * indexes of migration 120 (one first decision per subject, no decision superseded twice) still refuse a racing
 * append that somehow bypassed it.
 */
export const ADJUDICATION_SUBJECT_LOCK_SQL =
  `SELECT pg_advisory_xact_lock(hashtextextended('${ADJUDICATION_LEDGER}:' || $1 || ':' || $2, 421))::text AS locked`;

/** The replay's per-subject outcome. */
export type ReplayOutcome =
  /** A standing acceptance was put back on the open row that presents its evidence. */
  | 'applied'
  /** The acceptance is already on a resolved row (its `details.acceptance.adjudication_id`); nothing is open. */
  | 'already_applied'
  /** An open row exists for the subject but presents other evidence: it stays open for a new decision. */
  | 'evidence_changed'
  /** Nothing open for the subject and no row carries the acceptance (for example the person was linked since). */
  | 'no_open_issue'
  /** The latest decision is an audited reopen: nothing is applied. */
  | 'reopened'
  /** A birth-date subject's durable identity resolves to no player in this database. */
  | 'unresolved_identity'
  /** A birth-date subject's durable identity resolves to more than one player: refused, never guessed. */
  | 'ambiguous_identity'
  /**
   * Review RP MED-1: another decision (an administrator's reopen, or a new acceptance) was committed for the subject
   * after the replay read the heads. Re-read under the subject lock, the decision the replay was applying is no longer
   * the head, so nothing is applied; the next run follows the new head.
   */
  | 'superseded';

export const REPLAY_OUTCOMES: readonly ReplayOutcome[] = [
  'applied', 'already_applied', 'evidence_changed', 'no_open_issue', 'reopened', 'unresolved_identity',
  'ambiguous_identity', 'superseded',
];

const AFLTABLES_SUBJECT_PREFIX = 'afltables:';
const MANUAL_SUBJECT_PREFIX = 'manual_admin_edit:';

/**
 * SQL: the distinct players a birth-date subject key (`subject`, a SQL expression) resolves to, as an int[]: the reverse
 * of player-identity.ts resolvePlayerIdentity, over the same trusted rows (an AFL Tables profile matched on its URL, or
 * an administrator token; status unique or resolved), never a name. Used by the replay, the replay prediction and the
 * reopen, so the three agree on which person a decision is about.
 */
export function subjectPlayersSql(subject: string): string {
  return `ARRAY(
    SELECT DISTINCT e.player_id::int
      FROM external_identities e JOIN sources s ON s.id = e.source_id
     WHERE e.status IN ('unique', 'resolved') AND e.player_id IS NOT NULL
       AND ((starts_with(${subject}, '${AFLTABLES_SUBJECT_PREFIX}') AND s.key = 'afltables'
             AND e.match_method = 'afltables_profile_url'
             AND e.external_id = substr(${subject}, ${AFLTABLES_SUBJECT_PREFIX.length + 1}))
         OR (starts_with(${subject}, '${MANUAL_SUBJECT_PREFIX}') AND s.key = 'manual_admin_edit'
             AND e.external_id = substr(${subject}, ${MANUAL_SUBJECT_PREFIX.length + 1})))
     ORDER BY 1)`;
}

/** SQL: how many distinct AFL Tables profiles player `player` (a SQL expression) holds (more than one: an unreconciled merge). */
export function playerProfileCountSql(player: string): string {
  return `(SELECT count(DISTINCT e.external_id)::int
             FROM external_identities e JOIN sources s ON s.id = e.source_id
            WHERE e.player_id = ${player} AND s.key = 'afltables' AND e.match_method = 'afltables_profile_url'
              AND e.status IN ('unique', 'resolved'))`;
}

/**
 * Review RP MED-2: READ-ONLY prediction of what the replay would apply now. One row per subject whose latest decision
 * is an acceptance that is not on any row yet but whose subject has an open row presenting the accepted evidence,
 * exactly the replay's `applied` rule (backlog: same issue key, same fingerprint, the person still an unlinked backlog
 * person reporting that figure; birth date: the subject resolves to exactly one player holding at most one AFL Tables
 * profile, whose open row's evidence is covered). No lock and no write, so it runs in a read-only transaction: the
 * promotion check (`--phase production` must find none: the replay was run) and the discrepancies page (a banner).
 * Columns: adjudicationId, issueType, subjectKey, issueId.
 */
export const REPLAYABLE_ACCEPTANCES_SQL = `
  WITH heads AS (
    SELECT DISTINCT ON (issue_type, subject_key) id, issue_type, subject_key, decision, evidence, evidence_fingerprint
      FROM ${ADJUDICATION_LEDGER}
     ORDER BY issue_type, subject_key, id DESC
  ), dob_heads AS (
    SELECT h.*, ${subjectPlayersSql('h.subject_key')} AS players
      FROM heads h
     WHERE h.issue_type = '${DOB_ISSUE_TYPE}' AND h.decision = 'accepted'
  )
  SELECT h.id::text AS "adjudicationId", h.issue_type AS "issueType", h.subject_key AS "subjectKey", d.id::text AS "issueId"
    FROM heads h
    JOIN data_issues d ON d.issue_type = '${BACKLOG_ISSUE_TYPE}' AND d.issue_key = h.subject_key AND d.resolved_at IS NULL
    JOIN draft_persons p ON p.source_id = (SELECT id FROM sources WHERE key = 'draftguru')
                        AND p.player_url = substr(h.subject_key, ${BACKLOG_ISSUE_KEY_PREFIX.length + 1})
   WHERE h.issue_type = '${BACKLOG_ISSUE_TYPE}' AND h.decision = 'accepted'
     AND ${fingerprintSql(backlogEvidenceSql('d'))} = h.evidence_fingerprint
     AND p.player_id IS NULL AND p.is_matching_backlog AND p.reported_games IS NOT NULL
     AND d.details -> 'reported_games' = to_jsonb(p.reported_games)
  UNION ALL
  SELECT h.id::text, h.issue_type, h.subject_key, d.id::text
    FROM dob_heads h
    JOIN data_issues d ON d.entity_type = 'player' AND d.entity_id = h.players[1]
                      AND d.issue_type = '${DOB_ISSUE_TYPE}' AND d.resolved_at IS NULL
    JOIN players p ON p.id = d.entity_id
   WHERE cardinality(h.players) = 1
     AND ${playerProfileCountSql('p.id')} <= 1
     AND ${dobEvidenceCoveredSql('h.evidence', dobEvidenceSql('d', 'p'))}
   ORDER BY 1`;

/** The backlog writer's own resolutions (tools/rebuild/draftguru/backlog_issues.sql): never a human decision. */
export const BACKLOG_WRITER_RESOLUTIONS = [
  'no longer reported as having played a senior game',
  'no longer carried by the DraftGuru source',
  'superseded by keyed tracking (AFLDB-ISSUE-416)',
] as const;
/** Every backlog link resolution starts with this (the writer's, and resolveLockedLink's): never an acceptance. */
export const BACKLOG_LINK_RESOLUTION_PREFIX = 'linked to player ';

/**
 * Review RP MED-3: READ-ONLY count of the human resolutions a promotion would LOSE: resolved `data_issues` rows of the
 * player-discrepancy types that carry a human decision but no ledger link (`details.acceptance.adjudication_id`), so
 * nothing reinstates them (operator-SQL adjudications, settle or other acknowledgements, version 1 acceptances made
 * before the ledger). Backlog: a non-blank resolution that is not one of the writer's own (above). Birth date
 * (`dob_conflict`, and since AFLDB-ISSUE-426 `dob_internal_conflict`): every resolved row (the birth-date passes
 * delete, never resolve, a row they file), unless an administrator reopened it. Reopened rows are excluded for all.
 * Columns: issueType, issueId, subject (issue key or player id), resolutionStart.
 * The pre-cutover promotion check lists them; docs/production-promotion.md §4 carries this text for a manual read.
 */
export const UNLEDGERED_RESOLUTIONS_SQL = `
  SELECT d.issue_type AS "issueType", d.id::text AS "issueId",
         coalesce(d.issue_key, d.entity_type || ' ' || d.entity_id::text) AS subject,
         left(coalesce(d.resolution, ''), 60) AS "resolutionStart"
    FROM data_issues d
   WHERE d.resolved_at IS NOT NULL
     AND d.issue_type IN ('${BACKLOG_ISSUE_TYPE}', '${DOB_ISSUE_TYPE}', '${DOB_INTERNAL_ISSUE_TYPE}')
     AND NOT coalesce(d.details ? '${REOPENED_DETAILS_KEY}', false)
     AND (d.details -> 'acceptance' ->> 'adjudication_id') IS NULL
     AND (d.issue_type IN ('${DOB_ISSUE_TYPE}', '${DOB_INTERNAL_ISSUE_TYPE}')
          OR (d.resolution IS NOT NULL AND btrim(d.resolution) <> ''
              AND NOT starts_with(d.resolution, '${BACKLOG_LINK_RESOLUTION_PREFIX}')
              AND d.resolution NOT IN (${BACKLOG_WRITER_RESOLUTIONS.map((r) => `'${r}'`).join(', ')})))
   ORDER BY d.issue_type, d.id`;
