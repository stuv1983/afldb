/**
 * Awards & honours administration against a real PostgreSQL (AFLDB-ISSUE-165
 * Stages 1-3).
 *
 * These are the claims that can be proved nowhere else: that migration 101's
 * CHECKs and its ACTIVE-ROW-ONLY identity indexes really hold; that a mutation
 * writes the canonical row, the `data_overrides` durable record and the
 * `data_edits` audit row TOGETHER and rolls all three back on any failure; that
 * the REAL `reload_keyed()` and `replay_admin_overrides()` out of
 * `tools/migration/common.py` — which is what an import and a promotion run —
 * leave a lifecycle decision alone on an ordinary reload and RESTORE a
 * correction after a destructive one; that D-9's three missing-target answers
 * are the three the code actually gives; and that `awards.first_season` /
 * `last_season` move with a void inside the same transaction.
 *
 * FIXTURES: every row is created under an `AFLDB-ISSUE-165-TEST` marker, on a
 * fixture award of this suite's own making, and removed in `afterAll`. No real
 * award, inductee, honour team, player or club row is written to.
 */
import './guard';

// V2-GAP-006: this suite's fixture season is the season after the newest one on the test database,
// which the real registry has sealed; declare it open (see tests/integration/sealed-registry-fixture.ts).
vi.mock('@/lib/seasons/sealed-seasons', async (importOriginal) =>
  (await import('./sealed-registry-fixture')).withFixtureSeasonOpen(await importOriginal()));


import { createImportRoleParityHarness } from './import-role-parity';

import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { sql } from '@/db/client';
import { setFixtureSeasonOpen } from './sealed-registry-fixture';
import {
  BROWNLOW_AWARD_SLUG,
  awardWinnerEntityKey,
  correctAwardWinner,
  correctHallOfFameInductee,
  correctHonourTeamMember,
  createAwardWinner,
  createHallOfFameInductee,
  createHonourTeamMember,
  hallOfFameEntityKey,
  honourTeamEntityKey,
  readAwardWinner,
  readHallOfFameInductee,
  readHonourTeamMember,
  reinstateAwardWinner,
  reinstateHallOfFameInductee,
  reinstateHonourTeamMember,
  replaceAwardWinner,
  replaceHallOfFameInductee,
  replaceHonourTeamMember,
  voidAwardWinner,
  voidHallOfFameInductee,
  voidHonourTeamMember,
} from '@/db/queries/admin-awards';
import { listUnresolvedLinks } from '@/db/queries/player-links';
import {
  getAward,
  getAwardSeason,
  getAwardSeasons,
  getAwardWinners,
  getHallOfFameInductees,
  getHonourTeam,
  getPlayerHonours,
  listHallOfFame,
  listHonourTeams,
} from '@/db/queries/awards';
import { axisPlayerIds } from '@/db/queries/grid-solver';
import { runQueryBuilder } from '@/db/queries/query-builder';
import { honourTeamPath, playerPath, seasonPath } from '@/lib/format';
import { honourTeamSlug } from '@/lib/slugs';
import type { GridAxisState } from '@/search/grid-solver-spec';
import type { QueryBuilderState } from '@/search/query-builder-spec';
import sitemap from '@/app/sitemap';
import { resolveTestPython } from '../python-interpreter';

/*
 * TEST DATABASE SAFETY. tests/setup.ts redirects DATABASE_URL to afldb_test and
 * refuses anything not ending in `_test`. It does NOT touch
 * AFLDB_IMPORT_DATABASE_URL, and the repository .env points that at afldb_dev —
 * so without this redirect every mutation here would land in afldb_dev.
 *
 * ROLE, not just database (AFLDB-ISSUE-165 Stage 7). Redirecting to
 * AFLDB_TEST_DATABASE_URL alone makes every mutation below run as the database
 * OWNER, which can do anything — and §18.4 item 1 is the record of what that
 * hides: a `data_overrides` read that passed 24/24 as owner and would have
 * failed closed for the running application. The durable-record WRITE has the
 * same exposure and a narrower grant: migration 078 gives `afldb_import`
 * COLUMN-level INSERT/UPDATE on `data_overrides`, not table-level, so a
 * mutation that touches one ungranted column fails closed on DEV and nowhere
 * here. When the operator has configured the restricted DSN, the suite runs its
 * mutations as `afldb_import` and that gap closes; `tests/integration/guard.ts`
 * has already proved both DSNs name the same `_test` database, and
 * `importRole.validate()` re-proves the role and a real 42501 denial in
 * `beforeAll` before a single row is written.
 */
const importRole = createImportRoleParityHarness(
  process.env.AFLDB_TEST_DATABASE_URL,
  process.env.AFLDB_TEST_IMPORT_DATABASE_URL,
);
process.env.AFLDB_IMPORT_DATABASE_URL = process.env.AFLDB_TEST_IMPORT_DATABASE_URL
  ?? process.env.AFLDB_TEST_DATABASE_URL;

const root = process.cwd();
const testDbUrl = process.env.AFLDB_TEST_DATABASE_URL!;
const admin = postgres(testDbUrl, { max: 1, onnotice: () => {} });

/**
 * FIXTURE ISOLATION (repaired after the first DB-backed run).
 *
 * The first version of this suite shared ONE fixture award, ONE player and ONE
 * season across every test, and three failures followed directly from that —
 * none of them a defect in the code under test:
 *
 *   * the award-span test voided its winner and expected the award to span
 *     nothing, while eight earlier tests had left ACTIVE winners on the same
 *     award. `recomputeAwardSpan()` was right and the expectation was wrong;
 *   * the duplicate-confirmation test's FIRST create was refused as a
 *     duplicate, because earlier tests had already recorded that player on that
 *     award in that season — the duplicate check working exactly as designed;
 *   * the destructive-rebuild test could not create its row for the same reason.
 *
 * The repair is one rule: **every test that writes owns its own identity.** An
 * award is one INSERT, so each test makes its own; Hall of Fame names and
 * honour-team names carry the test's own tag. Nothing is shared but the season
 * and the two players, and neither of those can collide once the awards differ.
 *
 * REPEATABILITY is the second half, and it is what `purgeFixtures()` is for. It
 * runs in `beforeAll` AND `afterAll`, and it is keyed on two STABLE prefixes
 * (never a per-run nonce), so it also removes debris a CRASHED earlier run left
 * behind. One leak from the first run proved the need: a manual award winner's
 * durable record is keyed `manual_admin_edit:award_winner:<uuid>`, which carries
 * neither the marker nor the award slug, so the original cleanup missed it — and
 * a `record` override naming an award that no longer exists fails the next run's
 * replay closed. `purgeFixtures()` therefore also matches on the payload.
 */
const MARKER = 'AFLDB-ISSUE-165-TEST';
/** Every fixture award slug begins with this. Cleanup keys on it. */
const AWARD_PREFIX = 'afldb-issue-165-test-';
const AUDIT_FAIL_NOTE = 'AFLDB-ISSUE-165-GATE-FORCE-FAIL';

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

function runPython(body: string[]) {
  const script = [
    'import sys, os',
    `sys.path.insert(0, ${JSON.stringify(join(root, 'tools', 'migration'))})`,
    'import psycopg',
    'conn = psycopg.connect(os.environ["AFLDB_REPLAY_DSN"])',
    ...body,
  ].join('\n');
  return spawnSync(python, ['-c', script], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, AFLDB_REPLAY_DSN: testDbUrl },
  });
}

/**
 * Run the REAL `replay_admin_overrides` out of `tools/migration/common.py`.
 * Spawning the real function is the point: a reimplementation of the replay in
 * TypeScript would prove only that two pieces of test code agree.
 */
function runReplay(...tables: string[]) {
  return runPython([
    'from common import replay_admin_overrides',
    'try:',
    `    for table in ${JSON.stringify(tables)}:`,
    '        replay_admin_overrides(conn, table)',
    '    conn.commit()',
    'finally:',
    '    conn.close()',
    'print("REPLAY OK")',
  ]);
}

/**
 * Run the REAL `reload_keyed()` over the isolated reload fixture award, with the
 * exact key and column list `import_awards.py` passes for an award_winners
 * group. This is what proves the ORDINARY reload leaves `status` alone — the
 * whole reason migration 101 could add the column without an override for that
 * case — and that a corrected column IS reverted, which is why the correction
 * needs one.
 */
function runAwardReload(scopeAwardId: number, rows: unknown[][]) {
  return runPython([
    'import json',
    'from common import reload_keyed',
    `rows = json.loads(${JSON.stringify(JSON.stringify(rows))})`,
    'try:',
    '    reload_keyed(',
    '        conn, "award_winners", ["source_id", "source_record_id"],',
    '        ["award_id", "season", "player_id", "player_name_raw", "link_status_value",',
    '         "candidate_count", "club_id", "club_name_raw", "votes", "position",',
    '         "is_captain", "is_vice_captain", "note", "source_id", "source_record_id",',
    '         "import_batch_id"],',
    '        (tuple(r) for r in rows), None,',
    '        target_table="award_winners",',
    `        scope_column="award_id", scope_values=[${scopeAwardId}],`,
    `        scopes=[("source_id", [${wikipediaSourceId}], False)],`,
    '    )',
    '    conn.commit()',
    'finally:',
    '    conn.close()',
    'print("RELOAD OK")',
  ]);
}

let actorId = 0;
let createdThrowawayAdmin = false;
let season = 0;
/** A valid correction note for the few fixtures that deliberately write a sealed season (V2-GAP-006). */
const SEALED_FIXTURE_NOTE = 'Integration fixture: deliberate write to a sealed season.';
let wikipediaSourceId = 0;
const createdPlayerIds = new Set<number>();
let linkedPlayerId = 0;
let linkedPlayerIdentity = '';
let secondPlayerId = 0;
let secondPlayerIdentity = '';

/**
 * One fixture award per test, named after it.
 *
 * Cheap (a single INSERT) and it is what makes every per-award invariant —
 * the duplicate check on `(award_id, season, player_id)`, and
 * `awards.first_season`/`last_season` — a statement about THIS test's rows and
 * nothing else. `award_winners.award_id` is `ON DELETE CASCADE`, so dropping
 * the award at the end takes its winners with it.
 */
async function makeAward(tag: string): Promise<number> {
  const slug = `${AWARD_PREFIX}${tag}`;
  const [row] = await admin<{ id: number }[]>`
    INSERT INTO awards (slug, name, category, competition)
    VALUES (${slug}, ${`${MARKER} ${tag}`}, 'award', 'AFL')
    RETURNING id`;
  return row.id;
}

async function createPlayer(name: string): Promise<number> {
  const [row] = await admin<{ id: number }[]>`
    INSERT INTO players (display_name, search_name, sort_name, slug)
    VALUES (${name}, afldb_normalise_name(${name}), ${name},
            ${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')})
    RETURNING id`;
  createdPlayerIds.add(row.id);
  return row.id;
}

