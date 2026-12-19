// tests | Awards hall of fame and honour team fixtures for P4 parity
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { AwardSummary, AwardWinnerRow, HallOfFameRow, HonourTeamMemberRow, NominationRow } from '@/db/queries/awards';
import { honourTeamSlug } from '@/lib/slugs';

import { expectedFrom } from './fixtures-player';
import { setP4 } from './fixtures-records';
import type { Fixture } from './model';

const slug = (name: string): string => name.toLowerCase().replace(/ /g, '-');
const player = (name: string, id: number): string => `/players/${slug(name)}-${id}`;
const award = (id: number, key: string, name: string, category: string, over: Partial<AwardSummary> = {}): AwardSummary => ({
  id, slug: key, name, category, competition: null, description: null, firstSeason: 1990, lastSeason: 2020, clubId: null, clubName: null, clubSlug: null,
  winnerCount: 10, seasonCount: 5, ...over,
});
const win = (id: number, season: number | null, name: string, over: Partial<AwardWinnerRow> = {}): AwardWinnerRow => ({
  id, season, playerId: id + 80, playerSlug: slug(name), playerName: name, linkStatus: 'unique', clubId: 1, clubName: 'Carlton', clubSlug: 'carlton', clubNameRaw: null,
  votes: null, position: null, isCaptain: false, isViceCaptain: false, note: null, ...over,
});
const UNLINKED: Partial<AwardWinnerRow> = { playerId: null, playerSlug: null, linkStatus: 'unmatched', clubId: null, clubName: null, clubSlug: null, clubNameRaw: 'Subiaco' };
const awardProps = (key: string, query: Record<string, string> = {}) => () => ({ params: Promise.resolve({ slug: key }), searchParams: Promise.resolve(query) });

// --- /awards ---------------------------------------------------------------------------------------------------
const AWARDS: AwardSummary[] = [
  award(1, '22-under-22-team', '22 Under 22 Team', 'honour_team', { firstSeason: 2008, lastSeason: 2024, winnerCount: 374, seasonCount: 17 }),
  award(2, 'all-australian', 'All-Australian Team', 'honour_team', { firstSeason: 1991, lastSeason: 2024, winnerCount: 600, seasonCount: 34 }),
  award(3, 'rising-star', 'Rising Star', 'award', { competition: 'AFL', firstSeason: 1993, lastSeason: 2024, winnerCount: 32, seasonCount: 32 }),
  award(4, 'coleman-medal', 'Coleman Medal', 'award', { competition: 'AFL', winnerCount: 0, seasonCount: 0 }),
  award(5, 'empty-award', 'Empty Award', 'award', { firstSeason: null, lastSeason: null, winnerCount: 0, seasonCount: 0 }),
  award(6, 'carlton-bf', 'Charlie Gardiner Medal', 'club_best_and_fairest', { clubId: 1, clubName: 'Carlton', clubSlug: 'carlton', firstSeason: 1946, lastSeason: 2024, winnerCount: 79 }),
];
const TEAMS = [{ teamName: 'Team of the Century', members: 22, linked: 20 }, { teamName: 'Indigenous Team of the Century', members: 22, linked: 0 }];
const U22_LEADERS = [
  { playerId: 71, slug: 'tom-teen', displayName: 'Tom Teen', wins: 3, seasons: '2010, 2011, 2012' },
  { playerId: null, slug: null, displayName: 'Unlinked Teen', wins: 2, seasons: '2010, 2012' },
];
/** Raw order is oldest first; Classic sorts by season descending. */
const U22_WINNERS: AwardWinnerRow[] = [
  win(1, 2010, 'Tom Teen', { playerId: 71, position: 'FB', isCaptain: true }),
  win(2, 2012, 'Unlinked Teen', { ...UNLINKED, position: 'HB', isViceCaptain: true }),
  win(3, 2011, 'Tom Teen', { playerId: 71, position: 'C' }),
];
export const AWARDS_INDEX_FULL: Fixture = {
  route: 'awards-index', key: 'full', note: 'the representative-team list arrives with 22 Under 22 first (Classic puts All-Australian first), an award with no seasons, teams, 22 Under 22 tables',
  apply: () => setP4({ awardList: AWARDS, honourTeams: TEAMS, awardLeaders: U22_LEADERS, awardWinners: U22_WINNERS }), props: () => ({}),
  expected: { nulls: [], zeros: [] }, brownlowText: {},
  headings: ['Brownlow Medal', 'Representative teams', 'Competition awards', 'Club best-and-fairest', 'Hall of Fame', 'Teams of the century', '22 Under 22 Selections', 'Elsewhere in AFLDB'],
  notices: ['Where a source named a player AFLDB cannot identify with confidence'],
  expectedOrder: {
    'brownlow-card': ['brownlow'], 'awards-honour_team': ['all-australian', '22-under-22-team'], 'awards-award': ['rising-star', 'coleman-medal', 'empty-award'],
    'awards-club_best_and_fairest': ['carlton-bf'], 'hall-of-fame-card': ['hall-of-fame'], 'honour-teams': TEAMS.map((t) => honourTeamSlug(t.teamName)),
    elsewhere: ['brownlow', 'clubs'], 'under22-leaders': ['71', 'Unlinked Teen'],
    'under22-winners': ['2012-unlinked-teen', '2011-tom-teen', '2010-tom-teen'],
  },
  p4: {
    jsonLd: 0, rowIds: { 'under22-winners': ['2012-unlinked-teen', '2011-tom-teen', '2010-tom-teen'] },
    texts: { 'under22-winners|2012-unlinked-teen|roles': '(vc)', 'under22-winners|2010-tom-teen|roles': '(c)', 'under22-winners|2011-tom-teen|roles': '', 'under22-leaders|71|seasons': '2010, 2011, 2012' },
    links: { 'awards-award|empty-award': ['/awards/empty-award'], 'brownlow-card|brownlow': ['/brownlow'], 'under22-winners|2012-unlinked-teen': [], 'under22-leaders|71': [player('Tom Teen', 71)] },
  },
};
export const AWARDS_INDEX_BARE: Fixture = {
  route: 'awards-index', key: 'bare', note: 'no representative teams, no teams of the century and no 22 Under 22 award',
  apply: () => setP4({ awardList: [AWARDS[3]], honourTeams: [] }), props: () => ({}),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['Brownlow Medal', 'Competition awards', 'Hall of Fame', 'Elsewhere in AFLDB'],
  expectedOrder: { 'awards-award': ['coleman-medal'] }, p4: { jsonLd: 0 },
};

