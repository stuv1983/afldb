// lib | Public fixture presentation model: states, dates, times, zones, round grouping
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { FixtureRoundType, FixtureStatus } from '@/lib/fixtures/spec';
import { resolvePlayed, type FixtureIdentityEvidence } from '@/lib/fixtures/played';
import { clubPath, formatRound, formatRoundShort, matchPath, seasonPath, venuePath } from '@/lib/format';

/**
 * AFLDB-ISSUE-411: the public AFL fixture, as every design presents it.
 *
 * One pure model (no SQL, no `server-only`, no request read) turns a stored `fixtures` row into the facts a page
 * prints, so Classic and the three designs cannot disagree about what a fixture says: they differ only in layout.
 *
 * THE RULES (binding, from the issue record and the owner's overnight brief of 22 Dec 2026):
 * - Nothing is invented. A NULL date is "Date TBC", a NULL time "TBC", a NULL venue "Venue TBC"; never a sentinel
 *   date, never midnight, never 0.
 * - A time is the stored venue-local HH:MM, shown as it was recorded with the venue. It is labelled with a zone
 *   abbreviation ONLY when the venue's zone is established from stored data (`venues.state` of an Australian venue,
 *   see {@link venueTimeZone}); otherwise "local time". It is never assumed to be Melbourne time and never converted
 *   to the reader's zone.
 * - A participant that is not yet a club is the provider's label verbatim ("Winner of QF1"); a label is never a club.
 * - "Played" is the read-time resolution of AFLDB-ISSUE-162 §18 and AFLDB-ISSUE-429 ({@link resolvePlayed}: provider
 *   match id first, then season + round + pair); a played fixture links to its match and is never also upcoming. A
 *   fixture is never presented as played on any other evidence.
 * - A fixture whose date is more than two days past with no result bound to it is `unresolved` (AFLDB-ISSUE-429): it stays
 *   on the season page as "No linked result". The wording claims only what is known. Evidence that another result may be
 *   this game never changes the public status: it is an operator diagnostic.
 * - `void` is never shown (the reader excludes it). `cancelled` is shown as a generic status only ("Cancelled", or
 *   "Abandoned" for the writer's abandoned marker): no free-text reason is public (owner decision B, 23 Dec 2026
 *   evening, which answers D-411-12), and the public reader never selects the reason text.
 * - Postponed and rescheduled (AFLDB-ISSUE-411 D-411-5, owner 24 Dec 2026) are shown ONLY from the writer's explicit
 *   markers (the reader's `postponed` / `rescheduled` booleans): "Postponed" with the date as stored (cleared, so "Date
 *   TBC"); "Rescheduled" beside the latest confirmed date and time. A fixture with no date, time, participant or result
 *   is never presented as postponed for that reason alone.
 */

/** A fixture row as `src/db/queries/fixtures.ts` reads it (void already excluded). */
export type PublicFixtureRow = {
  fixtureKey: string;
  season: number;
  roundCode: string;
  roundNumber: number | null;
  roundType: FixtureRoundType;
  /** `YYYY-MM-DD`, venue-local; NULL = TBC. */
  matchDate: string | null;
  /** Venue-local `HH:MM` as stored; NULL = TBC. */
  matchTime: string | null;
  venueSlug: string | null;
  /** `venues.canonical_name` for a mapped venue, else the stored `venue_raw`; NULL = TBC. */
  venueName: string | null;
  venueState: string | null;
  venueCountry: string | null;
  homeClubId: number | null;
  homeClubSlug: string | null;
  homeClubName: string | null;
  homePlaceholder: string | null;
  awayClubId: number | null;
  awayClubSlug: string | null;
  awayClubName: string | null;
  awayPlaceholder: string | null;
  status: FixtureStatus;
  /**
   * A `cancelled` row carrying the AFL API writer's abandoned marker (`status_reason` starting `abandoned:`), computed in
   * SQL: the reason text itself never leaves the database on a public path (owner decision B).
   */
  abandoned: boolean;
  /** A `scheduled` row carrying the writer's `postponed:` marker (SQL-computed; AFLDB-ISSUE-411 D-411-5). */
  postponed: boolean;
  /** A dated `scheduled` row carrying the writer's `rescheduled:` marker (SQL-computed; AFLDB-ISSUE-411 D-411-5). */
  rescheduled: boolean;
  confirmation: 'confirmed' | 'unconfirmed';
  /** The §18 counts (`PLAYED_RESOLUTION_LATERAL`). */
  exactCount: number;
  exactMatchId: number | null;
  swappedCount: number;
  swappedMatchId: number | null;
  /** The provider-match-id evidence (AFLDB-ISSUE-429). It holds states and match ids only, never a provider id. */
  identity?: FixtureIdentityEvidence | null;
};

