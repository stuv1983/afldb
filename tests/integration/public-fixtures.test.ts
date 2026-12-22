/**
 * AFLDB-ISSUE-411: the PUBLIC fixture reader (`src/db/queries/fixtures.ts`) against a real PostgreSQL.
 *
 * What only a database can prove: `void` rows are excluded; every other row comes back exactly once; the §18 played
 * resolution resolves a real `matches` row (exact and home/away swapped) and fails closed when two results make it
 * ambiguous; the round-results count a finals label needs; NULL date, time and venue stay NULL (never 0 or midnight);
 * a typed, unmapped venue keeps its text; the venue's stored state reaches the row; the "as recorded" date is the UTC
 * date of the latest stored change; the club reader returns that club's rows only; and reading writes nothing.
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
import { getClubFixtures, getSeasonFixtureCount, getSeasonFixtures, listFixtureSeasons } from '@/db/queries/fixtures';
import { groupFixtureRounds, toFixtureView } from '@/lib/fixtures/public';

const admin = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });

const SUITE_SEASON = 2067;
const MARKER = 'AFLDB-ISSUE-411-TEST';

let clubs: number[] = [];
let sourceId = 0;
let venueSa = 0;
let venueOverseas = 0;
const keys: Record<string, string> = {};
const matchIds: Record<string, number> = {};

async function clean(): Promise<void> {
  await admin`DELETE FROM fixtures WHERE fixture_key LIKE ${`${MARKER}%`}`;
  await admin`DELETE FROM matches WHERE match_key LIKE ${`${MARKER}%`}`;
  await admin`DELETE FROM venues WHERE slug LIKE ${'afldb-issue-411-test-%'}`;
  await admin`DELETE FROM seasons WHERE year = ${SUITE_SEASON} AND NOT EXISTS (SELECT 1 FROM matches WHERE season = ${SUITE_SEASON})`;
}

async function fixture(name: string, over: {
  roundCode?: string; roundNumber?: number | null; roundType?: string; date?: string | null; time?: string | null;
  venueId?: number | null; venueRaw?: string | null; home?: number | null; away?: number | null;
  homeLabel?: string | null; awayLabel?: string | null; status?: string; reason?: string | null; confirmation?: string;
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
            ${over.confirmation ?? 'confirmed'}, ${sourceId}, ${key})`;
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
  expect(maxYear.y ?? 0, 'the register already reaches the suite season').toBeLessThan(SUITE_SEASON);
  clubs = (await admin<{ id: number }[]>`SELECT id FROM clubs ORDER BY id LIMIT 6`).map((r) => r.id);
  expect(clubs.length, 'need six clubs').toBe(6);
  const [source] = await admin<{ id: number }[]>`SELECT id::int AS id FROM sources WHERE key = 'manual_admin_edit'`;
  expect(source, 'manual_admin_edit source').toBeDefined();
  sourceId = source.id;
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
  await fixture('swapped', { roundCode: '3', roundNumber: 3, home: a, away: d });
  await fixture('ambiguous', { roundCode: '4', roundNumber: 4, home: b, away: c });
  await fixture('label', {
    roundCode: 'GF', roundType: 'grand_final', home: null, away: null, homeLabel: 'Winner of PF1', awayLabel: 'Winner of PF2',
    confirmation: 'unconfirmed', date: null, time: null, venueId: null,
  });
  // The results arrive after the fixtures (the §13 chronology).
  await played('exact', a, b, '1');
  await played('swapped', d, a, '3');
  await played('ambiguous-1', b, c, '4');
  await played('ambiguous-2', c, b, '4');
  await played('gf', e, f, 'GF', 'grand_final');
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
    expect(groups.map((g) => [g.roundCode, g.fixtures.length])).toEqual([['1', 3], ['2', 2], ['3', 1], ['4', 1], ['GF', 1]]);
  });

  it('resolves played exactly, swapped, and fails closed on two results', async () => {
    const { rows } = await getSeasonFixtures(SUITE_SEASON);
    const by = (name: string) => toFixtureView(rows.find((r) => r.fixtureKey === keys[name])!);
    expect(by('scheduled')).toMatchObject({ state: 'played', resultHref: `/matches/${matchIds.exact}` });
    expect(by('swapped')).toMatchObject({ state: 'played', resultHref: `/matches/${matchIds.swapped}` });
    expect(by('ambiguous')).toMatchObject({ state: 'result-recorded', resultHref: `/seasons/${SUITE_SEASON}` });
    expect(by('label')).toMatchObject({ state: 'result-recorded', home: { kind: 'label', label: 'Winner of PF1' } });
    expect(by('cancelled')).toMatchObject({ state: 'cancelled', statusDetail: 'Venue unavailable', resultHref: null });
    expect(by('tbc').state).toBe('unconfirmed');
    expect(by('typed-venue').state).toBe('scheduled');
  });

  it('keeps NULL as NULL, a typed venue as text, and the stored venue state', async () => {
    const { rows } = await getSeasonFixtures(SUITE_SEASON);
    const raw = (name: string) => rows.find((r) => r.fixtureKey === keys[name])!;
    expect(raw('tbc')).toMatchObject({ matchDate: null, matchTime: null, venueName: null, venueSlug: null });
    expect(raw('typed-venue')).toMatchObject({ venueName: 'Unmapped Oval', venueSlug: null, matchTime: null });
    expect(raw('scheduled')).toMatchObject({ matchDate: `${SUITE_SEASON}-03-12`, matchTime: '19:40', venueState: 'SA' });
    expect(toFixtureView(raw('scheduled')).zoneText).toBe('ACDT');
    expect(toFixtureView(raw('overseas')).zoneText).toBe('local time');
    expect(raw('label')).toMatchObject({ homeClubId: null, homeClubName: null, roundResultCount: 1 });
  });

  it('reports the UTC date of the latest stored change as the recorded date', async () => {
    expect((await getSeasonFixtures(SUITE_SEASON)).recordedOn).toBe('2066-11-01');
    expect(await getSeasonFixtures(SUITE_SEASON + 1)).toEqual({ rows: [], recordedOn: null });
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
    expect(rowsE.map((r) => r.fixtureKey)).toEqual([keys['typed-venue']]);
    expect((await getClubFixtures(a, SUITE_SEASON + 1)).filter((r) => r.fixtureKey.startsWith(MARKER))).toEqual([]);
  });

  it('reading wrote nothing', async () => {
    expect(await writeDigest()).toBe(digestBefore);
  });
});
