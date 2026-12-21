/**
 * AFLDB-ISSUE-099 T6b slice 3 — the settle transaction against real PostgreSQL.
 *
 * The §26 T6 behavioural gate. `tests/current-season-import.test.ts` proves the
 * pure contract and `tests/integration/observation-spine.test.ts` proves
 * migration 074's schema; neither one executes `runSettleAfltables()`, so
 * neither can regress from T6. This file drives the real driver — the real
 * `sql.begin`, the real upserts, the real constraints, the real unique indexes
 * — over `afldb_test`.
 *
 * ISOLATION MODEL — COMMITTED FIXTURES (runbook option A, user-approved).
 * `runSettleAfltables()` opens its OWN transaction (§21 S-D), and postgres.js
 * gives a `TransactionSql` only `savepoint` and `prepare`, never `begin`. The
 * spine suite's outer-transaction-that-always-rolls-back pattern therefore
 * cannot wrap this driver, and its fixtures must be committed so they exist
 * before the driver opens its transaction. A test-only savepoint seam inside
 * the production boundary was rejected: §22 requires dry-run and apply to be
 * the same path, and that is precisely the thing under test.
 *
 * SO: THIS SUITE DOES TEMPORARILY MUTATE `afldb_test`. It commits fixtures, it
 * commits the ISSUE-099-owned output of its apply runs, and it removes both
 * afterwards. The invariant it proves is NOT "no database change" — it is that
 * **no canonical FACT row is written by the settle pass**:
 *
 *   fixtures COMMITTED here      seasons(2076), one players row, one
 *                                external_identities row, and an `afltables`
 *                                sources row ONLY if none already exists
 *   settle OUTPUT committed here import_batches, the migration-074 spine, the
 *                                two migration-076 projections,
 *                                promotion_candidates, import_rejections
 *   NEVER written by the pass    matches, match_period_scores,
 *                                player_match_stats, brownlow_round_votes
 *
 * `clubs` and `venues` are read, never written: the fixture reads two existing
 * historical club identities rather than inventing any, and no venue is mapped
 * at all, so `venue_id` stays NULL and the `venueUnmapped` path is exercised.
 * `issue099-match-key-a` is deliberately left with NO canonical match, so the
 * `matches` target is `new_target` and its dependants are `unresolved` — the
 * normal in-season state on a rebuilt database.
 *
 * ONE CANONICAL FACT ROW *IS* SEEDED BY THIS HARNESS (T7 / A17). §13's
 * disagreement lifecycle is only reachable when a canonical match exists —
 * `corroborationClaims()` returns nothing otherwise — and is owned by
 * `afltables`, because `foreign_owned_collision` outranks `source_disagreement`
 * in `VERB_PRECEDENCE`. So `beforeAll` inserts exactly one `matches` row on the
 * dedicated key `issue099-match-key-disagree`, plus one
 * `staging.external_current_matches` claim from an independent provider.
 *
 * That row is FIXTURE DATA, not settle output. It is created before
 * `canonicalBaseline` is captured, it refuses to run at all if something is
 * already sitting on its dedicated key, and it is removed by key in cleanup.
 * **The invariant this suite proves is that SETTLE performs zero canonical fact
 * mutation — not that the harness never inserts a fixture.** Both proofs still
 * hold over it: the bracketed row counts include it from the baseline onward,
 * and the per-transaction xid scan asks whether any surviving canonical tuple
 * was written by a settle transaction, which a harness INSERT never is.
 *
 * Everything this suite owns is namespaced: season **2076** and the
 * `issue099-` external-record-id prefix. 2076 is deliberately NOT 2099:
 * `observation-spine.test.ts` seeds `seasons(2099)` inside a transaction that
 * always rolls back, and this suite COMMITS its fixture season, so sharing the
 * key would make a parallel full-suite run collide on the seasons primary key.
 * 2076 appears in no other test and nowhere else in the repository.
 * (AFLDB-ISSUE-363 TST-9: this suite used to take 2094, which `awards-reload-links.test.ts` also
 * claims for its identity block, so the "appears in no other test" statement was false and one
 * suite's pre-clean could delete the other's season row. The two now hold different seasons.
 * 2093, which the ISSUE-122 block below shares with the import-role lock fixture, is a separate,
 * deliberate pairing recorded in tests/integration/leaked-fixtures.ts.)
 *
 * Cleanup runs BEFORE setup as well as in `afterAll`, because an interrupted
 * earlier run can have left committed rows behind. That cleanup deletes THIS
 * SUITE'S OWN FIXTURES; it is teardown, and it is not part of the settle path
 * obligation O1 constrains.
 *
 * @see issues/closed/AFLDB-ISSUE-099.md §21, §22, §24, §26
 * @see src/lib/acquisition/settle-afltables.ts
 */
import './guard';

import { createHash } from 'node:crypto';
import {
  copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  loadMatchSheetStaleToken,
  returnMatchSheetToSource,
  saveMatchSheet,
  type PlayerMatchStatInput,
} from '@/db/queries/match-sheet';
import {
  checkAdmittedEntities,
  overrideScopeProvenFrom,
  loadManualAuthority,
  MANUAL_ATTENDANCE_SOURCE_KEY,
  playerMatchStatsAuthorityStorable,
  playerMatchStatsStorableFrom,
  UNREPRESENTABLE_OVERRIDE_ENTITIES,
} from '@/lib/acquisition/manual-authority';
import { MATCH_SHEET_SETTLE_RUNNING_REFUSAL } from '@/lib/acquisition/match-sheet-authority';
import { persistSourceObservation } from '@/lib/acquisition/observation-store';
import {
  UNAVAILABLE_MANUAL_AUTHORITY,
  type JsonValue,
  type ManualAuthorityProvider,
} from '@/lib/acquisition/observations';
import {
  canonicalApplyIssueKey,
  CANONICAL_APPLY_ISSUE_OWNER,
  CANONICAL_APPLY_ISSUE_TYPE,
  runSettleAfltables,
  settleIssueKey,
  SETTLE_ISSUE_TYPE,
  validateSettleBundle,
  type SettleBundle,
  type SettleRunResult,
} from '@/lib/acquisition/settle-afltables';
import {
  getSourceFamily,
  parseSourceFamilyRegistry,
} from '@/lib/acquisition/source-families';
import {
  buildSettleExceptionReport,
  OPEN_FINDING_LIMIT,
  SETTLE_BATCH_TOOL,
} from '@/lib/acquisition/settle-report';
import { asImportBatchId, type ImportBatchId } from '@/lib/import-batch-id';

import {
  runSettleCli,
  type SettleCliOutcome,
} from '../../tools/current-season/settle-afltables';
import {
  parseRepairArgs,
  runRepairMatchRekeys,
  type RepairOutcome,
} from '../../tools/current-season/repair-match-rekeys';

import {
  CONTROL_CONNECTION, createCleanupGate, runBehindHolder, SCENARIO_BUDGET, SCENARIO_TIMEOUT_MS,
  UnresolvedWorkError, type BehindHolderSteps,
} from './behind-holder';
import { executableStatements } from './executable-statements';
import { createImportRoleParityHarness } from './import-role-parity';

/* ------------------------------------------------------------------ *
 * Namespace
 * ------------------------------------------------------------------ */

/** Unused by every other suite, and inside seasons_year_ck (1897-2100). */
const SEASON = 2076;
const LABEL = 'issue099-settle-test';
const PREFIX = 'issue099-';
const SCOPE = `season=${SEASON}`;
/** A scope this suite never enumerates, so no sweep may ever reach it. */
const SENTINEL_SCOPE = 'issue099-sentinel-scope';

const MATCH_RECORD = 'issue099-match-a';
const REJECTED_RECORD = 'issue099-match-rejected';
const OMITTED_RECORD = 'issue099-match-omitted';
const PLAYER_RECORD = 'issue099-player-a';
const SENTINEL_MATCH = 'issue099-sentinel-match';
const SENTINEL_PLAYER = 'issue099-sentinel-player';
/** T7 only. Opt-in, so T6's deliberately unresolved MATCH_KEY is untouched. */
const DISAGREE_RECORD = 'issue099-match-disagree';
/** T8 defect D2 only. Its own record, URL and scope — see `unlinkedPlayerBundle()`. */
const UNLINKED_PLAYER_RECORD = 'issue099-player-unlinked';
const UNLINKED_PLAYER_URL = 'issue099-players/U/Issue099_Unlinked.html';
const UNLINKED_SCOPE = `season=${SEASON}|d2-unlinked`;

const PLAYER_URL = 'issue099-players/I/Issue099_Fixture.html';
const MATCH_KEY = 'issue099-match-key-a';
const OMITTED_MATCH_KEY = 'issue099-match-key-omitted';
const DISAGREE_MATCH_KEY = 'issue099-match-key-disagree';
const VENUE_RAW = 'ISSUE-099 Unmapped Ground';
const FIXTURE_TOOL = 'issue099-settle-fixture';
const PLAYER_SLUG = 'issue099-fixture-player';
const MANIFEST_SHA = 'a'.repeat(64);

/** The independent provider whose claim raises, then clears, the disagreement. */
const PROVIDER_SOURCE_KEY = 'squiggle_api';
const PROVIDER_GAME_ID = 'issue099-squiggle-disagree';
/** The exact key §13.1 derives for the disagreement's `matches` target. */
const DISAGREE_ISSUE_KEY = `afltables|match|${DISAGREE_RECORD}|matches`;
/** Every data_issues row this suite can create, for the pre-clean and snapshot. */
const ISSUE_KEY_PATTERN = 'afltables|match|issue099-%';
/** A stand-in for some other writer's finding, which this pass may never close. */
const FOREIGN_ISSUE_OWNER = 'AFLDB-ISSUE-098';

/** Ordered observation times. Increasing, so every interval check holds. */
const T = {
  seed: '2076-03-01T00:00:00Z',
  dryRunFirst: '2076-03-02T00:00:00Z',
  applyFirst: '2076-03-03T00:00:00Z',
  rerun: '2076-03-04T00:00:00Z',
  sweep: '2076-03-05T00:00:00Z',
  reappear: '2076-03-06T00:00:00Z',
  corrected: '2076-03-07T00:00:00Z',
  restored: '2076-03-08T00:00:00Z',
  // The T7 data_issues lifecycle, ordered inside the 03-08 day so it stays
  // between the A -> B -> A restoration and the closing dry-run.
  issueOpen: '2076-03-08T06:00:00Z',
  issueRefresh: '2076-03-08T12:00:00Z',
  issueResolve: '2076-03-08T18:00:00Z',
  issueRerun: '2076-03-08T20:00:00Z',
  issueForeign: '2076-03-08T22:00:00Z',
  dryRunLast: '2076-03-09T00:00:00Z',
  /** T8 D2, after the closing dry-run and before the role-parity run. */
  unlinked: '2076-03-09T12:00:00Z',
  unlinkedZero: '2076-03-09T18:00:00Z',
  parity: '2076-03-10T00:00:00Z',
} as const;

const CANONICAL_FACT_TABLES = [
  'matches', 'match_period_scores', 'player_match_stats', 'brownlow_round_votes',
] as const;

/* ------------------------------------------------------------------ *
 * Connection
 * ------------------------------------------------------------------ */

/**
 * The suite's own owner connection, deliberately NOT `@/db/client`.
 *
 * `max: 1`, `onnotice` and the `undefined` transform mirror the CLI's
 * `createImportClient()`, so the driver runs against the client shape it runs
 * against in production. The one addition is a longer `statement_timeout`:
 * the §15 verification scans whole canonical fact tables, which the
 * application's 5-second serving default is not sized for.
 */
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL as string, {
  max: 1,
  onnotice: () => {},
  transform: { undefined: null },
  connection: { statement_timeout: 120000 },
});

const registry = parseSourceFamilyRegistry(
  JSON.parse(readFileSync('data/reference/source-families.json', 'utf8')),
);
const matchContract = getSourceFamily(registry, 'afltables', 'match');
const playerContract = getSourceFamily(registry, 'afltables', 'player_match_stats');

const importRole = createImportRoleParityHarness(
  process.env.AFLDB_TEST_DATABASE_URL,
  process.env.AFLDB_TEST_IMPORT_DATABASE_URL,
);
const roleParitySuffix = importRole.isConfigured ? '' : ` — ${importRole.skipMessage}`;

/* ------------------------------------------------------------------ *
 * Fixture state
 * ------------------------------------------------------------------ */

type Fixtures = {
  sourceId: number;
  providerSourceId: number;
  homeClubId: number;
  awayClubId: number;
  homeClubHist: string;
  awayClubHist: string;
  playerId: number;
  /** AFLDB-ISSUE-105: bigint, so the driver's decimal text, never a number. */
  batchId: ImportBatchId;
  /** The ONE canonical matches row this harness creates. See the T7 note above. */
  disagreeMatchId: number;
};

let fixtures: Fixtures;
/** True only when THIS run created the sources row, so only it may remove one. */
let createdSourceRow = false;
let createdProviderSourceRow = false;

/**
 * AFLDB-ISSUE-274 §20. Set when a `settleBehindHolder` scenario ended with a holder, a settle or
 * a backend it could not confirm gone. From then on EVERY fixture removal below the scenario
 * (its wrapper's `finally`, the three `afterAll` hooks that enclose it) goes through this gate
 * and is skipped, and no further scenario starts: removing rows under live work is worse than
 * leaving them for the next run's pre-clean. `tests/behind-holder.test.ts` pins the gate DB-free
 * and pins, from this file's source, that those hooks use it.
 */
const cleanupGate = createCleanupGate();

/** Every settle transaction's xid, read back from the batch row it wrote. */
const settleXids: string[] = [];
/** Canonical fact-table row counts as they stood before the first settle run. */
let canonicalBaseline: Record<string, number>;

/* ------------------------------------------------------------------ *
 * Cleanup — used as a pre-clean AND as teardown
 * ------------------------------------------------------------------ */

/**
 * Remove every row this suite can have committed, in dependency-safe order.
 *
 * Called before setup as well as after the run: an interrupted earlier run
 * leaves committed rows behind, and `afterAll` alone cannot undo that.
 *
 * The `issue099-` prefix is the whole scope. It is not narrowed by `source_id`
 * because the pre-clean runs before the source row is resolved, and because no
 * real AFL Tables record id can begin with it.
 *
 * The `sources` row is NEVER deleted here — it may be shared reference data
 * this suite merely borrowed. It is removed in `afterAll` only when this
 * process created it.
 */
async function cleanupIssue099(client: postgres.Sql): Promise<void> {
  await client`DELETE FROM staging.afltables_match WHERE external_record_id LIKE ${`${PREFIX}%`}`;
  await client`DELETE FROM staging.afltables_player_match WHERE external_record_id LIKE ${`${PREFIX}%`}`;
  await client`DELETE FROM promotion_candidates WHERE external_record_id LIKE ${`${PREFIX}%`}`;
  await client`DELETE FROM import_rejections WHERE source_record_id LIKE ${`${PREFIX}%`}`;
  await client`DELETE FROM staging.source_records WHERE external_record_id LIKE ${`${PREFIX}%`}`;
  await client`DELETE FROM staging.source_record_versions WHERE external_record_id LIKE ${`${PREFIX}%`}`;
  // Payloads are content-addressed and carry no record id, so every fixture
  // payload carries an explicit marker key instead.
  await client`DELETE FROM staging.source_payloads WHERE raw_payload->>'issue099_fixture' IS NOT NULL`;
  await client`DELETE FROM external_identities WHERE external_id LIKE ${`${PREFIX}%`}`;
  await client`DELETE FROM players WHERE slug = ${PLAYER_SLUG}`;
  // T7. Both keys are namespaced, and `|` is not a LIKE wildcard, so this
  // removes this suite's own findings — the ISSUE-099-owned one and the
  // foreign-owned stand-in — and nothing else.
  await client`DELETE FROM data_issues WHERE issue_key LIKE ${ISSUE_KEY_PATTERN}`;
  // Before `matches`: this row carries the local_match_id foreign key.
  await client`
    DELETE FROM staging.external_current_matches
     WHERE external_game_id LIKE ${`${PREFIX}%`}
  `;
  // AFLDB-ISSUE-122 S2. This suite's own human-override fixtures, on its own
  // namespaced keys — before `matches`, and never wider than the prefix.
  await client`
    DELETE FROM data_overrides
     WHERE entity_type = 'matches' AND entity_key LIKE ${`${PREFIX}%`}
  `;
  // The ONE canonical fixture row, by its dedicated key and nothing wider.
  await client`DELETE FROM matches WHERE match_key LIKE ${`${PREFIX}%`}`;
  await client`
    DELETE FROM import_batches
     WHERE tool = ${FIXTURE_TOOL} OR notes LIKE ${`%${LABEL}%`}
  `;
  await client`DELETE FROM seasons WHERE year = ${SEASON}`;
}

/* ------------------------------------------------------------------ *
 * Fixture payloads and projections
 * ------------------------------------------------------------------ */

function matchPayload(over: Record<string, JsonValue> = {}): JsonValue {
  return {
    issue099_fixture: true,
    season: SEASON,
    round_code: '1',
    match_date: '2076-03-05',
    home_team_raw: 'Issue099 Home',
    away_team_raw: 'Issue099 Away',
    home_goals: 20, home_behinds: 12, home_points: 132,
    away_goals: 10, away_behinds: 9, away_points: 69,
    margin: 63,
    ...over,
  };
}

function playerPayload(over: Record<string, JsonValue> = {}): JsonValue {
  return {
    issue099_fixture: true,
    url: PLAYER_URL,
    match_key: MATCH_KEY,
    season: SEASON,
    round_code: '1',
    playing_for_raw: 'Issue099 Away',
    ...over,
  };
}

function matchProjection(
  matchKey: string, over: Record<string, JsonValue> = {},
): JsonValue {
  return {
    match_key: matchKey,
    season: SEASON,
    round_code: '1',
    round_number: 1,
    round_type: 'home_and_away',
    is_final: false,
    match_date: '2076-03-05',
    match_time: '7:30 PM',
    // Mapped by no venue, on purpose: venue_id stays NULL, venue_raw carries
    // the real string, and no venues or venue_aliases row is ever created.
    venue_raw: VENUE_RAW,
    home_club_hist: fixtures.homeClubHist,
    away_club_hist: fixtures.awayClubHist,
    home_goals: 20, home_behinds: 12, home_score: 132,
    away_goals: 10, away_behinds: 9, away_score: 69,
    result: 'home_win', winner_club_hist: fixtures.homeClubHist, margin: 63,
    attendance: 42123, attendance_status: 'complete', attendance_source_key: 'afltables',
    period_scores: [
      { side: 'home', period: 1, goals: 5, behinds: 3, points: 33 },
      { side: 'away', period: 1, goals: 2, behinds: 2, points: 14 },
    ],
    ...over,
  };
}

function playerProjection(over: Record<string, JsonValue> = {}): JsonValue {
  const stats: Record<string, JsonValue> = {};
  for (const column of [
    'kicks', 'marks', 'handballs', 'disposals', 'goals', 'behinds', 'hitouts',
    'tackles', 'rebounds', 'inside_50s', 'clearances', 'clangers', 'frees_for',
    'frees_against', 'contested', 'uncontested', 'contested_marks',
    'marks_inside_50', 'one_percenters', 'bounces', 'goal_assists',
  ]) stats[column] = 4;
  // NA, which is the correct in-season state: AFL Tables publishes no votes
  // until the count, so NO brownlow_round_votes target exists at all.
  stats.brownlow_votes = null;
  return {
    url: PLAYER_URL,
    afltables_id: null,
    match_key: MATCH_KEY,
    season: SEASON,
    round_code: '1',
    round_number: 1,
    is_final: false,
    club_hist: fixtures.awayClubHist,
    career_game_no: 301,
    jumper_number: '3',
    stats,
    brownlow_round_vote: null,
    ...over,
  };
}

/* ------------------------------------------------------------------ *
 * Bundles
 * ------------------------------------------------------------------ */

type BundleOptions = {
  /** false + an unkeyed rejection is the I2 shape: the scope cannot be swept. */
  matchScopeComplete?: boolean;
  /** Adds the omitted record back to the match scope — the I4 reappearance. */
  includeOmitted?: boolean;
  /** Overrides for the `issue099-match-a` payload, for A -> B -> A. */
  matchPayloadOver?: Record<string, JsonValue>;
  /**
   * T7 ONLY. Adds the record whose `matches` target has a real canonical row
   * and a real independent provider claim, so the §13 disagreement lifecycle
   * can run. Off by default, so every T6 expectation in this file is
   * untouched.
   */
  includeDisagreement?: boolean;
  /** Moves the disagreement record's payload without moving its projection. */
  disagreePayloadOver?: Record<string, JsonValue>;
};

function bundleJson(options: BundleOptions = {}): JsonValue {
  const complete = options.matchScopeComplete ?? true;
  const matchIds = [MATCH_RECORD, REJECTED_RECORD];
  if (options.includeOmitted) matchIds.push(OMITTED_RECORD);
  if (options.includeDisagreement) matchIds.push(DISAGREE_RECORD);

  const records: JsonValue[] = [
    {
      family: 'afltables.match', scope_key: SCOPE, external_record_id: MATCH_RECORD,
      payload: matchPayload(options.matchPayloadOver),
      observed_columns: [...(matchContract.knownColumns ?? [])],
      projection: matchProjection(MATCH_KEY),
      rejection: null,
    },
    // Observed but NOT projected (I1): it reaches the spine in full and
    // writes no projection row.
    {
      family: 'afltables.match', scope_key: SCOPE, external_record_id: REJECTED_RECORD,
      payload: matchPayload({ home_team_raw: 'Issue099 Unknown Club' }),
      observed_columns: [...(matchContract.knownColumns ?? [])],
      projection: null,
      rejection: { reason: 'club_unresolved', detail: 'Issue099 Unknown Club' },
    },
    {
      family: 'afltables.player_match_stats', scope_key: SCOPE,
      external_record_id: PLAYER_RECORD,
      payload: playerPayload(),
      observed_columns: [...(playerContract.knownColumns ?? [])],
      projection: playerProjection(),
      rejection: null,
    },
  ];
  if (options.includeOmitted) {
    records.splice(2, 0, {
      family: 'afltables.match', scope_key: SCOPE, external_record_id: OMITTED_RECORD,
      // Byte-identical to what the fixture seeded, so the reappearance
      // appends no version (I4).
      payload: omittedPayload(),
      observed_columns: [...(matchContract.knownColumns ?? [])],
      projection: matchProjection(OMITTED_MATCH_KEY),
      rejection: null,
    });
  }
  if (options.includeDisagreement) {
    records.push({
      family: 'afltables.match', scope_key: SCOPE, external_record_id: DISAGREE_RECORD,
      // The payload is what moves between runs; the PROJECTION deliberately
      // does not, so the proposal put to corroboration is identical every
      // time and only the source version and the provider's claim change.
      payload: matchPayload({ round_code: '3', match_date: '2076-03-19', ...options.disagreePayloadOver }),
      observed_columns: [...(matchContract.knownColumns ?? [])],
      // Attendance is the one proposed field that differs from the canonical
      // fixture row, so `diffFields()` is never empty. Without a changed
      // field `reconcile()` returns `history_only` at step 5 and never
      // reaches corroboration at step 7 — the disagreement would be
      // unreachable, not absent.
      projection: matchProjection(DISAGREE_MATCH_KEY),
      rejection: null,
    });
  }

  return {
    bundle_contract_version: 1,
    generated_by: 'tools/migration/import_fitzroy_core.py',
    snapshot_label: LABEL,
    manifest_path: `docs/rebuild-manifests/afltables_fitzroy_core/${LABEL}.json`,
    manifest_sha256: MANIFEST_SHA,
    acquisition_kind: 'in_season_partial',
    season: SEASON,
    fitzroy_version: '1.8.0',
    enumerations: [
      {
        family: 'afltables.match', scope_key: SCOPE, complete,
        incomplete_reason: complete ? null : 'a row carried no provable key',
        external_record_ids: matchIds,
      },
      {
        family: 'afltables.player_match_stats', scope_key: SCOPE, complete: true,
        incomplete_reason: null, external_record_ids: [PLAYER_RECORD],
      },
    ],
    records,
    unkeyed_rejections: complete ? [] : [{
      family: 'afltables.match', scope_key: SCOPE,
      reason: 'no_provable_key', detail: 'a results row with no resolvable club pair',
    }],
    counts: {
      matches: matchIds.length,
      player_match_rows: 1,
      rejections: 1,
      unkeyed_rejections: complete ? 0 : 1,
    },
  } as JsonValue;
}

function omittedPayload(): JsonValue {
  return matchPayload({
    round_code: '2',
    match_date: '2076-03-12',
    home_team_raw: 'Issue099 Away',
    away_team_raw: 'Issue099 Home',
  });
}

function buildBundle(options: BundleOptions = {}): SettleBundle {
  return validateSettleBundle({
    raw: bundleJson(options),
    expectedSnapshotLabel: LABEL,
    actualManifestSha256: MANIFEST_SHA,
    inProgressSeasons: [SEASON],
    registry,
  });
}

/**
 * T8 defect D2 — the real-data combination that escaped T6 and T7: a player
 * URL that is valid source identity but resolves to nobody here, carrying an
 * NA Brownlow vote.
 *
 * **Its own record, its own URL and its own scope**, and it is built here
 * rather than as a `bundleJson()` option, so every signed-off T6/T7 counter and
 * candidate-set assertion in this file keeps its original value. A separate
 * scope also means this bundle's enumeration can never sweep another test's
 * records: it enumerates exactly one record, in a scope that holds exactly
 * that record.
 *
 * The projection is deliberately well-formed — `readPlayerMatchProjection()`
 * accepts it, and a linked URL would project. Only identity fails, which is
 * what makes `player_match_stats` an honest `unresolved_identity` while
 * `brownlow_round_votes` must not exist at all.
 */
function unlinkedPlayerBundle(over: {
  payload?: Record<string, JsonValue>;
  projection?: Record<string, JsonValue>;
} = {}): SettleBundle {
  return validateSettleBundle({
    raw: {
      bundle_contract_version: 1,
      generated_by: 'tools/migration/import_fitzroy_core.py',
      snapshot_label: LABEL,
      manifest_path: `docs/rebuild-manifests/afltables_fitzroy_core/${LABEL}.json`,
      manifest_sha256: MANIFEST_SHA,
      acquisition_kind: 'in_season_partial',
      season: SEASON,
      fitzroy_version: '1.8.0',
      enumerations: [{
        family: 'afltables.player_match_stats', scope_key: UNLINKED_SCOPE,
        complete: true, incomplete_reason: null,
        external_record_ids: [UNLINKED_PLAYER_RECORD],
      }],
      records: [{
        family: 'afltables.player_match_stats', scope_key: UNLINKED_SCOPE,
        external_record_id: UNLINKED_PLAYER_RECORD,
        payload: playerPayload({ url: UNLINKED_PLAYER_URL, ...over.payload }),
        observed_columns: [...(playerContract.knownColumns ?? [])],
        // brownlow_round_vote stays null by default: the 2026 in-season state,
        // on every one of the 9522 rows the real snapshot carried.
        projection: playerProjection({ url: UNLINKED_PLAYER_URL, ...over.projection }),
        rejection: null,
      }],
      unkeyed_rejections: [],
      counts: { matches: 0, player_match_rows: 1, rejections: 0, unkeyed_rejections: 0 },
    } as JsonValue,
    expectedSnapshotLabel: LABEL,
    actualManifestSha256: MANIFEST_SHA,
    inProgressSeasons: [SEASON],
    registry,
  });
}

/* ------------------------------------------------------------------ *
 * The bracketed run
 * ------------------------------------------------------------------ */

async function canonicalCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const table of CANONICAL_FACT_TABLES) {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM ${sql(table)}
    `;
    counts[table] = row.n;
  }
  return counts;
}

/**
 * One settle run, with the §15 guarantee asserted around EVERY invocation in
 * this file rather than once at the end.
 *
 * The transaction's own xid is read back from the `import_batches` row it
 * wrote, which is what lets the §15 test later ask each canonical fact table
 * whether any surviving tuple was written by one of these transactions.
 */
async function runSettle(
  bundle: SettleBundle, apply: boolean, observedAt: string,
): Promise<SettleRunResult> {
  const before = await canonicalCounts();
  const result = await runSettleAfltables(sql, {
    bundle,
    registry,
    apply,
    manualAuthority: UNAVAILABLE_MANUAL_AUTHORITY,
    observedAt,
  });
  const after = await canonicalCounts();

  expect(after).toEqual(before);
  expect(result.counters.canonicalRowsInserted).toBe(0);
  expect(result.counters.canonicalRowsUpdated).toBe(0);

  if (result.batchId !== null) {
    const [row] = await sql<{ xid: string }[]>`
      SELECT xmin::text AS xid FROM import_batches WHERE id = ${result.batchId}
    `;
    settleXids.push(row.xid);
  }
  return result;
}

/* ------------------------------------------------------------------ *
 * State readers
 * ------------------------------------------------------------------ */

type SpineRow = {
  externalRecordId: string;
  scopeKey: string;
  currentVersionSeq: number;
  lastSeenAt: string;
  absentSince: string | null;
};

async function spineRow(family: string, recordId: string): Promise<SpineRow | undefined> {
  const [row] = await sql<SpineRow[]>`
    SELECT external_record_id AS "externalRecordId", scope_key AS "scopeKey",
           current_version_seq AS "currentVersionSeq",
           -- Rendered in UTC, not the session zone: the assertions compare
           -- against the UTC observedAt this suite passed in.
           (last_seen_at AT TIME ZONE 'UTC')::text AS "lastSeenAt",
           absent_since::text AS "absentSince"
      FROM staging.source_records
     WHERE source_id = ${fixtures.sourceId} AND family = ${family}
       AND external_record_id = ${recordId}
  `;
  return row;
}

type CandidateRow = {
  externalRecordId: string; targetTable: string; verb: string; status: string;
  sourceVersionSeq: number; createdByBatchId: ImportBatchId;
};

/**
 * The pending queue, ordered in JavaScript by code point.
 *
 * PostgreSQL would order `match_period_scores` and `matches` differently under
 * a punctuation-ignoring collation, so the ordering is not left to the
 * database's locale.
 */
function byRecordThenTarget(a: CandidateRow, b: CandidateRow): number {
  const left = `${a.externalRecordId}|${a.targetTable}`;
  const right = `${b.externalRecordId}|${b.targetTable}`;
  return left < right ? -1 : left > right ? 1 : 0;
}

async function candidateRows(): Promise<CandidateRow[]> {
  const rows = await sql<CandidateRow[]>`
    SELECT external_record_id AS "externalRecordId", target_table AS "targetTable",
           verb, status, source_version_seq AS "sourceVersionSeq",
           created_by_batch_id AS "createdByBatchId"
      FROM promotion_candidates
     WHERE external_record_id LIKE ${`${PREFIX}%`}
  `;
  return [...rows].sort(byRecordThenTarget);
}

async function countEq(relation: string, column: string, value: string): Promise<number> {
  const [row] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM ${sql(relation)} WHERE ${sql(column)} = ${value}
  `;
  return row.n;
}

