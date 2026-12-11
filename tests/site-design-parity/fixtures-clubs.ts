// tests | Clubs index and club hub parity fixtures
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type {
  ClubCrowdRecordRow, ClubMatchRecordRow, ClubPlayerRow, ClubPremiershipPlayerRow, ClubPremiershipRow, ClubSeasonRow,
  ClubSummary, ClubTotals,
} from '@/db/queries/clubs';
import type { ClubCoachRecordRow } from '@/db/queries/coaches';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import { expectedFrom } from './fixtures-player';
import type { ClubFacts, Fixture } from './model';
import { state, type P3State } from './state';

const club = (id: number, slug: string, name: string, over: Partial<ClubSummary> = {}): ClubSummary => ({
  id, slug, name, shortName: name, abbreviation: name.slice(0, 3).toUpperCase(), isCurrent: false, succession: 'defunct',
  firstSeason: 1897, lastSeason: 1996, homeState: 'VIC', currentIdentityId: id, currentIdentityName: name, currentIdentitySlug: slug,
  successorRelation: null, successorName: null, successorSlug: null, successorSeason: null, notes: null, ...over,
});
const current = (id: number, slug: string, name: string, first: number, over: Partial<ClubSummary> = {}): ClubSummary => club(
  id, slug, name, { isCurrent: true, succession: 'current', firstSeason: first, lastSeason: null, ...over },
);

/** `listClubs()`: current and historical identities. Footscray renamed Western Bulldogs; Bears and Fitzroy merged into the Lions. */
export const ALL_CLUBS: ClubSummary[] = [
  current(1, 'carlton', 'Carlton', 1897),
  club(7, 'fitzroy', 'Fitzroy', {
    successorRelation: 'merged_into', successorName: 'Brisbane Lions', successorSlug: 'brisbane-lions', successorSeason: 1997,
  }),
  club(8, 'footscray', 'Footscray', {
    firstSeason: 1925, lastSeason: 1996, succession: 'renamed', currentIdentityId: 9, currentIdentityName: 'Western Bulldogs',
    currentIdentitySlug: 'western-bulldogs',
  }),
  current(9, 'western-bulldogs', 'Western Bulldogs', 1997, { currentIdentityId: 9, currentIdentityName: 'Western Bulldogs' }),
  club(10, 'brisbane-bears', 'Brisbane Bears', {
    firstSeason: 1987, successorRelation: 'merged_into', successorName: 'Brisbane Lions', successorSlug: 'brisbane-lions', successorSeason: 1997,
  }),
  current(11, 'brisbane-lions', 'Brisbane Lions', 1997, { homeState: 'QLD' }),
  club(14, 'kangaroos', 'Kangaroos', {
    firstSeason: 1999, lastSeason: 2007, succession: 'renamed', currentIdentityId: 15, currentIdentityName: 'North Melbourne',
    currentIdentitySlug: 'north-melbourne',
  }),
  current(15, 'north-melbourne', 'North Melbourne', 1925),
  club(19, 'south-melbourne', 'South Melbourne', {
    lastSeason: 1981, succession: 'relocated', currentIdentityId: 20, currentIdentityName: 'Sydney', currentIdentitySlug: 'sydney',
  }),
  current(20, 'sydney', 'Sydney', 1982, { homeState: 'NSW' }),
  club(21, 'university', 'University', { firstSeason: 1908, lastSeason: 1914 }),
];

const find = (slug: string): ClubSummary => ALL_CLUBS.find((c) => c.slug === slug)!;
const set = (over: Partial<P3State>): void => { Object.assign(state, { settings: DEFAULT_SITE_SETTINGS, allClubs: ALL_CLUBS, ...over }); };

export const CLUBS_INDEX_FULL: Fixture = {
  route: 'clubs-index', key: 'full', note: 'current and historical identities, a club with no last season, one with a span',
  apply: () => set({}), props: () => ({}),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['Clubs'],
  expectedOrder: { clubs: ALL_CLUBS.map((c) => c.slug) },
};
export const CLUBS_INDEX_EMPTY: Fixture = {
  route: 'clubs-index', key: 'empty', note: 'no clubs: the empty state',
  apply: () => set({ allClubs: [] }), props: () => ({}),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['Clubs'], notices: ['No clubs found'],
};

