// tools-ops | Stage the re-pinned 2025 AFL API sources on a dedicated Brownlow rehearsal clone (AFLDB-ISSUE-413)
/**
 * AFLDB-ISSUE-413 (owner decision of 2026-12-22: fresh acquisition and re-pin). The seven Brownlow rehearsal cases
 * (S3, S5, S7 of tests/integration/v2-brownlow-production-correction.test.ts; T1, T3 of
 * tests/integration/v2-brownlow-eligibility-2025-rehearsal.test.ts) used to read a refused template whose staging state
 * came from the withheld 2026-10-20 acquisition and from production-lineage `afl_api` identities. This tool rebuilds that
 * staging state on a dedicated clone of the CLEAN seeded base, from the re-pinned public acquisition only:
 *
 *   isolated-pg run <dedicated clone> -- node --import tsx tools/dev/prepare-brownlow-2025-rehearsal.ts --root <source root>
 *
 * <source root> is AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT: data/reference/{source-families,afl-api-identities}.json and
 * data/sources/afl_api/{fixtures,matches,brownlow}/<pinned label>. Three steps, each through the repository's own code:
 *
 *  1. Fixture identities (the governed stage B0 loader and writer, tools/v2/brownlow-fixture-prerequisite.ts, bound to the
 *     re-pinned fixtures snapshot and the HISTORICAL contract: 212 built, the four finals refused). Staging spine only.
 *  2. Player identities for the 2025 voters: stat-vector SEASON evidence (`afl_api_stat_vector_season`) computed by the
 *     existing emitter (tools/current-season/emit-afl-api-player-bridge.ts `runEmitAflApiPlayerBridgeFor`) from the
 *     re-pinned matches snapshot's playerStats against THIS clone's canonical player_match_stats, on a read-only session
 *     proven to be this clone; then loaded by the existing importer core (`importAflApiBridge`, the ISSUE-241 stable
 *     identity contract) as `afldb_import`. The artefact never leaves memory; it is built from and applied to the same
 *     database in one run, which is what the importer's per-target provenance gate otherwise proves from a file.
 *  3. The Brownlow snapshot settled into STAGING by the existing settle core (`runSettleAflApiBrownlow`, the call case S5
 *     and the governed `observe` stage make, with the fixture-identity fallback) but with `apply` and WITHOUT
 *     `autoApply` or `observeOnly`: the spine observations plus the typed projection `staging.afl_api_brownlow_vote`
 *     (with the leaderboard's provider `eligible` flags) that the adopt and eligibility cases read. That branch never
 *     reaches the canonical writer (`applyAflApiBrownlowVoteSet`), so no canonical row, data issue or correction receipt
 *     is written. (The 2026-10-20 template ran the settle WITH auto-apply: all 207 canonical attempts were refused as
 *     `ownership_indeterminate` and opened 207 data issues; no case reads those issues.)
 *
 * It asserts NO historical result: the counts it prints are evidence; the tests assert the historical pins (207 sets,
 * 621 rows, 188 players, the twelve provider-ineligible players) unchanged, and a fresh source that disagrees fails them.
 *
 * REFUSALS (before any write): not under `isolated-pg run` (AFLDB_V2_ISOLATED_PG=1); a database other than the two
 * dedicated Brownlow clones (DSN name and live current_database()); a target failing the isolated DSN/server checks of
 * tests/integration/guard.ts; a clone that already holds `afl_api` identities, AFL API Brownlow staging rows, 2025
 * fixture observations or correction receipts (fresh clones only); any snapshot whose manifest differs from its pin or
 * whose files differ from the manifest; a pin still UNSET; a withheld 2026-10-20 label under the root.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import postgres from 'postgres';

import { ISOLATED_SERVER_FACTS_SQL, checkIsolatedTestDsn, checkIsolatedTestServer } from '@afldb/domain';

import { runSettleAflApiBrownlow } from '@/lib/acquisition/afl-api-brownlow';
import { aflApiBridgeLinkedRows } from '@/lib/acquisition/afl-api-bridge-identity';
import { parseAflApiIdentities } from '@/lib/acquisition/afl-api-bundle';
import { AFL_API_SEASON_EVIDENCE_MATCH_METHOD } from '@/lib/acquisition/afl-api-player-evidence';
import { parseSourceFamilyRegistry } from '@/lib/acquisition/source-families';

import { runEmitAflApiPlayerBridgeFor, sortKeysDeep, type AflApiPlayerBridgeEmitterTarget } from '../current-season/emit-afl-api-player-bridge';
import { loadSnapshot as loadBrownlowSnapshot } from '../current-season/settle-afl-api-brownlow';
import { importAflApiBridge, type LoadedBridgeArtefact } from '../migration/import_afl_api_player_bridge';
import { applyFixturePrerequisite, loadFixturePrerequisite } from '../v2/brownlow-fixture-prerequisite';

import {
  BROWNLOW_2025_REHEARSAL_FIXTURE_CONTRACT, BROWNLOW_2025_REHEARSAL_PINS, rehearsalFixturePin, verifyPinnedSnapshot, WITHHELD_2025_LABELS,
} from './brownlow-2025-rehearsal-pin';

export const DEDICATED_DATABASES = Object.freeze(['afldb_v2_brownlow_policy_final_test', 'afldb_v2_brownlow_tristate_twelve_test']);
const TOOL = 'tools/dev/prepare-brownlow-2025-rehearsal.ts';
const refuse = (why: string): never => { throw new Error(`refused: ${why}`); };

/** The isolated-target checks on one session: DSN shape (loopback, the isolated port) and the server's own facts. */
async function isolatedFindings(dsn: string, database: string): Promise<string[]> {
  const findings = checkIsolatedTestDsn(dsn, Number(process.env.AFLDB_V2_ISOLATED_PORT)).map((f) => f.check);
  if (findings.length) return findings;
  const sql = postgres(dsn, { connect_timeout: 5, max: 1, onnotice: () => {} });
  try {
    const [row] = await sql.unsafe(ISOLATED_SERVER_FACTS_SQL);
    return checkIsolatedTestServer(database, {
      clusterName: row?.cluster_name ?? null, databaseComment: row?.database_comment ?? null, currentDatabase: row?.current_database ?? null,
    }).map((f) => f.check);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function proveTarget(dsn: string, importDsn: string, database: string): Promise<void> {
  // Both sessions are proven: every write goes through the import DSN (review L3), so it gets the same checks, and both
  // must name one endpoint.
  const a = new URL(dsn); const b = new URL(importDsn);
  if (a.hostname !== b.hostname || a.port !== b.port) refuse('the owner and import DSNs name different endpoints');
  for (const [name, d] of [['owner', dsn], ['import', importDsn]] as const) {
    const bad = await isolatedFindings(d, database);
    if (bad.length) refuse(`isolated target checks failed on the ${name} session (${bad.join(', ')})`);
  }
  const sql = postgres(dsn, { connect_timeout: 5, max: 1, onnotice: () => {} });
  try {
    const [fresh] = await sql`SELECT
      (SELECT count(*)::int FROM external_identities e JOIN sources s ON s.id = e.source_id WHERE s.key = 'afl_api') AS identities,
      (SELECT count(*)::int FROM staging.afl_api_brownlow_vote) AS votes,
      (SELECT count(*)::int FROM staging.source_records r JOIN sources s ON s.id = r.source_id WHERE s.key = 'afl_api') AS records,
      (SELECT count(*)::int FROM brownlow_correction_receipts) AS receipts`;
    if (fresh.identities || fresh.votes || fresh.records || fresh.receipts) {
      refuse(`not a fresh clone (afl_api identities ${fresh.identities}, staged votes ${fresh.votes}, afl_api source records ${fresh.records}, receipts ${fresh.receipts}); use a new clone of the clean base`);
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function main(argv: string[]): Promise<void> {
  if (process.env.AFLDB_V2_ISOLATED_PG !== '1') refuse('run under `isolated-pg run` (AFLDB_V2_ISOLATED_PG=1)');
  const i = argv.indexOf('--root');
  if (i < 0 || !argv[i + 1]) refuse('--root <rehearsal source root> is required');
  const root = resolve(argv[i + 1]);
  for (const kind of ['fixtures', 'matches', 'brownlow']) {
    for (const label of WITHHELD_2025_LABELS) {
      if (existsSync(join(root, 'data', 'sources', 'afl_api', kind, label))) refuse(`${root} holds the withheld ${label}`);
    }
  }
  const ownerDsn = process.env.AFLDB_TEST_DATABASE_URL ?? refuse('AFLDB_TEST_DATABASE_URL is not set');
  const importDsn = process.env.AFLDB_TEST_IMPORT_DATABASE_URL ?? refuse('AFLDB_TEST_IMPORT_DATABASE_URL is not set');
  const database = new URL(ownerDsn).pathname.replace(/^\//, '');
  if (!DEDICATED_DATABASES.includes(database)) refuse(`the DSN names ${database}, not a dedicated Brownlow clone (${DEDICATED_DATABASES.join(', ')})`);
  if (new URL(importDsn).pathname.replace(/^\//, '') !== database) refuse('the import DSN names a different database');

  // Offline proof of all three snapshots before any connection.
  const pins = BROWNLOW_2025_REHEARSAL_PINS;
  verifyPinnedSnapshot(root, pins.fixtures);
  verifyPinnedSnapshot(root, pins.matches);
  verifyPinnedSnapshot(root, pins.brownlow);
  const fixtures = loadFixturePrerequisite(root, pins.fixtures.label, rehearsalFixturePin());
  if (fixtures.observation.recordsDigest !== BROWNLOW_2025_REHEARSAL_FIXTURE_CONTRACT.historicalRecordsDigest) {
    refuse(`the fixture records digest ${fixtures.observation.recordsDigest} differs from the historical stage B0 digest; the provider data changed`);
  }
  const registry = parseSourceFamilyRegistry(JSON.parse(readFileSync(join(root, 'data', 'reference', 'source-families.json'), 'utf8')));
  const identities = parseAflApiIdentities(JSON.parse(readFileSync(join(root, 'data', 'reference', 'afl-api-identities.json'), 'utf8')));
  const brownlow = loadBrownlowSnapshot(root, pins.brownlow.label, registry);
  if (brownlow.season !== pins.season) refuse(`brownlow snapshot season ${brownlow.season}`);

  await proveTarget(ownerDsn, importDsn, database);
  const log = (line: string) => process.stderr.write(`${line}\n`);
  const out: Record<string, unknown> = { database, root, pins: { fixtures: pins.fixtures, matches: pins.matches, brownlow: pins.brownlow } };
  const imp = postgres(importDsn, { max: 1, onnotice: () => {} });
  const ro = postgres(ownerDsn, { max: 1, onnotice: () => {}, transform: { undefined: null },
    connection: { application_name: 'afldb-prepare-brownlow-2025-rehearsal', default_transaction_read_only: true, TimeZone: 'UTC' } });
  try {
    // 1. Fixture identities (governed B0 writer, rehearsal pin).
    out.fixtures = { observation: fixtures.observation,
      result: await imp.begin((tx) => applyFixturePrerequisite(tx, fixtures, `rehearsal ${TOOL}`)) };

    // 2. Player identities: season stat-vector evidence from this clone, read-only, then the ISSUE-241 importer core.
    const target: AflApiPlayerBridgeEmitterTarget = Object.freeze({
      evidence: Object.freeze({ database, dsnEnv: 'AFLDB_TEST_DATABASE_URL' }), tool: TOOL, applicationName: 'afldb-prepare-brownlow-2025-rehearsal' });
    const emitted = await runEmitAflApiPlayerBridgeFor(target, ['--label', pins.matches.label, '--validate-only'], { projectRoot: root, sql: ro, log });
    const artefact = emitted.artefact;
    if (artefact.built_from_database !== database || artefact.match_method !== AFL_API_SEASON_EVIDENCE_MATCH_METHOD) {
      refuse(`unexpected evidence artefact (built_from_database ${String(artefact.built_from_database)}, match_method ${String(artefact.match_method)})`);
    }
    const { rows, problems } = aflApiBridgeLinkedRows(artefact, AFL_API_SEASON_EVIDENCE_MATCH_METHOD);
    if (problems.length) refuse(`stable-identity contract (AFLDB-ISSUE-241): ${problems.join('; ')}`);
    const bytes = Buffer.from(JSON.stringify(sortKeysDeep(artefact)));
    const loaded: LoadedBridgeArtefact = { path: `(in-memory evidence for ${database})`, evidenceClass: AFL_API_SEASON_EVIDENCE_MATCH_METHOD,
      rows, fileSha256: createHash('sha256').update(bytes).digest('hex') };
    const counters = emitted.result.counters as unknown as Record<string, unknown>;
    out.identities = { evidenceCounters: counters, linkedRows: rows.length, artefactSha256: loaded.fileSha256,
      report: await importAflApiBridge({ mode: 'apply', connection: imp as never, expected: { database, role: null }, loaded }) };

    // 3. Settle the Brownlow snapshot into staging: observations + typed projection, no canonical attempt.
    const settle = await runSettleAflApiBrownlow(imp, { ...brownlow, registry, inProgressSeasons: [], apply: true, autoApply: false,
      observeOnly: false, fixtureIdentityFallback: { registry, identities } });
    out.brownlow = { applied: settle.applied, halt: settle.halt ?? null, counters: settle.counters };
    const c = settle.counters;
    if (c.canonicalRowsInserted || c.canonicalRowsUpdated || c.canonicalApplicationsLogged || c.dataIssuesOpened) {
      refuse(`the staging settle reported a canonical or diagnostic write (${JSON.stringify({ inserted: c.canonicalRowsInserted, updated: c.canonicalRowsUpdated, issues: c.dataIssuesOpened })})`);
    }
    const [staged] = await ro`SELECT count(DISTINCT external_record_id)::int AS sets, count(*) FILTER (WHERE votes > 0)::int AS positive,
      count(DISTINCT player_id)::int AS players, count(*) FILTER (WHERE player_id IS NULL)::int AS unresolved
      FROM staging.afl_api_brownlow_vote WHERE season = ${pins.season}`;
    out.staged = staged;
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
    if (!settle.applied || settle.halt) process.exitCode = 1;
  } finally {
    await imp.end({ timeout: 5 });
    await ro.end({ timeout: 5 });
  }
}

if (process.argv[1] && /prepare-brownlow-2025-rehearsal\.[cm]?[jt]s$/.test(process.argv[1])) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(`prepare-brownlow-2025-rehearsal: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
