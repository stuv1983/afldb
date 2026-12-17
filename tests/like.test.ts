import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  UNICODE_SPACE_REPLACEMENTS,
  UNICODE_SPACE_SEPARATORS,
  canonicalSpaces,
  containsPattern,
  escapeLike,
  normalisedSearchTerm,
  prefixPattern,
} from '@/lib/like';
import {
  AFLW_CLUB_ALIASES,
  aflwClubEnglishName,
  normaliseClubTerm,
  rankAflwClubs,
  type AflwClubRowInput,
} from '@/lib/aflw-club-aliases';
import { CLUB_NICKNAMES } from '@/search/nl/vocab';

/**
 * The defect these guard: a search term is a bound parameter, so it can
 * never inject SQL — but it lands inside a LIKE pattern, where `%` and
 * `_` are wildcards. A visitor searching for "%" was asking the database
 * for every row in the table and a trigram ranking of the whole corpus.
 */
describe('LIKE pattern building', () => {
  it('leaves an ordinary name alone', () => {
    expect(containsPattern('Ablett')).toBe('%Ablett%');
    expect(prefixPattern('Ablett')).toBe('Ablett%');
  });

  it('escapes the wildcards rather than passing them through', () => {
    expect(escapeLike('100%')).toBe('100\\%');
    expect(escapeLike('a_b')).toBe('a\\_b');
    expect(escapeLike('back\\slash')).toBe('back\\\\slash');
    // The whole point: the pattern searches for a percent sign, and does
    // not become "match everything".
    expect(containsPattern('%')).toBe('%\\%%');
    expect(prefixPattern('%')).toBe('\\%%');
  });

  it('escapes every occurrence, not just the first', () => {
    expect(escapeLike('%a%b%')).toBe('\\%a\\%b\\%');
  });

  it('keeps the characters real names actually contain', () => {
    // Apostrophes, hyphens and accents must not be touched: they are
    // ordinary characters to LIKE and common in player names.
    expect(containsPattern("O'Brien-Smith")).toBe("%O'Brien-Smith%");
    expect(containsPattern('Krakouer')).toBe('%Krakouer%');
  });
});

/*
 * AFLDB-ISSUE-337: DraftGuru raw names separate words with U+00A0, so `Jake Long` typed with an
 * ordinary space missed an unlinked pick stored as `Jake<U+00A0>Long`. The separator list must
 * stay exactly the one migration 099 gives afldb_normalise_name, or the two notions of "a space"
 * drift apart again.
 */
describe('AFLDB-ISSUE-337 Unicode space separators', () => {
  it('maps every separator to an ordinary space and leaves everything else alone', () => {
    expect(canonicalSpaces('Jake Long')).toBe('Jake Long');
    expect(canonicalSpaces('a b c　d')).toBe('a b c d');
    expect(canonicalSpaces('Jake Long')).toBe('Jake Long');
    // Zero-width characters are not separators (migration 099): untouched, as there.
    expect(canonicalSpaces('Jake​Long﻿')).toBe('Jake​Long﻿');
    expect(canonicalSpaces("O'Brien-Smith")).toBe("O'Brien-Smith");
    expect(canonicalSpaces(`x${UNICODE_SPACE_SEPARATORS}y`)).toBe(`x${' '.repeat(UNICODE_SPACE_SEPARATORS.length)}y`);
  });

  it('gives translate() a replacement of equal length', () => {
    expect(UNICODE_SPACE_REPLACEMENTS).toMatch(/^ +$/);
    expect(UNICODE_SPACE_REPLACEMENTS.length).toBe(UNICODE_SPACE_SEPARATORS.length);
  });

  it('is exactly the code-point list of migration 099', () => {
    const migration = readFileSync(
      join(process.cwd(), 'src', 'db', 'migrations', '099_normalise_unicode_whitespace.sql'), 'utf8',
    );
    const literal = /U&'((?:\\[0-9A-Fa-f]{4})+)'/.exec(migration);
    expect(literal, 'migration 099 translate() literal').not.toBeNull();
    const fromMigration = literal![1].split('\\').filter(Boolean).map((hex) => String.fromCharCode(parseInt(hex, 16)));
    expect([...UNICODE_SPACE_SEPARATORS]).toEqual(fromMigration);
  });
});

