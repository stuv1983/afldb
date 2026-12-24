/**
 * AFLDB-ISSUE-125 — READ-ONLY production promotion preflight and acceptance checker.
 *
 *     npm run db:promotion:check -- --phase source      --database afldb_test
 *     npm run db:promotion:check -- --phase pre-cutover --database afldb_prod \
 *         --snapshot ~/backups/afldb/promotion-<stamp>.json --expect-super-admin <email>
 *     npm run db:promotion:check -- --phase restored    --database afldb_prod_candidate_<stamp> \
 *         --old-database afldb_prod [--lineage-remap-out <file>]
 *     npm run db:promotion:check -- --phase candidate   --database afldb_prod_candidate_<stamp> \
 *         --compare ~/backups/afldb/promotion-<stamp>.json --expect-super-admin <email>
 *     npm run db:promotion:check -- --phase production  --database afldb_prod \
 *         --compare ~/backups/afldb/promotion-<stamp>.json --expect-super-admin <email>
 *     npm run db:promotion:check -- --phase adjudications --database afldb_prod
 *         (AFLDB-ISSUE-421: after section 8's post-promotion replays; refuses while a standing discrepancy
 *         acceptance is replayable but unapplied. --phase pre-cutover lists the unledgered human resolutions a
 *         promotion would lose and refuses on any unless --acknowledge-unledgered-resolutions <n> matches.)
 *
 *     npm run db:promotion:check -- --plan --database afldb_prod_candidate_<stamp> \
 *         --old-database afldb_prod --pre-cutover-dump <file> --rebuilt-dump <file> \
 *         --plan-dir <dir>                                  (no database contact)
 *     npm run db:promotion:check -- --checklist             (no database contact)
 *
 * AFLDB-ISSUE-250 — the promotion freeze (docs/production-promotion.md §4.0; required under prod):
 *
 *     npm run db:promotion:check -- --freeze-plan --database afldb_prod --freeze-dir <dir>
 *     npm run db:promotion:check -- --phase frozen --database afldb_prod \
 *         --freeze-manifest <dir>/promotion-freeze.json --freeze-record-out <record>
 *     npm run db:promotion:check -- --phase freeze-dump --database afldb_restore_test \
 *         --freeze-record <record> --pre-cutover-dump <file> --freeze-dump-proof-out <proof>
 *     ... then --freeze-record <record> on pre-cutover, restored, candidate and production
 *     (production also --old-database afldb_prod_pre_rebuild_<stamp>), and --freeze-record +
 *     --freeze-dump-proof on --plan.
 *     npm run db:promotion:check -- --freeze-status          (reads the postgres database)
 *     npm run db:promotion:check -- --unfreeze-recovery --database afldb_prod \
 *         --freeze-token <token> --freeze-dir <dir>          (no database contact)
 *
 * The freeze SQL itself is generated here and run by the operator as postgres; this checker
 * never executes it.
 *
 * AFLDB-ISSUE-252 — the current-season promotion source (docs/production-promotion.md §3a/§3b):
 *
 *     npm run db:promotion:check -- --phase dependencies --database afldb_prod \
 *         --dependencies-out <manifest A>                     (live target, BEFORE the freeze)
 *     npm run db:promotion:check -- --phase source --database afldb_test --dsn-env AFLDB_TEST_DATABASE_URL \
 *         --target-dependencies <manifest A> --target-dependencies-sha256 <hex> \
 *         --preparation-record <record> --preparation-record-sha256 <hex> \
 *         --source-dependency-proof-out <proof>               (DEV, after db:promotion:prepare-source)
 *     npm run db:promotion:check -- --phase dependencies --database afldb_prod \
 *         --freeze-record <record> --dependencies-out <manifest B> \
 *         --source-dependency-proof <proof> --source-dependency-proof-sha256 <hex>   (frozen re-check)
 *     ... and --source-dependency-proof <proof> --source-dependency-proof-sha256 <hex> on
 *     --phase pre-cutover (required under prod), which re-derives the frozen set itself.
 *
 * Every form above is the PRODUCTION contract, which is the default. AFLDB-ISSUE-141 adds an
 * explicit `--environment prod|dev`, so the same supported path can converge `afldb_dev`
 * (AFLDB-ISSUE-139) instead of hand-written per-table dump/restore:
 *
 *     npm run db:promotion:check -- --environment dev --phase pre-cutover --database afldb_dev \
 *         --snapshot ~/backups/afldb/promotion-dev-<stamp>.json
 *     npm run db:promotion:check -- --environment dev --phase candidate \
 *         --database afldb_dev_candidate_<stamp> --compare <snapshot> [--allow-fixture-identities]
 *
 * The environment is never inferred from a database name — a typo must not select a
 * relaxation. It selects one more accepted name shape per phase, not a name-free phase, and
 * `--allow-fixture-identities` is refused outright under `prod`.
 *
 * What it is: the executable half of docs/production-promotion.md. It reads the contract in
 * tools/db/promotion-inventory.ts and proves, against a live database, the facts an operator
 * would otherwise have to eyeball: that the database is the one the phase expects, that every
 * public table has a decided treatment, that the migration ledger matches this checkout, that
 * no test-fixture identity exists, that the real super admin exists and is enabled, that the
 * production-owned tables hold what the pre-cutover snapshot said they held, and that
 * privileges.sql has been run.
 *
 * What it is not: an orchestrator. It never truncates, restores, renames or grants. It
 * cannot change anything, enforced three ways rather than promised, exactly as
 * tools/db/fingerprint-test.ts does:
 *
 *   1. it imports no psql or process-spawning path and executes only the SELECTs in this file;
 *   2. every session is put into `default_transaction_read_only = on` before any query,
 *      so the SERVER refuses a write even if one were somehow issued;
 *   3. tests/db-promotion-check.test.ts asserts (1) and (2) from the source text.
 *
 * The only things it writes are a local JSON snapshot of ROW COUNTS (`--snapshot`), the
 * `--plan` SQL/command files, and — AFLDB-ISSUE-142 — the `--lineage-remap-out` file, all of
 * which the operator reads and runs by hand. No DSN, no password, no hash and no secret is
 * ever printed or written; email addresses are printed only when they are test fixtures
 * being refused, and the remap file carries row ids and AFL Tables profile paths only.
 */

import { existsSync, linkSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createHash, randomBytes } from 'node:crypto';

import { collectSections, fingerprintOf, type Row } from './catalog-fingerprint';
import { computeChecksumRepresentations, matchesStoredChecksum } from './migration-checksum';
import {
  AFL_API_ADMIN_MATCH_METHOD,
  AFL_API_G2_REFUSING_OUTCOMES,
  AFL_API_REBUILD_MARKER_FORMAT,
  AflApiPromotionFileRefused,
  CORRECTED_PROMOTION_REQUIRES_FREEZE,
  aflApiDevRegenerationBindingProblems,
  aflApiCorrectedLedgerStateSha256,
  aflApiDevRegenerationEntriesFromG3,
  aflApiG2AgreeSet,
  aflApiIdentityStateSha256,
  aflApiImporterStateSha256,
  aflApiNetIsHumanLive,
  aflApiLedgerStateSha256,
  aflApiLedgerStructureProblems,
  aflApiReverseIdentityPaths,
  aflApiSupersedeBindingProblems,
  aflApiSupersedeMismatch,
  buildAflApiDevRegenerationClassification,
  buildAflApiSupersedeFile,
  deriveAflApiPendingD15,
  censusAflApiRows,
  checkAflApiIdentityInvariant,
  classifyAflApiDevRegenerationCensus,
  classifyAflApiForwardIdentityRows,
  classifyAflApiG1,
  classifyAflApiG2,
  classifyAflApiG3,
  classifyAflApiReverseIdentity,
  isAflApiRebuildMarkerComment,
  netLedgerRowsByExternalId,
  parseAflApiDevRegenerationClassification,
  parseAflApiSupersedeFile,
  predictAflApiPostReplayIdentityState,
  predictAflApiPostReplayImporterState,
  validateAflApiDevRegenerationClassification,
  type AflApiAdjudicationLedgerRow,
  type AflApiCensusResult,
  type AflApiCensusRow,
  type AflApiCorrectedReplayEntry,
  type AflApiDevRegenerationClassification,
  type AflApiDevRegenerationClassificationEntry,
  type AflApiForwardIdentityResult,
  type AflApiG2EntryInput,
  type AflApiG2Grade,
  type AflApiG3Grade,
  type AflApiG3Row,
  type AflApiLedgerNetAction,
  type AflApiPlayerRemapResult,
  type AflApiPendingD15Entry,
  type AflApiSupersedeFile,
} from '../../src/lib/acquisition/afl-api-adjudication';
import {
  loadFitzroyProfileContinuityRules,
  type ValidatedFitzroyProfileContinuityRules,
} from '../../src/lib/acquisition/fitzroy-profile-continuity';
// AFLDB-ISSUE-238 S6: the ONE shared CORRECTION SATISFACTION (Q2) implementation. Importing this
// module is side-effect free: its CLI runs only under its own `invokedDirectly` guard.
import type { TransactionSql } from 'postgres';
import {
  ADJUDICATION_LEDGER, DOB_INTERNAL_ISSUE_TYPE, REPLAYABLE_ACCEPTANCES_SQL, REPLAY_TOOL, UNLEDGERED_RESOLUTIONS_SQL,
} from '../../src/lib/data-issue-adjudication';
import { deriveCorrectedPromotionSet, type CpcResult } from '../../src/lib/acquisition/afl-api-identity-correction';
// AFLDB-ISSUE-233 D-233-3: the ONE ownership census (queries, scope and judgement), shared with
// the rebuild, the census CLI and the rollover. Pure: no filesystem, no database, no clock.
import {
  AFL_API_OWNERSHIP_COUNTS_SQL,
  AFL_API_OWNERSHIP_SCHEMA_SQL,
  AflApiOwnershipCensusError,
  censusTotal,
  describeAffected,
  describeScope,
  judgeCensusRows,
  rebuildCensusScope,
  refusalMessage as aflApiOwnershipRefusalMessage,
  type CensusResult,
  type CensusScope,
} from '../../src/lib/rollover/afl-api-ownership-census';
import {
  checkCorrectionSatisfaction,
  classifyCorrectedProviderInDatabase,
  dbCorrectionSatisfactionReader,
  type CorrectedProviderEntry,
  type CorrectionSatisfactionReader,
  type CorrectionSatisfactionResult,
  type Q2BatchRow,
} from '../migration/correct_afl_api_identity';
// AFLDB-ISSUE-238 §9.1/§7.5: the ONE identity-state row rule (every `afl_api` census row), shared
// with REPLAY's post-state read and D15's binding. Pure and import-safe (no CLI, no side effect).
import { aflApiIdentityStateRowsFromCensus } from '../migration/replay_afl_api_adjudications';
import {
  ACHIEVEMENT_TYPE as FIRST_KICK_GOAL_TYPE, FIRST_KICK_GOAL_MANIFEST,
  SOURCE_KEY as FIRST_KICK_GOAL_SOURCE, trackedExpectedIds, trackedIdsAfterSeason,
} from '../records/first-kick-goal-source';
import {
  ACCEPTANCE_CHECKLIST,
  DEFAULT_ENVIRONMENT,
  DERIVED_FOOTBALL_TABLES,
  EMAIL_BEARING_TABLES,
  ENVIRONMENTS,
  LINEAGE_IDENTITY_SQL,
  PHASES,
  PROMOTION_CONTRACT,
  PromotionRefused,
  TEST_FIXTURE_EMAIL_SQL,
  assertContractCoherent,
  assertDatabaseForPhase,
  assertLinuxHostPath,
  assertOldDatabaseName,
  assertPromotionPlanCoherent,
  auditMarkerSql,
  classifyPublicTables,
  compareCounts,
  databaseOf,
  detectLineageChange,
  effectiveCompare,
  effectiveTreatment,
  environmentNames,
  historicalOnlyFor,
  historicalOnlyTables,
  judgeLineage,
  judgeStagedSourceRows,
  judgeStagingLeftover,
  lineageBoundTables,
  lineageRemapSql,
  lineageTargetsOf,
  isStagedLineageColumn,
  matchKeysOfOverrides,
  applyManualIdentityConvergence,
  convergencePathsToRead,
  EMPTY_MANUAL_IDENTITY_CONVERGENCE,
  planManualIdentityConvergence,
  planPromotionMatchReplay,
  planPromotionPlayerMatchStatsReplay,
  planPromotionPlayersReplay,
  playerIdentityKeysOfOverrides,
  playerMatchStatsReadsOfOverrides,
  promotionPmsPairKey,
  promotionPlayerCheckProblems,
  stableLineageTargetForFootballRef,
  promoteStagedSql,
  publicContractTables,
  quoteIdent,
  quoteSqlLiteral,
  reinstatePlan,
  reinstatedSchemas,
  rollbackSql,
  resolveLineageRemap,
  resyncIdentitySql,
  rowIdColumnOf,
  shellQuote,
  stageSql,
  STAGING_SCHEMA,
  swapSql,
  truncateSql,
  withDatabase,
  type CompareRule,
  type Environment,
  type HistoricalOnly,
  type IdentityPair,
  type LineageColumnPlan,
  type LineageIdentityRule,
  type LineageRef,
  type LineageSample,
  type LineageTarget,
  type ManualIdentityConvergenceEntry,
  type ManualIdentityConvergencePlan,
  type Phase,
  type PromotionIdentityRow,
  type PromotionMatchReplayPlan,
  type PromotionOverrideRow,
  type PromotionPlayerCheckRow,
  type PromotionPlayerMatchStatsReplayPlan,
  type PromotionPlayersReplayPlan,
  type PromotionPmsMatchRow,
  type Snapshot,
} from './promotion-inventory';
import { loadContinuityRulesFailClosed } from '../../src/lib/acquisition/match-sheet-authority';
import {
  FREEZE_CONNECT_ROLES_SQL,
  FREEZE_DATABASE_STATE_SQL,
  FREEZE_PREPARED_XACTS_SQL,
  FREEZE_SESSIONS_SQL,
  FREEZE_STATUS_SQL,
  buildFreezeDumpProof,
  buildFreezeRecord,
  describeFreezeStatus,
  freezeSql,
  freezeTerminateSql,
  frozenRollbackSql,
  frozenSwapSql,
  isFreezeMarkerComment,
  judgeFreezeDigest,
  judgeFreezeState,
  newFreezeManifest,
  parseFreezeDumpProof,
  parseFreezeManifest,
  parseFreezeRecord,
  parseRestoreTestComment,
  readFreezeDigest,
  recoveryManifest,
  sha256File,
  unfreezeSql,
  type FreezeBinding,
  type FreezeDatabaseState,
  type FreezeObservation,
  type FreezeRecord,
  type FreezeSession,
} from './promotion-freeze';
import {
  DEPENDENCY_FAMILIES,
  F2_COUNT_SQL,
  F2_OVERRIDES_SQL,
  MATCHES_BY_KEY_SQL,
  buildDependencyManifest,
  buildSourceDependencyProof,
  contractFamilyReaders,
  f2ReadingsOf,
  familyCountProblems,
  familyOutcomeCounts,
  familyStatusesFor,
  judgeSourceDependencies,
  overrideMatchKeyOf,
  parseDependencyManifest,
  parsePreparationRecord,
  parseSourceDependencyProof,
  readingOfContractRow,
  renderDependencyManifest,
  renderSourceDependencyProof,
  sha256Hex,
  sourceProofBindingProblems,
  type DependencyFamilyId,
  type DependencyManifest,
  type PreparationBinding,
  type SourceDependencyJudgement,
  type SourceDependencyProof,
  type SourceMatchReading,
  type TargetDependencyReading,
} from './promotion-source-dependencies';

const PROJECT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIGRATIONS_DIR = join(PROJECT_ROOT, 'src', 'db', 'migrations');

/** Enforced by the server, not merely by intent. */
export const READ_ONLY_SQL = 'SET default_transaction_read_only = on';

export const DEFAULT_DSN_ENV = 'AFLDB_OWNER_DATABASE_URL';

// ---------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------

export type Options = {
  /** AFLDB-ISSUE-141. Always explicit, always defaulted to `prod`, never inferred. */
  environment: Environment;
  phase?: Phase;
  database?: string;
  oldDatabase?: string;
  dsnEnv: string;
  snapshot?: string;
  compare?: string;
  expectSuperAdmin?: string;
  expectFingerprint?: string;
  plan: boolean;
  planDir?: string;
  preCutoverDump?: string;
  rebuiltDump?: string;
  checklist: boolean;
  /**
   * DEV-only conscious acceptance of test-fixture identities. It does not skip the scan and
   * it does not hide a row: the gate still runs, still lists EVERY offending address (the
   * ten-row sample cap is lifted), and reports WARN instead of FAIL. Refused under `prod`.
   */
  allowFixtureIdentities: boolean;
  /**
   * AFLDB-ISSUE-142 (B). Where to write the evidenced lineage remap the `restored` phase
   * computes when the candidate does not share the replaced database's id lineage. Reading
   * both databases is the only way to compute it, so it belongs to a phase, not to `--plan`.
   */
  lineageRemapOut?: string;
  /**
   * AFLDB-ISSUE-237 §6.3 point 3. The operator-authored, hash-bound classification of target
   * `afl_api_stat_vector_season` rows intentionally regenerated on DEV after re-acquisition.
   * Consulted by G3 at `--phase restored` (DEV only) and by `--phase dev-regeneration-census`.
   * Refused outright under `--environment prod` (D14: no general WARN in production).
   */
  aflApiDevRegeneration?: string;
  /**
   * AFLDB-ISSUE-237 D9. Where to write G2's AGREE list (`E_promotion`), the exact provider
   * set the post-swap D15 replay is permitted to supersede. Written at `--phase restored`
   * only, so the replay step never has to derive its own expected set — and (F-L4-4) only
   * when that whole run PASSES, atomically, bound to the candidate importer state and the
   * target ledger state it was derived from.
   */
  aflApiSupersedeOut?: string;
  /**
   * AFLDB-ISSUE-237 F-L4-3. The bound supersede file `--phase restored` wrote, re-read at
   * `--phase candidate` (required there): the candidate's reinstated ledger must be exactly
   * the target ledger G2 evaluated, and re-evaluating G2 on the candidate must reproduce the
   * same `E_promotion`.
   */
  aflApiSupersedeIn?: string;
  /**
   * AFLDB-ISSUE-237 F-L4-5. DEV only, `--phase restored` only: write the regeneration
   * classification from G3's own grades when G3's ONLY failures are hard losses of
   * `afl_api_stat_vector_season` rows. It is a proposal, not an approval: approval is a
   * second `--phase restored` run that consumes it through `--afl-api-dev-regeneration`.
   */
  aflApiDevRegenerationOut?: string;
  aflApiRegenerationSeason?: number;
  aflApiRegenerationReason?: string;
  aflApiRegenerationPlan?: string;
  /**
   * AFLDB-ISSUE-250 — the promotion freeze. `--freeze-plan` writes the freeze/terminate/release
   * SQL and the token manifest into `--freeze-dir` (no database contact); `--phase frozen`
   * proves the freeze from `--freeze-manifest` and writes `--freeze-record-out`; `--phase
   * freeze-dump` proves the restored dump against `--freeze-record` and writes
   * `--freeze-dump-proof-out`; `--freeze-record` is REQUIRED under `prod` for pre-cutover,
   * restored, candidate, production and `--plan` (which also needs `--freeze-dump-proof`).
   * `--freeze-status` reports every database's freeze state; `--unfreeze-recovery` rebuilds a
   * token-bound release from `--freeze-token`.
   */
  freezePlan?: boolean;
  freezeStatus?: boolean;
  unfreezeRecovery?: boolean;
  freezeDir?: string;
  freezeToken?: string;
  freezeManifest?: string;
  freezeRecord?: string;
  freezeRecordOut?: string;
  freezeDumpProof?: string;
  freezeDumpProofOut?: string;
  /**
   * AFLDB-ISSUE-252 — the current-season promotion source. `--phase dependencies` (live target,
   * read-only) writes the target dependency manifest to `--dependencies-out`: A before the
   * freeze, B under it (`--freeze-record`). `--phase source` REQUIRES manifest A
   * (`--target-dependencies` + its recorded `--target-dependencies-sha256`), the preparation
   * record (`--preparation-record` + `--preparation-record-sha256`) and `--source-dependency-proof-out`,
   * which it writes only when every gate of the run passed. `--source-dependency-proof` (+ its
   * sha256) is the frozen re-check's input at `--phase dependencies` and `--phase pre-cutover`
   * (required there under prod).
   */
  dependenciesOut?: string;
  targetDependencies?: string;
  targetDependenciesSha256?: string;
  preparationRecord?: string;
  preparationRecordSha256?: string;
  sourceDependencyProof?: string;
  sourceDependencyProofSha256?: string;
  sourceDependencyProofOut?: string;
  /**
   * AFLDB-ISSUE-421 (review RP MED-3), `--phase pre-cutover` only: the exact number of unledgered human resolutions on
   * the target the owner has decided to LOSE in this promotion (each listed by the gate). Without it any such row
   * refuses; with it, the count must match exactly.
   */
  acknowledgeUnledgeredResolutions?: number;
};

/** AFLDB-ISSUE-250: the phases that read or replace the live target under a production freeze. */
export const FREEZE_BOUND_PHASES: readonly Phase[] = ['pre-cutover', 'restored', 'candidate', 'production'];

function hex64(value: string, flag: string): string {
  if (!/^[0-9a-f]{64}$/.test(value)) throw new PromotionRefused(`${flag} needs a 64-character lowercase sha256 digest.`);
  return value;
}