// --- /awards/[slug] --------------------------------------------------------------------------------------------
const VOTED: AwardWinnerRow[] = [
  win(1, 2020, 'Ann Winner', { votes: '35' }),
  win(2, 2019, 'Bob Unlinked', { ...UNLINKED, votes: null }),
  win(3, null, 'Cy Seasonless', { votes: '12' }),
  win(4, 2018, 'Di Zero', { votes: '0' }),
];
const VOTES_AWARD = award(7, 'votes-medal', 'Votes Medal', 'award', { competition: 'AFL', winnerCount: 4, seasonCount: 3 });
export const AWARD_VOTES: Fixture = {
  route: 'award', key: 'winners-votes', note: 'votes on some winners, a null on another, a "0" text, an unlinked winner, a winner with no season (sorted last)',
  apply: () => setP4({ awardRow: VOTES_AWARD, awardWinners: VOTED }), props: awardProps('votes-medal'),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['Every winner'], anchors: ['winners'],
  notices: ['1 of these 4 entries name a player AFLDB could not identify with confidence'],
  expectedOrder: { winners: ['1', '2', '4', '3'] },
  p4: {
    jsonLd: 1, noAflDbRound: true, rowIds: { winners: ['1', '2', '4', '3'] },
    texts: { 'winners|1|votes': '35', 'winners|2|votes': '—', 'winners|4|votes': '0', 'winners|3|season': '—', 'winners|2|club': 'Subiaco', 'winners|2|player': 'Bob Unlinked' },
    links: { 'winners|2': ['/seasons/2019'], 'winners|1': ['/clubs/carlton', player('Ann Winner', 81), '/seasons/2020'] },
  },
};
export const AWARD_NO_VOTES: Fixture = {
  route: 'award', key: 'winners-no-votes', note: 'no winner carries a count, so the votes column is absent altogether',
  apply: () => setP4({ awardRow: { ...VOTES_AWARD, winnerCount: 2 }, awardWinners: [win(1, 2020, 'Ann Winner'), win(2, 2019, 'Bea Winner')] }), props: awardProps('votes-medal'),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['Every winner'], anchors: ['winners'], expectedOrder: { winners: ['1', '2'] },
  p4: { jsonLd: 1, rowIds: { winners: ['1', '2'] }, texts: { 'winners|1|club': 'Carlton' } },
};
export const AWARD_EMPTY: Fixture = {
  route: 'award', key: 'filtered-empty', note: 'a name filter that matches no winner',
  apply: () => setP4({ awardRow: VOTES_AWARD, awardWinners: VOTED }), props: awardProps('votes-medal', { q: 'zzzz' }),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['Every winner', 'No winners match those filters'], anchors: ['winners'],
  notices: ['Try clearing the club or widening the season range.'], p4: { jsonLd: 1, noAflDbRound: true },
};
const RISING = award(3, 'rising-star', 'Rising Star', 'award', { competition: 'AFL', firstSeason: 1993, lastSeason: 2024, winnerCount: 2, seasonCount: 3 });
const NOM_SEASONS = [{ season: 2022, nominations: 0, winner: null }, { season: 2024, nominations: 24, winner: 'Zed Rookie' }, { season: 2023, nominations: 23, winner: 'Yan Rookie' }];
export const AWARD_RISING: Fixture = {
  route: 'award', key: 'rising-star', note: 'nominations by season (a season with none and no winner), multiple winners (one unlinked), nominations by club (zero winners), every winner',
  apply: () => setP4({
    awardRow: RISING, awardWinners: [win(1, 2024, 'Zed Rookie'), win(2, 2023, 'Yan Rookie')], nominationSeasons: NOM_SEASONS,
    nominationClubs: [{ clubId: 1, name: 'Carlton', slug: 'carlton', nominations: 9, winners: 0 }],
    awardLeaders: [{ playerId: 91, slug: 'dup-star', displayName: 'Dup Star', wins: 2, seasons: '2001, 2005' }, { playerId: null, slug: null, displayName: 'Name Only', wins: 2, seasons: '1999, 2003' }],
  }),
  props: awardProps('rising-star'),
  expected: expectedFrom([
    { table: 'nominations-by-season', rows: NOM_SEASONS.map((s) => ({ id: String(s.season), values: s })), cols: ['nominations'] },
    { table: 'nominations-by-club', rows: [{ id: 'carlton', values: { nominations: 9, winners: 0 } }], cols: ['nominations', 'winners'] },
    { table: 'multiple-winners', rows: [{ id: '91', values: { wins: 2 } }, { id: 'Name Only', values: { wins: 2 } }], cols: ['wins'] },
  ]), countsOnly: true,
  brownlowText: {}, headings: ['Nominations by season', 'Multiple winners', 'Nominations by club', 'Every winner'], anchors: ['winners'],
  expectedOrder: { 'nominations-by-season': ['2024', '2023', '2022'], 'multiple-winners': ['91', 'Name Only'], 'nominations-by-club': ['carlton'], winners: ['1', '2'] },
  p4: {
    jsonLd: 1, rowIds: { winners: ['1', '2'] },
    texts: { 'nominations-by-season|2022|winner': '—', 'nominations-by-season|2024|winner': 'Zed Rookie', 'multiple-winners|Name Only|seasons': '1999, 2003' },
    links: {
      'nominations-by-season|2024': ['/awards/rising-star/2024'], 'multiple-winners|Name Only': [], 'multiple-winners|91': [player('Dup Star', 91)],
      'nominations-by-club|carlton': ['/clubs/carlton'],
    },
  },
};
const TEAM = award(2, 'all-australian', 'All-Australian Team', 'honour_team', { firstSeason: 2022, lastSeason: 2024, winnerCount: 4, seasonCount: 3 });
const TEAM_WINNERS: AwardWinnerRow[] = [
  win(1, 2024, 'Ann Captain', { isCaptain: true, position: 'FB' }), win(2, 2024, 'Bob Back', { position: 'HB' }),
  win(3, 2023, 'Cy Nocaptain', { position: 'C' }), win(4, 2022, 'Unlinked Captain', { ...UNLINKED, isCaptain: true, position: 'FB' }),
];
export const AWARD_TEAM: Fixture = {
  route: 'award', key: 'team', note: 'a representative team: teams by season with a captain, none, and an unlinked captain; no winner list and no filter',
  apply: () => setP4({ awardRow: TEAM, awardWinners: TEAM_WINNERS }), props: awardProps('all-australian'),
  expected: expectedFrom([{ table: 'teams-by-season', rows: [{ id: '2024', values: { selected: 2 } }, { id: '2023', values: { selected: 1 } }, { id: '2022', values: { selected: 1 } }], cols: ['selected'] }]),
  countsOnly: true, brownlowText: {}, headings: ['Teams by season'], expectedOrder: { 'teams-by-season': ['2024', '2023', '2022'] },
  p4: {
    jsonLd: 1,
    texts: { 'teams-by-season|2023|captain': '—', 'teams-by-season|2022|captain': 'Unlinked Captain', 'teams-by-season|2024|captain': 'Ann Captain' },
    links: { 'teams-by-season|2022': ['/awards/all-australian/2022'], 'teams-by-season|2024': ['/awards/all-australian/2024', player('Ann Captain', 81)] },
  },
};

