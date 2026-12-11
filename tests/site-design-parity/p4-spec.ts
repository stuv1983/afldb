// tests | Declarative P4 parity spec of Classic tables cards and keys
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { clean, findAll, findFirst, hasClass, textOf, type HNode } from './html';
import type { P4RouteId } from './model';

/**
 * The Classic side of the P4 parity harness reads exactly these tables, cards and strips (the binding table is
 * `documentation/plans/PLAN-issue388-p4-parity.md`). A Classic table is recognised by its normalised header labels plus
 * the title of the enclosing `CollapsiblePanel`; a table that matches nothing is ignored. Row keys are read from the
 * markup (a link's trailing id or tail, a cell's text) or, where the markup carries none, positionally from the fixture's
 * `p4.rowIds` (Classic display order).
 */
export type Kind = 'stat' | 'text' | 'brownlow';
export type ColDef = { col: string; kind: Kind; read?: (cell: HNode) => string; contains?: true };
export type ReadOpts = { valueKind: 'stat' | 'brownlow' };

export type P4Table = {
  id: string;
  /** P5: overrides `id` per table node (`squad-<club slug>` is read from the section's club link); `id` stays the family name. */
  idOf?: (table: HNode) => string;
  match: (headers: string[], panel: string) => boolean;
  /** Reads the row key from the cells; absent when the table is positional (the fixture lists its row ids). */
  key?: (cells: HNode[]) => string;
  cols: (index: number, header: string, opts: ReadOpts) => ColDef | ColDef[] | undefined;
  /** P5: a column whose kind depends on the row (the compare table's "Brownlow votes" row); takes precedence over `cols`. */
  rowCols?: (row: string, index: number, header: string, opts: ReadOpts) => ColDef | ColDef[] | undefined;
};

export type P4Spec = {
  tables: P4Table[];
  /** `.stat-strip` blocks: label to column key, one row. */
  strips?: { id: string; row: string; labels: Record<string, string> }[];
  /** Strip tiles that name a source round (first-kick-goal highlights): each labelled `.stat` is a row with `season` and `round`. */
  tiles?: { id: string; labels: Record<string, string> }[];
  /** Card groups (`a.card`) inside the `section` whose `h2` is `heading` (or the whole page when null). */
  cards?: { id: string; heading: string | null; prefix: string }[];
  /** Link groups read from one element (a pager, a subtitle): the row's links and child text. */
  groups?: { id: string; row: string; find: (root: HNode) => HNode | undefined; whole?: true }[];
  /** `p.subtitle` segments (split on " · ") are texts a design must show. */
  subtitle?: true;
  /** P5: `ul.ruled-list` rows inside the `section.section` whose `h2` is `heading`; row = the first link's path, cells `title` and `detail` (text). */
  lists?: { id: string; heading: string }[];
};