export function parseArgs(argv: readonly string[]): Options {
  const out: Options = {
    environment: DEFAULT_ENVIRONMENT, dsnEnv: DEFAULT_DSN_ENV,
    plan: false, checklist: false, allowFixtureIdentities: false,
    freezePlan: false, freezeStatus: false, unfreezeRecovery: false,
  };
  const need = (i: number, flag: string): string => {
    const value = argv[i + 1];
    if (!value || value.startsWith('--')) throw new PromotionRefused(`${flag} needs a value.`);
    return value;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '--environment': {
        const value = need(i, arg);
        if (!ENVIRONMENTS.includes(value as Environment)) {
          throw new PromotionRefused(
            `Unknown environment '${value}'. Valid environments: ${ENVIRONMENTS.join(', ')} (default ${DEFAULT_ENVIRONMENT}).`);
        }
        out.environment = value as Environment; i += 1; break;
      }
      case '--allow-fixture-identities': out.allowFixtureIdentities = true; break;
      case '--phase': {
        const value = need(i, arg);
        if (!PHASES.includes(value as Phase)) {
          throw new PromotionRefused(`Unknown phase '${value}'. Valid phases: ${PHASES.join(', ')}.`);
        }
        out.phase = value as Phase; i += 1; break;
      }
      case '--database': out.database = need(i, arg); i += 1; break;
      case '--old-database': out.oldDatabase = need(i, arg); i += 1; break;
      case '--dsn-env': {
        const value = need(i, arg);
        // A variable NAME, never a DSN: a connection string on the command line lands
        // in shell history and /proc/<pid>/cmdline.
        if (!/^[A-Z][A-Z0-9_]*$/.test(value)) {
          throw new PromotionRefused('--dsn-env takes the NAME of an environment variable, never a DSN.');
        }
        out.dsnEnv = value; i += 1; break;
      }
      case '--lineage-remap-out': out.lineageRemapOut = need(i, arg); i += 1; break;
      case '--afl-api-dev-regeneration': out.aflApiDevRegeneration = need(i, arg); i += 1; break;
      case '--afl-api-supersede-out': out.aflApiSupersedeOut = need(i, arg); i += 1; break;
      case '--afl-api-supersede-in': out.aflApiSupersedeIn = need(i, arg); i += 1; break;
      case '--afl-api-dev-regeneration-out': out.aflApiDevRegenerationOut = need(i, arg); i += 1; break;
      case '--afl-api-regeneration-season': {
        const value = need(i, arg);
        if (!/^[12][0-9]{3}$/.test(value)) throw new PromotionRefused('--afl-api-regeneration-season needs a four-digit year.');
        out.aflApiRegenerationSeason = Number(value); i += 1; break;
      }
      case '--afl-api-regeneration-reason': out.aflApiRegenerationReason = need(i, arg); i += 1; break;
      case '--afl-api-regeneration-plan': out.aflApiRegenerationPlan = need(i, arg); i += 1; break;
      case '--snapshot': out.snapshot = need(i, arg); i += 1; break;
      case '--compare': out.compare = need(i, arg); i += 1; break;
      case '--expect-super-admin': out.expectSuperAdmin = need(i, arg); i += 1; break;
      case '--expect-fingerprint': {
        const value = need(i, arg);
        if (!/^[0-9a-f]{64}$/.test(value)) {
          throw new PromotionRefused('--expect-fingerprint needs a 64-character lowercase sha256 digest.');
        }
        out.expectFingerprint = value; i += 1; break;
      }
      case '--acknowledge-unledgered-resolutions': {
        const value = need(i, arg);
        if (!/^(0|[1-9][0-9]{0,5})$/.test(value)) {
          throw new PromotionRefused('--acknowledge-unledgered-resolutions needs a whole number (the count the gate listed).');
        }
        out.acknowledgeUnledgeredResolutions = Number(value); i += 1; break;
      }
      case '--plan': out.plan = true; break;
      case '--plan-dir': out.planDir = need(i, arg); i += 1; break;
      case '--pre-cutover-dump': out.preCutoverDump = need(i, arg); i += 1; break;
      case '--rebuilt-dump': out.rebuiltDump = need(i, arg); i += 1; break;
      case '--checklist': out.checklist = true; break;
      case '--freeze-plan': out.freezePlan = true; break;
      case '--freeze-status': out.freezeStatus = true; break;
      case '--unfreeze-recovery': out.unfreezeRecovery = true; break;
      case '--freeze-dir': out.freezeDir = need(i, arg); i += 1; break;
      case '--freeze-token': {
        const value = need(i, arg);
        if (!/^[0-9a-f]{32}$/.test(value)) throw new PromotionRefused('--freeze-token needs the 32-character lowercase hex token.');
        out.freezeToken = value; i += 1; break;
      }
      case '--freeze-manifest': out.freezeManifest = need(i, arg); i += 1; break;
      case '--freeze-record': out.freezeRecord = need(i, arg); i += 1; break;
      case '--freeze-record-out': out.freezeRecordOut = need(i, arg); i += 1; break;
      case '--freeze-dump-proof': out.freezeDumpProof = need(i, arg); i += 1; break;
      case '--freeze-dump-proof-out': out.freezeDumpProofOut = need(i, arg); i += 1; break;
      case '--dependencies-out': out.dependenciesOut = need(i, arg); i += 1; break;
      case '--target-dependencies': out.targetDependencies = need(i, arg); i += 1; break;
      case '--target-dependencies-sha256': out.targetDependenciesSha256 = hex64(need(i, arg), arg); i += 1; break;
      case '--preparation-record': out.preparationRecord = need(i, arg); i += 1; break;
      case '--preparation-record-sha256': out.preparationRecordSha256 = hex64(need(i, arg), arg); i += 1; break;
      case '--source-dependency-proof': out.sourceDependencyProof = need(i, arg); i += 1; break;
      case '--source-dependency-proof-sha256': out.sourceDependencyProofSha256 = hex64(need(i, arg), arg); i += 1; break;
      case '--source-dependency-proof-out': out.sourceDependencyProofOut = need(i, arg); i += 1; break;
      default:
        throw new PromotionRefused(`Unknown argument: ${arg}`);
    }
  }

  // Checked before every early return: the relaxation must never be silently ignored
  // because it was combined with a mode that does not consult it.
  if (out.allowFixtureIdentities && out.environment !== 'dev') {
    throw new PromotionRefused(
      '--allow-fixture-identities is a DEV-only conscious acceptance and needs --environment dev. '
      + 'A reserved-domain identity can never be a production identity.');
  }
  if (out.aflApiDevRegeneration && out.environment !== 'dev') {
    throw new PromotionRefused(
      '--afl-api-dev-regeneration is a DEV-only regeneration classification (AFLDB-ISSUE-237 D14) '
      + 'and needs --environment dev. Production has no general WARN for importer identity loss.');
  }
  const regenerationCompanions = [
    out.aflApiRegenerationSeason !== undefined, out.aflApiRegenerationReason !== undefined,
    out.aflApiRegenerationPlan !== undefined,
  ];
  if ((out.aflApiDevRegenerationOut || regenerationCompanions.some(Boolean)) && out.environment !== 'dev') {
    throw new PromotionRefused(
      '--afl-api-dev-regeneration-out and its --afl-api-regeneration-* inputs are DEV-only '
      + '(AFLDB-ISSUE-237 D14) and need --environment dev.');
  }

  if (out.checklist) return out;

  // AFLDB-ISSUE-250: the freeze modes are standalone, and their flags are never silently ignored.
  const freezeModes = [out.freezePlan, out.freezeStatus, out.unfreezeRecovery].filter(Boolean).length;
  if (freezeModes > 1 || (freezeModes === 1 && (out.plan || out.phase))) {
    throw new PromotionRefused('Choose exactly one of --plan, --phase, --freeze-plan, --freeze-status and --unfreeze-recovery.');
  }
  if (out.freezeDir && !out.freezePlan && !out.unfreezeRecovery) {
    throw new PromotionRefused('--freeze-dir is only meaningful with --freeze-plan or --unfreeze-recovery.');
  }
  if (out.freezeToken && !out.unfreezeRecovery) {
    throw new PromotionRefused('--freeze-token is only meaningful with --unfreeze-recovery.');
  }
  // AFLDB-ISSUE-252: its files belong to three phases, and are never silently ignored elsewhere.
  const dependencyFlags: [keyof Options, string, readonly Phase[]][] = [
    ['dependenciesOut', '--dependencies-out', ['dependencies']],
    ['targetDependencies', '--target-dependencies', ['source']],
    ['targetDependenciesSha256', '--target-dependencies-sha256', ['source']],
    ['preparationRecord', '--preparation-record', ['source']],
    ['preparationRecordSha256', '--preparation-record-sha256', ['source']],
    ['sourceDependencyProofOut', '--source-dependency-proof-out', ['source']],
    ['sourceDependencyProof', '--source-dependency-proof', ['dependencies', 'pre-cutover']],
    ['sourceDependencyProofSha256', '--source-dependency-proof-sha256', ['dependencies', 'pre-cutover']],
  ];
  for (const [key, flag, phases] of dependencyFlags) {
    if (out[key] !== undefined && (!out.phase || !phases.includes(out.phase))) {
      throw new PromotionRefused(`${flag} is only meaningful with --phase ${phases.join(' or --phase ')} (AFLDB-ISSUE-252).`);
    }
  }
  for (const [file, sha, flag] of [
    [out.targetDependencies, out.targetDependenciesSha256, '--target-dependencies'],
    [out.preparationRecord, out.preparationRecordSha256, '--preparation-record'],
    [out.sourceDependencyProof, out.sourceDependencyProofSha256, '--source-dependency-proof'],
  ] as const) {
    if ((file === undefined) !== (sha === undefined)) {
      throw new PromotionRefused(`${flag} and ${flag}-sha256 go together: the file is judged only against the sha256 recorded when it was written.`);
    }
  }
  if (out.freezeStatus) return out;

  if (!out.database) throw new PromotionRefused('--database is required: name the database explicitly.');

  const names = environmentNames(out.environment);

  if (out.freezePlan || out.unfreezeRecovery) {
    const flag = out.freezePlan ? '--freeze-plan' : '--unfreeze-recovery';
    if (out.database !== names.live) {
      throw new PromotionRefused(`${flag} applies to '${names.live}' only (--environment ${out.environment}), not '${out.database}'.`);
    }
    if (!out.freezeDir) throw new PromotionRefused(`${flag} needs --freeze-dir <dir> to write the SQL into.`);
    if (out.unfreezeRecovery && !out.freezeToken) {
      throw new PromotionRefused('--unfreeze-recovery needs --freeze-token <the token --freeze-status printed for the live database>.');
    }
    return out;
  }
  if (out.freezeManifest && out.phase !== 'frozen') {
    throw new PromotionRefused("--freeze-manifest is only meaningful with --phase frozen.");
  }
  if (out.freezeRecordOut && out.phase !== 'frozen') {
    throw new PromotionRefused("--freeze-record-out is only meaningful with --phase frozen.");
  }
  if (out.freezeDumpProofOut && out.phase !== 'freeze-dump') {
    throw new PromotionRefused("--freeze-dump-proof-out is only meaningful with --phase freeze-dump.");
  }
  if (out.freezeDumpProof && !out.plan) {
    throw new PromotionRefused('--freeze-dump-proof is only meaningful with --plan.');
  }

  if (out.plan) {
    if (!out.database.startsWith(names.candidatePrefix) || out.database.length === names.candidatePrefix.length) {
      throw new PromotionRefused(`--plan needs --database ${names.candidatePrefix}<stamp>: the plan is only ever run on a candidate.`);
    }
    if (!out.oldDatabase) throw new PromotionRefused(`--plan needs --old-database (the ${names.live} database being replaced).`);
    assertOldDatabaseName(out.oldDatabase, out.environment);
    if (out.oldDatabase !== names.live) {
      throw new PromotionRefused(`--plan must be generated before cutover with --old-database ${names.live}.`);
    }
    if (!out.preCutoverDump) throw new PromotionRefused('--plan needs --pre-cutover-dump <file>.');
    if (!out.rebuiltDump) throw new PromotionRefused('--plan needs --rebuilt-dump <file>.');
    assertLinuxHostPath(out.preCutoverDump, '--pre-cutover-dump');
    assertLinuxHostPath(out.rebuiltDump, '--rebuilt-dump');
    if (!out.planDir) throw new PromotionRefused('--plan needs --plan-dir <dir> to write the SQL files into.');
    // AFLDB-ISSUE-250: a production plan reinstates only from a dump proven to be the frozen state.
    if (Boolean(out.freezeRecord) !== Boolean(out.freezeDumpProof)) {
      throw new PromotionRefused('--plan needs --freeze-record and --freeze-dump-proof together (AFLDB-ISSUE-250).');
    }
    if (out.environment === 'prod' && !out.freezeRecord) {
      throw new PromotionRefused(
        '--plan under --environment prod needs --freeze-record <file> and --freeze-dump-proof <file> '
        + '(AFLDB-ISSUE-250): the reinstatement source must be proven to hold the frozen production state.');
    }
    return out;
  }
  if (!out.phase) throw new PromotionRefused(`--phase is required. Valid phases: ${PHASES.join(', ')}.`);
  if (out.freezeRecord && !FREEZE_BOUND_PHASES.includes(out.phase) && out.phase !== 'freeze-dump' && out.phase !== 'dependencies') {
    throw new PromotionRefused(
      `--freeze-record is only meaningful with --plan and the ${FREEZE_BOUND_PHASES.join(', ')}, freeze-dump and dependencies phases.`);
  }
  // AFLDB-ISSUE-252: the target manifest, and the frozen re-check, which only a frozen target can answer.
  if (out.phase === 'dependencies' && !out.dependenciesOut) {
    throw new PromotionRefused("Phase 'dependencies' needs --dependencies-out <file> (AFLDB-ISSUE-252).");
  }
  if (out.phase === 'dependencies' && out.sourceDependencyProof && out.environment === 'prod' && !out.freezeRecord) {
    throw new PromotionRefused(
      "The frozen re-check (--phase dependencies --source-dependency-proof) under --environment prod needs --freeze-record <file>: "
      + 'manifest B is the FROZEN target, captured under the freeze (AFLDB-ISSUE-252).');
  }
  if (out.preCutoverDump && out.phase !== 'freeze-dump') {
    throw new PromotionRefused('--pre-cutover-dump is only meaningful with --plan and --phase freeze-dump.');
  }
  if (out.phase === 'frozen' && (!out.freezeManifest || !out.freezeRecordOut)) {
    throw new PromotionRefused("Phase 'frozen' needs --freeze-manifest <promotion-freeze.json> and --freeze-record-out <file>.");
  }
  if (out.phase === 'freeze-dump' && (!out.freezeRecord || !out.preCutoverDump || !out.freezeDumpProofOut)) {
    throw new PromotionRefused(
      "Phase 'freeze-dump' needs --freeze-record <file>, --pre-cutover-dump <the dump restore-test.sh restored> "
      + 'and --freeze-dump-proof-out <file>.');
  }

  assertDatabaseForPhase(out.phase, out.database, out.environment);
  if (out.phase === 'restored') {
    if (!out.oldDatabase) {
      throw new PromotionRefused("Phase 'restored' needs --old-database so dangling references can be probed.");
    }
    assertOldDatabaseName(out.oldDatabase, out.environment);
  } else if (out.phase === 'production' && out.freezeRecord) {
    // AFLDB-ISSUE-250: the database the swap renamed aside, which must still hold F0.
    if (!out.oldDatabase || out.oldDatabase === names.live) {
      throw new PromotionRefused(
        `Phase 'production' with --freeze-record needs --old-database ${names.preRebuildPrefix}<stamp>: the `
        + 'database the swap renamed aside, which must still hold exactly the frozen state.');
    }
    assertOldDatabaseName(out.oldDatabase, out.environment);
  } else if (out.oldDatabase) {
    throw new PromotionRefused(
      '--old-database is only meaningful with --phase restored, or --phase production with --freeze-record.');
  }
  if (out.lineageRemapOut && out.phase !== 'restored') {
    throw new PromotionRefused(
      "--lineage-remap-out is only meaningful with --phase restored: the remap is computed by "
      + 'reading the candidate and the database it replaces in the same pass.');
  }
  if (out.acknowledgeUnledgeredResolutions !== undefined && out.phase !== 'pre-cutover') {
    throw new PromotionRefused('--acknowledge-unledgered-resolutions is only meaningful with --phase pre-cutover.');
  }
  if (out.compare && !['candidate', 'production'].includes(out.phase)) {
    throw new PromotionRefused('--compare is only meaningful in the candidate and production phases.');
  }
  if (out.expectFingerprint && out.phase !== 'source') {
    throw new PromotionRefused('--expect-fingerprint is only meaningful in the source phase.');
  }
  if (out.expectSuperAdmin && !out.expectSuperAdmin.includes('@')) {
    throw new PromotionRefused('--expect-super-admin needs an email address.');
  }
  if (out.aflApiDevRegeneration && out.phase !== 'restored' && out.phase !== 'dev-regeneration-census') {
    throw new PromotionRefused(
      '--afl-api-dev-regeneration is only meaningful with --phase restored or '
      + '--phase dev-regeneration-census.');
  }
  if (out.phase === 'dev-regeneration-census' && !out.aflApiDevRegeneration) {
    throw new PromotionRefused("Phase 'dev-regeneration-census' needs --afl-api-dev-regeneration <file>.");
  }
  if (out.aflApiSupersedeOut && out.phase !== 'restored') {
    throw new PromotionRefused(
      '--afl-api-supersede-out is only meaningful with --phase restored: E_promotion is '
      + "G2's own AGREE list, computed there.");
  }
  if (out.aflApiSupersedeIn && out.phase !== 'candidate') {
    throw new PromotionRefused(
      '--afl-api-supersede-in is only meaningful with --phase candidate: it verifies the reinstated '
      + 'target ledger against the E_promotion file --phase restored wrote.');
  }
  if (out.aflApiDevRegenerationOut || regenerationCompanions.some(Boolean)) {
    if (out.phase !== 'restored') {
      throw new PromotionRefused(
        '--afl-api-dev-regeneration-out is only meaningful with --phase restored: it is generated '
        + "from G3's own comparison of the candidate and the target.");
    }
    if (!out.aflApiDevRegenerationOut || !regenerationCompanions.every(Boolean)) {
      throw new PromotionRefused(
        '--afl-api-dev-regeneration-out needs all of --afl-api-regeneration-season <yyyy>, '
        + '--afl-api-regeneration-reason <text> and --afl-api-regeneration-plan <text>, and they need it.');
    }
    if (out.aflApiDevRegeneration) {
      throw new PromotionRefused(
        '--afl-api-dev-regeneration-out cannot be combined with --afl-api-dev-regeneration: a run either '
        + 'proposes a classification or consumes one, never both.');
    }
  }
  // Last, so every narrower scoping message above wins. F-L4-3: a candidate may hold the
  // target's reinstated human ledger only when that ledger is proven to be the one G2 graded.
  if (out.phase === 'candidate' && !out.aflApiSupersedeIn) {
    throw new PromotionRefused(
      "Phase 'candidate' needs --afl-api-supersede-in <file>: the E_promotion file --phase restored wrote "
      + '(AFLDB-ISSUE-237). It binds the reinstated human ledger and the candidate importer state.');
  }
  // AFLDB-ISSUE-250, last of all: no production phase that reads or replaces the live target runs
  // without the proven freeze. DEV opts in by passing the record; without it DEV is unchanged.
  if (out.environment === 'prod' && FREEZE_BOUND_PHASES.includes(out.phase) && !out.freezeRecord) {
    throw new PromotionRefused(
      `Phase '${out.phase}' under --environment prod needs --freeze-record <file> (AFLDB-ISSUE-250): the record `
      + "--phase frozen wrote. Without the freeze a production write after the dump would be silently lost at the swap.");
  }
  // AFLDB-ISSUE-252, after the freeze: the source gate is mandatory and has no opt-out flag, in
  // both environments; production's first frozen phase re-proves the frozen dependency set.
  if (out.phase === 'source') {
    const missing = [
      ['--target-dependencies <manifest A>', out.targetDependencies],
      ['--target-dependencies-sha256 <hex>', out.targetDependenciesSha256],
      ['--preparation-record <file>', out.preparationRecord],
      ['--preparation-record-sha256 <hex>', out.preparationRecordSha256],
      ['--source-dependency-proof-out <file>', out.sourceDependencyProofOut],
    ].filter(([, v]) => v === undefined).map(([flag]) => flag);
    if (missing.length > 0) {
      throw new PromotionRefused(
        `Phase 'source' needs ${missing.join(', ')} (AFLDB-ISSUE-252): the prepared source is judged against the `
        + "target's dependency manifest, and there is no opt-out.");
    }
  }
  if (out.phase === 'pre-cutover' && out.environment === 'prod' && !out.sourceDependencyProof) {
    throw new PromotionRefused(
      "Phase 'pre-cutover' under --environment prod needs --source-dependency-proof <file> --source-dependency-proof-sha256 <hex> "
      + '(AFLDB-ISSUE-252): the frozen target\'s dependency set must be exactly the one the prepared source proved.');
  }
  return out;
}

// ---------------------------------------------------------------------------
// Gate bookkeeping
// ---------------------------------------------------------------------------

type Verdict = 'PASS' | 'FAIL' | 'INFO' | 'WARN';
type GateResult = { gate: string; verdict: Verdict; lines: string[] };

export class Report {
  readonly results: GateResult[] = [];
  add(gate: string, verdict: Verdict, lines: string[] = []): void {
    this.results.push({ gate, verdict, lines });
    console.log(`\n[${verdict.padEnd(4)}] ${gate}`);
    for (const line of lines) console.log(`       ${line}`);
  }
  get failed(): boolean { return this.results.some((r) => r.verdict === 'FAIL'); }
}

export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

/** postgres.js returns int8 as a string; every count here is cast in SQL, but be safe. */
function asInt(value: unknown): number {
  const n = typeof value === 'string' ? Number.parseInt(value, 10) : Number(value);
  if (!Number.isFinite(n)) throw new PromotionRefused(`Expected an integer, got ${String(value)}.`);
  return n;
}

// ---------------------------------------------------------------------------
// Gates (all SELECT-only)
// ---------------------------------------------------------------------------

async function gateIdentity(q: Query, expected: string, report: Report): Promise<void> {
  const rows = await q('SELECT current_database() AS database, current_user AS role_name, inet_server_addr()::text AS addr, version() AS version');
  const row = rows[0] ?? {};
  const database = String(row.database);
  const lines = [
    `database : ${database}`,
    `role     : ${String(row.role_name)}`,
    `server   : ${String(row.addr ?? 'local socket')}`,
    `version  : ${String(row.version).split(',')[0]}`,
  ];
  if (database !== expected) {
    report.add('Database identity', 'FAIL', [...lines, `expected '${expected}' — refusing every further check`]);
    throw new PromotionRefused(`Connected to '${database}', not '${expected}'.`);
  }
  report.add('Database identity', 'PASS', lines);
}

async function gateClassification(q: Query, report: Report): Promise<{ present: string[]; registry: string[] }> {
  const present = (await q(`
    SELECT c.relname AS name
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
     ORDER BY 1`)).map((r) => String(r.name));

  const registryExists = (await q("SELECT to_regclass('afldb_meta.import_writable_tables') IS NOT NULL AS ok"))[0]?.ok;
  if (!registryExists) {
    report.add('Table classification', 'FAIL', [
      'afldb_meta.import_writable_tables is absent (pre-migration 045).',
      'Without the registry there is no authority for "rebuilt data", so nothing can be classified.',
    ]);
    throw new PromotionRefused('import_writable_tables registry absent.');
  }
  const registry = (await q('SELECT name FROM afldb_meta.import_writable_tables ORDER BY name'))
    .map((r) => String(r.name));

  const problems = classifyPublicTables(present, registry);
  const lines = [
    `${present.length} public tables: ${registry.filter((n) => present.includes(n)).length} import-writable (rebuilt data), `
      + `${publicContractTables().filter((t) => present.includes(t.name)).length} under the promotion contract`,
    `derived (recomputed by rebuild_derived.py): ${DERIVED_FOOTBALL_TABLES.filter((n) => present.includes(n)).join(', ')}`,
  ];
  if (problems.length === 0) {
    report.add('Table classification (fail-closed)', 'PASS', lines);
    return { present, registry };
  }
  for (const p of problems) {
    if (p.kind === 'unclassified') {
      lines.push(`UNCLASSIFIED public.${p.table}: neither import-writable nor in tools/db/promotion-inventory.ts — decide its treatment before promoting`);
    } else if (p.kind === 'both') {
      lines.push(`CONFLICT public.${p.table}: both import-writable and in the contract — the contract is stale`);
    } else {
      lines.push(`MISSING public.${p.table}: the contract names it but this database lacks it`);
    }
  }
  report.add('Table classification (fail-closed)', 'FAIL', lines);
  return { present, registry };
}

/**
 * AFLDB-ISSUE-151: the staging schema exists only between plan steps 2b and 2d. Present at
 * any phase, it is an interrupted staged reinstatement and the check refuses — the operator
 * inspects it first; nothing generated ever reuses or removes it.
 */
async function gateStagingLeftover(q: Query, report: Report): Promise<void> {
  const gate = `No leftover ${STAGING_SCHEMA} schema (AFLDB-ISSUE-151)`;
  const schema = await q('SELECT 1 AS present FROM pg_namespace WHERE nspname = $1', [STAGING_SCHEMA]);
  if (schema.length === 0) {
    const verdict = judgeStagingLeftover(null);
    report.add(gate, verdict.verdict, verdict.lines);
    return;
  }
  const tables = (await q('SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY 1', [STAGING_SCHEMA]))
    .map((r) => String(r.tablename));
  const found: { table: string; rows: number }[] = [];
  for (const table of tables) {
    const n = asInt((await q(`SELECT count(*)::int AS n FROM ${quoteIdent(STAGING_SCHEMA)}.${quoteIdent(table)}`))[0]?.n);
    found.push({ table, rows: n });
  }
  const verdict = judgeStagingLeftover(found);
  report.add(gate, verdict.verdict, verdict.lines);
}

/**
 * AFLDB-ISSUE-151: a staged table must hold rows in the database being replaced, unless its
 * contract declares `stagedMayBeEmpty` (AFLDB-ISSUE-247), in which case the promotion
 * accepts its zero only on the stage-completion evidence the plan records. Judged here, at
 * pre-cutover, so an undecided empty table never reaches a half-run transcript.
 */
function gateStagedSourceRows(counts: Record<string, number>, environment: Environment, report: Report): void {
  const gate = 'Staged tables hold rows in the replaced database (AFLDB-ISSUE-151)';
  const judged = judgeStagedSourceRows(counts, environment);
  const lines = judged.populated.map((p) => `${p.table.padEnd(30)} ${String(p.rows).padStart(8)}  staged`);
  for (const { table, decidedBy } of judged.emptyPermitted) {
    lines.push(`${table.padEnd(30)} ${'0'.padStart(8)}  staged — EMPTY, permitted by contract (${decidedBy}); `
      + 'promoted only on stage-completion evidence');
  }
  for (const table of judged.empty) {
    lines.push(`${table.padEnd(30)} ${'0'.padStart(8)}  staged — EMPTY: the staged reinstatement presumes rows`);
  }
  for (const table of judged.missing) lines.push(`${table.padEnd(30)}   absent  staged — the table itself is missing`);
  if (judged.verdict === 'FAIL') {
    lines.push('promotion-promote-staged.sql would refuse an empty staging copy mid-transcript; decide the');
    lines.push("table's disposition now (docs/production-promotion.md §7.2) rather than promote past it.");
  }
  if (judged.populated.length + judged.emptyPermitted.length + judged.empty.length + judged.missing.length === 0) {
    lines.push('no staged table in this environment');
  }
  report.add(gate, judged.verdict, lines);
}

async function gateMigrationParity(q: Query, report: Report): Promise<void> {
  const exists = (await q("SELECT to_regclass('afldb_meta.schema_migrations') IS NOT NULL AS ok"))[0]?.ok;
  if (!exists) {
    report.add('Migration parity with this checkout', 'FAIL', ['afldb_meta.schema_migrations is absent.']);
    return;
  }
  const applied = new Map(
    (await q('SELECT name, checksum FROM afldb_meta.schema_migrations ORDER BY name'))
      .map((r) => [String(r.name), String(r.checksum)] as const),
  );
  const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  const pending: string[] = [];
  const drifted: string[] = [];
  for (const name of files) {
    const stored = applied.get(name);
    if (stored === undefined) { pending.push(name); continue; }
    const reps = computeChecksumRepresentations(readFileSync(join(MIGRATIONS_DIR, name), 'utf8'));
    if (!matchesStoredChecksum(stored, reps)) drifted.push(name);
  }
  const unknown = [...applied.keys()].filter((name) => !files.includes(name));
  const last = [...applied.keys()].sort().at(-1) ?? '(none)';
  const lines = [`${files.length} migration file(s) in this checkout, ${applied.size} applied, latest ${last}`];
  for (const n of pending) lines.push(`PENDING  ${n} — the code to be deployed expects it; run db:migrate before promotion, or check out the matching revision`);
  for (const n of unknown) lines.push(`UNKNOWN  ${n} — applied in the database but not in this checkout; this checkout is older than the database`);
  for (const n of drifted) lines.push(`DRIFT    ${n} — applied bytes differ from this checkout`);
  report.add('Migration parity with this checkout', pending.length + unknown.length + drifted.length === 0 ? 'PASS' : 'FAIL', lines);
}

async function gateFixtureIdentities(
  q: Query, present: readonly string[], phase: Phase, environment: Environment,
  allowAccepted: boolean, report: Report,
): Promise<number> {
  const mustBeAbsent = phase === 'pre-cutover' || phase === 'candidate' || phase === 'production';
  // AFLDB-ISSUE-141. Conscious acceptance means SEEING what is accepted: with the override
  // in play the sample cap is lifted, so every offending address is printed, not ten of them.
  const sampleLimit = allowAccepted ? '' : ' LIMIT 10';
  let total = 0;
  const lines: string[] = [];
  for (const table of EMAIL_BEARING_TABLES) {
    if (!present.includes(table)) { lines.push(`${table}: absent`); continue; }
    const relation = `${quoteIdent('public')}.${quoteIdent(table)}`;
    const rows = await q(`
      SELECT count(*)::int AS n,
             (SELECT array_agg(email ORDER BY email)
                FROM (SELECT email FROM ${relation} WHERE ${TEST_FIXTURE_EMAIL_SQL} ORDER BY email${sampleLimit}) s) AS sample
        FROM ${relation}
       WHERE ${TEST_FIXTURE_EMAIL_SQL}`);
    const n = asInt(rows[0]?.n);
    total += n;
    const sample = Array.isArray(rows[0]?.sample) ? (rows[0]?.sample as string[]) : [];
    lines.push(`${table.padEnd(20)} ${String(n).padStart(6)} fixture-domain row(s)${n ? `: ${sample.join(', ')}${n > sample.length ? ', …' : ''}` : ''}`);
  }
  if (total === 0) {
    report.add('Test-fixture identities (reserved domains: .test .example .invalid .localhost, example.com/net/org)', 'PASS', lines);
  } else if (mustBeAbsent && allowAccepted) {
    // environment === 'dev' is guaranteed here: parseArgs refuses the flag under prod.
    lines.push(`${total} fixture identity row(s) CONSCIOUSLY ACCEPTED under --environment dev --allow-fixture-identities.`);
    lines.push('Accepted, not cleared, and every offending address is listed above.');
    lines.push('This database must never become production: the prod contract refuses these rows and has no such flag.');
    report.add('Test-fixture identities (accepted, DEV only)', 'WARN', lines);
  } else if (mustBeAbsent) {
    lines.push(environment === 'prod'
      ? 'A reserved-domain identity can never be a production identity. REFUSED.'
      : 'A reserved-domain identity is refused by default here too. Accept it deliberately with '
        + '--allow-fixture-identities, or remove the rows. REFUSED.');
    report.add('Test-fixture identities', 'FAIL', lines);
  } else {
    lines.push(phase === 'source'
      ? 'Expected on a rebuilt afldb_test that has run integration tests. The candidate truncate removes them; the candidate phase refuses if any survive.'
      : 'Present in the freshly restored candidate as expected. The truncate step removes them; the candidate phase refuses if any survive.');
    report.add('Test-fixture identities', 'INFO', lines);
  }
  return total;
}

async function gateSuperAdmin(
  q: Query, present: readonly string[], phase: Phase, environment: Environment,
  expected: string | undefined, report: Report,
): Promise<number> {
  const gate = environment === 'prod' ? 'Production super admin' : 'DEV super admin';
  if (!present.includes('auth_users')) {
    report.add(gate, 'FAIL', ['auth_users is absent.']);
    return 0;
  }
  const rows = await q(`
    SELECT count(*) FILTER (WHERE role = 'super_admin' AND disabled_at IS NULL
                              AND password_hash IS NOT NULL AND totp_secret IS NOT NULL)::int AS enabled_super,
           count(*) FILTER (WHERE role = 'super_admin')::int AS super_total,
           count(*)::int AS users,
           count(*) FILTER (WHERE disabled_at IS NOT NULL)::int AS disabled
      FROM public.auth_users`);
  const r = rows[0] ?? {};
  const enabled = asInt(r.enabled_super);
  const lines = [
    `auth_users rows ${asInt(r.users)}; super_admin ${asInt(r.super_total)} (enabled + enrolled ${enabled}); disabled ${asInt(r.disabled)}`,
  ];
  let ok = true;
  if (expected) {
    const match = await q(`
      SELECT (role = 'super_admin') AS is_super, disabled_at IS NULL AS enabled,
             password_hash IS NOT NULL AS has_password, totp_secret IS NOT NULL AS has_totp
        FROM public.auth_users WHERE lower(email) = lower($1)`, [expected]);
    const m = match[0];
    if (!m) { lines.push(`expected super admin is NOT present`); ok = false; } else {
      const good = m.is_super === true && m.enabled === true && m.has_password === true && m.has_totp === true;
      lines.push(`expected super admin present: role ok ${m.is_super === true}, enabled ${m.enabled === true}, password set ${m.has_password === true}, TOTP enrolled ${m.has_totp === true}`);
      if (!good) ok = false;
    }
  }
  const required = phase === 'pre-cutover' || phase === 'candidate' || phase === 'production';
  // AFLDB-ISSUE-141. On production the expectation is unconditional: a database nobody can
  // administer must not be promoted. A DEV promotion protects no real human authority, so
  // the expectation is OPTIONAL there rather than silently dropped — state it with
  // --expect-super-admin and it is enforced exactly as on production; omit it and the gate
  // says so and warns.
  const enforced = required && (environment === 'prod' || expected !== undefined);
  let warn = false;
  if (required && enabled === 0) {
    if (enforced) {
      lines.push('no enabled, fully enrolled super_admin — nobody could administer this database');
      ok = false;
    } else {
      lines.push('no enabled, fully enrolled super_admin — NOT enforced under --environment dev '
        + 'without --expect-super-admin; pass it to enforce the production rule here too');
      warn = true;
    }
  }
  if (!required && !expected) lines.push('(informational in this phase)');
  const verdict: Verdict = enforced
    ? (ok ? 'PASS' : 'FAIL')
    : (ok ? (warn ? 'WARN' : 'INFO') : 'WARN');
  report.add(gate, verdict, lines);
  return enabled;
}

async function gateInventory(
  q: Query, present: readonly string[], environment: Environment, report: Report,
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const lines: string[] = [];
  for (const t of publicContractTables()) {
    if (!present.includes(t.name)) { lines.push(`${t.name.padEnd(30)} absent`); continue; }
    const n = asInt((await q(
      `SELECT count(*)::int AS n FROM ${quoteIdent('public')}.${quoteIdent(t.name)}`,
    ))[0]?.n);
    counts[`public.${t.name}`] = n;
    // AFLDB-ISSUE-143: the EFFECTIVE treatment, so the transcript never says 'reinstate'
    // beside a table this environment's plan deliberately does not reinstate.
    const withheld = historicalOnlyFor(t, environment);
    lines.push(`${t.name.padEnd(30)} ${String(n).padStart(8)}  `
      + `${effectiveTreatment(t, environment).padEnd(10)} ${t.category}`
      + (withheld ? `  HISTORICAL-ONLY (${withheld.decidedBy})` : ''));
  }
  for (const schema of reinstatedSchemas()) {
    const tables = (await q('SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY 1', [schema]))
      .map((r) => String(r.tablename));
    for (const table of tables) {
      const n = asInt((await q(`SELECT count(*)::int AS n FROM ${schema}.${table}`))[0]?.n);
      counts[`${schema}.${table}`] = n;
      lines.push(`${`${schema}.${table}`.padEnd(30)} ${String(n).padStart(8)}  reinstate  staging`);
    }
  }
  report.add('Production-owned / operational state inventory', 'INFO', lines);
  return counts;
}

/**
 * AFLDB-ISSUE-143: `effectiveCompare`, so a table the plan intentionally did not reinstate
 * is expected to be EMPTY here rather than equal to the snapshot. The candidate is never
 * rejected for missing rows it was deliberately not given; every other table compares
 * exactly as before.
 */
function compareRules(environment: Environment): { table: string; rule: CompareRule }[] {
  return publicContractTables()
    .map((t) => ({ table: `public.${t.name}`, rule: effectiveCompare(t, environment) }));
}

