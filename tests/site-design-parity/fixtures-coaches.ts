// tests | Coaches index and coach parity fixtures
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ComparisonOrganization } from '@/db/queries/club-comparison';
import type {
  CoachCareer, CoachCareerMatch, CoachIdentity, CoachIndexRow, CoachingClubStint, CoachOrganizationRecord, CoachVenueRecord,
} from '@/db/queries/coaches';
import { formatPercentage } from '@/lib/format';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import { ALL_CLUBS } from './fixtures-clubs';
import { expectedFrom } from './fixtures-player';
import type { Fixture } from './model';
import { state, type P3State, type ParityState } from './state';

const set = (over: Partial<P3State & ParityState>): void => { Object.assign(state, { settings: DEFAULT_SITE_SETTINGS, allClubs: ALL_CLUBS, ...over }); };

const index = (id: number, displayName: string, over: Partial<CoachIndexRow> = {}): CoachIndexRow => ({
  id, displayName, firstSeason: 1990, lastSeason: 2000, games: 100, playerId: null, playerSlug: null, ...over,
});
/** Raw order is not alphabetical; Classic sorts by name ascending (`defaultSort="name"`). */
const INDEX: CoachIndexRow[] = [
  index(3, 'Zeta Coach', { games: 300 }), index(1, 'Alpha Coach', { games: 50 }),
  index(2, 'No Recorded Matches', { firstSeason: null, lastSeason: null, games: null }),
  // listCoaches never yields 0 any more (AFLDB-ISSUE-404); this row keeps the harness's null-versus-zero rule honest: a
  // present 0 still prints 0 and only null prints the not-recorded mark.
  index(4, 'Zero Recorded', { games: 0 }),
];
export const COACHES_INDEX_FULL: Fixture = {
  route: 'coaches-index', key: 'full', note: 'a coach with no recorded seasons and no recorded games (games null: not recorded, never 0; AFLDB-ISSUE-404) beside a present 0, sorted by name ascending',
  apply: () => set({ coachList: INDEX }), props: () => ({}),
  expected: expectedFrom([{ table: 'coaches', rows: INDEX.map((c) => ({ id: String(c.id), values: c })), cols: ['games'] }]),
  countsOnly: true,
  brownlowText: {}, headings: ['Coaches'], anchors: ['coaches'], expectedOrder: { coaches: ['1', '2', '4', '3'] },
};

const stint = (clubId: number, slug: string, name: string, over: Partial<CoachingClubStint> = {}): CoachingClubStint => ({
  clubId, clubName: name, clubSlug: slug, firstSeason: 1990, lastSeason: 1995, games: 100, wins: 50, draws: 2, losses: 48, finals: 4,
  grandFinals: 0, premierships: 0, winPct: 51, ...over,
});
const coached = (matchId: number, over: Partial<CoachCareerMatch> = {}): CoachCareerMatch => ({
  matchId, season: 1992, matchDate: new Date('1992-05-05T00:00:00Z'), roundType: 'home_and_away', isFinalsSeries: false,
  coachedClubId: 1, coachedClubName: 'Carlton', coachedClubSlug: 'carlton', opponentClubId: 2, opponentClubName: 'Collingwood',
  opponentClubSlug: 'collingwood', margin: 80, venueId: 3, venueName: 'MCG', venueSlug: 'mcg', ...over,
});
const venueRec = (venueId: number, slug: string, name: string, over: Partial<CoachVenueRecord> = {}): CoachVenueRecord => ({
  venueId, venueName: name, venueSlug: slug, games: 60, wins: 30, draws: 1, losses: 29, winPct: 50.8, finals: 2, grandFinals: 0,
  firstMatchId: 1, firstMatchDate: new Date('1990-04-01T00:00:00Z'), lastMatchId: 2, lastMatchDate: new Date('1995-08-01T00:00:00Z'), ...over,
});

