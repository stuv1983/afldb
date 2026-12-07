import { acceptedBrownlowRowsSql } from './brownlow-readiness';
import 'server-only';

import { cache } from 'react';

import { sql } from '@/db/client';
import { FIRST_LEADERSHIP_SEASON } from '@/db/queries/club-leadership';
import { allOf, containsPattern, rangeConditions } from '@/db/queries/filters';
import { parseStatLine } from '@/lib/jsonb';
import type { FilterValues } from '@/search/table-filters';

/**
 * Awards, honours and captaincies.
 *
 * Two rules run through every query here.
 *
 * A **name is not a link.** `award_winners.player_id` is NULL whenever the
 * source name could not be tied to a player with confidence, and 95 Hall
 * of Fame inductees and 100 pre-1979 All-Australians are state-league
 * figures who have no AFLDB player at all. Those rows are returned with
 * the source spelling and no link, never dropped.
 *
 * A **club is named as it was at the time.** Winner rows carry the club
 * identity of their own season, so a 1980 Charles Sutton Medal reads
 * Footscray even though the source said Western Bulldogs.
 *
 * A **voided record is not a football fact.** Since AFLDB-ISSUE-165 every
 * scan of `award_winners`, `hall_of_fame` and `honour_team_members` here
 * carries `status = 'active'`. `void` means an administrator decided the
 * record should never have existed (a duplicate, a wrong season, the wrong
 * person); the row survives so its audit trail and its `data_overrides`
 * decision survive with it, but the public site must not repeat the
 * assertion. `hall_of_fame.removed_year` is NOT this: an inductee formally
 * removed from the Hall of Fame is a true historical event, the row stays
 * `active`, and it keeps rendering with its "Removed in …" semantics.
 */

export type AwardSummary = {
  id: number;
  slug: string;
  name: string;
  category: string;
  competition: string | null;
  description: string | null;
  firstSeason: number | null;
  lastSeason: number | null;
  clubId: number | null;
  clubName: string | null;
  clubSlug: string | null;
  winnerCount: number;
  seasonCount: number;
};

const AWARD_SUMMARY_COLUMNS = sql`
  a.id, a.slug, a.name, a.category, a.competition, a.description,
  a.first_season AS "firstSeason", a.last_season AS "lastSeason",
  a.club_id AS "clubId", c.name AS "clubName", c.slug AS "clubSlug",
  (SELECT count(*) FROM award_winners w
    WHERE w.award_id = a.id AND w.status = 'active')::int
    AS "winnerCount",
  (SELECT count(DISTINCT w.season) FROM award_winners w
    WHERE w.award_id = a.id AND w.status = 'active')::int
    AS "seasonCount"
`;

export async function listAwards(): Promise<AwardSummary[]> {
  return sql<AwardSummary[]>`
    SELECT ${AWARD_SUMMARY_COLUMNS}
      FROM awards a
      LEFT JOIN clubs c ON c.id = a.club_id
     WHERE a.slug <> 'brownlow-medal'
     ORDER BY a.category, a.name
  `;
}

/**
 * All awards, for a dropdown -- the grid solver's generic "won an
 * award…" builders. Grouped by category (award / club_best_and_fairest /
 * draft_pick / honour_team) so the picker can render an <optgroup>;
 * mirrors getClubOptions() in advanced-search.ts.
 */
export async function getAwardOptions() {
  return sql<{ id: number; name: string; category: string }[]>`
    SELECT id, name, category FROM awards
     ORDER BY category, name
  `;
}

async function fetchAward(slug: string): Promise<AwardSummary | null> {
  const [row] = await sql<AwardSummary[]>`
    SELECT ${AWARD_SUMMARY_COLUMNS}
      FROM awards a
      LEFT JOIN clubs c ON c.id = a.club_id
     WHERE a.slug = ${slug}
       AND a.slug <> 'brownlow-medal'
  `;
  return row ?? null;
}

export type AwardWinnerRow = {
  id: number;
  season: number | null;
  playerId: number | null;
  playerSlug: string | null;
  playerName: string;
  linkStatus: string;
  clubId: number | null;
  clubName: string | null;
  clubSlug: string | null;
  clubNameRaw: string | null;
  votes: string | null;
  position: string | null;
  isCaptain: boolean;
  isViceCaptain: boolean;
  note: string | null;
};

const WINNER_COLUMNS = sql`
  w.id, w.season,
  w.player_id AS "playerId", p.slug AS "playerSlug",
  COALESCE(p.display_name, w.player_name_raw) AS "playerName",
  w.link_status_value::text AS "linkStatus",
  w.club_id AS "clubId", c.name AS "clubName", c.slug AS "clubSlug",
  w.club_name_raw AS "clubNameRaw",
  w.votes, w.position,
  w.is_captain AS "isCaptain", w.is_vice_captain AS "isViceCaptain",
  w.note
`;

