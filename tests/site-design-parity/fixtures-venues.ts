// tests | Venues index and venue parity fixtures
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { VenueMatchBrief, VenueSummary } from '@/db/queries/venues';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import { ALL_CLUBS } from './fixtures-clubs';
import { expectedFrom } from './fixtures-player';
import type { Fixture } from './model';
import { state, type P3State } from './state';

const set = (over: Partial<P3State>): void => { Object.assign(state, { settings: DEFAULT_SITE_SETTINGS, allClubs: ALL_CLUBS, ...over }); };
const venue = (id: number, slug: string, canonicalName: string, over: Partial<VenueSummary> = {}): VenueSummary => ({
  id, slug, canonicalName, firstSeason: 1897, lastSeason: 2026, matches: 100, ...over,
});

/** Raw order is by name; Classic sorts by matches descending, which the self-test reads back. */
const VENUES: VenueSummary[] = [
  venue(1, 'ground-without-span', 'Ground Without Span', { firstSeason: null, lastSeason: null, matches: 0 }),
  venue(2, 'mcg', 'Melbourne Cricket Ground', { matches: 3202 }),
  venue(3, 'toorak-park', 'Toorak Park', { firstSeason: 1942, lastSeason: 1943, matches: 13 }),
];
export const VENUES_INDEX_FULL: Fixture = {
  route: 'venues-index', key: 'full', note: 'a long and a short history, a venue with no recorded span and no matches',
  apply: () => set({ venueList: VENUES, venueStates: ['VIC', 'NSW'] }), props: () => ({ searchParams: Promise.resolve({ state: 'VIC' }) }),
  expected: expectedFrom([{ table: 'venues', rows: VENUES.map((v) => ({ id: v.slug, values: v })), cols: ['matches'] }]),
  countsOnly: true,
  brownlowText: {}, headings: ['Venues'], anchors: ['venues'], expectedOrder: { venues: ['mcg', 'toorak-park', 'ground-without-span'] },
};
export const VENUES_INDEX_EMPTY: Fixture = {
  route: 'venues-index', key: 'empty', note: 'a name filter that matches nothing',
  apply: () => set({ venueList: [], venueStates: ['VIC'] }), props: () => ({ searchParams: Promise.resolve({ q: 'zzzzqx' }) }),
  expected: { nulls: [], zeros: [] }, brownlowText: {}, headings: ['Venues', 'No venues match those filters'],
  notices: ['Try widening the name, state or match count.'], anchors: ['venues'],
};

const brief = (id: number, over: Partial<VenueMatchBrief> = {}): VenueMatchBrief => ({
  id, season: 1990, matchDate: new Date('1990-05-05T00:00:00Z'), roundType: 'home_and_away', roundNumber: 5, homeName: 'Carlton',
  homeSlug: 'carlton', awayName: 'Collingwood', awaySlug: 'collingwood', homeScore: 100, awayScore: 80, attendance: 15000, ...over,
});
const VENUE_ROW = { id: 5, slug: 'corio-oval', canonicalName: 'Corio Oval', legacyName: 'Geelong Ground', firstSeason: 1897, lastSeason: 1963 };
const PREVIEW = [brief(3003, { attendance: null }), brief(3002, { attendance: 0 }), brief(3001)];

/** Corio Oval style: 191 of 371 matches have no attendance; a recorded 0 and a null in the recent matches. */
const PARTIAL: Partial<P3State> = {
  venueRow: VENUE_ROW,
  venueOverview: { matches: 371, matchesWithAttendance: 180, avgAttendance: 5000, firstMatch: brief(3000, { attendance: null }), latestMatch: brief(3003, { attendance: 4000 }) },
  venueClubRecords: [
    { clubId: 1, clubName: 'Carlton', clubSlug: 'carlton', games: 50, wins: 0, draws: 0, losses: 50, winPct: 0 },
    { clubId: 8, clubName: 'Footscray', clubSlug: 'footscray', games: 40, wins: 20, draws: 2, losses: 18, winPct: 50 },
  ],
  venueRecords: {
    highestAttendance: brief(3010, { attendance: 20000 }), lowestAttendance: brief(3011, { attendance: 0 }),
    highestScore: { ...brief(3012), scoringClubName: 'Carlton', scoringClubSlug: 'carlton', score: 190, opponentScore: 50 },
    biggestMargin: { ...brief(3013), margin: 140 },
  },
  venueLeaders: {
    games: [{ rank: 1, playerId: 901, playerName: 'Brad Johnson', playerSlug: 'brad-johnson', value: 40, recordedGames: 40 }],
    goals: [{ rank: 1, playerId: 903, playerName: 'Simon Beasley', playerSlug: 'simon-beasley', value: 0, recordedGames: 30 }],
    marks: [], kicks: [], handballs: [],
  },
  venueMatches: { rows: PREVIEW, total: 371 },
};