async function attachAflIdentity(playerId: number, suffix: string): Promise<string> {
  const path = `players/T/${MARKER}${suffix}.html`;
  await admin`
    INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
    VALUES ((SELECT id FROM sources WHERE key = 'afltables'),
            ${path}, ${playerId}, 'unique', 'afltables_profile_url')`;
  return `afltables:${path}`;
}

/** A source-owned winner of the given award, as the wikipedia loader would leave one. */
async function seedSourceWinner(awardId: number, recordId: string, over: {
  playerId?: number | null; playerName?: string; votes?: string | null; note?: string | null;
  season?: number;
} = {}): Promise<number> {
  const [row] = await admin<{ id: number }[]>`
    INSERT INTO award_winners
      (award_id, season, player_id, player_name_raw, link_status_value,
       club_id, club_name_raw, votes, position, note, source_id, source_record_id)
    VALUES (${awardId}, ${over.season ?? season}::smallint, ${over.playerId ?? linkedPlayerId},
            ${over.playerName ?? `${MARKER} Linked`},
            ${over.playerId === null ? 'unmatched' : 'resolved'}::link_status,
            NULL, NULL, ${over.votes ?? '12.00'}::numeric, NULL,
            ${over.note ?? null}, ${wikipediaSourceId}, ${recordId})
    RETURNING id`;
  return row.id;
}

/** The public player page the application revalidates for this fixture player. */
async function playerPageOf(playerId: number): Promise<string> {
  const [row] = await admin<{ slug: string }[]>`SELECT slug FROM players WHERE id = ${playerId}`;
  return playerPath(row.slug, playerId);
}

async function winnerRow(id: number) {
  const [row] = await admin<{
    status: string; statusReason: string | null; votes: string | null; note: string | null;
    season: number; playerId: number | null; updatedAt: string;
  }[]>`
    SELECT status, status_reason AS "statusReason", votes::text AS votes, note,
           season::int AS season, player_id AS "playerId", updated_at::text AS "updatedAt"
      FROM award_winners WHERE id = ${id}`;
  return row ?? null;
}

async function overridesFor(entityType: string, entityKey: string) {
  return admin<{ fieldGroup: string; values: Record<string, unknown>; isActive: boolean }[]>`
    SELECT field_group AS "fieldGroup", override_values AS values, is_active AS "isActive"
      FROM data_overrides
     WHERE entity_type = ${entityType} AND entity_key = ${entityKey}
     ORDER BY field_group`;
}

async function auditRows(table: string, rowId: number) {
  return admin<{ fieldGroup: string; newValues: Record<string, unknown> }[]>`
    SELECT field_group AS "fieldGroup", new_values AS "newValues"
      FROM data_edits WHERE table_name = ${table} AND row_id = ${rowId} ORDER BY id`;
}

/** The audit entries of one row with the `note` column, which `auditRows` leaves out. */
async function auditEntries(table: string, rowId: number) {
  return admin<{ fieldGroup: string; note: string | null; newValues: Record<string, unknown> }[]>`
    SELECT field_group AS "fieldGroup", note, new_values AS "newValues"
      FROM data_edits WHERE table_name = ${table} AND row_id = ${rowId} ORDER BY id`;
}

/**
 * Remove every row this suite can create, keyed on two STABLE prefixes so a
 * crashed earlier run is cleaned up too. Runs in `beforeAll` AND `afterAll`.
 *
 * Deliberately narrow: nothing is deleted that does not carry
 * `AFLDB-ISSUE-165-TEST` in a name or key, sit on an `afldb-issue-165-test-*`
 * award, or name one of those awards in its override payload. No real award,
 * inductee, honour team, player, override or audit row is inside any of these
 * predicates.
 *
 * The override sweep matches on the PAYLOAD as well as the key, and that is not
 * belt-and-braces. A manual award winner's durable record is keyed
 * `manual_admin_edit:award_winner:<uuid>`, which carries neither prefix — the
 * first DB-backed run leaked exactly one of those, and a `record` override
 * naming an award that no longer exists fails the NEXT run's replay closed with
 * "award_slug does not resolve to an award".
 */
async function purgeFixtures(): Promise<void> {
  const markerLike = `%${MARKER}%`;
  const markerPrefix = `${MARKER}%`;
  const awardLike = `${AWARD_PREFIX}%`;

  await admin`
    DELETE FROM data_edits
     WHERE table_name IN ('award_winners', 'hall_of_fame', 'honour_team_members')
       AND (new_values->>'entity_key' LIKE ${markerLike}
            OR new_values->>'award_slug' LIKE ${awardLike}
            OR new_values->>'team_name' LIKE ${markerPrefix}
            OR new_values->>'name' LIKE ${markerPrefix}
            OR new_values->>'player_name_raw' LIKE ${markerPrefix})`;
  await admin`
    DELETE FROM data_overrides
     WHERE entity_type IN ('award_winners', 'hall_of_fame', 'honour_team_members')
       AND (entity_key LIKE ${markerLike}
            OR entity_key LIKE ${`%${AWARD_PREFIX}%`}
            OR override_values->>'award_slug' LIKE ${awardLike}
            OR override_values->>'player_name_raw' LIKE ${markerPrefix})`;
  await admin`
    DELETE FROM award_winners
     WHERE award_id IN (SELECT id FROM awards WHERE slug LIKE ${awardLike})
        OR player_name_raw LIKE ${markerPrefix}`;
  await admin`DELETE FROM hall_of_fame WHERE name LIKE ${markerPrefix}`;
  await admin`DELETE FROM honour_team_members WHERE team_name LIKE ${markerPrefix}`;
  // The awards last: the CASCADE on award_winners.award_id takes any winner the
  // sweep above could not name.
  await admin`DELETE FROM awards WHERE slug LIKE ${awardLike}`;
  // And the fixture players, which exist only to be linked from the rows above.
  await admin`
    DELETE FROM external_identities
     WHERE player_id IN (SELECT id FROM players WHERE display_name LIKE ${markerPrefix})`;
  await admin`DELETE FROM players WHERE display_name LIKE ${markerPrefix}`;
}

beforeAll(async () => {
  // Proves current_database(), current_user = afldb_import and a live 42501
  // denial before the first mutation, so a suite that claims importer-role
  // coverage cannot silently be running as the owner.
  if (importRole.isConfigured) {
    const proof = await importRole.validate();
    expect(proof.restricted.role).toBe('afldb_import');
    expect(proof.restricted.database).toBe(proof.owner.database);
    expect(proof.restricted.database).toMatch(/_test$/);
  }

  const [bound] = await sql<{ year: number }[]>`SELECT max(year)::int AS year FROM seasons`;
  season = bound.year;
  setFixtureSeasonOpen(season);

  const [existingAdmin] = await sql<{ id: number }[]>`SELECT id FROM auth_users ORDER BY id LIMIT 1`;
  if (existingAdmin) {
    actorId = existingAdmin.id;
  } else {
    const [created] = await admin<{ id: number }[]>`
      INSERT INTO auth_users (email, role)
      VALUES ('issue-165-awards-test@example.test', 'super_admin') RETURNING id`;
    actorId = created.id;
    createdThrowawayAdmin = true;
  }

  const [wikipedia] = await admin<{ id: number }[]>`SELECT id FROM sources WHERE key = 'wikipedia'`;
  wikipediaSourceId = wikipedia.id;

  // Debris from a crashed earlier run would be REPLAYED by this one, so the
  // suite clears its own prefixes before it starts rather than assuming the
  // last run exited cleanly.
  await purgeFixtures();

  linkedPlayerId = await createPlayer(`${MARKER} Linked`);
  linkedPlayerIdentity = await attachAflIdentity(linkedPlayerId, 'Linked');
  secondPlayerId = await createPlayer(`${MARKER} Second`);
  secondPlayerIdentity = await attachAflIdentity(secondPlayerId, 'Second');
});

afterAll(async () => {
  await purgeFixtures();
  // Belt and braces for a player whose display name the suite changed: the
  // prefix sweep above is the general rule, this is the exact set.
  for (const id of createdPlayerIds) {
    await admin`DELETE FROM external_identities WHERE player_id = ${id}`;
    await admin`DELETE FROM players WHERE id = ${id}`;
  }
  if (createdThrowawayAdmin) await admin`DELETE FROM auth_users WHERE id = ${actorId}`;
  await admin.end({ timeout: 5 });
});

// -------------------------------------------------------------------------

