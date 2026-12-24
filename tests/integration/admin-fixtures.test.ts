/**
 * Fixture administration against a real PostgreSQL (AFLDB-ISSUE-162 Stage 1).
 *
 * These are the claims that can be proved nowhere else: that a mutation really
 * writes the canonical row, the `data_overrides` durable record and the
 * `data_edits` audit row TOGETHER and rolls all three back on any failure; that
 * a fixture really survives the REAL `replay_admin_overrides('fixtures')` out of
 * `tools/migration/common.py` — the function a promotion and a destructive
 * reload run — including its `cancelled` and `void` states; that the read-time
 * played resolution really resolves against a real `matches` row and really
 * fails closed when it is ambiguous; and, above all, that entering a fixture
 * moves NO played-match fact and NO derived statistic (§21, S-1).
 *
 * The pure half — key shape, round rendering, TBC rules, season arithmetic, the
 * played-resolution truth table, the lifecycle matrix and the precondition
 * refusals over a fake transaction — is `tests/admin-fixture-actions.test.ts`
 * and is not re-proved here.
 *
 * FIXTURES AND SEASONS. Two seasons are used, deliberately:
 *
 *   seasonNext = max(seasons.year) + 1   the administrable FUTURE season. It has
 *                                        no `seasons` row, no `matches` row and
 *                                        no `club_seasons` row, and NONE is
 *                                        created (D-3) — which is the whole
 *                                        point: a fixture is intent about a
 *                                        season the register has not reached.
 *   seasonNow  = max(seasons.year)       the register's latest season, used ONLY
 *                                        for the played-resolution proofs,
 *                                        because `matches.season REFERENCES
 *                                        seasons(year)` so a played row cannot
 *                                        exist in a season the register does not
 *                                        hold. Work there is confined to round
 *                                        MARKER_ROUND, which no real match uses
 *                                        (asserted).
 *
 * ISSUE-363 (T363-2): the register's latest season is a SUITE-OWNED ONE. `seasonNow` is `SUITE_SEASON_NOW`, a
 * `seasons` row this suite inserts and removes (so `max(year)` is that year while it runs and `seasonNext` is the
 * year after), instead of the real latest season. The real one carries data the suite must not touch: the 4 Nov
 * production snapshot holds 218 provider-owned fixtures in the real `seasonNext` (2027), which the old suite
 * deleted as its own and which therefore vanished from the shared database for every later file. Everything the
 * code under test reads is keyed by season or by the id of a row this suite created, so no real row is read or
 * written; the three tables the suite writes are additionally digested before and after (final test).
 *
 * Every row created here is removed in `afterAll`, including the durable
 * records — a `data_overrides` row OUTLIVES the canonical row it describes, so
 * an orphan left behind would be REPLAYED by the next run.
 */
import './guard';

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import {
  administrableFixtureSeasons,
  cancelFixture,
  changeFixtureClubs,
  changeFixtureRound,
  changeFixtureVenue,
  createFixture,
  createFixtures,
  eligibleFixtureClubs,
  fixtureEntityKey,
  readFixture,
  readFixtureDiagnostics,
  readFixtureOverrides,
  readFixtureSeasonSummary,
  readPlayedMatchesWithoutFixture,
  readSeasonFixtures,
  reinstateFixture,
  rescheduleFixture,
  updateFixtureNotes,
  voidFixture,
  voidReplacedFixture,
} from '@/db/queries/admin-fixtures';
import { LINEAGE_IDENTITY_SQL } from '../../tools/db/promotion-inventory';
import { resolveTestPython } from '../python-interpreter';

/*
 * TEST DATABASE SAFETY. tests/setup.ts redirects DATABASE_URL to afldb_test and
 * refuses anything not ending in `_test`. It does NOT touch
 * AFLDB_IMPORT_DATABASE_URL, and the repository .env points that at afldb_dev —
 * so without this redirect every mutation here would land in afldb_dev. The
 * module-level redirect is the established convention in this directory.
 */
process.env.AFLDB_IMPORT_DATABASE_URL = process.env.AFLDB_TEST_DATABASE_URL;

const root = process.cwd();
const testDbUrl = process.env.AFLDB_TEST_DATABASE_URL!;
const admin = postgres(testDbUrl, { max: 1, onnotice: () => {} });

const MARKER = 'AFLDB-ISSUE-162-TEST';
const AUDIT_FAIL_NOTE = 'AFLDB-ISSUE-162-GATE-FORCE-FAIL';
const OVERRIDE_FAIL_NOTE = 'AFLDB-ISSUE-162-OVERRIDE-FORCE-FAIL';
/** A home-and-away round no real match uses, so seasonNow work disturbs nothing. */
const MARKER_ROUND = 30;
/**
 * The suite-owned "latest season" (run-4 allocation 2071-2072, ISSUE-363). Committed as a `seasons` row for the
 * length of the suite and removed again; the year after it is the administrable future season and never gets a
 * `seasons` row (D-3). Only the first needs `tests/integration/leaked-fixtures.ts` (owner: this file; the second
 * holds `fixtures` rows only, which no guard reads). NOTE `settle-afl-api-state-b.test.ts` also uses
 * 2071 (its own `FIXTURE_SEASON`); the two run serially and each removes its season, and this file never deletes
 * a season that still holds a match.
 */
const SUITE_SEASON_NOW = 2071;
const SUITE_SEASON_NEXT = SUITE_SEASON_NOW + 1;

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
const canReplay = hasPsycopg();

/**
 * Run the REAL `replay_admin_overrides` out of `tools/migration/common.py`
 * against `afldb_test`. Spawning the real function is the point: a
 * reimplementation of the replay in TypeScript would prove only that two pieces
 * of test code agree.
 */
function runReplay(...tables: string[]) {
  const script = [
    'import sys, os',
    `sys.path.insert(0, ${JSON.stringify(join(root, 'tools', 'migration'))})`,
    'import psycopg',
    'from common import replay_admin_overrides',
    'conn = psycopg.connect(os.environ["AFLDB_REPLAY_DSN"])',
    'try:',
    `    for table in ${JSON.stringify(tables)}:`,
    '        replay_admin_overrides(conn, table)',
    '    conn.commit()',
    'finally:',
    '    conn.close()',
    'print("REPLAY OK")',
  ].join('\n');
  return spawnSync(python, ['-c', script], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, AFLDB_REPLAY_DSN: testDbUrl },
  });
}

let actorId = 0;
let createdThrowawayAdmin = false;
let maxYear = 0;
let seasonNow = 0;
let seasonNext = 0;
let clubA = { id: 0, slug: '', name: '', organizationId: 0 };
let clubB = { id: 0, slug: '', name: '', organizationId: 0 };
let clubC = { id: 0, slug: '', name: '', organizationId: 0 };
let clubD = { id: 0, slug: '', name: '', organizationId: 0 };
let venue = { id: 0, slug: '', canonicalName: '' };
let otherVenue = { id: 0, slug: '', canonicalName: '' };
const markerMatchIds: number[] = [];

type FixtureInput = Parameters<typeof createFixture>[0];

function baseInput(over: Partial<FixtureInput> = {}): FixtureInput {
  return {
    season: seasonNext,
    roundType: 'home_and_away',
    roundNumber: 1,
    homeClubId: clubA.id,
    awayClubId: clubB.id,
    matchDate: `${seasonNext}-03-18`,
    matchTime: '19:20',
    venueId: venue.id,
    adminUserId: actorId,
    ...over,
  };
}

/** Create a fixture and fail the test loudly rather than returning a refusal. */
async function mustCreate(over: Partial<FixtureInput> = {}): Promise<string> {
  const result = await createFixture(baseInput(over));
  expect(result, JSON.stringify(result)).toMatchObject({ ok: true });
  return (result as { fixtureKey: string }).fixtureKey;
}

async function fixtureRow(fixtureKey: string) {
  const [row] = await admin<Record<string, unknown>[]>`
    SELECT * FROM fixtures WHERE fixture_key = ${fixtureKey}`;
  return row ?? null;
}

async function updatedAt(fixtureKey: string): Promise<string> {
  const [row] = await admin<{ updatedAt: string }[]>`
    SELECT updated_at::text AS "updatedAt" FROM fixtures WHERE fixture_key = ${fixtureKey}`;
  return row.updatedAt;
}

async function auditRows(fixtureKey: string) {
  return admin<{
    fieldGroup: string; oldValues: Record<string, unknown>; newValues: Record<string, unknown>;
  }[]>`
    SELECT de.field_group AS "fieldGroup", de.old_values AS "oldValues",
           de.new_values AS "newValues"
      FROM data_edits de
      JOIN fixtures f ON f.id = de.row_id
     WHERE de.table_name = 'fixtures' AND f.fixture_key = ${fixtureKey}
     ORDER BY de.id`;
}

/** Every played-match and derived fact this issue must not be able to move. */
async function playedFacts() {
  const [row] = await sql<{
    matches: number; periodScores: number; playerMatchStats: number;
    clubSeasons: number; ladder: string | null; matchCount: number | null;
  }[]>`
    SELECT (SELECT count(*)::int FROM matches) AS matches,
           (SELECT count(*)::int FROM match_period_scores) AS "periodScores",
           (SELECT count(*)::int FROM player_match_stats) AS "playerMatchStats",
           (SELECT count(*)::int FROM club_seasons WHERE season = ${seasonNow}) AS "clubSeasons",
           (SELECT md5(string_agg(
                     cs.club_id::text || ':' || cs.wins::text || ':' || cs.losses::text
                       || ':' || cs.draws::text || ':' || cs.points_for::text, ','
                     ORDER BY cs.club_id))
              FROM club_seasons cs WHERE cs.season = ${seasonNow}) AS ladder,
           (SELECT match_count FROM seasons WHERE year = ${seasonNow}) AS "matchCount"`;
  return row;
}

/**
 * ISSUE-363 (T363-2): OWNERSHIP BY CAPTURE. The old teardown deleted every `fixtures` row of the two seasons and
 * every `data_edits` / `data_overrides` row of the entity, on the stated ground that "nothing outside this suite
 * writes `fixtures`". That is true of a database that starts empty and false of the 4 Nov production snapshot,
 * which holds 218 provider-owned fixtures: in the default shared mode (one database, files run serially) the
 * suite committed that deletion and every later file read an empty table. The suite now works in a season of its
 * own (`SUITE_SEASON_NOW`, see the header), and a row is its to delete only if it did not exist when it started:
 * `capturedRows` holds the pre-existing rows of the three tables (as jsonb text, in `OWNED_TABLES` order), and
 * every delete below is "in scope and not in that capture".
 *
 * The scope is by id, not by season or by payload, so it still removes the rows a proof deliberately CORRUPTED (a
 * non-numeric season, an invalid status) -- the reason the old delete was unfiltered -- and an orphaned override
 * (which OUTLIVES its canonical row, and would be REPLAYED by the next run) is removed with the rest.
 * (`::text::jsonb`: postgres.js serialises a parameter typed jsonb as a JSON STRING, so the text is cast first.)
 */
