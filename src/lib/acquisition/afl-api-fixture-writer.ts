/**
 * AFLDB V2 Launch F — the AFL API FIXTURE WRITER (AFLDB-ISSUE-229 B2 writer, V2-GAP-008).
 *
 *   immutable snapshot -> validation -> STAGING -> IDENTITY RESOLUTION -> RECONCILIATION
 *     -> TRANSACTIONAL PROMOTION
 *
 * The first two steps are the CLI's (`tools/current-season/settle-afl-api-fixture-schedule.ts`:
 * manifest sha256 verification, season seal, ingestion gate) and the stage is
 * `stageAflApiFixtureFeed` (pure). This module takes a stage and, in ONE transaction under the
 * per-season fixture advisory lock that the admin contract also takes:
 *   1. resolves every club (`clubs.legacy_club_hist`) and venue (`venues.legacy_name`, the D-229-5
 *      condition 2 database half) the stage names; nothing is ever created. A missing club refuses the season, a missing
 *      venue holds its own fixture;
 *   2. reconciles against the season's existing `fixtures` rows, as the season will stand AFTER
 *      the run, with the source-agnostic I-1 / I-2 rules (D-229-4) and I-3 for a new row;
 *   3. writes unless the FEED is refused. A refusal writes nothing at all (not even the import batch).
 *
 * One fixture never stops the season (AFLDB-ISSUE-433). A fault of one row HOLDS that row (`held`): its stored fixture
 * stays exactly as it is, the other fixtures are written, and the held row is reported on every run. A fault that makes
 * the whole feed or its identities untrustworthy REFUSES the season (`SEASON_WIDE`):
 *   - stage_refused: another competition or season, or a record that cannot be placed: no id or status, an unreadable round,
 *     an unmapped club, a club against itself, or a label for a side of a confirmed game;
 *   - mass_unknown_values: too many games held for their own record (`MASS_UNKNOWN_VALUES`), so the feed's own vocabulary
 *     may have changed; or every game still to be played is malformed, however few;
 *   - feed_untrustworthy: provably truncated, empty, or one provider id listed twice;
 *   - feed_superseded: acquired before a snapshot this season has already settled, so it would undo newer facts;
 *   - feed_from_future: an `acquired_at` later than now would make every correct snapshot look superseded;
 *   - mass_disappearance: many stored games gone that nothing in the feed can have replaced (`MASS_DISAPPEARANCE`);
 *   - mass_club_change: several provider ids now name other clubs (`MASS_CLUB_CHANGE`), so ids may have been renumbered;
 *   - acknowledgement_mismatch: the operator acknowledged another number or another feed than this one;
 *   - reversed_sides_not_accepted: the operator accepted reversed sides for a game that this feed does not show reversed;
 *   - club_unresolved: this database lacks declared clubs.
 * A fault of one game's own record (AFLDB-ISSUE-433 L-14, and the owner's decision of 27 December 2026) holds that fixture when
 * its id, season, round and both sides were read:
 *   - `venue_unresolved`: a provider venue that AFLDB does not map;
 *   - `venue_to_be_confirmed`: a confirmed game whose venue is the provider's declared "To Be Confirmed";
 *   - `status_unknown` (D-229-3): a status that AFLDB does not know or that nobody acknowledged;
 *   - `record_malformed`: a missing or unusable venue, time zone or start, or a score before the game.
 * The value is reported as sent, and never mapped or repaired. The record still counts as listed, its clubs are still
 * compared with the stored ones, and it still occupies its round: another game that needs the same place is held too.
 * `mass_disappearance` and `mass_club_change` can be acknowledged for one run, by exact number and feed. That run is then settled by the
 * ordinary rules, every row in question stays as stored, and the batch records the acknowledgement.
 * Home and away reversed by the provider on one id hold the row, because the stored clubs are never rewritten. The one
 * exception (AFLDB-ISSUE-437): an operator accepts the swap for one named id and one named feed. That row then takes all
 * its fields from the feed under every other rule, and the batch records the old and new values.
 * A new row that collides with a stored AFL API row is written only when the stored row is proved gone: the feed is
 * complete (`assessAflApiSeasonEnumeration`) and current (`acquired_at`), and does not list it. Both rows are then kept
 * and reported (`clashes`). Otherwise the new row is held. No stored row is ever deleted, cancelled or overwritten.
 *
 * The review state (held rows, clashes, feed evidence) is kept in `import_batches.validation_result.fixtureReview`, where
 * the admin diagnostics read it. A batch is therefore opened when a fixture changes, when the review state changes, or
 * when the snapshot is newer than the last one recorded. Replaying one snapshot opens none, so a replay is idempotent.
 *
 * Unconfirmed fixtures (owner decision 2026-11-01, migration 118). A PLACEHOLDER record is written as status
 * `scheduled` with `confirmation = 'unconfirmed'`. A side that is a provider label (ladder position, bracket
 * reference) has a NULL club id and carries the label in `home_placeholder` / `away_placeholder`; it is never a club.
 * A placeholder venue is NULL (venue TBC) and leaves the date and time NULL. When the provider later confirms the
 * fixture (a confirmed status for the same provider id) the SAME row is updated in place (action `confirmed`);
 * a confirmed row never regresses to unconfirmed (`confirmation_regressed`) and never changes clubs.
 *
 * Ownership (D-229-4, D-229-6, D-229-7, D-229-8a). The writer touches only rows it owns:
 * `source_id = afl_api` with `source_record_id = <provider match id>`. A manual or other-source
 * row is never merged, updated or overwritten; a provider row colliding with one is held. No `data_overrides`,
 * `data_edits`, `canonical_applications` or `staging.source_records` row is written; provenance is
 * `fixtures.import_batch_id` -> `import_batches` (tool, snapshot label, manifest sha256). The
 * `fixture_key` of a new row is a fresh random UUID; the durable identity is the provider id.
 *
 * No absence sweep (D-229-8): a provider row that leaves a later feed is reported, never touched. When the feed holds the
 * same home and away clubs under another id, the report says so (AFLDB-ISSUE-429, `possiblyReidentified`).
 *
 * It lives here, not in `@afldb/acquisition`: that package's index stays free of SQL and writers
 * (tests/v2-acquisition-pipeline.test.ts (f)); its pure lifecycle and staging feed this module.
 */
import { randomUUID } from 'node:crypto';

import type { SqlExecutor, TransactionalSqlExecutor } from '@afldb/db';

import { FIXTURE_SEASON_LOCK_NAMESPACE } from '@/lib/fixtures/spec';

import {
  AFL_API_FIXTURE_UNOBSERVED_TRANSITIONS,
  type AflApiFixtureIsolatedFault,
  type AflApiFixtureIsolatedRecord,
  type AflApiFixtureProjection,
  type AflApiFixtureStage,
  type AflApiFixtureTransition,
} from '@afldb/acquisition';

export const AFL_API_FIXTURE_SOURCE_KEY = 'afl_api';

export type AflApiFixtureWriterRefusalCode =
  | 'stage_refused'
  | 'club_unresolved'
  | 'venue_unresolved'
  | 'venue_to_be_confirmed'
  | 'status_unknown'
  | 'record_malformed'
  | 'club_identity_changed'
  | 'void_row_reobserved'
  | 'lifecycle_target_missing'
  | 'foreign_owned_collision'
  | 'fixture_identity_collision'
  | 'club_already_scheduled'
  | 'already_played'
  | 'confirmation_regressed'
  | 'completed_unconfirmed_fixture'
  | 'feed_collision'
  | 'feed_untrustworthy'
  | 'feed_superseded'
  | 'feed_from_future'
  | 'mass_disappearance'
  | 'mass_club_change'
  | 'mass_unknown_values'
  | 'acknowledgement_mismatch'
  | 'reversed_sides_not_accepted';

/** The faults that refuse the whole season; every other code holds its own row only (AFLDB-ISSUE-433). */
export const SEASON_WIDE: ReadonlySet<AflApiFixtureWriterRefusalCode> = new Set<AflApiFixtureWriterRefusalCode>([
  'stage_refused', 'club_unresolved', 'feed_untrustworthy', 'feed_superseded', 'feed_from_future',
  'mass_disappearance', 'mass_club_change', 'mass_unknown_values', 'acknowledgement_mismatch', 'reversed_sides_not_accepted',
]);

/** What the caller can prove about the feed. Without it nothing counts as "no longer listed". */
export type AflApiFixtureFeedEvidence = {
  /** The manifest's `acquired_at`; never the settle time. */
  acquiredAt: string | null;
  /** The gaps of `assessAflApiSeasonEnumeration`; empty exactly when the feed is proved complete. */
  gaps: readonly { reason: string; detail: string }[];
};

