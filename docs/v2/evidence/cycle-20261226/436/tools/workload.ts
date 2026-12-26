/** AFLDB-ISSUE-436: the fixed workload. Real application query functions; ids are resolved before any timing starts. */
import type postgres from 'postgres';

import { listAdminAccounts } from '@/db/queries/admin-users';
import { listCoachesForAdmin } from '@/db/queries/admin-coaches';
import { runAdvancedSearch } from '@/db/queries/advanced-search';
import { authSql } from '@/db/authClient';
import { getClubCrowdRecords, getClubLeaders, getClubMatchRecords, getClubPlayers, getClubSeasons } from '@/db/queries/clubs';
import { getHeadToHeadPlayerAverages, getHeadToHeadPlayerLeaders, getHeadToHeadSummary, getOrganizationBySlug } from '@/db/queries/club-comparison';
import { createAxisSetCache, solveCellSummary } from '@/db/queries/grid-solver';
import { searchAdminMatches } from '@/db/queries/match-admin';
import { runMatchSearch } from '@/db/queries/match-search';
import { executePlan } from '@/db/queries/nl/execute';
import { buildNlParseContext } from '@/db/queries/nl/resolve';
import { assessOneSource, fetchCandidateEvidence } from '@/db/queries/player-match-candidates';
import { listUnresolvedLinks } from '@/db/queries/player-links';
import { getPlayerClubs, getPlayerMatches, getPlayerSeasons } from '@/db/queries/players';
import { getCareerRecord, getMatchRecord, getSeasonRecord } from '@/db/queries/records';
import { getSeasonRoundLadder } from '@/db/queries/rounds';
import { autocomplete, searchPlayers } from '@/db/queries/search';
import { getSeasonLadder, getSeasonTopStats } from '@/db/queries/seasons';
import { getSeasonMatches } from '@/db/queries/matches';
import type { SourceEvidence } from '@/lib/player-matching/types';
import { parseNlQuestion } from '@/search/nl/parser';
import { validatePlan } from '@/search/nl/plan';

type Sql = postgres.Sql;
export type Item = { id: string; run: () => Promise<unknown> };

const source = (id: number, name: string, raw: string): SourceEvidence => ({
  target: { targetTable: 'award_winners', targetId: id, resolutionEntityType: 'award_winners', resolutionEntityId: id },
  rawName: raw, normalisedName: name, temporal: [], clubId: null, clubOrganizationId: null, clubMatch: 'lineage',
  clubNameRaw: null, resolvedClubs: [], reportedGames: null, reportedGoals: null, context: 'issue 436',
  linkStatus: 'unmatched', uniquenessScope: { kind: 'none' },
});

const NL_QUESTIONS: Record<string, string> = {
  'nl.career': 'players with at least 300 games and no premiership',
  'nl.game': 'most disposals in a game',
  'nl.season': 'most goals in a season',
  'nl.h2h': 'carlton vs collingwood head to head',
  'nl.team': 'biggest winning margin',
};

