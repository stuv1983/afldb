/**
 * AFLDB-ISSUE-411: the PUBLIC fixture reader (`src/db/queries/fixtures.ts`) against a real PostgreSQL.
 *
 * What only a database can prove: `void` rows are excluded; every other row comes back exactly once; the §18 played
 * resolution resolves a real `matches` row (exact and home/away swapped) and fails closed when two results make it
 * ambiguous, while results elsewhere in a round never resolve a finals label (review L-1); no cancellation reason text
 * leaves the database, only the writer's abandoned marker as a boolean (owner decision B, 23 Dec 2026 evening, replacing
 * review M-1's administrator exception); NULL date, time and venue stay NULL (never 0 or midnight);
 * a typed, unmapped venue keeps its text; the venue's stored state reaches the row; the "as recorded" date is the UTC
 * date of the latest stored change; the club reader returns that club's rows only, and the page's in-memory club filter
 * (owner decision A) selects exactly those rows; a fixture season with no `seasons` row is listed for `/seasons` (owner
 * decision D); and reading writes nothing.
 * The presentation of those rows (TBC wording, zones, order, the club panel) is unit-tested in
 * `tests/public-fixtures.test.ts`.
 *
 * Suite-owned data only: season SUITE_SEASON (a `seasons` row, needed because `matches.season` references it), two
 * marker venues, fixtures and matches carrying MARKER. Everything is removed in `afterAll`, and debris from a crashed
 * run is removed in `beforeAll`. Real clubs are read (never written) for the club ids.
 */
import './guard';

import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import {
  getClubFixtures, getSeasonFixtureCount, getSeasonFixtures, listFixtureSeasons, listFixtureSeasonsWithoutSummary,
} from '@/db/queries/fixtures';
import { transitionReason } from '@/lib/acquisition/afl-api-fixture-writer';
import { filterFixturesByClub } from '@/lib/fixtures/club-filter';
import { groupFixtureRounds, selectClubPastUndecided, selectClubUpcoming, toFixtureView } from '@/lib/fixtures/public';

const admin = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });

const SUITE_SEASON = 2067;
/** A fixture season with no `seasons` row (owner decision D): never given one by this suite. */
const NO_SUMMARY_SEASON = SUITE_SEASON + 2;
const MARKER = 'AFLDB-ISSUE-411-TEST';
/** AFLDB-ISSUE-429 rows live in their own season, so they never join the rows the ISSUE-411 cases count. */
const IDENTITY_SEASON = SUITE_SEASON - 1;

let clubs: number[] = [];
let sourceId = 0;
let aflApiSourceId = 0;
const PROVIDER_REASON = transitionReason({
  kind: 'cancelled', providerId: 'CD_M20670140201', providerStatus: 'CANCELLED', season: SUITE_SEASON,
  homeClubHist: 'x', awayClubHist: 'y',
})!;
const PROVIDER_ABANDONED = transitionReason({
  kind: 'abandoned', providerId: 'CD_M20670140202', providerStatus: 'ABANDONED', season: SUITE_SEASON,
  homeClubHist: 'x', awayClubHist: 'y',
})!;
const PROVIDER_POSTPONED = transitionReason({
  kind: 'postponed', providerId: 'CD_M20670140601', providerStatus: 'POSTPONED', season: SUITE_SEASON,
  homeClubHist: 'x', awayClubHist: 'y',
});
const PROVIDER_RESCHEDULED = 'rescheduled: AFL API start changed (provider match CD_M20670140602)';
let venueSa = 0;
let venueOverseas = 0;
const keys: Record<string, string> = {};
const matchIds: Record<string, number> = {};

async function clean(): Promise<void> {
  await admin`DELETE FROM fixtures WHERE fixture_key LIKE ${`${MARKER}%`}`;
  await admin`DELETE FROM matches WHERE match_key LIKE ${`${MARKER}%`}`;
  await admin`DELETE FROM venues WHERE slug LIKE ${'afldb-issue-411-test-%'}`;
  await admin`DELETE FROM seasons WHERE year = ${SUITE_SEASON} AND NOT EXISTS (SELECT 1 FROM matches WHERE season = ${SUITE_SEASON})`;
  await admin`DELETE FROM seasons WHERE year = ${IDENTITY_SEASON} AND NOT EXISTS (SELECT 1 FROM matches WHERE season = ${IDENTITY_SEASON})`;
}