/** A snapshot acquired longer ago than this does not prove what the provider lists now. */
export const FEED_CURRENT_HOURS = 48;
/** The acquiring host's clock may be this far ahead; a later `acquired_at` is refused. */
export const CLOCK_SKEW_MINUTES = 5;
/** Gaps that prove the feed is cut off or malformed. `pagination_missing` only leaves completeness unproved. */
const BROKEN_FEED_GAPS = new Set([
  'pagination_mismatch', 'page_limit_reached', 'empty_season_feed', 'foreign_comp_season', 'duplicate_provider_id',
  'season_feed_not_in_snapshot',
]);
/** Mass disappearance: at least this many stored games gone without a replacement in the feed, and more than this share. */
export const MASS_DISAPPEARANCE = { atLeast: 10, share: 0.25 } as const;
/**
 * Mass club change: this many provider ids now name a DIFFERENT club (reversed sides do not count). One correction by the
 * provider can touch two ids, when two games exchange an opponent or an id. Three is the first number that one exchange
 * cannot explain, and a renumbered round changes far more. Below it each row is held and the others prove their own ids
 * by still naming their stored clubs.
 */
export const MASS_CLUB_CHANGE = 3;
/**
 * Unknown values: at least this many games held for their own record, and more than this share of the games that the feed
 * lists as still to be played. One new venue or one new status must not stop a season; when it reaches this far, the
 * provider has probably changed its vocabulary or its ids, and the values AFLDB does recognise may have changed too.
 */
export const MASS_UNKNOWN_VALUES = { atLeast: 10, share: 0.25 } as const;

/** One run's acknowledgement of a `mass_` refusal: its exact number, and the first 12 hex digits of the manifest sha256. */
export type AflApiFixtureAcknowledgement = { count: number; feed: string };
export type AflApiFixtureAcknowledgements = {
  massDisappearance?: AflApiFixtureAcknowledgement;
  massClubChange?: AflApiFixtureAcknowledgement;
  /** The one game whose reversed home and away clubs this run accepts (AFLDB-ISSUE-437). */
  reversedSides?: { providerId: string; feed: string };
};
export const ACCEPT_REVERSED_SIDES_FLAG = '--accept-reversed-sides';
export const FEED_PREFIX_LENGTH = 12;

/** A provider row this run did not write; `stored` says whether a fixture (left untouched) exists for it. */
export type AflApiFixtureHeldRow = {
  providerId: string;
  fixture: string;
  stored: boolean;
  reasons: readonly { code: AflApiFixtureWriterRefusalCode; detail: string }[];
  /** False when the last recorded settle already held this row for the same reasons. */
  isNew: boolean;
};

/** Two scheduled fixtures that share a club in one round after this run. Both are kept. */
export type AflApiFixtureClash = {
  providerId: string;
  fixture: string;
  /** `<source key>:<source record id>` of the other fixture. */
  other: string;
  kind: 'same_pair' | 'shared_club';
  /** False: this feed does not list the other fixture. */
  otherListed: boolean;
  /** True only on the run that created the clash. */
  isNew: boolean;
};

export type AflApiFixtureWriterRefusal = { providerId: string | null; code: AflApiFixtureWriterRefusalCode; detail: string };

export type AflApiFixtureActionKind =
  | 'created' | 'rescheduled' | 'reinstated' | 'postponed' | 'cancelled' | 'abandoned'
  | 'confirmed' | 'sides_reversed' | 'unchanged' | 'completed_retained';

export type AflApiFixtureAction = {
  providerId: string;
  kind: AflApiFixtureActionKind;
  /** Column -> [before, after] for every column the action changes. */
  changes: Readonly<Record<string, readonly [unknown, unknown]>>;
};

export type AflApiAcceptedReversal = {
  providerId: string;
  /** `held`: another rule holds the row, so its stored fixture is unchanged. */
  result: 'updated' | 'held';
  /** The fixture in words, as stored before this run and as it stands after it. */
  before: string;
  after: string;
  /** Column -> [before, after]; empty when held. */
  changes: Readonly<Record<string, readonly [unknown, unknown]>>;
};

export type AflApiFixtureSettleOutcome = {
  status: 'refused' | 'no_changes' | 'dry_run' | 'applied';
  refusals: readonly AflApiFixtureWriterRefusal[];
  actions: readonly AflApiFixtureAction[];
  /** Provider-owned rows of this season the feed did not mention: reported, never touched (D-229-8). */
  unmentionedOwnedRows: readonly string[];
  /**
   * The unmentioned scheduled home-and-away rows whose home and away clubs the feed now holds under ANOTHER provider id:
   * a possible re-identification (AFLDB-ISSUE-429). Reported for an operator; the row is never touched or bound.
   */
  possiblyReidentified: readonly { providerId: string; nowHeldAs: readonly string[] }[];
  held: readonly AflApiFixtureHeldRow[];
  clashes: readonly AflApiFixtureClash[];
  /** What became of the reversal this run accepted (AFLDB-ISSUE-437); absent when it accepted none or was refused. */
  acceptedReversal?: AflApiAcceptedReversal;
  /** Set when a batch was opened: for fixture changes, or only to record the review state (then status is `no_changes`). */
  batchId: string | null;
};

export type AflApiFixtureProvenance = { tool: string; snapshotLabel: string; manifestSha256: string };

type FixtureState = {
  id: number | null;
  sourceKey: string;
  sourceRecordId: string;
  roundCode: string;
  roundNumber: number | null;
  roundType: string;
  matchDate: string | null;
  matchTime: string | null;
  venueId: number | null;
  venueRaw: string | null;
  /** NULL only for an unconfirmed fixture whose side is a provider label (migration 118). */
  homeClubId: number | null;
  awayClubId: number | null;
  homePlaceholder: string | null;
  awayPlaceholder: string | null;
  confirmation: string;
  status: string;
  statusReason: string | null;
  /** Epoch seconds; set only on a row read from the database. */
  createdAt?: number;
};

const WRITABLE: readonly (keyof FixtureState)[] = [
  'roundCode', 'roundNumber', 'roundType', 'matchDate', 'matchTime', 'venueId', 'venueRaw', 'status', 'statusReason',
  'homeClubId', 'awayClubId', 'homePlaceholder', 'awayPlaceholder', 'confirmation',
];
const COLUMN: Record<string, string> = {
  roundCode: 'round_code', roundNumber: 'round_number', roundType: 'round_type', matchDate: 'match_date',
  matchTime: 'match_time', venueId: 'venue_id', venueRaw: 'venue_raw', status: 'status', statusReason: 'status_reason',
  homeClubId: 'home_club_id', awayClubId: 'away_club_id', homePlaceholder: 'home_placeholder',
  awayPlaceholder: 'away_placeholder', confirmation: 'confirmation',
};

class DryRunRollback extends Error {
  constructor() { super('afl_api fixture settle dry-run: rolling back deliberately'); this.name = 'DryRunRollback'; }
}

/** True when a person must look: a row was held, or this run put two fixtures into one round for one club. */
export function needsAttention(outcome: AflApiFixtureSettleOutcome): boolean {
  return outcome.held.length > 0 || outcome.clashes.some((c) => c.isNew);
}

/** Text for a report: control characters and line separators are written as escapes, so a value can never forge a line. */
export const printable = (text: string): string => text
  .replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

function acquiredInFuture(acquiredAt: string | null, now: Date): boolean {
  return acquiredAt !== null && Date.parse(acquiredAt) - now.getTime() > CLOCK_SKEW_MINUTES * 60_000;
}

/** Null when the feed proves which fixtures the provider lists now; otherwise why it does not. */
export function feedNotProved(feed: AflApiFixtureFeedEvidence | undefined, now: Date): string | null {
  if (feed === undefined) return 'the caller supplied no evidence that the feed is complete';
  if (feed.gaps.length > 0) return `the feed is not proved complete (${feed.gaps.map((g) => g.reason).join(', ')})`;
  const acquired = feed.acquiredAt === null ? NaN : Date.parse(feed.acquiredAt);
  if (Number.isNaN(acquired)) return 'the snapshot has no readable acquired_at';
  const age = now.getTime() - acquired;
  if (acquiredInFuture(feed.acquiredAt, now)) return 'the snapshot has an acquired_at in the future';
  if (age > FEED_CURRENT_HOURS * 3_600_000) return `the snapshot was acquired more than ${FEED_CURRENT_HOURS} hours ago`;
  return null;
}

/** The records of a stage whose faults concern that one game only (AFLDB-ISSUE-433). */
export const isolatedRecords = (stage: AflApiFixtureStage): AflApiFixtureIsolatedRecord[] => stage.refused.flatMap((r) => r.isolated ?? []);

/** Provider text as sent, bounded and on one line, so it can go into a report. */
const asSent = (value: string): string => JSON.stringify(value.length > 80 ? `${value.slice(0, 80)}...` : value)
  .replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** The observed statuses with their counts. A plain value is its own key; any other is escaped and bounded. */
export function reportedStatusCounts(counts: Readonly<Record<string, number>>): Record<string, number> {
  const out = new Map<string, number>();
  for (const [status, n] of Object.entries(counts)) {
    const key = /^[\x20-\x7e]{1,80}$/.test(status) ? status : asSent(status);
    out.set(key, (out.get(key) ?? 0) + n);
  }
  return Object.fromEntries(out);
}