type Hub = Pick<P3State, 'clubTotals' | 'clubEraTotals' | 'clubSeasons' | 'clubLeaders' | 'clubGoalkickers' | 'clubLineage'
  | 'clubRelations' | 'clubBestAndFairest' | 'clubCaptains' | 'clubCoachRecords' | 'clubPremierships' | 'clubMatchRecords'
  | 'clubCrowdRecords' | 'clubPlayers' | 'clubPremiershipPlayers' | 'clubBrownlowMedallists' | 'clubHonours' | 'clubLeadership'>;

const totals = (over: Partial<ClubTotals> = {}): ClubTotals => ({
  seasons: 100, played: 2000, wins: 900, draws: 20, losses: 1080, premierships: 2, woodenSpoons: 0, finalsAppearances: 20, ...over,
});
const sr = (season: number, over: Partial<ClubSeasonRow> = {}): ClubSeasonRow => ({
  season, played: 22, wins: 12, draws: 0, losses: 10, pointsFor: 1900, pointsAgainst: 1800, percentage: '105.6', ladderRank: 6,
  isPremier: false, woodenSpoon: false, finalsPlayed: null, seasonStatus: 'complete', dataThroughDate: null,
  identityName: 'Western Bulldogs', identitySlug: 'western-bulldogs', ...over,
});
const lead = (id: number, name: string, games: number, goals: number, over: Partial<ClubPlayerRow> = {}): ClubPlayerRow => ({
  id, slug: name.toLowerCase().replace(/ /g, '-'), displayName: name, games, goals, firstSeason: 1990, lastSeason: 2005, ...over,
});
const prem = (year: number, over: Partial<ClubPremiershipRow> = {}): ClubPremiershipRow => ({
  matchId: 5000 + year, year, matchDate: new Date(`${year}-09-27T00:00:00Z`), crowd: 99000, clubScore: 100, opponentScore: 80,
  opponentId: 2, opponentName: 'Collingwood', opponentSlug: 'collingwood', venueId: 3, venueName: 'MCG', venueSlug: 'mcg', ...over,
});
const rec = (kind: ClubMatchRecordRow['kind'], over: Partial<ClubMatchRecordRow> = {}): ClubMatchRecordRow => ({
  kind, value: 50, matchId: 6000, season: 1990, matchDate: new Date('1990-05-05T00:00:00Z'), crowd: 30000, roundType: 'home_and_away',
  roundNumber: 5, clubScore: 120, opponentScore: 70, opponentId: 2, opponentName: 'Collingwood', opponentSlug: 'collingwood',
  venueName: 'MCG', venueSlug: 'mcg', ...over,
});
const crowd = (kind: ClubCrowdRecordRow['kind'], matchId: number, over: Partial<ClubCrowdRecordRow> = {}): ClubCrowdRecordRow => ({
  kind, matchId, season: 1990, matchDate: new Date('1990-05-05T00:00:00Z'), crowd: 90000, roundType: 'home_and_away', roundNumber: 5,
  clubScore: 100, opponentScore: 90, opponentId: 2, opponentName: 'Collingwood', opponentSlug: 'collingwood', venueName: 'MCG',
  venueSlug: 'mcg', ...over,
});
const pp = (season: number, playerId: number, name: string, over: Partial<ClubPremiershipPlayerRow> = {}): ClubPremiershipPlayerRow => ({
  season, playerId, playerSlug: name.toLowerCase().replace(/ /g, '-'), playerName: name, games: 22, finals: 3, goals: 10,
  identityName: 'Western Bulldogs', ...over,
});
const coachRec = (coachId: number, name: string, over: Partial<ClubCoachRecordRow> = {}): ClubCoachRecordRow => ({
  coachId, displayName: name, coachOnly: false, playerId: null, playerSlug: null, firstSeason: 1990, lastSeason: 2000, seasons: 10,
  games: 200, wins: 100, draws: 0, losses: 100, winPct: '50.0', ...over,
});