type Scope = { col: string; val: string } | null;
const OWNED_TABLES: ReadonlyArray<{ table: string; scope: Scope }> = [
  { table: 'data_edits', scope: { col: 'table_name', val: 'fixtures' } },
  { table: 'data_overrides', scope: { col: 'entity_type', val: 'fixtures' } },
  { table: 'fixtures', scope: null },
];
let capturedRows: string[] = [];

async function captureOwnedTables(): Promise<void> {
  capturedRows = [];
  for (const { table, scope } of OWNED_TABLES) {
    const [row] = await admin<{ j: string }[]>`
      SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id), '[]'::jsonb)::text AS j
        FROM ${admin(table)} x
       WHERE ${scope ? admin`x.${admin(scope.col)} = ${scope.val}` : admin`true`}`;
    capturedRows.push(row.j);
  }
}

/** Delete the in-scope rows of one table that were not there when the suite started. Table and scope are constants. */
async function deleteCreated(index: number): Promise<void> {
  const { table, scope } = OWNED_TABLES[index];
  await admin`
    DELETE FROM ${admin(table)} x
     WHERE ${scope ? admin`x.${admin(scope.col)} = ${scope.val}` : admin`true`}
       AND NOT EXISTS (
         SELECT 1 FROM jsonb_populate_recordset(null::${admin(table)}, ${capturedRows[index]}::text::jsonb) c
          WHERE c.id = x.id)`;
}

/**
 * Safety net only: put every captured row back, byte for byte, if anything (the code under test, a failed proof)
 * changed or removed one. Deletes in-scope rows that are not an exact copy of a captured row, re-inserts what is
 * missing with its original id. A row that was never touched is never deleted. The final test asserts the digest
 * BEFORE this runs, so a restore that had work to do shows up as a failure rather than being masked.
 */
async function restoreCapturedRows(): Promise<void> {
  await admin.begin(async (tx) => {
    for (const [i, { table, scope }] of OWNED_TABLES.entries()) {
      await tx`
        DELETE FROM ${tx(table)} x
         WHERE ${scope ? tx`x.${tx(scope.col)} = ${scope.val}` : tx`true`}
           AND NOT EXISTS (
             SELECT 1 FROM jsonb_populate_recordset(null::${tx(table)}, ${capturedRows[i]}::text::jsonb) c
              WHERE c.id = x.id AND c::text = x::text)`;
    }
    for (const [i, { table }] of [...OWNED_TABLES.entries()].reverse()) {
      // A GENERATED column (fixtures.is_final) cannot be inserted even with OVERRIDING SYSTEM VALUE: list the rest.
      const columns = (await tx<{ name: string }[]>`
        SELECT column_name AS name FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = ${table} AND is_generated = 'NEVER'
         ORDER BY ordinal_position`).map((c) => c.name);
      await tx`
        INSERT INTO ${tx(table)} (${tx(columns)}) OVERRIDING SYSTEM VALUE
        SELECT ${tx(columns)} FROM jsonb_populate_recordset(null::${tx(table)}, ${capturedRows[i]}::text::jsonb) c
         WHERE NOT EXISTS (SELECT 1 FROM ${tx(table)} x WHERE x.id = c.id)`;
    }
  });
}

/** Delete only the fixtures this suite created: the "destructive reload" a replay proof simulates. */
async function deleteCreatedFixtures(): Promise<void> {
  await deleteCreated(OWNED_TABLES.findIndex((t) => t.table === 'fixtures'));
}

async function clearFixtureState(): Promise<void> {
  // The durable record OUTLIVES the canonical row — that is the point of it —
  // so the teardown clears all three tables, audit and override first.
  for (let i = 0; i < OWNED_TABLES.length; i++) await deleteCreated(i);
}

/**
 * ISSUE-363 (T363-2): the rows of the three tables this suite writes, as one digest each. In the DEFAULT
 * shared mode (one database, files run serially) whatever this suite leaves behind -- or deletes -- is what
 * the next file reads. Provenance: raw SQL over the tables, no function under test; `chr(10)` is the row
 * separator. Used twice: at the start (the pre-existing set) and at the end (the same set must remain).
 */
async function fixtureTablesDigest(): Promise<Record<string, { n: number; md5: string }>> {
  const rows = await admin<{ t: string; n: number; h: string }[]>`
    SELECT 'fixtures' AS t, count(*)::int AS n,
           md5(coalesce(string_agg(x::text, chr(10) ORDER BY x.id), '')) AS h
      FROM fixtures x
    UNION ALL
    SELECT 'data_overrides[fixtures]', count(*)::int,
           md5(coalesce(string_agg(x::text, chr(10) ORDER BY x.id), ''))
      FROM data_overrides x WHERE x.entity_type = 'fixtures'
    UNION ALL
    SELECT 'data_edits[fixtures]', count(*)::int,
           md5(coalesce(string_agg(x::text, chr(10) ORDER BY x.id), ''))
      FROM data_edits x WHERE x.table_name = 'fixtures'
    UNION ALL
    SELECT 'seasons', count(*)::int,
           md5(coalesce(string_agg(x::text, chr(10) ORDER BY x.year), ''))
      FROM seasons x
    UNION ALL
    SELECT 'matches', count(*)::int,
           md5(coalesce(string_agg(x::text, chr(10) ORDER BY x.id), ''))
      FROM matches x
  `;
  return Object.fromEntries(rows.map((r) => [r.t, { n: r.n, md5: r.h }]));
}

let digestBefore: Record<string, { n: number; md5: string }> = {};

/**
 * The two seasons this suite owns (`SUITE_SEASON_NOW` and the year after) hold nothing but this suite's own rows,
 * so debris a crashed earlier run left there is removed before the digest and the capture: its fixtures, the audit
 * and override rows that name them, its marker `matches`, and the season row itself unless a match still sits on
 * it (which would be another suite's, and this one never deletes another suite's season).
 */
async function cleanSuiteSeasons(): Promise<void> {
  const owned = await admin<{ id: string; key: string }[]>`
    SELECT id::text AS id, fixture_key AS key FROM fixtures
     WHERE season IN (${SUITE_SEASON_NOW}, ${SUITE_SEASON_NEXT})`;
  const entityKeys = owned.map((f) => fixtureEntityKey(f.key));
  await admin`DELETE FROM data_edits WHERE table_name = 'fixtures' AND row_id::text = ANY(${owned.map((f) => f.id)}::text[])`;
  await admin`
    DELETE FROM data_overrides
     WHERE entity_type = 'fixtures'
       AND (entity_key = ANY(${entityKeys}::text[])
            OR override_values->>'season' IN (${String(SUITE_SEASON_NOW)}, ${String(SUITE_SEASON_NEXT)}))`;
  await admin`DELETE FROM fixtures WHERE season IN (${SUITE_SEASON_NOW}, ${SUITE_SEASON_NEXT})`;
  await admin`DELETE FROM matches WHERE match_key LIKE ${`${MARKER}%`}`;
  await removeSuiteSeason();
}

/** Remove the suite's `seasons` row, but never while a match still sits on it. */
async function removeSuiteSeason(): Promise<void> {
  await admin`
    DELETE FROM seasons
     WHERE year = ${SUITE_SEASON_NOW}
       AND NOT EXISTS (SELECT 1 FROM matches WHERE season = ${SUITE_SEASON_NOW})`;
}

