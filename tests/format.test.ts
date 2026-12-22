import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { prerender } from 'react-dom/static';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SeasonRecord } from '@/components/site-design/club-archive/pages/profile-tables';
import { FrSeasonTable } from '@/components/site-design/footy-record/pages/ProfileTables';
import { formatClubIdentity, ClubIdentity } from '@/components/site-design/primitives/ClubIdentity';
import { DsStatTable } from '@/components/site-design/primitives/DsStatTable';
import { LineageStrip } from '@/components/site-design/primitives/LineageStrip';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { PinnedColumnTable } from '@/components/site-design/primitives/PinnedColumnTable';
import { RoundLabel } from '@/components/site-design/primitives/RoundLabel';
import { SeasonCards } from '@/components/site-design/primitives/SeasonCards';
import { StatGroupSwitcher } from '@/components/site-design/primitives/StatGroupSwitcher';
import { FormattedStatValue, StatValue, type StatGlyph } from '@/components/site-design/primitives/StatValue';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import {
  addToCompare,
  clearCompare,
  compareIdsAfterAdd,
  getCompareServerSnapshot,
  getCompareSnapshot,
  subscribeCompare,
} from '@/components/site-design/stats-desk/compare-store';
import { SEASON_COLUMNS } from '@/components/site-design/stats-desk/pages/sd-columns';
import { SdDataTable } from '@/components/site-design/stats-desk/pages/sd-parts';
import type { ClubIdentityFields } from '@/db/queries/clubs';
import type { PlayerSeasonRow } from '@/db/queries/players';
import { aflwClubLabel, aflwEventClubLabel, aflwMatchTitle } from '@/lib/aflw-club-label';
import { aflwPremierPlaceholder } from '@/lib/aflw-season-premier';
import { buildClubLineage, hasClubLineage, type LineageClub } from '@/lib/club-lineage';
import {
  aflDbRoundAside,
  awardPath,
  awardSeasonPath,
  brownlowStatusNote,
  formatBrownlow,
  NOT_RECORDED,
  coachProfilePath,
  formatHallOfFameClub,
  formatPercentage,
  formatRound,
  formatRoundShort,
  formatScore,
  formatSpan,
  formatSpanLabel,
  formatStat,
  isNonAflClub,
  isNonPlayerHallOfFameCategory,
  parseEntitySlug,
  playerPath,
  shouldShowUnmatched,
} from '@/lib/format';
import {
  openSeason,
  playerCareerStatus,
  type CareerStatusInputs,
  type PlayerCareerFacts,
} from '@/lib/player-career-status';
import { COMPARE_TRAY_STORAGE_KEY, parseCompareTray } from '@/lib/site-nav-model';
import {
  isOversizedCanonicalId,
  MAX_INT4_ID,
  parseCanonicalId,
  parseSeason,
  safeDecodeParam,
} from '@/lib/params';

it('Brownlow award links use its canonical publication, not retained named-medal rows', () => {
  expect(awardPath('brownlow-medal')).toBe('/brownlow');
  expect(awardSeasonPath('brownlow-medal', 2025)).toBe('/brownlow/2025');
  expect(awardPath('coleman')).toBe('/awards/coleman');
});

describe('formatStat', () => {
  // The central data-correctness rule of the whole site.
  it('renders null as "not recorded", never as zero', () => {
    expect(formatStat(null)).toBe(NOT_RECORDED);
    expect(formatStat(undefined)).toBe(NOT_RECORDED);
  });

  it('renders a genuine zero as 0', () => {
    expect(formatStat(0)).toBe('0');
  });

  it('groups thousands', () => {
    expect(formatStat(1234)).toBe('1,234');
  });
});

describe('formatBrownlow and brownlowStatusNote (D-365-W, season-aware 2026-11-21)', () => {
  // The player season-by-season BV cell renders formatBrownlow as its text and
  // brownlowStatusNote as its title. The four absent-vote meanings must stay
  // distinct from each other and from a recorded zero.
  const VERIFY_NOTE = 'AFLDB has not yet verified and published the Brownlow results for this season.';
  const OPEN_NOTE = 'Brownlow votes for this season are published once the count has been verified.';
  // ISSUE-370 owner decision (2026-11-21): pending text states only AFLDB's own verification state. It
  // never says the medal was awarded or not awarded, that the season is in progress, or that results
  // were not loaded (they can be stored and unverified).
  const AWARD_CLAIM = /award|in progress|not loaded|not been loaded/i;

  it('a pending COMPLETED season reads "Awaiting verification" with a factual, award-neutral note', () => {
    expect(formatBrownlow(null, 'pending', 'complete')).toBe('Awaiting verification');
    expect(brownlowStatusNote('pending', 'complete')).toBe(VERIFY_NOTE);
    for (const text of [formatBrownlow(null, 'pending', 'complete'), brownlowStatusNote('pending', 'complete')]) {
      expect(text).not.toMatch(AWARD_CLAIM);
    }
  });

  it('a pending season that is not complete (or whose status is unknown) reads "Not yet available"', () => {
    for (const seasonStatus of ['in_progress', undefined, null]) {
      expect(formatBrownlow(null, 'pending', seasonStatus)).toBe('Not yet available');
      expect(brownlowStatusNote('pending', seasonStatus)).toBe(OPEN_NOTE);
      expect(formatBrownlow(null, 'pending', seasonStatus)).not.toMatch(AWARD_CLAIM);
      expect(brownlowStatusNote('pending', seasonStatus)).not.toMatch(AWARD_CLAIM);
    }
  });

  it('a declared no-medal season keeps "No medal"', () => {
    expect(formatBrownlow(null, 'not_applicable')).toBe('No medal');
    expect(brownlowStatusNote('not_applicable')).toBe('No Brownlow Medal was awarded for this season.');
  });

  it('a completed result renders a recorded zero as 0, with no note', () => {
    expect(formatBrownlow(0, 'complete')).toBe('0');
    expect(formatBrownlow(1234, 'complete')).toBe('1,234');
    expect(brownlowStatusNote('complete')).toBeNull();
    expect(brownlowStatusNote('complete', 'complete')).toBeNull();
  });

  it('unrecorded results keep their existing treatment', () => {
    expect(formatBrownlow(null, 'not_collected')).toBe('Not recorded');
    expect(brownlowStatusNote('not_collected')).toBe('Votes for this season were not recorded in the source data.');
    // A complete status without a count, or an unknown status, is "not recorded", never 0.
    expect(formatBrownlow(null, 'complete')).toBe(NOT_RECORDED);
    expect(formatBrownlow(undefined, 'complete')).toBe(NOT_RECORDED);
    expect(formatBrownlow(null, 'unexpected')).toBe(NOT_RECORDED);
    expect(brownlowStatusNote('unexpected')).toBeNull();
  });

  it('the status, not a stray vote count, decides a non-complete cell', () => {
    expect(formatBrownlow(0, 'pending', 'complete')).toBe('Awaiting verification');
    expect(formatBrownlow(0, 'pending')).toBe('Not yet available');
    expect(formatBrownlow(0, 'not_applicable')).toBe('No medal');
  });
});

describe('formatScore', () => {
  it('renders goals, behinds and points', () => {
    expect(formatScore(12, 8, 80)).toBe('12.8 (80)');
  });

  it('falls back to points when the breakdown was not recorded', () => {
    expect(formatScore(null, null, 80)).toBe('80');
  });
});

describe('formatSpan', () => {
  it('renders a closed career span', () => {
    expect(formatSpan(2002, 2020)).toBe('2002–2020');
  });

  it('renders a single season without a range', () => {
    expect(formatSpan(1952, 1952)).toBe('1952');
  });

  it('leaves an ongoing career open-ended', () => {
    expect(formatSpan(2018, 2026, true)).toBe('2018–');
  });

  it('reports an unknown span as not recorded', () => {
    expect(formatSpan(null, null)).toBe(NOT_RECORDED);
  });
});

/**
 * AFLDB-ISSUE-410. The profile's career span used to close at 2027-01-01T00:00Z because the rule read the wall clock.
 * The rule is now pure data: the reference season (latest season with a match on record, never max(seasons.year)), its
 * completeness, and verified 2027+ list membership. No case below changes the system clock except the boundary block,
 * which fakes `Date` only to prove the output does not depend on it.
 */
