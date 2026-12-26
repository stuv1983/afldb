// lib | The read-time played resolution of a fixture, shared by the admin and public readers
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { FixtureStatus } from '@/lib/fixtures/spec';

/**
 * AFLDB-ISSUE-162 §18 (D-6) played resolution, moved here verbatim from `src/db/queries/admin-fixtures.ts` by
 * AFLDB-ISSUE-411 so the public fixture reader (`src/db/queries/fixtures.ts`) and the admin contract decide "played"
 * with ONE definition. `admin-fixtures.ts` re-exports every name below, so its consumers are unchanged.
 *
 * No `server-only` here and nothing that would want it: a pure decision over four counts and the constant text of
 * the read-only SQL fragment that produces them. Neither opens a connection.
 */

/**
 * `ambiguous`: more than one result could be this fixture, or its own provider id does not settle it. Every other fixture
 * that no result is shown to be is `unplayed`, with a {@link PlayedReason} when an operator should look (AFLDB-ISSUE-429).
 */
export type PlayedState = 'unplayed' | 'played' | 'played_home_away_differs' | 'ambiguous';

/** Why a fixture is `ambiguous`, or why an `unplayed` one needs a look; otherwise null. Shown to operators, never public. */
export type PlayedReason =
  /** `ambiguous`: more than one result for this season, round and pair. */
  | 'several_candidates'
  /** `ambiguous`: two or more results carry this fixture's provider match id. */
  | 'duplicate_provider_id'
  /** `ambiguous`: the result with this fixture's provider match id is between other clubs. */
  | 'provider_id_club_conflict'
  /** `unplayed`: the only result for this season, round and pair carries a DIFFERENT provider match id. */
  | 'provider_id_contradicts'
  /** `unplayed`: that result is another fixture's by provider match id. */
  | 'claimed_by_provider_id'
  /** `unplayed`: another fixture claims the same result by season, round and pair. */
  | 'competing_fixtures'
  /** `unplayed`: that result has another date and no id confirms it, so it may be another meeting moved into the round. */
  | 'date_not_confirmed'
  /** `unplayed`: the clubs have another meeting that result could be, and no provider match id tells them apart. */
  | 'meetings_not_distinguished'
  /** `unplayed`: two entries that look like one game, the other one played under its own id. Never proof of a replacement. */
  | 'possible_replacement'
  /** `unplayed`: another meeting of these clubs might be this game, and nothing stored can tell. */
  | 'uncertain_other_meeting';

export const PLAYED_REASON_TEXT: Readonly<Record<PlayedReason, string>> = {
  several_candidates: 'More than one played match has this season, round and pair of clubs.',
  duplicate_provider_id: 'More than one played match carries this fixture’s provider match id.',
  provider_id_club_conflict: 'The played match with this fixture’s provider match id is between other clubs.',
  provider_id_contradicts: 'The played match in this round carries a different provider match id.',
  claimed_by_provider_id: 'The played match in this round belongs to another fixture by provider match id.',
  competing_fixtures: 'Another fixture claims the same played match by season, round and clubs.',
  date_not_confirmed: 'Uncertain: these clubs have a played match in this round, but on another date and with no provider match id to confirm it.',
  meetings_not_distinguished: 'Uncertain: these clubs have another meeting that this played match could be, and no provider match id tells the two apart.',
  possible_replacement: 'Uncertain: these clubs played on this date under another provider match id. The provider may have replaced this fixture, or its stored date may be out of date.',
  uncertain_other_meeting: 'Uncertain: these clubs also meet in another round. It may be a separate game or this one moved; AFLDB cannot tell.',
};

/**
 * The administrator's sentence that names the other meeting of `meetings_not_distinguished`, and what settles it when that
 * meeting is only an administrator's entry. Voiding is suggested for a mistake alone: AFLDB never decides that it is one.
 */
