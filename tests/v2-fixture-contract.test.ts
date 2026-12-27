/**
 * AFLDB V2 Stage 3 — the AFL API fixture identity contract (AFLDB-ISSUE-229 safe surrounding
 * contracts; packages/acquisition/src/fixture-contract.ts). No database, no network.
 *
 * ISSUE-229 stays OPEN (issues.md:42056-42057: B2, the first authentic 2027 pre-match season feed,
 * is required before the writer is wired or applied). These tests prove ONLY the status routing,
 * projection preconditions and collision refusals; they do not and cannot prove a fixture write.
 *
 * DATA. Real inputs are committed files: the byte-exact SCHEDULED (04-) and UNCONFIRMED_TEAMS (05-)
 * season-feed slices, the whole retained 2026 season feed, and data/reference/afl-api-identities.json.
 * Every case labelled SYNTHETIC mutates a deep copy of one of those records (or invents an
 * unobserved status string) to exercise a refusal; none of it is provider evidence, and no
 * POSTPONED / CANCELLED / ABANDONED / TBC payload has ever been observed.
 */
import { createHash } from 'node:crypto';
import { existsSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  classifyAflApiFixtureStatus,
  detectAflApiFixtureCollisions,
  evaluateAflApiFixtureLifecycle,
  evaluateAflApiFixtureProjection,
  parseAcknowledgedUnobservedStatuses,
  parseSourceFamilyRegistry,
  stageAflApiFixtureFeed,
  type AflApiFixtureContractContext,
  type AflApiFixtureRefusalCode,
} from '@afldb/acquisition';
import { parseAflApiIdentities } from '@/lib/acquisition/afl-api-bundle';
import { AFL_API_RESCHEDULED_PREMATCH_LABEL, hasAflApiRescheduledLabel } from '../packages/acquisition/src/fixture-contract';

import {
  describeIsolated, feedNotProved, feedRefusals, isolatedRecords, massUnknownValues, needsAttention, printable, reportedStatusCounts, unexplainedGone,
} from '../src/lib/acquisition/afl-api-fixture-writer';
import {
  EXIT_NEEDS_REVIEW, describeOutcome, describeStage, fixtureScheduleExitStatus, parseFixtureScheduleArgs, runFixtureScheduleCli, stageFixtureSnapshot,
} from '../tools/current-season/settle-afl-api-fixture-schedule';

const root = join(__dirname, '..');
const readJson = (...parts: string[]): unknown => JSON.parse(readFileSync(join(root, ...parts), 'utf8'));

const ctx: AflApiFixtureContractContext = {
  registry: parseSourceFamilyRegistry(readJson('data', 'reference', 'source-families.json')),
  identities: parseAflApiIdentities(readJson('data', 'reference', 'afl-api-identities.json')),
};

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- raw provider JSON under mutation
const scheduled = readJson('tests', 'fixtures', 'afl_api', 'match', '04-season-feed-scheduled.raw-slice.json') as Json;
const unconfirmed = readJson('tests', 'fixtures', 'afl_api', 'match', '05-season-feed-unconfirmed-teams.raw-slice.json') as Json;
const seasonFeed = (readJson('tests', 'fixtures', 'afl_api', 'seasons', '00-season-matches-2026.raw.json') as { matches: Json[] }).matches;
// AFLDB-ISSUE-229 B2: byte-exact records of the first authentic 2027 season feed (retained snapshot
// afl-api-2027-2026-11-01-012026, feed sha256 21fd12e7...c84d). Every 2027 PLACEHOLDER test below
// uses these real records; each case labelled SYNTHETIC mutates a deep copy.
const placeholderRealClubs = readJson('tests', 'fixtures', 'afl_api', 'match', '06-season-feed-placeholder-real-clubs.raw-slice.json') as Json;
const placeholderLabels = readJson('tests', 'fixtures', 'afl_api', 'match', '07-season-feed-placeholder-labels.raw-slice.json') as Json;
const placeholderGrandFinal = readJson('tests', 'fixtures', 'afl_api', 'match', '08-season-feed-placeholder-grand-final.raw-slice.json') as Json;
const seasonFeed2027 = (readJson('tests', 'fixtures', 'afl_api', 'seasons', '01-season-matches-2027.raw.json') as { matches: Json[] }).matches;
// AFLDB-ISSUE-411 D-411-5: one real record of the public 2025 season feed (GET /afl/v2/matches?competitionId=1&
// compSeasonId=73, 24 Dec 2026, feed sha256 a78a9268...0f51), re-serialised with JSON.stringify(record, null, 2), so it
// is the provider's record but not a byte-exact slice. Brisbane v Geelong, postponed from Opening Round by Cyclone
// Alfred and played in Round 3, carries `metadata.prematch_label` "Rescheduled Match".
const rescheduled2025 = readJson('tests', 'fixtures', 'afl_api', 'match', '09-season-feed-2025-rescheduled-match.record.json') as Json;

/** SYNTHETIC mutation helper: a deep copy of a real record with `mutate` applied. */
function mutated(base: Json, mutate: (copy: Json) => void): Json {
  const copy = JSON.parse(JSON.stringify(base)) as Json;
  mutate(copy);
  return copy;
}

function refusalCodes(record: unknown): AflApiFixtureRefusalCode[] {
  const result = evaluateAflApiFixtureProjection(record, ctx);
  if (result.ok) throw new Error('expected a refusal, got a projection');
  return result.refusals.map((r) => r.code);
}

describe('classifyAflApiFixtureStatus (D-229-1 revised, D-229-3)', () => {
  it('routes the observed statuses: CONCLUDED, and SCHEDULED / UNCONFIRMED_TEAMS both to fixture status scheduled', () => {
    expect(classifyAflApiFixtureStatus('CONCLUDED')).toEqual({ kind: 'concluded' });
    expect(classifyAflApiFixtureStatus('SCHEDULED')).toEqual({ kind: 'scheduled', fixtureStatus: 'scheduled', confirmation: 'confirmed', observedStatus: 'SCHEDULED' });
    expect(classifyAflApiFixtureStatus('UNCONFIRMED_TEAMS')).toEqual({ kind: 'scheduled', fixtureStatus: 'scheduled', confirmation: 'confirmed', observedStatus: 'UNCONFIRMED_TEAMS' });
  });

  it('routes PLACEHOLDER (observed in the 2027 feed) to an UNCONFIRMED scheduled fixture: never a result, cancellation or void (ISSUE-229 B2)', () => {
    expect(classifyAflApiFixtureStatus('PLACEHOLDER')).toEqual({ kind: 'scheduled', fixtureStatus: 'scheduled', confirmation: 'unconfirmed', observedStatus: 'PLACEHOLDER' });
  });

  it('defers the in-play statuses the existing code already recognises (never projected)', () => {
    expect(classifyAflApiFixtureStatus('LIVE')).toEqual({ kind: 'defer', observedStatus: 'LIVE' });
    expect(classifyAflApiFixtureStatus('POSTGAME')).toEqual({ kind: 'defer', observedStatus: 'POSTGAME' });
  });

  it.each([
    'POSTPONED', 'CANCELLED', 'ABANDONED', 'TBC', 'VOID', 'CANCELED', 'PRE_MATCH', '',
    'scheduled', 'Concluded', ' SCHEDULED', 'SCHEDULED ', 'UNCONFIRMED_TEAM',
  ])('SYNTHETIC unobserved status %j refuses status_unsupported, verbatim, never cancelled or void', (status) => {
    expect(classifyAflApiFixtureStatus(status)).toEqual({ kind: 'refuse', code: 'status_unsupported', observedStatus: status });
  });
});

