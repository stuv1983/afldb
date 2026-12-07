/**
 * Centralised formatting.
 *
 * Every date, score, round name and statistic in AFLDB is rendered
 * through these helpers, so presentation cannot drift between pages.
 *
 * The most important rule here is the distinction between a recorded
 * zero and a statistic that was never collected. `formatStat` renders
 * `null` as an em dash, never as `0`.
 */
import { parseCanonicalId } from '@/lib/params';

export const NOT_RECORDED = '—';

/** A count that may not have been recorded. `null` is never shown as 0. */
export function formatStat(value: number | null | undefined): string {
  if (value === null || value === undefined) return NOT_RECORDED;
  return value.toLocaleString('en-AU');
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return NOT_RECORDED;
  return value.toLocaleString('en-AU');
}

/**
 * A Brownlow figure, rendered according to why it may be absent.
 *
 * An absent vote count has three quite different meanings and they must
 * never collapse into "0". A player in 1943 did not fail to poll — there
 * was no medal. A `pending` season has not polled zero — AFLDB has not yet
 * accepted (verified and published) its results. Only `complete` makes 0 a
 * fact about the player.
 *
 * `pending` makes no claim about the medal itself (owner decision, ISSUE-370,
 * 2026-11-21): the only fact AFLDB holds is that it has not yet verified and
 * published the season's results. A season whose `seasons.status` is
 * `complete` reads "Awaiting verification"; any other season status (in
 * progress, or unknown to the caller) reads "Not yet available". Neither text
 * says the medal was or was not awarded: AFLDB records no evidence of the
 * award independent of season completion. Declared no-medal seasons are
 * `not_applicable`, never `pending`.
 */
export function formatBrownlow(
  votes: number | null | undefined,
  status: string,
  seasonStatus?: string | null,
): string {
  switch (status) {
    case 'complete':
      return votes === null || votes === undefined ? NOT_RECORDED : votes.toLocaleString('en-AU');
    case 'pending':
      return seasonStatus === 'complete' ? 'Awaiting verification' : 'Not yet available';
    case 'not_applicable':
      return 'No medal';
    case 'not_collected':
      return 'Not recorded';
    default:
      return NOT_RECORDED;
  }
}

/** Long-form explanation for a tooltip or footnote. */
export function brownlowStatusNote(status: string, seasonStatus?: string | null): string | null {
  switch (status) {
    case 'pending':
      return seasonStatus === 'complete'
        ? 'AFLDB has not yet verified and published the Brownlow results for this season.'
        : 'Brownlow votes for this season are published once the count has been verified.';
    case 'not_applicable':
      return 'No Brownlow Medal was awarded for this season.';
    case 'not_collected':
      return 'Votes for this season were not recorded in the source data.';
    default:
      return null;
  }
}

/** Australian football score: "12.8 (80)". */
export function formatScore(
  goals: number | null,
  behinds: number | null,
  points: number,
): string {
  if (goals === null || behinds === null) return String(points);
  return `${goals}.${behinds} (${points})`;
}

const ROUND_LABELS: Record<string, string> = {
  // The AFL Wildcard Round (AFLDB-ISSUE-129). Every AFL call site of
  // formatRound/formatRoundShort passes no `fallback` — only AFLW does — so an
  // entry here is required, not cosmetic: without it the UI would render the bare
  // identifier `wildcard_final`, including as a season-page heading and anchor id.
  wildcard_final: 'Wildcard Final',
  elimination_final: 'Elimination Final',
  qualifying_final: 'Qualifying Final',
  semi_final: 'Semi Final',
  preliminary_final: 'Preliminary Final',
  grand_final: 'Grand Final',
};

const ROUND_SHORT: Record<string, string> = {
  wildcard_final: 'WF',
  elimination_final: 'EF',
  qualifying_final: 'QF',
  semi_final: 'SF',
  preliminary_final: 'PF',
  grand_final: 'GF',
};

/**
 * `fallback` is what a source calls the round in its own words — AFLW
 * carries a `round_code` alongside the type. It stands in for a type this
 * map has never seen and for a home-and-away row with no round number,
 * either of which would otherwise render as a bare identifier or "Rnull".
 */
export function formatRound(
  roundType: string,
  roundNumber: number | null,
  fallback?: string | null,
): string {
  if (roundType === 'home_and_away') {
    return roundNumber === null ? (fallback ?? NOT_RECORDED) : `Round ${roundNumber}`;
  }
  return ROUND_LABELS[roundType] ?? fallback ?? roundType;
}