// Retained named-medal rows are source evidence, not Brownlow publication.
// Brownlow has its canonical brownlow_season_votes read model and routes.
const CURATED_AWARD_ONLY = sql`NOT EXISTS (
  SELECT 1 FROM awards a WHERE a.id = w.award_id AND a.slug = 'brownlow-medal'
)`;

/** Every winner of one award, most recent first. */
export async function getAwardWinners(awardId: number): Promise<AwardWinnerRow[]> {
  return sql<AwardWinnerRow[]>`
    SELECT ${WINNER_COLUMNS}
      FROM award_winners w
      LEFT JOIN players p ON p.id = w.player_id
      LEFT JOIN clubs c   ON c.id = w.club_id
     WHERE w.award_id = ${awardId} AND w.status = 'active'
       AND ${CURATED_AWARD_ONLY}
     ORDER BY w.season DESC NULLS LAST, w.position NULLS LAST, "playerName"
  `;
}

/** One season of an award — the whole team, for All-Australian. */
export async function getAwardSeason(
  awardId: number,
  season: number,
): Promise<AwardWinnerRow[]> {
  return sql<AwardWinnerRow[]>`
    SELECT ${WINNER_COLUMNS}
      FROM award_winners w
      LEFT JOIN players p ON p.id = w.player_id
      LEFT JOIN clubs c   ON c.id = w.club_id
     WHERE w.award_id = ${awardId} AND w.season = ${season} AND w.status = 'active'
       AND ${CURATED_AWARD_ONLY}
     ORDER BY w.sort_order NULLS LAST,
              w.is_captain DESC, w.position NULLS LAST, "playerName"
  `;
}

export async function getAwardSeasons(awardId: number): Promise<number[]> {
  const rows = await sql<{ season: number }[]>`
    SELECT DISTINCT w.season FROM award_winners w
     WHERE w.award_id = ${awardId} AND w.season IS NOT NULL AND w.status = 'active'
       AND ${CURATED_AWARD_ONLY}
     ORDER BY w.season DESC
  `;
  return rows.map((r) => r.season);
}

/**
 * Players with the most wins of one award.
 *
 * Linked rows are counted by player identity. Unlinked rows — a Sandover
 * or Magarey winner is usually a state-league footballer with no AFLDB
 * player at all — are counted by the source's own spelling WITHIN this
 * one award, where a single consistent source makes name-grouping safe;
 * they return with a null playerId and render unlinked. Dropping them
 * entirely (as this query once did) showed Ian Dargie as the Sandover's
 * only multiple winner while Stephen Michael, Allistair Pickett and Jye
 * Bolton sat unlinked in the same table.
 *
 * A person whose rows are split between linked and unlinked appears
 * twice, undercounted in both halves — honest, visible, and fixed by
 * resolving the unlinked rows in /admin/player-links rather than by
 * guessing a join here.
 */
export async function getAwardLeaders(awardId: number, limit = 50) {
  return sql<{
    playerId: number | null; slug: string | null; displayName: string;
    wins: number; seasons: string;
  }[]>`
    SELECT max(p.id)::int AS "playerId", max(p.slug) AS "slug",
           COALESCE(max(p.display_name), min(w.player_name_raw)) AS "displayName",
           count(*)::int AS wins,
           string_agg(w.season::text, ', ' ORDER BY w.season) AS seasons
      FROM award_winners w
      LEFT JOIN players p
        ON p.id = w.player_id
       AND w.link_status_value IN ('unique','resolved')
     WHERE w.award_id = ${awardId} AND w.status = 'active'
       AND ${CURATED_AWARD_ONLY}
     GROUP BY CASE WHEN p.id IS NOT NULL
                   THEN 'player:' || p.id
                   ELSE 'name:' || lower(w.player_name_raw) END
    HAVING count(*) > 1
     ORDER BY count(*) DESC, min(w.season)
     LIMIT ${limit}
  `;
}

// --- Rising Star nominations ---

export type NominationRow = {
  id: number;
  season: number;
  roundNumber: number | null;
  playerId: number | null;
  playerSlug: string | null;
  playerName: string;
  linkStatus: string;
  clubName: string | null;
  clubSlug: string | null;
  opponentName: string | null;
  opponentSlug: string | null;
  isWinner: boolean;
  isIneligible: boolean;
  ineligibleReason: string | null;
  statLine: Record<string, number> | null;
};

/**
 * As the driver hands the row back, before `stat_line` is decoded.
 *
 * jsonb arrives as raw TEXT on this project's client, so the column is read
 * as `unknown` and passed through `parseStatLine` (src/lib/jsonb.ts) rather
 * than being annotated as the object it is not yet.
 */