async function fixture(name: string, over: {
  roundCode?: string; roundNumber?: number | null; roundType?: string; date?: string | null; time?: string | null;
  venueId?: number | null; venueRaw?: string | null; home?: number | null; away?: number | null;
  homeLabel?: string | null; awayLabel?: string | null; status?: string; reason?: string | null; confirmation?: string;
  source?: number;
} = {}): Promise<void> {
  const key = `${MARKER}-${name}`;
  keys[name] = key;
  const roundType = over.roundType ?? 'home_and_away';
  const roundNumber = roundType === 'home_and_away' ? (over.roundNumber ?? 1) : null;
  const date = over.date === undefined ? `${SUITE_SEASON}-03-12` : over.date;
  const time = over.time === undefined ? (date ? '19:40' : null) : over.time;
  const venueId = over.venueId === undefined ? venueSa : over.venueId;
  const venueRaw = over.venueRaw !== undefined ? over.venueRaw : venueId === null ? null : 'Marker venue';
  await admin`
    INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time,
                          venue_id, venue_raw, home_club_id, away_club_id, home_placeholder, away_placeholder,
                          status, status_reason, confirmation, source_id, source_record_id)
    VALUES (${key}, ${SUITE_SEASON}::smallint, ${over.roundCode ?? String(roundNumber ?? 'QF')}, ${roundNumber}::smallint,
            ${roundType}::round_type, ${date}::date, ${time}, ${venueId}, ${venueRaw},
            ${over.home === undefined ? clubs[0] : over.home}, ${over.away === undefined ? clubs[1] : over.away},
            ${over.homeLabel ?? null}, ${over.awayLabel ?? null}, ${over.status ?? 'scheduled'}, ${over.reason ?? null},
            ${over.confirmation ?? 'confirmed'}, ${over.source ?? sourceId}, ${key})`;
}

async function played(name: string, home: number, away: number, roundCode = '1', roundType = 'home_and_away'): Promise<void> {
  const [row] = await admin<{ id: number }[]>`
    INSERT INTO matches (match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw,
                         home_club_id, away_club_id, home_score, away_score, result, winner_club_id, margin,
                         attendance, attendance_status)
    VALUES (${`${MARKER}|${name}`}, ${SUITE_SEASON}::smallint, ${roundCode},
            ${roundType === 'home_and_away' ? Number(roundCode) : null}::smallint, ${roundType}::round_type,
            ${roundType !== 'home_and_away'}, ${`${SUITE_SEASON}-03-12`}::date, ${`${MARKER} Venue`},
            ${home}, ${away}, 100, 50, 'home_win'::match_result, ${home}, 50, NULL, 'not_collected'::coverage_status)
    RETURNING id`;
  matchIds[name] = row.id;
}

let digestBefore = '';
async function writeDigest(): Promise<string> {
  const [row] = await admin<{ h: string }[]>`
    SELECT md5(concat_ws('|',
      (SELECT string_agg(x::text, ',' ORDER BY x.id) FROM fixtures x),
      (SELECT string_agg(x::text, ',' ORDER BY x.id) FROM matches x WHERE x.season = ${SUITE_SEASON}),
      (SELECT count(*) FROM data_edits), (SELECT count(*) FROM data_overrides))) AS h`;
  return row.h;
}

