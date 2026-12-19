// tests | Declarative P6 parity spec of Classic AFLW tables and strips
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { clean, findAll, findFirst, hasClass, textOf, type HNode } from './html';
import type { P6RouteId } from './model';
import { cellText, mutedText, nameOnly, panelIs, tailOf } from './p4-spec';

/**
 * The Classic side of the P6 parity harness reads exactly these tables, strips and row groups (the binding table is
 * `documentation/plans/PLAN-issue388-p6-parity.md`). AFLW values are NOT read through the whole-text "dash is not recorded"
 * detector the AFL routes use: `NOT_RECORDED` and the literal dashes Classic prints on AFLW pages are the same glyph, and only
 * the `.not-recorded` element marks a not-recorded cell. A column therefore declares what it is:
 *
 * - `n`  a statistic typed `number` (never null): `aflw-zero` where the text is `0`; joins the statistic sets;
 * - `nr` a statistic whose cell carries `.not-recorded` when missing (the 2017-2021 scorer): `not-recorded` iff marked;
 * - `t`  Classic's exact text, compared whole: `absent` where it is a dash, `––`, empty or a declared absence sentence;
 * - `s`  as `t`, and the figure may be negative (`signed`): metres gained, fantasy points and their per-game averages.
 */
export type P6Kind = 'n' | 'nr' | 't' | 's';
export type P6Col = { col: string; kind: P6Kind; read?: (cell: HNode) => string; absentTexts?: string[] };

export const n = (col: string, read?: (cell: HNode) => string): P6Col => ({ col, kind: 'n', read });
export const nr = (col: string, read?: (cell: HNode) => string): P6Col => ({ col, kind: 'nr', read });
export const t = (col: string, read?: (cell: HNode) => string, absentTexts?: string[]): P6Col => ({ col, kind: 't', read, absentTexts });
export const s = (col: string, read?: (cell: HNode) => string): P6Col => ({ col, kind: 's', read });

export type P6Table = {
  id: string;
  /** Overrides `id` per table node (`team-sheet-<code>`, `ladder-<conference>`); `id` stays the family name. */
  idOf?: (table: HNode) => string;
  match: (headers: string[], panel: string) => boolean;
  /** Row key from the cells; absent when the table has no key in its markup (scoring events: 1-based position = `eventSeq`). */
  key?: (cells: HNode[]) => string;
  cols: (index: number, header: string) => P6Col | P6Col[] | undefined;
  /** Column keys this table may legitimately omit (a fixture proves the omission). */
  omittable?: string[];
};

/** A `.stat-strip`: label to column (`labels`), or positional (`values` and `labelCols`) when the labels are club names. */
export type P6Strip = {
  id: string;
  row: string;
  find?: (root: HNode) => HNode | undefined;
  labels?: Record<string, P6Col>;
  values?: P6Col[];
  labelCols?: string[];
};

/** Row groups read by element: ledger rows, meters, cards, chips, the sort links and the pager. */
export type P6Rows = {
  id: string;
  find: (root: HNode) => HNode[];
  key: (node: HNode, index: number) => string;
  cols?: Record<string, P6Col & { read: (node: HNode) => string }>;
  segments?: (node: HNode) => string[];
};

export type P6Spec = {
  tables: P6Table[];
  strips?: P6Strip[];
  rows?: P6Rows[];
  /** `ul.ruled-list` rows inside the `section.section` whose `h2` is `heading` (match search "Example searches"). */
  lists?: { id: string; heading: string }[];
};