type RawNominationRow = Omit<NominationRow, 'statLine'> & { statLine: unknown };

const NOMINATION_COLUMNS = sql`
  n.id, n.season, n.round_number AS "roundNumber",
  n.player_id AS "playerId", p.slug AS "playerSlug",
  COALESCE(p.display_name, n.player_name_raw) AS "playerName",
  n.link_status_value::text AS "linkStatus",
  c.name AS "clubName", c.slug AS "clubSlug",
  o.name AS "opponentName", o.slug AS "opponentSlug",
  n.is_winner AS "isWinner", n.is_ineligible AS "isIneligible",
  n.ineligible_reason AS "ineligibleReason",
  n.stat_line AS "statLine"
`;

export async function getNominationsBySeason(
  awardId: number,
  season: number,
): Promise<NominationRow[]> {
  const rows = await sql<RawNominationRow[]>`
    SELECT ${NOMINATION_COLUMNS}
      FROM award_nominations n
      LEFT JOIN players p ON p.id = n.player_id
      LEFT JOIN clubs c   ON c.id = n.club_id
      LEFT JOIN clubs o   ON o.id = n.opponent_club_id
     WHERE n.award_id = ${awardId} AND n.season = ${season}
     ORDER BY n.round_number NULLS LAST, "playerName"
  `;
  return rows.map((row) => ({ ...row, statLine: parseStatLine(row.statLine) }));
}

/** Season winners, for the award's landing page. */
export async function getNominationWinners(awardId: number): Promise<NominationRow[]> {
  const rows = await sql<RawNominationRow[]>`
    SELECT ${NOMINATION_COLUMNS}
      FROM award_nominations n
      LEFT JOIN players p ON p.id = n.player_id
      LEFT JOIN clubs c   ON c.id = n.club_id
      LEFT JOIN clubs o   ON o.id = n.opponent_club_id
     WHERE n.award_id = ${awardId} AND n.is_winner
     ORDER BY n.season DESC
  `;
  return rows.map((row) => ({ ...row, statLine: parseStatLine(row.statLine) }));
}

export async function getNominationSeasons(awardId: number) {
  return sql<{ season: number; nominations: number; winner: string | null }[]>`
    SELECT n.season,
           count(*)::int AS nominations,
           max(CASE WHEN n.is_winner
                    THEN COALESCE(p.display_name, n.player_name_raw) END) AS winner
      FROM award_nominations n
      LEFT JOIN players p ON p.id = n.player_id
     WHERE n.award_id = ${awardId}
     GROUP BY n.season
     ORDER BY n.season DESC
  `;
}

/** Clubs with the most nominations — a genuine "who develops talent" list. */
export async function getNominationsByClub(awardId: number) {
  return sql<{
    clubId: number; name: string; slug: string;
    nominations: number; winners: number;
  }[]>`
    SELECT o.id AS "clubId", o.name, o.slug,
           count(*)::int AS nominations,
           count(*) FILTER (WHERE n.is_winner)::int AS winners
      FROM award_nominations n
      JOIN clubs cl ON cl.id = n.club_id
      JOIN club_organizations o ON o.id = cl.organization_id
     WHERE n.award_id = ${awardId}
     GROUP BY o.id, o.name, o.slug
     ORDER BY count(*) DESC, o.name
  `;
}

// --- Hall of Fame and honour teams ---

export type HallOfFameRow = {
  id: number;
  name: string;
  playerId: number | null;
  playerSlug: string | null;
  aflwPlayerSlug: string | null;
  linkStatus: string;
  category: string | null;
  inductedYear: number | null;
  isLegend: boolean;
  legendYear: number | null;
  clubNameRaw: string | null;
  state: string | null;
  playingCareer: string | null;
  removedYear: number | null;
};

/** Hall of Fame columns the list may be filtered on. */
export const HALL_OF_FAME_FILTER_COLUMNS: Record<string, string> = {
  inducted: 'h.inducted_year',
};

export type HallOfFameFilters = {
  q?: string;
  category?: string;
  ranges?: FilterValues;
};