describe('migration 101 — the schema the lifecycle stands on', () => {
  it('applies cleanly: three columns and two CHECKs on each of the three tables', async () => {
    const columns = await admin<{ table: string; column: string; nullable: string }[]>`
      SELECT table_name AS table, column_name AS column, is_nullable AS nullable
        FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name IN ('award_winners', 'hall_of_fame', 'honour_team_members')
         AND column_name IN ('status', 'status_reason', 'updated_at')
       ORDER BY table_name, column_name`;
    expect(columns).toHaveLength(9);
    for (const c of columns) {
      expect(c.nullable, `${c.table}.${c.column}`)
        .toBe(c.column === 'status_reason' ? 'YES' : 'NO');
    }
    // created_at is deliberately absent (§8): data_edits already records when a
    // row was made and by whom.
    const [created] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM information_schema.columns
       WHERE table_schema = 'public' AND column_name = 'created_at'
         AND table_name IN ('award_winners', 'hall_of_fame', 'honour_team_members')`;
    expect(created.n).toBe(0);

    // Each constraint is named and checked EXPLICITLY. The first version of
    // this assertion counted `conname LIKE '%status%'` and expected 6, which
    // can only ever find 3: `<table>_void_reason_ck` does not contain the word
    // "status". That was a defect in the query, not in the migration — the
    // schema constraints are correctly named and are NOT renamed to suit it.
    const required = ['award_winners', 'hall_of_fame', 'honour_team_members']
      .flatMap((t) => [`${t}_status_ck`, `${t}_void_reason_ck`]);
    const checks = await admin<{ name: string; def: string }[]>`
      SELECT conname AS name, pg_get_constraintdef(oid) AS def
        FROM pg_constraint
       WHERE conrelid IN ('award_winners'::regclass, 'hall_of_fame'::regclass,
                          'honour_team_members'::regclass)
         AND contype = 'c'
         AND conname = ANY(${required})
       ORDER BY conname`;
    expect(checks.map((c) => c.name)).toEqual([...required].sort());

    const byName = new Map(checks.map((c) => [c.name, c.def] as const));
    for (const table of ['award_winners', 'hall_of_fame', 'honour_team_members']) {
      const status = byName.get(`${table}_status_ck`)!;
      expect(status, table).toContain("'active'");
      expect(status, table).toContain("'void'");
      // Two states, not three: an award result, an induction or a team
      // selection does not cease the way an appointment does.
      expect(status, table).not.toContain("'ended'");

      const reason = byName.get(`${table}_void_reason_ck`)!;
      expect(reason, table).toContain('status_reason');
      expect(reason, table).toContain("'void'");
    }
  });

  it('makes the identity keys active-row-only, and leaves award_winners alone', async () => {
    const indexes = await admin<{ name: string; def: string }[]>`
      SELECT indexname AS name, indexdef AS def FROM pg_indexes
       WHERE schemaname = 'public'
         AND indexname IN ('hall_of_fame_active_name_uq', 'honour_team_linked_player_uq',
                           'honour_team_unlinked_name_uq')
       ORDER BY indexname`;
    expect(indexes.map((i) => i.name)).toEqual([
      'hall_of_fame_active_name_uq', 'honour_team_linked_player_uq',
      'honour_team_unlinked_name_uq',
    ]);
    for (const index of indexes) expect(index.def).toContain("status <> 'void'");
    expect(indexes[0].def).toContain('NULLS NOT DISTINCT');

    // 042's global constraint is gone; award_winners' source key is untouched.
    const [gone] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_constraint WHERE conname = 'hall_of_fame_name_uq'`;
    expect(gone.n).toBe(0);
    const [kept] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_constraint WHERE conname = 'award_winners_source_uq'`;
    expect(kept.n).toBe(1);
  });

  it('admits the three entity types and no settle target', async () => {
    const [check] = await admin<{ def: string }[]>`
      SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
       WHERE conname = 'data_overrides_entity_type_check'`;
    for (const entity of ['award_winners', 'hall_of_fame', 'honour_team_members',
      'players', 'club_leadership']) {
      expect(check.def).toContain(entity);
    }
    // AFLDB-ISSUE-257: `player_match_stats` is no longer unrepresentable; migration
    // 110 admits it (State B) and the settle answers it from rows. The other two
    // settle targets must still be absent in either schema state.
    for (const settle of ['match_period_scores', 'brownlow_round_votes']) {
      expect(check.def).not.toContain(settle);
    }
  });

  it('B-1 holds on this database: every award winner carries a durable key', async () => {
    const [counts] = await admin<{ total: number; noSource: number; noRecord: number }[]>`
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE source_id IS NULL)::int AS "noSource",
             count(*) FILTER (WHERE source_record_id IS NULL)::int AS "noRecord"
        FROM award_winners`;
    expect(counts.noSource).toBe(0);
    expect(counts.noRecord).toBe(0);
    expect(counts.total).toBeGreaterThan(0);
  });
});

describe('award_winners — correction, void, reinstate, replace', () => {
  it('corrects a source-owned row as a DELTA, and audits it atomically', async () => {
    const awardId = await makeAward('correct');
    const recordId = `${MARKER}:correct`;
    const id = await seedSourceWinner(awardId, recordId, { votes: '12.00', note: null });
    const before = await winnerRow(id);

    const result = await correctAwardWinner({
      rowId: id,
      expectedUpdatedAt: before!.updatedAt,
      adminUserId: actorId,
      fields: { votes: '15.5', note: 'recount' },
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);

    const after = await winnerRow(id);
    expect(after!.votes).toBe('15.50');
    expect(after!.note).toBe('recount');

    // The durable record is a DELTA under 'correction' — only what changed, so
    // the reload keeps supplying everything else.
    const key = awardWinnerEntityKey('wikipedia', recordId);
    const overrides = await overridesFor('award_winners', key);
    expect(overrides).toHaveLength(1);
    expect(overrides[0].fieldGroup).toBe('correction');
    expect(Object.keys(overrides[0].values).sort()).toEqual(['note', 'votes']);
    expect(overrides[0].isActive).toBe(true);

    const audit = await auditRows('award_winners', id);
    expect(audit).toHaveLength(1);
    expect(audit[0].fieldGroup).toBe('award_winner_corrected');
    expect(audit[0].newValues.entity_key).toBe(key);
  });

  it('refuses a stale expectedUpdatedAt without writing anything', async () => {
    const awardId = await makeAward('stale');
    const recordId = `${MARKER}:stale`;
    const id = await seedSourceWinner(awardId, recordId);
    const before = await winnerRow(id);

    const result = await correctAwardWinner({
      rowId: id,
      expectedUpdatedAt: '1999-01-01 00:00:00+00',
      adminUserId: actorId,
      fields: { note: 'should not land' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('stale');

    const after = await winnerRow(id);
    expect(after!.note).toBe(before!.note);
    expect(await overridesFor('award_winners', awardWinnerEntityKey('wikipedia', recordId)))
      .toHaveLength(0);
    expect(await auditRows('award_winners', id)).toHaveLength(0);
  });

  it('refuses to correct an identity-bearing field at all', async () => {
    const awardId = await makeAward('identity');
    const id = await seedSourceWinner(awardId, `${MARKER}:identity`);
    const row = await winnerRow(id);
    const result = await correctAwardWinner({
      rowId: id,
      expectedUpdatedAt: row!.updatedAt,
      adminUserId: actorId,
      fields: { note: 'x' },
      identityAttempt: { playerId: secondPlayerId },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('forbidden');
      expect(result.error).toContain('Void this award winner');
    }
    expect(await auditRows('award_winners', id)).toHaveLength(0);
  });

  it('refuses a row with no durable key (B-1 defensive path)', async () => {
    const awardId = await makeAward('keyless');
    const [row] = await admin<{ id: number }[]>`
      INSERT INTO award_winners
        (award_id, season, player_name_raw, link_status_value, source_id, source_record_id)
      VALUES (${awardId}, ${season}::smallint, ${`${MARKER} Keyless`},
              'unmatched'::link_status, NULL, NULL)
      RETURNING id`;
    const current = await winnerRow(row.id);
    const result = await voidAwardWinner({
      rowId: row.id,
      expectedUpdatedAt: current!.updatedAt,
      adminUserId: actorId,
      reason: 'wrong',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('no_durable_key');
    expect((await winnerRow(row.id))!.status).toBe('active');
    await admin`DELETE FROM award_winners WHERE id = ${row.id}`;
  });

  it('voids, reinstates, and moves the award span inside the same transaction (D-11)', async () => {
    // This test's award has exactly ONE winner, which is what makes the
    // expectation below a statement about the invariant rather than about
    // whatever earlier tests happened to leave behind.
    const awardId = await makeAward('span');
    const recordId = `${MARKER}:span`;
    const id = await seedSourceWinner(awardId, recordId);
    await admin`UPDATE awards SET first_season = ${season}::smallint,
                                  last_season = ${season}::smallint WHERE id = ${awardId}`;

    const row = await winnerRow(id);
    const voided = await voidAwardWinner({
      rowId: id, expectedUpdatedAt: row!.updatedAt, adminUserId: actorId,
      reason: 'entered against the wrong award',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);
    expect((await winnerRow(id))!.status).toBe('void');

    // The only winner is void, so the award spans nothing. Honest, rather than
    // a stale span kept for tidiness.
    const [spanAfterVoid] = await admin<{ first: number | null; last: number | null }[]>`
      SELECT first_season::int AS first, last_season::int AS last FROM awards WHERE id = ${awardId}`;
    expect(spanAfterVoid.first).toBeNull();
    expect(spanAfterVoid.last).toBeNull();

    const overrides = await overridesFor('award_winners', awardWinnerEntityKey('wikipedia', recordId));
    expect(overrides.map((o) => o.fieldGroup)).toEqual(['lifecycle']);
    expect(overrides[0].values.status).toBe('void');
    expect(overrides[0].values.status_reason).toBe('entered against the wrong award');

    const reinstated = await reinstateAwardWinner({
      rowId: id,
      expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId,
    });
    expect(reinstated.ok, JSON.stringify(reinstated)).toBe(true);
    expect((await winnerRow(id))!.status).toBe('active');
    expect((await winnerRow(id))!.statusReason).toBeNull();
    const [spanAfterReinstate] = await admin<{ first: number | null }[]>`
      SELECT first_season::int AS first FROM awards WHERE id = ${awardId}`;
    expect(spanAfterReinstate.first).toBe(season);
  });

  it('voids a voided row no further, and refuses a second void', async () => {
    const awardId = await makeAward('twice');
    const id = await seedSourceWinner(awardId, `${MARKER}:twice`);
    const first = await voidAwardWinner({
      rowId: id, expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId, reason: 'duplicate',
    });
    expect(first.ok).toBe(true);
    const second = await voidAwardWinner({
      rowId: id, expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId, reason: 'duplicate again',
    });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe('invalid_transition');
  });

  it('replaces the wrong winner with the right one, cross-linked by natural key', async () => {
    const awardId = await makeAward('replace');
    const recordId = `${MARKER}:replace`;
    const id = await seedSourceWinner(awardId, recordId);
    const result = await replaceAwardWinner({
      rowId: id,
      expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId,
      reason: 'the wrong player was recorded',
      replacement: { awardId, season, playerId: secondPlayerId },
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;

    // ISSUE-282: both rows' public pages are revalidated, not only the voided
    // row's. The old player's page stops listing the award; the new player's
    // page starts to.
    expect(result.revalidatePaths).toContain(await playerPageOf(linkedPlayerId));
    expect(result.revalidatePaths).toContain(await playerPageOf(secondPlayerId));
    expect(new Set(result.revalidatePaths).size).toBe(result.revalidatePaths.length);

    expect((await winnerRow(id))!.status).toBe('void');
    const replacement = await readAwardWinner(result.rowId);
    expect(replacement!.status).toBe('active');
    expect(replacement!.playerId).toBe(secondPlayerId);
    expect(replacement!.sourceKey).toBe('manual_admin_edit');

    // Cross-linked by NATURAL KEY, never by surrogate id: a rebuild and a
    // promotion both renumber these rows.
    const oldKey = awardWinnerEntityKey('wikipedia', recordId);
    const [oldOverride] = await overridesFor('award_winners', oldKey);
    expect(oldOverride.fieldGroup).toBe('lifecycle');
    expect(oldOverride.values.replaced_by_key).toBe(result.entityKey);
    const [newOverride] = await overridesFor('award_winners', result.entityKey);
    expect(newOverride.fieldGroup).toBe('record');
    expect(newOverride.values.replaces_key).toBe(oldKey);
    expect(newOverride.values.player_identity).toBe(secondPlayerIdentity);
    for (const value of [
      JSON.stringify(oldOverride.values), JSON.stringify(newOverride.values),
    ]) {
      expect(value).not.toContain(`"${id}"`);
      expect(value).not.toContain('row_id');
    }
  });

  it('replacing onto a season the player already holds refuses the duplicate, then honours the confirmation (ISSUE-285)', async () => {
    // The trigger in the runbook: a row sits in the WRONG season and the player's
    // other row for the RIGHT season already exists, so moving it is a duplicate
    // by the rule and legitimate by the 1984 All-Australian shape. Its own award,
    // so every count below is a statement about this test's rows only.
    const awardId = await makeAward('replace-duplicate');
    const [prior] = await admin<{ year: number }[]>`
      SELECT max(year)::int AS year FROM seasons WHERE year < ${season}`;
    expect(prior?.year, 'a season earlier than the latest is needed to move a row from').toBeTruthy();
    const wrongSeason = prior!.year;

    const existingId = await seedSourceWinner(awardId, `${MARKER}:replace-dup-existing`);
    const targetRecordId = `${MARKER}:replace-dup-target`;
    const targetId = await seedSourceWinner(awardId, targetRecordId, { season: wrongSeason });
    const targetKey = awardWinnerEntityKey('wikipedia', targetRecordId);

    const activeFor = async (forSeason: number) => (await admin<{ id: number }[]>`
      SELECT id::int AS id FROM award_winners
       WHERE award_id = ${awardId} AND season = ${forSeason}::smallint
         AND player_id = ${linkedPlayerId} AND status = 'active'
       ORDER BY id`).map((r) => r.id);
    const totalRows = async () => (await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM award_winners WHERE award_id = ${awardId}`)[0].n;

    const targetBefore = await winnerRow(targetId);
    const existingBefore = await winnerRow(existingId);
    expect(await activeFor(season)).toEqual([existingId]);
    expect(await totalRows()).toBe(2);

    // 1. WITHOUT the confirmation: refused as a duplicate, and refused whole.
    const refused = await replaceAwardWinner({
      rowId: targetId,
      expectedUpdatedAt: targetBefore!.updatedAt,
      adminUserId: actorId,
      reason: 'entered against the wrong season',
      note: SEALED_FIXTURE_NOTE, // the void is in the sealed wrong season (V2-GAP-006)
      replacement: { awardId, season, playerId: linkedPlayerId },
    });
    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(refused.reason).toBe('duplicate');
      expect(refused.error).toContain(`#${existingId}`);
    }
    // The void happens before the duplicate check inside the transaction, so
    // this is the proof that the refusal rolled the void back with it.
    const targetAfterRefusal = await winnerRow(targetId);
    expect(targetAfterRefusal!.status).toBe('active');
    expect(targetAfterRefusal!.statusReason).toBeNull();
    expect(targetAfterRefusal!.updatedAt).toBe(targetBefore!.updatedAt);
    expect(await winnerRow(existingId)).toEqual(existingBefore);
    expect(await totalRows()).toBe(2);
    expect(await activeFor(season)).toEqual([existingId]);
    expect(await overridesFor('award_winners', targetKey)).toHaveLength(0);
    expect(await auditRows('award_winners', targetId)).toHaveLength(0);

    // 2. WITH the confirmation: the same replacement now succeeds.
    const confirmed = await replaceAwardWinner({
      rowId: targetId,
      expectedUpdatedAt: targetBefore!.updatedAt,
      adminUserId: actorId,
      reason: 'entered against the wrong season',
      note: SEALED_FIXTURE_NOTE, // the void is in the sealed wrong season (V2-GAP-006)
      replacement: { awardId, season, playerId: linkedPlayerId, confirmDuplicate: true },
    });
    expect(confirmed.ok, JSON.stringify(confirmed)).toBe(true);
    if (!confirmed.ok) return;

    // Persisted: the wrong-season row is void with its reason, the replacement is
    // an active manual row in the right season, and the player now legitimately
    // holds two active rows there. The pre-existing row is untouched.
    const voided = await winnerRow(targetId);
    expect(voided!.status).toBe('void');
    expect(voided!.statusReason).toBe('entered against the wrong season');
    expect(voided!.season).toBe(wrongSeason);
    const created = await winnerRow(confirmed.rowId);
    expect(created!.status).toBe('active');
    expect(created!.season).toBe(season);
    expect(created!.playerId).toBe(linkedPlayerId);
    expect((await readAwardWinner(confirmed.rowId))!.sourceKey).toBe('manual_admin_edit');
    expect(await activeFor(season)).toEqual([existingId, confirmed.rowId]);
    expect(await activeFor(wrongSeason)).toEqual([]);
    expect(await totalRows()).toBe(3);
    expect(await winnerRow(existingId)).toEqual(existingBefore);

    // Durable record: cross-linked by natural key, never by surrogate id.
    const [oldOverride] = await overridesFor('award_winners', targetKey);
    expect(oldOverride.fieldGroup).toBe('lifecycle');
    expect(oldOverride.values.status).toBe('void');
    expect(oldOverride.values.replaced_by_key).toBe(confirmed.entityKey);
    const [newOverride] = await overridesFor('award_winners', confirmed.entityKey);
    expect(newOverride.fieldGroup).toBe('record');
    expect(newOverride.values.replaces_key).toBe(targetKey);
    expect(newOverride.values.season).toBe(season);
    expect(newOverride.values.player_identity).toBe(linkedPlayerIdentity);

    // Audit: one voided row and one created row, sharing the replacement id.
    const voidAudit = await auditRows('award_winners', targetId);
    expect(voidAudit.map((a) => a.fieldGroup)).toEqual(['award_winner_voided']);
    expect(voidAudit[0].newValues.replacement_id).toBe(confirmed.replacementId);
    expect(voidAudit[0].newValues.replaced_by_key).toBe(confirmed.entityKey);
    const createAudit = await auditRows('award_winners', confirmed.rowId);
    expect(createAudit.map((a) => a.fieldGroup)).toEqual(['award_winner_created']);
    expect(createAudit[0].newValues.replacement_id).toBe(confirmed.replacementId);
    expect(createAudit[0].newValues.replaces).toBe(targetKey);
  });

  it('surfaces a same-player duplicate for confirmation rather than refusing it (R-5)', async () => {
    // Its OWN award, so the first create below is genuinely the first row for
    // this (award, season, player). Sharing one award across the suite is what
    // made this test's first create refuse on the first DB-backed run.
    const awardId = await makeAward('duplicate');
    const first = await createAwardWinner({
      awardId, season, playerId: linkedPlayerId, adminUserId: actorId,
    });
    expect(first.ok, JSON.stringify(first)).toBe(true);

    const second = await createAwardWinner({
      awardId, season, playerId: linkedPlayerId, adminUserId: actorId,
    });
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.reason).toBe('duplicate');
      expect(second.error).toContain('1984 All-Australian');
    }

    // The 1984 All-Australian shape: two legitimate rows for one player in one
    // award season, which migration 042 exists to keep representable.
    const confirmed = await createAwardWinner({
      awardId, season, playerId: linkedPlayerId, adminUserId: actorId, confirmDuplicate: true,
    });
    expect(confirmed.ok, JSON.stringify(confirmed)).toBe(true);
  });

  it('rolls the canonical write back when its audit row cannot be written', async () => {
    // data_edits.note is capped at 2000 characters by the writer, so the forced
    // failure is an admin_user_id that no auth_users row carries: the audit
    // INSERT then violates its foreign key and must take the UPDATE with it.
    const awardId = await makeAward('atomic');
    const recordId = `${MARKER}:atomic`;
    const id = await seedSourceWinner(awardId, recordId, { note: AUDIT_FAIL_NOTE });
    const before = await winnerRow(id);

    const result = await voidAwardWinner({
      rowId: id,
      expectedUpdatedAt: before!.updatedAt,
      adminUserId: -1,
      reason: 'forced audit failure',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('failed');

    const after = await winnerRow(id);
    expect(after!.status).toBe('active');
    expect(after!.statusReason).toBeNull();
    expect(await overridesFor('award_winners', awardWinnerEntityKey('wikipedia', recordId)))
      .toHaveLength(0);
    expect(await auditRows('award_winners', id)).toHaveLength(0);
  });

  it('D-10: a voided winner leaves the admin player-link queue', async () => {
    const awardId = await makeAward('queue');
    const id = await seedSourceWinner(awardId, `${MARKER}:queue`, {
      playerId: null, playerName: `${MARKER} Unlinked Winner`,
    });
    const inQueue = async () => (await listUnresolvedLinks('award_winners'))
      .some((r) => r.targetId === id);
    expect(await inQueue()).toBe(true);

    const voided = await voidAwardWinner({
      rowId: id, expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId, reason: 'never happened',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);
    expect(await inQueue()).toBe(false);
  });
});

/**
 * The two create-path refusals AFLDB-ISSUE-165 §18.6 recorded as reaching a
 * test only through the RETIRED `awards-admin.ts`.
 *
 * Both are reimplemented in `admin-awards.ts` — the module `/admin/awards`
 * actually calls — and neither had a test pointed at that copy, so the Brownlow
 * stop condition the ISSUE-156 P5 handoff names ("never a second Brownlow
 * authority") was enforced only by a contract on a module with no caller. These
 * assert the LIVE path. Nothing is written: both cases refuse before any INSERT
 * and `RollbackRefusal` takes the transaction with it.
 */
describe('create-path refusals on the live module (§18.6 residue)', () => {
  it('refuses to write a Brownlow winner into award_winners at all', async () => {
    const [brownlow] = await admin<{ id: number }[]>`
      SELECT id::int AS id FROM awards WHERE slug = ${BROWNLOW_AWARD_SLUG}`;
    expect(brownlow, 'afldb_test carries the brownlow-medal award').toBeTruthy();

    const before = await admin<{ n: string }[]>`
      SELECT count(*)::text AS n FROM award_winners WHERE award_id = ${brownlow.id}`;

    const refused = await createAwardWinner({
      awardId: brownlow.id, season, playerId: linkedPlayerId, adminUserId: actorId,
    });
    expect(refused.ok).toBe(false);
    if (!refused.ok) {
      expect(refused.reason).toBe('forbidden');
      expect(refused.error).toContain('brownlow_season_votes');
    }

    // The refusal is a refusal, not a partial write.
    const after = await admin<{ n: string }[]>`
      SELECT count(*)::text AS n FROM award_winners WHERE award_id = ${brownlow.id}`;
    expect(after[0].n).toBe(before[0].n);
  });

  it('stamps the HISTORICAL club identity on a club best-and-fairest season', async () => {
    // A club whose season identity in some past season is a DIFFERENT clubs row
    // from the modern one (a rename carried on one organization_id). Skipped
    // rather than asserted if this database holds no such lineage, because the
    // claim is about identity resolution, not about the fixture data.
    const [lineage] = await admin<{
      modernId: number; historicalId: number; historicalName: string; year: number;
    }[]>`
      SELECT modern.id::int AS "modernId",
             historical.id::int AS "historicalId",
             historical.name AS "historicalName",
             s.year::int AS year
        FROM clubs modern
        CROSS JOIN LATERAL (
          SELECT year FROM seasons ORDER BY year LIMIT 200
        ) s
        JOIN clubs historical
          ON historical.id = afldb_identity_for_season(modern.organization_id, s.year::smallint)
       WHERE historical.id <> modern.id
       LIMIT 1`;
    if (!lineage) {
      expect.soft(lineage, 'no renamed club lineage on this database').toBeUndefined();
      return;
    }

    const slug = `${AWARD_PREFIX}bandf`;
    const [award] = await admin<{ id: number }[]>`
      INSERT INTO awards (slug, name, category, competition, club_id)
      VALUES (${slug}, ${`${MARKER} best and fairest`}, 'club_best_and_fairest', 'AFL',
              ${lineage.modernId})
      RETURNING id`;

    // The admin supplies no club at all: the award's own organization plus the
    // season decide it, and the answer is the historical row, not the modern one.
    const created = await createAwardWinner({
      awardId: award.id, season: lineage.year, playerId: linkedPlayerId, adminUserId: actorId,
      adminNote: SEALED_FIXTURE_NOTE, // a historical (sealed) season: V2-GAP-006
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    if (!created.ok) return;

    const [row] = await admin<{ clubId: number; clubNameRaw: string | null }[]>`
      SELECT club_id::int AS "clubId", club_name_raw AS "clubNameRaw"
        FROM award_winners WHERE id = ${created.rowId}`;
    expect(row.clubId).toBe(lineage.historicalId);
    expect(row.clubNameRaw).toBe(lineage.historicalName);

    // And an explicit club that contradicts the season identity is refused,
    // rather than quietly overwritten with the right one.
    const conflicting = await createAwardWinner({
      awardId: award.id, season: lineage.year, playerId: secondPlayerId,
      clubId: lineage.modernId, adminUserId: actorId,
    });
    expect(conflicting.ok).toBe(false);
    if (!conflicting.ok) expect(conflicting.reason).toBe('validation');
  });
});

describe('hall_of_fame — removed_year is not lifecycle, and replacement re-uses the key', () => {
  it('corrects removed_year without touching status, and vice versa', async () => {
    const name = `${MARKER} Removed Year Inductee`;
    const created = await createHallOfFameInductee({
      name, inductedYear: 2000, category: 'Player', adminUserId: actorId,
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    if (!created.ok) return;

    const row = await readHallOfFameInductee(created.rowId);
    const corrected = await correctHallOfFameInductee({
      rowId: created.rowId,
      expectedUpdatedAt: row!.updatedAt,
      adminUserId: actorId,
      fields: { removedYear: 2010, notes: 'removed from the Hall in 2010' },
    });
    expect(corrected.ok, JSON.stringify(corrected)).toBe(true);

    const after = await readHallOfFameInductee(created.rowId);
    // A real inductee formally removed from the Hall of Fame. The ROW is still
    // completely valid, so its status is untouched.
    expect(after!.removedYear).toBe(2010);
    expect(after!.status).toBe('active');

    const voided = await voidHallOfFameInductee({
      rowId: created.rowId,
      expectedUpdatedAt: after!.updatedAt,
      adminUserId: actorId,
      reason: 'this row was a data-entry error',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);
    const final = await readHallOfFameInductee(created.rowId);
    // Voiding says nothing about removed_year and does not clear it: the two
    // concepts stay visibly separate.
    expect(final!.status).toBe('void');
    expect(final!.removedYear).toBe(2010);
  });

  it('replaces a source-owned entry under the same name and year', async () => {
    const name = `${MARKER} Source Inductee`;
    const [seeded] = await admin<{ id: number }[]>`
      INSERT INTO hall_of_fame (name, link_status_value, category, inducted_year, source_id)
      VALUES (${name}, 'unmatched'::link_status, 'Player', 1999, ${wikipediaSourceId})
      RETURNING id`;
    const row = await readHallOfFameInductee(seeded.id);

    const result = await replaceHallOfFameInductee({
      rowId: seeded.id,
      expectedUpdatedAt: row!.updatedAt,
      adminUserId: actorId,
      reason: 'the wrong person was recorded under this name',
      replacement: { name, inductedYear: 1999, playerId: linkedPlayerId, category: 'Player' },
    });
    // The active-row-only index (migration 101) is the whole reason this is
    // possible: under 042's global key the replacement collided with the record
    // of its own predecessor.
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;

    // ISSUE-282: the voided entry was unlinked and the replacement links a
    // player, so the linked player's page is a path only the created row has.
    expect(result.revalidatePaths).toContain('/hall-of-fame');
    expect(result.revalidatePaths).toContain(await playerPageOf(linkedPlayerId));
    expect(new Set(result.revalidatePaths).size).toBe(result.revalidatePaths.length);

    expect((await readHallOfFameInductee(seeded.id))!.status).toBe('void');
    const replacement = await readHallOfFameInductee(result.rowId);
    expect(replacement!.status).toBe('active');
    expect(replacement!.playerId).toBe(linkedPlayerId);

    // THE SUPPLIED NAME IS THE KEY, and linking a player does not move it.
    // The linked player's display name is deliberately DIFFERENT here, because
    // that is the case the first DB-backed run caught: `insertHallOfFame()`
    // overwrote the administrator's name with `players.display_name`, so the
    // induction was filed under a different (name, inducted_year) — a silent
    // identity move on the one table whose name IS its identity, and one that
    // makes "re-enter the voided inductee under the same name and year while
    // linking the person it should have been" impossible.
    const [linkedPlayer] = await admin<{ displayName: string }[]>`
      SELECT display_name AS "displayName" FROM players WHERE id = ${linkedPlayerId}`;
    expect(linkedPlayer.displayName).not.toBe(name);
    expect(replacement!.name).toBe(name);

    // Two rows, one name and year — distinguished by their SOURCE halves.
    expect(result.voidedEntityKey).toBe(hallOfFameEntityKey('wikipedia', name, 1999));
    expect(result.entityKey).toBe(hallOfFameEntityKey('manual_admin_edit', name, 1999));

    // A second active row for that identity is refused in a sentence, not by a
    // raw unique-index error.
    const duplicate = await createHallOfFameInductee({
      name, inductedYear: 1999, category: 'Player', adminUserId: actorId,
    });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.reason).toBe('duplicate');
  });

  it('replacing an entry into another induction year revalidates both years (ISSUE-282)', async () => {
    const name = `${MARKER} Moved Inductee`;
    const [seeded] = await admin<{ id: number }[]>`
      INSERT INTO hall_of_fame (name, link_status_value, category, inducted_year, source_id)
      VALUES (${name}, 'unmatched'::link_status, 'Player', 1998, ${wikipediaSourceId})
      RETURNING id`;
    const row = await readHallOfFameInductee(seeded.id);

    const result = await replaceHallOfFameInductee({
      rowId: seeded.id,
      expectedUpdatedAt: row!.updatedAt,
      adminUserId: actorId,
      reason: 'inducted in a different year',
      replacement: { name, inductedYear: 2001, playerId: linkedPlayerId, category: 'Player' },
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;

    // The voided entry's season page (1998) and the created entry's (2001) are
    // both stale until revalidated; the union is returned, once each.
    for (const path of [
      '/hall-of-fame', seasonPath(1998), seasonPath(2001), await playerPageOf(linkedPlayerId),
    ]) {
      expect(result.revalidatePaths, path).toContain(path);
    }
    expect(new Set(result.revalidatePaths).size).toBe(result.revalidatePaths.length);
  });
});

describe('honour_team_members — both identity axes', () => {
  it('records, corrects and voids a linked row and a raw-name row', async () => {
    const teamName = `${MARKER} Team of the Century`;
    const linked = await createHonourTeamMember({
      teamName, playerId: linkedPlayerId, position: 'FB', adminUserId: actorId,
    });
    expect(linked.ok, JSON.stringify(linked)).toBe(true);
    const unlinked = await createHonourTeamMember({
      teamName, playerNameRaw: `${MARKER} Unlinked Member`,
      position: 'HB', adminUserId: actorId,
    });
    expect(unlinked.ok, JSON.stringify(unlinked)).toBe(true);
    if (!linked.ok || !unlinked.ok) return;

    expect(linked.entityKey)
      .toBe(honourTeamEntityKey('manual_admin_edit', teamName, linkedPlayerIdentity));
    expect(unlinked.entityKey)
      .toBe(honourTeamEntityKey('manual_admin_edit', teamName, `name:${MARKER} Unlinked Member`));

    const row = await readHonourTeamMember(linked.rowId);
    const corrected = await correctHonourTeamMember({
      rowId: linked.rowId,
      expectedUpdatedAt: row!.updatedAt,
      adminUserId: actorId,
      fields: { position: 'CHB', sortOrder: 3 },
    });
    expect(corrected.ok, JSON.stringify(corrected)).toBe(true);
    const after = await readHonourTeamMember(linked.rowId);
    expect(after!.position).toBe('CHB');
    expect(after!.sortOrder).toBe(3);

    // A manual row's durable record is the WHOLE row, not a delta: nothing
    // reloads it, so there is no source value for a delta to be a delta of.
    const [override] = await overridesFor('honour_team_members', linked.entityKey);
    expect(override.fieldGroup).toBe('record');
    expect(override.values.position).toBe('CHB');

    const voided = await voidHonourTeamMember({
      rowId: unlinked.rowId,
      expectedUpdatedAt: (await readHonourTeamMember(unlinked.rowId))!.updatedAt,
      adminUserId: actorId,
      reason: 'never selected',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);

    // Voided, so the team place is free again and the same raw name may be
    // recorded once more — which under migration 059's unqualified index it
    // could not have been.
    const again = await createHonourTeamMember({
      teamName, playerNameRaw: `${MARKER} Unlinked Member`, adminUserId: actorId,
    });
    expect(again.ok).toBe(false);
    // ...except that the durable key is natural, so the identity is already
    // claimed by the voided row's own record. Refused in a sentence (§ the
    // `refuseClaimedKey` rule), never by silently overwriting that record.
    if (!again.ok) expect(again.reason).toBe('conflict');
  });

  it('replacing a selection revalidates the old AND the new team and player pages (ISSUE-282)', async () => {
    const oldTeam = `${MARKER} Replace Old Team`;
    const newTeam = `${MARKER} Replace New Team`;
    const original = await createHonourTeamMember({
      teamName: oldTeam, playerId: linkedPlayerId, position: 'FB', adminUserId: actorId,
    });
    expect(original.ok, JSON.stringify(original)).toBe(true);
    if (!original.ok) return;

    const result = await replaceHonourTeamMember({
      rowId: original.rowId,
      expectedUpdatedAt: (await readHonourTeamMember(original.rowId))!.updatedAt,
      adminUserId: actorId,
      reason: 'selected in a different team, and it was another player',
      replacement: { teamName: newTeam, playerId: secondPlayerId, position: 'HB' },
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;

    expect((await readHonourTeamMember(original.rowId))!.status).toBe('void');
    expect((await readHonourTeamMember(result.rowId))!.status).toBe('active');

    // The union of both rows: neither team page nor player page is missing.
    for (const path of [
      honourTeamPath(honourTeamSlug(oldTeam)),
      honourTeamPath(honourTeamSlug(newTeam)),
      await playerPageOf(linkedPlayerId),
      await playerPageOf(secondPlayerId),
    ]) {
      expect(result.revalidatePaths, path).toContain(path);
    }
    expect(new Set(result.revalidatePaths).size).toBe(result.revalidatePaths.length);
  });
});

// -------------------------------------------------------------------------

describe('the administrative note is recorded on creation audit rows (ISSUE-283)', () => {
  const ADMIN_NOTE = 'checked against the club record, ISSUE-283';
  const only = async (table: string, rowId: number, fieldGroup: string) => {
    const entries = (await auditEntries(table, rowId)).filter((e) => e.fieldGroup === fieldGroup);
    expect(entries, `${table}#${rowId} ${fieldGroup}`).toHaveLength(1);
    return entries[0];
  };

  it('an award winner create records the admin note, and keeps the row note in new_values', async () => {
    const awardId = await makeAward('adminnote-create');
    const created = await createAwardWinner({
      awardId, season, playerId: linkedPlayerId, adminUserId: actorId,
      note: 'public citation', adminNote: ADMIN_NOTE,
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    if (!created.ok) return;
    const entry = await only('award_winners', created.rowId, 'award_winner_created');
    expect(entry.note).toBe(ADMIN_NOTE);
    expect(entry.newValues.note).toBe('public citation');
    expect((await readAwardWinner(created.rowId))!.note).toBe('public citation');
  });

  it('a create without an admin note leaves the audit note empty rather than copying the row note', async () => {
    const awardId = await makeAward('adminnote-none');
    const created = await createAwardWinner({
      awardId, season, playerId: linkedPlayerId, adminUserId: actorId, note: 'public citation',
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    if (!created.ok) return;
    const entry = await only('award_winners', created.rowId, 'award_winner_created');
    expect(entry.note).toBeNull();
    expect(entry.newValues.note).toBe('public citation');
  });

  it('a Hall of Fame create records the admin note, and keeps the biography in new_values', async () => {
    const created = await createHallOfFameInductee({
      name: `${MARKER} Noted Inductee`, inductedYear: 2003, category: 'Player',
      notes: 'public biography', adminNote: ADMIN_NOTE, adminUserId: actorId,
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    if (!created.ok) return;
    const entry = await only('hall_of_fame', created.rowId, 'hall_of_fame_created');
    expect(entry.note).toBe(ADMIN_NOTE);
    expect(entry.newValues.notes).toBe('public biography');
  });

  it('an honour-team create records the admin note, and keeps the row note in new_values', async () => {
    const created = await createHonourTeamMember({
      teamName: `${MARKER} Noted Team`, playerId: linkedPlayerId, position: 'FB',
      note: 'public selection note', adminNote: ADMIN_NOTE, adminUserId: actorId,
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    if (!created.ok) return;
    const entry = await only('honour_team_members', created.rowId, 'honour_team_created');
    expect(entry.note).toBe(ADMIN_NOTE);
    expect(entry.newValues.note).toBe('public selection note');
  });

  it('an award winner replacement records the admin note on BOTH audit halves', async () => {
    const awardId = await makeAward('adminnote-replace');
    const id = await seedSourceWinner(awardId, `${MARKER}:adminnote-replace`);
    const result = await replaceAwardWinner({
      rowId: id,
      expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId,
      reason: 'the wrong player was recorded',
      note: ADMIN_NOTE,
      replacement: { awardId, season, playerId: secondPlayerId, note: 'public citation' },
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const voided = await only('award_winners', id, 'award_winner_voided');
    const created = await only('award_winners', result.rowId, 'award_winner_created');
    expect(voided.note).toBe(ADMIN_NOTE);
    expect(created.note).toBe(ADMIN_NOTE);
    expect(created.newValues.note).toBe('public citation');
    expect(created.newValues.replacement_id).toBe(result.replacementId);
  });

  it('a Hall of Fame replacement records the admin note on BOTH audit halves', async () => {
    const name = `${MARKER} Noted Replacement`;
    const [seeded] = await admin<{ id: number }[]>`
      INSERT INTO hall_of_fame (name, link_status_value, category, inducted_year, source_id)
      VALUES (${name}, 'unmatched'::link_status, 'Player', 1999, ${wikipediaSourceId})
      RETURNING id`;
    const result = await replaceHallOfFameInductee({
      rowId: seeded.id,
      expectedUpdatedAt: (await readHallOfFameInductee(seeded.id))!.updatedAt,
      adminUserId: actorId,
      reason: 'inducted in a different year',
      note: ADMIN_NOTE,
      replacement: { name, inductedYear: 2002, category: 'Player', notes: 'public biography' },
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const voided = await only('hall_of_fame', seeded.id, 'hall_of_fame_voided');
    const created = await only('hall_of_fame', result.rowId, 'hall_of_fame_created');
    expect(voided.note).toBe(ADMIN_NOTE);
    expect(created.note).toBe(ADMIN_NOTE);
    expect(created.newValues.notes).toBe('public biography');
  });

  it('an honour-team replacement records the admin note on BOTH audit halves', async () => {
    const original = await createHonourTeamMember({
      teamName: `${MARKER} Noted Old Team`, playerId: linkedPlayerId, position: 'FB',
      adminUserId: actorId,
    });
    expect(original.ok, JSON.stringify(original)).toBe(true);
    if (!original.ok) return;
    const result = await replaceHonourTeamMember({
      rowId: original.rowId,
      expectedUpdatedAt: (await readHonourTeamMember(original.rowId))!.updatedAt,
      adminUserId: actorId,
      reason: 'selected in a different team',
      note: ADMIN_NOTE,
      replacement: {
        teamName: `${MARKER} Noted New Team`, playerId: secondPlayerId, position: 'HB',
        note: 'public selection note',
      },
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const voided = await only('honour_team_members', original.rowId, 'honour_team_voided');
    const created = await only('honour_team_members', result.rowId, 'honour_team_created');
    expect(voided.note).toBe(ADMIN_NOTE);
    expect(created.note).toBe(ADMIN_NOTE);
    expect(created.newValues.note).toBe('public selection note');
  });
});

describe.runIf(canReplay)('reload and rebuild survival — the real Python', () => {
  it('an ORDINARY reload leaves the lifecycle alone and reverts a correction', async () => {
    const reloadAwardId = await makeAward('reload');
    const recordId = `${MARKER}:reload`;
    const id = await seedSourceWinner(reloadAwardId, recordId, { votes: '12.00' });
    const key = awardWinnerEntityKey('wikipedia', recordId);

    const corrected = await correctAwardWinner({
      rowId: id,
      expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId,
      fields: { votes: '20' },
    });
    expect(corrected.ok, JSON.stringify(corrected)).toBe(true);
    const voided = await voidAwardWinner({
      rowId: id,
      expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId,
      reason: 'recorded twice',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);

    // The source supplies the row again, with its ORIGINAL votes.
    const reload = runAwardReload(reloadAwardId, [[
      reloadAwardId, season, linkedPlayerId, `${MARKER} Linked`, 'resolved',
      0, null, null, 12, null, false, false, null,
      wikipediaSourceId, recordId, null,
    ]]);
    expect(reload.stderr + reload.stdout).toContain('RELOAD OK');

    const afterReload = await winnerRow(id);
    // status and status_reason are NOT in the importer's column list, so an
    // ordinary reload cannot touch them — the free protection migration 101
    // relies on, and the reason a void needs no replay for this case.
    expect(afterReload!.status).toBe('void');
    expect(afterReload!.statusReason).toBe('recorded twice');
    // votes IS in that list, so the correction is gone until the replay runs.
    expect(afterReload!.votes).toBe('12.00');

    const replay = runReplay('award_winners');
    expect(replay.stdout + replay.stderr).toContain('REPLAY OK');
    const afterReplay = await winnerRow(id);
    expect(afterReplay!.votes).toBe('20.00');
    expect(afterReplay!.status).toBe('void');

    // And it is idempotent.
    expect((runReplay('award_winners').stdout)).toContain('REPLAY OK');
    expect((await winnerRow(id))!.votes).toBe('20.00');
    expect((await overridesFor('award_winners', key)).map((o) => o.fieldGroup).sort())
      .toEqual(['correction', 'lifecycle']);
  });

  it('a DESTRUCTIVE rebuild re-creates a manual row from its record override', async () => {
    const awardId = await makeAward('rebuild');
    const created = await createAwardWinner({
      awardId, season, playerId: linkedPlayerId, votes: '7', note: 'manual',
      adminUserId: actorId,
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    if (!created.ok) return;

    // What a TRUNCATE ... CASCADE on players does to this table.
    await admin`DELETE FROM award_winners WHERE id = ${created.rowId}`;
    expect(await winnerRow(created.rowId)).toBeNull();

    const replay = runReplay('award_winners');
    expect(replay.stdout + replay.stderr).toContain('REPLAY OK');

    const [recreated] = await admin<{
      id: number; votes: string; note: string; status: string; playerId: number;
    }[]>`
      SELECT id, votes::text AS votes, note, status, player_id AS "playerId"
        FROM award_winners
       WHERE source_record_id = ${created.entityKey.split(':').slice(1).join(':')}`;
    expect(recreated).toBeTruthy();
    expect(recreated.votes).toBe('7.00');
    expect(recreated.note).toBe('manual');
    expect(recreated.status).toBe('active');
    // The player is resolved through the DURABLE identity, not the display
    // name: the row comes back linked to the same person even with a new id.
    expect(recreated.playerId).toBe(linkedPlayerId);
  });

  it('D-9: a missing CORRECTION target fails the reload closed', async () => {
    const awardId = await makeAward('missing-correction');
    const recordId = `${MARKER}:missing-correction`;
    const id = await seedSourceWinner(awardId, recordId, { votes: '5.00' });
    const corrected = await correctAwardWinner({
      rowId: id,
      expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId,
      fields: { votes: '9' },
    });
    expect(corrected.ok, JSON.stringify(corrected)).toBe(true);

    await admin`DELETE FROM award_winners WHERE id = ${id}`;
    const replay = runReplay('award_winners');
    expect(replay.status).not.toBe(0);
    expect(replay.stderr).toContain('refusing to commit');
    expect(replay.stderr).toContain('correction target row does not exist');
    expect(replay.stderr).toContain(recordId);

    // Nothing was written, and the override is still there for the operator.
    const key = awardWinnerEntityKey('wikipedia', recordId);
    expect(await overridesFor('award_winners', key)).toHaveLength(1);
    await admin`DELETE FROM data_overrides WHERE entity_type = 'award_winners' AND entity_key = ${key}`;
  });

  it('D-9: a missing LIFECYCLE target warns and RETAINS the override', async () => {
    const awardId = await makeAward('missing-lifecycle');
    const recordId = `${MARKER}:missing-lifecycle`;
    const id = await seedSourceWinner(awardId, recordId);
    const voided = await voidAwardWinner({
      rowId: id,
      expectedUpdatedAt: (await winnerRow(id))!.updatedAt,
      adminUserId: actorId,
      reason: 'the source should never have carried this',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);

    // The source manifest stops carrying the row. That is NOT evidence that
    // voiding it was wrong, so the decision is kept.
    await admin`DELETE FROM award_winners WHERE id = ${id}`;
    const replay = runReplay('award_winners');
    expect(replay.status, replay.stderr).toBe(0);
    expect(replay.stdout).toContain('WARNING');
    expect(replay.stdout).toContain('RETAINED');
    expect(replay.stdout).toContain(recordId);

    const key = awardWinnerEntityKey('wikipedia', recordId);
    const kept = await overridesFor('award_winners', key);
    expect(kept).toHaveLength(1);
    expect(kept[0].values.status).toBe('void');
    await admin`DELETE FROM data_overrides WHERE entity_type = 'award_winners' AND entity_key = ${key}`;
  });

  it('re-creates a manual Hall of Fame row and a manual honour-team row', async () => {
    const name = `${MARKER} Rebuild Inductee`;
    const teamName = `${MARKER} Rebuild Team`;
    const hof = await createHallOfFameInductee({
      name, inductedYear: 2001, category: 'Coach', adminUserId: actorId,
    });
    expect(hof.ok, JSON.stringify(hof)).toBe(true);
    const member = await createHonourTeamMember({
      teamName, playerId: secondPlayerId, position: 'R', adminUserId: actorId,
    });
    expect(member.ok, JSON.stringify(member)).toBe(true);
    if (!hof.ok || !member.ok) return;

    await admin`DELETE FROM hall_of_fame WHERE id = ${hof.rowId}`;
    await admin`DELETE FROM honour_team_members WHERE id = ${member.rowId}`;

    const replay = runReplay('hall_of_fame', 'honour_team_members');
    expect(replay.stdout + replay.stderr).toContain('REPLAY OK');

    const [inductee] = await admin<{ category: string; status: string; year: number }[]>`
      SELECT category, status, inducted_year::int AS year FROM hall_of_fame WHERE name = ${name}`;
    expect(inductee).toBeTruthy();
    expect(inductee.category).toBe('Coach');
    expect(inductee.year).toBe(2001);
    expect(inductee.status).toBe('active');

    const [selection] = await admin<{ position: string; playerId: number; status: string }[]>`
      SELECT position, player_id AS "playerId", status FROM honour_team_members
       WHERE team_name = ${teamName} AND player_id = ${secondPlayerId}`;
    expect(selection).toBeTruthy();
    expect(selection.position).toBe('R');
    expect(selection.status).toBe('active');
  });

  it('a VOIDED out-of-scope row no longer refuses the awards import', async () => {
    // The `lifecycle_column` argument migration 101 forced onto
    // `reload_keyed()`'s out-of-scope key preflight, exercised directly.
    //
    // AFLDB-ISSUE-080 made the Hall of Fame reload refuse outright when an
    // incoming (name, inducted_year) is already held by a row it does not own.
    // Migration 101 then made that key ACTIVE-ROW-ONLY so a wrong row can be
    // replaced — at which point a VOIDED foreign row no longer holds the key,
    // and refusing the whole awards import over it would let an ordinary,
    // correct administrative decision brick the importer. An ACTIVE foreign row
    // must still refuse, exactly as ISSUE-080 decided, and both halves are
    // asserted here.
    //
    // `delete_missing=False` throughout: this reload's scope is the real
    // wikipedia Hall of Fame, and the incoming set is one fixture row.
    const name = `${MARKER} Collision`;
    const year = 1990;
    const [foreign] = await admin<{ id: number }[]>`
      INSERT INTO hall_of_fame (name, link_status_value, category, inducted_year, source_id)
      VALUES (${name}, 'unmatched'::link_status, 'Player', ${year}::smallint,
              (SELECT id FROM sources WHERE key = 'manual_admin_edit'))
      RETURNING id`;

    const reload = () => runPython([
      'import json',
      'from common import reload_keyed, ReloadOwnershipCollision',
      `rows = [(${JSON.stringify(name)}, None, "unmatched", "Player", ${year},`,
      '         False, None, None, None, None, None, None,',
      `         ${wikipediaSourceId}, None)]`,
      'try:',
      '    reload_keyed(',
      '        conn, "hall_of_fame", ["name", "inducted_year"],',
      '        ["name", "player_id", "link_status_value", "category", "inducted_year",',
      '         "is_legend", "legend_year", "club_name_raw", "state", "playing_career",',
      '         "removed_year", "notes", "source_id", "import_batch_id"],',
      '        iter(rows), None,',
      '        target_table="hall_of_fame", name_column="name",',
      `        scope_column="source_id", scope_values=[${wikipediaSourceId}],`,
      '        refuse_out_of_scope_key=True, lifecycle_column="status",',
      '        delete_missing=False,',
      '    )',
      '    conn.commit()',
      '    print("RELOAD OK")',
      'except ReloadOwnershipCollision as exc:',
      '    conn.rollback()',
      '    print("COLLISION: " + str(exc))',
      'finally:',
      '    conn.close()',
    ]);

    const active = reload();
    expect(active.stdout, active.stderr).toContain('COLLISION:');
    expect(active.stdout).toContain(name);

    await admin`
      UPDATE hall_of_fame SET status = 'void', status_reason = 'replaced'
       WHERE id = ${foreign.id}`;

    const voided = reload();
    expect(voided.stdout, voided.stderr).toContain('RELOAD OK');
    // The source now owns its own row for that identity, alongside the voided
    // one — which is the state a replacement leaves behind.
    const rows = await admin<{ id: number; status: string; sourceId: number }[]>`
      SELECT id, status, source_id AS "sourceId" FROM hall_of_fame
       WHERE name = ${name} ORDER BY id`;
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.status).sort()).toEqual(['active', 'void']);
  });
});

describe('D-12 — the legacy ingest writer refuses to overwrite a decision', () => {
  it('refuses a promotion over a row carrying an active lifecycle override', async () => {
    // The all_australian ingest dataset upserts award_winners by
    // (award_id, source_record_id) and re-asserts every column from the file.
    // It knows nothing about the lifecycle, so the only safe answer is a
    // refusal that names the conflict — not a second, divergent replay.
    const awardId = await makeAward('ingest');
    const [sportsDataLab] = await admin<{ id: number }[]>`
      SELECT id FROM sources WHERE key = 'sports_data_lab'`;
    const player = `${MARKER} Ingest Winner`;
    const recordId = `${season}:${player}:`;

    const [seeded] = await admin<{ id: number }[]>`
      INSERT INTO award_winners
        (award_id, season, player_name_raw, link_status_value, source_id, source_record_id)
      VALUES (${awardId}, ${season}::smallint, ${player}, 'unmatched'::link_status,
              ${sportsDataLab.id}, ${recordId})
      RETURNING id`;

    const voided = await voidAwardWinner({
      rowId: seeded.id,
      expectedUpdatedAt: (await winnerRow(seeded.id))!.updatedAt,
      adminUserId: actorId,
      reason: 'this selection was never made',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);

    const { DATASETS } = await import('@/lib/ingest/datasets');
    await expect(DATASETS.all_australian.promoteRow(
      { player, year: String(season), club: null, position: null, captain: null },
      { season, club_id: null, player_id: null, link_status: 'unmatched' },
      {
        sql: admin as never,
        awardId,
        sourceId: sportsDataLab.id,
        batchId: null as never,
      },
    )).rejects.toThrow(/carries an active lifecycle decision/);

    // Still void, and the override is untouched.
    expect((await winnerRow(seeded.id))!.status).toBe('void');
    const key = awardWinnerEntityKey('sports_data_lab', recordId);
    expect((await overridesFor('award_winners', key))[0].values.status).toBe('void');
  });
});

// -------------------------------------------------------------------------

/**
 * STAGE 4: the public read model (§4.8, gates 6 and 7).
 *
 * Two claims, and they are not the same claim.
 *
 *   1. INVARIANCE. With nothing voided, every public reader returns exactly
 *      what it returned before migration 101. Proved by counting: a filtered
 *      reader and an unfiltered count of the same rows must agree, which they
 *      can only do while every existing row is active — which is the point.
 *   2. DISAPPEARANCE. A voided record leaves every surface that treats it as a
 *      football fact, and comes back when it is reinstated.
 *
 * The consumers are exercised through their own entry points — the public
 * `awards.ts` readers, `axisPlayerIds`, `runQueryBuilder`, `sitemap` — never
 * through a restatement of their SQL here, which would prove only that two
 * pieces of test code agree. That EVERY consumer is covered, rather than the
 * ones this file happened to remember, is the separate counting contract in
 * `tests/honours-lifecycle-public-contract.test.ts`; R-3 needs both.
 */
describe('Stage 4 — the public read model', () => {
  it('changes nothing at all while nothing is voided (gate 6)', async () => {
    // REAL rows, which this suite never writes to or voids — it owns its own
    // awards, its own Hall of Fame names and its own team names, all carrying
    // the marker. Every real row is active, because migration 101 defaulted it
    // so and nothing has changed it, so each filtered reader must agree exactly
    // with an unfiltered count of the same rows. A missed default, or a filter
    // that excluded more than voided rows, shows up here as a shortfall.
    //
    // Deliberately NOT 'the whole table has nothing voided': the tests above
    // this one void fixture rows on purpose, and an assertion that forbade that
    // would be asserting the suite had not run.
    const [aw] = await admin<{ id: number; n: number }[]>`
      SELECT w.award_id AS id, count(*)::int AS n
        FROM award_winners w
        JOIN awards a ON a.id = w.award_id
       WHERE a.slug NOT LIKE ${`${AWARD_PREFIX}%`}
       GROUP BY w.award_id
       ORDER BY count(*) DESC
       LIMIT 1`;
    const [voidedReal] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM award_winners
       WHERE award_id = ${aw.id} AND status <> 'active'`;
    expect(voidedReal.n, 'a real award must reach this gate with nothing voided').toBe(0);
    expect(await getAwardWinners(aw.id)).toHaveLength(aw.n);

    const [hof] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM hall_of_fame WHERE name NOT LIKE ${`${MARKER}%`}`;
    const publicHof = (await listHallOfFame()).filter((r) => !r.name.startsWith(MARKER));
    expect(publicHof).toHaveLength(hof.n);

    const [teams] = await admin<{ n: number }[]>`
      SELECT count(DISTINCT team_name)::int AS n FROM honour_team_members
       WHERE team_name NOT LIKE ${`${MARKER}%`}`;
    const publicTeams = (await listHonourTeams()).filter((t) => !t.teamName.startsWith(MARKER));
    expect(publicTeams).toHaveLength(teams.n);
  });

  it('takes a voided award winner out of every public surface, and puts it back (gate 7)', async () => {
    const awardId = await makeAward('public-winner');
    const [award] = await admin<{ slug: string }[]>`
      SELECT slug FROM awards WHERE id = ${awardId}`;
    const seeded = await seedSourceWinner(awardId, `${MARKER}-public-winner-1`);

    // The Grid Solver answers over `players JOIN player_career_stats`, so a
    // fixture player with no career row is invisible to it whatever the clue
    // says. Giving this one a minimal career row is what makes the assertion
    // below about the LIFECYCLE FILTER rather than about the join.
    await admin`
      INSERT INTO player_career_stats (player_id, games, clubs_played, seasons_played)
      VALUES (${linkedPlayerId}, 1, 1, 1)
      ON CONFLICT (player_id) DO NOTHING`;

    const winnerAxis: GridAxisState = {
      builder: 'award_winner',
      params: { award: String(awardId) },
    };
    const builderState: QueryBuilderState = {
      table: 'player_career_stats',
      page: 1,
      cards: [{
        join: 'AND',
        card: {
          match: 'AND',
          domain: 'player.awards',
          quantifier: 'any',
          conditions: [{ column: 'award_slug', op: 'equals', value: award.slug }],
        },
      }],
    };

    // --- active: visible everywhere ---------------------------------------
    expect((await getAwardWinners(awardId)).map((r) => r.id)).toContain(seeded);
    expect((await getAwardSeason(awardId, season)).map((r) => r.id)).toContain(seeded);
    expect(await getAwardSeasons(awardId)).toContain(season);
    expect((await getAward(award.slug))!.winnerCount).toBe(1);
    expect((await getPlayerHonours(linkedPlayerId)).awards.map((a) => a.slug)).toContain(award.slug);
    expect([...await axisPlayerIds(winnerAxis)]).toContain(linkedPlayerId);
    expect((await runQueryBuilder(builderState)).total).toBe(1);

    // --- voided: gone from every one of them ------------------------------
    const voided = await voidAwardWinner({
      rowId: seeded,
      expectedUpdatedAt: (await winnerRow(seeded))!.updatedAt,
      adminUserId: actorId,
      reason: 'recorded against the wrong season',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);

    expect(await getAwardWinners(awardId)).toHaveLength(0);
    expect(await getAwardSeason(awardId, season)).toHaveLength(0);
    expect(await getAwardSeasons(awardId)).toHaveLength(0);
    expect((await getAward(award.slug))!.winnerCount).toBe(0);
    expect((await getPlayerHonours(linkedPlayerId)).awards.map((a) => a.slug))
      .not.toContain(award.slug);
    expect([...await axisPlayerIds(winnerAxis)]).not.toContain(linkedPlayerId);
    expect((await runQueryBuilder(builderState)).total).toBe(0);

    // --- reinstated: back, unchanged --------------------------------------
    const back = await reinstateAwardWinner({
      rowId: seeded,
      expectedUpdatedAt: (await winnerRow(seeded))!.updatedAt,
      adminUserId: actorId,
    });
    expect(back.ok, JSON.stringify(back)).toBe(true);
    expect((await getAwardWinners(awardId)).map((r) => r.id)).toContain(seeded);
    expect([...await axisPlayerIds(winnerAxis)]).toContain(linkedPlayerId);
  });

  it('takes a voided Hall of Fame entry out of every public surface', async () => {
    // Its own player. `getPlayerHonours` returns ONE Hall of Fame row per
    // player (LIMIT 1 — a person is inducted once), so sharing the suite's
    // linked player with the Stage 1-3 Hall of Fame tests would leave one of
    // THEIR active rows answering for this one after the void.
    const inducteePlayerId = await createPlayer(`${MARKER} Inductee`);
    const name = `${MARKER} Public Inductee`;
    const created = await createHallOfFameInductee({
      name, playerId: inducteePlayerId, category: 'Player', inductedYear: 2001,
      adminUserId: actorId,
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    const rowId = (created as { rowId: number }).rowId;

    const visible = async () => (await listHallOfFame()).some((r) => r.id === rowId);
    expect(await visible()).toBe(true);
    expect((await getHallOfFameInductees(2001)).some((r) => r.id === rowId)).toBe(true);
    expect((await getPlayerHonours(inducteePlayerId)).hallOfFame).not.toBeNull();

    const voided = await voidHallOfFameInductee({
      rowId,
      expectedUpdatedAt: (await readHallOfFameInductee(rowId))!.updatedAt,
      adminUserId: actorId,
      reason: 'this induction was entered twice',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);

    expect(await visible()).toBe(false);
    expect((await getHallOfFameInductees(2001)).some((r) => r.id === rowId)).toBe(false);
    expect((await getPlayerHonours(inducteePlayerId)).hallOfFame).toBeNull();

    const back = await reinstateHallOfFameInductee({
      rowId,
      expectedUpdatedAt: (await readHallOfFameInductee(rowId))!.updatedAt,
      adminUserId: actorId,
    });
    expect(back.ok, JSON.stringify(back)).toBe(true);
    expect(await visible()).toBe(true);
  });

  it('keeps a REMOVED Hall of Fame inductee public: removal is history, not lifecycle (§6.6)', async () => {
    // The distinction this whole issue turns on. A person inducted and later
    // formally removed from the Hall of Fame WAS inducted; the site must go on
    // saying so, with the removal shown. Only status='void' hides a record, and
    // that says something else entirely: the RECORD should never have existed.
    const name = `${MARKER} Removed Inductee`;
    const created = await createHallOfFameInductee({
      name, category: 'Player', inductedYear: 2002, removedYear: 2012, adminUserId: actorId,
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    const rowId = (created as { rowId: number }).rowId;

    const row = (await listHallOfFame()).find((r) => r.id === rowId);
    expect(row, 'a removed inductee must still be public').toBeDefined();
    expect(row!.removedYear).toBe(2012);
    expect((await getHallOfFameInductees(2002)).some((r) => r.id === rowId)).toBe(true);
    // And the row is ACTIVE: a removal never touches status.
    expect((await readHallOfFameInductee(rowId))!.status).toBe('active');
  });

  it('takes a voided honour-team selection out of every public surface', async () => {
    const teamName = `${MARKER} Public Team`;
    const created = await createHonourTeamMember({
      teamName, playerId: linkedPlayerId, position: 'Full Forward', sortOrder: 1,
      adminUserId: actorId,
    });
    expect(created.ok, JSON.stringify(created)).toBe(true);
    const rowId = (created as { rowId: number }).rowId;

    expect((await listHonourTeams()).map((t) => t.teamName)).toContain(teamName);
    expect((await getHonourTeam(teamName)).map((m) => m.id)).toContain(rowId);
    expect((await getPlayerHonours(linkedPlayerId)).honourTeams.map((t) => t.teamName))
      .toContain(teamName);

    const voided = await voidHonourTeamMember({
      rowId,
      expectedUpdatedAt: (await readHonourTeamMember(rowId))!.updatedAt,
      adminUserId: actorId,
      reason: 'this person was never selected in that team',
    });
    expect(voided.ok, JSON.stringify(voided)).toBe(true);

    // The whole team disappears here because this was its only member, which
    // is right: a team of nobody is not a team.
    expect((await listHonourTeams()).map((t) => t.teamName)).not.toContain(teamName);
    expect(await getHonourTeam(teamName)).toHaveLength(0);
    expect((await getPlayerHonours(linkedPlayerId)).honourTeams.map((t) => t.teamName))
      .not.toContain(teamName);

    const back = await reinstateHonourTeamMember({
      rowId,
      expectedUpdatedAt: (await readHonourTeamMember(rowId))!.updatedAt,
      adminUserId: actorId,
    });
    expect(back.ok, JSON.stringify(back)).toBe(true);
    expect((await getHonourTeam(teamName)).map((m) => m.id)).toContain(rowId);
  });

  it('stops advertising a season and a team the sitemap can no longer fill (§4.5)', async () => {
    // `/awards/[slug]/[season]` and `/honour-teams/[slug]` now render nothing
    // at all when every underlying row is void, so emitting the URL would point
    // a crawler at an empty page.
    const previousIndexing = process.env.AFLDB_INDEXING;
    const previousGate = process.env.AFLDB_BETA_GATE;
    process.env.AFLDB_INDEXING = 'on';
    delete process.env.AFLDB_BETA_GATE;
    try {
      const awardId = await makeAward('sitemap');
      const [award] = await admin<{ slug: string }[]>`
        SELECT slug FROM awards WHERE id = ${awardId}`;
      const winner = await seedSourceWinner(awardId, `${MARKER}-sitemap-1`);
      const teamName = `${MARKER} Sitemap Team`;
      const member = await createHonourTeamMember({
        teamName, playerId: secondPlayerId, sortOrder: 1, adminUserId: actorId,
      });
      expect(member.ok, JSON.stringify(member)).toBe(true);
      const memberId = (member as { rowId: number }).rowId;

      const urls = async (): Promise<string[]> =>
        (await sitemap({ id: 1 })).map((entry) => entry.url);
      const seasonUrl = `/awards/${award.slug}/${season}`;

      const before = await urls();
      expect(before.some((u) => u.endsWith(seasonUrl))).toBe(true);
      const teamsBefore = before.filter((u) => u.includes('/honour-teams/')).length;
      expect(teamsBefore).toBeGreaterThan(0);

      await voidAwardWinner({
        rowId: winner,
        expectedUpdatedAt: (await winnerRow(winner))!.updatedAt,
        adminUserId: actorId,
        reason: 'wrong recipient',
      });
      await voidHonourTeamMember({
        rowId: memberId,
        expectedUpdatedAt: (await readHonourTeamMember(memberId))!.updatedAt,
        adminUserId: actorId,
        reason: 'never selected',
      });

      const after = await urls();
      expect(after.some((u) => u.endsWith(seasonUrl))).toBe(false);
      expect(after.filter((u) => u.includes('/honour-teams/'))).toHaveLength(teamsBefore - 1);
    } finally {
      if (previousIndexing === undefined) delete process.env.AFLDB_INDEXING;
      else process.env.AFLDB_INDEXING = previousIndexing;
      if (previousGate !== undefined) process.env.AFLDB_BETA_GATE = previousGate;
    }
  });

  // AFLDB-ISSUE-360 FE-7. /awards/brownlow-medal and /awards/brownlow-medal/<season>
  // permanently redirect to /brownlow[/<season>] (src/app/awards/[slug]), so a
  // sitemap that lists them names URLs that 308. Oracle-independent: the Brownlow
  // award must exist with active season winners on both a snapshot copy and a
  // rebuilt database, so the exclusion is exercised rather than vacuous.
  it('lists no /awards/brownlow-medal URL, only the canonical /brownlow ones', async () => {
    const [{ n }] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n
        FROM award_winners w JOIN awards a ON a.id = w.award_id
       WHERE a.slug = 'brownlow-medal' AND w.status = 'active' AND w.season IS NOT NULL`;
    expect(n, 'the exclusion is vacuous unless brownlow-medal has season winners').toBeGreaterThan(0);

    const previousIndexing = process.env.AFLDB_INDEXING;
    const previousGate = process.env.AFLDB_BETA_GATE;
    process.env.AFLDB_INDEXING = 'on';
    delete process.env.AFLDB_BETA_GATE;
    try {
      const urls = (await sitemap({ id: 1 })).map((entry) => entry.url);
      expect(urls.filter((u) => /\/awards\/brownlow-medal(\/|$)/.test(u))).toEqual([]);
      expect(urls.some((u) => /\/brownlow\/\d{4}$/.test(u))).toBe(true);
      // Nothing else in the award list was dropped.
      expect(urls.some((u) => /\/awards\/all-australian$/.test(u))).toBe(true);
    } finally {
      if (previousIndexing === undefined) delete process.env.AFLDB_INDEXING;
      else process.env.AFLDB_INDEXING = previousIndexing;
      if (previousGate !== undefined) process.env.AFLDB_BETA_GATE = previousGate;
    }
  });
});
