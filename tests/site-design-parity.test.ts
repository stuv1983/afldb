// tests | Classic versus design presentation parity for the P2 to P6 routes
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
/**
 * AFLDB-ISSUE-388 P2, plan 12.1: presentation parity. Each page's default export is invoked with its query modules,
 * `@/db/client`, `next/navigation`, `@/db/queries/site-settings` and `@/lib/site-design` mocked, and the tree is
 * prerendered with `react-dom/static` (async components). The Classic render is reduced by header position and a
 * whole-text detector; a design render is reduced through `data-ds-table` / `data-ds-row` / `data-ds-col` and
 * `data-not-recorded`. A design must show the same not-recorded set and the same zero set as Classic.
 *
 * The Classic self-test proves the Classic side reproduces each fixture's known null and zero cells. Per-design cases
 * are `it.todo` while a route is still a stub (`tests/site-design-parity/<design>.ts`); the stub contract (one `h1`,
 * the Classic JSON-LD in the same order, the page root id) holds from S1 and stays required.
 *
 * P6 (plan P6 sections 4 and 11): twelve more routes (the AFLW front page, clubs, club, match search, match, players,
 * player, seasons, season, venues, and the static `/about` and `/privacy`). Their Classic side is read by `p6-spec.ts` /
 * `p6-classic.ts`; AFLW values are classified `not-recorded`, `absent`, `aflw-zero`, `signed` or `omitted` (binding table:
 * documentation/plans/PLAN-issue388-p6-parity.md). The Classic self-tests are green; design cases stay `it.todo` until S2.
 *
 * P5 (plan P5 sections 4 and 11): eight more routes (`/search`, qualifying matches, match search, the players index and
 * compare, a match, a venue's match history, the Grid Solver). Their Classic side is read by `p5-spec.ts` through the P4
 * reader; the NL answer subtree, form controls and sort links have their own helpers (`p5-cases.ts`).
 *
 * P3 (plan section 10): ten more routes. Their Classic side is read by the declarative spec in
 * `tests/site-design-parity/p3-spec.ts`; per-design P3 cases stay `it.todo` until S2 flips a route, then run the generic
 * comparison plus `p3Extras` (row order, anchors, Brownlow, notices, text lists, no dash wording, lineage, era grouping).
 */
import { describe, expect, it, vi } from 'vitest';

import { registerCareerStatusCases } from './site-design-parity/career-status-cases';
import { cases as clubArchive } from './site-design-parity/club-archive';
import { cases as footyRecord } from './site-design-parity/footy-record';
import {
  FIXTURES, expectedHeadings, extractClassic, extractDesign, refs, renderRoute,
} from './site-design-parity/harness';
import { ROUTE_IDS, isP3Route, isP4Route, isP5Route, isP6Route, type DesignCases } from './site-design-parity/model';
import { p3Extras, p3TodoTitles, registerP3HelperSelfTests } from './site-design-parity/p3-cases';
import { expectShellTrail } from './site-design-parity/p3-assert';
import { P4_TODO_TITLE, p4Run, registerP4ClassicSelfTests, registerP4HelperSelfTests } from './site-design-parity/p4-cases';
import { expectP4ShellTrail } from './site-design-parity/p4-assert';
import { extractDesignP4 } from './site-design-parity/p4-design';
import { P5_TODO_TITLE, p5Run, registerP5ClassicSelfTests, registerP5HelperSelfTests } from './site-design-parity/p5-cases';
import { expectP5ShellTrail } from './site-design-parity/p5-assert';
import { clientRefCount, nlSection, normaliseNl } from './site-design-parity/p5-classic';
import { P6_TODO_TITLE, p6Run, registerP6ClassicSelfTests, registerP6HelperSelfTests } from './site-design-parity/p6-cases';
import { expectP6ShellTrail, extractDesignP6 } from './site-design-parity/p6-assert';
import { cases as statsDesk } from './site-design-parity/stats-desk';
import { expectTableMarks } from './site-design-parity/table-marks';