/** The rich club record: every conditional section filled, with a null and a '0.0' percentage and null crowds and goals. */
function hub(over: Partial<Hub> = {}): Hub {
  return {
    clubTotals: totals(), clubEraTotals: totals({ seasons: 72, played: 1400, premierships: 1 }),
    clubSeasons: [
      sr(2026, { ladderRank: null, seasonStatus: 'in_progress', played: 3, wins: 0, losses: 3, dataThroughDate: new Date('2026-04-04T00:00:00Z') }),
      sr(2016, { isPremier: true, ladderRank: 7, percentage: '112.3' }),
      sr(1997, { percentage: '0.0', pointsFor: 0, woodenSpoon: true, ladderRank: 16 }),
      sr(1996, { identityName: 'Footscray', identitySlug: 'footscray', percentage: null, played: 0, wins: 0, losses: 0, ladderRank: null }),
      sr(1954, { identityName: 'Footscray', identitySlug: 'footscray', isPremier: true, ladderRank: 1, draws: 1 }),
    ],
    clubLeaders: [lead(901, 'Brad Johnson', 364, 100), lead(902, 'Rohan Smith', 300, 0)],
    clubGoalkickers: [lead(903, 'Simon Beasley', 200, 800), lead(904, 'Doug Hawkins', 329, 0, { slug: 'doug-hawkins-2' })],
    clubLineage: [], clubRelations: [],
    clubBestAndFairest: [
      { id: 1, season: 2016, playerId: 901, playerSlug: 'brad-johnson', playerName: 'Brad Johnson', linkStatus: 'unique', awardName: 'Charles Sutton Medal', awardSlug: 'charles-sutton-medal' },
      { id: 2, season: null, playerId: null, playerSlug: null, playerName: 'Unknown Player', linkStatus: 'unresolved', awardName: 'Charles Sutton Medal', awardSlug: 'charles-sutton-medal' },
    ],
    clubCaptains: [
      { id: 11, season: 2016, playerId: 901, playerSlug: 'brad-johnson', playerName: 'Brad Johnson', linkStatus: 'unique', role: 'captain', period: null, identityName: 'Western Bulldogs' },
      { id: 12, season: 1954, playerId: 905, playerSlug: 'ted-whitten', playerName: 'Ted Whitten', linkStatus: 'unique', role: 'captain', period: null, identityName: 'Footscray' },
    ],
    clubCoachRecords: [
      coachRec(31, 'Rohan Smith', { firstSeason: 1950, lastSeason: 1960, winPct: '0.0', wins: 0, games: 10 }),
      coachRec(32, 'Luke Beveridge', { firstSeason: 2015, lastSeason: 2026, winPct: '57.4', wins: 120, losses: 89, draws: 3 }),
    ],
    clubPremierships: [prem(2016), prem(1954, { crowd: null, venueSlug: null, venueName: 'Unlinked Ground' })],
    clubMatchRecords: [
      rec('biggest_win', { value: 112 }), rec('biggest_loss', { crowd: null, value: 140 }), rec('highest_score'), rec('lowest_score', { crowd: 0 }),
      rec('highest_scoring_match'), rec('lowest_scoring_match'),
    ],
    clubCrowdRecords: {
      records: [crowd('record_home_and_away', 7001), crowd('record_finals', 7002), crowd('record_grand_final', 7003)],
      top: [crowd('top', 7003), crowd('top', 7002, { crowd: 80000 })],
    },
    clubPlayers: [lead(902, 'Rohan Smith', 300, 0), lead(901, 'Brad Johnson', 364, 100), lead(906, 'New Player', 0, 0)],
    clubPremiershipPlayers: [pp(1954, 905, 'Ted Whitten', { identityName: 'Footscray', goals: null }), pp(2016, 901, 'Brad Johnson', { goals: 0 })],
    clubBrownlowMedallists: [{ season: 1990, playerId: 907, playerSlug: 'tony-liberatore', playerName: 'Tony Liberatore', votes: 26, identityName: 'Western Bulldogs' }],
    clubHonours: [{ id: 21, awardSlug: 'coleman-medal', awardName: 'Coleman Medal', season: 1990, playerId: 903, playerSlug: 'simon-beasley', playerName: 'Simon Beasley', linkStatus: 'unique', identityName: 'Footscray' }],
    clubLeadership: null,
    ...over,
  };
}

const LABELS: Record<ClubMatchRecordRow['kind'], string> = {
  biggest_win: 'Biggest win', biggest_loss: 'Biggest loss', highest_score: 'Highest score', lowest_score: 'Lowest score',
  highest_scoring_match: 'Highest-scoring match', lowest_scoring_match: 'Lowest-scoring match',
};
const winRate = (t: ClubTotals): number | null => (t.played > 0 ? ((t.wins + t.draws * 0.5) / t.played) * 100 : null);