describe('playerCareerStatus (AFLDB-ISSUE-410): recorded playing years apart from playing status', () => {
  /** Off-season, identical on 31 Dec 2026 and 1 Jan 2027: 2026 complete, the empty 2027 seasons row is never an input. */
  const OFFSEASON: CareerStatusInputs = { referenceSeason: 2026, referenceSeasonComplete: true, memberships: [] };
  const member = (season: number, clubName: string) => ({ season, clubName, clubSlug: clubName.toLowerCase() });
  /** The 2027 lists exist (incomplete, as on DEV: one club of 18); `listed` names the player's 2027 club, if any. */
  const lists2027 = (listed: string | null): CareerStatusInputs => ({
    ...OFFSEASON, memberships: listed ? [member(2027, listed)] : [],
  });
  /** The first 2027 match is on record: 2027 is the reference season and in progress. */
  const IN_2027: CareerStatusInputs = { referenceSeason: 2027, referenceSeasonComplete: false, memberships: [] };
  const career = (debutSeason: number | null, finalSeason: number | null, games = 100): PlayerCareerFacts => ({
    games, debutSeason, finalSeason,
  });
  const NEUTRAL_DEBUT = 'No senior VFL/AFL match is recorded for this player.';

  const CASES: [string, PlayerCareerFacts, CareerStatusInputs, string, string | null, string | null][] = [
    // [case, player, inputs, years, status text (null = no statement), status kind]
    ['2026 player, pre-season, no lists: neutral, not ended, not active', career(2018, 2026), OFFSEASON, '2018–2026', '2027 status not recorded', 'unknown'],
    ['debut-2026 single season, pre-season', career(2026, 2026, 25), OFFSEASON, '2026', '2027 status not recorded', 'unknown'],
    ['last played 2025 (missed all of 2026): recorded years only', career(2007, 2025), OFFSEASON, '2007–2025', null, null],
    ['historical player', career(1965, 1983, 403), OFFSEASON, '1965–1983', null, null],
    ['2026 player listed for 2027', career(2018, 2026), lists2027('Adelaide'), '2018–2026', 'Listed with Adelaide for 2027', 'listed'],
    ['club transfer: the 2027 membership names the new club', career(2008, 2026), lists2027('Geelong'), '2008–2026', 'Listed with Geelong for 2027', 'listed'],
    ['returning after an absence (last played 2024) and listed for 2027', career(2015, 2024), lists2027('Carlton'), '2015–2024', 'Listed with Carlton for 2027', 'listed'],
    ['2026 player missing from incomplete 2027 lists: never read as delisted', career(2018, 2026), lists2027(null), '2018–2026', '2027 status not recorded', 'unknown'],
    ['2025-last player missing from the 2027 lists: no statement', career(2007, 2025), lists2027(null), '2007–2025', null, null],
    ['first 2027 match loaded: played in 2027', career(2018, 2027), IN_2027, '2018–2027', 'Played in 2027 (season in progress)', 'in-season'],
    ['2027 under way, 2026 player yet to play in 2027, unlisted', career(2018, 2026), IN_2027, '2018–2026', '2027 status not recorded', 'unknown'],
    ['2027 under way, listed but yet to play in 2027', career(2018, 2026), { ...IN_2027, memberships: [member(2027, 'Adelaide')] }, '2018–2026', 'Listed with Adelaide for 2027', 'listed'],
    ['2027 under way, last played 2025', career(2010, 2025), IN_2027, '2010–2025', null, null],
    ['2027 complete, only 2027 lists: a past list does not establish 2028 status', career(2018, 2027), { referenceSeason: 2027, referenceSeasonComplete: true, memberships: [member(2027, 'Adelaide')] }, '2018–2027', '2028 status not recorded', 'unknown'],
    ['reviewer F-001: listed for 2027 and 2028, off-season 2026: the open season list is named', career(2018, 2026), { ...OFFSEASON, memberships: [member(2027, 'Adelaide'), member(2028, 'Adelaide')] }, '2018–2026', 'Listed with Adelaide for 2027', 'listed'],
    ['listed only for a later season (2028) while 2027 is open: that verified list is named', career(2018, 2026), { ...OFFSEASON, memberships: [member(2028, 'Geelong')] }, '2018–2026', 'Listed with Geelong for 2028', 'listed'],
    ['2026 in progress (before the 2026 Grand Final), 2026 player', career(2018, 2026), { ...OFFSEASON, referenceSeasonComplete: false }, '2018–2026', 'Played in 2026 (season in progress)', 'in-season'],
    ['no match on record anywhere (empty database)', career(null, null, 0), { referenceSeason: null, referenceSeasonComplete: false, memberships: [member(2027, 'Adelaide')] }, NOT_RECORDED, null, null],
  ];

  it.each(CASES)('%s', (_name, player, inputs, years, text, kind) => {
    const out = playerCareerStatus(player, inputs);
    expect(out.years).toBe(years);
    expect(out.status?.text ?? null).toBe(text);
    expect(out.status?.kind ?? null).toBe(kind);
    expect(out.debutNote).toBe(player.games > 0 ? null : NEUTRAL_DEBUT);
  });

  it('keeps the span closed in every case: recorded years never claim an ongoing career', () => {
    for (const [, player, inputs] of CASES) expect(playerCareerStatus(player, inputs).years).not.toMatch(/–$/);
  });

  it('a listed player awaiting debut: listed status and a listed debut notice', () => {
    const out = playerCareerStatus(career(null, null, 0), lists2027('Adelaide'));
    expect(out).toEqual({
      years: NOT_RECORDED,
      status: { kind: 'listed', text: 'Listed with Adelaide for 2027' },
      debutNote: 'This player is listed with Adelaide for 2027 and has yet to make their senior VFL/AFL match debut.',
    });
  });

  it('a player with no senior match and no membership: neutral notice, no status, no "currently listed or drafted" claim', () => {
    for (const inputs of [OFFSEASON, lists2027(null), IN_2027]) {
      expect(playerCareerStatus(career(null, null, 0), inputs)).toEqual({ years: NOT_RECORDED, status: null, debutNote: NEUTRAL_DEBUT });
    }
  });

  it('never words a status as retired or delisted, and never shows a date it does not hold', () => {
    const texts = [...CASES.map(([, p, i]) => playerCareerStatus(p, i)), playerCareerStatus(career(null, null, 0), OFFSEASON)]
      .flatMap((o) => [o.years, o.status?.text ?? '', o.debutNote ?? '']);
    for (const text of texts) expect(text).not.toMatch(/retir|delist|ended|former|inactive/i);
  });

  it('derives the open season from the reference season and its completeness only', () => {
    expect(openSeason({ referenceSeason: 2026, referenceSeasonComplete: true })).toBe(2027);
    expect(openSeason({ referenceSeason: 2027, referenceSeasonComplete: false })).toBe(2027);
    expect(openSeason({ referenceSeason: null, referenceSeasonComplete: false })).toBeNull();
  });

  describe('calendar boundaries: identical output whatever the clock says', () => {
    afterEach(() => { vi.useRealTimers(); });
    const INSTANTS = [
      '2026-12-31T12:59:59Z', // 31 Dec 23:59:59 AEDT
      '2026-12-31T13:00:00Z', // 1 Jan 2027 00:00 AEDT (Australian calendar flip)
      '2026-12-31T23:59:59Z', // 31 Dec 2026 UTC, last second
      '2027-01-01T00:00:00Z', // 1 Jan 2027 UTC = 11:00 AEDT: the old rule's flip
      '2027-02-15T00:00:00Z', // pre-season, 2027 opened with 0 matches
      '2027-07-01T00:00:00Z', // mid-year
    ];

    it('gives every case the same years, status and notice at each instant', () => {
      const baseline = CASES.map(([, p, i]) => playerCareerStatus(p, i));
      for (const instant of INSTANTS) {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(instant));
        expect(CASES.map(([, p, i]) => playerCareerStatus(p, i)), instant).toEqual(baseline);
        vi.useRealTimers();
      }
    });

    it('reads no clock at all (source guard, comments stripped)', () => {
      const src = readFileSync(join(process.cwd(), 'src/lib/player-career-status.ts'), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
      expect(src).not.toMatch(/\bDate\b|performance\.now|process\.hrtime|getFullYear|getUTCFullYear/);
    });
  });
});

describe('formatSpanLabel', () => {
  it('renders a span between two season labels', () => {
    expect(formatSpanLabel('2017', 'Season Seven')).toBe('2017–Season Seven');
  });

  it('collapses a single season to one label', () => {
    expect(formatSpanLabel('Season Six', 'Season Six')).toBe('Season Six');
  });

  it('reports an unknown span as not recorded', () => {
    expect(formatSpanLabel(null, null)).toBe(NOT_RECORDED);
  });
});

describe('formatRound', () => {
  it('numbers a home-and-away round', () => {
    expect(formatRound('home_and_away', 12)).toBe('Round 12');
    expect(formatRoundShort('home_and_away', 12)).toBe('R12');
  });

  it('names a final from its type', () => {
    expect(formatRound('grand_final', null)).toBe('Grand Final');
    expect(formatRoundShort('grand_final', null)).toBe('GF');
  });

  // AFLDB-ISSUE-129. Every AFL call site passes NO fallback — only AFLW carries a
  // round_code to fall back to — so without a map entry these would render as the
  // bare identifier "wildcard_final", including as a season-page heading and its
  // anchor id. The no-fallback call shape is the point of this test.
  it('names a Wildcard Final with no fallback available', () => {
    expect(formatRound('wildcard_final', null)).toBe('Wildcard Final');
    expect(formatRoundShort('wildcard_final', null)).toBe('WF');
  });

  // A round type this map has never seen, or a home-and-away row with no
  // number, must not render as an identifier or as "Rnull".
  it('falls back to the source label for an unknown type', () => {
    expect(formatRound('finals_week_1', null, 'Finals Week 1')).toBe('Finals Week 1');
    expect(formatRoundShort('finals_week_1', null, 'FW1')).toBe('FW1');
  });

  it('falls back when a home-and-away round has no number', () => {
    expect(formatRoundShort('home_and_away', null, 'Opening Round')).toBe('Opening Round');
    expect(formatRoundShort('home_and_away', null)).toBe(NOT_RECORDED);
  });
});