vi.mock('@/lib/site-design', async () => {
  const { state } = await import('./site-design-parity/state');
  return { getEffectiveSiteDesign: async () => state.design };
});

// `/` runs one inline overview query through the pool: `sql` answers with the overview row. `/venues/[slug]` runs
// an inline `SELECT ... FROM venues WHERE slug`, answered with the venue row (or none), so the mock reads the query text.
vi.mock('@/db/client', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    sql: async (strings: TemplateStringsArray) => (
      Array.isArray(strings) && strings.join(' ').replace(/\s+/g, ' ').includes('FROM venues WHERE slug')
        ? (state.venueRow ? [state.venueRow] : [])
        : [state.overview]
    ),
  };
});
vi.mock('@/db/authClient', () => ({ authSql: vi.fn() }));

// AFLDB-ISSUE-411: the season page counts its fixtures, the club page reads the club's fixtures and the seasons index
// lists fixture seasons with no season row. These fixtures carry none, so the fixture link, the upcoming-fixtures panel
// and the index's fixture line are absent on both sides; the fixture route, panel and index line have their own parity
// suite (`tests/public-fixtures.test.ts`).
vi.mock('@/db/queries/fixtures', () => ({
  getSeasonFixtureCount: async () => 0,
  getClubFixtures: async () => [],
  getSeasonFixtures: async () => ({ rows: [], recordedOn: null }),
  listFixtureSeasons: async () => [],
  listFixtureSeasonsWithoutSummary: async () => [],
}));

vi.mock('@/db/queries/site-settings', async () => {
  const { state } = await import('./site-design-parity/state');
  return { getSiteSettings: async () => state.settings };
});

// notFound()/permanentRedirect() throw in Next; the throw is what stops a page, so it is reproduced. The client hooks
// are stubbed because client components (search box, opponent selector, table filters) read them.
vi.mock('next/navigation', async () => {
  const { nav } = await import('./site-design-parity/state');
  return {
    notFound: () => { nav.notFound += 1; throw new Error('NEXT_NOT_FOUND'); },
    permanentRedirect: (url: string) => { nav.redirects.push(url); throw new Error('NEXT_REDIRECT'); },
    redirect: (url: string) => { nav.redirects.push(url); throw new Error('NEXT_REDIRECT'); },
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
    usePathname: () => '/',
  };
});

vi.mock('@/app/player-link-suggestion-action', () => ({ submitPlayerLinkSuggestion: vi.fn() }));

vi.mock('@/db/queries/matches', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    getVaultMeetings: async () => state.vault,
    getSeasonMatches: async () => state.seasonMatches,
    // P5 `/matches/[id]`: the page's four reads.
    getMatch: async () => state.matchDetail,
    getMatchPeriods: async () => state.matchPeriods,
    getMatchPlayers: async () => state.matchPlayers,
    listNotableMatchIds: async () => [],
  };
});
vi.mock('@/db/queries/home-records', async () => {
  const { state } = await import('./site-design-parity/state');
  const { getHomeRecordDefinition } = await import('@/lib/home-records');
  return {
    getHomeRecord: async (value: unknown) => ({ definition: getHomeRecordDefinition(value), rows: state.homeRows }),
  };
});

