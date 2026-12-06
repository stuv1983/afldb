/**
 * Runs against real data. The "every builder compiles" loop is the
 * single most likely maintenance bug in a catalogue-of-functions design
 * like this one: a new entry in GRID_BUILDERS with no matching case in
 * grid-solver.ts's compileAxis would otherwise only be discovered by a
 * super admin clicking into it on the live site. The rest cross-check the
 * compiler against either a hand-written equivalent query or a real,
 * dynamically-discovered pair of players -- never a hardcoded name.
 */
import { verifyIsolatedIntegrationDatabase } from './guard';

import { performance } from 'node:perf_hooks';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import { axisPlayerIds, compileAxis, solveCellRows, solveCellSummary } from '@/db/queries/grid-solver';
import { getPlayerOverlapSummary } from '@/db/queries/player-compare';
import {
  GRID_BUILDER_KEYS,
  GRID_BUILDERS,
  GRID_LIMITS,
  isAxisComplete,
  type GridAxisState,
} from '@/search/grid-solver-spec';
import { seedWildcardFinalSeason, type WildcardFixture } from './wildcard-final-fixture';

afterAll(async () => {
  await sql.end();
});

/**
 * Syntactically valid params for any builder -- real ids are not needed: every
 * param lands as a bound literal inside a WHERE clause, never an identifier, so
 * a nonexistent id is safe SQL that just matches nothing. The two closed
 * vocabularies the compiler validates before binding (a statistic, a draft
 * kind -- AFLDB-ISSUE-221) get a member of the vocabulary.
 */
function fillerAxis(builderKey: string): GridAxisState {
  const def = GRID_BUILDERS[builderKey];
  const params: Record<string, string> = {};
  for (const p of def.params) {
    params[p.key] = p.kind === 'stat' ? 'disposals' : p.kind === 'draftType' ? 'national' : '1';
  }
  return { builder: builderKey, params };
}

describe('every grid builder compiles and solves', () => {
  const partner = fillerAxis('career_games_min');

  it.each(GRID_BUILDER_KEYS)('solves a cell using "%s" without throwing', async (builderKey) => {
    const axis = fillerAxis(builderKey);
    expect(isAxisComplete(axis), builderKey).toBe(true);
    const summary = await solveCellSummary(axis, partner, 'games_asc');
    expect(summary.eligible, builderKey).toBeGreaterThanOrEqual(0);
  });
});

describe('All-Australian final team versus 40-man squad (ISSUE-118 reopened)', () => {
  const team = (params: Record<string, string> = {}): GridAxisState => ({ builder: 'all_australian_team', params });
  const anyPlayer: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };

  it('the final team is the all-australian award alone, never the squad rows', async () => {
    const [truth] = await sql<{ team: number; squadOnly: number; squadMembers: number; squadFirst: number | null }[]>`
      WITH linked AS (
        SELECT w.player_id, w.season, a.slug FROM award_winners w JOIN awards a ON a.id = w.award_id
         WHERE a.slug IN ('all-australian', 'all-australian-squad')
           AND w.player_id IS NOT NULL AND w.link_status_value IN ('unique', 'resolved')
      ), first_squad AS (SELECT min(season) AS season FROM linked WHERE slug = 'all-australian-squad')
      SELECT (SELECT count(DISTINCT player_id) FROM linked WHERE slug = 'all-australian')::int AS team,
             (SELECT count(DISTINCT player_id) FROM linked WHERE slug = 'all-australian-squad'
               AND player_id NOT IN (SELECT player_id FROM linked WHERE slug = 'all-australian'))::int AS "squadOnly",
             (SELECT count(DISTINCT player_id) FROM linked
               WHERE slug = 'all-australian-squad'
                  OR (slug = 'all-australian' AND season >= (SELECT season FROM first_squad)))::int AS "squadMembers",
             (SELECT season FROM first_squad)::int AS "squadFirst"
    `;
    expect(truth.team).toBeGreaterThan(0);
    expect(truth.squadOnly).toBeGreaterThan(0);
    expect(truth.squadFirst).toBe(2007);
    const teamSummary = await solveCellSummary(team(), anyPlayer, 'games_asc');
    expect(teamSummary.eligible).toBe(truth.team);
    const squad = await solveCellSummary({ builder: 'all_australian_squad_member', params: {} }, anyPlayer, 'games_asc');
    expect(squad.eligible).toBe(truth.squadMembers);
    // The two sets differ in both directions: pre-2007 final teams are not squad members, squad-only players are not final-team members.
    expect(squad.eligible).not.toBe(teamSummary.eligible);
  });

  it('repeat selections count distinct seasons, so a two-row 1984 selection is one honour', async () => {
    const doubles = await sql<{ playerId: number; rows: number; seasons: number }[]>`
      SELECT w.player_id AS "playerId", count(*)::int AS rows, count(DISTINCT w.season)::int AS seasons
        FROM award_winners w JOIN awards a ON a.id = w.award_id
       WHERE a.slug = 'all-australian' AND w.player_id IS NOT NULL AND w.link_status_value IN ('unique', 'resolved')
       GROUP BY w.player_id HAVING count(*) > count(DISTINCT w.season)
    `;
    // The 1984 team lists nine players under both club and state.
    expect(doubles.length).toBeGreaterThan(0);
    const [truth] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM (
        SELECT w.player_id FROM award_winners w JOIN awards a ON a.id = w.award_id
         WHERE a.slug = 'all-australian' AND w.player_id IS NOT NULL AND w.link_status_value IN ('unique', 'resolved')
         GROUP BY w.player_id HAVING count(DISTINCT w.season) >= 2) t
    `;
    const twice: GridAxisState = { builder: 'all_australian_team_min_times', params: { times: '2' } };
    expect((await solveCellSummary(twice, anyPlayer, 'games_asc')).eligible).toBe(truth.n);
    // A player whose only repeat is the same season twice must not qualify.
    const singleSeason = doubles.filter((r) => r.seasons === 1);
    if (singleSeason.length > 0) {
      const page = await solveCellRows(twice, anyPlayer, 'games_asc', { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 });
      const ids = new Set(page.rows.map((r) => r.id));
      for (const r of singleSeason) expect(ids.has(r.playerId), String(r.playerId)).toBe(false);
    }
  });
});

describe('height builders (ISSUE-118 reopened)', () => {
  const anyPlayer: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };

  it('an unknown height never qualifies on either side of the bound', async () => {
    const [truth] = await sql<{ known: number; tall: number; short: number }[]>`
      SELECT count(height_cm)::int AS known,
             count(*) FILTER (WHERE height_cm >= 195)::int AS tall,
             count(*) FILTER (WHERE height_cm <= 180)::int AS short
        FROM players
    `;
    const tall = await solveCellSummary({ builder: 'height_min', params: { cm: '195' } }, anyPlayer, 'games_asc');
    const short = await solveCellSummary({ builder: 'height_max', params: { cm: '180' } }, anyPlayer, 'games_asc');
    expect(tall.eligible).toBe(truth.tall);
    expect(short.eligible).toBe(truth.short);
    // Every player with a recorded height is on exactly one side of a 180/181 split; nobody without one is on either.
    const under181 = await solveCellSummary({ builder: 'height_max', params: { cm: '180' } }, anyPlayer, 'games_asc');
    const over180 = await solveCellSummary({ builder: 'height_min', params: { cm: '181' } }, anyPlayer, 'games_asc');
    expect(under181.eligible + over180.eligible).toBe(truth.known);
  });
});

describe('age on debut (ISSUE-118 Stage D1)', () => {
  const anyPlayer: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };

  it('counts completed years on debut day and never qualifies an unknown date', async () => {
    const [truth] = await sql<{ known: number; atLeast22: number; under22: number; onBirthday: number }[]>`
      SELECT count(*) FILTER (WHERE p.dob IS NOT NULL AND c.debut_date IS NOT NULL)::int AS known,
             count(*) FILTER (WHERE c.debut_date >= p.dob + interval '22 years')::int AS "atLeast22",
             count(*) FILTER (WHERE c.debut_date <  p.dob + interval '22 years')::int AS "under22",
             count(*) FILTER (WHERE c.debut_date = p.dob + interval '22 years')::int AS "onBirthday"
        FROM players p JOIN player_career_stats c ON c.player_id = p.id
    `;
    expect(truth.known).toBeGreaterThan(0);
    const older = await solveCellSummary({ builder: 'age_on_debut_min', params: { years: '22' } }, anyPlayer, 'games_asc');
    expect(older.eligible).toBe(truth.atLeast22);
    // Every player with both dates known is on exactly one side of the 22nd birthday; nobody without them is on either.
    expect(truth.atLeast22 + truth.under22).toBe(truth.known);
    // The bound is inclusive: a debut ON the 22nd birthday counts as 22, and is the exact difference from "23 or older" minus the 22-year-olds.
    const from23 = await solveCellSummary({ builder: 'age_on_debut_min', params: { years: '23' } }, anyPlayer, 'games_asc');
    const [between] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM players p JOIN player_career_stats c ON c.player_id = p.id
       WHERE c.debut_date >= p.dob + interval '22 years' AND c.debut_date < p.dob + interval '23 years'`;
    expect(older.eligible - from23.eligible).toBe(between.n);
    // A debut on the birthday itself is inside "22 or older" (inclusive) and outside "23 or older".
    expect(between.n).toBeGreaterThanOrEqual(truth.onBirthday);
  });
});