// --- /awards/[slug]/[season] -----------------------------------------------------------------------------------
const seasonProps = (key: string, season: string) => () => ({ params: Promise.resolve({ slug: key, season }) });
const MEMBERS: AwardWinnerRow[] = [
  win(1, 2023, 'Ann Captain', { isCaptain: true, position: 'FB' }),
  win(2, 2023, 'Bob Vice', { isViceCaptain: true, position: null }),
  win(3, 2023, 'Cy Unlinked', { ...UNLINKED, position: 'HB', note: 'Selected as emergency' }),
];
export const SEASON_TEAM: Fixture = {
  route: 'award-season', key: 'team-members', note: 'positions (one absent), captain and vice-captain, an unlinked member with a raw club and a note; both pager neighbours',
  apply: () => setP4({ awardRow: TEAM, awardMembers: MEMBERS, awardSeasons: [2024, 2023, 2022] }), props: seasonProps('all-australian', '2023'),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: [], expectedOrder: { members: ['1', '2', '3'], pager: ['seasons'] },
  p4: {
    jsonLd: 1, noAflDbRound: true, rowIds: { members: ['1', '2', '3'] },
    texts: {
      'members|1|position': 'FB', 'members|2|position': '—', 'members|1|roles': '(c)', 'members|2|roles': '(vc)', 'members|3|club': 'Subiaco',
      'members|3|note': 'Selected as emergency', 'members|1|note': '', 'members|3|player': 'Cy Unlinked',
    },
    links: { 'members|3': [], 'pager|seasons': ['/awards/all-australian', '/awards/all-australian/2022', '/awards/all-australian/2024'] },
  },
};
const nom = (id: number, round: number | null, name: string, over: Partial<NominationRow> = {}): NominationRow => ({
  id, season: 2024, roundNumber: round, playerId: id + 90, playerSlug: slug(name), playerName: name, linkStatus: 'unique', clubName: 'Carlton', clubSlug: 'carlton',
  opponentName: 'Collingwood', opponentSlug: 'collingwood', isWinner: false, isIneligible: false, ineligibleReason: null, statLine: null, ...over,
});
/** Raw order puts the null-round nomination first; Classic sorts by round ascending with the null last. */
const NOMS: NominationRow[] = [
  nom(3, null, 'Cal Ineligible', { isIneligible: true, ineligibleReason: 'Over the age limit', statLine: { disposals: 18, kicks: 10 } }),
  nom(1, 3, 'Zed Rookie', { isWinner: true, statLine: { disposals: 25, kicks: 15, handballs: 10, marks: 0, tackles: 4, goals: 2, behinds: 1 } }),
  nom(2, 7, 'Unlinked Rookie', { playerId: null, playerSlug: null, linkStatus: 'unmatched', clubName: null, clubSlug: null, opponentName: null, opponentSlug: null }),
];
const SHOWN = ['disposals', 'kicks', 'handballs', 'marks', 'tackles', 'goals', 'behinds'];
export const SEASON_NOMINATIONS: Fixture = {
  route: 'award-season', key: 'rising-star-nominations', note: 'a null statLine, a null round, a short shownStats (no hitouts, handballs missing on one), a winner and an ineligible nomination',
  apply: () => setP4({ awardRow: RISING, awardMembers: [], awardNominations: NOMS, awardSeasons: [2024, 2023] }), props: seasonProps('rising-star', '2024'),
  expected: expectedFrom([{ table: 'nominations', rows: NOMS.map((n) => ({ id: String(n.id), values: n.statLine ?? {} })), cols: SHOWN }]),
  brownlowText: {}, headings: ['Round-by-round nominations'], expectedOrder: { nominations: ['1', '2', '3'] },
  p4: {
    jsonLd: 1, noAflDbRound: true, rowIds: { nominations: ['1', '2', '3'] },
    texts: {
      'nominations|1|round': '3', 'nominations|3|round': '—', 'nominations|1|status': 'winner', 'nominations|3|status': 'Ineligible', 'nominations|2|status': '',
      'nominations|1|club': 'Carlton', 'nominations|2|club': '—', 'nominations|2|opponent': '—',
    },
    links: {
      'nominations|2': [], 'nominations|1': ['/clubs/carlton', '/clubs/collingwood', player('Zed Rookie', 91)],
      'pager|seasons': ['/awards/rising-star', '/awards/rising-star/2023'],
    },
  },
};

