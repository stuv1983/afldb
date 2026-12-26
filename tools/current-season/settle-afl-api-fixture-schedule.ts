#!/usr/bin/env node
/**
 * AFLDB-ISSUE-229 / V2-GAP-008 — settles the PRE-MATCH fixture schedule of one retained AFL API
 * season feed into `fixtures`.
 *
 *   immutable snapshot -> validation -> staging -> identity resolution -> reconciliation
 *     -> transactional promotion
 *
 * Snapshot and validation (here, offline, before any connection): the `--fixtures-only`
 * acquisition's manifest re-hashes every file it names (`settle-afl-api-fixtures.ts` verifyManifest); the
 * season feed `00-season-matches.json` must be among them; the season must be declared in
 * `afl-api-identities.json` and must not be sealed (V2-GAP-006). Staging is
 * `stageAflApiFixtureFeed` (pure, `@afldb/acquisition`); resolution, reconciliation and promotion
 * are `settleAflApiFixtureStage`, one transaction under the per-season fixture lock.
 *
 * Distinct from `settle-afl-api-fixtures.ts`, which records CONCLUDED identity evidence into the
 * `match` observation spine. This tool writes `fixtures` only and never that spine (D-229-8a).
 *
 * Usage:
 *   npx tsx tools/current-season/settle-afl-api-fixture-schedule.ts \
 *     --label <fixtures-only-snapshot> (--validate-only | --dry-run | --apply) \
 *     [--acknowledge-unobserved-status POSTPONED,CANCELLED,ABANDONED] \
 *     [--acknowledge-mass-disappearance <number>:<feed>] [--acknowledge-mass-club-change <number>:<feed>] \
 *     [--accept-reversed-sides <provider match id>:<feed>]
 *
 * Exit status (AFLDB-ISSUE-433): 0 settled; 1 refused or failed, nothing written; 3 settled, but at least one fixture
 * was HELD back, or was written beside a stored fixture it clashes with, and a person must look (`REVIEW` lines, and the
 * season's fixture diagnostics in Admin). A held row returns 3 on every run until it is resolved; its line says whether
 * the hold is new since the last recorded settle. `--dry-run` returns
 * the same status and prints the same lines as `--apply`. `--validate-only` returns 1 when the snapshot alone would refuse
 * the season (a snapshot dated in the future included), and 3 when a settle would hold back a game for its own record;
 * stored fixtures can add more.
 *
 * NOT `settle-afl-api-fixtures.ts`: that tool records match-identity evidence for the Brownlow vote settle, and it never
 * reads or writes `fixtures`.
 *
 * `--acknowledge-unobserved-status` is a per-run operator statement that the named provider
 * strings, never observed before, mean what the lifecycle maps them to. Without it each such game is
 * held back (D-229-3: nothing maps automatically to cancelled). So is a game with any other unknown
 * status, with a provider venue that AFLDB does not map or that is still "To Be Confirmed" on a confirmed game, or with a
 * missing or unusable venue, time zone, start or score; the rest of the season settles (AFLDB-ISSUE-433). Too many such
 * games refuse the season (`mass_unknown_values`).
 *
 * The two `--acknowledge-mass-` flags let one run past the refusal of that name (AFLDB-ISSUE-433). The refusal prints the
 * exact value: the number it found, and the first 12 digits of the manifest sha256. Any other number or feed refuses.
 *
 * `--accept-reversed-sides` lets one run rewrite ONE stored fixture whose home and away clubs the provider has reversed
 * (AFLDB-ISSUE-437). The `REVIEW HELD` line of that fixture prints the exact value. Anything that is not exactly that
 * reversal in exactly that feed refuses the run. Use it once per run; a second game needs a second run.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import postgres from 'postgres';

import {
  parseAcknowledgedUnobservedStatuses,
  parseSourceFamilyRegistry,
  stageAflApiFixtureFeed,
  type AflApiFixtureStage,
} from '@afldb/acquisition';
import { postgresExecutor } from '@afldb/db';

import { parseAflApiIdentities } from '../../src/lib/acquisition/afl-api-bundle';
import {
  ACCEPT_REVERSED_SIDES_FLAG,
  FEED_PREFIX_LENGTH,
  describeIsolated,
  feedRefusals,
  isolatedRecords,
  needsAttention,
  printable,
  reportedStatusCounts,
  settleAflApiFixtureStage,
  type AflApiFixtureAcknowledgement,
  type AflApiFixtureAcknowledgements,
  type AflApiFixtureFeedEvidence,
  type AflApiFixtureSettleOutcome,
} from '../../src/lib/acquisition/afl-api-fixture-writer';
import {
  describeAflApiIngestionReadFailure,
  type AflApiIngestionControls,
} from '../../src/lib/acquisition/afl-api-ingestion-control';
import {
  proveAflApiIngestionPreflight,
  type AflApiIngestionPreflight,
} from '../../src/lib/acquisition/afl-api-ingestion-safety';
import {
  AFL_API_SEASON_FEED_FILE,
  assessAflApiSeasonEnumeration,
  describeAflApiSeasonEnumeration,
} from '../../src/lib/acquisition/afl-api-season-enumeration';
import { aflApiSnapshotManifestSha256 } from '../../src/lib/acquisition/afl-api-snapshot';
import { SETTING_KEYS } from '../../src/lib/site-settings';
import { loadEnv } from './load-env';
// The --fixtures-only manifest check (acquisition kind, every file re-hashed), shared, not copied.
import { verifyManifest as verifyFixtureSnapshotManifest } from './settle-afl-api-fixtures';
import { refuseSealedSeasonForSettle } from './settle-season-seal';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PROJECT_ROOT = join(__dirname, '..', '..');
const TOOL = 'settle-afl-api-fixture-schedule.ts';

export type FixtureScheduleCliArgs = {
  label: string;
  mode: 'validate-only' | 'dry-run' | 'apply';
  acknowledged: ReadonlySet<string>;
  acknowledge: AflApiFixtureAcknowledgements;
};

const VALUE_FLAGS = new Set([
  '--label', '--acknowledge-unobserved-status', '--acknowledge-mass-disappearance', '--acknowledge-mass-club-change',
  ACCEPT_REVERSED_SIDES_FLAG,
]);
const KNOWN_FLAGS = new Set([...VALUE_FLAGS, '--apply', '--dry-run', '--validate-only']);

function parseMassAcknowledgement(flag: string, value: string | undefined): AflApiFixtureAcknowledgement | undefined {
  if (value === undefined) return undefined;
  const match = new RegExp(`^([1-9][0-9]*):([0-9a-f]{${FEED_PREFIX_LENGTH}})$`).exec(value);
  if (match === null) throw new Error(`${flag} needs <number>:<first ${FEED_PREFIX_LENGTH} hex digits of the manifest sha256>, exactly as the refusal printed it.`);
  return { count: Number(match[1]), feed: match[2] };
}

function parseAcceptedReversal(argv: readonly string[], value: string | undefined): AflApiFixtureAcknowledgements['reversedSides'] {
  if (value === undefined) return undefined;
  if (argv.filter((arg) => arg === ACCEPT_REVERSED_SIDES_FLAG).length > 1) {
    throw new Error(`${ACCEPT_REVERSED_SIDES_FLAG} accepts one game per run; it was given more than once.`);
  }
  const match = new RegExp(`^(CD_M\\d+):([0-9a-f]{${FEED_PREFIX_LENGTH}})$`).exec(value);
  if (match === null) {
    throw new Error(`${ACCEPT_REVERSED_SIDES_FLAG} needs <one provider match id>:<first ${FEED_PREFIX_LENGTH} hex digits of the manifest sha256>, exactly as the REVIEW HELD line printed it.`);
  }
  return { providerId: match[1], feed: match[2] };
}

export function parseFixtureScheduleArgs(argv: readonly string[]): FixtureScheduleCliArgs {
  for (let i = 0; i < argv.length; i += 1) {
    if (!KNOWN_FLAGS.has(argv[i])) throw new Error(`Unknown argument '${argv[i]}'.`);
    if (VALUE_FLAGS.has(argv[i])) {
      if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Error(`${argv[i]} needs a value.`);
      i += 1;
    }
  }
  const valueOf = (flag: string) => { const at = argv.indexOf(flag); return at >= 0 ? argv[at + 1] : undefined; };
  const label = valueOf('--label');
  if (!label) throw new Error('--label <snapshot> is required.');
  if (label.includes('/') || label.includes('\\') || label.includes('..')) throw new Error('--label must be a snapshot directory name.');
  const modes = (['--validate-only', '--dry-run', '--apply'] as const).filter((flag) => argv.includes(flag));
  if (modes.length !== 1) throw new Error('Exactly one of --validate-only, --dry-run or --apply is required.');
  const ack = valueOf('--acknowledge-unobserved-status');
  const massDisappearance = parseMassAcknowledgement('--acknowledge-mass-disappearance', valueOf('--acknowledge-mass-disappearance'));
  const massClubChange = parseMassAcknowledgement('--acknowledge-mass-club-change', valueOf('--acknowledge-mass-club-change'));
  const reversedSides = parseAcceptedReversal(argv, valueOf(ACCEPT_REVERSED_SIDES_FLAG));
  if (reversedSides && modes[0] === '--validate-only') throw new Error(`${ACCEPT_REVERSED_SIDES_FLAG} needs --dry-run or --apply; --validate-only reads no stored fixture.`);
  return {
    label,
    mode: modes[0].slice(2) as FixtureScheduleCliArgs['mode'],
    acknowledged: parseAcknowledgedUnobservedStatuses(ack === undefined ? [] : ack.split(',').map((s) => s.trim())),
    acknowledge: { ...(massDisappearance && { massDisappearance }), ...(massClubChange && { massClubChange }), ...(reversedSides && { reversedSides }) },
  };
}

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

/** Offline: snapshot -> validation -> stage. Opens no connection. */
export function stageFixtureSnapshot(projectRoot: string, args: FixtureScheduleCliArgs): {
  stage: AflApiFixtureStage; manifestSha256: string; feed: AflApiFixtureFeedEvidence; feedLine: string;
} {
  const snapshotDir = join(projectRoot, 'data', 'sources', 'afl_api', 'fixtures', args.label);
  const { manifest, files } = verifyFixtureSnapshotManifest(snapshotDir);
  const season = manifest.season;
  if (typeof season !== 'number' || !Number.isInteger(season)) throw new Error('manifest.json carries no integer season.');
  if (!files.some((entry) => entry.file === AFL_API_SEASON_FEED_FILE)) {
    throw new Error(`The manifest does not list ${AFL_API_SEASON_FEED_FILE}; there is no hash-bound season feed to settle.`);
  }
  const feedText = readFileSync(join(snapshotDir, AFL_API_SEASON_FEED_FILE), 'utf8');
  const feed = JSON.parse(feedText) as { matches?: unknown };
  if (!Array.isArray(feed.matches)) throw new Error(`${AFL_API_SEASON_FEED_FILE} has no matches array.`);
  const ctx = {
    registry: parseSourceFamilyRegistry(readJson(join(projectRoot, 'data', 'reference', 'source-families.json'))),
    identities: parseAflApiIdentities(readJson(join(projectRoot, 'data', 'reference', 'afl-api-identities.json'))),
  };
  const stage = stageAflApiFixtureFeed(feed.matches, ctx, { season, acknowledgedUnobservedStatuses: args.acknowledged });
  // The stage already reports a record without an id or a status; the enumeration parser throws on one, so ask it only
  // about a feed whose records can be read.
  const readable = !stage.refused.some((r) => r.providerId === null || r.providerStatus === null);
  const listing = readable
    ? assessAflApiSeasonEnumeration(feedText, { season, compSeasonProviderId: stage.compSeasonProviderId }) : null;
  const acquiredAt = (manifest as { acquired_at?: unknown }).acquired_at;
  return {
    stage,
    manifestSha256: aflApiSnapshotManifestSha256(snapshotDir),
    feed: { acquiredAt: typeof acquiredAt === 'string' ? acquiredAt : null, gaps: listing?.gaps
      ?? [{ reason: 'unreadable_records', detail: 'A record has no id or no status, so the feed cannot be proved complete.' }] },
    feedLine: listing === null ? 'Season feed completeness: not assessed (unreadable records).' : describeAflApiSeasonEnumeration(listing),
  };
}