async function countLike(relation: string, column: string, pattern: string): Promise<number> {
  const [row] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM ${sql(relation)} WHERE ${sql(column)} LIKE ${pattern}
  `;
  return row.n;
}

/**
 * Every ISSUE-099-owned relation, as rows, for the §22 byte-identity check.
 *
 * `to_jsonb(t)` carries every column including `projected_at` and
 * `created_at`, so a dry-run that wrote and did not roll back would move at
 * least one timestamp and fail this comparison.
 */
async function issue099Snapshot(): Promise<string> {
  const like = `${PREFIX}%`;
  const [state] = await sql<{ state: JsonValue }[]>`
    SELECT jsonb_build_object(
      'records', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.external_record_id), '[]'::jsonb)
                    FROM staging.source_records t WHERE t.external_record_id LIKE ${like}),
      'versions', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.external_record_id, t.version_seq), '[]'::jsonb)
                     FROM staging.source_record_versions t WHERE t.external_record_id LIKE ${like}),
      'payloads', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.payload_hash), '[]'::jsonb)
                     FROM staging.source_payloads t WHERE t.raw_payload->>'issue099_fixture' IS NOT NULL),
      'match_projection', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.external_record_id), '[]'::jsonb)
                             FROM staging.afltables_match t WHERE t.external_record_id LIKE ${like}),
      'player_projection', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.external_record_id), '[]'::jsonb)
                              FROM staging.afltables_player_match t WHERE t.external_record_id LIKE ${like}),
      'candidates', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id), '[]'::jsonb)
                       FROM promotion_candidates t WHERE t.external_record_id LIKE ${like}),
      'rejections', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id), '[]'::jsonb)
                       FROM import_rejections t WHERE t.source_record_id LIKE ${like}),
      'batches', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id), '[]'::jsonb)
                    FROM import_batches t
                   WHERE t.tool = ${FIXTURE_TOOL} OR t.notes LIKE ${`%${LABEL}%`}),
      -- §22 names data_issues as an ISSUE-099-owned relation. Scoped to this
      -- suite's own issue keys, so a concurrent writer's findings cannot make
      -- the comparison flaky.
      'data_issues', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id), '[]'::jsonb)
                        FROM data_issues t WHERE t.issue_key LIKE ${ISSUE_KEY_PATTERN}),
      -- §22 names promotion_decisions too. ISSUE-099 has no decision-writing
      -- path at all, so this is direct evidence that neither dry-run nor
      -- apply can alter the append-only decision ledger. Scoped through the
      -- candidates this suite owns.
      'decisions', (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id), '[]'::jsonb)
                      FROM promotion_decisions t
                      JOIN promotion_candidates c ON c.id = t.candidate_id
                     WHERE c.external_record_id LIKE ${like})
    ) AS state
  `;
  return JSON.stringify(state.state);
}

type IssueRow = {
  id: string;
  entityType: string;
  entityId: number | null;
  issueType: string;
  issueKey: string;
  severity: string;
  description: string;
  details: Record<string, JsonValue>;
  detectedAt: string;
  resolvedAt: string | null;
  resolution: string | null;
};

/** Every data_issues row in this suite's key namespace, oldest first. */
async function issueRows(): Promise<IssueRow[]> {
  return sql<IssueRow[]>`
    SELECT id::text AS id, entity_type AS "entityType", entity_id::int AS "entityId",
           issue_type AS "issueType", issue_key AS "issueKey", severity::text AS severity,
           description, details, detected_at::text AS "detectedAt",
           resolved_at::text AS "resolvedAt", resolution
      FROM data_issues
     WHERE issue_key LIKE ${ISSUE_KEY_PATTERN}
     ORDER BY id
  `;
}

/** Point the independent provider's claim at a score, to raise or clear it. */
async function setProviderScore(homeScore: number, awayScore: number): Promise<void> {
  await sql`
    UPDATE staging.external_current_matches
       SET home_score = ${homeScore}, away_score = ${awayScore}
     WHERE source_id = ${fixtures.providerSourceId}
       AND external_game_id = ${PROVIDER_GAME_ID}
  `;
}

/* ------------------------------------------------------------------ *
 * Setup
 * ------------------------------------------------------------------ */

beforeAll(async () => {
  const [{ database }] = await sql<{ database: string }[]>`
    SELECT current_database() AS database
  `;
  if (!/_test$/.test(database)) {
    throw new Error(
      `Refusing to run: this suite commits fixtures, and '${database}' is not a _test database.`,
    );
  }

  await cleanupIssue099(sql);

  await sql`
    INSERT INTO seasons (year, league, status)
    VALUES (${SEASON}, 'AFL', 'in_progress'::season_status)
    ON CONFLICT (year) DO NOTHING
  `;

  // The AFL Tables source row is shared reference data. It is created only if
  // genuinely absent, and only a run that created one may ever remove it. A
  // pre-existing row is read and left exactly as it was found.
  const existingSource = await sql<{ id: number }[]>`
    SELECT id::int AS id FROM sources WHERE key = 'afltables'
  `;
  let sourceId: number;
  if (existingSource.length > 0) {
    sourceId = existingSource[0].id;
  } else {
    const [created] = await sql<{ id: number }[]>`
      INSERT INTO sources (key, name, kind)
      VALUES ('afltables', 'AFL Tables', 'scrape')
      RETURNING id::int AS id
    `;
    sourceId = created.id;
    createdSourceRow = true;
  }

  // Two REAL historical club identities, read and never written. The
  // projection needs resolvable club history strings; inventing clubs would
  // mutate a canonical identity table for no gain.
  const clubs = await sql<{ id: number; hist: string }[]>`
    SELECT id::int AS id, legacy_club_hist AS hist
      FROM clubs WHERE legacy_club_hist IS NOT NULL ORDER BY id LIMIT 2
  `;
  if (clubs.length < 2) {
    throw new Error(
      'afldb_test carries fewer than two clubs with a legacy_club_hist; the settle '
      + 'projection cannot resolve a home and an away identity.',
    );
  }

  const [player] = await sql<{ id: number }[]>`
    INSERT INTO players (display_name, sort_name, search_name, slug)
    VALUES ('Issue099 Fixture', 'Fixture, Issue099', 'issue099 fixture', ${PLAYER_SLUG})
    RETURNING id::int AS id
  `;
  await sql`
    INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
    VALUES (${sourceId}, ${PLAYER_URL}, ${player.id}, 'unique', 'afltables_profile_url')
  `;

  // `import_batches.id` is bigint. It is NOT cast to int here: the fixture
  // must hand back exactly what `runSettleAfltables()` hands back, or the
  // suite would prove a representation the pass does not use
  // (AFLDB-ISSUE-105).
  const [batch] = await sql<{ id: string }[]>`
    INSERT INTO import_batches (source_id, tool, target_table, notes)
    VALUES (${sourceId}, ${FIXTURE_TOOL}, 'staging.source_record_versions',
            'AFLDB-ISSUE-099 slice 3 fixture')
    RETURNING id
  `;

  // ---- T7 disagreement fixture (A17) -------------------------------
  // Read or create the independent provider's sources row, on exactly the
  // same terms as the AFL Tables one: a pre-existing row is borrowed and
  // left as found, and only a run that created one may remove it.
  const existingProvider = await sql<{ id: number }[]>`
    SELECT id::int AS id FROM sources WHERE key = ${PROVIDER_SOURCE_KEY}
  `;
  let providerSourceId: number;
  if (existingProvider.length > 0) {
    providerSourceId = existingProvider[0].id;
  } else {
    const [created] = await sql<{ id: number }[]>`
      INSERT INTO sources (key, name, kind)
      VALUES (${PROVIDER_SOURCE_KEY}, 'Squiggle API', 'upstream_dataset')
      RETURNING id::int AS id
    `;
    providerSourceId = created.id;
    createdProviderSourceRow = true;
  }

  // FAIL CLOSED. This suite creates the dedicated canonical row itself; a row
  // already sitting on the key is an unknown row, and adopting, overwriting
  // or mutating it would both corrupt someone else's data and invalidate the
  // §15 proof this suite exists to make.
  const preExisting = await sql<{ id: number }[]>`
    SELECT id::int AS id FROM matches WHERE match_key = ${DISAGREE_MATCH_KEY}
  `;
  if (preExisting.length > 0) {
    throw new Error(
      `Refusing to run: a matches row already exists on the dedicated ISSUE-099 fixture key `
      + `'${DISAGREE_MATCH_KEY}'. This suite creates that row itself and never adopts, `
      + 'overwrites or mutates a pre-existing canonical row. Remove it deliberately first.',
    );
  }

  // THE ONE CANONICAL FACT ROW THIS HARNESS CREATES. It is fixture data, and
  // it is inserted here — before `canonicalBaseline` is captured — precisely
  // so the §15 count and xmin proofs still hold: the invariant is that SETTLE
  // performs zero canonical fact mutation, not that the harness never seeds a
  // fixture. `attendance` deliberately differs from the projection's 42123 so
  // `diffFields()` is non-empty and `reconcile()` reaches corroboration.
  const [disagreeMatch] = await sql<{ id: number }[]>`
    INSERT INTO matches (
      match_key, season, round_code, round_number, round_type, is_final,
      match_date, match_time, venue_raw, home_club_id, away_club_id,
      home_goals, home_behinds, home_score, away_goals, away_behinds, away_score,
      result, winner_club_id, margin,
      attendance, attendance_status, attendance_source_id, source_id
    ) VALUES (
      ${DISAGREE_MATCH_KEY}, ${SEASON}, '1', 1, 'home_and_away'::round_type, false,
      '2076-03-05', '7:30 PM', ${VENUE_RAW}, ${clubs[0].id}, ${clubs[1].id},
      20, 12, 132, 10, 9, 69,
      'home_win'::match_result, ${clubs[0].id}, 63,
      41000, 'complete'::coverage_status, ${sourceId}, ${sourceId}
    )
    RETURNING id::int AS id
  `;

  // The independent provider's claim, in the typed projection §13.2 reads —
  // never the jsonb spine. Same orientation as the proposal, and a home score
  // of 130 against AFL Tables' 132: one genuine score conflict.
  await sql`
    INSERT INTO staging.external_current_matches (
      source_id, external_game_id, season, round_label, round_number,
      match_date, venue_raw, home_team_raw, away_team_raw,
      home_club_id, away_club_id, local_match_id,
      home_score, away_score, raw_payload
    ) VALUES (
      ${providerSourceId}, ${PROVIDER_GAME_ID}, ${SEASON}, 'Round 1', 1,
      '2076-03-05', ${VENUE_RAW}, 'Issue099 Home', 'Issue099 Away',
      ${clubs[0].id}, ${clubs[1].id}, ${disagreeMatch.id},
      130, 69, ${sql.json({ issue099_fixture: true } as never)}
    )
  `;

  fixtures = {
    sourceId,
    providerSourceId,
    homeClubId: clubs[0].id,
    awayClubId: clubs[1].id,
    homeClubHist: clubs[0].hist,
    awayClubHist: clubs[1].hist,
    playerId: player.id,
    batchId: asImportBatchId(batch.id),
    disagreeMatchId: disagreeMatch.id,
  };

  // Spine fixtures, written through the REAL store so their hashes and
  // recipes are the ones the settle pass will compare against.
  await sql.begin(async (tx) => {
    await persistSourceObservation(tx, {
      contract: matchContract,
      sourceId: fixtures.sourceId,
      externalRecordId: OMITTED_RECORD,
      scopeKey: SCOPE,
      payload: omittedPayload(),
    }, fixtures.batchId, T.seed);
    await persistSourceObservation(tx, {
      contract: matchContract,
      sourceId: fixtures.sourceId,
      externalRecordId: SENTINEL_MATCH,
      scopeKey: SENTINEL_SCOPE,
      payload: matchPayload({ home_team_raw: 'Issue099 Sentinel' }),
    }, fixtures.batchId, T.seed);
    await persistSourceObservation(tx, {
      contract: playerContract,
      sourceId: fixtures.sourceId,
      externalRecordId: SENTINEL_PLAYER,
      scopeKey: SENTINEL_SCOPE,
      payload: playerPayload({ match_key: 'issue099-sentinel-match-key' }),
    }, fixtures.batchId, T.seed);
  });

  // The O1 sentinels: one row in each migration-076 projection that the
  // settle pass never names. A TRUNCATE, or any unscoped DELETE, removes it.
  await sql`
    INSERT INTO staging.afltables_match (
      source_id, family, external_record_id, version_seq,
      season, round_code, round_number, round_type, is_final, match_date,
      venue_raw, home_club_id, away_club_id, home_score, away_score,
      result, winner_club_id, margin, attendance_status, projected_by_batch_id
    ) VALUES (
      ${fixtures.sourceId}, 'match', ${SENTINEL_MATCH}, 1,
      ${SEASON}, 'issue099', 1, 'home_and_away'::round_type, false, '2076-03-01',
      'ISSUE-099 Sentinel Ground', ${fixtures.homeClubId}, ${fixtures.awayClubId}, 1, 0,
      'home_win'::match_result, ${fixtures.homeClubId}, 1,
      'not_collected'::coverage_status, ${fixtures.batchId}
    )
  `;
  await sql`
    INSERT INTO staging.afltables_player_match (
      source_id, family, external_record_id, version_seq,
      season, match_key, round_code, is_final, player_id, club_id,
      projected_by_batch_id
    ) VALUES (
      ${fixtures.sourceId}, 'player_match_stats', ${SENTINEL_PLAYER}, 1,
      ${SEASON}, 'issue099-sentinel-match-key', 'issue099', false,
      ${fixtures.playerId}, ${fixtures.awayClubId}, ${fixtures.batchId}
    )
  `;

  canonicalBaseline = await canonicalCounts();
});

afterAll(async () => {
  try {
    await cleanupGate.removeFixtures('the ISSUE-099 fixtures and the shared source rows', async () => {
      await cleanupIssue099(sql);
      if (createdSourceRow) {
        await sql`DELETE FROM sources WHERE key = 'afltables'`;
      }
      if (createdProviderSourceRow) {
        await sql`DELETE FROM sources WHERE key = ${PROVIDER_SOURCE_KEY}`;
      }
    });
  } finally {
    // Closing the suite's own pool removes nothing, and it must happen either way.
    await sql.end({ timeout: 10 });
  }
});

/* ================================================================== *
 * The gate
 * ================================================================== */

// AFLDB-ISSUE-412: the cases below are ordered steps of one scenario on shared state (apply, rerun, A -> B -> A, ...),
// so the order is part of the test. `shuffle: false` keeps it under --sequence.shuffle; the file order may still shuffle.
describe('AFLDB-ISSUE-099 settle — the transaction against PostgreSQL', { shuffle: false }, () => {
  it('is pointed at a _test database and starts from a clean namespace', async () => {
    const [{ database }] = await sql<{ database: string }[]>`
      SELECT current_database() AS database
    `;
    expect(database).toMatch(/_test$/);

    // Only the seeded fixtures exist: nothing from an earlier run survived
    // the pre-clean, and no settle run has happened yet.
    expect(await countLike('promotion_candidates', 'external_record_id', `${PREFIX}%`)).toBe(0);
    expect(await countEq('staging.afltables_match', 'external_record_id', MATCH_RECORD)).toBe(0);
    expect(await spineRow('match', MATCH_RECORD)).toBeUndefined();
    expect(await spineRow('match', OMITTED_RECORD)).toBeDefined();
    expect(await countLike('data_issues', 'issue_key', ISSUE_KEY_PATTERN)).toBe(0);
    // The one canonical fixture row exists, created by this harness and
    // counted in `canonicalBaseline` before any settle run.
    expect(await countEq('matches', 'match_key', DISAGREE_MATCH_KEY)).toBe(1);
  });

  it('runs the whole write path in --dry-run and retains nothing (§22)', async () => {
    const result = await runSettle(buildBundle(), false, T.dryRunFirst);

    expect(result.applied).toBe(false);
    expect(result.batchId).toBeNull();
    // The counters are real: the path executed, then the transaction was
    // rolled back deliberately.
    expect(result.counters.observationsSeen).toBe(3);
    expect(result.counters.versionsAppended).toBe(3);
    expect(result.counters.projectionRowsWritten).toBe(2);
    // Four, not five: see the apply run below (AFLDB-ISSUE-106).
    expect(result.counters.candidatesCreated).toBe(4);

    // And nothing was kept — not even the import_batches row.
    expect(await spineRow('match', MATCH_RECORD)).toBeUndefined();
    expect(await spineRow('player_match_stats', PLAYER_RECORD)).toBeUndefined();
    expect(await countEq('staging.afltables_match', 'external_record_id', MATCH_RECORD)).toBe(0);
    expect(await countLike('promotion_candidates', 'external_record_id', `${PREFIX}%`)).toBe(0);
    expect(await countLike('import_rejections', 'source_record_id', `${PREFIX}%`)).toBe(0);
    expect(await countLike('import_batches', 'notes', `%${LABEL}%`)).toBe(0);
  });

  it('applies observations, projections and candidates, and refuses to sweep an '
    + 'incomplete scope (I2)', async () => {
    // The match scope carries an unkeyed rejection, so it is NOT sweepable:
    // a row whose presence cannot be represented makes absence unknowable.
    const result = await runSettle(
      buildBundle({ matchScopeComplete: false }), true, T.applyFirst,
    );

    expect(result.applied).toBe(true);
    expect(result.batchId).not.toBeNull();

    expect(result.counters.absenceSweepSkipped).toBe(1);
    expect(result.absenceSweepSkipped).toEqual([
      { family: 'afltables.match', scopeKey: SCOPE, reason: 'a row carried no provable key' },
    ]);
    // I2: nothing in that scope was stamped, including the record the bundle
    // genuinely did not carry.
    expect(result.counters.observationsMarkedAbsent).toBe(0);
    expect((await spineRow('match', OMITTED_RECORD))?.absentSince).toBeNull();

    // The spine took every keyed record, projected or not (§19).
    expect(result.counters.observationsSeen).toBe(3);
    expect(result.counters.versionsAppended).toBe(3);
    expect(result.counters.payloadsCreated).toBe(3);
    expect(result.counters.payloadsReused).toBe(0);
    expect((await spineRow('match', MATCH_RECORD))?.currentVersionSeq).toBe(1);
    expect((await spineRow('match', REJECTED_RECORD))?.currentVersionSeq).toBe(1);
    expect((await spineRow('player_match_stats', PLAYER_RECORD))?.currentVersionSeq).toBe(1);

    // Only the two records that projected wrote a typed projection row.
    expect(result.counters.projectionRowsWritten).toBe(2);
    expect(result.counters.venueUnmapped).toBe(1);
    expect(await countEq('staging.afltables_match', 'external_record_id', MATCH_RECORD)).toBe(1);
    expect(await countEq('staging.afltables_match', 'external_record_id', REJECTED_RECORD)).toBe(0);
    expect(await countEq('staging.afltables_player_match', 'external_record_id', PLAYER_RECORD)).toBe(1);

    // venue_id is NULL and venue_raw carries the real string: no venues row
    // was created and the literal 'Unknown' was never written.
    const [projected] = await sql<{ venueId: number | null; venueRaw: string }[]>`
      SELECT venue_id AS "venueId", venue_raw AS "venueRaw"
        FROM staging.afltables_match WHERE external_record_id = ${MATCH_RECORD}
    `;
    expect(projected.venueId).toBeNull();
    expect(projected.venueRaw).toBe(VENUE_RAW);

    // One 'new' proposal for matches; every dependent target that the source
    // actually established is a refusal, because no canonical match exists to
    // key them on. FOUR, not five: AFLDB-ISSUE-106 removed the fifth, which
    // was a `match_period_scores` refusal for a record that established no
    // period score at all (see the candidate list below).
    expect(result.counters.candidatesCreated).toBe(4);
    expect(result.counters.candidatesRefreshed).toBe(0);
    expect(result.counters.unresolvedIdentityMatch).toBe(2);
    // AFLDB-ISSUE-105. `runSettleAfltables()` returns the id exactly as
    // postgres.js delivered it from a bigint `RETURNING id` — decimal TEXT,
    // because the driver renders int8 as text rather than risk a lossy
    // Number — and `SettleRunResult.batchId` now says so. This is the runtime
    // proof of that contract: the declared type and the value agree, and
    // `candidateRows()` reads `created_by_batch_id` uncast, so both sides of
    // the comparison are the one representation. No `::int` cast and no
    // `Number()` normalisation is needed to make the assertion pass.
    expect(typeof result.batchId).toBe('string');
    const batchId = asImportBatchId(result.batchId);
    const refusal = (externalRecordId: string, targetTable: string): CandidateRow => ({
      externalRecordId, targetTable, verb: 'unresolved_identity', status: 'pending',
      sourceVersionSeq: 1, createdByBatchId: batchId,
    });
    // AFLDB-ISSUE-106, DELIBERATE. The rejected record no longer refuses on
    // `match_period_scores`. It is Python-rejected and carries NO projection
    // at all, so nothing about it establishes a period score — and a target
    // the source never established is not a refusal, exactly as an NA
    // Brownlow vote is not one (D2). What it DOES establish is that a results
    // row exists whose club could not be resolved, and it still refuses on
    // `matches` to say so. MATCH_RECORD published period scores, so its
    // `match_period_scores` refusal is unchanged.
    expect(await candidateRows()).toEqual([
      refusal(MATCH_RECORD, 'match_period_scores'),
      { externalRecordId: MATCH_RECORD, targetTable: 'matches',
        verb: 'new', status: 'pending', sourceVersionSeq: 1, createdByBatchId: batchId },
      refusal(REJECTED_RECORD, 'matches'),
      refusal(PLAYER_RECORD, 'player_match_stats'),
    ].sort(byRecordThenTarget));

    // And no candidate anywhere proposes an empty period set (§17.2).
    const [empty] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM promotion_candidates
       WHERE target_table = 'match_period_scores'
         AND external_record_id LIKE ${`${PREFIX}%`}
         AND proposed_fields->'period_scores' = '[]'::jsonb
    `;
    expect(empty.n).toBe(0);

    // §17.4: no vote was published, so brownlow_round_votes is not a target
    // at all — not a candidate proposing votes = 0.
    const [votes] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM promotion_candidates
       WHERE target_table = 'brownlow_round_votes'
         AND external_record_id LIKE ${`${PREFIX}%`}
    `;
    expect(votes.n).toBe(0);

    // import_rejections is written for unresolved identity only — one per
    // refusal above, so three since ISSUE-106 rather than four.
    expect(await countLike('import_rejections', 'source_record_id', `${PREFIX}%`)).toBe(3);

    const [batchRow] = await sql<{
      status: string; recordsRead: number; recordsRejected: number;
      recordsInserted: number; recordsUpdated: number; completedAfterStart: boolean;
    }[]>`
      SELECT status, records_read::int AS "recordsRead",
             records_rejected::int AS "recordsRejected",
             records_inserted::int AS "recordsInserted",
             records_updated::int AS "recordsUpdated",
             (completed_at > started_at) AS "completedAfterStart"
        FROM import_batches WHERE id = ${result.batchId}
    `;
    expect(batchRow.status).toBe('completed');
    expect(batchRow.recordsRead).toBe(3);
    // AFLDB-ISSUE-294: the batch records the versions it appended and a completion instant
    // that is later than its start (`now()` made them equal); the table is append-only, so
    // nothing is an update.
    expect(result.counters.versionsAppended).toBeGreaterThan(0);
    expect(batchRow.recordsInserted).toBe(result.counters.versionsAppended);
    expect(batchRow.recordsUpdated).toBe(0);
    expect(batchRow.completedAfterStart).toBe(true);
    // Migration 001: records_rejected must equal the number of
    // import_rejections rows for the batch — the three asserted above, not the
    // bundle's single rejected record.
    expect(batchRow.recordsRejected).toBe(3);
  });

  it('reruns idempotently: no payload, no version, no candidate, no rejection', async () => {
    const before = await candidateRows();
    const rejectionsBefore = await countLike(
      'import_rejections', 'source_record_id', `${PREFIX}%`,
    );

    const result = await runSettle(
      buildBundle({ matchScopeComplete: false }), true, T.rerun,
    );

    expect(result.counters.versionsAppended).toBe(0);
    expect(result.counters.payloadsCreated).toBe(0);
    expect(result.counters.payloadsReused).toBe(0);
    // Unchanged content is decided by the family hash contract alone, before
    // identity is consulted, so no target proposes anything.
    //
    // The unit is RECONCILIATION OUTCOMES, one per (record x target the SOURCE
    // ESTABLISHED) — not records, not versions. Four here: MATCH_RECORD on
    // `matches` and `match_period_scores` (it published quarter scores),
    // REJECTED_RECORD on `matches` alone, and PLAYER_RECORD on
    // `player_match_stats` alone. The two absent from that list are the two
    // targets this source never established for those records: PLAYER_RECORD's
    // NA `brownlow_round_votes` (ISSUE-099 D2) and, since AFLDB-ISSUE-106,
    // REJECTED_RECORD's `match_period_scores`. A target that does not exist is
    // never reconciled, so it cannot report an outcome of any kind — an
    // `unchanged` one included. Losing that fifth count is the fix working,
    // not a lost observation: the record itself is still seen, still hashed
    // and still unchanged, and every idempotence assertion around this one
    // says so directly.
    expect(result.counters.observationsUnchanged).toBe(4);
    expect(result.counters.observationsCorrected).toBe(0);
    expect(result.counters.candidatesCreated).toBe(0);
    expect(result.counters.candidatesRefreshed).toBe(0);

    // The pending candidates are the SAME rows, still attributed to the batch
    // that created them.
    expect(await candidateRows()).toEqual(before);
    expect(await countLike('import_rejections', 'source_record_id', `${PREFIX}%`))
      .toBe(rejectionsBefore);

    // The projection rows were refreshed in place, not stacked. Two each: the
    // record that projected, plus the untouched O1 sentinel.
    expect(await countLike('staging.afltables_match', 'external_record_id', `${PREFIX}%`)).toBe(2);
    expect(await countLike('staging.afltables_player_match', 'external_record_id', `${PREFIX}%`)).toBe(2);
  });

  it('marks a genuine omission absent inside a proven-complete scope, and '
    + 'nowhere else (I3)', async () => {
    const result = await runSettle(buildBundle(), true, T.sweep);

    expect(result.counters.absenceSweepSkipped).toBe(0);
    expect(result.counters.observationsMarkedAbsent).toBe(1);

    const omitted = await spineRow('match', OMITTED_RECORD);
    expect(omitted?.absentSince).not.toBeNull();
    // Absence is state, not deletion: the record and its history are intact.
    expect(omitted?.currentVersionSeq).toBe(1);
    expect(await countEq(
      'staging.source_record_versions', 'external_record_id', OMITTED_RECORD,
    )).toBe(1);

    // Scoped: a record in another scope of the same family is untouched, and
    // so is the record the bundle DID carry.
    expect((await spineRow('match', SENTINEL_MATCH))?.absentSince).toBeNull();
    expect((await spineRow('player_match_stats', SENTINEL_PLAYER))?.absentSince).toBeNull();
    expect((await spineRow('match', MATCH_RECORD))?.absentSince).toBeNull();

    // §18.2: absence proposes nothing.
    expect(await countEq(
      'promotion_candidates', 'external_record_id', OMITTED_RECORD,
    )).toBe(0);
  });

  it('keeps an observed-but-rejected record present and unprojected (I1)', async () => {
    const rejected = await spineRow('match', REJECTED_RECORD);
    expect(rejected).toBeDefined();
    // Its last_seen_at advanced with the sweep run, so the sweep that marked
    // the genuinely omitted record could not reach it.
    expect(rejected?.absentSince).toBeNull();
    expect(rejected?.lastSeenAt.startsWith('2076-03-05')).toBe(true);

    // Present in full, projected not at all.
    expect(await countEq(
      'staging.source_record_versions', 'external_record_id', REJECTED_RECORD,
    )).toBe(1);
    expect(await countEq(
      'staging.afltables_match', 'external_record_id', REJECTED_RECORD,
    )).toBe(0);

    const [payload] = await sql<{ raw: Record<string, JsonValue> }[]>`
      SELECT p.raw_payload AS raw
        FROM staging.source_records r
        JOIN staging.source_payloads p
          ON p.source_id = r.source_id AND p.family = r.family
         AND p.payload_hash = r.current_payload_hash
       WHERE r.source_id = ${fixtures.sourceId} AND r.family = 'match'
         AND r.external_record_id = ${REJECTED_RECORD}
    `;
    expect(payload.raw.home_team_raw).toBe('Issue099 Unknown Club');
  });

  it('clears absence on reappearance without appending a version (I4)', async () => {
    const result = await runSettle(
      buildBundle({ includeOmitted: true }), true, T.reappear,
    );

    expect(result.counters.observationsReappeared).toBe(1);
    expect(result.counters.versionsAppended).toBe(0);
    expect(result.counters.payloadsCreated).toBe(0);

    const omitted = await spineRow('match', OMITTED_RECORD);
    expect(omitted?.absentSince).toBeNull();
    expect(omitted?.currentVersionSeq).toBe(1);
    expect(await countEq(
      'staging.source_record_versions', 'external_record_id', OMITTED_RECORD,
    )).toBe(1);

    // Unchanged content proposes nothing, even across a reappearance.
    expect(result.counters.candidatesCreated).toBe(0);
    expect(result.counters.candidatesRefreshed).toBe(0);
  });

  it('keeps A -> B -> A as three ordered versions over two payloads', async () => {
    const corrected = await runSettle(
      buildBundle({ includeOmitted: true, matchPayloadOver: { away_points: 70, margin: 62 } }),
      true, T.corrected,
    );
    expect(corrected.counters.versionsAppended).toBe(1);
    expect(corrected.counters.payloadsCreated).toBe(1);
    expect(corrected.counters.payloadsReused).toBe(0);
    expect((await spineRow('match', MATCH_RECORD))?.currentVersionSeq).toBe(2);
    // The pending candidates were refreshed in place under the partial unique
    // index, not duplicated.
    expect(corrected.counters.candidatesRefreshed).toBe(2);
    expect(corrected.counters.candidatesCreated).toBe(0);

    const restored = await runSettle(buildBundle({ includeOmitted: true }), true, T.restored);
    expect(restored.counters.versionsAppended).toBe(1);
    // The first payload is already stored, so the third state reuses it.
    expect(restored.counters.payloadsCreated).toBe(0);
    expect(restored.counters.payloadsReused).toBe(1);
    expect((await spineRow('match', MATCH_RECORD))?.currentVersionSeq).toBe(3);

    const versions = await sql<{ versionSeq: number; payloadHash: string; closed: boolean }[]>`
      SELECT version_seq AS "versionSeq", payload_hash AS "payloadHash",
             (observed_to IS NOT NULL) AS closed
        FROM staging.source_record_versions
       WHERE source_id = ${fixtures.sourceId} AND family = 'match'
         AND external_record_id = ${MATCH_RECORD}
       ORDER BY version_seq
    `;
    expect(versions.map((v) => v.versionSeq)).toEqual([1, 2, 3]);
    expect(versions.map((v) => v.closed)).toEqual([true, true, false]);
    expect(versions[0].payloadHash).toBe(versions[2].payloadHash);
    expect(versions[1].payloadHash).not.toBe(versions[0].payloadHash);

    // The projection names the open version, and there is still exactly one
    // projection row for the record: it was replaced, never re-inserted.
    const [projection] = await sql<{ versionSeq: number }[]>`
      SELECT version_seq AS "versionSeq" FROM staging.afltables_match
       WHERE external_record_id = ${MATCH_RECORD}
    `;
    expect(projection.versionSeq).toBe(3);

    // Two payload rows for three states: content is deduplicated, history is
    // not.
    const [distinct] = await sql<{ n: number }[]>`
      SELECT count(DISTINCT payload_hash)::int AS n
        FROM staging.source_record_versions
       WHERE source_id = ${fixtures.sourceId} AND family = 'match'
         AND external_record_id = ${MATCH_RECORD}
    `;
    expect(distinct.n).toBe(2);
  });

  /* ---------------------------------------------------------------- *
   * T7 — the data_issues disagreement lifecycle (§13)
   * ---------------------------------------------------------------- */

  describe('the data_issues disagreement lifecycle', () => {
    const disagreeBundle = (over: Record<string, JsonValue> = {}) => buildBundle({
      includeOmitted: true, includeDisagreement: true, disagreePayloadOver: over,
    });
    /**
     * The second payload state, reused so runs 3-5 are genuinely unchanged.
     * It moves EXISTING payload keys, the way the A -> B -> A case does, so
     * the family's hash recipe is certain to see the change.
     */
    const MOVED = { away_points: 70, margin: 62 };

    it('opens exactly one row for a genuine independent score disagreement', async () => {
      const result = await runSettle(disagreeBundle(), true, T.issueOpen);

      /*
       * AMENDED by AFLDB-ISSUE-122 S4 (§10). `afltables`/`match` now declares
       * `corroboration_policy: "advisory"`, so a disagreeing Squiggle no
       * longer VETOES the proposal — `sourceDisagreement` counts refusals, and
       * there is none. Everything else this test proved is unchanged and is
       * still asserted below: the finding is opened, deduplicated, keyed,
       * attributed and detailed exactly as before, because the settle writer
       * opens it from the corroboration REPORT and not from the refusal verb.
       *
       * The candidate the reviewer sees is now the proposal itself rather than
       * a `source_disagreement` refusal, which is the point of decision 5: a
       * source being retired cannot block the source replacing it, and its
       * agreement is never a prerequisite.
       */
      expect(result.counters.sourceDisagreement).toBe(0);
      const disagreeCandidates = (await candidateRows())
        .filter((row) => row.externalRecordId === DISAGREE_RECORD
          && row.targetTable === 'matches');
      expect(disagreeCandidates).toHaveLength(1);
      expect(disagreeCandidates[0].verb).not.toBe('source_disagreement');

      expect(result.counters.dataIssuesOpened).toBe(1);
      expect(result.counters.dataIssuesRefreshed).toBe(0);
      expect(result.counters.dataIssuesResolved).toBe(0);

      const rows = await issueRows();
      expect(rows).toHaveLength(1);
      const [row] = rows;
      expect(row.issueType).toBe('source_disagreement');
      expect(row.issueKey).toBe(DISAGREE_ISSUE_KEY);
      expect(row.entityType).toBe('matches');
      // The dedicated canonical fixture match, named rather than left NULL.
      expect(row.entityId).toBe(fixtures.disagreeMatchId);
      // A score conflict on a completed match escalates past `warning`.
      expect(row.severity).toBe('error');
      expect(row.resolvedAt).toBeNull();
      expect(row.resolution).toBeNull();

      expect(row.details).toMatchObject({
        owner: 'AFLDB-ISSUE-099',
        source_key: 'afltables',
        family: 'match',
        external_record_id: DISAGREE_RECORD,
        target_table: 'matches',
        source_version_seq: 1,
        agreeing_groups: [],
        disagreeing_groups: ['squiggle'],
        conflicts: [{ field: 'home_score', afltables: 132, squiggle: 130 }],
      });

      // The counters the CLI prints are the counters the batch stored (§23.2).
      const [batch] = await sql<{ validationResult: Record<string, number> }[]>`
        SELECT validation_result AS "validationResult"
          FROM import_batches WHERE id = ${result.batchId}
      `;
      expect(batch.validationResult.dataIssuesOpened).toBe(1);
      expect(batch.validationResult.dataIssuesRefreshed).toBe(0);
      expect(batch.validationResult.dataIssuesResolved).toBe(0);
    });

    it('refreshes the SAME row when the disagreement recurs, keeping detected_at', async () => {
      const [before] = await issueRows();

      const result = await runSettle(disagreeBundle(MOVED), true, T.issueRefresh);
      expect(result.counters.dataIssuesOpened).toBe(0);
      expect(result.counters.dataIssuesRefreshed).toBe(1);
      expect(result.counters.dataIssuesResolved).toBe(0);

      const rows = await issueRows();
      // SC4: no second open row. The partial unique index makes one
      // unrepresentable, and this proves the writer relies on it.
      expect(rows).toHaveLength(1);
      const [after] = rows;
      expect(after.id).toBe(before.id);
      expect(after.detectedAt).toBe(before.detectedAt);
      expect(after.resolvedAt).toBeNull();
      expect(after.entityId).toBe(fixtures.disagreeMatchId);
      expect(after.severity).toBe('error');
      // The evidence is current: the version moved with the payload.
      expect(before.details.source_version_seq).toBe(1);
      expect(after.details.source_version_seq).toBe(2);
      expect(after.description).toBe(before.description);
    });

    it('resolves on positive agreement even though the AFL Tables payload did not move',
      async () => {
        const [before] = await issueRows();
        // Only the OTHER provider moves. AFL Tables replays byte-identical
        // evidence, so `reconcile()` returns `unchanged` at step 3 and never
        // reaches corroboration — the resolution below can only come from
        // T7's own re-evaluation.
        await setProviderScore(132, 69);

        const result = await runSettle(disagreeBundle(MOVED), true, T.issueResolve);
        expect(result.counters.observationsUnchanged).toBeGreaterThan(0);
        expect(result.counters.versionsAppended).toBe(0);
        expect(result.counters.sourceDisagreement).toBe(0);
        expect(result.counters.dataIssuesOpened).toBe(0);
        expect(result.counters.dataIssuesRefreshed).toBe(0);
        expect(result.counters.dataIssuesResolved).toBe(1);

        const rows = await issueRows();
        // UPDATE, never DELETE: the finding survives as history.
        expect(rows).toHaveLength(1);
        const [after] = rows;
        expect(after.id).toBe(before.id);
        expect(after.detectedAt).toBe(before.detectedAt);
        expect(after.resolvedAt).not.toBeNull();
        expect(after.resolution).toBe('source_agreement_restored');
      });

    it('does not resolve an already-resolved row a second time', async () => {
      const before = await issueRows();

      const result = await runSettle(disagreeBundle(MOVED), true, T.issueRerun);
      expect(result.counters.dataIssuesOpened).toBe(0);
      expect(result.counters.dataIssuesRefreshed).toBe(0);
      // Counted from the rows PostgreSQL actually updated, and the row is no
      // longer open, so there is nothing to update.
      expect(result.counters.dataIssuesResolved).toBe(0);

      expect(await issueRows()).toEqual(before);
    });

    it('never resolves an open row another writer owns', async () => {
      // The SAME key ISSUE-099 is about to re-prove, so only the ownership
      // predicate can be what saves it. Representable only because the owned
      // row is already resolved: the partial unique index covers open rows.
      await sql`
        INSERT INTO data_issues (
          entity_type, entity_id, issue_type, issue_key, severity, description, details
        ) VALUES (
          'matches', ${fixtures.disagreeMatchId}, 'source_disagreement',
          ${DISAGREE_ISSUE_KEY}, 'warning'::issue_severity,
          'A finding belonging to another writer.',
          ${sql.json({ owner: FOREIGN_ISSUE_OWNER } as never)}
        )
      `;

      const result = await runSettle(disagreeBundle(MOVED), true, T.issueForeign);
      // The key WAS positively re-proved this run; only the owner stopped it.
      expect(result.counters.dataIssuesResolved).toBe(0);
      expect(result.counters.dataIssuesOpened).toBe(0);
      expect(result.counters.dataIssuesRefreshed).toBe(0);

      const [foreign] = await sql<{
        resolvedAt: string | null; resolution: string | null;
        details: Record<string, JsonValue>;
      }[]>`
        SELECT resolved_at::text AS "resolvedAt", resolution, details
          FROM data_issues
         WHERE issue_key = ${DISAGREE_ISSUE_KEY} AND details->>'owner' = ${FOREIGN_ISSUE_OWNER}
      `;
      expect(foreign.resolvedAt).toBeNull();
      expect(foreign.resolution).toBeNull();
      expect(foreign.details.owner).toBe(FOREIGN_ISSUE_OWNER);

      // Harness teardown of a harness-created row, so the later dry-run does
      // not upsert onto a foreign open row sharing this key. The settle path
      // itself issues no DELETE — see the O1 proof below.
      await sql`
        DELETE FROM data_issues
         WHERE issue_key = ${DISAGREE_ISSUE_KEY} AND details->>'owner' = ${FOREIGN_ISSUE_OWNER}
      `;
    });
  });

  it('leaves every ISSUE-099-owned relation byte-identical after a --dry-run', async () => {
    // Arranged so the dry-run genuinely WANTS to write: the provider
    // disagrees again and the payload moves, so this run would append a
    // version, refresh candidates and INSERT a fresh open data_issues row
    // (the earlier one is resolved, so the partial unique index does not
    // block it). Every one of those must vanish with the rollback.
    await setProviderScore(130, 69);
    const before = await issue099Snapshot();
    const result = await runSettle(
      buildBundle({
        includeOmitted: true, includeDisagreement: true,
        disagreePayloadOver: { away_points: 71, margin: 61 },
      }),
      false, T.dryRunLast,
    );
    const after = await issue099Snapshot();

    expect(result.applied).toBe(false);
    expect(result.batchId).toBeNull();
    // The write path really did run, so the invariance below is not vacuous.
    expect(result.counters.dataIssuesOpened).toBe(1);
    expect(result.counters.versionsAppended).toBe(1);
    expect(after).toBe(before);
  });

  /* ---------------------------------------------------------------- *
   * O1 — no DELETE and no TRUNCATE against either 076 projection
   * ---------------------------------------------------------------- */

  describe('obligation O1', () => {
    // The SQL the settle modules actually SEND: the `tx`/`sql` tagged templates
    // as the TypeScript parser reads them (./executable-statements,
    // AFLDB-ISSUE-315). Extracting them excludes every line of prose, which a
    // whole-file grep cannot do:
    // correct prose naming the forbidden keywords would otherwise have to be
    // contorted, and a comment could create a false positive.
    const settleSource = readFileSync('src/lib/acquisition/settle-afltables.ts', 'utf8');
    const storeSource = readFileSync('src/lib/acquisition/observation-store.ts', 'utf8');
    const cliSource = readFileSync('tools/current-season/settle-afltables.ts', 'utf8');
    const statements = [
      ...executableStatements(settleSource),
      ...executableStatements(storeSource),
      ...executableStatements(cliSource),
    ];

    it('extracts the real statement set, so the proof below is not vacuous', () => {
      expect(statements.length).toBeGreaterThanOrEqual(20);
      // Positive control: the extraction found the writes it must cover.
      expect(statements.some((s) => s.includes('INSERT INTO staging.afltables_match'))).toBe(true);
      expect(statements.some((s) => s.includes('INSERT INTO staging.afltables_player_match'))).toBe(true);
      expect(statements.some((s) => s.includes('INSERT INTO promotion_candidates'))).toBe(true);
      expect(statements.some((s) => s.includes('INSERT INTO staging.source_record_versions'))).toBe(true);
      // Every extracted body is a statement, not prose.
      for (const statement of statements) {
        expect(statement).toMatch(/^(SELECT|INSERT|UPDATE|WITH)\b/i);
      }
    });

    it('sends no DELETE and no TRUNCATE at all', () => {
      for (const statement of statements) {
        expect(statement).not.toMatch(/\bDELETE\s+FROM\b/i);
        expect(statement).not.toMatch(/\bTRUNCATE\b/i);
      }
      // Both projections are maintained by upsert alone.
      expect(statements.filter((s) => /INSERT INTO staging\.afltables_match\b/i.test(s))
        .every((s) => /ON CONFLICT .* DO UPDATE SET/i.test(s))).toBe(true);
      expect(statements.filter((s) => /INSERT INTO staging\.afltables_player_match\b/i.test(s))
        .every((s) => /ON CONFLICT .* DO UPDATE SET/i.test(s))).toBe(true);
    });

    it('left both projection sentinels in place across every run', async () => {
      // Neither sentinel is named by any bundle. A TRUNCATE, or any DELETE
      // not scoped to the record it was replacing, would have removed them.
      const [match] = await sql<{ n: number; batchId: ImportBatchId }[]>`
        SELECT count(*)::int AS n, max(projected_by_batch_id) AS "batchId"
          FROM staging.afltables_match WHERE external_record_id = ${SENTINEL_MATCH}
      `;
      expect(match.n).toBe(1);
      // Still the FIXTURE batch: no settle run rewrote it either.
      expect(match.batchId).toBe(fixtures.batchId);

      const [player] = await sql<{ n: number; batchId: ImportBatchId }[]>`
        SELECT count(*)::int AS n, max(projected_by_batch_id) AS "batchId"
          FROM staging.afltables_player_match WHERE external_record_id = ${SENTINEL_PLAYER}
      `;
      expect(player.n).toBe(1);
      expect(player.batchId).toBe(fixtures.batchId);
    });
  });

  /* ---------------------------------------------------------------- *
   * §15 — v1 writes no canonical fact row
   * ---------------------------------------------------------------- */

  /**
   * T8 defect D2, against PostgreSQL rather than the pure predicate.
   *
   * The first real apply persisted 803 pending `brownlow_round_votes /
   * unresolved_identity` candidates from a snapshot in which every one of 9522
   * `Brownlow.Votes` observations was NA — one for each record whose player URL
   * was not linked in that database. Nothing in this file reproduced it,
   * because the fixture player always resolved, so the old guard always fired.
   *
   * This is that exact combination: valid source identity, no local link, NA
   * vote. `brownlow_round_votes` must not exist for it at all — no candidate,
   * no rejection, no projection, no canonical row and no invented vote value.
   */
  it('opens no Brownlow target for an unlinked player with an NA vote (D2)', async () => {
    // The premise, asserted rather than assumed: this URL is real source
    // identity that resolves to nobody here.
    expect(await countEq('external_identities', 'external_id', UNLINKED_PLAYER_URL)).toBe(0);

    const result = await runSettle(unlinkedPlayerBundle(), true, T.unlinked);

    // Present in full (§19): the observation is kept whatever identity did.
    expect(result.counters.observationsSeen).toBe(1);
    expect(result.counters.versionsAppended).toBe(1);
    expect((await spineRow('player_match_stats', UNLINKED_PLAYER_RECORD))?.absentSince)
      .toBeNull();

    // Identity failed, so nothing was projected...
    expect(result.counters.unresolvedIdentityPlayer).toBe(1);
    expect(result.counters.projectionRowsWritten).toBe(0);
    expect(await countEq(
      'staging.afltables_player_match', 'external_record_id', UNLINKED_PLAYER_RECORD,
    )).toBe(0);

    // ...and exactly ONE target was proposed. Before the fix this was two: the
    // Brownlow target rode in on the identity failure.
    expect(result.counters.candidatesCreated).toBe(1);
    const candidates = await sql<{ targetTable: string; verb: string; status: string }[]>`
      SELECT target_table AS "targetTable", verb::text AS verb, status::text AS status
        FROM promotion_candidates
       WHERE external_record_id = ${UNLINKED_PLAYER_RECORD}
       ORDER BY target_table
    `;
    expect([...candidates]).toEqual([
      { targetTable: 'player_match_stats', verb: 'unresolved_identity', status: 'pending' },
    ]);

    // One rejection, for the target that genuinely exists. `reason` is
    // prefixed with the target table, so this is per-target and not merely
    // per-record.
    const rejections = await sql<{ reason: string }[]>`
      SELECT reason FROM import_rejections
       WHERE source_record_id = ${UNLINKED_PLAYER_RECORD}
    `;
    expect(rejections.length).toBe(1);
    expect(rejections[0].reason.startsWith('player_match_stats:')).toBe(true);
    expect(rejections.some((row) => row.reason.startsWith('brownlow_round_votes:'))).toBe(false);

    // No vote value was invented anywhere — not a 0, not a NULL filler row.
    // `runSettle()` already bracketed all four canonical fact tables around
    // this run; this says it of the vote table by name.
    const [votes] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM brownlow_round_votes WHERE season = ${SEASON}
    `;
    expect(votes.n).toBe(0);
    expect(result.counters.canonicalRowsInserted).toBe(0);
    expect(result.counters.canonicalRowsUpdated).toBe(0);

    // A published 0 IS a real vote, so for the SAME unlinked player the
    // Brownlow target now exists and is proposed — the count has happened.
    // The payload has to move with it, or `reconcile()` answers `unchanged`
    // and never reaches a target at all. Dry-run, so the distinction is proved
    // without committing a second observation of this record.
    const zero = await runSettle(
      unlinkedPlayerBundle({
        payload: { brownlow_votes: 0 },
        projection: { brownlow_round_vote: { season: SEASON, round_number: 1, votes: 0 } },
      }),
      false,
      T.unlinkedZero,
    );
    // Two targets, not one. Split between created and refreshed because
    // `player_match_stats` already has a pending candidate from the apply
    // above, and which upsert branch each takes is not the point here.
    expect(zero.counters.candidatesCreated + zero.counters.candidatesRefreshed).toBe(2);
  });

  it('wrote no canonical fact row in any settle transaction (§15)', async () => {
    // Row counts are unchanged across the whole suite, which covers inserts
    // and deletes.
    expect(await canonicalCounts()).toEqual(canonicalBaseline);

    // And no surviving tuple in any canonical fact table was written by one
    // of the settle transactions. Each xid was read back from the
    // import_batches row that transaction inserted, so this is the real
    // transaction identity rather than a time window. An UPDATE writes a new
    // tuple version carrying the updating xid, so this covers updates too.
    expect(settleXids.length).toBeGreaterThanOrEqual(5);
    for (const table of CANONICAL_FACT_TABLES) {
      const [row] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM ${sql(table)} WHERE xmin::text = ANY(${settleXids})
      `;
      expect({ table, written: row.n }).toEqual({ table, written: 0 });
    }
  });

  /* ---------------------------------------------------------------- *
   * Restricted importer role
   * ---------------------------------------------------------------- */

  it.skipIf(!importRole.isConfigured)(
    `executes the whole write path under the restricted afldb_import role${roleParitySuffix}`,
    async () => {
      await importRole.validate();

      const restricted = importRole.connect();
      try {
        // A dry run under the restricted role executes every statement the
        // apply would — the same inserts, the same upserts, the same grants —
        // and then rolls back, so parity is proven without committing a
        // second set of rows.
        const result = await runSettleAfltables(restricted, {
          bundle: buildBundle({ includeOmitted: true }),
          registry,
          apply: false,
          manualAuthority: UNAVAILABLE_MANUAL_AUTHORITY,
          observedAt: T.parity,
        });
        expect(result.applied).toBe(false);
        expect(result.counters.canonicalRowsInserted).toBe(0);
        expect(result.counters.canonicalRowsUpdated).toBe(0);
        expect(result.counters.observationsSeen).toBe(4);
      } finally {
        await restricted.end({ timeout: 5 });
      }
    },
  );
});


/* ================================================================== *
 * AFLDB-ISSUE-122 S2 — the manual-authority provider against PostgreSQL
 * ================================================================== */

/**
 * The DB-free truth table lives in `tests/current-season-import.test.ts`. What
 * needs a real database is narrower and is exactly what is proved here: that
 * an ACTIVE `data_overrides` row refuses authority over the fields it covers,
 * that the live migration-073 CHECK still makes an override for the three
 * source-owned targets unrepresentable, and that a manually-cited attendance
 * figure refuses on provenance alone.
 *
 * Nothing here writes a canonical fact row. The one canonical column it moves
 * — `attendance_source_id` on this suite's own fixture match — is restored in
 * a `finally`, and every override row it creates is namespaced and removed.
 */
describe('AFLDB-ISSUE-122 §8 — manual authority read from data_overrides', () => {
  let adminUserId = 0;
  let createdAdmin = false;
  let manualSourceId = 0;
  let createdManualSource = false;

  beforeAll(async () => {
    const [existingAdmin] = await sql<{ id: number }[]>`
      SELECT id::int AS id FROM auth_users ORDER BY id LIMIT 1
    `;
    if (existingAdmin) {
      adminUserId = existingAdmin.id;
    } else {
      const [created] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role)
        VALUES ('issue122-authority-test@example.test', 'admin')
        RETURNING id::int AS id
      `;
      adminUserId = created.id;
      createdAdmin = true;
    }

    // Shared reference data, on the same terms as the sources rows above: a
    // pre-existing row is borrowed and left exactly as found.
    const [existingSource] = await sql<{ id: number }[]>`
      SELECT id::int AS id FROM sources WHERE key = ${MANUAL_ATTENDANCE_SOURCE_KEY}
    `;
    if (existingSource) {
      manualSourceId = existingSource.id;
    } else {
      const [created] = await sql<{ id: number }[]>`
        INSERT INTO sources (key, name, kind)
        VALUES (${MANUAL_ATTENDANCE_SOURCE_KEY}, 'Manual admin edit', 'manual')
        RETURNING id::int AS id
      `;
      manualSourceId = created.id;
      createdManualSource = true;
    }
  });

  afterAll(async () => {
    await sql`
      DELETE FROM data_overrides
       WHERE entity_type = 'matches' AND entity_key LIKE ${`${PREFIX}%`}
    `;
    if (createdManualSource) {
      await sql`DELETE FROM sources WHERE id = ${manualSourceId}`;
    }
    if (createdAdmin) {
      await sql`DELETE FROM auth_users WHERE id = ${adminUserId}`;
    }
  });

  it('refuses a score proposal covered by an active override, and only that group', async () => {
    await sql`
      INSERT INTO data_overrides (
        entity_type, entity_key, field_group, override_values, admin_user_id, is_active
      ) VALUES (
        'matches', ${DISAGREE_MATCH_KEY}, 'score',
        ${sql.json({ home_goals: 21 })}, ${adminUserId}, true
      )
      ON CONFLICT (entity_type, entity_key, field_group) DO UPDATE
        SET is_active = true, override_values = EXCLUDED.override_values
    `;

    const authority = await loadManualAuthority(sql, SEASON);

    // The human decided the score. This source may not move it.
    expect(authority({
      entity: 'matches',
      targetKey: { match_key: DISAGREE_MATCH_KEY },
      fields: ['home_goals', 'home_behinds', 'home_score'],
    })).toBe('conflict');

    // A different field group on the same match carries no decision.
    expect(authority({
      entity: 'matches',
      targetKey: { match_key: DISAGREE_MATCH_KEY },
      fields: ['match_time'],
    })).toBe('clear');

    // Neither does a different match.
    expect(authority({
      entity: 'matches',
      targetKey: { match_key: MATCH_KEY },
      fields: ['home_goals'],
    })).toBe('clear');
  });

  it('stops refusing once the override is deactivated', async () => {
    await sql`
      UPDATE data_overrides SET is_active = false
       WHERE entity_type = 'matches' AND entity_key = ${DISAGREE_MATCH_KEY}
         AND field_group = 'score'
    `;
    const authority = await loadManualAuthority(sql, SEASON);
    expect(authority({
      entity: 'matches',
      targetKey: { match_key: DISAGREE_MATCH_KEY },
      fields: ['home_goals'],
    })).toBe('clear');
  });

  it('refuses attendance cited to manual_admin_edit, on provenance alone', async () => {
    const [before] = await sql<{ sourceId: number }[]>`
      SELECT attendance_source_id::int AS "sourceId"
        FROM matches WHERE match_key = ${DISAGREE_MATCH_KEY}
    `;
    try {
      await sql`
        UPDATE matches SET attendance_source_id = ${manualSourceId}
         WHERE match_key = ${DISAGREE_MATCH_KEY}
      `;
      const authority = await loadManualAuthority(sql, SEASON);
      expect(authority({
        entity: 'matches',
        targetKey: { match_key: DISAGREE_MATCH_KEY },
        fields: ['attendance', 'attendance_status'],
      })).toBe('conflict');
      // Only attendance. The rest of the proposal is not implicated.
      expect(authority({
        entity: 'matches',
        targetKey: { match_key: DISAGREE_MATCH_KEY },
        fields: ['home_goals'],
      })).toBe('clear');
    } finally {
      await sql`
        UPDATE matches SET attendance_source_id = ${before.sourceId}
         WHERE match_key = ${DISAGREE_MATCH_KEY}
      `;
    }
  });

  it('proves from the live CHECK that the three source-owned targets are clear', async () => {
    // The proof, not the assumption: this reads the constraint PostgreSQL is
    // actually enforcing right now.
    const [check] = await sql<{ def: string }[]>`
      SELECT pg_get_constraintdef(c.oid) AS def
        FROM pg_constraint c
       WHERE c.conrelid = 'public.data_overrides'::regclass
         AND c.contype = 'c'
         AND pg_get_constraintdef(c.oid) LIKE '%entity_type%'
    `;
    expect(overrideScopeProvenFrom([check.def])).toBe(true);

    // And the database refuses to store one, which is what makes it a proof.
    // AFLDB-ISSUE-257: in BOTH schema states the two remaining unrepresentable
    // targets are refused by the CHECK itself.
    for (const entity of UNREPRESENTABLE_OVERRIDE_ENTITIES) {
      await expect(sql`
        INSERT INTO data_overrides (
          entity_type, entity_key, field_group, override_values, admin_user_id
        ) VALUES (
          ${entity}, ${`${PREFIX}unrepresentable`}, 'stats',
          ${sql.json({ goals: 3 })}, ${adminUserId}
        )
      `, entity).rejects.toThrow();
    }
    // `player_match_stats` depends on the schema state (runbook §18.13):
    // State A (before migration 110) the CHECK refuses it, as before; State B
    // admits it, asserted from the constraint only -- no row is written here,
    // because any such row (D-257-7) would make the old application an
    // unsupported rollback target.
    if (checkAdmittedEntities([check.def])!.includes('player_match_stats')) {
      expect(playerMatchStatsStorableFrom([check.def])).toBe(true);
    } else {
      expect(playerMatchStatsStorableFrom([check.def])).toBe(false);
      await expect(sql`
        INSERT INTO data_overrides (
          entity_type, entity_key, field_group, override_values, admin_user_id
        ) VALUES (
          'player_match_stats', ${`${PREFIX}unrepresentable`}, 'stats',
          ${sql.json({ goals: 3 })}, ${adminUserId}
        )
      `).rejects.toThrow();
    }

    const authority = await loadManualAuthority(sql, SEASON);
    for (const entity of UNREPRESENTABLE_OVERRIDE_ENTITIES) {
      expect(authority({ entity, targetKey: { match_id: 1 }, fields: ['goals'] }))
        .toBe('clear');
    }
  });

  it('refuses everything when the authority state cannot be read', async () => {
    const broken = postgres(process.env.AFLDB_TEST_DATABASE_URL as string, {
      max: 1,
      onnotice: () => {},
      transform: { undefined: null },
    });
    try {
      // A closed connection is an unreadable authority record, not an absent
      // one, so every question refuses.
      await broken.end({ timeout: 5 });
      const authority = await loadManualAuthority(broken, SEASON);
      expect(authority({
        entity: 'matches',
        targetKey: { match_key: DISAGREE_MATCH_KEY },
        fields: ['home_goals'],
      })).toBe('indeterminate');
      expect(authority({
        entity: 'player_match_stats', targetKey: { match_id: 1 }, fields: ['goals'],
      })).toBe('indeterminate');
    } finally {
      await broken.end({ timeout: 5 });
    }
  });
});


