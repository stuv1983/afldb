import './guard';

import { spawn, spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import {
  ACCEPTANCE_BUSY,
  acceptBirthDateDiscrepancy,
  acceptBirthDateDiscrepancyLocked,
  listBirthDateDisagreements,
  listInternalBirthDateConflicts,
  readBirthDateEvidenceToken,
  reopenDiscrepancyLocked,
} from '@/db/queries/player-discrepancies';

import {
  UNLEDGERED_RESOLUTIONS_SQL,
  backlogEvidenceSql,
  dobEvidenceCoveredSql,
  dobEvidenceSql,
  fingerprintSql,
} from '../../src/lib/data-issue-adjudication';
import { replayDataIssueAdjudications } from '../../tools/migration/replay_data_issue_adjudications';

import { lockBirthDateEnrichment, unlockBirthDateEnrichment } from './draft-lock';
import { createImportRoleParityHarness } from './import-role-parity';
import { resolveTestPython } from '../python-interpreter';

/**
 * AFLDB-ISSUE-090 — DOB enrichment conflict writes are not pass-scoped or
 * idempotent. Deterministic regression suite for both enrichment passes
 * (tools/migration/enrich_birth_dates.py, ..._from_club_lists.py) and
 * migration 072 (src/db/migrations/072_dob_conflict_ownership.sql).
 *
 * Core correctness does not depend on the network, the real historical
 * club-list CSVs, or a developer-owned AFLDB_LEGACY_SQLITE: club-list
 * fixtures are tiny CSVs written to a temp dir; the register fixture is a
 * temp SQLite built with Python's stdlib sqlite3, pointed at via
 * AFLDB_LEGACY_SQLITE for the duration of one importer invocation.
 *
 * Fixture players are always named "Test Issue090Fixture<n>" so afterEach
 * can find and remove every trace of them (and their data_issues rows,
 * which carry no foreign key) after each test, independent of whether the
 * test passed. tests/integration/draft-lock.ts's birth-date enrichment
 * lock is held file-level, beside honours, for the whole file: this suite
 * writes dob_conflict/dob_internal_conflict/players.dob_disputed, which
 * release-gates.test.ts -> `gate: birth dates` reads as a steady-state
 * invariant.
 */
const integrationDsn = process.env.AFLDB_TEST_DATABASE_URL as string;

const root = process.cwd();
// .venv layout differs by platform: POSIX venvs put the interpreter under
// bin/, Windows venvs under Scripts/ with a .exe suffix.
const python = resolveTestPython(root);

// AFLDB-ISSUE-412: the Python-backed blocks below are gated on psycopg. Name the prerequisite in one failing test, so
// its absence reads as environment and never as a silent skip.
it('AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)', () => {
  const probe = spawnSync(python, ['-c', 'import psycopg'], { encoding: 'utf8' });
  expect(probe.status, `${python} cannot import psycopg; see docs/testing.md section 2. ${probe.stderr ?? probe.error ?? ''}`).toBe(0);
});

function hasPsycopg(): boolean {
  const probe = spawnSync(python, ['-c', 'import psycopg'], { encoding: 'utf8' });
  return !probe.error && probe.status === 0;
}
const importRole = createImportRoleParityHarness(
  integrationDsn,
  process.env.AFLDB_TEST_IMPORT_DATABASE_URL,
);
const canRun = hasPsycopg() && importRole.isConfigured;
const roleParitySuffix = importRole.isConfigured ? '' : ` — ${importRole.skipMessage}`;

// ---------------------------------------------------------------------
// Migration 072: exercised by re-executing verbatim slices of the real
// file (never a re-implementation), sliced on the section banners it
// already carries. Migration 072 itself only ever runs once (applied by
// `npm run db:migrate`), so tests 15-18 re-run its SQL directly against
// dedicated fixture rows to prove the shipped logic, not a copy of it.
// ---------------------------------------------------------------------
const MIGRATION_072_PATH = join(root, 'src', 'db', 'migrations', '072_dob_conflict_ownership.sql');
const migration072Sql = readFileSync(MIGRATION_072_PATH, 'utf8');

function sliceMigration(fromMarker: string, toMarker: string): string {
  const from = migration072Sql.indexOf(fromMarker);
  const to = migration072Sql.indexOf(toMarker, from);
  if (from === -1 || to === -1) {
    throw new Error(`migration 072 marker not found: ${from === -1 ? fromMarker : toMarker}`);
  }
  return migration072Sql.slice(from, to);
}

const PRECONDITIONS_SQL = sliceMigration('-- 1. Fail-closed', '-- 2/3. Normalise');
const NORMALISE_SQL = sliceMigration('-- 2/3. Normalise', '-- 4-9. Losslessly');
const MERGE_AND_DELETE_SQL = sliceMigration('-- 4-9. Losslessly', '-- 11. D5');

// Migration 072 only ever runs once (applied by `npm run db:migrate`).
// Tests 15/16/17/17b/18 assert its normalise/merge/precondition/index
// behaviour and, for the duplicate-group scenarios, temporarily drop and
// recreate its unique index around their own fixture rows. Before 072 has
// applied, that index does not exist yet, and an unconditional
// `CREATE UNIQUE INDEX IF NOT EXISTS` in a `finally` block would create it
// early as a test side effect -- breaking 072's own (deliberately
// non-`IF NOT EXISTS`) `CREATE UNIQUE INDEX` when it later runs for real.
// This gate is read-only: it checks the authoritative migration ledger
// (afldb_meta.schema_migrations, the same table tools/db/migrate.ts writes
// to) and never creates, drops or otherwise changes schema merely to
// decide whether these tests should run.
const migration072Applied = await sql<{ applied: boolean }[]>`
  SELECT EXISTS (
    SELECT 1 FROM afldb_meta.schema_migrations
     WHERE name = '072_dob_conflict_ownership.sql'
  ) AS applied
`.then((rows) => rows[0]?.applied ?? false);

async function withoutUniqueIndex(fn: () => Promise<void>): Promise<void> {
  await sql`DROP INDEX IF EXISTS uq_data_issues_open_dob_per_player`;
  try {
    await fn();
  } finally {
    await sql`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_data_issues_open_dob_per_player
        ON data_issues (entity_type, entity_id, issue_type)
        WHERE issue_type IN ('dob_conflict', 'dob_internal_conflict') AND resolved_at IS NULL
    `;
  }
}

// ---------------------------------------------------------------------
// Fixture players and clubs
// ---------------------------------------------------------------------
const UNIVERSITY_CSV = 'University_-_All_Time_Player_List.csv';
const BRISBANE_CSV = 'Brisbane_Bears_-_All_Time_Player_List.csv';
const CSV_HEADER = 'Cap,#,Player,DOB,HT,WT,Games (W-D-L),Goals,Seasons,Debut,Last';

let universityClubId = 0;
let brisbaneClubId = 0;
let fixtureCounter = 0;
let legacyIdCounter = 900_000_000;

function nextTag(): string {
  fixtureCounter += 1;
  return String(fixtureCounter);
}

function nextLegacyId(): number {
  legacyIdCounter += 1;
  return legacyIdCounter;
}

async function createFixturePlayer(opts: {
  dob?: string | null;
  clubIds?: number[];
  games?: number;
  goals?: number;
  legacyPlayerId?: number;
} = {}): Promise<{ id: number; surname: string; legacyPlayerId: number | null }> {
  const tag = nextTag();
  const surname = `Issue090Fixture${tag}`;
  const given = 'Test';
  const searchName = `${given.toLowerCase()} ${surname.toLowerCase()}`;
  const dob = opts.dob ?? null;
  const dobConfidence = dob ? 'sourced' : 'unknown';
  const legacyPlayerId = opts.legacyPlayerId ?? null;

  const [player] = await sql<{ id: number }[]>`
    INSERT INTO players
      (legacy_player_id, display_name, sort_name, search_name, slug, given_name, surname,
       dob, dob_confidence)
    VALUES (${legacyPlayerId}, ${`${given} ${surname}`}, ${`${surname}, ${given}`},
            ${searchName}, ${`issue090-fixture-${tag}`}, ${given}, ${surname},
            ${dob}, ${dobConfidence}::value_confidence)
    RETURNING id
  `;

  const games = opts.games ?? 50;
  const goals = opts.goals ?? 10;
  for (const clubId of opts.clubIds ?? []) {
    await sql`
      INSERT INTO player_clubs (player_id, club_id, games, goals, first_season, last_season)
      VALUES (${player.id}, ${clubId}, ${games}, ${goals}, 2000, 2005)
    `;
  }

  return { id: player.id, surname, legacyPlayerId };
}

function csvRow(cap: number, surname: string, dob: string, games = 50, goals = 10): string {
  const playerField = `"${surname}, Test"`;
  return [String(cap), '1', playerField, dob, '180cm', '80kg',
    `${games} (0-0-${games})`, String(goals), '2000-2005', '', ''].join(',');
}

function writeClubListCsv(dir: string, fileName: string, rows: string[]): void {
  writeFileSync(join(dir, fileName), [CSV_HEADER, ...rows].join('\n') + '\n', 'utf8');
}

function expectSuccess(result: SpawnSyncReturns<string>, label: string): void {
  if (result.status !== 0) {
    throw new Error(
      `${label} exited ${String(result.status)}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
}

function runClubList(csvDir: string): SpawnSyncReturns<string> {
  return importRole.spawn(
    python,
    ['tools/migration/enrich_birth_dates_from_club_lists.py', '--quiet', '--csv-dir', csvDir],
    { cwd: root },
  );
}

function buildRegisterFixtureDb(
  path: string,
  rows: Array<{ profileUrl: string; dobRaw: string; legacyId: number }>,
): void {
  const script = [
    'import json, sqlite3',
    `con = sqlite3.connect(${JSON.stringify(path)})`,
    'cur = con.cursor()',
    'cur.execute("CREATE TABLE afltables_player_index (profile_url TEXT, player_id INTEGER)")',
    'cur.execute("CREATE TABLE club_player_register (player_url TEXT, raw_row_json TEXT)")',
    `rows = ${JSON.stringify(rows)}`,
    'for r in rows:',
    '    cur.execute("INSERT INTO afltables_player_index VALUES (?, ?)", (r["profileUrl"], r["legacyId"]))',
    '    payload = {"DOB HT WT Games (W-D-L) Goals Seasons Debut Last": r["dobRaw"]}',
    '    cur.execute("INSERT INTO club_player_register VALUES (?, ?)", (r["profileUrl"], json.dumps(payload)))',
    'con.commit()',
    'con.close()',
  ].join('\n');
  const result = spawnSync(python, ['-c', script], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`failed to build register fixture sqlite: ${result.stderr}`);
  }
}

// AFLDB-ISSUE-092 §5: every real register-pass invocation from this suite
// runs under a dedicated fixture sources row, so its reads/writes/deletes
// are structurally scoped away from the real `afltables` population
// regardless of the fixture register's size — independent of the §4
// fail-closed gate, which stays active as defence in depth.
const FIXTURE_SOURCE_KEY = 'afltables_issue090_fixture';
let fixtureSourceId = 0;

function runRegister(
  sqlitePath: string,
  extraArgs: string[] = [],
): SpawnSyncReturns<string> {
  return importRole.spawn(
    python,
    ['tools/migration/enrich_birth_dates.py', '--quiet',
      '--source-key', FIXTURE_SOURCE_KEY, ...extraArgs],
    {
      cwd: root,
      env: { AFLDB_LEGACY_SQLITE: sqlitePath },
    },
  );
}

type IssueRow = { id: number; details: Record<string, unknown> };

async function unresolvedDobConflict(entityId: number): Promise<IssueRow[]> {
  return sql<IssueRow[]>`
    SELECT id, details FROM data_issues
     WHERE entity_type = 'player' AND entity_id = ${entityId}
       AND issue_type = 'dob_conflict' AND resolved_at IS NULL
  `;
}

// Deletes every row this suite's fixture players own, in FK-safe order,
// matched only by the Issue090Fixture display-name marker. player_clubs
// and player_birth_evidence both have ON DELETE CASCADE on player_id and
// need no explicit statement; external_identities does not (a stored
// third-party match must survive an unrelated player deletion elsewhere),
// so the register pass's fixture-owned external_identities rows
// (enrich_birth_dates.py:528, keyed on the fixture's AFL Tables profile
// URL) must be removed before the fixture players themselves, or the
// DELETE FROM players statement fails its FK check for every id in the
// batch, not just the offending one -- leaving the whole batch stuck.
// Idempotent: a no-op when no Issue090Fixture rows remain.
async function cleanupIssue090Fixtures(): Promise<void> {
  const fixtures = await sql<{ id: number }[]>`
    SELECT id FROM players WHERE display_name LIKE '%Issue090Fixture%'
  `;
  const ids = fixtures.map((r) => r.id);
  if (ids.length) {
    await sql`DELETE FROM external_identities WHERE player_id = ANY(${ids})`;
    await sql`DELETE FROM data_issues WHERE entity_type = 'player' AND entity_id = ANY(${ids})`;
    await sql`DELETE FROM players WHERE id = ANY(${ids})`;
  }
  // §5.4: keep the fixture source's own external_identities population at
  // zero between runs — cosmetic cleanliness, not a safety requirement
  // (the fixture source can never touch real data either way).
  if (fixtureSourceId) {
    await sql`DELETE FROM external_identities WHERE source_id = ${fixtureSourceId}`;
  }
}

describe.skipIf(!canRun)(
  `DOB enrichment issue reconciliation (AFLDB-ISSUE-090)${roleParitySuffix}`,
  () => {
  let issueSnapshot: Array<{
    id: number; entityType: string; entityId: number | null; issueType: string;
    severity: string; description: string; details: unknown; detectedAt: string;
    resolvedAt: string | null; resolution: string | null;
  }> = [];
  let batchFloor = '0';
  let fixtureSourceCreated = false;
  let playerSnapshot: Array<{
    id: number; dob: string | null; dobDisputed: boolean; dobConfidence: string;
    birthYear: number | null; birthYearMin: number | null; birthYearMax: number | null;
    birthYearConfidence: string; dobEvidenceId: number | null;
  }> = [];

  beforeAll(async () => {
    await importRole.validate();
    await lockBirthDateEnrichment(integrationDsn);

    // §5.1: dedicated fixture source, seeded idempotently at runtime (not
    // a migration). external_identities_uq is (source_id, external_id), so
    // rows under this source can never collide with real `afltables` rows.
    // Run-4 `leaks` (F-003): remember what this file's importer runs will add (import_batches high-water mark) and
    // whether this run created the fixture source, so afterAll can remove exactly those rows.
    const [floor] = await sql<{ id: string }[]>`SELECT coalesce(max(id), 0)::text AS id FROM import_batches`;
    batchFloor = floor.id;
    const createdSource = await sql<{ id: number }[]>`
      INSERT INTO sources (key, name, kind, description)
      VALUES (${FIXTURE_SOURCE_KEY}, 'ISSUE-090 test fixture source', 'manual',
              'Runtime fixture for dob-enrichment-issues.test.ts; never holds real data.')
      ON CONFLICT (key) DO NOTHING
      RETURNING id
    `;
    fixtureSourceCreated = createdSource.length === 1;
    const [src] = await sql<{ id: number }[]>`
      SELECT id FROM sources WHERE key = ${FIXTURE_SOURCE_KEY}
    `;
    fixtureSourceId = src.id;

    // Recover residue an earlier interrupted/failed run left behind
    // (e.g. an afterEach that died mid-suite on the FK defect this fixed)
    // before the snapshot below runs, so a prior crash cannot poison this
    // run's blast-radius baseline or its fixture-id numbering.
    await cleanupIssue090Fixtures();

    const [uni] = await sql<{ id: number }[]>`
      SELECT c.id FROM clubs c JOIN club_organizations o ON o.id = c.organization_id
       WHERE o.name = 'University' LIMIT 1
    `;
    const [bris] = await sql<{ id: number }[]>`
      SELECT c.id FROM clubs c JOIN club_organizations o ON o.id = c.organization_id
       WHERE o.name = 'Brisbane Bears' LIMIT 1
    `;
    if (!uni || !bris) {
      throw new Error('fixture club organizations (University / Brisbane Bears) not found in afldb_test');
    }
    universityClubId = uni.id;
    brisbaneClubId = bris.id;

    issueSnapshot = await sql`
      SELECT id, entity_type AS "entityType", entity_id AS "entityId",
             issue_type AS "issueType", severity::text AS severity,
             description, details, detected_at::text AS "detectedAt",
             resolved_at::text AS "resolvedAt", resolution
        FROM data_issues
       WHERE issue_type IN ('dob_conflict', 'dob_internal_conflict')
    `;
    const entityIds = [...new Set(
      issueSnapshot.map((r) => r.entityId).filter((x): x is number => x != null),
    )];
    if (entityIds.length) {
      playerSnapshot = await sql`
        SELECT id, dob::text AS dob, dob_disputed AS "dobDisputed",
               dob_confidence::text AS "dobConfidence", birth_year AS "birthYear",
               birth_year_min AS "birthYearMin", birth_year_max AS "birthYearMax",
               birth_year_confidence::text AS "birthYearConfidence",
               dob_evidence_id AS "dobEvidenceId"
          FROM players WHERE id = ANY(${entityIds})
      `;
    }
  }, 300_000);

  afterEach(async () => {
    await cleanupIssue090Fixtures();
  });

  afterAll(async () => {
    // Blast-radius guard (Sec 14): restore every dob_conflict/
    // dob_internal_conflict row and affected player column this file's
    // beforeAll observed, whatever this run did to them.
    const current = await sql<{ id: number }[]>`
      SELECT id FROM data_issues WHERE issue_type IN ('dob_conflict', 'dob_internal_conflict')
    `;
    const currentIds = new Set(current.map((r) => r.id));
    const snapshotIds = new Set(issueSnapshot.map((r) => r.id));

    const extraneous = [...currentIds].filter((id) => !snapshotIds.has(id));
    if (extraneous.length) {
      await sql`DELETE FROM data_issues WHERE id = ANY(${extraneous})`;
    }
    for (const row of issueSnapshot) {
      if (currentIds.has(row.id)) {
        await sql`
          UPDATE data_issues
             SET entity_type = ${row.entityType}, entity_id = ${row.entityId},
                 issue_type = ${row.issueType}, severity = ${row.severity}::issue_severity,
                 description = ${row.description}, details = ${sql.json(row.details as never)},
                 detected_at = ${row.detectedAt}, resolved_at = ${row.resolvedAt},
                 resolution = ${row.resolution}
           WHERE id = ${row.id}
        `;
      } else {
        await sql`
          INSERT INTO data_issues OVERRIDING SYSTEM VALUE
            (id, entity_type, entity_id, issue_type, severity, description, details,
             detected_at, resolved_at, resolution)
          VALUES (${row.id}, ${row.entityType}, ${row.entityId}, ${row.issueType},
                  ${row.severity}::issue_severity, ${row.description}, ${sql.json(row.details as never)},
                  ${row.detectedAt}, ${row.resolvedAt}, ${row.resolution})
        `;
      }
    }
    for (const row of playerSnapshot) {
      await sql`
        UPDATE players
           SET dob = ${row.dob}, dob_disputed = ${row.dobDisputed},
               dob_confidence = ${row.dobConfidence}::value_confidence,
               birth_year = ${row.birthYear}, birth_year_min = ${row.birthYearMin},
               birth_year_max = ${row.birthYearMax},
               birth_year_confidence = ${row.birthYearConfidence}::value_confidence,
               dob_evidence_id = ${row.dobEvidenceId}
         WHERE id = ${row.id}
      `;
    }

    // Run-4 `leaks` (F-003): the importer passes record one import_batches row per run (and the rejections of the
    // club-list pass cascade off their batch). They are this file's own rows -- written after beforeAll's high-water
    // mark by the two tools it spawns -- and were previously left in the table: 34 batches, 3 rejections and the
    // fixture source per run. Removed here with the fixture source, which only a run that created it removes.
    // The shared client carries a short statement_timeout, and deleting a batch row checks every referencing foreign
    // key, so lift the limit for this one transaction.
    await sql.begin(async (tx) => {
      await tx`SET LOCAL statement_timeout = '300s'`;
      await tx`
        DELETE FROM import_batches
         WHERE id > ${batchFloor}::bigint
           AND tool IN ('enrich_birth_dates.py', 'enrich_birth_dates_from_club_lists.py')
      `;
    });
    if (fixtureSourceCreated) await sql`DELETE FROM sources WHERE id = ${fixtureSourceId}`;

    await unlockBirthDateEnrichment();
    await sql.end();
  });

  // ---------------------------------------------------------------------
  // Club-list pass
  // ---------------------------------------------------------------------
  describe('club-list pass', () => {
    it('tests 1/2: rerunning is idempotent and the issue identity is stable', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(101, fp.surname, '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run 1');
        const first = await unresolvedDobConflict(fp.id);
        expect(first).toHaveLength(1);

        expectSuccess(runClubList(dir), 'club-list run 2 (rerun)');
        const second = await unresolvedDobConflict(fp.id);
        expect(second).toHaveLength(1);
        expect(second[0].id).toBe(first[0].id);
        expect(second[0].details).toEqual(first[0].details);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 3: two club files retain distinct assertions for one player', async () => {
      const fp = await createFixturePlayer({
        dob: '1950-01-01', clubIds: [universityClubId, brisbaneClubId],
      });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(102, fp.surname, '1950-02-02')]);
        writeClubListCsv(dir, BRISBANE_CSV, [csvRow(103, fp.surname, '1950-03-03')]);
        expectSuccess(runClubList(dir), 'club-list run');

        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        const clubList = (rows[0].details.disputed_by as any).club_list as Array<{ club: string }>;
        expect(clubList).toHaveLength(2);
        expect(clubList.map((a) => a.club).sort()).toEqual(['brisbane-bears', 'university']);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 6: an unprocessed file\'s scope is untouched by a partial run', async () => {
      const fp = await createFixturePlayer({
        dob: '1950-01-01', clubIds: [universityClubId, brisbaneClubId],
      });
      const bothDir = mkdtempSync(join(tmpdir(), 'issue090-'));
      const partialDir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(bothDir, UNIVERSITY_CSV, [csvRow(104, fp.surname, '1950-02-02')]);
        writeClubListCsv(bothDir, BRISBANE_CSV, [csvRow(105, fp.surname, '1950-03-03')]);
        expectSuccess(runClubList(bothDir), 'club-list run (both files)');

        // Only University present this time -- Brisbane Bears' assertion
        // must survive untouched, with no evidence read about it at all.
        writeClubListCsv(partialDir, UNIVERSITY_CSV, [csvRow(104, fp.surname, '1950-02-02')]);
        expectSuccess(runClubList(partialDir), 'club-list run (University only)');

        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        const clubList = (rows[0].details.disputed_by as any).club_list as Array<{ club: string; external_id: string }>;
        expect(clubList.map((a) => a.club).sort()).toEqual(['brisbane-bears', 'university']);
        expect(clubList.find((a) => a.club === 'brisbane-bears')?.external_id).toBe('club-list:brisbane-bears:cap105');
      } finally {
        rmSync(bothDir, { recursive: true, force: true });
        rmSync(partialDir, { recursive: true, force: true });
      }
    });

    it('test 7: an authoritative agreement removes the assertion', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(106, fp.surname, '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run 1');
        expect(await unresolvedDobConflict(fp.id)).toHaveLength(1);

        // Same record, now asserting the player's actual dob: cessation.
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(106, fp.surname, '1950-01-01')]);
        expectSuccess(runClubList(dir), 'club-list run 2 (agreement)');
        expect(await unresolvedDobConflict(fp.id)).toHaveLength(0);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 8: a present but unmatchable record is retained, not treated as cessation', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(107, fp.surname, '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run 1');
        const before = await unresolvedDobConflict(fp.id);
        expect(before).toHaveLength(1);

        // Same cap number (same external_id), but the name no longer
        // matches anyone -- a failed match, not evidence of cessation.
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(107, 'NoSuchFixturePlayer', '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run 2 (unmatchable)');
        const after = await unresolvedDobConflict(fp.id);
        expect(after).toHaveLength(1);
        expect(after[0].details).toEqual(before[0].details);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 9: a record deleted from a processed file is cleaned up', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(108, fp.surname, '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run 1');
        expect(await unresolvedDobConflict(fp.id)).toHaveLength(1);

        // The file no longer contains cap 108 at all.
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(199, 'SomeoneElseEntirely', '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run 2 (record vanished)');
        expect(await unresolvedDobConflict(fp.id)).toHaveLength(0);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  // ---------------------------------------------------------------------
  // Cross-pass isolation
  // ---------------------------------------------------------------------
  describe('cross-pass isolation', () => {
    it('test 4: an existing register assertion survives a club-list run untouched', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01' });
      const registerAssertion = {
        source: 'afltables', external_id: 'players/T/fixture4.html',
        asserted: '1949-05-05', existing_at_detection: '1950-01-01',
      };
      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture',
                ${sql.json({ version: 2, disputed_by: { register: [registerAssertion] }, resolution: 'manual review required' } as never)})
      `;
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        // The player never appears in any club-list CSV this run.
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(199, 'SomeoneElseEntirely', '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run');

        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        expect((rows[0].details.disputed_by as any).register).toEqual([registerAssertion]);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 5: an existing club-list assertion survives a real register run untouched', async () => {
      const legacyId = nextLegacyId();
      const fp = await createFixturePlayer({ dob: '1950-01-01', legacyPlayerId: legacyId });
      const clubListAssertion = {
        source: 'afltables', club: 'university', external_id: 'club-list:university:cap150',
        asserted: '1950-06-15', existing_at_detection: '1950-01-01',
      };
      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture',
                ${sql.json({ version: 2, disputed_by: { club_list: [clubListAssertion] }, resolution: 'manual review required' } as never)})
      `;
      const sqliteDb = join(mkdtempSync(join(tmpdir(), 'issue090-sqlite-')), 'legacy.sqlite');
      try {
        buildRegisterFixtureDb(sqliteDb, [
          { profileUrl: `players/T/fixture5.html`, dobRaw: '1949-08-08', legacyId },
        ]);
        expectSuccess(runRegister(sqliteDb), 'register run');

        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        expect((rows[0].details.disputed_by as any).club_list).toEqual([clubListAssertion]);
        expect((rows[0].details.disputed_by as any).register).toBeDefined();
        expect((rows[0].details.disputed_by as any).register[0].asserted).toBe('1949-08-08');
      } finally {
        rmSync(sqliteDb, { force: true });
      }
    });
  });

  // ---------------------------------------------------------------------
  // AFLDB-ISSUE-092 -- external_identities population-sanity gate and
  // fixture-source containment (§4/§5/§11 of issues/closed/AFLDB-ISSUE-092.md)
  // ---------------------------------------------------------------------
  describe('ISSUE-092: external_identities population gate', () => {
    async function seedIdentity(sourceId: number, externalId: string, playerId: number): Promise<void> {
      await sql`
        INSERT INTO external_identities
          (source_id, external_id, external_url, player_id, status, match_method, notes)
        VALUES (${sourceId}, ${externalId}, ${externalId}, ${playerId},
                'unique', 'afltables_profile_url', 'issue092 fixture')
      `;
    }

    async function identityCount(sourceId: number): Promise<number> {
      const [row] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM external_identities
         WHERE source_id = ${sourceId} AND match_method = 'afltables_profile_url'
      `;
      return row.n;
    }

    function registerFixture(rows: Array<{ profileUrl: string; dobRaw: string; legacyId: number }>): string {
      const path = join(mkdtempSync(join(tmpdir(), 'issue092-sqlite-')), 'legacy.sqlite');
      buildRegisterFixtureDb(path, rows);
      return path;
    }

    it('test 24: a fixture-source run cannot touch the real afltables population', async () => {
      const [real] = await sql<{ id: number }[]>`SELECT id FROM sources WHERE key = 'afltables'`;
      const anchor = await createFixturePlayer({ dob: '1950-01-01' });
      await seedIdentity(real.id, 'players/T/issue092-real-anchor.html', anchor.id);
      const realBefore = await identityCount(real.id);

      const legacyId = nextLegacyId();
      const fp = await createFixturePlayer({ legacyPlayerId: legacyId });
      const sqliteDb = registerFixture([
        { profileUrl: 'players/T/issue092-fixture24.html', dobRaw: '1951-01-01', legacyId },
      ]);
      try {
        expectSuccess(runRegister(sqliteDb), 'fixture-source register run');
        // The real population is untouched, row for row.
        expect(await identityCount(real.id)).toBe(realBefore);
        const [kept] = await sql<{ playerId: number }[]>`
          SELECT player_id AS "playerId" FROM external_identities
           WHERE source_id = ${real.id} AND external_id = 'players/T/issue092-real-anchor.html'
        `;
        expect(kept.playerId).toBe(anchor.id);
        // The run's own row landed under the fixture source only.
        expect(await identityCount(fixtureSourceId)).toBe(1);
        void fp;
      } finally {
        rmSync(sqliteDb, { force: true });
      }
    });

    it('test 25: an empty asserted population is refused unconditionally (§4 check 1)', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01' });
      for (let i = 0; i < 3; i += 1) {
        await seedIdentity(fixtureSourceId, `players/T/issue092-stored25-${i}.html`, fp.id);
      }
      const sqliteDb = registerFixture([]);
      try {
        const refused = runRegister(sqliteDb);
        expect(refused.status).not.toBe(0);
        expect(String(refused.stderr)).toMatch(/EMPTY population/);
        expect(await identityCount(fixtureSourceId)).toBe(3);

        // Not bypassable: the acknowledgement flag does not soften check 1.
        const acknowledged = runRegister(sqliteDb, ['--acknowledge-population-drop']);
        expect(acknowledged.status).not.toBe(0);
        expect(await identityCount(fixtureSourceId)).toBe(3);

        const [batch] = await sql<{ status: string }[]>`
          SELECT status FROM import_batches
           WHERE tool = 'enrich_birth_dates.py'
           ORDER BY id DESC LIMIT 1
        `;
        expect(batch.status).toBe('failed');
      } finally {
        rmSync(sqliteDb, { force: true });
      }
    });

    it('test 26: an over-threshold drop is refused, then permitted only with --acknowledge-population-drop (§4 check 2)', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01' });
      for (let i = 0; i < 20; i += 1) {
        await seedIdentity(fixtureSourceId, `players/T/issue092-stored26-${i}.html`, fp.id);
      }
      const legacyId = nextLegacyId();
      const asserted = await createFixturePlayer({ legacyPlayerId: legacyId });
      const sqliteDb = registerFixture([
        { profileUrl: 'players/T/issue092-fixture26.html', dobRaw: '1952-02-02', legacyId },
      ]);
      try {
        const refused = runRegister(sqliteDb);
        expect(refused.status).not.toBe(0);
        expect(String(refused.stderr)).toMatch(/population-drop threshold/);
        expect(await identityCount(fixtureSourceId)).toBe(20);

        const acknowledged = runRegister(sqliteDb, ['--acknowledge-population-drop']);
        expectSuccess(acknowledged, 'acknowledged register run');
        expect(String(acknowledged.stdout)).toMatch(/acknowledged population drop/);
        expect(await identityCount(fixtureSourceId)).toBe(1);
        const [row] = await sql<{ playerId: number }[]>`
          SELECT player_id AS "playerId" FROM external_identities
           WHERE source_id = ${fixtureSourceId}
             AND external_id = 'players/T/issue092-fixture26.html'
        `;
        expect(row.playerId).toBe(asserted.id);
      } finally {
        rmSync(sqliteDb, { force: true });
      }
    });

    it('test 27: an equal-or-larger asserted population passes with no false positive (§11.5, recovery direction)', async () => {
      const legacyId = nextLegacyId();
      const fp = await createFixturePlayer({ legacyPlayerId: legacyId });
      await seedIdentity(fixtureSourceId, 'players/T/issue092-fixture27.html', fp.id);
      const sqliteDb = registerFixture([
        { profileUrl: 'players/T/issue092-fixture27.html', dobRaw: '1953-03-03', legacyId },
      ]);
      try {
        // Ordinary re-run: asserted set covers the stored set exactly.
        expectSuccess(runRegister(sqliteDb), 'same-population register rerun');
        expect(await identityCount(fixtureSourceId)).toBe(1);
        // Rebuild-from-empty: pure insertion, gate never fires.
        await sql`DELETE FROM external_identities WHERE source_id = ${fixtureSourceId}`;
        expectSuccess(runRegister(sqliteDb), 'rebuild-from-empty register run');
        expect(await identityCount(fixtureSourceId)).toBe(1);
      } finally {
        rmSync(sqliteDb, { force: true });
      }
    });

    // AFLDB-ISSUE-090 D4: external_identity_conflict was written by an
    // unconditional INSERT, so every re-run of a still-conflicting profile
    // filed another open row. It is now refiled over the run's own
    // profiles: one open row, withdrawn when the conflict clears, resolved
    // history and another source's rows untouched.
    it('test 28: an external_identity_conflict is refiled, never duplicated (D4)', async () => {
      const url = 'players/T/issue090-d4-fixture28.html';
      const stored = await createFixturePlayer({ dob: '1950-01-01' });
      const legacyId = nextLegacyId();
      const asserted = await createFixturePlayer({ legacyPlayerId: legacyId });
      await seedIdentity(fixtureSourceId, url, stored.id);
      const [real] = await sql<{ id: number }[]>`SELECT id FROM sources WHERE key = 'afltables'`;
      const [otherSource] = await sql<{ id: number }[]>`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${stored.id}, 'external_identity_conflict', 'warning', 'another source',
                ${sql.json({ external_id: url, source_id: real.id })})
        RETURNING id
      `;
      const open = () => sql<{ id: number; details: Record<string, unknown> }[]>`
        SELECT id, details FROM data_issues
         WHERE issue_type = 'external_identity_conflict' AND resolved_at IS NULL
           AND details->>'external_id' = ${url} AND id <> ${otherSource.id}
      `;
      const sqliteDb = registerFixture([{ profileUrl: url, dobRaw: '1954-04-04', legacyId }]);
      try {
        expectSuccess(runRegister(sqliteDb), 'first conflicting register run');
        expectSuccess(runRegister(sqliteDb), 'second conflicting register run');
        const rows = await open();
        expect(rows).toHaveLength(1);
        expect(rows[0].details).toMatchObject({
          external_id: url, stored_player_id: stored.id, asserted_player_id: asserted.id, source_id: fixtureSourceId,
        });

        // Resolved history is never deleted or reopened by a refile.
        await sql`UPDATE data_issues SET resolved_at = now(), resolution = 'test 28' WHERE id = ${rows[0].id}`;
        expectSuccess(runRegister(sqliteDb), 'register run after resolution');
        expect(await open()).toHaveLength(1);
        const [resolved] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM data_issues WHERE id = ${rows[0].id} AND resolved_at IS NOT NULL`;
        expect(resolved.n).toBe(1);

        // The conflict clears: its open row is withdrawn.
        await sql`UPDATE external_identities SET player_id = ${asserted.id}
                   WHERE source_id = ${fixtureSourceId} AND external_id = ${url}`;
        expectSuccess(runRegister(sqliteDb), 'register run after the conflict cleared');
        expect(await open()).toHaveLength(0);

        // Another source's row is not this run's to touch.
        const [kept] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM data_issues WHERE id = ${otherSource.id} AND resolved_at IS NULL`;
        expect(kept.n).toBe(1);
      } finally {
        rmSync(sqliteDb, { force: true });
      }
    });
  });

  // ---------------------------------------------------------------------
  // D1 -- resolved history suppresses an identical recurrence
  // ---------------------------------------------------------------------
  describe('D1: resolved-history suppression', () => {
    async function seedResolved(entityId: number, details: unknown): Promise<number> {
      const [row] = await sql<{ id: number }[]>`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, resolved_at, resolution)
        VALUES ('player', ${entityId}, 'dob_conflict', 'warning', 'fixture resolved',
                ${sql.json(details as never)}, now(), 'fixture')
        RETURNING id
      `;
      return row.id;
    }

    it('test 10: an identical legacy-shape (B) resolved assertion is not refiled', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      const resolvedId = await seedResolved(fp.id, {
        existing: '1950-01-01', club_list: '1950-06-15',
        external_id: 'club-list:university:cap160', source: 'afltables', resolution: 'manual review required',
      });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(160, fp.surname, '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run');

        expect(await unresolvedDobConflict(fp.id)).toHaveLength(0);
        const [resolvedRow] = await sql<{ resolvedAt: string | null }[]>`
          SELECT resolved_at::text AS "resolvedAt" FROM data_issues WHERE id = ${resolvedId}
        `;
        expect(resolvedRow.resolvedAt).not.toBeNull();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 11: an identical v2 resolved assertion is not refiled', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      await seedResolved(fp.id, {
        version: 2,
        disputed_by: { club_list: [{
          source: 'afltables', club: 'university', external_id: 'club-list:university:cap161',
          asserted: '1950-06-15', existing_at_detection: '1950-01-01',
        }] },
        resolution: 'manual review required',
      });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(161, fp.surname, '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run');
        expect(await unresolvedDobConflict(fp.id)).toHaveLength(0);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 12: a materially changed assertion (different asserted date) is filed as new', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      await seedResolved(fp.id, {
        existing: '1950-01-01', club_list: '1950-06-15',
        external_id: 'club-list:university:cap162', source: 'afltables', resolution: 'manual review required',
      });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(162, fp.surname, '1950-07-20')]);
        expectSuccess(runClubList(dir), 'club-list run');

        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        const assertion = (rows[0].details.disputed_by as any).club_list[0];
        expect(assertion.asserted).toBe('1950-07-20');
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 13: a changed baseline (players.dob moved) is filed as new', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      await seedResolved(fp.id, {
        existing: '1950-01-01', club_list: '1950-06-15',
        external_id: 'club-list:university:cap163', source: 'afltables', resolution: 'manual review required',
      });
      // The baseline changed since adjudication.
      await sql`UPDATE players SET dob = '1951-02-02', dob_confidence = 'sourced' WHERE id = ${fp.id}`;

      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(163, fp.surname, '1950-06-15')]);
        expectSuccess(runClubList(dir), 'club-list run');

        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        const assertion = (rows[0].details.disputed_by as any).club_list[0];
        expect(assertion.existing_at_detection).toBe('1951-02-02');
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 14: suppression is assertion-specific -- a resolved register conflict does not suppress a new club-list one', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      await seedResolved(fp.id, {
        existing: '1950-01-01', register: '1949-05-05', source: 'afltables', resolution: 'manual review required',
      });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(164, fp.surname, '1950-08-08')]);
        expectSuccess(runClubList(dir), 'club-list run');

        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        expect((rows[0].details.disputed_by as any).club_list[0].asserted).toBe('1950-08-08');
        expect((rows[0].details.disputed_by as any).register).toBeUndefined();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  // ---------------------------------------------------------------------
  // Migration 072 -- exercised via verbatim slices of the real file.
  // Gated on migration072Applied (Sec module header): before migration 072
  // has been applied to this database, these tests are skipped outright --
  // not run-and-expected-to-fail -- so they cannot mutate schema state
  // (uq_data_issues_open_dob_per_player) ahead of the real migration.
  // ---------------------------------------------------------------------
  describe.skipIf(!migration072Applied)('migration 072', () => {
    it('test 15: normalises legacy shapes A and B to v2', async () => {
      const register = await createFixturePlayer({ dob: '1950-01-01' });
      const clubList = await createFixturePlayer({ dob: '1950-01-01' });
      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${register.id}, 'dob_conflict', 'warning', 'fixture',
                ${sql.json({ existing: '1950-01-01', register: '1949-05-05', source: 'afltables', resolution: 'manual review required' } as never)})
      `;
      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${clubList.id}, 'dob_conflict', 'warning', 'fixture',
                ${sql.json({ existing: '1950-01-01', club_list: '1950-06-15', external_id: 'club-list:university:cap150a', source: 'afltables', resolution: 'manual review required' } as never)})
      `;

      await sql.unsafe(NORMALISE_SQL);

      const [regRow] = await unresolvedDobConflict(register.id);
      expect(regRow.details.version).toBe(2);
      expect((regRow.details.disputed_by as any).register[0]).toMatchObject({
        source: 'afltables', asserted: '1949-05-05', existing_at_detection: '1950-01-01',
      });

      const [clubRow] = await unresolvedDobConflict(clubList.id);
      expect(clubRow.details.version).toBe(2);
      expect((clubRow.details.disputed_by as any).club_list[0]).toMatchObject({
        source: 'afltables', club: 'university', external_id: 'club-list:university:cap150a',
        asserted: '1950-06-15', existing_at_detection: '1950-01-01',
      });
    });

    it('test 16: merges duplicate unresolved dob_conflict groups losslessly', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01' });
      await withoutUniqueIndex(async () => {
        const [row1] = await sql<{ id: number }[]>`
          INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
          VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture',
                  ${sql.json({ version: 2, disputed_by: { club_list: [{ source: 'afltables', club: 'university', external_id: 'club-list:university:cap170', asserted: '1950-06-01', existing_at_detection: '1950-01-01' }] }, resolution: 'manual review required' } as never)})
          RETURNING id
        `;
        const [row2] = await sql<{ id: number }[]>`
          INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
          VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture',
                  ${sql.json({ version: 2, disputed_by: { club_list: [{ source: 'afltables', club: 'university', external_id: 'club-list:university:cap171', asserted: '1950-07-01', existing_at_detection: '1950-01-01' }] }, resolution: 'manual review required' } as never)})
          RETURNING id
        `;

        await sql.unsafe(MERGE_AND_DELETE_SQL);

        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        expect(rows[0].id).toBe(BigInt(row1.id) < BigInt(row2.id) ? row1.id : row2.id);
        const assertions = (rows[0].details.disputed_by as any).club_list as Array<{ external_id: string }>;
        expect(assertions.map((a) => a.external_id).sort()).toEqual([
          'club-list:university:cap170', 'club-list:university:cap171',
        ]);
      });
    });

    it('test 17: each precondition aborts the migration, nothing applied', async () => {
      const cases: Array<{ label: string; details: unknown; pattern: RegExp }> = [
        {
          label: 'both legacy ownership keys',
          details: {
            existing: '1950-01-01', register: '1950-02-02', club_list: '1950-03-03',
            external_id: 'club-list:university:cap901', source: 'afltables', resolution: 'x',
          },
          pattern: /ownership ambiguous/,
        },
        {
          label: 'neither legacy key nor disputed_by',
          details: { existing: '1950-01-01', source: 'afltables', resolution: 'x' },
          pattern: /unattributable/,
        },
        {
          label: 'unrecognised payload version',
          details: { version: 3, disputed_by: {}, resolution: 'x' },
          pattern: /unrecognised payload version/,
        },
        {
          label: 'disputed_by not an object',
          details: { version: 2, disputed_by: 'oops', resolution: 'x' },
          pattern: /non-object disputed_by/,
        },
        {
          label: 'unparseable date inside disputed_by',
          details: {
            version: 2,
            disputed_by: { register: [{ source: 'afltables', external_id: null, asserted: 'not-a-date', existing_at_detection: '1950-01-01' }] },
            resolution: 'x',
          },
          pattern: /unparseable date/,
        },
        {
          label: 'malformed club_list external_id',
          details: {
            version: 2,
            disputed_by: { club_list: [{ source: 'afltables', club: 'university', external_id: 'not-club-shaped', asserted: '1950-06-01', existing_at_detection: '1950-01-01' }] },
            resolution: 'x',
          },
          pattern: /unrecognised external_id shape/,
        },
        {
          label: 'unrecognised details key',
          details: { version: 2, disputed_by: {}, resolution: 'x', bogus: true },
          pattern: /unrecognised details key/,
        },
      ];

      for (const testCase of cases) {
        const fp = await createFixturePlayer({ dob: '1950-01-01' });
        await expect(sql.begin(async (tx) => {
          await tx`
            INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
            VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture', ${sql.json(testCase.details as never)})
          `;
          await tx.unsafe(PRECONDITIONS_SQL);
        })).rejects.toThrow(testCase.pattern);

        const [row] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM data_issues WHERE entity_type = 'player' AND entity_id = ${fp.id}
        `;
        expect(row.n).toBe(0);
      }
    });

    it('test 17b: a duplicate unresolved dob_internal_conflict group aborts the migration', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01' });
      await withoutUniqueIndex(async () => {
        await expect(sql.begin(async (tx) => {
          await tx`
            INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
            VALUES ('player', ${fp.id}, 'dob_internal_conflict', 'warning', 'fixture', ${sql.json({ dates: ['1950-01-01', '1950-02-02'] } as never)})
          `;
          await tx`
            INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
            VALUES ('player', ${fp.id}, 'dob_internal_conflict', 'warning', 'fixture', ${sql.json({ dates: ['1951-01-01'] } as never)})
          `;
          await tx.unsafe(PRECONDITIONS_SQL);
        })).rejects.toThrow(/duplicate unresolved dob_internal_conflict/);

        const [row] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM data_issues
           WHERE entity_type = 'player' AND entity_id = ${fp.id} AND issue_type = 'dob_internal_conflict'
        `;
        expect(row.n).toBe(0);
      });
    });

    it('test 18: the unique index rejects a second unresolved DOB row per player, but permits resolved history and a coexisting dob_internal_conflict', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01' });
      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture', ${sql.json({ version: 2, disputed_by: {}, resolution: 'x' } as never)})
      `;
      await expect(sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture 2', ${sql.json({ version: 2, disputed_by: {}, resolution: 'x' } as never)})
      `).rejects.toThrow();

      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, resolved_at)
        VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture resolved 1',
                ${sql.json({ existing: '1950-01-01', register: '1950-02-02', source: 'afltables', resolution: 'x' } as never)}, now())
      `;
      await expect(sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, resolved_at)
        VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture resolved 2',
                ${sql.json({ existing: '1950-01-01', register: '1950-03-03', source: 'afltables', resolution: 'x' } as never)}, now())
      `).resolves.toBeDefined();

      await expect(sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${fp.id}, 'dob_internal_conflict', 'warning', 'fixture',
                ${sql.json({ dates: ['1950-01-01', '1950-02-02'] } as never)})
      `).resolves.toBeDefined();
    });
  });

  // ---------------------------------------------------------------------
  // D5 -- players.dob_disputed recompute
  // ---------------------------------------------------------------------
  describe('D5: dob_disputed recompute', () => {
    it('test 19: clears when no unresolved DOB issue remains', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(191, fp.surname, '1950-06-01')]);
        expectSuccess(runClubList(dir), 'club-list run 1');
        let [player] = await sql<{ disputed: boolean }[]>`
          SELECT dob_disputed AS disputed FROM players WHERE id = ${fp.id}
        `;
        expect(player.disputed).toBe(true);

        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(191, fp.surname, '1950-01-01')]);
        expectSuccess(runClubList(dir), 'club-list run 2 (agreement)');
        [player] = await sql<{ disputed: boolean }[]>`
          SELECT dob_disputed AS disputed FROM players WHERE id = ${fp.id}
        `;
        expect(player.disputed).toBe(false);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 20: stays true when another unresolved DOB issue remains', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${fp.id}, 'dob_conflict', 'warning', 'fixture',
                ${sql.json({ version: 2, disputed_by: { register: [{ source: 'afltables', external_id: 'players/T/fixture20.html', asserted: '1949-05-05', existing_at_detection: '1950-01-01' }] }, resolution: 'manual review required' } as never)})
      `;
      await sql`UPDATE players SET dob_disputed = true WHERE id = ${fp.id}`;

      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(201, fp.surname, '1950-06-01')]);
        expectSuccess(runClubList(dir), 'club-list run 1');
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(201, fp.surname, '1950-01-01')]);
        expectSuccess(runClubList(dir), 'club-list run 2 (agreement)');

        const [player] = await sql<{ disputed: boolean }[]>`
          SELECT dob_disputed AS disputed FROM players WHERE id = ${fp.id}
        `;
        expect(player.disputed).toBe(true);
        const rows = await unresolvedDobConflict(fp.id);
        expect(rows).toHaveLength(1);
        expect((rows[0].details.disputed_by as any).register).toBeDefined();
        expect((rows[0].details.disputed_by as any).club_list).toBeUndefined();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('test 21: becomes true when a new unresolved DOB issue appears', async () => {
      const fp = await createFixturePlayer({ dob: '1950-01-01', clubIds: [universityClubId] });
      let [player] = await sql<{ disputed: boolean }[]>`
        SELECT dob_disputed AS disputed FROM players WHERE id = ${fp.id}
      `;
      expect(player.disputed).toBe(false);

      const dir = mkdtempSync(join(tmpdir(), 'issue090-'));
      try {
        writeClubListCsv(dir, UNIVERSITY_CSV, [csvRow(211, fp.surname, '1950-09-09')]);
        expectSuccess(runClubList(dir), 'club-list run');
        [player] = await sql<{ disputed: boolean }[]>`
          SELECT dob_disputed AS disputed FROM players WHERE id = ${fp.id}
        `;
        expect(player.disputed).toBe(true);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  // ---------------------------------------------------------------------
  // Harness integrity
  // ---------------------------------------------------------------------
  // AFLDB-ISSUE-416 (owner decision OD-G2): the CANONICAL birth-date stage's issue writer,
  // tools/migration/enrich_birth_dates_afltables.py reconcile_disagreement_issues(). Driven through
  // the import role against fixture players the script creates itself, inside ONE transaction that
  // it always rolls back, so nothing here is committed and no real row is touched.
  describe('canonical club-list stage files its disagreements (AFLDB-ISSUE-416)', () => {
    it('files, refreshes nothing, preserves other passes, honours adjudication, removes a vanished dispute and never writes a date', () => {
      const script = String.raw`
import json, os, sys
from datetime import date
sys.path.insert(0, "tools/migration")
import enrich_birth_dates_afltables as m
import psycopg

def player(cur, tag, dob):
    cur.execute("""INSERT INTO players (display_name, sort_name, search_name, slug, dob, dob_confidence)
                   VALUES (%s, %s, afldb_normalise_name(%s), %s, %s,
                           CASE WHEN %s::date IS NULL THEN 'unknown' ELSE 'sourced' END::value_confidence) RETURNING id""",
                (f"I416 Fixture {tag}", f"Fixture, I416 {tag}", f"I416 Fixture {tag}", f"i416-dob-fixture-{tag}", dob, dob))
    return cur.fetchone()[0]

def state(cur, pid):
    cur.execute("""SELECT count(*), max(details::text) FROM data_issues
                    WHERE entity_type = 'player' AND entity_id = %s AND issue_type = 'dob_conflict' AND resolved_at IS NULL""", (pid,))
    n, details = cur.fetchone()
    cur.execute("SELECT dob::text, dob_disputed FROM players WHERE id = %s", (pid,))
    dob, disputed = cur.fetchone()
    return {"open": n, "details": json.loads(details) if details else None, "dob": dob, "disputed": disputed}

def fresh_for(pid, held, dates_by_path):
    paths = set(dates_by_path)
    dates = set().union(*dates_by_path.values())
    return m.disagreement_assertions("i416-fixture", {pid: dates}, {pid: paths}, dates_by_path, {pid: held})

out = {}
conn = psycopg.connect(os.environ["AFLDB_IMPORT_DATABASE_URL"])
try:
    with conn.cursor() as cur:
        # ISSUE-450: an unrelated administrative date has no club-list evidence.
        manual = player(cur, "manual", date(1988, 5, 1))
        cur.execute("CREATE TEMP TABLE tmp_birth_fill (player_id integer PRIMARY KEY, dob date NOT NULL) ON COMMIT DROP")
        m.check_birth_fills(cur, -1, 0, 0)
        assert state(cur, manual)["dob"] == "1988-05-01"
        cur.execute("INSERT INTO tmp_birth_fill VALUES (%s, %s)", (manual, date(1988, 5, 1)))
        for count in (0, 1):
            try:
                m.check_birth_fills(cur, -1, count, 1)
            except RuntimeError as err:
                assert ("expected 1" if count == 0 else "matching birth evidence") in str(err)
            else:
                raise AssertionError("a missed fill or absent evidence must roll back")
        cur.execute("DROP TABLE tmp_birth_fill")
        a = player(cur, "a", date(1990, 1, 1))
        b = player(cur, "b", date(1991, 1, 1))
        c = player(cur, "c", date(1992, 1, 1))
        d = player(cur, "d", None)
        e = player(cur, "e", date(1993, 1, 1))
        fa = fresh_for(a, date(1990, 1, 1), {"players/I/I416_A.html": {date(1990, 2, 2)}})
        fb = fresh_for(b, date(1991, 1, 1), {"players/I/I416_B.html": {date(1991, 3, 3)}})
        fc = fresh_for(c, date(1992, 1, 1), {"players/I/I416_C.html": {date(1992, 4, 4)}})
        fd = fresh_for(d, None, {"players/I/I416_D.html": {date(1994, 5, 5)}, "players/I/I416_D2.html": {date(1994, 6, 6)}})
        fe = fresh_for(e, date(1993, 1, 1), {"players/I/I416_E.html": {date(1993, 1, 1)}})
        out["agreeing_player_asserts_nothing"] = fe == {}
        # The stage always reconciles its WHOLE current set, so the base's own recorded disputes (two on the seeded base)
        # are part of every fresh set here; otherwise they would be read as vanished and removed.
        cur.execute("""SELECT entity_id, details -> 'disputed_by' -> %s FROM data_issues
                        WHERE issue_type = 'dob_conflict' AND resolved_at IS NULL AND details -> 'disputed_by' ? %s""",
                    (m.PASS_KEY, m.PASS_KEY))
        base = {pid: list(assertions) for pid, assertions in cur.fetchall()}
        out["base"] = len(base)
        # c: a person already adjudicated exactly this assertion (a resolved row): never refiled.
        cur.execute("""INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, resolved_at, resolution)
                       VALUES ('player', %s, 'dob_conflict', 'warning', 'adjudicated fixture', %s::jsonb, now(), 'kept 1992-01-01')""",
                    (c, json.dumps({"version": 2, "disputed_by": {m.PASS_KEY: fc[c]}})))
        fresh = {**base, **fa, **fb, **fc, **fd}
        out["first"] = {k: (sorted(v) if k == "affected" else v) for k, v in m.reconcile_disagreement_issues(cur, fresh).items()}
        out["a1"] = state(cur, a); out["c1"] = state(cur, c); out["d1"] = state(cur, d)
        out["second"] = {k: (sorted(v) if k == "affected" else v) for k, v in m.reconcile_disagreement_issues(cur, fresh).items()}
        out["a2"] = state(cur, a)
        # Another pass's assertion on a's row survives this stage's rewrite.
        cur.execute("""UPDATE data_issues SET details = jsonb_set(details, '{disputed_by,register}',
                           '[{"source": "afltables", "external_id": "reg", "asserted": "1990-07-07", "existing_at_detection": "1990-01-01"}]')
                        WHERE entity_type = 'player' AND entity_id = %s AND issue_type = 'dob_conflict' AND resolved_at IS NULL""", (a,))
        # b's disagreement is gone from the source; a's stays.
        fresh2 = {**base, **fa, **fc, **fd}
        out["third"] = {k: (sorted(v) if k == "affected" else v) for k, v in m.reconcile_disagreement_issues(cur, fresh2).items()}
        out["a3"] = state(cur, a); out["b3"] = state(cur, b)
        # a's own assertion vanishes while register remains: the row stays, without this stage's key.
        out["fourth"] = {k: (sorted(v) if k == "affected" else v) for k, v in m.reconcile_disagreement_issues(cur, {**base, **fc, **fd}).items()}
        out["a4"] = state(cur, a)
        out["ids"] = {"a": a, "b": b, "c": c, "d": d}
finally:
    conn.rollback()
    conn.close()
print(json.dumps(out, sort_keys=True))
`;
      const run = importRole.spawn(python, ['-c', script], { cwd: root });
      expect(run.status, importRole.diagnostics(run)).toBe(0);
      const out = JSON.parse(run.stdout.trim().split('\n').pop()!);
      const { a, b, d } = out.ids;
      const key = 'afltables_club_list';
      expect(out.agreeing_player_asserts_nothing).toBe(true);
      // First run: a, b, d filed; c (adjudicated) not refiled; dob_disputed recomputed for exactly those three.
      expect(out.first).toMatchObject({ filed: 3, updated: 0, removed: 0, unchanged: out.base });
      expect(out.first.affected).toEqual([a, b, d].sort((x: number, y: number) => x - y));
      expect(out.a1).toMatchObject({ open: 1, dob: '1990-01-01', disputed: true });
      expect(out.a1.details).toEqual({
        version: 2, resolution: 'manual review required',
        disputed_by: { [key]: [{ source: 'afltables', evidence_type: 'afltables_club_list', snapshot: 'i416-fixture',
          external_id: 'players/I/I416_A.html', asserted: '1990-02-02', existing_at_detection: '1990-01-01' }] },
      });
      expect(out.c1).toMatchObject({ open: 0, disputed: false });
      // A page conflict on a player with no date: both dates asserted against a null baseline, and no date written.
      expect(out.d1).toMatchObject({ open: 1, dob: null, disputed: true });
      expect(out.d1.details.disputed_by[key].map((x: { asserted: string; existing_at_detection: unknown }) => [x.asserted, x.existing_at_detection]))
        .toEqual([['1994-05-05', null], ['1994-06-06', null]]);
      // Re-run: nothing changes, no duplicate.
      expect(out.second).toMatchObject({ filed: 0, updated: 0, removed: 0, unchanged: 3 + out.base, affected: [] });
      expect(out.a2).toEqual(out.a1);
      // b's dispute vanished: its row removed and the flag cleared; a keeps both passes' assertions.
      expect(out.third).toMatchObject({ filed: 0, removed: 1 });
      expect(out.b3).toMatchObject({ open: 0, dob: '1991-01-01', disputed: false });
      expect(Object.keys(out.a3.details.disputed_by).sort()).toEqual([key, 'register']);
      // a's own assertion vanished but register's remains: the row stays, without this stage's key, still flagged.
      expect(out.fourth).toMatchObject({ updated: 1 });
      expect(out.a4).toMatchObject({ open: 1, dob: '1990-01-01', disputed: true });
      expect(Object.keys(out.a4.details.disputed_by)).toEqual(['register']);
    }, 120_000);
  });

  // AFLDB-ISSUE-419: an administrator acceptance through the real admin path (import role, committed) is an
  // adjudication for the canonical stage's real reconcile: an unchanged re-run files nothing, a changed assertion is
  // filed again, the stored date is never written, and the decision is audited. Committed on purpose (the writer runs
  // in its own process); the file's snapshot restore and fixture cleanup put everything back, and the data_edits row
  // and the fixture administrator are removed here.
  describe('administrator acceptance is an adjudication for the canonical stage (AFLDB-ISSUE-419)', () => {
    // `path` is the AFL Tables source record asserting the date; `tag` names a new fixture player (pid null).
    type StageMode = 'file' | 'rerun' | 'changed' | 'changed_commit';
    const STAGE_SCRIPT = String.raw`
import json, os, sys
from datetime import date
sys.path.insert(0, "tools/migration")
import enrich_birth_dates_afltables as m
import psycopg

mode, pid, path, tag = sys.argv[1], (int(sys.argv[2]) if sys.argv[2] != "none" else None), sys.argv[3], sys.argv[4]
conn = psycopg.connect(os.environ["AFLDB_IMPORT_DATABASE_URL"])
out = {}
try:
    with conn.cursor() as cur:
        if pid is None:
            name = f"Test Issue090Fixture I419 {tag}"
            cur.execute("""INSERT INTO players (display_name, sort_name, search_name, slug, dob, dob_confidence)
                           VALUES (%s, %s, afldb_normalise_name(%s), %s, '1990-01-01', 'sourced') RETURNING id""",
                        (name, f"Issue090Fixture I419 {tag}, Test", name, f"i419-dob-fixture-{tag.lower()}"))
            pid = cur.fetchone()[0]
        asserted = date(1990, 3, 3) if mode.startswith("changed") else date(1990, 2, 2)
        dates_by_path = {path: {asserted}}
        cur.execute("SELECT dob FROM players WHERE id = %s", (pid,))
        fixture = m.disagreement_assertions("i419-fixture", {pid: {asserted}}, {pid: set(dates_by_path)}, dates_by_path,
                                            {pid: cur.fetchone()[0]})
        # The stage reconciles its WHOLE current set, so the base's own recorded disputes are part of it.
        cur.execute("""SELECT entity_id, details -> 'disputed_by' -> %s FROM data_issues
                        WHERE issue_type = 'dob_conflict' AND resolved_at IS NULL AND details -> 'disputed_by' ? %s
                          AND entity_id <> %s""", (m.PASS_KEY, m.PASS_KEY, pid))
        fresh = {p: list(a) for p, a in cur.fetchall()}
        fresh.update(fixture)
        counts = m.reconcile_disagreement_issues(cur, fresh)
        out["counts"] = {k: v for k, v in counts.items() if k != "affected"}
        out["affected"] = pid in counts["affected"]
        cur.execute("""SELECT count(*) FILTER (WHERE resolved_at IS NULL), count(*) FROM data_issues
                        WHERE entity_type = 'player' AND entity_id = %s AND issue_type = 'dob_conflict'""", (pid,))
        out["open"], out["rows"] = cur.fetchone()
        cur.execute("SELECT dob::text, dob_disputed FROM players WHERE id = %s", (pid,))
        out["dob"], out["disputed"] = cur.fetchone()
        out["pid"] = pid
    if mode == "changed":
        conn.rollback()                      # changed_commit keeps it
    else:
        conn.commit()
finally:
    conn.close()
print(json.dumps(out, sort_keys=True))
`;
    const stageArgs = (mode: StageMode, pid: number | null, path: string, tag: string) =>
      ['-c', STAGE_SCRIPT, mode, pid === null ? 'none' : String(pid), path, tag];
    const stageResult = (stdout: string) => JSON.parse(stdout.trim().split('\n').pop()!) as {
      counts: { filed: number; updated: number; removed: number; unchanged: number };
      affected: boolean; open: number; rows: number; dob: string | null; disputed: boolean; pid: number;
    };
    const stage = (mode: StageMode, pid: number | null, path = 'players/I/I419_A.html', tag = 'A') => {
      const run = importRole.spawn(python, stageArgs(mode, pid, path, tag), { cwd: root });
      expect(run.status, importRole.diagnostics(run)).toBe(0);
      return stageResult(run.stdout);
    };

    // Cycle 26 Dec: an acceptance holds for the date it KEPT, and one made while the stage runs is never missed.
    it('an acceptance survives a stored date corrected while the issue was open, and a stage already running', async () => {
      const reason = 'Reviewed: the stored date is kept (cycle 26 Dec fixture).';
      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role) VALUES ('i419-dob-moved@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
      const importSql = postgres(process.env.AFLDB_TEST_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
      const players: number[] = [];
      const file = async (tag: string) => {
        const path = `players/I/I419_${tag}.html`;
        const { pid } = stage('file', null, path, tag);
        players.push(pid);
        await sql`
          INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
          VALUES ((SELECT id FROM sources WHERE key = 'afltables'), ${path}, ${pid}, 'unique', 'afltables_profile_url')`;
        const [{ id }] = await sql<{ id: string }[]>`
          SELECT id::text AS id FROM data_issues WHERE entity_type = 'player' AND entity_id = ${pid}
             AND issue_type = 'dob_conflict' AND resolved_at IS NULL`;
        return { pid, path, tag, id };
      };
      try {
        // (a) The stored date is corrected while the issue is open; the open row keeps its first detection date.
        const moved = await file('M');
        await sql`UPDATE players SET dob = '1990-01-05' WHERE id = ${moved.pid}`;
        expect(stage('rerun', moved.pid, moved.path, moved.tag)).toMatchObject({ counts: { filed: 0 }, open: 1, dob: '1990-01-05' });
        const token = (await readBirthDateEvidenceToken(sql, moved.id))!;
        expect(await importSql.begin((tx) => acceptBirthDateDiscrepancyLocked(tx, {
          issueId: moved.id, evidenceToken: token, reason, adminUserId: admin.id }))).toMatchObject({ ok: true });
        expect(stage('rerun', moved.pid, moved.path, moved.tag)).toMatchObject({
          counts: { filed: 0, updated: 0, removed: 0 }, affected: false, open: 0, rows: 1, dob: '1990-01-05', disputed: false });
        // Negative: the acceptance kept 5 January. Against any other stored date the assertion is open again.
        await sql`UPDATE players SET dob = '1990-01-06' WHERE id = ${moved.pid}`;
        expect(stage('rerun', moved.pid, moved.path, moved.tag)).toMatchObject({ counts: { filed: 1 }, open: 1, rows: 2, disputed: true });

        // (b) Two real sessions: the administrator's transaction has decided and not yet committed when the stage runs.
        const raced = await file('R');
        const racedToken = (await readBirthDateEvidenceToken(sql, raced.id))!;
        let decided!: () => void;
        let release!: () => void;
        const isDecided = new Promise<void>((resolve) => { decided = resolve; });
        const gate = new Promise<void>((resolve) => { release = resolve; });
        const decision = importSql.begin(async (tx) => {
          const result = await acceptBirthDateDiscrepancyLocked(tx, {
            issueId: raced.id, evidenceToken: racedToken, reason, adminUserId: admin.id });
          decided();
          await gate;
          return result;
        });
        await Promise.race([isDecided, decision]);
        const child = spawn(python, stageArgs('rerun', raced.pid, raced.path, raced.tag), { cwd: root,
          env: { ...process.env, AFLDB_IMPORT_DATABASE_URL: process.env.AFLDB_TEST_IMPORT_DATABASE_URL } });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk) => { stdout += String(chunk); });
        child.stderr.on('data', (chunk) => { stderr += String(chunk); });
        const exit = new Promise<number | null>((resolve) => { child.on('close', resolve); });
        try {
          let waiting = false;
          for (let i = 0; i < 300 && !waiting && child.exitCode === null; i += 1) {
            const [w] = await sql<{ n: number }[]>`
              SELECT count(*)::int AS n FROM pg_locks l JOIN pg_stat_activity a USING (pid)
               WHERE NOT l.granted AND a.datname = current_database() AND a.usename = 'afldb_import'`;
            waiting = w.n > 0;
            if (!waiting) await new Promise((resolve) => setTimeout(resolve, 100));
          }
          expect(waiting, `the stage waits for the uncommitted decision\n${stderr}`).toBe(true);
        } finally {
          release();
          await Promise.allSettled([decision, exit]);
        }
        expect(await decision).toMatchObject({ ok: true });
        expect(await exit, stderr).toBe(0);
        expect(stageResult(stdout)).toMatchObject({ counts: { filed: 0 }, affected: false, open: 0, rows: 1, disputed: false });
      } finally {
        await importSql.end({ timeout: 5 });
        await sql.begin(async (tx) => {
          await tx`ALTER TABLE data_issue_adjudications DISABLE TRIGGER data_issue_adjudications_append_only`;
          await tx`DELETE FROM data_issue_adjudications WHERE admin_user_id = ${admin.id}`;
          await tx`ALTER TABLE data_issue_adjudications ENABLE TRIGGER data_issue_adjudications_append_only`;
        });
        await sql`DELETE FROM data_edits WHERE table_name = 'players' AND row_id = ANY(${players})`;
        await sql`DELETE FROM external_identities WHERE player_id = ANY(${players})`;
        await cleanupIssue090Fixtures();
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
    }, 240_000);

    // Cycle 27 Dec (review LOW-1): the REAL stage main(), paused after it has read the stored dates. Only its snapshot files
    // are replaced (one page row) and its COMMIT is withheld, so nothing it writes outlives the run.
    const PAUSED_MAIN = String.raw`
import json, sys
sys.path.insert(0, "tools/migration")
import enrich_birth_dates_afltables as m

path, pid = sys.argv[1], int(sys.argv[2])
connect, derive, held = m.connect_pg, m.disagreement_assertions, []

class NoCommit:
    def __init__(self, conn): self.conn = conn
    def __getattr__(self, name): return getattr(self.conn, name)
    def commit(self): pass

def connect_once(dsn):
    held.append(connect(dsn))
    return NoCommit(held[0])

paused = []
def derive_then_pause(*args):
    out = derive(*args)
    if not paused:
        paused.append(True)
        print("DATES-READ", flush=True)
        sys.stdin.readline()
    return out

m.connect_pg, m.disagreement_assertions = connect_once, derive_then_pause
m.verified_files = lambda *a: []
m.read_rows = lambda *a: [{"profile_path": path, "dob": "1990-02-02"}]
sys.argv = ["enrich_birth_dates_afltables.py", "--label", "i419-paused"]
rc = m.main()
with held[0].cursor() as cur:
    cur.execute("""SELECT details -> 'disputed_by' -> %s -> 0 ->> 'existing_at_detection' FROM data_issues
                    WHERE entity_type = 'player' AND entity_id = %s AND issue_type = 'dob_conflict' AND resolved_at IS NULL""",
                (m.PASS_KEY, pid))
    print(json.dumps({"rc": rc, "open_against": [r[0] for r in cur.fetchall()]}))
held[0].rollback()
held[0].close()
`;
    // `open`: the correction and its acceptance are not committed yet when the stage arrives, so the stage must wait for them on
    // the issue row BEFORE it reads the dates. Without that lock it reads the old date and files the accepted issue again.
    it.each(['finished', 'open'] as const)('the stage judges the date stored when it writes, not the date it read when it started (acceptance %s)', async (acceptance) => {
      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role) VALUES ('i419-dob-stale@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
      const importSql = postgres(process.env.AFLDB_TEST_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
      const path = 'players/I/I419_S.html';
      const { pid } = stage('file', null, path, 'S');
      const paused = async (meanwhile: () => Promise<unknown>, resumed?: () => Promise<unknown>) => {
        const child = spawn(python, ['-c', PAUSED_MAIN, path, String(pid)], { cwd: root,
          env: { ...process.env, AFLDB_IMPORT_DATABASE_URL: process.env.AFLDB_TEST_IMPORT_DATABASE_URL } });
        let output = '';
        const exit = new Promise<number | null>((resolve) => { child.on('close', resolve); });
        const read = new Promise<void>((resolve) => {
          child.stdout.on('data', (chunk) => { output += String(chunk); if (output.includes('DATES-READ')) resolve(); });
        });
        child.stderr.on('data', (chunk) => { output += String(chunk); });
        try {
          await Promise.race([read, exit]);
          expect(output).toContain('DATES-READ');
          await meanwhile();
          child.stdin.end('\n');
          await resumed?.();
        } finally {
          if (!child.stdin.writableEnded) child.stdin.end('\n');
          await exit;
        }
        expect(await exit, output).toBe(0);
        return JSON.parse(output.trim().split('\n').pop()!) as { rc: number; open_against: string[] };
      };
      try {
        await sql`
          INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
          VALUES ((SELECT id FROM sources WHERE key = 'afltables'), ${path}, ${pid}, 'unique', 'afltables_profile_url')`;
        // The stage refuses to commit while a stored date has no evidence row.
        await sql`
          WITH e AS (INSERT INTO player_birth_evidence (player_id, source_id, external_id, dob, evidence_type, confidence, occurrences)
                     SELECT ${pid}, id, ${path}, '1990-01-01', 'i419_fixture', 'sourced', 1 FROM sources WHERE key = 'manual_admin_edit'
                     RETURNING id)
          UPDATE players SET dob_evidence_id = e.id FROM e WHERE players.id = ${pid}`;

        if (acceptance === 'open') {
          // As on every run but the first: the page's evidence row exists. A new one would wait for the player row (its foreign key)
          // before the stage reaches the issues, and the lock under test would not be needed.
          await sql`
            INSERT INTO player_birth_evidence (player_id, source_id, external_id, dob, evidence_type, confidence, occurrences)
            SELECT ${pid}, id, ${path}, '1990-02-02', 'club_all_time_list', 'sourced', 1 FROM sources WHERE key = 'afltables'`;
          let commit!: () => void;
          const gate = new Promise<void>((resolve) => { commit = resolve; });
          let decided!: () => void;
          const isDecided = new Promise<void>((resolve) => { decided = resolve; });
          let deciding: Promise<unknown> = Promise.resolve();
          try {
            expect(await paused(async () => {
              deciding = sql.begin(async (tx) => {
                await tx`UPDATE players SET dob = '1990-01-05' WHERE id = ${pid}`;
                const [{ id }] = await tx<{ id: string }[]>`
                  SELECT id::text AS id FROM data_issues WHERE entity_type = 'player' AND entity_id = ${pid} AND resolved_at IS NULL`;
                const token = (await readBirthDateEvidenceToken(tx, id))!;
                expect(await acceptBirthDateDiscrepancyLocked(tx, {
                  issueId: id, evidenceToken: token, reason: 'Reviewed: the corrected date is kept (fixture).', adminUserId: admin.id }))
                  .toMatchObject({ ok: true });
                decided();
                await gate;
              });
              await Promise.race([isDecided, deciding]);
            }, async () => {
              let waiting = 0;
              for (let i = 0; i < 2_000 && waiting === 0; i += 1) {
                [{ waiting }] = await sql<{ waiting: number }[]>`
                  SELECT count(DISTINCT l.pid)::int AS waiting FROM pg_locks l JOIN pg_stat_activity a USING (pid)
                   WHERE NOT l.granted AND a.datname = current_database() AND a.usename = 'afldb_import'`;
                if (waiting === 0) await new Promise((resolve) => setTimeout(resolve, 10));
              }
              commit();
              await deciding;
              expect(waiting, 'the stage waits for the open acceptance').toBe(1);
            })).toEqual({ rc: 0, open_against: [] });
          } finally {
            commit();
            await Promise.allSettled([deciding]);
          }
          return;
        }

        // The administrator corrects the date and accepts the issue after the stage read the old date: nothing is filed.
        expect(await paused(async () => {
          await sql`UPDATE players SET dob = '1990-01-05' WHERE id = ${pid}`;
          const [{ id }] = await sql<{ id: string }[]>`
            SELECT id::text AS id FROM data_issues WHERE entity_type = 'player' AND entity_id = ${pid} AND resolved_at IS NULL`;
          const token = (await readBirthDateEvidenceToken(sql, id))!;
          expect(await importSql.begin((tx) => acceptBirthDateDiscrepancyLocked(tx, {
            issueId: id, evidenceToken: token, reason: 'Reviewed: the corrected date is kept (fixture).', adminUserId: admin.id })))
            .toMatchObject({ ok: true });
        })).toEqual({ rc: 0, open_against: [] });

        // The other way round: the acceptance kept 5 January and the date moves on meanwhile, so the assertion is open
        // again, against the date stored now.
        expect(await paused(() => sql`UPDATE players SET dob = '1990-01-06' WHERE id = ${pid}`))
          .toEqual({ rc: 0, open_against: ['1990-01-06'] });
      } finally {
        await importSql.end({ timeout: 5 });
        await sql.begin(async (tx) => {
          await tx`ALTER TABLE data_issue_adjudications DISABLE TRIGGER data_issue_adjudications_append_only`;
          await tx`DELETE FROM data_issue_adjudications WHERE admin_user_id = ${admin.id}`;
          await tx`ALTER TABLE data_issue_adjudications ENABLE TRIGGER data_issue_adjudications_append_only`;
        });
        await sql`DELETE FROM data_edits WHERE table_name = 'players' AND row_id = ${pid}`;
        await sql`UPDATE players SET dob_evidence_id = NULL WHERE id = ${pid}`;
        await sql`DELETE FROM player_birth_evidence WHERE player_id = ${pid}`;
        await cleanupIssue090Fixtures();
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
    }, 240_000);

    // Cycle 23 Dec b, owner validation item "NULL handling", in PostgreSQL itself (no table is written): a missing stored
    // date, a missing or non-numeric game count and missing assertion fields become JSON null, never SQL NULL, so the
    // evidence and its fingerprint always exist and are stable; a JSON null compares equal to itself, so a NULL stored
    // date accepted stays covered, while a NULL date is never covered by a real one, nor an empty assertion list by anything.
    it('evidence, fingerprint and cover are defined and stable on NULL stored dates and missing fields', async () => {
      const assertion = { external_id: 'players/I/I419_N.html', asserted: '1990-01-02' };
      const rows = await sql.unsafe<{ label: string; evidence: string; fingerprint: string | null; covered: boolean | null }[]>(`
        WITH cases(label, details, dob) AS (VALUES
               ('null-dob',         $1::text::jsonb, NULL::date),
               ('real-dob',         $1::text::jsonb, DATE '1990-01-01'),
               ('no-disputed-by',   '{}'::jsonb, NULL::date),
               ('disputed-by-text', '{"disputed_by": "x"}'::jsonb, NULL::date)),
             ev AS (SELECT label, ${dobEvidenceSql('d', 'p')} AS evidence
                      FROM (SELECT label, details FROM cases) d JOIN (SELECT label AS l, dob FROM cases) p ON p.l = d.label)
        SELECT e.label, e.evidence::text AS evidence, ${fingerprintSql('e.evidence')} AS fingerprint,
               ${dobEvidenceCoveredSql('(SELECT n.evidence FROM ev n WHERE n.label = \'null-dob\')', 'e.evidence')} AS covered
          FROM ev e ORDER BY e.label`, [JSON.stringify({ disputed_by: { afltables: [assertion] } })]);
      const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
      for (const r of rows) {
        expect(r.fingerprint, r.label).toMatch(/^[0-9a-f]{32}$/);
        expect(r.fingerprint, r.label).toBe(createHash('md5').update(r.evidence).digest('hex'));   // md5(evidence::text)
        expect(r.covered, r.label).not.toBeNull();
      }
      expect(JSON.parse(byLabel['null-dob'].evidence)).toEqual({ stored_dob: null, assertions: [{
        pass_key: 'afltables', external_id: assertion.external_id, asserted: assertion.asserted, existing_at_detection: null }] });
      expect(byLabel['null-dob'].covered).toBe(true);                    // JSON null = JSON null: the accepted evidence
      expect(byLabel['real-dob'].covered).toBe(false);                   // a stored date appeared: not the accepted evidence
      expect(byLabel['real-dob'].fingerprint).not.toBe(byLabel['null-dob'].fingerprint);
      expect(JSON.parse(byLabel['no-disputed-by'].evidence)).toEqual({ stored_dob: null, assertions: [] });
      expect(byLabel['no-disputed-by'].covered).toBe(false);             // nothing asserted: never covered
      expect(byLabel['disputed-by-text'].evidence).toBe(byLabel['no-disputed-by'].evidence);
      expect(byLabel['disputed-by-text'].covered).toBe(false);

      const games = await sql.unsafe<{ label: string; evidence: string; fingerprint: string | null }[]>(`
        SELECT d.label, ${backlogEvidenceSql('d')}::text AS evidence, ${fingerprintSql(backlogEvidenceSql('d'))} AS fingerprint
          FROM (VALUES ('absent', '{}'::jsonb), ('json-null', '{"reported_games": null}'::jsonb),
                       ('text', '{"reported_games": "3"}'::jsonb), ('number', '{"reported_games": 3}'::jsonb)) d(label, details)
         ORDER BY d.label`);
      const g = Object.fromEntries(games.map((r) => [r.label, r]));
      for (const label of ['absent', 'json-null', 'text']) {
        expect(g[label].evidence, label).toBe('{"reported_games": null}');
        expect(g[label].fingerprint, label).toBe(g.absent.fingerprint);
      }
      expect(g.number.evidence).toBe('{"reported_games": 3}');
      expect(g.number.fingerprint).not.toBe(g.absent.fingerprint);
    });

    it('accepts through the admin path, survives an unchanged re-run, refiles a changed assertion, never writes the date', async () => {
      const reason = 'Club records and the birth register agree with the stored date (AFLDB-ISSUE-419 fixture).';
      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role) VALUES ('i419-dob-fixture@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
      const importSql = postgres(process.env.AFLDB_TEST_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
      let pid: number | null = null;
      const extraPlayers: number[] = [];
      const playerIds = () => [...(pid === null ? [] : [pid]), ...extraPlayers];
      const SUBJECT = 'afltables:players/I/I419_A.html';
      const ledgerFor = async (subject: string) => (await sql<{
        id: string; decision: string; reason: string; adminUserId: number; supersedesId: string | null;
        evidence: Record<string, unknown>; fingerprintOk: boolean;
      }[]>`
        SELECT id::text AS id, decision, reason, admin_user_id AS "adminUserId", supersedes_id::text AS "supersedesId",
               evidence, evidence_fingerprint = md5(evidence::text) AS "fingerprintOk"
          FROM data_issue_adjudications WHERE issue_type = 'dob_conflict' AND subject_key = ${subject} ORDER BY data_issue_adjudications.id`);
      try {
        const filed = stage('file', null);
        pid = filed.pid;
        expect(filed).toMatchObject({ counts: { filed: 1, updated: 0, removed: 0 }, open: 1, dob: '1990-01-01', disputed: true });

        const [row0] = await sql<{ id: string; details: { disputed_by: unknown } }[]>`
          SELECT id::text AS id, details FROM data_issues
           WHERE entity_type = 'player' AND entity_id = ${pid} AND issue_type = 'dob_conflict' AND resolved_at IS NULL`;
        // The token the page renders into the form (read model, app role) is the one the mutation recomputes.
        const shown = (await listBirthDateDisagreements({ filter: 'open', limit: 1000 }, sql)).rows.find((r) => r.issueId === row0.id);
        expect(shown).toMatchObject({ playerId: pid, storedDob: '1990-01-01' });
        expect(shown!.assertions.length).toBeGreaterThan(0);
        const open = { ...row0, token: shown!.evidenceToken };
        expect(await readBirthDateEvidenceToken(sql, open.id)).toBe(open.token);
        const accept = (over: Partial<Parameters<typeof acceptBirthDateDiscrepancyLocked>[1]> = {}) => importSql.begin((tx) =>
          acceptBirthDateDiscrepancyLocked(tx, { issueId: open.id, evidenceToken: open.token, reason, adminUserId: admin.id, ...over }));
        const unchanged = async () => {
          const [state] = await sql<{ resolved: boolean; dob: string; disputed: boolean; edits: number }[]>`
            SELECT (SELECT resolved_at IS NOT NULL FROM data_issues WHERE id = ${open.id}::bigint) AS resolved,
                   (SELECT dob::text FROM players WHERE id = ${pid}) AS dob,
                   (SELECT dob_disputed FROM players WHERE id = ${pid}) AS disputed,
                   (SELECT count(*)::int FROM data_edits WHERE table_name = 'players' AND row_id = ${pid}) AS edits`;
          expect(state).toEqual({ resolved: false, dob: '1990-01-01', disputed: true, edits: 0 });
        };

        // Review RE LOW-1, a real race: another session changes the stored date while the acceptance is in flight.
        // The acceptance takes the issue lock, waits on the player lock, and then must refuse: the administrator
        // never saw the new date.
        {
          let locked!: () => void;
          let release!: () => void;
          const isLocked = new Promise<void>((resolve) => { locked = resolve; });
          const gate = new Promise<void>((resolve) => { release = resolve; });
          const holder = sql.begin(async (t) => {
            await t`UPDATE players SET dob = '1990-01-02' WHERE id = ${pid}`;
            locked();
            await gate;
          });
          await isLocked;
          const pending = accept();
          await new Promise((resolve) => setTimeout(resolve, 1000));
          release();
          await holder;
          expect(await pending).toMatchObject({ ok: false, error: expect.stringContaining('evidence changed') });
          expect(await readBirthDateEvidenceToken(sql, open.id)).not.toBe(open.token);
          await sql`UPDATE players SET dob = '1990-01-01' WHERE id = ${pid}`;
          expect(await readBirthDateEvidenceToken(sql, open.id)).toBe(open.token);
          await unchanged();
        }

        // Review RE LOW-3, a real lock: while another session holds the issue row (as the birth-date stage does), the
        // admin path's own connection gives up after its lock timeout with the retryable message, and changes nothing.
        {
          let locked!: () => void;
          let release!: () => void;
          const isLocked = new Promise<void>((resolve) => { locked = resolve; });
          const gate = new Promise<void>((resolve) => { release = resolve; });
          const holder = sql.begin(async (t) => {
            await t`SELECT id FROM data_issues WHERE id = ${open.id}::bigint FOR UPDATE`;
            locked();
            await gate;
          });
          await isLocked;
          const savedUrl = process.env.AFLDB_IMPORT_DATABASE_URL;
          process.env.AFLDB_IMPORT_DATABASE_URL = process.env.AFLDB_TEST_IMPORT_DATABASE_URL;
          const t0 = Date.now();
          try {
            expect(await acceptBirthDateDiscrepancy({ issueId: open.id, evidenceToken: open.token, reason, adminUserId: admin.id }))
              .toEqual({ ok: false, error: ACCEPTANCE_BUSY });
          } finally {
            process.env.AFLDB_IMPORT_DATABASE_URL = savedUrl;
            release();
            await holder;
          }
          const waited = Date.now() - t0;
          expect(waited).toBeGreaterThanOrEqual(4_500);
          expect(waited).toBeLessThan(20_000);
          await unchanged();
        }

        // Refused: no reason, or evidence other than what the administrator was shown. Nothing changes.
        expect(await accept({ reason: '' })).toMatchObject({ ok: false, error: expect.stringContaining('required') });
        expect(await accept({ evidenceToken: '0'.repeat(32) })).toMatchObject({ ok: false, error: expect.stringContaining('evidence changed') });
        const [{ n: editsBefore }] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM data_edits WHERE table_name = 'players' AND row_id = ${pid}`;
        expect(editsBefore).toBe(0);

        // AFLDB-ISSUE-421: the decision is keyed on the player's durable identity; a player with none is refused
        // (nothing changes), because the acceptance could not be carried across a promotion.
        expect(await accept()).toMatchObject({ ok: false, error: expect.stringContaining('no durable identity') });
        await unchanged();
        await sql`
          INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
          VALUES ((SELECT id FROM sources WHERE key = 'afltables'), 'players/I/I419_A.html', ${pid}, 'unique', 'afltables_profile_url')`;

        const accepted = await accept();
        expect(accepted).toMatchObject({ ok: true, issueId: open.id, resolution: `accepted: ${reason}` });
        const [row] = await sql<{ resolved: boolean; resolution: string; details: Record<string, unknown> }[]>`
          SELECT resolved_at IS NOT NULL AS resolved, resolution, details FROM data_issues WHERE id = ${open.id}::bigint`;
        expect(row.resolved).toBe(true);
        expect(row.details.disputed_by).toEqual(open.details.disputed_by);   // the adjudicated assertions, untouched
        expect(row.details.acceptance).toEqual({
          version: 2, workflow: 'AFLDB-ISSUE-419', adjudication_id: Number(accepted.ok && accepted.adjudicationId),
          admin_user_id: admin.id, reason, stored_dob: '1990-01-01',
        });
        // AFLDB-ISSUE-421: the durable decision, keyed on the identity and the exact evidence, in the same transaction.
        const ledger0 = await ledgerFor(SUBJECT);
        expect(ledger0).toEqual([{
          id: accepted.ok ? accepted.adjudicationId : '', decision: 'accepted', reason, adminUserId: admin.id, supersedesId: null,
          evidence: { stored_dob: '1990-01-01', assertions: [{ pass_key: 'afltables_club_list', external_id: 'players/I/I419_A.html',
            asserted: '1990-02-02', existing_at_detection: '1990-01-01' }] },
          fingerprintOk: true,
        }]);
        const [player] = await sql<{ dob: string; disputed: boolean }[]>`
          SELECT dob::text AS dob, dob_disputed AS disputed FROM players WHERE id = ${pid}`;
        expect(player).toEqual({ dob: '1990-01-01', disputed: false });
        const edits = await sql<{ fieldGroup: string; adminUserId: number; note: string; oldValues: unknown; newValues: unknown }[]>`
          SELECT field_group AS "fieldGroup", admin_user_id AS "adminUserId", note, old_values AS "oldValues", new_values AS "newValues"
            FROM data_edits WHERE table_name = 'players' AND row_id = ${pid}`;
        expect(edits).toEqual([{
          fieldGroup: 'dob_conflict_accepted', adminUserId: admin.id, note: reason,
          oldValues: { data_issue_id: open.id, resolved: false, dob_disputed: true, dob: '1990-01-01' },
          newValues: { data_issue_id: open.id, adjudication_id: accepted.ok ? accepted.adjudicationId : '', resolved: true,
            resolution: `accepted: ${reason}`, dob_disputed: false, dob: '1990-01-01' },
        }]);
        expect(await accept()).toMatchObject({ ok: false, error: expect.stringContaining('already resolved') });

        // The real stage, unchanged assertion: nothing filed, nothing flagged, the date untouched.
        const rerun = stage('rerun', pid);
        expect(rerun).toMatchObject({ counts: { filed: 0, updated: 0, removed: 0 }, affected: false, open: 0, rows: 1,
          dob: '1990-01-01', disputed: false });
        // Material change (another asserted date): filed again and flagged (rolled back), the date still untouched.
        const changed = stage('changed', pid);
        expect(changed).toMatchObject({ counts: { filed: 1, removed: 0 }, affected: true, open: 1, rows: 2,
          dob: '1990-01-01', disputed: true });
        const [after] = await sql<{ open: number; disputed: boolean }[]>`
          SELECT (SELECT count(*)::int FROM data_issues WHERE entity_type = 'player' AND entity_id = ${pid}
                    AND issue_type = 'dob_conflict' AND resolved_at IS NULL) AS open,
                 (SELECT dob_disputed FROM players WHERE id = ${pid}) AS disputed`;
        expect(after).toEqual({ open: 0, disputed: false });

        // ---- AFLDB-ISSUE-421: the acceptance survives a rebuild of data_issues ---------------------------------
        const adjudicationId = accepted.ok ? accepted.adjudicationId : '';
        const audits = async () => {
          const [n] = await sql<{ edits: number; activity: number; ledger: number }[]>`
            SELECT (SELECT count(*)::int FROM data_edits WHERE table_name = 'players' AND row_id = ANY(${playerIds()})) AS edits,
                   (SELECT count(*)::int FROM auth_audit_log) AS activity,
                   (SELECT count(*)::int FROM data_issue_adjudications WHERE subject_key LIKE 'afltables:players/I/I419_%') AS ledger`;
          return n;
        };
        const replay = async () => {
          const report = await importSql.begin((tx) => replayDataIssueAdjudications(tx));
          return report.results.filter((r) => r.subjectKey.startsWith('afltables:players/I/I419_'));
        };
        const issuesOf = (playerId: number) => sql<{ open: boolean; resolution: string | null; details: Record<string, unknown> }[]>`
          SELECT resolved_at IS NULL AS open, resolution, details FROM data_issues
           WHERE entity_type = 'player' AND entity_id = ${playerId} AND issue_type = 'dob_conflict' ORDER BY id`;
        const disputed = async (playerId: number) =>
          (await sql<{ d: boolean }[]>`SELECT dob_disputed AS d FROM players WHERE id = ${playerId}`)[0].d;
        // A rebuild replaces data_issues with the writers' output: the human resolution is gone, the issue is filed open.
        const rebuildIssues = async (playerId: number) => {
          await sql`DELETE FROM data_issues WHERE entity_type = 'player' AND entity_id = ${playerId} AND issue_type = 'dob_conflict'`;
          await sql`UPDATE players SET dob_disputed = false WHERE id = ${playerId}`;
        };
        const before421 = await audits();

        // (a) The rebuilt copy re-files the issue open (the defect); the replay puts the acceptance back on it, with the
        // original reason and administrator, and writes no audit row (the decision was audited when it was made).
        await rebuildIssues(pid);
        expect(stage('file', pid)).toMatchObject({ counts: { filed: 1 }, open: 1, rows: 1, disputed: true });
        expect(await replay()).toEqual([{ adjudicationId, issueType: 'dob_conflict', subjectKey: SUBJECT, outcome: 'applied',
          issueId: expect.any(String), playerId: pid }]);
        const [replayed] = await issuesOf(pid);
        expect(replayed).toMatchObject({ open: false, resolution: `accepted: ${reason}` });
        expect(replayed.details.acceptance).toMatchObject({ version: 2, adjudication_id: Number(adjudicationId),
          admin_user_id: admin.id, reason, stored_dob: '1990-01-01',
          replayed: { tool: 'tools/migration/replay_data_issue_adjudications.ts' } });
        expect(await disputed(pid)).toBe(false);
        expect(await audits()).toEqual(before421);
        // (b) Idempotent: a second replay and an unchanged writer run change nothing, and nothing is duplicated.
        expect((await replay()).map((r) => r.outcome)).toEqual(['already_applied']);
        expect(stage('rerun', pid)).toMatchObject({ counts: { filed: 0, updated: 0, removed: 0 }, open: 0, rows: 1, disputed: false });
        expect(await audits()).toEqual(before421);

        // (c) Changed source evidence: re-evaluated, never auto-accepted; the acceptance stays in the ledger as history.
        await rebuildIssues(pid);
        expect(stage('changed_commit', pid)).toMatchObject({ counts: { filed: 1 }, open: 1, disputed: true });
        expect((await replay()).map((r) => r.outcome)).toEqual(['evidence_changed']);
        expect((await issuesOf(pid)).map((r) => r.open)).toEqual([true]);
        expect(await disputed(pid)).toBe(true);
        // The same date asserted by ANOTHER source record of the same person is not the record that was accepted.
        await rebuildIssues(pid);
        expect(stage('file', pid, 'players/I/I419_A_other.html')).toMatchObject({ counts: { filed: 1 }, open: 1 });
        expect((await replay()).map((r) => r.outcome)).toEqual(['evidence_changed']);
        expect(await disputed(pid)).toBe(true);
        // The stored date moved (another baseline): not the evidence that was accepted either.
        await rebuildIssues(pid);
        await sql`UPDATE players SET dob = '1990-01-05' WHERE id = ${pid}`;
        expect(stage('file', pid)).toMatchObject({ counts: { filed: 1 }, open: 1 });
        expect((await replay()).map((r) => r.outcome)).toEqual(['evidence_changed']);
        await sql`UPDATE players SET dob = '1990-01-01' WHERE id = ${pid}`;
        expect(await audits()).toEqual(before421);

        // (d) A different person never receives it, even presenting identical evidence (same record path, same date).
        await rebuildIssues(pid);
        const other = stage('file', null, 'players/I/I419_A.html', 'B');
        await sql`
          INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
          VALUES ((SELECT id FROM sources WHERE key = 'afltables'), 'players/I/I419_B.html', ${other.pid}, 'unique', 'afltables_profile_url')`;
        extraPlayers.push(other.pid);
        // Identity isolation includes the NAME: the other person now carries exactly the accepted person's name. Nothing
        // is ever matched by name, so it still never receives the acceptance (asserted after the replay below).
        await sql`UPDATE players o SET display_name = p.display_name, sort_name = p.sort_name, search_name = p.search_name
                    FROM players p WHERE o.id = ${other.pid} AND p.id = ${pid}`;
        const [sameName] = await sql<{ n: number }[]>`
          SELECT count(DISTINCT id)::int AS n FROM players WHERE id IN (${pid}, ${other.pid})
           GROUP BY display_name, sort_name, search_name`;
        expect(sameName.n).toBe(2);
        // (e) The person's durable identity now resolves to a RENUMBERED row (what a rebuild does to players.id):
        // the acceptance follows the identity, not the id.
        const renumbered = stage('file', null, 'players/I/I419_A.html', 'R');
        extraPlayers.push(renumbered.pid);
        await sql`UPDATE external_identities SET player_id = ${renumbered.pid}
                   WHERE external_id = 'players/I/I419_A.html' AND player_id = ${pid}`;
        const applied = await replay();
        expect(applied).toEqual([expect.objectContaining({ subjectKey: SUBJECT, outcome: 'applied', playerId: renumbered.pid })]);
        expect((await issuesOf(renumbered.pid)).map((r) => [r.open, r.resolution])).toEqual([[false, `accepted: ${reason}`]]);
        expect((await issuesOf(other.pid)).map((r) => r.open)).toEqual([true]);   // untouched
        expect(await disputed(other.pid)).toBe(true);
        expect(await disputed(renumbered.pid)).toBe(false);

        // (f) Missing and conflicting identities: reported, never guessed.
        await sql`UPDATE external_identities SET player_id = ${pid}
                   WHERE external_id = 'players/I/I419_A.html' AND player_id = ${renumbered.pid}`;
        await sql`DELETE FROM external_identities WHERE external_id = 'players/I/I419_A.html'`;
        expect((await replay()).map((r) => r.outcome)).toEqual(['unresolved_identity']);
        // The person now holds two AFL Tables profiles (an unreconciled merge): which person was meant is not settled.
        await sql`
          INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
          VALUES ((SELECT id FROM sources WHERE key = 'afltables'), 'players/I/I419_A.html', ${pid}, 'unique', 'afltables_profile_url'),
                 ((SELECT id FROM sources WHERE key = 'afltables'), 'players/I/I419_A2.html', ${pid}, 'resolved', 'afltables_profile_url')`;
        expect((await replay()).map((r) => r.outcome)).toEqual(['ambiguous_identity']);
        await sql`DELETE FROM external_identities WHERE external_id = 'players/I/I419_A2.html'`;
        expect(await audits()).toEqual(before421);

        // (g) Rollback and recovery: a replay that fails part-way commits nothing.
        await rebuildIssues(pid);
        stage('file', pid);
        await expect(importSql.begin(async (tx) => {
          await replayDataIssueAdjudications(tx);
          throw new Error('simulated failure after the replay');
        })).rejects.toThrow('simulated failure');
        expect((await issuesOf(pid)).map((r) => r.open)).toEqual([true]);
        expect((await replay()).map((r) => r.outcome)).toEqual(['applied']);       // recovery: simply run it again
        expect(await disputed(pid)).toBe(false);

        // (h) Two replays at once (cycle 23 Dec b, owner validation item "concurrent replay"). The first has applied the
        // acceptance and holds the issue row, uncommitted; the second waits on that row (pg_locks), then, once the first
        // commits, finds no open issue and reports already_applied. Applied exactly once: one resolved row, no audit.
        await rebuildIssues(pid);
        stage('file', pid);
        {
          const secondSql = postgres(process.env.AFLDB_TEST_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
          try {
            let firstApplied!: (outcomes: string[]) => void;
            let releaseFirst!: () => void;
            const firstOutcomes = new Promise<string[]>((resolve) => { firstApplied = resolve; });
            const firstGate = new Promise<void>((resolve) => { releaseFirst = resolve; });
            const first = importSql.begin(async (tx) => {
              const report = await replayDataIssueAdjudications(tx);
              firstApplied(report.results.filter((r) => r.subjectKey === SUBJECT).map((r) => r.outcome));
              await firstGate;
            });
            expect(await Promise.race([firstOutcomes, first.then(() => ['first replay ended early'])])).toEqual(['applied']);
            let secondPid: number | undefined;
            const second = secondSql.begin(async (tx) => {
              secondPid = (await tx<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`)[0].pid;
              return (await replayDataIssueAdjudications(tx)).results.filter((r) => r.subjectKey === SUBJECT);
            });
            let waiting = false;
            for (let i = 0; i < 300 && !waiting; i += 1) {
              const [w] = secondPid === undefined ? [{ n: 0 }] : await sql<{ n: number }[]>`
                SELECT count(*)::int AS n FROM pg_locks WHERE pid = ${secondPid} AND NOT granted`;
              waiting = w.n > 0;
              if (!waiting) await new Promise((resolve) => setTimeout(resolve, 100));
            }
            releaseFirst();
            expect(waiting, 'the second replay waits on the first one\'s issue row').toBe(true);
            await first;
            expect((await second).map((r) => [r.outcome, r.playerId])).toEqual([['already_applied', pid]]);
          } finally {
            await secondSql.end({ timeout: 5 });
          }
        }
        expect((await issuesOf(pid)).map((r) => [r.open, r.resolution])).toEqual([[false, `accepted: ${reason}`]]);
        expect(await disputed(pid)).toBe(false);
        expect(await audits()).toEqual(before421);

        // ---- AFLDB-ISSUE-419 Q2: the audited reopen ----------------------------------------------------------
        const [resolvedRow] = await sql<{ id: string }[]>`
          SELECT id::text AS id FROM data_issues WHERE entity_type = 'player' AND entity_id = ${pid} AND issue_type = 'dob_conflict'`;
        const reopenReason = 'The register entry was misread; this needs a fresh look (AFLDB-ISSUE-419 fixture).';
        const reopened = await importSql.begin((tx) => reopenDiscrepancyLocked(tx, {
          issueType: 'dob_conflict', issueId: resolvedRow.id, reason: reopenReason, adminUserId: admin.id }));
        expect(reopened).toMatchObject({ ok: true, resolvedIssueId: resolvedRow.id });
        const rows = await issuesOf(pid);
        expect(rows.map((r) => r.open)).toEqual([false, true]);                    // the acceptance row is KEPT
        expect(rows[0].details.reopened).toMatchObject({ admin_user_id: admin.id, reason: reopenReason });
        expect(rows[1].details.disputed_by).toEqual(rows[0].details.disputed_by);
        expect(rows[1].details.acceptance).toBeUndefined();
        expect(await disputed(pid)).toBe(true);
        const ledger1 = await ledgerFor(SUBJECT);
        expect(ledger1.map((l) => [l.decision, l.supersedesId])).toEqual([['accepted', null], ['reopened', adjudicationId]]);
        expect(ledger1[1]).toMatchObject({ reason: reopenReason, adminUserId: admin.id, evidence: ledger1[0].evidence });
        // The writer keeps the reopened assertion open (no refile, no removal, no duplicate); the replay leaves it open.
        expect(stage('rerun', pid)).toMatchObject({ counts: { filed: 0, removed: 0 }, open: 1, rows: 2, disputed: true });
        expect((await replay()).map((r) => r.outcome)).toEqual(['reopened']);
        // A reopened acceptance cannot be reopened twice.
        expect(await importSql.begin((tx) => reopenDiscrepancyLocked(tx, {
          issueType: 'dob_conflict', issueId: resolvedRow.id, reason: reopenReason, adminUserId: admin.id })))
          .toMatchObject({ ok: false });
        // And after a rebuild the reopen holds: the issue stays open.
        await rebuildIssues(pid);
        stage('file', pid);
        expect((await replay()).map((r) => r.outcome)).toEqual(['reopened']);
        expect(await disputed(pid)).toBe(true);

        // Review RP LOW-1: an acceptance recorded under an administrator token stays reopenable after the player later
        // gains an AFL Tables identity. The reopen follows the subject the ledger recorded for that acceptance; before
        // the fix it derived today's key (the AFL Tables path), found no decision there and refused.
        {
          const token = 'i419-low1-token';
          const tokenSubject = `manual_admin_edit:${token}`;
          const tokenPlayer = stage('file', null, 'players/I/I419_T.html', 'T');
          extraPlayers.push(tokenPlayer.pid);
          await sql`
            INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
            VALUES ((SELECT id FROM sources WHERE key = 'manual_admin_edit'), ${token}, ${tokenPlayer.pid}, 'resolved', 'manual_admin_edit')`;
          const [openT] = await sql<{ id: string }[]>`
            SELECT id::text AS id FROM data_issues
             WHERE entity_type = 'player' AND entity_id = ${tokenPlayer.pid} AND issue_type = 'dob_conflict' AND resolved_at IS NULL`;
          const shownT = (await listBirthDateDisagreements({ filter: 'open', limit: 1000 }, sql)).rows.find((r) => r.issueId === openT.id);
          const acceptedT = await importSql.begin((tx) => acceptBirthDateDiscrepancyLocked(tx, {
            issueId: openT.id, evidenceToken: shownT!.evidenceToken, reason, adminUserId: admin.id }));
          expect(acceptedT).toMatchObject({ ok: true, issueId: openT.id, subjectKey: tokenSubject });
          await sql`
            INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
            VALUES ((SELECT id FROM sources WHERE key = 'afltables'), 'players/I/I419_T.html', ${tokenPlayer.pid}, 'unique', 'afltables_profile_url')`;
          // Review RP round 2 R2-LOW-2, a real lock collision. Another session holds the player row, as a birth-date
          // acceptance or the replay does just before it takes the per-subject advisory lock, when the reopen starts.
          // The reopen must wait on the player row WITHOUT holding the subject lock, so that session can still take the
          // subject lock and finish. Before the fix the reopen took the subject lock first and then waited for the
          // player: the other session's subject lock then deadlocked (40P01).
          let reopenPid: number | undefined;
          let heldPlayer!: () => void;
          let releaseHolder!: () => void;
          const playerHeld = new Promise<void>((resolve) => { heldPlayer = resolve; });
          const holderGate = new Promise<void>((resolve) => { releaseHolder = resolve; });
          let subjectLockTaken = false;
          const holder = sql.begin(async (t) => {
            await t`SELECT id FROM players WHERE id = ${tokenPlayer.pid} FOR UPDATE`;
            heldPlayer();
            await holderGate;
            await t`SELECT set_config('lock_timeout', '3s', true)`;
            await t`SELECT pg_advisory_xact_lock(hashtextextended(${'data_issue_adjudications:dob_conflict:' + tokenSubject}, 421))::text AS locked`;
            subjectLockTaken = true;
          });
          await playerHeld;
          const reopenDone = importSql.begin(async (tx) => {
            reopenPid = (await tx<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`)[0].pid;
            return reopenDiscrepancyLocked(tx, { issueType: 'dob_conflict', issueId: openT.id, reason: reopenReason, adminUserId: admin.id });
          });
          // Release the holder even when an assertion below fails, so the failure is reported as itself and the fixture
          // cleanup is not left blocked behind two open transactions (review RQ LOW-1).
          try {
            let waiting = false;
            for (let i = 0; i < 300 && !waiting; i += 1) {
              const [w] = reopenPid === undefined ? [{ n: 0 }] : await sql<{ n: number }[]>`
                SELECT count(*)::int AS n FROM pg_locks WHERE pid = ${reopenPid} AND NOT granted`;
              waiting = w.n > 0;
              if (!waiting) await new Promise((resolve) => setTimeout(resolve, 100));
            }
            expect(waiting, 'the reopen waits on the held player row').toBe(true);
            const [advisory] = await sql<{ n: number }[]>`
              SELECT count(*)::int AS n FROM pg_locks WHERE pid = ${reopenPid!} AND locktype = 'advisory' AND granted`;
            expect(advisory.n, 'the waiting reopen holds no subject lock').toBe(0);
            releaseHolder();
            await holder;                                                         // took the subject lock: no deadlock
            expect(subjectLockTaken).toBe(true);
          } finally {
            releaseHolder();
            await Promise.allSettled([holder, reopenDone]);
          }
          const reopenedT = await reopenDone;
          expect(reopenedT).toMatchObject({ ok: true, resolvedIssueId: openT.id, subjectKey: tokenSubject });
          expect((await ledgerFor(tokenSubject)).map((l) => l.decision)).toEqual(['accepted', 'reopened']);
          expect(await ledgerFor('afltables:players/I/I419_T.html')).toEqual([]);
          expect(await disputed(tokenPlayer.pid)).toBe(true);
        }
      } finally {
        await importSql.end({ timeout: 5 });
        // Append-only for every role (review RP LOW-3): the owner lifts the trigger for this fixture cleanup only.
        await sql.begin(async (tx) => {
          await tx`ALTER TABLE data_issue_adjudications DISABLE TRIGGER data_issue_adjudications_append_only`;
          await tx`DELETE FROM data_issue_adjudications
                    WHERE subject_key LIKE 'afltables:players/I/I419_%' OR subject_key LIKE 'manual_admin_edit:i419-%'`;
          await tx`ALTER TABLE data_issue_adjudications ENABLE TRIGGER data_issue_adjudications_append_only`;
        });
        if (pid !== null) await sql`DELETE FROM data_edits WHERE table_name = 'players' AND row_id = ANY(${playerIds()})`;
        await sql`DELETE FROM external_identities WHERE external_id LIKE 'players/I/I419_%' OR external_id LIKE 'i419-%'`;
        await cleanupIssue090Fixtures();
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
    }, 240_000);
  });

  // ---------------------------------------------------------------------
  // AFLDB-ISSUE-426: dob_internal_conflict (the register asserts more than
  // one date for one player) records its evidence, keeps one stable open row,
  // never applies a date, and holds an adjudication while the evidence holds.
  // ---------------------------------------------------------------------
  describe('AFLDB-ISSUE-426: internal register conflicts', () => {
    type InternalRow = { id: string; open: boolean; resolution: string | null; details: Record<string, unknown> };
    const internalRows = (playerId: number) => sql<InternalRow[]>`
      SELECT id::text AS id, resolved_at IS NULL AS open, resolution, details FROM data_issues
       WHERE entity_type = 'player' AND entity_id = ${playerId} AND issue_type = 'dob_internal_conflict' ORDER BY data_issues.id`;
    const playerState = async (playerId: number) => (await sql<{ dob: string | null; disputed: boolean; confidence: string }[]>`
      SELECT dob::text AS dob, dob_disputed AS disputed, dob_confidence::text AS confidence FROM players WHERE id = ${playerId}`)[0];
    // One register row per entry; the same profile under several entries is how the register comes to disagree.
    const register = (legacyId: number, profileUrl: string, dates: string[]) =>
      dates.map((dobRaw) => ({ profileUrl, dobRaw, legacyId }));
    const runWith = (rows: Array<{ profileUrl: string; dobRaw: string; legacyId: number }>, label: string, extraArgs: string[] = []) => {
      const sqliteDb = join(mkdtempSync(join(tmpdir(), 'issue426-sqlite-')), 'legacy.sqlite');
      try {
        buildRegisterFixtureDb(sqliteDb, rows);
        expectSuccess(runRegister(sqliteDb, extraArgs), label);
      } finally {
        rmSync(sqliteDb, { force: true });
      }
    };
    // What an acceptance leaves on the row it resolves (the shape the AFLDB-ISSUE-426 acceptance and replay write):
    // here by SQL, because this file's writer contract must hold whoever resolved the row.
    const resolveAsAccepted = async (issueId: string, storedDob: string | null) => {
      await sql`
        UPDATE data_issues
           SET resolved_at = now(), resolution = 'accepted: AFLDB-ISSUE-426 fixture decision',
               details = details || jsonb_build_object('acceptance', jsonb_build_object('stored_dob', ${storedDob}::text))
         WHERE id = ${issueId}::bigint`;
    };

    it('records the conflicting values and their source, applies no date, and keeps NULL as unknown', async () => {
      const legacyNull = nextLegacyId();
      const legacyReal = nextLegacyId();
      const unknown = await createFixturePlayer({ legacyPlayerId: legacyNull });            // dob NULL: unknown
      const known = await createFixturePlayer({ dob: '1950-03-03', legacyPlayerId: legacyReal });
      runWith([
        ...register(legacyNull, 'players/I/I426_N.html', ['1951-02-02', '1951-01-01', '1951-02-02']),
        ...register(legacyReal, 'players/I/I426_R.html', ['1950-03-03', '1950-04-04']),
      ], 'register run (internal conflicts)');

      const [n] = await internalRows(unknown.id);
      expect(n.open).toBe(true);
      expect(n.details).toEqual({
        version: 2, source: 'afltables', evidence_type: 'club_player_register', external_id: 'players/I/I426_N.html',
        dates: ['1951-01-01', '1951-02-02'], occurrences: { '1951-01-01': 1, '1951-02-02': 2 }, existing_at_detection: null,
      });
      // NULL stays unknown: never filled from a conflict, never written as a date anywhere in the evidence.
      expect(await playerState(unknown.id)).toEqual({ dob: null, disputed: true, confidence: 'unknown' });
      const [r] = await internalRows(known.id);
      expect(r.details).toMatchObject({ dates: ['1950-03-03', '1950-04-04'], occurrences: { '1950-03-03': 1, '1950-04-04': 1 },
        existing_at_detection: '1950-03-03', external_id: 'players/I/I426_R.html' });
      expect(await playerState(known.id)).toEqual({ dob: '1950-03-03', disputed: true, confidence: 'sourced' });
      // Every asserted date is kept as evidence; none justifies the stored date.
      const evidence = await sql<{ dob: string; occurrences: number; justifies: boolean }[]>`
        SELECT e.dob::text AS dob, e.occurrences, e.id IS NOT DISTINCT FROM p.dob_evidence_id AS justifies
          FROM player_birth_evidence e JOIN players p ON p.id = e.player_id
         WHERE e.player_id = ${unknown.id} ORDER BY e.dob`;
      expect(evidence).toEqual([{ dob: '1951-01-01', occurrences: 1, justifies: false }, { dob: '1951-02-02', occurrences: 2, justifies: false }]);

      // The read model shows the same evidence; NULL is null, never a date.
      const page = await listInternalBirthDateConflicts({ filter: 'open', limit: 1000 }, sql);
      expect(page.rows.find((x) => x.issueId === n.id)).toMatchObject({
        playerId: unknown.id, storedDob: null, existingAtDetection: null, detailsVersion: 2, externalId: 'players/I/I426_N.html',
        asserted: [{ date: '1951-01-01', registerRows: 1 }, { date: '1951-02-02', registerRows: 2 }], unledgered: false,
      });
    });

    it('keeps one stable open row across unchanged runs and withdraws it when the conflict clears', async () => {
      const legacyId = nextLegacyId();
      const fp = await createFixturePlayer({ dob: '1950-03-03', legacyPlayerId: legacyId });
      const rows = register(legacyId, 'players/I/I426_S.html', ['1950-03-03', '1950-04-04']);
      runWith(rows, 'register run 1');
      const [first] = await internalRows(fp.id);
      const [{ detectedAt: detected1 }] = await sql<{ detectedAt: string }[]>`
        SELECT detected_at::text AS "detectedAt" FROM data_issues WHERE id = ${first.id}::bigint`;
      runWith(rows, 'register run 2 (unchanged)');
      runWith(rows, 'register run 3 (unchanged)');
      const again = await internalRows(fp.id);
      expect(again.map((x) => x.id)).toEqual([first.id]);        // no duplicate; the issue keeps its identity
      expect(again[0].details).toEqual(first.details);
      const [{ detectedAt: detected3 }] = await sql<{ detectedAt: string }[]>`
        SELECT detected_at::text AS "detectedAt" FROM data_issues WHERE id = ${first.id}::bigint`;
      expect(detected3).toBe(detected1);
      // A version-1 row (dates only) is upgraded in place to the full evidence.
      await sql`UPDATE data_issues SET details = ${sql.json({ dates: ['1950-03-03', '1950-04-04'] } as never)} WHERE id = ${first.id}::bigint`;
      runWith(rows, 'register run 4 (v1 row)');
      expect((await internalRows(fp.id)).map((x) => [x.id, x.details.version])).toEqual([[first.id, 2]]);
      // The conflict clears (one date, the stored one): withdrawn, the flag cleared, the date untouched.
      runWith(register(legacyId, 'players/I/I426_S.html', ['1950-03-03']), 'register run 5 (agreement)');
      expect(await internalRows(fp.id)).toEqual([]);
      expect(await playerState(fp.id)).toEqual({ dob: '1950-03-03', disputed: false, confidence: 'sourced' });
    });

    it('holds an adjudication while the evidence is unchanged and files the conflict again when it changes', async () => {
      const legacyId = nextLegacyId();
      const fp = await createFixturePlayer({ dob: '1950-03-03', legacyPlayerId: legacyId });
      const path = 'players/I/I426_H.html';
      const base = register(legacyId, path, ['1950-03-03', '1950-04-04', '1950-04-04']);
      runWith(base, 'register run (file)');
      const [open0] = await internalRows(fp.id);
      await resolveAsAccepted(open0.id, '1950-03-03');
      await sql`UPDATE players SET dob_disputed = false WHERE id = ${fp.id}`;

      const openCount = async () => (await internalRows(fp.id)).filter((x) => x.open).length;
      // Unchanged evidence: nothing filed, the flag stays clear, the resolved row is kept untouched.
      runWith(base, 'register run (unchanged)');
      expect(await internalRows(fp.id)).toEqual([expect.objectContaining({ id: open0.id, open: false })]);
      expect(await playerState(fp.id)).toEqual({ dob: '1950-03-03', disputed: false, confidence: 'sourced' });

      // (a) The same dates in other numbers (another register row): filed again; back to the accepted evidence: withdrawn.
      runWith([...base, ...register(legacyId, path, ['1950-03-03'])], 'register run (occurrences)');
      expect(await openCount()).toBe(1);
      expect(await playerState(fp.id)).toMatchObject({ dob: '1950-03-03', disputed: true });
      runWith(base, 'register run (back)');
      expect(await openCount()).toBe(0);
      expect((await playerState(fp.id)).disputed).toBe(false);
      // (b) A new date.
      runWith([...base, ...register(legacyId, path, ['1949-12-12'])], 'register run (new date)');
      expect(await openCount()).toBe(1);
      runWith(base, 'register run (back)');
      expect(await openCount()).toBe(0);
      // (c) Another source record (the same dates under another profile path). The profile moves, so the pass's
      // external-identity population check (AFLDB-ISSUE-092) needs its explicit acknowledgement for both moves.
      runWith(register(legacyId, 'players/I/I426_H2.html', ['1950-03-03', '1950-04-04', '1950-04-04']), 'register run (other profile)',
        ['--acknowledge-population-drop']);
      expect(await openCount()).toBe(1);
      runWith(base, 'register run (back)', ['--acknowledge-population-drop']);
      expect(await openCount()).toBe(0);
      // (d) The stored date moved (another decision kept another date): filed again, and the date is still not touched.
      await sql`UPDATE players SET dob = '1950-04-04' WHERE id = ${fp.id}`;
      runWith(base, 'register run (stored moved)');
      expect(await openCount()).toBe(1);
      expect(await playerState(fp.id)).toMatchObject({ dob: '1950-04-04', disputed: true });
      await sql`UPDATE players SET dob = '1950-03-03' WHERE id = ${fp.id}`;
      runWith(base, 'register run (back)');
      expect(await openCount()).toBe(0);
      // (e) An audited reopen of the acceptance: no longer an adjudication, so the conflict is open again.
      await sql`UPDATE data_issues SET details = details || '{"reopened": {"reason": "fixture"}}'::jsonb WHERE id = ${open0.id}::bigint`;
      runWith(base, 'register run (reopened)');
      expect(await openCount()).toBe(1);
      expect((await playerState(fp.id)).disputed).toBe(true);
      // Never a duplicate open row, whatever happened above; the date was never written.
      expect((await internalRows(fp.id)).filter((x) => x.open)).toHaveLength(1);
      expect((await playerState(fp.id)).dob).toBe('1950-03-03');
    });

    it('a plain resolution holds on its detection evidence; only the latest resolution holds (review RJ LOW-3, LOW-4)', async () => {
      const legacyId = nextLegacyId();
      const fp = await createFixturePlayer({ dob: '1950-03-03', legacyPlayerId: legacyId });
      const base = register(legacyId, 'players/I/I426_L.html', ['1950-03-03', '1950-04-04']);
      const openRows = async () => (await internalRows(fp.id)).filter((x) => x.open);
      runWith(base, 'register run (file)');
      const [a] = await openRows();
      // LOW-4: the only resolution this branch has is operator SQL on a version-2 row (no `acceptance` key): it holds on
      // the evidence recorded at detection, including the stored date then.
      await sql`UPDATE data_issues SET resolved_at = now(), resolution = 'checked against the register by an operator'
                 WHERE id = ${a.id}::bigint`;
      runWith(base, 'register run (plainly resolved)');
      expect(await openRows()).toEqual([]);
      expect(await playerState(fp.id)).toEqual({ dob: '1950-03-03', disputed: false, confidence: 'sourced' });
      // LOW-3: the stored date moves, the conflict is filed and resolved again with the new date...
      await sql`UPDATE players SET dob = '1950-04-04' WHERE id = ${fp.id}`;
      runWith(base, 'register run (stored moved)');
      const [b] = await openRows();
      expect(b.details).toMatchObject({ existing_at_detection: '1950-04-04' });
      await sql`UPDATE data_issues SET resolved_at = now(), resolution = 'second operator decision' WHERE id = ${b.id}::bigint`;
      runWith(base, 'register run (second decision holds)');
      expect(await openRows()).toEqual([]);
      // ...then the date is put back: the FIRST decision was replaced, so it no longer holds; the conflict is filed.
      await sql`UPDATE players SET dob = '1950-03-03' WHERE id = ${fp.id}`;
      runWith(base, 'register run (date back; first decision replaced)');
      const [c] = await openRows();
      expect(c.details).toMatchObject({ existing_at_detection: '1950-03-03' });
      expect(await playerState(fp.id)).toEqual({ dob: '1950-03-03', disputed: true, confidence: 'sourced' });
      // Every resolved row is kept as history; one open row; no date written by the pass.
      expect((await internalRows(fp.id)).map((x) => [x.id, x.open])).toEqual([[a.id, false], [b.id, false], [c.id, true]]);
    });

    it('a NULL stored date is held only by an acceptance that kept it unknown; a version-1 resolution never holds', async () => {
      const legacyNull = nextLegacyId();
      const legacyOld = nextLegacyId();
      const unknown = await createFixturePlayer({ legacyPlayerId: legacyNull });
      const old = await createFixturePlayer({ dob: '1950-03-03', legacyPlayerId: legacyOld });
      const nullRows = register(legacyNull, 'players/I/I426_U.html', ['1951-01-01', '1951-02-02']);
      const oldRows = register(legacyOld, 'players/I/I426_O.html', ['1950-03-03', '1950-04-04']);
      runWith([...nullRows, ...oldRows], 'register run (file)');
      const [u] = await internalRows(unknown.id);
      await resolveAsAccepted(u.id, null);                    // accepted: the date stays unknown
      // A version-1 resolution (dates only, as operator SQL or a pre-AFLDB-ISSUE-426 run would leave it).
      const [o] = await internalRows(old.id);
      await sql`UPDATE data_issues SET resolved_at = now(), resolution = 'checked by hand',
                       details = ${sql.json({ dates: ['1950-03-03', '1950-04-04'] } as never)} WHERE id = ${o.id}::bigint`;
      runWith([...nullRows, ...oldRows], 'register run (rerun)');
      expect((await internalRows(unknown.id)).map((x) => x.open)).toEqual([false]);      // held: JSON null = JSON null
      expect(await playerState(unknown.id)).toMatchObject({ dob: null });
      expect((await internalRows(old.id)).map((x) => x.open)).toEqual([false, true]);   // too little evidence to match
      // The unknown date became known (another source, another decision): the acceptance no longer covers it.
      await sql`UPDATE players SET dob = '1951-01-01', dob_confidence = 'sourced' WHERE id = ${unknown.id}`;
      runWith([...nullRows, ...oldRows], 'register run (date now known)');
      expect((await internalRows(unknown.id)).map((x) => x.open)).toEqual([false, true]);
      expect((await playerState(unknown.id)).dob).toBe('1951-01-01');

      // The residual-loss gate counts every human resolution of the type that no ledger carries (AFLDB-ISSUE-421 §3).
      const residual = (await sql.unsafe<{ issueType: string; issueId: string }[]>(UNLEDGERED_RESOLUTIONS_SQL))
        .filter((x) => x.issueId === u.id || x.issueId === o.id).map((x) => [x.issueType, x.issueId]);
      // The gate lists in its own order: compare as a set (each row exactly once).
      const byId = (a: string[], b: string[]) => Number(a[1]) - Number(b[1]);
      expect(residual.sort(byId)).toEqual([['dob_internal_conflict', u.id], ['dob_internal_conflict', o.id]].sort(byId));
      const page = await listInternalBirthDateConflicts({ filter: 'resolved', limit: 1000 }, sql);
      expect(page.rows.find((x) => x.issueId === o.id)).toMatchObject({
        detailsVersion: null, externalId: null, unledgered: true,
        asserted: [{ date: '1950-03-03', registerRows: null }, { date: '1950-04-04', registerRows: null }] });
    });
  });

  describe('harness integrity', () => {
    it('test 22: matches the release-gate duplicate-issue invariant', async () => {
      const rows = await sql<{ issueType: string; n: number }[]>`
        SELECT issue_type AS "issueType", count(*)::int AS n FROM (
          SELECT issue_type, entity_type, entity_id, count(*) AS c
            FROM data_issues WHERE resolved_at IS NULL
           GROUP BY 1, 2, 3 HAVING count(*) > 1
        ) d GROUP BY issue_type
      `;
      expect(rows).toEqual([]);
    });

    it('test 23: leaves no fixture residue', async () => {
      const [row] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM players WHERE display_name LIKE '%Issue090Fixture%'
      `;
      expect(row.n).toBe(0);
    });
  });
  },
);