vi.mock('@/db/queries/players', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/players')>()),
    // P5: the compare page resolves two players by id; `/players` lists and the Grid Solver names axis players.
    getPlayer: async (id: number) => (state.player?.id === id ? state.player : state.playerPool[id] ?? null),
    listPlayers: async () => state.playerList,
    getPlayerNames: async () => state.gridNames,
    getPlayerClubs: async () => state.clubs,
    getPlayerSeasons: async () => state.seasons,
    getPlayerBrownlow: async () => state.brownlow,
    getPlayerMatches: async () => state.matches,
    getPlayerFamily: async () => state.family,
    getPlayerCareerStatusInputs: async () => state.careerStatusInputs,
    listMostViewedPlayers: async () => [],
  };
});
vi.mock('@/db/queries/awards', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    getPlayerHonours: async (id: number) => state.honoursById[id] ?? state.honours,
    getAwardOptions: async () => state.gridAwards,
    // P4: `state.awardRow` / `awardMembers` / `awardNominations` are null while a P3 season page owns the shared mock.
    getAward: async (slug: string) => (state.awardRow?.slug === slug ? state.awardRow : { id: slug === 'all-australian' ? 1 : 2, slug }),
    getAwardSeason: async () => state.awardMembers ?? state.allAustralian,
    getNominationsBySeason: async () => state.awardNominations ?? state.risingStarNominations,
    listAwards: async () => state.awardList,
    listHonourTeams: async () => state.honourTeams,
    getAwardLeaders: async () => state.awardLeaders,
    getAwardWinners: async () => state.awardWinners,
    getNominationSeasons: async () => state.nominationSeasons,
    getNominationsByClub: async () => state.nominationClubs,
    getAwardSeasons: async () => state.awardSeasons,
    getHonourTeam: async () => state.honourTeamMembers,
    listHallOfFame: async () => state.hofRows,
    getHallOfFameCategories: async () => state.hofCategories,
    getHallOfFameInductees: async () => state.hallOfFame,
    getSeasonBestAndFairest: async () => state.seasonBestAndFairest,
    getClubBestAndFairest: async () => state.clubBestAndFairest,
    getClubCaptains: async () => state.clubCaptains,
    getClubBrownlowMedallists: async () => state.clubBrownlowMedallists,
    getClubHonours: async () => state.clubHonours,
  };
});
vi.mock('@/db/queries/after-siren', async () => {
  const { state } = await import('./site-design-parity/state');
  return { getPlayerAfterSirenEvents: async () => state.afterSirenEvents, getAfterSirenRecords: async () => state.sirenRecords };
});
vi.mock('@/db/queries/coaches', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    getCoachOptions: async () => state.gridCoaches,
    getCoach: async (id: number) => state.coachIdentity
      ?? { id, displayName: 'Test Player', dob: null, playerId: 900, playerSlug: 'test-player' },
    getPlayerCoachingCareer: async () => state.coachingCareer,
    getCoachCareer: async () => state.coachCareer,
    getClubCoachRecords: async () => state.clubCoachRecords,
    listCoaches: async () => state.coachList,
    getCoachRecordsByGames: async () => state.coachByGames,
    getCoachRecordsByWinPct: async () => state.coachByWinPct,
  };
});
// P4 record, family, achievement and Brownlow reads. Each keeps the module's pure exports (`RECORD_CATEGORIES`, ...).
vi.mock('@/db/queries/records', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/records')>()),
    getCareerRecord: async () => state.recordCareer,
    getMatchRecord: async () => state.recordMatch,
    getSeasonRecord: async () => state.recordSeason,
  };
});
vi.mock('@/db/queries/family-records', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    getFamilyRecords: async () => state.familyRows,
    getFamilyRecordsSummary: async () => state.familySummary,
    getFatherSonRecords: async () => state.fatherSonRows,
    getFatherSonSummary: async () => state.fatherSonSummary,
  };
});
vi.mock('@/db/queries/player-achievements', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/player-achievements')>()),
    getFirstKickGoalSummary: async () => state.fkgSummary,
    getFirstKickGoalHighlights: async () => state.fkgHighlights,
    getFirstKickGoalByClub: async () => state.fkgByClub,
    getFirstKickGoalByDecade: async () => state.fkgByDecade,
    getClubsWithoutFirstKickGoal: async () => state.fkgWithout,
    getFirstKickGoalProvenance: async () => state.fkgProvenance,
    getFirstKickGoalList: async () => state.fkgRows,
  };
});
vi.mock('@/db/queries/brownlow', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/brownlow')>()),
    getBrownlowCareerLeaders: async () => state.brownlowLeaders,
    getBrownlowWinners: async () => state.brownlowWinners,
    getMultipleBrownlowWinners: async () => state.brownlowMultiple,
    getBrownlowSeasonCount: async () => state.brownlowYearRows,
    getPublishedBrownlowSeasons: async () => [],
  };
});
// The coach page resolves `?opponent=` through this helper (a database read); the fixture supplies the answer.
vi.mock('@/lib/coach-opponent-history', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/lib/coach-opponent-history')>()),
    resolveCoachOpponentSelection: async () => state.coachSelection,
  };
});
vi.mock('@/db/queries/club-comparison', async () => {
  const { state } = await import('./site-design-parity/state');
  return { getComparisonOrganizations: async () => state.coachOrganizations };
});

