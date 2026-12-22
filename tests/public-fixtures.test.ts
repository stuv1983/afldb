// tests | AFLDB-ISSUE-411 public fixtures: the pure model, the route and panel in all four designs, revalidation, Caddy
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
/**
 * AFLDB-ISSUE-411. No existing suite is a semantic home for the public fixture model (the admin fixture suites test
 * the mutation contract, `site-design-parity` tests the AFLDB-ISSUE-388 routes through its own harness), so this file
 * holds: the pure model (`@/lib/fixtures/public`), the route `/seasons/[year]/fixtures` rendered for Classic and the
 * three designs with the query module mocked (same cells, same order, same empty state), the club panel in all four,
 * the admin revalidation allowlist and fan-out, and the Caddy path-shape allow-list for the new child path.
 * The SQL (void excluded, played resolution, AFL only) is proven against PostgreSQL in
 * `tests/integration/public-fixtures.test.ts`.
 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PublicFixtureRow } from '@/lib/fixtures/public';
import { transitionReason } from '@/lib/acquisition/afl-api-fixture-writer';
import {
  CLUB_PANEL_LIMIT, DATE_TBC, LOCAL_TIME, TIME_TBC, VENUE_TBC,
  clubUpcomingPanel, fixtureState, formatFixtureDate, formatFixtureTime, formatRecordedDate, groupFixtureRounds,
  publicStatusReason, roundAnchor, selectClubUpcoming, toFixtureView, venueTimeZone, zoneAbbreviation,
} from '@/lib/fixtures/public';

import { clean, closest, findAll, parseHtml, textOf, type HNode } from './site-design-parity/html';

// ---- module mocks for the route render --------------------------------------------------------------------------

const mockState = vi.hoisted(() => ({
  design: 'classic' as string,
  rows: [] as unknown[],
  recordedOn: null as string | null,
  season: { year: 2027, league: 'AFL' } as Record<string, unknown> | null,
  notFound: 0,
}));

vi.mock('@/lib/site-design', () => ({ getEffectiveSiteDesign: async () => mockState.design }));
vi.mock('@/db/client', () => ({ sql: vi.fn() }));
vi.mock('@/db/queries/fixtures', () => ({
  getSeasonFixtures: async () => ({ rows: mockState.rows, recordedOn: mockState.recordedOn }),
  listFixtureSeasons: async () => [2027],
  getSeasonFixtureCount: async () => mockState.rows.length,
  getClubFixtures: async () => mockState.rows,
}));
vi.mock('@/db/queries/seasons', () => ({ getSeason: async () => mockState.season }));
vi.mock('next/navigation', () => ({
  notFound: () => { mockState.notFound += 1; throw new Error('NEXT_NOT_FOUND'); },
  permanentRedirect: () => { throw new Error('NEXT_REDIRECT'); },
  redirect: () => { throw new Error('NEXT_REDIRECT'); },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}));

// ---- synthetic rows ---------------------------------------------------------------------------------------------

let seq = 0;
function row(over: Partial<PublicFixtureRow> = {}): PublicFixtureRow {
  seq += 1;
  return {
    fixtureKey: `fx-${String(seq).padStart(3, '0')}`,
    season: 2027,
    roundCode: '1',
    roundNumber: 1,
    roundType: 'home_and_away',
    matchDate: '2027-03-12',
    matchTime: '19:40',
    venueSlug: 'mcg',
    venueName: 'M.C.G.',
    venueState: null,
    venueCountry: 'Australia',
    homeClubId: 1,
    homeClubSlug: 'carlton',
    homeClubName: 'Carlton',
    homePlaceholder: null,
    awayClubId: 2,
    awayClubSlug: 'richmond',
    awayClubName: 'Richmond',
    awayPlaceholder: null,
    status: 'scheduled',
    statusReason: null,
    confirmation: 'confirmed',
    exactCount: 0,
    exactMatchId: null,
    swappedCount: 0,
    swappedMatchId: null,
    sourceKey: 'manual_admin_edit',
    ...over,
  };
}

/** The real strings the AFL API fixture writer stores (`afl-api-fixture-writer.ts` `transitionReason`). */
const PROVIDER_CANCELLED = transitionReason({
  kind: 'cancelled', providerId: 'CD_M20270140101', providerStatus: 'CANCELLED', season: 2027, homeClubHist: 'x', awayClubHist: 'y',
})!;
const PROVIDER_ABANDONED = transitionReason({
  kind: 'abandoned', providerId: 'CD_M20270140102', providerStatus: 'ABANDONED', season: 2027, homeClubHist: 'x', awayClubHist: 'y',
})!;

