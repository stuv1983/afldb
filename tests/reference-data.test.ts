/**
 * AFLDB-ISSUE-093 Phase 1: the static/reference datasets under data/reference/
 * and their standalone loader, tools/migration/load_reference_data.py.
 *
 * The datasets replace hand-curated constants that lived inside the
 * legacy-dependent import_legacy_afl.py. These tests pin what porting must
 * not change: stable identifiers (club hist strings, slugs, stat keys), the
 * organization model (mergers link, never combine), and the loader's zero
 * dependency on AFLDB_LEGACY_SQLITE. No database is touched: the loader run
 * here is --print-plan only, which validates and counts without connecting.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { rebuildCensusScope } from '../src/lib/rollover/afl-api-ownership-census';
import { BROWNLOW_DECLARED_NO_MEDAL_SEASONS } from '../src/db/queries/player-derived';
import { predecessorJson } from './rollover-predecessor-fixture';

import { describe, expect, it } from 'vitest';

import { resolveTestPython } from './python-interpreter';

import {
  areCoSources,
  assertProjectableColumns,
  countIndependentWitnesses,
  DEFAULT_CORROBORATION_POLICY,
  getSourceFamily,
  independenceGroups,
  isPromotable,
  parseSourceFamilyRegistry,
  roundKey,
  roundKeysEqual,
  translateRound,
} from '@/lib/acquisition/source-families';

const root = join(__dirname, '..');
const refDir = join(root, 'data', 'reference');

function readJson(name: string): any {
  return JSON.parse(readFileSync(join(refDir, name), 'utf8'));
}

const sources = readJson('sources.json');
const seasons = readJson('seasons.json');
const clubs = readJson('clubs.json');
const statDefs = readJson('stat-definitions.json');
const statAvail = readJson('stat-availability.json');
const venueCanonical = readJson('venue-canonical.json');
const sourceFamiliesRaw = readJson('source-families.json');
const aflApiIdentities = readJson('afl-api-identities.json');

describe('ISSUE-316 ladder-season-scope reference fixtures', () => {
  const contract = (last: number, excluded: number[]) => ({ full_history: {
    season_range: { first_season: 1897, last_season: last }, current_season_excluded: { seasons: excluded },
  } });
  // The explicit predecessor of the 2026 rollover (2026 in progress); the tracked file is the successor's.
  const predecessorSeasons = predecessorJson('data/reference/seasons.json');
  it('keeps the predecessor out-of-range exclusion and active pending season unchanged', () => {
    expect(rebuildCensusScope(contract(2025, [2026]), predecessorSeasons)).toEqual({ firstSeason: 1897, lastSeason: 2025, excludedSeasons: [2026] });
    expect(predecessorSeasons.in_progress_seasons).toEqual([2026]);
  });
  it('included all 2026 football only in explicit synthetic completed metadata before the rollover', () => {
    const candidate = { ...structuredClone(predecessorSeasons), in_progress_seasons: [], _rehearsal_only: 'synthetic C2 football-complete fixture' };
    expect(rebuildCensusScope(contract(2026, []), candidate)).toEqual({ firstSeason: 1897, lastSeason: 2026, excludedSeasons: [] });
    expect(predecessorSeasons.in_progress_seasons).toEqual([2026]);
  });
  it('includes all 2026 football in the tracked successor state, with 2027 the excluded in-progress season (D-316-1)', () => {
    const tracked = JSON.parse(readFileSync(join(root, 'tools/rebuild/fitzroy/fitzroy-contract.json'), 'utf8'));
    expect(seasons.in_progress_seasons).toEqual([2027]);
    expect(rebuildCensusScope(tracked, seasons)).toEqual({ firstSeason: 1897, lastSeason: 2026, excludedSeasons: [2027] });
    // Sealing 2026 football accepts no Brownlow: all three 2026 Brownlow keys stay pending.
    const pending = statAvail.coverage_ranges.filter((s: any) => /brownlow/.test(s.stat_key) && s.first_season === 2026);
    expect(pending.map((s: any) => [s.stat_key, s.coverage])).toEqual([
      ['brownlow_match_votes', 'pending'], ['brownlow_round_votes', 'pending'], ['brownlow_season_total', 'pending'],
    ]);
  });
  it.each([[true, true], [true, false], [false, true]])('refuses either in-range incomplete declaration (%s/%s)', (referencePending, excluded) => {
    expect(() => rebuildCensusScope(contract(2026, excluded ? [2026] : []), { ...predecessorSeasons, in_progress_seasons: referencePending ? [2026] : [] }))
      .toThrow(/intersects/);
  });
  it('refuses missing reference coverage and preserves historical no-GF metadata rules', () => {
    expect(() => rebuildCensusScope(contract(2026, []), { ...predecessorSeasons, last_season: 2025, in_progress_seasons: [] })).toThrow(/cover/);
    expect(readFileSync(join(root, 'tools/migration/rebuild_derived.py'), 'utf8')).toContain("WHEN s.year = (SELECT season FROM latest)");
  });
});

describe('sources dataset', () => {
  it('carries the seven registry rows with unique keys and valid kinds', () => {
    const keys = sources.sources.map((s: any) => s.key);
    expect(keys).toEqual([
      'fitzroy_afldata', 'afltables', 'wikipedia', 'wikipedia_22under22',
      'draftguru', 'footywire', 'sports_data_lab',
    ]);
    const kinds = new Set(['upstream_dataset', 'scrape', 'manual', 'derived']);
    for (const s of sources.sources) expect(kinds.has(s.kind)).toBe(true);
  });
});

describe('seasons dataset', () => {
  it('starts at 1897 and tiles the league eras contiguously', () => {
    expect(seasons.first_season).toBe(1897);
    expect(seasons.last_season).toBeGreaterThanOrEqual(2026);
    let year = seasons.first_season;
    for (const era of seasons.league_eras) {
      expect(era.first_season).toBe(year);
      year = (era.last_season ?? seasons.last_season) + 1;
    }
    expect(year).toBe(seasons.last_season + 1);
    // The league renamed for 1990: VFL through 1989, AFL after.
    expect(seasons.league_eras).toEqual([
      { league: 'VFL', first_season: 1897, last_season: 1989 },
      { league: 'AFL', first_season: 1990, last_season: null },
    ]);
  });

  it('keeps in-progress seasons inside the range', () => {
    for (const y of seasons.in_progress_seasons) {
      expect(y).toBeGreaterThanOrEqual(seasons.first_season);
      expect(y).toBeLessThanOrEqual(seasons.last_season);
    }
  });
});

describe('clubs dataset', () => {
  const identities = clubs.identities;
  const byHist = new Map(identities.map((c: any) => [c.hist, c]));

  it('holds all 24 historical identities with unique stable identifiers', () => {
    expect(identities).toHaveLength(24);
    for (const field of ['hist', 'slug', 'name']) {
      expect(new Set(identities.map((c: any) => c[field])).size).toBe(24);
    }
    expect(identities.filter((c: any) => c.is_current_afl_club)).toHaveLength(18);
  });

  it('preserves the succession model exactly', () => {
    expect((byHist.get('Footscray') as any).successor_hist).toBe('Western Bulldogs');
    expect((byHist.get('Kangaroos') as any).successor_hist).toBe('North Melbourne');
    expect((byHist.get('South Melbourne') as any).successor_hist).toBe('Sydney');
    // Mergers do NOT point at a successor identity: Fitzroy's and the
    // Bears' records stay their own; the link is an organization relation.
    expect((byHist.get('Fitzroy') as any).successor_hist).toBeNull();
    expect((byHist.get('Brisbane Bears') as any).successor_hist).toBeNull();
    expect((byHist.get('University') as any).succession).toBe('defunct');
    for (const c of identities) {
      if (c.successor_hist !== null) expect(byHist.has(c.successor_hist)).toBe(true);
      expect(c.is_current_afl_club).toBe(c.succession === 'current');
    }
  });

  it('keeps the three organization relations, targeting organizations only', () => {
    const orgSlugs = new Set(
      identities.filter((c: any) => c.successor_hist === null).map((c: any) => c.slug),
    );
    expect(clubs.organization_relations).toHaveLength(3);
    for (const rel of clubs.organization_relations) {
      expect(orgSlugs.has(rel.from_slug)).toBe(true);
      if (rel.relation === 'folded') expect(rel.to_slug).toBeNull();
      else expect(orgSlugs.has(rel.to_slug)).toBe(true);
    }
    const merged = clubs.organization_relations
      .filter((r: any) => r.relation === 'merged_into')
      .map((r: any) => r.from_slug)
      .sort();
    expect(merged).toEqual(['brisbane-bears', 'fitzroy']);
  });

  it('keeps identity spans inside the season range', () => {
    for (const c of identities) {
      const last = c.last_season ?? seasons.last_season;
      expect(c.first_season).toBeGreaterThanOrEqual(seasons.first_season);
      expect(last).toBeGreaterThanOrEqual(c.first_season);
      // Only non-current identities may have a closed span.
      if (c.last_season !== null) expect(c.is_current_afl_club).toBe(false);
    }
  });
});

describe('stat definitions dataset', () => {
  it('carries the 21 per-match keys plus the three Brownlow grains, never the generic key', () => {
    const keys = statDefs.definitions.map((d: any) => d.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(24);
    for (const grain of ['brownlow_match_votes', 'brownlow_round_votes', 'brownlow_season_total']) {
      expect(keys).toContain(grain);
    }
    // The single 'brownlow' key gave one answer to three questions; the
    // importer deletes it and the static dataset must never resurrect it.
    expect(keys).not.toContain('brownlow');
    expect(keys).toContain('marks_i50');
    expect(keys).toContain('inside50s');
  });
});

describe('stat availability dataset', () => {
  it('is either pending extraction or a valid coverage grid', () => {
    expect(['PENDING_EXTRACTION', 'READY']).toContain(statAvail.status);
    if (statAvail.status !== 'READY') {
      expect(statAvail.coverage_ranges).toHaveLength(0);
      return;
    }
    const defined = new Set(statDefs.definitions.map((d: any) => d.key));
    const coverage = new Set(['complete', 'partial', 'not_collected', 'not_applicable', 'pending']);
    const seen = new Set<string>();
    for (const r of statAvail.coverage_ranges) {
      expect(defined.has(r.stat_key)).toBe(true);
      expect(coverage.has(r.coverage)).toBe(true);
      expect(r.first_season).toBeGreaterThanOrEqual(seasons.first_season);
      expect(r.last_season).toBeLessThanOrEqual(seasons.last_season);
      for (let y = r.first_season; y <= r.last_season; y++) {
        const cell = `${r.stat_key}:${y}`;
        expect(seen.has(cell), `${cell} covered twice`).toBe(false);
        seen.add(cell);
      }
    }
    // The NULL-era semantics ISSUE-093 exists to preserve: the 1935-1983
    // per-match Brownlow gap must survive the port. Inside it, 1942-1945 is
    // not_applicable (no medal awarded in the war years), not not_collected —
    // as extracted from the pre-rebuild baseline.
    for (let y = 1935; y <= 1983; y++) {
      const gap = statAvail.coverage_ranges.find(
        (r: any) => r.stat_key === 'brownlow_match_votes'
          && r.first_season <= y && y <= r.last_season,
      );
      expect(gap, `brownlow_match_votes ${y} missing from grid`).toBeDefined();
      expect(gap.coverage).toBe(y >= 1942 && y <= 1945 ? 'not_applicable' : 'not_collected');
    }
  });

  // AFLDB-ISSUE-365, owner decision D-365-1: the ONLY evidence that "no medal was awarded" is an explicit
  // declaration. The recompute's constant is pinned to literals AND to this committed JSON, never to
  // `coverage-registry` status (registry `unsupported` also covers 2027, for a different reason).
  it('D-365-1: the declared no-medal season constant is exactly 1897-1923 and 1942-1945 and equals the reference grid', () => {
    expect(BROWNLOW_DECLARED_NO_MEDAL_SEASONS).toEqual([
      { firstSeason: 1897, lastSeason: 1923 },
      { firstSeason: 1942, lastSeason: 1945 },
    ]);
    type CoverageRange = { stat_key: string; coverage: string; first_season: number; last_season: number };
    for (const key of ['brownlow_season_total', 'brownlow_round_votes', 'brownlow_match_votes']) {
      const declared = (statAvail.coverage_ranges as CoverageRange[])
        .filter((r) => r.stat_key === key && r.coverage === 'not_applicable')
        .map((r) => ({ firstSeason: r.first_season, lastSeason: r.last_season }));
      expect(declared, `${key} not_applicable ranges`).toEqual([...BROWNLOW_DECLARED_NO_MEDAL_SEASONS]);
    }
    // No fixture, in-progress or completed-but-unloaded season may ever be declared.
    for (const year of [2026, 2027, 2063, 2084, 2089]) {
      expect(BROWNLOW_DECLARED_NO_MEDAL_SEASONS.some((r) => r.firstSeason <= year && year <= r.lastSeason)).toBe(false);
    }
  });

  it('D-365-1: the recompute reads neither the registry status nor the season\'s existing coverage row', () => {
    const source = readFileSync(join(root, 'src', 'db', 'queries', 'player-derived.ts'), 'utf8');
    // (The comment above the constant names the registry to say why it is NOT the source; an import is the test.)
    expect(source).not.toMatch(/^import[^;]*(coverage-registry|@afldb\/domain)/m);
    const start = source.indexOf('export async function recomputeBrownlowCoverage');
    const end = source.indexOf('\nexport ', start + 1);
    const body = source.slice(start, end === -1 ? undefined : end);
    expect(body.length).toBeGreaterThan(500);
    // It writes stat_availability; it must never SELECT from it, which would let an existing not_applicable row survive.
    expect(body).not.toMatch(/FROM\s+stat_availability/i);
    // Every grain's final branch is the declared-or-pending pair, and none infers absence from a missing medal.
    expect(body.match(/WHEN c\.declared_no_medal\s+THEN 'not_applicable'\s+ELSE 'pending'/g)).toHaveLength(3);
    expect(body).not.toMatch(/ELSE 'not_applicable'/);
  });
});

describe('venue canonical dataset', () => {
  it('carries the three unambiguous expansions unchanged', () => {
    expect(venueCanonical.canonical_names).toEqual({
      'M.C.G.': 'Melbourne Cricket Ground',
      'S.C.G.': 'Sydney Cricket Ground',
      'W.A.C.A.': 'WACA Ground',
    });
  });
});

/*
 * AFLDB-ISSUE-228 S1 (§5.3) — the AFL.com.au provider-id maps. Teams validate
 * against clubs.json 'hist' (never by raw name, per §6.2); the six clubs
 * whose AFL API raw name differs from legacy_club_hist are the ones §2.1's
 * evidence names, exactly. As of AFLDB-ISSUE-244 I244-F003 (2026-09-21), this
 * file declares all 17 distinct provider venue identities observed in the
 * supported real 2026 AFL API snapshot, each a genuine, evidenced identity,
 * never a guess (afldb-issue244.md §37.12). An unmapped venue is no longer
 * merely a warning that leaves `venue_id` NULL: a provider `CD_V` the AFL API
 * supplies but this map does not cover now fails closed in
 * `settle-afl-api.ts` — the match is refused from automatic canonical
 * application, not silently written with a NULL venue (see
 * `settle-afl-api.ts`'s `venueIdentityUnresolved` gate and
 * `tests/integration/settle-afl-api.test.ts`'s I244-F003 cases). This file's
 * contract is specifically the supported 2026 provider venue set — not every
 * real AFL venue worldwide, historical or future, needs a deterministic
 * mapping here; a real venue that has never played an AFL API-tracked match
 * is not a defect in this file.
 */