const a = (n: HNode): boolean => n.tag === 'a';
const firstLink = (cell?: HNode): HNode | undefined => (cell ? findFirst(cell, a) : undefined);
const hrefOf = (cell?: HNode): string => (firstLink(cell)?.attrs.href ?? '').replace(/[?#].*$/, '');
export const cellText = (cell?: HNode): string => (cell ? clean(textOf(cell)) : '');
/** The trailing digits of the cell's first link, or ''. */
export const idOf = (cell?: HNode): string => hrefOf(cell).match(/(\d+)$/)?.[1] ?? '';
/** The cell's first link after `prefix`, or ''. */
export const tailOf = (cell: HNode | undefined, prefix: string): string => {
  const href = hrefOf(cell);
  return href.startsWith(prefix) ? href.slice(prefix.length) : '';
};
const linkText = (cell: HNode): string => { const l = firstLink(cell); return l ? clean(textOf(l)) : ''; };
export const mutedText = (cell: HNode): string => { const m = findFirst(cell, (n) => n.tag === 'span' && hasClass(n, 'muted')); return m ? clean(textOf(m)) : ''; };
/** The name a player cell shows: its first link, else its first span, else its leading text (never a badge or flag). */
export const nameOnly = (cell: HNode): string => {
  const node = findFirst(cell, (n) => n.tag === 'a' || n.tag === 'span');
  if (node) return clean(textOf(node));
  return clean(cell.children.find((c): c is string => typeof c === 'string' && clean(c) !== '') ?? '');
};
/** The text of every `.note` in the cell, space separated. */
export const notesOf = (cell: HNode): string => findAll(cell, (n) => hasClass(n, 'note')).map((n) => clean(textOf(n))).join(' ');
export const metaOf = (cell: HNode): string => { const m = findFirst(cell, (n) => hasClass(n, 'meta')); return m ? clean(textOf(m)) : ''; };

/** Text normalisers a design cell goes through as well, keyed `table.col` (a flag cell is compared by its tokens, not its spacing). */
const tokens = (words: string[], ci = false) => (text: string): string => words
  .filter((w) => (ci ? text.toLowerCase().includes(w.toLowerCase()) : text.includes(w))).join(',');
const STATUS_WORDS = {
  voteCount: ['Winner', 'Recorded ineligible'], nomination: ['winner', 'Ineligible'], inductee: ['Legend', 'Removed'], role: ['(c)', '(vc)'],
};
export const NORMALISE: Record<string, (text: string) => string> = {
  'vote-count.status': tokens(STATUS_WORDS.voteCount),
  'nominations.status': tokens(STATUS_WORDS.nomination, true),
  'all-inductees.status': tokens(STATUS_WORDS.inductee),
  'members.roles': tokens(STATUS_WORDS.role),
  'under22-winners.roles': tokens(STATUS_WORDS.role),
};
const status = (words: string[], ci = false) => (cell: HNode): string => tokens(words, ci)(clean(textOf(cell)));

export const stat = (col: string): ColDef => ({ col, kind: 'stat' });
export const txt = (col: string, read?: (c: HNode) => string, contains?: true): ColDef => ({ col, kind: 'text', read, contains });
export const bv = (col: string): ColDef => ({ col, kind: 'brownlow' });
export const at = (map: Record<number, ColDef | ColDef[]>) => (i: number): ColDef | ColDef[] | undefined => map[i];
export const named = (map: Record<string, ColDef | ColDef[]>) => (_i: number, header: string): ColDef | ColDef[] | undefined => map[header];
export const panelIs = (title: string, n: number) => (h: string[], p: string): boolean => p === title && h.length === n;
export const withHeaders = (title: string, ...need: string[]) => (h: string[], p: string): boolean => p === title && need.every((x) => h.includes(x));

const N_STAT_LABELS: Record<string, string> = {
  D: 'disposals', K: 'kicks', HB: 'handballs', M: 'marks', T: 'tackles', G: 'goals', B: 'behinds', HO: 'hitouts',
};

const recordCategory: P4Spec = {
  subtitle: true,
  tables: [
    {
      id: 'career', match: panelIs('Career leaders', 6), key: (c) => idOf(c[1]),
      cols: (i, _h, o) => at({ 0: txt('rank'), 2: txt('clubs'), 3: txt('span'), 4: { col: 'value', kind: o.valueKind }, 5: stat('games') })(i),
    },
    {
      id: 'match', match: panelIs('Match performances', 6), key: (c) => `${idOf(c[1])}-${idOf(c[5])}`,
      cols: at({
        0: txt('rank'), 2: stat('value'), 3: txt('club'), 4: txt('opponent'),
        5: [txt('round', linkText), txt('date', mutedText)],
      }),
    },
    {
      id: 'season', match: panelIs('Season leaders', 6),
      key: (c) => `${idOf(c[1])}-${cellText(c[4])}-${tailOf(c[3], '/clubs/') || 'none'}`,
      cols: at({ 0: txt('rank'), 2: stat('value'), 3: txt('club'), 4: txt('season'), 5: stat('games') }),
    },
  ],
};

export const P4_SPEC: Record<P4RouteId, P4Spec> = {
  'records-index': { subtitle: true, tables: [], cards: [{ id: 'record-boards', heading: null, prefix: '/records/' }] },
  'record-category': recordCategory,
  'records-after-siren': {
    tables: [
      {
        id: 'most-attempts', match: panelIs('Most attempts', 5), key: (c) => idOf(c[0]),
        cols: at({ 0: txt('occurrences', notesOf, true), 1: stat('attempts'), 2: stat('goals'), 3: stat('behinds'), 4: stat('misses') }),
      },
      {
        id: 'most-goals', match: panelIs('Most goals', 4), key: (c) => idOf(c[0]),
        cols: at({ 0: txt('occurrences', notesOf, true), 1: stat('goals'), 2: stat('goalsToWin'), 3: stat('goalsToDraw') }),
      },
    ],
  },
  'records-coaches': {
    tables: [
      {
        id: 'most-games', match: panelIs('Most games coached', 9), key: (c) => idOf(c[1]),
        cols: at({
          0: txt('rank'), 2: txt('span'), 3: stat('games'), 4: txt('record'), 5: stat('winPct'), 6: stat('finals'),
          7: stat('grandFinals'), 8: stat('premierships'),
        }),
      },
      {
        id: 'best-win-pct', match: panelIs('Best win percentage', 6), key: (c) => idOf(c[1]),
        cols: at({ 0: txt('rank'), 2: txt('span'), 3: stat('games'), 4: stat('winPct'), 5: stat('premierships') }),
      },
    ],
  },
  'records-family': {
    tables: [{
      id: 'families', match: panelIs('Family leaderboard', 4),
      cols: at({ 0: txt('rank'), 1: txt('members', metaOf, true), 2: stat('linkedMembers'), 3: stat('combinedGames') }),
    }],
    strips: [{ id: 'family-summary', row: 'summary', labels: { 'Linked families': 'families', 'Linked players': 'linkedPlayers' } }],
  },
  'records-father-son': {
    tables: [{
      id: 'father-son', match: panelIs('Father–son selections', 5),
      cols: at({ 0: txt('father', nameOnly), 1: txt('fatherGames'), 2: txt('son', nameOnly), 3: txt('sonGames'), 4: txt('combinedGames') }),
    }],
    strips: [{
      id: 'father-son-summary', row: 'summary',
      labels: { 'Recorded selections': 'total', 'Both linked': 'bothLinked', 'At least one unlinked': 'oneUnlinked' },
    }],
  },
  'records-first-kick-goal': {
    tables: [
      {
        id: 'players', match: panelIs('Every recognised player', 6),
        cols: at({ 1: txt('club'), 2: txt('season'), 3: txt('round'), 4: txt('opponent'), 5: txt('note') }),
      },
      {
        id: 'by-club', match: panelIs('By club', 4), key: (c) => tailOf(c[0], '/clubs/'),
        cols: at({ 1: stat('players'), 2: txt('first'), 3: txt('last') }),
      },
      {
        id: 'by-decade', match: panelIs('By decade', 2), key: (c) => cellText(c[0]).replace(/s$/, ''),
        cols: at({ 1: stat('players') }),
      },
    ],
    strips: [{
      id: 'summary', row: 'summary',
      labels: { 'Recognised players': 'total', 'Multiple kicks': 'multiKick', 'Only career goal': 'onlyCareerGoal' },
    }],
    tiles: [{ id: 'highlights', labels: { Earliest: 'earliest', 'Most recent': 'latest' } }],
  },
  'awards-index': {
    subtitle: true,
    tables: [
      {
        id: 'under22-leaders', match: (h, p) => p === '' && h.join('|') === 'Player|Selections|Seasons',
        key: (c) => idOf(c[0]) || cellText(c[0]),
        cols: at({ 1: stat('selections'), 2: txt('seasons') }),
      },
      {
        id: 'under22-winners', match: (h, p) => p === '' && h.join('|') === 'Season|Player|Position',
        cols: at({ 0: txt('season'), 1: [txt('player', nameOnly), txt('roles', status(STATUS_WORDS.role))], 2: txt('position') }),
      },
    ],
    cards: [
      { id: 'brownlow-card', heading: 'Brownlow Medal', prefix: '/' },
      { id: 'awards-honour_team', heading: 'Representative teams', prefix: '/awards/' },
      { id: 'awards-award', heading: 'Competition awards', prefix: '/awards/' },
      { id: 'awards-club_best_and_fairest', heading: 'Club best-and-fairest', prefix: '/awards/' },
      { id: 'awards-draft_pick', heading: 'Draft', prefix: '/awards/' },
      { id: 'hall-of-fame-card', heading: 'Hall of Fame', prefix: '/' },
      { id: 'honour-teams', heading: 'Teams of the century', prefix: '/honour-teams/' },
      { id: 'elsewhere', heading: 'Elsewhere in AFLDB', prefix: '/' },
    ],
  },
  award: {
    tables: [
      {
        id: 'nominations-by-season', match: panelIs('Nominations by season', 3), key: (c) => cellText(c[0]),
        cols: at({ 1: stat('nominations'), 2: txt('winner') }),
      },
      {
        id: 'teams-by-season', match: panelIs('Teams by season', 3), key: (c) => cellText(c[0]),
        cols: at({ 1: stat('selected'), 2: txt('captain') }),
      },
      {
        id: 'multiple-winners', match: panelIs('Multiple winners', 3), key: (c) => idOf(c[0]) || cellText(c[0]),
        cols: at({ 1: stat('wins'), 2: txt('seasons') }),
      },
      {
        id: 'nominations-by-club', match: panelIs('Nominations by club', 3), key: (c) => tailOf(c[0], '/clubs/'),
        cols: at({ 1: stat('nominations'), 2: stat('winners') }),
      },
      {
        id: 'winners', match: withHeaders('Every winner', 'Season', 'Player', 'Club'),
        cols: named({ Season: txt('season'), Player: txt('player', nameOnly), Club: txt('club'), Votes: txt('votes') }),
      },
    ],
    strips: [{
      id: 'award-summary', row: 'summary',
      labels: { Seasons: 'seasons', Winners: 'winners', Selections: 'winners', Nominations: 'nominations', 'Unlinked names': 'unlinked' },
    }],
  },
  'award-season': {
    tables: [
      {
        id: 'members', match: (h, p) => (p === 'Winner' || p === 'The team') && h.includes('Player') && h.includes('Club'),
        cols: named({
          Position: txt('position'), Player: [txt('player', nameOnly), txt('roles', status(STATUS_WORDS.role))], Club: txt('club'), Note: txt('note'),
        }),
      },
      {
        id: 'nominations', match: withHeaders('Round-by-round nominations', 'Rd', 'Player', 'Club', 'Opponent'),
        cols: (_i, header) => {
          if (header === 'Rd') return txt('round');
          if (header === 'Player') return [txt('player', nameOnly), txt('status', status(STATUS_WORDS.nomination, true))];
          if (header === 'Club') return txt('club');
          if (header === 'Opponent') return txt('opponent');
          return N_STAT_LABELS[header] ? stat(N_STAT_LABELS[header]) : undefined;
        },
      },
    ],
    groups: [{ id: 'pager', row: 'seasons', find: (root) => findFirst(root, (n) => n.tag === 'nav' && hasClass(n, 'pagination')) }],
  },
  'brownlow-index': {
    subtitle: true,
    tables: [
      {
        id: 'leaders', match: panelIs('Career vote leaders', 5), key: (c) => idOf(c[1]),
        cols: at({ 0: txt('rank'), 2: bv('votes'), 3: bv('medals'), 4: stat('games') }),
      },
      {
        id: 'winners', match: panelIs('Winners by season', 4), key: (c) => `${tailOf(c[0], '/brownlow/')}-${idOf(c[1])}`,
        cols: at({ 0: txt('season'), 2: txt('club'), 3: bv('votes') }),
      },
      {
        id: 'multiple', match: panelIs('Multiple winners', 3), key: (c) => idOf(c[0]),
        cols: at({ 1: stat('medals'), 2: txt('seasons') }),
      },
    ],
  },
  'brownlow-year': {
    subtitle: true,
    tables: [{
      id: 'vote-count', match: panelIs('Full vote count', 5), key: (c) => idOf(c[1]),
      cols: at({ 0: bv('voteRank'), 2: bv('votes'), 3: stat('games'), 4: txt('status', status(STATUS_WORDS.voteCount)) }),
    }],
    groups: [{ id: 'subtitle', row: 'winners', whole: true, find: (root) => findFirst(root, (n) => n.tag === 'p' && hasClass(n, 'subtitle')) }],
  },
  'hall-of-fame': {
    subtitle: true,
    tables: [
      {
        id: 'legends', match: panelIs('Legends', 4),
        cols: at({ 0: txt('name', nameOnly), 1: txt('elevated'), 2: txt('club'), 3: txt('career') }),
      },
      {
        id: 'all-inductees', match: panelIs('All inductees', 5),
        cols: at({
          0: txt('inducted'), 1: [txt('name', nameOnly), txt('status', status(STATUS_WORDS.inductee))],
          2: txt('category'), 3: txt('club'), 4: txt('career'),
        }),
      },
    ],
    strips: [{ id: 'hall-summary', row: 'summary', labels: { Inductees: 'inductees', Legends: 'legends', 'With an AFLDB record': 'linked' } }],
  },
  'honour-team': {
    subtitle: true,
    tables: [{
      id: 'selections', match: withHeaders('Selections', 'Player', 'Club'),
      cols: named({ Position: txt('position'), Player: txt('player', nameOnly), Club: txt('club'), Role: txt('role') }),
    }],
  },
};