/** Every edge case the issue names, across H&A rounds and finals. */
function edgeCaseSeason(): PublicFixtureRow[] {
  seq = 0;
  return [
    row({ roundCode: '10', roundNumber: 10, matchDate: '2027-05-20' }),
    row({ matchDate: null, matchTime: null, confirmation: 'unconfirmed' }),
    row({ matchTime: null }),
    row({ venueSlug: null, venueName: null }),
    row({ venueSlug: null, venueName: 'Barossa Park' }),
    row({ status: 'cancelled', statusReason: 'Postponed indefinitely by the AFL' }),
    row({ exactCount: 1, exactMatchId: 9001, matchDate: '2027-03-11', matchTime: '19:30' }),
    row({ swappedCount: 1, swappedMatchId: 9002, matchDate: '2027-03-13' }),
    row({ exactCount: 1, exactMatchId: 9003, swappedCount: 1, swappedMatchId: 9004 }),
    row({ roundCode: '2', roundNumber: 2, matchDate: null, matchTime: null }),
    row({
      roundCode: 'QF', roundNumber: null, roundType: 'qualifying_final', matchDate: null, matchTime: null,
      homeClubId: null, homeClubSlug: null, homeClubName: null, homePlaceholder: '1st',
      awayClubId: null, awayClubSlug: null, awayClubName: null, awayPlaceholder: '4th', confirmation: 'unconfirmed',
    }),
    row({
      roundCode: 'GF', roundNumber: null, roundType: 'grand_final', matchDate: '2027-09-25', matchTime: '14:30',
      homeClubId: null, homeClubSlug: null, homeClubName: null, homePlaceholder: 'Winner of PF1',
      awayClubId: null, awayClubSlug: null, awayClubName: null, awayPlaceholder: 'Winner of PF2',
      confirmation: 'unconfirmed',
    }),
    row({ roundCode: 'EF', roundNumber: null, roundType: 'elimination_final', matchDate: '2027-09-03' }),
    row({ venueState: 'VIC', matchDate: '2027-03-12', matchTime: '19:40' }),
    row({ venueState: 'QLD', venueSlug: 'gabba', venueName: 'Gabba', matchDate: '2027-03-12', matchTime: '19:40' }),
    // AFLDB-ISSUE-411 review M-1: provider cancellations carry the writer's own provenance reason.
    row({ roundCode: '2', roundNumber: 2, status: 'cancelled', sourceKey: 'afl_api', statusReason: PROVIDER_CANCELLED }),
    row({ roundCode: '2', roundNumber: 2, status: 'cancelled', sourceKey: 'afl_api', statusReason: PROVIDER_ABANDONED }),
  ];
}

// ---- the pure model ---------------------------------------------------------------------------------------------

describe('fixture model: dates, times and TBC (never invented)', () => {
  it('formats a stored calendar date from its parts; NULL and impossible dates are "Date TBC"', () => {
    expect(formatFixtureDate('2027-03-12')).toBe('Fri 12 Mar');
    expect(formatFixtureDate('2027-03-12', true)).toBe('Fri 12 Mar 2027');
    expect(formatFixtureDate(null)).toBe(DATE_TBC);
    expect(formatFixtureDate('2027-02-30')).toBe(DATE_TBC);
  });

  it('formats HH:MM on a 12-hour clock; NULL is "TBC", never "12:00 am" or 0', () => {
    expect(formatFixtureTime('19:40')).toBe('7:40 pm');
    expect(formatFixtureTime('12:05')).toBe('12:05 pm');
    expect(formatFixtureTime('00:30')).toBe('12:30 am');
    expect(formatFixtureTime(null)).toBe(TIME_TBC);
    expect(formatFixtureTime('')).toBe(TIME_TBC);
    expect(formatFixtureTime('7.40pm')).toBe('7.40pm');
  });

  it('a view never renders 0, "12:00 am" or an empty string for a missing value', () => {
    const view = toFixtureView(row({ matchDate: null, matchTime: null, venueSlug: null, venueName: null }));
    expect([view.dateText, view.timeText, view.zoneText, view.venue]).toEqual([DATE_TBC, TIME_TBC, null, null]);
    expect(JSON.stringify(view)).not.toMatch(/12:00 am|"0"/);
  });

  it('formats the recorded date (UTC calendar date) and refuses anything else', () => {
    expect(formatRecordedDate('2026-11-01')).toBe('1 Nov 2026');
    expect(formatRecordedDate(null)).toBeNull();
    expect(formatRecordedDate('yesterday')).toBeNull();
  });
});

describe('fixture model: time zones come only from stored data, never assumed', () => {
  it('maps Australian states to their zone, and nothing else', () => {
    expect(venueTimeZone('VIC', 'Australia')).toBe('Australia/Melbourne');
    expect(venueTimeZone('Queensland', 'Australia')).toBe('Australia/Brisbane');
    expect(venueTimeZone('W.A.', 'Australia')).toBe('Australia/Perth');
    expect(venueTimeZone(null, 'Australia')).toBeNull();
    expect(venueTimeZone('Wellington', 'Australia')).toBeNull();
    expect(venueTimeZone('VIC', 'New Zealand')).toBeNull();
    expect(venueTimeZone('Shanghai', 'China')).toBeNull();
  });

  it('labels standard and daylight time from the stored local date and time', () => {
    expect(zoneAbbreviation('VIC', 'Australia', '2027-03-12', '19:40')).toBe('AEDT');
    expect(zoneAbbreviation('VIC', 'Australia', '2027-06-12', '19:40')).toBe('AEST');
    expect(zoneAbbreviation('NSW', 'Australia', '2027-04-04', '19:40')).toBe('AEST'); // DST ends 4 Apr 2027, 3 am
    expect(zoneAbbreviation('QLD', 'Australia', '2027-03-12', '19:40')).toBe('AEST');
    expect(zoneAbbreviation('SA', 'Australia', '2027-03-12', '19:40')).toBe('ACDT');
    expect(zoneAbbreviation('NT', 'Australia', '2027-03-12', '19:40')).toBe('ACST');
    expect(zoneAbbreviation('WA', 'Australia', '2027-03-12', '19:40')).toBe('AWST');
    expect(zoneAbbreviation('TAS', 'Australia', '2027-10-03', '13:10')).toBe('AEDT'); // DST starts 3 Oct 2027
  });

  it('says "local time" when the zone is not established, and nothing when there is no time', () => {
    expect(toFixtureView(row({ venueState: null })).zoneText).toBe(LOCAL_TIME);
    expect(toFixtureView(row({ venueState: 'VIC' })).zoneText).toBe('AEDT');
    expect(toFixtureView(row({ venueState: 'VIC', venueCountry: 'New Zealand' })).zoneText).toBe(LOCAL_TIME);
    expect(toFixtureView(row({ matchTime: null })).zoneText).toBeNull();
  });
});