export async function listHallOfFame(
  filters: HallOfFameFilters = {},
): Promise<HallOfFameRow[]> {
  const conditions = filters.ranges
    ? rangeConditions(filters.ranges, HALL_OF_FAME_FILTER_COLUMNS)
    : [];
  // Never a caller's choice: a voided induction is not a Hall of Fame fact.
  // A `removed_year` inductee is, and stays here.
  conditions.push(sql`h.status = 'active'`);
  if (filters.q) conditions.push(sql`h.name ILIKE ${containsPattern(filters.q)}`);
  if (filters.category) conditions.push(sql`h.category = ${filters.category}`);
  const where = allOf(conditions);

  return sql<HallOfFameRow[]>`
    SELECT h.id, h.name,
           h.player_id AS "playerId", p.slug AS "playerSlug",
           CASE WHEN h.player_id IS NULL THEN ap.slug ELSE NULL END AS "aflwPlayerSlug",
           h.link_status_value::text AS "linkStatus",
           h.category, h.inducted_year AS "inductedYear",
           h.is_legend AS "isLegend", h.legend_year AS "legendYear",
           h.club_name_raw AS "clubNameRaw", h.state,
           h.playing_career AS "playingCareer",
           h.removed_year AS "removedYear"
      FROM hall_of_fame h
      LEFT JOIN players p ON p.id = h.player_id
      LEFT JOIN (
        SELECT DISTINCT ON (lower(trim(display_name))) slug, display_name
          FROM aflw.players
         ORDER BY lower(trim(display_name)), slug
      ) ap ON lower(trim(ap.display_name)) = lower(trim(h.name))
     WHERE ${where}
     ORDER BY h.inducted_year NULLS LAST, h.name
  `;
}

/** Inductees for one year, for the season page. */
export async function getHallOfFameInductees(year: number): Promise<HallOfFameRow[]> {
  return sql<HallOfFameRow[]>`
    SELECT h.id, h.name,
           h.player_id AS "playerId", p.slug AS "playerSlug",
           CASE WHEN h.player_id IS NULL THEN ap.slug ELSE NULL END AS "aflwPlayerSlug",
           h.link_status_value::text AS "linkStatus",
           h.category, h.inducted_year AS "inductedYear",
           h.is_legend AS "isLegend", h.legend_year AS "legendYear",
           h.club_name_raw AS "clubNameRaw", h.state,
           h.playing_career AS "playingCareer",
           h.removed_year AS "removedYear"
      FROM hall_of_fame h
      LEFT JOIN players p ON p.id = h.player_id
      LEFT JOIN (
        SELECT DISTINCT ON (lower(trim(display_name))) slug, display_name
          FROM aflw.players
         ORDER BY lower(trim(display_name)), slug
      ) ap ON lower(trim(ap.display_name)) = lower(trim(h.name))
     WHERE h.inducted_year = ${year} AND h.status = 'active'
     ORDER BY h.name
  `;
}

export async function getHallOfFameCategories(): Promise<string[]> {
  const rows = await sql<{ category: string }[]>`
    SELECT DISTINCT category FROM hall_of_fame
     WHERE category IS NOT NULL AND status = 'active' ORDER BY category
  `;
  return rows.map((r) => r.category);
}

export type HonourTeamMemberRow = {
  id: number;
  teamName: string;
  playerId: number | null;
  playerSlug: string | null;
  playerName: string;
  linkStatus: string;
  position: string | null;
  role: string | null;
  clubNameRaw: string | null;
  sortOrder: number;
  note: string | null;
};

export async function listHonourTeams() {
  return sql<{ teamName: string; members: number; linked: number }[]>`
    SELECT team_name AS "teamName",
           count(*)::int AS members,
           count(*) FILTER (WHERE player_id IS NOT NULL)::int AS linked
      FROM honour_team_members
     WHERE status = 'active'
     GROUP BY team_name
     ORDER BY team_name
  `;
}

export async function getHonourTeam(teamName: string): Promise<HonourTeamMemberRow[]> {
  return sql<HonourTeamMemberRow[]>`
    SELECT h.id, h.team_name AS "teamName",
           h.player_id AS "playerId", p.slug AS "playerSlug",
           COALESCE(p.display_name, h.player_name_raw) AS "playerName",
           h.link_status_value::text AS "linkStatus",
           h.position, h.role, h.club_name_raw AS "clubNameRaw",
           h.sort_order AS "sortOrder", h.note
      FROM honour_team_members h
      LEFT JOIN players p ON p.id = h.player_id
     WHERE h.team_name = ${teamName} AND h.status = 'active'
     ORDER BY h.sort_order, "playerName"
  `;
}

// --- Per-player and per-club views ---