beforeAll(async () => {
  await cleanSuiteSeasons();
  digestBefore = await fixtureTablesDigest();
  await captureOwnedTables();
  const [real] = await admin<{ maxYear: number }[]>`SELECT max(year)::int AS "maxYear" FROM seasons`;
  expect(real.maxYear, `the register already holds a season at or beyond ${SUITE_SEASON_NOW}`).toBeLessThan(SUITE_SEASON_NOW);
  await admin`
    INSERT INTO seasons (year, league, status)
    VALUES (${SUITE_SEASON_NOW}::smallint, 'AFL', 'complete'::season_status)`;
  const [bound] = await sql<{ maxYear: number }[]>`SELECT max(year)::int AS "maxYear" FROM seasons`;
  maxYear = bound.maxYear;
  seasonNow = maxYear;
  seasonNext = maxYear + 1;
  expect(seasonNow, 'the suite-owned season must be the register\'s latest').toBe(SUITE_SEASON_NOW);

  const eligible = await eligibleFixtureClubs(seasonNext);
  expect(eligible.length, 'need four eligible clubs').toBeGreaterThan(3);
  [clubA, clubB, clubC, clubD] = eligible;

  const venues = await admin<{ id: number; slug: string; canonicalName: string }[]>`
    SELECT id, slug, canonical_name AS "canonicalName" FROM venues ORDER BY id LIMIT 2`;
  expect(venues.length, 'need two venues').toBe(2);
  [venue, otherVenue] = venues;

  const [existingAdmin] = await sql<{ id: number }[]>`SELECT id FROM auth_users ORDER BY id LIMIT 1`;
  if (existingAdmin) {
    actorId = existingAdmin.id;
  } else {
    const [created] = await admin<{ id: number }[]>`
      INSERT INTO auth_users (email, role)
      VALUES ('issue-162-fixture-test@example.test', 'super_admin') RETURNING id`;
    actorId = created.id;
    createdThrowawayAdmin = true;
  }

  // (Debris from a crashed earlier run, which would be REPLAYED by this one, was removed by cleanSuiteSeasons()
  // above, from the two seasons this suite owns and nowhere else.)

  // The marker round of the suite's latest season must be empty, or the
  // played-resolution proofs would be reading someone else's data.
  const [markerRound] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM matches
     WHERE season = ${seasonNow} AND round_code = ${String(MARKER_ROUND)}`;
  expect(markerRound.n, `round ${MARKER_ROUND} of ${seasonNow} must hold no real match`).toBe(0);

  // Two suite-scoped failure seams, one per table a mutation writes besides the
  // canonical row. Every mutation takes an optional `note`/`notes` that flows
  // into recordDataEdit() and the override payload and nowhere else, so this
  // exercises a seam the production code already exposes.
  await admin`
    CREATE OR REPLACE FUNCTION issue162_test_force_data_edits_failure() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.note = 'AFLDB-ISSUE-162-GATE-FORCE-FAIL' THEN
        RAISE EXCEPTION 'AFLDB-ISSUE-162: forced data_edits failure for rollback proof';
      END IF;
      RETURN NEW;
    END $$`;
  await admin`DROP TRIGGER IF EXISTS issue162_test_force_data_edits_failure_trg ON data_edits`;
  await admin`
    CREATE TRIGGER issue162_test_force_data_edits_failure_trg
      BEFORE INSERT ON data_edits
      FOR EACH ROW EXECUTE FUNCTION issue162_test_force_data_edits_failure()`;

  await admin`
    CREATE OR REPLACE FUNCTION issue162_test_force_overrides_failure() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.entity_type = 'fixtures'
         AND NEW.override_values->>'notes' = 'AFLDB-ISSUE-162-OVERRIDE-FORCE-FAIL' THEN
        RAISE EXCEPTION 'AFLDB-ISSUE-162: forced data_overrides failure for rollback proof';
      END IF;
      RETURN NEW;
    END $$`;
  await admin`DROP TRIGGER IF EXISTS issue162_test_force_overrides_failure_trg ON data_overrides`;
  await admin`
    CREATE TRIGGER issue162_test_force_overrides_failure_trg
      BEFORE INSERT OR UPDATE ON data_overrides
      FOR EACH ROW EXECUTE FUNCTION issue162_test_force_overrides_failure()`;
});

afterAll(async () => {
  await admin`DROP TRIGGER IF EXISTS issue162_test_force_data_edits_failure_trg ON data_edits`;
  await admin`DROP FUNCTION IF EXISTS issue162_test_force_data_edits_failure()`;
  await admin`DROP TRIGGER IF EXISTS issue162_test_force_overrides_failure_trg ON data_overrides`;
  await admin`DROP FUNCTION IF EXISTS issue162_test_force_overrides_failure()`;

  if (capturedRows.length) {
    await clearFixtureState();
    await restoreCapturedRows();
  }
  if (markerMatchIds.length) {
    await admin`DELETE FROM matches WHERE id = ANY(${markerMatchIds}::int[])`;
  }
  await admin`DELETE FROM matches WHERE match_key LIKE ${`${MARKER}%`}`;
  await removeSuiteSeason();
  if (createdThrowawayAdmin) await admin`DELETE FROM auth_users WHERE id = ${actorId}`;

  await admin.end({ timeout: 5 });
  await sql.end({ timeout: 5 });
});

/**
 * Insert a PLAYED match through the OWNER connection — never through
 * AFLDB-ISSUE-162 code, which has no path that writes `matches` at all. This is
 * the only thing in the suite that creates a result.
 *
 * ORDER IS PART OF THE CONTRACT, which is why this is no longer called a
 * "seed": a seed sounds like setup, and calling it as setup is wrong.
 *
 * §13's I-3 precondition REFUSES `createFixture()` for a game AFLDB already
 * holds as a result (`already_played`) — the result is the authority and there
 * is nothing left to schedule. The read-time linkage of §18 is about the other
 * chronology, and only that one:
 *
 *     1. the fixture exists while the game is SCHEDULED;
 *     2. the played `matches` row arrives LATER;
 *     3. reads of the fixture resolve against that result.
 *
 * A played-resolution test therefore writes the fixture FIRST and calls this
 * SECOND, as two explicit lines:
 *
 *     const key = await mustCreate({ ... });
 *     const matchId = await insertPlayedMatch({ ... });
 *
 * Calling this first makes `mustCreate()` fail with `already_played`, which is
 * the §13 guard working rather than a resolution defect. The two calls are
 * deliberately NOT folded into one helper: their order is the thing under test,
 * so it has to be visible in the test that depends on it.
 */
async function insertPlayedMatch(input: {
  suffix: string; homeClubId: number; awayClubId: number; roundCode?: string;
  roundNumber?: number | null; roundType?: string; matchDate?: string;
}): Promise<number> {
  const roundCode = input.roundCode ?? String(MARKER_ROUND);
  const roundType = input.roundType ?? 'home_and_away';
  const roundNumber = roundType === 'home_and_away'
    ? (input.roundNumber ?? MARKER_ROUND) : null;
  const [row] = await admin<{ id: number }[]>`
    INSERT INTO matches (match_key, season, round_code, round_number, round_type, is_final,
                         match_date, venue_raw, home_club_id, away_club_id,
                         home_score, away_score, result, winner_club_id, margin,
                         attendance, attendance_status)
    VALUES (${`${MARKER}|${input.suffix}`}, ${seasonNow}::smallint, ${roundCode},
            ${roundNumber}::smallint, ${roundType}::round_type,
            ${roundType !== 'home_and_away'},
            ${input.matchDate ?? `${seasonNow}-08-01`}::date, ${`${MARKER} Venue`},
            ${input.homeClubId}, ${input.awayClubId},
            100, 50, 'home_win'::match_result, ${input.homeClubId}, 50,
            NULL, 'not_collected'::coverage_status)
    RETURNING id`;
  markerMatchIds.push(row.id);
  return row.id;
}

// -------------------------------------------------------------------------

describe('the season boundary (§8, D-3)', () => {
  it('administers the next season without any seasons, clubs or club_seasons row', async () => {
    const bounds = await administrableFixtureSeasons();
    expect(bounds).toEqual({ first: seasonNow, last: seasonNext });

    const [counts] = await sql<{ seasons: number; matches: number; clubSeasons: number }[]>`
      SELECT (SELECT count(*)::int FROM seasons WHERE year = ${seasonNext}) AS seasons,
             (SELECT count(*)::int FROM matches WHERE season = ${seasonNext}) AS matches,
             (SELECT count(*)::int FROM club_seasons WHERE season = ${seasonNext}) AS "clubSeasons"`;
    expect(counts).toEqual({ seasons: 0, matches: 0, clubSeasons: 0 });

    const key = await mustCreate();
    expect(await fixtureRow(key)).toMatchObject({ season: seasonNext, status: 'scheduled' });

    // Still none afterwards. "Opening a season" is the first fixture written
    // for it, not a database initialisation step.
    const [after] = await sql<{ seasons: number; clubSeasons: number }[]>`
      SELECT (SELECT count(*)::int FROM seasons WHERE year = ${seasonNext}) AS seasons,
             (SELECT count(*)::int FROM club_seasons WHERE season = ${seasonNext}) AS "clubSeasons"`;
    expect(after).toEqual({ seasons: 0, clubSeasons: 0 });
    await clearFixtureState();
  });

  it('refuses history and refuses beyond the next season', async () => {
    expect(await createFixture(baseInput({ season: maxYear - 1 })))
      .toMatchObject({ ok: false, reason: 'season_out_of_window' });
    expect(await createFixture(baseInput({ season: maxYear + 2 })))
      .toMatchObject({ ok: false, reason: 'season_out_of_window' });
  });

  it('has a test ceiling that can only RAISE the window, never lower its floor', async () => {
    process.env.AFLDB_FIXTURE_TEST_MAX_SEASON = String(maxYear + 1);
    try {
      expect(await administrableFixtureSeasons()).toEqual({
        first: maxYear + 1, last: maxYear + 2,
      });
    } finally {
      delete process.env.AFLDB_FIXTURE_TEST_MAX_SEASON;
    }
    expect(await administrableFixtureSeasons()).toEqual({ first: seasonNow, last: seasonNext });
  });
});

describe('creating a fixture (§13)', () => {
  it('writes the canonical row, the durable record and the audit row together', async () => {
    const key = await mustCreate({ notes: 'Season opener' });
    const row = await fixtureRow(key);
    expect(row).toMatchObject({
      season: seasonNext,
      round_code: '1',
      round_number: 1,
      round_type: 'home_and_away',
      is_final: false,
      status: 'scheduled',
      status_reason: null,
      home_club_id: clubA.id,
      away_club_id: clubB.id,
      venue_id: venue.id,
      venue_raw: venue.canonicalName,
      source_record_id: key,
    });

    const overrides = await readFixtureOverrides(key);
    expect(overrides).toHaveLength(1);
    expect(overrides[0]).toMatchObject({
      entityKey: fixtureEntityKey(key), fieldGroup: 'fixture', isActive: true,
    });
    expect(overrides[0].overrideValues).toMatchObject({
      fixture_key: key,
      season: seasonNext,
      round_code: '1',
      home_club_slug: clubA.slug,
      away_club_slug: clubB.slug,
      venue_slug: venue.slug,
      status: 'scheduled',
      notes: 'Season opener',
    });

    const audits = await auditRows(key);
    expect(audits).toHaveLength(1);
    expect(audits[0].fieldGroup).toBe('fixture_creation');
    expect(audits[0].oldValues).toEqual({});
    expect(audits[0].newValues).toMatchObject({ fixture_key: key, season: seasonNext });
    await clearFixtureState();
  });

  it('has no score, result, attendance or statistic anywhere on it', async () => {
    const key = await mustCreate();
    const row = (await fixtureRow(key))!;
    for (const column of Object.keys(row)) {
      expect(column).not.toMatch(/score|goal|behind|margin|winner|attendance|result/);
    }
    // And nothing that could become one: no match id, no match key.
    expect(Object.keys(row)).not.toContain('match_id');
    expect(Object.keys(row)).not.toContain('match_key');
    await clearFixtureState();
  });

  it('refuses the duplicate, the double-booked club and the same club twice', async () => {
    await mustCreate();
    expect(await createFixture(baseInput()))
      .toMatchObject({ ok: false, reason: 'duplicate_fixture' });
    expect(await createFixture(baseInput({ homeClubId: clubB.id, awayClubId: clubA.id })))
      .toMatchObject({ ok: false, reason: 'duplicate_fixture' });
    expect(await createFixture(baseInput({ awayClubId: clubC.id })))
      .toMatchObject({ ok: false, reason: 'club_already_scheduled' });
    expect(await createFixture(baseInput({ homeClubId: clubC.id, awayClubId: clubC.id })))
      .toMatchObject({ ok: false, reason: 'same_club' });

    // Exactly one row exists: every refusal wrote nothing.
    const [count] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM fixtures WHERE season = ${seasonNext}`;
    expect(count.n).toBe(1);
    await clearFixtureState();
  });

  it('lets two other clubs play in the same round — a round is not one game', async () => {
    await mustCreate();
    const second = await mustCreate({ homeClubId: clubC.id, awayClubId: clubD.id });
    expect(await fixtureRow(second)).toMatchObject({ round_code: '1' });
    await clearFixtureState();
  });
});

describe('TBC facts (§10, §11, D-5)', () => {
  it('stores an unknown date, time and venue as NULL and nothing else', async () => {
    const key = await mustCreate({ matchDate: null, matchTime: null, venueId: null });
    expect(await fixtureRow(key)).toMatchObject({
      match_date: null, match_time: null, venue_id: null, venue_raw: null,
    });
    const summary = await readFixtureSeasonSummary(seasonNext);
    expect(summary).toMatchObject({ dateTbc: 1, timeTbc: 1, venueTbc: 1, fixtures: 1 });
    await clearFixtureState();
  });

  it('accepts a known date with an unknown time', async () => {
    const key = await mustCreate({ matchTime: null });
    expect(await fixtureRow(key)).toMatchObject({
      match_date: expect.anything(), match_time: null,
    });
    await clearFixtureState();
  });

  it('keeps a named but unmapped venue rather than creating one', async () => {
    const before = await admin<{ n: number }[]>`SELECT count(*)::int AS n FROM venues`;
    const key = await mustCreate({ venueId: null, venueRaw: 'A Ground Not In Venues' });
    expect(await fixtureRow(key)).toMatchObject({
      venue_id: null, venue_raw: 'A Ground Not In Venues',
    });
    const after = await admin<{ n: number }[]>`SELECT count(*)::int AS n FROM venues`;
    expect(after[0].n).toBe(before[0].n);
    await clearFixtureState();
  });

  it('fills a TBC in later without moving the identity', async () => {
    const key = await mustCreate({ matchDate: null, matchTime: null, venueId: null });
    const result = await rescheduleFixture({
      fixtureKey: key,
      expectedUpdatedAt: await updatedAt(key),
      adminUserId: actorId,
      matchDate: `${seasonNext}-03-20`,
      matchTime: '13:45',
    });
    expect(result).toMatchObject({ ok: true, fixtureKey: key });
    expect(await fixtureRow(key)).toMatchObject({
      fixture_key: key, match_time: '13:45',
    });
    await clearFixtureState();
  });
});