/* ================================================================== *
 * AFLDB-ISSUE-122 S5 — the canonical applier against PostgreSQL
 *
 * This is the suite that proves ISSUE-099's §15 prohibition has been
 * deliberately superseded for AFL Tables current-season data, and that
 * everything it protected is still protected.
 *
 * **It writes canonical fact rows on purpose.** That is the whole point: the
 * ISSUE-099 suite above proves settle writes none with `autoApply` off, and
 * this one proves what happens with it on. Every row it writes is namespaced
 * — season **2093**, the `issue122-` external-record-id prefix, its own
 * players and its own match keys — and every one is removed in `afterAll`.
 * It runs AFTER the §15 count and xid proofs, and it uses its own run helper
 * rather than `runSettle()`, whose bracketed zero-canonical assertions are
 * correct for the automatic path being OFF and would be wrong here.
 *
 * 2093 appears in no other test. Two REAL historical club identities are read
 * and never written, and no venue is mapped, so `venue_id` stays NULL with the
 * real `venue_raw` — §7.3's designed outcome for this path.
 *
 * @see issues/open/AFLDB-ISSUE-122.md §5, §6, §7, §9, §12, §13, §17
 * @see src/lib/acquisition/canonical-apply.ts
 * ================================================================== */

const SEASON122 = 2093;
const PREFIX122 = 'issue122-';
const LABEL122 = 'issue122-apply-test';
const SLUG122 = 'issue122-';

/**
 * AFLDB-ISSUE-265 §24. The S6 CLI block's snapshot label. Each `--apply` it runs COMMITS a real
 * `import_batches` row (the CLI owns its transaction), and that row's notes name this label, not
 * `LABEL122`, so `cleanup122`'s label DELETE never matched it.
 *
 * The label is NOT a safe DELETE key: `afldb_test` still holds S6 batches an earlier run left that this
 * process did not create (ids 66-68, 325-327, 543-545, 639-641), and a label DELETE would remove them.
 * So the S6 batches are removed by the ids this process recorded in `s6CommittedBatchIds`, each also
 * re-proved by tool, target, status and the exact notes below.
 */
const LABEL_S6 = 'issue122-s6-cli';
/** Exactly the notes `settle-afltables.ts` writes for an S6 apply (`AFLDB-ISSUE-099 settle; snapshot=...`). */
const S6_BATCH_NOTES = `AFLDB-ISSUE-099 settle; snapshot=${LABEL_S6}; season=${SEASON122}; mode=apply`;
/** `import_batches.id` (decimal text) of every batch an S6 `cli()` call committed in THIS process. */
const s6CommittedBatchIds: string[] = [];

const SCOPE122 = 'issue122-main';
const SCOPE_FOREIGN = 'issue122-foreign';
const SCOPE_SOURCELESS = 'issue122-sourceless';
const SCOPE_BROKEN = 'issue122-broken';

const MATCH_A = 'issue122-match-a';
const KEY_A = 'issue122-key-a';
const MATCH_FOREIGN = 'issue122-match-foreign';
const KEY_FOREIGN = 'issue122-key-foreign';
const MATCH_SOURCELESS = 'issue122-match-sourceless';
const KEY_SOURCELESS = 'issue122-key-sourceless';
const MATCH_BROKEN = 'issue122-match-broken';
const KEY_BROKEN = 'issue122-key-broken';
const MATCH_OK = 'issue122-match-ok';
const KEY_OK = 'issue122-key-ok';

const LINKED_RECORD = 'issue122-player-linked';
const LINKED_URL = 'issue122-players/L/Issue122_Linked.html';
const DEBUT_RECORD = 'issue122-player-debut';
const DEBUT_URL = 'issue122-players/D/Issue122_Debut.html';

const VENUE_RAW122 = 'ISSUE-122 Unmapped Ground';
const PROVIDER_GAME_122 = 'issue122-squiggle-a';

/** Ordered observation times, one per run, strictly increasing. */
const T122 = {
  dryRun: '2093-04-05T00:00:00Z',
  applyFirst: '2093-04-06T00:00:00Z',
  rerun: '2093-04-07T00:00:00Z',
  correction: '2093-04-08T00:00:00Z',
  revert: '2093-04-09T00:00:00Z',
  retry: '2093-04-10T00:00:00Z',
  brownlow: '2093-04-11T00:00:00Z',
  overrideBlocked: '2093-04-12T00:00:00Z',
  overrideCleared: '2093-04-13T00:00:00Z',
  foreign: '2093-04-14T00:00:00Z',
  sourceless: '2093-04-15T00:00:00Z',
  broken: '2093-04-16T00:00:00Z',
  advisory: '2093-04-17T00:00:00Z',
  // AFLDB-ISSUE-131 — the upstream rekey pairs, each "before" strictly before
  // its own "after" so the two runs are ordered observations of one fixture.
  rekeyBefore: '2093-04-18T00:00:00Z',
  rekeyAfter: '2093-04-19T00:00:00Z',
  wildcardBefore: '2093-04-20T00:00:00Z',
  wildcardAfter: '2093-04-21T00:00:00Z',
  // AFLDB-ISSUE-131 Stage 2 — idempotence, the fail-closed refusals, and the
  // override carry-across. Each run is a later observation than the last.
  rekeyRerun: '2093-04-22T00:00:00Z',
  ambiguousSeed: '2093-04-23T00:00:00Z',
  ambiguousMove: '2093-04-24T00:00:00Z',
  mergeSeed: '2093-04-25T00:00:00Z',
  mergeMove: '2093-04-26T00:00:00Z',
  bothMovedBefore: '2093-04-27T00:00:00Z',
  bothMovedAfter: '2093-04-28T00:00:00Z',
  clubMovedBefore: '2093-04-29T00:00:00Z',
  clubMovedAfter: '2093-04-30T00:00:00Z',
  foreignBefore: '2093-05-01T00:00:00Z',
  foreignAfter: '2093-05-02T00:00:00Z',
  overrideBefore: '2093-05-03T00:00:00Z',
  overrideAfter: '2093-05-04T00:00:00Z',
  overrideClashBefore: '2093-05-05T00:00:00Z',
  overrideClashAfter: '2093-05-06T00:00:00Z',
  // AFLDB-ISSUE-131 independent review, HIGH-1 — a rekey refusal must stop the
  // whole fixture family, not just the `matches` target, plus the two rekey
  // vectors §10 named and the review asked for explicitly.
  mergeFamilySeed: '2093-05-07T00:00:00Z',
  mergeFamilyMove: '2093-05-08T00:00:00Z',
  clashFamilySeed: '2093-05-09T00:00:00Z',
  clashFamilyMove: '2093-05-10T00:00:00Z',
  dateOnlyBefore: '2093-05-11T00:00:00Z',
  dateOnlyAfter: '2093-05-12T00:00:00Z',
  dateOnlyRerun: '2093-05-13T00:00:00Z',
  renderingBefore: '2093-05-14T00:00:00Z',
  renderingAfter: '2093-05-15T00:00:00Z',
  // AFLDB-ISSUE-293 — a refused rekey, then the same fixture applied once its cause is gone.
  healBefore: '2093-05-16T00:00:00Z',
  healRefused: '2093-05-17T00:00:00Z',
  healApplied: '2093-05-18T00:00:00Z',
} as const;

type Ids122 = {
  linkedPlayerId: number;
  debutPlayerId: number;
  adminUserId: number;
};

let ids122: Ids122;
let createdAdmin122 = false;

/* -- fixtures ------------------------------------------------------- */

function payload122(over: Record<string, JsonValue> = {}): JsonValue {
  return {
    issue122_fixture: true,
    season: SEASON122,
    round_code: '1',
    match_date: '2093-04-04',
    home_team_raw: 'Issue122 Home',
    away_team_raw: 'Issue122 Away',
    home_goals: 15, home_behinds: 10, home_points: 100,
    away_goals: 10, away_behinds: 12, away_points: 72,
    margin: 28,
    ...over,
  };
}

/**
 * The `matches` + `match_period_scores` proposal. Every arithmetic identity
 * the canonical CHECK constraints enforce holds: 6*15+10 = 100, 6*10+12 = 72,
 * |100-72| = 28, and each quarter reconciles the same way.
 */
function projection122(
  matchKey: string, over: Record<string, JsonValue> = {},
): JsonValue {
  return {
    match_key: matchKey,
    season: SEASON122,
    round_code: '1',
    round_number: 1,
    round_type: 'home_and_away',
    is_final: false,
    match_date: '2093-04-04',
    match_time: '3:20 PM',
    // Mapped by no venue, on purpose (§7.3): venue_id stays NULL and
    // venue_raw carries the real string. No venues row is ever created.
    venue_raw: VENUE_RAW122,
    home_club_hist: fixtures.homeClubHist,
    away_club_hist: fixtures.awayClubHist,
    home_goals: 15, home_behinds: 10, home_score: 100,
    away_goals: 10, away_behinds: 12, away_score: 72,
    result: 'home_win', winner_club_hist: fixtures.homeClubHist, margin: 28,
    attendance: 31000, attendance_status: 'complete', attendance_source_key: 'afltables',
    period_scores: [
      { side: 'home', period: 1, goals: 3, behinds: 2, points: 20 },
      { side: 'away', period: 1, goals: 2, behinds: 3, points: 15 },
      { side: 'home', period: 2, goals: 7, behinds: 5, points: 47 },
      { side: 'away', period: 2, goals: 5, behinds: 6, points: 36 },
    ],
    ...over,
  };
}

function playerPayload122(url: string, over: Record<string, JsonValue> = {}): JsonValue {
  return {
    issue122_fixture: true,
    url,
    match_key: KEY_A,
    season: SEASON122,
    round_code: '1',
    playing_for_raw: 'Issue122 Away',
    ...over,
  };
}

function statsWith(over: Record<string, JsonValue> = {}): JsonValue {
  const stats: Record<string, JsonValue> = {};
  for (const column of [
    'kicks', 'marks', 'handballs', 'disposals', 'goals', 'behinds', 'hitouts',
    'tackles', 'rebounds', 'inside_50s', 'clearances', 'clangers', 'frees_for',
    'frees_against', 'contested', 'uncontested', 'contested_marks',
    'marks_inside_50', 'one_percenters', 'bounces', 'goal_assists',
  ]) stats[column] = 5;
  // NA. AFL Tables publishes no votes until the count, so no
  // brownlow_round_votes target exists at all — never a zero, never a filler.
  stats.brownlow_votes = null;
  return { ...stats, ...over } as JsonValue;
}

function playerProjection122(url: string, over: Record<string, JsonValue> = {}): JsonValue {
  const stats = statsWith();
  return {
    url,
    afltables_id: null,
    match_key: KEY_A,
    season: SEASON122,
    round_code: '1',
    round_number: 1,
    is_final: false,
    club_hist: fixtures.awayClubHist,
    career_game_no: 12,
    jumper_number: '9',
    stats,
    brownlow_round_vote: null,
    ...over,
  };
}

type MatchSpec = {
  recordId: string;
  matchKey: string;
  scope: string;
  payloadOver?: Record<string, JsonValue>;
  projectionOver?: Record<string, JsonValue>;
};

type PlayerSpec = {
  recordId: string;
  url: string;
  payloadOver?: Record<string, JsonValue>;
  projectionOver?: Record<string, JsonValue>;
};

/**
 * A bundle over exactly the records a test names, enumerated in exactly the
 * scopes those records occupy.
 *
 * Every enumeration is `complete`, so each run sweeps its own scopes and only
 * its own: a test that names no player record enumerates no player scope, and
 * a scope this bundle never mentions can never be swept.
 */
function bundle122(spec: {
  matches?: readonly MatchSpec[];
  players?: readonly PlayerSpec[];
} = {}): SettleBundle {
  const matches = spec.matches
    ?? [{ recordId: MATCH_A, matchKey: KEY_A, scope: SCOPE122 }];
  const players = spec.players ?? [
    { recordId: LINKED_RECORD, url: LINKED_URL },
    { recordId: DEBUT_RECORD, url: DEBUT_URL },
  ];

  const records: JsonValue[] = [
    ...matches.map((match) => ({
      family: 'afltables.match',
      scope_key: match.scope,
      external_record_id: match.recordId,
      payload: payload122({ issue122_record: match.recordId, ...match.payloadOver }),
      observed_columns: [...(matchContract.knownColumns ?? [])],
      projection: projection122(match.matchKey, match.projectionOver),
      rejection: null,
    })),
    ...players.map((player) => ({
      family: 'afltables.player_match_stats',
      scope_key: SCOPE122,
      external_record_id: player.recordId,
      payload: playerPayload122(player.url, player.payloadOver),
      observed_columns: [...(playerContract.knownColumns ?? [])],
      projection: playerProjection122(player.url, player.projectionOver),
      rejection: null,
    })),
  ] as JsonValue[];

  const matchScopes = [...new Set(matches.map((match) => match.scope))];
  const enumerations: JsonValue[] = matchScopes.map((scope) => ({
    family: 'afltables.match',
    scope_key: scope,
    complete: true,
    incomplete_reason: null,
    external_record_ids: matches
      .filter((match) => match.scope === scope)
      .map((match) => match.recordId),
  }));
  if (players.length > 0) {
    enumerations.push({
      family: 'afltables.player_match_stats',
      scope_key: SCOPE122,
      complete: true,
      incomplete_reason: null,
      external_record_ids: players.map((player) => player.recordId),
    });
  }

  return validateSettleBundle({
    raw: {
      bundle_contract_version: 1,
      generated_by: 'tools/migration/import_fitzroy_core.py',
      snapshot_label: LABEL122,
      manifest_path: `docs/rebuild-manifests/afltables_fitzroy_core/${LABEL122}.json`,
      manifest_sha256: MANIFEST_SHA,
      acquisition_kind: 'in_season_partial',
      season: SEASON122,
      fitzroy_version: '1.8.0',
      enumerations,
      records,
      unkeyed_rejections: [],
      counts: {
        matches: matches.length,
        player_match_rows: players.length,
        rejections: 0,
        unkeyed_rejections: 0,
      },
    } as JsonValue,
    expectedSnapshotLabel: LABEL122,
    actualManifestSha256: MANIFEST_SHA,
    inProgressSeasons: [SEASON122],
    registry,
  });
}

/**
 * One settle run with the AUTOMATIC path on.
 *
 * `manualAuthorityLoader` defaults to the real `data_overrides`-backed
 * provider. A test may hand in a deliberately permissive one to prove the
 * applier does NOT trust the run-level snapshot — that is the S2 race S3/S4
 * recorded as binding on this stage, and the only honest way to prove the
 * re-read inside the savepoint is load-bearing.
 */
async function apply122(
  bundle: SettleBundle,
  observedAt: string,
  over: {
    apply?: boolean;
    autoApply?: boolean;
    manualAuthorityLoader?: (
      tx: postgres.TransactionSql,
    ) => Promise<ManualAuthorityProvider>;
    /** AFLDB-ISSUE-274 §19: a scenario-owned connection, so it can be stopped on its own. */
    client?: typeof sql;
  } = {},
): Promise<SettleRunResult> {
  return runSettleAfltables(over.client ?? sql, {
    bundle,
    registry,
    apply: over.apply ?? true,
    autoApply: over.autoApply ?? true,
    inProgressSeasons: [SEASON122],
    manualAuthority: UNAVAILABLE_MANUAL_AUTHORITY,
    manualAuthorityLoader: over.manualAuthorityLoader
      ?? ((tx) => loadManualAuthority(tx, SEASON122)),
    observedAt,
  });
}

/* -- readers -------------------------------------------------------- */

type MatchRow = {
  id: number; homeScore: number; awayScore: number; attendance: number | null;
  attendanceStatus: string; attendanceSourceId: number | null;
  venueId: number | null; venueRaw: string; roundNumber: number | null;
  sourceId: number | null; sourceRecordId: string | null; importBatchId: string | null;
};

async function matchRow122(matchKey: string): Promise<MatchRow | undefined> {
  const [row] = await sql<MatchRow[]>`
    SELECT id::int AS id, home_score AS "homeScore", away_score AS "awayScore",
           attendance, attendance_status AS "attendanceStatus",
           attendance_source_id::int AS "attendanceSourceId",
           venue_id::int AS "venueId", venue_raw AS "venueRaw",
           round_number::int AS "roundNumber",
           source_id::int AS "sourceId", source_record_id AS "sourceRecordId",
           import_batch_id::text AS "importBatchId"
      FROM matches WHERE match_key = ${matchKey}
  `;
  return row;
}

type LedgerRow = {
  family: string; externalRecordId: string; sourceVersionSeq: number;
  targetTable: string; targetKey: JsonValue; verb: string;
  previousValues: JsonValue | null; newValues: JsonValue;
  importBatchId: string; sourceId: number;
};

async function ledger122(): Promise<LedgerRow[]> {
  const rows = await sql<LedgerRow[]>`
    SELECT family, external_record_id AS "externalRecordId",
           source_version_seq AS "sourceVersionSeq", target_table AS "targetTable",
           target_key AS "targetKey", verb,
           previous_values AS "previousValues", new_values AS "newValues",
           import_batch_id::text AS "importBatchId", source_id::int AS "sourceId"
      FROM canonical_applications
     WHERE external_record_id LIKE ${`${PREFIX122}%`}
     ORDER BY id
  `;
  return [...rows];
}

type PeriodRow122 = {
  clubId: number; period: number; goals: number | null; behinds: number | null;
  points: number | null; sourceId: number | null; sourceRecordId: string | null;
};

async function periods122(matchId: number): Promise<PeriodRow122[]> {
  const rows = await sql<PeriodRow122[]>`
    SELECT club_id::int AS "clubId", period::int AS period, goals, behinds, points,
           source_id::int AS "sourceId", source_record_id AS "sourceRecordId"
      FROM match_period_scores WHERE match_id = ${matchId}
     ORDER BY club_id, period
  `;
  return [...rows];
}

type StatsRow122 = {
  matchId: number; clubId: number; kicks: number | null; careerGameNo: number | null;
  jumperNumber: string | null; brownlowVotes: number | null;
  sourceId: number | null; sourceRecordId: string | null;
};

async function stats122(playerId: number): Promise<StatsRow122[]> {
  const rows = await sql<StatsRow122[]>`
    SELECT match_id::int AS "matchId", club_id::int AS "clubId", kicks,
           career_game_no::int AS "careerGameNo", jumper_number AS "jumperNumber",
           brownlow_votes::int AS "brownlowVotes",
           source_id::int AS "sourceId", source_record_id AS "sourceRecordId"
      FROM player_match_stats WHERE player_id = ${playerId}
  `;
  return [...rows];
}

type VoteRow122 = {
  playerId: number; roundNumber: number; played: boolean; votes: number | null;
  sourceId: number | null; sourceRecordId: string | null;
};

async function votes122(): Promise<VoteRow122[]> {
  const rows = await sql<VoteRow122[]>`
    SELECT player_id::int AS "playerId", round_number::int AS "roundNumber",
           played, votes::int AS votes,
           source_id::int AS "sourceId", source_record_id AS "sourceRecordId"
      FROM brownlow_round_votes WHERE season = ${SEASON122}
     ORDER BY player_id, round_number
  `;
  return [...rows];
}

async function candidates122(): Promise<CandidateRow[]> {
  const rows = await sql<CandidateRow[]>`
    SELECT external_record_id AS "externalRecordId", target_table AS "targetTable",
           verb, status, source_version_seq AS "sourceVersionSeq",
           created_by_batch_id AS "createdByBatchId"
      FROM promotion_candidates
     WHERE external_record_id LIKE ${`${PREFIX122}%`}
  `;
  return [...rows].sort(byRecordThenTarget);
}