describe('global search terms, which are normalised in SQL afterwards', () => {
  it('escapes the metacharacters that survive normalisation', () => {
    expect(normalisedSearchTerm('%')).toBe('\\%');
    expect(normalisedSearchTerm('back\\slash')).toBe('back\\\\slash');
  });

  it('leaves the underscore alone', () => {
    // afldb_normalise_name turns `_` into a space, so it never reaches
    // the pattern as a wildcard. Escaping it would normalise to "\ " and
    // the search would match nothing at all — the reason this differs
    // from escapeLike rather than reusing it.
    expect(normalisedSearchTerm('jack_dyer')).toBe('jack_dyer');
  });

  it('leaves an ordinary query untouched', () => {
    expect(normalisedSearchTerm('Gary Ablett')).toBe('Gary Ablett');
  });
});

/**
 * AFLDB-ISSUE-402: the AFLW source stores the club name current at scrape time,
 * so six of 18 stored names are First Nations names and a search for the
 * English name found nothing. `STORED` is the aflw.clubs content read from
 * afldb_dev on 17 Dec 2026.
 */
describe('AFLW club search names (AFLDB-ISSUE-402)', () => {
  const STORED: AflwClubRowInput[] = [
    ['ade', 'Kuwarna'], ['brl', 'Brisbane'], ['car', 'Carlton'], ['col', 'Collingwood'],
    ['ess', 'Essendon'], ['fre', 'Walyalup'], ['gcs', 'Gold Coast'], ['gee', 'Geelong'],
    ['gws', 'GWS Giants'], ['haw', 'Hawthorn'], ['kan', 'North Melbourne'], ['mel', 'Narrm'],
    ['pta', 'Yartapuulti'], ['ric', 'Richmond'], ['stk', 'Euro-Yroke'], ['syd', 'Sydney'],
    ['wbd', 'Western Bulldogs'], ['wce', 'Waalitj Marawar'],
  ].map(([code, name]) => ({ code, name }));
  // The same clubs if a later scrape stores English names instead.
  const ENGLISH: AflwClubRowInput[] = STORED.map((c) => ({
    ...c, name: AFLW_CLUB_ALIASES[c.code].english,
  }));
  const codes = (q: string, clubs = STORED, limit = 10) =>
    rankAflwClubs(q, clubs, limit).map((h) => h.code);

  it('has an entry for every one of the 18 stored club codes and no other', () => {
    expect(Object.keys(AFLW_CLUB_ALIASES).sort()).toEqual(STORED.map((c) => c.code).sort());
  });

  it('finds each club first by its English name, stored name and every alias', () => {
    for (const club of STORED) {
      const { english, aliases, nicknames } = AFLW_CLUB_ALIASES[club.code];
      for (const name of [club.name, english, ...aliases, ...nicknames]) {
        expect(codes(name)[0], `${name} -> ${club.code}`).toBe(club.code);
        expect(codes(name.toUpperCase())[0], `${name} upper`).toBe(club.code);
      }
    }
  });

  it('finds the same club, once, whether the source stores the First Nations or the English name', () => {
    for (const club of STORED) {
      const { english, aliases, nicknames } = AFLW_CLUB_ALIASES[club.code];
      for (const name of [club.name, english, ...aliases, ...nicknames]) {
        for (const clubs of [STORED, ENGLISH]) {
          const hits = codes(name, clubs);
          expect(hits[0], `${name} -> ${club.code}`).toBe(club.code);
          expect(new Set(hits).size, `${name} duplicates`).toBe(hits.length);
        }
      }
    }
  });

  it('answers the required names', () => {
    expect(codes('Adelaide')).toEqual(['ade', 'pta']);
    expect(codes('Kuwarna')).toEqual(['ade']);
    expect(codes('Port Adelaide')).toEqual(['pta']);
    expect(codes('Fremantle')).toEqual(['fre']);
    expect(codes('St Kilda')).toEqual(['stk']);
    expect(codes('West Coast')).toEqual(['wce']);
    // Melbourne first, North Melbourne still found as a partial match.
    expect(codes('Melbourne')).toEqual(['mel', 'kan']);
    expect(codes('Narrm')).toEqual(['mel']);
  });

  it('treats hyphen, space, case and punctuation variants alike', () => {
    for (const q of ['Euro-Yroke', 'euro yroke', 'EURO  YROKE', ' euro-yroke ', 'st kilda', 'St. Kilda']) {
      expect(codes(q), q).toEqual(['stk']);
    }
    expect(normaliseClubTerm('  Euro--Yroke ')).toBe('euro yroke');
  });

  it('ranks exact above prefix above partial, and keeps partial matches', () => {
    const adelaide = rankAflwClubs('Adelaide', STORED, 10);
    expect(adelaide.map((h) => [h.code, h.rank])).toEqual([['ade', 1000], ['pta', 250]]);
    expect(rankAflwClubs('melb', STORED, 10).map((h) => [h.code, h.rank])).toEqual([['mel', 500], ['kan', 250]]);
    expect(codes('kilda')).toEqual(['stk']);
    // A nickname ranks below a name, so it never outranks an AFL club's own name in mixed autocomplete.
    expect(rankAflwClubs('Crows', STORED, 3).map((h) => [h.code, h.rank])).toEqual([['ade', 190]]);
    expect(rankAflwClubs('Lions', STORED, 3).map((h) => [h.code, h.rank])).toEqual([['brl', 190]]);
    expect(rankAflwClubs('Kuwarna', STORED, 3)[0].rank).toBe(1000);
    expect(rankAflwClubs('Sydney', STORED, 3).map((h) => h.code)).toEqual(['syd', 'gws']);
  });

  it('handles an ambiguous, unknown and empty term', () => {
    expect(codes('Port')).toEqual(['pta']);
    expect(codes('north')).toEqual(['kan']);
    expect(codes('Zzzz')).toEqual([]);
    for (const q of ['', '   ', '%', '_', '--', '\\']) expect(codes(q), JSON.stringify(q)).toEqual([]);
    expect(codes('Adelaide', STORED, 1)).toEqual(['ade']);
    expect(codes('Adelaide', STORED, 0)).toEqual([]);
  });

  it('shows the English name only beside a stored name that differs from it', () => {
    expect(aflwClubEnglishName('ade', 'Kuwarna')).toBe('Adelaide');
    expect(aflwClubEnglishName('ade', 'Adelaide')).toBeNull();
    expect(aflwClubEnglishName('stk', 'Euro-Yroke')).toBe('St Kilda');
    expect(aflwClubEnglishName('stk', 'St Kilda')).toBeNull();
    expect(aflwClubEnglishName('gws', 'GWS Giants')).toBeNull();
    expect(aflwClubEnglishName('zzz', 'Whoever')).toBeNull();
    const withEnglish = STORED.filter((c) => aflwClubEnglishName(c.code, c.name)).map((c) => c.code);
    expect(withEnglish).toEqual(['ade', 'fre', 'mel', 'pta', 'stk', 'wce']);
    expect(rankAflwClubs('Kuwarna', STORED, 3)[0]).toMatchObject({ name: 'Kuwarna', englishName: 'Adelaide' });
  });

  it('still finds a club code the table does not know by its stored name', () => {
    expect(codes('Tasmania', [{ code: 'tas', name: 'Tasmania' }])).toEqual(['tas']);
  });

  it('keeps its nicknames in step with the AFL club nickname source', () => {
    // CLUB_NICKNAMES maps a nickname to the AFL club name; the AFLW code of that club:
    const AFL_NAME_TO_CODE: Record<string, string> = {
      adelaide: 'ade', 'brisbane lions': 'brl', carlton: 'car', collingwood: 'col', essendon: 'ess',
      fremantle: 'fre', 'gold coast': 'gcs', geelong: 'gee', 'greater western sydney': 'gws',
      hawthorn: 'haw', 'north melbourne': 'kan', melbourne: 'mel', 'port adelaide': 'pta',
      richmond: 'ric', 'st kilda': 'stk', sydney: 'syd', 'western bulldogs': 'wbd', 'west coast': 'wce',
    };
    for (const [code, { aliases, nicknames }] of Object.entries(AFLW_CLUB_ALIASES)) {
      for (const alias of [...aliases, ...nicknames]) {
        const afl = CLUB_NICKNAMES[normaliseClubTerm(alias)];
        // Not every alias is a nickname (First Nations names, "GWS", "Brisbane Lions").
        if (afl !== undefined) expect(AFL_NAME_TO_CODE[afl], `${alias} -> ${afl}`).toBe(code);
      }
    }
    // The nicknames we rely on are all still present in the source.
    for (const nick of ['crows', 'blues', 'magpies', 'pies', 'bombers', 'dons', 'dockers', 'freo', 'suns', 'cats',
      'giants', 'hawks', 'kangaroos', 'roos', 'kangas', 'demons', 'dees', 'power', 'tigers', 'saints',
      'swans', 'bulldogs', 'dogs', 'doggies', 'eagles', 'lions']) {
      expect(CLUB_NICKNAMES[nick], nick).toBeDefined();
    }
  });

  it('keeps search text out of the SQL', () => {
    const src = readFileSync(join(__dirname, '..', 'src', 'db', 'queries', 'aflw.ts'), 'utf8');
    const body = src.slice(src.indexOf('export async function searchAflwClubs'));
    const fn = body.slice(0, body.indexOf('\n}\n'));
    expect(fn).toContain('rankAflwClubs(query');
    expect(fn).not.toMatch(/\$\{query\}/);
  });
});