/** Every honour AFLDB can attribute to one player. */
export async function getPlayerHonours(playerId: number) {
  const [awards, nominations, allAustralian, captaincies, hof, teams, firstKickGoal] = await Promise.all([
    sql<{
      slug: string; name: string; category: string; competition: string | null;
      seasons: string; wins: number;
    }[]>`
      SELECT a.slug, a.name, a.category, a.competition,
             string_agg(w.season::text, ', ' ORDER BY w.season) AS seasons,
             count(*)::int AS wins
        FROM award_winners w
        JOIN awards a ON a.id = w.award_id
       WHERE w.player_id = ${playerId}
         AND w.status = 'active'
         AND w.link_status_value IN ('unique','resolved')
         -- All-Australian gets its own dedicated block below (with captaincy
         -- and squad detail a generic award row can't carry); the Brownlow
         -- Medal has its own dedicated section elsewhere on the page, sourced
         -- from brownlow_season_votes rather than this table (AFLDB-ISSUE-118
         -- §W.4) -- both would otherwise appear twice.
         AND a.slug NOT IN ('all-australian', 'brownlow-medal')
       GROUP BY a.id, a.slug, a.name, a.category, a.competition
       ORDER BY min(w.season)
    `,
    sql<{ season: number; roundNumber: number | null; isWinner: boolean }[]>`
      SELECT n.season, n.round_number AS "roundNumber", n.is_winner AS "isWinner"
        FROM award_nominations n
       WHERE n.player_id = ${playerId}
         AND n.link_status_value IN ('unique','resolved')
       ORDER BY n.season, n.round_number
    `,
    sql<{ season: number; position: string | null; isCaptain: boolean }[]>`
      SELECT w.season, w.position, w.is_captain AS "isCaptain"
        FROM award_winners w
        JOIN awards a ON a.id = w.award_id
       WHERE w.player_id = ${playerId}
         AND a.slug = 'all-australian'
         AND w.status = 'active'
         AND w.link_status_value IN ('unique','resolved')
       ORDER BY w.season
    `,
    // Captaincies, from BOTH sources, with exactly one authority per season
    // (AFLDB-ISSUE-163 §20.3, operator clarification 4, 2026-09-12). Without
    // the canonical half this list would simply STOP at 2026 — a player who
    // captains their club in 2027 would hold no captaincy honour at all — and
    // the fix must not be to write into `captaincies`, whose rows are a curated
    // Wikipedia import keyed on a raw player NAME.
    //
    // The canonical branch renders `role` as the same 'Captain' literal the
    // legacy table stores, so the two halves are one list with one vocabulary
    // and the player page needs no change to render 2027+. VICE-CAPTAINCIES
    // ARE EXCLUDED: a vice-captain who was never captain must never appear as
    // one. DISTINCT by (season, club): a player re-appointed captain later in
    // the same season is two appointments but one captaincy season.
    sql<{ season: number; clubName: string; clubSlug: string; role: string }[]>`
      WITH captaincy_rows AS (
        SELECT cp.season::int AS season, c.name AS "clubName", c.slug AS "clubSlug", cp.role
          FROM captaincies cp
          JOIN clubs c ON c.id = cp.club_id
         WHERE cp.player_id = ${playerId}
           AND cp.link_status_value IN ('unique','resolved')
           AND cp.season < ${FIRST_LEADERSHIP_SEASON}::smallint
        UNION
        SELECT DISTINCT l.season::int AS season, lc.name AS "clubName", lc.slug AS "clubSlug",
               'Captain'::text AS role
          FROM club_leadership l
          JOIN clubs lc ON lc.id = l.club_id
         WHERE l.player_id = ${playerId}
           AND l.role = 'captain'
           AND l.status <> 'void'
           AND l.season >= ${FIRST_LEADERSHIP_SEASON}::smallint
      )
      SELECT * FROM captaincy_rows ORDER BY season
    `,
    sql<{
      inductedYear: number | null; isLegend: boolean; legendYear: number | null;
      category: string | null;
    }[]>`
      SELECT inducted_year AS "inductedYear", is_legend AS "isLegend",
             legend_year AS "legendYear", category
        FROM hall_of_fame
       WHERE player_id = ${playerId}
         AND status = 'active'
         AND link_status_value IN ('unique','resolved')
       LIMIT 1
    `,
    sql<{ teamName: string; position: string | null }[]>`
      SELECT team_name AS "teamName", position
        FROM honour_team_members
       WHERE player_id = ${playerId}
         AND status = 'active'
         AND link_status_value IN ('unique','resolved')
       ORDER BY team_name
    `,
    // A curated achievement (player_achievements, migration 053) rather
    // than an award: no ceremony, no votes, just a recorded feat. Carries
    // `status = 'active'` for the same reason every honours read above does
    // (migration 102, AFLDB-ISSUE-167 §7): a voided record never happened,
    // and the player page is the surface where saying otherwise matters most.
    sql<{
      season: number; roundRaw: string; clubName: string | null; clubSlug: string | null;
      consecutiveGoalKicks: number; noFurtherCareerGoals: boolean; noFurtherCareerKicks: boolean;
      kicklessMatchesBeforeFirstKick: number;
      opponentName: string | null; opponentSlug: string | null;
      matchRoundNumber: number | null;
    }[]>`
      SELECT a.season, a.round_raw AS "roundRaw",
             -- AFLDB's round of the linked match (home-and-away only), shown
             -- beside the source's verbatim round where they differ
             -- (AFLDB-ISSUE-384).
             CASE WHEN m.round_type = 'home_and_away' THEN m.round_number END AS "matchRoundNumber",
             c.name AS "clubName", c.slug AS "clubSlug",
             a.consecutive_goal_kicks AS "consecutiveGoalKicks",
             a.no_further_career_goals AS "noFurtherCareerGoals",
             a.no_further_career_kicks AS "noFurtherCareerKicks",
             a.kickless_matches_before_first_kick AS "kicklessMatchesBeforeFirstKick",
             opp.name AS "opponentName", opp.slug AS "opponentSlug"
        FROM player_achievements a
        LEFT JOIN clubs c ON c.id = a.club_id
        LEFT JOIN matches m ON m.id = a.match_id
        -- The opponent is whichever side of the match the player's club
        -- was not; null when the match or the club never resolved.
        LEFT JOIN clubs opp ON opp.id = CASE
          WHEN m.home_club_id = a.club_id THEN m.away_club_id
          WHEN m.away_club_id = a.club_id THEN m.home_club_id
        END
       WHERE a.player_id = ${playerId}
         AND a.achievement_type = 'first_kick_goal'
         AND a.status = 'active'
         AND a.link_status_value IN ('unique','resolved')
       LIMIT 1
    `,
  ]);

  return {
    awards,
    nominations,
    allAustralian,
    captaincies,
    hallOfFame: hof[0] ?? null,
    honourTeams: teams,
    firstKickGoal: firstKickGoal[0] ?? null,
    total: awards.length + allAustralian.length + captaincies.length
      + teams.length + (hof.length ? 1 : 0) + nominations.length
      + firstKickGoal.length,
  };
}

