/**
 * AFLDB-ISSUE-101 — end-of-season rollover planner.
 *
 * WHY A NEW FILE. `tests/db-test-rebuild.test.ts` owns the rebuild
 * orchestrator, and `tests/reference-data.test.ts` owns the tracked datasets;
 * the rollover planner is a new subsystem that spans both plus the fitzRoy
 * contract, so neither is its semantic home. It still REUSES the existing
 * authorities rather than restating them: the stage-9 boundary proof below
 * calls the real `finalValidationChecks()`, and the artefact-digest proof
 * recomputes the REAL accepted baseline's tracked hash.
 *
 * 2026 IS NOT ROLLED HERE. Every scenario runs on synthetic in-memory
 * documents. The one thing these tests do to the real repository is READ it,
 * and one test asserts byte-for-byte that a complete planning run leaves every
 * real reference file untouched.
 */
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  CONTRACT_PATH,
  IDENTITY_SCAN_SOURCE_NOTE,
  IMPORTER,
  LADDER_VALIDATOR,
  REBUILD_PATH,
  REGISTER_PATH,
  RolloverRefused,
  SEASONS_PATH,
  STAT_AVAILABILITY_PATH,
  artefactSetDigest,
  assertCoherent,
  assertIdentityScanMeasured,
  assertLadderValidatorRun,
  assertPreApplyAuthority,
  applyRegisterPatches,
  assertRegisterHistoryPreserved,
  assertValidatorRun,
  lineEndingOf,
  manifestRowTotal,
  type ValidatorOverride,
  type ValidatorRun,
  parseRolloverArgv,
  parseValidatorEvidence,
  planClubSeasonsConstantEdit,
  planSeasonRollover,
  planSuccessorContract,
  readClubSeasonsExpectedRows,
  readStageNineExpectedRows,
  retirementVocabulary,
  selectAccepted,
  type RolloverRequest,
  type TransitionInput,
} from '../src/lib/rollover/season-rollover';
import { AFLTABLES_NETWORK_PATH, planAfltablesNetworkRetirement } from '../src/lib/rollover/afltables-network-retirement';
import {
  PLANNER_OWNED_WRITES,
  SENTINEL_MARKER,
  TRANSACTION_JOURNAL_SCHEMA,
  TRANSACTION_JOURNAL_PATH,
  TRANSITION_REPLACEABLE_PATHS,
  TRANSITION_SCHEMA,
  plannerOwnedWrites,
  applyStagedWrites,
  assertBindingHolds,
  assertNoSentinel,
  assertTransitionWriteSet,
  buildTransactionJournal,
  classifyTransaction,
  describeTransitionDiff,
  formatTransitionDiff,
  parseTransitionChangeSet,
  parseTransactionJournal,
  pendingTransactionProblem,
  prepareTransition,
  recoveryRequirements,
  sha256Hex,
  validateTransitionState,
  type ApplyBinding,
  type FileIo,
  type InputRole,
} from '../src/lib/rollover/transition-change-set';
import { censusRecord, type CensusScope } from '../src/lib/rollover/afl-api-ownership-census';
import {
  LadderSuccessorRefused, assertSuccessorLadderTuple, deriveLadderWitnessRows, parseSuccessorLadderTuples,
  planSuccessorTuplesEdit, planSuccessorTuplesRemoval, readSuccessorLadderTuplesJson, successorTupleSha256,
  type SuccessorLadderTuple,
} from '../src/lib/rollover/ladder-successor';
import {
  ACTIVATION_SCHEMA, ACTIVATION_STAGING_PATH, activationPendingProblem, applyActivationWrite, assertCommitBinding,
  assertInactiveApplyState, assertMigrationBinding, bindActivationChangeSet, classifyActivationState,
  formatActivationProjection, migrationSetState, parseActivationAuthority, planActivationWrite,
} from '../src/lib/rollover/successor-activation';
import {
  SUCCESSOR_LADDER_TUPLES, SUCCESSOR_LADDER_TUPLES_JSON, finalValidationChecks, resolveLadderRebuildExpectation,
} from '../tools/db/rebuild-test';
import {
  validateActivationStates, validateProposedRebuildState, type ProposedDocuments,
} from '../tools/db/rollover-proposed-state';
import { predecessorText } from './rollover-predecessor-fixture';
import {
  OpeningRefused,
  changesOf,
  classifyOpening,
  expectedOpening,
  stable,
  surfaceDigest,
  transitionProblems,
  type OpeningFacts,
} from '../src/lib/rollover/season-opening';
import * as SeasonOpenTool from '../tools/v2/issue350-season-open-production';

const root = process.cwd();

// ---------------------------------------------------------------------------
// Synthetic fixtures — "accepted through 2025, 2026 in progress"
// ---------------------------------------------------------------------------

const FIRST_SEASON = 1897;
const COMPLETING = 2026;
const RETIRED_LABEL = 'full-history-20250101';
const NEW_LABEL = 'full-history-20261103';
const OLD_WITNESS = 'ladder-20250101';
const NEW_WITNESS = 'ladder-20261103';
const DATE = '2026-11-03';

/** Deterministic per-season ladder row counts, so min/max/total are provable. */
const ladderRows = (season: number): number =>
  (season === 1916 ? 4 : season >= 2012 ? 18 : 8);

function ladderTotal(lastSeason: number): number {
  let total = 0;
  for (let s = FIRST_SEASON; s <= lastSeason; s += 1) total += ladderRows(s);
  return total;
}

const ROWS_2025 = ladderTotal(2025);
const ROWS_2026 = ladderTotal(2026);

function ladderManifest(lastSeason: number, label: string): Record<string, unknown> {
  const files = [];
  for (let s = FIRST_SEASON; s <= lastSeason; s += 1) {
    files.push({
      dataset: 'ladder',
      filename: `ladder_${s}.csv`,
      row_count: ladderRows(s),
      sha256: createHash('sha256').update(`ladder-${s}`).digest('hex'),
    });
  }
  return {
    adapter: 'tools/rebuild/fitzroy/acquire_core.R',
    adapter_schema_version: 1,
    fitzroy_version_pinned: '1.8.0',
    extraction_date: DATE,
    extraction_timestamp_utc: `${DATE}T01:00:00Z`,
    snapshot_label: label,
    requested_range: { from: FIRST_SEASON, to: lastSeason },
    datasets_requested: ['ladder'],
    files,
  };
}

function coreManifest(lastSeason: number, label: string): Record<string, unknown> {
  const files = [];
  for (let s = FIRST_SEASON; s <= lastSeason; s += 1) {
    files.push({
      dataset: 'player_stats',
      filename: `player_stats_${s}.csv`,
      row_count: 100 + (s % 7),
      sha256: createHash('sha256').update(`core-${s}`).digest('hex'),
    });
  }
  files.push({ dataset: 'results', filename: 'results.csv', row_count: 500,
    sha256: createHash('sha256').update('results').digest('hex') });
  files.push({ dataset: 'player_details', filename: 'player_details.csv', row_count: 900,
    sha256: createHash('sha256').update('details').digest('hex') });
  return {
    adapter: 'tools/rebuild/fitzroy/acquire_core.R',
    adapter_schema_version: 1,
    fitzroy_version_pinned: '1.8.0',
    extraction_date: DATE,
    extraction_timestamp_utc: `${DATE}T01:54:19Z`,
    snapshot_label: label,
    requested_range: { from: FIRST_SEASON, to: lastSeason },
    datasets_requested: ['player_stats', 'player_details', 'results'],
    files,
  };
}

const SNAPSHOT_DIR = `data/sources/afltables/fitzroy_core/${NEW_LABEL}`;
const CORE_MANIFEST_PATH =
  `docs/rebuild-manifests/afltables_fitzroy_core/${NEW_LABEL}.json`;

/**
 * The temporary successor documents the CLI materialises, and the reviewed
 * availability document it points the gates at. Paths only — the planner binds
 * these runs by their BYTES, which is what makes them evidence about this plan.
 */
const TMP_CONTRACT = '/tmp/afldb-rollover-x/fitzroy-contract.json';
const TMP_REGISTER = '/tmp/afldb-rollover-x/fitzroy-accepted-baselines.json';
const REVIEWED_STAT_PATH = 'artifacts/rollover/stat-availability.json';
const LADDER_MANIFEST_DIR = 'docs/rebuild-manifests/afltables_fitzroy_core';
const LADDER_MANIFEST_PATH = `${LADDER_MANIFEST_DIR}/${NEW_WITNESS}.json`;

/** The measured identity coverage the full-history gate prints. */
function identityScan(over: Record<string, number> = {}): Record<string, number> {
  return {
    rows: 695002, missing_id: 83, missing_url: 0, malformed_url: 0,
    distinct_ids: 13395, distinct_urls: 13400, ...over,
  };
}

const block = (o: Record<string, string | number>) =>
  Object.entries(o).map(([k, v]) => `  ${k.padEnd(28)} ${v}`).join('\n');

/**
 * What `import_fitzroy_core.py --validate-only --require-full-history` really
 * prints: the summary block AND the identity-coverage block. Both are required
 * now that the full-history gate runs pre-apply against the successor contract.
 */
function validatorOutput(
  over: Record<string, string | number> = {},
  coverage: Record<string, number> | null = null,
): string {
  const summary: Record<string, string | number> = {
    matches: 17000,
    matches_with_player_rows: 17000,
    attendance_known: 15400,
    players: 13400,
    players_with_dob: 860,
    players_with_dob_conflict: 0,
    player_match_rows: 695000,
    venues: 52,
    seasons: `${FIRST_SEASON}-${COMPLETING}`,
    club_identities: 'Adelaide, Brisbane Bears, Carlton, Collingwood',
    brownlow_round_vote_rows: 323000,
    ...over,
  };
  const lines = ['snapshot scan summary', block(summary)];
  if (coverage !== null) {
    lines.push('full-history gates PASSED — identity coverage', block(coverage));
  }
  lines.push('');
  return lines.join('\n');
}

/** Summary + coverage: the real shape of a passing pre-apply gate run. */
function gateOutput(
  over: Record<string, string | number> = {},
  coverageOver: Record<string, number> = {},
): string {
  return validatorOutput(over, identityScan(coverageOver));
}

/** A captured run of the real full-history gate, as the CLI would produce it. */
function validatorRun(over: Partial<ValidatorRun> = {}): ValidatorRun {
  return {
    argv: ['/usr/bin/python3', IMPORTER, '--label', NEW_LABEL,
      '--snapshot-dir', SNAPSHOT_DIR, '--manifest', CORE_MANIFEST_PATH,
      '--validate-only', '--require-full-history',
      '--contract', TMP_CONTRACT, '--stat-availability', REVIEWED_STAT_PATH],
    status: 0,
    stdout: gateOutput(),
    stderr: '',
    ...over,
  };
}

/** A captured run of the acceptance gate against the successor register. */
function acceptanceRun(over: Partial<ValidatorRun> = {}): ValidatorRun {
  return {
    argv: ['/usr/bin/python3', IMPORTER, '--label', NEW_LABEL,
      '--snapshot-dir', SNAPSHOT_DIR, '--manifest', CORE_MANIFEST_PATH,
      '--validate-only', '--require-accepted-baseline',
      '--contract', TMP_CONTRACT, '--stat-availability', REVIEWED_STAT_PATH,
      '--accepted-baselines', TMP_REGISTER],
    status: 0,
    stdout: gateOutput(),
    stderr: '',
    ...over,
  };
}

/** A captured run of the OFFLINE half of the ladder witness validator. */
function ladderRun(over: Partial<ValidatorRun> = {}): ValidatorRun {
  return {
    argv: ['/usr/bin/python3', LADDER_VALIDATOR, '--label', NEW_WITNESS,
      '--contract', TMP_CONTRACT, '--manifest-dir', LADDER_MANIFEST_DIR],
    status: 0,
    stdout: 'All checks passed.',
    stderr: '',
    ...over,
  };
}

function baseRegister(): Record<string, unknown> {
  return {
    contract: 'afldb.fitzroy.accepted_baselines',
    schema_version: 1,
    selection_policy: {
      rule: 'exactly_one_accepted',
      retired_statuses: ['retired'],
    },
    baselines: [{
      snapshot_label: RETIRED_LABEL,
      acceptance_status: 'accepted',
      accepted_on: '2025-01-01',
      issue: 'AFLDB-ISSUE-093',
      competition: "VFL/AFL men's senior competition",
      snapshot_dir: `data/sources/afltables/fitzroy_core/${RETIRED_LABEL}`,
      acquisition: {
        manifest_path: `docs/rebuild-manifests/afltables_fitzroy_core/${RETIRED_LABEL}.json`,
        manifest_sha256: 'a'.repeat(64),
        immutable: true,
        adapter: 'tools/rebuild/fitzroy/acquire_core.R',
        adapter_schema_version: 1,
        extraction_timestamp_utc: '2025-01-01T00:00:00Z',
        fitzroy_version_pinned: '1.8.0',
        $comment: ['carried acquisition comment'],
      },
      raw_artefacts: {
        file_count: 130, total_rows: 700000,
        artefact_set_sha256: 'b'.repeat(64),
        digest_rule: 'sha256 over sorted lines',
        $comment: ['carried raw comment'],
      },
      contract_binding: {
        fitzroy_contract: 'tools/rebuild/fitzroy/fitzroy-contract.json',
        contract_version: 1,
        contract_full_history_version: 1,
        required_range: { first_season: FIRST_SEASON, last_season: 2025 },
        required_datasets: ['player_stats', 'player_details', 'results'],
      },
      validation: {
        authority: 'tools/migration/import_fitzroy_core.py',
        command: `import_fitzroy_core.py --label ${RETIRED_LABEL} --validate-only`,
        verdict: 'PASSED', validated_on: '2025-01-01', database_accessed: false,
        $comment: ['carried validation comment'],
      },
      measured: {
        $comment: 'Drift gates.',
        matches: 16838, matches_with_player_rows: 16838,
        seasons_first: FIRST_SEASON, seasons_last: 2025,
        venues: 52, attendance_known: 15187, club_identities: 4,
        players: 13275, players_with_dob: 855, players_with_dob_conflict: 0,
        player_match_rows: 685471, brownlow_round_vote_rows: 320861,
      },
      identity_scan: {
        $comment: ['carried identity comment'],
        rows: 685473, missing_id: 83, missing_url: 0, malformed_url: 0,
        distinct_ids: 13270, distinct_urls: 13275,
      },
      accepted_corrections: outgoingCorrections(),
    }],
  };
}

function baseSeasons(): Record<string, unknown> {
  return {
    first_season: FIRST_SEASON,
    last_season: COMPLETING,
    league_eras: [
      { league: 'VFL', first_season: FIRST_SEASON, last_season: 1989 },
      { league: 'AFL', first_season: 1990, last_season: null },
    ],
    in_progress_seasons: [COMPLETING],
    season_notes: { '2026': 'Season in progress at time of import.' },
  };
}

function baseContract(): Record<string, unknown> {
  return {
    contract_version: 1,
    pinned_version: '1.8.0',
    full_history: {
      contract_full_history_version: 1,
      required_datasets: ['player_stats', 'player_details', 'results'],
      season_range: {
        first_season: FIRST_SEASON,
        last_season: 2025,
        last_season_rule: 'the latest COMPLETED season',
        resolved_on: '2025-01-01',
      },
      current_season_excluded: { seasons: [COMPLETING], reason: 'current-season pipeline' },
      approved_source_gaps: { seasons: [] },
    },
    datasets: {
      ladder: {
        fitzroy_function: 'fetch_ladder_afltables',
        role: 'VALIDATION_WITNESS',
        accepted_witness: {
          $comment: 'durability binding',
          snapshot_label: OLD_WITNESS,
          manifest: `docs/rebuild-manifests/afltables_fitzroy_core/${OLD_WITNESS}.json`,
          manifest_sha256: 'c'.repeat(64),
          files: 129,
          rows: ROWS_2025,
          acquired_on: '2025-01-01',
          validator: `tools/rebuild/fitzroy/validate_ladder_witness.py --label ${OLD_WITNESS}`,
          not_validated_by: 'import_fitzroy_core.py',
        },
        coverage: {
          $comment: 'Exhaustive read-only probe, 1897-2025.',
          first_season: FIRST_SEASON,
          last_season: 2025,
          seasons_returned: 129,
          club_season_rows: ROWS_2025,
          distinct_labels: 20,
          min_rows_season: { season: 1916, rows: 4 },
          max_rows_season: { seasons: '2012-2025', rows: 18 },
          exact_points_and_percentage_ties: 0,
        },
      },
    },
  };
}

function reviewedCoverage(): Record<string, unknown> {
  return {
    $comment: 'Exhaustive read-only probe, 1897-2026, re-run at rollover.',
    first_season: FIRST_SEASON,
    last_season: COMPLETING,
    seasons_returned: COMPLETING - FIRST_SEASON + 1,
    club_season_rows: ROWS_2026,
    distinct_labels: 20,
    min_rows_season: { season: 1916, rows: 4 },
    max_rows_season: { seasons: '2012-2026', rows: 18 },
    exact_points_and_percentage_ties: 0,
  };
}

function baseStatAvailability(): Record<string, unknown> {
  return {
    status: 'READY',
    coverage_ranges: [
      { stat_key: 'goals', coverage: 'complete', first_season: FIRST_SEASON,
        last_season: COMPLETING },
      { stat_key: 'brownlow_round_votes', coverage: 'complete', first_season: 1924,
        last_season: 2025 },
      { stat_key: 'brownlow_round_votes', coverage: 'pending', first_season: COMPLETING,
        last_season: COMPLETING },
    ],
  };
}

/** The reviewed successor: 2026's Brownlow is now counted; 2027 is only pending. */
function reviewedStatAvailability(): Record<string, unknown> {
  return {
    status: 'READY',
    coverage_ranges: [
      { stat_key: 'goals', coverage: 'complete', first_season: FIRST_SEASON,
        last_season: COMPLETING },
      { stat_key: 'goals', coverage: 'pending', first_season: 2027, last_season: 2027 },
      { stat_key: 'brownlow_round_votes', coverage: 'complete', first_season: 1924,
        last_season: COMPLETING },
      { stat_key: 'brownlow_round_votes', coverage: 'pending', first_season: 2027,
        last_season: 2027 },
    ],
  };
}

/**
 * The OUTGOING baseline's corrections. Deliberately distinctive, so a test can
 * tell "reviewed for this acquisition" apart from "copied from the last one".
 */
function outgoingCorrections(): Record<string, unknown> {
  return {
    source_normalisation: [
      { kind: 'source_club_normalisation', rule: 'INHERITED-MARKER 1987-1996',
        dataset_scope: 'all datasets' },
    ],
    source_data: [
      { kind: 'source_row_corrections', rule: 'INHERITED-MARKER two 1909 rows',
        rows_dropped: 2 },
    ],
    import_transformation: [
      { kind: 'display_name_fallback', rule: 'INHERITED-MARKER blank Player',
        rows_affected: 79 },
    ],
  };
}

/** The reviewed state for the CANDIDATE acquisition. Same shape, own findings. */
function reviewedCorrections(): Record<string, unknown> {
  return {
    $comment: ['Reviewed for the candidate acquisition at rollover.'],
    source_normalisation: [
      { kind: 'source_club_normalisation', rule: 'REVIEWED 1987-1996',
        dataset_scope: 'all datasets' },
    ],
    source_data: [],
    import_transformation: [],
  };
}

/** An acquisition that needs no corrections says so explicitly. */
function emptyCorrections(): Record<string, unknown> {
  return { source_normalisation: [], source_data: [], import_transformation: [] };
}

const REBUILD_STUB = [
  '/** doc */',
  'export const CLUB_SEASONS_EXPECTED = {',
  `  rows: ${ROWS_2025},`,
  '  brisbaneLionsFirstSeason: 1997,',
  '};',
  '',
].join('\n');

type Overrides = {
  request?: Partial<RolloverRequest>;
  register?: Record<string, unknown>;
  seasons?: Record<string, unknown>;
  contract?: Record<string, unknown>;
  statAvailability?: Record<string, unknown>;
  reviewedStat?: Record<string, unknown>;
  reviewedStatText?: string;
  acceptedCorrections?: Record<string, unknown> | undefined;
  ladderCoverage?: Record<string, unknown>;
  coreManifest?: Record<string, unknown>;
  ladderManifest?: Record<string, unknown>;
  validatorOutput?: string;
  validatorRun?: ValidatorRun;
  coreValidatorOverrides?: ValidatorOverride[];
  ladderManifestPath?: string;
  rebuildSource?: string;
  clubSeasonsExpectedRows?: number;
  aflApiOwnershipCensuses?: Array<{ path: string; sha256: string; record: unknown }>;
  transition?: TransitionInput;
};

/**
 * AFLDB-ISSUE-233 D-233-3. A census evidence record exactly as the census CLI writes it, for
 * the successor rebuild scope (1897..2026) by default, with no afl_api-owned match.
 */
function censusEvidence(over: {
  database?: string;
  inScope?: Array<[number, number]>;
  outsideScope?: Array<[number, number]>;
  scope?: CensusScope;
  schemaPresent?: boolean;
} = {}): { path: string; sha256: string; record: Record<string, unknown> } {
  const database = over.database ?? 'afldb_test';
  return {
    path: `artifacts/rollover/afl-api-ownership-census-${database}.json`,
    sha256: 'a'.repeat(64),
    record: censusRecord({
      database,
      scope: over.scope ?? { firstSeason: FIRST_SEASON, lastSeason: COMPLETING, excludedSeasons: [] },
      schemaPresent: over.schemaPresent ?? true,
      inScope: (over.inScope ?? []).map(([season, aflApiMatches]) => ({ season, aflApiMatches })),
      outsideScope: (over.outsideScope ?? []).map(([season, aflApiMatches]) => ({ season, aflApiMatches })),
    }, { capturedAtUtc: '2026-11-03T00:00:00Z', sqlSha256: 'b'.repeat(64) }),
  };
}

const serialiseJson = (d: unknown) => `${JSON.stringify(d, null, 2)}\n`;

/** Everything stage one needs, assembled exactly the way the CLI assembles it. */
function stageOneInput(over: Overrides = {}) {
  const register = over.register ?? baseRegister();
  const seasons = over.seasons ?? baseSeasons();
  const contract = over.contract ?? baseContract();
  const statAvailability = over.statAvailability ?? baseStatAvailability();
  const rebuild = over.rebuildSource ?? REBUILD_STUB;
  const reviewedStat = over.reviewedStat ?? reviewedStatAvailability();

  return {
    request: {
      season: COMPLETING,
      acknowledgeSeasonComplete: true,
      rolloverDate: DATE,
      retirementStatus: 'retired',
      expectedClubSeasonRows: over.clubSeasonsExpectedRows ?? ROWS_2026,
      ...over.request,
    },
    current: {
      register, seasons, contract, statAvailability,
      clubSeasonsExpectedRows: readClubSeasonsExpectedRows(rebuild),
    },
    currentSources: {
      register: serialiseJson(register),
      seasons: serialiseJson(seasons),
      contract: serialiseJson(contract),
      statAvailability: serialiseJson(statAvailability),
      rebuild,
    },
    evidence: {
      coreManifest: over.coreManifest ?? coreManifest(COMPLETING, NEW_LABEL),
      coreManifestPath: CORE_MANIFEST_PATH,
      coreSnapshotDir: SNAPSHOT_DIR,
      ladderManifest: over.ladderManifest ?? ladderManifest(COMPLETING, NEW_WITNESS),
      ladderManifestSha256: 'e'.repeat(64),
      ladderManifestPath: over.ladderManifestPath ?? LADDER_MANIFEST_PATH,
      ladderCoverage: over.ladderCoverage ?? reviewedCoverage(),
      statAvailability: reviewedStat,
      statAvailabilityText: over.reviewedStatText ?? serialiseJson(reviewedStat),
      acceptedCorrections: 'acceptedCorrections' in over
        ? (over.acceptedCorrections as never)
        : reviewedCorrections(),
      aflApiOwnershipCensuses: over.aflApiOwnershipCensuses ?? [censusEvidence()],
    },
    transition: over.transition,
  };
}

/**
 * The CLI's own sequence, in memory: compute the successor contract, "write"
 * it, then hand the gate run that was pointed at those bytes to stage two.
 */
function run(over: Overrides = {}) {
  const input = stageOneInput(over);
  const successor = planSuccessorContract(input);
  const overrides = over.coreValidatorOverrides ?? [
    { flag: '--contract', path: TMP_CONTRACT, bytes: successor.contractContent },
    { flag: '--stat-availability', path: REVIEWED_STAT_PATH,
      bytes: input.evidence.statAvailabilityText },
  ];

  return planSeasonRollover({
    ...input,
    evidence: {
      ...input.evidence,
      coreManifestSha256: 'd'.repeat(64),
      coreValidatorRun: over.validatorRun
        ?? validatorRun(over.validatorOutput ? { stdout: over.validatorOutput } : {}),
      coreValidatorOverrides: overrides,
    },
  });
}

/** The overrides a passing acceptance gate carries, for a given plan. */
function acceptanceOverrides(plan: ReturnType<typeof run>): ValidatorOverride[] {
  return [
    { flag: '--contract', path: TMP_CONTRACT,
      bytes: plan.authority.successorContractContent },
    { flag: '--stat-availability', path: REVIEWED_STAT_PATH,
      bytes: plan.authority.reviewedStatAvailabilityContent },
    { flag: '--accepted-baselines', path: TMP_REGISTER,
      bytes: plan.authority.successorRegisterContent },
  ];
}

function ladderOverrides(plan: ReturnType<typeof run>): ValidatorOverride[] {
  return [{ flag: '--contract', path: TMP_CONTRACT,
    bytes: plan.authority.successorContractContent }];
}

/** Both remaining pre-apply gates, passing, exactly as the CLI would run them. */
function proveAuthority(plan: ReturnType<typeof run>, over: {
  acceptance?: Partial<ValidatorRun>;
  ladder?: Partial<ValidatorRun>;
  acceptanceOverrides?: ValidatorOverride[];
  ladderOverrides?: ValidatorOverride[];
} = {}) {
  assertPreApplyAuthority({
    plan,
    acceptance: {
      run: acceptanceRun(over.acceptance),
      overrides: over.acceptanceOverrides ?? acceptanceOverrides(plan),
    },
    ladder: {
      run: ladderRun(over.ladder),
      overrides: over.ladderOverrides ?? ladderOverrides(plan),
    },
  });
}

const fileIn = (plan: ReturnType<typeof run>, path: string) =>
  plan.files.find((f) => f.path === path)!;

const jsonIn = (plan: ReturnType<typeof run>, path: string) =>
  JSON.parse(fileIn(plan, path).content) as Record<string, unknown>;

/** Descend one level without a cast at every call site. */
const nested = (doc: Record<string, unknown>, key: string) =>
  doc[key] as Record<string, unknown>;

// ---------------------------------------------------------------------------

describe('fixture sanity', () => {
  it('models a real advance: 2025 -> 2026 adds one season of club-seasons', () => {
    expect(ROWS_2026).toBe(ROWS_2025 + 18);
    expect(readClubSeasonsExpectedRows(REBUILD_STUB)).toBe(ROWS_2025);
  });
});

describe('validator evidence', () => {
  it('reads the measured fingerprint out of the validator, not out of a flag', () => {
    const { measured } = parseValidatorEvidence(gateOutput());
    expect(measured.matches).toBe(17000);
    expect(measured.seasons_first).toBe(1897);
    expect(measured.seasons_last).toBe(2026);
    // enforce_accepted_fingerprint() counts the comma-separated identity list.
    expect(measured.club_identities).toBe(4);
  });

  it('reads identity coverage out of the same run, not out of an input', () => {
    const { identityScan: scan } = parseValidatorEvidence(gateOutput());
    expect(scan).toEqual(identityScan());
  });

  it('refuses output missing a measured key rather than inventing a partial record', () => {
    const stripped = gateOutput().split('\n')
      .filter((l) => !l.includes('brownlow_round_vote_rows')).join('\n');
    expect(() => parseValidatorEvidence(stripped)).toThrow(/brownlow_round_vote_rows/);
  });

  it('refuses a run whose full-history gate never produced identity coverage', () => {
    // A bare `--validate-only` scan: exactly what the previous design accepted,
    // and exactly what is no longer sufficient.
    expect(() => parseValidatorEvidence(validatorOutput()))
      .toThrow(/full-history gate did not run/);
  });

  it('refuses an identity-coverage block the parser could not read as counts', () => {
    expect(() => parseValidatorEvidence(gateOutput({}, { missing_url: -1 })))
      .toThrow(/'missing_url' is not a whole count/);
    expect(() => parseValidatorEvidence(gateOutput({}, { distinct_urls: 999999 })))
      .toThrow(/internally impossible/);
  });

  it('refuses an unparsable season span', () => {
    expect(() => parseValidatorEvidence(gateOutput({ seasons: '2026' })))
      .toThrow(/not a FIRST-LAST range/);
  });

  it('carries the ISSUE-136 renumbered-profile count, in the register key order, whenever the validator prints it', () => {
    const { measured } = parseValidatorEvidence(gateOutput({ players_with_renumbered_profile: 4 }));
    expect(measured.players_with_renumbered_profile).toBe(4);
    const keys = Object.keys(measured);
    expect(keys.indexOf('players_with_renumbered_profile')).toBe(keys.indexOf('players') + 1);
    expect(parseValidatorEvidence(gateOutput())).not.toHaveProperty('measured.players_with_renumbered_profile');
    expect(() => parseValidatorEvidence(gateOutput({ players_with_renumbered_profile: 'four' })))
      .toThrow(/'players_with_renumbered_profile' is "four", which is not a count/);
  });
});