export const linkText = (cell?: HNode): string => {
  const link = cell && findFirst(cell, (x) => x.tag === 'a');
  return link ? clean(textOf(link)) : '';
};
const mutedDiv = (cell: HNode): string => {
  const m = findFirst(cell, (x) => x.tag === 'div' && hasClass(x, 'muted'));
  return m ? clean(textOf(m)) : mutedText(cell);
};
const aflw = (kind: 'players' | 'clubs' | 'seasons' | 'matches'): string => `/aflw/${kind}/`;
const key = (kind: 'players' | 'clubs' | 'seasons' | 'matches', index: number) => (c: HNode[]): string => tailOf(c[index], aflw(kind));
const rootOf = (node: HNode): HNode => { let r = node; while (r.parent) r = r.parent; return r; };
const find1 = (cls: string) => (root: HNode): HNode | undefined => findFirst(root, (x) => hasClass(x, cls));
const navLabel = (label: string) => (root: HNode): HNode[] => findAll(root, (x) => x.tag === 'nav' && x.attrs['aria-label'] === label);
const wholeText = (node: HNode): string => clean(textOf(node));

const panelNode = (node: HNode): HNode | null => {
  let up: HNode | null = node.parent;
  while (up && !(up.tag === 'details' && hasClass(up, 'table-details'))) up = up.parent;
  return up;
};
const panelTitle = (node: HNode): string => {
  const panel = panelNode(node);
  const heading = panel && findFirst(panel, (x) => /^h[2-4]$/.test(x.tag));
  return heading ? clean(textOf(heading)) : '';
};

/** The club code of a match page team sheet: its panel title is `<club name> — team sheet`, the score strip links name to code. */
const teamSheetId = (table: HNode): string => {
  const name = panelTitle(table).replace(/ — team sheet$/, '');
  const strip = findFirst(rootOf(table), (x) => hasClass(x, 'stat-strip'));
  const link = strip && findAll(strip, (x) => x.tag === 'a' && (x.attrs.href ?? '').startsWith('/aflw/clubs/'))
    .find((a) => clean(textOf(a)) === name);
  return `team-sheet-${link ? (link.attrs.href ?? '').slice('/aflw/clubs/'.length) : name}`;
};

/** Ladder tables: the panel title is `Ladder` or `Ladder — Conference <X>`; the id is Classic's section id (`ladder`, `ladder-<X>`). */
const ladderId = (table: HNode): string => {
  const conference = /^Ladder — Conference (.+)$/.exec(panelTitle(table))?.[1];
  return conference ? `ladder-${conference}` : 'ladder';
};

const MATCH_COLS: P6Col[] = [t('date'), t('season'), t('round'), t('home'), t('score'), t('away'), t('margin'), t('venue')];