describe('aflDbRoundAside (AFLDB-ISSUE-384 display decision, 7 Dec 2026)', () => {
  it('adds the AFLDB round where the linked match differs from the source round (fkg-331: 1 vs 2)', () => {
    expect(aflDbRoundAside('1', 2)).toBe('AFLDB Round 2');
    expect(aflDbRoundAside(' 19 ', 20)).toBe('AFLDB Round 20');
  });

  it('keeps the source label alone when the rounds agree', () => {
    expect(aflDbRoundAside('13', 13)).toBeNull();
  });

  it('keeps the source label alone when no home-and-away match is linked', () => {
    expect(aflDbRoundAside('1', null)).toBeNull();
    expect(aflDbRoundAside(null, 2)).toBeNull();
  });

  it('never compares a non-numeric source label (finals, blanks)', () => {
    expect(aflDbRoundAside('GF', 26)).toBeNull();
    expect(aflDbRoundAside('Opening Round', 1)).toBeNull();
    expect(aflDbRoundAside('', 1)).toBeNull();
  });
});

describe('parseEntitySlug', () => {
  it('splits a slug and trailing id', () => {
    expect(parseEntitySlug('scott-pendlebury-4182')).toEqual({
      slug: 'scott-pendlebury',
      id: 4182,
    });
  });

  it('handles a name that itself ends in a number', () => {
    expect(parseEntitySlug('player-2-99')).toEqual({ slug: 'player-2', id: 99 });
  });

  it('rejects a slug with no id', () => {
    expect(parseEntitySlug('scott-pendlebury')).toBeNull();
  });

  it('rejects a non-positive id', () => {
    expect(parseEntitySlug('someone-0')).toBeNull();
  });

  it('round-trips with playerPath', () => {
    const path = playerPath('gary-ablett', 1105);
    expect(path).toBe('/players/gary-ablett-1105');
    expect(parseEntitySlug(path.replace('/players/', ''))).toEqual({
      slug: 'gary-ablett',
      id: 1105,
    });
  });

  // AFLDB-ISSUE-357: one canonical spelling per id. `Number()` used to accept
  // every one of these, so the same player rendered (and was persisted by ISR)
  // at as many URLs as there are spellings.
  it('refuses a non-canonical id spelling', () => {
    for (const spelling of ['011724', '0000011724', '00', '0']) {
      expect(parseEntitySlug(`scott-pendlebury-${spelling}`), spelling).toBeNull();
    }
    expect(parseEntitySlug('scott-pendlebury-11724')).toEqual({ slug: 'scott-pendlebury', id: 11724 });
  });

  // AFLDB-ISSUE-359: an id above int4 is well-formed but can never exist, and
  // binding it to an int4 comparison raised 22003 (HTTP 500).
  it('refuses an id that does not fit a PostgreSQL integer', () => {
    expect(parseEntitySlug(`x-${MAX_INT4_ID}`)).toEqual({ slug: 'x', id: MAX_INT4_ID });
    for (const big of ['2147483648', '99999999999', '9007199254740993', '9'.repeat(40)]) {
      expect(parseEntitySlug(`x-${big}`), big).toBeNull();
    }
  });
});

describe('route parameter parsing (AFLDB-ISSUE-357, 359)', () => {
  it('accepts only the canonical spelling of a positive int4 id', () => {
    expect(parseCanonicalId('1')).toBe(1);
    expect(parseCanonicalId('16592')).toBe(16592);
    expect(parseCanonicalId(String(MAX_INT4_ID))).toBe(MAX_INT4_ID);
    for (const bad of ['', '0', '-1', '+1', '01', '1e0', '0x1', '1.0', ' 1', '1 ', '1\n', 'abc', '2147483648',
      '99999999999', '9007199254740993']) {
      expect(parseCanonicalId(bad), JSON.stringify(bad)).toBeUndefined();
    }
    expect(parseCanonicalId(undefined)).toBeUndefined();
  });

  it('tells an oversized canonical id from malformed text', () => {
    expect(isOversizedCanonicalId('2147483648')).toBe(true);
    expect(isOversizedCanonicalId('9007199254740993')).toBe(true);
    expect(isOversizedCanonicalId(String(MAX_INT4_ID))).toBe(false);
    for (const notNumber of ['abc', '01', '1e9', '-5', '']) {
      expect(isOversizedCanonicalId(notNumber), notNumber).toBe(false);
    }
  });

  it('parses a season only in its canonical four-digit spelling and range', () => {
    expect(parseSeason('2024')).toBe(2024);
    expect(parseSeason('1897')).toBe(1897);
    expect(parseSeason('2100')).toBe(2100);
    for (const bad of ['02024', '002024', '2024.0', '2.024e3', '0x7e8', ' 2024', '+2024', '1896', '2101', 'abc', '', '99999']) {
      expect(parseSeason(bad), JSON.stringify(bad)).toBeUndefined();
    }
    expect(parseSeason(undefined)).toBeUndefined();
  });

  // AFLDB-ISSUE-359: AFLW keys are percent-encoded when linked and 17 live
  // slugs contain a literal "%27", so a malformed escape must not become a 500.
  it('decodes a route key once and reports a malformed escape as null', () => {
    expect(safeDecodeParam('Aasta_O%2527Connor')).toBe('Aasta_O%27Connor');
    expect(safeDecodeParam('Plain_Name')).toBe('Plain_Name');
    expect(safeDecodeParam('%E0%A4%A')).toBeNull();
    expect(safeDecodeParam('%')).toBeNull();
  });
});

describe('isNonPlayerHallOfFameCategory', () => {
  it('identifies non-player categories', () => {
    expect(isNonPlayerHallOfFameCategory('media')).toBe(true);
    expect(isNonPlayerHallOfFameCategory('Media')).toBe(true);
    expect(isNonPlayerHallOfFameCategory('umpire')).toBe(true);
    expect(isNonPlayerHallOfFameCategory('Umpire')).toBe(true);
    expect(isNonPlayerHallOfFameCategory('administrator')).toBe(true);
    expect(isNonPlayerHallOfFameCategory('Administrator')).toBe(true);
    expect(isNonPlayerHallOfFameCategory('pioneer')).toBe(true);
    expect(isNonPlayerHallOfFameCategory('Pioneer')).toBe(true);
  });

  it('returns false for player, coach, legend, or null', () => {
    expect(isNonPlayerHallOfFameCategory('player')).toBe(false);
    expect(isNonPlayerHallOfFameCategory('Player')).toBe(false);
    expect(isNonPlayerHallOfFameCategory('coach')).toBe(false);
    expect(isNonPlayerHallOfFameCategory('legend')).toBe(false);
    expect(isNonPlayerHallOfFameCategory(null)).toBe(false);
    expect(isNonPlayerHallOfFameCategory(undefined)).toBe(false);
    expect(isNonPlayerHallOfFameCategory('')).toBe(false);
  });
});

describe('formatHallOfFameClub', () => {
  it('returns null for non-player categories', () => {
    expect(formatHallOfFameClub('Melbourne', 'media', null)).toBeNull();
    expect(formatHallOfFameClub('Collingwood', 'Umpire', null)).toBeNull();
    expect(formatHallOfFameClub('Carlton', 'administrator', null)).toBeNull();
    expect(formatHallOfFameClub('Essendon', 'pioneer', null)).toBeNull();
  });

  it('appends (AFLW) for AFLW player inductees', () => {
    expect(formatHallOfFameClub('Melbourne', 'player', 'daisy-pearce')).toBe('Melbourne (AFLW)');
    expect(formatHallOfFameClub('Adelaide, Port Adelaide', 'player', 'erin-phillips')).toBe(
      'Adelaide, Port Adelaide (AFLW)',
    );
  });

  it('avoids duplicating (AFLW) if already present', () => {
    expect(formatHallOfFameClub('Melbourne (AFLW)', 'player', 'daisy-pearce')).toBe(
      'Melbourne (AFLW)',
    );
  });

  it('returns raw club name for regular AFL players', () => {
    expect(formatHallOfFameClub('Hawthorn', 'player', null)).toBe('Hawthorn');
    expect(formatHallOfFameClub('Fitzroy, Brisbane Lions', 'player', null)).toBe(
      'Fitzroy, Brisbane Lions',
    );
  });

  it('returns null when clubNameRaw is empty or null', () => {
    expect(formatHallOfFameClub(null, 'player', 'daisy-pearce')).toBeNull();
    expect(formatHallOfFameClub('', 'player', null)).toBeNull();
  });
});

describe('isNonAflClub', () => {
  it('identifies state-league and regional non-AFL clubs', () => {
    expect(isNonAflClub('West Perth')).toBe(true);
    expect(isNonAflClub('West Adelaide')).toBe(true);
    expect(isNonAflClub('North Adelaide')).toBe(true);
    expect(isNonAflClub('South Adelaide')).toBe(true);
    expect(isNonAflClub('Norwood')).toBe(true);
    expect(isNonAflClub('East Brunswick Scorpions (VWFL)')).toBe(true);
    expect(isNonAflClub('St Albans Spurs (VWFL)')).toBe(true);
    expect(isNonAflClub('Port Melbourne')).toBe(true);
    expect(isNonAflClub('Claremont')).toBe(true);
  });

  it('returns false for recognized AFL clubs', () => {
    expect(isNonAflClub('Carlton')).toBe(false);
    expect(isNonAflClub('Collingwood')).toBe(false);
    expect(isNonAflClub('Essendon')).toBe(false);
    expect(isNonAflClub('Hawthorn')).toBe(false);
    expect(isNonAflClub('Richmond')).toBe(false);
    expect(isNonAflClub('Melbourne')).toBe(false);
    expect(isNonAflClub('North Melbourne')).toBe(false);
    expect(isNonAflClub('South Melbourne')).toBe(false);
    expect(isNonAflClub('Sydney')).toBe(false);
    expect(isNonAflClub('West Coast')).toBe(false);
    expect(isNonAflClub('Adelaide')).toBe(false);
    expect(isNonAflClub('Brisbane Lions')).toBe(false);
    expect(isNonAflClub('Western Bulldogs')).toBe(false);
  });

  it('returns false if club has a valid clubId integer', () => {
    expect(isNonAflClub('West Perth', 1)).toBe(false);
  });

  it('returns false for compound entries containing an AFL club', () => {
    expect(isNonAflClub('West Perth, Richmond')).toBe(false);
    expect(isNonAflClub('East Perth, West Coast')).toBe(false);
  });

  it('returns false for null or empty strings', () => {
    expect(isNonAflClub(null)).toBe(false);
    expect(isNonAflClub(undefined)).toBe(false);
    expect(isNonAflClub('')).toBe(false);
  });
});

