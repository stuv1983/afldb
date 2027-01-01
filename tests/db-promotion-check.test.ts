/**
 * AFLDB-ISSUE-125 — the production promotion contract and its read-only checker.
 *
 * DB-free. The contract (tools/db/promotion-inventory.ts) is pinned against the migration
 * files, so a migration that creates a table forces a decision here; the checker's
 * argument and database-name rules are pinned so no phase can be pointed at the wrong
 * database; and the checker's source is asserted to carry no write path.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ACCEPTANCE_CHECKLIST,
  CANDIDATE_PREFIX,
  DEFAULT_ENVIRONMENT,
  assertContractCoherent,
  effectiveCompare,
  effectiveTreatment,
  historicalOnlyFor,
  historicalOnlyProblems,
  historicalOnlyTables,
  isHistoricalOnlyColumn,
  judgeLineage,
  judgeStagedSourceRows,
  judgeStagingLeftover,
  type TableTreatment,
  DERIVED_FOOTBALL_TABLES,
  EMAIL_BEARING_TABLES,
  EMPTY_ASSERTED_TABLES,
  ENVIRONMENTS,
  LINEAGE_IDENTITY_SQL,
  PHASES,
  PRE_REBUILD_PREFIX,
  PROMOTION_CONTRACT,
  PromotionRefused,
  REBUILT_REFERRER_FKS,
  RESERVED_EXAMPLE_DOMAINS,
  RESERVED_TEST_TLDS,
  TEST_FIXTURE_EMAIL_SQL,
  assertDatabaseForPhase,
  assertOldDatabaseName,
  assertPromotionPlanCoherent,
  auditMarkerSql,
  classifyPublicTables,
  compareCounts,
  contractByName,
  databaseOf,
  detectLineageChange,
  emptyAssertionSql,
  environmentNames,
  isTestFixtureEmail,
  lineageRemapProblems,
  lineageBoundTables,
  lineageRemapSql,
  lineageTargetsOf,
  publicContractTables,
  promotionContractProblems,
  promotionPlanProblems,
  quoteIdent,
  reinstatePlan,
  resolveLineageRemap,
  reinstatedPublicTables,
  reinstatedSchemaTables,
  reinstatedSchemas,
  resyncIdentitySql,
  rollbackSql,
  rowIdColumnOf,
  swapSql,
  STAGING_SCHEMA,
  STAGE_COMPLETION_FUNCTION,
  STAGE_COMPLETION_TABLE,
  isStagedLineageColumn,
  isStagedReinstatement,
  plannedReinstateOrder,
  promoteStagedSql,
  reinstateGroups,
  stableLineageTargetForFootballRef,
  stageSql,
  stageCompletionTriggerSql,
  stageEvidenceMissingMessage,
  stagedCopyRedirect,
  stagedLineageColumns,
  stagedMayBeEmpty,
  stagedMayBeEmptyProblems,
  stagedPlanProblems,
  stagedReinstateTables,
  stagedReinstatementProblems,
  tablesWithTreatment,
  truncateSql,
  truncateStatementTables,
  truncatedPublicTables,
  withDatabase,
  decodeMatchCoachKey,
  lineageRemapBindingGuard,
  matchKeysOfOverrides,
  planPromotionMatchReplay,
  planPromotionPlayersReplay,
  playerIdentityKeysOfOverrides,
  promotionPlayerCheckProblems,
  planPromotionPlayerMatchStatsReplay,
  playerMatchStatsReadsOfOverrides,
  promotionPmsPairKey,
  applyManualIdentityConvergence,
  convergencePathsToRead,
  manualIdentityConvergenceSql,
  planManualIdentityConvergence,
  type ManualIdentityConvergenceEntry,
  type PromotionIdentityRow,
  type PromotionOverrideRow,
  type PromotionPlayerCheckRow,
  type Snapshot,
} from '../tools/db/promotion-inventory';
import { REPLAYABLE_ACCEPTANCES_SQL, UNLEDGERED_RESOLUTIONS_SQL } from '../src/lib/data-issue-adjudication';
import {
  ADJUDICATION_REPLAY_GATE, UNLEDGERED_RESOLUTIONS_GATE, gateAdjudicationReplay, gateUnledgeredResolutions,
  INTERNAL_CONFLICT_ROWS_GATE, INTERNAL_CONFLICT_ROWS_SQL, gateInternalConflictRows,
} from '../tools/db/promotion-check';
import {
  AFL_API_LEDGER_ROWS_SQL, DATABASE_COMMENT_SQL, Report, aflApiDevRegenerationProposal, aflApiG2Entries, aflApiSupersedeFileFor,
  evaluateAflApiG2, gateAflApiCandidateAfterReinstate, gateAflApiG1, gateAflApiOverlap, gateAflApiPreCutoverCensus,
  gateAflApiRebuildMarker, readAflApiLedgerRows,
  assertCorrectedPromotionAllowed, gateAflApiCorrectedCensus, judgeCorrectedCensus, netCorrectedEntries,
  assembleCorrectedPromotion, cpcPassSet, crvBatchProblems, crvExactSetProblems, crvIdentityProblems,
  gateAflApiCorrectedPredict, gateAflApiCorrectedReplayVerification, netCorrectedCorrectionEntries, targetHumanProvidersOf,
  PROMOTION_REPLAY_IDENTITIES_SQL, PROMOTION_REPLAY_MATCH_KEYS_SQL, PROMOTION_REPLAY_MAX_SEASON_SQL,
  PROMOTION_REPLAY_OVERRIDES_SQL, PROMOTION_REPLAY_PLAYER_CHECKS_SQL, gateOverrideReplayTargets, publishRestoredLineageRemap,
  PROMOTION_CONVERGENCE_TARGET_IDENTITIES_SQL,
  PROMOTION_REPLAY_PMS_CLUBS_SQL, PROMOTION_REPLAY_PMS_IDENTITIES_SQL, PROMOTION_REPLAY_PMS_MATCHES_SQL, PROMOTION_REPLAY_PMS_ROWS_SQL,
  publishRestoredAflApiFiles, readRebuildMarkerPresent, writeOperatorFileAtomically, type AflApiOverlapResult, type Query,
  DEFAULT_DSN_ENV, READ_ONLY_SQL, parseArgs, readAflApiForwardIdentities as readPromotionForwardIdentities,
  readAflApiReverseIdentities as readPromotionReverseIdentities, writePlan,
  FIRST_KICK_GOAL_GATE, FIRST_KICK_GOAL_IDENTITIES_SQL, FIRST_KICK_GOAL_LAST_SEASON_SQL, gateFirstKickGoalIdentities, judgeFirstKickGoalIdentities,
  type FirstKickGoalObserved,
  FREEZE_BOUND_PHASES, freezeBindingFor, gateFrozenTarget, gatePromotedLiveUnfrozen, runFreezeDumpPhase, runFrozenPhase,
  writeFreezePlan, writeUnfreezeRecovery, type Options,
  DATABASE_OID_SQL, PREPARATION_BATCHES_SQL, captureTargetDependencyManifest, gateFrozenDependencyRecheck, gateSourceDependencies,
  publishSourceDependencyProof, readSourceDependencyInputs, runDependenciesPhase,
  AFL_API_OWNERSHIP_GATE, AFL_API_OWNERSHIP_PHASES, gateAflApiOwnership, promotionOwnershipCensusScope,
} from '../tools/db/promotion-check';
import {
  AFL_API_OWNERSHIP_COUNTS_SQL, AFL_API_OWNERSHIP_SCHEMA_SQL, buildAflApiOwnershipCensusSql, rebuildCensusScope,
} from '../src/lib/rollover/afl-api-ownership-census';
import {
  DIGEST_SESSION_SETTINGS, FREEZE_CONNECT_ROLES_SQL, FREEZE_DATABASE_STATE_SQL, FREEZE_PREPARED_XACTS_SQL, FREEZE_SESSIONS_SQL,
  FREEZE_PROTECTED_REBUILT_TABLES, assertFreezeMarkerDistinct, buildFreezeDumpProof, buildFreezeRecord, describeFreezeStatus, freezeComment, freezeDigestTables,
  freezeSql, freezeTerminateSql, frozenRollbackSql, frozenSwapSql, isFreezeMarkerComment, judgeFreezeDigest, judgeFreezeState,
  newFreezeManifest, newFreezeToken, parseFreezeComment, parseFreezeDumpProof, parseFreezeManifest, parseFreezeRecord,
  parseRestoreTestComment, readFreezeDigest, recoveryManifest, restoreTestComment, sha256File, tableDigestSql, unfreezeSql,
} from '../tools/db/promotion-freeze';
import { trackedExpectedIds, trackedIdsAfterSeason } from '../tools/records/first-kick-goal-source';
import {
  AflApiReplayAbort, readAflApiForwardIdentities as readRebuildForwardIdentities, replayAflApiAdjudicationsFromSupersedeFile,
  resolveAflApiPlayerIdentity,
} from '../tools/migration/replay_afl_api_adjudications';
import { loadFitzroyProfileContinuityRules } from '../src/lib/acquisition/fitzroy-profile-continuity';
import type { ContinuityRulesLoad } from '../src/lib/acquisition/match-sheet-authority';
import { readManualPlayerToken } from '../src/db/queries/player-identity';
import { registrationsFromLive, type LiveRegistrationState } from '../tools/migration/rebuild_manual_registrations';
import {
  buildDependencyManifest,
  buildSourceDependencyProof,
  compareDependencyManifests,
  contractMatchDependencyRefs,
  familyStatusesFor,
  judgeSourceDependencies,
  overrideMatchKeyOf,
  parseDependencyManifest,
  PREPARATION_ZERO_COUNTERS,
  preexistingSeasonOwnershipProblems,
  preparationDatabaseProblems,
  renderDependencyManifest,
  retainedSnapshotProblems,
  settleStepProblems,
  sha256Hex,
  sourceProofBindingProblems,
  F2_COUNT_SQL,
  F2_OVERRIDES_SQL,
  MATCHES_BY_KEY_SQL,
  PREPARATION_RECORD_KIND,
  PREPARATION_RECORD_SCHEMA_VERSION,
  afltablesClosureDryRunProblems,
  afltablesFirstApplyProblems,
  afltablesPreviewDryRunProblems,
  PREPARATION_PREVIEW_STATUS,
  contractFamilyReaders,
  f2ReadingsOf,
  familyCountProblems,
  parsePreparationRecord,
  parseSourceDependencyProof,
  renderSourceDependencyProof,
  SOURCE_DEPENDENCY_PROOF_SCHEMA_VERSION,
  AFL_API_ACCEPTED_REFUSAL_CLASS,
  aflApiPreparationStepProblems,
  aflApiRefusalCensusEvidence,
  aflApiRefusalCensusParityProblems,
  aflApiRefusalCensusProblems,
  playerBridgeArtefactProblems,
  playerBridgeImportProblems,
  playerBridgePostApplyProblems,
  type PlayerBridgeImportCounts,
  type PreparationBinding,
  type SettleStepSummary,
  type SourceMatchReading,
  type TargetDependencyReading,
} from '../tools/db/promotion-source-dependencies';
import {
  parsePrepareArgs,
  recordOutProblems,
  runPreparePromotionSource,
  verifyAflApiPlayerBridge,
  verifyAflApiRetainedSnapshot,
  verifyAflTablesRetainedSnapshot,
  type PrepareDeps,
  type VerifiedPlayerBridge,
} from '../tools/db/prepare-promotion-source';
import {
  aflApiRefusalCensusSha256,
  canonicalAflApiRefusalCensus,
  type AflApiCanonicalRefusalEvidence,
  type AflApiRefusalCensusEntry,
} from '../src/lib/acquisition/afl-api-refusal-evidence';
import { judgedOwnerSourceKey } from '../src/lib/acquisition/canonical-apply';
import { matchIdentityRefusalEvidence, unitRefusalEvidence } from '../src/lib/acquisition/settle-afl-api';
import type { BridgeImportReport, LoadedBridgeArtefact } from '../tools/migration/import_afl_api_player_bridge';
import {
  REHEARSAL_CASES,
  SOURCE_DEPENDENCY_REHEARSAL,
  SourceDependencyRehearsalRefused,
  oneComponentVariants,
  parseSourceDependencyRehearsalArgs,
  presentAsPreparedSource,
} from '../tools/db/promotion-source-dependency-rehearsal';
import type { TransactionSql } from 'postgres';
import {
  CONVERGENCE_REHEARSAL,
  ConvergenceRehearsalRefused,
  parseConvergenceRehearsalArgs,
  rehearsalPath,
  rehearsalToken,
  scaleWorld,
  worldNamespaceProblems,
} from '../tools/db/promotion-convergence-rehearsal';
import {
  AFL_API_ADMIN_MATCH_METHOD,
  CORRECTED_PROMOTION_REQUIRES_FREEZE,
  AFL_API_G2_REFUSING_OUTCOMES,
  AFL_API_REBUILD_MARKER_FORMAT,
  isAflApiRebuildMarkerComment,
  AflApiPromotionFileRefused,
  aflApiDevRegenerationBindingProblems,
  aflApiDevRegenerationEntriesFromG3,
  aflApiLedgerStateSha256,
  aflApiCorrectedLedgerStateSha256,
  aflApiImporterStateSha256,
  aflApiIdentityStateSha256,
  predictAflApiPostReplayImporterState,
  predictAflApiPostReplayIdentityState,
  AFL_API_SUPERSEDE_VERSION,
  type AflApiCorrectedReplayEntry,
  type AflApiImporterStateRow,
  type AflApiIdentityStateRow,
  aflApiSupersedeBindingProblems,
  buildAflApiSupersedeFile,
  deriveAflApiPendingD15,
  classifyAflApiG3,
  parseAflApiDevRegenerationClassification,
  parseAflApiSupersedeFile,
  validateAflApiDevRegenerationClassification,
  type AflApiCensusRow,
  aflApiG2AgreeSet,
  checkAflApiAdjudicationBijection,
  classifyAflApiG2,
  planAflApiAdjudicationReplay,
  type AflApiAdjudicationLedgerRow,
  type AflApiContinuityContradiction,
  type AflApiCandidateIdentityRow,
  type AflApiPlayerRemapResult,
  type AflApiPendingD15Entry,
  type AflApiSupersedeFile,
} from '../src/lib/acquisition/afl-api-adjudication';
import type { CpcResult } from '../src/lib/acquisition/afl-api-identity-correction';
import { canonicalJson } from '../src/lib/acquisition/observations';
import { predecessorJson } from './rollover-predecessor-fixture';

const REPO = process.cwd();
const MIGRATIONS = join(REPO, 'src', 'db', 'migrations');

function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
}

/**
 * Every `public` table any migration creates, after the one rename (015). `upTo` includes
 * that file and stops, which is how the migration-045 registry seed is reconstructed.
 */
function migrationPublicTables(upTo?: string): Set<string> {
  const names = new Set<string>();
  for (const file of migrationFiles()) {
    const sql = readFileSync(join(MIGRATIONS, file), 'utf8');
    // Statements in file order: 015 renames player_season_stats and then creates a new
    // table of the same name, so order within a file matters.
    const statements = [...sql.matchAll(
      /(create\s+table\s+(?:if\s+not\s+exists\s+)?([a-z_][a-z0-9_.]*))|(alter\s+table\s+([a-z_]+)\s+rename\s+to\s+([a-z_]+))|(drop\s+table\s+(?:if\s+exists\s+)?([a-z_]+))/gi,
    )];
    for (const m of statements) {
      if (m[2]) { if (!m[2].includes('.')) names.add(m[2]); }
      else if (m[4]) { names.delete(m[4]); names.add(m[5]); }
      else if (m[7]) names.delete(m[7]);
    }
    if (upTo && file === upTo) break;
  }
  return names;
}

/** SQL with `--` line comments removed: migration 045 documents its own API in one. */
function withoutComments(sql: string): string {
  return sql.replace(/--[^\n]*/g, '');
}

/**
 * AFLDB-ISSUE-142 (A). `afldb_meta.import_writable_tables` reconstructed FROM THE MIGRATIONS,
 * the way the live database builds it: migration 045 seeds it from the catalogue as it stood
 * then, minus a hand-typed operational exclusion list, and every later migration that creates
 * a table the ETL reloads calls `grant_import_write()`.
 *
 * The suite used to pin the football tables as a hand-written list, which silently ASSUMED
 * that a migration's non-contract table is import-writable. Migration 062 is the case that
 * assumption gets wrong: it registers nothing at all, so the live gate — which reads the
 * registry — refused every phase on every real database while this file passed. Deriving the
 * registry here means a future 062-shaped migration fails at test time, which is what
 * AFLDB-ISSUE-141's fail-closed classification was for.
 */
function migrationImportWritableTables(): Set<string> {
  const files = migrationFiles();
  const seedFile = files.find((f) => /^045_/.test(f));
  if (!seedFile) throw new Error('migration 045 (the registry) is missing');
  const seedSql = withoutComments(readFileSync(join(MIGRATIONS, seedFile), 'utf8'));

  // The exclusion list is read out of the migration, never re-typed here.
  const excludedBlock = /<>\s*ALL\s*\(\s*ARRAY\s*\[([\s\S]*?)\]\s*\)/.exec(seedSql);
  if (!excludedBlock) throw new Error('migration 045 no longer seeds the registry from the catalogue');
  const excluded = new Set([...excludedBlock[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]));

  const registry = new Set<string>();
  for (const name of migrationPublicTables(seedFile)) if (!excluded.has(name)) registry.add(name);

  for (const file of files) {
    if (file < seedFile) continue;   // 045 defines grant_import_write(); nothing calls it earlier
    const sql = withoutComments(readFileSync(join(MIGRATIONS, file), 'utf8'));
    for (const m of sql.matchAll(/grant_import_write\(\s*'([a-z_]+)'\s*\)/g)) registry.add(m[1]);
    for (const m of sql.matchAll(/revoke_import_write\(\s*'([a-z_]+)'\s*\)/g)) registry.delete(m[1]);
    // A registered table that is renamed away or dropped leaves a stale row privileges.sql
    // prunes, so the derived registry loses it too — and the new name is then unclassified
    // until someone decides it, which is the fail-closed direction.
    for (const m of sql.matchAll(/alter\s+table\s+([a-z_]+)\s+rename\s+to\s+([a-z_]+)|drop\s+table\s+(?:if\s+exists\s+)?([a-z_]+)/gi)) {
      registry.delete(m[1] ?? m[3]);
    }
  }
  return registry;
}

/**
 * The football tables: everything the migrations create that the contract does NOT name.
 * Pinned so that a new table cannot appear without someone classifying it — the live checker
 * refuses at runtime, this refuses at test time.
 *
 * AFLDB-ISSUE-142 (A): this list is no longer taken on trust. It is asserted equal to the
 * registry derived from the migrations themselves (`migrationImportWritableTables()`), so a
 * table that is merely *assumed* import-writable — as `player_match_period_stats` was, which
 * is why the live gate refused every phase while this suite passed — fails here.
 */
const PINNED_FOOTBALL_TABLES = [
  'after_siren_kicks', 'award_nominations', 'award_winners', 'awards', 'brownlow_round_votes',
  'brownlow_season_votes', 'captaincies', 'club_aliases', 'club_leadership',
  'club_organization_relations',
  'club_organizations', 'club_seasons', 'coaches',
  'clubs', 'data_issues', 'derived_rebuilds', 'draft_persons', 'draft_picks', 'external_identities',
  'father_son_selections', 'fixtures',
  'hall_of_fame', 'honour_team_members', 'import_batches', 'import_rejections',
  'match_coaches', 'match_period_scores', 'matches', 'player_achievements', 'player_birth_evidence',
  'player_career_stats', 'player_height_evidence',
  'player_club_season_stats', 'player_clubs', 'player_match_stats',
  'player_name_aliases', 'player_relationships', 'player_season_stats', 'players', 'promotion_candidates',
  'season_list_members',
  'seasons', 'sources', 'stat_availability', 'stat_definitions', 'venue_aliases', 'venues',
];

function generatedPlanArtifacts(environment: 'prod' | 'dev' = 'prod') {
  const input = {
    candidate: environment === 'prod' ? 'afldb_prod_candidate_test' : 'afldb_dev_candidate_test',
    oldDatabase: environment === 'prod' ? 'afldb_prod' : 'afldb_dev',
    preCutoverDump: '/backups/pre.dump', rebuiltDump: '/backups/rebuilt.dump', environment,
  } as const;
  return {
    truncate: truncateSql(),
    reinstate: reinstatePlan(input),
    resyncIdentity: resyncIdentitySql(environment),
    auditMarker: auditMarkerSql(input),
    stage: stageSql(environment),
    promoteStaged: promoteStagedSql(environment),
  };
}

describe('the contract covers every non-football table the migrations create', () => {
  const created = migrationPublicTables();
  const contract = new Set(publicContractTables().map((t) => t.name));

  it('names only tables that exist in the migrations', () => {
    for (const name of contract) expect(created.has(name), `${name} is not created by any migration`).toBe(true);
  });

  it('leaves exactly the pinned football tables unclassified (a new table must be decided here)', () => {
    const rest = [...created].filter((n) => !contract.has(n)).sort();
    expect(rest).toEqual([...PINNED_FOOTBALL_TABLES].sort());
  });

  it('the derived list is a subset of the football tables', () => {
    for (const name of DERIVED_FOOTBALL_TABLES) expect(PINNED_FOOTBALL_TABLES).toContain(name);
  });

  it('every issue-named table has an explicit treatment', () => {
    for (const name of [
      'auth_actors', 'auth_users', 'auth_sessions', 'admin_invites', 'auth_audit_log', 'beta_access_codes',
      'beta_allowed_emails', 'beta_login_tokens', 'site_settings', 'app_health_events',
      'nl_search_log', 'data_edits', 'data_overrides',
    ]) {
      expect(contractByName(name), name).toBeDefined();
    }
    // data_issues is import-owned (migration 001) and import-writable: the rebuild's.
    expect(contractByName('data_issues')).toBeUndefined();
    expect(PINNED_FOOTBALL_TABLES).toContain('data_issues');
  });

  // AFLDB-ISSUE-421. The human decisions ON data_issues are not the rebuild's: an acceptance recorded only on a rebuilt
  // row was lost at every promotion. The ledger (migration 120) is production-owned and reinstated in EVERY
  // environment, names no rebuilt id (so it is not lineage-bound and needs no remap), and is replayed afterwards.
  it('reinstates the discrepancy adjudication ledger everywhere, keyed on stable identity (no lineage column)', () => {
    const table = contractByName('data_issue_adjudications');
    expect(table).toMatchObject({ treatment: 'reinstate', productionOnly: true, restoreAfter: ['auth_users'] });
    expect(publicContractTables().map((t) => t.name)).toContain('data_issue_adjudications');
    expect(migrationPublicTables().has('data_issue_adjudications')).toBe(true);
    expect(lineageBoundTables().map((t) => t.name)).not.toContain('data_issue_adjudications');
    for (const env of ENVIRONMENTS) {
      expect(historicalOnlyFor(table!, env), env).toBeUndefined();
      expect(effectiveTreatment(table!, env), env).toBe('reinstate');
    }
    expect(table!.note).toContain('tools/migration/replay_data_issue_adjudications.ts');
    expect(ACCEPTANCE_CHECKLIST.join('\n')).toContain('tools/migration/replay_data_issue_adjudications.ts');
    // The ledger is restored after auth_users (its admin_user_id foreign key).
    expect(table!.order).toBeGreaterThan(contractByName('auth_users')!.order);
    expect(table!.footballRefs ?? []).toEqual([]);
  });

  // Review RP MED-2: the replay is enforced, not just documented. `--phase adjudications` (live database only, after
  // section 8's replays) refuses while a standing acceptance is replayable but unapplied; `--phase production`, which
  // runs before the replays, reports the same count without refusing.
  describe('AFLDB-ISSUE-421 discrepancy replay enforcement and residual-loss gate (review RP MED-2, MED-3)', () => {
    const fakeQ = (rows: Record<string, unknown>[]) => {
      const seen: string[] = [];
      const q: Query = async (text) => { seen.push(text); return rows as never; };
      return { q, seen };
    };
    const pending = [{ adjudicationId: '4', issueType: 'unlinked_player_with_games', subjectKey: 'draftguru-person:/p/x', issueId: '7037' }];
    const quiet = () => vi.spyOn(console, 'log').mockImplementation(() => {});

    it('refuses at --phase adjudications while an acceptance awaits the replay, and passes once it has run', async () => {
      const log = quiet();
      try {
        const refused = new Report();
        const { q, seen } = fakeQ(pending);
        expect(await gateAdjudicationReplay(q, ['data_issue_adjudications'], 'afldb_prod', true, refused)).toBe(1);
        expect(seen).toEqual([REPLAYABLE_ACCEPTANCES_SQL]);
        expect(refused.results).toEqual([expect.objectContaining({ gate: ADJUDICATION_REPLAY_GATE, verdict: 'FAIL' })]);
        expect(refused.results[0].lines.join('\n')).toMatch(/ledger 4 unlinked_player_with_games draftguru-person:\/p\/x -> open issue 7037/);
        expect(refused.results[0].lines.join('\n')).toContain('replay_data_issue_adjudications.ts --expect-database afldb_prod');

        const passed = new Report();
        await gateAdjudicationReplay(fakeQ([]).q, ['data_issue_adjudications'], 'afldb_prod', true, passed);
        expect(passed.results.map((r) => r.verdict)).toEqual(['PASS']);

        // Before the replays (--phase production): reported, never refused.
        const reported = new Report();
        await gateAdjudicationReplay(fakeQ(pending).q, ['data_issue_adjudications'], 'afldb_prod', false, reported);
        expect(reported.results.map((r) => r.verdict)).toEqual(['INFO']);
        expect(reported.failed).toBe(false);

        // No ledger (migration 120 absent): the replay cannot be proven, so the enforcing phase refuses.
        const absent = new Report();
        await gateAdjudicationReplay(fakeQ([]).q, ['data_issues'], 'afldb_prod', true, absent);
        expect(absent.results.map((r) => r.verdict)).toEqual(['FAIL']);
      } finally {
        log.mockRestore();
      }
    });

    it('the adjudications phase is live-database only, needs no freeze record, and is wired to the enforcing gate', () => {
      expect(PHASES).toContain('adjudications');
      expect(() => assertDatabaseForPhase('adjudications', 'afldb_prod')).not.toThrow();
      expect(() => assertDatabaseForPhase('adjudications', `${CANDIDATE_PREFIX}20270101`)).toThrow(PromotionRefused);
      expect(() => assertDatabaseForPhase('adjudications', 'afldb_dev', 'dev')).not.toThrow();
      expect(FREEZE_BOUND_PHASES).not.toContain('adjudications');
      expect(parseArgs(['--phase', 'adjudications', '--database', 'afldb_prod'])).toMatchObject({ phase: 'adjudications' });
      const main = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
      const body = main.slice(main.indexOf('async function main('));
      const branch = body.slice(body.indexOf("if (phase === 'adjudications') {"), body.indexOf("if (phase === 'frozen' || phase === 'freeze-dump') {"));
      expect(branch).toContain('gateAdjudicationReplay(conn.q, present, opts.database!, true, report)');
      expect(body).toContain('gateAdjudicationReplay(conn.q, present, opts.database!, false, report)');
      expect(body).toContain('gateUnledgeredResolutions(conn.q, present, opts.acknowledgeUnledgeredResolutions, report)');
    });

    it('refuses unledgered human resolutions at pre-cutover unless the owner\'s exact count is acknowledged', async () => {
      const log = quiet();
      try {
        const rows = [
          { issueType: 'dob_conflict', issueId: '91', subject: 'player 6356', resolutionStart: 'reviewed by operator' },
          { issueType: 'unlinked_player_with_games', issueId: '92', subject: 'draftguru-person:/p/y', resolutionStart: 'accepted: v1' },
        ];
        const verdict = async (ack: number | undefined, found = rows) => {
          const report = new Report();
          const { q, seen } = fakeQ(found);
          expect(await gateUnledgeredResolutions(q, ['data_issues'], ack, report)).toBe(found.length);
          expect(seen).toEqual([UNLEDGERED_RESOLUTIONS_SQL]);
          expect(report.results[0].gate).toBe(UNLEDGERED_RESOLUTIONS_GATE);
          return report.results[0];
        };
        const refused = await verdict(undefined);
        expect(refused.verdict).toBe('FAIL');
        expect(refused.lines.join('\n')).toContain('dob_conflict issue 91 (player 6356)');
        expect(refused.lines.join('\n')).toContain('--acknowledge-unledgered-resolutions 2');
        expect((await verdict(1)).verdict).toBe('FAIL');            // a different count is no acknowledgement
        const acknowledged = await verdict(2);
        expect(acknowledged.verdict).toBe('WARN');
        expect(acknowledged.lines.join('\n')).toContain('unlinked_player_with_games issue 92');   // still listed
        expect((await verdict(undefined, [])).verdict).toBe('PASS');
        // AFLDB-ISSUE-426 review RJ MED-1: a resolved dob_internal_conflict has no ledger type under migration 120, so
        // the remedy never tells the operator to re-accept it (the page shows it read-only); only the owner's
        // accepted-loss acknowledgement passes it.
        const internal = { issueType: 'dob_internal_conflict', issueId: '93', subject: 'player 6357', resolutionStart: 'checked against the register' };
        const mixed = await verdict(undefined, [...rows, internal]);
        expect(mixed.verdict).toBe('FAIL');
        const mixedText = mixed.lines.join('\n');
        expect(mixedText).toContain('dob_internal_conflict issue 93 (player 6357)');
        expect(mixedText).toContain('Re-accept each unlinked_player_with_games / dob_conflict row');
        expect(mixedText).toContain('The 1 dob_internal_conflict row(s) cannot be re-accepted under migration 120');
        expect(mixedText).toContain('--acknowledge-unledgered-resolutions 3');
        expect(mixedText).toContain('i426-preserve.sh');
        const onlyInternal = await verdict(undefined, [internal]);
        expect(onlyInternal.verdict).toBe('FAIL');
        const onlyText = onlyInternal.lines.join('\n');
        expect(onlyText).toContain('None of these can be re-accepted');
        expect(onlyText).not.toMatch(/Re-accept/);
        expect(onlyText).toContain('--acknowledge-unledgered-resolutions 1');
        expect(onlyText).toContain('i426-preserve.sh');             // preserved and disposed of before it is acknowledged
        expect(refused.lines.join('\n')).not.toContain('i426-preserve.sh');
        expect((await verdict(1, [internal])).verdict).toBe('WARN');
        expect(refused.lines.join('\n')).not.toContain('cannot be re-accepted');   // no internal row, no internal text
        expect((await verdict(undefined, [])).lines.join('\n')).toContain('player-discrepancy types');
      } finally {
        log.mockRestore();
      }
      expect(parseArgs(['--environment', 'dev', '--phase', 'pre-cutover', '--database', 'afldb_dev',
        '--acknowledge-unledgered-resolutions', '3'])).toMatchObject({ acknowledgeUnledgeredResolutions: 3 });
      expect(() => parseArgs(['--phase', 'adjudications', '--database', 'afldb_prod',
        '--acknowledge-unledgered-resolutions', '3'])).toThrow(/only meaningful with --phase pre-cutover/);
      expect(() => parseArgs(['--environment', 'dev', '--phase', 'pre-cutover', '--database', 'afldb_dev',
        '--acknowledge-unledgered-resolutions', 'all'])).toThrow(/whole number/);
    });

    it('AFLDB-ISSUE-426: reports every internal birth-date conflict the promotion removes, open and reopened rows included', async () => {
      const log = quiet();
      try {
        const verdict = async (found: Record<string, unknown>[], present = ['data_issues']) => {
          const report = new Report();
          const { q } = fakeQ(found);
          return { total: await gateInternalConflictRows(q, present, report), results: report.results };
        };
        const none = await verdict([{ open: 0, resolved: 0, reopened: 0 }]);
        expect(none.total).toBe(0);
        expect(none.results[0]).toMatchObject({ gate: INTERNAL_CONFLICT_ROWS_GATE, verdict: 'PASS' });
        // Open rows and a reopened resolution are outside the residual-loss gate, yet the promotion removes them too.
        const some = await verdict([{ open: 2, resolved: 1, reopened: 1 }]);
        expect(some.total).toBe(3);
        expect(some.results[0].verdict).toBe('WARN');
        expect(some.results[0].lines.join('\n')).toContain('open 2, resolved 1 (of which reopened 1)');
        expect(some.results[0].lines.join('\n')).toContain('verified preservation export');
        await expect(verdict([])).rejects.toThrow(/could not be read/);   // no answer is never "0 rows"
        expect((await verdict([], [])).results).toEqual([]);
      } finally {
        log.mockRestore();
      }
      expect(INTERNAL_CONFLICT_ROWS_SQL).toContain("issue_type = 'dob_internal_conflict'");
      const main = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
      expect(main.slice(main.indexOf('async function main('))).toContain('await gateInternalConflictRows(conn.q, present, report)');
      const runbook = readFileSync(join(REPO, 'docs', 'production-promotion.md'), 'utf8');
      expect(runbook).toContain('i426-preserve.sh');
    });

    it('the residual SQL counts human resolutions only, and the production-promotion runbook carries the same predicate', () => {
      // Writer resolutions and link resolutions are never human decisions; a ledger-linked or reopened row is carried.
      expect(UNLEDGERED_RESOLUTIONS_SQL).toContain("(d.details -> 'acceptance' ->> 'adjudication_id') IS NULL");
      expect(UNLEDGERED_RESOLUTIONS_SQL).toContain("NOT coalesce(d.details ? 'reopened', false)");
      expect(UNLEDGERED_RESOLUTIONS_SQL).toContain("NOT starts_with(d.resolution, 'linked to player ')");
      // AFLDB-ISSUE-426: a resolved dob_internal_conflict is a human resolution the promotion loses (no ledger type).
      expect(UNLEDGERED_RESOLUTIONS_SQL).toContain(
        "AND d.issue_type IN ('unlinked_player_with_games', 'dob_conflict', 'dob_internal_conflict')");
      expect(UNLEDGERED_RESOLUTIONS_SQL).toContain("AND (d.issue_type IN ('dob_conflict', 'dob_internal_conflict')");
      for (const writer of ['no longer reported as having played a senior game', 'no longer carried by the DraftGuru source',
        'superseded by keyed tracking (AFLDB-ISSUE-416)']) {
        expect(UNLEDGERED_RESOLUTIONS_SQL).toContain(`'${writer}'`);
        // ... the writer's own SQL resolves with exactly these strings.
        expect(readFileSync(join(REPO, 'tools', 'rebuild', 'draftguru', 'backlog_issues.sql'), 'utf8')).toContain(`'${writer}'`);
      }
      const squash = (t: string) => t.replace(/\s+/g, ' ').trim();
      const where = squash(UNLEDGERED_RESOLUTIONS_SQL.slice(UNLEDGERED_RESOLUTIONS_SQL.indexOf('WHERE d.resolved_at'),
        UNLEDGERED_RESOLUTIONS_SQL.indexOf('ORDER BY')));
      expect(squash(readFileSync(join(REPO, 'docs', 'production-promotion.md'), 'utf8'))).toContain(where);
    });
  });

  // AFLDB-ISSUE-141. The three migration-080 tables are deliberately NOT import-writable
  // (080_external_grids.sql: grant_import_write() would hand out UPDATE/DELETE/TRUNCATE and
  // privileges.sql would restore them at every reconcile). Before this issue they were in
  // neither set, so the classification gate refused every database carrying 080 AND — the
  // substantive defect — a generated plan named them in neither the truncate list nor the
  // reinstate list, which would have swapped an immutable captured corpus for empty tables.
  it('classifies every migration-080 table, so a plan can never silently drop the corpus', () => {
    const trio = ['external_grid_sources', 'external_grids', 'external_grid_axes'];
    for (const name of trio) {
      const t = contractByName(name);
      expect(t, `${name} must have an explicit treatment`).toBeDefined();
      expect(t!.treatment, name).toBe('reinstate');
      expect(t!.compare, name).toBe('equal');
      expect(truncatedPublicTables(), name).toContain(name);
      expect(reinstatedPublicTables(), name).toContain(name);
    }
    // Never registered import-writable: that is what makes the corpus immutable.
    const migration = readFileSync(join(MIGRATIONS, '080_external_grids.sql'), 'utf8');
    for (const name of trio) expect(migration).not.toContain(`grant_import_write('${name}')`);
    // And the migration really does create all three, so the contract is not naming ghosts.
    for (const name of trio) expect(migrationPublicTables().has(name), name).toBe(true);
  });

  // AFLDB-ISSUE-142 (A). The live gate reads afldb_meta.import_writable_tables and refuses a
  // public table that is in neither set. Reconstruct that registry from the migrations and
  // run the real classifier over it, so this suite fails exactly where the checker does.
  it('classifies every migration-created table the way the live gate does', () => {
    const created = [...migrationPublicTables()].sort();
    const registry = [...migrationImportWritableTables()].sort();
    for (const name of registry) expect(created, `${name} is registered but never created`).toContain(name);
    expect(classifyPublicTables(created, registry)).toEqual([]);
  });

  it('pins the football tables to the derived registry, not to an assumption', () => {
    expect([...migrationImportWritableTables()].sort()).toEqual([...PINNED_FOOTBALL_TABLES].sort());
  });

  // The table that proved the assumption wrong: created by migration 062, registered by
  // nothing (no grant_import_write, no grant_app_read), written by nothing, produced by no
  // rebuild stage — and therefore refused by the live gate on afldb_test AND afldb_dev.
  it('decides player_match_period_stats in the contract, without granting the ETL anything', () => {
    const t = contractByName('player_match_period_stats')!;
    expect(t, 'player_match_period_stats must have an explicit treatment').toBeDefined();
    expect(t.treatment).toBe('rebuilt');
    expect(t.compare).toBe('zero');
    expect(t.category).toBe('football');
    expect(truncatedPublicTables()).not.toContain('player_match_period_stats');
    expect(reinstatedPublicTables()).not.toContain('player_match_period_stats');
    expect(migrationImportWritableTables().has('player_match_period_stats')).toBe(false);
    const migration = readFileSync(join(MIGRATIONS, '062_player_match_period_stats.sql'), 'utf8');
    expect(migration).toContain('CREATE TABLE player_match_period_stats');
    expect(migration).not.toContain('grant_import_write');
    expect(migration).not.toContain('grant_app_read');
  });

  it('has no duplicate entries and a note on every row', () => {
    const keys = PROMOTION_CONTRACT.map((t) => `${t.schema}.${t.name}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of PROMOTION_CONTRACT) expect(t.note.length, `${t.name} note`).toBeGreaterThan(20);
  });
});

describe('the production-only state contract', () => {
  it('reinstates auth identity and authorisation, never sessions or magic links', () => {
    expect(contractByName('auth_users')?.treatment).toBe('reinstate');
    expect(contractByName('admin_invites')?.treatment).toBe('reinstate');
    expect(contractByName('auth_sessions')?.treatment).toBe('reset');
    expect(contractByName('beta_login_tokens')?.treatment).toBe('reset');
  });

  it('preserves operator choices, uploads and human data authority', () => {
    for (const name of ['site_settings', 'site_media', 'data_edits', 'data_overrides',
      'beta_access_codes', 'beta_allowed_emails', 'beta_join_requests',
      'data_submissions', 'data_submission_rows', 'player_link_suggestions', 'player_link_resolutions']) {
      expect(contractByName(name)?.treatment, name).toBe('reinstate');
    }
  });

  it('keeps the audit trail and marks it, rather than reconstructing it silently', () => {
    const audit = contractByName('auth_audit_log')!;
    expect(audit.treatment).toBe('reinstate');
    expect(audit.compare).toBe('atLeast');
    expect(auditMarkerSql({ candidate: 'c', oldDatabase: 'o', preCutoverDump: 'p', rebuiltDump: 'r' }))
      .toContain("'database.promoted'");
  });

  it('makes a conscious decision on telemetry (preserve) and on the observation-spine review (reset, recorded gap)', () => {
    for (const name of ['nl_search_log', 'nl_search_review', 'nl_search_feedback', 'app_health_events']) {
      expect(contractByName(name)?.treatment, name).toBe('reinstate');
    }
    const decisions = contractByName('promotion_decisions')!;
    expect(decisions.treatment).toBe('reset');
    expect(decisions.note).toMatch(/GAP/);
  });

  it('takes the machine mutation ledger and the acquisition spine from the rebuild, and reinstates AFLW', () => {
    expect(contractByName('canonical_applications')?.treatment).toBe('rebuilt');
    expect(tablesWithTreatment('rebuilt'))
      .toEqual(['canonical_applications', 'player_match_period_stats', 'staging.*']);
    expect(reinstatedSchemas()).toEqual(['staging_aflw']);
  });

  it('regenerates the one table whose NOT NULL football reference cannot be reinstated', () => {
    const t = contractByName('player_link_match_candidates')!;
    expect(t.treatment).toBe('regenerate');
    expect(t.footballRefs?.[0]).toMatchObject({ column: 'player_id', references: 'players', nullable: false });
  });

  it('declares every FK into rebuilt data that the migrations define on a contract table', () => {
    // From the migrations: 023 data_submissions.import_batch_id, 056 player_link_resolutions.player_id,
    // 067 player_link_match_candidates.player_id, 074 promotion_decisions.candidate_id,
    // 080 external_grid_sources.ingest_source_id and external_grids.import_batch_id,
    // 094 brownlow_vote_entry_state.{match_id,three_player_id,two_player_id,one_player_id}.
    const refs = PROMOTION_CONTRACT.flatMap((t) => (t.footballRefs ?? []).map((r) => `${t.name}.${r.column}->${r.references}`)).sort();
    expect(refs).toEqual([
      'afl_api_identity_adjudications.player_id->players',
      'brownlow_vote_entry_state.match_id->matches',
      'brownlow_vote_entry_state.one_player_id->players',
      'brownlow_vote_entry_state.three_player_id->players',
      'brownlow_vote_entry_state.two_player_id->players',
      'data_submissions.import_batch_id->import_batches',
      'external_grid_sources.ingest_source_id->sources',
      'external_grids.import_batch_id->import_batches',
      'player_link_match_candidates.player_id->players',
      'player_link_resolutions.player_id->players',
      'promotion_decisions.candidate_id->promotion_candidates',
    ]);
  });

  // AFLDB-ISSUE-141. Both migration-080 references are NOT NULL into import-writable
  // (rebuilt) tables, so neither can take the nullable exception path of §7.4. The contract
  // must therefore carry a decided remediation for each, or the checker's refusal has no
  // path out of it and the corpus is stranded.
  it('records an explicit remediation for every NOT NULL reference it reinstates', () => {
    for (const t of PROMOTION_CONTRACT) {
      for (const ref of t.footballRefs ?? []) {
        if (t.treatment !== 'reinstate' || ref.nullable) continue;
        expect(ref.remediation, `${t.name}.${ref.column}`).toBeTruthy();
        expect(ref.remediation!.length, `${t.name}.${ref.column}`).toBeGreaterThan(40);
      }
    }
    expect(contractByName('external_grids')!.footballRefs![0].remediation).toMatch(/import_batches/);
    expect(contractByName('external_grid_sources')!.footballRefs![0].remediation).toMatch(/gridley/);
  });
});

describe('reinstatement order and generated SQL', () => {
  it('reinstates auth_actors, then auth_users, and children after their parents', () => {
    const order = reinstatedPublicTables();
    expect(order.slice(0, 2)).toEqual(['auth_actors', 'auth_users']); // migration 121, AFLDB-ISSUE-452
    const at = (n: string) => order.indexOf(n);
    expect(at('data_submission_rows')).toBeGreaterThan(at('data_submissions'));
    expect(at('nl_search_review')).toBeGreaterThan(at('nl_search_log'));
    expect(at('nl_search_feedback')).toBeGreaterThan(at('nl_search_log'));
    expect(at('app_health_events')).toBeGreaterThan(at('nl_search_log'));
    for (const n of order) if (n !== 'auth_actors') expect(at(n)).toBeGreaterThanOrEqual(at('auth_users'));
    expect(order).not.toContain('auth_sessions');
    expect(order).not.toContain('promotion_decisions');
    expect(order).not.toContain('player_link_match_candidates');
    expect(order).not.toContain('canonical_applications');
  });

  // AFLDB-ISSUE-141. external_grids.source_id -> external_grid_sources (NOT NULL) and
  // external_grid_axes.grid_id -> external_grids (ON DELETE CASCADE): the reinstate order
  // is the only thing that keeps a per-table pg_restore from tripping either FK, and the
  // truncate must remove migration 080's own external_grid_sources seed before the dump's
  // row is restored so external_grids.source_id lands on the same id.
  it('reinstates the captured grid corpus in FK order, after emptying the migration seed', () => {
    const order = reinstatedPublicTables();
    const at = (n: string) => order.indexOf(n);
    expect(at('external_grid_sources')).toBeGreaterThanOrEqual(0);
    expect(at('external_grids')).toBeGreaterThan(at('external_grid_sources'));
    expect(at('external_grid_axes')).toBeGreaterThan(at('external_grids'));
    const truncate = truncateSql();
    for (const n of ['external_grid_sources', 'external_grids', 'external_grid_axes']) {
      expect(truncate, n).toContain(`"public"."${n}"`);
    }
    // Truncated together in the one statement, so no CASCADE is needed for the cascade FK.
    expect(truncate).not.toMatch(/CASCADE/);
  });

  it('truncates every non-rebuilt contract table in one statement, without CASCADE', () => {
    const sql = truncateSql();
    // AFLDB-ISSUE-322: the one statement names truncateStatementTables(); an empty-asserted table
    // (brownlow_correction_receipts) is in truncatedPublicTables() but NOT in the statement.
    const statement = sql.slice(sql.indexOf('TRUNCATE TABLE'), sql.indexOf('RESTART IDENTITY;') + 'RESTART IDENTITY;'.length);
    for (const name of truncateStatementTables()) expect(statement).toContain(`"public"."${name}"`);
    for (const { table } of EMPTY_ASSERTED_TABLES) {
      expect(statement, table).not.toContain(table);
      expect(truncatedPublicTables(), table).toContain(table);
    }
    expect(truncatedPublicTables()).not.toContain('canonical_applications');
    expect(sql).not.toContain('canonical_applications');
    expect(sql).not.toMatch(/CASCADE/);
    expect(sql).toContain("schemaname = 'staging_aflw'");
    expect(sql).not.toContain("schemaname = 'staging'");
    expect(sql).toContain('RESTART IDENTITY');
    // AFLDB-ISSUE-139 Phase 4E-2: staging_aflw.matches -> staging_aflw.fixtures refused a
    // table-at-a-time truncate of the schema; it must be one statement over every table.
    expect(sql).toContain("string_agg(format('%I.%I', schemaname, tablename)");
    expect(sql).toContain("EXECUTE 'TRUNCATE TABLE ' || tabs || ' RESTART IDENTITY'");
    expect(sql).not.toMatch(/FOR r IN SELECT tablename/);
  });

  // AFLDB-ISSUE-139 Phase 4E-2: the first live run of promotion-truncate.sql was refused —
  // "cannot truncate a table referenced in a foreign key constraint": migration 074's
  // promotion_candidates.resolved_decision_id -> promotion_decisions(id). The referrer is
  // REBUILT, so it can neither join the TRUNCATE nor be cascaded, and promotion_decisions
  // cannot leave the statement either (it references auth_users). The constraint is dropped
  // before the one TRUNCATE and re-added by its original name after it, in one transaction.
  it('drops and re-adds the rebuilt-side FK around the one TRUNCATE (074)', () => {
    const fk = REBUILT_REFERRER_FKS.find((f) => f.references === 'promotion_decisions');
    expect(fk).toBeDefined();
    expect(fk!.referrer).toBe('promotion_candidates');
    expect(fk!.constraint).toBe('promotion_candidates_decision_fk');
    expect(fk!.column).toBe('resolved_decision_id');
    const sql = truncateSql();
    const drop = sql.indexOf('ALTER TABLE "public"."promotion_candidates" DROP CONSTRAINT "promotion_candidates_decision_fk";');
    const truncate = sql.indexOf('TRUNCATE TABLE');
    const add = sql.indexOf('ALTER TABLE "public"."promotion_candidates" ADD CONSTRAINT "promotion_candidates_decision_fk"');
    expect(drop).toBeGreaterThan(sql.indexOf('BEGIN;'));
    expect(truncate).toBeGreaterThan(drop);
    expect(add).toBeGreaterThan(truncate);
    expect(sql.indexOf('COMMIT;')).toBeGreaterThan(add);
    expect(sql).toContain('FOREIGN KEY ("resolved_decision_id") REFERENCES "public"."promotion_decisions"("id");');
    expect(sql).not.toMatch(/CASCADE/);
    expect(sql).not.toMatch(/DELETE FROM/);
    for (const f of REBUILT_REFERRER_FKS) {
      expect(truncatedPublicTables(), f.references).toContain(f.references);
      expect(contractByName(f.referrer)?.treatment ?? 'rebuilt', f.referrer).toBe('rebuilt');
    }
    // The constraint name and column are pinned to the migration that created them.
    const migrations = readdirSync(join(process.cwd(), 'src', 'db', 'migrations'))
      .filter((f) => f.endsWith('.sql'))
      .map((f) => readFileSync(join(process.cwd(), 'src', 'db', 'migrations', f), 'utf8'))
      .join('\n');
    expect(migrations).toMatch(/promotion_candidates_decision_fk\s+FOREIGN KEY \(resolved_decision_id\)\s+REFERENCES promotion_decisions\(id\)/);
  });

  it('re-syncs identity sequences of exactly the reinstated tables', () => {
    const sql = resyncIdentitySql();
    for (const name of reinstatedPublicTables()) expect(sql).toContain(`'${name}'`);
    expect(sql).not.toContain("'auth_sessions'");
    expect(sql).toContain('setval');
    expect(sql).toContain("attidentity <> ''");
    // AFLDB-ISSUE-452: past every deleted account too, whose number only auth_actors still holds; after the generic loop.
    expect(sql).toMatch(/END LOOP;[\s\S]*max\(id\) FROM public\.auth_actors[\s\S]*setval\(pg_get_serial_sequence\('public\.auth_users', 'id'\), mx \+ 1, false\)/);
  });

  it('writes an explicit cutover marker that names what was reinstated, reset and left as a gap', () => {
    const sql = auditMarkerSql({
      candidate: 'afldb_prod_candidate_20260905', oldDatabase: 'afldb_prod',
      preCutoverDump: "/home/arm/backups/afldb/afldb_prod-2026.dump", rebuiltDump: "it's.dump",
    });
    expect(sql).toContain('INSERT INTO auth_audit_log');
    expect(sql).toContain("'database.promoted'");
    expect(sql).toContain("'afldb_prod_candidate_20260905'");
    expect(sql).toContain("'it''s.dump'");
    expect(sql).toContain("'auth_users'");
    expect(sql).toContain("'auth_sessions'");
    expect(sql).toContain('promotion_decisions: reset');
    expect(sql).toMatch(/actor_user_id[\s\S]*NULL/);
  });

  it('emits one single-transaction data-only pg_restore per reinstated table, in order, plus the AFLW schema', () => {
    const plan = reinstatePlan({ candidate: 'afldb_prod_candidate_x', oldDatabase: 'afldb_prod', preCutoverDump: '/backups/pre.dump', rebuiltDump: '/backups/rebuilt.dump' });
    const publicTables = [...plan.matchAll(/--exit-on-error --table=([a-z_]+)/g)].map((m) => m[1]);
    // AFLDB-ISSUE-151: the staged tables have no plain restore line; every other reinstated
    // table does, in the plan's order (direct, then the staged tables' dependants).
    const groups = reinstateGroups();
    expect(publicTables).toEqual([...groups.direct, ...groups.dependants]);
    expect([...publicTables, ...groups.staged].sort()).toEqual([...reinstatedPublicTables()].sort());
    // AFLDB-ISSUE-139 Phase 4E-2: `--schema=staging_aflw` alone restores in TOC (alphabetical)
    // order and the single transaction dies on fixtures -> seasons. One line per table, in
    // the contract's FK order, and every table of migration 025's schema is listed exactly once.
    const schemaTables = [...plan.matchAll(/--schema=staging_aflw --table=([a-z_]+)/g)].map((m) => m[1]);
    expect(plan).not.toMatch(/--schema=staging_aflw "/);
    expect(schemaTables).toEqual(reinstatedSchemaTables().map((t) => t.table));
    const migration025 = readFileSync(join(process.cwd(), 'src', 'db', 'migrations', '025_staging_aflw.sql'), 'utf8');
    const created = [...migration025.matchAll(/CREATE TABLE staging_aflw\.([a-z_]+)/g)].map((m) => m[1]);
    expect([...schemaTables].sort()).toEqual([...new Set(created)].sort());
    // Every referenced table precedes its referrer in the plan.
    const migrationDependencies: string[] = [];
    for (const m of migration025.matchAll(/CREATE TABLE staging_aflw\.([a-z_]+)([\s\S]*?)\);/g)) {
      const referrer = m[1];
      for (const ref of m[2].matchAll(/REFERENCES staging_aflw\.([a-z_]+)/g)) {
        migrationDependencies.push(`${referrer}->${ref[1]}`);
        expect(schemaTables.indexOf(ref[1]), `${referrer} -> ${ref[1]}`).toBeLessThan(schemaTables.indexOf(referrer));
      }
    }
    const schemaContract = PROMOTION_CONTRACT.find((t) => t.schema === 'staging_aflw')!;
    const declaredDependencies = (schemaContract.tableDependencies ?? [])
      .flatMap((dependency) => dependency.dependsOn.map((parent) => `${dependency.table}->${parent}`));
    expect([...declaredDependencies].sort()).toEqual([...new Set(migrationDependencies)].sort());
    // …plus one single-transaction load per staged table (AFLDB-ISSUE-151).
    expect((plan.match(/--single-transaction/g) ?? []).length)
      .toBe(publicTables.length + schemaTables.length + groups.staged.length);
    expect(plan).toContain('--data-only');
    expect(plan).toContain('privileges.sql');
    expect(plan).toContain('--phase candidate');
    expect(plan).not.toMatch(/postgres(ql)?:\/\//);
  });

  it('the generated plan restores the migration-080 corpus, in order', () => {
    const plan = reinstatePlan({
      candidate: 'afldb_prod_candidate_x', oldDatabase: 'afldb_prod',
      preCutoverDump: '/backups/pre.dump', rebuiltDump: '/backups/rebuilt.dump',
    });
    const tables = [...plan.matchAll(/--exit-on-error --table=([a-z_]+)/g)].map((m) => m[1]);
    // AFLDB-ISSUE-151: external_grid_sources is STAGED, never plainly restored into public;
    // its two dependants are restored only after the promotion, in FK order.
    expect(tables).not.toContain('external_grid_sources');
    expect(tables).toContain('external_grids');
    expect(tables).toContain('external_grid_axes');
    expect(tables.indexOf('external_grid_axes')).toBeGreaterThan(tables.indexOf('external_grids'));
    const promote = plan.indexOf('-f promotion-promote-staged.sql');
    expect(promote).toBeGreaterThan(0);
    expect(plan.indexOf('--exit-on-error --table=external_grids ')).toBeGreaterThan(promote);
    expect(plan.indexOf('--table=external_grid_sources -f - ')).toBeLessThan(promote);
  });

  it('validates the complete generated plan before it can be written', () => {
    for (const environment of ['prod', 'dev'] as const) {
      const artifacts = generatedPlanArtifacts(environment);
      expect(promotionContractProblems()).toEqual([]);
      expect(promotionPlanProblems(artifacts, environment)).toEqual([]);
      expect(() => assertPromotionPlanCoherent(artifacts, environment)).not.toThrow();
    }
  });

  it('refuses DELETE substitution and an incomplete or misordered FK lifecycle', () => {
    const artifacts = generatedPlanArtifacts();
    const deleteSubstitution = {
      ...artifacts,
      truncate: artifacts.truncate.replace('TRUNCATE TABLE\n  ', 'DELETE FROM\n  '),
    };
    expect(() => assertPromotionPlanCoherent(deleteSubstitution))
      .toThrow(/substitutes DELETE/);

    const fk = REBUILT_REFERRER_FKS[0];
    const addText = `ALTER TABLE "public"."${fk.referrer}" ADD CONSTRAINT "${fk.constraint}"`;
    const addStart = artifacts.truncate.indexOf(addText);
    const addEnd = artifacts.truncate.indexOf(';', addStart) + 1;
    const missingAdd = {
      ...artifacts,
      truncate: artifacts.truncate.slice(0, addStart) + artifacts.truncate.slice(addEnd),
    };
    expect(() => assertPromotionPlanCoherent(missingAdd)).toThrow(/exactly one DROP and one ADD/);

    const addBlock = artifacts.truncate.slice(addStart, addEnd);
    const withoutAdd = artifacts.truncate.slice(0, addStart) + artifacts.truncate.slice(addEnd);
    const beforeTruncate = withoutAdd.indexOf('TRUNCATE TABLE');
    const earlyAdd = {
      ...artifacts,
      truncate: withoutAdd.slice(0, beforeTruncate) + addBlock + '\n' + withoutAdd.slice(beforeTruncate),
    };
    expect(() => assertPromotionPlanCoherent(earlyAdd)).toThrow(/BEGIN -> DROP -> TRUNCATE -> ADD -> COMMIT/);
  });

  it('refuses staging_aflw TOC/alphabetical restore and unsafe whole-schema fallback', () => {
    const artifacts = generatedPlanArtifacts();
    const perTableTruncate = artifacts.truncate.replace(
      "EXECUTE 'TRUNCATE TABLE ' || tabs || ' RESTART IDENTITY'",
      "EXECUTE format('TRUNCATE TABLE staging_aflw.%I RESTART IDENTITY', tablename)",
    );
    expect(() => assertPromotionPlanCoherent({ ...artifacts, truncate: perTableTruncate }))
      .toThrow(/not one FK-safe schema\/table-group statement/);
    const swapped = artifacts.reinstate
      .replace('--schema=staging_aflw --table=seasons', '--schema=staging_aflw --table=__first__')
      .replace('--schema=staging_aflw --table=fixtures', '--schema=staging_aflw --table=seasons')
      .replace('--schema=staging_aflw --table=__first__', '--schema=staging_aflw --table=fixtures');
    expect(() => assertPromotionPlanCoherent({ ...artifacts, reinstate: swapped }))
      .toThrow(/staging_aflw restore order/);
    expect(() => assertPromotionPlanCoherent({
      ...artifacts, reinstate: `${artifacts.reinstate}\npg_restore --schema=staging_aflw "x.dump"\n`,
    })).toThrow(/whole-schema\/TOC order/);
  });

  // AFLDB-ISSUE-322. brownlow_correction_receipts (migration 116) is reinstated production audit
  // state whose statement trigger refuses TRUNCATE even when empty. It stays in the contract, the
  // freeze set and the reinstate list, is left out of the one TRUNCATE statement, and the
  // transaction instead locks it and refuses unless the candidate copy is already empty. The
  // trigger is never bypassed, disabled or altered; rows are only ever restored into it.
  describe('AFLDB-ISSUE-322 — brownlow_correction_receipts is reinstated, locked and asserted empty, never truncated', () => {
    const RECEIPTS = 'brownlow_correction_receipts';
    const QUOTED = '"public"."brownlow_correction_receipts"';
    const { lock: LOCK, assertion: ASSERTION } = emptyAssertionSql(EMPTY_ASSERTED_TABLES[0]);
    const refusals = (artifacts: ReturnType<typeof generatedPlanArtifacts>, environment: 'prod' | 'dev' = 'prod') =>
      promotionPlanProblems(artifacts, environment).join('\n');

    it('is classified exactly as the owner decided (reinstate, operations, production-only, equal, order 20)', () => {
      const t = contractByName(RECEIPTS)!;
      expect(t, 'brownlow_correction_receipts must have an explicit treatment').toBeDefined();
      expect(t).toMatchObject({
        schema: 'public', category: 'operations', productionOnly: true, treatment: 'reinstate', compare: 'equal', order: 20,
      });
      expect(t.restoreAfter).toBeUndefined();
      expect(t.footballRefs).toBeUndefined();
      expect(t.historicalOnly).toBeUndefined();
      expect(t.note).toContain('AFLDB-ISSUE-322');
      for (const environment of ['prod', 'dev'] as const) {
        expect(reinstatedPublicTables(environment), environment).toContain(RECEIPTS);
        expect(effectiveTreatment(t, environment), environment).toBe('reinstate');
        expect(effectiveCompare(t, environment), environment).toBe('equal');
      }
    });

    it('keeps truncatedPublicTables() unchanged and drops the table only from the TRUNCATE statement list', () => {
      expect(truncatedPublicTables()).toContain(RECEIPTS);
      expect(truncateStatementTables()).not.toContain(RECEIPTS);
      expect(truncatedPublicTables().filter((name) => !truncateStatementTables().includes(name))).toEqual([RECEIPTS]);
      expect(truncateStatementTables()).toEqual(truncatedPublicTables().filter((name) => name !== RECEIPTS));
    });

    it('the empty-asserted list is closed and pinned to the migration that created table and trigger', () => {
      expect(EMPTY_ASSERTED_TABLES.map((entry) => entry.table)).toEqual([RECEIPTS]);
      const [entry] = EMPTY_ASSERTED_TABLES;
      expect(entry).toMatchObject({ migration: '116', trigger: 'brownlow_receipt_immutable' });
      const migration = readFileSync(join(MIGRATIONS, '116_brownlow_correction_receipts.sql'), 'utf8');
      expect(migration).toContain(`CREATE TABLE ${RECEIPTS} (`);
      expect(migration).toMatch(/CREATE TRIGGER brownlow_receipt_immutable BEFORE UPDATE OR DELETE OR TRUNCATE\s+ON brownlow_correction_receipts FOR EACH STATEMENT/);
    });

    it('cannot drift: an empty-asserted table must be a reinstated public contract table', () => {
      expect(promotionContractProblems()).toEqual([]);
      const missing = PROMOTION_CONTRACT.filter((t) => t.name !== RECEIPTS);
      expect(promotionContractProblems(missing).join('\n'))
        .toContain(`public.${RECEIPTS} is declared empty-asserted but is not a public contract table`);
      const reset = PROMOTION_CONTRACT.map((t) => (t.name === RECEIPTS ? { ...t, treatment: 'reset' as const, compare: 'zero' as const } : t));
      expect(promotionContractProblems(reset).join('\n'))
        .toContain(`public.${RECEIPTS} is declared empty-asserted but is not reinstated`);
      const twice = [...EMPTY_ASSERTED_TABLES, ...EMPTY_ASSERTED_TABLES];
      expect(promotionContractProblems(PROMOTION_CONTRACT, REBUILT_REFERRER_FKS, twice).join('\n'))
        .toContain(`public.${RECEIPTS} is declared empty-asserted more than once`);
    });

    it('locks the table and asserts it empty after BEGIN and before any destructive statement', () => {
      const sql = truncateSql();
      expect(sql).toContain(LOCK);
      expect(sql).toContain(ASSERTION);
      expect(LOCK).toBe(`LOCK TABLE ${QUOTED} IN ACCESS EXCLUSIVE MODE;`);
      expect(ASSERTION).toContain(`IF EXISTS (SELECT 1 FROM ${QUOTED}) THEN`);
      expect(ASSERTION).toContain('AFLDB-ISSUE-322');
      expect(ASSERTION).toMatch(/is not empty;.*nothing was emptied/s);
      const at = {
        begin: sql.indexOf('BEGIN;'), lock: sql.indexOf(LOCK), assertion: sql.indexOf(ASSERTION),
        drop: sql.indexOf('DROP CONSTRAINT'), truncate: sql.indexOf('TRUNCATE TABLE'), commit: sql.lastIndexOf('COMMIT;'),
      };
      expect(at.begin).toBeGreaterThanOrEqual(0);
      expect(at.lock).toBeGreaterThan(at.begin);
      expect(at.assertion).toBeGreaterThan(at.lock);
      expect(at.drop).toBeGreaterThan(at.assertion);
      expect(at.truncate).toBeGreaterThan(at.drop);
      expect(at.commit).toBeGreaterThan(at.truncate);
      // each appears exactly once: the receipts table is named only in the LOCK and the assertion
      expect(sql.split(LOCK)).toHaveLength(2);
      expect(sql.split(ASSERTION)).toHaveLength(2);
      expect(sql.split(QUOTED)).toHaveLength(3);
      const statement = sql.slice(at.truncate, sql.indexOf('RESTART IDENTITY;', at.truncate));
      expect(statement).not.toContain(RECEIPTS);
    });

    it('never bypasses the trigger: the generated SQL has none of the forbidden constructs', () => {
      const sql = truncateSql();
      expect(sql).not.toMatch(/session_replication_role/i);
      expect(sql).not.toMatch(/DISABLE\s+TRIGGER|ENABLE\s+(?:REPLICA\s+|ALWAYS\s+)?TRIGGER|DROP\s+TRIGGER/i);
      expect(sql).not.toMatch(/ALTER\s+TABLE\s+"public"\."brownlow_correction_receipts"/);
      expect(sql).not.toMatch(/DELETE\s+FROM/i);
      expect(sql).not.toMatch(/\bCASCADE\b/i);
      // the added text itself carries none of the substrings the validator refuses elsewhere
      for (const text of [LOCK, ASSERTION]) {
        for (const word of ['TRUNCATE TABLE', 'RESTART IDENTITY;', 'DELETE FROM', 'CASCADE', 'session_replication_role', 'DISABLE TRIGGER', 'ALTER TABLE']) {
          expect(text, word).not.toMatch(new RegExp(word, 'i'));
        }
      }
      // TRUNCATE TABLE appears only in the public statement and the staging_aflw schema block
      expect(sql.split('TRUNCATE TABLE')).toHaveLength(3);
      expect(sql.indexOf('TRUNCATE TABLE')).toBeGreaterThan(sql.indexOf(ASSERTION));
    });

    it('the complete generated plan validates in both environments', () => {
      for (const environment of ['prod', 'dev'] as const) {
        expect(promotionPlanProblems(generatedPlanArtifacts(environment), environment)).toEqual([]);
      }
    });

    it('refuses a plan that re-adds the table to the TRUNCATE list', () => {
      const artifacts = generatedPlanArtifacts();
      const readded = artifacts.truncate.replace('TRUNCATE TABLE\n  ', `TRUNCATE TABLE\n  ${QUOTED},\n  `);
      expect(readded).not.toBe(artifacts.truncate);
      expect(refusals({ ...artifacts, truncate: readded })).toContain(`names empty-asserted ${QUOTED} in the public TRUNCATE`);
      expect(() => assertPromotionPlanCoherent({ ...artifacts, truncate: readded })).toThrow(PromotionRefused);
    });

    it('refuses a plan missing the LOCK, missing the assertion, or carrying either twice', () => {
      const artifacts = generatedPlanArtifacts();
      expect(refusals({ ...artifacts, truncate: artifacts.truncate.replace(LOCK, '') }))
        .toContain(`exactly one LOCK of empty-asserted ${QUOTED}`);
      expect(refusals({ ...artifacts, truncate: artifacts.truncate.replace(ASSERTION, '') }))
        .toContain(`exactly one emptiness assertion of ${QUOTED}`);
      // function replacers throughout: the assertion contains `$$`, which String.replace would collapse
      expect(refusals({ ...artifacts, truncate: artifacts.truncate.replace(ASSERTION, () => `${ASSERTION}\n${ASSERTION}`) }))
        .toContain(`exactly one emptiness assertion of ${QUOTED}`);
      expect(refusals({ ...artifacts, truncate: artifacts.truncate.replace(LOCK, `${LOCK}\n${LOCK}`) }))
        .toContain(`exactly one LOCK of empty-asserted ${QUOTED}`);
    });

    it('refuses the assertion before the LOCK, and either one after the TRUNCATE', () => {
      const artifacts = generatedPlanArtifacts();
      const ordered = `empty-assertion lifecycle for ${QUOTED} is not ordered BEGIN -> LOCK -> assertion -> destructive work`;
      const swapped = artifacts.truncate.replace(`${LOCK}\n${ASSERTION}`, () => `${ASSERTION}\n${LOCK}`);
      expect(swapped).not.toBe(artifacts.truncate);
      expect(refusals({ ...artifacts, truncate: swapped })).toContain(ordered);
      const without = artifacts.truncate.replace(`${LOCK}\n${ASSERTION}`, '');
      const late = without.replace('COMMIT;', () => `${LOCK}\n${ASSERTION}\n\nCOMMIT;`);
      expect(refusals({ ...artifacts, truncate: late })).toContain(ordered);
      // after the rebuilt-referrer constraint drop (destructive work) but before the TRUNCATE is also refused
      const afterDrop = without.replace('TRUNCATE TABLE\n  ', () => `${LOCK}\n${ASSERTION}\nTRUNCATE TABLE\n  `);
      expect(afterDrop).not.toBe(without);
      expect(refusals({ ...artifacts, truncate: afterDrop })).toContain(ordered);
    });

    it('refuses SET session_replication_role and any DISABLE TRIGGER or ALTER TABLE on the table', () => {
      const artifacts = generatedPlanArtifacts();
      const bypass = 'truncate lifecycle bypasses a trigger or the session replication role';
      const replica = artifacts.truncate.replace('BEGIN;', 'BEGIN;\nSET session_replication_role = replica;');
      expect(refusals({ ...artifacts, truncate: replica })).toContain(bypass);
      const disable = artifacts.truncate.replace('BEGIN;', `BEGIN;\nALTER TABLE ${QUOTED} DISABLE TRIGGER ALL;`);
      expect(refusals({ ...artifacts, truncate: disable })).toContain(bypass);
      expect(refusals({ ...artifacts, truncate: disable })).toContain(`truncate lifecycle alters empty-asserted ${QUOTED}`);
      const alter = artifacts.truncate.replace('BEGIN;', `BEGIN;\nALTER TABLE ${QUOTED} ADD COLUMN extra text;`);
      expect(refusals({ ...artifacts, truncate: alter })).toContain(`truncate lifecycle alters empty-asserted ${QUOTED}`);
      for (const bad of [replica, disable, alter]) {
        expect(() => assertPromotionPlanCoherent({ ...artifacts, truncate: bad })).toThrow(PromotionRefused);
      }
    });

    it('refuses any generated file that truncates, deletes from or updates the table', () => {
      const artifacts = generatedPlanArtifacts();
      const phrase = `truncates, deletes from or updates empty-asserted ${QUOTED}`;
      const mutations = [
        `\nDELETE FROM ${QUOTED};\n`,
        `\nUPDATE ${QUOTED} SET result = '{}'::jsonb;\n`,
        `\nTRUNCATE ${QUOTED};\n`,
      ];
      for (const file of ['truncate', 'resyncIdentity', 'auditMarker', 'stage', 'promoteStaged'] as const) {
        for (const mutation of mutations) {
          const text = file === 'truncate'
            ? artifacts.truncate.replace('COMMIT;', () => `${mutation}COMMIT;`)
            : `${artifacts[file]}${mutation}`;
          expect(refusals({ ...artifacts, [file]: text }), `${file}: ${mutation.trim()}`).toContain(`${file} ${phrase}`);
        }
      }
    });

    it('refuses a reinstate transcript that drops, duplicates or loosens the data-only restore', () => {
      const artifacts = generatedPlanArtifacts();
      const head = 'pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \\';
      const line = `           --single-transaction --exit-on-error --table=${RECEIPTS} '/backups/pre.dump'`;
      expect(artifacts.reinstate).toContain(`${head}\n${line}\n`);
      const exactlyOnce = `reinstate must restore empty-asserted ${QUOTED} exactly once with the plain data-only pg_restore line`;
      expect(refusals({ ...artifacts, reinstate: artifacts.reinstate.replace(`${head}\n${line}\n`, '') })).toContain(exactlyOnce);
      expect(refusals({ ...artifacts, reinstate: artifacts.reinstate.replace(`${head}\n${line}\n`, `${head}\n${line}\n${head}\n${line}\n`) }))
        .toContain(exactlyOnce);
      expect(refusals({ ...artifacts, reinstate: artifacts.reinstate.replace(line, `${line} --clean`) })).toContain(exactlyOnce);
      expect(refusals({ ...artifacts, reinstate: artifacts.reinstate.replace(head, 'pg_restore --dbname="$CANDIDATE_DSN" --clean --data-only --no-owner --no-privileges \\') }))
        .toContain('reinstate drops or recreates objects (--clean/--create)');
      expect(refusals({ ...artifacts, reinstate: artifacts.reinstate.replace(line, `${line} --disable-triggers`) }))
        .toContain('reinstate bypasses or weakens a constraint');
    });

    it('the reinstate plan restores the table data-only, once, after the empty-asserting truncate and before any resync', () => {
      for (const environment of ['prod', 'dev'] as const) {
        const { reinstate } = generatedPlanArtifacts(environment);
        const restores = reinstate.split('\n').filter((line) => line.includes(`--table=${RECEIPTS}`));
        expect(restores, environment).toEqual([
          `           --single-transaction --exit-on-error --table=${RECEIPTS} '/backups/pre.dump'`,
        ]);
        const at = reinstate.indexOf(`--table=${RECEIPTS}`);
        expect(reinstate.indexOf('-f promotion-truncate.sql')).toBeGreaterThan(0);
        expect(at).toBeGreaterThan(reinstate.indexOf('-f promotion-truncate.sql'));
        expect(at).toBeLessThan(reinstate.indexOf('-f promotion-resync-identity.sql'));
        expect(reinstate).not.toMatch(/--disable-triggers|--clean|--create|session_replication_role|DISABLE\s+TRIGGER/i);
      }
    });

    it('the rollback SQL never names the table: it is a terminate and two database renames only', () => {
      const input = { candidate: 'afldb_prod_candidate_x', oldDatabase: 'afldb_prod', preCutoverDump: '/backups/pre.dump', rebuiltDump: '/backups/rebuilt.dump' };
      for (const text of [rollbackSql(input), swapSql(input)]) {
        expect(text).not.toContain(RECEIPTS);
        const statements = text.split('\n').filter((l) => !l.startsWith('--') && !l.startsWith('\\set')).join('\n')
          .split(';').map((s) => s.trim()).filter(Boolean);
        expect(statements).toHaveLength(3);
        expect(statements[0]).toMatch(/^SELECT pg_terminate_backend\(pid\)\s+FROM pg_stat_activity\s+WHERE datname IN \('[^']+', '[^']+'\)\s+AND pid <> pg_backend_pid\(\)$/);
        expect(statements[1]).toMatch(/^ALTER DATABASE "[^"]+" RENAME TO "[^"]+"$/);
        expect(statements[2]).toMatch(/^ALTER DATABASE "[^"]+" RENAME TO "[^"]+"$/);
        expect(text).not.toMatch(/TRUNCATE|DELETE|UPDATE|DROP|session_replication_role|TRIGGER/i);
      }
    });
  });

  it('rejects contradictory dispositions, invalid dependencies and pre-restore FK recreation', () => {
    const duplicate: TableTreatment = {
      ...contractByName('data_edits')!, treatment: 'reset', compare: 'zero',
    };
    expect(promotionContractProblems([...PROMOTION_CONTRACT, duplicate]).join('\n'))
      .toContain('public.data_edits has contradictory duplicate dispositions');

    const badSchema = PROMOTION_CONTRACT.map((table) => table.schema === 'staging_aflw'
      ? { ...table, tables: [...table.tables!].sort() }
      : table);
    expect(promotionContractProblems(badSchema).join('\n'))
      .toContain("staging_aflw.* restore order puts 'fixtures' before required parent 'seasons'");

    const restoreDecisions = PROMOTION_CONTRACT.map((table) => table.name === 'promotion_decisions'
      ? { ...table, treatment: 'reinstate' as const, compare: 'equal' as const }
      : table);
    expect(promotionContractProblems(restoreDecisions).join('\n'))
      .toContain('targets restored data, but this lifecycle recreates before restore');
  });

  // AFLDB-ISSUE-141. The plan is environment-aware, and `prod` output is byte-identical to
  // what it was before the environment existed.
  it('generates the same production plan as before, and a DEV plan only when asked', () => {
    const base = {
      oldDatabase: 'afldb_prod', preCutoverDump: '/backups/pre.dump', rebuiltDump: '/backups/rebuilt.dump',
    };
    const prod = reinstatePlan({ ...base, candidate: 'afldb_prod_candidate_x' });
    expect(prod).toBe(reinstatePlan({ ...base, candidate: 'afldb_prod_candidate_x', environment: 'prod' }));
    expect(prod).toContain('PROD (afldb-prod)');
    expect(prod).not.toContain('--environment');

    const dev = reinstatePlan({
      candidate: 'afldb_dev_candidate_x', oldDatabase: 'afldb_dev',
      preCutoverDump: '/backups/pre.dump', rebuiltDump: '/backups/rebuilt.dump', environment: 'dev',
    });
    expect(dev).toContain('DEV (streamanator)');
    expect(dev).toContain('--environment dev');
    expect(dev).not.toContain('afldb-prod');
    // Same contract, same order: dev is a name shape, not a different plan — except for the
    // tables AFLDB-ISSUE-143 withholds there, which the dev list itself accounts for, and the
    // staged tables (AFLDB-ISSUE-151), which have no plain restore line in either environment.
    const devGroups = reinstateGroups('dev');
    expect([...dev.matchAll(/--exit-on-error --table=([a-z_]+)/g)].map((m) => m[1]))
      .toEqual([...devGroups.direct, ...devGroups.dependants]);
    expect(devGroups.staged).toEqual(reinstateGroups('prod').staged);
  });

  it('names the environment in the audit marker, defaulting to production', () => {
    const prod = auditMarkerSql({ candidate: 'c', oldDatabase: 'o', preCutoverDump: 'p', rebuiltDump: 'r' });
    expect(prod).toContain("'operator: production promotion (AFLDB-ISSUE-125)'");
    expect(prod).toContain("'environment', 'prod'");
    const dev = auditMarkerSql({
      candidate: 'c', oldDatabase: 'o', preCutoverDump: 'p', rebuiltDump: 'r', environment: 'dev',
    });
    expect(dev).toContain("'operator: dev promotion (AFLDB-ISSUE-125)'");
    expect(dev).toContain("'environment', 'dev'");
  });

  it('quotes every database identifier in generated swap and rollback SQL', () => {
    const input = {
      candidate: 'afldb_dev_candidate_20260906-112500', oldDatabase: 'afldb_dev',
      preCutoverDump: '/home/arm/example.dump', rebuiltDump: '/home/arm/rebuilt.dump',
      environment: 'dev' as const,
    };
    expect(quoteIdent('afldb_dev_pre_rebuild_20260906-112500'))
      .toBe('"afldb_dev_pre_rebuild_20260906-112500"');
    expect(quoteIdent('a"b')).toBe('"a""b"');
    const swap = swapSql(input);
    expect(swap).toContain('ALTER DATABASE "afldb_dev" RENAME TO "afldb_dev_pre_rebuild_20260906-112500";');
    expect(swap).toContain('ALTER DATABASE "afldb_dev_candidate_20260906-112500" RENAME TO "afldb_dev";');
    const rollback = rollbackSql(input);
    expect(rollback).toContain('ALTER DATABASE "afldb_dev" RENAME TO "afldb_dev_candidate_20260906-112500";');
    expect(rollback).toContain('ALTER DATABASE "afldb_dev_pre_rebuild_20260906-112500" RENAME TO "afldb_dev";');
    expect(`${swap}\n${rollback}`).not.toMatch(/ALTER DATABASE\s+[a-z_0-9-]+\s+RENAME TO\s+[a-z_0-9-]+/i);
  });

  it('writes the quoted hyphen-safe swap and rollback as part of the operator plan', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-promotion-plan-'));
    try {
      const files = writePlan({
        environment: 'dev', plan: true, checklist: false, allowFixtureIdentities: false,
        dsnEnv: 'AFLDB_OWNER_DATABASE_URL', database: 'afldb_dev_candidate_20260906-112500',
        oldDatabase: 'afldb_dev', preCutoverDump: '/home/arm/example.dump',
        rebuiltDump: '/home/arm/rebuilt.dump', planDir: dir,
      });
      expect(files.map((file) => file.split(/[\\/]/).at(-1))).toEqual([
        'promotion-truncate.sql', 'promotion-stage.sql', 'promotion-promote-staged.sql',
        'promotion-resync-identity.sql', 'promotion-audit-marker.sql', 'promotion-reinstate.sh',
        'promotion-swap.sql', 'promotion-rollback.sql',
      ]);
      expect(readFileSync(join(dir, 'promotion-swap.sql'), 'utf8'))
        .toContain('RENAME TO "afldb_dev_pre_rebuild_20260906-112500"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses every plan destination before writing any partial plan', () => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-promotion-plan-'));
    const sentinel = join(dir, 'promotion-rollback.sql');
    try {
      writeFileSync(sentinel, 'operator-owned sentinel\n', 'utf8');
      expect(() => writePlan({
        environment: 'dev', plan: true, checklist: false, allowFixtureIdentities: false,
        dsnEnv: 'AFLDB_OWNER_DATABASE_URL', database: 'afldb_dev_candidate_20260906-112500',
        oldDatabase: 'afldb_dev', preCutoverDump: '/home/arm/example.dump',
        rebuiltDump: '/home/arm/rebuilt.dump', planDir: dir,
      })).toThrow(/refusing to write a partial plan/);
      expect(readdirSync(dir)).toEqual(['promotion-rollback.sql']);
      expect(readFileSync(sentinel, 'utf8')).toBe('operator-owned sentinel\n');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('test-fixture identity predicate', () => {
  const fixtures = [
    'email-intake-test-fixture@afldb.test', 'super@example.test', 'issue-112-club-bf@example.test',
    'admin@example.com', 'them@example.org', 'x@sub.example.net', 'A@EXAMPLE.COM', 'a@foo.invalid',
    'a@localhost', 'a@b.localhost', 'a@corp.example', 'a@x.test.', 'nobody', '@x.com', 'a@', 'a@.', '',
  ];
  const real = [
    'someone@gmail.com', 'ops@afldb.com', 'x@testing.com', 'x@example.community', 'x@mytest.io',
    'a@example.co.uk', 'a@test.example.com.au', 'a@localhost.com', 'a@invalid.org',
  ];

  it('refuses every reserved-domain or malformed address', () => {
    for (const email of fixtures) expect(isTestFixtureEmail(email), email).toBe(true);
  });

  it('accepts real-world addresses, including ones that merely contain the word test', () => {
    for (const email of real) expect(isTestFixtureEmail(email), email).toBe(false);
  });

  it('covers the whole reserved set', () => {
    expect([...RESERVED_TEST_TLDS].sort()).toEqual(['example', 'invalid', 'localhost', 'test']);
    expect([...RESERVED_EXAMPLE_DOMAINS].sort()).toEqual(['example.com', 'example.net', 'example.org']);
  });

  it('the SQL form is generated from the same sets and agrees with the TypeScript form', () => {
    for (const tld of RESERVED_TEST_TLDS) expect(TEST_FIXTURE_EMAIL_SQL).toContain(tld);
    for (const d of RESERVED_EXAMPLE_DOMAINS) expect(TEST_FIXTURE_EMAIL_SQL).toContain(d.replace('.', '\\.'));
    expect(TEST_FIXTURE_EMAIL_SQL).toContain("split_part(email, '@', 2)");

    // Emulate the SQL predicate in JS from the very regexes it carries.
    const patterns = [...TEST_FIXTURE_EMAIL_SQL.matchAll(/~ '([^']+)'/g)].map((m) => new RegExp(m[1]));
    expect(patterns).toHaveLength(2);
    const sqlPredicate = (email: string): boolean => {
      const pos = email.indexOf('@') + 1; // position() is 1-based, 0 when absent
      if (pos <= 1 || pos === email.length) return true;
      const domain = email.split('@')[1].toLowerCase().replace(/\.+$/, '');
      if (domain === '') return true;
      return patterns.some((p) => p.test(domain));
    };
    for (const email of [...fixtures, ...real]) {
      expect(sqlPredicate(email), email).toBe(isTestFixtureEmail(email));
    }
  });

  it('checks every table that stores an access-granting email', () => {
    expect([...EMAIL_BEARING_TABLES].sort()).toEqual(
      ['admin_invites', 'auth_users', 'beta_allowed_emails', 'beta_join_requests', 'beta_login_tokens']);
    for (const t of EMAIL_BEARING_TABLES) expect(contractByName(t), t).toBeDefined();
  });
});

describe('fail-closed classification', () => {
  const contract = publicContractTables().map((t) => t.name);

  it('passes when every public table is in exactly one set', () => {
    const problems = classifyPublicTables([...contract, 'players', 'matches'], ['players', 'matches']);
    expect(problems).toEqual([]);
  });

  it('refuses an unclassified table, a doubly-classified table and a missing one', () => {
    const problems = classifyPublicTables([...contract, 'players', 'brand_new_table'], ['players', 'auth_users']);
    expect(problems).toContainEqual({ kind: 'unclassified', table: 'brand_new_table' });
    expect(problems).toContainEqual({ kind: 'both', table: 'auth_users' });
    const missing = classifyPublicTables(contract.filter((n) => n !== 'site_media'), []);
    expect(missing).toContainEqual({ kind: 'missing', table: 'site_media' });
  });
});

describe('database-name contract', () => {
  it('binds each phase to one database shape', () => {
    expect(() => assertDatabaseForPhase('source', 'afldb_test')).not.toThrow();
    expect(() => assertDatabaseForPhase('source', 'afldb_prod')).toThrow(PromotionRefused);
    expect(() => assertDatabaseForPhase('pre-cutover', 'afldb_prod')).not.toThrow();
    expect(() => assertDatabaseForPhase('production', 'afldb_prod')).not.toThrow();
    expect(() => assertDatabaseForPhase('production', 'afldb_dev')).toThrow(PromotionRefused);
    expect(() => assertDatabaseForPhase('production', `${CANDIDATE_PREFIX}20260905`)).toThrow(PromotionRefused);
    expect(() => assertDatabaseForPhase('candidate', `${CANDIDATE_PREFIX}20260905`)).not.toThrow();
    expect(() => assertDatabaseForPhase('restored', `${CANDIDATE_PREFIX}20260905-1200`)).not.toThrow();
    expect(() => assertDatabaseForPhase('candidate', 'afldb_prod')).toThrow(/never a candidate/);
    expect(() => assertDatabaseForPhase('candidate', CANDIDATE_PREFIX)).toThrow(PromotionRefused);
    expect(() => assertDatabaseForPhase('candidate', 'afldb_test')).toThrow(PromotionRefused);
    expect(() => assertDatabaseForPhase('source', 'afldb_test; DROP')).toThrow(PromotionRefused);
  });

  it('AFLDB-ISSUE-237 §6.3 — dev-regeneration-census is DEV-only and inspects the live DEV database', () => {
    expect(() => assertDatabaseForPhase('dev-regeneration-census', 'afldb_dev', 'dev')).not.toThrow();
    expect(() => assertDatabaseForPhase('dev-regeneration-census', 'afldb_dev', 'prod'))
      .toThrow(/DEV-only/);
    expect(() => assertDatabaseForPhase('dev-regeneration-census', 'afldb_prod', 'dev'))
      .toThrow(PromotionRefused);
    expect(PHASES).toContain('dev-regeneration-census');
  });

  it('the old database is production or a kept pre-rebuild copy', () => {
    expect(() => assertOldDatabaseName('afldb_prod')).not.toThrow();
    expect(() => assertOldDatabaseName(`${PRE_REBUILD_PREFIX}20260905`)).not.toThrow();
    expect(() => assertOldDatabaseName(PRE_REBUILD_PREFIX)).toThrow(PromotionRefused);
    expect(() => assertOldDatabaseName('afldb_test')).toThrow(PromotionRefused);
    expect(() => assertOldDatabaseName('afldb_dev')).toThrow(PromotionRefused);
  });

  // AFLDB-ISSUE-141. The environment is an explicit descriptor, never a deduction from the
  // name offered. The matrix below is the whole safety property: one more accepted shape per
  // phase, and every refusal that existed before still refuses.
  it('defaults to production, and production behaviour is unchanged without the flag', () => {
    expect(DEFAULT_ENVIRONMENT).toBe('prod');
    expect([...ENVIRONMENTS].sort()).toEqual(['dev', 'prod']);
    const prod = environmentNames();
    expect(prod).toMatchObject({
      environment: 'prod', live: 'afldb_prod', source: 'afldb_test',
      candidatePrefix: CANDIDATE_PREFIX, preRebuildPrefix: PRE_REBUILD_PREFIX,
    });
    expect(environmentNames('prod')).toEqual(prod);
    // Every no-environment call site keeps the production contract.
    expect(() => assertDatabaseForPhase('production', 'afldb_prod')).not.toThrow();
    expect(() => assertDatabaseForPhase('production', 'afldb_dev')).toThrow(PromotionRefused);
    expect(() => assertOldDatabaseName('afldb_prod')).not.toThrow();
    expect(() => assertOldDatabaseName('afldb_dev')).toThrow(PromotionRefused);
  });

  it('accepts the dev shapes only under --environment dev, with the same fail-closed matrix', () => {
    const dev = environmentNames('dev');
    expect(dev).toMatchObject({
      environment: 'dev', live: 'afldb_dev', source: 'afldb_test',
      candidatePrefix: 'afldb_dev_candidate_', preRebuildPrefix: 'afldb_dev_pre_rebuild_',
    });

    // Source: the rebuild target is afldb_test in both environments — db:test:rebuild
    // accepts no other name — so this phase is deliberately identical.
    expect(() => assertDatabaseForPhase('source', 'afldb_test', 'dev')).not.toThrow();
    expect(() => assertDatabaseForPhase('source', 'afldb_dev', 'dev')).toThrow(PromotionRefused);

    // Live phases.
    for (const phase of ['pre-cutover', 'production'] as const) {
      expect(() => assertDatabaseForPhase(phase, 'afldb_dev', 'dev')).not.toThrow();
      expect(() => assertDatabaseForPhase(phase, 'afldb_prod', 'dev')).toThrow(PromotionRefused);
      expect(() => assertDatabaseForPhase(phase, 'afldb_dev', 'prod')).toThrow(PromotionRefused);
    }

    // Candidate phases: a dev candidate under dev, and nothing else.
    for (const phase of ['restored', 'candidate'] as const) {
      expect(() => assertDatabaseForPhase(phase, 'afldb_dev_candidate_20260906', 'dev')).not.toThrow();
      expect(() => assertDatabaseForPhase(phase, 'afldb_dev', 'dev')).toThrow(/never a candidate/);
      expect(() => assertDatabaseForPhase(phase, 'afldb_dev_candidate_', 'dev')).toThrow(PromotionRefused);
      expect(() => assertDatabaseForPhase(phase, 'afldb_prod_candidate_20260906', 'dev')).toThrow(PromotionRefused);
      expect(() => assertDatabaseForPhase(phase, 'afldb_dev_candidate_20260906', 'prod')).toThrow(PromotionRefused);
    }

    // Malformed names are refused before the environment is consulted at all.
    expect(() => assertDatabaseForPhase('source', 'afldb_test; DROP', 'dev')).toThrow(/not a plausible/);
    expect(() => assertDatabaseForPhase('candidate', 'afldb_dev_candidate_x; DROP', 'dev')).toThrow(/not a plausible/);

    // Old-database names, both directions.
    expect(() => assertOldDatabaseName('afldb_dev', 'dev')).not.toThrow();
    expect(() => assertOldDatabaseName('afldb_dev_pre_rebuild_20260906', 'dev')).not.toThrow();
    expect(() => assertOldDatabaseName('afldb_dev_pre_rebuild_', 'dev')).toThrow(PromotionRefused);
    expect(() => assertOldDatabaseName('afldb_prod', 'dev')).toThrow(PromotionRefused);
    expect(() => assertOldDatabaseName('afldb_prod_pre_rebuild_20260906', 'dev')).toThrow(PromotionRefused);
    expect(() => assertOldDatabaseName('afldb_dev_pre_rebuild_20260906', 'prod')).toThrow(PromotionRefused);
    expect(() => assertOldDatabaseName('afldb_test', 'dev')).toThrow(PromotionRefused);
  });

  it('replaces the database name in a DSN and nothing else', () => {
    const dsn = 'postgresql://afldb_owner:s3cret@127.0.0.1:5432/afldb_dev?sslmode=disable';
    const out = withDatabase(dsn, 'afldb_prod_candidate_1');
    expect(out).toBe('postgresql://afldb_owner:s3cret@127.0.0.1:5432/afldb_prod_candidate_1?sslmode=disable');
    expect(databaseOf(out)).toBe('afldb_prod_candidate_1');
    expect(databaseOf(dsn)).toBe('afldb_dev');
    expect(() => withDatabase('mysql://x/y', 'z')).toThrow(PromotionRefused);
    expect(() => withDatabase('not a url', 'z')).toThrow(PromotionRefused);
  });
});

describe('snapshot comparison', () => {
  const snapshot: Snapshot = {
    issue: 'AFLDB-ISSUE-125', database: 'afldb_prod', takenAt: 't',
    counts: { 'public.auth_users': 1, 'public.auth_audit_log': 92, 'public.auth_sessions': 17, 'staging_aflw.matches': 400 },
    superAdmins: 1, fixtureRows: 0,
  };

  it('applies equal / zero / atLeast / any and reports a missing table', () => {
    const findings = compareCounts(snapshot, [
      { table: 'public.auth_users', rule: 'equal' },
      { table: 'public.auth_audit_log', rule: 'atLeast' },
      { table: 'public.auth_sessions', rule: 'zero' },
      { table: 'public.canonical_applications', rule: 'any' },
      { table: 'staging_aflw.matches', rule: 'equal' },
      { table: 'public.site_media', rule: 'equal' },
    ], {
      'public.auth_users': 1, 'public.auth_audit_log': 93, 'public.auth_sessions': 0,
      'public.canonical_applications': 5000, 'staging_aflw.matches': 400,
    });
    expect(findings.map((f) => f.ok)).toEqual([true, true, true, true, true, false]);
    expect(findings[1].detail).toContain('1 row(s) added');
    expect(findings[5].detail).toContain('missing');
  });

  it('fails a reinstated table that lost rows, a reset table that kept rows, and an unknown snapshot key', () => {
    const findings = compareCounts(snapshot, [
      { table: 'public.auth_users', rule: 'equal' },
      { table: 'public.auth_sessions', rule: 'zero' },
      { table: 'public.beta_access_codes', rule: 'equal' },
    ], { 'public.auth_users': 0, 'public.auth_sessions': 17, 'public.beta_access_codes': 1 });
    expect(findings.map((f) => f.ok)).toEqual([false, false, false]);
    expect(findings[2].detail).toBe('not in the snapshot');
  });
});

describe('checker arguments', () => {
  // AFLDB-ISSUE-250: every production phase that reads or replaces the live target needs the freeze.
  const FREEZE = ['--freeze-record', '/home/arm/freeze.json'];
  // AFLDB-ISSUE-252: the source phase judges the target's dependency manifest; no opt-out.
  const SOURCE_GATE = [
    '--target-dependencies', 'a.json', '--target-dependencies-sha256', 'a'.repeat(64),
    '--preparation-record', 'prep.json', '--preparation-record-sha256', 'b'.repeat(64),
    '--source-dependency-proof-out', 'proof.json',
  ];
  const FREEZE_PROD = [...FREEZE, '--old-database', `${PRE_REBUILD_PREFIX}1`];
  it('requires a phase and a database, and binds them', () => {
    expect(() => parseArgs([])).toThrow(/--database is required/);
    expect(() => parseArgs(['--database', 'afldb_prod'])).toThrow(/--phase is required/);
    expect(() => parseArgs(['--phase', 'nope', '--database', 'x'])).toThrow(/Unknown phase/);
    expect(() => parseArgs(['--phase', 'production', '--database', 'afldb_dev'])).toThrow(PromotionRefused);
    const ok = parseArgs(['--phase', 'production', '--database', 'afldb_prod', '--compare', 's.json', '--expect-super-admin', 'ops@afldb.com', ...FREEZE_PROD]);
    expect(ok).toMatchObject({ phase: 'production', database: 'afldb_prod', compare: 's.json', dsnEnv: DEFAULT_DSN_ENV });
  });

  it('takes an environment variable NAME for the DSN, never a DSN', () => {
    expect(() => parseArgs(['--phase', 'source', '--database', 'afldb_test', '--dsn-env', 'postgresql://u:p@h/db']))
      .toThrow(/never a DSN/);
    expect(parseArgs(['--phase', 'source', '--database', 'afldb_test', '--dsn-env', 'AFLDB_TEST_DATABASE_URL', ...SOURCE_GATE]).dsnEnv)
      .toBe('AFLDB_TEST_DATABASE_URL');
  });

  it('scopes the phase-specific flags', () => {
    expect(() => parseArgs(['--phase', 'restored', '--database', `${CANDIDATE_PREFIX}1`])).toThrow(/--old-database/);
    expect(() => parseArgs(['--phase', 'candidate', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod'])).toThrow(/only meaningful/);
    expect(() => parseArgs(['--phase', 'source', '--database', 'afldb_test', '--compare', 's.json'])).toThrow(/only meaningful/);
    expect(() => parseArgs(['--phase', 'production', '--database', 'afldb_prod', '--expect-fingerprint', 'a'.repeat(64)])).toThrow(/only meaningful/);
    expect(() => parseArgs(['--phase', 'source', '--database', 'afldb_test', '--expect-fingerprint', 'zz'])).toThrow(/sha256/);
    expect(() => parseArgs(['--phase', 'production', '--database', 'afldb_prod', '--expect-super-admin', 'nope'])).toThrow(/email/);
    expect(() => parseArgs(['--phase', 'production', '--database', 'afldb_prod', '--bogus'])).toThrow(/Unknown argument/);
    // AFLDB-ISSUE-142: the remap needs both databases, which only `restored` opens.
    expect(() => parseArgs(['--phase', 'candidate', '--database', `${CANDIDATE_PREFIX}1`,
      '--lineage-remap-out', 'remap.sql'])).toThrow(/only meaningful with --phase restored/);
    expect(parseArgs(['--phase', 'restored', '--database', `${CANDIDATE_PREFIX}1`,
      '--old-database', 'afldb_prod', '--lineage-remap-out', 'remap.sql', ...FREEZE]).lineageRemapOut)
      .toBe('remap.sql');
    const restored = parseArgs(['--phase', 'restored', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod', ...FREEZE]);
    expect(restored.oldDatabase).toBe('afldb_prod');
  });

  it('AFLDB-ISSUE-237 — scopes --afl-api-dev-regeneration and --afl-api-supersede-out', () => {
    // --afl-api-dev-regeneration needs --environment dev, in any phase.
    expect(() => parseArgs(['--phase', 'restored', '--database', `${CANDIDATE_PREFIX}1`,
      '--old-database', 'afldb_prod', '--afl-api-dev-regeneration', 'c.json']))
      .toThrow(/DEV-only regeneration classification/);
    // ...and only at --phase restored or --phase dev-regeneration-census.
    const devCandidatePrefix = environmentNames('dev').candidatePrefix;
    expect(() => parseArgs(['--environment', 'dev', '--phase', 'candidate', '--database', `${devCandidatePrefix}1`,
      '--afl-api-dev-regeneration', 'c.json']))
      .toThrow(/only meaningful with --phase restored or --phase dev-regeneration-census/);
    expect(parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', `${devCandidatePrefix}1`,
      '--old-database', 'afldb_dev', '--afl-api-dev-regeneration', 'c.json']).aflApiDevRegeneration)
      .toBe('c.json');
    // dev-regeneration-census REQUIRES the classification file.
    expect(() => parseArgs(['--environment', 'dev', '--phase', 'dev-regeneration-census', '--database', 'afldb_dev']))
      .toThrow(/needs --afl-api-dev-regeneration/);
    expect(parseArgs(['--environment', 'dev', '--phase', 'dev-regeneration-census', '--database', 'afldb_dev',
      '--afl-api-dev-regeneration', 'c.json']).aflApiDevRegeneration).toBe('c.json');

    // --afl-api-supersede-out is restored-only.
    expect(() => parseArgs(['--phase', 'candidate', '--database', `${CANDIDATE_PREFIX}1`,
      '--afl-api-supersede-out', 'e.json']))
      .toThrow(/only meaningful with --phase restored/);
    expect(parseArgs(['--phase', 'restored', '--database', `${CANDIDATE_PREFIX}1`,
      '--old-database', 'afldb_prod', '--afl-api-supersede-out', 'e.json', ...FREEZE]).aflApiSupersedeOut)
      .toBe('e.json');
  });

  // AFLDB-ISSUE-141.
  it('defaults --environment to prod and refuses anything but prod|dev', () => {
    expect(parseArgs(['--phase', 'source', '--database', 'afldb_test', ...SOURCE_GATE]).environment).toBe('prod');
    expect(parseArgs(['--environment', 'prod', '--phase', 'production', '--database', 'afldb_prod', ...FREEZE_PROD]).environment).toBe('prod');
    expect(parseArgs(['--environment', 'dev', '--phase', 'production', '--database', 'afldb_dev']).environment).toBe('dev');
    expect(() => parseArgs(['--environment', 'staging', '--phase', 'source', '--database', 'afldb_test']))
      .toThrow(/Unknown environment/);
    expect(() => parseArgs(['--environment', '--phase'])).toThrow(/needs a value/);
  });

  it('binds each phase to its own environment, in both directions', () => {
    // dev names are refused under the default (prod) contract
    expect(() => parseArgs(['--phase', 'production', '--database', 'afldb_dev'])).toThrow(PromotionRefused);
    expect(() => parseArgs(['--phase', 'candidate', '--database', 'afldb_dev_candidate_1'])).toThrow(PromotionRefused);
    // prod names are refused once dev is stated
    expect(() => parseArgs(['--environment', 'dev', '--phase', 'production', '--database', 'afldb_prod'])).toThrow(PromotionRefused);
    expect(() => parseArgs(['--environment', 'dev', '--phase', 'candidate', '--database', `${CANDIDATE_PREFIX}1`])).toThrow(PromotionRefused);
    expect(() => parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', 'afldb_dev_candidate_1',
      '--old-database', 'afldb_prod'])).toThrow(PromotionRefused);
    // and the dev path works when everything is stated
    const dev = parseArgs(['--environment', 'dev', '--phase', 'restored',
      '--database', 'afldb_dev_candidate_1', '--old-database', 'afldb_dev']);
    expect(dev).toMatchObject({ environment: 'dev', database: 'afldb_dev_candidate_1', oldDatabase: 'afldb_dev' });
  });

  it('offers the fixture-identity acceptance on DEV only, and never by default', () => {
    expect(parseArgs(['--phase', 'production', '--database', 'afldb_prod', ...FREEZE_PROD]).allowFixtureIdentities).toBe(false);
    expect(parseArgs(['--environment', 'dev', '--phase', 'production', '--database', 'afldb_dev']).allowFixtureIdentities)
      .toBe(false);
    const accepted = parseArgs(['--environment', 'dev', '--phase', 'production', '--database', 'afldb_dev',
      '--allow-fixture-identities']);
    expect(accepted.allowFixtureIdentities).toBe(true);
    // Refused under prod — including the implicit prod of no --environment at all, and even
    // in the modes that never consult it, so it can never be silently ignored.
    for (const argv of [
      ['--phase', 'production', '--database', 'afldb_prod', '--allow-fixture-identities'],
      ['--environment', 'prod', '--phase', 'production', '--database', 'afldb_prod', '--allow-fixture-identities'],
      ['--checklist', '--allow-fixture-identities'],
    ]) {
      expect(() => parseArgs(argv), argv.join(' ')).toThrow(/DEV-only/);
    }
  });

  it('the plan needs a candidate, the old database, both dumps and a directory; the checklist needs nothing', () => {
    expect(parseArgs(['--checklist']).checklist).toBe(true);
    expect(() => parseArgs(['--plan', '--database', 'afldb_prod'])).toThrow(/only ever run on a candidate/);
    expect(() => parseArgs(['--plan', '--database', `${CANDIDATE_PREFIX}1`])).toThrow(/--old-database/);
    expect(() => parseArgs(['--plan', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod'])).toThrow(/--pre-cutover-dump/);
    const plan = parseArgs(['--plan', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod',
      '--pre-cutover-dump', '/home/arm/a.dump', '--rebuilt-dump', '/home/arm/b.dump', '--plan-dir', 'out',
      '--freeze-record', '/home/arm/f.json', '--freeze-dump-proof', '/home/arm/p.json']);
    expect(plan).toMatchObject({ plan: true, planDir: 'out', preCutoverDump: '/home/arm/a.dump', rebuiltDump: '/home/arm/b.dump' });
    expect(() => parseArgs(['--plan', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod',
      '--pre-cutover-dump', 'C:/Program Files/Git/home/arm/example.dump',
      '--rebuilt-dump', '/home/arm/b.dump', '--plan-dir', 'out']))
      .toThrow(/MSYS_NO_PATHCONV=1/);
  });

  // AFLDB-ISSUE-141. --plan is the only supported producer of a preservation plan, so its
  // prefix check is the gate that decides whether DEV can be promoted by the procedure at all.
  it('binds --plan to the stated environment candidate prefix', () => {
    const devArgs = ['--plan', '--database', 'afldb_dev_candidate_1', '--old-database', 'afldb_dev',
      '--pre-cutover-dump', '/home/arm/a.dump', '--rebuilt-dump', '/home/arm/b.dump', '--plan-dir', 'out'];
    expect(() => parseArgs(devArgs)).toThrow(/only ever run on a candidate/);
    expect(parseArgs(['--environment', 'dev', ...devArgs])).toMatchObject({
      plan: true, environment: 'dev', database: 'afldb_dev_candidate_1', oldDatabase: 'afldb_dev',
    });
    // A bare prefix with no stamp is still not a candidate name.
    expect(() => parseArgs(['--environment', 'dev', '--plan', '--database', 'afldb_dev_candidate_',
      '--old-database', 'afldb_dev', '--pre-cutover-dump', '/a', '--rebuilt-dump', '/b', '--plan-dir', 'o']))
      .toThrow(/only ever run on a candidate/);
    // The production candidate prefix is refused once dev is stated, and vice versa.
    expect(() => parseArgs(['--environment', 'dev', '--plan', '--database', `${CANDIDATE_PREFIX}1`,
      '--old-database', 'afldb_dev', '--pre-cutover-dump', '/a', '--rebuilt-dump', '/b', '--plan-dir', 'o']))
      .toThrow(/only ever run on a candidate/);
  });
});

/**
 * AFLDB-ISSUE-142 (B). A reinstated id-keyed row is only meaningful while the candidate
 * shares the replaced database's id lineage. On `afldb_dev` it does not: 34 of the 36
 * `player_link_resolutions` player ids exist in the rebuilt lineage and every one of them
 * names a DIFFERENT person (151 Craig Bradley vs Alan McGowan; 318 Gary O'Donnell vs Alex
 * Georgiou). The old dangling-reference probe reports "0 missing" for exactly those rows,
 * because it asks whether an id exists, not whether it still means the same thing.
 */
describe('lineage-safe reinstatement', () => {
  const PROFILE = 'afltables_profile_url';

  it('declares every lineage-bound column, including the Gridley source reference', () => {
    // AFLDB-ISSUE-155: brownlow_vote_entry_state joins the list. Migration 094's workflow rows
    // carry four references into rebuilt data — three nullable player slots and match_id, which
    // is also the table's primary key — and a rebuild reassigns every one of those ids.
    expect(lineageBoundTables().map((t) => t.name).sort())
      .toEqual([
        'afl_api_identity_adjudications', 'brownlow_vote_entry_state', 'data_edits',
        'external_grid_sources', 'player_link_resolutions',
      ]);

    const resolutions = lineageTargetsOf(contractByName('player_link_resolutions')!);
    expect(resolutions.find((x) => x.ref.column === 'player_id')!.target)
      .toMatchObject({ entity: 'players', identity: PROFILE });
    // SIX of the seven tables target_id points into have NO stable external identity, and
    // saying so explicitly is the decision: the checker refuses instead of reinstating an id
    // that now names a different honours row.
    //
    // AFLDB-ISSUE-167 §11.3 corrected the seventh. player_achievements was classified 'none'
    // with the rest, and had been wrong since the AFLDB-ISSUE-078 rekey: every row carries a
    // tracked, COMMITTED 'fkg-NNN' from data/records/first-kick-goal-ids.csv, which is an
    // external key for one of its rows and is evidenced in the repository rather than only in
    // the database. Understating that is not the safe direction — it is what makes a stale
    // target_id look unresolvable when it could have been resolved, and it left a real
    // promotion hazard classified as an accepted one.
    const targets = resolutions.filter((x) => x.ref.column === 'target_id');
    expect(targets).toHaveLength(7);
    for (const { ref, target } of targets) {
      expect(ref.kindColumn).toBe('target_table');
      expect(target.kind).toBe(target.entity);
    }
    expect(targets.map((x) => `${x.target.kind}:${x.target.identity}`).sort())
      .toEqual([
        'award_nominations:none', 'award_winners:none', 'captaincies:none',
        'draft_picks:none', 'hall_of_fame:none', 'honour_team_members:none',
        'player_achievements:first_kick_goal_key',
      ]);
    // And the correction does NOT reopen AFLDB-ISSUE-139 D1: the table is still withheld from a
    // DEV promotion, because six of its seven targets still cannot be evidenced.
    expect(isHistoricalOnlyColumn('player_link_resolutions', 'target_id', 'dev')).toBe(true);

    const edits = lineageTargetsOf(contractByName('data_edits')!);
    expect(edits.map((x) => `${x.target.kind}:${x.target.identity}`).sort())
      .toEqual([
        // AFLDB-ISSUE-167 §11.2: migration 102 admits both special-record tables into
        // data_edits_table_name_check, and each is given its lineage target in the SAME
        // change — the first time that obligation has been discharged at the point it was
        // created rather than found by a later issue.
        'after_siren_kicks:after_siren_key',
        'award_winners:award_winner_key',
        'club_leadership:appointment_key',
        'coaches:afltables_coach_path', 'draft_picks:draft_pick_key',
        'fixtures:fixture_key',
        'hall_of_fame:hall_of_fame_key',
        'honour_team_members:honour_team_key',
        'matches:match_key',
        'player_achievements:first_kick_goal_key',
        'players:afltables_profile_url',
      ]);
    // AFLDB-ISSUE-160 D-3. 'draft_picks' had been admitted by
    // data_edits_table_name_check since migration 057 with NO lineage target, so a
    // draft audit row was reinstated with its integer row_id unchanged and was never
    // counted, listed or remapped -- on a lineage-changing promotion that integer names
    // a different selection. The target makes the gate remap it or stop.
    const draftTarget = edits.find((x) => x.target.kind === 'draft_picks')!;
    expect(draftTarget.target).toMatchObject({
      kind: 'draft_picks', entity: 'draft_picks', identity: 'draft_pick_key',
    });
    expect(draftTarget.ref.column).toBe('row_id');
    expect(draftTarget.ref.kindColumn).toBe('table_name');
    // AFLDB-ISSUE-159 §5.6. Migration 095 admits 'coaches' into
    // data_edits.table_name, which obliges a lineage target for it: coaches is
    // rebuilt on promotion, so the swap renumbers every coach id a human edit
    // names. 'match_coaches' is deliberately NOT admitted and therefore needs no
    // target -- a coaching-assignment edit is audited against its match.
    const coachTarget = edits.find((x) => x.target.kind === 'coaches')!;
    expect(coachTarget.target).toMatchObject({
      kind: 'coaches', entity: 'coaches', identity: 'afltables_coach_path',
    });
    expect(coachTarget.ref.column).toBe('row_id');
    expect(coachTarget.ref.kindColumn).toBe('table_name');
    expect(edits.some((x) => x.target.kind === 'match_coaches')).toBe(false);
    // AFLDB-ISSUE-162 §20/§24. Migration 097 admits 'fixtures' into
    // data_edits.table_name, which obliges a lineage target for the same
    // reason: fixtures is an import-writable registry table, so the swap
    // renumbers every fixture id a human edit names. Unlike a season-list
    // membership — which is DELETABLE and is therefore audited against its
    // player instead — a fixture is NEVER deleted (cancelled and void keep the
    // row) and the override replay re-creates every one of them in the
    // candidate before this remap runs, so every fixture audit row resolves.
    const fixtureTarget = edits.find((x) => x.target.kind === 'fixtures')!;
    expect(fixtureTarget.target).toMatchObject({
      kind: 'fixtures', entity: 'fixtures', identity: 'fixture_key',
    });
    expect(fixtureTarget.ref.column).toBe('row_id');
    expect(fixtureTarget.ref.kindColumn).toBe('table_name');
    // AFLDB-ISSUE-163 §19. Migration 098 admits 'club_leadership' into
    // data_edits.table_name, which obliges a lineage target for the same
    // reason once more: club_leadership is an import-writable registry table,
    // so the swap renumbers every appointment id a human edit names. An
    // appointment is never deleted (ended and void keep the row) and the
    // override replay re-creates every one of them in the candidate before
    // this remap runs, so every leadership audit row resolves.
    const leadershipTarget = edits.find((x) => x.target.kind === 'club_leadership')!;
    expect(leadershipTarget.target).toMatchObject({
      kind: 'club_leadership', entity: 'club_leadership', identity: 'appointment_key',
    });
    expect(leadershipTarget.ref.column).toBe('row_id');
    expect(leadershipTarget.ref.kindColumn).toBe('table_name');
    // AFLDB-ISSUE-165 §8. Migration 058 admitted all three honours tables into
    // data_edits.table_name and for seven migrations NONE of them had a lineage
    // target — the AFLDB-ISSUE-160 D-3 defect again, and with a wider blast
    // radius, because /admin/data-editor has been creating rows in all three
    // since AFLDB-ISSUE-080. All three are import-writable tables that a
    // promotion rebuilds, so an honours audit row was reinstated with its
    // integer row_id unchanged and would name a different award, inductee or
    // selection after a lineage change.
    for (const [kind, identity] of [
      ['award_winners', 'award_winner_key'],
      ['hall_of_fame', 'hall_of_fame_key'],
      ['honour_team_members', 'honour_team_key'],
    ] as const) {
      const target = edits.find((x) => x.target.kind === kind)!;
      expect(target.target).toMatchObject({ kind, entity: kind, identity });
      expect(target.ref.column).toBe('row_id');
      expect(target.ref.kindColumn).toBe('table_name');
    }
    // award_nominations and captaincies are deliberately NOT here: neither is
    // admitted by data_edits_table_name_check, so neither needs a target, and
    // adding one would assert an audit path that does not exist.
    expect(edits.some((x) => x.target.kind === 'award_nominations')).toBe(false);
    expect(edits.some((x) => x.target.kind === 'captaincies')).toBe(false);
    expect(edits.some((x) => x.target.kind === 'season_list_members')).toBe(false);
    expect(edits.every((x) => x.target.identity !== 'none')).toBe(true);
    // The three new identity rules must be executable, not merely declared: a
    // target naming a rule with no SQL would pass the shape check above and
    // then fail at remap time, on the night of a promotion.
    for (const rule of ['award_winner_key', 'hall_of_fame_key', 'honour_team_key'] as const) {
      expect(LINEAGE_IDENTITY_SQL[rule].byId).toContain('$1::bigint[]');
      expect(LINEAGE_IDENTITY_SQL[rule].byIdentity).toContain('$1::text[]');
      // Never a name match. An honours row that cannot be identified is
      // reported unresolved; it is never attached to the closest display name,
      // which is the AFLDB-ISSUE-025 defect migration 059 exists to prevent.
      expect(LINEAGE_IDENTITY_SQL[rule].byId).not.toMatch(/ILIKE|display_name|similarity/i);
    }
    const gridSource = contractByName('external_grid_sources')!;
    const gridTarget = stableLineageTargetForFootballRef(gridSource, 'ingest_source_id', 'sources');
    expect(gridTarget).toMatchObject({ entity: 'sources', identity: 'source_key' });
    const gridRefs = lineageTargetsOf(gridSource);
    expect(gridRefs).toHaveLength(1);

    // AFLDB-ISSUE-155. Declaration order is the remap order, and it is load-bearing: every plan
    // on this table is anchored by match_id (the table's own primary key — rowIdColumn), so the
    // player slots must be remapped while match_id still holds its pre-cutover value. match_id
    // settles last and is self-anchored.
    const brownlow = contractByName('brownlow_vote_entry_state')!;
    const brownlowRefs = lineageTargetsOf(brownlow);
    expect(brownlowRefs.map((x) => `${x.ref.column}->${x.target.entity}:${x.target.identity}`)).toEqual([
      'three_player_id->players:afltables_profile_url',
      'two_player_id->players:afltables_profile_url',
      'one_player_id->players:afltables_profile_url',
      'match_id->matches:match_key',
    ]);
    expect(stableLineageTargetForFootballRef(brownlow, 'match_id', 'matches'))
      .toMatchObject({ entity: 'matches', identity: 'match_key' });
    // The row anchor is declared only where the surrogate default is wrong; everywhere else the
    // generic machinery keeps identifying a row by `id`.
    expect(rowIdColumnOf(brownlow)).toBe('match_id');
    for (const t of PROMOTION_CONTRACT) {
      if (t.name !== 'brownlow_vote_entry_state') expect(rowIdColumnOf(t), t.name).toBe('id');
    }

    for (const { ref } of [...resolutions, ...edits, ...gridRefs, ...brownlowRefs]) {
      expect(ref.remediation.length, ref.column).toBeGreaterThan(80);
    }
  });

  /**
   * THE STANDING CONTRACT (AFLDB-ISSUE-165 §8).
   *
   * Admitting a table into `data_edits_table_name_check` creates audit rows
   * whose `row_id` is an integer in THAT table — and says nothing about whether
   * the integer still names the same row after a promotion. Four times now the
   * two have been allowed to come apart silently: `draft_picks` (migration 057,
   * found by AFLDB-ISSUE-160 D-3) and `award_winners`, `hall_of_fame` and
   * `honour_team_members` (migration 058, found here). Each time the audit rows
   * were reinstated with their old integers, counted by nothing, and named a
   * different row on the other side.
   *
   * So the allowlist is read from the migrations and compared against the
   * declared targets, and a table may be absent from the targets ONLY by
   * appearing in the exemption register below with a reason. Adding a table to
   * the CHECK now forces the decision at review time rather than on the night
   * of a promotion.
   */
  it('gives every admitted data_edits.table_name a lineage target or a recorded exemption', () => {
    // The LAST definition wins: every widening restates the whole list.
    let admitted: string[] = [];
    for (const file of migrationFiles()) {
      const sql = readFileSync(join(MIGRATIONS, file), 'utf8');
      for (const m of sql.matchAll(
        /data_edits_table_name_check CHECK \(table_name IN \(([\s\S]*?)\)\)/g,
      )) {
        admitted = [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
      }
    }
    expect(admitted.length).toBeGreaterThan(0);
    expect(admitted).toContain('award_winners');

    /**
     * Admitted names that legitimately need NO lineage target, each with the
     * reason. An entry here is a decision on the record, not a way to make the
     * check pass.
     */
    const EXEMPT: Record<string, string> = {
      // The audit subject is a SEASON YEAR, not a surrogate id: seasons.year is
      // a permanent natural identity that no rebuild and no promotion
      // renumbers, so there is nothing to remap.
      brownlow_season_authority:
        'row_id is a season year — a permanent natural identity, never renumbered',
      // RECORDED GAP, not a clean exemption. brownlow_vote_entry_state's
      // primary key IS match_id (migration 094), so a row_id here is a match id
      // and a lineage change DOES renumber it. The table's own lineageRefs
      // remap its columns; its data_edits rows are not covered. Raised by
      // AFLDB-ISSUE-165's preflight and belongs to the Brownlow admin domain
      // (AFLDB-ISSUE-155), not to this issue — recorded here so it cannot be
      // forgotten or silently inherited.
      brownlow_vote_entry_state:
        'RECORDED GAP (AFLDB-ISSUE-165 preflight): row_id is a match id and IS renumbered by a '
        + 'lineage change; needs a matches/match_key target, owned by the Brownlow admin domain',
    };

    const targeted = new Set(
      lineageTargetsOf(contractByName('data_edits')!).map((x) => x.target.kind),
    );
    for (const table of admitted) {
      if (targeted.has(table)) continue;
      expect(
        Object.keys(EXEMPT),
        `data_edits admits '${table}' with no lineage target and no recorded exemption`,
      ).toContain(table);
      expect(EXEMPT[table].length).toBeGreaterThan(40);
    }
    // And nothing is targeted that the CHECK does not admit: a target for an
    // unadmitted table describes an audit path that cannot exist.
    for (const table of targeted) expect(admitted).toContain(table);
  });

  it('identifies rows by a stable external key only — never by a name', () => {
    for (const rule of [
      'afltables_profile_url', 'match_key', 'source_key', 'afltables_coach_path',
      'draft_pick_key', 'fixture_key',
    ] as const) {
      const sql = `${LINEAGE_IDENTITY_SQL[rule].byId}\n${LINEAGE_IDENTITY_SQL[rule].byIdentity}`;
      expect(sql).not.toMatch(/display_name|search_name|given_name|surname|full_name/i);
      expect(sql).not.toMatch(/\bilike\b|similarity|levenshtein|soundex/i);
      // Both directions of the same identity, so a mapping can be proved round trip.
      expect(sql).toContain('$1::bigint[]');
      expect(sql).toContain('$1::text[]');
    }
    expect(LINEAGE_IDENTITY_SQL.afltables_profile_url.byId).toContain("s.key = 'afltables'");
    expect(LINEAGE_IDENTITY_SQL.afltables_profile_url.byId).toContain("match_method = 'afltables_profile_url'");
    expect(LINEAGE_IDENTITY_SQL.afltables_profile_url.byId).toContain("status IN ('unique', 'resolved')");
    expect(LINEAGE_IDENTITY_SQL.match_key.byId).toContain('match_key');
    expect(LINEAGE_IDENTITY_SQL.source_key.byId).toContain('key AS identity');

    // AFLDB-ISSUE-159. The coach identity is the PATH, on a column that is NOT
    // NULL UNIQUE since migration 087 and is minted once and never edited, so it
    // denotes the same person on both databases. coaches.name_key is a name, and
    // the exclusion above must keep catching it if anyone ever swaps them.
    const coach = LINEAGE_IDENTITY_SQL.afltables_coach_path;
    expect(coach.entity).toBe('coaches');
    expect(coach.byId).toContain('afltables_coach_path AS identity');
    expect(coach.byIdentity).toContain('afltables_coach_path = ANY ($1::text[])');
    expect(`${coach.byId}\n${coach.byIdentity}`).not.toContain('name_key');
    // It resolves an admin-created coach exactly as it resolves a sourced one:
    // no namespace is special-cased, because 'manual:<token>' IS the identity.
    expect(`${coach.byId}\n${coach.byIdentity}`).not.toMatch(/manual|LIKE/i);
    expect(coach.description).toContain('manual:<token>');

    // AFLDB-ISSUE-160. The players rule admits a SECOND identity namespace -- the
    // manual token an admin-created player is minted with -- without ever admitting a
    // name. DISTINCT ON with the AFL Tables path ordered first keeps one player to one
    // identity, so a player known by token on the replaced side and by path in the
    // candidate still resolves.
    const players = LINEAGE_IDENTITY_SQL.afltables_profile_url;
    expect(players.byId).toContain("s.key = 'manual_admin_edit'");
    expect(players.byId).toContain("match_method = 'manual_admin_edit'");
    expect(players.byId).toContain('DISTINCT ON (ei.player_id)');
    expect(players.byIdentity).toContain('DISTINCT ON (ei.player_id)');
    expect(players.byId).toContain("ORDER BY ei.player_id, (s.key <> 'afltables')");
    expect(players.byIdentity).toContain("ORDER BY ei.player_id, (s.key <> 'afltables')");

    // AFLDB-ISSUE-160 D-3. The draft key is the SOURCE KEY, never the per-database
    // sources.id -- the id is renumbered by a rebuild and would silently rename every
    // selection. A selection with no source_id has no key at all and is absent from
    // both directions, so it reports unresolved instead of being carried by an integer.
    const draft = LINEAGE_IDENTITY_SQL.draft_pick_key;
    expect(draft.entity).toBe('draft_picks');
    expect(draft.byId).toContain("s.key || '|' || dp.player_url");
    expect(draft.byIdentity).toContain("s.key || '|' || dp.player_url");
    expect(`${draft.byId}\n${draft.byIdentity}`).not.toMatch(/player_name_raw|club_name_raw/);
    expect(`${draft.byId}\n${draft.byIdentity}`).toContain('JOIN public.sources s ON s.id = dp.source_id');
    expect(draft.description).toContain('manual:<token>');

    // AFLDB-ISSUE-162 D-6 and the operator constraint of 2026-09-11. A fixture
    // resolves through the UUID token it was minted with and never through a
    // match_key: `fixtures` carries no match_key and no match_id column at all,
    // because "played" is a read-time resolution rather than a stored link.
    // The column is NOT NULL and a fixture is never deleted, so a cancelled or
    // void row resolves exactly as a scheduled one does.
    const fixture = LINEAGE_IDENTITY_SQL.fixture_key;
    expect(fixture.entity).toBe('fixtures');
    expect(fixture.byId).toContain('fixture_key AS identity');
    expect(fixture.byIdentity).toContain('fixture_key = ANY ($1::text[])');
    const fixtureSql = `${fixture.byId}\n${fixture.byIdentity}`;
    expect(fixtureSql).not.toContain('match_key');
    expect(fixtureSql).not.toContain('match_id');
    expect(fixtureSql).not.toMatch(/round_code|match_date|venue|club/i);

    // AFLDB-ISSUE-163 §5. An appointment resolves through the UUID token it
    // was minted with, never through (club, season, player, role): that tuple
    // recurs when a player is re-appointed later in the same season, and every
    // other candidate component is a fact an administrator may correct. The
    // column is NOT NULL and an appointment is never deleted, so an ended or
    // void row resolves exactly as an active one does.
    const appointment = LINEAGE_IDENTITY_SQL.appointment_key;
    expect(appointment.entity).toBe('club_leadership');
    expect(appointment.byId).toContain('appointment_key AS identity');
    expect(appointment.byIdentity).toContain('appointment_key = ANY ($1::text[])');
    const appointmentSql = `${appointment.byId}\n${appointment.byIdentity}`;
    // (The table's own name contains "club", so the exclusion names the FACTS a
    // natural key would have been built from, not that substring.)
    expect(appointmentSql).not.toMatch(/display_name|player_name|\bseason\b|\brole\b|club_id/i);
  });

  it('AFLDB-ISSUE-160 D-3: draft selections remap by identity, and a NULL-source row refuses', () => {
    // Source-owned and manual selections both resolve; the pre-ISSUE-160 admin row,
    // which carries no key on either side, is 'no_identity_in_replaced' -- reported,
    // never dropped and never carried by its old integer.
    const remap = resolveLineageRemap({
      entity: 'draft_picks',
      rule: 'draft_pick_key',
      referencedIds: [10, 11, 12],
      replacedIdentities: [
        { id: 10, identity: 'draftguru|https://www.draftguru.com.au/players/a-player/1|2019|national' },
        { id: 11, identity: 'manual_admin_edit|manual:0f1c2d3e-4a5b-6c7d-8e9f-001122334455|2024|rookie' },
      ],
      candidateIdentities: [
        { id: 900, identity: 'draftguru|https://www.draftguru.com.au/players/a-player/1|2019|national' },
        { id: 901, identity: 'manual_admin_edit|manual:0f1c2d3e-4a5b-6c7d-8e9f-001122334455|2024|rookie' },
      ],
    });
    expect(remap.mapped).toEqual([
      {
        oldId: 10, newId: 900,
        identity: 'draftguru|https://www.draftguru.com.au/players/a-player/1|2019|national',
      },
      {
        oldId: 11, newId: 901,
        identity: 'manual_admin_edit|manual:0f1c2d3e-4a5b-6c7d-8e9f-001122334455|2024|rookie',
      },
    ]);
    expect(remap.unresolved).toEqual([{ oldId: 12, reason: 'no_identity_in_replaced' }]);
    expect(remap.merges).toEqual([]);
  });

  it('AFLDB-ISSUE-160: a manual player resolves by token, and by path once it is attached', () => {
    // The token-only player (never debuted) and the path+token player (debuted, the
    // identity attached by 6.5 and bound onto the candidate by the §8.1 replay) both
    // map to exactly one candidate row, and neither is ambiguous despite holding two
    // identity rows -- that is what DISTINCT ON with the path ordered first buys.
    const remap = resolveLineageRemap({
      entity: 'players',
      rule: 'afltables_profile_url',
      referencedIds: [4, 5],
      replacedIdentities: [
        { id: 4, identity: 'aa11bb22-cc33-dd44-ee55-ff6677889900' },
        { id: 5, identity: 'players/S/Some_Player0.html' },
      ],
      candidateIdentities: [
        { id: 7004, identity: 'aa11bb22-cc33-dd44-ee55-ff6677889900' },
        { id: 7005, identity: 'players/S/Some_Player0.html' },
      ],
    });
    expect(remap.unresolved).toEqual([]);
    expect(remap.mapped.map((m) => `${m.oldId}->${m.newId}`)).toEqual(['4->7004', '5->7005']);
  });

  it('AFLDB-ISSUE-160 W-16: the draft target leaves the DEV historical-only declaration coherent', () => {
    // data_edits is historical-only on DEV and names row_id. The new target is a third
    // KIND on that same column, not a new column, so the disposition still names every
    // lineage-bound column -- and assertContractCoherent() is the thing that says so.
    const edits = contractByName('data_edits')!;
    expect(edits.historicalOnly!.columns).toEqual(['row_id']);
    expect([...new Set(lineageTargetsOf(edits).map((x) => x.ref.column))]).toEqual(['row_id']);
    expect(() => assertContractCoherent()).not.toThrow();
    expect(promotionContractProblems()).toEqual([]);
  });

  it('AFLDB-ISSUE-159 S-4: the coach target leaves the DEV historical-only declaration coherent', () => {
    // The refusal this guards against: historicalOnlyProblems() requires a
    // withheld table's disposition to name EVERY lineage-bound COLUMN of that
    // table. The coach target is a third target on the EXISTING row_id column,
    // not a new column, so the DEV declaration still names all of them.
    const edits = contractByName('data_edits')!;
    expect(edits.historicalOnly!.environments).toEqual(['dev']);
    expect(edits.historicalOnly!.columns).toEqual(['row_id']);
    expect([...new Set((edits.lineageRefs ?? []).map((r) => r.column))]).toEqual(['row_id']);
    expect(historicalOnlyProblems(edits)).toEqual([]);
    expect(() => assertContractCoherent()).not.toThrow();

    // And §5.6: coaches / match_coaches get NO PROMOTION_CONTRACT entry. Both are
    // already registered in afldb_meta.import_writable_tables (087:114-115), so
    // they are rebuilt data; declaring them here as well would classify them
    // {kind:'both'}, which is a refusal.
    // AFLDB-ISSUE-161 §19 / W-8 is the same shape: season_list_members is
    // registered by migration 096's grant_import_write, so it is rebuilt data
    // and must have NO PROMOTION_CONTRACT entry. An unclassified table refuses
    // every promotion phase (R-3) and a doubly-classified one is {kind:'both'},
    // which also refuses — so this assertion and its presence in
    // PINNED_FOOTBALL_TABLES above are the two halves of the classification.
    // AFLDB-ISSUE-162 §20 / R-1 is the same shape again: fixtures is registered
    // by migration 097's grant_import_write, so it is rebuilt data and must
    // have NO PROMOTION_CONTRACT entry.
    // AFLDB-ISSUE-163 §19 / R-20 is the same shape once more: club_leadership
    // is registered by migration 098's grant_import_write, so it is rebuilt
    // data and must have NO PROMOTION_CONTRACT entry.
    for (const name of [
      'coaches', 'match_coaches', 'season_list_members', 'fixtures', 'club_leadership',
    ]) {
      expect(contractByName(name), name).toBeUndefined();
    }
    // The acceptance checklist names every new entity type in the replay step.
    const checklist = ACCEPTANCE_CHECKLIST.join('\n');
    expect(checklist).toContain('coaches');
    expect(checklist).toContain('match_coaches');
    expect(checklist).toContain('season_list_members');
    expect(checklist).toContain('fixtures');
    expect(checklist).toContain('club_leadership');
  });

  it('AFLDB-ISSUE-167 §11: both special-record families are rebuilt data, and the '
    + 'checklist names BOTH replay adapters', () => {
    // Same shape once more, and §11.4 withdrew the planning premise that said
    // otherwise: player_achievements (053:152) and after_siren_kicks (089) were
    // each registered in afldb_meta.import_writable_tables on the day they were
    // created, so both are rebuilt data and must have NO PROMOTION_CONTRACT
    // entry. A doubly-classified table is {kind:'both'}, which refuses.
    for (const name of ['player_achievements', 'after_siren_kicks']) {
      expect(contractByName(name), name).toBeUndefined();
    }
    expect(() => assertContractCoherent()).not.toThrow();

    // Migration 102 widened data_overrides.entity_type with both, so the replay
    // step has TWO MORE entity types -- and, uniquely so far, two adapters
    // (D-3): after_siren_kicks replays in Python with the rest, and
    // player_achievements replays through the TypeScript adapter, because its
    // importer is TypeScript. An operator who runs only the Python loop
    // republishes every voided first-kick goal and loses every manual one, so
    // the checklist has to name the second adapter by file, not just the entity.
    const checklist = ACCEPTANCE_CHECKLIST.join('\n');
    expect(checklist).toContain('player_achievements');
    expect(checklist).toContain('after_siren_kicks');
    expect(checklist).toContain('tools/records/special-records-replay.ts');
    // And the ordering that makes their data_edits rows resolvable at all.
    expect(checklist).toContain('first_kick_goal_key');
    expect(checklist).toContain('after_siren_key');
    expect(checklist).toMatch(/BEFORE the data_edits row_id remap/);
  });

  it('remaps Gridley preservation by source key when source and candidate ids differ', () => {
    const remap = resolveLineageRemap({
      entity: 'sources', rule: 'source_key', referencedIds: [41],
      replacedIdentities: [{ id: 41, identity: 'gridley' }],
      candidateIdentities: [{ id: 903, identity: 'gridley' }],
    });
    expect(remap.mapped).toEqual([{ oldId: 41, identity: 'gridley', newId: 903 }]);
    expect(remap.unchanged).toBe(0);
    const sql = lineageRemapSql({
      candidate: 'afldb_dev_candidate_x', oldDatabase: 'afldb_dev', environment: 'dev',
      plans: [{
        table: 'external_grid_sources', column: 'ingest_source_id', entity: 'sources',
        rule: 'source_key', remediation: 'resolve by source key',
        rows: [{ rowId: 5, oldValue: 41 }], remap,
      }],
    });
    // AFLDB-ISSUE-151: the column is NOT NULL against an immediate FK, so the UPDATE lands
    // in the staging copy the plan restores the table into — never in public, where the
    // rows are not yet (and where the old integer could never have been inserted).
    expect(sql).toContain('UPDATE "promotion_staging"."external_grid_sources" SET "ingest_source_id" = 903'
      + ' WHERE "id" = 5 AND "ingest_source_id" = 41;');
    expect(sql).not.toContain('UPDATE "public"."external_grid_sources"');
    expect(sql).toContain('STAGED (AFLDB-ISSUE-151)');
    expect(sql).toContain('--   41 -> gridley -> 903');
    expect(sql).toContain('FROM "promotion_staging"."external_grid_sources" t');
    expect(sql).not.toMatch(/\b(?:80|7)\b/);
  });

  it('remaps through the identity and never through the integer', () => {
    const remap = resolveLineageRemap({
      entity: 'players', rule: PROFILE,
      referencedIds: [151, 318, 4242, 999],
      replacedIdentities: [
        { id: 151, identity: 'players/B/Craig_Bradley.html' },
        { id: 318, identity: 'players/O/Gary_ODonnell.html' },
        { id: 4242, identity: 'players/W/Ward_Retired.html' },
        // 999 carries no identity at all in the replaced database.
      ],
      candidateIdentities: [
        { id: 907, identity: 'players/B/Craig_Bradley.html' },
        { id: 1188, identity: 'players/O/Gary_ODonnell.html' },
        // The same INTEGER exists in the candidate and is somebody else entirely.
        { id: 151, identity: 'players/M/Alan_McGowan.html' },
        { id: 318, identity: 'players/G/Alex_Georgiou.html' },
      ],
    });
    expect(remap.mapped).toEqual([
      { oldId: 151, identity: 'players/B/Craig_Bradley.html', newId: 907 },
      { oldId: 318, identity: 'players/O/Gary_ODonnell.html', newId: 1188 },
    ]);
    expect(remap.unchanged).toBe(0);
    // Reported in id order, the order the resolver walks the referenced ids in.
    expect(remap.unresolved).toEqual([
      { oldId: 999, reason: 'no_identity_in_replaced' },
      { oldId: 4242, reason: 'identity_absent_in_candidate', identity: 'players/W/Ward_Retired.html' },
    ]);
  });

  it('refuses an ambiguous identity in either database, and a column with no identity at all', () => {
    const ambiguousOld = resolveLineageRemap({
      entity: 'players', rule: PROFILE, referencedIds: [500],
      // A renumbered AFL Tables url leaves one player carrying two identities.
      replacedIdentities: [{ id: 500, identity: 'players/C/Charlie_Cameron.html' },
        { id: 500, identity: 'players/C/Charlie_Cameron3.html' }],
      candidateIdentities: [{ id: 2604, identity: 'players/C/Charlie_Cameron.html' },
        { id: 2608, identity: 'players/C/Charlie_Cameron3.html' }],
    });
    expect(ambiguousOld.mapped).toEqual([]);
    expect(ambiguousOld.unresolved).toEqual([{ oldId: 500, reason: 'ambiguous_in_replaced' }]);

    const ambiguousNew = resolveLineageRemap({
      entity: 'players', rule: PROFILE, referencedIds: [500],
      replacedIdentities: [{ id: 500, identity: 'players/J/Jack_Ross.html' }],
      candidateIdentities: [{ id: 11, identity: 'players/J/Jack_Ross.html' },
        { id: 12, identity: 'players/J/Jack_Ross.html' }],
    });
    expect(ambiguousNew.unresolved)
      .toEqual([{ oldId: 500, reason: 'ambiguous_in_candidate', identity: 'players/J/Jack_Ross.html' }]);

    const noRule = resolveLineageRemap({
      entity: 'award_winners', rule: 'none', referencedIds: [7, 9],
      replacedIdentities: [], candidateIdentities: [],
    });
    expect(noRule.mapped).toEqual([]);
    expect(noRule.unresolved).toEqual([
      { oldId: 7, reason: 'no_stable_identity_rule' },
      { oldId: 9, reason: 'no_stable_identity_rule' },
    ]);
  });

  it('surfaces a merge rather than hiding it, and counts an unchanged id', () => {
    const remap = resolveLineageRemap({
      entity: 'players', rule: PROFILE, referencedIds: [2604, 2608, 77],
      replacedIdentities: [
        { id: 2604, identity: 'players/C/Charlie_Cameron.html' },
        { id: 2608, identity: 'players/C/Charlie_Cameron3.html' },
        { id: 77, identity: 'players/S/Same_Id.html' },
      ],
      candidateIdentities: [
        { id: 500, identity: 'players/C/Charlie_Cameron.html' },
        { id: 500, identity: 'players/C/Charlie_Cameron3.html' },
        { id: 77, identity: 'players/S/Same_Id.html' },
      ],
    });
    expect(remap.merges).toEqual([{ newId: 500, oldIds: [2604, 2608] }]);
    expect(remap.unchanged).toBe(1);
  });

  it('treats a shared lineage as shared, and anything unproven as changed', () => {
    expect(detectLineageChange([
      { id: 1, replaced: 'players/A/A.html', candidate: 'players/A/A.html' },
      { id: 2, replaced: 'players/B/B.html', candidate: 'players/B/B.html' },
    ])).toMatchObject({ changed: false, agreed: 2, incomparable: 0 });

    const changed = detectLineageChange([
      { id: 151, replaced: 'players/B/Craig_Bradley.html', candidate: 'players/M/Alan_McGowan.html' },
      { id: 2, replaced: 'players/B/B.html', candidate: 'players/B/B.html' },
    ]);
    expect(changed.changed).toBe(true);
    expect(changed.differed).toEqual([
      { id: 151, replaced: 'players/B/Craig_Bradley.html', candidate: 'players/M/Alan_McGowan.html' },
    ]);

    // Nothing comparable proves nothing, so it is not "same lineage".
    expect(detectLineageChange([{ id: 1, replaced: 'x' }, { id: 2, candidate: 'y' }]))
      .toMatchObject({ changed: true, agreed: 0, incomparable: 2 });
    expect(detectLineageChange([]).changed).toBe(true);
  });

  it('writes only evidenced UPDATEs, comments every unresolved id, and touches nothing else', () => {
    const mapped = resolveLineageRemap({
      entity: 'players', rule: PROFILE, referencedIds: [151, 999],
      replacedIdentities: [{ id: 151, identity: 'players/B/Craig_Bradley.html' }],
      candidateIdentities: [{ id: 907, identity: 'players/B/Craig_Bradley.html' }],
    });
    // Under `prod` no historical-only disposition applies (AFLDB-ISSUE-143 declares them
    // for `dev` only), so this is the AFLDB-ISSUE-142 remap exactly as it always was.
    const sql = lineageRemapSql({
      candidate: 'afldb_prod_candidate_20260906', oldDatabase: 'afldb_prod', environment: 'prod',
      plans: [{
        table: 'player_link_resolutions', column: 'player_id', entity: 'players', rule: PROFILE,
        remediation: contractByName('player_link_resolutions')!.lineageRefs![0].remediation,
        rows: [{ rowId: 12, oldValue: 151 }, { rowId: 13, oldValue: 999 }],
        remap: mapped,
      }],
    });
    expect(sql).toContain('UPDATE "public"."player_link_resolutions" SET "player_id" = 907'
      + ' WHERE "id" = 12 AND "player_id" = 151;');
    expect(sql).toContain('--   151 -> players/B/Craig_Bradley.html -> 907');
    expect(sql).toContain('-- UNRESOLVED player_link_resolutions.player_id = 999 (no_identity_in_replaced)');
    expect(sql).toContain('row(s) 13');
    // One column per statement, and no other kind of write anywhere in the file.
    for (const stmt of sql.split('\n').filter((l) => l.startsWith('UPDATE '))) {
      expect(stmt.match(/ SET /g)).toHaveLength(1);
      expect(stmt).not.toContain(',');
    }
    expect(sql).not.toMatch(/\b(DELETE|INSERT|TRUNCATE|ALTER|DROP)\b/);
    // Re-running is a no-op, and the verification query is the proof of ownership.
    expect(sql).toContain('BEGIN;');
    expect(sql).toContain('COMMIT;');
    expect(sql).toContain('NOT IN (SELECT id FROM (VALUES (907,');
  });

  it('emits nothing for an id that already points at the right row', () => {
    const remap = resolveLineageRemap({
      entity: 'matches', rule: 'match_key', referencedIds: [17042],
      replacedIdentities: [{ id: 17042, identity: '2026|23|2026-08-14|fremantle|adelaide' }],
      candidateIdentities: [{ id: 17042, identity: '2026|23|2026-08-14|fremantle|adelaide' }],
    });
    const sql = lineageRemapSql({
      candidate: 'c', oldDatabase: 'o',
      plans: [{
        table: 'data_edits', column: 'row_id', kindColumn: 'table_name', kind: 'matches',
        entity: 'matches', rule: 'match_key', remediation: 'x',
        rows: [{ rowId: 3, oldValue: 17042 }], remap,
      }],
    });
    expect(sql.split('\n').filter((l) => l.startsWith('UPDATE'))).toHaveLength(0);
    expect(sql).toContain('Every referenced id was evidenced');
  });
});

/**
 * AFLDB-ISSUE-235 (OD-3, R8). `afl_api_identity_adjudications` is durable identity
 * authority: unlike `player_link_resolutions`, it is reinstated in EVERY environment (no
 * DEV historical-only carve-out), because every row's `player_identity` is captured at
 * write time from a stable identity — there is no six-of-seven-unkeyed problem to fall
 * back on. C1/C2/C3/C2b, §10.1.
 */
describe('AFLDB-ISSUE-235: afl_api_identity_adjudications', () => {
  const PROFILE = 'afltables_profile_url';
  const table = contractByName('afl_api_identity_adjudications');

  it('C1 — is classified, so the contract-coverage check names no unclassified table for it', () => {
    expect(table).toBeDefined();
    expect(publicContractTables().map((t) => t.name)).toContain('afl_api_identity_adjudications');
    expect(migrationPublicTables().has('afl_api_identity_adjudications')).toBe(true);
  });

  it('C2 — declares its lineage ref on player_id, through the existing afltables_profile_url rule', () => {
    const refs = lineageTargetsOf(table!);
    expect(refs).toHaveLength(1);
    expect(refs[0].ref.column).toBe('player_id');
    expect(refs[0].target).toMatchObject({ entity: 'players', identity: PROFILE });
    expect(refs[0].ref.remediation.length).toBeGreaterThan(80);
  });

  it('C2b (R8) — reuses the existing identity rule (no new LineageIdentityRule) and carries the stored-identity assertion hook', () => {
    // "No new identity kind": the ref's rule is exactly the one player_link_resolutions
    // already uses, and LINEAGE_IDENTITY_SQL gains no new key for this table.
    const refs = lineageTargetsOf(table!);
    expect(refs[0].target.identity).toBe(PROFILE);
    expect(Object.keys(LINEAGE_IDENTITY_SQL)).not.toContain('afl_api_identity');
    expect(table!.lineageRefs![0].storedIdentityColumn).toBe('player_identity');

    // The post-remap assertion: a row whose freshly re-derived identity agrees with its
    // own stored player_identity remaps normally...
    const agreeing = resolveLineageRemap({
      entity: 'players', rule: PROFILE, referencedIds: [151],
      replacedIdentities: [{ id: 151, identity: 'players/B/Craig_Bradley.html' }],
      candidateIdentities: [{ id: 907, identity: 'players/B/Craig_Bradley.html' }],
    });
    const agreeingSql = lineageRemapSql({
      candidate: 'afldb_prod_candidate_x', oldDatabase: 'afldb_prod', environment: 'prod',
      plans: [{
        table: 'afl_api_identity_adjudications', column: 'player_id', entity: 'players', rule: PROFILE,
        remediation: table!.lineageRefs![0].remediation,
        rows: [{ rowId: 5, oldValue: 151 }],
        remap: agreeing,
        storedIdentities: new Map([[5, 'players/B/Craig_Bradley.html']]),
      }],
    });
    // Staged (AFLDB-ISSUE-151), same as brownlow_vote_entry_state: player_id is a NOT NULL
    // reference into players (rebuilt), so the table restores into promotion_staging first.
    expect(agreeingSql).toContain('UPDATE "promotion_staging"."afl_api_identity_adjudications" SET "player_id" = 907'
      + ' WHERE "id" = 5 AND "player_id" = 151;');
    expect(agreeingSql).not.toContain('STORED IDENTITY MISMATCH');

    // ...but a row whose re-derived identity DISAGREES with its own stored value is refused
    // outright, never silently remapped and never silently dropped — a resolvable-but-wrong
    // identity is exactly as dangerous as an unresolved one (D15).
    const mismatched = resolveLineageRemap({
      entity: 'players', rule: PROFILE, referencedIds: [151],
      replacedIdentities: [{ id: 151, identity: 'players/B/Craig_Bradley.html' }],
      candidateIdentities: [{ id: 907, identity: 'players/B/Craig_Bradley.html' }],
    });
    const mismatchedSql = lineageRemapSql({
      candidate: 'afldb_prod_candidate_x', oldDatabase: 'afldb_prod', environment: 'prod',
      plans: [{
        table: 'afl_api_identity_adjudications', column: 'player_id', entity: 'players', rule: PROFILE,
        remediation: table!.lineageRefs![0].remediation,
        rows: [{ rowId: 5, oldValue: 151 }],
        remap: mismatched,
        // A different stored identity than what the lineage rule re-derives for id 151 —
        // e.g. the player's afltables identity changed between the adjudication and the
        // promotion. The row must never remap on the strength of the id chain alone.
        storedIdentities: new Map([[5, 'players/O/Someone_Else.html']]),
      }],
    });
    expect(mismatchedSql).not.toMatch(/UPDATE\s+"[a-z_]+"\."afl_api_identity_adjudications"/);
    expect(mismatchedSql).toContain(
      '-- STORED IDENTITY MISMATCH afl_api_identity_adjudications.player_id row 5: '
      + 'id 151 re-derives as players/B/Craig_Bradley.html, but the row\'s own stored identity is '
      + 'players/O/Someone_Else.html — refusing to remap this row (AFLDB-ISSUE-235 OD-3)',
    );
    expect(mismatchedSql).not.toContain('Every referenced id was evidenced');
  });

  it('C3 (OD-3) — is reinstated in every environment; no historicalOnly disposition, unlike player_link_resolutions', () => {
    expect(table!.historicalOnly).toBeUndefined();
    for (const environment of ENVIRONMENTS) {
      expect(historicalOnlyFor(table!, environment), environment).toBeUndefined();
    }
    expect(table!.treatment).toBe('reinstate');
    expect(table!.productionOnly).toBe(true);
  });

  it('C4 (OD-3, R3) — the replay planner covers every row of the D15 decision table; every disagreement is a STOP, never a skip or an overwrite', () => {
    const IDENTITY = 'players/A/Alpha_Able.html';
    const linked = (id: number, externalId: string, playerIdentity = IDENTITY): AflApiAdjudicationLedgerRow => ({
      id, externalId, action: 'linked', playerId: 1, playerIdentity, supersedesId: null,
    });
    const human = (externalId: string, playerId: number): AflApiCandidateIdentityRow => ({
      externalId, status: 'resolved', matchMethod: AFL_API_ADMIN_MATCH_METHOD, playerId,
    });
    const importer = (externalId: string, playerId: number): AflApiCandidateIdentityRow => ({
      externalId, status: 'unique', matchMethod: 'afl_api_stat_vector_season', playerId,
    });
    const remapTo = (newPlayerId: number, remappedIdentity = IDENTITY): AflApiPlayerRemapResult => (
      { ok: true, newPlayerId, remappedIdentity });
    const plan = (input: {
      ledgerRows: AflApiAdjudicationLedgerRow[];
      remap: Array<[string, AflApiPlayerRemapResult]>;
      candidates?: AflApiCandidateIdentityRow[];
    }) => planAflApiAdjudicationReplay({
      ledgerRows: input.ledgerRows,
      remapByExternalId: new Map(input.remap),
      candidateByExternalId: new Map((input.candidates ?? []).map((c) => [c.externalId, c])),
      candidatePlayerAflApiRow: new Map((input.candidates ?? [])
        .filter((c) => c.playerId !== null).map((c) => [c.playerId!, c])),
    });

    // A net-linked entry: one INSERT, under the REMAPPED player.
    expect(plan({ ledgerRows: [linked(1, 'CD_I1')], remap: [['CD_I1', remapTo(907)]] }))
      .toEqual({ inserts: [{ externalId: 'CD_I1', playerId: 907 }], noops: [], stops: [], supersedes: [] });
    // A revoked entry (net state is the latest row): nothing, not even a remap is needed.
    expect(plan({
      ledgerRows: [linked(1, 'CD_I1'), { ...linked(2, 'CD_I1'), action: 'revoked', supersedesId: 1 }],
      remap: [],
    })).toEqual({ inserts: [], noops: [], stops: [], supersedes: [] });
    // linked -> revoked -> linked is net-linked again.
    expect(plan({
      ledgerRows: [linked(1, 'CD_I1'), { ...linked(2, 'CD_I1'), action: 'revoked', supersedesId: 1 }, linked(3, 'CD_I1')],
      remap: [['CD_I1', remapTo(907)]],
    }).inserts).toEqual([{ externalId: 'CD_I1', playerId: 907 }]);
    // The identical human row already present: an idempotent no-op.
    expect(plan({ ledgerRows: [linked(1, 'CD_I1')], remap: [['CD_I1', remapTo(907)]], candidates: [human('CD_I1', 907)] }))
      .toEqual({ inserts: [], noops: [{ externalId: 'CD_I1' }], stops: [], supersedes: [] });

    const stopsOf = (input: Parameters<typeof plan>[0]) => {
      const result = plan(input);
      expect(result.inserts).toEqual([]);
      expect(result.noops).toEqual([]);
      return result.stops;
    };
    // An importer row for the CD_I naming another player, or the SAME player (not the identical
    // human row), or a human row for another player: each a STOP.
    for (const candidate of [importer('CD_I1', 555), importer('CD_I1', 907), human('CD_I1', 555)]) {
      expect(stopsOf({ ledgerRows: [linked(1, 'CD_I1')], remap: [['CD_I1', remapTo(907)]], candidates: [candidate] }))
        .toEqual([{ externalId: 'CD_I1', reason: 'a conflicting external_identities row already exists for this provider id' }]);
    }
    // The remapped player already holds another afl_api row (OD-1).
    expect(stopsOf({ ledgerRows: [linked(1, 'CD_I1')], remap: [['CD_I1', remapTo(907)]], candidates: [importer('CD_I2', 907)] }))
      .toEqual([{ externalId: 'CD_I1', reason: 'player 907 already holds a different afl_api provider (CD_I2)' }]);
    // An unresolvable or ambiguous identity (and a row with no remap at all).
    expect(stopsOf({ ledgerRows: [linked(1, 'CD_I1')], remap: [['CD_I1', { ok: false, reason: 'unresolvable' }]] }))
      .toEqual([{ externalId: 'CD_I1', reason: 'the ledger row\'s player_identity does not resolve to any candidate player' }]);
    expect(stopsOf({ ledgerRows: [linked(1, 'CD_I1')], remap: [['CD_I1', { ok: false, reason: 'ambiguous' }]] }))
      .toEqual([{ externalId: 'CD_I1', reason: 'the ledger row\'s player_identity resolves to more than one candidate player' }]);
    expect(stopsOf({ ledgerRows: [linked(1, 'CD_I1')], remap: [] }))
      .toEqual([{ externalId: 'CD_I1', reason: 'the ledger row\'s player_identity does not resolve to any candidate player' }]);
    // A remap whose identity differs from the stored player_identity. UNREACHABLE through the
    // live adapter -- resolveAflApiPlayerIdentity() looks the player up BY the stored identity
    // and returns that same string -- so it is pinned here, DB-free, and never made reachable
    // by weakening the planner (settle-afl-api.test.ts I15 records why it has no live case).
    expect(stopsOf({ ledgerRows: [linked(1, 'CD_I1')], remap: [['CD_I1', remapTo(907, 'players/O/Someone_Else.html')]] }))
      .toEqual([{ externalId: 'CD_I1', reason: 'the remapped player\'s identity does not equal the ledger row\'s stored player_identity' }]);

    // A stop is reported per provider and never hides another decision: the adapter throws on
    // ANY stop, so nothing in `inserts` is ever written alongside one (asserted live by I15).
    const mixed = plan({
      ledgerRows: [linked(1, 'CD_I1'), linked(2, 'CD_I2')],
      remap: [['CD_I1', remapTo(907)], ['CD_I2', { ok: false, reason: 'unresolvable' }]],
    });
    expect(mixed.inserts).toEqual([{ externalId: 'CD_I1', playerId: 907 }]);
    expect(mixed.stops.map((s) => s.externalId)).toEqual(['CD_I2']);
  });

  it('C4c (AFLDB-ISSUE-238 §8.6/§9.1 D15) — a net-corrected provider is CONFIRMED (ALREADY_SATISFIED) or STOPped, never inserted', () => {
    const IDENTITY = 'players/A/Alpha_Able.html';
    const PREVIOUS = 'players/P/Previous.html';
    const correctedRow = (): AflApiAdjudicationLedgerRow => ({
      id: 1, externalId: 'CD_I1', action: 'corrected', playerId: 907, playerIdentity: IDENTITY,
      supersedesId: null, previousPlayerIdentity: PREVIOUS, evidenceSha256: 'a'.repeat(64),
    });
    const human = (externalId: string, playerId: number): AflApiCandidateIdentityRow => ({
      externalId, status: 'resolved', matchMethod: AFL_API_ADMIN_MATCH_METHOD, playerId,
    });
    const importer = (externalId: string, playerId: number): AflApiCandidateIdentityRow => ({
      externalId, status: 'unique', matchMethod: 'afl_api_stat_vector_season', playerId,
    });
    const remapTo = (newPlayerId: number): AflApiPlayerRemapResult => (
      { ok: true, newPlayerId, remappedIdentity: IDENTITY });
    const plan = (candidates: AflApiCandidateIdentityRow[]) => planAflApiAdjudicationReplay({
      ledgerRows: [correctedRow()],
      remapByExternalId: new Map([['CD_I1', remapTo(907)]]),
      candidateByExternalId: new Map(candidates.map((c) => [c.externalId, c])),
      candidatePlayerAflApiRow: new Map(candidates.filter((c) => c.playerId !== null).map((c) => [c.playerId!, c])),
    });

    // The resolved admin candidate row already exists at remap(P'): CONFIRMED, never written.
    expect(plan([human('CD_I1', 907)]))
      .toEqual({ inserts: [], noops: [{ externalId: 'CD_I1', satisfied: 'already_satisfied' }], stops: [], supersedes: [] });

    // A stale importer row at P (or any other row) never replaces a correction: STOP, never an insert.
    const withImporter = plan([importer('CD_I1', 907)]);
    expect(withImporter.inserts).toEqual([]);
    expect(withImporter.stops).toEqual([{
      externalId: 'CD_I1',
      reason: 'the ledger records a correction for this provider, but its external_identities row is '
        + 'not the resolved corrected identity (a stale or conflicting row never replaces a correction)',
    }]);

    // No external_identities row at all for this provider: STOP, never an insert (D15 never
    // creates corrected authority).
    const noRow = plan([]);
    expect(noRow.inserts).toEqual([]);
    expect(noRow.stops).toEqual([{
      externalId: 'CD_I1',
      reason: 'the ledger records a correction for this provider, but no resolved external_identities row '
        + 'exists for it (D15 never creates corrected authority)',
    }]);
  });

  it('C5 (OD-3) — the bijection checker reports both directions, and only human resolved rows count', () => {
    const ledgerRows: AflApiAdjudicationLedgerRow[] = [
      { id: 1, externalId: 'CD_I1', action: 'linked', playerId: 1, playerIdentity: 'a', supersedesId: null },
      { id: 2, externalId: 'CD_I2', action: 'linked', playerId: 2, playerIdentity: 'b', supersedesId: null },
      { id: 3, externalId: 'CD_I2', action: 'revoked', playerId: 2, playerIdentity: 'b', supersedesId: 2 },
      { id: 4, externalId: 'CD_I3', action: 'linked', playerId: 3, playerIdentity: 'c', supersedesId: null },
    ];
    const row = (externalId: string, status = 'resolved', matchMethod: string | null = AFL_API_ADMIN_MATCH_METHOD) =>
      ({ externalId, status, matchMethod });
    expect(checkAflApiAdjudicationBijection({ ledgerRows, resolvedRows: [row('CD_I1'), row('CD_I3')] })).toEqual([]);
    expect(checkAflApiAdjudicationBijection({ ledgerRows, resolvedRows: [row('CD_I1')] }))
      .toEqual([{ kind: 'ledger_without_row', externalId: 'CD_I3' }]);
    // A net-revoked provider with a human row, and a human row with no ledger at all.
    expect(checkAflApiAdjudicationBijection({
      ledgerRows, resolvedRows: [row('CD_I1'), row('CD_I2'), row('CD_I3'), row('CD_I9')],
    })).toEqual([
      { kind: 'row_without_ledger', externalId: 'CD_I2' },
      { kind: 'row_without_ledger', externalId: 'CD_I9' },
    ]);
    // A resolved row under any other method is not a human identity, on either side.
    expect(checkAflApiAdjudicationBijection({
      ledgerRows, resolvedRows: [row('CD_I1'), row('CD_I3'), row('CD_I9', 'resolved', 'afl_api_stat_vector_season')],
    })).toEqual([]);
    expect(checkAflApiAdjudicationBijection({
      ledgerRows, resolvedRows: [row('CD_I1'), row('CD_I3', 'resolved', 'afl_api_stat_vector_season')],
    })).toEqual([{ kind: 'ledger_without_row', externalId: 'CD_I3' }]);
  });

  it('is contract-coherent alongside every other table', () => {
    expect(promotionContractProblems()).toEqual([]);
  });
});

/**
 * AFLDB-ISSUE-143. §7.4c of docs/production-promotion.md documents two answers for a
 * lineage-bound row that cannot be evidenced; until this issue the checker and the plan
 * could execute neither, so a DEV promotion could never pass `--phase restored`.
 *
 * The executable answer is (2): the table is truncated in the candidate, given no
 * `pg_restore` line, expected to read 0 rows, named in the audit marker, and retained in
 * full in the pre-cutover dump and the kept pre-rebuild database. What these tests hold it
 * to is that it is a DECLARATION and not a switch — one contract entry drives the gate, the
 * plan and the comparison together, and everything it does not name still refuses.
 */
describe('historical-only / recorded-gap disposition', () => {
  const PROFILE = 'afltables_profile_url';
  const withheldOnDev = ['data_edits', 'player_link_resolutions'];

  const synthetic = (over: Partial<TableTreatment>): TableTreatment => ({
    schema: 'public', name: 't', subsystem: 's', category: 'operations',
    productionOnly: true, treatment: 'reinstate', compare: 'equal', order: 20,
    lineageRefs: [{
      column: 'row_id', targets: [{ entity: 'players', identity: PROFILE }], remediation: 'x',
    }],
    note: 'n', ...over,
  });
  const declaration = (over: Partial<NonNullable<TableTreatment['historicalOnly']>> = {}) => ({
    environments: ['dev'] as const, columns: ['row_id'], decidedBy: 'd', summary: 's', reason: 'r', ...over,
  });

  it('the real contract is coherent, and declares nothing for production', () => {
    expect(() => assertContractCoherent()).not.toThrow();
    expect(historicalOnlyTables('prod')).toEqual([]);
    expect(historicalOnlyTables('dev').map((e) => e.table.name).sort()).toEqual(withheldOnDev);
    for (const { table, disposition } of historicalOnlyTables('dev')) {
      expect(disposition.environments, table.name).toEqual(['dev']);
      // Exhaustive by construction: every lineage-bound column is named, so adding one
      // re-opens the decision instead of inheriting it.
      expect([...disposition.columns].sort(), table.name)
        .toEqual(table.lineageRefs!.map((r) => r.column).sort());
      expect(disposition.decidedBy, table.name).toContain('AFLDB-ISSUE-139');
      expect(disposition.reason.length, table.name).toBeGreaterThan(200);
    }
  });

  it('refuses a declaration that is partial, misplaced or unbacked', () => {
    expect(historicalOnlyProblems(synthetic({ historicalOnly: declaration() }))).toEqual([]);
    // A table with two lineage columns and only one named: the other could never be remapped.
    const twoColumns = synthetic({
      lineageRefs: [
        { column: 'a', targets: [{ entity: 'players', identity: PROFILE }], remediation: 'x' },
        { column: 'b', targets: [{ entity: 'players', identity: PROFILE }], remediation: 'x' },
      ],
      historicalOnly: declaration({ columns: ['a'] }),
    });
    expect(historicalOnlyProblems(twoColumns).join(' ')).toContain('does not name its lineage-bound column(s) b');

    expect(historicalOnlyProblems(synthetic({ historicalOnly: declaration({ columns: ['row_id', 'nope'] }) })).join(' '))
      .toContain('names column(s) nope, which are not lineage-bound');
    expect(historicalOnlyProblems(synthetic({ lineageRefs: undefined, historicalOnly: declaration({ columns: [] }) })).join(' '))
      .toContain('declares no lineage-bound column');
    expect(historicalOnlyProblems(synthetic({ treatment: 'reset', historicalOnly: declaration() })).join(' '))
      .toContain("has treatment 'reset'");
    expect(historicalOnlyProblems(synthetic({ historicalOnly: declaration({ environments: [] as never }) })).join(' '))
      .toContain('for no environment');
    expect(historicalOnlyProblems(synthetic({ historicalOnly: declaration({ environments: ['staging'] as never }) })).join(' '))
      .toContain("unknown environment 'staging'");
    for (const field of ['decidedBy', 'summary', 'reason'] as const) {
      expect(historicalOnlyProblems(synthetic({ historicalOnly: declaration({ [field]: '  ' }) })).join(' '), field)
        .toContain(`has an empty ${field}`);
    }
  });

  it('accepts unresolved rows ONLY for the exact declared table, column and environment', () => {
    // The measured AFLDB-ISSUE-139 Phase 4C′ shape, to the row.
    const dev = judgeLineage({
      environment: 'dev',
      columns: [
        { table: 'player_link_resolutions', column: 'player_id', unresolved: 3 },
        { table: 'player_link_resolutions', column: 'target_id', unresolved: 94 },
        { table: 'data_edits', column: 'row_id', unresolved: 15 },
      ],
    });
    expect(dev.verdict).toBe('WARN');
    expect(dev.refused).toEqual([]);
    expect(dev.acceptedTotal).toBe(112);
    expect(dev.accepted.map((a) => `${a.table}.${a.column}`))
      .toEqual(['player_link_resolutions.player_id', 'player_link_resolutions.target_id', 'data_edits.row_id']);
    for (const a of dev.accepted) expect(a.decidedBy).toContain('AFLDB-ISSUE-139');

    // The SAME rows, under the production contract: refused, exactly as before this issue.
    const prod = judgeLineage({
      environment: 'prod',
      columns: [
        { table: 'player_link_resolutions', column: 'target_id', unresolved: 94 },
        { table: 'data_edits', column: 'row_id', unresolved: 15 },
      ],
    });
    expect(prod.verdict).toBe('FAIL');
    expect(prod.accepted).toEqual([]);
    expect(prod.refusedTotal).toBe(109);
  });

  it('still refuses another table, another column, and a column that resolved anyway', () => {
    const mixed = judgeLineage({
      environment: 'dev',
      columns: [
        { table: 'player_link_resolutions', column: 'target_id', unresolved: 94 },
        // A column of a DECLARED table that the declaration does not name.
        { table: 'player_link_resolutions', column: 'some_future_column', unresolved: 1 },
        // An undeclared table, and one that is not in the contract at all.
        { table: 'nl_search_review', column: 'search_id', unresolved: 2 },
        { table: 'not_in_the_contract', column: 'x', unresolved: 5 },
      ],
    });
    expect(mixed.verdict).toBe('FAIL');
    expect(mixed.refused.map((r) => `${r.table}.${r.column}`))
      .toEqual(['player_link_resolutions.some_future_column', 'nl_search_review.search_id', 'not_in_the_contract.x']);
    expect(mixed.refusedTotal).toBe(8);
    expect(mixed.acceptedTotal).toBe(94);

    // Nothing unresolved is nothing to judge, and a clean lineage change is still a WARN.
    expect(judgeLineage({ environment: 'dev', columns: [
      { table: 'data_edits', column: 'row_id', unresolved: 0 },
    ] })).toMatchObject({ verdict: 'WARN', accepted: [], refused: [] });

    expect(isHistoricalOnlyColumn('player_link_resolutions', 'target_id', 'dev')).toBe(true);
    expect(isHistoricalOnlyColumn('player_link_resolutions', 'target_id', 'prod')).toBe(false);
    expect(isHistoricalOnlyColumn('player_link_resolutions', 'other', 'dev')).toBe(false);
    expect(isHistoricalOnlyColumn('data_submissions', 'import_batch_id', 'dev')).toBe(false);
  });

  it('production and the default are unchanged in every derived view', () => {
    expect(reinstatedPublicTables()).toEqual(reinstatedPublicTables('prod'));
    for (const name of withheldOnDev) {
      const table = contractByName(name)!;
      expect(reinstatedPublicTables('prod'), name).toContain(name);
      expect(historicalOnlyFor(table, 'prod'), name).toBeUndefined();
      expect(effectiveTreatment(table, 'prod'), name).toBe('reinstate');
      expect(effectiveCompare(table, 'prod'), name).toBe('equal');
      expect(tablesWithTreatment('reinstate', 'prod'), name).toContain(name);
      // …and withheld on DEV, in all four views at once.
      expect(reinstatedPublicTables('dev'), name).not.toContain(name);
      expect(effectiveTreatment(table, 'dev'), name).toBe('reset');
      expect(effectiveCompare(table, 'dev'), name).toBe('zero');
      expect(tablesWithTreatment('reinstate', 'dev'), name).not.toContain(name);
      expect(tablesWithTreatment('reset', 'dev'), name).not.toContain(name);
      // Still truncated: the candidate keeps none of the rebuilt copy either, which is what
      // makes `compare: zero` true and what stops test-state rows surviving the promotion.
      expect(truncatedPublicTables(), name).toContain(name);
      expect(truncateSql(), name).toContain(`"public"."${name}"`);
    }
    const base = { oldDatabase: 'afldb_prod', preCutoverDump: '/backups/pre.dump', rebuiltDump: '/backups/rebuilt.dump' };
    const prodPlan = reinstatePlan({ ...base, candidate: 'afldb_prod_candidate_x' });
    expect(prodPlan).not.toContain('HISTORICAL-ONLY');
    expect(prodPlan).toContain('--table=player_link_resolutions');
    expect(prodPlan).toContain('--table=data_edits');
    expect(resyncIdentitySql('prod')).toBe(resyncIdentitySql());
    expect(auditMarkerSql({ candidate: 'c', oldDatabase: 'o', preCutoverDump: 'p', rebuiltDump: 'r' }))
      .toContain("'historical_only', to_jsonb(ARRAY[]::text[])");
  });

  it('the DEV plan visibly omits the withheld tables and generates no write for their rows', () => {
    const dev = reinstatePlan({
      candidate: 'afldb_dev_candidate_x', oldDatabase: 'afldb_dev',
      preCutoverDump: '/backups/pre.dump', rebuiltDump: '/backups/rebuilt.dump', environment: 'dev',
    });
    expect(dev).toContain('INTENTIONALLY NOT REINSTATED (AFLDB-ISSUE-143 historical-only / recorded gap)');
    for (const name of withheldOnDev) {
      expect(dev, name).toContain(`public.${name} — AFLDB-ISSUE-139`);
      // No restore line, and no write of any kind naming the table outside the comments.
      expect(dev, name).not.toContain(`--table=${name}`);
      for (const line of dev.split('\n').filter((l) => !l.trimStart().startsWith('#'))) {
        expect(line, `${name}: ${line}`).not.toMatch(new RegExp(`\\b(INSERT|UPDATE|DELETE)\\b.*${name}`));
      }
    }
    // The reader is told where the rows went, and that the candidate must read empty.
    expect(dev).toContain('/backups/pre.dump');
    expect(dev).toContain('afldb_dev_pre_rebuild_<stamp>');
    expect(dev).toContain('expects 0 rows');
    expect(dev).toContain('Nothing is deleted');
    // Every other reinstated table is untouched, in the same order (the staged tables of
    // AFLDB-ISSUE-151 have no plain restore line in either environment).
    const devGroups = reinstateGroups('dev');
    expect([...dev.matchAll(/--exit-on-error --table=([a-z_]+)/g)].map((m) => m[1]))
      .toEqual([...devGroups.direct, ...devGroups.dependants]);
    expect(reinstatedPublicTables('dev').length).toBe(reinstatedPublicTables('prod').length - 2);
  });

  it('the DEV audit marker records the gap, the table and the deciding issue', () => {
    const sql = auditMarkerSql({
      candidate: 'afldb_dev_candidate_x', oldDatabase: 'afldb_dev',
      preCutoverDump: 'p', rebuiltDump: 'r', environment: 'dev',
    });
    for (const name of withheldOnDev) {
      expect(sql, name).toContain(`${name} (AFLDB-ISSUE-139`);
      expect(sql, name).toContain(`${name}: NOT reinstated on a DEV promotion`);
    }
    expect(sql).toContain("'historical_only', to_jsonb(ARRAY[");
    // And they are no longer claimed as reinstated.
    expect(sql).toMatch(/'reinstated', to_jsonb\(ARRAY\[[^\]]*\]\)/);
    const reinstated = sql.match(/'reinstated', to_jsonb\(ARRAY\[([^\]]*)\]\)/)![1];
    for (const name of withheldOnDev) expect(reinstated, name).not.toContain(`'${name}'`);
  });

  it('the remap file writes no statement for a withheld column, and still remaps the rest', () => {
    const unresolvable = resolveLineageRemap({
      entity: 'award_winners', rule: 'none', referencedIds: [7, 9],
      replacedIdentities: [], candidateIdentities: [],
    });
    const evidenced = resolveLineageRemap({
      entity: 'import_batches', rule: PROFILE, referencedIds: [151],
      replacedIdentities: [{ id: 151, identity: 'players/B/Craig_Bradley.html' }],
      candidateIdentities: [{ id: 907, identity: 'players/B/Craig_Bradley.html' }],
    });
    const sql = lineageRemapSql({
      candidate: 'afldb_dev_candidate_x', oldDatabase: 'afldb_dev', environment: 'dev',
      plans: [
        {
          table: 'player_link_resolutions', column: 'target_id', kindColumn: 'target_table',
          kind: 'award_winners', entity: 'award_winners', rule: 'none',
          remediation: 'unused here', rows: [{ rowId: 1, oldValue: 7 }, { rowId: 2, oldValue: 9 }],
          remap: unresolvable,
        },
        // An undeclared table under the same environment: the AFLDB-ISSUE-142 path, intact.
        {
          table: 'data_submissions', column: 'import_batch_id', entity: 'import_batches', rule: PROFILE,
          remediation: 'unused here', rows: [{ rowId: 5, oldValue: 151 }], remap: evidenced,
        },
      ],
    });
    expect(sql).toContain('-- HISTORICAL-ONLY (AFLDB-ISSUE-143) under --environment dev:');
    expect(sql).toContain('NONE of them reinstated, so NONE of them remapped.');
    expect(sql).toContain('afldb_dev_pre_rebuild_<stamp>');
    expect(sql).not.toMatch(/player_link_resolutions.*\bUPDATE\b|UPDATE[^\n]*player_link_resolutions/);
    expect(sql).not.toContain('-- UNRESOLVED player_link_resolutions');
    // The stable row still takes the existing remap path, guarded by the value it was proved
    // against, and the verification query covers it and only it.
    expect(sql).toContain('UPDATE "public"."data_submissions" SET "import_batch_id" = 907'
      + ' WHERE "id" = 5 AND "import_batch_id" = 151;');
    expect(sql).toContain('SELECT t."id", t."import_batch_id" FROM "public"."data_submissions" t');
    expect(sql).not.toContain('SELECT t."id", t."target_id"');
    expect(sql).toContain('Every referenced id was evidenced');
    expect(sql).toContain('1 column(s) are HISTORICAL-ONLY by contract');
    expect(sql).not.toMatch(/\b(DELETE|INSERT|TRUNCATE|ALTER|DROP)\b/);
  });

  it('fails closed if a historical-only table ever receives a generated remap write', () => {
    const remap = resolveLineageRemap({
      entity: 'award_winners', rule: 'none', referencedIds: [17],
      replacedIdentities: [], candidateIdentities: [],
    });
    const plans = [{
      table: 'player_link_resolutions', column: 'target_id', kindColumn: 'target_table',
      kind: 'award_winners', entity: 'award_winners', rule: 'none' as const,
      remediation: 'not reinstated', rows: [{ rowId: 4, oldValue: 17 }], remap,
    }];
    const valid = lineageRemapSql({
      candidate: 'afldb_dev_candidate_x', oldDatabase: 'afldb_dev', environment: 'dev', plans,
    });
    expect(lineageRemapProblems(valid, plans, 'dev')).toEqual([]);
    const unsafe = valid.replace('COMMIT;', 'UPDATE "public"."player_link_resolutions" SET "target_id" = 99;\nCOMMIT;');
    expect(lineageRemapProblems(unsafe, plans, 'dev'))
      .toEqual(['historical-only table player_link_resolutions receives a generated remap write']);
  });

  it('introduces no name matching and no generic override flag', () => {
    const inventory = readFileSync(join(REPO, 'tools', 'db', 'promotion-inventory.ts'), 'utf8');
    const checker = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    for (const source of [inventory, checker]) {
      expect(source).not.toMatch(/\bilike\b|similarity|levenshtein|soundex/i);
      expect(source).not.toMatch(/display_name|search_name|full_name/i);
    }
    // The disposition is reachable only from the contract: no command-line flag, and no
    // environment-blind acceptance.
    expect(checker).not.toMatch(/--allow-unresolved|--ignore-lineage|--force/);
    expect(checker).toContain('judgeLineage');
    // Acceptance is decided per (table, column, environment) — never per verdict.
    const gate = checker.slice(checker.indexOf('async function gateLineageIdentity'),
                              checker.indexOf('async function gateFingerprint'));
    expect(gate).toMatch(/unresolvedTotal === 0 \? 'WARN' : 'FAIL'/);
    expect(gate).toContain('const unresolvedTotal = judgement.refusedTotal;');
    expect(gate).toContain('historicalOnlyFor(t, environment)');
  });
});

/**
 * AFLDB-ISSUE-151. Met on the first production promotion (stamp 20260907-234124): the old
 * database's external_grid_sources row 1 carried ingest_source_id 57 (sources 57 = gridley),
 * the rebuilt candidate's gridley row is sources 7 and its id 57 does not exist. The remap
 * of AFLDB-ISSUE-142 resolved it correctly (57 -> gridley -> 7) but the plan restored the
 * table straight into public FIRST, where the NOT NULL immediate FK refuses 57 before any
 * UPDATE can run. The fix: such a table is STAGED — restored into promotion_staging with no
 * constraints, remapped there by the evidenced file, then promoted under the FK with its ids
 * preserved. These tests hold the plan to that shape and to everything it must not do.
 */
describe('staged reinstatement of NOT NULL lineage-bound references', () => {
  const PLAN_INPUT = {
    candidate: 'afldb_prod_candidate_20260907-234124', oldDatabase: 'afldb_prod',
    preCutoverDump: '/home/arm/backups/afldb/pre.dump', rebuiltDump: '/home/arm/afldb_test_rebuilt.dump',
  } as const;
  const gridSources = contractByName('external_grid_sources')!;

  /** The exact production case, resolved the way --phase restored resolves it. */
  function productionCaseRemap() {
    return resolveLineageRemap({
      entity: 'sources', rule: 'source_key', referencedIds: [57],
      replacedIdentities: [{ id: 57, identity: 'gridley' }],
      candidateIdentities: [{ id: 7, identity: 'gridley' }],
    });
  }
  function productionCasePlan(remap = productionCaseRemap()) {
    return {
      table: 'external_grid_sources', column: 'ingest_source_id', entity: 'sources',
      rule: 'source_key' as const, remediation: gridSources.lineageRefs![0].remediation,
      rows: [{ rowId: 1, oldValue: 57 }], remap,
    };
  }

  it('stages exactly the tables the contract makes stageable — decided by shape, not by name', () => {
    expect(isStagedReinstatement(gridSources)).toBe(true);
    expect(stagedLineageColumns(gridSources)).toEqual([
      { column: 'ingest_source_id', references: 'sources', identity: 'source_key' },
    ]);
    for (const environment of ENVIRONMENTS) {
      // Sorted (order, name): brownlow_vote_entry_state and external_grid_sources tie on
      // order 20, so name breaks the tie.
      expect(stagedReinstateTables(environment).map((t) => t.name))
        .toEqual(['afl_api_identity_adjudications', 'brownlow_vote_entry_state', 'external_grid_sources']);
      expect(isStagedLineageColumn('external_grid_sources', 'ingest_source_id', environment)).toBe(true);
      // Neither another column of the same table nor a lineage-bound column elsewhere.
      expect(isStagedLineageColumn('external_grid_sources', 'code', environment)).toBe(false);
      expect(isStagedLineageColumn('player_link_resolutions', 'player_id', environment)).toBe(false);
      expect(isStagedLineageColumn('data_edits', 'row_id', environment)).toBe(false);
      // AFLDB-ISSUE-155: brownlow_vote_entry_state is staged by match_id (NOT NULL), and its
      // nullable player-slot columns are staged TOO — table-level, not column-level — because
      // the whole row sits in promotion_staging until match_id is settled.
      expect(isStagedLineageColumn('brownlow_vote_entry_state', 'match_id', environment)).toBe(true);
      expect(isStagedLineageColumn('brownlow_vote_entry_state', 'three_player_id', environment)).toBe(true);
      expect(isStagedLineageColumn('brownlow_vote_entry_state', 'two_player_id', environment)).toBe(true);
      expect(isStagedLineageColumn('brownlow_vote_entry_state', 'one_player_id', environment)).toBe(true);
    }
    // The nullable exception path (§7.4) and the NOT NULL refusal path (§7.4b, import_batch_id)
    // are untouched: neither shape is staged.
    for (const t of publicContractTables()) {
      for (const ref of t.footballRefs ?? []) {
        const stable = stableLineageTargetForFootballRef(t, ref.column, ref.references);
        const staged = stagedLineageColumns(t).some((c) => c.column === ref.column);
        expect(staged, `${t.name}.${ref.column}`).toBe(!ref.nullable && stable !== undefined);
      }
    }
    expect(stagedLineageColumns(contractByName('data_submissions')!)).toEqual([]);
    expect(stagedLineageColumns(contractByName('player_link_resolutions')!)).toEqual([]);
    expect(stagedLineageColumns(contractByName('external_grids')!)).toEqual([]);
  });

  it('is a property of the reference, proven on synthetic tables', () => {
    const base = {
      schema: 'public' as const, subsystem: 's', category: 'operations' as const, productionOnly: true,
      treatment: 'reinstate' as const, compare: 'equal' as const, order: 20, note: 'n',
    };
    const notNullStable: TableTreatment = {
      ...base, name: 'synthetic_a',
      footballRefs: [{ column: 'source_id', references: 'sources', nullable: false, remediation: 'r' }],
      lineageRefs: [{ column: 'source_id', targets: [{ entity: 'sources', identity: 'source_key' }], remediation: 'r' }],
    };
    const nullableStable: TableTreatment = { ...notNullStable, name: 'synthetic_b',
      footballRefs: [{ column: 'source_id', references: 'sources', nullable: true }] };
    const notNullNoIdentity: TableTreatment = { ...notNullStable, name: 'synthetic_c',
      lineageRefs: [{ column: 'source_id', targets: [{ entity: 'sources', identity: 'none' }], remediation: 'r' }] };
    const notNullNoLineage: TableTreatment = { ...notNullStable, name: 'synthetic_d', lineageRefs: undefined };
    const reset: TableTreatment = { ...notNullStable, name: 'synthetic_e', treatment: 'reset', lineageRefs: undefined };
    expect(isStagedReinstatement(notNullStable)).toBe(true);
    expect(isStagedReinstatement(nullableStable)).toBe(false);
    expect(isStagedReinstatement(notNullNoIdentity)).toBe(false);
    expect(isStagedReinstatement(notNullNoLineage)).toBe(false);
    expect(isStagedReinstatement(reset)).toBe(false);
    expect(stagedReinstatementProblems(notNullStable)).toEqual([]);
    // A polymorphic column cannot be promoted by the generic INSERT … SELECT *, so the contract
    // refuses to stage it rather than generating a plan that only looks safe.
    const polymorphic: TableTreatment = { ...notNullStable, name: 'synthetic_f',
      lineageRefs: [{ column: 'source_id', kindColumn: 'kind',
        targets: [{ kind: 'x', entity: 'sources', identity: 'source_key' }], remediation: 'r' }] };
    expect(stagedReinstatementProblems(polymorphic)).toEqual([
      'stages polymorphic column source_id, which the staged promotion does not support',
    ]);
    expect(promotionContractProblems([...PROMOTION_CONTRACT, polymorphic])).toContain(
      'public.synthetic_f stages polymorphic column source_id, which the staged promotion does not support',
    );
  });

  it('splits the restore into direct, staged and dependants, and the planned order is still FK-safe', () => {
    for (const environment of ENVIRONMENTS) {
      const groups = reinstateGroups(environment);
      expect(groups.staged).toEqual(['afl_api_identity_adjudications', 'brownlow_vote_entry_state', 'external_grid_sources']);
      expect(groups.dependants).toEqual(['external_grids', 'external_grid_axes']);
      expect(groups.direct).not.toContain('brownlow_vote_entry_state');
      expect(groups.direct).not.toContain('external_grid_sources');
      expect(groups.direct).not.toContain('external_grids');
      expect(groups.direct).not.toContain('external_grid_axes');
      const planned = plannedReinstateOrder(environment);
      expect([...planned].sort()).toEqual([...reinstatedPublicTables(environment)].sort());
      expect(planned.indexOf('external_grids')).toBeGreaterThan(planned.indexOf('external_grid_sources'));
      expect(planned.indexOf('external_grid_axes')).toBeGreaterThan(planned.indexOf('external_grids'));
      for (const t of publicContractTables()) {
        if (!planned.includes(t.name)) continue;
        for (const parent of t.restoreAfter ?? []) {
          expect(planned.indexOf(parent), `${t.name} after ${parent}`).toBeLessThan(planned.indexOf(t.name));
        }
      }
    }
    expect(promotionContractProblems()).toEqual([]);
  });

  it('resolves the production case through sources.key and writes the UPDATE into the staging copy', () => {
    const remap = productionCaseRemap();
    expect(remap.mapped).toEqual([{ oldId: 57, identity: 'gridley', newId: 7 }]);
    expect(remap.unresolved).toEqual([]);
    expect(remap.unchanged).toBe(0);
    const sql = lineageRemapSql({ candidate: PLAN_INPUT.candidate, oldDatabase: 'afldb_prod', environment: 'prod',
      plans: [productionCasePlan(remap)] });
    expect(sql).toContain('--   57 -> gridley -> 7');
    expect(sql).toContain('UPDATE "promotion_staging"."external_grid_sources" SET "ingest_source_id" = 7'
      + ' WHERE "id" = 1 AND "ingest_source_id" = 57;');
    // The row keeps its own id (the guard is on id = 1), and nothing is written in public.
    expect(sql).not.toMatch(/UPDATE "public"\."external_grid_sources"/);
    expect(sql).not.toMatch(/\b(DELETE|INSERT|TRUNCATE|ALTER|DROP)\b/);
    // Never by name: the display name of the source appears nowhere in the file.
    expect(sql).not.toMatch(/Gridley/);
    expect(sql).toContain('FROM "promotion_staging"."external_grid_sources" t');
    expect(sql).toContain('NOT IN (SELECT id FROM (VALUES (7, \'gridley\')');
    expect(lineageRemapProblems(sql, [productionCasePlan(remap)], 'prod')).toEqual([]);
  });

  it('still fails closed when the stable identity cannot be evidenced, and never fabricates the row', () => {
    const absent = resolveLineageRemap({
      entity: 'sources', rule: 'source_key', referencedIds: [57],
      replacedIdentities: [{ id: 57, identity: 'gridley' }],
      candidateIdentities: [],
    });
    expect(absent.unresolved).toEqual([{ oldId: 57, reason: 'identity_absent_in_candidate', identity: 'gridley' }]);
    for (const environment of ENVIRONMENTS) {
      expect(judgeLineage({ environment, columns: [
        { table: 'external_grid_sources', column: 'ingest_source_id', unresolved: 1 },
      ] }).verdict).toBe('FAIL');
    }
    const sql = lineageRemapSql({ candidate: PLAN_INPUT.candidate, oldDatabase: 'afldb_prod', environment: 'prod',
      plans: [productionCasePlan(absent)] });
    expect(sql.split('\n').filter((l) => l.startsWith('UPDATE'))).toHaveLength(0);
    expect(sql).toContain('-- UNRESOLVED external_grid_sources.ingest_source_id = 57 (identity_absent_in_candidate, identity gridley)');
    expect(sql).not.toMatch(/INSERT/);
    // And the promotion refuses the unsettled integer before any INSERT, naming the rule.
    const promote = promoteStagedSql('prod');
    expect(promote).toContain("external_grid_sources.ingest_source_id still carries the replaced database''s id(s)");
    expect(promote).toContain('never insert a sources row');
    expect(promote.indexOf('RAISE EXCEPTION')).toBeLessThan(promote.indexOf('INSERT INTO "public"."external_grid_sources"'));
  });

  it('refuses a remap that writes a staged column in public instead of the staging copy', () => {
    const plans = [productionCasePlan()];
    const good = lineageRemapSql({ candidate: 'c', oldDatabase: 'o', environment: 'prod', plans });
    const bad = good.replace('UPDATE "promotion_staging"."external_grid_sources"', 'UPDATE "public"."external_grid_sources"');
    expect(bad).not.toBe(good);
    expect(lineageRemapProblems(bad, plans, 'prod')).toEqual([
      'staged table external_grid_sources receives a generated remap write in public instead of promotion_staging',
    ]);
  });

  it('the generated plan never plainly restores the staged table, and orders stage -> remap -> promote -> dependants', () => {
    for (const environment of ENVIRONMENTS) {
      const plan = reinstatePlan({ ...PLAN_INPUT, environment });
      expect(plan).not.toMatch(/--exit-on-error --table=external_grid_sources(\s|$)/);
      const at = (needle: string) => { const i = plan.indexOf(needle); expect(i, needle).toBeGreaterThanOrEqual(0); return i; };
      const groups = reinstateGroups(environment);
      const lastDirect = plan.lastIndexOf(`--exit-on-error --table=${groups.direct.at(-1)} `);
      const stage = at('-f promotion-stage.sql');
      const restore = at('--table=external_grid_sources -f - \'/home/arm/backups/afldb/pre.dump\'');
      const redirect = at(`| sed -e '${stagedCopyRedirect('external_grid_sources')}' > promotion-stage-external_grid_sources.sql`);
      const guard = at("grep -q '^COPY promotion_staging.external_grid_sources (' promotion-stage-external_grid_sources.sql");
      const load = at('--single-transaction -f promotion-stage-external_grid_sources.sql');
      const remap = at('-f "$LINEAGE_REMAP_SQL"');
      const promote = at('-f promotion-promote-staged.sql');
      const grids = at('--exit-on-error --table=external_grids ');
      const axes = at('--exit-on-error --table=external_grid_axes ');
      const aflw = at('--schema=staging_aflw --table=seasons');
      const resync = at('-f promotion-resync-identity.sql');
      expect([lastDirect, stage, restore, redirect, guard, load, remap, promote, grids, axes, aflw, resync])
        .toEqual([lastDirect, stage, restore, redirect, guard, load, remap, promote, grids, axes, aflw, resync].slice().sort((a, b) => a - b));
      expect(plan).toContain('LINEAGE_REMAP_SQL is the file --phase restored wrote through --lineage-remap-out');
      expect(plan).toContain('AFLDB-ISSUE-151');
      // The staged restore is the only line of its kind, and it is the redirected script that is loaded.
      expect((plan.match(/--table=external_grid_sources -f - /g) ?? []).length).toBe(1);
      expect((plan.match(/-f promotion-promote-staged\.sql/g) ?? []).length).toBe(1);
      expect(plan).not.toMatch(/postgres(ql)?:\/\//);
    }
  });

  it('the staging and promotion SQL preserve ids, keep the FK in force and leave nothing behind', () => {
    const stage = stageSql();
    expect(stage).toContain('CREATE SCHEMA "promotion_staging";');
    expect(stage).toContain('CREATE TABLE "promotion_staging"."external_grid_sources" (LIKE "public"."external_grid_sources");');
    expect(stage).not.toMatch(/INCLUDING/);
    expect(stage).toMatch(/^BEGIN;/m);
    expect(stage).toMatch(/^COMMIT;/m);
    const promote = promoteStagedSql();
    expect(promote).toContain('INSERT INTO "public"."external_grid_sources" OVERRIDING SYSTEM VALUE'
      + ' SELECT * FROM "promotion_staging"."external_grid_sources" ORDER BY "id";');
    expect(promote).toContain('DROP TABLE "promotion_staging"."external_grid_sources";');
    expect(promote).toContain('DROP SCHEMA "promotion_staging";');
    expect(promote).toContain('is empty: the staged restore (plan step 2b) did not run');
    // Refuses BEFORE the INSERT, in the same transaction, and touches nothing else.
    expect(promote.indexOf('RAISE EXCEPTION')).toBeLessThan(promote.indexOf('INSERT INTO'));
    expect(promote).not.toMatch(/\b(UPDATE|DELETE|TRUNCATE|CASCADE)\b/);
    for (const text of [stage, promote, reinstatePlan(PLAN_INPUT)]) {
      expect(text).not.toMatch(/session_replication_role|DISABLE TRIGGER|DROP CONSTRAINT|SET CONSTRAINTS|DEFERRABLE|NOT VALID|--disable-triggers|--superuser/i);
      expect(text).not.toMatch(/INSERT INTO "public"\."sources"/);
    }
    // The identity sequence of the promoted table is still re-synced afterwards.
    expect(resyncIdentitySql()).toContain("'external_grid_sources'");
    expect(stagedPlanProblems(generatedPlanArtifacts('prod'))).toEqual([]);
    expect(stagedPlanProblems(generatedPlanArtifacts('dev'), 'dev')).toEqual([]);
  });

  it('the plan validator refuses the unsafe plain restore, a misordered lifecycle and a constraint bypass', () => {
    const good = generatedPlanArtifacts('prod');
    const restoreLine = 'pg_restore --dbname="$CANDIDATE_DSN" --data-only --no-owner --no-privileges \\\n'
      + "           --single-transaction --exit-on-error --table=external_grid_sources '/backups/pre.dump'\n";
    // The pre-fix shape: a plain restore of the staged table before anything else.
    const plain = { ...good, reinstate: good.reinstate.replace('psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f promotion-stage.sql', `${restoreLine}psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f promotion-stage.sql`) };
    expect(stagedPlanProblems(plain)).toContain('staged table external_grid_sources receives a plain pg_restore into public');
    expect(promotionPlanProblems(plain)).toContain('public restore order differs from the prod contract');
    // Promotion before the remap: the old integer would meet the FK.
    const remapLine = 'psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f "$LINEAGE_REMAP_SQL"';
    const promoteLine = 'psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 -f promotion-promote-staged.sql';
    const swapped = { ...good, reinstate: good.reinstate.replace(remapLine, '@@R@@').replace(promoteLine, remapLine).replace('@@R@@', promoteLine) };
    expect(stagedPlanProblems(swapped)).toContain('staged lifecycle is not ordered direct restores -> stage -> remap -> promote -> dependants');
    // A dependant restored before the promotion, and the remap dropped altogether.
    const early = { ...good, reinstate: good.reinstate.replace(promoteLine, '@@P@@').replace(/pg_restore[^\n]*\n[^\n]*--table=external_grids '[^\n]*\n/, (m) => `${m}${promoteLine}\n`).replace('@@P@@\n', '') };
    expect(stagedPlanProblems(early)).toContain('staged lifecycle is not ordered direct restores -> stage -> remap -> promote -> dependants');
    const noRemap = { ...good, reinstate: good.reinstate.replace(remapLine, '') };
    expect(stagedPlanProblems(noRemap)).toContain('plan must apply the lineage remap exactly once');
    // Every constraint bypass is refused wherever it appears.
    for (const bypass of ['SET session_replication_role = replica;', 'ALTER TABLE "public"."external_grid_sources" DISABLE TRIGGER ALL;',
      'ALTER TABLE "public"."external_grid_sources" DROP CONSTRAINT "external_grid_sources_ingest_source_id_fkey";',
      'SET CONSTRAINTS ALL DEFERRED;']) {
      expect(stagedPlanProblems({ ...good, stage: `${good.stage}${bypass}\n` }), bypass).toContain('stage bypasses or weakens a constraint');
      expect(stagedPlanProblems({ ...good, promoteStaged: `${good.promoteStaged}${bypass}\n` }), bypass).toContain('promoteStaged bypasses or weakens a constraint');
    }
    expect(stagedPlanProblems({ ...good, reinstate: `${good.reinstate}pg_restore --disable-triggers …\n` })).toContain('reinstate bypasses or weakens a constraint');
    // The promotion must keep the ids and drop the staging copy; the redirect must be present.
    // Dropping OVERRIDING SYSTEM VALUE is refused for EVERY staged table, and per table: the
    // validator walks reinstateGroups().staged, so a plan that keeps the ids of one staged table
    // and reassigns another's is caught, naming exactly the offender. (Asserted with both a
    // replaceAll and a single-occurrence replace so neither table can be covered by the other.)
    const staged = reinstateGroups('prod').staged;
    expect(staged).toEqual(['afl_api_identity_adjudications', 'brownlow_vote_entry_state', 'external_grid_sources']);
    const noOverride = { ...good, promoteStaged: good.promoteStaged.replaceAll(' OVERRIDING SYSTEM VALUE', '') };
    expect(stagedPlanProblems(noOverride))
      .toEqual(staged.map((t) => `promotion-promote-staged.sql does not promote ${t} with its ids preserved`));
    for (const table of staged) {
      const one = {
        ...good,
        promoteStaged: good.promoteStaged.replace(
          `INSERT INTO "public"."${table}" OVERRIDING SYSTEM VALUE`, `INSERT INTO "public"."${table}"`),
      };
      expect(one.promoteStaged, table).not.toBe(good.promoteStaged);
      expect(stagedPlanProblems(one))
        .toEqual([`promotion-promote-staged.sql does not promote ${table} with its ids preserved`]);
    }
    const noRedirect = { ...good, reinstate: good.reinstate.replace(stagedCopyRedirect('external_grid_sources'), 's/x/y/') };
    expect(stagedPlanProblems(noRedirect)).toContain('staged table external_grid_sources restore does not redirect its COPY to promotion_staging');
    const cascade = { ...good, promoteStaged: good.promoteStaged.replace('DROP SCHEMA "promotion_staging";', 'DROP SCHEMA "promotion_staging" CASCADE;') };
    expect(stagedPlanProblems(cascade)).toContain('staged lifecycle uses CASCADE');
    expect(() => assertPromotionPlanCoherent(plain)).toThrow(PromotionRefused);
  });

  it('the COPY redirect is anchored to the dump header and is the only edit of the restore stream', () => {
    expect(stagedCopyRedirect('external_grid_sources'))
      .toBe('s/^COPY public\\.external_grid_sources (/COPY promotion_staging.external_grid_sources (/');
    expect(STAGING_SCHEMA).toBe('promotion_staging');
    expect(() => stagedCopyRedirect('Bad Name')).toThrow(PromotionRefused);
  });

  it('encodes the invariant that a staged table holds rows unless its contract permits zero: judged at pre-cutover, refused at promotion', () => {
    // AFLDB-ISSUE-247: emptiness alone never proves the staged restore ran, so every table
    // whose contract does NOT declare stagedMayBeEmpty keeps the AFLDB-ISSUE-151 refusal word
    // for word, and the one that does is accepted only on stage-completion evidence.
    const promote = promoteStagedSql();
    expect(promote).toContain('IF staged_rows = 0 THEN');
    expect(promote).toContain('an empty copy is never a legitimate state');
    const requiresRows = stagedReinstateTables('prod').filter((t) => !stagedMayBeEmpty(t)).map((t) => t.name);
    expect(requiresRows).toEqual(['brownlow_vote_entry_state', 'external_grid_sources']);
    // Every staged table carries its OWN emptiness decision — one populated copy never vouches
    // for a sibling that restored nothing.
    for (const name of requiresRows) {
      expect(promote, name).toContain(
        `promotion_staging.${name} is empty: the staged restore (plan step 2b) did not run or restored nothing`);
    }
    expect(promote).not.toContain('promotion_staging.afl_api_identity_adjudications is empty');
    expect((promote.match(/IF staged_rows = 0 THEN/g) ?? []).length).toBe(stagedReinstateTables('prod').length);
    for (const environment of ENVIRONMENTS) {
      const staged = stagedReinstateTables(environment).map((t) => t.name);
      // AFLDB-ISSUE-155: brownlow_vote_entry_state is staged too (match_id is a NOT NULL
      // primary-key reference into rebuilt matches), so the gate now judges two tables.
      expect(staged).toEqual(['afl_api_identity_adjudications', 'brownlow_vote_entry_state', 'external_grid_sources']);
      const ok = judgeStagedSourceRows(
        {
          'public.afl_api_identity_adjudications': 1, 'public.brownlow_vote_entry_state': 4,
          'public.external_grid_sources': 1, 'public.external_grids': 0,
        },
        environment);
      expect(ok).toEqual({
        populated: [
          { table: 'afl_api_identity_adjudications', rows: 1 },
          { table: 'brownlow_vote_entry_state', rows: 4 },
          { table: 'external_grid_sources', rows: 1 },
        ],
        empty: [], emptyPermitted: [], missing: [], verdict: 'PASS',
      });
      // All three at zero: the two that require rows refuse; the permitted one is reported.
      const empty = judgeStagedSourceRows(
        {
          'public.afl_api_identity_adjudications': 0, 'public.brownlow_vote_entry_state': 0,
          'public.external_grid_sources': 0,
        }, environment);
      expect(empty.verdict).toBe('FAIL');
      expect(empty.empty).toEqual(requiresRows);
      expect(empty.emptyPermitted).toEqual([{ table: 'afl_api_identity_adjudications', decidedBy: 'AFLDB-ISSUE-247' }]);
      for (const one of staged) {
        const others = Object.fromEntries(staged.filter((t) => t !== one).map((t) => [`public.${t}`, 2]));
        const oneEmpty = judgeStagedSourceRows({ ...others, [`public.${one}`]: 0 }, environment);
        const permitted = one === 'afl_api_identity_adjudications';
        expect(oneEmpty.verdict, one).toBe(permitted ? 'PASS' : 'FAIL');
        expect(oneEmpty.empty, one).toEqual(permitted ? [] : [one]);
        expect(oneEmpty.emptyPermitted.map((e) => e.table), one).toEqual(permitted ? [one] : []);
        expect(oneEmpty.missing, one).toEqual([]);
        // An ABSENT table refuses whatever its contract says about emptiness.
        const oneAbsent = judgeStagedSourceRows(others, environment);
        expect(oneAbsent.verdict, one).toBe('FAIL');
        expect(oneAbsent.missing, one).toEqual([one]);
        expect(oneAbsent.empty, one).toEqual([]);
      }
      const absent = judgeStagedSourceRows({ 'public.external_grids': 3 }, environment);
      expect(absent.verdict).toBe('FAIL');
      expect(absent.missing).toEqual(staged);
      // Only a staged table is judged: a non-staged reinstated table at 0 is not this gate's business.
      expect(judgeStagedSourceRows(
        {
          'public.afl_api_identity_adjudications': 1, 'public.brownlow_vote_entry_state': 4,
          'public.external_grid_sources': 2, 'public.auth_users': 0,
        },
        environment).verdict).toBe('PASS');
    }
    // The checker applies it at exactly the pre-cutover phase, from the inventory it already took.
    const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    expect(source).toContain("if (phase === 'pre-cutover') gateStagedSourceRows(counts, opts.environment, report);");
    expect(source).toContain('EMPTY, permitted by contract');
    expect(isStagedReinstatement(gridSources)).toBe(true);
    expect(isStagedReinstatement(contractByName('brownlow_vote_entry_state')!)).toBe(true);
  });

  it('an interrupted staged reinstatement fails closed: the leftover schema is refused everywhere and never reused', () => {
    // The generated files never adopt or silently remove an existing staging schema.
    const stage = stageSql();
    const promote = promoteStagedSql();
    expect(stage).toContain('CREATE SCHEMA "promotion_staging";');
    expect(stage).not.toMatch(/IF\s+NOT\s+EXISTS|IF\s+EXISTS|DROP\s+SCHEMA|DROP\s+TABLE/i);
    expect(stage).toContain('never reuse it');
    expect(promote).not.toMatch(/IF\s+EXISTS|IF\s+NOT\s+EXISTS|CREATE\s+SCHEMA/i);
    expect((promote.match(/DROP SCHEMA/g) ?? []).length).toBe(1);
    for (const environment of ENVIRONMENTS) {
      expect(reinstatePlan({ ...PLAN_INPUT, environment })).not.toMatch(/DROP\s+SCHEMA|IF\s+NOT\s+EXISTS/i);
    }
    // The plan validator refuses every shape that would reuse or quietly clean up a leftover.
    const good = generatedPlanArtifacts('prod');
    expect(stagedPlanProblems(good)).toEqual([]);
    const adopt = { ...good, stage: good.stage.replace('CREATE SCHEMA "promotion_staging";', 'CREATE SCHEMA IF NOT EXISTS "promotion_staging";') };
    expect(stagedPlanProblems(adopt)).toContain('stage silently reuses or removes a leftover staging schema');
    expect(stagedPlanProblems(adopt)).toContain('promotion-stage.sql does not create the staging schema');
    const preDrop = { ...good, stage: good.stage.replace('BEGIN;', 'BEGIN;\nDROP SCHEMA "promotion_staging";') };
    expect(stagedPlanProblems(preDrop)).toContain('a leftover staging schema is dropped outside promotion-promote-staged.sql');
    const preDropIfExists = { ...good, stage: good.stage.replace('BEGIN;', 'BEGIN;\nDROP SCHEMA IF EXISTS "promotion_staging" CASCADE;') };
    expect(stagedPlanProblems(preDropIfExists)).toEqual(expect.arrayContaining([
      'staged lifecycle uses CASCADE',
      'stage silently reuses or removes a leftover staging schema',
      'a leftover staging schema is dropped outside promotion-promote-staged.sql',
    ]));
    const planDrop = { ...good, reinstate: good.reinstate.replace('-f promotion-stage.sql', '-c \'DROP SCHEMA promotion_staging\'\npsql "$CANDIDATE_DSN" -f promotion-stage.sql') };
    expect(stagedPlanProblems(planDrop)).toContain('a leftover staging schema is dropped outside promotion-promote-staged.sql');
    const lenientPromote = { ...good, promoteStaged: good.promoteStaged.replace('DROP SCHEMA "promotion_staging";', 'DROP SCHEMA IF EXISTS "promotion_staging";') };
    expect(stagedPlanProblems(lenientPromote)).toEqual(expect.arrayContaining([
      'promoteStaged silently reuses or removes a leftover staging schema',
      'promotion-promote-staged.sql does not drop the staging schema',
    ]));
    for (const bad of [adopt, preDrop, planDrop, lenientPromote]) expect(() => assertPromotionPlanCoherent(bad)).toThrow(PromotionRefused);
    // The checker refuses a leftover at EVERY phase, before the phase-specific gates, and its
    // verdict tells the operator to inspect first, never reuse, and drop only by hand.
    expect(judgeStagingLeftover(null)).toEqual({ verdict: 'PASS', lines: ['schema promotion_staging is absent'] });
    const bare = judgeStagingLeftover([]);
    expect(bare.verdict).toBe('FAIL');
    expect(bare.lines.join('\n')).toContain('it holds no tables');
    const left = judgeStagingLeftover([{ table: 'external_grid_sources', rows: 1 }]);
    expect(left.verdict).toBe('FAIL');
    const text = left.lines.join('\n');
    for (const needle of ['did not finish', 'promotion_staging.external_grid_sources', '1 row(s)', 'Inspect it before anything else',
      'Never reuse it', 'nothing generated drops it', 'Drop it by hand', 'regenerate the plan']) {
      expect(text, needle).toContain(needle);
    }
    const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    const leftoverCall = source.indexOf('await gateStagingLeftover(conn.q, report);');
    expect(leftoverCall).toBeGreaterThan(source.indexOf('await gateClassification(conn.q, report);'));
    expect(leftoverCall).toBeLessThan(source.indexOf("old = await openReadOnly(withDatabase(baseDsn, opts.oldDatabase!), 'old');"));
    expect(source.slice(leftoverCall - 200, leftoverCall)).not.toMatch(/if \(phase/);
    expect(source).not.toMatch(/DROP SCHEMA/);
    // And the operator documentation requires the inspection before any cleanup or retry.
    const doc = readFileSync(join(REPO, 'docs', 'production-promotion.md'), 'utf8');
    for (const needle of ['inspect it, never reuse it', 'Interrupted staged reinstatement', 'refuses at every phase',
      'after the inspection is recorded', 'CREATE SCHEMA` refuses']) {
      expect(doc, needle).toContain(needle);
    }
  });

  it('every operator surface now says the same thing about the staged table', () => {
    const checklist = ACCEPTANCE_CHECKLIST.join('\n');
    for (const needle of ['AFLDB-ISSUE-151', 'promotion_staging', 'external_grid_sources.ingest_source_id',
      'No sources row inserted', 'no constraint dropped or deferred']) {
      expect(checklist, needle).toContain(needle);
    }
    expect(checklist).not.toMatch(/settled BEFORE its restore lines/);
    expect(gridSources.footballRefs![0].remediation).toContain('STAGES this table');
    expect(gridSources.lineageRefs![0].remediation).toContain('STAGED copy');
    expect(gridSources.lineageRefs![0].remediation).not.toMatch(/after reinstatement/);
    const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    expect(source).toContain("the plan STAGES ${t.name} (AFLDB-ISSUE-151)");
    expect(source).not.toMatch(/apply it after reinstate, before acceptance/);
    expect(source).not.toMatch(/run it on the candidate AFTER the reinstate/);
    // A shared lineage still generates the remap file, as an explicit no-op, so the plan's fixed
    // remap step always has its file — prepared at the one generation site, published (only on a
    // fully passing run, AFLDB-ISSUE-237 L4) by publishRestoredLineageRemap.
    expect(source).toContain('prepareRemap([], true)');
    expect(source).toContain('an explicit no-op (shared lineage, no UPDATE)');
    const doc = readFileSync(join(REPO, 'docs', 'production-promotion.md'), 'utf8');
    for (const needle of ['AFLDB-ISSUE-151', 'promotion_staging', 'promotion-stage.sql', 'promotion-promote-staged.sql']) {
      expect(doc, needle).toContain(needle);
    }
  });
});

/**
 * AFLDB-ISSUE-247 — a legitimately empty staged table (afl_api_identity_adjudications, 0 rows
 * on afldb_dev at ISSUE-237 L4 A5) versus a staged restore that never ran.
 *
 * DB-free. No in-process PostgreSQL is available, so the generated promotion is exercised by
 * walking each table's DO block guard by guard, in file order, exactly as PL/pgSQL would:
 * an unknown guard fails the test, so a change to the SQL's control flow forces this suite to
 * be revisited rather than silently passing. The live proof is the rehearsal in
 * issues/closed/AFLDB-ISSUE-247.md.
 */
describe('AFLDB-ISSUE-247 — stage-completion evidence for legitimately empty staged tables', () => {
  const AFL = 'afl_api_identity_adjudications';
  const GRID = 'external_grid_sources';
  const BROWNLOW = 'brownlow_vote_entry_state';
  const S = '"promotion_staging"';

  type StagedState = {
    /** The stage-completion row's restored_rows; undefined = no row (the restore never committed). */
    evidence?: number;
    stagedRows: number;
    /** True when a lineage column still carries a replaced-database id. */
    unsettled?: boolean;
  };
  type BlockOutcome = { outcome: 'PASS'; notices: string[] } | { outcome: 'REFUSE'; message: string };

  function promoteBlockOf(promote: string, table: string): string {
    const start = promote.indexOf(`-- ${table}\nDO $$`);
    const end = promote.indexOf(`DROP TABLE ${S}."${table}";`, start);
    expect(start, table).toBeGreaterThanOrEqual(0);
    expect(end, table).toBeGreaterThan(start);
    return promote.slice(start, end);
  }

  const GUARDS: Record<string, (s: StagedState) => boolean> = {
    'NOT FOUND': (s) => s.evidence === undefined,
    'staged_rows <> evidenced_rows': (s) => s.stagedRows !== s.evidence,
    'staged_rows = 0': (s) => s.stagedRows === 0,
    'unsettled IS NOT NULL': (s) => s.unsettled === true,
  };

  function runPromoteBlock(promote: string, table: string, state: StagedState): BlockOutcome {
    const block = promoteBlockOf(promote, table);
    const guards = [...block.matchAll(/^\s*IF (.+?) THEN\n\s*RAISE (EXCEPTION|NOTICE) '((?:[^']|'')*)'/gm)];
    expect(guards.length, table).toBeGreaterThanOrEqual(3);
    // Every RAISE in the block is one of the guards walked here, plus the closing NOTICE:
    // nothing refuses unguarded.
    expect((block.match(/RAISE (EXCEPTION|NOTICE)/g) ?? []).length, table).toBe(guards.length + 1);
    // The promotion INSERT follows every guard.
    expect(block.indexOf(`INSERT INTO "public"."${table}"`), table).toBeGreaterThan(guards.at(-1)!.index!);
    const notices: string[] = [];
    for (const [, condition, kind, message] of guards) {
      const guard = GUARDS[condition];
      if (!guard) throw new Error(`unknown guard in ${table}'s promotion block: IF ${condition} THEN`);
      if (!guard(state)) continue;
      if (kind === 'EXCEPTION') return { outcome: 'REFUSE', message: message.replaceAll("''", "'") };
      notices.push(message);
    }
    return { outcome: 'PASS', notices };
  }

  it('the contract permits zero rows only where it says so, and only on a staged table', () => {
    expect(stagedMayBeEmpty(contractByName(AFL)!)?.decidedBy).toBe('AFLDB-ISSUE-247');
    expect(stagedMayBeEmpty(contractByName(GRID)!)).toBeUndefined();
    expect(stagedMayBeEmpty(contractByName(BROWNLOW)!)).toBeUndefined();
    expect(promotionContractProblems()).toEqual([]);
    const authUsers = contractByName('auth_users')!;
    const notStaged = { ...authUsers, stagedMayBeEmpty: { decidedBy: 'AFLDB-ISSUE-247', reason: 'x' } };
    expect(stagedMayBeEmpty(notStaged)).toBeUndefined();
    expect(stagedMayBeEmptyProblems(notStaged)).toEqual(['declares stagedMayBeEmpty but is not a staged reinstatement']);
    const afl = contractByName(AFL)!;
    expect(stagedMayBeEmptyProblems({ ...afl, stagedMayBeEmpty: { decidedBy: 'operator said so', reason: '' } })).toEqual([
      'declares stagedMayBeEmpty without a deciding issue', 'declares stagedMayBeEmpty without a reason',
    ]);
    const swapped = PROMOTION_CONTRACT.map((t) => (t.name === 'auth_users' && t.schema === 'public' ? notStaged : t));
    expect(promotionContractProblems(swapped)).toContain('public.auth_users declares stagedMayBeEmpty but is not a staged reinstatement');
    // The evidence table can never shadow a contract table inside the staging schema.
    const colliding = [...PROMOTION_CONTRACT, { ...authUsers, name: STAGE_COMPLETION_TABLE }];
    expect(promotionContractProblems(colliding))
      .toContain(`public.${STAGE_COMPLETION_TABLE} collides with the stage-completion evidence table in promotion_staging`);
  });

  it('0 rows with the restore completed PASSES for afl_api_identity_adjudications — the ISSUE-237 L4 A5 state', () => {
    for (const environment of ENVIRONMENTS) {
      // The exact afldb_dev census that REFUSED A5 now passes the pre-cutover gate.
      const a5 = judgeStagedSourceRows({ [`public.${AFL}`]: 0, [`public.${BROWNLOW}`]: 3, [`public.${GRID}`]: 1 }, environment);
      expect(a5.verdict).toBe('PASS');
      expect(a5.emptyPermitted).toEqual([{ table: AFL, decidedBy: 'AFLDB-ISSUE-247' }]);
      expect(a5.populated).toEqual([{ table: BROWNLOW, rows: 3 }, { table: GRID, rows: 1 }]);
      const run = runPromoteBlock(promoteStagedSql(environment), AFL, { evidence: 0, stagedRows: 0 });
      expect(run.outcome).toBe('PASS');
      expect(run.outcome === 'PASS' && run.notices.join('\n')).toContain('permitted empty by contract (AFLDB-ISSUE-247)');
    }
  });

  it('0 rows with the restore step skipped REFUSES the same table, at runtime and in the plan', () => {
    for (const environment of ENVIRONMENTS) {
      const promote = promoteStagedSql(environment);
      expect(runPromoteBlock(promote, AFL, { stagedRows: 0 }))
        .toEqual({ outcome: 'REFUSE', message: stageEvidenceMissingMessage(AFL) });
      const good = generatedPlanArtifacts(environment);
      const load = `psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 --single-transaction -f promotion-stage-${AFL}.sql\n`;
      expect(good.reinstate).toContain(load);
      const notLoaded = `staged table ${AFL} is not loaded from promotion-stage-${AFL}.sql in one transaction`;
      const skipped = { ...good, reinstate: good.reinstate.replace(load, '') };
      expect(stagedPlanProblems(skipped, environment)).toContain(notLoaded);
      // Splitting the load out of its single transaction is refused too: the trigger's row must
      // commit with the COPY or not at all.
      const split = { ...good, reinstate: good.reinstate.replace(load, load.replace(' --single-transaction', '')) };
      expect(stagedPlanProblems(split, environment)).toContain(notLoaded);
      expect(() => assertPromotionPlanCoherent(skipped, environment)).toThrow(PromotionRefused);
    }
  });

  it('external_grid_sources and brownlow_vote_entry_state at 0 rows REFUSE even with completion evidence', () => {
    for (const environment of ENVIRONMENTS) {
      const promote = promoteStagedSql(environment);
      for (const table of [GRID, BROWNLOW]) {
        const run = runPromoteBlock(promote, table, { evidence: 0, stagedRows: 0 });
        expect(run.outcome, table).toBe('REFUSE');
        expect(run.outcome === 'REFUSE' && run.message, table).toContain(
          `promotion_staging.${table} is empty: the staged restore (plan step 2b) did not run or restored nothing`);
      }
      // ...and a promotion that quietly downgrades that refusal is caught by the plan validator.
      const good = generatedPlanArtifacts(environment);
      const lenient = {
        ...good,
        promoteStaged: good.promoteStaged.replace(
          `RAISE EXCEPTION 'promotion_staging.${GRID} is empty`, `RAISE NOTICE 'promotion_staging.${GRID} was empty`),
      };
      expect(lenient.promoteStaged).not.toBe(good.promoteStaged);
      expect(stagedPlanProblems(lenient, environment))
        .toEqual([`promotion-promote-staged.sql accepts an empty ${GRID}, whose contract requires rows`]);
    }
  });

  it('a non-empty staged table with completion evidence PASSES unchanged, and an unsettled row still refuses', () => {
    for (const environment of ENVIRONMENTS) {
      const promote = promoteStagedSql(environment);
      for (const table of [AFL, BROWNLOW, GRID]) {
        expect(runPromoteBlock(promote, table, { evidence: 3, stagedRows: 3 })).toEqual({ outcome: 'PASS', notices: [] });
        const unsettled = runPromoteBlock(promote, table, { evidence: 3, stagedRows: 3, unsettled: true });
        expect(unsettled.outcome, table).toBe('REFUSE');
        expect(unsettled.outcome === 'REFUSE' && unsettled.message, table).toContain("still carries the replaced database's id(s)");
      }
    }
  });

  it('a staging copy whose row count moved after its evidenced restore REFUSES', () => {
    const promote = promoteStagedSql();
    const cases: [string, StagedState][] = [[AFL, { evidence: 0, stagedRows: 1 }], [GRID, { evidence: 2, stagedRows: 1 }]];
    for (const [table, state] of cases) {
      const run = runPromoteBlock(promote, table, state);
      expect(run.outcome, table).toBe('REFUSE');
      expect(run.outcome === 'REFUSE' && run.message, table)
        .toContain(`promotion_staging.${table} holds % row(s) but its evidenced restore copied %`);
    }
  });

  it('an interrupted stage stays fail-closed: no evidence without a committed COPY, and the leftover is refused', () => {
    // Evidence is written only by the trigger, created inside promotion-stage.sql's transaction.
    const stage = stageSql();
    expect(stage).toMatch(/^BEGIN;/m);
    expect(stage.indexOf('CREATE TRIGGER')).toBeLessThan(stage.lastIndexOf('COMMIT;'));
    expect(stage).not.toMatch(/IF\s+NOT\s+EXISTS|IF\s+EXISTS|DROP\s+SCHEMA|DROP\s+TABLE|DROP\s+FUNCTION/i);
    // Stopped after afl_api's load but before the others: the first table with no evidence refuses.
    const promote = promoteStagedSql();
    expect(runPromoteBlock(promote, AFL, { evidence: 0, stagedRows: 0 }).outcome).toBe('PASS');
    expect(runPromoteBlock(promote, BROWNLOW, { stagedRows: 0 }))
      .toEqual({ outcome: 'REFUSE', message: stageEvidenceMissingMessage(BROWNLOW) });
    // The checker refuses the residue at every phase, evidence table included.
    const left = judgeStagingLeftover([{ table: AFL, rows: 0 }, { table: STAGE_COMPLETION_TABLE, rows: 1 }]);
    expect(left.verdict).toBe('FAIL');
    const text = left.lines.join('\n');
    expect(text).toContain('did not finish');
    expect(text).toContain(`${STAGE_COMPLETION_TABLE} holds one row per staged table whose COPY committed`);
    expect(judgeStagingLeftover([{ table: STAGE_COMPLETION_TABLE, rows: 0 }]).verdict).toBe('FAIL');
    expect(judgeStagingLeftover([{ table: GRID, rows: 1 }]).lines.join('\n')).not.toContain(STAGE_COMPLETION_TABLE);
  });

  it('evidence cannot be spoofed by an unrelated table', () => {
    const stage = stageSql();
    const staged = stagedReinstateTables().map((t) => t.name);
    // The evidence table admits exactly the staged tables, once each.
    expect(stage).toContain(`staged_table text PRIMARY KEY CHECK (staged_table IN (${staged.map((t) => `'${t}'`).join(', ')})),`);
    // The recorder takes the name from the trigger's own table and refuses anything but a staged COPY.
    expect(stage).toContain('SELECT TG_TABLE_NAME, count(*) FROM restored;');
    expect(stage).toContain("IF TG_TABLE_SCHEMA <> 'promotion_staging' OR TG_OP <> 'INSERT' OR TG_LEVEL <> 'STATEMENT' THEN");
    for (const table of staged) {
      expect(stageCompletionTriggerSql(table))
        .toContain(`AFTER INSERT ON ${S}."${table}" REFERENCING NEW TABLE AS restored FOR EACH STATEMENT`);
    }
    // One table's evidence never vouches for another: the lookup is keyed by the table's own name.
    const promote = promoteStagedSql();
    for (const table of staged) {
      expect(runPromoteBlock(promote, table, { stagedRows: 0 }))
        .toEqual({ outcome: 'REFUSE', message: stageEvidenceMissingMessage(table) });
      expect(promoteBlockOf(promote, table)).toContain(`c.staged_table = '${table}';`);
    }
    const good = generatedPlanArtifacts('dev');
    const problems = (bad: Partial<typeof good>) => stagedPlanProblems({ ...good, ...bad }, 'dev');
    expect(problems({})).toEqual([]);
    // A trigger retargeted onto a sibling leaves its own table without one.
    expect(problems({ stage: good.stage.replace(`ON ${S}."${AFL}" REFERENCING`, `ON ${S}."${GRID}" REFERENCING`) }))
      .toContain(`staged table ${AFL} carries no stage-completion trigger in promotion-stage.sql`);
    // A promotion that reads a sibling's evidence for this table.
    expect(problems({ promoteStaged: good.promoteStaged.replace(`c.staged_table = '${AFL}';`, `c.staged_table = '${GRID}';`) }))
      .toContain(`promotion-promote-staged.sql does not demand stage-completion evidence for ${AFL}`);
    // A CHECK widened to admit an unrelated table.
    expect(problems({ stage: good.stage.replace(`IN ('${AFL}',`, `IN ('auth_users', '${AFL}',`) }))
      .toContain('promotion-stage.sql does not create one stage-completion table admitting exactly the staged tables');
    // A recorder that writes a literal name instead of its trigger's table.
    expect(problems({ stage: good.stage.replace('SELECT TG_TABLE_NAME, count(*)', `SELECT '${AFL}', count(*)`) }))
      .toContain("promotion-stage.sql does not create the stage-completion recorder from the trigger's own table");
    // Nothing but the trigger writes evidence, and nothing removes a trigger.
    const forged = `INSERT INTO ${S}."${STAGE_COMPLETION_TABLE}" (staged_table, restored_rows) VALUES ('${AFL}', 0);`;
    expect(problems({ promoteStaged: good.promoteStaged.replace('BEGIN;', `BEGIN;\n${forged}`) }))
      .toContain('promoteStaged writes stage-completion evidence directly');
    expect(problems({ reinstate: `${good.reinstate}psql "$CANDIDATE_DSN" -c "INSERT INTO promotion_staging.${STAGE_COMPLETION_TABLE} VALUES ('${AFL}', 0)"\n` }))
      .toContain('reinstate writes stage-completion evidence directly');
    expect(problems({ reinstate: `${good.reinstate}psql "$CANDIDATE_DSN" -c 'DROP TRIGGER ${STAGE_COMPLETION_FUNCTION} ON promotion_staging.${AFL}'\n` }))
      .toContain('reinstate removes or alters a stage-completion trigger');
    expect(lineageRemapProblems(`BEGIN;\n${forged}\nCOMMIT;\n`, [], 'dev'))
      .toEqual([`remap touches the stage-completion evidence promotion_staging.${STAGE_COMPLETION_TABLE}`]);
  });

  it('the generated transcript records stage evidence in the correct order', () => {
    for (const environment of ENVIRONMENTS) {
      const { stage, promoteStaged: promote, reinstate: plan } = generatedPlanArtifacts(environment);
      const staged = stagedReinstateTables(environment).map((t) => t.name);
      const at = (text: string, needle: string) => {
        const i = text.indexOf(needle);
        expect(i, needle).toBeGreaterThanOrEqual(0);
        return i;
      };
      const ascending = (xs: number[]) => xs.slice().sort((a, b) => a - b);
      // promotion-stage.sql: schema -> copies -> evidence table -> recorder -> one trigger per copy -> COMMIT.
      const stageOrder = [
        at(stage, `CREATE SCHEMA ${S};`),
        ...staged.map((t) => at(stage, `CREATE TABLE ${S}."${t}" (LIKE "public"."${t}");`)),
        at(stage, `CREATE TABLE ${S}."${STAGE_COMPLETION_TABLE}" (`),
        at(stage, `CREATE FUNCTION ${S}."${STAGE_COMPLETION_FUNCTION}"() RETURNS trigger`),
        ...staged.map((t) => at(stage, stageCompletionTriggerSql(t))),
        at(stage, '\nCOMMIT;'),
      ];
      expect(stageOrder).toEqual(ascending(stageOrder));
      // The transcript: stage -> (restore -> grep guard -> single-transaction load) per table -> remap -> promote.
      const planOrder = [at(plan, '-f promotion-stage.sql')];
      for (const t of staged) {
        planOrder.push(
          at(plan, `--table=${t} -f - `),
          at(plan, `grep -q '^COPY promotion_staging.${t} (' promotion-stage-${t}.sql`),
          at(plan, `psql "$CANDIDATE_DSN" -v ON_ERROR_STOP=1 --single-transaction -f promotion-stage-${t}.sql`),
        );
      }
      planOrder.push(at(plan, '-f "$LINEAGE_REMAP_SQL"'), at(plan, '-f promotion-promote-staged.sql'));
      expect(planOrder).toEqual(ascending(planOrder));
      expect(plan).toContain('stage-completion trigger');
      expect(plan).not.toContain(STAGE_COMPLETION_TABLE);
      // promotion-promote-staged.sql, per table: evidence lookup -> missing refusal -> count
      // check -> emptiness decision -> INSERT.
      for (const t of staged) {
        const block = promoteBlockOf(promote, t);
        const order = [
          at(block, `c.staged_table = '${t}';`), at(block, 'IF NOT FOUND THEN'), at(block, 'IF staged_rows <> evidenced_rows THEN'),
          at(block, 'IF staged_rows = 0 THEN'), at(block, `INSERT INTO "public"."${t}"`),
        ];
        expect(order, t).toEqual(ascending(order));
      }
      expect(stagedPlanProblems({ stage, promoteStaged: promote, reinstate: plan }, environment)).toEqual([]);
      // A trigger created after COMMIT is refused.
      const late = stage.replace(`${stageCompletionTriggerSql(AFL)}\n`, '').replace('\nCOMMIT;', `\nCOMMIT;\n${stageCompletionTriggerSql(AFL)}`);
      expect(late).not.toBe(stage);
      expect(stagedPlanProblems({ stage: late, promoteStaged: promote, reinstate: plan }, environment))
        .toContain(`staged table ${AFL} carries no stage-completion trigger in promotion-stage.sql`);
    }
  });

  it('a completed promotion removes every staging and evidence object, and nothing cascades', () => {
    for (const environment of ENVIRONMENTS) {
      const { stage, promoteStaged: promote, reinstate } = generatedPlanArtifacts(environment);
      const staged = stagedReinstateTables(environment).map((t) => t.name);
      // Every relation and function promotion-stage.sql creates is dropped by the promotion;
      // each trigger rides the staging copy it is ON, which is dropped with it.
      const created = [...stage.matchAll(/CREATE (TABLE|FUNCTION) ("promotion_staging"\."[a-z_]+")/g)].map((m) => `${m[1]} ${m[2]}`);
      expect(created).toEqual([
        ...staged.map((t) => `TABLE ${S}."${t}"`), `TABLE ${S}."${STAGE_COMPLETION_TABLE}"`, `FUNCTION ${S}."${STAGE_COMPLETION_FUNCTION}"`,
      ]);
      const drops = created.map((c) => {
        const [kind, name] = c.split(' ');
        return promote.indexOf(kind === 'FUNCTION' ? `DROP FUNCTION ${name}();` : `DROP TABLE ${name};`);
      });
      for (const [i, d] of drops.entries()) expect(d, created[i]).toBeGreaterThan(0);
      const tail = [...drops, promote.indexOf(`DROP SCHEMA ${S};`), promote.lastIndexOf('COMMIT;')];
      expect(tail).toEqual(tail.slice().sort((a, b) => a - b));
      for (const t of staged) expect(stageCompletionTriggerSql(t)).toContain(`ON ${S}."${t}" `);
      expect(promote).not.toMatch(/\bCASCADE\b|IF\s+EXISTS/i);
      // The validator refuses a promotion that leaves the evidence or its recorder behind.
      for (const leftover of [`DROP TABLE ${S}."${STAGE_COMPLETION_TABLE}";\n`, `DROP FUNCTION ${S}."${STAGE_COMPLETION_FUNCTION}"();\n`]) {
        expect(stagedPlanProblems({ stage, reinstate, promoteStaged: promote.replace(leftover, '') }, environment), leftover)
          .toContain('promotion-promote-staged.sql does not drop the stage-completion evidence after the last promotion and before the schema');
      }
    }
  });

  it('candidate/production count comparisons are not weakened', () => {
    for (const environment of ENVIRONMENTS) {
      for (const t of stagedReinstateTables(environment)) expect(effectiveCompare(t, environment), t.name).toBe('equal');
    }
    const key = `public.${AFL}`;
    const snapshot = (n: number): Snapshot => ({
      issue: 'AFLDB-ISSUE-125', database: 'afldb_dev', takenAt: 't', counts: { [key]: n }, superAdmins: 1, fixtureRows: 0,
    });
    const judge = (before: number, after: Record<string, number>) =>
      compareCounts(snapshot(before), [{ table: key, rule: 'equal' }], after)[0];
    expect(judge(0, { [key]: 0 })).toMatchObject({ ok: true, detail: 'reinstated in full' });
    expect(judge(0, { [key]: 1 }).ok).toBe(false);
    expect(judge(3, { [key]: 0 }).ok).toBe(false);
    expect(judge(0, {}).ok).toBe(false);
  });

  it('the operator documentation carries the mechanism', () => {
    const doc = readFileSync(join(REPO, 'docs', 'production-promotion.md'), 'utf8');
    for (const needle of ['AFLDB-ISSUE-247', 'stagedMayBeEmpty', STAGE_COMPLETION_TABLE, 'stage-completion evidence']) {
      expect(doc, needle).toContain(needle);
    }
  });
});

describe('the checker is read-only by construction', () => {
  const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');

  it('puts every session into a server-enforced read-only mode before any query', () => {
    expect(READ_ONLY_SQL).toBe('SET default_transaction_read_only = on');
    const open = source.slice(source.indexOf('async function openReadOnly'));
    expect(open).toMatch(/await q\(READ_ONLY_SQL\);\s*return/);
  });

  it('imports no execution path that could restore, truncate or grant', () => {
    expect(source).not.toMatch(/child_process/);
    expect(source).not.toMatch(/from '\.\/psql'/);
    expect(source).not.toMatch(/runPsql|RESET_SQL|spawnSync/);
    // The only files it writes are the counts snapshot, the operator plan, and — through the one
    // atomic no-clobber writer — the AFLDB-ISSUE-142 lineage remap (AFLDB-ISSUE-237 L4: only on a
    // fully passing run), the AFLDB-ISSUE-237 E_promotion file and the DEV regeneration proposal.
    // All are read and run by hand; none is a database write.
    expect((source.match(/writeFileSync\(/g) ?? []).length).toBe(3);
  });

  it('never prints a DSN: the target line names the variable and the database only', () => {
    expect(source).toMatch(/via \$\{opts\.dsnEnv\}/);
    expect(source).not.toMatch(/console\.log\([^)]*\bdsn\b/);
  });
});

/**
 * AFLDB-ISSUE-237 §6.2/§6.3 — G1/G2/G3 wiring: which phase calls which gate, in what order,
 * pinned from the source text the same way the read-only proof above pins the checker's own
 * shape. `main()`'s body is not exported, so its CONTRACT ("this phase calls this gate") is
 * proven the same way `gateLineageIdentity`'s own dispatch is: order of appearance in the file.
 */
describe('AFLDB-ISSUE-237 — G1/G2/G3 wiring order (source-pinned, DB-free)', () => {
  const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
  const main = source.slice(source.indexOf('async function main('));

  it('G1 runs at --phase source; the candidate phase runs the bound after-reinstatement G1 (F-L4-3)', () => {
    expect(main).toMatch(/if \(phase === 'source'\) await gateAflApiG1\(conn\.q, report\)/);
    expect(main).toMatch(/if \(phase === 'candidate'\) \{\s*await gateAflApiCandidateAfterReinstate\(conn\.q, boundSupersede!/);
    // the bound file is read (and refused if bad) before any database is opened
    const readAt = main.indexOf('readAflApiSupersedeFile(opts.aflApiSupersedeIn!)');
    expect(readAt).toBeGreaterThan(-1);
    expect(readAt).toBeLessThan(main.indexOf('let aflApiOverlap'));
  });

  it('the pre-cutover target census runs only at --phase pre-cutover, before the snapshot is built', () => {
    const censusAt = main.indexOf('aflApiTargetCensus = await gateAflApiPreCutoverCensus(conn.q, report)');
    const markerAt = main.indexOf('await gateAflApiRebuildMarker([{ role: `target ${opts.database}`, q: conn.q }], report)');
    expect(markerAt).toBeGreaterThan(main.indexOf("if (phase === 'pre-cutover') {"));
    expect(markerAt).toBeLessThan(censusAt);
    const snapshotAt = main.indexOf('const snapshot: Snapshot');
    expect(censusAt).toBeGreaterThan(-1);
    expect(snapshotAt).toBeGreaterThan(censusAt);
    expect(main).toMatch(/counts, superAdmins, fixtureRows: fixtures, aflApiTargetCensus/);
  });

  it('G2/G3 (gateAflApiOverlap) run only inside the --phase restored branch, after the lineage-identity gate', () => {
    const restoredBranch = main.slice(main.indexOf("if (phase === 'restored') {"), main.indexOf("if (opts.compare)"));
    expect(restoredBranch).toContain('gateAflApiOverlap(');
    expect(restoredBranch.indexOf('gateLineageIdentity(')).toBeLessThan(restoredBranch.indexOf('gateAflApiOverlap('));
  });

  it("dev-regeneration-census is a standalone early branch, never reaching the standard gate pipeline", () => {
    const branchAt = main.indexOf("if (phase === 'dev-regeneration-census')");
    const reportAt = main.indexOf('const report = new Report();');
    expect(branchAt).toBeGreaterThan(-1);
    // The branch's own `return` happens before the standard pipeline's `gateClassification`,
    // `gateStagingLeftover`, `gateMigrationParity`, `gateFixtureIdentities` and `gateSuperAdmin`
    // calls -- none of those names appear between the branch and its own early return.
    const branchBody = main.slice(branchAt, main.indexOf('const report = new Report();', reportAt + 1));
    for (const other of ['gateStagingLeftover', 'gateMigrationParity', 'gateFixtureIdentities', 'gateSuperAdmin', 'gateInventory']) {
      expect(branchBody).not.toContain(other);
    }
  });

  it('production never reads a DEV regeneration classification file (D14: no general WARN)', () => {
    const overlapFn = source.slice(source.indexOf('async function gateAflApiOverlap'), source.indexOf('async function runAflApiDevRegenerationCensus'));
    expect(overlapFn).toMatch(/environment === 'dev' && devRegenerationPath/);
  });
});

/**
 * AFLDB-ISSUE-237 continuity amendment (2026-09-25): the promotion checker's forward lookup
 * and the rebuild/recovery reader must return exactly the same answer for the same rows — both
 * delegate to the one shared classifier over the same validated fitzRoy contract.
 */
describe('AFLDB-ISSUE-237 continuity — promotion and rebuild forward identity agree (DB-free)', () => {
  const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
  const rule = loadFitzroyProfileContinuityRules()[0];
  const OTHER = 'players/Z/Unrelated_Profile.html';
  const rows = [
    { playerId: 1, externalId: 'players/A/Alpha_Only.html', sourceKey: 'afltables' },
    { playerId: 2, externalId: rule.renumberedUrl, sourceKey: 'afltables' },
    { playerId: 2, externalId: rule.continuingUrl, sourceKey: 'afltables' },
    { playerId: 3, externalId: rule.continuingUrl, sourceKey: 'afltables' },
    { playerId: 3, externalId: OTHER, sourceKey: 'afltables' },
    { playerId: 4, externalId: rule.renumberedUrl, sourceKey: 'afltables' },
    { playerId: 4, externalId: OTHER, sourceKey: 'afltables' },
    { playerId: 5, externalId: rule.continuingUrl, sourceKey: 'afltables' },
    { playerId: 5, externalId: rule.renumberedUrl, sourceKey: 'afltables' },
    { playerId: 5, externalId: OTHER, sourceKey: 'afltables' },
    { playerId: 6, externalId: rule.continuingUrl, sourceKey: 'afltables' },
    { playerId: 6, externalId: rule.renumberedUrl, sourceKey: 'afltables' },
    { playerId: 6, externalId: 'manual-token-6', sourceKey: 'manual_admin_edit' },
    { playerId: 7, externalId: 'manual-token-7', sourceKey: 'manual_admin_edit' },
  ];
  const playerIds = [1, 2, 3, 4, 5, 6, 7, 8];

  it('both readers return the identical map, with the exact pair folded to continuing_url', async () => {
    // postgres.js returns the promotion reader's bigint player ids as strings
    const promotionQ = async () => rows.map((r) => ({ ...r, playerId: String(r.playerId) }));
    const rebuildTx = Object.assign(async () => rows, { array: (values: unknown[]) => values }) as unknown as TransactionSql;
    const promotion = await readPromotionForwardIdentities(promotionQ, playerIds);
    const rebuild = await readRebuildForwardIdentities(rebuildTx, playerIds);
    expect([...promotion.entries()]).toEqual([...rebuild.entries()]);
    expect([...promotion.entries()]).toEqual([
      [1, { ok: true, identity: 'players/A/Alpha_Only.html', via: 'afltables' }],
      [2, { ok: true, identity: rule.continuingUrl, via: 'afltables' }],
      [3, { ok: false, reason: 'ambiguous' }],
      [4, { ok: false, reason: 'ambiguous' }],
      [5, { ok: false, reason: 'ambiguous' }],
      [6, { ok: true, identity: rule.continuingUrl, via: 'afltables' }],
      [7, { ok: true, identity: 'manual-token-7', via: 'manual_admin_edit' }],
      [8, { ok: false, reason: 'no_identity' }],
    ]);
  });

  it('the promotion checker keeps no private classification: it delegates to the shared classifier and loader', () => {
    const fn = source.slice(source.indexOf('export async function readAflApiForwardIdentities('),
      source.indexOf('async function readAflApiLedgerRowCount('));
    expect(fn).toContain('classifyAflApiForwardIdentityRows({');
    expect(fn).toContain('= loadFitzroyProfileContinuityRules()');
    expect(fn).not.toMatch(/afltables\.length|reason: 'ambiguous'/);
  });
});

/**
 * AFLDB-ISSUE-237 continuity amendment, REVERSE direction (2026-09-25 tightening): a tracked
 * rule's identity resolves on a target only when both rule paths name the same single player.
 * The promotion checker's G2 reader and the replay adapter's `resolveAflApiPlayerIdentity`
 * (Stage 18, D15, R4) must classify every target state identically — both delegate to
 * `classifyAflApiReverseIdentity` — and a split candidate must FAIL G2.
 */
describe('AFLDB-ISSUE-237 continuity — promotion and replay reverse identity agree; a split target refuses (DB-free)', () => {
  const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
  const rule = loadFitzroyProfileContinuityRules()[0];
  const PLAIN = 'players/Z/Unrelated_Profile.html';
  type Held = { identity: string; playerId: number }[];

  /** The promotion reader's Query, answering its one ANY($1) statement from `held`. */
  const promotionQ = (held: Held) => async (_text: string, params?: unknown[]) => {
    const paths = (params?.[0] ?? []) as string[];
    // DISTINCT (identity, player), and bigint player ids come back as strings
    const seen = new Set<string>();
    return held.filter((h) => paths.includes(h.identity))
      .filter((h) => !seen.has(`${h.identity}|${h.playerId}`) && seen.add(`${h.identity}|${h.playerId}`))
      .map((h) => ({ identity: h.identity, playerId: String(h.playerId) }));
  };
  /** The replay adapter's tx, answering its per-path statement from the SAME `held`. */
  const replayTx = (held: Held) => Object.assign(
    async (_strings: TemplateStringsArray, path: string) =>
      [...new Set(held.filter((h) => h.identity === path).map((h) => h.playerId))].map((playerId) => ({ playerId })),
    { array: (values: unknown[]) => values },
  ) as unknown as TransactionSql;

  const states: [string, Held][] = [
    ['folded pair', [{ identity: rule.continuingUrl, playerId: 7 }, { identity: rule.renumberedUrl, playerId: 7 }]],
    ['split pair', [{ identity: rule.continuingUrl, playerId: 7 }, { identity: rule.renumberedUrl, playerId: 8 }]],
    ['continuing missing', [{ identity: rule.renumberedUrl, playerId: 7 }]],
    ['renumbered missing', [{ identity: rule.continuingUrl, playerId: 7 }]],
    ['continuing ambiguous', [
      { identity: rule.continuingUrl, playerId: 7 }, { identity: rule.continuingUrl, playerId: 9 },
      { identity: rule.renumberedUrl, playerId: 7 }]],
    ['renumbered ambiguous', [
      { identity: rule.continuingUrl, playerId: 7 }, { identity: rule.renumberedUrl, playerId: 7 },
      { identity: rule.renumberedUrl, playerId: 9 }]],
    ['plain single', [{ identity: PLAIN, playerId: 3 }, { identity: rule.continuingUrl, playerId: 7 }, { identity: rule.renumberedUrl, playerId: 8 }]],
    ['plain ambiguous', [{ identity: PLAIN, playerId: 3 }, { identity: PLAIN, playerId: 4 }]],
    ['nothing held', []],
  ];

  it('(12) both implementations return the identical classification for every target state', async () => {
    const identities = [rule.continuingUrl, rule.renumberedUrl, PLAIN];
    const outcomes: Record<string, unknown> = {};
    for (const [name, held] of states) {
      const promotion = await readPromotionReverseIdentities(promotionQ(held), identities);
      for (const identity of identities) {
        const replay = await resolveAflApiPlayerIdentity(replayTx(held), identity);
        expect(promotion.get(identity), `${name}: ${identity}`).toEqual(replay);
      }
      outcomes[name] = promotion.get(rule.continuingUrl);
    }
    // and what they agree on is the required rule
    expect(outcomes['folded pair']).toEqual({ ok: true, newPlayerId: 7, remappedIdentity: rule.continuingUrl });
    for (const [name, refusal] of [
      ['split pair', 'split'], ['continuing missing', 'continuing_missing'], ['renumbered missing', 'renumbered_missing'],
      ['continuing ambiguous', 'continuing_ambiguous'], ['renumbered ambiguous', 'renumbered_ambiguous'],
    ] as const) {
      expect(outcomes[name], name).toMatchObject({ ok: false, reason: 'continuity_contradiction', ruleId: rule.id, refusal });
    }
    const plain = async (held: Held) => (await readPromotionReverseIdentities(promotionQ(held), [PLAIN])).get(PLAIN);
    expect(await plain(states[6][1])).toEqual({ ok: true, newPlayerId: 3, remappedIdentity: PLAIN });
    expect(await plain(states[7][1])).toEqual({ ok: false, reason: 'ambiguous' });
    expect(await plain([])).toEqual({ ok: false, reason: 'unresolvable' });
  });

  it('(11) the promotion check refuses a split candidate: G2 grades the ledger entry CONTINUITY_CONTRADICTION, never AGREE', async () => {
    const split = (await readPromotionReverseIdentities(promotionQ(states[1][1]), [rule.continuingUrl])).get(rule.continuingUrl)!;
    expect(split.ok).toBe(false);
    // the exact entry gateAflApiOverlap builds, with and without a candidate importer row
    for (const candidateRow of [null, {
      status: 'unique', matchMethod: 'afl_api_stat_vector_bootstrap', candidateCount: 1, externalUrl: null,
      playerId: 7, playerIdentity: rule.continuingUrl,
    }]) {
      const grades = classifyAflApiG2([{
        externalId: 'CD_I1', ledgerNetAction: 'linked', identityIsManualToken: false, candidateRow,
        remappedCandidatePlayerId: null, collidingProviderId: null,
        continuityContradiction: split as AflApiContinuityContradiction,
      }]);
      expect(grades).toEqual([{ externalId: 'CD_I1', outcome: 'CONTINUITY_CONTRADICTION', reason: expect.stringContaining(
        `rule ${rule.id} and the target contradicts it: its continuing_url and renumbered_url resolve to different target players`) }]);
      expect(aflApiG2AgreeSet(grades).size).toBe(0);
    }
  });

  it('gateAflApiOverlap wires G2 through the shared reverse reader and FAILS on a contradiction', () => {
    const overlap = source.slice(source.indexOf('export async function evaluateAflApiG2'), source.indexOf('async function runAflApiDevRegenerationCensus'));
    expect(overlap).toContain('await readAflApiReverseIdentities(sides.candidate, identities)');
    expect(overlap).toContain("continuityContradiction: remap?.ok === false && remap.reason === 'continuity_contradiction' ? remap : null");
    expect(overlap).toMatch(/g2Failed = grades\.some\(\(g\) => AFL_API_G2_REFUSING_OUTCOMES\.has\(g\.outcome\)\)/);
    expect(AFL_API_G2_REFUSING_OUTCOMES.has('CONTINUITY_CONTRADICTION')).toBe(true);
    // no private reverse classification left in the gate
    expect(overlap).not.toMatch(/remapped\.length === 1/);
    const reader = source.slice(source.indexOf('export async function readAflApiReverseIdentities('),
      source.indexOf('function aflApiRowsToG3('));
    expect(reader).toContain('classifyAflApiReverseIdentity({');
    expect(reader).toContain('aflApiReverseIdentityPaths(');
    expect(reader).toContain('= loadFitzroyProfileContinuityRules()');
  });
});

/**
 * AFLDB-ISSUE-141. The two gates that differ on DEV are database-bound, so their behaviour
 * is pinned here from the source text — the same technique this file already uses to prove
 * the checker carries no write path. What must hold: the refusal is still the default, the
 * relaxation is reachable only from the explicit flag, and accepting fixtures makes the
 * checker print MORE, never less.
 */
describe('the DEV relaxations are explicit, and never silent', () => {
  const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');

  it('keeps the fixture refusal as the default and only WARNs behind the flag', () => {
    const gate = source.slice(source.indexOf('async function gateFixtureIdentities'),
                              source.indexOf('async function gateSuperAdmin'));
    // Still a refusal in the phases that require absence...
    expect(gate).toMatch(/mustBeAbsent[\s\S]*'Test-fixture identities', 'FAIL'/);
    // ...and the only way past it is the flag, checked together with mustBeAbsent.
    expect(gate).toMatch(/mustBeAbsent && allowAccepted/);
    expect(gate).toContain('CONSCIOUSLY ACCEPTED');
    expect(gate).toContain("'WARN'");
    // Accepting prints every row: the ten-row sample cap is lifted, never widened silently.
    expect(gate).toMatch(/const sampleLimit = allowAccepted \? '' : ' LIMIT 10'/);
    expect(gate).toContain('${sampleLimit}');
    expect(gate).not.toMatch(/ORDER BY email LIMIT 10/);
  });

  it('makes the super-admin expectation optional on DEV only when it was not asked for', () => {
    const gate = source.slice(source.indexOf('async function gateSuperAdmin'),
                              source.indexOf('async function gateInventory'));
    expect(gate).toMatch(/const enforced = required && \(environment === 'prod' \|\| expected !== undefined\)/);
    // The unenforced path still says so out loud rather than dropping the check.
    expect(gate).toContain('NOT enforced under --environment dev');
    expect(gate).toContain("warn = true");
  });

  // AFLDB-ISSUE-142 (B). The lineage gate must ask a different question from the dangling
  // probe, must fail closed, and must never reach for a name.
  it('proves lineage from identities, refuses what it cannot evidence, and never matches a name', () => {
    const gate = source.slice(source.indexOf('async function gateLineageIdentity'),
                              source.indexOf('async function gateFingerprint'));
    expect(gate).toContain('detectLineageChange');
    expect(gate).toContain('resolveLineageRemap');
    // Same lineage passes and generates nothing; a change refuses unless every id is evidenced.
    expect(gate).toMatch(/if \(!verdict\.changed\)[\s\S]*'PASS'/);
    expect(gate).toMatch(/unresolvedTotal === 0 \? 'WARN' : 'FAIL'/);
    // Identity SQL is the contract's, asked of both databases by identical logic.
    expect(gate).not.toMatch(/display_name|search_name|ilike/i);
    expect(gate).toContain('LINEAGE_IDENTITY_SQL');
    // A remap nobody could read by hand is a refusal, not a file.
    expect(gate).toContain('LINEAGE_ROW_CAP');
  });

  it('never infers the environment from a database name', () => {
    // The only writers of Options.environment are the explicit flag and the default.
    expect(source).toMatch(/case '--environment'/);
    expect((source.match(/out\.environment = /g) ?? []).length).toBe(1);
    expect(source).toContain('environment: DEFAULT_ENVIRONMENT');
    expect(source).not.toMatch(/startsWith\('afldb_dev/);
    expect(source).not.toMatch(/=== 'afldb_dev'/);
    // And the DEV-only flag is refused before any early return.
    expect(source).toMatch(/allowFixtureIdentities && out\.environment !== 'dev'/);
  });
});

describe('acceptance checklist', () => {
  it('covers the mandatory gates', () => {
    const text = ACCEPTANCE_CHECKLIST.join('\n');
    for (const needle of ['hostname', 'backup.sh', 'sha256', 'restore-test.sh', '--phase source', '--phase pre-cutover',
      'candidate', '--phase restored', '--phase candidate', '--phase production', 'privileges.sql', 'super admin',
      'TOTP', 'data_overrides', 'settle', 'Rollback', 'afldb_prod_pre_rebuild_', 'afldb-prod', 'streamanator',
      'lineage', 'player_link_resolutions.player_id', 'data_edits.row_id']) {
      expect(text, needle).toContain(needle);
    }
  });
});

/**
 * AFLDB-ISSUE-237 L4 hardening (2026-09-25): F-L4-1 (marker read), F-L4-2 (G2 database roles),
 * F-L4-3 (candidate-phase ledger), F-L4-4 (bound E_promotion file + post-swap D15 refusal),
 * F-L4-5 (DEV regeneration generator) and F-L4-6 (documentation), each driven through the
 * checker's real gate functions against in-memory databases. DB-free.
 */
describe('AFLDB-ISSUE-237 L4 hardening — promotion afl_api gates (DB-free)', () => {
  type FakeIdentity = { playerId: number; externalId: string; sourceKey: 'afltables' | 'manual_admin_edit' };
  type FakeDb = {
    /** The DATABASE comment (pg_shdescription). */
    comment: string | null;
    /** A comment on some other object in the per-database pg_description. */
    objectComment: string | null;
    afl: AflApiCensusRow[];
    ids: FakeIdentity[];
    ledger: AflApiAdjudicationLedgerRow[];
    log: string[];
  };
  const fakeDb = (over: Partial<FakeDb> = {}): FakeDb => ({
    comment: null, objectComment: null, afl: [], ids: [], ledger: [], log: [], ...over,
  });
  /** Answers exactly the statements the checker's afl_api readers issue; anything else throws. */
  const fakeQ = (db: FakeDb): Query => async (text, params = []) => {
    db.log.push(text);
    if (text.includes('shobj_description(')) return [{ comment: db.comment }];
    if (text.includes('obj_description(')) return [{ comment: db.objectComment }];
    if (text.includes("FROM sources WHERE key = 'afl_api'")) return [{ id: 1 }];
    if (text.includes('FROM external_identities WHERE source_id = $1')) return db.afl.map((r) => ({ ...r }));
    if (text.includes('count(*)::int AS n FROM afl_api_identity_adjudications')) return [{ n: db.ledger.length }];
    if (text === AFL_API_LEDGER_ROWS_SQL) {
      // bigint columns arrive as strings from postgres.js
      return [...db.ledger].sort((a, b) => a.id - b.id).map((r) => ({
        ...r, id: String(r.id), supersedesId: r.supersedesId === null ? null : String(r.supersedesId),
      }));
    }
    if (text.includes('"manualIdentity"')) {
      const wanted = params[0] as string[];
      return [...new Set(db.ids.filter((i) => i.sourceKey === 'manual_admin_edit' && wanted.includes(i.externalId))
        .map((i) => i.externalId))].map((manualIdentity) => ({ manualIdentity }));
    }
    if (text.includes('ei.player_id = ANY')) {
      const wanted = (params[0] as unknown[]).map(Number);
      return db.ids.filter((i) => wanted.includes(i.playerId))
        .map((i) => ({ playerId: String(i.playerId), externalId: i.externalId, sourceKey: i.sourceKey }));
    }
    if (text.includes('ei.external_id = ANY')) {
      const wanted = params[0] as string[];
      const seen = new Set<string>();
      return db.ids.filter((i) => wanted.includes(i.externalId))
        .filter((i) => !seen.has(`${i.externalId}|${i.playerId}`) && seen.add(`${i.externalId}|${i.playerId}`))
        .map((i) => ({ identity: i.externalId, playerId: String(i.playerId) }));
    }
    throw new Error(`fake database: unexpected SQL ${text}`);
  };

  const importer = (externalId: string, playerId: number, matchMethod = 'afl_api_stat_vector_season'): AflApiCensusRow => ({
    externalId, status: 'unique', matchMethod, playerId, candidateCount: 1, externalUrl: null,
  });
  const human = (externalId: string, playerId: number): AflApiCensusRow => ({
    externalId, status: 'resolved', matchMethod: AFL_API_ADMIN_MATCH_METHOD, playerId, candidateCount: 0, externalUrl: null,
  });
  const at = (playerId: number, externalId: string): FakeIdentity => ({ playerId, externalId, sourceKey: 'afltables' });
  const linked = (id: number, externalId: string, playerId: number, playerIdentity: string): AflApiAdjudicationLedgerRow => ({
    id, externalId, action: 'linked', playerId, playerIdentity, supersedesId: null,
  });
  const path = (key: string) => `players/${key}/${key}_Player.html`;
  const [A, B, C, D, E, F, Z] = ['A', 'B', 'C', 'D', 'E', 'F', 'Z'].map(path);
  const MARKER = JSON.stringify({ format: AFL_API_REBUILD_MARKER_FORMAT, version: 2, capturedAt: 'x', payloadSha256: 'a'.repeat(64), fileSha256: 'b'.repeat(64) });
  const CAND = 'afldb_dev_candidate_20260925-120000';
  const NAMES = { candidateDatabase: CAND, targetDatabase: 'afldb_dev' };

  /** The rebuilt candidate at --phase restored: rebuilt player ids, importer rows, NO ledger (source lineage). */
  const candidateAtRestored = (over: Partial<FakeDb> = {}) => fakeDb({
    ids: [at(10, A), at(11, B), at(12, C), at(13, D), at(14, E)],
    afl: [importer('CD_I1', 10), importer('CD_I2', 11, 'afl_api_stat_vector_bootstrap')],
    ...over,
  });
  /** DEV (the target): its own player ids, one human adjudication over CD_I1, an importer row CD_I2. */
  const devTarget = (over: Partial<FakeDb> = {}) => fakeDb({
    ids: [at(900, A), at(901, B), at(902, C), { playerId: 903, externalId: 'manual-token-903', sourceKey: 'manual_admin_edit' }],
    afl: [human('CD_I1', 900), importer('CD_I2', 901, 'afl_api_stat_vector_bootstrap')],
    ledger: [linked(7, 'CD_I1', 900, A)],
    ...over,
  });
  /** The candidate after the promotion plan reinstated DEV's ledger (player_id remapped 900 -> 10). */
  const candidateAfterReinstate = (over: Partial<FakeDb> = {}) => candidateAtRestored({
    ledger: [linked(7, 'CD_I1', 10, A)], ...over,
  });

  const restored = async (candidate: FakeDb, target: FakeDb, devRegenerationPath?: string) => {
    const report = new Report();
    const overlap = await gateAflApiOverlap(
      { candidate: fakeQ(candidate), target: fakeQ(target) }, NAMES, 'dev', devRegenerationPath, report);
    return { report, overlap };
  };
  const verdictOf = (report: Report, gate: string) => report.results.find((r) => r.gate.includes(gate))?.verdict;

  let dir: string;
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    dir = mkdtempSync(join(tmpdir(), 'afldb-issue237-l4-'));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  // --- F-L4-1 ----------------------------------------------------------------------------------

  it('F-L4-1 — reads the DATABASE comment with shobj_description, the rebuild lifecycle\'s own statement', () => {
    const checker = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    const rebuild = readFileSync(join(REPO, 'tools', 'migration', 'rebuild_afl_api_adjudications.ts'), 'utf8');
    const squash = (text: string) => text.replace(/\s+/g, ' ').trim();
    expect(squash(rebuild)).toContain(squash(DATABASE_COMMENT_SQL));
    expect(DATABASE_COMMENT_SQL).toContain("shobj_description(oid, 'pg_database')");
    // no per-database obj_description() read survives anywhere in the checker
    expect(checker).not.toMatch(/(?<!sh)obj_description\(/);
    // the tag the checker recognises is the rebuild's own CAPTURE_FORMAT
    expect(rebuild).toContain(`export const CAPTURE_FORMAT = '${AFL_API_REBUILD_MARKER_FORMAT}';`);
  });

  it('F-L4-1 (a/b/c) — marker present FAILS, marker absent PASSES, an unrelated object comment is not the marker', async () => {
    expect(await readRebuildMarkerPresent(fakeQ(fakeDb({ comment: MARKER })))).toBe(true);
    expect(await readRebuildMarkerPresent(fakeQ(fakeDb()))).toBe(false);
    expect(await readRebuildMarkerPresent(fakeQ(fakeDb({ objectComment: MARKER })))).toBe(false);
    expect(await readRebuildMarkerPresent(fakeQ(fakeDb({ comment: 'a DBA note, not a marker' })))).toBe(false);

    const source = (over: Partial<FakeDb>) => candidateAtRestored({ ids: [at(10, A), at(11, B)], ...over });
    for (const [over, verdict] of [[{ comment: MARKER }, 'FAIL'], [{}, 'PASS'], [{ objectComment: MARKER }, 'PASS']] as const) {
      const report = new Report();
      await gateAflApiG1(fakeQ(source(over)), report);
      expect(report.results[0].verdict, JSON.stringify(over)).toBe(verdict);
      if (verdict === 'FAIL') expect(report.results[0].lines.join('\n')).toContain('rebuild_marker_present');
    }

    // pre-cutover (target) and restored (candidate + target) phases
    for (const [dbs, verdict] of [
      [[fakeDb({ comment: MARKER })], 'FAIL'],
      [[fakeDb(), fakeDb({ comment: MARKER })], 'FAIL'],
      [[fakeDb({ objectComment: MARKER }), fakeDb()], 'PASS'],
    ] as const) {
      const report = new Report();
      await gateAflApiRebuildMarker(dbs.map((db, i) => ({ role: `db${i}`, q: fakeQ(db) })), report);
      expect(report.results[0].verdict).toBe(verdict);
    }

    // candidate phase
    const target = devTarget();
    const { overlap } = await restored(candidateAtRestored(), target);
    const bound = aflApiSupersedeFileFor(overlap, { environment: 'dev', ...NAMES });
    for (const [over, verdict] of [[{ comment: MARKER }, 'FAIL'], [{ objectComment: MARKER }, 'PASS']] as const) {
      const report = new Report();
      await gateAflApiCandidateAfterReinstate(fakeQ(candidateAfterReinstate(over)), bound, { environment: 'dev', ...NAMES }, report);
      expect(report.results[0].verdict).toBe(verdict);
    }
  });

  // --- F-L4-2 ----------------------------------------------------------------------------------

  it('F-L4-2 — importer rows from the CANDIDATE, the human ledger from the TARGET: E_promotion is the AGREE set', async () => {
    const candidate = candidateAtRestored();
    const target = devTarget();
    const { report, overlap } = await restored(candidate, target);
    expect(report.failed).toBe(false);
    expect([...overlap.ePromotion]).toEqual(['CD_I1']);
    expect(verdictOf(report, 'G2')).toBe('PASS');
    expect(verdictOf(report, 'G3')).toBe('PASS');
    // the roles, proven from what each database was actually asked
    expect(target.log).toContain(AFL_API_LEDGER_ROWS_SQL);
    expect(candidate.log).not.toContain(AFL_API_LEDGER_ROWS_SQL);
    expect(candidate.log.some((t) => t.includes('ei.external_id = ANY') && !t.includes('"manualIdentity"'))).toBe(true);
    expect(target.log.some((t) => t.includes('ei.external_id = ANY') && !t.includes('"manualIdentity"'))).toBe(false);

    // the pre-fix wiring — both sides read from the candidate — is exactly the vacuous E = ∅
    const wrong = await evaluateAflApiG2({ candidate: fakeQ(candidateAtRestored()), humanLedger: fakeQ(candidateAtRestored()), manualTokenSides: [] });
    expect(wrong.ePromotion.size).toBe(0);
  });

  it('F-L4-2 — the restored gate is wired with explicit roles, and matches no name and no cross-lineage player id', () => {
    const checker = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    const main = checker.slice(checker.indexOf('async function main('));
    expect(main).toContain('{ candidate: conn.q, target: old.q }');
    const overlap = checker.slice(checker.indexOf('export async function gateAflApiOverlap('), checker.indexOf('export function aflApiSupersedeFileFor('));
    expect(overlap).toContain('candidate: sides.candidate, humanLedger: sides.target, manualTokenSides: [sides.target, sides.candidate]');
    expect(overlap).not.toMatch(/humanLedger: sides\.candidate/);
    const g2 = checker.slice(checker.indexOf('export async function evaluateAflApiG2('), checker.indexOf('function g2Lines('));
    expect(g2).not.toMatch(/external_name|display_name|surname|given_name|\.name\b/);
    // the only player id compared is the candidate's own remap against the candidate's own row
    expect(g2).not.toMatch(/\bledger\w*\.playerId\b|\bentry\.playerId\b/);
  });

  it('F-L4-2 — every prohibited G2 classification STOPS before the swap, and leaves no E_promotion file', async () => {
    const rule = loadFitzroyProfileContinuityRules()[0];
    const cases: [string, Partial<FakeDb>, Partial<FakeDb>, string][] = [
      ['DISAGREE', {}, { ledger: [linked(8, 'CD_I2', 902, C)] }, 'DISAGREE'],
      ['COLLISION', {}, { ledger: [linked(9, 'CD_I9', 900, A)] }, 'COLLISION'],
      ['UNEVALUABLE (a DEV manual token, known only to the TARGET)', {}, { ledger: [linked(10, 'CD_I8', 903, 'manual-token-903')] }, 'UNEVALUABLE'],
      ['UNRESOLVED (unresolvable)', {}, { ledger: [linked(11, 'CD_I7', 900, Z)] }, 'UNRESOLVED'],
      ['UNRESOLVED (ambiguous)', { ids: [at(10, A), at(11, B), at(12, C), at(15, C)] }, { ledger: [linked(12, 'CD_I6', 902, C)] }, 'UNRESOLVED'],
      ['CONTINUITY_CONTRADICTION', { ids: [at(10, A), at(11, B), at(20, rule.continuingUrl), at(21, rule.renumberedUrl)] },
        { ledger: [linked(13, 'CD_I5', 900, rule.continuingUrl)] }, 'CONTINUITY_CONTRADICTION'],
    ];
    for (const [name, candidateOver, targetOver, outcome] of cases) {
      const { report, overlap } = await restored(candidateAtRestored(candidateOver), devTarget(targetOver));
      expect(verdictOf(report, 'G2'), name).toBe('FAIL');
      expect(report.results.find((r) => r.gate.includes('G2'))!.lines.join('\n'), name).toContain(`: ${outcome}`);
      expect(AFL_API_G2_REFUSING_OUTCOMES.has(outcome as never), name).toBe(true);
      const out = join(dir, `e-${outcome}-${Math.random()}.json`);
      publishRestoredAflApiFiles(parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', CAND,
        '--old-database', 'afldb_dev', '--afl-api-supersede-out', out]), overlap, report);
      expect(readdirSync(dir).filter((f) => f.startsWith('e-')), name).toEqual([]);
      expect(verdictOf(report, 'E_promotion file NOT written'), name).toBe('INFO');
    }
    // a revoked net entry over an importer row stays INFO, never a refusal, never in E
    const revoked = devTarget({ ledger: [linked(7, 'CD_I1', 900, A), { ...linked(14, 'CD_I1', 900, A), action: 'revoked', supersedesId: 7 }] });
    const { report, overlap } = await restored(candidateAtRestored(), revoked);
    expect(verdictOf(report, 'G2')).toBe('PASS');
    expect(overlap.ePromotion.size).toBe(0);
  });

  it('G3 — an importer row whose player has no single forward identity is a STOP at restored, never silently ungraded', async () => {
    // DEV player 901 gained a second, unrelated AFL Tables path after pre-cutover: CD_I2's identity is ambiguous
    const target = devTarget({ ids: [at(900, A), at(901, B), at(901, F), at(902, C)] });
    const { report, overlap } = await restored(candidateAtRestored(), target);
    expect(verdictOf(report, 'G3')).toBe('FAIL');
    expect(report.results.find((r) => r.gate.includes('G3'))!.lines.join('\n'))
      .toContain('STOP target CD_I2: importer row whose player has no single forward stable identity');
    // and nothing is published from the refused run
    const out = join(dir, 'e-ungraded.json');
    publishRestoredAflApiFiles(parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', CAND,
      '--old-database', 'afldb_dev', '--afl-api-supersede-out', out]), overlap, report);
    expect(readdirSync(dir).filter((f) => f.startsWith('e-'))).toEqual([]);

    // beside an otherwise eligible season hard loss, the ungraded row still makes the generator refuse
    const withLoss = devTarget({
      ids: [at(900, A), at(901, B), at(901, F), at(902, C), at(904, E)],
      afl: [...devTarget().afl, importer('CD_I5', 904, 'afl_api_stat_vector_season')],
    });
    const second = await restored(candidateAtRestored(), withLoss);
    const proposal = aflApiDevRegenerationProposal({
      failedGates: second.report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate),
      overlap: second.overlap, names: NAMES, season: 2026, reason: 'x', reacquisitionPlan: 'y',
    });
    expect('refusals' in proposal && proposal.refusals).toContain(
      'target CD_I2: no single forward stable identity; G3 cannot grade it');
  });

  // ISSUE-235's link stores the FIRST path of a continuity pair in collation order; ISSUE-237's
  // forward classifier gives the pair's player the CONTINUING path. Same player, two strings: G2
  // must refuse by player, exactly as the post-swap D15 planner does, or the refusal lands after
  // the swap.
  it('G2 — a ledger identity naming the same candidate player as another provider\'s importer row is a COLLISION, by player', () => {
    const R = 'players/C/Charlie_Cameron3.html';
    const C = 'players/C/Charlie_Cameron.html';
    const ledger = { ...linked(1, 'CD_X', 700, R), playerIdentity: R };
    const importerY = {
      externalId: 'CD_Y', status: 'unique', matchMethod: 'afl_api_stat_vector_bootstrap' as const,
      playerId: 55, candidateCount: 1, externalUrl: null,
    };
    const entries = aflApiG2Entries({
      candidate: { importerRows: [importerY], identityByExternalId: new Map([['CD_Y', C]]) },
      net: new Map([['CD_X', ledger]]),
      manualIdentities: new Set(),
      remapByIdentity: new Map([[R, { ok: true as const, newPlayerId: 55, remappedIdentity: R }]]),
    });
    expect(entries[0].collidingProviderId).toBe('CD_Y');
    expect(classifyAflApiG2(entries)).toEqual([{ externalId: 'CD_X', outcome: 'COLLISION', collidingProviderId: 'CD_Y' }]);
    // the same input is what D15 refuses after the swap
    const d15 = planAflApiAdjudicationReplay({
      ledgerRows: [ledger], remapByExternalId: new Map([['CD_X', { ok: true as const, newPlayerId: 55, remappedIdentity: R }]]),
      candidateByExternalId: new Map([['CD_Y', importerY]]), candidatePlayerAflApiRow: new Map([[55, importerY]]),
    });
    expect(d15.stops).toEqual([{ externalId: 'CD_X', reason: 'player 55 already holds a different afl_api provider (CD_Y)' }]);
    // the provider's OWN row on the remapped player is not a collision
    const own = aflApiG2Entries({
      candidate: { importerRows: [{ ...importerY, externalId: 'CD_X' }], identityByExternalId: new Map([['CD_X', C]]) },
      net: new Map([['CD_X', ledger]]), manualIdentities: new Set(),
      remapByIdentity: new Map([[R, { ok: true as const, newPlayerId: 55, remappedIdentity: R }]]),
    });
    expect(classifyAflApiG2(own)).toEqual([{ externalId: 'CD_X', outcome: 'AGREE' }]);
  });

  it('AFLDB-ISSUE-238 §8.6/§9.1 — G2 routes a net-corrected entry: CPC-classified is non-refusing, otherwise refusing; never in AGREE', () => {
    const correctedRow: AflApiAdjudicationLedgerRow = {
      id: 1, externalId: 'CD_I1', action: 'corrected', playerId: 907, playerIdentity: 'players/C/Corrected.html',
      supersedesId: null, previousPlayerIdentity: 'players/P/Previous.html', evidenceSha256: 'e'.repeat(64),
    };
    const entries = aflApiG2Entries({
      candidate: { importerRows: [], identityByExternalId: new Map() },
      net: new Map([['CD_I1', correctedRow]]),
      manualIdentities: new Set(),
      remapByIdentity: new Map(),
    });
    // no opts (fail-closed default), an empty set, and a set naming another provider all refuse
    for (const opts of [undefined, { cpcCorrected: new Set<string>() }, { cpcCorrected: new Set(['CD_I2']) }]) {
      const refused = classifyAflApiG2(entries, opts);
      expect(refused).toEqual([{ externalId: 'CD_I1', outcome: 'CORRECTED_NOT_CPC_CLASSIFIED' }]);
      expect(aflApiG2AgreeSet(refused).size).toBe(0);
    }
    expect(AFL_API_G2_REFUSING_OUTCOMES.has('CORRECTED_NOT_CPC_CLASSIFIED')).toBe(true);
    expect(AFL_API_G2_REFUSING_OUTCOMES.has('CORRECTED_REQUIRES_CPC' as never)).toBe(false);
    // in the CPC set it routes to the replay outcome: non-refusing, and still never AGREE / E_promotion
    const grades = classifyAflApiG2(entries, { cpcCorrected: new Set(['CD_I1']) });
    expect(grades).toEqual([{ externalId: 'CD_I1', outcome: 'CORRECTED_CPC_REPLAY' }]);
    expect(AFL_API_G2_REFUSING_OUTCOMES.has('CORRECTED_CPC_REPLAY')).toBe(false);
    expect(aflApiG2AgreeSet(grades).size).toBe(0);
    // linked/revoked grading is unchanged by the corrected addition (F-L4-2's own cases cover
    // DISAGREE/COLLISION/UNEVALUABLE/UNRESOLVED/CONTINUITY_CONTRADICTION already).
    const revokedOnly = classifyAflApiG2(aflApiG2Entries({
      candidate: { importerRows: [], identityByExternalId: new Map() },
      net: new Map([['CD_I9', { ...linked(2, 'CD_I9', 1, 'x'), action: 'revoked', supersedesId: 1 }]]),
      manualIdentities: new Set(), remapByIdentity: new Map(),
    }));
    expect(revokedOnly).toEqual([]);
  });

  it('AFLDB-ISSUE-238 §8.6 — readAflApiLedgerRows carries corrected-row fields through; zero-corrected parity holds', async () => {
    // A plain linked ledger set maps exactly as before, plus previousPlayerIdentity: null
    // (zero-corrected parity: evidenceSha256 stays absent, matching the pre-ISSUE-238 row shape).
    const plain = fakeDb({ ledger: [linked(7, 'CD_I1', 900, A)] });
    const rows = await readAflApiLedgerRows(fakeQ(plain));
    expect(rows).toEqual([{
      id: 7, externalId: 'CD_I1', action: 'linked', playerId: 900, playerIdentity: A,
      supersedesId: null, previousPlayerIdentity: null,
    }]);

    // A corrected row: previousPlayerIdentity and evidenceSha256 both carried through, on top of
    // a preceding linked row of the same provider (structurally required by D8/D2).
    const correctedRow: AflApiAdjudicationLedgerRow = {
      id: 8, externalId: 'CD_I2', action: 'corrected', playerId: 901, playerIdentity: B,
      supersedesId: 7, previousPlayerIdentity: A, evidenceSha256: 'c'.repeat(64),
    };
    const correctedDb = fakeDb({ ledger: [linked(7, 'CD_I2', 900, A), correctedRow] });
    const correctedRows = await readAflApiLedgerRows(fakeQ(correctedDb));
    expect(correctedRows[1]).toEqual(correctedRow);
  });

  it('AFLDB-ISSUE-238 §8.6/R238-S4-03 — a malformed ledger surfaces as a named PromotionRefused, never a raw AflApiLedgerMalformed', async () => {
    // An unknown action value.
    const unknown = fakeDb({ ledger: [{ ...linked(7, 'CD_I1', 900, A), action: 'mystery' as never }] });
    await expect(readAflApiLedgerRows(fakeQ(unknown))).rejects.toBeInstanceOf(PromotionRefused);
    await expect(readAflApiLedgerRows(fakeQ(unknown))).rejects.toThrow(/is not linked\/revoked\/corrected/);

    // A corrected row missing previous_player_identity.
    const missingPrevious: AflApiAdjudicationLedgerRow = {
      id: 8, externalId: 'CD_I2', action: 'corrected', playerId: 901, playerIdentity: B,
      supersedesId: 7, previousPlayerIdentity: null, evidenceSha256: 'd'.repeat(64),
    };
    const badCorrected = fakeDb({ ledger: [linked(7, 'CD_I2', 900, A), missingPrevious] });
    await expect(readAflApiLedgerRows(fakeQ(badCorrected))).rejects.toBeInstanceOf(PromotionRefused);
    await expect(readAflApiLedgerRows(fakeQ(badCorrected))).rejects.toThrow(/has no previous_player_identity/);
  });

  it('AFLDB-ISSUE-238 §8.6 — pre-cutover census: zero-corrected report text is byte-identical, a corrected ledger appends its own clause', async () => {
    const zero = devTarget();
    const zeroReport = new Report();
    await gateAflApiPreCutoverCensus(fakeQ(zero), zeroReport);
    const zeroLine = zeroReport.results[0].lines[1];
    expect(zeroLine).toBe('human resolved rows: 1; ledger rows: 1; net-linked ledger entries: 1');
    expect(zeroLine).not.toContain('net-corrected');

    const corrected = fakeDb({
      ids: [at(900, A)],
      afl: [human('CD_I1', 900)],
      ledger: [{
        id: 1, externalId: 'CD_I1', action: 'corrected', playerId: 900, playerIdentity: A,
        supersedesId: null, previousPlayerIdentity: 'players/X/Old.html', evidenceSha256: 'f'.repeat(64),
      }],
    });
    const correctedReport = new Report();
    await gateAflApiPreCutoverCensus(fakeQ(corrected), correctedReport);
    expect(correctedReport.results[0].lines[1])
      .toBe('human resolved rows: 1; ledger rows: 1; net-linked ledger entries: 0; net-corrected ledger entries: 1');
  });

  // --- AFLDB-ISSUE-238 Slice 6 (M3b part 1): corrected-set gates and the pre-cutover census -------

  const correctedRow = (id: number, externalId: string): AflApiAdjudicationLedgerRow => ({
    id, externalId, action: 'corrected', playerId: 900, playerIdentity: A,
    supersedesId: null, previousPlayerIdentity: 'players/X/Old.html', evidenceSha256: 'f'.repeat(64),
  });

  it('S6 — the census snapshot gains netCorrectedLedgerEntries ONLY when > 0 (zero-corrected JSON is unchanged)', async () => {
    const zero = await gateAflApiPreCutoverCensus(fakeQ(devTarget()), new Report());
    expect(Object.keys(zero).sort()).toEqual(['humanRows', 'importerRowsByMethod', 'netLinkedLedgerEntries']);
    expect(JSON.stringify(zero)).not.toContain('netCorrected');

    const corrected = fakeDb({ ids: [at(900, A)], afl: [human('CD_I1', 900)], ledger: [correctedRow(1, 'CD_I1')] });
    const withCorrected = await gateAflApiPreCutoverCensus(fakeQ(corrected), new Report());
    expect(withCorrected.netCorrectedLedgerEntries).toBe(1);
    expect(withCorrected.netLinkedLedgerEntries).toBe(0);
  });

  it('S6 — netCorrectedEntries lists only NET-corrected providers, by provider id, with the ledger row id Q2 is given', () => {
    expect(netCorrectedEntries([linked(7, 'CD_I1', 900, A)])).toEqual([]);
    const rows = [
      linked(1, 'CD_I2', 900, A),
      { ...correctedRow(2, 'CD_I2'), playerId: 901, playerIdentity: B, supersedesId: 1, previousPlayerIdentity: A },
      linked(3, 'CD_I1', 902, C),
    ];
    expect(netCorrectedEntries(rows)).toEqual([{ externalId: 'CD_I2', adjudicationId: 2 }]);
  });

  it('S6-D2 — assertCorrectedPromotionAllowed: empty set never blocks; a corrected set needs a freeze record under DEV and PROD alike (the temporary S6-D3 PROD refusal is retired)', () => {
    const base = { correctedCount: 0, freezeRecordSupplied: false, role: 'target afldb_dev' };
    for (const phase of ['pre-cutover', 'restored', 'candidate', 'production'] as const) {
      // zero-corrected: DEV without a freeze record behaves exactly as before, PROD is not this gate's business
      expect(() => assertCorrectedPromotionAllowed({ ...base, environment: 'dev', phase })).not.toThrow();
      expect(() => assertCorrectedPromotionAllowed({ ...base, environment: 'prod', phase })).not.toThrow();
      // corrected > 0: DEV without freeze refuses at every freeze-bound phase
      expect(() => assertCorrectedPromotionAllowed({ ...base, correctedCount: 2, environment: 'dev', phase }))
        .toThrow(new RegExp(`^${CORRECTED_PROMOTION_REQUIRES_FREEZE}: --phase ${phase} refused: target afldb_dev carries 2 net-corrected`));
      // ... and with a valid freeze record proceeds to the ISSUE-238 checks
      expect(() => assertCorrectedPromotionAllowed({ ...base, correctedCount: 2, freezeRecordSupplied: true, environment: 'dev', phase }))
        .not.toThrow();
      // PROD is bound exactly like DEV: refused without a freeze record, allowed with one
      expect(() => assertCorrectedPromotionAllowed({ ...base, correctedCount: 1, environment: 'prod', phase }))
        .toThrow(new RegExp(`^${CORRECTED_PROMOTION_REQUIRES_FREEZE}: --phase ${phase} refused: target afldb_dev carries 1 net-corrected`));
      expect(() => assertCorrectedPromotionAllowed({ ...base, correctedCount: 1, freezeRecordSupplied: true, environment: 'prod', phase }))
        .not.toThrow();
    }
    expect(() => assertCorrectedPromotionAllowed({ ...base, correctedCount: 1, environment: 'dev', phase: 'restored' }))
      .toThrow(PromotionRefused);
  });

  it('S6 §5 — judgeCorrectedCensus: satisfied PASSES and post_correction_edit / correction_target_absent are reported, never failed', () => {
    const satisfied = {
      satisfied: true, stops: [], correctedPlayerId: 901,
      reports: [
        'post_correction_edit admin: player_match_stats (1,2) kicks 3 -> 4 (audit 9)',
        'NOOP correction_target_absent: player_match_stats (1,3) (match 3 deleted after the correction, audited); lineage L1-L7 retained, never recreated',
        'some other move report',
      ],
    } as never;
    const ok = judgeCorrectedCensus([{ providerId: 'CD_I1', adjudicationId: 2, result: satisfied }]);
    expect(ok.verdict).toBe('PASS');
    expect(ok.lines[0]).toBe('net-corrected providers on the live target: 1; correction satisfied: 1; not satisfied: 0');
    expect(ok.lines.filter((l) => l.includes('recognised, not a failure'))).toHaveLength(2);
    expect(ok.lines.join('\n')).not.toContain('some other move report');

    const stopped = {
      satisfied: false, correctedPlayerId: null, reports: [],
      stops: [{ table: 'player_match_stats', rowId: null, step: 'SAT-1', code: 'identity_contradicts', detail: 'extended bijection: x' }],
    } as never;
    const bad = judgeCorrectedCensus([
      { providerId: 'CD_I1', adjudicationId: 2, result: satisfied }, { providerId: 'CD_I2', adjudicationId: 5, result: stopped },
    ]);
    expect(bad.verdict).toBe('FAIL');
    expect(bad.lines[0]).toBe('net-corrected providers on the live target: 2; correction satisfied: 1; not satisfied: 1');
    expect(bad.lines).toContain('CD_I2 (ledger row 5): STOP [SAT-1] identity_contradicts: extended bijection: x');
  });

  it('S6 §5 — gateAflApiCorrectedCensus drives the REAL Q2: a missing corrected authority/P-prime row FAILS the gate', async () => {
    const reader = {
      aflApiSourceId: async () => 1, identityRow: async () => null, ledgerRows: async () => [],
      resolvePlayerIdentity: async () => null, batchesClaimingAdjudication: async () => [], batchApplications: async () => [],
      applicationsAt: async () => [], currentRowAt: async () => null, projectionPlayer: async () => null,
      matchExists: async () => true, auditsFor: async () => [], attributedKeysAtPlayer: async () => [],
      identityInvariantFacts: async () => ({ censusRows: [], ledgerRows: [], identityByPlayerId: new Map() }),
      providerProjections: async () => [],
    };
    const report = new Report();
    await gateAflApiCorrectedCensus(reader as never, [{ externalId: 'CD_I1', adjudicationId: 2 }], report);
    expect(report.results).toHaveLength(1);
    expect(report.results[0].verdict).toBe('FAIL');
    expect(report.results[0].gate).toContain('pre-cutover satisfaction census (Q2)');
    expect(report.results[0].lines.join('\n')).toContain('CD_I1 (ledger row 2): STOP [SAT-1] authority_invalid');
  });

  it('S6 — wiring (source-pinned): each phase evaluates its own predicate before its other ISSUE-238 work; the census runs Q2 in a read-only transaction', () => {
    const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    const main = source.slice(source.indexOf('async function main('));
    const pos = (needle: string, from = 0) => {
      const i = main.indexOf(needle, from);
      expect(i, needle).toBeGreaterThan(-1);
      return i;
    };
    // pre-cutover: the target ledger's net-corrected count, the refusal, THEN the marker/census gates; Q2 only when non-empty
    const pre = pos('const targetCorrected = netCorrectedEntries(await readAflApiLedgerRows(conn.q))');
    expect(pos('assertCorrectedPromotionAllowed(', pre)).toBeLessThan(pos('await gateAflApiRebuildMarker([{ role: `target', pre));
    expect(pos('aflApiTargetCensus = await gateAflApiPreCutoverCensus(conn.q, report)', pre))
      .toBeLessThan(pos('if (targetCorrected.length > 0) {', pre));
    expect(main).toMatch(/if \(targetCorrected\.length > 0\) \{\s*await withCorrectionSatisfactionReader\(dsn,/);
    // restored: the OLD (target) ledger, before the frozen/dangling/overlap/lineage work
    const res = pos("if (phase === 'restored') {");
    expect(pos('netCorrectedEntries(await readAflApiLedgerRows(old.q))', res)).toBeLessThan(pos('await gateDanglingReferences(', res));
    expect(pos('assertCorrectedPromotionAllowed(', res)).toBeLessThan(pos('aflApiOverlap = await gateAflApiOverlap(', res));
    // candidate: reinstated ledger OR the artefact's correctedReplays, before the G1-after-reinstate gate
    const cand = pos("if (phase === 'candidate') {");
    const candBlock = main.slice(cand, pos('await gateAflApiCandidateAfterReinstate(conn.q', cand));
    expect(candBlock).toContain('assertCorrectedPromotionAllowed(');
    expect(candBlock).toContain('readAflApiLedgerRows(conn.q)');
    expect(candBlock).toContain('boundSupersede!.correctedReplays.length');
    // production: the promoted live database
    const prod = pos("if (phase === 'production') {");
    expect(main.slice(prod, prod + 500)).toContain('assertCorrectedPromotionAllowed(');
    expect(main.slice(prod, prod + 500)).toContain('readAflApiLedgerRows(conn.q)');

    // the census: shared Q2 + the correction CLI's reader, inside a postgres.js 'read only' transaction, no catch inside
    const opener = source.slice(source.indexOf('export async function withCorrectionSatisfactionReader'), source.indexOf('export function publishRestoredAflApiFiles'));
    expect(opener).toContain("sql.begin('read only', (tx) => run(dbCorrectionSatisfactionReader(tx)))");
    expect(opener).toContain('await sql.unsafe(READ_ONLY_SQL)');
    expect(opener).toContain("application_name: `afldb-promotion-check:${name}`");
    expect(opener).not.toMatch(/catch/);
    const gate = source.slice(source.indexOf('export async function gateAflApiCorrectedCensus'), source.indexOf('function refusedFile'));
    expect(gate).toContain('checkCorrectionSatisfaction(reader, {');
    expect(gate).toContain('currentBatchId: null');

    // the reader is the correction CLI's own, and importing that module runs nothing
    const cli = readFileSync(join(REPO, 'tools', 'migration', 'correct_afl_api_identity.ts'), 'utf8');
    expect(cli).toContain('export function dbCorrectionSatisfactionReader(tx: TransactionSql)');
    expect(cli).toMatch(/if \(invokedDirectly\) \{\s*main\(process\.argv\.slice\(2\)\)/);
  });

  // --- F-L4-3 ----------------------------------------------------------------------------------

  it('F-L4-3 — source lineage still refuses any human authority, at --phase source and in the restored candidate', async () => {
    const report = new Report();
    await gateAflApiG1(fakeQ(candidateAtRestored({ ledger: [linked(1, 'CD_I1', 10, A)] })), report);
    expect(report.results[0].verdict).toBe('FAIL');
    expect(report.results[0].lines.join('\n')).toContain('ledger_row_present');

    const humanReport = new Report();
    await gateAflApiG1(fakeQ(candidateAtRestored({ afl: [human('CD_I1', 10)] })), humanReport);
    expect(humanReport.results[0].lines.join('\n')).toContain('resolved_row_present');

    for (const over of [{ ledger: [linked(1, 'CD_I1', 10, A)] }, { afl: [importer('CD_I2', 11), human('CD_I1', 10)] }]) {
      const { report: restoredReport } = await restored(candidateAtRestored(over), devTarget());
      expect(verdictOf(restoredReport, 'source-lineage human authority')).toBe('FAIL');
    }
  });

  it('F-L4-3 — the candidate phase ACCEPTS exactly the reinstated target ledger and refuses any drift from it', async () => {
    const { overlap } = await restored(candidateAtRestored(), devTarget());
    const bound = aflApiSupersedeFileFor(overlap, { environment: 'dev', ...NAMES });
    const run = async (db: FakeDb, file = bound, names = { environment: 'dev' as const, ...NAMES }) => {
      const report = new Report();
      await gateAflApiCandidateAfterReinstate(fakeQ(db), file, names, report);
      return report.results[0];
    };
    const ok = await run(candidateAfterReinstate());
    expect(ok.verdict).toBe('PASS');
    expect(ok.lines.join('\n')).toContain('E_promotion (AGREE) = {CD_I1}');

    const refusals: [string, FakeDb, string][] = [
      ['a human row dropped', candidateAfterReinstate({ ledger: [] }), 'ledger_not_bound_target_state'],
      ['a human row added', candidateAfterReinstate({ ledger: [linked(7, 'CD_I1', 10, A), linked(8, 'CD_I9', 12, C)] }), 'ledger_not_bound_target_state'],
      ['a decision downgraded to revoked', candidateAfterReinstate({ ledger: [{ ...linked(7, 'CD_I1', 10, A), action: 'revoked' }] }), 'ledger_not_bound_target_state'],
      ['a stored identity altered', candidateAfterReinstate({ ledger: [linked(7, 'CD_I1', 10, B)] }), 'ledger_not_bound_target_state'],
      ['a resolved row before D15', candidateAfterReinstate({ afl: [human('CD_I1', 10), importer('CD_I2', 11, 'afl_api_stat_vector_bootstrap')] }), 'resolved_row_present'],
      ['importer state changed', candidateAfterReinstate({ afl: [importer('CD_I1', 10)] }), 'importer_state_mismatch'],
    ];
    for (const [name, db, kind] of refusals) {
      const result = await run(db);
      expect(result.verdict, name).toBe('FAIL');
      expect(result.lines.join('\n'), name).toContain(kind);
    }
    const foreign = await run(candidateAfterReinstate(), bound, { environment: 'dev', candidateDatabase: `${CAND}x`, targetDatabase: 'afldb_dev' });
    expect(foreign.lines.join('\n')).toContain('candidate_database_mismatch');

    // parseArgs: the candidate phase cannot run without the bound file
    expect(() => parseArgs(['--environment', 'dev', '--phase', 'candidate', '--database', CAND]))
      .toThrow(/needs --afl-api-supersede-in/);
    expect(parseArgs(['--environment', 'dev', '--phase', 'candidate', '--database', CAND,
      '--afl-api-supersede-in', '/x/e.json']).aflApiSupersedeIn).toBe('/x/e.json');
    expect(() => parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', CAND, '--old-database', 'afldb_dev',
      '--afl-api-supersede-in', '/x/e.json'])).toThrow(/only meaningful with --phase candidate/);
  });

  // --- F-L4-4 ----------------------------------------------------------------------------------

  it('F-L4-4 — the E_promotion file is written only by a fully passing restored run, atomically, bound, deterministic', async () => {
    const { report, overlap } = await restored(candidateAtRestored(), devTarget());
    const out = join(dir, 'supersede.json');
    const opts = parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', CAND,
      '--old-database', 'afldb_dev', '--afl-api-supersede-out', out]);
    publishRestoredAflApiFiles(opts, overlap, report);
    expect(readdirSync(dir)).toEqual(['supersede.json']); // no .partial-* left behind
    const text = readFileSync(out, 'utf8');
    const file = parseAflApiSupersedeFile(text);
    expect(file).toMatchObject({
      environment: 'dev', candidateDatabase: CAND, targetDatabase: 'afldb_dev', expectedSupersedes: ['CD_I1'],
      candidateImporterRowCount: 2, candidateImporterSha256: overlap.candidate.state.sha256,
      targetLedgerRowCount: 1, targetLedgerSha256: aflApiLedgerStateSha256([linked(7, 'CD_I1', 900, A)]),
    });
    // deterministic: the same state gives byte-identical content
    const again = await restored(candidateAtRestored(), devTarget());
    expect(`${JSON.stringify(aflApiSupersedeFileFor(again.overlap, { environment: 'dev', ...NAMES }), null, 2)}\n`).toBe(text);
    // never overwritten
    expect(() => writeOperatorFileAtomically(out, 'x')).toThrow(PromotionRefused);
    expect(readFileSync(out, 'utf8')).toBe(text);

    // any failed gate of the run (not only an afl_api one) suppresses the file
    const failing = await restored(candidateAtRestored(), devTarget());
    failing.report.add('Lineage identity', 'FAIL');
    const refusedOut = join(dir, 'refused.json');
    publishRestoredAflApiFiles({ ...opts, aflApiSupersedeOut: refusedOut }, failing.overlap, failing.report);
    expect(readdirSync(dir)).toEqual(['supersede.json']);
  });

  it('F-L4-4 — a stale, foreign, tampered, unbound or candidate-mismatched file is refused; an empty set is bound as strongly', () => {
    const base = {
      environment: 'dev' as const, candidateDatabase: CAND, targetDatabase: 'afldb_dev',
      candidateImporterRowCount: 2, candidateImporterSha256: 'c'.repeat(64),
      targetLedgerRowCount: 1, targetLedgerSha256: 'd'.repeat(64),
      // v3 zero-corrected shape: predicted post-replay importer state == pre-replay
      targetCorrectedLedgerRowCount: 0, targetCorrectedLedgerSha256: aflApiCorrectedLedgerStateSha256([]).sha256,
      correctedReplays: [] as AflApiCorrectedReplayEntry[],
      predictedPostReplayImporterRowCount: 2, predictedPostReplayImporterSha256: 'c'.repeat(64),
      predictedPostReplayIdentitySha256: 'a'.repeat(64),
    };
    // v4: the pending-D15 `supersede` entries are E_promotion (each bound to its net ledger row and stable identity)
    const pendingSupersedes = ['CD_I1', 'CD_I2'].map((externalId, i) => ({
      externalId, adjudicationId: i + 1, playerIdentity: `players/X/${externalId}.html`, d15Action: 'supersede' as const,
    }));
    const file = buildAflApiSupersedeFile({ ...base, pendingD15Providers: pendingSupersedes, expectedSupersedes: ['CD_I2', 'CD_I1', 'CD_I2'] });
    expect(file.expectedSupersedes).toEqual(['CD_I1', 'CD_I2']);
    const text = JSON.stringify(file);
    expect(parseAflApiSupersedeFile(text)).toEqual(file);

    const refuse = (mutate: (o: Record<string, unknown>) => void, why: RegExp) => {
      const o = JSON.parse(text) as Record<string, unknown>;
      mutate(o);
      expect(() => parseAflApiSupersedeFile(JSON.stringify(o))).toThrow(AflApiPromotionFileRefused);
      expect(() => parseAflApiSupersedeFile(JSON.stringify(o))).toThrow(why);
    };
    refuse((o) => { o.expectedSupersedes = ['CD_I1']; }, /tampered/);
    refuse((o) => { o.targetLedgerSha256 = 'e'.repeat(64); }, /tampered/);
    refuse((o) => { o.expectedSupersedes = ['CD_I2', 'CD_I1']; }, /sorted/);
    refuse((o) => { o.version = 1; }, /stale/);
    refuse((o) => { o.format = 'something.else'; }, /not an afldb\.afl_api_supersede_expected file/);
    refuse((o) => { o.note = 'hand edit'; }, /unexpected field set/);
    // the pre-fix v1 shape is refused outright
    expect(() => parseAflApiSupersedeFile(JSON.stringify({
      issue: 'AFLDB-ISSUE-125', format: 'afldb.afl_api_supersede_expected', version: 1, expectedSupersedes: [],
    }))).toThrow(AflApiPromotionFileRefused);

    const actual = { environment: 'dev', targetDatabase: 'afldb_dev', candidateDatabase: CAND,
      importer: { rowCount: 2, sha256: 'c'.repeat(64) }, ledger: { rowCount: 1, sha256: 'd'.repeat(64) } };
    expect(aflApiSupersedeBindingProblems(file, actual)).toEqual([]);
    const empty = buildAflApiSupersedeFile({ ...base, pendingD15Providers: [], targetLedgerRowCount: 0, targetLedgerSha256: aflApiLedgerStateSha256([]), expectedSupersedes: [] });
    expect(empty.expectedSupersedes).toEqual([]);
    expect(aflApiSupersedeBindingProblems(empty, { ...actual, ledger: { rowCount: 0, sha256: aflApiLedgerStateSha256([]) } })).toEqual([]);
    for (const [name, over, kind] of [
      ['stale ledger', { ledger: { rowCount: 1, sha256: 'f'.repeat(64) } }, 'ledger_state_mismatch'],
      ['candidate-mismatched', { importer: { rowCount: 2, sha256: 'f'.repeat(64) } }, 'importer_state_mismatch'],
      ['foreign environment', { environment: 'prod' }, 'environment_mismatch'],
      ['foreign target', { targetDatabase: 'afldb_prod' }, 'target_database_mismatch'],
      ['foreign candidate', { candidateDatabase: 'afldb_dev_candidate_other' }, 'candidate_database_mismatch'],
    ] as const) {
      expect(aflApiSupersedeBindingProblems(file, { ...actual, ...over }).map((p) => p.kind), name).toContain(kind);
    }
    // an empty set bound to an empty ledger still refuses a promoted DB that now holds a decision
    expect(aflApiSupersedeBindingProblems(empty, actual).map((p) => p.kind)).toContain('ledger_state_mismatch');
  });

  it('S6-D3 retired — no refusal text mentions the rehearsal gate, and the permanent artefact/freeze protections still refuse', async () => {
    const mod = await import('../src/lib/acquisition/afl-api-adjudication');
    expect('CORRECTED_PROMOTION_REHEARSAL_REQUIRED' in mod).toBe(false);
    const messages: string[] = [];
    for (const environment of ['dev', 'prod'] as const) {
      for (const phase of ['pre-cutover', 'restored', 'candidate', 'production'] as const) {
        for (const freezeRecordSupplied of [false, true]) {
          try { assertCorrectedPromotionAllowed({ environment, phase, correctedCount: 2, freezeRecordSupplied, role: 'target afldb_x' }); } catch (e) { messages.push((e as Error).message); }
        }
      }
    }
    expect(messages).toHaveLength(8);                                   // exactly the no-freeze refusals; with a freeze record nothing refuses
    for (const m of messages) { expect(m).toContain(CORRECTED_PROMOTION_REQUIRES_FREEZE); expect(m).not.toMatch(/REHEARSAL|TEMPORARY|Slice 10\/11/); }

    // stale / tampered / mismatched artefacts and the F0 contract are untouched by the removal
    const base = {
      environment: 'prod' as const, candidateDatabase: 'afldb_prod_candidate_20261001-000000', targetDatabase: 'afldb_prod',
      candidateImporterRowCount: 2, candidateImporterSha256: 'c'.repeat(64), targetLedgerRowCount: 1, targetLedgerSha256: 'd'.repeat(64),
      targetCorrectedLedgerRowCount: 0, targetCorrectedLedgerSha256: aflApiCorrectedLedgerStateSha256([]).sha256,
      correctedReplays: [] as AflApiCorrectedReplayEntry[], predictedPostReplayImporterRowCount: 2,
      predictedPostReplayImporterSha256: 'c'.repeat(64), predictedPostReplayIdentitySha256: 'a'.repeat(64),
    };
    const pending = [{ externalId: 'CD_I2', adjudicationId: 2, playerIdentity: 'players/X/CD_I2.html', d15Action: 'insert' as const }];
    const file = buildAflApiSupersedeFile({ ...base, pendingD15Providers: pending, expectedSupersedes: [] });
    const text = JSON.stringify(file);
    const mutate = (f: (o: Record<string, unknown>) => void) => { const o = JSON.parse(text) as Record<string, unknown>; f(o); return JSON.stringify(o); };
    expect(() => parseAflApiSupersedeFile(mutate((o) => { o.version = 3; }))).toThrow(/stale/);
    expect(() => parseAflApiSupersedeFile(mutate((o) => { o.pendingD15Providers = []; }))).toThrow(/tampered/);
    expect(() => parseAflApiSupersedeFile(mutate((o) => { (o.pendingD15Providers as Record<string, unknown>[])[0].adjudicationId = 9; }))).toThrow(/tampered/);
    expect(aflApiSupersedeBindingProblems(file, {
      environment: 'prod', targetDatabase: 'afldb_prod', candidateDatabase: base.candidateDatabase,
      importer: { rowCount: 2, sha256: 'c'.repeat(64) }, ledger: { rowCount: 1, sha256: 'f'.repeat(64) },
    }).map((p) => p.kind)).toContain('ledger_state_mismatch');
    expect(freezeDigestTables().map((t) => t.key)).toEqual(expect.arrayContaining(['public.afl_api_identity_adjudications', 'public.external_identities']));
  });

  describe('AFLDB-ISSUE-238 §9.1 — the v3 supersede artefact, post-replay predictions (DB-free)', () => {
    const hex = (c: string) => c.repeat(64);
    const ACTION = { 1: 'update_in_place', 2: 'upgrade_in_place', 3: 'insert' } as const;
    const entry = (
      externalId: string, candidateClass: 1 | 2 | 3, over: Partial<AflApiCorrectedReplayEntry> = {},
    ): AflApiCorrectedReplayEntry => ({
      externalId, adjudicationId: 5, adjudicationEvidenceSha256: hex('e'),
      previousPlayerIdentity: 'players/P/Prev.html', playerIdentity: 'players/N/New.html',
      candidateClass, predictedIdentityAction: ACTION[candidateClass],
      plannerVersion: 2, predictedClosureFingerprint: hex('f'),
      predictedMutations: {
        moved: { player_match_stats: candidateClass === 1 ? 3 : 0, brownlow_round_votes: 0 },
        deleted: { player_match_stats: 0, brownlow_round_votes: candidateClass === 1 ? 1 : 0 },
      },
      ...over,
    });
    const importerRows: AflApiImporterStateRow[] = [
      { externalId: 'CD_I1', status: 'unique', matchMethod: 'afl_api_stat_vector_bootstrap', playerIdentity: 'players/P/Prev.html' },
      { externalId: 'CD_I2', status: 'unique', matchMethod: 'afl_api_stat_vector_bootstrap', playerIdentity: 'players/Q/Two.html' },
      { externalId: 'CD_I4', status: 'unique', matchMethod: 'afl_api_stat_vector_bootstrap', playerIdentity: 'players/R/Four.html' },
    ];
    const identityRows: AflApiIdentityStateRow[] = importerRows;
    const cReplays = [entry('CD_I3', 3), entry('CD_I1', 1), entry('CD_I2', 2)];
    const v3 = (over: Partial<Parameters<typeof buildAflApiSupersedeFile>[0]> = {}, replays: AflApiCorrectedReplayEntry[] = cReplays) => {
      const post = predictAflApiPostReplayImporterState(importerRows, replays);
      return buildAflApiSupersedeFile({
        environment: 'dev', candidateDatabase: CAND, targetDatabase: 'afldb_dev',
        candidateImporterRowCount: importerRows.length, candidateImporterSha256: aflApiImporterStateSha256(importerRows),
        targetLedgerRowCount: 5, targetLedgerSha256: hex('d'),
        expectedSupersedes: ['CD_I4'],
        pendingD15Providers: [{ externalId: 'CD_I4', adjudicationId: 9, playerIdentity: 'players/R/Four.html', d15Action: 'supersede' }],
        targetCorrectedLedgerRowCount: replays.length, targetCorrectedLedgerSha256: hex('9'),
        correctedReplays: replays,
        predictedPostReplayImporterRowCount: post.rowCount, predictedPostReplayImporterSha256: post.sha256,
        predictedPostReplayIdentitySha256: predictAflApiPostReplayIdentityState(identityRows, replays).sha256,
        ...over,
      });
    };
    /** A loose view of a parsed v3 file, typed only as deep as the forgeries below reach. */
    type ForgedEntry = Record<string, unknown> & {
      predictedMutations: Record<string, Record<string, unknown>>;
    };
    type ForgedFile = Record<string, unknown> & {
      correctedReplays: ForgedEntry[];
    };
    /** Mutate a parsed file and RE-HASH it, so the refusal under test is the field rule, not the payload hash. */
    const forged = (mutate: (o: ForgedFile) => void): string => {
      const o = JSON.parse(JSON.stringify(v3())) as ForgedFile;
      mutate(o);
      const { payloadSha256: _dropped, ...rest } = o;
      o.payloadSha256 = createHash('sha256').update(canonicalJson(rest as never), 'utf8').digest('hex');
      return JSON.stringify(o);
    };
    const refusedForged = (mutate: (o: ForgedFile) => void, why: RegExp) => {
      const text = forged(mutate);
      expect(() => parseAflApiSupersedeFile(text)).toThrow(AflApiPromotionFileRefused);
      expect(() => parseAflApiSupersedeFile(text)).toThrow(why);
    };

    it('round-trips v3, sorts correctedReplays by externalId, and derives the resolved count', () => {
      const file = v3();
      expect(AFL_API_SUPERSEDE_VERSION).toBe(4);
      expect(file.version).toBe(4);
      expect(file.correctedReplays.map((e) => e.externalId)).toEqual(['CD_I1', 'CD_I2', 'CD_I3']);
      expect(file.predictedPostReplayResolvedRowCount).toBe(3);
      expect(file.predictedPostReplayImporterRowCount).toBe(1);
      expect(parseAflApiSupersedeFile(JSON.stringify(file))).toEqual(file);
      expect(v3()).toEqual(file); // deterministic
    });

    it('v4 (stage-aware pre-swap contract): pendingD15Providers is required, bound, sorted, disjoint from C_promotion, and its supersede entries are E_promotion', () => {
      const file = v3();
      expect(file.pendingD15Providers).toEqual([{ externalId: 'CD_I4', adjudicationId: 9, playerIdentity: 'players/R/Four.html', d15Action: 'supersede' }]);
      // 13: a stale v3 file (no pending binding) is refused by name; a missing key at v4 is an exact-key refusal
      expect(() => parseAflApiSupersedeFile(forged((o) => { o.version = 3; delete o.pendingD15Providers; }))).toThrow(/stale supersede file: version 3 is not 4/);
      refusedForged((o) => { delete o.pendingD15Providers; }, /unexpected field set/);
      // 16: a tamper of the declaration is a payload-hash refusal
      const tampered = JSON.parse(JSON.stringify(file)) as ForgedFile;
      (tampered.pendingD15Providers as { playerIdentity: string }[])[0].playerIdentity = 'players/X/X.html';
      expect(() => parseAflApiSupersedeFile(JSON.stringify(tampered))).toThrow(/tampered/);
      // re-hashed forgeries: the field rules refuse
      const four = { externalId: 'CD_I4', adjudicationId: 9, playerIdentity: 'players/R/Four.html', d15Action: 'supersede' };
      const seven = { externalId: 'CD_I7', adjudicationId: 10, playerIdentity: 'players/S/Seven.html', d15Action: 'insert' };
      refusedForged((o) => { o.pendingD15Providers = 'x'; }, /must be an array/);
      refusedForged((o) => { o.pendingD15Providers = [seven, four]; }, /sorted by externalId/);
      refusedForged((o) => { o.pendingD15Providers = [four, four]; }, /sorted by externalId and free of duplicates/);
      refusedForged((o) => { o.pendingD15Providers = [{ ...four, d15Action: 'delete' }]; }, /d15Action must be insert or supersede/);
      refusedForged((o) => { o.pendingD15Providers = [{ ...four, externalId: 'X' }]; }, /afl_api provider id/);
      refusedForged((o) => { o.pendingD15Providers = [{ ...four, extra: 1 }]; }, /unexpected field set/);
      refusedForged((o) => { o.pendingD15Providers = [{ ...seven, externalId: 'CD_I1' }, four]; }, /also in correctedReplays/);
      refusedForged((o) => { o.pendingD15Providers = [{ ...four, d15Action: 'insert' }]; }, /supersede must equal expectedSupersedes exactly/);
      refusedForged((o) => { o.pendingD15Providers = [four, { ...seven, externalId: 'CD_I8', d15Action: 'supersede' }]; }, /supersede must equal expectedSupersedes exactly/);
      // an empty declaration is a valid (zero-linked) file only when E_promotion is empty too
      expect(v3({ expectedSupersedes: [], pendingD15Providers: [] }).pendingD15Providers).toEqual([]);
      expect(() => v3({ pendingD15Providers: [] })).toThrow(/supersede must equal expectedSupersedes exactly/);
    });

    it('refuses a tamper of each new field by payload hash', () => {
      const text = JSON.stringify(v3());
      const tampers: [string, (o: ForgedFile) => void][] = [
        ['targetCorrectedLedgerRowCount', (o) => { o.targetCorrectedLedgerRowCount = 4; }],
        ['targetCorrectedLedgerSha256', (o) => { o.targetCorrectedLedgerSha256 = hex('8'); }],
        ['predictedPostReplayImporterRowCount', (o) => { o.predictedPostReplayImporterRowCount = 0; }],
        ['predictedPostReplayImporterSha256', (o) => { o.predictedPostReplayImporterSha256 = hex('8'); }],
        ['predictedPostReplayResolvedRowCount', (o) => { o.predictedPostReplayResolvedRowCount = 4; }],
        ['predictedPostReplayIdentitySha256', (o) => { o.predictedPostReplayIdentitySha256 = hex('8'); }],
        ['entry.adjudicationId', (o) => { o.correctedReplays[0].adjudicationId = 6; }],
        ['entry.adjudicationEvidenceSha256', (o) => { o.correctedReplays[0].adjudicationEvidenceSha256 = hex('8'); }],
        ['entry.previousPlayerIdentity', (o) => { o.correctedReplays[0].previousPlayerIdentity = 'players/X/Y.html'; }],
        ['entry.playerIdentity', (o) => { o.correctedReplays[0].playerIdentity = 'players/X/Y.html'; }],
        ['entry.plannerVersion', (o) => { o.correctedReplays[0].plannerVersion = 3; }],
        ['entry.predictedClosureFingerprint', (o) => { o.correctedReplays[0].predictedClosureFingerprint = hex('8'); }],
        ['entry.predictedMutations.moved', (o) => { o.correctedReplays[0].predictedMutations.moved.player_match_stats = 99; }],
        ['entry.predictedMutations.deleted', (o) => { o.correctedReplays[0].predictedMutations.deleted.brownlow_round_votes = 99; }],
      ];
      for (const [name, mutate] of tampers) {
        const o = JSON.parse(text) as ForgedFile;
        mutate(o);
        expect(() => parseAflApiSupersedeFile(JSON.stringify(o)), name).toThrow(/tampered/);
      }
    });

    it('refuses a missing or extra key at every level', () => {
      const cases: [string, (o: ForgedFile) => void][] = [
        ['top-level missing', (o) => { delete (o as Record<string, unknown>).correctedReplays; }],
        ['top-level missing predicted hash', (o) => { delete o.predictedPostReplayIdentitySha256; }],
        ['top-level extra', (o) => { o.note = 'x'; }],
        ['entry extra', (o) => { o.correctedReplays[0].extra = 1; }],
        ['entry missing', (o) => { delete o.correctedReplays[0].plannerVersion; }],
        ['predictedMutations extra', (o) => { o.correctedReplays[0].predictedMutations.inserted = {}; }],
        ['moved missing key', (o) => { delete o.correctedReplays[0].predictedMutations.moved.brownlow_round_votes; }],
        ['deleted extra key', (o) => { o.correctedReplays[0].predictedMutations.deleted.other = 1; }],
      ];
      for (const [name, mutate] of cases) {
        const o = JSON.parse(JSON.stringify(v3())) as ForgedFile;
        mutate(o);
        expect(() => parseAflApiSupersedeFile(JSON.stringify(o)), name).toThrow(/unexpected field set/);
      }
    });

    it('refuses v1 and v2 files as STALE by name, even though their key sets differ', () => {
      const v2Shaped = JSON.parse(JSON.stringify(v3())) as Record<string, unknown>;
      for (const k of ['targetCorrectedLedgerRowCount', 'targetCorrectedLedgerSha256', 'correctedReplays',
        'predictedPostReplayImporterRowCount', 'predictedPostReplayImporterSha256',
        'predictedPostReplayResolvedRowCount', 'predictedPostReplayIdentitySha256']) delete v2Shaped[k];
      v2Shaped.version = 2;
      expect(() => parseAflApiSupersedeFile(JSON.stringify(v2Shaped))).toThrow(AflApiPromotionFileRefused);
      expect(() => parseAflApiSupersedeFile(JSON.stringify(v2Shaped))).toThrow(/stale supersede file: version 2/);
      const v1 = { issue: 'AFLDB-ISSUE-237', format: 'afldb.afl_api_supersede_expected', version: 1, expectedSupersedes: [] };
      expect(() => parseAflApiSupersedeFile(JSON.stringify(v1))).toThrow(/stale supersede file: version 1/);
      // a v3-keyed file claiming version 2 is stale too
      const claimsV2 = JSON.parse(JSON.stringify(v3())) as Record<string, unknown>;
      claimsV2.version = 2;
      expect(() => parseAflApiSupersedeFile(JSON.stringify(claimsV2))).toThrow(/stale supersede file/);
    });

    it('refuses unsorted or duplicate correctedReplays, class/action mismatches and a class-2 entry that moves rows', () => {
      refusedForged((o) => { o.correctedReplays.reverse(); }, /sorted by externalId/);
      refusedForged((o) => { o.correctedReplays[1] = JSON.parse(JSON.stringify(o.correctedReplays[0])); }, /sorted by externalId and free of duplicates/);
      refusedForged((o) => { o.correctedReplays[0].predictedIdentityAction = 'insert'; }, /candidateClass 1 requires predictedIdentityAction update_in_place/);
      refusedForged((o) => { o.correctedReplays[2].predictedIdentityAction = 'upgrade_in_place'; }, /candidateClass 3 requires predictedIdentityAction insert/);
      refusedForged((o) => { o.correctedReplays[0].candidateClass = 4; }, /candidateClass must be 1, 2 or 3/);
      refusedForged((o) => { o.correctedReplays[0].predictedIdentityAction = 'delete'; }, /predictedIdentityAction must be/);
      refusedForged((o) => { o.correctedReplays[1].predictedMutations.moved.player_match_stats = 1; }, /class 2 .* zero moved and zero deleted/);
      refusedForged((o) => { o.correctedReplays[1].predictedMutations.deleted.brownlow_round_votes = 1; }, /class 2 .* zero moved and zero deleted/);
    });

    it('refuses malformed scalars, an overlap with E_promotion, and every count inconsistency', () => {
      refusedForged((o) => { o.correctedReplays[0].plannerVersion = 0; }, /plannerVersion must be a positive integer/);
      refusedForged((o) => { o.correctedReplays[0].adjudicationId = 1.5; }, /adjudicationId must be a positive integer/);
      refusedForged((o) => { o.correctedReplays[0].predictedMutations.moved.player_match_stats = -1; }, /non-negative integer/);
      refusedForged((o) => { o.correctedReplays[0].predictedClosureFingerprint = 'F'.repeat(64); }, /64 lowercase hex/);
      refusedForged((o) => { o.correctedReplays[0].externalId = 'not-a-provider'; }, /provider id/);
      refusedForged((o) => { o.correctedReplays[0].playerIdentity = ''; }, /playerIdentity must be a non-empty string/);
      refusedForged((o) => { o.expectedSupersedes = ['CD_I1']; }, /also in expectedSupersedes/);
      refusedForged((o) => { o.predictedPostReplayResolvedRowCount = 2; }, /predictedPostReplayResolvedRowCount 2 must equal the correctedReplays length 3/);
      refusedForged((o) => { o.predictedPostReplayImporterRowCount = 2; }, /predictedPostReplayImporterRowCount 2 must equal candidateImporterRowCount 3 minus the 2 class 1\/2/);
      refusedForged((o) => { o.targetCorrectedLedgerRowCount = 2; }, /targetCorrectedLedgerRowCount 2 is below the 3/);
      // the builder round-trips through the same parser, so it cannot emit an overlapping set
      expect(() => v3({ expectedSupersedes: ['CD_I1'] })).toThrow(AflApiPromotionFileRefused);
      expect(() => v3({ expectedSupersedes: ['CD_I1'] })).toThrow(/disjoint from E_promotion/);
      expect(() => v3({}, [entry('CD_I1', 1), entry('CD_I1', 1)])).toThrow(/free of duplicates|appears twice/);
    });

    it('zero-corrected: the artefact is still written (v4), correctedReplays is empty and predicted == pre-replay', () => {
      const file = v3({ targetCorrectedLedgerRowCount: 0, targetCorrectedLedgerSha256: aflApiCorrectedLedgerStateSha256([]).sha256 }, []);
      expect(file.version).toBe(4);
      expect(file.correctedReplays).toEqual([]);
      expect(file.predictedPostReplayResolvedRowCount).toBe(0);
      expect(file.predictedPostReplayImporterRowCount).toBe(file.candidateImporterRowCount);
      expect(file.predictedPostReplayImporterSha256).toBe(file.candidateImporterSha256);
      expect(file.predictedPostReplayIdentitySha256).toBe(aflApiIdentityStateSha256(identityRows));
      expect(parseAflApiSupersedeFile(JSON.stringify(file))).toEqual(file);
      // a predicted importer digest that differs from the pre-replay one, with no class 1/2 replay, refuses
      const text = JSON.stringify(file);
      const o = JSON.parse(text) as Record<string, unknown>;
      o.predictedPostReplayImporterSha256 = hex('7');
      const { payloadSha256: _dropped, ...rest } = o;
      o.payloadSha256 = createHash('sha256').update(canonicalJson(rest as never), 'utf8').digest('hex');
      expect(() => parseAflApiSupersedeFile(JSON.stringify(o))).toThrow(/must equal the pre-replay candidateImporterSha256/);
      // a class-3-only artefact also leaves the importer set (and digest) untouched
      const only3 = v3({}, [entry('CD_I3', 3)]);
      expect(only3.predictedPostReplayImporterRowCount).toBe(3);
      expect(only3.predictedPostReplayImporterSha256).toBe(only3.candidateImporterSha256);
    });

    it('predictAflApiPostReplayImporterState removes exactly the class 1/2 providers, with the shared importer digest', () => {
      const post = predictAflApiPostReplayImporterState(importerRows, cReplays);
      expect(post.rowCount).toBe(1);
      expect(post.sha256).toBe(aflApiImporterStateSha256([importerRows[2]]));
      expect(predictAflApiPostReplayImporterState(importerRows, [])).toEqual({
        rowCount: 3, sha256: aflApiImporterStateSha256(importerRows),
      });
      // contradictions refuse: class 1/2 without a row, class 3 with one, duplicates
      expect(() => predictAflApiPostReplayImporterState(importerRows, [entry('CD_I9', 1)])).toThrow(/has no pre-replay importer row/);
      expect(() => predictAflApiPostReplayImporterState(importerRows, [entry('CD_I1', 3)])).toThrow(/unexpectedly has/);
      expect(() => predictAflApiPostReplayImporterState(importerRows, [entry('CD_I3', 3), entry('CD_I3', 3)])).toThrow(/appears twice/);
    });

    it('aflApiIdentityStateSha256 is order-independent, refuses a repeated id, and a class-3 insert moves it but not the importer digest', () => {
      expect(aflApiIdentityStateSha256([...identityRows].reverse())).toBe(aflApiIdentityStateSha256(identityRows));
      expect(() => aflApiIdentityStateSha256([identityRows[0], identityRows[0]])).toThrow(/appears twice/);
      expect(aflApiIdentityStateSha256([{ ...identityRows[0], playerIdentity: 'players/Z/Z.html' }, ...identityRows.slice(1)]))
        .not.toBe(aflApiIdentityStateSha256(identityRows));

      const insert = [entry('CD_I3', 3)];
      const importerPost = predictAflApiPostReplayImporterState(importerRows, insert);
      expect(importerPost).toEqual({ rowCount: 3, sha256: aflApiImporterStateSha256(importerRows) });
      const identityPost = predictAflApiPostReplayIdentityState(identityRows, insert);
      expect(identityPost.rowCount).toBe(4);
      expect(identityPost.sha256).not.toBe(aflApiIdentityStateSha256(identityRows));
      expect(identityPost.sha256).toBe(aflApiIdentityStateSha256([...identityRows, {
        externalId: 'CD_I3', status: 'resolved', matchMethod: AFL_API_ADMIN_MATCH_METHOD, playerIdentity: 'players/N/New.html',
      }]));

      // class 1/2: the row becomes resolved / afl_api_admin_adjudication at the entry's identity, count unchanged
      const upgraded = predictAflApiPostReplayIdentityState(identityRows, [entry('CD_I1', 1), entry('CD_I2', 2)]);
      expect(upgraded.rowCount).toBe(3);
      expect(upgraded.sha256).toBe(aflApiIdentityStateSha256([
        { externalId: 'CD_I1', status: 'resolved', matchMethod: AFL_API_ADMIN_MATCH_METHOD, playerIdentity: 'players/N/New.html' },
        { externalId: 'CD_I2', status: 'resolved', matchMethod: AFL_API_ADMIN_MATCH_METHOD, playerIdentity: 'players/N/New.html' },
        identityRows[2],
      ]));
      expect(predictAflApiPostReplayIdentityState(identityRows, []).sha256).toBe(aflApiIdentityStateSha256(identityRows));
      expect(() => predictAflApiPostReplayIdentityState(identityRows, [entry('CD_I9', 2)])).toThrow(/has no pre-replay identity row/);
      expect(() => predictAflApiPostReplayIdentityState(identityRows, [entry('CD_I1', 3)])).toThrow(/unexpectedly has/);
    });
  });

  // Post-swap D15 fake-tx fixtures, shared by the F-L4-4 test and the ISSUE-238 D15 v3 tests below.
    type ReplayState = { database: string; afl: AflApiCensusRow[]; ids: FakeIdentity[]; ledger: AflApiAdjudicationLedgerRow[]; writes: string[] };
    const replayTx = (state: ReplayState) => Object.assign(async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const text = strings.join('$');
      if (/^\s*(UPDATE|INSERT INTO) external_identities/.test(text)) { state.writes.push(text.trim().split(/\s+/)[0]); return []; }
      if (text.includes('current_database()')) return [{ currentDatabase: state.database }];
      if (text.includes("FROM sources WHERE key = 'afl_api'")) return [{ id: 1 }];
      if (text.includes('FROM afl_api_identity_adjudications')) {
        return state.ledger.map((r) => ({ ...r, id: String(r.id), supersedesId: r.supersedesId === null ? null : String(r.supersedesId) }));
      }
      if (text.includes('ei.player_id = ANY')) {
        const wanted = (values[0] as number[]).map(Number);
        return state.ids.filter((i) => wanted.includes(i.playerId));
      }
      if (text.includes('ei.external_id = ')) {
        return [...new Set(state.ids.filter((i) => i.externalId === values[0]).map((i) => i.playerId))].map((playerId) => ({ playerId }));
      }
      if (text.includes('FROM external_identities WHERE source_id =')) return state.afl.map((r) => ({ ...r }));
      throw new Error(`fake tx: unexpected SQL ${text}`);
    }, { array: (v: unknown[]) => v }) as unknown as TransactionSql;
    // the promoted database = the accepted candidate, renamed, overrides replayed
    const promoted = (over: Partial<ReplayState> = {}): ReplayState => {
      const c = candidateAfterReinstate();
      return { database: 'afldb_dev', afl: c.afl, ids: c.ids, ledger: c.ledger, writes: [], ...over };
    };
  it('AFLDB-ISSUE-238 v4 — post-swap D15 materialises EXACTLY the declared pending set: a declaration D15 cannot satisfy aborts before any write', async () => {
    const { overlap } = await restored(candidateAtRestored(), devTarget());
    const good = parseAflApiSupersedeFile(JSON.stringify(aflApiSupersedeFileFor(overlap, { environment: 'dev', ...NAMES })));
    expect(good.pendingD15Providers).toMatchObject([{ externalId: 'CD_I1', d15Action: 'supersede' }]);
    const expected: { environment: 'prod' | 'dev'; targetDatabase: string } = { environment: 'dev', targetDatabase: 'afldb_dev' };
    const build = (pending: AflApiPendingD15Entry[]) => JSON.stringify(buildAflApiSupersedeFile({ ...good, pendingD15Providers: pending }));

    // the exact declaration replays (and is what the writer derived)
    const ok = promoted();
    await replayAflApiAdjudicationsFromSupersedeFile(replayTx(ok), build([...good.pendingD15Providers]), expected);
    expect(ok.writes).toEqual(['UPDATE']);

    // 17: an extra declared provider D15 will not write (omitted by the plan) -> abort, nothing written
    const extra: AflApiPendingD15Entry = { externalId: 'CD_I9', adjudicationId: 8, playerIdentity: good.pendingD15Providers[0].playerIdentity, d15Action: 'insert' };
    const omitted = promoted();
    await expect(replayAflApiAdjudicationsFromSupersedeFile(replayTx(omitted), build([...good.pendingD15Providers, extra]), expected))
      .rejects.toThrow(/pending insert for CD_I9 is neither planned nor already materialised/);
    expect(omitted.writes).toEqual([]);

  });

  it('F-L4-4 — post-swap D15 replay: supersedes exactly the bound set, and refuses every unbound file before any write', async () => {
    const { overlap } = await restored(candidateAtRestored(), devTarget());
    const text = JSON.stringify(aflApiSupersedeFileFor(overlap, { environment: 'dev', ...NAMES }));
    const expected: { environment: 'prod' | 'dev'; targetDatabase: string } = { environment: 'dev', targetDatabase: 'afldb_dev' };

    const good = promoted();
    const counts = await replayAflApiAdjudicationsFromSupersedeFile(replayTx(good), text, expected);
    expect(counts.supersedes).toEqual([{ externalId: 'CD_I1', playerId: 10 }]);
    expect(good.writes).toEqual(['UPDATE']);
    // AFLDB-ISSUE-238: a zero-corrected v3 file replays with exactly the ISSUE-237 result shape
    expect(JSON.parse(text)).toMatchObject({ version: 4, correctedReplays: [] });
    expect(counts).toEqual({ inserted: 0, noops: 0, stops: [], supersedes: [{ externalId: 'CD_I1', playerId: 10 }] });

    const refusals: [string, ReplayState, string, typeof expected][] = [
      ['stale: DEV adjudicated after --phase restored', promoted({ ledger: [linked(7, 'CD_I1', 10, A), linked(8, 'CD_I9', 12, C)] }), text, expected],
      ['candidate-mismatched importer state', promoted({ afl: [importer('CD_I1', 10)] }), text, expected],
      ['foreign environment', promoted(), text, { environment: 'prod', targetDatabase: 'afldb_dev' }],
      ['connected to the wrong database', promoted({ database: 'afldb_dev_pre_rebuild_20260925-120000' }), text, expected],
      ['tampered', promoted(), text.replace('"CD_I1"]', '"CD_I1","CD_I2"]'), expected],
      ['unbound v1', promoted(), JSON.stringify({ issue: 'AFLDB-ISSUE-125', format: 'afldb.afl_api_supersede_expected', version: 1, expectedSupersedes: ['CD_I1'] }), expected],
    ];
    for (const [name, state, fileText, exp] of refusals) {
      await expect(replayAflApiAdjudicationsFromSupersedeFile(replayTx(state), fileText, exp), name).rejects.toThrow(AflApiReplayAbort);
      expect(state.writes, name).toEqual([]);
    }
  });

  describe('AFLDB-ISSUE-238 D15 v3 — the post-swap replay binds the predicted post-replay state (DB-free)', () => {
    const expected: { environment: 'prod' | 'dev'; targetDatabase: string } = { environment: 'dev', targetDatabase: 'afldb_dev' };
    const HEX_E = 'e'.repeat(64);
    /** The candidate's importer rows at --phase restored (matches candidateAtRestored()). */
    const preRows: AflApiIdentityStateRow[] = [
      { externalId: 'CD_I1', status: 'unique', matchMethod: 'afl_api_stat_vector_season', playerIdentity: A },
      { externalId: 'CD_I2', status: 'unique', matchMethod: 'afl_api_stat_vector_bootstrap', playerIdentity: B },
    ];
    const correctedRow = (
      id: number, externalId: string, playerId: number, playerIdentity: string, previous: string,
    ): AflApiAdjudicationLedgerRow => ({
      id, externalId, action: 'corrected', playerId, playerIdentity, supersedesId: null,
      previousPlayerIdentity: previous, evidenceSha256: HEX_E,
    });
    const replayEntry = (
      externalId: string, candidateClass: 2 | 3, playerIdentity: string, previousPlayerIdentity: string,
    ): AflApiCorrectedReplayEntry => ({
      externalId, adjudicationId: 8, adjudicationEvidenceSha256: HEX_E, previousPlayerIdentity, playerIdentity,
      candidateClass, predictedIdentityAction: candidateClass === 2 ? 'upgrade_in_place' : 'insert',
      plannerVersion: 2, predictedClosureFingerprint: 'f'.repeat(64),
      predictedMutations: {
        moved: { player_match_stats: 0, brownlow_round_votes: 0 },
        deleted: { player_match_stats: 0, brownlow_round_votes: 0 },
      },
    });
    /** A v3 file bound to `ledger` and predicting exactly `replays` over the candidate's preRows. */
    const fileFor = (
      ledger: AflApiAdjudicationLedgerRow[], replays: AflApiCorrectedReplayEntry[],
      extraIdentityRows: AflApiIdentityStateRow[] = [],
    ): string => {
      const post = predictAflApiPostReplayImporterState(preRows, replays);
      const corrected = aflApiCorrectedLedgerStateSha256(ledger);
      return JSON.stringify(buildAflApiSupersedeFile({
        environment: 'dev', candidateDatabase: CAND, targetDatabase: 'afldb_dev',
        candidateImporterRowCount: preRows.length, candidateImporterSha256: aflApiImporterStateSha256(preRows),
        targetLedgerRowCount: ledger.length, targetLedgerSha256: aflApiLedgerStateSha256(ledger),
        expectedSupersedes: ['CD_I1'],
        pendingD15Providers: deriveAflApiPendingD15({
          ledgerRows: ledger, ePromotion: new Set(['CD_I1']), cPromotion: new Set(replays.map((r) => r.externalId)),
          candidateExternalIds: new Set(preRows.map((r) => r.externalId)),
        }),
        targetCorrectedLedgerRowCount: Math.max(corrected.rowCount, replays.length),
        targetCorrectedLedgerSha256: corrected.sha256,
        correctedReplays: replays,
        predictedPostReplayImporterRowCount: post.rowCount, predictedPostReplayImporterSha256: post.sha256,
        predictedPostReplayIdentitySha256: predictAflApiPostReplayIdentityState([...preRows, ...extraIdentityRows], replays).sha256,
      }));
    };
    const imp1 = () => importer('CD_I1', 10);
    const imp2 = () => importer('CD_I2', 11, 'afl_api_stat_vector_bootstrap');

    it('a corrected provider that is ALREADY_SATISFIED and equals C_promotion passes: E_promotion superseded, no ledger or corrected-identity write', async () => {
      // class 3: the promoted database holds the resolved CD_I3 row the ISSUE-238 replay inserted
      const ledger3 = [linked(7, 'CD_I1', 10, A), correctedRow(8, 'CD_I3', 12, C, D)];
      const s3 = promoted({ afl: [imp1(), imp2(), human('CD_I3', 12)], ledger: ledger3 });
      const c3 = await replayAflApiAdjudicationsFromSupersedeFile(
        replayTx(s3), fileFor(ledger3, [replayEntry('CD_I3', 3, C, D)]), expected);
      expect(c3).toEqual({
        inserted: 0, noops: 1, alreadySatisfied: 1, stops: [], supersedes: [{ externalId: 'CD_I1', playerId: 10 }],
      });
      expect(s3.writes).toEqual(['UPDATE']); // the E_promotion UPDATE only

      // class 2: CD_I2 left the importer set by becoming resolved at P'
      const ledger2 = [linked(7, 'CD_I1', 10, A), correctedRow(8, 'CD_I2', 12, C, B)];
      const s2 = promoted({ afl: [imp1(), human('CD_I2', 12)], ledger: ledger2 });
      const c2 = await replayAflApiAdjudicationsFromSupersedeFile(
        replayTx(s2), fileFor(ledger2, [replayEntry('CD_I2', 2, C, B)]), expected);
      expect(c2.alreadySatisfied).toBe(1);
      expect(c2.inserted).toBe(0);
      expect(s2.writes).toEqual(['UPDATE']);
    });

    it('binds the PREDICTED post-replay importer state: a state equal to the pre-replay candidate but not the prediction refuses', async () => {
      const ledger = [linked(7, 'CD_I1', 10, A), correctedRow(8, 'CD_I2', 12, C, B)];
      // the replay never ran: CD_I2 is still the candidate's importer row
      const state = promoted({ afl: [imp1(), imp2()], ledger });
      await expect(replayAflApiAdjudicationsFromSupersedeFile(
        replayTx(state), fileFor(ledger, [replayEntry('CD_I2', 2, C, B)]), expected,
      )).rejects.toThrow(/post_replay_importer_state_mismatch/);
      expect(state.writes).toEqual([]);
    });

    it('binds the whole identity state before any write: a digest mismatch refuses, importer digest untouched', async () => {
      const { overlap } = await restored(candidateAtRestored(), devTarget());
      const zero = JSON.stringify(aflApiSupersedeFileFor(overlap, { environment: 'dev', ...NAMES }));
      // an extra resolved row leaves the importer subset (and the ledger) unchanged
      const extraHuman = promoted({ afl: [imp1(), imp2(), human('CD_I9', 13)] });
      const run = replayAflApiAdjudicationsFromSupersedeFile(replayTx(extraHuman), zero, expected);
      await expect(run).rejects.toThrow(AflApiReplayAbort);
      await expect(run).rejects.toThrow(/post_replay_identity_state_mismatch/);
      await expect(run).rejects.not.toThrow(/post_replay_importer_state_mismatch/);
      expect(extraHuman.writes).toEqual([]);
      // ...and a corrected provider whose resolved row is missing is the same refusal
      const ledger = [linked(7, 'CD_I1', 10, A), correctedRow(8, 'CD_I3', 12, C, D)];
      const missingRow = promoted({ afl: [imp1(), imp2()], ledger });
      await expect(replayAflApiAdjudicationsFromSupersedeFile(
        replayTx(missingRow), fileFor(ledger, [replayEntry('CD_I3', 3, C, D)]), expected,
      )).rejects.toThrow(/post_replay_identity_state_mismatch/);
      expect(missingRow.writes).toEqual([]);
    });

    it('a C_promotion provider the replay does not report ALREADY_SATISFIED refuses before any write', async () => {
      // the ledger holds NO correction for CD_I3, although the file predicts one (state and digests all agree)
      const ledger = [linked(7, 'CD_I1', 10, A)];
      const state = promoted({ afl: [imp1(), imp2(), human('CD_I3', 12)], ledger });
      await expect(replayAflApiAdjudicationsFromSupersedeFile(
        replayTx(state), fileFor(ledger, [replayEntry('CD_I3', 3, C, D)]), expected,
      )).rejects.toThrow(/ALREADY_SATISFIED set did not equal C_promotion exactly.*missing: CD_I3/);
      expect(state.writes).toEqual([]);
    });

    it('a corrected ledger provider that is not in C_promotion refuses before any write', async () => {
      const X = path('X');
      const ledger = [linked(7, 'CD_I1', 10, A), correctedRow(8, 'CD_I3', 12, C, D), correctedRow(9, 'CD_I4', 13, D, X)];
      // CD_I4 already holds a resolved row before the replay (so the identity digest can bind it) but is not in C_promotion
      const cd4: AflApiIdentityStateRow = {
        externalId: 'CD_I4', status: 'resolved', matchMethod: AFL_API_ADMIN_MATCH_METHOD, playerIdentity: D,
      };
      const state = promoted({ afl: [imp1(), imp2(), human('CD_I3', 12), human('CD_I4', 13)], ledger });
      await expect(replayAflApiAdjudicationsFromSupersedeFile(
        replayTx(state), fileFor(ledger, [replayEntry('CD_I3', 3, C, D)], [cd4]), expected,
      )).rejects.toThrow(/ALREADY_SATISFIED set did not equal C_promotion exactly.*extra: CD_I4/);
      expect(state.writes).toEqual([]);
    });

    it('refuses a stale v2 file by name before any read of the database state', async () => {
      const v3 = JSON.parse(fileFor([linked(7, 'CD_I1', 10, A)], [])) as Record<string, unknown>;
      for (const k of ['targetCorrectedLedgerRowCount', 'targetCorrectedLedgerSha256', 'correctedReplays',
        'predictedPostReplayImporterRowCount', 'predictedPostReplayImporterSha256',
        'predictedPostReplayResolvedRowCount', 'predictedPostReplayIdentitySha256']) delete v3[k];
      v3.version = 2;
      const state = promoted();
      await expect(replayAflApiAdjudicationsFromSupersedeFile(replayTx(state), JSON.stringify(v3), expected))
        .rejects.toThrow(/stale supersede file: version 2/);
      expect(state.writes).toEqual([]);
    });
  });

  // --- AFLDB-ISSUE-238 Slice 6 (M3b part 2): CPC at --phase restored, CRV at --phase candidate -----

  describe('AFLDB-ISSUE-238 §9.1 CPC (--phase restored) and §7.5 CRV (--phase candidate) — predict and verify (DB-free)', () => {
    const HEX_E = 'e'.repeat(64);
    const HEX_F = 'f'.repeat(64);
    const correctedLedgerRow = (
      id: number, externalId: string, playerId: number, playerIdentity: string, previous: string,
    ): AflApiAdjudicationLedgerRow => ({
      id, externalId, action: 'corrected', playerId, playerIdentity, supersedesId: null,
      previousPlayerIdentity: previous, evidenceSha256: HEX_E,
    });
    /** CD_I1 stays an ordinary human link; CD_I2 (an importer row at B on the candidate) was corrected to C. */
    const targetLedger = [linked(7, 'CD_I1', 900, A), correctedLedgerRow(8, 'CD_I2', 902, C, B)];
    const correctedTarget = (over: Partial<FakeDb> = {}) => devTarget({
      afl: [human('CD_I1', 900), human('CD_I2', 902)], ledger: targetLedger, ...over,
    });
    const MUTATIONS = {
      moved: { player_match_stats: 3, brownlow_round_votes: 0 }, deleted: { player_match_stats: 0, brownlow_round_votes: 1 },
    };
    const pass = (externalId = 'CD_I2', over: Record<string, unknown> = {}): CpcResult => ({
      outcome: 'PASS', externalId, adjudicationId: 8, candidateClass: 1, predictedIdentityAction: 'update_in_place',
      providerRowId: 1, plannerVersion: 2, predictedClosureFingerprint: HEX_F, predictedMutations: MUTATIONS, ...over,
    }) as CpcResult;
    const collision = (externalId = 'CD_I2'): CpcResult => ({
      outcome: 'FAIL', externalId, adjudicationId: 8, candidateClass: 5, code: 'COLLISION', detail: 'CD_I9 already holds the corrected player',
    });
    const entries = netCorrectedCorrectionEntries(targetLedger);
    const restoredWithCpc = async (candidate: FakeDb, target: FakeDb, cpc: ReadonlySet<string>) => {
      const report = new Report();
      const overlap = await gateAflApiOverlap(
        { candidate: fakeQ(candidate), target: fakeQ(target) }, NAMES, 'dev', undefined, report, cpc);
      return { report, overlap };
    };
    /** The whole restored run for a corrected target: G2 with CPC's PASS set, then CPC's own gate. */
    const correctedRestored = async (results: CpcResult[] = [pass()]) => {
      const { report, overlap } = await restoredWithCpc(candidateAtRestored(), correctedTarget(), cpcPassSet(results));
      const inputs = gateAflApiCorrectedPredict({
        entries, results, ePromotion: overlap.ePromotion, targetLedgerRows: targetLedger, graded: overlap.ledgerState,
      }, report);
      return { report, overlap, inputs };
    };
    const restoredOpts = (out: string) => parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', CAND,
      '--old-database', 'afldb_dev', '--afl-api-supersede-out', out]);
    const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');

    it('zero-corrected: no CPC input, and the restored artefact and the candidate outcome are unchanged (no extra read)', async () => {
      const { report, overlap } = await restored(candidateAtRestored(), devTarget());
      const explicit = await restoredWithCpc(candidateAtRestored(), devTarget(), new Set());
      expect(explicit.report.results).toEqual(report.results);
      expect(netCorrectedCorrectionEntries([linked(7, 'CD_I1', 900, A)])).toEqual([]);
      expect(cpcPassSet([])).toEqual(new Set());

      const file = aflApiSupersedeFileFor(overlap, { environment: 'dev', ...NAMES });
      expect(aflApiSupersedeFileFor(overlap, { environment: 'dev', ...NAMES }, {})).toEqual(file);
      expect(file.correctedReplays).toEqual([]);
      expect(file.predictedPostReplayImporterSha256).toBe(file.candidateImporterSha256);
      // the identity digest is the whole-census rule; on an anomaly-free candidate it IS the importer rows' digest
      expect(file.predictedPostReplayIdentitySha256).toBe(aflApiIdentityStateSha256([
        { externalId: 'CD_I1', status: 'unique', matchMethod: 'afl_api_stat_vector_season', playerIdentity: A },
        { externalId: 'CD_I2', status: 'unique', matchMethod: 'afl_api_stat_vector_bootstrap', playerIdentity: B },
      ]));
      const out = join(dir, 'e-zero.json');
      publishRestoredAflApiFiles(restoredOpts(out), overlap, report, undefined);
      expect(readFileSync(out, 'utf8')).toBe(`${JSON.stringify(file, null, 2)}\n`);
      expect(report.results.find((r) => r.gate.includes('E_promotion file written'))!.lines.join('\n')).not.toContain('correctedReplays');

      // the candidate phase: the old outcome, with no C_promotion line and no extra forward-identity read
      const db = candidateAfterReinstate();
      const candidateReport = new Report();
      await gateAflApiCandidateAfterReinstate(fakeQ(db), file, { environment: 'dev', ...NAMES }, candidateReport);
      expect(candidateReport.results).toHaveLength(1);
      expect(candidateReport.results[0].verdict).toBe('PASS');
      expect(candidateReport.results[0].lines.join('\n')).not.toContain('C_promotion');
      expect(db.log.filter((t) => t.includes('ei.player_id = ANY'))).toHaveLength(1);
    });

    it('G2 at restored: a net-corrected entry in CPC\'s PASS set is CORRECTED_CPC_REPLAY (non-refusing, never E_promotion); otherwise it refuses', async () => {
      const inSet = await restoredWithCpc(candidateAtRestored(), correctedTarget(), new Set(['CD_I2']));
      expect(verdictOf(inSet.report, 'G2')).toBe('PASS');
      expect(inSet.report.results.find((r) => r.gate.includes('G2'))!.lines.join('\n')).toContain('CD_I2: CORRECTED_CPC_REPLAY');
      expect([...inSet.overlap.ePromotion]).toEqual(['CD_I1']);
      expect(cpcPassSet([pass(), collision('CD_I3')])).toEqual(new Set(['CD_I2']));
      for (const cpc of [new Set<string>(), new Set(['CD_I9'])]) {
        const refused = await restoredWithCpc(candidateAtRestored(), correctedTarget(), cpc);
        expect(verdictOf(refused.report, 'G2')).toBe('FAIL');
        expect(refused.report.results.find((r) => r.gate.includes('G2'))!.lines.join('\n')).toContain('CD_I2: CORRECTED_NOT_CPC_CLASSIFIED');
      }
    });

    it('assembleCorrectedPromotion builds correctedReplays from the ledger authority and CPC PASS; a FAIL, overlap, gap or foreign result is a problem', () => {
      expect(assembleCorrectedPromotion(entries, [pass()], new Set(['CD_I1']))).toEqual({
        ok: true,
        replays: [{
          externalId: 'CD_I2', adjudicationId: 8, adjudicationEvidenceSha256: HEX_E, previousPlayerIdentity: B, playerIdentity: C,
          candidateClass: 1, predictedIdentityAction: 'update_in_place', plannerVersion: 2, predictedClosureFingerprint: HEX_F,
          predictedMutations: MUTATIONS,
        }],
      });
      const problemsOf = (r: ReturnType<typeof assembleCorrectedPromotion>) => (r.ok ? [] : r.problems).join('\n');
      expect(problemsOf(assembleCorrectedPromotion(entries, [collision()], new Set()))).toContain('CD_I2: CPC FAIL COLLISION (class 5): CD_I9');
      expect(problemsOf(assembleCorrectedPromotion(entries, [pass()], new Set(['CD_I2'])))).toContain('CD_I2: in both C_promotion and E_promotion');
      expect(problemsOf(assembleCorrectedPromotion(entries, [], new Set()))).toContain('CD_I2: no CPC result for a net-corrected provider');
      expect(problemsOf(assembleCorrectedPromotion(entries, [pass(), pass('CD_I9')], new Set())))
        .toContain('CD_I9: CPC result for a provider that is not net-corrected');
      expect(problemsOf(assembleCorrectedPromotion(entries, [pass('CD_I2', { adjudicationId: 99 })], new Set())))
        .toContain('CPC result names ledger row 99');
      // CPC's class-5 input: every NET linked/corrected provider, and never a revoked one
      const ledger = [...targetLedger, linked(9, 'CD_I3', 900, D), { ...linked(10, 'CD_I3', 900, D), action: 'revoked' as const, supersedesId: 9 }];
      expect([...targetHumanProvidersOf(ledger)]).toEqual([['CD_I1', A], ['CD_I2', C]]);
    });

    it('a CPC FAIL, C_promotion overlapping E_promotion, or a ledger that moved between reads FAILS --phase restored and NO artefact is written', async () => {
      const cases: [string, CpcResult[], (o: AflApiOverlapResult) => Parameters<typeof gateAflApiCorrectedPredict>[0], string][] = [
        ['a CPC FAIL', [collision()], (o) => ({
          entries, results: [collision()], ePromotion: o.ePromotion, targetLedgerRows: targetLedger, graded: o.ledgerState,
        }), 'STOP CD_I2: CPC FAIL COLLISION (class 5)'],
        ['C ∩ E ≠ ∅', [pass()], (o) => ({
          entries, results: [pass()], ePromotion: new Set(['CD_I2']), targetLedgerRows: targetLedger, graded: o.ledgerState,
        }), 'CD_I2: in both C_promotion and E_promotion'],
        ['a ledger that moved between the reads', [pass()], (o) => ({
          entries, results: [pass()], ePromotion: o.ePromotion, targetLedgerRows: targetLedger,
          graded: { rowCount: o.ledgerState.rowCount, sha256: 'a'.repeat(64) },
        }), 'differs from the ledger G2 graded'],
      ];
      for (const [name, cpcResults, build, expected] of cases) {
        // G2 sees CD_I2 in its set, so CPC's own gate is the ONLY failed gate
        const { report, overlap } = await restoredWithCpc(candidateAtRestored(), correctedTarget(), new Set(['CD_I2']));
        const inputs = gateAflApiCorrectedPredict(build(overlap), report);
        expect(inputs, name).toBeUndefined();
        const gate = report.results.find((r) => r.gate.includes('CPC'))!;
        expect(gate.verdict, name).toBe('FAIL');
        expect(gate.lines.join('\n'), name).toContain(expected);
        expect(report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate), name).toEqual([gate.gate]);
        expect(cpcResults.length, name).toBeGreaterThan(0);
        publishRestoredAflApiFiles(restoredOpts(join(dir, `e-${Math.random()}.json`)), overlap, report, inputs);
        expect(readdirSync(dir).filter((f) => f.startsWith('e-')), name).toEqual([]);
        expect(verdictOf(report, 'E_promotion file NOT written'), name).toBe('INFO');
      }
    });

    it('a CPC PASS writes a v3 artefact carrying CPC\'s correctedReplays, the corrected-ledger digest and the post-replay predictions', async () => {
      const { report, overlap, inputs } = await correctedRestored();
      expect(report.failed).toBe(false);
      expect(verdictOf(report, 'CPC pre-classification')).toBe('PASS');
      const out = join(dir, 'e-corrected.json');
      publishRestoredAflApiFiles(restoredOpts(out), overlap, report, inputs);
      const file = parseAflApiSupersedeFile(readFileSync(out, 'utf8'));
      expect(file.expectedSupersedes).toEqual(['CD_I1']);
      expect(file.correctedReplays).toHaveLength(1);
      expect(file.correctedReplays[0]).toMatchObject({
        externalId: 'CD_I2', adjudicationId: 8, adjudicationEvidenceSha256: HEX_E, previousPlayerIdentity: B, playerIdentity: C,
        candidateClass: 1, predictedIdentityAction: 'update_in_place', plannerVersion: 2, predictedClosureFingerprint: HEX_F,
        predictedMutations: MUTATIONS,
      });
      expect(file).toMatchObject({
        targetCorrectedLedgerRowCount: 1, targetCorrectedLedgerSha256: aflApiCorrectedLedgerStateSha256(targetLedger).sha256,
        candidateImporterRowCount: 2, predictedPostReplayImporterRowCount: 1, predictedPostReplayResolvedRowCount: 1,
      });
      expect(file.predictedPostReplayImporterSha256).toBe(aflApiImporterStateSha256([
        { externalId: 'CD_I1', status: 'unique', matchMethod: 'afl_api_stat_vector_season', playerIdentity: A },
      ]));
      expect(file.predictedPostReplayIdentitySha256).toBe(aflApiIdentityStateSha256([
        { externalId: 'CD_I1', status: 'unique', matchMethod: 'afl_api_stat_vector_season', playerIdentity: A },
        { externalId: 'CD_I2', status: 'resolved', matchMethod: AFL_API_ADMIN_MATCH_METHOD, playerIdentity: C },
      ]));
      expect(report.results.find((r) => r.gate.includes('E_promotion file written'))!.lines.join('\n'))
        .toContain('correctedReplays (C_promotion): {CD_I2}');
    });

    it('CRV at --phase candidate: the replayed candidate passes; resolved-set, importer, identity and exact-set drift each refuse', async () => {
      const { overlap, inputs } = await correctedRestored();
      const bound = aflApiSupersedeFileFor(overlap, { environment: 'dev', ...NAMES }, inputs!);
      const ledgerAfter = [linked(7, 'CD_I1', 10, A), correctedLedgerRow(8, 'CD_I2', 12, C, B)];
      /** The candidate AFTER REPLAY: CD_I2 left the importer set by becoming resolved at C's player (12). */
      const replayed = (over: Partial<FakeDb> = {}) => candidateAtRestored({
        afl: [importer('CD_I1', 10), human('CD_I2', 12)], ledger: ledgerAfter, ...over,
      });
      const run = async (db: FakeDb, file: AflApiSupersedeFile = bound) => {
        const report = new Report();
        await gateAflApiCandidateAfterReinstate(fakeQ(db), file, { environment: 'dev', ...NAMES }, report);
        expect(report.results).toHaveLength(1);
        return { verdict: report.results[0].verdict, text: report.results[0].lines.join('\n'), db };
      };

      const ok = await run(replayed());
      expect(ok.verdict).toBe('PASS');
      expect(ok.text).toContain('C_promotion (replayed, must be the resolved set) = {CD_I2}');
      expect(ok.text).toContain('CD_I2: CORRECTED_CPC_REPLAY');
      expect(ok.db.log.filter((t) => t.includes('ei.player_id = ANY'))).toHaveLength(2); // + the whole-census identity read

      // the replay never ran: the candidate still holds the PRE-replay state, which is not the prediction
      const preReplay = await run(candidateAtRestored({ ledger: ledgerAfter }));
      expect(preReplay.verdict).toBe('FAIL');
      for (const kind of ['resolved_row_missing', 'importer_state_mismatch', 'post_replay_identity_state_mismatch', 'crv_exact_set_mismatch']) {
        expect(preReplay.text, kind).toContain(kind);
      }

      // an extra resolved row: G1's exact-set rule, the identity digest and CRV's exact-set equality
      const extra = await run(replayed({ afl: [importer('CD_I1', 10), human('CD_I2', 12), human('CD_I9', 13)] }));
      expect(extra.verdict).toBe('FAIL');
      expect(extra.text).toContain('"kind":"resolved_row_unexpected","externalId":"CD_I9"');
      expect(extra.text).toContain('"sets":"resolved_rows_vs_c_promotion","missing":[],"extra":["CD_I9"]');
      expect(extra.text).toContain('post_replay_identity_state_mismatch');

      // only the resolved row's player is wrong: the identity digest alone refuses
      const wrongPlayer = await run(replayed({ afl: [importer('CD_I1', 10), human('CD_I2', 13)] }));
      expect(wrongPlayer.verdict).toBe('FAIL');
      expect(wrongPlayer.text).toContain('post_replay_identity_state_mismatch');
      for (const other of ['resolved_row_', 'importer_state_mismatch', 'crv_exact_set_mismatch']) {
        expect(wrongPlayer.text, other).not.toContain(other);
      }

      // a net-corrected ledger provider that is not in C_promotion
      const extraCorrected = await run(replayed({ ledger: [...ledgerAfter, correctedLedgerRow(9, 'CD_I3', 13, D, E)] }));
      expect(extraCorrected.verdict).toBe('FAIL');
      expect(extraCorrected.text).toContain('"sets":"net_corrected_ledger_vs_c_promotion","missing":[],"extra":["CD_I3"]');
      expect(extraCorrected.text).toContain('ledger_not_bound_target_state');
      expect(extraCorrected.text).toContain('g2_refuses_after_reinstatement');
    });

    it('crvExactSetProblems: net-corrected, resolved and C_promotion must be one set', () => {
      const ids = (...v: string[]) => new Set(v);
      expect(crvExactSetProblems({ netCorrected: ids('CD_I2'), resolved: ids('CD_I2'), cPromotion: ids('CD_I2') })).toEqual([]);
      expect(crvExactSetProblems({ netCorrected: ids('CD_I3', 'CD_I2'), resolved: ids(), cPromotion: ids('CD_I2') })).toEqual([
        { kind: 'crv_exact_set_mismatch', sets: 'net_corrected_ledger_vs_c_promotion', missing: [], extra: ['CD_I3'] },
        { kind: 'crv_exact_set_mismatch', sets: 'resolved_rows_vs_c_promotion', missing: ['CD_I2'], extra: [] },
      ]);
    });

    it('crvIdentityProblems: resolved at the corrected player under afl_api_admin_adjudication, nothing else', () => {
      const entry = { externalId: 'CD_I2', playerIdentity: C };
      const row = { status: 'resolved', playerId: 12, matchMethod: AFL_API_ADMIN_MATCH_METHOD };
      expect(crvIdentityProblems(entry, row, 12)).toEqual([]);
      expect(crvIdentityProblems(entry, null, 12).join()).toContain('no afl_api identity row exists after the replay');
      expect(crvIdentityProblems(entry, { ...row, status: 'unique' }, 12).join()).toContain('identity status is unique');
      expect(crvIdentityProblems(entry, { ...row, matchMethod: 'afl_api_stat_vector_season' }, 12).join()).toContain('identity match_method is afl_api_stat_vector_season');
      expect(crvIdentityProblems(entry, { ...row, playerId: 11 }, 12).join()).toContain('identity is at player 11, expected the corrected player 12');
      expect(crvIdentityProblems(entry, row, null).join()).toContain('does not resolve to exactly one candidate player');
    });

    describe('crvBatchProblems (bound replay batch, §7.5)', () => {
      const entry = {
        externalId: 'CD_I2', adjudicationId: 8, plannerVersion: 2, predictedClosureFingerprint: HEX_F, predictedMutations: MUTATIONS,
      };
      const zeroEntry = {
        ...entry, predictedMutations: { moved: { player_match_stats: 0, brownlow_round_votes: 0 }, deleted: { player_match_stats: 0, brownlow_round_votes: 0 } },
      };
      const batch = (over: Record<string, unknown> = {}, status = 'completed', id = 5) => ({
        id, status,
        validationResult: {
          kind: 'afl_api_identity_correction', mode: 'replay', context: 'promotion', externalId: 'CD_I2', adjudicationId: 8,
          plannerVersion: 2, closureFingerprint: HEX_F, predictedClosureFingerprint: HEX_F, counts: { ...MUTATIONS, projectionsMoved: 0 }, ...over,
        },
      });

      it('predicted mutations: exactly one completed replay batch bound to the predicted fingerprint, version and counts', () => {
        expect(crvBatchProblems(entry, [batch()])).toEqual([]);
        const refusals: [string, Parameters<typeof crvBatchProblems>[1], RegExp][] = [
          ['no batch although mutations were predicted', [], /predicted 4 moved\/deleted row\(s\), but no bound replay batch exists/],
          ['a batch that is not completed', [batch({}, 'running')], /status is running, expected completed/],
          ['the wrong mode', [batch({ mode: 'original' })], /mode is "original", expected "replay"/],
          ['the wrong context', [batch({ context: 'live_target' })], /context is "live_target", expected "promotion"/],
          ['the wrong planner version', [batch({ plannerVersion: 1 })], /plannerVersion is 1, expected 2/],
          ['a closure fingerprint that is not the prediction', [batch({ closureFingerprint: 'a'.repeat(64) })], /closureFingerprint is/],
          ['a predictedClosureFingerprint that is not the prediction', [batch({ predictedClosureFingerprint: 'a'.repeat(64) })], /predictedClosureFingerprint is/],
          ['moved counts that differ', [batch({ counts: { ...MUTATIONS, moved: { player_match_stats: 2, brownlow_round_votes: 0 } } })], /counts differ from the predicted mutations/],
          ['deleted counts that differ', [batch({ counts: { ...MUTATIONS, deleted: { player_match_stats: 0, brownlow_round_votes: 0 } } })], /counts differ from the predicted mutations/],
          ['no counts at all', [batch({ counts: undefined })], /counts differ from the predicted mutations/],
          ['a batch naming another adjudication', [batch({ adjudicationId: 9 })], /adjudicationId is 9, expected 8/],
          ['a batch with no validation_result', [{ id: 5, status: 'completed', validationResult: null }], /has no validation_result/],
          ['two bound batches', [batch(), batch({}, 'completed', 6)], /2 bound correct_afl_api_identity batches \(5, 6\); at most one is allowed/],
        ];
        for (const [name, batches, why] of refusals) {
          expect(crvBatchProblems(entry, batches).join('\n'), name).toMatch(why);
        }
      });

      it('predicted zero mutations: no bound batch at all (one is a problem, two too)', () => {
        expect(crvBatchProblems(zeroEntry, [])).toEqual([]);
        expect(crvBatchProblems(zeroEntry, [batch()]).join('\n')).toMatch(/predicted zero moved\/deleted rows, but bound batch 5 exists/);
        expect(crvBatchProblems(zeroEntry, [batch(), batch({}, 'completed', 6)]).join('\n')).toMatch(/at most one is allowed/);
      });
    });

    it('gateAflApiCorrectedReplayVerification routes the identity row, the bound batch and the REAL Q2 into one FAIL naming each problem', async () => {
      const { inputs } = await correctedRestored();
      const reader = {
        aflApiSourceId: async () => 1, identityRow: async () => null, ledgerRows: async () => [],
        resolvePlayerIdentity: async () => 12, batchesClaimingAdjudication: async () => [], batchApplications: async () => [],
        applicationsAt: async () => [], currentRowAt: async () => null, projectionPlayer: async () => null,
        matchExists: async () => true, auditsFor: async () => [], attributedKeysAtPlayer: async () => [],
        identityInvariantFacts: async () => ({ censusRows: [], ledgerRows: [], identityByPlayerId: new Map() }),
        providerProjections: async () => [],
      };
      const report = new Report();
      await gateAflApiCorrectedReplayVerification(reader as never, inputs!.correctedReplays, [], report);
      expect(report.results).toHaveLength(1);
      expect(report.results[0].verdict).toBe('FAIL');
      expect(report.results[0].gate).toContain('CRV');
      const text = report.results[0].lines.join('\n');
      expect(text).toContain('CD_I2: no afl_api identity row exists after the replay');
      expect(text).toContain('predicted 4 moved/deleted row(s), but no bound replay batch exists');
      expect(text).toContain('CD_I2: Q2 STOP [SAT-1] authority_invalid');
    });

    it('wiring (source-pinned): CPC predicts with PREDICT and no locks inside a read-only transaction, before G2, only when a corrected entry exists; CRV verifies only when C_promotion is non-empty', () => {
      const between = (from: string, to: string) => {
        const a = source.indexOf(from);
        expect(a, from).toBeGreaterThan(-1);
        const b = source.indexOf(to, a);
        expect(b, to).toBeGreaterThan(a);
        return source.slice(a, b);
      };
      const predict = between('export async function predictCorrectedProviders', 'export async function runAflApiCorrectedPredict');
      expect(predict).toContain('classifyCorrectedProviderInDatabase(tx, {');
      expect(predict).toContain("authorityMode: 'PREDICT', lockRows: false, targetHumanProviders");
      expect(predict).not.toMatch(/catch|ADJUDICATION|lockRows: true/);
      const runner = between('export async function runAflApiCorrectedPredict', 'export function cpcPassSet');
      expect(runner).toContain('withReadOnlyTransaction(dsn, name, (tx) => predictCorrectedProviders(tx, entries, targetHumanProviders))');
      const opener = between('export async function withReadOnlyTransaction', 'export function publishRestoredAflApiFiles');
      expect(opener).toContain("sql.begin('read only', (tx) => run(tx))");
      expect(opener).toContain('await sql.unsafe(READ_ONLY_SQL)');
      expect(opener).not.toMatch(/catch/);

      const main = source.slice(source.indexOf('async function main('));
      const restoredBranch = main.slice(main.indexOf("if (phase === 'restored') {"), main.indexOf('if (opts.compare)'));
      const at = (needle: string) => {
        const i = restoredBranch.indexOf(needle);
        expect(i, needle).toBeGreaterThan(-1);
        return i;
      };
      expect(restoredBranch).toContain('const cpcResults = cpcEntries.length === 0 ? [] : await runAflApiCorrectedPredict(');
      expect(at('runAflApiCorrectedPredict(')).toBeLessThan(at('aflApiOverlap = await gateAflApiOverlap('));
      expect(restoredBranch).toContain('opts.aflApiDevRegeneration, report, cpcPassSet(cpcResults))');
      expect(at('aflApiOverlap = await gateAflApiOverlap(')).toBeLessThan(at('aflApiCorrected = gateAflApiCorrectedPredict('));
      expect(restoredBranch).toContain('if (cpcEntries.length > 0) {');
      expect(main).toContain('publishRestoredAflApiFiles(opts, aflApiOverlap, report, aflApiCorrected)');

      // candidate: per-provider CRV on the read-only Q2 reader, only for a non-empty C_promotion; G2 gets C_promotion as CPC's set
      expect(main).toMatch(/if \(boundSupersede!\.correctedReplays\.length > 0\) \{\s*await withCorrectionSatisfactionReader\(dsn,[^;]*gateAflApiCorrectedReplayVerification\(reader, boundSupersede!\.correctedReplays, boundSupersede!\.pendingD15Providers, report\)/);
      const crv = between('export async function gateAflApiCorrectedReplayVerification', 'export async function runAflApiDevRegenerationCensus');
      expect(crv).toContain('checkCorrectionSatisfaction(reader, {');
      expect(crv).toContain('currentBatchId: null');
      expect(crv).toContain('reader.batchesClaimingAdjudication(entry.adjudicationId)');
      const candidateGate = between('export async function gateAflApiCandidateAfterReinstate', 'export function targetHumanProvidersOf');
      expect(candidateGate).toContain('undefined, cPromotion)');
      expect(candidateGate).toContain('expectedResolvedExternalIds: cPromotion');
      expect(candidateGate).toContain('candidateImporterSha256: bound.predictedPostReplayImporterSha256');
    });
  });

  // --- F-L4-5 ----------------------------------------------------------------------------------

  it('F-L4-5 — the generator proposes only afl_api_stat_vector_season hard losses, bound to both compared states', async () => {
    // DEV lost CD_I5 (season) in the candidate; everything else agrees.
    const target = devTarget({
      ids: [...devTarget().ids, at(904, E)],
      afl: [...devTarget().afl, importer('CD_I5', 904, 'afl_api_stat_vector_season')],
    });
    const { report, overlap } = await restored(candidateAtRestored(), target);
    expect(verdictOf(report, 'G3')).toBe('FAIL');
    const failedGates = report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate);
    const proposal = aflApiDevRegenerationProposal({
      failedGates, overlap, names: NAMES, season: 2026, reason: 'ISSUE-237 L4 hard losses', reacquisitionPlan: 'ISSUE-224/228 §9',
    });
    if (!('classification' in proposal)) throw new Error(JSON.stringify(proposal));
    const c = proposal.classification;
    expect(c.entries).toEqual([{ externalId: 'CD_I5', playerIdentity: E, matchMethod: 'afl_api_stat_vector_season' }]);
    expect(c).toMatchObject({ database: 'afldb_dev', candidateDatabase: CAND,
      targetImporterSha256: overlap.target.state.sha256, candidateImporterSha256: overlap.candidate.state.sha256 });
    expect(parseAflApiDevRegenerationClassification(JSON.stringify(c))).toEqual(c);

    // consumed exactly as --phase restored consumes it: bound, valid, and G3 then PASSES with one WARN
    expect(aflApiDevRegenerationBindingProblems(c, { targetDatabase: 'afldb_dev', candidateDatabase: CAND,
      targetImporterSha256: overlap.target.state.sha256, candidateImporterSha256: overlap.candidate.state.sha256 })).toEqual([]);
    expect(validateAflApiDevRegenerationClassification({ entries: c.entries, targetRows: overlap.targetRows, candidateRows: overlap.candidateRows })).toEqual([]);
    const g3 = classifyAflApiG3({ environment: 'dev', targetRows: overlap.targetRows, candidateRows: overlap.candidateRows, devRegenerationEntries: c.entries });
    expect(g3.filter((g) => g.outcome === 'FAIL')).toEqual([]);
    expect(g3).toContainEqual({ externalId: 'CD_I5', outcome: 'WARN', reason: 'hard_loss_regeneration' });
    // ...but not against a different candidate state, nor after the post-swap census moves to another target
    expect(aflApiDevRegenerationBindingProblems(c, { targetDatabase: 'afldb_dev', candidateImporterSha256: 'f'.repeat(64) })
      .map((p) => p.kind)).toEqual(['importer_state_mismatch']);
    expect(aflApiDevRegenerationBindingProblems(c, { targetDatabase: 'afldb_prod' }).map((p) => p.kind)).toEqual(['target_database_mismatch']);

    // written through publishRestoredAflApiFiles: G3-only failure -> proposal; the E_promotion file is NOT written
    const out = join(dir, 'regeneration.json');
    const supersedeOut = join(dir, 'supersede.json');
    publishRestoredAflApiFiles(parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', CAND,
      '--old-database', 'afldb_dev', '--afl-api-supersede-out', supersedeOut, '--afl-api-dev-regeneration-out', out,
      '--afl-api-regeneration-season', '2026', '--afl-api-regeneration-reason', 'ISSUE-237 L4 hard losses',
      '--afl-api-regeneration-plan', 'ISSUE-224/228 §9']), overlap, report);
    expect(readdirSync(dir)).toEqual(['regeneration.json']);
    expect(parseAflApiDevRegenerationClassification(readFileSync(out, 'utf8'))).toEqual(c);
  });

  it('F-L4-5 — never proposes a bootstrap, name/team or manual-adjudication loss, nor alongside any other failure', async () => {
    for (const method of ['afl_api_stat_vector_bootstrap', 'afl_api_name_team_season_bootstrap', 'afl_api_manual_adjudication']) {
      const target = devTarget({
        ids: [...devTarget().ids, at(904, E), at(905, F)],
        afl: [...devTarget().afl, importer('CD_I5', 904, 'afl_api_stat_vector_season'), importer('CD_I4', 905, method)],
      });
      const { report, overlap } = await restored(candidateAtRestored(), target);
      const proposal = aflApiDevRegenerationProposal({
        failedGates: report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate), overlap, names: NAMES,
        season: 2026, reason: 'r', reacquisitionPlan: 'p',
      });
      expect('refusals' in proposal && proposal.refusals.join('\n'), method).toContain(`hard loss of ${method} is never regenerable`);
    }
    // the pure selector agrees, straight from G3 grades
    const selection = aflApiDevRegenerationEntriesFromG3({
      g3Grades: [
        { externalId: 'CD_I1', outcome: 'FAIL', reason: 'hard_loss' },
        { externalId: 'CD_I2', outcome: 'FAIL', reason: 'hard_loss' },
        { externalId: 'CD_I3', outcome: 'FAIL', reason: 'collision' },
        { externalId: 'CD_I4', outcome: 'PASS' },
      ],
      targetRows: [
        { externalId: 'CD_I1', playerIdentity: A, matchMethod: 'afl_api_stat_vector_season' },
        { externalId: 'CD_I2', playerIdentity: B, matchMethod: 'afl_api_manual_adjudication' },
        { externalId: 'CD_I3', playerIdentity: C, matchMethod: 'afl_api_stat_vector_season' },
      ],
    });
    expect(selection.entries.map((e) => e.externalId)).toEqual(['CD_I1']);
    expect(selection.refusals.map((r) => r.externalId)).toEqual(['CD_I2', 'CD_I3']);

    // another failed gate: refused, and publish records a FAIL instead of writing
    const target = devTarget({ ids: [...devTarget().ids, at(904, E)], afl: [...devTarget().afl, importer('CD_I5', 904)] });
    const { report, overlap } = await restored(candidateAtRestored(), target);
    report.add('Lineage identity', 'FAIL');
    const out = join(dir, 'regeneration.json');
    publishRestoredAflApiFiles(parseArgs(['--environment', 'dev', '--phase', 'restored', '--database', CAND,
      '--old-database', 'afldb_dev', '--afl-api-dev-regeneration-out', out, '--afl-api-regeneration-season', '2026',
      '--afl-api-regeneration-reason', 'r', '--afl-api-regeneration-plan', 'p']), overlap, report);
    expect(readdirSync(dir)).toEqual([]);
    expect(verdictOf(report, 'classification NOT generated')).toBe('FAIL');
  });

  it('F-L4-5 — the classification file is strict: v2 only, every field hashed, no hand-authored or edited file', () => {
    const c = {
      format: 'afldb.afl_api_dev_regeneration_classification', version: 2, database: 'afldb_dev', candidateDatabase: CAND,
      season: 2026, reason: 'r', reacquisitionPlan: 'p', targetImporterSha256: 'a'.repeat(64), candidateImporterSha256: 'b'.repeat(64),
      entries: [{ externalId: 'CD_I5', playerIdentity: E, matchMethod: 'afl_api_stat_vector_season' }],
    };
    const { entries } = c;
    const built = parseAflApiDevRegenerationClassification(JSON.stringify(
      // round-trip through the only writer
      aflApiDevRegenerationProposalFor(entries)));
    expect(built.entries).toEqual(entries);
    const text = JSON.stringify(built);
    for (const [name, mutate] of [
      ['reason edited', (o: Record<string, unknown>) => { o.reason = 'something else'; }],
      ['plan edited', (o: Record<string, unknown>) => { o.reacquisitionPlan = 'something else'; }],
      ['entry swapped', (o: Record<string, unknown>) => { (o.entries as Record<string, unknown>[])[0].playerIdentity = A; }],
      ['candidate rebound', (o: Record<string, unknown>) => { o.candidateImporterSha256 = 'f'.repeat(64); }],
    ] as const) {
      const o = JSON.parse(text) as Record<string, unknown>;
      mutate(o);
      expect(() => parseAflApiDevRegenerationClassification(JSON.stringify(o)), name).toThrow(/tampered/);
    }
    // the v1 hand-authored recipe (§11d.4 of the old runbook) is refused
    const legacy = { format: c.format, version: 1, database: 'afldb_dev', season: 2026, reason: 'r', reacquisitionPlan: 'p', entries, payloadSha256: 'a'.repeat(64) };
    expect(() => parseAflApiDevRegenerationClassification(JSON.stringify(legacy))).toThrow(AflApiPromotionFileRefused);
    // an ineligible class can never even be parsed
    const o = JSON.parse(text) as Record<string, unknown>;
    (o.entries as Record<string, unknown>[])[0].matchMethod = 'afl_api_stat_vector_bootstrap';
    expect(() => parseAflApiDevRegenerationClassification(JSON.stringify(o))).toThrow(/only afl_api_stat_vector_season/);
  });

  it('F-L4-5 — the generator flags are DEV-only, restored-only, complete, and never combined with consumption', () => {
    const base = ['--phase', 'restored', '--database', CAND, '--old-database', 'afldb_dev'];
    const gen = ['--afl-api-dev-regeneration-out', '/x/r.json', '--afl-api-regeneration-season', '2026',
      '--afl-api-regeneration-reason', 'r', '--afl-api-regeneration-plan', 'p'];
    expect(parseArgs(['--environment', 'dev', ...base, ...gen])).toMatchObject({
      aflApiDevRegenerationOut: '/x/r.json', aflApiRegenerationSeason: 2026, aflApiRegenerationReason: 'r', aflApiRegenerationPlan: 'p',
    });
    expect(() => parseArgs(['--environment', 'prod', '--phase', 'restored', '--database', `${CANDIDATE_PREFIX}1`,
      '--old-database', 'afldb_prod', ...gen])).toThrow(/DEV-only/);
    expect(() => parseArgs(['--environment', 'dev', ...base, ...gen.slice(0, 4)])).toThrow(/needs all of/);
    expect(() => parseArgs(['--environment', 'dev', ...base, ...gen.slice(2)])).toThrow(/needs all of/);
    expect(() => parseArgs(['--environment', 'dev', ...base, ...gen, '--afl-api-dev-regeneration', '/x/c.json'])).toThrow(/never both/);
    expect(() => parseArgs(['--environment', 'dev', '--phase', 'pre-cutover', '--database', 'afldb_dev', ...gen]))
      .toThrow(/only meaningful with --phase restored/);
    expect(() => parseArgs(['--environment', 'dev', ...base, '--afl-api-regeneration-season', '26'])).toThrow(/four-digit/);
  });

  // --- F-L4-6 ----------------------------------------------------------------------------------

  it('F-L4-6 — the documentation no longer claims a per-row target census in the snapshot', () => {
    const doc = readFileSync(join(REPO, 'docs', 'production-promotion.md'), 'utf8');
    expect(doc).not.toMatch(/records\s+`\(external_id, stable identity, match_method\)` per importer row into the snapshot/);
    expect(doc).toContain('--afl-api-supersede-in');
    expect(doc).toContain('replayAflApiAdjudicationsFromSupersedeFile');
  });

  function aflApiDevRegenerationProposalFor(entries: { externalId: string; playerIdentity: string; matchMethod: string }[]) {
    const overlap = {
      ePromotion: new Set<string>(), ledgerState: { rowCount: 0, sha256: 'c'.repeat(64) },
      candidate: { state: { rowCount: 0, sha256: 'b'.repeat(64) }, importerRows: [], identityByExternalId: new Map() },
      target: { state: { rowCount: 1, sha256: 'a'.repeat(64) }, importerRows: [], identityByExternalId: new Map() },
      targetRows: entries, candidateRows: [],
      g3Grades: entries.map((e) => ({ externalId: e.externalId, outcome: 'FAIL' as const, reason: 'hard_loss' as const })),
    } as unknown as AflApiOverlapResult;
    const proposal = aflApiDevRegenerationProposal({ failedGates: ['afl_api importer identity — G3 cross-lineage comparison'],
      overlap, names: NAMES, season: 2026, reason: 'r', reacquisitionPlan: 'p' });
    if (!('classification' in proposal)) throw new Error(JSON.stringify(proposal));
    return proposal.classification;
  }
});

/**
 * AFLDB-ISSUE-237 L4 semantic blockers (2026-09-25): A4.2 (the post-swap players replay when the
 * target and the candidate carry DIFFERENT manual tokens for one AFL Tables path), A4.3 (target
 * overrides keyed to a match the historical candidate does not hold) and the
 * `--lineage-remap-out` refusal artefact. Each is a pre-swap checker gate now, driven here through
 * the real planners, the real gate function and the real publisher. DB-free.
 */
describe('AFLDB-ISSUE-237 L4 — A4.2 / A4.3 replay gates and the lineage remap artefact (DB-free)', () => {
  const P = 'players/P/P_Player.html';
  const Q = 'players/Q/Q_Player.html';
  const record = (token: string, path: string | null, extra: Record<string, unknown> = {}): PromotionOverrideRow => ({
    entityType: 'players', entityKey: `manual_admin_edit:${token}`, fieldGroup: 'identity',
    overrideValues: JSON.stringify({ display_name: 'Registered Player', ...(path === null ? {} : { afltables_profile_path: path }), ...extra }),
  });
  const manual = (token: string, playerId: number | null, status = 'resolved'): PromotionIdentityRow => ({
    sourceKey: 'manual_admin_edit', externalId: token, playerId, status, matchMethod: 'manual_admin_edit',
  });
  const aft = (path: string, playerId: number | null, status = 'resolved', matchMethod = 'afltables_profile_url'): PromotionIdentityRow => ({
    sourceKey: 'afltables', externalId: path, playerId, status, matchMethod,
  });
  const plan = (overrides: PromotionOverrideRow[], candidate: PromotionIdentityRow[]) =>
    planPromotionPlayersReplay({ overrides, candidate });

  // --- A4.2 ----------------------------------------------------------------------------------

  it('A4.2 (1) same token + same path: present, nothing inserted, no STOP', () => {
    const r = plan([record('A', P)], [manual('A', 20), aft(P, 20)]);
    expect(r.problems).toEqual([]);
    expect(r.present).toEqual([{ token: 'A', path: P, playerId: 20 }]);
    expect(r.binds).toEqual([]);
    expect(r.creates).toEqual([]);
  });

  it('A4.2 (2) different token + same path: STOP — binding would give one person two manual identities', () => {
    const r = plan([record('A', P)], [manual('B', 20), aft(P, 20)]);
    expect(r.binds).toEqual([]);
    expect(r.problems).toHaveLength(2);
    expect(r.problems[0]).toContain('different token, same path');
    expect(r.problems[0]).toContain('manual_admin_edit:B');
    // B is also a candidate token the target never recorded
    expect(r.problems[1]).toContain('candidate manual_admin_edit:B (candidate player 20) has no target creation record');
  });

  it('A4.2 (2b) token absent, path held by a player with NO manual token: the ISSUE-160 bind, no STOP', () => {
    const r = plan([record('A', P)], [aft(P, 20)]);
    expect(r.problems).toEqual([]);
    expect(r.binds).toEqual([{ token: 'A', path: P, playerId: 20 }]);
  });

  it('A4.2 (3) same token + different path: STOP, in every direction', () => {
    expect(plan([record('A', P)], [manual('A', 20), aft(Q, 20)]).problems[0]).toContain('same token, different path');
    // the record's path is ALSO held by another player
    expect(plan([record('A', P)], [manual('A', 20), aft(P, 20), aft(P, 21)]).problems[0]).toContain('held elsewhere');
    // the record names no path, but the token's candidate player holds one
    expect(plan([record('A', null)], [manual('A', 20), aft(Q, 20)]).problems[0]).toContain('same token, different path');
  });

  it('A4.2 (4) two target tokens converging onto one candidate player: STOP', () => {
    // Player 20 holds both paths (a continuity pair); neither token is in the candidate.
    const r = plan([record('A1', P), record('A2', Q)], [aft(P, 20), aft(Q, 20)]);
    expect(r.binds).toHaveLength(1);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toContain('converges on candidate player 20');
    // two records naming the SAME path would create a twin carrying neither
    expect(plan([record('A1', P), record('A2', P)], []).problems[0]).toContain('also named by manual_admin_edit:A1');
  });

  it('A4.2 (5) candidate path ambiguous or not an accepted profile identity: STOP', () => {
    expect(plan([record('A', P)], [aft(P, 20), aft(P, 21)]).problems[0]).toContain('resolves to 2 candidate players');
    expect(plan([record('A', P)], [aft(P, 20, 'ambiguous')]).problems[0]).toContain('not an accepted afltables_profile_url row');
    expect(plan([record('A', P)], [aft(P, null, 'unmatched')]).problems[0]).toContain('not an accepted afltables_profile_url row');
  });

  it('A4.2 (6) candidate path missing: the replay creates the player with its path; a correction on it resolves', () => {
    const correction: PromotionOverrideRow = {
      entityType: 'players', entityKey: `afltables:${P}`, fieldGroup: 'name', overrideValues: '{"display_name":"X"}',
    };
    const r = plan([record('A', P), correction], []);
    expect(r.problems).toEqual([]);
    expect(r.creates).toEqual([{ token: 'A', path: P }]);
    expect(r.corrections).toEqual([{ entityKey: `afltables:${P}`, fieldGroup: 'name', resolvesTo: `created ${P}` }]);
    // a manual-only record (no path) is created too: nothing to converge by, and no name is read
    expect(plan([record('A', null)], []).creates).toEqual([{ token: 'A', path: null }]);
  });

  it('A4.2 (7) duplicate manual identities: STOP', () => {
    // the token's candidate player carries a second token
    expect(plan([record('A', P)], [manual('A', 20), manual('B', 20), aft(P, 20)]).problems[0])
      .toContain('duplicate manual identity');
    // the token row exists but is not accepted and player-linked
    expect(plan([record('A', P)], [manual('A', 20, 'ambiguous'), aft(P, 20)]).problems[0])
      .toContain('not one accepted, player-linked row');
    expect(plan([record('A', null)], [manual('A', null)]).problems[0]).toContain('not one accepted, player-linked row');
    // a manual-namespace row in a field group other than the creation record's
    expect(plan([{ ...record('A', P), fieldGroup: 'name' }], []).problems[0]).toContain("only field_group 'identity'");
  });

  it('A4.2 — a source-keyed correction whose identity the candidate lacks, or holds twice, is a STOP, not a silent drop', () => {
    const correction = (key: string): PromotionOverrideRow => ({
      entityType: 'players', entityKey: key, fieldGroup: 'dob', overrideValues: '{"dob":null}',
    });
    expect(plan([correction(`afltables:${Q}`)], []).problems[0]).toContain('match nothing and silently drop it');
    expect(plan([correction(`afltables:${Q}`)], [aft(Q, 20), aft(Q, 21)]).problems[0]).toContain('apply it to every one of them');
    expect(plan([correction(`afltables:${Q}`)], [aft(Q, 20)]).corrections).toEqual([
      { entityKey: `afltables:${Q}`, fieldGroup: 'dob', resolvesTo: 'player 20' },
    ]);
  });

  it("A4.2 — the replay's own payload refusals are predicted before the swap", () => {
    expect(plan([{ ...record('A', null), overrideValues: '[1]' }], []).problems[0]).toContain('not a JSON object');
    expect(plan([record('A', null, { dob: '2001-01-01' })], []).problems[0]).toContain('dob is set with no dob_confidence');
    expect(plan([record('A', null, { dob: '2001-01-01', dob_confidence: 'sourced' })], []).problems).toEqual([]);
    // 'exact' is not a value_confidence (migration 001): the replay's INSERT cast raises.
    expect(plan([record('A', null, { dob: '2001-01-01', dob_confidence: 'exact' })], []).problems[0])
      .toContain('dob_confidence is not a value_confidence');
  });

  // The replay's pre-check refuses a creation record with no usable name (common.py), AFTER the
  // swap. The gate predicts it through the shared ISSUE-245 validator, so neither promotion module
  // names the field itself (the guard below still holds).
  it('A4.2 — a creation record the replay cannot re-create a player from is a STOP: missing, null or blank name', () => {
    const noName = (payload: Record<string, unknown>): PromotionOverrideRow => ({
      entityType: 'players', entityKey: 'manual_admin_edit:A', fieldGroup: 'identity', overrideValues: JSON.stringify(payload),
    });
    for (const payload of [{}, { display_name: null }, { display_name: '  ' }, { display_name: 7 }]) {
      const r = plan([noName(payload)], []);
      expect(r.problems).toHaveLength(1);
      expect(r.problems[0]).toContain('no display_name to re-create the player with');
      expect(r.creates).toEqual([]);
    }
    // the same record against a candidate that already holds its token: still a STOP (the replay's
    // pre-check runs over EVERY active manual record, present or not)
    expect(plan([noName({})], [manual('A', 20)]).problems[0]).toContain('no display_name');
  });

  it('A4.2 — every cast the replay makes is predicted: smallint range and scale, calendar date, enum, key shape', () => {
    const stop = (extra: Record<string, unknown>, raw?: string) => plan([raw === undefined
      ? record('A', null, extra) : { ...record('A', null), overrideValues: raw }], []).problems;
    expect(stop({ height_cm: 40000 })[0]).toContain('height_cm is not a smallint');
    expect(stop({ weight_kg: '80' })[0]).toContain('weight_kg is not a smallint');
    // jsonb keeps a numeric's scale: 1990.0 is an integer to JSON.parse, but '1990.0'::smallint raises
    expect(stop({}, '{"display_name": "R", "birth_year": 1990.0}')[0]).toContain('birth_year is not a smallint');
    expect(stop({}, '{"display_name": "R", "birth_year": 1990}')).toEqual([]);
    expect(stop({ dob: '2001-02-30', dob_confidence: 'sourced' })[0]).toContain('not a YYYY-MM-DD calendar date');
    expect(stop({ birth_year_confidence: 'likely' })[0]).toContain('birth_year_confidence is not a value_confidence');
    expect(stop({ given_name: 3 })[0]).toContain('given_name is not text or null');
    expect(stop({ afltables_profile_path: 'not/a/path' })[0]).toContain('not an AFL Tables profile path');
  });

  it('A4.2 — a source-keyed correction the merge UPDATE would raise on is a STOP', () => {
    const corr = (overrideValues: string): PromotionOverrideRow => ({
      entityType: 'players', entityKey: `afltables:${Q}`, fieldGroup: 'dob', overrideValues,
    });
    expect(plan([corr('"x"')], [aft(Q, 20)]).problems[0]).toContain('not a JSON object');
    expect(plan([corr('{"dob":"2001-13-01"}')], [aft(Q, 20)]).problems[0]).toContain('calendar date');
    expect(plan([corr('{"dob_confidence":"exact"}')], [aft(Q, 20)]).problems[0]).toContain('not a value_confidence');
    expect(plan([corr('{"dob":"2001-01-01","dob_confidence":"sourced"}')], [aft(Q, 20)]).problems).toEqual([]);
  });

  it('A4.2 — equal-authority overrides that disagree on one field of one player are a STOP; different ranks are not', () => {
    const corr = (entityKey: string, fieldGroup: string, payload: Record<string, unknown>): PromotionOverrideRow => ({
      entityType: 'players', entityKey, fieldGroup, overrideValues: JSON.stringify(payload),
    });
    const draft = { sourceKey: 'draftguru', externalId: 'dg-1', playerId: 20, status: 'resolved', matchMethod: 'x' };
    // two corrections (rank 1) on player 20, through two identities, disagreeing on 'notes'
    const r = plan([corr(`afltables:${Q}`, 'notes', { notes: 'a' }), corr('draftguru:dg-1', 'notes', { notes: 'b' })],
      [aft(Q, 20), draft]);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toContain("player 20: field 'notes' is claimed by equal-authority overrides that disagree");
    // agreeing values (jsonb equality: key order and numeric form do not matter) are not a conflict
    expect(plan([corr(`afltables:${Q}`, 'notes', { notes: 'a' }), corr('draftguru:dg-1', 'notes', { notes: 'a' })],
      [aft(Q, 20), draft]).problems).toEqual([]);
    // a creation record (rank 0) and a correction (rank 1) disagreeing: precedence settles it
    const settled = plan([record('A', P, { notes: 'old' }), corr(`afltables:${P}`, 'notes', { notes: 'new' })], [aft(P, 20)]);
    expect(settled.problems).toEqual([]);
    expect(settled.merges).toEqual([{ target: 'player 20', playerId: 20, insertBase: null,
      fields: expect.objectContaining({ notes: 'new', afltables_profile_path: P }) }]);
  });

  it('A4.2 — the merge UPDATE cannot violate a players CHECK against the candidate row', () => {
    const corr = (payload: Record<string, unknown>): PromotionOverrideRow => ({
      entityType: 'players', entityKey: `afltables:${Q}`, fieldGroup: 'dob', overrideValues: JSON.stringify(payload),
    });
    const row = (over: Partial<PromotionPlayerCheckRow> = {}): PromotionPlayerCheckRow => ({
      hasDob: false, dobConfidence: 'unknown', birthYearMin: null, birthYearMax: null, ...over,
    });
    const checks = (overrides: PromotionOverrideRow[], rows: [number, PromotionPlayerCheckRow][], candidate = [aft(Q, 20)]) =>
      promotionPlayerCheckProblems(plan(overrides, candidate).merges, new Map(rows));
    // a dob-only correction (the data editor records CHANGED fields only) meets a candidate row whose
    // confidence is 'unknown': players_dob_confidence_ck raises after the swap
    expect(checks([corr({ dob: '2001-01-01' })], [[20, row()]])[0]).toContain('players_dob_confidence_ck');
    // ...but not when the candidate row already carries a confidence, or the payload carries one
    expect(checks([corr({ dob: '2001-01-01' })], [[20, row({ dobConfidence: 'sourced' })]])).toEqual([]);
    expect(checks([corr({ dob: '2001-01-01', dob_confidence: 'sourced' })], [[20, row()]])).toEqual([]);
    // clearing the confidence of a row that keeps its dob
    expect(checks([corr({ dob_confidence: 'unknown' })], [[20, row({ hasDob: true, dobConfidence: 'sourced' })]])[0])
      .toContain('players_dob_confidence_ck');
    // a partial birth-year correction against the candidate's other bound
    expect(checks([corr({ birth_year_min: 1990 })], [[20, row({ birthYearMax: 1985 })]])[0]).toContain('players_birth_range_ck');
    expect(checks([corr({ birth_year_min: 1990, birth_year_max: 1991 })], [[20, row({ birthYearMax: 1985 })]])).toEqual([]);
    // a merge onto a player the read did not return
    expect(checks([corr({ notes: null })], [])[0]).toContain('holds no players row');
    // a created player starts from its INSERT (no range, the record's own dob/confidence)
    const created = plan([record('A', P, { dob: '2001-01-01', dob_confidence: 'sourced' }),
      { ...corr({ birth_year_min: 1990 }), entityKey: `afltables:${P}` }], []);
    expect(created.merges[0]).toMatchObject({ target: 'created A', playerId: null,
      insertBase: { hasDob: true, dobConfidence: 'sourced', birthYearMin: null, birthYearMax: null } });
    expect(promotionPlayerCheckProblems(created.merges, new Map())).toEqual([]);
  });

  // A candidate token with no target creation record would be carried through the swap as a manual
  // identity with no creation record (the target's data_overrides replaces the candidate's).
  it('A4.2 — a candidate-only manual token is a STOP, with or without an AFL Tables path', () => {
    for (const candidate of [[manual('B', 20), aft(P, 20)], [manual('B', 20)]]) {
      const r = plan([], candidate);
      expect(r.candidateOnlyTokens).toEqual([{ token: 'B', playerId: 20 }]);
      expect(r.problems).toHaveLength(1);
      expect(r.problems[0]).toContain('candidate manual_admin_edit:B (candidate player 20) has no target creation record');
    }
    // a token the target DOES record is never candidate-only, even when that record is refused
    expect(plan([{ ...record('A', P), overrideValues: '{}' }], [manual('A', 20), aft(P, 20)]).candidateOnlyTokens).toEqual([]);
  });

  it('A4.2 — identity keys read for the planner: record paths and correction identities, never names', () => {
    const keys = playerIdentityKeysOfOverrides([
      record('A', P), record('B', null),
      { entityType: 'players', entityKey: `afltables:${Q}`, fieldGroup: 'name', overrideValues: '{}' },
      { entityType: 'matches', entityKey: '2026|1|x|a|b', fieldGroup: 'score', overrideValues: '{}' },
    ]);
    expect(keys).toEqual({ sourceKeys: ['afltables', 'afltables'], externalIds: [P, Q] });
  });

  // --- A4.3 ----------------------------------------------------------------------------------

  const mk = (entityType: string, entityKey: string, fieldGroup = 'score'): PromotionOverrideRow => ({
    entityType, entityKey, fieldGroup, overrideValues: '{}',
  });
  const K25 = '2025|1|2025-03-13|Richmond|Carlton';
  const K26 = '2026|1|2026-03-12|Richmond|Carlton';

  it('A4.3 — a 2026-keyed matches or match_coaches override is a STOP naming the lifecycle boundary', () => {
    const r = planPromotionMatchReplay({
      overrides: [mk('matches', K25), mk('matches', K26), mk('match_coaches', `${K26}|richmond`, 'coach')],
      candidateMatchKeys: new Set([K25]), candidateMaxSeason: 2025,
    });
    expect(r.resolved).toBe(1);
    expect(r.problems).toHaveLength(2);
    expect(r.problems[0]).toContain("season 2026 is after the candidate's historical baseline (max season 2025)");
    expect(r.problems[0]).toContain('silently match nothing');
    expect(r.problems[1]).toContain('raises after the swap');
  });

  it('A4.3 — an absent historical key is a STOP too; an undecodable match_coaches key is a STOP; players are not read', () => {
    const r = planPromotionMatchReplay({
      overrides: [mk('matches', '1999|1|1999-03-01|A|B'), mk('match_coaches', 'no-delimiter', 'coach'),
        mk('players', 'manual_admin_edit:A', 'identity')],
      candidateMatchKeys: new Set(), candidateMaxSeason: 2025,
    });
    expect(r.problems).toHaveLength(2);
    expect(r.problems[0]).not.toContain('historical baseline');
    expect(r.problems[1]).toContain('not <match_key>|<club slug>');
    // the replay's own decode: the club slug is after the LAST delimiter
    expect(decodeMatchCoachKey(`${K26}|gold-coast`)).toEqual({ matchKey: K26, clubSlug: 'gold-coast' });
    expect(decodeMatchCoachKey(`${K26}|`)).toBeNull();
    expect(matchKeysOfOverrides([mk('matches', K25), mk('match_coaches', `${K26}|richmond`)])).toEqual([K25, K26]);
  });

  // --- the gate: which database answers which read -------------------------------------------

  type Side = { overrides: PromotionOverrideRow[]; identities: PromotionIdentityRow[]; matchKeys: string[]; maxSeason: number | null; log: string[] };
  const side = (over: Partial<Side> = {}): Side => ({ overrides: [], identities: [], matchKeys: [], maxSeason: 2025, log: [], ...over });
  const sideQ = (s: Side): Query => async (text, params = []) => {
    s.log.push(text);
    if (text === PROMOTION_REPLAY_OVERRIDES_SQL) return s.overrides.map((o) => ({ ...o }));
    if (text === PROMOTION_REPLAY_IDENTITIES_SQL) {
      const [keys, ids] = params as [string[], string[]];
      return s.identities.filter((i) => i.sourceKey === 'manual_admin_edit'
        || keys.some((k, n) => k === i.sourceKey && ids[n] === i.externalId)
        || (i.sourceKey === 'afltables' && s.identities.some((m) => m.sourceKey === 'manual_admin_edit' && m.playerId === i.playerId)))
        .map((i) => ({ ...i, playerId: i.playerId === null ? null : String(i.playerId) }));
    }
    if (text === PROMOTION_REPLAY_MATCH_KEYS_SQL) {
      const wanted = params[0] as string[];
      return s.matchKeys.filter((k) => wanted.includes(k)).map((matchKey) => ({ matchKey }));
    }
    if (text === PROMOTION_REPLAY_MAX_SEASON_SQL) return [{ maxSeason: s.maxSeason }];
    if (text === PROMOTION_REPLAY_PLAYER_CHECKS_SQL) {
      // every requested player exists, with no dob and no birth range (postgres.js: int as number)
      return (params[0] as number[]).map((playerId) => ({
        playerId, hasDob: false, dobConfidence: 'unknown', birthYearMin: null, birthYearMax: null,
      }));
    }
    throw new Error(`fake database: unexpected SQL ${text}`);
  };

  let dir: string;
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    dir = mkdtempSync(join(tmpdir(), 'afldb-issue237-remap-'));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it('restored phase: overrides from the TARGET, identities and matches from the CANDIDATE; STOPs fail the run', async () => {
    const target = side({ overrides: [record('A', P), mk('matches', K26)], identities: [manual('A', 900), aft(P, 900)] });
    const candidate = side({ identities: [manual('B', 20), aft(P, 20)], matchKeys: [K25] });
    const report = new Report();
    const out = await gateOverrideReplayTargets({ overrides: sideQ(target), candidate: sideQ(candidate) },
      { overrides: 'target afldb_dev', candidate: 'candidate c' }, report);
    expect(target.log).toEqual([PROMOTION_REPLAY_OVERRIDES_SQL]);
    expect(candidate.log).toContain(PROMOTION_REPLAY_IDENTITIES_SQL);
    expect(candidate.log).toContain(PROMOTION_REPLAY_MATCH_KEYS_SQL);
    expect(candidate.log).not.toContain(PROMOTION_REPLAY_OVERRIDES_SQL);
    expect(out.players.problems[0]).toContain('different token, same path');
    expect(out.matches.problems[0]).toContain('season 2026');
    // A4.4 (AFLDB-ISSUE-257) follows, and with no player_match_stats record it PASSes
    expect(report.results.map((r) => r.verdict)).toEqual(['FAIL', 'FAIL', 'PASS']);
    expect(report.results[0].gate).toContain('A4.2');
    expect(report.results[1].gate).toContain('A4.3');
    expect(report.results[2].gate).toContain('A4.4');
  });

  it('candidate phase: the reinstated target overrides and the candidate identities are one database; a clean state PASSES', async () => {
    const both = side({ overrides: [record('A', P), mk('matches', K25)], identities: [aft(P, 20)], matchKeys: [K25] });
    const report = new Report();
    const out = await gateOverrideReplayTargets({ overrides: sideQ(both), candidate: sideQ(both) },
      { overrides: 'candidate c (reinstated)', candidate: 'candidate c' }, report);
    expect(out.players.binds).toEqual([{ token: 'A', path: P, playerId: 20 }]);
    expect(out.matches.resolved).toBe(1);
    expect(report.failed).toBe(false);
    // the CHECK columns were read from the candidate, by the resolved id only
    expect(both.log).toContain(PROMOTION_REPLAY_PLAYER_CHECKS_SQL);
  });

  it('the gate folds the candidate-row CHECK prediction into the A4.2 verdict', async () => {
    const target = side({ overrides: [{
      entityType: 'players', entityKey: `afltables:${P}`, fieldGroup: 'dob', overrideValues: '{"dob":"2001-01-01"}',
    }] });
    const candidate = side({ identities: [aft(P, 20)] });
    const report = new Report();
    const out = await gateOverrideReplayTargets({ overrides: sideQ(target), candidate: sideQ(candidate) },
      { overrides: 'target afldb_dev', candidate: 'candidate c' }, report);
    expect(candidate.log).toContain(PROMOTION_REPLAY_PLAYER_CHECKS_SQL);
    expect(target.log).not.toContain(PROMOTION_REPLAY_PLAYER_CHECKS_SQL);
    expect(out.players.problems).toEqual([expect.stringContaining('players_dob_confidence_ck')]);
    expect(report.results[0].verdict).toBe('FAIL');
  });

  it('the gate is wired into --phase restored and --phase candidate, before any file is published', () => {
    const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    const main = source.slice(source.indexOf('async function main('));
    const restoredBranch = main.slice(main.indexOf("if (phase === 'restored') {"), main.indexOf('if (opts.compare)'));
    expect(restoredBranch).toContain('gateOverrideReplayTargets({ overrides: old.q, candidate: conn.q }');
    const candidateBranch = main.slice(main.indexOf("if (phase === 'candidate') {"), main.indexOf('let aflApiTargetCensus'));
    expect(candidateBranch).toContain('gateOverrideReplayTargets({ overrides: conn.q, candidate: conn.q }');
    // publication happens after the gates, and the remap is refused up front if it exists
    expect(main.indexOf('publishRestoredLineageRemap(')).toBeGreaterThan(main.indexOf('await conn.end();'));
    expect(main).toContain('[opts.aflApiSupersedeOut, opts.aflApiDevRegenerationOut, opts.lineageRemapOut, opts.sourceDependencyProofOut]');
    // the lineage gate generates, it never writes
    const gate = source.slice(source.indexOf('async function gateLineageIdentity'), source.indexOf('async function readAflApiCensus'));
    expect(gate).toContain('prepareRemap(plans, false)');
    expect(gate).not.toMatch(/writeFileSync|writeOperatorFileAtomically/);
    // No name is read by the new gate. Its ONE players read is the CHECK-column read, by the ids
    // stable identities already resolved, from the candidate -- never a name, never a lookup.
    const newGate = source.slice(source.indexOf('export const PROMOTION_REPLAY_OVERRIDES_SQL'),
      source.indexOf('export function publishRestoredLineageRemap'));
    expect(newGate).not.toMatch(/display_name|search_name|given_name|surname|full_name|ilike/i);
    expect(newGate.match(/FROM players\b/gi)).toHaveLength(1);
    expect(PROMOTION_REPLAY_PLAYER_CHECKS_SQL).toMatch(/FROM players\s+WHERE id = ANY\s*\(\$1::int\[\]\)/);
    expect(PROMOTION_REPLAY_PLAYER_CHECKS_SQL).not.toMatch(/\bdob AS|name/i);
    expect(newGate).toContain('sides.candidate(PROMOTION_REPLAY_PLAYER_CHECKS_SQL, [checkIds])');
  });

  // --- --lineage-remap-out -------------------------------------------------------------------

  const REMAP = lineageRemapSql({ candidate: 'afldb_dev_candidate_20260925-120000', oldDatabase: 'afldb_dev', environment: 'dev', plans: [] });

  it('remap: a refused run publishes NO file, and says so', () => {
    const out = join(dir, 'remap.sql');
    const report = new Report();
    report.add('afl_api importer identity — G3 cross-lineage comparison', 'FAIL', []);
    publishRestoredLineageRemap(out, REMAP, report);
    expect(readdirSync(dir)).toEqual([]);
    expect(report.results.at(-1)).toMatchObject({ gate: 'Lineage remap file NOT written', verdict: 'INFO' });
    // nothing prepared (the lineage gate itself refused) is not written either
    publishRestoredLineageRemap(out, undefined, new Report());
    expect(readdirSync(dir)).toEqual([]);
  });

  it('remap: a fully passing run publishes exactly the prepared SQL, once, never over an existing file', () => {
    const out = join(dir, 'remap.sql');
    const report = new Report();
    report.add('Lineage identity of reinstated id-keyed rows', 'PASS', []);
    publishRestoredLineageRemap(out, REMAP, report);
    expect(readFileSync(out, 'utf8')).toBe(REMAP);
    expect(report.results.at(-1)?.gate).toBe('Lineage remap file written');
    expect(() => publishRestoredLineageRemap(out, REMAP, new Report())).toThrow(PromotionRefused);
    expect(readdirSync(dir)).toEqual(['remap.sql']);
  });

  it('remap: the file refuses any database but the candidate it was evidenced against, before any UPDATE', () => {
    const guard = lineageRemapBindingGuard('afldb_dev_candidate_20260925-120000');
    expect(guard.join('\n')).toContain("IF current_database() <> 'afldb_dev_candidate_20260925-120000' THEN");
    expect(guard.join('\n')).toContain('RAISE EXCEPTION');
    const lines = REMAP.split('\n');
    const begin = lines.indexOf('BEGIN;');
    expect(begin).toBeGreaterThan(-1);
    expect(lines.slice(begin + 1, begin + 1 + guard.length)).toEqual(guard);
    expect(lineageRemapBindingGuard("o'brien").join('\n')).toContain("'o''brien'");
  });
});

describe('AFLDB-ISSUE-257 A4.4 — the player_match_stats authority replay predicted before the swap (DB-free)', () => {
  const MK = '2025|1|2025-03-13|Richmond|Carlton';
  const PATH = 'players/P/P_Player.html';
  const IDENT = `afltables:${PATH}`;
  const rules = loadFitzroyProfileContinuityRules();
  const CONTINUITY: ContinuityRulesLoad = { ok: true, rules };
  const pms = (key: string, fieldGroup: string, payload: unknown): PromotionOverrideRow => ({
    entityType: 'player_match_stats', entityKey: key, fieldGroup,
    overrideValues: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
  const fields = (key: string, payload: Record<string, unknown>) => pms(key, 'match_sheet', payload);
  const lineup = (key: string, present: boolean) => pms(key, 'lineup', { present });
  const match = { matchKey: MK, id: 7, homeClubId: 1, awayClubId: 2 };
  const aft = (path: string, playerId: number | null, status = 'resolved', matchMethod = 'afltables_profile_url'): PromotionIdentityRow => ({
    sourceKey: 'afltables', externalId: path, playerId, status, matchMethod,
  });
  const manual = (token: string, playerId: number | null): PromotionIdentityRow => ({
    sourceKey: 'manual_admin_edit', externalId: token, playerId, status: 'resolved', matchMethod: 'manual_admin_edit',
  });
  const NO_PLAYERS = { binds: [], creates: [] };
  const run = (overrides: PromotionOverrideRow[], over: Partial<Parameters<typeof planPromotionPlayerMatchStatsReplay>[0]> = {}) =>
    planPromotionPlayerMatchStatsReplay({
      overrides, matches: [match], identities: [aft(PATH, 20)], players: NO_PLAYERS,
      clubIdBySlug: new Map([['richmond', 1], ['carlton', 2], ['geelong', 3]]),
      existingPairs: new Set([promotionPmsPairKey(7, 20)]), continuity: CONTINUITY, ...over,
    });
  const KEY = `${MK}|${IDENT}`;

  it('none: a PASS with zero counts and nothing read', () => {
    const r = run([]);
    expect(r).toEqual({ records: 0, keys: 0, resolved: 0, additions: 0, removals: 0, problems: [] });
    expect(playerMatchStatsReadsOfOverrides([], CONTINUITY)).toEqual({ records: 0, matchKeys: [], afltablesPaths: [], clubSlugs: [] });
    // other entity types are not this planner's
    expect(run([{ entityType: 'players', entityKey: 'manual_admin_edit:A', fieldGroup: 'identity', overrideValues: '{}' }]).records).toBe(0);
  });

  it('resolves: a field record on an existing row, a durable removal, and a durable addition all PASS', () => {
    const r = run([
      fields(KEY, { goals: 3, club_slug: 'richmond' }),
      lineup(`${MK}|afltables:players/Z/Z_Player.html`, false),
      lineup(`${MK}|afltables:players/Y/Y_Player.html`, true),
      fields(`${MK}|afltables:players/Y/Y_Player.html`, { club_slug: 'carlton', goals: 1 }),
    ], { identities: [aft(PATH, 20), aft('players/Z/Z_Player.html', 21), aft('players/Y/Y_Player.html', 22)] });
    expect(r.problems).toEqual([]);
    expect(r).toMatchObject({ records: 4, keys: 3, resolved: 3, additions: 1, removals: 1 });
  });

  it('an undecodable key, a missing match and an unreadable payload each fail naming the key', () => {
    expect(run([fields('no-separator', { goals: 1 })]).problems[0]).toContain('player_match_stats override no-separator');
    expect(run([fields(`${MK}|nosource:abc`, { goals: 1 })]).problems[0]).toContain('does not decode');
    const miss = run([fields(KEY, { goals: 1 })], { matches: [] });
    expect(miss.problems[0]).toContain(KEY);
    expect(miss.problems[0]).toContain('0 candidate matches');
    expect(run([fields(KEY, { goals: 1 })], { matches: [match, { ...match, id: 8 }] }).problems[0]).toContain('2 candidate matches');
    expect(run([fields(KEY, { surprise: 1 })]).problems[0]).toContain(`${KEY}: payload_unreadable`);
    expect(run([pms(KEY, 'match_sheet', '{not json')]).problems[0]).toContain('not valid JSON');
    expect(run([pms(KEY, 'other_group', { goals: 1 })]).problems[0]).toContain('unknown_field_group');
  });

  it('identity: unresolved, ambiguous, not accepted, and a token nobody holds all fail', () => {
    expect(run([fields(KEY, { goals: 1 })], { identities: [] }).problems[0]).toContain('(unresolved)');
    expect(run([fields(KEY, { goals: 1 })], { identities: [aft(PATH, 20), aft(PATH, 21)] }).problems[0]).toContain('(ambiguous)');
    // not an accepted afltables_profile_url row, or not an accepted status: no identity
    expect(run([fields(KEY, { goals: 1 })], { identities: [aft(PATH, 20, 'resolved', 'name_match')] }).problems[0]).toContain('(unresolved)');
    expect(run([fields(KEY, { goals: 1 })], { identities: [aft(PATH, 20, 'ambiguous')] }).problems[0]).toContain('(unresolved)');
    expect(run([fields(`${MK}|manual_admin_edit:T`, { goals: 1 })], { identities: [] }).problems[0]).toContain('(unresolved)');
    expect(run([fields(`${MK}|manual_admin_edit:T`, { goals: 1 })], { identities: [manual('T', 20)] }).problems).toEqual([]);
  });

  it('D-257-9 continuity: a pair on two players, or with a missing side, is refused; one player folds', () => {
    const [rule] = rules;
    const key = `${MK}|afltables:${rule.continuingUrl}`;
    const same = run([fields(key, { goals: 1 })], { identities: [aft(rule.continuingUrl, 20), aft(rule.renumberedUrl, 20)] });
    expect(same.problems).toEqual([]);
    const split = run([fields(key, { goals: 1 })], { identities: [aft(rule.continuingUrl, 20), aft(rule.renumberedUrl, 21)] });
    expect(split.problems[0]).toContain('(split');
    const missing = run([fields(key, { goals: 1 })], { identities: [aft(rule.continuingUrl, 20)] });
    expect(missing.problems[0]).toContain('(partner_missing');
    // the reads include every partner of a named path
    expect(playerMatchStatsReadsOfOverrides([fields(key, { goals: 1 })], CONTINUITY).afltablesPaths)
      .toEqual([rule.continuingUrl, rule.renumberedUrl].sort());
  });

  it('an unreadable continuity contract fails every authority-carrying key closed', () => {
    const r = run([fields(KEY, { goals: 1 })], { continuity: { ok: false, detail: 'contract missing' } });
    expect(r.problems[0]).toContain('profile-continuity contract is unreadable');
    expect(r.problems[0]).toContain(KEY);
  });

  it('club_slug must be exactly the match home or away club', () => {
    expect(run([fields(KEY, { club_slug: 'geelong' })]).problems[0]).toContain("not exactly the match's home or away club");
    expect(run([fields(KEY, { club_slug: 'nowhere' })]).problems[0]).toContain("not exactly the match's home or away club");
    expect(run([fields(KEY, { club_slug: 'carlton' })]).problems).toEqual([]);
  });

  it('two keys resolving to one (match, player) fail, naming the second', () => {
    const second = `${MK}|manual_admin_edit:T`;
    const r = run([fields(KEY, { goals: 1 }), fields(second, { goals: 2 })], { identities: [aft(PATH, 20), manual('T', 20)] });
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toContain(second);
    expect(r.problems[0]).toContain(`same (match, player) as ${KEY}`);
  });

  it('a field record needs a row or a durable addition carrying a club_slug', () => {
    const noRow = { existingPairs: new Set<string>() };
    expect(run([fields(KEY, { goals: 1 })], noRow).problems[0]).toContain('no durable addition behind it');
    expect(run([fields(KEY, { goals: 1 }), lineup(KEY, true)], noRow).problems[0]).toContain('carries no club_slug');
    expect(run([fields(KEY, { goals: 1, club_slug: 'richmond' }), lineup(KEY, true)], noRow).problems).toEqual([]);
    // a lineup-only addition has no club to create the row with
    expect(run([lineup(KEY, true)], noRow).problems[0]).toContain('carries no club_slug');
    // a removal needs no row; an inactive-only/empty set carries no authority and is skipped
    expect(run([lineup(KEY, false)], noRow).problems).toEqual([]);
  });

  it('a token the players replay BINDS resolves to the bound player; one it CREATES needs a durable addition', () => {
    const tok = `${MK}|manual_admin_edit:T`;
    const bound = run([fields(tok, { goals: 1 })], { players: { binds: [{ token: 'T', path: PATH, playerId: 20 }], creates: [] } });
    expect(bound.problems).toEqual([]);
    // unbound: the same record is unresolved
    expect(run([fields(tok, { goals: 1 })]).problems[0]).toContain('(unresolved)');
    // created: a not-yet-existing player holds the token AND its path, so no row can exist yet
    const created = { binds: [], creates: [{ token: 'T', path: 'players/N/N_Player.html' }] };
    expect(run([fields(tok, { goals: 1 })], { players: created }).problems[0]).toContain('no durable addition behind it');
    expect(run([fields(tok, { goals: 1, club_slug: 'richmond' }), lineup(tok, true)], { players: created }).problems).toEqual([]);
    expect(run([fields(`${MK}|afltables:players/N/N_Player.html`, { goals: 1, club_slug: 'richmond' }),
      lineup(`${MK}|afltables:players/N/N_Player.html`, true)], { players: created }).problems).toEqual([]);
  });

  describe('F-S8-01 (operator 2026-10-03): a manual token counts only when the A4.2 replay guarantees it', () => {
    const tok = `${MK}|manual_admin_edit:T`;
    const NEW = 'players/N/N_Player.html';
    const bindT = { binds: [{ token: 'T', path: PATH, playerId: 20 }], creates: [], problems: [] };
    const createT = { binds: [], creates: [{ token: 'T', path: NEW }], problems: [] };

    it('(1) token absent from the candidate before replay but guaranteed by A4.2 -> accepted', () => {
      // absent pre-replay: the candidate holds no manual_admin_edit:T identity
      expect(run([fields(tok, { goals: 1 })], { identities: [aft(PATH, 20)], players: bindT }).problems).toEqual([]);
    });

    it('(2) the same identity without a guaranteed player replay -> refused', () => {
      // not in the players replay plan at all
      expect(run([fields(tok, { goals: 1 })]).problems[0]).toContain('(unresolved)');
      // in the plan, but A4.2 has a STOP: neither a bind nor a create is guaranteed
      for (const plan of [bindT, createT]) {
        const r = run([fields(tok, { goals: 1, club_slug: 'richmond' }), lineup(tok, true)],
          { players: { ...plan, problems: ['manual_admin_edit:X: some A4.2 STOP'] } });
        expect(r.problems).toHaveLength(1);
        expect(r.problems[0]).toContain('(unresolved)');
        expect(r.problems[0]).toContain('A4.2 players replay that would register it has STOPs');
      }
      // the created player's AFL Tables path is not guaranteed either
      const viaPath = run([fields(`${MK}|afltables:${NEW}`, { goals: 1, club_slug: 'richmond' }), lineup(`${MK}|afltables:${NEW}`, true)],
        { players: { ...createT, problems: ['STOP'] } });
      expect(viaPath.problems[0]).toContain('has STOPs');
    });

    it('(3) field authority whose row must be re-created but with no covering durable addition -> refused', () => {
      const r = run([fields(tok, { goals: 1, club_slug: 'richmond' })], { players: createT });
      expect(r.problems).toHaveLength(1);
      expect(r.problems[0]).toContain('no durable addition behind it');
    });

    it('(4) player replay plus covering durable addition -> accepted and replayable', () => {
      const r = run([fields(tok, { goals: 1, club_slug: 'richmond' }), lineup(tok, true)], { players: createT });
      expect(r.problems).toEqual([]);
      expect(r).toMatchObject({ records: 2, keys: 1, resolved: 1, additions: 1, removals: 0 });
    });
  });

  it('every offending key is named in one run', () => {
    const r = run([fields('bad', { goals: 1 }), fields(`${MK}|manual_admin_edit:U`, { goals: 1 }), fields(KEY, { goals: 1 })]);
    expect(r.problems).toHaveLength(2);
    expect(r.keys).toBe(3);
  });

  it('F2 (ISSUE-252) names the match half of an ISSUE-257 key, decoded at the last separator', () => {
    expect(overrideMatchKeyOf('player_match_stats', KEY)).toBe(MK);
    expect(overrideMatchKeyOf('player_match_stats', `${MK}|manual_admin_edit:T`)).toBe(MK);
    expect(overrideMatchKeyOf('player_match_stats', 'no-separator')).toBeNull();
    expect(overrideMatchKeyOf('player_match_stats', `${MK}|bogus:T`)).toBeNull();
    expect(F2_OVERRIDES_SQL).toContain("'player_match_stats'");
    expect(F2_COUNT_SQL).toContain("'player_match_stats'");
  });

  // --- the gate ---------------------------------------------------------------------------------

  type Fake = { overrides: PromotionOverrideRow[]; log: string[]; rows: Set<string>; };
  const fakeQ = (f: Fake): Query => async (text, params = []) => {
    f.log.push(text);
    if (text === PROMOTION_REPLAY_OVERRIDES_SQL) return f.overrides.map((o) => ({ ...o }));
    if (text === PROMOTION_REPLAY_IDENTITIES_SQL) return [];
    if (text === PROMOTION_REPLAY_MAX_SEASON_SQL) return [{ maxSeason: 2025 }];
    if (text === PROMOTION_REPLAY_PMS_MATCHES_SQL) {
      return (params[0] as string[]).includes(MK) ? [{ matchKey: MK, id: 7, homeClubId: 1, awayClubId: 2 }] : [];
    }
    if (text === PROMOTION_REPLAY_PMS_IDENTITIES_SQL) {
      return (params[0] as string[]).includes(PATH)
        ? [{ sourceKey: 'afltables', externalId: PATH, playerId: 20, status: 'resolved', matchMethod: 'afltables_profile_url' }] : [];
    }
    if (text === PROMOTION_REPLAY_PMS_CLUBS_SQL) return [{ slug: 'richmond', id: 1 }];
    if (text === PROMOTION_REPLAY_PMS_ROWS_SQL) {
      return [...f.rows].map((p) => ({ matchId: 7, playerId: Number(p) }));
    }
    throw new Error(`fake database: unexpected SQL ${text}`);
  };

  it('the gate with no player_match_stats record PASSes with zero counts and reads nothing new', async () => {
    const f: Fake = { overrides: [], log: [], rows: new Set() };
    const report = new Report();
    const out = await gateOverrideReplayTargets({ overrides: fakeQ(f), candidate: fakeQ(f) }, { overrides: 'o', candidate: 'c' }, report);
    expect(out.playerMatchStats.records).toBe(0);
    const gate = report.results.find((r) => r.gate.includes('A4.4'))!;
    expect(gate.verdict).toBe('PASS');
    expect(f.log.filter((t) => t.includes('player_match_stats')).length).toBe(1); // the overrides read only
    expect(f.log).not.toContain(PROMOTION_REPLAY_PMS_MATCHES_SQL);
  });

  it('the gate reads the candidate narrowly and PASSes a resolving record; a failure is a FAIL naming the key', async () => {
    const f: Fake = { overrides: [fields(KEY, { goals: 2, club_slug: 'richmond' })], log: [], rows: new Set(['20']) };
    const report = new Report();
    const out = await gateOverrideReplayTargets({ overrides: fakeQ(f), candidate: fakeQ(f) }, { overrides: 'o', candidate: 'c' }, report);
    expect(out.playerMatchStats).toMatchObject({ records: 1, resolved: 1, problems: [] });
    for (const sql of [PROMOTION_REPLAY_PMS_MATCHES_SQL, PROMOTION_REPLAY_PMS_IDENTITIES_SQL,
      PROMOTION_REPLAY_PMS_CLUBS_SQL, PROMOTION_REPLAY_PMS_ROWS_SQL]) {
      expect(f.log).toContain(sql);
      expect(sql).toMatch(/\$1::(text|int)\[\]/);
      expect(sql).not.toMatch(/\bLIKE\b|display_name|full_name/i);
    }
    expect(report.results.find((r) => r.gate.includes('A4.4'))!.verdict).toBe('PASS');

    const bad: Fake = { overrides: [fields(KEY, { goals: 2 })], log: [], rows: new Set() };
    const badReport = new Report();
    await gateOverrideReplayTargets({ overrides: fakeQ(bad), candidate: fakeQ(bad) }, { overrides: 'o', candidate: 'c' }, badReport);
    const gate = badReport.results.find((r) => r.gate.includes('A4.4'))!;
    expect(gate.verdict).toBe('FAIL');
    expect(gate.lines.join('\n')).toContain(`STOP player_match_stats override ${KEY}`);
    expect(badReport.failed).toBe(true);
  });

  it('A4.4 is wired through the shared gate (both phases) and the convergence rehearsal counts the type', () => {
    const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    expect(source).toContain('gateOverrideReplayTargets({ overrides: old.q, candidate: conn.q }');
    expect(source).toContain('gateOverrideReplayTargets({ overrides: conn.q, candidate: conn.q }');
    expect(source).toContain('(AFLDB-ISSUE-257 A4.4)');
    expect(PROMOTION_REPLAY_OVERRIDES_SQL).toContain("'player_match_stats'");
    const rehearsal = readFileSync(join(REPO, 'tools', 'db', 'promotion-convergence-rehearsal.ts'), 'utf8');
    expect(rehearsal).toContain("entity_type IN ('players', 'matches', 'match_coaches', 'player_match_stats')");
    expect(ACCEPTANCE_CHECKLIST.join('\n')).toMatch(/player_match_stats replay \(AFLDB-ISSUE-257\)[^]*AFTER players and matches[^]*BEFORE rebuild_derived\.py/);
  });
});

/**
 * AFLDB-ISSUE-242 — manual player registration token convergence at the promotion boundary. A
 * `manual_admin_edit` token is minted per database, so the same person registered on the
 * candidate's source and on the target carries two tokens; ISSUE-237 A4.2 (B4) correctly STOPs
 * that state unchanged. These cases drive the convergence planner, the SQL it adds to the step-2c
 * remap transaction, the restored and candidate gates, and the final state through the ISSUE-245
 * capture rule (`registrationsFromLive`) and `readManualPlayerToken`. DB-free.
 */
describe('AFLDB-ISSUE-242 — manual registration token convergence (DB-free)', () => {
  const P = 'players/P/P_Player.html';
  const Q = 'players/Q/Q_Player.html';
  const CAND = 'afldb_dev_candidate_20260925-120000';
  const record = (token: string, path: string | null): PromotionOverrideRow => ({
    entityType: 'players', entityKey: `manual_admin_edit:${token}`, fieldGroup: 'identity',
    overrideValues: JSON.stringify({ display_name: 'Registered Player', ...(path === null ? {} : { afltables_profile_path: path }) }),
  });
  const manual = (token: string, playerId: number | null, status = 'resolved'): PromotionIdentityRow => ({
    sourceKey: 'manual_admin_edit', externalId: token, playerId, status, matchMethod: 'manual_admin_edit',
  });
  const aft = (path: string, playerId: number | null, status = 'resolved'): PromotionIdentityRow => ({
    sourceKey: 'afltables', externalId: path, playerId, status, matchMethod: 'afltables_profile_url',
  });
  const converge = (overrides: PromotionOverrideRow[], candidate: PromotionIdentityRow[], target: PromotionIdentityRow[] = []) =>
    planManualIdentityConvergence({ overrides, candidate, target });
  /** What --phase restored decides: the convergence, the candidate after 2c, and the replay predicted over it. */
  const predict = (overrides: PromotionOverrideRow[], candidate: PromotionIdentityRow[], target: PromotionIdentityRow[] = []) => {
    const c = converge(overrides, candidate, target);
    const state = applyManualIdentityConvergence(candidate, c.entries);
    return { c, state, replay: planPromotionPlayersReplay({ overrides, candidate: state }) };
  };
  /** The post-swap replay's identity writes (binds; creates as fresh ids): the promoted state. */
  const afterReplay = (state: PromotionIdentityRow[], replay: ReturnType<typeof planPromotionPlayersReplay>) => {
    const out = [...state, ...replay.binds.map((b) => manual(b.token, b.playerId))];
    replay.creates.forEach((c, i) => {
      out.push(manual(c.token, 5000 + i));
      if (c.path !== null) out.push(aft(c.path, 5000 + i));
    });
    return out;
  };
  const live = (overrides: PromotionOverrideRow[], ids: PromotionIdentityRow[]): LiveRegistrationState => ({
    overrides: overrides.filter((o) => o.entityType === 'players').map((o) => ({
      entityKey: o.entityKey, fieldGroup: o.fieldGroup, isActive: true, overrideValues: o.overrideValues,
      createdAt: '2026-09-25T00:00:00.000000Z', updatedAt: '2026-09-25T00:00:00.000000Z',
      adminUserId: 7, adminEmail: 'owner@afldb.example', adminRole: 'super_admin',
    })),
    corrections: [],
    manualIdentities: ids.filter((i) => i.sourceKey === 'manual_admin_edit')
      .map(({ externalId, playerId, status, matchMethod }) => ({ externalId, playerId, status, matchMethod })),
    afltablesIdentities: ids.filter((i) => i.sourceKey === 'afltables')
      .map(({ externalId, playerId, status, matchMethod }) => ({ externalId, playerId, status, matchMethod })),
  });
  /** `readManualPlayerToken` over an identity set: the tagged template's one value is the player id. */
  const tokenOf = (ids: PromotionIdentityRow[], playerId: number) => readManualPlayerToken((async (_: TemplateStringsArray, id: number) => ids
    .filter((r) => r.sourceKey === 'manual_admin_edit' && r.playerId === id && ['unique', 'resolved'].includes(r.status))
    .map((r) => ({ externalId: r.externalId }))
    .sort((a, b) => (a.externalId < b.externalId ? -1 : 1))) as unknown as TransactionSql, playerId);

  // --- the ten identity cases ----------------------------------------------------------------

  it('(1) same path, same token: nothing to converge; the replay finds it present', () => {
    const { c, replay } = predict([record('A', P)], [manual('A', 20), aft(P, 20)]);
    expect(c).toEqual({ entries: [], problems: [] });
    expect(replay.present).toEqual([{ token: 'A', path: P, playerId: 20 }]);
    expect(replay.problems).toEqual([]);
  });

  it('(2) same path, different token: rebind -- the candidate token retires, the TARGET token binds to the same player', async () => {
    const overrides = [record('A', P)];
    const { c, state, replay } = predict(overrides, [manual('B', 20), aft(P, 20)]);
    expect(c.problems).toEqual([]);
    expect(c.entries).toEqual([{ kind: 'rebind', path: P, candidateToken: 'B', targetToken: 'A', playerId: 20 }]);
    // no second player, no unbacked token: one manual identity, the target's, on the path's player
    expect(state.filter((r) => r.sourceKey === 'manual_admin_edit')).toEqual([manual('A', 20)]);
    expect(replay).toMatchObject({ present: [{ token: 'A', path: P, playerId: 20 }], binds: [], creates: [], candidateOnlyTokens: [], problems: [] });
    const promoted = afterReplay(state, replay);
    expect(registrationsFromLive(live(overrides, promoted))).toMatchObject({ problems: [], registrations: [{ token: 'A', playerId: 20 }] });
    expect(await tokenOf(promoted, 20)).toBe('A');
  });

  it('(3) candidate P + token, target holds P with NO registration: retire -- the player stays owned by P, no token', async () => {
    const { c, state, replay } = predict([], [manual('B', 20), aft(P, 20)], [aft(P, 900, 'unique')]);
    expect(c.entries).toEqual([{ kind: 'retire', path: P, candidateToken: 'B', targetToken: null, playerId: 20 }]);
    expect(state).toEqual([aft(P, 20)]);
    expect(replay.problems).toEqual([]);
    expect(replay.candidateOnlyTokens).toEqual([]);
    const promoted = afterReplay(state, replay);
    expect(registrationsFromLive(live([], promoted))).toEqual({ registrations: [], problems: [] });
    expect(await tokenOf(promoted, 20)).toBeNull();
  });

  it('(3) retire needs the target to PROVE P source-owned: unaccepted, ambiguous or token-carrying holders STOP', () => {
    const candidate = [manual('B', 20), aft(P, 20)];
    expect(converge([], candidate, [aft(P, 900, 'ambiguous')]).problems[0]).toContain('does not prove the person source-owned');
    expect(converge([], candidate, [aft(P, 900), aft(P, 901)]).problems[0]).toContain('does not prove the person source-owned');
    // the target's holder carries a token that no active creation record names with P
    expect(converge([], candidate, [aft(P, 900), manual('Z', 900)]).problems[0])
      .toContain('the target registration state is itself unsupported');
    for (const target of [[aft(P, 900, 'ambiguous')], [aft(P, 900), manual('Z', 900)]]) {
      expect(converge([], candidate, target).entries).toEqual([]);
    }
  });

  it('(4) target P + token, candidate P with no token: nothing to converge; the replay binds the TARGET token', async () => {
    const overrides = [record('A', P)];
    const { c, state, replay } = predict(overrides, [aft(P, 20)]);
    expect(c).toEqual({ entries: [], problems: [] });
    expect(replay.binds).toEqual([{ token: 'A', path: P, playerId: 20 }]);
    const promoted = afterReplay(state, replay);
    expect(registrationsFromLive(live(overrides, promoted)).problems).toEqual([]);
    expect(await tokenOf(promoted, 20)).toBe('A');
  });

  it('(5) same token, different path: STOP -- never converged', () => {
    const { c, replay } = predict([record('A', P)], [manual('A', 20), aft(Q, 20)]);
    expect(c.entries).toEqual([]);
    expect(replay.problems[0]).toContain('same token, different path');
    // the target token for P is already held by ANOTHER candidate player than P's
    const held = converge([record('A', P)], [manual('B', 20), aft(P, 20), manual('A', 21), aft(Q, 21)]);
    expect(held.entries).toEqual([]);
    expect(held.problems[0]).toContain('already held by candidate player(s) 21; same token, different person');
  });

  it('(6) two target tokens converging on one candidate player: STOP -- no rule proves one survivor', () => {
    // the candidate-token player holds both paths the two records name
    const r = predict([record('A1', P), record('A2', Q)], [manual('B', 20), aft(P, 20), aft(Q, 20)]);
    expect(r.c.entries).toEqual([]);
    expect(r.c.problems[0]).toContain('holds 2 AFL Tables profile paths');
    expect(r.replay.problems.some((p) => p.includes('different token, same path'))).toBe(true);
    // with no candidate token at all, the replay planner's own convergence STOP still holds
    expect(predict([record('A1', P), record('A2', Q)], [aft(P, 20), aft(Q, 20)]).replay.problems
      .some((p) => p.includes('converges on candidate player 20'))).toBe(true);
    // two target records naming the same path
    const twin = converge([record('A1', P), record('A2', P)], [manual('B', 20), aft(P, 20)]);
    expect(twin.problems[0]).toContain('named by 2 target creation records');
    // one candidate player carrying two candidate-only tokens
    expect(converge([record('A', P)], [manual('B', 20), manual('C', 20), aft(P, 20)]).problems[0])
      .toContain('one person with two tokens has no single survivor');
  });

  it('(7) ambiguous AFL Tables path in the candidate: STOP', () => {
    const r = converge([record('A', P)], [manual('B', 20), aft(P, 20), aft(P, 21)]);
    expect(r.entries).toEqual([]);
    expect(r.problems[0]).toContain('also held elsewhere in the candidate');
  });

  it('(8) unaccepted / non-unique AFL Tables identity: STOP', () => {
    // the candidate player's only path row is not accepted: no lineage key at all
    expect(converge([record('A', P)], [manual('B', 20), aft(P, 20, 'ambiguous')]).problems[0])
      .toContain('holds no accepted AFL Tables profile path');
    // an accepted row on the player, but another row for the same path is unaccepted
    expect(converge([record('A', P)], [manual('B', 20), aft(P, 20), aft(P, null, 'unmatched')]).problems[0])
      .toContain('not an accepted afltables_profile_url identity');
    // the candidate token row itself is not accepted and player-linked
    expect(converge([], [manual('B', 20, 'ambiguous'), aft(P, 20)], [aft(P, 900)]).problems[0])
      .toContain('not one accepted, player-linked identity row');
  });

  it('(9) manual-only players: a candidate one with no path STOPs; a target one keeps its own token contract', () => {
    // candidate-only manual-only token: no durable cross-database identity, and no name is read
    const r = predict([record('A', null)], [manual('B', 20)]);
    expect(r.c.entries).toEqual([]);
    expect(r.c.problems[0]).toContain('no durable cross-database identity; a manual-only player is never matched by name');
    expect(r.replay.problems.some((p) => p.includes('candidate manual_admin_edit:B (candidate player 20) has no target creation record'))).toBe(true);
    // a target manual-only registration is its own identity: present when the candidate holds it,
    // re-created by the replay when it does not -- no cross-database match is made either way
    expect(predict([record('A', null)], [manual('A', 20)]).replay).toMatchObject({ present: [{ token: 'A', path: null, playerId: 20 }], problems: [] });
    expect(predict([record('A', null)], []).replay).toMatchObject({ creates: [{ token: 'A', path: null }], problems: [] });
  });

  it('(10) missing candidate player: the target registration re-creates it through the production replay contract', () => {
    const { c, replay } = predict([record('A', P)], []);
    expect(c).toEqual({ entries: [], problems: [] });
    expect(replay).toMatchObject({ creates: [{ token: 'A', path: P }], problems: [] });
    // still fail-closed when the path IS in the candidate but not bindable
    expect(predict([record('A', P)], [aft(P, 20, 'ambiguous')]).replay.problems[0]).toContain('not an accepted afltables_profile_url row');
  });

  it('candidate-only orphan token: the target neither records nor holds P -- STOP, never retired', () => {
    const { c, replay } = predict([], [manual('B', 20), aft(P, 20)], []);
    expect(c.entries).toEqual([]);
    expect(c.problems[0]).toContain('the target neither records a registration for players/P/P_Player.html nor holds it');
    expect(replay.candidateOnlyTokens).toEqual([{ token: 'B', playerId: 20 }]);
    // the planner never reads the target for a player it has no reason to converge
    expect(convergencePathsToRead({ overrides: [record('B', P)], candidate: [manual('B', 20), aft(P, 20)] })).toEqual([]);
    expect(convergencePathsToRead({ overrides: [], candidate: [manual('B', 20), aft(P, 20), aft(Q, 21)] })).toEqual([P]);
  });

  it('a token or path carrying a control character is refused before it can reach the remap file', () => {
    expect(converge([], [manual('B\nDROP', 20), aft(P, 20)], [aft(P, 900)]).problems[0]).toContain('control character');
    expect(converge([], [manual('B', 20), aft('players/P/P\n.html', 20)], [aft('players/P/P\n.html', 900)]).problems[0])
      .toContain('control character');
  });

  // --- retry / idempotence -------------------------------------------------------------------

  it('retry: planning, applying and generating are deterministic and idempotent; a converged state plans nothing', () => {
    const overrides = [record('A', P)];
    const candidate = [aft(Q, 21), manual('C', 21), aft(P, 20), manual('B', 20)];
    const target = [aft(Q, 900, 'unique')];
    const first = converge(overrides, candidate, target);
    expect(first.problems).toEqual([]);
    // same answer on a retried candidate preparation, whatever order the rows are read in
    expect(converge(overrides, [...candidate].reverse(), target)).toEqual(first);
    expect(first.entries.map((e) => e.candidateToken)).toEqual(['B', 'C']);
    const once = applyManualIdentityConvergence(candidate, first.entries);
    expect(applyManualIdentityConvergence(once, first.entries)).toEqual(once);
    // no extra token on retry: exactly one manual identity, the target's
    expect(once.filter((r) => r.sourceKey === 'manual_admin_edit')).toEqual([manual('A', 20)]);
    // the converged state needs nothing further, and the next promotion from it plans nothing either
    expect(converge(overrides, once, target)).toEqual({ entries: [], problems: [] });
    expect(converge(overrides, once, once)).toEqual({ entries: [], problems: [] });
    expect(manualIdentityConvergenceSql(first.entries)).toEqual(manualIdentityConvergenceSql(converge(overrides, candidate, target).entries));
  });

  it('the SQL: guarded writes, a rebind in ONE statement, no ON CONFLICT, a final-state assertion, inside the remap transaction', () => {
    const entries: ManualIdentityConvergenceEntry[] = [
      { kind: 'rebind', path: P, candidateToken: 'B', targetToken: 'A', playerId: 20 },
      { kind: 'retire', path: "players/O/O'Brien.html", candidateToken: 'C', targetToken: null, playerId: 21 },
    ];
    const sql = lineageRemapSql({ candidate: CAND, oldDatabase: 'afldb_dev', environment: 'dev', plans: [], convergence: entries });
    const lines = sql.split('\n');
    const at = (needle: string) => lines.findIndex((l) => l.startsWith(needle));
    const begin = at('BEGIN;');
    const guard = at('DO $bind$ BEGIN');
    const rebind = at('WITH retired AS (DELETE FROM "public"."external_identities"');
    const retire = at('DELETE FROM "public"."external_identities"');
    const assertAt = at('DO $converge$ BEGIN');
    const commit = at('COMMIT;');
    expect(begin).toBeGreaterThan(-1);
    expect([begin, guard, rebind, retire, assertAt, commit]).toEqual([...[begin, guard, rebind, retire, assertAt, commit]].sort((a, b) => a - b));
    expect(new Set([begin, guard, rebind, retire, assertAt, commit]).size).toBe(6);
    const section = lines.slice(rebind, commit).join('\n');
    // the rebind's INSERT reads ONLY the row its DELETE retired: a re-run inserts nothing
    expect(lines[rebind]).toContain("e.external_id = 'B' AND e.player_id = 20");
    expect(lines[rebind]).toContain("a.player_id = 20 AND a.external_id = 'players/P/P_Player.html'");
    expect(lines[rebind]).toContain('RETURNING e.player_id, e.external_name)');
    expect(lines[rebind + 2]).toMatch(/^SELECT .*'A', r\.external_name, r\.player_id, 'resolved', 0, 'manual_admin_edit', .* FROM retired r;$/);
    expect(lines[retire]).toContain("e.external_id = 'C' AND e.player_id = 21");
    expect(lines[retire]).toContain("'players/O/O''Brien.html'");
    expect(section).not.toMatch(/ON CONFLICT/i);
    // the final state is asserted per entry, and over the whole manual set, before COMMIT
    expect(section.match(/RAISE EXCEPTION 'AFLDB-ISSUE-242: (rebind|retire) of/g)).toHaveLength(2);
    expect(section).toContain("= ARRAY['A']::text[]");
    expect(section).toContain("o.entity_key = 'manual_admin_edit:A' AND o.override_values->>'afltables_profile_path' = 'players/P/P_Player.html') = 1");
    expect(section).toContain("= '{}'::text[]");
    expect(section).toContain('a manual_admin_edit identity has no single active creation record after convergence');
    expect(section).toContain('a player carries more than one manual_admin_edit identity after convergence');
    // no name is read or written by the convergence, and the structural remap guard still holds
    expect(section).not.toMatch(/display_name|search_name|given_name|surname/i);
    expect(lineageRemapProblems(sql, [], 'dev')).toEqual([]);
    // nothing converged: the file is byte-for-byte the ISSUE-237 file
    expect(lineageRemapSql({ candidate: CAND, oldDatabase: 'afldb_dev', environment: 'dev', plans: [], convergence: [] }))
      .toBe(lineageRemapSql({ candidate: CAND, oldDatabase: 'afldb_dev', environment: 'dev', plans: [] }));
    expect(manualIdentityConvergenceSql([])).toEqual([]);
  });

  it('the remap step the convergence rides exists in the DEV plan, after the reinstated data_overrides', () => {
    const plan = reinstatePlan({ candidate: CAND, oldDatabase: 'afldb_dev', environment: 'dev',
      preCutoverDump: '/home/arm/backups/afldb/pre.dump', rebuiltDump: '/home/arm/afldb_test_rebuilt.dump' });
    const remap = plan.indexOf('-f "$LINEAGE_REMAP_SQL"');
    expect(remap).toBeGreaterThan(-1);
    expect(plan.indexOf('--table=data_overrides ')).toBeGreaterThan(-1);
    expect(plan.indexOf('--table=data_overrides ')).toBeLessThan(remap);
    expect(plan.lastIndexOf('db:promotion:check -- --phase candidate')).toBeGreaterThan(remap);
  });

  // --- the gates -----------------------------------------------------------------------------

  type Db = { overrides?: PromotionOverrideRow[]; identities?: PromotionIdentityRow[]; log: string[] };
  const db = (s: Db): Query => async (text, params = []) => {
    s.log.push(text);
    const ids = s.identities ?? [];
    const out = (rows: PromotionIdentityRow[]) => rows.map((i) => ({ ...i, playerId: i.playerId === null ? null : String(i.playerId) }));
    if (text === PROMOTION_REPLAY_OVERRIDES_SQL) return (s.overrides ?? []).map((o) => ({ ...o }));
    if (text === PROMOTION_REPLAY_IDENTITIES_SQL) {
      const [keys, xs] = params as [string[], string[]];
      return out(ids.filter((i) => i.sourceKey === 'manual_admin_edit'
        || keys.some((k, n) => k === i.sourceKey && xs[n] === i.externalId)
        || (i.sourceKey === 'afltables' && ids.some((m) => m.sourceKey === 'manual_admin_edit' && m.playerId === i.playerId))));
    }
    if (text === PROMOTION_CONVERGENCE_TARGET_IDENTITIES_SQL) {
      const paths = params[0] as string[];
      const holders = new Set(ids.filter((i) => i.sourceKey === 'afltables' && paths.includes(i.externalId) && i.playerId !== null)
        .map((i) => i.playerId));
      return out(ids.filter((i) => (i.sourceKey === 'afltables' && paths.includes(i.externalId))
        || (i.sourceKey === 'manual_admin_edit' && holders.has(i.playerId))));
    }
    if (text === PROMOTION_REPLAY_MAX_SEASON_SQL) return [{ maxSeason: 2025 }];
    if (text === PROMOTION_REPLAY_PLAYER_CHECKS_SQL) {
      return (params[0] as number[]).map((playerId) => ({
        playerId, hasDob: false, dobConfidence: 'unknown', birthYearMin: null, birthYearMax: null,
      }));
    }
    throw new Error(`fake database: unexpected SQL ${text}`);
  };
  const restored = async (target: Db, candidate: Db) => {
    const report = new Report();
    const out = await gateOverrideReplayTargets({ overrides: db(target), candidate: db(candidate) },
      { overrides: 'target afldb_dev', candidate: `candidate ${CAND}` }, report, { target: db(target), role: 'target afldb_dev' });
    return { report, out };
  };
  const candidatePhase = async (both: Db) => {
    const report = new Report();
    const out = await gateOverrideReplayTargets({ overrides: db(both), candidate: db(both) },
      { overrides: `candidate ${CAND} (reinstated)`, candidate: `candidate ${CAND}` }, report);
    return { report, out };
  };

  let dir: string;
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    dir = mkdtempSync(join(tmpdir(), 'afldb-issue242-'));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it('B4 (restored): the benign same-path / different-token case now PASSES, and its convergence reaches the remap file', async () => {
    const target: Db = { overrides: [record('A', P)], identities: [manual('A', 900), aft(P, 900)], log: [] };
    const candidate: Db = { identities: [manual('B', 20), aft(P, 20)], log: [] };
    const { report, out } = await restored(target, candidate);
    expect(report.failed).toBe(false);
    expect(report.results.map((r) => r.gate)).toEqual([
      'manual player registration token convergence planned (AFLDB-ISSUE-242)',
      'data_overrides players replay predicted on the candidate (AFLDB-ISSUE-237 A4.2)',
      'data_overrides match-keyed replay targets exist in the candidate (AFLDB-ISSUE-237 A4.3)',
      'data_overrides player_match_stats replay predicted on the candidate (AFLDB-ISSUE-257 A4.4)',
    ]);
    expect(out.convergence.entries).toEqual([{ kind: 'rebind', path: P, candidateToken: 'B', targetToken: 'A', playerId: 20 }]);
    expect(out.players.present).toEqual([{ token: 'A', path: P, playerId: 20 }]);
    // the candidate is never asked for the target's identities, nor the target for the candidate's
    expect(candidate.log).not.toContain(PROMOTION_CONVERGENCE_TARGET_IDENTITIES_SQL);
    expect(target.log).not.toContain(PROMOTION_REPLAY_IDENTITIES_SQL);
    // published only because every gate passed, and it carries the convergence
    const file = join(dir, 'remap.sql');
    publishRestoredLineageRemap(file, lineageRemapSql({ candidate: CAND, oldDatabase: 'afldb_dev', environment: 'dev', plans: [],
      convergence: out.convergence.entries }), report);
    expect(readFileSync(file, 'utf8')).toContain('-- AFLDB-ISSUE-242 — manual player registration token convergence.');
  });

  it('B4 (restored): the retire case reads the target\'s identities for P only', async () => {
    const target: Db = { identities: [aft(P, 900, 'unique'), aft(Q, 901)], log: [] };
    const candidate: Db = { identities: [manual('B', 20), aft(P, 20)], log: [] };
    const { report, out } = await restored(target, candidate);
    expect(report.failed).toBe(false);
    expect(out.convergence.entries).toEqual([{ kind: 'retire', path: P, candidateToken: 'B', targetToken: null, playerId: 20 }]);
    expect(target.log).toContain(PROMOTION_CONVERGENCE_TARGET_IDENTITIES_SQL);
  });

  it('B4 (restored): contradictory and unsupported cases still STOP before the swap, and publish no remap file', async () => {
    const cases: [PromotionOverrideRow[], PromotionIdentityRow[], PromotionIdentityRow[], string][] = [
      [[record('A', P)], [manual('A', 20), aft(Q, 20)], [], 'same token, different path'],
      [[record('A1', P), record('A2', Q)], [manual('B', 20), aft(P, 20), aft(Q, 20)], [], 'holds 2 AFL Tables profile paths'],
      [[record('A', P)], [manual('B', 20), aft(P, 20), aft(P, 21)], [], 'also held elsewhere in the candidate'],
      [[record('A', P)], [manual('B', 20), aft(P, 20, 'ambiguous')], [], 'holds no accepted AFL Tables profile path'],
      [[], [manual('B', 20)], [], 'no durable cross-database identity'],
      [[], [manual('B', 20), aft(P, 20)], [], 'the target neither records a registration'],
    ];
    for (const [overrides, candidateIds, targetIds, expected] of cases) {
      const { report, out } = await restored({ overrides, identities: targetIds, log: [] }, { identities: candidateIds, log: [] });
      expect(report.failed, expected).toBe(true);
      expect([...out.convergence.problems, ...out.players.problems].some((p) => p.includes(expected)), expected).toBe(true);
      const file = join(dir, `remap-${expected.length}.sql`);
      publishRestoredLineageRemap(file, lineageRemapSql({ candidate: CAND, oldDatabase: 'afldb_dev', environment: 'dev', plans: [],
        convergence: out.convergence.entries }), report);
      expect(readdirSync(dir)).toEqual([]);
    }
  });

  it('B4 (candidate): after step 2c the converged candidate PASSES; without it the token is the unchanged A4.2 STOP', async () => {
    const overrides = [record('A', P)];
    const before = [manual('B', 20), aft(P, 20)];
    const entries = converge(overrides, before).entries;
    const converged = await candidatePhase({ overrides, identities: applyManualIdentityConvergence(before, entries), log: [] });
    expect(converged.report.failed).toBe(false);
    expect(converged.out.players.present).toEqual([{ token: 'A', path: P, playerId: 20 }]);
    // the candidate phase plans nothing: it never reads a target, and converges nothing itself
    expect(converged.out.convergence).toEqual({ entries: [], problems: [] });
    const skipped = await candidatePhase({ overrides, identities: before, log: [] });
    expect(skipped.report.failed).toBe(true);
    expect(skipped.out.players.problems[0]).toContain('different token, same path');
    expect(skipped.out.players.problems[1]).toContain('candidate manual_admin_edit:B (candidate player 20) has no target creation record');
    // a retired-but-not-applied token is the candidate-only STOP at this phase too
    const retired = await candidatePhase({ overrides: [], identities: [manual('B', 20), aft(P, 20)], log: [] });
    expect(retired.report.failed).toBe(true);
  });

  it('scales to a whole registration set with no per-player rule: every token converges, the final state is capturable', async () => {
    const n = 92;
    const path = (i: number) => `players/X/Player_${i}.html`;
    const half = Math.floor(n / 2);
    const overrides = Array.from({ length: half }, (_, i) => record(`dev-${i}`, path(i)));
    const candidateIds = Array.from({ length: n }, (_, i) => [manual(`cand-${i}`, 100 + i), aft(path(i), 100 + i)]).flat();
    const targetIds = Array.from({ length: n - half }, (_, i) => aft(path(half + i), 9000 + i, 'unique'));
    const { report, out } = await restored({ overrides, identities: targetIds, log: [] }, { identities: candidateIds, log: [] });
    expect(report.failed).toBe(false);
    expect(out.convergence.entries.filter((e) => e.kind === 'rebind')).toHaveLength(half);
    expect(out.convergence.entries.filter((e) => e.kind === 'retire')).toHaveLength(n - half);
    const state = applyManualIdentityConvergence(candidateIds, out.convergence.entries);
    const replay = planPromotionPlayersReplay({ overrides, candidate: state });
    expect(replay.present).toHaveLength(half);
    const promoted = afterReplay(state, replay);
    const capture = registrationsFromLive(live(overrides, promoted));
    expect(capture.problems).toEqual([]);
    expect(capture.registrations.map((r) => r.token).sort()).toEqual(overrides.map((o) => o.entityKey.slice('manual_admin_edit:'.length)).sort());
    expect(await tokenOf(promoted, 100)).toBe('dev-0');
    expect(await tokenOf(promoted, 100 + n - 1)).toBeNull();
    // idempotent: the next promotion from this state converges nothing
    expect(converge(overrides, promoted, promoted)).toEqual({ entries: [], problems: [] });
  });

  it('the restored phase plans the convergence BEFORE the lineage gate that writes it; the candidate phase plans none', () => {
    const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    const main = source.slice(source.indexOf('async function main('));
    const restoredBranch = main.slice(main.indexOf("if (phase === 'restored') {"), main.indexOf('if (opts.compare)'));
    const gateAt = restoredBranch.indexOf('gateOverrideReplayTargets({ overrides: old.q, candidate: conn.q }');
    expect(gateAt).toBeGreaterThan(-1);
    expect(restoredBranch).toContain("{ target: old.q, role: `target ${opts.oldDatabase}` }");
    expect(restoredBranch.indexOf('gateLineageIdentity(')).toBeGreaterThan(gateAt);
    expect(restoredBranch).toContain('replay.convergence.entries');
    const candidateBranch = main.slice(main.indexOf("if (phase === 'candidate') {"), main.indexOf('let aflApiTargetCensus'));
    expect(candidateBranch).toContain('gateOverrideReplayTargets({ overrides: conn.q, candidate: conn.q }');
    expect(candidateBranch).not.toContain('target:');
  });
});

describe('AFLDB-ISSUE-242 — code_test_db convergence rehearsal harness (DB-free)', () => {
  it('writes only with --acknowledge code_test_db, and run needs an evidence directory', () => {
    expect(() => parseConvergenceRehearsalArgs(['run', '--out', 'x'])).toThrow(ConvergenceRehearsalRefused);
    expect(() => parseConvergenceRehearsalArgs(['run', '--acknowledge', 'afldb_test', '--out', 'x'])).toThrow(/--acknowledge code_test_db/);
    expect(() => parseConvergenceRehearsalArgs(['teardown', '--acknowledge', 'afldb_dev'])).toThrow(ConvergenceRehearsalRefused);
    expect(() => parseConvergenceRehearsalArgs(['run', '--acknowledge', 'code_test_db'])).toThrow(/--out/);
    expect(() => parseConvergenceRehearsalArgs(['run', '--acknowledge', 'code_test_db', '--out', 'x', '--scale', '0'])).toThrow(/--scale/);
    expect(() => parseConvergenceRehearsalArgs(['run', '--acknowledge', 'code_test_db', '--out', 'x', '--target', 'afldb_dev'])).toThrow(/Unknown flag/);
    expect(parseConvergenceRehearsalArgs(['run', '--acknowledge', 'code_test_db', '--out', 'x'])).toEqual({ step: 'run', out: 'x', scale: 92 });
    expect(parseConvergenceRehearsalArgs(['residue'])).toEqual({ step: 'residue' });
    expect(parseConvergenceRehearsalArgs(['teardown', '--acknowledge', 'code_test_db'])).toEqual({ step: 'teardown' });
  });

  it('keeps every fixture identity in its own namespace: UUID-shaped tokens and valid AFL Tables paths', () => {
    expect(CONVERGENCE_REHEARSAL.database).toBe('code_test_db');
    expect(rehearsalToken('candidate', 1, 1)).toBe('2420cccc-0001-4000-8000-000000000001');
    expect(rehearsalToken('target', 20, 92)).toBe('2420dddd-0020-4000-8000-000000000092');
    expect(rehearsalPath('S', 1)).toBe('players/Z/Zz242_S_1.html');
    expect(worldNamespaceProblems(scaleWorld(92))).toEqual([]);
    expect(worldNamespaceProblems({
      name: 'outside', target: [], records: [],
      candidate: [{ key: 'x', paths: [{ path: 'players/A/Real_Player.html' }], token: 'not-a-fixture-token', record: true }],
    })).toHaveLength(2);
  });

  it('builds the scale world as a deterministic rebind/retire mixture of any size', () => {
    const w = scaleWorld(92);
    expect([w.candidate.length, w.records.length, w.target.filter((t) => t.token === null).length]).toEqual([92, 62, 30]);
    expect(scaleWorld(92)).toEqual(w);
    expect(new Set(w.candidate.map((c) => c.paths[0].path)).size).toBe(92);
    const small = scaleWorld(7);
    expect([small.candidate.length, small.records.length]).toEqual([7, 5]);
  });
});

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-249 — the first-kick-goal source identity gate
// ---------------------------------------------------------------------------

describe('AFLDB-ISSUE-249 first-kick-goal source identities', () => {
  beforeEach(() => { vi.spyOn(console, 'log').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  const EXPECTED = ['fkg-001', 'fkg-002', 'fkg-003'];
  const held = (...ids: string[]): FirstKickGoalObserved[] => ids.map((recordId) => ({ recordId, n: 1 }));
  /** A read-only fake: one answer per database, and it refuses any SQL but the gate's own. */
  const fakeDb = (rows: FirstKickGoalObserved[]) => {
    const calls: { text: string; params?: unknown[] }[] = [];
    const q: Query = async (text, params) => {
      calls.push({ text, params });
      if (text !== FIRST_KICK_GOAL_IDENTITIES_SQL) throw new Error(`unexpected SQL: ${text}`);
      return rows.map((r) => ({ recordId: r.recordId, n: String(r.n) }));
    };
    return { q, calls };
  };

  it('STOPs the observed transition: a non-empty target and an EMPTY candidate', () => {
    const j = judgeFirstKickGoalIdentities({
      expected: EXPECTED,
      subject: { role: 'candidate afldb_dev_candidate_x', observed: [] },
      target: { role: 'target afldb_dev', observed: held('fkg-001', 'fkg-002', 'fkg-003') },
    });
    expect(j.verdict).toBe('FAIL');
    expect(j.missing).toEqual(EXPECTED);
    expect(j.targetMissing).toEqual(EXPECTED);
    expect(j.lines.join('\n')).toMatch(/STOP candidate afldb_dev_candidate_x holds NO first-kick-goal record while 3 are expected and target afldb_dev holds 3 — the AFLDB-ISSUE-249 loss/);
  });

  it('STOPs an empty source even without a target to compare with: the manifest is the expectation', () => {
    const j = judgeFirstKickGoalIdentities({ expected: EXPECTED, subject: { role: 'source afldb_test', observed: [] } });
    expect(j.verdict).toBe('FAIL');
    expect(j.lines.join('\n')).toMatch(/holds NO first-kick-goal record while 3 are expected — the AFLDB-ISSUE-249 loss/);
  });

  it('PASSes exactly the manifest set, with or without a target holding the same set', () => {
    const exact = judgeFirstKickGoalIdentities({ expected: EXPECTED, subject: { role: 'c', observed: held(...EXPECTED) } });
    expect(exact.verdict).toBe('PASS');
    expect([exact.missing, exact.unknown, exact.duplicated, exact.targetMissing]).toEqual([[], [], [], []]);
    const withTarget = judgeFirstKickGoalIdentities({
      expected: EXPECTED, subject: { role: 'c', observed: held('fkg-003', 'fkg-001', 'fkg-002') },
      target: { role: 't', observed: held(...EXPECTED) },
    });
    expect(withTarget.verdict).toBe('PASS');
  });

  it('is semantic, not a count: a partial, an unknown, a NULL or a duplicated id each FAIL', () => {
    // Three rows, but one id swapped for an id the manifest does not carry.
    const swapped = judgeFirstKickGoalIdentities({ expected: EXPECTED, subject: { role: 'c', observed: held('fkg-001', 'fkg-002', 'fkg-999') } });
    expect(swapped.verdict).toBe('FAIL');
    expect(swapped.missing).toEqual(['fkg-003']);
    expect(swapped.unknown).toEqual(['fkg-999']);
    // Three rows, one id twice.
    const dup = judgeFirstKickGoalIdentities({
      expected: EXPECTED, subject: { role: 'c', observed: [{ recordId: 'fkg-001', n: 2 }, { recordId: 'fkg-002', n: 1 }] },
    });
    expect(dup.verdict).toBe('FAIL');
    expect(dup.duplicated).toEqual(['fkg-001 ×2']);
    expect(dup.missing).toEqual(['fkg-003']);
    const nul = judgeFirstKickGoalIdentities({
      expected: EXPECTED, subject: { role: 'c', observed: [...held(...EXPECTED), { recordId: null, n: 1 }] },
    });
    expect(nul.verdict).toBe('FAIL');
    expect(nul.unknown).toEqual(['(null)']);
    const partial = judgeFirstKickGoalIdentities({ expected: EXPECTED, subject: { role: 'c', observed: held('fkg-001') } });
    expect(partial.verdict).toBe('FAIL');
    expect(partial.lines.join('\n')).not.toMatch(/holds NO/); // a STOP, but not the empty-set message
  });

  it('reports a target id the manifest has since retired without refusing its absence', () => {
    const j = judgeFirstKickGoalIdentities({
      expected: EXPECTED, subject: { role: 'c', observed: held(...EXPECTED) },
      target: { role: 't', observed: held(...EXPECTED, 'fkg-004') },
    });
    expect(j.verdict).toBe('PASS');
    expect(j.targetRetired).toEqual(['fkg-004']);
    expect(j.lines.join('\n')).toMatch(/retired in the manifest and correctly absent here: fkg-004/);
  });

  it("only reports, never refuses, the target's own read at pre-cutover", () => {
    const j = judgeFirstKickGoalIdentities({ expected: EXPECTED, subject: { role: 'target afldb_dev', observed: [] }, informational: true });
    expect(j.verdict).toBe('INFO');
    expect(j.lines.join('\n')).not.toMatch(/STOP/);
  });

  it('gate: reads only its own read-only SQL, binds source key and type, and adds one result', async () => {
    const candidate = fakeDb([]);
    const target = fakeDb(held(...EXPECTED));
    const report = new Report();
    const j = await gateFirstKickGoalIdentities({ q: candidate.q, role: 'candidate x' }, ['player_achievements'], report,
      { target: { q: target.q, role: 'target afldb_dev' }, expected: EXPECTED });
    expect(j?.verdict).toBe('FAIL');
    expect(report.results).toEqual([expect.objectContaining({ gate: FIRST_KICK_GOAL_GATE, verdict: 'FAIL' })]);
    expect(candidate.calls).toHaveLength(1);
    expect(target.calls).toHaveLength(1);
    for (const call of [...candidate.calls, ...target.calls]) {
      expect(call.params).toEqual(['wikipedia_first_kick_goal', 'first_kick_goal']);
      expect(call.text).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|CREATE|DROP)\b/i);
    }
    const passReport = new Report();
    await gateFirstKickGoalIdentities({ q: fakeDb(held(...EXPECTED)).q, role: 'candidate x' }, ['player_achievements'],
      passReport, { expected: EXPECTED });
    expect(passReport.results.map((r) => r.verdict)).toEqual(['PASS']);
  });

  it('gate: an absent player_achievements table FAILs (INFO when only informational), without querying', async () => {
    const db = fakeDb([]);
    const report = new Report();
    await gateFirstKickGoalIdentities({ q: db.q, role: 'candidate x' }, [], report, { expected: EXPECTED });
    await gateFirstKickGoalIdentities({ q: db.q, role: 'target x' }, [], report, { expected: EXPECTED, informational: true });
    expect(report.results.map((r) => r.verdict)).toEqual(['FAIL', 'INFO']);
    expect(db.calls).toEqual([]);
  });

  it('gate: defaults its expectation to the TRACKED manifest', async () => {
    const tracked = trackedExpectedIds();
    expect(tracked.length).toBeGreaterThan(0);
    const j = await gateFirstKickGoalIdentities({ q: fakeDb(held(...tracked)).q, role: 'candidate x' },
      ['player_achievements'], new Report());
    expect(j?.verdict).toBe('PASS');
    const short = await gateFirstKickGoalIdentities({ q: fakeDb(held(...tracked.slice(1))).q, role: 'candidate x' },
      ['player_achievements'], new Report());
    expect(short?.verdict).toBe('FAIL');
    expect(short?.missing).toEqual([tracked[0]]);
  });

  it('AFLDB-ISSUE-381 D-381-2: an id for a season after the last loaded one is held out, not missing', async () => {
    const heldOut = { ids: ['fkg-003'], lastLoadedSeason: 2026 };
    const absent = judgeFirstKickGoalIdentities({
      expected: EXPECTED, subject: { role: 'c', observed: held('fkg-001', 'fkg-002') }, heldOut });
    expect(absent.verdict).toBe('PASS');
    expect([absent.missing, absent.unknown, absent.heldOut]).toEqual([[], [], ['fkg-003']]);
    expect(absent.lines.join('\n')).toMatch(/last loaded season \(2026\) and are held out of a rebuild, not missing .*: fkg-003/);
    // Loaded after all (the season's matches arrived and the importer ran without the flag): still a member.
    const loaded = judgeFirstKickGoalIdentities({ expected: EXPECTED, subject: { role: 'c', observed: held(...EXPECTED) }, heldOut });
    expect([loaded.verdict, loaded.unknown, loaded.heldOut]).toEqual(['PASS', [], []]);
    // Only the held-out ids are excused: any other absent id is still missing.
    const short = judgeFirstKickGoalIdentities({ expected: EXPECTED, subject: { role: 'c', observed: held('fkg-001') }, heldOut });
    expect([short.verdict, short.missing]).toEqual(['FAIL', ['fkg-002']]);
    // A target that HOLDS the held-out record would lose it in the promotion: still a STOP.
    const loss = judgeFirstKickGoalIdentities({
      expected: EXPECTED, subject: { role: 'c', observed: held('fkg-001', 'fkg-002') },
      target: { role: 't', observed: held(...EXPECTED) }, heldOut });
    expect([loss.verdict, loss.missing, loss.targetMissing]).toEqual(['FAIL', [], ['fkg-003']]);

    // The gate bounds the TRACKED set by the subject's own max(matches.season), as the rebuild stage does.
    const tracked = trackedExpectedIds();
    const late = trackedIdsAfterSeason(2025);
    expect(late.length).toBeGreaterThan(0);
    expect(trackedIdsAfterSeason(9999)).toEqual([]);
    const early = tracked.filter((id) => !late.includes(id));
    const seasonDb = (ids: string[], season: number | null) => {
      const texts: string[] = [];
      const q: Query = async (text) => {
        texts.push(text);
        if (text === FIRST_KICK_GOAL_LAST_SEASON_SQL) return [{ season: season === null ? null : String(season) }];
        if (text !== FIRST_KICK_GOAL_IDENTITIES_SQL) throw new Error(`unexpected SQL: ${text}`);
        return ids.map((recordId) => ({ recordId, n: '1' }));
      };
      return { q, texts };
    };
    const tables = ['player_achievements', 'matches'];
    const through2025 = await gateFirstKickGoalIdentities({ q: seasonDb(early, 2025).q, role: 'source x' }, tables, new Report());
    expect([through2025?.verdict, through2025?.missing, through2025?.heldOut]).toEqual(['PASS', [], late]);
    // The season's matches are loaded, so its records are owed.
    const through2026 = await gateFirstKickGoalIdentities({ q: seasonDb(early, 9999).q, role: 'source x' }, tables, new Report());
    expect([through2026?.verdict, through2026?.missing]).toEqual(['FAIL', late]);
    // No matches at all, or no matches table: nothing bounds the set, so the full manifest is expected.
    const noMatches = await gateFirstKickGoalIdentities({ q: seasonDb(early, null).q, role: 'source x' }, tables, new Report());
    expect([noMatches?.verdict, noMatches?.missing]).toEqual(['FAIL', late]);
    const noTable = seasonDb(early, 2025);
    const unbounded = await gateFirstKickGoalIdentities({ q: noTable.q, role: 'source x' }, ['player_achievements'], new Report());
    expect([unbounded?.verdict, unbounded?.missing]).toEqual(['FAIL', late]);
    expect(noTable.texts).toEqual([FIRST_KICK_GOAL_IDENTITIES_SQL]);
    // A caller's own expectation is taken as given: no season read.
    const given = seasonDb(['fkg-001', 'fkg-002'], 2025);
    const own = await gateFirstKickGoalIdentities({ q: given.q, role: 'c' }, tables, new Report(), { expected: EXPECTED });
    expect([own?.verdict, own?.missing]).toEqual(['FAIL', ['fkg-003']]);
    expect(given.texts).toEqual([FIRST_KICK_GOAL_IDENTITIES_SQL]);
    expect(FIRST_KICK_GOAL_LAST_SEASON_SQL).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|CREATE|DROP)\b/i);
  });

  it('owns the manifest-backed fkg set only: a manual first-kick-goal row is not a member (the DEV 334 + 1 shape)', async () => {
    // A table, not a canned answer: every first-kick-goal row whatever its source, filtered and
    // grouped exactly by the gate's bound parameters ($1 = source key, $2 = achievement type).
    type AchievementRow = { sourceKey: string; type: string; recordId: string };
    const tableDb = (rows: AchievementRow[]) => {
      const q: Query = async (text, params) => {
        if (text !== FIRST_KICK_GOAL_IDENTITIES_SQL) throw new Error(`unexpected SQL: ${text}`);
        const [key, type] = params as [string, string];
        const counts = new Map<string, number>();
        for (const r of rows) if (r.sourceKey === key && r.type === type) counts.set(r.recordId, (counts.get(r.recordId) ?? 0) + 1);
        return [...counts.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([recordId, n]) => ({ recordId, n: String(n) }));
      };
      return q;
    };
    const tracked = trackedExpectedIds();
    const wiki = (ids: readonly string[]): AchievementRow[] => ids.map((recordId) => ({
      sourceKey: 'wikipedia_first_kick_goal', type: 'first_kick_goal', recordId }));
    // The ISSUE-167 acceptance row: manual_admin_edit provenance, a `first_kick_goal:<uuid>` key.
    const manual: AchievementRow = {
      sourceKey: 'manual_admin_edit', type: 'first_kick_goal', recordId: 'first_kick_goal:fdadd8a8-0000-4000-8000-000000000249' };
    const full = [...wiki(tracked), manual];
    expect(full).toHaveLength(tracked.length + 1);

    const report = new Report();
    const pass = await gateFirstKickGoalIdentities({ q: tableDb(full), role: 'candidate x' }, ['player_achievements'], report,
      { target: { q: tableDb(full), role: 'target afldb_dev' } });
    expect(pass?.verdict).toBe('PASS');
    expect([pass?.missing, pass?.unknown, pass?.duplicated, pass?.targetMissing]).toEqual([[], [], [], []]);
    expect(pass?.lines.join('\n')).toContain(`candidate x: ${tracked.length} wikipedia_first_kick_goal row(s), ${tracked.length} distinct id(s)`);
    expect(pass?.lines.join('\n')).not.toMatch(/first_kick_goal:/);

    // Remove one manifest-backed id, the manual row still present: STOP naming exactly that id.
    const victim = tracked[Math.floor(tracked.length / 2)];
    const lost = await gateFirstKickGoalIdentities(
      { q: tableDb(full.filter((r) => r.recordId !== victim)), role: 'candidate x' }, ['player_achievements'], new Report(),
      { target: { q: tableDb(full), role: 'target afldb_dev' } });
    expect(lost?.verdict).toBe('FAIL');
    expect(lost?.missing).toEqual([victim]);
    expect(lost?.targetMissing).toEqual([victim]);
    expect(lost?.unknown).toEqual([]);
    expect(lost?.lines.join('\n')).toContain(`STOP missing 1: ${victim}`);

    // Provenance and duplicate checks are not weakened by the scoping: a duplicated fkg id still FAILs.
    const dup = await gateFirstKickGoalIdentities({ q: tableDb([...full, ...wiki([tracked[0]])]), role: 'candidate x' },
      ['player_achievements'], new Report());
    expect(dup?.verdict).toBe('FAIL');
    expect(dup?.duplicated).toEqual([`${tracked[0]} ×2`]);

    // The rebuild's FINAL VALIDATION checks scope the family the same way: type AND source.
    const { firstKickGoalChecks } = await import('../tools/db/rebuild-test');
    for (const check of firstKickGoalChecks()) {
      expect(check.sql).toContain("s.key = 'wikipedia_first_kick_goal' AND a.achievement_type = 'first_kick_goal'");
    }
  });

  it('is wired into source, candidate and production, the restored target comparison, and pre-cutover (INFO)', () => {
    const src = readFileSync(join(process.cwd(), 'tools', 'db', 'promotion-check.ts'), 'utf8').replace(/\r\n/g, '\n');
    const main = src.slice(src.indexOf('async function main('));
    expect(main).toMatch(/phase === 'source' \|\| phase === 'candidate' \|\| phase === 'production'\) \{\n\s+await gateFirstKickGoalIdentities\(/);
    expect(main).toMatch(/phase === 'pre-cutover'\) \{\n\s+await gateFirstKickGoalIdentities\([^;]*informational: true/);
    // restored: the candidate against the target, inside the block that opened the target,
    // before the lineage gate and so before any remap file can be published.
    const restored = main.slice(main.indexOf("if (phase === 'restored') {"));
    expect(restored.slice(0, restored.indexOf('gateLineageIdentity'))).toMatch(
      /gateFirstKickGoalIdentities\(\{ q: conn\.q, role: `candidate \$\{opts\.database\}` \}, present, report,\n\s+\{ target: \{ q: old\.q/);
  });
});

/**
 * AFLDB-ISSUE-250 — the production promotion freeze. DB-free: the generated operator SQL is
 * pinned as text, the judgements are pure, and the checker's freeze phases run against a fake
 * read-only database that answers exactly the queries they issue.
 */
describe('AFLDB-ISSUE-250 — the promotion freeze', () => {
  const TOKEN = '0123456789abcdef0123456789abcdef';
  const OTHER_TOKEN = 'fedcba9876543210fedcba9876543210';
  const manifest = newFreezeManifest('prod', 'afldb_prod', TOKEN, new Date('2026-09-26T00:00:00Z'));
  const DIGEST_A = 'a'.repeat(32);
  const DIGEST_B = 'b'.repeat(32);
  const EMPTY_MD5 = 'd41d8cd98f00b204e9800998ecf8427e';

  type FakeDb = {
    name: string; oid: string; owner: string; comment: string | null; publicConnect: boolean;
    connectRoles: string[];
    sessions: { pid: number; role: string | null; hasRole: boolean; superuser: boolean; application: string | null }[];
    prepared: { gid: string; owner: string }[];
    tables: Map<string, { rows: number; digest: string }>;
    /** Replaces `sessions` once the digest has been read (a session arriving mid-digest). */
    sessionsAfterDigest?: FakeDb['sessions'];
  };

  function frozenTables(rows = 1, digest = DIGEST_A): Map<string, { rows: number; digest: string }> {
    return new Map(freezeDigestTables().map((t) => [t.key, { rows, digest }]));
  }

  function frozenDb(overrides: Partial<FakeDb> = {}): FakeDb {
    return {
      name: 'afldb_prod', oid: '16384', owner: 'afldb_owner', comment: manifest.comment, publicConnect: false,
      connectRoles: ['afldb_backup', 'afldb_owner'], sessions: [], prepared: [], tables: frozenTables(),
      ...overrides,
    };
  }

  function fakeQuery(db: FakeDb): Query {
    let digestDone = false;
    return async (text, params) => {
      if (text === FREEZE_DATABASE_STATE_SQL) {
        return [{ oid: db.oid, name: db.name, owner: db.owner, comment: db.comment, publicConnect: db.publicConnect }];
      }
      if (text === FREEZE_CONNECT_ROLES_SQL) return db.connectRoles.map((role) => ({ role }));
      if (text === FREEZE_SESSIONS_SQL) return (digestDone && db.sessionsAfterDigest) ? db.sessionsAfterDigest : db.sessions;
      if (text === FREEZE_PREPARED_XACTS_SQL) return db.prepared;
      if (/^SET /.test(text)) return [];
      if (/^RESET /.test(text)) { digestDone = true; return []; }
      if (text.startsWith('SELECT to_regclass')) {
        return [{ present: db.tables.has(String(params?.[0]).replace(/"/g, '')) }];
      }
      const table = /FROM ("[a-z_]+"\."[a-z_]+") t\)/.exec(text);
      if (table && text.includes('md5(t::text)')) {
        const entry = db.tables.get(table[1].replace(/"/g, ''))!;
        return [{ rows: entry.rows, digest: entry.digest }];
      }
      if (text === DATABASE_COMMENT_SQL) return [{ comment: db.comment }];
      if (text.startsWith('SELECT current_database() AS database')) {
        return [{ database: db.name, role_name: 'afldb_owner', addr: null, version: 'PostgreSQL 16.4, x' }];
      }
      throw new Error(`unexpected SQL: ${text.slice(0, 80)}`);
    };
  }

  let dir: string;
  let logSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'afldb-freeze-'));
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    logSpy.mockRestore();
  });

  function baseOpts(extra: Partial<Options> = {}): Options {
    return {
      environment: 'prod', dsnEnv: 'AFLDB_OWNER_DATABASE_URL', plan: false, checklist: false,
      allowFixtureIdentities: false, ...extra,
    };
  }

  function recordFor(tables = frozenTables(), oid = '16384') {
    return buildFreezeRecord({
      manifest, databaseOid: oid, now: new Date('2026-09-26T00:01:00Z'),
      tables: [...tables].map(([table, e]) => ({ table, rows: e.rows, digest: e.digest })),
    });
  }

  describe('marker and manifest', () => {
    it('binds a random token to the live database of one environment', () => {
      expect(manifest.comment).toBe(`afldb.promotion_freeze.v1 token=${TOKEN} environment=prod database=afldb_prod`);
      expect(parseFreezeComment(manifest.comment)).toEqual({ token: TOKEN, environment: 'prod', database: 'afldb_prod' });
      expect(newFreezeToken()).toMatch(/^[0-9a-f]{32}$/);
      expect(newFreezeToken()).not.toBe(newFreezeToken());
      expect(() => newFreezeManifest('prod', 'afldb_prod_candidate_1', TOKEN)).toThrow(/afldb_prod' only/);
      expect(() => newFreezeManifest('prod', 'afldb_prod_pre_rebuild_1', TOKEN)).toThrow(PromotionRefused);
      expect(() => newFreezeManifest('prod', 'afldb_dev', TOKEN)).toThrow(PromotionRefused);
      expect(newFreezeManifest('dev', 'afldb_dev', TOKEN).comment).toContain('environment=dev database=afldb_dev');
    });

    it('never collides with the db:test:rebuild marker in the same database comment', () => {
      expect(() => assertFreezeMarkerDistinct(AFL_API_REBUILD_MARKER_FORMAT)).not.toThrow();
      expect(isAflApiRebuildMarkerComment(manifest.comment)).toBe(false);
      expect(isFreezeMarkerComment(`${AFL_API_REBUILD_MARKER_FORMAT} x`)).toBe(false);
      expect(parseFreezeComment(`${AFL_API_REBUILD_MARKER_FORMAT} x`)).toBeNull();
    });

    it('refuses a manifest from another environment or with a tampered marker', () => {
      const text = JSON.stringify(manifest);
      expect(parseFreezeManifest(text, 'prod')).toMatchObject({ token: TOKEN, database: 'afldb_prod' });
      expect(() => parseFreezeManifest(text, 'dev')).toThrow(/--environment prod, not dev/);
      expect(() => parseFreezeManifest(JSON.stringify({ ...manifest, token: OTHER_TOKEN }), 'prod')).toThrow(/does not match/);
      expect(() => parseFreezeManifest('{', 'prod')).toThrow(/not valid JSON/);
    });
  });

  describe('generated operator SQL', () => {
    it('freezes in one transaction: guards on the EFFECTIVE acl, then revoke, grant, mark — and terminates nothing', () => {
      const sql = freezeSql(manifest);
      const guard = sql.indexOf('DO $guard$');
      const revoke = sql.indexOf('REVOKE CONNECT, TEMPORARY ON DATABASE "afldb_prod" FROM PUBLIC;');
      const grant = sql.indexOf('GRANT CONNECT ON DATABASE "afldb_prod" TO "afldb_backup";');
      const mark = sql.indexOf(`COMMENT ON DATABASE "afldb_prod" IS '${manifest.comment}';`);
      expect(sql.indexOf('BEGIN;')).toBeLessThan(guard);
      expect(guard).toBeLessThan(revoke);
      expect(revoke).toBeLessThan(grant);
      expect(grant).toBeLessThan(mark);
      expect(mark).toBeLessThan(sql.lastIndexOf('COMMIT;'));
      // A NULL datacl (createdb's defaults) is the expected pre-freeze state (reviewer F-001).
      expect(sql).toContain("aclexplode(coalesce(d.datacl, acldefault('d', d.datdba)))");
      expect(sql).toMatch(/already carries a database comment/);
      expect(sql).toMatch(/PUBLIC holds no CONNECT/);
      expect(sql).toMatch(/is owned by %, not afldb_owner/);
      expect(sql).not.toMatch(/pg_terminate_backend/);
    });

    it('terminates only on a database frozen by THIS token, and is re-runnable', () => {
      const sql = freezeTerminateSql(manifest);
      expect(sql.indexOf('DO $guard$')).toBeLessThan(sql.indexOf('pg_terminate_backend'));
      expect(sql).toContain(`IS DISTINCT FROM '${manifest.comment}'`);
      expect(sql).toMatch(/PUBLIC can still connect/);
      expect(sql).not.toMatch(/\b(REVOKE|GRANT|COMMENT ON)\b/);
      expect(sql).not.toMatch(/BEGIN;/);
    });

    it('releases with the exact inverse of the freeze, only for this token (reviewer F-002)', () => {
      const sql = unfreezeSql(manifest);
      expect(sql.indexOf('DO $guard$')).toBeLessThan(sql.indexOf('GRANT CONNECT, TEMPORARY'));
      expect(sql).toContain('GRANT CONNECT, TEMPORARY ON DATABASE "afldb_prod" TO PUBLIC;');
      expect(sql).toContain('REVOKE CONNECT ON DATABASE "afldb_prod" FROM "afldb_backup";');
      expect(sql).toContain('COMMENT ON DATABASE "afldb_prod" IS NULL;');
      expect(sql).toContain(`IS DISTINCT FROM '${manifest.comment}'`);
      expect(sql).not.toMatch(/pre_rebuild|candidate_/);
      // After a release the next freeze's guard sees PUBLIC + owner only again: the only
      // explicit grant the freeze adds (afldb_backup) is the one the release removes.
      expect(freezeSql(manifest).match(/GRANT CONNECT ON DATABASE [^;]+/g)).toEqual(['GRANT CONNECT ON DATABASE "afldb_prod" TO "afldb_backup"']);
    });

    it('rebuilds a token-bound recovery release, for the live name only', () => {
      const recovered = recoveryManifest('prod', 'afldb_prod', OTHER_TOKEN);
      expect(unfreezeSql(recovered)).toContain(`token=${OTHER_TOKEN}`);
      expect(() => recoveryManifest('prod', 'afldb_prod_pre_rebuild_1', OTHER_TOKEN)).toThrow(PromotionRefused);
      expect(() => recoveryManifest('prod', 'afldb_prod', 'nope')).toThrow(/freeze-token/);
    });
  });

  describe('the digest set', () => {
    it('covers every table the candidate does not take from the rebuild, generated from the contract', () => {
      const keys = freezeDigestTables().map((t) => t.key);
      for (const t of PROMOTION_CONTRACT) {
        if (t.schema === 'public' && t.treatment !== 'rebuilt') expect(keys, t.name).toContain(`public.${t.name}`);
        if (t.schema === 'public' && t.treatment === 'rebuilt') expect(keys, t.name).not.toContain(`public.${t.name}`);
        if (t.schema === 'staging_aflw') for (const table of t.tables!) expect(keys).toContain(`staging_aflw.${table}`);
      }
      expect(keys).toContain('public.afl_api_identity_adjudications');
      expect(keys).toContain('public.site_settings');
      expect(keys).toContain('public.auth_users');
      expect(keys.some((k) => k.startsWith('staging.'))).toBe(false);
      expect(keys).not.toContain('public.players');
    });

    it('pins the text rendering and hashes each row, order-independently', () => {
      expect(DIGEST_SESSION_SETTINGS.map(([k]) => k)).toEqual(['TimeZone', 'DateStyle', 'IntervalStyle', 'extra_float_digits', 'bytea_output']);
      const sql = tableDigestSql('public', 'site_settings');
      expect(sql).toContain('md5(string_agg(h, \'\' ORDER BY h))');
      expect(sql).toContain('FROM "public"."site_settings" t');
    });
  });

  describe('freeze-state judgement', () => {
    const expected = { database: 'afldb_prod', comment: manifest.comment, oid: '16384' };
    function obs(db: FakeDb) {
      return {
        database: { oid: db.oid, name: db.name, owner: db.owner, comment: db.comment, publicConnect: db.publicConnect },
        connectRoles: db.connectRoles, sessions: db.sessions, preparedXacts: db.prepared,
      };
    }

    it('accepts a frozen, quiescent database', () => {
      expect(judgeFreezeState(obs(frozenDb()), expected, { quiescence: true }))
        .toEqual({ problems: [], warnings: [], info: [] });
    });

    it('refuses a database that is not frozen, frozen by another token, or carrying a foreign comment', () => {
      expect(judgeFreezeState(obs(frozenDb({ comment: null, publicConnect: true, connectRoles: ['afldb_app', 'afldb_import', 'afldb_owner'] })), expected, { quiescence: true }).problems)
        .toEqual(expect.arrayContaining([
          expect.stringMatching(/NOT frozen/), expect.stringMatching(/PUBLIC can still connect/),
          expect.stringMatching(/afldb_app, afldb_import/),
        ]));
      expect(judgeFreezeState(obs(frozenDb({ comment: freezeComment(OTHER_TOKEN, 'prod', 'afldb_prod') })), expected, { quiescence: true }).problems)
        .toEqual([expect.stringMatching(new RegExp(`another token \\(${OTHER_TOKEN}\\)`))]);
      expect(judgeFreezeState(obs(frozenDb({ comment: `${AFL_API_REBUILD_MARKER_FORMAT} pending` })), expected, { quiescence: true }).problems)
        .toEqual([expect.stringMatching(/foreign database comment/)]);
    });

    it('refuses a different physical database (OID) and a wrong owner', () => {
      expect(judgeFreezeState(obs(frozenDb({ oid: '99999', owner: 'postgres' })), expected, { quiescence: true }).problems)
        .toEqual([expect.stringMatching(/OID 99999 is not the frozen database's OID 16384/), expect.stringMatching(/owned by postgres/)]);
    });

    it('refuses an in-flight writer session and a prepared transaction; reports operators and autovacuum only', () => {
      const judgement = judgeFreezeState(obs(frozenDb({
        sessions: [
          { pid: 11, role: 'afldb_import', hasRole: true, superuser: false, application: 'settle' },
          { pid: 12, role: 'postgres', hasRole: true, superuser: true, application: 'psql' },
          { pid: 13, role: null, hasRole: false, superuser: false, application: null },
        ],
        prepared: [{ gid: 'tx1', owner: 'afldb_app' }],
      })), expected, { quiescence: true });
      expect(judgement.problems).toEqual([
        expect.stringMatching(/1 other session\(s\) still connected — run promotion-terminate\.sql.*pid 11 afldb_import \(settle\)/),
        expect.stringMatching(/prepared transaction\(s\) could still commit: tx1 \(afldb_app\)/),
      ]);
      expect(judgement.warnings).toEqual([expect.stringMatching(/superuser session\(s\).*pid 12 postgres/)]);
      expect(judgement.info).toEqual([expect.stringMatching(/role-less background process\(es\).*pid 13/)]);
      // An owner session that is not this checker is a non-superuser role: refused.
      expect(judgeFreezeState(obs(frozenDb({ sessions: [{ pid: 14, role: 'afldb_owner', hasRole: true, superuser: false, application: 'psql' }] })),
        expected, { quiescence: true }).problems).toHaveLength(1);
    });

    it('does not judge sessions when quiescence is not asked for (the kept database after the swap)', () => {
      expect(judgeFreezeState(obs(frozenDb({ sessions: [{ pid: 11, role: 'afldb_owner', hasRole: true, superuser: false, application: null }] })),
        expected, { quiescence: false }).problems).toEqual([]);
    });
  });

  describe('digest judgement, freeze record and dump proof', () => {
    it('detects any changed, missing or extra table', () => {
      const record = recordFor();
      const same = record.tables.map((t) => ({ ...t }));
      expect(judgeFreezeDigest(record.tables, same)).toEqual([]);
      const changed = same.map((t) => (t.table === 'public.site_settings' ? { ...t, digest: DIGEST_B } : t));
      expect(judgeFreezeDigest(record.tables, changed)).toEqual([expect.stringMatching(/^public\.site_settings: 1 row\(s\) digest bbbb/)]);
      const missing = same.map((t) => (t.table === 'public.auth_users' ? { ...t, rows: -1, digest: 'missing' } : t));
      expect(judgeFreezeDigest(record.tables, missing)).toEqual(['public.auth_users: missing']);
      expect(judgeFreezeDigest(record.tables, [...same, { table: 'public.x', rows: 0, digest: EMPTY_MD5 }])).toEqual(['public.x: not in the freeze record']);
    });

    it('round-trips a record and refuses a tampered, foreign or stale one', () => {
      const record = recordFor();
      const text = JSON.stringify(record);
      expect(parseFreezeRecord(text, 'prod')).toEqual(record);
      expect(() => parseFreezeRecord(text, 'dev')).toThrow(/--environment prod, not dev/);
      const tampered = { ...record, tables: record.tables.map((t, i) => (i === 0 ? { ...t, digest: DIGEST_B } : t)) };
      expect(() => parseFreezeRecord(JSON.stringify(tampered), 'prod')).toThrow(/tampered/);
      expect(() => parseFreezeRecord(JSON.stringify({ ...record, databaseOid: '16385' }), 'prod')).toThrow(/payload sha256/);
      expect(() => parseFreezeRecord(JSON.stringify({ ...record, databaseOid: 'x' }), 'prod')).toThrow(/OID is malformed/);
      const fewer = recordFor(new Map([...frozenTables()].slice(1)));
      expect(() => parseFreezeRecord(JSON.stringify(fewer), 'prod')).toThrow(/different table set/);
      expect(() => buildFreezeRecord({ manifest, databaseOid: '1', tables: [{ table: 'public.auth_users', rows: -1, digest: 'missing' }] }))
        .toThrow(/missing table/);
    });

    it('binds a dump proof to exactly one record', () => {
      const record = recordFor();
      const proof = buildFreezeDumpProof({ record, dumpPath: '/home/arm/pre.dump', dumpSha256: 'c'.repeat(64) });
      expect(parseFreezeDumpProof(JSON.stringify(proof), record)).toEqual(proof);
      const other = recordFor(frozenTables(2));
      expect(() => parseFreezeDumpProof(JSON.stringify(proof), other)).toThrow(/different freeze record/);
      expect(() => parseFreezeDumpProof(JSON.stringify({ ...proof, dumpSha256: 'd'.repeat(64) }), record)).toThrow(/tampered/);
      expect(restoreTestComment('c'.repeat(64))).toBe(`afldb.restore_test.v1 sha256=${'c'.repeat(64)}`);
      expect(parseRestoreTestComment(restoreTestComment('c'.repeat(64)))).toBe('c'.repeat(64));
      expect(parseRestoreTestComment(null)).toBeNull();
      expect(parseRestoreTestComment('afldb.restore_test.v1 sha256=zz')).toBeNull();
    });
  });

  describe('arguments', () => {
    const REC = ['--freeze-record', '/home/arm/f.json'];
    it('refuses every production phase that reads or replaces the live target without the freeze', () => {
      expect(FREEZE_BOUND_PHASES).toEqual(['pre-cutover', 'restored', 'candidate', 'production']);
      for (const argv of [
        ['--phase', 'pre-cutover', '--database', 'afldb_prod'],
        ['--phase', 'restored', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod'],
        ['--phase', 'candidate', '--database', `${CANDIDATE_PREFIX}1`, '--afl-api-supersede-in', '/home/arm/e.json'],
        ['--phase', 'production', '--database', 'afldb_prod'],
      ]) {
        expect(() => parseArgs(argv), argv.join(' ')).toThrow(/needs --freeze-record <file> \(AFLDB-ISSUE-250\)/);
      }
      expect(parseArgs(['--phase', 'pre-cutover', '--database', 'afldb_prod', ...REC,
        '--source-dependency-proof', 'p.json', '--source-dependency-proof-sha256', 'c'.repeat(64)]).freezeRecord).toBe('/home/arm/f.json');
      // The source phase never touches the target.
      expect(() => parseArgs(['--phase', 'source', '--database', 'afldb_test', ...REC])).toThrow(/only meaningful/);
    });

    it('leaves DEV unchanged unless the operator opts in', () => {
      expect(parseArgs(['--environment', 'dev', '--phase', 'pre-cutover', '--database', 'afldb_dev']).freezeRecord).toBeUndefined();
      expect(parseArgs(['--environment', 'dev', '--phase', 'production', '--database', 'afldb_dev']).oldDatabase).toBeUndefined();
      expect(parseArgs(['--environment', 'dev', '--plan', '--database', 'afldb_dev_candidate_1', '--old-database', 'afldb_dev',
        '--pre-cutover-dump', '/home/arm/a.dump', '--rebuilt-dump', '/home/arm/b.dump', '--plan-dir', 'out']).plan).toBe(true);
      expect(parseArgs(['--environment', 'dev', '--phase', 'pre-cutover', '--database', 'afldb_dev', ...REC]).freezeRecord)
        .toBe('/home/arm/f.json');
    });

    it('post-swap acceptance under a freeze reads the renamed-aside database', () => {
      expect(() => parseArgs(['--phase', 'production', '--database', 'afldb_prod', ...REC])).toThrow(/needs --old-database afldb_prod_pre_rebuild_<stamp>/);
      expect(() => parseArgs(['--phase', 'production', '--database', 'afldb_prod', ...REC, '--old-database', 'afldb_prod'])).toThrow(/renamed aside/);
      expect(parseArgs(['--phase', 'production', '--database', 'afldb_prod', ...REC, '--old-database', `${PRE_REBUILD_PREFIX}1`]).oldDatabase)
        .toBe(`${PRE_REBUILD_PREFIX}1`);
      expect(() => parseArgs(['--phase', 'production', '--database', 'afldb_prod', ...REC, '--old-database', 'afldb_prod_candidate_1']))
        .toThrow(PromotionRefused);
    });

    it('binds the freeze phases to their databases and their files', () => {
      expect(() => parseArgs(['--phase', 'frozen', '--database', 'afldb_prod'])).toThrow(/needs --freeze-manifest/);
      expect(() => parseArgs(['--phase', 'frozen', '--database', `${CANDIDATE_PREFIX}1`, '--freeze-manifest', 'm', '--freeze-record-out', 'r']))
        .toThrow(PromotionRefused);
      expect(parseArgs(['--phase', 'frozen', '--database', 'afldb_prod', '--freeze-manifest', 'm', '--freeze-record-out', 'r']).phase).toBe('frozen');
      expect(() => parseArgs(['--phase', 'freeze-dump', '--database', 'afldb_prod', ...REC, '--pre-cutover-dump', '/d', '--freeze-dump-proof-out', 'p']))
        .toThrow(/afldb_restore_test/);
      expect(() => parseArgs(['--phase', 'freeze-dump', '--database', 'afldb_restore_test', ...REC])).toThrow(/needs --freeze-record/);
      expect(parseArgs(['--phase', 'freeze-dump', '--database', 'afldb_restore_test', ...REC, '--pre-cutover-dump', '/d',
        '--freeze-dump-proof-out', 'p']).phase).toBe('freeze-dump');
      expect(() => parseArgs(['--phase', 'pre-cutover', '--database', 'afldb_prod', ...REC, '--freeze-manifest', 'm'])).toThrow(/only meaningful with --phase frozen/);
      expect(() => parseArgs(['--phase', 'pre-cutover', '--database', 'afldb_prod', ...REC, '--freeze-dump-proof', 'p'])).toThrow(/only meaningful with --plan/);
      expect(() => parseArgs(['--phase', 'pre-cutover', '--database', 'afldb_prod', ...REC, '--pre-cutover-dump', '/d'])).toThrow(/only meaningful with --plan and --phase freeze-dump/);
    });

    it('scopes the standalone freeze modes', () => {
      expect(parseArgs(['--freeze-plan', '--database', 'afldb_prod', '--freeze-dir', 'd']).freezePlan).toBe(true);
      expect(() => parseArgs(['--freeze-plan', '--database', 'afldb_prod'])).toThrow(/needs --freeze-dir/);
      expect(() => parseArgs(['--freeze-plan', '--database', 'afldb_prod_pre_rebuild_1', '--freeze-dir', 'd'])).toThrow(/afldb_prod' only/);
      expect(() => parseArgs(['--freeze-plan', '--phase', 'frozen', '--database', 'afldb_prod', '--freeze-dir', 'd'])).toThrow(/Choose exactly one/);
      expect(() => parseArgs(['--unfreeze-recovery', '--database', 'afldb_prod', '--freeze-dir', 'd'])).toThrow(/needs --freeze-token/);
      expect(() => parseArgs(['--unfreeze-recovery', '--database', 'afldb_prod', '--freeze-dir', 'd', '--freeze-token', 'XYZ'])).toThrow(/32-character/);
      expect(parseArgs(['--unfreeze-recovery', '--database', 'afldb_prod', '--freeze-dir', 'd', '--freeze-token', TOKEN]).freezeToken).toBe(TOKEN);
      expect(parseArgs(['--freeze-status']).freezeStatus).toBe(true);
      expect(() => parseArgs(['--phase', 'pre-cutover', '--database', 'afldb_prod', ...REC, '--freeze-dir', 'd'])).toThrow(/only meaningful with --freeze-plan/);
    });

    it('a production plan needs the record and the dump proof, together', () => {
      const plan = ['--plan', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod',
        '--pre-cutover-dump', '/home/arm/a.dump', '--rebuilt-dump', '/home/arm/b.dump', '--plan-dir', 'out'];
      expect(() => parseArgs(plan)).toThrow(/--freeze-record <file> and --freeze-dump-proof/);
      expect(() => parseArgs([...plan, ...REC])).toThrow(/together/);
      expect(() => parseArgs(['--environment', 'dev', ...plan.map((a) => a.replace('afldb_prod', 'afldb_dev')), ...REC])).toThrow(/together/);
    });
  });

  describe('--freeze-plan and --unfreeze-recovery files', () => {
    it('writes the manifest and three SQL files once, never a second token', () => {
      const opts = baseOpts({ freezePlan: true, database: 'afldb_prod', freezeDir: join(dir, 'freeze') });
      const written = writeFreezePlan(opts, TOKEN);
      expect(written.map((p) => p.split(/[\\/]/).at(-1))).toEqual([
        'promotion-freeze.json', 'promotion-freeze.sql', 'promotion-terminate.sql', 'promotion-unfreeze.sql',
      ]);
      expect(parseFreezeManifest(readFileSync(written[0], 'utf8'), 'prod').token).toBe(TOKEN);
      expect(readFileSync(written[1], 'utf8')).toBe(freezeSql(parseFreezeManifest(readFileSync(written[0], 'utf8'), 'prod')));
      expect(() => writeFreezePlan(opts)).toThrow(/refusing to write a second freeze plan/);
      expect(readdirSync(join(dir, 'freeze'))).toHaveLength(4);
    });

    it('writes a recovery release bound to the token read off the live marker', () => {
      const path = writeUnfreezeRecovery(baseOpts({ unfreezeRecovery: true, database: 'afldb_prod', freezeDir: dir, freezeToken: OTHER_TOKEN }));
      expect(readFileSync(path, 'utf8')).toContain(freezeComment(OTHER_TOKEN, 'prod', 'afldb_prod'));
      expect(() => writeUnfreezeRecovery(baseOpts({ unfreezeRecovery: true, database: 'afldb_prod', freezeDir: dir, freezeToken: OTHER_TOKEN })))
        .toThrow(/already exists/);
    });
  });

  describe('--phase frozen', () => {
    function frozenOpts() {
      const manifestPath = join(dir, 'promotion-freeze.json');
      writeFileSync(manifestPath, JSON.stringify(manifest), 'utf8');
      return baseOpts({ phase: 'frozen', database: 'afldb_prod', freezeManifest: manifestPath, freezeRecordOut: join(dir, 'record.json') });
    }

    it('records F0 and the OID once the freeze and quiescence are proven', async () => {
      const opts = frozenOpts();
      const report = new Report();
      await runFrozenPhase(fakeQuery(frozenDb()), opts, report);
      expect(report.failed).toBe(false);
      const record = parseFreezeRecord(readFileSync(opts.freezeRecordOut!, 'utf8'), 'prod');
      expect(record).toMatchObject({ token: TOKEN, databaseOid: '16384', database: 'afldb_prod' });
      expect(record.tables).toHaveLength(freezeDigestTables().length);
    });

    it('follows the same protocol when nothing was written (empty production-owned tables)', async () => {
      const opts = frozenOpts();
      const report = new Report();
      await runFrozenPhase(fakeQuery(frozenDb({ tables: frozenTables(0, EMPTY_MD5) })), opts, report);
      expect(report.failed).toBe(false);
      expect(parseFreezeRecord(readFileSync(opts.freezeRecordOut!, 'utf8'), 'prod').tables.every((t) => t.rows === 0)).toBe(true);
    });

    const refusals: [string, Partial<FakeDb>][] = [
      ['the freeze was never established', { comment: null, publicConnect: true, connectRoles: ['afldb_app', 'afldb_owner'] }],
      ['another promotion froze it (wrong token)', { comment: freezeComment(OTHER_TOKEN, 'prod', 'afldb_prod') }],
      ['an in-flight writer is still connected', { sessions: [{ pid: 7, role: 'afldb_app', hasRole: true, superuser: false, application: 'next' }] }],
      ['a prepared transaction exists', { prepared: [{ gid: 'g', owner: 'afldb_import' }] }],
      ['a writer connected while the digest was read', {
        sessionsAfterDigest: [{ pid: 8, role: 'afldb_owner', hasRole: true, superuser: false, application: 'psql' }],
      }],
    ];
    for (const [name, override] of refusals) {
      it(`refuses, and writes no record, when ${name}`, async () => {
        const opts = frozenOpts();
        const report = new Report();
        await runFrozenPhase(fakeQuery(frozenDb(override)), opts, report);
        expect(report.failed).toBe(true);
        expect(existsSync(opts.freezeRecordOut!)).toBe(false);
      });
    }

    it('refuses a manifest for another database, and an existing record', async () => {
      const opts = frozenOpts();
      await expect(runFrozenPhase(fakeQuery(frozenDb()), { ...opts, database: 'afldb_dev' }, new Report()))
        .rejects.toThrow(/froze afldb_prod, not afldb_dev/);
      writeFileSync(opts.freezeRecordOut!, 'x', 'utf8');
      await expect(runFrozenPhase(fakeQuery(frozenDb()), opts, new Report())).rejects.toThrow(/already exists/);
    });
  });

  describe('--phase freeze-dump', () => {
    const SHA = 'e'.repeat(64);
    function dumpOpts() {
      return baseOpts({ phase: 'freeze-dump', database: 'afldb_restore_test', preCutoverDump: '/home/arm/pre.dump',
        freezeDumpProofOut: join(dir, 'proof.json') });
    }
    const restoreDb = (overrides: Partial<FakeDb> = {}) => frozenDb({ name: 'afldb_restore_test', comment: restoreTestComment(SHA), ...overrides });

    it('proves the restored dump is the frozen state and writes the proof', async () => {
      const opts = dumpOpts();
      const report = new Report();
      await runFreezeDumpPhase(fakeQuery(restoreDb()), opts, recordFor(), SHA, report);
      expect(report.failed).toBe(false);
      expect(parseFreezeDumpProof(readFileSync(opts.freezeDumpProofOut!, 'utf8'), recordFor()).dumpSha256).toBe(SHA);
    });

    const refusals: [string, Partial<FakeDb>, string?][] = [
      ['restore-test.sh never recorded a dump', { comment: null }],
      ['a different (older) dump was restored', {}, 'f'.repeat(64)],
      ['the dump predates a write (digest differs)', { tables: frozenTables(1, DIGEST_B) }],
    ];
    for (const [name, override, sha] of refusals) {
      it(`refuses, and writes no proof, when ${name}`, async () => {
        const opts = dumpOpts();
        const report = new Report();
        await runFreezeDumpPhase(fakeQuery(restoreDb(override)), opts, recordFor(), sha ?? SHA, report);
        expect(report.failed).toBe(true);
        expect(existsSync(opts.freezeDumpProofOut!)).toBe(false);
      });
    }
  });

  describe('pre-swap and post-swap gates', () => {
    it('pre-swap: the live target must still be frozen, quiescent and hold exactly F0', async () => {
      const record = recordFor();
      const ok = new Report();
      await gateFrozenTarget(fakeQuery(frozenDb()), 'live target afldb_prod', 'afldb_prod', record, true, ok);
      expect(ok.failed).toBe(false);
      const drift = frozenTables();
      drift.set('public.afl_api_identity_adjudications', { rows: 2, digest: DIGEST_B });
      const drifted = new Report();
      await gateFrozenTarget(fakeQuery(frozenDb({ tables: drift })), 'live target afldb_prod', 'afldb_prod', record, true, drifted);
      expect(drifted.failed).toBe(true);
      expect(drifted.results.find((r) => r.verdict === 'FAIL')!.lines.join('\n')).toMatch(/afl_api_identity_adjudications/);
      const unfrozen = new Report();
      await gateFrozenTarget(fakeQuery(frozenDb({ comment: null, publicConnect: true })), 'live', 'afldb_prod', record, true, unfrozen);
      expect(unfrozen.failed).toBe(true);
    });

    it('post-swap: the kept database, by OID, must still hold F0 — a write in the last-check-to-swap gap refuses acceptance', async () => {
      const record = recordFor();
      const kept = (overrides: Partial<FakeDb> = {}) => frozenDb({ name: `${PRE_REBUILD_PREFIX}1`, ...overrides });
      const accepted = new Report();
      await gateFrozenTarget(fakeQuery(kept()), 'kept', `${PRE_REBUILD_PREFIX}1`, record, false, accepted);
      expect(accepted.failed).toBe(false);
      const gap = frozenTables();
      gap.set('public.site_settings', { rows: 1, digest: DIGEST_B });
      const refused = new Report();
      await gateFrozenTarget(fakeQuery(kept({ tables: gap })), 'kept', `${PRE_REBUILD_PREFIX}1`, record, false, refused);
      expect(refused.failed).toBe(true);
      const otherDb = new Report();
      await gateFrozenTarget(fakeQuery(kept({ oid: '20000' })), 'kept', `${PRE_REBUILD_PREFIX}1`, record, false, otherDb);
      expect(otherDb.failed).toBe(true);
    });

    it('post-swap: the promoted live database is the candidate, unmarked and open', async () => {
      const record = recordFor();
      const live = (overrides: Partial<FakeDb>) => fakeQuery(frozenDb({ oid: '20001', comment: null, publicConnect: true, ...overrides }));
      const ok = new Report();
      await gatePromotedLiveUnfrozen(live({}), record, ok);
      expect(ok.failed).toBe(false);
      for (const bad of [{ oid: '16384' }, { comment: manifest.comment }, { publicConnect: false }]) {
        const report = new Report();
        await gatePromotedLiveUnfrozen(live(bad), record, report);
        expect(report.failed, JSON.stringify(bad)).toBe(true);
      }
    });
  });

  // AFLDB-ISSUE-238 (Run C, 2026-10-01): `external_identities` is `rebuilt` for promotion but its LIVE copy is freeze-protected.
  describe('freeze-protected rebuilt tables: live external_identities is in F0 (AFLDB-ISSUE-238)', () => {
    const LEDGER = 'public.afl_api_identity_adjudications';
    const IDENT = 'public.external_identities';
    type Tables = Map<string, { rows: number; digest: string }>;
    /** The exact tables a fresh F0 read names as drifted, from the real read + judge (not from console text). */
    async function driftedTables(record: ReturnType<typeof recordFor>, live: FakeDb): Promise<string[]> {
      const observed = await readFreezeDigest(fakeQuery(live));
      return judgeFreezeDigest(record.tables, observed).map((p) => p.split(':')[0]).sort();
    }
    /** F0 with the Case-44 baseline: 3 ledger rows, and an identity table whose CONTENT (not count) a late write changes. */
    function baseline(): Tables {
      const tables = frozenTables();
      tables.set(LEDGER, { rows: 3, digest: DIGEST_A });
      tables.set(IDENT, { rows: 19321, digest: DIGEST_A });
      return tables;
    }
    const changed = (change: Record<string, { rows: number; digest: string }>): Tables => new Map([...baseline(), ...Object.entries(change)]);
    const LATE_LEDGER = { rows: 4, digest: DIGEST_B };       // +1 corrected ledger row
    const LATE_IDENT = { rows: 19321, digest: DIGEST_B };    // same row count, one row's player_id changed

    it('classification: external_identities stays `rebuilt` for promotion and is freeze-protected only', () => {
      expect(FREEZE_PROTECTED_REBUILT_TABLES).toEqual(['external_identities']);
      expect(contractByName('external_identities')).toBeUndefined();            // registry-driven `rebuilt`, never a contract entry
      expect(truncatedPublicTables()).not.toContain('external_identities');     // not truncated, reinstated or remapped
      const keys = freezeDigestTables().map((t) => t.key);
      expect(keys).toContain(IDENT);                                            // yet in F0
      // every OTHER rebuilt contract table is still outside F0 (AFLDB-ISSUE-250 §7.6)
      for (const t of PROMOTION_CONTRACT) if (t.schema === 'public' && t.treatment === 'rebuilt') expect(keys, t.name).not.toContain(`public.${t.name}`);
      expect(keys).not.toContain('public.players');
      expect(keys).not.toContain('public.matches');
      expect(new Set(keys).size).toBe(keys.length);                             // no silent duplication
    });

    // 37 -> 39 with migration 111 (AFLDB V2 Stage 4): award_proposals and award_proposal_decisions are
    // two more reinstated contract tables, so F0 (generated from the contract) now covers 38 + external_identities.
    // 39 -> 40 with migration 112 (derived_award_results): one more reinstated contract table, 39 + external_identities.
    // 40 -> 42 with migrations 113 and 114 (AFLDB V2 Launch F): brownlow_eligibility_decisions and
    // derived_award_projections are two more reinstated contract tables, 41 + external_identities.
    // 42 -> 43 with migration 116 (AFLDB-ISSUE-322): brownlow_correction_receipts is one more reinstated
    // contract table, 42 + external_identities. It stays in F0 although the promotion TRUNCATE statement
    // omits it (truncatedPublicTables() is unchanged; only truncateStatementTables() drops it).
    // 43 -> 44 with migration 120 (AFLDB-ISSUE-421): data_issue_adjudications is one more reinstated contract table,
    // 43 + external_identities.
    // 44 -> 45 with migration 121 (AFLDB-ISSUE-452): auth_actors, 44 + external_identities.
    it('a fresh F0 holds 45 tables (44 + external_identities), with a count and a digest for external_identities', async () => {
      expect(freezeDigestTables()).toHaveLength(45);
      expect(freezeDigestTables().map((t) => t.key)).toContain('public.brownlow_correction_receipts');
      expect(freezeDigestTables().map((t) => t.key)).toContain('public.data_issue_adjudications');
      expect(truncatedPublicTables()).toContain('brownlow_correction_receipts');
      const record = recordFor(baseline());
      expect(record.tables).toHaveLength(45);
      expect(record.tables.find((t) => t.table === IDENT)).toEqual({ table: IDENT, rows: 19321, digest: DIGEST_A });
      // the record is produced by the generic frozen phase from a live read, with no second digest format
      const opts = baseOpts({ phase: 'frozen', database: 'afldb_prod', freezeManifest: join(dir, 'm.json'), freezeRecordOut: join(dir, 'r.json') });
      writeFileSync(opts.freezeManifest!, JSON.stringify(manifest));
      await runFrozenPhase(fakeQuery(frozenDb({ tables: baseline() })), opts, new Report());
      const written = parseFreezeRecord(readFileSync(opts.freezeRecordOut!, 'utf8'), 'prod');
      expect(written.tables).toHaveLength(45);
      expect(written.tables.find((t) => t.table === IDENT)).toMatchObject({ rows: 19321, digest: DIGEST_A });
    });

    it('the matrix: neither passes; ledger-only names the ledger; identity-only names external_identities; both name both', async () => {
      const record = recordFor(baseline());
      expect(await driftedTables(record, frozenDb({ tables: baseline() }))).toEqual([]);
      expect(await driftedTables(record, frozenDb({ tables: changed({ [LEDGER]: LATE_LEDGER }) }))).toEqual([LEDGER]);
      expect(await driftedTables(record, frozenDb({ tables: changed({ [IDENT]: LATE_IDENT }) }))).toEqual([IDENT]);
      expect(await driftedTables(record, frozenDb({ tables: changed({ [LEDGER]: LATE_LEDGER, [IDENT]: LATE_IDENT }) }))).toEqual([LEDGER, IDENT]);
    });

    it('the candidate-phase gate result agrees with the matrix (PASS / REFUSE) and names exactly the drifted tables', async () => {
      const record = recordFor(baseline());
      const run = async (change: Record<string, { rows: number; digest: string }>) => {
        const report = new Report();
        await gateFrozenTarget(fakeQuery(frozenDb({ tables: changed(change) })), 'live target afldb_prod', 'afldb_prod', record, true, report);
        const fail = report.results.find((r) => r.verdict === 'FAIL');
        return { failed: report.failed, tables: (fail?.lines ?? []).filter((l) => l.startsWith('public.')).map((l) => l.split(':')[0]).sort() };
      };
      expect(await run({})).toEqual({ failed: false, tables: [] });
      expect(await run({ [LEDGER]: LATE_LEDGER })).toEqual({ failed: true, tables: [LEDGER] });
      expect(await run({ [IDENT]: LATE_IDENT })).toEqual({ failed: true, tables: [IDENT] });
      expect(await run({ [LEDGER]: LATE_LEDGER, [IDENT]: LATE_IDENT })).toEqual({ failed: true, tables: [LEDGER, IDENT] });
    });

    it('a content-only identity change (same row count) is detected', async () => {
      const record = recordFor(baseline());
      const report = new Report();
      await gateFrozenTarget(fakeQuery(frozenDb({ tables: changed({ [IDENT]: LATE_IDENT }) })), 'live target afldb_prod', 'afldb_prod', record, true, report);
      expect(report.failed).toBe(true);
      expect(report.results.find((r) => r.verdict === 'FAIL')!.lines.join('\n'))
        .toMatch(/public\.external_identities: 19321 row\(s\) digest bbbb.*frozen 19321 row\(s\) digest aaaa/);
    });

    it('restoring the identity to its F0 value (Case-44 cleanup) makes the gate pass again', async () => {
      const record = recordFor(baseline());
      const late = new Report();
      await gateFrozenTarget(fakeQuery(frozenDb({ tables: changed({ [LEDGER]: LATE_LEDGER, [IDENT]: LATE_IDENT }) })), 'live', 'afldb_prod', record, true, late);
      expect(late.failed).toBe(true);
      const cleaned = new Report();
      await gateFrozenTarget(fakeQuery(frozenDb({ tables: baseline() })), 'live', 'afldb_prod', record, true, cleaned);
      expect(cleaned.failed).toBe(false);
    });

    it('only the LIVE target is compared: a candidate whose external_identities legitimately differs is not live drift', async () => {
      const record = recordFor(baseline());
      // the candidate is the REBUILT database: its identities are whatever the rebuild produced
      const candidate = frozenDb({ name: 'afldb_prod_candidate_1', oid: '20001', tables: changed({ [IDENT]: { rows: 20000, digest: DIGEST_B } }) });
      expect((await readFreezeDigest(fakeQuery(candidate))).find((t) => t.table === IDENT)).toMatchObject({ rows: 20000 });
      const live = new Report();
      await gateFrozenTarget(fakeQuery(frozenDb({ tables: baseline() })), 'live target afldb_prod', 'afldb_prod', record, true, live);
      expect(live.failed).toBe(false);
      // source pin: the candidate phase hands the freeze gate ONLY the live connection, never the candidate's
      const main = readFileSync(join(process.cwd(), 'tools', 'db', 'promotion-check.ts'), 'utf8');
      expect(main).toContain("frozenSide = await openReadOnly(withDatabase(baseDsn, names.live), 'live');");
      expect(main).toContain('await gateFrozenTarget(frozenSide.q, `live target ${names.live}`, names.live, freezeRecord, true, report);');
      expect(main.match(/gateFreezeDigest\(/g)).toHaveLength(3);                // the definition, gateFrozenTarget and the freeze-dump phase; never a candidate connection
    });

    it('an old 41-table freeze record fails closed under the current contract (never synthesised, never downgraded)', async () => {
      const old41 = new Map([...baseline()].filter(([k]) => k !== IDENT));
      expect(old41.size).toBe(44);                                              // the record minus external_identities (45 - 1, AFLDB-ISSUE-452)
      const oldRecord = recordFor(old41);
      expect(() => parseFreezeRecord(JSON.stringify(oldRecord), 'prod')).toThrow(/different table set/);
      // even a record object that bypassed the parser is refused by the gate: external_identities is not in it
      const report = new Report();
      await gateFrozenTarget(fakeQuery(frozenDb({ tables: baseline() })), 'live target afldb_prod', 'afldb_prod', oldRecord, true, report);
      expect(report.failed).toBe(true);
      expect(report.results.find((r) => r.verdict === 'FAIL')!.lines.join('\n')).toContain('public.external_identities: not in the freeze record');
    });

    it('the freeze-dump proof verifies external_identities: a dump whose identities differ from F0 is refused, no proof written', async () => {
      const SHA = 'e'.repeat(64);
      const record = recordFor(baseline());
      const dumpOpts = () => baseOpts({ phase: 'freeze-dump', database: 'afldb_restore_test', preCutoverDump: '/home/arm/pre.dump', freezeDumpProofOut: join(dir, 'proof.json') });
      const restore = (tables: Tables) => frozenDb({ name: 'afldb_restore_test', comment: restoreTestComment(SHA), tables });
      const ok = new Report();
      await runFreezeDumpPhase(fakeQuery(restore(baseline())), dumpOpts(), record, SHA, ok);
      expect(ok.failed).toBe(false);
      rmSync(join(dir, 'proof.json'), { force: true });
      const bad = new Report();
      await runFreezeDumpPhase(fakeQuery(restore(changed({ [IDENT]: LATE_IDENT }))), dumpOpts(), record, SHA, bad);
      expect(bad.failed).toBe(true);
      expect(existsSync(join(dir, 'proof.json'))).toBe(false);
    });

    it('post-swap: the kept database (by OID) must hold the frozen external_identities; the token and OID guards are unchanged', async () => {
      const record = recordFor(baseline());
      const kept = (overrides: Partial<FakeDb> = {}) => frozenDb({ name: `${PRE_REBUILD_PREFIX}1`, tables: baseline(), ...overrides });
      const accepted = new Report();
      await gateFrozenTarget(fakeQuery(kept()), 'kept', `${PRE_REBUILD_PREFIX}1`, record, false, accepted);
      expect(accepted.failed).toBe(false);
      const identOnly = new Report();
      await gateFrozenTarget(fakeQuery(kept({ tables: changed({ [IDENT]: LATE_IDENT }) })), 'kept', `${PRE_REBUILD_PREFIX}1`, record, false, identOnly);
      expect(identOnly.failed).toBe(true);
      const otherToken = new Report();
      await gateFrozenTarget(fakeQuery(kept({ comment: freezeComment(OTHER_TOKEN, 'prod', 'afldb_prod') })), 'kept', `${PRE_REBUILD_PREFIX}1`, record, false, otherToken);
      expect(otherToken.failed).toBe(true);
      const otherOid = new Report();
      await gateFrozenTarget(fakeQuery(kept({ oid: '20000' })), 'kept', `${PRE_REBUILD_PREFIX}1`, record, false, otherOid);
      expect(otherOid.failed).toBe(true);
    });
  });

  describe('freeze-bound plan', () => {
    const PLAN = {
      candidate: `${CANDIDATE_PREFIX}20260926-120000`, oldDatabase: 'afldb_prod',
      preCutoverDump: '/home/arm/pre.dump', rebuiltDump: '/home/arm/rebuilt.dump',
    } as const;
    const binding = {
      environment: 'prod' as const, database: 'afldb_prod', token: TOKEN, comment: manifest.comment, dumpSha256: 'c'.repeat(64),
    };

    it('the swap renames nothing and terminates nothing unless the live target is frozen by this token', () => {
      const sql = frozenSwapSql(PLAN, binding);
      const guard = sql.indexOf('DO $guard$');
      const candidateGuard = sql.indexOf('DO $candidate$');
      expect(guard).toBeGreaterThan(0);
      expect(guard).toBeLessThan(candidateGuard);
      expect(candidateGuard).toBeLessThan(sql.indexOf('pg_terminate_backend'));
      expect(sql.indexOf('pg_terminate_backend')).toBeLessThan(sql.indexOf('ALTER DATABASE'));
      expect(sql).toContain(`IS DISTINCT FROM '${manifest.comment}'`);
      expect(sql).toMatch(/pg_prepared_xacts WHERE database = 'afldb_prod'/);
      expect(sql).toContain(swapSql(PLAN).replace('\\set ON_ERROR_STOP on\n', ''));
      expect(sql).toMatch(/BEFORE starting afldb/);
      expect(sql.match(/\\set ON_ERROR_STOP on/g)).toHaveLength(1);
      expect(() => frozenSwapSql({ ...PLAN, environment: 'dev', candidate: 'afldb_dev_candidate_1', oldDatabase: 'afldb_dev' }, binding))
        .toThrow(/freeze record is for afldb_prod/);
    });

    it('the rollback needs the kept database frozen by this token and leaves the original STILL FROZEN', () => {
      const sql = frozenRollbackSql(PLAN, binding);
      expect(sql).toContain("WHERE d.datname = 'afldb_prod_pre_rebuild_20260926-120000'");
      expect(sql.indexOf('DO $live$')).toBeLessThan(sql.indexOf('ALTER DATABASE'));
      expect(sql).toContain(rollbackSql(PLAN).replace('\\set ON_ERROR_STOP on\n', ''));
      expect(sql).toMatch(/STILL FROZEN[\s\S]*promotion-unfreeze\.sql/);
      expect(sql).not.toMatch(/GRANT|REVOKE|COMMENT ON/);
    });

    it('the transcript re-checks the proven dump before the first restore', () => {
      const plan = reinstatePlan({ ...PLAN, preCutoverDumpSha256: 'c'.repeat(64) });
      const check = plan.indexOf(`printf '%s  %s\\n' '${'c'.repeat(64)}' '/home/arm/pre.dump' | sha256sum --check --strict`);
      expect(check).toBeGreaterThan(0);
      expect(check).toBeLessThan(plan.indexOf('promotion-truncate.sql'));
      expect(check).toBeLessThan(plan.indexOf('pg_restore'));
      expect(() => reinstatePlan({ ...PLAN, preCutoverDumpSha256: 'zz' })).toThrow(/malformed/);
    });

    it('without a freeze, every plan file is byte-identical to today, in both environments', () => {
      for (const environment of ['prod', 'dev'] as const) {
        const names = environmentNames(environment);
        const input = { ...PLAN, environment, candidate: `${names.candidatePrefix}20260926-120000`, oldDatabase: names.live };
        const out = join(dir, environment);
        writePlan(baseOpts({ environment, plan: true, database: input.candidate, oldDatabase: input.oldDatabase,
          preCutoverDump: input.preCutoverDump, rebuiltDump: input.rebuiltDump, planDir: out }));
        expect(readFileSync(join(out, 'promotion-swap.sql'), 'utf8')).toBe(swapSql(input));
        expect(readFileSync(join(out, 'promotion-rollback.sql'), 'utf8')).toBe(rollbackSql(input));
        expect(readFileSync(join(out, 'promotion-reinstate.sh'), 'utf8')).toBe(reinstatePlan(input));
        expect(reinstatePlan(input)).not.toMatch(/sha256sum|AFLDB-ISSUE-250/);
      }
    });

    it('with a freeze, the written swap, rollback and transcript are the freeze-bound ones', () => {
      writePlan(baseOpts({ plan: true, database: PLAN.candidate, oldDatabase: 'afldb_prod', preCutoverDump: PLAN.preCutoverDump,
        rebuiltDump: PLAN.rebuiltDump, planDir: dir }), binding);
      expect(readFileSync(join(dir, 'promotion-swap.sql'), 'utf8')).toBe(frozenSwapSql(PLAN, binding));
      expect(readFileSync(join(dir, 'promotion-rollback.sql'), 'utf8')).toBe(frozenRollbackSql(PLAN, binding));
      expect(readFileSync(join(dir, 'promotion-reinstate.sh'), 'utf8')).toContain('sha256sum --check --strict');
    });

    it('binds the plan to the record, the proof and the dump file as it is now', async () => {
      const dump = join(dir, 'pre.dump');
      writeFileSync(dump, 'frozen production bytes', 'utf8');
      const sha = await sha256File(dump);
      const record = recordFor();
      const recordPath = join(dir, 'record.json');
      const proofPath = join(dir, 'proof.json');
      writeFileSync(recordPath, JSON.stringify(record), 'utf8');
      writeFileSync(proofPath, JSON.stringify(buildFreezeDumpProof({ record, dumpPath: dump, dumpSha256: sha })), 'utf8');
      const opts = baseOpts({ plan: true, database: PLAN.candidate, oldDatabase: 'afldb_prod', preCutoverDump: dump,
        rebuiltDump: PLAN.rebuiltDump, planDir: join(dir, 'plan'), freezeRecord: recordPath, freezeDumpProof: proofPath });
      await expect(freezeBindingFor(opts)).resolves.toEqual({
        environment: 'prod', database: 'afldb_prod', token: TOKEN, comment: manifest.comment, dumpSha256: sha,
      });
      writeFileSync(dump, 'an older nightly dump', 'utf8');
      await expect(freezeBindingFor(opts)).rejects.toThrow(/but --phase freeze-dump proved/);
      writeFileSync(proofPath, JSON.stringify(buildFreezeDumpProof({ record: recordFor(frozenTables(3)), dumpPath: dump, dumpSha256: sha })), 'utf8');
      await expect(freezeBindingFor(opts)).rejects.toThrow(/different freeze record/);
    });
  });

  describe('--freeze-status after a crash', () => {
    const row = (name: string, comment: string | null, publicConnect: boolean, oid = '1') => ({ oid, name, comment, publicConnect });

    it('names a frozen live database, how to continue or release it, and the kept database', () => {
      const lines = describeFreezeStatus([
        row('afldb_prod', manifest.comment, false),
        row(`${PRE_REBUILD_PREFIX}20260901-000000`, freezeComment(OTHER_TOKEN, 'prod', 'afldb_prod'), false),
        row('afldb_dev', null, true),
      ], 'prod');
      expect(lines).toHaveLength(2);
      expect(lines[0]).toMatch(new RegExp(`LIVE DATABASE FROZEN.*--unfreeze-recovery --freeze-token ${TOKEN}`));
      expect(lines[1]).toMatch(/kept database, frozen \(expected after a promotion/);
    });

    it('detects a swap that stopped between its renames, and inconsistent state', () => {
      const lines = describeFreezeStatus([
        row(`${PRE_REBUILD_PREFIX}20260926-120000`, manifest.comment, false),
        row(`${CANDIDATE_PREFIX}20260926-120000`, null, true),
      ], 'prod');
      expect(lines[0]).toMatch(/NO LIVE DATABASE/);
      expect(describeFreezeStatus([row('afldb_prod', manifest.comment, true)], 'prod')[0]).toMatch(/INCONSISTENT/);
      expect(describeFreezeStatus([row('afldb_prod', null, false)], 'prod')[0]).toMatch(/INCONSISTENT/);
      expect(describeFreezeStatus([row('afldb_prod', null, true)], 'prod')[0]).toMatch(/live, writable \(normal\)/);
    });
  });

  describe('source shape', () => {
    const freezeSource = readFileSync(join(REPO, 'tools', 'db', 'promotion-freeze.ts'), 'utf8');
    const checker = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');

    it('the freeze module writes no file and runs nothing; the checker never executes the generated SQL', () => {
      expect(freezeSource).not.toMatch(/writeFileSync|child_process|spawn/);
      expect(checker).not.toMatch(/q\((freezeSql|freezeTerminateSql|unfreezeSql|frozenSwapSql|frozenRollbackSql)/);
      expect(checker).not.toMatch(/pg_terminate_backend/);
    });

    it('restore-test.sh hashes before restoring, clears first, and binds only after parity passes', () => {
      const script = readFileSync(join(REPO, 'tools', 'maintenance', 'restore-test.sh'), 'utf8').replace(/\r\n/g, '\n');
      // ISSUE-341/342 emit the marker statements through printf (the identity guard shares their psql
      // session); ISSUE-358 re-pinned the ISSUE-250 order on those literals, not on the earlier inline SQL.
      const hash = script.indexOf('BACKUP_SHA256=$(sha256sum "$BACKUP"');
      const clearLiteral = String.raw`printf 'COMMENT ON DATABASE %s IS NULL;\n' "$RESTORE_DB"`;
      const bindLiteral = String.raw`printf "COMMENT ON DATABASE %s IS 'afldb.restore_test.v1 sha256=%s';\n" "$RESTORE_DB" "$BACKUP_SHA256"`;
      const clear = script.indexOf(clearLiteral);
      const restore = script.indexOf('pg_restore \\\n');
      const bind = script.indexOf(bindLiteral);
      expect(hash).toBeGreaterThan(0);
      expect(clear).toBeGreaterThan(0);
      expect(restore).toBeGreaterThan(0);
      expect(bind).toBeGreaterThan(0);
      // Each marker statement is written exactly once.
      expect(script.split(clearLiteral)).toHaveLength(2);
      expect(script.split(bindLiteral)).toHaveLength(2);
      expect(hash).toBeLessThan(clear);
      expect(clear).toBeLessThan(restore);
      expect(restore).toBeLessThan(bind);
      // ISSUE-341: the identity guard is the first statement of the same psql stream as the clear and the bind.
      const clearGuard = script.lastIndexOf('identity_guard_sql\n', clear);
      const bindGuard = script.lastIndexOf('identity_guard_sql\n', bind);
      expect(clearGuard).toBeGreaterThan(hash);
      expect(clear - clearGuard).toBeLessThan(60);
      expect(bindGuard).toBeGreaterThan(restore);
      expect(bind - bindGuard).toBeLessThan(200);
      expect(bind).toBeGreaterThan(script.indexOf('if [[ $FAILED -eq 0 ]]; then'));
      expect(bind).toBeLessThan(script.indexOf('Restore verified: the backup is proven.'));
      // The literal the script writes is exactly what the checker parses.
      expect(parseRestoreTestComment(`afldb.restore_test.v1 sha256=${'a'.repeat(64)}`)).toBe('a'.repeat(64));
      expect(restoreTestComment('a'.repeat(64))).toBe(`afldb.restore_test.v1 sha256=${'a'.repeat(64)}`);
    });

    it('freeze-status reads the postgres database, never a target by name', () => {
      expect(checker).toMatch(/openReadOnly\(withDatabase\(baseDsn, 'postgres'\), 'freeze-status'\)/);
    });

    it('the checklist runs post-swap acceptance before the application starts', () => {
      const text = ACCEPTANCE_CHECKLIST.join('\n');
      const freeze = text.indexOf('promotion-freeze.sql');
      const backup = text.indexOf('backup.sh');
      expect(freeze).toBeGreaterThan(0);
      expect(freeze).toBeLessThan(backup);
      const production = ACCEPTANCE_CHECKLIST.findIndex((i) => i.includes('--phase production'));
      expect(ACCEPTANCE_CHECKLIST[production]).toMatch(/BEFORE afldb was started/);
    });
  });
});

describe('AFLDB-ISSUE-252 source dependency manifest and ownership-parity gate', () => {
  const KEY = '2026|1|2026-03-05|Sydney|Carlton';
  const KEY_R2 = '2026|2|2026-03-05|Sydney|Carlton';
  const KEY_B = '2026|3|2026-03-19|Carlton|Richmond';
  const ALL_JUDGED = { F1: 'judged', F2: 'judged', F3: 'judged' } as const;
  const reading = (over: Partial<TargetDependencyReading> = {}): TargetDependencyReading => ({
    family: 'F1', target_row: 'brownlow_vote_entry_state:match_id=17795', match_key: KEY,
    owner_source_id_present: true, owner_source_key: 'afltables', ...over,
  });
  const manifestOf = (readings: TargetDependencyReading[], capturedAt = '2026-09-27T01:00:00Z', oid: number | null = 16385) =>
    buildDependencyManifest({
      environment: 'prod', targetDatabase: 'afldb_prod', capturedAt, targetDatabaseOid: oid,
      familyStatuses: { ...ALL_JUDGED }, readings,
    });
  const src = (over: Partial<SourceMatchReading> = {}): SourceMatchReading => ({
    id: 900001, match_key: KEY, owner_source_id_present: true, owner_source_key: 'afltables', ...over,
  });
  const family = (j: ReturnType<typeof judgeSourceDependencies>, id: 'F1' | 'F2' | 'F3') =>
    j.families.find((f) => f.family === id)!;
  /** D-252-12: one accepted refusal — Karl Amon's, the 36th of the real census. */
  const refusal = (over: Partial<AflApiCanonicalRefusalEvidence> = {}): AflApiCanonicalRefusalEvidence => ({
    family: 'player_match_stats', externalRecordId: 'CD_M20260141101|CD_T80|CD_I297354', targetTable: 'player_match_stats',
    refusal: 'foreign_source_owner', matchKey: '2026|12|2026-05-21|Hawthorn|Adelaide', renderedFields: ['one_percenters'],
    ownerSourceKey: 'afltables', ...over,
  });
  const CENSUS: AflApiRefusalCensusEntry[] = canonicalAflApiRefusalCensus([
    refusal(),
    refusal({ externalRecordId: 'CD_M20260140101|CD_T160|CD_I1000001', matchKey: KEY, renderedFields: ['disposals', 'contested'] }),
  ]);
  const BRIDGE_REPORT = (outcome: string, batch: string | null) => ({
    outcome, linked: 1, already_linked: 668, already_linked_human: 0, contradictions_withheld: [], player_collisions_withheld: [],
    findings_recorded: 0, findings_already_open: 0, stops: [], candidate_player_id_hints_ignored: 1, import_batch_id: batch,
  });
  /** Schema 3: what every preparation record carries beside the AFL Tables results. */
  const recordV3Extras = () => ({
    counters: { afltables: {}, afl_api: { canonicalApplyRefusals: CENSUS.length } },
    afl_api_refusal_census: aflApiRefusalCensusEvidence(CENSUS, CENSUS),
    afl_api_player_bridge: {
      kind: 'afl_api_player_bridge_prerequisite',
      artefact: {
        path: '/home/arm/backups/afldb/issue252-player-bridge.json', file_sha256: 'e'.repeat(64),
        match_method: 'afl_api_stat_vector_season', player_identity_contract: 'afldb_player_identity_v1', built_from_database: 'afldb_test',
        tool: 'tools/current-season/emit-afl-api-player-bridge-test.ts', season: 2026,
        snapshot_label: 'afl-api-2026-2026-09-25-235854',
        snapshot_manifest_sha256: 'afb2a754943fba59a48eabf0bf01dbae7e64046e012318864dc84f68c96907c7',
      },
      provider_census: { required: 669, artefact_providers: 669, artefact_linked: 669 },
      validate: BRIDGE_REPORT('READ_ONLY', null),
      apply: BRIDGE_REPORT('COMMITTED', '500'),
      post_apply: { required: 669, linked: 669, human_resolved: 0, unlinked: 0 },
      result: 'PASS',
    },
  });
  const PREPARATION: PreparationBinding = {
    record_sha256: 'd'.repeat(64), prepared_at: '2026-09-28T00:00:00.000Z', season: 2026, source_database: 'afldb_test',
    batches: { afltables: 501, afl_api: 502 },
    afltables: {
      label: 'settle-2026-2026-09-22-0444',
      manifest_sha256: '9ff2928f598ed64bc5fc21ebd84e4e5f6e50949555840877b87daa9008f26f7e',
      observations_sha256: 'a62a566fc4fd1aefae5bfc9780a4d8ea3973c13b131e0289e93dd9b3f5eec1bd',
    },
    afl_api: { label: 'afl-api-2026-2026-09-25-235854', manifest_sha256: 'afb2a754943fba59a48eabf0bf01dbae7e64046e012318864dc84f68c96907c7' },
    afltables_closure: {
      initial_apply: { inserted: 9, updated: 0, unresolved_identity_match: 1 },
      closure_dry_run: { inserted: 0, updated: 0, unresolved_identity_match: 0 },
    },
    afl_api_refusal_census: {
      accepted_class: AFL_API_ACCEPTED_REFUSAL_CLASS, count: CENSUS.length, sha256: aflApiRefusalCensusSha256(CENSUS), entries: CENSUS,
    },
    afl_api_player_bridge: {
      file_sha256: 'e'.repeat(64), match_method: 'afl_api_stat_vector_season', snapshot_label: 'afl-api-2026-2026-09-25-235854',
      snapshot_manifest_sha256: 'afb2a754943fba59a48eabf0bf01dbae7e64046e012318864dc84f68c96907c7',
      required_providers: 669, linked_providers: 669, import_batch_id: 500,
    },
  };
  /** Q-252-10: the two AFL Tables results a preparation record carries, matching PREPARATION. */
  const afltablesZeroCounters = () => Object.fromEntries([
    ...PREPARATION_ZERO_COUNTERS.afltables, 'canonicalRowsInserted', 'canonicalRowsUpdated', 'canonicalApplicationsLogged',
  ].map((k) => [k, 0]));
  const recordAfltablesResults = (closureOver: Record<string, number> = {}) => ({
    afltables_initial_apply: {
      source: 'afltables', mode: 'apply', batch_id: '501', halt: null, rollback_reason: null, completeness: 'complete', applied: true,
      counters: { ...afltablesZeroCounters(), unresolvedIdentityMatch: 1, canonicalRowsInserted: 9, canonicalApplicationsLogged: 3 },
    },
    afltables_closure_dry_run: {
      source: 'afltables', mode: 'dry-run', batch_id: null, halt: null, rollback_reason: null, completeness: 'complete', applied: false,
      counters: { ...afltablesZeroCounters(), ...closureOver },
    },
  });
  const RECORD_STEPS = [
    { source: 'afltables', mode: 'apply', completeness: 'complete', applied: true },
    { source: 'afltables', mode: 'dry-run', completeness: 'complete', applied: false },
    { source: 'afl_api', mode: 'dry-run', completeness: 'complete', applied: false },
    { source: 'afl_api', mode: 'apply', completeness: 'complete', applied: true },
  ];

  describe('families come from the contract', () => {
    it('maps the contract match references to exactly F1 and F3', () => {
      const refs = contractMatchDependencyRefs();
      expect(refs.map((r) => `${r.family}:${r.table}.${r.column}${r.kind ? `[${r.kind}]` : ''}`).sort())
        .toEqual(['F1:brownlow_vote_entry_state.match_id', 'F3:data_edits.row_id[matches]']);
    });

    it('refuses a contract match reference no family covers', () => {
      const synthetic = {
        schema: 'public', name: 'new_match_notes',
        lineageRefs: [{ column: 'match_id', targets: [{ entity: 'matches', identity: 'match_key' }], remediation: 'x' }],
      } as unknown as NonNullable<Parameters<typeof contractMatchDependencyRefs>[0]>[number];
      expect(() => contractMatchDependencyRefs([synthetic])).toThrow(/no ISSUE-252 dependency family covers: new_match_notes\.match_id/);
    });

    it('judges all three families on prod and withholds data_edits only where the contract does', () => {
      expect(familyStatusesFor('prod')).toEqual(ALL_JUDGED);
      expect(familyStatusesFor('dev').F3).toBe('withheld_by_contract');
    });

    it('derives an F2 identity from the override key and nothing else', () => {
      expect(overrideMatchKeyOf('matches', KEY)).toBe(KEY);
      expect(overrideMatchKeyOf('match_coaches', `${KEY}|sydney`)).toBe(KEY);
      expect(overrideMatchKeyOf('match_coaches', 'no-delimiter')).toBeNull();
      expect(overrideMatchKeyOf('match_coaches', `${KEY}|`)).toBeNull();
      expect(overrideMatchKeyOf('match_coaches', '|sydney')).toBeNull();
      expect(overrideMatchKeyOf('players', 'afltables|x')).toBeNull();
    });
  });

  describe('manifest construction and hashing', () => {
    it('refuses a manifest read from anything but the live target, or rows of a withheld family', () => {
      expect(() => buildDependencyManifest({
        environment: 'prod', targetDatabase: 'afldb_dev', capturedAt: 'x', targetDatabaseOid: null,
        familyStatuses: { ...ALL_JUDGED }, readings: [],
      })).toThrow(/read from 'afldb_prod' only/);
      expect(() => buildDependencyManifest({
        environment: 'prod', targetDatabase: 'afldb_prod', capturedAt: 'x', targetDatabaseOid: null,
        familyStatuses: { ...ALL_JUDGED, F3: 'withheld_by_contract' },
        readings: [reading({ family: 'F3', target_row: 'data_edits:id=1' })],
      })).toThrow(/withheld by contract/);
    });

    it('keeps a target row with two identities as ONE ambiguous dependency, owner indeterminate', () => {
      const m = manifestOf([reading(), reading({ match_key: KEY_B })]);
      expect(m.dependencies).toEqual([{
        family: 'F1', target_row: 'brownlow_vote_entry_state:match_id=17795', match_keys: [KEY, KEY_B].sort(),
        owner_state: 'indeterminate', owner_source_key: null,
      }]);
    });

    it('P: an unchanged dependency set hashes identically whatever captured_at and OID say', () => {
      const a = manifestOf([reading()], '2026-09-27T01:00:00Z', 16385);
      const b = manifestOf([reading()], '2026-09-28T09:30:00Z', 99999);
      expect(a.dependency_set_sha256).toBe(b.dependency_set_sha256);
      expect(sha256Hex(renderDependencyManifest(a))).not.toBe(sha256Hex(renderDependencyManifest(b)));
      expect(compareDependencyManifests(a, b)).toEqual({ identical: true, added: [], removed: [], changed: [] });
    });

    it('Q: a dependency created between the manifests changes the set hash and is named', () => {
      const a = manifestOf([reading()]);
      const b = manifestOf([reading(), reading({ family: 'F3', target_row: 'data_edits:id=4401', match_key: KEY_B })]);
      expect(b.dependency_set_sha256).not.toBe(a.dependency_set_sha256);
      expect(compareDependencyManifests(a, b)).toEqual({
        identical: false, added: ['F3 data_edits:id=4401'], removed: [], changed: [],
      });
    });

    it('an ownership change on the target alone changes the set hash', () => {
      const a = manifestOf([reading()]);
      const b = manifestOf([reading({ owner_source_key: 'afl_api' })]);
      expect(b.dependency_set_sha256).not.toBe(a.dependency_set_sha256);
      expect(compareDependencyManifests(a, b).changed).toEqual(['F1 brownlow_vote_entry_state:match_id=17795']);
    });
  });

  describe('S: parsing refuses tampering', () => {
    const m = manifestOf([reading()]);
    const bytes = renderDependencyManifest(m);
    const sha = sha256Hex(bytes);

    it('round-trips the exact bytes', () => {
      expect(parseDependencyManifest({ bytes, expectedFileSha256: sha, expectedEnvironment: 'prod' })).toEqual(m);
    });

    it('refuses a transport sha mismatch', () => {
      expect(() => parseDependencyManifest({ bytes: bytes.replace('17795', '17796'), expectedFileSha256: sha, expectedEnvironment: 'prod' }))
        .toThrow(/file sha256 .* is not the recorded/);
    });

    it('refuses edited content even when the attacker re-hashes the file', () => {
      const edited = bytes.replace(KEY, KEY_R2);
      expect(() => parseDependencyManifest({ bytes: edited, expectedFileSha256: sha256Hex(edited), expectedEnvironment: 'prod' }))
        .toThrow(/dependency_set_sha256 recomputes to/);
    });

    it('refuses another environment, a row-count lie and an owner without a key', () => {
      expect(() => parseDependencyManifest({ bytes, expectedFileSha256: sha, expectedEnvironment: 'dev' }))
        .toThrow(/environment 'prod' is not 'dev'/);
      const lie = renderDependencyManifest({ ...m, families: { ...m.families, F1: { status: 'judged', rows: 2 } } });
      expect(() => parseDependencyManifest({ bytes: lie, expectedFileSha256: sha256Hex(lie), expectedEnvironment: 'prod' }))
        .toThrow(/declares 2 rows but carries 1/);
      const ownerless = renderDependencyManifest({ ...m, dependencies: [{ ...m.dependencies[0], owner_source_key: null }] });
      expect(() => parseDependencyManifest({ bytes: ownerless, expectedFileSha256: sha256Hex(ownerless), expectedEnvironment: 'prod' }))
        .toThrow(/owner_source_key must be set exactly when/);
    });
  });

  describe('ownership-parity judgement', () => {
    it('M: an AFL Tables-owned target dependency prepared AFL Tables-first PASSes, ids disjoint', () => {
      const j = judgeSourceDependencies({ manifest: manifestOf([reading()]), sourceMatches: [src()] });
      expect(j.pass).toBe(true);
      expect(family(j, 'F1')).toMatchObject({ rowsInspected: 1, identitiesDerived: 1, resolved: 1, ownershipMatched: 1, refusals: [] });
    });

    it('N: the same match prepared AFL API-first REFUSES although match_key resolves', () => {
      const j = judgeSourceDependencies({ manifest: manifestOf([reading()]), sourceMatches: [src({ owner_source_key: 'afl_api' })] });
      expect(j.pass).toBe(false);
      expect(family(j, 'F1').resolved).toBe(1);
      expect(family(j, 'F1').refusals).toEqual([{
        target_row: 'brownlow_vote_entry_state:match_id=17795', reason: 'owner_mismatch', match_key: KEY,
        target_owner: 'afltables', source_owner: 'afl_api',
      }]);
    });

    it('O: a round/date/team component difference is a hard STOP naming the target key', () => {
      for (const other of [KEY_R2, '2026|1|2026-03-06|Sydney|Carlton', '2026|1|2026-03-05|Carlton|Sydney']) {
        const j = judgeSourceDependencies({ manifest: manifestOf([reading()]), sourceMatches: [src({ match_key: other })] });
        expect(j.pass).toBe(false);
        expect(family(j, 'F1').refusals).toEqual([{
          target_row: 'brownlow_vote_entry_state:match_id=17795', reason: 'identity_absent_in_candidate', match_key: KEY,
        }]);
      }
    });

    it('R: a frozen manifest dependency absent from the prepared source is a hard STOP', () => {
      const frozen = manifestOf([reading(), reading({ family: 'F3', target_row: 'data_edits:id=4401', match_key: KEY_B })]);
      const j = judgeSourceDependencies({ manifest: frozen, sourceMatches: [src()] });
      expect(j.pass).toBe(false);
      expect(family(j, 'F1').refusals).toEqual([]);
      expect(family(j, 'F3').refusals).toEqual([{ target_row: 'data_edits:id=4401', reason: 'identity_absent_in_candidate', match_key: KEY_B }]);
    });

    it('refuses ambiguity on either side, never picking one', () => {
      const replaced = judgeSourceDependencies({
        manifest: manifestOf([reading(), reading({ match_key: KEY_B })]), sourceMatches: [src(), src({ id: 900002, match_key: KEY_B })],
      });
      expect(family(replaced, 'F1').refusals.map((r) => r.reason)).toEqual(['ambiguous_in_replaced']);
      const candidate = judgeSourceDependencies({ manifest: manifestOf([reading()]), sourceMatches: [src(), src({ id: 900002 })] });
      expect(family(candidate, 'F1').refusals.map((r) => r.reason)).toEqual(['ambiguous_in_candidate']);
    });

    it('refuses a target row with no identity and an unowned or unreadable owner on either side', () => {
      const none = judgeSourceDependencies({ manifest: manifestOf([reading({ family: 'F3', target_row: 'data_edits:id=9', match_key: null })]), sourceMatches: [] });
      expect(family(none, 'F3').refusals.map((r) => r.reason)).toEqual(['no_identity_in_replaced']);
      const targetUnowned = judgeSourceDependencies({
        manifest: manifestOf([reading({ owner_source_id_present: false, owner_source_key: null })]), sourceMatches: [src()],
      });
      expect(family(targetUnowned, 'F1').refusals.map((r) => r.reason)).toEqual(['target_owner_not_owned']);
      const sourceUnreadable = judgeSourceDependencies({ manifest: manifestOf([reading()]), sourceMatches: [src({ owner_source_key: null })] });
      expect(family(sourceUnreadable, 'F1').refusals.map((r) => r.reason)).toEqual(['source_owner_not_owned']);
    });

    it('reports the families separately: one passing never closes another', () => {
      const m = manifestOf([
        reading(),
        reading({ family: 'F2', target_row: 'data_overrides:id=12', match_key: KEY_B }),
      ]);
      const j = judgeSourceDependencies({ manifest: m, sourceMatches: [src()] });
      expect(j.pass).toBe(false);
      expect(family(j, 'F1')).toMatchObject({ resolved: 1, ownershipMatched: 1, refusals: [] });
      expect(family(j, 'F2').refusals.map((r) => r.reason)).toEqual(['identity_absent_in_candidate']);
      expect(family(j, 'F3')).toMatchObject({ rowsInspected: 0, refusals: [] });
    });
  });

  describe('the source proof and the frozen re-check', () => {
    const pre = manifestOf([reading()]);
    const preSha = sha256Hex(renderDependencyManifest(pre));
    const judgedPass = judgeSourceDependencies({ manifest: pre, sourceMatches: [src()] });
    const proofInput = { manifest: pre, manifestFileSha256: preSha, sourceDatabase: 'afldb_test', sourceDatabaseOid: 20001,
      judgedAt: 't', judgement: judgedPass, preparation: PREPARATION };

    it('writes a proof only on PASS, for the prepared source only', () => {
      const failing = judgeSourceDependencies({ manifest: pre, sourceMatches: [] });
      expect(() => buildSourceDependencyProof({ ...proofInput, judgement: failing })).toThrow(/did not PASS/);
      expect(() => buildSourceDependencyProof({ ...proofInput, sourceDatabase: 'afldb_dev' })).toThrow(/must be 'afldb_test'/);
      expect(() => buildSourceDependencyProof({ ...proofInput, preparation: { ...PREPARATION, source_database: 'afldb_dev' } }))
        .toThrow(/preparation record is for 'afldb_dev'/);
    });

    it('binds the preparation record, both retained inputs, the manifest and per-family counts', () => {
      const proof = buildSourceDependencyProof(proofInput);
      expect(proof).toMatchObject({
        verdict: 'PASS', environment: 'prod', target_database: 'afldb_prod', dependency_set_sha256: pre.dependency_set_sha256,
        manifest_file_sha256: preSha, manifest_captured_at: pre.captured_at, source_database: 'afldb_test', source_database_oid: 20001,
        preparation: PREPARATION,
      });
      expect(proof.families.find((f) => f.family === 'F1')).toEqual({
        family: 'F1', status: 'judged', rows_inspected: 1, stable_identities: 1, resolved: 1, unresolved: 0, ambiguous: 0,
        owner_mismatch: 0, other_refusals: 0, ownership_matched: 1,
      });
      const bytes = renderSourceDependencyProof(proof);
      expect(parseSourceDependencyProof({ bytes, expectedFileSha256: sha256Hex(bytes), expectedEnvironment: 'prod' })).toEqual(proof);
    });

    it('refuses a tampered, foreign or internally failing proof', () => {
      const bytes = renderSourceDependencyProof(buildSourceDependencyProof(proofInput));
      const sha = sha256Hex(bytes);
      expect(() => parseSourceDependencyProof({ bytes: bytes.replace('20001', '20002'), expectedFileSha256: sha, expectedEnvironment: 'prod' }))
        .toThrow(/proof sha256 .* is not the recorded/);
      expect(() => parseSourceDependencyProof({ bytes, expectedFileSha256: sha, expectedEnvironment: 'dev' })).toThrow(/environment 'prod', not 'dev'/);
      const failing = bytes.replace('"owner_mismatch": 0', '"owner_mismatch": 1');
      expect(() => parseSourceDependencyProof({ bytes: failing, expectedFileSha256: sha256Hex(failing), expectedEnvironment: 'prod' }))
        .toThrow(/reports refusals/);
      const unbound = JSON.stringify({ ...JSON.parse(bytes), preparation: undefined });
      expect(() => parseSourceDependencyProof({ bytes: unbound, expectedFileSha256: sha256Hex(unbound), expectedEnvironment: 'prod' }))
        .toThrow(/does not bind a preparation record/);
      const parsed = JSON.parse(bytes);
      const unclean = JSON.stringify({ ...parsed, preparation: { ...parsed.preparation, afltables_closure: {
        ...parsed.preparation.afltables_closure, closure_dry_run: { inserted: 0, updated: 0, unresolved_identity_match: 1 } } } });
      expect(() => parseSourceDependencyProof({ bytes: unclean, expectedFileSha256: sha256Hex(unclean), expectedEnvironment: 'prod' }))
        .toThrow(/clean AFL Tables closure dry run/);
      const collapsed = JSON.stringify({ ...parsed, preparation: { ...parsed.preparation, afltables_closure: undefined } });
      expect(() => parseSourceDependencyProof({ bytes: collapsed, expectedFileSha256: sha256Hex(collapsed), expectedEnvironment: 'prod' }))
        .toThrow(/clean AFL Tables closure dry run/);
    });

    it('schema 3 binds the refusal census and the bridge; a schema 2 proof, or one missing or tampering either, is refused', () => {
      expect(SOURCE_DEPENDENCY_PROOF_SCHEMA_VERSION).toBe(3);
      const bytes = renderSourceDependencyProof(buildSourceDependencyProof(proofInput));
      const parsed = JSON.parse(bytes);
      expect(parsed.preparation.afl_api_refusal_census).toEqual(PREPARATION.afl_api_refusal_census);
      expect(parsed.preparation.afl_api_player_bridge).toEqual(PREPARATION.afl_api_player_bridge);
      const variant = (over: Record<string, unknown>, prep: Record<string, unknown> = {}) => {
        const text = JSON.stringify({ ...parsed, ...over, preparation: { ...parsed.preparation, ...prep } });
        return () => parseSourceDependencyProof({ bytes: text, expectedFileSha256: sha256Hex(text), expectedEnvironment: 'prod' });
      };
      expect(variant({ schema_version: 2 })).toThrow(/Not a source dependency proof of a supported schema/);
      expect(variant({}, { afl_api_refusal_census: undefined })).toThrow(/carries no AFL API refusal census/);
      const census = parsed.preparation.afl_api_refusal_census;
      const tampered = census.entries.map((e: AflApiRefusalCensusEntry, i: number) => (i === 0 ? { ...e, owner_source_key: 'afl_api' } : e));
      expect(variant({}, { afl_api_refusal_census: { ...census, entries: tampered } })).toThrow(/owner_source_key is "afl_api"/);
      expect(variant({}, { afl_api_refusal_census: { ...census, sha256: 'f'.repeat(64) } })).toThrow(/is not the recomputed/);
      expect(variant({}, { afl_api_player_bridge: undefined })).toThrow(/does not bind the AFL API player bridge prerequisite/);
      expect(variant({}, { afl_api_player_bridge: { ...parsed.preparation.afl_api_player_bridge, linked_providers: 668 } }))
        .toThrow(/every required provider linked/);
      expect(variant({}, { afl_api_player_bridge: { ...parsed.preparation.afl_api_player_bridge, snapshot_label: 'other' } }))
        .toThrow(/not bound to the preparation's AFL API snapshot/);
      expect(sourceProofBindingProblems({ ...buildSourceDependencyProof(proofInput), schema_version: 2 }, pre))
        .toContain('not a source dependency proof of a supported schema');
    });

    it('P: an identical frozen set lets the proof stand; Q: a changed set requires a fresh gate', () => {
      const proof = buildSourceDependencyProof(proofInput);
      expect(sourceProofBindingProblems(proof, manifestOf([reading()], '2026-09-28T10:00:00Z'))).toEqual([]);
      const changed = manifestOf([reading(), reading({ family: 'F2', target_row: 'data_overrides:id=3', match_key: KEY_B })]);
      expect(sourceProofBindingProblems(proof, changed).join('\n')).toMatch(/rerun the source gate against the frozen manifest/);
      expect(sourceProofBindingProblems({ ...proof, source_database: 'afldb_dev' }, pre)).toContain('proof source database is not the prepared source');
    });
  });

  describe('T: preparation guards (the tool never writes the switch)', () => {
    it('refuses a disabled or unread switch, and any database disagreement', () => {
      expect(preparationDatabaseProblems({ controlDatabase: 'afldb_test', importDatabase: 'afldb_test', aflApiCurrentSeasonEnabled: true })).toEqual([]);
      expect(preparationDatabaseProblems({ controlDatabase: 'afldb_test', importDatabase: 'afldb_test', aflApiCurrentSeasonEnabled: false }).join())
        .toMatch(/afl_api_current_season_enabled on afldb_test is false/);
      expect(preparationDatabaseProblems({ controlDatabase: 'afldb_test', importDatabase: 'afldb_test', aflApiCurrentSeasonEnabled: null }).join())
        .toMatch(/is null/);
      expect(preparationDatabaseProblems({ controlDatabase: 'afldb_test', importDatabase: 'afldb_prod', aflApiCurrentSeasonEnabled: true }))
        .toEqual([
          "AFLDB_IMPORT_DATABASE_URL session is 'afldb_prod', not 'afldb_test'",
          "the control and import sessions disagree on current_database() ('afldb_test' vs 'afldb_prod')",
        ]);
    });

    it('binds every retained snapshot by manifest sha, season, and AFL Tables-first order', () => {
      const shaA = 'a'.repeat(64);
      const shaB = 'b'.repeat(64);
      const shaC = 'c'.repeat(64);
      const afltables = {
        source: 'afltables' as const, label: 'settle-2026-2026-09-26-0941', expectedManifestSha256: shaA, actualManifestSha256: shaA,
        expectedBundleSha256: shaC, actualBundleSha256: shaC, season: 2026,
      };
      const aflApi = { source: 'afl_api' as const, label: 'afl-api-2026-2026-09-25-235854', expectedManifestSha256: shaB, actualManifestSha256: shaB, season: 2026 };
      expect(retainedSnapshotProblems([afltables, aflApi], [2026])).toEqual([]);
      expect(retainedSnapshotProblems([aflApi, afltables], [2026]).join()).toMatch(/order must be afltables then afl_api/);
      expect(retainedSnapshotProblems([aflApi], [2026]).join()).toMatch(/order must be/);
      expect(retainedSnapshotProblems([{ ...afltables, actualManifestSha256: shaB }, aflApi], [2026]).join())
        .toMatch(/afltables 'settle-2026-2026-09-26-0941': manifest sha256 b+ is not the recorded a+/);
      expect(retainedSnapshotProblems([afltables, { ...aflApi, season: 2025 }], [2026]).join()).toMatch(/season 2025 is not the in-progress season 2026/);
      expect(retainedSnapshotProblems([afltables, aflApi], []).join()).toMatch(/exactly one in-progress season/);
      // The AFL Tables bundle is not in its manifest, so it carries its own binding.
      expect(retainedSnapshotProblems([{ ...afltables, actualBundleSha256: shaA }, aflApi], [2026]).join())
        .toMatch(/observations\.json sha256 a+ is not the recorded c+/);
      expect(retainedSnapshotProblems([{ ...afltables, expectedBundleSha256: 'x' }, aflApi], [2026]).join())
        .toMatch(/expected observations\.json sha256 is not 64 lowercase hex/);
      expect(retainedSnapshotProblems([afltables, { ...aflApi, integrityProblems: ["'x.json' has changed"] }], [2026]))
        .toEqual(["afl_api 'afl-api-2026-2026-09-25-235854': 'x.json' has changed"]);
    });

    it('refuses preparation over a season some other source already owns', () => {
      expect(preexistingSeasonOwnershipProblems(2026, [])).toEqual([]);
      expect(preexistingSeasonOwnershipProblems(2026, [{ owner_source_key: 'afltables', matches: 217 }])).toEqual([]);
      const refused = preexistingSeasonOwnershipProblems(2026, [
        { owner_source_key: 'afltables', matches: 200 }, { owner_source_key: 'afl_api', matches: 17 }, { owner_source_key: null, matches: 1 },
      ]);
      expect(refused).toHaveLength(2);
      expect(refused.join('\n')).toMatch(/17 season-2026 match\(es\) are already 'afl_api'-owned.*rebuild afldb_test/);
      expect(refused.join('\n')).toMatch(/1 season-2026 match\(es\) are already unowned/);
    });
  });

  describe('preparation post-conditions (§21.2 step 5)', () => {
    const zeros = (source: 'afltables' | 'afl_api') =>
      Object.fromEntries(PREPARATION_ZERO_COUNTERS[source].map((k) => [k, 0]));
    const step = (over: Partial<SettleStepSummary> = {}): SettleStepSummary => ({
      source: 'afl_api', mode: 'apply', halt: null, rollbackReason: null, completeness: 'complete',
      applied: true, counters: { ...zeros('afl_api'), corroboratedForeignOwned: 217 }, ...over,
    });

    it('passes a clean run and refuses every other shape', () => {
      expect(settleStepProblems(step())).toEqual([]);
      expect(settleStepProblems(step({ source: 'afltables', counters: zeros('afltables') }))).toEqual([]);
      expect(settleStepProblems(step({ mode: 'dry-run', applied: false }))).toEqual([]);
      expect(settleStepProblems(step({ halt: 'afl_api_match_absence' })).join()).toMatch(/halted \(afl_api_match_absence\)/);
      expect(settleStepProblems(step({ rollbackReason: 'require_complete_source' })).join()).toMatch(/rolled back/);
      // A dry run's own 'dry_run' rollback is expected; on an apply, or any other reason on a dry run, it is a STOP.
      expect(settleStepProblems(step({ mode: 'dry-run', applied: false, rollbackReason: 'dry_run' }))).toEqual([]);
      expect(settleStepProblems(step({ rollbackReason: 'dry_run' })).join()).toMatch(/apply: rolled back \(dry_run\)/);
      expect(settleStepProblems(step({ mode: 'dry-run', applied: false, rollbackReason: 'require_complete_source' })).join())
        .toMatch(/dry-run: rolled back \(require_complete_source\)/);
      expect(settleStepProblems(step({ completeness: 'incomplete' })).join()).toMatch(/completeness is incomplete, not complete/);
      expect(settleStepProblems(step({ completeness: null })).join()).toMatch(/completeness is null/);
      expect(settleStepProblems(step({ applied: false })).join()).toMatch(/expected a committed apply, got applied=false/);
      expect(settleStepProblems(step({ counters: null })).join()).toMatch(/no counters were reported/);
    });

    it('names an AFL API foreign_owned_collision as a STOP, and a missing counter as one too', () => {
      expect(settleStepProblems(step({ counters: { ...zeros('afl_api'), foreignOwnedCollision: 2 } })))
        .toEqual(['afl_api apply: foreignOwnedCollision = 2, must be 0']);
      expect(settleStepProblems(step({ source: 'afltables', counters: { ...zeros('afltables'), venueUnmapped: undefined } })))
        .toEqual(['afltables apply: counter venueUnmapped is missing']);
    });

    describe('Q-252-10: the AFL Tables initial apply and its closure dry run', () => {
      const atCounters = (over: Record<string, number> = {}) => ({
        ...zeros('afltables'), canonicalRowsInserted: 0, canonicalRowsUpdated: 0, canonicalApplicationsLogged: 0, ...over,
      });
      const initial = (over: Record<string, number> = {}, s: Partial<SettleStepSummary> = {}) => step({
        source: 'afltables', counters: atCounters({ canonicalRowsInserted: 9, canonicalApplicationsLogged: 3, unresolvedIdentityMatch: 1, ...over }), ...s,
      });
      const closure = (over: Record<string, number> = {}, s: Partial<SettleStepSummary> = {}) => step({
        source: 'afltables', mode: 'dry-run', applied: false, counters: atCounters(over), ...s,
      });

      it('the initial apply tolerates unresolvedIdentityMatch alone, bounded by the rows it inserted', () => {
        expect(afltablesFirstApplyProblems(initial())).toEqual([]);
        expect(afltablesFirstApplyProblems(initial({ unresolvedIdentityMatch: 0 }))).toEqual([]);
        // The plain §21.2 guard still refuses the same apply: the tolerance is not general.
        expect(settleStepProblems(initial())).toEqual(['afltables apply: unresolvedIdentityMatch = 1, must be 0']);
        expect(afltablesFirstApplyProblems(initial({ unresolvedIdentityMatch: 4, canonicalRowsInserted: 0 })).join())
          .toMatch(/unresolvedIdentityMatch = 4 exceeds the 0 canonical rows this apply inserted/);
        expect(afltablesFirstApplyProblems(initial({ unresolvedIdentityMatch: -1 })).join()).toMatch(/not a count/);
      });

      it('any OTHER non-zero counter on the initial apply refuses immediately', () => {
        expect(afltablesFirstApplyProblems(initial({ unresolvedIdentityPlayer: 1 })))
          .toEqual(['afltables initial apply: unresolvedIdentityPlayer = 1, must be 0']);
        expect(afltablesFirstApplyProblems(initial({ canonicalApplyFailures: 2 })))
          .toEqual(['afltables initial apply: canonicalApplyFailures = 2, must be 0']);
        expect(afltablesFirstApplyProblems(initial({}, { completeness: 'incomplete' })).join()).toMatch(/completeness is incomplete/);
        expect(afltablesFirstApplyProblems(initial({}, { rollbackReason: 'dry_run' })).join()).toMatch(/initial apply: rolled back \(dry_run\)/);
        expect(afltablesFirstApplyProblems(initial({}, { applied: false })).join()).toMatch(/expected a committed apply/);
        // Only the AFL Tables apply carries the contract.
        expect(afltablesFirstApplyProblems(step({ counters: { ...zeros('afl_api'), unresolvedIdentityMatch: 1 } })).join())
          .toMatch(/covers the AFL Tables apply only/);
        expect(afltablesFirstApplyProblems(closure()).join()).toMatch(/covers the AFL Tables apply only/);
      });

      it('the closure dry run must be all zero, write nothing, and treats rollbackReason dry_run as expected', () => {
        expect(afltablesClosureDryRunProblems(closure())).toEqual([]);
        expect(afltablesClosureDryRunProblems(closure({}, { rollbackReason: 'dry_run' }))).toEqual([]);
        expect(afltablesClosureDryRunProblems(closure({ unresolvedIdentityMatch: 1 })))
          .toEqual(['afltables closure dry-run: unresolvedIdentityMatch = 1, must be 0']);
        expect(afltablesClosureDryRunProblems(closure({ canonicalRowsInserted: 1 })))
          .toEqual(['afltables closure dry-run: canonicalRowsInserted = 1, must be 0 (no canonical mutation)']);
        expect(afltablesClosureDryRunProblems(closure({ canonicalRowsUpdated: 1, canonicalApplicationsLogged: 1 }))).toHaveLength(2);
        expect(afltablesClosureDryRunProblems(closure({}, { rollbackReason: 'require_complete_source' })).join()).toMatch(/rolled back/);
        expect(afltablesClosureDryRunProblems(closure({}, { applied: true })).join()).toMatch(/expected a rolled-back dry run/);
        expect(afltablesClosureDryRunProblems(closure({}, { halt: 'x' })).join()).toMatch(/halted \(x\)/);
        expect(afltablesClosureDryRunProblems(closure({}, { counters: { ...atCounters(), canonicalRowsUpdated: undefined } })))
          .toEqual(['afltables closure dry-run: counter canonicalRowsUpdated is missing']);
        expect(afltablesClosureDryRunProblems(initial()).join()).toMatch(/closure pass is an AFL Tables dry run/);
      });

      it('Q-252-11: the preview dry run shares the bounded transient tolerance, and nothing else', () => {
        const preview = (over: Record<string, number> = {}, s: Partial<SettleStepSummary> = {}) =>
          closure({ canonicalRowsInserted: 9, canonicalApplicationsLogged: 3, unresolvedIdentityMatch: 1, ...over }, s);
        expect(afltablesPreviewDryRunProblems(preview())).toEqual([]);
        expect(afltablesPreviewDryRunProblems(preview({}, { rollbackReason: 'dry_run' }))).toEqual([]);
        // The closure contract still refuses the same result: the preview proves nothing.
        expect(afltablesClosureDryRunProblems(preview()).join()).toMatch(/unresolvedIdentityMatch = 1, must be 0/);
        // Bound exceeded.
        expect(afltablesPreviewDryRunProblems(preview({ unresolvedIdentityMatch: 10 })))
          .toEqual(['afltables preview dry-run: unresolvedIdentityMatch = 10 exceeds the 9 canonical rows this dry-run inserted; '
            + 'it cannot be the pending period scores of new matches']);
        expect(afltablesPreviewDryRunProblems(preview({ unresolvedIdentityMatch: -1 })).join()).toMatch(/not a count/);
        // Any other counter, incompleteness, a halt, or an unexpected rollback.
        expect(afltablesPreviewDryRunProblems(preview({ foreignOwnedCollision: 1 })))
          .toEqual(['afltables preview dry-run: foreignOwnedCollision = 1, must be 0']);
        expect(afltablesPreviewDryRunProblems(preview({}, { completeness: 'incomplete' })).join()).toMatch(/completeness is incomplete/);
        expect(afltablesPreviewDryRunProblems(preview({}, { halt: 'x' })).join()).toMatch(/halted \(x\)/);
        expect(afltablesPreviewDryRunProblems(preview({}, { rollbackReason: 'require_complete_source' })).join())
          .toMatch(/preview dry-run: rolled back \(require_complete_source\)/);
        expect(afltablesPreviewDryRunProblems(preview({}, { applied: true })).join()).toMatch(/expected a rolled-back dry run/);
        // Only the AFL Tables dry run carries it.
        expect(afltablesPreviewDryRunProblems(initial()).join()).toMatch(/preview contract covers the AFL Tables dry run only/);
        // An already-prepared source previews clean without any special case.
        expect(afltablesPreviewDryRunProblems(closure())).toEqual([]);
      });
    });
  });

  describe('D-252-12: AFL API refusal evidence and the narrow preparation class', () => {
    const unit = {
      family: 'player_match_stats', externalRecordId: 'CD_M20260141101|CD_T80|CD_I297354', matchKey: '2026|12|2026-05-21|Hawthorn|Adelaide',
      targets: [{ targetTable: 'player_match_stats', renderedFields: ['one_percenters'] }],
    } as unknown as Parameters<typeof unitRefusalEvidence>[0];
    const result = (over: Record<string, unknown>) => ({
      targetTable: 'player_match_stats', applied: false, verb: null, rowsInserted: 0, rowsUpdated: 0, refusal: 'foreign_source_owner', ...over,
    }) as Parameters<typeof unitRefusalEvidence>[1];
    const zeros = Object.fromEntries(PREPARATION_ZERO_COUNTERS.afl_api.map((k) => [k, 0]));
    const apiStep = (census: readonly unknown[] | null, over: Partial<SettleStepSummary> = {}, refusals = census?.length ?? 0): SettleStepSummary => ({
      source: 'afl_api', mode: 'apply', halt: null, rollbackReason: null, completeness: 'complete', applied: true,
      counters: { ...zeros, canonicalApplyRefusals: refusals, corroboratedForeignOwned: 217 },
      refusalCensus: census as AflApiRefusalCensusEntry[] | null, ...over,
    });
    const entry = (over: Partial<AflApiCanonicalRefusalEvidence> = {}) => canonicalAflApiRefusalCensus([refusal(over)])[0];

    it('an ordinary refusal carries the applier reason and the owner it read; an identity refusal is represented too', () => {
      expect(unitRefusalEvidence(unit, result({ ownerSourceKey: 'afltables' }))).toEqual(refusal());
      expect(unitRefusalEvidence(unit, result({ refusal: 'nothing_to_write' }))).toEqual(refusal({ refusal: 'nothing_to_write', ownerSourceKey: null }));
      expect(matchIdentityRefusalEvidence('CD_M1', KEY, ['round_code', 'match_date'])).toEqual({
        family: 'match', externalRecordId: 'CD_M1', targetTable: 'matches', refusal: 'identity_change_requires_review',
        matchKey: KEY, renderedFields: ['round_code', 'match_date'], ownerSourceKey: null,
      });
    });

    it('the owner reported is the one E3 judged: a key when owned, null when absent or unreadable', () => {
      const targetKey = { player_id: 1, match_id: 2 };
      expect(judgedOwnerSourceKey({ status: 'resolved', entity: 'player_match_stats', targetKey, ownership: { state: 'owned', sourceKey: 'afltables' } } as never)).toBe('afltables');
      expect(judgedOwnerSourceKey({ status: 'resolved', entity: 'player_match_stats', targetKey, ownership: { state: 'unowned' } } as never)).toBeNull();
      expect(judgedOwnerSourceKey({ status: 'resolved', entity: 'player_match_stats', targetKey, ownership: { state: 'indeterminate' } } as never)).toBeNull();
      expect(judgedOwnerSourceKey({ status: 'new_target', entity: 'player_match_stats', targetKey } as never)).toBeNull();
    });

    it('every canonicalApplyRefusals increment in the settle pushes evidence at the same site, and E3 stays strict', () => {
      const settle = readFileSync(join(process.cwd(), 'src', 'lib', 'acquisition', 'settle-afl-api.ts'), 'utf8');
      const increments = settle.match(/counters\.canonicalApplyRefusals \+= 1;/g) ?? [];
      const paired = settle.match(/counters\.canonicalApplyRefusals \+= 1;\s*(?:\/\/[^\n]*\n\s*)*refs\.refusalEvidence\.push\(/g) ?? [];
      expect(increments).toHaveLength(2);
      expect(paired).toHaveLength(increments.length);
      const apply = readFileSync(join(process.cwd(), 'src', 'lib', 'acquisition', 'canonical-apply.ts'), 'utf8');
      // The E3 table is unchanged: a different owner is refused, never adopted.
      expect(apply).toMatch(/ownership\.sourceKey === promotingSourceKey\s*\? \{ verdict: 'updateable' \}\s*: \{ verdict: 'refused', detail: 'foreign_source_owner' \}/);
      expect(apply).toMatch(/results\.push\(\{ \.\.\.refused\(target\.targetTable, ownership\.detail\), ownerSourceKey: judgedOwnerSourceKey\(fresh\.identity\) \}\)/);
    });

    it('the census is deterministic: input order and field order do not change it or its digest', () => {
      const a = [refusal(), refusal({ externalRecordId: 'CD_M2|CD_T1|CD_I2', renderedFields: ['tackles', 'kicks'] })];
      const b = [...a].reverse().map((e) => ({ ...e, renderedFields: [...e.renderedFields].reverse() }));
      expect(canonicalAflApiRefusalCensus(b)).toEqual(canonicalAflApiRefusalCensus(a));
      expect(aflApiRefusalCensusSha256(canonicalAflApiRefusalCensus(b))).toBe(aflApiRefusalCensusSha256(canonicalAflApiRefusalCensus(a)));
      expect(canonicalAflApiRefusalCensus(a).map((e) => e.rendered_fields)).toContainEqual(['kicks', 'tackles']);
      expect(aflApiRefusalCensusSha256([entry({ ownerSourceKey: 'afl_api' })])).not.toBe(aflApiRefusalCensusSha256([entry()]));
      expect(aflApiRefusalCensusSha256([])).toMatch(/^[0-9a-f]{64}$/);
    });

    it('PASS: zero refusals, and one or many player_match_stats + foreign_source_owner + afltables', () => {
      expect(aflApiPreparationStepProblems(apiStep([]))).toEqual([]);
      expect(aflApiPreparationStepProblems(apiStep([entry()]))).toEqual([]);
      expect(aflApiPreparationStepProblems(apiStep(CENSUS))).toEqual([]);
      expect(aflApiPreparationStepProblems(apiStep(CENSUS, { mode: 'dry-run', applied: false, rollbackReason: 'dry_run' }))).toEqual([]);
      // The aggregate-zero rule is unchanged everywhere else: the plain guard still refuses.
      expect(settleStepProblems(apiStep(CENSUS))).toEqual([`afl_api apply: canonicalApplyRefusals = ${CENSUS.length}, must be 0`]);
    });

    it('FAIL: any single property outside the class', () => {
      const fails: [Partial<AflApiCanonicalRefusalEvidence>, RegExp][] = [
        [{ targetTable: 'matches' }, /target_table is "matches"/],
        [{ family: 'match' }, /family is "match"/],
        [{ ownerSourceKey: 'afl_api' }, /owner_source_key is "afl_api"/],
        [{ ownerSourceKey: 'manual_admin_edit' }, /owner_source_key is "manual_admin_edit"/],
        [{ ownerSourceKey: null }, /owner_source_key is null/],
        [{ refusal: 'ownership_indeterminate' }, /refusal is "ownership_indeterminate"/],
        [{ refusal: 'manual_authority_conflict' }, /refusal is "manual_authority_conflict"/],
        [{ refusal: 'stale_canonical_target' }, /refusal is "stale_canonical_target"/],
        [{ refusal: 'nothing_to_write' }, /refusal is "nothing_to_write"/],
        [{ refusal: 'possible_existing_match' }, /refusal is "possible_existing_match"/],
        [{ renderedFields: [] }, /rendered_fields must be a non-empty list/],
      ];
      for (const [over, pattern] of fails) {
        expect(aflApiPreparationStepProblems(apiStep([entry(over)])).join('\n')).toMatch(pattern);
      }
      const identity = canonicalAflApiRefusalCensus([matchIdentityRefusalEvidence('CD_M1', KEY, ['match_date'])]);
      expect(aflApiPreparationStepProblems(apiStep([...CENSUS, ...identity].sort((x, y) => (JSON.stringify(x) < JSON.stringify(y) ? -1 : 1))))
        .join('\n')).toMatch(/refusal is "identity_change_requires_review"/);
    });

    it('FAIL: a missing census, a counter above or below it, malformed or reordered entries, and every other counter stays strict', () => {
      expect(aflApiPreparationStepProblems(apiStep(null, {}, 36)).join()).toMatch(/no refusal census was reported/);
      expect(aflApiPreparationStepProblems(apiStep(CENSUS, {}, CENSUS.length + 1)).join()).toMatch(/canonicalApplyRefusals = 3 but the refusal census has 2/);
      expect(aflApiPreparationStepProblems(apiStep(CENSUS, {}, 1)).join()).toMatch(/canonicalApplyRefusals = 1 but the refusal census has 2/);
      expect(aflApiPreparationStepProblems(apiStep([{ ...CENSUS[0], rendered_fields: ['b', 'a'] }])).join()).toMatch(/not sorted and unique/);
      expect(aflApiPreparationStepProblems(apiStep([{ ...CENSUS[0], extra: 1 }])).join()).toMatch(/census entry fields are/);
      expect(aflApiPreparationStepProblems(apiStep([...CENSUS].reverse())).join()).toMatch(/not in canonical order/);
      expect(aflApiPreparationStepProblems(apiStep([CENSUS[0], CENSUS[0]])).join()).toMatch(/not in canonical order, or repeats/);
      expect(aflApiPreparationStepProblems(apiStep(CENSUS, { counters: { ...zeros, canonicalApplyRefusals: 2, foreignOwnedCollision: 1 } })))
        .toEqual(['afl_api apply: foreignOwnedCollision = 1, must be 0']);
      for (const key of ['canonicalApplyFailures', 'unresolvedIdentityPlayer', 'unresolvedIdentityMatch', 'manualAuthorityRefusals']) {
        expect(aflApiPreparationStepProblems(apiStep(CENSUS, { counters: { ...zeros, canonicalApplyRefusals: 2, [key]: 1 } })))
          .toEqual([`afl_api apply: ${key} = 1, must be 0`]);
      }
      expect(aflApiPreparationStepProblems(apiStep(CENSUS, { completeness: 'incomplete' })).join()).toMatch(/completeness is incomplete/);
      expect(aflApiPreparationStepProblems({ ...apiStep([]), source: 'afltables' }).join()).toMatch(/covers the AFL API settle only/);
      expect(aflApiRefusalCensusProblems(CENSUS, 'x', 'w').join()).toMatch(/not a count/);
    });

    it('parity: identical censuses pass; an added, removed or changed entry is named', () => {
      expect(aflApiRefusalCensusParityProblems(CENSUS, [...CENSUS])).toEqual([]);
      expect(aflApiRefusalCensusParityProblems(CENSUS, CENSUS.slice(1)).join('\n')).toMatch(/only in the dry run: .*CD_I/);
      expect(aflApiRefusalCensusParityProblems(CENSUS.slice(1), CENSUS).join('\n')).toMatch(/only in the apply: /);
      for (const over of [{ refusal: 'ownership_indeterminate' as const }, { ownerSourceKey: 'afl_api' }, { renderedFields: ['kicks'] },
        { targetTable: 'matches' as const }, { family: 'match' }, { matchKey: 'other' }]) {
        const changed = aflApiRefusalCensusParityProblems([entry()], [entry(over)]);
        expect(changed[0]).toMatch(/changed between the dry run \(1, [0-9a-f]{64}\) and the apply \(1, [0-9a-f]{64}\)/);
        expect(changed).toHaveLength(3);
      }
    });
  });

  describe('D-252-13: the player bridge judges (DB-free)', () => {
    const SNAP = 'afl-api-2026-2026-09-25-235854';
    const M = 'afb2a754943fba59a48eabf0bf01dbae7e64046e012318864dc84f68c96907c7';
    const linked = (identity: string | null = 'players/K/Karl_Amon.html') => ({ disposition: 'linked', candidate_player_id: 7974, candidate_player_identity: identity });
    const artefact = (over: Record<string, unknown> = {}) => ({
      match_method: 'afl_api_stat_vector_season', snapshot_label: SNAP, snapshot_manifest_sha256: M, season: 2026,
      providers: { CD_I297354: linked(), CD_I1: linked('players/A/A.html') }, ...over,
    });
    const judge = (a: Record<string, unknown>, over: Record<string, unknown> = {}) => playerBridgeArtefactProblems({
      artefact: a, expectedFileSha256: 'e'.repeat(64), actualFileSha256: 'e'.repeat(64), aflApiLabel: SNAP, aflApiManifestSha256: M,
      season: 2026, requiredProviderIds: ['CD_I1', 'CD_I297354'], ...over,
    });
    const report = (over: Partial<PlayerBridgeImportCounts> = {}): PlayerBridgeImportCounts => ({
      outcome: 'COMMITTED', linked: 1, alreadyLinked: 1, alreadyLinkedHuman: 0, contradictionsWithheld: [], playerCollisionsWithheld: [],
      findingsRecorded: 0, findingsAlreadyOpen: 0, stops: [], hintMismatches: [], importBatchId: '500', ...over,
    });

    it('accepts exactly the bridge built for this snapshot, covering exactly its providers by stable identity', () => {
      expect(judge(artefact())).toEqual([]);
    });

    it('refuses another snapshot, manifest, season, class or byte hash', () => {
      expect(judge(artefact({ snapshot_label: 'afl-api-2026-2026-09-20-000000' })).join()).toMatch(/built for snapshot .* not the retained/);
      expect(judge(artefact({ snapshot_manifest_sha256: 'f'.repeat(64) })).join()).toMatch(/names snapshot manifest/);
      expect(judge(artefact({ season: 2025 })).join()).toMatch(/season 2025, not 2026/);
      expect(judge(artefact({ match_method: 'afl_api_stat_vector' })).join()).toMatch(/accepts only 'afl_api_stat_vector_season'/);
      expect(judge(artefact(), { actualFileSha256: 'd'.repeat(64) }).join()).toMatch(/player bridge artefact sha256 d+ is not the recorded e+/);
    });

    it('refuses a missing required provider, an extra one, an unresolved or contradictory one, and a numeric-id-only link', () => {
      expect(judge(artefact({ providers: { CD_I1: linked() } })).join()).toMatch(/1 required provider\(s\) are absent from the bridge: CD_I297354/);
      expect(judge(artefact({ providers: { ...artefact().providers as object, CD_I9: linked() } })).join()).toMatch(/not required by the snapshot: CD_I9/);
      expect(judge(artefact({ providers: { CD_I1: linked(), CD_I297354: { disposition: 'unresolved' } } })).join()).toMatch(/CD_I297354: disposition "unresolved"/);
      expect(judge(artefact({ providers: { CD_I1: linked(), CD_I297354: { disposition: 'contradictory' } } })).join()).toMatch(/disposition "contradictory"/);
      expect(judge(artefact({ providers: { CD_I1: linked(), CD_I297354: linked(null) } })).join()).toMatch(/CD_I297354: no candidate_player_identity \(a numeric id alone/);
      expect(judge(artefact(), { requiredProviderIds: [] }).join()).toMatch(/requires no provider player/);
    });

    it('the loader report must close the census with no contradiction, collision, stop or finding', () => {
      expect(playerBridgeImportProblems(report(), 'COMMITTED', 2)).toEqual([]);
      expect(playerBridgeImportProblems(report({ outcome: 'READ_ONLY', importBatchId: null }), 'READ_ONLY', 2)).toEqual([]);
      expect(playerBridgeImportProblems(report({ linked: 0, alreadyLinked: 2 }), 'COMMITTED', 2)).toEqual([]); // idempotent replay
      expect(playerBridgeImportProblems(report({ contradictionsWithheld: ['CD_I1'], alreadyLinked: 0 }), 'COMMITTED', 2).join())
        .toMatch(/contradictions withheld: CD_I1[\s\S]*1 provider\(s\) linked or already linked, but the snapshot requires 2/);
      expect(playerBridgeImportProblems(report({ playerCollisionsWithheld: ['CD_I1'] }), 'COMMITTED', 2).join()).toMatch(/player collisions withheld/);
      expect(playerBridgeImportProblems(report({ stops: [{}] }), 'COMMITTED', 2).join()).toMatch(/do not resolve through their stable identity/);
      expect(playerBridgeImportProblems(report({ findingsAlreadyOpen: 1 }), 'COMMITTED', 2).join()).toMatch(/1 bridge finding/);
      expect(playerBridgeImportProblems(report({ outcome: 'ROLLED_BACK' }), 'COMMITTED', 2).join()).toMatch(/outcome ROLLED_BACK, expected COMMITTED/);
      expect(playerBridgeImportProblems(report({ importBatchId: null }), 'COMMITTED', 2).join()).toMatch(/no import batch/);
    });

    it('the read-back needs every required provider linked once, and no new human authority', () => {
      const row = (externalId: string, status = 'unique', playerId: number | null = 1) => ({ externalId, status, playerId });
      expect(playerBridgePostApplyProblems(['A', 'B'], [row('A'), row('B')], 0)).toEqual([]);
      expect(playerBridgePostApplyProblems(['A', 'B'], [row('A'), row('B', 'resolved')], 1)).toEqual([]);
      expect(playerBridgePostApplyProblems(['A', 'B'], [row('A')], 0)).toEqual(['B: 0 afl_api identity row(s), expected exactly 1']);
      expect(playerBridgePostApplyProblems(['A'], [row('A', 'unique', null)], 0)).toEqual(['A: not linked to a player (status unique)']);
      expect(playerBridgePostApplyProblems(['A'], [row('A', 'ambiguous')], 0)).toEqual(['A: status ambiguous, not a link']);
      expect(playerBridgePostApplyProblems(['A'], [row('A', 'resolved')], 0).join()).toMatch(/never introduces human authority/);
    });

    it('verifyAflApiPlayerBridge reports a missing or unreadable artefact instead of inventing one', () => {
      const root = mkdtempSync(join(tmpdir(), 'issue252-bridge-'));
      try {
        const api = { label: SNAP, manifestSha256: M, season: 2026 };
        expect(verifyAflApiPlayerBridge(root, join(root, 'absent.json'), 'e'.repeat(64), api).problems.join()).toMatch(/no player bridge artefact at/);
        writeFileSync(join(root, 'b.json'), '[1]');
        expect(verifyAflApiPlayerBridge(root, join(root, 'b.json'), 'e'.repeat(64), api)).toMatchObject({
          loaded: null, problems: [expect.stringMatching(/player bridge refused: not a JSON object/)],
        });
        // An object bridge, but no retained snapshot to derive the required census from.
        writeFileSync(join(root, 'c.json'), JSON.stringify(artefact()));
        expect(verifyAflApiPlayerBridge(root, join(root, 'c.json'), 'e'.repeat(64), api).problems.join()).toMatch(/player bridge refused:/);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    });
  });

  describe('prepare-promotion-source: arguments', () => {
    const sha = (c: string) => c.repeat(64);
    const base = [
      '--acknowledge', 'afldb_test',
      '--afltables-label', 'settle-2026-2026-09-22-0444', '--expect-afltables-manifest-sha256', sha('a'),
      '--expect-afltables-bundle-sha256', sha('b'),
      '--afl-api-label', 'afl-api-2026-2026-09-25-235854', '--expect-afl-api-manifest-sha256', sha('c'),
      '--afl-api-player-bridge', '/home/arm/backups/afldb/b.json', '--expect-afl-api-player-bridge-sha256', sha('e'),
    ];

    it('D-252-13: the player bridge and its recorded sha256 are mandatory in every mode', () => {
      expect(parsePrepareArgs([...base, '--validate-only'])).toMatchObject({
        aflApiPlayerBridge: '/home/arm/backups/afldb/b.json', aflApiPlayerBridgeSha256: sha('e'),
      });
      for (const mode of [['--validate-only'], ['--dry-run'], ['--apply', '--record-out', 'r.json']]) {
        expect(() => parsePrepareArgs([...base.slice(0, -4), ...mode])).toThrow(/--afl-api-player-bridge is required/);
        expect(() => parsePrepareArgs([...base.slice(0, -2), ...mode])).toThrow(/--expect-afl-api-player-bridge-sha256 is required/);
      }
    });

    it('requires the acknowledgement, exactly one mode, and --record-out with --apply only', () => {
      expect(parsePrepareArgs([...base, '--validate-only']).mode).toBe('validate-only');
      expect(parsePrepareArgs([...base, '--apply', '--record-out', 'r.json']).recordOut).toBe('r.json');
      expect(() => parsePrepareArgs([...base.slice(2), '--dry-run'])).toThrow(/--acknowledge afldb_test is required/);
      expect(() => parsePrepareArgs(['--acknowledge', 'afldb_prod', ...base.slice(2), '--dry-run'])).toThrow(/--acknowledge afldb_test/);
      expect(() => parsePrepareArgs(base)).toThrow(/Exactly one of/);
      expect(() => parsePrepareArgs([...base, '--dry-run', '--apply'])).toThrow(/Exactly one of/);
      expect(() => parsePrepareArgs([...base, '--apply'])).toThrow(/--apply requires --record-out/);
      expect(() => parsePrepareArgs([...base, '--dry-run', '--record-out', 'r.json'])).toThrow(/written by --apply only/);
      expect(() => parsePrepareArgs([...base, '--dry-run', '--fixtures-only'])).toThrow(/Unknown argument '--fixtures-only'/);
      expect(() => parsePrepareArgs([...base.slice(0, 3), '../escape', ...base.slice(4), '--dry-run']))
        .toThrow(/--afltables-label '\.\.\/escape' is not a snapshot label/);
    });
  });

  describe('prepare-promotion-source: source-specific retained inputs', () => {
    let root: string;
    const LABEL_AT = 'settle-2026-2026-09-22-0444';
    const LABEL_API = 'afl-api-2026-2026-09-25-235854';
    const put = (rel: string, text: string) => {
      const full = join(root, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, text);
      return full;
    };
    const writeAfltables = (over: { manifestPath?: string; tamperCsv?: boolean } = {}) => {
      const csv = 'Season,Round\n2026,1\n';
      put(`data/sources/afltables/fitzroy_core/${LABEL_AT}/results.csv`, csv);
      const manifestFile = put(`docs/rebuild-manifests/afltables_fitzroy_core/${LABEL_AT}.json`, JSON.stringify({
        mode: 'acquire', snapshot_label: LABEL_AT, acquisition_kind: 'in_season_partial',
        working_directory: `data/sources/afltables/fitzroy_core/${LABEL_AT}`,
        in_season: { season: 2026 }, files: [{ dataset: 'results', filename: 'results.csv', sha256: sha256Hex(csv) }],
      }));
      if (over.tamperCsv) put(`data/sources/afltables/fitzroy_core/${LABEL_AT}/results.csv`, 'Season,Round\n2026,2\n');
      const manifestSha = sha256Hex(readFileSync(manifestFile));
      const bundleFile = put(`data/sources/afltables/fitzroy_core/${LABEL_AT}/observations.json`, JSON.stringify({
        snapshot_label: LABEL_AT, manifest_sha256: manifestSha, season: 2026,
        manifest_path: over.manifestPath ?? manifestFile.replace(/\\/g, '/'),
      }));
      return { manifestSha, bundleSha: sha256Hex(readFileSync(bundleFile)) };
    };
    const writeAflApi = (kind = 'afl_api_match_snapshot') => {
      const fixture = '{"id":"CD_M20260140101"}';
      put(`data/sources/afl_api/matches/${LABEL_API}/CD_M20260140101/fixture.json`, fixture);
      const manifestFile = put(`data/sources/afl_api/matches/${LABEL_API}/manifest.json`, JSON.stringify({
        source_key: 'afl_api', acquisition_kind: kind, season: 2026,
        files: [{ file: 'CD_M20260140101/fixture.json', sha256: sha256Hex(fixture) }],
      }));
      return sha256Hex(readFileSync(manifestFile));
    };
    const noValidate = { validateBundle: () => undefined };

    beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'issue252-prep-')); });
    afterEach(() => { rmSync(root, { recursive: true, force: true }); });

    it('verifies the AFL Tables manifest, its CSVs and the separately bound observations.json', () => {
      const { manifestSha, bundleSha } = writeAfltables();
      const b = verifyAflTablesRetainedSnapshot(root, LABEL_AT, manifestSha, bundleSha, noValidate);
      expect(b).toMatchObject({ source: 'afltables', season: 2026, actualManifestSha256: manifestSha, actualBundleSha256: bundleSha, integrityProblems: [] });
    });

    it('refuses a changed CSV, and a bundle naming another checkout\'s manifest', () => {
      const tampered = writeAfltables({ tamperCsv: true });
      expect(verifyAflTablesRetainedSnapshot(root, LABEL_AT, tampered.manifestSha, tampered.bundleSha, noValidate).integrityProblems)
        .toEqual(["'results.csv' has changed since acquisition (sha256 mismatch)"]);
      const elsewhere = writeAfltables({ manifestPath: '/home/arm/projects/afldb/docs/rebuild-manifests/afltables_fitzroy_core/x.json' });
      expect(verifyAflTablesRetainedSnapshot(root, LABEL_AT, elsewhere.manifestSha, elsewhere.bundleSha, noValidate).integrityProblems.join())
        .toMatch(/manifest_path .* is not this checkout's manifest/);
    });

    it('reports a missing AFL Tables snapshot instead of inventing one', () => {
      const b = verifyAflTablesRetainedSnapshot(root, LABEL_AT, 'a'.repeat(64), 'b'.repeat(64), noValidate);
      expect(b.actualManifestSha256).toBe('');
      expect(b.integrityProblems.join('\n')).toMatch(/no manifest at .*settle-2026-2026-09-22-0444\.json[\s\S]*no observations\.json/);
    });

    it('verifies the AFL API manifest.json beside its payloads, and refuses fixtures-only and tampering', () => {
      const sha = writeAflApi();
      expect(verifyAflApiRetainedSnapshot(root, LABEL_API, sha)).toMatchObject({ season: 2026, actualManifestSha256: sha, integrityProblems: [] });
      put(`data/sources/afl_api/matches/${LABEL_API}/CD_M20260140101/fixture.json`, '{"id":"changed"}');
      expect(verifyAflApiRetainedSnapshot(root, LABEL_API, sha).integrityProblems.join()).toMatch(/has changed since acquisition/);
      rmSync(join(root, 'data'), { recursive: true, force: true });
      writeAflApi('afl_api_fixture_snapshot');
      expect(verifyAflApiRetainedSnapshot(root, LABEL_API, sha).integrityProblems.join()).toMatch(/--fixtures-only acquisition/);
    });
  });

  describe('prepare-promotion-source: the run (fake settles, no database)', () => {
    let root: string;
    const sha = (c: string) => c.repeat(64);
    const argv = (mode: string[]) => [
      '--acknowledge', 'afldb_test',
      '--afltables-label', 'settle-2026-2026-09-22-0444', '--expect-afltables-manifest-sha256', sha('a'),
      '--expect-afltables-bundle-sha256', sha('b'),
      '--afl-api-label', 'afl-api-2026-2026-09-25-235854', '--expect-afl-api-manifest-sha256', sha('c'),
      '--afl-api-player-bridge', 'bridge.json', '--expect-afl-api-player-bridge-sha256', sha('e'),
      ...mode,
    ];
    const zeros = (source: 'afltables' | 'afl_api') => Object.fromEntries(PREPARATION_ZERO_COUNTERS[source].map((k) => [k, 0]));
    // D-252-13: three required providers; one newly linked (the CD_I297354 shape), two already linked.
    const REQUIRED = ['CD_I1000001', 'CD_I1000002', 'CD_I297354'];
    const verifiedBridge = (over: Partial<VerifiedPlayerBridge> = {}): VerifiedPlayerBridge => ({
      path: 'bridge.json', fileSha256: sha('e'), requiredProviderIds: REQUIRED,
      artefact: {
        match_method: 'afl_api_stat_vector_season', built_from_database: 'afldb_test', season: 2026,
        tool: 'tools/current-season/emit-afl-api-player-bridge-test.ts', player_identity_contract: 'afldb_player_identity_v1',
        snapshot_label: 'afl-api-2026-2026-09-25-235854', snapshot_manifest_sha256: sha('c'),
      },
      loaded: { path: 'bridge.json', fileSha256: sha('e'), evidenceClass: 'afl_api_stat_vector_season', rows: REQUIRED.map(() => ({})) } as unknown as LoadedBridgeArtefact,
      problems: [],
      ...over,
    });
    const bridgeReport = (mode: string, over: Partial<BridgeImportReport> = {}): BridgeImportReport => ({
      mode: mode as BridgeImportReport['mode'],
      artefact: { path: 'bridge.json', sha256: sha('e'), evidenceClass: 'afl_api_stat_vector_season', linkedRows: REQUIRED.length },
      outcome: mode === 'apply' ? 'COMMITTED' : 'READ_ONLY', linked: 1, alreadyLinked: 2, alreadyLinkedHuman: 0,
      contradictionsWithheld: [], playerCollisionsWithheld: [], findingsRecorded: 0, findingsAlreadyOpen: 0,
      hintMismatches: [{ externalId: 'CD_I297354', hintPlayerId: 7974, resolvedPlayerId: 9001 }] as BridgeImportReport['hintMismatches'],
      stops: [], importBatchId: mode === 'apply' ? '500' : null,
      ...over,
    });
    // As the real settles return them: batch ids are decimal text, and an AFL API dry run reports
    // its own deliberate rollback as 'dry_run'.
    // Q-252-10: a first AFL Tables apply on a fresh source counts each new match's pending period
    // scores as unresolvedIdentityMatch; the same-label dry run afterwards is all zero.
    const atCounters = (over: Record<string, number> = {}) => ({
      ...zeros('afltables'), canonicalRowsInserted: 0, canonicalRowsUpdated: 0, canonicalApplicationsLogged: 0, ...over,
    });
    const FIRST_APPLY = atCounters({ unresolvedIdentityMatch: 1, canonicalRowsInserted: 9, canonicalApplicationsLogged: 3 });
    const afltablesOutcome = (applied: boolean, counters: Record<string, number> = applied ? FIRST_APPLY : atCounters()) => ({
      result: { applied, batchId: applied ? '501' : null, counters },
      sourceCompleteness: { status: 'complete' },
    });
    const afltablesFake = (h: { calls: string[] }, apply: Record<string, number>, closure: Record<string, number>): PrepareDeps['settleAfltables'] =>
      async (a) => {
        h.calls.push(`afltables ${a.includes('--apply') ? 'apply' : 'dry-run'}`);
        return afltablesOutcome(a.includes('--apply'), a.includes('--apply') ? apply : closure) as unknown as
          Awaited<ReturnType<NonNullable<PrepareDeps['settleAfltables']>>>;
      };
    const aflApiOutcome = (applied: boolean, counters: Record<string, number> = zeros('afl_api'), refusalEvidence: AflApiCanonicalRefusalEvidence[] = []) => ({
      result: { applied, batchId: applied ? '502' : null, counters, halt: null, rollbackReason: applied ? null : 'dry_run', refusalEvidence },
      sourceCompleteness: { status: 'complete' },
    });
    /** An AFL API settle fake returning the given refusal evidence for each mode, counters in step. */
    const aflApiFake = (h: { calls: string[] }, dry: AflApiCanonicalRefusalEvidence[], apply: AflApiCanonicalRefusalEvidence[] = dry,
      counterOver: Partial<Record<'dry' | 'apply', number>> = {}): PrepareDeps['settleAflApi'] => async (a) => {
      const isApply = a.includes('--apply');
      h.calls.push(`afl_api ${isApply ? 'apply' : 'dry-run'}`);
      const evidence = isApply ? apply : dry;
      const refusals = (isApply ? counterOver.apply : counterOver.dry) ?? evidence.length;
      return aflApiOutcome(isApply, { ...zeros('afl_api'), canonicalApplyRefusals: refusals }, evidence) as unknown as
        Awaited<ReturnType<NonNullable<PrepareDeps['settleAflApi']>>>;
    };
    const harness = (over: Partial<PrepareDeps> = {}) => {
      const calls: string[] = [];
      const written: { path: string; text: string }[] = [];
      const deps: PrepareDeps = {
        projectRoot: root,
        sql: {} as unknown as NonNullable<PrepareDeps['sql']>,
        env: {},
        log: () => {},
        now: () => new Date('2026-09-28T00:00:00Z'),
        verifyAflTables: (_r, label, m, b) => ({
          source: 'afltables', label, season: 2026, expectedManifestSha256: m, actualManifestSha256: m,
          expectedBundleSha256: b, actualBundleSha256: b, integrityProblems: [],
        }),
        verifyAflApi: (_r, label, m) => ({ source: 'afl_api', label, season: 2026, expectedManifestSha256: m, actualManifestSha256: m, integrityProblems: [] }),
        prove: async () => {
          calls.push('prove');
          return {
            controls: { currentSeasonEnabled: true, brownlowEnabled: false },
            control: { database: 'afldb_test', role: 'afldb_owner' },
            writer: { database: 'afldb_test', role: 'afldb_import' },
          } as unknown as Awaited<ReturnType<NonNullable<PrepareDeps['prove']>>>;
        },
        readSeasonOwnership: async () => { calls.push('ownership'); return []; },
        settleAfltables: async (a, d) => {
          calls.push(`afltables ${a.filter((x) => x.startsWith('--') && x !== '--label').join(' ')} env=${JSON.stringify(d?.env)}`);
          return afltablesOutcome(a.includes('--apply')) as unknown as Awaited<ReturnType<NonNullable<PrepareDeps['settleAfltables']>>>;
        },
        settleAflApi: async (a) => {
          calls.push(`afl_api ${a.filter((x) => x.startsWith('--') && x !== '--label').join(' ')}`);
          return aflApiOutcome(a.includes('--apply')) as unknown as Awaited<ReturnType<NonNullable<PrepareDeps['settleAflApi']>>>;
        },
        writeRecord: (path, text) => { written.push({ path, text }); },
        verifyBridge: () => verifiedBridge(),
        importBridge: async (mode) => { calls.push(`bridge ${mode}`); return bridgeReport(mode); },
        readBridgeIdentities: async (_sql, ids) => {
          calls.push('bridge read-back');
          return ids.map((id) => ({ externalId: id, status: 'unique', playerId: 1 }));
        },
        ...over,
      };
      return { deps, calls, written };
    };

    beforeEach(() => {
      root = mkdtempSync(join(tmpdir(), 'issue252-run-'));
      mkdirSync(join(root, 'data', 'reference'), { recursive: true });
      writeFileSync(join(root, 'data', 'reference', 'seasons.json'), JSON.stringify({ in_progress_seasons: [2026] }));
    });
    afterEach(() => { rmSync(root, { recursive: true, force: true }); });

    it('--validate-only opens no connection and runs no settle', async () => {
      const h = harness();
      const out = await runPreparePromotionSource(argv(['--validate-only']), h.deps);
      expect(out).toMatchObject({ mode: 'validate-only', season: 2026, steps: [], record: null });
      expect(h.calls).toEqual([]);
    });

    it('--dry-run proves the database, validates the bridge read-only, then dry-runs AFL Tables only, with revalidation off', async () => {
      const h = harness();
      await runPreparePromotionSource(argv(['--dry-run']), h.deps);
      expect(h.calls).toEqual(['prove', 'ownership', 'bridge validate-only', 'afltables --dry-run --auto-apply --require-complete-source env={}']);
    });

    it('M: --apply runs the bridge, AFL Tables apply, its closure dry run, then an AFL API dry run and apply, then the record', async () => {
      const h = harness();
      const out = await runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps);
      expect(h.calls).toEqual([
        'prove', 'ownership', 'bridge validate-only', 'bridge apply', 'bridge read-back',
        'afltables --apply --auto-apply --require-complete-source env={}',
        'afltables --dry-run --auto-apply --require-complete-source env={}',
        'afl_api --dry-run --auto-apply --require-complete-source',
        'afl_api --apply --auto-apply --require-complete-source',
      ]);
      expect(h.written).toHaveLength(1);
      const record = JSON.parse(h.written[0].text);
      expect(record).toMatchObject({
        kind: 'afldb_promotion_source_preparation_record', schema_version: 3, season: 2026, source_database: 'afldb_test',
        order: ['afltables', 'afl_api'], batches: { afltables: '501', afl_api: '502' },
        inputs: [
          { source: 'afltables', label: 'settle-2026-2026-09-22-0444', manifest_sha256: sha('a'), observations_sha256: sha('b') },
          { source: 'afl_api', label: 'afl-api-2026-2026-09-25-235854', manifest_sha256: sha('c') },
        ],
        // Q-252-10: two AFL Tables results, never collapsed.
        afltables_initial_apply: {
          mode: 'apply', batch_id: '501', applied: true, completeness: 'complete', inserted: 9, updated: 0,
          unresolved_identity_match: 1, result: 'PASS (provisional: accepted by the closure dry run)',
        },
        afltables_closure_dry_run: {
          mode: 'dry-run', batch_id: null, applied: false, completeness: 'complete', inserted: 0, updated: 0,
          canonical_applications_logged: 0, unresolved_identity_match: 0, result: 'PASS',
        },
      });
      expect(record.afltables_closure_dry_run.zero_list_counters).toEqual(zeros('afltables'));
      expect(out.steps.map((s) => `${s.source}:${s.mode}`)).toEqual(['afltables:apply', 'afltables:dry-run', 'afl_api:dry-run', 'afl_api:apply']);
      // The record the real CLI writes is the record --phase source accepts, text batch ids included.
      const binding = parsePreparationRecord({
        bytes: h.written[0].text, expectedFileSha256: sha256Hex(h.written[0].text), expectedSourceDatabase: 'afldb_test',
      });
      expect(binding.batches).toEqual({ afltables: 501, afl_api: 502 });
      expect(binding.afltables_closure).toEqual({
        initial_apply: { inserted: 9, updated: 0, unresolved_identity_match: 1 },
        closure_dry_run: { inserted: 0, updated: 0, unresolved_identity_match: 0 },
      });
    });

    it('Q-252-10 negative control: a closure dry run still showing unresolvedIdentityMatch refuses before the AFL API phase', async () => {
      const h = harness();
      h.deps.settleAfltables = afltablesFake(h, FIRST_APPLY, atCounters({ unresolvedIdentityMatch: 1 }));
      await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
        .rejects.toThrow(/afltables closure dry-run did not meet[\s\S]*unresolvedIdentityMatch = 1, must be 0/);
      expect(h.calls.slice(5)).toEqual(['afltables apply', 'afltables dry-run']);
      expect(h.written).toEqual([]);
    });

    it('Q-252-10: a closure dry run that would still write refuses before the AFL API phase', async () => {
      const h = harness();
      h.deps.settleAfltables = afltablesFake(h, FIRST_APPLY, atCounters({ canonicalRowsInserted: 4, canonicalApplicationsLogged: 1 }));
      await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
        .rejects.toThrow(/canonicalRowsInserted = 4, must be 0 \(no canonical mutation\)/);
      expect(h.calls.some((c) => c.startsWith('afl_api'))).toBe(false);
      expect(h.written).toEqual([]);
    });

    it('Q-252-10: any other non-zero counter on the initial apply refuses immediately, before the closure dry run', async () => {
      const h = harness();
      h.deps.settleAfltables = afltablesFake(h, { ...FIRST_APPLY, venueUnmapped: 1 }, atCounters());
      await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
        .rejects.toThrow(/afltables initial apply did not meet[\s\S]*venueUnmapped = 1, must be 0/);
      expect(h.calls.slice(5)).toEqual(['afltables apply']);
      expect(h.written).toEqual([]);
    });

    describe('Q-252-11: --dry-run is an unproven preview', () => {
      const PREVIEW = atCounters({ unresolvedIdentityMatch: 1, canonicalRowsInserted: 9, canonicalApplicationsLogged: 3 });

      it('a fresh-source preview accepts the transient unresolvedIdentityMatch within the bound, labelled unproven', async () => {
        const lines: string[] = [];
        const h = harness({ log: (l) => lines.push(l) });
        h.deps.settleAfltables = afltablesFake(h, FIRST_APPLY, PREVIEW);
        const out = await runPreparePromotionSource(argv(['--dry-run']), h.deps);
        expect(out).toMatchObject({ mode: 'dry-run', status: 'preview-unproven', record: null });
        expect(out.steps).toHaveLength(1);
        expect(out.steps[0]).toMatchObject({ source: 'afltables', mode: 'dry-run', applied: false });
        expect(h.calls.slice(2)).toEqual(['bridge validate-only', 'afltables dry-run']);
        expect(lines).toContain('afltables preview dry-run: post-conditions PASS.');
        expect(lines).toContain('afltables preview dry-run: unresolvedIdentityMatch = 1, inserted 9, updated 0 (rolled back).');
        expect(lines.at(-1)).toBe(PREPARATION_PREVIEW_STATUS);
        expect(PREPARATION_PREVIEW_STATUS).toMatch(/^PREVIEW ONLY — UNPROVEN: transient same-run match dependencies are not yet proven resolved/);
      });

      it('refuses unresolvedIdentityMatch greater than the rows it inserted', async () => {
        const h = harness();
        h.deps.settleAfltables = afltablesFake(h, FIRST_APPLY, atCounters({ unresolvedIdentityMatch: 4, canonicalRowsInserted: 3 }));
        await expect(runPreparePromotionSource(argv(['--dry-run']), h.deps))
          .rejects.toThrow(/afltables preview dry-run did not meet[\s\S]*unresolvedIdentityMatch = 4 exceeds the 3 canonical rows/);
        expect(h.written).toEqual([]);
      });

      it('refuses any other non-zero counter, even beside the tolerated one', async () => {
        const h = harness();
        h.deps.settleAfltables = afltablesFake(h, FIRST_APPLY, { ...PREVIEW, venueUnmapped: 1 });
        await expect(runPreparePromotionSource(argv(['--dry-run']), h.deps))
          .rejects.toThrow(/afltables preview dry-run did not meet[\s\S]*venueUnmapped = 1, must be 0/);
        expect(h.written).toEqual([]);
      });

      it('writes no preparation record and no proof, and leaves no file behind', async () => {
        const h = harness({ writeRecord: undefined });
        h.deps.settleAfltables = afltablesFake(h, FIRST_APPLY, PREVIEW);
        const before = readdirSync(root, { recursive: true }).sort();
        const out = await runPreparePromotionSource(argv(['--dry-run']), h.deps);
        expect(out.record).toBeNull();
        expect(readdirSync(root, { recursive: true }).sort()).toEqual(before);
        // --record-out is refused on --dry-run, so a preview has nowhere to write one.
        await expect(runPreparePromotionSource(argv(['--dry-run', '--record-out', join(root, 'r.json')]), h.deps))
          .rejects.toThrow(/written by --apply only/);
        expect(existsSync(join(root, 'r.json'))).toBe(false);
        // The CLI never builds a proof: that is --phase source's alone, from an --apply record.
        const text = readFileSync(join(process.cwd(), 'tools', 'db', 'prepare-promotion-source.ts'), 'utf8');
        expect(text).not.toMatch(/buildSourceDependencyProof|publishSourceDependencyProof/);
      });

      it('an already-prepared source previews clean (0 / 0 / 0) with no special case', async () => {
        const h = harness();
        h.deps.settleAfltables = afltablesFake(h, FIRST_APPLY, atCounters());
        const out = await runPreparePromotionSource(argv(['--dry-run']), h.deps);
        expect(out.status).toBe('preview-unproven');
        expect(out.steps[0].counters).toMatchObject({ unresolvedIdentityMatch: 0, canonicalRowsInserted: 0, canonicalRowsUpdated: 0 });
      });

      it('--apply stays strict through its closure pass: the preview tolerance never reaches the closure', async () => {
        const h = harness();
        // The closure returns exactly what an accepted preview returns.
        h.deps.settleAfltables = afltablesFake(h, FIRST_APPLY, PREVIEW);
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
          .rejects.toThrow(/afltables closure dry-run did not meet[\s\S]*unresolvedIdentityMatch = 1, must be 0[\s\S]*canonicalRowsInserted = 9/);
        expect(h.calls.slice(5)).toEqual(['afltables apply', 'afltables dry-run']);
        expect(h.written).toEqual([]);
        const ok = harness();
        const out = await runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), ok.deps);
        expect(out.status).toBe('prepared');
      });
    });

    it('T: a disabled switch or a database disagreement refuses before any settle', async () => {
      const disabled = harness({
        prove: async () => ({
          controls: { currentSeasonEnabled: false }, control: { database: 'afldb_test', role: 'o' }, writer: { database: 'afldb_test', role: 'i' },
        }) as unknown as Awaited<ReturnType<NonNullable<PrepareDeps['prove']>>>,
      });
      await expect(runPreparePromotionSource(argv(['--dry-run']), disabled.deps)).rejects.toThrow(/afl_api_current_season_enabled on afldb_test is false/);
      expect(disabled.calls).toEqual([]);
      const wrongDb = harness({
        prove: async () => ({
          controls: { currentSeasonEnabled: true }, control: { database: 'afldb_dev', role: 'o' }, writer: { database: 'afldb_dev', role: 'i' },
        }) as unknown as Awaited<ReturnType<NonNullable<PrepareDeps['prove']>>>,
      });
      await expect(runPreparePromotionSource(argv(['--dry-run']), wrongDb.deps)).rejects.toThrow(/session is 'afldb_dev', not 'afldb_test'/);
      expect(wrongDb.calls).toEqual([]);
    });

    it('the tool source never writes the ingestion switch', () => {
      const text = readFileSync(join(process.cwd(), 'tools', 'db', 'prepare-promotion-source.ts'), 'utf8');
      expect(text).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b[\s\S]{0,80}site_settings/i);
      expect(text).not.toMatch(/writeSiteSetting|setSiteSetting/);
    });

    it('N-guard: an afl_api-owned season already in the source refuses before the AFL Tables settle', async () => {
      const h = harness({ readSeasonOwnership: async () => [{ owner_source_key: 'afl_api', matches: 217 }] });
      await expect(runPreparePromotionSource(argv(['--dry-run']), h.deps)).rejects.toThrow(/already 'afl_api'-owned/);
      expect(h.calls).toEqual(['prove']);
    });

    it('an AFL API dry-run collision stops before the AFL API apply and writes no record', async () => {
      const h = harness({
        settleAflApi: async (a) => {
          h.calls.push(`afl_api ${a.includes('--apply') ? 'apply' : 'dry-run'}`);
          return aflApiOutcome(a.includes('--apply'), { ...zeros('afl_api'), foreignOwnedCollision: 1 }) as unknown as
            Awaited<ReturnType<NonNullable<PrepareDeps['settleAflApi']>>>;
        },
      });
      await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
        .rejects.toThrow(/afl_api dry-run did not meet[\s\S]*foreignOwnedCollision = 1, must be 0/);
      expect(h.calls.at(-1)).toBe('afl_api dry-run');
      expect(h.written).toEqual([]);
    });

    it('refuses unverified inputs before any connection', async () => {
      const h = harness({
        verifyAflApi: (_r, label, m) => ({
          source: 'afl_api', label, season: 2026, expectedManifestSha256: m, actualManifestSha256: sha('d'), integrityProblems: [],
        }),
      });
      await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
        .rejects.toThrow(/not the recorded, verified snapshots[\s\S]*manifest sha256 d+ is not the recorded c+/);
      expect(h.calls).toEqual([]);
    });

    describe('D-252-13: the player bridge is a mandatory prerequisite', () => {
      it('a bridge missing a required provider, or bound to another snapshot, stops before any connection', async () => {
        for (const problems of [['1 required provider(s) are absent from the bridge: CD_I297354'], ['the bridge was built for snapshot "x"']]) {
          const h = harness({ verifyBridge: () => verifiedBridge({ problems, loaded: null }) });
          await expect(runPreparePromotionSource(argv(['--validate-only']), h.deps))
            .rejects.toThrow(/player bridge is not the recorded prerequisite[\s\S]*/);
          await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps)).rejects.toThrow(problems[0].slice(0, 20));
          expect(h.calls).toEqual([]);
        }
      });

      it('passes the verified AFL API snapshot binding to the bridge check', async () => {
        const seen: unknown[] = [];
        const h = harness({ verifyBridge: (_r, path, expected, api) => { seen.push({ path, expected, api }); return verifiedBridge(); } });
        await runPreparePromotionSource(argv(['--validate-only']), h.deps);
        expect(seen).toEqual([{ path: 'bridge.json', expected: sha('e'),
          api: { label: 'afl-api-2026-2026-09-25-235854', manifestSha256: sha('c'), season: 2026 } }]);
      });

      it('a contradiction, collision or stop in the bridge validation stops before any settle', async () => {
        for (const over of [
          { contradictionsWithheld: ['CD_I297354'] }, { playerCollisionsWithheld: ['CD_I1000001'] },
          { stops: [{ externalId: 'CD_I297354', reason: 'no_player' }] as unknown as BridgeImportReport['stops'] },
        ]) {
          const h = harness();
          h.deps.importBridge = async (mode) => { h.calls.push(`bridge ${mode}`); return bridgeReport(mode, over); };
          await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
            .rejects.toThrow(/player bridge did not close the provider census/);
          expect(h.calls).toEqual(['prove', 'ownership', 'bridge validate-only']);
          expect(h.written).toEqual([]);
        }
      });

      it('an apply that leaves a required provider unlinked, or adds human authority, stops before any settle', async () => {
        const unlinked = harness({ readBridgeIdentities: async (_s, ids) => ids.slice(1).map((id) => ({ externalId: id, status: 'unique', playerId: 1 })) });
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), unlinked.deps))
          .rejects.toThrow(/not every required provider is linked[\s\S]*CD_I1000001: 0 afl_api identity row/);
        expect(unlinked.calls.some((c) => c.startsWith('afltables'))).toBe(false);
        const human = harness({ readBridgeIdentities: async (_s, ids) => ids.map((id) => ({ externalId: id, status: 'resolved', playerId: 1 })) });
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), human.deps))
          .rejects.toThrow(/never introduces human authority/);
      });

      it('an idempotent replay (everything already linked) passes and is recorded as such', async () => {
        const h = harness();
        h.deps.importBridge = async (mode) => bridgeReport(mode, { linked: 0, alreadyLinked: 3 });
        const out = await runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps);
        expect(out.status).toBe('prepared');
        expect(out.record!.afl_api_player_bridge).toMatchObject({ apply: { linked: 0, already_linked: 3, outcome: 'COMMITTED' } });
      });

      it('the record binds the bridge bytes, snapshot, census and loader outcome — hints counted, never used', async () => {
        const h = harness();
        await runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps);
        const record = JSON.parse(h.written[0].text);
        expect(record.afl_api_player_bridge).toMatchObject({
          kind: 'afl_api_player_bridge_prerequisite',
          artefact: { path: 'bridge.json', file_sha256: sha('e'), match_method: 'afl_api_stat_vector_season',
            snapshot_label: 'afl-api-2026-2026-09-25-235854', snapshot_manifest_sha256: sha('c'), season: 2026 },
          provider_census: { required: 3, artefact_providers: 3, artefact_linked: 3 },
          validate: { outcome: 'READ_ONLY', linked: 1, already_linked: 2, candidate_player_id_hints_ignored: 1, import_batch_id: null },
          apply: { outcome: 'COMMITTED', import_batch_id: '500' },
          post_apply: { required: 3, linked: 3, unlinked: 0 },
        });
        expect(JSON.stringify(record.afl_api_player_bridge)).not.toMatch(/7974/);
      });
    });

    describe('D-252-12: the AFL API refusal census, classified and dry-run/apply identical', () => {
      const MANY = Array.from({ length: 36 }, (_, i) => refusal(i === 35 ? {} : {
        externalRecordId: `CD_M2026014${String(i).padStart(4, '0')}|CD_T10|CD_I${1000000 + i}`, matchKey: `2026|${1 + (i % 20)}|m${i}`,
        renderedFields: ['one_percenters', 'contested', 'disposals'].slice(0, 1 + (i % 3)),
      }));

      it('the current 36-row shape passes, is recorded in full, and the record parses back', async () => {
        const h = harness();
        h.deps.settleAflApi = aflApiFake(h, [...MANY].reverse(), MANY);
        const out = await runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps);
        expect(out.status).toBe('prepared');
        const census = canonicalAflApiRefusalCensus(MANY);
        expect(out.record!.afl_api_refusal_census).toEqual({
          accepted_class: AFL_API_ACCEPTED_REFUSAL_CLASS, count: 36, sha256: aflApiRefusalCensusSha256(census),
          dry_run: { count: 36, sha256: aflApiRefusalCensusSha256(census) }, apply: { count: 36, sha256: aflApiRefusalCensusSha256(census) },
          entries: census,
        });
        const binding = parsePreparationRecord({ bytes: h.written[0].text, expectedFileSha256: sha256Hex(h.written[0].text), expectedSourceDatabase: 'afldb_test' });
        expect(binding.afl_api_refusal_census.count).toBe(36);
        expect(binding.afl_api_refusal_census.entries.find((e) => e.external_record_id.endsWith('CD_I297354'))).toEqual({
          family: 'player_match_stats', external_record_id: 'CD_M20260141101|CD_T80|CD_I297354', target_table: 'player_match_stats',
          refusal: 'foreign_source_owner', match_key: '2026|12|2026-05-21|Hawthorn|Adelaide', rendered_fields: ['one_percenters'],
          owner_source_key: 'afltables',
        });
        expect(binding.afl_api_player_bridge).toMatchObject({ required_providers: 3, linked_providers: 3, import_batch_id: 500 });
      });

      it('an unapproved refusal in the dry run stops before the AFL API apply', async () => {
        for (const bad of [refusal({ targetTable: 'matches' }), refusal({ ownerSourceKey: 'manual_admin_edit' }),
          refusal({ refusal: 'ownership_indeterminate', ownerSourceKey: null })]) {
          const h = harness();
          h.deps.settleAflApi = aflApiFake(h, [refusal(), bad]);
          await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
            .rejects.toThrow(/afl_api dry-run did not meet[\s\S]*accepted class requires/);
          expect(h.calls.at(-1)).toBe('afl_api dry-run');
          expect(h.written).toEqual([]);
        }
      });

      it('a census that differs between dry run and apply stops, and writes no record', async () => {
        const changes: AflApiCanonicalRefusalEvidence[][] = [
          [refusal(), refusal({ externalRecordId: 'CD_M1|CD_T1|CD_I1' })], // added
          [], // removed
          [refusal({ renderedFields: ['one_percenters', 'tackles'] })], // changed fields
          [refusal({ matchKey: '2026|12|2026-05-22|Hawthorn|Adelaide' })], // changed match
          [refusal({ externalRecordId: 'CD_M20260141101|CD_T80|CD_I297355' })], // changed record
        ];
        for (const apply of changes) {
          const h = harness();
          h.deps.settleAflApi = aflApiFake(h, [refusal()], apply);
          await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), h.deps))
            .rejects.toThrow(/refused a different census from its dry run[\s\S]*changed between the dry run/);
          expect(h.written).toEqual([]);
        }
      });

      it('a counter that disagrees with its evidence, or evidence that is missing, stops', async () => {
        const over = harness();
        over.deps.settleAflApi = aflApiFake(over, [refusal()], [refusal()], { dry: 2 });
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), over.deps))
          .rejects.toThrow(/canonicalApplyRefusals = 2 but the refusal census has 1/);
        const under = harness();
        under.deps.settleAflApi = aflApiFake(under, [refusal(), refusal({ externalRecordId: 'CD_M1|CD_T1|CD_I1' })], undefined, { dry: 1 });
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), under.deps))
          .rejects.toThrow(/canonicalApplyRefusals = 1 but the refusal census has 2/);
        const missing = harness({
          settleAflApi: async (a) => ({
            result: { applied: a.includes('--apply'), batchId: null, counters: zeros('afl_api'), halt: null, rollbackReason: 'dry_run' },
            sourceCompleteness: { status: 'complete' },
          }) as unknown as Awaited<ReturnType<NonNullable<PrepareDeps['settleAflApi']>>>,
        });
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', 'prep.json']), missing.deps))
          .rejects.toThrow(/no refusal census was reported/);
      });
    });

    describe('ISSUE-314: --record-out is checked before anything is verified, opened or written', () => {
      /** A harness whose every step would be recorded, with the offline verifiers made to fail loudly if reached. */
      const guarded = (over: Partial<PrepareDeps> = {}) => harness({
        verifyAflTables: () => { throw new Error('REACHED: offline verification ran'); },
        verifyAflApi: () => { throw new Error('REACHED: offline verification ran'); },
        verifyBridge: () => { throw new Error('REACHED: bridge verification ran'); },
        ...over,
      });
      const refusal = /STOP: --record-out cannot be created\. Nothing has been verified, opened or written/;

      it('an existing file is refused before verification, any connection, any settle or any write, and is left untouched', async () => {
        const target = join(root, 'prep.json');
        writeFileSync(target, 'EARLIER RECORD');
        const h = guarded();
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', target]), h.deps))
          .rejects.toThrow(refusal);
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', target]), h.deps))
          .rejects.toThrow(/already exists/);
        expect(h.calls).toEqual([]);          // no prove, no ownership read, no bridge, no settle
        expect(h.written).toEqual([]);
        expect(readFileSync(target, 'utf8')).toBe('EARLIER RECORD');
      });

      it('refuses the same way on the DEFAULT writer, which no other case in this file reaches', async () => {
        const target = join(root, 'prep.json');
        writeFileSync(target, 'EARLIER RECORD');
        const h = guarded({ writeRecord: undefined });
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', target]), h.deps)).rejects.toThrow(refusal);
        expect(h.calls).toEqual([]);
        expect(readFileSync(target, 'utf8')).toBe('EARLIER RECORD');
      });

      it('an existing directory, a missing parent directory and a parent that is a file are each refused with their reason', async () => {
        mkdirSync(join(root, 'a-directory'));
        writeFileSync(join(root, 'a-file'), 'x');
        const cases: [string, RegExp][] = [
          [join(root, 'a-directory'), /already exists/],
          [join(root, 'no-such-dir', 'prep.json'), /parent directory .* does not exist/],
          [join(root, 'a-file', 'prep.json'), /its parent '.*a-file' is not a directory/],
          // A regular file further up the path (ENOTDIR on POSIX, ENOENT on Windows): refused all the same.
          [join(root, 'a-file', 'sub', 'prep.json'), /parent directory .*sub' does not exist \(or a component of its path is a file\)/],
        ];
        for (const [path, reason] of cases) {
          const h = guarded();
          await expect(runPreparePromotionSource(argv(['--apply', '--record-out', path]), h.deps)).rejects.toThrow(reason);
          expect(h.calls).toEqual([]);
          expect(h.written).toEqual([]);
        }
        expect(existsSync(join(root, 'no-such-dir'))).toBe(false);   // the check creates nothing
        expect(readFileSync(join(root, 'a-file'), 'utf8')).toBe('x'); // and leaves the file as it was
      });

      it('a new file in an existing directory still runs to the end on the default writer and writes the record once', async () => {
        const target = join(root, 'prep.json');
        const h = harness({ writeRecord: undefined });
        const out = await runPreparePromotionSource(argv(['--apply', '--record-out', target]), h.deps);
        expect(out.status).toBe('prepared');
        expect(JSON.parse(readFileSync(target, 'utf8'))).toMatchObject({ kind: 'afldb_promotion_source_preparation_record' });
        // ...and a second run to the same path is now refused up front, with the first record intact.
        const first = readFileSync(target, 'utf8');
        const again = guarded({ writeRecord: undefined });
        await expect(runPreparePromotionSource(argv(['--apply', '--record-out', target]), again.deps)).rejects.toThrow(refusal);
        expect(again.calls).toEqual([]);
        expect(readFileSync(target, 'utf8')).toBe(first);
      });

      it('the other modes have no --record-out and are not affected', async () => {
        const h = harness();
        await runPreparePromotionSource(argv(['--validate-only']), h.deps);
        await runPreparePromotionSource(argv(['--dry-run']), h.deps);
        expect(h.written).toEqual([]);
      });

      describe('recordOutProblems', () => {
        it('is empty for a new path in an existing directory, relative or absolute', () => {
          expect(recordOutProblems(join(root, 'new.json'))).toEqual([]);
          expect(recordOutProblems('issue314-never-created.json')).toEqual([]);   // resolved against the working directory
        });

        it('reports a missing parent directory, and creates neither the path nor its parent', () => {
          const problems = recordOutProblems(join(root, 'missing', 'x.json'));
          expect(problems).toHaveLength(1);                 // one reason, not a duplicate for the path itself
          expect(problems[0]).toMatch(/parent directory/);
          expect(existsSync(join(root, 'missing'))).toBe(false);
        });

        it('reports a parent that is a regular file once, and a file further up the path once, never as a second "already exists"', () => {
          writeFileSync(join(root, 'a-file'), 'x');
          expect(recordOutProblems(join(root, 'a-file', 'prep.json'))).toEqual([`its parent '${join(root, 'a-file')}' is not a directory`]);
          const deeper = recordOutProblems(join(root, 'a-file', 'sub', 'prep.json'));
          expect(deeper).toHaveLength(1);
          expect(deeper[0]).toMatch(/does not exist \(or a component of its path is a file\)/);
        });

        it('refuses a dangling symbolic link, which the exclusive write also refuses', (ctx) => {
          const link = join(root, 'dangling.json');
          try {
            symlinkSync(join(root, 'target-that-does-not-exist'), link);
          } catch {
            ctx.skip();   // creating a link needs a privilege on some Windows hosts
            return;
          }
          expect(existsSync(link)).toBe(false);                       // exists() says "free"...
          expect(recordOutProblems(link).join()).toMatch(/already exists/);   // ...lstat does not.
        });
      });
    });
  });

  describe('checker arguments: --phase dependencies, the mandatory source gate, the pre-cutover re-check', () => {
    const SHA = (c: string) => c.repeat(64);
    const SOURCE = ['--phase', 'source', '--database', 'afldb_test'];
    const GATE = ['--target-dependencies', 'a.json', '--target-dependencies-sha256', SHA('a'),
      '--preparation-record', 'p.json', '--preparation-record-sha256', SHA('b'), '--source-dependency-proof-out', 'proof.json'];
    const PROOF = ['--source-dependency-proof', 'proof.json', '--source-dependency-proof-sha256', SHA('c')];
    const REC = ['--freeze-record', '/home/arm/f.json'];
    const DEPS = ['--phase', 'dependencies', '--database', 'afldb_prod', '--dependencies-out', 'm.json'];

    it('--phase dependencies reads the live target only and always names its manifest file', () => {
      expect(parseArgs(DEPS).phase).toBe('dependencies');
      expect(() => parseArgs(DEPS.slice(0, 4))).toThrow(/Phase 'dependencies' needs --dependencies-out/);
      expect(() => parseArgs(['--phase', 'dependencies', '--database', 'afldb_test', '--dependencies-out', 'm.json']))
        .toThrow(/inspects 'afldb_prod' only/);
      expect(parseArgs(['--environment', 'dev', '--phase', 'dependencies', '--database', 'afldb_dev', '--dependencies-out', 'm.json']).environment)
        .toBe('dev');
      expect(parseArgs([...DEPS, ...REC]).freezeRecord).toBe('/home/arm/f.json');
    });

    it('the frozen re-check under prod needs the freeze record; DEV may re-check unfrozen', () => {
      expect(() => parseArgs([...DEPS, ...PROOF])).toThrow(/under --environment prod needs --freeze-record/);
      expect(parseArgs([...DEPS, ...PROOF, ...REC]).sourceDependencyProofSha256).toBe(SHA('c'));
      expect(parseArgs(['--environment', 'dev', '--phase', 'dependencies', '--database', 'afldb_dev', '--dependencies-out', 'm.json', ...PROOF])
        .sourceDependencyProof).toBe('proof.json');
    });

    it('--phase source has no opt-out, in either environment', () => {
      expect(parseArgs([...SOURCE, ...GATE])).toMatchObject({ targetDependencies: 'a.json', preparationRecord: 'p.json', sourceDependencyProofOut: 'proof.json' });
      expect(() => parseArgs(SOURCE)).toThrow(/Phase 'source' needs --target-dependencies <manifest A>, [\s\S]*--source-dependency-proof-out <file>/);
      expect(() => parseArgs(['--environment', 'dev', ...SOURCE])).toThrow(/Phase 'source' needs/);
      expect(() => parseArgs([...SOURCE, ...GATE.slice(0, 8)])).toThrow(/needs --source-dependency-proof-out <file> \(AFLDB-ISSUE-252\)/);
      expect(() => parseArgs([...SOURCE, ...GATE.slice(2)])).toThrow(/--target-dependencies and --target-dependencies-sha256 go together/);
    });

    it('pre-cutover under prod must carry the source proof; DEV opts in', () => {
      expect(() => parseArgs(['--phase', 'pre-cutover', '--database', 'afldb_prod', ...REC])).toThrow(/needs --source-dependency-proof <file>/);
      // The freeze is still named first when both are missing.
      expect(() => parseArgs(['--phase', 'pre-cutover', '--database', 'afldb_prod'])).toThrow(/needs --freeze-record/);
      expect(parseArgs(['--environment', 'dev', '--phase', 'pre-cutover', '--database', 'afldb_dev']).sourceDependencyProof).toBeUndefined();
      expect(parseArgs(['--environment', 'dev', '--phase', 'pre-cutover', '--database', 'afldb_dev', ...PROOF]).sourceDependencyProof).toBe('proof.json');
    });

    it('never silently ignores an ISSUE-252 flag, and validates every sha256', () => {
      expect(() => parseArgs(['--phase', 'restored', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod', ...REC, '--dependencies-out', 'x']))
        .toThrow(/--dependencies-out is only meaningful with --phase dependencies/);
      expect(() => parseArgs([...DEPS, ...GATE.slice(0, 4)])).toThrow(/--target-dependencies is only meaningful with --phase source/);
      expect(() => parseArgs(['--phase', 'candidate', '--database', `${CANDIDATE_PREFIX}1`, ...PROOF]))
        .toThrow(/only meaningful with --phase dependencies or --phase pre-cutover/);
      expect(() => parseArgs(['--plan', '--database', `${CANDIDATE_PREFIX}1`, '--old-database', 'afldb_prod', '--pre-cutover-dump', '/home/arm/a.dump',
        '--rebuilt-dump', '/home/arm/b.dump', '--plan-dir', 'out', ...REC, '--freeze-dump-proof', 'p', '--dependencies-out', 'x']))
        .toThrow(/--dependencies-out is only meaningful/);
      expect(() => parseArgs([...SOURCE, ...GATE.slice(0, 2), '--target-dependencies-sha256', 'ZZ'])).toThrow(/64-character lowercase sha256/);
    });
  });

  describe('target readers (contract-derived, unqualified, read-only)', () => {
    const readers = contractFamilyReaders();
    const f1 = readers.find((r) => r.family === 'F1')!;
    const f3 = readers.find((r) => r.family === 'F3')!;

    it('F1 reads every brownlow_vote_entry_state row and F3 only data_edits on matches, dangling rows included', () => {
      expect(readers.map((r) => `${r.family}:${r.table}`).sort()).toEqual(['F1:brownlow_vote_entry_state', 'F3:data_edits']);
      expect(f1.rowsSql).toContain("'brownlow_vote_entry_state:match_id=' || t.\"match_id\"::text");
      expect(f1.rowsSql).toMatch(/LEFT JOIN matches m ON m\.id = t\."match_id"/);
      expect(f1.rowsSql).not.toMatch(/WHERE/);
      expect(f3.rowsSql).toContain("'data_edits:id=' || t.\"id\"::text");
      expect(f3.rowsSql).toMatch(/LEFT JOIN matches m ON m\.id = t\."row_id"[\s\S]*WHERE t\."table_name" = 'matches'/);
      expect(f3.countSql).toMatch(/WHERE t\."table_name" = 'matches'/);
    });

    it('every reader statement is a SELECT over unqualified tables (the rehearsal reads a schema by search_path)', () => {
      for (const text of [f1.rowsSql, f1.countSql, f3.rowsSql, f3.countSql, F2_OVERRIDES_SQL, F2_COUNT_SQL, MATCHES_BY_KEY_SQL]) {
        expect(text.trim()).toMatch(/^SELECT /);
        expect(text).not.toMatch(/\bpublic\.|\b(INSERT|UPDATE|DELETE|TRUNCATE)\b/);
      }
    });

    it('F2 identities come from the override key; a key the target does not hold is indeterminate, never unowned', () => {
      const readings = f2ReadingsOf([
        { target_row: 'data_overrides:id=1', entity_type: 'matches', entity_key: KEY },
        { target_row: 'data_overrides:id=2', entity_type: 'match_coaches', entity_key: `${KEY_B}|carlton` },
        { target_row: 'data_overrides:id=3', entity_type: 'match_coaches', entity_key: 'undecodable' },
      ], [{ id: 17795, match_key: KEY, owner_source_id_present: true, owner_source_key: 'afltables' }]);
      const m = manifestOf(readings);
      expect(m.dependencies.map((d) => [d.target_row, d.match_keys, d.owner_state])).toEqual([
        ['data_overrides:id=1', [KEY], 'owned'],
        ['data_overrides:id=2', [KEY_B], 'indeterminate'],
        ['data_overrides:id=3', [], 'indeterminate'],
      ]);
      const j = judgeSourceDependencies({ manifest: m, sourceMatches: [src(), src({ id: 900002, match_key: KEY_B })] });
      expect(family(j, 'F2').refusals.map((r) => `${r.target_row}:${r.reason}`)).toEqual([
        'data_overrides:id=2:target_owner_not_owned', 'data_overrides:id=3:no_identity_in_replaced',
      ]);
    });

    it('revalidates each judged family against an independent count(*)', () => {
      const m = manifestOf([reading()]);
      expect(familyCountProblems(m, { F1: 1, F2: 0, F3: 0 })).toEqual([]);
      expect(familyCountProblems(m, { F1: 2, F2: 0, F3: 0 })).toEqual(['F1: 1 dependencies read but count(*) is 2']);
      expect(familyCountProblems(m, { F1: 1, F2: 0 })).toEqual(['F3: no independent row count was taken']);
    });
  });

  describe('the preparation record the proof binds', () => {
    const record = {
      kind: PREPARATION_RECORD_KIND, schema_version: PREPARATION_RECORD_SCHEMA_VERSION, prepared_at: '2026-09-28T00:00:00.000Z', season: 2026,
      source_database: 'afldb_test', writer_role: 'afldb_import', order: ['afltables', 'afl_api'],
      inputs: [
        { source: 'afltables', label: PREPARATION.afltables.label, manifest_sha256: PREPARATION.afltables.manifest_sha256,
          observations_sha256: PREPARATION.afltables.observations_sha256 },
        { source: 'afl_api', label: PREPARATION.afl_api.label, manifest_sha256: PREPARATION.afl_api.manifest_sha256 },
      ],
      steps: RECORD_STEPS,
      batches: { afltables: 501, afl_api: 502 },
      ...recordAfltablesResults(),
      ...recordV3Extras(),
    };
    const parse = (value: unknown) => {
      const bytes = `${JSON.stringify(value, null, 2)}\n`;
      return parsePreparationRecord({ bytes, expectedFileSha256: sha256Hex(bytes), expectedSourceDatabase: 'afldb_test' });
    };

    it('binds the record sha256, both labels and hashes, and both batches', () => {
      const bytes = `${JSON.stringify(record, null, 2)}\n`;
      expect(parse(record)).toEqual({ ...PREPARATION, record_sha256: sha256Hex(bytes) });
    });

    it('refuses a tampered, foreign, reordered or incomplete record', () => {
      const bytes = JSON.stringify(record);
      expect(() => parsePreparationRecord({ bytes, expectedFileSha256: 'e'.repeat(64), expectedSourceDatabase: 'afldb_test' }))
        .toThrow(/Preparation record sha256 .* is not the recorded/);
      expect(() => parse({ ...record, source_database: 'afldb_dev' })).toThrow(/is for 'afldb_dev', not 'afldb_test'/);
      expect(() => parse({ ...record, order: ['afl_api', 'afltables'] })).toThrow(/order is/);
      expect(() => parse({ ...record, steps: record.steps.slice(0, 2) })).toThrow(/committed, complete afl_api apply/);
      expect(() => parse({ ...record, inputs: [record.inputs[0]] })).toThrow(/both retained inputs/);
      expect(() => parse({ ...record, kind: 'other' })).toThrow(/Not a preparation record/);
      expect(() => parse({ ...record, schema_version: 1 })).toThrow(/Unsupported preparation record schema_version 1/);
    });

    it('Q-252-10: refuses a record missing either AFL Tables result, skipping the closure, or with an unclean closure', () => {
      expect(() => parse({ ...record, afltables_closure_dry_run: undefined })).toThrow(/does not carry both AFL Tables results/);
      expect(() => parse({ ...record, afltables_initial_apply: undefined })).toThrow(/does not carry both AFL Tables results/);
      expect(() => parse({ ...record, steps: [RECORD_STEPS[0], RECORD_STEPS[2], RECORD_STEPS[3]] })).toThrow(/steps are .* not /);
      expect(() => parse({ ...record, ...recordAfltablesResults({ unresolvedIdentityMatch: 1 }) }))
        .toThrow(/Q-252-10 contract[\s\S]*afltables closure dry-run: unresolvedIdentityMatch = 1, must be 0/);
      expect(() => parse({ ...record, ...recordAfltablesResults({ canonicalRowsUpdated: 2 }) }))
        .toThrow(/afltables closure dry-run: canonicalRowsUpdated = 2, must be 0 \(no canonical mutation\)/);
      const initial = recordAfltablesResults().afltables_initial_apply;
      expect(() => parse({ ...record, afltables_initial_apply: { ...initial, counters: { ...initial.counters, venueUnmapped: 1 } } }))
        .toThrow(/afltables initial apply: venueUnmapped = 1, must be 0/);
      expect(() => parse({ ...record, afltables_initial_apply: { ...initial, batch_id: '777' } })).toThrow(/initial apply batch is not/);
    });

    it('schema 3 only: a schema 2 record is refused, however clean', () => {
      expect(PREPARATION_RECORD_SCHEMA_VERSION).toBe(3);
      expect(() => parse({ ...record, schema_version: 2 })).toThrow(/Unsupported preparation record schema_version 2/);
    });

    it('D-252-12: re-judges the census from its entries — hash, order, class, count and dry-run/apply parity', () => {
      const census = record.afl_api_refusal_census;
      expect(() => parse({ ...record, afl_api_refusal_census: undefined })).toThrow(/carries no AFL API refusal census/);
      expect(() => parse({ ...record, afl_api_refusal_census: { ...census, sha256: 'f'.repeat(64) } })).toThrow(/sha256 f+ is not the recomputed/);
      expect(() => parse({ ...record, afl_api_refusal_census: { ...census, entries: [...census.entries].reverse() } })).toThrow(/not in canonical order/);
      expect(() => parse({ ...record, afl_api_refusal_census: { ...census, count: 3 } })).toThrow(/canonicalApplyRefusals = 3 but the refusal census has 2/);
      expect(() => parse({ ...record, afl_api_refusal_census: { ...census, accepted_class: 'any' } })).toThrow(/names class "any"/);
      // A string claim never stands in for entries.
      expect(() => parse({ ...record, afl_api_refusal_census: { accepted_class: AFL_API_ACCEPTED_REFUSAL_CLASS, count: 2, sha256: census.sha256, accepted: true } }))
        .toThrow(/no refusal census was reported/);
      // An unapproved entry, re-hashed so only the classifier can catch it.
      const bad = canonicalAflApiRefusalCensus([refusal({ ownerSourceKey: 'manual_admin_edit' })]);
      expect(() => parse({ ...record, counters: { afl_api: { canonicalApplyRefusals: 1 } }, afl_api_refusal_census: aflApiRefusalCensusEvidence(bad, bad) }))
        .toThrow(/owner_source_key is "manual_admin_edit"/);
      expect(() => parse({ ...record, counters: { afl_api: { canonicalApplyRefusals: 5 } } })).toThrow(/canonicalApplyRefusals \(5\) is not its refusal census count 2/);
      expect(() => parse({ ...record, afl_api_refusal_census: { ...census, dry_run: { count: 2, sha256: 'a'.repeat(64) } } }))
        .toThrow(/dry run refusal census is not the bound census/);
      // Zero refusals is a legitimate census.
      expect(parse({ ...record, counters: { afl_api: { canonicalApplyRefusals: 0 } }, afl_api_refusal_census: aflApiRefusalCensusEvidence([], []) })
        .afl_api_refusal_census.count).toBe(0);
    });

    it('D-252-13: re-judges the bridge prerequisite against the record\'s own AFL API input', () => {
      const bridge = record.afl_api_player_bridge;
      expect(() => parse({ ...record, afl_api_player_bridge: undefined })).toThrow(/carries no AFL API player bridge prerequisite/);
      expect(() => parse({ ...record, afl_api_player_bridge: { ...bridge, artefact: { ...bridge.artefact, snapshot_label: 'other' } } }))
        .toThrow(/built for snapshot "other"/);
      expect(() => parse({ ...record, afl_api_player_bridge: { ...bridge, artefact: { ...bridge.artefact, snapshot_manifest_sha256: 'f'.repeat(64) } } }))
        .toThrow(/another AFL API snapshot manifest/);
      expect(() => parse({ ...record, afl_api_player_bridge: { ...bridge, apply: { ...bridge.apply, contradictions_withheld: ['CD_I297354'] } } }))
        .toThrow(/contradictions withheld: CD_I297354/);
      expect(() => parse({ ...record, afl_api_player_bridge: { ...bridge, post_apply: { ...bridge.post_apply, linked: 668, unlinked: 1 } } }))
        .toThrow(/post-apply read-back does not show every required provider linked/);
      expect(() => parse({ ...record, afl_api_player_bridge: { ...bridge, provider_census: { ...bridge.provider_census, artefact_providers: 670 } } }))
        .toThrow(/not exactly the required census/);
      expect(() => parse({ ...record, afl_api_player_bridge: { ...bridge, apply: { ...bridge.apply, outcome: 'ROLLED_BACK' } } }))
        .toThrow(/outcome ROLLED_BACK, expected COMMITTED/);
    });
  });

  describe('the gates against in-memory databases (A/P/Q/R and the no-offset rule, DB-free)', () => {
    type FakeRow = Record<string, unknown>;
    const readers = contractFamilyReaders();
    const f1 = readers.find((r) => r.family === 'F1')!;
    const f3 = readers.find((r) => r.family === 'F3')!;
    type FakeTarget = {
      f1?: FakeRow[]; f3?: FakeRow[]; overrides?: FakeRow[]; matches?: FakeRow[];
      counts?: Partial<Record<'F1' | 'F2' | 'F3', number>>; batches?: number[];
    };
    function fakeDb(db: FakeTarget): Query {
      return async (text, params) => {
        if (text === f1.rowsSql) return db.f1 ?? [];
        if (text === f3.rowsSql) return db.f3 ?? [];
        if (text === f1.countSql) return [{ n: db.counts?.F1 ?? (db.f1 ?? []).length }];
        if (text === f3.countSql) return [{ n: db.counts?.F3 ?? (db.f3 ?? []).length }];
        if (text === F2_OVERRIDES_SQL) return db.overrides ?? [];
        if (text === F2_COUNT_SQL) return [{ n: db.counts?.F2 ?? (db.overrides ?? []).length }];
        if (text === MATCHES_BY_KEY_SQL) {
          const keys = params![0] as string[];
          return (db.matches ?? []).filter((m) => keys.includes(String(m.match_key)));
        }
        if (text === DATABASE_OID_SQL) return [{ oid: '16385' }];
        if (text === PREPARATION_BATCHES_SQL) {
          const ids = params![0] as number[];
          return (db.batches ?? []).filter((b) => ids.includes(b)).map((id) => ({ id: String(id) }));
        }
        throw new Error(`unexpected SQL: ${text.slice(0, 80)}`);
      };
    }
    const f1Row = (id: number, key: string, owner: string | null = 'afltables') => ({
      target_row: `brownlow_vote_entry_state:match_id=${id}`, match_key: key, match_present: true,
      owner_present: owner !== null, owner_key: owner,
    });
    const match = (id: number, key: string, owner: string | null = 'afltables') => ({
      id: String(id), match_key: key, owner_present: owner !== null, owner_key: owner,
    });
    // Target ids (17795...) and source ids (900001...) are disjoint: resolution is by match_key alone (I).
    const TARGET: FakeTarget = {
      f1: [f1Row(17795, KEY)],
      f3: [{ target_row: 'data_edits:id=4401', match_key: KEY, match_present: true, owner_present: true, owner_key: 'afltables' }],
      overrides: [{ target_row: 'data_overrides:id=12', entity_type: 'match_coaches', entity_key: `${KEY}|sydney` }],
      matches: [match(17795, KEY)],
    };
    const SOURCE_DB: FakeTarget = { matches: [match(900001, KEY)], batches: [501, 502] };

    let dir: string;
    let logSpy: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), 'issue252-gates-'));
      logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    });
    afterEach(() => {
      rmSync(dir, { recursive: true, force: true });
      logSpy.mockRestore();
    });
    const opts = (extra: Partial<Options>): Options => ({
      environment: 'prod', dsnEnv: 'AFLDB_OWNER_DATABASE_URL', plan: false, checklist: false, allowFixtureIdentities: false, ...extra,
    });

    async function captureA(target: FakeTarget = TARGET) {
      const out = join(dir, `a-${Math.random().toString(16).slice(2)}.json`);
      const report = new Report();
      await runDependenciesPhase(fakeDb(target), opts({ phase: 'dependencies', database: 'afldb_prod', dependenciesOut: out }), report);
      return { report, path: out, bytes: existsSync(out) ? readFileSync(out, 'utf8') : '' };
    }

    async function judge(manifestPath: string, manifestSha: string, source: FakeTarget = SOURCE_DB) {
      const recordBytes = `${JSON.stringify({
        kind: PREPARATION_RECORD_KIND, schema_version: PREPARATION_RECORD_SCHEMA_VERSION, prepared_at: PREPARATION.prepared_at,
        season: 2026, source_database: 'afldb_test',
        order: ['afltables', 'afl_api'],
        inputs: [{ source: 'afltables', ...PREPARATION.afltables }, { source: 'afl_api', ...PREPARATION.afl_api }],
        steps: RECORD_STEPS,
        batches: PREPARATION.batches,
        ...recordAfltablesResults(),
        ...recordV3Extras(),
      })}\n`;
      const recordPath = join(dir, 'prep.json');
      if (!existsSync(recordPath)) writeFileSync(recordPath, recordBytes, 'utf8');
      const o = opts({
        phase: 'source', database: 'afldb_test', targetDependencies: manifestPath, targetDependenciesSha256: manifestSha,
        preparationRecord: recordPath, preparationRecordSha256: sha256Hex(readFileSync(recordPath, 'utf8')),
        sourceDependencyProofOut: join(dir, `proof-${Math.random().toString(16).slice(2)}.json`),
      });
      const inputs = readSourceDependencyInputs(o);
      const report = new Report();
      const gate = await gateSourceDependencies(fakeDb(source), inputs, report);
      publishSourceDependencyProof(o, inputs, gate, report, '2026-09-28T01:00:00.000Z');
      const proofBytes = existsSync(o.sourceDependencyProofOut!) ? readFileSync(o.sourceDependencyProofOut!, 'utf8') : null;
      return { report, gate, proofBytes, proofPath: o.sourceDependencyProofOut! };
    }

    it('A: --phase dependencies writes a manifest the parser accepts, with every family counted', async () => {
      const { report, bytes } = await captureA();
      expect(report.failed).toBe(false);
      const m = parseDependencyManifest({ bytes, expectedFileSha256: sha256Hex(bytes), expectedEnvironment: 'prod' });
      expect(m.families).toEqual({ F1: { status: 'judged', rows: 1 }, F2: { status: 'judged', rows: 1 }, F3: { status: 'judged', rows: 1 } });
      expect(m).toMatchObject({ target_database_oid: 16385, freeze_token: null });
    });

    it('AFLDB-ISSUE-233: a census refusal on the live target writes NO manifest A; a zero census leaves it as before', async () => {
      const SCOPE = { firstSeason: 1897, lastSeason: 2025, excludedSeasons: [2026] };
      const withCensus = (owned: Record<number, number>): Query => {
        const inner = fakeDb(TARGET);
        return async (text, params) => {
          if (text === AFL_API_OWNERSHIP_SCHEMA_SQL) return [{ current_database: 'afldb_prod', matches: true, sources: true, source_id: true }];
          if (text === AFL_API_OWNERSHIP_COUNTS_SQL) return Object.entries(owned).map(([season, n]) => ({ season, n: String(n) }));
          return inner(text, params);
        };
      };
      // main()'s order: the census, then runDependenciesPhase on the same report.
      const phase = async (owned: Record<number, number>) => {
        const out = join(dir, `a-${Math.random().toString(16).slice(2)}.json`);
        const report = new Report();
        const q = withCensus(owned);
        await gateAflApiOwnership(q, 'target afldb_prod', 'afldb_prod', SCOPE, report);
        await runDependenciesPhase(q, opts({ phase: 'dependencies', database: 'afldb_prod', dependenciesOut: out }), report);
        return { report, written: existsSync(out), bytes: existsSync(out) ? readFileSync(out, 'utf8') : '' };
      };
      const refused = await phase({ 2025: 1 });
      expect(refused.report.failed).toBe(true);
      expect(refused.written).toBe(false);
      expect(refused.report.results.map((r) => r.gate)).not.toContain('Dependency manifest written');

      const zero = await phase({ 2026: 3 });
      const before = await captureA();
      expect(zero.report.failed).toBe(false);
      expect(zero.report.results.slice(1).map((r) => [r.gate, r.verdict]))
        .toEqual(before.report.results.map((r) => [r.gate, r.verdict]));
      const strip = (bytes: string) => {
        const m = parseDependencyManifest({ bytes, expectedFileSha256: sha256Hex(bytes), expectedEnvironment: 'prod' });
        return { ...m, captured_at: 'x' };
      };
      expect(strip(zero.bytes)).toEqual(strip(before.bytes));
    });

    it('refuses to publish a manifest whose reader disagrees with count(*), and never overwrites one', async () => {
      const short = await captureA({ ...TARGET, counts: { F2: 2 } });
      expect(short.report.failed).toBe(true);
      expect(short.bytes).toBe('');
      const out = join(dir, 'exists.json');
      writeFileSync(out, 'x', 'utf8');
      await expect(runDependenciesPhase(fakeDb(TARGET), opts({ phase: 'dependencies', database: 'afldb_prod', dependenciesOut: out }), new Report()))
        .rejects.toThrow(/already exists/);
    });

    it('M/I: the source gate PASSes by match_key and owner, and only then writes the proof', async () => {
      const a = await captureA();
      const { report, proofBytes } = await judge(a.path, sha256Hex(a.bytes));
      expect(report.failed).toBe(false);
      expect(report.results.filter((r) => /source dependency gate F[123]/.test(r.gate)).map((r) => r.verdict)).toEqual(['PASS', 'PASS', 'PASS']);
      const proof = parseSourceDependencyProof({ bytes: proofBytes!, expectedFileSha256: sha256Hex(proofBytes!), expectedEnvironment: 'prod' });
      expect(proof.preparation.afltables).toEqual(PREPARATION.afltables);
      expect(proof.families.map((f) => [f.family, f.resolved, f.ownership_matched])).toEqual([['F1', 1, 1], ['F2', 1, 1], ['F3', 1, 1]]);
    });

    it('N: an afl_api-owned source match refuses owner_mismatch, and no proof is written', async () => {
      const a = await captureA();
      const { report, proofBytes } = await judge(a.path, sha256Hex(a.bytes), { ...SOURCE_DB, matches: [match(900001, KEY, 'afl_api')] });
      expect(report.failed).toBe(true);
      expect(proofBytes).toBeNull();
      const f1Gate = report.results.find((r) => /source dependency gate F1/.test(r.gate))!;
      expect(f1Gate.lines.join('\n')).toMatch(/owner mismatch 1[\s\S]*STOP brownlow_vote_entry_state:match_id=17795: owner_mismatch .*target owner afltables, source owner afl_api/);
      expect(report.results.find((r) => r.gate === 'Source dependency proof NOT written')).toBeDefined();
    });

    it('one passing family never offsets another; a missing preparation batch refuses the proof too', async () => {
      const a = await captureA({ ...TARGET, f1: [f1Row(17796, KEY_B)], matches: [match(17795, KEY), match(17796, KEY_B)] });
      const { report } = await judge(a.path, sha256Hex(a.bytes));
      expect(report.results.filter((r) => /source dependency gate F[123]/.test(r.gate)).map((r) => r.verdict)).toEqual(['FAIL', 'PASS', 'PASS']);
      const b = await captureA();
      const missingBatch = await judge(b.path, sha256Hex(b.bytes), { ...SOURCE_DB, batches: [501] });
      expect(missingBatch.report.results.find((r) => /preparation record belongs/.test(r.gate))!.verdict).toBe('FAIL');
      expect(missingBatch.proofBytes).toBeNull();
    });

    it('S: --phase source refuses a manifest whose sha256 is not the recorded one, before any database', async () => {
      const a = await captureA();
      await expect(judge(a.path, 'f'.repeat(64))).rejects.toThrow(/Dependency manifest file sha256 .* is not the recorded/);
    });

    it('P: frozen re-check PASSes on an identical set; Q: a new dependency makes the proof stale; R: judging B then STOPs', async () => {
      const a = await captureA();
      const { proofBytes } = await judge(a.path, sha256Hex(a.bytes));
      const proof = parseSourceDependencyProof({ bytes: proofBytes!, expectedFileSha256: sha256Hex(proofBytes!), expectedEnvironment: 'prod' });

      const same = new Report();
      const bSame = join(dir, 'b-same.json');
      await runDependenciesPhase(fakeDb(TARGET), opts({ phase: 'dependencies', database: 'afldb_prod', dependenciesOut: bSame }), same, undefined, proof);
      expect(same.failed).toBe(false);
      expect(same.results.at(-1)!.gate).toMatch(/frozen dependency re-check/);

      const grown: FakeTarget = { ...TARGET, f3: [...TARGET.f3!, { target_row: 'data_edits:id=4402', match_key: KEY_B, match_present: true, owner_present: true, owner_key: 'afltables' }] };
      const stale = new Report();
      const bGrown = join(dir, 'b-grown.json');
      await runDependenciesPhase(fakeDb(grown), opts({ phase: 'dependencies', database: 'afldb_prod', dependenciesOut: bGrown }), stale, undefined, proof);
      expect(stale.failed).toBe(true);
      expect(stale.results.at(-1)!.lines.join('\n')).toMatch(/rerun the source gate against the frozen manifest[\s\S]*STALE/);
      expect(existsSync(bGrown)).toBe(true); // B is kept: it is the input of the rerun.

      const bBytes = readFileSync(bGrown, 'utf8');
      const rerun = await judge(bGrown, sha256Hex(bBytes));
      expect(rerun.report.results.find((r) => /source dependency gate F3/.test(r.gate))!.lines.join('\n'))
        .toMatch(/STOP data_edits:id=4402: identity_absent_in_candidate match_key 2026\|3\|2026-03-19\|Carlton\|Richmond/);
      expect(rerun.proofBytes).toBeNull();
    });

    it('pre-cutover re-derives the frozen set live and refuses a stale proof', async () => {
      const a = await captureA();
      const { proofBytes } = await judge(a.path, sha256Hex(a.bytes));
      const proof = parseSourceDependencyProof({ bytes: proofBytes!, expectedFileSha256: sha256Hex(proofBytes!), expectedEnvironment: 'prod' });
      const ok = new Report();
      await gateFrozenDependencyRecheck(fakeDb(TARGET), opts({ phase: 'pre-cutover', database: 'afldb_prod' }), proof, ok);
      expect(ok.failed).toBe(false);
      const drift = new Report();
      await gateFrozenDependencyRecheck(fakeDb({ ...TARGET, f1: [f1Row(17795, KEY, 'afl_api')] }), opts({ phase: 'pre-cutover', database: 'afldb_prod' }), proof, drift);
      expect(drift.failed).toBe(true);
    });

    it('the capture is exactly the manifest the phase writes (same bytes up to captured_at)', async () => {
      const { manifest } = await captureTargetDependencyManifest(fakeDb(TARGET), { environment: 'prod', database: 'afldb_prod', capturedAt: 'x' });
      const a = await captureA();
      expect(JSON.parse(a.bytes).dependency_set_sha256).toBe(manifest.dependency_set_sha256);
    });
  });

  describe('code_test_db A–V rehearsal harness (DB-free; the rehearsal itself is not run here)', () => {
    it('covers every case A..T once, plus U (a non-afltables season match refuses preparation) and V (the unproven preview), in order', () => {
      expect(REHEARSAL_CASES.map((c) => c.id)).toEqual([...'ABCDEFGHIJKLMNOPQRSTUV']);
      expect(REHEARSAL_CASES.find((c) => c.id === 'U')!.proves).toMatch(/afl_api|non-afltables|already/i);
      expect(REHEARSAL_CASES.find((c) => c.id === 'V')!.proves).toMatch(/preview[\s\S]*unproven[\s\S]*no preparation record/i);
      expect(REHEARSAL_CASES.every((c) => c.proves.length > 0)).toBe(true);
    });

    it('writes code_test_db only, and needs the acknowledgement for anything that writes', () => {
      expect(SOURCE_DEPENDENCY_REHEARSAL).toMatchObject({ database: 'code_test_db', targetLabel: 'afldb_prod', sourceLabel: 'afldb_test' });
      expect(parseSourceDependencyRehearsalArgs(['run', '--acknowledge', 'code_test_db', '--out', 'ev'])).toEqual({ step: 'run', out: 'ev' });
      expect(parseSourceDependencyRehearsalArgs(['residue'])).toEqual({ step: 'residue' });
      expect(parseSourceDependencyRehearsalArgs(['teardown', '--acknowledge', 'code_test_db'])).toEqual({ step: 'teardown', seasonAsFound: null });
      expect(parseSourceDependencyRehearsalArgs(['teardown', '--acknowledge', 'code_test_db', '--season-as-found', 's.json']))
        .toEqual({ step: 'teardown', seasonAsFound: 's.json' });
      expect(() => parseSourceDependencyRehearsalArgs(['run', '--acknowledge', 'afldb_test', '--out', 'ev'])).toThrow(SourceDependencyRehearsalRefused);
      expect(() => parseSourceDependencyRehearsalArgs(['run', '--acknowledge', 'code_test_db'])).toThrow(SourceDependencyRehearsalRefused);
      expect(() => parseSourceDependencyRehearsalArgs(['teardown'])).toThrow(SourceDependencyRehearsalRefused);
      expect(() => parseSourceDependencyRehearsalArgs(['run', '--acknowledge', 'code_test_db', '--out', 'ev', '--bogus', 'x']))
        .toThrow(SourceDependencyRehearsalRefused);
    });

    it('O variants differ from the key in exactly one component each', () => {
      const variants = oneComponentVariants(KEY);
      expect(variants.map((v) => v.component)).toEqual(['round', 'date', 'team']);
      for (const v of variants) {
        const a = KEY.split('|');
        const b = v.key.split('|');
        expect(a.filter((x, i) => x !== b[i])).toHaveLength(1);
      }
    });

    it('presents live sessions under the source name only after both answered code_test_db', () => {
      const real = { control: { database: 'code_test_db', role: 'o' }, writer: { database: 'code_test_db', role: 'i' } } as unknown as
        Parameters<typeof presentAsPreparedSource>[0];
      expect(presentAsPreparedSource(real).writer.database).toBe('afldb_test');
      expect(presentAsPreparedSource(real, 'control').writer.database).toBe('code_test_db');
      expect(() => presentAsPreparedSource({ ...real, writer: { database: 'afldb_test', role: 'i' } } as typeof real))
        .toThrow(SourceDependencyRehearsalRefused);
    });
  });

  describe('checker wiring (source-pinned)', () => {
    const checker = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8');
    const main = checker.slice(checker.indexOf('async function main'));

    it('judges the source only at --phase source, and publishes the proof after every gate and the finally', () => {
      expect(main).toMatch(/const sourceInputs = phase === 'source' \? readSourceDependencyInputs\(opts\) : undefined;/);
      const gate = main.indexOf('sourceGate = await gateSourceDependencies(');
      const fin = main.indexOf('} finally {', gate);
      const publish = main.indexOf('publishSourceDependencyProof(opts, sourceInputs, sourceGate, report)');
      expect(gate).toBeGreaterThan(main.indexOf("if (phase === 'source') await gateAflApiG1(conn.q, report);"));
      expect(fin).toBeGreaterThan(gate);
      expect(publish).toBeGreaterThan(fin);
    });

    it('re-checks the frozen set at pre-cutover after the freeze gate, and handles dependencies as its own phase', () => {
      const frozen = main.indexOf("await gateFrozenTarget(conn.q, `target ${opts.database}`");
      expect(main.indexOf('if (boundProof) await gateFrozenDependencyRecheck(')).toBeGreaterThan(frozen);
      expect(main.indexOf("if (phase === 'dependencies') {")).toBeLessThan(main.indexOf('const boundSupersede'));
    });
  });
});

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-233 D-233-3: a promotion never silently re-owns a completed-season afl_api
// match of the LIVE target. The gate reads the shared census queries on the target (never the
// source or the candidate), at every phase that reads it, with no override.
// ---------------------------------------------------------------------------

describe('AFLDB-ISSUE-233 D-233-3 — completed-season afl_api ownership on the live promotion target (DB-free)', () => {
  const SCOPE = { firstSeason: 1897, lastSeason: 2025, excludedSeasons: [2026] };
  type Live = { database?: string; matches?: boolean; sources?: boolean; sourceId?: boolean; owned?: Record<number, number> };
  /** The live target as the two shared queries see it; int8 counts arrive as strings, as from postgres.js. */
  const liveDb = (db: Live): Query => async (text) => {
    if (text === AFL_API_OWNERSHIP_SCHEMA_SQL) {
      return [{ current_database: db.database ?? 'afldb_prod', matches: db.matches ?? true,
        sources: db.sources ?? true, source_id: db.sourceId ?? true }];
    }
    if (text === AFL_API_OWNERSHIP_COUNTS_SQL) {
      return Object.entries(db.owned ?? {}).map(([season, n]) => ({ season: Number(season), n: String(n) }))
        .sort((a, b) => a.season - b.season);
    }
    throw new Error(`unexpected SQL: ${text.slice(0, 60)}`);
  };
  const gate = async (db: Live, database = 'afldb_prod', role = `target ${database}`) => {
    const report = new Report();
    await gateAflApiOwnership(liveDb(db), role, database, SCOPE, report);
    expect(report.results).toHaveLength(1);
    expect(report.results[0].gate).toBe(AFL_API_OWNERSHIP_GATE);
    return { ...report.results[0], text: report.results[0].lines.join('\n') };
  };

  const source = readFileSync(join(REPO, 'tools', 'db', 'promotion-check.ts'), 'utf8').replace(/\r\n/g, '\n');
  const main = source.slice(source.indexOf('async function main('));
  const code = main.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  const pos = (needle: string, from = 0) => {
    const i = main.indexOf(needle, from);
    expect(i, needle).toBeGreaterThan(-1);
    return i;
  };

  it('live target with zero afl_api-owned matches: PASS', async () => {
    const r = await gate({});
    expect(r.verdict).toBe('PASS');
    expect(r.text).toContain('target afldb_prod: completed-season scope 1897..2025 excluding in-progress 2026');
    expect(r.text).toContain('in scope      : none');
  });

  it('one afl_api-owned match in a completed season: FAIL, naming the season and its count', async () => {
    const r = await gate({ owned: { 2025: 1 } });
    expect(r.verdict).toBe('FAIL');
    expect(r.text).toContain('in scope      : 2025 (1)');
    expect(r.text).toContain('REFUSED on afldb_prod: completed season(s) in promotion scope 1897..2025 excluding in-progress 2026 '
      + 'hold canonical matches owned by source afl_api: 2025 (1).');
    expect(r.text).toContain('There is no override');
  });

  it('several completed seasons: every one named with its exact count; the in-progress season never', async () => {
    const r = await gate({ owned: { 1990: 2, 2019: 5, 2025: 1, 2026: 40 } });
    expect(r.verdict).toBe('FAIL');
    expect(r.text).toContain('owned by source afl_api: 1990 (2), 2019 (5), 2025 (1).');
    expect(r.text).toContain('outside scope : 2026 (40)');
    expect(r.text.split('STOP')[1]).not.toContain('2026 (');
  });

  it('in-progress-only ownership is not blocked by this completed-season rule', async () => {
    const r = await gate({ owned: { 2026: 207 } });
    expect(r.verdict).toBe('PASS');
    expect(r.text).toContain('in scope      : none');
    expect(r.text).toContain('outside scope : 2026 (207) (in progress or later; reported, never blocked here)');
  });

  it('a census that cannot be taken never passes: no matches table, a damaged schema, the wrong database', async () => {
    const absent = await gate({ matches: false, sources: false, sourceId: false });
    expect(absent.verdict).toBe('FAIL');
    expect(absent.text).toContain('has no public.matches');
    for (const damaged of [{ sources: false }, { sourceId: false }]) {
      const r = await gate(damaged);
      expect(r.verdict).toBe('FAIL');
      expect(r.text).toContain('public.matches exists but public.sources or matches.source_id does not');
    }
    const wrong = await gate({ database: 'afldb_test' });
    expect(wrong.verdict).toBe('FAIL');
    expect(wrong.text).toContain("the census read database 'afldb_test', not 'afldb_prod'");
  });

  it('a source or candidate with zero cannot mask the live target: the gate reads only the target connection', async () => {
    // The candidate (or the prepared source) owns nothing; the target it would replace owns 2024.
    expect((await gate({ database: 'afldb_prod_candidate_20261001' }, 'afldb_prod_candidate_20261001', 'candidate')).verdict).toBe('PASS');
    expect((await gate({ owned: { 2024: 3 } })).verdict).toBe('FAIL');
    // Wiring: every call passes the TARGET's connection; conn.q only where --database IS the live target.
    const calls = [...code.matchAll(/gateAflApiOwnership\((\w+)\.q, `([^`]+)`/g)].map((m) => [m[1], m[2]]);
    expect(calls).toEqual([
      ['conn', 'target ${opts.database}'], // dependencies: --database is the live target
      ['conn', 'target ${opts.database}'], // pre-cutover: --database is the live target
      ['old', 'target ${opts.oldDatabase}'], // restored: never the candidate
      ['frozenSide', 'live target ${names.live}'], // candidate: the live name, never the candidate
      ['frozenSide', 'kept ${opts.oldDatabase}'], // production: the database the swap renamed aside
    ]);
    expect(AFL_API_OWNERSHIP_PHASES).toEqual(['dependencies', 'pre-cutover', 'restored', 'candidate', 'production']);
    expect(code).not.toMatch(/phase === 'source'[^\n]*gateAflApiOwnership/);
  });

  it('late ownership appearing after an earlier phase is caught by the frozen pre-cutover, candidate and kept-database reads', async () => {
    const live: Live = { owned: { 2026: 12 } };
    // manifest A (pre-freeze) passes ...
    expect((await gate(live)).verdict).toBe('PASS');
    // ... then a completed-season row is re-owned before the cutover.
    live.owned = { ...live.owned, 2025: 1 };
    // Each later phase re-reads the live state (no manifest, no file), so each one refuses.
    expect((await gate(live)).verdict).toBe('FAIL'); // pre-cutover, frozen
    expect((await gate(live, 'afldb_prod', 'live target afldb_prod')).verdict).toBe('FAIL'); // candidate
    expect((await gate({ ...live, database: 'afldb_prod_pre_rebuild_20261001' }, 'afldb_prod_pre_rebuild_20261001',
      'kept afldb_prod_pre_rebuild_20261001')).verdict).toBe('FAIL'); // production: the swap's gap
    // Wiring: pre-cutover reads the live connection inside its own branch, after the freeze gate.
    const pre = pos("if (phase === 'pre-cutover') {", pos('let aflApiTargetCensus'));
    const census = pos('await gateAflApiOwnership(conn.q, `target ${opts.database}`', pre);
    expect(census).toBeGreaterThan(pos('await gateFrozenTarget(conn.q, `target ${opts.database}`', pre));
    expect(census).toBeLessThan(pos("if (phase === 'restored') {", pre));
    // production: the kept-database read sits beside F0's, under the freeze record PROD requires.
    const prod = pos("if (freezeRecord && phase === 'production') {");
    expect(pos('await gateAflApiOwnership(frozenSide.q, `kept ${opts.oldDatabase}`', prod))
      .toBeLessThan(pos('await gatePromotedLiveUnfrozen(', prod));
  });

  it('every refusal precedes the swap and every destructive step', () => {
    // dependencies: before manifest A is captured (so --phase source, the preparation and the freeze cannot follow)
    const deps = pos("if (phase === 'dependencies') {");
    expect(pos('await gateAflApiOwnership(conn.q', deps)).toBeLessThan(pos('await runDependenciesPhase(', deps));
    // candidate: always opens the live target, frozen or not, the last read before the swap
    const cand = pos("    if (phase === 'candidate') {\n      frozenSide = await openReadOnly(withDatabase(baseDsn, names.live), 'live');");
    const candBlock = main.slice(cand, main.indexOf("if (freezeRecord && phase === 'production')", cand));
    expect(candBlock).toContain('await gateAflApiOwnership(frozenSide.q, `live target ${names.live}`');
    expect(candBlock).not.toMatch(/if \(freezeRecord\) \{\s*await gateFrozenTarget[^}]*gateAflApiOwnership/);
    // the snapshot and every published file follow the gates of the run
    expect(pos('const snapshot: Snapshot')).toBeGreaterThan(pos('await gateAflApiOwnership(frozenSide.q, `live target'));
    // the scope is read before any database is opened
    expect(pos('const ownershipScope = AFL_API_OWNERSHIP_PHASES.includes(phase)')).toBeLessThan(pos("if (phase === 'dependencies') {"));
  });

  it('has no override: no flag skips it, forces past it or allows ownership loss; every call is unconditional', () => {
    const base = ['--environment', 'dev', '--phase', 'pre-cutover', '--database', 'afldb_dev'];
    for (const flag of ['--skip-afl-api-ownership-census', '--allow-afl-api-ownership-loss', '--force', '--no-census',
      '--transfer-afl-api-ownership', '--afl-api-ownership-census']) {
      expect(() => parseArgs([...base, flag]), flag).toThrow(/Unknown argument/);
    }
    const optionsType = source.slice(source.indexOf('export type Options = {'), source.indexOf('export const FREEZE_BOUND_PHASES'));
    const optionKeys = [...optionsType.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]);
    expect(optionKeys).toContain('freezeRecord');
    expect(optionKeys.filter((k) => /ownership|census/i.test(k))).toEqual([]);
    for (const line of code.split('\n').filter((l) => l.includes('gateAflApiOwnership('))) {
      expect(line, line).not.toMatch(/\bif \(|opts\.\w+ &&|\? await/);
    }
  });

  it('judges the same completed-season scope as the rebuild, from the same tracked documents, with the same SQL', () => {
    const readJson = (p: string) => JSON.parse(readFileSync(join(REPO, p), 'utf8')) as Record<string, unknown>;
    expect(promotionOwnershipCensusScope()).toEqual(rebuildCensusScope(
      readJson('tools/rebuild/fitzroy/fitzroy-contract.json'), readJson('data/reference/seasons.json')));
    // Since the 2026 rollover (AFLDB-ISSUE-316 D-316-1) 2026 is completed and 2027 is excluded; the explicit
    // predecessor documents still judge 1897-2025, the scope the synthetic gate cases above use.
    expect(promotionOwnershipCensusScope()).toEqual({ firstSeason: 1897, lastSeason: 2026, excludedSeasons: [2027] });
    expect(promotionOwnershipCensusScope(predecessorJson)).toEqual(SCOPE);
    expect(() => promotionOwnershipCensusScope(() => ({}))).toThrow(PromotionRefused);
    // ONE SQL definition: the rebuild/CLI stream EXECUTEs the very text the checker runs.
    const stream = buildAflApiOwnershipCensusSql(SCOPE, 'enforce');
    expect(stream).toContain(AFL_API_OWNERSHIP_COUNTS_SQL.replace(/'/g, "''"));
    expect(stream).toContain(AFL_API_OWNERSHIP_SCHEMA_SQL.replace(/'/g, "''"));
    expect(source).not.toContain('JOIN public.sources s ON s.id = m.source_id');
  });
});