beforeAll(async () => {
  await clean();
  const [maxYear] = await admin<{ y: number }[]>`SELECT max(year)::int AS y FROM seasons`;
  expect(maxYear.y ?? 0, 'the register already reaches the suite season').toBeLessThan(IDENTITY_SEASON);
  clubs = (await admin<{ id: number }[]>`SELECT id FROM clubs ORDER BY id LIMIT 6`).map((r) => r.id);
  expect(clubs.length, 'need six clubs').toBe(6);
  const [source] = await admin<{ id: number }[]>`SELECT id::int AS id FROM sources WHERE key = 'manual_admin_edit'`;
  expect(source, 'manual_admin_edit source').toBeDefined();
  sourceId = source.id;
  const [aflApi] = await admin<{ id: number }[]>`SELECT id::int AS id FROM sources WHERE key = 'afl_api'`;
  expect(aflApi, 'afl_api source (migration 077)').toBeDefined();
  aflApiSourceId = aflApi.id;
  await admin`INSERT INTO seasons (year, league, status) VALUES (${SUITE_SEASON}::smallint, 'AFL', 'in_progress'::season_status)`;
  [{ id: venueSa }] = await admin<{ id: number }[]>`
    INSERT INTO venues (slug, canonical_name, state, country)
    VALUES ('afldb-issue-411-test-sa', 'AFLDB-ISSUE-411 Test Oval', 'SA', 'Australia') RETURNING id`;
  [{ id: venueOverseas }] = await admin<{ id: number }[]>`
    INSERT INTO venues (slug, canonical_name, state, country)
    VALUES ('afldb-issue-411-test-nz', 'AFLDB-ISSUE-411 Test Park', NULL, 'New Zealand') RETURNING id`;

  const [a, b, c, d, e, f] = clubs;
  await fixture('scheduled');
  await fixture('tbc', { home: c, away: d, date: null, time: null, venueId: null, confirmation: 'unconfirmed' });
  await fixture('typed-venue', { home: e, away: f, venueId: null, venueRaw: 'Unmapped Oval', time: null });
  await fixture('overseas', { roundCode: '2', roundNumber: 2, home: a, away: c, venueId: venueOverseas });
  await fixture('cancelled', { roundCode: '2', roundNumber: 2, home: b, away: d, status: 'cancelled', reason: 'Venue unavailable' });
  await fixture('void', { roundCode: '2', roundNumber: 2, home: e, away: f, status: 'void', reason: 'Entered in error' });
  // Provider cancellations, carrying the AFL API writer's own reason strings (review M-1).
  await fixture('provider-cancelled', {
    roundCode: '3', roundNumber: 3, home: b, away: e, status: 'cancelled', reason: PROVIDER_REASON, source: aflApiSourceId,
  });
  await fixture('provider-abandoned', {
    roundCode: '3', roundNumber: 3, home: c, away: f, status: 'cancelled', reason: PROVIDER_ABANDONED, source: aflApiSourceId,
  });
  // A cancelled fixture in a round that has results of its own pair (review L-1: cancelled outranks result-recorded).
  await fixture('cancelled-ambiguous', {
    roundCode: '5', roundNumber: 5, home: d, away: e, status: 'cancelled', reason: 'Venue unavailable',
  });
  await fixture('swapped', { roundCode: '3', roundNumber: 3, home: a, away: d });
  await fixture('ambiguous', { roundCode: '4', roundNumber: 4, home: b, away: c });
  await fixture('label', {
    roundCode: 'GF', roundType: 'grand_final', home: null, away: null, homeLabel: 'Winner of PF1', awayLabel: 'Winner of PF2',
    confirmation: 'unconfirmed', date: null, time: null, venueId: null,
  });
  // AFLDB-ISSUE-411 D-411-5 (owner, 24 Dec 2026): the AFL API writer's explicit markers on scheduled rows.
  await fixture('postponed', {
    roundCode: '6', roundNumber: 6, home: b, away: c, date: null, time: null, reason: PROVIDER_POSTPONED, source: aflApiSourceId,
  });
  await fixture('rescheduled', {
    roundCode: '7', roundNumber: 7, home: c, away: f, date: `${SUITE_SEASON}-04-18`, time: '16:35', reason: PROVIDER_RESCHEDULED,
    source: aflApiSourceId,
  });
  // A marker without a date is never "rescheduled"; a marker word on a cancelled row is never "postponed".
  await fixture('rescheduled-undated', {
    roundCode: '8', roundNumber: 8, home: b, away: f, date: null, time: null, reason: PROVIDER_RESCHEDULED, source: aflApiSourceId,
  });
  await fixture('cancelled-postponed-text', {
    roundCode: '9', roundNumber: 9, home: c, away: b, status: 'cancelled', reason: 'postponed: then called off',
  });
  // The results arrive after the fixtures (the §13 chronology).
  await played('exact', a, b, '1');
  await played('swapped', d, a, '3');
  await played('ambiguous-1', b, c, '4');
  await played('ambiguous-2', c, b, '4');
  await played('gf', e, f, 'GF', 'grand_final');
  await played('round5-1', d, e, '5');
  await played('round5-2', e, d, '5');
  // A fixture for a season the register has not reached (no `seasons` row), plus a void one there that must not count.
  for (const [suffix, status] of [['no-summary', 'scheduled'], ['no-summary-void', 'void']] as const) {
    await admin`
      INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, match_time,
                            home_club_id, away_club_id, status, status_reason, confirmation, source_id, source_record_id)
      VALUES (${`${MARKER}-${suffix}`}, ${NO_SUMMARY_SEASON}::smallint, '1', 1::smallint, 'home_and_away'::round_type,
              NULL, NULL, ${b}, ${c}, ${status}, ${status === 'void' ? 'Entered in error' : null}, 'unconfirmed',
              ${sourceId}, ${`${MARKER}-${suffix}`})`;
  }
  await admin`UPDATE fixtures SET updated_at = '2066-11-01 23:30:00+00' WHERE fixture_key LIKE ${`${MARKER}%`}`;
  digestBefore = await writeDigest();
});