describe('shouldShowUnmatched', () => {
  it('hides unmatched badge for linked players', () => {
    expect(
      shouldShowUnmatched({ linkStatus: 'unique', clubName: 'Carlton' }),
    ).toBe(false);
    expect(
      shouldShowUnmatched({ linkStatus: 'resolved', clubName: 'Collingwood' }),
    ).toBe(false);
  });

  it('hides unmatched badge for AFLW matched players', () => {
    expect(
      shouldShowUnmatched({
        linkStatus: 'unmatched',
        clubName: 'Melbourne',
        aflwPlayerSlug: 'daisy-pearce',
      }),
    ).toBe(false);
  });

  it('hides unmatched badge for non-player categories', () => {
    expect(
      shouldShowUnmatched({
        linkStatus: 'unmatched',
        category: 'media',
      }),
    ).toBe(false);
    expect(
      shouldShowUnmatched({
        linkStatus: 'unmatched',
        category: 'umpire',
      }),
    ).toBe(false);
  });

  it('hides unmatched badge for non-AFL clubs', () => {
    expect(
      shouldShowUnmatched({
        linkStatus: 'unmatched',
        clubName: 'West Perth',
      }),
    ).toBe(false);
    expect(
      shouldShowUnmatched({
        linkStatus: 'unmatched',
        clubName: 'West Adelaide',
      }),
    ).toBe(false);
    expect(
      shouldShowUnmatched({
        linkStatus: 'unmatched',
        clubName: 'East Brunswick Scorpions (VWFL)',
      }),
    ).toBe(false);
  });

  it('shows unmatched badge for unlinked players with AFL clubs or unknown clubs', () => {
    expect(
      shouldShowUnmatched({
        linkStatus: 'unmatched',
        clubName: 'Carlton',
      }),
    ).toBe(true);
    expect(
      shouldShowUnmatched({
        linkStatus: 'unmatched',
        clubName: null,
      }),
    ).toBe(true);
  });
});

describe('coachProfilePath', () => {
  // AFLDB-ISSUE-170 Stage 1E reversed this helper's old rule. It used to send
  // a player-linked coach to /players because /coaches/[slug]-id permanently
  // redirected them there; that redirect is gone, and a name picked out of a
  // COACHING surface must now reach the coaching profile.
  it('sends a player-linked coach to their own coach page, not to /players', () => {
    const href = coachProfilePath({ slug: 'damien-hardwick', coachId: 17 });
    expect(href).toBe('/coaches/damien-hardwick-17');
    expect(href).not.toContain('/players');
  });

  it('sends a coach-only person to the coach route, never to /players', () => {
    const href = coachProfilePath({ slug: 'cliff-rankin', coachId: 152 });
    expect(href).toBe('/coaches/cliff-rankin-152');
    expect(href).not.toContain('/players');
  });

  it('is the coach id that identifies the page, not the player id', () => {
    // The two identifier spaces are different tables; a coach page keyed by a
    // player id would silently address the wrong coach.
    expect(coachProfilePath({ slug: 'mick-malthouse', coachId: 3 })).toBe('/coaches/mick-malthouse-3');
  });
});

// ---- AFLDB-ISSUE-388 P1b: site-design primitives (plan 3.9, 5.2) ----
// The Brownlow-in-each-design case (R5-388-06, moved to P4 by plan section 0) follows. Brownlow figures never use StatValue.

// The Stats Desk column model imports the Classic `UnmatchedPlayer` client component, which imports this server action.
vi.mock('@/app/player-link-suggestion-action', () => ({ submitPlayerLinkSuggestion: vi.fn() }));

describe('Brownlow in each design: the season Brownlow cell prints formatBrownlow verbatim (P4-I-1 (a))', () => {
  // The seven `formatBrownlow` inputs of launch review 15.1: complete with votes, complete with 0 (prints 0),
  // complete with no votes, pending in a complete season, pending otherwise, not_applicable and not_collected.
  type Input = { name: string; votes: number | null; status: string; seasonStatus: string; text: string };
  const INPUTS: Input[] = [
    { name: 'complete with votes', votes: 12, status: 'complete', seasonStatus: 'complete', text: '12' },
    { name: 'complete with 0', votes: 0, status: 'complete', seasonStatus: 'complete', text: '0' },
    { name: 'complete with no votes', votes: null, status: 'complete', seasonStatus: 'complete', text: NOT_RECORDED },
    { name: 'pending in a complete season', votes: null, status: 'pending', seasonStatus: 'complete', text: 'Awaiting verification' },
    { name: 'pending otherwise', votes: null, status: 'pending', seasonStatus: 'in_progress', text: 'Not yet available' },
    { name: 'not_applicable', votes: null, status: 'not_applicable', seasonStatus: 'complete', text: 'No medal' },
    { name: 'not_collected', votes: null, status: 'not_collected', seasonStatus: 'complete', text: 'Not recorded' },
  ];
  const seasonOf = (index: number) => 2001 + index;
  const seasons: PlayerSeasonRow[] = INPUTS.map((input, index) => ({
    season: seasonOf(index),
    clubName: null,
    clubSlug: null,
    clubCount: 1,
    games: 20,
    finals: 0,
    wins: 10,
    draws: 0,
    losses: 10,
    goals: 1,
    behinds: 1,
    disposals: 1,
    disposalsRecordedGames: 20,
    marks: 1,
    tackles: 1,
    hitouts: 1,
    brownlowVotes: input.votes,
    brownlowStatus: input.status,
    isPremier: false,
    seasonStatus: input.seasonStatus,
  }));

  /** The table row and (where the design has them) the season card of one season, as markup. */
  const fragments = (html: string, season: number): string[] => [
    ...html.matchAll(new RegExp(`<tr[^>]*data-ds-row="${season}"[^>]*>([\\s\\S]*?)</tr>`, 'g')),
    ...html.matchAll(new RegExp(`<article[^>]*data-ds-row="${season}"[^>]*>([\\s\\S]*?)</article>`, 'g')),
  ].map((m) => m[1]);
  /** Every Brownlow body cell (`td`, or the card `dd`) in a fragment: its opening-tag attributes and inner markup. */
  const cells = (fragment: string) => [
    ...fragment.matchAll(/<(td|dd)\b([^>]*data-ds-col="brownlowVotes"[^>]*)>([\s\S]*?)<\/\1>/g),
  ].map((m) => ({ attrs: m[2], inner: m[3] }));

  const designs: [string, () => string, number][] = [
    ['Footy Record', () => renderToStaticMarkup(FrSeasonTable({ seasons })), 1],
    [
      'Stats Desk',
      () => renderToStaticMarkup(SdDataTable({
        columns: SEASON_COLUMNS,
        rows: seasons,
        rowKey: (s) => s.season,
        ariaLabel: 'Season by season statistics',
        tableName: 'seasons',
        head: null,
      })),
      1,
    ],
    // Club Archive renders the table and one card per season, so each season has two Brownlow cells.
    ['Club Archive', () => renderToStaticMarkup(SeasonRecord({ seasons })), 2],
  ];

  describe.each(designs)('%s', (_design, render, perSeason) => {
    it.each(INPUTS.map((input, index) => [input.name, input, index] as const))(
      '%s: text equals formatBrownlow, kind is brownlow, never StatValue',
      (_name, input, index) => {
        const html = render();
        const found = fragments(html, seasonOf(index)).flatMap(cells);
        expect(found).toHaveLength(perSeason);
        for (const cell of found) {
          const text = cell.inner.replace(/<[^>]*>/g, '');
          expect(text).toBe(formatBrownlow(input.votes, input.status, input.seasonStatus));
          expect(text).toBe(input.text);
          expect(cell.attrs).toContain('data-ds-kind="brownlow"');
          expect(cell.inner).not.toContain('data-not-recorded');
          expect(cell.inner).not.toContain('visually-hidden');
        }
      },
    );

    it('a recorded 0 prints 0 and a missing complete count prints the dash, never 0', () => {
      const html = render();
      const textOf = (index: number) => fragments(html, seasonOf(index)).flatMap(cells)
        .map((c) => c.inner.replace(/<[^>]*>/g, ''));
      for (const text of textOf(1)) expect(text).toBe('0');
      for (const text of textOf(2)) expect(text).toBe(NOT_RECORDED);
    });
  });
});