describe('editing never moves the identity (§6, §15)', () => {
  it('survives a date, time, venue, round and club change under one fixture_key', async () => {
    const key = await mustCreate();
    const originalId = (await fixtureRow(key))!.id;

    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNext}-03-25`, matchTime: '16:10',
    })).toMatchObject({ ok: true });

    expect(await changeFixtureVenue({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      venueId: otherVenue.id,
    })).toMatchObject({ ok: true });

    expect(await changeFixtureRound({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      roundType: 'home_and_away', roundNumber: 7,
    })).toMatchObject({ ok: true });

    expect(await changeFixtureClubs({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      homeClubId: clubB.id, awayClubId: clubA.id,
    })).toMatchObject({ ok: true });

    const row = (await fixtureRow(key))!;
    expect(row).toMatchObject({
      id: originalId,
      fixture_key: key,
      source_record_id: key,
      match_date: expect.anything(),
      match_time: '16:10',
      venue_id: otherVenue.id,
      venue_raw: otherVenue.canonicalName,
      round_code: '7',
      round_number: 7,
      home_club_id: clubB.id,
      away_club_id: clubA.id,
    });

    // The durable record moved with it — same key, new facts.
    const overrides = await readFixtureOverrides(key);
    expect(overrides).toHaveLength(1);
    expect(overrides[0].overrideValues).toMatchObject({
      fixture_key: key, round_code: '7',
      home_club_slug: clubB.slug, away_club_slug: clubA.slug,
      venue_slug: otherVenue.slug,
    });

    // One audit row per change, each naming the fixture.
    expect((await auditRows(key)).map((a) => a.fieldGroup)).toEqual([
      'fixture_creation', 'fixture_schedule', 'fixture_venue', 'fixture_round', 'fixture_clubs',
    ]);
    await clearFixtureState();
  });

  it('refuses a stale edit rather than overwriting a concurrent one', async () => {
    const key = await mustCreate();
    const stale = await updatedAt(key);
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: stale, adminUserId: actorId,
      matchDate: `${seasonNext}-04-01`,
    })).toMatchObject({ ok: true });
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: stale, adminUserId: actorId,
      matchDate: `${seasonNext}-04-08`,
    })).toMatchObject({ ok: false, reason: 'stale' });
    await clearFixtureState();
  });

  it('re-runs the collision checks when a fixture moves round or clubs', async () => {
    const first = await mustCreate();
    await mustCreate({ roundNumber: 2, homeClubId: clubC.id, awayClubId: clubD.id });

    // Moving the first fixture into round 2 puts nobody in two games, so it works.
    expect(await changeFixtureRound({
      fixtureKey: first, expectedUpdatedAt: await updatedAt(first), adminUserId: actorId,
      roundType: 'home_and_away', roundNumber: 2,
    })).toMatchObject({ ok: true });

    // But swapping its clubs to a pair already booked in round 2 is refused.
    expect(await changeFixtureClubs({
      fixtureKey: first, expectedUpdatedAt: await updatedAt(first), adminUserId: actorId,
      homeClubId: clubC.id, awayClubId: clubD.id,
    })).toMatchObject({ ok: false, reason: 'duplicate_fixture' });
    await clearFixtureState();
  });
});

describe('cancel, reinstate and void (§16, D-2)', () => {
  it('cancels without deleting, and reinstates', async () => {
    const key = await mustCreate();
    expect(await cancelFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'Abandoned: unplayable ground',
    })).toMatchObject({ ok: true });

    const cancelled = (await fixtureRow(key))!;
    expect(cancelled).toMatchObject({
      status: 'cancelled', status_reason: 'Abandoned: unplayable ground',
    });
    // The schedule facts are all still there — a cancellation records that a
    // REAL scheduled event did not happen, so what was scheduled still matters.
    expect(cancelled.match_date).not.toBeNull();
    expect(cancelled.venue_id).toBe(venue.id);
    expect((await readFixtureOverrides(key))[0].overrideValues)
      .toMatchObject({ status: 'cancelled', status_reason: 'Abandoned: unplayable ground' });

    expect(await reinstateFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
    })).toMatchObject({ ok: true });
    expect(await fixtureRow(key)).toMatchObject({ status: 'scheduled', status_reason: null });

    expect((await auditRows(key)).map((a) => a.fieldGroup))
      .toEqual(['fixture_creation', 'fixture_cancelled', 'fixture_reinstated']);
    await clearFixtureState();
  });

  it('reinstates a cancelled fixture whose game was later played, and keeps every other lock (D-289-1)', async () => {
    // The chronology of the defect: scheduled -> cancelled -> the game is played and
    // imported -> the admin reinstates. The fixture is entered on seasonNow because a
    // played `matches` row can only exist in a season the register holds.
    const key = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND, matchDate: `${seasonNow}-08-01`,
    });
    expect(await cancelFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'Postponed: wet ground',
    })).toMatchObject({ ok: true });
    const matchId = await insertPlayedMatch({
      suffix: 'reinstate-played', homeClubId: clubA.id, awayClubId: clubB.id,
    });
    expect((await readFixture(key))!).toMatchObject({
      status: 'cancelled', playedState: 'played', playedMatchId: matchId,
    });

    // Every other group is still locked for the cancelled-and-played fixture.
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNow}-08-02`,
    })).toMatchObject({ ok: false, reason: 'played_locked' });
    expect(await voidFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'too late',
    })).toMatchObject({ ok: false, reason: 'played_locked' });
    expect(await cancelFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'again',
    })).toMatchObject({ ok: false, reason: 'played_locked' });

    const matchBefore = await admin`SELECT * FROM matches WHERE id = ${matchId}`;
    expect(await reinstateFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
    })).toMatchObject({ ok: true });

    // Reinstated, still read as played against the SAME match, durable record and audit
    // agree, and the played match was not touched.
    expect(await fixtureRow(key)).toMatchObject({ status: 'scheduled', status_reason: null });
    expect((await readFixture(key))!).toMatchObject({
      status: 'scheduled', playedState: 'played', playedMatchId: matchId,
    });
    expect((await readFixtureOverrides(key))[0].overrideValues)
      .toMatchObject({ status: 'scheduled' });
    expect((await auditRows(key)).map((a) => a.fieldGroup))
      .toEqual(['fixture_creation', 'fixture_cancelled', 'fixture_reinstated']);
    expect(await admin`SELECT * FROM matches WHERE id = ${matchId}`).toEqual(matchBefore);

    // And the played lock is back in force for the reinstated fixture.
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNow}-08-02`,
    })).toMatchObject({ ok: false, reason: 'played_locked' });

    await clearFixtureState();
    await admin`DELETE FROM matches WHERE id = ${matchId}`;
  });

  it('still refuses to reinstate a cancelled fixture beside another scheduled fixture for the pair', async () => {
    const key = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND, matchDate: `${seasonNow}-08-01`,
    });
    expect(await cancelFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'Postponed',
    })).toMatchObject({ ok: true });
    // A replacement for the same pair is scheduled while the first is cancelled.
    const replacement = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND, matchDate: `${seasonNow}-08-08`,
    });
    const matchId = await insertPlayedMatch({
      suffix: 'reinstate-duplicate', homeClubId: clubA.id, awayClubId: clubB.id,
    });
    expect(await reinstateFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
    })).toMatchObject({ ok: false, reason: 'duplicate_fixture' });
    expect(await fixtureRow(key)).toMatchObject({ status: 'cancelled' });
    expect(replacement).not.toBe(key);
    await clearFixtureState();
    await admin`DELETE FROM matches WHERE id = ${matchId}`;
  });

  it('still refuses to reinstate when two results make the resolution ambiguous', async () => {
    const key = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND, matchDate: `${seasonNow}-08-01`,
    });
    expect(await cancelFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'Postponed',
    })).toMatchObject({ ok: true });
    const first = await insertPlayedMatch({
      suffix: 'reinstate-amb-a', homeClubId: clubA.id, awayClubId: clubB.id,
      matchDate: `${seasonNow}-08-01`,
    });
    const second = await insertPlayedMatch({
      suffix: 'reinstate-amb-b', homeClubId: clubB.id, awayClubId: clubA.id,
      matchDate: `${seasonNow}-08-08`,
    });
    expect((await readFixture(key))!.playedState).toBe('ambiguous');
    expect(await reinstateFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
    })).toMatchObject({ ok: false, reason: 'already_played' });
    expect(await fixtureRow(key)).toMatchObject({ status: 'cancelled' });
    await clearFixtureState();
    await admin`DELETE FROM matches WHERE id = ANY(${[first, second]}::int[])`;
  });

  it('voids without deleting, and a void row is terminal and excluded', async () => {
    const key = await mustCreate();
    expect(await voidFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'Entered against the wrong club',
    })).toMatchObject({ ok: true });
    expect(await fixtureRow(key)).toMatchObject({ status: 'void' });

    // Terminal: every schedule edit is refused, and so is reinstating.
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNext}-05-01`,
    })).toMatchObject({ ok: false, reason: 'invalid_transition' });
    expect(await reinstateFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
    })).toMatchObject({ ok: false, reason: 'invalid_transition' });

    // Excluded from the uniqueness rules: the same pair can be entered again.
    const replacement = await mustCreate();
    expect(replacement).not.toBe(key);

    // Hidden by default, visible on request, and never deleted.
    expect((await readSeasonFixtures(seasonNext)).map((f) => f.fixtureKey)).toEqual([replacement]);
    expect((await readSeasonFixtures(seasonNext, { includeVoid: true })).map((f) => f.fixtureKey)
      .sort()).toEqual([key, replacement].sort());
    // Notes stay writable, so the record of why can be completed.
    expect(await updateFixtureNotes({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      notes: 'Superseded by the corrected fixture',
    })).toMatchObject({ ok: true });
    await clearFixtureState();
  });

  it('refuses a cancellation or voiding with no reason, and writes nothing', async () => {
    const key = await mustCreate();
    const before = await updatedAt(key);
    expect(await cancelFixture({
      fixtureKey: key, expectedUpdatedAt: before, adminUserId: actorId, reason: ' ',
    })).toMatchObject({ ok: false, reason: 'validation' });
    expect(await updatedAt(key)).toBe(before);
    await clearFixtureState();
  });
});