/**
 * - `scheduled`: planned and confirmed.
 * - `unconfirmed`: planned, the provider has not confirmed its details (migration 118). Still a scheduled fixture.
 * - `postponed`: still scheduled, but the provider explicitly postponed it (the writer's marker); its date is TBC.
 * - `rescheduled`: scheduled and confirmed, with a confirmed date the provider moved or labels "Rescheduled Match"
 *   (the writer's marker); the date and time shown are the latest confirmed ones.
 * - `cancelled`: a real scheduled event that did not happen. It reads "Cancelled" or "Abandoned" alone, whoever wrote
 *   it; an administrator's reason is an internal record and is never public (owner decision B, 23 Dec 2026).
 * - `played`: exactly one `matches` row is this fixture (§18, by provider match id first); links to it.
 * - `unresolved`: nothing is bound and its date is more than two days past. Never upcoming (ISSUE-429).
 * - `result-recorded`: THIS fixture's own season, round and club pair (or its own provider id) has a result that cannot
 *   be bound to it alone: more than one, or one between other clubs (ambiguous). It links to the season's results and is never upcoming; no single match is guessed. Results elsewhere
 *   in the round never make a fixture "recorded" (AFLDB-ISSUE-411 review L-1).
 *
 * Precedence: played (its own single result; the result is the authority, even over a stored cancellation) >
 * cancelled > result-recorded > unresolved > postponed > unconfirmed > rescheduled (needs a confirmed date) > scheduled.
 */
export type FixtureState =
  | 'scheduled' | 'unconfirmed' | 'postponed' | 'rescheduled' | 'cancelled' | 'played' | 'result-recorded' | 'unresolved';

export type FixtureSide =
  | { kind: 'club'; id: number; name: string; href: string }
  | { kind: 'label'; label: string };

export type FixtureView = {
  key: string;
  season: number;
  roundCode: string;
  roundLabel: string;
  roundShort: string;
  /** The round section's id on `/seasons/[year]/fixtures`. */
  anchor: string;
  /** `YYYY-MM-DD` for `<time dateTime>`, or null. */
  date: string | null;
  /** "Fri 5 Mar", or "Date TBC". */
  dateText: string;
  /** "Fri 5 Mar 2027", or "Date TBC". */
  dateTextLong: string;
  /** "7:40 pm", or "TBC" (a date with no time, or no date). */
  timeText: string;
  /** "AEDT" where the zone is established, "local time" otherwise; null when there is no time to qualify. */
  zoneText: string | null;
  home: FixtureSide;
  away: FixtureSide;
  /** Null = venue TBC. */
  venue: { name: string; href: string | null } | null;
  state: FixtureState;
  statusText: string;
  /**
   * "Postponed" or "Rescheduled" for a fixture in that state, else null; the club panel puts "No result yet" or "Check date" on
   * a game whose stored date has passed (AFLDB-ISSUE-438). Lists with no status column (the club panel)
   * print it beside the date so the indicator is never lost.
   */
  scheduleTag: string | null;
  /** `/matches/<id>` (played) or `/seasons/<year>` (result recorded, or unresolved with a related result); else null. */
  resultHref: string | null;
  resultLabel: string | null;
};

export type FixtureRoundGroup = {
  roundCode: string;
  label: string;
  short: string;
  anchor: string;
  fixtures: FixtureView[];
};

/** Not-yet-known values, worded once. */
export const DATE_TBC = 'Date TBC';
export const TIME_TBC = 'TBC';
export const VENUE_TBC = 'Venue TBC';
export const LOCAL_TIME = 'local time';

/** The page's standing note: what a fixture is, and what its times mean. Every presentation prints it verbatim. */
export const FIXTURE_NOTE = 'The schedule as recorded in AFLDB. Each time is local to the venue and is labelled with '
  + 'the venue’s time zone only where AFLDB records it. A fixture is a plan, not a result: nothing here counts in '
  + 'ladders, records or statistics, and a match links to its result once it has been played.';