vi.mock('@/db/queries/clubs', () => {
  const clubs: ClubIdentityFields[] = [
    { id: 11, name: 'Brisbane Bears', abbreviation: 'BB', firstSeason: 1987, lastSeason: 1996 },
    { id: 12, name: 'Brisbane Lions', abbreviation: 'BL', firstSeason: 1997, lastSeason: null },
    { id: 13, name: 'Footscray', abbreviation: 'FOO', firstSeason: 1925, lastSeason: 1996 },
    { id: 14, name: 'Western Bulldogs', abbreviation: 'WB', firstSeason: 1997, lastSeason: null },
    { id: 15, name: 'Undated FC', abbreviation: 'UFC', firstSeason: null, lastSeason: null },
  ];
  const slugs: Record<number, string> = {
    11: 'brisbane-bears',
    12: 'brisbane-lions',
    13: 'footscray',
    14: 'western-bulldogs',
    15: 'undated-fc',
  };
  return {
    getAllClubsCached: async () => [],
    getClubIdentityMap: async () => new Map(clubs.map((club) => [club.id, club])),
    getClubIdBySlugMap: async () => new Map(clubs.map((club): [string, number] => [slugs[club.id], club.id])),
  };
});

describe('StatValue (not recorded versus zero)', () => {
  it('null renders the formatStat glyph, hidden "not recorded" text and a data attribute', () => {
    const html = renderToStaticMarkup(StatValue({ value: null }));
    expect(html).toContain(NOT_RECORDED);
    expect(html).toContain('<span class="visually-hidden">not recorded</span>');
    expect(html).toContain('data-not-recorded');
  });

  it('undefined renders exactly as null does', () => {
    expect(renderToStaticMarkup(StatValue({ value: undefined })))
      .toBe(renderToStaticMarkup(StatValue({ value: null })));
  });

  it('0 renders "0" with no not-recorded marker or hidden text', () => {
    const html = renderToStaticMarkup(StatValue({ value: 0 }));
    expect(html).toBe('<span>0</span>');
    expect(html).not.toContain('data-not-recorded');
    expect(html).not.toContain('not recorded');
    expect(html).not.toContain(NOT_RECORDED);
  });

  it('a recorded value renders the formatStat text with no marker, and passes className through', () => {
    expect(renderToStaticMarkup(StatValue({ value: 1234 }))).toBe(`<span>${formatStat(1234)}</span>`);
    expect(renderToStaticMarkup(StatValue({ value: 7, className: 'ds-num' }))).toBe('<span class="ds-num">7</span>');
    expect(renderToStaticMarkup(StatValue({ value: 7, glyph: 'nr' }))).not.toContain('data-not-recorded');
  });

  it('each glyph variant shows its glyph over the same hidden text; the default is the Classic dash', () => {
    const shown = (glyph?: 'dash' | 'nr' | 'not-rec') =>
      renderToStaticMarkup(StatValue({ value: null, glyph }));
    expect(shown()).toContain(`>${NOT_RECORDED}<`);
    expect(shown('dash')).toContain(`>${NOT_RECORDED}<`);
    expect(shown('nr')).toContain('>n/r<');
    expect(shown('not-rec')).toContain('>not rec.<');
    for (const glyph of ['dash', 'nr', 'not-rec'] as const) {
      expect(shown(glyph)).toContain('<span class="visually-hidden">not recorded</span>');
      expect(shown(glyph)).toContain('data-not-recorded');
    }
  });
});

describe('formatClubIdentity and ClubIdentity (by stable club id)', () => {
  const bears: ClubIdentityFields = { id: 11, name: 'Brisbane Bears', abbreviation: 'BB', firstSeason: 1987, lastSeason: 1996 };
  const lions: ClubIdentityFields = { id: 12, name: 'Brisbane Lions', abbreviation: 'BL', firstSeason: 1997, lastSeason: null };

  it('Bears and Lions are distinct in every variant', () => {
    expect(formatClubIdentity(bears, 'name')).toBe('Brisbane Bears');
    expect(formatClubIdentity(lions, 'name')).toBe('Brisbane Lions');
    expect(formatClubIdentity(bears, 'abbrev')).not.toBe(formatClubIdentity(lions, 'abbrev'));
    expect(formatClubIdentity(bears, 'name-era')).toBe('Brisbane Bears (1987–1996)');
  });

  it('a null era year renders nothing: never "0" and never "null"', () => {
    expect(formatClubIdentity(lions, 'name-era')).toBe('Brisbane Lions (from 1997)');
    expect(formatClubIdentity({ ...lions, firstSeason: null, lastSeason: 1996 }, 'name-era')).toBe('Brisbane Lions (to 1996)');
    const undated = { ...lions, firstSeason: null, lastSeason: null };
    expect(formatClubIdentity(undated, 'name-era')).toBe('Brisbane Lions');
    for (const club of [lions, undated, { ...lions, firstSeason: null }]) {
      const text = formatClubIdentity(club, 'name-era');
      expect(text).not.toMatch(/\b0\b|null|undefined|NaN/);
    }
  });

  it('defaults to the name variant', () => {
    expect(formatClubIdentity(bears)).toBe('Brisbane Bears');
  });

  it('the component resolves by id: Bears, Lions, Footscray and Western Bulldogs stay distinct', async () => {
    const html = async (clubId: number, variant?: 'name' | 'abbrev' | 'name-era') =>
      renderToStaticMarkup(await ClubIdentity({ clubId, variant }));
    expect(await html(11)).toBe('<span>Brisbane Bears</span>');
    expect(await html(12)).toBe('<span>Brisbane Lions</span>');
    expect(await html(13)).toBe('<span>Footscray</span>');
    expect(await html(14)).toBe('<span>Western Bulldogs</span>');
    expect(await html(11, 'abbrev')).toBe('<abbr title="Brisbane Bears">BB</abbr>');
    expect(await html(12, 'name-era')).toBe('<span>Brisbane Lions (from 1997)</span>');
    expect(await html(15, 'name-era')).toBe('<span>Undated FC</span>');
  });

  it('an unknown club id renders nothing', async () => {
    expect(renderToStaticMarkup(await ClubIdentity({ clubId: 999 }))).toBe('');
  });
});

describe('RoundLabel', () => {
  it('renders the source round verbatim with no aside when AFLDB agrees or cannot say', () => {
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: 5 }))).toBe('5');
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: null }))).toBe('5');
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: 'Grand Final', matchRoundNumber: 27 }))).toBe('Grand Final');
  });

  it('adds the AFLDB round beside the source round where they differ (ISSUE-384)', () => {
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: 6 })))
      .toBe(`5 <span class="muted">(${aflDbRoundAside('5', 6)})</span>`);
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: 6 }))).toContain('AFLDB Round 6');
  });

  it('a missing source round renders the not-recorded dash, never an invented round', () => {
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: null, matchRoundNumber: 4 }))).toBe(NOT_RECORDED);
  });

  // AFLDB-ISSUE-388 P4 (plan 15.1 P4-I-2): the optional, nullable `href` links the source label only.
  it('with an href, links only the source label and keeps the aside outside the link', () => {
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: 5, href: '/matches/9' })))
      .toBe('<a href="/matches/9">5</a>');
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: 6, href: '/matches/9' })))
      .toBe(`<a href="/matches/9">5</a> <span class="muted">(${aflDbRoundAside('5', 6)})</span>`);
  });

  it('a null or absent href prints the label unlinked, exactly as before', () => {
    const plain = renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: 6 }));
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: 6, href: null }))).toBe(plain);
    expect(renderToStaticMarkup(RoundLabel({ roundRaw: '5', matchRoundNumber: 6, href: undefined }))).toBe(plain);
    expect(plain).not.toContain('<a');
  });

  it('a null label prints the not-recorded dash with no link, even when an href is given', () => {
    const html = renderToStaticMarkup(RoundLabel({ roundRaw: null, matchRoundNumber: 4, href: '/matches/9' }));
    expect(html).toBe(NOT_RECORDED);
    expect(html).not.toContain('<a');
  });
});

// ---- AFLDB-ISSUE-388 P2 S1 A1: ClubIdentity by slug, table primitives, lineage, compare store ----