/**
 * Awards presented by one club, across every era of the club.
 *
 * Scoped by lineage, so the Western Bulldogs page shows the Charles
 * Sutton Medal won under the Footscray name as well.
 */
export async function getClubAwards(clubId: number) {
  return sql<{
    slug: string; name: string; winnerCount: number;
    firstSeason: number | null; lastSeason: number | null;
  }[]>`
    SELECT a.slug, a.name,
           count(w.id)::int AS "winnerCount",
           min(w.season) AS "firstSeason", max(w.season) AS "lastSeason"
      FROM awards a
      JOIN award_winners w ON w.award_id = a.id AND w.status = 'active'
     WHERE a.club_id IN (
             SELECT id FROM clubs
              WHERE organization_id = (SELECT organization_id FROM clubs WHERE id = ${clubId})
           )
        OR w.club_id IN (
             SELECT id FROM clubs
              WHERE organization_id = (SELECT organization_id FROM clubs WHERE id = ${clubId})
           )
     GROUP BY a.id, a.slug, a.name
     ORDER BY count(w.id) DESC, a.name
  `;
}

/** Best-and-fairest winners for a club, newest first. */
export async function getClubBestAndFairest(clubId: number, limit = 20) {
  return sql<{
    id: number;
    season: number | null; playerId: number | null; playerSlug: string | null;
    playerName: string; linkStatus: string; awardName: string; awardSlug: string;
  }[]>`
    SELECT w.id, w.season, w.player_id AS "playerId", p.slug AS "playerSlug",
           COALESCE(p.display_name, w.player_name_raw) AS "playerName",
           w.link_status_value::text AS "linkStatus",
           a.name AS "awardName", a.slug AS "awardSlug"
      FROM award_winners w
      JOIN awards a ON a.id = w.award_id
      LEFT JOIN players p ON p.id = w.player_id
     WHERE a.category = 'club_best_and_fairest'
       AND w.status = 'active'
       AND w.club_id IN (
             SELECT id FROM clubs
              WHERE organization_id = (SELECT organization_id FROM clubs WHERE id = ${clubId})
           )
     ORDER BY w.season DESC
     LIMIT ${limit}
  `;
}

/** Every club's Best & Fairest winner for one season, for the season page. */
export async function getSeasonBestAndFairest(year: number) {
  return sql<{
    id: number; awardName: string; awardSlug: string;
    clubName: string | null; clubSlug: string | null;
    playerId: number | null; playerSlug: string | null;
    playerName: string; linkStatus: string; votes: string | null;
  }[]>`
    SELECT w.id, a.name AS "awardName", a.slug AS "awardSlug",
           c.name AS "clubName", c.slug AS "clubSlug",
           w.player_id AS "playerId", p.slug AS "playerSlug",
           COALESCE(p.display_name, w.player_name_raw) AS "playerName",
           w.link_status_value::text AS "linkStatus", w.votes
      FROM award_winners w
      JOIN awards a ON a.id = w.award_id
      LEFT JOIN players p ON p.id = w.player_id
      LEFT JOIN clubs c   ON c.id = w.club_id
     WHERE a.category = 'club_best_and_fairest' AND w.season = ${year}
       AND w.status = 'active'
     ORDER BY c.name
  `;
}