afterAll(async () => {
  await clean();
  await admin.end({ timeout: 5 });
  await sql.end({ timeout: 5 });
});

describe('getSeasonFixtures (AFLDB-ISSUE-411)', () => {
  it('returns every non-void fixture exactly once, and never the void one', async () => {
    const { rows } = await getSeasonFixtures(SUITE_SEASON);
    const got = rows.map((r) => r.fixtureKey).sort();
    const expected = Object.entries(keys).filter(([name]) => name !== 'void').map(([, key]) => key).sort();
    expect(got).toEqual(expected);
    expect(await getSeasonFixtureCount(SUITE_SEASON)).toBe(expected.length);
    expect(await listFixtureSeasons()).toContain(SUITE_SEASON);
    const groups = groupFixtureRounds(rows);
    expect(groups.map((g) => [g.roundCode, g.fixtures.length]))
      .toEqual([['1', 3], ['2', 2], ['3', 3], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['GF', 1]]);
  });

  it('resolves played exactly, swapped, and fails closed on two results', async () => {
    const { rows } = await getSeasonFixtures(SUITE_SEASON);
    const by = (name: string) => toFixtureView(rows.find((r) => r.fixtureKey === keys[name])!);
    expect(by('scheduled')).toMatchObject({ state: 'played', resultHref: `/matches/${matchIds.exact}` });
    expect(by('swapped')).toMatchObject({ state: 'played', resultHref: `/matches/${matchIds.swapped}` });
    expect(by('ambiguous')).toMatchObject({ state: 'result-recorded', resultHref: `/seasons/${SUITE_SEASON}` });
    // The GF has a result, but not this label fixture's: it stays unconfirmed (review L-1).
    expect(by('label')).toMatchObject({ state: 'unconfirmed', resultHref: null, home: { kind: 'label', label: 'Winner of PF1' } });
    expect(by('cancelled')).toMatchObject({ state: 'cancelled', statusText: 'Cancelled', resultHref: null });
    expect(by('cancelled')).not.toHaveProperty('statusDetail');
    expect(by('cancelled-ambiguous')).toMatchObject({ state: 'cancelled', statusText: 'Cancelled', resultHref: null });
    expect(by('tbc').state).toBe('unconfirmed');
    expect(by('typed-venue').state).toBe('scheduled');
  });

  it('no cancellation reason leaves the database, whoever wrote it; only the abandoned marker, as a boolean (owner decision B)', async () => {
    const { rows } = await getSeasonFixtures(SUITE_SEASON);
    const raw = (name: string) => rows.find((r) => r.fixtureKey === keys[name])!;
    for (const row of rows) {
      expect(Object.keys(row), row.fixtureKey).not.toEqual(expect.arrayContaining(['statusReason']));
      expect(Object.keys(row), row.fixtureKey).not.toEqual(expect.arrayContaining(['sourceKey']));
      const text = JSON.stringify(row);
      for (const reason of ['Venue unavailable', PROVIDER_REASON, PROVIDER_ABANDONED, PROVIDER_POSTPONED, PROVIDER_RESCHEDULED,
        'CD_M', 'Entered in error', 'postponed:', 'rescheduled:', 'called off']) {
        expect(text.includes(reason), `${row.fixtureKey}: ${reason}`).toBe(false);
      }
    }
    expect([raw('cancelled'), raw('provider-cancelled'), raw('provider-abandoned'), raw('scheduled')].map((r) => r.abandoned))
      .toEqual([false, false, true, false]);
    expect(toFixtureView(raw('cancelled')).statusText).toBe('Cancelled');
    expect(toFixtureView(raw('provider-cancelled')).statusText).toBe('Cancelled');
    expect(toFixtureView(raw('provider-abandoned')).statusText).toBe('Abandoned');
    // The same holds for the club reader, which shares the column list.
    const [, b] = clubs;
    for (const row of await getClubFixtures(b, SUITE_SEASON)) expect(JSON.stringify(row)).not.toMatch(/Venue unavailable|AFL API status/);
  });

  it('postponed and rescheduled come only from the writer\'s markers on scheduled rows, as booleans (D-411-5)', async () => {
    const { rows } = await getSeasonFixtures(SUITE_SEASON);
    const raw = (name: string) => rows.find((r) => r.fixtureKey === keys[name])!;
    expect(rows.filter((r) => r.postponed).map((r) => r.fixtureKey)).toEqual([keys.postponed]);
    expect(rows.filter((r) => r.rescheduled).map((r) => r.fixtureKey)).toEqual([keys.rescheduled]);
    expect(toFixtureView(raw('postponed'))).toMatchObject({ state: 'postponed', statusText: 'Postponed', dateText: 'Date TBC' });
    expect(toFixtureView(raw('rescheduled'))).toMatchObject({
      state: 'rescheduled', statusText: 'Rescheduled', date: `${SUITE_SEASON}-04-18`, timeText: '4:35 pm', zoneText: 'ACST',
    });
    // An undated row with no marker (tbc, label) is never postponed; a marker with no date is never rescheduled.
    expect(toFixtureView(raw('tbc')).state).toBe('unconfirmed');
    expect(toFixtureView(raw('rescheduled-undated'))).toMatchObject({ state: 'scheduled', statusText: 'Scheduled' });
    expect(toFixtureView(raw('cancelled-postponed-text'))).toMatchObject({ state: 'cancelled', statusText: 'Cancelled' });
    // The club reader shares the column list.
    const [, b] = clubs;
    const club = await getClubFixtures(b, SUITE_SEASON);
    expect(club.find((r) => r.fixtureKey === keys.postponed)).toMatchObject({ postponed: true, rescheduled: false });
  });

  it('keeps NULL as NULL, a typed venue as text, and the stored venue state', async () => {
    const { rows } = await getSeasonFixtures(SUITE_SEASON);
    const raw = (name: string) => rows.find((r) => r.fixtureKey === keys[name])!;
    expect(raw('tbc')).toMatchObject({ matchDate: null, matchTime: null, venueName: null, venueSlug: null });
    expect(raw('typed-venue')).toMatchObject({ venueName: 'Unmapped Oval', venueSlug: null, matchTime: null });
    expect(raw('scheduled')).toMatchObject({ matchDate: `${SUITE_SEASON}-03-12`, matchTime: '19:40', venueState: 'SA' });
    expect(toFixtureView(raw('scheduled')).zoneText).toBe('ACDT');
    expect(toFixtureView(raw('overseas')).zoneText).toBe('local time');
    expect(raw('label')).toMatchObject({ homeClubId: null, homeClubName: null, exactCount: 0, swappedCount: 0 });
  });

  it('reports the UTC date of the latest stored change as the recorded date', async () => {
    expect((await getSeasonFixtures(SUITE_SEASON)).recordedOn).toBe('2066-11-01');
    expect(await getSeasonFixtures(SUITE_SEASON + 1)).toEqual({ rows: [], recordedOn: null });
  });

  it('lists a fixture season with no seasons row, with its non-void count, and never a season that has one (owner decision D)', async () => {
    const listed = await listFixtureSeasonsWithoutSummary();
    expect(listed.find((s) => s.season === NO_SUMMARY_SEASON)).toEqual({ season: NO_SUMMARY_SEASON, count: 1 });
    expect(listed.map((s) => s.season)).not.toContain(SUITE_SEASON);
    const [{ n }] = await admin<{ n: number }[]>`
      SELECT count(*)::int AS n FROM seasons WHERE year = ANY(${listed.map((s) => s.season)}::smallint[])`;
    expect(n, 'every listed season lacks a seasons row').toBe(0);
  });
});