export function describeStage(stage: AflApiFixtureStage): string[] {
  const isolated = isolatedRecords(stage).length;
  const lines = [
    `Season ${stage.season} (${stage.compSeasonProviderId}): ${stage.scheduled.length} scheduled, `
      + `${stage.transitions.length} transition(s), ${stage.completed.length} completed, ${stage.deferred.length} deferred, `
      + `${stage.refused.length - isolated} refused, ${isolated} to hold back for their own record.`,
    `Observed statuses: ${Object.entries(reportedStatusCounts(stage.statusCounts)).sort().map(([s, n]) => `${s}=${n}`).join(', ') || '(none)'}`,
    `Scheduled by confirmation: ${stage.scheduled.filter((p) => p.confirmation === 'confirmed').length} confirmed, `
      + `${stage.scheduled.filter((p) => p.confirmation === 'unconfirmed').length} unconfirmed `
      + `(${stage.scheduled.filter((p) => p.homeClubHist === null || p.awayClubHist === null).length} with a provider-label participant, `
      + `${stage.scheduled.filter((p) => p.venueIsPlaceholder).length} with a placeholder venue).`,
  ];
  for (const r of stage.refused) {
    if (r.isolated !== undefined) {
      for (const { code, detail } of describeIsolated(r.isolated)) lines.push(`  HOLD ${r.isolated.providerId} ${code}: ${detail}`);
      continue;
    }
    for (const x of r.refusals) lines.push(`  REFUSED ${r.providerId ?? '(no id)'} [${r.providerStatus ?? '?'}] ${x.code}: ${x.detail}`);
  }
  // Provider text is printed as sent, but never as a line of its own.
  return lines.map(printable);
}