export type AflApiFixtureIsolatedCode = 'venue_unresolved' | 'venue_to_be_confirmed' | 'status_unknown' | 'record_malformed';
export type AflApiFixtureIsolatedReason = { code: AflApiFixtureIsolatedCode; detail: string };
const ISOLATED_WORDS: Readonly<Record<AflApiFixtureIsolatedCode, string>> = {
  venue_unresolved: 'unknown venue', venue_to_be_confirmed: 'venue to be confirmed', status_unknown: 'unknown status', record_malformed: 'malformed record',
};

/** Why an isolated record is held: every fault, with the value as the provider sent it and the way out. */
export const describeIsolated = (r: AflApiFixtureIsolatedRecord): AflApiFixtureIsolatedReason[] => r.faults.map((fault) => describeFault(r, fault));

function describeFault(r: AflApiFixtureIsolatedRecord, fault: AflApiFixtureIsolatedFault): AflApiFixtureIsolatedReason {
  if (fault.cause === 'malformed') {
    return { code: 'record_malformed', detail: `The provider's record of this game cannot be used: ${printable(fault.detail.slice(0, 300))} `
      + 'The hold ends when the provider corrects it.' };
  }
  if (fault.cause === 'venue_tbc') {
    return { code: 'venue_to_be_confirmed', detail: `The provider lists this game as confirmed (${asSent(r.providerStatus)}), but its venue is still `
      + `${asSent(r.venueName ?? '')} (${asSent(r.venueProviderId ?? '')}). No venue is guessed. The hold ends when the provider names the venue.` };
  }
  if (fault.cause === 'venue') {
    return { code: 'venue_unresolved', detail: `Provider venue ${asSent(r.venueProviderId ?? '')} (${asSent(r.venueName ?? '')}) is not mapped. `
      + 'Add it to data/reference/afl-api-identities.json with its venues row, release that, then settle again.' };
  }
  const status = asSent(r.providerStatus);
  if (fault.cause === 'undecided_side') {
    return { code: 'status_unknown', detail: `Provider status ${status} is acknowledged, but a side of this game is not decided, so it cannot be applied.` };
  }
  return { code: 'status_unknown', detail: Object.prototype.hasOwnProperty.call(AFL_API_FIXTURE_UNOBSERVED_TRANSITIONS, r.providerStatus)
    ? `Provider status ${status} is applied only when an operator confirms it. If the provider's own fixture says the same, settle again with --acknowledge-unobserved-status ${r.providerStatus}.`
    : `Provider status ${status} is not known and is never guessed. The hold ends when the provider lists a known status; otherwise AFLDB needs a code change to read it.` };
}

/**
 * The refusal of a feed with too many unknown values, or null. `readable` counts the other games still to be played. When there
 * is none and every held record is malformed, the feed gives nothing to settle, however few games are left.
 */
export function massUnknownValues(records: readonly AflApiFixtureIsolatedRecord[], readable: number): string | null {
  const n = records.length;
  const nothingUsable = n > 0 && readable === 0 && records.every((r) => r.faults.some((f) => f.cause === 'malformed'));
  if (!nothingUsable && (n < MASS_UNKNOWN_VALUES.atLeast || n <= (n + readable) * MASS_UNKNOWN_VALUES.share)) return null;
  const values = new Map<string, number>();
  for (const r of records) {
    for (const cause of new Set(r.faults.map((f) => f.cause))) {
      const key = cause === 'venue' || cause === 'venue_tbc' ? `venue ${asSent(r.venueProviderId ?? '')}`
        : cause === 'malformed' ? 'malformed record' : `status ${asSent(r.providerStatus)}`;
      values.set(key, (values.get(key) ?? 0) + 1);
    }
  }
  return `${n} of the ${n + readable} games still to be played have a venue, a status or a record that AFLDB cannot use `
    + `(${[...values].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, c]) => `${k}: ${c}`).join(', ')}). The provider may have changed its ids or its words. `
    + 'Map the venue, acknowledge the status if that is possible, or wait for a corrected feed, then settle again.';
}

/** What refuses the season from the snapshot alone, before any database is read. Empty when it can be settled. */
export function feedRefusals(stage: AflApiFixtureStage, feed: AflApiFixtureFeedEvidence | undefined, now: Date = new Date()): AflApiFixtureWriterRefusal[] {
  // Records refused only because two of them collide, or only for faults of their own game, are decided row by row.
  const contractRefused = stage.refused.filter((r) => r.isolated === undefined && r.refusals.some((x) => x.code !== 'feed_collision'));
  const brokenFeed = [
    ...(feed?.gaps ?? []).filter((g) => BROKEN_FEED_GAPS.has(g.reason)).map((g) => `${g.reason}: ${g.detail}`),
    ...stage.collisions.filter((c) => c.code === 'duplicate_provider_id').map((c) => `${c.code}: ${c.detail}`),
  ];
  const unknown = massUnknownValues(isolatedRecords(stage),
    stage.scheduled.length + stage.transitions.length + stage.collided.scheduled.length + stage.collided.transitions.length);
  return [
    ...(acquiredInFuture(feed?.acquiredAt ?? null, now) ? [{ providerId: null, code: 'feed_from_future' as const,
      detail: `The snapshot says it was acquired ${feed!.acquiredAt}, more than ${CLOCK_SKEW_MINUTES} minutes after now (${now.toISOString()}). `
        + 'Check the clock of the acquiring host and acquire again.' }] : []),
    ...brokenFeed.map((detail) => ({ providerId: null, code: 'feed_untrustworthy' as const, detail })),
    ...contractRefused.flatMap((r) => r.refusals.map((x) => ({
      providerId: r.providerId, code: 'stage_refused' as const, detail: `[${r.providerStatus ?? '?'}] ${x.code}: ${x.detail}`,
    }))),
    ...(unknown === null ? [] : [{ providerId: null, code: 'mass_unknown_values' as const, detail: unknown }]),
  ];
}

type Collision = 'same_pair' | 'shared_club';

/** I-1 / I-2: two scheduled rows of one round that share the pair or a club. A provider label is no club. */
function collisionOf(a: FixtureState, b: FixtureState): Collision | null {
  if (a.status !== 'scheduled' || b.status !== 'scheduled' || a.roundCode !== b.roundCode) return null;
  const clubs = [a.homeClubId, a.awayClubId].filter((c): c is number => c !== null);
  const shared = [b.homeClubId, b.awayClubId].filter((c) => c !== null && clubs.includes(c)).length;
  return shared === 0 ? null : shared === 2 ? 'same_pair' : 'shared_club';
}

/** Did this change take a place in a round the stored row did not have (new, reinstated, another round, a label resolved)? */
function tookPlace(before: FixtureState | null, after: FixtureState): boolean {
  return before === null || before.status !== 'scheduled' || before.roundCode !== after.roundCode
    || before.homeClubId !== after.homeClubId || before.awayClubId !== after.awayClubId;
}

const refOf = (row: FixtureState): string => `${row.sourceKey}:${row.sourceRecordId}`;

