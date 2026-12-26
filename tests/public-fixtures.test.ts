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
import { readdirSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PublicFixtureRow } from '@/lib/fixtures/public';
import {
  clubFilterStatus, clubFilterView, filterFixturesByClub, fixtureClubOptions, parseClubParam,
} from '@/lib/fixtures/club-filter';
import {
  POSTPONED_MARKER, RESCHEDULED_MARKER, rescheduleEvidence, scheduledStatusReason, transitionReason,
} from '@/lib/acquisition/afl-api-fixture-writer';
import {
  CHECK_DATE, CLUB_PANEL_LIMIT, CLUB_PANEL_PAST_LIMIT, DATE_TBC, LOCAL_TIME, NO_RESULT_YET, TIME_TBC, VENUE_TBC,
  aflToday, clubPanelCountText, clubUpcomingPanel, fixtureState, fixturesPath, isUpcomingState, formatFixtureDate, formatFixtureTime, formatRecordedDate, groupFixtureRounds,
  roundAnchor, selectClubPastUndecided, selectClubUpcoming, toFixtureView, venueTimeZone, zoneAbbreviation,
} from '@/lib/fixtures/public';

import {
  fixtureIdentityEvidence, resolveBinding, type FixtureIdentityFact, type MatchIdentityFact,
} from '@/lib/fixtures/played';

import { clean, closest, findAll, parseHtml, textOf, type HNode } from './site-design-parity/html';
import { expectTableMarks } from './site-design-parity/table-marks';

// ---- module mocks for the route render --------------------------------------------------------------------------

const mockState = vi.hoisted(() => ({
  design: 'classic' as string,
  rows: [] as unknown[],
  recordedOn: null as string | null,
  season: { year: 2027, league: 'AFL' } as Record<string, unknown> | null,
  notFound: 0,
  /** `getClub` (club filter: a known club with no fixture this season). */
  knownClubs: {} as Record<string, { name: string }>,
  getClubCalls: [] as string[],
  /** `redirect()` targets (the by-club page sends a no-selection parameter to the cached page). */
  redirects: [] as string[],
  fixtureOnly: [] as { season: number; count: number }[],
}));

vi.mock('@/lib/site-design', () => ({ getEffectiveSiteDesign: async () => mockState.design }));
vi.mock('@/db/client', () => ({ sql: vi.fn() }));
vi.mock('@/db/queries/fixtures', () => ({
  getSeasonFixtures: async () => ({ rows: mockState.rows, recordedOn: mockState.recordedOn }),
  listFixtureSeasons: async () => [2027],
  getSeasonFixtureCount: async () => mockState.rows.length,
  getClubFixtures: async () => mockState.rows,
  listFixtureSeasonsWithoutSummary: async () => mockState.fixtureOnly,
}));
vi.mock('@/db/queries/seasons', () => ({
  getSeason: async () => mockState.season,
  getSeasonLeagues: async () => ['AFL', 'VFL'],
  listSeasons: async () => [],
}));
vi.mock('@/db/queries/clubs', () => ({
  getClub: async (slug: string) => {
    mockState.getClubCalls.push(slug);
    return mockState.knownClubs[slug] ?? null;
  },
}));
vi.mock('@/db/queries/advanced-search', () => ({ getClubOptions: async () => [] }));
vi.mock('next/navigation', () => ({
  notFound: () => { mockState.notFound += 1; throw new Error('NEXT_NOT_FOUND'); },
  permanentRedirect: () => { throw new Error('NEXT_REDIRECT'); },
  redirect: (url: string) => { mockState.redirects.push(url); throw new Error('NEXT_REDIRECT'); },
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
    abandoned: false,
    postponed: false,
    rescheduled: false,
    confirmation: 'confirmed',
    exactCount: 0,
    exactMatchId: null,
    swappedCount: 0,
    swappedMatchId: null,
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
    // An administrator's cancellation: its reason stays in the database (the public row has no reason field).
    row({ status: 'cancelled' }),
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
    // Provider cancellations: the reader turns the writer's `abandoned:` marker into a boolean (owner decision B).
    row({ roundCode: '2', roundNumber: 2, status: 'cancelled' }),
    row({ roundCode: '2', roundNumber: 2, status: 'cancelled', abandoned: true }),
    // AFLDB-ISSUE-411 D-411-5 (owner, 24 Dec 2026): the writer's explicit markers, read as booleans.
    row({ roundCode: '2', roundNumber: 2, matchDate: null, matchTime: null, postponed: true }),
    row({ roundCode: '10', roundNumber: 10, matchDate: '2027-05-22', matchTime: '13:45', rescheduled: true }),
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
  it('distinguishes scheduled, unconfirmed and cancelled (a generic status, never a reason: owner decision B)', () => {
    expect(fixtureState(row()).state).toBe('scheduled');
    expect(fixtureState(row({ confirmation: 'unconfirmed', matchDate: null, matchTime: null })).state).toBe('unconfirmed');
    const cancelled = toFixtureView(row({ status: 'cancelled' }));
    expect([cancelled.state, cancelled.statusText]).toEqual(['cancelled', 'Cancelled']);
    expect(cancelled).not.toHaveProperty('statusDetail');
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
    const cancelled = { status: 'cancelled' as const };
    expect(fixtureState(row({ ...cancelled, exactCount: 1, exactMatchId: 5, swappedCount: 1, swappedMatchId: 6 })).state)
      .toBe('cancelled');
    expect(fixtureState(row({ ...cancelled, confirmation: 'unconfirmed', matchDate: null, matchTime: null })).state)
      .toBe('cancelled');
    expect(fixtureState(row({ ...cancelled, homeClubId: null, homeClubSlug: null, homeClubName: null,
      homePlaceholder: 'Winner of SF1', confirmation: 'unconfirmed' })).state).toBe('cancelled');
    // The result is the authority: a cancelled row whose own game was later played (D-289-1) links its match.
    expect(toFixtureView(row({ ...cancelled, exactCount: 1, exactMatchId: 5 })))
      .toMatchObject({ state: 'played', resultHref: '/matches/5', statusText: 'Played' });
  });

  it('no cancellation reason is public, whoever wrote it: the reader never selects it (owner decision B, D-411-12)', () => {
    // The writer's own strings stay as they were; only their public reading changed.
    expect(PROVIDER_CANCELLED).toBe('AFL API status CANCELLED (provider match CD_M20270140101)');
    expect(PROVIDER_ABANDONED).toBe('abandoned: AFL API status ABANDONED (provider match CD_M20270140102)');
    expect([toFixtureView(row({ status: 'cancelled' })).statusText, toFixtureView(row({ status: 'cancelled', abandoned: true })).statusText])
      .toEqual(['Cancelled', 'Abandoned']);
    // `abandoned` means nothing on a row that is not cancelled.
    expect(toFixtureView(row({ status: 'scheduled', abandoned: true })).statusText).toBe('Scheduled');
    // The public reader selects no reason text and no writer identity (the integration suite proves it on PostgreSQL).
    const reader = readFileSync('src/db/queries/fixtures.ts', 'utf8');
    const columns = reader.slice(reader.indexOf('const PUBLIC_FIXTURE_COLUMNS'), reader.indexOf('const PUBLIC_FIXTURE_FROM'));
    expect(columns).toContain("(f.status = 'cancelled' AND COALESCE(f.status_reason ~* '^[[:space:]]*abandoned:', false)) AS abandoned");
    // Every other mention of the column is one of the D-411-5 marker booleans (scheduled rows only); nothing else.
    expect(columns).toContain("(f.status = 'scheduled' AND COALESCE(f.status_reason ~* '^[[:space:]]*postponed:', false)) AS postponed");
    expect(columns).toMatch(/\(f\.status = 'scheduled' AND f\.match_date IS NOT NULL\s+AND COALESCE\(f\.status_reason ~\* '\^\[\[:space:\]\]\*rescheduled:', false\)\) AS rescheduled/);
    const stripped = ['abandoned', 'postponed', 'rescheduled']
      .reduce((text, marker) => text.replace(`COALESCE(f.status_reason ~* '^[[:space:]]*${marker}:', false)`, ''), columns);
    expect(stripped).not.toContain('status_reason');
    expect(reader).not.toMatch(/"statusReason"|"sourceKey"|JOIN sources/);
    // And no presentation module can print one: the view type has no reason field and the status cell prints none.
    const parts = readFileSync('src/components/fixtures/FixtureParts.tsx', 'utf8');
    expect(parts).not.toMatch(/statusDetail|statusReason/);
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

describe('D-411-5 (owner, 24 Dec 2026): explicit postponed, cancelled and rescheduled fixtures', () => {
  const unconfirmedNoDate = { confirmation: 'unconfirmed' as const, matchDate: null, matchTime: null };
  const labels = { homeClubId: null, homeClubSlug: null, homeClubName: null, homePlaceholder: 'Winner of QF1' };

  it('postponed: "Postponed", the date as stored (TBC), still upcoming, tagged for lists with no status column', () => {
    const view = toFixtureView(row({ matchDate: null, matchTime: null, postponed: true }));
    expect(view).toMatchObject({
      state: 'postponed', statusText: 'Postponed', scheduleTag: 'Postponed', dateText: DATE_TBC, timeText: TIME_TBC, resultHref: null,
    });
    expect(isUpcomingState(view.state)).toBe(true);
    // Explicit postponement outranks "to be confirmed".
    expect(fixtureState(row({ ...unconfirmedNoDate, postponed: true })).state).toBe('postponed');
  });

  it('never infers postponement from a missing date, time, venue, participant or result', () => {
    const missing = [
      row({ matchDate: null, matchTime: null }),
      row({ matchTime: null }),
      row({ venueSlug: null, venueName: null }),
      row({ ...unconfirmedNoDate }),
      row({ ...unconfirmedNoDate, ...labels }),
      row({ season: 2026, matchDate: '2026-03-12' }),
    ];
    for (const r of missing) {
      const view = toFixtureView(r);
      expect(view.state, JSON.stringify(r)).not.toBe('postponed');
      expect(view.statusText).not.toBe('Postponed');
      expect(view.scheduleTag).toBeNull();
    }
  });

  it('rescheduled: the latest confirmed date and time with a "Rescheduled" indicator, only with a confirmed date', () => {
    const view = toFixtureView(row({ matchDate: '2027-05-22', matchTime: '13:45', rescheduled: true }));
    expect(view).toMatchObject({
      state: 'rescheduled', statusText: 'Rescheduled', scheduleTag: 'Rescheduled', dateText: 'Sat 22 May', timeText: '1:45 pm',
    });
    expect(isUpcomingState(view.state)).toBe(true);
    // Defensive: the reader never sets it without a date, and the model never shows it without one.
    expect(fixtureState(row({ matchDate: null, matchTime: null, rescheduled: true })).state).toBe('scheduled');
    // A fixture not yet confirmed is "To be confirmed" first.
    expect(fixtureState(row({ ...unconfirmedNoDate, matchDate: '2027-05-22', rescheduled: true })).state).toBe('unconfirmed');
  });

  it('cancelled and completed transitions win: cancelled > postponed; a played fixture links its match record', () => {
    expect(toFixtureView(row({ status: 'cancelled', postponed: true }))).toMatchObject({ statusText: 'Cancelled', scheduleTag: null });
    expect(toFixtureView(row({ status: 'cancelled', abandoned: true, rescheduled: true })).statusText).toBe('Abandoned');
    for (const flags of [{ postponed: true }, { rescheduled: true }]) {
      const played = toFixtureView(row({ ...flags, exactCount: 1, exactMatchId: 41 }));
      expect(played).toMatchObject({ state: 'played', statusText: 'Played', resultHref: '/matches/41', scheduleTag: null });
      expect(isUpcomingState(played.state)).toBe(false);
      const swapped = toFixtureView(row({ ...flags, swappedCount: 1, swappedMatchId: 42 }));
      expect(swapped).toMatchObject({ state: 'played', resultHref: '/matches/42' });
    }
  });

  it('the club panel keeps postponed and rescheduled fixtures (with the tag) and drops cancelled and played ones', () => {
    seq = 0;
    const rows = [
      row({ matchDate: '2027-04-01', rescheduled: true }),
      row({ matchDate: null, matchTime: null, postponed: true }),
      row({ matchDate: '2027-03-20', status: 'cancelled' }),
      row({ matchDate: '2027-03-21', exactCount: 1, exactMatchId: 7 }),
      row({ matchDate: '2027-03-22' }),
    ];
    const panel = clubUpcomingPanel(rows, 1, '2027-03-01');
    expect(panel.fixtures.map((f) => [f.key, f.state, f.scheduleTag])).toEqual([
      ['fx-005', 'scheduled', null], ['fx-001', 'rescheduled', 'Rescheduled'], ['fx-002', 'postponed', 'Postponed'],
    ]);
  });

  it('the AFL API writer stores the markers the reader reads, and only on explicit evidence', () => {
    const postponed = transitionReason({
      kind: 'postponed', providerId: 'CD_M20270140201', providerStatus: 'POSTPONED', season: 2027, homeClubHist: 'x', awayClubHist: 'y',
    });
    expect(postponed).toBe('postponed: AFL API status POSTPONED (provider match CD_M20270140201)');
    expect(postponed.startsWith(POSTPONED_MARKER)).toBe(true);
    const held = { status: 'scheduled', statusReason: null, matchDate: '2027-03-12', matchTime: '19:40', confirmation: 'confirmed' };
    const seen = { providerRescheduled: false, matchDate: '2027-03-12', matchTime: '19:40', confirmation: 'confirmed' as const };
    // No evidence: a first observation, an unchanged replay, a time arriving for a date that had none, a confirmation.
    expect(rescheduleEvidence(null, seen)).toBeNull();
    expect(rescheduleEvidence(held, seen)).toBeNull();
    expect(rescheduleEvidence({ ...held, matchTime: null }, seen)).toBeNull();
    expect(rescheduleEvidence({ ...held, matchDate: null, matchTime: null, confirmation: 'unconfirmed' }, seen)).toBeNull();
    // Evidence: the provider's own label, a held confirmed start stated differently, a postponed row dated again.
    expect(rescheduleEvidence(null, { ...seen, providerRescheduled: true })).toBe('provider_label');
    expect(rescheduleEvidence(held, { ...seen, matchDate: '2027-03-13' })).toBe('start_changed');
    expect(rescheduleEvidence(held, { ...seen, matchTime: '19:50' })).toBe('start_changed');
    expect(rescheduleEvidence({ ...held, matchDate: null, matchTime: null, statusReason: postponed }, seen)).toBe('redated_after_postponement');
    // Never without a confirmed, dated observation.
    expect(rescheduleEvidence(held, { ...seen, matchDate: null, matchTime: null, confirmation: 'unconfirmed', providerRescheduled: true })).toBeNull();
    // The stored reason: a marker on evidence; preserved on replay (idempotent); cleared when no longer dated.
    const moved = scheduledStatusReason(held, { ...seen, matchDate: '2027-03-13' }, 'CD_M20270140201');
    expect(moved).toBe('rescheduled: AFL API start changed (provider match CD_M20270140201)');
    expect(moved!.startsWith(RESCHEDULED_MARKER)).toBe(true);
    const afterMove = { ...held, matchDate: '2027-03-13', statusReason: moved };
    expect(scheduledStatusReason(afterMove, { ...seen, matchDate: '2027-03-13' }, 'CD_M20270140201')).toBe(moved);
    expect(scheduledStatusReason(afterMove, { ...seen, matchDate: null, matchTime: null, confirmation: 'unconfirmed' }, 'CD_M20270140201')).toBeNull();
    expect(scheduledStatusReason(held, seen, 'CD_M20270140201')).toBeNull();
    // Re-dating a postponed fixture replaces the postponed marker with the reschedule indicator.
    expect(scheduledStatusReason({ ...held, matchDate: null, matchTime: null, statusReason: postponed }, seen, 'CD_M20270140201'))
      .toBe('rescheduled: AFL API dated again after postponement (provider match CD_M20270140201)');
    // A cancelled row is reinstated without a marker unless its start moved.
    expect(scheduledStatusReason({ ...held, status: 'cancelled', statusReason: 'AFL API status CANCELLED (provider match X)' }, seen, 'X')).toBeNull();
  });

  it('fixtures feed nothing derived: only the fixture modules and named tools read the table (statistics, Brownlow, ladders)', () => {
    // Every file in the application, packages and tools whose SQL reads `fixtures`. Ladders, club and player
    // statistics, Brownlow votes, records, NL search and the Grid Solver read `matches`; a new reader must be reviewed.
    const allowed = new Set([
      'src/db/queries/admin-fixtures.ts', 'src/db/queries/fixtures.ts', 'src/lib/acquisition/afl-api-fixture-writer.ts',
      'tools/current-season/afl-api-fixture-window.ts', 'tools/db/promotion-inventory.ts', 'tools/migration/common.py',
      'tools/v2/gap029-ops/probe-dbs.mjs', 'tools/v2/issue229-retained-feed-proof.ts',
    ]);
    const reads = /\b(?:from|join)\s+(?:public\.)?fixtures\b/i;
    const found: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) {
          if (entry.name === 'node_modules' || entry.name === 'migrations') continue;
          walk(path);
        } else if (/\.(?:ts|tsx|mjs|cjs|js|py|sql)$/.test(entry.name) && reads.test(readFileSync(path, 'utf8'))) {
          found.push(path);
        }
      }
    };
    for (const root of ['src', 'packages', 'tools']) walk(root);
    expect(found.sort()).toEqual([...allowed].sort());
    // No migration defines a view, function or trigger over `fixtures` (a derived read would hide there).
    const migrations = readdirSync('src/db/migrations').filter((f) => f.endsWith('.sql'));
    for (const file of migrations) {
      expect(readFileSync(`src/db/migrations/${file}`, 'utf8'), file).not.toMatch(reads);
    }
    // The public reader module is imported only by fixture presentation code.
    const importers: string[] = [];
    const scan = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) scan(path);
        else if (/\.tsx?$/.test(entry.name) && readFileSync(path, 'utf8').includes("from '@/db/queries/fixtures'")) importers.push(path);
      }
    };
    scan('src');
    for (const file of importers) expect(file).toMatch(/\/(?:seasons|clubs)\/|fixtures|site-design/);
  });
});