// The draft query module keeps its pure helpers (`isDraftSort`, ...) and replaces only the reads.
vi.mock('@/db/queries/draft', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/draft')>()),
    getDraftCategoryCounts: async () => state.draftCounts,
    getDraftYears: async () => state.draftYears,
    listDraftPicks: async () => ({ rows: state.draftRows, total: state.draftTotal }),
    getPlayerDraftHistory: async () => state.draftHistory,
  };
});
vi.mock('@/db/queries/seasons', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/seasons')>()),
    listSeasons: async () => state.seasonList,
    getSeasonLeagues: async () => state.seasonLeagues,
    getSeason: async () => state.season,
    getSeasonLadder: async () => state.seasonLadder,
    getSeasonGoalkickers: async () => state.seasonGoalkickers,
    getSeasonBrownlow: async () => state.seasonBrownlow,
    getSeasonBounds: async () => state.seasonBounds,
    getSeasonTopStats: async (_year: number, stat: 'marks' | 'kicks' | 'handballs' | 'disposals' | 'tackles') => state.seasonTop[stat],
  };
});
vi.mock('@/db/queries/rounds', async () => {
  const { state } = await import('./site-design-parity/state');
  return { getSeasonRoundLadder: async () => state.roundLadder, getSeasonRoundVotes: async () => state.roundVotes };
});
// `getClub` and the id/identity maps are `cache()`d real exports: the maps derive from `state.allClubs` (the lineage input).
vi.mock('@/db/queries/clubs', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/clubs')>()),
    listClubs: async () => state.allClubs,
    getAllClubsCached: async () => state.allClubs,
    getClubIdBySlugMap: async () => new Map(state.allClubs.map((c) => [c.slug, c.id] as [string, number])),
    getClubIdentityMap: async () => new Map(state.allClubs.map((c) => [c.id, {
      id: c.id, name: c.name, abbreviation: c.abbreviation, firstSeason: c.firstSeason, lastSeason: c.lastSeason,
    }] as const)),
    getClub: async (slug: string) => (state.club?.slug === slug ? state.club : null),
    getClubTotals: async () => state.clubTotals,
    getClubEraTotals: async () => state.clubEraTotals,
    getClubSeasons: async () => state.clubSeasons,
    getClubLeaders: async () => state.clubLeaders,
    getClubGoalkickers: async () => state.clubGoalkickers,
    getClubLineage: async () => state.clubLineage,
    getClubRelations: async () => state.clubRelations,
    getClubPremierships: async () => state.clubPremierships,
    getClubMatchRecords: async () => state.clubMatchRecords,
    getClubCrowdRecords: async () => state.clubCrowdRecords,
    getClubPlayers: async () => state.clubPlayers,
    getClubPremiershipPlayers: async () => state.clubPremiershipPlayers,
  };
});
vi.mock('@/db/queries/club-leadership', async () => {
  const { state } = await import('./site-design-parity/state');
  return { getClubCurrentLeadership: async () => state.clubLeadership };
});
vi.mock('@/db/queries/venues', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/venues')>()),
    listVenues: async () => state.venueList,
    getVenueStates: async () => state.venueStates,
    getVenueOverview: async () => state.venueOverview,
    getVenueClubRecords: async () => state.venueClubRecords,
    getVenueRecords: async () => state.venueRecords,
    getVenuePlayerLeaders: async () => state.venueLeaders,
    getVenueMatches: async () => state.venueMatches,
  };
});
// The compare routes resolve their whole view-model in `./state` (database reads); only the type crosses to the views.
vi.mock('@/app/clubs/compare/state', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    resolveClubComparisonState: async () => state.clubCompare,
    resolveClubComparisonMetadata: async () => ({ title: 'Compare clubs', description: 'Compare two clubs.', path: '/clubs/compare', noindex: false }),
  };
});
vi.mock('@/app/coaches/compare/state', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    resolveCoachCompareState: async () => state.coachCompare,
    resolveCoachCompareMetadata: async () => ({ title: 'Compare coaches', description: 'Compare two coaches.', path: '/coaches/compare', noindex: false }),
  };
});
vi.mock('@/db/queries/advanced-search', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    getClubOptions: async () => state.clubOptions,
    getClubOrganizationOptions: async () => state.gridClubs,
    getVenueOptions: async () => state.gridVenues,
  };
});