describe('evaluateAflApiFixtureProjection (D-229-5, D-229-7, D-229-8a)', () => {
  it('projects the real SCHEDULED Grand Final slice to a fixtures-only scheduled projection', () => {
    const result = evaluateAflApiFixtureProjection(scheduled, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.projection).toEqual({
      identity: { sourceKey: 'afl_api', sourceRecordId: 'CD_M20260142901' },
      target: 'fixtures',
      observationSpine: false,
      fixtureStatus: 'scheduled',
      confirmation: 'confirmed',
      providerStatus: 'SCHEDULED',
      season: 2026,
      round: { roundCode: 'GF', roundNumber: null, roundType: 'grand_final', isFinal: true },
      // 2026-09-26T04:30:00Z in Australia/Melbourne (AEST, +10:00; DST begins 4 October).
      matchDate: '2026-09-26',
      matchTime: '14:30',
      venueProviderId: 'CD_V40',
      venueLegacyName: 'M.C.G.',
      venueIsPlaceholder: false,
      venueTimezone: 'Australia/Melbourne',
      homeTeamProviderId: 'CD_T60',
      homeClubHist: 'Fremantle',
      homePlaceholderLabel: null,
      awayTeamProviderId: 'CD_T20',
      awayClubHist: 'Brisbane Lions',
      awayPlaceholderLabel: null,
      providerRescheduled: false,
    });
  });

  it('projects the real UNCONFIRMED_TEAMS slice to the same fixture status, keeping the provider status', () => {
    const result = evaluateAflApiFixtureProjection(unconfirmed, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.projection.fixtureStatus).toBe('scheduled');
    expect(result.projection.providerStatus).toBe('UNCONFIRMED_TEAMS');
    expect(result.projection.identity).toEqual({ sourceKey: 'afl_api', sourceRecordId: 'CD_M20260142901' });
    expect(result.projection.observationSpine).toBe(false);
  });

  it('keeps the durable identity on the provider id, not on any mint of this module (D-229-7)', () => {
    const result = evaluateAflApiFixtureProjection(mutated(scheduled, (r) => { r.providerId = 'CD_M20269999999'; }), ctx);
    expect(result.ok && result.projection.identity.sourceRecordId).toBe('CD_M20269999999');
    expect(JSON.stringify(result)).not.toContain('fixture_key');
  });

  it('leaves a CONCLUDED record to the match path and refuses it (D-229-1)', () => {
    const concluded = seasonFeed.find((m) => m.status === 'CONCLUDED');
    expect(refusalCodes(concluded)).toEqual(['status_not_pre_match']);
  });

  it('SYNTHETIC: LIVE and POSTGAME are deferred, with no other check applied', () => {
    expect(refusalCodes(mutated(scheduled, (r) => { r.status = 'LIVE'; }))).toEqual(['status_deferred']);
    expect(refusalCodes(mutated(scheduled, (r) => { r.status = 'POSTGAME'; }))).toEqual(['status_deferred']);
  });

  it('SYNTHETIC: POSTPONED / CANCELLED / ABANDONED / TBC are unsupported and nothing is projected (D-229-3)', () => {
    for (const status of ['POSTPONED', 'CANCELLED', 'ABANDONED', 'TBC']) {
      const result = evaluateAflApiFixtureProjection(mutated(scheduled, (r) => { r.status = status; }), ctx);
      expect(result).toMatchObject({ ok: false, refusals: [{ code: 'status_unsupported' }] });
      expect(JSON.stringify(result)).toContain(status);
      expect(JSON.stringify(result)).not.toMatch(/"fixtureStatus":"(cancelled|void)"/);
    }
  });

  // One case per refusal code. SYNTHETIC mutations of the real SCHEDULED slice.
  const cases: ReadonlyArray<{ code: AflApiFixtureRefusalCode; build: () => unknown; label: string }> = [
    { code: 'record_invalid', label: 'null entry', build: () => null },
    { code: 'record_invalid', label: 'array entry', build: () => [] },
    { code: 'provider_id_missing', label: 'no providerId', build: () => mutated(scheduled, (r) => { delete r.providerId; }) },
    { code: 'status_unsupported', label: 'status missing', build: () => mutated(scheduled, (r) => { delete r.status; }) },
    { code: 'status_unsupported', label: 'status POSTPONED', build: () => mutated(scheduled, (r) => { r.status = 'POSTPONED'; }) },
    { code: 'status_deferred', label: 'status LIVE', build: () => mutated(scheduled, (r) => { r.status = 'LIVE'; }) },
    { code: 'status_not_pre_match', label: 'status CONCLUDED', build: () => mutated(scheduled, (r) => { r.status = 'CONCLUDED'; }) },
    {
      code: 'prematch_score_present', label: 'home.score present on SCHEDULED (D-229-2)',
      build: () => mutated(scheduled, (r) => { r.home.score = { goals: 0, behinds: 0, totalScore: 0 }; }),
    },
    {
      code: 'prematch_score_present', label: 'away.score present on UNCONFIRMED_TEAMS (D-229-2)',
      build: () => mutated(unconfirmed, (r) => { r.away.score = { goals: 1, behinds: 1, totalScore: 7 }; }),
    },
    { code: 'season_unresolved', label: 'undeclared compSeason', build: () => mutated(scheduled, (r) => { r.compSeason.providerId = 'CD_S1999001'; }) },
    { code: 'round_untranslatable', label: 'round number outside the declared table', build: () => mutated(scheduled, (r) => { r.round.roundNumber = 99; }) },
    { code: 'round_untranslatable', label: 'renamed round (vocabulary drift)', build: () => mutated(scheduled, (r) => { r.round.name = 'Great Final'; }) },
    { code: 'round_untranslatable', label: 'round block missing', build: () => mutated(scheduled, (r) => { delete r.round; }) },
    { code: 'team_unmapped', label: 'unknown home team', build: () => mutated(scheduled, (r) => { r.home.team.providerId = 'CD_T9999'; }) },
    { code: 'team_unmapped', label: 'away team missing', build: () => mutated(scheduled, (r) => { delete r.away.team; }) },
    { code: 'clubs_identical', label: 'both sides the same club', build: () => mutated(scheduled, (r) => { r.away.team.providerId = r.home.team.providerId; }) },
    {
      code: 'placeholder_in_confirmed_fixture', label: 'a declared placeholder TEAM on a SCHEDULED (confirmed) record',
      build: () => mutated(scheduled, (r) => { r.home.team.providerId = 'CD_T3000'; }),
    },
    {
      code: 'placeholder_in_confirmed_fixture', label: 'a declared placeholder VENUE on a SCHEDULED (confirmed) record',
      build: () => mutated(scheduled, (r) => { r.venue.providerId = 'CD_V2385'; }),
    },
    { code: 'venue_unresolved', label: 'venue not in the identities map', build: () => mutated(scheduled, (r) => { r.venue.providerId = 'CD_V9999'; }) },
    { code: 'venue_unresolved', label: 'venue block missing', build: () => mutated(scheduled, (r) => { delete r.venue; }) },
    { code: 'timezone_invalid', label: 'not an IANA zone', build: () => mutated(scheduled, (r) => { r.venue.timezone = 'Not/AZone'; }) },
    { code: 'timezone_invalid', label: 'timezone absent', build: () => mutated(scheduled, (r) => { delete r.venue.timezone; }) },
    { code: 'start_time_unproven', label: 'start time absent (no TBC guess)', build: () => mutated(scheduled, (r) => { delete r.utcStartTime; }) },
    { code: 'start_time_unproven', label: 'start time null', build: () => mutated(scheduled, (r) => { r.utcStartTime = null; }) },
    { code: 'start_time_unproven', label: 'lenient ISO form, not the observed format', build: () => mutated(scheduled, (r) => { r.utcStartTime = '2026-09-26T04:30:00Z'; }) },
    { code: 'start_time_unproven', label: 'calendar-invalid instant', build: () => mutated(scheduled, (r) => { r.utcStartTime = '2026-02-30T04:30:00.000+0000'; }) },
    { code: 'start_time_unproven', label: 'non-zero seconds are never truncated (D-229-5 condition 4)', build: () => mutated(scheduled, (r) => { r.utcStartTime = '2026-09-26T04:30:15.000+0000'; }) },
  ];

  it.each(cases)('refuses $code: $label', ({ code, build }) => {
    expect(refusalCodes(build())).toContain(code);
    expect(evaluateAflApiFixtureProjection(build(), ctx).ok).toBe(false);
  });

  it('exercises every refusal code', () => {
    const everyCode: Record<AflApiFixtureRefusalCode, true> = {
      record_invalid: true, provider_id_missing: true, status_unsupported: true, status_deferred: true,
      status_not_pre_match: true, prematch_score_present: true, season_unresolved: true,
      round_untranslatable: true, team_unmapped: true, clubs_identical: true, venue_unresolved: true,
      timezone_invalid: true, start_time_unproven: true, placeholder_in_confirmed_fixture: true,
    };
    expect(new Set(cases.map((c) => c.code))).toEqual(new Set(Object.keys(everyCode)));
  });

  it('SYNTHETIC: collects every independent refusal on one record instead of stopping at the first', () => {
    const codes = refusalCodes(mutated(scheduled, (r) => {
      r.venue.providerId = 'CD_V9999';
      r.venue.timezone = 'Not/AZone';
      r.utcStartTime = 'TBC';
    }));
    expect(codes).toEqual(['venue_unresolved', 'timezone_invalid', 'start_time_unproven']);
  });

  it('real whole-season feed: the single SCHEDULED entry projects and every CONCLUDED entry is left to the match path', () => {
    const results = seasonFeed.map((m) => evaluateAflApiFixtureProjection(m, ctx));
    const projected = results.filter((r) => r.ok);
    expect(seasonFeed).toHaveLength(218);
    expect(projected).toHaveLength(1);
    const refused = results.filter((r) => !r.ok);
    expect(refused).toHaveLength(217);
    for (const r of refused) {
      expect(r).toEqual({ ok: false, refusals: [{ code: 'status_not_pre_match', detail: expect.any(String) }] });
    }
  });
});