/**
 * The club's captaincy history, from BOTH sources, with exactly one authority
 * per season (AFLDB-ISSUE-163 §20.3, operator clarification 2, 2026-09-12):
 *
 *     season <  FIRST_LEADERSHIP_SEASON   captaincies      (Wikipedia honours)
 *     season >= FIRST_LEADERSHIP_SEASON   club_leadership  (canonical registry)
 *
 * The boundary is a WHERE clause on each branch, not a de-duplication after the
 * fact: nothing here compares names to decide which of two rows to keep, so a
 * genuine co-captain is never mistaken for a duplicate and a legacy row is
 * never silently outranked. Without the union the page would show a 2027
 * captain in its leadership block and a Captains table ending in 2026 — a
 * visible self-contradiction.
 *
 * Canonical rows are one row per APPOINTMENT, so co-captains are two rows and a
 * mid-season replacement is two rows (the outgoing one carrying "to <date>" in
 * the free-text period slot when the date is known). VOID rows never appear —
 * they were never valid leadership — while ENDED rows do, because they happened.
 * Vice-captains never appear here: this is the captaincy history.
 *
 * A canonical row's `id` is NEGATED so it can never collide with a
 * `captaincies.id` in a React key or an `UnmatchedPlayer` target. It is never
 * an `UnmatchedPlayer` target in practice either: every canonical row has
 * `player_id NOT NULL` and reports `linkStatus = 'unique'`.
 */
export async function getClubCaptains(clubId: number) {
  return sql<{
    id: number;
    season: number; playerId: number | null; playerSlug: string | null;
    playerName: string; linkStatus: string; role: string; period: string | null;
    identityName: string;
  }[]>`
    WITH lineage AS (
      SELECT id FROM clubs
       WHERE organization_id = (SELECT organization_id FROM clubs WHERE id = ${clubId})
    ),
    captain_rows AS (
      SELECT cp.id, cp.season::int AS season, cp.player_id AS "playerId", p.slug AS "playerSlug",
             COALESCE(p.display_name, cp.player_name_raw) AS "playerName",
             cp.link_status_value::text AS "linkStatus",
             cp.role, cp.period, c.name AS "identityName"
        FROM captaincies cp
        JOIN clubs c ON c.id = cp.club_id
        LEFT JOIN players p ON p.id = cp.player_id
       WHERE cp.club_id IN (SELECT id FROM lineage)
         AND cp.season < ${FIRST_LEADERSHIP_SEASON}::smallint
      UNION ALL
      SELECT (-l.id)::int AS id, l.season::int AS season, l.player_id AS "playerId",
             lp.slug AS "playerSlug", lp.display_name AS "playerName",
             'unique'::text AS "linkStatus",
             'Captain'::text AS role,
             CASE WHEN l.status = 'ended' AND l.ended_on IS NOT NULL
                  THEN 'to ' || l.ended_on::text END AS period,
             lc.name AS "identityName"
        FROM club_leadership l
        JOIN clubs lc ON lc.id = l.club_id
        JOIN players lp ON lp.id = l.player_id
       WHERE l.club_id IN (SELECT id FROM lineage)
         AND l.role = 'captain'
         AND l.status <> 'void'
         AND l.season >= ${FIRST_LEADERSHIP_SEASON}::smallint
    )
    SELECT * FROM captain_rows ORDER BY season DESC, role, "playerName"
  `;
}

const CLUB_LINEAGE_IDS = (clubId: number) => sql`
  SELECT id FROM clubs
   WHERE organization_id = (SELECT organization_id FROM clubs WHERE id = ${clubId})
`;

export type ClubBrownlowMedallistRow = {
  season: number;
  playerId: number;
  playerSlug: string;
  playerName: string;
  votes: number;
  /** The name the club traded under that season. */
  identityName: string;
};