export const COACH_CAREER: CoachCareer = {
  coachId: 20,
  clubs: [
    stint(1, 'carlton', 'Carlton', { firstSeason: 1993, lastSeason: 1999, games: 160, wins: 100, draws: 3, losses: 57, winPct: 63.4, finals: 8, grandFinals: 2, premierships: 1 }),
    stint(9, 'western-bulldogs', 'Western Bulldogs', { firstSeason: 2000, lastSeason: 2000, games: 0, wins: 0, draws: 0, losses: 0, winPct: null, finals: 0 }),
    stint(7, 'fitzroy', 'Fitzroy', { firstSeason: 1990, lastSeason: 1992, games: 40, wins: 0, draws: 0, losses: 40, winPct: 0, finals: 0 }),
  ],
  totals: {
    games: 200, wins: 100, draws: 3, losses: 97, finals: 8, grandFinals: 2, premierships: 1, winPct: 50.7,
  },
  biggestWin: coached(9001), biggestLoss: coached(9002, { margin: -90, venueId: null, venueName: null, venueSlug: null }),
  venues: [
    venueRec(4, 'toorak-park', 'Toorak Park', { games: 3, wins: 0, draws: 0, losses: 3, winPct: 0, finals: 0, grandFinals: 0 }),
    venueRec(3, 'mcg', 'Melbourne Cricket Ground', { games: 150 }),
    venueRec(6, 'ghost-ground', 'Ghost Ground', { games: 0, wins: 0, losses: 0, draws: 0, winPct: null, finals: 0 }),
  ],
};
export const COACH_IDENTITY: CoachIdentity = { id: 20, displayName: 'Dan Minogue', dob: new Date('1960-01-02T00:00:00Z'), playerId: null, playerSlug: null };
const ORGS: ComparisonOrganization[] = [
  { id: 2, name: 'Collingwood', slug: 'collingwood', firstSeason: 1897, lastSeason: null, isActive: true },
  { id: 11, name: 'Geelong', slug: 'geelong', firstSeason: 1897, lastSeason: null, isActive: true },
];
const RECORD: CoachOrganizationRecord = {
  coachId: 20, organization: { id: 11, name: 'Geelong', slug: 'geelong' },
  totals: { games: 38, wins: 20, draws: 0, losses: 18, finals: 1, grandFinals: 0, winPct: 52.6 },
  biggestWin: coached(9003, { opponentClubName: 'Geelong', opponentClubSlug: 'geelong' }), biggestLoss: null, venues: [venueRec(3, 'mcg', 'Melbourne Cricket Ground', { games: 38 })],
};

/** `formatPercentage(0)` prints "0.0", a recorded value: a percentage is held as text (null stays null), never as a numeric zero. */
const pct = <T extends { winPct: number | null }>(row: T) => ({ ...row, winPct: row.winPct === null ? null : formatPercentage(row.winPct) });
const careerExpected = (c: CoachCareer): Fixture['expected'] => expectedFrom([
  { table: 'coach-totals', rows: [{ id: 'career', values: pct(c.totals) }], cols: ['games', 'winPct', 'finals', 'grandFinals', 'premierships'] },
  { table: 'coach-clubs', rows: c.clubs.map((s) => ({ id: s.clubSlug, values: pct(s) })), cols: ['games', 'winPct', 'finals', 'grandFinals', 'premierships'] },
  { table: 'coach-venues', rows: c.venues.map((v) => ({ id: v.venueSlug, values: pct(v) })), cols: ['games', 'winPct', 'finals', 'grandFinals'] },
]);

const coachFixture = (key: string, note: string, p: Partial<P3State & ParityState>, query: Record<string, string>, extra: Partial<Fixture>): Fixture => ({
  route: 'coach', key, note,
  apply: () => set({ coachIdentity: COACH_IDENTITY, coachCareer: COACH_CAREER, coachList: [], ...p }),
  props: () => ({ params: Promise.resolve({ slug: 'dan-minogue-20' }), searchParams: Promise.resolve(query) }),
  expected: careerExpected(COACH_CAREER), brownlowText: {},
  headings: ['Coaching record', 'History against club'], ...extra,
});

export const COACH_RESOLVED: Fixture = coachFixture('multi-club-opponent-resolved', 'three clubs (a zero-game stint, null and 0.0 win percentages), a venue with no games, the opponent record',
  { coachOrganizations: ORGS, coachSelection: { kind: 'resolved', organization: ORGS[1], record: RECORD } }, { opponent: 'geelong' }, {
    expectedOrder: { 'coach-clubs': ['fitzroy', 'carlton', 'western-bulldogs'], 'coach-venues': ['mcg', 'toorak-park', 'ghost-ground'] },
  });
export const COACH_INVALID: Fixture = coachFixture('opponent-invalid', 'an opponent that is not a club on record',
  { coachOrganizations: ORGS, coachSelection: { kind: 'invalid', requested: 'not-a-club-zz' } }, { opponent: 'not-a-club-zz' }, {
    notices: ['not-a-club-zz is not a club on record.'],
  });

const ZERO: CoachCareer = {
  coachId: 243, clubs: [], biggestWin: null, biggestLoss: null, venues: [],
  totals: { games: 0, wins: 0, draws: 0, losses: 0, finals: 0, grandFinals: 0, premierships: 0, winPct: null },
};
export const COACH_ZERO: Fixture = {
  route: 'coach', key: 'zero-game', note: 'a coach with no canonical match: the explicit zero-game text, no opponent panel, win percentage not recorded',
  apply: () => set({ coachIdentity: { ...COACH_IDENTITY, id: 243, displayName: 'Josh Carr' }, coachCareer: ZERO }),
  props: () => ({ params: Promise.resolve({ slug: 'josh-carr-243' }), searchParams: Promise.resolve({}) }),
  expected: expectedFrom([{ table: 'coach-totals', rows: [{ id: 'career', values: pct(ZERO.totals) }], cols: ['games', 'winPct', 'finals', 'grandFinals', 'premierships'] }]),
  brownlowText: {}, headings: ['Coaching record'], notices: ['No canonical coaching match is currently recorded for this coach.'],
};

export const COACH_FIXTURES: Fixture[] = [COACHES_INDEX_FULL, COACH_RESOLVED, COACH_INVALID, COACH_ZERO];
