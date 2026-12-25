// tests | Declarative P3 parity spec: the tables, row keys and statistic columns of plan P3 section 10
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { P3RouteId } from './model';

/**
 * The Classic side of the P3 parity harness reads exactly these tables (plan P3 section 10, binding for S2). A Classic table
 * is recognised by its exact header labels plus where it sits (the enclosing `CollapsiblePanel` title and the round block
 * anchor); a table that matches no entry is ignored, which is how a reused Classic component stays out of the parity sets.
 */
export type Ctx = { panel: string; anchor: string | null };

/** How a row key is read from Classic's markup: the cleaned text, a link's tail, a link's trailing id, or a record label. */
export type KeyRule =
  | { text: number }
  | { href: number; prefix: string }
  | { id: number }
  | { label: number };

export type ColKind = 'stat' | 'brownlow';

export type TableSpec = {
  id: string | ((ctx: Ctx) => string);
  /** Exact normalised header labels, in order. */
  headers: string[];
  /** Further test on the enclosing panel title. */
  panel?: RegExp;
  /** `true` requires the table to sit in a round block (`.anchor`); `false` forbids it. */
  inRound?: boolean;
  key: KeyRule | KeyRule[];
  /** Header label to `[data-ds-col key, kind]`. */
  cols: Record<string, [string, ColKind]>;
};

/** A `.stat-strip`: label to column key; the row key is `row`. */
export type StripSpec = { id: string; row: string; labels: Record<string, string> };

/** A list with no hooks: names (read from one cell) must appear in this order after the panel heading. */
export type ListSpec = { id: string; panel: string; headers: string[]; nameCell: number };

export type RouteSpec = {
  tables: TableSpec[];
  strips?: StripSpec[];
  lists?: ListSpec[];
  /** Cards (`a.card`) read as rows keyed by the link tail: the clubs index. */
  cards?: { id: string; prefix: string };
  /** Extra Classic texts (matched on `p`) a design must show verbatim, beyond `.notice` and `.empty`. */
  noteMatch?: RegExp;
};

const club = (cell: number): KeyRule => ({ href: cell, prefix: '/clubs/' });
const LADDER_HEADERS = ['Pos', 'Club', 'P', 'W', 'L', 'D', 'For', 'Agst', '%', 'Pts'];
const LADDER_COLS: TableSpec['cols'] = {
  Pos: ['ladderRank', 'stat'], P: ['played', 'stat'], W: ['wins', 'stat'], L: ['losses', 'stat'], D: ['draws', 'stat'],
  For: ['pointsFor', 'stat'], Agst: ['pointsAgainst', 'stat'], '%': ['percentage', 'stat'], Pts: ['premiershipPoints', 'stat'],
};
const TOP = ['Marks', 'Kicks', 'Handballs', 'Disposals', 'Tackles'];
const HISTORY_COLS: TableSpec['cols'] = {
  P: ['played', 'stat'], W: ['wins', 'stat'], L: ['losses', 'stat'], D: ['draws', 'stat'], For: ['pointsFor', 'stat'],
  Agst: ['pointsAgainst', 'stat'], '%': ['percentage', 'stat'], Pos: ['ladderRank', 'stat'],
};
const MATCH_STAT: TableSpec['cols'] = { Crowd: ['attendance', 'stat'] };

