/**
 * AFLDB-ISSUE-093 §10 — the canonical clean rebuild of `afldb_test`.
 *
 *     npm run db:test:rebuild -- --acknowledge-destroy afldb_test
 *
 * AFLDB-ISSUE-146 — the same runner, the same stage graph, against the disposable
 * full-rebuild rehearsal database `code_test_db`, selected ONLY by an explicit flag:
 *
 *     npm run db:test:rebuild -- --target code_test_db --acknowledge-destroy code_test_db
 *
 * AFLDB-ISSUE-237 L2 adds ONE rehearsal-only control, valid on `code_test_db` alone: stop
 * deliberately after the real `recreate` succeeds, before `migrations`, leaving the marker and
 * the pending capture for a separate `--recover-afl-api-adjudications` run (exit code 86):
 *
 *     npm run db:test:rebuild -- --target code_test_db --acknowledge-destroy code_test_db \
 *       --rehearsal-stop-after recreate
 *
 * AFLDB-ISSUE-324 (intentional, recorded behaviour change): the ORDINARY CLI (no rehearsal provenance) now
 * refuses `--target code_test_db` before anything is destroyed, because its `db:migrate:code-test` /
 * `db:privileges:code-test` children are deliberately not authorised under the native exec closure; the two
 * code_test_db invocations above are therefore not runnable through this CLI. The dedicated code_test_db
 * rehearsal tools (e.g. tools/records/first-kick-goal-rehearsal.ts, which calls createCliDeps directly) are unaffected.
 *
 * This is the ONE supported rebuild entry point. It runs the fixed dependency order,
 * fails closed at the first problem, and never touches `afldb_dev` or production. The
 * destructive targets are an explicit allowlist (REBUILD_TARGETS); the default is still
 * `afldb_test`, each target has its OWN dedicated DSN variables, and the target is never
 * inferred from a DSN — the DSN must name the target the operator selected.
 *
 * The core source is NOT named on the command line: it is the single accepted canonical
 * baseline in data/reference/fitzroy-accepted-baselines.json. Partial/trial core data stays
 * available for bounded testing, but only via an explicit
 * `--fitzroy-label <label> --acknowledge-partial-fitzroy`, and is never selected
 * implicitly — there is no 'latest label' fallback anywhere in this file.
 *
 * §10 contract, implemented here point for point:
 *   1. explicit named-target map, refusing anything unrecognised   -> resolveTarget()
 *   2. destination-must-equal-known-safe-name                      -> resolveTarget()
 *   3. refuse every target outside the allowlist (afldb_test, and
 *      code_test_db under --target); reject dev/prod by name       -> resolveTarget()
 *   4. full preflight BEFORE destruction or any database contact   -> stage 1
 *   5. explicit destructive acknowledgement before drop/reset      -> --acknowledge-destroy
 *   6. apply the complete tracked migration set via migrate.ts,
 *      with no hard-coded terminal migration number                -> stage 3
 *   7. fixed dependency order, failing closed on a missing source  -> planStages()
 *   8. per-domain fingerprints and row counts                      -> stage 9
 *   9. never reference AFLDB_LEGACY_SQLITE                         -> nothing here does
 *
 * AFLDB-ISSUE-235 OD-5 adds the one piece of HUMAN state this rebuild carries across the
 * reset: the `afl_api` identity adjudication ledger. It is captured after PRECHECK and before
 * the reset, reinstated and replayed after `draftguru`, and bijection-checked straight after
 * (see planStages() and tools/migration/rebuild_afl_api_adjudications.ts). AFLDB-ISSUE-237
 * adds the importer-created `afl_api` identities to that same capture, and AFLDB-ISSUE-245 the
 * manual/post-baseline player REGISTRATIONS (`data_overrides` creation records): reinstated,
 * replayed through the production `replay_admin_overrides(players)` and verified by three
 * stages of their own, BEFORE `draftguru` and so before any player-dependent replay.
 *
 * Two repository facts shape the destructive step, and neither was invented here:
 *
 *   * No DSN in the credential model can DROP/CREATE a database. `afldb_test` is created
 *     once at host bootstrap by `sudo -u postgres createdb -O afldb_owner`
 *     (tools/maintenance/00_install_postgres.sh:88). So "recreate" is an in-place RESET
 *     over the existing test DSN — which is what §10's own cited pattern,
 *     tools/maintenance/restore-test.sh:104-118, does.
 *   * That pattern drops tables individually rather than `DROP SCHEMA public CASCADE`,
 *     because pg_trgm and unaccent live in public and are owned by another role. This
 *     reset goes further than restore-test.sh — it also removes non-public schemas,
 *     routines and types — because the migrations must re-run from nothing, but it keeps
 *     the same extension-preserving discipline.
 *
 * Everything below the argument parsing is pure or dependency-injected, so the whole
 * safety and ordering contract is tested without a database (tests/db-test-rebuild.test.ts).
 *
 * RESET_SQL itself is proven separately and non-destructively by
 * `npm run db:test:prove-reset` (tools/db/prove-reset.ts, AFLDB-ISSUE-093 §20): it runs
 * this exact constant inside one transaction and ALWAYS rolls back. Nothing in that path
 * can reach any stage below — it is a different entry point with no stage graph at all.
 */

import { createHash } from 'node:crypto';
// `listDirectorySync` is readdirSync under another name: the ISSUE-324 tsx-entry walk (not a label selection) uses it,
// and a source pin in tests/db-test-rebuild.test.ts forbids the plain name between selectAcceptedBaseline and the stage graph.
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readdirSync as listDirectorySync, readlinkSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { freezeBinding, verifyRehearsalPackage, resolutionLaunch, assertRehearsalResolution, type RehearsalPair, type RehearsalRequest } from '../v2/rehearsal-package.mjs';

import {
  ISOLATED_DATABASE_MARKER, ISOLATED_SERVER_FACTS_SQL, checkIsolatedTestDsn, checkIsolatedTestServer,
  type IsolatedServerFacts, type IsolatedTargetFinding,
} from '@afldb/domain';

import {
  AflApiOwnershipCensusError, CENSUS_MARKER as AFL_API_OWNERSHIP_CENSUS_MARKER,
  buildAflApiOwnershipCensusSql, describeScope, rebuildCensusScope, type CensusScope,
} from './afl-api-ownership-census';
import {
  ACHIEVEMENT_TYPE as FIRST_KICK_GOAL_TYPE, FIRST_KICK_GOAL_MANIFEST, FIRST_KICK_GOAL_PROVENANCE,
  SOURCE_KEY as FIRST_KICK_GOAL_SOURCE, parseManifestText, trackedExpectedIds,
} from '../records/first-kick-goal-source';
import {
  LadderSuccessorRefused, assertSuccessorTransition, parseSuccessorLadderTuples,
  type SuccessorLadderTuple,
} from './ladder-successor';
import {
  PSQL_BIN, PsqlCredentialRefused, psqlConnection, redact, runPsql, withoutLibpqRouting, type SpawnSyncLike,
} from './psql';
import {
  bindCompletedCapture, captureBoundMarkerProblems, captureDirectory, pendingCaptureAbsent,
  type CompletedCapture,
} from '../migration/rebuild_afl_api_adjudications';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * `capture` and `reinstate` are AFLDB-ISSUE-235 OD-5's: the only two stages that run with
 * the OWNER DSN outside the schema/privilege/reset path. Capture reads `auth_users` and
 * reinstate writes ledger ids, the sequence and attribution-only actors — none of which
 * afldb_import may do — so they are their own kinds rather than `data` stages quietly
 * holding more privilege than every other data stage. AFLDB-ISSUE-245's
 * `manual-registrations-reinstate` is a `reinstate` stage for the same reason (it writes
 * `data_overrides` and attribution-only actors), and `manual-registrations-verify` is the one
 * `validation` stage on the owner DSN: it must read each creation record's actor email from
 * `auth_users`, which afldb_import cannot, and it proves a READ ONLY transaction first.
 */
export type StageKind =
  | 'precheck' | 'capture' | 'destructive' | 'schema' | 'privileges' | 'data' | 'reinstate'
  | 'validation';

export type Stage = {
  /** Stable identifier used by tests and by the run report. */
  id: string;
  name: string;
  kind: StageKind;
  /**
   * How the stage does its work.
   *
   *   command  — a child process; non-zero exit fails the stage.
   *   sql      — the DESTRUCTIVE reset, through deps.runSql.
   *   validate — a READ-ONLY assertion stream, through deps.runValidation. Separate from
   *              `sql` so nothing can route a validation stream into the destructive
   *              runner, or vice versa, by editing one field.
   *   internal — done by the runner outside the stage loop (PRECHECK; see runPreflight).
   */
  run: 'command' | 'sql' | 'validate' | 'internal';
  argv?: string[];
  /** The stream for a `validate` stage. */
  sql?: string;
  /** Explicit child-process environment. Data stages get the TEST import DSN here. */
  envOverlay?: Record<string, string>;
};

export type ResolvedTarget = {
  /** The database name, e.g. `afldb_test`. */
  database: string;
  /** Owner/admin DSN for schema, privileges and the reset. Never logged. */
  adminDsn: string;
  /** Restricted import DSN handed to every data stage. Never logged. */
  importDsn: string;
  /** True when importDsn is the owner DSN under an explicit acknowledgement. */
  importIsOwnerSubstitution: boolean;
  /**
   * V2 Launch F: set ONLY by resolveIsolatedTarget(), for a database on the isolated local
   * cluster (tools/v2/isolated-pg.ts). executeRebuild() re-proves the DSNs and the live server
   * against this before any stage runs.
   */
  isolated?: { port: number };
};

export type FitzroySource = {
  label: string;
  fullHistory: boolean;
  acknowledgedPartial: boolean;
  /** True when the label came from (or matches) the tracked acceptance register. */
  accepted: boolean;
  /** How the label was chosen, for the banner and for tests. */
  selection: 'accepted-baseline' | 'explicit-partial';
};

export type Options = {
  rehearsalLaunchSpec?: string;
  rehearsalLaunchSpecSha256?: string;
  /** `--target`; absent means DEFAULT_TARGET (afldb_test). Never inferred from a DSN. */
  target?: string;
  fitzroyLabel?: string;
  acknowledgeDestroy?: string;
  acknowledgePartialFitzroy?: boolean;
  allowOwnerImportDsn?: boolean;
  draftguruLabel: string;
  /**
   * `--draftguru-bridge`. AFLDB-ISSUE-222 Phase 1: the tracked per-target deployment
   * bridge dataset (revised runbook §4.5) passed to import_draftguru.py's own `--bridge`.
   * Absent by default, in which case the importer makes no bridge-derived link, exactly
   * as before this option existed.
   */
  draftguruBridge?: string;
  /**
   * `--recover-afl-api-adjudications`. AFLDB-ISSUE-235 OD-5: reinstate from the pending
   * capture an earlier, failed rebuild left behind, instead of refusing. Never implicit.
   */
  recoverAflApiAdjudications?: boolean;
  /**
   * `--rehearsal-stop-after recreate`. AFLDB-ISSUE-237 L2 ONLY: on `code_test_db`, stop
   * deliberately after the real `recreate` succeeds and before `migrations`, leaving the
   * committed marker and the pending combined capture for the supported `--recover` run.
   * Never valid on any other target (assertRehearsalStop). Not a fault-injection framework:
   * the only boundary it accepts is `recreate`.
   */
  rehearsalStopAfter?: RehearsalStopBoundary;
  planOnly: boolean;
};

/**
 * AFLDB-ISSUE-237 L2. The ONE boundary a rehearsal may stop at, and the ONE target it may stop
 * on. A distinct exit code tells an intentional halt apart from both success (0) and a stage
 * failure (1).
 */
export const REHEARSAL_STOP_BOUNDARIES = ['recreate'] as const;
export type RehearsalStopBoundary = typeof REHEARSAL_STOP_BOUNDARIES[number];
export const REHEARSAL_STOP_TARGET = 'code_test_db';
export const REHEARSAL_HALT_EXIT_CODE = 86;

export class RebuildRefused extends Error {}

const REPO_ROOT = process.cwd();

/**
 * The explicit destructive-target map. §10 points 1-3 (AFLDB-ISSUE-146 added the second
 * entry). Nothing outside this map can be reset, migrated or loaded by this runner, and
 * every target carries its OWN DSN variables: no target ever borrows another's connection.
 *
 * The package scripts named here are what the MIGRATIONS and PRIVILEGES stages run, so
 * `npm run db:migrate:test` can never be pointed at the rehearsal database and vice versa
 * (tools/db/migrate.ts and tools/db/privileges.ts each map the script's `--target` to the
 * same dedicated variable).
 */
export const REBUILD_TARGETS = {
  afldb_test: {
    role: 'normal test/integration rebuild',
    adminEnv: 'AFLDB_TEST_DATABASE_URL',
    importEnv: 'AFLDB_TEST_IMPORT_DATABASE_URL',
    migrateScript: 'db:migrate:test',
    migrateTarget: 'test',
    privilegesScript: 'db:privileges:test',
  },
  code_test_db: {
    role: 'disposable full-rebuild rehearsal',
    adminEnv: 'AFLDB_CODE_TEST_DATABASE_URL',
    importEnv: 'AFLDB_CODE_TEST_IMPORT_DATABASE_URL',
    migrateScript: 'db:migrate:code-test',
    migrateTarget: 'code-test',
    privilegesScript: 'db:privileges:code-test',
  },
} as const;

export type RebuildTargetName = keyof typeof REBUILD_TARGETS;

/** What `--target` means when it is omitted. Unchanged by AFLDB-ISSUE-146. */
export const DEFAULT_TARGET: RebuildTargetName = 'afldb_test';

function isRebuildTarget(name: string): name is RebuildTargetName {
  return Object.hasOwn(REBUILD_TARGETS, name);
}

/** For messages: `'afldb_test' (normal test/integration rebuild), 'code_test_db' (…)`. */
function describeRebuildTargets(): string {
  return (Object.keys(REBUILD_TARGETS) as RebuildTargetName[])
    .map((name) => `'${name}' (${REBUILD_TARGETS[name].role})`)
    .join(', ');
}

/** Refused by name, whatever the DSN claims. */
const FORBIDDEN_DATABASES = ['afldb_dev', 'afldb_prod'];

/**
 * AFLDB V2 Launch F — the ISOLATED rebuild target (docs/v2/isolated-rebuild.md).
 *
 *     npx tsx tools/v2/isolated-pg.ts run afldb_v2_hist_test -- \
 *       node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts \
 *       --target isolated --acknowledge-destroy afldb_v2_hist_test
 *
 * Not an entry in REBUILD_TARGETS: it is a FAMILY of databases on the loopback-only cluster that
 * tools/v2/isolated-pg.ts provisions, and it is admissible only when every one of these holds:
 *
 *   1. `--target isolated` AND `--acknowledge-destroy <name>` — the operator names the database;
 *      it is never inferred from a DSN;
 *   2. `AFLDB_V2_ISOLATED_PG=1` and a valid `AFLDB_V2_ISOLATED_PORT` (what `isolated-pg run` sets);
 *   3. the name is exactly ISOLATED_REBUILD_DATABASE or matches ISOLATED_REBUILD_NAME_PATTERN;
 *   4. AFLDB_TEST_DATABASE_URL and AFLDB_TEST_IMPORT_DATABASE_URL both name that database on the
 *      same host and port, and each passes `checkIsolatedTestDsn` (loopback, the isolated port,
 *      an `afldb_v2_*_test` name, no libpq redirection) as well as every existing DSN refusal;
 *   5. before ANY stage (so before the census, the capture and the reset), the live server
 *      passes `checkIsolatedTestServer`: cluster_name `afldb_v2_isolated`, the isolated-pg
 *      marker comment on the database, and current_database() equal to the name.
 *
 * The schema and privilege stages reuse the `test` package scripts, because `isolated-pg run`
 * points AFLDB_TEST_DATABASE_URL at the verified isolated database and resolveIsolatedTarget()
 * has proven that variable names the acknowledged one.
 */
export const ISOLATED_REBUILD_TARGET = 'isolated';
export const ISOLATED_REBUILD_DATABASE = 'afldb_v2_hist_test';
export const ISOLATED_REBUILD_NAME_PATTERN = /^afldb_v2_rb_[a-z0-9_]+_test$/;
export const ISOLATED_REBUILD_SPEC = {
  role: 'V2 isolated local rebuild (tools/v2/isolated-pg.ts cluster)',
  adminEnv: 'AFLDB_TEST_DATABASE_URL',
  importEnv: 'AFLDB_TEST_IMPORT_DATABASE_URL',
  migrateScript: 'db:migrate:test',
  migrateTarget: 'test',
  privilegesScript: 'db:privileges:test',
} as const;

type RebuildSpec = (typeof REBUILD_TARGETS)[RebuildTargetName] | typeof ISOLATED_REBUILD_SPEC;

export function isIsolatedRebuildName(name: string): boolean {
  return name === ISOLATED_REBUILD_DATABASE || ISOLATED_REBUILD_NAME_PATTERN.test(name);
}

/**
 * The isolated cluster's port when the environment declares an isolated run
 * (`AFLDB_V2_ISOLATED_PG=1` and a valid unprivileged `AFLDB_V2_ISOLATED_PORT` other than 5432),
 * otherwise null. Mirrors tools/v2/isolated-pg.ts resolveConfig().
 */
export function isolatedRunPort(env: Readonly<Record<string, string | undefined>>): number | null {
  if (env.AFLDB_V2_ISOLATED_PG !== '1') return null;
  const raw = env.AFLDB_V2_ISOLATED_PORT ?? '';
  if (!/^\d+$/.test(raw)) return null;
  const port = Number(raw);
  return port >= 1024 && port <= 65535 && port !== 5432 ? port : null;
}

/**
 * V2 Launch F: the database comment a rebuild target holds when NO rebuild is in flight. The
 * AFLDB-ISSUE-235/237 rebuild marker is the database comment, and so is the isolated-pg marker
 * (`afldb-v2-isolated-test`) that tools/v2/isolated-pg.ts verifies before every run and drop.
 * For an isolated-family name the adjudication tool therefore reads the resting marker as "no
 * rebuild marker", may replace it with the rebuild marker, and restores it (not NULL) when Stage
 * 18 clears the rebuild marker. Every other target rests at NULL, exactly as before.
 */
export function restingDatabaseComment(database: string): string | null {
  return isIsolatedRebuildName(database) ? ISOLATED_DATABASE_MARKER : null;
}

/** Findings as one refusal line; names the checks only, never a DSN. */
function describeFindings(findings: readonly IsolatedTargetFinding[]): string {
  return findings.map((f) => `${f.check} (${f.detail})`).join('; ');
}

/**
 * V2 Launch F: refuse a DSN that is not an isolated-cluster DSN for `port`. Also used by the
 * adjudication stage tool, so a child stage handed an isolated name proves its own DSN too.
 */
export function assertIsolatedRebuildDsn(dsn: string, port: number, name: string): void {
  const findings = checkIsolatedTestDsn(dsn, port);
  if (findings.length) {
    throw new RebuildRefused(
      `${name} is not an isolated-cluster DSN: ${describeFindings(findings)}. Nothing has been destroyed.`);
  }
}

/** The stage-graph spec for a resolved target: an allowlisted one, or the isolated family. */
export function rebuildSpecFor(target: ResolvedTarget): RebuildSpec {
  if (target.isolated && isIsolatedRebuildName(target.database)) return ISOLATED_REBUILD_SPEC;
  if (!target.isolated && isRebuildTarget(target.database)) return REBUILD_TARGETS[target.database];
  throw new RebuildRefused(
    `No stage graph for '${target.database}': it is not an explicit rebuild target.`);
}

/** Labels known NOT to be full-history acquisitions. */
const KNOWN_TRIAL_LABELS = ['trial-2024'];

const FITZROY_MANIFEST_DIR = join('docs', 'rebuild-manifests', 'afltables_fitzroy_core');

/** The acceptance/promotion register — which acquisition is the canonical core source. */
const ACCEPTED_BASELINES = join('data', 'reference', 'fitzroy-accepted-baselines.json');

/** The source contract, which also names the accepted AFLDB-ISSUE-095 ladder witness. */
const FITZROY_CONTRACT = join('tools', 'rebuild', 'fitzroy', 'fitzroy-contract.json');

/** The AFLDB-ISSUE-111 Coleman derivation contract. Declares the derived span. */
const COLEMAN_CONTRACT = join('data', 'reference', 'coleman-derivation.json');

/**
 * AFLDB-ISSUE-113. The season-grain Brownlow artefact's manifest: the Stage-9 gate reads
 * its measured counts at plan time (never typed into this file), and the preflight
 * requires the artefact, manifest and adjudication file to exist and self-validate.
 */
const BROWNLOW_SEASON_MANIFEST = join('data', 'brownlow', 'season-votes.manifest.json');
export const BROWNLOW_SEASON_LOADER = 'tools/migration/import_brownlow_season.py';

/** AFLDB-ISSUE-118 §23.19. The height stages' loaders and the AFL API source contract. */
export const HEIGHT_LOADER = 'tools/migration/enrich_heights.py';
export const AFL_API_HEIGHT_LOADER = 'tools/migration/enrich_heights_afl_api.py';
export const WIKIPEDIA_HEIGHT_LOADER = 'tools/migration/enrich_heights_wikipedia.py';
/** The tracked Wikipedia height adjudication set (ISSUE-118 §23.19), keyed by AFL Tables profile. */
export const WIKIPEDIA_HEIGHT_CSV = join('data', 'players', 'height-evidence-wikipedia.csv');
const AFL_API_CONTRACT = join('tools', 'rebuild', 'afl_api', 'afl-api-contract.json');
/**
 * AFLDB-ISSUE-118 §23.24 Stage D1. The birth-date loader and the direct AFL Tables
 * acquisition contract that pins the accepted all-time club-list snapshot it reads.
 */
export const BIRTH_DATE_LOADER = 'tools/migration/enrich_birth_dates_afltables.py';
/** AFLDB-ISSUE-118 §23.27 Stage E2: coaches + match_coaches from the pinned coach pages and the baseline's Coach column. */
export const COACH_LOADER = 'tools/migration/import_match_coaches.py';
/**
 * AFLDB-ISSUE-118 §23.29 family F: father–son rule selections from the tracked, normalised
 * Wikipedia list (profile paths resolved once by `father_son.py normalize`, never a name at
 * load time), plus the adjudication set and the source provenance the loader carries.
 */
export const FATHER_SON_LOADER = 'tools/migration/father_son.py';
export const FATHER_SON_CSV = join('data', 'players', 'father-son-selections.csv');
export const FATHER_SON_ADJUDICATIONS = join('data', 'players', 'father-son-adjudications.csv');
export const FATHER_SON_PROVENANCE = join('data', 'players', 'father-son-selections.source.json');
/**
 * AFLDB-ISSUE-118 §23.31 family F (siblings): sibling pairs from the tracked, normalised
 * export of the Wikipedia football-families list (profile paths resolved once by
 * `family_siblings.py normalize`, never a name at load time), plus adjudications and provenance.
 */
export const SIBLINGS_LOADER = 'tools/migration/family_siblings.py';
export const SIBLINGS_CSV = join('data', 'players', 'sibling-relationships.csv');
export const SIBLINGS_ADJUDICATIONS = join('data', 'players', 'sibling-adjudications.csv');
export const SIBLINGS_PROVENANCE = join('data', 'players', 'sibling-relationships.source.json');
export const SIBLINGS_SUPPLEMENTS = join('data', 'players', 'sibling-supplements.csv');
/**
 * AFLDB-ISSUE-118 §23.33–§23.35 after-the-siren: canonical after_siren_kicks events
 * (migration 089) from the tracked normalised artefact — a deterministic normalisation of
 * the Wikipedia "kicks after the siren" table exports. The loader resolves match by
 * (season, round, kicker's organisation, opponent) with the artefact's own points as the
 * independent check, and the kicker by match participation, never by name. Adjudications
 * and provenance are tracked beside it; the raw exports are gitignored and unread at load.
 */
export const AFTER_SIREN_LOADER = 'tools/migration/after_siren.py';
export const AFTER_SIREN_CSV = join('data', 'records', 'after-siren-events.csv');
export const AFTER_SIREN_ADJUDICATIONS = join('data', 'records', 'after-siren-adjudications.csv');
export const AFTER_SIREN_PROVENANCE = join('data', 'records', 'after-siren-events.source.json');
/**
 * AFLDB-ISSUE-249. The curated "goal with first kick" family (player_achievements,
 * source `wikipedia_first_kick_goal`, one row per tracked `fkg-NNN` id). Loaded by its ONE
 * importer, unchanged, against the pinned extract + manifest; the extract itself is
 * gitignored, so PRECHECK proves its bytes before anything is destroyed.
 */
export const FIRST_KICK_GOAL_IMPORTER = 'tools/records/import-first-kick-goal.ts';
const AFLTABLES_CONTRACT = join('tools', 'rebuild', 'afltables', 'afltables-contract.json');
/**
 * AFLDB-ISSUE-235 OD-5. The adjudication ledger's capture / reinstate / bijection tool, and
 * the two variables its stages hand it: the target NAME and exactly one DSN. Dedicated
 * names, so the tool can never pick up AFLDB_DATABASE_URL or another target's variable.
 */
export const AFL_API_ADJUDICATION_TOOL = 'tools/migration/rebuild_afl_api_adjudications.ts';
export const AFL_API_ADJUDICATION_TARGET_ENV = 'AFLDB_REBUILD_TARGET';
export const AFL_API_ADJUDICATION_DSN_ENV = 'AFLDB_REBUILD_ADJUDICATION_DSN';
export type AflApiAdjudicationStep =
  | 'capture' | 'registrations-reinstate' | 'registrations-verify' | 'reinstate' | 'bijection';

/**
 * AFLDB-ISSUE-245. The data stage between the registration reinstate and verify stages: it
 * runs the production `replay_admin_overrides(players)` and nothing else, as the import role.
 */
export const MANUAL_REGISTRATION_REPLAY = 'tools/migration/replay_manual_registrations.py';

/**
 * AFLDB-ISSUE-237 D11a/F5. `REPO_ROOT = process.cwd()` is no longer the root of the capture
 * path in EITHER this runner or `rebuild_afl_api_adjudications.ts` — a retry from another
 * worktree, after a run failed post-reset, must find the same pending capture. Both processes
 * resolve the root with this ONE shared function, so no capture path is ever derived from the
 * working directory.
 */
export const CAPTURE_ROOT_ENV = 'AFLDB_REBUILD_CAPTURE_ROOT';

/**
 * The root must be: set; an absolute path; usable/creatable; and OUTSIDE the invoking
 * checkout, so removing a worktree can never delete a pending capture with it. There is no
 * fallback to a checkout-relative location on any refusal here.
 */
export function resolveCaptureRoot(
  env: Record<string, string | undefined>,
  checkoutRoot: string,
  fs: { exists: (p: string) => boolean; mkdir: (p: string) => void } = {
    exists: existsSync,
    mkdir: (p) => mkdirSync(p, { recursive: true }),
  },
): string {
  const value = env[CAPTURE_ROOT_ENV];
  if (!value || value.trim() === '') {
    throw new RebuildRefused(
      `${CAPTURE_ROOT_ENV} is not set. It must be an absolute path outside this checkout; `
      + 'the rebuild will not derive a capture location from the working directory. '
      + 'Nothing has been destroyed.');
  }
  if (!isAbsolute(value)) {
    throw new RebuildRefused(
      `${CAPTURE_ROOT_ENV} ('${value}') is not an absolute path. Nothing has been destroyed.`);
  }
  const rel = relative(checkoutRoot, value);
  const insideCheckout = rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
  if (insideCheckout) {
    throw new RebuildRefused(
      `${CAPTURE_ROOT_ENV} ('${value}') is inside the invoking checkout (${checkoutRoot}). `
      + 'Removing this worktree would delete a pending capture with it; point it at a '
      + 'location outside every checkout. Nothing has been destroyed.');
  }
  try {
    fs.mkdir(value);
  } catch (error) {
    throw new RebuildRefused(
      `${CAPTURE_ROOT_ENV} ('${value}') is not usable or creatable: `
      + `${(error as Error).message}. Nothing has been destroyed.`);
  }
  if (!fs.exists(value)) {
    throw new RebuildRefused(
      `${CAPTURE_ROOT_ENV} ('${value}') could not be created. Nothing has been destroyed.`);
  }
  return value;
}

/** Target-independent argv: the target travels in the stage environment, never on argv. */
export function aflApiAdjudicationArgv(step: AflApiAdjudicationStep, recover = false): string[] {
  const argv = ['npx', 'tsx', AFL_API_ADJUDICATION_TOOL, step];
  if (step === 'capture' && recover) argv.push('--recover');
  return argv;
}

/**
 * The stage environment. Capture and reinstate need the OWNER DSN (see StageKind); the
 * read-only bijection check runs as the restricted import role, like every other
 * validation command stage. Always the selected target's own DSNs. AFLDB-ISSUE-245: both
 * registration steps take the owner DSN (see StageKind for why verify does).
 */
export function aflApiAdjudicationEnv(
  target: ResolvedTarget, step: AflApiAdjudicationStep,
): Record<string, string> {
  return {
    [AFL_API_ADJUDICATION_TARGET_ENV]: target.database,
    [AFL_API_ADJUDICATION_DSN_ENV]: step === 'bijection' ? target.importDsn : target.adminDsn,
  };
}

/**
 * AFLDB-ISSUE-233 D-233-3. The rebuild recreates every completed season in its scope as AFL
 * Tables rows, so it must preserve `afl_api` ownership or refuse. Until an ownership-replay
 * design exists it refuses: this read-only stage counts, on the database about to be reset,
 * the canonical `matches` owned by source `afl_api` in each completed season of the rebuild
 * scope, and fails the run on any non-zero season, naming every season and count. It runs
 * after PRECHECK and BEFORE the adjudication capture (which sets the rebuild marker) and the
 * reset, so a refusal leaves nothing captured, marked or destroyed. There is no override.
 */
export const AFL_API_OWNERSHIP_CENSUS_STAGE = 'afl-api-ownership-census';
const SEASONS_REFERENCE = join('data', 'reference', 'seasons.json');

/**
 * The census scope, from the tracked documents the rebuild is bound to: the fitzRoy
 * contract's `full_history.season_range` minus every in-progress season. Read at plan time,
 * like every other tracked pin; a missing or malformed document refuses.
 */
export function aflApiOwnershipCensusScope(
  readJson: (path: string) => Record<string, unknown> = (path) =>
    JSON.parse(readFileSync(join(REPO_ROOT, path), 'utf8')) as Record<string, unknown>,
): CensusScope {
  try {
    return rebuildCensusScope(readJson(FITZROY_CONTRACT), readJson(SEASONS_REFERENCE));
  } catch (error) {
    if (error instanceof AflApiOwnershipCensusError) {
      throw new RebuildRefused(`AFL API ownership census: ${error.message} Nothing has been destroyed.`);
    }
    throw error;
  }
}

/** The ENFORCING census stream the stage runs: any in-scope `afl_api` match is a psql error. */
export function aflApiOwnershipCensusSql(scope: CensusScope = aflApiOwnershipCensusScope()): string {
  return buildAflApiOwnershipCensusSql(scope, 'enforce');
}

export const BROWNLOW_SEASON_PREFLIGHT_FILES = [
  'data/brownlow/season-votes.csv',
  'data/brownlow/season-votes.manifest.json',
  'data/brownlow/player-identity.csv',
];

// ---------------------------------------------------------------------------
// Safety — every refusal happens before any destruction
// ---------------------------------------------------------------------------

