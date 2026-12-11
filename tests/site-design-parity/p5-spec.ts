// tests | Declarative P5 parity spec of Classic tables lists and groups
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { clean, closest, findAll, findFirst, hasClass, textOf, type HNode } from './html';
import type { P5RouteId } from './model';
import { bv, cellText, idOf, nameOnly, panelIs, stat, tailOf, txt, type P4Spec } from './p4-spec';

/**
 * The Classic side of the P5 parity harness reads exactly these tables, lists and groups (the binding table is
 * `documentation/plans/PLAN-issue388-p5-parity.md`). The reader is `extractClassicP4`; this spec only declares what it
 * looks for. The NL answer section, the filter form, the pager and the sort header links are reused Classic components
 * and are checked by their own helpers (`p5-classic.ts`), never as spec tables.
 */
const panelStarts = (prefix: string, n: number) => (h: string[], p: string): boolean => p.startsWith(prefix) && h.length === n;
const grp = (id: string, row: string, find: (root: HNode) => HNode | undefined, whole?: true) => ({ id, row, find, whole });
const firstOf = (cls: string) => (root: HNode): HNode | undefined => findFirst(root, (n) => hasClass(n, cls));

/** The `.stat-strip` whose text contains `needle` (the compare page has two). */
const stripWith = (needle: string) => (root: HNode): HNode | undefined => findAll(root, (n) => hasClass(n, 'stat-strip'))
  .find((n) => textOf(n).includes(needle));
const nthPanel = (i: number) => (root: HNode): HNode | undefined => findAll(root, (n) => n.tag === 'div'
  && n.parent !== null && hasClass(n.parent, 'grid-panels'))[i];
const nav = (label: string) => (root: HNode): HNode | undefined => findFirst(root, (n) => n.tag === 'nav' && n.attrs['aria-label'] === label);
const gapsDetails = (root: HNode): HNode | undefined => findAll(root, (n) => n.tag === 'details')
  .find((n) => clean(textOf(n)).includes('not comparable across these eras'));

/** The club slug in a squad section's `p.section-note` link: the table id is `squad-<slug>` (an anchor a design adds). */
const squadId = (table: HNode): string => {
  const section = closest(table, (p) => p.tag === 'section');
  const note = section && findFirst(section, (n) => n.tag === 'p' && hasClass(n, 'section-note'));
  const link = note && findFirst(note, (n) => n.tag === 'a');
  return `squad-${(link?.attrs.href ?? '').replace('/clubs/', '')}`;
};

const NL_LISTS = [
  { id: 'go-to', heading: 'Go to' }, { id: 'coaches', heading: 'Coaches' }, { id: 'clubs', heading: 'Clubs' },
  { id: 'venues', heading: 'Venues' }, { id: 'seasons', heading: 'Seasons' }, { id: 'aflw-clubs', heading: 'AFLW clubs' },
];