type IssueRow122 = {
  issueType: string; issueKey: string; entityType: string; severity: string;
  resolvedAt: string | null; details: Record<string, JsonValue>;
};

async function issues122(): Promise<IssueRow122[]> {
  const rows = await sql<IssueRow122[]>`
    SELECT issue_type AS "issueType", issue_key AS "issueKey",
           entity_type AS "entityType", severity::text AS severity,
           resolved_at::text AS "resolvedAt", details
      FROM data_issues WHERE issue_key LIKE ${`%${PREFIX122}%`}
     ORDER BY issue_key
  `;
  return [...rows];
}

/* -- cleanup -------------------------------------------------------- */

/**
 * Remove every row this suite can have committed, canonical rows included, in
 * dependency-safe order. Run as a pre-clean as well as teardown: an
 * interrupted earlier run leaves committed rows behind that `afterAll` alone
 * cannot undo.
 */
async function cleanup122(client: postgres.Sql): Promise<void> {
  const like = `${PREFIX122}%`;
  // AFLDB-ISSUE-257 F-S9-03: that suite's match keys MUST begin with the season (a
  // durable-authority key is `<match_key>|<identity>`, season-prefixed), and its
  // match record id is its match key, so none of these rows match `like`. `|` is
  // not a LIKE wildcard. Every statement is a no-op when that suite never ran.
  const keyLike = `${SEASON122}|${PREFIX122}%`;
  await client`DELETE FROM canonical_applications WHERE external_record_id LIKE ${keyLike}`;
  await client`DELETE FROM staging.afltables_match WHERE external_record_id LIKE ${keyLike}`;
  await client`DELETE FROM promotion_candidates WHERE external_record_id LIKE ${keyLike}`;
  await client`DELETE FROM import_rejections WHERE source_record_id LIKE ${keyLike}`;
  await client`
    DELETE FROM data_overrides
     WHERE entity_type = 'player_match_stats' AND entity_key LIKE ${keyLike}
  `;
  // Before import_batches and the spine it references.
  await client`DELETE FROM canonical_applications WHERE external_record_id LIKE ${like}`;
  await client`DELETE FROM staging.afltables_match WHERE external_record_id LIKE ${like}`;
  await client`DELETE FROM staging.afltables_player_match WHERE external_record_id LIKE ${like}`;
  await client`DELETE FROM promotion_candidates WHERE external_record_id LIKE ${like}`;
  await client`DELETE FROM import_rejections WHERE source_record_id LIKE ${like}`;
  await client`DELETE FROM data_issues WHERE issue_key LIKE ${`%${PREFIX122}%`}`;
  await client`
    DELETE FROM data_overrides WHERE entity_type = 'matches' AND entity_key LIKE ${like}
  `;
  await client`
    DELETE FROM staging.external_current_matches WHERE external_game_id LIKE ${like}
  `;
  // Canonical facts, children first. match_period_scores cascades from matches.
  await client`DELETE FROM brownlow_round_votes WHERE season = ${SEASON122}`;
  await client`
    DELETE FROM player_match_stats
     WHERE player_id IN (SELECT id FROM players WHERE slug LIKE ${`${SLUG122}%`})
  `;
  // S6: the derived rows the end-of-run recompute writes for this season and
  // for this suite's players. They reference seasons and players, so they go
  // before both. Every statement is a no-op when the recompute never ran.
  await client`DELETE FROM club_seasons WHERE season = ${SEASON122}`;
  for (const table of [
    'player_clubs', 'player_club_season_stats', 'player_season_stats', 'player_career_stats',
  ]) {
    await client`
      DELETE FROM ${client(table)}
       WHERE player_id IN (SELECT id FROM players WHERE slug LIKE ${`${SLUG122}%`})
    `;
  }
  await client`DELETE FROM matches WHERE match_key LIKE ${like}`;
  await client`DELETE FROM matches WHERE match_key LIKE ${keyLike}`;
  await client`DELETE FROM staging.source_records WHERE external_record_id LIKE ${like}`;
  await client`DELETE FROM staging.source_records WHERE external_record_id LIKE ${keyLike}`;
  await client`DELETE FROM staging.source_record_versions WHERE external_record_id LIKE ${like}`;
  await client`DELETE FROM staging.source_record_versions WHERE external_record_id LIKE ${keyLike}`;
  await client`
    DELETE FROM staging.source_payloads WHERE raw_payload->>'issue122_fixture' IS NOT NULL
  `;
  await client`DELETE FROM external_identities WHERE external_id LIKE ${like}`;
  await client`DELETE FROM players WHERE slug LIKE ${`${SLUG122}%`}`;
  await client`DELETE FROM import_batches WHERE notes LIKE ${`%${LABEL122}%`}`;
  // AFLDB-ISSUE-131 §8: the repair tool stamps its own batch, whose notes name
  // the issue and the season rather than this suite's snapshot label.
  await client`
    DELETE FROM import_batches
     WHERE tool = 'repair-match-rekeys.ts' AND notes LIKE ${`%season=${SEASON122}%`}
  `;
  // AFLDB-ISSUE-265 §24: the S6 block's committed `--apply` batches, by the ids THIS process recorded, each
  // re-proved by tool, target, status and exact notes. Never by label (see LABEL_S6). It runs after every
  // statement above because those delete the rows that cite a batch. A pre-clean has recorded nothing, so
  // it removes nothing; an interrupted earlier run's batches are left for the census to report.
  let s6BatchProblem: string | null = null;
  if (s6CommittedBatchIds.length > 0) {
    const recorded = [...s6CommittedBatchIds];
    const removed = await client<{ id: string }[]>`
      DELETE FROM import_batches
       WHERE id = ANY(${recorded}::bigint[])
         AND tool = 'settle-afltables.ts'
         AND target_table = 'staging.source_record_versions'
         AND status = 'completed'
         AND notes = ${S6_BATCH_NOTES}
      RETURNING id::text AS id
    `;
    if (removed.length === recorded.length) s6CommittedBatchIds.length = 0;
    else {
      s6BatchProblem = `S6 teardown removed ${removed.length} of ${recorded.length} recorded batch(es) `
        + `[${recorded.join(', ')}]; removed [${removed.map((r) => r.id).join(', ')}]`;
    }
  }
  await client`DELETE FROM seasons WHERE year = ${SEASON122}`;
  if (s6BatchProblem !== null) throw new Error(s6BatchProblem);
}