// P6: the AFLW query module, answered from the fixture (the real module keeps its filter constants and row types).
vi.mock('@/db/queries/aflw', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  return {
    ...(await importActual<typeof import('@/db/queries/aflw')>()),
    getAflwOverview: async () => state.aflwOverview,
    listAflwSeasons: async () => state.aflwSeasons,
    getAflwSeason: async () => state.aflwSeason,
    getAflwSeasonOptions: async () => state.aflwSeasonOptions,
    getAflwLadder: async () => state.aflwLadder,
    getAflwSeasonMatches: async () => state.aflwSeasonMatches,
    listAflwClubs: async () => state.aflwClubs,
    getAflwClub: async () => state.aflwClub,
    getAflwClubOptions: async () => state.aflwClubOptions,
    getAflwClubSeasons: async () => state.aflwClubSeasons,
    listAflwPlayers: async () => state.aflwPlayers,
    getAflwPlayer: async () => state.aflwPlayer,
    getAflwPlayerSeasons: async () => state.aflwPlayerSeasons,
    getAflwPlayerMatches: async () => state.aflwPlayerMatches,
    getAflwMatch: async () => state.aflwMatch,
    getAflwMatchPlayers: async () => state.aflwMatchPlayers,
    getAflwMatchScoring: async () => state.aflwScoring,
    runAflwMatchSearch: async () => state.aflwMatchSearch,
    listAflwVenues: async () => state.aflwVenues,
    getAflwVaultMeetings: async () => state.aflwVault,
    getAflwLeaders: async () => state.aflwLeaders,
  };
});

// P5: every query export a P5 page calls is answered from the fixture; no real `src/search/` planner runs against a database.
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() }));
vi.mock('@/lib/auth/session', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/auth/session')>()),
  getAdminUser: async () => null,
}));
vi.mock('@/app/search/rate-limit', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    runNlSearchWithRateLimit: async <T,>(search: () => Promise<T>) => (state.searchRateLimited
      ? { status: 'rate_limited' as const }
      : { status: 'ok' as const, value: await search() }),
  };
});
vi.mock('@/db/queries/search', async () => {
  const { state } = await import('./site-design-parity/state');
  return { globalSearch: async () => state.searchResult, aflwOnlySearch: async () => state.aflwResult };
});
vi.mock('@/db/queries/nl/team-match', async () => {
  const { state } = await import('./site-design-parity/state');
  return { answerTeamAggregateDrilldown: async () => ({ rows: state.qmRows, total: state.qmTotal }) };
});
vi.mock('@/search/nl/qualifying-matches-gate', () => ({
  validateQualifyingMatchesRequest: (plan: unknown, club: unknown) => ({ rawPlan: plan, clubParam: club }),
}));
vi.mock('@/db/queries/match-search', async () => {
  const { state } = await import('./site-design-parity/state');
  return { runMatchSearch: async () => state.matchSearch };
});
vi.mock('@/db/queries/player-compare', async () => {
  const { state } = await import('./site-design-parity/state');
  return {
    getBestSingleGame: async (id: number) => state.compareBest[id],
    getPlayerOverlapSummary: async () => state.compareOverlap,
    getHeadToHeadMatches: async () => state.compareH2H,
  };
});
// `solveCellSummary` answers by "<row first param>x<col first param>"; a timeout is the real 57014 the real guard converts.
vi.mock('@/db/queries/grid-solver', async (importActual) => {
  const { state } = await import('./site-design-parity/state');
  const timeout = () => Object.assign(new Error('statement timeout'), { code: '57014' });
  return {
    ...(await importActual<typeof import('@/db/queries/grid-solver')>()),
    createAxisSetCache: () => ({}),
    solveCellSummary: async (row: { params: Record<string, string> }, col: { params: Record<string, string> }) => {
      const answer = state.gridCells[`${Object.values(row.params)[0]}x${Object.values(col.params)[0]}`];
      if (answer === 'timeout') throw timeout();
      if (answer === undefined) throw new Error('no fixture answer for this square');
      return answer;
    },
    solveCellRows: async () => {
      if (state.gridRows === 'timeout') throw timeout();
      return state.gridRows;
    },
  };
});

