// tests | Home and draft fixtures for the site design parity suite
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { DraftPickRow } from '@/db/queries/draft';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

import { expectedFrom } from './fixtures-player';
import type { Fixture } from './model';
import { state } from './state';

function pick(over: Partial<DraftPickRow> & { id: number }): DraftPickRow {
  return {
    draftYear: 1986, draftType: 'National Draft', draftKind: 'national', pickNumber: 1, signing: null, signingKind: null,
    playerId: 900 + over.id, playerSlug: `player-${over.id}`, playerDisplayName: `Player ${over.id}`,
    playerNameRaw: `Player ${over.id}`, linkStatus: 'unique', clubSlug: 'brisbane-bears', clubName: 'Brisbane Bears',
    clubNameRaw: 'Brisbane Bears', originClub: 'Sandy Bay', draftAge: 18, careerGames: 120,
    ...over,
  };
}

/** Rows in the order the query returns them (category order, then pick): the Classic page keys rows by this order. */
const PICKS: DraftPickRow[] = [
  pick({ id: 11, pickNumber: 1, draftAge: 18, careerGames: 0 }), // a linked pick who never played: zero games
  pick({
    id: 12, pickNumber: 2, playerId: null, playerSlug: null, playerDisplayName: null, linkStatus: 'unresolved',
    draftAge: null, careerGames: null, originClub: null, // an unlinked pick: both statistics not recorded
  }),
  pick({
    id: 13, draftType: 'Rookie Draft', draftKind: 'rookie', pickNumber: 1, signing: 'Father-Son (Dad)', signingKind: 'Father-Son',
    clubSlug: null, clubName: null, clubNameRaw: 'Fitzroy', draftAge: 19, careerGames: 55,
  }),
  pick({
    id: 14, draftType: 'Trade', draftKind: 'trade', pickNumber: null, clubSlug: 'sydney', clubName: 'Sydney',
    originClub: 'Collingwood', draftAge: 0, careerGames: null, // age zero is recorded as 0, never as not recorded
  }),
];

const draftRows = () => PICKS.map((p) => ({ id: String(p.id), values: { draftAge: p.draftAge, careerGames: p.careerGames } }));

function applyDraft(over: Partial<typeof state>): void {
  Object.assign(state, {
    settings: DEFAULT_SITE_SETTINGS,
    draftYears: [1985, 1986, 1987],
    draftCounts: [
      { draftYear: 1986, draftKind: 'national', total: 2, fatherSon: 0 },
      { draftYear: 1986, draftKind: 'rookie', total: 1, fatherSon: 1 },
      { draftYear: 1986, draftKind: 'trade', total: 1, fatherSon: 0 },
      { draftYear: 1985, draftKind: 'national', total: 3, fatherSon: 1 },
    ],
    ...over,
  });
}

export const DRAFT_YEAR_FULL: Fixture = {
  route: 'draft-year',
  key: 'full',
  note: 'all categories grouped, a linked zero-game pick, an unlinked pick, a pick with no club slug, age 0',
  apply: () => applyDraft({ draftRows: PICKS, draftTotal: PICKS.length }),
  props: () => ({ params: Promise.resolve({ year: '1986' }), searchParams: Promise.resolve({}) }),
  rowKeys: () => PICKS.map((p) => String(p.id)),
  expected: expectedFrom([{ table: 'picks', rows: draftRows(), cols: ['draftAge', 'careerGames'] }]),
  brownlowText: {},
  headings: [],
};

export const DRAFT_YEAR_EMPTY: Fixture = {
  route: 'draft-year',
  key: 'empty',
  note: 'a year view with no rows: the empty state and its h2',
  apply: () => applyDraft({ draftRows: [], draftTotal: 0 }),
  props: () => ({ params: Promise.resolve({ year: '1986' }), searchParams: Promise.resolve({ view: 'national' }) }),
  rowKeys: () => [],
  expected: { nulls: [], zeros: [] },
  brownlowText: {},
  headings: ['No National Draft selections recorded for 1986'],
};

export const DRAFT_INDEX_FULL: Fixture = {
  route: 'draft-index',
  key: 'full',
  note: 'two years of category counts including a Father-Son subset',
  apply: () => applyDraft({}),
  props: () => ({}),
  expected: { nulls: [], zeros: [] },
  brownlowText: {},
  headings: [],
};

const HOME_VAULT = {
  id: 700, season: 1975, roundType: 'regular', roundNumber: 3, matchDate: new Date('1975-04-19T00:00:00Z'),
  homeName: 'Carlton', homeSlug: 'carlton', awayName: 'Essendon', awaySlug: 'essendon', homeScore: 100, awayScore: 90,
  venueName: 'MCG', attendance: null, meetings: 150, latestId: 701, latestSeason: 2026, latestDate: new Date('2026-03-20T00:00:00Z'),
};

function applyHome(hidden: ('vault' | 'record')[]): void {
  Object.assign(state, {
    settings: { ...DEFAULT_SITE_SETTINGS, homeLayout: { ...DEFAULT_SITE_SETTINGS.homeLayout, hidden } },
    overview: {
      players: 13361, matches: 16500, playerGames: 600000, clubs: 40, venues: 120, seasons: 130, firstSeason: 1897, lastSeason: 2026,
    },
    vault: hidden.includes('vault') ? [] : [HOME_VAULT],
    homeRows: hidden.includes('record')
      ? []
      : [{ kind: 'player-total', value: 1360, playerId: 900, playerSlug: 'test-player', displayName: 'Test Player' }],
  });
}

export const HOME_FULL: Fixture = {
  route: 'home',
  key: 'full',
  note: 'every home section visible: stats, vault, record of the week, browse',
  apply: () => applyHome([]),
  props: () => ({}),
  expected: { nulls: [], zeros: [] },
  brownlowText: {},
  headings: ['From the vault', 'Record of the week', 'Browse the record'],
};

export const HOME_HIDDEN: Fixture = {
  route: 'home',
  key: 'hidden-sections',
  note: 'vault and record hidden in the settings: neither is loaded, neither is shown',
  apply: () => applyHome(['vault', 'record']),
  props: () => ({}),
  expected: { nulls: [], zeros: [] },
  brownlowText: {},
  headings: ['Browse the record'],
};