// --- /hall-of-fame ----------------------------------------------------------------------------------------------
const hof = (id: number, name: string, over: Partial<HallOfFameRow> = {}): HallOfFameRow => ({
  id, name, playerId: id + 100, playerSlug: slug(name), aflwPlayerSlug: null, linkStatus: 'unique', category: 'player', inductedYear: 1996, isLegend: false, legendYear: null,
  clubNameRaw: 'Carlton', state: null, playingCareer: '1950–1965', removedYear: null, ...over,
});
const NOPLAYER: Partial<HallOfFameRow> = { playerId: null, playerSlug: null, linkStatus: 'unmatched' };
const INDUCTEES: HallOfFameRow[] = [
  hof(1, 'Ada Legend', { isLegend: true, legendYear: 2005 }),
  hof(2, 'Ben Legend', { isLegend: true, legendYear: null, playingCareer: null }),
  hof(3, 'Cy Coach', { ...NOPLAYER, category: 'coach', inductedYear: null, clubNameRaw: null, playingCareer: null }),
  hof(4, 'Dee Aflw', { ...NOPLAYER, aflwPlayerSlug: 'dee-aflw', inductedYear: 2020, clubNameRaw: 'Adelaide', playingCareer: '2017–2020' }),
  hof(5, 'Eve Removed', { inductedYear: 2010, removedYear: 2015 }),
  hof(6, 'Fay Early', { ...NOPLAYER, clubNameRaw: 'Subiaco' }),
];
const hofProps = (query: Record<string, string> = {}) => () => ({ searchParams: Promise.resolve(query) });
export const HOF_FULL: Fixture = {
  route: 'hall-of-fame', key: 'full', note: 'a legend with no legend year, a coach with no induction year, an AFLW inductee, a removed inductee, unlinked names; two orderings (legends, then induction year)',
  apply: () => setP4({ hofRows: INDUCTEES, hofCategories: ['player', 'coach'] }), props: hofProps(),
  expected: expectedFrom([{ table: 'hall-summary', rows: [{ id: 'summary', values: { inductees: 6, legends: 2, linked: 4 } }], cols: ['inductees', 'legends', 'linked'] }]), countsOnly: true,
  brownlowText: {}, headings: ['Legends', 'All inductees'], notices: ['2 inductees are coaches'],
  expectedOrder: { legends: ['2', '1'], 'all-inductees': ['1', '2', '6', '5', '4', '3'] },
  p4: {
    jsonLd: 1, rowIds: { legends: ['2', '1'], 'all-inductees': ['1', '2', '6', '5', '4', '3'] },
    texts: {
      'legends|2|elevated': '1996', 'legends|1|elevated': '2005', 'legends|2|career': '—', 'all-inductees|3|inducted': '—', 'all-inductees|3|club': '—',
      'all-inductees|4|club': 'Adelaide (AFLW)', 'all-inductees|1|status': 'Legend', 'all-inductees|5|status': 'Removed', 'all-inductees|1|name': 'Ada Legend',
      'all-inductees|3|category': 'Coach',
    },
    links: { 'all-inductees|4': ['/aflw/players/dee-aflw'], 'all-inductees|6': [], 'all-inductees|1': [player('Ada Legend', 101)] },
  },
};
export const HOF_EMPTY: Fixture = {
  // ISSUE-403: a filter with no inductee says so (one message, a clear-filters link) in place of two heading-only tables.
  route: 'hall-of-fame', key: 'filtered-empty', note: 'a filter with no inductee: every count is zero and an explicit "no inductees match" message replaces both tables',
  apply: () => setP4({ hofRows: [], hofCategories: ['player'] }), props: hofProps({ q: 'zzzz' }),
  expected: expectedFrom([{ table: 'hall-summary', rows: [{ id: 'summary', values: { inductees: 0, legends: 0, linked: 0 } }], cols: ['inductees', 'legends', 'linked'] }]), countsOnly: true,
  brownlowText: {}, headings: ['No inductees match these filters'], notices: ['Try a different name or category, or widen the induction years.'], p4: { jsonLd: 1, rowIds: { legends: [], 'all-inductees': [] } },
};