describe('fixture model: states (played only by the §18 resolution)', () => {
  it('distinguishes scheduled, unconfirmed and cancelled (with its reason)', () => {
    expect(fixtureState(row()).state).toBe('scheduled');
    expect(fixtureState(row({ confirmation: 'unconfirmed', matchDate: null, matchTime: null })).state).toBe('unconfirmed');
    const cancelled = toFixtureView(row({ status: 'cancelled', statusReason: 'Venue unavailable' }));
    expect([cancelled.state, cancelled.statusText, cancelled.statusDetail]).toEqual(['cancelled', 'Cancelled', 'Venue unavailable']);
    expect(cancelled.resultHref).toBeNull();
  });

  it('links a played fixture (exact or home/away swapped) to its match, and never to anything else', () => {
    expect(toFixtureView(row({ exactCount: 1, exactMatchId: 77 }))).toMatchObject({ state: 'played', resultHref: '/matches/77' });
    expect(toFixtureView(row({ swappedCount: 1, swappedMatchId: 78 }))).toMatchObject({ state: 'played', resultHref: '/matches/78' });
  });

  it('"result recorded" only when THIS fixture has more than one result of its own (ambiguous), linking the season', () => {
    expect(toFixtureView(row({ exactCount: 1, exactMatchId: 1, swappedCount: 1, swappedMatchId: 2 })))
      .toMatchObject({ state: 'result-recorded', resultHref: '/seasons/2027' });
    // A label fixture in a round that has other results is still just unconfirmed (review L-1): results elsewhere in
    // the round are not this fixture's.
    const label = row({ homeClubId: null, homeClubSlug: null, homeClubName: null, homePlaceholder: 'Winner of QF1',
      confirmation: 'unconfirmed' });
    expect(fixtureState(label).state).toBe('unconfirmed');
    expect(toFixtureView(label)).toMatchObject({ statusText: 'To be confirmed', resultHref: null });
  });

  it('precedence: its own single result > cancelled > ambiguous result > unconfirmed > scheduled (review L-1)', () => {
    const cancelled = { status: 'cancelled' as const, statusReason: 'Venue unavailable' };
    expect(fixtureState(row({ ...cancelled, exactCount: 1, exactMatchId: 5, swappedCount: 1, swappedMatchId: 6 })).state)
      .toBe('cancelled');
    expect(fixtureState(row({ ...cancelled, confirmation: 'unconfirmed', matchDate: null, matchTime: null })).state)
      .toBe('cancelled');
    expect(fixtureState(row({ ...cancelled, homeClubId: null, homeClubSlug: null, homeClubName: null,
      homePlaceholder: 'Winner of SF1', confirmation: 'unconfirmed' })).state).toBe('cancelled');
    // The result is the authority: a cancelled row whose own game was later played (D-289-1) links its match.
    expect(toFixtureView(row({ ...cancelled, exactCount: 1, exactMatchId: 5 })))
      .toMatchObject({ state: 'played', resultHref: '/matches/5', statusDetail: null });
  });

  it('never publishes the provider writer\'s reason; an administrator\'s reason is shown (review M-1)', () => {
    expect(PROVIDER_CANCELLED).toBe('AFL API status CANCELLED (provider match CD_M20270140101)');
    expect(PROVIDER_ABANDONED).toBe('abandoned: AFL API status ABANDONED (provider match CD_M20270140102)');
    const provider = toFixtureView(row({ status: 'cancelled', sourceKey: 'afl_api', statusReason: PROVIDER_CANCELLED }));
    expect([provider.statusText, provider.statusDetail]).toEqual(['Cancelled', null]);
    const abandoned = toFixtureView(row({ status: 'cancelled', sourceKey: 'afl_api', statusReason: PROVIDER_ABANDONED }));
    expect([abandoned.statusText, abandoned.statusDetail]).toEqual(['Abandoned', null]);
    // Provider wording is withheld even on a manual row, and any reason on a provider row is withheld.
    for (const reason of [PROVIDER_CANCELLED, PROVIDER_ABANDONED, 'see provider match CD_M1']) {
      expect(publicStatusReason({ status: 'cancelled', sourceKey: 'manual_admin_edit', statusReason: reason }), reason).toBeNull();
    }
    expect(publicStatusReason({ status: 'cancelled', sourceKey: 'afl_api', statusReason: 'Venue unavailable' })).toBeNull();
    expect(publicStatusReason({ status: 'cancelled', sourceKey: null, statusReason: 'Venue unavailable' })).toBeNull();
    expect(publicStatusReason({ status: 'cancelled', sourceKey: 'manual_admin_edit', statusReason: '  Venue unavailable ' }))
      .toBe('Venue unavailable');
    expect(publicStatusReason({ status: 'scheduled', sourceKey: 'manual_admin_edit', statusReason: 'x' })).toBeNull();
    expect(publicStatusReason({ status: 'void', sourceKey: 'manual_admin_edit', statusReason: 'Entered in error' })).toBeNull();
  });

  it('keeps a provider label verbatim and never turns it into a club', () => {
    const view = toFixtureView(row({ awayClubId: null, awayClubSlug: null, awayClubName: null, awayPlaceholder: 'Winner of QF1',
      confirmation: 'unconfirmed' }));
    expect(view.away).toEqual({ kind: 'label', label: 'Winner of QF1' });
    expect(view.home).toMatchObject({ kind: 'club', name: 'Carlton', href: '/clubs/carlton' });
  });

  it('a label cell contains its visually hidden note, so a label never widens the page (cycle 23 Dec, 360 px)', async () => {
    // The note is `position: absolute` (.visually-hidden). Its wrapper must be its containing block, or the note is
    // laid out against the page, outside the table's scroll region (measured: 14 px of page scroll at 360 px).
    const { FixtureSideName } = await import('@/components/fixtures/FixtureParts');
    const { prelude } = await prerender(createElement(FixtureSideName, { side: { kind: 'label', label: 'Winner of QF1' }, muted: 'muted' }));
    const html = await new Response(prelude).text();
    expect(html).toContain('<span class="muted" data-fx-label="" style="position:relative"><i>Winner of QF1</i>'
      + '<span class="visually-hidden"> (not yet decided)</span></span>');
  });

  it('a venue held only as text is printed without a link; a NULL venue is TBC', () => {
    expect(toFixtureView(row({ venueSlug: null, venueName: 'Barossa Park' })).venue).toEqual({ name: 'Barossa Park', href: null });
    expect(toFixtureView(row({ venueSlug: 'mcg' })).venue).toEqual({ name: 'M.C.G.', href: '/venues/mcg' });
    expect(VENUE_TBC).toBe('Venue TBC');
  });
});

