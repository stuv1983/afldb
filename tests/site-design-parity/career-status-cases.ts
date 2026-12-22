// tests | Player profile career years and status rendered by every design across calendar boundaries
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
/**
 * AFLDB-ISSUE-410: the AFL player profile's recorded playing years and playing status, through the REAL page
 * (`src/app/players/[slug]/page.tsx`) and every design's presentation, with the page's queries mocked by the parity suite.
 * Each design renders the same `playerCareerStatus` output (`data-career-years`, `data-career-status`); the rendered HTML
 * does not change across the UTC and Australian calendar boundaries (only `Date` is faked, never a real clock); AFLW keeps
 * its label spans unchanged. Registered from `tests/site-design-parity.test.ts`, whose module mocks these renders need.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PageDesign } from '@/components/site-design/pages/types';
import type { PlayerProfile } from '@/db/queries/players';
import type { CareerStatusInputs } from '@/lib/player-career-status';

import { AFLW_FIXTURES } from './fixtures-aflw';
import { PLAYER_PROFILE_FULL, PLAYER_PROFILE_ZERO } from './fixtures-player';
import { renderRoute } from './harness';
import { clean, findAll, parseHtml, textOf } from './html';
import type { Fixture } from './model';
import { state } from './state';

type AnyDesign = 'classic' | PageDesign;

const OFFSEASON_2026: CareerStatusInputs = { referenceSeason: 2026, referenceSeasonComplete: true, listSeason: null, listedClub: null };
const ADELAIDE = { clubName: 'Adelaide', clubSlug: 'adelaide' };

/** A profile fixture with the player's career facts and the career status inputs replaced. */
function profileCase(key: string, base: Fixture, over: Partial<PlayerProfile>, inputs: CareerStatusInputs): Fixture {
  return {
    ...base,
    key,
    apply: () => {
      base.apply();
      Object.assign(state, { player: { ...state.player!, ...over }, careerStatusInputs: inputs });
    },
  };
}

const CAREER_2018_2026 = { debutSeason: 2018, finalSeason: 2026 };

type Expected = { years: string; status: [kind: string, text: string] | null; notice?: string };
const CASES: [Fixture, Expected][] = [
  [profileCase('preseason-2026-player', PLAYER_PROFILE_FULL, CAREER_2018_2026, OFFSEASON_2026),
    { years: '2018–2026', status: ['unknown', '2027 status not recorded'] }],
  [profileCase('preseason-2027-row-open-listed', PLAYER_PROFILE_FULL, CAREER_2018_2026, { ...OFFSEASON_2026, listSeason: 2027, listedClub: ADELAIDE }),
    { years: '2018–2026', status: ['listed', 'Listed with Adelaide for 2027'] }],
  [profileCase('preseason-unlisted-incomplete-lists', PLAYER_PROFILE_FULL, CAREER_2018_2026, { ...OFFSEASON_2026, listSeason: 2027 }),
    { years: '2018–2026', status: ['unknown', '2027 status not recorded'] }],
  [profileCase('first-2027-match', PLAYER_PROFILE_FULL, { debutSeason: 2018, finalSeason: 2027 }, { referenceSeason: 2027, referenceSeasonComplete: false, listSeason: null, listedClub: null }),
    { years: '2018–2027', status: ['in-season', 'Played in 2027 (season in progress)'] }],
  [profileCase('missed-2026', PLAYER_PROFILE_FULL, { debutSeason: 2007, finalSeason: 2025 }, OFFSEASON_2026),
    { years: '2007–2025', status: null }],
  [profileCase('historical', PLAYER_PROFILE_FULL, { debutSeason: 1965, finalSeason: 1983 }, OFFSEASON_2026),
    { years: '1965–1983', status: null }],
  [profileCase('listed-awaiting-debut', PLAYER_PROFILE_ZERO, {}, { ...OFFSEASON_2026, listSeason: 2027, listedClub: ADELAIDE }),
    { years: '—', status: ['listed', 'Listed with Adelaide for 2027'], notice: 'This player is listed with Adelaide for 2027 and has yet to make their senior VFL/AFL match debut.' }],
  [profileCase('no-match-unlisted', PLAYER_PROFILE_ZERO, {}, OFFSEASON_2026),
    { years: '—', status: null, notice: 'No senior VFL/AFL match is recorded for this player.' }],
];