export function describeOutcome(outcome: AflApiFixtureSettleOutcome): string[] {
  const lines = [`Outcome: ${outcome.status}${outcome.batchId ? ` (import batch ${outcome.batchId})` : ''}`];
  for (const r of outcome.refusals) lines.push(`  REFUSED ${r.providerId ?? '(no id)'} ${r.code}: ${r.detail}`);
  const tally = new Map<string, number>();
  for (const a of outcome.actions) tally.set(a.kind, (tally.get(a.kind) ?? 0) + 1);
  if (tally.size > 0) lines.push(`Actions: ${[...tally].sort().map(([k, n]) => `${k}=${n}`).join(', ')}`);
  for (const a of outcome.actions) {
    if (a.kind === 'unchanged' || a.kind === 'completed_retained') continue;
    const changed = Object.entries(a.changes).map(([c, [b, x]]) => `${c}: ${String(b)} -> ${String(x)}`).join('; ');
    lines.push(`  ${a.kind.toUpperCase()} ${a.providerId}${changed ? ` (${changed})` : ''}`);
  }
  const swap = outcome.acceptedReversal;
  if (swap) {
    lines.push(swap.result === 'updated' ? `ACCEPTED REVERSED SIDES ${swap.providerId}: ${swap.before} -> ${swap.after}`
      : `REVERSED SIDES NOT APPLIED ${swap.providerId}: another rule holds this fixture (see REVIEW HELD). It stays ${swap.before}`);
  }
  if (outcome.unmentionedOwnedRows.length > 0) {
    lines.push(`Not in this feed, left untouched (no absence sweep, D-229-8): ${outcome.unmentionedOwnedRows.join(', ')}`);
  }
  for (const row of outcome.possiblyReidentified) {
    lines.push(`POSSIBLY RE-IDENTIFIED (AFLDB-ISSUE-429; nothing changed): ${row.providerId} is gone from this feed, which holds `
      + `the same home and away clubs as ${row.nowHeldAs.join(', ')}. See the season's fixture diagnostics in Admin.`);
  }
  for (const row of outcome.held) {
    for (const x of row.reasons) {
      lines.push(`REVIEW HELD ${row.providerId} ${x.code}: ${row.fixture}. ${x.detail} `
        + `${row.stored ? 'Its stored fixture is unchanged.' : 'It is not stored.'} ${row.isNew ? 'New in this run.' : 'Held before.'}`);
    }
  }
  for (const c of outcome.clashes) {
    lines.push(`REVIEW CLASH ${c.providerId} and ${c.other}: ${c.fixture}. `
      + `${c.kind === 'same_pair' ? 'Two scheduled fixtures hold this pair in the round' : 'A club has two scheduled fixtures in the round'}; `
      + `both are kept. This feed ${c.otherListed ? 'lists' : 'does not list'} ${c.other}.${c.isNew ? ' New in this run.' : ''}`);
  }
  return lines.map(printable);
}