describe('PLACEHOLDER fixtures: unconfirmed scheduled, never a result (AFLDB-ISSUE-229 B2, owner policy 2026-11-01)', () => {
  it('projects a real PLACEHOLDER record with real clubs and venue as an unconfirmed scheduled fixture whose provisional instant is NOT stored as a kick-off', () => {
    const result = evaluateAflApiFixtureProjection(placeholderRealClubs, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.projection).toMatchObject({
      identity: { sourceKey: 'afl_api', sourceRecordId: 'CD_M20270141702' },
      fixtureStatus: 'scheduled', confirmation: 'unconfirmed', providerStatus: 'PLACEHOLDER', season: 2027,
      round: { roundCode: '17', roundNumber: 17, roundType: 'home_and_away', isFinal: false },
      // The record's utcStartTime (2027-07-05T02:00Z) is the round's shared provisional instant, not a proven kick-off
      // (round 17 has 3 distinct starts across its 9 matches; the confirmed round 16 has 9): unresolved, never a sentinel.
      matchDate: null, matchTime: null,
      venueProviderId: 'CD_V40', venueIsPlaceholder: false, venueLegacyName: 'M.C.G.',
      homeClubHist: 'Collingwood', homePlaceholderLabel: null, awayClubHist: 'Brisbane Lions', awayPlaceholderLabel: null,
    });
    expect(JSON.stringify(result)).not.toMatch(/"fixtureStatus":"(cancelled|void)"/);
  });

  it('projects a real Wildcard Final: labels stay labels (no club), the venue stays unresolved, date and time stay unproven', () => {
    const result = evaluateAflApiFixtureProjection(placeholderLabels, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Wildcard Finals are their own stage: never merged with an elimination or qualifying final.
    expect(result.projection.round).toEqual({ roundCode: 'WF', roundNumber: null, roundType: 'wildcard_final', isFinal: true });
    expect(result.projection).toMatchObject({
      confirmation: 'unconfirmed', season: 2027,
      matchDate: null, matchTime: null, venueProviderId: 'CD_V2385', venueIsPlaceholder: true, venueLegacyName: null, venueTimezone: null,
      homeTeamProviderId: 'CD_T3006', homeClubHist: null, homePlaceholderLabel: '7th',
      awayTeamProviderId: 'CD_T3009', awayClubHist: null, awayPlaceholderLabel: '10th',
    });
  });

  it('projects the real placeholder Grand Final: bracket labels and a REAL venue (the MCG), but still no date or time while unconfirmed', () => {
    const result = evaluateAflApiFixtureProjection(placeholderGrandFinal, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.projection).toMatchObject({
      confirmation: 'unconfirmed', round: { roundCode: 'GF', roundType: 'grand_final' },
      matchDate: null, matchTime: null, venueIsPlaceholder: false,
      homeClubHist: null, homePlaceholderLabel: 'Winner of PF1', awayClubHist: null, awayPlaceholderLabel: 'Winner of PF2',
    });
  });

  it('SYNTHETIC: a placeholder TEAM or VENUE is admitted only because the record is unconfirmed; on a confirmed record it refuses', () => {
    expect(refusalCodes(mutated(scheduled, (r) => { r.away.team.providerId = 'CD_T3009'; }))).toEqual(['placeholder_in_confirmed_fixture']);
    expect(refusalCodes(mutated(unconfirmed, (r) => { r.venue.providerId = 'CD_V2385'; }))).toEqual(['placeholder_in_confirmed_fixture']);
  });

  it('SYNTHETIC: an UNDECLARED team or venue on a PLACEHOLDER record is still unmapped; a label is never matched by name', () => {
    expect(refusalCodes(mutated(placeholderLabels, (r) => { r.home.team.providerId = 'CD_T9999'; }))).toEqual(['team_unmapped']);
    expect(refusalCodes(mutated(placeholderLabels, (r) => { r.home.team.providerId = 'CD_T9999'; r.home.team.name = 'Collingwood'; }))).toEqual(['team_unmapped']);
    expect(refusalCodes(mutated(placeholderLabels, (r) => { r.venue.providerId = 'CD_V9999'; r.venue.name = 'To Be Confirmed'; }))).toEqual(['venue_unresolved']);
  });

  it('SYNTHETIC: PLACEHOLDER does not relax the pre-match score rule or the start-time proof', () => {
    expect(refusalCodes(mutated(placeholderRealClubs, (r) => { r.home.score = { goals: 1, behinds: 0, totalScore: 6 }; }))).toContain('prematch_score_present');
    expect(refusalCodes(mutated(placeholderRealClubs, (r) => { r.utcStartTime = null; }))).toContain('start_time_unproven');
    expect(refusalCodes(mutated(placeholderLabels, (r) => { r.utcStartTime = 'TBC'; }))).toContain('start_time_unproven');
  });

  it('SYNTHETIC: the same club on both sides is refused on a PLACEHOLDER record, and so is the same label on both sides', () => {
    expect(refusalCodes(mutated(placeholderRealClubs, (r) => { r.away.team = r.home.team; }))).toEqual(['clubs_identical']);
    expect(refusalCodes(mutated(placeholderLabels, (r) => { r.away.team = r.home.team; }))).toEqual(['clubs_identical']);
  });

  it('SYNTHETIC: a label renamed under the same provider id is refused, never stored under its old name', () => {
    expect(refusalCodes(mutated(placeholderLabels, (r) => { r.home.team.name = 'Winner of QF9'; }))).toEqual(['team_unmapped']);
    expect(refusalCodes(mutated(placeholderLabels, (r) => { delete r.home.team.name; }))).toEqual(['team_unmapped']);
  });

  it('real 2027 feed: all 218 records project; 135 confirmed (SCHEDULED), 83 unconfirmed (PLACEHOLDER); nothing refused or collided', () => {
    expect(seasonFeed2027).toHaveLength(218);
    const stage = stageAflApiFixtureFeed(seasonFeed2027, ctx, { season: 2027 });
    expect(stage.statusCounts).toEqual({ PLACEHOLDER: 83, SCHEDULED: 135 });
    expect(stage.refused).toEqual([]);
    expect(stage.collisions).toEqual([]);
    expect(stage.completed).toHaveLength(0);
    expect(stage.scheduled).toHaveLength(218);
    expect(stage.scheduled.filter((p) => p.confirmation === 'unconfirmed')).toHaveLength(83);
    expect(stage.scheduled.filter((p) => p.confirmation === 'confirmed')).toHaveLength(135);
    // Ten finals matches have the 'To Be Confirmed' venue; eleven have a label participant on at least one side.
    expect(stage.scheduled.filter((p) => p.venueIsPlaceholder)).toHaveLength(10);
    expect(stage.scheduled.filter((p) => p.homeClubHist === null || p.awayClubHist === null)).toHaveLength(11);
    // A label never becomes a club; a placeholder venue never gets a date or time.
    for (const p of stage.scheduled) {
      if (p.homeClubHist === null) expect(p.homePlaceholderLabel).toMatch(/\S/);
      if (p.awayClubHist === null) expect(p.awayPlaceholderLabel).toMatch(/\S/);
      // A provisional instant is never stored as a kick-off: unconfirmed means no date and no time; confirmed means both.
      if (p.venueIsPlaceholder || p.confirmation === 'unconfirmed') expect([p.matchDate, p.matchTime]).toEqual([null, null]);
      if (p.confirmation === 'confirmed') {
        expect(p.homeClubHist !== null && p.awayClubHist !== null && !p.venueIsPlaceholder).toBe(true);
        expect(p.matchDate).toMatch(/^2027-/);
        expect(p.matchTime).toMatch(/^\d{2}:\d{2}$/);
      }
    }
    // Rounds: 1-24 home-and-away with no offset, then WF / QF+EF / SF / PF / GF as distinct stages.
    const roundCodes = new Map<string, number>();
    for (const p of stage.scheduled) roundCodes.set(p.round.roundCode, (roundCodes.get(p.round.roundCode) ?? 0) + 1);
    expect(roundCodes.get('WF')).toBe(2);
    expect(roundCodes.get('QF')).toBe(2);
    expect(roundCodes.get('EF')).toBe(2);
    expect(roundCodes.get('SF')).toBe(2);
    expect(roundCodes.get('PF')).toBe(2);
    expect(roundCodes.get('GF')).toBe(1);
    expect([...roundCodes.keys()].filter((c) => /^\d+$/.test(c))).toHaveLength(24);
  });

  it('the 2026 feed is unaffected: it has no unconfirmed fixture and no label participant', () => {
    const stage = stageAflApiFixtureFeed(seasonFeed, ctx, { season: 2026 });
    expect(stage.scheduled.every((p) => p.confirmation === 'confirmed' && p.homeClubHist !== null && p.awayClubHist !== null)).toBe(true);
  });
});

describe('the provider reschedule label (AFLDB-ISSUE-411 D-411-5, owner 24 Dec 2026)', () => {
  it('real 2025 record: the provider labels a game moved to another round "Rescheduled Match"', () => {
    expect(rescheduled2025.providerId).toBe('CD_M20250140308');
    expect(rescheduled2025.round.roundNumber).toBe(3);
    expect(rescheduled2025.metadata.prematch_label).toBe(AFL_API_RESCHEDULED_PREMATCH_LABEL);
    expect(hasAflApiRescheduledLabel(rescheduled2025)).toBe(true);
    // A concluded record still belongs to the match path: the label never makes it a fixture.
    expect(evaluateAflApiFixtureProjection(rescheduled2025, ctx).ok).toBe(false);
  });

  it('SYNTHETIC: the same record as a pre-match SCHEDULED entry projects with providerRescheduled', () => {
    const preMatch = mutated(rescheduled2025, (r) => { r.status = 'SCHEDULED'; delete r.home.score; delete r.away.score; });
    const result = evaluateAflApiFixtureProjection(preMatch, ctx);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.projection).toMatchObject({ providerRescheduled: true, confirmation: 'confirmed', season: 2025 });
    expect(result.projection.matchDate).not.toBeNull();
  });

  it('only the exact label counts (case and surrounding space ignored); nothing else is read as a reschedule', () => {
    const withLabel = (label: unknown) => mutated(scheduled, (r) => { r.metadata = { ...(r.metadata ?? {}), prematch_label: label }; });
    for (const label of ['Rescheduled Match', 'rescheduled match', '  RESCHEDULED MATCH ']) {
      expect(hasAflApiRescheduledLabel(withLabel(label)), label).toBe(true);
      const result = evaluateAflApiFixtureProjection(withLabel(label), ctx);
      expect(result.ok && result.projection.providerRescheduled, label).toBe(true);
    }
    for (const label of ['Opening Round', 'Gather Round', 'Rescheduled', 'Rescheduled Match (from Opening Round)', 'Postponed', '', null, 7]) {
      expect(hasAflApiRescheduledLabel(withLabel(label)), String(label)).toBe(false);
    }
    expect(hasAflApiRescheduledLabel(mutated(scheduled, (r) => { delete r.metadata; }))).toBe(false);
    expect(hasAflApiRescheduledLabel(null)).toBe(false);
  });

  it('no record of the retained 2026 or 2027 feeds carries the label (DEV census, 24 Dec 2026: none in 90 snapshots)', () => {
    for (const record of [...seasonFeed, ...seasonFeed2027]) expect(hasAflApiRescheduledLabel(record), record.providerId).toBe(false);
    const stage = stageAflApiFixtureFeed(seasonFeed2027, ctx, { season: 2027 });
    expect(stage.scheduled.every((p) => p.providerRescheduled === false)).toBe(true);
  });
});