export function formatRoundShort(
  roundType: string,
  roundNumber: number | null,
  fallback?: string | null,
): string {
  if (roundType === 'home_and_away') {
    return roundNumber === null ? (fallback ?? NOT_RECORDED) : `R${roundNumber}`;
  }
  return ROUND_SHORT[roundType] ?? fallback ?? roundType;
}

/**
 * AFLDB-ISSUE-384 (owner decision, 7 Dec 2026): a cited record keeps the
 * source's round label verbatim, and AFLDB's round is added beside it where
 * the two differ. From 2024 the sources number the Opening Round apart, so
 * their round N is AFLDB round N+1. Returns "AFLDB Round N" only when the row
 * has a linked home-and-away match whose round number differs numerically
 * from a numeric source label; a non-numeric label (a final) or a row with
 * no linked match keeps the source label alone (null).
 */
export function aflDbRoundAside(
  roundRaw: string | null,
  matchRoundNumber: number | null,
): string | null {
  if (matchRoundNumber === null || roundRaw === null) return null;
  const label = roundRaw.trim();
  if (!/^\d+$/.test(label)) return null;
  return Number(label) === matchRoundNumber ? null : `AFLDB Round ${matchRoundNumber}`;
}

export function formatDate(value: Date | string | null): string {
  if (!value) return NOT_RECORDED;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return NOT_RECORDED;
  return date.toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateLong(value: Date | string | null): string {
  if (!value) return NOT_RECORDED;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return NOT_RECORDED;
  return date.toLocaleDateString('en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Career span: "2002–2020", or "2002–" while still playing. */
export function formatSpan(from: number | null, to: number | null, ongoing = false): string {
  if (from === null) return NOT_RECORDED;
  if (ongoing) return `${from}–`;
  if (to === null || to === from) return String(from);
  return `${from}–${to}`;
}

/**
 * The same span rule for endpoints that are labels rather than years.
 *
 * AFLW seasons are named, not numbered — two of them fall in 2022 — so a
 * span there runs between display labels. One season must still collapse
 * to a single label rather than reading "Season 3–Season 3".
 */
export function formatSpanLabel(from: string | null, to: string | null): string {
  if (!from) return to || NOT_RECORDED;
  if (!to || to === from) return from;
  return `${from}–${to}`;
}

export function formatAttendance(value: number | null): string {
  return value === null ? NOT_RECORDED : value.toLocaleString('en-AU');
}

/** Goal average per game, to one decimal. */
export function formatAverage(total: number | null, games: number | null): string {
  if (total === null || !games) return NOT_RECORDED;
  return (total / games).toFixed(1);
}

export function formatPercentage(value: number | string | null): string {
  if (value === null) return NOT_RECORDED;
  return Number(value).toFixed(1);
}

/** Entity URL. The id is authoritative; the slug is for readability. */
export function playerPath(slug: string, id: number): string {
  return `/players/${slug}-${id}`;
}

export function clubPath(slug: string): string {
  return `/clubs/${slug}`;
}

export function venuePath(slug: string): string {
  return `/venues/${slug}`;
}

export function matchPath(id: number): string {
  return `/matches/${id}`;
}

export function seasonPath(year: number): string {
  return `/seasons/${year}`;
}

export function awardPath(slug: string): string {
  if (slug === 'brownlow-medal') return '/brownlow';
  return `/awards/${slug}`;
}

export function coachPath(slug: string, id: number): string {
  return `/coaches/${slug}-${id}`;
}

/**
 * Where a coach's name should link FROM A COACHING CONTEXT: always that
 * coach's own `/coaches/[slug]-id` page.
 *
 * AFLDB-ISSUE-170 Stage 1E: the two routes are route-contextual
 * presentations of the same person, not duplicates. A reader who reached a
 * name through the coaches index, a coach records board, a club's coaching
 * history or a coach comparison asked for the COACHING record, so they are
 * given the coach page — whether or not that person also played. The player
 * page stays the player-centric presentation and keeps its own coaching
 * section; it is reached through player surfaces, and from the coach page's
 * own "View playing career" link.
 *
 * Before Stage 1E a player-linked coach was sent to `/players` here because
 * `/coaches/[slug]-id` permanently redirected them there; that redirect is
 * gone, so this is no longer a redirect-avoiding shortcut.
 */
export function coachProfilePath(coach: { slug: string; coachId: number }): string {
  return coachPath(coach.slug, coach.coachId);
}

export function awardSeasonPath(slug: string, season: number): string {
  if (slug === 'brownlow-medal') return `/brownlow/${season}`;
  return `/awards/${slug}/${season}`;
}

export function honourTeamPath(slug: string): string {
  return `/honour-teams/${slug}`;
}

/**
 * AFLW URLs.
 *
 * Every one is built on the source's own key rather than on a display
 * name: a club is `ade`, not `kuwarna`, and a player is the source's
 * name-derived slug. The scrape applies current club names to historical
 * pages, so a name-based URL would break at the next rename while the
 * code stays put. Keys can contain characters that must not travel raw in
 * a path, so each is encoded.
 */
export function aflwPlayerPath(slug: string): string {
  return `/aflw/players/${encodeURIComponent(slug)}`;
}

export function aflwClubPath(code: string): string {
  return `/aflw/clubs/${encodeURIComponent(code)}`;
}

export function aflwSeasonPath(seasonKey: string): string {
  return `/aflw/seasons/${encodeURIComponent(seasonKey)}`;
}

export function aflwMatchPath(matchKey: string): string {
  return `/aflw/matches/${encodeURIComponent(matchKey)}`;
}

/**
 * A player's name as the AFLW source slugs it, made readable.
 *
 * Only used where the source names a scorer without a slug — the scoring
 * worm before Season Six — so the two spellings can be compared.
 */
export function aflwSlugToName(slug: string): string {
  return slug.replace(/_/g, ' ').replace(/(\D)\d+$/, '$1').trim();
}

/**
 * Non-player Hall of Fame categories (see changeLog.md).
 * Media, Umpire, Administrator and Pioneer inductees are not players in the database
 * and will not have player records.
 */
export const NON_PLAYER_HOF_CATEGORIES = new Set(['media', 'umpire', 'administrator', 'pioneer']);

export function isNonPlayerHallOfFameCategory(category: string | null | undefined): boolean {
  return category ? NON_PLAYER_HOF_CATEGORIES.has(category.trim().toLowerCase()) : false;
}

/**
 * Format the club column for a Hall of Fame inductee (see changeLog.md).
 * Non-players show '—' (null), while AFLW players append '(AFLW)' to their club name.
 */
export function formatHallOfFameClub(
  clubNameRaw: string | null | undefined,
  category: string | null | undefined,
  aflwPlayerSlug: string | null | undefined,
): string | null {
  if (isNonPlayerHallOfFameCategory(category)) return null;
  if (!clubNameRaw) return null;
  if (aflwPlayerSlug) {
    return clubNameRaw.includes('(AFLW)') ? clubNameRaw : `${clubNameRaw} (AFLW)`;
  }
  return clubNameRaw;
}

const AFL_CLUBS = [
  'adelaide',
  'crows',
  'brisbane',
  'bears',
  'lions',
  'carlton',
  'blues',
  'collingwood',
  'magpies',
  'essendon',
  'bombers',
  'fitzroy',
  'roys',
  'gorillas',
  'footscray',
  'western bulldogs',
  'bulldogs',
  'fremantle',
  'dockers',
  'geelong',
  'cats',
  'gold coast',
  'suns',
  'greater western sydney',
  'gws',
  'giants',
  'hawthorn',
  'hawks',
  'melbourne',
  'demons',
  'north melbourne',
  'kangaroos',
  'shinboners',
  'port adelaide',
  'power',
  'richmond',
  'tigers',
  'st kilda',
  'saints',
  'south melbourne',
  'sydney',
  'swans',
  'bloods',
  'university',
  'west coast',
  'eagles',
];

const NON_AFL_LEAGUE_TAGS = [
  '(sanfl)',
  '(wafl)',
  '(vfa)',
  '(vwfl)',
  '(tfl)',
  '(ntfl)',
  '(qafl)',
  '(actafl)',
  '(sfl)',
  '(neafl)',
  '(vflw)',
];

const EXPLICIT_NON_AFL_CLUBS = [
  'west perth',
  'east perth',
  'perth',
  'subiaco',
  'claremont',
  'swan districts',
  'south fremantle',
  'east fremantle',
  'west adelaide',
  'north adelaide',
  'south adelaide',
  'norwood',
  'sturt',
  'glenelg',
  'central district',
  'woodville',
  'west torrens',
  'woodville-west torrens',
  'port adelaide (sanfl)',
  'port adelaide magpies',
  'port melbourne',
  'williamstown',
  'sandringham',
  'coburg',
  'frankston',
  'prahran',
  'dandenong',
  'preston',
  'oakleigh',
  'camberwell',
  'box hill',
  'springvale',
  'brunswick',
  'yarraville',
  'sunshine',
  'werribee',
  'east brunswick scorpions',
  'st albans spurs',
  'darebin falcons',
  'melbourne university mugars',
  'vu western spurs',
  'diamond creek',
  'eastern devils',
  'cranbourne',
  'north hobart',
  'hobart',
  'city-south',
  'sandy bay',
  'glenorchy',
  'clarence',
  'new norfolk',
  'burnie',
  'devonport',
  'launceston',
  'st marys',
  "st mary's",
  'darwin',
  'nightcliff',
  'wanderers',
  'southern districts',
  'waratahs',
  'tiwi bombers',
  'palmerston',
  'southport',
  'coorparoo',
  'mayne',
  'broadbeach',
  'morningside',
  'ainslie',
  'eastlake',
  'belconnen',
  'tuggeranong',
  'queanbeyan',
  'western suburbs',
];

function isAflClubPart(part: string): boolean {
  const p = part.trim().toLowerCase();
  if (!p) return false;
  if (
    p.startsWith('west perth') ||
    p.startsWith('east perth') ||
    p.startsWith('south fremantle') ||
    p.startsWith('east fremantle') ||
    p.startsWith('west adelaide') ||
    p.startsWith('north adelaide') ||
    p.startsWith('south adelaide') ||
    p.startsWith('port melbourne') ||
    p.startsWith('east brunswick') ||
    p.startsWith('st albans') ||
    p.includes('(sanfl)') ||
    p.includes('(wafl)') ||
    p.includes('(vfa)') ||
    p.includes('(vwfl)') ||
    p.includes('(tfl)') ||
    p.includes('(ntfl)') ||
    p.includes('(qafl)')
  ) {
    return false;
  }
  return AFL_CLUBS.some((c) => p.includes(c));
}

/**
 * Whether a club name belongs exclusively to a non-VFL/AFL competition (see changeLog.md).
 * Used to suppress the UnmatchedPlayer badge for state league and regional footballers.
 */
export function isNonAflClub(
  clubName: string | null | undefined,
  clubId?: number | null,
): boolean {
  if (typeof clubId === 'number' && clubId > 0) return false;
  if (!clubName) return false;
  const trimmed = clubName.trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();

  // Explicit league suffix check
  if (NON_AFL_LEAGUE_TAGS.some((tag) => lower.includes(tag))) {
    const parts = lower.split(/[,/·&]/).map((s) => s.trim());
    return !parts.some((part) => isAflClubPart(part));
  }

  // Explicit non-AFL club check
  if (EXPLICIT_NON_AFL_CLUBS.some((c) => lower.includes(c))) {
    const parts = lower.split(/[,/·&]/).map((s) => s.trim());
    return !parts.some((part) => isAflClubPart(part));
  }

  return false;
}

/**
 * Whether the public front-end UI should display the UnmatchedPlayer badge (see changeLog.md).
 */
export function shouldShowUnmatched(options: {
  linkStatus: string;
  clubName?: string | null;
  clubId?: number | null;
  category?: string | null;
  aflwPlayerSlug?: string | null;
}): boolean {
  if (isLinked(options.linkStatus)) return false;
  if (options.aflwPlayerSlug) return false;
  if (isNonPlayerHallOfFameCategory(options.category)) return false;
  if (isNonAflClub(options.clubName, options.clubId)) return false;
  return true;
}

/**
 * A source name is only a link when the link is trusted.
 *
 * `ambiguous`, `unmatched` and `implausible` all mean AFLDB does not know
 * which player the source meant. Linking anyway would assert an identity
 * the data does not support.
 */
export function isLinked(status: string): boolean {
  return status === 'unique' || status === 'resolved';
}

/**
 * Split "gary-ablett-jr-12345" into its slug and id.
 * Returns null when the trailing id is absent, is not the canonical spelling
 * of a positive integer (`011724` is not `11724`: AFLDB-ISSUE-357), or is
 * larger than a PostgreSQL `integer` can hold (AFLDB-ISSUE-359).
 */
export function parseEntitySlug(param: string): { slug: string; id: number } | null {
  const match = /^(.*)-([0-9]+)$/.exec(param);
  if (!match) return null;
  const id = parseCanonicalId(match[2]);
  if (id === undefined) return null;
  return { slug: match[1], id };
}

export function pluralise(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}