describe('finals (§17)', () => {
  it('creates a finals fixture with no round number and no placeholder club', async () => {
    const key = await mustCreate({
      roundType: 'grand_final', roundNumber: null,
      matchDate: null, matchTime: null, venueId: null,
    });
    expect(await fixtureRow(key)).toMatchObject({
      round_type: 'grand_final', round_code: 'GF', round_number: null, is_final: true,
    });
    // Both clubs are tracked identities: no "TBC" club was invented.
    const [clubs] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM clubs
       WHERE name ILIKE '%TBC%' OR slug ILIKE '%tbc%'`;
    expect(clubs.n).toBe(0);

    // The same two clubs may meet twice in a series: round_code separates them.
    const qf = await mustCreate({
      roundType: 'qualifying_final', roundNumber: null,
      matchDate: null, matchTime: null, venueId: null,
    });
    expect(await fixtureRow(qf)).toMatchObject({ round_code: 'QF' });
    await clearFixtureState();
  });
});

describe('a manual fixture beside an open provider slot (ISSUE-229 L1)', () => {
  /** A provider-owned, unconfirmed label slot, written the way the fixture writer writes one. */
  async function providerSlot(roundType: 'qualifying_final' | 'semi_final', code: string, home: string, away: string, recordId: string) {
    const [source] = await admin<{ id: number }[]>`SELECT id FROM sources WHERE key = 'afl_api'`;
    expect(source, 'the afl_api source must exist').toBeTruthy();
    const key = `l1-test-${recordId}`;
    await admin`
      INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time,
                            venue_id, venue_raw, home_club_id, away_club_id, status, source_id, source_record_id,
                            confirmation, home_placeholder, away_placeholder)
      VALUES (${key}, ${seasonNext}::smallint, ${code}, NULL, ${roundType}::round_type, NULL, NULL,
              NULL, NULL, NULL, NULL, 'scheduled', ${source.id}, ${recordId}, 'unconfirmed', ${home}, ${away})`;
    return key;
  }

  const manualFinalInput = (over: Partial<FixtureInput> = {}) => baseInput({
    roundType: 'qualifying_final', roundNumber: null, matchDate: null, matchTime: null, venueId: null, ...over,
  });

  it('refuses a manual final in a round whose provider slot is still a label, and writes nothing', async () => {
    const slot = await providerSlot('qualifying_final', 'QF', '1st', '4th', 'L1-QF-1');
    const before = await admin<{ n: number }[]>`SELECT count(*)::int AS n FROM fixtures WHERE season = ${seasonNext}`;
    const result = await createFixture(manualFinalInput());
    expect(result).toMatchObject({ ok: false, reason: 'provider_slot_exists', subjects: [slot] });
    expect((result as { error: string }).error).toContain('1st v 4th');
    const after = await admin<{ n: number }[]>`SELECT count(*)::int AS n FROM fixtures WHERE season = ${seasonNext}`;
    expect(after[0].n).toBe(before[0].n);
    expect(await admin`SELECT 1 FROM data_edits WHERE table_name = 'fixtures' AND field_group = 'fixture_creation'`).toHaveLength(0);
    await clearFixtureState();
  });

  it('refuses a whole batch for that round (nothing partially written)', async () => {
    await providerSlot('qualifying_final', 'QF', '1st', '4th', 'L1-QF-2');
    const result = await createFixtures({
      season: seasonNext, roundType: 'qualifying_final', roundNumber: null, adminUserId: actorId,
      rows: [{ homeClubId: clubA.id, awayClubId: clubB.id }, { homeClubId: clubC.id, awayClubId: clubD.id }],
      mode: 'commit',
    } as unknown as Parameters<typeof createFixtures>[0]);
    expect(result.ok).toBe(false);
    const [n] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM fixtures
       WHERE season = ${seasonNext} AND source_id = (SELECT id FROM sources WHERE key = 'manual_admin_edit')`;
    expect(n.n).toBe(0);
    await clearFixtureState();
  });

  it('does not ban several finals in one round, and does not touch other rounds', async () => {
    await providerSlot('qualifying_final', 'QF', '1st', '4th', 'L1-QF-3');
    // A different round is unaffected by the QF slot.
    const sf1 = await mustCreate(manualFinalInput({ roundType: 'semi_final' }));
    // Two manual finals in one round are legitimate when no provider slot is open there.
    const sf2 = await mustCreate(manualFinalInput({ roundType: 'semi_final', homeClubId: clubC.id, awayClubId: clubD.id }));
    expect(sf1).not.toBe(sf2);
    await clearFixtureState();
  });

  it('refuses MOVING a manual fixture into that round, but not editing one already beside a slot', async () => {
    const manual = await mustCreate(manualFinalInput({ roundType: 'semi_final' }));
    await providerSlot('qualifying_final', 'QF', '2nd', '3rd', 'L1-QF-4');
    const move = await changeFixtureRound({
      fixtureKey: manual, expectedUpdatedAt: await updatedAt(manual), adminUserId: actorId,
      roundType: 'qualifying_final', roundNumber: null,
    });
    expect(move).toMatchObject({ ok: false, reason: 'provider_slot_exists' });
    expect((await fixtureRow(manual))!.round_code).toBe('SF');

    // An overlap that already exists (a manual fixture entered before the slot) stays repairable in place.
    const beside = await mustCreate(manualFinalInput({ roundType: 'semi_final', homeClubId: clubC.id, awayClubId: clubD.id }));
    await providerSlot('semi_final', 'SF', '1st', '2nd', 'L1-SF-5');
    const repair = await changeFixtureClubs({
      fixtureKey: beside, expectedUpdatedAt: await updatedAt(beside), adminUserId: actorId,
      homeClubId: clubD.id, awayClubId: clubC.id,
    });
    expect(repair, JSON.stringify(repair)).toMatchObject({ ok: true });
    await clearFixtureState();
  });

  it('resolves once the provider slot has real clubs: the club rules govern again', async () => {
    const slot = await providerSlot('qualifying_final', 'QF', '1st', '4th', 'L1-QF-6');
    await admin`UPDATE fixtures SET home_club_id = ${clubA.id}, away_club_id = ${clubB.id},
                       home_placeholder = NULL, away_placeholder = NULL WHERE fixture_key = ${slot}`;
    const other = await createFixture(manualFinalInput({ homeClubId: clubC.id, awayClubId: clubD.id }));
    expect(other, JSON.stringify(other)).toMatchObject({ ok: true });
    const dup = await createFixture(manualFinalInput({ homeClubId: clubA.id, awayClubId: clubB.id }));
    expect(dup).toMatchObject({ ok: false, reason: 'duplicate_fixture' });
    await clearFixtureState();
  });

  it('lists a label fixture and reads it: counted, labelled, unconfirmed, no date, never dropped', async () => {
    const slot = await providerSlot('qualifying_final', 'QF', '7th', '10th', 'L1-QF-7');
    const listed = (await readSeasonFixtures(seasonNext)).find((f) => f.fixtureKey === slot)!;
    expect(listed).toMatchObject({
      homeClubId: null, awayClubId: null, homeClubName: null, awayClubName: null,
      homePlaceholder: '7th', awayPlaceholder: '10th', confirmation: 'unconfirmed',
      sourceKey: 'afl_api', matchDate: null, matchTime: null, status: 'scheduled', playedState: 'unplayed',
    });
    expect(await readFixture(slot)).toMatchObject({ homePlaceholder: '7th', confirmation: 'unconfirmed' });
    expect(await readFixtureSeasonSummary(seasonNext)).toMatchObject({ fixtures: 1, unresolvedParticipants: 1, unconfirmed: 1 });
    expect((await readFixtureDiagnostics(seasonNext)).map((d) => d.code)).toContain('unconfirmed_fixtures');
    // Every edit of a provider-owned row is still refused (D-229-6), including notes.
    const note = await updateFixtureNotes({
      fixtureKey: slot, expectedUpdatedAt: listed.updatedAt, adminUserId: actorId, notes: 'x',
    });
    expect(note).toMatchObject({ ok: false, reason: 'provider_owned' });
    await clearFixtureState();
  });
});