/**
 * The season's fixture page, or one club's whole season on it (`?club=<slug>`, owner decision A). The club form is
 * served by a force-dynamic child route through a `beforeFiles` rewrite (`next.config.ts`), so the cached page
 * without the parameter is unchanged and no ISR entry is ever written per parameter value (AFLDB-ISSUE-357).
 *
 * **Rule: never navigate to a club path (`fixturesPath(season, slug)`) with `next/link`, `router.push` or any other
 * client navigation; use a plain `<a href>` or the GET form.** The client router assumes a search parameter does not
 * change which route answers, so with the all-clubs page already prefetched it renders that page under the club URL
 * and never asks the server (isolated build, 23 Dec 2026; `tests/public-fixtures.test.ts` guards it). Links from a club
 * view back to `fixturesPath(season)` may use `next/link`.
 */
export function fixturesPath(season: number, clubSlug?: string): string {
  const path = `${seasonPath(season)}/fixtures`;
  return clubSlug === undefined ? path : `${path}?club=${encodeURIComponent(clubSlug)}`;
}

export function roundAnchor(roundCode: string): string {
  return `round-${roundCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

// --- dates and times ------------------------------------------------------

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function parseIsoDate(value: string | null): { y: number; m: number; d: number } | null {
  if (value === null) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null;
  return { y, m, d };
}

/**
 * A stored calendar date as the venue's own calendar states it: "Fri 5 Mar" (or with the year). The date is a
 * calendar fact with no instant attached, so it is formatted from its parts, never through a time zone. NULL (or a
 * value that is not a real date) is "Date TBC".
 */
export function formatFixtureDate(value: string | null, withYear = false): string {
  const parts = parseIsoDate(value);
  if (!parts) return DATE_TBC;
  const weekday = WEEKDAYS[new Date(Date.UTC(parts.y, parts.m - 1, parts.d)).getUTCDay()];
  const text = `${weekday} ${parts.d} ${MONTHS[parts.m - 1]}`;
  return withYear ? `${text} ${parts.y}` : text;
}

function parseTime(value: string | null): { h: number; min: number } | null {
  if (value === null) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const min = Number(match[2]);
  if (h > 23 || min > 59) return null;
  return { h, min };
}

/**
 * The stored venue-local `HH:MM` on a 12-hour clock: "7:40 pm". NULL is "TBC" (never "12:00 am"). A stored value
 * that is not `HH:MM` is printed verbatim rather than reinterpreted.
 */
export function formatFixtureTime(value: string | null): string {
  if (value === null || value.trim() === '') return TIME_TBC;
  const parts = parseTime(value);
  if (!parts) return value.trim();
  const hour12 = parts.h % 12 === 0 ? 12 : parts.h % 12;
  return `${hour12}:${String(parts.min).padStart(2, '0')} ${parts.h < 12 ? 'am' : 'pm'}`;
}

// --- zones ----------------------------------------------------------------

type ZoneFamily = { zone: string; standard: [abbr: string, offset: string]; daylight?: [abbr: string, offset: string] };

const EASTERN: Omit<ZoneFamily, 'zone'> = { standard: ['AEST', '+10:00'], daylight: ['AEDT', '+11:00'] };
const CENTRAL: Omit<ZoneFamily, 'zone'> = { standard: ['ACST', '+09:30'], daylight: ['ACDT', '+10:30'] };

/**
 * Australian states and territories and their IANA zone. The only zone source AFLDB stores is `venues.state`
 * (`venues` has no timezone column, and the provider's `venue.timezone` is not persisted), so a zone is established
 * only for an Australian venue whose state is one of these. Every other venue, including any overseas venue and any
 * venue with no recorded state, is "local time".
 */
const STATE_ZONES: Readonly<Record<string, ZoneFamily>> = (() => {
  const families: [names: string[], family: ZoneFamily][] = [
    [['VIC', 'VICTORIA'], { zone: 'Australia/Melbourne', ...EASTERN }],
    [['NSW', 'NEW SOUTH WALES'], { zone: 'Australia/Sydney', ...EASTERN }],
    [['ACT', 'AUSTRALIAN CAPITAL TERRITORY'], { zone: 'Australia/Sydney', ...EASTERN }],
    [['TAS', 'TASMANIA'], { zone: 'Australia/Hobart', ...EASTERN }],
    [['QLD', 'QUEENSLAND'], { zone: 'Australia/Brisbane', standard: ['AEST', '+10:00'] }],
    [['SA', 'SOUTH AUSTRALIA'], { zone: 'Australia/Adelaide', ...CENTRAL }],
    [['NT', 'NORTHERN TERRITORY'], { zone: 'Australia/Darwin', standard: ['ACST', '+09:30'] }],
    [['WA', 'WESTERN AUSTRALIA'], { zone: 'Australia/Perth', standard: ['AWST', '+08:00'] }],
  ];
  const out: Record<string, ZoneFamily> = {};
  for (const [names, family] of families) for (const name of names) out[name] = family;
  return out;
})();

/** The IANA zone of a venue, or null when stored data does not establish it. */
export function venueTimeZone(state: string | null, country: string | null): string | null {
  return zoneFamily(state, country)?.zone ?? null;
}

function zoneFamily(state: string | null, country: string | null): ZoneFamily | null {
  if (state === null || country === null) return null;
  if (country.trim().toLowerCase() !== 'australia') return null;
  return STATE_ZONES[state.trim().toUpperCase().replace(/\./g, '')] ?? null;
}

function offsetToMinutes(offset: string): number {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(offset);
  if (!match) return Number.NaN;
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]));
}

/** The zone's UTC offset at an instant (`+11:00`), or null when the runtime cannot say. */
function offsetAt(zone: string, instant: Date): string | null {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
      .formatToParts(instant)
      .find((p) => p.type === 'timeZoneName')?.value;
    const match = part ? /^GMT([+-]\d{2}:\d{2})$/.exec(part) : null;
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * The abbreviation in force at the venue for a stored local date and time ("AEDT"), or null when the zone is not
 * established or the runtime cannot confirm the offset. The local wall time is turned into an instant with the
 * zone's standard offset and the zone's actual offset at that instant decides standard or daylight time; Australian
 * changes happen at 2-3 am, so a match time is never inside the ambiguous hour. Null means "local time", never a guess.
 */
export function zoneAbbreviation(
  state: string | null, country: string | null, date: string | null, time: string | null,
): string | null {
  const family = zoneFamily(state, country);
  const day = parseIsoDate(date);
  const clock = parseTime(time);
  if (!family || !day || !clock) return null;
  const standardMinutes = offsetToMinutes(family.standard[1]);
  const instant = new Date(Date.UTC(day.y, day.m - 1, day.d, clock.h, clock.min) - standardMinutes * 60_000);
  const actual = offsetAt(family.zone, instant);
  if (actual === family.standard[1]) return family.standard[0];
  if (family.daylight && actual === family.daylight[1]) return family.daylight[0];
  return null;
}

// --- states and the view --------------------------------------------------

function side(id: number | null, slug: string | null, name: string | null, placeholder: string | null): FixtureSide {
  if (id !== null && slug !== null && name !== null) return { kind: 'club', id, name, href: clubPath(slug) };
  // The participant CHECKs (migration 118) make a NULL club carry a non-blank label.
  return { kind: 'label', label: (placeholder ?? '').trim() };
}

/** The state of one fixture, from its stored status and the read-time played resolution only. */
export function fixtureState(row: PublicFixtureRow): { state: FixtureState; matchId: number | null } {
  const resolution = resolvePlayed({
    status: row.status,
    exactCount: row.exactCount,
    exactMatchId: row.exactMatchId,
    swappedCount: row.swappedCount,
    swappedMatchId: row.swappedMatchId,
    identity: row.identity,
  });
  if ((resolution.state === 'played' || resolution.state === 'played_home_away_differs') && resolution.matchId !== null) {
    return { state: 'played', matchId: resolution.matchId };
  }
  if (row.status === 'cancelled') return { state: 'cancelled', matchId: null };
  if (resolution.state === 'ambiguous') return { state: 'result-recorded', matchId: null };
  if (row.identity?.overdue) return { state: 'unresolved', matchId: null };
  if (row.postponed) return { state: 'postponed', matchId: null };
  if (row.confirmation === 'unconfirmed') return { state: 'unconfirmed', matchId: null };
  if (row.rescheduled && row.matchDate !== null) return { state: 'rescheduled', matchId: null };
  return { state: 'scheduled', matchId: null };
}

const STATUS_TEXT: Record<FixtureState, string> = {
  scheduled: 'Scheduled',
  unconfirmed: 'To be confirmed',
  postponed: 'Postponed',
  rescheduled: 'Rescheduled',
  cancelled: 'Cancelled',
  played: 'Played',
  'result-recorded': 'Result recorded',
  unresolved: 'No linked result',
};

/**
 * "Abandoned" for a cancellation the writer marked abandoned, else the state's word. A generic status only: no reason
 * text is ever public (owner decision B, 23 Dec 2026, answering D-411-12; it replaces review M-1's administrator
 * exception).
 */
function statusWord(state: FixtureState, row: PublicFixtureRow): string {
  if (state === 'cancelled' && row.abandoned) return 'Abandoned';
  return STATUS_TEXT[state];
}

export function toFixtureView(row: PublicFixtureRow): FixtureView {
  const { state, matchId } = fixtureState(row);
  const hasTime = row.matchDate !== null && row.matchTime !== null && row.matchTime.trim() !== '';
  const seasonResults = state === 'result-recorded' || (state === 'unresolved' && row.identity?.relatedMatchId != null);
  const abbr = hasTime ? zoneAbbreviation(row.venueState, row.venueCountry, row.matchDate, row.matchTime) : null;
  return {
    key: row.fixtureKey,
    season: row.season,
    roundCode: row.roundCode,
    roundLabel: formatRound(row.roundType, row.roundNumber),
    roundShort: formatRoundShort(row.roundType, row.roundNumber),
    anchor: roundAnchor(row.roundCode),
    date: parseIsoDate(row.matchDate) ? row.matchDate : null,
    dateText: formatFixtureDate(row.matchDate),
    dateTextLong: formatFixtureDate(row.matchDate, true),
    timeText: hasTime ? formatFixtureTime(row.matchTime) : TIME_TBC,
    zoneText: hasTime ? (abbr ?? LOCAL_TIME) : null,
    home: side(row.homeClubId, row.homeClubSlug, row.homeClubName, row.homePlaceholder),
    away: side(row.awayClubId, row.awayClubSlug, row.awayClubName, row.awayPlaceholder),
    venue: row.venueName === null || row.venueName.trim() === ''
      ? null
      : { name: row.venueName, href: row.venueSlug === null ? null : venuePath(row.venueSlug) },
    state,
    statusText: statusWord(state, row),
    scheduleTag: state === 'postponed' || state === 'rescheduled' ? STATUS_TEXT[state] : null,
    resultHref: state === 'played' && matchId !== null ? matchPath(matchId) : seasonResults ? seasonPath(row.season) : null,
    resultLabel: state === 'played' ? 'Match result' : seasonResults ? 'Season results' : null,
  };
}

/**
 * True for a fixture a reader should still expect to see played: scheduled, unconfirmed, postponed (still a scheduled
 * fixture with its date TBC) or rescheduled; never played, cancelled, result-recorded or unresolved.
 */
export function isUpcomingState(state: FixtureState): boolean {
  return state === 'scheduled' || state === 'unconfirmed' || state === 'postponed' || state === 'rescheduled';
}

// --- grouping and ordering ------------------------------------------------

const FINALS_ORDER: readonly FixtureRoundType[] = [
  'wildcard_final', 'qualifying_final', 'elimination_final', 'semi_final', 'preliminary_final', 'grand_final',
];

function roundRank(roundType: FixtureRoundType, roundNumber: number | null): number {
  if (roundType === 'home_and_away') return roundNumber ?? 999;
  return 1000 + FINALS_ORDER.indexOf(roundType);
}

/** Dated fixtures first by date then time (a TBC time last within its day), every undated fixture after them. */
function compareWithinRound(a: PublicFixtureRow, b: PublicFixtureRow): number {
  if (a.matchDate !== b.matchDate) {
    if (a.matchDate === null) return 1;
    if (b.matchDate === null) return -1;
    return a.matchDate < b.matchDate ? -1 : 1;
  }
  const ta = parseTime(a.matchTime);
  const tb = parseTime(b.matchTime);
  if (ta && tb) return (ta.h * 60 + ta.min) - (tb.h * 60 + tb.min);
  if (ta) return -1;
  if (tb) return 1;
  return 0;
}

/**
 * Every fixture exactly once, grouped by its round (`round_code`), rounds in competition order (home-and-away by
 * number, then the finals in series order), fixtures within a round dated first and TBC last. The input order breaks
 * ties (the reader orders by id), so the output is deterministic.
 */
export function groupFixtureRounds(rows: readonly PublicFixtureRow[]): FixtureRoundGroup[] {
  const byRound = new Map<string, { rank: number; rows: PublicFixtureRow[] }>();
  for (const row of rows) {
    const entry = byRound.get(row.roundCode) ?? { rank: roundRank(row.roundType, row.roundNumber), rows: [] };
    entry.rows.push(row);
    byRound.set(row.roundCode, entry);
  }
  return [...byRound.entries()]
    .sort(([codeA, a], [codeB, b]) => a.rank - b.rank || (codeA < codeB ? -1 : codeA > codeB ? 1 : 0))
    .map(([roundCode, entry]) => {
      const sorted = entry.rows.map((row, index) => ({ row, index }))
        .sort((x, y) => compareWithinRound(x.row, y.row) || x.index - y.index)
        .map(({ row }) => toFixtureView(row));
      const first = entry.rows[0];
      return {
        roundCode,
        label: formatRound(first.roundType, first.roundNumber),
        short: formatRoundShort(first.roundType, first.roundNumber),
        anchor: roundAnchor(roundCode),
        fixtures: sorted,
      };
    });
}

/** "9 fixtures" / "1 fixture". */
export function fixtureCountText(count: number): string {
  return `${count.toLocaleString('en-AU')} ${count === 1 ? 'fixture' : 'fixtures'}`;
}

// --- the club panel -------------------------------------------------------

export type ClubUpcomingFixture = FixtureView & {
  /** The other side, from the club's point of view. */
  opponent: FixtureSide;
  /** "Home" or "Away" as the fixture records it. */
  homeOrAway: 'Home' | 'Away';
};

/** The calendar date in Melbourne (`YYYY-MM-DD`): the AFL's own day, by which the club panel calls a stored date past. */
export function aflToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Australia/Melbourne', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** The club's rows that pass `keep`, in panel order, as the panel prints them. */
function clubFixtures(
  rows: readonly PublicFixtureRow[], clubId: number, keep: (row: PublicFixtureRow) => boolean,
): ClubUpcomingFixture[] {
  const kept = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => (row.homeClubId === clubId || row.awayClubId === clubId) && keep(row));
  kept.sort((x, y) => {
    const a = x.row;
    const b = y.row;
    if ((a.matchDate === null) !== (b.matchDate === null)) return a.matchDate === null ? 1 : -1;
    if (a.matchDate === null && b.matchDate === null) {
      return a.season - b.season || roundRank(a.roundType, a.roundNumber) - roundRank(b.roundType, b.roundNumber)
        || x.index - y.index;
    }
    return compareWithinRound(a, b) || x.index - y.index;
  });
  return kept.map(({ row }) => {
    const view = toFixtureView(row);
    const isHome = row.homeClubId === clubId;
    return { ...view, opponent: isHome ? view.away : view.home, homeOrAway: isHome ? 'Home' : 'Away' };
  });
}

/**
 * A club's upcoming fixtures: the rows naming the club in an upcoming state ({@link isUpcomingState}: scheduled,
 * unconfirmed, postponed or rescheduled) and not played (by the same §18 resolution), dated today or later, or undated in
 * the current season or a later one. Ordered by date and time, undated last (by season, then round). `today` is the
 * caller's `YYYY-MM-DD` ({@link aflToday}).
 */
export function selectClubUpcoming(
  rows: readonly PublicFixtureRow[], clubId: number, today: string,
): ClubUpcomingFixture[] {
  const year = Number(today.slice(0, 4));
  return clubFixtures(rows, clubId, (row) => (
    isUpcomingState(fixtureState(row).state) && (row.matchDate === null ? row.season >= year : row.matchDate >= today)));
}

/** The words beside a stored date that has passed with no result (AFLDB-ISSUE-438): first this, while one may be on its way... */
export const NO_RESULT_YET = 'No result yet';
/** ...then this, once the season page reads "No linked result" (owner, 25 Dec 2026). */
export const CHECK_DATE = 'Check date';

/**
 * A club's undecided games whose stored date has passed (AFLDB-ISSUE-438): either the result is not recorded yet or the
 * stored date is out of date, and nothing stored says which. They stay in the panel from the day after the stored date
 * until a result is linked, the date changes or the season's year ends, so an old season leaves none. The mark is
 * {@link NO_RESULT_YET}, and {@link CHECK_DATE} once the state is `unresolved`: the season page's own state, from the same
 * `overdue` evidence on its UTC clock, so the two cannot place a game in different stages. Only leaving the upcoming list
 * goes by `today`. A game an operator sees as uncertain is one of them, with the same words: the reason is not public. Played,
 * result-recorded, cancelled and postponed fixtures are never here. "Rescheduled" gives way to the mark, because the
 * date it vouched for has passed.
 */
export function selectClubPastUndecided(
  rows: readonly PublicFixtureRow[], clubId: number, today: string,
): ClubUpcomingFixture[] {
  return clubFixtures(rows, clubId, (row) => {
    const { state } = fixtureState(row);
    return row.matchDate !== null && row.matchDate < today && row.season === Number(today.slice(0, 4))
      && !row.postponed && (state === 'unresolved' || isUpcomingState(state));
  }).map((fixture) => ({ ...fixture, scheduleTag: fixture.state === 'unresolved' ? CHECK_DATE : NO_RESULT_YET }));
}

/** The most upcoming rows the club panel lists; the rest are one link away on the season fixture page. */
export const CLUB_PANEL_LIMIT = 6;
/** The most past-dated rows, the latest dates. A limit of their own, so they never take an upcoming fixture's place. */
export const CLUB_PANEL_PAST_LIMIT = 3;

/** The club panel's data, as the club page hands it to Classic and every design. */
export type ClubUpcomingPanel = {
  /** The upcoming fixtures, then the past-dated undecided ones (AFLDB-ISSUE-438). */
  fixtures: ClubUpcomingFixture[];
  /** Every upcoming fixture, listed or not. */
  total: number;
  /** The past-dated undecided fixtures: how many there are, and how many are listed. */
  past: { total: number; listed: number };
  /**
   * Each season the listed fixtures belong to, with its fixture page (`href`) and that page filtered to this club
   * (`clubHref`, owner decision A: the panel links the club's complete season fixture).
   */
  seasons: { season: number; href: string; clubHref: string | null }[];
};

export function clubUpcomingPanel(rows: readonly PublicFixtureRow[], clubId: number, today: string): ClubUpcomingPanel {
  const all = selectClubUpcoming(rows, clubId, today);
  const past = selectClubPastUndecided(rows, clubId, today);
  const pastListed = past.slice(-CLUB_PANEL_PAST_LIMIT);
  const own = rows.find((r) => r.homeClubId === clubId || r.awayClubId === clubId);
  const clubSlug = own === undefined ? null : own.homeClubId === clubId ? own.homeClubSlug : own.awayClubSlug;
  const seasons = [...new Set([...all, ...past].map((f) => f.season))].sort((a, b) => a - b)
    .map((season) => ({ season, href: fixturesPath(season), clubHref: clubSlug === null ? null : fixturesPath(season, clubSlug) }));
  return {
    fixtures: [...all.slice(0, CLUB_PANEL_LIMIT), ...pastListed],
    total: all.length,
    past: { total: past.length, listed: pastListed.length },
    seasons,
  };
}

/** The display name of a side: the club's name, or the provider's label verbatim. */
export function sideName(s: FixtureSide): string {
  return s.kind === 'club' ? s.name : s.label;
}

/** "1 Nov 2026" for the UTC calendar date (`YYYY-MM-DD`) the reader derives from the stored timestamp, or null. */
export function formatRecordedDate(value: string | null): string | null {
  const parts = parseIsoDate(value);
  return parts ? `${parts.d} ${MONTHS[parts.m - 1]} ${parts.y}` : null;
}

/**
 * The club panel's count line: "3 fixtures", or "Next 6 of 23 fixtures" when the list is capped. Past-dated games are
 * counted apart and never as upcoming: "3 fixtures · 1 past date with no linked result" (AFLDB-ISSUE-438).
 */
export function clubPanelCountText(panel: ClubUpcomingPanel): string {
  const { total, past } = panel;
  const listed = panel.fixtures.length - past.listed;
  const upcoming = total > listed ? `Next ${listed} of ${total} fixtures` : fixtureCountText(total);
  if (past.total === 0) return upcoming;
  const dates = `${past.total} past ${past.total === 1 ? 'date' : 'dates'} with no linked result`;
  const checks = past.total > past.listed ? `${dates}, latest ${past.listed} listed` : dates;
  return total === 0 ? checks : `${upcoming} · ${checks}`;
}