export function otherMeetingText(other: FixtureIdentityFact | MatchIdentityFact): string {
  const where = `round ${other.roundCode}, ${other.matchDate ?? 'date not known'}`;
  const id = other.providerMatchId;
  if (!('fixtureKey' in other)) return `The other meeting is match ${other.id}: ${where}, ${id === null ? 'no provider match id' : `provider match ${id}`}.`;
  return id !== null ? `The other meeting is the fixture of ${where}, provider match ${id}.`
    : `The other meeting is an administrator’s fixture of ${where}. If it was entered by mistake, void it: AFLDB then checks this fixture again without it.`;
}

export type PlayedCandidates = {
  status: FixtureStatus;
  exactCount: number;
  exactMatchId: number | null;
  swappedCount: number;
  swappedMatchId: number | null;
  /** The provider-match-id evidence ({@link fixtureIdentityEvidence}); absent = no identity evidence was read. */
  identity?: FixtureIdentityEvidence | null;
};

export type PlayedResolution = {
  state: PlayedState;
  /** The played `matches.id`, at READ TIME only. Never stored on the fixture. */
  matchId: number | null;
};

export type PlayedBinding = PlayedResolution & {
  /** What bound it: the provider match id, or season + round + pair. Null when nothing did. */
  via: 'provider_id' | 'round_pair' | null;
  reason: PlayedReason | null;
};

/**
 * THE played-resolution decision, as a pure function over the counts the SQL fragment below produces and the
 * provider-match-id evidence. Every read and the write-time `played_locked` check go through it, so they cannot
 * disagree. Nothing is ever written by it.
 *
 * AFLDB-ISSUE-429 (owner, 24 Dec 2026: "authoritative provider match ID binding"). In this order:
 *
 * 1. PROVIDER MATCH ID. A provider fixture and a result the provider's own settle created carry the same stable id
 *    (`source_record_id` under source `afl_api`). One result with the fixture's id, between the same clubs, IS the
 *    game, whatever round, date, venue or home/away designation either row holds. Two results with the id, or one
 *    between other clubs, bind nothing.
 * 2. FALLBACK, only when no result carries the fixture's id: the AFLDB-ISSUE-162 D-6 rule over EXACT season, EXACT
 *    `round_code` and EXACT club ids:
 *
 *        exact 1, swapped 0  ->  played                     (exactMatchId)
 *        exact 0, swapped 1  ->  played_home_away_differs   (swappedMatchId)
 *        exact 0, swapped 0  ->  unplayed
 *        anything else       ->  ambiguous, linked to NOTHING
 *
 *    ONE exact candidate is not enough on its own: a competing swapped candidate means two different `matches` rows
 *    could each be this fixture, and preferring the exact one is precisely the guess D-6 forbids. The single candidate
 *    is also refused when an id contradicts it, when another fixture claims it, or when the clubs have another meeting
 *    that it could be ({@link fixtureIdentityEvidence}).
 * 3. Everything else stays `unplayed`, with a reason when an operator should look ({@link fixtureIdentityEvidence}).
 *    Owner, 24 Dec 2026: data integrity takes priority over classifying a fixture as replaced. Stored rounds and dates can
 *    be out of date, so a result that is not shown to be this fixture's never hides it or changes its public status.
 *
 * Names are never compared, and a date never BINDS anything (a reschedule changes it); a date that disagrees can only stop
 * the fallback from binding.
 *
 * A `void` fixture resolves to `unplayed`: a row entered in error is not a record of anything, so it must not claim a
 * real result.
 */