export const SPEC: Record<P3RouteId, RouteSpec> = {
  'seasons-index': {
    tables: [{
      id: 'seasons', headers: ['Season', 'League', 'Premier', 'Matches', 'Clubs', 'Status'], key: { text: 0 },
      cols: { Matches: ['matchCount', 'stat'], Clubs: ['clubCount', 'stat'] },
    }],
  },
  'season-year': {
    tables: [
      { id: (c) => `ladder-after-${c.anchor}`, headers: LADDER_HEADERS, inRound: true, key: club(1), cols: LADDER_COLS },
      { id: 'ladder', headers: LADDER_HEADERS, inRound: false, key: club(1), cols: LADDER_COLS },
      {
        id: (c) => `matches-${c.anchor}`, headers: ['Date', 'Home', 'Score', 'Away', 'Venue', 'Crowd'], inRound: true,
        key: { id: 0 }, cols: MATCH_STAT,
      },
      {
        id: (c) => `votes-${c.anchor}`, headers: ['Player', 'Club', 'Votes'], inRound: true, key: { id: 0 },
        cols: { Votes: ['brownlowVotes', 'brownlow'] },
      },
      // RECORDED SUPERSESSION (AFLDB-ISSUE-406 G4d, 26 Dec 2026): the third heading was empty; it now has the hidden name "Status".
      { id: 'brownlow', headers: ['Player', 'Votes', 'Status'], key: { id: 0 }, cols: { Votes: ['brownlowVotes', 'brownlow'] } },
      { id: 'goalkickers', headers: ['Player', 'Club', 'Goals'], key: { id: 0 }, cols: { Goals: ['goals', 'stat'] } },
      ...TOP.map((stat): TableSpec => ({
        id: `top-${stat.toLowerCase()}`, headers: ['Player', 'Club', stat], key: { id: 0 }, cols: { [stat]: ['value', 'stat'] },
      })),
    ],
    lists: [
      { id: 'all-australian', panel: 'All-Australian team', headers: ['Position', 'Player', 'Club'], nameCell: 1 },
      { id: 'best-and-fairest', panel: 'Club best and fairest', headers: ['Club', 'Award', 'Player'], nameCell: 2 },
      { id: 'rising-star', panel: 'Rising Star', headers: ['Player', 'Club'], nameCell: 0 },
      { id: 'hall-of-fame', panel: 'Hall of Fame inductees', headers: ['Name', 'Category'], nameCell: 0 },
    ],
  },
  'clubs-index': { tables: [], cards: { id: 'clubs', prefix: '/clubs/' } },
  'club-hub': {
    tables: [
      {
        id: 'premierships', headers: ['Year', 'Opponent', 'Score', 'Venue', 'Date', 'Crowd'], key: { text: 0 },
        cols: { Crowd: ['crowd', 'stat'] },
      },
      {
        id: 'club-records', headers: ['Record', 'Score', 'Opponent', 'Season', 'Date', 'Venue', 'Crowd'], key: { label: 0 },
        cols: { Crowd: ['crowd', 'stat'] },
      },
      {
        id: 'games-leaders', headers: ['#', 'Player', 'Seasons', 'Games', 'Goals'], panel: /^Games leaders$/, key: { id: 1 },
        cols: { Games: ['games', 'stat'], Goals: ['goals', 'stat'] },
      },
      {
        id: 'goalkicking-leaders', headers: ['#', 'Player', 'Seasons', 'Goals', 'Games'], panel: /^Goalkicking leaders$/, key: { id: 1 },
        cols: { Games: ['games', 'stat'], Goals: ['goals', 'stat'] },
      },
      {
        id: 'players', headers: ['Player', 'Years', 'Games', 'Goals'], key: { id: 0 },
        cols: { Games: ['games', 'stat'], Goals: ['goals', 'stat'] },
      },
      {
        id: 'premiership-players', headers: ['Season', 'Player', 'Games', 'Finals', 'Goals'], key: [{ text: 0 }, { id: 1 }],
        cols: { Games: ['games', 'stat'], Finals: ['finals', 'stat'], Goals: ['goals', 'stat'] },
      },
      {
        id: 'brownlow-medallists', headers: ['Year', 'Player', 'Award', 'Votes'], key: [{ text: 0 }, { id: 1 }],
        cols: { Votes: ['brownlowVotes', 'brownlow'] },
      },
      {
        id: 'coach-records', headers: ['Coach', 'Span', 'Games', 'W', 'D', 'L', 'Win %'], key: { id: 0 },
        cols: {
          Games: ['games', 'stat'], W: ['wins', 'stat'], D: ['draws', 'stat'], L: ['losses', 'stat'], 'Win %': ['winPct', 'stat'],
        },
      },
      { id: 'season-history', headers: ['Season', 'P', 'W', 'L', 'D', 'For', 'Agst', '%', 'Pos', 'Result'], key: { text: 0 }, cols: HISTORY_COLS },
      {
        id: 'season-history', headers: ['Season', 'Played as', 'P', 'W', 'L', 'D', 'For', 'Agst', '%', 'Pos', 'Result'],
        key: { text: 0 }, cols: HISTORY_COLS,
      },
    ],
    strips: [{
      id: 'club-totals', row: 'totals',
      labels: {
        Seasons: 'seasons', Matches: 'played', Wins: 'wins', 'Win rate': 'winRate', Premierships: 'premierships',
        'Wooden spoons': 'woodenSpoons',
      },
    }],
    lists: [
      { id: 'honours', panel: 'Awards & honours', headers: ['Year', 'Player', 'Honour'], nameCell: 1 },
      { id: 'best-and-fairest', panel: 'Best and fairest', headers: ['Season', 'Player'], nameCell: 1 },
      { id: 'captains', panel: 'Captains', headers: ['Season', 'Captain'], nameCell: 1 },
      { id: 'captains', panel: 'Captains', headers: ['Season', 'Captain', 'Played as'], nameCell: 1 },
    ],
  },
  'club-compare': { tables: [] },
  'venues-index': {
    tables: [{
      id: 'venues', headers: ['Venue', 'Seasons', 'Matches'], key: { href: 0, prefix: '/venues/' },
      cols: { Matches: ['matches', 'stat'] },
    }],
  },
  venue: {
    tables: [
      {
        id: 'venue-first-latest', headers: ['', 'Date', 'Rd', 'Home', 'Score', 'Away', 'Crowd'], key: { text: 0 }, cols: MATCH_STAT,
      },
      { id: 'venue-records', headers: ['Record', 'Figure', 'Home', 'Score', 'Away', 'Date'], key: { text: 0 }, cols: {} },
      {
        id: 'venue-clubs', headers: ['Club', 'Games', 'W', 'D', 'L', 'Win %'], key: club(0),
        cols: {
          Games: ['games', 'stat'], W: ['wins', 'stat'], D: ['draws', 'stat'], L: ['losses', 'stat'], 'Win %': ['winPct', 'stat'],
        },
      },
      { id: 'venue-recent', headers: ['Date', 'Rd', 'Home', 'Score', 'Away', 'Crowd'], key: { id: 0 }, cols: MATCH_STAT },
    ],
    strips: [{
      id: 'venue-overview', row: 'overview',
      labels: { Matches: 'matches', 'Average crowd': 'avgAttendance', 'Record crowd': 'recordCrowd' },
    }],
    noteMatch: /no recorded attendance/,
  },
  'coaches-index': {
    tables: [{ id: 'coaches', headers: ['Name', 'Seasons', 'Games'], key: { id: 0 }, cols: { Games: ['games', 'stat'] } }],
  },
  coach: {
    tables: [
      {
        id: 'coach-clubs', headers: ['Club', 'Seasons', 'Games', 'W–L–D', 'Win %', 'Finals', 'GF', 'Prem'], key: club(0),
        cols: {
          Games: ['games', 'stat'], 'Win %': ['winPct', 'stat'], Finals: ['finals', 'stat'], GF: ['grandFinals', 'stat'],
          Prem: ['premierships', 'stat'],
        },
      },
      {
        id: 'coach-venues', headers: ['Venue', 'Games', 'W–L–D', 'Win %', 'Finals', 'GF', 'First', 'Most recent'], panel: /^Coaching record$/,
        key: { href: 0, prefix: '/venues/' },
        cols: { Games: ['games', 'stat'], 'Win %': ['winPct', 'stat'], Finals: ['finals', 'stat'], GF: ['grandFinals', 'stat'] },
      },
    ],
    strips: [{
      id: 'coach-totals', row: 'career',
      labels: { Games: 'games', 'Win %': 'winPct', Finals: 'finals', 'Grand Finals': 'grandFinals', Premierships: 'premierships' },
    }],
    noteMatch: /not a club on record|No canonical coaching|No qualifying/,
  },
  'coach-compare': { tables: [] },
};