function hubExpected(h: Hub): Fixture['expected'] {
  const id = (v: number | string) => String(v);
  return expectedFrom([
    { table: 'club-totals', rows: [{ id: 'totals', values: { ...h.clubTotals, winRate: winRate(h.clubTotals) } }], cols: ['seasons', 'played', 'wins', 'winRate', 'premierships', 'woodenSpoons'] },
    { table: 'premierships', rows: h.clubPremierships.map((p) => ({ id: id(p.year), values: { crowd: p.crowd } })), cols: ['crowd'] },
    { table: 'club-records', rows: h.clubMatchRecords.map((r) => ({ id: LABELS[r.kind], values: { crowd: r.crowd } })), cols: ['crowd'] },
    { table: 'games-leaders', rows: h.clubLeaders.map((p) => ({ id: id(p.id), values: p })), cols: ['games', 'goals'] },
    { table: 'goalkicking-leaders', rows: h.clubGoalkickers.map((p) => ({ id: id(p.id), values: p })), cols: ['games', 'goals'] },
    { table: 'players', rows: h.clubPlayers.map((p) => ({ id: id(p.id), values: p })), cols: ['games', 'goals'] },
    { table: 'premiership-players', rows: h.clubPremiershipPlayers.map((p) => ({ id: `${p.season}-${p.playerId}`, values: p })), cols: ['games', 'finals', 'goals'] },
    { table: 'coach-records', rows: h.clubCoachRecords.map((c) => ({ id: id(c.coachId), values: c })), cols: ['games', 'wins', 'draws', 'losses'] },
    { table: 'season-history', rows: h.clubSeasons.map((s) => ({ id: id(s.season), values: s })), cols: ['played', 'wins', 'losses', 'draws', 'pointsFor', 'pointsAgainst', 'percentage', 'ladderRank'] },
  ]);
}

function hubFixture(key: string, slug: string, note: string, h: Hub, extra: Partial<Fixture> = {}): Fixture {
  const subject = find(slug);
  const lineageRows = h.clubLineage;
  return {
    route: 'club-hub', key, note,
    apply: () => set({
      club: subject, ...h,
    }),
    props: () => ({ params: Promise.resolve({ slug }) }),
    expected: hubExpected(h),
    brownlowText: Object.fromEntries(h.clubBrownlowMedallists.map((b) => [`brownlow-medallists|${b.season}-${b.playerId}`, String(b.votes)])),
    headings: ['Season history', 'Games leaders', 'Goalkicking leaders'],
    club: {
      clubId: subject.id, clubs: ALL_CLUBS, lineage: lineageRows, relations: h.clubRelations,
      seasons: h.clubSeasons, premierships: h.clubPremierships, clubRecordName: subject.currentIdentityName,
    } satisfies ClubFacts,
    ...extra,
  };
}

const lineageRow = (slug: string, self: boolean) => {
  const c = find(slug);
  return { id: c.id, name: c.name, slug: c.slug, firstSeason: c.firstSeason, lastSeason: c.lastSeason, isSelf: self };
};