describe('Classic self-test: the Classic render reproduces each fixture\'s known null and zero sets (plan 12.1)', () => {
  for (const fixture of FIXTURES) {
    it(`${fixture.route} / ${fixture.key}`, async () => {
      const classic = extractClassic(await renderRoute(fixture, 'classic'), fixture);

      expect(refs(classic.cells, 'null')).toEqual(fixture.expected.nulls);
      expect(refs(classic.cells, 'zero')).toEqual(fixture.expected.zeros);
      expect(classic.brownlow).toEqual(fixture.brownlowText);
      expect(classic.h1).toHaveLength(fixture.h1Count ?? 1);
      for (const heading of fixture.headings) expect(classic.headings, heading).toContain(heading);
      // P3: the extra Classic facts a fixture declares (row order, anchors, notices) are read back from Classic itself.
      for (const [table, order] of Object.entries(fixture.expectedOrder ?? {})) expect(classic.order[`|${table}`], `order ${table}`).toEqual(order);
      for (const anchor of fixture.anchors ?? []) expect(classic.anchors, anchor).toContain(anchor);
      for (const notice of fixture.notices ?? []) expect(classic.notices.some((n) => n.includes(notice)), notice).toBe(true);
      // A fixture holding statistics must hold both kinds, or the comparison below proves nothing.
      if (fixture.expected.nulls.length + fixture.expected.zeros.length > 0) {
        if (!fixture.countsOnly) expect(fixture.expected.nulls.length).toBeGreaterThan(0);
        expect(fixture.expected.zeros.length).toBeGreaterThan(0);
      }
    });
  }

  it('reads the zero-versus-null rule from the whole cell text', () => {
    const profile = FIXTURES.find((f) => f.route === 'player-profile' && f.key === 'full')!;
    expect(profile.expected.zeros).toContain('seasons|1990|goals');
    expect(profile.expected.nulls).toContain('seasons|1990|marks');
    expect(profile.expected.nulls).not.toContain('seasons|1990|goals');
  });

  it('reads a design render through the hook contract, per variant, with Brownlow kept apart', () => {
    const cell = (col: string, inner: string) => `<td data-ds-col="${col}">${inner}</td>`;
    const notRecorded = '<span data-not-recorded=""><span aria-hidden="true">n/r</span><span class="visually-hidden">not recorded</span></span>';
    const html = '<div data-ds-page="player-profile"><h1>A &amp; B</h1>'
      + ['table', 'cards'].map((variant) => `<div data-ds-variant="${variant}" data-ds-table="seasons">`
        + `<div data-ds-row="1990">${cell('goals', notRecorded)}${cell('behinds', '0')}${cell('disposals', '12')}`
        + `${cell('brownlowVotes', 'No medal')}</div></div>`).join('')
      + '</div>';
    const read = extractDesign(html);

    expect(read.h1).toEqual(['A & B']);
    expect(read.pageIds).toEqual(['player-profile']);
    expect(refs(read.cells, 'null', 'table')).toEqual(['seasons|1990|goals']);
    expect(refs(read.cells, 'zero', 'cards')).toEqual(['seasons|1990|behinds']);
    expect(refs(read.cells, 'null')).toHaveLength(2);
    expect(read.brownlow['seasons|1990']).toBe('No medal');
    expect(read.brownlowMarked).toEqual([]);
  });
});