describe('fixture model: round grouping', () => {
  it('lists every fixture exactly once, counts per round equal the input, rounds in competition order', () => {
    const rows = edgeCaseSeason();
    const groups = groupFixtureRounds(rows);
    const keys = groups.flatMap((g) => g.fixtures.map((f) => f.key));
    expect(keys.sort()).toEqual(rows.map((r) => r.fixtureKey).sort());
    expect(new Set(keys).size).toBe(rows.length);
    for (const group of groups) {
      expect(group.fixtures.length, group.label).toBe(rows.filter((r) => r.roundCode === group.roundCode).length);
    }
    expect(groups.map((g) => g.label)).toEqual(['Round 1', 'Round 2', 'Round 10', 'Qualifying Final', 'Elimination Final', 'Grand Final']);
    expect(groups.map((g) => g.anchor)).toEqual(['round-1', 'round-2', 'round-10', 'round-qf', 'round-ef', 'round-gf']);
  });

  it('within a round: dated by date then time, a TBC time last in its day, TBC dates last', () => {
    const round1 = groupFixtureRounds(edgeCaseSeason())[0].fixtures;
    const dated = round1.filter((f) => f.date !== null);
    const dates = dated.map((f) => f.date);
    expect(dates).toEqual([...dates].sort());
    expect(round1.at(-1)?.date).toBeNull();
    const twelfth = round1.filter((f) => f.date === '2027-03-12');
    expect(twelfth.at(-1)?.timeText).toBe(TIME_TBC);
  });

  it('builds anchors from the round code', () => {
    expect(roundAnchor('23')).toBe('round-23');
    expect(roundAnchor('PF')).toBe('round-pf');
  });
});