export const P5_SPEC: Record<P5RouteId, P4Spec> = {
  search: {
    lists: NL_LISTS,
    groups: [grp('intent', 'link', (root) => findFirst(root, (n) => n.tag === 'a' && hasClass(n, 'search-intent-link')), true)],
    tables: [
      { id: 'players', match: (h, p) => p === 'Players' && h.length === 2, key: (c) => idOf(c[0]), cols: (i) => (i === 0 ? txt('player', nameOnly) : txt('career')) },
      { id: 'aflw-players', match: (h, p) => p === 'AFLW players' && h.length === 2, key: (c) => tailOf(c[0], '/aflw/players/'), cols: (i) => (i === 0 ? txt('player', nameOnly) : txt('career')) },
      {
        id: 'player-question', match: panelStarts('Players with ', 4), key: (c) => idOf(c[0]),
        cols: (i) => [txt('player', nameOnly), txt('span'), stat('games'), stat('goals')][i],
      },
      {
        id: 'club-question', match: panelStarts('Teams with ', 7), key: (c) => `${tailOf(c[0], '/clubs/')}-${cellText(c[1])}`,
        cols: (i) => [txt('club'), txt('season'), stat('played'), stat('wins'), stat('draws'), stat('losses'), txt('ladder')][i],
      },
    ],
  },
  'search-qualifying-matches': {
    tables: [{
      id: 'matches', match: (h, p) => /^(Most recent qualifying games|Every qualifying game)$/.test(p) && h.length === 4,
      key: (c) => `${idOf(c[3])}-${tailOf(c[0], '/clubs/')}`,
      cols: (i) => [txt('club'), txt('opponent'), txt('score'), txt('match')][i],
    }],
  },
  'match-search': {
    subtitle: true,
    lists: [{ id: 'examples', heading: 'Example searches' }],
    tables: [{
      id: 'results', match: panelIs('Results', 8), key: (c) => idOf(c[0]),
      cols: (i) => [txt('date'), txt('season'), txt('round'), txt('home'), txt('score'), txt('away'), txt('margin'), txt('venue')][i],
    }],
  },
  'players-index': {
    subtitle: true,
    tables: [{
      id: 'players', match: (h, p) => p === 'Players' && h.length === 8, key: (c) => idOf(c[0]),
      cols: (i) => [txt('player', nameOnly), txt('clubs'), txt('span'), stat('games'), stat('goals'), stat('finals'), stat('premierships'), bv('brownlow')][i],
    }],
  },
  'players-compare': {
    subtitle: true,
    strips: [{ id: 'shared', row: 'summary', labels: { 'As teammates': 'together', 'As opponents': 'against' } }],
    groups: [
      grp('players-strip', 'strip', firstOf('stat-strip')),
      grp('shared-strip', 'strip', stripWith('As teammates')),
      grp('basis-nav', 'links', nav('Comparison basis'), true),
      grp('rel-nav', 'links', nav('Relationship'), true),
      grp('honours-a', 'list', nthPanel(0), true),
      grp('honours-b', 'list', nthPanel(1), true),
      grp('gaps', 'list', gapsDetails, true),
    ],
    tables: [
      {
        id: 'career', match: (h) => h[0] === 'Measure' && h.length === 4, key: (c) => cellText(c[0]),
        cols: () => undefined,
        rowCols: (row, i) => {
          if (i === 3) return txt('leader');
          if (i === 0) return undefined;
          const col = i === 1 ? 'a' : 'b';
          return row === 'Brownlow votes' ? bv(col) : stat(col);
        },
      },
      {
        id: 'statistics', match: (h) => h[0] === 'Statistic' && h.length === 4, key: (c) => cellText(c[0]),
        cols: (i) => [undefined, stat('a'), stat('b'), txt('leader')][i],
      },
      {
        id: 'match-by-match', match: panelIs('Match by match', 10), key: (c) => idOf(c[0]),
        cols: (i) => [txt('date'), txt('season'), txt('venue'), txt('relationship'), txt('aClub'), stat('aGoals'), stat('aDisposals'),
          txt('bClub'), stat('bGoals'), stat('bDisposals')][i],
      },
    ],
  },
  match: {
    subtitle: true,
    strips: [{ id: 'crowd', row: 'summary', labels: { Crowd: 'attendance' } }],
    groups: [grp('scoreboard', 'strip', firstOf('stat-strip'))],
    tables: [
      {
        id: 'periods', match: (h, p) => p === 'Quarter by quarter' && h[0] === 'Club', key: (c) => tailOf(c[0], '/clubs/'),
        cols: (i) => (i === 0 ? txt('club') : stat(`period${i}`)),
      },
      {
        id: 'squad', idOf: squadId, match: (h) => h[0].startsWith('Player') && h.length >= 9, key: (c) => idOf(c[0]),
        cols: (i) => [txt('player', nameOnly), stat('goals'), stat('behinds'), stat('kicks'), stat('handballs'), stat('disposals'),
          stat('marks'), stat('tackles'), stat('hitouts'), bv('bv')][i],
      },
    ],
  },
  'venue-matches': {
    subtitle: true,
    tables: [{
      id: 'match-history', match: panelIs('Match history', 6), key: (c) => idOf(c[0]),
      cols: (i) => [txt('date'), txt('round'), txt('home'), txt('score'), txt('away'), stat('crowd')][i],
    }],
  },
  'grid-solver': {
    subtitle: true,
    tables: [
      {
        id: 'board', match: (h, p) => p === 'The board' && h.length === 4,
        cols: (i) => (i === 0 ? undefined : txt(`square${i - 1}`)),
      },
      {
        id: 'drill-down', match: panelIs('Eligible players', 4), key: (c) => idOf(c[0]),
        cols: (i) => [txt('player', nameOnly), txt('span'), stat('games'), stat('goals')][i],
      },
    ],
  },
};