const DESIGNS: DesignCases[] = [footyRecord, statsDesk, clubArchive];

registerP3HelperSelfTests();
registerP4HelperSelfTests();
registerP4ClassicSelfTests();
registerP5HelperSelfTests();
registerP5ClassicSelfTests();
registerP6HelperSelfTests();
registerP6ClassicSelfTests();
registerCareerStatusCases(DESIGNS.map((d) => d.design));

describe('P5 clientRef reader (F-S4a-06): only real input elements count', () => {
  const script = '<script>var f = document.querySelector(\'input[name="clientRef"]\');</script>';
  const input = '<input type="hidden" name="clientRef" value="u-1">';
  const section = `<section class="section"><h2>Headline</h2><form>${input}</form></section>`;

  it('the inline script selector text is not counted and does not locate the NL section', () => {
    expect(clientRefCount(`<main>${script}<p>no answer</p></main>`)).toBe(0);
    expect(nlSection(`<main>${script}<p>no answer</p></main>`)).toBeNull();
    expect(clientRefCount(`<main>${script}${section}</main>`)).toBe(1);
    expect(nlSection(`<main><section class="section"><h2>Other</h2></section>${script}${section}</main>`)).toBe(section);
  });

  it('a real input is still counted, so a stray or duplicated clientRef input is still caught', () => {
    expect(clientRefCount(`<main>${section}</main>`)).toBe(1);
    expect(clientRefCount(`<main>${section}${input}</main>`)).toBe(2);
  });

  it('F-S4a2-02: the per-build server-action id is masked, any other difference survives', () => {
    const a = '<section class="section"><input name="$ACTION_ID_0a1b2c"><p>x</p></section>';
    const b = '<section class="section"><input name="$ACTION_ID_ffee99"><p>x</p></section>';
    expect(normaliseNl(a)).toBe(normaliseNl(b));
    expect(normaliseNl(a)).not.toBe(normaliseNl(b.replace('<p>x</p>', '<p>y</p>')));
  });
});

describe('design stub contract: one h1, the Classic JSON-LD in order, the page root (plan I-4, 12.1)', () => {
  for (const { design } of DESIGNS) {
    for (const fixture of FIXTURES) {
      it(`${design} / ${fixture.route} / ${fixture.key}`, async () => {
        const classic = extractClassic(await renderRoute(fixture, 'classic'), fixture);
        const rendered = extractDesign(await renderRoute(fixture, design));

        expect(rendered.pageIds).toEqual([fixture.route]);
        expect(rendered.h1).toEqual(classic.h1);
        expect(rendered.jsonLd).toEqual(classic.jsonLd);
        expect(rendered.brownlowMarked).toEqual([]);
        if (isP3Route(fixture.route)) expectShellTrail(rendered, fixture.route, design);
        if (isP4Route(fixture.route)) expectP4ShellTrail(rendered, fixture.route, design);
        if (isP5Route(fixture.route)) expectP5ShellTrail(rendered, fixture.route, design);
        if (isP6Route(fixture.route)) expectP6ShellTrail(rendered, fixture.route, design);
      });
    }
  }
});

// AFLDB-ISSUE-435: the design CSS reads a table's shape from marks on its <table>, never from its rows with `:has()`.
describe('design table marks agree with the rows (AFLDB-ISSUE-435)', () => {
  for (const { design } of DESIGNS) {
    it(`${design}: every table of every fixture route`, async () => {
      let checked = 0;
      for (const fixture of FIXTURES) checked += expectTableMarks(await renderRoute(fixture, design));
      expect(checked, 'design tables rendered').toBeGreaterThan(50);
    }, 60_000);
  }
});