describe('provider match id binding on real rows (AFLDB-ISSUE-429)', () => {
  const ids: Record<string, number> = {};
  const providerId = (n: number) => `CD_M${IDENTITY_SEASON}0149${String(n).padStart(2, '0')}`;

  async function identityFixture(name: string, over: {
    round: number; home: number; away: number; provider: number | null; date?: string | null; reason?: string | null; status?: string;
  }): Promise<void> {
    const date = over.date === undefined ? `${IDENTITY_SEASON}-04-10` : over.date;
    await admin`
      INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, match_date, home_club_id, away_club_id,
                            status, status_reason, source_id, source_record_id)
      VALUES (${`${MARKER}-id-${name}`}, ${IDENTITY_SEASON}::smallint, ${String(over.round)}, ${over.round}::smallint,
              'home_and_away'::round_type, ${date}::date, ${over.home}, ${over.away}, ${over.status ?? 'scheduled'}, ${over.reason ?? null},
              ${over.provider === null ? sourceId : aflApiSourceId}, ${over.provider === null ? `${MARKER}-id-${name}` : providerId(over.provider)})`;
  }
  async function identityResult(name: string, over: {
    round: number; home: number; away: number; provider: number | null; date?: string;
  }): Promise<void> {
    const [row] = await admin<{ id: number }[]>`
      INSERT INTO matches (match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw,
                           home_club_id, away_club_id, home_score, away_score, result, winner_club_id, margin,
                           attendance, attendance_status, source_id, source_record_id)
      VALUES (${`${MARKER}|id|${name}`}, ${IDENTITY_SEASON}::smallint, ${String(over.round)}, ${over.round}::smallint,
              'home_and_away'::round_type, false, ${over.date ?? `${IDENTITY_SEASON}-04-10`}::date, ${`${MARKER} Venue`},
              ${over.home}, ${over.away}, 100, 50, 'home_win'::match_result, ${over.home}, 50, NULL, 'not_collected'::coverage_status,
              ${over.provider === null ? sourceId : aflApiSourceId}, ${over.provider === null ? `match:${MARKER}-${name}` : providerId(over.provider)})
      RETURNING id`;
    ids[name] = row.id;
  }

  beforeAll(async () => {
    const [a, b, c, d, e, f] = clubs;
    await admin`INSERT INTO seasons (year, league, status) VALUES (${IDENTITY_SEASON}::smallint, 'AFL', 'in_progress'::season_status)`;
    // Moved: provider round 4, result recorded in round 1 under the same id.
    await identityFixture('moved', { round: 4, home: a, away: b, provider: 1, reason: 'rescheduled: AFL API label "Rescheduled Match" (provider match x)' });
    await identityResult('moved', { round: 1, home: a, away: b, provider: 1 });
    // The same shape with no id on the result: reported, never guessed.
    await identityFixture('no-id', { round: 5, home: c, away: d, provider: 2 });
    await identityResult('no-id', { round: 1, home: c, away: d, provider: null });
    // Two entries with one date, one played under its own id: probably re-identified, never proven by stored rows.
    await identityFixture('superseded', { round: 1, home: e, away: f, provider: 3 });
    // Postponed while the same clubs, same home side, have played in another round: it may be a separate game.
    await identityFixture('postponed-twin', { round: 12, home: e, away: f, provider: 9, date: null, reason: 'postponed: AFL API status POSTPONED (provider match x)' });
    // L-2: a provider fixture whose result, in its own round, another source owns under its own record id.
    await identityFixture('foreign-id', { round: 10, home: c, away: e, provider: 10 });
    await identityResult('foreign-id', { round: 10, home: c, away: e, provider: null });
    await identityFixture('replacement', { round: 7, home: e, away: f, provider: 4 });
    await identityResult('replacement', { round: 7, home: e, away: f, provider: 4 });
    // Conflicting ids in one round, and an id held by a result between other clubs.
    await identityFixture('contradicted', { round: 8, home: a, away: c, provider: 5 });
    await identityResult('contradicted', { round: 8, home: a, away: c, provider: 6 });
    await identityFixture('other-clubs', { round: 9, home: a, away: d, provider: 7 });
    await identityResult('other-clubs', { round: 9, home: b, away: f, provider: 7 });
    // The return meeting of 'moved', still to come.
    await identityFixture('return', { round: 20, home: b, away: a, provider: 8, date: `${IDENTITY_SEASON}-08-01` });
    // Two meetings with one home side, one result without an id on the first one's round and date: they may have been exchanged.
    await identityFixture('twin-first', { round: 13, home: b, away: d, provider: 11 });
    await identityFixture('twin-second', { round: 21, home: b, away: d, provider: 12, date: `${IDENTITY_SEASON}-08-02` });
    await identityResult('twin', { round: 13, home: b, away: d, provider: null });
    // The ordinary return meeting has the other home side, which tells the two apart.
    await identityFixture('home-leg', { round: 14, home: d, away: f, provider: 13 });
    await identityFixture('away-leg', { round: 22, home: f, away: d, provider: 14, date: `${IDENTITY_SEASON}-08-03` });
    await identityResult('home-leg', { round: 14, home: d, away: f, provider: null });
    digestBefore = await writeDigest();
  });

  const expected = (): Record<string, object> => ({
    moved: { state: 'played', resultHref: `/matches/${ids.moved}`, roundCode: '4' },
    // Nothing stored proves whose result it is, so each keeps its own status (owner, 24 Dec 2026).
    'no-id': { state: 'scheduled', statusText: 'Scheduled', resultHref: null },
    superseded: { state: 'scheduled', statusText: 'Scheduled', resultHref: null },
    'postponed-twin': { state: 'postponed', statusText: 'Postponed' },
    'foreign-id': { state: 'played', resultHref: `/matches/${ids['foreign-id']}` },
    replacement: { state: 'played', resultHref: `/matches/${ids.replacement}` },
    contradicted: { state: 'scheduled', resultHref: null },
    'other-clubs': { state: 'result-recorded' },
    return: { state: 'scheduled', resultHref: null },
    'twin-first': { state: 'scheduled', statusText: 'Scheduled', resultHref: null },
    'twin-second': { state: 'scheduled', resultHref: null },
    'home-leg': { state: 'played', resultHref: `/matches/${ids['home-leg']}` },
    'away-leg': { state: 'scheduled', resultHref: null },
  });

  it('the season reader binds by id across rounds and leaves conflicts and re-identified rows unlinked', async () => {
    const { rows } = await getSeasonFixtures(IDENTITY_SEASON);
    expect(rows).toHaveLength(Object.keys(expected()).length);
    for (const [name, want] of Object.entries(expected())) {
      expect(toFixtureView(rows.find((r) => r.fixtureKey === `${MARKER}-id-${name}`)!), name).toMatchObject(want);
    }
    const linked = rows.map((r) => toFixtureView(r)).filter((v) => v.state === 'played').map((v) => v.resultHref);
    expect(new Set(linked).size, 'no result is linked twice').toBe(linked.length);
    expect(JSON.stringify(rows), 'no provider id leaves the reader').not.toMatch(/CD_M|providerMatchId/);
  });

  it('the club reader agrees with the season reader, and its panel lists every game not shown to be played', async () => {
    for (const club of clubs) {
      const rows = (await getClubFixtures(club, IDENTITY_SEASON)).filter((r) => r.season === IDENTITY_SEASON);
      for (const row of rows) {
        expect(toFixtureView(row), row.fixtureKey).toMatchObject(expected()[row.fixtureKey.slice(`${MARKER}-id-`.length)]);
      }
      const upcoming = selectClubUpcoming(rows, club, `${IDENTITY_SEASON}-04-01`).map((f) => f.key);
      const [a, b, c, d, e, f] = clubs;
      const still: Record<number, string[]> = {
        [a]: ['contradicted', 'return'], [b]: ['return', 'twin-first', 'twin-second'], [c]: ['no-id', 'contradicted'],
        [d]: ['no-id', 'twin-first', 'twin-second', 'away-leg'],
        [e]: ['superseded', 'postponed-twin'], [f]: ['superseded', 'postponed-twin', 'away-leg'] };
      expect([...upcoming].sort()).toEqual(still[club].map((name) => `${MARKER}-id-${name}`).sort());
      // AFLDB-ISSUE-438: once the April date has passed, the same games are all still in the panel, split by date.
      const after = `${IDENTITY_SEASON}-04-20`;
      const later = [...selectClubUpcoming(rows, club, after), ...selectClubPastUndecided(rows, club, after)].map((f) => f.key);
      expect(later.sort()).toEqual([...upcoming].sort());
    }
  });
});