describe('detectAflApiFixtureCollisions', () => {
  it('finds no collision of any kind in the real retained 2026 season feed', () => {
    expect(detectAflApiFixtureCollisions(seasonFeed, ctx)).toEqual([]);
  });

  it('SYNTHETIC: one provider id listed twice is duplicate_provider_id', () => {
    const collisions = detectAflApiFixtureCollisions([scheduled, scheduled], ctx);
    expect(collisions).toEqual([{
      code: 'duplicate_provider_id',
      detail: "Provider id 'CD_M20260142901' is listed 2 times.",
      providerIds: ['CD_M20260142901'],
    }]);
  });

  it('SYNTHETIC: two different provider ids for the same season, clubs and date are fixture_identity_collision', () => {
    const twin = mutated(scheduled, (r) => { r.providerId = 'CD_M20260149999'; });
    const collisions = detectAflApiFixtureCollisions([scheduled, twin], ctx);
    expect(collisions.map((c) => c.code)).toEqual(['fixture_identity_collision']);
    expect(collisions[0].providerIds).toEqual(['CD_M20260142901', 'CD_M20260149999']);
  });

  it('SYNTHETIC: the same clubs with home and away swapped on the same date are orientation_conflict, never swapped', () => {
    const swapped = mutated(scheduled, (r) => {
      r.providerId = 'CD_M20260149998';
      [r.home.team, r.away.team] = [r.away.team, r.home.team];
    });
    const collisions = detectAflApiFixtureCollisions([scheduled, swapped], ctx);
    expect(collisions.map((c) => c.code)).toEqual(['orientation_conflict']);
    expect(collisions[0].providerIds).toEqual(['CD_M20260142901', 'CD_M20260149998']);
    // The contract only reports; the swapped record is still its own, un-reoriented projection.
    const result = evaluateAflApiFixtureProjection(swapped, ctx);
    expect(result.ok && result.projection.homeClubHist).toBe('Brisbane Lions');
  });

  it('SYNTHETIC: a different date, season or club pair is not a collision', () => {
    const nextDay = mutated(scheduled, (r) => { r.providerId = 'CD_M20260149997'; r.utcStartTime = '2026-09-27T04:30:00.000+0000'; });
    const otherClub = mutated(scheduled, (r) => { r.providerId = 'CD_M20260149996'; r.away.team.providerId = 'CD_T10'; });
    expect(detectAflApiFixtureCollisions([scheduled, nextDay, otherClub], ctx)).toEqual([]);
  });

  it('SYNTHETIC: an unprovable date takes part in the duplicate check only', () => {
    const noZone = mutated(scheduled, (r) => { r.providerId = 'CD_M20260149995'; delete r.venue.timezone; });
    expect(detectAflApiFixtureCollisions([scheduled, noZone], ctx)).toEqual([]);
    expect(detectAflApiFixtureCollisions([noZone, noZone], ctx).map((c) => c.code)).toEqual(['duplicate_provider_id']);
  });

  it('SYNTHETIC: a listed-twice id is reported once as a duplicate, not also as a collision with itself', () => {
    const codes = detectAflApiFixtureCollisions([scheduled, scheduled, scheduled], ctx).map((c) => c.code);
    expect(codes).toEqual(['duplicate_provider_id']);
  });
});

