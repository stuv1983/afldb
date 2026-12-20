import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  coachPerspectiveMargin,
  selectCareerRecordMatch,
  type CoachCareerMatch,
} from '@/db/queries/coaches';
import { coachIndexSummary } from '@/lib/coach-index';
import { compareValues } from '@/lib/sorting';

/**
 * Pure-function coverage for the AFLDB-ISSUE-170 Stage 1A biggest-win/loss
 * read-model additions. These are unit-tested with plain fixtures rather
 * than a database (tests/integration/player-family-and-coaching.test.ts
 * covers getCoachCareer's end-to-end wiring against real canonical data)
 * because a real tied margin cannot be relied on to exist in historical
 * data, and the home/away formula is exact business logic worth pinning
 * directly.
 */
describe('coachPerspectiveMargin', () => {
  it('is home_score - away_score when the coached club is home', () => {
    expect(coachPerspectiveMargin({ coachedClubId: 1, homeClubId: 1, homeScore: 100, awayScore: 80 })).toBe(20);
  });

  it('is away_score - home_score when the coached club is away', () => {
    expect(coachPerspectiveMargin({ coachedClubId: 2, homeClubId: 1, homeScore: 80, awayScore: 100 })).toBe(20);
  });

  it('is negative for a loss, whether the coached club is home or away', () => {
    expect(coachPerspectiveMargin({ coachedClubId: 1, homeClubId: 1, homeScore: 60, awayScore: 90 })).toBe(-30);
    expect(coachPerspectiveMargin({ coachedClubId: 2, homeClubId: 1, homeScore: 90, awayScore: 60 })).toBe(-30);
  });
});

function careerMatch(overrides: Partial<CoachCareerMatch> = {}): CoachCareerMatch {
  return {
    matchId: 1,
    season: 2000,
    matchDate: new Date('2000-05-01'),
    roundType: 'home_and_away',
    isFinalsSeries: false,
    coachedClubId: 1,
    coachedClubName: 'Collingwood',
    coachedClubSlug: 'collingwood',
    opponentClubId: 2,
    opponentClubName: 'Carlton',
    opponentClubSlug: 'carlton',
    margin: 20,
    venueId: 1,
    venueName: 'M.C.G.',
    venueSlug: 'mcg',
    ...overrides,
  };
}

describe('selectCareerRecordMatch', () => {
  it('picks the win with the largest margin', () => {
    const matches = [
      careerMatch({ matchId: 1, margin: 20 }),
      careerMatch({ matchId: 2, margin: 50 }),
      careerMatch({ matchId: 3, margin: -90 }),
    ];
    expect(selectCareerRecordMatch(matches, 'win')?.matchId).toBe(2);
  });

  it('picks the loss with the largest margin of defeat', () => {
    const matches = [
      careerMatch({ matchId: 1, margin: -20 }),
      careerMatch({ matchId: 2, margin: -50 }),
      careerMatch({ matchId: 3, margin: 90 }),
    ];
    expect(selectCareerRecordMatch(matches, 'loss')?.matchId).toBe(2);
  });

  it('breaks a tied margin by the earliest match date', () => {
    const matches = [
      careerMatch({ matchId: 1, margin: 50, matchDate: new Date('2005-06-01') }),
      careerMatch({ matchId: 2, margin: 50, matchDate: new Date('2001-04-01') }),
    ];
    expect(selectCareerRecordMatch(matches, 'win')?.matchId).toBe(2);
  });

  it('breaks a tied margin and date by the lowest match id', () => {
    const sameDate = new Date('2001-04-01');
    const matches = [
      careerMatch({ matchId: 42, margin: 50, matchDate: sameDate }),
      careerMatch({ matchId: 7, margin: 50, matchDate: sameDate }),
    ];
    expect(selectCareerRecordMatch(matches, 'win')?.matchId).toBe(7);
  });

  it('never treats a zero-margin (drawn) match as a win or a loss', () => {
    const matches = [careerMatch({ matchId: 1, margin: 0 })];
    expect(selectCareerRecordMatch(matches, 'win')).toBeNull();
    expect(selectCareerRecordMatch(matches, 'loss')).toBeNull();
  });

  it('returns null for either direction when there are no qualifying matches (zero-game coach)', () => {
    expect(selectCareerRecordMatch([], 'win')).toBeNull();
    expect(selectCareerRecordMatch([], 'loss')).toBeNull();
  });
});

/**
 * AFLDB-ISSUE-174 §18 Phase 2 — the index's job is find/browse by name, not
 * rank by games (that is `/records/coaches`' job), so the default sort
 * changed from games-desc to name-asc. Fixture games are chosen so the two
 * orders disagree (name-asc: Adams, Zamboni; games-desc: Zamboni, Adams),
 * which is what actually pins the change rather than the label on the prop.
 */
const listCoachesMock = vi.hoisted(() => ({
  coaches: [] as { id: number; displayName: string; firstSeason: number | null; lastSeason: number | null; games: number | null }[],
}));

// src/db/queries/coaches.ts imports `sql` from here at module load, and the
// real client throws immediately if DATABASE_URL is not set (it is not, in
// a unit-test run) -- so the DB-facing dependency is stubbed here, never
// the queries module itself. This lets `importOriginal` below evaluate the
// REAL coaches.ts (keeping coachPerspectiveMargin/selectCareerRecordMatch
// genuine) without ever touching a database.
vi.mock('@/db/client', () => ({
  sql: () => { throw new Error('tests/coaches.test.ts must not execute real SQL'); },
}));