export async function buildWorkload(sql: Sql): Promise<Item[]> {
  const [club] = await sql<{ id: number }[]>`SELECT id::int AS id FROM clubs WHERE slug = 'carlton'`;
  const [player] = await sql<{ id: number }[]>`
    SELECT player_id::int AS id FROM player_career_stats ORDER BY games DESC, player_id LIMIT 1`;
  const names = await sql<{ n: string; d: string }[]>`
    SELECT n, d FROM (SELECT search_name AS n, display_name AS d, row_number() OVER (ORDER BY search_name, id) AS r
                        FROM players WHERE search_name <> '') x WHERE r % 541 = 1 ORDER BY r LIMIT 24`;
  const sources = names.map((row, i) => source(i + 1, row.n, row.d));
  const orgA = await getOrganizationBySlug('carlton');
  const orgB = await getOrganizationBySlug('collingwood');
  if (!club || !player || !orgA || !orgB || names.length !== 24) throw new Error('workload: reference rows not found');
  const ctx = await buildNlParseContext();
  const match = { clubSlugs: [], outcome: 'any', matchType: 'any', sort: 'date_desc', page: 1, pageSize: 50 };

  const items: Item[] = [
    { id: 'search.player.surname', run: () => searchPlayers('smith') },
    { id: 'search.player.full', run: () => searchPlayers('gary ablett') },
    { id: 'search.player.short', run: () => searchPlayers('jo') },
    { id: 'search.autocomplete', run: () => autocomplete('abl') },
    { id: 'match.one', run: () => assessOneSource(sql, sources[7]) },
    { id: 'match.batch24', run: () => fetchCandidateEvidence(sql, sources) },
    { id: 'club.seasons', run: () => getClubSeasons(club.id) },
    { id: 'club.leaders', run: () => getClubLeaders(club.id) },
    { id: 'club.match_records', run: () => getClubMatchRecords(club.id) },
    { id: 'club.crowds', run: () => getClubCrowdRecords(club.id) },
    { id: 'club.players', run: () => getClubPlayers(club.id) },
    { id: 'player.seasons', run: () => getPlayerSeasons(player.id) },
    { id: 'player.clubs', run: () => getPlayerClubs(player.id) },
    { id: 'player.matches', run: () => getPlayerMatches(player.id, { limit: 50, offset: 0 }) },
    { id: 'records.career', run: () => getCareerRecord('most-games') },
    { id: 'records.match', run: () => getMatchRecord('most-disposals-in-a-game') },
    { id: 'records.season', run: () => getSeasonRecord() },
    { id: 'season.ladder', run: () => getSeasonLadder(2024) },
    { id: 'season.round_ladder', run: () => getSeasonRoundLadder(2024) },
    { id: 'season.matches', run: () => getSeasonMatches(2024) },
    { id: 'season.top_stats', run: () => getSeasonTopStats(2024, 'disposals' as never) },
    { id: 'compare.summary', run: () => getHeadToHeadSummary(orgA.id, orgB.id) },
    { id: 'compare.leaders', run: () => getHeadToHeadPlayerLeaders(orgA.id, orgB.id) },
    { id: 'compare.averages', run: () => getHeadToHeadPlayerAverages(orgA.id, orgB.id) },
    { id: 'grid.club_x_games', run: () => solveCellSummary(
      { builder: 'played_for_club', params: { club: String(club.id) } },
      { builder: 'career_games_min', params: { games: '200' } }, 'games_asc', createAxisSetCache()) },
    { id: 'grid.stat_x_finals', run: () => solveCellSummary(
      { builder: 'single_game_stat_min', params: { stat: 'kicks', x: '20' } },
      { builder: 'never_played_finals', params: {} }, 'games_asc', createAxisSetCache()) },
    { id: 'grid.teammate_x_premier', run: () => solveCellSummary(
      { builder: 'teammate_of', params: { player: String(player.id) } },
      { builder: 'premiership_player', params: {} }, 'games_asc', createAxisSetCache()) },
    { id: 'match_search', run: () => runMatchSearch({ ...match, filters: [{ field: 'margin', min: 100 }] } as never) },
    { id: 'advanced_search', run: () => runAdvancedSearch(
      { filters: [{ field: 'games', min: 100 }, { field: 'goals', min: 200 }], clubSlugs: [], sort: 'goals', page: 1, pageSize: 50 }) },
    { id: 'admin.matches', run: () => searchAdminMatches({ query: 'melb' }) },
    { id: 'admin.coaches', run: () => listCoachesForAdmin({ page: 1, pageSize: 50 }) },
    { id: 'admin.unresolved_links', run: () => listUnresolvedLinks() },
    { id: 'admin.accounts', run: () => listAdminAccounts(authSql as never, { id: 1, role: 'super_admin' }) },
    { id: 'nl.context', run: () => buildNlParseContext() },
  ];
  for (const [id, question] of Object.entries(NL_QUESTIONS)) {
    items.push({ id, run: async () => {
      const parsed = await parseNlQuestion(question, ctx);
      if (!('plan' in parsed)) throw new Error(`${id}: not answerable (${parsed.status})`);
      const plan = validatePlan(parsed.plan);
      if ('error' in plan) throw new Error(`${id}: ${plan.error}`);
      return executePlan(plan);
    } });
  }
  return items;
}