// --- /honour-teams/[slug] ---------------------------------------------------------------------------------------
const TEAM_NAME = 'Team of the Century';
const member = (id: number, name: string, over: Partial<HonourTeamMemberRow> = {}): HonourTeamMemberRow => ({
  id, teamName: TEAM_NAME, playerId: id + 120, playerSlug: slug(name), playerName: name, linkStatus: 'unique', position: null, role: null, clubNameRaw: 'Carlton',
  sortOrder: id, note: null, ...over,
});
const teamProps = () => ({ params: Promise.resolve({ slug: honourTeamSlug(TEAM_NAME) }) });
const teamSet = (members: HonourTeamMemberRow[]) => (): void => setP4({ honourTeams: [{ teamName: TEAM_NAME, members: members.length, linked: members.length }], honourTeamMembers: members });
export const HONOUR_FULL: Fixture = {
  route: 'honour-team', key: 'full', note: 'positions and roles with an absent position, role and club, and a name AFLDB has no record of',
  apply: teamSet([
    member(1, 'Ann Back', { position: 'FB', role: 'Captain' }),
    member(2, 'Bob Unlinked', { playerId: null, playerSlug: null, linkStatus: 'unmatched', clubNameRaw: null }),
    member(3, 'Cy Half', { position: 'HB', clubNameRaw: 'Geelong' }),
  ]),
  props: teamProps, expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: [], notices: ['1 of these selections name a player with no VFL/AFL record in AFLDB', '3 selected.'],
  p4: {
    jsonLd: 1, rowIds: { selections: ['1', '2', '3'] },
    texts: { 'selections|2|position': '—', 'selections|2|club': '—', 'selections|2|role': '—', 'selections|1|role': 'Captain', 'selections|3|club': 'Geelong' },
    links: { 'selections|2': [], 'selections|1': [player('Ann Back', 121)] },
  },
};
export const HONOUR_PLAIN: Fixture = {
  route: 'honour-team', key: 'no-position-or-role', note: 'no member has a position or a role, so both columns are absent; every name is linked',
  apply: teamSet([member(1, 'Ann Back'), member(2, 'Bea Half')]), props: teamProps,
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: [], notices: ['2 selected.'],
  p4: { jsonLd: 1, rowIds: { selections: ['1', '2'] }, texts: { 'selections|1|club': 'Carlton' } },
};

export const AWARD_FIXTURES: Fixture[] = [
  AWARDS_INDEX_FULL, AWARDS_INDEX_BARE, AWARD_VOTES, AWARD_NO_VOTES, AWARD_EMPTY, AWARD_RISING, AWARD_TEAM,
  SEASON_TEAM, SEASON_NOMINATIONS, HOF_FULL, HOF_EMPTY, HONOUR_FULL, HONOUR_PLAIN,
];