function gateCompare(
  snapshotPath: string, counts: Record<string, number>, environment: Environment, report: Report,
): void {
  let snapshot: Snapshot;
  try {
    snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8')) as Snapshot;
  } catch (error) {
    report.add('Counts against the pre-cutover snapshot', 'FAIL', [`cannot read ${snapshotPath}: ${(error as Error).message}`]);
    return;
  }
  if (snapshot.issue !== 'AFLDB-ISSUE-125' || typeof snapshot.counts !== 'object') {
    report.add('Counts against the pre-cutover snapshot', 'FAIL', [`${snapshotPath} is not a promotion snapshot`]);
    return;
  }
  const rules = compareRules(environment);
  // Reinstated schemas: every table the snapshot knew must be equal.
  for (const key of Object.keys(snapshot.counts)) {
    if (!key.startsWith('public.')) rules.push({ table: key, rule: 'equal' });
  }
  const findings = compareCounts(snapshot, rules, counts);
  const lines = [`snapshot of ${snapshot.database} taken ${snapshot.takenAt}`];
  for (const { table, disposition } of historicalOnlyTables(environment)) {
    lines.push(`note public.${table.name}: HISTORICAL-ONLY, expected 0 not `
      + `${snapshot.counts[`public.${table.name}`] ?? '-'} — ${disposition.decidedBy}`);
  }
  for (const f of findings) {
    lines.push(`${f.ok ? 'ok  ' : 'FAIL'} ${f.table.padEnd(34)} ${f.rule.padEnd(8)} ${String(f.before ?? '-').padStart(8)} -> ${String(f.after ?? '-').padStart(8)}  ${f.detail}`);
  }
  report.add('Counts against the pre-cutover snapshot', findings.every((f) => f.ok) ? 'PASS' : 'FAIL', lines);
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-249 — the first-kick-goal source identity set
// ---------------------------------------------------------------------------
//
// player_achievements is import-writable, so the contract treats it as `rebuilt` and
// gateCompare never looks at it: the 2026-09-26 L4 promotion carried a rebuilt zero over
// DEV's 334 Wikipedia rows and only the post-swap special-record replay noticed. This gate
// reads the family by its durable identity — the tracked manifest's active `fkg-NNN` ids,
// never a typed count — and refuses any database that is not exactly that set.

export const FIRST_KICK_GOAL_GATE = 'first-kick-goal source identities (AFLDB-ISSUE-249)';

/** The owned scope, exactly as the importer scopes it: type AND source. Read-only. */
export const FIRST_KICK_GOAL_IDENTITIES_SQL = `
  SELECT a.source_record_id AS "recordId", count(*)::int AS n
    FROM public.player_achievements a
    JOIN public.sources s ON s.id = a.source_id
   WHERE s.key = $1 AND a.achievement_type::text = $2
   GROUP BY a.source_record_id
   ORDER BY 1`;

/**
 * AFLDB-ISSUE-381 D-381-2. The last season with matches loaded: the bound the rebuild's
 * first-kick-goal stage holds records out after (--hold-out-unloaded-seasons). Read-only.
 */
export const FIRST_KICK_GOAL_LAST_SEASON_SQL = 'SELECT max(season)::int AS season FROM public.matches';

export type FirstKickGoalObserved = { recordId: string | null; n: number };

export async function readFirstKickGoalIdentities(q: Query): Promise<FirstKickGoalObserved[]> {
  return (await q(FIRST_KICK_GOAL_IDENTITIES_SQL, [FIRST_KICK_GOAL_SOURCE, FIRST_KICK_GOAL_TYPE])).map((r) => ({
    recordId: r.recordId === null || r.recordId === undefined ? null : String(r.recordId),
    n: asInt(r.n),
  }));
}

export type FirstKickGoalJudgement = {
  verdict: Verdict;
  /** Active manifest ids the database lacks. */
  missing: string[];
  /** Stored ids the manifest does not carry as active (NULL shown as '(null)'). */
  unknown: string[];
  /** Ids stored more than once. */
  duplicated: string[];
  /** Target ids, still active in the manifest, the subject lacks. */
  targetMissing: string[];
  /** Target ids the manifest has since retired and the subject lacks: reported, not refused. */
  targetRetired: string[];
  /** Active ids for a season later than the subject's last loaded one, absent here: held out, not missing. */
  heldOut: string[];
  lines: string[];
};

function sample(ids: readonly string[], max = 10): string {
  return ids.slice(0, max).join(', ') + (ids.length > max ? `, … (+${ids.length - max})` : '');
}

/**
 * Pure. `subject` is the database being judged; `target`, when given, is the database it
 * replaces (`--phase restored`). `informational` is the target's own read at `pre-cutover`:
 * a target that lacks records is not a defect of the candidate, so it is reported, not
 * refused.
 */
export function judgeFirstKickGoalIdentities(input: {
  expected: readonly string[];
  /** Where the expectation came from; the tracked manifest unless a caller says otherwise. */
  expectedFrom?: string;
  subject: { role: string; observed: readonly FirstKickGoalObserved[] };
  target?: { role: string; observed: readonly FirstKickGoalObserved[] };
  informational?: boolean;
  /**
   * AFLDB-ISSUE-381 D-381-2: expected ids whose season is later than the subject's last
   * loaded season. A rebuild holds them out, so their absence is not `missing`. They stay
   * expected: one the subject does hold is not `unknown`, and one the TARGET holds while
   * the subject lacks it is still `targetMissing` (a promotion would delete it).
   */
  heldOut?: { ids: readonly string[]; lastLoadedSeason: number };
}): FirstKickGoalJudgement {
  const expected = new Set(input.expected);
  const mayBeHeldOut = new Set((input.heldOut?.ids ?? []).filter((id) => expected.has(id)));
  const held = new Set<string>();
  const unknown: string[] = [];
  const duplicated: string[] = [];
  let rows = 0;
  for (const o of input.subject.observed) {
    rows += o.n;
    const id = o.recordId ?? '(null)';
    if (o.recordId !== null) held.add(o.recordId);
    if (o.recordId === null || !expected.has(o.recordId)) unknown.push(id);
    if (o.n > 1) duplicated.push(`${id} ×${o.n}`);
  }
  const missing = [...expected].filter((id) => !held.has(id) && !mayBeHeldOut.has(id)).sort();
  const heldOut = [...mayBeHeldOut].filter((id) => !held.has(id)).sort();
  const targetIds = [...new Set((input.target?.observed ?? []).flatMap((o) => (o.recordId === null ? [] : [o.recordId])))].sort();
  const targetMissing = targetIds.filter((id) => expected.has(id) && !held.has(id));
  const targetRetired = targetIds.filter((id) => !expected.has(id) && !held.has(id));

  const lines = [
    `expected: ${expected.size} active id(s) in ${input.expectedFrom ?? `the tracked ${FIRST_KICK_GOAL_MANIFEST}`}`,
    `${input.subject.role}: ${rows} ${FIRST_KICK_GOAL_SOURCE} row(s), ${held.size} distinct id(s)`,
  ];
  if (input.target) lines.push(`${input.target.role}: ${targetIds.length} distinct id(s)`);
  const refused = !input.informational
    && (missing.length + unknown.length + duplicated.length + targetMissing.length > 0);
  if (!input.informational && rows === 0 && (expected.size > 0 || targetIds.length > 0)) {
    lines.push(`STOP ${input.subject.role} holds NO first-kick-goal record while ${expected.size} are expected`
      + (input.target ? ` and ${input.target.role} holds ${targetIds.length}` : '')
      + ' — the AFLDB-ISSUE-249 loss. Rebuild the source with the first-kick-goal stage; do not promote this database.');
  }
  const tag = input.informational ? 'NOTE' : 'STOP';
  if (missing.length > 0) lines.push(`${tag} missing ${missing.length}: ${sample(missing)}`);
  if (unknown.length > 0) lines.push(`${tag} not active in the manifest ${unknown.length}: ${sample(unknown)}`);
  if (duplicated.length > 0) lines.push(`${tag} duplicated ${duplicated.length}: ${sample(duplicated)}`);
  if (targetMissing.length > 0) {
    lines.push(`${tag} held by ${input.target!.role} but absent here ${targetMissing.length}: ${sample(targetMissing)}`);
  }
  if (targetRetired.length > 0) {
    lines.push(`note ${targetRetired.length} id(s) held by ${input.target!.role} are retired in the manifest and `
      + `correctly absent here: ${sample(targetRetired)}`);
  }
  if (heldOut.length > 0) {
    lines.push(`note ${heldOut.length} id(s) are for a season later than ${input.subject.role}'s last loaded season `
      + `(${input.heldOut!.lastLoadedSeason}) and are held out of a rebuild, not missing (AFLDB-ISSUE-381 D-381-2): `
      + sample(heldOut));
  }
  const verdict: Verdict = input.informational ? 'INFO' : (refused ? 'FAIL' : 'PASS');
  return { verdict, missing, unknown, duplicated, targetMissing, targetRetired, heldOut, lines };
}

export async function gateFirstKickGoalIdentities(
  subject: { q: Query; role: string }, present: readonly string[], report: Report,
  options: { target?: { q: Query; role: string }; informational?: boolean; expected?: readonly string[] } = {},
): Promise<FirstKickGoalJudgement | undefined> {
  if (!present.includes('player_achievements')) {
    report.add(FIRST_KICK_GOAL_GATE, options.informational ? 'INFO' : 'FAIL',
      [`public.player_achievements is absent from ${subject.role}.`]);
    return undefined;
  }
  const expected = options.expected ?? trackedExpectedIds();
  // AFLDB-ISSUE-381 D-381-2: the rebuild's first-kick-goal stage holds out records for a
  // season later than max(matches.season), so the tracked set is bounded the same way.
  // Only for the tracked manifest (a caller's own `expected` is taken as given), and only
  // when the subject has matches to bound by; otherwise the full set is expected, as before.
  let heldOut: { ids: readonly string[]; lastLoadedSeason: number } | undefined;
  if (options.expected === undefined && present.includes('matches')) {
    const last = (await subject.q(FIRST_KICK_GOAL_LAST_SEASON_SQL))[0]?.season;
    if (last !== null && last !== undefined) {
      const lastLoadedSeason = asInt(last);
      heldOut = { ids: trackedIdsAfterSeason(lastLoadedSeason), lastLoadedSeason };
    }
  }
  const judgement = judgeFirstKickGoalIdentities({
    expected,
    heldOut,
    subject: { role: subject.role, observed: await readFirstKickGoalIdentities(subject.q) },
    target: options.target
      ? { role: options.target.role, observed: await readFirstKickGoalIdentities(options.target.q) }
      : undefined,
    informational: options.informational,
  });
  report.add(FIRST_KICK_GOAL_GATE, judgement.verdict, judgement.lines);
  return judgement;
}

async function gatePrivileges(q: Query, present: readonly string[], required: boolean, report: Report): Promise<void> {
  const roles = new Set((await q("SELECT rolname FROM pg_roles WHERE rolname IN ('afldb_app', 'afldb_auth', 'afldb_import')"))
    .map((r) => String(r.rolname)));
  const lines: string[] = [];
  let ok = true;
  const probe = async (label: string, sql: string, want: boolean): Promise<void> => {
    const got = (await q(sql))[0]?.ok === true;
    lines.push(`${got === want ? 'ok  ' : 'FAIL'} ${label}`);
    if (got !== want) ok = false;
  };
  if (roles.has('afldb_app') && present.includes('auth_users') && present.includes('players')) {
    await probe('afldb_app cannot read auth_users', "SELECT has_table_privilege('afldb_app', 'public.auth_users', 'SELECT') AS ok", false);
    await probe('afldb_app can read players', "SELECT has_table_privilege('afldb_app', 'public.players', 'SELECT') AS ok", true);
  } else lines.push('afldb_app probes skipped (role or table absent)');
  if (roles.has('afldb_auth') && present.includes('auth_users')) {
    await probe('afldb_auth can read auth_users', "SELECT has_table_privilege('afldb_auth', 'public.auth_users', 'SELECT') AS ok", true);
    await probe('afldb_auth cannot delete nl_search_log', "SELECT has_table_privilege('afldb_auth', 'public.nl_search_log', 'DELETE') AS ok", false);
  } else lines.push('afldb_auth probes skipped (role or table absent)');
  if (roles.has('afldb_import') && present.includes('auth_users')) {
    await probe('afldb_import cannot read auth_users', "SELECT has_table_privilege('afldb_import', 'public.auth_users', 'SELECT') AS ok", false);
  }
  const fn = (await q("SELECT to_regprocedure('public.nl_search_telemetry_clear()') IS NOT NULL AS ok"))[0]?.ok === true;
  if (fn) {
    // A NULL ACL is the default, and the default for a function is EXECUTE to PUBLIC.
    await probe('nl_search_telemetry_clear() has no PUBLIC execute',
      "SELECT (proacl IS NOT NULL AND NOT EXISTS (SELECT 1 FROM unnest(proacl) a WHERE a::text LIKE '=X/%')) AS ok FROM pg_proc WHERE oid = 'public.nl_search_telemetry_clear()'::regprocedure", true);
  }
  if (!required) lines.push('(informational in this phase)');
  report.add('Privileges reconciled (tools/maintenance/privileges.sql has been run)', required ? (ok ? 'PASS' : 'FAIL') : (ok ? 'INFO' : 'WARN'), lines);
}

async function gateDanglingReferences(
  candidate: Query, old: Query, present: readonly string[], environment: Environment,
  report: Report,
): Promise<void> {
  const lines: string[] = [];
  let fail = false;
  let fixups = 0;
  for (const t of PROMOTION_CONTRACT) {
    if (t.schema !== 'public' || !t.footballRefs) continue;
    const withheld = historicalOnlyFor(t, environment);
    for (const ref of t.footballRefs) {
      if (!present.includes(t.name) || !present.includes(ref.references)) { lines.push(`${t.name}.${ref.column}: table absent`); continue; }
      const relation = `${quoteIdent('public')}.${quoteIdent(t.name)}`;
      const column = quoteIdent(ref.column);
      const referencedRelation = `${quoteIdent('public')}.${quoteIdent(ref.references)}`;
      const idsRows = await old(`SELECT DISTINCT ${column} AS id FROM ${relation} WHERE ${column} IS NOT NULL ORDER BY 1`);
      const ids = idsRows.map((r) => asInt(r.id));
      if (ids.length === 0) { lines.push(`ok   ${t.name}.${ref.column} -> ${ref.references}: no references in ${'the old database'}`); continue; }
      const missing = (await candidate(`
        SELECT count(*)::int AS n FROM unnest($1::bigint[]) u(id)
         WHERE NOT EXISTS (SELECT 1 FROM ${referencedRelation} r WHERE r.id = u.id)`, [ids]))[0];
      const n = asInt(missing?.n);
      const label = `${t.name}.${ref.column} -> ${ref.references}: ${ids.length} distinct id(s) referenced, ${n} missing in the candidate`;
      if (n === 0) { lines.push(`ok   ${label}`); continue; }
      // AFLDB-ISSUE-143: this table's rows are not reinstated in this environment, so a
      // reference from them cannot dangle in the candidate. Narrow by construction — it is
      // the declared table's own reference, and every other table is judged as before.
      if (withheld) {
        lines.push(`info ${label} — HISTORICAL-ONLY under --environment ${environment}: `
          + `not reinstated, so this reference is never created (${withheld.decidedBy})`);
        continue;
      }
      if (t.treatment !== 'reinstate') { lines.push(`info ${label} (treatment '${t.treatment}', not reinstated)`); continue; }
      const stableTarget = stableLineageTargetForFootballRef(t, ref.column, ref.references);
      if (stableTarget) {
        fixups += 1;
        lines.push(`WARN ${label} — numeric ids differ, but ${stableTarget.identity} is declared as the stable identity.`);
        lines.push('       --phase restored resolves old id -> stable identity -> candidate id and writes a');
        lines.push('       guarded UPDATE through --lineage-remap-out.');
        if (!ref.nullable && isStagedLineageColumn(t.name, ref.column, environment)) {
          // AFLDB-ISSUE-151: an immediate NOT NULL FK refuses the old integer on a plain
          // restore, so the plan stages this table and the remap lands in the staging schema.
          lines.push(`       NOT NULL: the plan STAGES ${t.name} (AFLDB-ISSUE-151) — restored into promotion_staging`);
          lines.push('       with no FK, the remap applied THERE at plan step 2c, then promoted into public under');
          lines.push('       the FK with its ids preserved. Never restore this table straight into public.');
        } else {
          lines.push('       Apply it at the plan\'s remap step (promotion-reinstate.sh step 2c), before acceptance.');
        }
        continue;
      }
      if (ref.nullable) {
        fixups += 1;
        const conname = (await candidate(`
          SELECT conname FROM pg_constraint
           WHERE conrelid = ${quoteSqlLiteral(`public.${t.name}`)}::regclass AND contype = 'f'
             AND (SELECT attname FROM pg_attribute WHERE attrelid = conrelid AND attnum = conkey[1]) = $1`, [ref.column]))[0]?.conname;
        const constraint = conname ? quoteIdent(String(conname)) : '<quote-the-fk-constraint-name>';
        lines.push(`WARN ${label} — reinstating this table as-is will fail the FK. Documented exception path (docs/production-promotion.md §7.4):`);
        lines.push(`       ALTER TABLE ${relation} DROP CONSTRAINT ${constraint};`);
        lines.push(`       -- pg_restore --data-only --table=${shellQuote(`public.${t.name}`)} … (as in the plan)`);
        lines.push(`       UPDATE ${relation} SET ${column} = NULL WHERE ${column} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ${referencedRelation} r WHERE r.id = ${column});`);
        lines.push(`       ALTER TABLE ${relation} ADD CONSTRAINT ${constraint} FOREIGN KEY (${column}) REFERENCES ${referencedRelation}(id);`);
      } else {
        fail = true;
        lines.push(`FAIL ${label} — NOT NULL reference cannot be reinstated as-is`);
        // AFLDB-ISSUE-141: where the contract HAS decided this case, print its decision
        // rather than asking for one. A NOT NULL reference with no remediation recorded is
        // still an undecided table, which is what the original message meant.
        for (const line of (ref.remediation ?? 'the contract must decide this table').split('\n')) {
          lines.push(`       ${line}`);
        }
      }
    }
  }
  report.add('Dangling references from production-owned rows into rebuilt data', fail ? 'FAIL' : (fixups ? 'WARN' : 'PASS'), lines);
}

// ---------------------------------------------------------------------------
// Lineage identity — AFLDB-ISSUE-142 (B)
// ---------------------------------------------------------------------------

/** Ids compared to decide whether the two databases share an id lineage. */
const LINEAGE_SAMPLE_LIMIT = 50;
/**
 * A per-row remap is only honest while the rows can be enumerated and read by an operator.
 * Beyond this the contract needs a set-based answer, so the gate refuses rather than
 * emitting a file nobody can check.
 */
const LINEAGE_ROW_CAP = 5000;
/** Unresolved ids printed per column before the transcript says how many more there are. */
const LINEAGE_PRINT_LIMIT = 20;

async function identitiesById(
  q: Query, rule: Exclude<LineageIdentityRule, 'none'>, ids: readonly number[],
): Promise<IdentityPair[]> {
  if (ids.length === 0) return [];
  const rows = await q(LINEAGE_IDENTITY_SQL[rule].byId, [ids]);
  return rows.map((r) => ({ id: asInt(r.id), identity: String(r.identity) }));
}

async function identitiesByIdentity(
  q: Query, rule: Exclude<LineageIdentityRule, 'none'>, identities: readonly string[],
): Promise<IdentityPair[]> {
  if (identities.length === 0) return [];
  const rows = await q(LINEAGE_IDENTITY_SQL[rule].byIdentity, [identities]);
  return rows.map((r) => ({ id: asInt(r.id), identity: String(r.identity) }));
}

/**
 * Does a reinstated id still mean the same thing?
 *
 * `gateDanglingReferences` asks only whether an id EXISTS in the candidate. Existence is not
 * identity: when the candidate comes from a different id lineage almost every id exists and
 * denotes a different row, so "0 missing" is exactly the answer a silent misattribution
 * gives. This gate asks the other question, from evidence on both databases:
 *
 *   1. sample ids that exist on both sides and compare their STABLE identity. Equal on every
 *      comparable sample -> one lineage -> id-keyed reinstatement is sound (the production
 *      case, where the candidate is a rebuild of the same lineage) and the gate passes;
 *   2. otherwise every lineage-bound column declared in the contract is resolved old id ->
 *      identity -> new id, per row, and anything not evidenced REFUSES.
 *
 * Fails closed in both directions: no comparable sample counts as a lineage change.
 */
async function gateLineageIdentity(
  candidate: Query, old: Query, present: readonly string[], remapOut: string | undefined,
  candidateName: string, oldName: string, environment: Environment, report: Report,
  convergence: readonly ManualIdentityConvergenceEntry[] = [],
): Promise<string | undefined> {
  const tables = lineageBoundTables().filter((t) => present.includes(t.name));
  const lines: string[] = [];
  if (tables.length === 0) {
    // AFLDB-ISSUE-242: the convergence rides the remap file; with no remap step it cannot run.
    report.add('Lineage identity of reinstated id-keyed rows', convergence.length > 0 ? 'FAIL' : 'INFO', [
      'no reinstated table declares a lineage-bound column on this database',
      ...(convergence.length > 0
        ? [`${convergence.length} AFLDB-ISSUE-242 convergence(s) need the plan's remap step, which this database does not have`]
        : []),
    ]);
    return undefined;
  }

  // 1. Read the referenced ids and their rows from the database being replaced.
  type Slot = { table: string; ref: LineageRef; target: LineageTarget;
    /** AFLDB-ISSUE-143: set only where the contract withholds this table HERE. */
    disposition?: HistoricalOnly;
    totalRows: number; enumerated: boolean;
    rows: { rowId: number; oldValue: number }[] };
  const slots: Slot[] = [];
  for (const t of tables) {
    const declared = historicalOnlyFor(t, environment);
    for (const { ref, target } of lineageTargetsOf(t)) {
      // Column-exact, not table-level: the declaration must name THIS column. (The contract
      // coherence check already requires it to name every one, so this can only agree — but
      // the acceptance site should read the same rule `judgeLineage` applies.)
      const disposition = declared?.columns.includes(ref.column) ? declared : undefined;
      const relation = `${quoteIdent('public')}.${quoteIdent(t.name)}`;
      const column = quoteIdent(ref.column);
      const where = ref.kindColumn ? ` AND ${quoteIdent(ref.kindColumn)} = $1` : '';
      const params = ref.kindColumn ? [target.kind] : [];
      const totalRows = asInt((await old(
        `SELECT count(*)::int AS n FROM ${relation}
          WHERE ${column} IS NOT NULL${where}`, params))[0]?.n);
      if (totalRows > LINEAGE_ROW_CAP) {
        // The cap exists because a per-row remap is only honest while an operator can read
        // it. A withheld table generates no remap at all, so the cap does not apply to it —
        // its rows are still COUNTED and reported, just not enumerated.
        if (!disposition) {
          lines.push(`FAIL ${t.name}.${ref.column}: ${totalRows} rows exceed the ${LINEAGE_ROW_CAP}-row`
            + ' per-row remap cap — the contract needs a set-based treatment for this table');
          report.add('Lineage identity of reinstated id-keyed rows', 'FAIL', lines);
          return undefined;
        }
        slots.push({ table: t.name, ref, target, disposition, totalRows, enumerated: false, rows: [] });
        continue;
      }
      // AFLDB-ISSUE-155: the row anchor is the table's own identifying column, not always
      // `id` (brownlow_vote_entry_state's primary key is match_id itself).
      const rowIdCol = quoteIdent(rowIdColumnOf(t));
      const rows = await old(
        `SELECT ${rowIdCol}::bigint AS row_id, ${column}::bigint AS old_value
           FROM ${relation}
          WHERE ${column} IS NOT NULL${where}
          ORDER BY ${rowIdCol}`, params);
      slots.push({
        table: t.name, ref, target, disposition, totalRows, enumerated: true,
        rows: rows.map((r) => ({ rowId: asInt(r.row_id), oldValue: asInt(r.old_value) })),
      });
    }
  }

  // 2. Decide whether the lineage changed at all, from identities read on both sides.
  const rules = [...new Set(slots.map((s) => s.target.identity))]
    .filter((r): r is Exclude<LineageIdentityRule, 'none'> => r !== 'none');
  const samples: LineageSample[] = [];
  for (const rule of rules) {
    const entity = LINEAGE_IDENTITY_SQL[rule].entity;
    if (!present.includes(entity)) {
      lines.push(`incomparable ${entity}: absent from the candidate`);
      continue;
    }
    const referenced = [...new Set(slots.filter((s) => s.target.identity === rule)
      .flatMap((s) => s.rows.map((r) => r.oldValue)))].sort((a, b) => a - b);
    const spread = (await old(
      `SELECT id::bigint AS id FROM ${quoteIdent('public')}.${quoteIdent(entity)} ORDER BY id LIMIT ${LINEAGE_SAMPLE_LIMIT}`))
      .map((r) => asInt(r.id));
    const ids = [...new Set([...referenced.slice(0, LINEAGE_SAMPLE_LIMIT), ...spread])];
    const before = new Map((await identitiesById(old, rule, ids)).map((p) => [p.id, p.identity] as const));
    const after = new Map((await identitiesById(candidate, rule, ids)).map((p) => [p.id, p.identity] as const));
    for (const id of ids) samples.push({ id, replaced: before.get(id), candidate: after.get(id) });
    lines.push(`${entity}: ${ids.length} id(s) compared by ${rule} (${LINEAGE_IDENTITY_SQL[rule].description})`);
  }

  const verdict = detectLineageChange(samples);
  lines.push(`identity agreed on ${verdict.agreed} sampled id(s), differed on ${verdict.differed.length}, `
    + `${verdict.incomparable} incomparable`);
  for (const d of verdict.differed.slice(0, 5)) {
    lines.push(`  id ${d.id}: ${oldName} = ${d.replaced} vs ${candidateName} = ${d.candidate}`);
  }
  // The one place the remap is generated. AFLDB-ISSUE-151: the plan applies it at a fixed
  // step (2c) whenever a staged table exists, so on a shared lineage it is still generated — as
  // an explicit no-op holding no UPDATE — rather than leaving the step with nothing to run.
  // AFLDB-ISSUE-237 L4: it is only PREPARED here. `publishRestoredLineageRemap` writes it after
  // every gate of the run, and only if none failed, so a refused run leaves no remap to consume.
  let remapSql: string | undefined;
  const prepareRemap = (plans: readonly LineageColumnPlan[], shared: boolean): void => {
    if (!remapOut) {
      lines.push('re-run with --lineage-remap-out <file> to write the evidenced per-row remap');
      return;
    }
    remapSql = lineageRemapSql({ candidate: candidateName, oldDatabase: oldName, environment, plans, convergence });
    lines.push(shared && convergence.length === 0
      ? `remap prepared for ${remapOut} — an explicit no-op (shared lineage, no UPDATE); the plan still runs it at step 2c`
      : `remap prepared for ${remapOut} — read it, then run it at the plan's remap step (promotion-reinstate.sh 2c)`);
    if (convergence.length > 0) {
      lines.push(`it carries ${convergence.length} AFLDB-ISSUE-242 manual identity convergence(s), in the same transaction`);
    }
    lines.push('it is written only if every gate of this run passes, and it refuses to run on any database but '
      + `${candidateName}`);
  };
  if (!verdict.changed) {
    lines.push(`${candidateName} shares the id lineage of ${oldName}: reinstating id-keyed rows `
      + 'unchanged is sound, and no remap is needed.');
    prepareRemap([], true);
    report.add('Lineage identity of reinstated id-keyed rows', 'PASS', lines);
    return remapSql;
  }
  lines.push('LINEAGE CHANGE: the same id denotes a different row in the candidate. Every reinstated');
  lines.push('id-keyed column must be resolved through a stable identity — never by integer, never by name.');

  // 3. Resolve every declared column, per row.
  const plans: LineageColumnPlan[] = [];
  const remediationPrinted = new Set<string>();
  const dispositionPrinted = new Set<string>();
  const measured: { table: string; column: string; unresolved: number }[] = [];
  for (const slot of slots) {
    const referencedIds = [...new Set(slot.rows.map((r) => r.oldValue))];
    const rule = slot.target.identity;
    let replacedIdentities: IdentityPair[] = [];
    let candidateIdentities: IdentityPair[] = [];
    if (rule !== 'none' && referencedIds.length > 0) {
      replacedIdentities = await identitiesById(old, rule, referencedIds);
      candidateIdentities = await identitiesByIdentity(
        candidate, rule, [...new Set(replacedIdentities.map((p) => p.identity))]);
    }
    const remap = resolveLineageRemap({
      entity: slot.target.entity, rule, referencedIds, replacedIdentities, candidateIdentities,
    });
    plans.push({
      table: slot.table, column: slot.ref.column, kindColumn: slot.ref.kindColumn,
      kind: slot.target.kind, entity: slot.target.entity, rule,
      remediation: slot.ref.remediation, rows: slot.rows, remap,
    });
    measured.push({ table: slot.table, column: slot.ref.column, unresolved: remap.unresolved.length });
    const scope = slot.ref.kindColumn ? ` (${slot.ref.kindColumn} = '${slot.target.kind}')` : '';
    const label = `${slot.table}.${slot.ref.column}${scope} -> ${slot.target.entity}`;
    // The status word is the CONTRACT's answer for this exact table and column, never a
    // relaxation of the resolver: `hist` is only reachable through a declaration.
    const status = remap.unresolved.length === 0 ? 'ok  ' : (slot.disposition ? 'hist' : 'FAIL');
    lines.push(`${status} ${label}: `
      + `${slot.totalRows} row(s)${slot.enumerated ? '' : ' (not enumerated: above the per-row cap)'}`
      + `, ${referencedIds.length} distinct id(s), `
      + `${remap.mapped.length} evidenced by ${rule}, ${remap.unresolved.length} unresolved`
      + `${remap.merges.length ? `, ${remap.merges.length} merge(s)` : ''}`
      + `${remap.unchanged ? `, ${remap.unchanged} unchanged` : ''}`);
    // Every unresolved id is named. A REFUSED column prints all of them: a refused run
    // publishes no remap file to list them in. A historical-only column's accepted ids stop at
    // a readable number, with how many more there are and where all of them are listed — a
    // count, never a silent truncation.
    const printLimit = slot.disposition ? LINEAGE_PRINT_LIMIT : remap.unresolved.length;
    for (const u of remap.unresolved.slice(0, printLimit)) {
      lines.push(`       ${slot.table}.${slot.ref.column} = ${u.oldId}: ${u.reason}`
        + `${u.identity ? ` (${u.identity})` : ''} — row(s) `
        + `${slot.rows.filter((r) => r.oldValue === u.oldId).map((r) => r.rowId).join(', ')}`);
    }
    if (remap.unresolved.length > printLimit) {
      lines.push(`       …and ${remap.unresolved.length - LINEAGE_PRINT_LIMIT} more, every one of them `
        + 'listed in the file written by --lineage-remap-out');
    }
    for (const m of remap.merges) {
      lines.push(`       MERGE ${slot.target.entity} ${m.oldIds.join(', ')} -> ${m.newId}`);
    }
    // One remediation per column, not per polymorphic target: target_id has seven. A
    // withheld column prints its DECISION instead: the remediation asks for one, and it has
    // already been made and written into the contract.
    const remediationKey = `${slot.table}.${slot.ref.column}`;
    if (remap.unresolved.length > 0 && slot.disposition) {
      if (!dispositionPrinted.has(slot.table)) {
        dispositionPrinted.add(slot.table);
        lines.push(`       INTENTIONALLY HISTORICAL-ONLY — ${slot.disposition.decidedBy}`);
        lines.push(`       ${slot.disposition.summary}`);
        for (const line of slot.disposition.reason.split('\n')) lines.push(`       ${line}`);
        lines.push(`       The plan for --environment ${environment} therefore has NO pg_restore line for `
          + `public.${slot.table}, and --phase candidate expects 0 rows in it. Nothing is deleted: `
          + 'every row stays in the pre-cutover dump and the retained pre-rebuild database.');
      }
    } else if (remap.unresolved.length > 0 && !remediationPrinted.has(remediationKey)) {
      remediationPrinted.add(remediationKey);
      for (const line of slot.ref.remediation.split('\n')) lines.push(`       ${line}`);
    }
  }

  // 4. The contract decides what is acceptable; this gate only reports it.
  const judgement = judgeLineage({ environment, columns: measured });
  for (const a of judgement.accepted) {
    lines.push(`ACCEPTED ${a.table}.${a.column}: ${a.unresolved} unresolved id(s) accepted as `
      + `historical-only — ${a.decidedBy}`);
  }
  for (const r of judgement.refused) {
    lines.push(`REFUSED  ${r.table}.${r.column}: ${r.unresolved} unresolved id(s) with no `
      + `historical-only declaration for --environment ${environment}`);
  }
  lines.push(`${judgement.acceptedTotal} unresolved id(s) accepted by contract, `
    + `${judgement.refusedTotal} refused.`);
  const unresolvedTotal = judgement.refusedTotal;

  if (unresolvedTotal === 0) {
    prepareRemap(plans, false);
  } else if (remapOut) {
    lines.push(`no remap prepared for ${remapOut}: this gate refuses, and a refused run publishes no remap`);
  }

  report.add('Lineage identity of reinstated id-keyed rows',
    unresolvedTotal === 0 ? 'WARN' : 'FAIL', lines);
  return remapSql;
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-237 — importer identity gates (G1, G2, G3)
// ---------------------------------------------------------------------------

async function readAflApiCensus(q: Query): Promise<AflApiCensusRow[]> {
  const [source] = await q(`SELECT id FROM sources WHERE key = 'afl_api'`);
  if (!source) return [];
  const rows = await q(`
    SELECT external_id AS "externalId", status::text AS status, match_method AS "matchMethod",
           player_id AS "playerId", candidate_count AS "candidateCount", external_url AS "externalUrl"
      FROM external_identities WHERE source_id = $1`, [asInt(source.id)]);
  return rows.map((r) => ({
    externalId: String(r.externalId), status: String(r.status), matchMethod: r.matchMethod === null ? null : String(r.matchMethod),
    playerId: r.playerId === null ? null : asInt(r.playerId), candidateCount: asInt(r.candidateCount),
    externalUrl: r.externalUrl === null ? null : String(r.externalUrl),
  }));
}

/**
 * D7's forward stable-identity lookup, strict where `LINEAGE_IDENTITY_SQL.afltables_profile_url`
 * (F9) is lenient: reads every candidate row per player and classifies client-side, so a
 * player with two AFL Tables paths is reported ambiguous rather than one being silently
 * chosen — unless the two are exactly one tracked `profile_url_continuity` pair. The
 * classification is the SAME `classifyAflApiForwardIdentityRows` the rebuild/recovery reader
 * (`replay_afl_api_adjudications.ts`) uses, over the same validated fitzRoy contract, so a
 * promotion gate can never resolve a player differently from the rebuild that captured it.
 * Exported for that equivalence proof only (tests/db-promotion-check.test.ts).
 */
export async function readAflApiForwardIdentities(
  q: Query, playerIds: readonly number[],
  continuityRules: ValidatedFitzroyProfileContinuityRules = loadFitzroyProfileContinuityRules(),
): Promise<Map<number, AflApiForwardIdentityResult>> {
  if (playerIds.length === 0) return new Map();
  const rows = await q(`
    SELECT ei.player_id AS "playerId", ei.external_id AS "externalId", s.key AS "sourceKey"
      FROM external_identities ei
      JOIN sources s ON s.id = ei.source_id
     WHERE ((s.key = 'afltables' AND ei.match_method = 'afltables_profile_url')
            OR (s.key = 'manual_admin_edit' AND ei.match_method = 'manual_admin_edit'))
       AND ei.status IN ('unique', 'resolved')
       AND ei.player_id = ANY ($1::bigint[])`, [[...playerIds]]);
  return classifyAflApiForwardIdentityRows({
    playerIds,
    rows: rows.map((r) => ({ playerId: asInt(r.playerId), externalId: String(r.externalId), sourceKey: String(r.sourceKey) })),
    continuityRules,
  });
}

async function readAflApiLedgerRowCount(q: Query): Promise<number> {
  const [row] = await q(`SELECT count(*)::int AS n FROM afl_api_identity_adjudications WHERE source_key = 'afl_api'`);
  return asInt(row?.n ?? 0);
}

/**
 * AFLDB-ISSUE-237 F-L4-2 — the durable human ledger, read in full. Named so a test can prove
 * WHICH database it is sent to: at `--phase restored` it goes to the TARGET, never the candidate.
 */
export const AFL_API_LEDGER_ROWS_SQL = `
    SELECT id, external_id AS "externalId", action, player_id AS "playerId",
           player_identity AS "playerIdentity", supersedes_id AS "supersedesId",
           previous_player_identity AS "previousPlayerIdentity", evidence_sha256 AS "evidenceSha256"
      FROM afl_api_identity_adjudications WHERE source_key = 'afl_api' ORDER BY id`;

/**
 * AFLDB-ISSUE-238 §8.6/R238-S4-03: the raw `action` column is untrusted input -- it is NOT
 * narrowed to `AflApiLedgerNetAction` here (an unknown value is carried through unchanged so
 * `aflApiLedgerStructureProblems` below can name it precisely); this widens only the TYPE so
 * every reader downstream sees the ISSUE-238 3-member union instead of the ISSUE-235 pair.
 */
export async function readAflApiLedgerRows(q: Query): Promise<AflApiAdjudicationLedgerRow[]> {
  const rows = await q(AFL_API_LEDGER_ROWS_SQL);
  const mapped = rows.map((r) => ({
    id: asInt(r.id), externalId: String(r.externalId), action: r.action as AflApiLedgerNetAction,
    playerId: asInt(r.playerId), playerIdentity: String(r.playerIdentity),
    supersedesId: r.supersedesId === null || r.supersedesId === undefined ? null : asInt(r.supersedesId),
    previousPlayerIdentity: r.previousPlayerIdentity === null || r.previousPlayerIdentity === undefined
      ? null : String(r.previousPlayerIdentity),
    evidenceSha256: r.evidenceSha256 === null || r.evidenceSha256 === undefined
      ? undefined : String(r.evidenceSha256),
  }));
  // A malformed ledger (including an unknown action, R238-S4-03) must surface as a named
  // PromotionRefused, never a raw AflApiLedgerMalformed a caller here does not catch.
  const problems = aflApiLedgerStructureProblems(mapped);
  if (problems.length > 0) {
    throw new PromotionRefused(`the afl_api identity ledger is malformed: ${problems.join('; ')}`);
  }
  return mapped;
}

/** Which of `identities` are `manual_admin_edit` tokens on the database `q` reads (G2 UNEVALUABLE). */
async function readAflApiManualIdentities(q: Query, identities: readonly string[]): Promise<Set<string>> {
  if (identities.length === 0) return new Set();
  const rows = await q(`
    SELECT DISTINCT ei.external_id AS "manualIdentity" FROM external_identities ei
      JOIN sources s ON s.id = ei.source_id
     WHERE s.key = 'manual_admin_edit' AND ei.match_method = 'manual_admin_edit'
       AND ei.status IN ('unique', 'resolved')
       AND ei.external_id = ANY ($1::text[])`, [[...identities]]);
  return new Set(rows.map((r) => String(r.manualIdentity)));
}

/**
 * The reverse (stable identity -> candidate player) lookup G2 remaps each ledger identity
 * through. Reads exactly the accepted-identity paths `aflApiReverseIdentityPaths` names (each
 * identity, plus both paths of any tracked `profile_url_continuity` rule naming it) and
 * classifies with the SAME `classifyAflApiReverseIdentity` the replay adapter's
 * `resolveAflApiPlayerIdentity` uses — so the gate and the post-swap D15 replay cannot resolve
 * an identity differently, and a candidate holding a rule's two paths on two players refuses
 * here as it would there. Exported for that equivalence proof (tests/db-promotion-check.test.ts).
 */
export async function readAflApiReverseIdentities(
  q: Query, identities: readonly string[],
  continuityRules: ValidatedFitzroyProfileContinuityRules = loadFitzroyProfileContinuityRules(),
): Promise<Map<string, AflApiPlayerRemapResult>> {
  if (identities.length === 0) return new Map();
  const paths = [...new Set(identities.flatMap((identity) => aflApiReverseIdentityPaths(identity, continuityRules)))];
  const rows = await q(`
    SELECT DISTINCT ei.external_id AS identity, ei.player_id AS "playerId"
      FROM external_identities ei JOIN sources s ON s.id = ei.source_id
     WHERE ((s.key = 'afltables' AND ei.match_method = 'afltables_profile_url')
            OR (s.key = 'manual_admin_edit' AND ei.match_method = 'manual_admin_edit'))
       AND ei.status IN ('unique', 'resolved')
       AND ei.external_id = ANY ($1::text[])`, [paths]);
  const playerIdsByPath = new Map<string, number[]>();
  for (const r of rows) {
    const path = String(r.identity);
    if (!playerIdsByPath.has(path)) playerIdsByPath.set(path, []);
    playerIdsByPath.get(path)!.push(asInt(r.playerId));
  }
  return new Map(identities.map((identity) => [
    identity, classifyAflApiReverseIdentity({ identity, playerIdsByPath, continuityRules }),
  ]));
}

/**
 * AFLDB-ISSUE-237 F-L4-1 — the one correct read of a DATABASE comment, the statement the
 * rebuild lifecycle's own `readRebuildMarker` (`rebuild_afl_api_adjudications.ts`) runs.
 * `COMMENT ON DATABASE` writes the shared catalogue `pg_shdescription`, which only
 * `shobj_description(oid, 'pg_database')` reads. The per-database `obj_description` read this
 * checker used before never sees it (it is NULL for every `pg_database` oid), so G1's marker
 * refusal could never fire; and a comment on some OTHER object, which lives in the
 * per-database `pg_description`, must never be mistaken for the marker either.
 */
export const DATABASE_COMMENT_SQL =
  "SELECT shobj_description(oid, 'pg_database') AS comment FROM pg_database WHERE datname = current_database()";

export async function readRebuildMarkerPresent(q: Query): Promise<boolean> {
  const [row] = await q(DATABASE_COMMENT_SQL);
  return isAflApiRebuildMarkerComment(row?.comment);
}

/**
 * One database's `afl_api` importer rows with each row's OWN forward stable identity
 * (re-derived live, D9), and the stable-field digest of that state (`aflApiImporterStateSha256`).
 * Used for both sides of the promotion — which side a view came from is the caller's
 * `AflApiPromotionSides` role, never inferred.
 */
export type AflApiImporterView = {
  census: readonly AflApiCensusRow[];
  importerRows: AflApiCensusResult['importerRows'];
  humanRowCount: number;
  identityByPlayerId: ReadonlyMap<number, AflApiForwardIdentityResult>;
  /** Provider id -> forward identity, for importer rows whose player resolves. */
  identityByExternalId: ReadonlyMap<string, string>;
  state: { rowCount: number; sha256: string };
};

export async function readAflApiImporterView(q: Query): Promise<AflApiImporterView> {
  const census = await readAflApiCensus(q);
  const { importerRows, humanRows } = censusAflApiRows(census);
  const playerIds = [...new Set(importerRows.filter((r) => r.playerId !== null).map((r) => r.playerId as number))];
  const identityByPlayerId = await readAflApiForwardIdentities(q, playerIds);
  const identityByExternalId = new Map<string, string>();
  for (const row of importerRows) {
    if (row.playerId === null) continue;
    const identity = identityByPlayerId.get(row.playerId);
    if (identity && identity.ok) identityByExternalId.set(row.externalId, identity.identity);
  }
  const sha256 = aflApiImporterStateSha256(importerRows.map((r) => ({
    externalId: r.externalId, status: r.status, matchMethod: r.matchMethod,
    playerIdentity: identityByExternalId.get(r.externalId) ?? null,
  })));
  return {
    census, importerRows, humanRowCount: humanRows.length, identityByPlayerId, identityByExternalId,
    state: { rowCount: importerRows.length, sha256 },
  };
}

function aflApiViewToG3(view: AflApiImporterView): AflApiG3Row[] {
  const rows: AflApiG3Row[] = [];
  for (const row of view.importerRows) {
    const identity = view.identityByExternalId.get(row.externalId);
    if (identity === undefined) continue; // an unresolved identity is a G1 anomaly, not a G3 input
    rows.push({ externalId: row.externalId, playerIdentity: identity, matchMethod: row.matchMethod });
  }
  return rows;
}

function importerMethodLine(view: AflApiImporterView): string {
  const byMethod = new Map<string, number>();
  for (const row of view.importerRows) byMethod.set(row.matchMethod, (byMethod.get(row.matchMethod) ?? 0) + 1);
  return `importer rows: ${view.importerRows.length} (${[...byMethod.entries()].map(([m, n]) => `${m}=${n}`).join(', ') || 'none'})`;
}

/**
 * G1 (§6.2) at `--phase source`: `afldb_test` is SOURCE lineage and must carry no human
 * authority at all — zero `resolved` rows, zero ledger rows — and no pending rebuild marker
 * (F-L4-1: now read where a database comment actually lives). The candidate-phase G1 is
 * `gateAflApiCandidateAfterReinstate` (F-L4-3): the candidate legitimately holds the TARGET's
 * reinstated ledger by then.
 */
export async function gateAflApiG1(q: Query, report: Report): Promise<void> {
  const view = await readAflApiImporterView(q);
  const ledgerRowCount = await readAflApiLedgerRowCount(q);
  const rebuildMarkerPresent = await readRebuildMarkerPresent(q);
  const problems = classifyAflApiG1({
    rows: view.census, ledgerRowCount, identityByPlayerId: view.identityByPlayerId, rebuildMarkerPresent,
  });
  const lines = [importerMethodLine(view), `importer state sha256: ${view.state.sha256}`];
  if (problems.length === 0) { report.add('afl_api importer identity — source census (G1)', 'PASS', lines); return; }
  for (const p of problems) lines.push(JSON.stringify(p));
  report.add('afl_api importer identity — source census (G1)', 'FAIL', lines);
}

/**
 * F-L4-1 at the phases whose database is not read by a G1 gate: the pre-cutover target and,
 * at `--phase restored`, both the candidate and the target. None of them may carry a pending
 * `db:test:rebuild` marker; an unrelated database comment is not a marker.
 */
export async function gateAflApiRebuildMarker(databases: readonly { role: string; q: Query }[], report: Report): Promise<void> {
  const present: string[] = [];
  for (const { role, q } of databases) if (await readRebuildMarkerPresent(q)) present.push(role);
  report.add('afl_api rebuild marker absent (F-L4-1)', present.length === 0 ? 'PASS' : 'FAIL', present.length === 0
    ? [`no pending rebuild marker on: ${databases.map((d) => d.role).join(', ')}`]
    : present.map((role) => `${role} carries a pending db:test:rebuild marker (${AFL_API_REBUILD_MARKER_FORMAT}) — do not promote it`));
}

/**
 * Target census (§6.2 `--phase pre-cutover`): D5 census + D15 bijection + D7 identity, WITHOUT
 * the source's "zero human rows" expectation — the live target legitimately holds human
 * decisions. Returns the census shape recorded into the snapshot: COUNTS for the record only.
 * No gate reads it back: G3 re-reads the live target at `--phase restored`, and the DEV
 * regeneration classification is generated from that same live read (F-L4-6).
 */
export async function gateAflApiPreCutoverCensus(q: Query, report: Report): Promise<{
  importerRowsByMethod: Record<string, number>; humanRows: number; netLinkedLedgerEntries: number;
  /** AFLDB-ISSUE-238 S6: present ONLY when > 0 (a zero-corrected snapshot stays byte-identical). */
  netCorrectedLedgerEntries?: number;
}> {
  const view = await readAflApiImporterView(q);
  const ledgerRows = await readAflApiLedgerRows(q);
  const problems = checkAflApiIdentityInvariant({ rows: view.census, ledgerRows, identityByPlayerId: view.identityByPlayerId });
  const byMethod = new Map<string, number>();
  for (const row of view.importerRows) byMethod.set(row.matchMethod, (byMethod.get(row.matchMethod) ?? 0) + 1);
  const net = netLedgerRowsByExternalId(ledgerRows);
  const netLinkedCount = [...net.values()].filter((r) => r.action === 'linked').length;
  // AFLDB-ISSUE-238 §8.6 / S6: reported in the text and, ONLY when > 0, recorded in the snapshot
  // shape below; zero-corrected report text and snapshot stay byte-identical.
  const netCorrectedCount = [...net.values()].filter((r) => r.action === 'corrected').length;

  const importerRowsByMethod = Object.fromEntries(byMethod);
  const lines = [
    importerMethodLine(view),
    `human resolved rows: ${view.humanRowCount}; ledger rows: ${ledgerRows.length}; net-linked ledger entries: ${netLinkedCount}`
      + (netCorrectedCount > 0 ? `; net-corrected ledger entries: ${netCorrectedCount}` : ''),
    `importer state sha256: ${view.state.sha256}; ledger state sha256: ${aflApiLedgerStateSha256(ledgerRows)}`,
  ];
  if (problems.length === 0) {
    report.add('afl_api importer identity — pre-cutover target census', 'PASS', lines);
  } else {
    for (const p of problems) lines.push(JSON.stringify(p));
    report.add('afl_api importer identity — pre-cutover target census', 'FAIL', lines);
  }
  return {
    importerRowsByMethod, humanRows: view.humanRowCount, netLinkedLedgerEntries: netLinkedCount,
    ...(netCorrectedCount > 0 ? { netCorrectedLedgerEntries: netCorrectedCount } : {}),
  };
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-233 D-233-3 — completed-season afl_api ownership on the LIVE target
// ---------------------------------------------------------------------------

/**
 * A promotion replaces every canonical `matches` row of the live target with the rebuilt
 * candidate's. The rebuild recreates every completed season from the fitzRoy baseline as AFL
 * Tables rows (and refuses to run over a database holding completed-season `afl_api`
 * ownership), and the §3a preparation acquires only the in-progress season, so no candidate
 * can carry a completed-season `afl_api`-owned match today. A live target holding one would
 * therefore be silently re-owned by the swap. Until an ownership-replay design exists the
 * promotion refuses: preserve AFL API ownership or refuse.
 *
 * This gate reads the LIVE target, never the source or the candidate, so a source or
 * candidate with zero such rows cannot mask the target's. It runs unconditionally (no flag,
 * no evidence file) at every phase that reads the target: `dependencies` (manifest A, before
 * the freeze, and B), `pre-cutover` (frozen under PROD), `restored` (the `--old-database`
 * target), `candidate` (the live target, the last gate before the swap) and, under a freeze,
 * `production` (the kept database the swap renamed aside, so a write in the last-check-to-swap
 * gap still refuses acceptance and the §10 rollback returns the untouched database). There is
 * no override.
 */
export const AFL_API_OWNERSHIP_GATE = 'afl_api completed-season ownership on the live target (AFLDB-ISSUE-233 D-233-3)';

/** Every phase that reads the live target (or, at `production`, the kept one) runs the gate. */
export const AFL_API_OWNERSHIP_PHASES: readonly Phase[] = ['dependencies', 'pre-cutover', 'restored', 'candidate', 'production'];

const FITZROY_CONTRACT_PATH = join('tools', 'rebuild', 'fitzroy', 'fitzroy-contract.json');
const SEASONS_REFERENCE_PATH = join('data', 'reference', 'seasons.json');

/**
 * The completed seasons a promotion would replace: the same scope the rebuild judges, from the
 * same tracked documents (the fitzRoy contract's `full_history.season_range` minus every
 * in-progress season). An in-progress season is never blocked by this rule. Read before any
 * database is opened; a missing or malformed document refuses.
 */
export function promotionOwnershipCensusScope(
  readJson: (path: string) => Record<string, unknown> = (path) =>
    JSON.parse(readFileSync(join(PROJECT_ROOT, path), 'utf8')) as Record<string, unknown>,
): CensusScope {
  try {
    return rebuildCensusScope(readJson(FITZROY_CONTRACT_PATH), readJson(SEASONS_REFERENCE_PATH));
  } catch (error) {
    if (error instanceof AflApiOwnershipCensusError) {
      throw new PromotionRefused(`AFL API ownership census (AFLDB-ISSUE-233): ${error.message}`);
    }
    throw error;
  }
}

/** The shared schema probe and per-season counts, judged by the shared `judgeCensusRows()`. */
export async function readAflApiOwnershipCensus(q: Query, database: string, scope: CensusScope): Promise<CensusResult> {
  const probeRow = (await q(AFL_API_OWNERSHIP_SCHEMA_SQL))[0] ?? {};
  const probe = {
    currentDatabase: String(probeRow.current_database),
    matches: probeRow.matches === true,
    sources: probeRow.sources === true,
    sourceId: probeRow.source_id === true,
  };
  const readable = probe.matches && probe.sources && probe.sourceId;
  const rows = readable
    ? (await q(AFL_API_OWNERSHIP_COUNTS_SQL)).map((r) => ({ season: asInt(r.season), n: asInt(r.n) }))
    : [];
  return judgeCensusRows({ expectedDatabase: database, scope, probe, rows });
}

/**
 * FAIL when the live target holds any `afl_api`-owned canonical match in a completed season,
 * naming every such season with its exact count; FAIL when the census cannot be taken (wrong
 * database, no `matches` table, a damaged schema): absence is never evidence of no ownership on
 * a database a promotion is about to replace. PASS otherwise, reporting in-progress ownership.
 */
export async function gateAflApiOwnership(
  q: Query, role: string, database: string, scope: CensusScope, report: Report,
): Promise<CensusResult | undefined> {
  let result: CensusResult;
  try {
    result = await readAflApiOwnershipCensus(q, database, scope);
  } catch (error) {
    if (!(error instanceof AflApiOwnershipCensusError)) throw error;
    report.add(AFL_API_OWNERSHIP_GATE, 'FAIL', [`${role}: ${error.message}`, 'STOP: the census could not be taken; this promotion does not proceed.']);
    return undefined;
  }
  const lines = [
    `${role}: completed-season scope ${describeScope(result.scope)}`,
    `in scope      : ${result.inScope.length > 0 ? describeAffected(result.inScope) : 'none'}`,
    `outside scope : ${result.outsideScope.length > 0 ? describeAffected(result.outsideScope) : 'none'} (in progress or later; reported, never blocked here)`,
  ];
  if (!result.schemaPresent) {
    report.add(AFL_API_OWNERSHIP_GATE, 'FAIL', [...lines,
      `STOP ${role} has no public.matches. A promotion target is an existing AFLDB database: an absent table `
      + 'is not evidence that nothing is owned, so the census cannot pass.']);
    return result;
  }
  if (censusTotal(result) > 0) {
    report.add(AFL_API_OWNERSHIP_GATE, 'FAIL', [...lines, `STOP ${aflApiOwnershipRefusalMessage(result, 'promotion')}`]);
    return result;
  }
  report.add(AFL_API_OWNERSHIP_GATE, 'PASS', lines);
  return result;
}

/** AFLDB-ISSUE-238 S6: the NET-CORRECTED providers of a ledger, code-unit sorted by provider id. */
export function netCorrectedEntries(
  ledgerRows: readonly AflApiAdjudicationLedgerRow[],
): { externalId: string; adjudicationId: number }[] {
  return [...netLedgerRowsByExternalId(ledgerRows).values()]
    .filter((r) => r.action === 'corrected')
    .map((r) => ({ externalId: r.externalId, adjudicationId: r.id }))
    .sort((a, b) => (a.externalId < b.externalId ? -1 : a.externalId > b.externalId ? 1 : 0));
}

/**
 * AFLDB-ISSUE-238 S6-D2: refuse, before any other ISSUE-238 work of the phase and before
 * any file is written, a promotion that carries corrected identities without what it needs.
 *
 * - S6-D2: a non-empty corrected set REQUIRES `--freeze-record` under BOTH environments
 *   (`CORRECTED_PROMOTION_REQUIRES_FREEZE`): ISSUE-250's F0/candidate/post-swap digest covers every
 *   non-rebuilt table, `afl_api_identity_adjudications` included, and so binds the corrected set
 *   across the swap. An empty set changes nothing: DEV's freeze stays opt-in.
 * - The temporary S6-D3 PROD refusal that used to precede this was retired when the DEV rehearsal and
 *   Item 12 passed (AFLDB-ISSUE-238, 2026-10-01); every permanent check still applies to PROD.
 *
 * Throws `PromotionRefused` (nothing else has run or been written by then).
 */
export function assertCorrectedPromotionAllowed(input: {
  environment: Environment; phase: Phase; correctedCount: number; freezeRecordSupplied: boolean; role: string;
}): void {
  const { phase, correctedCount, freezeRecordSupplied, role } = input;
  if (correctedCount <= 0) return;
  const what = `${role} carries ${correctedCount} net-corrected afl_api identity ledger entr${correctedCount === 1 ? 'y' : 'ies'}`;
  if (!freezeRecordSupplied) {
    throw new PromotionRefused(
      `${CORRECTED_PROMOTION_REQUIRES_FREEZE}: --phase ${phase} refused: ${what}, so a valid `
      + '--freeze-record <file> (AFLDB-ISSUE-250) is required in every environment: its F0/candidate/post-swap '
      + 'digest of the kept database covers afl_api_identity_adjudications, which binds the corrected set '
      + 'across the swap (AFLDB-ISSUE-238 S6-D2).');
  }
}

/**
 * AFLDB-ISSUE-238 §5 (`--phase pre-cutover`): the per-provider verdicts of CORRECTION SATISFACTION
 * (Q2) over every net-CORRECTED provider of the live target, judged. A Q2 stop (missing/wrong
 * resolved P′ row, extended bijection failure, any SAT failure) FAILS; the recognised
 * `post_correction_edit` / `correction_target_absent` reports are shown and never fail.
 */
export function judgeCorrectedCensus(
  entries: readonly { providerId: string; adjudicationId: number; result: CorrectionSatisfactionResult }[],
): { verdict: 'PASS' | 'FAIL'; lines: string[] } {
  const failed = entries.filter((e) => !e.result.satisfied);
  const lines = [
    `net-corrected providers on the live target: ${entries.length}; correction satisfied: ${entries.length - failed.length}; not satisfied: ${failed.length}`,
  ];
  for (const e of entries) {
    for (const stop of e.result.stops) {
      lines.push(`${e.providerId} (ledger row ${e.adjudicationId}): STOP [${stop.step}] ${stop.code}${stop.detail ? `: ${stop.detail}` : ''}`);
    }
    if (!e.result.satisfied && e.result.stops.length === 0) {
      lines.push(`${e.providerId} (ledger row ${e.adjudicationId}): correction not satisfied (no stop detail)`);
    }
    for (const report of e.result.reports) {
      if (report.startsWith('post_correction_edit') || report.includes('correction_target_absent')) {
        lines.push(`${e.providerId}: recognised, not a failure — ${report}`);
      }
    }
  }
  return { verdict: failed.length === 0 ? 'PASS' : 'FAIL', lines };
}

/**
 * The pre-cutover corrected census: Q2 (`checkCorrectionSatisfaction`, currentBatchId null — a
 * re-run, no in-flight batch) for every net-CORRECTED provider, through the reader the correction
 * CLI itself uses. Read-only by construction: the reader has no write method and the caller hands
 * it a `read only` transaction.
 */
export async function gateAflApiCorrectedCensus(
  reader: CorrectionSatisfactionReader,
  corrected: readonly { externalId: string; adjudicationId: number }[],
  report: Report,
): Promise<void> {
  const entries: { providerId: string; adjudicationId: number; result: CorrectionSatisfactionResult }[] = [];
  for (const c of corrected) {
    const result = await checkCorrectionSatisfaction(reader, {
      providerId: c.externalId, adjudicationId: c.adjudicationId, currentBatchId: null,
    });
    entries.push({ providerId: c.externalId, adjudicationId: c.adjudicationId, result });
  }
  const judged = judgeCorrectedCensus(entries);
  report.add('afl_api corrected identities — pre-cutover satisfaction census (Q2)', judged.verdict, judged.lines);
}

function refusedFile<T>(read: () => T): T {
  try {
    return read();
  } catch (error) {
    if (error instanceof AflApiPromotionFileRefused) throw new PromotionRefused(error.message);
    throw error;
  }
}

/**
 * §6.3 point 3's classification file (v2, F-L4-5): strict parse, exact field set, eligible
 * class only, payload hash over EVERY field. Binding to the compared states is checked by the
 * caller, which knows them.
 */
function readAflApiDevRegenerationClassification(path: string): AflApiDevRegenerationClassification {
  assertLinuxHostPath(path, '--afl-api-dev-regeneration');
  return refusedFile(() => parseAflApiDevRegenerationClassification(readFileSync(path, 'utf8'), path));
}

/** The bound E_promotion file (F-L4-4), read back at `--phase candidate`. */
function readAflApiSupersedeFile(path: string): AflApiSupersedeFile {
  assertLinuxHostPath(path, '--afl-api-supersede-in');
  return refusedFile(() => parseAflApiSupersedeFile(readFileSync(path, 'utf8'), path));
}

/**
 * AFLDB-ISSUE-237 F-L4-2 — the database ROLES the promotion's `afl_api` gates read, explicit so
 * a refactor cannot quietly read both sides from one database again:
 *
 * - `candidate` — the restored rebuilt candidate. It owns IMPORTER state: G2's importer rows,
 *   G3's candidate rows, and the reverse remap of every ledger identity all come from here.
 * - `target` — the live database being replaced (`--old-database`). It owns the durable HUMAN
 *   ledger: G2's ledger rows come from here (the candidate's ledger at `--phase restored` is the
 *   source's, which G1 proved empty), and so do G3's target rows.
 */
export type AflApiPromotionSides = { candidate: Query; target: Query };

/**
 * The roles one G2 evaluation reads. `humanLedger` is the TARGET at `--phase restored`; it is
 * the candidate only at `--phase candidate`, and only after the candidate's reinstated ledger
 * has been proven equal to the bound target ledger. `manualTokenSides` is every database that
 * could have minted a ledger identity as a `manual_admin_edit` token.
 */
export type AflApiG2Sides = { candidate: Query; humanLedger: Query; manualTokenSides: readonly Query[] };

export type AflApiG2Evaluation = {
  grades: readonly AflApiG2Grade[];
  ePromotion: ReadonlySet<string>;
  failed: boolean;
  candidate: AflApiImporterView;
  ledgerRows: readonly AflApiAdjudicationLedgerRow[];
  ledgerState: { rowCount: number; sha256: string };
};

/**
 * G2 (§6.2): one entry per NET ledger entry (latest row per provider, `netLedgerRowsByExternalId`),
 * graded by `classifyAflApiG2`. Identity is the stored stable identity (AFL Tables path or manual
 * token) remapped against the candidate — never a name, never a player id from the other side.
 */
export async function evaluateAflApiG2(
  sides: AflApiG2Sides, candidateView?: AflApiImporterView,
  /**
   * AFLDB-ISSUE-238 §9.1: the providers CPC classified into candidate class 1-3 (`--phase restored`)
   * or that the bound artefact names as `C_promotion` (`--phase candidate`). Their net-`corrected`
   * ledger entries grade `CORRECTED_CPC_REPLAY` (non-refusing, never AGREE); any other net-corrected
   * entry refuses. Empty (the default, and every zero-corrected run) is the pre-CPC behaviour.
   */
  cpcCorrected: ReadonlySet<string> = new Set<string>(),
): Promise<AflApiG2Evaluation> {
  const candidate = candidateView ?? await readAflApiImporterView(sides.candidate);
  const ledgerRows = await readAflApiLedgerRows(sides.humanLedger);
  const net = netLedgerRowsByExternalId(ledgerRows);
  const identities = [...new Set([...net.values()].map((row) => row.playerIdentity))];
  const manualIdentities = new Set<string>();
  for (const q of sides.manualTokenSides) for (const identity of await readAflApiManualIdentities(q, identities)) manualIdentities.add(identity);
  const remapByIdentity = await readAflApiReverseIdentities(sides.candidate, identities);

  const grades = classifyAflApiG2(aflApiG2Entries({ candidate, net, manualIdentities, remapByIdentity }), { cpcCorrected });
  const g2Failed = grades.some((g) => AFL_API_G2_REFUSING_OUTCOMES.has(g.outcome));
  return {
    grades, ePromotion: aflApiG2AgreeSet(grades), failed: g2Failed, candidate, ledgerRows,
    ledgerState: { rowCount: ledgerRows.length, sha256: aflApiLedgerStateSha256(ledgerRows) },
  };
}

/** G2's per-entry input, built from the candidate's importer view and the net human ledger. Pure. */
export function aflApiG2Entries(input: {
  candidate: Pick<AflApiImporterView, 'importerRows' | 'identityByExternalId'>;
  net: ReadonlyMap<string, AflApiAdjudicationLedgerRow>;
  manualIdentities: ReadonlySet<string>;
  remapByIdentity: ReadonlyMap<string, AflApiPlayerRemapResult>;
}): AflApiG2EntryInput[] {
  const candidateByExternalId = new Map(input.candidate.importerRows.map((r) => [r.externalId, r]));
  const externalIdByIdentity = new Map<string, string>();
  for (const [externalId, identity] of input.candidate.identityByExternalId) {
    if (!externalIdByIdentity.has(identity)) externalIdByIdentity.set(identity, externalId);
  }
  // The post-swap D15 planner refuses by PLAYER (`candidatePlayerAflApiRow.get(remap.newPlayerId)`),
  // not by identity string. The two differ when the ledger stored one path of a continuity pair
  // (ISSUE-235's link reads the first path in collation order) and the forward classifier gives the
  // candidate's row the other: no string collision, same player. Both are checked, so G2 refuses
  // every case D15 would refuse after the swap.
  const externalIdByPlayerId = new Map<number, string>();
  for (const r of input.candidate.importerRows) {
    if (r.playerId !== null && !externalIdByPlayerId.has(r.playerId)) externalIdByPlayerId.set(r.playerId, r.externalId);
  }
  return [...input.net.entries()].map(([externalId, entry]) => {
    const candidateRow = candidateByExternalId.get(externalId) ?? null;
    const remap = input.remapByIdentity.get(entry.playerIdentity);
    const collidingElsewhere = [
      externalIdByIdentity.get(entry.playerIdentity),
      remap?.ok ? externalIdByPlayerId.get(remap.newPlayerId) : undefined,
    ].find((id) => id !== undefined && id !== externalId);
    return {
      externalId, ledgerNetAction: entry.action, identityIsManualToken: input.manualIdentities.has(entry.playerIdentity),
      candidateRow: candidateRow === null ? null : {
        status: candidateRow.status, matchMethod: candidateRow.matchMethod, candidateCount: candidateRow.candidateCount,
        externalUrl: candidateRow.externalUrl, playerId: candidateRow.playerId,
        playerIdentity: input.candidate.identityByExternalId.get(externalId) ?? '',
      },
      remappedCandidatePlayerId: remap?.ok ? remap.newPlayerId : null,
      collidingProviderId: collidingElsewhere && collidingElsewhere !== externalId ? collidingElsewhere : null,
      continuityContradiction: remap?.ok === false && remap.reason === 'continuity_contradiction' ? remap : null,
      remapFailure: remap === undefined ? 'unresolvable'
        : remap.ok === false && remap.reason !== 'continuity_contradiction' ? remap.reason : null,
    };
  });
}

function g2Lines(evaluation: AflApiG2Evaluation): string[] {
  return [
    `E_promotion (AGREE) = {${[...evaluation.ePromotion].sort().join(', ') || 'empty'}}`,
    ...evaluation.grades.map((g) => `${g.externalId}: ${g.outcome}${'collidingProviderId' in g ? ` (vs ${g.collidingProviderId})` : ''}${'reason' in g ? ` (${g.reason})` : ''}`),
  ];
}

export const AFL_API_G3_GATE = 'afl_api importer identity — G3 cross-lineage comparison';

export type AflApiOverlapResult = {
  ePromotion: ReadonlySet<string>;
  candidate: AflApiImporterView;
  target: AflApiImporterView;
  ledgerState: { rowCount: number; sha256: string };
  /** The target's durable human ledger as G2 read it (AFLDB-ISSUE-238: the pending-D15 set is derived from it). */
  ledgerRows: readonly AflApiAdjudicationLedgerRow[];
  targetRows: readonly AflApiG3Row[];
  candidateRows: readonly AflApiG3Row[];
  g3Grades: readonly AflApiG3Grade[];
};

/**
 * `--phase restored`, candidate + target, both read-only, BEFORE the plan reinstates anything:
 *
 * 1. the candidate carries no source-lineage human authority (zero ledger rows, zero `resolved`
 *    rows) — the source G1 already proved this of `afldb_test`; this proves the restore;
 * 2. G2 (F-L4-2): the CANDIDATE's importer rows vs the TARGET's effective human ledger, each
 *    ledger identity remapped against the candidate. `E_promotion` is exactly the AGREE set;
 *    every other refusing grade STOPs here, before the swap;
 * 3. G3: the TARGET's importer rows vs the CANDIDATE's, optionally with a bound DEV
 *    regeneration classification.
 *
 * Writes nothing: `main()` writes the bound `E_promotion` file only after EVERY gate of the run
 * has passed (F-L4-4).
 */
export async function gateAflApiOverlap(
  sides: AflApiPromotionSides, names: { candidateDatabase: string; targetDatabase: string },
  environment: Environment, devRegenerationPath: string | undefined, report: Report,
  /** AFLDB-ISSUE-238 §9.1: CPC's PASS set (class 1-3) for the target's net-corrected providers; empty when none. */
  cpcCorrected: ReadonlySet<string> = new Set<string>(),
): Promise<AflApiOverlapResult> {
  const candidate = await readAflApiImporterView(sides.candidate);
  const candidateLedgerRowCount = await readAflApiLedgerRowCount(sides.candidate);
  const sourceLineageFailed = candidateLedgerRowCount > 0 || candidate.humanRowCount > 0;
  report.add('afl_api candidate carries no source-lineage human authority', sourceLineageFailed ? 'FAIL' : 'PASS', [
    `candidate ledger rows: ${candidateLedgerRowCount}; candidate resolved rows: ${candidate.humanRowCount} (both must be 0 before reinstatement)`,
  ]);

  const g2 = await evaluateAflApiG2({
    candidate: sides.candidate, humanLedger: sides.target, manualTokenSides: [sides.target, sides.candidate],
  }, candidate, cpcCorrected);
  report.add('afl_api importer identity — G2 human-vs-importer overlap', g2.failed ? 'FAIL' : 'PASS', [
    `human ledger: TARGET ${names.targetDatabase}, ${g2.ledgerState.rowCount} row(s), sha256 ${g2.ledgerState.sha256}`,
    `importer rows and identity remap: CANDIDATE ${names.candidateDatabase}, ${candidate.state.rowCount} row(s), sha256 ${candidate.state.sha256}`,
    ...g2Lines(g2),
  ]);

  const target = await readAflApiImporterView(sides.target);
  const targetRows = aflApiViewToG3(target);
  const candidateRows = aflApiViewToG3(candidate);

  let devRegenerationEntries: readonly AflApiDevRegenerationClassificationEntry[] | undefined;
  if (environment === 'dev' && devRegenerationPath) {
    const classification = readAflApiDevRegenerationClassification(devRegenerationPath);
    const problems = [
      ...aflApiDevRegenerationBindingProblems(classification, {
        targetDatabase: names.targetDatabase, candidateDatabase: names.candidateDatabase,
        targetImporterSha256: target.state.sha256, candidateImporterSha256: candidate.state.sha256,
      }),
      ...validateAflApiDevRegenerationClassification({ entries: classification.entries, targetRows, candidateRows }),
    ];
    if (problems.length > 0) {
      report.add('afl_api importer identity — DEV regeneration classification', 'FAIL', problems.map((p) => JSON.stringify(p)));
    } else {
      report.add('afl_api importer identity — DEV regeneration classification', 'INFO',
        [`${classification.entries.length} entries, bound to target ${classification.database} and candidate ${classification.candidateDatabase}: ${classification.reason}`]);
    }
    devRegenerationEntries = classification.entries;
  }

  const g3Grades = classifyAflApiG3({
    environment: environment === 'dev' ? 'dev' : 'production', targetRows, candidateRows, devRegenerationEntries,
  });
  // `aflApiViewToG3` leaves out an importer row whose player has no single forward identity. The
  // target is re-read live here, after `--phase pre-cutover`'s invariant, so such a row is not
  // assumed away: G3 cannot grade it, and an ungraded row is a refusal, never a silent pass.
  const ungraded = [
    ...target.importerRows.filter((r) => !target.identityByExternalId.has(r.externalId)).map((r) => `target ${r.externalId}`),
    ...candidate.importerRows.filter((r) => !candidate.identityByExternalId.has(r.externalId)).map((r) => `candidate ${r.externalId}`),
  ];
  const g3Failed = g3Grades.some((g) => g.outcome === 'FAIL') || ungraded.length > 0;
  report.add(AFL_API_G3_GATE, g3Failed ? 'FAIL' : 'PASS', [
    `${targetRows.length} target row(s) (sha256 ${target.state.sha256}), ${candidateRows.length} candidate row(s)`,
    ...g3Grades.map((g) => `${g.externalId}: ${g.outcome}${'reason' in g ? ` (${g.reason})` : ''}`),
    ...ungraded.map((u) => `STOP ${u}: importer row whose player has no single forward stable identity; G3 cannot grade it`),
  ]);

  return { ePromotion: g2.ePromotion, candidate, target, ledgerState: g2.ledgerState, ledgerRows: g2.ledgerRows, targetRows, candidateRows, g3Grades };
}

/**
 * The `E_promotion` handoff (F-L4-4): the bound file's content for this restored run. Pure, so
 * the binding is testable without a database.
 */
export function aflApiSupersedeFileFor(
  overlap: AflApiOverlapResult, names: { environment: Environment; candidateDatabase: string; targetDatabase: string },
  /**
   * AFLDB-ISSUE-238 v3 inputs. Both default to the ZERO-corrected shape (no `C_promotion`; an
   * empty corrected-subset digest), so an existing caller is unchanged. A later slice passes the
   * target ledger's `aflApiCorrectedLedgerStateSha256` and the CPC-derived `correctedReplays`.
   */
  v3: {
    targetCorrectedLedger?: { rowCount: number; sha256: string };
    correctedReplays?: readonly AflApiCorrectedReplayEntry[];
  } = {},
): AflApiSupersedeFile {
  const correctedReplays = v3.correctedReplays ?? [];
  const targetCorrectedLedger = v3.targetCorrectedLedger ?? aflApiCorrectedLedgerStateSha256([]);
  // Predictions are over the candidate's PRE-replay state. A candidate holding a human row
  // cannot be digested here (its identity is not in the view); the source-lineage gate already
  // refuses it, so no file is ever written for such a candidate.
  if (overlap.candidate.humanRowCount > 0) {
    throw new Error('aflApiSupersedeFileFor: the candidate holds resolved afl_api rows; the post-replay identity state cannot be predicted.');
  }
  const preReplayRows = overlap.candidate.importerRows.map((r) => ({
    externalId: r.externalId, status: r.status, matchMethod: r.matchMethod,
    playerIdentity: overlap.candidate.identityByExternalId.get(r.externalId) ?? null,
  }));
  // Identity-state consistency (AFLDB-ISSUE-238 §9.1/§7.5): the predicted identity digest is compared
  // later against REPLAY's `readAflApiPostReplayState` and D15's `readAflApiSupersedeBindingState`,
  // both over EVERY `afl_api` census row through `aflApiIdentityStateRowsFromCensus`. So the
  // pre-replay identity rows are built by that same function over the candidate's whole census,
  // never from the importer subset. The candidate holds no `resolved` row here (the source-lineage
  // gate of `gateAflApiOverlap` FAILS on one, and the guard above throws), so on an anomaly-free
  // candidate (`--phase source`'s G1 and `--phase candidate`'s G1 refuse any anomaly) the census IS
  // the importer rows and the rows equal the previous importer-derived construction exactly.
  const preReplayIdentityRows = aflApiIdentityStateRowsFromCensus(overlap.candidate.census, overlap.candidate.identityByPlayerId);
  // AFLDB-ISSUE-238 (v4): every net-linked non-corrected provider stays without a resolved row until D15 runs after the swap.
  // Derived from the graded state (G2 passed before any file is written); the pre-swap stages are bound to exactly this set.
  const pendingD15Providers = deriveAflApiPendingD15({
    ledgerRows: overlap.ledgerRows, ePromotion: overlap.ePromotion,
    cPromotion: new Set(correctedReplays.map((r) => r.externalId)),
    candidateExternalIds: new Set(overlap.candidate.importerRows.map((r) => r.externalId)),
  });
  const postImporter = predictAflApiPostReplayImporterState(preReplayRows, correctedReplays);
  const postIdentity = predictAflApiPostReplayIdentityState(preReplayIdentityRows, correctedReplays);
  return buildAflApiSupersedeFile({
    environment: names.environment, candidateDatabase: names.candidateDatabase, targetDatabase: names.targetDatabase,
    candidateImporterRowCount: overlap.candidate.state.rowCount, candidateImporterSha256: overlap.candidate.state.sha256,
    targetLedgerRowCount: overlap.ledgerState.rowCount, targetLedgerSha256: overlap.ledgerState.sha256,
    expectedSupersedes: overlap.ePromotion,
    targetCorrectedLedgerRowCount: targetCorrectedLedger.rowCount,
    targetCorrectedLedgerSha256: targetCorrectedLedger.sha256,
    correctedReplays,
    predictedPostReplayImporterRowCount: postImporter.rowCount, predictedPostReplayImporterSha256: postImporter.sha256,
    predictedPostReplayIdentitySha256: postIdentity.sha256,
    pendingD15Providers,
  });
}

/**
 * F-L4-5's generator decision, pure: a classification is proposed only when the ONLY failed
 * gate of the restored run is G3, and every G3 failure is a hard loss of an
 * `afl_api_stat_vector_season` row that the §6.3 validator accepts. Anything else returns the
 * reasons no file may be written.
 */
export function aflApiDevRegenerationProposal(input: {
  failedGates: readonly string[];
  overlap: AflApiOverlapResult;
  names: { candidateDatabase: string; targetDatabase: string };
  season: number; reason: string; reacquisitionPlan: string;
}): { classification: AflApiDevRegenerationClassification } | { refusals: readonly string[] } {
  const refusals: string[] = input.failedGates.filter((gate) => gate !== AFL_API_G3_GATE)
    .map((gate) => `gate '${gate}' failed; only a G3-only failure may be classified`);
  // A G3 FAIL from an ungraded row (no single forward identity) is not a hard loss and never classifiable.
  for (const [side, view] of [['target', input.overlap.target], ['candidate', input.overlap.candidate]] as const) {
    for (const r of view.importerRows) {
      if (!view.identityByExternalId.has(r.externalId)) refusals.push(`${side} ${r.externalId}: no single forward stable identity; G3 cannot grade it`);
    }
  }
  const { entries, refusals: g3Refusals } = aflApiDevRegenerationEntriesFromG3({
    g3Grades: input.overlap.g3Grades, targetRows: input.overlap.targetRows,
  });
  refusals.push(...g3Refusals.map((r) => `${r.externalId}: ${r.reason}`));
  if (entries.length === 0) refusals.push('G3 reports no afl_api_stat_vector_season hard loss: there is nothing to classify');
  refusals.push(...validateAflApiDevRegenerationClassification({
    entries, targetRows: input.overlap.targetRows, candidateRows: input.overlap.candidateRows,
  }).map((p) => JSON.stringify(p)));
  if (refusals.length > 0) return { refusals };
  return {
    classification: buildAflApiDevRegenerationClassification({
      database: input.names.targetDatabase, candidateDatabase: input.names.candidateDatabase,
      season: input.season, reason: input.reason, reacquisitionPlan: input.reacquisitionPlan,
      targetImporterSha256: input.overlap.target.state.sha256,
      candidateImporterSha256: input.overlap.candidate.state.sha256,
      entries,
    }),
  };
}

/**
 * AFLDB-ISSUE-238 (v4), pure: the bound pending-D15 set must equal, exactly, what the reinstated candidate derives it to
 * be (every net-linked non-corrected provider; `supersede` = E_promotion, `insert` = no candidate row). Anything else, or a
 * derivation that refuses, is a problem. `[]` = reproduced.
 */
export function pendingD15ReproductionProblems(
  bound: readonly AflApiPendingD15Entry[],
  actual: { ledgerRows: readonly AflApiAdjudicationLedgerRow[]; ePromotion: ReadonlySet<string>; cPromotion: ReadonlySet<string>; candidateExternalIds: ReadonlySet<string> },
): { kind: 'pending_d15_not_reproduced'; missing: string[]; extra: string[]; reason?: string }[] {
  let derived: AflApiPendingD15Entry[];
  try {
    derived = deriveAflApiPendingD15(actual);
  } catch (error) {
    return [{ kind: 'pending_d15_not_reproduced', missing: [], extra: [], reason: (error as Error).message }];
  }
  const key = (e: AflApiPendingD15Entry) => JSON.stringify([e.externalId, e.adjudicationId, e.playerIdentity, e.d15Action]);
  const boundKeys = new Set(bound.map(key));
  const derivedKeys = new Set(derived.map(key));
  const missing = derived.filter((e) => !boundKeys.has(key(e))).map((e) => e.externalId).sort();
  const extra = bound.filter((e) => !derivedKeys.has(key(e))).map((e) => e.externalId).sort();
  return missing.length > 0 || extra.length > 0 ? [{ kind: 'pending_d15_not_reproduced', missing, extra }] : [];
}

/**
 * G1 at `--phase candidate` (F-L4-3), AFTER the promotion plan has reinstated the target's
 * state. The candidate now legitimately holds the TARGET's durable human ledger, so the rule is
 * no longer "no ledger" but "exactly the ledger G2 graded":
 *
 * - the importer census holds no anomaly, every importer row resolves to exactly one identity,
 *   one row per player, and no rebuild marker is present;
 * - zero `resolved` rows (D15 has not run yet) -- or, AFTER the AFLDB-ISSUE-238 §7.4e REPLAY, exactly
 *   the `resolved` rows of `C_promotion` (the artefact's `correctedReplays`), no more, no fewer;
 * - the reinstated ledger's row count and stable-field digest equal the bound file's
 *   `targetLedger*` (nothing dropped, added or altered by the reinstatement);
 * - the candidate importer state equals the bound file's PREDICTED post-replay importer state
 *   (`predictedPostReplayImporter*`, which equals `candidateImporter*` when `C_promotion` is empty),
 *   and the file names this candidate, this environment and this environment's live target;
 * - G2 re-evaluated on the candidate over the reinstated ledger refuses nothing and reproduces
 *   exactly the bound `E_promotion` (a net-corrected entry of `C_promotion` grades `CORRECTED_CPC_REPLAY`);
 * - CRV (§7.5), only when `C_promotion` (or a net-corrected ledger entry) exists: the net-corrected,
 *   `resolved` and `C_promotion` provider sets are one set, and the whole identity-state digest
 *   equals `predictedPostReplayIdentitySha256`. The per-provider checks (identity row, replay batch,
 *   Q2) are `gateAflApiCorrectedReplayVerification`, on a read-only transaction.
 */
export async function gateAflApiCandidateAfterReinstate(
  q: Query, bound: AflApiSupersedeFile,
  names: { environment: Environment; candidateDatabase: string; targetDatabase: string }, report: Report,
): Promise<void> {
  const cPromotion = new Set(bound.correctedReplays.map((r) => r.externalId));
  const g2 = await evaluateAflApiG2({ candidate: q, humanLedger: q, manualTokenSides: [q] }, undefined, cPromotion);
  const rebuildMarkerPresent = await readRebuildMarkerPresent(q);
  // The importer state is judged against the PREDICTED post-replay state. With C_promotion empty the
  // prediction equals the pre-replay state (`aflApiSupersedeFileFor`), so this is the old comparison.
  const postReplayBinding: AflApiSupersedeFile = {
    ...bound,
    candidateImporterRowCount: bound.predictedPostReplayImporterRowCount,
    candidateImporterSha256: bound.predictedPostReplayImporterSha256,
  };
  const problems: unknown[] = [
    ...classifyAflApiG1({
      rows: g2.candidate.census, ledgerRowCount: g2.ledgerState.rowCount,
      identityByPlayerId: g2.candidate.identityByPlayerId, rebuildMarkerPresent,
      boundLedger: { boundRowCount: bound.targetLedgerRowCount, boundSha256: bound.targetLedgerSha256, actualSha256: g2.ledgerState.sha256 },
      expectedResolvedExternalIds: cPromotion,
    }),
    ...aflApiSupersedeBindingProblems(postReplayBinding, {
      environment: names.environment, targetDatabase: names.targetDatabase, candidateDatabase: names.candidateDatabase,
      importer: g2.candidate.state, ledger: g2.ledgerState,
    }).filter((p) => p.kind !== 'ledger_state_mismatch'), // reported once, as G1's ledger_not_bound_target_state
  ];
  const netCorrected = new Set(netCorrectedEntries(g2.ledgerRows).map((e) => e.externalId));
  if (cPromotion.size > 0 || netCorrected.size > 0) {
    // CRV exact-set equality: net-corrected == resolved == C_promotion. Zero-corrected runs skip it
    // (their `resolved` rows are already G1's `resolved_row_present`), so their output is unchanged.
    problems.push(...crvExactSetProblems({
      netCorrected, resolved: new Set(censusAflApiRows(g2.candidate.census).humanRows.map((r) => r.externalId)),
      cPromotion,
    }));
  }
  if (cPromotion.size > 0) {
    // The whole identity state (importer AND resolved rows), in the row rule REPLAY and D15 share. One
    // more read on this same connection: the resolved rows' players are not in the importer view.
    const playerIds = [...new Set(g2.candidate.census.filter((r) => r.playerId !== null).map((r) => r.playerId as number))];
    const identities = await readAflApiForwardIdentities(q, playerIds);
    const actual = aflApiIdentityStateSha256(aflApiIdentityStateRowsFromCensus(g2.candidate.census, identities));
    if (actual !== bound.predictedPostReplayIdentitySha256) {
      problems.push({
        kind: 'post_replay_identity_state_mismatch',
        boundSha256: bound.predictedPostReplayIdentitySha256, actualSha256: actual,
      });
    }
  }
  if (g2.failed) problems.push({ kind: 'g2_refuses_after_reinstatement' });
  problems.push(...pendingD15ReproductionProblems(bound.pendingD15Providers, {
    ledgerRows: g2.ledgerRows, ePromotion: g2.ePromotion, cPromotion,
    candidateExternalIds: new Set(g2.candidate.importerRows.map((r) => r.externalId)),
  }));
  const expected = new Set(bound.expectedSupersedes);
  const mismatch = aflApiSupersedeMismatch({ expected, actual: [...g2.ePromotion].map((externalId) => ({ externalId })) });
  if (mismatch.missing.length > 0 || mismatch.extra.length > 0) {
    problems.push({ kind: 'e_promotion_not_reproduced', missing: mismatch.missing, extra: mismatch.extra });
  }
  const lines = [
    importerMethodLine(g2.candidate),
    `reinstated human ledger: ${g2.ledgerState.rowCount} row(s), sha256 ${g2.ledgerState.sha256} (bound: ${bound.targetLedgerRowCount}, ${bound.targetLedgerSha256})`,
    ...(cPromotion.size > 0
      ? [`C_promotion (replayed, must be the resolved set) = {${[...cPromotion].sort().join(', ')}}; predicted post-replay importer sha256 ${bound.predictedPostReplayImporterSha256}`]
      : []),
    `pending D15 (net-linked, materialised only after the swap) = {${bound.pendingD15Providers.map((e) => `${e.externalId}:${e.d15Action}`).join(', ') || 'empty'}}`,
    ...g2Lines(g2),
  ];
  const gate = 'afl_api importer identity — candidate census after target-ledger reinstatement (G1)';
  if (problems.length === 0) { report.add(gate, 'PASS', lines); return; }
  for (const p of problems) lines.push(JSON.stringify(p));
  report.add(gate, 'FAIL', lines);
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-238 — CPC (`--phase restored`, §9.1) and CRV (`--phase candidate`, §7.5)
// ---------------------------------------------------------------------------

/** Provider id -> stable identity of every NET linked/corrected provider: CPC's S6-D4 class-5 input. */
export function targetHumanProvidersOf(ledgerRows: readonly AflApiAdjudicationLedgerRow[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const [externalId, row] of netLedgerRowsByExternalId(ledgerRows)) {
    if (aflApiNetIsHumanLive(row.action)) out.set(externalId, row.playerIdentity);
  }
  return out;
}

/**
 * The full correction authority of every NET-corrected provider (what CPC classifies), code-unit
 * sorted by provider id. `netLedgerRowsByExternalId` validates the ledger first, so on a
 * `corrected` row `evidenceSha256` and `previousPlayerIdentity` are well-formed strings.
 */
export function netCorrectedCorrectionEntries(ledgerRows: readonly AflApiAdjudicationLedgerRow[]): CorrectedProviderEntry[] {
  return [...netLedgerRowsByExternalId(ledgerRows).values()]
    .filter((r) => r.action === 'corrected')
    .map((r) => ({
      externalId: r.externalId, adjudicationId: r.id, evidenceSha256: r.evidenceSha256 as string,
      previousPlayerIdentity: r.previousPlayerIdentity as string, playerIdentity: r.playerIdentity,
    }))
    .sort((a, b) => (a.externalId < b.externalId ? -1 : a.externalId > b.externalId ? 1 : 0));
}

/**
 * CPC (§9.1) for every net-corrected provider, PREDICT authority and NO row locks, on the `tx` the
 * caller opened `read only` on the CANDIDATE. Writes nothing; nothing is replayed here.
 */
export async function predictCorrectedProviders(
  tx: TransactionSql, entries: readonly CorrectedProviderEntry[], targetHumanProviders: ReadonlyMap<string, string>,
): Promise<CpcResult[]> {
  const results: CpcResult[] = [];
  const sorted = [...entries].sort((a, b) => (a.externalId < b.externalId ? -1 : a.externalId > b.externalId ? 1 : 0));
  for (const entry of sorted) {
    const classified = await classifyCorrectedProviderInDatabase(tx, {
      entry, authorityMode: 'PREDICT', lockRows: false, targetHumanProviders,
    });
    results.push(classified.result);
  }
  return results;
}

/**
 * `--phase restored`: open ONE postgres.js `read only` transaction on the candidate and run CPC in
 * it. A classifier that throws (an internal contradiction) is reported as a named refusal from HERE,
 * outside the transaction callback, so nothing is ever caught inside the transaction.
 */
export async function runAflApiCorrectedPredict(
  dsn: string, name: string, entries: readonly CorrectedProviderEntry[], targetHumanProviders: ReadonlyMap<string, string>,
): Promise<CpcResult[]> {
  try {
    return await withReadOnlyTransaction(dsn, name, (tx) => predictCorrectedProviders(tx, entries, targetHumanProviders));
  } catch (error) {
    if (error instanceof PromotionRefused) throw error;
    throw new PromotionRefused(
      `CPC (AFLDB-ISSUE-238 §9.1) could not classify the target's net-corrected providers on the candidate: `
      + `${error instanceof Error ? error.message : String(error)}`);
  }
}

/** The providers CPC classified into candidate class 1-3: G2's `cpcCorrected` set. */
export function cpcPassSet(results: readonly CpcResult[]): ReadonlySet<string> {
  return new Set(results.filter((r) => r.outcome === 'PASS').map((r) => r.externalId));
}

/**
 * `C_promotion`'s `correctedReplays` (pure): one entry per net-corrected provider, from its ledger
 * authority and its CPC PASS result. Refuses (problems, no entries) on a missing/foreign/duplicate
 * result, any CPC FAIL, or `C_promotion ∩ E_promotion ≠ ∅` (`deriveCorrectedPromotionSet`).
 */
export function assembleCorrectedPromotion(
  entries: readonly CorrectedProviderEntry[], results: readonly CpcResult[], ePromotion: ReadonlySet<string>,
): { ok: true; replays: AflApiCorrectedReplayEntry[] } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  const byId = new Map(results.map((r) => [r.externalId, r]));
  const entryIds = new Set(entries.map((e) => e.externalId));
  for (const entry of entries) {
    const result = byId.get(entry.externalId);
    if (result === undefined) problems.push(`${entry.externalId}: no CPC result for a net-corrected provider`);
    else if (result.adjudicationId !== entry.adjudicationId) {
      problems.push(`${entry.externalId}: CPC result names ledger row ${result.adjudicationId}, the net-corrected row is ${entry.adjudicationId}`);
    }
  }
  for (const result of results) {
    if (!entryIds.has(result.externalId)) problems.push(`${result.externalId}: CPC result for a provider that is not net-corrected`);
  }
  const derived = deriveCorrectedPromotionSet(results, ePromotion);
  if (!derived.ok) problems.push(...derived.problems);
  if (problems.length > 0) return { ok: false, problems };
  const replays: AflApiCorrectedReplayEntry[] = [];
  for (const entry of entries) {
    const result = byId.get(entry.externalId)!;
    if (result.outcome !== 'PASS') return { ok: false, problems: [`${entry.externalId}: CPC result is not a PASS`] };
    replays.push({
      externalId: entry.externalId, adjudicationId: entry.adjudicationId, adjudicationEvidenceSha256: entry.evidenceSha256,
      previousPlayerIdentity: entry.previousPlayerIdentity, playerIdentity: entry.playerIdentity,
      candidateClass: result.candidateClass, predictedIdentityAction: result.predictedIdentityAction,
      plannerVersion: result.plannerVersion, predictedClosureFingerprint: result.predictedClosureFingerprint,
      predictedMutations: {
        moved: { ...result.predictedMutations.moved }, deleted: { ...result.predictedMutations.deleted },
      },
    });
  }
  return { ok: true, replays: replays.sort((a, b) => (a.externalId < b.externalId ? -1 : a.externalId > b.externalId ? 1 : 0)) };
}

/** What `--phase restored` hands the v3 artefact when the target carries corrected providers. */
export type AflApiCorrectedInputs = {
  targetCorrectedLedger: { rowCount: number; sha256: string };
  correctedReplays: readonly AflApiCorrectedReplayEntry[];
};

/**
 * The `--phase restored` CPC gate (§9.1): run AFTER G2 (it needs `E_promotion` for the disjointness
 * rule). Any CPC FAIL or an overlap is a FAIL naming every problem, so no artefact is written. The
 * ledger CPC classified from is the ledger G2 graded (`graded`), or the gate FAILS.
 */
export function gateAflApiCorrectedPredict(
  input: {
    entries: readonly CorrectedProviderEntry[]; results: readonly CpcResult[]; ePromotion: ReadonlySet<string>;
    targetLedgerRows: readonly AflApiAdjudicationLedgerRow[]; graded: { rowCount: number; sha256: string };
  },
  report: Report,
): AflApiCorrectedInputs | undefined {
  const gate = 'afl_api corrected identities — CPC pre-classification (§9.1)';
  const assembled = assembleCorrectedPromotion(input.entries, input.results, input.ePromotion);
  const lines: string[] = [];
  for (const r of input.results) {
    if (r.outcome !== 'PASS') continue;
    const m = r.predictedMutations;
    lines.push(`${r.externalId}: PASS class ${r.candidateClass} (${r.predictedIdentityAction}); plannerVersion ${r.plannerVersion}; `
      + `closure ${r.predictedClosureFingerprint}; moved ${m.moved.player_match_stats}/${m.moved.brownlow_round_votes} `
      + `(player_match_stats/brownlow_round_votes), deleted ${m.deleted.player_match_stats}/${m.deleted.brownlow_round_votes}`);
  }
  const problems: string[] = assembled.ok ? [] : [...assembled.problems];
  if (input.targetLedgerRows.length !== input.graded.rowCount
    || aflApiLedgerStateSha256(input.targetLedgerRows) !== input.graded.sha256) {
    problems.push('the target ledger read for CPC differs from the ledger G2 graded: a write reached the target between the two reads');
  }
  if (problems.length > 0 || !assembled.ok) {
    report.add(gate, 'FAIL', [...lines, ...problems.map((p) => `STOP ${p}`)]);
    return undefined;
  }
  report.add(gate, 'PASS', [
    `C_promotion = {${assembled.replays.map((r) => r.externalId).join(', ')}} (${assembled.replays.length} provider(s); disjoint from E_promotion)`,
    ...lines,
  ]);
  return { targetCorrectedLedger: aflApiCorrectedLedgerStateSha256(input.targetLedgerRows), correctedReplays: assembled.replays };
}

/**
 * CRV exact-set equality (§7.5), pure: the providers with a net `CORRECTED` entry in the reinstated
 * ledger, the providers holding `resolved` rows, and `C_promotion` are ONE set. One problem per
 * unequal pair, naming what is missing from and what is extra to `C_promotion`.
 */
export function crvExactSetProblems(input: {
  netCorrected: ReadonlySet<string>; resolved: ReadonlySet<string>; cPromotion: ReadonlySet<string>;
}): { kind: 'crv_exact_set_mismatch'; sets: string; missing: string[]; extra: string[] }[] {
  const out: { kind: 'crv_exact_set_mismatch'; sets: string; missing: string[]; extra: string[] }[] = [];
  const compare = (sets: string, actual: ReadonlySet<string>) => {
    const missing = [...input.cPromotion].filter((id) => !actual.has(id)).sort();
    const extra = [...actual].filter((id) => !input.cPromotion.has(id)).sort();
    if (missing.length > 0 || extra.length > 0) out.push({ kind: 'crv_exact_set_mismatch', sets, missing, extra });
  };
  compare('net_corrected_ledger_vs_c_promotion', input.netCorrected);
  compare('resolved_rows_vs_c_promotion', input.resolved);
  return out;
}

/** CRV per-provider identity check (§7.5), pure: `resolved` at P′c under `afl_api_admin_adjudication`. */
export function crvIdentityProblems(
  entry: Pick<AflApiCorrectedReplayEntry, 'externalId' | 'playerIdentity'>,
  row: { status: string; playerId: number | null; matchMethod: string | null } | null,
  expectedPlayerId: number | null,
): string[] {
  if (row === null) return [`${entry.externalId}: no afl_api identity row exists after the replay`];
  const problems: string[] = [];
  if (row.status !== 'resolved') problems.push(`${entry.externalId}: identity status is ${row.status}, expected resolved`);
  if (row.matchMethod !== AFL_API_ADMIN_MATCH_METHOD) {
    problems.push(`${entry.externalId}: identity match_method is ${String(row.matchMethod)}, expected ${AFL_API_ADMIN_MATCH_METHOD}`);
  }
  if (expectedPlayerId === null) {
    problems.push(`${entry.externalId}: the corrected identity does not resolve to exactly one candidate player`);
  } else if (row.playerId !== expectedPlayerId) {
    problems.push(`${entry.externalId}: identity is at player ${String(row.playerId)}, expected the corrected player ${expectedPlayerId}`);
  }
  return problems;
}

const isPlainRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function countsEqual(actual: unknown, expected: { player_match_stats: number; brownlow_round_votes: number }): boolean {
  return isPlainRecord(actual) && actual.player_match_stats === expected.player_match_stats
    && actual.brownlow_round_votes === expected.brownlow_round_votes;
}

/**
 * CRV bound-replay-batch check (§7.5), pure. At most one `correct_afl_api_identity` batch names the
 * adjudication. Predicted moved+deleted > 0: exactly one, `completed`, `mode` replay, `context`
 * promotion, the entry's `plannerVersion`, and its `closureFingerprint` = `predictedClosureFingerprint`
 * = the entry's predicted fingerprint, with `counts` equal to the predicted mutations. Predicted zero:
 * no batch at all.
 */
export function crvBatchProblems(
  entry: Pick<AflApiCorrectedReplayEntry,
    'externalId' | 'adjudicationId' | 'plannerVersion' | 'predictedClosureFingerprint' | 'predictedMutations'>,
  batches: readonly Pick<Q2BatchRow, 'id' | 'status' | 'validationResult'>[],
): string[] {
  const problems: string[] = [];
  const m = entry.predictedMutations;
  const predicted = m.moved.player_match_stats + m.moved.brownlow_round_votes
    + m.deleted.player_match_stats + m.deleted.brownlow_round_votes;
  const who = `${entry.externalId} (adjudication ${entry.adjudicationId})`;
  if (batches.length > 1) {
    problems.push(`${who}: ${batches.length} bound correct_afl_api_identity batches (${batches.map((b) => b.id).join(', ')}); at most one is allowed`);
    return problems;
  }
  if (predicted === 0) {
    if (batches.length > 0) problems.push(`${who}: predicted zero moved/deleted rows, but bound batch ${batches[0].id} exists`);
    return problems;
  }
  if (batches.length === 0) {
    problems.push(`${who}: predicted ${predicted} moved/deleted row(s), but no bound replay batch exists`);
    return problems;
  }
  const batch = batches[0];
  if (batch.status !== 'completed') problems.push(`${who}: bound batch ${batch.id} status is ${batch.status}, expected completed`);
  const v = isPlainRecord(batch.validationResult) ? batch.validationResult : null;
  if (v === null) {
    problems.push(`${who}: bound batch ${batch.id} has no validation_result`);
    return problems;
  }
  const expectField = (field: string, actual: unknown, expected: unknown) => {
    if (actual !== expected) problems.push(`${who}: bound batch ${batch.id} ${field} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  };
  expectField('mode', v.mode, 'replay');
  expectField('context', v.context, 'promotion');
  expectField('externalId', v.externalId, entry.externalId);
  expectField('adjudicationId', v.adjudicationId, entry.adjudicationId);
  expectField('plannerVersion', v.plannerVersion, entry.plannerVersion);
  expectField('closureFingerprint', v.closureFingerprint, entry.predictedClosureFingerprint);
  expectField('predictedClosureFingerprint', v.predictedClosureFingerprint, entry.predictedClosureFingerprint);
  const counts = isPlainRecord(v.counts) ? v.counts : null;
  if (counts === null || !countsEqual(counts.moved, m.moved) || !countsEqual(counts.deleted, m.deleted)) {
    problems.push(`${who}: bound batch ${batch.id} counts differ from the predicted mutations (moved ${JSON.stringify(m.moved)}, deleted ${JSON.stringify(m.deleted)})`);
  }
  return problems;
}

/**
 * CRV per-provider verification (§7.5) over `C_promotion`, through the correction CLI's own
 * read-only reader (the caller opened a `read only` transaction on the candidate): the identity row,
 * the bound replay batch, and Q2 CORRECTION SATISFACTION (`currentBatchId: null`). One gate, FAIL on
 * any provider problem. The ledger digest, the resolved/importer/identity states and the exact-set
 * equality are `gateAflApiCandidateAfterReinstate`'s.
 */
export async function gateAflApiCorrectedReplayVerification(
  reader: CorrectionSatisfactionReader, replays: readonly AflApiCorrectedReplayEntry[],
  /** The bound artefact's pending-D15 set: the SAME stage-aware contract the REPLAY's Q2 uses (AFLDB-ISSUE-238). */
  pendingD15: readonly AflApiPendingD15Entry[], report: Report,
): Promise<void> {
  const preSwapPromotion = { cPromotion: new Set(replays.map((r) => r.externalId)), pendingD15 };
  const lines: string[] = [];
  let failed = false;
  const sorted = [...replays].sort((a, b) => (a.externalId < b.externalId ? -1 : a.externalId > b.externalId ? 1 : 0));
  for (const entry of sorted) {
    const problems: string[] = [];
    const row = await reader.identityRow(entry.externalId);
    const expectedPlayerId = await reader.resolvePlayerIdentity(entry.playerIdentity);
    problems.push(...crvIdentityProblems(entry, row, expectedPlayerId));
    problems.push(...crvBatchProblems(entry, await reader.batchesClaimingAdjudication(entry.adjudicationId)));
    const q2 = await checkCorrectionSatisfaction(reader, {
      providerId: entry.externalId, adjudicationId: entry.adjudicationId, currentBatchId: null, preSwapPromotion,
    });
    if (!q2.satisfied) {
      for (const stop of q2.stops) problems.push(`${entry.externalId}: Q2 STOP [${stop.step}] ${stop.code}${stop.detail ? `: ${stop.detail}` : ''}`);
      if (q2.stops.length === 0) problems.push(`${entry.externalId}: correction not satisfied (no stop detail)`);
    }
    if (problems.length === 0) lines.push(`${entry.externalId} (adjudication ${entry.adjudicationId}): identity resolved, replay batch as predicted, correction satisfied`);
    else { failed = true; lines.push(...problems.map((p) => `STOP ${p}`)); }
  }
  report.add('afl_api corrected identities — replay verification (CRV, §7.5)', failed ? 'FAIL' : 'PASS', [
    `${replays.length} C_promotion provider(s) verified on the candidate`, ...lines,
  ]);
}

/**
 * §6.3's mandatory post-re-acquisition verification census (`--phase dev-regeneration-census`).
 * Read-only; needs the same classification file the `restored` phase consulted, which must name
 * this database as its target.
 */
export async function runAflApiDevRegenerationCensus(q: Query, database: string, classificationPath: string, report: Report): Promise<void> {
  const classification = readAflApiDevRegenerationClassification(classificationPath);
  const binding = aflApiDevRegenerationBindingProblems(classification, { targetDatabase: database });
  if (binding.length > 0) {
    report.add('afl_api DEV regeneration — classification binding', 'FAIL', binding.map((p) => JSON.stringify(p)));
    return;
  }
  const census = await readAflApiCensus(q);
  const { importerRows } = censusAflApiRows(census);
  const afterRows = importerRows
    .filter((r) => r.playerId !== null)
    .map((r) => ({ externalId: r.externalId, matchMethod: r.matchMethod, status: r.status, playerIdentity: '' }));
  // The census compares by IDENTITY, so resolve it for exactly the listed rows' players.
  const byExternalId = new Map(importerRows.map((r) => [r.externalId, r]));
  const listedPlayerIds = [...new Set(
    classification.entries.map((e) => byExternalId.get(e.externalId)?.playerId).filter((id): id is number => id !== null && id !== undefined),
  )];
  const identityByPlayerId = await readAflApiForwardIdentities(q, listedPlayerIds);
  for (const row of afterRows) {
    const source = byExternalId.get(row.externalId);
    const identity = source?.playerId !== null && source?.playerId !== undefined ? identityByPlayerId.get(source.playerId) : undefined;
    row.playerIdentity = identity && identity.ok ? identity.identity : '';
  }

  const outcomes = classifyAflApiDevRegenerationCensus({ entries: classification.entries, afterRows });
  const failed = outcomes.some((o) => o.outcome === 'FAIL');
  const lines = outcomes.map((o) => `${o.externalId}: ${o.outcome}${'reason' in o ? ` (${o.reason})` : ''}`);
  report.add('afl_api DEV regeneration — post-re-acquisition census', failed ? 'FAIL' : 'PASS', lines);
}

/**
 * Every operator file this checker writes that a later step TRUSTS (the E_promotion file, the
 * DEV regeneration proposal) is written atomically and never over an existing file: the content
 * goes to a private temporary sibling first, and `link()` publishes it under the final name in
 * one step that fails with EEXIST rather than replacing anything. A crash therefore leaves at
 * most a `.partial-*` file, never a truncated file under the name a later step reads.
 */
export function writeOperatorFileAtomically(path: string, content: string): void {
  if (existsSync(path)) throw new PromotionRefused(`${path} already exists; refusing to overwrite.`);
  const temp = `${path}.partial-${process.pid}-${randomBytes(6).toString('hex')}`;
  writeFileSync(temp, content, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  try {
    linkSync(temp, path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new PromotionRefused(`${path} already exists; refusing to overwrite.`);
    }
    throw error;
  } finally {
    unlinkSync(temp);
  }
}

async function gateFingerprint(q: Query, expected: string, report: Report): Promise<void> {
  const sections = await collectSections((text) => q(text));
  const fp = fingerprintOf(sections);
  const ok = fp.overall === expected;
  report.add('Catalog fingerprint of the rebuilt source', ok ? 'PASS' : 'FAIL', [
    `fingerprint : ${fp.overall}`,
    `expected    : ${expected}`,
    ok ? 'the source is byte-identical, by catalog, to the recorded rebuild' : 'the source catalog differs from the recorded rebuild — do not promote it',
  ]);
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-237 L4 A4.2 / A4.3 — the post-swap data_overrides replay, predicted pre-swap
// ---------------------------------------------------------------------------

/**
 * The target's ACTIVE overrides of the branches predicted before the swap (players A4.2,
 * matches / match_coaches A4.3, player_match_stats A4.4 -- AFLDB-ISSUE-257).
 */
export const PROMOTION_REPLAY_OVERRIDES_SQL = `
  SELECT entity_type AS "entityType", entity_key AS "entityKey", field_group AS "fieldGroup",
         override_values::text AS "overrideValues"
    FROM data_overrides
   WHERE is_active AND entity_type IN ('players', 'matches', 'match_coaches', 'player_match_stats')
   ORDER BY entity_type, entity_key, field_group`;

/**
 * The candidate identities the players replay reads: every `manual_admin_edit` row, every row
 * whose (source key, external id) an override names, and every AFL Tables row of a player that
 * carries a manual token. Any status and method: the planner decides what is bindable.
 */
export const PROMOTION_REPLAY_IDENTITIES_SQL = `
  SELECT s.key AS "sourceKey", e.external_id AS "externalId", e.player_id AS "playerId",
         e.status::text AS status, e.match_method AS "matchMethod"
    FROM external_identities e
    JOIN sources s ON s.id = e.source_id
   WHERE s.key = 'manual_admin_edit'
      OR (s.key, e.external_id) IN (SELECT u.k, u.x FROM unnest($1::text[], $2::text[]) AS u(k, x))
      OR (s.key = 'afltables' AND e.player_id IN (
            SELECT m.player_id FROM external_identities m JOIN sources ms ON ms.id = m.source_id
             WHERE ms.key = 'manual_admin_edit' AND m.player_id IS NOT NULL))
   ORDER BY 1, 2, 3`;

/**
 * The candidate columns the players replay's merge UPDATE can drive into a CHECK violation, for
 * the players the plan already resolved through a stable identity. By id only; no name column.
 */
export const PROMOTION_REPLAY_PLAYER_CHECKS_SQL = `
  SELECT id AS "playerId", (dob IS NOT NULL) AS "hasDob", dob_confidence::text AS "dobConfidence",
         birth_year_min AS "birthYearMin", birth_year_max AS "birthYearMax"
    FROM players
   WHERE id = ANY($1::int[])
   ORDER BY id`;

export const PROMOTION_REPLAY_MATCH_KEYS_SQL = `
  SELECT match_key AS "matchKey" FROM matches WHERE match_key = ANY($1::text[])`;

export const PROMOTION_REPLAY_MAX_SEASON_SQL = `SELECT max(season)::int AS "maxSeason" FROM matches`;

/**
 * AFLDB-ISSUE-257 A4.4 reads, all on the candidate and all narrow: by match_key, by AFL Tables
 * path, by club slug, by candidate match id. int8 never appears; ids are cast `::int`.
 */
export const PROMOTION_REPLAY_PMS_MATCHES_SQL = `
  SELECT match_key AS "matchKey", id::int AS id, home_club_id::int AS "homeClubId", away_club_id::int AS "awayClubId"
    FROM matches WHERE match_key = ANY($1::text[]) ORDER BY match_key, id`;

export const PROMOTION_REPLAY_PMS_IDENTITIES_SQL = `
  SELECT s.key AS "sourceKey", e.external_id AS "externalId", e.player_id AS "playerId",
         e.status::text AS status, e.match_method AS "matchMethod"
    FROM external_identities e
    JOIN sources s ON s.id = e.source_id
   WHERE s.key = 'afltables' AND e.external_id = ANY($1::text[])
   ORDER BY 1, 2, 3`;

export const PROMOTION_REPLAY_PMS_CLUBS_SQL = `
  SELECT slug, id::int AS id FROM clubs WHERE slug = ANY($1::text[]) ORDER BY slug`;

export const PROMOTION_REPLAY_PMS_ROWS_SQL = `
  SELECT match_id::int AS "matchId", player_id::int AS "playerId"
    FROM player_match_stats WHERE match_id = ANY($1::int[]) ORDER BY 1, 2`;

/** The tracked fitzRoy continuity contract, by an explicit cwd-based path (the repo root is the cwd). */
export const PROMOTION_PMS_CONTRACT_PATH = join(process.cwd(), 'tools', 'rebuild', 'fitzroy', 'fitzroy-contract.json');

/**
 * AFLDB-ISSUE-242. The TARGET's identities for the AFL Tables paths a `retire` turns on: every
 * row naming one of the paths, and every manual token held by a player holding one. Read at
 * --phase restored only; its player ids are compared with each other and never leave the read.
 */
export const PROMOTION_CONVERGENCE_TARGET_IDENTITIES_SQL = `
  SELECT s.key AS "sourceKey", e.external_id AS "externalId", e.player_id AS "playerId",
         e.status::text AS status, e.match_method AS "matchMethod"
    FROM external_identities e
    JOIN sources s ON s.id = e.source_id
   WHERE (s.key = 'afltables' AND e.external_id = ANY($1::text[]))
      OR (s.key = 'manual_admin_edit' AND e.player_id IN (
            SELECT a.player_id FROM external_identities a JOIN sources sa ON sa.id = a.source_id
             WHERE sa.key = 'afltables' AND a.external_id = ANY($1::text[]) AND a.player_id IS NOT NULL))
   ORDER BY 1, 2, 3`;

function identityRowsOf(rows: Record<string, unknown>[]): PromotionIdentityRow[] {
  return rows.map((r) => ({
    sourceKey: String(r.sourceKey), externalId: String(r.externalId),
    playerId: r.playerId === null || r.playerId === undefined ? null : asInt(r.playerId),
    status: String(r.status), matchMethod: r.matchMethod === null || r.matchMethod === undefined ? null : String(r.matchMethod),
  }));
}

/**
 * A4.2 and A4.3 as gates. `overrides` is whichever database holds the TARGET's data_overrides —
 * the target itself at `--phase restored`, the candidate after the plan reinstated them at
 * `--phase candidate` — and `candidate` is the rebuilt lineage the replay will run on. Every
 * refusal costs `dropdb` of the candidate and nothing else.
 *
 * AFLDB-ISSUE-242: `convergence` is given at --phase restored only, naming the target database
 * whose identities decide a `retire`. The convergence is then planned, the players replay is
 * predicted over the candidate AS IT WILL STAND after plan step 2c applies it, and the entries
 * are returned for the remap file. At --phase candidate it is absent: the real, already-converged
 * candidate is read, and a token step 2c did not converge is the unchanged A4.2 STOP.
 */
export async function gateOverrideReplayTargets(
  sides: { overrides: Query; candidate: Query },
  roles: { overrides: string; candidate: string },
  report: Report,
  convergence?: { target: Query; role: string },
): Promise<{
  players: PromotionPlayersReplayPlan; matches: PromotionMatchReplayPlan; convergence: ManualIdentityConvergencePlan;
  playerMatchStats: PromotionPlayerMatchStatsReplayPlan;
}> {
  const overrides: PromotionOverrideRow[] = (await sides.overrides(PROMOTION_REPLAY_OVERRIDES_SQL)).map((r) => ({
    entityType: String(r.entityType), entityKey: String(r.entityKey),
    fieldGroup: String(r.fieldGroup), overrideValues: String(r.overrideValues),
  }));
  const keys = playerIdentityKeysOfOverrides(overrides);
  const read = identityRowsOf(await sides.candidate(PROMOTION_REPLAY_IDENTITIES_SQL, [keys.sourceKeys, keys.externalIds]));
  let converged: ManualIdentityConvergencePlan = EMPTY_MANUAL_IDENTITY_CONVERGENCE;
  if (convergence) {
    const paths = convergencePathsToRead({ overrides, candidate: read });
    const target = paths.length === 0 ? []
      : identityRowsOf(await convergence.target(PROMOTION_CONVERGENCE_TARGET_IDENTITIES_SQL, [paths]));
    converged = planManualIdentityConvergence({ overrides, candidate: read, target });
    const rebinds = converged.entries.filter((e) => e.kind === 'rebind').length;
    report.add('manual player registration token convergence planned (AFLDB-ISSUE-242)',
      converged.problems.length === 0 ? 'PASS' : 'FAIL', [
        `candidate tokens no target creation record names, from ${roles.candidate}; target identities from ${convergence.role} `
          + `for ${paths.length} AFL Tables path(s)`,
        `converge at plan step 2c: ${converged.entries.length} (rebind onto the target token ${rebinds}, `
          + `retire to the source-owned path ${converged.entries.length - rebinds})`,
        ...converged.entries.map((e) => (e.kind === 'rebind'
          ? `rebind ${e.path}: manual_admin_edit:${e.candidateToken} -> manual_admin_edit:${e.targetToken} (candidate player ${e.playerId})`
          : `retire ${e.path}: manual_admin_edit:${e.candidateToken} (candidate player ${e.playerId}); the target owns the person by path`)),
        ...converged.problems.map((p) => `STOP ${p}`),
      ]);
  }
  const candidate = applyManualIdentityConvergence(read, converged.entries);
  const planned = planPromotionPlayersReplay({ overrides, candidate });
  const checkIds = [...new Set(planned.merges.map((m) => m.playerId).filter((id): id is number => id !== null))].sort((a, b) => a - b);
  const checkRows = new Map<number, PromotionPlayerCheckRow>((checkIds.length === 0 ? []
    : await sides.candidate(PROMOTION_REPLAY_PLAYER_CHECKS_SQL, [checkIds])).map((r) => [asInt(r.playerId), {
    hasDob: r.hasDob === true, dobConfidence: String(r.dobConfidence),
    birthYearMin: r.birthYearMin === null || r.birthYearMin === undefined ? null : asInt(r.birthYearMin),
    birthYearMax: r.birthYearMax === null || r.birthYearMax === undefined ? null : asInt(r.birthYearMax),
  }]));
  const players: PromotionPlayersReplayPlan = {
    ...planned, problems: [...planned.problems, ...promotionPlayerCheckProblems(planned.merges, checkRows)],
  };
  const playerRecords = players.present.length + players.binds.length + players.creates.length;
  const playerLines = [
    `target data_overrides read from ${roles.overrides}; identities and CHECK columns from ${roles.candidate}`
      + (converged.entries.length > 0
        ? ` (as they will stand after the ${converged.entries.length} AFLDB-ISSUE-242 convergence(s) at plan step 2c)` : ''),
    `creation records replayable: ${playerRecords} (present ${players.present.length}, bind ${players.binds.length}, `
      + `create ${players.creates.length}); source-keyed corrections resolving: ${players.corrections.length}`,
    `players the merge UPDATE writes: ${players.merges.length} (candidate rows read by id: ${checkRows.size})`,
    `candidate manual identities no target creation record names: ${players.candidateOnlyTokens.length} (each a STOP)`,
    ...players.problems.map((p) => `STOP ${p}`),
  ];
  if (players.problems.length > 0) {
    playerLines.push('A4.2: the post-swap players replay would not reinstate these decisions faithfully. STOP before '
      + 'the swap; this is not an operator judgement, and nothing here is resolved by name or by players.id.');
  }
  report.add('data_overrides players replay predicted on the candidate (AFLDB-ISSUE-237 A4.2)',
    players.problems.length === 0 ? 'PASS' : 'FAIL', playerLines);

  const matchKeys = matchKeysOfOverrides(overrides);
  const held = new Set((matchKeys.length === 0 ? [] : await sides.candidate(PROMOTION_REPLAY_MATCH_KEYS_SQL, [matchKeys]))
    .map((r) => String(r.matchKey)));
  const maxRow = (await sides.candidate(PROMOTION_REPLAY_MAX_SEASON_SQL))[0];
  const maxSeason = maxRow?.maxSeason === null || maxRow?.maxSeason === undefined ? null : asInt(maxRow.maxSeason);
  const matches = planPromotionMatchReplay({ overrides, candidateMatchKeys: held, candidateMaxSeason: maxSeason });
  const matchLines = [
    `target data_overrides read from ${roles.overrides}; matches from ${roles.candidate} (max season ${maxSeason ?? 'none'})`,
    `active matches / match_coaches overrides resolving to a candidate match: ${matches.resolved}`,
    ...matches.problems.map((p) => `STOP ${p}`),
  ];
  if (matches.problems.length > 0) {
    matchLines.push('A4.3: there is no supported deferred lifecycle for these overrides. STOP before the swap; '
      + 'L4 stays blocked while any of them is active.');
  }
  report.add('data_overrides match-keyed replay targets exist in the candidate (AFLDB-ISSUE-237 A4.3)',
    matches.problems.length === 0 ? 'PASS' : 'FAIL', matchLines);

  // A4.4 (AFLDB-ISSUE-257): the player_match_stats authority replay. With no such record nothing
  // below reads the candidate, and the verdict is a PASS with zero counts.
  const continuity = loadContinuityRulesFailClosed(PROMOTION_PMS_CONTRACT_PATH);
  const pmsReads = playerMatchStatsReadsOfOverrides(overrides, continuity);
  let pmsMatches: PromotionPmsMatchRow[] = [];
  let pmsIdentities = read;
  const clubIdBySlug = new Map<string, number>();
  const existingPairs = new Set<string>();
  if (pmsReads.records > 0) {
    pmsMatches = pmsReads.matchKeys.length === 0 ? []
      : (await sides.candidate(PROMOTION_REPLAY_PMS_MATCHES_SQL, [pmsReads.matchKeys])).map((r) => ({
        matchKey: String(r.matchKey), id: asInt(r.id),
        homeClubId: r.homeClubId === null || r.homeClubId === undefined ? null : asInt(r.homeClubId),
        awayClubId: r.awayClubId === null || r.awayClubId === undefined ? null : asInt(r.awayClubId),
      }));
    if (pmsReads.afltablesPaths.length > 0) {
      pmsIdentities = [...read, ...identityRowsOf(await sides.candidate(PROMOTION_REPLAY_PMS_IDENTITIES_SQL, [pmsReads.afltablesPaths]))];
    }
    if (pmsReads.clubSlugs.length > 0) {
      for (const r of await sides.candidate(PROMOTION_REPLAY_PMS_CLUBS_SQL, [pmsReads.clubSlugs])) {
        clubIdBySlug.set(String(r.slug), asInt(r.id));
      }
    }
    const matchIds = [...new Set(pmsMatches.map((m) => m.id))].sort((a, b) => a - b);
    if (matchIds.length > 0) {
      for (const r of await sides.candidate(PROMOTION_REPLAY_PMS_ROWS_SQL, [matchIds])) {
        existingPairs.add(promotionPmsPairKey(asInt(r.matchId), asInt(r.playerId)));
      }
    }
  }
  const playerMatchStats = planPromotionPlayerMatchStatsReplay({
    overrides,
    matches: pmsMatches,
    // The candidate AS THE PLAYERS REPLAY LEAVES IT: post-convergence manual rows (applied to the
    // widened read), the AFL Tables rows the records name, and the replay's binds / creates.
    identities: applyManualIdentityConvergence(pmsIdentities, converged.entries),
    players,
    clubIdBySlug, existingPairs, continuity,
  });
  const pmsLines = [
    `target data_overrides read from ${roles.overrides}; matches, identities, clubs and rows from ${roles.candidate}`,
    `active player_match_stats records: ${playerMatchStats.records} over ${playerMatchStats.keys} key(s); `
      + `resolving with authority: ${playerMatchStats.resolved} (durable additions ${playerMatchStats.additions}, `
      + `durable removals ${playerMatchStats.removals})`,
    ...playerMatchStats.problems.map((p) => `STOP ${p}`),
  ];
  if (playerMatchStats.problems.length > 0) {
    pmsLines.push('A4.4: the post-swap player_match_stats replay would refuse (replay_admin_overrides raises, nothing '
      + 'commits). STOP before the swap; return the named records to source or repair them, never by name or players.id.');
  }
  report.add('data_overrides player_match_stats replay predicted on the candidate (AFLDB-ISSUE-257 A4.4)',
    playerMatchStats.problems.length === 0 ? 'PASS' : 'FAIL', pmsLines);
  return { players, matches, convergence: converged, playerMatchStats };
}

/**
 * `--lineage-remap-out`, written after every gate of the run and only if none failed —
 * the same fail-closed rule as the E_promotion file (F-L4-4). A refused run leaves no remap
 * a later reinstatement could consume, and the file itself refuses any database but the
 * candidate it was evidenced against (`lineageRemapSql`).
 */
export function publishRestoredLineageRemap(remapOut: string | undefined, remapSql: string | undefined, report: Report): void {
  if (!remapOut) return;
  const failedGates = report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate);
  if (failedGates.length > 0 || remapSql === undefined) {
    report.add('Lineage remap file NOT written', 'INFO', [
      `${remapOut} was not created: ${failedGates.length > 0
        ? `${failedGates.length} gate(s) of this run failed, and only a fully passing --phase restored may hand a remap to the plan.`
        : 'this run prepared no remap.'}`,
    ]);
    return;
  }
  writeOperatorFileAtomically(remapOut, remapSql);
  report.add('Lineage remap file written', 'INFO', [
    remapOut,
    `sha256: ${createHash('sha256').update(remapSql, 'utf8').digest('hex')}`,
    'Run it at the plan\'s remap step (promotion-reinstate.sh 2c) as LINEAGE_REMAP_SQL; record the sha256.',
  ]);
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-252 — the current-season promotion source dependency gate
// ---------------------------------------------------------------------------

export const DATABASE_OID_SQL = 'SELECT oid::bigint AS oid FROM pg_database WHERE datname = current_database()';

function nullableString(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

/** `MATCHES_BY_KEY_SQL` rows. The id stays in the database it was read from. */
export function sourceMatchesOf(rows: readonly Row[]): SourceMatchReading[] {
  return rows.map((r) => ({
    id: asInt(r.id), match_key: String(r.match_key),
    owner_source_id_present: r.owner_present === true, owner_source_key: nullableString(r.owner_key),
  }));
}

async function readDatabaseOid(q: Query): Promise<number | null> {
  const [row] = await q(DATABASE_OID_SQL);
  return row?.oid === null || row?.oid === undefined ? null : asInt(row.oid);
}

function refusedInput<T>(read: () => T): T {
  try {
    return read();
  } catch (error) {
    if (error instanceof PromotionRefused) throw error;
    throw new PromotionRefused((error as Error).message);
  }
}

/**
 * The live target's dependency manifest, read-only. F1/F3 come from the contract's own match
 * references, F2 from the A4.3 replay set; every family is also counted by a plain `count(*)`,
 * and a manifest whose reader disagrees with that count is refused, not published.
 */
export async function captureTargetDependencyManifest(q: Query, input: {
  environment: Environment; database: string; freezeToken?: string | null; capturedAt?: string;
}): Promise<{ manifest: DependencyManifest; countProblems: string[] }> {
  const statuses = familyStatusesFor(input.environment);
  const readings: TargetDependencyReading[] = [];
  const counted: Partial<Record<DependencyFamilyId, number>> = {};
  for (const reader of contractFamilyReaders()) {
    if (statuses[reader.family] !== 'judged') continue;
    for (const r of await q(reader.rowsSql)) {
      readings.push(readingOfContractRow(reader.family, {
        target_row: String(r.target_row), match_key: nullableString(r.match_key), match_present: r.match_present === true,
        owner_present: r.owner_present === true, owner_key: nullableString(r.owner_key),
      }));
    }
    counted[reader.family] = (counted[reader.family] ?? 0) + asInt((await q(reader.countSql))[0]?.n);
  }
  if (statuses.F2 === 'judged') {
    const overrides = (await q(F2_OVERRIDES_SQL)).map((r) => ({
      target_row: String(r.target_row), entity_type: String(r.entity_type), entity_key: String(r.entity_key),
    }));
    const keys = [...new Set(overrides.map((o) => overrideMatchKeyOf(o.entity_type, o.entity_key))
      .filter((k): k is string => k !== null))].sort();
    const matches = keys.length === 0 ? [] : sourceMatchesOf(await q(MATCHES_BY_KEY_SQL, [keys]));
    readings.push(...f2ReadingsOf(overrides, matches));
    counted.F2 = asInt((await q(F2_COUNT_SQL))[0]?.n);
  }
  const manifest = buildDependencyManifest({
    environment: input.environment, targetDatabase: input.database,
    capturedAt: input.capturedAt ?? new Date().toISOString(), targetDatabaseOid: await readDatabaseOid(q),
    freezeToken: input.freezeToken ?? null, familyStatuses: statuses, readings,
  });
  return { manifest, countProblems: familyCountProblems(manifest, counted) };
}

function manifestLines(m: DependencyManifest): string[] {
  return DEPENDENCY_FAMILIES.map(({ id, description }) => {
    const f = m.families[id];
    if (f.status !== 'judged') return `${id} ${description}: withheld by contract in ${m.environment}; not read, not judged`;
    const deps = m.dependencies.filter((d) => d.family === id);
    const states = ['owned', 'unowned', 'indeterminate'].map((s) => `${s} ${deps.filter((d) => d.owner_state === s).length}`).join(', ');
    return `${id} ${description}: ${f.rows} row(s); one identity ${deps.filter((d) => d.match_keys.length === 1).length}, `
      + `none ${deps.filter((d) => d.match_keys.length === 0).length}, several ${deps.filter((d) => d.match_keys.length > 1).length}; `
      + `target owner ${states}`;
  });
}

/**
 * The frozen re-check: the proof stands only for exactly the dependency set it proved. A
 * different `dependency_set_sha256` means the proof is stale — the promotion stops, stays
 * frozen, and `--phase source` is rerun on DEV against the frozen manifest B.
 */
export function gateFrozenDependencyBinding(
  proof: SourceDependencyProof, frozen: DependencyManifest, report: Report, freezeRecord?: FreezeRecord,
): void {
  const problems = sourceProofBindingProblems(proof, frozen);
  if (freezeRecord && frozen.freeze_token !== freezeRecord.token) {
    problems.push(`the frozen manifest was not captured under freeze token ${freezeRecord.token}`);
  }
  const p = proof.preparation;
  report.add('frozen dependency re-check — the source proof binds the frozen dependency set (AFLDB-ISSUE-252)',
    problems.length === 0 ? 'PASS' : 'FAIL', [
      `proven set  : ${proof.dependency_set_sha256} (manifest captured ${proof.manifest_captured_at}, judged ${proof.judged_at} on ${proof.source_database})`,
      `frozen set  : ${frozen.dependency_set_sha256}${frozen.freeze_token ? ` (freeze token ${frozen.freeze_token})` : ''}`,
      `prepared by : afltables '${p.afltables.label}' manifest ${p.afltables.manifest_sha256}, observations ${p.afltables.observations_sha256}; `
        + `afl_api '${p.afl_api.label}' manifest ${p.afl_api.manifest_sha256}; record ${p.record_sha256}`,
      ...problems.map((x) => `STOP ${x}`),
      ...(problems.length === 0 ? [] : [
        'The source proof is STALE for this frozen target. Stay frozen: carry the frozen manifest (B) to DEV, rerun '
        + '--phase source against it, and re-check. Nothing proceeds on the old proof.',
      ]),
    ]);
}

/** `--phase dependencies`: capture A (pre-freeze) or B (under `--freeze-record`), then the optional frozen re-check. */
export async function runDependenciesPhase(
  q: Query, opts: Options, report: Report, freezeRecord?: FreezeRecord, proof?: SourceDependencyProof,
): Promise<void> {
  if (freezeRecord) {
    await gateFrozenTarget(q, `target ${opts.database}`, opts.database!, freezeRecord, true, report);
    if (report.failed) return;
  }
  const { manifest, countProblems } = await captureTargetDependencyManifest(q, {
    environment: opts.environment, database: opts.database!, freezeToken: freezeRecord?.token ?? null,
  });
  report.add('target dependency manifest captured (AFLDB-ISSUE-252)', countProblems.length === 0 ? 'PASS' : 'FAIL', [
    ...manifestLines(manifest), ...countProblems.map((p) => `STOP ${p}`),
  ]);
  if (report.failed) return;
  const bytes = renderDependencyManifest(manifest);
  writeOperatorFileAtomically(opts.dependenciesOut!, bytes);
  report.add('Dependency manifest written', 'INFO', [
    opts.dependenciesOut!,
    `file sha256          : ${sha256Hex(bytes)}   (record it; --phase source takes it as --target-dependencies-sha256)`,
    `dependency_set_sha256: ${manifest.dependency_set_sha256}`,
    freezeRecord
      ? `manifest B: captured under freeze token ${freezeRecord.token}`
      : 'manifest A: captured BEFORE the freeze — copy it to DEV, re-hash it there, and pass it to --phase source',
  ]);
  if (proof) gateFrozenDependencyBinding(proof, manifest, report, freezeRecord);
}

/** `--phase pre-cutover`: the same frozen re-check, over the dependency set re-derived live (no file). */
export async function gateFrozenDependencyRecheck(
  q: Query, opts: Options, proof: SourceDependencyProof, report: Report, freezeRecord?: FreezeRecord,
): Promise<void> {
  const { manifest, countProblems } = await captureTargetDependencyManifest(q, {
    environment: opts.environment, database: opts.database!, freezeToken: freezeRecord?.token ?? null,
  });
  if (countProblems.length > 0) {
    report.add('frozen dependency re-check (AFLDB-ISSUE-252)', 'FAIL', countProblems.map((p) => `STOP ${p}`));
    return;
  }
  gateFrozenDependencyBinding(proof, manifest, report, freezeRecord);
}

export type SourceDependencyInputs = {
  manifest: DependencyManifest;
  manifestFileSha256: string;
  preparation: PreparationBinding;
};

/** `--phase source`'s two operator files, verified before any database is opened. */
export function readSourceDependencyInputs(opts: Options): SourceDependencyInputs {
  const manifestBytes = readOperatorFile(opts.targetDependencies!, '--target-dependencies');
  const manifest = refusedInput(() => parseDependencyManifest({
    bytes: manifestBytes, expectedFileSha256: opts.targetDependenciesSha256!, expectedEnvironment: opts.environment,
  }));
  const recordBytes = readOperatorFile(opts.preparationRecord!, '--preparation-record');
  const preparation = refusedInput(() => parsePreparationRecord({
    bytes: recordBytes, expectedFileSha256: opts.preparationRecordSha256!,
    expectedSourceDatabase: environmentNames(opts.environment).source,
  }));
  return { manifest, manifestFileSha256: opts.targetDependenciesSha256!, preparation };
}

export function readSourceDependencyProofFile(opts: Options): SourceDependencyProof {
  const bytes = readOperatorFile(opts.sourceDependencyProof!, '--source-dependency-proof');
  return refusedInput(() => parseSourceDependencyProof({
    bytes, expectedFileSha256: opts.sourceDependencyProofSha256!, expectedEnvironment: opts.environment,
  }));
}

export const PREPARATION_BATCHES_SQL = 'SELECT id::bigint AS id FROM import_batches WHERE id = ANY ($1::bigint[]) ORDER BY id';

export type SourceDependencyGateResult = { judgement: SourceDependencyJudgement; sourceDatabaseOid: number | null };

/**
 * `--phase source`: every judged dependency of manifest A must resolve exactly once in the
 * prepared source by the SAME `match_key` string, owned by the SAME source as on the target.
 * The source is read by `match_key` only. Each family is its own gate: one passing family
 * never offsets another. The preparation record's batches must exist in this database.
 */
export async function gateSourceDependencies(
  q: Query, inputs: SourceDependencyInputs, report: Report,
): Promise<SourceDependencyGateResult> {
  const { manifest, preparation } = inputs;
  const keys = [...new Set(manifest.dependencies
    .filter((d) => manifest.families[d.family].status === 'judged')
    .flatMap((d) => d.match_keys))].sort();
  const sourceMatches = keys.length === 0 ? [] : sourceMatchesOf(await q(MATCHES_BY_KEY_SQL, [keys]));
  const judgement = judgeSourceDependencies({ manifest, sourceMatches });
  report.add('target dependency manifest (AFLDB-ISSUE-252)', 'INFO', [
    `${manifest.environment} target ${manifest.target_database}, captured ${manifest.captured_at}`
      + (manifest.freeze_token ? ` under freeze token ${manifest.freeze_token} (B)` : ' before the freeze (A)'),
    `file sha256 ${inputs.manifestFileSha256}; dependency_set_sha256 ${manifest.dependency_set_sha256}`,
    `${keys.length} distinct match_key(s) read from the source by identity only`,
  ]);
  for (const f of judgement.families) {
    const description = DEPENDENCY_FAMILIES.find((d) => d.id === f.family)!.description;
    const gate = `source dependency gate ${f.family} — ${description} (AFLDB-ISSUE-252)`;
    if (f.status !== 'judged') {
      report.add(gate, 'INFO', [`withheld by contract in ${manifest.environment}: not read on the target, not judged`]);
      continue;
    }
    const c = familyOutcomeCounts(f);
    report.add(gate, f.refusals.length === 0 ? 'PASS' : 'FAIL', [
      `rows inspected ${c.rows_inspected}; stable identities ${c.stable_identities}; resolved ${c.resolved}; `
        + `owner parity ${c.ownership_matched}`,
      `unresolved ${c.unresolved}; ambiguous ${c.ambiguous}; owner mismatch ${c.owner_mismatch}; other refusals ${c.other_refusals}`,
      ...f.refusals.map((r) => `STOP ${r.target_row}: ${r.reason}${r.match_key ? ` match_key ${r.match_key}` : ''}`
        + (r.reason === 'owner_mismatch' || r.reason.endsWith('_owner_not_owned')
          ? ` (target owner ${r.target_owner ?? 'none'}, source owner ${r.source_owner ?? 'none'})` : '')),
    ]);
  }
  const batchIds = [preparation.batches.afltables, preparation.batches.afl_api];
  const present = batchIds.every((id) => id !== null)
    ? new Set((await q(PREPARATION_BATCHES_SQL, [batchIds])).map((r) => asInt(r.id))) : new Set<number>();
  const missing = batchIds.filter((id) => id === null || !present.has(id));
  report.add('preparation record belongs to this source (AFLDB-ISSUE-252)', missing.length === 0 ? 'PASS' : 'FAIL', [
    `record sha256 ${preparation.record_sha256}, prepared ${preparation.prepared_at}, season ${preparation.season}`,
    `afltables '${preparation.afltables.label}' manifest ${preparation.afltables.manifest_sha256}, observations ${preparation.afltables.observations_sha256}; `
      + `batch ${String(preparation.batches.afltables)}`,
    `afl_api '${preparation.afl_api.label}' manifest ${preparation.afl_api.manifest_sha256}; batch ${String(preparation.batches.afl_api)}`,
    ...(missing.length === 0 ? [] : [`STOP import batch(es) ${missing.map(String).join(', ')} named by the record are not in this database`]),
  ]);
  return { judgement, sourceDatabaseOid: await readDatabaseOid(q) };
}

/** Written after every gate of `--phase source`, and only if none failed (the F-L4-4 rule). Never overwrites. */
export function publishSourceDependencyProof(
  opts: Options, inputs: SourceDependencyInputs, gate: SourceDependencyGateResult, report: Report,
  judgedAt: string = new Date().toISOString(),
): void {
  const out = opts.sourceDependencyProofOut!;
  const failedGates = report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate);
  if (failedGates.length > 0) {
    report.add('Source dependency proof NOT written', 'INFO', [
      `${out} was not created: ${failedGates.length} gate(s) of this run failed, and only a fully passing --phase source may prove the source.`,
    ]);
    return;
  }
  const proof = buildSourceDependencyProof({
    manifest: inputs.manifest, manifestFileSha256: inputs.manifestFileSha256, sourceDatabase: opts.database!,
    sourceDatabaseOid: gate.sourceDatabaseOid, judgedAt, judgement: gate.judgement, preparation: inputs.preparation,
  });
  const bytes = renderSourceDependencyProof(proof);
  writeOperatorFileAtomically(out, bytes);
  report.add('Source dependency proof written', 'INFO', [
    out,
    `file sha256: ${sha256Hex(bytes)}   (record it; carry the file to the target for the frozen re-check)`,
    `binds dependency_set_sha256 ${proof.dependency_set_sha256} and preparation record ${proof.preparation.record_sha256}`,
  ]);
}

// ---------------------------------------------------------------------------
// Plan and checklist (no database contact)
// ---------------------------------------------------------------------------

export function writePlan(opts: Options, freeze?: FreezeBinding): string[] {
  const input = {
    candidate: opts.database!, oldDatabase: opts.oldDatabase!,
    preCutoverDump: opts.preCutoverDump!, rebuiltDump: opts.rebuiltDump!,
    environment: opts.environment,
    // AFLDB-ISSUE-250: only a freeze-bound plan re-checks the dump; an unbound plan is unchanged.
    ...(freeze ? { preCutoverDumpSha256: freeze.dumpSha256 } : {}),
  };
  const dir = opts.planDir!;
  const artifacts = {
    truncate: truncateSql(),
    resyncIdentity: resyncIdentitySql(opts.environment),
    auditMarker: auditMarkerSql(input),
    reinstate: reinstatePlan(input),
    stage: stageSql(opts.environment),
    promoteStaged: promoteStagedSql(opts.environment),
  };
  assertPromotionPlanCoherent(artifacts, opts.environment);
  const files = [
    ['promotion-truncate.sql', artifacts.truncate],
    ['promotion-stage.sql', artifacts.stage],
    ['promotion-promote-staged.sql', artifacts.promoteStaged],
    ['promotion-resync-identity.sql', artifacts.resyncIdentity],
    ['promotion-audit-marker.sql', artifacts.auditMarker],
    ['promotion-reinstate.sh', artifacts.reinstate],
    ['promotion-swap.sql', freeze ? frozenSwapSql(input, freeze) : swapSql(input)],
    ['promotion-rollback.sql', freeze ? frozenRollbackSql(input, freeze) : rollbackSql(input)],
  ] as const;
  const paths = files.map(([name, content]) => ({ name, content, path: join(dir, name) }));
  const existing = paths.filter(({ path }) => existsSync(path));
  if (existing.length > 0) {
    throw new PromotionRefused(
      `${existing.map(({ path }) => path).join(', ')} already exists; refusing to write a partial plan.`,
    );
  }
  mkdirSync(dir, { recursive: true });
  const written: string[] = [];
  for (const { content, path } of paths) {
    writeFileSync(path, content, { encoding: 'utf8', mode: 0o600 });
    written.push(path);
  }
  return written;
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-250 — the promotion freeze
// ---------------------------------------------------------------------------

/** A local operator file read here, never embedded in a plan (so no host-path shape rule). */
function readOperatorFile(path: string, flag: string): string {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    throw new PromotionRefused(`${flag} ${path} cannot be read: ${(error as Error).message}`);
  }
}

export function readFreezeRecordFile(path: string, environment: Environment): FreezeRecord {
  return parseFreezeRecord(readOperatorFile(path, '--freeze-record'), environment);
}

/**
 * `--freeze-plan`: the manifest and the three operator SQL files, written only when none of
 * them exists yet (a second freeze plan in the same directory would mint a second token).
 */
export function writeFreezePlan(opts: Options, token?: string): string[] {
  const manifest = newFreezeManifest(opts.environment, opts.database!, token);
  const dir = opts.freezeDir!;
  const files = [
    ['promotion-freeze.json', `${JSON.stringify(manifest, null, 2)}\n`],
    ['promotion-freeze.sql', freezeSql(manifest)],
    ['promotion-terminate.sql', freezeTerminateSql(manifest)],
    ['promotion-unfreeze.sql', unfreezeSql(manifest)],
  ].map(([name, content]) => ({ path: join(dir, name), content }));
  const existing = files.filter(({ path }) => existsSync(path));
  if (existing.length > 0) {
    throw new PromotionRefused(`${existing.map(({ path }) => path).join(', ')} already exists; refusing to write a second freeze plan.`);
  }
  mkdirSync(dir, { recursive: true });
  for (const { path, content } of files) writeOperatorFileAtomically(path, content);
  return files.map(({ path }) => path);
}

/** `--unfreeze-recovery`: a token-bound release when the freeze directory is lost. */
export function writeUnfreezeRecovery(opts: Options): string {
  const manifest = recoveryManifest(opts.environment, opts.database!, opts.freezeToken!);
  const path = join(opts.freezeDir!, `promotion-unfreeze-recovery-${manifest.token.slice(0, 8)}.sql`);
  mkdirSync(opts.freezeDir!, { recursive: true });
  writeOperatorFileAtomically(path, unfreezeSql(manifest, 'promotion freeze — RECOVERY RELEASE'));
  return path;
}

/**
 * `--plan` under a freeze: the record, the dump proof bound to it, and `--pre-cutover-dump`
 * re-hashed now. Any disagreement refuses before a plan file exists.
 */
export async function freezeBindingFor(opts: Options): Promise<FreezeBinding> {
  const record = readFreezeRecordFile(opts.freezeRecord!, opts.environment);
  const proof = parseFreezeDumpProof(readOperatorFile(opts.freezeDumpProof!, '--freeze-dump-proof'), record);
  if (record.database !== opts.oldDatabase) {
    throw new PromotionRefused(`The freeze record froze ${record.database}; this plan replaces ${opts.oldDatabase}.`);
  }
  const actual = await sha256File(opts.preCutoverDump!);
  if (actual !== proof.dumpSha256) {
    throw new PromotionRefused(
      `--pre-cutover-dump ${opts.preCutoverDump} hashes to ${actual}, but --phase freeze-dump proved ${proof.dumpSha256}. `
      + 'Reinstate only from the dump proven to hold the frozen state.');
  }
  return {
    environment: record.environment, database: record.database, token: record.token,
    comment: record.comment, dumpSha256: proof.dumpSha256,
  };
}

async function observeFreeze(q: Query): Promise<FreezeObservation> {
  const [db] = await q(FREEZE_DATABASE_STATE_SQL);
  const database: FreezeDatabaseState | undefined = db ? {
    oid: String(db.oid), name: String(db.name), owner: String(db.owner),
    comment: db.comment === null || db.comment === undefined ? null : String(db.comment),
    publicConnect: Boolean(db.publicConnect),
  } : undefined;
  const connectRoles = (await q(FREEZE_CONNECT_ROLES_SQL)).map((r) => String(r.role));
  const sessions: FreezeSession[] = (await q(FREEZE_SESSIONS_SQL)).map((r) => ({
    pid: asInt(r.pid), role: r.role === null || r.role === undefined ? null : String(r.role),
    hasRole: Boolean(r.hasRole), superuser: Boolean(r.superuser),
    application: r.application ? String(r.application) : null,
  }));
  const preparedXacts = (await q(FREEZE_PREPARED_XACTS_SQL)).map((r) => ({ gid: String(r.gid), owner: String(r.owner) }));
  return { database, connectRoles, sessions, preparedXacts };
}

/** One freeze-state gate; returns the observed database state (for its OID). */
async function gateFreezeState(
  q: Query, role: string, expected: { database: string; comment: string; oid?: string },
  quiescence: boolean, report: Report,
): Promise<FreezeDatabaseState | undefined> {
  const obs = await observeFreeze(q);
  const judgement = judgeFreezeState(obs, expected, { quiescence });
  const lines = [
    ...(obs.database ? [`${obs.database.name} oid ${obs.database.oid}`] : []),
    ...judgement.problems, ...judgement.warnings, ...judgement.info,
  ];
  const verdict = judgement.problems.length > 0 ? 'FAIL' : judgement.warnings.length > 0 ? 'WARN' : 'PASS';
  report.add(`promotion freeze — ${role} frozen${quiescence ? ' and quiescent' : ''} (AFLDB-ISSUE-250)`, verdict, lines);
  return obs.database;
}

async function gateFreezeDigest(q: Query, role: string, record: FreezeRecord, report: Report): Promise<void> {
  const observed = await readFreezeDigest(q);
  const problems = judgeFreezeDigest(record.tables, observed);
  report.add(`promotion freeze — ${role} holds exactly the frozen state F0 (AFLDB-ISSUE-250)`,
    problems.length === 0 ? 'PASS' : 'FAIL',
    problems.length === 0
      ? [`${record.tables.length} production-owned table(s) identical to the freeze record (digest ${record.digestSha256.slice(0, 16)}…)`]
      : [`${problems.length} table(s) changed since the freeze — a write reached the frozen database:`, ...problems]);
}

/** The live target (or the kept database after the swap) is the frozen one and holds F0. */
export async function gateFrozenTarget(
  q: Query, role: string, database: string, record: FreezeRecord, quiescence: boolean, report: Report,
): Promise<void> {
  await gateFreezeState(q, role, { database, comment: record.comment, oid: record.databaseOid }, quiescence, report);
  await gateFreezeDigest(q, role, record, report);
}

/** After the swap: the new live database is NOT the frozen one, carries no marker and is open. */
export async function gatePromotedLiveUnfrozen(q: Query, record: FreezeRecord, report: Report): Promise<void> {
  const obs = await observeFreeze(q);
  const db = obs.database;
  const problems: string[] = [];
  if (!db) problems.push('live database not found');
  else {
    if (db.oid === record.databaseOid) problems.push(`live ${db.name} is still the frozen database (oid ${db.oid}): the swap did not happen`);
    if (isFreezeMarkerComment(db.comment)) problems.push(`live ${db.name} carries a freeze marker`);
    if (!db.publicConnect) problems.push(`live ${db.name} refuses PUBLIC connections: the application could not start`);
  }
  report.add('promotion freeze — the promoted live database is the candidate, unfrozen (AFLDB-ISSUE-250)',
    problems.length === 0 ? 'PASS' : 'FAIL', problems.length === 0 ? [`${db!.name} oid ${db!.oid}`] : problems);
}

function concludeReport(report: Report, environment: Environment, phase: string): number {
  const failed = report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate);
  console.log(`\n${'='.repeat(78)}`);
  if (failed.length === 0) {
    console.log(`PROMOTION CHECK (${environment}/${phase}): PASS — ${report.results.length} gate(s) evaluated, none failed.`);
    return 0;
  }
  console.log(`PROMOTION CHECK (${environment}/${phase}): REFUSED — ${failed.length} gate(s) failed:`);
  for (const gate of failed) console.log(`  - ${gate}`);
  console.log('Do not proceed past this phase until every failed gate passes.');
  return 1;
}

/**
 * `--phase frozen`: the freeze is in place and nothing that could write is connected; then F0.
 * Quiescence is re-proven AFTER the digest is read, so a session that connected during the read
 * refuses the record. The record is written only when every gate passed.
 */
export async function runFrozenPhase(q: Query, opts: Options, report: Report): Promise<void> {
  const manifest = parseFreezeManifest(readOperatorFile(opts.freezeManifest!, '--freeze-manifest'), opts.environment);
  if (manifest.database !== opts.database) {
    throw new PromotionRefused(`The freeze manifest froze ${manifest.database}, not ${opts.database}.`);
  }
  const expected = { database: manifest.database, comment: manifest.comment };
  const state = await gateFreezeState(q, `target ${manifest.database}`, expected, true, report);
  if (report.failed || !state) return;
  const tables = await readFreezeDigest(q);
  const missing = tables.filter((t) => t.rows < 0).map((t) => t.table);
  if (missing.length > 0) {
    report.add('promotion freeze — digest', 'FAIL', [`contract table(s) missing from ${manifest.database}: ${missing.join(', ')}`]);
    return;
  }
  await gateFreezeState(q, `target ${manifest.database} (after the digest)`, { ...expected, oid: state.oid }, true, report);
  if (report.failed) return;
  const record = buildFreezeRecord({ manifest, databaseOid: state.oid, tables });
  writeOperatorFileAtomically(opts.freezeRecordOut!, `${JSON.stringify(record, null, 2)}\n`);
  report.add('Freeze record written', 'INFO', [
    opts.freezeRecordOut!,
    `database ${record.database} oid ${record.databaseOid}, token ${record.token}`,
    `F0: ${record.tables.length} table(s), ${record.tables.reduce((n, t) => n + t.rows, 0)} row(s), digest ${record.digestSha256}`,
    'Only now take the §4 backup.',
  ]);
}

/**
 * `--phase freeze-dump`: `afldb_restore_test` was restored by `restore-test.sh` from exactly
 * `--pre-cutover-dump` (the sha256 it recorded as the database comment) and holds exactly F0.
 */
export async function runFreezeDumpPhase(q: Query, opts: Options, record: FreezeRecord, dumpSha256: string, report: Report): Promise<void> {
  const [row] = await q(DATABASE_COMMENT_SQL);
  const recorded = parseRestoreTestComment(row?.comment);
  report.add('restore-test.sh restored exactly --pre-cutover-dump (AFLDB-ISSUE-250)',
    recorded === dumpSha256 ? 'PASS' : 'FAIL',
    recorded === null
      ? ['afldb_restore_test carries no restore-test.sh proof comment: run tools/maintenance/restore-test.sh "$PRE" (and let it pass) first']
      : [`restored dump sha256 ${recorded}`, `--pre-cutover-dump sha256 ${dumpSha256}`,
        ...(recorded === dumpSha256 ? [] : ['a different dump was restored — re-run restore-test.sh "$PRE"'])]);
  await gateFreezeDigest(q, `restored dump ${opts.database}`, record, report);
  if (report.failed) return;
  const proof = buildFreezeDumpProof({ record, dumpPath: opts.preCutoverDump!, dumpSha256 });
  writeOperatorFileAtomically(opts.freezeDumpProofOut!, `${JSON.stringify(proof, null, 2)}\n`);
  report.add('Freeze dump proof written', 'INFO', [opts.freezeDumpProofOut!, `${opts.preCutoverDump} sha256 ${dumpSha256} = F0`]);
}

export function printChecklist(): void {
  console.log('AFLDB-ISSUE-125 production promotion — acceptance checklist');
  console.log('(docs/production-promotion.md is the procedure; this is the list an operator ticks)\n');
  ACCEPTANCE_CHECKLIST.forEach((item, i) => console.log(`  [ ] ${String(i + 1).padStart(2)}. ${item}`));
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function loadEnv(): void {
  try {
    for (const line of readFileSync(join(PROJECT_ROOT, '.env'), 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const [key, ...rest] = trimmed.split('=');
      if (!process.env[key.trim()]) process.env[key.trim()] = rest.join('=').trim();
    }
  } catch { /* CI supplies the variables directly */ }
}

/** Lines listing at most `limit` rows, then a count of the rest. */
function listedRows(rows: readonly Row[], render: (row: Row) => string, limit = 50): string[] {
  const lines = rows.slice(0, limit).map(render);
  if (rows.length > limit) lines.push(`... and ${rows.length - limit} more`);
  return lines;
}

export const ADJUDICATION_REPLAY_GATE = 'data_issue adjudications replayed: no standing acceptance left unapplied (AFLDB-ISSUE-421)';

/**
 * AFLDB-ISSUE-421, review RP MED-2: every standing ledger acceptance that the replay would apply now is a skipped (or
 * not yet run) replay. `enforce` (`--phase adjudications`): FAIL while there is one. Otherwise (`--phase production`,
 * which runs before §8's replays): INFO, naming the step that must follow.
 */
export async function gateAdjudicationReplay(
  q: Query, present: readonly string[], database: string, enforce: boolean, report: Report,
): Promise<number> {
  if (!present.includes(ADJUDICATION_LEDGER)) {
    report.add(ADJUDICATION_REPLAY_GATE, enforce ? 'FAIL' : 'INFO',
      [`public.${ADJUDICATION_LEDGER} is absent (migration 120 not applied?); the replay cannot be proven.`]);
    return 0;
  }
  const rows = await q(REPLAYABLE_ACCEPTANCES_SQL);
  const lines = listedRows(rows, (r) =>
    `ledger ${String(r.adjudicationId)} ${String(r.issueType)} ${String(r.subjectKey)} -> open issue ${String(r.issueId)}`);
  const step = `run, as the import role: node --import tsx ${REPLAY_TOOL} --expect-database ${database} (dry run), then --apply `
    + '(docs/production-promotion.md section 8 step 1), then npm run db:promotion:check -- --phase adjudications';
  if (rows.length === 0) {
    report.add(ADJUDICATION_REPLAY_GATE, 'PASS', ['no standing acceptance is replayable but unapplied']);
  } else if (enforce) {
    report.add(ADJUDICATION_REPLAY_GATE, 'FAIL', [
      `${rows.length} standing acceptance(s) are replayable but not applied: the discrepancy replay was skipped.`,
      ...lines, step]);
  } else {
    report.add(ADJUDICATION_REPLAY_GATE, 'INFO', [
      `${rows.length} standing acceptance(s) await the post-promotion replay (expected here: it runs after the players `
        + 'override replay).', step]);
  }
  return rows.length;
}

const INTERNAL_CONFLICT_REMEDY = 'First export them and record a disposition for each with i426-preserve.sh '
  + '(docs/production-promotion.md section 3, AFLDB-ISSUE-426): `verify`, then `check` exit 0.';
export const UNLEDGERED_RESOLUTIONS_GATE =
  'unledgered human data_issues resolutions a promotion would lose (AFLDB-ISSUE-421 residual)';

/**
 * AFLDB-ISSUE-421, review RP MED-3, `--phase pre-cutover` on the live target: the resolved `unlinked_player_with_games`,
 * `dob_conflict` and (AFLDB-ISSUE-426) `dob_internal_conflict` rows carrying a human decision but no ledger link. The
 * promotion keeps the rebuilt data_issues, so each one is LOST (the writers file the first two open again; the canonical
 * rebuild never files `dob_internal_conflict` at all). FAIL while any exist unless the owner's acknowledged count is
 * passed (`--acknowledge-unledgered-resolutions <n>`, exact); the rows are listed either way. The remedy before the
 * freeze for the first two types is to re-accept each through /admin/player-links/discrepancies, which records it in
 * the ledger. A `dob_internal_conflict` row cannot be re-accepted under ledger 120 (the ledger has no such type and the
 * page shows it read-only): it is exported and disposed of (i426-preserve.sh), then acknowledged by the owner.
 */
export async function gateUnledgeredResolutions(
  q: Query, present: readonly string[], acknowledged: number | undefined, report: Report,
): Promise<number> {
  if (!present.includes('data_issues')) {
    report.add(UNLEDGERED_RESOLUTIONS_GATE, 'INFO', ['public.data_issues is absent: nothing to lose.']);
    return 0;
  }
  const rows = await q(UNLEDGERED_RESOLUTIONS_SQL);
  const lines = listedRows(rows, (r) =>
    `${String(r.issueType)} issue ${String(r.issueId)} (${String(r.subject)}): ${JSON.stringify(String(r.resolutionStart))}`);
  if (rows.length === 0) {
    report.add(UNLEDGERED_RESOLUTIONS_GATE, 'PASS', ['0 rows: every human resolution of the player-discrepancy types is in the ledger']);
  } else if (acknowledged === rows.length) {
    report.add(UNLEDGERED_RESOLUTIONS_GATE, 'WARN', [
      `${rows.length} row(s), acknowledged by the owner as an accepted loss (--acknowledge-unledgered-resolutions ${acknowledged}):`,
      ...lines]);
  } else {
    const internal = rows.filter((r) => String(r.issueType) === DOB_INTERNAL_ISSUE_TYPE).length;
    const acknowledge = `--acknowledge-unledgered-resolutions ${rows.length}`;
    const remedy = internal === 0
      ? ['Re-accept each through /admin/player-links/discrepancies before the freeze (it records the decision in the '
        + `ledger), or the owner records them as an accepted loss and the check is re-run with ${acknowledge}.`]
      : internal === rows.length
        ? [`None of these can be re-accepted: a ${DOB_INTERNAL_ISSUE_TYPE} row has no ledger type under migration 120 `
          + `(the discrepancies page shows it read-only). ${INTERNAL_CONFLICT_REMEDY} Only then does the owner acknowledge `
          + `them, and the check is re-run with ${acknowledge}.`]
        : ['Re-accept each unlinked_player_with_games / dob_conflict row through /admin/player-links/discrepancies '
          + 'before the freeze (it records the decision in the ledger) and re-run the check. '
          + `The ${internal} ${DOB_INTERNAL_ISSUE_TYPE} row(s) cannot be re-accepted under migration 120 (no ledger `
          + `type; the page shows them read-only). ${INTERNAL_CONFLICT_REMEDY} Only then does the owner acknowledge those, `
          + `and the check is re-run with the count it then lists (${acknowledge} if nothing is re-accepted).`];
    report.add(UNLEDGERED_RESOLUTIONS_GATE, 'FAIL', [
      `${rows.length} row(s) carry a human resolution and no ledger link; the promotion would lose each one`
        + (acknowledged === undefined ? '.' : ` (acknowledged count ${acknowledged} does not match).`),
      ...lines,
      ...remedy]);
  }
  return rows.length;
}

/** AFLDB-ISSUE-426: every `dob_internal_conflict` row, open, resolved or reopened. READ-ONLY; one row of three counts. */
export const INTERNAL_CONFLICT_ROWS_SQL = `
  SELECT count(*) FILTER (WHERE resolved_at IS NULL)::int AS open,
         count(*) FILTER (WHERE resolved_at IS NOT NULL)::int AS resolved,
         count(*) FILTER (WHERE resolved_at IS NOT NULL AND coalesce(details ? 'reopened', false))::int AS reopened
    FROM data_issues WHERE issue_type = '${DOB_INTERNAL_ISSUE_TYPE}'`;
export const INTERNAL_CONFLICT_ROWS_GATE = `${DOB_INTERNAL_ISSUE_TYPE} rows this promotion removes (AFLDB-ISSUE-426)`;

/**
 * AFLDB-ISSUE-426, `--phase pre-cutover` on the live target: the promotion removes EVERY `dob_internal_conflict` row and
 * the rebuild files none, but the residual-loss gate above counts only unreopened resolutions. Reported, never refused:
 * a WARN names the counts and the preservation export (docs/production-promotion.md section 3), which must already exist.
 */
export async function gateInternalConflictRows(q: Query, present: readonly string[], report: Report): Promise<number> {
  if (!present.includes('data_issues')) return 0;
  const [row] = await q(INTERNAL_CONFLICT_ROWS_SQL);
  const [open, resolved, reopened] = [Number(row?.open), Number(row?.resolved), Number(row?.reopened)];
  if (![open, resolved, reopened].every(Number.isInteger)) throw new PromotionRefused(`${INTERNAL_CONFLICT_ROWS_GATE}: the count could not be read.`);
  if (open + resolved === 0) {
    report.add(INTERNAL_CONFLICT_ROWS_GATE, 'PASS', ['0 rows: nothing of this type to preserve']);
  } else {
    report.add(INTERNAL_CONFLICT_ROWS_GATE, 'WARN', [
      `open ${open}, resolved ${resolved} (of which reopened ${reopened}): none survives the promotion, and the rebuild never files the type.`,
      'Continue only with a verified preservation export of these rows and, for the resolved ones, a disposition sheet that passes `check` (docs/production-promotion.md section 3, AFLDB-ISSUE-426).']);
  }
  return open + resolved;
}

async function openReadOnly(dsn: string, name: string): Promise<{ q: Query; end: () => Promise<void> }> {
  const postgres = (await import('postgres')).default;
  const sql = postgres(dsn, { max: 1, onnotice: () => {}, connection: { application_name: `afldb-promotion-check:${name}` } });
  const q: Query = (text, params) => sql.unsafe(text, (params ?? []) as never[]).then((rows) => rows as unknown as Row[]);
  await q(READ_ONLY_SQL);
  return { q, end: () => sql.end({ timeout: 5 }) };
}

/**
 * AFLDB-ISSUE-238 §5: run `run` with the correction CLI's own Q2 reader over a postgres.js
 * `read only` TRANSACTION on `dsn`, on a connection built exactly as `openReadOnly` builds its own
 * (same options, same session read-only default). Opened only when the target holds a net-corrected
 * provider; the callback must not catch inside the transaction.
 */
export async function withCorrectionSatisfactionReader<T>(
  dsn: string, name: string, run: (reader: CorrectionSatisfactionReader) => Promise<T>,
): Promise<T> {
  const postgres = (await import('postgres')).default;
  const sql = postgres(dsn, { max: 1, onnotice: () => {}, connection: { application_name: `afldb-promotion-check:${name}` } });
  try {
    await sql.unsafe(READ_ONLY_SQL);
    return (await sql.begin('read only', (tx) => run(dbCorrectionSatisfactionReader(tx)))) as unknown as T;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/**
 * AFLDB-ISSUE-238 §9.1 (CPC at `--phase restored`): the same connection and `read only` transaction
 * as `withCorrectionSatisfactionReader`, handed to `run` as the raw postgres.js transaction. Opened
 * only when the target holds a net-corrected provider; `run` must not swallow an error inside it.
 */
export async function withReadOnlyTransaction<T>(
  dsn: string, name: string, run: (tx: TransactionSql) => Promise<T>,
): Promise<T> {
  const postgres = (await import('postgres')).default;
  const sql = postgres(dsn, { max: 1, onnotice: () => {}, connection: { application_name: `afldb-promotion-check:${name}` } });
  try {
    await sql.unsafe(READ_ONLY_SQL);
    return (await sql.begin('read only', (tx) => run(tx))) as unknown as T;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/**
 * `--phase restored`'s two trusted outputs, written after every gate of the run (F-L4-4, F-L4-5):
 *
 * - `--afl-api-supersede-out`: written ONLY when no gate failed. A refused run leaves no file
 *   that could be mistaken for an approved E_promotion — it says so instead.
 * - `--afl-api-dev-regeneration-out` (DEV): written only when the run's failures are exactly
 *   G3 hard losses of `afl_api_stat_vector_season` rows (`aflApiDevRegenerationProposal`).
 */
export function publishRestoredAflApiFiles(
  opts: Options, overlap: AflApiOverlapResult, report: Report,
  /** AFLDB-ISSUE-238: CPC's `C_promotion` inputs; undefined for a zero-corrected target (the v3 file is then the zero shape). */
  corrected?: AflApiCorrectedInputs,
): void {
  const names = { environment: opts.environment, candidateDatabase: opts.database!, targetDatabase: opts.oldDatabase! };
  const failedGates = report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate);
  if (opts.aflApiSupersedeOut) {
    if (failedGates.length > 0) {
      report.add('afl_api E_promotion file NOT written', 'INFO', [
        `${opts.aflApiSupersedeOut} was not created: ${failedGates.length} gate(s) of this run failed, `
        + 'and only a fully passing --phase restored may hand E_promotion to the post-swap replay.',
      ]);
    } else {
      const file = aflApiSupersedeFileFor(overlap, names, corrected ?? {});
      writeOperatorFileAtomically(opts.aflApiSupersedeOut, `${JSON.stringify(file, null, 2)}
`);
      report.add('afl_api E_promotion file written', 'INFO', [
        opts.aflApiSupersedeOut,
        `expectedSupersedes: {${file.expectedSupersedes.join(', ') || 'empty'}}`,
        ...(file.correctedReplays.length > 0
          ? [`correctedReplays (C_promotion): {${file.correctedReplays.map((r) => r.externalId).join(', ')}}`]
          : []),
        `bound to candidate ${file.candidateDatabase} (${file.candidateImporterRowCount} importer rows, ${file.candidateImporterSha256}) `
        + `and target ${file.targetDatabase} ledger (${file.targetLedgerRowCount} rows, ${file.targetLedgerSha256})`,
        `payloadSha256: ${file.payloadSha256}`,
      ]);
    }
  }
  if (opts.aflApiDevRegenerationOut) {
    if (!overlap.g3Grades.some((g) => g.outcome === 'FAIL')) {
      report.add('afl_api DEV regeneration classification NOT generated', 'INFO', [
        `${opts.aflApiDevRegenerationOut} was not created: G3 reports no hard loss, so the exception is not needed.`,
      ]);
      return;
    }
    const proposal = aflApiDevRegenerationProposal({
      failedGates, overlap, names, season: opts.aflApiRegenerationSeason!,
      reason: opts.aflApiRegenerationReason!, reacquisitionPlan: opts.aflApiRegenerationPlan!,
    });
    if ('refusals' in proposal) {
      report.add('afl_api DEV regeneration classification NOT generated', 'FAIL', [...proposal.refusals]);
      return;
    }
    writeOperatorFileAtomically(opts.aflApiDevRegenerationOut, `${JSON.stringify(proposal.classification, null, 2)}
`);
    report.add('afl_api DEV regeneration classification proposed', 'INFO', [
      opts.aflApiDevRegenerationOut,
      `${proposal.classification.entries.length} afl_api_stat_vector_season hard loss(es): ${proposal.classification.entries.map((e) => e.externalId).join(', ')}`,
      `payloadSha256: ${proposal.classification.payloadSha256}`,
      'A PROPOSAL, not an approval: re-run --phase restored with --afl-api-dev-regeneration <this file>.',
    ]);
  }
}

async function main(): Promise<number> {
  const opts = parseArgs(process.argv.slice(2));
  // AFLDB-ISSUE-143. Refuse before anything else if the contract's own invariants do not
  // hold — in particular, a historical-only declaration that the plan would still reinstate.
  assertContractCoherent();

  if (opts.checklist) { printChecklist(); return 0; }
  if (opts.freezePlan) {
    const written = writeFreezePlan(opts);
    console.log(`AFLDB-ISSUE-250 promotion freeze plan written for ${opts.database} (--environment ${opts.environment}; `
      + 'nothing executed, no database contacted):');
    for (const path of written) console.log(`  ${path}`);
    console.log('\nOrder: stop afldb and every afldb-settle-* timer/service -> promotion-freeze.sql -> promotion-terminate.sql '
      + '-> --phase frozen. Run each .sql as postgres on the postgres database. Read every file first.');
    return 0;
  }
  if (opts.unfreezeRecovery) {
    const path = writeUnfreezeRecovery(opts);
    console.log(`AFLDB-ISSUE-250 recovery release written (nothing executed): ${path}`);
    console.log('It releases the freeze only if the live database still carries exactly this token\'s marker.');
    return 0;
  }
  if (opts.plan) {
    const freeze = opts.freezeRecord ? await freezeBindingFor(opts) : undefined;
    const written = writePlan(opts, freeze);
    console.log(`AFLDB-ISSUE-125 promotion plan written for --environment ${opts.environment} `
      + '(nothing executed, no database contacted):');
    for (const path of written) console.log(`  ${path}`);
    if (freeze) {
      console.log(`\nAFLDB-ISSUE-250 — freeze-bound (token ${freeze.token}): the swap and rollback refuse an unfrozen `
        + `target, and the transcript re-checks the dump's sha256 ${freeze.dumpSha256} before restoring from it.`);
    }
    const withheld = historicalOnlyTables(opts.environment);
    if (withheld.length > 0) {
      console.log(`\nAFLDB-ISSUE-143 — ${withheld.length} table(s) are INTENTIONALLY NOT reinstated `
        + `under --environment ${opts.environment}. They are truncated in the candidate, given no `
        + 'pg_restore line, expected to read 0 rows at --phase candidate, and named in the '
        + 'database.promoted marker. Every row survives in the pre-cutover dump and the retained '
        + 'pre-rebuild database:');
      for (const { table, disposition } of withheld) {
        console.log(`  public.${table.name} — ${disposition.decidedBy}`);
        console.log(`      ${disposition.summary}`);
      }
    }
    console.log('\nRead every file before running it. The .sh is a transcript to follow, not a script to pipe.');
    return 0;
  }

  loadEnv();
  const baseDsn = process.env[opts.dsnEnv];
  if (!baseDsn) throw new PromotionRefused(`${opts.dsnEnv} is not set.`);

  // AFLDB-ISSUE-250: read from the postgres database — never from a target by name, which may be
  // absent mid-recovery. pg_database and the database comments are shared catalogs.
  if (opts.freezeStatus) {
    const conn = await openReadOnly(withDatabase(baseDsn, 'postgres'), 'freeze-status');
    try {
      const rows = (await conn.q(FREEZE_STATUS_SQL)).map((r) => ({
        oid: String(r.oid), name: String(r.name),
        comment: r.comment === null || r.comment === undefined ? null : String(r.comment),
        publicConnect: Boolean(r.publicConnect),
      }));
      console.log(`AFLDB-ISSUE-250 promotion freeze status — environment '${opts.environment}' (READ-ONLY)`);
      for (const line of describeFreezeStatus(rows, opts.environment)) console.log(`  ${line}`);
    } finally {
      await conn.end();
    }
    return 0;
  }

  const dsn = withDatabase(baseDsn, opts.database!);
  const phase = opts.phase!;

  const names = environmentNames(opts.environment);
  console.log(`AFLDB-ISSUE-125 promotion check — environment '${opts.environment}' (live ${names.live}), phase '${phase}'`);
  console.log(`  mode      : READ-ONLY (server-enforced), no DDL, no DML, no restore path`);
  console.log(`  target    : ${opts.database} via ${opts.dsnEnv} (database name replaced; DSN host/role unchanged: ${databaseOf(baseDsn)} -> ${opts.database})`);

  // AFLDB-ISSUE-237 §6.3 — a narrow, standalone read-only phase, never folded into the
  // standard gate pipeline every other phase shares below (identity/classification/staging/
  // migration/fixtures/super-admin/inventory/privileges gates do not apply to it).
  if (phase === 'dev-regeneration-census') {
    // parseArgs already refuses this phase without --afl-api-dev-regeneration.
    const report = new Report();
    const conn = await openReadOnly(dsn, phase);
    try {
      await gateIdentity(conn.q, opts.database!, report);
      await runAflApiDevRegenerationCensus(conn.q, opts.database!, opts.aflApiDevRegeneration!, report);
    } finally {
      await conn.end();
    }
    const failed = report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate);
    console.log(`\n${'='.repeat(78)}`);
    if (failed.length === 0) {
      console.log(`PROMOTION CHECK (${opts.environment}/${phase}): PASS — ${report.results.length} gate(s) evaluated, none failed.`);
      return 0;
    }
    console.log(`PROMOTION CHECK (${opts.environment}/${phase}): REFUSED — ${failed.length} gate(s) failed:`);
    for (const gate of failed) console.log(`  - ${gate}`);
    return 1;
  }

  // AFLDB-ISSUE-421 (review RP MED-2) — the standalone post-replay phase on the live database.
  if (phase === 'adjudications') {
    const report = new Report();
    const conn = await openReadOnly(dsn, phase);
    try {
      await gateIdentity(conn.q, opts.database!, report);
      await gateMigrationParity(conn.q, report);
      const present = (await conn.q(`SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                                      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')`)).map((r) => String(r.name));
      await gateAdjudicationReplay(conn.q, present, opts.database!, true, report);
    } finally {
      await conn.end();
    }
    return concludeReport(report, opts.environment, phase);
  }

  // AFLDB-ISSUE-250 — the two standalone freeze phases.
  if (phase === 'frozen' || phase === 'freeze-dump') {
    const out = phase === 'frozen' ? opts.freezeRecordOut! : opts.freezeDumpProofOut!;
    if (existsSync(out)) throw new PromotionRefused(`${out} already exists; refusing to overwrite.`);
    const record = phase === 'freeze-dump' ? readFreezeRecordFile(opts.freezeRecord!, opts.environment) : undefined;
    // Hash before the database is read: the proof binds the file as it is now.
    const dumpSha256 = phase === 'freeze-dump' ? await sha256File(opts.preCutoverDump!) : '';
    const report = new Report();
    const conn = await openReadOnly(dsn, phase);
    try {
      await gateIdentity(conn.q, opts.database!, report);
      if (phase === 'frozen') await runFrozenPhase(conn.q, opts, report);
      else await runFreezeDumpPhase(conn.q, opts, record!, dumpSha256, report);
    } finally {
      await conn.end();
    }
    return concludeReport(report, opts.environment, phase);
  }

  // AFLDB-ISSUE-233 D-233-3: the completed-season scope every phase that reads the live target
  // judges, from the tracked documents, before any database is opened.
  const ownershipScope = AFL_API_OWNERSHIP_PHASES.includes(phase) ? promotionOwnershipCensusScope() : undefined;

  // AFLDB-ISSUE-252 — the standalone target dependency phase: manifest A before the freeze, or
  // B under it, with the frozen re-check when a source proof is given. Files are refused first.
  if (phase === 'dependencies') {
    if (existsSync(opts.dependenciesOut!)) throw new PromotionRefused(`${opts.dependenciesOut} already exists; refusing to overwrite.`);
    const record = opts.freezeRecord ? readFreezeRecordFile(opts.freezeRecord, opts.environment) : undefined;
    const proof = opts.sourceDependencyProof ? readSourceDependencyProofFile(opts) : undefined;
    const report = new Report();
    const conn = await openReadOnly(dsn, phase);
    try {
      await gateIdentity(conn.q, opts.database!, report);
      // AFLDB-ISSUE-233 D-233-3, the earliest refusal: manifest A is the first read of the live
      // target, before the preparation, the freeze and the backup. A FAIL here means no manifest
      // is written (runDependenciesPhase writes only on a report with no failure), so --phase
      // source, which requires it, cannot run either.
      await gateAflApiOwnership(conn.q, `target ${opts.database}`, opts.database!, ownershipScope!, report);
      await runDependenciesPhase(conn.q, opts, report, record, proof);
    } finally {
      await conn.end();
    }
    return concludeReport(report, opts.environment, phase);
  }

  // AFLDB-ISSUE-237: refuse a bad operator file, or an output that already exists, before any
  // database is opened.
  const boundSupersede = phase === 'candidate' ? readAflApiSupersedeFile(opts.aflApiSupersedeIn!) : undefined;
  // AFLDB-ISSUE-250: under a freeze, the record every target read is judged against.
  const freezeRecord = opts.freezeRecord ? readFreezeRecordFile(opts.freezeRecord, opts.environment) : undefined;
  // AFLDB-ISSUE-252: the source gate's manifest and preparation record; the frozen re-check's proof.
  const sourceInputs = phase === 'source' ? readSourceDependencyInputs(opts) : undefined;
  const boundProof = phase === 'pre-cutover' && opts.sourceDependencyProof ? readSourceDependencyProofFile(opts) : undefined;
  for (const out of [opts.aflApiSupersedeOut, opts.aflApiDevRegenerationOut, opts.lineageRemapOut, opts.sourceDependencyProofOut]) {
    if (out && existsSync(out)) throw new PromotionRefused(`${out} already exists; refusing to overwrite.`);
  }

  const report = new Report();
  const conn = await openReadOnly(dsn, phase);
  let old: { q: Query; end: () => Promise<void> } | undefined;
  let frozenSide: { q: Query; end: () => Promise<void> } | undefined;
  let aflApiOverlap: AflApiOverlapResult | undefined;
  let aflApiCorrected: AflApiCorrectedInputs | undefined; // AFLDB-ISSUE-238 CPC output; undefined when zero-corrected or refused
  let lineageRemap: string | undefined;
  let sourceGate: SourceDependencyGateResult | undefined;
  try {
    await gateIdentity(conn.q, opts.database!, report);
    const { present } = await gateClassification(conn.q, report);
    await gateStagingLeftover(conn.q, report);
    await gateMigrationParity(conn.q, report);
    if (opts.expectFingerprint) await gateFingerprint(conn.q, opts.expectFingerprint, report);
    const fixtures = await gateFixtureIdentities(
      conn.q, present, phase, opts.environment, opts.allowFixtureIdentities, report);
    const superAdmins = await gateSuperAdmin(
      conn.q, present, phase, opts.environment, opts.expectSuperAdmin, report);
    const counts = await gateInventory(conn.q, present, opts.environment, report);
    if (phase === 'pre-cutover') gateStagedSourceRows(counts, opts.environment, report);
    await gatePrivileges(conn.q, present, phase === 'candidate' || phase === 'production', report);

    // AFLDB-ISSUE-249: the rebuilt first-kick-goal family, by identity. The source (A3) and
    // the candidate (C2) are refused unless they hold exactly the tracked manifest's set; the
    // promoted database is re-read at `production`; `restored` (below) adds the target
    // comparison. At `pre-cutover` the target's own set is reported, not judged.
    if (phase === 'source' || phase === 'candidate' || phase === 'production') {
      await gateFirstKickGoalIdentities({ q: conn.q, role: `${phase} ${opts.database}` }, present, report);
    }
    if (phase === 'pre-cutover') {
      await gateFirstKickGoalIdentities({ q: conn.q, role: `target ${opts.database}` }, present, report,
        { informational: true });
    }

    // AFLDB-ISSUE-238 S6-D2, before any other ISSUE-238 work of the phase (pre-cutover and
    // restored evaluate theirs in their own blocks below, where their database is open):
    // - candidate: the reinstated candidate ledger's net-corrected count, or the supplied E_promotion
    //   artefact's correctedReplays when larger;
    // - production: the promoted live database's net-corrected count.
    if (phase === 'candidate') {
      assertCorrectedPromotionAllowed({
        environment: opts.environment, phase, freezeRecordSupplied: Boolean(freezeRecord), role: `candidate ${opts.database}`,
        correctedCount: Math.max(
          netCorrectedEntries(await readAflApiLedgerRows(conn.q)).length, boundSupersede!.correctedReplays.length),
      });
    }
    if (phase === 'production') {
      assertCorrectedPromotionAllowed({
        environment: opts.environment, phase, freezeRecordSupplied: Boolean(freezeRecord), role: `promoted live ${opts.database}`,
        correctedCount: netCorrectedEntries(await readAflApiLedgerRows(conn.q)).length,
      });
    }

    // AFLDB-ISSUE-237: source = SOURCE lineage (no human authority); candidate = after the
    // plan reinstated the TARGET's ledger, which must be exactly the one G2 graded (F-L4-3).
    if (phase === 'source') await gateAflApiG1(conn.q, report);
    // AFLDB-ISSUE-252: the prepared source against the target's dependency manifest.
    if (sourceInputs) sourceGate = await gateSourceDependencies(conn.q, sourceInputs, report);
    if (phase === 'candidate') {
      await gateAflApiCandidateAfterReinstate(conn.q, boundSupersede!, {
        environment: opts.environment, candidateDatabase: opts.database!, targetDatabase: names.live,
      }, report);
      // AFLDB-ISSUE-238 §7.5 CRV, per provider (identity row, bound replay batch, Q2), on its own
      // `read only` transaction; opened only when C_promotion is non-empty (zero-corrected: none).
      if (boundSupersede!.correctedReplays.length > 0) {
        await withCorrectionSatisfactionReader(dsn, `corrected-replay-verification:${opts.database}`,
          (reader) => gateAflApiCorrectedReplayVerification(reader, boundSupersede!.correctedReplays, boundSupersede!.pendingD15Providers, report));
      }
      // A4.2/A4.3 again, over the target's data_overrides as the plan actually reinstated them and
      // the candidate identities as step 2c actually converged them (AFLDB-ISSUE-242): nothing is
      // planned here, so a token 2c did not converge is the unchanged A4.2 STOP.
      await gateOverrideReplayTargets({ overrides: conn.q, candidate: conn.q }, {
        overrides: `candidate ${opts.database} (the target's reinstated data_overrides)`, candidate: `candidate ${opts.database}`,
      }, report);
    }
    let aflApiTargetCensus: Snapshot['aflApiTargetCensus'];
    if (phase === 'pre-cutover') {
      // AFLDB-ISSUE-238 S6-D2: the live target's net-corrected set decides, first, whether this
      // promotion may proceed at all (a missing freeze record is learned here, before a candidate is restored).
      const targetCorrected = netCorrectedEntries(await readAflApiLedgerRows(conn.q));
      assertCorrectedPromotionAllowed({
        environment: opts.environment, phase, freezeRecordSupplied: Boolean(freezeRecord),
        role: `target ${opts.database}`, correctedCount: targetCorrected.length,
      });
      await gateAflApiRebuildMarker([{ role: `target ${opts.database}`, q: conn.q }], report);
      aflApiTargetCensus = await gateAflApiPreCutoverCensus(conn.q, report);
      // AFLDB-ISSUE-238 §5: CORRECTION SATISFACTION for every net-corrected provider, on its own
      // read-only transaction; opened only when there is one (zero-corrected: no extra connection).
      if (targetCorrected.length > 0) {
        await withCorrectionSatisfactionReader(dsn, `corrected-census:${opts.database}`,
          (reader) => gateAflApiCorrectedCensus(reader, targetCorrected, report));
      }
      if (freezeRecord) {
        await gateFrozenTarget(conn.q, `target ${opts.database}`, opts.database!, freezeRecord, true, report);
      }
      // AFLDB-ISSUE-233 D-233-3, the definitive freeze-bound check (frozen under PROD): read here,
      // not from manifest A, so ownership that appeared after any earlier phase is caught.
      await gateAflApiOwnership(conn.q, `target ${opts.database}`, opts.database!, ownershipScope!, report);
      // AFLDB-ISSUE-252: the frozen dependency set, re-derived here, must be the one the source proved.
      if (boundProof) await gateFrozenDependencyRecheck(conn.q, opts, boundProof, report, freezeRecord);
    }
    // AFLDB-ISSUE-421 (review RP MED-3): the human resolutions this promotion would lose, listed; refused unless the
    // owner's exact count is acknowledged. (MED-2) At production the unapplied acceptances are reported; the enforcing
    // check is --phase adjudications, after section 8's replays.
    if (phase === 'pre-cutover') {
      await gateUnledgeredResolutions(conn.q, present, opts.acknowledgeUnledgeredResolutions, report);
      await gateInternalConflictRows(conn.q, present, report);
    }
    if (phase === 'production') {
      await gateAdjudicationReplay(conn.q, present, opts.database!, false, report);
    }

    if (phase === 'restored') {
      old = await openReadOnly(withDatabase(baseDsn, opts.oldDatabase!), 'old');
      const oldName = String((await old.q('SELECT current_database() AS d'))[0]?.d);
      if (oldName !== opts.oldDatabase) throw new PromotionRefused(`Old database connection landed on '${oldName}', not '${opts.oldDatabase}'.`);
      // AFLDB-ISSUE-238 S6-D2: the target (old) ledger's net-corrected set, before any other
      // ISSUE-238 work of this phase (G2/G3, the supersede artefact).
      assertCorrectedPromotionAllowed({
        environment: opts.environment, phase, freezeRecordSupplied: Boolean(freezeRecord),
        role: `target ${opts.oldDatabase}`, correctedCount: netCorrectedEntries(await readAflApiLedgerRows(old.q)).length,
      });
      if (freezeRecord) {
        await gateFrozenTarget(old.q, `target ${opts.oldDatabase}`, opts.oldDatabase!, freezeRecord, true, report);
      }
      // AFLDB-ISSUE-233 D-233-3: the TARGET (old.q), never the candidate, before any reinstatement.
      await gateAflApiOwnership(old.q, `target ${opts.oldDatabase}`, opts.oldDatabase!, ownershipScope!, report);
      await gateDanglingReferences(conn.q, old.q, present, opts.environment, report);
      // AFLDB-ISSUE-249 (B4): the candidate against the manifest AND against the target it
      // replaces — a target that holds records and a candidate that does not is a STOP here,
      // before any reinstatement, dump or swap.
      await gateFirstKickGoalIdentities({ q: conn.q, role: `candidate ${opts.database}` }, present, report,
        { target: { q: old.q, role: `target ${opts.oldDatabase}` } });
      // A4.2/A4.3: the target's data_overrides against the candidate the replay will run on,
      // as it will stand after the AFLDB-ISSUE-242 convergence planned here from the target's
      // identities. Planned BEFORE the lineage gate, whose remap file carries it (step 2c).
      const replay = await gateOverrideReplayTargets({ overrides: old.q, candidate: conn.q }, {
        overrides: `target ${opts.oldDatabase}`, candidate: `candidate ${opts.database}`,
      }, report, { target: old.q, role: `target ${opts.oldDatabase}` });
      lineageRemap = await gateLineageIdentity(
        conn.q, old.q, present, opts.lineageRemapOut,
        opts.database!, opts.oldDatabase!, opts.environment, report, replay.convergence.entries);
      await gateAflApiRebuildMarker([
        { role: `candidate ${opts.database}`, q: conn.q }, { role: `target ${opts.oldDatabase}`, q: old.q },
      ], report);
      // AFLDB-ISSUE-238 §9.1 CPC (predict; nothing is replayed or written): every net-corrected
      // provider of the TARGET is classified against the CANDIDATE on its own `read only` transaction,
      // opened only when there is one (zero-corrected: no extra connection, and the empty set below).
      const cpcLedgerRows = await readAflApiLedgerRows(old.q);
      const cpcEntries = netCorrectedCorrectionEntries(cpcLedgerRows);
      const cpcResults = cpcEntries.length === 0 ? [] : await runAflApiCorrectedPredict(
        dsn, `corrected-predict:${opts.database}`, cpcEntries, targetHumanProvidersOf(cpcLedgerRows));
      // F-L4-2: importer rows from the CANDIDATE, the human ledger from the TARGET.
      aflApiOverlap = await gateAflApiOverlap(
        { candidate: conn.q, target: old.q },
        { candidateDatabase: opts.database!, targetDatabase: opts.oldDatabase! },
        opts.environment, opts.aflApiDevRegeneration, report, cpcPassSet(cpcResults));
      // CPC's verdict needs E_promotion (C_promotion must be disjoint from it), so it follows G2.
      if (cpcEntries.length > 0) {
        aflApiCorrected = gateAflApiCorrectedPredict({
          entries: cpcEntries, results: cpcResults, ePromotion: aflApiOverlap.ePromotion,
          targetLedgerRows: cpcLedgerRows, graded: aflApiOverlap.ledgerState,
        }, report);
      }
    }
    if (opts.compare) gateCompare(opts.compare, counts, opts.environment, report);

    // AFLDB-ISSUE-250. `candidate` is the last gate before the swap: the live target must still be
    // frozen, quiescent and hold exactly F0. `production` runs after the swap and BEFORE the
    // application starts: the database the swap renamed aside, found by OID, must still hold
    // exactly F0 — any write that reached it after the freeze, the last-check-to-swap gap
    // included, refuses acceptance — and the promoted live database must be the candidate.
    // AFLDB-ISSUE-233 D-233-3: `candidate` always reads the live target (frozen or not), the last
    // read before the swap; `production` re-reads the kept database, which closes the
    // last-check-to-swap gap exactly as F0 does: a refusal there is the §10 rollback, which
    // returns that untouched database to the live name.
    if (phase === 'candidate') {
      frozenSide = await openReadOnly(withDatabase(baseDsn, names.live), 'live');
      if (freezeRecord) {
        await gateFrozenTarget(frozenSide.q, `live target ${names.live}`, names.live, freezeRecord, true, report);
      }
      await gateAflApiOwnership(frozenSide.q, `live target ${names.live}`, names.live, ownershipScope!, report);
    }
    if (freezeRecord && phase === 'production') {
      frozenSide = await openReadOnly(withDatabase(baseDsn, opts.oldDatabase!), 'kept');
      await gateFrozenTarget(frozenSide.q, `kept ${opts.oldDatabase}`, opts.oldDatabase!, freezeRecord, false, report);
      await gateAflApiOwnership(frozenSide.q, `kept ${opts.oldDatabase}`, opts.oldDatabase!, ownershipScope!, report);
      await gatePromotedLiveUnfrozen(conn.q, freezeRecord, report);
    }

    if (opts.snapshot) {
      const snapshot: Snapshot = {
        issue: 'AFLDB-ISSUE-125', database: opts.database!, takenAt: new Date().toISOString(),
        counts, superAdmins, fixtureRows: fixtures, aflApiTargetCensus,
      };
      if (existsSync(opts.snapshot)) throw new PromotionRefused(`${opts.snapshot} already exists; refusing to overwrite a snapshot.`);
      writeFileSync(opts.snapshot, `${JSON.stringify(snapshot, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      report.add('Snapshot written', 'INFO', [opts.snapshot, 'row counts only — no row content, no identities, no secrets']);
    }
  } finally {
    await conn.end();
    if (old) await old.end();
    if (frozenSide) await frozenSide.end();
  }
  // F-L4-4: only now, with every gate of this run evaluated, may a trusted file be written.
  if (aflApiOverlap) publishRestoredAflApiFiles(opts, aflApiOverlap, report, aflApiCorrected);
  if (phase === 'restored') publishRestoredLineageRemap(opts.lineageRemapOut, lineageRemap, report);
  if (sourceInputs && sourceGate) publishSourceDependencyProof(opts, sourceInputs, sourceGate, report);

  const failed = report.results.filter((r) => r.verdict === 'FAIL').map((r) => r.gate);
  console.log(`\n${'='.repeat(78)}`);
  if (failed.length === 0) {
    console.log(`PROMOTION CHECK (${opts.environment}/${phase}): PASS — ${report.results.length} gate(s) evaluated, none failed.`);
    return 0;
  }
  console.log(`PROMOTION CHECK (${opts.environment}/${phase}): REFUSED — ${failed.length} gate(s) failed:`);
  for (const gate of failed) console.log(`  - ${gate}`);
  console.log('Do not proceed past this phase until every failed gate passes.');
  return 1;
}

if (process.argv[1] && /promotion-check\.ts$/.test(process.argv[1])) {
  main()
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error instanceof PromotionRefused ? `REFUSED: ${error.message}` : error);
      process.exit(1);
    });
}