describe('AFLDB-ISSUE-429: a fixture binds to its result by provider match id, then by an unambiguous round and pair', () => {
  const [LIONS, CATS, SUNS, DONS] = [11, 12, 13, 14];
  const TODAY = '2027-06-01';
  let nextMatch = 0;

  const fx = (key: string, over: Partial<FixtureIdentityFact> = {}): FixtureIdentityFact => ({
    fixtureKey: key, season: 2027, roundCode: '4', roundType: 'home_and_away', matchDate: '2027-04-01', status: 'scheduled',
    homeClubId: LIONS, awayClubId: CATS, providerMatchId: `CD_M_${key}`, postponed: false, rescheduled: false, ...over,
  });
  const result = (over: Partial<MatchIdentityFact> = {}): MatchIdentityFact => {
    nextMatch += 1;
    return {
      id: 9000 + nextMatch, season: 2027, roundCode: '4', roundType: 'home_and_away', matchDate: '2027-04-01', matchTime: null,
      venueId: null, homeClubId: LIONS, awayClubId: CATS, providerMatchId: null, ...over,
    };
  };
  /** Exactly what the readers do: the SQL fragment's counts (season + round + pair), then the evidence, then the model. */
  const read = (fixtures: FixtureIdentityFact[], matches: MatchIdentityFact[], today = TODAY) => {
    const evidence = fixtureIdentityEvidence(fixtures, matches, today);
    return Object.fromEntries(fixtures.map((f) => {
      const inRound = matches.filter((m) => m.season === f.season && m.roundCode === f.roundCode);
      const exact = inRound.filter((m) => m.homeClubId === f.homeClubId && m.awayClubId === f.awayClubId);
      const swapped = inRound.filter((m) => m.homeClubId === f.awayClubId && m.awayClubId === f.homeClubId);
      const counts = {
        status: f.status, exactCount: exact.length, exactMatchId: exact[0]?.id ?? null,
        swappedCount: swapped.length, swappedMatchId: swapped[0]?.id ?? null, identity: evidence.get(f.fixtureKey) ?? null,
      };
      const { state, matchId, via, reason } = resolveBinding(counts);
      const publicRow = row({
        ...counts, fixtureKey: f.fixtureKey, season: f.season, roundCode: f.roundCode, matchDate: f.matchDate,
        roundType: f.roundType as PublicFixtureRow['roundType'], homeClubId: f.homeClubId, awayClubId: f.awayClubId,
        postponed: f.postponed, rescheduled: f.rescheduled && f.matchDate !== null,
      });
      return [f.fixtureKey, { state, matchId, via, reason, view: toFixtureView(publicRow), publicRow }];
    }));
  };
  const upcoming = (r: ReturnType<typeof read>) => Object.entries(r).filter(([, v]) => isUpcomingState(v.view.state)).map(([k]) => k);

  it('ordinary round: the id binds; the same game without an id still binds by season, round and pair', () => {
    const m = result({ providerMatchId: 'CD_M_a' });
    expect(read([fx('a')], [m]).a).toMatchObject({ state: 'played', matchId: m.id, via: 'provider_id', reason: null });
    const plain = result();
    expect(read([fx('a')], [plain]).a).toMatchObject({ state: 'played', matchId: plain.id, via: 'round_pair' });
    expect(read([fx('a', { providerMatchId: null })], [m]).a).toMatchObject({ state: 'played', matchId: m.id, via: 'round_pair' });
  });

  it('Opening Round numbering (the two 2025 games): the id binds a provider round 3 / 24 fixture to a round 1 result', () => {
    const fixtures = [
      fx('lions', { providerMatchId: 'CD_M20250140308', season: 2025, roundCode: '4', matchDate: '2025-03-29', rescheduled: true }),
      fx('suns', { providerMatchId: 'CD_M20250142410', season: 2025, roundCode: '25', matchDate: '2025-08-27', homeClubId: SUNS, awayClubId: DONS, rescheduled: true }),
    ];
    const lions = result({ season: 2025, roundCode: '1', matchDate: '2025-03-29', providerMatchId: 'CD_M20250140308' });
    const suns = result({ season: 2025, roundCode: '1', matchDate: '2025-08-27', homeClubId: SUNS, awayClubId: DONS, providerMatchId: 'CD_M20250142410' });
    const bound = read(fixtures, [lions, suns], '2025-09-01');
    expect(bound.lions).toMatchObject({ state: 'played', matchId: lions.id, via: 'provider_id' });
    expect(bound.suns).toMatchObject({ state: 'played', matchId: suns.id, via: 'provider_id' });
    // With no provider id on the results nothing proves the link: flagged from the first read, and the public status stays
    // the fixture's own until its date is more than two days past (owner, 24 Dec 2026: data integrity first).
    const tables = read(fixtures, [{ ...lions, providerMatchId: null }, { ...suns, providerMatchId: null }], '2025-03-30');
    for (const key of ['lions', 'suns']) {
      expect(tables[key]).toMatchObject({ state: 'unplayed', matchId: null, reason: 'uncertain_other_meeting' });
      expect(tables[key].view).toMatchObject({ state: 'rescheduled', resultHref: null });
    }
    const later = read(fixtures, [{ ...lions, providerMatchId: null }, { ...suns, providerMatchId: null }], '2025-09-01');
    for (const key of ['lions', 'suns']) {
      expect(later[key].view).toMatchObject({ state: 'unresolved', statusText: 'No linked result', resultHref: '/seasons/2025' });
    }
  });

  it('finals: a final binds by id, and a home-and-away meeting of the same clubs is never its result', () => {
    const final = fx('qf', { roundCode: 'QF', roundType: 'qualifying_final', matchDate: '2027-09-03' });
    const earlier = result({ roundCode: '4', providerMatchId: 'CD_M_other' });
    const qf = result({ roundCode: 'QF', roundType: 'qualifying_final', matchDate: '2027-09-03', providerMatchId: 'CD_M_qf' });
    expect(read([final], [earlier, qf], '2027-09-04').qf).toMatchObject({ state: 'played', matchId: qf.id });
    const waiting = read([{ ...final, postponed: true, matchDate: null }], [earlier], '2027-09-04').qf;
    expect(waiting).toMatchObject({ state: 'unplayed', reason: null });
    expect(waiting.view.state).toBe('postponed');
  });

  it('postponement: postponed stays upcoming until its own id has a result, in whatever round that is recorded', () => {
    const f = fx('a', { postponed: true, matchDate: null });
    expect(read([f], []).a.view).toMatchObject({ state: 'postponed', dateText: DATE_TBC });
    const m = result({ roundCode: '9', matchDate: '2027-05-10', providerMatchId: 'CD_M_a' });
    const after = read([f], [m]);
    expect(after.a.view).toMatchObject({ state: 'played', resultHref: `/matches/${m.id}` });
    expect(upcoming(after)).toEqual([]);
  });

  it('reschedule into another round: the id binds although the result kept the first round', () => {
    const m = result({ roundCode: '2', matchDate: '2027-05-10', providerMatchId: 'CD_M_a' });
    const r = read([fx('a', { roundCode: '9', matchDate: '2027-05-10', rescheduled: true })], [m]);
    expect(r.a).toMatchObject({ state: 'played', matchId: m.id });
    // The fixture keeps its own round on the page: nothing is renumbered.
    expect(r.a.view.roundCode).toBe('9');
  });

  it('repeated club meetings: each fixture binds its own game, and the one still to come stays upcoming', () => {
    const first = fx('r4');
    const second = fx('r20', { roundCode: '20', homeClubId: CATS, awayClubId: LIONS, matchDate: '2027-08-01' });
    const m1 = result({ providerMatchId: 'CD_M_r4' });
    const mid = read([first, second], [m1]);
    expect(mid.r4).toMatchObject({ state: 'played', matchId: m1.id });
    expect(mid.r20).toMatchObject({ state: 'unplayed', reason: null });
    expect(upcoming(mid)).toEqual(['r20']);
    // The return game postponed to no date is an ordinary postponement: the earlier meeting is not evidence against it.
    expect(read([first, { ...second, postponed: true, matchDate: null }], [m1]).r20.view.state).toBe('postponed');
    // Both results without ids: the rounds tell them apart.
    const plain = [result(), result({ roundCode: '20', homeClubId: CATS, awayClubId: LIONS, matchDate: '2027-08-01' })];
    const done = read([first, second], plain, '2027-08-02');
    expect([done.r4.matchId, done.r20.matchId]).toEqual(plain.map((m) => m.id));
  });

  it('changed venue or date never affects an id binding; without an id, another date is not enough to bind', () => {
    const m = result({ venueId: 77, matchDate: '2027-04-02', providerMatchId: 'CD_M_a' });
    expect(read([fx('a')], [m]).a).toMatchObject({ state: 'played', matchId: m.id });
    const plain = { ...m, providerMatchId: null };
    expect(read([fx('a')], [{ ...plain, matchDate: '2027-04-01' }]).a).toMatchObject({ state: 'played', matchId: m.id });
    expect(read([fx('a')], [plain]).a).toMatchObject({ state: 'unplayed', matchId: null, reason: 'date_not_confirmed' });
    expect(read([fx('a')], [plain]).a.publicRow.identity).toMatchObject({ relatedMatchId: m.id, overdue: true });
    expect(read([fx('a', { postponed: true, matchDate: null })], [plain]).a.view.statusText).toBe('Postponed');
    // An administrator's own fixture keeps the season, round and pair rule, unless the clubs hold another one still to play.
    const manual = fx('a', { providerMatchId: null });
    expect(read([manual], [plain]).a).toMatchObject({ state: 'played', matchId: m.id });
    expect(read([manual, fx('b', { roundCode: '20', matchDate: '2027-08-01' })], [plain]).a)
      .toMatchObject({ state: 'unplayed', reason: 'date_not_confirmed' });
    // Home and away reversed on the same day: only a doubt when the clubs hold another fixture still to play.
    const reversed = result({ homeClubId: CATS, awayClubId: LIONS });
    expect(read([fx('a'), fx('b', { roundCode: '20', homeClubId: CATS, awayClubId: LIONS, matchDate: '2027-08-01' })], [reversed]).a)
      .toMatchObject({ state: 'unplayed', reason: 'date_not_confirmed' });
  });

  it('reversed home and away: linked and flagged, by id across rounds or by round without one', () => {
    const m = result({ roundCode: '1', homeClubId: CATS, awayClubId: LIONS, providerMatchId: 'CD_M_a' });
    expect(read([fx('a')], [m]).a).toMatchObject({ state: 'played_home_away_differs', matchId: m.id, via: 'provider_id' });
    const plain = result({ homeClubId: CATS, awayClubId: LIONS });
    expect(read([fx('a')], [plain]).a).toMatchObject({ state: 'played_home_away_differs', matchId: plain.id, via: 'round_pair' });
  });

  it('missing ids with several candidates bind nothing', () => {
    const r = read([fx('a')], [result(), result({ homeClubId: CATS, awayClubId: LIONS })]).a;
    expect(r).toMatchObject({ state: 'ambiguous', matchId: null, reason: 'several_candidates' });
    expect(r.view.state).toBe('result-recorded');
  });

  it('conflicting ids bind nothing: another id in the round, one id on two results, an id between other clubs', () => {
    const other = result({ providerMatchId: 'CD_M_x' });
    // The result is another game's: this fixture is flagged and stays unplayed.
    expect(read([fx('a')], [other]).a).toMatchObject({ state: 'unplayed', matchId: null, reason: 'provider_id_contradicts' });
    expect(read([fx('a')], [other], '2027-04-02').a.view).toMatchObject({ state: 'scheduled', resultHref: null });
    expect(read([fx('a')], [result({ providerMatchId: 'CD_M_a' }), result({ roundCode: '9', providerMatchId: 'CD_M_a' })]).a)
      .toMatchObject({ state: 'ambiguous', matchId: null, reason: 'duplicate_provider_id' });
    // The round and pair would bind `mine`, but the id says the game was between other clubs: neither is believed.
    const mine = result();
    expect(read([fx('a')], [mine, result({ homeClubId: SUNS, awayClubId: DONS, providerMatchId: 'CD_M_a' })]).a)
      .toMatchObject({ state: 'ambiguous', matchId: null, reason: 'provider_id_club_conflict' });
    // The same id in another season is not this fixture's.
    expect(read([fx('a')], [result({ season: 2026, providerMatchId: 'CD_M_a' })], '2027-03-30').a.state).toBe('unplayed');
  });

  it('two fixtures never show one result: the id decides; without an id neither is chosen', () => {
    const m = result({ providerMatchId: 'CD_M_moved' });
    const byId = read([fx('moved', { roundCode: '9' }), fx('manual', { providerMatchId: null })], [m]);
    expect(byId.moved).toMatchObject({ state: 'played', matchId: m.id });
    expect(byId.manual).toMatchObject({ state: 'unplayed', matchId: null, reason: 'claimed_by_provider_id' });
    const plain = result();
    const both = read([fx('one', { providerMatchId: null }), fx('two')], [plain]);
    for (const key of ['one', 'two']) expect(both[key]).toMatchObject({ state: 'unplayed', matchId: null, reason: 'competing_fixtures' });
    // A cancelled entry yields to the live fixture that replaced it, and stays simply cancelled; a void one claims nothing.
    const replaced = read([fx('old', { providerMatchId: null, status: 'cancelled' }), fx('gone', { status: 'void' }), fx('two')], [plain]);
    expect(replaced.two).toMatchObject({ state: 'played', matchId: plain.id });
    expect(replaced.old.view).toMatchObject({ state: 'cancelled', resultHref: null });
    expect(replaced.gone.state).toBe('unplayed');
    // Cancelled with no live replacement: the result is still the authority (AFLDB-ISSUE-289).
    expect(read([fx('old', { status: 'cancelled' })], [plain]).old).toMatchObject({ state: 'played', matchId: plain.id });
  });

  it('re-identification: never proven by stored rows, so always a flag; never bound, superseded or hidden', () => {
    const moved = fx('new', { roundCode: '9', matchDate: '2027-05-10', rescheduled: true });
    const m = result({ roundCode: '9', matchDate: '2027-05-10', providerMatchId: 'CD_M_new' });
    const olds = {
      postponed: fx('old', { postponed: true, matchDate: null }),
      dated: fx('old', { matchDate: '2027-04-01' }),
      sameDate: fx('old', { matchDate: '2027-05-10' }),
    };
    // The strongest sign: the clubs' game on this fixture's own date is recorded under the other id. Out-of-date rows can
    // look the same (rev-429 M-1), so it is a flag too.
    const proved = read([olds.sameDate, moved], [m]);
    expect(proved.new).toMatchObject({ state: 'played', matchId: m.id });
    expect(proved.old).toMatchObject({ state: 'unplayed', matchId: null, reason: 'possible_replacement' });
    expect(proved.old.view).toMatchObject({ state: 'unresolved', statusText: 'No linked result', scheduleTag: null });
    expect(proved.old.publicRow.identity?.relatedMatchId).toBe(m.id);
    expect(read([olds.sameDate, moved], [m], '2027-05-11').old.view).toMatchObject({ state: 'scheduled', resultHref: null });
    // Without the shared date it could be a second meeting: uncertain, and the public status is what the row itself says.
    for (const [shape, status] of [['postponed', 'Postponed'], ['dated', 'No linked result']] as const) {
      const r = read([olds[shape], moved], [m]);
      expect(r.new, shape).toMatchObject({ state: 'played', matchId: m.id });
      expect(r.old, shape).toMatchObject({ state: 'unplayed', matchId: null, reason: 'uncertain_other_meeting' });
      expect(r.old.view.statusText, shape).toBe(status);
      expect(r.old.publicRow.identity?.relatedMatchId, shape).toBe(m.id);
    }
    // Nothing played yet: the other meeting is only marked rescheduled.
    const before = read([olds.postponed, moved], [], '2027-05-01');
    expect(before.old).toMatchObject({ state: 'unplayed', reason: 'uncertain_other_meeting' });
    expect(before.old.view.state).toBe('postponed');
    // Re-identified within its own round: the other id contradicts it, so nothing is claimed.
    expect(read([olds.dated], [{ ...m, roundCode: '4' }]).old).toMatchObject({ state: 'unplayed', reason: 'provider_id_contradicts' });
  });

  it('re-identified while the result has AFL Tables numbering and no id: both rows are uncertain', () => {
    const old = fx('old', { roundCode: '1', postponed: true, matchDate: null });
    const moved = fx('new', { roundCode: '4', matchDate: '2027-05-10', rescheduled: true });
    const m = result({ roundCode: '1', matchDate: '2027-05-10' });
    const r = read([old, moved], [m], '2027-05-11');
    // The old row has the result's round but no date, the new one its date but not its round: neither is chosen.
    expect(r.old).toMatchObject({ state: 'unplayed', matchId: null, reason: 'date_not_confirmed' });
    expect(r.old.view.statusText).toBe('Postponed');
    expect(r.new).toMatchObject({ state: 'unplayed', matchId: null, reason: 'uncertain_other_meeting' });
    // Its date has passed, so it is no longer upcoming; the club's panel keeps it, marked (AFLDB-ISSUE-438).
    expect(selectClubUpcoming([r.new.publicRow], LIONS, '2027-05-11')).toEqual([]);
    expect(selectClubPastUndecided([r.new.publicRow], LIONS, '2027-05-11').map((f) => f.scheduleTag)).toEqual([NO_RESULT_YET]);
  });

  it('a same-day result proves nothing when the stored dates can be out of date (rev-429 M-1)', () => {
    // The league swapped the two dates; only the results are settled. A is still to be played.
    const a = fx('A', { matchDate: '2027-04-01' });
    const b = fx('B', { roundCode: '20', matchDate: '2027-08-01' });
    const playedB = result({ roundCode: '20', matchDate: '2027-04-01', providerMatchId: 'CD_M_B' });
    const uncertain = (fixtures: FixtureIdentityFact[], results: MatchIdentityFact[], shape: string) => {
      const r = read(fixtures, results, '2027-04-02').A;
      expect(r, shape).toMatchObject({ state: 'unplayed', matchId: null, reason: 'uncertain_other_meeting' });
      expect(r.view.statusText, shape).toBe('Scheduled');
    };
    uncertain([a, b], [playedB], 'the other fixture holds another date');
    uncertain([a, { ...b, homeClubId: CATS, awayClubId: LIONS }], [{ ...playedB, homeClubId: CATS, awayClubId: LIONS }], 'swapped sides');
    uncertain([a], [playedB], 'the other fixture is missing');
    uncertain([a, { ...b, matchDate: '2027-04-01', status: 'void' }], [playedB], 'the other fixture is void');
    uncertain([a, { ...b, matchDate: '2027-04-01', status: 'cancelled' }], [playedB], 'the other fixture is cancelled');
    uncertain([a, { ...b, matchDate: null, postponed: true }], [playedB], 'the other fixture is postponed');
    uncertain([a, fx('C', { roundCode: '20', matchDate: '2027-04-01' })], [playedB], 'the other fixture was itself re-identified');
    uncertain([a, { ...b, matchDate: '2027-04-01', homeClubId: CATS, awayClubId: LIONS }], [playedB], 'the other fixture has the other home side');
    uncertain([a, { ...b, matchDate: '2027-04-01' }], [playedB, result({ roundCode: '9' })], 'two results on one day');
    // Without a provider id on the result, the other fixture still accounts for it by its round.
    uncertain([a, b], [{ ...playedB, providerMatchId: null }], 'no id on the result');
    // Both entries hold the day the game was played: probably one game with two entries, still only a flag.
    expect(read([a, { ...b, matchDate: '2027-04-01' }], [playedB], '2027-04-02').A)
      .toMatchObject({ state: 'unplayed', reason: 'possible_replacement', view: { statusText: 'Scheduled' } });
  });

  it('a final is never a same-day result, and a fixture still to come is not uncertain because the clubs met before', () => {
    const f = fx('A', { matchDate: '2027-09-03' });
    const final = result({ roundCode: 'QF', roundType: 'qualifying_final', matchDate: '2027-09-03', providerMatchId: 'CD_M_qf' });
    expect(read([f, fx('qf', { roundCode: 'QF', roundType: 'qualifying_final', matchDate: '2027-09-03' })], [final], '2027-09-04').A)
      .toMatchObject({ state: 'unplayed', reason: null });
    const next = fx('next', { roundCode: '20', matchDate: '2027-08-01' });
    expect(read([fx('A'), next], [result({ providerMatchId: 'CD_M_A' })]).next).toMatchObject({ state: 'unplayed', reason: null });
    expect(read([next], [result({ roundCode: '2', providerMatchId: 'CD_M_x' })]).next).toMatchObject({ state: 'unplayed', reason: null });
  });

  it('a genuinely postponed game is never superseded (rev-429 L-1), on the reviewer\'s three shapes', () => {
    const g1 = fx('g1');
    const g2 = fx('g2', { roundCode: '20', matchDate: '2027-08-01' });
    const postponed = { postponed: true, matchDate: null };
    // Game 1 played, game 2 (same home side) postponed.
    const second = read([g1, { ...g2, ...postponed }], [result({ providerMatchId: 'CD_M_g1' })]);
    expect(second.g2).toMatchObject({ state: 'unplayed', reason: 'uncertain_other_meeting' });
    expect(second.g2.view).toMatchObject({ state: 'postponed', statusText: 'Postponed' });
    // Game 1 postponed, game 2 merely moved in time, nothing played.
    const first = read([{ ...g1, ...postponed }, { ...g2, rescheduled: true }], []);
    expect(first.g1).toMatchObject({ state: 'unplayed', reason: 'uncertain_other_meeting' });
    expect(first.g1.view.statusText).toBe('Postponed');
    // Game 1's result has no id and sits in another round; the reversed return leg is postponed.
    const back = fx('back', { roundCode: '20', homeClubId: CATS, awayClubId: LIONS, ...postponed });
    const ret = read([g1, back], [result({ roundCode: '1' })], '2027-04-02');
    expect(ret.back).toMatchObject({ state: 'unplayed', reason: 'uncertain_other_meeting' });
    expect(ret.back.view.statusText).toBe('Postponed');
    expect(ret.g1).toMatchObject({ state: 'unplayed', reason: 'uncertain_other_meeting' });
  });

  it.each([
    // Real home-and-away pairs with the same home side twice: season, home v away, [round, date] of each meeting.
    [2023, 'Greater Western Sydney v Hawthorn', ['5', '2023-04-16'], ['17', '2023-07-08']],
    [2023, 'Richmond v Sydney', ['5', '2023-04-14'], ['17', '2023-07-06']],
    [2024, 'Richmond v St Kilda', ['5', '2024-04-07'], ['23', '2024-08-11']],
    [2026, 'Hawthorn v Western Bulldogs', ['6', '2026-04-11'], ['14', '2026-06-05']],
  ] as const)('real same-home pair %i %s: postponing either meeting never makes it superseded', (season, _name, a, b) => {
    const meeting = (key: string, [roundCode, matchDate]: readonly [string, string]) => fx(key, { season, roundCode, matchDate });
    const played = (key: string, [roundCode, matchDate]: readonly [string, string], withId: boolean) => (
      result({ season, roundCode, matchDate, providerMatchId: withId ? `CD_M_${key}` : null }));
    const today = `${season}-10-01`;
    for (const withId of [true, false]) {
      const both = read([meeting('a', a), meeting('b', b)], [played('a', a, withId), played('b', b, withId)], today);
      // Without ids the two could have been exchanged, so neither is linked, before or after both are played.
      const linked = withId ? { state: 'played', reason: null } : { state: 'unplayed', matchId: null, reason: 'meetings_not_distinguished' };
      expect(both.a).toMatchObject(linked);
      expect(both.b).toMatchObject(linked);
      for (const [gone, goneAt, other, otherAt] of [['a', a, 'b', b], ['b', b, 'a', a]] as const) {
        const r = read([{ ...meeting(gone, goneAt), postponed: true, matchDate: null }, { ...meeting(other, otherAt), rescheduled: true }],
          [played(other, otherAt, withId)], today);
        expect(r[other]).toMatchObject(linked);
        expect(r[gone].state).toBe('unplayed');
        expect(r[gone].view.statusText).toBe('Postponed');
        // The other result, in its own round with no id, is accounted for: only the reschedule marker is a hint.
        expect(r[gone].reason).toBe('uncertain_other_meeting');
      }
    }
  });

  // --- the last failure: two meetings no stored fact tells apart (owner section 3, 26 Dec 2026) ---------------------

  const NOT_DISTINGUISHED = { state: 'unplayed', matchId: null, reason: 'meetings_not_distinguished' };

  it('two meetings that exchanged round and date: a result with no id is linked to neither, and both stay visible', () => {
    // A and B have the same home side. The league exchanged them; both stored rows are out of date. B is played in A's old place.
    const [a, b] = [fx('A'), fx('B', { roundCode: '20', matchDate: '2027-08-01' })];
    const playedB = result();
    const first = read([a, b], [playedB], '2027-04-02');
    expect(first.A).toMatchObject(NOT_DISTINGUISHED);
    expect(first.A.publicRow.identity).toMatchObject({ relatedMatchId: playedB.id, otherMeeting: { fixtureKey: 'B' } });
    expect(first.A.view).toMatchObject({ state: 'scheduled', resultHref: null });
    expect(upcoming(first)).toEqual(['A', 'B']);
    // Playing the other one adds nothing that tells them apart.
    const both = read([a, b], [playedB, result({ roundCode: '20', matchDate: '2027-08-01' })], '2027-08-02');
    for (const key of ['A', 'B']) expect(both[key], key).toMatchObject(NOT_DISTINGUISHED);
    // The provider's ids decide it at once, against the stored rounds and dates.
    const mB = result({ providerMatchId: 'CD_M_B' });
    const byId = read([a, b], [mB], '2027-04-02');
    expect(byId.B).toMatchObject({ state: 'played', matchId: mB.id, via: 'provider_id' });
    expect(byId.A).toMatchObject({ state: 'unplayed', matchId: null, reason: 'provider_id_contradicts' });
  });

  it('opposite home sides tell the two meetings apart unless they change too: current rows link, exchanged rows do not', () => {
    const [a, b] = [fx('A'), fx('B', { roundCode: '20', matchDate: '2027-08-01', homeClubId: CATS, awayClubId: LIONS })];
    const current = [result(), result({ roundCode: '20', matchDate: '2027-08-01', homeClubId: CATS, awayClubId: LIONS })];
    const right = read([a, b], current, '2027-08-02');
    expect([right.A.matchId, right.B.matchId]).toEqual(current.map((m) => m.id));
    expect(read([a, b], [current[0]], '2027-04-02').A).toMatchObject({ state: 'played', matchId: current[0].id });
    // Exchanged and both played: each round now holds the other home side, which used to read "Played (home/away reversed)".
    const exchanged = [result({ homeClubId: CATS, awayClubId: LIONS }), result({ roundCode: '20', matchDate: '2027-08-01' })];
    const r = read([a, b], exchanged, '2027-08-02');
    for (const key of ['A', 'B']) expect(r[key], key).toMatchObject(NOT_DISTINGUISHED);
    // One meeting, sides reversed: nothing else it could be, so it stays linked and marked.
    expect(read([a], [exchanged[0]]).A).toMatchObject({ state: 'played_home_away_differs', matchId: exchanged[0].id });
  });

  it('the other meeting may be stored only as a result, or be an administrator\'s, postponed or cancelled fixture', () => {
    const a = fx('A');
    const m = result();
    const later = result({ roundCode: '20', matchDate: '2027-08-01' });
    expect(read([a], [m, later]).A).toMatchObject({ ...NOT_DISTINGUISHED, publicRow: { identity: { otherMeeting: { matchId: later.id } } } });
    expect(read([a], [m, { ...later, homeClubId: CATS, awayClubId: LIONS }]).A).toMatchObject({ state: 'played', matchId: m.id });
    const other = { roundCode: '20', matchDate: '2027-08-01' };
    expect(read([a, fx('B', { ...other, providerMatchId: null })], [m]).A).toMatchObject(NOT_DISTINGUISHED);
    expect(read([a, fx('B', { ...other, matchDate: null, postponed: true })], [m]).A).toMatchObject(NOT_DISTINGUISHED);
    // A cancelled or void entry is not a game that can have been played in this one's place.
    for (const status of ['cancelled', 'void'] as const) {
      expect(read([a, fx('B', { ...other, status })], [m]).A, status).toMatchObject({ state: 'played', matchId: m.id });
    }
    // A final is never the other home-and-away meeting.
    expect(read([a, fx('F', { roundCode: 'QF', roundType: 'qualifying_final', matchDate: '2027-09-03' })],
      [m, result({ roundCode: 'QF', roundType: 'qualifying_final', matchDate: '2027-09-03' })]).A).toMatchObject({ state: 'played', matchId: m.id });
  });

  it('the other meeting\'s provider id settles a result without one by elimination', () => {
    const [a, b] = [fx('A'), fx('B', { roundCode: '20', matchDate: '2027-08-01' })];
    const m = result();
    const own = result({ roundCode: '20', matchDate: '2027-08-01', providerMatchId: 'CD_M_B' });
    const r = read([a, b], [m, own], '2027-08-02');
    expect(r.B).toMatchObject({ state: 'played', matchId: own.id, via: 'provider_id' });
    expect(r.A).toMatchObject({ state: 'played', matchId: m.id, via: 'round_pair' });
    // The other result's id is enough even when no fixture holds it: it is not A's.
    expect(read([a], [m, own]).A).toMatchObject({ state: 'played', matchId: m.id });
  });

  it('an administrator\'s fixture and a result whose provider fixture is not held (known limit 5)', () => {
    const manual = fx('M', { providerMatchId: null });
    const m = result({ providerMatchId: 'CD_M_X' });
    // The clubs' only stored meeting, agreeing with the result: linked, as before.
    expect(read([manual], [m]).M).toMatchObject({ state: 'played', matchId: m.id });
    // Another meeting with the same home side: the entry may have been made for that one.
    const other = { roundCode: '20', matchDate: '2027-08-01' };
    expect(read([manual, fx('Y', other)], [m]).M).toMatchObject(NOT_DISTINGUISHED);
    expect(read([manual, fx('N', { ...other, providerMatchId: null })], [m]).M).toMatchObject(NOT_DISTINGUISHED);
    expect(read([manual], [m, result({ ...other, providerMatchId: 'CD_M_Y' })]).M).toMatchObject(NOT_DISTINGUISHED);
    // An ordinary return meeting is no doubt.
    expect(read([manual, fx('Y', { ...other, homeClubId: CATS, awayClubId: LIONS })], [m]).M).toMatchObject({ state: 'played', matchId: m.id });
  });

  it('a cancelled fixture says why its round\'s result is not its own, and stays cancelled (review L-9)', () => {
    const old = fx('old', { status: 'cancelled' });
    const otherDay = read([old], [result({ matchDate: '2027-04-03' })]).old;
    expect(otherDay).toMatchObject({ state: 'unplayed', matchId: null, reason: 'date_not_confirmed' });
    expect(otherDay.view).toMatchObject({ state: 'cancelled', statusText: 'Cancelled', resultHref: null });
    expect(read([old, fx('B', { roundCode: '20', matchDate: '2027-08-01' })], [result()]).old).toMatchObject(NOT_DISTINGUISHED);
    // Another game by id is no question about this one.
    expect(read([old], [result({ providerMatchId: 'CD_M_x' })]).old).toMatchObject({ state: 'unplayed', reason: null });
  });

  it('an unresolved pair never stops the rest of the season from linking', () => {
    const [a, b] = [fx('A'), fx('B', { roundCode: '20', matchDate: '2027-08-01' })];
    const others = Array.from({ length: 8 }, (_, i) => fx(`o${i}`, { homeClubId: 100 + 2 * i, awayClubId: 101 + 2 * i, providerMatchId: i % 2 ? `CD_M_o${i}` : null }));
    const played = others.map((f, i) => result({ homeClubId: f.homeClubId!, awayClubId: f.awayClubId!, providerMatchId: i % 4 === 1 ? f.providerMatchId : null }));
    const r = read([a, ...others, b], [result(), ...played]);
    expect(r.A).toMatchObject(NOT_DISTINGUISHED);
    expect(others.map((f) => r[f.fixtureKey].matchId)).toEqual(played.map((m) => m.id));
  });

  it('every stored state of two meetings: a wrong link needs a meeting that nothing stored shows', () => {
    // The truth: X and Y, first published as rounds 4 and 20. Then one thing the league did to them.
    type At = { round: string; date: string; home: number };
    const published = (sameHome: boolean): [At, At] => [
      { round: '4', date: '2027-04-01', home: LIONS }, { round: '20', date: '2027-05-01', home: sameHome ? LIONS : CATS }];
    const flip = (at: At): At => ({ ...at, home: at.home === LIONS ? CATS : LIONS });
    const changes: Record<string, (x: At, y: At) => [At, At]> = {
      nothing: (x, y) => [x, y],
      'dates exchanged': (x, y) => [{ ...x, date: y.date }, { ...y, date: x.date }],
      'rounds exchanged': (x, y) => [{ ...x, round: y.round }, { ...y, round: x.round }],
      'round and date exchanged': (x, y) => [{ ...y, home: x.home }, { ...x, home: y.home }],
      'round, date and home side exchanged': (x, y) => [y, x],
      'first reversed': (x, y) => [flip(x), y],
      'both reversed': (x, y) => [flip(x), flip(y)],
      'exchanged, first reversed': (x, y) => [flip({ ...y, home: x.home }), { ...x, home: y.home }],
      'second moved into the first\'s round': (x, y) => [{ round: '9', date: '2027-04-20', home: x.home }, { ...y, round: x.round, date: '2027-04-03' }],
      'second moved onto the first\'s place, first moved away': (x, y) => [{ round: '9', date: '2027-04-20', home: x.home }, { ...x, home: y.home }],
    };
    const order = [[0, 1], [1, 0]] as const;
    const wrong = new Map<string, number>();
    let states = 0;
    let right = 0;
    for (const sameHome of [true, false]) for (const [change, apply] of Object.entries(changes)) {
      const was = published(sameHome);
      const now = apply(...was);
      // Each fixture: not held, or held as first published or as it is now, with its provider id or an administrator's.
      const held = [null, ...(['was', 'now'] as const).flatMap((at) => [true, false].map((id) => ({ at, id })))];
      const outcome = [null, true, false]; // no result, a result with its id, a result without
      for (const h0 of held) for (const h1 of held) for (const r0 of outcome) for (const r1 of outcome) {
        const fixtures = [h0, h1].flatMap((h, i) => {
          if (h === null) return [];
          const at = (h.at === 'was' ? was : now)[i];
          return [fx(`${i}`, { roundCode: at.round, matchDate: at.date, homeClubId: at.home, awayClubId: at.home === LIONS ? CATS : LIONS, providerMatchId: h.id ? `CD_M_${i}` : null })];
        });
        const results = [r0, r1].flatMap((id, i) => (id === null ? [] : [{
          ...result({ roundCode: now[i].round, matchDate: now[i].date, homeClubId: now[i].home, awayClubId: now[i].home === LIONS ? CATS : LIONS, providerMatchId: id ? `CD_M_${i}` : null }),
          id: 500 + i,
        }]));
        if (fixtures.length === 0 || results.length === 0) continue;
        states += 1;
        const where = JSON.stringify({ sameHome, change, h0, h1, r0, r1 });
        const got = read(fixtures, results);
        const decisions = (r: typeof got) => fixtures.map((f) => [f.fixtureKey, r[f.fixtureKey].state, r[f.fixtureKey].matchId, r[f.fixtureKey].reason]);
        // The same answer whatever order the rows arrive in, and every time it is asked.
        for (const [p, q] of [...order.map((o) => [o, [0, 1]] as const), ...order.map((o) => [o, [1, 0]] as const)]) {
          expect(decisions(read(p.flatMap((i) => fixtures[i] ?? []), q.flatMap((i) => results[i] ?? []))), where).toEqual(decisions(got));
        }
        const links = fixtures.flatMap((f) => (got[f.fixtureKey].matchId === null ? [] : [got[f.fixtureKey].matchId]));
        expect(new Set(links).size, `${where}: one result on two fixtures`).toBe(links.length);
        for (const f of fixtures) {
          const { matchId, via, reason } = got[f.fixtureKey];
          const m = results.find((x) => x.id === matchId);
          if (m === undefined) {
            // Not linked although its round holds a result of these clubs: always flagged.
            if (results.some((x) => x.roundCode === f.roundCode)) expect(reason, `${where}: flagged`).not.toBeNull();
            continue;
          }
          if (m.id === 500 + Number(f.fixtureKey)) { right += 1; continue; }
          // A wrong link. Never by id, and only when no other stored fixture or result of the pair has the result's home side
          // (except one whose id proves it another game): the exchange is then invisible in everything stored.
          expect(via, where).toBe('round_pair');
          const others = [...fixtures.filter((g) => g !== f), ...results.filter((x) => x !== m)];
          expect(others.filter((o) => o.homeClubId === m.homeClubId), where).toEqual([]);
          const kind = others.length === 0 ? 'only one meeting stored' : 'a home side changed too';
          wrong.set(kind, (wrong.get(kind) ?? 0) + 1);
        }
      }
    }
    // Before 26 Dec 2026: 313 wrong links in the same states, 174 of them beside another stored meeting with that home side.
    expect({ states, right, wrong: Object.fromEntries(wrong) })
      .toEqual({ states: 3840, right: 2276, wrong: { 'only one meeting stored': 54, 'a home side changed too': 46 } });
  });

  it('a date more than two whole days past with no result is no longer "Scheduled", with or without other evidence', () => {
    const f = fx('a', { matchDate: '2027-04-01' });
    expect(read([f], [], '2027-04-03').a.view.state).toBe('scheduled');
    const r = read([f], [], '2027-04-04').a;
    expect(r).toMatchObject({ state: 'unplayed', reason: null });
    expect(r.view).toMatchObject({ state: 'unresolved', statusText: 'No linked result', resultHref: null });
    expect(selectClubUpcoming([r.publicRow], LIONS, '2027-04-04')).toEqual([]);
    expect(selectClubPastUndecided([r.publicRow], LIONS, '2027-04-04')).toHaveLength(1);
    expect(read([{ ...f, status: 'cancelled' }], [], '2027-04-04').a.view.state).toBe('cancelled');
  });
});