const pairKey = (a: number | null | undefined, b: number | null | undefined): string | null => (
  a == null || b == null ? null : a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * How many stored games are gone that no other row can have replaced. A row of the same two clubs that AFLDB first saw
 * LATER (or sees now for the first time) can be a reissue, and each such row explains one gone row. A second meeting
 * loaded in the same batch is not later, so it explains nothing. A replacement that is gone too still explains the row
 * it replaced, so a game reissued twice and then lost counts once. A gone row without two clubs is always counted.
 */
export function unexplainedGone(
  gone: readonly { homeClubId: number | null; awayClubId: number | null; createdAt: number }[],
  rows: readonly { homeClubId: number | null | undefined; awayClubId: number | null | undefined; createdAt: number }[],
): number {
  const used = new Map<string, number>();
  let unexplained = 0;
  // Newest first: the rows that can explain a newer row can also explain every older one.
  for (const row of [...gone].sort((a, b) => b.createdAt - a.createdAt)) {
    const key = pairKey(row.homeClubId, row.awayClubId);
    const later = key === null ? 0
      : rows.filter((r) => pairKey(r.homeClubId, r.awayClubId) === key && r.createdAt > row.createdAt).length;
    const taken = key === null ? 0 : used.get(key) ?? 0;
    if (key !== null && later > taken) used.set(key, taken + 1); else unexplained += 1;
  }
  return unexplained;
}

async function loadSeasonFixtures(tx: SqlExecutor, season: number): Promise<FixtureState[]> {
  return tx.query<FixtureState>(
    `SELECT f.id::int AS "id", s.key AS "sourceKey", f.source_record_id AS "sourceRecordId",
            f.round_code AS "roundCode", f.round_number::int AS "roundNumber", f.round_type::text AS "roundType",
            f.match_date::text AS "matchDate", f.match_time AS "matchTime", f.venue_id::int AS "venueId",
            f.venue_raw AS "venueRaw", f.home_club_id::int AS "homeClubId", f.away_club_id::int AS "awayClubId",
            f.home_placeholder AS "homePlaceholder", f.away_placeholder AS "awayPlaceholder",
            f.confirmation AS "confirmation", f.status AS "status", f.status_reason AS "statusReason",
            extract(epoch FROM f.created_at)::float8 AS "createdAt"
       FROM fixtures f JOIN sources s ON s.id = f.source_id
      WHERE f.season = $1::smallint
      ORDER BY f.id`,
    [season],
  );
}

function differences(before: FixtureState, after: FixtureState): Record<string, readonly [unknown, unknown]> {
  const changes: Record<string, readonly [unknown, unknown]> = {};
  for (const key of WRITABLE) if (before[key] !== after[key]) changes[COLUMN[key]] = [before[key], after[key]];
  return changes;
}

/**
 * The `status_reason` the writer stores for a provider transition (exported for the AFLDB-ISSUE-411 public-reason tests).
 *
 * AFLDB-ISSUE-411 D-411-5 (owner, 24 Dec 2026, "explicit postponed fixture handling"): a POSTPONED transition keeps
 * status `scheduled` with its date and time cleared (097 D-5: NULL is TBC) and now ALSO stores the `postponed:` marker,
 * so the public reader can say "Postponed" instead of a bare "Date TBC". `fixtures_status_reason_ck` allows a reason
 * on a scheduled row; no migration. The text is an administrative record: the public reader selects only a boolean.
 */
export function transitionReason(transition: AflApiFixtureTransition): string {
  if (transition.kind === 'postponed') return `${POSTPONED_MARKER} AFL API status ${transition.providerStatus} (provider match ${transition.providerId})`;
  if (transition.kind === 'abandoned') return `abandoned: AFL API status ${transition.providerStatus} (provider match ${transition.providerId})`;
  return `AFL API status ${transition.providerStatus} (provider match ${transition.providerId})`;
}

/** The marker prefixes a provider-owned SCHEDULED row may carry in `status_reason` (AFLDB-ISSUE-411 D-411-5). */
export const POSTPONED_MARKER = 'postponed:';
export const RESCHEDULED_MARKER = 'rescheduled:';

function hasMarker(reason: string | null, marker: string): boolean {
  return reason !== null && reason.trimStart().toLowerCase().startsWith(marker);
}

/** Why the writer holds a re-observed scheduled fixture as rescheduled; null when nothing evidences a move. */
export type AflApiRescheduleEvidence = 'provider_label' | 'start_changed' | 'redated_after_postponement';

/**
 * The reschedule evidence for one scheduled observation of an already held row (AFLDB-ISSUE-411 D-411-5: "the latest
 * confirmed date and time, preserving a rescheduled indicator where supported by evidence"). Evidence is only:
 *   - the provider's own label (`metadata.prematch_label` "Rescheduled Match", the projection's `providerRescheduled`);
 *   - a CONFIRMED start this writer already held that the provider now states differently: a different date, or a
 *     different time where both times are known (a time arriving for a date that had none is a confirmation, not a move);
 *   - a postponed row (`postponed:` marker) the provider dates again.
 * Never inferred from a missing date, time, venue or participant, and never from a first observation alone except
 * through the provider's own label. An unconfirmed observation (no proven start) never carries the indicator.
 */
export function rescheduleEvidence(
  own: Pick<FixtureState, 'status' | 'statusReason' | 'matchDate' | 'matchTime' | 'confirmation'> | null,
  observed: Pick<AflApiFixtureProjection, 'providerRescheduled' | 'matchDate' | 'matchTime' | 'confirmation'>,
): AflApiRescheduleEvidence | null {
  if (observed.confirmation !== 'confirmed' || observed.matchDate === null) return null;
  if (observed.providerRescheduled) return 'provider_label';
  if (own === null) return null;
  if (own.status === 'scheduled' && hasMarker(own.statusReason, POSTPONED_MARKER)) return 'redated_after_postponement';
  if (own.confirmation === 'confirmed' && own.matchDate !== null) {
    if (own.matchDate !== observed.matchDate) return 'start_changed';
    if (own.matchTime !== null && observed.matchTime !== null && own.matchTime !== observed.matchTime) return 'start_changed';
  }
  return null;
}

const RESCHEDULE_WORDS: Record<AflApiRescheduleEvidence, string> = {
  provider_label: 'AFL API label "Rescheduled Match"',
  start_changed: 'AFL API start changed',
  redated_after_postponement: 'AFL API dated again after postponement',
};

/**
 * The `status_reason` of a scheduled observation: the `rescheduled:` marker when this observation evidences a move,
 * the row's existing `rescheduled:` marker when it still has a confirmed date (the indicator is preserved, so a
 * replay changes nothing), else NULL (which also clears a `postponed:` marker once the fixture is dated again).
 */
export function scheduledStatusReason(
  own: Pick<FixtureState, 'status' | 'statusReason' | 'matchDate' | 'matchTime' | 'confirmation'> | null,
  observed: Pick<AflApiFixtureProjection, 'providerRescheduled' | 'matchDate' | 'matchTime' | 'confirmation'>,
  providerId: string,
): string | null {
  const evidence = rescheduleEvidence(own, observed);
  if (evidence !== null) return `${RESCHEDULED_MARKER} ${RESCHEDULE_WORDS[evidence]} (provider match ${providerId})`;
  if (own !== null && own.status === 'scheduled' && hasMarker(own.statusReason, RESCHEDULED_MARKER)
      && observed.confirmation === 'confirmed' && observed.matchDate !== null) {
    return own.statusReason;
  }
  return null;
}

/**
 * Resolves, reconciles and (unless refused or unchanged) promotes one stage in one transaction.
 * `mode: 'dry-run'` executes every write against real constraints and privileges, then rolls back.
 */
export async function settleAflApiFixtureStage(
  db: TransactionalSqlExecutor,
  input: {
    stage: AflApiFixtureStage;
    mode: 'apply' | 'dry-run';
    provenance: AflApiFixtureProvenance;
    /** Evidence about the feed itself (AFLDB-ISSUE-433). Omitted: nothing counts as "no longer listed". */
    feed?: AflApiFixtureFeedEvidence;
    acknowledge?: AflApiFixtureAcknowledgements;
    now?: Date;
    mintFixtureKey?: () => string;
  },
): Promise<AflApiFixtureSettleOutcome> {
  const { stage } = input;
  const now = input.now ?? new Date();
  const offline = feedRefusals(stage, input.feed, now);
  if (offline.length > 0) {
    return {
      status: 'refused', refusals: offline, actions: [], unmentionedOwnedRows: [], possiblyReidentified: [], held: [], clashes: [], batchId: null,
    };
  }
  const mint = input.mintFixtureKey ?? randomUUID;
  const unproved = feedNotProved(input.feed, now);
  const acquiredMs = Date.parse(input.feed?.acquiredAt ?? '');
  const acquiredAt = Number.isNaN(acquiredMs) ? null : new Date(acquiredMs).toISOString();
  const listedScheduled = [...stage.scheduled, ...stage.collided.scheduled];
  const observedTransitions = [...stage.transitions, ...stage.collided.transitions];
  // Mutated in place: a binding reassigned inside the opaque transaction closure would be narrowed to
  // `null` at the read below (the same shape settle-afl-api-fixtures.ts uses for its counters).
  const box: { outcome: AflApiFixtureSettleOutcome | null } = { outcome: null };

  try {
    await db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock($1::int, $2::int)', [FIXTURE_SEASON_LOCK_NAMESPACE, stage.season]);
      const [source] = await tx.query<{ id: number }>('SELECT id::int AS id FROM sources WHERE key = $1', [AFL_API_FIXTURE_SOURCE_KEY]);
      if (!source) throw new Error(`sources.key = '${AFL_API_FIXTURE_SOURCE_KEY}' has no row (expected from migration 077).`);

      const refusals: AflApiFixtureWriterRefusal[] = [];
      const holds = new Map<string, { code: AflApiFixtureWriterRefusalCode; detail: string }[]>();
      /** Season-wide codes refuse the run; every other code holds its own row. */
      const refuse = (providerId: string | null, code: AflApiFixtureWriterRefusalCode, reason: string) => {
        // A reason can quote the provider. It goes into the batch as JSON, where PostgreSQL refuses a NUL.
        const detail = printable(reason);
        if (providerId === null || SEASON_WIDE.has(code)) refusals.push({ providerId, code, detail });
        else holds.set(providerId, [...(holds.get(providerId) ?? []), { code, detail }]);
      };

      // The review state recorded last, and the newest snapshot this season has settled (AFLDB-ISSUE-433).
      const [recorded] = await tx.query<{ review: { held: unknown; clashes: unknown } | null; newest: string | null }>(
        `WITH r AS (SELECT id, validation_result->'fixtureReview' AS review FROM import_batches
                     WHERE source_id = $1 AND target_table = 'fixtures' AND status = 'completed'
                       AND validation_result->'fixtureReview'->>'season' = $2::text)
         SELECT (SELECT review FROM r ORDER BY id DESC LIMIT 1) AS review, (SELECT max(review->>'acquiredAt') FROM r) AS newest`,
        [source.id, String(stage.season)],
      );
      if (acquiredAt !== null && recorded.newest !== null && acquiredAt < recorded.newest) {
        refuse(null, 'feed_superseded',
          `This snapshot was acquired ${acquiredAt}; season ${stage.season} has already settled one acquired ${recorded.newest}.`);
      }

      // ---- 1. identity resolution (map-only; a miss refuses, nothing is created) ----
      const hists = [...new Set([
        ...[...listedScheduled, ...observedTransitions, ...isolatedRecords(stage)].flatMap((r) => [r.homeClubHist, r.awayClubHist]),
        ...stage.completedOrDeferredClubs.flatMap((c) => [c.homeClubHist, c.awayClubHist]),
      ].filter((h): h is string => h !== null))];
      const clubRows = hists.length === 0 ? [] : await tx.query<{ hist: string; id: number }>(
        'SELECT legacy_club_hist AS hist, id::int AS id FROM clubs WHERE legacy_club_hist = ANY($1::text[])', [hists],
      );
      const clubByHist = new Map(clubRows.map((row) => [row.hist, row.id]));
      const legacyNames = [...new Set(listedScheduled.map((p) => p.venueLegacyName).filter((n): n is string => n !== null))];
      const venueRows = legacyNames.length === 0 ? [] : await tx.query<{ legacyName: string; id: number; canonicalName: string }>(
        `SELECT legacy_name AS "legacyName", id::int AS id, canonical_name AS "canonicalName"
           FROM venues WHERE legacy_name = ANY($1::text[])`, [legacyNames],
      );
      const venueByLegacy = new Map(venueRows.map((row) => [row.legacyName, row]));
      const hasVenue = (p: AflApiFixtureProjection): boolean => p.venueIsPlaceholder || venueByLegacy.has(p.venueLegacyName ?? '');
      const observedScheduled = listedScheduled.filter(hasVenue);
      /** Games held for their own record, a mapped venue that this database does not hold included. */
      const isolated: { record: AflApiFixtureIsolatedRecord; reasons: readonly AflApiFixtureIsolatedReason[] }[] = [
        ...isolatedRecords(stage).map((record) => ({ record, reasons: describeIsolated(record) })),
        ...listedScheduled.filter((p) => !hasVenue(p)).map((p) => ({
          record: { ...p, providerId: p.identity.sourceRecordId, faults: [{ cause: 'venue' as const }], venueName: p.venueLegacyName },
          reasons: [{
            code: 'venue_unresolved' as const,
            detail: `venues.legacy_name has no row for ${asSent(p.venueLegacyName ?? '')} (provider venue ${asSent(p.venueProviderId)}). Add the venue to this database, then settle again.`,
          }],
        })),
      ];
      const isolatedById = new Map(isolated.map((x) => [x.record.providerId, x]));
      const massUnknown = massUnknownValues(isolated.map((x) => x.record), observedScheduled.length + observedTransitions.length);
      if (massUnknown !== null) refuse(null, 'mass_unknown_values', massUnknown);

      // A side that is a provider label (hist null) resolves to a NULL club id by contract; a real side that misses refuses.
      const clubsOf = (providerId: string, homeHist: string | null, awayHist: string | null): [number | null, number | null] | null => {
        const home = homeHist === null ? null : clubByHist.get(homeHist);
        const away = awayHist === null ? null : clubByHist.get(awayHist);
        if (home === undefined) refuse(providerId, 'club_unresolved', `clubs.legacy_club_hist has no row for '${homeHist}' (home).`);
        if (away === undefined) refuse(providerId, 'club_unresolved', `clubs.legacy_club_hist has no row for '${awayHist}' (away).`);
        return home === undefined || away === undefined ? null : [home, away];
      };

      // ---- 2. reconciliation against the season as it will stand after this run ----
      const existing = await loadSeasonFixtures(tx, stage.season);
      const owned = new Map(existing.filter((r) => r.sourceKey === AFL_API_FIXTURE_SOURCE_KEY).map((r) => [r.sourceRecordId, r]));
      const final = new Map<FixtureState, FixtureState>(existing.map((r) => [r, r]));
      const planned: { providerId: string; kind: AflApiFixtureActionKind; before: FixtureState | null; after: FixtureState }[] = [];
      let actions: AflApiFixtureAction[] = [];
      // Everything this feed lists, whatever its status: a listed fixture is never "gone".
      const mentioned = new Set([
        ...observedScheduled.map((p) => p.identity.sourceRecordId), ...observedTransitions.map((t) => t.providerId),
        ...stage.completed, ...stage.deferred.map((d) => d.providerId).filter((id): id is string => id !== null),
        ...isolatedById.keys(),
      ]);
      const isListed = (row: FixtureState) => row.sourceKey === AFL_API_FIXTURE_SOURCE_KEY && mentioned.has(row.sourceRecordId);

      const plan = (providerId: string, kind: AflApiFixtureActionKind, before: FixtureState | null, after: FixtureState) => {
        if (before !== null) {
          final.set(before, after);
          const changes = differences(before, after);
          if (Object.keys(changes).length === 0) { actions.push({ providerId, kind: 'unchanged', changes }); return; }
          planned.push({ providerId, kind, before, after });
          actions.push({ providerId, kind, changes });
        } else {
          final.set(after, after);
          planned.push({ providerId, kind, before: null, after });
          actions.push({ providerId, kind, changes: {} });
        }
      };

      const feedPrefix = input.provenance.manifestSha256.slice(0, FEED_PREFIX_LENGTH);
      /**
       * Why this run may not accept reversed sides for `providerId`, or null when it may: this exact feed, proved complete
       * and current, names the two stored clubs of a live AFL API fixture on exactly the other sides, and no result could be
       * that game. Judged under the season lock, before anything is planned.
       */
      const reversalRefusal = async ({ providerId, feed }: { providerId: string; feed: string }): Promise<string | null> => {
        if (feed !== feedPrefix) return `it names feed ${feed}; this feed is ${feedPrefix}.`;
        if (unproved !== null) return `this feed does not prove what the provider lists now: ${unproved}. Acquire a fresh snapshot.`;
        const own = owned.get(providerId);
        if (own === undefined) return `season ${stage.season} has no AFL API fixture with this id.`;
        if (isolatedById.has(providerId)) return 'this feed lists the game with a venue or a status that AFLDB does not know, or a record that it cannot use, so its fixture stays as stored.';
        const p = observedScheduled.find((x) => x.identity.sourceRecordId === providerId);
        const observed = p ?? observedTransitions.find((x) => x.providerId === providerId);
        if (observed === undefined) {
          return mentioned.has(providerId) ? 'this feed lists the game as under way or played, so its fixture stays as stored.' : 'this feed does not list it.';
        }
        if (own.status === 'void') return 'its stored fixture is void.';
        const home = clubByHist.get(observed.homeClubHist ?? '');
        const away = clubByHist.get(observed.awayClubHist ?? '');
        if (own.homeClubId === null || own.awayClubId === null || home === undefined || away === undefined) return 'a side is not decided, so the clubs are not reversed.';
        if (own.homeClubId === home && own.awayClubId === away) return 'its stored fixture already has the home and away clubs of this feed. Nothing to accept.';
        if (own.homeClubId !== away || own.awayClubId !== home) return 'this feed names another club, not the same two clubs reversed.';
        if (own.confirmation === 'confirmed' && p?.confirmation === 'unconfirmed') return 'this feed lists it as unconfirmed, and a confirmed fixture never goes back.';
        const [played] = await tx.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM matches
            WHERE (source_id = $2 AND source_record_id = $3)
               OR (season = $1::smallint AND (round_code = ANY($4::text[]) OR match_date = ANY($7::date[]))
                   AND ((home_club_id = $5 AND away_club_id = $6) OR (home_club_id = $6 AND away_club_id = $5)))`,
          [stage.season, source.id, providerId, [own.roundCode, p?.round.roundCode ?? own.roundCode], home, away,
            [own.matchDate, p?.matchDate ?? null].filter((d) => d !== null)],
        );
        return played.n > 0 ? 'AFLDB holds a result that is or could be this game, so its fixture stays as stored.' : null;
      };
      const wanted = input.acknowledge?.reversedSides;
      const notAccepted = wanted === undefined ? null : await reversalRefusal(wanted);
      if (wanted !== undefined && notAccepted !== null) {
        refuse(null, 'reversed_sides_not_accepted', `${ACCEPT_REVERSED_SIDES_FLAG} ${wanted.providerId}: ${notAccepted}`);
      }
      const accepted = wanted !== undefined && notAccepted === null ? wanted.providerId : null;

      /** The ids whose stored clubs are no longer all named: another game, not the same one with its sides reversed. */
      const otherClubs: string[] = [];
      /** A held club is never rewritten, so a row whose sides or clubs changed is held as stored. */
      const holdClubChange = (id: string, status: string, own: FixtureState, clubs: readonly [number | null, number | null]): void => {
        const different = [own.homeClubId, own.awayClubId].some((c) => c !== null && !clubs.includes(c));
        if (different) otherClubs.push(id);
        const reversed = own.status !== 'void' && !isolatedById.has(id) && own.homeClubId !== null && own.awayClubId !== null && own.homeClubId === clubs[1] && own.awayClubId === clubs[0];
        refuse(id, 'club_identity_changed', `The provider (${status}) ${different ? 'now names other clubs for this id'
          : 'now names the clubs on other sides'}; the stored home and away clubs are never rewritten, so nothing of this row is updated.`
          + (reversed ? ` If the provider's own fixture confirms the swap, settle a fresh snapshot with ${ACCEPT_REVERSED_SIDES_FLAG} ${id}:<feed>, for this one game. `
            + (unproved === null ? `For this snapshot: ${ACCEPT_REVERSED_SIDES_FLAG} ${id}:${feedPrefix}.` : 'This snapshot cannot be used for that.') : ''));
      };

      /** The game as this feed places it. It is never written: it only keeps its place in the round against other arrivals. */
      const placeOf = ({ record: r }: { record: AflApiFixtureIsolatedRecord }): FixtureState => ({
        id: null, sourceKey: AFL_API_FIXTURE_SOURCE_KEY, sourceRecordId: r.providerId,
        roundCode: r.round.roundCode, roundNumber: r.round.roundNumber, roundType: r.round.roundType,
        matchDate: r.matchDate, matchTime: null, venueId: null, venueRaw: null,
        homeClubId: clubByHist.get(r.homeClubHist ?? '') ?? null, awayClubId: clubByHist.get(r.awayClubHist ?? '') ?? null,
        homePlaceholder: r.homePlaceholderLabel, awayPlaceholder: r.awayPlaceholderLabel,
        confirmation: 'unconfirmed', status: 'scheduled', statusReason: null,
      });

      function holdIsolated({ record: r, reasons }: (typeof isolated)[number]): void {
        const clubs = clubsOf(r.providerId, r.homeClubHist, r.awayClubHist);
        if (clubs === null) return;
        for (const { code, detail } of reasons) refuse(r.providerId, code, detail);
        // The clubs were read, so they still count as evidence that ids were renumbered. A label is no other club.
        const own = owned.get(r.providerId);
        if (own !== undefined && !clubs.includes(null)
            && [[own.homeClubId, clubs[0]], [own.awayClubId, clubs[1]]].some(([held, seen]) => held !== null && held !== seen)) {
          holdClubChange(r.providerId, r.providerStatus, own, clubs);
        }
      }

      function planScheduled(p: AflApiFixtureProjection): void {
        const id = p.identity.sourceRecordId;
        const clubs = clubsOf(id, p.homeClubHist, p.awayClubHist);
        // A declared placeholder venue is an unresolved venue (NULL id and NULL name), never a venue row.
        const venue = p.venueIsPlaceholder ? null : venueByLegacy.get(p.venueLegacyName ?? '')!;
        if (clubs === null) return;
        const own = owned.get(id) ?? null;
        // Participants are immutable once confirmed. An UNCONFIRMED provider row may resolve its labels to clubs (or have
        // them re-labelled) when the provider confirms the fixture; a confirmed row never changes clubs and never regresses.
        if (own !== null && own.confirmation === 'confirmed' && p.confirmation === 'unconfirmed') {
          refuse(id, 'confirmation_regressed',
            `Provider match ${id} is held as confirmed but is now observed with status ${p.providerStatus} (unconfirmed). Never regressed automatically.`);
          return;
        }
        // A side that already holds a club never changes to another club or back to a label, confirmed or not; only a side
        // still holding a label (club NULL) may be resolved to a club.
        const sideChanged = (held: number | null, observed: number | null): boolean => held !== null && held !== observed;
        if (own !== null && id !== accepted && (sideChanged(own.homeClubId, clubs[0]) || sideChanged(own.awayClubId, clubs[1]))) {
          holdClubChange(id, p.providerStatus, own, clubs);
          return;
        }
        if (own !== null && own.status === 'void') {
          refuse(id, 'void_row_reobserved', `Provider match ${id} is held as void; a provider row is never voided by the writer.`);
          return;
        }
        const after: FixtureState = {
          id: own?.id ?? null, sourceKey: AFL_API_FIXTURE_SOURCE_KEY, sourceRecordId: id,
          roundCode: p.round.roundCode, roundNumber: p.round.roundNumber, roundType: p.round.roundType,
          matchDate: p.matchDate, matchTime: p.matchTime, venueId: venue === null ? null : venue.id,
          venueRaw: venue === null ? null : venue.canonicalName,
          homeClubId: clubs[0], awayClubId: clubs[1], homePlaceholder: p.homePlaceholderLabel, awayPlaceholder: p.awayPlaceholderLabel,
          confirmation: p.confirmation, status: 'scheduled', statusReason: scheduledStatusReason(own, p, id),
        };
        const kind: AflApiFixtureActionKind = own === null ? 'created'
          : own.status === 'cancelled' ? 'reinstated'
            : own.confirmation === 'unconfirmed' && p.confirmation === 'confirmed' ? 'confirmed'
              : id === accepted ? 'sides_reversed' : 'rescheduled';
        plan(id, kind, own, after);
      }

      function planTransition(t: AflApiFixtureTransition): void {
        const own = owned.get(t.providerId) ?? null;
        if (own === null) {
          refuse(t.providerId, 'lifecycle_target_missing',
            `${t.providerStatus} names provider match ${t.providerId}, which has no AFL API fixture; a transition never creates one.`);
          return;
        }
        const clubs = clubsOf(t.providerId, t.homeClubHist, t.awayClubHist);
        if (clubs === null) return;
        if (t.providerId !== accepted && (own.homeClubId !== clubs[0] || own.awayClubId !== clubs[1])) {
          holdClubChange(t.providerId, t.providerStatus, own, clubs);
          return;
        }
        if (own.status === 'void') {
          refuse(t.providerId, 'void_row_reobserved', `Provider match ${t.providerId} is held as void.`);
          return;
        }
        const sides = { homeClubId: clubs[0], awayClubId: clubs[1] };
        const after: FixtureState = t.kind === 'postponed'
          ? { ...own, ...sides, matchDate: null, matchTime: null, status: 'scheduled', statusReason: transitionReason(t) }
          : { ...own, ...sides, status: 'cancelled', statusReason: transitionReason(t) };
        plan(t.providerId, t.kind, own, after);
      }

      for (const x of isolated) holdIsolated(x);
      for (const p of observedScheduled) planScheduled(p);
      for (const t of observedTransitions) planTransition(t);
      for (const id of stage.completed) {
        const own = owned.get(id);
        if (own === undefined) continue;
        // A fixture still unconfirmed (possibly holding label participants) must not be left behind by a result: the game
        // was played with clubs this writer never resolved. Fail closed so it is reviewed, never silently retained.
        if (own.confirmation === 'unconfirmed') {
          refuse(id, 'completed_unconfirmed_fixture',
            `Provider match ${id} is CONCLUDED but its fixture is still unconfirmed (${own.homeClubId === null || own.awayClubId === null ? 'label participant' : 'real clubs'}); resolve the fixture before the result is retained.`);
          continue;
        }
        actions.push({ providerId: id, kind: 'completed_retained', changes: {} });
      }

      /** Holds the planned rows that now carry a hold: the stored row (if any) stands exactly as it is. */
      const dropHeld = (): void => {
        for (let i = planned.length - 1; i >= 0; i -= 1) {
          const row = planned[i];
          if (!holds.has(row.providerId)) continue;
          if (row.before === null) final.delete(row.after); else final.set(row.before, row.before);
          planned.splice(i, 1);
        }
      };

      // One game listed under two ids (same clubs and date). The stored id keeps its place; an id that would arrive on
      // that date is held. A listing the provider has cancelled or abandoned is no second game, and neither is an id whose
      // stored row stays void or cancelled after this run: it shows no game, so it must not keep the real one out.
      const calledOff = new Set(observedTransitions.filter((t) => t.kind !== 'postponed').map((t) => t.providerId));
      const underway = new Set([...stage.completed, ...stage.deferred.map((d) => d.providerId)]);
      const staysOff = (id: string): boolean => {
        const own = owned.get(id);
        return own !== undefined && !underway.has(id) && final.get(own)!.status !== 'scheduled';
      };
      // When a cancelled stored id returns together with a new id for its game, the stored one is reinstated and the new
      // one held. Holding both would leave the game on no page.
      const isReinstated = (row: { before: FixtureState | null }): boolean => row.before?.status === 'cancelled';
      for (const collision of stage.collisions) {
        const live = collision.providerIds.filter((id) => !calledOff.has(id) && !staysOff(id));
        if (live.length < 2) continue;
        const standing = live.some((id) => underway.has(id) || owned.get(id)?.status === 'scheduled');
        const returning = planned.filter((row) => live.includes(row.providerId) && isReinstated(row));
        for (const row of planned) {
          if (!live.includes(row.providerId) || row.after.status !== 'scheduled') continue;
          if (!standing && returning.length === 1 && returning[0] === row) continue;
          if (tookPlace(row.before, row.after) || row.before?.matchDate !== row.after.matchDate) {
            // A postponed row only loses its date: it arrives nowhere.
            if (row.kind !== 'postponed') refuse(row.providerId, 'feed_collision', `${collision.code}: ${collision.detail}`);
          }
        }
      }

      // I-3: a row that newly names both clubs of a game already recorded as a result.
      for (const row of planned) {
        if ((row.before === null || row.before.homeClubId === null || row.before.awayClubId === null)
            && row.after.homeClubId !== null && row.after.awayClubId !== null) {
          const [played] = await tx.query<{ n: number }>(
            `SELECT count(*)::int AS n FROM matches
              WHERE season = $1::smallint AND round_code = $2
                AND ((home_club_id = $3 AND away_club_id = $4) OR (home_club_id = $4 AND away_club_id = $3))`,
            [stage.season, row.after.roundCode, row.after.homeClubId, row.after.awayClubId],
          );
          if (played.n > 0) refuse(row.providerId, 'already_played', `Round ${row.after.roundCode} already holds this game as a result.`);
        }
      }
      dropHeld();

      // I-1 / I-2 (source-agnostic, D-229-4) over the season as it will stand. Only a row that TAKES a place in a round is
      // held for a collision, and never when the other row is an AFL API row proved gone from the feed. Holding a row puts
      // its stored fixture back, which can collide with another arrival, so the check repeats until a pass holds nothing.
      // Each pass judges every row against the same state, so the result does not depend on row order; it ends because
      // every pass holds at least one more planned row.
      // An isolated game keeps the place this feed gives it, unless its stored row holds that place already or shows no game.
      const elsewhere = isolated.map(placeOf).filter((place) => {
        const own = owned.get(place.sourceRecordId);
        return own === undefined || (own.status === 'scheduled'
          && !(own.roundCode === place.roundCode && own.homeClubId === place.homeClubId && own.awayClubId === place.awayClubId));
      });
      const describeCollision = (row: FixtureState, other: FixtureState, kind: Collision): string => {
        if (elsewhere.includes(other)) {
          return `This feed also puts ${refOf(other)} in round ${row.roundCode} with ${kind === 'same_pair' ? 'the same clubs' : 'one of these clubs'}, and that game is held back: ${
            [...new Set(isolatedById.get(other.sourceRecordId)!.reasons.map((x) => ISOLATED_WORDS[x.code]))].join(', ')}.`;
        }
        const why = other.sourceKey !== AFL_API_FIXTURE_SOURCE_KEY ? 'that fixture is not an AFL API row'
          : isListed(other) ? 'the feed still lists it' : unproved ?? 'it is stored';
        return kind === 'same_pair'
          ? `Round ${row.roundCode} already holds this pair as ${refOf(other)}; never merged (${why}).`
          : `A club of provider match ${row.sourceRecordId} already has ${refOf(other)} in round ${row.roundCode} (${why}).`;
      };
      for (;;) {
        const before = holds.size;
        const states = [...final.values(), ...elsewhere];
        const arriving = new Set([
          ...planned.filter((row) => row.before === null).map((row) => row.after), ...elsewhere.filter((place) => !owned.has(place.sourceRecordId)),
        ]);
        for (const row of planned) {
          if (!tookPlace(row.before, row.after)) continue;
          for (const other of states) {
            if (other === row.after) continue;
            const kind = collisionOf(row.after, other);
            if (kind === null) continue;
            const provider = other.sourceKey === AFL_API_FIXTURE_SOURCE_KEY;
            if (provider && !isListed(other) && unproved === null) continue;
            // The returning stored row wins; the new row is held by this same rule, seen from its side.
            if (kind === 'same_pair' && isReinstated(row) && arriving.has(other)) continue;
            refuse(row.providerId,
              kind === 'shared_club' ? 'club_already_scheduled' : provider ? 'fixture_identity_collision' : 'foreign_owned_collision',
              describeCollision(row.after, other, kind));
          }
        }
        if (holds.size === before) break;
        dropHeld();
      }
      actions = actions.filter((a) => !holds.has(a.providerId));

      const unmentionedOwnedRows = [...owned.keys()].filter((id) => !mentioned.has(id)).sort();
      const possiblyReidentified = unmentionedOwnedRows.flatMap((id) => {
        const row = owned.get(id)!;
        if (row.status !== 'scheduled' || row.roundType !== 'home_and_away' || row.homeClubId === null || row.awayClubId === null) return [];
        const nowHeldAs = [...final.values()]
          .filter((o) => o.sourceKey === AFL_API_FIXTURE_SOURCE_KEY && mentioned.has(o.sourceRecordId) && o.roundType === 'home_and_away'
            && o.homeClubId === row.homeClubId && o.awayClubId === row.awayClubId)
          .map((o) => o.sourceRecordId).sort();
        return nowHeldAs.length === 0 ? [] : [{ providerId: id, nowHeldAs }];
      });
      actions.sort((a, b) => a.providerId.localeCompare(b.providerId));

      // Mass faults. A stored game counts as gone only when nothing in the feed can be its reissue.
      const storedLive = [...owned.values()].filter((r) => r.status === 'scheduled').map((r) => ({ ...r, createdAt: r.createdAt! }));
      const goneRows = storedLive.filter((r) => !mentioned.has(r.sourceRecordId));
      const gone = unexplainedGone(goneRows, [
        ...[...owned.values()].map((r) => ({ ...r, createdAt: r.createdAt! })),
        ...[...observedScheduled.map((p) => ({ id: p.identity.sourceRecordId, homeClubHist: p.homeClubHist, awayClubHist: p.awayClubHist })),
          ...[...observedTransitions, ...stage.completedOrDeferredClubs, ...isolated.map((x) => x.record)].map((c) => ({ id: c.providerId, homeClubHist: c.homeClubHist, awayClubHist: c.awayClubHist }))]
          .filter((r) => !owned.has(r.id))
          .map((r) => ({ homeClubId: clubByHist.get(r.homeClubHist ?? ''), awayClubId: clubByHist.get(r.awayClubHist ?? ''), createdAt: Infinity })),
      ]);
      const games = storedLive.length - (goneRows.length - gone);
      /** One `mass_` rule: refuse, unless this run acknowledges exactly this number for exactly this feed. */
      const massRule = (
        code: 'mass_disappearance' | 'mass_club_change', flag: string, applies: boolean, count: number,
        ack: AflApiFixtureAcknowledgement | undefined, detail: string,
      ): void => {
        if (ack !== undefined && !(applies && ack.count === count && ack.feed === feedPrefix)) {
          refuse(null, 'acknowledgement_mismatch', `${flag} names ${ack.count} for feed ${ack.feed}; this feed is ${feedPrefix} and `
            + (applies ? `the number is ${count}.` : `needs no such acknowledgement (the number is ${count}).`));
        } else if (applies && ack === undefined) {
          refuse(null, code, `${detail} Acquire a fresh snapshot first. If that says the same and the provider's own fixture `
            + `confirms it, settle that snapshot with ${flag} <number>:<feed>. For this one: ${flag} ${count}:${feedPrefix}. The stored rows stay.`);
        }
      };
      massRule('mass_disappearance', '--acknowledge-mass-disappearance',
        gone >= MASS_DISAPPEARANCE.atLeast && gone > games * MASS_DISAPPEARANCE.share, gone, input.acknowledge?.massDisappearance,
        `${gone} of ${games} stored scheduled AFL API games are not in this feed, under their own id or another.`);
      massRule('mass_club_change', '--acknowledge-mass-club-change',
        otherClubs.length >= MASS_CLUB_CHANGE, otherClubs.length, input.acknowledge?.massClubChange,
        `${otherClubs.length} provider ids now name other clubs than their stored fixtures (${[...otherClubs].sort().join(', ')}); ids may have been renumbered.`);
      if (refusals.length > 0) {
        box.outcome = { status: 'refused', refusals, actions: [], unmentionedOwnedRows, possiblyReidentified, held: [], clashes: [], batchId: null };
        return;
      }

      // ---- the review state: every held row and every standing clash, on every run ----
      const clubName = new Map((await tx.query<{ id: number; name: string }>(
        'SELECT id::int AS id, name FROM clubs WHERE id = ANY($1::int[])',
        [[...new Set([...clubByHist.values(), ...existing.flatMap((r) => [r.homeClubId, r.awayClubId])].filter((id): id is number => id !== null))]],
      )).map((c) => [c.id, c.name]));
      const describeRow = (r: Pick<FixtureState, 'roundCode' | 'matchDate' | 'homeClubId' | 'awayClubId' | 'homePlaceholder' | 'awayPlaceholder'>): string => (
        `Round ${r.roundCode}, ${clubName.get(r.homeClubId ?? -1) ?? r.homePlaceholder ?? 'undecided'} v `
        + `${clubName.get(r.awayClubId ?? -1) ?? r.awayPlaceholder ?? 'undecided'} (${r.matchDate ?? 'date not known'})`);
      const observedById = new Map(observedScheduled.map((p) => [p.identity.sourceRecordId, p]));
      /** Another unknown value on the same game is news, for example a postponement that became a cancellation. */
      const reasonKey = (id: string, x: { code: AflApiFixtureWriterRefusalCode; detail: string }): string => (
        `${id} ${x.code}${isolatedById.get(id)?.reasons.some((own) => own.code === x.code) ? ` ${x.detail}` : ''}`);
      const heldBefore = new Set(((recorded.review?.held ?? []) as AflApiFixtureHeldRow[])
        .flatMap((h) => h.reasons.map((x) => reasonKey(h.providerId, x))));
      const held: AflApiFixtureHeldRow[] = [...holds].map(([providerId, reasons]) => {
        const p = observedById.get(providerId);
        const own = owned.get(providerId);
        const unknown = isolatedById.get(providerId);
        return {
          providerId, reasons, stored: own !== undefined, isNew: reasons.some((x) => !heldBefore.has(reasonKey(providerId, x))),
          // The fixture as the provider states it, else as stored.
          fixture: p !== undefined ? describeRow({
            roundCode: p.round.roundCode, matchDate: p.matchDate, homePlaceholder: p.homePlaceholderLabel, awayPlaceholder: p.awayPlaceholderLabel,
            homeClubId: clubByHist.get(p.homeClubHist ?? '') ?? null, awayClubId: clubByHist.get(p.awayClubHist ?? '') ?? null,
          }) : unknown !== undefined ? describeRow(placeOf(unknown)) : own !== undefined ? describeRow(own) : `Provider match ${providerId}`,
        };
      }).sort((a, b) => a.providerId.localeCompare(b.providerId));

      const clashes: AflApiFixtureClash[] = [];
      const standing = [...final].sort(([, a], [, b]) => refOf(a).localeCompare(refOf(b)));
      for (let i = 0; i < standing.length; i += 1) {
        for (let j = i + 1; j < standing.length; j += 1) {
          const kind = collisionOf(standing[i][1], standing[j][1]);
          if (kind === null) continue;
          const pair = [standing[i], standing[j]];
          const lead = pair.find(([, r]) => isListed(r)) ?? pair.find(([, r]) => r.sourceKey === AFL_API_FIXTURE_SOURCE_KEY);
          if (lead === undefined) continue; // two administrator rows: the admin diagnostics judge those
          const [other] = pair.filter((r) => r !== lead);
          const was = pair.every(([key]) => key.id !== null) && collisionOf(pair[0][0], pair[1][0]) !== null;
          clashes.push({
            providerId: lead[1].sourceRecordId, fixture: describeRow(lead[1]), other: refOf(other[1]), kind,
            otherListed: isListed(other[1]), isNew: !was,
          });
        }
      }

      const acceptedOwn = accepted === null ? undefined : owned.get(accepted);
      const acceptedReversal: AflApiAcceptedReversal | undefined = acceptedOwn === undefined ? undefined : {
        providerId: acceptedOwn.sourceRecordId, result: holds.has(acceptedOwn.sourceRecordId) ? 'held' : 'updated',
        before: describeRow(acceptedOwn), after: describeRow(final.get(acceptedOwn)!), changes: differences(acceptedOwn, final.get(acceptedOwn)!),
      };
      const review = {
        season: stage.season, acquiredAt, feedNotProved: unproved,
        held: held.map(({ providerId, fixture, stored, reasons }) => ({ providerId, fixture, stored, reasons })),
        clashes: clashes.map(({ providerId, fixture, other, kind, otherListed }) => ({ providerId, fixture, other, kind, otherListed })),
      };
      // jsonb does not keep key order, so the comparison names every field.
      const fingerprint = (r: { held?: unknown; clashes?: unknown } | null): string => JSON.stringify([
        ((r?.held ?? []) as AflApiFixtureHeldRow[]).map((h) => [h.providerId, h.fixture, h.stored, h.reasons.map((x) => [x.code, x.detail])]),
        ((r?.clashes ?? []) as AflApiFixtureClash[]).map((c) => [c.providerId, c.fixture, c.other, c.kind, c.otherListed]),
      ]);
      const acknowledged = input.acknowledge === undefined || Object.keys(input.acknowledge).length === 0 ? null
        : { ...input.acknowledge, manifestSha256: input.provenance.manifestSha256 };
      // An acknowledged run is always recorded, whatever else it changes.
      const recordReview = acknowledged !== null || fingerprint(review) !== fingerprint(recorded.review)
        || (acquiredAt !== null && (recorded.newest === null || acquiredAt > recorded.newest));
      if (planned.length === 0 && !recordReview) {
        box.outcome = { status: 'no_changes', refusals: [], actions, unmentionedOwnedRows, possiblyReidentified, held, clashes, batchId: null };
        return;
      }

      // ---- 3. transactional promotion ----
      const counts = { created: planned.filter((p) => p.before === null).length, updated: planned.filter((p) => p.before !== null).length };
      const [batch] = await tx.query<{ id: string }>(
        `INSERT INTO import_batches (source_id, tool, target_table, records_read, notes)
         VALUES ($1, $2, 'fixtures', $3, $4) RETURNING id::text AS id`,
        [source.id, input.provenance.tool, observedScheduled.length + observedTransitions.length + isolated.length + stage.completed.length + stage.deferred.length,
          `AFLDB-ISSUE-229 fixture settle; snapshot=${input.provenance.snapshotLabel}; manifest_sha256=${input.provenance.manifestSha256}; `
          + `season=${stage.season}; mode=${input.mode}`],
      );
      for (const row of planned) {
        const a = row.after;
        if (row.before === null) {
          await tx.query(
            `INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time,
                                   venue_id, venue_raw, home_club_id, away_club_id, status, status_reason,
                                   source_id, source_record_id, import_batch_id, confirmation, home_placeholder, away_placeholder)
             VALUES ($1, $2::smallint, $3, $4::smallint, $5::round_type, $6::date, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::bigint,
                     $17, $18, $19)`,
            [mint(), stage.season, a.roundCode, a.roundNumber, a.roundType, a.matchDate, a.matchTime, a.venueId, a.venueRaw,
              a.homeClubId, a.awayClubId, a.status, a.statusReason, source.id, a.sourceRecordId, batch.id,
              a.confirmation, a.homePlaceholder, a.awayPlaceholder],
          );
        } else {
          const updated = await tx.query<{ id: number }>(
            `UPDATE fixtures
                SET round_code = $2, round_number = $3::smallint, round_type = $4::round_type, match_date = $5::date,
                    match_time = $6, venue_id = $7, venue_raw = $8, status = $9, status_reason = $10,
                    import_batch_id = $11::bigint, home_club_id = $14, away_club_id = $15, home_placeholder = $16,
                    away_placeholder = $17, confirmation = $18, updated_at = now()
              WHERE id = $1 AND source_id = $12 AND source_record_id = $13
              RETURNING id::int AS id`,
            [row.before.id, a.roundCode, a.roundNumber, a.roundType, a.matchDate, a.matchTime, a.venueId, a.venueRaw,
              a.status, a.statusReason, batch.id, source.id, a.sourceRecordId,
              a.homeClubId, a.awayClubId, a.homePlaceholder, a.awayPlaceholder, a.confirmation],
          );
          if (updated.length !== 1) throw new Error(`Fixture for ${row.providerId} changed owner during the settle; rolled back.`);
        }
      }
      const closed = await tx.query<{ id: string }>(
        `UPDATE import_batches
            SET completed_at = clock_timestamp(), status = 'completed', records_inserted = $2, records_updated = $3,
                records_rejected = $5, validation_result = $4::text::jsonb
          WHERE id = $1::bigint AND status = 'running' RETURNING id::text AS id`,
        [batch.id, counts.created, counts.updated, JSON.stringify({
          statusCounts: reportedStatusCounts(stage.statusCounts), actions: actions.map((x) => x.kind), fixtureReview: review,
          ...(acknowledged === null ? {} : { acknowledged }), ...(acceptedReversal === undefined ? {} : { acceptedReversal }),
        }), held.length],
      );
      if (closed.length !== 1) throw new Error(`Cannot finalise import batch ${batch.id}.`);

      box.outcome = {
        status: planned.length === 0 ? 'no_changes' : input.mode === 'apply' ? 'applied' : 'dry_run',
        refusals: [], actions, unmentionedOwnedRows, possiblyReidentified, held, clashes, ...(acceptedReversal && { acceptedReversal }),
        batchId: input.mode === 'apply' ? batch.id : null,
      };
      if (input.mode === 'dry-run') throw new DryRunRollback();
    });
  } catch (error) {
    if (!(error instanceof DryRunRollback)) throw error;
  }
  const result = box.outcome;
  if (result === null) throw new Error('fixture settle produced no outcome');
  return result;
}