// AFLDB-ISSUE-412: ordered scenario steps, as for ISSUE-099 above.
describe('AFLDB-ISSUE-122 S5 — the canonical applier', { shuffle: false }, () => {
  beforeAll(async () => {
    await cleanup122(sql);

    await sql`
      INSERT INTO seasons (year, league, status)
      VALUES (${SEASON122}, 'AFL', 'in_progress'::season_status)
      ON CONFLICT (year) DO NOTHING
    `;

    // FAIL CLOSED. This suite creates every canonical row on its own keys; a
    // row already sitting on one is an unknown row, and adopting or
    // overwriting it would corrupt someone else's data.
    const collisions = await sql<{ matchKey: string }[]>`
      SELECT match_key AS "matchKey" FROM matches WHERE match_key LIKE ${`${PREFIX122}%`}
    `;
    if (collisions.length > 0) {
      throw new Error(
        `Refusing to run: matches rows already exist on ISSUE-122 fixture keys `
        + `(${collisions.map((row) => row.matchKey).join(', ')}). Remove them deliberately.`,
      );
    }

    const [linked] = await sql<{ id: number }[]>`
      INSERT INTO players (display_name, sort_name, search_name, slug)
      VALUES ('Issue122 Linked', 'Linked, Issue122', 'issue122 linked',
              ${`${SLUG122}linked`})
      RETURNING id::int AS id
    `;
    const [debut] = await sql<{ id: number }[]>`
      INSERT INTO players (display_name, sort_name, search_name, slug)
      VALUES ('Issue122 Debutant', 'Debutant, Issue122', 'issue122 debutant',
              ${`${SLUG122}debut`})
      RETURNING id::int AS id
    `;
    // ONLY the linked player has an identity mapping. The debutant is the
    // §9.4 case: real source identity, no canonical referent, and no source
    // may create one.
    await sql`
      INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
      VALUES (${fixtures.sourceId}, ${LINKED_URL}, ${linked.id}, 'unique',
              'afltables_profile_url')
    `;

    const [existingAdmin] = await sql<{ id: number }[]>`
      SELECT id::int AS id FROM auth_users ORDER BY id LIMIT 1
    `;
    let adminUserId: number;
    if (existingAdmin) {
      adminUserId = existingAdmin.id;
    } else {
      const [created] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role)
        VALUES ('issue122-apply-test@example.test', 'admin')
        RETURNING id::int AS id
      `;
      adminUserId = created.id;
      createdAdmin122 = true;
    }

    ids122 = {
      linkedPlayerId: linked.id,
      debutPlayerId: debut.id,
      adminUserId,
    };
  });

  afterAll(async () => {
    await cleanupGate.removeFixtures('the ISSUE-122 fixtures and the created admin', async () => {
      await cleanup122(sql);
      if (createdAdmin122) {
        await sql`DELETE FROM auth_users WHERE id = ${ids122.adminUserId}`;
      }
    });
  });

  /* ---------------------------------------------------------------- *
   * §17.17 — the dry run still writes nothing
   * ---------------------------------------------------------------- */

  it('runs the whole automatic path in --dry-run and leaves no canonical row', async () => {
    const result = await apply122(bundle122(), T122.dryRun, { apply: false });

    expect(result.applied).toBe(false);
    // The gates all passed and the writers all ran: the counters prove the
    // path executed rather than being skipped.
    expect(result.counters.canonicalRowsInserted).toBeGreaterThan(0);
    expect(result.counters.canonicalApplicationsLogged).toBeGreaterThan(0);

    // And every one of them was rolled back.
    expect(await matchRow122(KEY_A)).toBeUndefined();
    expect(await ledger122()).toEqual([]);
    expect(await stats122(ids122.linkedPlayerId)).toEqual([]);
    expect(await candidates122()).toEqual([]);
  });

  /* ---------------------------------------------------------------- *
   * §17.1, .5, .6, .7, .8, .9, .21 — the unattended first apply
   * ---------------------------------------------------------------- */

  it('makes a new completed AFL Tables match canonical with no human action', async () => {
    const result = await apply122(bundle122(), T122.applyFirst);

    expect(result.applied).toBe(true);
    // One matches row, four period rows, one player_match_stats row.
    expect(result.counters.canonicalRowsInserted).toBe(6);
    expect(result.counters.canonicalRowsUpdated).toBe(0);
    expect(result.counters.canonicalApplicationsLogged).toBe(3);
    expect(result.counters.canonicalApplyFailures).toBe(0);
    expect(result.counters.canonicalRetryApplied).toBe(0);

    const match = await matchRow122(KEY_A);
    expect(match).toBeDefined();
    expect({
      homeScore: match?.homeScore,
      awayScore: match?.awayScore,
      attendance: match?.attendance,
      attendanceStatus: match?.attendanceStatus,
      venueId: match?.venueId,
      venueRaw: match?.venueRaw,
    }).toEqual({
      homeScore: 100,
      awayScore: 72,
      attendance: 31000,
      // A figure exists, so it is complete and cites its source.
      attendanceStatus: 'complete',
      // §7.3: unmapped is not a failure. NULL id, real raw string, no venues
      // row created and never the literal 'Unknown'.
      venueId: null,
      venueRaw: VENUE_RAW122,
    });
    // The provenance quartet, stamped by the applier.
    expect({
      sourceId: match?.sourceId,
      sourceRecordId: match?.sourceRecordId,
      attendanceSourceId: match?.attendanceSourceId,
      batch: match?.importBatchId,
    }).toEqual({
      sourceId: fixtures.sourceId,
      sourceRecordId: MATCH_A,
      attendanceSourceId: fixtures.sourceId,
      batch: String(result.batchId),
    });

    // §17.5 — the period set landed WITH the match, cumulative as published.
    const periods = await periods122(match?.id as number);
    expect(periods.map((row) => ({
      clubId: row.clubId, period: row.period, goals: row.goals, points: row.points,
    }))).toEqual([
      { clubId: fixtures.homeClubId, period: 1, goals: 3, points: 20 },
      { clubId: fixtures.homeClubId, period: 2, goals: 7, points: 47 },
      { clubId: fixtures.awayClubId, period: 1, goals: 2, points: 15 },
      { clubId: fixtures.awayClubId, period: 2, goals: 5, points: 36 },
    ]);
    expect(new Set(periods.map((row) => row.sourceId))).toEqual(new Set([fixtures.sourceId]));
    expect(new Set(periods.map((row) => row.sourceRecordId))).toEqual(new Set([MATCH_A]));

    // §17.7 — the resolved player landed.
    const linkedStats = await stats122(ids122.linkedPlayerId);
    expect(linkedStats).toHaveLength(1);
    expect({
      matchId: linkedStats[0].matchId,
      clubId: linkedStats[0].clubId,
      kicks: linkedStats[0].kicks,
      careerGameNo: linkedStats[0].careerGameNo,
      jumperNumber: linkedStats[0].jumperNumber,
      // Not proposed by this target and therefore never written here.
      brownlowVotes: linkedStats[0].brownlowVotes,
      sourceId: linkedStats[0].sourceId,
      sourceRecordId: linkedStats[0].sourceRecordId,
    }).toEqual({
      matchId: match?.id,
      clubId: fixtures.awayClubId,
      kicks: 5,
      // S6: derived-owned. The applier never writes `career_game_no`; the
      // end-of-run recompute numbers it from AFLDB's own rows, and this is
      // the player's first match here (the projection's 12 is corroboration
      // at most). See DERIVED_OWNED_FIELDS in settle-afltables.ts.
      careerGameNo: 1,
      jumperNumber: '9',
      brownlowVotes: null,
      sourceId: fixtures.sourceId,
      sourceRecordId: LINKED_RECORD,
    });

    // §17.7 / SC4 — ONE debutant blocks neither the match nor the other
    // player. The match landed, the linked player landed, and the debutant
    // alone is in the exception queue.
    expect(await stats122(ids122.debutPlayerId)).toEqual([]);

    // §17.8 — NA is not zero: no Brownlow row exists at all, which is the
    // correct in-season outcome rather than a defect.
    expect(await votes122()).toEqual([]);

    // §17.21 / §5.2 — a successfully applied target creates NO candidate. The
    // only pending row is the debutant's genuine exception.
    expect(await candidates122()).toEqual([{
      externalRecordId: DEBUT_RECORD,
      targetTable: 'player_match_stats',
      verb: 'unresolved_identity',
      status: 'pending',
      sourceVersionSeq: 1,
      createdByBatchId: result.batchId,
    }]);

    // §12 — three ledger rows, one per applied target, all bound to the exact
    // evidence version and the exact batch.
    const ledger = await ledger122();
    expect(ledger.map((row) => ({
      family: row.family,
      record: row.externalRecordId,
      target: row.targetTable,
      verb: row.verb,
      seq: row.sourceVersionSeq,
      batch: row.importBatchId,
      previous: row.previousValues,
    }))).toEqual([
      { family: 'match', record: MATCH_A, target: 'matches', verb: 'insert', seq: 1,
        batch: String(result.batchId), previous: null },
      { family: 'match', record: MATCH_A, target: 'match_period_scores', verb: 'insert',
        seq: 1, batch: String(result.batchId), previous: null },
      { family: 'player_match_stats', record: LINKED_RECORD, target: 'player_match_stats',
        verb: 'insert', seq: 1, batch: String(result.batchId), previous: null },
    ]);
    expect(ledger[0].targetKey).toEqual({ match_key: KEY_A });
    expect((ledger[0].newValues as Record<string, JsonValue>).venue_id).toBeNull();
    expect(ledger[2].targetKey).toEqual({
      player_id: ids122.linkedPlayerId, match_id: match?.id,
    });
  });

  /* ---------------------------------------------------------------- *
   * §17.2 / SC3 — the identical rerun
   * ---------------------------------------------------------------- */

  it('reruns the identical bundle as a total no-op: no canonical write, no ledger row',
    async () => {
      const beforeLedger = await ledger122();
      const beforeMatch = await matchRow122(KEY_A);
      const beforeCandidates = await candidates122();

      const result = await apply122(bundle122(), T122.rerun);

      expect(result.counters.canonicalRowsInserted).toBe(0);
      expect(result.counters.canonicalRowsUpdated).toBe(0);
      expect(result.counters.canonicalApplicationsLogged).toBe(0);
      expect(result.counters.canonicalRetryApplied).toBe(0);
      // Every observation was unchanged, so nothing even reached a gate.
      expect(result.counters.versionsAppended).toBe(0);

      expect(await ledger122()).toEqual(beforeLedger);
      expect(await matchRow122(KEY_A)).toEqual(beforeMatch);
      expect(await candidates122()).toEqual(beforeCandidates);
    });

  /* ---------------------------------------------------------------- *
   * §17.3, .21 — an upstream correction, and the moot pending candidate
   * ---------------------------------------------------------------- */

  it('applies an AFL-Tables-owned correction as exactly one update ledger row', async () => {
    const before = await matchRow122(KEY_A);

    // §5.2 / F7: a pending candidate raised earlier for the SAME target. It
    // must be left pending — never machine-retired, never marked accepted.
    await sql`
      INSERT INTO promotion_candidates (
        source_id, family, external_record_id, source_version_seq, verb, season,
        target_table, target_id, proposed_fields, baseline_canonical_hash,
        agreeing_groups, disagreeing_groups, created_by_batch_id
      ) VALUES (
        ${fixtures.sourceId}, 'match', ${MATCH_A}, 1, 'corrected', ${SEASON122},
        'matches', ${before?.id as number}, ${sql.json({ attendance: 1 } as never)},
        ${'b'.repeat(64)}, ${[]}::text[], ${[]}::text[], ${fixtures.batchId}
      )
    `;

    const result = await apply122(
      bundle122({
        matches: [{
          recordId: MATCH_A, matchKey: KEY_A, scope: SCOPE122,
          payloadOver: { attendance: 32500 },
          projectionOver: { attendance: 32500 },
        }],
      }),
      T122.correction,
    );

    expect(result.counters.canonicalRowsInserted).toBe(0);
    expect(result.counters.canonicalRowsUpdated).toBe(1);
    expect(result.counters.canonicalApplicationsLogged).toBe(1);
    expect(result.counters.candidatesMootLeftPending).toBeGreaterThanOrEqual(1);

    expect((await matchRow122(KEY_A))?.attendance).toBe(32500);

    const ledger = await ledger122();
    const updates = ledger.filter((row) => row.verb === 'update');
    expect(updates).toHaveLength(1);
    expect({
      target: updates[0].targetTable,
      seq: updates[0].sourceVersionSeq,
      previous: updates[0].previousValues,
      next: updates[0].newValues,
    }).toEqual({
      target: 'matches',
      seq: 2,
      // Exactly the prior values of exactly the fields that moved.
      previous: { attendance: 31000 },
      next: { attendance: 32500 },
    });

    // The moot candidate is still pending and was never accepted, and no
    // second candidate was stacked on top of it.
    const mine = (await candidates122())
      .filter((row) => row.externalRecordId === MATCH_A && row.targetTable === 'matches');
    expect(mine.map((row) => ({ status: row.status, verb: row.verb })))
      .toEqual([{ status: 'pending', verb: 'corrected' }]);
  });

  /* ---------------------------------------------------------------- *
   * §17.4 — A -> B -> A
   * ---------------------------------------------------------------- */

  it('records A -> B -> A as three versions over two payloads and TWO update ledger rows',
    async () => {
      const result = await apply122(bundle122(), T122.revert);

      expect(result.counters.canonicalRowsUpdated).toBe(1);
      expect(result.counters.payloadsReused).toBeGreaterThanOrEqual(1);
      expect((await matchRow122(KEY_A))?.attendance).toBe(31000);

      const [spine] = await sql<{ versionSeq: number }[]>`
        SELECT current_version_seq AS "versionSeq" FROM staging.source_records
         WHERE source_id = ${fixtures.sourceId} AND family = 'match'
           AND external_record_id = ${MATCH_A}
      `;
      expect(spine.versionSeq).toBe(3);
      const [payloads] = await sql<{ n: number }[]>`
        SELECT count(DISTINCT v.payload_hash)::int AS n
          FROM staging.source_record_versions v
         WHERE v.source_id = ${fixtures.sourceId} AND v.family = 'match'
           AND v.external_record_id = ${MATCH_A}
      `;
      expect(payloads.n).toBe(2);

      // The canonical value returned to A, and BOTH mutations are on the
      // record: source history append and canonical value mutation are
      // different facts and are both kept.
      const updates = (await ledger122())
        .filter((row) => row.targetTable === 'matches' && row.verb === 'update');
      expect(updates.map((row) => [row.previousValues, row.newValues])).toEqual([
        [{ attendance: 31000 }, { attendance: 32500 }],
        [{ attendance: 32500 }, { attendance: 31000 }],
      ]);
    });

  /* ---------------------------------------------------------------- *
   * §17.20 / §9.3 — retry after identity resolution
   * ---------------------------------------------------------------- */

  it('lands a debutant on an IDENTICAL payload once the identity is resolved', async () => {
    // The administrator resolves the identity between runs. Nothing about the
    // source changed, so `reconcile()` will answer `unchanged` and propose
    // nothing; only the canonical target state moved.
    await sql`
      INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
      VALUES (${fixtures.sourceId}, ${DEBUT_URL}, ${ids122.debutPlayerId}, 'unique',
              'afltables_profile_url')
    `;

    const beforeLedger = await ledger122();
    const beforeMatch = await matchRow122(KEY_A);

    const result = await apply122(bundle122(), T122.retry);

    // Exactly one write, and it is the retry.
    expect(result.counters.canonicalRowsInserted).toBe(1);
    expect(result.counters.canonicalRowsUpdated).toBe(0);
    expect(result.counters.canonicalApplicationsLogged).toBe(1);
    expect(result.counters.canonicalRetryApplied).toBe(1);
    // The payload did not move for ANY record.
    expect(result.counters.versionsAppended).toBe(0);

    const debutStats = await stats122(ids122.debutPlayerId);
    expect(debutStats).toHaveLength(1);
    expect(debutStats[0].sourceRecordId).toBe(DEBUT_RECORD);

    // Everything unrelated produced zero writes.
    expect(await matchRow122(KEY_A)).toEqual(beforeMatch);
    const added = (await ledger122()).slice(beforeLedger.length);
    expect(added.map((row) => ({
      record: row.externalRecordId, target: row.targetTable, verb: row.verb,
    }))).toEqual([
      { record: DEBUT_RECORD, target: 'player_match_stats', verb: 'insert' },
    ]);

    // F7 again: the debutant's own earlier exception candidate is left
    // pending rather than machine-retired.
    expect((await candidates122())
      .filter((row) => row.externalRecordId === DEBUT_RECORD)
      .map((row) => row.status)).toEqual(['pending']);
  });

  /* ---------------------------------------------------------------- *
   * §17.8 — the Brownlow grain
   * ---------------------------------------------------------------- */

  it('writes a published Brownlow vote at the round grain and nothing else', async () => {
    const [seasonVotesBefore] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM brownlow_season_votes
    `;
    const beforeStats = await stats122(ids122.linkedPlayerId);

    const result = await apply122(
      bundle122({
        players: [
          {
            recordId: LINKED_RECORD, url: LINKED_URL,
            payloadOver: { brownlow_votes: 3 },
            projectionOver: {
              // Migration 076's afltables_player_match_brownlow_row_ck makes
              // "a polled round carrying no vote" unrepresentable, so the
              // per-match statistic moves with the round grain.
              stats: statsWith({ brownlow_votes: 3 }),
              brownlow_round_vote: {
                season: SEASON122, round_number: 1, votes: 3,
              } as unknown as JsonValue,
            },
          },
          { recordId: DEBUT_RECORD, url: DEBUT_URL },
        ],
      }),
      T122.brownlow,
    );

    expect(result.counters.canonicalRowsInserted).toBe(1);
    expect(result.counters.canonicalRowsUpdated).toBe(0);

    expect(await votes122()).toEqual([{
      playerId: ids122.linkedPlayerId,
      roundNumber: 1,
      // A row exists only where a vote was published, so `played` is only
      // ever true here. No filler row is ever manufactured.
      played: true,
      votes: 3,
      sourceId: fixtures.sourceId,
      sourceRecordId: LINKED_RECORD,
    }]);

    // brownlow_season_votes is untouched: no season total is derived from a
    // partial round set (AFLDB-ISSUE-113 owns that table).
    const [seasonVotesAfter] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM brownlow_season_votes
    `;
    expect(seasonVotesAfter.n).toBe(seasonVotesBefore.n);

    // `brownlow_votes` is not in the player_match_stats proposed field set, so
    // one observation never writes the same fact to two targets.
    expect(await stats122(ids122.linkedPlayerId)).toEqual(beforeStats);

    const last = (await ledger122()).at(-1);
    expect({ target: last?.targetTable, verb: last?.verb, key: last?.targetKey }).toEqual({
      target: 'brownlow_round_votes',
      verb: 'insert',
      key: { season: SEASON122, player_id: ids122.linkedPlayerId, round_number: 1 },
    });
  });

  /* ---------------------------------------------------------------- *
   * §17.10 — an active human override, against a deliberately stale snapshot
   * ---------------------------------------------------------------- */

  it('refuses a mutation an active override covers, even when the run-level '
    + 'authority snapshot says clear', async () => {
    await sql`
      INSERT INTO data_overrides (
        entity_type, entity_key, field_group, override_values, admin_user_id, is_active
      ) VALUES (
        'matches', ${KEY_A}, 'score', ${sql.json({ home_goals: 15 } as never)},
        ${ids122.adminUserId}, true
      )
      ON CONFLICT (entity_type, entity_key, field_group) DO UPDATE
        SET is_active = true, override_values = EXCLUDED.override_values
    `;

    const before = await matchRow122(KEY_A);
    const beforeLedger = await ledger122();

    // 6*16+10 = 106, |106-72| = 34: every canonical CHECK still holds, so the
    // ONLY thing that can stop this write is the human decision.
    const scoreCorrection = {
      matches: [{
        recordId: MATCH_A, matchKey: KEY_A, scope: SCOPE122,
        payloadOver: { home_goals: 16, home_points: 106, margin: 34 },
        projectionOver: { home_goals: 16, home_score: 106, margin: 34 },
      }],
      players: [] as PlayerSpec[],
    };

    const result = await apply122(bundle122(scoreCorrection), T122.overrideBlocked, {
      // A deliberately permissive run-level snapshot — the S2 race made
      // concrete. `reconcile()` therefore raises a candidate, and the ONLY
      // thing that can still refuse the write is the applier re-reading
      // `data_overrides` inside the savepoint.
      manualAuthorityLoader: async () => () => 'clear',
    });

    expect(result.counters.canonicalRowsUpdated).toBe(0);
    expect(result.counters.canonicalApplicationsLogged).toBe(0);
    // Byte-identical, and no ledger row.
    expect(await matchRow122(KEY_A)).toEqual(before);
    expect(await ledger122()).toEqual(beforeLedger);

    // The exception path still ran: the reviewer sees the proposal.
    expect((await candidates122()).some(
      (row) => row.externalRecordId === MATCH_A && row.targetTable === 'matches'
        && row.status === 'pending',
    )).toBe(true);
  });

  it('applies the same correction once the override is deactivated', async () => {
    await sql`
      UPDATE data_overrides SET is_active = false
       WHERE entity_type = 'matches' AND entity_key = ${KEY_A} AND field_group = 'score'
    `;

    const result = await apply122(
      bundle122({
        matches: [{
          recordId: MATCH_A, matchKey: KEY_A, scope: SCOPE122,
          payloadOver: { home_goals: 16, home_points: 106, margin: 34 },
          projectionOver: { home_goals: 16, home_score: 106, margin: 34 },
        }],
        players: [],
      }),
      T122.overrideCleared,
    );

    // The payload did not move — this run re-offers the target on CANONICAL
    // state, which is §9.3's retry rule doing exactly what it is for.
    expect(result.counters.canonicalRowsUpdated).toBe(1);
    expect((await matchRow122(KEY_A))?.homeScore).toBe(106);
  });

  /* ---------------------------------------------------------------- *
   * §17.9 / SC6 — foreign-owned and source-less rows are never adopted
   * ---------------------------------------------------------------- */

  it('refuses a foreign-owned canonical row and never adopts it', async () => {
    await sql`
      INSERT INTO matches (
        match_key, season, round_code, round_number, round_type, is_final,
        match_date, venue_raw, home_club_id, away_club_id,
        home_goals, home_behinds, home_score, away_goals, away_behinds, away_score,
        result, winner_club_id, margin,
        attendance, attendance_status, attendance_source_id, source_id
      ) VALUES (
        ${KEY_FOREIGN}, ${SEASON122}, '1', 1, 'home_and_away'::round_type, false,
        '2093-04-04', ${VENUE_RAW122}, ${fixtures.homeClubId}, ${fixtures.awayClubId},
        15, 10, 100, 10, 12, 72,
        'home_win'::match_result, ${fixtures.homeClubId}, 28,
        20000, 'complete'::coverage_status, ${fixtures.providerSourceId},
        ${fixtures.providerSourceId}
      )
    `;
    const beforeLedger = await ledger122();

    const result = await apply122(
      bundle122({
        matches: [{
          recordId: MATCH_FOREIGN, matchKey: KEY_FOREIGN, scope: SCOPE_FOREIGN,
        }],
        players: [],
      }),
      T122.foreign,
    );

    expect(result.counters.canonicalRowsUpdated).toBe(0);
    expect(result.counters.foreignOwnedCollision).toBeGreaterThanOrEqual(1);
    const row = await matchRow122(KEY_FOREIGN);
    expect({ attendance: row?.attendance, owner: row?.sourceId })
      .toEqual({ attendance: 20000, owner: fixtures.providerSourceId });
    expect(await ledger122()).toEqual(beforeLedger);
    expect((await candidates122()).some(
      (candidate) => candidate.externalRecordId === MATCH_FOREIGN
        && candidate.verb === 'foreign_owned_collision',
    )).toBe(true);
  });

  it('refuses a source-less canonical row automatically while leaving it '
    + 'promotable by a human', async () => {
    // No provenance at all — the `createMatch()` / CSV-promote shape §7.2
    // proves the settle role cannot distinguish from a human-corrected row.
    await sql`
      INSERT INTO matches (
        match_key, season, round_code, round_number, round_type, is_final,
        match_date, venue_raw, home_club_id, away_club_id,
        home_goals, home_behinds, home_score, away_goals, away_behinds, away_score,
        result, winner_club_id, margin, attendance_status
      ) VALUES (
        ${KEY_SOURCELESS}, ${SEASON122}, '1', 1, 'home_and_away'::round_type, false,
        '2093-04-04', ${VENUE_RAW122}, ${fixtures.homeClubId}, ${fixtures.awayClubId},
        15, 10, 100, 10, 12, 72,
        'home_win'::match_result, ${fixtures.homeClubId}, 28,
        'not_collected'::coverage_status
      )
    `;
    const beforeLedger = await ledger122();

    const result = await apply122(
      bundle122({
        matches: [{
          recordId: MATCH_SOURCELESS, matchKey: KEY_SOURCELESS, scope: SCOPE_SOURCELESS,
        }],
        players: [],
      }),
      T122.sourceless,
    );

    expect(result.counters.canonicalRowsUpdated).toBe(0);
    expect(await ledger122()).toEqual(beforeLedger);
    const row = await matchRow122(KEY_SOURCELESS);
    // Untouched, and still unowned: NULL means "provenance unknown", never
    // "free to adopt".
    expect({ attendance: row?.attendance, owner: row?.sourceId })
      .toEqual({ attendance: null, owner: null });

    // The GENERIC gate is unchanged and still admits it, so a human can still
    // promote it through the reviewed queue. Only the unattended path is
    // narrowed — that divergence is the whole of E3.
    expect((await candidates122()).some(
      (candidate) => candidate.externalRecordId === MATCH_SOURCELESS
        && candidate.targetTable === 'matches'
        && candidate.verb === 'corrected'
        && candidate.status === 'pending',
    )).toBe(true);
  });

  /* ---------------------------------------------------------------- *
   * §17.11 / §9.1 — a write failure cannot leave a partial match family
   * ---------------------------------------------------------------- */

  it('rolls back the whole match family on a constraint violation and keeps going',
    async () => {
      const beforeLedger = await ledger122();

      // round_type 'home_and_away' with a NULL round_number passes migration
      // 076's staging projection — which carries no such rule — and violates
      // canonical `matches_round_number_ck`. The failure therefore happens
      // where this test needs it: inside the canonical savepoint.
      const result = await apply122(
        bundle122({
          matches: [
            {
              recordId: MATCH_BROKEN, matchKey: KEY_BROKEN, scope: SCOPE_BROKEN,
              projectionOver: { round_number: null },
            },
            { recordId: MATCH_OK, matchKey: KEY_OK, scope: SCOPE_BROKEN },
          ],
          players: [],
        }),
        T122.broken,
      );

      expect(result.counters.canonicalApplyFailures).toBe(1);

      // Neither the match nor its period scores survived: both or neither.
      expect(await matchRow122(KEY_BROKEN)).toBeUndefined();
      const [orphans] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM match_period_scores WHERE source_record_id = ${MATCH_BROKEN}
      `;
      expect(orphans.n).toBe(0);

      // No ledger row for the failed unit — a rolled-back attempt is not an
      // application (SC2).
      expect((await ledger122()).filter((row) => row.externalRecordId === MATCH_BROKEN))
        .toEqual([]);

      // The run continued: the sound match in the same bundle landed, with
      // its own ledger rows.
      const ok = await matchRow122(KEY_OK);
      expect(ok).toBeDefined();
      const added = (await ledger122()).slice(beforeLedger.length);
      expect(added.map((row) => `${row.externalRecordId}|${row.targetTable}`)).toEqual([
        `${MATCH_OK}|matches`, `${MATCH_OK}|match_period_scores`,
      ]);

      // §9.2 — one open finding per target that was in the failed unit, under
      // an issue_type DISTINCT from ISSUE-099's, so the two writers can never
      // contend for migration 076's dedup index (AFLDB-ISSUE-104).
      const failures = (await issues122())
        .filter((issue) => issue.issueType === CANONICAL_APPLY_ISSUE_TYPE);
      expect(failures.map((issue) => issue.issueKey).sort()).toEqual([
        canonicalApplyIssueKey('afltables.match', MATCH_BROKEN, 'match_period_scores'),
        canonicalApplyIssueKey('afltables.match', MATCH_BROKEN, 'matches'),
      ].sort());
      expect(failures.every((issue) => issue.resolvedAt === null)).toBe(true);
      expect(CANONICAL_APPLY_ISSUE_TYPE).not.toBe(SETTLE_ISSUE_TYPE);

      // The exception path still ran for the failed record.
      expect((await candidates122()).some(
        (candidate) => candidate.externalRecordId === MATCH_BROKEN,
      )).toBe(true);
    });

  /* ---------------------------------------------------------------- *
   * §17.19 / SC2 — canonical rows and ledger rows imply one another
   * ---------------------------------------------------------------- */

  it('has no canonical row without a ledger row, and no ledger row without a canonical row',
    async () => {
      // (a) Every canonical row this pass wrote names an application.
      const [unaudited] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM (
          SELECT m.source_record_id AS record, 'matches' AS target
            FROM matches m
           WHERE m.source_record_id LIKE ${`${PREFIX122}%`}
          UNION ALL
          SELECT DISTINCT p.source_record_id, 'match_period_scores'
            FROM match_period_scores p
           WHERE p.source_record_id LIKE ${`${PREFIX122}%`}
          UNION ALL
          SELECT s.source_record_id, 'player_match_stats'
            FROM player_match_stats s
           WHERE s.source_record_id LIKE ${`${PREFIX122}%`}
          UNION ALL
          SELECT b.source_record_id, 'brownlow_round_votes'
            FROM brownlow_round_votes b
           WHERE b.source_record_id LIKE ${`${PREFIX122}%`}
        ) written
        WHERE NOT EXISTS (
          SELECT 1 FROM canonical_applications a
           WHERE a.external_record_id = written.record
             AND a.target_table = written.target
        )
      `;
      expect(unaudited.n).toBe(0);

      // (b) Every ledger row names a canonical row that exists.
      const [phantom] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM canonical_applications a
         WHERE a.external_record_id LIKE ${`${PREFIX122}%`}
           AND NOT EXISTS (
             SELECT 1 FROM matches m
              WHERE a.target_table IN ('matches', 'match_period_scores')
                AND m.match_key = a.target_key->>'match_key'
           )
           AND NOT EXISTS (
             SELECT 1 FROM player_match_stats s
              WHERE a.target_table = 'player_match_stats'
                AND s.player_id = (a.target_key->>'player_id')::int
                AND s.match_id = (a.target_key->>'match_id')::int
           )
           AND NOT EXISTS (
             SELECT 1 FROM brownlow_round_votes b
              WHERE a.target_table = 'brownlow_round_votes'
                AND b.season = (a.target_key->>'season')::int
                AND b.player_id = (a.target_key->>'player_id')::int
                AND b.round_number = (a.target_key->>'round_number')::int
           )
      `;
      expect(phantom.n).toBe(0);

      // No machine decision was ever fabricated (SC8).
      const [decisions] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM promotion_decisions d
          JOIN promotion_candidates c ON c.id = d.candidate_id
         WHERE c.external_record_id LIKE ${`${PREFIX122}%`}
      `;
      expect(decisions.n).toBe(0);
      expect((await candidates122()).every((row) => row.status === 'pending')).toBe(true);
    });

  /* ---------------------------------------------------------------- *
   * §17.12 / §10 — a deprecated source may not veto the write
   * ---------------------------------------------------------------- */

  it('writes despite a disagreeing deprecated group, and still opens the finding',
    async () => {
      const match = await matchRow122(KEY_A);
      await sql`
        INSERT INTO staging.external_current_matches (
          source_id, external_game_id, season, round_label, round_number,
          match_date, venue_raw, home_team_raw, away_team_raw,
          home_club_id, away_club_id, local_match_id,
          home_score, away_score, raw_payload
        ) VALUES (
          ${fixtures.providerSourceId}, ${PROVIDER_GAME_122}, ${SEASON122}, 'Round 1', 1,
          '2093-04-04', ${VENUE_RAW122}, 'Issue122 Home', 'Issue122 Away',
          ${fixtures.homeClubId}, ${fixtures.awayClubId}, ${match?.id as number},
          55, 72, ${sql.json({ issue122_fixture: true } as never)}
        )
      `;

      const result = await apply122(
        bundle122({
          matches: [{
            recordId: MATCH_A, matchKey: KEY_A, scope: SCOPE122,
            payloadOver: { home_goals: 16, home_points: 106, margin: 34, attendance: 33333 },
            projectionOver: {
              home_goals: 16, home_score: 106, margin: 34, attendance: 33333,
            },
          }],
          players: [],
        }),
        T122.advisory,
      );

      // The write proceeded.
      expect(result.counters.canonicalRowsUpdated).toBe(1);
      expect((await matchRow122(KEY_A))?.attendance).toBe(33333);

      // The veto is withdrawn, so nothing was refused for disagreement...
      expect(result.counters.sourceDisagreement).toBe(0);
      // ...but the evidence is preserved exactly as before.
      const finding = (await issues122()).find(
        (issue) => issue.issueType === SETTLE_ISSUE_TYPE
          && issue.issueKey === settleIssueKey('afltables.match', MATCH_A, 'matches'),
      );
      expect(finding).toBeDefined();
      expect(finding?.resolvedAt).toBeNull();
      expect(finding?.details.disagreeing_groups).toEqual(['squiggle']);
    });

  /* ================================================================ *
   * AFLDB-ISSUE-122 S6 — run integration, driven through the CLI
   *
   * The operational path exactly as an operator (or, after S8, a timer)
   * invokes it: `runSettleCli()` parses the flags, reads the bundle from a
   * project root on disk, re-hashes the manifest, reads
   * `seasons.json.in_progress_seasons`, runs the settle with the automatic
   * path on, prints the counters and builds the §9.3 report. The only thing
   * substituted is the connection, which is this suite's guarded
   * `afldb_test` client instead of `AFLDB_IMPORT_DATABASE_URL`.
   *
   * Nested inside the S5 suite so it stands on the same fixtures and is torn
   * down by the same cleanup; it uses its own record ids, match key, scope
   * and players so nothing S5 asserted is disturbed.
   *
   * @see issues/open/AFLDB-ISSUE-122.md §9.3, §13, §16 row S6, §17 step 5
   * @see tools/current-season/settle-afltables.ts
   * @see src/lib/acquisition/settle-report.ts
   * ================================================================ */

  describe('S6 — the operational path end to end', () => {
    const SCOPE_S6 = 'issue122-s6';
    const MATCH_S6 = 'issue122-s6-match';
    const KEY_S6 = 'issue122-s6-key';
    const LINKED_S6_RECORD = 'issue122-s6-player-linked';
    const LINKED_S6_URL = 'issue122-players/S6/Issue122_S6_Linked.html';
    const DEBUT_S6_RECORD = 'issue122-s6-player-debut';
    const DEBUT_S6_URL = 'issue122-players/S6/Issue122_S6_Debut.html';
    const DEBUT_S6_NAME = 'Issue122 S6 Debutant';

    let rootS6 = '';
    let linkedS6PlayerId = 0;
    let debutS6PlayerId = 0;

    /** The bundle as `import_fitzroy_core.py` would have written it. */
    function rawBundleS6(manifestPath: string, manifestSha256: string): JsonValue {
      const playerRecord = (recordId: string, url: string, name: string): JsonValue => ({
        family: 'afltables.player_match_stats',
        scope_key: SCOPE_S6,
        external_record_id: recordId,
        payload: playerPayload122(url, {
          match_key: KEY_S6, round_code: '2', player_name: name,
        }),
        observed_columns: [...(playerContract.knownColumns ?? [])],
        projection: playerProjection122(url, {
          match_key: KEY_S6, round_code: '2', round_number: 2,
        }),
        rejection: null,
      });
      return {
        bundle_contract_version: 1,
        generated_by: 'tools/migration/import_fitzroy_core.py',
        snapshot_label: LABEL_S6,
        manifest_path: manifestPath,
        manifest_sha256: manifestSha256,
        acquisition_kind: 'in_season_partial',
        season: SEASON122,
        fitzroy_version: '1.8.0',
        enumerations: [
          {
            family: 'afltables.match', scope_key: SCOPE_S6, complete: true,
            incomplete_reason: null, external_record_ids: [MATCH_S6],
          },
          {
            family: 'afltables.player_match_stats', scope_key: SCOPE_S6, complete: true,
            incomplete_reason: null, external_record_ids: [LINKED_S6_RECORD, DEBUT_S6_RECORD],
          },
        ],
        records: [
          {
            family: 'afltables.match',
            scope_key: SCOPE_S6,
            external_record_id: MATCH_S6,
            payload: payload122({
              issue122_record: MATCH_S6, match_date: '2093-04-11', round_code: '2',
            }),
            observed_columns: [...(matchContract.knownColumns ?? [])],
            projection: projection122(KEY_S6, {
              match_date: '2093-04-11', round_code: '2', round_number: 2,
            }),
            rejection: null,
          },
          playerRecord(LINKED_S6_RECORD, LINKED_S6_URL, 'Issue122 S6 Linked'),
          playerRecord(DEBUT_S6_RECORD, DEBUT_S6_URL, DEBUT_S6_NAME),
        ],
        unkeyed_rejections: [],
        counts: { matches: 1, player_match_rows: 2, rejections: 0, unkeyed_rejections: 0 },
      } as JsonValue;
    }

    /**
     * A project root on disk with exactly what the CLI reads: the reference
     * registry, an in-progress season list naming this suite's season, the
     * manifest, and the bundle that cites the manifest's real digest.
     */
    function writeProjectRootS6(): string {
      const root = mkdtempSync(join(tmpdir(), 'afldb-issue122-s6-'));
      mkdirSync(join(root, 'data', 'reference'), { recursive: true });
      copyFileSync(
        'data/reference/source-families.json',
        join(root, 'data', 'reference', 'source-families.json'),
      );
      writeFileSync(
        join(root, 'data', 'reference', 'seasons.json'),
        JSON.stringify({ in_progress_seasons: [SEASON122] }),
      );
      const manifestRel = `docs/rebuild-manifests/afltables_fitzroy_core/${LABEL_S6}.json`;
      mkdirSync(dirname(join(root, manifestRel)), { recursive: true });
      const manifestBytes = JSON.stringify({ snapshot_label: LABEL_S6, issue122_fixture: true });
      writeFileSync(join(root, manifestRel), manifestBytes);
      const sha = createHash('sha256').update(manifestBytes).digest('hex');
      const bundleDir = join(root, 'data', 'sources', 'afltables', 'fitzroy_core', LABEL_S6);
      mkdirSync(bundleDir, { recursive: true });
      writeFileSync(
        join(bundleDir, 'observations.json'), JSON.stringify(rawBundleS6(manifestRel, sha)),
      );
      return root;
    }

    /**
     * AFLDB-ISSUE-134. Seasons this run asked the running site to invalidate.
     * The boundary is INJECTED, so nothing here opens a socket or touches a
     * Next.js cache — what the suite proves is that it is reached only after
     * a real transaction has really committed, and only when that commit
     * actually changed canonical data.
     */
    let revalidatedS6: number[] = [];

    async function cli(args: string[]): Promise<{ outcome: SettleCliOutcome; lines: string[] }> {
      const lines: string[] = [];
      revalidatedS6 = [];
      // AFLDB-ISSUE-265 §24 (review F-002): `runSettleCli` commits the batch inside `runSettleAfltables` and THEN
      // builds its report, so it can throw after the commit with no outcome to read the id from. Remember this
      // process's own id high-water mark so a batch committed by a call that then throws is still recorded.
      const [{ highWater }] = await sql<{ highWater: string }[]>`
        SELECT coalesce(max(id), 0)::text AS "highWater" FROM import_batches
      `;
      let outcome: SettleCliOutcome;
      try {
        outcome = await runSettleCli(args, {
          projectRoot: rootS6,
          sql,
          log: (line) => lines.push(line),
          env: {},
          revalidate: async (season) => {
            revalidatedS6.push(season);
            return {
              ok: true,
              season,
              path: `/seasons/${season}`,
              workersReached: ['1'],
              workerCount: 1,
              attempts: 1,
              failures: [],
            };
          },
        });
      } catch (error) {
        const orphans = await sql<{ id: string }[]>`
          SELECT id::text AS id FROM import_batches
           WHERE id > ${highWater}::bigint AND tool = 'settle-afltables.ts' AND notes = ${S6_BATCH_NOTES}
        `;
        for (const orphan of orphans) s6CommittedBatchIds.push(orphan.id);
        throw error;
      }
      // AFLDB-ISSUE-265 §24: an applied run committed a batch row. Record its id the moment it exists, so the
      // teardown removes exactly what this process created even if a later assertion in the test fails.
      const committedBatchId = outcome.result?.batchId;
      if (committedBatchId !== null && committedBatchId !== undefined) {
        s6CommittedBatchIds.push(String(committedBatchId));
      }
      return { outcome, lines };
    }

    /** Everything a run could have moved, canonical, ledger and derived alike. */
    async function stateS6(): Promise<Record<string, unknown>> {
      const [matches] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM matches WHERE match_key = ${KEY_S6}
      `;
      const [versions] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM staging.source_record_versions
         WHERE external_record_id LIKE ${'issue122-s6-%'}
      `;
      const [payloads] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM staging.source_payloads
         WHERE raw_payload->>'issue122_fixture' IS NOT NULL
      `;
      const [batches] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM import_batches WHERE notes LIKE ${`%${LABEL_S6}%`}
      `;
      const clubSeasons = await sql`
        SELECT club_id::int AS "clubId", played, wins, draws, losses, points_for AS "pointsFor",
               points_against AS "pointsAgainst", premiership_points AS "premiershipPoints",
               ladder_rank AS "ladderRank"
          FROM club_seasons WHERE season = ${SEASON122} ORDER BY club_id
      `;
      const playerClubs = await sql`
        SELECT player_id::int AS "playerId", club_id::int AS "clubId", games, goals,
               first_season AS "firstSeason", last_season AS "lastSeason"
          FROM player_clubs
         WHERE player_id IN (${linkedS6PlayerId}, ${debutS6PlayerId})
         ORDER BY player_id, club_id
      `;
      const playerSeasons = await sql`
        SELECT player_id::int AS "playerId", games, kicks
          FROM player_season_stats
         WHERE season = ${SEASON122}
           AND player_id IN (${linkedS6PlayerId}, ${debutS6PlayerId})
         ORDER BY player_id
      `;
      const [season] = await sql`
        SELECT match_count AS "matchCount", last_match_date::text AS "lastMatchDate",
               last_loaded_round AS "lastLoadedRound"
          FROM seasons WHERE year = ${SEASON122}
      `;
      const s6 = (row: { externalRecordId: string }) => row.externalRecordId.startsWith('issue122-s6-');
      return {
        matches: matches.n,
        versions: versions.n,
        payloads: payloads.n,
        batches: batches.n,
        ledger: (await ledger122()).filter(s6).map((row) => ({
          record: row.externalRecordId, target: row.targetTable, verb: row.verb,
          version: row.sourceVersionSeq,
        })),
        candidates: (await candidates122()).filter(s6).map((row) => ({
          record: row.externalRecordId, target: row.targetTable, verb: row.verb,
          status: row.status, version: row.sourceVersionSeq,
        })),
        issues: (await issues122()).filter((row) => row.issueKey.includes('issue122-s6-')),
        clubSeasons: [...clubSeasons],
        playerClubs: [...playerClubs],
        playerSeasons: [...playerSeasons],
        season,
      };
    }

    beforeAll(async () => {
      rootS6 = writeProjectRootS6();
      const [linked] = await sql<{ id: number }[]>`
        INSERT INTO players (display_name, sort_name, search_name, slug)
        VALUES ('Issue122 S6 Linked', 'Linked, Issue122 S6', 'issue122 s6 linked',
                ${`${SLUG122}s6-linked`})
        RETURNING id::int AS id
      `;
      const [debut] = await sql<{ id: number }[]>`
        INSERT INTO players (display_name, sort_name, search_name, slug)
        VALUES (${DEBUT_S6_NAME}, 'Debutant, Issue122 S6', 'issue122 s6 debutant',
                ${`${SLUG122}s6-debut`})
        RETURNING id::int AS id
      `;
      linkedS6PlayerId = linked.id;
      debutS6PlayerId = debut.id;
      // Only the linked player has an identity mapping; the debutant is the
      // §9.4 case and stays unresolved until a later case resolves it.
      await sql`
        INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
        VALUES (${fixtures.sourceId}, ${LINKED_S6_URL}, ${linked.id}, 'unique',
                'afltables_profile_url')
      `;
    });

    afterAll(() => {
      if (rootS6 !== '') rmSync(rootS6, { recursive: true, force: true });
    });

    it('refuses a mistyped flag rather than silently running the review-first path',
      async () => {
        await expect(cli(['--label', LABEL_S6, '--apply', '--auto-aply']))
          .rejects.toThrow(/Unknown flag '--auto-aply'/);
        await expect(cli(['--label', LABEL_S6, '--apply', '--dry-run']))
          .rejects.toThrow(/mutually exclusive/);
      });

    it('--dry-run --auto-apply executes the automatic path, the recompute included, '
      + 'and leaves canonical, ledger and derived state unchanged', async () => {
      const before = await stateS6();

      const { outcome, lines } = await cli(['--label', LABEL_S6, '--dry-run', '--auto-apply']);

      const counters = outcome.result?.counters;
      expect(outcome.result?.applied).toBe(false);
      expect(outcome.report).toBeNull();
      // The path ran — gates, writers, ledger and the derived recompute.
      expect(counters?.canonicalRowsInserted).toBeGreaterThan(0);
      expect(counters?.canonicalApplicationsLogged).toBeGreaterThan(0);
      expect(counters?.derivedRecomputeRuns).toBe(1);
      expect(lines.some((line) => line.startsWith('Dry run.'))).toBe(true);
      expect(lines.some((line) => line.includes('--apply --auto-apply'))).toBe(true);
      // AFLDB-ISSUE-134. A rolled-back run publishes nothing, however many
      // canonical rows the preview says it would have written.
      expect(revalidatedS6).toEqual([]);
      expect(outcome.revalidation).toBeNull();

      // And every relation is byte-identical to before it ran.
      expect(await stateS6()).toEqual(before);
      expect(before.matches).toBe(0);
    });

    it('--apply --auto-apply lands the valid data unattended and recomputes the '
      + 'derived tables once, scoped to the players it wrote', async () => {
      const { outcome, lines } = await cli(['--label', LABEL_S6, '--apply', '--auto-apply']);
      const counters = outcome.result?.counters as SettleRunResult['counters'];

      expect(outcome.result?.applied).toBe(true);
      // One match, its four period rows, one resolved player. The debutant is
      // refused at its own record only.
      expect(counters.canonicalRowsInserted).toBe(6);
      expect(counters.canonicalRowsUpdated).toBe(0);
      expect(counters.canonicalApplicationsLogged).toBe(3);
      expect(counters.canonicalApplyFailures).toBe(0);
      expect(counters.canonicalApplyRefusals).toBe(0);
      expect(counters.unresolvedIdentityPlayer).toBeGreaterThan(0);
      expect(counters.candidatesCreated).toBe(1);

      // The derived recompute ran ONCE, over exactly the linked player: the
      // debutant wrote nothing and has no stats row on the new match.
      expect(counters.derivedRecomputeRuns).toBe(1);
      expect(counters.derivedRecomputePlayers).toBe(1);

      // AFLDB-ISSUE-134. The season was published, once, AFTER the commit:
      // `runSettleAfltables()` has returned, so its transaction is closed and
      // the rows below are durable.
      expect(revalidatedS6).toEqual([SEASON122]);
      expect(outcome.revalidation?.ok).toBe(true);
      expect(outcome.revalidation?.path).toBe(`/seasons/${SEASON122}`);

      const state = await stateS6();
      expect(state.matches).toBe(1);
      expect(state.ledger).toEqual([
        { record: MATCH_S6, target: 'matches', verb: 'insert', version: 1 },
        { record: MATCH_S6, target: 'match_period_scores', verb: 'insert', version: 1 },
        { record: LINKED_S6_RECORD, target: 'player_match_stats', verb: 'insert', version: 1 },
      ]);
      const clubSeasons = state.clubSeasons as { clubId: number; played: number }[];
      expect(clubSeasons.map((row) => row.clubId)).toEqual(
        [fixtures.homeClubId, fixtures.awayClubId].sort((a, b) => a - b),
      );
      expect(clubSeasons.every((row) => row.played >= 1)).toBe(true);
      expect(state.playerClubs).toEqual([{
        playerId: linkedS6PlayerId, clubId: fixtures.awayClubId, games: 1, goals: 5,
        firstSeason: SEASON122, lastSeason: SEASON122,
      }]);
      expect(state.playerSeasons).toEqual([{ playerId: linkedS6PlayerId, games: 1, kicks: 5 }]);
      const [{ n: matchesThisSeason }] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM matches WHERE season = ${SEASON122}
      `;
      expect(state.season).toEqual({
        matchCount: matchesThisSeason, lastMatchDate: '2093-04-11', lastLoadedRound: '2',
      });

      // The batch row carries the ISSUE-122 counters the operator needs.
      const [batch] = await sql<{ validation: Record<string, number> }[]>`
        SELECT validation_result AS validation FROM import_batches
         WHERE id = ${outcome.result?.batchId as ImportBatchId}
      `;
      for (const key of [
        'canonicalRowsInserted', 'canonicalRowsUpdated', 'canonicalApplicationsLogged',
        'canonicalApplyFailures', 'canonicalApplyRefusals', 'canonicalRetryApplied',
        'unresolvedIdentityPlayer', 'candidatesMootLeftPending', 'advisoryDisagreement',
        'derivedRecomputeRuns', 'derivedRecomputePlayers',
      ]) {
        expect(batch.validation[key]).toBe(counters[key as keyof typeof counters]);
      }
      expect(lines.some((line) => /^Applied as import batch \d+: 6 canonical row/.test(line)))
        .toBe(true);

      // §9.3: the debutant is an ACTIVE exception with its full context, and
      // the report says the match itself DID land.
      const report = outcome.report;
      expect(report?.latestBatch?.batchId).toBe(outcome.result?.batchId);
      const unresolved = report?.unresolvedRecords.filter(
        (row) => row.externalRecordId === DEBUT_S6_RECORD,
      );
      expect(unresolved).toHaveLength(1);
      expect(unresolved?.[0]).toEqual({
        sourceKey: 'afltables',
        family: 'player_match_stats',
        externalRecordId: DEBUT_S6_RECORD,
        sourceVersionSeq: 1,
        matchKey: KEY_S6,
        season: SEASON122,
        roundCode: '2',
        playerName: DEBUT_S6_NAME,
        profileUrl: DEBUT_S6_URL,
        clubRaw: 'Issue122 Away',
        targetTable: 'player_match_stats',
        reason: expect.stringMatching(/./),
        canonicalMatchApplied: true,
        canonicalMatchId: (await matchRow122(KEY_S6))?.id,
      });
      // Listed once, under unresolved records — not again under candidates.
      expect(report?.candidates.active.map((c) => c.externalRecordId))
        .not.toContain(DEBUT_S6_RECORD);
      expect(report?.candidates.moot.map((c) => c.externalRecordId))
        .not.toContain(DEBUT_S6_RECORD);
      expect(lines.some((line) => line.includes(`player ${DEBUT_S6_NAME}`))).toBe(true);
      expect(lines.some((line) => line.includes(`match ${KEY_S6}: canonical`))).toBe(true);
    });

    it('a second identical --apply --auto-apply is a total no-op: 0 canonical writes, '
      + '0 ledger rows, no new version, candidate or finding, no recompute', async () => {
      const before = await stateS6();

      const { outcome } = await cli(['--label', LABEL_S6, '--apply', '--auto-apply']);
      const counters = outcome.result?.counters as SettleRunResult['counters'];

      expect(outcome.result?.applied).toBe(true);
      expect(counters.canonicalRowsInserted).toBe(0);
      expect(counters.canonicalRowsUpdated).toBe(0);
      expect(counters.canonicalApplicationsLogged).toBe(0);
      expect(counters.canonicalRetryApplied).toBe(0);
      expect(counters.canonicalApplyFailures).toBe(0);
      expect(counters.versionsAppended).toBe(0);
      expect(counters.payloadsCreated).toBe(0);
      expect(counters.candidatesCreated).toBe(0);
      expect(counters.dataIssuesOpened).toBe(0);
      expect(counters.derivedRecomputeRuns).toBe(0);
      expect(counters.derivedRecomputePlayers).toBe(0);
      // The debutant's payload did not move either, so its record is
      // `unchanged` at gate 4: no new rejection row, and its one pending
      // candidate is neither refreshed nor duplicated. It is still an active
      // exception, and the report below still says so from the candidate.
      expect(counters.candidatesRefreshed).toBe(0);
      expect(counters.unresolvedIdentityPlayer).toBe(1);

      // AFLDB-ISSUE-134. A run that changed nothing publishes nothing: no
      // request is made and no page is re-rendered.
      expect(revalidatedS6).toEqual([]);
      expect(outcome.revalidation).toBeNull();

      const after = await stateS6();
      // The only difference a rerun may make is its own batch row.
      expect(after).toEqual({ ...before, batches: (before.batches as number) + 1 });
      // The debutant is still the active exception, still not moot. (The
      // report is season-wide, so S5's rolled-back match family is listed
      // beside it as an active exception of its own — correctly.)
      expect(outcome.report?.unresolvedRecords.map((row) => row.externalRecordId)
        .filter((id) => id.startsWith('issue122-s6-')))
        .toEqual([DEBUT_S6_RECORD]);
    });

    it('lands the debutant on the identical bundle once its identity is resolved, '
      + 'recomputes only that player, and the report moves its candidate to MOOT',
    async () => {
      await sql`
        INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
        VALUES (${fixtures.sourceId}, ${DEBUT_S6_URL}, ${debutS6PlayerId}, 'unique',
                'afltables_profile_url')
      `;
      const before = await stateS6();

      const { outcome } = await cli(['--label', LABEL_S6, '--apply', '--auto-apply']);
      const counters = outcome.result?.counters as SettleRunResult['counters'];

      expect(counters.canonicalRowsInserted).toBe(1);
      expect(counters.canonicalRetryApplied).toBe(1);
      expect(counters.versionsAppended).toBe(0);
      expect(counters.derivedRecomputeRuns).toBe(1);
      expect(counters.derivedRecomputePlayers).toBe(1);
      expect(counters.candidatesMootLeftPending).toBe(1);

      const after = await stateS6();
      expect(after.ledger).toEqual([
        ...(before.ledger as unknown[]),
        { record: DEBUT_S6_RECORD, target: 'player_match_stats', verb: 'insert', version: 1 },
      ]);
      expect(after.playerClubs).toEqual([
        ...(before.playerClubs as unknown[]),
        {
          playerId: debutS6PlayerId, clubId: fixtures.awayClubId, games: 1, goals: 5,
          firstSeason: SEASON122, lastSeason: SEASON122,
        },
      ]);
      // Nothing else moved: same match, same club ladder, same season row.
      expect(after.matches).toBe(before.matches);
      expect(after.clubSeasons).toEqual(before.clubSeasons);
      expect(after.season).toEqual(before.season);
      // F7: the candidate is still pending in the table...
      expect(after.candidates).toEqual(before.candidates);
      // ...and the report now classifies it as moot, with no active exception left.
      expect(outcome.report?.unresolvedRecords
        .filter((row) => row.externalRecordId.startsWith('issue122-s6-'))).toEqual([]);
      const moot = outcome.report?.candidates.moot.find(
        (c) => c.externalRecordId === DEBUT_S6_RECORD,
      );
      expect(moot?.status).toBe('moot');
      expect(moot?.latestAppliedVersionSeq).toBe(moot?.sourceVersionSeq);
      expect(outcome.report?.candidates.active.map((c) => c.externalRecordId))
        .not.toContain(DEBUT_S6_RECORD);
    });

    it('--report is read-only and renders the same classification', async () => {
      const before = await stateS6();

      const { outcome, lines } = await cli(['--label', LABEL_S6, '--report']);

      expect(outcome.result).toBeNull();
      expect(await stateS6()).toEqual(before);
      expect(lines.some((line) => line.startsWith('ACTIVE — requires attention'))).toBe(true);
      expect(lines.some((line) => line.startsWith('MOOT — pending candidates'))).toBe(true);
      expect(lines.some((line) => line.includes(`'${DEBUT_S6_RECORD}'`)
        && line.includes('applied v1'))).toBe(true);

      // The library entry the CLI wraps agrees with it exactly.
      const direct = await buildSettleExceptionReport(sql, { season: SEASON122 });
      expect(direct).toEqual(outcome.report);
    });
  });

  /* ================================================================ *
   * AFLDB-ISSUE-131 — the upstream rekey
   *
   * The first two tests are the Stage-1 reproduction of the stale-duplicate
   * defect, written RED against the intended contract and turned GREEN by
   * Stage 2 with no assertion altered. They stay exactly as they were written:
   * they are the defect's regression, and nothing here may be weakened to
   * accommodate a future change.
   *
   * The defect. `match_key` is `season|round_code|match_date|home|away`
   * (`tools/migration/import_fitzroy_core.py:1615`) and the SAME five-part
   * string is also the match family's `external_record_id` (:1221-1224). It is
   * therefore a content address over mutable scheduling metadata, and it is the
   * only handle either side of the pipeline has:
   *
   *   - `reconcile()` keys on `external_record_id`, so a moved component makes
   *     a brand new source record with no open version -> verb `new`;
   *   - `resolveTarget()` and `readFreshTarget()` look the canonical row up by
   *     `match_key` alone (`settle-afltables.ts:2608`,
   *     `canonical-apply.ts:336`, `:740`), so the row that already describes
   *     this fixture is invisible -> `new_target` -> `insertable` -> INSERT.
   *
   * `matches` carries exactly one uniqueness constraint — `match_key UNIQUE`
   * (`003_matches.sql:23`) — and none on the real-world fixture
   * `(season, match_date, home_club_id, away_club_id)`, so the second row is
   * admissible. The vanished record is swept to `absent`, and §18.2 makes
   * absence observation state only ("No candidate, ever.",
   * `settle-afltables.ts:3034`), so nothing ever revisits the stale row: it
   * keeps its `match_period_scores` and its `player_match_stats` forever.
   *
   * The first test moves `round_code` only, with the date and both clubs held
   * fixed, which is the smallest possible identity move and proves the defect
   * is a GENERAL rekey defect. The second replays the ISSUE-129 shape — a
   * numbered home-and-away round reclassified to `wildcard_final` — to show the
   * same mechanism fires on the path that exposed it.
   *
   * @see issues/open/AFLDB-ISSUE-131.md §3 (root cause), §5 (contract)
   * ================================================================ */

  describe('AFLDB-ISSUE-131 — an upstream rekey must not duplicate the match', () => {
    const SCOPE_RK = 'issue122-131-rekey';
    const SCOPE_WF = 'issue122-131-wildcard';

    const MATCH_RK_BEFORE = 'issue122-131-rekey-match-r1';
    const KEY_RK_BEFORE = 'issue122-131-rekey-key-r1';
    const MATCH_RK_AFTER = 'issue122-131-rekey-match-r2';
    const KEY_RK_AFTER = 'issue122-131-rekey-key-r2';
    const PLAYER_RK_BEFORE = 'issue122-131-rekey-player-r1';
    const PLAYER_RK_AFTER = 'issue122-131-rekey-player-r2';
    const URL_RK = 'issue122-players/R/Issue122_131_Rekey.html';

    const MATCH_WF_BEFORE = 'issue122-131-wildcard-match-24';
    const KEY_WF_BEFORE = 'issue122-131-wildcard-key-24';
    const MATCH_WF_AFTER = 'issue122-131-wildcard-match-wf';
    const KEY_WF_AFTER = 'issue122-131-wildcard-key-wf';
    const PLAYER_WF_BEFORE = 'issue122-131-wildcard-player-24';
    const PLAYER_WF_AFTER = 'issue122-131-wildcard-player-wf';
    const URL_WF = 'issue122-players/W/Issue122_131_Wildcard.html';

    /** The date and both clubs are IDENTICAL across every run below. */
    const FIXTURE_DATE = '2093-08-30';

    let rekeyPlayerId = 0;
    let wildcardPlayerId = 0;
    /** A club that is neither the fixture's home nor its away side. */
    let thirdClubHist = '';

    async function seedPlayer(suffix: string, url: string): Promise<number> {
      const [player] = await sql<{ id: number }[]>`
        INSERT INTO players (display_name, sort_name, search_name, slug)
        VALUES (${`Issue131 ${suffix}`}, ${`${suffix}, Issue131`},
                ${`issue131 ${suffix.toLowerCase()}`}, ${`${SLUG122}131-${suffix.toLowerCase()}`})
        RETURNING id::int AS id
      `;
      await sql`
        INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
        VALUES (${fixtures.sourceId}, ${url}, ${player.id}, 'unique', 'afltables_profile_url')
      `;
      return player.id;
    }

    beforeAll(async () => {
      rekeyPlayerId = await seedPlayer('Rekey', URL_RK);
      wildcardPlayerId = await seedPlayer('Wildcard', URL_WF);
      // Read, never created — clubs are canonical identity and this suite
      // creates none (§17.3 in spirit: no source may create an identity).
      const [third] = await sql<{ hist: string }[]>`
        SELECT legacy_club_hist AS hist
          FROM clubs
         WHERE legacy_club_hist IS NOT NULL
           AND legacy_club_hist <> ${fixtures.homeClubHist}
           AND legacy_club_hist <> ${fixtures.awayClubHist}
         ORDER BY id LIMIT 1
      `;
      if (!third) {
        throw new Error(
          'afldb_test carries fewer than three clubs with a legacy_club_hist; the '
          + 'AFLDB-ISSUE-131 club-identity refusal needs a third club to move to.',
        );
      }
      thirdClubHist = third.hist;
    });

    /** Every `canonical_apply_failed` finding one record wrote, refusal first. */
    async function rekeyFindings(externalRecordId: string): Promise<{
      refusal: string | null; targetTable: string | null; resolvedAt: string | null;
    }[]> {
      const rows = await sql<{
        refusal: string | null; targetTable: string | null; resolvedAt: string | null;
      }[]>`
        SELECT details->>'refusal' AS refusal,
               details->>'target_table' AS "targetTable",
               resolved_at::text AS "resolvedAt"
          FROM data_issues
         WHERE issue_type = 'canonical_apply_failed'
           AND details->>'external_record_id' = ${externalRecordId}
         ORDER BY issue_key
      `;
      return [...rows];
    }

    /** Active and retired human overrides on one `match_key`. */
    async function overridesOn(entityKey: string): Promise<{
      fieldGroup: string; isActive: boolean; overrideValues: JsonValue;
    }[]> {
      const rows = await sql<{
        fieldGroup: string; isActive: boolean; overrideValues: JsonValue;
      }[]>`
        SELECT field_group AS "fieldGroup", is_active AS "isActive",
               override_values AS "overrideValues"
          FROM data_overrides
         WHERE entity_type = 'matches' AND entity_key = ${entityKey}
         ORDER BY field_group
      `;
      return [...rows];
    }

    async function seedOverride(entityKey: string, attendance: number): Promise<void> {
      await sql`
        INSERT INTO data_overrides (
          entity_type, entity_key, field_group, override_values, admin_user_id, is_active
        ) VALUES (
          'matches', ${entityKey}, 'attendance',
          ${sql.json({ attendance } as never)}, ${ids122.adminUserId}, true
        )
        ON CONFLICT (entity_type, entity_key, field_group) DO UPDATE
          SET is_active = true, override_values = EXCLUDED.override_values
      `;
    }

    /** Every canonical match this fixture could have produced, either key. */
    async function fixtureMatches(keys: readonly string[]): Promise<{
      matchKey: string; roundCode: string; roundNumber: number | null;
      roundType: string; isFinal: boolean; sourceRecordId: string | null;
      matchDate: string; homeClubId: number; awayClubId: number; id: number;
    }[]> {
      const rows = await sql<{
        matchKey: string; roundCode: string; roundNumber: number | null;
        roundType: string; isFinal: boolean; sourceRecordId: string | null;
        matchDate: string; homeClubId: number; awayClubId: number; id: number;
      }[]>`
        SELECT id::int AS id, match_key AS "matchKey", round_code AS "roundCode",
               round_number::int AS "roundNumber", round_type::text AS "roundType",
               is_final AS "isFinal", source_record_id AS "sourceRecordId",
               match_date::text AS "matchDate",
               home_club_id::int AS "homeClubId", away_club_id::int AS "awayClubId"
          FROM matches
         WHERE season = ${SEASON122} AND match_key IN ${sql([...keys])}
         ORDER BY match_key
      `;
      return [...rows];
    }

    /**
     * One run over exactly one match record and exactly one player record for
     * it, in this fixture's own match scope. Both enumerations are complete, so
     * the run that carries the rekeyed identity sweeps the old one absent —
     * which is precisely what production does.
     */
    function rekeyMatchSpec(spec: {
      scope: string;
      matchRecordId: string;
      matchKey: string;
      roundCode: string;
      roundNumber: number | null;
      roundType?: string;
      isFinal?: boolean;
      date?: string;
      awayClubHist?: string;
      attendance?: number;
      periodScores?: JsonValue;
    }): MatchSpec {
      const date = spec.date ?? FIXTURE_DATE;
      const roundType = spec.roundType ?? 'home_and_away';
      return {
        recordId: spec.matchRecordId,
        matchKey: spec.matchKey,
        scope: spec.scope,
        payloadOver: {
          round_code: spec.roundCode,
          round_number: spec.roundNumber,
          round_type: roundType,
          match_date: date,
          ...(spec.attendance === undefined ? {} : { attendance: spec.attendance }),
        },
        projectionOver: {
          round_code: spec.roundCode,
          round_number: spec.roundNumber,
          round_type: roundType,
          is_final: spec.isFinal ?? false,
          match_date: date,
          ...(spec.awayClubHist === undefined ? {} : { away_club_hist: spec.awayClubHist }),
          ...(spec.attendance === undefined ? {} : { attendance: spec.attendance }),
          ...(spec.periodScores === undefined ? {} : { period_scores: spec.periodScores }),
        },
      };
    }

    function rekeyBundle(spec: {
      scope: string;
      matchRecordId: string;
      matchKey: string;
      roundCode: string;
      roundNumber: number | null;
      roundType?: string;
      isFinal?: boolean;
      date?: string;
      awayClubHist?: string;
      attendance?: number;
      playerRecordId?: string;
      url?: string;
    }): SettleBundle {
      return bundle122({
        matches: [rekeyMatchSpec(spec)],
        players: spec.playerRecordId === undefined || spec.url === undefined ? [] : [{
          recordId: spec.playerRecordId,
          url: spec.url,
          payloadOver: { match_key: spec.matchKey, round_code: spec.roundCode },
          projectionOver: {
            match_key: spec.matchKey,
            round_code: spec.roundCode,
            round_number: spec.roundNumber,
            is_final: spec.isFinal ?? false,
          },
        }],
      });
    }

    it('rekeys the existing canonical match when only round_code moves, '
      + 'instead of inserting a duplicate', async () => {
      await apply122(rekeyBundle({
        scope: SCOPE_RK,
        matchRecordId: MATCH_RK_BEFORE,
        matchKey: KEY_RK_BEFORE,
        roundCode: '1',
        roundNumber: 1,
        roundType: 'home_and_away',
        isFinal: false,
        playerRecordId: PLAYER_RK_BEFORE,
        url: URL_RK,
      }), T122.rekeyBefore);

      // Precondition: exactly one canonical match, on the original key.
      const seeded = await fixtureMatches([KEY_RK_BEFORE, KEY_RK_AFTER]);
      expect(seeded.map((row) => row.matchKey)).toEqual([KEY_RK_BEFORE]);
      expect(await stats122(rekeyPlayerId)).toHaveLength(1);

      // AFL Tables corrects the round. Same season, same date, same two clubs,
      // same real-world match — so the source record id and the canonical
      // match_key both move, because both are that same five-part string.
      await apply122(rekeyBundle({
        scope: SCOPE_RK,
        matchRecordId: MATCH_RK_AFTER,
        matchKey: KEY_RK_AFTER,
        roundCode: '2',
        roundNumber: 2,
        roundType: 'home_and_away',
        isFinal: false,
        playerRecordId: PLAYER_RK_AFTER,
        url: URL_RK,
      }), T122.rekeyAfter);

      const after = await fixtureMatches([KEY_RK_BEFORE, KEY_RK_AFTER]);

      // GOAL 1: one real-world match resolves to one canonical match.
      // GOAL 2: the correction leaves no stale duplicate behind.
      expect(after.map((row) => row.matchKey)).toEqual([KEY_RK_AFTER]);
      expect(after).toHaveLength(1);
      expect({
        roundCode: after[0]?.roundCode,
        roundNumber: after[0]?.roundNumber,
        matchDate: after[0]?.matchDate,
      }).toEqual({ roundCode: '2', roundNumber: 2, matchDate: FIXTURE_DATE });

      // GOAL 3/4: the canonical id survived the rekey and every child row
      // still hangs off it, cited to the record that now describes it.
      expect(after[0]?.id).toBe(seeded[0]?.id);
      expect(after[0]?.sourceRecordId).toBe(MATCH_RK_AFTER);

      const stats = await stats122(rekeyPlayerId);
      expect(stats).toHaveLength(1);
      expect(stats[0]?.matchId).toBe(after[0]?.id);
      expect(await periods122(after[0]?.id as number)).toHaveLength(4);
    });

    it('rekeys in place when a numbered round is reclassified '
      + 'wildcard_final, rather than duplicating the fixture', async () => {
      await apply122(rekeyBundle({
        scope: SCOPE_WF,
        matchRecordId: MATCH_WF_BEFORE,
        matchKey: KEY_WF_BEFORE,
        roundCode: '24',
        roundNumber: 24,
        roundType: 'home_and_away',
        isFinal: false,
        playerRecordId: PLAYER_WF_BEFORE,
        url: URL_WF,
      }), T122.wildcardBefore);

      const seeded = await fixtureMatches([KEY_WF_BEFORE, KEY_WF_AFTER]);
      expect(seeded.map((row) => row.matchKey)).toEqual([KEY_WF_BEFORE]);

      // ISSUE-129 semantics: `WF` is not home-and-away, so it is_final and
      // carries no round_number, but it is NOT finals-series.
      await apply122(rekeyBundle({
        scope: SCOPE_WF,
        matchRecordId: MATCH_WF_AFTER,
        matchKey: KEY_WF_AFTER,
        roundCode: 'WF',
        roundNumber: null,
        roundType: 'wildcard_final',
        isFinal: true,
        playerRecordId: PLAYER_WF_AFTER,
        url: URL_WF,
      }), T122.wildcardAfter);

      const after = await fixtureMatches([KEY_WF_BEFORE, KEY_WF_AFTER]);

      expect(after.map((row) => row.matchKey)).toEqual([KEY_WF_AFTER]);
      expect(after).toHaveLength(1);
      expect({
        roundCode: after[0]?.roundCode,
        roundNumber: after[0]?.roundNumber,
        roundType: after[0]?.roundType,
        isFinal: after[0]?.isFinal,
      }).toEqual({
        roundCode: 'WF', roundNumber: null, roundType: 'wildcard_final', isFinal: true,
      });
      expect(after[0]?.id).toBe(seeded[0]?.id);

      // The reclassified match must not be counted twice anywhere downstream:
      // a stale `24` row would still be home_and_away and would keep earning
      // ladder points ISSUE-129 says a Wildcard Final never earns.
      const stats = await stats122(wildcardPlayerId);
      expect(stats).toHaveLength(1);
      expect(stats[0]?.matchId).toBe(after[0]?.id);
    });

    /* ============================================================== *
     * Stage 2 — the contract AROUND the rekey.
     *
     * The two tests above prove the rekey happens. These prove it happens
     * ONLY on the evidence §5.3 admits, that it costs nothing on a rerun,
     * and that a human decision travels with the match.
     * ============================================================== */

    it('leaves the Wildcard Final out of the finals series (ISSUE-129 semantics '
      + 'survive the rekey)', async () => {
      const [row] = await sql<{
        isFinal: boolean; isFinalsSeries: boolean; roundType: string; roundNumber: number | null;
      }[]>`
        SELECT is_final AS "isFinal", is_finals_series AS "isFinalsSeries",
               round_type::text AS "roundType", round_number::int AS "roundNumber"
          FROM matches WHERE match_key = ${KEY_WF_AFTER}
      `;
      // Migration 085 GENERATES is_finals_series from round_type, so the rekey
      // moves it without the applier ever naming it. A Wildcard Final is a
      // final and is NOT finals series, which is the whole of ISSUE-129.
      expect(row).toEqual({
        isFinal: true, isFinalsSeries: false, roundType: 'wildcard_final', roundNumber: null,
      });
    });

    it('is idempotent — settling the rekeyed identity again writes nothing', async () => {
      const before = await fixtureMatches([KEY_RK_AFTER]);
      const outcome = await apply122(rekeyBundle({
        scope: SCOPE_RK,
        matchRecordId: MATCH_RK_AFTER,
        matchKey: KEY_RK_AFTER,
        roundCode: '2',
        roundNumber: 2,
        playerRecordId: PLAYER_RK_AFTER,
        url: URL_RK,
      }), T122.rekeyRerun);

      // §5.9. The second run finds the row at the FIRST lookup, so the §5.3
      // search is never even reached; nothing diffs, so nothing is written and
      // nothing is audited. SC3, for the rekey path.
      expect({
        rekeyed: outcome.counters.canonicalMatchesRekeyed,
        inserted: outcome.counters.canonicalRowsInserted,
        updated: outcome.counters.canonicalRowsUpdated,
        refused: outcome.counters.canonicalRekeyRefusals,
      }).toEqual({ rekeyed: 0, inserted: 0, updated: 0, refused: 0 });

      const after = await fixtureMatches([KEY_RK_BEFORE, KEY_RK_AFTER]);
      expect(after.map((row) => row.matchKey)).toEqual([KEY_RK_AFTER]);
      expect(after[0]?.id).toBe(before[0]?.id);
    });

    it('refuses when more than one canonical row could be the rekey, and writes '
      + 'nothing', async () => {
      const SCOPE = 'issue122-131-ambiguous';
      const DATE = '2093-09-01';
      const KEY_81 = 'issue122-131-amb-key-81';
      const KEY_82 = 'issue122-131-amb-key-82';
      const KEY_83 = 'issue122-131-amb-key-83';
      const RECORD_83 = 'issue122-131-amb-match-83';

      // Two canonical rows for the same two clubs on the same day. §5.3's
      // "at most one component moved" budget is what normally keeps the
      // candidate set at one; a double-up defeats it, which is risk 4.
      await apply122(bundle122({
        matches: [
          rekeyMatchSpec({
            scope: SCOPE, matchRecordId: 'issue122-131-amb-match-81',
            matchKey: KEY_81, roundCode: '81', roundNumber: 81, date: DATE,
          }),
          rekeyMatchSpec({
            scope: SCOPE, matchRecordId: 'issue122-131-amb-match-82',
            matchKey: KEY_82, roundCode: '82', roundNumber: 82, date: DATE,
          }),
        ],
        players: [],
      }), T122.ambiguousSeed);
      expect((await fixtureMatches([KEY_81, KEY_82])).map((row) => row.matchKey))
        .toEqual([KEY_81, KEY_82]);

      // Now the source publishes ONE identity neither of them carries. Both
      // retired rows differ from it in round_code alone, so both are
      // candidates and neither can be proven to be the one.
      const outcome = await apply122(bundle122({
        matches: [rekeyMatchSpec({
          scope: SCOPE, matchRecordId: RECORD_83,
          matchKey: KEY_83, roundCode: '83', roundNumber: 83, date: DATE,
        })],
        players: [],
      }), T122.ambiguousMove);

      expect(outcome.counters.canonicalRekeyRefusals).toBe(1);
      expect(outcome.counters.canonicalRowsInserted).toBe(0);
      // Nothing rekeyed, nothing merged, and no third row invented.
      expect((await fixtureMatches([KEY_81, KEY_82, KEY_83])).map((row) => row.matchKey))
        .toEqual([KEY_81, KEY_82]);
      expect(await rekeyFindings(RECORD_83))
        .toEqual([{ refusal: 'rekey_ambiguous', targetTable: 'matches', resolvedAt: null }]);
    });

    it('refuses to update a live row while a retired duplicate of the same fixture '
      + 'still exists', async () => {
      const SCOPE = 'issue122-131-merge';
      const DATE = '2093-09-02';
      const KEY_STALE = 'issue122-131-merge-key-91';
      const KEY_LIVE = 'issue122-131-merge-key-92';
      const RECORD_LIVE = 'issue122-131-merge-match-92';

      await apply122(bundle122({
        matches: [
          rekeyMatchSpec({
            scope: SCOPE, matchRecordId: 'issue122-131-merge-match-91',
            matchKey: KEY_STALE, roundCode: '91', roundNumber: 91, date: DATE,
          }),
          rekeyMatchSpec({
            scope: SCOPE, matchRecordId: RECORD_LIVE,
            matchKey: KEY_LIVE, roundCode: '92', roundNumber: 92, date: DATE,
          }),
        ],
        players: [],
      }), T122.mergeSeed);

      const [seeded] = await sql<{ attendance: number | null }[]>`
        SELECT attendance FROM matches WHERE match_key = ${KEY_LIVE}
      `;
      expect(seeded?.attendance).toBe(31000);

      // The source keeps publishing '92', stops publishing '91', and carries a
      // real correction. One fixture now holds two canonical rows — the state
      // this issue exists to stop being deepened — so the ORDINARY update
      // refuses too rather than writing into one half of a duplicate pair.
      const outcome = await apply122(bundle122({
        matches: [rekeyMatchSpec({
          scope: SCOPE, matchRecordId: RECORD_LIVE,
          matchKey: KEY_LIVE, roundCode: '92', roundNumber: 92, date: DATE,
          attendance: 41000,
        })],
        players: [],
      }), T122.mergeMove);

      expect(outcome.counters.canonicalRekeyRefusals).toBe(1);
      expect(outcome.counters.canonicalRowsUpdated).toBe(0);
      const [live] = await sql<{ attendance: number | null }[]>`
        SELECT attendance FROM matches WHERE match_key = ${KEY_LIVE}
      `;
      expect(live?.attendance).toBe(31000);
      expect(await rekeyFindings(RECORD_LIVE))
        .toEqual([{ refusal: 'rekey_would_merge', targetTable: 'matches', resolvedAt: null }]);
    });

    it('does not rekey when BOTH the round and the date moved', async () => {
      const SCOPE = 'issue122-131-bothmoved';
      const KEY_BEFORE = 'issue122-131-both-key-31';
      const KEY_AFTER = 'issue122-131-both-key-32';

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-both-match-31',
        matchKey: KEY_BEFORE, roundCode: '31', roundNumber: 31, date: '2093-09-03',
      }), T122.bothMovedBefore);

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-both-match-32',
        matchKey: KEY_AFTER, roundCode: '32', roundNumber: 32, date: '2093-09-04',
      }), T122.bothMovedAfter);

      // §5.3 admits at most ONE of round_code / match_date moving. Two clubs
      // meeting on a different day in a different round is not deterministic
      // evidence of one match; it is the shape of two. The contract is
      // deliberately narrow, so this INSERTS, and the resulting pair is a
      // supervised §8 decision rather than a guess made here.
      const rows = await fixtureMatches([KEY_BEFORE, KEY_AFTER]);
      expect(rows.map((row) => row.matchKey)).toEqual([KEY_BEFORE, KEY_AFTER]);
      expect(rows[0]?.id).not.toBe(rows[1]?.id);
    });

    it('does not rekey across a change of club identity', async () => {
      const SCOPE = 'issue122-131-clubmoved';
      const DATE = '2093-09-05';
      const KEY_BEFORE = 'issue122-131-club-key-41';
      const KEY_AFTER = 'issue122-131-club-key-42';

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-club-match-41',
        matchKey: KEY_BEFORE, roundCode: '41', roundNumber: 41, date: DATE,
      }), T122.clubMovedBefore);

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-club-match-42',
        matchKey: KEY_AFTER, roundCode: '42', roundNumber: 42, date: DATE,
        awayClubHist: thirdClubHist,
      }), T122.clubMovedAfter);

      // A club that differs is never a rekey — it is a different fixture, and
      // §5.3 requires both RESOLVED club ids to agree exactly.
      const rows = await fixtureMatches([KEY_BEFORE, KEY_AFTER]);
      expect(rows.map((row) => row.matchKey)).toEqual([KEY_BEFORE, KEY_AFTER]);
      expect(rows[0]?.awayClubId).not.toBe(rows[1]?.awayClubId);
    });

    it('never rekeys a canonical row owned by another source', async () => {
      const SCOPE = 'issue122-131-foreign';
      const DATE = '2093-09-06';
      const KEY_BEFORE = 'issue122-131-foreign-key-51';
      const KEY_AFTER = 'issue122-131-foreign-key-52';

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-foreign-match-51',
        matchKey: KEY_BEFORE, roundCode: '51', roundNumber: 51, date: DATE,
      }), T122.foreignBefore);

      // The row passes to another provider between runs. Rule 3: ownership is
      // never adopted, and a rekey is a write like any other.
      await sql`
        UPDATE matches SET source_id = ${fixtures.providerSourceId}
         WHERE match_key = ${KEY_BEFORE}
      `;

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-foreign-match-52',
        matchKey: KEY_AFTER, roundCode: '52', roundNumber: 52, date: DATE,
      }), T122.foreignAfter);

      const rows = await fixtureMatches([KEY_BEFORE, KEY_AFTER]);
      expect(rows.map((row) => row.matchKey)).toEqual([KEY_BEFORE, KEY_AFTER]);
      // The foreign row was not touched at all: not rekeyed, not restamped.
      expect(rows[0]?.roundCode).toBe('51');
    });

    it('carries an active human override across a safe rekey', async () => {
      const SCOPE = 'issue122-131-override';
      const DATE = '2093-09-07';
      const KEY_BEFORE = 'issue122-131-override-key-61';
      const KEY_AFTER = 'issue122-131-override-key-62';

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-override-match-61',
        matchKey: KEY_BEFORE, roundCode: '61', roundNumber: 61, date: DATE,
      }), T122.overrideBefore);

      // A human pins the crowd figure. data_overrides.entity_key for a match
      // IS the match_key (073), which is precisely what a rekey moves —
      // migration 073's "survives a rekey" comment is false for this class.
      await seedOverride(KEY_BEFORE, 54321);

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-override-match-62',
        matchKey: KEY_AFTER, roundCode: '62', roundNumber: 62, date: DATE,
      }), T122.overrideAfter);

      const rows = await fixtureMatches([KEY_BEFORE, KEY_AFTER]);
      expect(rows.map((row) => row.matchKey)).toEqual([KEY_AFTER]);

      // §5.7. The decision moved with the match and is still effective, so the
      // next run cannot overwrite the field a human pinned.
      expect(await overridesOn(KEY_AFTER)).toEqual([
        { fieldGroup: 'attendance', isActive: true, overrideValues: { attendance: 54321 } },
      ]);
      // Retired, never deleted: afldb_import holds no DELETE here, and a
      // retired human decision is history worth keeping.
      expect(await overridesOn(KEY_BEFORE)).toEqual([
        { fieldGroup: 'attendance', isActive: false, overrideValues: { attendance: 54321 } },
      ]);

      const authority = await loadManualAuthority(sql, SEASON122);
      expect(authority({
        entity: 'matches', targetKey: { match_key: KEY_AFTER }, fields: ['attendance'],
      })).toBe('conflict');
    });

    it('refuses the rekey when both renderings carry a live override for the same '
      + 'field group', async () => {
      const SCOPE = 'issue122-131-override-clash';
      const DATE = '2093-09-08';
      const KEY_BEFORE = 'issue122-131-clash-key-71';
      const KEY_AFTER = 'issue122-131-clash-key-72';
      const RECORD_AFTER = 'issue122-131-clash-match-72';

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-clash-match-71',
        matchKey: KEY_BEFORE, roundCode: '71', roundNumber: 71, date: DATE,
      }), T122.overrideClashBefore);

      // Two live human decisions for one fixture, under two renderings. There
      // is no automatic answer to which one stands.
      await seedOverride(KEY_BEFORE, 11111);
      await seedOverride(KEY_AFTER, 22222);

      const outcome = await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: RECORD_AFTER,
        matchKey: KEY_AFTER, roundCode: '72', roundNumber: 72, date: DATE,
      }), T122.overrideClashAfter);

      expect(outcome.counters.canonicalRekeyRefusals).toBe(1);
      expect(outcome.counters.canonicalRowsInserted).toBe(0);
      expect(outcome.counters.canonicalRowsUpdated).toBe(0);

      // Nothing was written: not the rekey, not a duplicate, not the override.
      const rows = await fixtureMatches([KEY_BEFORE, KEY_AFTER]);
      expect(rows.map((row) => row.matchKey)).toEqual([KEY_BEFORE]);
      expect(rows[0]?.roundCode).toBe('71');
      expect(await overridesOn(KEY_BEFORE)).toEqual([
        { fieldGroup: 'attendance', isActive: true, overrideValues: { attendance: 11111 } },
      ]);
      expect(await overridesOn(KEY_AFTER)).toEqual([
        { fieldGroup: 'attendance', isActive: true, overrideValues: { attendance: 22222 } },
      ]);
      expect(await rekeyFindings(RECORD_AFTER)).toEqual([
        { refusal: 'rekey_override_conflict', targetTable: 'matches', resolvedAt: null },
      ]);
    });

    /* ============================================================== *
     * HIGH-1 (independent review) — a rekey refusal is a statement
     * about the FIXTURE, not about one table.
     *
     * Both refusals below used to stop the `matches` target and then let
     * the rest of the same real-world fixture write anyway:
     *
     *   - `rekey_would_merge` left the LIVE half of a duplicated fixture
     *     open, so its `match_period_scores` and its `player_match_stats`
     *     (a later unit, in the same transaction) still landed;
     *   - `rekey_override_conflict` refused the match rekey but left
     *     `matchId` pointing at the STALE row, so a pending period set
     *     could be inserted onto it.
     *
     * Either one deepens exactly the duplicated state this issue exists
     * to resolve. The contract is: refused fixture, nothing written, and
     * the specific refusal — never a generic failure — reported against
     * every target it withheld.
     * ============================================================== */

    /** Findings in a deterministic, collation-independent target order. */
    function byTarget<T extends { targetTable: string | null }>(rows: readonly T[]): T[] {
      return [...rows].sort((a, b) => (String(a.targetTable) < String(b.targetTable) ? -1 : 1));
    }

    it('withholds the whole fixture family when the matches target refuses '
      + 'rekey_would_merge', async () => {
      const SCOPE = 'issue122-131-mergefamily';
      // Clear of every other fixture's date: §5.3's candidate search keys on
      // (season, both club ids, at most one of round/date), and every fixture
      // in this suite shares the season and both clubs.
      const DATE = '2093-09-20';
      const KEY_STALE = 'issue122-131-mergefam-key-101';
      const KEY_LIVE = 'issue122-131-mergefam-key-102';
      const RECORD_STALE = 'issue122-131-mergefam-match-101';
      const RECORD_LIVE = 'issue122-131-mergefam-match-102';
      const RECORD_PLAYER = 'issue122-131-mergefam-player-102';
      const URL = 'issue122-players/M/Issue122_131_MergeFamily.html';
      const playerId = await seedPlayer('MergeFamily', URL);

      /** The player record for this fixture, at whatever stats it carries. */
      function playerOn(stats?: JsonValue): PlayerSpec {
        return {
          recordId: RECORD_PLAYER,
          url: URL,
          payloadOver: { match_key: KEY_LIVE, round_code: '102' },
          projectionOver: {
            match_key: KEY_LIVE,
            round_code: '102',
            round_number: 102,
            is_final: false,
            ...(stats === undefined ? {} : { stats }),
          },
        };
      }

      // One fixture, two canonical rows, and the live half fully populated:
      // four period rows and one player-match row.
      await apply122(bundle122({
        matches: [
          rekeyMatchSpec({
            scope: SCOPE, matchRecordId: RECORD_STALE,
            matchKey: KEY_STALE, roundCode: '101', roundNumber: 101, date: DATE,
          }),
          rekeyMatchSpec({
            scope: SCOPE, matchRecordId: RECORD_LIVE,
            matchKey: KEY_LIVE, roundCode: '102', roundNumber: 102, date: DATE,
          }),
        ],
        players: [playerOn()],
      }), T122.mergeFamilySeed);

      const seeded = await fixtureMatches([KEY_STALE, KEY_LIVE]);
      expect(seeded.map((row) => row.matchKey)).toEqual([KEY_STALE, KEY_LIVE]);
      const liveId = seeded[1]?.id as number;
      expect(await periods122(liveId)).toHaveLength(4);
      expect(await stats122(playerId)).toHaveLength(1);

      // The source retires '101' and publishes a correction to every part of
      // the fixture at once: the crowd, the period set and the player's kicks.
      const ledgerBefore = await ledger122();
      const outcome = await apply122(bundle122({
        matches: [rekeyMatchSpec({
          scope: SCOPE, matchRecordId: RECORD_LIVE,
          matchKey: KEY_LIVE, roundCode: '102', roundNumber: 102, date: DATE,
          attendance: 41000,
          periodScores: [
            { side: 'home', period: 1, goals: 4, behinds: 2, points: 26 },
            { side: 'away', period: 1, goals: 2, behinds: 3, points: 15 },
            { side: 'home', period: 2, goals: 7, behinds: 5, points: 47 },
            { side: 'away', period: 2, goals: 5, behinds: 6, points: 36 },
          ] as unknown as JsonValue,
        })],
        players: [playerOn(statsWith({ kicks: 9 }))],
      }), T122.mergeFamilyMove);

      // Three targets refused for one fixture: the match, its period set, and
      // the player-match row settled in a LATER unit of the same transaction.
      expect({
        rekeyRefusals: outcome.counters.canonicalRekeyRefusals,
        inserted: outcome.counters.canonicalRowsInserted,
        updated: outcome.counters.canonicalRowsUpdated,
        rekeyed: outcome.counters.canonicalMatchesRekeyed,
      }).toEqual({ rekeyRefusals: 3, inserted: 0, updated: 0, rekeyed: 0 });

      // Nothing moved: not the crowd, not the period set, not the player row.
      const [live] = await sql<{ attendance: number | null }[]>`
        SELECT attendance FROM matches WHERE match_key = ${KEY_LIVE}
      `;
      expect(live?.attendance).toBe(31000);
      expect((await periods122(liveId)).map((row) => row.goals).sort()).toEqual([2, 3, 5, 7]);
      const stats = await stats122(playerId);
      expect(stats).toHaveLength(1);
      expect(stats[0]?.kicks).toBe(5);

      // No ledger row anywhere: a withheld dependent is not a quiet write.
      expect(await ledger122()).toEqual(ledgerBefore);
      // And the refusal that stopped each one is named, not flattened.
      expect(byTarget(await rekeyFindings(RECORD_LIVE))).toEqual([
        { refusal: 'rekey_would_merge', targetTable: 'match_period_scores', resolvedAt: null },
        { refusal: 'rekey_would_merge', targetTable: 'matches', resolvedAt: null },
      ]);
      expect(await rekeyFindings(RECORD_PLAYER)).toEqual([
        { refusal: 'rekey_would_merge', targetTable: 'player_match_stats', resolvedAt: null },
      ]);
    });

    it('inserts no period row onto the stale match when rekey_override_conflict '
      + 'refuses the rekey', async () => {
      const SCOPE = 'issue122-131-clashfamily';
      const DATE = '2093-09-21';
      const KEY_BEFORE = 'issue122-131-clashfam-key-111';
      const KEY_AFTER = 'issue122-131-clashfam-key-112';
      const RECORD_AFTER = 'issue122-131-clashfam-match-112';
      const RECORD_PLAYER = 'issue122-131-clashfam-player';
      const URL = 'issue122-players/C/Issue122_131_ClashFamily.html';
      const playerId = await seedPlayer('ClashFamily', URL);

      function playerOn(matchKey: string, roundCode: string, stats?: JsonValue): PlayerSpec {
        return {
          recordId: RECORD_PLAYER,
          url: URL,
          payloadOver: { match_key: matchKey, round_code: roundCode },
          projectionOver: {
            match_key: matchKey,
            round_code: roundCode,
            round_number: Number(roundCode),
            is_final: false,
            ...(stats === undefined ? {} : { stats }),
          },
        };
      }

      // The stale row is seeded with NO period set at all — an empty
      // `period_scores` establishes no `match_period_scores` target — so its
      // canonical baseline for that target is genuinely "no row". That is the
      // exact shape in which the dependent insert used to succeed while the
      // match rekey was being refused.
      await apply122(bundle122({
        matches: [rekeyMatchSpec({
          scope: SCOPE, matchRecordId: 'issue122-131-clashfam-match-111',
          matchKey: KEY_BEFORE, roundCode: '111', roundNumber: 111, date: DATE,
          periodScores: [] as unknown as JsonValue,
        })],
        players: [playerOn(KEY_BEFORE, '111')],
      }), T122.clashFamilySeed);

      const seeded = await fixtureMatches([KEY_BEFORE]);
      const staleId = seeded[0]?.id as number;
      expect(await periods122(staleId)).toHaveLength(0);
      expect(await stats122(playerId)).toHaveLength(1);

      // Two live human decisions, one under each rendering: the carry has no
      // automatic answer, so the rekey is refused inside the savepoint.
      await seedOverride(KEY_BEFORE, 11111);
      await seedOverride(KEY_AFTER, 22222);

      const ledgerBefore = await ledger122();
      const outcome = await apply122(bundle122({
        matches: [rekeyMatchSpec({
          scope: SCOPE, matchRecordId: RECORD_AFTER,
          matchKey: KEY_AFTER, roundCode: '112', roundNumber: 112, date: DATE,
        })],
        players: [playerOn(KEY_AFTER, '112', statsWith({ kicks: 8 }))],
      }), T122.clashFamilyMove);

      expect({
        inserted: outcome.counters.canonicalRowsInserted,
        updated: outcome.counters.canonicalRowsUpdated,
        rekeyed: outcome.counters.canonicalMatchesRekeyed,
      }).toEqual({ inserted: 0, updated: 0, rekeyed: 0 });

      // ZERO period rows on the stale row: the match kept the retired
      // rendering, so nothing may be attached to it.
      expect(await periods122(staleId)).toHaveLength(0);
      // The row itself did not move, and no duplicate was invented.
      const rows = await fixtureMatches([KEY_BEFORE, KEY_AFTER]);
      expect(rows.map((row) => row.matchKey)).toEqual([KEY_BEFORE]);
      expect(rows[0]?.roundCode).toBe('111');
      // The player family was withheld too, and its existing row is untouched.
      const stats = await stats122(playerId);
      expect(stats).toHaveLength(1);
      expect(stats[0]?.kicks).toBe(5);
      expect(await ledger122()).toEqual(ledgerBefore);
      // Both human decisions still stand, exactly as they were left.
      expect(await overridesOn(KEY_BEFORE)).toEqual([
        { fieldGroup: 'attendance', isActive: true, overrideValues: { attendance: 11111 } },
      ]);
      expect(await overridesOn(KEY_AFTER)).toEqual([
        { fieldGroup: 'attendance', isActive: true, overrideValues: { attendance: 22222 } },
      ]);
      expect(byTarget(await rekeyFindings(RECORD_AFTER)).map((row) => row.refusal))
        .toEqual(['rekey_override_conflict', 'rekey_override_conflict']);
      // The player target never resolved in the first place — the live
      // rendering has no canonical row for it to key on — so it is withheld by
      // the ordinary fail-closed path and opens no rekey finding of its own.
      // What matters is that it wrote nothing, which is asserted above.
      expect(await rekeyFindings(RECORD_PLAYER)).toEqual([]);
    });

    it('counts a healed apply-failure finding in dataIssuesResolved (AFLDB-ISSUE-293)', async () => {
      const SCOPE = 'issue122-293-heal';
      const DATE = '2093-09-30';
      const KEY_BEFORE = 'issue122-293-heal-key-81';
      const KEY_AFTER = 'issue122-293-heal-key-82';
      const RECORD_AFTER = 'issue122-293-heal-match-82';
      const after = () => rekeyBundle({
        scope: SCOPE, matchRecordId: RECORD_AFTER,
        matchKey: KEY_AFTER, roundCode: '82', roundNumber: 82, date: DATE,
      });

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-293-heal-match-81',
        matchKey: KEY_BEFORE, roundCode: '81', roundNumber: 81, date: DATE,
      }), T122.healBefore);

      // Two live decisions, one under each rendering: the rekey is refused and a finding opens.
      await seedOverride(KEY_BEFORE, 11111);
      await seedOverride(KEY_AFTER, 22222);
      const refused = await apply122(after(), T122.healRefused);
      expect(refused.counters.canonicalRekeyRefusals).toBe(1);
      expect(refused.counters.dataIssuesResolved).toBe(0);
      expect(await rekeyFindings(RECORD_AFTER)).toEqual([
        { refusal: 'rekey_override_conflict', targetTable: 'matches', resolvedAt: null },
      ]);

      // The cause is removed (one decision withdrawn) and the same observation is applied again:
      // the rekey now proceeds, and the finding it had opened is closed by that apply. The
      // run's disagreement pass restores nothing, so only the heal can make the counter 1.
      await sql`
        DELETE FROM data_overrides WHERE entity_type = 'matches' AND entity_key = ${KEY_AFTER}
      `;
      const healed = await apply122(after(), T122.healApplied);
      expect(healed.counters.canonicalMatchesRekeyed).toBe(1);
      expect(healed.counters.canonicalRekeyRefusals).toBe(0);
      const [finding] = await rekeyFindings(RECORD_AFTER);
      expect(finding.resolvedAt).not.toBeNull();
      expect(healed.counters.dataIssuesResolved).toBe(1);
    });

    it('rekeys in place when only the match_date moves, and the identical rerun '
      + 'writes nothing', async () => {
      const SCOPE = 'issue122-131-dateonly';
      const KEY_BEFORE = 'issue122-131-date-key-121';
      const KEY_AFTER = 'issue122-131-date-key-122';
      const RECORD_AFTER = 'issue122-131-date-match-122';

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-date-match-121',
        matchKey: KEY_BEFORE, roundCode: '121', roundNumber: 121, date: '2093-09-22',
      }), T122.dateOnlyBefore);
      const seeded = await fixtureMatches([KEY_BEFORE]);
      expect(seeded).toHaveLength(1);

      // The OTHER half of §5.3's one-component budget: the round is untouched
      // and the fixture is simply played a day later than first published.
      const moved = await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: RECORD_AFTER,
        matchKey: KEY_AFTER, roundCode: '121', roundNumber: 121, date: '2093-09-23',
      }), T122.dateOnlyAfter);

      expect(moved.counters.canonicalMatchesRekeyed).toBe(1);
      expect(moved.counters.canonicalRowsInserted).toBe(0);
      const after = await fixtureMatches([KEY_BEFORE, KEY_AFTER]);
      expect(after.map((row) => row.matchKey)).toEqual([KEY_AFTER]);
      expect(after[0]?.id).toBe(seeded[0]?.id);
      expect(after[0]?.matchDate).toBe('2093-09-23');
      expect(after[0]?.roundCode).toBe('121');

      // §5.9. The next run finds the row on the first lookup and writes
      // nothing at all — a moved date is a correction, not a source of drift.
      const rerun = await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: RECORD_AFTER,
        matchKey: KEY_AFTER, roundCode: '121', roundNumber: 121, date: '2093-09-23',
      }), T122.dateOnlyRerun);
      expect({
        rekeyed: rerun.counters.canonicalMatchesRekeyed,
        inserted: rerun.counters.canonicalRowsInserted,
        updated: rerun.counters.canonicalRowsUpdated,
        refused: rerun.counters.canonicalRekeyRefusals,
      }).toEqual({ rekeyed: 0, inserted: 0, updated: 0, refused: 0 });
      expect((await fixtureMatches([KEY_BEFORE, KEY_AFTER])).map((row) => row.id))
        .toEqual([seeded[0]?.id]);
    });

    it('rekeys in place when ONLY the match_key rendering changed (the bulk '
      + 'club-rendering vector, §10 risk 3)', async () => {
      const SCOPE = 'issue122-131-rendering';
      const DATE = '2093-09-24';
      const KEY_BEFORE = 'issue122-131-render-key-131-oldname';
      const KEY_AFTER = 'issue122-131-render-key-131-newname';
      const RECORD_AFTER = 'issue122-131-render-match-131-newname';

      await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: 'issue122-131-render-match-131-oldname',
        matchKey: KEY_BEFORE, roundCode: '131', roundNumber: 131, date: DATE,
      }), T122.renderingBefore);
      const seeded = await fixtureMatches([KEY_BEFORE]);
      expect(seeded).toHaveLength(1);

      // `match_key` embeds `clubs.name_of(...)`, so editing `clubs.json`
      // rekeys matches with NO upstream change at all, potentially every match
      // of that club in one run (§10 risk 3). Season, both resolved club ids,
      // the round and the date are all identical here; the rendering is the
      // only thing that moved, which is inside §5.3's budget of at most one
      // moved component and is therefore a safe in-place rekey.
      const outcome = await apply122(rekeyBundle({
        scope: SCOPE, matchRecordId: RECORD_AFTER,
        matchKey: KEY_AFTER, roundCode: '131', roundNumber: 131, date: DATE,
      }), T122.renderingAfter);

      expect(outcome.counters.canonicalMatchesRekeyed).toBe(1);
      expect(outcome.counters.canonicalRowsInserted).toBe(0);
      expect(outcome.counters.canonicalRekeyRefusals).toBe(0);

      const after = await fixtureMatches([KEY_BEFORE, KEY_AFTER]);
      expect(after.map((row) => row.matchKey)).toEqual([KEY_AFTER]);
      expect(after[0]?.id).toBe(seeded[0]?.id);
      // Nothing but the rendering and its provenance moved.
      expect({
        roundCode: after[0]?.roundCode,
        matchDate: after[0]?.matchDate,
        homeClubId: after[0]?.homeClubId,
        awayClubId: after[0]?.awayClubId,
      }).toEqual({
        roundCode: '131',
        matchDate: DATE,
        homeClubId: seeded[0]?.homeClubId,
        awayClubId: seeded[0]?.awayClubId,
      });
      expect(after[0]?.sourceRecordId).toBe(RECORD_AFTER);
      // The move is a first-class field change: audited under both renderings.
      const rekeyRow = (await ledger122())
        .filter((row) => row.externalRecordId === RECORD_AFTER && row.targetTable === 'matches');
      expect(rekeyRow).toHaveLength(1);
      expect(rekeyRow[0]?.verb).toBe('update');
      expect((rekeyRow[0]?.previousValues as Record<string, JsonValue>).match_key)
        .toBe(KEY_BEFORE);
      expect((rekeyRow[0]?.newValues as Record<string, JsonValue>).match_key).toBe(KEY_AFTER);
    });

    it('names the numerically latest settle batch in the exception report, not '
      + 'the lexicographically latest', async () => {
      // `import_batches.id` is bigint and the report selects it as `id::text`.
      // A bare `ORDER BY id DESC` binds to that OUTPUT ALIAS, so the newest
      // batch was ordered as TEXT: '99999999' sorts above '100000000' and the
      // report named a stale batch. It only misfires once the id crosses a
      // digit-count boundary, which is why it survived unnoticed. Explicit
      // ids reproduce that boundary without waiting for the sequence.
      const OLDER = '99999999';
      const NEWER = '100000000';
      const notes = `AFLDB-ISSUE-099 settle; snapshot=${LABEL122}; `
        + `season=${SEASON122}; mode=apply`;
      for (const [id, read] of [[OLDER, 7], [NEWER, 9]] as const) {
        await sql`
          INSERT INTO import_batches (
            id, source_id, tool, target_table, records_read, records_rejected,
            status, completed_at, notes
          ) OVERRIDING SYSTEM VALUE VALUES (
            ${id}::bigint, ${fixtures.sourceId}, ${SETTLE_BATCH_TOOL}, 'matches',
            ${read}, 0, 'completed', now(), ${notes}
          )
        `;
      }
      try {
        const report = await buildSettleExceptionReport(sql, { season: SEASON122 });
        expect(report.latestBatch?.batchId).toBe(NEWER);
        expect(report.latestBatch?.recordsRead).toBe(9);
      } finally {
        await sql`DELETE FROM import_batches WHERE id IN (${OLDER}::bigint, ${NEWER}::bigint)`;
      }
    });
  });

  /* ================================================================ *
   * AFLDB-ISSUE-131 §8 — the supervised remediation tool.
   *
   * The §5.3/§5.4 fix stops the defect recurring. This tool is for rows that
   * went stale BEFORE it shipped, and it is deliberately weaker than the
   * settle: it never deletes, never merges, never guesses a rendering, and
   * writes nothing without an explicit --apply carrying the hash of the plan
   * the operator read.
   *
   * The fixtures below use record ids that ARE their match_keys, which is the
   * production convention (import_fitzroy_core.py:1221-1224 vs :1615) and the
   * one the tool proves per fixture before it will rekey anything.
   * ================================================================ */
  describe('AFLDB-ISSUE-131 §8 — repair-match-rekeys', () => {
    const SCOPE_FIX = 'issue122-131-repair';
    const KEY_FIX_STALE = 'issue122-131-repair-101';
    const KEY_FIX_LIVE = 'issue122-131-repair-102';
    const FIX_DATE = '2093-09-10';

    const SCOPE_AMB = 'issue122-131-repair-amb';
    const KEY_AMB_A = 'issue122-131-repair-amb-201';
    const KEY_AMB_B = 'issue122-131-repair-amb-202';
    const KEY_AMB_LIVE = 'issue122-131-repair-amb-203';
    const AMB_DATE = '2093-09-11';

    /**
     * A settle bundle whose match record id IS its `match_key`, exactly as the
     * emitter builds both from the same five components.
     */
    function conventionalBundle(spec: {
      scope: string; keys: readonly { matchKey: string; roundCode: string; roundNumber: number }[];
      date: string;
    }): SettleBundle {
      return bundle122({
        matches: spec.keys.map((entry) => ({
          recordId: entry.matchKey,
          matchKey: entry.matchKey,
          scope: spec.scope,
          payloadOver: {
            round_code: entry.roundCode,
            round_number: entry.roundNumber,
            match_date: spec.date,
          },
          projectionOver: {
            round_code: entry.roundCode,
            round_number: entry.roundNumber,
            match_date: spec.date,
          },
        })),
        players: [],
      });
    }

    function repair(argv: readonly string[]): Promise<RepairOutcome> {
      const lines: string[] = [];
      return runRepairMatchRekeys(
        [...argv, '--season', String(SEASON122), '--acknowledge-completed-season'],
        { sql, log: (line) => lines.push(line) },
      );
    }

    async function matchByKey(matchKey: string): Promise<{
      id: number; roundCode: string; sourceRecordId: string | null;
    } | undefined> {
      const [row] = await sql<{
        id: number; roundCode: string; sourceRecordId: string | null;
      }[]>`
        SELECT id::int AS id, round_code AS "roundCode",
               source_record_id AS "sourceRecordId"
          FROM matches WHERE match_key = ${matchKey}
      `;
      return row;
    }

    it('refuses --apply without the plan hash, and rejects an unknown flag', () => {
      expect(() => parseRepairArgs(['--season', '2026', '--apply'])).toThrow(/--plan-hash/);
      expect(() => parseRepairArgs(['--season', '2026', '--aply'])).toThrow(/Unknown flag/);
      expect(() => parseRepairArgs(['--apply'])).toThrow(/--season/);
      expect(parseRepairArgs(['--season', '2026'])).toEqual({
        season: 2026, apply: false, planHash: null, acknowledgeCompletedSeason: false,
      });
    });

    it('refuses a season this pipeline does not own unless it is acknowledged', async () => {
      await expect(runRepairMatchRekeys(
        ['--season', String(SEASON122)], { sql, log: () => {} },
      )).rejects.toThrow(/in_progress_seasons/);
    });

    it('plans, applies and then finds nothing left to do', async () => {
      // 1. The stale row: settled canonically under round 101.
      await apply122(conventionalBundle({
        scope: SCOPE_FIX, date: FIX_DATE,
        keys: [{ matchKey: KEY_FIX_STALE, roundCode: '101', roundNumber: 101 }],
      }), '2093-05-10T00:00:00Z');
      const staleRow = await matchByKey(KEY_FIX_STALE);
      expect(staleRow).toBeDefined();

      // 2. The source revises the round. Observed and projected, but NOT
      //    applied — which is exactly the state a pre-fix settle left behind:
      //    the old identity is swept absent and the new one has no canonical
      //    row. The absence sweep is what stamps `absent_since`, and §19 only
      //    ever lets it do so inside a proven-complete enumeration.
      await apply122(conventionalBundle({
        scope: SCOPE_FIX, date: FIX_DATE,
        keys: [{ matchKey: KEY_FIX_LIVE, roundCode: '102', roundNumber: 102 }],
      }), '2093-05-11T00:00:00Z', { autoApply: false });
      expect(await matchByKey(KEY_FIX_LIVE)).toBeUndefined();

      // 3. Dry run. Plans the repair and writes NOTHING.
      const dry = await repair([]);
      const planned = dry.plan.filter((entry) => entry.matchKey === KEY_FIX_LIVE);
      expect(planned).toHaveLength(1);
      expect(planned[0]?.action).toBe('rekey_in_place');
      expect(planned[0]?.live).toBeNull();
      expect(planned[0]?.stale.map((row) => row.id)).toEqual([staleRow?.id]);
      // The child rows are exactly why the id is preserved rather than the row
      // replaced: four period rows hang off it.
      expect(planned[0]?.stale[0]?.children.periodScores).toBe(4);
      expect(dry.applied).toBe(false);
      expect(await matchByKey(KEY_FIX_STALE)).toBeDefined();

      // 4. Applying a plan hash that is not the current plan is refused.
      await expect(repair(['--apply', '--plan-hash', 'deadbeef']))
        .rejects.toThrow(/plan has changed/);
      expect(await matchByKey(KEY_FIX_STALE)).toBeDefined();

      // 5. The real repair. One UPDATE, the id preserved, no DELETE anywhere.
      const applied = await repair(['--apply', '--plan-hash', dry.planHash]);
      expect(applied.applied).toBe(true);
      expect(applied.rekeyed).toBe(1);

      expect(await matchByKey(KEY_FIX_STALE)).toBeUndefined();
      const repaired = await matchByKey(KEY_FIX_LIVE);
      expect(repaired?.id).toBe(staleRow?.id);
      expect(repaired?.roundCode).toBe('102');
      expect(repaired?.sourceRecordId).toBe(KEY_FIX_LIVE);
      expect(await periods122(repaired?.id as number)).toHaveLength(4);

      // §8.7. The audit row, naming both renderings.
      const [ledger] = await sql<{
        verb: string; previousValues: JsonValue; newValues: JsonValue; targetKey: JsonValue;
      }[]>`
        SELECT verb, previous_values AS "previousValues", new_values AS "newValues",
               target_key AS "targetKey"
          FROM canonical_applications
         WHERE external_record_id = ${KEY_FIX_LIVE} AND target_table = 'matches'
         ORDER BY id DESC LIMIT 1
      `;
      expect(ledger?.verb).toBe('update');
      expect(ledger?.targetKey).toEqual({ match_key: KEY_FIX_LIVE });
      expect((ledger?.previousValues as Record<string, unknown>)?.match_key)
        .toBe(KEY_FIX_STALE);
      expect((ledger?.newValues as Record<string, unknown>)?.match_key).toBe(KEY_FIX_LIVE);

      // 6. Idempotent: the fixture is no longer stale, so there is nothing to plan.
      const rerun = await repair([]);
      expect(rerun.plan.filter((entry) => entry.matchKey === KEY_FIX_LIVE)).toHaveLength(0);
      expect(rerun.rekeyed).toBe(0);
    });

    it('refuses rather than guessing when two retired rows could be the fixture', async () => {
      // Two canonical rows for one fixture, both settled, both then retired by
      // a third identity. There is no automatic answer to which is which.
      await apply122(conventionalBundle({
        scope: SCOPE_AMB, date: AMB_DATE,
        keys: [
          { matchKey: KEY_AMB_A, roundCode: '201', roundNumber: 201 },
          { matchKey: KEY_AMB_B, roundCode: '202', roundNumber: 202 },
        ],
      }), '2093-05-12T00:00:00Z');
      await apply122(conventionalBundle({
        scope: SCOPE_AMB, date: AMB_DATE,
        keys: [{ matchKey: KEY_AMB_LIVE, roundCode: '203', roundNumber: 203 }],
      }), '2093-05-13T00:00:00Z', { autoApply: false });

      const dry = await repair([]);
      const planned = dry.plan.filter((entry) => entry.matchKey === KEY_AMB_LIVE);
      expect(planned).toHaveLength(1);
      expect(planned[0]?.action).toBe('refuse');
      expect(planned[0]?.refusal).toBe('rekey_ambiguous');
      expect(planned[0]?.stale).toHaveLength(2);

      // --apply changes nothing for a refused fixture, and refuses no writes
      // into the rest of the run either: both rows are exactly where they were.
      const applied = await repair(['--apply', '--plan-hash', dry.planHash]);
      expect(applied.refused).toBeGreaterThanOrEqual(1);
      expect((await matchByKey(KEY_AMB_A))?.roundCode).toBe('201');
      expect((await matchByKey(KEY_AMB_B))?.roundCode).toBe('202');
      expect(await matchByKey(KEY_AMB_LIVE)).toBeUndefined();
    });
  });

  /* ---------------------------------------------------------------- *
   * AFLDB-ISSUE-257 F-S9-03 — durable Match Sheet authority through the
   * real settle. The WRITER under test is the real `saveMatchSheet` /
   * `returnMatchSheetToSource`, the settle is the real `runSettleAfltables`,
   * and the rekey paths are the real settle rekey and `repair-match-rekeys`.
   *
   * SCHEMA STATE. A durable record can only exist once migration 110 widens the
   * `data_overrides.entity_type` CHECK (State B). Under State A every case
   * returns early (the same probe `data-editor.test.ts` uses): there is nothing
   * to prove through the settle, and the writer's own State A refusal is
   * proved there.
   *
   * KEYS. A durable key is `<match_key>|<identity>` and a match key must start
   * with its season (`^\d{4}\|`), so every match key here is `2093|issue122-257-…`.
   * By the emitter's convention (and `repair-match-rekeys`'s §3.6 proof) the match
   * record id IS its match key, so `cleanup122` also sweeps `2093|issue122-%`.
   * Each case owns its fixture (match key, date, round, record ids) so no case
   * observes another's state, and every case deletes the authority it created in
   * a `finally`.
   *
   * WHY F-PR-03 'KEEP THE ROW' HAS NO SETTLE CASE. A manual addition is an unowned
   * row (`source_id IS NULL`); the settle's E3 refuses an unowned row and no code
   * path sets `source_id` on an UPDATE (§19.1(e)), so a settle can never make that
   * row source-owned. The owned branch is reached only by the fitzRoy core reload
   * (`SETTLING_SOURCE_KEYS`), which this suite cannot run, and is proved at the
   * writer in `data-editor.test.ts`. What THIS suite proves is the precondition: a
   * settle that now carries the added player neither adopts nor drops the row nor
   * its authority, and Return to source then deletes it and the next settle
   * restores the source's own row.
   * ---------------------------------------------------------------- */

  describe('Durable Match Sheet authority through the settle (AFLDB-ISSUE-257 F-S9-03)', () => {
    const NOTE = 'issue122-257 settle authority test';
    const REC = `${PREFIX122}257-`;
    const KEY_ROOT = `${SEASON122}|${REC}`;
    const URL_A = `${PREFIX122}players/2/Issue122_257_A.html`;
    const URL_B = `${PREFIX122}players/2/Issue122_257_B.html`;
    const URL_C = `${PREFIX122}players/2/Issue122_257_C.html`;

    type Fx = { matchKey: string; scope: string; round: string; roundNumber: number; date: string };
    type Stat = Record<string, JsonValue>;
    type PmsRow = {
      id: number; playerId: number; clubId: number; jumperNumber: string | null;
      goals: number | null; behinds: number | null; kicks: number | null;
      handballs: number | null; disposals: number | null; marks: number | null;
      tackles: number | null; hitouts: number | null; freesFor: number | null;
      freesAgainst: number | null; sourceId: number | null; sourceKey: string | null;
    };
    type AuthRow = {
      entityKey: string; fieldGroup: string; isActive: boolean; overrideValues: JsonValue;
    };

    let storable = false;
    let priorImportUrl: string | undefined;
    let tick = 0;
    let playerA = 0;
    let playerB = 0;
    let playerC = 0;

    /** Strictly increasing observation times, later than every T122 value. */
    const at = (): string => {
      tick += 1;
      const part = (n: number): string => String(n).padStart(2, '0');
      return `2093-10-01T${part(Math.floor(tick / 3600))}:${part(Math.floor(tick / 60) % 60)}:${part(tick % 60)}Z`;
    };

    /**
     * One real-world fixture. `variant` renders the SAME fixture (date, clubs) under
     * another round and key, which is what an upstream rekey is. Distinct `n` gives
     * a distinct date and round, so no case can be mistaken for another's rekey.
     */
    const fixture = (tag: string, n: number, variant = 1): Fx => ({
      matchKey: `${KEY_ROOT}${tag}-${variant}`,
      scope: `${REC}scope-${tag}`,
      round: String(110 + n * 3 + variant),
      roundNumber: 110 + n * 3 + variant,
      date: `2093-07-${String(n).padStart(2, '0')}`,
    });

    /** Consistent: disposals = kicks + handballs, so the real writer accepts the row. */
    const BASE: Stat = {
      goals: 3, behinds: 2, kicks: 12, handballs: 8, disposals: 20, marks: 5,
      tackles: 4, hitouts: 1, frees_for: 1, frees_against: 2,
    };

    /**
     * One player record. The payload carries the stats too, so a changed stat is a
     * new observation VERSION (the spine versions on the payload); `revision` moves
     * the payload alone.
     */
    const playerSpec = (
      f: Fx, recordId: string, url: string, jumper: string, stats: Stat = {}, revision?: number,
    ): PlayerSpec => {
      const seen: Stat = { ...BASE, ...stats };
      return {
        recordId,
        url,
        payloadOver: {
          match_key: f.matchKey,
          round_code: f.round,
          stats_seen: seen,
          ...(revision === undefined ? {} : { revision }),
        },
        projectionOver: {
          match_key: f.matchKey,
          round_code: f.round,
          round_number: f.roundNumber,
          is_final: false,
          jumper_number: jumper,
          stats: statsWith(seen),
        },
      };
    };

    const bundleOf = (f: Fx, players: readonly PlayerSpec[]): SettleBundle => bundle122({
      matches: [{
        recordId: f.matchKey,
        matchKey: f.matchKey,
        scope: f.scope,
        payloadOver: {
          round_code: f.round, round_number: f.roundNumber,
          round_type: 'home_and_away', match_date: f.date,
        },
        projectionOver: {
          round_code: f.round, round_number: f.roundNumber,
          round_type: 'home_and_away', is_final: false, match_date: f.date,
        },
      }],
      players,
    });

    const settle = (
      f: Fx, players: readonly PlayerSpec[], over: Parameters<typeof apply122>[2] = {},
    ): Promise<SettleRunResult> => apply122(bundleOf(f, players), at(), over);

    const seed = async (f: Fx, players: readonly PlayerSpec[]): Promise<MatchRow> => {
      await settle(f, players);
      const match = await matchRow122(f.matchKey);
      expect(match, 'the first settle inserts the match').toBeDefined();
      return match as MatchRow;
    };

    const pmsOf = async (matchId: number, playerId: number): Promise<PmsRow | undefined> => {
      const [row] = await sql<PmsRow[]>`
        SELECT s.id::int AS id, s.player_id::int AS "playerId", s.club_id::int AS "clubId",
               s.jumper_number AS "jumperNumber", s.goals::int AS goals,
               s.behinds::int AS behinds, s.kicks::int AS kicks,
               s.handballs::int AS handballs, s.disposals::int AS disposals,
               s.marks::int AS marks, s.tackles::int AS tackles, s.hitouts::int AS hitouts,
               s.frees_for::int AS "freesFor", s.frees_against::int AS "freesAgainst",
               s.source_id::int AS "sourceId", src.key AS "sourceKey"
          FROM player_match_stats s
          LEFT JOIN sources src ON src.id = s.source_id
         WHERE s.match_id = ${matchId} AND s.player_id = ${playerId}
      `;
      return row;
    };

    /** Every ISSUE-257 record under one match (the §18.3 prefix, never a wildcard). */
    const authorityOf = async (matchKey: string): Promise<AuthRow[]> => {
      const rows = await sql<AuthRow[]>`
        SELECT entity_key AS "entityKey", field_group AS "fieldGroup",
               is_active AS "isActive", override_values AS "overrideValues"
          FROM data_overrides
         WHERE entity_type = 'player_match_stats'
           AND starts_with(entity_key, ${matchKey}::text || '|')
         ORDER BY entity_key, field_group
      `;
      return [...rows];
    };

    const shape = (rows: readonly AuthRow[]) => rows.map((row) => ({
      entityKey: row.entityKey, group: row.fieldGroup, active: row.isActive, values: row.overrideValues,
    }));

    const pmsLedger = async (recordId: string): Promise<LedgerRow[]> =>
      (await ledger122()).filter(
        (row) => row.externalRecordId === recordId && row.targetTable === 'player_match_stats',
      );

    /** The twelve Match Sheet values of an existing row, with the named changes. */
    const sheetValues = (
      row: PmsRow, over: Partial<PlayerMatchStatInput> = {},
    ): PlayerMatchStatInput => ({
      playerId: row.playerId, clubId: row.clubId, jumperNumber: row.jumperNumber,
      goals: row.goals, behinds: row.behinds, kicks: row.kicks, handballs: row.handballs,
      disposals: row.disposals, marks: row.marks, tackles: row.tackles, hitouts: row.hitouts,
      freesFor: row.freesFor, freesAgainst: row.freesAgainst, ...over,
    });

    /** A player the source does not carry: an addition to the sheet. */
    const added = (playerId: number): PlayerMatchStatInput => ({
      playerId, clubId: fixtures.awayClubId, jumperNumber: '44',
      goals: 1, behinds: 0, kicks: 10, handballs: 5, disposals: 15,
      marks: 3, tackles: 2, hitouts: 0, freesFor: 1, freesAgainst: 0,
    });

    /** The REAL Match Sheet writer, with the stale token the editor would hold now. */
    const saveSheet = async (
      matchId: number, players: PlayerMatchStatInput[], removedPlayerIds: number[] = [],
    ): Promise<void> => {
      const result = await saveMatchSheet({
        matchId, syncMatchScores: false, players, removedPlayerIds,
        adminUserId: ids122.adminUserId, note: NOTE,
        staleToken: await loadMatchSheetStaleToken(sql, matchId),
      });
      expect(result.ok, JSON.stringify(result)).toBe(true);
    };

    const correct = async (
      matchId: number, playerId: number, over: Partial<PlayerMatchStatInput>,
    ): Promise<void> => {
      const row = await pmsOf(matchId, playerId);
      expect(row, 'the row to correct exists').toBeDefined();
      await saveSheet(matchId, [sheetValues(row as PmsRow, over)]);
    };

    const returnIt = (matchId: number, playerId: number) => returnMatchSheetToSource({
      matchId, playerId, adminUserId: ids122.adminUserId, note: NOTE,
    });

    /** The addition's two records, `lineup {present:true}` then `match_sheet`. */
    const expectAdditionRecords = async (f: Fx, active: boolean): Promise<void> => {
      const keyC = `${f.matchKey}|afltables:${URL_C}`;
      const records = await authorityOf(f.matchKey);
      expect(records.map((r) => [r.entityKey, r.fieldGroup, r.isActive]))
        .toEqual([[keyC, 'lineup', active], [keyC, 'match_sheet', active]]);
      expect(records[0].overrideValues).toEqual({ present: true });
    };

    const repair = (argv: readonly string[]): Promise<RepairOutcome> => runRepairMatchRekeys(
      [...argv, '--season', String(SEASON122), '--acknowledge-completed-season'],
      { sql, log: () => {} },
    );

    /** Zero residue: the authority this suite creates, and its audit rows. */
    const cleanupAuthority = async (): Promise<void> => {
      await sql`
        DELETE FROM data_overrides
         WHERE entity_type = 'player_match_stats' AND entity_key LIKE ${`${KEY_ROOT}%`}
      `;
      await sql`DELETE FROM data_edits WHERE admin_user_id = ${ids122.adminUserId} AND note = ${NOTE}`;
    };

    const seedPlayer = async (name: string, url: string): Promise<number> => {
      const [player] = await sql<{ id: number }[]>`
        INSERT INTO players (display_name, sort_name, search_name, slug)
        VALUES (${`Issue257 ${name}`}, ${`${name}, Issue257`}, ${`issue257 ${name.toLowerCase()}`},
                ${`${SLUG122}257-${name.toLowerCase()}`})
        RETURNING id::int AS id
      `;
      await sql`
        INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
        VALUES (${fixtures.sourceId}, ${url}, ${player.id}, 'unique', 'afltables_profile_url')
      `;
      return player.id;
    };

    beforeAll(async () => {
      // The real writer opens its own connection from this variable.
      priorImportUrl = process.env.AFLDB_IMPORT_DATABASE_URL;
      process.env.AFLDB_IMPORT_DATABASE_URL = process.env.AFLDB_TEST_DATABASE_URL;
      storable = await playerMatchStatsAuthorityStorable(sql);
      await cleanupAuthority();
      if (!storable) return;
      playerA = await seedPlayer('A', URL_A);
      playerB = await seedPlayer('B', URL_B);
      playerC = await seedPlayer('C', URL_C);
    });

    afterAll(async () => {
      await cleanupGate.removeFixtures('the durable-authority rows and audit rows', cleanupAuthority);
      // The environment is restored either way: it removes no fixture.
      if (priorImportUrl === undefined) delete process.env.AFLDB_IMPORT_DATABASE_URL;
      else process.env.AFLDB_IMPORT_DATABASE_URL = priorImportUrl;
      // The fixture rows (matches, stats, players, identities, spine) are removed
      // by `cleanup122`, in the enclosing afterAll.
    });

    const scenario = (name: string, body: () => Promise<void>): void => {
      it(name, async () => {
        // State A (migration 110 not applied): no durable authority can exist, so
        // there is nothing to prove through the settle.
        if (!storable) return;
        // AFLDB-ISSUE-274 §20. `cleanupAuthority` runs after the body on every path EXCEPT when
        // work is unresolved (an `UnresolvedWorkError` from `settleBehindHolder`); the gate also
        // refuses to start a scenario on top of such work.
        await cleanupGate.scenario(body, cleanupAuthority);
      }, SCENARIO_TIMEOUT_MS);
    };

    scenario('a corrected field survives the settle, on a retry and when the source moves', async () => {
      const f = fixture('keep', 1);
      const a = playerSpec(f, `${REC}p-keep-a`, URL_A, '9');
      const match = await seed(f, [a]);
      expect(await pmsOf(match.id, playerA))
        .toMatchObject({ goals: 3, marks: 5, sourceId: fixtures.sourceId });

      // The REAL writer: one field of an AFL Tables-owned row.
      await correct(match.id, playerA, { goals: 9 });
      expect(await pmsOf(match.id, playerA))
        .toMatchObject({ goals: 9, sourceId: fixtures.sourceId });
      const recorded = [{
        entityKey: `${f.matchKey}|afltables:${URL_A}`,
        group: 'match_sheet', active: true, values: { goals: 9 },
      }];
      expect(shape(await authorityOf(f.matchKey))).toEqual(recorded);

      // The same observation again. The §9.3 retry re-offers a target whose
      // canonical state differs from the source, which is exactly how this
      // correction used to be reverted.
      const retry = await settle(f, [a]);
      expect(retry.counters.canonicalRowsUpdated).toBe(0);
      expect(retry.counters.canonicalApplicationsLogged).toBe(0);
      expect((await pmsOf(match.id, playerA))?.goals).toBe(9);

      // The source moves the very field the human decided.
      const moved = playerSpec(f, a.recordId, URL_A, '9', { goals: 4 });
      const run = await settle(f, [moved]);
      expect(run.counters.versionsAppended).toBeGreaterThanOrEqual(1);
      expect(run.counters.canonicalRowsUpdated).toBe(0);
      expect((await pmsOf(match.id, playerA))?.goals).toBe(9);
      expect((await pmsLedger(a.recordId)).map((row) => row.verb)).toEqual(['insert']);
      expect(shape(await authorityOf(f.matchKey))).toEqual(recorded);
    });

    scenario('an unchanged re-settle neither churns nor reverts the corrected value', async () => {
      const f = fixture('quiet', 2);
      const a = playerSpec(f, `${REC}p-quiet-a`, URL_A, '9');
      const match = await seed(f, [a]);
      await correct(match.id, playerA, { goals: 9 });
      const moved = playerSpec(f, a.recordId, URL_A, '9', { goals: 4 });
      await settle(f, [moved]);

      const before = await pmsOf(match.id, playerA);
      const ledgerBefore = await ledger122();
      const authorityBefore = await authorityOf(f.matchKey);
      const quiet = (run: SettleRunResult): void => {
        expect(run.counters.canonicalRowsInserted).toBe(0);
        expect(run.counters.canonicalRowsUpdated).toBe(0);
        expect(run.counters.canonicalApplicationsLogged).toBe(0);
      };

      quiet(await settle(f, [moved]));
      // A payload-only revision: a NEW version (so the record really is re-evaluated)
      // that proposes the same values again.
      const revised = await settle(f, [playerSpec(f, a.recordId, URL_A, '9', { goals: 4 }, 2)]);
      expect(revised.counters.versionsAppended).toBeGreaterThanOrEqual(1);
      quiet(revised);

      expect(await pmsOf(match.id, playerA)).toEqual(before);
      expect(before?.goals).toBe(9);
      expect(await ledger122()).toEqual(ledgerBefore);
      expect(await authorityOf(f.matchKey)).toEqual(authorityBefore);
    });

    scenario('an unprotected field on the same row still updates from the source', async () => {
      const f = fixture('field', 3);
      const a = playerSpec(f, `${REC}p-field-a`, URL_A, '9');
      const match = await seed(f, [a]);
      await correct(match.id, playerA, { goals: 9 });

      const run = await settle(f, [playerSpec(f, a.recordId, URL_A, '9', { goals: 4, marks: 7 })]);
      expect(run.counters.canonicalRowsUpdated).toBe(1);
      expect(await pmsOf(match.id, playerA))
        .toMatchObject({ goals: 9, marks: 7, kicks: 12, sourceId: fixtures.sourceId });

      // The write is exactly the unprotected remainder: never the corrected field.
      const ledger = await pmsLedger(a.recordId);
      expect(ledger.map((row) => row.verb)).toEqual(['insert', 'update']);
      const update = ledger[1];
      expect((update.newValues as Record<string, JsonValue>).marks).toBe(7);
      expect(Object.keys(update.newValues as Record<string, JsonValue>)).not.toContain('goals');
      expect((update.previousValues as Record<string, JsonValue>).marks).toBe(5);
    });

    scenario('a durable removal stops the settle reinserting the row', async () => {
      const f = fixture('gone', 4);
      const a = playerSpec(f, `${REC}p-gone-a`, URL_A, '9');
      const b = playerSpec(f, `${REC}p-gone-b`, URL_B, '11');
      const match = await seed(f, [a, b]);
      expect(await pmsOf(match.id, playerB)).toMatchObject({ sourceId: fixtures.sourceId });

      await saveSheet(match.id, [], [playerB]);
      expect(await pmsOf(match.id, playerB)).toBeUndefined();
      expect(shape(await authorityOf(f.matchKey))).toEqual([{
        entityKey: `${f.matchKey}|afltables:${URL_B}`,
        group: 'lineup', active: true, values: { present: false },
      }]);

      // The same observation (the retry path) and then a moved one: the source
      // still carries the player, and the human decision stands.
      const retry = await settle(f, [a, b]);
      expect(retry.counters.canonicalRowsInserted).toBe(0);
      expect(await pmsOf(match.id, playerB)).toBeUndefined();

      const moved = await settle(f, [a, playerSpec(f, b.recordId, URL_B, '11', { marks: 9 })]);
      expect(moved.counters.versionsAppended).toBeGreaterThanOrEqual(1);
      expect(moved.counters.canonicalRowsInserted).toBe(0);
      expect(await pmsOf(match.id, playerB)).toBeUndefined();
      expect((await pmsLedger(b.recordId)).map((row) => row.verb)).toEqual(['insert']);
      expect((await authorityOf(f.matchKey)).map((row) => [row.fieldGroup, row.isActive]))
        .toEqual([['lineup', true]]);
      // The removal is per player: the other row is untouched.
      expect(await pmsOf(match.id, playerA)).toMatchObject({ goals: 3 });
    });

    scenario('a manual addition survives the settle, row and authority', async () => {
      const f = fixture('added', 5);
      const a = playerSpec(f, `${REC}p-added-a`, URL_A, '9');
      const match = await seed(f, [a]);

      await saveSheet(match.id, [added(playerC)]);
      const addition = await pmsOf(match.id, playerC);
      // A human fact: unowned, never cited to a source.
      expect(addition).toMatchObject({ goals: 1, kicks: 10, jumperNumber: '44', sourceId: null });
      await expectAdditionRecords(f, true);
      const authorityBefore = await authorityOf(f.matchKey);

      // The source does not carry C. The settle runs for real (A's marks move).
      const run = await settle(f, [playerSpec(f, a.recordId, URL_A, '9', { marks: 7 })]);
      expect(run.counters.canonicalRowsUpdated).toBe(1);
      expect((await pmsOf(match.id, playerA))?.marks).toBe(7);

      expect(await pmsOf(match.id, playerC)).toEqual(addition);
      expect(await authorityOf(f.matchKey)).toEqual(authorityBefore);
    });

    scenario('after Return to source the next settle restores the source value', async () => {
      const f = fixture('back', 6);
      const a = playerSpec(f, `${REC}p-back-a`, URL_A, '9');
      const match = await seed(f, [a]);
      await correct(match.id, playerA, { goals: 9 });
      const moved = playerSpec(f, a.recordId, URL_A, '9', { goals: 4 });
      await settle(f, [moved]);
      expect((await pmsOf(match.id, playerA))?.goals).toBe(9);

      const result = await returnIt(match.id, playerA);
      expect(result).toMatchObject({ ok: true, rowDeleted: false, rowKept: false });
      expect(shape(await authorityOf(f.matchKey))).toEqual([{
        entityKey: `${f.matchKey}|afltables:${URL_A}`,
        group: 'match_sheet', active: false, values: { goals: 9 },
      }]);
      // Return to source never invents a value: the row is exactly as it was.
      expect((await pmsOf(match.id, playerA))?.goals).toBe(9);

      // The observation is unchanged; the §9.3 retry now finds nothing protecting
      // the field and restores the source's value.
      const next = await settle(f, [moved]);
      expect(next.counters.canonicalRowsUpdated).toBe(1);
      expect(await pmsOf(match.id, playerA))
        .toMatchObject({ goals: 4, sourceId: fixtures.sourceId });
      const ledger = await pmsLedger(a.recordId);
      expect(ledger.map((row) => row.verb)).toEqual(['insert', 'update']);
      expect((ledger[1].newValues as Record<string, JsonValue>).goals).toBe(4);
      expect((ledger[1].previousValues as Record<string, JsonValue>).goals).toBe(9);
      // The withdrawn record stays withdrawn.
      expect((await authorityOf(f.matchKey)).map((row) => row.isActive)).toEqual([false]);
    });

    scenario('F-PR-03: a settle that now carries a manual addition neither adopts nor drops it', async () => {
      const f = fixture('carried', 7);
      const a = playerSpec(f, `${REC}p-carried-a`, URL_A, '9');
      const match = await seed(f, [a]);
      await saveSheet(match.id, [added(playerC)]);
      const addition = await pmsOf(match.id, playerC);
      expect(addition).toMatchObject({ sourceId: null });

      // The source now carries C, with other values. The row is unowned, so E3
      // refuses it: no adoption, no overwrite, no deletion, and the human
      // decision is left standing.
      const c = playerSpec(f, `${REC}p-carried-c`, URL_C, '44', { goals: 2, marks: 6 });
      await settle(f, [a, c]);
      expect(await pmsOf(match.id, playerC)).toEqual(addition);
      expect((await pmsOf(match.id, playerC))?.sourceId).toBeNull();
      expect(await pmsLedger(c.recordId)).toEqual([]);
      await expectAdditionRecords(f, true);

      // Return to source is the only way out, and for an UNOWNED row it deletes.
      const result = await returnIt(match.id, playerC);
      expect(result).toMatchObject({ ok: true, rowDeleted: true, rowKept: false });
      expect(await pmsOf(match.id, playerC)).toBeUndefined();
      await expectAdditionRecords(f, false);

      // Nothing protects the player now: the source's own row lands on the next settle.
      await settle(f, [a, c]);
      expect(await pmsOf(match.id, playerC))
        .toMatchObject({ goals: 2, marks: 6, sourceId: fixtures.sourceId });
      expect((await pmsLedger(c.recordId)).map((row) => row.verb)).toEqual(['insert']);
      await expectAdditionRecords(f, false);
    });

    scenario('F-PR-03: an addition the source does not carry is withdrawn and its row deleted', async () => {
      const f = fixture('unowned', 8);
      const a = playerSpec(f, `${REC}p-unowned-a`, URL_A, '9');
      const match = await seed(f, [a]);
      await saveSheet(match.id, [added(playerC)]);
      expect(await pmsOf(match.id, playerC)).toMatchObject({ sourceId: null });
      await expectAdditionRecords(f, true);
      const rowA = await pmsOf(match.id, playerA);

      const result = await returnIt(match.id, playerC);
      expect(result).toMatchObject({ ok: true, rowDeleted: true, rowKept: false });
      expect(await pmsOf(match.id, playerC)).toBeUndefined();
      await expectAdditionRecords(f, false);
      expect(await pmsOf(match.id, playerA)).toEqual(rowA);
    });

    scenario('a settle rekey carries the Match Sheet authority to the new match key', async () => {
      const f1 = fixture('rekey', 9, 1);
      const f2 = fixture('rekey', 9, 2);
      const a1 = playerSpec(f1, `${REC}p-rekey-a-1`, URL_A, '9');
      const match = await seed(f1, [a1]);
      await correct(match.id, playerA, { goals: 9 });
      const keyA = (f: Fx): string => `${f.matchKey}|afltables:${URL_A}`;

      // AFL Tables corrects the round: same date, same clubs, new key and record id.
      const a2 = playerSpec(f2, `${REC}p-rekey-a-2`, URL_A, '9', { goals: 4 });
      await settle(f2, [a2]);
      const after = await matchRow122(f2.matchKey);
      expect(after?.id).toBe(match.id);
      expect(await matchRow122(f1.matchKey)).toBeUndefined();

      // Moved with the match, atomically: active at the new key, retired at the old.
      expect(shape(await authorityOf(f2.matchKey))).toEqual([{
        entityKey: keyA(f2), group: 'match_sheet', active: true, values: { goals: 9 },
      }]);
      expect(shape(await authorityOf(f1.matchKey))).toEqual([{
        entityKey: keyA(f1), group: 'match_sheet', active: false, values: { goals: 9 },
      }]);
      // The rekey run itself did not revert the corrected field.
      expect((await pmsOf(match.id, playerA))?.goals).toBe(9);

      // And the carried record is effective under the new key.
      const run = await settle(f2, [playerSpec(f2, a2.recordId, URL_A, '9', { goals: 5, marks: 7 })]);
      expect(run.counters.canonicalRowsUpdated).toBe(1);
      expect(await pmsOf(match.id, playerA)).toMatchObject({ goals: 9, marks: 7 });
    });

    scenario('repair-match-rekeys carries the Match Sheet authority to the live match key', async () => {
      const f1 = fixture('repair', 10, 1);
      const f2 = fixture('repair', 10, 2);
      const keyA = (f: Fx): string => `${f.matchKey}|afltables:${URL_A}`;
      const a1 = playerSpec(f1, `${REC}p-repair-a-1`, URL_A, '9');
      const match = await seed(f1, [a1]);
      await correct(match.id, playerA, { goals: 9 });

      // The state a pre-fix settle left behind: the source's live identity is
      // observed and projected but NOT applied, and the old one is swept absent.
      await settle(f2, [], { autoApply: false });
      expect(await matchRow122(f2.matchKey)).toBeUndefined();

      const dry = await repair([]);
      const planned = dry.plan.filter((entry) => entry.matchKey === f2.matchKey);
      expect(planned).toHaveLength(1);
      expect(planned[0]?.action).toBe('rekey_in_place');
      expect(planned[0]?.stale.map((row) => row.id)).toEqual([match.id]);
      // Planning writes nothing.
      expect(shape(await authorityOf(f1.matchKey)).map((row) => row.active)).toEqual([true]);

      const applied = await repair(['--apply', '--plan-hash', dry.planHash]);
      expect(applied.applied).toBe(true);
      expect(applied.rekeyed).toBeGreaterThanOrEqual(1);
      expect((await matchRow122(f2.matchKey))?.id).toBe(match.id);

      expect(shape(await authorityOf(f2.matchKey))).toEqual([{
        entityKey: keyA(f2), group: 'match_sheet', active: true, values: { goals: 9 },
      }]);
      expect(shape(await authorityOf(f1.matchKey))).toEqual([{
        entityKey: keyA(f1), group: 'match_sheet', active: false, values: { goals: 9 },
      }]);

      // Effective at the new key: a source change cannot revert the field.
      const a2 = playerSpec(f2, `${REC}p-repair-a-2`, URL_A, '9', { goals: 5, marks: 7 });
      await settle(f2, [a2]);
      expect(await pmsOf(match.id, playerA)).toMatchObject({ goals: 9, marks: 7 });
    });

    /*
     * R-01. In a settle REKEY unit the canonical row still holds the RETIRED key, so
     * the applier's incoming-key lock locked nothing and the authority snapshot was
     * read BEFORE the retired match row was locked (`readFreshTarget`). A Match Sheet
     * save could commit inside that window and its correction was then judged against
     * a stale snapshot.
     *
     * Deterministic pause, no production hook: with the permissive run-level loader
     * the applier's `loadManualAuthority` is the settle's FIRST `data_overrides`
     * access, so an ACCESS EXCLUSIVE lock on that table (held by a side client)
     * parks the settle exactly there. Step 5 is the pre-fix discriminator: a settle
     * that is reading authority must already hold the match row, so a NOWAIT probe
     * must fail with 55P03; before the fix it acquires the row and the assertion
     * fails. The writer's own `lock_timeout = '5s'` bounds step 6.
     */
    scenario('R-01: a Match Sheet save cannot commit inside the settle rekey unit authority window', async () => {
      const f1 = fixture('race', 11, 1);
      const f2 = fixture('race', 11, 2);
      const keyA = (f: Fx): string => `${f.matchKey}|afltables:${URL_A}`;
      const a1 = playerSpec(f1, `${REC}p-race-a-1`, URL_A, '9');
      const match = await seed(f1, [a1]);
      const rowBefore = await pmsOf(match.id, playerA);
      expect(rowBefore).toMatchObject({ goals: 3, marks: 5 });
      // Read BEFORE the table lock (the token reads player_match_stats only).
      const staleToken = await loadMatchSheetStaleToken(sql, match.id);

      // The holder and the probe never share the settle's pool.
      const side = postgres(process.env.AFLDB_TEST_DATABASE_URL as string, {
        max: 3, onnotice: () => {},
      });
      let release: () => void = () => {};
      const released = new Promise<void>((resolve) => { release = resolve; });
      let signalHeld: (pid: number) => void = () => {};
      const held = new Promise<number>((resolve) => { signalHeld = resolve; });
      let holder: Promise<void> | undefined;
      type Settled = { ok: true; value: SettleRunResult } | { ok: false; error: unknown };
      let settling: Promise<Settled> | undefined;
      const pause = (ms: number): Promise<null> => new Promise((resolve) => setTimeout(() => resolve(null), ms));

      try {
        // 2. Hold data_overrides ACCESS EXCLUSIVE until released.
        holder = side.begin(async (tx) => {
          await tx`LOCK TABLE data_overrides IN ACCESS EXCLUSIVE MODE`;
          const [backend] = await tx<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
          signalHeld(backend.pid);
          await released;
        }).then(() => undefined);
        const holderPid = await Promise.race([
          held,
          holder.then((): number => { throw new Error('the holder ended before it held the lock'); }),
        ]);

        // 3. The rekey settle, started and NOT awaited; its outcome is captured.
        const a2 = playerSpec(f2, `${REC}p-race-a-2`, URL_A, '9', { marks: 7 });
        settling = settle(f2, [a2], { manualAuthorityLoader: async () => () => 'clear' }).then(
          (value): Settled => ({ ok: true, value }),
          (error: unknown): Settled => ({ ok: false, error }),
        );

        // 4. Wait (bounded) until the settle is blocked inside the authority load.
        const deadline = Date.now() + 60_000;
        for (;;) {
          const blocked = await side<{ query: string }[]>`
            SELECT query FROM pg_stat_activity
             WHERE datname = current_database() AND ${holderPid}::int = ANY(pg_blocking_pids(pid))
          `;
          // `loadManualAuthority`'s first statement resolves `'public.data_overrides'::regclass`,
          // which takes the relation lock (observed: the settle parks THERE, `Lock:relation`);
          // its second is the `entity_type = 'matches'` read. In a settle run both are reached
          // only through the applier (the identical regclass probe in
          // `playerMatchStatsAuthorityStorable` is called by the Match Sheet writer alone).
          if (blocked.some((row) => row.query.includes("'public.data_overrides'::regclass")
            || (row.query.includes('FROM data_overrides')
              && row.query.includes("entity_type = 'matches'")))) break;
          if (Date.now() > deadline) {
            const waiting = await side<{ state: string; wait: string | null; query: string }[]>`
              SELECT state, wait_event_type || ':' || wait_event AS wait, left(query, 160) AS query
                FROM pg_stat_activity
               WHERE datname = current_database() AND pid <> pg_backend_pid()
            `;
            throw new Error(`the settle never blocked on the loadManualAuthority data_overrides read; sessions: ${
              JSON.stringify(waiting)}`);
          }
          const early = await Promise.race([settling, pause(100)]);
          if (early !== null) {
            throw new Error(`the settle finished before it reached the authority load: ${JSON.stringify(
              early.ok ? 'ok' : String(early.error),
            )}`);
          }
        }

        // 5. PRE-FIX DISCRIMINATOR: the settle already holds the match row.
        await expect(
          side.begin((tx) => tx`SELECT id FROM matches WHERE id = ${match.id} FOR UPDATE NOWAIT`),
        ).rejects.toMatchObject({ code: '55P03' });

        // 6. The REAL writer, while the settle is paused: refused as retryable.
        const refused = await saveMatchSheet({
          matchId: match.id, syncMatchScores: false,
          players: [sheetValues(rowBefore as PmsRow, { goals: 9 })], removedPlayerIds: [],
          adminUserId: ids122.adminUserId, note: NOTE, staleToken,
        });
        expect(refused.ok).toBe(false);
        expect(refused).toMatchObject({ error: MATCH_SHEET_SETTLE_RUNNING_REFUSAL });

        // 7. Release; the settle completes and rekeys in place, the refused save wrote nothing.
        release();
        await holder;
        const run = await settling;
        expect(run.ok, run.ok ? '' : String(run.error)).toBe(true);
        expect((await matchRow122(f2.matchKey))?.id).toBe(match.id);
        expect(await matchRow122(f1.matchKey)).toBeUndefined();
        expect(await pmsOf(match.id, playerA)).toMatchObject({ goals: 3, marks: 7 });
        expect(await authorityOf(f1.matchKey)).toEqual([]);
        expect(await authorityOf(f2.matchKey)).toEqual([]);

        // 8. The correction lands at the NEW key and survives the next source change.
        await correct(match.id, playerA, { goals: 9 });
        expect(shape(await authorityOf(f2.matchKey))).toEqual([{
          entityKey: keyA(f2), group: 'match_sheet', active: true, values: { goals: 9 },
        }]);
        await settle(f2, [playerSpec(f2, a2.recordId, URL_A, '9', { goals: 5, marks: 8 })]);
        expect(await pmsOf(match.id, playerA)).toMatchObject({ goals: 9, marks: 8 });
      } finally {
        // The holder MUST be released before anything waits on the settle.
        release();
        await holder?.catch(() => undefined);
        await settling;
        await side.end({ timeout: 5 });
      }
    });

  });

  /* ---------------------------------------------------------------- *
   * AFLDB-ISSUE-274 — a settle unit that writes only `matches` / `match_period_scores`.
   *
   * SCHEMA STATE: NONE REQUIRED. These cases need no migration 110 and run in State A and
   * State B alike. What they actually use:
   *   - the `data_overrides.entity_type` CHECK admits `matches` (migration 095 onwards), which
   *     the holder's override insert and the real loader both read;
   *   - `loadManualAuthority` answers from that CHECK and from `matches` overrides; the
   *     `player_match_stats` half of it returns `NO_PLAYER_MATCH_STATS_AUTHORITY` while no such
   *     record exists, and `overrideScopeProvenFrom` is true in both states (asserted below);
   *   - fixtures are `matches` (+ cascading `match_period_scores`) rows from a bundle with NO
   *     player record, so there is no `player_match_stats` row, no durable Match Sheet
   *     authority and no Match Sheet writer.
   * They used to sit inside the durable-authority describe above, whose `scenario()` wrapper
   * returns early unless migration 110 is applied; they inherited that State-B requirement
   * without having it. They are deliberately NOT guarded by `storable`.
   *
   * KEYS AND CLEANUP. Match keys are `2093|issue122-274-…`: `cleanup122` already sweeps the
   * `matches`, ledger and staging rows under `2093|issue122-%`, but it sweeps `matches`
   * OVERRIDES only under the bare `issue122-` prefix, so `cleanupMatchesOnly` removes this
   * block's override rows (pre-clean, per scenario, and a gated `afterAll`).
   * ---------------------------------------------------------------- */

  describe('AFLDB-ISSUE-274 — a matches-only settle unit locks the match row (needs no migration 110)', () => {
    const REC274 = `${PREFIX122}274-`;
    const KEY_ROOT274 = `${SEASON122}|${REC274}`;

    type Fx = { matchKey: string; scope: string; round: string; roundNumber: number; date: string };

    let tick = 0;
    /** Strictly increasing observation times, later than every T122 value. */
    const at = (): string => {
      tick += 1;
      const part = (n: number): string => String(n).padStart(2, '0');
      return `2093-10-02T${part(Math.floor(tick / 3600))}:${part(Math.floor(tick / 60) % 60)}:${part(tick % 60)}Z`;
    };

    /** One real-world fixture; a distinct `n` gives a distinct date and round. */
    const fixture = (tag: string, n: number): Fx => ({
      matchKey: `${KEY_ROOT274}${tag}-1`,
      scope: `${REC274}scope-${tag}`,
      round: String(110 + n * 3 + 1),
      roundNumber: 110 + n * 3 + 1,
      date: `2093-07-${String(n).padStart(2, '0')}`,
    });

    /** The first settle: a `matches` target only, no player record at all. */
    const seed = async (f: Fx): Promise<MatchRow> => {
      await apply122(bundle122({
        matches: [{
          recordId: f.matchKey,
          matchKey: f.matchKey,
          scope: f.scope,
          payloadOver: {
            round_code: f.round, round_number: f.roundNumber,
            round_type: 'home_and_away', match_date: f.date,
          },
          projectionOver: {
            round_code: f.round, round_number: f.roundNumber,
            round_type: 'home_and_away', is_final: false, match_date: f.date,
          },
        }],
        players: [],
      }), at());
      const match = await matchRow122(f.matchKey);
      expect(match, 'the first settle inserts the match').toBeDefined();
      return match as MatchRow;
    };

    /** Zero residue: this block's `matches` overrides. The match rows go with `cleanup122`. */
    const cleanupMatchesOnly = async (): Promise<void> => {
      await sql`
        DELETE FROM data_overrides
         WHERE entity_type = 'matches' AND entity_key LIKE ${`${KEY_ROOT274}%`}
      `;
    };

    beforeAll(async () => {
      await cleanupMatchesOnly();
    });

    afterAll(async () => {
      await cleanupGate.removeFixtures('the matches-only override rows', cleanupMatchesOnly);
    });

    const scenario274 = (name: string, body: () => Promise<void>): void => {
      it(name, async () => {
        // No schema-state early return: nothing here depends on migration 110. The gate still
        // refuses to start on top of unresolved work and skips cleanup after it (§20).
        await cleanupGate.scenario(body, cleanupMatchesOnly);
      }, SCENARIO_TIMEOUT_MS);
    };

    it('ISSUE-274: precondition: the matches-only authority prerequisites hold (read-only; no migration 110 involved)', async () => {
      // The prerequisites the scenarios below really have, proved from the live database, so a
      // wrong target fails loudly instead of the scenarios failing confusingly or passing for
      // the wrong reason. The `player_match_stats` state is deliberately NOT asserted.
      const definitions = (await sql<{ def: string }[]>`
        SELECT pg_get_constraintdef(c.oid) AS def FROM pg_constraint c
         WHERE c.conrelid = 'public.data_overrides'::regclass AND c.contype = 'c'
      `).map((row) => row.def);
      const admitted = checkAdmittedEntities(definitions);
      expect(admitted, 'the entity_type CHECK must read as one allowlist').not.toBeNull();
      expect(admitted, 'the holder inserts a `matches` override').toContain('matches');
      expect(overrideScopeProvenFrom(definitions)).toBe(true);
      // The real loader, run as the settle runs it, must answer `clear` for a matches proposal
      // with no override: a refusing provider ('indeterminate') would stop the unit before the
      // lock under test could matter.
      const authority = await loadManualAuthority(sql, SEASON122);
      expect(authority({
        entity: 'matches', targetKey: { match_key: `${KEY_ROOT274}no-such-match` }, fields: ['home_goals'],
      })).toBe('clear');
    });

    /*
     * AFLDB-ISSUE-274. A settle unit that writes only `matches` / `match_period_scores`
     * took no row lock before its authority read, so a Data Editor edit (or a
     * `deleteMatch`) committing between that read and `UPDATE matches` was overwritten
     * (or counted as an update of a vanished row) while its override stayed active.
     *
     * Deterministic, no production hook. A side session plays the editor's protocol
     * (`data-edits.ts`: `matches` row `FOR UPDATE` first, edit and override in one
     * transaction) and HOLDS the row. The settle is started behind it. Whatever
     * statement the settle's unit is blocked on is read back from `pg_stat_activity`:
     * after the fix it is the unit's own `FOR NO KEY UPDATE` lock, taken BEFORE the
     * authority is read; before the fix it was the final `UPDATE matches`, after the
     * authority and baseline had already been read. Only then does the holder write and
     * commit, and the settle resumes.
     *
     * §19 completion guarantees (orchestration in ./behind-holder, DB-free tests in
     * tests/behind-holder.test.ts): every wait is bounded; a timeout is the failure, never
     * swallowed; the holder, the settle (on its OWN connection) and their backends are all
     * confirmed gone, using controls that address only this scenario's three uniquely
     * named sessions, BEFORE the caller's `cleanup` runs; if that cannot be confirmed the
     * cleanup is skipped and the scenario fails with UnresolvedWorkError.
     *
     * §20: the controls are bounded too (observation, termination, close/confirm), on a control
     * connection with its own statement/lock/connect timeouts; a control that times out or throws
     * is reported, never a pass. An UnresolvedWorkError is recorded in `cleanupGate`, which makes
     * the scenario wrapper's `finally` and the three enclosing `afterAll` hooks skip their
     * fixture removal and stops later scenarios from starting.
     */
    const settleBehindHolder = async (
      corrected: SettleBundle, matchId: number,
      holderWork: (tx: postgres.TransactionSql) => Promise<void>,
      steps: BehindHolderSteps<SettleRunResult>,
    ): Promise<void> => {
      // Three connections, each with a unique application_name. Every observation and every
      // stop below is addressed by that name (and `datname = current_database()`), so nothing
      // can reach a session this scenario did not create. The settle gets its OWN connection
      // (not the suite's shared `sql`) so it can be waited for, stopped and counted separately.
      const url = process.env.AFLDB_TEST_DATABASE_URL as string;
      const tag = `afldb-i274-${process.pid}-${Math.random().toString(36).slice(2, 10)}`;
      const holderApp = `${tag}-holder`;
      const settleApp = `${tag}-settle`;
      const holderSql = postgres(url, {
        max: 1, onnotice: () => {}, connection: { application_name: holderApp },
      });
      const settleSql = postgres(url, {
        max: 1,
        onnotice: () => {},
        transform: { undefined: null },
        connection: { statement_timeout: 120000, application_name: settleApp },
      });
      // The test-owned CONTROL connection (observe, stop, confirm gone). Every one of its
      // statements and its connect carries its own database/driver timeout, all inside the
      // harness's `controlBoundMs` (asserted DB-free against `CONTROL_CONNECTION`), so a stuck
      // control is reported by the database or the driver and not only by the harness's bound.
      // `lock_timeout` is belt and braces: the statements read `pg_stat_activity` and take no lock.
      const control = postgres(url, {
        max: 1,
        onnotice: () => {},
        connect_timeout: CONTROL_CONNECTION.connectTimeoutS,
        connection: {
          application_name: `${tag}-control`,
          statement_timeout: CONTROL_CONNECTION.statementTimeoutMs,
          lock_timeout: CONTROL_CONNECTION.lockTimeoutMs,
        },
      });
      const pause = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ms); });
      const terminate = (app: string) => async (): Promise<void> => {
        await control`
          SELECT pg_terminate_backend(pid) FROM pg_stat_activity
           WHERE application_name = ${app} AND datname = current_database()
             AND pid <> pg_backend_pid()
        `;
      };

      try {
        await runBehindHolder<SettleRunResult>({
          // The longest the harness can take is `worstCaseBudgetMs(SCENARIO_BUDGET)` = 162.2 s,
          // inside the 300 s scenario timeout (asserted DB-free). A control that times out or
          // throws is reported in the failure and is never treated as a pass.
          ...SCENARIO_BUDGET,
          startHolder: () => {
            let release: () => void = () => {};
            const gate = new Promise<void>((resolve) => { release = resolve; });
            let signalHeld: () => void = () => {};
            const held = new Promise<void>((resolve) => { signalHeld = resolve; });
            const done = holderSql.begin(async (tx) => {
              await tx`SELECT id FROM matches WHERE id = ${matchId} FOR UPDATE`;
              signalHeld();
              await gate;
              await holderWork(tx);
            }).then(() => undefined);
            return { held, done, release };
          },
          startSettle: () => apply122(corrected, at(), { client: settleSql }),
          observeBlocked: async () => {
            const blocked = await control<{ query: string }[]>`
              SELECT b.query FROM pg_stat_activity b
               WHERE b.application_name = ${settleApp} AND b.datname = current_database()
                 AND EXISTS (
                   SELECT 1 FROM pg_stat_activity h
                    WHERE h.application_name = ${holderApp} AND h.datname = current_database()
                      AND h.pid = ANY(pg_blocking_pids(b.pid))
                 )
            `;
            return blocked.length > 0 ? blocked[0].query : null;
          },
          terminateHolder: terminate(holderApp),
          terminateSettle: terminate(settleApp),
          closeAndConfirmGone: async () => {
            // Closing the clients ends the sessions, but the backends go away asynchronously:
            // the cleanup that follows must wait until the server shows none of them.
            await Promise.allSettled([
              holderSql.end({ timeout: CONTROL_CONNECTION.endTimeoutS }),
              settleSql.end({ timeout: CONTROL_CONNECTION.endTimeoutS }),
            ]);
            const deadline = Date.now() + CONTROL_CONNECTION.confirmWindowMs;
            for (;;) {
              const [row] = await control<{ n: number }[]>`
                SELECT count(*)::int AS n FROM pg_stat_activity
                 WHERE application_name IN (${holderApp}, ${settleApp}) AND datname = current_database()
              `;
              if (row.n === 0) return true;
              if (Date.now() > deadline) return false;
              await pause(100);
            }
          },
        }, steps);
      } catch (error) {
        // Record it here as well as in the scenario wrapper: whatever calls this helper, the
        // gate must know before any fixture removal can run. Name the sessions so an operator
        // can find them if they are still there.
        if (error instanceof UnresolvedWorkError) {
          const named = new UnresolvedWorkError(
            `${error.message} [sessions: application_name LIKE '${tag}-%']`,
            error.firstFailure, error.controlProblems,
          );
          cleanupGate.record(named);
          throw named;
        }
        throw error;
      } finally {
        await control.end({ timeout: CONTROL_CONNECTION.endTimeoutS });
      }
    };

    const matchLedger = async (matchKey: string): Promise<{ verb: string }[]> => [...await sql<{ verb: string }[]>`
      SELECT verb FROM canonical_applications
       WHERE external_record_id = ${matchKey} AND target_table = 'matches' ORDER BY id
    `];

    const scoreCorrection = (f: Fx): SettleBundle => bundle122({
      matches: [{
        recordId: f.matchKey, matchKey: f.matchKey, scope: f.scope,
        payloadOver: {
          round_code: f.round, round_number: f.roundNumber, round_type: 'home_and_away',
          match_date: f.date, home_goals: 16, home_points: 106, margin: 34,
        },
        projectionOver: {
          round_code: f.round, round_number: f.roundNumber, round_type: 'home_and_away',
          is_final: false, match_date: f.date, home_goals: 16, home_score: 106, margin: 34,
        },
      }],
      players: [],
    });

    scenario274('ISSUE-274: a Data Editor score edit committed while a matches-only unit is in flight is not overwritten', async () => {
      const f = fixture('edit', 27);
      // `cleanupAuthority` covers player_match_stats overrides only: clear this scenario's
      // own `matches` override before seeding as well as after, so an interrupted earlier
      // run cannot leave one behind.
      const clearOverride = async (): Promise<void> => {
        await sql`DELETE FROM data_overrides WHERE entity_type = 'matches' AND entity_key = ${f.matchKey}`;
      };
      await clearOverride();
      const match = await seed(f);
      expect(match.homeScore).toBe(100);
      await settleBehindHolder(scoreCorrection(f), match.id, async (tx) => {
        // 6*17+10 = 112, |112-72| = 40: every canonical CHECK still holds.
        await tx`UPDATE matches SET home_goals = 17, home_score = 112, margin = 40 WHERE id = ${match.id}`;
        await tx`
          INSERT INTO data_overrides (
            entity_type, entity_key, field_group, override_values, admin_user_id, is_active
          ) VALUES (
            'matches', ${f.matchKey}, 'score', ${tx.json({ home_goals: 17 } as never)},
            ${ids122.adminUserId}, true
          )
          ON CONFLICT (entity_type, entity_key, field_group) DO UPDATE
            SET is_active = true, override_values = EXCLUDED.override_values
        `;
      }, {
        // PRE-FIX DISCRIMINATOR, checked while the settle is still parked: the unit waited on
        // its own lock, before any authority read.
        whileBlocked: (blockedQuery) => {
          expect(blockedQuery).toContain('FOR NO KEY UPDATE');
          expect(blockedQuery).not.toMatch(/^\s*UPDATE matches/);
        },
        // The editor's value stands, its override is still the authority for it, and the
        // settle wrote and recorded nothing for the unit.
        assertions: async ({ run }) => {
          expect((await matchRow122(f.matchKey))?.homeScore).toBe(112);
          const [override] = await sql<{ isActive: boolean }[]>`
            SELECT is_active AS "isActive" FROM data_overrides
             WHERE entity_type = 'matches' AND entity_key = ${f.matchKey} AND field_group = 'score'
          `;
          expect(override?.isActive).toBe(true);
          expect(run.counters.canonicalRowsUpdated).toBe(0);
          expect((await matchLedger(f.matchKey)).map((row) => row.verb)).toEqual(['insert']);
        },
        // Runs only once the holder, the settle and their backends are all gone.
        cleanup: clearOverride,
      });
    });

    scenario274('ISSUE-274: a match deleted while a matches-only unit waits for its lock is not counted as updated', async () => {
      const f = fixture('del', 28);
      const match = await seed(f);
      await settleBehindHolder(scoreCorrection(f), match.id, async (tx) => {
        await tx`DELETE FROM match_period_scores WHERE match_id = ${match.id}`;
        await tx`DELETE FROM matches WHERE id = ${match.id}`;
      }, {
        whileBlocked: (blockedQuery) => {
          expect(blockedQuery).toContain('FOR NO KEY UPDATE');
        },
        assertions: async ({ run }) => {
          expect(await matchRow122(f.matchKey)).toBeUndefined();
          expect(run.counters.canonicalRowsUpdated).toBe(0);
          expect((await matchLedger(f.matchKey)).map((row) => row.verb)).toEqual(['insert']);
        },
      });
    });

    it('ISSUE-274: the driver reports count 0 for an UPDATE that matches no row (the writers\' backstop reads it)', async () => {
      // `requireRowUpdated` in canonical-apply.ts throws on `result.count === 0`. The DB-free
      // cases feed it a fake result, so this is the one place the REAL driver's shape is
      // checked: if `count` were absent the backstop would silently never fire. The three
      // writers' statements are all `UPDATE <table> SET ... WHERE id = $n`.
      // A key no row can have, so nothing is written; the count of 1 is exercised by every
      // ordinary settle in this file.
      const none = await sql`UPDATE matches SET venue_raw = venue_raw WHERE id = -1`;
      expect(none.count).toBe(0);
    });

    /*
     * AFLDB-ISSUE-275 is a SEPARATE defect from the lock above (the lock holds a row that
     * exists; 275 is a unit writing period scores under a match whose `matches` target it
     * refused). Acceptance is the runbook §14 case, deterministic and single-session:
     *
     *   1. `runSettleAfltables` takes the gate and runs `loadRefs` (no row for the key), then
     *      calls `manualAuthorityLoader(tx)` INSIDE its own transaction and BEFORE any unit.
     *   2. The hook inserts a row owned by a FOREIGN source for that key through the settle's
     *      own `tx`, which is the second source's commit landing between the plan and the unit.
     *      The planner reads `refs.matchIdsByKey`, filled in step 1, so it still plans
     *      `matches` (`new_target`) plus `match_period_scores` (`pending_match`, null baseline).
     *   3. The applier re-reads the key inside its savepoint, finds the foreign row, and refuses
     *      `matches` (`foreign_source_owner`). Before the fix the period target then read an empty
     *      set as `new_target` and wrote four `afltables` rows and a ledger row under it.
     *
     * The foreign owner is the file's existing foreign `sources` row (`fixtures.providerSourceId`),
     * which E3 judges exactly as it would the `afl_api` row of the production trigger. The hook
     * runs inside the settle's transaction, so the planted row is committed (or rolled back) with
     * the run and cannot be seen by any other session before then.
     *
     * Not vacuous: `canonicalApplyRefusals` must be exactly 2 (the matches refusal and the
     * withheld period set). If the planner had seen the planted row it would have refused before
     * the applier (counter 0), and the case fails instead of passing for the wrong reason.
     * Fixture n = 29/30 give a distinct date and round from every other fixture in this file.
     */
    const plantForeignOwnedMatch = async (tx: postgres.TransactionSql, f: Fx): Promise<number> => {
      const [row] = await tx<{ id: number }[]>`
        INSERT INTO matches (
          match_key, season, round_code, round_number, round_type, is_final,
          match_date, venue_raw, home_club_id, away_club_id,
          home_goals, home_behinds, home_score, away_goals, away_behinds, away_score,
          result, winner_club_id, margin, attendance_status, source_id
        ) VALUES (
          ${f.matchKey}, ${SEASON122}, ${f.round}, ${f.roundNumber}, 'home_and_away'::round_type, false,
          ${f.date}, ${VENUE_RAW122}, ${fixtures.homeClubId}, ${fixtures.awayClubId},
          15, 10, 100, 10, 12, 72,
          'home_win'::match_result, ${fixtures.homeClubId}, 28,
          'not_collected'::coverage_status, ${fixtures.providerSourceId}
        )
        RETURNING id::int AS id
      `;
      return row.id;
    };
    const ledgerOf = async (matchKey: string): Promise<{ targetTable: string; verb: string }[]> => [
      ...await sql<{ targetTable: string; verb: string }[]>`
        SELECT target_table AS "targetTable", verb FROM canonical_applications
         WHERE external_record_id = ${matchKey} ORDER BY id
      `,
    ];
    const familyBundle = (f: Fx): SettleBundle => bundle122({
      matches: [{
        recordId: f.matchKey, matchKey: f.matchKey, scope: f.scope,
        payloadOver: {
          round_code: f.round, round_number: f.roundNumber, round_type: 'home_and_away', match_date: f.date,
        },
        projectionOver: {
          round_code: f.round, round_number: f.roundNumber, round_type: 'home_and_away',
          is_final: false, match_date: f.date,
        },
      }],
      players: [],
    });

    scenario274('ISSUE-275: a refused foreign-owned matches target withholds the same unit\'s match_period_scores', async () => {
      const f = fixture('own', 29);
      expect(await matchRow122(f.matchKey), 'pre-clean: no row at the key before the run').toBeUndefined();
      const planted: { id: number | null } = { id: null };

      const run = await apply122(familyBundle(f), at(), {
        manualAuthorityLoader: async (tx) => {
          planted.id = await plantForeignOwnedMatch(tx, f);
          return loadManualAuthority(tx, SEASON122);
        },
      });

      expect(planted.id, 'the hook planted the competing row inside the run').not.toBeNull();
      // Not vacuous: both targets reached the applier and were refused.
      expect(run.counters.canonicalApplyFailures).toBe(0);
      expect(run.counters.canonicalApplyRefusals).toBe(2);
      expect(run.counters.canonicalRowsInserted).toBe(0);
      expect(run.counters.canonicalRowsUpdated).toBe(0);
      expect(run.counters.canonicalApplicationsLogged).toBe(0);

      // The invariant: no dependent period row and no ledger row under the refused match.
      expect(await periods122(planted.id as number)).toEqual([]);
      expect(await ledgerOf(f.matchKey)).toEqual([]);
      // The match is still the foreign owner's, untouched.
      expect(await matchRow122(f.matchKey)).toMatchObject({
        id: planted.id, sourceId: fixtures.providerSourceId, attendance: null,
      });
      // Not a rekey statement. `applyRecordCanonically` opens a finding only for a rekey refusal or a
      // rolled-back unit, and counts every other applier refusal (this one included) in
      // `canonicalApplyRefusals` alone, so an ownership refusal must leave no finding and no rekey
      // counter. Were the withholding carried by `fixtureBlocked`, both would be non-zero.
      expect(run.counters.canonicalRekeyRefusals).toBe(0);
      expect(
        (await issues122()).filter(
          (issue) => issue.issueType === CANONICAL_APPLY_ISSUE_TYPE && issue.issueKey.includes(f.matchKey),
        ),
        'the applier opens no canonical_apply_failed finding for this record',
      ).toEqual([]);
    });

    scenario274('ISSUE-275 positive control: a fresh fixture with no competing row still writes its match and period set', async () => {
      const f = fixture('ok', 30);
      const run = await apply122(familyBundle(f), at());

      const match = await matchRow122(f.matchKey);
      expect(match, 'the unit inserted the match').toBeDefined();
      expect(match?.sourceId).not.toBe(fixtures.providerSourceId);
      expect(run.counters.canonicalApplyFailures).toBe(0);
      expect(run.counters.canonicalApplyRefusals).toBe(0);
      // The default projection publishes four period rows (two clubs x periods 1-2).
      const periods = await periods122((match as MatchRow).id);
      expect(periods).toHaveLength(4);
      expect(new Set(periods.map((row) => row.sourceId))).toEqual(new Set([match?.sourceId]));
      expect((await ledgerOf(f.matchKey)).map((row) => `${row.targetTable}:${row.verb}`)).toEqual([
        'matches:insert', 'match_period_scores:insert',
      ]);
    });
  });
});