describe('fixture-contract module hygiene', () => {
  it('imports only pure modules: no postgres, server-only, node IO, db or app code', () => {
    const source = readFileSync(join(root, 'packages', 'acquisition', 'src', 'fixture-contract.ts'), 'utf8');
    const specifiers = [...source.matchAll(/^\s*(?:import|export)[^'"]*?from\s+'([^']+)'/gm)].map((m) => m[1]);
    expect(specifiers.sort()).toEqual([
      '@/lib/acquisition/afl-api-bundle',
      '@/lib/acquisition/afl-api-rounds',
      '@/lib/acquisition/source-families',
      '@/lib/fixtures/spec',
    ]);
  });

  it('is re-exported from the package index without a database URL', async () => {
    const index = await import('@afldb/acquisition');
    expect(typeof index.classifyAflApiFixtureStatus).toBe('function');
    expect(typeof index.evaluateAflApiFixtureProjection).toBe('function');
    expect(typeof index.detectAflApiFixtureCollisions).toBe('function');
  });
});

describe('evaluateAflApiFixtureLifecycle and stageAflApiFixtureFeed (AFLDB-ISSUE-229 writer staging)', () => {
  const none = new Set<string>();

  it('with no acknowledgement, every status routes exactly as the contract does', () => {
    for (const status of ['POSTPONED', 'CANCELLED', 'ABANDONED', 'TBC', 'cancelled']) {
      const record = mutated(scheduled, (c) => { c.status = status; });
      const result = evaluateAflApiFixtureLifecycle(record, ctx, none);
      expect(result.ok, status).toBe(false);
      if (!result.ok) expect(result.refusals.map((r) => r.code)).toEqual(['status_unsupported']);
    }
    expect(evaluateAflApiFixtureLifecycle(scheduled, ctx, none)).toMatchObject({ ok: true, kind: 'scheduled' });
    expect(evaluateAflApiFixtureLifecycle(seasonFeed.find((m) => m.status === 'CONCLUDED'), ctx, none)).toMatchObject({ ok: true, kind: 'completed' });
    expect(evaluateAflApiFixtureLifecycle(mutated(scheduled, (c) => { c.status = 'LIVE'; }), ctx, none)).toMatchObject({ ok: true, kind: 'deferred' });
  });

  it('SYNTHETIC: an acknowledged unobserved status becomes a transition carrying identity only', () => {
    const ack = parseAcknowledgedUnobservedStatuses(['POSTPONED', 'CANCELLED', 'ABANDONED']);
    for (const [status, kind] of [['POSTPONED', 'postponed'], ['CANCELLED', 'cancelled'], ['ABANDONED', 'abandoned']] as const) {
      const record = mutated(scheduled, (c) => { c.status = status; delete c.utcStartTime; });
      expect(evaluateAflApiFixtureLifecycle(record, ctx, ack)).toEqual({
        ok: true, kind: 'transition',
        transition: { kind, providerStatus: status, providerId: 'CD_M20260142901', season: 2026, homeClubHist: 'Fremantle', awayClubHist: 'Brisbane Lions' },
      });
    }
    const unmapped = mutated(scheduled, (c) => { c.status = 'CANCELLED'; c.home.team.providerId = 'CD_T_NONE'; });
    expect(evaluateAflApiFixtureLifecycle(unmapped, ctx, ack)).toMatchObject({ ok: false, refusals: [{ code: 'team_unmapped' }] });
  });

  it('accepts only exact acknowledgeable spellings', () => {
    expect(() => parseAcknowledgedUnobservedStatuses(['postponed'])).toThrow(/not an acknowledgeable status/);
    expect(() => parseAcknowledgedUnobservedStatuses(['VOID'])).toThrow(/not an acknowledgeable status/);
    expect(() => parseAcknowledgedUnobservedStatuses(['CANCELLED', 'CANCELLED'])).toThrow(/twice/);
  });

  it('stages the whole retained 2026 feed: 217 completed, the Grand Final scheduled, nothing refused', () => {
    const stage = stageAflApiFixtureFeed(seasonFeed, ctx, { season: 2026 });
    expect(stage.statusCounts).toEqual({ CONCLUDED: 217, SCHEDULED: 1 });
    expect(stage.completed).toHaveLength(217);
    expect(stage.scheduled.map((p) => [p.identity.sourceRecordId, p.round.roundCode, p.matchDate, p.matchTime]))
      .toEqual([['CD_M20260142901', 'GF', '2026-09-26', '14:30']]);
    expect(stage.refused).toEqual([]);
    expect(stage.collisions).toEqual([]);
  });

  it('refuses a record of another competition or season, and every record of a feed collision', () => {
    const otherSeason = mutated(scheduled, (c) => { c.compSeason.providerId = 'CD_S2025014'; });
    expect(stageAflApiFixtureFeed([otherSeason], ctx, { season: 2026 }).refused[0].refusals[0].code).toBe('competition_season_mismatch');
    const twin = mutated(scheduled, (c) => { c.providerId = 'CD_M20260142999'; });
    const stage = stageAflApiFixtureFeed([scheduled, twin], ctx, { season: 2026 });
    expect(stage.scheduled).toEqual([]);
    expect(stage.refused.map((r) => [r.providerId, r.refusals[0].code])).toEqual([
      ['CD_M20260142901', 'feed_collision'], ['CD_M20260142999', 'feed_collision'],
    ]);
    // AFLDB-ISSUE-433: the evaluated records are kept, so the writer can decide the two rows without refusing the feed.
    expect(stage.collided.scheduled.map((p) => p.identity.sourceRecordId)).toEqual(['CD_M20260142901', 'CD_M20260142999']);
    expect(() => stageAflApiFixtureFeed([], ctx, { season: 1999 })).toThrow(/not declared/);
  });
});

describe('a fault of one game alone is isolated, never mapped or repaired (AFLDB-ISSUE-433 L-14; owner 27 Dec 2026)', () => {
  const ALL = parseAcknowledgedUnobservedStatuses(['POSTPONED', 'CANCELLED', 'ABANDONED']);
  const stageOne = (record: unknown, ack = new Set<string>() as ReadonlySet<string>) =>
    stageAflApiFixtureFeed([record], ctx, { season: 2026, acknowledgedUnobservedStatuses: ack });
  const unknownVenue = (more: Parameters<typeof mutated>[1] = () => {}) => mutated(scheduled, (r) => { r.venue.providerId = 'CD_V9999'; r.venue.name = 'New Park'; more(r); });
  const unknownStatus = (more: Parameters<typeof mutated>[1] = () => {}) => mutated(scheduled, (r) => { r.status = 'TIME_TBC'; more(r); });
  /** The venue block that the authentic 2027 feed sends for a venue it has not decided, on a confirmed game. */
  const toBeConfirmed = (more: Parameters<typeof mutated>[1] = () => {}) => mutated(scheduled, (r) => { r.venue = { ...placeholderLabels.venue }; more(r); });

  it('keeps the refusal and adds what was read of the game', () => {
    const venue = stageOne(unknownVenue());
    expect(venue.refused).toMatchObject([{ providerId: 'CD_M20260142901', refusals: [{ code: 'venue_unresolved' }] }]);
    expect(isolatedRecords(venue)).toEqual([{
      providerId: 'CD_M20260142901', providerStatus: 'SCHEDULED', faults: [{ cause: 'venue' }], venueProviderId: 'CD_V9999', venueName: 'New Park',
      round: expect.objectContaining({ roundCode: 'GF' }), matchDate: '2026-09-26',
      homeClubHist: 'Fremantle', homePlaceholderLabel: null, awayClubHist: 'Brisbane Lions', awayPlaceholderLabel: null,
    }]);
    expect(isolatedRecords(stageOne(unknownStatus()))).toMatchObject([{ faults: [{ cause: 'status' }], providerStatus: 'TIME_TBC', matchDate: null }]);
    for (const stage of [venue, stageOne(unknownStatus())]) {
      expect([stage.scheduled, stage.transitions, stage.completed, stage.deferred]).toEqual([[], [], [], []]);
      expect(feedRefusals(stage, undefined)).toEqual([]);
    }
  });

  it.each<[string, Parameters<typeof mutated>[1]]>([
    ['no provider id', (r) => { delete r.providerId; }],
    ['another season', (r) => { r.compSeason.providerId = 'CD_S2025014'; }],
    ['an unmapped club', (r) => { r.home.team.providerId = 'CD_T_NONE'; }],
    ['one club on both sides', (r) => { r.away.team = r.home.team; }],
    ['an unreadable round', (r) => { delete r.round; }],
  ])('%s as well refuses the season', (_, more) => {
    for (const record of [unknownVenue(more), unknownStatus(more), toBeConfirmed(more), mutated(scheduled, (r) => { delete r.utcStartTime; more(r); })]) {
      const stage = stageOne(record);
      expect(isolatedRecords(stage)).toEqual([]);
      expect(feedRefusals(stage, undefined).map((r) => r.code)).toContain('stage_refused');
    }
  });

  it.each<[string, unknown]>([
    ['a missing status', mutated(scheduled, (r) => { delete r.status; })],
    ['a blank status', mutated(scheduled, (r) => { r.status = '  '; })],
    ['a label for a side of a confirmed game', mutated(scheduled, (r) => { r.home.team = { ...placeholderLabels.home.team }; })],
    ['a record that is not an object', null],
  ])('%s cannot be placed, so it still refuses the season', (_, record) => {
    const stage = stageOne(record);
    expect(isolatedRecords(stage)).toEqual([]);
    expect(feedRefusals(stage, undefined).map((r) => r.code)).toContain('stage_refused');
  });

  it('holds a confirmed game whose venue the provider still calls "To Be Confirmed", whatever its status and zone (owner 27 Dec 2026)', () => {
    for (const record of [toBeConfirmed(), toBeConfirmed((r) => { r.status = 'UNCONFIRMED_TEAMS'; }), toBeConfirmed((r) => { delete r.venue.timezone; })]) {
      const stage = stageOne(record);
      expect(stage.refused.map((r) => r.refusals.map((x) => x.code))).toEqual([['placeholder_in_confirmed_fixture']]);
      expect(isolatedRecords(stage)).toMatchObject([{
        providerId: 'CD_M20260142901', faults: [{ cause: 'venue_tbc' }], venueProviderId: 'CD_V2385', venueName: 'To Be Confirmed', matchDate: null,
        homeClubHist: 'Fremantle', awayClubHist: 'Brisbane Lions',
      }]);
      expect(feedRefusals(stage, undefined)).toEqual([]);
      expect(describeIsolated(isolatedRecords(stage)[0])).toEqual([{
        code: 'venue_to_be_confirmed', detail: expect.stringMatching(/is still "To Be Confirmed" \("CD_V2385"\)\. No venue is guessed\./),
      }]);
    }
    // An unconfirmed game with that venue is not held: it is stored without a venue, as before.
    expect(stageAflApiFixtureFeed([placeholderLabels], ctx, { season: 2027 }).scheduled).toHaveLength(1);
    // The name decides. The same id under another name is a contradiction, not "to be confirmed", and it is no known venue.
    const renamed = isolatedRecords(stageOne(toBeConfirmed((r) => { r.venue.name = 'New Park'; })))[0];
    expect(describeIsolated(renamed)).toEqual([{ code: 'record_malformed', detail: expect.stringContaining("the record names it 'New Park'") }]);
  });

  it.each<[string, unknown, string[], RegExp]>([
    ['a missing venue', mutated(scheduled, (r) => { delete r.venue; }), ['record_malformed', 'record_malformed'], /The venue or its provider id is missing/],
    ['a venue without an id', mutated(scheduled, (r) => { delete r.venue.providerId; }), ['record_malformed'], /The venue or its provider id is missing/],
    ['no start', mutated(scheduled, (r) => { delete r.utcStartTime; }), ['record_malformed'], /utcStartTime is missing/],
    ['no time zone', mutated(scheduled, (r) => { delete r.venue.timezone; }), ['record_malformed'], /venue\.timezone/],
    ['a score before the game', mutated(scheduled, (r) => { r.home.score = { totalScore: 1 }; }), ['record_malformed'], /carries a score block/],
    ['an unknown venue without a time zone', unknownVenue((r) => { delete r.venue.timezone; }), ['venue_unresolved', 'record_malformed'], /venue\.timezone/],
    ['an unknown venue and a score', unknownVenue((r) => { r.home.score = { totalScore: 1 }; }), ['venue_unresolved', 'record_malformed'], /score block/],
    ['an unknown status and an unknown venue', unknownVenue((r) => { r.status = 'TIME_TBC'; }), ['status_unknown', 'venue_unresolved'], /"TIME_TBC".*"CD_V9999"/],
  ])('%s holds that one game and names every fault', (_, record, codes, why) => {
    // With one good game beside it: a feed with nothing usable left is an error (the mass_unknown_values test).
    const good = mutated(scheduled, (r) => {
      r.providerId = 'CD_M20269990001';
      r.utcStartTime = '2026-05-14T09:30:00.000+0000'; // another date: the same clubs on one date are a collision
    });
    const stage = stageAflApiFixtureFeed([record, good], ctx, { season: 2026 });
    expect([stage.scheduled.map((p) => p.identity.sourceRecordId), stage.transitions]).toEqual([['CD_M20269990001'], []]);
    expect(feedRefusals(stage, undefined)).toEqual([]);
    const reasons = describeIsolated(isolatedRecords(stage)[0]);
    expect(reasons.map((r) => r.code)).toEqual(codes);
    expect(reasons.map((r) => r.detail).join(' ')).toMatch(why);
  });

  it('text from the provider never makes a report line or an unreadable character of its own', () => {
    const forged = 'X\nREVIEW HELD CD_M1\u0000\u202e';
    const stages = [stageOne(mutated(scheduled, (r) => { r.status = forged; })), stageOne(mutated(scheduled, (r) => { r.utcStartTime = forged; })),
      stageOne(mutated(scheduled, (r) => { r.status = forged; delete r.round; }))];
    for (const stage of stages) {
      const texts = [...describeStage(stage), ...Object.keys(reportedStatusCounts(stage.statusCounts)), ...isolatedRecords(stage).flatMap(describeIsolated).map((r) => r.detail)];
      for (const text of texts) expect(printable(text)).toBe(text);
    }
    expect(reportedStatusCounts({ SCHEDULED: 2, 'A\nB': 1 })).toEqual({ SCHEDULED: 2, '"A\\nB"': 1 });
    expect(printable('a\u0000b\u2028c d')).toBe('a\\u0000b\\u2028c d');
  });

  it('a concluded game is untouched by an unknown venue, and one listed twice still refuses', () => {
    const concluded = mutated(seasonFeed.find((m) => m.status === 'CONCLUDED')!, (r) => { r.venue.providerId = 'CD_V9999'; });
    expect(stageOne(concluded).completed).toHaveLength(1);
    const twice = stageAflApiFixtureFeed([scheduled, unknownVenue()], ctx, { season: 2026 });
    expect(feedRefusals(twice, undefined).map((r) => r.code)).toContain('feed_untrustworthy');
  });

  it('a game with a declared label for a side is isolated too; acknowledging its status does not refuse the season', () => {
    const label = [...ctx.identities.placeholderTeams!][0];
    const record = mutated(scheduled, (r) => { r.status = 'POSTPONED'; r.home.team = { providerId: label[0], name: label[1].rawName }; });
    expect(isolatedRecords(stageOne(record))).toMatchObject([{ faults: [{ cause: 'status' }], homeClubHist: null, homePlaceholderLabel: label[1].rawName }]);
    const [acknowledged] = isolatedRecords(stageOne(record, ALL));
    expect(acknowledged.faults).toEqual([{ cause: 'undecided_side' }]);
    expect(describeIsolated(acknowledged)[0].detail).toMatch(/a side of this game is not decided/);
    const renamed = mutated(record, (r) => { r.home.team.name = 'Another label'; });
    expect(isolatedRecords(stageOne(renamed))).toEqual([]);
  });

  it('reports the value as sent, on one line and bounded, with the way out', () => {
    const [record] = isolatedRecords(stageOne(unknownVenue((r) => { r.venue.name = `Park\nREVIEW \u202e${'x'.repeat(200)}`; })));
    const [{ code, detail }] = describeIsolated(record);
    expect(code).toBe('venue_unresolved');
    expect(detail).toMatch(/^Provider venue "CD_V9999" \("Park\\nREVIEW \\u202ex+\.\.\."\) is not mapped\. Add it to data\/reference\/afl-api-identities\.json/);
    expect(detail).toMatch(/^[\x20-\x7e]{1,400}$/);
    const status = (s: string) => describeIsolated(isolatedRecords(stageOne(mutated(scheduled, (r) => { r.status = s; })))[0])[0].detail;
    expect(status('CANCELLED')).toMatch(/--acknowledge-unobserved-status CANCELLED\.$/);
    expect(status('cancelled')).toMatch(/^Provider status "cancelled" is not known and is never guessed\./);
    expect(status('constructor')).not.toMatch(/acknowledge/);
  });

  it('refuses the season at ten unknown games that are more than a quarter of those still to be played', () => {
    const many = (n: number) => Array.from({ length: n }, () => isolatedRecords(stageOne(unknownStatus()))[0]);
    expect(massUnknownValues(many(9), 0)).toBeNull();
    expect(massUnknownValues(many(10), 30), 'exactly a quarter').toBeNull();
    expect(massUnknownValues(many(10), 29)).toMatch(/^10 of the 39 games .*status "TIME_TBC": 10/);
    expect(massUnknownValues([], 0)).toBeNull();
    // A feed in which every game left is malformed gives nothing to settle, however few are left.
    const malformed = many(3).map((r) => ({ ...r, faults: [{ cause: 'malformed' as const, detail: 'x' }] }));
    expect(massUnknownValues(malformed, 0)).toMatch(/^3 of the 3 games .*malformed record: 3/);
    expect(massUnknownValues(malformed, 1), 'one good game is still settled').toBeNull();
    expect(massUnknownValues([...malformed, ...many(1)], 0), 'an unknown status is resolved by a person: held').toBeNull();
  });
});

describe('settle-afl-api-fixture-schedule CLI: immutable snapshot and validation (offline)', () => {
  function snapshotRoot(mutate?: (dir: string) => void): string {
    const projectRoot = mkdtempSync(join(tmpdir(), 'v2-fx-cli-'));
    mkdirSync(join(projectRoot, 'data', 'reference'), { recursive: true });
    for (const file of ['source-families.json', 'afl-api-identities.json']) {
      copyFileSync(join(root, 'data', 'reference', file), join(projectRoot, 'data', 'reference', file));
    }
    const dir = join(projectRoot, 'data', 'sources', 'afl_api', 'fixtures', 'snap-1');
    mkdirSync(dir, { recursive: true });
    const feedBytes = readFileSync(join(root, 'tests', 'fixtures', 'afl_api', 'seasons', '00-season-matches-2026.raw.json'));
    writeFileSync(join(dir, '00-season-matches.json'), feedBytes);
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({
      source_key: 'afl_api', acquisition_kind: 'afl_api_fixture_snapshot', season: 2026,
      files: [{ file: '00-season-matches.json', sha256: createHash('sha256').update(feedBytes).digest('hex') }],
    }));
    mutate?.(dir);
    return projectRoot;
  }

  it('--validate-only stages the hash-verified feed and opens no connection', async () => {
    const lines: string[] = [];
    const { stage, outcome } = await runFixtureScheduleCli(['--label', 'snap-1', '--validate-only'], { projectRoot: snapshotRoot(), log: (l) => lines.push(l) });
    expect(outcome).toBeNull();
    expect(stage.scheduled).toHaveLength(1);
    expect(lines.join('\n')).toContain('Observed statuses: CONCLUDED=217, SCHEDULED=1');
  });

  it('--validate-only never calls an incomplete or refused snapshot verified (AFLDB-ISSUE-433 L-14)', async () => {
    const run = async (edit: (r: { venue: { providerId: string }; home: { team: { providerId: string } } }) => void) => {
      const lines: string[] = [];
      const projectRoot = snapshotRoot((dir) => {
        const feed = JSON.parse(readFileSync(join(dir, '00-season-matches.json'), 'utf8'));
        edit(feed.matches.find((m: { status: string }) => m.status === 'SCHEDULED'));
        const bytes = JSON.stringify(feed);
        writeFileSync(join(dir, '00-season-matches.json'), bytes);
        const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
        manifest.files[0].sha256 = createHash('sha256').update(bytes).digest('hex');
        writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
      });
      const result = await runFixtureScheduleCli(['--label', 'snap-1', '--validate-only'], { projectRoot, log: (l) => lines.push(l) })
        .then((r) => r.needsReview, (error: Error) => error.message);
      return { result, text: lines.join('\n') };
    };
    const good = await run(() => {});
    expect(good.result).toBe(false);
    expect(good.text).toContain('fixture contract verified');
    const unknown = await run((r) => { r.venue.providerId = 'CD_V9999'; });
    expect(unknown.result).toBe(true);
    expect(unknown.text).toMatch(/0 refused, 1 to hold back for their own record/);
    expect(unknown.text).toMatch(/HOLD CD_M20260142901 venue_unresolved: Provider venue "CD_V9999"/);
    expect(unknown.text).toMatch(/NEEDS REVIEW: a settle would hold back 1 fixture\(s\)/);
    expect(unknown.text).not.toContain('verified');
    const refused = await run((r) => { r.home.team.providerId = 'CD_T_NONE'; });
    expect(refused.result).toMatch(/would be refused/);
    expect(refused.text).toMatch(/REFUSED CD_M20260142901 \[SCHEDULED\] team_unmapped/);
    expect(refused.text).not.toContain('verified');
  });

  it('--validate-only refuses a snapshot dated in the future, as --apply does (AFLDB-ISSUE-433 L-3)', async () => {
    const run = async (acquiredAt: string) => {
      const lines: string[] = [];
      const projectRoot = snapshotRoot((dir) => {
        const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
        writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ ...manifest, acquired_at: acquiredAt }));
      });
      const status = await fixtureScheduleExitStatus(['--label', 'snap-1', '--validate-only'], { projectRoot, log: (l) => lines.push(l) }, (m) => lines.push(String(m)));
      return { status, text: lines.join('\n') };
    };
    expect((await run(new Date(Date.now() - 60_000).toISOString())).status).toBe(0);
    const future = await run(new Date(Date.now() + 3_600_000).toISOString());
    expect(future.status).toBe(1);
    expect(future.text).toMatch(/REFUSED feed_from_future: The snapshot says it was acquired/);
    expect(future.text).not.toContain('verified');
  });

  it('refuses a snapshot whose bytes changed after acquisition', async () => {
    const projectRoot = snapshotRoot((dir) => writeFileSync(join(dir, '00-season-matches.json'), '{"matches":[]}'));
    await expect(runFixtureScheduleCli(['--label', 'snap-1', '--validate-only'], { projectRoot, log: () => {} })).rejects.toThrow(/sha256 mismatch/);
  });

  it('takes feed completeness and the acquisition time from the snapshot (AFLDB-ISSUE-433)', () => {
    const args = parseFixtureScheduleArgs(['--label', 'snap-1', '--validate-only']);
    const rewrite = (edit: (feed: { meta: { pagination: Record<string, unknown> } }) => void, acquiredAt?: string) => snapshotRoot((dir) => {
      const feed = JSON.parse(readFileSync(join(dir, '00-season-matches.json'), 'utf8'));
      edit(feed);
      const bytes = JSON.stringify(feed);
      writeFileSync(join(dir, '00-season-matches.json'), bytes);
      const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
      manifest.files[0].sha256 = createHash('sha256').update(bytes).digest('hex');
      writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ ...manifest, acquired_at: acquiredAt }));
    });
    expect(stageFixtureSnapshot(rewrite(() => {}, '2026-03-01T00:00:00.000Z'), args).feed).toEqual({ acquiredAt: '2026-03-01T00:00:00.000Z', gaps: [] });
    expect(stageFixtureSnapshot(rewrite(() => {}), args).feed.acquiredAt).toBeNull();
    const cut = stageFixtureSnapshot(rewrite((f) => { f.meta.pagination.numEntries = 230; }), args).feed;
    expect(cut.gaps.map((g) => g.reason)).toEqual(['pagination_mismatch']);
    const silent = stageFixtureSnapshot(rewrite((f) => { delete f.meta.pagination.numEntries; }), args).feed;
    expect(silent.gaps.map((g) => g.reason)).toEqual(['pagination_missing']);
  });

  it('proves "no longer listed" only from a complete feed acquired within 48 hours', () => {
    const now = new Date('2026-03-10T00:00:00.000Z');
    const at = (acquiredAt: string | null, gaps: { reason: string; detail: string }[] = []) => feedNotProved({ acquiredAt, gaps }, now);
    expect(at('2026-03-08T00:00:00.000Z')).toBeNull();
    expect(at('2026-03-07T23:59:59.000Z')).toMatch(/more than 48 hours/);
    expect(at('2026-03-10T01:00:00.000Z')).toMatch(/future/);
    expect(at(null)).toMatch(/acquired_at/);
    expect(at('2026-03-09T00:00:00.000Z', [{ reason: 'pagination_missing', detail: '' }])).toMatch(/pagination_missing/);
    expect(feedNotProved(undefined, now)).toMatch(/no evidence/);
  });

  it('prints one REVIEW line per held reason and per clash, and needs attention for a held row or a new clash only', () => {
    const base = {
      status: 'applied', refusals: [], actions: [], unmentionedOwnedRows: [], possiblyReidentified: [], held: [], clashes: [], batchId: '1',
    } as const;
    const clash = { providerId: 'CD_M2', fixture: 'Round 1, A v B (2026-05-14)', other: 'afl_api:CD_M1', kind: 'same_pair', otherListed: false, isNew: true } as const;
    const held = { providerId: 'CD_M3', fixture: 'Round 2, C v D (2026-05-15)', stored: false, reasons: [{ code: 'club_already_scheduled', detail: 'Why.' }], isNew: true } as const;
    const lines = describeOutcome({ ...base, held: [held], clashes: [clash] }).filter((l) => l.startsWith('REVIEW'));
    expect(lines).toEqual([
      'REVIEW HELD CD_M3 club_already_scheduled: Round 2, C v D (2026-05-15). Why. It is not stored. New in this run.',
      'REVIEW CLASH CD_M2 and afl_api:CD_M1: Round 1, A v B (2026-05-14). Two scheduled fixtures hold this pair in the round; '
        + 'both are kept. This feed does not list afl_api:CD_M1. New in this run.',
    ]);
    expect(describeOutcome({ ...base, held: [{ ...held, isNew: false }] }).at(-1)).toMatch(/It is not stored\. Held before\.$/);
    expect(needsAttention(base)).toBe(false);
    expect(needsAttention({ ...base, held: [held] })).toBe(true);
    expect(needsAttention({ ...base, clashes: [clash] })).toBe(true);
    expect(needsAttention({ ...base, clashes: [{ ...clash, isNew: false }] })).toBe(false);
    expect(EXIT_NEEDS_REVIEW).toBe(3);
  });

  it('counts a stored game as gone only when no later row of the same clubs can be its reissue (AFLDB-ISSUE-433 M-2)', () => {
    const at = (createdAt: number, home: number | null = 1, away: number | null = 2) => ({ homeClubId: home, awayClubId: away, createdAt });
    expect(unexplainedGone([at(1)], [at(1)]), 'nothing else').toBe(1);
    expect(unexplainedGone([at(1)], [at(1), at(2)]), 'reissued').toBe(0);
    expect(unexplainedGone([at(1)], [at(1), at(Infinity, 2, 1)]), 'reissued now, sides reversed').toBe(0);
    expect(unexplainedGone([at(1)], [at(1), at(1)]), 'the other meeting of the same clubs is no reissue').toBe(1);
    expect(unexplainedGone([at(1), at(1)], [at(1), at(1), at(2)]), 'one reissue explains one game').toBe(1);
    expect(unexplainedGone([at(1), at(2)], [at(1), at(2), at(3)]), 'reissued twice').toBe(0);
    expect(unexplainedGone([at(2), at(1)], [at(3), at(2), at(1)]), 'reissued twice, read in the other order (L-19)').toBe(0);
    expect(unexplainedGone([at(1), at(2)], [at(1), at(2)]), 'reissued, then lost: one game').toBe(1);
    expect(unexplainedGone([at(1), at(1, null, 2)], [at(1), at(2, 1, 3), at(2, null, 2)]), 'other clubs, or no clubs').toBe(2);
  });

  it('reads the clubs of a concluded record, so a game first seen as a result still explains its old id', () => {
    const feed = readJson('tests', 'fixtures', 'afl_api', 'seasons', '00-season-matches-2026.raw.json') as { matches: unknown[] };
    const stage = stageAflApiFixtureFeed(feed.matches, ctx, { season: 2026 });
    expect(stage.completedOrDeferredClubs.map((c) => c.providerId)).toEqual([...stage.completed]);
    for (const c of stage.completedOrDeferredClubs) expect(c.homeClubHist).not.toBe(c.awayClubHist);
  });

  it('parses a mass acknowledgement only as the exact number and feed the refusal printed (AFLDB-ISSUE-433)', () => {
    const parse = (...more: string[]) => parseFixtureScheduleArgs(['--label', 's', '--dry-run', ...more]).acknowledge;
    expect(parse()).toEqual({});
    expect(parse('--acknowledge-mass-disappearance', '72:0123456789ab', '--acknowledge-mass-club-change', '3:0123456789ab')).toEqual({
      massDisappearance: { count: 72, feed: '0123456789ab' }, massClubChange: { count: 3, feed: '0123456789ab' },
    });
    for (const bad of ['72', '72:', '0:0123456789ab', '72:0123456789a', '72:0123456789abc', '72:0123456789AB', 'all:0123456789ab']) {
      expect(() => parse('--acknowledge-mass-disappearance', bad), bad).toThrow(/needs <number>/);
    }
    expect(() => parse('--acknowledge-mass-disappearance')).toThrow(/needs a value/);
  });

  it('parses one accepted reversal only as the exact id and feed that the held row printed (AFLDB-ISSUE-437)', () => {
    const flag = '--accept-reversed-sides';
    const parse = (...more: string[]) => parseFixtureScheduleArgs(['--label', 's', '--dry-run', ...more]).acknowledge;
    expect(parse(flag, 'CD_M20270140101:0123456789ab')).toEqual({ reversedSides: { providerId: 'CD_M20270140101', feed: '0123456789ab' } });
    for (const bad of ['CD_M20270140101', 'CD_M20270140101:', ':0123456789ab', 'all:0123456789ab', '2027:0123456789ab', 'CD_M1,CD_M2:0123456789ab',
      'CD_M1:0123456789a', 'CD_M1:0123456789abc', 'CD_M1:0123456789AB', ' CD_M1:0123456789ab', 'CD_M*:0123456789ab', 'CD_M1:0123456789ab\n']) {
      expect(() => parse(flag, bad), bad).toThrow(/needs <one provider match id>/);
    }
    expect(() => parse(flag)).toThrow(/needs a value/);
    expect(() => parse(flag, 'CD_M1:0123456789ab', flag, 'CD_M2:0123456789ab')).toThrow(/one game per run/);
    expect(() => parse(flag, 'CD_M1:0123456789ab', flag, 'CD_M1:0123456789ab')).toThrow(/one game per run/);
    expect(() => parseFixtureScheduleArgs(['--label', 's', '--validate-only', flag, 'CD_M1:0123456789ab'])).toThrow(/reads no stored fixture/);
  });

  it('prints what an accepted reversal changes, or that another rule held it (AFLDB-ISSUE-437)', () => {
    const base = { status: 'dry_run', refusals: [], actions: [], unmentionedOwnedRows: [], possiblyReidentified: [], held: [], clashes: [], batchId: null } as const;
    const reversal = { providerId: 'CD_M1', before: 'Round 1, A v B (2026-05-14)', after: 'Round 1, B v A (2026-05-15)', changes: {} } as const;
    expect(describeOutcome({ ...base, acceptedReversal: { ...reversal, result: 'updated' } }).join('\n'))
      .toContain('ACCEPTED REVERSED SIDES CD_M1: Round 1, A v B (2026-05-14) -> Round 1, B v A (2026-05-15)');
    expect(describeOutcome({ ...base, acceptedReversal: { ...reversal, result: 'held' } }).join('\n')).toMatch(/REVERSED SIDES NOT APPLIED CD_M1: .*It stays Round 1, A v B/);
  });

  it('the Brownlow vote chain never reaches this settle or the fixtures table (AFLDB-ISSUE-433)', () => {
    const chain = readFileSync(join(root, 'deploy', 'afldb-settle-afl-api-brownlow.sh'), 'utf8');
    expect(chain).toContain('tools/current-season/settle-afl-api-fixtures.ts');
    expect(chain).not.toContain('settle-afl-api-fixture-schedule');
    // Walk every relative and '@/' import of the four tools it runs.
    const seen = new Set<string>();
    const queue = [...chain.matchAll(/tools\/current-season\/[a-z-]+\.ts/g)].map((m) => join(root, m[0]));
    expect(new Set(queue).size).toBeGreaterThanOrEqual(4);
    while (queue.length > 0) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      expect(code, `${file} must not touch the fixtures table`).not.toMatch(/\b(FROM|JOIN|INTO|UPDATE)\s+fixtures\b/);
      for (const [, spec] of code.matchAll(/(?:from|import)\s*\(?\s*'((?:\.|@\/)[^']*)'/g)) {
        const target = spec.startsWith('@/') ? join(root, 'src', spec.slice(2)) : join(file, '..', spec);
        const hit = [target, `${target}.ts`, `${target}.tsx`, join(target, 'index.ts')].find((p) => /\.tsx?$/.test(p) && existsSync(p));
        if (hit !== undefined) queue.push(hit);
      }
    }
    expect(seen.size).toBeGreaterThan(10);
    expect([...seen].filter((f) => /afl-api-fixture-writer|fixture-schedule/.test(f))).toEqual([]);
  });

  it('parses only the documented flags, one mode, exact acknowledgements', () => {
    expect(parseFixtureScheduleArgs(['--label', 's', '--apply', '--acknowledge-unobserved-status', 'POSTPONED,CANCELLED']))
      .toEqual({ label: 's', mode: 'apply', acknowledged: new Set(['POSTPONED', 'CANCELLED']), acknowledge: {} });
    expect(() => parseFixtureScheduleArgs(['--label', 's', '--apply', '--dry-run'])).toThrow(/Exactly one/);
    expect(() => parseFixtureScheduleArgs(['--label', '../x', '--apply'])).toThrow(/directory name/);
    expect(() => parseFixtureScheduleArgs(['--label', 's', '--apply', '--force'])).toThrow(/Unknown argument/);
    expect(() => parseFixtureScheduleArgs(['--label', 's', '--apply', '--acknowledge-unobserved-status', 'VOID'])).toThrow(/acknowledgeable/);
  });

  it('refuses a sealed season, then the ingestion gate, before any database client exists', async () => {
    const seasons = JSON.parse(readFileSync(join(root, 'data', 'reference', 'seasons.json'), 'utf8')) as Record<string, unknown>;
    const run = (registry: Record<string, unknown>) => {
      const projectRoot = snapshotRoot();
      writeFileSync(join(projectRoot, 'data', 'reference', 'seasons.json'), JSON.stringify(registry));
      return runFixtureScheduleCli(['--label', 'snap-1', '--dry-run'], {
        projectRoot, log: () => {}, ingestionControls: { currentSeasonEnabled: false } as never,
      });
    };
    // SYNTHETIC registry: 2026 no longer in progress, so it is sealed.
    await expect(run({ ...seasons, last_season: 2026, in_progress_seasons: [] })).rejects.toThrow(/seal/i);
    await expect(run({ ...seasons, last_season: 2026, in_progress_seasons: [2026] })).rejects.toThrow(/ingestion is disabled/);
  });
});