describe('AFLDB-ISSUE-429: generated seasons with stale data never hide or misattribute a game still to be played', () => {
  /** What is true of one meeting, against what AFLDB has stored about it. */
  type Slot = { round: number; date: string };
  type Meeting = { id: string; home: number; away: number; was: Slot; now: Slot; postponed: boolean; reversed?: boolean };
  type Scenario =
    | 'swapped dates' | 'repeated meetings' | 'stale provider data' | 'changed provider ids' | 'cross-round rescheduling'
    | 'postponed fixtures' | 'conflicting candidates' | 'delayed results and incomplete updates' | 'home and away changes';
  type Row = { fact: FixtureIdentityFact; meeting: Meeting };
  /** Games still to play that the limit below covers: a meeting AFLDB does not hold, or a home side that changed as well. */
  const HIDDEN: Partial<Record<Scenario, number>> = { 'delayed results and incomplete updates': 5, 'home and away changes': 51 };

  const TODAY = '2027-06-15';
  const day = (n: number) => new Date(Date.UTC(2027, 2, 11 + n)).toISOString().slice(0, 10);
  const slot = (round: number, shift = 0): Slot => ({ round, date: day((round - 1) * 7 + shift) });
  /** mulberry32: the same seasons on every run. */
  const random = (seed: number) => {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  function season(scenario: Scenario, seed: number) {
    const next = random(seed);
    const chance = (p: number) => next() < p;
    const pick = (n: number) => Math.floor(next() * n);
    const rows: Row[] = [];
    const results: { fact: MatchIdentityFact; meeting: Meeting }[] = [];
    const push = (meeting: Meeting, key: string, at: Slot, over: Partial<FixtureIdentityFact> = {}) => rows.push({
      meeting,
      fact: {
        fixtureKey: key, season: 2027, roundCode: String(at.round), roundType: 'home_and_away', matchDate: at.date, status: 'scheduled',
        homeClubId: meeting.home, awayClubId: meeting.away, providerMatchId: key, postponed: false, rescheduled: false, ...over,
      },
    });
    for (let pair = 0; pair < 9; pair += 1) {
      const [home, away] = [100 + pair * 2, 101 + pair * 2];
      const meeting = (n: number, round: number): Meeting => {
        const reversed = n === 1 && chance(0.4);
        const was = slot(round, pick(4));
        return { id: `CD_M2027${pair}${n}`, home: reversed ? away : home, away: reversed ? home : away, was, now: was, postponed: false };
      };
      const a = meeting(0, 2 + pick(12));
      const pairMeetings = [a];
      if (scenario !== 'stale provider data' || chance(0.6)) pairMeetings.push(meeting(1, 15 + pick(8)));
      const b = pairMeetings[1];

      // What the league did.
      const swap = (dates: boolean, rounds: boolean) => {
        const [x, y] = [a.now, b.now];
        a.now = { round: rounds ? y.round : x.round, date: dates ? y.date : x.date };
        b.now = { round: rounds ? x.round : y.round, date: dates ? x.date : y.date };
      };
      if (scenario === 'swapped dates') swap(true, chance(0.3));
      else if (scenario === 'cross-round rescheduling') {
        if (chance(0.5)) swap(true, true); else { a.now = slot(15 + pick(8), pick(4)); b.now = slot(chance(0.5) ? a.was.round : 2 + pick(12), pick(4)); }
      } else if (scenario === 'postponed fixtures') {
        pairMeetings[pick(2)].postponed = true;
        if (chance(0.5)) { const other = pairMeetings.find((m) => !m.postponed)!; other.now = slot(chance(0.5) ? a.was.round : other.was.round, pick(4)); }
      } else if (scenario === 'home and away changes') {
        for (const m of pairMeetings) if (chance(0.4)) m.reversed = true;
        if (chance(0.5)) swap(true, true);
      } else if (scenario !== 'repeated meetings') {
        for (const m of pairMeetings) if (chance(0.5)) m.now = slot(1 + pick(22), pick(4));
        if (b && chance(0.4)) swap(true, chance(0.5));
      }

      // What AFLDB holds: each row current or still as first published, some rows missing, re-identified or duplicated.
      for (const [n, m] of pairMeetings.entries()) {
        const stale = scenario === 'repeated meetings' ? false : chance(0.6);
        const held = stale ? m.was : m.now;
        const rescheduled = !stale && m.now !== m.was;
        if (scenario === 'delayed results and incomplete updates' && chance(0.3)) continue;
        const parked = m.postponed && !stale ? { postponed: true, matchDate: null } : { rescheduled };
        push(m, m.id, held, { ...parked, ...(m.reversed && !stale ? { homeClubId: m.away, awayClubId: m.home } : {}) });
        if (scenario === 'changed provider ids' && chance(0.6)) push(m, `${m.id}_new`, m.now, { rescheduled: true });
        if (scenario === 'conflicting candidates' && n === 1 && chance(0.7)) {
          // Another row for the same two clubs on the first meeting's day: a cancelled, void or administrator's entry.
          const kind = pick(3);
          push(m, `${m.id}_other`, { round: chance(0.5) ? a.was.round : 9, date: a.was.date }, kind === 0 ? { status: 'cancelled' }
            : kind === 1 ? { status: 'void' } : { providerMatchId: null });
        }
      }
      for (const m of pairMeetings) {
        if (m.postponed || m.now.date > TODAY) continue;
        if (scenario === 'delayed results and incomplete updates' && chance(0.5)) continue;
        const id = scenario === 'changed provider ids' && chance(0.7) ? `${m.id}_new` : m.id;
        results.push({
          meeting: m,
          fact: {
            id: 1 + results.length, season: 2027, roundCode: String(m.now.round), roundType: 'home_and_away', matchDate: m.now.date, matchTime: null,
            venueId: null, homeClubId: m.reversed ? m.away : m.home, awayClubId: m.reversed ? m.home : m.away, providerMatchId: chance(0.65) ? id : null,
          },
        });
      }
    }
    return { rows, results };
  }

  it.each<Scenario>([
    'swapped dates', 'repeated meetings', 'stale provider data', 'changed provider ids', 'cross-round rescheduling',
    'postponed fixtures', 'conflicting candidates', 'delayed results and incomplete updates', 'home and away changes',
  ])('%s', (scenario) => {
    let unplayed = 0;
    let risky = 0;
    let linked = 0;
    let hidden = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const { rows, results } = season(scenario, seed);
      const facts = results.map((r) => r.fact);
      const evidence = fixtureIdentityEvidence(rows.map((r) => r.fact), facts, TODAY);
      const bound = new Map<number, string>();
      const publicRows = rows.map(({ fact, meeting }) => {
        const where = `${scenario}, seed ${seed}, ${fact.fixtureKey}`;
        const inRound = facts.filter((m) => m.roundCode === fact.roundCode && [m.homeClubId, m.awayClubId].includes(fact.homeClubId!));
        const exact = inRound.filter((m) => m.homeClubId === fact.homeClubId);
        const swapped = inRound.filter((m) => m.homeClubId !== fact.homeClubId);
        const counts = {
          status: fact.status, exactCount: exact.length, exactMatchId: exact[0]?.id ?? null, swappedCount: swapped.length,
          swappedMatchId: swapped[0]?.id ?? null, identity: evidence.get(fact.fixtureKey) ?? null,
        };
        const binding = resolveBinding(counts);
        const publicRow = row({
          ...counts, fixtureKey: fact.fixtureKey, season: 2027, roundCode: fact.roundCode, roundNumber: Number(fact.roundCode),
          matchDate: fact.matchDate, homeClubId: fact.homeClubId, awayClubId: fact.awayClubId, postponed: fact.postponed,
          rescheduled: fact.rescheduled && fact.matchDate !== null,
        });
        const view = toFixtureView(publicRow);
        if (binding.matchId !== null) {
          linked += 1;
          expect(bound.has(binding.matchId), `${where}: one result on two fixtures`).toBe(false);
          bound.set(binding.matchId, fact.fixtureKey);
        }
        const played = !meeting.postponed && meeting.now.date <= TODAY;
        // THE LIMIT: a result with no id on the row's own round and date, when nothing else stored of the pair has that
        // result's home side: no stored fact shows that another meeting took its place.
        const pairRow = (o: { homeClubId: number | null; awayClubId: number | null }) => (
          [o.homeClubId, o.awayClubId].includes(fact.homeClubId) && [o.homeClubId, o.awayClubId].includes(fact.awayClubId));
        const same = facts.some((m) => m.providerMatchId === null && inRound.includes(m) && m.matchDate === fact.matchDate
          && ![...rows.filter((o) => o.fact !== fact && o.fact.status === 'scheduled').map((o) => o.fact), ...facts.filter((o) => o !== m)]
            .some((o) => pairRow(o) && o.homeClubId === m.homeClubId));
        if (fact.status === 'scheduled' && !played && same) hidden += 1;
        if (fact.status === 'scheduled' && !played && !same) {
          unplayed += 1;
          const near = facts.filter((m) => [m.homeClubId, m.awayClubId].includes(fact.homeClubId!)
            && (m.roundCode === fact.roundCode || (m.matchDate === fact.matchDate)));
          expect(binding, where).toMatchObject({ state: 'unplayed', matchId: null });
          const pastDate = fact.matchDate !== null && Date.parse(TODAY) - Date.parse(fact.matchDate) > 2 * 86_400_000;
          expect(view.state, where).toBe(pastDate ? 'unresolved'
            : fact.postponed ? 'postponed' : fact.rescheduled ? 'rescheduled' : 'scheduled');
          expect(view.resultHref ?? '', where).not.toMatch(/^\/matches\//);
          expect(selectClubUpcoming([publicRow], fact.homeClubId!, TODAY).length, where)
            .toBe(fact.matchDate === null || fact.matchDate >= TODAY ? 1 : 0);
          // AFLDB-ISSUE-438: no unplayed game leaves its club's panel because its stored date is out of date.
          expect(clubUpcomingPanel([publicRow], fact.homeClubId!, TODAY).fixtures, where).toHaveLength(1);
          if (near.length > 0) {
            risky += 1;
            expect(binding.reason, `${where}: flagged for review`).not.toBeNull();
            expect(near.map((m) => m.id), where).toContain(evidence.get(fact.fixtureKey)!.relatedMatchId);
          }
        }
        return publicRow;
      });
      // Every row is on the season's page once, whatever was decided about it.
      expect(groupFixtureRounds(publicRows).flatMap((r) => r.fixtures.map((f) => f.key)).sort())
        .toEqual(rows.map((r) => r.fact.fixtureKey).sort());
    }
    // The scenario really produced games still to play beside a misleading result, and links still happen.
    expect(unplayed).toBeGreaterThan(500);
    // (Current data for two ordinary meetings never puts one beside the other's result.)
    if (scenario === 'repeated meetings') expect(risky).toBe(0); else expect(risky).toBeGreaterThan(50);
    expect(linked).toBeGreaterThan(300);
    expect(hidden).toBe(HIDDEN[scenario] ?? 0);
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
      row({ matchDate: '2027-03-21', status: 'cancelled', fixtureKey: 'cancelled' }),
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
    // Owner decision A: the panel links the club's complete season (the fixture page filtered to the club) and every club's.
    expect(panel.seasons).toEqual([{ season: 2027, href: '/seasons/2027/fixtures', clubHref: '/seasons/2027/fixtures?club=carlton' }]);
    expect(clubUpcomingPanel(rows, 99, today).total).toBe(0);
  });
});

describe('fixture model: a past date with no result stays in the club panel (AFLDB-ISSUE-438)', () => {
  const stale = (over: Partial<PublicFixtureRow> = {}) => row({ matchDate: '2027-04-01', fixtureKey: 'stale', ...over });
  /** The row as the reader hands it over on `day`: `overdue` is the shared evidence rule, not a value of this test. */
  const on = (day: string, r: PublicFixtureRow = stale()): PublicFixtureRow => ({
    ...r,
    identity: fixtureIdentityEvidence([{ ...r, providerMatchId: null }], [], day).get(r.fixtureKey) ?? null,
  });

  it('on its day it is upcoming; from the day after it reads "No result yet", and "Check date" once the season page says "No linked result"', () => {
    const seen = ['2027-04-01', '2027-04-02', '2027-04-03', '2027-04-04', '2027-12-31'].map((day) => {
      const panel = clubUpcomingPanel([on(day)], 1, day);
      return [day, panel.total, panel.past.total, ...panel.fixtures.map((f) => `${f.dateTextLong} ${f.scheduleTag} / ${f.statusText}`)];
    });
    expect(seen).toEqual([
      ['2027-04-01', 1, 0, 'Thu 1 Apr 2027 null / Scheduled'],
      ['2027-04-02', 0, 1, 'Thu 1 Apr 2027 No result yet / Scheduled'],
      ['2027-04-03', 0, 1, 'Thu 1 Apr 2027 No result yet / Scheduled'],
      ['2027-04-04', 0, 1, 'Thu 1 Apr 2027 Check date / No linked result'],
      ['2027-12-31', 0, 1, 'Thu 1 Apr 2027 Check date / No linked result'],
    ]);
    // The end point: the season's year. An old season leaves nothing behind.
    expect(clubUpcomingPanel([on('2028-01-01')], 1, '2028-01-01')).toMatchObject({ fixtures: [], total: 0, past: { total: 0, listed: 0 } });
  });

  it('only an undecided game stays; an uncertain one is undecided and is worded like any other', () => {
    const day = '2027-04-10';
    const linked = { byId: 'none', byIdMatchId: null, candidate: null, relatedMatchId: 9, overdue: true } as const;
    const listed = (over: Partial<PublicFixtureRow>) => clubUpcomingPanel([stale(over)], 1, day).fixtures.map((f) => f.scheduleTag);
    expect(listed({ identity: { ...linked, uncertain: 'uncertain_other_meeting' } })).toEqual([CHECK_DATE]);
    expect(listed({ identity: { ...linked, uncertain: 'possible_replacement' } })).toEqual([CHECK_DATE]);
    expect(listed({ identity: { ...linked, uncertain: 'uncertain_other_meeting', overdue: false } })).toEqual([NO_RESULT_YET]);
    expect(listed({ rescheduled: true })).toEqual([NO_RESULT_YET]);
    expect(listed({ confirmation: 'unconfirmed' })).toEqual([NO_RESULT_YET]);
    expect(listed({ exactCount: 1, exactMatchId: 5 }), 'played').toEqual([]);
    expect(listed({ exactCount: 2, exactMatchId: 5 }), 'result recorded').toEqual([]);
    expect(listed({ status: 'cancelled' })).toEqual([]);
    expect(listed({ status: 'cancelled', abandoned: true })).toEqual([]);
    expect(listed({ postponed: true }), 'postponed with a past date, as before').toEqual([]);
    expect(listed({ postponed: true, matchDate: null, matchTime: null })).toEqual(['Postponed']);
    expect(listed({ homeClubId: 3, awayClubId: 4 }), 'other clubs').toEqual([]);
  });

  it('the label turns with the season page\'s own status, at every hour, and a late Perth game is never told to check its date', () => {
    // 8:10 pm in Perth on 1 April is 11:10 pm in Melbourne; it ends after midnight there. Both clocks come from one instant.
    const perth = stale({ matchTime: '20:10', venueName: 'Perth Stadium', venueState: 'WA' });
    const seen: string[] = [];
    for (let at = Date.parse('2027-04-01T00:00:00Z'); at < Date.parse('2027-04-06T00:00:00Z'); at += 3_600_000) {
      const now = new Date(at);
      const read = on(now.toISOString().slice(0, 10), perth);
      const [shown] = clubUpcomingPanel([read], 1, aflToday(now)).fixtures;
      const season = groupFixtureRounds([read])[0].fixtures[0].statusText;
      expect(shown.scheduleTag === CHECK_DATE, now.toISOString()).toBe(season === 'No linked result');
      const line = `${shown.scheduleTag} / ${season}`;
      if (!seen.at(-1)?.endsWith(line)) seen.push(`${now.toISOString().slice(0, 13)} ${line}`);
    }
    expect(seen).toEqual([
      '2027-04-01T00 null / Scheduled',
      '2027-04-01T13 No result yet / Scheduled', // midnight in Melbourne, 9 pm in Perth: still being played
      '2027-04-04T00 Check date / No linked result',
    ]);
  });

  it('past dates come last, have their own limit and never take an upcoming fixture\'s place or its count', () => {
    seq = 0;
    const past = Array.from({ length: 5 }, (_, i) => row({ matchDate: `2027-04-0${i + 1}`, fixtureKey: `past-${i + 1}` }));
    const next = Array.from({ length: 9 }, (_, i) => row({ matchDate: `2027-05-0${i + 1}`, fixtureKey: `next-${i + 1}` }));
    const undated = row({ matchDate: null, matchTime: null, fixtureKey: 'undated' });
    const panelOf = (rows: PublicFixtureRow[]) => clubUpcomingPanel(rows, 1, '2027-04-20');
    const full = panelOf([...past, undated, ...next]);
    expect(full.fixtures.map((f) => f.key)).toEqual([
      ...next.slice(0, CLUB_PANEL_LIMIT).map((f) => f.fixtureKey), ...past.slice(-CLUB_PANEL_PAST_LIMIT).map((f) => f.fixtureKey)]);
    expect(clubPanelCountText(full)).toBe('Next 6 of 10 fixtures · 5 past dates with no linked result, latest 3 listed');
    expect(panelOf([past[0], undated, next[0]]).fixtures.map((f) => f.key)).toEqual(['next-1', 'undated', 'past-1']);
    expect(clubPanelCountText(panelOf([past[0], next[0]]))).toBe('1 fixture · 1 past date with no linked result');
    // Alone it still has a panel, with the season's links, and nothing in the count calls it upcoming.
    const alone = panelOf(past.slice(0, 2));
    expect(clubPanelCountText(alone)).toBe('2 past dates with no linked result');
    expect(alone.seasons.map((s) => s.season)).toEqual([2027]);
    expect(clubPanelCountText(panelOf(next))).toBe('Next 6 of 9 fixtures');
  });

  it('"today" is the date in Melbourne, across daylight saving and the new year', () => {
    expect(aflToday(new Date('2027-04-01T12:59:00Z'))).toBe('2027-04-01');
    expect(aflToday(new Date('2027-04-01T13:00:00Z')), 'AEDT').toBe('2027-04-02');
    expect(aflToday(new Date('2027-07-01T13:59:00Z'))).toBe('2027-07-01');
    expect(aflToday(new Date('2027-07-01T14:00:00Z')), 'AEST').toBe('2027-07-02');
    expect(aflToday(new Date('2027-12-31T13:00:00Z'))).toBe('2028-01-01');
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
    expect(cells['fx-006'].status).toBe('Cancelled');
    expect(cells['fx-007'].status).toBe('Played: Match result');
    expect(cells['fx-009'].status).toBe('Result recorded: Season results');
    expect(cells['fx-011']).toMatchObject({ home: '1st (not yet decided)', away: '4th (not yet decided)' });
    // The GF still carries labels: unconfirmed, never "result recorded" from other rounds' results (review L-1).
    expect(cells['fx-012'].status).toBe('To be confirmed');
    // Provider cancellations: the word only, never the writer's provenance (review M-1).
    expect(cells['fx-016'].status).toBe('Cancelled');
    expect(cells['fx-017'].status).toBe('Abandoned');
    // D-411-5: explicit postponement and reschedule, from the writer's markers only.
    expect(cells['fx-018']).toMatchObject({ date: DATE_TBC, time: TIME_TBC, status: 'Postponed' });
    expect(cells['fx-019']).toMatchObject({ date: 'Sat 22 May', time: '1:45 pm local time', status: 'Rescheduled' });
    // A row with no date, time or participant is never "Postponed" for that reason alone.
    expect(Object.entries(cells).filter(([, c]) => c.status === 'Postponed').map(([k]) => k)).toEqual(['fx-018']);
    expect(Object.entries(cells).filter(([, c]) => c.status === 'Rescheduled').map(([k]) => k)).toEqual(['fx-019']);
    expect(text).not.toMatch(/AFL API|provider match|CD_M|postponed:|rescheduled:/);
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
        // The shape the rule's mark names: every body row has the date first and Home third.
        const [marked] = findAll(wrapper, (n) => n.tag === 'table');
        expect(marked.attrs['data-ds-date-home'], anchor).toBe('3');
        for (const tr of findAll(wrapper, (n) => 'data-ds-row' in n.attrs)) {
          const cols = tr.children.filter((c): c is HNode => typeof c !== 'string').map((c) => c.attrs['data-ds-col']);
          expect(cols[0], anchor).toBe('date');
          expect(cols[2], anchor).toBe('home');
        }
      }
      const css = readFileSync(`src/styles/designs/${design}.css`, 'utf8').replace(/\r\n/g, '\n');
      const prefix = `.site-design.ds-root.ds-${design}[data-site-design="${design}"]`;
      const table = `${prefix} .ds-page[data-ds-page] .ds-fx-anchored [data-ds-scroll] .ds-table`
        + '[data-ds-date-home][data-ds-date-home][data-ds-date-home][data-ds-date-home="3"]:not(tr td)';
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

// ---- AFLDB-ISSUE-411 owner decision A: one club's whole season -------------------------------------------------

type ClubRef = { id: number; slug: string; name: string };
const RICHMOND: ClubRef = { id: 2, slug: 'richmond', name: 'Richmond' };
const CARLTON: ClubRef = { id: 1, slug: 'carlton', name: 'Carlton' };
const WEST_COAST: ClubRef = { id: 7, slug: 'west-coast', name: 'West Coast' };
const ADELAIDE: ClubRef = { id: 8, slug: 'adelaide', name: 'Adelaide' };

function sides(home: ClubRef | string, away: ClubRef | string): Partial<PublicFixtureRow> {
  const one = (s: ClubRef | string, side: 'home' | 'away') => (typeof s === 'string'
    ? { [`${side}ClubId`]: null, [`${side}ClubSlug`]: null, [`${side}ClubName`]: null, [`${side}Placeholder`]: s }
    : { [`${side}ClubId`]: s.id, [`${side}ClubSlug`]: s.slug, [`${side}ClubName`]: s.name, [`${side}Placeholder`]: null });
  return { ...one(home, 'home'), ...one(away, 'away') } as Partial<PublicFixtureRow>;
}

/** Richmond plays c1 (H), c3 (A, Perth), c5 (A, played), c7 (H, cancelled), c8 (A, undated), c9 (H, EF v a label). */
function clubSeason(): PublicFixtureRow[] {
  seq = 0;
  const r = (key: string, over: Partial<PublicFixtureRow>) => ({ ...row(over), fixtureKey: key });
  const perth = { venueSlug: 'perth-stadium', venueName: 'Perth Stadium' };
  return [
    r('c1', { ...sides(RICHMOND, CARLTON), matchDate: '2027-03-18', matchTime: '19:20' }),
    r('c2', { ...sides(WEST_COAST, ADELAIDE), ...perth, matchDate: '2027-03-20', matchTime: '18:10' }),
    r('c3', { ...sides(WEST_COAST, RICHMOND), ...perth, roundCode: '2', roundNumber: 2, matchDate: '2027-03-27' }),
    r('c4', { ...sides(CARLTON, ADELAIDE), roundCode: '2', roundNumber: 2, matchDate: '2027-03-26' }),
    r('c5', { ...sides(ADELAIDE, RICHMOND), roundCode: '3', roundNumber: 3, matchDate: '2027-04-03', exactCount: 1, exactMatchId: 501 }),
    r('c6', { ...sides(CARLTON, WEST_COAST), roundCode: '3', roundNumber: 3, matchDate: '2027-04-04' }),
    r('c7', { ...sides(RICHMOND, ADELAIDE), roundCode: '4', roundNumber: 4, matchDate: '2027-04-10', status: 'cancelled' }),
    r('c8', { ...sides(CARLTON, RICHMOND), roundCode: '5', roundNumber: 5, matchDate: null, matchTime: null, confirmation: 'unconfirmed' }),
    r('c9', { ...sides(RICHMOND, '5th'), roundCode: 'EF', roundNumber: null, roundType: 'elimination_final', matchDate: null,
      matchTime: null, confirmation: 'unconfirmed' }),
    r('c10', { ...sides('1st', '4th'), roundCode: 'QF', roundNumber: null, roundType: 'qualifying_final', matchDate: null,
      matchTime: null, confirmation: 'unconfirmed' }),
  ];
}
const RICHMOND_KEYS = ['c1', 'c3', 'c5', 'c7', 'c8', 'c9'];

async function renderClubView(design: string, club: string | string[] | undefined): Promise<{ root: HNode; html: string }> {
  mockState.design = design;
  const { default: Page } = await import('@/app/seasons/[year]/fixtures/by-club/page');
  const element = await Page({
    params: Promise.resolve({ year: '2027' }),
    searchParams: Promise.resolve(club === undefined ? {} : { club }),
  });
  const { prelude } = await prerender(element);
  const html = await new Response(prelude).text();
  return { root: parseHtml(html), html };
}

/** The filter form as a reader meets it: action, method, the select's name, its options and the selected one. */
function filterForm(root: HNode) {
  const forms = findAll(root, (n) => n.tag === 'form' && 'data-fx-filter' in n.attrs);
  expect(forms).toHaveLength(1);
  const [form] = forms;
  const select = findAll(form, (n) => n.tag === 'select')[0];
  const options = findAll(select, (n) => n.tag === 'option');
  const label = findAll(form, (n) => n.tag === 'label')[0];
  return {
    action: form.attrs.action,
    method: form.attrs.method,
    name: select.attrs.name,
    labelled: label.attrs.for === select.attrs.id,
    options: options.map((o) => [o.attrs.value, clean(textOf(o))]),
    selected: options.filter((o) => 'selected' in o.attrs).map((o) => o.attrs.value),
    submit: findAll(form, (n) => n.tag === 'button').map((b) => [b.attrs.type, clean(textOf(b))]),
    reset: findAll(form, (n) => n.tag === 'a').map((a) => [a.attrs.href, clean(textOf(a))]),
    status: findAll(form, (n) => 'data-fx-filter-status' in n.attrs).map((n) => clean(textOf(n))),
  };
}

const rowsOf = (design: string, root: HNode) => (design === 'classic' ? classicCells(root, 'round-') : designCells(root, 'fixtures-'));

describe('club filter model (owner decision A)', () => {
  it('reads the parameter strictly: absent or blank is none, the first value counts, only a slug shape is a slug', () => {
    expect(parseClubParam(undefined)).toEqual({ kind: 'none' });
    expect(parseClubParam('')).toEqual({ kind: 'none' });
    expect(parseClubParam('   ')).toEqual({ kind: 'none' });
    expect(parseClubParam(' Richmond ')).toEqual({ kind: 'slug', slug: 'richmond' });
    expect(parseClubParam(['west-coast', 'richmond'])).toEqual({ kind: 'slug', slug: 'west-coast' });
    for (const bad of ['<script>alert(1)</script>', '../clubs', 'west coast', 'a--b', '-a', 'richmond;drop', '%27', 'x'.repeat(65)]) {
      expect(parseClubParam(bad), bad).toEqual({ kind: 'malformed' });
    }
    expect(parseClubParam('x'.repeat(64))).toEqual({ kind: 'slug', slug: 'x'.repeat(64) });
  });

  it('offers every participating club once, by name, and never a provider label', () => {
    const options = fixtureClubOptions(clubSeason());
    expect(options.map((o) => o.name)).toEqual(['Adelaide', 'Carlton', 'Richmond', 'West Coast']);
    expect(options.map((o) => o.slug)).toEqual(['adelaide', 'carlton', 'richmond', 'west-coast']);
  });

  it('a club: every fixture naming it, home and away, once each, in the full page\'s order, labels kept, count exact', () => {
    const rows = clubSeason();
    const filter = filterFixturesByClub(rows, parseClubParam('richmond'));
    expect(filter.rows.map((r) => r.fixtureKey)).toEqual(RICHMOND_KEYS);
    expect(new Set(filter.rows).size).toBe(filter.rows.length);
    expect(filter.selection).toEqual({ kind: 'club', club: RICHMOND, home: 3, away: 3 });
    // Round grouping and order are the full page's, restricted to the club.
    const full = groupFixtureRounds(rows).flatMap((g) => g.fixtures.map((f) => f.key)).filter((k) => RICHMOND_KEYS.includes(k));
    expect(groupFixtureRounds(filter.rows).flatMap((g) => g.fixtures.map((f) => f.key))).toEqual(full);
    expect(groupFixtureRounds(filter.rows).map((g) => g.roundCode)).toEqual(['1', '2', '3', '4', '5', 'EF']);
    // The EF against a label is Richmond's real fixture with an unconfirmed opponent.
    expect(toFixtureView(filter.rows.find((r) => r.fixtureKey === 'c9')!).away).toEqual({ kind: 'label', label: '5th' });
    expect(clubFilterStatus(filter.selection, 2027)).toBe('Richmond: 6 fixtures, 3 home and 3 away');
    const wce = filterFixturesByClub(rows, parseClubParam('west-coast'));
    expect([wce.rows.map((r) => r.fixtureKey), clubFilterStatus(wce.selection, 2027)])
      .toEqual([['c2', 'c3', 'c6'], 'West Coast: 3 fixtures, 2 home and 1 away']);
    // Every option's own count: the rows naming it, and the union covers every fixture with a club.
    const counted = fixtureClubOptions(rows).map((o) => filterFixturesByClub(rows, { kind: 'slug', slug: o.slug }).rows.length);
    expect(counted).toEqual([4, 4, 6, 3]);
  });

  it('nothing selected, an unknown club, a club with no fixture this season and a malformed value', () => {
    const rows = clubSeason();
    expect(filterFixturesByClub(rows, { kind: 'none' })).toMatchObject({ selection: { kind: 'all' } });
    expect(filterFixturesByClub(rows, { kind: 'none' }).rows).toHaveLength(rows.length);
    const named = filterFixturesByClub(rows, parseClubParam('fitzroy'), (slug) => (slug === 'fitzroy' ? 'Fitzroy' : null));
    expect([named.rows, clubFilterStatus(named.selection, 2027)]).toEqual([[], 'No 2027 fixture is recorded for Fitzroy.']);
    const unknown = filterFixturesByClub(rows, parseClubParam('no-such-club'));
    expect(clubFilterStatus(unknown.selection, 2027)).toBe('No club in the 2027 fixture matches that selection.');
    const lookups: string[] = [];
    const malformed = filterFixturesByClub(rows, parseClubParam('<b>x</b>'), (slug) => { lookups.push(slug); return 'X'; });
    expect([malformed.rows, malformed.selection, lookups]).toEqual([[], { kind: 'none-recorded', clubName: null }, []]);
    const view = clubFilterView(named, 2027, '/seasons/2027/fixtures');
    expect(view).toMatchObject({ selectedSlug: null, resetHref: '/seasons/2027/fixtures', param: 'club' });
    expect(clubFilterView(filterFixturesByClub(rows, { kind: 'none' }), 2027, '/seasons/2027/fixtures'))
      .toMatchObject({ selectedSlug: null, resetHref: null, status: null });
  });

  it('the club URL is the fixture page with ?club=, encoded', () => {
    expect(fixturesPath(2027)).toBe('/seasons/2027/fixtures');
    expect(fixturesPath(2027, 'west-coast')).toBe('/seasons/2027/fixtures?club=west-coast');
    expect(fixturesPath(2027, 'a b')).toBe('/seasons/2027/fixtures?club=a%20b');
  });
});

describe('/seasons/[year]/fixtures?club=: the club view in Classic and the three designs', () => {
  beforeEach(() => {
    mockState.rows = clubSeason();
    mockState.recordedOn = '2026-12-22';
    mockState.season = { year: 2027, league: 'AFL' };
    mockState.knownClubs = { fitzroy: { name: 'Fitzroy' } };
    mockState.getClubCalls = [];
  });

  it('the cached page reads no search parameter and stays ISR; the club view is force-dynamic (AFLDB-ISSUE-357)', async () => {
    const page = readFileSync('src/app/seasons/[year]/fixtures/page.tsx', 'utf8');
    expect(page.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/searchParams|cookies\(|headers\(/);
    const isr = await import('@/app/seasons/[year]/fixtures/page');
    expect(isr.revalidate).toBe(3600);
    const byClub = await import('@/app/seasons/[year]/fixtures/by-club/page');
    expect(byClub.dynamic).toBe('force-dynamic');
    expect('generateStaticParams' in byClub).toBe(false);
  });

  it('a link into a club view is a document link, never next/link (the client router would reuse the all-clubs page)', () => {
    // Isolated build, 23 Dec 2026: with the all-clubs page prefetched (the panel's "All clubs" link scrolled into view),
    // a next/link navigation to `?club=` rendered the all-clubs page under the club URL. The form is a plain GET form.
    const columns = readFileSync('src/components/site-design/primitives/fixture-columns.tsx', 'utf8');
    expect(columns).toContain('<a href={s.clubHref}>');
    expect(columns).not.toMatch(/<Link[^>]*href=\{s\.clubHref\}/);
    const filter = readFileSync('src/components/fixtures/FixtureClubFilter.tsx', 'utf8');
    expect(filter).toMatch(/<form method="get" action=\{view\.action\}/);
    expect(filter).not.toContain("from 'next/form'");
  });

  it('the select is keyed by the selection, so a client navigation never leaves it on the previous club', () => {
    // Isolated build, 23 Dec 2026 (4cf11cbf): `defaultValue` applies only at mount; after "Show all clubs", Back or
    // Forward through client-rendered views the select kept the old club while the page showed another.
    const filter = readFileSync('src/components/fixtures/FixtureClubFilter.tsx', 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
    const select = filter.match(/<select\b[^>]*>/)?.[0] ?? '';
    expect(select).toContain("key={view.selectedSlug ?? ''}");
    expect(select).toContain("defaultValue={view.selectedSlug ?? ''}");
  });

  it('no client navigation anywhere in src/ targets a club view (next/link, router.push/replace, redirect to ?club=)', () => {
    // The rule on `fixturesPath`: the client router would render the prefetched all-clubs page under the club URL.
    const offenders: string[] = [];
    const clubTarget = /fixturesPath\([^()]*,[^()]*\)|clubHref|\?club=/;
    for (const entry of readdirSync('src', { recursive: true }) as string[]) {
      const file = `src/${entry.replace(/\\/g, '/')}`;
      if (!/\.(ts|tsx)$/.test(file)) continue;
      const source = readFileSync(file, 'utf8');
      for (const m of source.matchAll(/<Link\b[^>]*>/g)) if (clubTarget.test(m[0])) offenders.push(`${file}: ${m[0]}`);
      for (const m of source.matchAll(/router\.(?:push|replace|prefetch)\(([^)]*)\)/g)) {
        if (clubTarget.test(m[1])) offenders.push(`${file}: ${m[0]}`);
      }
    }
    expect(offenders).toEqual([]);
    // The rule is written where a future caller will read it.
    expect(readFileSync('src/lib/fixtures/public.ts', 'utf8')).toContain('never navigate to a club path');
  });

  it('a parameter that selects no club redirects to the cached page; a selection, even an unknown one, does not', async () => {
    const byClub = await import('@/app/seasons/[year]/fixtures/by-club/page');
    const call = async (year: string, query: Record<string, string | string[] | undefined>) => {
      mockState.redirects = [];
      const props = { params: Promise.resolve({ year }), searchParams: Promise.resolve(query) };
      const outcome = { page: 'rendered', metadata: 'returned' };
      await byClub.default(props).catch((e: Error) => { outcome.page = e.message; });
      await byClub.generateMetadata(props).catch((e: Error) => { outcome.metadata = e.message; });
      return { ...outcome, targets: mockState.redirects };
    };
    // `?club=%20`, `?club=&club=` (both reach this route through the rewrite) and this path with no parameter.
    for (const query of [{ club: ' ' }, { club: ['', ''] }, { club: ['  ', 'richmond'] }, {}]) {
      expect(await call('2027', query), JSON.stringify(query)).toEqual({
        page: 'NEXT_REDIRECT', metadata: 'NEXT_REDIRECT', targets: ['/seasons/2027/fixtures', '/seasons/2027/fixtures'],
      });
    }
    for (const query of [{ club: 'richmond' }, { club: 'no-such-club' }, { club: '<x>' }, { club: 'fitzroy' }]) {
      expect(await call('2027', query), JSON.stringify(query)).toEqual({ page: 'rendered', metadata: 'returned', targets: [] });
    }
    // An out-of-range year is not redirected; it is left to the shared view's own 404 (notFound()).
    expect(await call('1800', { club: ' ' })).toEqual({ page: 'rendered', metadata: 'returned', targets: [] });
  });

  it('next.config.ts sends only a non-empty club parameter on the fixture path to the club view, before the filesystem', async () => {
    const { createRequire } = await import('node:module');
    const req = createRequire(import.meta.url);
    const { matchHas } = req('next/dist/shared/lib/router/utils/prepare-destination');
    const { getPathMatch } = req('next/dist/shared/lib/router/utils/path-match');
    const { default: config } = await import('../next.config');
    const rewrites = await config('phase-development-server').rewrites!() as { beforeFiles: { source: string; destination: string; has?: unknown[] }[] };
    const rule = rewrites.beforeFiles.find((r) => r.destination.includes('by-club'))!;
    expect(rule).toEqual({
      source: '/seasons/:year(\\d{4})/fixtures', has: [{ type: 'query', key: 'club' }], destination: '/seasons/:year/fixtures/by-club',
    });
    const path = getPathMatch(rule.source);
    expect(path('/seasons/2027/fixtures')).toEqual({ year: '2027' });
    for (const other of ['/seasons/2027', '/seasons/27/fixtures', '/seasons/2027/fixtures/by-club', '/clubs/richmond']) {
      expect(path(other), other).toBe(false);
    }
    const has = (query: Record<string, string | string[]>) => matchHas({ headers: {} }, query, rule.has) !== false;
    expect(has({ club: 'richmond' })).toBe(true);
    expect(has({ club: ['richmond', 'carlton'] })).toBe(true);
    expect(has({ club: '<script>' })).toBe(true);
    // Empty or absent: the cached page answers (the All clubs submission is `?club=`).
    expect(has({ club: '' })).toBe(false);
    expect(has({})).toBe(false);
    expect(has({ season: '2027' })).toBe(false);
  });

  for (const design of ['classic', ...DESIGNS]) {
    it(`${design}: the cached page offers every club, All clubs selected, as a plain GET form (no script needed)`, async () => {
      const root = await renderFixturesPage(design);
      const form = filterForm(root);
      expect(form).toEqual({
        action: '/seasons/2027/fixtures', method: 'get', name: 'club', labelled: true,
        options: [['', 'All clubs'], ['adelaide', 'Adelaide'], ['carlton', 'Carlton'], ['richmond', 'Richmond'], ['west-coast', 'West Coast']],
        selected: [''], submit: [['submit', 'Show fixture']], reset: [], status: [],
      });
      expect(rowsOf(design, root).order).toHaveLength(10);
    });

    it(`${design}: ?club=richmond lists Richmond's six fixtures, home and away, with its count, reset and selection`, async () => {
      const { root } = await renderClubView(design, 'richmond');
      expect(h1Of(root)).toEqual(['2027 AFL Fixture: Richmond']);
      const { order, cells } = rowsOf(design, root);
      expect(order).toEqual(RICHMOND_KEYS);
      expect(cells.c3).toMatchObject({ home: 'West Coast', away: 'Richmond', venue: 'Perth Stadium' });
      expect(cells.c5.status).toBe('Played: Match result');
      expect(cells.c7.status).toBe('Cancelled');
      expect(cells.c8).toMatchObject({ date: DATE_TBC, status: 'To be confirmed' });
      expect(cells.c9).toMatchObject({ home: 'Richmond', away: '5th (not yet decided)' });
      expect(hrefsOf(root, '/matches/')).toEqual(['/matches/501']);
      const form = filterForm(root);
      expect([form.selected, form.reset, form.status]).toEqual([
        ['richmond'], [['/seasons/2027/fixtures', 'Show all clubs']], ['Richmond: 6 fixtures, 3 home and 3 away'],
      ]);
      expect(clean(textOf(root))).toContain('6 fixtures · 6 rounds');
      // Round navigation lists only the club's rounds.
      const nav = findAll(root, (n) => n.tag === 'nav' && n.attrs['aria-label'] === 'Rounds')[0];
      expect(findAll(nav, (n) => n.tag === 'a').map((a) => a.attrs.href))
        .toEqual(['#round-1', '#round-2', '#round-3', '#round-4', '#round-5', '#round-ef']);
      expect(mockState.getClubCalls).toEqual([]);
    });

    it(`${design}: ?club=fitzroy (a club with no fixture this season) shows the filtered empty state, named from clubs`, async () => {
      const { root } = await renderClubView(design, 'fitzroy');
      const text = clean(textOf(root));
      expect(text).toContain('No fixtures to show');
      expect(text).toContain('No 2027 fixture is recorded for Fitzroy.');
      expect(text).not.toContain('No fixture recorded');
      expect(rowsOf(design, root).order).toEqual([]);
      // The way back three times: the trail's Fixture crumb, the form's reset and the empty state's link.
      expect(hrefsOf(root, '/seasons/2027/fixtures')).toEqual(Array(3).fill('/seasons/2027/fixtures'));
      expect(filterForm(root).selected).toEqual(['']);
      expect(h1Of(root)).toEqual(['2027 AFL Fixture']);
      expect(mockState.getClubCalls).toEqual(['fitzroy']);
    });

    it(`${design}: a hostile or malformed value is never echoed and never looked up`, async () => {
      const { html, root } = await renderClubView(design, '"><script>alert(1)</script>');
      expect(html).not.toContain('alert(1)');
      expect(html).not.toContain('<script>alert');
      expect(filterForm(root).status).toEqual(['No club in the 2027 fixture matches that selection.']);
      expect(mockState.getClubCalls).toEqual([]);
      const upper = await renderClubView(design, ['WEST-COAST', 'richmond']);
      expect(rowsOf(design, upper.root).order).toEqual(['c2', 'c3', 'c6']);
    });
  }

  for (const design of DESIGNS) {
    it(`${design}: the club view prints Classic's cells, order and status`, async () => {
      const classic = await renderClubView('classic', 'west-coast');
      const view = await renderClubView(design, 'west-coast');
      expect(designCells(view.root, 'fixtures-')).toEqual(classicCells(classic.root, 'round-'));
      expect(filterForm(view.root)).toEqual(filterForm(classic.root));
      expect(h1Of(view.root)).toEqual(h1Of(classic.root));
    });
  }

  it('a season with no fixture ignores the parameter: the season\'s own empty state, no form', async () => {
    mockState.rows = [];
    const { root } = await renderClubView('classic', 'richmond');
    expect(clean(textOf(root))).toContain('No fixture recorded');
    expect(findAll(root, (n) => n.tag === 'form')).toEqual([]);
  });

  it('metadata: the club view is noindex, follow with the unfiltered page as canonical; the cached page is indexable', async () => {
    const isr = await import('@/app/seasons/[year]/fixtures/page');
    const byClub = await import('@/app/seasons/[year]/fixtures/by-club/page');
    const plain = await isr.generateMetadata({ params: Promise.resolve({ year: '2027' }) });
    expect(plain.robots).toBeUndefined();
    expect(plain.alternates?.canonical).toBe('/seasons/2027/fixtures');
    const club = await byClub.generateMetadata({
      params: Promise.resolve({ year: '2027' }), searchParams: Promise.resolve({ club: 'richmond' }),
    });
    expect(club.robots).toEqual({ index: false, follow: true });
    expect(club.alternates?.canonical).toBe('/seasons/2027/fixtures');
    expect(String(club.title)).toContain('2027 AFL Fixture: Richmond');
    const junk = await byClub.generateMetadata({
      params: Promise.resolve({ year: '2027' }), searchParams: Promise.resolve({ club: '<x>' }),
    });
    expect([junk.robots, String(junk.title)]).toEqual([{ index: false, follow: true }, '2027 AFL Fixture — Rounds, Dates, Times & Venues']);
  });
});

describe('/seasons: a fixture season with no season summary is linked in every design (owner decision D)', () => {
  const fixtureOnly = [{ season: 2027, href: '/seasons/2027/fixtures', count: 218 }];

  async function renderIndex(design: string, seasons: typeof fixtureOnly): Promise<HNode> {
    if (design === 'classic') {
      mockState.design = 'classic';
      mockState.fixtureOnly = seasons.map(({ season, count }) => ({ season, count }));
      const { default: Page } = await import('@/app/seasons/page');
      const { prelude } = await prerender(await Page({ searchParams: Promise.resolve({}) }));
      return parseHtml(await new Response(prelude).text());
    }
    const modules = {
      'footy-record': async () => (await import('@/components/site-design/footy-record/pages/SeasonsIndex')).FootyRecordSeasonsIndex,
      'stats-desk': async () => (await import('@/components/site-design/stats-desk/pages/SeasonsIndex')).StatsDeskSeasonsIndex,
      'club-archive': async () => (await import('@/components/site-design/club-archive/pages/SeasonsIndex')).ClubArchiveSeasonsIndex,
    } as const;
    const Component = await modules[design as keyof typeof modules]();
    const props = { design, seasons: [], described: [], errors: [], filters: null, fixtureOnlySeasons: seasons };
    const { prelude } = await prerender(createElement(Component as (p: typeof props) => React.ReactNode, props as never));
    return parseHtml(await new Response(prelude).text());
  }

  for (const design of ['classic', ...DESIGNS]) {
    it(`${design}: one line per such season, linking its fixture; nothing when there is none`, async () => {
      const root = await renderIndex(design, fixtureOnly);
      const lines = findAll(root, (n) => 'data-fx-upcoming-season' in n.attrs);
      expect(lines.map((n) => [n.attrs['data-fx-upcoming-season'], clean(textOf(n))])).toEqual([[
        '2027', '2027 fixture · 218 fixtures by round, with dates, venue-local times and venues. AFLDB has no 2027 season summary yet.',
      ]]);
      expect(findAll(lines[0], (n) => n.tag === 'a').map((a) => a.attrs.href)).toEqual(['/seasons/2027/fixtures']);
      const none = await renderIndex(design, []);
      expect(findAll(none, (n) => 'data-fx-upcoming-season' in n.attrs)).toEqual([]);
    });
  }
});

describe('club page upcoming-fixtures panel: Classic and the three designs print the same rows', () => {
  async function renderPanel(design: string, build?: () => PublicFixtureRow[], today = '2027-03-01'): Promise<HNode> {
    seq = 0;
    const rows = build ? build() : [
      row({ matchDate: '2027-03-19', homeClubId: 5, homeClubSlug: 'sydney', homeClubName: 'Sydney', awayClubId: 1,
        awayClubSlug: 'carlton', awayClubName: 'Carlton' }),
      row({ matchDate: '2027-03-12', venueState: 'VIC' }),
      row({ matchDate: null, matchTime: null, venueSlug: null, venueName: null, confirmation: 'unconfirmed' }),
    ];
    const panel = clubUpcomingPanel(rows, 1, today);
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
      expect(hrefsOf(root, '/seasons/')).toEqual(['/seasons/2027/fixtures', '/seasons/2027/fixtures?club=carlton']);
      expect(findAll(root, (n) => n.tag === 'h2').map((n) => clean(textOf(n)))).toEqual(['Upcoming fixtures']);
      expect(clean(textOf(root))).not.toContain('means not recorded');
    });
  }

  // D-411-5 (owner, 24 Dec 2026): the panel has no status column, so its date cell carries the indicator.
  const d4115 = () => [
    row({ matchDate: '2027-04-03', matchTime: '16:35', rescheduled: true }),
    row({ matchDate: null, matchTime: null, postponed: true }),
    row({ matchDate: '2027-03-20' }),
  ];
  for (const design of ['classic', ...DESIGNS] as const) {
    it(`${design}: a postponed and a rescheduled fixture carry their indicator beside the date`, async () => {
      const root = await renderPanel(design, d4115);
      const { order, cells } = design === 'classic' ? classicCells(root, 'club-upcoming') : designCells(root, 'club-upcoming-fixtures');
      expect(order).toEqual(['fx-003', 'fx-001', 'fx-002']);
      expect(cells['fx-001'].date).toBe('Sat 3 Apr 2027 · Rescheduled');
      expect(cells['fx-002'].date).toBe(`${DATE_TBC} · Postponed`);
      expect(cells['fx-003'].date).toBe('Sat 20 Mar 2027');
      expect(findAll(root, (n) => 'data-fx-schedule-tag' in n.attrs).map((n) => n.attrs['data-fx-schedule-tag']))
        .toEqual(['rescheduled', 'postponed']);
    });
  }

  for (const design of ['classic', ...DESIGNS] as const) {
    it(`${design}: a past date with no result is marked in words, after the upcoming games (AFLDB-ISSUE-438)`, async () => {
      const overdue = { byId: 'none', byIdMatchId: null, candidate: null, uncertain: null, relatedMatchId: null, overdue: true } as const;
      const root = await renderPanel(design, () => d4115().map((r) => (r.matchDate === '2027-03-20' ? { ...r, identity: overdue } : r)), '2027-04-05');
      const { order, cells } = design === 'classic' ? classicCells(root, 'club-upcoming') : designCells(root, 'club-upcoming-fixtures');
      expect(order).toEqual(['fx-002', 'fx-003', 'fx-001']);
      expect(cells['fx-003'].date).toBe('Sat 20 Mar 2027 · Check date');
      expect(cells['fx-001'].date).toBe('Sat 3 Apr 2027 · No result yet');
      expect(cells['fx-002'].date).toBe(`${DATE_TBC} · Postponed`);
      expect(clean(textOf(root))).toContain('1 fixture · 2 past dates with no linked result');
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

  // AFLDB-ISSUE-435: the pinned Home cell of these tables follows the marks on the <table>, no longer a `:has()` on the rows.
  for (const design of ['footy-record', 'stats-desk', 'club-archive'] as const) {
    it(`${design}: the fixtures page and the club panel carry the marks their rows call for`, async () => {
      mockState.rows = edgeCaseSeason();
      mockState.recordedOn = '2026-11-01';
      mockState.season = { year: 2027, league: 'AFL' };
      const rounds = await renderFixturesPage(design);
      expect(expectTableMarks(rounds), 'round tables').toBeGreaterThan(0);
      for (const table of findAll(rounds, (n) => n.tag === 'table')) expect(table.attrs['data-ds-date-home']).toBe('3');
      // The panel names the opponent, not a home side, so no date/home rule ever matched it.
      for (const panel of [await renderPanel(design), await renderPanel(design, () => d4115(), '2027-04-05')]) {
        expect(expectTableMarks(panel)).toBe(1);
        expect(findAll(panel, (n) => 'data-ds-date-home' in n.attrs)).toEqual([]);
      }
    });
  }

  // AFLDB-ISSUE-438: with a label the cell may break before it (never inside the date or the label), or the pinned column
  // covers most of a phone's table. Measured at 390 and 320 px on production builds of the three designs that pin it.
  for (const design of ['footy-record', 'stats-desk', 'club-archive'] as const) {
    it(`${design}: a labelled date in the panel keeps its label off its line on a phone`, async () => {
      const hook = findAll(await renderPanel(design, () => d4115(), '2027-04-05'), (n) => (n.attrs.class ?? '').split(/\s+/).includes('ds-fx-panel'));
      expect(hook, 'the rule needs its hook in the markup').toHaveLength(1);
      expect(findAll(hook[0], (n) => n.tag === 'td' && n.attrs['data-ds-col'] === 'date').length).toBe(3);
      const css = readFileSync(`src/styles/designs/${design}.css`, 'utf8').replace(/\r\n/g, '\n');
      if (design === 'footy-record') {
        // Its tables are as wide as their unbroken text, so a permitted break is never used: the label gets its own line.
        expect(css).toContain('  .site-design.ds-root.ds-footy-record[data-site-design="footy-record"] .ds-page[data-ds-page] .ds-fx-panel '
          + '[data-ds-scroll] .ds-table td[data-ds-col="date"] > [data-fx-schedule-tag] {\n    display: block;\n    white-space: nowrap;\n  }');
        expect(findAll(hook[0], (n) => n.attrs['data-fx-schedule-tag'] !== undefined).length, 'the mark is in the panel').toBeGreaterThan(0);
        return;
      }
      const labelled = `.site-design.ds-root.ds-${design}[data-site-design="${design}"] .ds-page[data-ds-page] .ds-fx-panel [data-ds-scroll] .ds-table tbody tr > `
        + 'td[data-ds-col="date"]:nth-child(1):has([data-fx-schedule-tag])';
      expect(css).toContain(`${labelled} {\n  white-space: normal;\n}`);
      expect(css).toContain(`${labelled} > * {\n  white-space: nowrap;\n}`);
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