describe('AFLDB-ISSUE-295 — the settle exception report lists only the apply failures of its own source', () => {
  // `canonical_apply_failed` and its owner stamp are shared by both settles; every writer stamps
  // `details.source_key`. Rows here are inserted directly: the report is a read, so what it is
  // proved against is the rows it reads.
  const ROOT = 'issue295-';
  const failure = (sourceKey: string, n: number) => sql`
    INSERT INTO data_issues (entity_type, entity_id, issue_type, issue_key, severity, description, details)
    VALUES ('matches', NULL, ${CANONICAL_APPLY_ISSUE_TYPE}, ${`${ROOT}${sourceKey}|${n}`},
            'error'::issue_severity, ${`ISSUE-295 fixture failure ${sourceKey} ${n}`},
            ${sql.json({
              owner: CANONICAL_APPLY_ISSUE_OWNER, source_key: sourceKey,
              external_record_id: `${ROOT}${n}`, target_table: 'matches',
            } as never)})
  `;
  const purge = async () => { await sql`DELETE FROM data_issues WHERE issue_key LIKE ${`${ROOT}%`}`; };
  const afltablesReport = () => buildSettleExceptionReport(sql, { season: SEASON122 });
  const aflApiReport = () => buildSettleExceptionReport(sql, {
    season: SEASON122, sourceKey: 'afl_api', tool: 'settle-afl-api.ts',
    disagreementIssueType: 'afl_api_settle', disagreementIssueOwner: 'settle-afl-api.ts',
  });
  const ownKeys = (report: { applyFailures: readonly { issueKey: string }[] }) => report.applyFailures
    .map((row) => row.issueKey).filter((key) => key.startsWith(ROOT)).sort();

  beforeAll(purge);
  afterAll(purge);

  it('shows each source only the failures it wrote', async () => {
    await failure('afltables', 1);
    await failure('afl_api', 1);
    expect(ownKeys(await afltablesReport())).toEqual([`${ROOT}afltables|1`]);
    expect(ownKeys(await aflApiReport())).toEqual([`${ROOT}afl_api|1`]);
    await purge();
  });

  it('does not let the failures of the other source fill the cut and hide its own', async () => {
    // Twenty-one afl_api failures sort ahead of the one AFL Tables failure, so an unscoped
    // report cut at OPEN_FINDING_LIMIT (20) would not show it at all.
    for (let n = 1; n <= OPEN_FINDING_LIMIT + 1; n += 1) await failure('afl_api', n);
    await failure('afltables', 1);
    expect(ownKeys(await afltablesReport())).toEqual([`${ROOT}afltables|1`]);
    const afl = await aflApiReport();
    expect(ownKeys(afl).every((key) => key.startsWith(`${ROOT}afl_api|`))).toBe(true);
    expect(afl.findingsTruncated).toBe(true);
    await purge();
  });
});