describe('ClubIdentity by slug (plan I-5)', () => {
  const byId = async (clubId: number) => renderToStaticMarkup(await ClubIdentity({ clubId }));
  const bySlug = async (clubSlug: string | null, fallback: string | null, variant?: 'name' | 'abbrev' | 'name-era') =>
    renderToStaticMarkup(await ClubIdentity({ clubSlug, fallback, variant }));

  it('a known slug renders exactly what the by-id path renders', async () => {
    expect(await bySlug('brisbane-bears', 'ignored')).toBe(await byId(11));
    expect(await bySlug('brisbane-lions', null)).toBe(await byId(12));
    expect(await bySlug('footscray', null)).toBe('<span>Footscray</span>');
    expect(await bySlug('western-bulldogs', null)).toBe('<span>Western Bulldogs</span>');
    expect(await bySlug('brisbane-bears', null, 'abbrev')).toBe('<abbr title="Brisbane Bears">BB</abbr>');
    expect(await bySlug('brisbane-lions', null, 'name-era')).toBe('<span>Brisbane Lions (from 1997)</span>');
  });

  it('Bears and Lions, Footscray and Western Bulldogs stay distinct by slug', async () => {
    const rendered = await Promise.all(
      ['brisbane-bears', 'brisbane-lions', 'footscray', 'western-bulldogs'].map((slug) => bySlug(slug, null)),
    );
    expect(new Set(rendered).size).toBe(4);
  });

  it('an unknown slug renders the fallback text, never a guessed name', async () => {
    expect(await bySlug('no-such-club', 'Old Name FC')).toBe('<span>Old Name FC</span>');
    expect(await bySlug(null, 'Row Club Name')).toBe('<span>Row Club Name</span>');
  });

  it('an unknown or null slug with a null fallback renders nothing', async () => {
    expect(await bySlug('no-such-club', null)).toBe('');
    expect(await bySlug(null, null)).toBe('');
  });

  it('SPIKE: react-dom/static prerender renders a parent containing the async ClubIdentity', async () => {
    // Worker A2's parity harness depends on this: presentations with an async ClubIdentity
    // child render under `prerender` in this vitest setup (server-only stubbed).
    async function Parent() {
      await Promise.resolve();
      return createElement(
        'p',
        null,
        createElement(ClubIdentity, { clubId: 11 }),
        createElement(ClubIdentity, { clubSlug: 'footscray', fallback: null, variant: 'abbrev' }),
        createElement(ClubIdentity, { clubSlug: 'gone', fallback: 'Row Name' }),
      );
    }
    const { prelude } = await prerender(createElement(Parent));
    const reader = prelude.getReader();
    const decoder = new TextDecoder();
    let html = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
    }
    expect(html).toBe('<p><span>Brisbane Bears</span><abbr title="Footscray">FOO</abbr><span>Row Name</span></p>');
  });
});