export function resolveBinding(input: PlayedCandidates): PlayedBinding {
  const none = (state: PlayedState, reason: PlayedReason | null = null): PlayedBinding => (
    { state, matchId: null, via: null, reason });
  if (input.status === 'void') return none('unplayed');

  const id = input.identity ?? null;
  if (id?.byId === 'duplicate') return none('ambiguous', 'duplicate_provider_id');
  if (id?.byId === 'club_conflict') return none('ambiguous', 'provider_id_club_conflict');
  if (id?.byId === 'exact') return { state: 'played', matchId: id.byIdMatchId, via: 'provider_id', reason: null };
  if (id?.byId === 'swapped') {
    return { state: 'played_home_away_differs', matchId: id.byIdMatchId, via: 'provider_id', reason: null };
  }

  const candidates = input.exactCount + input.swappedCount;
  if (candidates > 1) return none('ambiguous', 'several_candidates');
  if (candidates === 1) {
    // The result may be another meeting's, moved into this round while this row is out of date: this one is still to be
    // played as far as anything stored shows. A cancelled fixture stays cancelled; it gives a reason only when that result
    // might still be its own (review L-9).
    if (id?.candidate === 'live_fixture_holds_it') return none('unplayed');
    if (id?.candidate) {
      const itsOwn = id.candidate === 'date_not_confirmed' || id.candidate === 'meetings_not_distinguished';
      return none('unplayed', input.status === 'cancelled' && !itsOwn ? null : id.candidate);
    }
    return input.exactCount === 1
      ? { state: 'played', matchId: input.exactMatchId, via: 'round_pair', reason: null }
      : { state: 'played_home_away_differs', matchId: input.swappedMatchId, via: 'round_pair', reason: null };
  }
  return none('unplayed', input.status === 'scheduled' ? id?.uncertain ?? null : null);
}

/** {@link resolveBinding}'s state and match alone. */
export function resolvePlayed(input: PlayedCandidates): PlayedResolution {
  const { state, matchId } = resolveBinding(input);
  return { state, matchId };
}

/** True when a resolution has bound the fixture to a real played match. */
export function isPlayedState(state: PlayedState): boolean {
  return state === 'played' || state === 'played_home_away_differs';
}

/**
 * The SQL half of the §18 FALLBACK (season + round + pair), as a LATERAL that yields the four counts
 * {@link resolveBinding} decides from. `f` must be the `fixtures` alias in the
 * enclosing query.
 *
 * Read-only by construction — it is a SELECT — and it touches `matches` on
 * nothing but `season`, `round_code` and the two club ids. `ix_matches_season_round`
 * already covers the leading columns.
 */
export const PLAYED_RESOLUTION_LATERAL = `
  LEFT JOIN LATERAL (
    SELECT
      (count(*) FILTER (WHERE m.home_club_id = f.home_club_id))::int AS "exactCount",
      (min(m.id) FILTER (WHERE m.home_club_id = f.home_club_id))::int AS "exactMatchId",
      (count(*) FILTER (WHERE m.home_club_id = f.away_club_id))::int AS "swappedCount",
      (min(m.id) FILTER (WHERE m.home_club_id = f.away_club_id))::int AS "swappedMatchId"
      FROM matches m
     WHERE m.season = f.season
       AND m.round_code = f.round_code
       AND ((m.home_club_id = f.home_club_id AND m.away_club_id = f.away_club_id)
         OR (m.home_club_id = f.away_club_id AND m.away_club_id = f.home_club_id))
  ) pl ON true`;

// --- provider match identity (AFLDB-ISSUE-429) ------------------------------

/** The source whose `source_record_id` is a stable provider match id on both `fixtures` and `matches`. */
export const PROVIDER_MATCH_SOURCE_KEY = 'afl_api';

/**
 * One season's (or later) results as identity facts: a plain SELECT read ONCE per page beside the fixtures, never per
 * fixture. `providerMatchId` is NULL for a result another source owns (AFL Tables and administrator rows keep their own
 * record id in `source_record_id`), so a foreign id is never compared with a provider id. Append the WHERE clause.
 */
export const MATCH_IDENTITY_SELECT = `
  SELECT m.id::int AS id, m.season::int AS season, m.round_code AS "roundCode", m.round_type::text AS "roundType",
         m.match_date::text AS "matchDate", m.match_time AS "matchTime", m.venue_id AS "venueId",
         m.home_club_id AS "homeClubId", m.away_club_id AS "awayClubId",
         CASE WHEN ms.key = '${PROVIDER_MATCH_SOURCE_KEY}' THEN m.source_record_id END AS "providerMatchId"
    FROM matches m
    LEFT JOIN sources ms ON ms.id = m.source_id`;