// The page resolves the site design before its Classic return (AFLDB-ISSUE-388 P3, R7-388-01); the real
// resolver reads request-scoped Draft Mode, which does not exist outside a request.
vi.mock('@/lib/site-design', () => ({ getEffectiveSiteDesign: async () => 'classic' as const }));

vi.mock('@/db/queries/coaches', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db/queries/coaches')>();
  return { ...actual, listCoaches: async () => listCoachesMock.coaches };
});

describe('/coaches index defaults to name-ascending, not games-descending', () => {
  beforeEach(() => {
    listCoachesMock.coaches = [
      { id: 1, displayName: 'Zed Zamboni', firstSeason: 2000, lastSeason: 2010, games: 50 },
      { id: 2, displayName: 'Amy Adams', firstSeason: 1990, lastSeason: 1995, games: 10 },
    ];
  });

  it('renders rows in name order (Amy Adams before Zed Zamboni), not games order', async () => {
    const CoachesPage = (await import('@/app/coaches/page')).default;
    const html = renderToStaticMarkup(await CoachesPage());

    expect(html.indexOf('Amy Adams')).toBeLessThan(html.indexOf('Zed Zamboni'));
  });

  it('marks the Name column, not Games, as the active ascending sort', async () => {
    const CoachesPage = (await import('@/app/coaches/page')).default;
    const html = renderToStaticMarkup(await CoachesPage());
    const headers = [...html.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)]
      .map((m) => ({ raw: m[0], text: m[1].replace(/<[^>]*>/g, '') }));

    const nameHeader = headers.find((h) => h.text.includes('Name'));
    const gamesHeader = headers.find((h) => h.text.includes('Games'));

    expect(nameHeader?.raw).toContain('aria-sort="ascending"');
    expect(gamesHeader?.raw).toContain('aria-sort="none"');
  });

  it('adds a cross-link to the records leaderboard', async () => {
    const CoachesPage = (await import('@/app/coaches/page')).default;
    const html = renderToStaticMarkup(await CoachesPage());

    expect(html).toContain('href="/records/coaches"');
    expect(html).toContain('Games and win-percentage leaderboards');
  });
});

/**
 * AFLDB-ISSUE-404, owner decision 20 Dec 2026 ("approved, show \"not recorded\" instead of 0"): a coach with no
 * `match_coaches` row has `games: null` (never 0), shows the words "not recorded" in Classic, sorts last, and the
 * "people have coached a match" sentence counts only coaches with a recorded match.
 */
describe('/coaches index: a coach with no recorded match is not recorded, never 0', () => {
  const recorded = { id: 2, displayName: 'Amy Adams', firstSeason: 1990, lastSeason: 1995, games: 10 };
  const unrecorded = { id: 3, displayName: 'Nobody Recorded', firstSeason: null, lastSeason: null, games: null };

  it('the sentence counts only coaches with a recorded match and names the rest once', () => {
    expect(coachIndexSummary([recorded, recorded])).toBe('2 people have coached a VFL/AFL match.');
    expect(coachIndexSummary([recorded, unrecorded])).toBe(
      '1 people have coached a VFL/AFL match. 1 more is listed with no match recorded.',
    );
    expect(coachIndexSummary([recorded, unrecorded, { ...unrecorded, id: 4 }])).toContain('2 more are listed with no match recorded');
    expect(coachIndexSummary([])).toBe('0 people have coached a VFL/AFL match.');
  });

  it('Classic renders the words "not recorded", not 0, and the sentence stays true', async () => {
    listCoachesMock.coaches = [recorded, unrecorded];
    const CoachesPage = (await import('@/app/coaches/page')).default;
    const html = renderToStaticMarkup(await CoachesPage());

    const row = html.slice(html.indexOf('Nobody Recorded'));
    const cells = [...row.slice(0, row.indexOf('</tr>')).matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)];
    const games = cells[cells.length - 1][0];
    expect(games).toMatch(/>not recorded<\/td>$/);
    expect(games).not.toMatch(/>0</);
    // the recorded coach's cell is untouched: the number, no aria-label
    expect(html).toMatch(/<td class="num">10<\/td>/);
    expect(html).toContain('1 people have coached a VFL/AFL match. 1 more is listed with no match recorded');
    // The count note counts table rows and so still includes the unrecorded coach.
    expect(html).toContain('2 found');
  });

  it('is byte-identical to the previous sentence and cell when every coach has a recorded match', async () => {
    listCoachesMock.coaches = [recorded, { ...recorded, id: 5, displayName: 'Bob Brown' }];
    const CoachesPage = (await import('@/app/coaches/page')).default;
    const html = renderToStaticMarkup(await CoachesPage());
    expect(html).toContain('2 people have coached a VFL/AFL match.');
    expect(html).not.toContain('not recorded');
  });

  it('a null games value sorts after every number, in both directions (the Classic sort comparison)', () => {
    expect(compareValues(null, 10, 'number', 'asc')).toBeGreaterThan(0);
    expect(compareValues(null, 10, 'number', 'desc')).toBeGreaterThan(0);
    expect(compareValues(0, null, 'number', 'desc')).toBeLessThan(0);
  });
});