describe('provider match id binding (AFLDB-ISSUE-429)', () => {
  /** A provider-owned confirmed fixture in the suite's latest season. */
  async function providerFixture(id: string, round: number, date: string | null, reason: string | null = null): Promise<string> {
    const [source] = await admin<{ id: number }[]>`SELECT id FROM sources WHERE key = 'afl_api'`;
    const key = randomUUID();
    await admin`
      INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, home_club_id, away_club_id,
                            status, status_reason, source_id, source_record_id)
      VALUES (${key}, ${seasonNow}, ${String(round)}, ${round}, 'home_and_away', ${date}::date, ${clubA.id}, ${clubB.id},
              'scheduled', ${reason}, ${source.id}, ${id})`;
    return key;
  }
  const own = async (matchId: number, id: string) => admin`
    UPDATE matches SET source_id = (SELECT id FROM sources WHERE key = 'afl_api'), source_record_id = ${id} WHERE id = ${matchId}`;

  it('binds a fixture to its result in another round by id, compares the bound result, and counts it as having a fixture', async () => {
    const matchId = await insertPlayedMatch({ suffix: 'i429-bound', homeClubId: clubA.id, awayClubId: clubB.id });
    const [played] = await admin<{ date: string }[]>`SELECT match_date::text AS date FROM matches WHERE id = ${matchId}`;
    try {
      const key = await providerFixture('CD_M20710149901', 9, `${seasonNow}-05-01`);
      // Without the id on the result nothing is guessed.
      expect((await readFixture(key))!.playedState).not.toBe('played');
      expect((await readPlayedMatchesWithoutFixture(seasonNow)).map((m) => m.matchId)).toContain(matchId);
      await own(matchId, 'CD_M20710149901');
      const fixture = (await readFixture(key))!;
      expect(fixture).toMatchObject({
        playedState: 'played', playedMatchId: matchId, playedReason: null, roundCode: '9', providerMatchId: 'CD_M20710149901',
        scheduleDiffersFromResult: played.date !== `${seasonNow}-05-01`,
      });
      expect(fixture.scheduleDiffersFromResult).toBe(true);
      expect((await readSeasonFixtures(seasonNow)).find((f) => f.fixtureKey === key)).toEqual(fixture);
      expect((await readPlayedMatchesWithoutFixture(seasonNow)).map((m) => m.matchId)).not.toContain(matchId);
      // A manual fixture for the result's own round is not given the same result, and says why.
      const manual = await mustCreateBeside(matchId);
      expect(await readFixture(manual)).toMatchObject({ playedState: 'ambiguous', playedMatchId: null, playedReason: 'claimed_by_provider_id' });
      // It is not locked as played, so the operator can void it.
      const voided = await voidFixture({
        fixtureKey: manual, expectedUpdatedAt: await updatedAt(manual), adminUserId: actorId, reason: 'Duplicate of the provider fixture',
      });
      expect(voided, JSON.stringify(voided)).toMatchObject({ ok: true });
    } finally {
      await clearFixtureState();
      await admin`DELETE FROM matches WHERE id = ${matchId}`;
    }
  });

  /** Enter a manual fixture in the marker round while its result is absent (the create guard refuses a played game). */
  async function mustCreateBeside(matchId: number): Promise<string> {
    await admin`UPDATE matches SET round_code = '29', round_number = 29 WHERE id = ${matchId}`;
    const key = await mustCreate({ season: seasonNow, roundNumber: MARKER_ROUND, matchDate: `${seasonNow}-08-01`, matchTime: '19:20' });
    await admin`UPDATE matches SET round_code = ${String(MARKER_ROUND)}, round_number = ${MARKER_ROUND} WHERE id = ${matchId}`;
    return key;
  }

  it('reports a re-identified fixture with both ids and changes nothing', async () => {
    const matchId = await insertPlayedMatch({ suffix: 'i429-reid', homeClubId: clubA.id, awayClubId: clubB.id });
    try {
      await own(matchId, 'CD_M20710149903');
      const old = await providerFixture('CD_M20710149902', 9, null, 'postponed: AFL API status POSTPONED (provider match CD_M20710149902)');
      const now = await providerFixture('CD_M20710149903', MARKER_ROUND, null);
      const before = await fixtureRow(old);
      const listed = await readSeasonFixtures(seasonNow);
      expect(listed.find((f) => f.fixtureKey === now)).toMatchObject({ playedState: 'played', playedMatchId: matchId });
      // Postponed: it could be a second meeting, so it is only uncertain (rev-429 L-1).
      expect(listed.find((f) => f.fixtureKey === old)).toMatchObject({
        playedState: 'unplayed', playedMatchId: null, playedReason: 'uncertain_other_meeting', relatedMatch: { id: matchId },
      });
      const reportOf = async (code: string) => {
        const report = (await readFixtureDiagnostics(seasonNow)).filter((d) => d.code === code);
        expect(report, code).toHaveLength(1);
        expect(report[0]).toMatchObject({ severity: 'warning', fixtureKeys: [old] });
        for (const part of ['CD_M20710149902', 'CD_M20710149903', `match ${matchId}`]) expect(report[0].message).toContain(part);
      };
      await reportOf('fixture_identity_uncertain');
      expect(await fixtureRow(old)).toEqual(before);
      // Dated on the day the game was played under the other id: that is proof.
      await admin`UPDATE fixtures SET match_date = (SELECT match_date FROM matches WHERE id = ${matchId}), status_reason = NULL WHERE fixture_key = ${old}`;
      expect(await readFixture(old)).toMatchObject({
        playedState: 'unresolved', playedMatchId: null, playedReason: 'superseded_identity', relatedMatch: { id: matchId },
      });
      await reportOf('fixture_identity_unresolved');
    } finally {
      await clearFixtureState();
      await admin`DELETE FROM matches WHERE id = ${matchId}`;
    }
  });

  describe('voiding a replaced provider fixture (AFLDB-ISSUE-431)', () => {
    const OLD = 'CD_M20710149952';
    const NEW = 'CD_M20710149953';
    const DATE = `${SUITE_SEASON_NOW}-08-01`; // insertPlayedMatch's own date
    const postponed = `postponed: AFL API status POSTPONED (provider match ${OLD})`;
    const voidIt = async (key: string, over: Partial<Parameters<typeof voidReplacedFixture>[0]> = {}) => voidReplacedFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId, reason: 'Replaced by the provider', ...over });
    const overrides = async () => (await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM data_overrides WHERE entity_type = 'fixtures'`)[0].n;
    let matchId = 0;
    /** The clubs' game on DATE, recorded in the marker round under the NEW provider id. */
    beforeEach(async () => {
      matchId = await insertPlayedMatch({ suffix: 'i431', homeClubId: clubA.id, awayClubId: clubB.id });
      await own(matchId, NEW);
    });
    afterEach(async () => {
      await clearFixtureState();
      await admin`DELETE FROM matches WHERE id = ${matchId}`;
    });

    it('voids it with the reason and a before/after audit row, writes no override, and leaves everything else alone', async () => {
      const old = await providerFixture(OLD, 9, DATE);
      const now = await providerFixture(NEW, 12, DATE);
      const [before, other, durable, facts] = [await fixtureRow(old), await fixtureRow(now), await overrides(), await playedFacts()];
      expect(await readFixture(old)).toMatchObject({ playedReason: 'superseded_identity', relatedMatch: { providerMatchId: NEW } });
      const done = await voidIt(old);
      expect(done, JSON.stringify(done)).toEqual({ ok: true, fixtureKey: old, season: seasonNow });
      const after = (await fixtureRow(old))!;
      expect(after).toEqual({ ...before, status: 'void', status_reason: 'Replaced by the provider', updated_at: after.updated_at });
      expect(await fixtureRow(now)).toEqual(other);
      expect(await auditRows(old)).toEqual([{
        fieldGroup: 'fixture_void', oldValues: { status: 'scheduled', status_reason: null },
        newValues: expect.objectContaining({
          status: 'void', status_reason: 'Replaced by the provider', source_key: 'afl_api', source_record_id: OLD,
          replaced_by_source_record_id: NEW, season: seasonNow, round_code: '9',
        }),
      }]);
      expect(await overrides()).toBe(durable);
      expect(await playedFacts()).toEqual(facts);
      // Terminal, and every other edit of it is still the provider's (D-229-6).
      expect(await voidIt(old)).toMatchObject({ ok: false, reason: 'invalid_transition' });
      expect(await reinstateFixture({ fixtureKey: old, expectedUpdatedAt: await updatedAt(old), adminUserId: actorId }))
        .toMatchObject({ ok: false, reason: 'provider_owned' });
      expect((await readFixtureDiagnostics(seasonNow)).filter((d) => d.fixtureKeys?.includes(old))).toEqual([]);
    });

    const refused = async (key: string, reason = 'not_replaced') => {
      const before = await fixtureRow(key);
      const result = await voidIt(key);
      expect(result, JSON.stringify(result)).toMatchObject({ ok: false, reason });
      expect(await fixtureRow(key)).toEqual(before);
      expect(await auditRows(key)).toEqual([]);
    };

    it('refuses a genuinely postponed game in both rev-429 L-1 cases: it is uncertain, not replaced', async () => {
      // Case 1: the same clubs, same home side, have played another meeting under its own id.
      const twin = await providerFixture(OLD, 9, null, postponed);
      expect(await readFixture(twin)).toMatchObject({ playedState: 'unplayed', playedReason: 'uncertain_other_meeting' });
      await refused(twin);
      // ... or that other meeting is unplayed and merely marked rescheduled.
      await admin`UPDATE matches SET home_club_id = ${clubC.id}, winner_club_id = ${clubC.id} WHERE id = ${matchId}`;
      await providerFixture(NEW, 12, `${seasonNow}-06-20`, `rescheduled: AFL API label (provider match ${NEW})`);
      expect(await readFixture(twin)).toMatchObject({ playedReason: 'uncertain_other_meeting' });
      await refused(twin);
      await admin`DELETE FROM fixtures WHERE source_record_id = ${NEW}`;
      // Case 2: a result with no provider id in another round.
      await admin`
        UPDATE matches SET home_club_id = ${clubA.id}, winner_club_id = ${clubA.id}, source_id = NULL, source_record_id = NULL
         WHERE id = ${matchId}`;
      expect(await readFixture(twin)).toMatchObject({ playedReason: 'uncertain_other_meeting' });
      await refused(twin);
      // Even on this fixture's own date, a result with no id does not prove a replacement.
      await admin`UPDATE fixtures SET match_date = ${DATE}::date, status_reason = NULL WHERE fixture_key = ${twin}`;
      expect(await readFixture(twin)).toMatchObject({ playedState: 'unresolved', playedReason: 'result_in_other_round' });
      await refused(twin);
    });

    it('refuses everything else that is not replaced now, whatever the page said, and changes nothing', async () => {
      const old = await providerFixture(OLD, 9, DATE);
      // Replaced when the page was rendered; the evidence is gone (another date) when it is submitted.
      expect((await readFixture(old))!.playedReason).toBe('superseded_identity');
      await admin`UPDATE matches SET match_date = match_date - 7 WHERE id = ${matchId}`;
      await refused(old);
      // The result turns out to be its own: linked, then linked with conflicting clubs.
      await own(matchId, OLD);
      expect((await readFixture(old))!.playedState).toBe('played');
      await refused(old);
      await admin`UPDATE matches SET home_club_id = ${clubC.id}, winner_club_id = ${clubC.id} WHERE id = ${matchId}`;
      expect(await readFixture(old)).toMatchObject({ playedState: 'ambiguous', playedReason: 'provider_id_club_conflict' });
      await refused(old);
      // Cancelled by the provider, a manual row and an unknown key are not this rule's business either.
      await admin`UPDATE fixtures SET status = 'cancelled', status_reason = 'x' WHERE fixture_key = ${old}`;
      await refused(old);
      const manual = await mustCreate({ season: seasonNow, roundNumber: 20, homeClubId: clubC.id, awayClubId: clubD.id, matchDate: null, matchTime: null });
      expect(await voidIt(manual)).toMatchObject({ ok: false, reason: 'not_replaced' });
      expect(await voidIt(old, { fixtureKey: 'no-such-key' })).toMatchObject({ ok: false, reason: 'not_found' });
    });

    it('its audit row follows the provider id across a rebuild that re-mints fixture_key; a manual row keeps its key', async () => {
      const old = await providerFixture(OLD, 9, null, postponed);
      const manual = await mustCreate({ season: seasonNow, roundNumber: 20, homeClubId: clubC.id, awayClubId: clubD.id, matchDate: null, matchTime: null });
      try {
        const { byId, byIdentity } = LINEAGE_IDENTITY_SQL.fixture_key;
        const idOf = async (key: string) => String((await fixtureRow(key))!.id);
        const ids = [await idOf(old), await idOf(manual)];
        const identities = (await admin.unsafe(byId, [ids])).map((r) => r.identity as string);
        expect(identities).toEqual([`afl_api|${OLD}`, manual]);
        await admin`DELETE FROM fixtures WHERE fixture_key = ${old}`;
        const again = await providerFixture(OLD, 9, null, postponed);
        expect(again).not.toBe(old);
        const candidate = await admin.unsafe(byIdentity, [identities]);
        expect(candidate.map((r) => [String(r.id), r.identity])).toEqual([[ids[1], manual], [await idOf(again), `afl_api|${OLD}`]]);
      } finally { await clearFixtureState(); }
    });

    it('refuses a stale page, and rolls the void back when the audit cannot be written', async () => {
      const old = await providerFixture(OLD, 9, DATE);
      const before = await fixtureRow(old);
      expect(await voidIt(old, { expectedUpdatedAt: '2000-01-01 00:00:00+00' })).toMatchObject({ ok: false, reason: 'stale' });
      expect(await voidIt(old, { note: AUDIT_FAIL_NOTE })).toMatchObject({ ok: false, reason: 'failed' });
      expect(await fixtureRow(old)).toEqual(before);
      expect(await auditRows(old)).toEqual([]);
    });
  });
});

describe('the read-time played resolution (§18, D-6)', () => {
  it('resolves to the played match on the exact season, round and club pair', async () => {
    // The chronology this contract is about: the fixture is entered while the
    // game is still SCHEDULED, so it reads as unplayed...
    const key = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND,
      matchDate: `${seasonNow}-08-01`, matchTime: '19:20',
    });
    expect((await readFixture(key))!.playedState).toBe('unplayed');

    // ...and the result arrives afterwards. Nothing about the fixture row
    // changes; the SAME row now reads as played, which is what "derived, never
    // stored" means (§18, D-6).
    const matchId = await insertPlayedMatch({
      suffix: 'exact', homeClubId: clubA.id, awayClubId: clubB.id,
    });
    const fixture = (await readFixture(key))!;
    expect(fixture.playedState).toBe('played');
    expect(fixture.playedMatchId).toBe(matchId);

    // The link is READ-TIME only: nothing was written onto the fixture.
    const row = (await fixtureRow(key))!;
    expect(Object.keys(row)).not.toContain('match_id');
    expect(JSON.stringify(row)).not.toContain(String(matchId));
    expect((await readFixtureOverrides(key))[0].overrideValues)
      .not.toHaveProperty('match_id');

    await clearFixtureState();
    await admin`DELETE FROM matches WHERE id = ${matchId}`;
  });

  it('still resolves after the date, time and venue have all changed', async () => {
    // Scheduled for one day, one time and one ground...
    const key = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND,
      matchDate: `${seasonNow}-07-04`, matchTime: '19:20', venueId: venue.id,
    });
    // ...then moved twice while it is still unplayed, which is exactly what a
    // fixture exists to record.
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNow}-07-11`, matchTime: '13:10',
    })).toMatchObject({ ok: true });
    expect(await changeFixtureVenue({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      venueId: otherVenue.id,
    })).toMatchObject({ ok: true });

    // ...and the game is finally played on a different day again, at a ground
    // that is not the fixture's. Date, time and venue ALL disagree now, and the
    // resolution uses none of the three — it is season, round code and club ids
    // only, which is precisely why a reschedule cannot break it.
    const matchId = await insertPlayedMatch({
      suffix: 'reschedule', homeClubId: clubA.id, awayClubId: clubB.id,
      matchDate: `${seasonNow}-08-01`,
    });

    const fixture = (await readFixture(key))!;
    expect(fixture.matchDate).toBe(`${seasonNow}-07-11`);
    expect(fixture.venueId).toBe(otherVenue.id);
    expect(fixture.playedState).toBe('played');
    expect(fixture.playedMatchId).toBe(matchId);
    // ...and the disagreement is REPORTED rather than resolved away.
    expect(fixture.scheduleDiffersFromResult).toBe(true);

    await clearFixtureState();
    await admin`DELETE FROM matches WHERE id = ${matchId}`;
  });

  it('links a swapped home/away with a warning, never silently', async () => {
    const key = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND,
      matchDate: `${seasonNow}-08-01`,
    });
    // The game was played with the home and away clubs the other way round.
    const matchId = await insertPlayedMatch({
      suffix: 'swapped', homeClubId: clubB.id, awayClubId: clubA.id,
    });

    const fixture = (await readFixture(key))!;
    expect(fixture.playedState).toBe('played_home_away_differs');
    expect(fixture.playedMatchId).toBe(matchId);

    // "Never silently": the link is made AND the disagreement is reported.
    const diagnostics = await readFixtureDiagnostics(seasonNow);
    expect(diagnostics.map((d) => d.code)).toContain('played_home_away_differs');
    const warning = diagnostics.find((d) => d.code === 'played_home_away_differs')!;
    expect(warning.severity).toBe('warning');
    expect(warning.fixtureKeys).toContain(key);

    // And nothing was written onto the fixture to record the association.
    const row = (await fixtureRow(key))!;
    expect(Object.keys(row)).not.toContain('match_id');
    expect(Object.keys(row)).not.toContain('match_key');
    expect(JSON.stringify(row)).not.toContain(String(matchId));

    await clearFixtureState();
    await admin`DELETE FROM matches WHERE id = ${matchId}`;
  });

  it('FAILS CLOSED when two results could be the same fixture', async () => {
    // Deliberately scheduled for a day NEITHER result was played on, so a
    // resolution that reached for an arbitrary candidate row would report a
    // schedule disagreement against it. It must report nothing at all.
    const key = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND, matchDate: `${seasonNow}-07-04`,
    });
    // Two results for the same season, round and club pair: one exact, one
    // swapped. Either could be this fixture, so neither is it.
    const first = await insertPlayedMatch({
      suffix: 'ambiguous-a', homeClubId: clubA.id, awayClubId: clubB.id,
      matchDate: `${seasonNow}-08-01`,
    });
    const second = await insertPlayedMatch({
      suffix: 'ambiguous-b', homeClubId: clubB.id, awayClubId: clubA.id,
      matchDate: `${seasonNow}-08-08`,
    });

    const fixture = (await readFixture(key))!;
    expect(fixture.playedState).toBe('ambiguous');
    expect(fixture.playedMatchId).toBeNull();
    // D-6: no result fact is borrowed from either candidate. One exact
    // candidate is NOT preferred over a competing swapped one, and the
    // schedule is not compared against a row the resolution did not link.
    expect(fixture.scheduleDiffersFromResult).toBe(false);

    // The season read agrees with the single read — one resolution, two callers.
    const inSeason = (await readSeasonFixtures(seasonNow)).find((f) => f.fixtureKey === key)!;
    expect(inSeason).toMatchObject({
      playedState: 'ambiguous', playedMatchId: null, scheduleDiffersFromResult: false,
    });

    // ...and it is surfaced as INVALID rather than merged or guessed at.
    const diagnostics = await readFixtureDiagnostics(seasonNow);
    expect(diagnostics.map((d) => d.code)).toContain('ambiguous_played_resolution');
    const bad = diagnostics.find((d) => d.code === 'ambiguous_played_resolution')!;
    expect(bad.severity).toBe('invalid');
    expect(bad.fixtureKeys).toContain(key);

    await clearFixtureState();
    await admin`DELETE FROM matches WHERE id = ANY(${[first, second]}::int[])`;
  });

  it('locks a played fixture to notes-only edits', async () => {
    // Scheduled first, and freely editable while it is unplayed...
    const key = await mustCreate({
      season: seasonNow, roundNumber: MARKER_ROUND, matchDate: `${seasonNow}-08-01`,
    });
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNow}-08-01`, matchTime: '13:10',
    })).toMatchObject({ ok: true });

    // ...then the game is played, and the result becomes the authority.
    const matchId = await insertPlayedMatch({
      suffix: 'locked', homeClubId: clubA.id, awayClubId: clubB.id,
    });
    expect((await readFixture(key))!.playedState).toBe('played');

    // Each call carries the CURRENT CAS token, so a `stale` refusal cannot
    // stand in for the played lock these assertions are about.
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNow}-08-02`,
    })).toMatchObject({ ok: false, reason: 'played_locked' });
    expect(await changeFixtureVenue({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      venueId: otherVenue.id,
    })).toMatchObject({ ok: false, reason: 'played_locked' });
    expect(await cancelFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'too late',
    })).toMatchObject({ ok: false, reason: 'played_locked' });
    expect(await voidFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      reason: 'too late',
    })).toMatchObject({ ok: false, reason: 'played_locked' });
    expect(await changeFixtureClubs({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      homeClubId: clubB.id, awayClubId: clubA.id,
    })).toMatchObject({ ok: false, reason: 'played_locked' });

    // Notes are the ONE edit it accepts.
    expect(await updateFixtureNotes({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      notes: 'Moved to a Friday night',
    })).toMatchObject({ ok: true });
    expect(await fixtureRow(key)).toMatchObject({ notes: 'Moved to a Friday night' });

    // And the played match itself was never touched by any of it.
    const [match] = await admin<{ matchDate: string; venueRaw: string }[]>`
      SELECT match_date::text AS "matchDate", venue_raw AS "venueRaw"
        FROM matches WHERE id = ${matchId}`;
    expect(match).toMatchObject({ venueRaw: `${MARKER} Venue` });

    await clearFixtureState();
    await admin`DELETE FROM matches WHERE id = ${matchId}`;
  });

  it('refuses to schedule a game AFLDB already holds as a result', async () => {
    // The ONE test in this group that writes the result first, deliberately:
    // it is the §13 I-3 guard itself. A fixture entered after the fact has no
    // schedule history worth keeping and the result is already authoritative.
    const matchId = await insertPlayedMatch({
      suffix: 'already', homeClubId: clubA.id, awayClubId: clubB.id,
    });
    expect(await createFixture(baseInput({
      season: seasonNow, roundNumber: MARKER_ROUND, matchDate: `${seasonNow}-08-01`,
    }))).toMatchObject({ ok: false, reason: 'already_played' });
    await admin`DELETE FROM matches WHERE id = ${matchId}`;
  });

  it('reports a played match with no fixture as the ISSUE-140 round cue', async () => {
    const matchId = await insertPlayedMatch({
      suffix: 'nofixture', homeClubId: clubA.id, awayClubId: clubB.id,
    });
    const orphans = await readPlayedMatchesWithoutFixture(seasonNow);
    expect(orphans.map((o) => o.matchId)).toContain(matchId);
    await admin`DELETE FROM matches WHERE id = ${matchId}`;
  });
});