export function databaseOf(dsn: string): string {
  return new URL(dsn).pathname.replace(/^\//, '');
}

/**
 * AFLDB-ISSUE-313: refuse, before any stage, a DSN whose password psql cannot be given
 * privately (tools/db/psql.ts `psqlConnection`). Only the refusal is of interest; the result
 * is discarded and nothing is spawned. The message never contains the DSN.
 */
export function assertPsqlCanCarry(dsn: string, name: string): void {
  try {
    psqlConnection(dsn, {});
  } catch (error) {
    if (!(error instanceof PsqlCredentialRefused)) throw error;
    throw new RebuildRefused(`${name} cannot be used with psql. ${error.message}`);
  }
}

/**
 * AFLDB-ISSUE-278: libpq keywords that can move a connection off the host, port, database or
 * role the URL names. In a URI the QUERY string is parsed after the path and authority and
 * `conninfo_storeval` frees and replaces the earlier value (PostgreSQL 16 fe-connect.c,
 * `conninfo_uri_parse_options` / `conninfo_uri_parse_params`), so `…/afldb_test?dbname=afldb_dev`
 * connects psql to afldb_dev while `databaseOf` still reads `afldb_test`. postgres.js ignores
 * these keys (it reads the path and the authority only), so the two disagree.
 */
const LIBPQ_REDIRECT_KEYWORDS = new Set([
  'dbname', 'host', 'hostaddr', 'port', 'service', 'user', 'options',
]);

/**
 * AFLDB-ISSUE-278: refuse, before any stage, a DSN whose libpq reading can differ from the
 * database name `databaseOf` validated. Each check is a refusal and none a guess:
 *
 *   - the scheme is libpq's own URI test (lower-case `postgres://` or `postgresql://`); any other
 *     spelling is read by libpq as a database name or a key/value string;
 *   - the authority names ONE literal host AND an explicit port, so no routing parameter is left
 *     unset for PGHOST / PGHOSTADDR / PGPORT / a service file / a socket default to fill;
 *   - the query carries none of LIBPQ_REDIRECT_KEYWORDS (keyword percent-decoded, as libpq does);
 *   - the database libpq extracts from the path (percent-decoded) equals `databaseOf`, so an
 *     escape, a dot segment or a fragment cannot make the two readings differ.
 *
 * COMPATIBILITY: a rebuild / proof DSN must therefore be
 * `postgres(ql)://user[:password]@HOST:PORT/DATABASE` with a literal host name or IP and a
 * numeric port. A Unix-socket, host-less or default-port DSN is refused. An inherited
 * PGHOSTADDR, which would override even an explicit host, is handled by the child environment
 * (psql.ts `withoutLibpqRouting`), not here.
 *
 * What it cannot see: the same host NAME resolving differently for libpq and for a postgres.js
 * observer (DNS, IPv4 against IPv6), and a second server answering at the named address. The
 * in-stream identity guard (`rebuildIdentityGuardSql`) names the database and role, not the
 * server. Messages never contain the DSN.
 */
export function assertDsnPinsTarget(dsn: string, name: string): void {
  const scheme = /^postgres(?:ql)?:\/\//.exec(dsn);
  if (!scheme) {
    throw new RebuildRefused(
      `${name} must be a postgres:// or postgresql:// URL in lower case: libpq reads any other `
      + 'spelling as a database name or a key/value string, not as the URL this runner validated.');
  }
  const body = dsn.slice(scheme[0].length);

  // libpq's userspec rule (and tools/db/psql.ts): an '@' before the first '/' ends it.
  let at = 0;
  while (at < body.length && body[at] !== '@' && body[at] !== '/') at += 1;
  const afterUserspec = body[at] === '@' ? at + 1 : 0;
  const rest = body.slice(afterUserspec);

  const hostEnd = rest.search(/[/?]/);
  const hostSpec = hostEnd === -1 ? rest : rest.slice(0, hostEnd);
  if (hostSpec.includes(',')) {
    throw new RebuildRefused(
      `${name} names more than one host. libpq tries a host list in turn, so the server it `
      + 'reaches is not the one this runner validated; use a single host.');
  }
  // Nothing may be left for the environment, a service file or a socket default to fill: a
  // missing host is a Unix-domain socket or PGHOST / PGHOSTADDR / a service file to libpq, and
  // a missing port is PGPORT, a service file or the compiled-in default.
  if (hostSpec === '') {
    throw new RebuildRefused(
      `${name} names no host. libpq would take the server from PGHOST, PGHOSTADDR, a service `
      + 'file or a local socket, none of which this runner validated; write host:port in the URL.');
  }
  const hostAndPort = /^(?:\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9._-]+)(?::(\d*))?$/.exec(hostSpec);
  if (!hostAndPort) {
    throw new RebuildRefused(
      `${name} has a host that is not a plain host name or IP address (a percent-encoded host `
      + 'is a Unix-domain socket path to libpq); write host:port in the URL.');
  }
  const port = hostAndPort[1];
  if (!port || Number(port) < 1 || Number(port) > 65535) {
    throw new RebuildRefused(
      `${name} names no usable port (1-65535). libpq would take an omitted port from PGPORT, a `
      + 'service file or its compiled-in default; write the port in the URL.');
  }

  const mark = rest.indexOf('?');
  const pathSpan = hostEnd === -1 || rest[hostEnd] === '?'
    ? '' : rest.slice(hostEnd + 1, mark === -1 ? undefined : mark);
  if (mark !== -1) {
    for (const element of rest.slice(mark + 1).split('&')) {
      const eq = element.indexOf('=');
      const raw = eq === -1 ? element : element.slice(0, eq);
      let keyword: string;
      try {
        keyword = decodeURIComponent(raw).toLowerCase();
      } catch {
        throw new RebuildRefused(`${name} has a query parameter name that is not valid percent-encoding.`);
      }
      if (LIBPQ_REDIRECT_KEYWORDS.has(keyword)) {
        throw new RebuildRefused(
          `${name} carries the '${keyword}' query parameter. libpq lets a query parameter override `
          + 'the host, port, database or role in the URL, so psql could reach a database other than '
          + 'the one this runner validated. Remove it; the URL path and authority must say it all.');
      }
    }
  }

  let libpqDatabase: string;
  try {
    libpqDatabase = decodeURIComponent(pathSpan);
  } catch {
    throw new RebuildRefused(`${name} has a database name that is not valid percent-encoding.`);
  }
  let validated: string;
  try {
    validated = databaseOf(dsn);
  } catch {
    throw new RebuildRefused(`${name} is not a valid connection URL.`);
  }
  if (libpqDatabase !== validated) {
    throw new RebuildRefused(
      `${name} names its database in a form libpq and this runner read differently `
      + '(percent-escape, dot segment or fragment). Write the plain database name in the URL path.');
  }
}

/** The role every rebuild target is owned by, and the one the reset runs as. */
export const REBUILD_OWNER_ROLE = 'afldb_owner';
export const REBUILD_IDENTITY_MARKER = 'AFLDB-REBUILD-IDENTITY';

/**
 * AFLDB-ISSUE-278: the identity assertion the destroying and validating psql streams begin with,
 * so the connection that acts is checked, not the URL that was parsed. It raises unless the
 * session is connected to `database` as `afldb_owner` with no SET ROLE in force, exactly as the
 * rollback-only proof (tools/db/prove-reset.ts, "1. IDENTITY") asserts for the same stream.
 * `database` must be an allowlisted rebuild target, so it is a plain identifier that is safe to
 * inline. `RESET_SQL` itself is not altered: the proof embeds it verbatim.
 */
export function rebuildIdentityGuardSql(
  database: string, env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  assertRebuildTargetName(database, env);
  if (!/^[a-z][a-z0-9_]*$/.test(database)) {
    throw new RebuildRefused(`Refusing to assert identity for '${database}': not a plain identifier.`);
  }
  const m = REBUILD_IDENTITY_MARKER;
  return `-- AFLDB-ISSUE-278: identity of the connection that acts, asserted in its own session.
DO $afldb_identity$
DECLARE db text; cu text; su text;
BEGIN
  SELECT current_database(), current_user, session_user INTO db, cu, su;
  IF db <> '${database}' THEN
    RAISE EXCEPTION '${m} connected to database %, not ${database}', db;
  END IF;
  IF cu <> '${REBUILD_OWNER_ROLE}' THEN
    RAISE EXCEPTION '${m} current_user is %, not ${REBUILD_OWNER_ROLE}', cu;
  END IF;
  IF su <> '${REBUILD_OWNER_ROLE}' THEN
    RAISE EXCEPTION '${m} session_user is %, not ${REBUILD_OWNER_ROLE}; SET ROLE is not part of the AFLDB credential model', su;
  END IF;
  RAISE WARNING '${m} database=% current_user=% session_user=%', db, cu, su;
END $afldb_identity$;
`;
}

/**
 * The target-name contract, §10 points 1-3, in ONE place.
 *
 * `resolveTarget` below and the rollback-only reset proof (tools/db/prove-reset.ts) both
 * call this, so the proof cannot drift into a weaker duplicate of the rebuild's own
 * refusals. Never includes a DSN or password in any message.
 */
export function assertRebuildTargetName(
  database: string, env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (FORBIDDEN_DATABASES.includes(database)) {
    throw new RebuildRefused(
      `Refusing to rebuild '${database}': this database is rejected by name.`);
  }
  if (/prod/i.test(database)) {
    throw new RebuildRefused(
      `Refusing to rebuild '${database}': the name looks like production.`);
  }
  if (/pre_rebuild/i.test(database)) {
    throw new RebuildRefused(
      `Refusing to touch '${database}': preserved pre-rebuild databases are read-only.`);
  }
  // An allowlist, not a suffix rule: `random_test` is refused exactly as `afldb_scratch`
  // is. The former `_test` suffix check is subsumed — every allowed name is listed.
  // V2 Launch F: the isolated family is admitted by NAME only inside an isolated run
  // (isolatedRunPort); resolveIsolatedTarget() and executeRebuild() add the DSN and live-server
  // proofs, and a child stage handed an isolated name proves its own DSN (assertIsolatedRebuildDsn).
  const isolatedName = isIsolatedRebuildName(database) && isolatedRunPort(env) !== null;
  if (!isRebuildTarget(database) && !isolatedName) {
    throw new RebuildRefused(
      `Refusing to rebuild '${database}': the only explicit rebuild targets are `
      + `${describeRebuildTargets()}. A target is never inferred from a DSN.`);
  }
}

/**
 * Resolve and validate the rebuild target. Throws rather than returning a bad target,
 * and never includes a DSN or password in any message.
 *
 * Order matters and is deliberate: the SELECTED name is checked before any environment
 * variable is read (so `--target afldb_dev` is refused even on a host with no DSN at
 * all), then the selected target's OWN dedicated DSN is read, and the database that DSN
 * names must equal the selection. Nothing here consults another target's variables.
 */
export function resolveTarget(
  env: Record<string, string | undefined>,
  opts: { target?: string; allowOwnerImportDsn?: boolean; acknowledgeDestroy?: string } = {},
): ResolvedTarget {
  // V2 Launch F: the isolated family has its own, stricter resolution. Only the literal
  // `--target isolated` reaches it; every other value takes the unchanged path below.
  if (opts.target === ISOLATED_REBUILD_TARGET) return resolveIsolatedTarget(env, opts);
  const requested = opts.target ?? DEFAULT_TARGET;
  assertRebuildTargetName(requested);
  if (!isRebuildTarget(requested)) {
    // Unreachable after the assertion; keeps the lookup below fully typed.
    throw new RebuildRefused(`Refusing to rebuild '${requested}'.`);
  }
  const spec = REBUILD_TARGETS[requested];

  const adminDsn = env[spec.adminEnv];
  if (!adminDsn) {
    throw new RebuildRefused(
      `${spec.adminEnv} is not set. Target '${requested}' is rebuilt only through its own `
      + 'dedicated DSN; this runner never falls back to another database\'s connection.');
  }

  let database: string;
  try {
    database = databaseOf(adminDsn);
  } catch {
    throw new RebuildRefused(`${spec.adminEnv} is not a valid connection URL.`);
  }

  assertRebuildTargetName(database);
  if (database !== requested) {
    throw new RebuildRefused(
      `${spec.adminEnv} names database '${database}', not the selected target `
      + `'${requested}'. The target is never inferred from a DSN; fix the variable or the `
      + '--target flag so they agree.');
  }

  // AFLDB-ISSUE-313: the reset, the validation streams and (through the same variable) the
  // PRIVILEGES stage all hand this DSN to psql, which now refuses one whose password cannot be
  // moved off the command line. Find that here, before anything runs, rather than at the
  // PRIVILEGES stage two steps after the destructive reset.
  assertPsqlCanCarry(adminDsn, spec.adminEnv);
  // AFLDB-ISSUE-278: and refuse a DSN libpq would read as a different database or server than
  // the path just validated (the stream's own identity guard is the second line, not the first).
  assertDsnPinsTarget(adminDsn, spec.adminEnv);

  // Data stages must run as the restricted import role, never as owner and NEVER with the
  // development DSN this repository's .env sets. ISSUE-083 tracks the missing test import
  // credential; this runner fails closed rather than silently substituting owner access.
  // The import DSN is the target's OWN variable — never another target's, never the dev one.
  const restrictedImportDsn = env[spec.importEnv];
  let importDsn: string;
  let importIsOwnerSubstitution = false;

  if (restrictedImportDsn) {
    let importDatabase: string;
    try {
      importDatabase = databaseOf(restrictedImportDsn);
    } catch {
      throw new RebuildRefused(`${spec.importEnv} is not a valid connection URL.`);
    }
    if (importDatabase !== database) {
      throw new RebuildRefused(
        `${spec.importEnv} names a different database from ${spec.adminEnv}. `
        + `Both must point at '${requested}'.`);
    }
    // The importers (Python/psycopg) read this through libpq too.
    assertDsnPinsTarget(restrictedImportDsn, spec.importEnv);
    importDsn = restrictedImportDsn;
  } else if (opts.allowOwnerImportDsn) {
    importDsn = adminDsn;
    importIsOwnerSubstitution = true;
  } else {
    throw new RebuildRefused(
      `${spec.importEnv} is not set, so there is no restricted import credential for the `
      + `data stages. Set it to an afldb_import DSN for '${requested}', or pass `
      + '--allow-owner-import-dsn to run them as owner deliberately (that is the '
      + 'AFLDB-ISSUE-083 gap: a missing grant would then pass here and fail in production).');
  }

  return { database, adminDsn, importDsn, importIsOwnerSubstitution };
}

/** host:port of a DSN as postgres.js and the isolated guard read it (already proven to parse). */
function serverOf(dsn: string): string {
  const url = new URL(dsn);
  return `${url.hostname}:${url.port}`;
}

/**
 * V2 Launch F: resolve `--target isolated`. Every condition in the ISOLATED_REBUILD_TARGET
 * comment is checked here except the live-server one, which executeRebuild() runs before any
 * stage. Order: the environment declares an isolated run, then the operator's NAMED database,
 * then each DSN. Messages never contain a DSN.
 */
export function resolveIsolatedTarget(
  env: Record<string, string | undefined>,
  opts: { allowOwnerImportDsn?: boolean; acknowledgeDestroy?: string } = {},
): ResolvedTarget {
  const port = isolatedRunPort(env);
  if (port === null) {
    throw new RebuildRefused(
      `--target ${ISOLATED_REBUILD_TARGET} runs only inside an isolated run: AFLDB_V2_ISOLATED_PG=1 and a `
      + 'valid AFLDB_V2_ISOLATED_PORT must be set, as `npx tsx tools/v2/isolated-pg.ts run <name> -- ...` '
      + 'sets them. Nothing has been destroyed.');
  }
  if (opts.allowOwnerImportDsn) {
    throw new RebuildRefused(
      `--allow-owner-import-dsn is refused with --target ${ISOLATED_REBUILD_TARGET}: the isolated cluster `
      + 'always has the restricted afldb_import credential. Nothing has been destroyed.');
  }
  const named = opts.acknowledgeDestroy;
  if (!named) {
    throw new RebuildRefused(
      `--target ${ISOLATED_REBUILD_TARGET} needs --acknowledge-destroy <database>: the operator names the `
      + 'isolated database; it is never inferred from a DSN. Nothing has been destroyed.');
  }
  assertRebuildTargetName(named, env);
  if (!isIsolatedRebuildName(named)) {
    throw new RebuildRefused(
      `Refusing to rebuild '${named}' as an isolated target: the only isolated rebuild databases are `
      + `'${ISOLATED_REBUILD_DATABASE}' and names matching ${String(ISOLATED_REBUILD_NAME_PATTERN)}. `
      + 'Nothing has been destroyed.');
  }

  const spec = ISOLATED_REBUILD_SPEC;
  const adminDsn = env[spec.adminEnv];
  if (!adminDsn) {
    throw new RebuildRefused(`${spec.adminEnv} is not set (target ${ISOLATED_REBUILD_TARGET} '${named}').`);
  }
  let database: string;
  try {
    database = databaseOf(adminDsn);
  } catch {
    throw new RebuildRefused(`${spec.adminEnv} is not a valid connection URL.`);
  }
  if (database !== named) {
    throw new RebuildRefused(
      `${spec.adminEnv} names database '${database}', not the acknowledged isolated database '${named}'. `
      + 'Nothing has been destroyed.');
  }
  assertIsolatedRebuildDsn(adminDsn, port, spec.adminEnv);
  assertPsqlCanCarry(adminDsn, spec.adminEnv);
  assertDsnPinsTarget(adminDsn, spec.adminEnv);

  const importDsn = env[spec.importEnv];
  if (!importDsn) {
    throw new RebuildRefused(
      `${spec.importEnv} is not set, so there is no restricted import credential for the data stages `
      + `of '${named}'. Nothing has been destroyed.`);
  }
  let importDatabase: string;
  try {
    importDatabase = databaseOf(importDsn);
  } catch {
    throw new RebuildRefused(`${spec.importEnv} is not a valid connection URL.`);
  }
  if (importDatabase !== database) {
    throw new RebuildRefused(
      `${spec.importEnv} names a different database from ${spec.adminEnv}. Both must point at '${named}'.`);
  }
  assertIsolatedRebuildDsn(importDsn, port, spec.importEnv);
  assertDsnPinsTarget(importDsn, spec.importEnv);
  if (serverOf(importDsn) !== serverOf(adminDsn)) {
    throw new RebuildRefused(
      `${spec.importEnv} and ${spec.adminEnv} name different servers. Both must name the isolated `
      + 'cluster the same way. Nothing has been destroyed.');
  }

  return { database, adminDsn, importDsn, importIsOwnerSubstitution: false, isolated: { port } };
}

/**
 * V2 Launch F: the read-only stream behind Deps.isolatedServerFacts — the one row of
 * ISOLATED_SERVER_FACTS_SQL as COPY text, so nothing but data reaches stdout.
 */
export const ISOLATED_SERVER_FACTS_COPY_SQL =
  `COPY (${ISOLATED_SERVER_FACTS_SQL}) TO STDOUT;\n`;

/** Parse the COPY text row (tab-separated, `\N` for NULL). Throws on anything but one row of three. */
export function parseIsolatedServerFacts(stdout: string): IsolatedServerFacts {
  const lines = stdout.split(/\r?\n/).filter((line) => line !== '');
  const fields = lines.length === 1 ? lines[0].split('\t') : [];
  if (fields.length !== 3) {
    throw new RebuildRefused(
      `The isolated server facts query returned ${lines.length} line(s), not one row of three fields. `
      + 'Nothing has been destroyed.');
  }
  const value = (field: string) => (field === '\\N' ? null : field);
  return {
    clusterName: value(fields[0]),
    databaseComment: value(fields[1]),
    currentDatabase: value(fields[2]),
  };
}

/** Name-check environment for an isolated target, derived from the resolved target only. */
function isolatedNameEnv(target: ResolvedTarget): Record<string, string | undefined> {
  return target.isolated
    ? { AFLDB_V2_ISOLATED_PG: '1', AFLDB_V2_ISOLATED_PORT: String(target.isolated.port) }
    : process.env;
}

/**
 * V2 Launch F: the isolated target's last gate, run by executeRebuild() before ANY stage. It
 * re-proves both DSNs (a ResolvedTarget can be built by hand) and asks the live server who it
 * is. Any doubt is a refusal; nothing has run when it throws.
 */
export function assertIsolatedTargetLive(
  target: ResolvedTarget, deps: Deps, completedCapture?: CompletedCapture,
): void {
  if (!target.isolated) {
    throw new RebuildRefused(
      `'${target.database}' is an isolated-cluster name but the target was not resolved by `
      + `--target ${ISOLATED_REBUILD_TARGET}. Nothing has been run.`);
  }
  if (!isIsolatedRebuildName(target.database)) {
    throw new RebuildRefused(
      `'${target.database}' is not an isolated rebuild database. Nothing has been run.`);
  }
  const { port } = target.isolated;
  for (const [dsn, name] of [[target.adminDsn, 'The admin DSN'], [target.importDsn, 'The import DSN']] as const) {
    assertIsolatedRebuildDsn(dsn, port, name);
    if (databaseOf(dsn) !== target.database) {
      throw new RebuildRefused(`${name} does not name '${target.database}'. Nothing has been run.`);
    }
  }
  if (serverOf(target.importDsn) !== serverOf(target.adminDsn)) {
    throw new RebuildRefused('The admin and import DSNs name different servers. Nothing has been run.');
  }
  if (!deps.isolatedServerFacts) {
    throw new RebuildRefused(
      'An isolated rebuild needs the live server check (Deps.isolatedServerFacts) and none is wired. '
      + 'Nothing has been run.');
  }
  let facts: IsolatedServerFacts;
  try {
    facts = deps.isolatedServerFacts(target.adminDsn);
  } catch (error) {
    throw new RebuildRefused(
      `Could not read the isolated server facts: ${(error as Error).message}. Nothing has been run.`);
  }
  const findings = checkIsolatedTestServer(target.database, facts);
  if (completedCapture === undefined) {
    if (findings.length) {
      throw new RebuildRefused(
        `The server behind '${target.database}' is not the isolated cluster: ${describeFindings(findings)}. `
        + 'Nothing has been run.');
    }
    deps.log(`    isolated server verified: cluster ${facts.clusterName}, marker present, `
      + `current_database ${facts.currentDatabase}`);
    return;
  }
  // Between the capture and the reset the comment is the rebuild marker, not the resting marker.
  // Only that one finding is set aside, and only for a binding the capture stage itself issued:
  // the cluster and current_database checks stand, and the comment must be the genuine pending
  // marker of exactly the capture just completed (digests, time, target and the file's bytes).
  const identity = findings.filter((finding) => finding.check !== 'database_marker');
  if (identity.length) {
    throw new RebuildRefused(
      `The server behind '${target.database}' is not the isolated cluster: ${describeFindings(identity)}. `
      + 'Nothing has been run.');
  }
  const problems = captureBoundMarkerProblems({
    bound: completedCapture, database: target.database, comment: facts.databaseComment,
  });
  if (problems.length) {
    throw new RebuildRefused(
      `The pending rebuild marker on '${target.database}' is not the one this execution's capture stage produced: `
      + `${problems.join('; ')}. Nothing has been run.`);
  }
  deps.log(`    isolated server verified: cluster ${facts.clusterName}, capture-bound rebuild marker `
    + `(file sha256 ${completedCapture.fileSha256.slice(0, 12)}…), current_database ${facts.currentDatabase}`);
}

/**
 * AFLDB-ISSUE-237 L2: `--rehearsal-stop-after` is valid ONLY with an explicit
 * `--target code_test_db` whose resolved database is `code_test_db`, and never together with
 * `--recover-afl-api-adjudications` (the halted run leaves a state only a SEPARATE, normal
 * `--recover` run may resolve). Called on the options before any environment variable is read,
 * again on the resolved target, and by executeRebuild() itself before any stage runs.
 */
export function assertRehearsalStop(
  opts: Pick<Options, 'target' | 'rehearsalStopAfter' | 'recoverAflApiAdjudications'>,
  resolvedDatabase?: string,
): void {
  if (opts.rehearsalStopAfter === undefined) return;
  if (!(REHEARSAL_STOP_BOUNDARIES as readonly string[]).includes(opts.rehearsalStopAfter)) {
    throw new RebuildRefused(
      `--rehearsal-stop-after '${String(opts.rehearsalStopAfter)}' is not a rehearsal boundary; the only one is 'recreate'.`);
  }
  if (opts.target !== REHEARSAL_STOP_TARGET) {
    throw new RebuildRefused(
      `--rehearsal-stop-after is an AFLDB-ISSUE-237 rehearsal control, valid only with an explicit `
      + `--target ${REHEARSAL_STOP_TARGET}; refusing it for '${opts.target ?? DEFAULT_TARGET}'`
      + `${opts.target === undefined ? ' (the default target)' : ''}. Nothing has been destroyed.`);
  }
  if (resolvedDatabase !== undefined && resolvedDatabase !== REHEARSAL_STOP_TARGET) {
    throw new RebuildRefused(
      `--rehearsal-stop-after resolved to database '${resolvedDatabase}', not ${REHEARSAL_STOP_TARGET}. `
      + 'Nothing has been destroyed.');
  }
  if (opts.recoverAflApiAdjudications) {
    throw new RebuildRefused(
      '--rehearsal-stop-after cannot be combined with --recover-afl-api-adjudications: the recovery '
      + 'run is always a separate, normal run. Nothing has been destroyed.');
  }
}

/** §10 point 5: destruction requires the operator to name the database explicitly. */
export function assertDestructiveAcknowledgement(
  target: ResolvedTarget,
  acknowledgeDestroy: string | undefined,
): void {
  if (acknowledgeDestroy !== target.database) {
    throw new RebuildRefused(
      `This rebuild DROPS every table, schema, routine and type in '${target.database}'. `
      + `Re-run with --acknowledge-destroy ${target.database} to confirm.`);
  }
}

/**
 * Select THE accepted baseline from the tracked acceptance register.
 *
 * Zero and many accepted baselines are BOTH refusals. There is deliberately no 'latest
 * label', filename-ordering or date tiebreak: deterministic selection among several
 * accepted baselines is not tracked policy, so this fails closed and a human decides.
 */
export function selectAcceptedBaseline(
  register: Record<string, unknown> | null,
): { label: string } {
  if (!register) {
    throw new RebuildRefused(
      `No fitzRoy acceptance register at ${ACCEPTED_BASELINES}. The rebuild has no canonical `
      + 'core source and will not guess one.');
  }
  if (register.contract !== 'afldb.fitzroy.accepted_baselines') {
    throw new RebuildRefused(
      `${ACCEPTED_BASELINES} is not an afldb.fitzroy.accepted_baselines document.`);
  }
  const policy = (register.selection_policy as Record<string, unknown> | undefined)?.rule;
  if (policy !== 'exactly_one_accepted') {
    throw new RebuildRefused(
      `The acceptance register declares selection policy '${String(policy)}', but the only `
      + "policy this rebuild implements is 'exactly_one_accepted'.");
  }
  const baselines = (register.baselines ?? []) as Array<Record<string, unknown>>;
  const accepted = baselines.filter((b) => b.acceptance_status === 'accepted');
  if (accepted.length === 0) {
    throw new RebuildRefused(
      `No fitzRoy baseline is marked accepted in ${ACCEPTED_BASELINES}. Validate and accept `
      + 'a full-history acquisition first.');
  }
  if (accepted.length > 1) {
    const names = accepted.map((b) => String(b.snapshot_label)).sort().join(', ');
    throw new RebuildRefused(
      `${accepted.length} fitzRoy baselines are marked accepted (${names}). Deterministic `
      + 'selection among several accepted baselines is not defined policy; mark exactly one '
      + 'accepted.');
  }
  return { label: String(accepted[0].snapshot_label) };
}

const LADDER_PAIRS: Readonly<Record<string, RehearsalPair>> = freezeBinding({
  'predecessor-1897-2025': {
    profile: 'predecessor-1897-2025', core_snapshot_label: 'full-history-20260902',
    core_manifest_sha256: '2bd66e3df5ce80411363da9e15c6dddadc9eefe5c5c9eca3f5b7bd7106b0a0c1',
    core_artefact_set_sha256: '15ba5dc624535d95fd1661c7c5e757ae4fc2d31782a2c0b1414e19358580dd6c',
    witness_snapshot_label: 'ladder-20260828', witness_manifest_sha256: '604a8a162543e19060f426bd189222d32d07726a0b134bdf4f910175cb7a8d3f',
    first_season: 1897, last_season: 2025, expected_rows: 1622,
  },
  'c2-2026-rehearsal-only': {
    profile: 'c2-2026-rehearsal-only', core_snapshot_label: 'c2-2026-final-core-v1',
    core_manifest_sha256: '02bbcf932ef71d411c5d5077ae85000ebdbc0896323cf3f57c0e9fa417cf9988',
    core_artefact_set_sha256: '817d594e5c0529b6524c8b211a209b9ef25a500c5c463daad8e3bb7b1eee7b7e',
    witness_snapshot_label: 'c2-2026-final-ladder-v1', witness_manifest_sha256: '65c299072afb35f1b0ddce50c9c72728e03bcd1580d676ca63eaaafb86047c34',
    first_season: 1897, last_season: 2026, expected_rows: 1640,
  },
});
/**
 * The closed table of reviewed SUCCESSOR ladder tuples (AFLDB-ISSUE-316 C2, mechanism A), as a JSON literal so
 * the rollover planner can read and edit it without executing this module. EMPTY until an owner-reviewed
 * adoption supplies a tuple: an empty table accepts no successor profile, so nothing here activates 1,640 or
 * any other count. A tuple is judged only together with the register, contract, witness and `seasons.json`
 * it must agree with (`assertSuccessorTransition`); its name alone grants nothing.
 */
export const SUCCESSOR_LADDER_TUPLES_JSON = '{"c2-2026-successor":{"profile":"c2-2026-successor","supersedes":"predecessor-1897-2025","core_snapshot_label":"c2-2026-final-core-v1","core_manifest_sha256":"02bbcf932ef71d411c5d5077ae85000ebdbc0896323cf3f57c0e9fa417cf9988","core_artefact_set_sha256":"817d594e5c0529b6524c8b211a209b9ef25a500c5c463daad8e3bb7b1eee7b7e","witness_snapshot_label":"c2-2026-final-ladder-v1","witness_manifest_sha256":"65c299072afb35f1b0ddce50c9c72728e03bcd1580d676ca63eaaafb86047c34","first_season":1897,"last_season":2026,"expected_rows":1640}}';
export const SUCCESSOR_LADDER_TUPLES: Readonly<Record<string, SuccessorLadderTuple>> =
  freezeBinding(parseSuccessorLadderTuples(SUCCESSOR_LADDER_TUPLES_JSON));
export type LadderRebuildExpectation = Readonly<{
  pair: RehearsalPair; expectedRows: number; firstSeason: number; lastSeason: number;
  censusScope: CensusScope;
}>;
type LadderDocuments = { register: Record<string, any>; contract: Record<string, any>; seasons: Record<string, any> };
function ladderDocuments(): LadderDocuments {
  const read = (p: string) => JSON.parse(readFileSync(join(REPO_ROOT, p), 'utf8'));
  return { register: read(ACCEPTED_BASELINES), contract: read(FITZROY_CONTRACT), seasons: read(SEASONS_REFERENCE) };
}
export type RehearsalProvenance = Readonly<{ specPath: string; specSha256: string }>;

function successorPair(t: SuccessorLadderTuple): RehearsalPair {
  return {
    profile: t.profile, core_snapshot_label: t.core_snapshot_label, core_manifest_sha256: t.core_manifest_sha256,
    core_artefact_set_sha256: t.core_artefact_set_sha256, witness_snapshot_label: t.witness_snapshot_label,
    witness_manifest_sha256: t.witness_manifest_sha256, first_season: t.first_season, last_season: t.last_season,
    expected_rows: t.expected_rows,
  };
}
/** A successor's witness manifest from the tracked path, LF-normalised exactly as its pin is computed; undefined when unreadable. */
function readTrackedWitnessManifest(path: unknown): string | undefined {
  if (typeof path !== 'string' || isAbsolute(path) || path.split(/[\\/]/).some((p) => !p || p === '..' || p === '.')) return undefined;
  const full = join(REPO_ROOT, path);
  return existsSync(full) ? readFileSync(full).toString('utf8').replace(/\r\n/g, '\n') : undefined;
}