describe('AFL API identity maps (AFLDB-ISSUE-228 S1)', () => {
  const clubsByHist = new Set(clubs.identities.map((c: any) => c.hist));

  it('declares all 18 current AFL clubs with a unique CD_T id and a hist that resolves', () => {
    const teamKeys = Object.keys(aflApiIdentities.teams).filter((k) => k !== '$comment');
    expect(teamKeys).toHaveLength(18);
    expect(new Set(teamKeys).size).toBe(18);
    const hists = teamKeys.map((k) => aflApiIdentities.teams[k].hist);
    expect(new Set(hists).size).toBe(18);
    for (const hist of hists) expect(clubsByHist.has(hist)).toBe(true);
    // The six raw names known to differ from legacy_club_hist (§2.1).
    const differing = teamKeys.filter((k) => aflApiIdentities.teams[k].raw_name !== aflApiIdentities.teams[k].hist);
    expect(differing.sort()).toEqual(
      ['CD_T10', 'CD_T1000', 'CD_T1010', 'CD_T150', 'CD_T160', 'CD_T70'].sort(),
    );
  });

  it('declares one compSeason id/providerId per captured season, 2022-2027', () => {
    const seasonKeys = Object.keys(aflApiIdentities.seasons).filter((k) => k !== '$comment');
    expect(seasonKeys.sort()).toEqual(['2022', '2023', '2024', '2025', '2026', '2027']);
    const ids = seasonKeys.map((y) => aflApiIdentities.seasons[y].compSeasonId);
    expect(new Set(ids).size).toBe(6);
    // compSeasonId increases monotonically with year across every captured season.
    const sorted = [...seasonKeys].sort((a, b) => Number(a) - Number(b));
    for (let i = 1; i < sorted.length; i++) {
      expect(aflApiIdentities.seasons[sorted[i]].compSeasonId)
        .toBeGreaterThan(aflApiIdentities.seasons[sorted[i - 1]].compSeasonId);
    }
  });

  it('never guesses a venue mapping: every declared venue also has raw_name evidence', () => {
    const venueKeys = Object.keys(aflApiIdentities.venues).filter((k) => k !== '$comment');
    expect(new Set(venueKeys).size).toBe(venueKeys.length);
    for (const key of venueKeys) {
      expect(aflApiIdentities.venues[key].raw_name).toBeTruthy();
      expect(aflApiIdentities.venues[key].legacy_name).toBeTruthy();
      expect(key).toMatch(/^CD_V\d+$/);
    }
    // AFLDB-ISSUE-244 I244-F003 (2026-09-21, two continuations): a READ-ONLY
    // query against afldb_test's real `venues` table
    // (transaction_read_only=on, no row altered) proved nine of these
    // deterministically, on top of the pre-existing M.C.G./S.C.G. pair —
    // five via src/search/nl/vocab.ts's tracked VENUE_NICKNAMES evidence
    // cross-checked against the query's own legacy_name column (Gabba,
    // Docklands/Marvel Stadium, Kardinia Park/GMHBA Stadium, Perth
    // Stadium/Optus Stadium, York Park/UTAS Stadium), and four because the
    // provider's raw venue name is IDENTICAL to a real legacy_name (Adelaide
    // Oval, Norwood Oval, Hands Oval, Barossa Park). The remaining six were
    // resolved by authoritative public naming-rights-history evidence — TIO
    // Stadium/Marrara Oval, TIO Traeger Park/Traeger Park, Corroboree Group
    // Oval Manuka/Manuka Oval, Ninja Stadium/Bellerive Oval, People First
    // Stadium/Carrara, ENGIE Stadium/Sydney Showground — see
    // afldb-issue244.md §37.12 for the full per-venue evidence table. All 17
    // distinct provider venues observed in the supported real 2026 AFL API
    // snapshot are now mapped; none was guessed. This list grows only on new
    // evidence — see this file's own module comment above.
    expect(venueKeys.sort()).toEqual([
      'CD_V150', 'CD_V160', 'CD_V190', 'CD_V2', 'CD_V20', 'CD_V200',
      'CD_V2125', 'CD_V2925', 'CD_V30', 'CD_V313', 'CD_V374', 'CD_V386', 'CD_V40',
      'CD_V4105', 'CD_V43', 'CD_V6', 'CD_V60', 'CD_V81',
    ].sort());
    // AFLDB-ISSUE-229 B2 (2026-11-01): CD_V313 'Mars Stadium' (Ballarat) is the canonical 'Eureka Stadium'
    // (venues.id 16). Unique support: all five 2023-2025 matches the provider places at CD_V313 map one to
    // one, by date and clubs, onto the five canonical Eureka Stadium matches (docs/v2/issue229-b2-2027-feed-check-2026-11-01.md).
    expect(aflApiIdentities.venues.CD_V313).toEqual({ raw_name: 'Mars Stadium', legacy_name: 'Eureka Stadium' });
  });

  it('declares provider LABELS apart from clubs and venues: placeholder teams and the To Be Confirmed venue (ISSUE-229 B2)', () => {
    const labelTeams = Object.keys(aflApiIdentities.placeholder_teams).filter((k) => k !== '$comment');
    expect(labelTeams).toHaveLength(22);
    expect(labelTeams.sort()).toEqual(Array.from({ length: 22 }, (_, i) => `CD_T${3000 + i}`).sort());
    // A label is never a club and never also a real team; the venue label is never a venue.
    for (const key of labelTeams) {
      expect(aflApiIdentities.teams[key]).toBeUndefined();
      expect(aflApiIdentities.placeholder_teams[key].raw_name).toBeTruthy();
    }
    expect(aflApiIdentities.placeholder_venues.CD_V2385).toEqual({ raw_name: 'To Be Confirmed' });
    expect(aflApiIdentities.venues.CD_V2385).toBeUndefined();
  });
});