describe('the ISSUE-136 renumbered-profile pin survives the rollover', () => {
  const pinned = () => {
    const register = baseRegister();
    ((register.baselines as Array<Record<string, unknown>>)[0].measured as Record<string, unknown>)
      .players_with_renumbered_profile = 4;
    return register;
  };
  const successorMeasured = (plan: ReturnType<typeof run>) =>
    (jsonIn(plan, REGISTER_PATH).baselines as Array<Record<string, unknown>>)
      .find((b) => b.acceptance_status === 'accepted')!.measured as Record<string, unknown>;

  it('refuses a successor fingerprint that would silently drop a pin the outgoing baseline declares', () => {
    expect(() => run({ register: pinned() }))
      .toThrow(/pins players_with_renumbered_profile \(AFLDB-ISSUE-136\), but the validator output records none/);
  });

  it('writes the measured count into the successor record when the validator prints it', () => {
    const plan = run({ register: pinned(), validatorOutput: gateOutput({ players_with_renumbered_profile: 4 }) });
    expect(successorMeasured(plan).players_with_renumbered_profile).toBe(4);
  });

  it('adds nothing for an outgoing record that never pinned it and output that does not print it', () => {
    expect(successorMeasured(run())).not.toHaveProperty('players_with_renumbered_profile');
  });
});

describe('stage 9 club_seasons rows of a state (read without executing the rebuild module)', () => {
  const contractWith = (profile: unknown) => ({ datasets: { ladder: { rebuild_expectation: { profile } } } });
  const withTable = (json: string) => `${REBUILD_STUB}export const SUCCESSOR_LADDER_TUPLES_JSON = '${json}';\n`;
  const tuple = { ...successorFixture().tuple, expected_rows: 1640 };

  it('is CLUB_SEASONS_EXPECTED.rows for the predecessor line, with or without a successor table', () => {
    expect(readStageNineExpectedRows(REBUILD_STUB, contractWith('predecessor-1897-2025'))).toBe(ROWS_2025);
    expect(readStageNineExpectedRows(withTable('{}'), contractWith('predecessor-1897-2025'))).toBe(ROWS_2025);
  });

  it("is the successor tuple's own expected_rows when the contract selects that tuple", () => {
    const source = planSuccessorTuplesEdit(withTable('{}'), tuple);
    expect(readStageNineExpectedRows(source, contractWith(tuple.profile))).toBe(1640);
    expect(readClubSeasonsExpectedRows(source)).toBe(ROWS_2025);
    expect(readStageNineExpectedRows(source, contractWith('predecessor-1897-2025'))).toBe(ROWS_2025);
  });

  it('refuses a malformed successor table rather than falling back to the constant', () => {
    expect(() => readStageNineExpectedRows(withTable('{ nope'), contractWith(tuple.profile))).toThrow(RolloverRefused);
  });
});

describe('the validator is the authority — a transcript is not', () => {
  const successorContract = planSuccessorContract(stageOneInput()).contractContent;
  const reviewedStatText = serialiseJson(reviewedStatAvailability());
  const expected = {
    label: NEW_LABEL, manifestPath: CORE_MANIFEST_PATH, snapshotDir: SNAPSHOT_DIR,
    gate: 'full-history' as const,
    requiredOverrides: [
      { flag: '--contract', content: successorContract },
      { flag: '--stat-availability', content: reviewedStatText },
    ],
    overrides: [
      { flag: '--contract', path: TMP_CONTRACT, bytes: successorContract },
      { flag: '--stat-availability', path: REVIEWED_STAT_PATH, bytes: reviewedStatText },
    ],
  };

  it('accepts a real passing run of the right command against the right artefacts', () => {
    expect(assertValidatorRun(validatorRun(), expected)).toContain('snapshot scan summary');
  });

  it('refuses a non-zero exit however good the output looks', () => {
    // The whole point: stdout that parses perfectly is still not a verdict.
    expect(() => run({ validatorRun: validatorRun({ status: 1, stderr: 'boom' }) }))
      .toThrow(/did not pass \(exit 1\)/);
    expect(() => run({ validatorRun: validatorRun({ status: 1, stderr: 'boom' }) }))
      .toThrow(/boom/);
  });

  it('refuses a run killed by a signal', () => {
    expect(() => assertValidatorRun(validatorRun({ status: null }), expected))
      .toThrow(/exit signal/);
  });

  it('refuses evidence that is not a captured run at all', () => {
    expect(() => assertValidatorRun(undefined as never, expected))
      .toThrow(/never from a file or a flag/);
    expect(() => assertValidatorRun({ stdout: validatorOutput() } as never, expected))
      .toThrow(/never from a file or a flag/);
  });

  it('refuses a run of some other command', () => {
    expect(() => assertValidatorRun(
      validatorRun({ argv: ['python', 'tools/other.py', '--validate-only'] }), expected))
      .toThrow(new RegExp(`did not invoke ${IMPORTER}`));
  });

  it('refuses a run that was not the offline validation', () => {
    const argv = validatorRun().argv.filter((a) => a !== '--validate-only');
    expect(() => assertValidatorRun(validatorRun({ argv }), expected))
      .toThrow(/did not carry --validate-only/);
  });

  it('refuses a bare scan that never carried the full-history gate', () => {
    const argv = validatorRun().argv.filter((a) => a !== '--require-full-history');
    expect(() => assertValidatorRun(validatorRun({ argv }), expected))
      .toThrow(/did not carry --require-full-history/);
  });

  it('refuses a gate run that was never pointed at the successor contract', () => {
    const argv = validatorRun().argv
      .filter((a) => a !== '--contract' && a !== TMP_CONTRACT);
    expect(() => assertValidatorRun(
      validatorRun({ argv }),
      { ...expected, overrides: [expected.overrides[1]] }))
      .toThrow(/records no --contract override/);
  });

  it('refuses a gate run pointed at a contract that is not this plan\'s successor', () => {
    // The whole point of reading the temporary file back: bytes, not promises.
    expect(() => assertValidatorRun(validatorRun(), {
      ...expected,
      overrides: [
        { flag: '--contract', path: TMP_CONTRACT, bytes: '{"contract_version":99}\n' },
        expected.overrides[1],
      ],
    })).toThrow(/is not the successor document this plan computed/);
  });

  it('refuses a gate run whose override path is not the file that was written', () => {
    expect(() => assertValidatorRun(validatorRun(), {
      ...expected,
      overrides: [
        { flag: '--contract', path: '/tmp/elsewhere.json', bytes: successorContract },
        expected.overrides[1],
      ],
    })).toThrow(/but the temporary document written for it is/);
  });

  it('refuses a run redirected at a reference document this plan did not compute', () => {
    const argv = [...validatorRun().argv, '--accepted-baselines', '/tmp/someone-elses.json'];
    expect(() => assertValidatorRun(validatorRun({ argv }), expected))
      .toThrow(/carried --accepted-baselines, which redirects it/);
  });

  it('refuses a run carrying a flag that changes what it adjudicates', () => {
    for (const flag of ['--dry-run', '--require-in-season', '--emit-observations']) {
      expect(() => assertValidatorRun(
        validatorRun({ argv: [...validatorRun().argv, flag] }), expected))
        .toThrow(new RegExp(`carried ${flag}`));
    }
  });

  it('refuses a run pointed at a different label, manifest or snapshot', () => {
    const swap = (from: string, to: string) =>
      validatorRun({ argv: validatorRun().argv.map((a) => (a === from ? to : a)) });
    expect(() => assertValidatorRun(swap(NEW_LABEL, 'some-other-label'), expected))
      .toThrow(/--label "some-other-label"/);
    expect(() => assertValidatorRun(swap(CORE_MANIFEST_PATH, 'docs/other.json'), expected))
      .toThrow(/--manifest "docs\/other.json"/);
    expect(() => assertValidatorRun(swap(SNAPSHOT_DIR, 'data/elsewhere'), expected))
      .toThrow(/--snapshot-dir "data\/elsewhere"/);
  });

  it('refuses a run that omitted the bindings entirely', () => {
    expect(() => assertValidatorRun(
      validatorRun({ argv: ['python', IMPORTER, '--validate-only'] }), expected))
      .toThrow(/did not pass --label/);
  });

  it('binds the acceptance record to the artefacts the validator examined', () => {
    // The plan's manifest_path is the same path the captured argv names.
    const next = (jsonIn(run(), 'data/reference/fitzroy-accepted-baselines.json')
      .baselines as Record<string, unknown>[])[1];
    expect((next.acquisition as Record<string, unknown>).manifest_path)
      .toBe(CORE_MANIFEST_PATH);
    expect(validatorRun().argv).toContain(CORE_MANIFEST_PATH);
  });

  it('offers no way to skip validation or supply a verdict', () => {
    const base = [
      '--season', '2026', '--rollover-date', DATE, '--retire-status', 'retired',
      '--expected-club-season-rows', String(ROWS_2026), '--core-manifest', 'a.json',
      '--ladder-manifest', 'c.json',
      '--ladder-coverage', 'd.json', '--stat-availability', 'e.json',
      '--accepted-corrections', 'f.json',
      // AFLDB-ISSUE-233: required since D-233-3, so the refusal below is the banned flag's alone.
      '--afl-api-ownership-census', 'g.json',
    ];
    expect(() => parseRolloverArgv(base)).not.toThrow();
    for (const banned of ['--skip-validation', '--no-validate', '--force',
      '--core-validator-output', '--assume-validated']) {
      expect(() => parseRolloverArgv([...base, banned]))
        .toThrow(new RegExp(`${banned.replace(/-/g, '\\-')} does not exist`));
    }
    // and every gate is executed and adjudicated before a single write.
    const cli = readFileSync(join(root, 'tools', 'db', 'rollover-season.ts'), 'utf8');
    expect(cli).toContain('spawnSync');
    expect(cli.indexOf('assertPreApplyAuthority({'))
      .toBeLessThan(cli.indexOf('applyStagedWrites(repoIo, args.season, writeSet, binding)'));
    expect(cli.indexOf('planSuccessorContract({'))
      .toBeLessThan(cli.indexOf('runPython(fullHistoryArgv'));
  });
});

describe('identity_scan is MEASURED, not supplied', () => {
  it('accepts a complete, internally possible measured scan', () => {
    expect(assertIdentityScanMeasured(identityScan()).distinct_urls).toBe(13400);
  });

  it('records that the executed full-history gate is its only source', () => {
    expect(IDENTITY_SCAN_SOURCE_NOTE).toMatch(/MEASURED by the executed/);
    expect(IDENTITY_SCAN_SOURCE_NOTE).toMatch(/never an operator input/);
  });

  it('has no operator flag left to supply one', () => {
    const source = readFileSync(
      join(root, 'src', 'lib', 'rollover', 'season-rollover.ts'), 'utf8');
    // Only the refusal mentions it; there is no `need('--identity-scan')`.
    expect(source).not.toMatch(/need\('--identity-scan'\)/);
    expect(source).toMatch(/--identity-scan no longer exists/);
  });

  it('refuses a partial, non-integer or unknown-keyed coverage block', () => {
    const partial = identityScan();
    delete (partial as Record<string, unknown>).missing_id;
    expect(() => assertIdentityScanMeasured(partial))
      .toThrow(/'missing_id' is not a whole count/);
    expect(() => assertIdentityScanMeasured(identityScan({ rows: -1 })))
      .toThrow(/'rows' is not a whole count/);
    expect(() => assertIdentityScanMeasured({ ...identityScan(), invented: 1 }))
      .toThrow(/unknown key\(s\): invented/);
  });

  it('refuses an internally impossible coverage block', () => {
    expect(() => assertIdentityScanMeasured(identityScan({ distinct_urls: 999999 })))
      .toThrow(/internally impossible/);
    expect(() => assertIdentityScanMeasured(identityScan({ distinct_ids: 13401 })))
      .toThrow(/internally impossible/);
  });

  it('carries the gate\'s own numbers into the new baseline', () => {
    const plan = run({
      validatorRun: validatorRun({ stdout: gateOutput({}, { missing_id: 91 }) }),
    });
    const next = (jsonIn(plan, 'data/reference/fitzroy-accepted-baselines.json')
      .baselines as Record<string, unknown>[])[1];
    const scan = next.identity_scan as Record<string, unknown>;
    expect(scan.rows).toBe(695002);
    expect(scan.distinct_urls).toBe(13400);
    // and it tracks the run rather than any fixture constant
    expect(scan.missing_id).toBe(91);
  });
});

describe('pre-apply versus post-rebuild authority is stated, not implied', () => {
  const plan = run();

  it('records the executed pre-apply full-history verdict', () => {
    const notes = plan.notes.join(' ');
    expect(notes).toMatch(/Pre-apply verdict \(1\/3\)/);
    expect(notes).toContain(`${IMPORTER} --validate-only --require-full-history`);
    expect(notes).toMatch(/EXECUTED and exited 0/);
    expect(notes).toMatch(/measured fingerprint and the identity scan above are its output/);
  });

  it('names the other two gates as pre-apply, not post-apply', () => {
    const notes = plan.notes.join(' ');
    expect(notes).toMatch(/Pre-apply gates \(2\/3 and 3\/3\)/);
    expect(notes).toMatch(/--require-accepted-baseline/);
    expect(notes).toContain(LADDER_VALIDATOR);
    expect(notes).toMatch(/Any failure means zero tracked writes/);
    // The old "cannot run before the write" claim is gone, because it is no
    // longer true — the overrides made both runnable pre-apply.
    expect(notes).not.toMatch(/read the tracked contract from a fixed path/);
  });

  it('keeps the --compare cross-check with the rebuild, where it belongs', () => {
    expect(plan.notes.join(' '))
      .toMatch(/Post-REBUILD: .*--compare .*needs the rebuilt database/);
  });
});

describe('the remaining pre-apply gates are executed and adjudicated', () => {
  it('accepts both gates run against exactly this plan\'s successor state', () => {
    const plan = run();
    expect(() => proveAuthority(plan)).not.toThrow();
  });

  it('refuses a failing acceptance gate', () => {
    const plan = run();
    expect(() => proveAuthority(plan, {
      acceptance: { status: 1, stderr: 'drifted from its measured fingerprint' },
    })).toThrow(/did not pass \(exit 1\)/);
  });

  it('refuses an acceptance gate pointed at some other register', () => {
    const plan = run();
    expect(() => proveAuthority(plan, {
      acceptanceOverrides: [
        ...acceptanceOverrides(plan).slice(0, 2),
        { flag: '--accepted-baselines', path: TMP_REGISTER,
          bytes: serialiseJson(baseRegister()) },
      ],
    })).toThrow(/is not the successor document this plan computed/);
  });

  it('refuses an acceptance run that never carried the acceptance gate', () => {
    const plan = run();
    const argv = acceptanceRun().argv.filter((a) => a !== '--require-accepted-baseline');
    expect(() => proveAuthority(plan, { acceptance: { argv } }))
      .toThrow(/did not carry --require-accepted-baseline/);
  });

  it('refuses when the two gate runs do not agree with each other', () => {
    const plan = run();
    expect(() => proveAuthority(plan, {
      acceptance: { stdout: gateOutput({ matches: 17001 }) },
    })).toThrow(/measured a different fingerprint/);
    expect(() => proveAuthority(plan, {
      acceptance: { stdout: gateOutput({}, { missing_id: 84 }) },
    })).toThrow(/measured a different fingerprint/);
  });

  it('refuses a failing or absent offline ladder proof', () => {
    const plan = run();
    expect(() => proveAuthority(plan, { ladder: { status: 1, stderr: '3 check(s)' } }))
      .toThrow(/offline ladder witness validation did not pass/);
    expect(() => assertLadderValidatorRun(undefined as never, {
      witnessLabel: NEW_WITNESS, manifestDir: LADDER_MANIFEST_DIR,
      contractContent: plan.authority.successorContractContent,
      overrides: ladderOverrides(plan),
    })).toThrow(/never assumed/);
  });

  it('refuses a ladder run that reached for the database', () => {
    const plan = run();
    expect(() => proveAuthority(plan, {
      ladder: { argv: [...ladderRun().argv, '--compare'] },
    })).toThrow(/--compare, which reads the rebuilt database/);
  });

  it('refuses a ladder run against the tracked contract or another manifest dir', () => {
    const plan = run();
    expect(() => proveAuthority(plan, { ladderOverrides: [] }))
      .toThrow(/records no --contract override/);
    expect(() => proveAuthority(plan, {
      ladder: { argv: ['py', LADDER_VALIDATOR, '--label', NEW_WITNESS,
        '--contract', TMP_CONTRACT, '--manifest-dir', 'docs/elsewhere'] },
    })).toThrow(/read manifests from "docs\/elsewhere"/);
  });

  it('refuses a ladder run validating a different witness label', () => {
    const plan = run();
    expect(() => proveAuthority(plan, {
      ladder: { argv: ['py', LADDER_VALIDATOR, '--label', OLD_WITNESS,
        '--contract', TMP_CONTRACT, '--manifest-dir', LADDER_MANIFEST_DIR] },
    })).toThrow(/but the rollover is accepting/);
  });

  it('binds the ladder manifest the validator must have hashed', () => {
    const plan = run();
    expect(plan.authority.ladderManifestDir).toBe(LADDER_MANIFEST_DIR);
    // The witness validator reads `<dir>/<label>.json`, so a manifest filed under
    // any other name could never be the file whose sha256 the contract binds.
    expect(() => run({
      ladderManifestPath: `${LADDER_MANIFEST_DIR}/some-other-name.json`,
    })).toThrow(/cannot be the one it validates/);
  });
});

describe('artefact bindings are derived, never supplied', () => {
  it('reproduces the REAL accepted baseline artefact-set digest and totals', () => {
    const register = JSON.parse(readFileSync(
      join(root, 'data', 'reference', 'fitzroy-accepted-baselines.json'), 'utf8'));
    const accepted = selectAccepted(register);
    const manifest = JSON.parse(readFileSync(
      join(root, String((accepted.acquisition as Record<string, unknown>).manifest_path)),
      'utf8'));
    const raw = accepted.raw_artefacts as Record<string, unknown>;
    expect(artefactSetDigest(manifest)).toBe(raw.artefact_set_sha256);
    expect(manifestRowTotal(manifest)).toBe(raw.total_rows);
    expect((manifest.files as unknown[]).length).toBe(raw.file_count);
  });
});

describe('a valid synthetic rollover', () => {
  const plan = run();

  it('advances the completed boundary and the in-progress season together', () => {
    expect(plan.completedSeason).toBe(2026);
    expect(plan.newInProgressSeason).toBe(2027);
    const seasons = jsonIn(plan, 'data/reference/seasons.json');
    expect(seasons.last_season).toBe(2027);
    expect(seasons.in_progress_seasons).toEqual([2027]);
    // The note is carried verbatim, not rewritten.
    expect(seasons.season_notes).toEqual({ '2027': 'Season in progress at time of import.' });
  });

  it('advances the fitzRoy contract in step', () => {
    const fh = nested(jsonIn(plan, 'tools/rebuild/fitzroy/fitzroy-contract.json'),
      'full_history');
    expect(nested(fh, 'season_range').last_season).toBe(2026);
    expect(nested(fh, 'season_range').resolved_on).toBe(DATE);
    expect(nested(fh, 'current_season_excluded').seasons).toEqual([2027]);
    // The rule text states the real numbers rather than keeping a stale sentence.
    expect(nested(fh, 'season_range').last_season_rule)
      .toBe('the latest COMPLETED season: data/reference/seasons.json last_season (2027) '
        + 'minus every entry in in_progress_seasons ([2027])');
  });

  it('keeps exactly one accepted baseline and retires the old one by its own vocabulary', () => {
    const register = jsonIn(plan, 'data/reference/fitzroy-accepted-baselines.json');
    const baselines = register.baselines as Record<string, unknown>[];
    expect(baselines).toHaveLength(2);
    expect(baselines.filter((b) => b.acceptance_status === 'accepted')).toHaveLength(1);
    expect(baselines[0].acceptance_status).toBe('retired');
    expect(baselines[1].snapshot_label).toBe(NEW_LABEL);
    // The measured block is the validator's, and the derived bindings are computed.
    const next = baselines[1];
    expect((next.measured as Record<string, unknown>).seasons_last).toBe(2026);
    expect((next.raw_artefacts as Record<string, unknown>).artefact_set_sha256)
      .toBe(artefactSetDigest(coreManifest(COMPLETING, NEW_LABEL)));
    expect((next.contract_binding as Record<string, Record<string, unknown>>).required_range)
      .toEqual({ first_season: 1897, last_season: 2026 });
    // Corrections are the REVIEWED state for this acquisition, not the old one's.
    expect(next.accepted_corrections).toEqual(reviewedCorrections());
    expect(JSON.stringify(next.accepted_corrections)).not.toContain('INHERITED-MARKER');
    expect(plan.notes.join(' ')).toMatch(/accepted_corrections were REVIEWED/);
  });

  it('advances the accepted ladder witness and stage 9 together', () => {
    const contract = jsonIn(plan, 'tools/rebuild/fitzroy/fitzroy-contract.json');
    const ladder = nested(nested(contract, 'datasets'), 'ladder');
    const witness = nested(ladder, 'accepted_witness');
    expect(witness.snapshot_label).toBe(NEW_WITNESS);
    expect(witness.rows).toBe(ROWS_2026);
    expect(witness.files).toBe(2026 - 1897 + 1);
    expect(witness.validator).toContain(NEW_WITNESS);
    expect(nested(ladder, 'coverage').last_season).toBe(2026);
    expect(plan.clubSeasonRows).toEqual({ from: ROWS_2025, to: ROWS_2026 });
    expect(fileIn(plan, 'tools/db/rebuild-test.ts').content)
      .toContain(`rows: ${ROWS_2026},`);
  });

  it('plans exactly the five coupled artefacts and nothing else', () => {
    expect(plan.files.map((f) => f.path).sort()).toEqual([
      'data/reference/fitzroy-accepted-baselines.json',
      'data/reference/seasons.json',
      'data/reference/stat-availability.json',
      'tools/db/rebuild-test.ts',
      'tools/rebuild/fitzroy/fitzroy-contract.json',
    ]);
  });

  it('says plainly that it writes no canonical row', () => {
    expect(plan.notes.join(' ')).toMatch(/No canonical row is written/);
  });
});

describe('stage 9 re-points itself — the gate is never edited', () => {
  it('evaluates the accepted-last-season boundary at Y from the successor register', () => {
    const plan = run();
    // finalValidationChecks() refuses without an explicit ladder expectation (39e80642). The
    // expectation here is written out from the literal years, NOT read back from the register
    // under test: the runner cross-checks it against `measured`, so a register whose boundary
    // did not move would still refuse rather than pass circularly.
    const expectation = (label: string, lastSeason: number, expectedRows: number) => ({
      pair: { core_snapshot_label: label },
      expectedRows, firstSeason: FIRST_SEASON, lastSeason,
      censusScope: { firstSeason: FIRST_SEASON, lastSeason, excludedSeasons: [] },
    }) as unknown as Parameters<typeof finalValidationChecks>[3];
    // The height binding is incidental: the predecessor contract's legacy binding names no baseline label.
    const heightContract = () => JSON.parse(predecessorText(CONTRACT_PATH));
    const before = finalValidationChecks(
      baseRegister(), undefined, heightContract, expectation(RETIRED_LABEL, 2025, ROWS_2025));
    const after = finalValidationChecks(
      jsonIn(plan, 'data/reference/fitzroy-accepted-baselines.json'),
      undefined, heightContract, expectation(NEW_LABEL, 2026, ROWS_2026));

    const gate = (checks: ReturnType<typeof finalValidationChecks>) =>
      checks.find((c) => c.key === 'matches_after_accepted_last_season')!;
    expect(gate(before).sql).toContain('season > 2025');
    expect(gate(after).sql).toContain('season > 2026');
    expect(gate(after).expected).toBe(0);
    // The club_seasons sibling boundary moves from the same single source.
    expect(after.find((c) => c.key === 'club_seasons_after_accepted_last_season')!.sql)
      .toContain('season > 2026');

    // And the runner's own source was not touched to achieve it.
    const runner = readFileSync(join(root, 'tools', 'db', 'rebuild-test.ts'), 'utf8');
    expect(runner).toContain('Number(measured.seasons_last)');
  });
});