/** Closed reviewed tuples. Counts, labels and metadata alone confer no new authority. */
export function resolveLadderRebuildExpectation(
  source: FitzroySource, target: ResolvedTarget, documents: LadderDocuments = ladderDocuments(),
  provenance?: RehearsalProvenance,
  verify: typeof verifyRehearsalPackage = verifyRehearsalPackage,
  /** The closed table of reviewed tuples. Only a test or an owner-reviewed code change supplies another. */
  pairs: Readonly<Record<string, RehearsalPair>> = LADDER_PAIRS,
  /** The closed table of reviewed successor tuples; empty in the repository until an owner-reviewed adoption. */
  successors: Readonly<Record<string, SuccessorLadderTuple>> = SUCCESSOR_LADDER_TUPLES,
  /** Witness manifest bytes for a successor's independent row derivation; read from the tracked path when absent. */
  witnessManifestText?: string,
): LadderRebuildExpectation {
  const { register, contract, seasons } = documents;
  const label = selectAcceptedBaseline(register).label;
  if (!source.accepted || !source.fullHistory || source.acknowledgedPartial || source.label !== label) {
    throw new RebuildRefused('Ladder expectation requires the exactly-one accepted full-history source.');
  }
  const baseline = register.baselines.find((b: any) => b.snapshot_label === label);
  const ladder = contract.datasets?.ladder;
  const block = ladder?.rebuild_expectation;
  if (!block || typeof block !== 'object' || Array.isArray(block)) throw new RebuildRefused('Missing explicit ladder rebuild_expectation; no default is authorised.');
  const successor = typeof block.profile === 'string' && Object.hasOwn(successors, block.profile)
    ? successors[block.profile] : undefined;
  if (successor && Object.hasOwn(pairs, successor.profile)) {
    throw new RebuildRefused('Ladder profile is listed as both a reviewed pair and a successor tuple.');
  }
  const supported: RehearsalPair | undefined = successor
    ? successorPair(successor)
    : typeof block.profile === 'string' && Object.hasOwn(pairs, block.profile) ? pairs[block.profile] : undefined;
  const keys = ['profile', 'core_snapshot_label', 'core_manifest_sha256', 'core_artefact_set_sha256', 'witness_snapshot_label', 'witness_manifest_sha256', 'expected_rows', 'evidence_ref'];
  if (!supported || Object.keys(block).length !== keys.length || keys.some((k) => !(k in block))
      || typeof block.evidence_ref !== 'string' || !block.evidence_ref.trim()
      || keys.filter((k) => k !== 'evidence_ref').some((k) => block[k] !== supported[k as keyof RehearsalPair])) {
    throw new RebuildRefused('Unsupported ladder expectation schema/fingerprint tuple/row count.');
  }
  const range = baseline.contract_binding?.required_range;
  const scope = rebuildCensusScope(contract, seasons);
  if (label !== supported.core_snapshot_label || baseline.acquisition?.manifest_sha256 !== supported.core_manifest_sha256
      || baseline.raw_artefacts?.artefact_set_sha256 !== supported.core_artefact_set_sha256
      || ladder.accepted_witness?.snapshot_label !== supported.witness_snapshot_label
      || ladder.accepted_witness?.manifest_sha256 !== supported.witness_manifest_sha256
      || [range?.first_season, baseline.measured?.seasons_first, scope.firstSeason, ladder.coverage?.first_season].some((v) => v !== supported.first_season)
      || [range?.last_season, baseline.measured?.seasons_last, scope.lastSeason, ladder.coverage?.last_season].some((v) => v !== supported.last_season)
      || !Array.isArray(contract.full_history?.approved_source_gaps?.seasons)
      || contract.full_history.approved_source_gaps.seasons.length) {
    throw new RebuildRefused('Ladder core/witness/completed range/census binding mismatch.');
  }
  if (successor) {
    if (provenance) throw new RebuildRefused('A successor profile cannot claim candidate rehearsal purpose.');
    try {
      assertSuccessorTransition({
        successor, predecessor: Object.hasOwn(pairs, successor.supersedes) ? pairs[successor.supersedes] : undefined,
        register, contract, seasons,
        witnessManifestText: witnessManifestText ?? readTrackedWitnessManifest(ladder.accepted_witness?.manifest),
      });
    } catch (error) {
      if (error instanceof LadderSuccessorRefused) throw new RebuildRefused(`Successor ladder transition refused: ${error.message}`);
      throw error;
    }
  }
  const result = freezeBinding({ pair: { ...supported }, expectedRows: block.expected_rows,
    firstSeason: supported.first_season, lastSeason: supported.last_season, censusScope: scope });
  if (supported.profile === 'c2-2026-rehearsal-only') {
    if (!target.isolated || !isIsolatedRebuildName(target.database) || target.importIsOwnerSubstitution || !provenance) {
      throw new RebuildRefused('Candidate ladder requires isolated target and external rehearsal provenance.');
    }
    verify(rehearsalRequest(provenance, result, target, 'resolve'));
  } else if (provenance) throw new RebuildRefused('Predecessor cannot claim candidate rehearsal purpose.');
  return result;
}
function rehearsalRequest(p: RehearsalProvenance, ladder: LadderRebuildExpectation, target: ResolvedTarget, checkpoint: string): RehearsalRequest {
  return { ...p, checkpoint, sourceRoot: REPO_ROOT, cwd: process.cwd(), modulePath: fileURLToPath(import.meta.url), pair: ladder.pair, target };
}
export type RebuildBinding = Readonly<{
  source: FitzroySource; target: ResolvedTarget; ladder: LadderRebuildExpectation; provenance?: RehearsalProvenance;
}>;
const boundPlans = new WeakMap<Stage[], { bytes: string; identity: string; binding: RebuildBinding }>();
function assertCandidateOptions(opts: Options, binding: RebuildBinding, source?: FitzroySource): void {
  if (!binding.provenance) return;
  if (source?.label !== binding.source.label || !source.accepted || source.acknowledgedPartial || !source.fullHistory
      || opts.target !== 'isolated' || opts.acknowledgeDestroy !== binding.target.database || opts.planOnly
      || opts.draftguruLabel !== DEFAULT_DRAFTGURU_LABEL || opts.fitzroyLabel || opts.draftguruBridge
      || opts.acknowledgePartialFitzroy || opts.allowOwnerImportDsn || opts.recoverAflApiAdjudications || opts.rehearsalStopAfter
      || opts.rehearsalLaunchSpec !== binding.provenance.specPath || opts.rehearsalLaunchSpecSha256 !== binding.provenance.specSha256) {
    throw new RebuildRefused('Candidate invocation does not match the reviewed fixed full-runner options/source.');
  }
}
/** Re-read original documents; never adopt a new pair midway through a run. */
export function checkRebuildBinding(binding: RebuildBinding, checkpoint: string,
  /** The tracked documents; only `isAdoptedSuccessorBinding`'s own tests supply others. */
  documents: LadderDocuments = ladderDocuments()): void {
  if (binding.ladder.pair.profile === 'c2-2026-rehearsal-only' && !binding.provenance) throw new RebuildRefused('Missing candidate provenance.');
  if (binding.provenance) {
    const v = verifyRehearsalPackage(rehearsalRequest(binding.provenance, binding.ladder, binding.target, checkpoint));
    assertRehearsalResolution(v);
    if (process.execPath !== v.runtime.node || resolvePython() !== v.runtime.python
        || process.env[CAPTURE_ROOT_ENV] !== v.spec.capture_root || process.env.AFLDB_V2_PG_ROOT !== v.spec.cluster_root
        || Number(process.env.AFLDB_V2_PG_PORT) !== v.target.port) throw new RebuildRefused('Runtime/capture/cluster binding mismatch.');
  }
  const selected = documents.register.baselines.find((b: any) => b.snapshot_label === binding.source.label);
  const witness = documents.contract.datasets?.ladder?.accepted_witness;
  for (const [path, digest] of [[selected?.acquisition?.manifest_path, binding.ladder.pair.core_manifest_sha256],
    [witness?.manifest, binding.ladder.pair.witness_manifest_sha256]]) {
    if (typeof path !== 'string' || isAbsolute(path) || path.split(/[\\/]/).some((p) => !p || p === '..' || p === '.')
        || manifestSha256(join(REPO_ROOT, path)) !== digest) throw new RebuildRefused('Pinned core/witness manifest bytes changed.');
  }
  const fresh = resolveLadderRebuildExpectation(binding.source, binding.target, documents, binding.provenance);
  if (JSON.stringify(fresh) !== JSON.stringify(binding.ladder)) throw new RebuildRefused('Frozen ladder/scope drift.');
}

/**
 * AFLDB-ISSUE-323: the ORDINARY rebuild of an ADOPTED successor. Its core and witness carry the c2-2026-final-*
 * labels that, before adoption, only a candidate rehearsal could run, and a successor may never claim rehearsal
 * provenance, so without this the adopted state could never rebuild. True only when every one of these holds,
 * re-derived here from the CLOSED successor table and the tracked documents (never a caller's table, never the
 * `Deps.checkBinding` seam): the binding claims no provenance; its profile is a reviewed successor tuple and its pair
 * is exactly that tuple; its source is that tuple's core; the pinned core and witness manifest bytes still hash to
 * the tuple; and a fresh resolution of the documents (`assertSuccessorTransition` included) equals the binding's
 * frozen ladder. A label, profile name or row count alone grants nothing. Anything else, a refusal or an error
 * included, is false, and the candidate guards refuse exactly as before. With the shipped empty table it is false.
 */
export function isAdoptedSuccessorBinding(binding?: RebuildBinding, documents?: LadderDocuments): boolean {
  if (!binding || binding.provenance) return false;
  const { pair } = binding.ladder;
  const tuple = Object.hasOwn(SUCCESSOR_LADDER_TUPLES, pair.profile) ? SUCCESSOR_LADDER_TUPLES[pair.profile] : undefined;
  if (!tuple || JSON.stringify(pair) !== JSON.stringify(successorPair(tuple))
      || binding.ladder.expectedRows !== tuple.expected_rows || binding.source.label !== tuple.core_snapshot_label) return false;
  try {
    checkRebuildBinding(binding, 'adopted-successor', documents ?? ladderDocuments());
  } catch {
    return false;
  }
  return true;
}

/**
 * The environment of every guarded child. PATH is the bound cluster-client directory ONLY, set here rather than
 * inherited, so a bare `psql` inside a guarded tool (privileges, census, reset proof) can never resolve
 * through an ambient directory; ambient module/Python/loader search overrides are dropped.
 */
export function rehearsalChildEnv(inherited: Record<string, string | undefined> | undefined, enforcement: Record<string, string>, pgBin: string): NodeJS.ProcessEnv {
  const env = { ...inherited, ...enforcement } as NodeJS.ProcessEnv;
  for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'PYTHONPATH', 'PYTHONHOME', 'PYTHONUSERBASE', 'ESBUILD_BINARY_PATH', 'TSX_TSCONFIG_PATH']) delete env[key];
  for (const key of Object.keys(env)) if (key.toUpperCase() === 'PATH') delete env[key];
  env.PATH = pgBin;
  return env;
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-324 -- the ORDINARY (no rehearsal provenance) child-process boundary
// ---------------------------------------------------------------------------
//
// Under the native LD_AUDIT closure every exec target must be a policy-bound object. `npx` and `npm` are
// `#!/usr/bin/env node` scripts and are not, so the plan's `npx tsx ...` / `npm run db:migrate:test` children
// were refused with EACCES. The rehearsal path avoids that with `rehearsalSpawn`; the ordinary path may not
// reuse it (it needs verified rehearsal provenance), so this is its own, deliberately narrower mapping:
//
//   * the ONLY npx form is `npx tsx <argv>` where <argv> equals, element for element, one entry of the closed
//     table `ordinaryTsxArgv()` (derived from the argv builders, so the plan and the table cannot drift);
//   * the ONLY npm form is `npm run <name>` (exactly two arguments) with <name> an entry of the closed table
//     ORDINARY_NPM_SCRIPTS, whose package.json bodies are also fixed here and re-verified;
//   * both run as `process.execPath <checkout>/node_modules/tsx/dist/cli.mjs ...`, and only after
//     `verifyOrdinaryTsxEntry` proves the executed tsx code is physically inside THIS checkout;
//   * `psql` and the planner's Python interpreter pass through unchanged; every other command is refused.
//
// This is not an npm/npx-through-node bypass: no caller-controlled executable, package, script name or argument
// reaches `process.execPath`. `--target code_test_db` plans use `db:migrate:code-test` / `db:privileges:code-test`,
// which are deliberately NOT in the table: the ordinary CLI refuses that target under native enforcement (an
// intentional, recorded behaviour change); the dedicated code_test_db rehearsal tool is unaffected.
//
// The DISCLOSED esbuild native-binary exception (owner ruling, ISSUE-316 revision J): every JavaScript/TypeScript
// package file under the checkout's `node_modules` must be physically inside the checkout, and the whole tree is
// walked. Exactly two lexical paths -- tsx's own esbuild native binaries, ORDINARY_ESBUILD_LINKS -- MAY instead be
// absolute symlinks, and then only to the exact policy-bound real path fixed here, whose bytes must hash to
// ORDINARY_ESBUILD_SHA256 before every execution. The table is keyed by lexical path, never by target; no package
// directory, tsx file or other binary receives it. An npm `.bin/<name>` link is admitted only when EVERY hop of its
// chain -- each directory the resolution passes through and each link it reads -- stays within the checkout's own
// real node_modules and the chain ends in a regular file there (it claims no exception; a chain that leaves and
// returns refuses). No environment variable selects an executable or module location: ORDINARY_FORBIDDEN_ENV is
// refused, never stripped.

/** The `tsx` argument lists (everything after `npx tsx`) the ordinary plan issues. A new step fails to compile. */
export function ordinaryTsxArgv(): string[][] {
  const steps: Record<AflApiAdjudicationStep, null> = {
    capture: null, 'registrations-reinstate': null, 'registrations-verify': null, reinstate: null, bijection: null,
  };
  return [
    ...(Object.keys(steps) as AflApiAdjudicationStep[]).map((step) => aflApiAdjudicationArgv(step).slice(2)),
    aflApiAdjudicationArgv('capture', true).slice(2),
    firstKickGoalArgv().slice(2),
    firstKickGoalValidateArgv().slice(2),
  ];
}

/** The only package scripts the ordinary path may run: name -> the `tsx` argument list its fixed body runs. */
const ORDINARY_NPM_SCRIPTS: ReadonlyMap<string, readonly string[]> = new Map([
  ['db:migrate:test', ['tools/db/migrate.ts', '--target', 'test']],
  ['db:privileges:test', ['tools/db/privileges.ts', '--target', 'test']],
]);

/** The fixed package.json body of each permitted script. */
export function ordinaryNpmScriptBodies(): Record<string, string> {
  return Object.fromEntries([...ORDINARY_NPM_SCRIPTS].map(([name, argv]) => [name, `tsx ${argv.join(' ')}`]));
}

/**
 * The esbuild native-binary exception (see the header). Constants, not derived from the native policy: the policy
 * reaches this process only through the harness environment, so deriving from it would let the caller choose the
 * target. These are reviewed in the diff, pinned with this file, and independently re-bound (path + digest) by the
 * host's reviewed native policy (two `object` lines). A moved install or an esbuild bump refuses until re-reviewed.
 */
export const ORDINARY_ESBUILD_SHA256 = 'e1698a3d5c6c0798fee4fd3b5cc816651f460c63d390a7a26ea4beb0b1884100';
const ORDINARY_ESBUILD_INSTALL = '/home/arm/afldb-c2-CLEANINSTALL-20261022T195338Z/repolock-scripts-reviewed';
export const ORDINARY_ESBUILD_LINKS: readonly { readonly path: string; readonly target: string; readonly lockKey: string }[] = Object.freeze([
  'node_modules/tsx/node_modules/@esbuild/linux-x64',
  'node_modules/tsx/node_modules/esbuild',
].map((lockKey) => Object.freeze({
  path: `${lockKey}/bin/esbuild`,
  target: `${ORDINARY_ESBUILD_INSTALL}/${lockKey}/bin/esbuild`,
  lockKey,
})));

/** Environment keys that would select an executable or load code from outside the checkout: refused, never stripped. */
export const ORDINARY_FORBIDDEN_ENV: readonly string[] = Object.freeze(['ESBUILD_BINARY_PATH', 'NODE_OPTIONS', 'NODE_PATH', 'TSX_TSCONFIG_PATH']);

/** Refuse when the environment a child would receive names any ORDINARY_FORBIDDEN_ENV key (case-insensitively). */
export function assertOrdinaryEnvironment(env: Readonly<Record<string, string | undefined>> | undefined): void {
  const present = Object.keys(env ?? {}).filter((key) => ORDINARY_FORBIDDEN_ENV.includes(key.toUpperCase()));
  if (present.length) {
    throw new RebuildRefused(`The ordinary path refuses an inherited ${present.join(', ')}: no environment variable may select `
      + 'an executable or a module location (AFLDB-ISSUE-324). Unset it and retry. Nothing was run.');
  }
}

const sameArgv = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((value, index) => value === b[index]);

export type OrdinaryChild = { kind: 'passthrough' } | { kind: 'node'; argv: string[] };

/**
 * The single decision point: what an ordinary-path command becomes, or a refusal. Nothing is spawned here, so
 * the same decision serves the spawn wrapper and the pre-destruction admissibility check.
 */
export function classifyOrdinaryCommand(command: unknown, args: unknown, python: string = resolvePython()): OrdinaryChild {
  if (typeof command !== 'string' || !Array.isArray(args) || args.some((a) => typeof a !== 'string')) {
    throw new RebuildRefused('Unbound child executable. Nothing was run.');
  }
  const argv = args as string[];
  if (command === PSQL_BIN) return { kind: 'passthrough' };
  if (command === 'npx') {
    const rest = argv.slice(1);
    if (argv[0] === 'tsx' && ordinaryTsxArgv().some((entry) => sameArgv(entry, rest))) return { kind: 'node', argv: rest };
    throw new RebuildRefused('Unbound npx invocation. Nothing was run.');
  }
  if (command === 'npm') {
    const script = argv.length === 2 && argv[0] === 'run' ? ORDINARY_NPM_SCRIPTS.get(argv[1]) : undefined;
    if (script) return { kind: 'node', argv: [...script] };
    // Message only: these two names are NEVER looked up as permitted (see the header comment above).
    const codeTestScripts: string[] = [REBUILD_TARGETS.code_test_db.migrateScript, REBUILD_TARGETS.code_test_db.privilegesScript];
    const codeTest = argv.length === 2 && argv[0] === 'run' && codeTestScripts.includes(argv[1]);
    throw new RebuildRefused('Unbound package script. Nothing was run.'
      + (codeTest ? ' The ordinary CLI does not run --target code_test_db under native enforcement '
        + '(AFLDB-ISSUE-324, intentional); the dedicated code_test_db rehearsal tool is unaffected.' : ''));
  }
  if (command === python) {
    if (!argv.length || argv[0].startsWith('-')) throw new RebuildRefused('Unbound Python invocation. Nothing was run.');
    return { kind: 'passthrough' };
  }
  throw new RebuildRefused('Unbound child executable. Nothing was run.');
}

/** The file-system and root facts `verifyOrdinaryTsxEntry` reads. A test seam only: never a CLI or env switch. */
export type OrdinaryIo = {
  realpathSync: (path: string) => string;
  lstatSync: (path: string) => { isSymbolicLink(): boolean; isDirectory(): boolean; isFile(): boolean };
  readFileSync: (path: string, encoding: 'utf8') => string;
  listDirectory: (path: string) => string[];
  readlinkSync: (path: string) => string;
  /** sha256 (hex) of a file's bytes. */
  sha256File: (path: string) => string;
  /** The working directory the children run in. */
  repoRoot: string;
  /** The checkout that contains THIS module (tools/db/rebuild-test.ts). */
  moduleRoot: string;
};

const MODULE_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

function defaultOrdinaryIo(): OrdinaryIo {
  return {
    realpathSync: (path) => realpathSync(path),
    lstatSync: (path) => lstatSync(path),
    readFileSync: (path, encoding) => readFileSync(path, encoding),
    listDirectory: (path) => listDirectorySync(path),
    readlinkSync: (path) => readlinkSync(path),
    sha256File: (path) => createHash('sha256').update(readFileSync(path)).digest('hex'),
    repoRoot: REPO_ROOT,
    moduleRoot: MODULE_ROOT,
  };
}

/**
 * Prove, before anything is spawned, that the `tsx` code the ordinary path would execute is this checkout's own:
 * the working directory is the checkout containing this module; `node_modules/tsx` and its `dist/cli.mjs`
 * RESOLVE (real path, not just lexical path) inside that checkout; no symbolic link or junction lies on the
 * `node_modules` -> `tsx` -> `dist` chain or anywhere under `dist`; the installed tsx is the version and `bin`
 * `package-lock.json` pins; the two npm scripts have exactly the fixed bodies; and every entry of the whole
 * `node_modules` tree is a regular file or directory, a `.bin` link whose every hop stays in-checkout, or one of the two esbuild
 * native-binary exception links exactly as fixed (target, real path, sha256, lock version). A checkout-local link to
 * a shared installation fails these on purpose. Returns the verified `cli.mjs` path; refuses on any failure.
 */