const venueExpected = (p: Partial<P3State>): Fixture['expected'] => {
  const o = p.venueOverview!;
  return expectedFrom([
    { table: 'venue-overview', rows: [{ id: 'overview', values: { matches: o.matches, avgAttendance: o.avgAttendance, recordCrowd: p.venueRecords!.highestAttendance?.attendance ?? null } }], cols: ['matches', 'avgAttendance', 'recordCrowd'] },
    { table: 'venue-first-latest', rows: [...(o.firstMatch ? [{ id: 'First match', values: o.firstMatch }] : []), ...(o.latestMatch ? [{ id: 'Most recent', values: o.latestMatch }] : [])], cols: ['attendance'] },
    { table: 'venue-clubs', rows: p.venueClubRecords!.map((c) => ({ id: c.clubSlug, values: c })), cols: ['games', 'wins', 'draws', 'losses'] },
    { table: 'venue-recent', rows: p.venueMatches!.rows.map((m) => ({ id: String(m.id), values: m })), cols: ['attendance'] },
  ]);
};

export const VENUE_PARTIAL: Fixture = {
  route: 'venue', key: 'corio-oval-partial-attendance', note: 'every section; the no-recorded-attendance sentence; null and zero crowds; a zero-win club row (0.0)',
  apply: () => set(PARTIAL), props: () => ({ params: Promise.resolve({ slug: 'corio-oval' }) }),
  expected: venueExpected(PARTIAL), brownlowText: {},
  headings: ['First & most recent match', 'Venue records', 'Club records', 'Player leaders', 'Recent matches'],
  notices: ['191 of 371 matches have no recorded attendance.'],
  expectedOrder: { 'venue-clubs': ['carlton', 'footscray'], 'venue-recent': ['3003', '3002', '3001'], 'venue-first-latest': ['First match', 'Most recent'] },
};

const NO_FIRST: Partial<P3State> = {
  ...PARTIAL, venueOverview: { matches: 2, matchesWithAttendance: 1, avgAttendance: 4000, firstMatch: null, latestMatch: brief(3003, { attendance: 4000 }) },
  venueMatches: { rows: [brief(3003, { attendance: 4000 }), brief(3004, { attendance: null })], total: 2 },
};
export const VENUE_NO_FIRST: Fixture = {
  route: 'venue', key: 'no-first-match', note: 'a venue whose first match is missing: the "Not recorded" row (synthetic; no DEV venue has it) and one unrecorded crowd',
  apply: () => set(NO_FIRST), props: () => ({ params: Promise.resolve({ slug: 'corio-oval' }) }),
  expected: venueExpected(NO_FIRST), brownlowText: {}, headings: ['First & most recent match', 'Recent matches'],
  notices: ['1 of 2 matches have no recorded attendance.', 'Not recorded'],
};

const EMPTY: Partial<P3State> = {
  venueRow: { ...VENUE_ROW, firstSeason: null, lastSeason: null, legacyName: null },
  venueOverview: { matches: 0, matchesWithAttendance: 0, avgAttendance: null, firstMatch: null, latestMatch: null },
};
export const VENUE_EMPTY: Fixture = {
  route: 'venue', key: 'no-matches', note: 'a venue with no matches: zero matches, average and record crowd not recorded, no record sections',
  apply: () => set(EMPTY), props: () => ({ params: Promise.resolve({ slug: 'corio-oval' }) }),
  expected: expectedFrom([{
    table: 'venue-overview', rows: [{ id: 'overview', values: { matches: 0, avgAttendance: null, recordCrowd: null } }], cols: ['matches', 'avgAttendance', 'recordCrowd'],
  }]),
  brownlowText: {}, headings: ['Recent matches'],
};

export const VENUE_FIXTURES: Fixture[] = [VENUES_INDEX_FULL, VENUES_INDEX_EMPTY, VENUE_PARTIAL, VENUE_NO_FIRST, VENUE_EMPTY];