describe('grid solver correctness', () => {
  it('solves the mapped ISSUE-076 won-final grid within the four-second safety margin', async () => {
    const [identity] = await sql<{
      playerId: number; playerName: string;
      fitzroyId: number; fitzroySlug: string;
      gwsId: number; gwsSlug: string;
      venueId: number; venueLegacyName: string; venueName: string;
    }[]>`
      WITH cerra AS (
        SELECT ei.player_id
          FROM external_identities ei
          JOIN sources s ON s.id = ei.source_id
         WHERE s.key = 'afltables'
           AND ei.external_id = 'players/A/Adam_Cerra.html'
           AND ei.status IN ('unique', 'resolved')
      ), fitzroy AS (
        SELECT id, slug FROM club_organizations WHERE slug = 'fitzroy'
      ), gws AS (
        SELECT id, slug FROM club_organizations WHERE slug = 'greater-western-sydney'
      ), mcg AS (
        SELECT id, legacy_name, canonical_name FROM venues WHERE legacy_name = 'M.C.G.'
      )
      SELECT cerra.player_id AS "playerId", p.display_name AS "playerName",
             fitzroy.id AS "fitzroyId", fitzroy.slug AS "fitzroySlug",
             gws.id AS "gwsId", gws.slug AS "gwsSlug",
             mcg.id AS "venueId", mcg.legacy_name AS "venueLegacyName",
             mcg.canonical_name AS "venueName"
        FROM cerra
        JOIN players p ON p.id = cerra.player_id
        CROSS JOIN fitzroy
        CROSS JOIN gws
        CROSS JOIN mcg
    `;
    expect(identity).toMatchObject({
      playerName: 'Adam Cerra',
      fitzroySlug: 'fitzroy',
      gwsSlug: 'greater-western-sydney',
      venueLegacyName: 'M.C.G.',
      venueName: 'Melbourne Cricket Ground',
    });
    expect(identity.playerId).toBeGreaterThan(0);
    expect(identity.fitzroyId).toBeGreaterThan(0);
    expect(identity.gwsId).toBeGreaterThan(0);
    expect(identity.venueId).toBeGreaterThan(0);

    const rows = [
      { builder: 'games_at_multiple_clubs_min', params: { games: '50', clubs: '2' } },
      { builder: 'teammate_of', params: { player: String(identity.playerId) } },
      { builder: 'single_game_stat_min', params: { stat: 'kicks', x: '20' } },
    ] as const satisfies readonly GridAxisState[];
    const commonCols = [
      { builder: 'played_for_club', params: { club: String(identity.fitzroyId) } },
      { builder: 'played_for_club', params: { club: String(identity.gwsId) } },
    ] as const satisfies readonly GridAxisState[];
    const wonCols = [
      ...commonCols,
      { builder: 'won_final_at_venue', params: { venue: String(identity.venueId) } },
    ] as const satisfies readonly GridAxisState[];
    const started = performance.now();
    const wonCells = await Promise.all(rows.map((row) => Promise.all(
      wonCols.map((col) => solveCellSummary(row, col, 'games_asc')),
    )));
    const elapsedMs = performance.now() - started;

    expect(elapsedMs).toBeLessThan(4_000);

    const independentOracle = await sql<{
      rowIndex: number;
      eligible: number;
      topId: number | null;
      topName: string | null;
    }[]>`
      WITH qualifying_organization_stints AS (
        SELECT pc.player_id, c.organization_id
          FROM player_clubs pc
          JOIN clubs c ON c.id = pc.club_id
         GROUP BY pc.player_id, c.organization_id
        HAVING sum(pc.games) >= 50
      ), multi_club_players AS (
        SELECT player_id
          FROM qualifying_organization_stints
         GROUP BY player_id
        HAVING count(*) >= 2
      ), cerra_seasons AS (
        SELECT club_id, season
          FROM player_club_season_stats
         WHERE player_id = ${identity.playerId}
      ), cerra_teammates AS (
        SELECT DISTINCT pcs.player_id
          FROM player_club_season_stats pcs
          JOIN cerra_seasons cs
            ON cs.club_id = pcs.club_id
           AND cs.season = pcs.season
         WHERE pcs.player_id <> ${identity.playerId}
      ), twenty_kick_players AS (
        SELECT DISTINCT player_id
          FROM player_match_stats
         WHERE kicks >= 20
      ), mcg_final_winners AS (
        SELECT DISTINCT pms.player_id
          FROM player_match_stats pms
          JOIN matches m ON m.id = pms.match_id
         WHERE m.venue_id = ${identity.venueId}
           -- The finals series, the solver's own contract (AFLDB-ISSUE-129
           -- §8.4): the real 2026 Wildcard Final at this venue made an
           -- is_final oracle count one winner the solver rightly excludes
           -- (283 against 282, the pre-existing failure AFLDB-ISSUE-221 traced).
           AND m.is_finals_series
           AND m.winner_club_id = pms.club_id
      ), row_memberships AS (
        SELECT 0 AS row_index, player_id FROM multi_club_players
        UNION ALL
        SELECT 1 AS row_index, player_id FROM cerra_teammates
        UNION ALL
        SELECT 2 AS row_index, player_id FROM twenty_kick_players
      ), eligible_players AS (
        SELECT rm.row_index, rm.player_id
          FROM row_memberships rm
          JOIN mcg_final_winners winners ON winners.player_id = rm.player_id
      ), row_keys(row_index) AS (
        VALUES (0), (1), (2)
      ), eligible_counts AS (
        SELECT row_index, count(*)::int AS eligible
          FROM eligible_players
         GROUP BY row_index
      )
      SELECT keys.row_index AS "rowIndex",
             coalesce(counts.eligible, 0) AS eligible,
             top_player.id AS "topId",
             top_player.display_name AS "topName"
        FROM row_keys keys
        LEFT JOIN eligible_counts counts USING (row_index)
        LEFT JOIN LATERAL (
          SELECT p.id, p.display_name
            FROM eligible_players eligible
            JOIN player_career_stats career ON career.player_id = eligible.player_id
            JOIN players p ON p.id = eligible.player_id
           WHERE eligible.row_index = keys.row_index
           ORDER BY career.games ASC, p.sort_name
           LIMIT 1
        ) top_player ON true
       ORDER BY keys.row_index
    `;

    expect(independentOracle).toHaveLength(rows.length);
    for (const expected of independentOracle) {
      const actual = wonCells[expected.rowIndex][2];
      expect(actual.eligible).toBe(expected.eligible);
      expect(actual.top?.id ?? null).toBe(expected.topId);
      expect(actual.top?.displayName ?? null).toBe(expected.topName);
      if (expected.eligible === 0) {
        expect(expected.topId).toBeNull();
        expect(expected.topName).toBeNull();
      } else {
        expect(expected.topId).not.toBeNull();
        expect(expected.topName).not.toBeNull();
      }
    }
  });

  it('22Under22 selection matches linked rows from the fixed award series', async () => {
    const summary = await solveCellSummary(
      { builder: 'under_22_selection', params: {} },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    );
    const [expected] = await sql<{ count: string }[]>`
      SELECT count(DISTINCT w.player_id)
        FROM award_winners w
        JOIN awards a ON a.id = w.award_id
       WHERE a.slug = '22-under-22'
         AND w.player_id IS NOT NULL
         AND w.link_status_value IN ('unique', 'resolved')
    `;
    expect(summary.eligible).toBe(Number(expected.count));
  });

  it('career_games_min(200) AND career_games_min(0) matches a hand-written equivalent count', async () => {
    const summary = await solveCellSummary(
      { builder: 'career_games_min', params: { games: '200' } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    );
    const [expected] = await sql<{ count: string }[]>`
      SELECT count(*) FROM player_career_stats WHERE games >= 200
    `;
    expect(summary.eligible).toBe(Number(expected.count));
  });

  it('no premiership player is also flagged as never having played a final', async () => {
    // A logical invariant of the data, not an arbitrary check: winning a
    // premiership means winning a Grand Final, which is itself a final.
    const summary = await solveCellSummary(
      { builder: 'premiership_player', params: {} },
      { builder: 'never_played_finals', params: {} },
      'games_asc',
    );
    expect(summary.eligible).toBe(0);
  });

  it('teammate_of includes a player independently known to share a club in a season', async () => {
    // Anchored on one long-career player first so the discovery query is
    // an index seek rather than an unbounded self-join -- see the
    // identical reasoning in tests/integration/player-compare.test.ts.
    const [anchor] = await sql<{ playerId: number }[]>`
      SELECT player_id AS "playerId" FROM player_career_stats ORDER BY games DESC LIMIT 1
    `;
    const [pairRow] = await sql<{ other: number }[]>`
      SELECT pcs2.player_id AS other
        FROM player_club_season_stats pcs1
        JOIN player_club_season_stats pcs2
          ON pcs2.season = pcs1.season AND pcs2.club_id = pcs1.club_id AND pcs2.player_id <> pcs1.player_id
       WHERE pcs1.player_id = ${anchor.playerId}
       GROUP BY pcs2.player_id
       ORDER BY count(*) DESC
       LIMIT 1
    `;
    expect(pairRow, `no teammate of player ${anchor.playerId} was found`).toBeDefined();

    const { rows } = await solveCellRows(
      { builder: 'teammate_of', params: { player: String(pairRow.other) } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
      { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 },
    );
    expect(rows.some((r) => r.id === anchor.playerId)).toBe(true);

    // Cross-checked against the query Phase 2's Player Compare already
    // ships: the anchor and its teammate must actually show up as
    // teammates there too.
    const overlap = await getPlayerOverlapSummary(anchor.playerId, pairRow.other);
    expect(overlap.together).toBeGreaterThan(0);
  });

  it('coached_by is exactly the players who played a match for a club while that coach was assigned to it (ISSUE-118 Stage E2)', async () => {
    // Simon Goodwin's page names one Essendon match in 2013 (the caretaker game)
    // before Melbourne 2017-: the match grain must carry both, with no season range.
    const [coach] = await sql<{ id: number; playerId: number | null }[]>`
      SELECT id, player_id AS "playerId" FROM coaches WHERE name_key = 'Goodwin, Simon'
    `;
    expect(coach, 'the coaches stage has not loaded this database').toBeDefined();
    const truth = await sql<{ id: number }[]>`
      SELECT DISTINCT pms.player_id AS id
        FROM player_match_stats pms
        JOIN match_coaches mc ON mc.match_id = pms.match_id AND mc.club_id = pms.club_id
       WHERE mc.coach_id = ${coach.id}
    `;
    const clubsCoached = await sql<{ name: string; season: number }[]>`
      SELECT DISTINCT c.name, m.season FROM match_coaches mc JOIN matches m ON m.id = mc.match_id JOIN clubs c ON c.id = mc.club_id
       WHERE mc.coach_id = ${coach.id} ORDER BY m.season
    `;
    expect(clubsCoached[0]).toEqual({ name: 'Essendon', season: 2013 });
    expect(clubsCoached.some((r) => r.name === 'Melbourne')).toBe(true);

    const axis: GridAxisState = { builder: 'coached_by', params: { coach: String(coach.id) } };
    const any: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };
    const summary = await solveCellSummary(axis, any, 'games_asc');
    expect(summary.eligible).toBe(truth.length);
    const { rows } = await solveCellRows(axis, any, 'games_asc', { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 });
    const truthIds = new Set(truth.map((r) => r.id));
    for (const r of rows) expect(truthIds.has(r.id), `player ${r.id}`).toBe(true);
    // An Essendon 2013 player coached in that one match is in the set.
    const [essendon] = await sql<{ id: number }[]>`
      SELECT pms.player_id AS id FROM player_match_stats pms
        JOIN match_coaches mc ON mc.match_id = pms.match_id AND mc.club_id = pms.club_id
        JOIN clubs c ON c.id = mc.club_id
       WHERE mc.coach_id = ${coach.id} AND c.name = 'Essendon' LIMIT 1
    `;
    expect(truthIds.has(essendon.id)).toBe(true);
  });

  it('premiership_coach is the linked coaches of Grand Final winners, and coach-only people never appear as players', async () => {
    const truth = await sql<{ id: number }[]>`
      SELECT DISTINCT c.player_id AS id FROM coaches c
        JOIN match_coaches mc ON mc.coach_id = c.id
        JOIN matches m ON m.id = mc.match_id
       WHERE c.player_id IS NOT NULL AND c.link_status_value = 'unique'
         AND m.round_type = 'grand_final' AND m.winner_club_id = mc.club_id
    `;
    expect(truth.length).toBeGreaterThan(0);
    const axis: GridAxisState = { builder: 'premiership_coach', params: {} };
    const any: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };
    const summary = await solveCellSummary(axis, any, 'games_asc');
    expect(summary.eligible).toBe(truth.length);
    // Leigh Matthews: a player (Hawthorn) and a premiership coach (Collingwood 1990,
    // Brisbane Lions 2001-03), linked through his AFL Tables profile.
    const [matthews] = await sql<{ playerId: number | null; link: string }[]>`
      SELECT player_id AS "playerId", link_status_value::text AS link FROM coaches WHERE name_key = 'Matthews, Leigh'
    `;
    expect(matthews).toMatchObject({ link: 'unique' });
    expect(truth.some((r) => r.id === matthews.playerId)).toBe(true);
    // The operator-supplied coach-only list holds no player identity and no players row.
    const coachOnly = await sql<{ nameKey: string; playerId: number | null; link: string; fabricated: number }[]>`
      SELECT c.name_key AS "nameKey", c.player_id AS "playerId", c.link_status_value::text AS link,
             (SELECT count(*) FROM players p WHERE p.display_name = c.display_name
                AND NOT EXISTS (SELECT 1 FROM external_identities ei WHERE ei.player_id = p.id))::int AS fabricated
        FROM coaches c
       WHERE c.name_key IN ('Todd, John', 'Kinnear, Col', 'Cahill, John', 'Brittain, Wayne', 'Craig, Neil', 'McCartney, Brendan', 'Bolton, Brendon', 'Fagan, Chris')
       ORDER BY c.name_key
    `;
    expect(coachOnly.map((r) => r.nameKey)).toEqual(['Bolton, Brendon', 'Brittain, Wayne', 'Cahill, John', 'Craig, Neil', 'Fagan, Chris', 'Kinnear, Col', 'McCartney, Brendan', 'Todd, John']);
    for (const r of coachOnly) expect(r, r.nameKey).toMatchObject({ playerId: null, link: 'unmatched', fabricated: 0 });
  });

  // AFLDB-ISSUE-118 §23.29 family F: father_son_selections from the tracked
  // normalised Wikipedia list; every person linked only through an AFL Tables
  // profile path. The two builders are the two ends of the same row.
  it('father_son_father and father_son_selection are the linked ends of father_son_selections, and the Abletts sit on the right ends', async () => {
    const fathers = await sql<{ id: number }[]>`
      SELECT DISTINCT father_player_id AS id FROM father_son_selections
       WHERE father_player_id IS NOT NULL AND father_link_status IN ('unique', 'resolved')
    `;
    const sons = await sql<{ id: number }[]>`
      SELECT DISTINCT drafted_player_id AS id FROM father_son_selections
       WHERE drafted_player_id IS NOT NULL AND drafted_link_status IN ('unique', 'resolved')
    `;
    expect(fathers.length).toBeGreaterThan(100);
    expect(sons.length).toBeGreaterThan(90);
    const any: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };
    const fatherAxis: GridAxisState = { builder: 'father_son_father', params: {} };
    const sonAxis: GridAxisState = { builder: 'father_son_selection', params: {} };
    expect((await solveCellSummary(fatherAxis, any, 'games_asc')).eligible).toBe(fathers.length);
    expect((await solveCellSummary(sonAxis, any, 'games_asc')).eligible).toBe(sons.length);
    const { rows } = await solveCellRows(fatherAxis, any, 'games_asc', { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 });
    const fatherIds = new Set(fathers.map((r) => r.id));
    for (const r of rows) expect(fatherIds.has(r.id), `player ${r.id}`).toBe(true);
    // Gary Ablett Sr (Geelong 1984-1996) qualified Gary Jr (2001) and Nathan (2004);
    // Gary Jr is a son, not a father. Identity is the AFL Tables profile, never the name.
    const abletts = await sql<{ profile: string; playerId: number }[]>`
      SELECT ei.external_id AS profile, ei.player_id AS "playerId" FROM external_identities ei
        JOIN sources s ON s.id = ei.source_id
       WHERE s.key = 'afltables' AND ei.external_id IN ('players/G/Gary_Ablett0.html', 'players/G/Gary_Ablett1.html')
    `;
    const byProfile = Object.fromEntries(abletts.map((r) => [r.profile, r.playerId]));
    const senior = byProfile['players/G/Gary_Ablett0.html'];
    const junior = byProfile['players/G/Gary_Ablett1.html'];
    expect(senior).toBeDefined();
    expect(junior).toBeDefined();
    const seniorRows = await sql<{ son: string; year: number }[]>`
      SELECT drafted_player_name AS son, draft_year AS year FROM father_son_selections WHERE father_player_id = ${senior} ORDER BY draft_year
    `;
    expect(seniorRows).toEqual([{ son: 'Gary Ablett, Jr.', year: 2001 }, { son: 'Nathan Ablett', year: 2004 }]);
    expect(fatherIds.has(senior)).toBe(true);
    expect(fatherIds.has(junior)).toBe(false);
    expect(new Set(sons.map((r) => r.id)).has(junior)).toBe(true);
    // A son who never played (Brayden Shaw, 2003) is a row with no player, never a fabricated one;
    // a father with no VFL/AFL career (Jim Michalanney, 2022) likewise.
    const unlinked = await sql<{ son: string; sonId: number | null; sonLink: string; father: string; fatherId: number | null; fatherLink: string }[]>`
      SELECT drafted_player_name AS son, drafted_player_id AS "sonId", drafted_link_status::text AS "sonLink",
             father_name AS father, father_player_id AS "fatherId", father_link_status::text AS "fatherLink"
        FROM father_son_selections WHERE drafted_player_name = 'Brayden Shaw' OR father_name = 'Jim Michalanney' ORDER BY draft_year
    `;
    expect(unlinked).toEqual([
      { son: 'Brayden Shaw', sonId: null, sonLink: 'unmatched', father: 'Tony Shaw', fatherId: expect.any(Number), fatherLink: 'unique' },
      { son: 'Max Michalanney^', sonId: expect.any(Number), sonLink: 'unique', father: 'Jim Michalanney', fatherId: null, fatherLink: 'unmatched' },
    ]);
    // One parent_child relationship per selection, carrying the same links.
    const [rel] = await sql<{ n: number; linkedFathers: number; linkedSons: number }[]>`
      SELECT count(*)::int AS n, count(person_a_player_id)::int AS "linkedFathers", count(person_b_player_id)::int AS "linkedSons"
        FROM player_relationships WHERE relationship = 'parent_child'
    `;
    const [sel] = await sql<{ n: number; linkedFathers: number; linkedSons: number }[]>`
      SELECT count(*)::int AS n, count(father_player_id)::int AS "linkedFathers", count(drafted_player_id)::int AS "linkedSons" FROM father_son_selections
    `;
    expect(rel).toEqual(sel);
  });

  // AFLDB-ISSUE-118 §23.31 family F (siblings): player_relationships `sibling`
  // rows from the tracked normalised football-families export. has_brother is
  // an explicit brothers-labelled row with both people linked and the brother
  // having played; never a surname, a family key or a shared parent.
  it('has_brother is exactly the linked ends of brothers-labelled sibling rows, and the Abletts sit on the right ends', async () => {
    const truth = await sql<{ id: number }[]>`
      SELECT DISTINCT pid AS id FROM (
        SELECT r.person_a_player_id AS pid FROM player_relationships r
          JOIN player_career_stats bc ON bc.player_id = r.person_b_player_id
         WHERE r.relationship = 'sibling' AND r.relationship_label IN ('brothers', 'twin brothers') AND r.person_a_player_id IS NOT NULL AND bc.games > 0
        UNION
        SELECT r.person_b_player_id FROM player_relationships r
          JOIN player_career_stats ac ON ac.player_id = r.person_a_player_id
         WHERE r.relationship = 'sibling' AND r.relationship_label IN ('brothers', 'twin brothers') AND r.person_b_player_id IS NOT NULL AND ac.games > 0
      ) x
    `;
    expect(truth.length).toBeGreaterThan(500);
    const any: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };
    const axis: GridAxisState = { builder: 'has_brother', params: {} };
    expect((await solveCellSummary(axis, any, 'games_asc')).eligible).toBe(truth.length);
    const { rows } = await solveCellRows(axis, any, 'games_asc', { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 });
    const truthIds = new Set(truth.map((r) => r.id));
    for (const r of rows) expect(truthIds.has(r.id), `player ${r.id}`).toBe(true);
    // Gary Ablett Sr is the brother of Geoff and Kevin (the export's rows). Gary Jr and
    // Nathan are brothers too: the export has no row for them (its family sentence names
    // them only as their father's sons), which is a COVERAGE GAP, never "no brother" —
    // the pair is carried by the tracked supplement on the two articles' own words.
    // Absence of a row is unknown; only presence is asserted here.
    const abletts = await sql<{ profile: string; playerId: number }[]>`
      SELECT ei.external_id AS profile, ei.player_id AS "playerId" FROM external_identities ei
        JOIN sources s ON s.id = ei.source_id
       WHERE s.key = 'afltables' AND ei.external_id IN ('players/G/Gary_Ablett0.html', 'players/G/Geoff_Ablett.html', 'players/K/Kevin_Ablett.html', 'players/G/Gary_Ablett1.html', 'players/N/Nathan_Ablett.html')
    `;
    const byProfile = Object.fromEntries(abletts.map((r) => [r.profile, r.playerId]));
    for (const p of ['players/G/Gary_Ablett0.html', 'players/G/Geoff_Ablett.html', 'players/K/Kevin_Ablett.html', 'players/G/Gary_Ablett1.html', 'players/N/Nathan_Ablett.html']) {
      expect(byProfile[p], p).toBeDefined();
      expect(truthIds.has(byProfile[p]), p).toBe(true);
    }
    const juniorRows = await sql<{ other: string; label: string; record: string }[]>`
      SELECT CASE WHEN person_a_player_id = ${byProfile['players/G/Gary_Ablett1.html']} THEN person_b_name ELSE person_a_name END AS other,
             relationship_label AS label, source_record_id AS record
        FROM player_relationships WHERE relationship = 'sibling'
         AND ${byProfile['players/G/Gary_Ablett1.html']} IN (person_a_player_id, person_b_player_id)
    `;
    expect(juniorRows).toEqual([{ other: 'Nathan Ablett', label: 'brothers', record: 'siblings:afldb-sibling-supplement:001' }]);
    const seniorRows = await sql<{ other: string; label: string }[]>`
      SELECT CASE WHEN person_a_player_id = ${byProfile['players/G/Gary_Ablett0.html']} THEN person_b_name ELSE person_a_name END AS other,
             relationship_label AS label
        FROM player_relationships WHERE relationship = 'sibling'
         AND ${byProfile['players/G/Gary_Ablett0.html']} IN (person_a_player_id, person_b_player_id) ORDER BY 1
    `;
    expect(seniorRows).toEqual([{ other: 'Geoff Ablett', label: 'brothers' }, { other: 'Kevin Ablett', label: 'brothers' }]);
    // A sibling row whose other side is unlinked (a relative who never played VFL/AFL)
    // qualifies nobody, and a sisters row links nobody: no fabricated player anywhere.
    const [shape] = await sql<{ selfPairs: number; dupPairs: number; sistersLinked: number; oneSided: number }[]>`
      SELECT (SELECT count(*) FROM player_relationships WHERE relationship = 'sibling' AND person_a_player_id = person_b_player_id)::int AS "selfPairs",
             (SELECT count(*) FROM (SELECT 1 FROM player_relationships WHERE relationship = 'sibling' AND person_a_player_id IS NOT NULL AND person_b_player_id IS NOT NULL
                GROUP BY least(person_a_player_id, person_b_player_id), greatest(person_a_player_id, person_b_player_id) HAVING count(*) > 1) d)::int AS "dupPairs",
             (SELECT count(*) FROM player_relationships WHERE relationship = 'sibling' AND relationship_label = 'sisters' AND (person_a_player_id IS NOT NULL OR person_b_player_id IS NOT NULL))::int AS "sistersLinked",
             (SELECT count(*) FROM player_relationships WHERE relationship = 'sibling' AND (person_a_player_id IS NULL) <> (person_b_player_id IS NULL))::int AS "oneSided"
    `;
    expect(shape).toMatchObject({ selfPairs: 0, dupPairs: 0, sistersLinked: 0 });
    expect(shape.oneSided).toBeGreaterThan(0);
    // The builder reads canonical evidence only: a player whose sole sibling rows are
    // one-sided (the relative resolved to no VFL/AFL player) is not qualified BY THEM.
    // That is a statement about what the data proves, not that he has no brother.
    const onlyOneSided = await sql<{ id: number }[]>`
      SELECT DISTINCT COALESCE(person_a_player_id, person_b_player_id) AS id FROM player_relationships r
       WHERE r.relationship = 'sibling' AND (r.person_a_player_id IS NULL) <> (r.person_b_player_id IS NULL)
         AND NOT EXISTS (SELECT 1 FROM player_relationships o WHERE o.relationship = 'sibling'
                            AND o.person_a_player_id IS NOT NULL AND o.person_b_player_id IS NOT NULL
                            AND COALESCE(r.person_a_player_id, r.person_b_player_id) IN (o.person_a_player_id, o.person_b_player_id))
    `;
    expect(onlyOneSided.length).toBeGreaterThan(0);
    for (const r of onlyOneSided) expect(truthIds.has(r.id), `player ${r.id}`).toBe(false);
  });
  // AFLDB-ISSUE-118 §23.35 after-the-siren. after_siren_winner is exactly the
  // linked kickers of premiership-season rows that scored (goal or behind) and
  // WON the match after the final / end-of-extra-time siren: never a miss, a
  // draw, another competition, or an unlinked kicker (migration 089).
  it('after_siren_winner is exactly the linked, premiership-season, scoring, match-winning kickers', async () => {
    const truth = await sql<{ id: number }[]>`
      SELECT DISTINCT player_id AS id FROM after_siren_kicks
       WHERE premiership_season AND kick_scored IN ('goal', 'behind') AND kick_effect = 'won'
         AND siren IN ('final', 'end_of_extra_time')
         AND player_id IS NOT NULL AND link_status_value IN ('unique', 'resolved')
    `;
    // §23.34 U.4: 64 qualifying rows over 62 kickers on the canonical load, of which
    // one (Cameron Zurhaar, 2026, uncited and unresolved) is unlinked: 63 rows / 61 players.
    expect(truth.length).toBeGreaterThanOrEqual(60);
    const any: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };
    const axis: GridAxisState = { builder: 'after_siren_winner', params: {} };
    expect((await solveCellSummary(axis, any, 'games_asc')).eligible).toBe(truth.length);
    const { rows } = await solveCellRows(axis, any, 'games_asc', { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 });
    const truthIds = new Set(truth.map((r) => r.id));
    expect(rows).toHaveLength(truth.length);
    for (const r of rows) expect(truthIds.has(r.id), `player ${r.id}`).toBe(true);
    // The excluded shapes each exist in the data and qualify nobody by themselves:
    // a draw, a miss, an other-competition winner, and an unlinked kicker.
    const excluded = await sql<{ kind: string; ids: number[] }[]>`
      SELECT 'drew' AS kind, array_agg(DISTINCT player_id) AS ids FROM after_siren_kicks WHERE kick_effect = 'drew' AND player_id IS NOT NULL
      UNION ALL
      SELECT 'miss', array_agg(DISTINCT player_id) FROM after_siren_kicks WHERE kick_effect = 'none' AND player_id IS NOT NULL
      UNION ALL
      SELECT 'other competition', array_agg(DISTINCT player_id) FROM after_siren_kicks WHERE NOT premiership_season AND kick_effect = 'won' AND player_id IS NOT NULL
    `;
    for (const e of excluded) {
      expect(e.ids?.length ?? 0, e.kind).toBeGreaterThan(0);
      const only = await sql<{ id: number }[]>`
        SELECT DISTINCT player_id AS id FROM after_siren_kicks WHERE player_id = ANY(${e.ids})
        EXCEPT SELECT player_id FROM after_siren_kicks WHERE premiership_season AND kick_scored <> 'none' AND kick_effect = 'won' AND player_id IS NOT NULL
      `;
      for (const r of only) expect(truthIds.has(r.id), `${e.kind}: player ${r.id}`).toBe(false);
    }
    // An unlinked kicker is excluded by the player_id IS NOT NULL clause the
    // truth set above already applies; whether the load carries one is a fact
    // about the database (124 of 126 rows link on the 2026-09-17 afldb_test,
    // none of the unlinked two a premiership-season winner), not a solver
    // property, so its presence is reported rather than required
    // (AFLDB-ISSUE-221).
    const [unlinked] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM after_siren_kicks WHERE player_id IS NULL AND premiership_season AND kick_effect = 'won'`;
    if (unlinked.n === 0) console.log('[grid-solver] after_siren_kicks holds no unlinked premiership-season winner on this database; the unlinked exclusion is exercised by the truth set alone');
    // Luke Shuey's 2017 elimination-final goal after the end-of-extra-time siren
    // (§23.33 adjudication asr-adj-001) qualifies; David King's 1994 miss before
    // extra time (asr-adj-002, siren = end_of_regulation) does not.
    const named = await sql<{ profile: string; playerId: number }[]>`
      SELECT ei.external_id AS profile, ei.player_id AS "playerId" FROM external_identities ei
        JOIN sources s ON s.id = ei.source_id
       WHERE s.key = 'afltables' AND ei.external_id IN ('players/L/Luke_Shuey.html', 'players/D/David_King0.html')
    `;
    const byProfile = Object.fromEntries(named.map((r) => [r.profile, r.playerId]));
    expect(byProfile['players/L/Luke_Shuey.html']).toBeDefined();
    expect(truthIds.has(byProfile['players/L/Luke_Shuey.html'])).toBe(true);
    const [king] = await sql<{ siren: string; effect: string }[]>`
      SELECT siren::text, kick_effect::text AS effect FROM after_siren_kicks WHERE season = 1994 AND player_name_clean = 'David King'
    `;
    expect(king).toEqual({ siren: 'end_of_regulation', effect: 'none' });
  });

  it('solveCellRows returns exactly min(eligible, limit) rows for a real cell', async () => {
    const row: GridAxisState = { builder: 'brownlow_medallist', params: {} };
    const col: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };
    const summary = await solveCellSummary(row, col, 'games_asc');
    const { rows, total } = await solveCellRows(row, col, 'games_asc', { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 });
    expect(total).toBe(summary.eligible);
    expect(rows.length).toBe(Math.min(summary.eligible, GRID_LIMITS.maxRowsPerCell));
  });

  it('rejects an incomplete axis rather than silently matching everything', async () => {
    await expect(solveCellSummary(
      { builder: 'played_for_club', params: {} },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    )).rejects.toThrow();
  });

  it('career_stat_total_min on a live_only stat (clangers) matches a hand-written SUM', async () => {
    // clangers has no precomputed career total (unlike the original 7
    // GRID_STATS), so this exercises careerStatValueExpr's live-SUM branch.
    const summary = await solveCellSummary(
      { builder: 'career_stat_total_min', params: { stat: 'clangers', x: '300' } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    );
    const [expected] = await sql<{ count: string }[]>`
      SELECT count(*) FROM (
        SELECT player_id FROM player_match_stats GROUP BY player_id HAVING sum(clangers) >= 300
      ) t
    `;
    expect(summary.eligible).toBe(Number(expected.count));
  });

  it('no minor_premiership_season player is also flagged never_minor_premier', async () => {
    const summary = await solveCellSummary(
      { builder: 'minor_premiership_season', params: {} },
      { builder: 'never_minor_premier', params: {} },
      'games_asc',
    );
    expect(summary.eligible).toBe(0);
  });

  it('career_games_max is inclusive (<=) of the threshold', async () => {
    const [sample] = await sql<{ games: number }[]>`
      SELECT games FROM player_career_stats LIMIT 1
    `;
    expect(sample).toBeDefined();

    const summary = await solveCellSummary(
      { builder: 'career_games_max', params: { games: String(sample.games) } },
      { builder: 'career_games_min', params: { games: String(sample.games) } },
      'games_asc',
    );
    expect(summary.eligible).toBeGreaterThan(0);
  });

  it('single_game_stat_min correctly returns 0 for a player whose matches predate stat recording (NULL semantics)', async () => {
    // 30+ disposals shouldn't silently include players who played before disposals were recorded.
    // We force this by intersecting with 'career_games_min: 0' and testing a known historic player who
    // has no recorded disposals. Here we test a generic case where a historic decade shouldn't match.
    const summary = await solveCellSummary(
      { builder: 'single_game_stat_min', params: { stat: 'disposals', x: '30' } },
      { builder: 'played_in_decade', params: { decade: '1890' } },
      'games_asc',
    );
    // Since disposals were not recorded in the 1890s, they are NULL. NULL >= 30 is false.
    expect(summary.eligible).toBe(0);
  });

  it('no won_a_final player is also flagged never_won_a_final', async () => {
    const summary = await solveCellSummary(
      { builder: 'won_a_final', params: {} },
      { builder: 'never_won_a_final', params: {} },
      'games_asc',
    );
    expect(summary.eligible).toBe(0);
  });

  it('solves the three ISSUE-103 finals-win cells under one second with an independent oracle', async () => {
    const [environment] = await sql<{ database: string; statementTimeout: string }[]>`
      SELECT current_database() AS database,
             current_setting('statement_timeout') AS "statementTimeout"
    `;
    expect(environment.database).toBe(await verifyIsolatedIntegrationDatabase(sql));
    expect(environment.statementTimeout).toBe('5s');

    const cases: Array<{
      cell: string;
      row: GridAxisState;
      col: GridAxisState;
    }> = [
      {
        cell: 'won_x_games_1',
        row: { builder: 'won_a_final', params: {} },
        col: { builder: 'career_games_min', params: { games: '1' } },
      },
      {
        cell: 'never_won_x_games_1',
        row: { builder: 'never_won_a_final', params: {} },
        col: { builder: 'career_games_min', params: { games: '1' } },
      },
      {
        cell: 'won_x_never_won',
        row: { builder: 'won_a_final', params: {} },
        col: { builder: 'never_won_a_final', params: {} },
      },
    ];

    const actual = new Map<string, Awaited<ReturnType<typeof solveCellSummary>>>();
    for (const cell of cases) {
      const started = performance.now();
      const summary = await solveCellSummary(cell.row, cell.col, 'games_asc');
      const elapsedMs = performance.now() - started;
      expect(elapsedMs, `${cell.cell} took ${elapsedMs.toFixed(1)} ms`).toBeLessThan(1000);
      actual.set(cell.cell, summary);
    }

    // Structurally independent oracle: derive the unique winning-final set
    // from base participation/match facts, derive its complement with a left
    // anti join, then intersect those independent sets for the impossible
    // third cell. This does not call compileAxis/solveCellSummary or reuse the
    // generated production predicate.
    const expected = await sql<{
      cell: string;
      eligible: string;
      topId: number | null;
      topName: string | null;
    }[]>`
      WITH winning_final_players AS (
        SELECT pms.player_id
          FROM player_match_stats pms
          JOIN matches m
            ON m.id = pms.match_id
           AND m.winner_club_id = pms.club_id
         -- A final in the traditional finals series, the solver's own contract
         -- (AFLDB-ISSUE-129 §8.4): a Wildcard Final is is_final = true but
         -- is_finals_series = false, and the real 2026 rows made an is_final
         -- oracle disagree with the solver by the wildcard winners
         -- (AFLDB-ISSUE-221 baseline: 3,658 against 3,644).
         WHERE m.is_finals_series
         GROUP BY pms.player_id
      ),
      never_winning_final_players AS (
        SELECT p.id AS player_id
          FROM players p
          LEFT JOIN winning_final_players winners ON winners.player_id = p.id
         WHERE winners.player_id IS NULL
      ),
      cell_members AS (
        SELECT 'won_x_games_1'::text AS cell,
               p.id AS player_id, p.display_name, p.sort_name, career.games
          FROM winning_final_players winners
          JOIN players p ON p.id = winners.player_id
          JOIN player_career_stats career ON career.player_id = p.id
         WHERE career.games >= 1
        UNION ALL
        SELECT 'never_won_x_games_1',
               p.id, p.display_name, p.sort_name, career.games
          FROM never_winning_final_players never_winners
          JOIN players p ON p.id = never_winners.player_id
          JOIN player_career_stats career ON career.player_id = p.id
         WHERE career.games >= 1
        UNION ALL
        SELECT 'won_x_never_won',
               p.id, p.display_name, p.sort_name, career.games
          FROM winning_final_players winners
          JOIN never_winning_final_players never_winners USING (player_id)
          JOIN players p ON p.id = winners.player_id
          JOIN player_career_stats career ON career.player_id = p.id
      ),
      cell_keys(cell, ordinal) AS (
        VALUES ('won_x_games_1'::text, 1),
               ('never_won_x_games_1'::text, 2),
               ('won_x_never_won'::text, 3)
      )
      SELECT keys.cell,
             count(members.player_id)::text AS eligible,
             (array_agg(members.player_id ORDER BY members.games, members.sort_name)
               FILTER (WHERE members.player_id IS NOT NULL))[1] AS "topId",
             (array_agg(members.display_name ORDER BY members.games, members.sort_name)
               FILTER (WHERE members.player_id IS NOT NULL))[1] AS "topName"
        FROM cell_keys keys
        LEFT JOIN cell_members members ON members.cell = keys.cell
       GROUP BY keys.cell, keys.ordinal
       ORDER BY keys.ordinal
    `;

    expect(expected).toHaveLength(cases.length);
    for (const oracle of expected) {
      const summary = actual.get(oracle.cell);
      expect(summary, oracle.cell).toBeDefined();
      expect(summary!.eligible, oracle.cell).toBe(Number(oracle.eligible));
      expect(summary!.top?.id ?? null, oracle.cell).toBe(oracle.topId);
      expect(summary!.top?.displayName ?? null, oracle.cell).toBe(oracle.topName);
    }
  });

  it('lost_grand_final_against finds a real losing-side player against a real winning-side player', async () => {
    const [gf] = await sql<{ matchId: number; winnerClubId: number }[]>`
      SELECT id AS "matchId", winner_club_id AS "winnerClubId"
        FROM matches WHERE round_type = 'grand_final' AND winner_club_id IS NOT NULL
       ORDER BY season DESC LIMIT 1
    `;
    expect(gf, 'no decided grand final found in the test data').toBeDefined();
    const [winner] = await sql<{ playerId: number }[]>`
      SELECT player_id AS "playerId" FROM player_match_stats
       WHERE match_id = ${gf.matchId} AND club_id = ${gf.winnerClubId} LIMIT 1
    `;
    const [loser] = await sql<{ playerId: number }[]>`
      SELECT player_id AS "playerId" FROM player_match_stats
       WHERE match_id = ${gf.matchId} AND club_id <> ${gf.winnerClubId} LIMIT 1
    `;
    const { rows } = await solveCellRows(
      { builder: 'lost_grand_final_against', params: { player: String(winner.playerId) } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
      { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 },
    );
    expect(rows.some((r) => r.id === loser.playerId)).toBe(true);
  });

  it('brownlow_top_finish(1) matches a hand-written equivalent count', async () => {
    const summary = await solveCellSummary(
      { builder: 'brownlow_top_finish', params: { place: '1' } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    );
    const [expected] = await sql<{ count: string }[]>`
      SELECT count(DISTINCT player_id) FROM brownlow_season_votes WHERE is_winner
    `;
    expect(summary.eligible).toBe(Number(expected.count));
  });

  it('drafted_by_club_never_played matches a hand-written equivalent for a real club', async () => {
    const [org] = await sql<{ id: number }[]>`SELECT id FROM club_organizations ORDER BY id LIMIT 1`;
    expect(org, 'no club_organizations row found').toBeDefined();
    const summary = await solveCellSummary(
      { builder: 'drafted_by_club_never_played', params: { club: String(org.id) } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    );
    // The criterion counts people selected in an eligible draft (AFLDB-ISSUE-379
    // D-379-2), not repeat picks, trade/free-agency list moves or Pre-Draft /
    // Post-Draft signings. The authentic bridge makes those distinct.
    const [expected] = await sql<{ count: string }[]>`
      SELECT count(*) FROM (
        SELECT DISTINCT dp.player_id FROM draft_picks dp
         WHERE dp.link_status_value IN ('unique', 'resolved')
           AND dp.draft_kind IN ('national', 'rookie', 'preseason', 'midseason', 'mini_draft')
           AND dp.club_id IN (SELECT id FROM clubs WHERE organization_id = ${org.id})
           AND NOT EXISTS (
             SELECT 1 FROM player_clubs pc WHERE pc.player_id = dp.player_id
               AND pc.club_id IN (SELECT id FROM clubs WHERE organization_id = ${org.id})
           )
      ) t
    `;
    expect(Number(expected.count), 'linked draft selections are required to exercise the criterion').toBeGreaterThan(0);
    expect(summary.eligible).toBe(Number(expected.count));
  });

  it('games_at_multiple_clubs_min never matches a one-organization career', async () => {
    // The regression this guards: player_clubs is one row per HISTORICAL
    // identity, so counted per identity a rename (North Melbourne <->
    // Kangaroos) made 27 one-club careers look like multi-club ones.
    // clubs_played counts organizations, so the intersection must be empty.
    const summary = await solveCellSummary(
      { builder: 'games_at_multiple_clubs_min', params: { games: '1', clubs: '2' } },
      { builder: 'one_club_player', params: {} },
      'games_asc',
    );
    expect(summary.eligible).toBe(0);
  });

  it('goals_at_multiple_clubs_min never matches a one-organization career', async () => {
    const summary = await solveCellSummary(
      { builder: 'goals_at_multiple_clubs_min', params: { goals: '1', clubs: '2' } },
      { builder: 'one_club_player', params: {} },
      'games_asc',
    );
    expect(summary.eligible).toBe(0);
  });

  it('finals_clubs_min(2) never matches a one-organization career', async () => {
    const summary = await solveCellSummary(
      { builder: 'finals_clubs_min', params: { clubs: '2' } },
      { builder: 'one_club_player', params: {} },
      'games_asc',
    );
    expect(summary.eligible).toBe(0);
  });

  it('games_at_one_club_min counts a whole organization stint across a rename', async () => {
    const summary = await solveCellSummary(
      { builder: 'games_at_one_club_min', params: { games: '250' } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    );
    const [expected] = await sql<{ count: string }[]>`
      SELECT count(DISTINCT player_id) FROM (
        SELECT pc.player_id
          FROM player_clubs pc JOIN clubs cl ON cl.id = pc.club_id
         GROUP BY pc.player_id, cl.organization_id
        HAVING sum(pc.games) >= 250
      ) t
    `;
    expect(summary.eligible).toBe(Number(expected.count));
  });

  it('season_draws_min(2) matches a hand-written equivalent count', async () => {
    const summary = await solveCellSummary(
      { builder: 'season_draws_min', params: { times: '2' } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    );
    const [expected] = await sql<{ count: string }[]>`
      SELECT count(DISTINCT player_id) FROM player_season_stats WHERE draws >= 2
    `;
    expect(summary.eligible).toBe(Number(expected.count));
  });

  it('drawn_matches_min(1) matches a hand-written equivalent count', async () => {
    const summary = await solveCellSummary(
      { builder: 'drawn_matches_min', params: { times: '1' } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
    );
    const [expected] = await sql<{ count: string }[]>`
      SELECT count(DISTINCT pms.player_id) FROM player_match_stats pms
        JOIN matches m ON m.id = pms.match_id
       WHERE m.result = 'draw'
    `;
    expect(summary.eligible).toBe(Number(expected.count));
  });

  it('club_season_stat_leader(goals) rows really did lead a club-season in goals', async () => {
    const { rows } = await solveCellRows(
      { builder: 'club_season_stat_leader', params: { stat: 'goals' } },
      { builder: 'career_games_min', params: { games: '0' } },
      'games_asc',
      { limit: 5, offset: 0 },
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      const [led] = await sql<{ found: boolean }[]>`
        SELECT EXISTS (
          SELECT 1 FROM player_club_season_stats pcs
           WHERE pcs.player_id = ${r.id}
             AND NOT EXISTS (
               SELECT 1 FROM player_club_season_stats pcs2
                WHERE pcs2.season = pcs.season AND pcs2.club_id = pcs.club_id AND pcs2.goals > pcs.goals
             )
        ) AS found
      `;
      expect(led.found, `player ${r.id} (${r.displayName})`).toBe(true);
    }
  });
});

/**
 * AFLDB-ISSUE-355 -- "led a club in a stat" for the live-only statistics.
 *
 * Those statistics were not recorded before 1998/2003, so a player-season
 * total there is NULL ("not recorded", never zero). `t2.total > NULL` is never
 * true, so without a guard every such player-season looked like the top of its
 * club and ~10,000 players "led" their club in clearances. The expected sets
 * below are an independent, guarded hand-written query.
 */
describe('AFLDB-ISSUE-355 club season stat leaders ignore unrecorded (NULL) seasons', () => {
  const ledPlayerIds = async (stat: string): Promise<number[]> => {
    const col = sql.unsafe(stat);
    const rows = await sql<{ playerId: number }[]>`
      WITH t AS (
        SELECT pms.player_id, m.season, pms.club_id, sum(pms.${col}) AS total
          FROM player_match_stats pms JOIN matches m ON m.id = pms.match_id
         GROUP BY pms.player_id, m.season, pms.club_id)
      SELECT DISTINCT t.player_id AS "playerId" FROM t
       WHERE t.total IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM t t2
                          WHERE t2.season = t.season AND t2.club_id = t.club_id AND t2.total > t.total)
       ORDER BY 1`;
    return rows.map((r) => r.playerId);
  };

  it.each(['clearances', 'rebounds', 'inside_50s', 'goal_assists'] as const)(
    'club_season_stat_leader(%s) is exactly the players with a recorded leading season',
    async (stat) => {
      const expected = await ledPlayerIds(stat);
      // Oracle-independent (holds on the production snapshot and on a rebuilt
      // afldb_test): equality with the guarded reference query on the same
      // database, plus a relational invariant -- no literal count.
      expect(expected.length).toBeGreaterThan(0);
      const got = [...await axisPlayerIds({ builder: 'club_season_stat_leader', params: { stat } })]
        .sort((a, b) => a - b);
      expect(got.length).toBe(expected.length);
      expect(got).toEqual(expected);
      const col = sql.unsafe(stat);
      const [{ unrecordedLeaders }] = await sql<{ unrecordedLeaders: number }[]>`
        SELECT count(*)::int AS "unrecordedLeaders"
          FROM unnest(${got}::int[]) AS g(player_id)
         WHERE NOT EXISTS (SELECT 1 FROM player_match_stats pms
                            WHERE pms.player_id = g.player_id AND pms.${col} IS NOT NULL)`;
      expect(unrecordedLeaders, 'a leader with no recorded value for the statistic').toBe(0);
    },
  );

  it('club_season_stat_leader_min_times(clearances, 5) counts only recorded leading seasons', async () => {
    const [{ n }] = await sql<{ n: number }[]>`
      WITH t AS (
        SELECT pms.player_id, m.season, pms.club_id, sum(pms.clearances) AS total
          FROM player_match_stats pms JOIN matches m ON m.id = pms.match_id
         GROUP BY pms.player_id, m.season, pms.club_id),
      led AS (SELECT t.player_id FROM t WHERE t.total IS NOT NULL
               AND NOT EXISTS (SELECT 1 FROM t t2
                                WHERE t2.season = t.season AND t2.club_id = t.club_id AND t2.total > t.total))
      SELECT count(*)::int AS n FROM (SELECT player_id FROM led GROUP BY player_id HAVING count(*) >= 5) x`;
    expect(n).toBeGreaterThan(0);
    const got = await axisPlayerIds({
      builder: 'club_season_stat_leader_min_times', params: { stat: 'clearances', times: '5' },
    });
    expect(got.size).toBe(n);
  });

  it('a player whose every season is unrecorded for the stat never led a club in it', async () => {
    // Players whose whole career ended before clearances were recorded.
    const [{ firstRecorded }] = await sql<{ firstRecorded: number }[]>`
      SELECT min(m.season)::int AS "firstRecorded"
        FROM player_match_stats pms JOIN matches m ON m.id = pms.match_id
       WHERE pms.clearances IS NOT NULL`;
    const preCoverage = await sql<{ id: number }[]>`
      SELECT c.player_id AS id FROM player_career_stats c
       WHERE c.final_season < ${firstRecorded} ORDER BY c.player_id LIMIT 200`;
    expect(preCoverage.length).toBeGreaterThan(0);
    const leaders = await axisPlayerIds({ builder: 'club_season_stat_leader', params: { stat: 'clearances' } });
    expect(preCoverage.filter((r) => leaders.has(r.id))).toEqual([]);
  });
});

/**
 * AFLDB-ISSUE-129 §11 T11 — the Grid Solver's finals criteria.
 *
 * Every affirmative finals builder reads `matches.is_finals_series`, so a
 * player whose only game is a Wildcard Final satisfies none of them — not even
 * "won a final", which the fixture makes the hard case by putting that player
 * on the WINNING side. The `grand_final_*` builders read `round_type` directly
 * and are untouched by the new enum value.
 */
describe('AFLDB-ISSUE-129 wildcard finals semantics (grid solver)', () => {
  let fixture: WildcardFixture;

  /** The fixture season alone, used as the partner axis so a cell isolates it. */
  let seasonAxis: GridAxisState;

  beforeAll(async () => {
    fixture = await seedWildcardFinalSeason(2097);
    seasonAxis = {
      builder: 'played_between_seasons',
      params: { from: String(fixture.season), to: String(fixture.season) },
    };
  });

  afterAll(async () => {
    await fixture?.cleanup();
  });

  async function playerIdsFor(axis: GridAxisState): Promise<number[]> {
    const { rows } = await solveCellRows(axis, seasonAxis, 'games_asc',
      { limit: GRID_LIMITS.maxRowsPerCell, offset: 0 });
    return rows.map((row) => row.id);
  }

  it('the fixture season is isolated: only the two fixture players are in the cell', async () => {
    const ids = await playerIdsFor(fillerAxis('career_games_min'));
    expect(ids.sort()).toEqual(
      [fixture.wildcardOnlyPlayerId, fixture.finalsSeriesPlayerId].sort(),
    );
  });

  it.each([
    ['played_in_a_final', {}],
    ['won_a_final', {}],
    ['finals_games_min', { games: '1' }],
    ['final_game_stat_min', { stat: 'disposals', x: '1' }],
    ['played_a_grand_final', {}],
    ['finals_wins_min', { x: '1' }],
  ] as const)('a wildcard-only player does not satisfy "%s"', async (builder, params) => {
    const ids = await playerIdsFor({ builder, params: { ...params } });
    expect(ids).not.toContain(fixture.wildcardOnlyPlayerId);
  });

  it.each([
    ['played_in_a_final', {}],
    ['finals_games_min', { games: '1' }],
    ['final_game_stat_min', { stat: 'disposals', x: '1' }],
  ] as const)('an elimination-final player still satisfies "%s"', async (builder, params) => {
    const ids = await playerIdsFor({ builder, params: { ...params } });
    expect(ids).toContain(fixture.finalsSeriesPlayerId);
  });

  it('"never played finals" now includes the wildcard-only player', async () => {
    const ids = await playerIdsFor(fillerAxis('never_played_finals'));
    expect(ids).toContain(fixture.wildcardOnlyPlayerId);
    expect(ids).not.toContain(fixture.finalsSeriesPlayerId);
  });

  it('the grand_final_* criteria are untouched by the new enum value', async () => {
    const played = await playerIdsFor({ builder: 'played_a_grand_final', params: {} });
    expect(played).toHaveLength(0);
    const never = await playerIdsFor({ builder: 'never_played_grand_final', params: {} });
    expect(never.sort()).toEqual(
      [fixture.wildcardOnlyPlayerId, fixture.finalsSeriesPlayerId].sort(),
    );
  });
});

/**
 * AFLDB-ISSUE-221 -- the draft builders against rows that actually link.
 *
 * afldb_test links 5 of 6,810 draft_picks (the tracked human decisions, the
 * only population D-9 of AFLDB-ISSUE-164 admits), none of them a top-10
 * national pick, a trade or a free-agency signing, so no live row can prove
 * the eight draft_picks builders and the "every builder compiles" loop above
 * proves only that they run. This seeds ONE committed, namespaced player with
 * exactly the row shapes the builders must tell apart -- the 1982 'National
 * Draft' spelling, a rookie pick, two trades and a free-agency signing, each
 * on a different club -- and removes them afterwards, the
 * wildcard-final-fixture convention (committed, namespaced, fail-closed on a
 * collision).
 */
describe('draft builders on a committed draft fixture (AFLDB-ISSUE-221)', () => {
  const SLUG = 'issue221-draft-fixture';
  let playerId = 0;
  let orgDrafted = 0;
  let orgTradedTo = 0;
  let orgFreeAgentTo = 0;

  const cleanup = async () => {
    const ids = (await sql<{ id: number }[]>`SELECT id::int AS id FROM players WHERE slug = ${SLUG}`).map((r) => r.id);
    if (ids.length === 0) return;
    await sql`DELETE FROM draft_picks WHERE player_id = ANY(${ids})`;
    await sql`DELETE FROM player_career_stats WHERE player_id = ANY(${ids})`;
    await sql`DELETE FROM players WHERE id = ANY(${ids})`;
  };

  beforeAll(async () => {
    const existing = await sql`SELECT id FROM players WHERE slug = ${SLUG}`;
    if (existing.length > 0) throw new Error(`Refusing to run: players.slug ${SLUG} already exists. Remove it deliberately.`);
    const clubs = await sql<{ id: number; org: number }[]>`
      SELECT DISTINCT ON (organization_id) id::int AS id, organization_id::int AS org
        FROM clubs WHERE organization_id IS NOT NULL ORDER BY organization_id, id LIMIT 3`;
    expect(clubs).toHaveLength(3);
    const [drafted, tradedTo, freeAgentTo] = clubs;
    orgDrafted = drafted.org;
    orgTradedTo = tradedTo.org;
    orgFreeAgentTo = freeAgentTo.org;
    try {
      const [p] = await sql<{ id: number }[]>`
        INSERT INTO players (display_name, sort_name, search_name, slug)
        VALUES ('Issue221 Draftee', 'Issue221 Draftee', 'issue221 draftee', ${SLUG}) RETURNING id::int AS id`;
      playerId = p.id;
      // The solver's base relation is players JOIN player_career_stats; a
      // drafted player who never played has a zero row, not no row.
      await sql`INSERT INTO player_career_stats (player_id, games, clubs_played, seasons_played) VALUES (${playerId}, 0, 0, 0)`;
      const pick = (year: number, type: string, kind: string, pickNumber: number | null, clubId: number, signingKind: string | null) => sql`
        INSERT INTO draft_picks (draft_year, draft_type, draft_kind, pick_number, player_id, player_name_raw, link_status_value, club_id, signing_kind)
        VALUES (${year}, ${type}, ${kind}, ${pickNumber}, ${playerId}, 'Issue221 Draftee', 'resolved', ${clubId}, ${signingKind})`;
      await pick(1982, 'National Draft', 'national', 7, drafted.id, 'Father-Son');
      await pick(1996, 'Rookie', 'rookie', 3, drafted.id, null);
      await pick(1999, 'Trade', 'trade', null, tradedTo.id, null);
      await pick(2013, 'Free Agency', 'free_agency', null, freeAgentTo.id, 'FA');
      await pick(2015, 'Trade', 'trade', null, drafted.id, null);
    } catch (error) {
      await cleanup();
      throw error;
    }
  });

  afterAll(cleanup);

  /** Whether the fixture player satisfies the axis, through the production compiler on the solver's own base relation. */
  const has = async (axis: GridAxisState): Promise<boolean> => {
    const rows = await sql<{ id: number }[]>`
      SELECT p.id FROM players p JOIN player_career_stats c ON c.player_id = p.id
       WHERE ${compileAxis(axis)} AND p.id = ${playerId}`;
    return rows.length === 1;
  };

  it('national_draft_pick_between reads the 1982 "National Draft" spelling as a national pick; draft_pick_between spans every kind', async () => {
    expect(await has({ builder: 'national_draft_pick_between', params: { from: '1', to: '10' } })).toBe(true);
    expect(await has({ builder: 'national_draft_pick_between', params: { from: '1', to: '5' } })).toBe(false);
    expect(await has({ builder: 'national_draft_pick_between', params: { from: '3', to: '3' } })).toBe(false); // the rookie pick is not national
    expect(await has({ builder: 'draft_pick_between', params: { from: '3', to: '3' } })).toBe(true);
  });

  it('draft_type_is is asked of draft_kind, so both national spellings and a legacy label find the same row', async () => {
    for (const draftType of ['national', 'National', 'National Draft']) {
      expect(await has({ builder: 'draft_type_is', params: { draftType } }), draftType).toBe(true);
    }
    expect(await has({ builder: 'draft_type_is', params: { draftType: 'rookie' } })).toBe(true);
    expect(await has({ builder: 'draft_type_is', params: { draftType: 'free_agency' } })).toBe(true);
    expect(await has({ builder: 'draft_type_is', params: { draftType: 'midseason' } })).toBe(false);
    // The raw-label comparison this replaced could only have found the 1982
    // row under the spelling the source used for it.
    const [raw] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM draft_picks WHERE player_id = ${playerId} AND draft_type = 'National'`;
    expect(raw.n).toBe(0);
  });

  it('the "drafted" builders exclude the trade and free-agency list moves, which the trade builder counts', async () => {
    expect(await has({ builder: 'drafted_by_club', params: { club: String(orgDrafted) } })).toBe(true);
    expect(await has({ builder: 'drafted_by_club', params: { club: String(orgTradedTo) } })).toBe(false);
    expect(await has({ builder: 'drafted_by_club', params: { club: String(orgFreeAgentTo) } })).toBe(false);
    // No player_clubs row at all, so "never played there" holds for the drafting club and nowhere else.
    expect(await has({ builder: 'drafted_by_club_never_played', params: { club: String(orgDrafted) } })).toBe(true);
    expect(await has({ builder: 'drafted_by_club_never_played', params: { club: String(orgTradedTo) } })).toBe(false);
    expect(await has({ builder: 'draft_year_between', params: { from: '1982', to: '1982' } })).toBe(true);
    expect(await has({ builder: 'draft_year_between', params: { from: '1996', to: '1996' } })).toBe(true);
    expect(await has({ builder: 'draft_year_between', params: { from: '1999', to: '1999' } })).toBe(false);
    expect(await has({ builder: 'draft_year_between', params: { from: '2013', to: '2013' } })).toBe(false);
    expect(await has({ builder: 'traded_min_times', params: { times: '2' } })).toBe(true);
    expect(await has({ builder: 'traded_min_times', params: { times: '3' } })).toBe(false);
    expect(await has({ builder: 'recruited_via', params: { signingKind: 'Father-Son' } })).toBe(true);
    expect(await has({ builder: 'recruited_via', params: { signingKind: 'Academy' } })).toBe(false);
  });

  it('solveCellSummary tells an axis nobody matches apart from an empty intersection', async () => {
    // No player debuted in season 1: an axis with no answers of its own.
    const nobody: GridAxisState = { builder: 'debuted_between', params: { from: '1', to: '1' } };
    const anyone: GridAxisState = { builder: 'career_games_min', params: { games: '0' } };
    expect(await solveCellSummary(nobody, anyone, 'games_asc')).toEqual({ eligible: 0, emptyAxis: 'row', top: null });
    expect(await solveCellSummary(anyone, nobody, 'games_asc')).toEqual({ eligible: 0, emptyAxis: 'col', top: null });
    expect(await solveCellSummary(nobody, nobody, 'games_asc')).toEqual({ eligible: 0, emptyAxis: 'both', top: null });
    // Two populated axes with nothing in common: a genuine "no player satisfies both".
    const disjoint = await solveCellSummary(
      { builder: 'career_games_min', params: { games: '10' } },
      { builder: 'career_games_max', params: { games: '5' } },
      'games_asc',
    );
    expect(disjoint).toEqual({ eligible: 0, emptyAxis: null, top: null });
    const populated = await solveCellSummary(anyone, anyone, 'games_asc');
    expect(populated.emptyAxis).toBeNull();
    expect(populated.eligible).toBeGreaterThan(0);
  });
});