export type MatchIdentityFact = {
  id: number;
  season: number;
  roundCode: string;
  roundType: string;
  matchDate: string | null;
  matchTime: string | null;
  venueId: number | null;
  homeClubId: number;
  awayClubId: number;
  providerMatchId: string | null;
};

/** What the evidence needs of a fixture (void rows are ignored). */
export type FixtureIdentityFact = {
  fixtureKey: string;
  season: number;
  roundCode: string;
  roundType: string;
  matchDate: string | null;
  status: FixtureStatus;
  homeClubId: number | null;
  awayClubId: number | null;
  /** The provider match id of a provider-owned fixture; null for an administrator's fixture. */
  providerMatchId: string | null;
  /** The writer's `postponed:` / `rescheduled:` markers. */
  postponed: boolean;
  rescheduled: boolean;
};

export type FixtureIdentityEvidence = {
  /** The results carrying this fixture's provider match id. `none` also when the fixture has no provider id. */
  byId: 'none' | 'exact' | 'swapped' | 'club_conflict' | 'duplicate';
  byIdMatchId: number | null;
  /** What stands against the single season + round + pair candidate; null when nothing does. */
  candidate: 'provider_id_contradicts' | 'claimed_by_provider_id' | 'competing_fixtures' | 'live_fixture_holds_it' | 'date_not_confirmed'
    | 'meetings_not_distinguished' | null;
  /** A hint for the operator that an unbound scheduled fixture's game may be recorded elsewhere. Changes no state. */
  uncertain: 'possible_replacement' | 'uncertain_other_meeting' | null;
  /** The result the `candidate` or `uncertain` evidence is about, for the operator. Never a binding. */
  relatedMatchId: number | null;
  /** With `meetings_not_distinguished`: the stored row that the result could belong to instead (a fixture before a result). */
  otherMeeting?: { fixtureKey: string } | { matchId: number };
  /** Scheduled, dated, and more than {@link RESULT_GRACE_DAYS} whole days past with no result bound. */
  overdue: boolean;
};

/** Results are settled nightly, so a fixture is overdue only after this many whole days without one. */
export const RESULT_GRACE_DAYS = 2;

function isOverdue(matchDate: string | null, todayUtc: string): boolean {
  if (matchDate === null) return false;
  const day = Date.parse(`${matchDate}T00:00:00Z`);
  const today = Date.parse(`${todayUtc}T00:00:00Z`);
  return (today - day) / 86_400_000 > RESULT_GRACE_DAYS;
}

/**
 * The identity evidence of every fixture, from the season's fixtures and results already in memory (one pass over
 * each; no query and no per-row lookup). `todayUtc` is `YYYY-MM-DD`, today unless given.
 *
 * A result in the fixture's own round that is not shown to be its game is kept in `candidate`. With no provider id to confirm
 * it, a result on another date is not taken when the fixture has a provider id (its settle keeps the date current) or when
 * the clubs hold another fixture still without a result; nor is one with home and away reversed in the latter case.
 *
 * Nor is a result on the fixture's own date taken while it could be ANOTHER MEETING of the clubs (`meetings_not_distinguished`):
 * the league can exchange the round and date of two meetings while the stored fixtures are out of date. Only two stored facts
 * tell meetings apart: provider match ids, and the home side, which a reschedule rarely changes (when it does and the stored row is
 * out of date, a wrong link is still possible: known limit 2 in docs/v2/evidence/cycle-20261226/429). Another fixture or result
 * of the pair (same round type) with the result's own home side, or any other when the result's sides are not this
 * fixture's, therefore stops the link, whether or not that meeting has been played. It does not when ids already prove it
 * is a different game from this one. Round, date and venue are never such proof: a reschedule changes all three.
 *
 * `uncertain` is only for a scheduled home-and-away fixture between two clubs that no result binds. It is a hint and never
 * proof, because a stored date or round can be out of date, or the provider's last feed incomplete: the league swaps two
 * meetings, one result is settled, and the unplayed game still holds the played one's date (rev-429 M-1).
 * - `possible_replacement`: the pair's only result on this fixture's date has another provider id, and that id's own
 *   fixture is held, scheduled, with the same home side on that date. A re-identified game looks exactly like this.
 * - `uncertain_other_meeting`: any other result on this fixture's date; or, for an overdue or postponed fixture only, a
 *   result no other fixture accounts for, or another meeting with the same home side that is played or marked
 *   rescheduled. An ordinary second meeting looks like this too (same home side twice: 2023, 2024, 2026).
 * The fixture keeps its public status and is never bound, hidden or deleted (D-229-8).
 */