describe('fixture model: the club panel', () => {
  const today = '2027-03-12';

  it('lists only that club, only unplayed scheduled or unconfirmed fixtures, from today, soonest first', () => {
    seq = 0;
    const rows = [
      row({ matchDate: '2027-04-01', fixtureKey: 'later' }),
      row({ matchDate: '2027-03-11', fixtureKey: 'yesterday' }),
      row({ matchDate: '2027-03-12', matchTime: '19:40', fixtureKey: 'tonight' }),
      row({ matchDate: '2027-03-20', exactCount: 1, exactMatchId: 5, fixtureKey: 'played' }),
      row({ matchDate: '2027-03-21', status: 'cancelled', statusReason: 'x', fixtureKey: 'cancelled' }),
      row({ matchDate: null, matchTime: null, fixtureKey: 'undated', roundCode: '5', roundNumber: 5 }),
      row({ matchDate: null, matchTime: null, season: 2026, fixtureKey: 'undated-old' }),
      row({ homeClubId: 3, homeClubSlug: 'geelong', homeClubName: 'Geelong', awayClubId: 4, awayClubSlug: 'essendon',
        awayClubName: 'Essendon', matchDate: '2027-03-15', fixtureKey: 'other-clubs' }),
      row({ homeClubId: 5, homeClubSlug: 'sydney', homeClubName: 'Sydney', awayClubId: 1, awayClubSlug: 'carlton',
        awayClubName: 'Carlton', matchDate: '2027-03-19', fixtureKey: 'away' }),
      row({ matchDate: '2027-09-03', roundCode: 'EF', roundNumber: null, roundType: 'elimination_final', awayClubId: null,
        awayClubSlug: null, awayClubName: null, awayPlaceholder: '5th', confirmation: 'unconfirmed', fixtureKey: 'label' }),
    ];
    const upcoming = selectClubUpcoming(rows, 1, today);
    expect(upcoming.map((f) => f.key)).toEqual(['tonight', 'away', 'later', 'label', 'undated']);
    expect(upcoming.find((f) => f.key === 'away')).toMatchObject({ homeOrAway: 'Away', opponent: { kind: 'club', name: 'Sydney' } });
    expect(upcoming.find((f) => f.key === 'label')?.opponent).toEqual({ kind: 'label', label: '5th' });
    expect(upcoming.every((f) => f.state === 'scheduled' || f.state === 'unconfirmed')).toBe(true);
  });

  it(`caps the panel at ${CLUB_PANEL_LIMIT}, keeps the total and names each season's fixture page`, () => {
    seq = 0;
    const rows = Array.from({ length: 9 }, (_, i) => row({ matchDate: `2027-04-${String(i + 10).padStart(2, '0')}` }));
    const panel = clubUpcomingPanel(rows, 1, today);
    expect(panel.fixtures).toHaveLength(CLUB_PANEL_LIMIT);
    expect(panel.total).toBe(9);
    expect(panel.seasons).toEqual([{ season: 2027, href: '/seasons/2027/fixtures' }]);
    expect(clubUpcomingPanel(rows, 99, today).total).toBe(0);
  });
});

// ---- the route and the panel in all four designs ----------------------------------------------------------------

type Cells = Record<string, Record<string, string>>;

async function renderFixturesPage(design: string): Promise<HNode> {
  mockState.design = design;
  const { default: Page } = await import('@/app/seasons/[year]/fixtures/page');
  const element = await Page({ params: Promise.resolve({ year: '2027' }) });
  const { prelude } = await prerender(element);
  return parseHtml(await new Response(prelude).text());
}

/** Classic: `tr[data-fixture]` rows, `td[data-fx-col]` cells. */
function classicCells(root: HNode, tablePrefix: string): { order: string[]; cells: Cells } {
  const cells: Cells = {};
  const order: string[] = [];
  for (const tr of findAll(root, (n) => n.tag === 'tr' && 'data-fixture' in n.attrs)) {
    const table = closest(tr, (p) => p.tag === 'table');
    if (!table?.attrs['data-fixture-table']?.startsWith(tablePrefix)) continue;
    const key = tr.attrs['data-fixture'];
    order.push(key);
    cells[key] = {};
    for (const td of findAll(tr, (n) => 'data-fx-col' in n.attrs)) cells[key][td.attrs['data-fx-col']] = clean(textOf(td));
  }
  return { order, cells };
}

/** A design: `[data-ds-row]` rows under `[data-ds-table]`, `[data-ds-col]` cells. */
function designCells(root: HNode, tablePrefix: string): { order: string[]; cells: Cells } {
  const cells: Cells = {};
  const order: string[] = [];
  for (const tr of findAll(root, (n) => 'data-ds-row' in n.attrs)) {
    const table = closest(tr, (p) => 'data-ds-table' in p.attrs);
    if (!table?.attrs['data-ds-table'].startsWith(tablePrefix)) continue;
    const key = tr.attrs['data-ds-row'];
    order.push(key);
    cells[key] = {};
    for (const td of findAll(tr, (n) => 'data-ds-col' in n.attrs)) cells[key][td.attrs['data-ds-col']] = clean(textOf(td));
  }
  return { order, cells };
}

const h1Of = (root: HNode): string[] => findAll(root, (n) => n.tag === 'h1').map((n) => clean(textOf(n)));
const hrefsOf = (root: HNode, prefix: string): string[] => findAll(root, (n) => n.tag === 'a' && (n.attrs.href ?? '').startsWith(prefix))
  .map((n) => n.attrs.href).sort();
const DESIGNS = ['footy-record', 'stats-desk', 'club-archive'] as const;