for (const { design, routes } of DESIGNS) {
  describe(`design parity with Classic: ${design}`, () => {
    for (const route of ROUTE_IDS) {
      const declared = routes[route];
      if (declared === 'todo' && isP4Route(route)) {
        it.todo(`${route}: ${P4_TODO_TITLE}`);
        continue;
      }
      if (declared === 'todo' && isP5Route(route)) {
        it.todo(`${route}: ${P5_TODO_TITLE}`);
        continue;
      }
      if (declared === 'todo' && isP6Route(route)) {
        it.todo(`${route}: ${P6_TODO_TITLE}`);
        continue;
      }
      if (declared === 'todo') {
        it.todo(`${route}: statistic cells, Brownlow text, section headings equal Classic`);
        if (isP3Route(route)) for (const title of p3TodoTitles(route)) it.todo(`${route}: ${title}`);
        continue;
      }
      for (const fixture of FIXTURES.filter((f) => f.route === route)) {
        it(`${route} / ${fixture.key}`, async () => {
          const classicHtml = await renderRoute(fixture, 'classic');
          const classic = extractClassic(classicHtml, fixture);
          const html = await renderRoute(fixture, design);
          if (isP6Route(route)) return p6Run(design, fixture, classic, extractDesignP6(html), classicHtml, html, declared);
          if (isP5Route(route)) return p5Run(design, fixture, classic, extractDesignP4(html), classicHtml, html, declared);
          if (isP4Route(route)) return p4Run(design, fixture, classic, extractDesignP4(html), html, declared);
          const rendered = extractDesign(html);

          const variants = [...new Set(rendered.cells.map((c) => c.variant))].sort();
          if (!declared.variants) {
            expect(variants).toEqual(variants.length ? [''] : []);
            for (const variant of variants.length ? variants : ['']) {
              expect(refs(rendered.cells, 'null', variant), `not recorded (${variant || 'table'})`).toEqual(refs(classic.cells, 'null'));
              expect(refs(rendered.cells, 'zero', variant), `zero (${variant || 'table'})`).toEqual(refs(classic.cells, 'zero'));
            }
          } else {
            // Per-table variants (orchestrator fix of S2-D F-D01, plan 12.1 "variants counted separately"): only some
            // tables (e.g. Club Archive's season record) carry variants; the others sit in the '' group. Each group is
            // compared with Classic restricted to the tables that group renders, and together the groups must cover
            // every Classic table. Every declared variant must render whenever Classic has cells in a variant table.
            const named = variants.filter((v) => v !== '');
            expect(named.every((v) => declared.variants!.includes(v)), `undeclared variant in ${named}`).toBe(true);
            const variantTables = new Set(rendered.cells.filter((c) => c.variant !== '').map((c) => c.table));
            const classicTables = new Set(classic.cells.map((c) => c.table));
            if ([...variantTables].some((t) => classicTables.has(t)) || named.length > 0) {
              expect(named.sort()).toEqual([...declared.variants].sort());
            }
            const covered = new Set<string>();
            for (const variant of variants) {
              const tables = new Set(rendered.cells.filter((c) => c.variant === variant).map((c) => c.table));
              tables.forEach((t) => covered.add(t));
              const only = (r: string[]) => r.filter((ref) => tables.has(ref.split('|')[0]));
              expect(refs(rendered.cells, 'null', variant), `not recorded (${variant || 'plain'})`).toEqual(only(refs(classic.cells, 'null')));
              expect(refs(rendered.cells, 'zero', variant), `zero (${variant || 'plain'})`).toEqual(only(refs(classic.cells, 'zero')));
            }
            expect([...classicTables].filter((t) => !covered.has(t)), 'Classic tables the design does not render').toEqual([]);
          }
          for (const [key, text] of Object.entries(classic.brownlow)) {
            expect(rendered.brownlow[key], `Brownlow text ${key}`).toBe(text);
          }
          for (const heading of expectedHeadings(classic.headings, declared)) {
            expect(rendered.headings, heading).toContain(heading);
          }
          if (isP3Route(route)) p3Extras(design, fixture, classic, rendered, html, declared);
        });
      }
    }
  });
}