/**
 * AFLDB-ISSUE-379 D-379-2 -- "drafted" means a verified selection in an eligible draft
 * (National, Rookie, Pre-Season, Mid-Season, Mini-Draft). Pre-Draft and Post-Draft signings
 * answer only the clues that name them. Five committed, namespaced players shaped like the
 * runbook's section 3 reproductions (the club and pick values are the fixture's, not the real
 * players'), on four club organizations, removed afterwards. Linked rows are seeded here
 * because afldb_test links 5 of 6,810 real picks (finding 1), so no live row can prove this.
 */
describe('"drafted" builders count only eligible draft selections (AFLDB-ISSUE-379)', () => {
  const SLUG_PREFIX = 'issue379-draft-fixture-';
  const ids: Record<'fraser' | 'mccartin' | 'rookieOne' | 'preseasonOne' | 'signingOnly' | 'trainingSquad', number> = {
    fraser: 0, mccartin: 0, rookieOne: 0, preseasonOne: 0, signingOnly: 0, trainingSquad: 0,
  };
  let orgA = 0;
  let orgB = 0;
  let orgC = 0;
  let orgD = 0;

  const cleanup = async () => {
    const found = (await sql<{ id: number }[]>`
      SELECT id::int AS id FROM players WHERE slug LIKE ${SLUG_PREFIX + '%'}`).map((r) => r.id);
    if (found.length === 0) return;
    await sql`DELETE FROM draft_picks WHERE player_id = ANY(${found})`;
    await sql`DELETE FROM player_career_stats WHERE player_id = ANY(${found})`;
    await sql`DELETE FROM players WHERE id = ANY(${found})`;
  };

  beforeAll(async () => {
    const existing = await sql`SELECT id FROM players WHERE slug LIKE ${SLUG_PREFIX + '%'}`;
    if (existing.length > 0) throw new Error(`Refusing to run: players.slug ${SLUG_PREFIX}* already exists. Remove it deliberately.`);
    const clubs = await sql<{ id: number; org: number }[]>`
      SELECT DISTINCT ON (organization_id) id::int AS id, organization_id::int AS org
        FROM clubs WHERE organization_id IS NOT NULL ORDER BY organization_id, id LIMIT 4`;
    expect(clubs).toHaveLength(4);
    const [a, b, c, d] = clubs;
    [orgA, orgB, orgC, orgD] = [a.org, b.org, c.org, d.org];
    try {
      for (const key of Object.keys(ids) as (keyof typeof ids)[]) {
        const name = `Issue379 ${key}`;
        const [row] = await sql<{ id: number }[]>`
          INSERT INTO players (display_name, sort_name, search_name, slug)
          VALUES (${name}, ${name}, ${name.toLowerCase()}, ${SLUG_PREFIX + key.toLowerCase()}) RETURNING id::int AS id`;
        ids[key] = row.id;
        await sql`INSERT INTO player_career_stats (player_id, games, clubs_played, seasons_played) VALUES (${row.id}, 0, 0, 0)`;
      }
      const pick = (player: keyof typeof ids, year: number, type: string, kind: string, pickNumber: number | null,
        clubId: number, signingKind: string | null) => sql`
        INSERT INTO draft_picks (draft_year, draft_type, draft_kind, pick_number, player_id, player_name_raw, link_status_value, club_id, signing_kind)
        VALUES (${year}, ${type}, ${kind}, ${pickNumber}, ${ids[player]}, ${'Issue379 ' + player}, 'resolved', ${clubId}, ${signingKind})`;
      // Josh Fraser's shape: National pick 1 for one club, a later Pre-Draft Uncontracted signing for another.
      await pick('fraser', 1999, 'National', 'national', 1, a.id, null);
      await pick('fraser', 2010, 'Pre-Draft', 'pre_draft', null, b.id, 'Uncontracted');
      // Paddy McCartin's shape: National pick 1, then a Post-Draft SSP signing elsewhere.
      await pick('mccartin', 2014, 'National', 'national', 1, c.id, null);
      await pick('mccartin', 2021, 'Post-Draft', 'post_draft', null, b.id, 'SSP');
      // A Rookie Draft pick 1 whose only National selection is pick 40: the kind and the
      // number come from two different rows and must not combine into "National pick 1".
      await pick('rookieOne', 2003, 'National', 'national', 40, d.id, null);
      await pick('rookieOne', 2005, 'Rookie', 'rookie', 1, d.id, null);
      // A Pre-Season Draft pick 1, a Mini-Draft pick and a Mid-Season Draft pick: all drafts.
      await pick('preseasonOne', 2008, 'Pre-Season', 'preseason', 1, a.id, null);
      await pick('preseasonOne', 2011, 'Mini-Draft', 'mini_draft', 2, c.id, null);
      await pick('preseasonOne', 2012, 'Mid-Season', 'midseason', 3, b.id, null);
      // Signing only: a Pre-Draft Zone selection and nothing else.
      await pick('signingOnly', 2001, 'Pre-Draft', 'pre_draft', null, d.id, 'Zone');
      // C3: a numbered Training Squad Selection and nothing else -- not a draft.
      await pick('trainingSquad', 2006, 'Training Squad Selection', 'training_squad_selection', 5, a.id, null);
    } catch (error) {
      await cleanup();
      throw error;
    }
  });

  afterAll(cleanup);

  /** Whether the fixture player satisfies the axis, through the production compiler on the solver's own base relation. */
  const has = async (player: keyof typeof ids, axis: GridAxisState): Promise<boolean> => {
    const rows = await sql<{ id: number }[]>`
      SELECT p.id FROM players p JOIN player_career_stats c ON c.player_id = p.id
       WHERE ${compileAxis(axis)} AND p.id = ${ids[player]}`;
    return rows.length === 1;
  };
  const byClub = (org: number): GridAxisState => ({ builder: 'drafted_by_club', params: { club: String(org) } });
  const neverPlayed = (org: number): GridAxisState => ({ builder: 'drafted_by_club_never_played', params: { club: String(org) } });
  const inYear = (year: number): GridAxisState => ({ builder: 'draft_year_between', params: { from: String(year), to: String(year) } });
  const national = (lo: number, hi: number): GridAxisState => ({ builder: 'national_draft_pick_between', params: { from: String(lo), to: String(hi) } });
  const anyPick = (lo: number, hi: number): GridAxisState => ({ builder: 'draft_pick_between', params: { from: String(lo), to: String(hi) } });

  it('Fraser shape: drafted by the National Draft club, not by the club of a later Pre-Draft signing', async () => {
    expect(await has('fraser', national(1, 1))).toBe(true);
    expect(await has('fraser', byClub(orgA))).toBe(true);
    // The pre_draft row has the club; the national row has the draft. They must not combine.
    expect(await has('fraser', byClub(orgB))).toBe(false);
    expect(await has('fraser', neverPlayed(orgA))).toBe(true);
    expect(await has('fraser', neverPlayed(orgB))).toBe(false);
    expect(await has('fraser', inYear(1999))).toBe(true);
    expect(await has('fraser', inYear(2010))).toBe(false);
  });

  it('McCartin shape: a Post-Draft SSP signing is not a draft by that club or in that year', async () => {
    expect(await has('mccartin', byClub(orgC))).toBe(true);
    expect(await has('mccartin', byClub(orgB))).toBe(false);
    expect(await has('mccartin', neverPlayed(orgB))).toBe(false);
    expect(await has('mccartin', inYear(2014))).toBe(true);
    expect(await has('mccartin', inYear(2021))).toBe(false);
  });

  it('a signing-only player is never "drafted", but answers the clues that name the signing', async () => {
    expect(await has('signingOnly', byClub(orgD))).toBe(false);
    expect(await has('signingOnly', neverPlayed(orgD))).toBe(false);
    expect(await has('signingOnly', inYear(2001))).toBe(false);
    expect(await has('signingOnly', anyPick(1, 100))).toBe(false); // a signing carries no pick number
    expect(await has('signingOnly', { builder: 'draft_type_is', params: { draftType: 'pre_draft' } })).toBe(true);
    expect(await has('signingOnly', { builder: 'recruited_via', params: { signingKind: 'Zone' } })).toBe(true);
    expect(await has('fraser', { builder: 'recruited_via', params: { signingKind: 'Uncontracted' } })).toBe(true);
    expect(await has('mccartin', { builder: 'draft_type_is', params: { draftType: 'post_draft' } })).toBe(true);
    expect(await has('mccartin', { builder: 'recruited_via', params: { signingKind: 'SSP' } })).toBe(true);
  });

  it('Rookie, Pre-Season, Mid-Season and Mini-Draft selections are drafts, but none is a National pick', async () => {
    expect(await has('rookieOne', byClub(orgD))).toBe(true);
    expect(await has('rookieOne', inYear(2005))).toBe(true);
    expect(await has('preseasonOne', byClub(orgA))).toBe(true);
    expect(await has('preseasonOne', byClub(orgB))).toBe(true); // Mid-Season
    expect(await has('preseasonOne', byClub(orgC))).toBe(true); // Mini-Draft
    expect(await has('preseasonOne', inYear(2011))).toBe(true);
    expect(await has('preseasonOne', neverPlayed(orgA))).toBe(true);
    expect(await has('rookieOne', national(1, 1))).toBe(false);
    expect(await has('preseasonOne', national(1, 1))).toBe(false);
    // The Rookie pick 1 and the National pick 40 are separate rows: no "National top 10".
    expect(await has('rookieOne', national(1, 10))).toBe(false);
    expect(await has('rookieOne', national(40, 40))).toBe(true);
    // "Draft pick between (any draft)" is honest about spanning the drafts.
    expect(await has('rookieOne', anyPick(1, 1))).toBe(true);
    expect(await has('preseasonOne', anyPick(1, 1))).toBe(true);
    expect(await has('preseasonOne', anyPick(2, 2))).toBe(true); // Mini-Draft
    expect(await has('preseasonOne', anyPick(3, 3))).toBe(true); // Mid-Season
  });

  it('C1: Pre-draft and Post-draft signings answer when chosen explicitly, by value or legacy label', async () => {
    expect(await has('fraser', { builder: 'draft_type_is', params: { draftType: 'pre_draft' } })).toBe(true);
    expect(await has('fraser', { builder: 'draft_type_is', params: { draftType: 'Pre-Draft' } })).toBe(true);
    expect(await has('mccartin', { builder: 'draft_type_is', params: { draftType: 'Post-Draft' } })).toBe(true);
    expect(await has('fraser', { builder: 'draft_type_is', params: { draftType: 'post_draft' } })).toBe(false);
  });

  it('C3: a Training Squad Selection is not "any draft", not "drafted", but answers its own Draft type', async () => {
    expect(await has('trainingSquad', anyPick(5, 5))).toBe(false);
    expect(await has('trainingSquad', anyPick(1, 100))).toBe(false);
    expect(await has('trainingSquad', national(5, 5))).toBe(false);
    expect(await has('trainingSquad', byClub(orgA))).toBe(false);
    expect(await has('trainingSquad', neverPlayed(orgA))).toBe(false);
    expect(await has('trainingSquad', inYear(2006))).toBe(false);
    expect(await has('trainingSquad', { builder: 'draft_type_is', params: { draftType: 'training_squad_selection' } })).toBe(true);
  });
});
