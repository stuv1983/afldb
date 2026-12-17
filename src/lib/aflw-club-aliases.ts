// lib | Pure alias table and ranking for AFLW club search
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * AFLW club names for search (AFLDB-ISSUE-402).
 *
 * The AFLW source applies the club name current at scrape time to every
 * season (docs/aflw.md, "Identity and URLs"), so on the database six of 18
 * stored names are First Nations names: `ade` reads Kuwarna, not Adelaide.
 * Readers type either. Aliases are keyed by the stable club code and never
 * replace the stored name, which stays the displayed title.
 *
 * Every club carries its English name and, where the repo already has a
 * nickname source for the matching AFL club (`CLUB_NICKNAMES` in
 * `src/search/nl/vocab.ts`), those nicknames. The six First Nations names are
 * listed as aliases as well, so a search still finds the club if the source is reloaded
 * with English names (and the stored name still matches either way).
 *
 * `tests/like.test.ts` checks this table covers all 18 codes and that each
 * nickname is still a `CLUB_NICKNAMES` entry for the same club.
 *
 * Deliberately free of `server-only` and of any database import so it stays
 * unit-testable without a connection.
 */

export type AflwClubAliases = {
  /** The English club name; shown beside a stored name that differs from it. */
  english: string;
  /** Other names of the club: First Nations name, official short forms. Ranked like the stored name. */
  aliases: readonly string[];
  /** Colloquial names. Ranked under every name match, and under the AFL club that the same nickname finds (200 or more, `globalSearch`). */
  nicknames: readonly string[];
};

export const AFLW_CLUB_ALIASES: Readonly<Record<string, AflwClubAliases>> = {
  ade: { english: 'Adelaide', aliases: ['Kuwarna'], nicknames: ['Crows'] },
  brl: { english: 'Brisbane', aliases: ['Brisbane Lions'], nicknames: ['Lions'] },
  car: { english: 'Carlton', aliases: [], nicknames: ['Blues'] },
  col: { english: 'Collingwood', aliases: [], nicknames: ['Magpies', 'Pies'] },
  ess: { english: 'Essendon', aliases: [], nicknames: ['Bombers', 'Dons'] },
  fre: { english: 'Fremantle', aliases: ['Walyalup'], nicknames: ['Dockers', 'Freo'] },
  gcs: { english: 'Gold Coast', aliases: [], nicknames: ['Suns'] },
  gee: { english: 'Geelong', aliases: [], nicknames: ['Cats'] },
  gws: { english: 'GWS Giants', aliases: ['GWS', 'Greater Western Sydney'], nicknames: ['Giants'] },
  haw: { english: 'Hawthorn', aliases: [], nicknames: ['Hawks'] },
  kan: { english: 'North Melbourne', aliases: [], nicknames: ['Kangaroos', 'Roos', 'Kangas'] },
  mel: { english: 'Melbourne', aliases: ['Narrm'], nicknames: ['Demons', 'Dees'] },
  pta: { english: 'Port Adelaide', aliases: ['Yartapuulti'], nicknames: ['Power'] },
  ric: { english: 'Richmond', aliases: [], nicknames: ['Tigers'] },
  stk: { english: 'St Kilda', aliases: ['Euro-Yroke'], nicknames: ['Saints'] },
  syd: { english: 'Sydney', aliases: [], nicknames: ['Swans'] },
  wbd: { english: 'Western Bulldogs', aliases: [], nicknames: ['Bulldogs', 'Dogs', 'Doggies'] },
  wce: { english: 'West Coast', aliases: ['Waalitj Marawar'], nicknames: ['Eagles'] },
};

/**
 * Case, hyphen, punctuation and spacing variants compare equal:
 * "Euro Yroke", "euro-yroke" and "  Euro--Yroke " all become "euro yroke";
 * "St. Kilda" becomes "st kilda". Letters and digits are kept as they are.
 */
export function normaliseClubTerm(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export type AflwClubRowInput = { code: string; name: string };

export type AflwClubHit = {
  code: string;
  /** The stored name: what the club page and the result row display. */
  name: string;
  /** The English name when it differs from the stored one, else null. */
  englishName: string | null;
  rank: number;
};

const EXACT = 1000;
const PREFIX = 500;
const CONTAINS = 250;
const NICKNAME_EXACT = 190;
const NICKNAME_CONTAINS = 150;

function tier(term: string, candidate: string): number {
  const name = normaliseClubTerm(candidate);
  if (name === term) return EXACT;
  if (name.startsWith(term)) return PREFIX;
  if (name.includes(term)) return CONTAINS;
  return 0;
}

/** An alias: exact and prefix as a name; a partial match ("Lions" in "Brisbane Lions") ranks with the nicknames, under the AFL club. */
function aliasTier(term: string, alias: string): number {
  const rank = tier(term, alias);
  return rank === CONTAINS ? NICKNAME_EXACT : rank;
}

/** A nickname: an exact match scores 190, a prefix or partial match 150: the AFL club search scores an alias or partial match 200 to 300. */
function nicknameTier(term: string, nickname: string): number {
  const name = normaliseClubTerm(nickname);
  if (name === term) return NICKNAME_EXACT;
  return name.includes(term) ? NICKNAME_CONTAINS : 0;
}

/**
 * The English name to show beside a stored name, or null when there is
 * nothing to add (the stored name already is the English name, or the code
 * is not in the table).
 */
export function aflwClubEnglishName(code: string, storedName: string): string | null {
  const english = AFLW_CLUB_ALIASES[code]?.english;
  if (!english) return null;
  return normaliseClubTerm(english) === normaliseClubTerm(storedName) ? null : english;
}

/**
 * Rank AFLW clubs against a typed term, one hit per club.
 *
 * A club scores the best of its stored name, its English name and its
 * aliases: exact 1000, starts-with 500, contains 250 (the tiers the stored
 * name alone used before; an alias that only contains the term scores 190),
 * or of a nickname: exact 190, else contains 150. So "Adelaide" puts
 * Adelaide (exact) ahead of Port Adelaide (contains), and "Melbourne" puts Melbourne ahead of North
 * Melbourne, which is still returned. Ties sort by stored name.
 */
export function rankAflwClubs(
  query: string,
  clubs: readonly AflwClubRowInput[],
  limit: number,
): AflwClubHit[] {
  const term = normaliseClubTerm(query);
  if (!term || limit <= 0) return [];

  const hits: AflwClubHit[] = [];
  for (const club of clubs) {
    const known = AFLW_CLUB_ALIASES[club.code];
    const names = known ? [club.name, known.english] : [club.name];
    const rank = Math.max(
      ...names.map((name) => tier(term, name)),
      ...(known?.aliases ?? []).map((alias) => aliasTier(term, alias)),
      ...(known?.nicknames ?? []).map((nick) => nicknameTier(term, nick)),
    );
    if (rank === 0) continue;
    hits.push({
      code: club.code,
      name: club.name,
      englishName: aflwClubEnglishName(club.code, club.name),
      rank,
    });
  }

  hits.sort((a, b) => b.rank - a.rank || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return hits.slice(0, limit);
}