describe('design table primitives (plan 12.1, 12.3)', () => {
  type Row = { season: number; club: string; goals: number | null; behinds: number | null; disposals: number | null; votes: string };
  const rows: Row[] = [
    { season: 2019, club: 'Richmond', goals: 0, behinds: null, disposals: 25, votes: '12' },
    { season: 2020, club: 'Richmond', goals: null, behinds: 3, disposals: 0, votes: 'Not collected' },
  ];
  const columns: DsColumn<Row>[] = [
    { key: 'season', label: 'Season', kind: 'text', render: (r) => r.season, rowHeader: true },
    { key: 'club', label: 'Club', kind: 'text', render: (r) => r.club },
    { key: 'goals', label: 'Goals', abbr: 'G', group: 'Scoring', kind: 'stat', value: (r) => r.goals },
    { key: 'behinds', label: 'Behinds', abbr: 'B', group: 'Scoring', kind: 'stat', value: (r) => r.behinds },
    { key: 'disposals', label: 'Disposals', abbr: 'D', group: 'Ball use', kind: 'stat', value: (r) => r.disposals },
    { key: 'votes', label: 'Brownlow votes', group: 'Ruck & votes', kind: 'brownlow', render: (r) => r.votes },
  ];
  const common = { columns, rows, rowKey: (r: Row) => r.season, ariaLabel: 'Season table', glyph: 'nr' as StatGlyph };

  const rowHtml = (html: string, key: number) =>
    new RegExp(`<tr[^>]*data-ds-row="${key}"[^>]*>([\\s\\S]*?)</tr>`).exec(html)![1];
  const cellHtml = (row: string, key: string) =>
    new RegExp(`<(td|th)\\b[^>]*data-ds-col="${key}"[^>]*>([\\s\\S]*?)</\\1>`).exec(row)![2];

  it('NotRecordedKey names the same visible glyph StatValue shows, and carries no not-recorded marker', () => {
    for (const glyph of ['dash', 'nr', 'not-rec'] as const) {
      const shown = /aria-hidden="true">([^<]*)</.exec(renderToStaticMarkup(StatValue({ value: null, glyph })))![1];
      const key = renderToStaticMarkup(NotRecordedKey({ glyph }));
      expect(key).toContain(`<span class="ds-nr-key-glyph">${shown}</span> means not recorded`);
      expect(key).not.toContain('data-not-recorded');
    }
  });

  it('DsStatTable is a focusable named scroll region; stat cells use StatValue, 0 prints 0', () => {
    const html = renderToStaticMarkup(DsStatTable(common));
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Season table"');
    expect(html).toContain('data-ds-scroll=""');
    expect(html).toContain('data-ds-nr-key');
    const r2019 = rowHtml(html, 2019);
    expect(cellHtml(r2019, 'goals')).toBe('<span>0</span>');
    expect(cellHtml(r2019, 'behinds')).toContain('data-not-recorded');
    expect(cellHtml(r2019, 'behinds')).toContain('>n/r<');
    expect(cellHtml(r2019, 'behinds')).toContain('<span class="visually-hidden">not recorded</span>');
    const r2020 = rowHtml(html, 2020);
    expect(cellHtml(r2020, 'disposals')).toBe('<span>0</span>');
    expect(cellHtml(r2020, 'goals')).toContain('data-not-recorded');
    expect(cellHtml(r2020, 'season')).toBe('2020');
    expect((html.match(/data-ds-row="/g) ?? []).length).toBe(2);
  });

  it('a table note sits outside the scroll region as a figcaption, so a wide table can never clip it (P2-F001)', () => {
    const note = 'Each pick number belongs to its own draft.';
    const html = renderToStaticMarkup(DsStatTable({ ...common, caption: note }));
    expect(html).not.toContain('<caption');
    expect(html.split(note).length - 1).toBe(1);
    expect(html).toContain(`<figure class="ds-table-figure"><figcaption class="ds-table-note">${note}</figcaption><div class="ds-table-scroll"`);
    expect(html.indexOf(note)).toBeLessThan(html.indexOf('data-ds-scroll'));
    const bare = renderToStaticMarkup(DsStatTable(common));
    expect(bare).not.toContain('<figure');
    expect(bare).not.toContain('figcaption');
  });

  it('a Brownlow cell prints its text verbatim and never goes through StatValue', () => {
    const html = renderToStaticMarkup(DsStatTable(common));
    expect(cellHtml(rowHtml(html, 2019), 'votes')).toBe('12');
    const none = cellHtml(rowHtml(html, 2020), 'votes');
    expect(none).toBe('Not collected');
    expect(none).not.toContain('data-not-recorded');
    expect(none).not.toContain('visually-hidden');
    expect(html).toContain('data-ds-kind="brownlow"');
  });

  describe('a nullable non-number statistic through Classic\'s formatter (P3 review 3.3, R7-388-04)', () => {
    type PRow = { id: number; percentage: string | null; winPct: number | null };
    const pRows: PRow[] = [
      { id: 1, percentage: null, winPct: null },
      { id: 2, percentage: '0.0', winPct: 0 },
      { id: 3, percentage: '112.34', winPct: 61.25 },
    ];
    const pColumns: DsColumn<PRow>[] = [
      { key: 'id', label: 'Id', kind: 'text', render: (r) => r.id, rowHeader: true },
      { key: 'percentage', label: '%', kind: 'stat', source: (r) => r.percentage, format: formatPercentage },
      { key: 'winPct', label: 'Win %', kind: 'stat', source: (r) => r.winPct, format: formatPercentage },
    ];
    const table = renderToStaticMarkup(DsStatTable({
      columns: pColumns, rows: pRows, rowKey: (r: PRow) => r.id, ariaLabel: 'Percentages', glyph: 'nr',
    }));

    it('a null source is not recorded (glyph, hidden text, data attribute), for a string and a number source', () => {
      for (const key of ['percentage', 'winPct']) {
        const cell = cellHtml(rowHtml(table, 1), key);
        expect(cell, key).toContain('data-not-recorded');
        expect(cell, key).toContain('>n/r<');
        expect(cell, key).toContain('<span class="visually-hidden">not recorded</span>');
      }
    });

    it("'0.0' and 0 are recorded and print Classic's text, never the glyph (the null test precedes any conversion)", () => {
      const row = rowHtml(table, 2);
      expect(cellHtml(row, 'percentage')).toBe('<span>0.0</span>');
      expect(cellHtml(row, 'winPct')).toBe('<span>0.0</span>');
      expect(row).not.toContain('data-not-recorded');
      // Number(null) is 0: converting before the null test would have printed a recorded-looking '0.0' for null.
      expect(Number(null).toFixed(1)).toBe('0.0');
    });

    it("a recorded value prints exactly what Classic's formatter returns, and the cell is a stat cell", () => {
      const row = rowHtml(table, 3);
      expect(cellHtml(row, 'percentage')).toBe(`<span>${formatPercentage('112.34')}</span>`);
      expect(cellHtml(row, 'winPct')).toBe(`<span>${formatPercentage(61.25)}</span>`);
      expect(table).toContain('data-ds-kind="stat"');
      expect(table).not.toContain('data-ds-kind="stat-text"');
    });

    it('FormattedStatValue: undefined is not recorded; the no-glyph text is the Classic dash', () => {
      const html = renderToStaticMarkup(FormattedStatValue({ source: undefined, format: formatPercentage }));
      expect(html).toContain('data-not-recorded');
      expect(html).toContain(`aria-hidden="true">${NOT_RECORDED}<`);
      expect(renderToStaticMarkup(FormattedStatValue({ source: 0, format: formatPercentage }))).toBe('<span>0.0</span>');
    });
  });

  it('PinnedColumnTable: pinned row header, and the group colspans plus spanning cells equal the column count', () => {
    const html = renderToStaticMarkup(PinnedColumnTable(common));
    const body = rowHtml(html, 2019);
    expect(body).toMatch(/<th scope="row"[^>]*data-ds-pin=""[^>]*data-ds-col="season"|<th scope="row"[^>]*data-ds-col="season"[^>]*data-ds-pin=""/);
    expect((html.match(/data-ds-pin=/g) ?? []).length).toBe(1 + rows.length); // the head cell + one pinned cell per body row
    expect(html).toContain('ds-pinned-table');
    const head = /<thead>([\s\S]*?)<\/thead>/.exec(html)![1];
    const groupRow = /<tr>([\s\S]*?)<\/tr>/.exec(head)![1];
    const groupSpans = [...groupRow.matchAll(/<th scope="colgroup" colSpan="(\d+)"/g)].map((m) => Number(m[1]));
    expect(groupSpans).toEqual([2, 1, 1]);
    const spanning = (groupRow.match(/rowSpan="2"/g) ?? []).length;
    expect(groupSpans.reduce((a, b) => a + b, 0) + spanning).toBe(columns.length);
    expect(groupRow).toContain('data-ds-group-head="Scoring"');
    const bodyHeads = [...html.matchAll(/<th scope="row"/g)].length;
    expect(bodyHeads).toBe(rows.length);
  });

  it('StatGroupSwitcher: no client JS, one table, first radio checked, a unique name per instance', () => {
    const html = renderToStaticMarkup(StatGroupSwitcher({ ...common, id: 'a' }));
    expect(html).toContain('data-ds-groups=""');
    const radios = [...html.matchAll(/<input[^>]*type="radio"[^>]*>/g)].map((m) => m[0]);
    expect(radios).toHaveLength(3);
    expect(radios.map((r) => /value="([^"]*)"/.exec(r)![1])).toEqual(['Scoring', 'Ball use', 'Ruck & votes'].map((g) => g.replace('&', '&amp;')));
    expect(radios.map((r) => r.includes('checked=""'))).toEqual([true, false, false]);
    expect(new Set(radios.map((r) => /name="([^"]*)"/.exec(r)![1])).size).toBe(1);
    expect(html.match(/<table\b/g)).toHaveLength(1);
    expect(html).not.toContain('<script');
    const other = renderToStaticMarkup(StatGroupSwitcher({ ...common, id: 'b' }));
    expect(/name="([^"]*)"/.exec(other)![1]).not.toBe(/name="([^"]*)"/.exec(html)![1]);
    expect((html.match(/data-ds-group-caption="/g) ?? []).length).toBe(3);
  });

  it('StatGroupSwitcher: Season and Club carry no group, every stat column sits in exactly one group', () => {
    const html = renderToStaticMarkup(StatGroupSwitcher({ ...common, id: 'a' }));
    const groupsByColumn = new Map<string, Set<string>>();
    for (const m of html.matchAll(/<(?:td|th)\b[^>]*>/g)) {
      const col = /data-ds-(?:col|head)="([^"]*)"/.exec(m[0])?.[1];
      if (col === undefined) continue;
      const group = /data-ds-group-of="([^"]*)"/.exec(m[0])?.[1];
      const set = groupsByColumn.get(col) ?? new Set<string>();
      if (group !== undefined) set.add(group);
      groupsByColumn.set(col, set);
    }
    expect([...groupsByColumn.get('season')!]).toEqual([]);
    expect([...groupsByColumn.get('club')!]).toEqual([]);
    for (const column of columns.filter((c) => c.kind === 'stat')) {
      expect([...groupsByColumn.get(column.key)!], column.key).toEqual([column.group]);
    }
    // The Brownlow column is grouped too, and never rendered through StatValue.
    const votes = cellHtml(rowHtml(html, 2020), 'votes');
    expect(votes).toBe('Not collected');
  });

  it('SeasonCards: one card per row, both variants present, null shows "not rec." with hidden text, 0 prints 0, ids unique', () => {
    const html = renderToStaticMarkup(SeasonCards({ ...common, glyph: 'not-rec', id: 'sc' }));
    const cardsAt = html.indexOf('data-ds-variant="cards"');
    const tableAt = html.indexOf('data-ds-variant="table"');
    expect(tableAt).toBeGreaterThanOrEqual(0);
    expect(cardsAt).toBeGreaterThan(tableAt);
    const tableHtml = html.slice(tableAt, cardsAt);
    const cardsHtml = html.slice(cardsAt);
    expect((cardsHtml.match(/<article\b/g) ?? []).length).toBe(rows.length);
    expect(cardsHtml).toContain('<dl class="ds-card-pairs">');
    for (const part of [tableHtml, cardsHtml]) {
      // goals 2020 and behinds 2019 are null; nothing else is.
      expect((part.match(/data-not-recorded/g) ?? []).length).toBe(2);
      expect((part.match(/aria-hidden="true">not rec\.</g) ?? []).length).toBe(2);
      expect((part.match(/<span class="visually-hidden">not recorded<\/span>/g) ?? []).length).toBe(2);
      expect(part).toContain('<span>0</span>');
      expect(part).toContain('data-ds-nr-key');
    }
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    const card2020 = /<article[^>]*data-ds-row="2020"[^>]*>([\s\S]*?)<\/article>/.exec(cardsHtml)![1];
    expect(card2020).toMatch(/<dd[^>]*data-ds-col="disposals"[^>]*><span>0<\/span><\/dd>/);
    expect(card2020).toMatch(/<dd[^>]*data-ds-col="votes"[^>]*>Not collected<\/dd>/);
  });
});

describe('buildClubLineage and LineageStrip (plan I-8, 12.2)', () => {
  const club = (
    id: number,
    slug: string,
    name: string,
    firstSeason: number | null,
    lastSeason: number | null,
    currentIdentityId: number,
    succession: string,
    successorRelation: string | null = null,
    successorSlug: string | null = null,
  ): LineageClub => ({
    id, slug, name, firstSeason, lastSeason, currentIdentityId, succession, successorRelation, successorSlug,
  });
  const clubs: LineageClub[] = [
    club(2, 'brisbane-bears', 'Brisbane Bears', 1987, 1996, 2, 'merged', 'merged_into', 'brisbane-lions'),
    club(3, 'brisbane-lions', 'Brisbane Lions', 1997, 2026, 3, 'current'),
    club(7, 'fitzroy', 'Fitzroy', 1897, 1996, 7, 'merged', 'merged_into', 'brisbane-lions'),
    club(8, 'footscray', 'Footscray', 1925, 1996, 24, 'renamed'),
    club(14, 'kangaroos', 'Kangaroos', 1999, 2007, 16, 'renamed'),
    club(16, 'north-melbourne', 'North Melbourne', 1925, 2026, 16, 'current'),
    club(19, 'south-melbourne', 'South Melbourne', 1897, 1981, 21, 'relocated'),
    club(21, 'sydney', 'Sydney', 1982, 2026, 21, 'current'),
    club(22, 'university', 'University', 1908, 1914, 22, 'defunct', 'folded', null),
    club(24, 'western-bulldogs', 'Western Bulldogs', 1997, 2026, 24, 'current'),
  ];
  const trail = (id: number, source: readonly LineageClub[] = clubs) =>
    buildClubLineage(source, id).map((step) => `${step.clubSlug}:${step.kind}`);

  it('Bears and Fitzroy lead to Lions, the same list from any of the three', () => {
    const expected = ['fitzroy:merger', 'brisbane-bears:merger', 'brisbane-lions:current'];
    expect(trail(2)).toEqual(expected);
    expect(trail(3)).toEqual(expected);
    expect(trail(7)).toEqual(expected);
    const fromBears = buildClubLineage(clubs, 2);
    expect(fromBears.map((s) => s.subject)).toEqual([false, true, false]);
    expect(fromBears.map((s) => s.current)).toEqual([false, false, true]);
    expect(fromBears.map((s) => s.clubId)).toEqual([7, 2, 3]);
  });

  it('Footscray renames to Western Bulldogs; the two stay distinct ids and never join Bears or Lions', () => {
    expect(trail(8)).toEqual(['footscray:rename', 'western-bulldogs:current']);
    expect(trail(24)).toEqual(['footscray:rename', 'western-bulldogs:current']);
    expect(trail(8).join()).not.toContain('brisbane');
    expect(trail(2).join()).not.toContain('bulldogs');
  });

  it('South Melbourne relocates to Sydney, which is its own current identity', () => {
    expect(trail(19)).toEqual(['south-melbourne:relocation', 'sydney:current']);
    expect(trail(21)).toEqual(['south-melbourne:relocation', 'sydney:current']);
  });

  it('Kangaroos is an interim name inside North Melbourne, never a successor: current stays last', () => {
    expect(trail(14)).toEqual(['kangaroos:interim', 'north-melbourne:current']);
    expect(trail(16)).toEqual(['kangaroos:interim', 'north-melbourne:current']);
  });

  it('University has no successor: a single step that says it folded, and no lineage to show', () => {
    const steps = buildClubLineage(clubs, 22);
    expect(steps.map((s) => `${s.clubSlug}:${s.kind}`)).toEqual(['university:defunct']);
    expect(hasClubLineage(steps)).toBe(false);
    expect(renderToStaticMarkup(LineageStrip({ steps }))).toBe('');
  });

  it('an unknown club is an empty lineage', () => {
    expect(buildClubLineage(clubs, 999)).toEqual([]);
  });

  it('a successorSlug that is not a club that is its own current identity omits the link', () => {
    // 'footscray' is an identity whose current identity is another club; 'no-such-club' is no club.
    for (const successorSlug of ['footscray', 'no-such-club']) {
      const orphan = club(30, 'orphan', 'Orphan', 1900, 1910, 30, 'merged', 'merged_into', successorSlug);
      expect(trail(30, [...clubs, orphan])).toEqual(['orphan:merger']);
    }
  });

  it('null years stay null and sort last among earlier names', () => {
    const undated = club(31, 'undated', 'Undated', null, null, 24, 'renamed');
    const steps = buildClubLineage([...clubs, undated], 24);
    expect(steps.map((s) => s.clubSlug)).toEqual(['footscray', 'undated', 'western-bulldogs']);
    expect(steps[1].firstSeason).toBeNull();
    expect(steps[1].lastSeason).toBeNull();
  });

  it('LineageStrip: ordered trail, a text label per kind, the subject marked, null years render nothing', () => {
    const html = renderToStaticMarkup(LineageStrip({ steps: buildClubLineage(clubs, 2) }));
    const at = (text: string) => html.indexOf(text);
    expect(at('Fitzroy')).toBeGreaterThanOrEqual(0);
    expect(at('Fitzroy')).toBeLessThan(at('Brisbane Bears'));
    expect(at('Brisbane Bears')).toBeLessThan(at('Brisbane Lions'));
    expect(html).toContain('<span class="ds-lineage-kind">merged</span>');
    expect(html).toContain('<span class="ds-lineage-kind">current</span>');
    expect(html).toContain('<span class="ds-lineage-era">1987–1996</span>');
    expect(html).toContain('<span class="ds-lineage-era">1897–1996</span>');
    expect(html).toContain('<span class="ds-lineage-era">1997–2026</span>');
    expect((html.match(/aria-current="true"/g) ?? []).length).toBe(1);
    expect(/<li[^>]*aria-current="true"[^>]*>[\s\S]*?Brisbane Bears/.test(html)).toBe(true);

    const withNulls = renderToStaticMarkup(
      LineageStrip({
        steps: [
          { clubId: 1, clubSlug: 'a', name: 'Alpha', firstSeason: null, lastSeason: null, kind: 'rename', current: false, subject: false },
          { clubId: 2, clubSlug: 'b', name: 'Beta', firstSeason: null, lastSeason: 1996, kind: 'rename', current: false, subject: false },
          { clubId: 3, clubSlug: 'c', name: 'Gamma', firstSeason: 1997, lastSeason: null, kind: 'current', current: true, subject: true },
        ],
      }),
    );
    expect(withNulls.match(/ds-lineage-era/g)).toHaveLength(2);
    expect(withNulls).toContain('<span class="ds-lineage-era">to 1996</span>');
    expect(withNulls).toContain('<span class="ds-lineage-era">from 1997</span>');
    expect(withNulls).not.toMatch(/\b0\b|null|undefined|NaN/);
  });
});

describe('compare store (plan I-9, 12.2)', () => {
  function stubBrowser(initial?: string) {
    const store = new Map<string, string>();
    if (initial !== undefined) store.set(COMPARE_TRAY_STORAGE_KEY, initial);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key),
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    return store;
  }
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps the tray key and the numeric-ids-only, at-most-two contract of parseCompareTray', () => {
    expect(COMPARE_TRAY_STORAGE_KEY).toBe('afldb-compare');
    expect(compareIdsAfterAdd([], 5)).toEqual([5]);
    expect(compareIdsAfterAdd([5], 7)).toEqual([5, 7]);
  });

  it('adding a third id drops the OLDER one', () => {
    expect(compareIdsAfterAdd([5, 7], 9)).toEqual([7, 9]);
    expect(compareIdsAfterAdd([7, 9], 5)).toEqual([9, 5]);
  });

  it('an id already in the tray stays where it is; non-numeric or non-canonical values change nothing', () => {
    expect(compareIdsAfterAdd([5, 7], 5)).toEqual([5, 7]);
    for (const bad of ['5', 'abc', 0, -3, 1.5, NaN, null, undefined, {}, 2_147_483_648]) {
      expect(compareIdsAfterAdd([5], bad), String(bad)).toEqual([5]);
    }
  });

  it('addToCompare writes the shared key, parses back through parseCompareTray, and notifies subscribers', () => {
    const store = stubBrowser();
    const listener = vi.fn();
    const unsubscribe = subscribeCompare(listener);
    expect(getCompareSnapshot()).toBeNull();
    expect(addToCompare(5)).toEqual([5]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(addToCompare(7)).toEqual([5, 7]);
    expect(addToCompare(9)).toEqual([7, 9]);
    expect(store.get(COMPARE_TRAY_STORAGE_KEY)).toBe('[7,9]');
    expect(parseCompareTray(getCompareSnapshot())).toEqual([7, 9]);
    expect(listener).toHaveBeenCalledTimes(3);
    clearCompare();
    expect(store.has(COMPARE_TRAY_STORAGE_KEY)).toBe(false);
    expect(listener).toHaveBeenCalledTimes(4);
    unsubscribe();
    addToCompare(1);
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it('ISSUE-403: the tray is not drawn on /aflw and /aflw/*, is drawn on AFL pages, and drawing never clears the stored selection', async () => {
    const store = stubBrowser('[3,4]');
    async function trayAt(pathname: string): Promise<string> {
      vi.resetModules();
      vi.doMock('next/navigation', () => ({ usePathname: () => pathname }));
      const { CompareTray } = await import('@/components/site-design/stats-desk/CompareTray');
      const { renderToStaticMarkup: render } = await import('react-dom/server');
      const { createElement: create } = await import('react');
      return render(create(CompareTray));
    }
    try {
      for (const aflwPath of ['/aflw', '/aflw/seasons', '/aflw/matches/2017-gf-brl-ade', '/aflw/players/x']) {
        expect(await trayAt(aflwPath), aflwPath).toBe('');
      }
      for (const aflPath of ['/', '/players/12', '/aflwish', '/seasons', '/grid-solver']) {
        expect(await trayAt(aflPath), aflPath).toContain('data-ds-compare-tray');
      }
      // The selection is untouched, so it is still there when the reader returns to an AFL page.
      expect(store.get(COMPARE_TRAY_STORAGE_KEY)).toBe('[3,4]');
    } finally {
      vi.doUnmock('next/navigation');
      vi.resetModules();
    }
  });

  it('a stored garbage value is replaced, not merged; the server snapshot never reads storage', () => {
    const store = stubBrowser('not json');
    expect(addToCompare(3)).toEqual([3]);
    expect(store.get(COMPARE_TRAY_STORAGE_KEY)).toBe('[3]');
    expect(getCompareServerSnapshot()).toBeNull();
  });
});

describe('aflwClubLabel (ISSUE-400: a missing AFLW club name never prints "null" and never invents a club)', () => {
  it('returns the trimmed name when there is one', () => {
    expect(aflwClubLabel('Brisbane', 'home')).toBe('Brisbane');
    expect(aflwClubLabel('  Kuwarna  ', 'away')).toBe('Kuwarna');
  });

  it('names only the side when the name is null, undefined, empty or blank', () => {
    for (const missing of [null, undefined, '', '   ', '\t\n']) {
      expect(aflwClubLabel(missing, 'home')).toBe('Home team');
      expect(aflwClubLabel(missing, 'away')).toBe('Away team');
    }
  });

  it('builds a match title from each side, and never emits the words null or undefined', () => {
    expect(aflwMatchTitle({ homeClubName: null, awayClubName: 'Brisbane' })).toBe('Home team v Brisbane');
    expect(aflwMatchTitle({ homeClubName: 'Essendon', awayClubName: undefined })).toBe('Essendon v Away team');
    expect(aflwMatchTitle({ homeClubName: null, awayClubName: null })).toBe('Home team v Away team');
    expect(aflwMatchTitle({ homeClubName: null, awayClubName: null })).not.toMatch(/null|undefined/);
  });

  it('labels a scoring event by its own name, else by the side its team CODE belongs to, else generically', () => {
    expect(aflwEventClubLabel('Brisbane', 'brl', 'brl', 'ade')).toBe('Brisbane');
    expect(aflwEventClubLabel(null, 'brl', 'brl', 'ade')).toBe('Home team');
    expect(aflwEventClubLabel(' ', 'ade', 'brl', 'ade')).toBe('Away team');
    expect(aflwEventClubLabel(null, 'zzz', 'brl', 'ade')).toBe('Club');
  });
});

describe('aflwPremierPlaceholder (ISSUE-403: an unfinished season is not "No premiership awarded")', () => {
  it('keys on the season status, never the calendar', () => {
    expect(aflwPremierPlaceholder({ hasGrandFinal: false, status: 'in_progress' })).toBe('Not yet decided');
    // A scheduled Grand Final that has no premier yet is also undecided, not an unresolved dash.
    expect(aflwPremierPlaceholder({ hasGrandFinal: true, status: 'in_progress' })).toBe('Not yet decided');
  });

  it('keeps "No premiership awarded" for a complete season that held no Grand Final (e.g. 2020)', () => {
    expect(aflwPremierPlaceholder({ hasGrandFinal: false, status: 'complete' })).toBe('No premiership awarded');
  });

  it('keeps the dash for a complete season whose Grand Final left no resolved premier', () => {
    expect(aflwPremierPlaceholder({ hasGrandFinal: true, status: 'complete' })).toBe('—');
  });
});