export function fixtureIdentityEvidence(
  fixtures: readonly FixtureIdentityFact[], matches: readonly MatchIdentityFact[],
  todayUtc: string = new Date().toISOString().slice(0, 10),
): Map<string, FixtureIdentityEvidence> {
  const pairKey = (season: number, a: number, b: number) => `${season}|${Math.min(a, b)}|${Math.max(a, b)}`;
  const group = <T>(rows: readonly T[], keyOf: (row: T) => string | null): Map<string, T[]> => {
    const out = new Map<string, T[]>();
    for (const row of rows) {
      const key = keyOf(row);
      if (key === null) continue;
      const held = out.get(key);
      if (held) held.push(row); else out.set(key, [row]);
    }
    return out;
  };
  const live = fixtures.filter((f) => f.status !== 'void');
  const matchesById = group(matches, (m) => (m.providerMatchId === null ? null : `${m.season}|${m.providerMatchId}`));
  const matchesByPair = group(matches, (m) => pairKey(m.season, m.homeClubId, m.awayClubId));
  const fixturesByPair = group(live, (f) => (
    f.homeClubId === null || f.awayClubId === null ? null : pairKey(f.season, f.homeClubId, f.awayClubId)));

  const idMatches = (f: FixtureIdentityFact) => (
    f.providerMatchId === null ? [] : matchesById.get(`${f.season}|${f.providerMatchId}`) ?? []);
  const idsDiffer = (f: FixtureIdentityFact, m: MatchIdentityFact) => (
    f.providerMatchId !== null && m.providerMatchId !== null && f.providerMatchId !== m.providerMatchId);
  const ownsById = (f: FixtureIdentityFact, m: MatchIdentityFact) => (
    f.providerMatchId !== null && f.providerMatchId === m.providerMatchId);
  /** `f` (already the same season and pair as `m`) claims `m` by the fallback rule. */
  const claimsByRound = (f: FixtureIdentityFact, m: MatchIdentityFact) => (
    f.roundCode === m.roundCode && !idsDiffer(f, m) && idMatches(f).length === 0);

  const out = new Map<string, FixtureIdentityEvidence>();
  for (const f of live) {
    const evidence: FixtureIdentityEvidence = {
      byId: 'none', byIdMatchId: null, candidate: null, uncertain: null, relatedMatchId: null, overdue: false,
    };
    out.set(f.fixtureKey, evidence);

    const own = idMatches(f);
    if (own.length > 1) { evidence.byId = 'duplicate'; evidence.relatedMatchId = own[0].id; continue; }
    if (own.length === 1) {
      const [m] = own;
      evidence.byId = m.homeClubId === f.homeClubId && m.awayClubId === f.awayClubId ? 'exact'
        : m.homeClubId === f.awayClubId && m.awayClubId === f.homeClubId ? 'swapped' : 'club_conflict';
      if (evidence.byId === 'club_conflict') evidence.relatedMatchId = m.id; else evidence.byIdMatchId = m.id;
      continue;
    }

    const pair = f.homeClubId === null || f.awayClubId === null ? null : pairKey(f.season, f.homeClubId, f.awayClubId);
    const rivals = pair === null ? [] : fixturesByPair.get(pair)!.filter((g) => g.fixtureKey !== f.fixtureKey);
    const results = pair === null ? [] : matchesByPair.get(pair) ?? [];
    const inRound = results.filter((m) => m.roundCode === f.roundCode);
    const sameSides = (o: { homeClubId: number | null; awayClubId: number | null }) => (
      o.homeClubId === f.homeClubId && o.awayClubId === f.awayClubId);
    const overdue = f.status === 'scheduled' && isOverdue(f.matchDate, todayUtc);
    if (inRound.length > 0) {
      const [m] = inRound;
      if (inRound.length === 1) {
        const claimants = rivals.filter((g) => claimsByRound(g, m));
        const openRival = rivals.some((g) => (
          g.status === 'scheduled' && idMatches(g).length === 0 && !results.some((r) => r.id !== m.id && claimsByRound(g, r))));
        // Another meeting `m` could be. With a provider id on `f`, a fixture whose own id has its result, or a result with
        // another id, is proven to be a different game; an administrator's fixture has no id to prove that with.
        const couldBe = (o: { homeClubId: number | null; awayClubId: number | null }) => (
          !sameSides(m) || (o.homeClubId === m.homeClubId && o.awayClubId === m.awayClubId));
        const otherFixture = rivals.find((g) => (
          g.roundType === m.roundType && couldBe(g) && (g.status === 'scheduled' || f.status === 'cancelled')
            && !(f.providerMatchId !== null && results.some((r) => ownsById(g, r)))));
        const otherResult = results.find((r) => r.id !== m.id && r.roundType === m.roundType && couldBe(r) && !idsDiffer(f, r));
        const otherMeeting = otherFixture ? { fixtureKey: otherFixture.fixtureKey } : otherResult ? { matchId: otherResult.id } : null;
        const otherDate = f.matchDate === null || f.matchDate !== m.matchDate;
        evidence.candidate = idsDiffer(f, m) ? 'provider_id_contradicts'
          : rivals.some((g) => ownsById(g, m)) ? 'claimed_by_provider_id'
            : f.status === 'cancelled' && claimants.some((g) => g.status === 'scheduled') ? 'live_fixture_holds_it'
              : claimants.some((g) => f.status === 'cancelled' || g.status === 'scheduled') ? 'competing_fixtures'
                : (otherDate && (f.providerMatchId !== null || openRival)) || (!sameSides(m) && openRival) ? 'date_not_confirmed'
                  : otherMeeting ? 'meetings_not_distinguished' : null;
        if (evidence.candidate !== null) { evidence.relatedMatchId = m.id; evidence.overdue = overdue; }
        if (evidence.candidate === 'meetings_not_distinguished' && otherMeeting !== null) evidence.otherMeeting = otherMeeting;
      }
      continue;
    }

    if (f.status !== 'scheduled') continue;
    evidence.overdue = overdue;
    if (f.roundType !== 'home_and_away') continue;
    const stale = overdue || f.postponed;
    const others = results.filter((m) => m.roundType === 'home_and_away');
    const sameDay = f.matchDate === null ? [] : others.filter((m) => m.matchDate === f.matchDate);
    if (sameDay.length > 0) {
      const [m] = sameDay;
      evidence.relatedMatchId = m.id;
      const oneGameTwice = sameDay.length === 1 && idsDiffer(f, m) && sameSides(m) && rivals.some((g) => (
        ownsById(g, m) && g.status === 'scheduled' && g.matchDate === m.matchDate && sameSides(g)));
      evidence.uncertain = oneGameTwice ? 'possible_replacement' : 'uncertain_other_meeting';
      continue;
    }
    if (!stale) continue;
    const similar = others.find((m) => (
      !rivals.some((g) => ownsById(g, m) || claimsByRound(g, m)) || (idsDiffer(f, m) && sameSides(m))));
    const movedMeeting = rivals.some((g) => g.status === 'scheduled' && g.rescheduled
      && f.providerMatchId !== null && g.providerMatchId !== null && g.roundType === 'home_and_away'
      && g.roundCode !== f.roundCode && sameSides(g));
    if (similar !== undefined || movedMeeting) evidence.uncertain = 'uncertain_other_meeting';
    if (similar) evidence.relatedMatchId = similar.id;
  }
  return out;
}