/** The exit status for a settle that was not refused. */
export const EXIT_NEEDS_REVIEW = 3;

export type FixtureScheduleCliDeps = {
  projectRoot?: string;
  sql?: postgres.Sql;
  log?: (line: string) => void;
  /** Test-only escape hatch: injected controls skip the live control/writer identity preflight. */
  ingestionControls?: AflApiIngestionControls;
  /** Test-only stand-in for `proveAflApiIngestionPreflight` (AFLDB-ISSUE-343); production always uses the real proof. */
  ingestionPreflight?: (writerSql: postgres.Sql) => Promise<AflApiIngestionPreflight>;
  mintFixtureKey?: () => string;
};

function refuseUnlessCurrentSeasonEnabled(controls: AflApiIngestionControls): void {
  if (controls.currentSeasonEnabled) return;
  const readFailure = describeAflApiIngestionReadFailure(controls);
  if (readFailure) throw new Error(`AFL API current-season ingestion refused: ${readFailure}`);
  throw new Error(
    `AFL API current-season ingestion is disabled (site_settings '${SETTING_KEYS.aflApiCurrentSeasonEnabled}').`,
  );
}

export async function runFixtureScheduleCli(
  argv: readonly string[], deps: FixtureScheduleCliDeps = {},
): Promise<{ stage: AflApiFixtureStage; outcome: AflApiFixtureSettleOutcome | null; needsReview: boolean }> {
  const projectRoot = deps.projectRoot ?? DEFAULT_PROJECT_ROOT;
  const log = deps.log ?? ((line: string) => console.log(line));
  const args = parseFixtureScheduleArgs(argv);
  const { stage, manifestSha256, feed, feedLine } = stageFixtureSnapshot(projectRoot, args);
  for (const line of describeStage(stage)) log(line);
  log(feedLine);
  for (const gap of feed.gaps) log(`  SEASON FEED ${gap.reason}: ${gap.detail}`);
  if (args.mode === 'validate-only') {
    const refusals = feedRefusals(stage, feed);
    // The records outside the contract are listed above.
    for (const r of refusals) if (r.code !== 'stage_refused') log(printable(`  REFUSED ${r.code}: ${r.detail}`));
    if (refusals.length > 0) throw new Error('--validate-only: a settle of this snapshot would be refused. No connection opened.');
    const toHold = isolatedRecords(stage).length;
    log(toHold === 0 ? '--validate-only: manifest, season feed and fixture contract verified. No connection opened.'
      : `--validate-only: NEEDS REVIEW: a settle would hold back ${toHold} fixture(s) for their own record. No connection opened. Exit status ${EXIT_NEEDS_REVIEW}.`);
    return { stage, outcome: null, needsReview: toHold > 0 };
  }

  refuseSealedSeasonForSettle(projectRoot, stage.season);
  // Injected (test-only) controls are decided before any client exists, exactly as before.
  if (deps.ingestionControls) refuseUnlessCurrentSeasonEnabled(deps.ingestionControls);

  const ownsClient = deps.sql === undefined;
  let sql = deps.sql;
  if (sql === undefined) {
    const dsn = process.env.AFLDB_IMPORT_DATABASE_URL;
    if (!dsn) throw new Error('AFLDB_IMPORT_DATABASE_URL is not set.');
    sql = postgres(dsn, { max: 1, onnotice: () => {}, transform: { undefined: null } });
  }
  try {
    // AFLDB-ISSUE-343 (as ISSUE-244 F016 for settle-afl-api.ts): the switches are read on the
    // DATABASE_URL control connection, so prove that connection names the same live database as
    // this writer before the first write-capable statement. Fail closed; the finally closes an
    // owned writer client on refusal.
    if (!deps.ingestionControls) {
      const preflight = deps.ingestionPreflight
        ? await deps.ingestionPreflight(sql)
        : await proveAflApiIngestionPreflight(sql);
      refuseUnlessCurrentSeasonEnabled(preflight.controls);
      log(`AFL API ingestion preflight: control database = ${preflight.control.database}, `
        + `writer database = ${preflight.writer.database}.`);
    }
    const outcome = await settleAflApiFixtureStage(postgresExecutor(sql), {
      stage, mode: args.mode, provenance: { tool: TOOL, snapshotLabel: args.label, manifestSha256 },
      feed, acknowledge: args.acknowledge, mintFixtureKey: deps.mintFixtureKey,
    });
    for (const line of describeOutcome(outcome)) log(line);
    if (outcome.status === 'dry_run') log('Dry run: every write executed against real constraints, then rolled back.');
    if (outcome.status === 'refused') throw new Error('Fixture settle refused; nothing was written.');
    if (needsAttention(outcome)) {
      log(`NEEDS REVIEW: ${outcome.held.length} fixture(s) held back (${outcome.held.filter((h) => h.isNew).length} new), ${outcome.clashes.filter((c) => c.isNew).length} new clash(es). `
        + `Every other fixture was settled. Exit status ${EXIT_NEEDS_REVIEW}.`);
    }
    return { stage, outcome, needsReview: needsAttention(outcome) };
  } finally {
    if (ownsClient) await sql.end({ timeout: 5 });
  }
}

/** The command's exit status: 0 settled, 1 refused or failed, `EXIT_NEEDS_REVIEW` settled but a person must look. */
export async function fixtureScheduleExitStatus(
  argv: readonly string[], deps: FixtureScheduleCliDeps = {}, logError: (message: unknown) => void = console.error,
): Promise<number> {
  try {
    return (await runFixtureScheduleCli(argv, deps)).needsReview ? EXIT_NEEDS_REVIEW : 0;
  } catch (error) {
    logError(error instanceof Error ? error.message : error);
    return 1;
  }
}

const invokedDirectly = process.argv[1] !== undefined
  && relative(resolve(process.argv[1]), fileURLToPath(import.meta.url)) === '';

if (invokedDirectly) {
  loadEnv(DEFAULT_PROJECT_ROOT);
  void fixtureScheduleExitStatus(process.argv.slice(2)).then((status) => {
    // A failure ends at once, as before, even if something still holds the process open.
    if (status === 1) process.exit(1);
    process.exitCode = status;
  });
}