describe('/seasons/[year]/fixtures: Classic and the three designs print the same fixtures', () => {
  beforeEach(() => {
    mockState.rows = edgeCaseSeason();
    mockState.recordedOn = '2026-11-01';
    mockState.season = { year: 2027, league: 'AFL' };
  });

  it('Classic prints every fixture once, in round order, with its states in words', async () => {
    const root = await renderFixturesPage('classic');
    const { order, cells } = classicCells(root, 'round-');
    const rows = mockState.rows as PublicFixtureRow[];
    expect([...order].sort()).toEqual(rows.map((r) => r.fixtureKey).sort());
    expect(order).toEqual(groupFixtureRounds(rows).flatMap((g) => g.fixtures.map((f) => f.key)));
    expect(h1Of(root)).toEqual(['2027 AFL Fixture']);
    const text = clean(textOf(root));
    expect(text).toContain('Fixture as recorded 1 Nov 2026');
    expect(cells['fx-002']).toMatchObject({ date: DATE_TBC, time: TIME_TBC, status: 'To be confirmed' });
    expect(cells['fx-003'].time).toBe(TIME_TBC);
    expect(cells['fx-004'].venue).toBe(VENUE_TBC);
    expect(cells['fx-006'].status).toBe('Cancelled (Postponed indefinitely by the AFL)');
    expect(cells['fx-007'].status).toBe('Played: Match result');
    expect(cells['fx-009'].status).toBe('Result recorded: Season results');
    expect(cells['fx-011']).toMatchObject({ home: '1st (not yet decided)', away: '4th (not yet decided)' });
    // The GF still carries labels: unconfirmed, never "result recorded" from other rounds' results (review L-1).
    expect(cells['fx-012'].status).toBe('To be confirmed');
    // Provider cancellations: the word only, never the writer's provenance (review M-1).
    expect(cells['fx-016'].status).toBe('Cancelled');
    expect(cells['fx-017'].status).toBe('Abandoned');
    expect(text).not.toMatch(/AFL API|provider match|CD_M/);
    expect(cells['fx-014'].time).toBe('7:40 pm AEDT');
    expect(cells['fx-015'].time).toBe('7:40 pm AEST');
    expect(cells['fx-001'].time).toBe('7:40 pm local time');
    expect(text).not.toMatch(/12:00 am|undefined|null|NaN/);
    expect(hrefsOf(root, '/matches/')).toEqual(['/matches/9001', '/matches/9002']);
    // Round navigation: one in-page link per round, by anchor.
    const nav = findAll(root, (n) => n.tag === 'nav' && n.attrs['aria-label'] === 'Rounds')[0];
    expect(findAll(nav, (n) => n.tag === 'a').map((a) => a.attrs.href)).toEqual(groupFixtureRounds(rows).map((g) => `#${g.anchor}`));
  });

  for (const design of DESIGNS) {
    it(`${design}: the same cells, the same order, the same links, the same h1 and round anchors`, async () => {
      const classic = await renderFixturesPage('classic');
      const root = await renderFixturesPage(design);
      const c = classicCells(classic, 'round-');
      const d = designCells(root, 'fixtures-');
      expect(d.order).toEqual(c.order);
      expect(d.cells).toEqual(c.cells);
      expect(h1Of(root)).toEqual(h1Of(classic));
      expect(hrefsOf(root, '/matches/')).toEqual(hrefsOf(classic, '/matches/'));
      expect(hrefsOf(root, '/clubs/')).toEqual(hrefsOf(classic, '/clubs/'));
      expect(hrefsOf(root, '/venues/')).toEqual(hrefsOf(classic, '/venues/'));
      expect(findAll(root, (n) => 'data-ds-page' in n.attrs).map((n) => n.attrs['data-ds-page'])).toEqual(['season-fixtures']);
      const anchors = groupFixtureRounds(mockState.rows as PublicFixtureRow[]).map((g) => g.anchor);
      for (const anchor of anchors) expect(findAll(root, (n) => n.attrs.id === anchor), anchor).toHaveLength(1);
      const text = clean(textOf(root));
      expect(text).toContain('Fixture as recorded 1 Nov 2026');
      expect(text).not.toMatch(/12:00 am|undefined|NaN/);
      // A fixture holds no statistic: no design prints a 'not recorded' glyph key.
      expect(text).not.toContain('means not recorded');
    });

    it(`${design}: the empty state keeps the h1 and the way back to the season`, async () => {
      mockState.rows = [];
      mockState.recordedOn = null;
      const root = await renderFixturesPage(design);
      expect(h1Of(root)).toEqual(['2027 AFL Fixture']);
      expect(clean(textOf(root))).toContain('No fixture recorded');
      expect(hrefsOf(root, '/seasons/2027')).toContain('/seasons/2027');
      expect(designCells(root, 'fixtures-').order).toEqual([]);
    });

    // Cycle 23 Dec 2026, review L-4 (measured at 390 px on production builds): the match-list rule pinned Home beside an
    // unpinned date, so scrolled cells (the status) passed under Home. Each round wrapper carries `ds-fx-anchored`, and
    // inside it nothing is pinned: the date keeps one line at its natural width, Home scrolls with its row, and the
    // status wraps. The selectors repeat the match-list rule's shape (date first, Home third) to outrank it.
    it(`${design}: the round tables unpin Home, keep the date on one line and wrap the status (review L-4)`, async () => {
      const root = await renderFixturesPage(design);
      const anchors = groupFixtureRounds(mockState.rows as PublicFixtureRow[]).map((g) => g.anchor);
      for (const anchor of anchors) {
        const [wrapper] = findAll(root, (n) => n.attrs.id === anchor);
        expect((wrapper.attrs.class ?? '').split(/\s+/), anchor).toContain('ds-fx-anchored');
        // The shape the rule's :has() names: every body row has the date first and Home third.
        for (const tr of findAll(wrapper, (n) => 'data-ds-row' in n.attrs)) {
          const cols = tr.children.filter((c): c is HNode => typeof c !== 'string').map((c) => c.attrs['data-ds-col']);
          expect(cols[0], anchor).toBe('date');
          expect(cols[2], anchor).toBe('home');
        }
      }
      const css = readFileSync(`src/styles/designs/${design}.css`, 'utf8').replace(/\r\n/g, '\n');
      const prefix = `.site-design.ds-root.ds-${design}[data-site-design="${design}"]`;
      const table = `${prefix} .ds-page[data-ds-page] .ds-fx-anchored [data-ds-scroll] .ds-table:has(tbody tr > `
        + '[data-ds-col="date"]:first-child ~ [data-ds-col="home"]:nth-child(3))';
      const breakpoint = design === 'stats-desk' ? '1599.98px' : '999.98px';
      const start = css.indexOf(`@media (max-width: ${breakpoint}) {\n  ${table} tbody tr > [data-ds-col="date"],`);
      expect(start, 'the L-4 media block').toBeGreaterThan(-1);
      const block = css.slice(start, css.indexOf('\n}\n', start));
      expect(block).toContain(`${table} tbody tr > [data-ds-col="date"],\n  ${table} thead tr > :nth-child(1) {\n`
        + '    width: auto;\n    min-width: 0;\n    max-width: none;\n    white-space: nowrap;\n  }');
      expect(block).toContain(`${table} tbody tr > [data-ds-col="home"],\n  ${table} thead tr > :nth-child(3) {\n`
        + '    position: static;\n    box-shadow: none;\n  }');
      expect(block).not.toContain('sticky');
      expect(css).toContain(`${prefix} .ds-page .ds-fx-anchored [data-ds-scroll] .ds-table td[data-ds-col="status"] {\n`
        + '  min-width: 8rem;\n  white-space: normal;\n}');
      // Club Archive's pin painted Home opaque (--bg-raised) and the design has no hover rule for it, so a hovered row
      // was shaded on every cell but Home (review RX LOW-2): unpinned, Home takes the row's background.
      const homeBackground = `  ${table} tbody tr > [data-ds-col="home"] {\n    background: transparent;\n  }`;
      if (design === 'club-archive') expect(block).toContain(homeBackground);
      else expect(block).not.toContain('background');
    });
  }

  for (const design of ['classic', ...DESIGNS]) {
    it(`${design}: a season with fixtures but no seasons row yet still has its fixture page, without a season link`, async () => {
      mockState.season = null;
      // No seasons row means no matches row (matches.season references seasons), so nothing has a result.
      mockState.rows = edgeCaseSeason().filter((r) => r.exactCount + r.swappedCount === 0);
      const root = await renderFixturesPage(design);
      expect(h1Of(root)).toEqual(['2027 AFL Fixture']);
      expect(findAll(root, (n) => n.tag === 'a' && n.attrs.href === '/seasons/2027')).toEqual([]);
      const rows = design === 'classic' ? classicCells(root, 'round-').order : designCells(root, 'fixtures-').order;
      expect(rows).toHaveLength((mockState.rows as PublicFixtureRow[]).length);
    });
  }

  it('Classic empty state, and an unknown season is notFound', async () => {
    mockState.rows = [];
    const root = await renderFixturesPage('classic');
    expect(clean(textOf(root))).toContain('No fixture recorded');
    mockState.season = null;
    await expect(renderFixturesPage('classic')).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

describe('club page upcoming-fixtures panel: Classic and the three designs print the same rows', () => {
  async function renderPanel(design: string): Promise<HNode> {
    seq = 0;
    const rows = [
      row({ matchDate: '2027-03-19', homeClubId: 5, homeClubSlug: 'sydney', homeClubName: 'Sydney', awayClubId: 1,
        awayClubSlug: 'carlton', awayClubName: 'Carlton' }),
      row({ matchDate: '2027-03-12', venueState: 'VIC' }),
      row({ matchDate: null, matchTime: null, venueSlug: null, venueName: null, confirmation: 'unconfirmed' }),
    ];
    const panel = clubUpcomingPanel(rows, 1, '2027-03-01');
    const props = { panel, clubName: 'Carlton' };
    const modules = {
      classic: async () => (await import('@/components/ClubUpcomingFixtures')).ClubUpcomingFixtures,
      'footy-record': async () => (await import('@/components/site-design/footy-record/pages/ClubFixtures')).FootyRecordClubFixtures,
      'stats-desk': async () => (await import('@/components/site-design/stats-desk/pages/ClubFixtures')).StatsDeskClubFixtures,
      'club-archive': async () => (await import('@/components/site-design/club-archive/pages/ClubFixtures')).ClubArchiveClubFixtures,
    } as const;
    const Component = await modules[design as keyof typeof modules]();
    const { prelude } = await prerender(createElement(Component as (p: typeof props) => React.ReactNode, props));
    return parseHtml(await new Response(prelude).text());
  }

  it('Classic lists the club\'s fixtures soonest first with opponent, home/away, time and venue', async () => {
    const { order, cells } = classicCells(await renderPanel('classic'), 'club-upcoming');
    expect(order).toEqual(['fx-002', 'fx-001', 'fx-003']);
    expect(cells['fx-001']).toMatchObject({ opponent: 'Sydney', homeOrAway: 'Away', date: 'Fri 19 Mar 2027' });
    expect(cells['fx-002']).toMatchObject({ opponent: 'Richmond', homeOrAway: 'Home', time: '7:40 pm AEDT' });
    expect(cells['fx-003']).toMatchObject({ date: DATE_TBC, time: TIME_TBC, venue: VENUE_TBC });
  });

  for (const design of DESIGNS) {
    it(`${design}: the same rows and cells as Classic`, async () => {
      const c = classicCells(await renderPanel('classic'), 'club-upcoming');
      const root = await renderPanel(design);
      const d = designCells(root, 'club-upcoming-fixtures');
      expect(d.order).toEqual(c.order);
      expect(d.cells).toEqual(c.cells);
      expect(hrefsOf(root, '/seasons/')).toEqual(['/seasons/2027/fixtures']);
      expect(findAll(root, (n) => n.tag === 'h2').map((n) => clean(textOf(n)))).toEqual(['Upcoming fixtures']);
      expect(clean(textOf(root))).not.toContain('means not recorded');
    });
  }

  // Cycle 23 Dec 2026, measured at 390 px on production builds: the ISSUE-394 phone rule wraps a pinned first cell
  // between words, so the panel's date stood on four lines in Stats Desk and Club Archive. The panel carries a
  // `ds-fx-panel` hook and each design keeps the date on one line inside it.
  for (const design of ['stats-desk', 'club-archive'] as const) {
    it(`${design}: the panel's date keeps one line (ds-fx-panel hook and its nowrap rule)`, async () => {
      const root = await renderPanel(design);
      const hook = findAll(root, (n) => (n.attrs.class ?? '').split(/\s+/).includes('ds-fx-panel'));
      expect(hook).toHaveLength(1);
      expect(findAll(hook[0], (n) => n.attrs['data-ds-col'] === 'date' && n.tag === 'td').length).toBe(3);
      const css = readFileSync(`src/styles/designs/${design}.css`, 'utf8').replace(/\r\n/g, '\n');
      const prefix = `.site-design.ds-root.ds-${design}[data-site-design="${design}"]`;
      expect(css).toContain(`${prefix} .ds-page[data-ds-page] .ds-fx-panel [data-ds-scroll] .ds-table tbody tr > `
        + 'td[data-ds-col="date"]:nth-child(1) {\n  white-space: nowrap;\n}');
    });
  }
});

// ---- revalidation and the proxy allow-list ----------------------------------------------------------------------

describe('revalidation tied to fixture writes', () => {
  it('the admin route admits only /seasons/<yyyy>/fixtures', async () => {
    const { isAllowedRevalidatePath } = await import('@/app/admin/fixtures/revalidate-paths');
    expect(isAllowedRevalidatePath('/seasons/2027/fixtures')).toBe(true);
    for (const bad of ['/seasons/2027', '/seasons/27/fixtures', '/seasons/2027/fixtures?x=1', '/clubs/[slug]',
      '/seasons/2027/fixtures/', 'https://x/seasons/2027/fixtures', '/seasons/2027/../fixtures']) {
      expect(isAllowedRevalidatePath(bad), bad).toBe(false);
    }
  });

  it('fans out each plausible season once, capped, and never throws', async () => {
    const { fanOutFixtureSeasons, fixtureSeasonsToFanOut } = await import('@/lib/admin/fixture-season-fanout');
    expect(fixtureSeasonsToFanOut(['/seasons/2027/fixtures', '/seasons/2027/fixtures', '/seasons/2028/fixtures', '/seasons/2029/fixtures', 7]))
      .toEqual([2027, 2028]);
    const calls: number[] = [];
    const seasons = await fanOutFixtureSeasons(['/seasons/2027/fixtures'], {
      env: { AFLDB_REVALIDATE_URL: 'http://127.0.0.1:3100', AFLDB_REVALIDATE_SECRET: 'synthetic' },
      revalidate: async (_config, season) => {
        calls.push(season);
        throw new Error('boom');
      },
      logError: () => {},
    });
    expect(seasons).toEqual([2027]);
    expect(calls).toEqual([2027]);
    expect(await fanOutFixtureSeasons(['/seasons/2027/fixtures'], { env: {} })).toEqual([]);
  });

  it('every committed schedule change returns its season fixture path; notes and previews return none', () => {
    const source = readFileSync('src/app/admin/fixtures/actions.ts', 'utf8');
    expect(source.match(/revalidatePaths: \[fixturesPath\(result\.season\)\]/g)).toHaveLength(7);
    expect(source).toContain("revalidatePaths: [fixturesPath(season)] };");
    expect(source).toContain('revalidatePaths: result.dryRun ? [] : [fixturesPath(season)]');
    expect(source.match(/revalidatePaths: \[\]/g)).toHaveLength(1);
    expect(source).not.toMatch(/\brevalidatePath\(/);
  });

  it('the AFL API fixture settle posts no season revalidation (owner decision D-232-3; review M-2)', () => {
    const source = readFileSync('tools/current-season/settle-afl-api-fixture-schedule.ts', 'utf8');
    expect(source).not.toMatch(/revalidateSeason|readRevalidateConfig|season-revalidation/);
  });
});

describe('Caddy path shape admits the fixture child path and nothing else new', () => {
  for (const file of ['deploy/Caddyfile', 'deploy/Caddyfile.production']) {
    it(file, () => {
      const source = readFileSync(file, 'utf8');
      const allow = source.match(/@afldb_bad_season \{[\s\S]*?not vars_regexp \{http\.request\.uri\} (\S+)\n/)?.[1];
      expect(allow).toBeDefined();
      const re = new RegExp(allow!);
      for (const ok of ['/seasons/2027', '/seasons/2027?x=1', '/seasons/2027/fixtures', '/seasons/1990/fixtures?y']) {
        expect(re.test(ok), ok).toBe(true);
      }
      for (const bad of ['/seasons/2027/fixture', '/seasons/2027/fixtures/x', '/seasons/2027/matches', '/seasons/2101/fixtures']) {
        expect(re.test(bad), bad).toBe(false);
      }
    });
  }
});