describe('completion authority', () => {
  it('refuses as a typed RolloverRefused, which is what the CLI exits 2 on', () => {
    expect(() => run({ request: { acknowledgeSeasonComplete: false } }))
      .toThrow(RolloverRefused);
    expect(() => parseRolloverArgv([])).toThrow(RolloverRefused);
  });

  it('refuses without an explicit acknowledgement', () => {
    expect(() => run({ request: { acknowledgeSeasonComplete: false } }))
      .toThrow(/--acknowledge-season-complete/);
  });

  it('refuses a non-explicit rollover date rather than reading a clock', () => {
    expect(() => run({ request: { rolloverDate: '' } })).toThrow(/never reads the system clock/);
    expect(() => run({ request: { rolloverDate: 'today' } })).toThrow(/YYYY-MM-DD/);
  });

  it('reads no clock and no calendar anywhere in the library', () => {
    const source = readFileSync(
      join(root, 'src', 'lib', 'rollover', 'season-rollover.ts'), 'utf8');
    expect(source).not.toMatch(/Date\.now|new Date\(|toISOString/);
  });

  it('performs no database or filesystem access from the library', () => {
    const source = readFileSync(
      join(root, 'src', 'lib', 'rollover', 'season-rollover.ts'), 'utf8');
    expect(source).not.toMatch(/from 'node:fs'|from 'postgres'|readFileSync|writeFileSync/);
  });

  it('refuses a season that is not an integer', () => {
    expect(() => run({ request: { season: 2026.5 } })).toThrow(/not an integer/);
  });
});

describe('argument parsing', () => {
  const complete = [
    '--season', '2026', '--rollover-date', DATE, '--retire-status', 'retired',
    '--expected-club-season-rows', String(ROWS_2026), '--core-manifest', 'a.json',
    '--ladder-manifest', 'c.json',
    '--afl-api-ownership-census', 'g.json',
    '--ladder-coverage', 'd.json', '--stat-availability', 'e.json',
    '--accepted-corrections', 'f.json',
  ];

  it('requires the reviewed corrections path', () => {
    expect(() => parseRolloverArgv(
      complete.slice(0, complete.length - 2)))
      .toThrow(/--accepted-corrections is required/);
  });

  it('refuses a supplied identity_scan, which no longer exists', () => {
    expect(() => parseRolloverArgv([...complete, '--identity-scan', 'i.json']))
      .toThrow(/--identity-scan no longer exists/);
    expect(() => parseRolloverArgv([...complete, '--identity-scan', 'i.json']))
      .toThrow(/MEASURED by the executed/);
  });

  it('has no flag that supplies validator output', () => {
    expect(complete).not.toContain('--core-validator-output');
  });

  it('parses a complete command and defaults to a dry run', () => {
    const args = parseRolloverArgv(complete);
    expect(args.apply).toBe(false);
    expect(args.acknowledgeSeasonComplete).toBe(false);
    expect(args.season).toBe(2026);
  });

  it('refuses a missing --season', () => {
    const without = complete.filter((a, i) =>
      a !== '--season' && complete[i - 1] !== '--season');
    expect(() => parseRolloverArgv(without)).toThrow(/--season is required/);
  });

  it('refuses --apply without the completion acknowledgement', () => {
    expect(() => parseRolloverArgv([...complete, '--apply']))
      .toThrow(/--apply requires --acknowledge-season-complete/);
  });

  it('accepts --apply with the acknowledgement', () => {
    const args = parseRolloverArgv(
      [...complete, '--apply', '--acknowledge-season-complete']);
    expect(args.apply).toBe(true);
    expect(args.acknowledgeSeasonComplete).toBe(true);
  });

  it('refuses a flag with no value at all', () => {
    expect(() => parseRolloverArgv(['--season'])).toThrow(/--season needs a value/);
  });

  it('refuses a flag whose value is the next flag', () => {
    const swallowed = complete.slice();
    swallowed[1] = '--retire-status';        // --season would swallow a flag
    expect(() => parseRolloverArgv(swallowed)).toThrow(/--season needs a value/);
  });

  it('AFLDB-ISSUE-233: requires the afl_api ownership census, repeatable, one per database', () => {
    const without = complete.filter((a, i) =>
      a !== '--afl-api-ownership-census' && complete[i - 1] !== '--afl-api-ownership-census');
    expect(() => parseRolloverArgv(without)).toThrow(/--afl-api-ownership-census is required/);
    expect(parseRolloverArgv(complete).aflApiOwnershipCensus).toEqual(['g.json']);
    expect(parseRolloverArgv([...complete, '--afl-api-ownership-census', 'h.json'])
      .aflApiOwnershipCensus).toEqual(['g.json', 'h.json']);
    expect(() => parseRolloverArgv([...complete, '--afl-api-ownership-census']))
      .toThrow(/--afl-api-ownership-census needs a value/);
  });
});

describe('AFLDB-ISSUE-233 D-233-3 — afl_api ownership across the successor rebuild', () => {
  it('passes a zero census of the successor scope and records it in the plan notes', () => {
    const plan = run();
    const note = plan.notes.find((n) => n.startsWith('afl_api ownership census'));
    expect(note).toContain('afldb_test');
    expect(note).toContain('0 afl_api-owned canonical matches in 1897..2026');
    expect(note).toContain('artifacts/rollover/afl-api-ownership-census-afldb_test.json');
    expect(plan.notes.some((n) => n.includes('stage afl-api-ownership-census'))).toBe(true);
  });

  it('refuses one afl_api-owned match in the completing season, naming season and count', () => {
    expect(() => run({ aflApiOwnershipCensuses: [censusEvidence({ inScope: [[2026, 1]] })] }))
      .toThrow(/REFUSED on afldb_test: .*1897\.\.2026.*source afl_api: 2026 \(1\)\./);
  });

  it('names every affected season with its exact count', () => {
    let message = '';
    try {
      run({ aflApiOwnershipCensuses: [censusEvidence({ inScope: [[1999, 2], [2024, 3], [2026, 1]] })] });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('1999 (2), 2024 (3), 2026 (1)');
    expect(message).toContain('There is no override');
    expect(message).toContain('Nothing was written');
  });

  it('refuses before any validator evidence is needed (stage one), so nothing is spawned', () => {
    expect(() => planSuccessorContract(stageOneInput({
      aflApiOwnershipCensuses: [censusEvidence({ inScope: [[2026, 4]] })],
    }))).toThrow(RolloverRefused);
  });

  it('reports, but does not refuse on, an afl_api-owned season outside the successor scope', () => {
    const plan = run({ aflApiOwnershipCensuses: [censusEvidence({ outsideScope: [[2027, 5]] })] });
    expect(plan.notes.find((n) => n.startsWith('afl_api ownership census')))
      .toContain('outside that scope (reported only): 2027 (5)');
  });

  it('refuses a census of the CURRENT rebuild scope: the completing season must be inside it', () => {
    const current = censusEvidence({
      scope: { firstSeason: FIRST_SEASON, lastSeason: 2025, excludedSeasons: [2026] },
    });
    expect(() => run({ aflApiOwnershipCensuses: [current] }))
      .toThrow(/covers 1897\.\.2025 excluding in-progress 2026, but the rebuild after completing 2026 covers 1897\.\.2026.*--through-season 2026/);
  });

  it('refuses edited evidence whose verdict disagrees with its own counts', () => {
    const edited = censusEvidence({ inScope: [[2026, 2]] });
    Object.assign(edited.record, { verdict: 'pass', total_in_scope: 0 });
    expect(() => run({ aflApiOwnershipCensuses: [edited] })).toThrow(/disagree with its own counts/);
  });

  it('refuses evidence that lists an in-scope season as outside the scope', () => {
    const hidden = censusEvidence({});
    Object.assign(hidden.record, { outside_scope: [{ season: 2026, afl_api_matches: 3 }] });
    expect(() => run({ aflApiOwnershipCensuses: [hidden] })).toThrow(/listed outside scope but is not/);
  });

  it('refuses a census of an empty database, a repeated database, and no census at all', () => {
    expect(() => run({ aflApiOwnershipCensuses: [censusEvidence({ schemaPresent: false })] }))
      .toThrow(/found no canonical schema/);
    expect(() => run({ aflApiOwnershipCensuses: [censusEvidence(), censusEvidence()] }))
      .toThrow(/name the same database/);
    expect(() => run({ aflApiOwnershipCensuses: [] })).toThrow(/No afl_api ownership census was supplied/);
  });

  it('judges every supplied census: a clean one never offsets a refusing one', () => {
    expect(() => run({ aflApiOwnershipCensuses: [
      censusEvidence({ database: 'afldb_test' }),
      censusEvidence({ database: 'afldb_dev', inScope: [[2026, 1]] }),
    ] })).toThrow(/REFUSED on afldb_dev/);
    const plan = run({ aflApiOwnershipCensuses: [
      censusEvidence({ database: 'afldb_test' }), censusEvidence({ database: 'afldb_dev' }),
    ] });
    expect(plan.notes.filter((n) => n.startsWith('afl_api ownership census'))).toHaveLength(2);
  });

  it('keeps the library free of database and filesystem access', () => {
    const source = readFileSync(
      join(root, 'src', 'lib', 'rollover', 'afl-api-ownership-census.ts'), 'utf8');
    expect(source).not.toMatch(/from 'node:fs'|from 'postgres'|readFileSync|writeFileSync|Date\.now|new Date\(/);
  });
});

describe('idempotence', () => {
  it('refuses a season already inside the accepted boundary, and does not no-op', () => {
    // The successor state, fed back in: exactly what a second run would see.
    const plan = run();
    const register = jsonIn(plan, 'data/reference/fitzroy-accepted-baselines.json');
    const seasons = jsonIn(plan, 'data/reference/seasons.json');
    const contract = jsonIn(plan, 'tools/rebuild/fitzroy/fitzroy-contract.json');
    expect(() => run({
      register, seasons, contract,
      statAvailability: reviewedStatAvailability(),
      rebuildSource: REBUILD_STUB.replace(`${ROWS_2025}`, `${ROWS_2026}`),
    })).toThrow(/already inside the accepted historical boundary/);
  });

  it('refuses a season that is not in progress', () => {
    expect(() => run({ request: { season: 2030 } })).toThrow(/in_progress_seasons/);
  });

  it('refuses when the contract has advanced but the baseline has not', () => {
    // seasons.json and the contract agree with each other at 2027/2028, but the
    // accepted baseline still measures through 2025. That is the half-rolled shape a
    // previous interrupted run would leave, and it must refuse rather than continue
    // from whichever artefact happens to be read first.
    const seasons = baseSeasons();
    seasons.last_season = 2028;
    seasons.in_progress_seasons = [2028];
    seasons.season_notes = { '2028': 'x' };
    const contract = baseContract();
    ((contract.full_history as Record<string, Record<string, unknown>>)
      .season_range).last_season = 2027;
    ((contract.full_history as Record<string, Record<string, unknown>>)
      .current_season_excluded).seasons = [2028];
    expect(() => run({ seasons, contract, request: { season: 2028 } }))
      .toThrow(/required_range is 1897-2025/);
  });

  // NOTE: the planner also refuses a season that does not directly follow the accepted
  // boundary. That branch is defence in depth and is not separately reachable: coherence
  // already forces in_progress_seasons == [accepted_last + 1], so any season that passes
  // the membership check is contiguous by construction. It is deliberately left in place
  // and deliberately not claimed as tested.
});

describe('a half-rolled or inconsistent starting state refuses', () => {
  it('names the seasons.json / contract disagreement', () => {
    const seasons = baseSeasons();
    seasons.last_season = 2027;
    expect(() => run({ seasons })).toThrow(/last completed season is 2025.*last_season is 2027/s);
  });

  it('names an in-progress list that disagrees with the contract exclusion', () => {
    const contract = baseContract();
    ((contract.full_history as Record<string, Record<string, unknown>>)
      .current_season_excluded).seasons = [2025];
    expect(() => run({ contract }))
      .toThrow(/current_season_excluded\.seasons does not equal/);
  });

  it('names a required_range that has drifted from the contract', () => {
    const register = baseRegister();
    ((register.baselines as Record<string, Record<string, Record<string, unknown>>>[])[0]
      .contract_binding.required_range).last_season = 2024;
    expect(() => run({ register })).toThrow(/required_range is 1897-2024/);
  });

  it('names a stage-9 expectation that disagrees with the accepted witness', () => {
    expect(() => run({ rebuildSource: REBUILD_STUB.replace(`${ROWS_2025}`, '999') }))
      .toThrow(/stage 9 expects 999 club_seasons rows/);
  });

  it('names a ladder witness whose span lags the accepted boundary', () => {
    const contract = baseContract();
    ((contract.datasets as Record<string, Record<string, Record<string, unknown>>>)
      .ladder.coverage).last_season = 2024;
    expect(() => run({ contract })).toThrow(/accepted ladder witness covers through 2024/);
  });

  it('refuses zero accepted baselines', () => {
    const register = baseRegister();
    (register.baselines as Record<string, unknown>[])[0].acceptance_status = 'retired';
    expect(() => run({ register })).toThrow(/No fitzRoy baseline is marked accepted/);
  });

  it('refuses more than one accepted baseline instead of choosing', () => {
    const register = baseRegister();
    const extra = JSON.parse(JSON.stringify((register.baselines as unknown[])[0]));
    extra.snapshot_label = 'full-history-other';
    (register.baselines as unknown[]).push(extra);
    expect(() => run({ register })).toThrow(/2 fitzRoy baselines are marked accepted/);
  });

  it('refuses an unimplemented selection policy', () => {
    const register = baseRegister();
    (register.selection_policy as Record<string, unknown>).rule = 'latest_label';
    expect(() => run({ register })).toThrow(/only policy this rollover implements/);
  });
});

describe('baseline status vocabulary — never invented', () => {
  it('refuses when the register declares no retired-status vocabulary', () => {
    const register = baseRegister();
    delete (register.selection_policy as Record<string, unknown>).retired_statuses;
    expect(() => run({ register }))
      .toThrow(/declares no vocabulary for a retired baseline/);
  });

  it('refuses a status outside the declared vocabulary', () => {
    expect(() => run({ request: { retirementStatus: 'superseded' } }))
      .toThrow(/not one of the register's declared retired statuses/);
  });

  it('refuses a vocabulary that would break the exactly-one-accepted invariant', () => {
    const register = baseRegister();
    (register.selection_policy as Record<string, unknown>).retired_statuses =
      ['retired', 'accepted'];
    expect(() => retirementVocabulary(register)).toThrow(/would break the/);
  });

  it("adopts 'retired' in the REAL register, and only that", () => {
    // AFLDB-ISSUE-101's adjudicated lifecycle vocabulary, asserted against the tracked
    // file so it cannot drift or quietly grow.
    const register = JSON.parse(readFileSync(
      join(root, 'data', 'reference', 'fitzroy-accepted-baselines.json'), 'utf8'));
    expect(retirementVocabulary(register)).toEqual(['retired']);
    expect(retirementVocabulary(register)).not.toContain('accepted');
    // 'candidate' means "not yet accepted" and must never describe a baseline that WAS
    // accepted; it is excluded by being absent from the declared vocabulary.
    expect(retirementVocabulary(register)).not.toContain('candidate');
  });

  it('the real register holds one accepted baseline beside the two it retired', () => {
    // AFLDB-ISSUE-101 declared this vocabulary; AFLDB-ISSUE-112 was the first real
    // retirement to use it and the 2026 rollover (AFLDB-ISSUE-316 D-316-1) the second. The
    // shape asserted here is the shape the rollover produces: each outgoing baseline stays in
    // the file as retired, and exactly one stays accepted.
    const register = JSON.parse(readFileSync(
      join(root, 'data', 'reference', 'fitzroy-accepted-baselines.json'), 'utf8'));
    const baselines = register.baselines as Record<string, unknown>[];
    const accepted = selectAccepted(register);
    expect(baselines).toHaveLength(3);
    expect(baselines.map((b) => b.acceptance_status)).toEqual(['retired', 'retired', 'accepted']);
    expect(accepted.snapshot_label).toBe('c2-2026-final-core-v1');
    expect((accepted.measured as Record<string, unknown>).seasons_last).toBe(2026);
    expect((accepted.contract_binding as Record<string, Record<string, unknown>>)
      .required_range).toEqual({ first_season: 1897, last_season: 2026 });
    // AFLDB-ISSUE-108: the canonical LF hash, not the CRLF-checkout one.
    expect((accepted.acquisition as Record<string, unknown>).manifest_sha256)
      .toBe('02bbcf932ef71d411c5d5077ae85000ebdbc0896323cf3f57c0e9fa417cf9988');
    expect((accepted.raw_artefacts as Record<string, unknown>).artefact_set_sha256)
      .toBe('817d594e5c0529b6524c8b211a209b9ef25a500c5c463daad8e3bb7b1eee7b7e');

    // The 2026 rollover retired full-history-20260902 by its status alone: every binding is the predecessor's.
    const rolled = baselines.find((b) => b.snapshot_label === 'full-history-20260902')!;
    const before = selectAccepted(JSON.parse(predecessorText('data/reference/fitzroy-accepted-baselines.json')));
    expect({ ...rolled, acceptance_status: 'accepted' }).toEqual(before);
    expect(retirementVocabulary(register)).toContain(rolled.acceptance_status);

    // The earlier retired predecessor keeps its own bindings, untouched by either retirement.
    const outgoing = baselines.find((b) => b.snapshot_label === 'full-history-20260827')!;
    expect(outgoing.snapshot_label).toBe('full-history-20260827');
    expect(outgoing.superseded_by).toBe('full-history-20260902');
    expect((outgoing.acquisition as Record<string, unknown>).manifest_sha256)
      .toBe('a42c6d5faacbcb6f4ce77a93a01f282577797375d14c60ef17f09bff2ab21d09');
    expect((outgoing.raw_artefacts as Record<string, unknown>).artefact_set_sha256)
      .toBe('8e14ce6198685b9fec568ab3c680cab34783e8e202ab0c7e93f45773d96f4125');
    // 'retired' is declared vocabulary, so the retirement is a named decision.
    expect(retirementVocabulary(register)).toContain(outgoing.acceptance_status);
  });

  it('refuses a candidate-style status for a previously accepted baseline', () => {
    expect(() => run({ request: { retirementStatus: 'candidate' } }))
      .toThrow(/not one of the register's declared retired statuses/);
  });

  it('transitions the outgoing baseline to retired and keeps one accepted', () => {
    const register = jsonIn(run(), 'data/reference/fitzroy-accepted-baselines.json');
    const baselines = register.baselines as Record<string, unknown>[];
    expect(baselines.map((b) => b.acceptance_status)).toEqual(['retired', 'accepted']);
  });
});

describe('accepted_corrections are reviewed per acquisition, never inherited', () => {
  it('does not silently copy the outgoing baseline\'s corrections', () => {
    const next = (jsonIn(run(), 'data/reference/fitzroy-accepted-baselines.json')
      .baselines as Record<string, unknown>[])[1];
    expect(next.accepted_corrections).toEqual(reviewedCorrections());
    expect(next.accepted_corrections).not.toEqual(outgoingCorrections());
    // The outgoing entries are not merely different — they were never read.
    expect(JSON.stringify(next.accepted_corrections)).not.toContain('INHERITED-MARKER');
  });

  it('refuses when no reviewed corrections state is supplied', () => {
    expect(() => run({ acceptedCorrections: undefined }))
      .toThrow(/never inherited from the outgoing baseline/);
  });

  it('accepts an explicit no-corrections state', () => {
    const plan = run({ acceptedCorrections: emptyCorrections() });
    const next = (jsonIn(plan, 'data/reference/fitzroy-accepted-baselines.json')
      .baselines as Record<string, unknown>[])[1];
    expect(next.accepted_corrections).toEqual(emptyCorrections());
    expect(plan.notes.join(' ')).toMatch(/accepted_corrections were REVIEWED .* 0 entries/);
  });

  it('retains explicitly supplied corrections exactly', () => {
    const supplied = {
      $comment: ['bespoke'],
      source_normalisation: [
        { kind: 'source_club_normalisation', rule: 'Fitzroy 1996 -> Fitzroy',
          dataset_scope: 'results' },
      ],
      source_data: [{ kind: 'source_row_corrections', rule: 'one 2026 duplicate',
        rows_dropped: 1 }],
      import_transformation: [],
    };
    const next = (jsonIn(run({ acceptedCorrections: supplied }),
      'data/reference/fitzroy-accepted-baselines.json')
      .baselines as Record<string, unknown>[])[1];
    expect(next.accepted_corrections).toEqual(supplied);
  });

  it('refuses a category the established shape declares but the review omits', () => {
    expect(() => run({ acceptedCorrections: { source_normalisation: [] } }))
      .toThrow(/a missing category is an omission rather than a decision/);
  });

  it('refuses an unknown category', () => {
    expect(() => run({
      acceptedCorrections: { ...emptyCorrections(), invented_category: [] },
    })).toThrow(/established\s+shape is/);
  });

  it('refuses an entry that states no kind or no rule', () => {
    expect(() => run({
      acceptedCorrections: { ...emptyCorrections(), source_data: [{ kind: 'x' }] },
    })).toThrow(/source_data\[0\]\.rule/);
    expect(() => run({
      acceptedCorrections: { ...emptyCorrections(), source_data: [{ rule: 'y' }] },
    })).toThrow(/source_data\[0\]\.kind/);
  });

  it('refuses a category that is not an array', () => {
    expect(() => run({
      acceptedCorrections: { ...emptyCorrections(), source_data: 'none' },
    })).toThrow(/source_data is not a JSON array/);
  });
});

describe('the candidate acquisition is evidence, and is checked', () => {
  it('refuses a candidate that does not reach the completing season', () => {
    expect(() => run({ coreManifest: coreManifest(2025, NEW_LABEL) }))
      .toThrow(/must cover 1897-2026/);
  });

  it('refuses a candidate reusing the accepted label — snapshots are immutable', () => {
    expect(() => run({ coreManifest: coreManifest(COMPLETING, RETIRED_LABEL) }))
      .toThrow(/Snapshots are immutable/);
  });

  it('refuses a candidate whose datasets are not the contract\'s', () => {
    const manifest = coreManifest(COMPLETING, NEW_LABEL);
    manifest.datasets_requested = ['player_stats', 'results'];
    expect(() => run({ coreManifest: manifest })).toThrow(/required_datasets/);
  });

  it('refuses a candidate acquired under a different fitzRoy version', () => {
    const manifest = coreManifest(COMPLETING, NEW_LABEL);
    manifest.fitzroy_version_pinned = '1.9.0';
    expect(() => run({ coreManifest: manifest })).toThrow(/but the contract pins/);
  });

  it('refuses validator evidence that describes a different span', () => {
    expect(() => run({ validatorOutput: gateOutput({ seasons: '1897-2025' }) }))
      .toThrow(/evidence does not describe the candidate/);
  });

  it('refuses a candidate that does not grow the match count', () => {
    expect(() => run({ validatorOutput: gateOutput({ matches: 16838 }) }))
      .toThrow(/cannot reduce or preserve the match count/);
  });
});

describe('the ladder witness is checked against the accepted span', () => {
  it('refuses a witness that stops at the old boundary', () => {
    expect(() => run({ ladderManifest: ladderManifest(2025, NEW_WITNESS) }))
      .toThrow(/must cover exactly the accepted completed span 1897-2026/);
  });

  it('refuses a witness reusing the accepted witness label', () => {
    expect(() => run({ ladderManifest: ladderManifest(COMPLETING, OLD_WITNESS) }))
      .toThrow(/currently accepted witness label/);
  });

  it('refuses a witness with a missing season artefact', () => {
    const manifest = ladderManifest(COMPLETING, NEW_WITNESS);
    manifest.files = (manifest.files as unknown[])
      .filter((f) => (f as Record<string, string>).filename !== 'ladder_1950.csv');
    expect(() => run({ ladderManifest: manifest })).toThrow(/129 seasons, but 1897-2026/);
  });

  it('refuses a reviewed coverage block that disagrees with the acquisition', () => {
    const coverage = reviewedCoverage();
    coverage.club_season_rows = ROWS_2026 + 1;
    expect(() => run({ ladderCoverage: coverage }))
      .toThrow(/declares club_season_rows/);
  });

  it('refuses reviewed min/max row counts the acquisition does not support', () => {
    const coverage = reviewedCoverage();
    coverage.min_rows_season = { season: 1916, rows: 6 };
    expect(() => run({ ladderCoverage: coverage }))
      .toThrow(/min\/max season row counts/);
  });
});

describe('stage-9 club_seasons expectation stays explicit reviewed evidence', () => {
  it('refuses an operator number that disagrees with the witness', () => {
    expect(() => run({ clubSeasonsExpectedRows: ROWS_2026 + 5 }))
      .toThrow(/disagrees with the ladder witness/);
  });

  it('refuses a witness that does not grow the club-season population', () => {
    const contract = baseContract();
    const ladder = (contract.datasets as Record<string, Record<string, Record<string, unknown>>>)
      .ladder;
    ladder.coverage.club_season_rows = ROWS_2026;
    ladder.accepted_witness.rows = ROWS_2026;
    expect(() => run({
      contract,
      rebuildSource: REBUILD_STUB.replace(`${ROWS_2025}`, `${ROWS_2026}`),
    })).toThrow(/not more than the current/);
  });

  it('edits the constant only through an unambiguous anchor', () => {
    expect(planClubSeasonsConstantEdit(REBUILD_STUB, ROWS_2025, ROWS_2026))
      .toContain(`rows: ${ROWS_2026},`);
    expect(() => planClubSeasonsConstantEdit('no constant here', 1, 2))
      .toThrow(/exactly one CLUB_SEASONS_EXPECTED/);
    expect(() => planClubSeasonsConstantEdit(`${REBUILD_STUB}\n${REBUILD_STUB}`, 1, 2))
      .toThrow(/exactly one CLUB_SEASONS_EXPECTED/);
    expect(() => planClubSeasonsConstantEdit(REBUILD_STUB, 999, 1000))
      .toThrow(/but the current state was read as 999/);
  });

  it('locates the constant in the REAL runner', () => {
    const runner = readFileSync(join(root, 'tools', 'db', 'rebuild-test.ts'), 'utf8');
    expect(readClubSeasonsExpectedRows(runner)).toBe(1622);
  });
});

describe('stat availability cannot be fabricated', () => {
  it('requires a reviewed successor document, and accepts a coherent one', () => {
    const plan = run();
    const stat = jsonIn(plan, 'data/reference/stat-availability.json');
    expect(stat).toEqual(reviewedStatAvailability());
  });

  it('refuses recorded coverage for a season later than the one completing', () => {
    const reviewed = reviewedStatAvailability();
    (reviewed.coverage_ranges as Record<string, unknown>[])[1] =
      { stat_key: 'goals', coverage: 'complete', first_season: 2027, last_season: 2027 };
    expect(() => run({ reviewedStat: reviewed }))
      .toThrow(/cannot already have recorded data|will not fabricate availability/);
  });

  it('refuses a range dragged mechanically past the completing season', () => {
    const reviewed = {
      status: 'READY',
      coverage_ranges: [
        { stat_key: 'goals', coverage: 'complete', first_season: 1897, last_season: 2027 },
        { stat_key: 'brownlow_round_votes', coverage: 'complete', first_season: 1924,
          last_season: 2026 },
      ],
    };
    expect(() => run({ reviewedStat: reviewed })).toThrow(/will not fabricate availability/);
  });

  it('refuses a document that retracts recorded history', () => {
    const reviewed = {
      status: 'READY',
      coverage_ranges: [
        { stat_key: 'goals', coverage: 'complete', first_season: 1897, last_season: 2019 },
        { stat_key: 'goals', coverage: 'pending', first_season: 2020, last_season: 2027 },
        { stat_key: 'brownlow_round_votes', coverage: 'complete', first_season: 1924,
          last_season: 2026 },
      ],
    };
    expect(() => run({ reviewedStat: reviewed })).toThrow(/retracts recorded coverage/);
  });

  it('refuses coverage outside the successor season range', () => {
    const reviewed = reviewedStatAvailability();
    (reviewed.coverage_ranges as Record<string, unknown>[]).push(
      { stat_key: 'goals', coverage: 'pending', first_season: 2028, last_season: 2028 });
    expect(() => run({ reviewedStat: reviewed })).toThrow(/outside the successor season range/);
  });

  it('refuses a duplicated cell and an unknown coverage class', () => {
    const dup = reviewedStatAvailability();
    (dup.coverage_ranges as Record<string, unknown>[]).push(
      { stat_key: 'goals', coverage: 'pending', first_season: 2027, last_season: 2027 });
    expect(() => run({ reviewedStat: dup })).toThrow(/covers goals:2027 twice/);

    const bad = reviewedStatAvailability();
    (bad.coverage_ranges as Record<string, unknown>[])[0] =
      { stat_key: 'goals', coverage: 'probably', first_season: 1897, last_season: 2026 };
    expect(() => run({ reviewedStat: bad })).toThrow(/which is not one of/);
  });

  it('refuses a document the loader would ignore', () => {
    const reviewed = reviewedStatAvailability();
    reviewed.status = 'DRAFT';
    expect(() => run({ reviewedStat: reviewed })).toThrow(/not status READY/);
  });

  it('reports, without refusing, a stat key that says nothing about the new season', () => {
    const reviewed = reviewedStatAvailability();
    reviewed.coverage_ranges =
      (reviewed.coverage_ranges as Record<string, unknown>[]).filter(
        (r) => !(r.stat_key === 'goals' && r.first_season === 2027));
    const plan = run({ reviewedStat: reviewed });
    expect(plan.notes.join(' ')).toMatch(/declare no coverage for 2027 \(goals\)/);
  });
});

describe('the successor is held to the same rules as the predecessor', () => {
  it('validates the computed successor with the same coherence gate', () => {
    const plan = run();
    // Feeding the plan's own output back through assertCoherent must pass.
    expect(() => assertCoherent({
      register: jsonIn(plan, 'data/reference/fitzroy-accepted-baselines.json'),
      seasons: jsonIn(plan, 'data/reference/seasons.json'),
      contract: jsonIn(plan, 'tools/rebuild/fitzroy/fitzroy-contract.json'),
      statAvailability: jsonIn(plan, 'data/reference/stat-availability.json'),
      clubSeasonsExpectedRows: ROWS_2026,
    }, 'successor')).not.toThrow();
  });
});

describe('write strategy', () => {
  /**
   * Option C's obligation, discharged: for the three documents the planner
   * rewrites wholesale, prove that the ONLY semantic differences are the
   * intended mutations. Formatting is allowed to change; content is not.
   */
  function semanticPaths(doc: unknown, prefix = ''): Map<string, string> {
    const out = new Map<string, string>();
    if (doc === null || typeof doc !== 'object') {
      out.set(prefix, JSON.stringify(doc));
      return out;
    }
    const entries = Array.isArray(doc)
      ? doc.map((v, i) => [String(i), v] as const)
      : Object.entries(doc);
    if (entries.length === 0) out.set(prefix, Array.isArray(doc) ? '[]' : '{}');
    for (const [key, value] of entries) {
      for (const [k, v] of semanticPaths(value, prefix ? `${prefix}.${key}` : key)) {
        out.set(k, v);
      }
    }
    return out;
  }

  function changedPaths(before: unknown, after: unknown): string[] {
    const a = semanticPaths(before);
    const b = semanticPaths(after);
    const keys = new Set([...a.keys(), ...b.keys()]);
    return [...keys].filter((k) => a.get(k) !== b.get(k)).sort();
  }

  const plan = run();

  it('changes only the intended paths in seasons.json', () => {
    expect(changedPaths(baseSeasons(), jsonIn(plan, 'data/reference/seasons.json')))
      .toEqual([
        'in_progress_seasons.0',
        'last_season',
        'season_notes.2026',
        'season_notes.2027',
      ]);
  });

  it('changes only the intended paths in the fitzRoy contract', () => {
    const changed = changedPaths(
      baseContract(), jsonIn(plan, 'tools/rebuild/fitzroy/fitzroy-contract.json'));
    expect(changed).toEqual([
      'datasets.ladder.accepted_witness.acquired_on',
      'datasets.ladder.accepted_witness.files',
      'datasets.ladder.accepted_witness.manifest',
      'datasets.ladder.accepted_witness.manifest_sha256',
      'datasets.ladder.accepted_witness.rows',
      'datasets.ladder.accepted_witness.snapshot_label',
      'datasets.ladder.accepted_witness.validator',
      'datasets.ladder.coverage.$comment',
      'datasets.ladder.coverage.club_season_rows',
      'datasets.ladder.coverage.last_season',
      'datasets.ladder.coverage.max_rows_season.seasons',
      'datasets.ladder.coverage.seasons_returned',
      'full_history.current_season_excluded.seasons.0',
      'full_history.season_range.last_season',
      'full_history.season_range.last_season_rule',
      'full_history.season_range.resolved_on',
    ]);
    // Nothing outside full_history and datasets.ladder moved.
    expect(changed.every((p) =>
      p.startsWith('full_history.') || p.startsWith('datasets.ladder.'))).toBe(true);
  });

  it('changes only the retired status and the appended baseline in the register', () => {
    const changed = changedPaths(
      baseRegister(), jsonIn(plan, 'data/reference/fitzroy-accepted-baselines.json'));
    const outsideNewEntry = changed.filter((p) => !p.startsWith('baselines.1'));
    expect(outsideNewEntry).toEqual(['baselines.0.acceptance_status']);
  });

  it('writes the reviewed stat-availability bytes verbatim', () => {
    const text = `{\n  "status": "READY",\n  "coverage_ranges": [\n`
      + `    { "stat_key": "goals", "coverage": "complete", "first_season": 1897,`
      + ` "last_season": 2026 },\n`
      + `    { "stat_key": "goals", "coverage": "pending", "first_season": 2027,`
      + ` "last_season": 2027 },\n`
      + `    { "stat_key": "brownlow_round_votes", "coverage": "complete",`
      + ` "first_season": 1924, "last_season": 2026 },\n`
      + `    { "stat_key": "brownlow_round_votes", "coverage": "pending",`
      + ` "first_season": 2027, "last_season": 2027 }\n  ]\n}\n`;
    const withText = run({
      reviewedStat: JSON.parse(text) as Record<string, unknown>,
      reviewedStatText: text,
    });
    // Byte-identical to what was reviewed — the hand alignment survives.
    expect(fileIn(withText, 'data/reference/stat-availability.json').content).toBe(text);
    expect(fileIn(withText, 'data/reference/stat-availability.json').reformatted)
      .toBe(false);
  });

  it('refuses reviewed bytes that are not the document it validated', () => {
    expect(() => run({ reviewedStatText: '{"status":"READY","coverage_ranges":[]}' }))
      .toThrow(/not the same document/);
  });

  it('preserves the source document line ending instead of converting the file', () => {
    expect(lineEndingOf('a\r\nb\r\n')).toBe('\r\n');
    expect(lineEndingOf('a\nb\n')).toBe('\n');

    const lfRun = run();
    // The default fixtures are LF, so build a CRLF-sourced run explicitly.
    const seasons = baseSeasons();
    const crlf = `${JSON.stringify(seasons, null, 2)}\n`.replace(/\n/g, '\r\n');
    const input = stageOneInput({ seasons });
    input.currentSources.seasons = crlf;
    const successor = planSuccessorContract(input);
    const planned = planSeasonRollover({
      ...input,
      evidence: {
        ...input.evidence,
        coreManifestSha256: 'd'.repeat(64),
        coreValidatorRun: validatorRun(),
        coreValidatorOverrides: [
          { flag: '--contract', path: TMP_CONTRACT, bytes: successor.contractContent },
          { flag: '--stat-availability', path: REVIEWED_STAT_PATH,
            bytes: input.evidence.statAvailabilityText },
        ],
      },
    });
    const written = fileIn(planned, 'data/reference/seasons.json').content;
    expect(written).toContain('\r\n');
    expect(written.match(/(?<!\r)\n/g)).toBeNull();
    // and the LF-sourced run stays LF
    expect(fileIn(lfRun, 'data/reference/seasons.json').content).not.toContain('\r\n');
  });

  it('reproduces the repository\'s machine-written reference JSON convention', () => {
    // tools/rebuild/draftguru/export_link_decisions.py writes this tracked file as
    // json.dumps(indent=2) + "\n". Serialising it the planner's way reproduces it
    // exactly, which is what makes 2-space + trailing newline the established
    // convention rather than an arbitrary choice.
    const path = join(root, 'data', 'reference', 'draftguru-link-decisions.json');
    const raw = readFileSync(path, 'utf8');
    const ending = lineEndingOf(raw);
    const body = `${JSON.stringify(JSON.parse(raw), null, 2)}\n`;
    expect(ending === '\n' ? body : body.replace(/\n/g, '\r\n')).toBe(raw);
  });
});

/*
 * AFLDB-ISSUE-101 §14. Making the gates runnable pre-apply meant editing two
 * VALIDATED Python scripts. These assertions pin the two properties that make
 * that safe: the defaults are unchanged, so every existing caller behaves
 * exactly as before; and the overrides are confined to paths that cannot reach
 * a database. They are read out of the real files, not restated here.
 */
describe('the validator path overrides are additive and fail closed', () => {
  const importer = readFileSync(
    join(root, 'tools', 'migration', 'import_fitzroy_core.py'), 'utf8');
  const witness = readFileSync(
    join(root, 'tools', 'rebuild', 'fitzroy', 'validate_ladder_witness.py'), 'utf8');

  it('leaves the importer defaulting to the tracked contract and availability doc', () => {
    expect(importer).toContain(
      'CONTRACT_PATH = REPO_ROOT / "tools" / "rebuild" / "fitzroy" / "fitzroy-contract.json"');
    expect(importer).toContain(
      'AVAILABILITY_JSON = REPO_ROOT / "data" / "reference" / "stat-availability.json"');
    expect(importer).toContain(
      'contract_path = Path(args.contract) if args.contract else CONTRACT_PATH');
    expect(importer).toContain('Path(args.stat_availability) if args.stat_availability');
    expect(importer).toContain('else AVAILABILITY_JSON');
    // Every helper the override flows through keeps a default, so no existing
    // caller — the rebuild orchestrator, tests/python, the settle path — changes.
    for (const signature of [
      'def validate_snapshot(snapshot_dir: Path, manifest_path: Path,',
      'contract_path: Path | None = None) -> list[SnapshotFile]:',
      'def load_row_corrections(contract_path: Path | None = None) -> list[dict]:',
      'def load_round_vote_seasons(availability_path: Path | None = None) -> set[int]:',
    ]) expect(importer).toContain(signature);
  });

  it('routes every contract read site, so the two halves cannot disagree', () => {
    // The §14 hazard: four read sites, and missing one would let the gate read a
    // different contract from the scan. None may read the module constant directly.
    // AFLDB-ISSUE-136 added a fifth, load_profile_continuity_rules(contract_path), routed
    // the same way — so the successor contract's continuity rules are what a rollover
    // validation applies.
    expect(importer).not.toMatch(/CONTRACT_PATH\.read_text/);
    expect(importer).not.toMatch(/AVAILABILITY_JSON\.read_text/);
    expect(witness).not.toMatch(/\bCONTRACT\.read_text/);
    expect((importer.match(/\(contract_path or CONTRACT_PATH\)\.read_text/g) ?? []).length)
      .toBe(3);
    expect(importer).toContain('load_profile_continuity_rules(contract_path)');
    expect(importer).toContain('contract = json.loads(contract_path.read_text');
    expect(importer).toContain('(json.loads(contract_path.read_text(encoding="utf-8"))');
  });

  it('confines the importer overrides to runs that cannot reach a database', () => {
    expect(importer).toContain(
      'is offline-validation only: pass --validate-only. A run that can ');
    expect(importer).toContain('reference documents OVERRIDDEN for this offline validation');
  });

  it('leaves the witness validator defaulting to the tracked contract and manifests', () => {
    expect(witness).toContain(
      'CONTRACT = ROOT / "tools" / "rebuild" / "fitzroy" / "fitzroy-contract.json"');
    expect(witness).toContain(
      'MANIFEST_DIR = ROOT / "docs" / "rebuild-manifests" / "afltables_fitzroy_core"');
    expect(witness).toContain('contract_path = Path(args.contract) if args.contract '
      + 'else CONTRACT');
    expect(witness).toContain('manifest_dir = Path(args.manifest_dir) if args.manifest_dir '
      + 'else MANIFEST_DIR');
    expect(witness).toContain('manifest_path = (manifest_dir or MANIFEST_DIR) '
      + '/ f"{label}.json"');
  });

  it('refuses to point the D7 database cross-check at a temporary state', () => {
    expect(witness).toContain('cannot be combined with --compare');
    expect(witness).toContain('adjudicates the tracked accepted witness, never a temporary');
  });

  it('does not change how the rebuild orchestrator invokes either validator', () => {
    const runner = readFileSync(join(root, 'tools', 'db', 'rebuild-test.ts'), 'utf8');
    expect(runner).not.toContain('--contract');
    expect(runner).not.toContain('--manifest-dir');
    expect(runner).not.toContain('--stat-availability');
    // and the rebuild still owns the one proof that needs the database
    expect(runner).toContain('--compare');
  });

  it('writes nothing tracked until every gate has been adjudicated', () => {
    const cli = readFileSync(join(root, 'tools', 'db', 'rollover-season.ts'), 'utf8');
    // One write site, and it is after the authority check and after the dry-run return.
    expect((cli.match(/applyStagedWrites\(repoIo, args\.season/g) ?? []).length).toBe(1);
    expect(cli.indexOf('assertPreApplyAuthority({'))
      .toBeLessThan(cli.indexOf('if (!apply) {'));
    expect(cli.indexOf('if (!apply) {'))
      .toBeLessThan(cli.indexOf('applyStagedWrites(repoIo, args.season, writeSet, binding)'));
    // The repository filesystem adapter is only handed to the pending check and the one staged
    // apply: nothing calls its mutators directly, and it holds the only rename site.
    expect(cli).not.toMatch(/repoIo\.(write|rename|remove)\(/);
    expect((cli.match(/renameSync\(/g) ?? []).length).toBe(1);
    // materialise() in the temporary directory, and the adapter's own write.
    expect((cli.match(/writeFileSync\(/g) ?? []).length).toBe(2);
    // The temporary successor state never lands inside the repository.
    expect(cli).toContain('mkdtempSync(join(tmpdir()');
    expect(cli).toContain("rmSync(temporary, { recursive: true, force: true })");
  });
});

describe('planning writes nothing', () => {
  it('leaves every real reference artefact byte-identical', () => {
    const paths = [
      'data/reference/fitzroy-accepted-baselines.json',
      'data/reference/seasons.json',
      'data/reference/stat-availability.json',
      'tools/rebuild/fitzroy/fitzroy-contract.json',
      'tools/db/rebuild-test.ts',
    ];
    const digest = () => paths.map((p) =>
      createHash('sha256').update(readFileSync(join(root, ...p.split('/')))).digest('hex'));

    const before = digest();
    run();                                    // a complete, successful planning run
    expect(() => run({ request: { season: 2030 } })).toThrow();   // and a refused one
    expect(digest()).toEqual(before);
  });

  it('confirms the real repository boundary is 2026 / 2027 since the 2026 rollover (D-316-1)', () => {
    const register = JSON.parse(readFileSync(
      join(root, 'data', 'reference', 'fitzroy-accepted-baselines.json'), 'utf8'));
    const seasons = JSON.parse(readFileSync(
      join(root, 'data', 'reference', 'seasons.json'), 'utf8'));
    expect((selectAccepted(register).measured as Record<string, unknown>).seasons_last)
      .toBe(2026);
    expect(seasons.last_season).toBe(2027);
    expect(seasons.in_progress_seasons).toEqual([2027]);
  });

  it('the explicit predecessor boundary was 2025 / 2026', () => {
    const register = JSON.parse(predecessorText('data/reference/fitzroy-accepted-baselines.json'));
    const seasons = JSON.parse(predecessorText('data/reference/seasons.json'));
    expect((selectAccepted(register).measured as Record<string, unknown>).seasons_last).toBe(2025);
    expect(seasons.last_season).toBe(2026);
    expect(seasons.in_progress_seasons).toEqual([2026]);
  });
});

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-316 C2 — the complete transition as ONE validated change set
// ---------------------------------------------------------------------------
//
// Synthetic documents only. No production 1,640 profile, no real predecessor/successor bytes,
// no proposal file: the real proposal carries `UNRESOLVED:` sentinels precisely so that
// none of this can be satisfied by it.

const AFL_API_PATH = 'tools/rebuild/afl_api/afl-api-contract.json';
const AFLTABLES_PATH = 'tools/rebuild/afltables/afltables-contract.json';
const BASE_PROPOSED = 'artifacts/rollover/fitzroy-contract.base.json';
const AFL_API_PROPOSED = 'artifacts/rollover/afl-api-contract.json';
const AFLTABLES_PROPOSED = 'artifacts/rollover/afltables-contract.json';
const NETWORK_SOURCE = serialiseJson({
  $comment: 'switch', status: 'active', last_season: COMPLETING, decision: null, changed_at: null,
});

const TRANSITION_INPUTS: Record<InputRole, { path: string; sha256: string }> = {
  core_manifest: { path: CORE_MANIFEST_PATH, sha256: sha256Hex('core manifest bytes') },
  ladder_manifest: { path: LADDER_MANIFEST_PATH, sha256: sha256Hex('ladder manifest bytes') },
  ladder_coverage: { path: 'artifacts/rollover/ladder-coverage.json', sha256: sha256Hex('coverage') },
  stat_availability: { path: REVIEWED_STAT_PATH, sha256: sha256Hex('stat availability') },
  accepted_corrections: { path: 'artifacts/rollover/accepted-corrections.json', sha256: sha256Hex('corrections') },
};

/** The contract the planner cannot compute: ladder expectation, height block, reason text. */
function proposedBaseContract(): Record<string, unknown> {
  const contract = baseContract();
  nested(contract, 'full_history').current_season_excluded = {
    seasons: [COMPLETING], reason: 'reviewed successor reason',
  };
  nested(nested(nested(contract, 'datasets'), 'ladder'), 'accepted_witness').$comment =
    'durability binding, restated for the successor';
  nested(nested(contract, 'datasets'), 'ladder').rebuild_expectation = {
    profile: 'synthetic-profile', expected_rows: ROWS_2026,
  };
  contract.player_details = { height_enrichment: { stage: 'heights', supplements: [] } };
  return contract;
}

const NEW_BASELINE_PATCHES = [{
  pointer: '/acquisition/$comment',
  old: ['carried acquisition comment'],
  new: ['reviewed successor acquisition comment'],
}];

type Scenario = {
  disk: Map<string, string>;
  proposed: Map<string, string>;
  changeSet: Record<string, unknown>;
};

function scenario(): Scenario {
  const disk = new Map<string, string>([
    [REGISTER_PATH, serialiseJson(baseRegister())],
    [SEASONS_PATH, serialiseJson(baseSeasons())],
    [CONTRACT_PATH, serialiseJson(baseContract())],
    [STAT_AVAILABILITY_PATH, serialiseJson(baseStatAvailability())],
    [REBUILD_PATH, REBUILD_STUB],
    ['data/reference/afltables-network.json', NETWORK_SOURCE],
    [AFL_API_PATH, serialiseJson({ measured: { players_with_afl_api_evidence: 1824 } })],
    [AFLTABLES_PATH, serialiseJson({ measured: { players_with_dob: 13255 } })],
  ]);
  const proposed = new Map<string, string>([
    [BASE_PROPOSED, serialiseJson(proposedBaseContract())],
    [AFL_API_PROPOSED, serialiseJson({ measured: { players_with_afl_api_evidence: 1916 } })],
    [AFLTABLES_PROPOSED, serialiseJson({ measured: { players_with_dob: 13347 } })],
  ]);
  const ref = (path: string, proposedPath: string) => ({
    path, old_sha256: sha256Hex(disk.get(path)!), proposed: proposedPath,
    proposed_sha256: sha256Hex(proposed.get(proposedPath)!),
  });
  return {
    disk, proposed,
    changeSet: {
      schema: TRANSITION_SCHEMA,
      season: COMPLETING,
      inputs: (Object.keys(TRANSITION_INPUTS) as InputRole[]).map((role) => ({
        role, path: TRANSITION_INPUTS[role].path, sha256: TRANSITION_INPUTS[role].sha256,
      })),
      base: ref(CONTRACT_PATH, BASE_PROPOSED),
      replace: [ref(AFL_API_PATH, AFL_API_PROPOSED), ref(AFLTABLES_PATH, AFLTABLES_PROPOSED)],
      register_patches: JSON.parse(JSON.stringify(NEW_BASELINE_PATCHES)),
      write_set: [...PLANNER_OWNED_WRITES, AFL_API_PATH, AFLTABLES_PATH],
    },
  };
}

const bufferOf = (m: Map<string, string>) => (path: string) =>
  m.has(path) ? Buffer.from(m.get(path)!) : null;

function prepare(s: Scenario, over: {
  inputs?: Partial<typeof TRANSITION_INPUTS>; season?: number; text?: string;
} = {}) {
  return prepareTransition({
    changeSet: parseTransitionChangeSet(over.text ?? JSON.stringify(s.changeSet)),
    season: over.season ?? COMPLETING,
    currentContract: JSON.parse(s.disk.get(CONTRACT_PATH)!),
    readRepo: bufferOf(s.disk),
    readProposed: bufferOf(s.proposed),
    inputs: { ...TRANSITION_INPUTS, ...over.inputs },
  });
}

/** The planner's complete output for a prepared transition, as the CLI assembles it. */
function planWith(prepared: ReturnType<typeof prepare>) {
  const plan = run({ transition: prepared.transition });
  const network = planAfltablesNetworkRetirement({
    completedSeason: COMPLETING, rolloverDate: DATE, decision: 'D-316-1',
    currentSource: NETWORK_SOURCE, currentSeasons: { in_progress_seasons: [COMPLETING] },
  });
  return { plan, planned: [network.file, ...plan.files] };
}

describe('transition change set — parsing is strict', () => {
  it('accepts a complete change set', () => {
    const parsed = parseTransitionChangeSet(JSON.stringify(scenario().changeSet));
    expect(parsed.replace).toHaveLength(2);
    expect(parsed.finalSha256).toBeNull();
  });

  it.each([
    ['an unknown top-level field', (c: Record<string, unknown>) => { c.extra = 1; }, /unknown field "extra"/],
    ['another schema', (c: Record<string, unknown>) => { c.schema = 'x/2'; }, /schema is "x\/2"/],
    ['a fractional season', (c: Record<string, unknown>) => { c.season = 2026.5; }, /season must be an integer/],
    ['a missing role', (c: Record<string, unknown>) => { (c.inputs as unknown[]).pop(); }, /each of/],
    ['a repeated role', (c: Record<string, unknown>) => {
      (c.inputs as unknown[]).push((c.inputs as unknown[])[0]);
    }, /each of/],
    ['a non-hex hash', (c: Record<string, unknown>) => {
      ((c.inputs as Record<string, unknown>[])[0]).sha256 = 'ABC';
    }, /lower-case SHA-256/],
    ['a backslash path', (c: Record<string, unknown>) => {
      (c.write_set as string[]).push('a\\b.json');
    }, /normalised repository-relative path/],
    ['a parent-escaping path', (c: Record<string, unknown>) => {
      (c.write_set as string[]).push('../x.json');
    }, /normalised repository-relative path/],
    ['an empty write_set', (c: Record<string, unknown>) => { c.write_set = []; }, /every file the apply writes/],
    ['a repeated write_set path', (c: Record<string, unknown>) => {
      (c.write_set as string[]).push((c.write_set as string[])[0]);
    }, /twice/],
    ['an unknown file-ref field', (c: Record<string, unknown>) => {
      (c.base as Record<string, unknown>).note = 'x';
    }, /unknown field "note"/],
  ])('refuses %s', (_label, mutate, message) => {
    const s = scenario();
    mutate(s.changeSet);
    expect(() => parseTransitionChangeSet(JSON.stringify(s.changeSet))).toThrow(RolloverRefused);
    expect(() => parseTransitionChangeSet(JSON.stringify(s.changeSet))).toThrow(message);
  });

  it('refuses text that is not JSON', () => {
    expect(() => parseTransitionChangeSet('{ nope')).toThrow(/not valid JSON/);
  });
});

describe('transition change set — a sentinel is never a value', () => {
  it('names the marker, the line and the reason', () => {
    expect(() => assertNoSentinel('{\n "a": "UNRESOLVED:OWNER-ROLLOVER-DATE"\n}', 'The file'))
      .toThrow(/line 2/);
    expect(() => assertNoSentinel('{\n "a": "UNRESOLVED:OWNER-ROLLOVER-DATE"\n}', 'The file'))
      .toThrow(/never read as authority or as a value/);
    expect(() => assertNoSentinel('{"a":"resolved"}', 'The file')).not.toThrow();
  });

  it('refuses a change set that carries one anywhere, before parsing it', () => {
    const s = scenario();
    (s.changeSet.register_patches as Record<string, unknown>[])[0].new = ['UNRESOLVED:OWNER-ROLLOVER-DATE'];
    expect(() => parseTransitionChangeSet(JSON.stringify(s.changeSet)))
      .toThrow(new RegExp(SENTINEL_MARKER));
  });

  it.each([
    ['the proposed base contract', BASE_PROPOSED],
    ['a proposed replacement', AFL_API_PROPOSED],
  ])('refuses %s carrying one, even with a correct hash', (_label, proposedPath) => {
    const s = scenario();
    const doc = JSON.parse(s.proposed.get(proposedPath)!);
    doc.profile = 'UNRESOLVED:PRODUCTION-LADDER-PROFILE-NAME';
    s.proposed.set(proposedPath, serialiseJson(doc));
    const refs = [s.changeSet.base, ...(s.changeSet.replace as unknown[])] as Record<string, string>[];
    const ref = refs.find((r) => r.proposed === proposedPath)!;
    ref.proposed_sha256 = sha256Hex(s.proposed.get(proposedPath)!);
    expect(() => prepare(s)).toThrow(/unresolved-proposal marker/);
  });

  it('refuses a planned output carrying one, so a sentinel can never be written', () => {
    const s = scenario();
    const prepared = prepare(s);
    const { planned } = planWith(prepared);
    const poisoned = planned.map((f) => f.path === SEASONS_PATH
      ? { ...f, content: f.content.replace('"2027"', '"UNRESOLVED:OWNER-ROLLOVER-DATE"') } : f);
    expect(() => assertTransitionWriteSet({ prepared, planned: poisoned, apply: false }))
      .toThrow(/The planned data\/reference\/seasons\.json still contains/);
  });
});

describe('transition change set — stale, substituted and partial inputs refuse', () => {
  it('accepts the reviewed set and reads, but never writes, the working tree', () => {
    const s = scenario();
    const before = new Map(s.disk);
    const prepared = prepare(s);
    expect(prepared.transition.contractBase).toEqual(proposedBaseContract());
    expect(prepared.replacements.map((f) => f.path)).toEqual([AFL_API_PATH, AFLTABLES_PATH]);
    expect(s.disk).toEqual(before);
  });

  it.each([
    ['the base contract', CONTRACT_PATH],
    ['a replaced contract', AFLTABLES_PATH],
  ])('refuses when %s moved since review (stale old hash)', (_label, path) => {
    const s = scenario();
    s.disk.set(path, `${s.disk.get(path)!} `);
    expect(() => prepare(s)).toThrow(/is stale — the change set was written against bytes with SHA-256/);
  });

  it('refuses a proposed file that is not the reviewed document', () => {
    const s = scenario();
    s.proposed.set(AFL_API_PROPOSED, serialiseJson({ measured: { players_with_afl_api_evidence: 9999 } }));
    expect(() => prepare(s)).toThrow(/is not the reviewed document/);
  });

  it('refuses a missing proposed file and a missing target', () => {
    const a = scenario();
    a.proposed.delete(BASE_PROPOSED);
    expect(() => prepare(a)).toThrow(/proposed file .* does not exist/);
    const b = scenario();
    b.disk.delete(AFL_API_PATH);
    expect(() => prepare(b)).toThrow(/does not exist in the working tree/);
  });

  it('refuses a no-op replacement and invalid proposed JSON', () => {
    const a = scenario();
    a.proposed.set(AFL_API_PROPOSED, a.disk.get(AFL_API_PATH)!);
    const ref = (a.changeSet.replace as Record<string, string>[])[0];
    ref.proposed_sha256 = ref.old_sha256;
    expect(() => prepare(a)).toThrow(/equal the current bytes/);
    const b = scenario();
    b.proposed.set(AFL_API_PROPOSED, '{ nope');
    (b.changeSet.replace as Record<string, string>[])[0].proposed_sha256 = sha256Hex('{ nope');
    expect(() => prepare(b)).toThrow(/is not valid JSON/);
  });

  it.each(Object.keys(TRANSITION_INPUTS) as InputRole[])(
    'refuses a substituted %s input (path or bytes differ from the one reviewed)',
    (role) => {
      const s = scenario();
      expect(() => prepare(s, { inputs: { [role]: { ...TRANSITION_INPUTS[role], sha256: sha256Hex('other') } } }))
        .toThrow(new RegExp(`Input ${role} is stale or substituted`));
      expect(() => prepare(s, { inputs: { [role]: { ...TRANSITION_INPUTS[role], path: 'elsewhere.json' } } }))
        .toThrow(/stale or substituted/);
    },
  );

  it('refuses a change set for another season', () => {
    expect(() => prepare(scenario(), { season: 2027 })).toThrow(/is for season 2026, but --season is 2027/);
  });

  it.each(PLANNER_OWNED_WRITES)('refuses to replace %s, which the planner writes itself', (path) => {
    const s = scenario();
    (s.changeSet.replace as Record<string, unknown>[]).push({
      path, old_sha256: sha256Hex('x'), proposed: BASE_PROPOSED, proposed_sha256: sha256Hex('y'),
    });
    expect(() => prepare(s)).toThrow(/which the rollover planner writes itself/);
  });

  it('refuses a replacement outside the closed list, a repeat, and a non-contract base', () => {
    const a = scenario();
    (a.changeSet.replace as Record<string, unknown>[])[0].path = 'package.json';
    expect(() => prepare(a)).toThrow(/not one of the replaceable contracts/);
    const b = scenario();
    (b.changeSet.replace as unknown[]).push((b.changeSet.replace as unknown[])[0]);
    expect(() => prepare(b)).toThrow(/names tools\/rebuild\/afl_api\/afl-api-contract\.json twice/);
    const c = scenario();
    (c.changeSet.base as Record<string, unknown>).path = AFL_API_PATH;
    expect(() => prepare(c)).toThrow(/base may only be tools\/rebuild\/fitzroy\/fitzroy-contract\.json/);
  });

  it.each([
    ['a planner file', (w: string[]) => w.filter((p) => p !== REGISTER_PATH), /Missing: data\/reference\/fitzroy-accepted-baselines\.json/],
    ['the AFL Tables switch', (w: string[]) => w.filter((p) => !p.endsWith('afltables-network.json')), /Missing: data\/reference\/afltables-network\.json/],
    ['a replaced contract', (w: string[]) => w.filter((p) => p !== AFLTABLES_PATH), /Missing: tools\/rebuild\/afltables\/afltables-contract\.json/],
    ['an unrelated extra', (w: string[]) => [...w, 'package.json'], /Not written by this transition: package\.json/],
  ])('refuses a write_set that is not the complete membership (%s)', (_label, change, message) => {
    const s = scenario();
    s.changeSet.write_set = change(s.changeSet.write_set as string[]);
    expect(() => prepare(s)).toThrow(RolloverRefused);
    expect(() => prepare(s)).toThrow(message);
  });
});

describe('transition change set — the base may not edit what the planner owns', () => {
  const edits: Array<[string, (c: Record<string, unknown>) => void]> = [
    ['/pinned_version', (c) => { c.pinned_version = '9.9.9'; }],
    ['/full_history/required_datasets', (c) => { nested(c, 'full_history').required_datasets = ['player_stats']; }],
    ['/full_history/season_range/resolved_on', (c) => {
      nested(nested(c, 'full_history'), 'season_range').resolved_on = '2026-11-03';
    }],
    ['/full_history/season_range/last_season', (c) => {
      nested(nested(c, 'full_history'), 'season_range').last_season = 2026;
    }],
    ['/full_history/current_season_excluded/seasons', (c) => {
      nested(nested(c, 'full_history'), 'current_season_excluded').seasons = [2027];
    }],
    ['/datasets/ladder/accepted_witness/rows', (c) => {
      nested(nested(nested(c, 'datasets'), 'ladder'), 'accepted_witness').rows = ROWS_2026;
    }],
    ['/datasets/ladder/coverage', (c) => {
      nested(nested(nested(c, 'datasets'), 'ladder'), 'coverage').club_season_rows = ROWS_2026;
    }],
  ];

  it.each(edits)('refuses a base that edits %s', (pointer, edit) => {
    const s = scenario();
    const doc = JSON.parse(s.proposed.get(BASE_PROPOSED)!);
    edit(doc);
    s.proposed.set(BASE_PROPOSED, serialiseJson(doc));
    (s.changeSet.base as Record<string, string>).proposed_sha256 = sha256Hex(s.proposed.get(BASE_PROPOSED)!);
    expect(() => prepare(s)).toThrow(new RegExp(`base edits ${pointer.replace(/\//g, '\\/')}`));
  });

  it('allows a reordered coverage block (not an edit) and unbound fields such as the witness comment', () => {
    const s = scenario();
    const doc = JSON.parse(s.proposed.get(BASE_PROPOSED)!);
    const coverage = nested(nested(nested(doc, 'datasets'), 'ladder'), 'coverage');
    nested(nested(doc, 'datasets'), 'ladder').coverage = Object.fromEntries(Object.entries(coverage).reverse());
    s.proposed.set(BASE_PROPOSED, serialiseJson(doc));
    (s.changeSet.base as Record<string, string>).proposed_sha256 = sha256Hex(s.proposed.get(BASE_PROPOSED)!);
    expect(() => prepare(s)).not.toThrow();
  });
});

describe('planner with a prepared transition — one change set, validated together', () => {
  it('derives the successor from the reviewed base and still applies every planner edit', () => {
    const { plan } = planWith(prepare(scenario()));
    const contract = jsonIn(plan, CONTRACT_PATH);
    const fh = nested(contract, 'full_history');
    // the edits only the base can carry
    expect(nested(nested(contract, 'datasets'), 'ladder').rebuild_expectation)
      .toEqual({ profile: 'synthetic-profile', expected_rows: ROWS_2026 });
    expect(nested(fh, 'current_season_excluded').reason).toBe('reviewed successor reason');
    expect(contract.player_details).toEqual({ height_enrichment: { stage: 'heights', supplements: [] } });
    // the edits only the planner makes
    expect(nested(fh, 'season_range').last_season).toBe(2026);
    expect(nested(fh, 'season_range').resolved_on).toBe(DATE);
    expect(nested(fh, 'current_season_excluded').seasons).toEqual([2027]);
    expect(nested(nested(nested(contract, 'datasets'), 'ladder'), 'accepted_witness').snapshot_label)
      .toBe(NEW_WITNESS);
    expect(nested(nested(nested(contract, 'datasets'), 'ladder'), 'coverage').club_season_rows)
      .toBe(ROWS_2026);
  });

  it('feeds the very same bytes to the gates it later writes (pre-apply authority passes)', () => {
    const { plan } = planWith(prepare(scenario()));
    expect(() => proveAuthority(plan)).not.toThrow();
    expect(plan.authority.successorContractContent).toBe(fileIn(plan, CONTRACT_PATH).content);
    expect(plan.authority.successorRegisterContent)
      .toContain('reviewed successor acquisition comment');
  });

  it('is exactly the unextended plan when no transition is supplied', () => {
    const plain = run();
    expect(run({ transition: {} }).files).toEqual(plain.files);
    expect(run({ transition: { registerPatches: [] } }).files).toEqual(plain.files);
  });

  it('leaves the predecessor coherent on disk at every step (nothing pre-edits the working tree)', () => {
    const s = scenario();
    const current = () => ({
      register: JSON.parse(s.disk.get(REGISTER_PATH)!), seasons: JSON.parse(s.disk.get(SEASONS_PATH)!),
      contract: JSON.parse(s.disk.get(CONTRACT_PATH)!), statAvailability: JSON.parse(s.disk.get(STAT_AVAILABILITY_PATH)!),
      clubSeasonsExpectedRows: readClubSeasonsExpectedRows(s.disk.get(REBUILD_PATH)!),
    });
    assertCoherent(current(), 'before');
    const prepared = prepare(s);
    assertCoherent(current(), 'after prepare');
    const { plan } = planWith(prepared);
    assertCoherent(current(), 'after planning');
    // the successor is held to the same rules
    assertCoherent({
      register: jsonIn(plan, REGISTER_PATH), seasons: jsonIn(plan, SEASONS_PATH),
      contract: jsonIn(plan, CONTRACT_PATH), statAvailability: jsonIn(plan, STAT_AVAILABILITY_PATH),
      clubSeasonsExpectedRows: readClubSeasonsExpectedRows(fileIn(plan, REBUILD_PATH).content),
    }, 'successor');
  });

  it('keeps the existing gates: a wrong date, status or expectation still refuses with a transition', () => {
    const prepared = prepare(scenario());
    const withT = (request: Partial<RolloverRequest>) => () => run({ transition: prepared.transition, request });
    expect(withT({ rolloverDate: 'UNRESOLVED:OWNER-ROLLOVER-DATE' })).toThrow(/explicit YYYY-MM-DD/);
    expect(withT({ retirementStatus: 'obsolete' })).toThrow(/not one of the register's declared retired statuses/);
    expect(withT({ expectedClubSeasonRows: ROWS_2026 + 1 })).toThrow(/disagrees with/);
    expect(() => run({ transition: prepared.transition, aflApiOwnershipCensuses: [] })).toThrow(/census/i);
  });
});

describe('register patches are comment prose only, against an explicit old value', () => {
  const patch = (over: Partial<{ pointer: string; old: unknown; new: unknown }> = {}) => ({
    ...NEW_BASELINE_PATCHES[0], ...over,
  });
  const planPatches = (patches: unknown[]) =>
    () => run({ transition: { registerPatches: patches as never } });

  it('applies a reviewed patch to the new entry only and keeps every older entry byte-equal', () => {
    const plan = run({ transition: { registerPatches: [patch()] } });
    const baselines = jsonIn(plan, REGISTER_PATH).baselines as Record<string, unknown>[];
    expect(nested(baselines[1], 'acquisition').$comment).toEqual(['reviewed successor acquisition comment']);
    expect(nested(baselines[0], 'acquisition').$comment).toEqual(['carried acquisition comment']);
  });

  it.each([
    ['a different expected old value', patch({ old: ['something else'] }), /expects a different current comment/],
    ['a value-bearing field', patch({ pointer: '/measured/matches', old: 17000, new: 1 }), /does not end in \/\$comment/],
    ['a pointer that does not resolve', patch({ pointer: '/nope/$comment' }), /does not resolve/],
    ['a number as the new comment', patch({ new: 5 }), /string or a non-empty array of strings/],
    ['an empty array as the new comment', patch({ new: [] }), /string or a non-empty array of strings/],
    ['identical text', patch({ new: ['carried acquisition comment'] }), /identical text/],
    ['a forbidden segment', patch({ pointer: '/__proto__/$comment' }), /forbidden segment/],
    ['a relative pointer', patch({ pointer: 'acquisition/$comment' }), /not a JSON pointer/],
  ])('refuses %s', (_label, bad, message) => {
    expect(planPatches([bad])).toThrow(RolloverRefused);
    expect(planPatches([bad])).toThrow(message);
  });

  it('refuses the same pointer twice', () => {
    expect(planPatches([patch(), patch({ new: ['another'] })])).toThrow(/given twice/);
  });

  it('does not mutate the entry it patches', () => {
    const entry = { acquisition: { $comment: ['a'] } };
    const copy = JSON.parse(JSON.stringify(entry));
    applyRegisterPatches(entry, [{ pointer: '/acquisition/$comment', old: ['a'], new: ['b'] }]);
    expect(entry).toEqual(copy);
  });
});

describe('the successor register preserves predecessor and older history', () => {
  const retired = RETIRED_LABEL;
  const before = () => {
    const r = baseRegister();
    const older = { ...(r.baselines as Record<string, unknown>[])[0], snapshot_label: 'older-baseline', acceptance_status: 'retired' };
    r.baselines = [older, ...(r.baselines as unknown[])];
    return r;
  };
  const advance = (r: Record<string, unknown>) => {
    const next = JSON.parse(JSON.stringify(r));
    next.baselines = (next.baselines as Record<string, unknown>[]).map((b) => b.snapshot_label === retired
      ? { ...b, acceptance_status: 'retired' } : b);
    next.baselines.push({ snapshot_label: NEW_LABEL, acceptance_status: 'accepted' });
    return next;
  };

  it('accepts retirement of the outgoing baseline plus one appended entry', () => {
    const r = before();
    expect(() => assertRegisterHistoryPreserved(r, advance(r), retired, 'retired')).not.toThrow();
  });

  it('is satisfied by every real planner run', () => {
    expect(() => run()).not.toThrow();
  });

  it.each([
    ['an older baseline edited', (n: Record<string, unknown>) => { (n.baselines as Record<string, unknown>[])[0].issue = 'X'; }, /changed history: baseline older-baseline/],
    ['the predecessor edited beyond its status', (n: Record<string, unknown>) => { (n.baselines as Record<string, unknown>[])[1].accepted_on = '2030-01-01'; }, /changed history: baseline full-history-20250101/],
    ['a baseline dropped', (n: Record<string, unknown>) => { (n.baselines as unknown[]).splice(0, 1); }, /carries 2 baselines, but exactly 3/],
    ['a second appended entry', (n: Record<string, unknown>) => { (n.baselines as unknown[]).push({ snapshot_label: 'x', acceptance_status: 'retired' }); }, /carries 4 baselines/],
    ['a top-level field changed', (n: Record<string, unknown>) => { (n.selection_policy as Record<string, unknown>).retired_statuses = ['retired', 'x']; }, /changes top-level field "selection_policy"/],
    ['the predecessor left accepted', (n: Record<string, unknown>) => { (n.baselines as Record<string, unknown>[])[1].acceptance_status = 'accepted'; }, /changed history|exactly one accepted/],
    ['the new entry not accepted', (n: Record<string, unknown>) => { ((n.baselines as Record<string, unknown>[])[2]).acceptance_status = 'candidate'; }, /exactly one accepted baseline/],
  ])('refuses %s', (_label, mutate, message) => {
    const r = before();
    const n = advance(r);
    mutate(n);
    expect(() => assertRegisterHistoryPreserved(r, n, retired, 'retired')).toThrow(message);
  });
});

describe('the write set is judged whole, ordered, and pinned before apply', () => {
  const prepared = () => prepare(scenario());

  it('puts the AFL Tables switch first, then replacements, then the planner files', () => {
    const p = prepared();
    const { planned } = planWith(p);
    const { files } = assertTransitionWriteSet({ prepared: p, planned, apply: false });
    expect(files.map((f) => f.path)).toEqual([
      'data/reference/afltables-network.json', AFL_API_PATH, AFLTABLES_PATH,
      REGISTER_PATH, SEASONS_PATH, CONTRACT_PATH, STAT_AVAILABILITY_PATH, REBUILD_PATH,
    ]);
  });

  it('a dry run needs no pins and reports every hash to pin', () => {
    const p = prepared();
    const { planned } = planWith(p);
    const { finalHashes, files } = assertTransitionWriteSet({ prepared: p, planned, apply: false });
    expect(Object.keys(finalHashes).sort()).toEqual([...p.changeSet.writeSet].sort());
    for (const f of files) expect(finalHashes[f.path]).toBe(sha256Hex(f.content));
  });

  it('apply without pins refuses; with matching pins for every file it passes', () => {
    const s = scenario();
    const p = prepare(s);
    const { planned } = planWith(p);
    expect(() => assertTransitionWriteSet({ prepared: p, planned, apply: true }))
      .toThrow(/--apply needs final_sha256/);
    const { finalHashes } = assertTransitionWriteSet({ prepared: p, planned, apply: false });
    s.changeSet.final_sha256 = finalHashes;
    const pinned = prepare(s);
    const result = assertTransitionWriteSet({ prepared: pinned, planned: planWith(pinned).planned, apply: true });
    expect(result.files).toHaveLength(8);
  });

  it.each([
    ['a pin for different bytes', (h: Record<string, string>) => { h[REGISTER_PATH] = sha256Hex('other'); }, /Different bytes: data\/reference\/fitzroy-accepted-baselines\.json/],
    ['a missing pin', (h: Record<string, string>) => { delete h[REBUILD_PATH]; }, /Unpinned: tools\/db\/rebuild-test\.ts/],
    ['a pin for a file that is not written', (h: Record<string, string>) => { h['package.json'] = sha256Hex('x'); }, /Pinned but not written: package\.json/],
  ])('refuses %s', (_label, mutate, message) => {
    const s = scenario();
    const p = prepare(s);
    const { planned } = planWith(p);
    const { finalHashes } = assertTransitionWriteSet({ prepared: p, planned, apply: false });
    const hashes = { ...finalHashes };
    mutate(hashes);
    s.changeSet.final_sha256 = hashes;
    const pinned = prepare(s);
    for (const apply of [false, true]) {
      expect(() => assertTransitionWriteSet({ prepared: pinned, planned: planWith(pinned).planned, apply }))
        .toThrow(message);
    }
  });

  it('refuses a planner that does not produce exactly the owned files', () => {
    const p = prepared();
    const { planned } = planWith(p);
    expect(() => assertTransitionWriteSet({ prepared: p, planned: planned.slice(1), apply: false }))
      .toThrow(/The planner produced/);
  });

  it('shows a concrete per-file diff, and register history is untouched in it', () => {
    const s = scenario();
    const p = prepare(s);
    const { planned } = planWith(p);
    const { files } = assertTransitionWriteSet({ prepared: p, planned, apply: false });
    const diffs = describeTransitionDiff(files, bufferOf(s.disk));
    const by = (path: string) => diffs.find((d) => d.path === path)!;

    expect(by(AFL_API_PATH).changes).toEqual([
      { where: '/measured/players_with_afl_api_evidence', kind: 'change', before: '1824', after: '1916' },
    ]);
    expect(by('data/reference/afltables-network.json').changes.map((c) => c.where).sort())
      .toEqual(['/changed_at', '/decision', '/status']);
    expect(by(CONTRACT_PATH).changes.some((c) => c.where === '/datasets/ladder/rebuild_expectation' && c.kind === 'add')).toBe(true);
    expect(by(REBUILD_PATH).changes).toEqual([
      { where: expect.stringMatching(/^line \d+$/), kind: 'remove', before: JSON.stringify(`  rows: ${ROWS_2025},`) },
      { where: expect.stringMatching(/^line \d+$/), kind: 'add', after: JSON.stringify(`  rows: ${ROWS_2026},`) },
    ]);
    // Older register history never appears in the diff: only the predecessor's status and the append.
    const where = by(REGISTER_PATH).changes.map((c) => c.where);
    expect(where).toContain('/baselines/0/acceptance_status');
    expect(where.every((w) => w === '/baselines/0/acceptance_status' || w.startsWith('/baselines/1'))).toBe(true);
    for (const d of diffs) {
      expect(d.oldSha256).toBe(sha256Hex(s.disk.get(d.path)!));
      expect(d.newSha256).not.toBe(d.oldSha256);
    }
    const text = formatTransitionDiff(diffs).join('\n');
    expect(text).toContain(`${by(AFL_API_PATH).oldSha256} (`);
    expect(text).toContain('/measured/players_with_afl_api_evidence');
  });
});

describe('the staged apply, its journal and recovery', () => {
  /** An in-memory filesystem with an optional fault on the Nth rename or on a staged write. */
  function memoryIo(initial: Map<string, string>, fault: { renameAt?: number; writeOf?: string } = {}) {
    const fs = new Map(initial);
    let renames = 0;
    const io: FileIo = {
      read: (p) => (fs.has(p) ? Buffer.from(fs.get(p)!) : null),
      write: (p, c) => {
        if (fault.writeOf !== undefined && p.startsWith(fault.writeOf)) throw new Error('disk full');
        fs.set(p, c);
      },
      rename: (a, b) => {
        renames += 1;
        if (fault.renameAt === renames) throw new Error('rename failed');
        fs.set(b, fs.get(a)!); fs.delete(a);
      },
      remove: (p) => { fs.delete(p); },
    };
    return { fs, io };
  }
  const files = (): Array<{ path: string; content: string; reformatted: boolean }> =>
    ['a.json', 'b.json', 'c.json'].map((path) => ({ path, content: `new ${path}`, reformatted: false }));
  const disk = () => new Map([['a.json', 'old a.json'], ['b.json', 'old b.json'], ['c.json', 'old c.json']]);

  it('a clean apply leaves new bytes, no journal and no staged file', () => {
    const { fs, io } = memoryIo(disk());
    applyStagedWrites(io, 2026, files());
    expect([...fs.entries()].sort()).toEqual([['a.json', 'new a.json'], ['b.json', 'new b.json'], ['c.json', 'new c.json']]);
    expect(pendingTransactionProblem(io)).toBeNull();
  });

  it('stages and reads back every file before the first rename, and journals before it', () => {
    const order: string[] = [];
    const { io } = memoryIo(disk());
    const traced: FileIo = {
      ...io,
      write: (p, c) => { order.push(`write ${p}`); io.write(p, c); },
      rename: (a, b) => { order.push(`rename ${b}`); io.rename(a, b); },
    };
    applyStagedWrites(traced, 2026, files());
    const firstRename = order.findIndex((o) => o.startsWith('rename'));
    expect(order.slice(0, firstRename).filter((o) => o.startsWith('write')).length).toBe(4);   // 3 files + journal
    expect(order[firstRename]).toBe(`rename ${TRANSACTION_JOURNAL_PATH}`);
    expect(order.slice(firstRename + 1)).toEqual(['rename a.json', 'rename b.json', 'rename c.json']);
  });

  it('an interrupted rename sequence leaves the journal, so the next invocation refuses with the per-file state', () => {
    const { fs, io } = memoryIo(disk(), { renameAt: 3 });   // journal=1, a=2, b fails
    expect(() => applyStagedWrites(io, 2026, files())).toThrow('rename failed');
    expect(fs.has(TRANSACTION_JOURNAL_PATH)).toBe(true);
    const problem = pendingTransactionProblem(io)!;
    expect(problem.join('\n')).toContain('did not finish');
    expect(problem).toContain('  new     a.json');
    expect(problem).toContain('  old     b.json');
    expect(problem.join('\n')).toContain('Files are mixed. Restore EVERY listed file to its old bytes');
    // every old byte is recoverable from the journal itself
    const journal = JSON.parse(fs.get(TRANSACTION_JOURNAL_PATH)!);
    expect(journal.schema).toBe(TRANSACTION_JOURNAL_SCHEMA);
    expect(Buffer.from(journal.entries[0].oldBase64, 'base64').toString()).toBe('old a.json');
  });

  it('a failure while staging removes what was staged and renames nothing', () => {
    const { fs, io } = memoryIo(disk(), { writeOf: 'c.json' });
    expect(() => applyStagedWrites(io, 2026, files())).toThrow('disk full');
    expect([...fs.keys()].sort()).toEqual(['a.json', 'b.json', 'c.json']);
    expect(fs.get('a.json')).toBe('old a.json');
    expect(pendingTransactionProblem(io)).toBeNull();
  });

  it('a failure writing the journal removes the staged files and leaves the tracked bytes alone', () => {
    const { fs, io } = memoryIo(disk(), { writeOf: TRANSACTION_JOURNAL_PATH });
    expect(() => applyStagedWrites(io, 2026, files())).toThrow('disk full');
    expect([...fs.entries()].sort()).toEqual([['a.json', 'old a.json'], ['b.json', 'old b.json'], ['c.json', 'old c.json']]);
  });

  it('leftover staged files alone are reported as untouched tracked files', () => {
    const { io } = memoryIo(new Map([[`${PLANNER_OWNED_WRITES[0]}.rollover-tmp`, 'x']]));
    expect(pendingTransactionProblem(io)!.join('\n')).toContain('tracked files are untouched');
  });

  it('classifies old / new / neither / absent and words the recovery for each overall state', () => {
    const journal = buildTransactionJournal(2026, files(), (p) => Buffer.from(disk().get(p)!));
    const sha = (m: Record<string, string | null>) => (p: string) => m[p] ?? null;
    const old = { 'a.json': sha256Hex('old a.json'), 'b.json': sha256Hex('old b.json'), 'c.json': sha256Hex('old c.json') };
    const next = { 'a.json': sha256Hex('new a.json'), 'b.json': sha256Hex('new b.json'), 'c.json': sha256Hex('new c.json') };
    expect(classifyTransaction(journal, sha({ ...old, 'a.json': next['a.json'], 'b.json': sha256Hex('weird'), 'c.json': null })))
      .toEqual([{ path: 'a.json', state: 'new' }, { path: 'b.json', state: 'neither' }, { path: 'c.json', state: 'absent' }]);
    const wording = (m: Record<string, string>) =>
      recoveryRequirements(journal, classifyTransaction(journal, sha(m))).join('\n');
    expect(wording(old)).toContain('Every file still holds the old bytes');
    expect(wording(next)).toContain('Every file already holds the reviewed new bytes');
    expect(wording({ ...old, 'a.json': next['a.json'] })).toContain('Files are mixed');
  });
});

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-316 C2 — the PROPOSED state is judged by the rebuild's own validators
// ---------------------------------------------------------------------------
//
// The base is the explicit predecessor state (the reviewed transition base bytes, whose manifests are
// tracked), so every manifest pin is proven against real bytes. Each
// case then changes one thing and leaves every hash internally consistent, which is exactly what a
// hash-only check cannot see. Nothing is written anywhere: the validators take the bytes by injection.

/* eslint-disable @typescript-eslint/no-explicit-any -- the cases mutate loosely typed JSON documents */
type StateDocs = {
  register: any; seasons: any; contract: any; aflApi: any; afltables: any; rebuild: string;
};
const repoText = (path: string) => readFileSync(join(root, path), 'utf8');
function stateDocs(text: (path: string) => string): StateDocs {
  return {
    register: JSON.parse(text(REGISTER_PATH)),
    seasons: JSON.parse(text(SEASONS_PATH)),
    contract: JSON.parse(text(CONTRACT_PATH)),
    aflApi: JSON.parse(text('tools/rebuild/afl_api/afl-api-contract.json')),
    afltables: JSON.parse(text('tools/rebuild/afltables/afltables-contract.json')),
    rebuild: text(REBUILD_PATH),
  };
}
/** The CURRENT tracked state; only tests that state a fact about the repository as it ships use it. */
const realStateDocs = (): StateDocs => stateDocs(repoText);
/** The EXPLICIT predecessor of the 2026 rollover (2026 in progress): every mechanics case starts here. */
const predecessorStateDocs = (): StateDocs => stateDocs(predecessorText);
const asProposed = (d: StateDocs): ProposedDocuments => ({
  register: JSON.stringify(d.register), seasons: JSON.stringify(d.seasons),
  contract: JSON.stringify(d.contract), aflApi: JSON.stringify(d.aflApi),
  afltables: JSON.stringify(d.afltables), rebuild: d.rebuild,
});
type Pairs = Parameters<typeof validateProposedRebuildState>[1];
const validateState = (d: StateDocs, pairs?: Pairs) => validateProposedRebuildState(asProposed(d), pairs);
const ladderOf = (d: StateDocs) => d.contract.datasets.ladder;
const acceptedOf = (d: StateDocs) =>
  d.register.baselines.find((b: any) => b.acceptance_status === 'accepted');

describe("proposed-state validation — the rebuild's own validators over the proposed bytes", () => {
  it('state A (explicit predecessor fixture): accepts the state and names what stays pending', () => {
    const verdict = validateState(predecessorStateDocs());
    expect(verdict.ladderProfile).toBe('predecessor-1897-2025');
    expect(verdict.expectedRows).toBe(1622);
    expect(verdict.finalChecks.length).toBeGreaterThan(80);
    expect(verdict.finalChecks.map((c) => c.key)).toEqual(expect.arrayContaining([
      'club_seasons_rows', 'players_with_height', 'players_with_dob_after_birth_dates', 'match_coaches',
      'players_with_afl_api_height_evidence', 'completed_scope_missing_or_in_progress',
    ]));
    expect(verdict.pendingDatabase.join(' ')).toMatch(/NOT executed/);
    expect(verdict.pendingDatabase.join(' ')).toMatch(/--compare/);
  });

  it('state C: accepts the real repository state, the adopted c2-2026-successor, and names what stays pending', () => {
    // Since the 2026 rollover (D-316-1) the tracked state is the successor's. Its witness manifest and the
    // predecessor rebuild bytes it replaced are supplied explicitly, as the validator requires for a successor.
    const real = realStateDocs();
    const verdict = validateProposedRebuildState({ ...asProposed(real),
      witnessManifest: repoText(ladderOf(real).accepted_witness.manifest), baseRebuild: predecessorText(REBUILD_PATH) });
    expect(verdict.acceptedLabel).toBe('c2-2026-final-core-v1');
    expect(verdict.ladderProfile).toBe('c2-2026-successor');
    expect(verdict.expectedRows).toBe(1640);
    expect(verdict.finalChecks.length).toBeGreaterThan(80);
    expect(verdict.finalChecks.map((c) => c.key)).toEqual(expect.arrayContaining([
      'club_seasons_rows', 'players_with_height', 'players_with_dob_after_birth_dates', 'match_coaches',
      'players_with_afl_api_height_evidence', 'completed_scope_missing_or_in_progress',
    ]));
    expect(verdict.pendingDatabase.join(' ')).toMatch(/NOT executed/);
    expect(verdict.pendingDatabase.join(' ')).toMatch(/--compare/);
  });

  it('judges the bytes it is given, not the working tree', () => {
    const d = predecessorStateDocs();
    const before = repoText(CONTRACT_PATH);
    ladderOf(d).rebuild_expectation.profile = 'edited-in-memory';
    expect(() => validateState(d)).toThrow(RolloverRefused);
    expect(repoText(CONTRACT_PATH)).toBe(before);
    expect(() => validateState(predecessorStateDocs())).not.toThrow();
  });

  it.each([
    ['the register', 'register'], ['the seasons reference', 'seasons'], ['the fitzRoy contract', 'contract'],
    ['the AFL API contract', 'aflApi'], ['the AFL Tables contract', 'afltables'],
  ] as const)('refuses malformed JSON in %s', (_label, key) => {
    const docs = asProposed(predecessorStateDocs());
    docs[key] = '{ not json';
    expect(() => validateProposedRebuildState(docs)).toThrow(/is not valid JSON/);
  });

  describe('the ladder selector', () => {
    it('refuses a profile name outside the closed reviewed table even when every hash is consistent', () => {
      const d = predecessorStateDocs();
      ladderOf(d).rebuild_expectation.profile = 'owner-chosen-profile';
      expect(() => validateState(d)).toThrow(/Unsupported ladder expectation/);
    });

    it('accepts that name only once a reviewed tuple lists it', () => {
      const d = predecessorStateDocs();
      const block = ladderOf(d).rebuild_expectation;
      block.profile = 'owner-chosen-profile';
      const pairs = {
        'owner-chosen-profile': {
          profile: 'owner-chosen-profile',
          core_snapshot_label: block.core_snapshot_label,
          core_manifest_sha256: block.core_manifest_sha256,
          core_artefact_set_sha256: block.core_artefact_set_sha256,
          witness_snapshot_label: block.witness_snapshot_label,
          witness_manifest_sha256: block.witness_manifest_sha256,
          first_season: 1897, last_season: 2025, expected_rows: block.expected_rows,
        },
      } as unknown as Pairs;
      expect(validateState(d, pairs).ladderProfile).toBe('owner-chosen-profile');
      // …and the tuple is a fingerprint, not a name: change one bound value and it refuses again.
      block.core_artefact_set_sha256 = 'f'.repeat(64);
      expect(() => validateState(d, pairs)).toThrow(/Unsupported ladder expectation/);
    });

    it('never treats an inherited object key as a reviewed profile', () => {
      for (const profile of ['constructor', '__proto__', 'toString']) {
        const d = predecessorStateDocs();
        ladderOf(d).rebuild_expectation.profile = profile;
        expect(() => validateState(d)).toThrow(/Unsupported ladder expectation/);
      }
    });

    it('refuses the rehearsal-only profile as an active profile, whatever it carries', () => {
      const d = predecessorStateDocs();
      ladderOf(d).rebuild_expectation.profile = 'c2-2026-rehearsal-only';
      expect(() => validateState(d)).toThrow(/can never be an active contract profile/);
    });

    it('refuses an absent or non-object expectation block', () => {
      for (const block of [undefined, null, [], 'predecessor-1897-2025']) {
        const d = predecessorStateDocs();
        if (block === undefined) delete ladderOf(d).rebuild_expectation;
        else ladderOf(d).rebuild_expectation = block;
        expect(() => validateState(d)).toThrow(/rebuild's own validators/);
      }
    });
  });

  describe('ladder, range and constant combinations', () => {
    it('refuses a row count the rebuild constant does not share', () => {
      const d = predecessorStateDocs();
      d.rebuild = planClubSeasonsConstantEdit(d.rebuild, 1622, 1640);
      expect(() => validateState(d)).toThrow(/expects 1640 club_seasons rows/);
    });

    it('refuses a row count the reviewed tuple does not carry', () => {
      const d = predecessorStateDocs();
      ladderOf(d).rebuild_expectation.expected_rows = 1640;
      d.rebuild = planClubSeasonsConstantEdit(d.rebuild, 1622, 1640);
      expect(() => validateState(d)).toThrow(/Unsupported ladder expectation/);
    });

    it('refuses an accepted range the ladder expectation does not cover', () => {
      const d = predecessorStateDocs();
      acceptedOf(d).measured.seasons_last = 2026;
      expect(() => validateState(d)).toThrow(/binding mismatch/);
    });

    it('refuses a witness fingerprint that does not match the proposed contract witness', () => {
      const d = predecessorStateDocs();
      ladderOf(d).accepted_witness.manifest_sha256 = '0'.repeat(64);
      expect(() => validateState(d)).toThrow(/binding mismatch/);
    });

    it('refuses an approved source gap the completed scope does not allow', () => {
      const d = predecessorStateDocs();
      d.contract.full_history.approved_source_gaps.seasons = [1916];
      expect(() => validateState(d)).toThrow(/binding mismatch/);
    });

    it('refuses zero or two accepted baselines', () => {
      for (const count of [0, 2]) {
        const d = predecessorStateDocs();
        const accepted = acceptedOf(d);
        d.register.baselines = Array.from({ length: count }, () => structuredClone(accepted));
        expect(() => validateState(d)).toThrow(/rebuild's own validators/);
      }
    });
  });

  describe('the height block', () => {
    const heights = (d: StateDocs) => d.contract.datasets.player_details.height_enrichment;

    it('refuses baseline_only bound to another baseline', () => {
      const d = predecessorStateDocs();
      Object.assign(heights(d), {
        stats_input_mode: 'baseline_only', supplements: [], baseline_snapshot_label: 'some-other-label',
      });
      expect(() => validateState(d)).toThrow(/baseline_only requires explicit supplements/);
    });

    it('refuses baseline_only that still lists a supplement', () => {
      const d = predecessorStateDocs();
      Object.assign(heights(d), {
        stats_input_mode: 'baseline_only', baseline_snapshot_label: acceptedOf(d).snapshot_label,
      });
      expect(heights(d).supplements.length).toBeGreaterThan(0);
      expect(() => validateState(d)).toThrow(/baseline_only requires explicit supplements/);
    });

    it('accepts baseline_only exactly when it names the selected baseline with an empty list', () => {
      const d = predecessorStateDocs();
      Object.assign(heights(d), {
        stats_input_mode: 'baseline_only', supplements: [], baseline_snapshot_label: acceptedOf(d).snapshot_label,
      });
      expect(() => validateState(d)).not.toThrow();
    });

    it('refuses an empty supplement list that does not declare baseline_only', () => {
      const d = predecessorStateDocs();
      heights(d).supplements = [];
      expect(() => validateState(d)).toThrow(/requires nonempty supplements/);
    });

    it('refuses an unknown stats_input_mode', () => {
      const d = predecessorStateDocs();
      heights(d).stats_input_mode = 'whatever';
      expect(() => validateState(d)).toThrow(/stats_input_mode must be/);
    });
  });

  describe('measured counts and pins in the contracts', () => {
    const parentOf = (doc: any, path: readonly string[]) => path.slice(0, -1).reduce((o, k) => o[k], doc);
    it.each([
      ['aflApi', ['roster', 'accepted_snapshot', 'measured', 'players_with_afl_api_evidence']],
      ['afltables', ['club_player_lists', 'accepted_snapshot', 'measured', 'players_with_dob']],
      ['afltables', ['coaches', 'accepted_snapshot', 'measured', 'match_coaches']],
      ['contract', ['datasets', 'player_details', 'height_enrichment', 'measured', 'players_with_height']],
    ] as const)('refuses a non-integer or missing %s count %j', (doc, path) => {
      for (const bad of ['1916', 1.5, null, undefined]) {
        const d = predecessorStateDocs();
        const parent = parentOf(d[doc], path);
        const key = path[path.length - 1];
        if (bad === undefined) delete parent[key];
        else parent[key] = bad;
        expect(() => validateState(d)).toThrow(/rebuild's own validators/);
      }
    });

    it.each([
      ['aflApi', ['roster', 'accepted_snapshot', 'manifest_sha256']],
      ['afltables', ['club_player_lists', 'accepted_snapshot', 'manifest_sha256_lf']],
      ['afltables', ['coaches', 'accepted_snapshot', 'manifest_sha256_lf']],
    ] as const)('refuses a %s pin that no longer matches the manifest it names %j', (doc, path) => {
      const d = predecessorStateDocs();
      parentOf(d[doc], path)[path[path.length - 1]] = '0'.repeat(64);
      expect(() => validateState(d)).toThrow(/hashes to/);
    });

    it('accepts changed counts that stay integers, because the count is a claim the database must later test', () => {
      const d = predecessorStateDocs();
      d.aflApi.roster.accepted_snapshot.measured.players_with_afl_api_evidence += 92;
      const verdict = validateState(d);
      expect(verdict.finalChecks.find((c) => c.key === 'players_with_afl_api_height_evidence')!.expected)
        .toBe(d.aflApi.roster.accepted_snapshot.measured.players_with_afl_api_evidence);
      expect(verdict.pendingDatabase[0]).toMatch(/claim until the isolated rebuild measures it/);
    });
  });
});

// ---------------------------------------------------------------------------
// Validation is bound to the exact proposed bytes
// ---------------------------------------------------------------------------

describe('a validation verdict is bound to the exact proposed bytes', () => {
  function validated(over: { drop?: string[] } = {}) {
    const s = scenario();
    const p = prepare(s);
    const { planned } = planWith(p);
    const { files: all } = assertTransitionWriteSet({ prepared: p, planned, apply: false });
    const files = all.filter((f) => !(over.drop ?? []).includes(f.path));
    const seen: Array<Record<string, string>> = [];
    const result = validateTransitionState({
      files, readRepo: bufferOf(s.disk), validate: (documents) => { seen.push({ ...documents }); return 'verdict'; },
    });
    return { s, files, seen, ...result };
  }

  it('hands the validator the proposed bytes for written documents and the current bytes for the rest', () => {
    const { s, files, seen, verdict, binding } = validated({ drop: [AFLTABLES_PATH] });
    expect(verdict).toBe('verdict');
    expect(seen).toHaveLength(1);
    const docs = seen[0];
    const written = (path: string) => files.find((f) => f.path === path)!.content;
    expect(docs.register).toBe(written(REGISTER_PATH));
    expect(docs.seasons).toBe(written(SEASONS_PATH));
    expect(docs.contract).toBe(written(CONTRACT_PATH));
    expect(docs.rebuild).toBe(written(REBUILD_PATH));
    expect(docs.aflApi).toBe(written(AFL_API_PATH));
    expect(docs.aflApi).not.toBe(s.disk.get(AFL_API_PATH));
    expect(docs.afltables).toBe(s.disk.get(AFLTABLES_PATH));
    expect(Object.keys(binding.readOnlySha256)).toEqual([AFLTABLES_PATH]);
    for (const f of files) {
      expect(binding.finalSha256[f.path]).toBe(sha256Hex(f.content));
      expect(binding.oldSha256[f.path]).toBe(sha256Hex(s.disk.get(f.path)!));
    }
  });

  it('propagates a refusal from the validator and returns no binding', () => {
    const s = scenario();
    const p = prepare(s);
    const { planned } = planWith(p);
    const { files } = assertTransitionWriteSet({ prepared: p, planned, apply: false });
    expect(() => validateTransitionState({
      files, readRepo: bufferOf(s.disk),
      validate: () => { throw new RolloverRefused('the ladder expectation is not reviewed'); },
    })).toThrow('the ladder expectation is not reviewed');
  });

  it('refuses when a validated document is missing from the working tree', () => {
    const s = scenario();
    const p = prepare(s);
    const { planned } = planWith(p);
    const { files } = assertTransitionWriteSet({ prepared: p, planned, apply: false });
    s.disk.delete(AFLTABLES_PATH);
    expect(() => validateTransitionState({
      files: files.filter((f) => f.path !== AFLTABLES_PATH), readRepo: bufferOf(s.disk), validate: () => 1,
    })).toThrow(/does not exist/);
  });

  it('holds for the state it validated, and refuses each kind of drift afterwards', () => {
    const { s, files, binding } = validated({ drop: [AFLTABLES_PATH] });
    expect(() => assertBindingHolds(binding, files, bufferOf(s.disk))).not.toThrow();

    const target = new Map(s.disk).set(REGISTER_PATH, `${s.disk.get(REGISTER_PATH)} `);
    expect(() => assertBindingHolds(binding, files, bufferOf(target))).toThrow(/changed after the proposed state was validated/);

    const gone = new Map(s.disk); gone.delete(SEASONS_PATH);
    expect(() => assertBindingHolds(binding, files, bufferOf(gone))).toThrow(/changed after the proposed state was validated/);

    const readOnly = new Map(s.disk).set(AFLTABLES_PATH, serialiseJson({ measured: { players_with_dob: 1 } }));
    expect(() => assertBindingHolds(binding, files, bufferOf(readOnly))).toThrow(/validated as part of the proposed state but changed/);

    const altered = files.map((f) => (f.path === CONTRACT_PATH ? { ...f, content: `${f.content} ` } : f));
    expect(() => assertBindingHolds(binding, altered, bufferOf(s.disk))).toThrow(/are not the bytes that were validated/);

    expect(() => assertBindingHolds(binding, files.slice(1), bufferOf(s.disk))).toThrow(/not the files the validation was bound to/);
    expect(() => assertBindingHolds(binding, [...files, { path: 'extra.json', content: '{}', reformatted: false }], bufferOf(s.disk)))
      .toThrow(/not the files the validation was bound to/);
  });
});

// ---------------------------------------------------------------------------
// The apply: bound, journaled, recoverable — and honest about what that is
// ---------------------------------------------------------------------------

describe('the bound apply and its failure modes', () => {
  function memoryFs(initial: Map<string, string>) {
    const fs = new Map(initial);
    const io: FileIo = {
      read: (p) => (fs.has(p) ? Buffer.from(fs.get(p)!) : null),
      write: (p, c) => { fs.set(p, c); },
      rename: (a, b) => { fs.set(b, fs.get(a)!); fs.delete(a); },
      remove: (p) => { fs.delete(p); },
    };
    return { fs, io };
  }
  const names = ['a.json', 'b.json', 'c.json'];
  const newFiles = () => names.map((path) => ({ path, content: `new ${path}`, reformatted: false }));
  const oldDisk = () => new Map(names.map((p) => [p, `old ${p}`] as const));
  const bindingFor = (files: ReturnType<typeof newFiles>, disk: Map<string, string>): ApplyBinding => ({
    finalSha256: Object.fromEntries(files.map((f) => [f.path, sha256Hex(f.content)])),
    oldSha256: Object.fromEntries(files.map((f) => [f.path, sha256Hex(disk.get(f.path)!)])),
    readOnlySha256: {},
  });

  it('applies when nothing moved since the verdict', () => {
    const { fs, io } = memoryFs(oldDisk());
    applyStagedWrites(io, 2026, newFiles(), bindingFor(newFiles(), oldDisk()));
    expect(names.map((n) => fs.get(n))).toEqual(names.map((n) => `new ${n}`));
    expect(pendingTransactionProblem(io)).toBeNull();
  });

  it('refuses before staging anything when a target changed after the verdict', () => {
    const { fs, io } = memoryFs(oldDisk());
    const binding = bindingFor(newFiles(), oldDisk());
    fs.set('b.json', 'edited by someone else');
    expect(() => applyStagedWrites(io, 2026, newFiles(), binding)).toThrow(/b\.json changed after the proposed state was validated/);
    expect([...fs.keys()].sort()).toEqual(names);
    expect(fs.get('b.json')).toBe('edited by someone else');
  });

  it('refuses, unstages and does not overwrite when a target is edited between staging and the journal', () => {
    const { fs, io } = memoryFs(oldDisk());
    const binding = bindingFor(newFiles(), oldDisk());
    const racing: FileIo = {
      ...io,
      write: (p, c) => { io.write(p, c); if (p === 'c.json.rollover-tmp') fs.set('a.json', 'edited mid-apply'); },
    };
    expect(() => applyStagedWrites(racing, 2026, newFiles(), binding)).toThrow(/a\.json changed after the proposed state was validated/);
    expect([...fs.keys()].sort()).toEqual(names);
    expect(fs.get('a.json')).toBe('edited mid-apply');
    expect(pendingTransactionProblem(io)).toBeNull();
  });

  it('refuses when the bytes about to be written are not the validated bytes', () => {
    const { fs, io } = memoryFs(oldDisk());
    const binding = bindingFor(newFiles(), oldDisk());
    const altered = newFiles(); altered[2].content = 'something else';
    expect(() => applyStagedWrites(io, 2026, altered, binding)).toThrow(/not the bytes that were validated/);
    expect([...fs.entries()].sort()).toEqual([...oldDisk().entries()].sort());
  });

  it('a cleanup failure never hides the failure that caused it', () => {
    const owned = PLANNER_OWNED_WRITES.slice(0, 3);
    const { io } = memoryFs(new Map(owned.map((p) => [p, `old ${p}`] as const)));
    const failing: FileIo = {
      ...io,
      write: (p, c) => { if (p.startsWith(owned[2])) throw new Error('disk full'); io.write(p, c); },
      remove: () => { throw new Error('cannot remove'); },
    };
    const files = owned.map((path) => ({ path, content: `new ${path}`, reformatted: false }));
    expect(() => applyStagedWrites(failing, 2026, files)).toThrow('disk full');
    // what the failed cleanup left behind is reported, not silently ignored
    expect(pendingTransactionProblem(io)!.join('\n')).toContain('Staged rollover files from an earlier run remain');
  });

  it('an interruption before any target rename leaves the journal, every file old, and the old bytes preserved', () => {
    const { fs, io } = memoryFs(oldDisk());
    let renames = 0;
    const crashing: FileIo = {
      ...io, rename: (a, b) => { renames += 1; if (renames === 2) throw new Error('killed'); io.rename(a, b); },
    };
    expect(() => applyStagedWrites(crashing, 2026, newFiles())).toThrow('killed');
    const problem = pendingTransactionProblem(io)!.join('\n');
    expect(problem).toContain('Every file still holds the old bytes');
    expect(fs.has(TRANSACTION_JOURNAL_PATH)).toBe(true);
    for (const n of names) expect(fs.get(n)).toBe(`old ${n}`);
  });

  it('the journal alone reconstructs every old file after a mixed interruption', () => {
    const { fs, io } = memoryFs(oldDisk());
    let renames = 0;
    const crashing: FileIo = {
      ...io, rename: (a, b) => { renames += 1; if (renames === 3) throw new Error('killed'); io.rename(a, b); },
    };
    expect(() => applyStagedWrites(crashing, 2026, newFiles())).toThrow('killed');
    const journal = parseTransactionJournal(fs.get(TRANSACTION_JOURNAL_PATH)!);
    expect(fs.get('a.json')).toBe('new a.json');
    for (const entry of journal.entries) {
      expect(Buffer.from(entry.oldBase64, 'base64').toString()).toBe(`old ${entry.path}`);
      expect(entry.oldSha256).toBe(sha256Hex(`old ${entry.path}`));
      expect(entry.newSha256).toBe(sha256Hex(`new ${entry.path}`));
    }
    // and while that state exists, no later invocation is allowed to proceed
    expect(pendingTransactionProblem(io)!.join('\n')).toContain('Files are mixed');
  });

  it('a post-write verification failure keeps the journal and reports the file as neither old nor new', () => {
    const { fs, io } = memoryFs(oldDisk());
    const corrupting: FileIo = {
      ...io, rename: (a, b) => { io.rename(a, b); if (b === 'b.json') fs.set('b.json', 'torn'); },
    };
    expect(() => applyStagedWrites(corrupting, 2026, newFiles())).toThrow(/Post-write verification failed for b\.json/);
    expect(fs.has(TRANSACTION_JOURNAL_PATH)).toBe(true);
    const problem = pendingTransactionProblem(io)!;
    expect(problem).toContain('  neither b.json');
    expect(problem.join('\n')).toContain('Files are mixed');
  });

  it('a failure removing the journal after a verified apply still blocks, and says every file holds the new bytes', () => {
    const { fs, io } = memoryFs(oldDisk());
    const stuck: FileIo = {
      ...io, remove: (p) => { if (p === TRANSACTION_JOURNAL_PATH) throw new Error('journal locked'); io.remove(p); },
    };
    expect(() => applyStagedWrites(stuck, 2026, newFiles())).toThrow('journal locked');
    expect(pendingTransactionProblem(io)!.join('\n')).toContain('Every file already holds the reviewed new bytes');
    expect(names.map((n) => fs.get(n))).toEqual(names.map((n) => `new ${n}`));
  });

  it('refuses a malformed journal with recovery steps, never a crash', () => {
    for (const entries of [[{}], [null], [{ path: 'a.json', oldSha256: 'x', newSha256: 'y', oldBase64: '' }]]) {
      const text = JSON.stringify({ schema: TRANSACTION_JOURNAL_SCHEMA, season: 2026, entries });
      expect(() => parseTransactionJournal(text)).toThrow(RolloverRefused);
      expect(() => parseTransactionJournal(text)).toThrow(/is malformed/);
      const { io } = memoryFs(new Map([[TRANSACTION_JOURNAL_PATH, text]]));
      expect(() => pendingTransactionProblem(io)).toThrow(RolloverRefused);
    }
  });

  it('keeps the interrupted state visible to Git: the journal and staged names are not ignored', () => {
    const ignore = repoText('.gitignore');
    expect(ignore).not.toMatch(/rollover-transaction|rollover-tmp/);
  });

  it('describes apply as journaled and recoverable, never as a transaction or atomic across files', () => {
    for (const path of ['src/lib/rollover/transition-change-set.ts', 'tools/db/rollover-season.ts']) {
      const text = repoText(path);
      expect(text).toMatch(/NOT a filesystem transaction|NOT a transaction/i);
      expect(text).not.toMatch(/atomic(ally)? (across|multi)/i);
    }
  });
});

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-316 C2 — the successor ladder tuple (mechanism A), synthetic configurations only
// ---------------------------------------------------------------------------
//
// Every value below is synthetic: the profile name, the labels, the fingerprints and the witness manifest
// exist only in this file. In states A and B (everything before a separately authorised activation) the shipped table
// is EMPTY, so nothing here activates a successor or accepts a row count. State C (table lists the bound tuple) is
// proved by the activation tests further down, never by a test that reads the shipped table. Each negative case changes one thing in an otherwise coherent successor transition.

const SYNTHETIC_SUCCESSOR = 'c2-2026-successor';
const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
/** The reviewed predecessor tuple, read from the explicit predecessor documents it is bound to. */
const PREDECESSOR_PAIR = (() => {
  const d = predecessorStateDocs();
  const b = acceptedOf(d);
  const w = ladderOf(d).accepted_witness;
  return {
    profile: 'predecessor-1897-2025', core_snapshot_label: b.snapshot_label,
    core_manifest_sha256: b.acquisition.manifest_sha256, core_artefact_set_sha256: b.raw_artefacts.artefact_set_sha256,
    witness_snapshot_label: w.snapshot_label, witness_manifest_sha256: w.manifest_sha256,
    first_season: 1897, last_season: 2025, expected_rows: 1622,
  };
})();

type SuccessorFixtureOptions = { claimedRows?: number; manifestRows?: number; last?: number };

function successorFixture(opts: SuccessorFixtureOptions = {}) {
  const last = opts.last ?? 2026;
  const claimedRows = opts.claimedRows ?? 1640;
  const manifestRows = opts.manifestRows ?? 1640;
  const seasonsCovered = last - 1897 + 1;
  const files = Array.from({ length: seasonsCovered }, (_, i) => ({
    dataset: 'ladder', filename: `ladder_${1897 + i}.csv`,
    row_count: Math.floor(manifestRows / seasonsCovered) + (i < manifestRows % seasonsCovered ? 1 : 0),
  }));
  const manifest = { snapshot_label: 'synthetic-ladder-successor', files };
  const witnessText = JSON.stringify(manifest, null, 2) + '\n';
  const tuple: SuccessorLadderTuple = {
    profile: SYNTHETIC_SUCCESSOR, supersedes: 'predecessor-1897-2025',
    core_snapshot_label: 'synthetic-core-successor',
    core_manifest_sha256: 'a1'.repeat(32), core_artefact_set_sha256: 'b2'.repeat(32),
    witness_snapshot_label: manifest.snapshot_label, witness_manifest_sha256: sha(witnessText),
    first_season: 1897, last_season: last, expected_rows: claimedRows,
  };

  const d = predecessorStateDocs();
  const predecessor = acceptedOf(d);
  const next = structuredClone(predecessor);
  predecessor.acceptance_status = 'retired';
  next.snapshot_label = tuple.core_snapshot_label;
  next.acceptance_status = 'accepted';
  next.acquisition.manifest_sha256 = tuple.core_manifest_sha256;
  next.raw_artefacts.artefact_set_sha256 = tuple.core_artefact_set_sha256;
  next.measured.seasons_last = last;
  next.contract_binding.required_range.last_season = last;
  d.register.baselines.push(next);

  d.contract.full_history.season_range.last_season = last;
  d.contract.full_history.current_season_excluded.seasons = [last + 1];
  const ladder = ladderOf(d);
  ladder.accepted_witness = {
    ...ladder.accepted_witness, snapshot_label: tuple.witness_snapshot_label,
    manifest: 'docs/rebuild-manifests/afltables_fitzroy_core/synthetic-ladder-successor.json',
    manifest_sha256: tuple.witness_manifest_sha256, files: seasonsCovered, rows: claimedRows,
  };
  ladder.coverage.last_season = last;
  ladder.rebuild_expectation = {
    profile: SYNTHETIC_SUCCESSOR, core_snapshot_label: tuple.core_snapshot_label,
    core_manifest_sha256: tuple.core_manifest_sha256, core_artefact_set_sha256: tuple.core_artefact_set_sha256,
    witness_snapshot_label: tuple.witness_snapshot_label, witness_manifest_sha256: tuple.witness_manifest_sha256,
    expected_rows: claimedRows, evidence_ref: 'synthetic successor evidence',
  };
  d.seasons.last_season = last + 1;
  d.seasons.in_progress_seasons = [last + 1];
  // A successor transition adds only the tuple: CLUB_SEASONS_EXPECTED keeps the predecessor's 1622.
  const base = d.rebuild;
  d.rebuild = planSuccessorTuplesEdit(base, tuple);
  return { d, tuple, witnessText, base };
}

type SuccessorFixture = ReturnType<typeof successorFixture>;
const judge = (
  f: SuccessorFixture,
  over: {
    witnessText?: string | null; baseRebuild?: string | null; successors?: Record<string, SuccessorLadderTuple>; pairs?: Pairs;
  } = {},
) => {
  const docs = asProposed(f.d);
  const witnessManifest = over.witnessText === null ? undefined : (over.witnessText ?? f.witnessText);
  const baseRebuild = over.baseRebuild === null ? undefined : (over.baseRebuild ?? f.base);
  return validateProposedRebuildState({ ...docs, witnessManifest, baseRebuild }, over.pairs, over.successors);
};

describe('successor ladder tuple — the pure module', () => {
  const tuple = () => successorFixture().tuple;

  it('shipped an EMPTY closed table in the predecessor: no successor was accepted before the owner-reviewed adoption', () => {
    expect(readSuccessorLadderTuplesJson(predecessorText(REBUILD_PATH))).toBe('{}');
  });

  it('state C: ships exactly the one separately activated tuple, c2-2026-successor (AFLDB-ISSUE-316 D-316-1), and nothing else', () => {
    expect(Object.keys(SUCCESSOR_LADDER_TUPLES)).toEqual(['c2-2026-successor']);
    expect(SUCCESSOR_LADDER_TUPLES['c2-2026-successor']).toEqual({
      profile: 'c2-2026-successor', supersedes: 'predecessor-1897-2025', core_snapshot_label: 'c2-2026-final-core-v1',
      core_manifest_sha256: '02bbcf932ef71d411c5d5077ae85000ebdbc0896323cf3f57c0e9fa417cf9988',
      core_artefact_set_sha256: '817d594e5c0529b6524c8b211a209b9ef25a500c5c463daad8e3bb7b1eee7b7e',
      witness_snapshot_label: 'c2-2026-final-ladder-v1',
      witness_manifest_sha256: '65c299072afb35f1b0ddce50c9c72728e03bcd1580d676ca63eaaafb86047c34',
      first_season: 1897, last_season: 2026, expected_rows: 1640,
    });
    expect(Object.isFrozen(SUCCESSOR_LADDER_TUPLES)).toBe(true);
    expect(readSuccessorLadderTuplesJson(repoText(REBUILD_PATH))).toBe(SUCCESSOR_LADDER_TUPLES_JSON);
    // The adoption edited that one literal and nothing else in the runner.
    expect(repoText(REBUILD_PATH).replace(SUCCESSOR_LADDER_TUPLES_JSON, '{}')).toBe(predecessorText(REBUILD_PATH));
  });

  it('appends exactly one tuple, keeps earlier entries byte-identical and round-trips', () => {
    const base = predecessorText(REBUILD_PATH);
    const once = planSuccessorTuplesEdit(base, tuple());
    const parsed = parseSuccessorLadderTuples(readSuccessorLadderTuplesJson(once));
    expect(Object.keys(parsed)).toEqual([SYNTHETIC_SUCCESSOR]);
    expect(parsed[SYNTHETIC_SUCCESSOR]).toEqual(tuple());
    expect(once.replace(readSuccessorLadderTuplesJson(once), '{}')).toBe(base);
    const second: SuccessorLadderTuple = { ...tuple(), profile: 'c2-2027-successor', supersedes: SYNTHETIC_SUCCESSOR };
    const twice = planSuccessorTuplesEdit(once, second);
    const both = parseSuccessorLadderTuples(readSuccessorLadderTuplesJson(twice));
    expect(Object.keys(both)).toEqual([SYNTHETIC_SUCCESSOR, 'c2-2027-successor']);
    expect(JSON.stringify(both[SYNTHETIC_SUCCESSOR])).toBe(JSON.stringify(tuple()));
  });

  it('refuses a duplicate, a missing literal and a second literal', () => {
    const once = planSuccessorTuplesEdit(predecessorText(REBUILD_PATH), tuple());
    expect(() => planSuccessorTuplesEdit(once, tuple())).toThrow(/already lists/);
    expect(() => planSuccessorTuplesEdit('const x = 1;', tuple())).toThrow(/exactly one SUCCESSOR_LADDER_TUPLES_JSON/);
    const doubled = `${predecessorText(REBUILD_PATH)}\nexport const SUCCESSOR_LADDER_TUPLES_JSON = '{}';\n`;
    expect(() => planSuccessorTuplesEdit(doubled, tuple())).toThrow(/exactly one SUCCESSOR_LADDER_TUPLES_JSON/);
    const broken = predecessorText(REBUILD_PATH).replace("SUCCESSOR_LADDER_TUPLES_JSON = '{}'", "SUCCESSOR_LADDER_TUPLES_JSON = '{nope'");
    expect(() => planSuccessorTuplesEdit(broken, tuple())).toThrow(/not valid JSON/);
  });

  it.each([
    ['a rehearsal name', (t: Record<string, unknown>) => { t.profile = 'c2-2026-rehearsal-only'; }, /names a rehearsal|must be the same/],
    ['a key that is not the profile', (t: Record<string, unknown>) => { t.profile = 'c2-2026-other'; }, /must be the same/],
    ['a rehearsal predecessor', (t: Record<string, unknown>) => { t.supersedes = 'c2-2026-rehearsal-only'; }, /different, non-rehearsal/],
    ['a self-superseding tuple', (t: Record<string, unknown>) => { t.supersedes = SYNTHETIC_SUCCESSOR; }, /different, non-rehearsal/],
    ['an unknown field', (t: Record<string, unknown>) => { t.note = 'x'; }, /unknown field "note"/],
    ['a missing field', (t: Record<string, unknown>) => { delete t.witness_manifest_sha256; }, /missing "witness_manifest_sha256"/],
    ['a non-hex fingerprint', (t: Record<string, unknown>) => { t.core_manifest_sha256 = 'ABC'; }, /lower-case SHA-256/],
    ['a fractional row count', (t: Record<string, unknown>) => { t.expected_rows = 1640.5; }, /positive integer/],
    ['an empty range', (t: Record<string, unknown>) => { t.last_season = 1800; }, /not a season year|empty/],
  ])('refuses %s', (_label, mutate, message) => {
    const t = structuredClone(tuple()) as unknown as Record<string, unknown>;
    mutate(t);
    expect(() => assertSuccessorLadderTuple(t, SYNTHETIC_SUCCESSOR)).toThrow(LadderSuccessorRefused);
    expect(() => assertSuccessorLadderTuple(t, SYNTHETIC_SUCCESSOR)).toThrow(message);
  });

  it('refuses a rehearsal-named tuple filed under its own name', () => {
    const t = { ...tuple(), profile: 'c2-2026-rehearsal-only' };
    expect(() => assertSuccessorLadderTuple(t, 'c2-2026-rehearsal-only')).toThrow(/names a rehearsal/);
  });

  it('derives the witness row total from the manifest alone and refuses every malformed shape', () => {
    const { witnessText } = successorFixture();
    expect(deriveLadderWitnessRows(witnessText, 1897, 2026, 'synthetic-ladder-successor')).toEqual({ files: 130, rows: 1640 });
    const m = () => JSON.parse(witnessText);
    const text = (x: unknown) => JSON.stringify(x);
    const dup = m(); dup.files[1].filename = 'ladder_1897.csv';
    const gap = m(); gap.files.pop();
    const outside = m(); outside.files[0].filename = 'ladder_1896.csv';
    const other = m(); other.files[0].dataset = 'results';
    const empty = m(); empty.files[0].row_count = 0;
    expect(() => deriveLadderWitnessRows(text(dup), 1897, 2026)).toThrow(/twice/);
    expect(() => deriveLadderWitnessRows(text(gap), 1897, 2026)).toThrow(/129 season files, not the 130/);
    expect(() => deriveLadderWitnessRows(text(outside), 1897, 2026)).toThrow(/outside 1897..2026/);
    expect(() => deriveLadderWitnessRows(text(other), 1897, 2026)).toThrow(/not a ladder_<season>.csv ladder file/);
    expect(() => deriveLadderWitnessRows(text(empty), 1897, 2026)).toThrow(/positive integer row_count/);
    expect(() => deriveLadderWitnessRows(witnessText, 1897, 2026, 'another-label')).toThrow(/labelled/);
    expect(() => deriveLadderWitnessRows('{ nope', 1897, 2026)).toThrow(/not valid JSON/);
  });

  it('accepts a change set carrying one reviewed tuple and refuses a malformed one', () => {
    const s = scenario();
    (s.changeSet as Record<string, unknown>).ladder_successor_tuple = structuredClone(tuple());
    expect(parseTransitionChangeSet(JSON.stringify(s.changeSet)).successorLadderTuple).toEqual(tuple());
    expect(parseTransitionChangeSet(JSON.stringify(scenario().changeSet)).successorLadderTuple).toBeNull();
    for (const bad of [{ ...tuple(), profile: 'c2-2026-rehearsal-only' }, { ...tuple(), extra: 1 }, 'x', []]) {
      const t = scenario();
      (t.changeSet as Record<string, unknown>).ladder_successor_tuple = bad;
      expect(() => parseTransitionChangeSet(JSON.stringify(t.changeSet))).toThrow(RolloverRefused);
    }
  });

  it('PROJECTS the tuple append but never writes the rebuild source for a successor (activation is separate)', () => {
    const stub = `${REBUILD_STUB}export const SUCCESSOR_LADDER_TUPLES_JSON = '{}';\n`;
    const plain = run({ rebuildSource: stub });
    expect(fileIn(plain, REBUILD_PATH).content).toContain("SUCCESSOR_LADDER_TUPLES_JSON = '{}'");
    expect(plain.activation).toBeUndefined();
    // This scenario's synthetic witness carries ROWS_2026; the tuple must carry the same count.
    const scenarioTuple = { ...tuple(), expected_rows: ROWS_2026 };
    const withTuple = run({ rebuildSource: stub, transition: { successorLadderTuple: scenarioTuple } });
    // The apply's files do not include rebuild-test.ts at all: the successor stays inactive.
    expect(withTuple.files.map((f) => f.path)).not.toContain(REBUILD_PATH);
    expect(withTuple.files.map((f) => f.path).sort()).toEqual([REGISTER_PATH, SEASONS_PATH, CONTRACT_PATH, STAT_AVAILABILITY_PATH].sort());
    // The projection is the reviewed one-line append to the unchanged current bytes, and nothing else.
    const activation = withTuple.activation!;
    expect(activation.path).toBe(REBUILD_PATH);
    expect(activation.inactiveContent).toBe(stub);
    expect(activation.activeContent).toBe(planSuccessorTuplesEdit(stub, scenarioTuple));
    expect(parseSuccessorLadderTuples(readSuccessorLadderTuplesJson(activation.activeContent))[SYNTHETIC_SUCCESSOR]).toEqual(scenarioTuple);
    // Stage 9 reads the successor's count from the tuple; the constant keeps the predecessor's either side.
    expect(readClubSeasonsExpectedRows(activation.activeContent)).toBe(ROWS_2025);
    expect(readClubSeasonsExpectedRows(fileIn(plain, REBUILD_PATH).content)).toBe(ROWS_2026);
    expect(withTuple.notes.join(' ')).toMatch(/successor activation NOT performed/);
    expect(() => run({ rebuildSource: stub, transition: { successorLadderTuple: { ...tuple(), expected_rows: ROWS_2026 + 1 } } }))
      .toThrow(/carries expected_rows .* but the ladder witness carries/);
    expect(() => run({ transition: { successorLadderTuple: scenarioTuple } })).toThrow(/exactly one SUCCESSOR_LADDER_TUPLES_JSON/);
    // A successor already in the table is active BEFORE the apply: refused.
    const active = planSuccessorTuplesEdit(stub, scenarioTuple);
    expect(() => run({ rebuildSource: active, transition: { successorLadderTuple: scenarioTuple } })).toThrow(/already lists/);
  });
});

describe("successor ladder tuple — a coherent synthetic transition is judged by the rebuild's own validators", () => {
  it('accepts the whole proposed state when the tuple comes from the proposed rebuild text', () => {
    const verdict = judge(successorFixture());
    expect(verdict.ladderProfile).toBe(SYNTHETIC_SUCCESSOR);
    expect(verdict.expectedRows).toBe(1640);
    expect(verdict.finalChecks.length).toBeGreaterThan(80);
    expect(verdict.pendingDatabase.join(' ')).toMatch(/NOT executed/);
  });

  it('accepts the same state with the table injected (state C), and refuses it under the empty shipped table (states A and B)', () => {
    const f = successorFixture();
    expect(judge(f, { successors: { [SYNTHETIC_SUCCESSOR]: f.tuple } }).ladderProfile).toBe(SYNTHETIC_SUCCESSOR);
    const unadopted = { ...f, d: { ...f.d, rebuild: f.base } };
    expect(() => judge(unadopted)).toThrow(/Unsupported ladder expectation/);
  });

  it('judges the bytes it is given: the working-tree rebuild-test.ts is never consulted for the tuple', () => {
    const f = successorFixture();
    const working = readSuccessorLadderTuplesJson(repoText(REBUILD_PATH));
    // The proposed bytes carry their own table; the working tree's (whatever it lists) is never read for it.
    expect(readSuccessorLadderTuplesJson(f.d.rebuild)).not.toBe(working);
    expect(judge(f).ladderProfile).toBe(SYNTHETIC_SUCCESSOR);
    expect(readSuccessorLadderTuplesJson(repoText(REBUILD_PATH))).toBe(working);
  });

  it('needs the proposed witness manifest and never reads the working tree instead', () => {
    expect(() => judge(successorFixture(), { witnessText: null })).toThrow(/needs the proposed witness manifest/);
  });

  describe('wrong fingerprints refuse even when every other value is consistent', () => {
    it.each([
      'core_manifest_sha256', 'core_artefact_set_sha256', 'witness_manifest_sha256',
      'core_snapshot_label', 'witness_snapshot_label',
    ])('the contract block disagrees with the tuple on %s', (field) => {
      const f = successorFixture();
      ladderOf(f.d).rebuild_expectation[field] = field.endsWith('label') ? 'another-label' : 'c3'.repeat(32);
      expect(() => judge(f)).toThrow(/Unsupported ladder expectation/);
    });

    it.each(['core_manifest_sha256', 'core_artefact_set_sha256', 'witness_manifest_sha256'])(
      'the register or contract disagrees with the tuple on %s', (field) => {
        const f = successorFixture();
        const entry = f.d.register.baselines.find((b: any) => b.acceptance_status === 'accepted');
        if (field === 'core_manifest_sha256') entry.acquisition.manifest_sha256 = 'c3'.repeat(32);
        if (field === 'core_artefact_set_sha256') entry.raw_artefacts.artefact_set_sha256 = 'c3'.repeat(32);
        if (field === 'witness_manifest_sha256') ladderOf(f.d).accepted_witness.manifest_sha256 = 'c3'.repeat(32);
        expect(() => judge(f)).toThrow(/binding mismatch/);
      });

    it('the witness manifest bytes are not the manifest the tuple pins', () => {
      const f = successorFixture();
      const altered = JSON.parse(f.witnessText);
      altered.files[0].row_count += 1;
      expect(() => judge(f, { witnessText: JSON.stringify(altered, null, 2) + '\n' })).toThrow(/not the manifest the tuple pins/);
    });
  });

  describe('wrong counts refuse', () => {
    it('a contract row count the tuple does not carry', () => {
      const f = successorFixture();
      ladderOf(f.d).rebuild_expectation.expected_rows = 1639;
      expect(() => judge(f)).toThrow(/Unsupported ladder expectation/);
    });

    it('a successor transition that rewrites the predecessor constant, to the successor count or any other', () => {
      for (const next of [1640, 1621]) {
        const f = successorFixture();
        f.d.rebuild = planClubSeasonsConstantEdit(f.d.rebuild, 1622, next);
        expect(() => judge(f)).toThrow(new RegExp(`expects ${next} club_seasons rows in CLUB_SEASONS_EXPECTED, but the base declares 1622`));
      }
    });

    it('a successor state judged without the base rebuild bytes it must leave the constant unchanged in', () => {
      expect(() => judge(successorFixture(), { baseRebuild: null })).toThrow(/base bytes were not supplied/);
    });

    it('a tuple, contract and constant that agree with each other but not with the witness manifest', () => {
      const f = successorFixture({ claimedRows: 1641, manifestRows: 1640 });
      expect(() => judge(f)).toThrow(/derives 1640 rows, not the tuple's 1641/);
    });

    it('a contract witness record that still describes the predecessor', () => {
      const f = successorFixture();
      Object.assign(ladderOf(f.d).accepted_witness, { files: 129, rows: 1622 });
      expect(() => judge(f)).toThrow(/accepted_witness records 129 files \/ 1622 rows, not 130 \/ 1640/);
    });

    it('a tuple that does not exceed its predecessor', () => {
      const f = successorFixture({ claimedRows: 1622, manifestRows: 1622 });
      expect(() => judge(f)).toThrow(/does not exceed the predecessor's 1622/);
    });
  });

  describe('a stale predecessor or an incomplete transition refuses', () => {
    const predecessorEntry = (f: SuccessorFixture) =>
      f.d.register.baselines.find((b: any) => b.snapshot_label === 'full-history-20260902');

    it('the predecessor is still accepted (two accepted entries)', () => {
      const f = successorFixture();
      predecessorEntry(f).acceptance_status = 'accepted';
      expect(() => judge(f)).toThrow(/baselines are marked accepted/);
    });

    it.each([
      ['removed', (f: SuccessorFixture) => { f.d.register.baselines = f.d.register.baselines.filter((b: any) => b.snapshot_label !== 'full-history-20260902'); }],
      ['not retired', (f: SuccessorFixture) => { predecessorEntry(f).acceptance_status = 'rehearsal_not_selected'; }],
      ['re-fingerprinted', (f: SuccessorFixture) => { predecessorEntry(f).acquisition.manifest_sha256 = 'c3'.repeat(32); }],
      ['re-set', (f: SuccessorFixture) => { predecessorEntry(f).raw_artefacts.artefact_set_sha256 = 'c3'.repeat(32); }],
    ])('the retired predecessor entry is %s', (_label, mutate) => {
      const f = successorFixture();
      mutate(f);
      expect(() => judge(f)).toThrow(/does not retain the predecessor/);
    });

    it.each([
      ['seasons.json last_season not advanced', (f: SuccessorFixture) => { f.d.seasons.last_season = 2026; }, /seasons.json must declare last_season 2027/],
      ['no season in progress', (f: SuccessorFixture) => { f.d.seasons.in_progress_seasons = []; }, /seasons.json must declare last_season 2027/],
      ['the completed season still in progress', (f: SuccessorFixture) => { f.d.seasons.in_progress_seasons = [2026]; }, /intersects excluded\/in-progress seasons: 2026/],
      ['two seasons in progress', (f: SuccessorFixture) => { f.d.seasons.in_progress_seasons = [2027, 2028]; }, /seasons.json must declare last_season 2027/],
      ['the contract exclusion still names the completed season', (f: SuccessorFixture) => { f.d.contract.full_history.current_season_excluded.seasons = [2026]; }, /intersects excluded\/in-progress seasons: 2026/],
      ['the contract exclusion is empty', (f: SuccessorFixture) => { f.d.contract.full_history.current_season_excluded.seasons = []; }, /current_season_excluded.seasons must be \[2027\]/],
      ['the contract range not advanced', (f: SuccessorFixture) => { f.d.contract.full_history.season_range.last_season = 2025; }, /binding mismatch/],
      ['the witness coverage not advanced', (f: SuccessorFixture) => { ladderOf(f.d).coverage.last_season = 2025; }, /binding mismatch/],
      ['the selected baseline range not advanced', (f: SuccessorFixture) => { acceptedOf(f.d).contract_binding.required_range.last_season = 2025; }, /binding mismatch/],
    ])('%s', (_label, mutate, message) => {
      const f = successorFixture();
      mutate(f);
      expect(() => judge(f)).toThrow(message);
    });
  });

  describe('unknown or crossed tuples refuse', () => {
    it('an unknown profile name even with consistent fingerprints', () => {
      const f = successorFixture();
      ladderOf(f.d).rebuild_expectation.profile = 'c2-2026-unreviewed';
      expect(() => judge(f)).toThrow(/Unsupported ladder expectation/);
    });

    it('a successor that supersedes a profile the reviewed table does not hold', () => {
      const f = successorFixture();
      const crossed = { ...f.tuple, supersedes: 'some-other-1897-2025' };
      expect(() => judge(f, { successors: { [SYNTHETIC_SUCCESSOR]: crossed } })).toThrow(/not a reviewed predecessor tuple/);
    });

    it.each([
      'core_manifest_sha256', 'core_artefact_set_sha256', 'witness_snapshot_label', 'witness_manifest_sha256',
    ] as const)('a successor that reuses the predecessor %s', (field) => {
      const f = successorFixture();
      const crossed = { ...f.tuple, [field]: PREDECESSOR_PAIR[field] };
      // every document agrees with the crossed tuple, so only the crossing itself can refuse
      const entry = f.d.register.baselines.find((b: any) => b.acceptance_status === 'accepted');
      if (field === 'core_manifest_sha256') entry.acquisition.manifest_sha256 = PREDECESSOR_PAIR[field];
      if (field === 'core_artefact_set_sha256') entry.raw_artefacts.artefact_set_sha256 = PREDECESSOR_PAIR[field];
      if (field === 'witness_snapshot_label') ladderOf(f.d).accepted_witness.snapshot_label = PREDECESSOR_PAIR[field];
      if (field === 'witness_manifest_sha256') ladderOf(f.d).accepted_witness.manifest_sha256 = PREDECESSOR_PAIR[field];
      ladderOf(f.d).rebuild_expectation[field] = PREDECESSOR_PAIR[field];
      expect(() => judge(f, { successors: { [SYNTHETIC_SUCCESSOR]: crossed } }))
        .toThrow(new RegExp(`reuses the predecessor's ${field}`));
    });

    it('a range that is not exactly one completed season past the predecessor', () => {
      const f = successorFixture({ last: 2027 });
      expect(() => judge(f)).toThrow(/does not extend the predecessor's 1897..2025 by exactly one completed season/);
    });

    it('the same name listed as both a reviewed pair and a successor tuple', () => {
      const f = successorFixture();
      const both = { 'predecessor-1897-2025': PREDECESSOR_PAIR, [SYNTHETIC_SUCCESSOR]: { ...PREDECESSOR_PAIR, profile: SYNTHETIC_SUCCESSOR } };
      expect(() => judge(f, { pairs: both as unknown as Pairs })).toThrow(/both a reviewed pair and a successor tuple/);
    });

    it('a rehearsal profile smuggled into an injected successor table', () => {
      const f = successorFixture();
      ladderOf(f.d).rebuild_expectation.profile = 'c2-2026-rehearsal-only';
      expect(() => judge(f, { successors: { 'c2-2026-rehearsal-only': { ...f.tuple, profile: 'c2-2026-rehearsal-only' } } })).toThrow();
    });
  });

  describe('the rehearsal restrictions and the other authorities are unchanged', () => {
    const resolveDirect = (f: SuccessorFixture, provenance?: { specPath: string; specSha256: string }, injected = true) => {
      const source = { label: f.tuple.core_snapshot_label, accepted: true, fullHistory: true, acknowledgedPartial: false, selection: 'accepted-baseline' as const };
      const target = { database: 'afldb_test', adminDsn: '', importDsn: '', importIsOwnerSubstitution: false };
      const docs = { register: f.d.register, contract: f.d.contract, seasons: f.d.seasons } as never;
      return resolveLadderRebuildExpectation(source, target, docs, provenance, undefined, undefined,
        injected ? { [SYNTHETIC_SUCCESSOR]: f.tuple } : undefined, f.witnessText);
    };

    it('still refuses the rehearsal-only profile as an active profile', () => {
      const f = successorFixture();
      ladderOf(f.d).rebuild_expectation.profile = 'c2-2026-rehearsal-only';
      expect(() => judge(f)).toThrow(/can never be an active contract profile/);
    });

    it('resolves a coherent successor to a frozen pair without the supersedes link and a complete census scope', () => {
      const ladder = resolveDirect(successorFixture());
      expect(ladder.expectedRows).toBe(1640);
      expect(ladder.censusScope).toEqual({ firstSeason: 1897, lastSeason: 2026, excludedSeasons: [2027] });
      expect(Object.isFrozen(ladder.pair)).toBe(true);
      expect('supersedes' in ladder.pair).toBe(false);
    });

    it('a successor profile cannot claim rehearsal provenance', () => {
      expect(() => resolveDirect(successorFixture(), { specPath: '/spec', specSha256: 'a'.repeat(64) }))
        .toThrow(/cannot claim candidate rehearsal purpose/);
    });

    it('states A and B: the shipped empty table refuses the same state, so the name alone grants nothing', () => {
      expect(() => resolveDirect(successorFixture(), undefined, false)).toThrow(/Unsupported ladder expectation/);
    });

    it('still accepts the predecessor state and refuses the unreviewed successor name', () => {
      expect(validateState(predecessorStateDocs()).ladderProfile).toBe('predecessor-1897-2025');
      const d = predecessorStateDocs();
      ladderOf(d).rebuild_expectation.profile = 'c2-2026-successor';
      expect(() => validateState(d)).toThrow(/Unsupported ladder expectation/);
    });
  });
});

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-316 — successor ACTIVATION separated from the apply (owner ruling 2026-10-25)
// ---------------------------------------------------------------------------
//
// States: A pre-apply, B applied/inactive, C activated, D deactivated (= B). The apply leaves
// tools/db/rebuild-test.ts unwritten; only the bound activation changes its closed successor table.
// Synthetic documents only; nothing is written anywhere but in-memory maps.

describe('successor activation — STATE B: the apply leaves the successor inactive', () => {
  const STUB = `${REBUILD_STUB}export const SUCCESSOR_LADDER_TUPLES_JSON = '{}';\n`;
  const scenarioTuple = (): SuccessorLadderTuple => ({ ...successorFixture().tuple, expected_rows: ROWS_2026 });

  function successorScenario(): Scenario {
    const s = scenario();
    s.disk.set(REBUILD_PATH, STUB);
    s.changeSet.ladder_successor_tuple = scenarioTuple();
    s.changeSet.write_set = (s.changeSet.write_set as string[]).filter((p) => p !== REBUILD_PATH);
    return s;
  }
  function planSuccessor(prepared: ReturnType<typeof prepare>) {
    const plan = run({ rebuildSource: STUB, transition: prepared.transition });
    const network = planAfltablesNetworkRetirement({
      completedSeason: COMPLETING, rolloverDate: DATE, decision: 'D-316-1',
      currentSource: NETWORK_SOURCE, currentSeasons: { in_progress_seasons: [COMPLETING] },
    });
    return { plan, planned: [network.file, ...plan.files] };
  }
  /** Dry run, pin, then the pinned apply's judged write set, exactly as the CLI sequences them. */
  function pinnedApply() {
    const s = successorScenario();
    const dry = prepare(s);
    s.changeSet.final_sha256 = assertTransitionWriteSet({ prepared: dry, planned: planSuccessor(dry).planned, apply: false }).finalHashes;
    const pinned = prepare(s);
    const { plan, planned } = planSuccessor(pinned);
    const { files } = assertTransitionWriteSet({ prepared: pinned, planned, apply: true });
    return { s, plan, files };
  }

  it('completes a pinned apply with rebuild-test.ts neither planned, pinned, journaled nor written', () => {
    const { s, plan, files } = pinnedApply();
    expect(files.map((f) => f.path)).not.toContain(REBUILD_PATH);
    expect(files).toHaveLength(7);
    expect(Object.keys(s.changeSet.final_sha256 as Record<string, string>)).not.toContain(REBUILD_PATH);

    let judgedRebuild: string | undefined;
    const { binding } = validateTransitionState({
      files, readRepo: bufferOf(s.disk),
      validate: (documents) => { judgedRebuild = documents.rebuild; assertInactiveApplyState(documents.rebuild, plan.activation!); return null; },
    });
    // The validator reads the UNCHANGED current file, which the binding then holds read-only up to the write.
    expect(judgedRebuild).toBe(STUB);
    expect(binding.readOnlySha256[REBUILD_PATH]).toBe(sha256Hex(STUB));
    expect(binding.finalSha256).not.toHaveProperty([REBUILD_PATH]);
    // The rollover's recovery journal can never restore (or reverse) the activation state.
    expect(buildTransactionJournal(COMPLETING, files, bufferOf(s.disk)).entries.map((e) => e.path)).not.toContain(REBUILD_PATH);

    const fs = new Map(s.disk);
    const io = mapIo(fs);
    applyStagedWrites(io, COMPLETING, files, binding);
    for (const f of files) expect(fs.get(f.path)).toBe(f.content);
    expect(fs.get(REBUILD_PATH)).toBe(STUB);
    expect(pendingTransactionProblem(io)).toBeNull();
  });

  it('state B: never populates the selector table: after the apply it is empty and stage 9 still reads the predecessor constant', () => {
    const { s, plan, files } = pinnedApply();
    const fs = new Map(s.disk);
    applyStagedWrites(mapIo(fs), COMPLETING, files);
    expect(readSuccessorLadderTuplesJson(fs.get(REBUILD_PATH)!)).toBe('{}');
    expect(readStageNineExpectedRows(fs.get(REBUILD_PATH)!, JSON.parse(fs.get(CONTRACT_PATH)!))).toBe(ROWS_2025);
    // The projection exists only in the plan, as the reviewed one-line append; it is not a file of the apply.
    expect(plan.activation!.activeContent).toBe(planSuccessorTuplesEdit(STUB, scenarioTuple()));
    expect(plan.files.some((f) => f.content === plan.activation!.activeContent)).toBe(false);
  });

  it('refuses a successor change set that names rebuild-test.ts in its write set or its pins', () => {
    const inWriteSet = successorScenario();
    (inWriteSet.changeSet.write_set as string[]).push(REBUILD_PATH);
    expect(() => prepare(inWriteSet)).toThrow(/never writes that file for a successor/);
    const pinned = successorScenario();
    pinned.changeSet.final_sha256 = { [REBUILD_PATH]: sha256Hex('x') };
    expect(() => prepare(pinned)).toThrow(/never writes that file for a successor/);
  });

  it('refuses a planner output that would write rebuild-test.ts for a successor', () => {
    const p = prepare(successorScenario());
    const { planned } = planSuccessor(p);
    const smuggled = [...planned, { path: REBUILD_PATH, content: planSuccessorTuplesEdit(STUB, scenarioTuple()), reformatted: false }];
    expect(() => assertTransitionWriteSet({ prepared: p, planned: smuggled, apply: false })).toThrow(/The planner produced/);
  });

  it('leaves no other route for the apply to write the activation file', () => {
    expect(plannerOwnedWrites(true)).not.toContain(REBUILD_PATH);
    expect(plannerOwnedWrites(false)).toEqual(PLANNER_OWNED_WRITES);
    expect(TRANSITION_REPLACEABLE_PATHS).not.toContain(REBUILD_PATH);
    const cli = repoText('tools/db/rollover-season.ts');
    expect(cli).not.toContain('planSuccessorTuplesEdit');
    expect(cli).not.toContain('applyActivationWrite');
  });

  it('refuses an apply-time rebuild source that changed, already lists the profile, or projects anything else', () => {
    const { plan } = pinnedApply();
    const a = plan.activation!;
    expect(() => assertInactiveApplyState(`${STUB}\n`, a)).toThrow(/changed between planning and validation/);
    expect(() => assertInactiveApplyState(a.activeContent, { ...a, inactiveContent: a.activeContent })).toThrow(/already lists/);
    expect(() => assertInactiveApplyState(STUB, { ...a, activeContent: `${a.activeContent}\n` })).toThrow(/not the reviewed one-line append/);
    expect(formatActivationProjection(a).join('\n')).toContain(sha256Hex(a.activeContent));
  });
});

describe('successor activation — STATE B to C and back (D): bound, single-file, reversible', () => {
  const HEAD = 'b'.repeat(40);
  const SOURCE = 'a'.repeat(40);
  const MIGRATIONS = [
    { name: '001_first.sql', text: 'create table a (x int);\n' },
    { name: '117_last.sql', text: 'select 1;\r\n' },
  ];

  /** State B: the applied documents of a coherent synthetic successor, its pinned change set, rebuild-test.ts untouched. */
  function applied() {
    const f = successorFixture();
    acceptedOf(f.d).accepted_on = DATE;
    const appliedFiles = new Map<string, string>([
      [AFLTABLES_NETWORK_PATH, serialiseJson({ status: 'retired', last_season: 2026, decision: 'D-316-1', changed_at: DATE })],
      [REGISTER_PATH, serialiseJson(f.d.register)],
      [SEASONS_PATH, serialiseJson(f.d.seasons)],
      [CONTRACT_PATH, serialiseJson(f.d.contract)],
      [STAT_AVAILABILITY_PATH, serialiseJson(baseStatAvailability())],
    ]);
    const disk = new Map<string, string>([
      ...appliedFiles,
      [AFL_API_PATH, serialiseJson(f.d.aflApi)],
      [AFLTABLES_PATH, serialiseJson(f.d.afltables)],
      [ladderOf(f.d).accepted_witness.manifest, f.witnessText],
      [REBUILD_PATH, f.base],
      ['src/app/unrelated.ts', 'untouched'],
    ]);
    const changeSet: Record<string, unknown> = {
      schema: TRANSITION_SCHEMA, season: 2026,
      inputs: (Object.keys(TRANSITION_INPUTS) as InputRole[]).map((role) => ({ role, ...TRANSITION_INPUTS[role] })),
      replace: [], register_patches: [],
      write_set: [...appliedFiles.keys()],
      final_sha256: Object.fromEntries([...appliedFiles].map(([p, c]) => [p, sha256Hex(c)])),
      ladder_successor_tuple: f.tuple,
    };
    return { f, disk, changeSet, changeSetText: JSON.stringify(changeSet, null, 2) };
  }
  type Applied = ReturnType<typeof applied>;

  function authorityDoc(a: Applied, over: Record<string, unknown> = {}): Record<string, unknown> {
    const m = migrationSetState(MIGRATIONS);
    return {
      schema: ACTIVATION_SCHEMA, action: 'activate', decision: 'D-316-ACT-1', season: 2026, profile: SYNTHETIC_SUCCESSOR,
      rollover_date: DATE, source_commit: SOURCE, head_commit: HEAD,
      transition_change_set_sha256: sha256Hex(a.changeSetText), tuple_sha256: successorTupleSha256(a.f.tuple),
      migrations: { count: m.count, last: m.last, set_sha256: m.setSha256 },
      rebuild_sha256: { inactive: sha256Hex(a.f.base), active: sha256Hex(planSuccessorTuplesEdit(a.f.base, a.f.tuple)) },
      ...over,
    };
  }

  /** The CLI's whole judgement, in its order, over an in-memory tree; returns the one write it would make. */
  function judgeActivation(a: Applied, disk: Map<string, string>, over: {
    authority?: Record<string, unknown>; changeSetText?: string;
    git?: { head: string; sourceIsAncestor: boolean }; migrations?: Array<{ name: string; text: string }>;
  } = {}) {
    const io = mapIo(disk);
    const pending = activationPendingProblem(io);
    if (pending) throw new RolloverRefused(pending.join(' '));
    const authority = parseActivationAuthority(JSON.stringify(over.authority ?? authorityDoc(a)));
    const { changeSet, tuple } = bindActivationChangeSet(authority, Buffer.from(over.changeSetText ?? a.changeSetText));
    assertCommitBinding(authority, over.git ?? { head: HEAD, sourceIsAncestor: true });
    assertMigrationBinding(authority, migrationSetState(over.migrations ?? MIGRATIONS));
    const classified = classifyActivationState({ authority, changeSet, tuple, readRepo: io.read });
    const text = (p: string) => disk.get(p)!;
    const proof = validateActivationStates({
      register: text(REGISTER_PATH), seasons: text(SEASONS_PATH), contract: text(CONTRACT_PATH),
      aflApi: text(AFL_API_PATH), afltables: text(AFLTABLES_PATH),
      witnessManifest: text(JSON.parse(text(CONTRACT_PATH)).datasets.ladder.accepted_witness.manifest),
    }, classified.inactiveText, classified.activeText, authority.profile, tuple.expected_rows);
    return { authority, changeSet, tuple, classified, proof, io, write: planActivationWrite(authority.action, classified) };
  }
  const activate = (a: Applied, disk: Map<string, string>, over: Parameters<typeof judgeActivation>[2] = {}) => {
    const j = judgeActivation(a, disk, over);
    applyActivationWrite(j.io, j.write, () => undefined);
    return j;
  };
  const changedPaths = (before: Map<string, string>, after: Map<string, string>) =>
    [...new Set([...before.keys(), ...after.keys()])].filter((p) => before.get(p) !== after.get(p)).sort();

  it('state B: runs the post-apply validation inactive: B classified, projected C resolves, installed B refuses', () => {
    const a = applied();
    const before = new Map(a.disk);
    const j = judgeActivation(a, a.disk);
    expect(j.classified.state).toBe('applied-inactive');
    expect(j.proof.active.ladderProfile).toBe(SYNTHETIC_SUCCESSOR);
    expect(j.proof.active.expectedRows).toBe(1640);
    expect(j.proof.inactiveRefusal).toMatch(/Unsupported ladder expectation/);
    expect(readSuccessorLadderTuplesJson(a.disk.get(REBUILD_PATH)!)).toBe('{}');
    expect(changedPaths(before, a.disk)).toEqual([]);
  });

  it('state C: activation changes only rebuild-test.ts, from the inactive pin to the active pin, by exactly the bound tuple', () => {
    const a = applied();
    const before = new Map(a.disk);
    const j = activate(a, a.disk);
    expect(changedPaths(before, a.disk)).toEqual([REBUILD_PATH]);
    const now = a.disk.get(REBUILD_PATH)!;
    expect(sha256Hex(now)).toBe(j.authority.rebuildSha256.active);
    expect(parseSuccessorLadderTuples(readSuccessorLadderTuplesJson(now))).toEqual({ [SYNTHETIC_SUCCESSOR]: a.f.tuple });
    expect(now.replace(readSuccessorLadderTuplesJson(now), '{}')).toBe(a.f.base);
    expect(a.disk.has(ACTIVATION_STAGING_PATH)).toBe(false);
    expect(activationPendingProblem(mapIo(a.disk))).toBeNull();
    // C is the same one-line edit the coupled apply made on the same base bytes (determinism of that edit; the real
    // pin is re-derived at P and compared with the authority's rebuild_sha256.active, never assumed from J2).
    expect(now).toBe(a.f.d.rebuild);
    expect(judgeActivation(a, a.disk, { authority: authorityDoc(a, { action: 'deactivate' }) }).classified.state).toBe('activated');
  });

  it('state C: refuses a second activation and writes nothing (never a silent no-op)', () => {
    const a = applied();
    activate(a, a.disk);
    const before = new Map(a.disk);
    expect(() => judgeActivation(a, a.disk)).toThrow(/ALREADY ACTIVE/);
    expect(changedPaths(before, a.disk)).toEqual([]);
  });

  it('state D: deactivation changes only rebuild-test.ts back to the inactive pin (B) and leaves the rollover applied', () => {
    const a = applied();
    const appliedState = new Map(a.disk);
    activate(a, a.disk);
    const activeState = new Map(a.disk);
    activate(a, a.disk, { authority: authorityDoc(a, { action: 'deactivate' }) });
    expect(changedPaths(activeState, a.disk)).toEqual([REBUILD_PATH]);
    expect(changedPaths(appliedState, a.disk)).toEqual([]);          // D is exactly B
    for (const [path, pin] of Object.entries(a.changeSet.final_sha256 as Record<string, string>)) {
      expect(sha256Hex(a.disk.get(path)!)).toBe(pin);                // the rollover itself is not reversed
    }
    expect(() => judgeActivation(a, a.disk, { authority: authorityDoc(a, { action: 'deactivate' }) })).toThrow(/ALREADY INACTIVE/);
    activate(a, a.disk);                                             // and it is reversible again
    expect(a.disk).toEqual(activeState);
  });

  describe('refuses a different candidate, and writes nothing', () => {
    type Case = [string, (a: Applied) => Parameters<typeof judgeActivation>[2] & { disk?: (d: Map<string, string>) => void }, RegExp];
    const cases: Case[] = [
      ['another change set', (a) => ({ changeSetText: `${a.changeSetText} ` }), /not the one this authority binds/],
      ['another profile', (a) => ({ authority: authorityDoc(a, { profile: 'c2-2026-other' }) }), /successor profile is "c2-2026-successor", but the authority names "c2-2026-other"/],
      ['another tuple', (a) => ({ authority: authorityDoc(a, { tuple_sha256: 'c'.repeat(64) }) }), /tuple hashes to/],
      ['another season', (a) => ({ authority: authorityDoc(a, { season: 2027 }) }), /is for season 2026, but the authority names 2027/],
      ['another rollover date', (a) => ({ authority: authorityDoc(a, { rollover_date: '2026-11-04' }) }), /bound to another rollover/],
      ['another inactive pin', (a) => ({ authority: authorityDoc(a, { rebuild_sha256: { inactive: 'c'.repeat(64), active: sha256Hex(planSuccessorTuplesEdit(a.f.base, a.f.tuple)) } }) }), /neither the authority's inactive pin/],
      ['another active pin', (a) => ({ authority: authorityDoc(a, { rebuild_sha256: { inactive: sha256Hex(a.f.base), active: 'c'.repeat(64) } }) }), /not the authority's active pin/],
      ['another HEAD', () => ({ git: { head: 'd'.repeat(40), sourceIsAncestor: true } }), /HEAD is d+, but the authority is bound to b+/],
      ['a source commit that is not an ancestor', () => ({ git: { head: HEAD, sourceIsAncestor: false } }), /is not an ancestor of HEAD/],
      ['another migration set', () => ({ migrations: [...MIGRATIONS, { name: '118_new.sql', text: 'select 2;\n' }] }), /migration set is 3 files ending 118_new\.sql/],
      ['an edited migration', () => ({ migrations: [MIGRATIONS[0], { ...MIGRATIONS[1], text: 'select 3;\n' }] }), /migration set is 2 files/],
      ['drift in an applied file', () => ({ disk: (d) => d.set(SEASONS_PATH, `${d.get(SEASONS_PATH)}\n`) }), /not the applied state of the bound change set/],
      ['the pre-apply state A', () => ({ disk: (d) => d.set(REGISTER_PATH, predecessorText(REGISTER_PATH)) }), /not the applied state of the bound change set/],
      ['a different tuple already in the table', (a) => ({ disk: (d) => d.set(REBUILD_PATH, planSuccessorTuplesEdit(a.f.base, { ...a.f.tuple, expected_rows: 1641 })) }), /neither the authority's inactive pin/],
      ['a pending rollover apply journal', () => ({ disk: (d) => d.set(TRANSACTION_JOURNAL_PATH, JSON.stringify({ schema: TRANSACTION_JOURNAL_SCHEMA, season: 2026, entries: [] })) }), /did not finish/],
      ['a leftover staged activation', () => ({ disk: (d) => d.set(ACTIVATION_STAGING_PATH, 'x') }), /staged activation file remains/],
    ];
    it.each(cases)('%s', (_label, make, message) => {
      const a = applied();
      const over = make(a);
      over.disk?.(a.disk);
      const before = new Map(a.disk);
      expect(() => judgeActivation(a, a.disk, over)).toThrow(message);
      expect(changedPaths(before, a.disk)).toEqual([]);
    });

    it.each([
      ['carries no tuple', (c: Record<string, unknown>) => { delete c.ladder_successor_tuple; }, /carries no ladder_successor_tuple/],
      ['is not pinned', (c: Record<string, unknown>) => { delete c.final_sha256; }, /no final_sha256/],
      ['names rebuild-test.ts (a coupled apply)', (c: Record<string, unknown>) => { (c.write_set as string[]).push(REBUILD_PATH); }, /predates the separated activation/],
    ])('a change set that %s', (_label, mutate, message) => {
      const a = applied();
      const changeSet = structuredClone(a.changeSet);
      mutate(changeSet);
      const text = JSON.stringify(changeSet);
      expect(() => judgeActivation(a, a.disk, { changeSetText: text, authority: authorityDoc(a, { transition_change_set_sha256: sha256Hex(text) }) }))
        .toThrow(message);
    });
  });

  it('keeps apply rollback and activation rollback apart: a rolled-back apply cannot be activated or deactivated', () => {
    const a = applied();
    activate(a, a.disk);
    // Apply recovery restores the rollover files only; the table it never wrote stays active, and the activation
    // tool refuses both directions on that tree (deactivate first, then recover the apply).
    for (const path of Object.keys(a.changeSet.final_sha256 as Record<string, string>)) a.disk.set(path, `${predecessorText(path)}`);
    for (const action of ['activate', 'deactivate']) {
      expect(() => judgeActivation(a, a.disk, { authority: authorityDoc(a, { action }) })).toThrow(/not the applied state/);
    }
    expect(ACTIVATION_STAGING_PATH).not.toMatch(/rollover-tmp$/);
    expect(ACTIVATION_STAGING_PATH).not.toBe(TRANSACTION_JOURNAL_PATH);
  });

  it('makes a leftover staged activation block the rollover too, not only the activation tool', () => {
    const fs = new Map([[ACTIVATION_STAGING_PATH, 'x']]);
    expect(pendingTransactionProblem(mapIo(fs))?.join(' ')).toContain(ACTIVATION_STAGING_PATH);
  });

  it('re-judges before the rename and leaves the file and no staging behind on any refusal', () => {
    const a = applied();
    const j = judgeActivation(a, a.disk);
    const before = new Map(a.disk);
    expect(() => applyActivationWrite(j.io, j.write, () => { throw new RolloverRefused('state moved'); })).toThrow(/state moved/);
    expect(changedPaths(before, a.disk)).toEqual([]);
    expect(() => applyActivationWrite(j.io, j.write, () => { a.disk.set(REBUILD_PATH, `${a.f.base} `); })).toThrow(/changed after it was judged/);
    expect(a.disk.has(ACTIVATION_STAGING_PATH)).toBe(false);
    a.disk.set(REBUILD_PATH, a.f.base);
    a.disk.set(ACTIVATION_STAGING_PATH, 'x');
    expect(() => applyActivationWrite(j.io, j.write, () => undefined)).toThrow(/already exists/);
    expect(a.disk.get(REBUILD_PATH)).toBe(a.f.base);
  });

  it.each([
    ['an unknown field', (o: Record<string, unknown>) => { o.force = true; }, /unknown field "force"/],
    ['a missing field', (o: Record<string, unknown>) => { delete o.head_commit; }, /missing "head_commit"/],
    ['another schema', (o: Record<string, unknown>) => { o.schema = 'x/2'; }, /schema is "x\/2"/],
    ['another action', (o: Record<string, unknown>) => { o.action = 'enable'; }, /"activate" or "deactivate"/],
    ['an unresolved field', (o: Record<string, unknown>) => { o.decision = 'UNRESOLVED: owner'; }, /unresolved-proposal marker/],
    ['a non-calendar date', (o: Record<string, unknown>) => { o.rollover_date = '2026-02-30'; }, /not a calendar date/],
    ['a short commit', (o: Record<string, unknown>) => { o.head_commit = 'abc1234'; }, /head_commit is malformed/],
    ['equal pins', (o: Record<string, unknown>) => { o.rebuild_sha256 = { inactive: 'c'.repeat(64), active: 'c'.repeat(64) }; }, /same bytes/],
    ['a decision that is not an id', (o: Record<string, unknown>) => { o.decision = 'yes'; }, /decision is malformed/],
  ])('parses the authority strictly: refuses %s', (_label, mutate, message) => {
    const o = authorityDoc(applied());
    mutate(o);
    expect(() => parseActivationAuthority(JSON.stringify(o))).toThrow(message);
  });

  it('binds the migration set independent of line endings and order, and refuses malformed sets', () => {
    const lf = migrationSetState(MIGRATIONS);
    const crlf = migrationSetState([...MIGRATIONS].reverse().map((m) => ({ ...m, text: m.text.replace(/\r?\n/g, '\r\n') })));
    expect(crlf).toEqual(lf);
    expect(lf).toMatchObject({ count: 2, last: '117_last.sql' });
    expect(() => migrationSetState([])).toThrow(/holds no migration/);
    expect(() => migrationSetState([{ name: 'notes.sql', text: '' }])).toThrow(/not a migration file name/);
    expect(() => migrationSetState([MIGRATIONS[0], MIGRATIONS[0]])).toThrow(/twice/);
  });

  it('removes exactly one reviewed tuple, the exact inverse of the append, and refuses anything else', () => {
    const { tuple, base } = successorFixture();
    const other: SuccessorLadderTuple = { ...tuple, profile: 'c2-2027-successor', supersedes: SYNTHETIC_SUCCESSOR };
    const withOther = planSuccessorTuplesEdit(base, other);
    const both = planSuccessorTuplesEdit(withOther, tuple);
    expect(planSuccessorTuplesRemoval(both, tuple)).toBe(withOther);
    expect(planSuccessorTuplesRemoval(planSuccessorTuplesEdit(base, tuple), tuple)).toBe(base);
    expect(() => planSuccessorTuplesRemoval(base, tuple)).toThrow(/does not list/);
    expect(() => planSuccessorTuplesRemoval(planSuccessorTuplesEdit(base, { ...tuple, expected_rows: 1641 }), tuple))
      .toThrow(/values other than the reviewed tuple/);
    expect(successorTupleSha256(tuple)).toBe(sha256Hex(JSON.stringify(tuple)));
  });

  it('has one write site in the CLI, after the dry-run return, and no database, migration or rebuild call', () => {
    const cli = repoText('tools/db/successor-activation.ts');
    expect((cli.match(/applyActivationWrite\(repoIo/g) ?? []).length).toBe(1);
    expect(cli.indexOf('if (!args.apply)')).toBeLessThan(cli.indexOf('applyActivationWrite(repoIo'));
    expect((cli.match(/renameSync\(/g) ?? []).length).toBe(1);
    expect(cli).not.toMatch(/repoIo\.(write|rename|remove)\(/);
    // Imports only: no database client, migration runner, rebuild, rollover CLI or census module.
    expect(cli).not.toMatch(/from '[^']*(postgres|migrate|rebuild-test|rollover-season|ownership-census)[^']*'/);
  });
});

/** A FileIo over a Map, for the activation and apply tests above. */
function mapIo(fs: Map<string, string>): FileIo {
  return {
    read: (p) => (fs.has(p) ? Buffer.from(fs.get(p)!) : null),
    write: (p, c) => { fs.set(p, c); },
    rename: (from, to) => { fs.set(to, fs.get(from)!); fs.delete(from); },
    remove: (p) => { fs.delete(p); },
  };
}

/* ------------------------------------------------------------------------------------------------------------------ *
 * AFLDB-ISSUE-350 — opening the in-progress season in a LIVE database (src/lib/rollover/season-opening.ts and
 * tools/v2/issue350-season-open-production.ts). DB-free: the contract is the REAL tracked seasons.json / clubs.json,
 * the "live" facts are built from the real clubs.json so a register change that this operation would mishandle fails here.
 * The DB-backed proof is tests/integration/season-opening.test.ts (a snapshot copy is production-like; a rebuilt DB is open).
 * ------------------------------------------------------------------------------------------------------------------ */
describe('AFLDB-ISSUE-350 season opening: the contract and the classifier', () => {
  const seasonsDoc = JSON.parse(repoText('data/reference/seasons.json')) as Record<string, any>;
  const clubsDoc = JSON.parse(repoText('data/reference/clubs.json')) as { identities: Record<string, any>[] };
  const exp = expectedOpening(seasonsDoc, clubsDoc);
  const Y = exp.year;

  /** Live facts shaped like a database: 'rebuilt' = identities end at Y and the row exists; 'production' = Y - 1, no row. */
  function facts(mode: 'production' | 'rebuilt', patch: (f: OpeningFacts) => void = () => undefined): OpeningFacts {
    const ids = new Map(clubsDoc.identities.map((c, i) => [c.hist as string, i + 1]));
    const clubs: Record<string, any>[] = clubsDoc.identities.map((c) => ({
      id: ids.get(c.hist)!, slug: c.slug, legacy_club_hist: c.hist, succession: c.succession, is_current_afl_club: c.is_current_afl_club,
      first_season: c.first_season, last_season: c.last_season === null ? (mode === 'rebuilt' ? Y : Y - 1) : c.last_season,
      current_identity_id: ids.get(c.successor_hist ?? c.hist)!, organization_id: ids.get(c.successor_hist ?? c.hist)!,
    }));
    const orgIds = [...new Set(clubs.map((c) => c.organization_id as number))].sort((a, b) => a - b);
    const orgs: Record<string, any>[] = orgIds.map((id) => ({
      id, last_season: clubs.filter((c) => c.organization_id === id).reduce((m, c) => Math.max(m, c.last_season as number), 0),
    }));
    const seasons: Record<string, any>[] = [{ year: Y - 1, league: 'AFL', status: 'complete', notes: null }];
    if (mode === 'rebuilt') seasons.push({ year: Y, league: exp.league, status: 'in_progress', notes: exp.notes });
    const f: OpeningFacts = {
      maxYear: mode === 'rebuilt' ? Y : Y - 1, seasons, clubs, orgs, identityHistoryDigest: 'h', identityForYear: [],
      listPrevious: [1], listYear: [1], batches: { n: 5, maxId: 9 },
    };
    patch(f);
    return f;
  }

  it('derives exactly what load_seasons and load_clubs derive from the tracked documents', () => {
    expect(Y).toBe(seasonsDoc.last_season);
    expect(exp.league).toBe('AFL');
    expect(exp.status).toBe('in_progress');
    expect(exp.notes).toBe(seasonsDoc.season_notes[String(Y)] ?? null);
    const open = clubsDoc.identities.filter((c) => c.last_season === null).map((c) => c.hist).sort();
    expect(exp.open.map((o) => o.hist).sort()).toEqual(open);
    expect(open.length).toBeGreaterThan(0);
    // no closed identity (Fitzroy, South Melbourne ...) is ever in the open set
    for (const c of clubsDoc.identities.filter((x) => x.last_season !== null)) expect(open).not.toContain(c.hist);
  });

  it('refuses a year the register does not end at, an unregistered in-progress season and an incoherent club register', () => {
    expect(() => expectedOpening(seasonsDoc, clubsDoc, Y + 1)).toThrow(/does not cover season/);
    expect(() => expectedOpening(seasonsDoc, clubsDoc, Y - 1)).toThrow(OpeningRefused);
    expect(() => expectedOpening({ ...seasonsDoc, in_progress_seasons: [] }, clubsDoc)).toThrow(/does not declare/);
    const broken = { identities: clubsDoc.identities.map((c, i) => (i === 0 ? { ...c, last_season: null, succession: 'renamed', is_current_afl_club: false } : c)) };
    expect(() => expectedOpening(seasonsDoc, broken)).toThrow(/not a current AFL club/);
    expect(() => expectedOpening(seasonsDoc, { identities: [] })).toThrow(/no identities/);
  });

  it('production-like state: the row is absent and every open identity holds Y-1 -> NOT_OPEN with exactly the contracted changes', () => {
    const v = classifyOpening(exp, facts('production'));
    expect(v.problems).toEqual([]);
    expect(v.state).toBe('NOT_OPEN');
    const c = changesOf(v);
    expect(c.insertSeason).toBe(true);
    expect(c.clubIds).toHaveLength(exp.open.length);
    expect(c.orgIds.length).toBeGreaterThan(0);
  });

  it('a rebuilt database is OPEN and idempotent: nothing to change', () => {
    const v = classifyOpening(exp, facts('rebuilt'));
    expect(v.state).toBe('OPEN');
    expect(changesOf(v)).toEqual({ insertSeason: false, clubIds: [], orgIds: [] });
  });

  it('a hand-inserted row with the clubs still at Y-1 is a partial state: only the clubs and organisations change', () => {
    const f = facts('production', (x) => {
      x.seasons.push({ year: Y, league: exp.league, status: 'in_progress', notes: exp.notes }); x.maxYear = Y;
    });
    const v = classifyOpening(exp, f);
    expect(v.state).toBe('NOT_OPEN');
    expect(changesOf(v).insertSeason).toBe(false);
    expect(changesOf(v).clubIds).toHaveLength(exp.open.length);
  });

  it.each([
    ['an existing row with the wrong league', (f: OpeningFacts) => { f.seasons.push({ year: Y, league: 'VFL', status: 'in_progress', notes: exp.notes }); f.maxYear = Y; }, /differs from the tracked contract/],
    ['an existing row already complete', (f: OpeningFacts) => { f.seasons.push({ year: Y, league: exp.league, status: 'complete', notes: exp.notes }); f.maxYear = Y; }, /differs from the tracked contract/],
    ['an existing row with other notes', (f: OpeningFacts) => { f.seasons.push({ year: Y, league: exp.league, status: 'in_progress', notes: 'x' }); f.maxYear = Y; }, /differs from the tracked contract/],
    ['a gap: the table ends later than Y-1', (f: OpeningFacts) => { f.maxYear = Y + 40; }, /would not be the next season/],
    ['an open identity at an unexpected last_season', (f: OpeningFacts) => { f.clubs.find((c) => c.is_current_afl_club)!.last_season = 2000; }, /expected .* \(to open\)/],
    ['a current club the register does not list', (f: OpeningFacts) => { f.clubs.push({ ...f.clubs.find((c) => c.is_current_afl_club)!, id: 999, legacy_club_hist: 'Ghost FC', slug: 'ghost' }); }, /current clubs differ from the register/],
    ['a register identity missing from the database', (f: OpeningFacts) => { f.clubs = f.clubs.filter((c) => c.legacy_club_hist !== exp.open[0].hist); }, /resolves to 0 clubs rows/],
    ['a slug that differs from the register', (f: OpeningFacts) => { f.clubs.find((c) => c.legacy_club_hist === exp.open[0].hist)!.slug = 'other'; }, /differs from the register/],
    ['a first_season that differs from the register', (f: OpeningFacts) => { f.clubs.find((c) => c.legacy_club_hist === exp.open[0].hist)!.first_season = 1; }, /never changed here/],
    ['an organisation at an unexpected last_season', (f: OpeningFacts) => { f.orgs[0].last_season = 1999; }, /organisation .* last_season/],
  ])('REFUSES %s', (_name, patch, message) => {
    const v = classifyOpening(exp, facts('production', patch));
    expect(v.state).toBe('REFUSED');
    expect(v.problems.join('\n')).toMatch(message);
  });

  /** What the write does to the facts, so the proof of the transition can be exercised without a database. */
  function after(before: OpeningFacts): OpeningFacts {
    const v = classifyOpening(exp, before);
    const c = changesOf(v);
    const next: OpeningFacts = JSON.parse(JSON.stringify(before));
    if (c.insertSeason) next.seasons.push({ year: Y, league: exp.league, status: 'in_progress', notes: exp.notes, first_match_date: null, match_count: null });
    next.maxYear = Y;
    for (const club of next.clubs) if (c.clubIds.includes(Number(club.id))) club.last_season = Y;
    for (const org of next.orgs) if (c.orgIds.includes(Number(org.id))) org.last_season = Y;
    next.identityForYear = next.clubs.filter((x) => x.is_current_afl_club).map((x) => ({ org: Number(x.organization_id), club: Number(x.id) }));
    return next;
  }

  it('the transition proof is empty for exactly the planned change and catches every deviation (O-1, O-2)', () => {
    const before = facts('production');
    const c = changesOf(classifyOpening(exp, before));
    expect(transitionProblems(exp, c, before, after(before))).toEqual([]);
    const cases: [string, (f: OpeningFacts) => void, RegExp][] = [
      ['a club first_season moved', (f) => { f.clubs[0].first_season = 1; }, /clubs \d+ is not exactly/],
      ['a closed identity moved', (f) => { const closed = f.clubs.find((x) => !x.is_current_afl_club)!; closed.last_season = 1; }, /clubs \d+ is not exactly/],
      ['another season row moved', (f) => { f.seasons[0].status = 'in_progress'; }, /seasons row/],
      ['identity history changed', (f) => { f.identityHistoryDigest = 'other'; }, /afldb_identity_for_season changed/],
      ['the previous season list changed', (f) => { f.listPrevious = []; }, /season_list_clubs/],
      ['the season list for the year changed', (f) => { f.listYear = [1, 2]; }, /season_list_clubs/],
      ['a measured column was written', (f) => { f.seasons.find((x) => x.year === Y)!.match_count = 0; }, /not NULL/],
      ['the year resolves for a closed identity', (f) => { f.identityForYear.push({ org: 9999, club: 9999 }); }, /exactly the open identities/],
    ];
    for (const [name, patch, message] of cases) {
      const bad = after(before); patch(bad);
      expect(transitionProblems(exp, c, before, bad).join('\n'), name).toMatch(message);
    }
  });

  it('the surface digest is key-order independent, ignores import_batches, and moves with any row', () => {
    const f = facts('production');
    const reordered: OpeningFacts = { ...f, clubs: f.clubs.map((c) => Object.fromEntries(Object.entries(c).reverse())) };
    expect(surfaceDigest(reordered)).toBe(surfaceDigest(f));
    expect(surfaceDigest({ ...f, batches: { n: 99, maxId: 123 } })).toBe(surfaceDigest(f));
    expect(surfaceDigest(facts('rebuilt'))).not.toBe(surfaceDigest(f));
    expect(stable({ b: 1, a: { d: 1, c: 2 } })).toBe('{"a":{"c":2,"d":1},"b":1}');
  });
});

describe('AFLDB-ISSUE-350 season opening: the production tool controls', () => {
  const target = { host: 'afldb-prod', port: 5432, database: 'afldb_prod', user: 'afldb_backup', systemIdentifier: '7674454702926115004', databaseOid: '66668', clusterName: '16/main', databaseComment: null };
  const ctx = { now: Date.parse('2026-11-14T12:00:00Z'), revision: 'a'.repeat(40), seasonsSha256: 's'.repeat(64), clubsSha256: 'c'.repeat(64) };
  const body = {
    operation: SeasonOpenTool.OPERATION, revision: ctx.revision, target, rehearsal: false, year: 2027, seasonsSha256: ctx.seasonsSha256, clubsSha256: ctx.clubsSha256,
    baselineDigest: 'b'.repeat(64), changes: { insertSeason: true, clubIds: [1], orgIds: [1] }, state: 'NOT_OPEN',
    backup: { target, sha256: 'd'.repeat(64), restoreEvidenceSha256: 'e'.repeat(64), capturedAt: '2026-11-14T10:00:00Z', restoredAt: '2026-11-14T10:30:00Z', baselineDigest: 'b'.repeat(64) },
    createdAt: '2026-11-14T11:00:00Z', expiresAt: '2026-11-15T11:00:00Z',
  };
  const plan = { ...body, digest: SeasonOpenTool.planDigest(body) };
  const approval = { planDigest: plan.digest, target, revision: ctx.revision, operation: SeasonOpenTool.OPERATION, seasonsSha256: ctx.seasonsSha256, clubsSha256: ctx.clubsSha256,
    approvedAt: '2026-11-14T11:30:00Z', expiresAt: '2026-11-15T10:00:00Z', reference: 'owner approval ref' };

  it('an approval binds only to this plan, target, revision and contract bytes, and must be written, unexpired and inside the plan window', () => {
    expect(SeasonOpenTool.approvalProblem(plan, approval, ctx)).toBeNull();
    for (const bad of [{ planDigest: 'f'.repeat(64) }, { revision: 'b'.repeat(40) }, { seasonsSha256: 'x' }, { clubsSha256: 'x' }, { operation: 'other' },
      { target: { ...target, databaseOid: '1' } }, { reference: ' ' }, { expiresAt: '2026-11-14T11:45:00Z' }, { expiresAt: '2026-11-16T10:00:00Z' }, { approvedAt: '2026-11-14T13:00:00Z' }]) {
      expect(SeasonOpenTool.approvalProblem(plan, { ...approval, ...bad }, ctx), JSON.stringify(bad)).not.toBeNull();
    }
    expect(SeasonOpenTool.approvalProblem(plan, null, ctx)).not.toBeNull();
    expect(SeasonOpenTool.approvalProblem({ ...plan, changes: { insertSeason: false, clubIds: [], orgIds: [] } }, approval, ctx)).toMatch(/digest differs/);
    expect(SeasonOpenTool.approvalProblem(plan, approval, { ...ctx, seasonsSha256: 'z' })).toMatch(/contract differs/);
    const rehearsal = { ...body, rehearsal: true, backup: null };
    expect(SeasonOpenTool.approvalProblem({ ...rehearsal, digest: SeasonOpenTool.planDigest(rehearsal) }, null, ctx)).toBeNull();
  });

  it('a plan, backup or approval from the Friday 19 Feb capture cannot execute the Tuesday 23 Feb opening (the binding run is same-day)', () => {
    // AFLDB-ISSUE-350 readiness, 21 Dec 2026: plan, approval and backup each live at most 24 h (MAX_AGE_MS), so the 19 Feb run is a preview.
    const fri = { capturedAt: '2027-02-18T23:30:00Z', restoredAt: '2027-02-19T00:10:00Z', createdAt: '2027-02-19T00:30:00Z' };
    const tue = Date.parse('2027-02-23T00:00:00Z'); // 11:00 AEDT, the confirmed opening time
    const friBody = { ...body, backup: { ...body.backup, capturedAt: fri.capturedAt, restoredAt: fri.restoredAt }, createdAt: fri.createdAt, expiresAt: '2027-02-20T00:30:00Z' };
    const friPlan = { ...friBody, digest: SeasonOpenTool.planDigest(friBody) };
    const friApproval = { ...approval, planDigest: friPlan.digest, approvedAt: '2027-02-19T01:00:00Z', expiresAt: '2027-02-20T00:00:00Z' };
    expect(SeasonOpenTool.approvalProblem(friPlan, friApproval, { ...ctx, now: tue })).toBe('stale plan');
    // Extending the Friday plan's expiry by hand breaks its digest...
    expect(SeasonOpenTool.approvalProblem({ ...friPlan, expiresAt: '2027-02-24T00:30:00Z' }, { ...friApproval, expiresAt: '2027-02-23T06:00:00Z' }, { ...ctx, now: tue })).toMatch(/digest differs/);
    // ...and a Tuesday plan cannot reuse the Friday backup either.
    const reuse = { ...friBody, createdAt: '2027-02-22T23:00:00Z', expiresAt: '2027-02-23T23:00:00Z' };
    const reusePlan = { ...reuse, digest: SeasonOpenTool.planDigest(reuse) };
    expect(SeasonOpenTool.approvalProblem(reusePlan, { ...friApproval, planDigest: reusePlan.digest, approvedAt: '2027-02-22T23:30:00Z', expiresAt: '2027-02-23T02:00:00Z' }, { ...ctx, now: tue }))
      .toBe('backup no longer fresh');
    // A same-day Tuesday chain binds.
    const sameDay = { ...body, backup: { ...body.backup, capturedAt: '2027-02-22T21:00:00Z', restoredAt: '2027-02-22T21:40:00Z' }, createdAt: '2027-02-22T22:00:00Z', expiresAt: '2027-02-23T22:00:00Z' };
    const sameDayPlan = { ...sameDay, digest: SeasonOpenTool.planDigest(sameDay) };
    expect(SeasonOpenTool.approvalProblem(sameDayPlan, { ...approval, planDigest: sameDayPlan.digest, approvedAt: '2027-02-22T23:00:00Z', expiresAt: '2027-02-23T02:00:00Z' }, { ...ctx, now: tue })).toBeNull();
  });

  it('refuses hand-written backup evidence (stage I350 is machine-assembled and sealed)', () => {
    expect(SeasonOpenTool.backupProblem(plan.backup, target, { now: ctx.now, revision: ctx.revision }, {})).toMatch(/not machine-assembled/);
    expect(SeasonOpenTool.STAGE).toBe('I350');
  });

  it('writes only through the reviewed statements: no ON CONFLICT, no DELETE, no TRUNCATE, no first_season, no club_seasons', () => {
    for (const path of ['tools/v2/issue350-season-open-production.ts', 'src/lib/rollover/season-opening.ts']) {
      const code = repoText(path).split('\n').filter((l) => !/^\s*(\*|\/\*|\/\/)/.test(l)).join('\n');
      expect(code, path).not.toMatch(/ON CONFLICT|DELETE\s+FROM|TRUNCATE|DROP\s/i);
      expect(code, path).not.toMatch(/UPDATE\s+club_seasons|SET\s+first_season/i);
    }
    const lib = repoText('src/lib/rollover/season-opening.ts');
    expect((lib.match(/INSERT INTO seasons/g) ?? []).length).toBe(1);
    expect((lib.match(/UPDATE (clubs|club_organizations) SET last_season/g) ?? []).length).toBe(2);
    // every session pins the time zone (ISSUE-349 class)
    const tool = repoText('tools/v2/issue350-season-open-production.ts');
    expect((tool.match(/TimeZone: 'Etc\/UTC'/g) ?? []).length).toBe(2);
    expect(repoText('tools/v2/season-opening-check.ts')).toMatch(/TimeZone: 'Etc\/UTC'/);
  });

  // Review A-08: the identity query reads afldb_meta.schema_migrations, which the application role cannot. The default role is
  // the read-only backup role, and that role holds pg_read_all_data (USAGE on every schema, SELECT on every table).
  it('the gate check defaults to the read-only backup role, which holds pg_read_all_data (afldb_meta is readable by it)', () => {
    const check = repoText('tools/v2/season-opening-check.ts');
    expect(check).toMatch(/dsnEnv: values\.get\('dsn-env'\) \?\? 'AFLDB_BACKUP_DATABASE_URL'/);
    expect(check).not.toMatch(/\?\? 'DATABASE_URL'/);
    expect(check).toMatch(/schema_migrations/);
    expect(repoText('tools/maintenance/privileges.sql')).toMatch(/GRANT pg_read_all_data TO afldb_backup/);
  });
});