describe('derived safety (§21, S-1)', () => {
  it('moves no played-match fact and no derived statistic', async () => {
    const before = await playedFacts();

    const keys = [
      await mustCreate(),
      await mustCreate({ roundNumber: 2, homeClubId: clubC.id, awayClubId: clubD.id }),
      await mustCreate({
        roundType: 'grand_final', roundNumber: null,
        homeClubId: clubB.id, awayClubId: clubC.id,
        matchDate: null, matchTime: null, venueId: null,
      }),
    ];
    await rescheduleFixture({
      fixtureKey: keys[0], expectedUpdatedAt: await updatedAt(keys[0]), adminUserId: actorId,
      matchDate: `${seasonNext}-04-01`, matchTime: '15:00',
    });
    await cancelFixture({
      fixtureKey: keys[1], expectedUpdatedAt: await updatedAt(keys[1]), adminUserId: actorId,
      reason: 'Ground unavailable',
    });
    await voidFixture({
      fixtureKey: keys[2], expectedUpdatedAt: await updatedAt(keys[2]), adminUserId: actorId,
      reason: 'Wrong clubs',
    });

    const after = await playedFacts();
    expect(after).toEqual(before);

    // The fixtures really are there — the counts above are unchanged because
    // the tables are separate, not because nothing happened.
    const [count] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM fixtures WHERE season = ${seasonNext}`;
    expect(count.n).toBe(3);
    await clearFixtureState();
  });
});

describe('transaction safety (§25)', () => {
  it('rolls the canonical row back when the AUDIT insert fails', async () => {
    const result = await createFixture(baseInput({ notes: AUDIT_FAIL_NOTE }));
    expect(result).toMatchObject({ ok: false, reason: 'failed' });
    const [counts] = await admin<{ fixtures: number; overrides: number }[]>`
      SELECT (SELECT count(*)::int FROM fixtures WHERE season = ${seasonNext}) AS fixtures,
             (SELECT count(*)::int FROM data_overrides
               WHERE entity_type = 'fixtures'
                 AND (override_values->>'season')::int = ${seasonNext}) AS overrides`;
    expect(counts).toEqual({ fixtures: 0, overrides: 0 });
  });

  it('rolls the canonical row back when the DURABLE RECORD insert fails', async () => {
    const result = await createFixture(baseInput({ notes: OVERRIDE_FAIL_NOTE }));
    expect(result).toMatchObject({ ok: false, reason: 'failed' });
    const [counts] = await admin<{ fixtures: number }[]>`
      SELECT count(*)::int AS fixtures FROM fixtures WHERE season = ${seasonNext}`;
    expect(counts.fixtures).toBe(0);
  });

  it('rolls back an EDIT completely when its audit fails', async () => {
    const key = await mustCreate();
    const before = (await fixtureRow(key))!;
    expect(await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNext}-06-06`, note: AUDIT_FAIL_NOTE,
    })).toMatchObject({ ok: false, reason: 'failed' });
    expect(await fixtureRow(key)).toEqual(before);
    await clearFixtureState();
  });

  it('writes the WHOLE round or none of it', async () => {
    const rows = [
      { homeClubId: clubA.id, awayClubId: clubB.id },
      { homeClubId: clubC.id, awayClubId: clubD.id, notes: AUDIT_FAIL_NOTE },
    ];
    const batch = {
      season: seasonNext, roundType: 'home_and_away' as const, roundNumber: 3,
      rows, adminUserId: actorId,
    };
    const preview = await createFixtures({ ...batch, dryRun: true });
    expect(preview).toMatchObject({ ok: true, dryRun: true, created: 0 });

    // The preview wrote nothing at all.
    const [afterPreview] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM fixtures WHERE season = ${seasonNext}`;
    expect(afterPreview.n).toBe(0);

    // The commit fails on the SECOND row's audit, after the first row has
    // already been written — so this is a genuine post-write rollback.
    const committed = await createFixtures({
      ...batch, dryRun: false,
      previewFingerprint: (preview as { fingerprint: string }).fingerprint,
    });
    expect(committed).toMatchObject({ ok: false });
    const [afterCommit] = await admin<{ fixtures: number; overrides: number }[]>`
      SELECT (SELECT count(*)::int FROM fixtures WHERE season = ${seasonNext}) AS fixtures,
             (SELECT count(*)::int FROM data_overrides
               WHERE entity_type = 'fixtures'
                 AND (override_values->>'season')::int = ${seasonNext}) AS overrides`;
    expect(afterCommit).toEqual({ fixtures: 0, overrides: 0 });
  });

  it('commits a whole clean round under one batch id', async () => {
    const rows = [
      { homeClubId: clubA.id, awayClubId: clubB.id, matchDate: `${seasonNext}-04-10` },
      { homeClubId: clubC.id, awayClubId: clubD.id },
    ];
    const batch = {
      season: seasonNext, roundType: 'home_and_away' as const, roundNumber: 4,
      rows, adminUserId: actorId,
    };
    const preview = await createFixtures({ ...batch, dryRun: true }) as { fingerprint: string };
    const committed = await createFixtures({
      ...batch, dryRun: false, previewFingerprint: preview.fingerprint,
    });
    expect(committed).toMatchObject({ ok: true, created: 2 });

    const batchIds = await admin<{ batchId: string }[]>`
      SELECT DISTINCT override_values->>'batch_id' AS "batchId"
        FROM data_overrides
       WHERE entity_type = 'fixtures'
         AND (override_values->>'season')::int = ${seasonNext}`;
    expect(batchIds).toHaveLength(1);
    expect(batchIds[0].batchId).toBeTruthy();
    await clearFixtureState();
  });
});

describe('the REAL replay (§20)', () => {
  it.runIf(canReplay)('re-creates a scheduled, a cancelled and a void fixture identically', async () => {
    const scheduled = await mustCreate({ notes: 'Opening night' });
    const cancelled = await mustCreate({ roundNumber: 2, homeClubId: clubC.id, awayClubId: clubD.id });
    const voided = await mustCreate({
      roundType: 'preliminary_final', roundNumber: null,
      homeClubId: clubB.id, awayClubId: clubC.id,
      matchDate: null, matchTime: null, venueId: null,
    });
    await cancelFixture({
      fixtureKey: cancelled, expectedUpdatedAt: await updatedAt(cancelled),
      adminUserId: actorId, reason: 'Ground unavailable',
    });
    await voidFixture({
      fixtureKey: voided, expectedUpdatedAt: await updatedAt(voided),
      adminUserId: actorId, reason: 'Wrong clubs entered',
    });

    // Everything a replay must reproduce EXACTLY. `id` is excluded because a
    // promotion renumbers it — that is precisely why `fixture_key` is the
    // identity — and the two timestamps because a re-created row is new.
    const comparable = (row: Record<string, unknown>) => {
      const rest: Record<string, unknown> = { ...row };
      delete rest.id;
      delete rest.created_at;
      delete rest.updated_at;
      return rest;
    };
    const before = Object.fromEntries(await Promise.all(
      [scheduled, cancelled, voided].map(async (k) => [k, comparable((await fixtureRow(k))!)]),
    ));

    // A destructive reload, or a promotion swap, leaves the table empty.
    await deleteCreatedFixtures();
    expect(await fixtureRow(scheduled)).toBeNull();

    const replay = runReplay('fixtures');
    expect(replay.stderr + replay.stdout).toContain('REPLAY OK');
    expect(replay.status).toBe(0);

    for (const key of [scheduled, cancelled, voided]) {
      const row = await fixtureRow(key);
      expect(row, key).not.toBeNull();
      expect(comparable(row!), key).toEqual(before[key]);
    }

    // Replaying again changes nothing and creates nothing.
    const second = runReplay('fixtures');
    expect(second.status, second.stderr).toBe(0);
    const [count] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM fixtures WHERE season = ${seasonNext}`;
    expect(count.n).toBe(3);
    for (const key of [scheduled, cancelled, voided]) {
      expect(comparable((await fixtureRow(key))!), key).toEqual(before[key]);
    }
    await clearFixtureState();
  });

  it.runIf(canReplay)('re-applies an edit made while the canonical row was absent', async () => {
    const key = await mustCreate();
    await rescheduleFixture({
      fixtureKey: key, expectedUpdatedAt: await updatedAt(key), adminUserId: actorId,
      matchDate: `${seasonNext}-05-05`, matchTime: '12:30',
    });
    await admin`DELETE FROM fixtures WHERE fixture_key = ${key}`;
    expect(runReplay('fixtures').status).toBe(0);
    expect(await fixtureRow(key)).toMatchObject({ match_time: '12:30' });
    await clearFixtureState();
  });

  it.runIf(canReplay)('degrades an unresolvable VENUE and reports it, rather than stopping', async () => {
    const key = await mustCreate();
    await admin`
      UPDATE data_overrides
         SET override_values = jsonb_set(override_values, '{venue_slug}',
                                         ${'"a-venue-that-does-not-exist"'}::jsonb)
       WHERE entity_type = 'fixtures' AND entity_key = ${fixtureEntityKey(key)}`;
    await admin`DELETE FROM fixtures WHERE fixture_key = ${key}`;

    const replay = runReplay('fixtures');
    expect(replay.status, replay.stderr).toBe(0);
    expect(replay.stdout).toContain('name a venue slug this database does not have');
    expect(await fixtureRow(key)).toMatchObject({
      venue_id: null, venue_raw: venue.canonicalName,
    });
    await clearFixtureState();
  });

  it.runIf(canReplay)('FAILS CLOSED on an unresolvable club, and writes nothing at all', async () => {
    // TWO fixtures, one of them perfectly resolvable: the claim is that a
    // reload which cannot honour ONE human decision honours NONE of them.
    await mustCreate();
    const bad = await mustCreate({ roundNumber: 2, homeClubId: clubC.id, awayClubId: clubD.id });
    await admin`
      UPDATE data_overrides
         SET override_values = jsonb_set(override_values, '{home_club_slug}',
                                         ${'"not-a-club"'}::jsonb)
       WHERE entity_type = 'fixtures' AND entity_key = ${fixtureEntityKey(bad)}`;
    await deleteCreatedFixtures();

    const replay = runReplay('fixtures');
    expect(replay.status).not.toBe(0);
    expect(replay.stderr).toContain('replay_admin_overrides(fixtures): refusing to commit');
    expect(replay.stderr).toContain('home_club_slug does not resolve to exactly one club');

    // Nothing was written — not even the fixture that WAS resolvable. A reload
    // that honours some human decisions and silently drops others is worse
    // than one that stops.
    const [count] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM fixtures WHERE season = ${seasonNext}`;
    expect(count.n).toBe(0);
    await clearFixtureState();
  });

  it.runIf(canReplay)('FAILS CLOSED on an invalid status and on a broken round', async () => {
    for (const [path, value, message] of [
      ['{status}', '"deleted"', 'payload carries no valid status'],
      ['{round_code}', '"99"', 'round_number whose text is the round_code'],
      ['{season}', '"not-a-year"', 'names no season in the supported range'],
    ] as const) {
      const key = await mustCreate();
      await admin`
        UPDATE data_overrides
           SET override_values = jsonb_set(override_values, ${path}::text[], ${value}::jsonb)
         WHERE entity_type = 'fixtures' AND entity_key = ${fixtureEntityKey(key)}`;
      await deleteCreatedFixtures();

      const replay = runReplay('fixtures');
      expect(replay.status, `${path} should refuse`).not.toBe(0);
      expect(replay.stderr, path).toContain(message);
      await clearFixtureState();
    }
  });
});

describe('the shared database after this suite (ISSUE-363 T363-2)', () => {
  it('leaves every fixtures, data_overrides and data_edits row it did not create exactly as it found it', async () => {
    // Asserted after the suite's own cleanup and BEFORE the afterAll safety net restores anything, so damage done
    // to a pre-existing row (by a proof or by the code under test) is a failure here and not silently repaired.
    await clearFixtureState();
    await admin`DELETE FROM matches WHERE match_key LIKE ${`${MARKER}%`}`;
    await removeSuiteSeason();
    expect(await fixtureTablesDigest()).toEqual(digestBefore);
  });
});