const WB_HUB = hub({
  clubLineage: [lineageRow('footscray', false), lineageRow('western-bulldogs', true)],
  clubLeadership: { season: 2026, captains: [{ playerId: 908, playerSlug: 'marcus-bontempelli', displayName: 'Marcus Bontempelli', startedOn: null }], viceCaptains: [] },
});
const FOOTSCRAY_HUB = hub({
  clubLineage: [lineageRow('footscray', true), lineageRow('western-bulldogs', false)],
  clubSeasons: WB_HUB.clubSeasons.filter((s) => s.identitySlug === 'footscray'),
});
const FITZROY_HUB = hub({
  clubTotals: totals({ seasons: 100, premierships: 8, woodenSpoons: 7 }), clubEraTotals: totals(),
  clubLineage: [lineageRow('fitzroy', true)],
  clubRelations: [{ relation: 'merged', direction: 'from', name: 'Brisbane Lions', slug: 'brisbane-lions', effectiveSeason: 1997, notes: null }],
  clubSeasons: [sr(1996, { identityName: 'Fitzroy', identitySlug: 'fitzroy', ladderRank: null, percentage: null }), sr(1995, { identityName: 'Fitzroy', identitySlug: 'fitzroy', percentage: '0.0', pointsFor: 0 })],
});
const UNIVERSITY_HUB = hub({
  clubTotals: totals({ seasons: 7, played: 100, wins: 20, draws: 0, premierships: 0, woodenSpoons: 2 }), clubEraTotals: totals(),
  clubLineage: [lineageRow('university', true)],
  clubRelations: [{ relation: 'folded', direction: 'from', name: null, slug: null, effectiveSeason: 1915, notes: null }],
  clubSeasons: [sr(1914, { identityName: 'University', identitySlug: 'university', woodenSpoon: true, ladderRank: 9 })],
  clubPremierships: [], clubPremiershipPlayers: [], clubCrowdRecords: { records: [], top: [] }, clubBrownlowMedallists: [], clubHonours: [],
});
const LIONS_HUB = hub({
  clubTotals: totals({ seasons: 30 }), clubLineage: [lineageRow('brisbane-lions', true)],
  clubRelations: [
    { relation: 'merged', direction: 'to', name: 'Brisbane Bears', slug: 'brisbane-bears', effectiveSeason: 1997, notes: null },
    { relation: 'merged', direction: 'to', name: 'Fitzroy', slug: 'fitzroy', effectiveSeason: 1997, notes: null },
  ],
  clubSeasons: [sr(2024, { identityName: 'Brisbane Lions', identitySlug: 'brisbane-lions', isPremier: true, ladderRank: 1 })],
});
const NO_RECORD_HUB = hub({
  clubTotals: totals({ seasons: 0, played: 0, wins: 0, draws: 0, losses: 0, premierships: 0, woodenSpoons: 0, finalsAppearances: 0 }),
  clubEraTotals: totals({ seasons: 0, played: 0 }), clubSeasons: [], clubLeaders: [], clubGoalkickers: [], clubBestAndFairest: [],
  clubCaptains: [], clubCoachRecords: [], clubPremierships: [], clubMatchRecords: [], clubCrowdRecords: { records: [], top: [] },
  clubPlayers: [], clubPremiershipPlayers: [], clubBrownlowMedallists: [], clubHonours: [], clubLineage: [lineageRow('carlton', true)],
});

export const CLUB_FIXTURES: Fixture[] = [
  CLUBS_INDEX_FULL, CLUBS_INDEX_EMPTY,
  hubFixture('western-bulldogs-current', 'western-bulldogs', 'continuing identity: lineage, two identities in season rows, leadership block, in-progress season, null and 0.0 percentage', WB_HUB, {
    headings: ['Season history', 'Games leaders', 'Premierships', 'Club records', 'Record crowds', 'Players', 'Premiership players', 'Best and fairest', 'Captains', 'Awards & honours', 'Coaches', '2026 leadership', 'Western Bulldogs — whole club record'],
    notices: ['Western Bulldogs is one era of a club that has also played as'],
    expectedOrder: { players: ['901', '902', '906'], 'coach-records': ['32', '31'], 'season-history': ['2026', '2016', '1997', '1996', '1954'], premierships: ['2016', '1954'] },
  }),
  hubFixture('footscray-era', 'footscray', 'historical identity: the era-scoped season table with the whole-club totals above it', FOOTSCRAY_HUB, {
    headings: ['Season history', 'Western Bulldogs — whole club record'],
    notices: ['Footscray is one era of a club that has also played as', 'of which the Footscray era was 72 seasons'],
  }),
  hubFixture('fitzroy-merged', 'fitzroy', 'merged into the Brisbane Lions: the merger sentence, no lineage rows, a null rank and a 0.0 percentage', FITZROY_HUB, {
    notices: ['Fitzroy combined with another club to form'],
  }),
  hubFixture('university-folded', 'university', 'folded, no successor: the folded sentence and empty optional sections', UNIVERSITY_HUB, {
    notices: ['University left the competition after 1914.'],
  }),
  hubFixture('brisbane-lions-merged-from', 'brisbane-lions', 'two predecessors merged in: relations only, strip with merger steps', LIONS_HUB, {
    notices: ['Fitzroy combined into Brisbane Lions in 1997.'],
  }),
  hubFixture('no-record', 'carlton', 'a club with no matches: win rate not recorded, every total zero, empty tables', NO_RECORD_HUB),
];