/** The header facts every design marks: the years element and, when there is one, the status element. */
function readCareer(html: string): { years: string[]; status: [string, string][]; text: string } {
  const root = parseHtml(html);
  return {
    years: findAll(root, (n) => 'data-career-years' in n.attrs).map((n) => clean(textOf(n))),
    status: findAll(root, (n) => 'data-career-status' in n.attrs).map((n) => [n.attrs['data-career-status'], clean(textOf(n))]),
    text: clean(textOf(root)),
  };
}

/** Wall-clock instants either side of the UTC and the Australian (AEDT, UTC+11) new year, plus the 2027 pre-season. */
const INSTANTS = [
  '2026-12-31T12:59:59Z', // 31 Dec 2026 23:59:59 AEDT
  '2026-12-31T13:00:00Z', // 1 Jan 2027 00:00 AEDT
  '2026-12-31T23:59:59Z', // last UTC second of 2026
  '2027-01-01T00:00:00Z', // 1 Jan 2027 UTC = 11:00 AEDT, where the old wall-clock rule flipped every 2026 span
  '2027-02-15T00:00:00Z', // pre-season: the 2027 row exists, no 2027 match yet
];

async function renderAt(fixture: Fixture, design: AnyDesign, instant: string): Promise<string> {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(instant));
  try {
    return await renderRoute(fixture, design);
  } finally {
    vi.useRealTimers();
  }
}

export function registerCareerStatusCases(designs: PageDesign[]): void {
  const all: AnyDesign[] = ['classic', ...designs];

  describe('AFLDB-ISSUE-410: profile career years and status, every design', () => {
    afterEach(() => { vi.useRealTimers(); });

    for (const design of all) {
      for (const [fixture, expected] of CASES) {
        it(`${design} / ${fixture.key}`, async () => {
          const read = readCareer(await renderRoute(fixture, design));
          expect(read.years).toEqual([expected.years]);
          expect(read.status).toEqual(expected.status ? [expected.status] : []);
          if (expected.notice) expect(read.text).toContain(expected.notice);
          expect(read.text).not.toContain('currently listed or drafted');
          expect(read.text).not.toMatch(/\bretired\b|\bdelisted\b/i);
          // Recorded years are never an open span ("2018–"): an open span claimed status the data did not hold.
          for (const years of read.years) expect(years).not.toMatch(/–$/);
        });
      }
    }

    for (const design of all) {
      it(`${design}: the rendered profile is byte-identical across the calendar boundaries (2026 player, pre-season)`, async () => {
        const fixture = CASES[0][0];
        // Sequential: a render writes the shared mock state.
        const htmls: string[] = [];
        for (const instant of INSTANTS) htmls.push(await renderAt(fixture, design, instant));
        for (const [i, html] of htmls.entries()) expect(html === htmls[0], `${design} at ${INSTANTS[i]}`).toBe(true);
        expect(readCareer(htmls[0]).status).toEqual([['unknown', '2027 status not recorded']]);
      });
    }
  });

  describe('AFLDB-ISSUE-410: AFLW profiles keep their label spans and read no clock (no regression)', () => {
    afterEach(() => { vi.useRealTimers(); });
    const full = AFLW_FIXTURES.find((f) => f.route === 'aflw-player' && f.key === 'full')!;
    const aflw2026: Fixture = {
      ...full,
      key: 'aflw-2026-player',
      apply: () => {
        full.apply();
        Object.assign(state, { aflwPlayer: { ...state.aflwPlayer!, debutSeasonLabel: '2017', finalSeasonLabel: '2026' } });
      },
    };

    for (const design of all) {
      it(`${design}: a 2026 AFLW player reads "2017–2026" from December 2026 through July 2027, with no status claim`, async () => {
        const instants = ['2026-12-31T12:59:59Z', '2027-01-01T00:00:00Z', '2027-04-01T00:00:00Z', '2027-07-31T23:59:59Z'];
        const htmls: string[] = [];
        for (const instant of instants) htmls.push(await renderAt(aflw2026, design, instant));
        for (const html of htmls.slice(1)) expect(html === htmls[0]).toBe(true);
        const text = clean(textOf(parseHtml(htmls[0])));
        expect(text).toContain('2017–2026');
        expect(text).not.toMatch(/status not recorded|Listed with|season in progress\)|\bretired\b|\bdelisted\b/i);
      });

      it(`${design}: the two 2022 AFLW seasons stay distinct labels ("Season Six–Season Seven")`, async () => {
        const text = clean(textOf(parseHtml(await renderAt(full, design, '2027-01-01T00:00:00Z'))));
        expect(text).toContain('Season Six–Season Seven');
      });
    }
  });
}