export const P6_SPEC: Partial<Record<P6RouteId, P6Spec>> = {
  'aflw-home': {
    strips: [{ id: 'overview', row: 'summary', labels: { Players: n('players'), Matches: n('matches'), Seasons: n('seasons'), 'Player games': n('playerGames') } }],
    tables: [],
    rows: [
      {
        id: 'vault', find: (root) => findAll(root, (x) => x.tag === 'div' && hasClass(x, 'ledger-row')),
        key: (node) => tailOf(node, aflw('matches')),
        cols: {
          fixture: { ...t('fixture'), read: (x) => wholeText(findFirst(x, (y) => hasClass(y, 'fixture')) ?? x) },
          note: { ...t('note'), read: (x) => wholeText(findFirst(x, (y) => hasClass(y, 'ledger-note')) ?? x) },
          score: { ...t('score'), read: (x) => wholeText(findFirst(x, (y) => hasClass(y, 'score')) ?? x) },
          when: { ...t('when'), read: (x) => wholeText(findFirst(x, (y) => hasClass(y, 'when')) ?? x) },
        },
      },
      {
        id: 'leaders', find: (root) => findAll(root, (x) => x.tag === 'div' && hasClass(x, 'meter')),
        key: (node) => tailOf(node, aflw('players')),
        cols: {
          player: { ...t('player'), read: (x) => linkText(x) },
          value: { ...n('value'), read: (x) => wholeText(findFirst(x, (y) => hasClass(y, 'meter-value')) ?? x) },
        },
      },
      {
        id: 'browse', find: (root) => findAll(root, (x) => x.tag === 'a' && hasClass(x, 'card')),
        key: (node) => (node.attrs.href ?? '').replace(/^\//, '') || 'afl',
        segments: (node) => [clean(textOf(findFirst(node, (y) => y.tag === 'h3') ?? node)), clean(textOf(findFirst(node, (y) => hasClass(y, 'meta')) ?? node))],
      },
      {
        id: 'chips', find: (root) => findAll(root, (x) => x.tag === 'a' && hasClass(x, 'chip')),
        key: (node) => node.attrs.href ?? '',
        segments: (node) => [wholeText(node)],
      },
    ],
  },
  'aflw-clubs': {
    tables: [{
      id: 'clubs', match: panelIs('Club records', 9), key: key('clubs', 0),
      cols: (i) => [
        [t('club', linkText), t('span', mutedDiv)], n('seasons'), n('played'), t('wdl'), t('winPct'), n('finals'), t('prem'), n('for'), n('against'),
      ][i],
    }],
  },
  'aflw-club': {
    strips: [{
      id: 'club-summary', row: 'summary',
      labels: { Matches: n('matches'), Wins: n('wins'), 'Win %': t('winPct'), Finals: n('finals'), Premierships: n('premierships') },
    }],
    tables: [
      {
        id: 'season-by-season', match: panelIs('Season by season', 7),
        key: (c) => `${tailOf(c[0], aflw('seasons'))}${cellText(c[1]) === '—' ? '' : `-${cellText(c[1])}`}`,
        cols: (i) => [t('season', linkText), t('conference'), t('ladder'), t('played'), t('wdl'), t('pct'), t('premier')][i],
      },
      {
        id: 'players', match: panelIs('Players', 7), key: key('players', 0),
        cols: (i) => [t('player', nameOnly), t('clubs'), n('games'), n('goals'), n('disposals'), n('marks'), n('tackles')][i],
      },
    ],
  },
  'aflw-match-search': {
    tables: [{ id: 'results', match: panelIs('Matches', 8), key: key('matches', 0), cols: (i) => MATCH_COLS[i] }],
    lists: [{ id: 'examples', heading: 'Example searches' }],
    rows: [{ id: 'pager', find: (root) => findAll(root, (x) => x.tag === 'nav' && hasClass(x, 'pagination')), key: () => 'summary', cols: { text: { ...t('text'), read: wholeText } } }],
  },
  'aflw-match': {
    strips: [{
      id: 'scoreboard', row: 'summary', find: find1('stat-strip'),
      values: [t('home'), t('away'), t('margin')], labelCols: ['homeLabel', 'awayLabel', 'marginLabel'],
    }],
    tables: [
      {
        id: 'team-sheet', idOf: teamSheetId, match: (h, p) => p.endsWith(' — team sheet') && h.length === 14, key: key('players', 1),
        cols: (i) => [t('jumper'), t('player', nameOnly), t('pos'), n('goals'), n('behinds'), n('kicks'), n('handballs'), n('disposals'), n('contested'),
          n('marks'), n('tackles'), n('hitouts'), s('metres'), s('fantasy')][i],
      },
      {
        id: 'scoring-progression', match: (h, p) => p === 'Scoring progression' && (h.length === 5 || h.length === 6),
        omittable: ['scorer'],
        cols: (_i, header) => ({
          Qtr: t('quarter'), Clock: t('clock'), Club: t('club', linkText), Score: t('event'), Scorer: nr('scorer'), Progressive: t('progressive'),
        } as Record<string, P6Col>)[header],
      },
    ],
  },
  'aflw-players': {
    tables: [{
      id: 'players', match: panelIs('Players', 9), key: key('players', 0),
      cols: (i) => [t('player', nameOnly), t('clubs'), t('span'), n('games'), n('goals'), n('disposals'), n('marks'), n('tackles'), t('prem')][i],
    }],
    rows: [
      { id: 'sort', find: navLabel('Sort players'), key: () => 'links', cols: { text: { ...t('text'), read: wholeText } } },
      { id: 'pager', find: (root) => findAll(root, (x) => x.tag === 'nav' && hasClass(x, 'pagination')), key: () => 'summary', cols: { text: { ...t('text'), read: wholeText } } },
    ],
  },
  'aflw-player': {
    strips: [{
      id: 'player-summary', row: 'summary',
      labels: { Games: n('games'), Goals: n('goals'), Disposals: n('disposals'), 'Disposals per game': t('perGame'), Premierships: n('premierships') },
    }],
    tables: [
      { id: 'career-totals', match: panelIs('Career totals', 3), key: (c) => cellText(c[0]), cols: (i) => [undefined, s('total'), s('perGame')][i] },
      { id: 'playing-record', match: panelIs('Playing record', 2), key: (c) => cellText(c[0]), cols: (i) => [undefined, t('value')][i] },
      {
        id: 'season-by-season', match: panelIs('Season by season', 9), key: key('seasons', 0),
        cols: (i) => [t('season', linkText), t('club', linkText), n('games'), t('wdl'), n('goals'), n('disposals'), n('marks'), n('tackles'), n('finals')][i],
      },
      {
        id: 'match-log', match: panelIs('Match log', 13), key: key('matches', 0),
        cols: (i) => [t('date'), t('season'), t('round'), t('opponent', linkText), t('result'), n('goals'), n('behinds'), n('kicks'), n('handballs'),
          n('disposals'), n('marks'), n('tackles'), s('metres')][i],
      },
    ],
    rows: [{ id: 'pager', find: (root) => findAll(root, (x) => x.tag === 'nav' && hasClass(x, 'pagination')), key: () => 'summary', cols: { text: { ...t('text'), read: wholeText } } }],
  },
  'aflw-seasons': {
    // ISSUE-403: the Premier cell may read "Not yet decided" (in-progress season, no premier) as well as "No premiership awarded" (complete, none held).
    tables: [{
      id: 'seasons', match: panelIs('Seasons', 8), key: key('seasons', 0),
      cols: (i) => [t('season', linkText), n('ordinal'), t('played'), t('premier', undefined, ['No premiership awarded', 'Not yet decided']), t('matches'), n('clubs'), n('players'), t('status')][i],
    }],
  },
  'aflw-season': {
    tables: [
      {
        id: 'ladder', idOf: ladderId, match: (h, p) => /^Ladder( — Conference .+)?$/.test(p) && h.length === 10, key: key('clubs', 1),
        cols: (i) => [n('rank'), t('club'), n('played'), n('wins'), n('draws'), n('losses'), n('for'), n('against'), t('pct'), n('pts')][i],
      },
      {
        id: 'results', match: panelIs('Results', 7), key: key('matches', 0),
        cols: (i) => [t('date'), t('round'), t('home'), t('score'), t('away'), t('margin'), t('venue')][i],
      },
      {
        id: 'leaders', match: panelIs('Leading goalkickers', 4), key: key('players', 0),
        cols: (i) => [t('player', nameOnly), t('clubs'), n('games'), n('goals')][i],
      },
    ],
  },
  'aflw-venues': {
    tables: [{
      id: 'venues', match: panelIs('Venues', 3),
      key: (c) => decodeURIComponent(((c[0] && findFirst(c[0], (x) => x.tag === 'a')?.attrs.href) ?? '').replace(/^.*[?&]venue=/, '')),
      cols: (i) => [t('venue', linkText), t('seasons'), n('matches')][i],
    }],
  },
  about: { tables: [] },
  privacy: {
    tables: [{
      id: 'cookies', match: (h) => h.join('|') === 'Cookie|Purpose|Lasts|Needs consent', key: (c) => cellText(c[0]),
      cols: (i) => [undefined, t('purpose'), t('lasts'), t('consent')][i],
    }],
  },
};