/**
 * Brownlow Medallists won while at this club, across every era of it,
 * newest first (AFLDB-ISSUE-149).
 *
 * Starts from real winner rows — `brownlow_season_votes.is_winner`, the
 * authoritative winner flag, never vote rank. The club is the one the
 * player represented that season, resolved by the SAME convention the
 * public H2H club-Brownlow history uses (`brownlowAttribution()` /
 * `getClubBrownlowHistory` in `src/db/queries/club-comparison.ts`, itself
 * following AFLDB-ISSUE-118 §W.4):
 *
 *   - `brownlow_season_votes.club_id` when populated — but it is NULL for
 *     every winner row in the canonical data (all 112 of them), so it is
 *     COALESCEd, never inner-joined;
 *   - otherwise `player_season_stats.primary_club_id` for the player's
 *     season, and only when `club_count = 1`, so the club is a recorded
 *     fact rather than a guess. A winner who genuinely split the season
 *     across two clubs with no explicit `club_id` is left unattributed
 *     and omitted, never forced onto one club. (Read-only evidence shows
 *     all 112 winner rows resolve to exactly one same-season club, so in
 *     the current canonical data this omits nothing.)
 *
 * `career overlap`, `player_clubs` whole-career membership and display
 * name are never used. The resolved season club is filtered to the
 * requested club's organization lineage, so a medal won at another club
 * never appears here. `is_winner` yields one row per co-winner in a tied
 * year. Sourced from `brownlow_season_votes`, not `award_winners`,
 * matching the rest of the site.
 */
export async function getClubBrownlowMedallists(
  clubId: number,
): Promise<ClubBrownlowMedallistRow[]> {
  return sql<ClubBrownlowMedallistRow[]>`
    WITH winners AS (
      SELECT bsv.season,
             bsv.player_id,
             bsv.votes,
             COALESCE(
               bsv.club_id,
               CASE WHEN pss.club_count = 1 THEN pss.primary_club_id END
             ) AS attributed_club_id
        FROM ${sql.unsafe(acceptedBrownlowRowsSql())} bsv
        LEFT JOIN player_season_stats pss
          ON pss.player_id = bsv.player_id AND pss.season = bsv.season
       WHERE bsv.is_winner = true
    )
    SELECT w.season,
           w.player_id AS "playerId", p.slug AS "playerSlug",
           p.display_name AS "playerName",
           w.votes,
           c.name AS "identityName"
      FROM winners w
      JOIN players p ON p.id = w.player_id
      JOIN clubs c   ON c.id = w.attributed_club_id
     WHERE w.attributed_club_id IN (${CLUB_LINEAGE_IDS(clubId)})
     ORDER BY w.season DESC, p.display_name
  `;
}

export type ClubHonourRow = {
  id: number;
  awardSlug: string;
  awardName: string;
  season: number | null;
  playerId: number | null;
  playerSlug: string | null;
  playerName: string;
  linkStatus: string;
  /** The name the club traded under that season, null if unresolved. */
  identityName: string | null;
};

/**
 * National individual honours won while at this club — Coleman, Norm
 * Smith, All-Australian, Rising Star, Leigh Matthews Trophy and the like
 * — across every era of the club, newest first (AFLDB-ISSUE-149).
 *
 * Club attribution is `award_winners.club_id`, the club the player
 * represented in the award season, filtered to the club's lineage: an
 * award won at another club is not shown. Restricted to
 * `awards.category = 'award'` (the national-award family). The Brownlow
 * Medal is excluded here because it has its own section
 * ({@link getClubBrownlowMedallists}); club best-and-fairest awards are a
 * different category with their own section ({@link getClubBestAndFairest}).
 *
 * Unlinked winner rows keep the source spelling and render without a
 * link, the same rule the rest of this module follows.
 *
 * `honour_team_members` (AFL/VFL Team of the Century and similar) is
 * deliberately NOT a source: it carries only `club_name_raw` with no
 * `club_id` and no season, so a member cannot be proven to have earned
 * the honour while at this club. `player_achievements` is empty in the
 * canonical data and contributes nothing.
 */
export async function getClubHonours(clubId: number): Promise<ClubHonourRow[]> {
  return sql<ClubHonourRow[]>`
    SELECT w.id, a.slug AS "awardSlug", a.name AS "awardName", w.season,
           w.player_id AS "playerId", p.slug AS "playerSlug",
           COALESCE(p.display_name, w.player_name_raw) AS "playerName",
           w.link_status_value::text AS "linkStatus",
           c.name AS "identityName"
      FROM award_winners w
      JOIN awards a ON a.id = w.award_id
      LEFT JOIN players p ON p.id = w.player_id
      LEFT JOIN clubs c   ON c.id = w.club_id
     WHERE a.category = 'award'
       AND a.slug <> 'brownlow-medal'
       AND w.status = 'active'
       AND w.club_id IN (${CLUB_LINEAGE_IDS(clubId)})
     ORDER BY w.season DESC NULLS LAST, a.name, "playerName"
  `;
}

/**
 * Deduplicated per request.
 *
 * generateMetadata and the page body both need this row, and neither can
 * hand it to the other — Next calls them separately. Without React's
 * cache() that is two identical queries for every render of an entity
 * page, doubling the cost of the pages a crawler spends most of its time
 * on. Outside a request scope cache() calls straight through, so the
 * import tools and the test suite are unaffected.
 */
export const getAward = cache(fetchAward);