describe('club filter on real rows (AFLDB-ISSUE-411 owner decision A)', () => {
  it('selects exactly the rows the club reader returns for that season, once each, home and away, in page order', async () => {
    // Club d: away in 'tbc', 'cancelled' and 'swapped', at home in 'cancelled-ambiguous'.
    const [, , , d] = clubs;
    const { rows } = await getSeasonFixtures(SUITE_SEASON);
    const own = rows.find((r) => r.homeClubId === d)!;
    const filter = filterFixturesByClub(rows, { kind: 'slug', slug: own.homeClubSlug! });
    const viaReader = (await getClubFixtures(d, SUITE_SEASON)).filter((r) => r.season === SUITE_SEASON).map((r) => r.fixtureKey);
    expect(filter.rows.map((r) => r.fixtureKey).sort()).toEqual([...viaReader].sort());
    expect(new Set(filter.rows.map((r) => r.fixtureKey)).size).toBe(filter.rows.length);
    expect(filter.rows.map((r) => r.fixtureKey)).toEqual(rows.filter((r) => filter.rows.includes(r)).map((r) => r.fixtureKey));
    expect(filter.selection).toMatchObject({ kind: 'club', home: 1, away: 3 });
    expect(filter.rows.map((r) => r.fixtureKey).sort()).toEqual([keys.tbc, keys.cancelled, keys.swapped, keys['cancelled-ambiguous']].sort());
    // A label fixture names no club and is offered as none.
    expect(filter.options.every((o) => o.slug !== null && o.name !== null)).toBe(true);
    expect(filterFixturesByClub(rows, { kind: 'slug', slug: 'no-such-club-afldb-411' }).rows).toEqual([]);
  });
});

describe('getClubFixtures (AFLDB-ISSUE-411)', () => {
  it('returns only that club\'s non-void fixtures from the season given', async () => {
    const [a, , , , e] = clubs;
    const rowsA = await getClubFixtures(a, SUITE_SEASON);
    const mine = rowsA.filter((r) => r.fixtureKey.startsWith(MARKER)).map((r) => r.fixtureKey).sort();
    expect(mine).toEqual([keys.scheduled, keys.overseas, keys.swapped].sort());
    for (const row of rowsA) expect([row.homeClubId, row.awayClubId]).toContain(a);
    const rowsE = (await getClubFixtures(e, SUITE_SEASON)).filter((r) => r.fixtureKey.startsWith(MARKER));
    expect(rowsE.map((r) => r.fixtureKey).sort())
      .toEqual([keys['typed-venue'], keys['provider-cancelled'], keys['cancelled-ambiguous']].sort());
    expect((await getClubFixtures(a, SUITE_SEASON + 1)).filter((r) => r.fixtureKey.startsWith(MARKER))).toEqual([]);
  });

  it('reading wrote nothing', async () => {
    expect(await writeDigest()).toBe(digestBefore);
  });
});