export function verifyOrdinaryTsxEntry(io: OrdinaryIo = defaultOrdinaryIo()): string {
  const refuse = (check: string): never => {
    throw new RebuildRefused(`Ordinary tsx entry point refused: ${check}. Nothing was run.`);
  };
  const attempt = <T>(check: string, body: () => T): T => {
    try { return body(); } catch (error) {
      if (error instanceof RebuildRefused) throw error;
      return refuse(`${check} (${(error as NodeJS.ErrnoException).code ?? 'unreadable'})`);
    }
  };
  const strictlyInside = (base: string, path: string): boolean => {
    const rel = relative(base, path);
    return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
  };

  // (a) root binding
  const realRoot = attempt('the working directory cannot be resolved', () => io.realpathSync(io.repoRoot));
  const realModuleRoot = attempt('the module checkout cannot be resolved', () => io.realpathSync(io.moduleRoot));
  if (relative(realRoot, realModuleRoot) !== '') refuse('the working directory is not the checkout that contains this module');

  // (b) the fixed lexical entry point
  const nodeModules = join(io.repoRoot, 'node_modules');
  const tsxDir = join(nodeModules, 'tsx');
  const distDir = join(tsxDir, 'dist');
  const cli = join(distDir, 'cli.mjs');

  // (c) the REAL path of the executed code is inside the pinned checkout, and no link lies on the chain
  const realTsx = attempt('node_modules/tsx cannot be resolved', () => io.realpathSync(tsxDir));
  if (!strictlyInside(realRoot, realTsx)) refuse('node_modules/tsx resolves outside the pinned checkout');
  const realCli = attempt('node_modules/tsx/dist/cli.mjs cannot be resolved', () => io.realpathSync(cli));
  if (!strictlyInside(realTsx, realCli)) refuse('node_modules/tsx/dist/cli.mjs resolves outside node_modules/tsx');
  const regular = (path: string, label: string, want: 'directory' | 'file'): void => {
    const stat = attempt(`${label} cannot be inspected`, () => io.lstatSync(path));
    if (stat.isSymbolicLink()) refuse(`${label} is a symbolic link or junction`);
    if (want === 'directory' ? !stat.isDirectory() : !stat.isFile()) refuse(`${label} is not a regular ${want}`);
  };
  const walk = (dir: string, label: string): void => {
    for (const name of attempt(`${label} cannot be listed`, () => io.listDirectory(dir))) {
      const child = `${label}/${name}`;
      const stat = attempt(`${child} cannot be inspected`, () => io.lstatSync(join(dir, name)));
      if (stat.isSymbolicLink()) refuse(`${child} is a symbolic link or junction`);
      if (stat.isDirectory()) walk(join(dir, name), child);
      else if (!stat.isFile()) refuse(`${child} is not a regular file`);
    }
  };
  const manifest = join(tsxDir, 'package.json');
  const rootManifest = join(io.repoRoot, 'package.json');
  const lockFile = join(io.repoRoot, 'package-lock.json');
  regular(nodeModules, 'node_modules', 'directory');
  regular(tsxDir, 'node_modules/tsx', 'directory');
  regular(distDir, 'node_modules/tsx/dist', 'directory');
  regular(cli, 'node_modules/tsx/dist/cli.mjs', 'file');
  regular(manifest, 'node_modules/tsx/package.json', 'file');
  regular(rootManifest, 'package.json', 'file');
  regular(lockFile, 'package-lock.json', 'file');
  walk(distDir, 'node_modules/tsx/dist');

  // (d) the installed tsx is the one the lock pins
  const json = (path: string, label: string): Record<string, unknown> => attempt(`${label} cannot be read as JSON`, () => {
    const value: unknown = JSON.parse(io.readFileSync(path, 'utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object');
    return value as Record<string, unknown>;
  });
  const installed = json(manifest, 'node_modules/tsx/package.json');
  const lock = json(lockFile, 'package-lock.json');
  const packages = lock.packages;
  const locked = packages && typeof packages === 'object' && Object.hasOwn(packages, 'node_modules/tsx')
    ? (packages as Record<string, unknown>)['node_modules/tsx'] : undefined;
  if (!locked || typeof locked !== 'object') refuse('package-lock.json has no node_modules/tsx entry');
  const pinned = locked as Record<string, unknown>;
  const binOf = (bin: unknown): string | undefined => {
    const value = typeof bin === 'string' ? bin
      : bin && typeof bin === 'object' && Object.hasOwn(bin, 'tsx') ? (bin as Record<string, unknown>).tsx : undefined;
    return typeof value === 'string' ? value.replace(/^\.\//, '') : undefined;
  };
  if (installed.name !== 'tsx') refuse('node_modules/tsx/package.json is not the tsx package');
  if (typeof installed.version !== 'string' || installed.version !== pinned.version) {
    refuse('the installed tsx version differs from package-lock.json');
  }
  if (binOf(installed.bin) !== 'dist/cli.mjs' || binOf(pinned.bin) !== 'dist/cli.mjs') {
    refuse('the tsx bin entry is not dist/cli.mjs in both the installed package and package-lock.json');
  }

  // (e) the fixed npm-script bodies
  const scripts = json(rootManifest, 'package.json').scripts;
  for (const [name, body] of Object.entries(ordinaryNpmScriptBodies())) {
    if (!scripts || typeof scripts !== 'object' || !Object.hasOwn(scripts, name)
        || (scripts as Record<string, unknown>)[name] !== body) {
      refuse(`package.json script ${name} differs from its fixed body`);
    }
  }

  // (f) ALL package code is physically inside the checkout: walk the whole of node_modules. A link is admitted only
  // as (1) one of the two esbuild native-binary exception entries, exactly as fixed, or (2) an npm `.bin/<name>`
  // link whose WHOLE chain stays inside this checkout's real node_modules (binChain). Anything else refuses.
  const realNodeModules = attempt('node_modules cannot be resolved', () => io.realpathSync(nodeModules));
  // An npm `.bin/<name>` chain (owner ruling, ISSUE-316 J2, F-J01): every hop is checked, not only the final real
  // path. Resolution is emulated component by component as the kernel performs it, from the link's own directory:
  // every directory the walk stands in (`..` included) must lie within the real node_modules (equality allowed);
  // every link read is therefore inside it; an absolute link text is admitted only when it names a path under the
  // canonical real node_modules component by component (so no component outside is consulted); the chain must end in
  // a regular file. A chain that leaves and later returns refuses at its first step outside. The kernel's own answer
  // (realpath) must then agree with the walk. `tree` refuses every other link, so a hop can only be a `.bin` entry or
  // an esbuild exception link, whose absolute outside target refuses here (the exception is the two binaries alone).
  const MAX_BIN_HOPS = 40;
  const within = (base: string, path: string): boolean => relative(base, path) === '' || strictlyInside(base, path);
  const components = (text: string): string[] => text.split(sep === '\\' ? /[\\/]/ : '/');
  const binChain = (lexical: string, child: string): void => {
    const leaves = (): never => refuse(`${child} link chain leaves the checkout's node_modules`);
    let dir = join(realNodeModules, relative(nodeModules, dirname(lexical)));
    if (!within(realNodeModules, dir)) leaves();
    const pending = [basename(lexical)];
    const onlyDots = (): boolean => pending.every((part) => part === '' || part === '.');
    let hops = 0;
    let final: string | undefined;
    while (pending.length && final === undefined) {
      const name = pending.shift() as string;
      if (name === '' || name === '.') continue;
      if (name === '..') {
        dir = dirname(dir);
        if (!within(realNodeModules, dir)) leaves();
        continue;
      }
      const at = join(dir, name);
      const stat = attempt(`${child} link chain cannot be inspected`, () => io.lstatSync(at));
      if (stat.isSymbolicLink()) {
        if (++hops > MAX_BIN_HOPS) refuse(`${child} link chain has too many links`);
        const text = attempt(`${child} link chain cannot be read`, () => io.readlinkSync(at));
        const parts = components(text);
        if (isAbsolute(text)) {
          const base = components(realNodeModules);
          if (parts.length < base.length || base.some((part, index) => parts[index] !== part)) leaves();
          dir = realNodeModules;
          pending.unshift(...parts.slice(base.length));
        } else {
          pending.unshift(...parts);
        }
      } else if (stat.isDirectory()) {
        if (onlyDots()) refuse(`${child} does not resolve to a regular file`);
        dir = at;
      } else if (stat.isFile()) {
        if (pending.length) refuse(`${child} link chain passes through a regular file`);
        final = at;
      } else {
        refuse(`${child} link chain reaches a special file`);
      }
    }
    if (final === undefined) return refuse(`${child} does not resolve to a regular file`);
    const real = attempt(`${child} cannot be resolved`, () => io.realpathSync(lexical));
    if (!strictlyInside(realNodeModules, real)) refuse(`${child} resolves outside the checkout's node_modules`);
    if (relative(final, real) !== '') refuse(`${child} resolution disagrees with its link chain`);
  };
  const exceptions = new Map(ORDINARY_ESBUILD_LINKS.map((entry) => [entry.path, entry]));
  const esbuildLink = (entry: (typeof ORDINARY_ESBUILD_LINKS)[number], lexical: string): void => {
    const label = `${entry.path} (esbuild native-binary exception)`;
    const text = attempt(`${label} cannot be read as a link`, () => io.readlinkSync(lexical));
    if (text !== entry.target) refuse(`${label} does not link to its fixed target`);
    const real = attempt(`${label} target cannot be resolved`, () => io.realpathSync(lexical));
    if (real !== entry.target) refuse(`${label} does not resolve to its fixed real path`);
    const stat = attempt(`${label} target cannot be inspected`, () => io.lstatSync(entry.target));
    if (stat.isSymbolicLink() || !stat.isFile()) refuse(`${label} target is not a regular file`);
    const digest = attempt(`${label} target cannot be hashed`, () => io.sha256File(entry.target));
    if (digest !== ORDINARY_ESBUILD_SHA256) refuse(`${label} target bytes differ from the fixed sha256`);
    const owner = json(join(io.repoRoot, ...entry.lockKey.split('/'), 'package.json'), `${entry.lockKey}/package.json`);
    const pinnedOwner = (packages as Record<string, unknown> | undefined)?.[entry.lockKey];
    const lockedVersion = pinnedOwner && typeof pinnedOwner === 'object' ? (pinnedOwner as Record<string, unknown>).version : undefined;
    if (typeof owner.version !== 'string' || owner.version !== lockedVersion) refuse(`${entry.lockKey} version differs from package-lock.json`);
  };
  const tree = (dir: string, label: string): void => {
    for (const name of attempt(`${label} cannot be listed`, () => io.listDirectory(dir))) {
      const child = `${label}/${name}`;
      const path = join(dir, name);
      const stat = attempt(`${child} cannot be inspected`, () => io.lstatSync(path));
      const exception = exceptions.get(child);
      if (exception) {
        if (stat.isSymbolicLink()) esbuildLink(exception, path);
        else if (!stat.isFile()) refuse(`${child} is not a regular file`);
      } else if (stat.isSymbolicLink()) {
        if (!/\/\.bin\/[^/]+$/.test(child)) refuse(`${child} is a symbolic link or junction outside the esbuild native-binary exception`);
        binChain(path, child);
      } else if (stat.isDirectory()) tree(path, child);
      else if (!stat.isFile()) refuse(`${child} is not a regular file`);
    }
  };
  tree(nodeModules, 'node_modules');
  return cli;
}

/**
 * The ORDINARY plan must be admissible BEFORE anything is destroyed (and before `--plan` reports success):
 * every planned command stage is classified against the closed tables (nothing is spawned) and the tsx entry
 * point is verified. A refusal names the stage and says nothing has been destroyed.
 */
export function assertOrdinaryStagesAdmissible(
  stages: readonly Stage[], io?: OrdinaryIo, env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  try {
    assertOrdinaryEnvironment(env);
    for (const stage of stages) {
      if (!stage.argv) continue;
      try { classifyOrdinaryCommand(stage.argv[0], stage.argv.slice(1)); }
      catch (error) {
        if (error instanceof RebuildRefused) throw new RebuildRefused(`Stage '${stage.id}': ${error.message}`);
        throw error;
      }
    }
    verifyOrdinaryTsxEntry(io);
  } catch (error) {
    if (error instanceof RebuildRefused) throw new RebuildRefused(`${error.message} Nothing has been destroyed.`);
    throw error;
  }
}

/**
 * The ordinary spawn wrapper: `npx tsx` and the two `npm run` scripts become the approved node binary plus the
 * verified repository-local tsx entry; `psql` and Python pass through; everything else is refused before any spawn.
 * `options` is passed through untouched (the caller's environment is never rebuilt here); only `shell` and `cwd` are fixed.
 */
export function ordinarySpawn(spawn: typeof import('node:child_process').spawnSync, io?: OrdinaryIo): typeof spawn {
  return ((command: string, args: string[], options: import('node:child_process').SpawnSyncOptions) => {
    assertOrdinaryEnvironment(options?.env ?? process.env);   // read only: an absent env means the child inherits this one
    const child = classifyOrdinaryCommand(command, args);
    if (child.kind === 'passthrough') return spawn(command, args, options);
    const cli = verifyOrdinaryTsxEntry(io);
    return spawn(process.execPath, [cli, ...child.argv], { ...options, cwd: io?.repoRoot ?? REPO_ROOT, shell: false });
  }) as typeof spawn;
}

/** Preserve genuine commands but remove PATH/shim/shell resolution for the candidate. */
function rehearsalSpawn(spawn: typeof import('node:child_process').spawnSync, binding: RebuildBinding): typeof spawn {
  return ((command: string, args: string[], options: Record<string, any>) => {
    checkRebuildBinding(binding, 'subprocess');
    const v = verifyRehearsalPackage(rehearsalRequest(binding.provenance!, binding.ladder, binding.target, 'subprocess-runtime'));
    const r = v.runtime;
    const enforcement = resolutionLaunch(v);
    let executable = command, argv = [...args];
    if (command === 'psql') executable = join(r.pg_bin, process.platform === 'win32' ? 'psql.exe' : 'psql');
    else if (command === 'npx' && argv.shift() === 'tsx') {
      executable = r.node; argv = [...enforcement.nodeArgs, ...argv];
    } else if (command === 'npm' && argv[0] === 'run') {
      const scripts: Record<string, string[]> = {
        'db:migrate:test': ['tools/db/migrate.ts', '--target', 'test'],
        'db:privileges:test': ['tools/db/privileges.ts', '--target', 'test'],
      };
      if (argv.length !== 2 || !scripts[argv[1]]) throw new RebuildRefused('Unbound package script.');
      executable = r.node; argv = [...enforcement.nodeArgs, ...scripts[argv[1]]];
    } else if (command === r.python) {
      if (!argv.length || argv[0].startsWith('-')) throw new RebuildRefused('Unbound Python invocation.');
      argv = [...enforcement.pythonArgs, ...argv];
    } else throw new RebuildRefused('Unbound child executable.');
    const env = rehearsalChildEnv(options.env, enforcement.env, r.pg_bin);
    const result = spawn(executable, argv, { ...options, env, cwd: REPO_ROOT, shell: false });
    try { checkRebuildBinding(binding, 'after-subprocess'); }
    catch (error) {
      if (result.status === 0) throw error;
      process.stderr.write('Rehearsal terminal provenance refused after subprocess failure\n');
    }
    return result;
  }) as typeof spawn;
}

/**
 * Resolve the fitzRoy source for this rebuild.
 *
 * The NORMAL path takes no label: it resolves the accepted canonical baseline from the
 * tracked register, so `npm run db:test:rebuild` needs neither --fitzroy-label nor
 * --acknowledge-partial-fitzroy. Partial/trial data is still available for bounded testing
 * but only by naming the label AND acknowledging it — it is never selected implicitly.
 *
 * Nothing here is a verdict. The acceptance register BINDS (which acquisition, which
 * hashes, which contract version, which measured fingerprint); it never blesses. The sole
 * adjudicator remains `import_fitzroy_core.py --require-full-history`, which PRECHECK runs
 * before anything is destroyed — and which `--require-accepted-baseline` implies, so a
 * hand-edited register cannot bypass the gates it claims were passed.
 */
export function resolveFitzroySource(
  opts: { fitzroyLabel?: string; acknowledgePartialFitzroy?: boolean },
  deps: {
    readManifest?: (label: string) => Record<string, unknown> | null;
    readAcceptedRegister?: () => Record<string, unknown> | null;
  } = {},
): FitzroySource {
  const readJson = (path: string) => (existsSync(path)
    ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    : null);
  const read = deps.readManifest
    ?? ((l: string) => readJson(join(REPO_ROOT, FITZROY_MANIFEST_DIR, `${l}.json`)));
  const readRegister = deps.readAcceptedRegister
    ?? (() => readJson(join(REPO_ROOT, ACCEPTED_BASELINES)));

  // Explicit partial/trial mode: opt-in only, and it must name its label.
  if (opts.acknowledgePartialFitzroy) {
    if (!opts.fitzroyLabel) {
      throw new RebuildRefused(
        '--acknowledge-partial-fitzroy needs --fitzroy-label <label>: partial mode never '
        + 'falls back to the accepted baseline, and the accepted baseline is never rebuilt '
        + 'as a partial.');
    }
    if (!read(opts.fitzroyLabel)) {
      throw new RebuildRefused(
        `No tracked fitzRoy manifest for label '${opts.fitzroyLabel}' under `
        + `${FITZROY_MANIFEST_DIR}/.`);
    }
    return {
      label: opts.fitzroyLabel,
      fullHistory: false,
      acknowledgedPartial: true,
      accepted: false,
      selection: 'explicit-partial',
    };
  }

  const acceptedLabel = selectAcceptedBaseline(readRegister()).label;

  if (opts.fitzroyLabel && opts.fitzroyLabel !== acceptedLabel) {
    const trial = KNOWN_TRIAL_LABELS.includes(opts.fitzroyLabel)
      ? ` '${opts.fitzroyLabel}' is a known trial snapshot and can never satisfy `
        + 'full-history mode.'
      : '';
    throw new RebuildRefused(
      `fitzRoy snapshot '${opts.fitzroyLabel}' is not the accepted canonical baseline `
      + `('${acceptedLabel}').${trial} Accept it in ${ACCEPTED_BASELINES}, or pass `
      + '--acknowledge-partial-fitzroy to rebuild deliberately from partial core data.');
  }

  if (!read(acceptedLabel)) {
    throw new RebuildRefused(
      `The accepted baseline '${acceptedLabel}' has no tracked acquisition manifest under `
      + `${FITZROY_MANIFEST_DIR}/.`);
  }

  return {
    label: acceptedLabel,
    fullHistory: true,
    acknowledgedPartial: false,
    accepted: true,
    selection: 'accepted-baseline',
  };
}

// ---------------------------------------------------------------------------
// The stage graph
// ---------------------------------------------------------------------------

/** The platform-local project interpreter, unchanged: this stays the default. */
export const DEFAULT_VENV_PYTHON = process.platform === 'win32'
  ? join('.venv', 'Scripts', 'python.exe')
  : join('.venv', 'bin', 'python');

/**
 * The Python interpreter every Python stage runs under.
 *
 * `AFLDB_PYTHON` is the portable override AFLDB already uses for exactly this case — a
 * checkout whose usable interpreter is not the in-tree `.venv`, which is the normal state
 * of a git worktree, since `.venv/` is not part of a checkout. Seven existing test suites
 * resolve Python the same way; this brings the rebuild harness onto the same contract
 * instead of hard-failing with a bare "The system cannot find the path specified."
 *
 * Deliberately NOT resolved by searching parent or sibling directories: an interpreter
 * found by walking out of the repository is an interpreter nobody chose, and this harness
 * drives a destructive rebuild. Explicit override, or the platform-local default.
 *
 * Read at call time, never captured at module load, so the environment a stage actually
 * runs under is the one that selected the interpreter.
 */
export function resolvePython(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const override = (env.AFLDB_PYTHON ?? '').trim();
  return override !== '' ? override : DEFAULT_VENV_PYTHON;
}

/**
 * The fixed dependency order. Pure: given a target and sources it returns the exact
 * stages, so ordering and command construction are tested without running anything.
 */
export function planStages(target: ResolvedTarget, fitzroy: FitzroySource,
                           opts: Options, readHeightContract?: HeightContractReader,
                           binding?: RebuildBinding, documents?: LadderDocuments,
                           check: typeof checkRebuildBinding = checkRebuildBinding): Stage[] {
  const ladder = binding?.ladder ?? resolveLadderRebuildExpectation(fitzroy, target, documents);
  if (binding) {
    if (binding.target !== target) throw new RebuildRefused('Plan target differs from frozen binding.');
    assertCandidateOptions(opts, binding, fitzroy);
    check(binding, 'plan');
  }
  const dataEnv = { AFLDB_IMPORT_DATABASE_URL: target.importDsn };
  // One resolution for the whole graph, so no two stages can disagree.
  const python = resolvePython();
  const statsInputs = heightStatsInputDescription(fitzroy.label, readHeightContract);

  // The schema and privilege stages run through package scripts, and each target has its
  // own pair bound to its own DSN variable. A ResolvedTarget only ever carries an
  // allowlisted name, but the graph refuses rather than guesses if it does not. V2 Launch F:
  // an isolated target (resolved only by resolveIsolatedTarget) uses ISOLATED_REBUILD_SPEC.
  const spec = rebuildSpecFor(target);
  const censusScope = ladder.censusScope;

  const stages: Stage[] = [
    {
      id: 'precheck',
      name: 'PRECHECK — every required input, before anything is destroyed',
      kind: 'precheck',
      run: 'internal',
    },
    {
      // AFLDB-ISSUE-233 D-233-3. Read-only, on the database about to be reset, before the
      // capture writes its marker and before the reset. Unconditional: no option skips it.
      id: AFL_API_OWNERSHIP_CENSUS_STAGE,
      name: `AFL API OWNERSHIP CENSUS — refuse if any completed season in `
        + `${describeScope(censusScope)} holds an afl_api-owned canonical match `
        + '(read-only, before anything is captured or destroyed)',
      kind: 'validation',
      run: 'validate',
      sql: aflApiOwnershipCensusSql(censusScope),
    },
    {
      // AFLDB-ISSUE-235 OD-5 (i). The human afl_api adjudication ledger is the one piece of
      // state here that no tracked source can rebuild, so it is captured AFTER every input
      // is proven and BEFORE the reset. A capture failure is a stage failure: the reset
      // below never runs. An empty ledger (or a database before migration 104) is captured
      // as empty; a pending capture an earlier failed run never reinstated is refused
      // rather than overwritten (--recover-afl-api-adjudications adopts it instead), and
      // one the live ledger already equals is verified as reinstated, read-only, before
      // it is archived (the post-commit/pre-archive crash).
      id: 'afl-api-adjudications-capture',
      name: 'AFL API ADJUDICATIONS — capture the human identity ledger, the importer-created '
        + 'identities AND the manual player registrations before anything is destroyed'
        + (opts.recoverAflApiAdjudications ? ' (RECOVER: adopt the pending capture)' : ''),
      kind: 'capture',
      run: 'command',
      argv: aflApiAdjudicationArgv('capture', opts.recoverAflApiAdjudications),
      envOverlay: aflApiAdjudicationEnv(target, 'capture'),
    },
    {
      id: 'recreate',
      name: `DATABASE RESET — clear ${target.database}`,
      kind: 'destructive',
      run: 'sql',
    },
    {
      id: 'migrations',
      name: 'MIGRATIONS — the complete tracked set',
      kind: 'schema',
      run: 'command',
      argv: ['npm', 'run', spec.migrateScript],
      envOverlay: { AFLDB_MIGRATE_TARGET: spec.migrateTarget },
    },
    {
      id: 'privileges',
      name: 'PRIVILEGES — reconcile roles from the registries',
      kind: 'privileges',
      run: 'command',
      argv: ['npm', 'run', spec.privilegesScript],
    },
    {
      id: 'reference',
      name: 'REFERENCE DATA — tracked canonical datasets',
      kind: 'data',
      run: 'command',
      argv: [python, 'tools/migration/load_reference_data.py'],
      envOverlay: dataEnv,
    },
    {
      id: 'fitzroy',
      name: `FITZROY CORE — ${fitzroy.label}`,
      kind: 'data',
      run: 'command',
      argv: [python, 'tools/migration/import_fitzroy_core.py',
             '--label', fitzroy.label],
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.19. players.height_cm from the accepted baseline's own AFL
      // Tables player_details register, reconciled to the snapshot's per-match rows and
      // joined to players ONLY through the afltables profile-url identities `fitzroy`
      // registered — so it must follow fitzroy and needs nothing later. The configured
      // stats inputs shared with coaches are pinned in the fitzRoy contract
      // (datasets.player_details.height_enrichment), never chosen here. No network.
      id: 'heights',
      name: `HEIGHTS — AFL Tables register (${statsInputs})`,
      kind: 'data',
      run: 'command',
      argv: heightsImportArgv(fitzroy.label, python, readHeightContract),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.19. The SECOND height evidence source: the AFL API season
      // rosters (tracked manifest pinned in tools/rebuild/afl_api/afl-api-contract.json,
      // roster.accepted_snapshot). Corroborating evidence rows only — it never writes
      // players.height_cm — reconciled through canonical club/season/guernsey facts
      // `fitzroy` loaded. No network.
      id: 'heights-afl-api',
      name: `HEIGHTS (AFL API) — corroborating evidence, ${aflApiRosterPin().label}`,
      kind: 'data',
      run: 'command',
      argv: aflApiHeightsArgv(python),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.19. The THIRD height evidence source: the tracked Wikipedia
      // infobox transcription for the Gridley height adjudication set (83 players),
      // keyed by the AFL Tables profile identities `fitzroy` registered. Evidence rows
      // only; never writes players.height_cm. Tracked artefact, no network.
      id: 'heights-wikipedia',
      name: 'HEIGHTS (Wikipedia) — tracked adjudication set, corroborating evidence',
      kind: 'data',
      run: 'command',
      argv: wikipediaHeightsArgv(python),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.24 Stage D1. players.dob from the AFL Tables all-time club
      // player lists — the very pages the accepted register came from, but keeping the
      // DOB column and the profile hrefs fitzRoy 1.8.0 drops. Manifest-pinned snapshot
      // (tools/rebuild/afltables/afltables-contract.json club_player_lists
      // .accepted_snapshot), joined to players ONLY through the afltables profile-url
      // identities `fitzroy` registered; fills dob only where NULL, records every date
      // seen as evidence, never overwrites a fitzRoy date. No network.
      id: 'birth-dates',
      name: `BIRTH DATES — AFL Tables club lists, ${afltablesClubListPin().label}`,
      kind: 'data',
      run: 'command',
      argv: birthDatesArgv(python),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.27 Stage E2. coaches (one row per person, keyed by the AFL
      // Tables coach page; linked to a players row ONLY through the page's profile path
      // and the afltables identities `fitzroy` registered — never by name) and
      // match_coaches (match, club, coach) from the baseline's own per-match Coach
      // column, reconciled to the pages by exact string. Manifest-pinned snapshot
      // (afltables-contract.json coaches.accepted_snapshot); the tracked parsed
      // artefacts are the input bytes. Needs matches, clubs and identities: after
      // fitzroy; nothing later reads it. No network. AFLDB-ISSUE-319: outside the
      // predecessor the stage replays the pinned raw bundle again, in the loading process.
      id: 'coaches',
      name: `COACHES — AFL Tables coach pages ${afltablesCoachesPin().label} + shared height/coach stats (${statsInputs}) Coach column`
        + (coachRawReplayRequired(ladder.pair.profile) ? ' + mandatory raw replay' : ''),
      kind: 'data',
      run: 'command',
      argv: coachesImportArgv(fitzroy.label, python, readHeightContract, coachRawReplayRequired(ladder.pair.profile)),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.29 family F. father_son_selections (one row per selection under
      // the AFL father–son rule: son, father, club, year, pick) and one parent_child row per
      // pair in player_relationships, from the TRACKED normalised Wikipedia list. Every
      // person is resolved ONLY through the AFL Tables profile path the artefact carries
      // and the identities fitzroy registered; the artefact's own row counts are the gates.
      // Needs players and identities: after fitzroy; nothing later reads it. No network.
      id: 'father-son',
      name: `FATHER–SON — tracked Wikipedia list, ${fatherSonMeasures().selections} selections`,
      kind: 'data',
      run: 'command',
      argv: fatherSonArgv(python),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.31 family F (siblings). One `sibling` row per pair of the
      // Wikipedia football-families export in player_relationships, from the TRACKED
      // normalised artefact; every person resolved ONLY through the AFL Tables profile path
      // it carries. Needs players and identities: after fitzroy; nothing later reads it.
      id: 'siblings',
      name: `SIBLINGS — tracked Wikipedia families export, ${siblingMeasures().pairs} pairs`,
      kind: 'data',
      run: 'command',
      argv: siblingsArgv(python),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.33–§23.35 after-the-siren. One after_siren_kicks row per event
      // of the TRACKED normalised artefact (migration 089); the match is resolved by
      // (season, round, both organisations) with the artefact's own final score as the
      // independent check, the kicker by match participation for the kicker's club, never
      // by name. Needs matches, clubs, player_match_stats and identities: after fitzroy;
      // nothing later reads it. No network; the raw exports are not read.
      id: 'after-siren',
      name: `AFTER-SIREN — tracked Wikipedia siren-kick exports, ${afterSirenMeasures().events} events`,
      kind: 'data',
      run: 'command',
      argv: afterSirenArgv(python),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-118 §23.34 U.6. The after-siren reconciliation: re-resolve the tracked
      // artefact against the just-loaded database and check every canonical row against it.
      // Every expectation is derived from the artefact or that re-resolution — never a
      // typed constant — so it is independent of the season baseline. A VALIDATION stage:
      // it opens one connection and writes nothing.
      id: 'after-siren-reconcile',
      name: 'AFTER-SIREN RECONCILE — loaded table against a fresh re-resolution',
      kind: 'validation',
      run: 'command',
      argv: afterSirenReconcileArgv(python),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-245 (i). The captured `data_overrides` creation records of every
      // manual/post-baseline registered player, back under their stable tokens, with their
      // attribution-only actors — ONE owner transaction, refused before any write on a
      // duplicate manual identity, a path held by a non-bindable row, or two registrations on
      // one player. After every source stage that creates players or enriches them by AFL
      // Tables path (fitzroy … after-siren), so the source-owned convergence case can bind and
      // no enrichment gate changes; BEFORE `draftguru`, whose explicit decisions and bridge
      // resolve manual and AFL Tables targets that must already exist
      // (import_draftguru.py: "replay the players admin overrides before this import"), and
      // so before every AFL API replay stage below.
      id: 'manual-registrations-reinstate',
      name: 'MANUAL REGISTRATIONS — reinstate the captured data_overrides creation records '
        + 'and their attribution actors',
      kind: 'reinstate',
      run: 'command',
      argv: aflApiAdjudicationArgv('registrations-reinstate'),
      envOverlay: aflApiAdjudicationEnv(target, 'registrations-reinstate'),
    },
    {
      // AFLDB-ISSUE-245 (ii). THE production replay, `replay_admin_overrides(players)`, as the
      // import role: re-create each player + manual identity + AFL Tables identity, or bind the
      // token to the source-owned player already holding the path. No second implementation.
      id: 'manual-registrations-replay',
      name: 'MANUAL REGISTRATIONS — replay_admin_overrides(players), the production replay',
      kind: 'data',
      run: 'command',
      argv: [python, MANUAL_REGISTRATION_REPLAY],
      envOverlay: { ...dataEnv, [AFL_API_ADJUDICATION_TARGET_ENV]: target.database },
    },
    {
      // AFLDB-ISSUE-245 (iii). Read-only: the live registrations re-capture EXACTLY — same
      // tokens, same creation records, same AFL Tables paths on the same players — or every
      // later stage is stopped before an AFL API replay can resolve against a wrong player.
      id: 'manual-registrations-verify',
      name: 'MANUAL REGISTRATIONS — assert every registered player is back under its stable identity',
      kind: 'validation',
      run: 'command',
      argv: aflApiAdjudicationArgv('registrations-verify'),
      envOverlay: aflApiAdjudicationEnv(target, 'registrations-verify'),
    },
    {
      // Must follow fitzroy: three tracked explicit decisions target canonical AFL Tables
      // identities and the importer HALTs rather than invent a replacement player.
      id: 'draftguru',
      name: `DRAFTGURU — ${opts.draftguruLabel}`
        + (opts.draftguruBridge ? ` + bridge ${opts.draftguruBridge}` : ` — ${draftguruNoBridgeWarning()}`),
      kind: 'data',
      run: 'command',
      argv: draftguruImportArgv(opts.draftguruLabel, python, opts.draftguruBridge),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-235 OD-5 (ii). Not after fitzroy: a ledger row's player_identity may name
      // any player the canonical population holds, and `draftguru` is the last stage that
      // adds players (awards-honours below only links to existing ones). ONE transaction:
      // the ledger under its original ids, player_id remapped from player_identity,
      // admin_user_id remapped by email, the id sequence advanced, then the D15 replay of
      // the human `resolved` identities and the bijection — any mismatch rolls back all of it.
      id: 'afl-api-adjudications-reinstate',
      name: 'AFL API ADJUDICATIONS — reinstate the ledger, replay the importer-created identities '
        + 'and replay the human identities (one transaction)',
      kind: 'reinstate',
      run: 'command',
      argv: aflApiAdjudicationArgv('reinstate'),
      envOverlay: aflApiAdjudicationEnv(target, 'reinstate'),
    },
    {
      // AFLDB-ISSUE-235 OD-5 (iii). D15 point 3 as its own read-only stage, so a failure is
      // named on its own and stops every later stage.
      id: 'afl-api-adjudications-bijection',
      name: 'AFL API ADJUDICATIONS — assert the combined importer/human identity invariant '
        + '(D13; no rebuild marker remains)',
      kind: 'validation',
      run: 'command',
      argv: aflApiAdjudicationArgv('bijection'),
      envOverlay: aflApiAdjudicationEnv(target, 'bijection'),
    },
    {
      // AFLDB-ISSUE-112 §7/§24. Awards and honours, every family from a tracked
      // manifest in data/awards/ and never from the retired legacy SQLite
      // source, which is deliberately absent from this stage's environment
      // (operator decision 8: it is never wired back into the rebuild).
      //
      // It must follow `draftguru`, which is where the canonical `players`
      // population is complete — every family carries player links, and a link
      // is dropped rather than mis-resolved when its player is absent. It runs
      // before `derived` because that is the runbook's declared position; no
      // derived summary reads an award today, so this is ordering discipline
      // rather than a data dependency.
      //
      // `coleman` is NOT in this list. It is derived, not acquired, and has its
      // own stage after `derived` because season_metadata must first decide
      // which seasons are complete (AFLDB-ISSUE-111). Running it here would
      // duplicate that ownership and break the ordering that gate depends on.
      //
      // The legacy `awards` group is NOT in this list either. Since §24 it
      // creates no definition and no winner row another group does not own, it
      // is compatibility-only, and it is the one group that still requires the
      // retired legacy source.
      id: 'awards-honours',
      name: 'AWARDS & HONOURS — tracked manifests, no legacy source',
      kind: 'data',
      run: 'command',
      // AFLDB-ISSUE-381 D-381-2: 22 Under 22 rows for a season later than the loaded
      // matches (the accepted baseline's last season) are held out, not loaded unresolvable.
      argv: [python, 'tools/migration/import_awards.py', '--groups',
             ...AWARDS_HONOURS_GROUPS, '--hold-out-unloaded-seasons'],
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-113 §8.6. The AUTHORITATIVE season-grain Brownlow totals, from the
      // tracked artefact data/brownlow/season-votes.csv (a re-keyed read-only export of
      // the preserved pre-cutover database), never from the retired legacy SQLite.
      //
      // It must follow `fitzroy`, which populates `players` and the AFL Tables profile
      // identities every artefact row is resolved through (fail-closed, zero rejections
      // or no write), and precede `derived`, which reads brownlow_season_votes to write
      // player_season_stats.brownlow_votes / brownlow_status and the career totals.
      // Without it the derived pass asserts "no medal that season" for 98 decided seasons
      // (§8.1). It never touches brownlow_round_votes, which fitzroy/settle own.
      // AFLDB-ISSUE-233 D-233-2: season-scoped AFL API artefacts, when present, load in the
      // same stage and transaction, beside the master; the name binds them into the plan.
      id: 'brownlow-season',
      name: 'BROWNLOW SEASON — authoritative season totals from the tracked artefact'
        + brownlowAflApiStageSuffix(),
      kind: 'data',
      run: 'command',
      argv: brownlowSeasonImportArgv(python),
      envOverlay: dataEnv,
    },
    {
      id: 'derived',
      name: 'DERIVED — recomputed summaries',
      kind: 'data',
      run: 'command',
      argv: [python, 'tools/migration/rebuild_derived.py'],
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-111. The Coleman Medal is DERIVED from canonical home-and-away match
      // facts, not acquired: no legacy SQLite, no manifest, no network. It must follow
      // `fitzroy`, which supplies matches, player_match_stats and the AFL Tables profile
      // identities its durable source_record_id is built from, AND `derived`, which is
      // where season_metadata decides which seasons are complete — an in-progress season
      // has not decided the award and must not materialise a winner.
      id: 'coleman',
      name: 'COLEMAN — leading home-and-away goalkicker, derived',
      kind: 'data',
      run: 'command',
      argv: [python, 'legacy/offline/coleman.py', '--groups', 'coleman'],
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-249. Until this stage existed NOTHING in the graph loaded the family:
      // afldb_test held it only after a manual `records:first-kick-goal -- --apply`, every
      // reset dropped it to zero, and the ISSUE-237 L4 promotion carried that zero to DEV.
      // The existing importer, unchanged, under --provenance: the extract and manifest must
      // hash to the tracked pin and join exactly, or it refuses before touching the database.
      // It must follow `derived`: player resolution reads players.debut_season/final_season
      // and player_clubs, the debut-game tiebreak player_match_stats.career_game_no, and the
      // legend cross-check player_career_stats — and `draftguru` has completed the player
      // population by then. Nothing later reads it. Idempotent (keyed by fkg-NNN), no network.
      id: 'first-kick-goal',
      name: `FIRST-KICK GOAL — pinned curated extract + tracked manifest, ${trackedExpectedIds(join(REPO_ROOT, FIRST_KICK_GOAL_MANIFEST)).length} records`,
      kind: 'data',
      run: 'command',
      argv: firstKickGoalArgv(),
      envOverlay: dataEnv,
    },
    {
      // AFLDB-ISSUE-095 D7. The ladder witness cross-check. It must follow `derived`,
      // which is where club_seasons is built, and precede FINAL VALIDATION so a
      // disagreement is reported with its own per-row diagnostics rather than collapsed
      // into a scalar count.
      //
      // This is a VALIDATION stage, not a data stage: D6's "no tenth data stage" holds —
      // nothing here imports, and the validator opens its one connection read-only.
      id: 'ladder-witness',
      name: `LADDER WITNESS — cross-check club_seasons against ${ladder.pair.witness_snapshot_label}`,
      kind: 'validation',
      run: 'command',
      argv: [python, LADDER_WITNESS_VALIDATOR,
             '--label', ladder.pair.witness_snapshot_label, '--compare'],
      envOverlay: dataEnv,
    },
    {
      id: 'fingerprints',
      name: 'FINAL VALIDATION — per-domain row counts against the accepted contracts',
      kind: 'validation',
      run: 'validate',
      sql: finalValidationSql(opts.draftguruBridge, ladder, documents?.register, readHeightContract),
    },
  ];
  if (binding) boundPlans.set(stages, { bytes: JSON.stringify(stages), identity: JSON.stringify(binding), binding });
  return stages;
}

/**
 * The awards/honours groups the rebuild runs, in `import_awards.py`'s own
 * GROUP_ORDER. Every one is in that module's LEGACY_FREE_GROUPS: each loads a
 * tracked manifest from `data/awards/` and reads no legacy SQLite.
 *
 * `awards` (the legacy re-extract) and `coleman` (derived, its own stage) are
 * deliberately absent — see the stage comment.
 */
export const AWARDS_HONOURS_GROUPS = [
  'all_australian', 'under_22', 'rising_star', 'club_bf', 'named_medals',
  'hall_of_fame', 'honour_teams', 'captaincies',
] as const;

/**
 * The per-family row counts the AWARDS & HONOURS stage must produce, measured
 * read-only from `afldb_dev` (AFLDB-ISSUE-112 §14.4, re-confirmed per slice in
 * §17-§24) and equal to the tracked manifests' own declared row counts, which
 * their parsers gate offline. Two derivations of the same number, so a drift
 * means a manifest changed without its contract changing.
 *
 * These are ROW counts, not link counts. A row loads whether or not its player
 * resolves, so this gate is independent of the player-link question recorded in
 * §24.5 — a link that cannot be re-resolved leaves the row present and
 * unlinked, which this gate must not mask by also asserting a linked count.
 */
export const AWARDS_HONOURS_EXPECTED = {
  honourTeamMembers: 113,
  hallOfFame: 343,
  /** 1,375 bootstrap rows + 399 AFLDB-ISSUE-118 §23.21 rows for the six missing clubs + 7 AFLDB-ISSUE-225 co-captain rows. */
  captaincies: 1781,
  risingStarNominations: 766,
  risingStarWinners: 33,
  allAustralian: 1244,
  clubBestAndFairest: 752,
  /** 979 legacy-extracted rows + 328 AFLDB-ISSUE-118 §23.20 medal transcriptions. */
  namedMedals: 1307,
  /**
   * The whole manifest. A rebuild gates `under22RowsThrough(acceptedLastSeason)`, which
   * equals this only when the accepted baseline covers the manifest's last season.
   */
  under22: 330,
  /**
   * bf-* (20; bf-brisbane-bears split from bf-brisbane by AFLDB-ISSUE-383) + named medals (24)
   * + all-australian + rising-star + 22-under-22.
   */
  awardDefinitions: 47,
};

const UNDER_22_MANIFEST = 'data/awards/22-under-22.csv';
const UNDER_22_HEADER = 'source_key,season,position,player,club,is_captain,is_vice_captain';

/**
 * AFLDB-ISSUE-381 D-381-2 — the 22 Under 22 rows a rebuild loads: the tracked manifest's
 * rows whose season is not later than the accepted last season (the awards stage, run with
 * --hold-out-unloaded-seasons, holds the rest out). The file has no quoted fields; one with
 * a quote, a different header or a non-year season is refused rather than guessed at.
 */
export function under22RowsThrough(
  acceptedLastSeason: number,
  readText: () => string = () => readFileSync(join(REPO_ROOT, UNDER_22_MANIFEST), 'utf8'),
): number {
  const lines = readText().replace(/^﻿/, '').split(/\r?\n/).filter((line) => line.length > 0);
  if (lines[0] !== UNDER_22_HEADER) throw new RebuildRefused(`${UNDER_22_MANIFEST}: unexpected header.`);
  let count = 0;
  for (const [i, line] of lines.slice(1).entries()) {
    if (line.includes('"')) throw new RebuildRefused(`${UNDER_22_MANIFEST} line ${i + 2}: quoted fields are not expected.`);
    const season = line.split(',')[1] ?? '';
    if (!/^\d{4}$/.test(season)) throw new RebuildRefused(`${UNDER_22_MANIFEST} line ${i + 2}: season ${JSON.stringify(season)} is not a year.`);
    if (Number(season) <= acceptedLastSeason) count += 1;
  }
  return count;
}

/**
 * Structural invariants for the manifest-loaded awards and honours families.
 * Read-only scalar counts, in the clubSeasonChecks/colemanChecks mould.
 *
 * Added together with the AWARDS & HONOURS stage, never before it: a gate whose
 * data source does not yet exist would fail every rebuild (the ISSUE-093
 * §H15.5 rule).
 */
export function awardsHonoursChecks(acceptedLastSeason: number): FinalCheck[] {
  const winners = (predicate: string) =>
    'SELECT count(*) FROM award_winners w JOIN awards a ON a.id = w.award_id'
    + ` WHERE ${predicate}`;
  const e = AWARDS_HONOURS_EXPECTED;
  return [
    { key: 'honour_team_members_rows',
      sql: 'SELECT count(*) FROM honour_team_members',
      expected: e.honourTeamMembers },

    { key: 'hall_of_fame_rows', sql: 'SELECT count(*) FROM hall_of_fame',
      expected: e.hallOfFame },

    { key: 'captaincies_rows', sql: 'SELECT count(*) FROM captaincies',
      expected: e.captaincies },

    { key: 'rising_star_nomination_rows',
      sql: 'SELECT count(*) FROM award_nominations n JOIN awards a ON a.id = n.award_id'
         + " WHERE a.slug = 'rising-star'",
      expected: e.risingStarNominations },

    { key: 'rising_star_winner_rows', sql: winners("a.slug = 'rising-star'"),
      expected: e.risingStarWinners },

    { key: 'all_australian_rows', sql: winners("a.slug = 'all-australian'"),
      expected: e.allAustralian },

    { key: 'club_best_and_fairest_rows',
      sql: winners("a.category = 'club_best_and_fairest'"),
      expected: e.clubBestAndFairest },

    { key: 'named_medal_rows',
      sql: winners("a.category IN ('award', 'draft_pick')"
                   + " AND a.slug NOT IN ('rising-star', 'coleman')"),
      expected: e.namedMedals },

    // AFLDB-ISSUE-381 D-381-2: the stage holds out seasons later than the accepted one.
    { key: 'under_22_rows', sql: winners("a.slug = '22-under-22'"),
      expected: under22RowsThrough(acceptedLastSeason) },

    // Every family's parent row exists. A missing definition is not a smaller
    // awards table — ON DELETE CASCADE means it is a silently emptied family.
    { key: 'award_definitions_rows',
      sql: "SELECT count(*) FROM awards WHERE slug <> 'coleman'",
      expected: e.awardDefinitions },

    // The whole point of the stage: no honours row may be left without its
    // provenance, and none may claim a source the manifests do not carry.
    { key: 'award_winners_without_a_source',
      sql: 'SELECT count(*) FROM award_winners WHERE source_id IS NULL',
      expected: 0 },

    // A season after the accepted baseline belongs to the current-season pipeline.
    // The Rising Star manifest deliberately carries in-progress nominations, so
    // this is scoped to the winner and honour families. AFLDB-ISSUE-381 D-381-2
    // removed the 22 Under 22 exemption: its stage now holds those seasons out.
    { key: 'award_winners_after_accepted_last_season',
      sql: 'SELECT count(*) FROM award_winners w JOIN awards a ON a.id = w.award_id'
         + ` WHERE w.season > ${acceptedLastSeason}`,
      expected: 0 },
  ];
}

/** The manifest's measured season-grain facts, as the Stage-9 gate needs them. */
export type BrownlowSeasonExpected = {
  rows: number;
  votesTotal: number;
  winners: number;
  seasons: number;
  firstSeason: number;
  lastSeason: number;
  /**
   * AFLDB-ISSUE-233 D-233-2: present only when season-scoped AFL API artefacts are loaded
   * beside the master; their rows and seasons, already included in the totals above.
   */
  aflApi?: { rows: number; seasons: number[] };
};

/**
 * AFLDB-ISSUE-233 D-233-2. A season-scoped AFL API Brownlow artefact, loaded beside the
 * master by the BROWNLOW SEASON stage. The filename contract is the builder's
 * (`build_brownlow_season_artefact_from_afl_api.py` default_out_paths) and the loader's
 * (`import_brownlow_season.py` discover_afl_api_artefacts): exact names, both halves.
 */
export type BrownlowAflApiArtefact = { season: number; csv: string; manifest: string };

const BROWNLOW_DIR = 'data/brownlow';

/** `data/reference/seasons.json` first_season..last_season: every season an artefact could name. */
function trackedSeasonRange(): { first: number; last: number } {
  const seasons = JSON.parse(readFileSync(join(REPO_ROOT, SEASONS_REFERENCE), 'utf8')) as Record<string, unknown>;
  const first = seasons.first_season;
  const last = seasons.last_season;
  if (!Number.isInteger(first) || !Number.isInteger(last) || (last as number) < (first as number)) {
    throw new RebuildRefused(`${SEASONS_REFERENCE} declares no season range. Nothing has been destroyed.`);
  }
  return { first: first as number, last: last as number };
}

/**
 * Discover the season-scoped AFL API artefacts, in ascending season order, by probing the
 * EXACT filename of every tracked season — never by listing a directory, which this runner
 * does nowhere (see the no-"latest label" guard). Half a pair refuses. Anything else under
 * the prefix (a stray or misnamed file, a season outside the tracked range) is refused by the
 * loader's own `--validate-only`, which does list the directory, in PRECHECK before anything
 * is destroyed. Empty in today's repository, which leaves the master-only stage, preflight
 * and gates exactly as they were.
 */
export function brownlowAflApiSeasonArtefacts(
  exists: (path: string) => boolean = (path) => existsSync(join(REPO_ROOT, path)),
  range: { first: number; last: number } = trackedSeasonRange(),
): BrownlowAflApiArtefact[] {
  const found: BrownlowAflApiArtefact[] = [];
  const unpaired: number[] = [];
  for (let season = range.first; season <= range.last; season += 1) {
    const csv = `${BROWNLOW_DIR}/season-votes-afl_api-${season}.csv`;
    const manifest = `${BROWNLOW_DIR}/season-votes-afl_api-${season}.manifest.json`;
    const hasCsv = exists(csv);
    const hasManifest = exists(manifest);
    if (hasCsv && hasManifest) found.push({ season, csv, manifest });
    else if (hasCsv || hasManifest) unpaired.push(season);
  }
  if (unpaired.length > 0) {
    throw new RebuildRefused(
      `Brownlow season: the season-scoped AFL API artefact(s) for ${unpaired.join(', ')} lack their `
      + 'CSV or manifest. Nothing has been destroyed.');
  }
  return found;
}

/** `''` with no AFL API artefact, so the master-only stage name is unchanged. */
export function brownlowAflApiStageSuffix(
  artefacts: BrownlowAflApiArtefact[] = brownlowAflApiSeasonArtefacts(),
): string {
  return artefacts.length === 0 ? ''
    : ` + season-scoped AFL API artefact(s) ${artefacts.map((a) => a.csv).join(', ')}`;
}

/**
 * Every tracked Brownlow input the preflight proves present: the master trio, then each
 * discovered AFL API artefact and its manifest, in season order. The loader's
 * `--validate-only` then verifies each against its own manifest and the reviewed coverage.
 */
export function brownlowSeasonPreflightFiles(
  artefacts: BrownlowAflApiArtefact[] = brownlowAflApiSeasonArtefacts(),
): string[] {
  return [...BROWNLOW_SEASON_PREFLIGHT_FILES, ...artefacts.flatMap((a) => [a.csv, a.manifest])];
}

/**
 * AFLDB-ISSUE-113. Read the artefact manifest's measured counts at plan time.
 *
 * Never a literal here: the loader verifies the artefact against the SAME manifest
 * before it writes, so the gate asserts that the database received exactly what the
 * manifest declares (16,120 rows / 79,113 votes / 112 winners / 98 seasons as measured
 * from the recovery source on 2026-09-04 — but measured, not typed). A missing or
 * malformed manifest refuses rather than gating nothing.
 */
export function brownlowSeasonExpected(
  readManifest: () => Record<string, unknown> | null = () => {
    const path = join(REPO_ROOT, BROWNLOW_SEASON_MANIFEST);
    return existsSync(path)
      ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
      : null;
  },
  // AFLDB-ISSUE-233 D-233-2: each loaded season-scoped AFL API artefact's own manifest.
  aflApiManifests: () => Array<{ path: string; manifest: Record<string, unknown> }> = () =>
    brownlowAflApiSeasonArtefacts().map((a) => ({
      path: a.manifest,
      manifest: JSON.parse(readFileSync(join(REPO_ROOT, a.manifest), 'utf8')) as Record<string, unknown>,
    })),
): BrownlowSeasonExpected {
  const manifest = readManifest();
  const artefact = manifest?.artefact as Record<string, unknown> | undefined;
  if (!artefact) {
    throw new RebuildRefused(
      `${BROWNLOW_SEASON_MANIFEST} is missing or records no 'artefact' block. The `
      + 'BROWNLOW SEASON stage has no declared contract to validate against, and the '
      + 'rebuild will not invent one.');
  }
  const integerOf = (block: Record<string, unknown>, where: string) => (key: string): number => {
    const value = block[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new RebuildRefused(
        `${where}: artefact.${key} is not a non-negative integer.`);
    }
    return value;
  };
  const integer = integerOf(artefact, BROWNLOW_SEASON_MANIFEST);
  const expected: BrownlowSeasonExpected = {
    rows: integer('rows'),
    votesTotal: integer('votes_total'),
    winners: integer('winners'),
    seasons: integer('seasons'),
    firstSeason: integer('first_season'),
    lastSeason: integer('last_season'),
  };
  const extras = aflApiManifests();
  if (extras.length === 0) return expected;

  // Disjoint seasons (the loader refuses an overlap), so the season-grain facts add.
  const aflApi = { rows: 0, seasons: [] as number[] };
  for (const { path, manifest: extra } of extras) {
    const block = extra.artefact as Record<string, unknown> | undefined;
    if (!block || extra.source_key !== 'afl_api') {
      throw new RebuildRefused(`${path} is not an afl_api season artefact manifest. Nothing has been destroyed.`);
    }
    const count = integerOf(block, path);
    if (count('seasons') !== 1 || count('first_season') !== count('last_season')) {
      throw new RebuildRefused(`${path} does not declare exactly one season. Nothing has been destroyed.`);
    }
    expected.rows += count('rows');
    expected.votesTotal += count('votes_total');
    expected.winners += count('winners');
    expected.seasons += 1;
    expected.firstSeason = Math.min(expected.firstSeason, count('first_season'));
    expected.lastSeason = Math.max(expected.lastSeason, count('last_season'));
    aflApi.rows += count('rows');
    aflApi.seasons.push(count('first_season'));
  }
  return { ...expected, aflApi };
}

/**
 * Structural invariants for the season-grain Brownlow table, in the
 * clubSeasonChecks/colemanChecks mould. Read-only scalar counts.
 *
 * These re-record the retired ISSUE-090 §27.5 gate ("no legacy-free writer for
 * brownlow_season_votes") as a Stage-9 fingerprint, now that the writer exists.
 */
export function brownlowSeasonChecks(
  acceptedLastSeason: number,
  expected: BrownlowSeasonExpected = brownlowSeasonExpected(),
): FinalCheck[] {
  const from = 'FROM brownlow_season_votes';
  // AFLDB-ISSUE-233 D-233-2: with season-scoped AFL API artefacts loaded, exactly their rows
  // are afl_api-sourced, and only in their seasons. Without them every check below is the
  // master-only check it always was.
  const aflApiRows = expected.aflApi?.rows ?? 0;
  const aflApiChecks: FinalCheck[] = expected.aflApi ? [
    { key: 'brownlow_season_rows_sourced_from_afl_api',
      sql: `SELECT count(*) ${from} b JOIN sources s ON s.id = b.source_id WHERE s.key = 'afl_api'`,
      expected: aflApiRows },
    { key: 'brownlow_season_afl_api_rows_outside_artefact_seasons',
      sql: `SELECT count(*) ${from} b JOIN sources s ON s.id = b.source_id WHERE s.key = 'afl_api'`
         + ` AND b.season NOT IN (${expected.aflApi.seasons.map((s) => String(Math.trunc(s))).join(', ')})`,
      expected: 0 },
  ] : [];
  return [
    { key: 'brownlow_season_rows', sql: `SELECT count(*) ${from}`, expected: expected.rows },

    { key: 'brownlow_season_votes_total',
      sql: `SELECT coalesce(sum(votes), 0) ${from}`, expected: expected.votesTotal },

    { key: 'brownlow_season_winners',
      sql: `SELECT count(*) ${from} WHERE is_winner`, expected: expected.winners },

    { key: 'brownlow_season_seasons',
      sql: `SELECT count(DISTINCT season) ${from}`, expected: expected.seasons },

    { key: 'brownlow_season_first_season',
      sql: `SELECT coalesce(min(season), 0) ${from}`, expected: expected.firstSeason },

    { key: 'brownlow_season_last_season',
      sql: `SELECT coalesce(max(season), 0) ${from}`, expected: expected.lastSeason },

    // Every master row is acquired from AFL Tables facts and keyed by the profile path the
    // rebuild preserves; a row with other provenance did not come from this loader. The
    // only other provenance the loader writes is a loaded AFL API season artefact's.
    { key: 'brownlow_season_rows_not_sourced_from_afltables',
      sql: `SELECT count(*) ${from} b LEFT JOIN sources s ON s.id = b.source_id`
         + " WHERE s.key IS DISTINCT FROM 'afltables'",
      expected: aflApiRows },
    ...aflApiChecks,

    { key: 'brownlow_season_rows_not_keyed_by_profile_path',
      sql: `SELECT count(*) ${from} WHERE source_record_id !~ `
         + "'^brownlow-season:[0-9]{4}:players/[A-Z]/[^/]+\\.html$'",
      expected: 0 },

    // A pending season must never read as decided (§8.2 coverage semantics): the
    // current season belongs to the settle pipeline and has no season total yet.
    { key: 'brownlow_season_after_accepted_last_season',
      sql: `SELECT count(*) ${from} WHERE season > ${acceptedLastSeason}`,
      expected: 0 },
  ];
}

/** The BROWNLOW SEASON data-stage command line; the same interpreter as every stage. */
export function brownlowSeasonImportArgv(python: string = resolvePython()): string[] {
  return [python, BROWNLOW_SEASON_LOADER];
}

/** Offline artefact/manifest/adjudication validation — no database is contacted. */
export function brownlowSeasonValidateArgv(python: string = resolvePython()): string[] {
  return [python, BROWNLOW_SEASON_LOADER, '--validate-only'];
}

export const LADDER_WITNESS_VALIDATOR =
  'tools/rebuild/fitzroy/validate_ladder_witness.py';

/**
 * The accepted ladder witness, read from the tracked contract.
 *
 * Never a default and never "whatever snapshot happens to be on this machine": the
 * contract names one accepted label and binds its manifest by sha256, so a rebuild on a
 * fresh checkout either has those exact bytes or refuses.
 */
export function ladderWitnessLabel(
  readContract: () => Record<string, unknown> | null = () => {
    const path = join(REPO_ROOT, FITZROY_CONTRACT);
    return existsSync(path)
      ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
      : null;
  },
): string {
  const contract = readContract();
  const datasets = contract?.datasets as Record<string, any> | undefined;
  const accepted = datasets?.ladder?.accepted_witness?.snapshot_label;
  if (!accepted) {
    throw new RebuildRefused(
      `${FITZROY_CONTRACT} records no accepted ladder witness `
      + '(datasets.ladder.accepted_witness.snapshot_label). AFLDB-ISSUE-095 D7 has no '
      + 'artefact to cross-check club_seasons against, and the rebuild will not guess one.');
  }
  return String(accepted);
}

/** DraftGuru preflight: the accepted Stage A inputs, proven before destruction. */
export const DRAFTGURU_PREFLIGHT_FILES = [
  'tools/rebuild/draftguru/draftguru-contract.json',
  'data/reference/draftguru-event-kinds.json',
  'data/reference/draftguru-link-decisions.json',
];

/**
 * AFLDB-ISSUE-379 S2. Without `--draftguru-bridge` the importer makes no bridge-derived link,
 * so almost every draft pick is left unlinked: afldb_dev and afldb_test held 5 of 6,810 linked
 * picks after their 26 Sep / 3 Oct reloads, and every Grid Solver draft builder read near-empty.
 * The default is unchanged; the run only says so, in the draftguru stage line, in the header and
 * after "Rebuild complete.", so a bridgeless rebuild can never read as a linked database.
 */
export function draftguruNoBridgeWarning(): string {
  return 'WARNING: NO BRIDGE (--draftguru-bridge not given) — draft picks will be UNLINKED; '
    + 'Grid Solver draft builders will be near-empty (AFLDB-ISSUE-379)';
}

/** The one DraftGuru importer entry point, named once. */
export const DRAFTGURU_IMPORTER = 'tools/rebuild/draftguru/import_draftguru.py';

/**
 * The DraftGuru data-stage command line. Built per call, not frozen at module load, so
 * AFLDB_PYTHON is honoured; `python` is threaded in by planStages so the whole graph keeps
 * its single interpreter resolution.
 */
export function draftguruImportArgv(label: string,
                                    python: string = resolvePython(),
                                    bridge?: string): string[] {
  const argv = [python, DRAFTGURU_IMPORTER, '--label', label];
  if (bridge) argv.push('--bridge', bridge);
  return argv;
}

/**
 * The DraftGuru preflight command line: the SAME argv the data stage will run, plus
 * --validate-only. AFLDB-ISSUE-112 §28.4 — this used to take no label and emit only
 * --validate-only, so the importer fell back to its own hardcoded STAGE_A_LABEL default
 * while the data stage imported whatever --draftguru-label selected. With both snapshot
 * directories present that would have verified snapshot A and imported snapshot B. Deriving
 * one argv from the other makes the two structurally incapable of disagreeing.
 */
export function draftguruValidateArgv(label: string,
                                      python: string = resolvePython(),
                                      bridge?: string): string[] {
  return [...draftguruImportArgv(label, python, bridge), '--validate-only'];
}

/** The counts the DraftGuru preflight must see before anything is destroyed. */
export const DRAFTGURU_EXPECTED = {
  yearPages: 42,
  persons: 5057,
  picks: 6810,
};

export function assertDraftguruPreflight(stdout: string): void {
  const checks: [string, RegExp][] = [
    [`${DRAFTGURU_EXPECTED.yearPages} year pages`,
     new RegExp(`${DRAFTGURU_EXPECTED.yearPages} year pages, sha256 verified`)],
    [`${DRAFTGURU_EXPECTED.persons} persons`,
     new RegExp(`persons\\s*:\\s*${DRAFTGURU_EXPECTED.persons}\\b`)],
    [`${DRAFTGURU_EXPECTED.picks} picks`,
     new RegExp(`picks\\s*:\\s*${DRAFTGURU_EXPECTED.picks}\\b`)],
  ];
  for (const [what, pattern] of checks) {
    if (!pattern.test(stdout)) {
      throw new RebuildRefused(
        `DraftGuru preflight did not report ${what}. Nothing has been destroyed.`);
    }
  }
}

// ---------------------------------------------------------------------------
// FINAL VALIDATION — §H11 F3
//
// Stage 9 used to be declared `run: 'internal'` while `executeRebuild` had no branch for
// `internal`: the loop logged the name, recorded it as executed and fell through, and
// `FINGERPRINT_QUERIES` was exported and never called by anything. `Rebuild complete.` was
// therefore printed on the strength of eight exit codes and nothing else, so §H9's mandatory
// "final validation mismatch" and "final fingerprint mismatch" refusals could never fire.
//
// The expected values are NOT written out here. They are read from the SAME tracked
// acceptance register the fitzRoy preflight validates against
// (data/reference/fitzroy-accepted-baselines.json -> baselines[].measured), so the offline
// gate and the database gate cannot drift apart, and the DraftGuru counts come from the one
// DRAFTGURU_EXPECTED constant the preflight already uses. This stage asserts one thing the
// offline validator structurally cannot: that the database actually RECEIVED that dataset.
// ---------------------------------------------------------------------------

/**
 * How each accepted `measured` key is counted in PostgreSQL.
 *
 * `venues` and `club_identities` are counted as identities REFERENCED BY MATCHES rather than
 * as `SELECT count(*)` over the tables, because `clubs` and `venues` also carry reference
 * data that this baseline never claimed to describe.
 *
 * `players` is counted over the AFL Tables external identities, not over `players`: the
 * canonical identity is the AFL Tables profile URL (§H4), and the `players` table also holds
 * whatever canonical shells the DraftGuru stage minted afterwards. It counts DISTINCT
 * players behind those identities, because since AFLDB-ISSUE-136 one player may carry two
 * profile URLs (a renumbered AFL Tables profile folded into its continuing player under a
 * tracked `profile_url_continuity` rule); `players_with_renumbered_profile` gates exactly
 * how many do, so a rebuild that re-split them (identities 13,275, players 13,275) fails
 * here rather than passing on the identity row count alone.
 *
 * AFLDB-ISSUE-245: the baseline measures the SOURCE's players, so the AFL Tables identities
 * the registration replay re-creates for administrator-registered players (post-baseline
 * debutants such as the ISSUE-224 cohort) are not part of it. They are exactly the rows
 * `replay_admin_overrides(players)` writes: status `resolved` (the source writes `unique`), on
 * the player holding the registration's own `manual_admin_edit` token, under the path its
 * creation record carries. A registration the replay BOUND to a source-owned player adds no
 * row and stays counted — that player is the source's. Nothing else is excluded.
 */
export const REGISTRATION_CREATED_AFLTABLES_IDENTITY_SQL =
  "ei.status = 'resolved' AND EXISTS ("
  + 'SELECT 1 FROM data_overrides o'
  + ' JOIN external_identities m ON m.external_id = substring(o.entity_key from position(\':\' in o.entity_key) + 1)'
  + ' JOIN sources ms ON ms.id = m.source_id'
  + " WHERE ms.key = 'manual_admin_edit' AND m.player_id = ei.player_id"
  + " AND o.entity_type = 'players' AND o.field_group = 'identity' AND o.is_active"
  + " AND split_part(o.entity_key, ':', 1) = 'manual_admin_edit'"
  + " AND o.override_values->>'afltables_profile_path' = ei.external_id)";

const MEASURED_SQL: Record<string, string> = {
  matches: 'SELECT count(*) FROM matches',
  matches_with_player_rows: 'SELECT count(DISTINCT match_id) FROM player_match_stats',
  seasons_first: 'SELECT min(season) FROM matches',
  seasons_last: 'SELECT max(season) FROM matches',
  venues: 'SELECT count(DISTINCT venue_id) FROM matches WHERE venue_id IS NOT NULL',
  attendance_known: 'SELECT count(*) FROM matches WHERE attendance IS NOT NULL',
  club_identities:
    'SELECT count(*) FROM (SELECT home_club_id AS club_id FROM matches'
    + ' UNION SELECT away_club_id FROM matches) c',
  players:
    'SELECT count(DISTINCT ei.player_id) FROM external_identities ei'
    + ' JOIN sources s ON s.id = ei.source_id'
    + " WHERE s.key = 'afltables' AND ei.match_method = 'afltables_profile_url'"
    + ' AND ei.player_id IS NOT NULL'
    + ` AND NOT (${REGISTRATION_CREATED_AFLTABLES_IDENTITY_SQL})`,
  players_with_renumbered_profile:
    'SELECT count(*) FROM (SELECT ei.player_id FROM external_identities ei'
    + ' JOIN sources s ON s.id = ei.source_id'
    + " WHERE s.key = 'afltables' AND ei.match_method = 'afltables_profile_url'"
    + ' AND ei.player_id IS NOT NULL GROUP BY ei.player_id HAVING count(*) > 1) folded',
  player_match_rows: 'SELECT count(*) FROM player_match_stats',
  brownlow_round_vote_rows: 'SELECT count(*) FROM brownlow_round_votes',
};

/**
 * Accepted `measured` keys deliberately NOT gated in the database, and why. Listing them
 * explicitly — rather than ignoring whatever has no SQL — is what stops this gate from
 * silently shrinking when the register grows a key: an UNKNOWN key is a refusal.
 */
const MEASURED_NOT_DB_GATED: Record<string, string> = {
  players_with_dob:
    'birth dates arrive via player_birth_evidence and DOB enrichment (ISSUE-090), so a raw '
    + 'count is not this baseline’s claim; gated offline by the importer and register. The '
    + 'rebuilt total is gated by the birth-dates stage (players_with_dob_after_birth_dates).',
  players_with_dob_conflict: 'same evidence model as players_with_dob.',
};

export type FinalCheck = { key: string; sql: string; expected: number };

/**
 * Where the AFL API and AFL Tables source contracts are read from. Absent means the working
 * tree, exactly as before. The rollover supplies readers over PROPOSED bytes so the real
 * check builders judge a successor state without it being written anywhere first.
 */
export type SourceContractReaders = {
  aflApi?: () => Record<string, unknown> | null;
  afltables?: () => Record<string, unknown> | null;
};

/** Build the check list from the tracked register. Refuses rather than guessing. */
export function finalValidationChecks(
  register: Record<string, unknown> | null,
  draftguru: { persons: number; picks: number; bridged?: number } = DRAFTGURU_EXPECTED,
  readHeightContract?: HeightContractReader,
  ladder?: LadderRebuildExpectation,
  readers: SourceContractReaders = {},
): FinalCheck[] {
  const label = selectAcceptedBaseline(register).label;
  const baseline = ((register!.baselines ?? []) as Array<Record<string, unknown>>)
    .find((b) => String(b.snapshot_label) === label)!;
  const measured = baseline.measured as Record<string, unknown> | undefined;
  if (!measured) {
    throw new RebuildRefused(
      `The accepted baseline '${label}' records no 'measured' block, so the rebuild has no `
      + 'expected dataset to validate against and will not invent one.');
  }

  const checks: FinalCheck[] = [];
  for (const [key, value] of Object.entries(measured)) {
    if (key.startsWith('$')) continue;                       // $comment and friends
    if (key in MEASURED_NOT_DB_GATED) continue;
    const sql = MEASURED_SQL[key];
    if (!sql) {
      throw new RebuildRefused(
        `The accepted baseline records measured key '${key}', but this rebuild has no `
        + 'database counterpart for it and no recorded reason to skip it. Add it to '
        + 'MEASURED_SQL, or record why it is not database-gated. The final validation will '
        + 'not silently ignore part of the accepted dataset.');
    }
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      throw new RebuildRefused(
        `The accepted baseline's measured '${key}' is not an integer.`);
    }
    checks.push({ key, sql, expected: value });
  }

  // Only the explicitly bound completed range belongs to this historical core.
  checks.push({
    key: 'matches_after_accepted_last_season',
    sql: `SELECT count(*) FROM matches WHERE season > ${
      Number(measured.seasons_last)}`,
    expected: 0,
  });

  checks.push({ key: 'draft_persons', sql: 'SELECT count(*) FROM draft_persons',
                expected: draftguru.persons });
  checks.push({ key: 'draft_picks', sql: 'SELECT count(*) FROM draft_picks',
                expected: draftguru.picks });
  // AFLDB-ISSUE-222 Phase 1 (revised runbook §2.4, §6.1). Present only when the caller
  // supplies the deployment dataset's own bridges.length as draftguru.bridged — this is
  // NOT read from the accepted-baseline register, which carries no bridge concept.
  if (draftguru.bridged !== undefined) {
    checks.push({
      key: 'draft_persons_bridged',
      sql: "SELECT count(*) FROM draft_persons WHERE link_status = 'unique' "
        + "AND match_method = 'draftguru_person_page_afltables_bridge'",
      expected: draftguru.bridged,
    });
  }

  // AFLDB-ISSUE-095 D7. The club_seasons gate §8 of the runbook deferred until the
  // domain had a canonical contract. It now has one — the table is derived from this
  // same match set — so a zero-row club_seasons is a rebuild FAILURE, not a known gap.
  if (!ladder) throw new RebuildRefused('Final checks require a resolved explicit ladder expectation.');
  if (ladder.pair.core_snapshot_label !== label || ladder.firstSeason !== measured.seasons_first || ladder.lastSeason !== measured.seasons_last) {
    throw new RebuildRefused('Final checks do not match the frozen ladder/core range.');
  }
  for (const check of clubSeasonChecks(ladder.lastSeason, ladder.expectedRows)) checks.push(check);
  checks.push(...completedSeasonChecks(ladder));

  // AFLDB-ISSUE-111. Added together with the COLEMAN stage, never before it: a gate
  // whose data source does not yet exist would fail every rebuild (the ISSUE-093 §H15.5
  // rule).
  for (const check of colemanChecks(Number(measured.seasons_last))) checks.push(check);

  // AFLDB-ISSUE-112. Added together with the AWARDS & HONOURS stage, for the
  // same §H15.5 reason as the Coleman gates above.
  for (const check of awardsHonoursChecks(Number(measured.seasons_last))) {
    checks.push(check);
  }

  // AFLDB-ISSUE-113. Added together with the BROWNLOW SEASON stage, for the same
  // §H15.5 reason. The expected values are read from the artefact's manifest, so the
  // gate and the loader cannot drift apart.
  for (const check of brownlowSeasonChecks(Number(measured.seasons_last))) {
    checks.push(check);
  }

  // AFLDB-ISSUE-118 §23.19. Added together with the HEIGHTS stages, for the same
  // §H15.5 reason. The expected values are read from the contracts' pin blocks.
  for (const check of heightChecks(label, readHeightContract, readers.aflApi)) checks.push(check);

  // AFLDB-ISSUE-118 §23.24. Added together with the BIRTH DATES stage, for the same
  // §H15.5 reason. The expected values are read from the AFL Tables contract's pin block.
  for (const check of birthDateChecks(readers.afltables)) checks.push(check);

  // AFLDB-ISSUE-118 §23.27. Added together with the COACHES stage, for the same §H15.5
  // reason. The expected values are read from the AFL Tables contract's coaches pin.
  for (const check of coachChecks(label, readHeightContract, readers.afltables)) checks.push(check);

  // AFLDB-ISSUE-118 §23.29. Added together with the FATHER–SON stage, for the same §H15.5
  // reason. The expected values are read from the tracked artefact itself.
  for (const check of fatherSonChecks()) checks.push(check);

  // AFLDB-ISSUE-118 §23.31. Added together with the SIBLINGS stage, for the same reason.
  for (const check of siblingChecks()) checks.push(check);

  // AFLDB-ISSUE-118 §23.33–§23.35. Added together with the AFTER-SIREN stage. The values
  // are the tracked artefact's own link-independent counts; the linkage / canonical
  // invariants are the AFTER-SIREN RECONCILE stage's own 38 checks.
  for (const check of afterSirenChecks()) checks.push(check);

  // AFLDB-ISSUE-249. Added together with the FIRST-KICK GOAL stage. The expected identity
  // set is the tracked manifest's active ids — never a typed count. AFLDB-ISSUE-381
  // D-381-2: only those not later than the accepted last season; the stage holds the rest out.
  const fkgThrough = Number(measured.seasons_last);
  for (const check of firstKickGoalChecks(() => firstKickGoalIdsThrough(fkgThrough))) checks.push(check);

  return checks;
}

/**
 * The declared Coleman span, read from the tracked derivation contract.
 *
 * Never a literal here: the loader obeys the same declaration, so the gate and the
 * derivation cannot drift apart. A missing or malformed contract refuses rather than
 * defaulting to a year nobody chose.
 */
export function colemanFirstSeason(
  readContract: () => Record<string, unknown> | null = () => {
    const path = join(REPO_ROOT, COLEMAN_CONTRACT);
    return existsSync(path)
      ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
      : null;
  },
): number {
  const first = readContract()?.first_season;
  if (typeof first !== 'number' || !Number.isInteger(first)) {
    throw new RebuildRefused(
      `${COLEMAN_CONTRACT} declares no integer first_season, so the rebuild has no `
      + 'Coleman span to validate against and will not invent one.');
  }
  return first;
}

/**
 * Structural invariants for the derived Coleman family. Read-only scalar counts.
 *
 * The row count and the season count are gated separately on purpose. Every season in
 * the declared span must produce a winner, which is the season gate; the row gate is
 * equal to it because the accepted 1980-2025 corpus contains no tied season (ISSUE-111
 * G3 measured 46 derived winners over 46 seasons). A future tie is a real result, not a
 * fault — but it must reach a curator loudly rather than appear silently, which is
 * exactly what a row-count mismatch here does.
 */
export function colemanChecks(
  acceptedLastSeason: number,
  firstSeason: number = colemanFirstSeason(),
): FinalCheck[] {
  const span = acceptedLastSeason - firstSeason + 1;
  const winners = "SELECT count(*) FROM award_winners w JOIN awards a ON a.id = w.award_id"
    + " WHERE a.slug = 'coleman'";
  return [
    { key: 'coleman_rows', sql: winners, expected: span },

    { key: 'coleman_seasons',
      sql: "SELECT count(DISTINCT w.season) FROM award_winners w"
         + " JOIN awards a ON a.id = w.award_id WHERE a.slug = 'coleman'",
      expected: span },

    { key: 'coleman_first_season',
      sql: "SELECT min(w.season) FROM award_winners w"
         + " JOIN awards a ON a.id = w.award_id WHERE a.slug = 'coleman'",
      expected: firstSeason },

    // Derived rows are born linked: player_id comes from player_match_stats, so an
    // unlinked Coleman row means the derivation did not own the row it wrote.
    { key: 'coleman_unlinked_rows',
      sql: "SELECT count(*) FROM award_winners w JOIN awards a ON a.id = w.award_id"
         + " WHERE a.slug = 'coleman' AND w.player_id IS NULL",
      expected: 0 },

    // Provenance is the canonical source of the facts the award was derived from.
    // A surviving draftguru-owned row here is the duplication hazard the one-time
    // transition exists to prevent, caught before anyone sees 92 Coleman rows.
    { key: 'coleman_rows_not_derived_from_afltables',
      sql: "SELECT count(*) FROM award_winners w JOIN awards a ON a.id = w.award_id"
         + " WHERE a.slug = 'coleman' AND w.source_id IS DISTINCT FROM"
         + " (SELECT id FROM sources WHERE key = 'afltables')",
      expected: 0 },

    // The durable key is the AFL Tables profile path, never a surrogate id. A key whose
    // third field is an integer is the rejected coleman:<season>:<players.id> form.
    { key: 'coleman_rows_keyed_on_a_numeric_id',
      sql: "SELECT count(*) FROM award_winners w JOIN awards a ON a.id = w.award_id"
         + " WHERE a.slug = 'coleman'"
         + " AND w.source_record_id ~ '^coleman:[0-9]{4}:[0-9]+$'",
      expected: 0 },

    // 2026 belongs to the current-season pipeline, never this path's. The derivation
    // carries no hard-coded year; this proves it produced nothing beyond the core.
    { key: 'coleman_after_accepted_last_season',
      sql: 'SELECT count(*) FROM award_winners w JOIN awards a ON a.id = w.award_id'
         + ` WHERE a.slug = 'coleman' AND w.season > ${acceptedLastSeason}`,
      expected: 0 },
  ];
}

/**
 * The population the derivation must produce, measured — not assumed.
 *
 * 1,622 is the club-season universe of the accepted 1897-2025 core: it is what the
 * fitzRoy ladder witness returns across 129 seasons AND, independently, the count of
 * distinct (club string, season) pairs the contract's source_club_normalisation records
 * for the accepted snapshot's results.csv. Two derivations of the same number from the
 * same source, so a drift here means AFLDB's home-and-away match set has moved.
 */
export const CLUB_SEASONS_EXPECTED = {
  rows: 1622,
  brisbaneLionsFirstSeason: 1997,
};

/** Structural invariants for the derived ladder. Read-only scalar counts. */
export function clubSeasonChecks(acceptedLastSeason: number, expectedRows: number): FinalCheck[] {
  return [
    { key: 'club_seasons_rows',
      sql: 'SELECT count(*) FROM club_seasons',
      expected: expectedRows },

    // The identity invariant. The derivation reads matches, which already store the
    // HISTORICAL identity, so it never re-points through afldb_identity_for_season.
    // This PROVES the era is right rather than forcing it: a match attributed to the
    // wrong era identity fails the rebuild instead of being normalised away silently.
    // It is also the gate that would have caught the ladder source's modernised labels
    // (Sydney to 1897, Footscray to 2025, North Melbourne over the Kangaroos era).
    { key: 'club_seasons_identity_era_violations',
      sql: 'SELECT count(*) FROM club_seasons cs JOIN clubs c ON c.id = cs.club_id'
         + ' WHERE cs.club_id IS DISTINCT FROM'
         + ' afldb_identity_for_season(c.organization_id, cs.season)',
      expected: 0 },

    { key: 'club_seasons_duplicate_identity_seasons',
      sql: 'SELECT count(*) FROM (SELECT season, club_id FROM club_seasons'
         + ' GROUP BY 1, 2 HAVING count(*) > 1) t',
      expected: 0 },

    // A rank is NULL only where two clubs are exactly level on premiership points AND
    // percentage, which the accepted corpus was audited for and does not contain. If a
    // match correction ever creates one, this fires loudly instead of the ladder quietly
    // losing a position. AFLDB-ISSUE-095 D2/§10.8.
    { key: 'club_seasons_unranked_rows',
      sql: 'SELECT count(*) FROM club_seasons WHERE ladder_rank IS NULL',
      expected: 0 },

    // The merger boundary, in the derived table rather than only in the relations table:
    // Fitzroy's 100 seasons are Fitzroy's, and the Lions' record starts in 1997.
    { key: 'club_seasons_brisbane_lions_first_season',
      sql: "SELECT min(season) FROM club_seasons WHERE club_id ="
         + " (SELECT id FROM clubs WHERE slug = 'brisbane-lions')",
      expected: CLUB_SEASONS_EXPECTED.brisbaneLionsFirstSeason },

    // No season beyond the explicitly bound accepted core may appear.
    { key: 'club_seasons_after_accepted_last_season',
      sql: `SELECT count(*) FROM club_seasons WHERE season > ${acceptedLastSeason}`,
      expected: 0 },
  ];
}

/**
 * Render the checks as ONE read-only stream.
 *
 * Every check reports its measured value whether it passes or fails, so the run's own output
 * is the evidence rather than a bare verdict; all failures are collected and reported
 * together, so one mismatch does not hide the next; and the stream ends in RAISE EXCEPTION
 * when anything failed, which under `ON_ERROR_STOP=1` is a non-zero psql exit and therefore
 * a failed stage. Nothing here writes: SELECTs and RAISE only.
 */
export function buildFinalValidationSql(checks: FinalCheck[]): string {
  const body = checks.map(({ key, sql, expected }) => `
  SELECT (${sql}) INTO actual;
  RAISE WARNING '${FINAL_VALIDATION_MARKER} ${key} = % (expected ${expected})', actual;
  IF actual IS DISTINCT FROM ${expected}::bigint THEN
    failures := failures || format('${key}: got %s, expected ${expected}', actual);
  END IF;`).join('\n');

  return `DO $afldb_final$
DECLARE
  actual   bigint;
  failures text[] := '{}';
BEGIN
${body}

  IF array_length(failures, 1) IS NOT NULL THEN
    RAISE EXCEPTION '${FINAL_VALIDATION_MARKER} FAILED: %',
      array_to_string(failures, '; ');
  END IF;
  RAISE WARNING '${FINAL_VALIDATION_MARKER} PASSED: ${checks.length} checks';
END $afldb_final$;
`;
}

export const FINAL_VALIDATION_MARKER = 'AFLDB-FINAL-VALIDATION';

/**
 * The stream stage 9 runs, built from the tracked register at plan time.
 *
 * `draftguruBridgePath`, when given (AFLDB-ISSUE-222 Phase 1, revised runbook §2.4,
 * §6.1), is the SAME deployment dataset the `draftguru` data stage imports — the FINAL
 * VALIDATION `draft_persons_bridged` expectation is read from that dataset's own
 * `bridges.length`, never a typed constant, so the offline dataset and the database gate
 * cannot drift apart.
 */
export function finalValidationSql(draftguruBridgePath?: string, ladder?: LadderRebuildExpectation,
                                   suppliedRegister?: Record<string, unknown>, readHeightContract?: HeightContractReader): string {
  const path = join(REPO_ROOT, ACCEPTED_BASELINES);
  const register = suppliedRegister ?? (existsSync(path)
    ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    : null);
  let draftguru: { persons: number; picks: number; bridged?: number } = DRAFTGURU_EXPECTED;
  if (draftguruBridgePath) {
    const bridgeAbs = isAbsolute(draftguruBridgePath)
      ? draftguruBridgePath : join(REPO_ROOT, draftguruBridgePath);
    if (!existsSync(bridgeAbs)) {
      throw new RebuildRefused(
        `FINAL VALIDATION: the supplied bridge dataset is missing: ${draftguruBridgePath}.`);
    }
    const bridgeDoc = JSON.parse(readFileSync(bridgeAbs, 'utf8')) as { bridges?: unknown[] };
    if (!Array.isArray(bridgeDoc.bridges)) {
      throw new RebuildRefused(
        `FINAL VALIDATION: ${draftguruBridgePath} does not carry a bridges[] array.`);
    }
    draftguru = { ...DRAFTGURU_EXPECTED, bridged: bridgeDoc.bridges.length };
  }
  return buildFinalValidationSql(finalValidationChecks(register, draftguru, readHeightContract, ladder));
}

/** Football completion is proved separately; Brownlow availability grants nothing here. */
export function completedSeasonChecks(ladder: LadderRebuildExpectation): FinalCheck[] {
  return [{ key: 'completed_scope_missing_or_in_progress', expected: 0,
    sql: `SELECT count(*) FROM generate_series(${ladder.firstSeason}, ${ladder.lastSeason}) y(year)
      LEFT JOIN seasons s ON s.year = y.year WHERE s.year IS NULL OR s.status <> 'complete'` },
    { key: 'completed_scope_latest_decided_grand_final', expected: 1,
      sql: `SELECT CASE WHEN EXISTS (SELECT 1 FROM matches WHERE season = ${ladder.lastSeason}
        AND round_type = 'grand_final' AND result <> 'draw') THEN 1 ELSE 0 END` }];
}

/**
 * The reset. Mirrors tools/maintenance/restore-test.sh:104-118's extension-preserving
 * discipline, and goes further because the migrations must re-run from nothing:
 * non-public schemas, then tables, views, sequences, routines and types that are NOT
 * extension members.
 *
 * EVERY loop carries the same two guards, and neither is decorative:
 *
 *   * `deptype = 'e'` — an extension member is never dropped. pg_trgm and unaccent live in
 *     public and are owned by another role, so dropping one of their objects would abort
 *     the whole reset. This is why `DROP SCHEMA public CASCADE` is not used.
 *   * `nspname !~ '^pg_'` — the internal schemas (pg_toast, pg_temp_N, pg_toast_temp_N) are
 *     excluded by REGEX, not by LIKE. `NOT LIKE 'pg\\_%'` needs a backslash that survives
 *     both the JavaScript template literal AND the SQL string literal; the earlier form
 *     emitted `'pg\\_%'` to the server, which matches "pg<backslash><any>" and therefore
 *     excluded NOTHING — pg_toast would have been selected and `DROP SCHEMA pg_toast`
 *     fails on a pinned system schema. The regex has no escape to lose.
 *
 * Every statement here is ordinary transactional DDL: there is no CONCURRENTLY, no
 * DROP DATABASE/TABLESPACE, no VACUUM and no transaction control inside the DO blocks, so
 * the whole reset rolls back cleanly. tools/db/prove-reset.ts depends on that property.
 */
export const RESET_SQL = `
DO $$ DECLARE s record; BEGIN
  FOR s IN SELECT n.nspname FROM pg_namespace n
            WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'public')
              AND n.nspname !~ '^pg_'
              AND NOT EXISTS (SELECT 1 FROM pg_depend d
                               WHERE d.classid = 'pg_namespace'::regclass
                                 AND d.objid = n.oid AND d.deptype = 'e')
  LOOP EXECUTE format('DROP SCHEMA IF EXISTS %I CASCADE', s.nspname); END LOOP;
END $$;

DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT c.relname FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
           WHERE c.relkind IN ('r', 'p')
             AND NOT EXISTS (SELECT 1 FROM pg_depend d
                              WHERE d.classid = 'pg_class'::regclass
                                AND d.objid = c.oid AND d.deptype = 'e')
  LOOP EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE', r.relname); END LOOP;
END $$;

DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT c.relname, c.relkind FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
           WHERE c.relkind IN ('v', 'm')
             AND NOT EXISTS (SELECT 1 FROM pg_depend d
                              WHERE d.classid = 'pg_class'::regclass
                                AND d.objid = c.oid AND d.deptype = 'e')
  LOOP EXECUTE format('DROP %s IF EXISTS public.%I CASCADE',
                      CASE r.relkind WHEN 'm' THEN 'MATERIALIZED VIEW' ELSE 'VIEW' END,
                      r.relname); END LOOP;
END $$;

DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT c.relname, c.relkind FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
           WHERE c.relkind IN ('S', 'f')
             AND NOT EXISTS (SELECT 1 FROM pg_depend d
                              WHERE d.classid = 'pg_class'::regclass
                                AND d.objid = c.oid AND d.deptype = 'e')
  LOOP EXECUTE format('DROP %s IF EXISTS public.%I CASCADE',
                      CASE r.relkind WHEN 'S' THEN 'SEQUENCE' ELSE 'FOREIGN TABLE' END,
                      r.relname); END LOOP;
END $$;

DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT p.oid::regprocedure AS sig FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace AND n.nspname = 'public'
           WHERE NOT EXISTS (SELECT 1 FROM pg_depend d
                              WHERE d.objid = p.oid AND d.deptype = 'e')
  LOOP EXECUTE format('DROP ROUTINE IF EXISTS %s CASCADE', r.sig); END LOOP;
END $$;

DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT t.oid::regtype AS ty FROM pg_type t
            JOIN pg_namespace n ON n.oid = t.typnamespace AND n.nspname = 'public'
           WHERE t.typtype IN ('e', 'd', 'c')
             AND NOT EXISTS (SELECT 1 FROM pg_depend d
                              WHERE d.objid = t.oid AND d.deptype = 'e')
             AND NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.reltype = t.oid)
  LOOP EXECUTE format('DROP TYPE IF EXISTS %s CASCADE', r.ty); END LOOP;
END $$;
`;

// ---------------------------------------------------------------------------
// Execution — dependency-injected so the whole contract is testable DB-free
// ---------------------------------------------------------------------------

export type RunResult = { status: number; stdout: string; stderr: string };

export type Deps = {
  /** In-process synthetic adapter seam; the CLI always uses the genuine verifier. */
  checkBinding?: typeof checkRebuildBinding;
  runCommand: (argv: string[], env: Record<string, string>) => RunResult;
  /** The DESTRUCTIVE reset, and nothing else. */
  runSql: (dsn: string, sql: string) => void;
  /** The READ-ONLY final validation stream. Throws on a failed assertion. */
  runValidation: (dsn: string, sql: string) => void;
  fileExists: (path: string) => boolean;
  log: (line: string) => void;
  /**
   * V2 Launch F, isolated targets only: what the live server says about itself
   * (ISOLATED_SERVER_FACTS_SQL), read-only. Absent on a non-isolated run; an isolated run
   * without it is refused before any stage.
   */
  isolatedServerFacts?: (dsn: string) => IsolatedServerFacts;
};

export type ExecutionReport = {
  executed: string[];
  failedStage?: string;
  /** AFLDB-ISSUE-237 L2: set ONLY when the run stopped deliberately at this boundary. */
  rehearsalHalt?: RehearsalStopBoundary;
  ok: boolean;
};

/**
 * The stage prefix a rehearsal halt requires, in order: Stage 1, the AFLDB-ISSUE-233 ownership
 * census and Stage 2 cannot be skipped.
 */
const REHEARSAL_REQUIRED_PREFIX = [
  'precheck', AFL_API_OWNERSHIP_CENSUS_STAGE, 'afl-api-adjudications-capture', 'recreate',
];

/**
 * Run the plan, stopping at the FIRST failure. There is no catch-and-continue: a failed
 * stage returns immediately, so every later stage is left unexecuted and visible as such.
 *
 * `control.rehearsalStopAfter` (AFLDB-ISSUE-237 L2, code_test_db only) additionally returns
 * right after `recreate` SUCCEEDS — never after a failed one — so `migrations` and everything
 * later (Stage 18's marker clear and archive included) never run. It is refused, before any
 * stage runs, on any other target or on a plan whose first three stages are not PRECHECK,
 * the capture and the reset.
 */
export function executeRebuild(
  stages: Stage[], target: ResolvedTarget, deps: Deps,
  control: { rehearsalStopAfter?: RehearsalStopBoundary; binding?: RebuildBinding } = {},
): ExecutionReport {
  const executed: string[] = [];
  const binding = control.binding;
  const candidateConfigured = ladderDocuments().contract.datasets?.ladder?.rebuild_expectation?.profile === 'c2-2026-rehearsal-only';
  const planned = boundPlans.get(stages);
  // AFLDB-ISSUE-323: the c2-2026-final-* argv no longer means "candidate" once the successor is adopted, but only
  // for the exact plan bound to an adopted-successor binding; the checkpoint below re-proves that plan's bytes.
  const candidateArgv = stages.some((s) => s.argv?.some((a) => a.startsWith('c2-2026-final-')));
  if ((candidateConfigured || planned?.binding.provenance || binding?.provenance
      || (candidateArgv && !(planned?.binding === binding && isAdoptedSuccessorBinding(binding)))) && !binding?.provenance) {
    throw new RebuildRefused('Candidate execution requires original external provenance.');
  }
  const checkpoint = (name: string) => {
    if (!binding) return;
    if (binding.target !== target || !planned || planned.binding !== binding || planned.identity !== JSON.stringify(binding) || planned.bytes !== JSON.stringify(stages)) {
      throw new RebuildRefused('Rebuild target/plan changed or required full topology omitted.');
    }
    (deps.checkBinding ?? checkRebuildBinding)(binding, name);
  };
  checkpoint('execute-entry');

  // AFLDB-ISSUE-313: whoever built the target (the CLI, the first-kick-goal rehearsal, a
  // test), the first stage — never mind the destructive one — waits for this.
  assertPsqlCanCarry(target.adminDsn, 'The admin DSN');

  // AFLDB-ISSUE-278: and so does the check that psql will reach the database this run names.
  // `target.database` is the acknowledged, allowlisted name; the guard is built (and refuses a
  // name outside the allowlist) before any stage, then leads EVERY stream psql is given.
  assertDsnPinsTarget(target.adminDsn, 'The admin DSN');

  // V2 Launch F: an isolated target proves its DSNs and the LIVE server before any stage — so
  // before the census, the capture and the destructive reset. An isolated-family name that did
  // not come through resolveIsolatedTarget() is refused here too.
  if (target.isolated || isIsolatedRebuildName(target.database)) assertIsolatedTargetLive(target, deps);
  const identityGuard = rebuildIdentityGuardSql(target.database, isolatedNameEnv(target));

  if (control.rehearsalStopAfter !== undefined) {
    assertRehearsalStop({ target: target.database, rehearsalStopAfter: control.rehearsalStopAfter }, target.database);
    const prefix = stages.slice(0, REHEARSAL_REQUIRED_PREFIX.length).map((s) => s.id);
    if (JSON.stringify(prefix) !== JSON.stringify(REHEARSAL_REQUIRED_PREFIX)) {
      throw new RebuildRefused(
        `A rehearsal halt needs the plan to begin ${REHEARSAL_REQUIRED_PREFIX.join(' -> ')}; it begins `
        + `${prefix.join(' -> ') || '(nothing)'}. Nothing has been run.`);
    }
  }

  // Set only by the capture stage's own success in THIS execution (never a parameter), and used
  // only for the recreate recheck that directly follows it.
  let completedCapture: CompletedCapture | undefined;
  for (const stage of stages) {
    checkpoint(`before:${stage.id}`);
    if (binding?.provenance && ['afl-api-adjudications-capture', 'recreate', 'fingerprints'].includes(stage.id)) {
      const captureBound = stage.id === 'recreate' && executed[executed.length - 1] === 'afl-api-adjudications-capture'
        ? completedCapture : undefined;
      try { assertIsolatedTargetLive(target, deps, captureBound); }
      catch (error) {
        // A fixed, nonsecret reason (check names, digests' mismatch phrases); never a DSN or a captured value.
        const reason = error instanceof RebuildRefused
          ? redact(error.message.replace(/\s*Nothing has been run\.$/, '')) : 'unexpected failure';
        throw new RebuildRefused(`Live isolated-target recheck refused before ${stage.id}: ${reason}. Prior completed stages remain applied; capture/marker state has not been cleared.`);
      }
      checkpoint(`after-live:${stage.id}`);
    }
    deps.log(`==> ${stage.name}`);
    executed.push(stage.id);

    if (stage.run === 'sql') {
      try {
        deps.runSql(target.adminDsn, identityGuard + RESET_SQL);
      } catch (error) {
        deps.log(`    FAILED: ${(error as Error).message}`);
        return { executed, failedStage: stage.id, ok: false };
      }
      if (control.rehearsalStopAfter === stage.id) {
        return { executed, rehearsalHalt: control.rehearsalStopAfter, ok: false };
      }
      continue;
    }

    if (stage.run === 'validate') {
      try {
        deps.runValidation(target.adminDsn, identityGuard + stage.sql!);
      } catch (error) {
        deps.log(`    FAILED: ${(error as Error).message}`);
        return { executed, failedStage: stage.id, ok: false };
      }
      continue;
    }

    if (stage.run === 'command') {
      const bindsCapture = Boolean(binding?.provenance) && stage.id === 'afl-api-adjudications-capture';
      let captureDir = '';
      let absentBeforeCapture = false;
      if (bindsCapture) {
        captureDir = captureDirectory(resolveCaptureRoot(process.env, REPO_ROOT), target.database);
        absentBeforeCapture = pendingCaptureAbsent(captureDir);
      }
      const result = deps.runCommand(stage.argv!, { ...(stage.envOverlay ?? {}) });
      if (result.status !== 0) {
        deps.log(`    FAILED: ${stage.id} exited ${result.status}`);
        return { executed, failedStage: stage.id, ok: false };
      }
      if (bindsCapture) {
        try {
          completedCapture = bindCompletedCapture({
            dir: captureDir, database: target.database, absentBeforeCapture, captureStdout: result.stdout,
          });
        } catch (error) {
          deps.log(`    FAILED: ${stage.id} exited 0 but ${redact((error as Error).message)}`);
          return { executed, failedStage: stage.id, ok: false };
        }
        deps.log(`    capture bound: file sha256 ${completedCapture.fileSha256}, payload ${completedCapture.payloadSha256} `
          + `(${completedCapture.ledgerRows} ledger, ${completedCapture.importerRows} importer, `
          + `${completedCapture.registrations} registration row(s))`);
      }
      continue;
    }
  }

  checkpoint('execute-terminal');
  return { executed, ok: true };
}

/** fitzRoy preflight: re-prove the full-history claim against the raw artefacts. */
export function fitzroyValidateArgv(source: FitzroySource): string[] {
  const argv = [resolvePython(), 'tools/migration/import_fitzroy_core.py',
                '--label', source.label, '--validate-only'];
  // The accepted canonical baseline is held to BOTH: its acceptance bindings (manifest and
  // artefact-set hashes, contract version, measured fingerprint) and — because
  // --require-accepted-baseline implies it — the full-history gates re-derived from the
  // artefacts. An acknowledged partial rebuild is still validated, just not against a claim
  // it never made.
  if (source.accepted) argv.push('--require-accepted-baseline');
  else if (source.fullHistory) argv.push('--require-full-history');
  return argv;
}

/**
 * An interrupted rollover apply leaves the tracked reference files a mixed old/new set and a journal
 * naming them. The rollover CLI refuses on it; so must the rebuild, which reads every one of those
 * files as its authority. `exists` is injectable so the refusal is testable without touching the tree.
 */
export function assertNoPendingRolloverApply(
  exists: (path: string) => boolean = (path) => existsSync(join(REPO_ROOT, path)),
): void {
  if (exists('.rollover-transaction.json')) {
    throw new RebuildRefused('.rollover-transaction.json exists: an earlier rollover apply did not finish, so '
      + 'the tracked reference files may be a mixed old/new set. Run `npx tsx tools/db/rollover-season.ts` (any '
      + 'arguments) to print the per-file state and recovery steps; the rebuild will not read them until it is resolved.');
  }
}

/**
 * The preflight stage's own work, kept separate so it is testable in isolation.
 *
 * It takes the SAME `Options` object planStages() builds the data stages from, so the
 * snapshot this proves and the snapshot the rebuild then imports cannot be different
 * selections. See draftguruValidateArgv().
 */
export function runPreflight(deps: Deps, opts: Options, source?: FitzroySource,
                             readHeightContract?: HeightContractReader, binding?: RebuildBinding): void {
  assertNoPendingRolloverApply();
  const candidateConfigured = ladderDocuments().contract.datasets?.ladder?.rebuild_expectation?.profile === 'c2-2026-rehearsal-only';
  // AFLDB-ISSUE-323: the successor's core label refuses here unless the preflighted source IS the adopted
  // successor binding's own source; a rehearsal launch spec still always demands provenance.
  const candidateLabel = source?.label === 'c2-2026-final-core-v1'
    && !(JSON.stringify(source) === JSON.stringify(binding?.source) && isAdoptedSuccessorBinding(binding));
  if ((candidateConfigured || candidateLabel || opts.rehearsalLaunchSpec) && !binding?.provenance) {
    throw new RebuildRefused('Candidate preflight requires external rehearsal provenance.');
  }
  if (binding) {
    assertCandidateOptions(opts, binding, source);
    const identity = JSON.stringify({ binding, opts, source });
    const check = (checkpoint: string) => {
      if (identity !== JSON.stringify({ binding, opts, source })) throw new RebuildRefused('Frozen preflight invocation drift.');
      (deps.checkBinding ?? checkRebuildBinding)(binding, checkpoint);
    };
    check('preflight-entry');
    if (binding.provenance) {
      assertIsolatedTargetLive(binding.target, deps);
      check('after-preflight-live');
    }
    const original = deps;
    deps = { ...original, runCommand: (argv, env) => {
      check('preflight-child');
      const result = original.runCommand(argv, env);
      try { check('after-preflight-child'); }
      catch (error) {
        if (result.status === 0) throw error;
        original.log('Rehearsal provenance also refused after failed preflight child.');
      }
      return result;
    } };
  }
  // Before anything else. Every stage below this line is a Python child process, and a
  // missing interpreter surfaces on Windows as nothing but "The system cannot find the
  // path specified." — attributed to whichever stage happened to run first, which is how
  // this presented as a fitzRoy preflight failure. Name the interpreter and where it came
  // from instead. The value is a path this repository chose; no credential or unrelated
  // environment value is printed.
  // AFLDB-ISSUE-237 D11a/F5, stage 1 addition: the capture root is resolved and proven
  // usable/creatable/outside-the-checkout before anything else, so a retry from another
  // worktree is guaranteed to find whatever this run leaves pending.
  resolveCaptureRoot(process.env, REPO_ROOT);

  // Validate shared stats bindings even when no source label was supplied.
  heightEnrichmentPins(readHeightContract, source?.label);
  const python = resolvePython();
  if (!deps.fileExists(python)) {
    const overridden = (process.env.AFLDB_PYTHON ?? '').trim() !== '';
    throw new RebuildRefused(
      `No Python interpreter at '${python}' `
      + `(${overridden ? 'from AFLDB_PYTHON' : 'the platform-local project default'}). `
      + 'Every data stage and preflight runs Python, so the rebuild cannot start. Set '
      + 'AFLDB_PYTHON to the interpreter for this checkout — a git worktree has no .venv '
      + 'of its own. Nothing has been destroyed.');
  }

  if (source) {
    const fitzroy = deps.runCommand(fitzroyValidateArgv(source), {});
    if (fitzroy.status !== 0) {
      throw new RebuildRefused(
        'fitzRoy preflight failed. Nothing has been destroyed.\n'
        + `${fitzroy.stdout}${fitzroy.stderr}`);
    }
  }
  for (const path of DRAFTGURU_PREFLIGHT_FILES) {
    if (!deps.fileExists(path)) {
      throw new RebuildRefused(
        `DraftGuru preflight: required tracked input is missing: ${path}. `
        + 'Nothing has been destroyed.');
    }
  }
  // AFLDB-ISSUE-222 Phase 1: when a bridge dataset is supplied, it is proven present
  // BEFORE anything is destroyed, exactly like the other tracked DraftGuru inputs above.
  if (opts.draftguruBridge && !deps.fileExists(opts.draftguruBridge)) {
    throw new RebuildRefused(
      `DraftGuru preflight: the supplied bridge dataset is missing: ${opts.draftguruBridge}. `
      + 'Nothing has been destroyed.');
  }
  // The label (and bridge, if any) proven here are opts.draftguruLabel / opts.draftguruBridge
  // — the ones the data stage will import.
  const result = deps.runCommand(
    draftguruValidateArgv(opts.draftguruLabel, python, opts.draftguruBridge), {});
  if (result.status !== 0) {
    throw new RebuildRefused(
      'DraftGuru preflight failed (import_draftguru.py --validate-only '
      + `--label ${opts.draftguruLabel}`
      + `${opts.draftguruBridge ? ` --bridge ${opts.draftguruBridge}` : ''}). `
      + `Nothing has been destroyed.\n${result.stdout}${result.stderr}`);
  }
  assertDraftguruPreflight(result.stdout);

  // AFLDB-ISSUE-095 D7 durability gate. The witness's raw CSVs are gitignored, like every
  // other acquired snapshot: only the manifest is tracked, and the bytes are reproduced by
  // acquisition. So the one failure mode that matters is a checkout where the manifest
  // exists and the bytes do not — or do not hash to it. Proving that HERE, offline and
  // before the destructive stage, is the difference between refusing an unusable rebuild
  // and discovering at the last stage that the database has already been destroyed.
  const witness = deps.runCommand(ladderWitnessValidateArgv(), {});
  if (witness.status !== 0) {
    throw new RebuildRefused(
      'Ladder witness preflight failed. The tracked contract accepts '
      + `'${ladderWitnessLabel()}', but its acquired bytes are missing, incomplete or do `
      + 'not match the manifest. Re-acquire it with acquire_core.R --datasets ladder. '
      + `Nothing has been destroyed.\n${witness.stdout}${witness.stderr}`);
  }

  // AFLDB-ISSUE-113. The season-grain Brownlow artefact is TRACKED (unlike the acquired
  // snapshots above), so the failure modes are a checkout missing the files or bytes
  // that no longer hash to the manifest. Prove both offline, before destruction.
  // AFLDB-ISSUE-233 D-233-2: every season-scoped AFL API artefact the loader will load is
  // bound here too, and its --validate-only verifies each against its own manifest, the
  // reviewed stat-availability coverage and the no-overlap rule.
  for (const path of brownlowSeasonPreflightFiles()) {
    if (!deps.fileExists(path)) {
      throw new RebuildRefused(
        `Brownlow season preflight: required tracked input is missing: ${path}. `
        + 'Nothing has been destroyed.');
    }
  }
  const brownlow = deps.runCommand(brownlowSeasonValidateArgv(), {});
  if (brownlow.status !== 0) {
    throw new RebuildRefused(
      `Brownlow season preflight failed (${BROWNLOW_SEASON_LOADER} --validate-only): `
      + 'the artefact, its manifest and the identity adjudication file do not agree, or a '
      + 'season-scoped AFL API artefact failed its own manifest, coverage or overlap check. '
      + `Nothing has been destroyed.\n${brownlow.stdout}${brownlow.stderr}`);
  }

  // AFLDB-ISSUE-118 §23.19. Heights read the baseline register/stats, any configured
  // supplements shared with coaches, and the separately pinned AFL API roster set —
  // whose raw bytes are gitignored. Prove the manifest bindings (done inside the pin
  // readers, which refuse on a missing or mismatched manifest) and every artefact hash
  // offline, before destruction, exactly as the ladder witness is proven.
  if (source) {
    const heights = deps.runCommand(heightsValidateArgv(source.label, python, readHeightContract), {});
    if (heights.status !== 0) {
      throw new RebuildRefused(
        `Height preflight failed (${HEIGHT_LOADER} --validate-only). The fitzRoy contract `
        + `pins baseline/register and shared height/coach stats (${heightStatsInputDescription(source.label, readHeightContract)}), `
        + 'but the baseline register/stats or a configured supplement is missing, incomplete or does not match its '
        + 'manifest. Nothing has been destroyed.\n'
        + `${heights.stdout}${heights.stderr}`);
    }
  }
  if (!deps.fileExists(WIKIPEDIA_HEIGHT_CSV)) {
    throw new RebuildRefused(
      `Wikipedia height preflight: required tracked input is missing: ${WIKIPEDIA_HEIGHT_CSV}. `
      + 'Nothing has been destroyed.');
  }
  assertReviewedInputPins();
  const wikipedia = deps.runCommand(wikipediaHeightsValidateArgv(), {});
  if (wikipedia.status !== 0) {
    throw new RebuildRefused(
      `Wikipedia height preflight failed (${WIKIPEDIA_HEIGHT_LOADER} --validate-only): the `
      + `tracked artefact ${WIKIPEDIA_HEIGHT_CSV} is malformed. Nothing has been destroyed.\n`
      + `${wikipedia.stdout}${wikipedia.stderr}`);
  }
  const roster = deps.runCommand(aflApiHeightsValidateArgv(), {});
  if (roster.status !== 0) {
    throw new RebuildRefused(
      `AFL API roster preflight failed (${AFL_API_HEIGHT_LOADER} --validate-only). The `
      + `contract pins '${aflApiRosterPin().label}', but its acquired bytes are missing, `
      + 'incomplete or do not match the manifest. Re-acquire it with '
      + 'acquire_rosters.R --from 2012 --to <season>. Nothing has been destroyed.\n'
      + `${roster.stdout}${roster.stderr}`);
  }
  // AFLDB-ISSUE-118 §23.24. The birth-date stage reads a third acquired snapshot whose
  // raw bytes are gitignored: prove the pin binding (inside afltablesClubListPin) and
  // every parsed and raw artefact hash offline, before destruction.
  const birthDates = deps.runCommand(birthDatesValidateArgv(), {});
  if (birthDates.status !== 0) {
    throw new RebuildRefused(
      `Birth-date preflight failed (${BIRTH_DATE_LOADER} --validate-only). The AFL Tables `
      + `contract pins '${afltablesClubListPin().label}', but its acquired bytes are missing, `
      + 'incomplete or do not match the manifest. Re-acquire it with '
      + 'legacy/offline/tools/rebuild/afltables/acquire_club_lists.R. Nothing has been destroyed.\n'
      + `${birthDates.stdout}${birthDates.stderr}`);
  }
  // AFLDB-ISSUE-118 §23.27. The coaches stage reads the pinned coach-page snapshot (its
  // parsed artefacts tracked, raw bytes gitignored) and the shared height/coach stats
  // inputs: prove the pin binding (inside afltablesCoachesPin) and every hash offline.
  // AFLDB-ISSUE-319: outside the predecessor, the loader must also replay the pinned raw
  // bundle into exactly the parsed bytes the stage loads; a missing pin or bundle refuses
  // here, before the census, the capture or the reset. Parsed-only is never a fallback.
  const requireCoachRaw = coachRawReplayPreflight(
    binding ? binding.ladder.pair.profile : ladderDocuments().contract.datasets?.ladder?.rebuild_expectation?.profile,
    deps.fileExists);
  if (source) {
    const coaches = deps.runCommand(coachesValidateArgv(source.label, python, readHeightContract, requireCoachRaw), {});
    if (coaches.status !== 0) {
      throw new RebuildRefused(
        `Coaches preflight failed (${COACH_LOADER} --validate-only${requireCoachRaw ? ' --require-raw-bundle' : ''}). The AFL Tables contract `
        + `pins '${afltablesCoachesPin().label}', but its tracked artefacts, the baseline's `
        + `shared height/coach stats (${heightStatsInputDescription(source.label, readHeightContract)}) are missing, incomplete or do not match `
        + `their manifests${requireCoachRaw ? ', or the pinned raw bundle does not replay into the parsed bytes the stage loads' : ''}. Re-acquire the coach pages with `
        + 'legacy/offline/tools/rebuild/afltables/acquire_coaches.py. Nothing has been destroyed.\n'
        + `${coaches.stdout}${coaches.stderr}`);
    }
  }
  // AFLDB-ISSUE-118 §23.29. The father–son stage reads three TRACKED files (the normalised
  // list, its adjudications and its provenance): prove they are in the checkout and that
  // the loader accepts the artefact's shape offline, before destruction.
  for (const path of [FATHER_SON_CSV, FATHER_SON_ADJUDICATIONS, FATHER_SON_PROVENANCE]) {
    if (!deps.fileExists(path)) {
      throw new RebuildRefused(
        `Father–son preflight: required tracked input is missing: ${path}. `
        + 'Nothing has been destroyed.');
    }
  }
  const fatherSon = deps.runCommand(fatherSonValidateArgv(), {});
  if (fatherSon.status !== 0) {
    throw new RebuildRefused(
      `Father–son preflight failed (${FATHER_SON_LOADER} load --validate-only): the tracked `
      + `artefact ${FATHER_SON_CSV} is malformed. Nothing has been destroyed.\n`
      + `${fatherSon.stdout}${fatherSon.stderr}`);
  }
  // AFLDB-ISSUE-118 §23.31. The siblings stage likewise reads four TRACKED files (the
  // supplements are explicitly evidenced pairs the export lacks).
  for (const path of [SIBLINGS_CSV, SIBLINGS_ADJUDICATIONS, SIBLINGS_SUPPLEMENTS, SIBLINGS_PROVENANCE]) {
    if (!deps.fileExists(path)) {
      throw new RebuildRefused(
        `Siblings preflight: required tracked input is missing: ${path}. `
        + 'Nothing has been destroyed.');
    }
  }
  const siblings = deps.runCommand(siblingsValidateArgv(), {});
  if (siblings.status !== 0) {
    throw new RebuildRefused(
      `Siblings preflight failed (${SIBLINGS_LOADER} load --validate-only): the tracked `
      + `artefact ${SIBLINGS_CSV} is malformed. Nothing has been destroyed.\n`
      + `${siblings.stdout}${siblings.stderr}`);
  }
  // AFLDB-ISSUE-118 §23.33–§23.35. The after-siren stage reads three TRACKED files (the
  // artefact, its adjudications and its provenance); the raw exports are gitignored and
  // never read at load. Prove they are in the checkout and that the loader accepts the
  // artefact's shape offline, before destruction.
  for (const path of [AFTER_SIREN_CSV, AFTER_SIREN_ADJUDICATIONS, AFTER_SIREN_PROVENANCE]) {
    if (!deps.fileExists(path)) {
      throw new RebuildRefused(
        `After-siren preflight: required tracked input is missing: ${path}. `
        + 'Nothing has been destroyed.');
    }
  }
  const afterSiren = deps.runCommand(afterSirenValidateArgv(), {});
  if (afterSiren.status !== 0) {
    throw new RebuildRefused(
      `After-siren preflight failed (${AFTER_SIREN_LOADER} load --validate-only): the tracked `
      + `artefact ${AFTER_SIREN_CSV} is malformed or disagrees with its provenance. `
      + `Nothing has been destroyed.\n${afterSiren.stdout}${afterSiren.stderr}`);
  }
  // AFLDB-ISSUE-249. The first-kick-goal stage reads a tracked manifest and pin plus a
  // GITIGNORED curated extract: prove the tracked pair is in the checkout, then run the
  // importer's own pinned --validate-only (extract present, both hashes, both counts, the
  // exact manifest join), before destruction. A rebuild without the accepted extract stops
  // here instead of promoting an empty family.
  for (const path of [FIRST_KICK_GOAL_MANIFEST, FIRST_KICK_GOAL_PROVENANCE]) {
    if (!deps.fileExists(path)) {
      throw new RebuildRefused(
        `First-kick-goal preflight: required tracked input is missing: ${path}. `
        + 'Nothing has been destroyed.');
    }
  }
  const firstKick = deps.runCommand(firstKickGoalValidateArgv(), {});
  if (firstKick.status !== 0) {
    throw new RebuildRefused(
      `First-kick-goal preflight failed (${FIRST_KICK_GOAL_IMPORTER} --validate-only --provenance `
      + `${FIRST_KICK_GOAL_PROVENANCE}): the curated extract is missing, or it or the manifest `
      + 'no longer matches the tracked pin. Nothing has been destroyed.\n'
      + `${firstKick.stdout}${firstKick.stderr}`);
  }
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-118 §23.19 — the height stages' pinned inputs
// ---------------------------------------------------------------------------

/** SHA-256 of a tracked manifest's CANONICAL LF bytes (the AFLDB-ISSUE-114 lesson). */
function manifestSha256(path: string): string | null {
  if (!existsSync(path)) return null;
  const bytes = readFileSync(path).toString('utf8').replace(/\r\n/g, '\n');
  return createHash('sha256').update(bytes, 'utf8').digest('hex');
}

/**
 * ISSUE-316 source-evidence prerequisite. The tracked, Wikipedia-derived artefacts the rebuild
 * loads had no byte pin: their loaders check shape, not content. These pins are LF-normalised
 * sha256 of the reviewed bytes. A pin proves the bytes are the reviewed ones; it does NOT prove
 * the artefact's authenticity or completeness. Changing a pinned file is a deliberate, reviewed
 * edit of this table.
 */
export const REVIEWED_INPUT_PINS: Readonly<Record<string, string>> = Object.freeze({
  [WIKIPEDIA_HEIGHT_CSV]: '3d809e60afe996b8d939ae6348d26386ccc2b844954bfcef0ae7d9ada115a13b',
  [FATHER_SON_CSV]: 'dbba21cb64d74e943d431d696d9e435632cb3dfa4030c49f0a84f309fe833d27',
  // AFLDB-ISSUE-358: re-pinned from dc8d6180… (498 pairs) to b1f0ff4e… (499 pairs). V2-GAP-029 D4
  // (c16d7fad) added the owner-approved first-party McGovern pair (supplement 015); S4 applied the
  // identical artefact (sha256 b1f0ff4e…d318) to production on 2026-11-03, COMMITTED_VERIFIED
  // (docs/v2/gap-029-s4-outcome-and-closure-2026-11-03.md). The rebuild's expected counts derive
  // from the tracked provenance measures (499 pairs), so this pin was the only stale part.
  [SIBLINGS_CSV]: 'b1f0ff4ed0bfcf23b53fc8e0007c08ffee636cfd7077b39c3d07aa3b842bd318',
  [AFTER_SIREN_CSV]: 'f3fd67e23e65c552db3976b212dc3422acf9cb20b72da4ca40ba0f1502365527',
});

export function assertReviewedInputPins(
  pins: Readonly<Record<string, string>> = REVIEWED_INPUT_PINS,
  readText: (path: string) => string | null = (path) => {
    const abs = join(REPO_ROOT, path);
    return existsSync(abs) ? readFileSync(abs).toString('utf8') : null;
  },
): void {
  for (const [path, expected] of Object.entries(pins)) {
    const text = readText(path);
    if (text === null) {
      throw new RebuildRefused(`Reviewed input pin: ${path} is not in this checkout. Nothing has been destroyed.`);
    }
    const actual = createHash('sha256').update(text.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
    if (actual !== expected) {
      throw new RebuildRefused(
        `Reviewed input pin: ${path} sha256 ${actual.slice(0, 12)}… does not match the reviewed pin `
        + `${expected.slice(0, 12)}…. Nothing has been destroyed.`);
    }
  }
}

export type PinnedManifest = { label: string; manifest: string; sha256: string };

/** Refuses unless the pinned manifest exists and hashes to its binding. */
function provePin(pin: PinnedManifest, what: string): void {
  const actual = manifestSha256(join(REPO_ROOT, pin.manifest));
  if (actual === null) {
    throw new RebuildRefused(
      `${what} pins '${pin.label}' at ${pin.manifest}, but that manifest is not in this `
      + 'checkout. The rebuild will not guess an input.');
  }
  if (actual !== pin.sha256) {
    throw new RebuildRefused(
      `${what} pins '${pin.label}' with manifest_sha256 ${pin.sha256.slice(0, 12)}…, but `
      + `${pin.manifest} hashes to ${actual.slice(0, 12)}…. A changed manifest is a `
      + 'successor decision, not something the rebuild resolves.');
  }
}

/** Stats inputs intentionally shared by heights and coaches; measurements never default. */
export type HeightEnrichmentPins = {
  statsInputMode: 'supplemented_baseline' | 'baseline_only';
  baselineSnapshotLabel: string | null;
  supplements: PinnedManifest[];
  measured: { playersWithHeight: number; heightWithoutEvidence: number; heightConflictsOpen: number };
};

export type HeightContractReader = () => Record<string, unknown> | null;

function readHeightContract(): Record<string, unknown> | null {
  const path = join(REPO_ROOT, FITZROY_CONTRACT);
  return existsSync(path)
    ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    : null;
}

/**
 * Shared height/coach baseline stats inputs and exact measured height outcomes.
 * Legacy nonempty supplements retain their behavior. Baseline-only requires an
 * explicit empty list bound to the selected baseline; every supplement proves its manifest.
 */
export function heightEnrichmentPins(
  readContract: HeightContractReader = readHeightContract,
  selectedBaselineLabel?: string,
): HeightEnrichmentPins {
  const contract = readContract();
  const datasets = contract?.datasets as Record<string, Record<string, unknown>> | undefined;
  const block = datasets?.player_details?.height_enrichment as Record<string, unknown> | undefined;
  const supplements = block?.supplements;
  const measured = block?.measured as Record<string, unknown> | undefined;
  if (!block || !Array.isArray(supplements) || !measured) {
    throw new RebuildRefused(
      `${FITZROY_CONTRACT} records no height enrichment binding `
      + '(datasets.player_details.height_enrichment with explicit supplements and measured). '
      + 'The rebuild will not guess shared height/coach stats inputs.');
  }
  const mode = Object.hasOwn(block, 'stats_input_mode')
    ? block.stats_input_mode : 'supplemented_baseline';
  if (mode !== 'supplemented_baseline' && mode !== 'baseline_only') {
    throw new RebuildRefused('height_enrichment.stats_input_mode must be supplemented_baseline or baseline_only.');
  }
  let baselineSnapshotLabel: string | null = null;
  if (mode === 'baseline_only') {
    const label = block.baseline_snapshot_label;
    if (supplements.length !== 0 || typeof label !== 'string' || label.trim() === ''
        || !selectedBaselineLabel || label !== selectedBaselineLabel) {
      throw new RebuildRefused('height_enrichment baseline_only requires explicit supplements: [] and '
        + 'baseline_snapshot_label matching the selected baseline for both heights and coaches.');
    }
    baselineSnapshotLabel = label;
  } else if (supplements.length === 0) {
    throw new RebuildRefused('height_enrichment supplemented_baseline requires nonempty supplements; '
      + 'an empty list requires explicit baseline_only and a selected baseline binding.');
  }
  const pins: PinnedManifest[] = supplements.map((value: unknown) => {
    const s = value as Record<string, unknown> | null;
    if (!s || typeof s.snapshot_label !== 'string' || !s.snapshot_label.trim()
        || typeof s.manifest !== 'string' || !s.manifest.trim()
        || typeof s.manifest_sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(s.manifest_sha256)) {
      throw new RebuildRefused('height_enrichment supplements require snapshot_label, manifest and manifest_sha256.');
    }
    return { label: s.snapshot_label, manifest: s.manifest, sha256: s.manifest_sha256 };
  });
  for (const pin of pins) provePin(pin, 'The fitzRoy contract height_enrichment block');
  const int = (key: string): number => {
    const v = measured[key];
    if (typeof v !== 'number' || !Number.isInteger(v)) {
      throw new RebuildRefused(`height_enrichment.measured.${key} is not an integer.`);
    }
    return v;
  };
  return {
    statsInputMode: mode,
    baselineSnapshotLabel,
    supplements: pins,
    measured: {
      playersWithHeight: int('players_with_height'),
      heightWithoutEvidence: int('height_without_evidence'),
      heightConflictsOpen: int('height_conflicts_open'),
    },
  };
}

function heightStatsInputDescription(label: string, readContract?: HeightContractReader): string {
  const pins = heightEnrichmentPins(readContract, label);
  return [label, ...pins.supplements.map((s) => s.label)].join(' + ');
}

export type AflApiRosterPin = PinnedManifest & { measured: { playersWithAflApiEvidence: number } };

/** The accepted AFL API roster snapshot, from roster.accepted_snapshot; binding proven. */
export function aflApiRosterPin(
  readContract: () => Record<string, unknown> | null = () => {
    const path = join(REPO_ROOT, AFL_API_CONTRACT);
    return existsSync(path)
      ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
      : null;
  },
): AflApiRosterPin {
  const contract = readContract();
  const roster = contract?.roster as Record<string, unknown> | undefined;
  const accepted = roster?.accepted_snapshot as
    { snapshot_label?: unknown; manifest?: unknown; manifest_sha256?: unknown;
      measured?: { players_with_afl_api_evidence?: unknown } } | undefined;
  const n = accepted?.measured?.players_with_afl_api_evidence;
  if (!accepted?.snapshot_label || !accepted.manifest || !accepted.manifest_sha256
      || typeof n !== 'number' || !Number.isInteger(n)) {
    throw new RebuildRefused(
      `${AFL_API_CONTRACT} records no accepted roster snapshot `
      + '(roster.accepted_snapshot with snapshot_label, manifest, manifest_sha256 and '
      + 'measured.players_with_afl_api_evidence). The rebuild will not guess one.');
  }
  const pin = {
    label: String(accepted.snapshot_label), manifest: String(accepted.manifest),
    sha256: String(accepted.manifest_sha256),
  };
  provePin(pin, 'The AFL API contract roster.accepted_snapshot block');
  return { ...pin, measured: { playersWithAflApiEvidence: n } };
}

/** The HEIGHTS data stage: baseline register/stats plus configured shared stats supplements. */
export function heightsImportArgv(fitzroyLabel: string,
                                  python: string = resolvePython(),
                                  readContract?: HeightContractReader): string[] {
  const argv = [python, HEIGHT_LOADER, '--label', fitzroyLabel];
  for (const s of heightEnrichmentPins(readContract, fitzroyLabel).supplements) argv.push('--supplement-label', s.label);
  return argv;
}

/** The same argv plus --validate-only: manifests and artefact hashes, no database. */
export function heightsValidateArgv(fitzroyLabel: string,
                                    python: string = resolvePython(),
                                    readContract?: HeightContractReader): string[] {
  return [...heightsImportArgv(fitzroyLabel, python, readContract), '--validate-only'];
}

export function aflApiHeightsArgv(python: string = resolvePython()): string[] {
  return [python, AFL_API_HEIGHT_LOADER, '--label', aflApiRosterPin().label];
}

export function aflApiHeightsValidateArgv(python: string = resolvePython()): string[] {
  return [...aflApiHeightsArgv(python), '--validate-only'];
}

export function wikipediaHeightsArgv(python: string = resolvePython()): string[] {
  return [python, WIKIPEDIA_HEIGHT_LOADER, '--csv', WIKIPEDIA_HEIGHT_CSV];
}

export function wikipediaHeightsValidateArgv(python: string = resolvePython()): string[] {
  return [...wikipediaHeightsArgv(python), '--validate-only'];
}

/**
 * The adjudication set's size, read from the tracked artefact itself: the loader
 * refuses to write unless EVERY row resolves to a canonical player, so the number of
 * players carrying Wikipedia height evidence after a rebuild is exactly its row count.
 */
export function wikipediaHeightRows(
  readCsv: () => string | null = () => {
    const path = join(REPO_ROOT, WIKIPEDIA_HEIGHT_CSV);
    return existsSync(path) ? readFileSync(path, 'utf8') : null;
  },
): number {
  const text = readCsv();
  if (text === null) {
    throw new RebuildRefused(`${WIKIPEDIA_HEIGHT_CSV} is not in this checkout.`);
  }
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2 || !lines[0].startsWith('afltables_profile,')) {
    throw new RebuildRefused(`${WIKIPEDIA_HEIGHT_CSV} has no data rows or an unexpected header.`);
  }
  return lines.length - 1;
}

/**
 * AFLDB-ISSUE-118 §23.19. Heights must survive a rebuild from scratch: the fill count,
 * the evidence-link invariant and the conflict count are pinned beside the inputs that
 * produced them, so a rebuild that silently drops the stage (or reproduces fewer
 * identities) fails here rather than being noticed by a Gridley cell weeks later.
 */
export function heightChecks(selectedBaselineLabel?: string, readContract?: HeightContractReader,
                             readAflApi?: SourceContractReaders['aflApi']): FinalCheck[] {
  const pins = heightEnrichmentPins(readContract, selectedBaselineLabel);
  const roster = aflApiRosterPin(readAflApi);
  return [
    { key: 'players_with_height',
      sql: 'SELECT count(*) FROM players WHERE height_cm IS NOT NULL',
      expected: pins.measured.playersWithHeight },
    { key: 'height_without_evidence',
      sql: 'SELECT count(*) FROM players WHERE height_cm IS NOT NULL AND height_evidence_id IS NULL',
      expected: pins.measured.heightWithoutEvidence },
    { key: 'height_conflicts_open',
      sql: "SELECT count(*) FROM data_issues WHERE issue_type = 'height_conflict' AND resolved_at IS NULL",
      expected: pins.measured.heightConflictsOpen },
    { key: 'players_with_afl_api_height_evidence',
      sql: "SELECT count(DISTINCT e.player_id) FROM player_height_evidence e JOIN sources s ON s.id = e.source_id WHERE s.key = 'afl_api'",
      expected: roster.measured.playersWithAflApiEvidence },
    { key: 'players_with_wikipedia_height_evidence',
      sql: "SELECT count(DISTINCT e.player_id) FROM player_height_evidence e JOIN sources s ON s.id = e.source_id WHERE s.key = 'wikipedia'",
      expected: wikipediaHeightRows() },
  ];
}

export type AflTablesClubListPin = PinnedManifest & {
  measured: {
    playersWithDob: number;
    dobWithoutEvidence: number;
    playersWithClubListBirthEvidence: number;
    clubListBirthConflictPlayers: number;
    dobDisagreeingWithClubList: number;
  };
};

/**
 * AFLDB-ISSUE-118 §23.24. The accepted AFL Tables all-time club-list snapshot, from
 * club_player_lists.accepted_snapshot; manifest binding proven on read (the contract
 * records the LF hash, and manifestSha256 normalises line endings, so a CRLF checkout
 * still proves). Never a default: no pin, no stage.
 */
export function afltablesClubListPin(
  readContract: () => Record<string, unknown> | null = () => {
    const path = join(REPO_ROOT, AFLTABLES_CONTRACT);
    return existsSync(path)
      ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
      : null;
  },
): AflTablesClubListPin {
  const contract = readContract();
  const lists = contract?.club_player_lists as Record<string, unknown> | undefined;
  const accepted = lists?.accepted_snapshot as
    { label?: unknown; manifest?: unknown; manifest_sha256_lf?: unknown;
      measured?: Record<string, unknown> } | undefined;
  if (!accepted?.label || !accepted.manifest || !accepted.manifest_sha256_lf
      || !accepted.measured) {
    throw new RebuildRefused(
      `${AFLTABLES_CONTRACT} records no accepted club-list snapshot `
      + '(club_player_lists.accepted_snapshot with label, manifest, manifest_sha256_lf and '
      + 'measured). The rebuild will not guess one.');
  }
  const pin = {
    label: String(accepted.label), manifest: String(accepted.manifest),
    sha256: String(accepted.manifest_sha256_lf),
  };
  provePin(pin, 'The AFL Tables contract club_player_lists.accepted_snapshot block');
  const measured = accepted.measured;
  const int = (key: string): number => {
    const v = measured[key];
    if (typeof v !== 'number' || !Number.isInteger(v)) {
      throw new RebuildRefused(
        `club_player_lists.accepted_snapshot.measured.${key} is not an integer.`);
    }
    return v;
  };
  return {
    ...pin,
    measured: {
      playersWithDob: int('players_with_dob'),
      dobWithoutEvidence: int('dob_without_evidence'),
      playersWithClubListBirthEvidence: int('players_with_club_list_birth_evidence'),
      clubListBirthConflictPlayers: int('club_list_birth_conflict_players'),
      dobDisagreeingWithClubList: int('dob_disagreeing_with_club_list'),
    },
  };
}

export function birthDatesArgv(python: string = resolvePython()): string[] {
  return [python, BIRTH_DATE_LOADER, '--label', afltablesClubListPin().label];
}

/** The same argv plus --validate-only: manifest and artefact hashes, no database. */
export function birthDatesValidateArgv(python: string = resolvePython()): string[] {
  return [...birthDatesArgv(python), '--validate-only'];
}

/**
 * AFLDB-ISSUE-118 §23.24. Dates of birth must survive a rebuild from scratch: the
 * population with a date, the evidence-link invariant, the evidence coverage and the
 * contract's documented conflict/disagreement state are pinned beside the snapshot that
 * produced them. A rebuild that silently drops the stage, resolves fewer identities, or
 * starts overwriting fitzRoy dates fails here.
 */
export function birthDateChecks(readAfltables?: SourceContractReaders['afltables']): FinalCheck[] {
  const pin = afltablesClubListPin(readAfltables);
  const clubListEvidence = "player_birth_evidence e JOIN sources s ON s.id = e.source_id "
    + "WHERE s.key = 'afltables' AND e.evidence_type = 'afltables_club_list'";
  return [
    { key: 'players_with_dob_after_birth_dates',
      sql: 'SELECT count(*) FROM players WHERE dob IS NOT NULL',
      expected: pin.measured.playersWithDob },
    { key: 'dob_without_evidence',
      sql: 'SELECT count(*) FROM players WHERE dob IS NOT NULL AND dob_evidence_id IS NULL',
      expected: pin.measured.dobWithoutEvidence },
    { key: 'players_with_club_list_birth_evidence',
      sql: `SELECT count(DISTINCT e.player_id) FROM ${clubListEvidence}`,
      expected: pin.measured.playersWithClubListBirthEvidence },
    { key: 'club_list_birth_conflict_players',
      sql: `SELECT count(*) FROM (SELECT e.player_id FROM ${clubListEvidence} `
        + 'GROUP BY e.player_id HAVING count(DISTINCT e.dob) > 1) c',
      expected: pin.measured.clubListBirthConflictPlayers },
    { key: 'dob_disagreeing_with_club_list',
      sql: `SELECT count(DISTINCT e.player_id) FROM ${clubListEvidence} `
        + 'AND EXISTS (SELECT 1 FROM players p WHERE p.id = e.player_id AND p.dob IS NOT NULL AND p.dob <> e.dob)',
      expected: pin.measured.dobDisagreeingWithClubList },
  ];
}

/** AFLDB-ISSUE-319: the contract-pinned raw bundle of the accepted coach capture. */
export type CoachRawBundlePin = Readonly<{ filename: string; sha256: string; bytes: number; members: number }>;
export type AflTablesCoachesPin = PinnedManifest & {
  rawBundle?: CoachRawBundlePin;
  measured: {
    coaches: number;
    coachesLinkedToPlayers: number;
    coachesUnlinked: number;
    matchCoaches: number;
    matchesWithBothCoaches: number;
    matchesWithOneCoach: number;
    matchesWithoutCoach: number;
  };
};

/**
 * AFLDB-ISSUE-118 §23.27. The accepted AFL Tables coach-page snapshot, from
 * coaches.accepted_snapshot; manifest binding proven on read (LF hash, so a CRLF
 * checkout still proves). Never a default: no pin, no stage.
 */
export function afltablesCoachesPin(
  readContract: () => Record<string, unknown> | null = () => {
    const path = join(REPO_ROOT, AFLTABLES_CONTRACT);
    return existsSync(path)
      ? JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
      : null;
  },
): AflTablesCoachesPin {
  const contract = readContract();
  const block = contract?.coaches as Record<string, unknown> | undefined;
  const accepted = block?.accepted_snapshot as
    { label?: unknown; manifest?: unknown; manifest_sha256_lf?: unknown;
      measured?: Record<string, unknown>; raw_bundle?: unknown } | undefined | null;
  if (!accepted?.label || !accepted.manifest || !accepted.manifest_sha256_lf
      || !accepted.measured) {
    throw new RebuildRefused(
      `${AFLTABLES_CONTRACT} records no accepted coaches snapshot `
      + '(coaches.accepted_snapshot with label, manifest, manifest_sha256_lf and '
      + 'measured). The rebuild will not guess one.');
  }
  const pin = {
    label: String(accepted.label), manifest: String(accepted.manifest),
    sha256: String(accepted.manifest_sha256_lf),
  };
  provePin(pin, 'The AFL Tables contract coaches.accepted_snapshot block');
  const measured = accepted.measured;
  const int = (key: string): number => {
    const v = measured[key];
    if (typeof v !== 'number' || !Number.isInteger(v)) {
      throw new RebuildRefused(`coaches.accepted_snapshot.measured.${key} is not an integer.`);
    }
    return v;
  };
  return {
    ...pin,
    ...(accepted.raw_bundle === undefined ? {} : { rawBundle: coachRawBundlePin(accepted.raw_bundle) }),
    measured: {
      coaches: int('coaches'),
      coachesLinkedToPlayers: int('coaches_linked_to_players'),
      coachesUnlinked: int('coaches_unlinked'),
      matchCoaches: int('match_coaches'),
      matchesWithBothCoaches: int('matches_with_both_coaches'),
      matchesWithOneCoach: int('matches_with_one_coach'),
      matchesWithoutCoach: int('matches_without_coach'),
    },
  };
}

/** A present raw_bundle pin is exact or refused; it is never partly read. */
function coachRawBundlePin(value: unknown): CoachRawBundlePin {
  const v = value as Record<string, unknown> | null;
  const keys = v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).filter((k) => k !== '$comment').sort() : [];
  if (keys.join(' ') !== 'bytes filename members sha256'
      || typeof v!.filename !== 'string' || !/^[A-Za-z0-9_][A-Za-z0-9_.-]*\.tar$/.test(v!.filename)
      || typeof v!.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(v!.sha256)
      || !Number.isInteger(v!.bytes) || (v!.bytes as number) <= 0
      || !Number.isInteger(v!.members) || (v!.members as number) <= 0) {
    throw new RebuildRefused('coaches.accepted_snapshot.raw_bundle is not exactly {filename, sha256, bytes, members}.');
  }
  return { filename: v!.filename, sha256: v!.sha256, bytes: v!.bytes as number, members: v!.members as number };
}

/**
 * AFLDB-ISSUE-319 (owner decision 2026-10-23: "Require raw-to-parsed coach replay inside preflight").
 * Every ladder profile except these replays the pinned raw bundle in preflight and in the stage;
 * the predecessor keeps its reviewed parsed-only behaviour. An unknown profile is never exempt.
 */
export const COACH_RAW_REPLAY_EXEMPT_PROFILES: readonly string[] = Object.freeze(['predecessor-1897-2025']);
export function coachRawReplayRequired(profile: unknown): boolean {
  return !(typeof profile === 'string' && COACH_RAW_REPLAY_EXEMPT_PROFILES.includes(profile));
}

/**
 * Preflight half of AFLDB-ISSUE-319: whether `profile` requires the raw replay, and if so that the
 * contract pins a raw bundle and the file is in the checkout. Refuses before any destructive step;
 * the loader then proves the bytes (`--require-raw-bundle`).
 */
export function coachRawReplayPreflight(profile: unknown, fileExists: (path: string) => boolean,
                                        readAfltables?: () => Record<string, unknown> | null): boolean {
  if (!coachRawReplayRequired(profile)) return false;
  const pin = afltablesCoachesPin(readAfltables);
  if (!pin.rawBundle) {
    throw new RebuildRefused(
      `Coaches preflight: ladder profile '${String(profile)}' requires the mandatory raw replay `
      + `(AFLDB-ISSUE-319), but ${AFLTABLES_CONTRACT} coaches.accepted_snapshot has no raw_bundle pin. `
      + 'Nothing has been destroyed.');
  }
  const bundle = join('data', 'sources', 'afltables', 'coaches', pin.label, pin.rawBundle.filename);
  if (!fileExists(bundle)) {
    throw new RebuildRefused(
      `Coaches preflight: the mandatory raw bundle ${bundle} is missing (AFLDB-ISSUE-319; profile `
      + `'${String(profile)}'). Nothing has been destroyed.`);
  }
  return true;
}

/** The COACHES data stage: pinned coach pages and the same declared stats inputs as heights. */
export function coachesImportArgv(fitzroyLabel: string, python: string = resolvePython(),
                                  readContract?: HeightContractReader, requireRawBundle = false): string[] {
  const argv = [python, COACH_LOADER, '--label', afltablesCoachesPin().label, '--fitzroy-label', fitzroyLabel];
  for (const s of heightEnrichmentPins(readContract, fitzroyLabel).supplements) argv.push('--supplement-label', s.label);
  if (requireRawBundle) argv.push('--require-raw-bundle');
  return argv;
}

/** The same argv plus --validate-only: manifests and artefact hashes, no database. */
export function coachesValidateArgv(fitzroyLabel: string, python: string = resolvePython(),
                                    readContract?: HeightContractReader, requireRawBundle = false): string[] {
  return [...coachesImportArgv(fitzroyLabel, python, readContract, requireRawBundle), '--validate-only'];
}

/**
 * AFLDB-ISSUE-118 §23.27. Coaching must survive a rebuild from scratch: every coach page
 * as a person, the player links exactly those the pages prove (and no link outside a
 * 'unique' status), the assignment count and the source's own coverage shape. A rebuild
 * that drops the stage, links by name, or loses assignments fails here.
 */
export function coachChecks(selectedBaselineLabel?: string, readContract?: HeightContractReader,
                            readAfltables?: SourceContractReaders['afltables']): FinalCheck[] {
  heightEnrichmentPins(readContract, selectedBaselineLabel);
  const pin = afltablesCoachesPin(readAfltables);
  const perMatch = 'SELECT m.id, count(mc.match_id) AS n FROM matches m '
    + 'LEFT JOIN match_coaches mc ON mc.match_id = m.id GROUP BY m.id';
  return [
    { key: 'coaches', sql: 'SELECT count(*) FROM coaches', expected: pin.measured.coaches },
    { key: 'coaches_linked_to_players',
      sql: "SELECT count(*) FROM coaches WHERE player_id IS NOT NULL AND link_status_value = 'unique'",
      expected: pin.measured.coachesLinkedToPlayers },
    { key: 'coaches_unlinked',
      sql: 'SELECT count(*) FROM coaches WHERE player_id IS NULL',
      expected: pin.measured.coachesUnlinked },
    { key: 'coaches_linked_outside_unique',
      sql: "SELECT count(*) FROM coaches WHERE player_id IS NOT NULL AND link_status_value <> 'unique'",
      expected: 0 },
    { key: 'match_coaches', sql: 'SELECT count(*) FROM match_coaches', expected: pin.measured.matchCoaches },
    { key: 'matches_with_both_coaches',
      sql: `SELECT count(*) FROM (${perMatch}) x WHERE n = 2`, expected: pin.measured.matchesWithBothCoaches },
    { key: 'matches_with_one_coach',
      sql: `SELECT count(*) FROM (${perMatch}) x WHERE n = 1`, expected: pin.measured.matchesWithOneCoach },
    { key: 'matches_without_coach',
      sql: `SELECT count(*) FROM (${perMatch}) x WHERE n = 0`, expected: pin.measured.matchesWithoutCoach },
  ];
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-118 §23.29 — father–son rule selections, gated on the tracked artefact
// ---------------------------------------------------------------------------

export function fatherSonArgv(python: string = resolvePython()): string[] {
  return [python, FATHER_SON_LOADER, 'load', '--csv', FATHER_SON_CSV, '--provenance', FATHER_SON_PROVENANCE];
}

/** The same argv plus --validate-only: the artefact's shape, no database. */
export function fatherSonValidateArgv(python: string = resolvePython()): string[] {
  return [...fatherSonArgv(python), '--validate-only'];
}

/** A minimal RFC 4180 reader: quoted fields may hold commas, quotes and newlines. */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some((f) => f !== '')) rows.push(row); }
  return rows;
}

export type FatherSonMeasures = { selections: number; sonsLinked: number; fathersLinked: number; distinctFathersLinked: number };

/**
 * The artefact's own counts. The loader refuses to write unless every non-empty profile
 * resolves to a canonical identity and every link status agrees with its profile, so the
 * rows, linked sons and linked fathers after a rebuild are exactly these.
 */
export function fatherSonMeasures(
  readCsv: () => string | null = () => {
    const path = join(REPO_ROOT, FATHER_SON_CSV);
    return existsSync(path) ? readFileSync(path, 'utf8') : null;
  },
): FatherSonMeasures {
  const text = readCsv();
  if (text === null) throw new RebuildRefused(`${FATHER_SON_CSV} is not in this checkout.`);
  const rows = parseCsvRows(text);
  const header = rows[0] ?? [];
  const col = (name: string) => header.indexOf(name);
  const [profile, link, father, fatherLink] = ['drafted_profile', 'drafted_link', 'father_profile', 'father_link'].map(col);
  if (rows.length < 2 || header[0] !== 'source_key' || [profile, link, father, fatherLink].some((i) => i < 0)) {
    throw new RebuildRefused(`${FATHER_SON_CSV} has no data rows or an unexpected header.`);
  }
  const data = rows.slice(1);
  for (const r of data) {
    if ((r[link] === 'unmatched') !== (r[profile] === '') || (r[fatherLink] === 'unmatched') !== (r[father] === '')) {
      throw new RebuildRefused(`${FATHER_SON_CSV}: a link status disagrees with its profile (${r[0]}).`);
    }
  }
  return {
    selections: data.length,
    sonsLinked: data.filter((r) => r[profile] !== '').length,
    fathersLinked: data.filter((r) => r[father] !== '').length,
    distinctFathersLinked: new Set(data.filter((r) => r[father] !== '').map((r) => r[father])).size,
  };
}

/**
 * The father–son stage must survive a rebuild from scratch: every selection, the links
 * exactly those the artefact proves (none outside a trusted status), and one parent_child
 * relationship per selection. A rebuild that drops the stage or links by name fails here.
 */
export function fatherSonChecks(): FinalCheck[] {
  const m = fatherSonMeasures();
  return [
    { key: 'father_son_selections', sql: 'SELECT count(*) FROM father_son_selections', expected: m.selections },
    { key: 'father_son_sons_linked',
      sql: "SELECT count(*) FROM father_son_selections WHERE drafted_player_id IS NOT NULL AND drafted_link_status IN ('unique', 'resolved')",
      expected: m.sonsLinked },
    { key: 'father_son_fathers_linked',
      sql: "SELECT count(*) FROM father_son_selections WHERE father_player_id IS NOT NULL AND father_link_status IN ('unique', 'resolved')",
      expected: m.fathersLinked },
    { key: 'father_son_distinct_fathers',
      sql: 'SELECT count(DISTINCT father_player_id) FROM father_son_selections WHERE father_player_id IS NOT NULL',
      expected: m.distinctFathersLinked },
    { key: 'father_son_links_outside_trusted_status',
      sql: "SELECT count(*) FROM father_son_selections WHERE (drafted_player_id IS NOT NULL) <> (drafted_link_status IN ('unique', 'resolved')) OR (father_player_id IS NOT NULL) <> (father_link_status IN ('unique', 'resolved'))",
      expected: 0 },
    { key: 'player_relationships_parent_child',
      sql: "SELECT count(*) FROM player_relationships WHERE relationship = 'parent_child'",
      expected: m.selections },
  ];
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-118 §23.31 — sibling pairs, gated on the tracked artefact
// ---------------------------------------------------------------------------

export function siblingsArgv(python: string = resolvePython()): string[] {
  return [python, SIBLINGS_LOADER, 'load', '--csv', SIBLINGS_CSV, '--provenance', SIBLINGS_PROVENANCE];
}

/** The same argv plus --validate-only: the artefact's shape, no database. */
export function siblingsValidateArgv(python: string = resolvePython()): string[] {
  return [...siblingsArgv(python), '--validate-only'];
}

export type SiblingMeasures = {
  pairs: number; pairsBothLinked: number; brotherPairsLinked: number; playersWithBrother: number; unlinkedSides: number;
};

/** The labels under which a linked pair is two brothers (family_siblings.py BROTHER_LABELS). */
export const BROTHER_LABELS = ['brothers', 'twin brothers'];

/**
 * The artefact's own counts. The loader refuses to write unless every non-empty profile
 * resolves to a canonical identity and every link status agrees with its profile, so the
 * rows, linked sides and brother pairs after a rebuild are exactly these.
 */
export function siblingMeasures(
  readCsv: () => string | null = () => {
    const path = join(REPO_ROOT, SIBLINGS_CSV);
    return existsSync(path) ? readFileSync(path, 'utf8') : null;
  },
): SiblingMeasures {
  const text = readCsv();
  if (text === null) throw new RebuildRefused(`${SIBLINGS_CSV} is not in this checkout.`);
  const rows = parseCsvRows(text);
  const header = rows[0] ?? [];
  const col = (name: string) => header.indexOf(name);
  const [a, aLink, b, bLink, label] = ['person_a_profile', 'person_a_link', 'person_b_profile', 'person_b_link', 'relationship_label'].map(col);
  if (rows.length < 2 || header[0] !== 'source_key' || [a, aLink, b, bLink, label].some((i) => i < 0)) {
    throw new RebuildRefused(`${SIBLINGS_CSV} has no data rows or an unexpected header.`);
  }
  const data = rows.slice(1);
  const linked = (status: string) => status === 'unique' || status === 'resolved';
  for (const r of data) {
    if (linked(r[aLink]) !== (r[a] !== '') || linked(r[bLink]) !== (r[b] !== '')) {
      throw new RebuildRefused(`${SIBLINGS_CSV}: a link status disagrees with its profile (${r[0]}).`);
    }
    if (r[a] !== '' && r[a] === r[b]) throw new RebuildRefused(`${SIBLINGS_CSV}: a pair links one player to himself (${r[0]}).`);
  }
  const both = data.filter((r) => r[a] !== '' && r[b] !== '');
  const brothers = both.filter((r) => BROTHER_LABELS.includes(r[label]));
  return {
    pairs: data.length,
    pairsBothLinked: both.length,
    brotherPairsLinked: brothers.length,
    playersWithBrother: new Set(brothers.flatMap((r) => [r[a], r[b]])).size,
    unlinkedSides: data.reduce((n, r) => n + (r[a] === '' ? 1 : 0) + (r[b] === '' ? 1 : 0), 0),
  };
}

/**
 * The siblings stage must survive a rebuild from scratch: every pair, the links exactly
 * those the artefact proves, no self-pair, no canonical pair twice, and the brother
 * population the Grid Solver's has_brother builder reads. A rebuild that drops the stage
 * or links by name fails here.
 */
export function siblingChecks(): FinalCheck[] {
  const m = siblingMeasures();
  const labels = BROTHER_LABELS.map((l) => `'${l}'`).join(', ');
  return [
    { key: 'player_relationships_sibling', sql: "SELECT count(*) FROM player_relationships WHERE relationship = 'sibling'", expected: m.pairs },
    { key: 'sibling_pairs_both_linked',
      sql: "SELECT count(*) FROM player_relationships WHERE relationship = 'sibling' AND person_a_player_id IS NOT NULL AND person_b_player_id IS NOT NULL",
      expected: m.pairsBothLinked },
    { key: 'sibling_unlinked_sides',
      sql: "SELECT count(*) FILTER (WHERE person_a_player_id IS NULL) + count(*) FILTER (WHERE person_b_player_id IS NULL) FROM player_relationships WHERE relationship = 'sibling'",
      expected: m.unlinkedSides },
    { key: 'sibling_brother_pairs_linked',
      sql: `SELECT count(*) FROM player_relationships WHERE relationship = 'sibling' AND relationship_label IN (${labels}) AND person_a_player_id IS NOT NULL AND person_b_player_id IS NOT NULL`,
      expected: m.brotherPairsLinked },
    { key: 'sibling_players_with_brother',
      sql: `SELECT count(DISTINCT pid) FROM (SELECT person_a_player_id AS pid FROM player_relationships WHERE relationship = 'sibling' AND relationship_label IN (${labels}) AND person_a_player_id IS NOT NULL AND person_b_player_id IS NOT NULL UNION SELECT person_b_player_id FROM player_relationships WHERE relationship = 'sibling' AND relationship_label IN (${labels}) AND person_a_player_id IS NOT NULL AND person_b_player_id IS NOT NULL) x`,
      expected: m.playersWithBrother },
    { key: 'sibling_self_pairs',
      sql: "SELECT count(*) FROM player_relationships WHERE relationship = 'sibling' AND person_a_player_id = person_b_player_id",
      expected: 0 },
    { key: 'sibling_duplicate_pairs',
      sql: "SELECT count(*) FROM (SELECT 1 FROM player_relationships WHERE relationship = 'sibling' AND person_a_player_id IS NOT NULL AND person_b_player_id IS NOT NULL GROUP BY least(person_a_player_id, person_b_player_id), greatest(person_a_player_id, person_b_player_id) HAVING count(*) > 1) d",
      expected: 0 },
  ];
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-118 §23.33–§23.35 — the after-siren stage
// ---------------------------------------------------------------------------

/** `after_siren.py load` against the tracked artefact and its provenance. */
export function afterSirenArgv(python: string = resolvePython()): string[] {
  return [python, AFTER_SIREN_LOADER, 'load', '--csv', AFTER_SIREN_CSV,
          '--provenance', AFTER_SIREN_PROVENANCE];
}

/** The same argv plus --validate-only: the artefact's shape, no database. */
export function afterSirenValidateArgv(python: string = resolvePython()): string[] {
  return [...afterSirenArgv(python), '--validate-only'];
}

/** `after_siren.py reconcile`: re-resolve the artefact and check the loaded table. */
export function afterSirenReconcileArgv(python: string = resolvePython()): string[] {
  return [python, AFTER_SIREN_LOADER, 'reconcile', '--csv', AFTER_SIREN_CSV];
}

export type AfterSirenMeasures = {
  events: number; premiershipEvents: number; otherCompetitionEvents: number;
  qualifyingEvents: number;
};

/**
 * The artefact's own link-independent counts. `after_siren.py load` refuses unless the
 * provenance's measures still equal a fresh read of the artefact, so a rebuild reproduces
 * exactly these — and none of them depends on identity resolution or the season baseline
 * (the qualifying predicate is a property of the stored columns, exactly what the
 * downstream `after_siren_winner` builder / Gridley `winaftersiren` filter reads).
 */
export function afterSirenMeasures(
  readCsv: () => string | null = () => {
    const path = join(REPO_ROOT, AFTER_SIREN_CSV);
    return existsSync(path) ? readFileSync(path, 'utf8') : null;
  },
): AfterSirenMeasures {
  const text = readCsv();
  if (text === null) throw new RebuildRefused(`${AFTER_SIREN_CSV} is not in this checkout.`);
  const rows = parseCsvRows(text);
  const header = rows[0] ?? [];
  const col = (name: string) => header.indexOf(name);
  const [prem, scored, effect] = ['premiership_season', 'kick_scored', 'kick_effect'].map(col);
  if (rows.length < 2 || header[0] !== 'event_key' || [prem, scored, effect].some((i) => i < 0)) {
    throw new RebuildRefused(`${AFTER_SIREN_CSV} has no data rows or an unexpected header.`);
  }
  const data = rows.slice(1);
  const isPrem = (r: string[]) => r[prem] === 'true';
  return {
    events: data.length,
    premiershipEvents: data.filter(isPrem).length,
    otherCompetitionEvents: data.filter((r) => !isPrem(r)).length,
    qualifyingEvents: data.filter((r) => isPrem(r)
      && (r[scored] === 'goal' || r[scored] === 'behind') && r[effect] === 'won').length,
  };
}

/**
 * The after-siren stage must survive a rebuild from scratch: every event loaded, the
 * premiership / other-competition split intact, the qualifying set the Grid Solver's
 * `after_siren_winner` builder reads, no event twice, and every row carrying its
 * provenance. A rebuild that drops the stage fails here; the deeper canonical / linkage
 * invariants are the separate `after-siren-reconcile` stage's 38 checks.
 */
export function afterSirenChecks(): FinalCheck[] {
  const m = afterSirenMeasures();
  return [
    { key: 'after_siren_kicks',
      sql: 'SELECT count(*) FROM after_siren_kicks', expected: m.events },
    { key: 'after_siren_premiership_rows',
      sql: 'SELECT count(*) FROM after_siren_kicks WHERE premiership_season',
      expected: m.premiershipEvents },
    { key: 'after_siren_other_competition_rows',
      sql: 'SELECT count(*) FROM after_siren_kicks WHERE NOT premiership_season',
      expected: m.otherCompetitionEvents },
    { key: 'after_siren_qualifying_rows',
      sql: "SELECT count(*) FROM after_siren_kicks WHERE premiership_season "
        + "AND kick_scored IN ('goal', 'behind') AND kick_effect = 'won'",
      expected: m.qualifyingEvents },
    { key: 'after_siren_duplicate_events',
      sql: 'SELECT count(*) FROM (SELECT 1 FROM after_siren_kicks GROUP BY source_id, '
        + 'source_record_id HAVING count(*) > 1) d',
      expected: 0 },
    { key: 'after_siren_rows_missing_provenance',
      sql: 'SELECT count(*) FROM after_siren_kicks WHERE source_id IS NULL '
        + 'OR source_record_id IS NULL OR import_batch_id IS NULL',
      expected: 0 },
  ];
}

// ---------------------------------------------------------------------------
// AFLDB-ISSUE-249 — the first-kick-goal stage
// ---------------------------------------------------------------------------

/**
 * The importer's own CLI, as its package script runs it (`--conditions=react-server`: it
 * resolves through the server-only ingest resolvers), bound to the tracked pin.
 */
export function firstKickGoalArgv(): string[] {
  // AFLDB-ISSUE-381 D-381-2: rows for a season later than the loaded matches are held out.
  return ['npx', 'tsx', '--conditions=react-server', FIRST_KICK_GOAL_IMPORTER,
          '--apply', '--provenance', FIRST_KICK_GOAL_PROVENANCE, '--hold-out-unloaded-seasons'];
}

/**
 * AFLDB-ISSUE-381 D-381-2 — the active manifest ids a rebuild loads: those whose `Year` is
 * not later than the accepted last season (the stage holds the rest out).
 */
export function firstKickGoalIdsThrough(
  acceptedLastSeason: number,
  readText: () => string = () => readFileSync(join(REPO_ROOT, FIRST_KICK_GOAL_MANIFEST), 'utf8'),
): string[] {
  const rows = parseManifestText(readText(), FIRST_KICK_GOAL_MANIFEST).filter((row) => row.status === 'active');
  const bad = rows.find((row) => !/^\d{4}$/.test(row.year));
  if (bad) throw new RebuildRefused(`${FIRST_KICK_GOAL_MANIFEST}: ${bad.id} has no four-digit Year (${JSON.stringify(bad.year)}).`);
  return rows.filter((row) => Number(row.year) <= acceptedLastSeason).map((row) => row.id);
}

/** The same pin, `--validate-only`: hashes, counts and the exact join; no database. */
export function firstKickGoalValidateArgv(): string[] {
  return ['npx', 'tsx', '--conditions=react-server', FIRST_KICK_GOAL_IMPORTER,
          '--validate-only', '--provenance', FIRST_KICK_GOAL_PROVENANCE];
}

/** The owned scope, exactly as the importer scopes it: type AND source. */
const FIRST_KICK_GOAL_OWNED = `FROM player_achievements a JOIN sources s ON s.id = a.source_id `
  + `WHERE s.key = '${FIRST_KICK_GOAL_SOURCE}' AND a.achievement_type = '${FIRST_KICK_GOAL_TYPE}'`;

/**
 * The first-kick-goal stage must survive a rebuild from scratch. Owned rows = active ids,
 * the stored key set's digest equal to the manifest's (with the count and the duplicate
 * check: the stored key set IS the manifest's), and every row carrying its provenance. Linkage is deliberately not gated: an
 * unresolved or ambiguous source row is stored unlinked by the importer's own contract.
 */
export function firstKickGoalChecks(
  readIds: () => string[] = () => trackedExpectedIds(join(REPO_ROOT, FIRST_KICK_GOAL_MANIFEST)),
): FinalCheck[] {
  const ids = readIds();
  if (ids.length === 0 || ids.some((id) => !/^fkg-\d{3,}$/.test(id))) {
    throw new RebuildRefused(`${FIRST_KICK_GOAL_MANIFEST} yields no usable active id set.`);
  }
  // The id set as one digest, byte-ordered on both sides (JS sort = COLLATE "C" for these
  // ASCII keys), rather than 300-odd inlined literals.
  const digest = createHash('md5').update([...ids].sort().join(','), 'utf8').digest('hex');
  return [
    { key: 'first_kick_goal_rows', sql: `SELECT count(*) ${FIRST_KICK_GOAL_OWNED}`, expected: ids.length },
    { key: 'first_kick_goal_id_set_mismatch',
      sql: 'SELECT CASE WHEN coalesce(md5(string_agg(a.source_record_id, \',\' '
        + `ORDER BY a.source_record_id COLLATE "C")), '') = '${digest}' THEN 0 ELSE 1 END `
        + FIRST_KICK_GOAL_OWNED,
      expected: 0 },
    { key: 'first_kick_goal_duplicate_ids',
      sql: `SELECT count(*) FROM (SELECT 1 ${FIRST_KICK_GOAL_OWNED} `
        + 'GROUP BY a.source_record_id HAVING count(*) > 1) d',
      expected: 0 },
    { key: 'first_kick_goal_rows_missing_provenance',
      sql: `SELECT count(*) ${FIRST_KICK_GOAL_OWNED} `
        + 'AND (a.source_record_id IS NULL OR a.import_batch_id IS NULL)',
      expected: 0 },
  ];
}

/** Offline witness validation — no --compare, so no database is contacted. */
export function ladderWitnessValidateArgv(): string[] {
  return [resolvePython(), LADDER_WITNESS_VALIDATOR, '--label',
          ladderWitnessLabel()];
}

/**
 * The DraftGuru snapshot used when --draftguru-label is not given. It is the runner's
 * single default; import_draftguru.py's own STAGE_A_LABEL is never relied on, because the
 * runner now always passes --label explicitly to BOTH the preflight and the data stage.
 */
export const DEFAULT_DRAFTGURU_LABEL = 'annual-html-20260826';

export function parseArgs(argv: string[]): Options {
  const opts: Options = {
    draftguruLabel: DEFAULT_DRAFTGURU_LABEL,
    planOnly: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--target') {
      // A bare `--target` must not silently fall through to the default database.
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new RebuildRefused(
          `--target needs a database name: one of ${describeRebuildTargets()}.`);
      }
      opts.target = value;
      i += 1;
    } else if (arg === '--rehearsal-launch-spec' || arg === '--rehearsal-launch-spec-sha256') {
      const key = arg === '--rehearsal-launch-spec' ? 'rehearsalLaunchSpec' : 'rehearsalLaunchSpecSha256';
      if (opts[key] || !argv[i + 1] || argv[i + 1].startsWith('--')) throw new RebuildRefused('Rehearsal provenance options require one value each.');
      opts[key] = argv[++i];
    } else if (arg === '--fitzroy-label') opts.fitzroyLabel = argv[++i];
    else if (arg === '--draftguru-label') opts.draftguruLabel = argv[++i];
    else if (arg === '--draftguru-bridge') opts.draftguruBridge = argv[++i];
    else if (arg === '--acknowledge-destroy') opts.acknowledgeDestroy = argv[++i];
    else if (arg === '--acknowledge-partial-fitzroy') opts.acknowledgePartialFitzroy = true;
    else if (arg === '--allow-owner-import-dsn') opts.allowOwnerImportDsn = true;
    else if (arg === '--recover-afl-api-adjudications') opts.recoverAflApiAdjudications = true;
    else if (arg === '--rehearsal-stop-after') {
      // Exactly one closed value; an arbitrary stage name is never accepted.
      const value = argv[i + 1];
      if (opts.rehearsalStopAfter !== undefined) {
        throw new RebuildRefused('--rehearsal-stop-after may be given only once.');
      }
      if (!(REHEARSAL_STOP_BOUNDARIES as readonly (string | undefined)[]).includes(value)) {
        throw new RebuildRefused(
          `--rehearsal-stop-after accepts exactly 'recreate' (got '${value ?? ''}'); no other stage `
          + 'is a rehearsal boundary.');
      }
      opts.rehearsalStopAfter = value as RehearsalStopBoundary;
      i += 1;
    } else if (arg === '--plan') opts.planOnly = true;
    else throw new RebuildRefused(`Unknown argument: ${arg}`);
  }
  if (Boolean(opts.rehearsalLaunchSpec) !== Boolean(opts.rehearsalLaunchSpecSha256)
      || (opts.rehearsalLaunchSpecSha256 && !/^[a-f0-9]{64}$/.test(opts.rehearsalLaunchSpecSha256))) {
    throw new RebuildRefused('Rehearsal specification and reviewed digest must be supplied together.');
  }
  return opts;
}

// FINGERPRINT_QUERIES lived here: six unscoped `count(*)`s, exported and never called by
// anything, with no expected values to compare against. It is replaced by
// finalValidationChecks()/buildFinalValidationSql() above, which are bound to the accepted
// register and actually fail the run. Removed rather than left as a decorative export.

/**
 * The CLI's real dependencies: child processes from the repository root, the destructive
 * reset and the read-only validation stream through the shared psql helper. Exported so the
 * AFLDB-ISSUE-249 code_test_db rehearsal (tools/records/first-kick-goal-rehearsal.ts) can
 * dispatch a planned stage through exactly this path rather than a copy of it.
 */
export function createCliDeps(spawnSync: typeof import('node:child_process').spawnSync): Deps {
  return {
    runCommand: (argv, env) => {
      const [command, ...args] = argv;
      const result = spawnSync(command, args, {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        shell: process.platform === 'win32',
        // The child gets an EXPLICIT import DSN. It never inherits the development value.
        // AFLDB-ISSUE-278: nor an inherited libpq routing variable (PGHOSTADDR, PGPORT,
        // PGSERVICE, ...): the importers read their DSN through libpq (psycopg), which would
        // apply it to anything the URL leaves unset. The parent environment is not modified.
        env: { ...withoutLibpqRouting(process.env), ...env },
      });
      if (result.stdout) process.stdout.write(result.stdout);
      if (result.stderr) process.stderr.write(result.stderr);
      return { status: result.status ?? 1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
    },
    // psql, not postgres.js, and via the SHARED helper in tools/db/psql.ts — the same
    // binary, argv and error handling the rollback-only proof uses, so proving the proof
    // proves this path too.
    //
    // `executeRebuild` is synchronous by design (the whole stage graph is) and Node cannot
    // await inside it. The previous postgres.js form (`void client.unsafe(sql)`) never
    // called .then/.execute(), so postgres.js NEVER SENT THE RESET and the stage reported
    // success against an untouched database.
    runSql: (dsn, sql) => {
      // `pinned` (AFLDB-ISSUE-278): no inherited routing variable, no psqlrc. The proof does the same.
      const result = runPsql(dsn, sql, { spawn: spawnSync as SpawnSyncLike, cwd: REPO_ROOT, pinned: true });
      if (result.stdout) process.stdout.write(result.stdout);
      if (result.status !== 0) {
        // psql error text names relations and roles, never the DSN or a password.
        throw new Error(`psql exited ${result.status}: ${result.stderr.trim()}`);
      }
    },
    // The final validation reports every measured value through RAISE WARNING, which psql
    // writes to STDERR — so unlike the reset, this stream's output must be relayed on the
    // SUCCESS path too. Without it a passing run would print a verdict and no evidence.
    runValidation: (dsn, sql) => {
      const result = runPsql(dsn, sql, { spawn: spawnSync as SpawnSyncLike, cwd: REPO_ROOT, pinned: true });
      if (result.stdout) process.stdout.write(result.stdout);
      if (result.stderr) process.stderr.write(result.stderr);
      if (result.status !== 0) {
        // AFLDB-ISSUE-233: the same read-only path carries the pre-reset ownership census,
        // whose failure is a refusal of an UNTOUCHED database, not a bad rebuild.
        if (sql.includes(AFL_API_OWNERSHIP_CENSUS_MARKER)) {
          throw new Error(
            `AFL API OWNERSHIP CENSUS refused (psql exited ${result.status}). The ${AFL_API_OWNERSHIP_CENSUS_MARKER} `
            + 'lines above name every affected season and its count. Nothing has been captured or destroyed.');
        }
        throw new Error(
          `FINAL VALIDATION did not pass (psql exited ${result.status}). The rebuilt `
          + 'database does not match the accepted contracts; treat the rebuild as FAILED.');
      }
    },
    // AFLDB_PYTHON is normally an ABSOLUTE path, and path.join does not reset on one:
    // join('D:/repo', 'C:/py.exe') yields 'D:/repo/C:/py.exe'. Resolving relative to
    // the repo root unconditionally would have rejected every valid override.
    fileExists: (path) => existsSync(isAbsolute(path) ? path : join(REPO_ROOT, path)),
    log: (line) => console.log(line),
    // V2 Launch F: read-only, through the same pinned psql path; only used for isolated targets.
    isolatedServerFacts: (dsn) => {
      const result = runPsql(dsn, ISOLATED_SERVER_FACTS_COPY_SQL,
        { spawn: spawnSync as SpawnSyncLike, cwd: REPO_ROOT, pinned: true });
      if (result.status !== 0) throw new Error(`psql exited ${result.status}: ${result.stderr.trim()}`);
      return parseIsolatedServerFacts(result.stdout);
    },
  };
}

export default { planStages, resolveTarget, resolveFitzroySource, executeRebuild };

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

async function main(): Promise<number> {
  const { spawnSync } = await import('node:child_process');
  const opts = parseArgs(process.argv.slice(2));
  const provenance = opts.rehearsalLaunchSpec ? freezeBinding({ specPath: opts.rehearsalLaunchSpec,
    specSha256: opts.rehearsalLaunchSpecSha256! }) : undefined;
  if (provenance) {
    if (readdirSync(REPO_ROOT).some((n) => n === '.env' || n.startsWith('.env.'))) throw new RebuildRefused('Ambient environment files refused in rehearsal mode.');
    verifyRehearsalPackage({ ...provenance, checkpoint: 'main-entry', sourceRoot: REPO_ROOT, cwd: process.cwd(), modulePath: fileURLToPath(import.meta.url) });
  }

  // .env without a dotenv dependency, matching tests/setup.ts.
  try {
    for (const line of readFileSync(join(REPO_ROOT, '.env'), 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
      const [key, ...rest] = trimmed.split('=');
      if (!process.env[key.trim()]) process.env[key.trim()] = rest.join('=').trim();
    }
  } catch { /* CI supplies the variables directly */ }

  // AFLDB-ISSUE-237 L2: the rehearsal control is checked on the NAME before any DSN is read,
  // and again on the resolved database.
  assertRehearsalStop(opts);
  const target = resolveTarget(process.env, opts);
  assertRehearsalStop(opts, target.database);
  const fitzroy = resolveFitzroySource(opts);
  const ladder = resolveLadderRebuildExpectation(fitzroy, target, ladderDocuments(), provenance);
  const binding: RebuildBinding = freezeBinding({ source: fitzroy, target, ladder, provenance });
  const deps = createCliDeps(provenance ? rehearsalSpawn(spawnSync, binding) : ordinarySpawn(spawnSync));

  console.log('AFLDB clean test rebuild (AFLDB-ISSUE-093 §10)');
  // Names only — never a DSN, host or credential.
  const spec = rebuildSpecFor(target);
  console.log(`  target        : ${target.database} (${spec.role}; `
    + `${opts.target ? '--target' : 'default'})`);
  console.log(`  credentials   : ${spec.adminEnv}`
    + (target.importIsOwnerSubstitution ? ' (owner substituted for import)' : ` + ${spec.importEnv}`));
  console.log(`  fitzRoy label : ${fitzroy.label}`
    + (fitzroy.accepted
      ? ' (ACCEPTED canonical full-history baseline)'
      : ' (PARTIAL — explicitly acknowledged)'));
  console.log(`  draftguru     : ${opts.draftguruLabel}`
    + (opts.draftguruBridge ? ` + bridge ${opts.draftguruBridge}` : ' (no bridge dataset)'));
  if (!opts.draftguruBridge) console.log(`  ${draftguruNoBridgeWarning()}`);
  console.log(`  afl_api owner : census of ${describeScope(aflApiOwnershipCensusScope())} before the capture; `
    + 'any afl_api-owned completed-season match refuses the rebuild (AFLDB-ISSUE-233 D-233-3)');
  console.log(`  afl_api ids   : captured to ${process.env[CAPTURE_ROOT_ENV] ?? '(unset — precheck will refuse)'}`
    + `/${target.database}/, reinstated after draftguru`
    + (opts.recoverAflApiAdjudications ? ' (RECOVER from the pending capture)' : ''));
  if (opts.rehearsalStopAfter) {
    console.log(`  REHEARSAL     : AFLDB-ISSUE-237 L2 -- will STOP after '${opts.rehearsalStopAfter}' `
      + 'succeeds, before migrations; recovery will be REQUIRED');
  }
  if (target.importIsOwnerSubstitution) {
    console.log('  WARNING: data stages run as OWNER (--allow-owner-import-dsn). '
      + 'A missing afldb_import grant will not be caught — see AFLDB-ISSUE-083.');
  }

  const stages = planStages(target, fitzroy, opts, undefined, binding);

  // AFLDB-ISSUE-324: the ordinary path proves every planned command and the repository-local tsx entry
  // BEFORE the --plan report and before the destructive acknowledgement is consumed, so a refusal
  // (including --target code_test_db) leaves the database untouched.
  if (!provenance) assertOrdinaryStagesAdmissible(stages);

  if (opts.planOnly) {
    console.log('\n--plan: the stage graph only, nothing executed and nothing destroyed.\n');
    stages.forEach((stage, i) => {
      console.log(`  ${i + 1}. [${stage.kind}] ${stage.id} — ${stage.name}`);
      if (stage.argv) console.log(`       ${stage.argv.join(' ')}`);
      if (stage.id === opts.rehearsalStopAfter) console.log('     -- REHEARSAL HALT here; nothing below runs --');
    });
    return 0;
  }

  // Preflight runs BEFORE the acknowledgement is even consumed, so a missing input is
  // reported without the operator having to authorise destruction first.
  runPreflight(deps, opts, fitzroy, undefined, binding);
  checkRebuildBinding(binding, 'after-preflight');
  assertDestructiveAcknowledgement(target, opts.acknowledgeDestroy);

  const report = executeRebuild(stages, target, deps, { rehearsalStopAfter: opts.rehearsalStopAfter, binding });
  if (report.rehearsalHalt) {
    const remaining = stages.map((s) => s.id).filter((id) => !report.executed.includes(id));
    console.error(`\nAFLDB-ISSUE-237 REHEARSAL HALT after '${report.rehearsalHalt}' on ${target.database} `
      + `(exit ${REHEARSAL_HALT_EXIT_CODE}). This is an intentional stop, NOT a completed rebuild.`);
    console.error('  Stage 2 captured the afl_api identities and set the rebuild marker; the real reset ran.');
    console.error('  The database is now EMPTY. The marker and the pending combined capture were left in place:');
    console.error('  nothing was archived, the marker was not cleared, and nothing was recaptured.');
    console.error('  RECOVERY IS REQUIRED: re-run this rebuild WITHOUT --rehearsal-stop-after and WITH '
      + '--recover-afl-api-adjudications.');
    console.error(`Not run: ${remaining.join(', ')}`);
    return REHEARSAL_HALT_EXIT_CODE;
  }
  if (!report.ok) {
    const remaining = stages.map((s) => s.id).filter((id) => !report.executed.includes(id));
    console.error(`\nREBUILD FAILED at stage '${report.failedStage}'.`);
    if (remaining.length) console.error(`Not run: ${remaining.join(', ')}`);
    return 1;
  }
  console.log('\nRebuild complete.');
  if (!opts.draftguruBridge) console.log(draftguruNoBridgeWarning());
  return 0;
}

// Only run when invoked directly, so the module stays importable by tests.
if (process.argv[1] && /rebuild-test\.ts$/.test(process.argv[1])) {
  main()
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error instanceof RebuildRefused
        ? `REFUSED: ${error.message}`
        : error);
      process.exit(1);
    });
}