describe('load_reference_data.py', () => {
  const loaderSource = readFileSync(
    join(root, 'tools', 'migration', 'load_reference_data.py'), 'utf8');

  const commonSource = readFileSync(
    join(root, 'tools', 'migration', 'common.py'), 'utf8');

  /*
   * AFLDB-ISSUE-093 §H12 — the REFERENCE stage of the first clean rebuild died here.
   *
   * guard_cascade() probed every transitive FK dependent of its truncate roots with
   * `SELECT count(*)`. That closure reaches admin and link-review relations the
   * afldb_import role is deliberately denied, so the run ended in
   * InsufficientPrivilege on player_link_match_candidates — after the destructive
   * reset had already emptied the database. Granting that one table would only have
   * moved the failure to player_match_period_stats, the next unregistered relation
   * in the same closure.
   *
   * These tests are the reason another destructive rebuild does not have to be the
   * thing that discovers the next one.
   */
  describe('cascade guard under the restricted import role (§H12)', () => {
    it('never probes a dependent with an unguarded count', () => {
      // The exact shape that failed: a count over a table named by the FK closure.
      expect(loaderSource).not.toMatch(/scalar\(pg,\s*f?["']SELECT count\(\*\) FROM \{/);
    });

    it('classifies dependents through the catalogue, not by reading them', () => {
      expect(loaderSource).toContain('selectable(pg, outside)');
      expect(commonSource).toContain('has_table_privilege');
      // has_table_privilege() needs no privilege on its argument; that is the point.
      expect(commonSource).toMatch(/def selectable\(/);
    });

    it('counts rows only in dependents it has proven readable', () => {
      expect(loaderSource).toContain('any_rows(pg, [t for t in outside if t in readable])');
    });

    it('refuses, rather than assuming, when a dependent cannot be read', () => {
      expect(loaderSource).toContain('unreadable = [t for t in outside if t not in readable]');
      expect(loaderSource).toMatch(/if unreadable and not allow_cascade:[\s\S]{0,400}sys\.exit/);
      expect(loaderSource).toContain('cannot be shown to be');
    });

    it('keeps the populated-dependent refusal it always had', () => {
      expect(loaderSource).toMatch(/if populated:[\s\S]{0,400}sys\.exit/);
      expect(loaderSource).toContain('which hold data this loader does not rebuild');
    });

    it('takes the cascade closure from the POPULATED roots, not the union (§H13)', () => {
      // The §H12 defect. Migrations 015/016 SEED stat_definitions and
      // stat_availability, so a freshly migrated database is never fully empty —
      // the whole-union short circuit could never fire, and the closure of the
      // EMPTY clubs/seasons roots was adjudicated anyway. A truncate that will be
      // skipped cascades into nothing, so only populated roots may contribute.
      expect(loaderSource).toContain('populated_roots = any_rows(pg, sorted(to_truncate))');
      expect(loaderSource).toContain('cascade_dependents(pg, populated_roots)');
      expect(loaderSource).not.toContain('cascade_dependents(pg, sorted(to_truncate))');
      // The behavioural proof of this lives in tests/python/reference_cascade_contract.py;
      // this assertion only pins the shape it depends on.
    });

    it('will not let the guard and the truncate disagree about the roots (§H13)', () => {
      expect(loaderSource).toContain('_cleared_roots');
      expect(loaderSource).toMatch(/unadjudicated = sorted\(set\(populated\) - _cleared_roots\)/);
    });

    it('skips a TRUNCATE whose targets are already empty', () => {
      // TRUNCATE ... CASCADE needs privileges on the whole cascade set, not just on
      // the tables named — and the cascade from clubs reaches relations afldb_import
      // may not touch. Truncating an empty table removes nothing, so it is skipped.
      expect(loaderSource).toMatch(/def reload_truncate\(/);
      const body = loaderSource.slice(loaderSource.indexOf('def reload_truncate('));
      // the emptiness check comes BEFORE the statement it guards
      expect(body.indexOf('populated = any_rows(')).toBeGreaterThan(-1);
      expect(body.indexOf('populated = any_rows('))
        .toBeLessThan(body.indexOf('truncate(pg, *tables)'));
      expect(body).toMatch(/if not populated:\s*\n\s*return/);
      for (const call of ['reload_truncate(pg, "seasons")',
                          'reload_truncate(pg, "clubs", "club_aliases")',
                          'reload_truncate(pg, "stat_definitions", "stat_availability")']) {
        expect(loaderSource).toContain(call);
      }
      // No GROUP LOADER calls the raw truncate() any more. Scoped to a quoted table
      // literal, which is how the group loaders name their targets — reload_truncate's
      // own `truncate(pg, *tables)` delegation is the one legitimate call site.
      expect(loaderSource).not.toMatch(/^\s{4}truncate\(pg, "/m);
    });

    it('needs no new grant: privileges.sql is untouched by this repair', () => {
      const privileges = readFileSync(
        join(root, 'tools', 'maintenance', 'privileges.sql'), 'utf8');
      // The relation in the closure that afldb_import cannot read stays that way.
      expect(privileges).not.toContain('GRANT SELECT ON player_link_match_candidates');
      // AFLDB-ISSUE-253 (migration 109) later granted SELECT on
      // player_match_period_stats for the Data Editor's deleteMatch, not for
      // this loader. The guard is unchanged: it now counts that dependent
      // instead of refusing because it cannot read it, and still refuses when
      // it is populated. SELECT only -- never a write.
      expect(privileges).toContain('GRANT SELECT ON player_match_period_stats TO afldb_import');
      expect(privileges).not.toMatch(/GRANT[^;]*\b(INSERT|UPDATE|DELETE|TRUNCATE)\b[^;]*ON player_match_period_stats\b/);
    });
  });

  /*
   * The generalisation. Migration 045 seeded import_writable_tables from every
   * public base table that then existed, so anything created AFTER 045 is revoked
   * from afldb_import unless it calls afldb_meta.grant_import_write(). That is the
   * mechanism, and it will keep producing relations the FK closure reaches and the
   * import role cannot read. This test pins the set so a new one is a visible,
   * DB-free change rather than a surprise mid-rebuild.
   */
  describe('post-045 tables unreadable to afldb_import (§H12)', () => {
    const migrations = join(root, 'src', 'db', 'migrations');
    const files = readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();

    const created: { table: string; migration: string }[] = [];
    const registered = new Set<string>();
    for (const f of files) {
      const sql = readFileSync(join(migrations, f), 'utf8')
        .split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');
      if (Number(f.slice(0, 3)) > 45) {
        for (const m of sql.matchAll(
          /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z0-9_]+)\s*\(/gi)) {
          created.push({ table: m[1].toLowerCase(), migration: f });
        }
      }
      for (const m of sql.matchAll(/grant_import_write\('([a-z0-9_]+)'\)/gi)) {
        registered.add(m[1].toLowerCase());
      }
    }

    it('finds the tables created after 045 that never registered import write', () => {
      const unregistered = created
        .filter((c) => !registered.has(c.table)).map((c) => c.table).sort();
      // Exact equality on purpose: a NEW post-045 table that skips
      // grant_import_write() must show up here as a visible source diff, so a
      // human decides whether it belongs in the reference loader's FK cascade
      // closure BEFORE the next destructive rebuild. A subset check would let
      // one appear silently.
      expect(unregistered).toEqual([
        // 104 (AFLDB-ISSUE-235). The afl_api human identity adjudication
        // ledger is append-only BY GRANT, like canonical_applications:
        // afldb_import gets SELECT, INSERT and the sequence only (re-granted
        // in privileges.sql), afldb_auth SELECT. Registering it would restore
        // UPDATE/DELETE/TRUNCATE on every reconcile. Its players(id) FK puts
        // it in the cascade closure, but afldb_import can SELECT it, so the
        // populated-roots guard counts it rather than being blocked by it.
        'afl_api_identity_adjudications',
        'app_health_events',
        // 121 (AFLDB-ISSUE-452). Permanent actor numbers, written only by the
        // triggers on auth_users. It has no foreign key of its own, so no
        // TRUNCATE ... CASCADE of the reference loader can reach it; foreign-key
        // checks of afldb_import's writes run as the table owner.
        'auth_actors',
        // 111 (AFLDB V2 Stage 4, curated awards). The proposal table and its
        // decision ledger name their award, player and club by natural identity
        // (slug / durable player identity string), so they carry NO foreign key
        // into awards, players, clubs or award_winners and sit outside the
        // reference loader's FK cascade closure. Not registered import-writable:
        // the ledger is append-only by grant and the proposal's value columns are
        // immutable by column-scoped grant (re-granted in privileges.sql); the
        // registry loop would restore UPDATE/DELETE/TRUNCATE on every reconcile.
        'award_proposal_decisions',
        'award_proposals',
        // 116 (Brownlow correction receipts). Owner-operated, append-only by trigger, with every
        // app/import/auth privilege revoked, so it can never be import-writable and carries no
        // foreign key into the reference closure.
        'brownlow_correction_receipts',
        // 113 (AFLDB V2 Launch F, Brownlow eligibility). The append-only ledger of
        // administrator eligibility decisions. It names its player by the durable identity
        // string and carries NO foreign key into players or seasons (only auth_users and
        // itself), so it sits outside the reference loader's FK cascade closure. Not
        // registered import-writable: it is append-only by grant (SELECT, INSERT and the
        // sequence, re-granted in privileges.sql); the registry loop would restore
        // UPDATE/DELETE/TRUNCATE on every reconcile.
        'brownlow_eligibility_decisions',
        // 094 (AFLDB-ISSUE-155 Phase C1). The Brownlow administration
        // workflow: a record of who drafted, finalised, voided and
        // published. Deliberately outside afldb_meta.import_writable_tables
        // for the same reason as canonical_applications / data_edits —
        // registering it would restore UPDATE/DELETE/TRUNCATE to the
        // import role on every reconcile — and mirrored narrowly in
        // privileges.sql (SELECT/INSERT/UPDATE/DELETE, no TRUNCATE, no
        // sequence). Carrying these two tables into the ISSUE-151
        // promotion/restore lineage is the §27.28 / §27.22 follow-up.
        'brownlow_season_authority',
        'brownlow_vote_entry_state',
        // 083 (AFLDB-ISSUE-122). The canonical application ledger is
        // append-only BY GRANT: migration 083 hands afldb_import SELECT,
        // INSERT and the sequence only, and afldb_auth SELECT. Registering
        // it would restore UPDATE/DELETE/TRUNCATE on every privileges
        // reconcile and silently end the append-only guarantee — the same
        // distinction promotion_decisions makes below.
        'canonical_applications',
        'data_edits',
        // 120 (AFLDB-ISSUE-421). The append-only ledger of administrator acceptances and
        // reopens of data_issues. It names its subject by a durable identity string and
        // carries NO foreign key into players or draft_persons (only auth_users and itself),
        // so it sits outside the reference loader's FK cascade closure. Not registered
        // import-writable: it is append-only by grant (SELECT, INSERT and the sequence,
        // re-granted in privileges.sql); the registry loop would restore
        // UPDATE/DELETE/TRUNCATE on every reconcile.
        'data_issue_adjudications',
        // 073 / 078 (AFLDB-ISSUE-086 / -109). Human overrides are not
        // importer-owned: privileges.sql grants replay SELECT plus only
        // the column-scoped Data Editor upsert capability, and keeps the
        // table outside afldb_meta.import_writable_tables.
        'data_overrides',
        // 112 (AFLDB V2 Stage 4, derived awards). The append-only ledger of published
        // derivations (today the Coleman Medal). It carries NO foreign key into awards,
        // players, clubs, matches or award_winners (only auth_users and itself), so it
        // sits outside the reference loader's FK cascade closure. Not registered
        // import-writable: it is append-only by grant (SELECT, INSERT and the sequence,
        // re-granted in privileges.sql); the registry loop would restore
        // UPDATE/DELETE/TRUNCATE on every reconcile.
        // 114 (AFLDB V2 Launch F, derived awards). The append-only provenance ledger of
        // projecting a published derivation into award_winners (keys and actions only).
        // Its only foreign keys are auth_users and derived_award_results, so it sits
        // outside the reference loader's FK cascade closure. Not registered
        // import-writable: append-only by grant, re-granted in privileges.sql.
        'derived_award_projections',
        'derived_award_results',
        // 080 (AFLDB-ISSUE-118). The external grid corpus: immutable
        // captured evidence, append-only by grant (SELECT/INSERT plus the
        // one is_current column), never registered for import write. It is
        // classified in the promotion contract (tools/db/promotion-inventory.ts)
        // rather than the football/import-writable set.
        'external_grid_axes',
        'external_grid_sources',
        'external_grids',
        'nl_search_feedback',
        'nl_search_log',
        'nl_search_review',
        'player_link_match_candidates',
        'player_link_resolutions',
        'player_link_suggestions',
        'player_match_period_stats',
        // 074 (AFLDB-ISSUE-096). The promotion ledger is append-only BY GRANT:
        // afldb_auth gets SELECT, INSERT and nothing else. Registering it would
        // hand back UPDATE/DELETE/TRUNCATE on every privileges reconcile and
        // silently end the append-only guarantee — migration 074 says so in
        // full. Its sibling promotion_candidates IS registered and is absent
        // from this list, which is the distinction working.
        'promotion_decisions',
      ]);
    });

    it('confirms the two that sit in the reference loader cascade closure', () => {
      // player_link_match_candidates -> players -> clubs/seasons  (migration 067)
      // player_match_period_stats.club_id -> clubs                (migration 062)
      // player_link_resolutions is also in the closure but privileges.sql grants it
      // SELECT explicitly (migration 068), so it reads fine.
      //
      // Of the two entries added above: data_overrides has no FK to any truncate
      // root at all (admin_user_id -> auth_users only), so it is outside the
      // closure entirely. promotion_decisions IS transitively reachable —
      // seasons <- promotion_candidates.season <- promotion_decisions.candidate_id
      // — and afldb_import cannot SELECT it. That is not a defect and not a third
      // member of this pair: since §H13 the closure is taken from POPULATED roots
      // only, and a clean rebuild's roots are empty, so it is never adjudicated.
      // If seasons is ever truncated while populated, the guard refuses — which is
      // the fail-closed behaviour working, not a privilege to widen here.
      //
      // AFLDB-ISSUE-253 (migration 109): player_match_period_stats is still
      // unregistered, but privileges.sql now grants it SELECT (deleteMatch's
      // AFLDB-ISSUE-180 pre-check), so of this pair only
      // player_link_match_candidates remains unreadable to afldb_import.
      for (const t of ['player_link_match_candidates', 'player_match_period_stats']) {
        expect(registered.has(t)).toBe(false);
      }
      const privileges = readFileSync(
        join(root, 'tools', 'maintenance', 'privileges.sql'), 'utf8');
      expect(privileges).toContain('GRANT SELECT ON player_link_resolutions TO afldb_import');
      expect(privileges).toContain('GRANT SELECT ON player_match_period_stats TO afldb_import');
    });
  });

  it('has zero dependency on the legacy SQLite path', () => {
    // The docstring may name AFLDB_LEGACY_SQLITE to say it is not used; the
    // code must never read it or open the legacy database.
    expect(loaderSource).not.toContain('require_env("AFLDB_LEGACY_SQLITE"');
    expect(loaderSource).not.toContain("require_env('AFLDB_LEGACY_SQLITE'");
    expect(loaderSource).not.toContain('connect_legacy');
    expect(loaderSource).not.toMatch(/import sqlite|sqlite3/);
  });

  // .venv layout differs by platform: POSIX venvs put the interpreter under
  // bin/, Windows venvs under Scripts/ with a .exe suffix.
  const python = resolveTestPython(root);
  // common.py imports psycopg at module level, so --print-plan needs it even
  // though it never connects.
  const probe = spawnSync(python, ['-c', 'import psycopg'], { encoding: 'utf8' });
  const canRun = !probe.error && probe.status === 0;

  it('AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)', () => {
    expect(canRun, `${python} cannot import psycopg; see docs/testing.md section 2`).toBe(true);
  });

  it('--print-plan validates the datasets and is deterministic', () => {
    const run = () => spawnSync(
      python, ['tools/migration/load_reference_data.py', '--print-plan'],
      { cwd: root, encoding: 'utf8' },
    );
    const first = run();
    expect(first.status, `stderr:\n${first.stderr}`).toBe(0);
    expect(first.stdout).toContain('reference datasets valid');
    expect(first.stdout).toContain('clubs:            24');
    expect(first.stdout).toContain('stat definitions: 24');
    const second = run();
    expect(second.status).toBe(0);
    expect(second.stdout).toBe(first.stdout);
  });

  /*
   * AFLDB-ISSUE-093 §H13 — the BEHAVIOURAL contract.
   *
   * The §H12 tests above are source-string contracts. They passed while the control
   * flow was wrong, because they could assert the shape of the short circuit but not
   * that it ever fired. This drives the real guard_cascade() and reload_truncate()
   * against a fake connection and asserts what they actually do. No database.
   */
  it('cascade guard behaves correctly (tests/python/reference_cascade_contract.py)',
    () => {
      const run = spawnSync(python, ['tests/python/reference_cascade_contract.py'],
        { cwd: root, encoding: 'utf8' });
      expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(0);
      expect(run.stdout).toContain('All cascade-guard scenarios hold.');
      expect(run.stdout).not.toContain('FAIL ');
      // the scenarios that matter most, named so a silent removal is visible here
      for (const scenario of [
        'A2 the closure is taken from the POPULATED roots only',
        'A4 no readability split is needed at all',
        'B1 the loader refuses',
        'C2 the guarded TRUNCATE is issued',
        'D2 an unadjudicated root is refused, not truncated',
      ]) {
        expect(run.stdout).toContain(`PASS  ${scenario}`);
      }
    });
});

/*
 * AFLDB-ISSUE-096 S1 — the source-family acquisition contract.
 *
 * data/reference/source-families.json declares, per (source key, family), the
 * external key shape, hash exclusions, required/known columns, round vocabulary
 * and independence group; src/lib/acquisition/source-families.ts parses it
 * fail-closed. These tests pin the parts of the contract that a later family
 * issue must not quietly relax: Kali and Squiggle stay ONE match witness,
 * lineups are never promotable, zero is not a weight, and round integers are
 * not comparable across sources. No database.
 */
describe('source families dataset (AFLDB-ISSUE-096 S1)', () => {
  const registry = parseSourceFamilyRegistry(sourceFamiliesRaw);

  const clone = (): any => JSON.parse(JSON.stringify(sourceFamiliesRaw));
  const familyIn = (data: any, sourceKey: string, family: string): any =>
    data.families.find((f: any) => f.source_key === sourceKey && f.family === family);
  const refuses = (mutate: (data: any) => void): void => {
    const data = clone();
    mutate(data);
    expect(() => parseSourceFamilyRegistry(data)).toThrow();
  };
  /** The `refuses` sibling, for a mutation that must still PARSE. */
  const mutated = (mutate: Parameters<typeof refuses>[0]) => {
    const data = clone();
    mutate(data);
    return data;
  };

  it('declares the four 2026 acquisition sources by stable key only', () => {
    expect([...registry.sources.keys()].sort()).toEqual([
      'afl_api', 'afltables', 'kali_afl_stats', 'squiggle_api',
    ]);
    // A database-local sources.id must never appear in a tracked contract as an
    // actual PROPERTY (`"source_id": ...`). This walks real JSON keys only, so it
    // never rejects a differently-named provenance concept whose key merely
    // CONTAINS the substring (e.g. `attendance_source_id`, a real matches column
    // named in explanatory prose) or a prose string that happens to mention it.
    const forbiddenKey = 'source_id';
    const findForbiddenKey = (value: unknown, path: string): string | null => {
      if (Array.isArray(value)) {
        for (const [index, item] of value.entries()) {
          const hit = findForbiddenKey(item, `${path}[${index}]`);
          if (hit) return hit;
        }
        return null;
      }
      if (value !== null && typeof value === 'object') {
        for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
          if (key === forbiddenKey) return `${path}.${key}`;
          const hit = findForbiddenKey(child, `${path}.${key}`);
          if (hit) return hit;
        }
      }
      return null;
    };
    expect(findForbiddenKey(sourceFamiliesRaw, 'registry')).toBeNull();

    // Each declared key must exist where the registration says it does.
    expect(sources.sources.map((s: any) => s.key)).toContain('afltables');
    const migration063 = readFileSync(
      join(root, 'src', 'db', 'migrations', '063_external_current_match_sources.sql'), 'utf8');
    for (const key of ['squiggle_api', 'kali_afl_stats']) {
      expect(registry.sources.get(key)!.registeredBy).toBe('migration');
      expect(migration063).toContain(`('${key}'`);
    }
    // AFLDB-ISSUE-228 S6-A: the AFL API's sources row is registered by
    // migration 077 (idempotently, fail-closed on a pre-existing row with
    // different provenance), not merely a declared reference dataset.
    expect(registry.sources.get('afl_api')!.registeredBy).toBe('migration');
    const migration077 = readFileSync(
      join(root, 'src', 'db', 'migrations', '077_afl_api_lineups.sql'), 'utf8');
    expect(registry.sources.get('afl_api')!.registeredIn).toBe('src/db/migrations/077_afl_api_lineups.sql');
    // Whitespace-insensitive: the INSERT sits inside a `DO $$ / IF NOT FOUND`
    // block, so exact indentation is an implementation detail, not the fact
    // under test (INSERT INTO sources with these columns, in this order,
    // VALUES 'afl_api' first).
    expect(migration077).toMatch(
      /INSERT\s+INTO\s+sources\s*\(\s*key\s*,\s*name\s*,\s*url\s*,\s*kind\s*,\s*description\s*\)\s*VALUES\s*\(\s*'afl_api'/m,
    );
    expect(registry.sources.get('afl_api')!.registrationOwner).toBe('AFLDB-ISSUE-100');
  });

  /*
   * AMENDED 2026-08-28 by probe P1, which ran once the Kali key became
   * available. The registry previously placed Kali /matches in the `squiggle`
   * group as the fail-closed default while P1 was blocked; P1 disproved
   * derivation, so the two are now two witnesses. The /fixture endpoint stays
   * a proven verbatim proxy, so the derived-group rule is pinned there.
   */
  it('counts Squiggle and Kali as TWO match witnesses now that P1 has run', () => {
    const both = ['squiggle_api', 'kali_afl_stats'];
    expect(independenceGroups(registry, 'match', both)).toEqual(['kali', 'squiggle']);
    expect(countIndependentWitnesses(registry, 'match', both)).toBe(2);
    expect(getSourceFamily(registry, 'kali_afl_stats', 'match').independence).toMatchObject({
      derivesFrom: null,
      group: 'kali',
      evidence: 'proven_independent',
    });
    // The proven /fixture proxy is still recorded explicitly rather than
    // omitted: a derived endpoint stays in its upstream's group.
    expect(getSourceFamily(registry, 'kali_afl_stats', 'fixture').independence).toMatchObject({
      derivesFrom: 'squiggle_api',
      group: 'squiggle',
      evidence: 'proven_derived',
    });
    expect(independenceGroups(registry, 'fixture', ['kali_afl_stats'])).toEqual(['squiggle']);
    // A derived source may not invent its own group and become a second witness.
    refuses((data) => { familyIn(data, 'kali_afl_stats', 'fixture').independence.group = 'kali'; });
    refuses((data) => {
      familyIn(data, 'kali_afl_stats', 'fixture').independence.derives_from = null;
    });
  });

  /*
   * P2 ran at the same time and found NO player id on the Kali stat grain,
   * so the player_stats family must stay unprojectable. This pins the gap: if
   * someone later declares a column contract for it, they must also declare an
   * identity, and this test is where that decision surfaces.
   */
  it('keeps the Kali player grain fail-closed after P2', () => {
    const stats = getSourceFamily(registry, 'kali_afl_stats', 'player_stats');
    expect(stats.status).toBe('identity_only');
    expect(stats.externalKey).toBeNull();
    expect(isPromotable(stats)).toBe(false);
    expect(() => assertProjectableColumns(stats, ['matchId', 'playerName', 'teamId']))
      .toThrow(/no column contract/);
    // Name + team is a heuristic, and the notes must keep saying so.
    expect(stats.notes.join(' ').toLowerCase()).toContain('heuristic');
  });

  /*
   * AMENDED 2026-08-28 by AFLDB-ISSUE-099 T4. The registry previously promoted
   * NOTHING, because no family had a proven shape and key. The two AFL Tables
   * families now do, so they carry `reviewed` — which means every proposal is a
   * promotion_candidate for a human, and never an automatic canonical write.
   * Everything the original assertion protected is still protected below.
   */
  it('promotes the AFL Tables and afl_api match-family families, and lineups never at all', () => {
    // AFLDB-ISSUE-228 S6: afl_api's match/match_roster/player_match_stats
    // joined the AFL Tables pair once the settle successor landed.
    // AFLDB-ISSUE-228 S7 (2026-09-20): afl_api/brownlow_match_votes flipped
    // from 'not_yet_declared' to 'reviewed' once the Brownlow settle engine
    // (afl-api-brownlow.ts) landed — brownlow_leaderboard stays
    // 'not_yet_declared' (an artefact-builder input only, isPromotable()
    // is 'reviewed'-only) and is deliberately NOT in this list.
    expect(registry.families.filter(isPromotable).map((f) => `${f.sourceKey}/${f.family}`).sort())
      .toEqual([
        'afl_api/brownlow_match_votes', 'afl_api/match', 'afl_api/match_roster', 'afl_api/player_match_stats',
        'afltables/match', 'afltables/player_match_stats',
      ]);
    // `reviewed` is the only promotable policy there is: nothing is automatic.
    for (const family of registry.families.filter(isPromotable)) {
      expect(family.promotionPolicy).toBe('reviewed');
      expect(family.promotionOwner).toBe(
        family.sourceKey === 'afl_api' ? 'AFLDB-ISSUE-228' : 'AFLDB-ISSUE-099',
      );
    }
    expect(getSourceFamily(registry, 'afl_api', 'lineup').promotionPolicy).toBe('never');
    expect(getSourceFamily(registry, 'squiggle_api', 'match').promotionPolicy).toBe('never');
    expect(getSourceFamily(registry, 'kali_afl_stats', 'match').promotionPolicy).toBe('never');
    // ...nor for a family whose column contract was never proven.
    refuses((data) => {
      familyIn(data, 'kali_afl_stats', 'player_stats').promotion_policy = 'reviewed';
    });
    // ...and a promotable family may not lose the shape that earned it.
    refuses((data) => { familyIn(data, 'afltables', 'match').status = 'identity_only'; });
  });

  /*
   * AFLDB-ISSUE-122 §10 (stage S4). Corroboration disagreement blocks by
   * DEFAULT and only the two AFL Tables families opt out. The declaration is
   * optional precisely so every undeclared family keeps the fail-closed
   * ISSUE-096 behaviour with no edit; an INVALID one must still fail, because
   * a typo'd policy silently reading as permissive is the failure mode this
   * whole file exists to prevent.
   */
  it('declares advisory corroboration for the two AFL Tables families only (§10)', () => {
    expect(DEFAULT_CORROBORATION_POLICY).toBe('blocking');
    const advisory = registry.families
      .filter((f) => f.corroborationPolicy === 'advisory')
      .map((f) => `${f.sourceKey}/${f.family}`).sort();
    expect(advisory).toEqual(['afltables/match', 'afltables/player_match_stats']);
    // Everything else — Squiggle and Kali included — still vetoes.
    for (const family of registry.families) {
      if (advisory.includes(`${family.sourceKey}/${family.family}`)) continue;
      expect(family.corroborationPolicy).toBe('blocking');
    }
    // Omitted reads as blocking, which is what makes the key safe to add.
    const omitted = parseSourceFamilyRegistry(mutated((data) => {
      delete familyIn(data, 'afltables', 'match').corroboration_policy;
    }));
    expect(getSourceFamily(omitted, 'afltables', 'match').corroborationPolicy).toBe('blocking');
    // null is NOT omitted, and neither is a typo or the wrong type.
    refuses((data) => { familyIn(data, 'afltables', 'match').corroboration_policy = null; });
    refuses((data) => { familyIn(data, 'afltables', 'match').corroboration_policy = 'advisary'; });
    refuses((data) => { familyIn(data, 'squiggle_api', 'match').corroboration_policy = true; });
    // The rest of the family contract stays fail-closed on a missing key.
    refuses((data) => { delete familyIn(data, 'afltables', 'match').promotion_policy; });
  });

  /*
   * AFLDB-ISSUE-099 T4 — the two AFL Tables families, declared against the exact
   * payload the T3 emitter produces. The registry and the emitter are ONE
   * contract with two halves, so the column sets are pinned against
   * import_fitzroy_core.py's own constants rather than retyped here: a change to
   * either side that is not made to the other fails this test.
   */
  describe('AFL Tables in-season families (AFLDB-ISSUE-099)', () => {
    const importer = readFileSync(
      join(root, 'tools', 'migration', 'import_fitzroy_core.py'), 'utf8');

    /** The quoted names of a Python tuple constant, in source order. */
    const pythonNames = (constant: string): string[] => {
      // Anchored: MATCH_PAYLOAD_COLUMNS is a substring of the player constant's
      // name, so an unanchored match could read the wrong block.
      const block = new RegExp(`^${constant} = \\(([\\s\\S]*?)\\n\\)`, 'm').exec(importer);
      expect(block, `${constant} not found in the importer`).not.toBeNull();
      return [...block![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    };
    // STAT_MAP is spread into the player payload, so its TARGET names are part of
    // that column set. Reading them here is what keeps the one mapping authority.
    const statTargets = [...new RegExp('STAT_MAP = \\[([\\s\\S]*?)\\n\\]')
      .exec(importer)![1].matchAll(/\("[^"]+",\s*"([^"]+)"\)/g)].map((m) => m[1]);

    const matchFamily = getSourceFamily(registry, 'afltables', 'match');
    const playerFamily = getSourceFamily(registry, 'afltables', 'player_match_stats');

    it('declares both families with a proven shape and key', () => {
      for (const family of [matchFamily, playerFamily]) {
        expect(family.status).toBe('declared');
        expect(family.knownColumnsStatus).toBe('complete');
        expect(family.independence).toMatchObject({
          derivesFrom: null, group: 'afltables', evidence: 'proven_independent',
        });
        expect(family.roundVocabulary).toBe('afltables_2026');
      }
      expect(independenceGroups(registry, 'match', ['afltables', 'squiggle_api', 'kali_afl_stats']))
        .toEqual(['afltables', 'kali', 'squiggle']);
    });

    it('declares exactly the columns the emitter produces', () => {
      expect(matchFamily.knownColumns).toEqual(pythonNames('MATCH_PAYLOAD_COLUMNS'));
      expect(matchFamily.knownColumns).toHaveLength(18);
      expect(playerFamily.knownColumns).toEqual([
        ...pythonNames('PLAYER_MATCH_PAYLOAD_COLUMNS'), ...statTargets,
      ]);
      expect(playerFamily.knownColumns).toHaveLength(34);
      expect(statTargets).toHaveLength(22);
      // Time.on.Ground has no target column, so it is never declared.
      expect(playerFamily.knownColumns).not.toContain('time_on_ground');
      // The emitted payload is therefore projectable, and drift in either
      // direction is a refusal rather than a silent NULL.
      expect(() => assertProjectableColumns(matchFamily, matchFamily.knownColumns!))
        .not.toThrow();
      expect(() => assertProjectableColumns(playerFamily, playerFamily.knownColumns!))
        .not.toThrow();
      expect(() => assertProjectableColumns(
        playerFamily, playerFamily.knownColumns!.filter((c) => c !== 'url')))
        .toThrow(/missing required column\(s\): url/);
      expect(() => assertProjectableColumns(
        matchFamily, [...matchFamily.knownColumns!, 'Substitute']))
        .toThrow(/undeclared column\(s\): Substitute/);
    });

    it('keys the player grain on the profile URL, with ID enrichment-only (P5)', () => {
      expect(playerFamily.externalKey).toEqual(['url', 'match_key']);
      expect(playerFamily.requiredColumns).toContain('url');
      // 82 in-season rows carry no ID, so requiring it would discard real
      // appearances. It rides the payload as a nullable enrichment column.
      expect(playerFamily.requiredColumns).not.toContain('afltables_id');
      expect(playerFamily.knownColumns).toContain('afltables_id');
      expect(playerFamily.notes.join(' ').toLowerCase()).toContain('never be required');
      // A name is never an identity key at any grain.
      for (const name of ['first_name', 'surname', 'player_name']) {
        expect(playerFamily.knownColumns).toContain(name);
        expect(playerFamily.externalKey).not.toContain(name);
        expect(playerFamily.requiredColumns).not.toContain(name);
      }
    });

    it('composes the match key from the columns the resolver reads', () => {
      expect(matchFamily.externalKey).toEqual([
        'season', 'round_code', 'match_date', 'home_team_raw', 'away_team_raw',
      ]);
      // round_number is NULL for a final, so it is known but never required.
      expect(matchFamily.knownColumns).toContain('round_number');
      expect(matchFamily.requiredColumns).not.toContain('round_number');
      for (const nullable of ['attendance', 'match_time', 'period_scores']) {
        expect(matchFamily.knownColumns).toContain(nullable);
        expect(matchFamily.requiredColumns).not.toContain(nullable);
      }
    });

    it('keeps NULL distinct from zero and the payload hash whole', () => {
      for (const family of [matchFamily, playerFamily]) {
        // A recorded 0 attendance, a 0 statistic and a 0 Brownlow vote are all
        // REAL values. Listing any column here would silently null them out.
        expect(family.zeroIsMissingColumns).toEqual([]);
        // Nothing in an AFL Tables payload is fetch noise, so the hash covers
        // the whole observation and stays the change oracle.
        expect(family.hashExclusions).toEqual([]);
        // AFL Tables publishes no upstream mutation timestamp, and fetch time is
        // never substituted for one.
        expect(family.sourceUpdatedAtField).toBeNull();
      }
      // The fail-closed column cross-check applies to these families too.
      refuses((data) => {
        familyIn(data, 'afltables', 'match').zero_is_missing_columns = ['not_a_column'];
      });
      refuses((data) => {
        familyIn(data, 'afltables', 'player_match_stats').external_key = ['not_a_column'];
      });
    });
  });

  it('keeps AFL API zero-as-missing and the fetch date out of the change oracle', () => {
    const roster = getSourceFamily(registry, 'afl_api', 'roster');
    expect(roster.zeroIsMissingColumns).toEqual(['weightInKg']);
    expect(roster.hashExclusions).toEqual(['data_accessed']);
    // data_accessed is AFLDB's own fetch date: excluded from the hash, and never
    // an upstream mutation timestamp.
    expect(roster.sourceUpdatedAtField).toBeNull();
    refuses((data) => {
      familyIn(data, 'afl_api', 'roster').source_updated_at_field = 'data_accessed';
    });
    // utcStartTime is a scheduled start time, so the lineup family declares none.
    const lineup = getSourceFamily(registry, 'afl_api', 'lineup');
    expect(lineup.sourceUpdatedAtField).toBeNull();
    expect(lineup.knownColumns).toContain('utcStartTime');
  });

  it('treats Squiggle `updated` as the one genuine upstream mutation timestamp', () => {
    const squiggle = getSourceFamily(registry, 'squiggle_api', 'match');
    expect(squiggle.sourceUpdatedAtField).toBe('updated');
    // It is content, not volatile response noise: it stays inside the hash.
    expect(squiggle.hashExclusions).toEqual([]);
    const withUpdatedAt = registry.families.filter((f) => f.sourceUpdatedAtField !== null);
    expect(withUpdatedAt.map((f) => `${f.sourceKey}/${f.family}`).sort()).toEqual([
      'kali_afl_stats/fixture', 'kali_afl_stats/match', 'squiggle_api/match',
    ]);
  });

  /*
   * AMENDED 2026-08-28 by AFLDB-ISSUE-099 T4: the AFL Tables player grain was the
   * example here while its shape was unproven. T3 proved it, so the Kali grain —
   * which still has no stable provider player id (P2) — is now the unprojectable
   * one, and the rule itself is unchanged.
   */
  it('refuses to project a family whose shape was never proven', () => {
    const stats = getSourceFamily(registry, 'kali_afl_stats', 'player_stats');
    expect(stats.status).toBe('identity_only');
    expect(stats.requiredColumns).toBeNull();
    expect(stats.externalKey).toBeNull();
    expect(() => assertProjectableColumns(stats, ['matchId', 'playerName']))
      .toThrow(/no column contract/);
    // Every family that is NOT declared must be equally unprojectable.
    for (const family of registry.families.filter((f) => f.status !== 'declared')) {
      expect(() => assertProjectableColumns(family, ['anything'])).toThrow(/no column contract/);
      expect(isPromotable(family)).toBe(false);
    }
  });

  it('accepts both proven lineup shapes and refuses drift in either direction', () => {
    const lineup = getSourceFamily(registry, 'afl_api', 'lineup');
    // P3b enumerated the column P3 could only count: `lateChanges`, present at
    // round 20 and absent from round 25 entirely. The set is now complete at 20.
    const r20 = [...lineup.knownColumns!];
    expect(r20).toHaveLength(20);
    expect(lineup.knownColumnsStatus).toBe('complete');
    expect(r20).toContain('lateChanges');
    expect(() => assertProjectableColumns(lineup, r20)).not.toThrow();

    // `lateChanges` is CONDITIONAL, so the round-25 shape - the same set minus
    // that one column - must project just as cleanly. This is the round-20
    // refusal P3 left behind, closed by measurement rather than by relaxing the
    // gate: both real shapes pass, and nothing else does.
    const r25 = r20.filter((c) => c !== 'lateChanges');
    expect(r25).toHaveLength(19);
    expect(() => assertProjectableColumns(lineup, r25)).not.toThrow();

    // A missing required column is a refusal, not a silent NULL.
    expect(() => assertProjectableColumns(lineup, r20.filter((c) => c !== 'teamStatus')))
      .toThrow(/missing required column\(s\): teamStatus/);

    // Completing the set did NOT weaken the gate: a genuinely undeclared 21st
    // column still fails closed, from either real shape.
    expect(() => assertProjectableColumns(lineup, [...r20, 'someUnenumeratedColumn']))
      .toThrow(/undeclared column\(s\): someUnenumeratedColumn/);
    expect(() => assertProjectableColumns(lineup, [...r25, 'someUnenumeratedColumn']))
      .toThrow(/undeclared column\(s\): someUnenumeratedColumn/);
  });

  it('fails closed on lineup identity and source state, not on optional fields', () => {
    const lineup = getSourceFamily(registry, 'afl_api', 'lineup');
    // Exactly the approved set: the three identity fields plus the two that
    // carry announcement state. P3b measured 0 NULLs across two rounds for
    // several other useful columns, which establishes them as typed and usable
    // but is NOT a provider guarantee that they can never be absent - so they
    // stay optional and a projection refuses only on identity and state.
    expect([...lineup.requiredColumns!].sort()).toEqual(
      ['player.playerId', 'providerId', 'status', 'teamId', 'teamStatus'],
    );
    expect(lineup.externalKey).toEqual(['providerId', 'teamId', 'player.playerId']);

    const r20 = [...lineup.knownColumns!];
    for (const optional of [
      'position', 'teamType', 'round.roundNumber', 'player.playerJumperNumber', 'lateChanges',
    ]) {
      expect(r20).toContain(optional);
      expect(() => assertProjectableColumns(lineup, r20.filter((c) => c !== optional)))
        .not.toThrow();
    }
    for (const required of lineup.requiredColumns!) {
      expect(() => assertProjectableColumns(lineup, r20.filter((c) => c !== required)))
        .toThrow(/missing required column/);
    }
  });

  it('treats the lineup family as staging-only with no captain signal', () => {
    const lineup = getSourceFamily(registry, 'afl_api', 'lineup');
    // Standing decision: lineups never become canonical participation.
    expect(lineup.promotionPolicy).toBe('never');

    // P3b measured player.captain FALSE for 572 of 572 rows across 11 matches
    // and 22 team instances, with 0 TRUE and 0 NA. It carries no captain signal
    // and is not projected in v1. It is deliberately NOT declared
    // zero-is-missing: that list means "this value means absent", and the right
    // treatment here is to project nothing rather than to null a real column.
    expect(lineup.zeroIsMissingColumns).toEqual([]);
    expect(lineup.knownColumns).toContain('player.captain');
    // It stays in known_columns precisely so its disappearance is drift.
    expect(() => assertProjectableColumns(
      lineup, [...lineup.knownColumns!].filter((c) => c !== 'player.captain'),
    )).not.toThrow();

    // No fetch-noise column exists in this payload, and utcStartTime is a
    // scheduled start time, never an upstream mutation timestamp.
    expect(lineup.hashExclusions).toEqual([]);
    expect(lineup.sourceUpdatedAtField).toBeNull();
  });

  it('keeps round integers inside their own vocabulary', () => {
    const afltables = getSourceFamily(registry, 'afltables', 'player_match_stats');
    const squiggle = getSourceFamily(registry, 'squiggle_api', 'match');
    // Opening Round 2026 is round 1 to AFL Tables and round 0 to Squiggle.
    const openingAfltables = roundKey(afltables, 1, null);
    const openingSquiggle = roundKey(squiggle, 0, null);
    expect(roundKeysEqual(openingAfltables, roundKey(afltables, 1, null))).toBe(true);
    expect(roundKeysEqual(openingAfltables, roundKey(afltables, 25, null))).toBe(false);
    expect(() => roundKeysEqual(openingAfltables, openingSquiggle))
      .toThrow(/different vocabularies/);

    // squiggle_2026/kali_2026/afltables_2026 are still anchors-only, so the
    // GENERIC cross-vocabulary translateRound() stays refused for them.
    for (const key of ['squiggle_2026', 'kali_2026', 'afltables_2026']) {
      const vocabulary = registry.roundVocabularies.get(key)!;
      expect(vocabulary.mappingStatus).toBe('anchors_only');
      if (vocabulary.shape !== 'anchors') throw new Error(`${key} should be the anchors shape`);
      expect(vocabulary.anchors.length).toBeGreaterThan(0);
    }
    expect(() => translateRound(registry, openingSquiggle, 'afltables_2026'))
      .toThrow(/anchors_only/);
    expect(translateRound(registry, openingSquiggle, 'squiggle_2026')).toBe(openingSquiggle);
    // A family with no proven round vocabulary cannot produce a round key at all.
    expect(() => roundKey(getSourceFamily(registry, 'afl_api', 'roster'), 1, null))
      .toThrow(/no round vocabulary/);
    // Kali agrees with Squiggle on every jointly observed round, but the
    // vocabularies stay separate declarations, so the integers stay uncomparable.
    expect(() => roundKeysEqual(
      roundKey(getSourceFamily(registry, 'kali_afl_stats', 'match'), 0, null),
      roundKey(squiggle, 0, null),
    )).toThrow(/different vocabularies/);
  });

  /*
   * AFLDB-ISSUE-228 §6.4 — the anchors_only `afl_api_2026` entry ISSUE-100
   * declared (P3/P3b: two proven points, never a mapping) is REPLACED here by
   * a fully explicit, per-season round table for every season with a captured
   * sample (2022-2026). translateAflRound() (afl-api-rounds.ts) is the only
   * consumer; the generic translateRound() above stays refused for these too,
   * since 'declared' is a distinct mappingStatus from 'complete'.
   */
  describe('AFL API explicit round tables (AFLDB-ISSUE-228 §6.4)', () => {
    const capturedYears = [2022, 2023, 2024, 2025, 2026];

    it('declares one table per captured season, each a contiguous 1..N home-and-away run', () => {
      for (const season of capturedYears) {
        const vocab = registry.roundVocabularies.get(`afl_api_${season}`)!;
        expect(vocab.mappingStatus).toBe('declared');
        if (vocab.shape !== 'declared') throw new Error(`afl_api_${season} should be the declared shape`);
        expect(vocab.season).toBe(season);
        const haNumbers = vocab.rounds
          .filter((r) => r.roundType === 'home_and_away')
          .map((r) => r.canonicalRoundNumber)
          .sort((a, b) => a! - b!);
        expect(haNumbers).toEqual(Array.from({ length: haNumbers.length }, (_, i) => i + 1));
        // Every non-home_and_away, non-mixed row carries no round number at all.
        for (const row of vocab.rounds) {
          if (row.roundType === 'home_and_away') continue;
          expect(row.canonicalRoundNumber).toBeNull();
        }
      }
    });

    it('gives 2024-2026 an Opening Round (offset +1) and 2022/2023 none (offset 0)', () => {
      for (const season of [2024, 2025, 2026]) {
        const vocab = registry.roundVocabularies.get(`afl_api_${season}`)!;
        if (vocab.shape !== 'declared') throw new Error('expected declared shape');
        const opening = vocab.rounds.find((r) => r.apiRoundNumber === 0)!;
        expect(opening.apiAbbreviation).toBe('OR');
        expect(opening.canonicalRoundNumber).toBe(1);
      }
      for (const season of [2022, 2023]) {
        const vocab = registry.roundVocabularies.get(`afl_api_${season}`)!;
        if (vocab.shape !== 'declared') throw new Error('expected declared shape');
        expect(vocab.rounds.some((r) => r.apiRoundNumber === 0)).toBe(false);
        const roundOne = vocab.rounds.find((r) => r.apiRoundNumber === 1)!;
        expect(roundOne.canonicalRoundNumber).toBe(1);
      }
    });

    it('gives 2026 alone a standalone Wildcard round and a labelled QE split', () => {
      const vocab2026 = registry.roundVocabularies.get('afl_api_2026')!;
      if (vocab2026.shape !== 'declared') throw new Error('expected declared shape');
      expect(vocab2026.rounds.find((r) => r.apiAbbreviation === 'WF')!.roundType).toBe('wildcard_final');
      const qe = vocab2026.rounds.find((r) => r.apiAbbreviation === 'QE')!;
      expect(qe.roundType).toBe('mixed_finals');
      expect(qe.finalsLabelRules).toEqual([
        { contains: 'Qualifying', roundType: 'qualifying_final' },
        { contains: 'Elimination', roundType: 'elimination_final' },
      ]);
      for (const season of [2022, 2023, 2024, 2025]) {
        const vocab = registry.roundVocabularies.get(`afl_api_${season}`)!;
        if (vocab.shape !== 'declared') throw new Error('expected declared shape');
        expect(vocab.rounds.some((r) => r.roundType === 'wildcard_final')).toBe(false);
        expect(vocab.rounds.find((r) => r.roundType === 'mixed_finals')!.apiAbbreviation).toBe('FW1');
      }
    });

    it('fails closed on a declared table with drift (§19.7g)', () => {
      const mutateRounds = (data: any, fn: (rounds: any[]) => void): void => {
        fn(data.round_vocabularies.afl_api_2026.rounds);
      };
      // Non-contiguous canonical home-and-away numbers.
      refuses((data) => mutateRounds(data, (rounds) => { rounds[1].canonical_round_number = 99; }));
      // Duplicate api_round_number.
      refuses((data) => mutateRounds(data, (rounds) => { rounds[1].api_round_number = rounds[0].api_round_number; }));
      // A mixed_finals row with no finals_label_rules.
      refuses((data) => mutateRounds(data, (rounds) => {
        const qe = rounds.find((r: any) => r.api_abbreviation === 'QE');
        delete qe.finals_label_rules;
      }));
      // A home_and_away row missing its canonical number.
      refuses((data) => mutateRounds(data, (rounds) => { delete rounds[0].canonical_round_number; }));
      // A finals row that smuggles in a canonical number.
      refuses((data) => mutateRounds(data, (rounds) => {
        const gf = rounds.find((r: any) => r.api_abbreviation === 'GF');
        gf.canonical_round_number = 30;
      }));
    });
  });

  describe('co-source groups (AFLDB-ISSUE-228 §7.5, Q1)', () => {
    it('declares afltables and afl_api as one co-source group', () => {
      expect(registry.coSourceGroups).toEqual([['afl_api', 'afltables']]);
      expect(areCoSources(registry, 'afltables', 'afl_api')).toBe(true);
      expect(areCoSources(registry, 'afl_api', 'afltables')).toBe(true);
      expect(areCoSources(registry, 'afltables', 'squiggle_api')).toBe(false);
      // A source is trivially its own co-source.
      expect(areCoSources(registry, 'afltables', 'afltables')).toBe(true);
    });

    it('is optional and empty when omitted, and fails closed on drift', () => {
      const data = clone();
      delete data.co_source_groups;
      const withoutGroups = parseSourceFamilyRegistry(data);
      expect(withoutGroups.coSourceGroups).toEqual([]);

      refuses((d) => { d.co_source_groups = [['afltables']]; }); // needs >= 2 keys
      refuses((d) => { d.co_source_groups = [['afltables', 'not_a_source']]; });
      refuses((d) => { d.co_source_groups = [['afltables', 'afl_api'], ['afl_api', 'kali_afl_stats']]; });
    });
  });

  it('fails closed on registry drift', () => {
    refuses((data) => { data.contract_version = 2; });
    refuses((data) => { data.families.push(familyIn(data, 'squiggle_api', 'match')); });
    refuses((data) => { familyIn(data, 'squiggle_api', 'match').source_key = 'not_a_source'; });
    refuses((data) => { familyIn(data, 'squiggle_api', 'match').round_vocabulary = 'not_declared'; });
    refuses((data) => { familyIn(data, 'squiggle_api', 'match').hash_exclusions = ['not_a_column']; });
    refuses((data) => { familyIn(data, 'squiggle_api', 'match').required_columns = ['not_a_column']; });
    refuses((data) => { familyIn(data, 'squiggle_api', 'match').surprise = true; });
    // An identity_only family may not smuggle in a column contract.
    refuses((data) => {
      familyIn(data, 'kali_afl_stats', 'player_stats').required_columns = ['matchId'];
    });
    // ...and a declared one may not drop it.
    refuses((data) => { familyIn(data, 'afl_api', 'roster').known_columns = null; });
  });
});

/*
 * AFLDB-ISSUE-363 TST-5 — the standalone `tests/python/*_contract.py` scripts that no other suite runs.
 *
 * Seven contracts existed with no caller, so nothing noticed when one went stale
 * (`fitzroy_profile_continuity_contract.py` expected 79 renumbered rows after the contract moved to
 * 150). This is their wrapper: one row per contract, run with the documented interpreter
 * (AFLDB_PYTHON, see tests/python-interpreter.ts), exit status 0 AND the script's own closing line.
 * No skip: a host that cannot run them is a failing host, not a passing one. A contract that is
 * already wired into a topical suite stays there; a NEW `*_contract.py` must be wired into some suite
 * or into this table, and the inventory test below fails until it is.
 */
describe('standalone Python contracts (ISSUE-363 TST-5)', () => {
  const contractRoot = join(__dirname, '..');
  const python = resolveTestPython(contractRoot);
  const CONTRACTS: ReadonlyArray<readonly [file: string, closing: RegExp]> = [
    ['aflw_staging_contract.py', /^All \d+ AFLW staging generation checks hold\.$/m],
    ['brownlow_afl_api_season_rehearsal_contract.py', /All Brownlow AFL API season rehearsal contract checks passed\./],
    ['draftguru_bridge_v2_contract.py', /All DraftGuru bridge-v2 generation checks hold\./],
    ['draftguru_child_validation_v3_contract.py', /All ISSUE-224 v3 child-validation contract checks hold\./],
    ['draftguru_population_scan_contract.py', /^All checks passed\.$/m],
    ['fitzroy_profile_continuity_contract.py', /^all checks passed$/m],
    ['issue333_o2_contract.py', /^(\d+) of \1 checks passed$/m],
    ['settle_emit_contract.py', /All in-season observation-bundle scenarios hold\./],
  ];

  it.each(CONTRACTS)('%s exits 0 and prints its closing line', (file, closing) => {
    const run = spawnSync(python, [join('tests', 'python', file)],
      { cwd: contractRoot, encoding: 'utf8', timeout: 110_000 });
    expect(run.error, `could not run ${python}`).toBeUndefined();
    expect(run.status, `${run.stdout}\n${run.stderr}`).toBe(0);
    expect(run.stdout).toMatch(closing);
  }, 120_000);

  it('every tests/python/*_contract.py is run by a suite (this table or another test file)', () => {
    const testsDir = join(contractRoot, 'tests');
    const sources: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (entry.name.endsWith('.test.ts')) sources.push(readFileSync(path, 'utf8'));
      }
    };
    walk(testsDir);
    const unwired = readdirSync(join(testsDir, 'python'))
      .filter((name) => name.endsWith('_contract.py'))
      .filter((name) => !sources.some((text) => text.includes(name)));
    expect(unwired, 'contracts no suite runs: add a row to the CONTRACTS table in tests/reference-data.test.ts').toEqual([]);
  });
});

describe('the Python-backed suites resolve the interpreter the documented way (ISSUE-363 TST-6)', () => {
  const none = () => false;
  it('AFLDB_PYTHON wins, PYTHON is the legacy fallback, then the in-tree venv, then the system interpreter', () => {
    expect(resolveTestPython('/r', { AFLDB_PYTHON: '/v/py', PYTHON: '/o/py' }, none, 'linux')).toBe('/v/py');
    expect(resolveTestPython('/r', { AFLDB_PYTHON: '  ', PYTHON: '/o/py' }, none, 'linux')).toBe('/o/py');
    expect(resolveTestPython('/r', {}, (p) => p === join('/r', '.venv', 'bin', 'python'), 'linux')).toBe(join('/r', '.venv', 'bin', 'python'));
    expect(resolveTestPython('/r', {}, none, 'linux')).toBe('python3');
    expect(resolveTestPython('/r', {}, none, 'win32')).toBe('python');
  });
});
