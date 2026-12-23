/**
 * Release gates.
 *
 * Each test here corresponds to a stated condition for considering the
 * Brownlow correction and the grain separation finished. They are
 * deliberately separate from database.test.ts: those tests describe how
 * the system behaves, these describe what must never regress.
 *
 * Two classes of assertion are kept apart on purpose:
 *
 *   IMMUTABLE   Historical figures that cannot change no matter how many
 *               times the source is reloaded. A failure is a real defect.
 *
 *   SNAPSHOT    Figures tied to the 2026 season, which is still being
 *               played. These are pinned to the loaded snapshot and are
 *               EXPECTED to change when newer data is imported. A failure
 *               means "re-pin", not "bug".
 *
 * AFLDB-ISSUE-363 (owner decisions 363-W, 363-G, 363-B, run 4) changed how the
 * calendar enters this file:
 *
 *   - A HISTORICAL figure is asserted over an explicit season bound (through
 *     2025, the last season the retired baselines measured) and over stable
 *     keys (AFL Tables profile path, club slug), never a surrogate id.
 *   - A figure about the data as it is NOW is asserted as an equality with an
 *     independent raw-SQL oracle written in the test, not as a literal that
 *     goes stale when a season completes.
 *   - No test assumes that the current calendar year has an open season. The
 *     provisional-season contracts run on a season this file establishes itself
 *     inside a transaction that is always rolled back (2065, 2066: the `gates`
 *     fixture range, synthetic prefix CD_I4020), so this file never commits.
 *   - The accepted-rebuild pins (the birth-date population counts) stay
 *     baseline-pinned: they hold on the accepted c2-2026-final-core-v1 rebuild
 *     and are EXPECTED to fail on the 4 Nov production snapshot, where the 92
 *     2026 debutants carry no birth date. They will go stale when the next
 *     baseline is accepted (a season added to the fitzRoy core, or a club-list
 *     snapshot newer than club-lists-20260905). Each says so where it is pinned.
 *
 * 22 Dec 2026 (successor of the seven AFLDB-ISSUE-108 skips): the draft-link and birth-date gates that were skipped on
 * legacy pins are restored as invariants with expectations derived from tracked inputs or the writers' own rules, each
 * with rolled-back corruptions proving it can fail. A requirement the canonical pipeline still does not meet stays a
 * title-tagged `[tracked gap: …]` skip that keeps the original assertion (docs/testing.md section 9), never a silent one.
 */
import './guard';

import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import {
  recomputeBrownlowCoverage,
  recomputeClubSeasons,
  recomputePlayerDerivedStats,
  recomputeSeasonBrownlowStatus,
  recomputeSeasonMetadata,
} from '@/db/queries/player-derived';

import {
  lockDraftTables, unlockDraftTables,
  lockHonoursTables, unlockHonoursTables,
  lockBirthDateEnrichment, unlockBirthDateEnrichment,
} from './draft-lock';
import { assertNoLeakedFixtureSeasons } from './leaked-fixtures';
import { requireSourceSnapshot } from '../source-snapshots';
import { replayDataIssueAdjudications } from '../../tools/migration/replay_data_issue_adjudications';
import { runAdvancedSearch } from '@/db/queries/advanced-search';
import {
  acceptBacklogDiscrepancyLocked,
  acceptBirthDateDiscrepancyLocked,
  readBirthDateEvidenceToken,
} from '@/db/queries/player-discrepancies';
import { runMatchSearch } from '@/db/queries/match-search';
import { parseAdvancedQuery } from '@/search/advanced-spec';
import { parseMatchSearchQuery } from '@/search/match-spec';

const integrationDsn = process.env.AFLDB_TEST_DATABASE_URL as string;

// AFLDB-ISSUE-090: `gate: birth dates` reads dob_conflict/dob_internal_conflict
// and players.dob_disputed, which tests/integration/dob-enrichment-issues.test.ts
// also writes. File-level, beside the honours lock, so the whole read/write
// window is covered rather than just one describe block. Acquisition order
// (documented in draft-lock.ts): honours -> birth dates -> draft.
// TST-9: the "only season in progress" gate reads the whole seasons table; a fixture season leaked by an
// interrupted committed-fixture suite would fail it with a bare year. Say what happened instead.
beforeAll(() => assertNoLeakedFixtureSeasons(sql));
beforeAll(() => lockHonoursTables(integrationDsn), 300_000);
beforeAll(() => lockBirthDateEnrichment(integrationDsn), 300_000);
afterAll(async () => {
  await unlockBirthDateEnrichment();
  await unlockHonoursTables();
  await sql.end();
});

// ---------------------------------------------------------------------
// Brownlow authority
// ---------------------------------------------------------------------
// AFLDB-ISSUE-108 retired the legacy SQLite source of the season- and career-grain
// Brownlow totals (79,113), and until AFLDB-ISSUE-113 the canonical rebuild had NO
// writer for brownlow_season_votes (AFLDB-ISSUE-090 §27.5), so the value assertions
// below were skipped rather than re-pinned to zero. AFLDB-ISSUE-113 §8.6 landed the
// legacy-free writer — tools/migration/import_brownlow_season.py, loading the tracked
// artefact data/brownlow/season-votes.csv, whose 79,113 total is measured from the
// preserved authoritative source and verified by the loader before it writes — so
// they are re-armed. The representative witnesses are resolved FROM THE DATA by AFL
// Tables profile path, never by a pinned players.id: the canonical rebuild re-seeds
// that surrogate (the retired pins 3702/3578 had come to denote David Stark and Des
// Field).
describe('gate: Brownlow authority', () => {
  const AUTHORITATIVE_TOTAL = 79_113;

  it('season votes total exactly 79,113', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT sum(votes)::int AS n FROM brownlow_season_votes
    `;
    expect(row.n).toBe(AUTHORITATIVE_TOTAL);
  });

  it('career totals sum to the authoritative total, not the per-game total', async () => {
    const [row] = await sql<{ career: number; perGame: number | null }[]>`
      SELECT (SELECT sum(brownlow_votes)::int FROM player_career_stats)  AS career,
             (SELECT sum(brownlow_votes)::int FROM player_match_stats)   AS "perGame"
    `;
    expect(row.career).toBe(AUTHORITATIVE_TOTAL);
    // The per-game table is incomplete by design (1935-1983 was never kept at match
    // grain); it must never be the source of a career figure. AFLDB-ISSUE-113: the
    // canonical per-game column is fitzRoy-sourced, so the retired legacy figure
    // (46,979) is not re-pinned here; the invariant is that it falls short. Measured
    // on the canonical rebuild (§8.17.3): 46,970 over 336,821 non-NULL rows.
    expect(row.perGame ?? 0).toBeLessThan(AUTHORITATIVE_TOTAL);
  });

  it('season-grain table cannot inflate the total', async () => {
    // The bug this gate exists for: when the season table was keyed by
    // club, 44 polling player-seasons split across two clubs contributed
    // their whole total twice, giving 79,280.
    const [row] = await sql<{ n: number }[]>`
      SELECT sum(brownlow_votes)::int AS n FROM player_season_stats
    `;
    expect(row.n).toBe(AUTHORITATIVE_TOTAL);
  });

  it('the club-grained table carries no award column at all', async () => {
    const rows = await sql<{ column_name: string }[]>`
      SELECT column_name FROM information_schema.columns
       WHERE table_name = 'player_club_season_stats'
         AND column_name LIKE '%brownlow%'
    `;
    // Structural, not numeric: if no such column exists, no future query
    // can reintroduce the double count.
    expect(rows).toEqual([]);
  });

  it('stores at most one season row per player', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM (
        SELECT player_id, season FROM player_season_stats
        GROUP BY 1, 2 HAVING count(*) > 1
      ) t
    `;
    expect(row.n).toBe(0);
  });

  it('never reads the broken legacy career_brownlow column', async () => {
    // players.career_brownlow belongs to the legacy SQLite database and
    // was 40.6% short. Nothing in AFLDB should reference it.
    const rows = await sql<{ column_name: string }[]>`
      SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND column_name = 'career_brownlow'
    `;
    expect(rows).toEqual([]);
  });

  it('reports representative career totals, resolved by profile identity', async () => {
    const rows = await sql<{ url: string; votes: number; medals: number }[]>`
      SELECT ei.external_id AS url, c.brownlow_votes AS votes, c.brownlow_medals AS medals
        FROM player_career_stats c
        JOIN external_identities ei ON ei.player_id = c.player_id
        JOIN sources s ON s.id = ei.source_id AND s.key = 'afltables'
       WHERE ei.match_method = 'afltables_profile_url'
         AND ei.status IN ('unique', 'resolved')
         AND ei.external_id IN ('players/D/Dick_Reynolds.html', 'players/B/Bob_Skilton.html',
                                'players/H/Harley_Reid.html', 'players/M/Matt_Rowell.html',
                                'players/T/Tom_Green1.html')
    `;
    const votes = (url: string) => rows.find((r) => r.url === url)?.votes;
    // Every witness carries a profile identity, so a silently dropped player cannot
    // hide behind an undefined lookup.
    expect(rows).toHaveLength(5);
    // Dick Reynolds: 154 authoritative against 31 per-game; three medals.
    expect(votes('players/D/Dick_Reynolds.html')).toBe(154);
    // Bob Skilton: 180 authoritative; the per-game table has nothing at all.
    expect(votes('players/B/Bob_Skilton.html')).toBe(180);
    expect(rows.find((r) => r.url === 'players/B/Bob_Skilton.html')?.medals).toBe(3);
    // AFLDB-ISSUE-113 §8.1: the 1984+ witnesses whose totals the production defect
    // rendered as 0. Their careers sit inside round-vote coverage, so these are exact.
    expect(votes('players/H/Harley_Reid.html')).toBe(10);
    expect(votes('players/M/Matt_Rowell.html')).toBe(89);
    expect(votes('players/T/Tom_Green1.html')).toBe(73);
  });

  it('agrees with the canonical round votes for every career inside their coverage', async () => {
    // AFLDB-ISSUE-113 §8.7 V5, in gate form: for a player whose whole career falls in
    // 1984+ (complete round-vote coverage), the season-grain total the artefact
    // supplies must equal the sum of the independently acquired round votes. A
    // mismatch is a mis-keyed row or a real source disagreement, never noise.
    const [row] = await sql<{ careers: number; mismatches: number }[]>`
      WITH span AS (
        SELECT player_id, min(season) AS first_season
          FROM player_season_stats GROUP BY player_id
      ), rounds AS (
        SELECT player_id, sum(votes)::int AS votes
          FROM brownlow_round_votes GROUP BY player_id
      )
      SELECT count(*)::int AS careers,
             count(*) FILTER (WHERE c.brownlow_votes <> COALESCE(r.votes, 0))::int AS mismatches
        FROM player_career_stats c
        JOIN span sp ON sp.player_id = c.player_id
        LEFT JOIN rounds r ON r.player_id = c.player_id
       WHERE sp.first_season >= 1984
    `;
    expect(row.careers).toBeGreaterThan(1_000);
    expect(row.mismatches).toBe(0);
  });
});

// ---------------------------------------------------------------------
// IMMUTABLE — coverage semantics
// ---------------------------------------------------------------------
describe('gate: Brownlow coverage semantics', () => {
  it('distinguishes "no medal" from "polled nothing"', async () => {
    const rows = await sql<{ season: number; status: string; votes: number | null }[]>`
      SELECT DISTINCT season, brownlow_status AS status, brownlow_votes AS votes
        FROM player_season_stats
       WHERE season IN (1943, 1920)
    `;
    // 1920 predates the medal; 1943 is a war year in which none was awarded.
    for (const row of rows) {
      expect(row.status).toBe('not_applicable');
      expect(row.votes).toBeNull();
    }
  });

  // rebuild_derived.py derives brownlow_status as 'complete' ONLY when
  // brownlow_season_votes holds a row for that season. Between AFLDB-ISSUE-108 and
  // AFLDB-ISSUE-113 the canonical rebuild wrote none, so this gate was skipped rather
  // than pinned to 0 (0 would assert the absence of the very semantics it protects).
  // Re-armed unchanged with the ISSUE-113 season-grain writer.
  it('records a genuine zero for a player who polled none in a decided season', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM player_season_stats
       WHERE season = 2025 AND brownlow_votes = 0 AND brownlow_status = 'complete'
    `;
    // A decided season must produce real zeroes, otherwise "zero votes"
    // searches would silently exclude everyone who did not poll.
    expect(row.n).toBeGreaterThan(0);
  });

  it('constrains votes and status so the two cannot disagree', async () => {
    await expect(sql`
      INSERT INTO player_season_stats
        (player_id, season, games, brownlow_votes, brownlow_status)
      VALUES (1, 1900, 1, 5, 'not_applicable')
    `).rejects.toThrow();
  });

  it('publishes the three Brownlow grains separately', async () => {
    const rows = await sql<{ key: string }[]>`
      SELECT key FROM stat_definitions WHERE key LIKE 'brownlow%' ORDER BY key
    `;
    expect(rows.map((r) => r.key)).toEqual([
      'brownlow_match_votes',
      'brownlow_round_votes',
      'brownlow_season_total',
    ]);
  });
});

// ---------------------------------------------------------------------
// IMMUTABLE — Advanced Search, through the real service
// ---------------------------------------------------------------------
describe('gate: Advanced Search regression cases', () => {
  /** Drive the service exactly as a URL would, and collect every ID. */
  async function idsFor(params: Record<string, string>): Promise<number[]> {
    const ids: number[] = [];
    for (let page = 1; page <= 20; page += 1) {
      const { query, errors } = parseAdvancedQuery({
        ...params,
        page_size: '100',
        page: String(page),
      });
      expect(errors).toEqual([]);
      const { rows, total } = await runAdvancedSearch(query);
      ids.push(...rows.map((r) => r.id));
      if (ids.length >= total || rows.length === 0) break;
    }
    return ids;
  }

  /**
   * Membership digests over the AFL Tables profile identity of a cohort (V2-GAP-029).
   *
   * The keys are read in C (byte) order and hashed twice:
   *  - `canonical`: sha256 of the C-ordered keys. Independent of the database collation, so it is the
   *    pin for the 2026-10 rebuild that holds 1897-2025.
   *  - `legacy`: the same keys ordered to reproduce the original pins
   *    (inferred to be a punctuation-ignoring Linux locale order: `_`, `/` and `.` carry no weight
   *    at first level, case is folded; the original host collation is not directly evidenced). The
   *    original pins were reproduced exactly from the locally rebuilt membership under this order, and
   *    under no other tried ordering; that equality is the proof the cohorts' membership is unchanged,
   *    and it holds on any database collation because the ordering is applied here, not in SQL.
   */
  async function profileKeysOf(ids: number[]): Promise<string[]> {
    return (await sql<{ externalId: string }[]>`
      SELECT ei.external_id AS "externalId"
        FROM external_identities ei
        JOIN sources s ON s.id = ei.source_id AND s.key = 'afltables'
       WHERE ei.match_method = 'afltables_profile_url'
         AND ei.status IN ('unique', 'resolved')
         AND ei.player_id = ANY(${ids})
       ORDER BY ei.external_id COLLATE "C"
    `).map((r) => r.externalId);
  }

  /** The two digests of a C-ordered list of profile keys (see the note above). */
  function digestKeys(keys: string[]) {
    const hash = (ordered: string[]) => createHash('sha256').update(ordered.join(',')).digest('hex').slice(0, 16);
    const weight = (k: string) => k.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
    const legacyOrder = [...keys].sort((a, b) => {
      const wa = weight(a);
      const wb = weight(b);
      if (wa !== wb) return wa < wb ? -1 : 1;
      return a < b ? -1 : a > b ? 1 : 0;
    });
    return { keys: keys.length, canonical: hash(keys), legacy: hash(legacyOrder) };
  }

  async function identityDigests(ids: number[]) {
    return digestKeys(await profileKeysOf(ids));
  }

  /**
   * INDEPENDENT ORACLE for the 50-199 goals / zero Brownlow votes cohort (AFLDB-ISSUE-363, 363-W).
   *
   * Written from the raw fact tables and shares nothing with the search service, the query builder
   * or the derived `player_career_stats` row the service filters on: career goals are summed from
   * `player_match_stats`, career Brownlow votes from `brownlow_season_votes` (the authoritative
   * season grain, summed per player; a player with no row has polled nothing, which the coverage
   * semantics make a decided zero only inside a season with a medal and is identical here because
   * no season outside the recorded ones has rows). Returns the cohort as AFL Tables profile keys,
   * C-ordered, so it is comparable across databases that number players differently.
   *
   * `through` bounds BOTH sums to that season (inclusive); null means every season.
   */
  async function oracleCohortKeys(through: number | null): Promise<string[]> {
    const bound = through ?? 32_767;
    return (await sql<{ externalId: string }[]>`
      WITH goals AS (
        SELECT s.player_id, sum(s.goals)::int AS goals
          FROM player_match_stats s JOIN matches m ON m.id = s.match_id
         WHERE m.season <= ${bound}::int
         GROUP BY s.player_id
      ), votes AS (
        SELECT player_id, sum(votes)::int AS votes
          FROM brownlow_season_votes
         WHERE season <= ${bound}::int
         GROUP BY player_id
      )
      SELECT ei.external_id AS "externalId"
        FROM goals g
        LEFT JOIN votes v ON v.player_id = g.player_id
        JOIN external_identities ei ON ei.player_id = g.player_id
        JOIN sources src ON src.id = ei.source_id AND src.key = 'afltables'
       WHERE ei.match_method = 'afltables_profile_url'
         AND ei.status IN ('unique', 'resolved')
         AND g.goals BETWEEN 50 AND 199
         AND COALESCE(v.votes, 0) = 0
       ORDER BY ei.external_id COLLATE "C"
    `).map((r) => r.externalId);
  }

  // AFLDB-ISSUE-108: this gate measured the legacy per-game Brownlow correction
  // (269, down from the legacy 750). AFLDB-ISSUE-113 restored the season-grain
  // acquisition and RE-MEASURED the cohort on the canonically rebuilt afltables
  // baseline (§8.17.3): 261 players (career goals are now fitzRoy-sourced; the
  // legacy 269 was 262 on the pre-ISSUE-136 baseline and 261 once the four
  // renumbered-profile careers were folded). The membership digest is taken over
  // the AFL Tables profile identity, as the 1960s-debut gate below does, so it
  // survives the surrogate players.id re-seed of every rebuild.
  //
  // AFLDB-ISSUE-363 (363-W): 261 is a statement about 1897-2025. Once 2026 completed
  // (c2-2026-final-core-v1 and the 4 Nov snapshot both hold it) the cohort over every loaded
  // season is 268, not 261, because the 2026 goals move players across the 50 and 199 bounds.
  // Two claims, kept apart: (1) the service returns exactly the cohort the independent oracle derives, over
  // whatever seasons are loaded, so it cannot go stale when another season completes; and
  // (2) the oracle bounded to seasons <= 2025 is the historical 261, with its ISSUE-113
  // membership digests, so the fixed past cannot drift. Provenance of (2): 261 measured on
  // the accepted rebuild AND the 4 Nov snapshot with the raw SQL above bounded to 2025
  // (run4/gates/README.md), equal to the ISSUE-113 pin and to run 3's independent
  // `player_match_stats` derivation (run3/integb/evidence/facts/facts3-*.txt: 261); the
  // digests are the original ISSUE-113 pins, reproduced here from the oracle, not read back
  // from the service. This gate and database.test.ts "50-199 goals and no Brownlow votes"
  // measure one fact (run 4 brief 3a), so both use the same oracle shape.
  it('50-199 goals and zero Brownlow votes returns the cohort an independent oracle derives (261 through 2025)', async () => {
    const ids = await idsFor({
      goals_min: '50',
      goals_max: '199',
      brownlow_votes_min: '0',
      brownlow_votes_max: '0',
    });

    // (1) The service result, as stable profile keys, equals the oracle over every loaded season.
    const served = await profileKeysOf(ids);
    // Every returned player carries exactly one key, so a silently dropped identity (or a
    // duplicated one) cannot hide behind a matching list.
    expect(served.length).toBe(ids.length);
    const everySeason = await oracleCohortKeys(null);
    expect(everySeason.length).toBeGreaterThan(0);
    // The headline correction: the legacy per-game derivation returned 750 here; the
    // difference was all polled votes between 1935 and 1983.
    expect(served).toEqual(everySeason);

    // (2) The historical cohort, through 2025.
    const historical = await oracleCohortKeys(2025);
    expect(historical.length).toBe(261);
    const digest = digestKeys(historical);
    // The original ISSUE-113 pin, reproduced exactly: membership unchanged.
    expect(digest.legacy).toBe('ca65f15239aaf0b5');
    expect(digest.canonical).toBe('79d3e6eea83a4620');
  });

  it('debuted in the 1960s with exactly two clubs returns the exact 110 players', async () => {
    // Field keys are 'debut' and 'clubs' — the spec ignores unknown
    // parameters rather than erroring, so a wrong name silently returns
    // everything. Using the real keys is part of what this gate proves.
    const ids = await idsFor({
      debut_min: '1960',
      debut_max: '1969',
      clubs_min: '2',
      clubs_max: '2',
    });
    expect(ids.length).toBe(110);

    // AFLDB-ISSUE-108: the membership digest is taken over the AFL Tables profile
    // identity, not over players.id. players.id is a surrogate the canonical rebuild
    // re-seeds — import_fitzroy_core.py inserts players with no legacy_player_id and
    // lets the identity sequence assign one — so an ID-set hash changes whenever the
    // database is rebuilt even though the same 110 people are returned, which is
    // exactly what happened to the retired '8cebc4aa37002766'. external_identities
    // (afltables / afltables_profile_url) is the durable identity the importer
    // resolves players by, so hashing it keeps this an EXACT-membership gate rather
    // than a count, and survives the next rebuild.
    const digest = await identityDigests(ids);
    // Every returned player carries one, so a silently dropped identity cannot
    // hide behind a matching digest.
    expect(digest.keys).toBe(110);
    // The original ISSUE-108 pin, reproduced exactly: membership unchanged.
    expect(digest.legacy).toBe('4b4c6a2aa975cc17');
    expect(digest.canonical).toBe('258396e0512a2212');
  });
});

// ---------------------------------------------------------------------
// IMMUTABLE — a shared name never collapses two people
// ---------------------------------------------------------------------
// The gates look their subjects up BY NAME on purpose: that is the collision the
// database must survive. What must never be shared is the identity behind it.
describe('gate: name collisions resolve by ID', () => {
  // AFLDB-ISSUE-108: looked up by name, not by pinned players.id. players.id is a
  // surrogate the canonical rebuild re-seeds (import_fitzroy_core.py inserts with no
  // legacy_player_id), so the retired 2520/2521 pins addressed two unrelated players
  // and this gate passed while proving nothing about the collision. Resolving the
  // shared surname and requiring two distinct rows is the guarantee itself.
  it('keeps the two Ron Barassis distinct', async () => {
    const rows = await sql<{
      id: number; games: number; debut: number; lastSeason: number;
    }[]>`
      SELECT p.id, c.games, c.debut_season AS debut,
             c.final_season AS "lastSeason"
        FROM players p JOIN player_career_stats c ON c.player_id = p.id
       WHERE p.search_name LIKE '%' || afldb_normalise_name('barassi') || '%'
       ORDER BY c.debut_season
    `;
    expect(rows).toHaveLength(2);
    expect(rows[0].id).not.toBe(rows[1].id);
    // Father and son, same name, different careers.
    expect(rows[0].games).not.toBe(rows[1].games);
    // The father's career ends thirteen years before the son's begins, so a
    // collapsed identity could not hide inside a single plausible career.
    expect([rows[0].debut, rows[0].lastSeason, rows[0].games]).toEqual([1936, 1940, 58]);
    expect([rows[1].debut, rows[1].lastSeason, rows[1].games]).toEqual([1953, 1969, 254]);
  });

  it('returns six distinct players named Peter Brown', async () => {
    const rows = await sql<{ id: number }[]>`
      SELECT id FROM players WHERE search_name = afldb_normalise_name('Peter Brown')
    `;
    expect(new Set(rows.map((r) => r.id)).size).toBe(6);
  });

  it('returns more than one Ted Whitten', async () => {
    const rows = await sql<{ id: number }[]>`
      SELECT id FROM players WHERE search_name = afldb_normalise_name('Ted Whitten')
    `;
    expect(rows.length).toBeGreaterThan(1);
  });
});

// ---------------------------------------------------------------------
// IMMUTABLE — organizations versus historical identities
// ---------------------------------------------------------------------
describe('gate: club organizations and identities', () => {
  it('has 24 identities across 21 organizations', async () => {
    const [row] = await sql<{ identities: number; orgs: number }[]>`
      SELECT (SELECT count(*)::int FROM clubs)              AS identities,
             (SELECT count(*)::int FROM club_organizations) AS orgs
    `;
    expect(row.identities).toBe(24);
    expect(row.orgs).toBe(21);
  });

  it('gives every club identity an organization', async () => {
    // Migration 021 relaxed this column to nullable so a reload could
    // start, and named this gate as the thing that keeps the guarantee.
    // It has to assert the guarantee directly to be that.
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM clubs WHERE organization_id IS NULL
    `;
    expect(row.n).toBe(0);
  });

  it('groups exactly the three renamed clubs into shared organizations', async () => {
    const rows = await sql<{ name: string; n: number }[]>`
      SELECT o.name, count(c.id)::int AS n
        FROM club_organizations o JOIN clubs c ON c.organization_id = o.id
       GROUP BY o.name HAVING count(c.id) > 1 ORDER BY o.name
    `;
    expect(rows.map((r) => r.name)).toEqual([
      'North Melbourne', 'Sydney', 'Western Bulldogs',
    ]);
    expect(rows.every((r) => r.n === 2)).toBe(true);
  });

  it('keeps Fitzroy, Brisbane Bears and University as separate organizations', async () => {
    const rows = await sql<{ slug: string; n: number }[]>`
      SELECT o.slug, count(c.id)::int AS n
        FROM club_organizations o JOIN clubs c ON c.organization_id = o.id
       WHERE o.slug IN ('fitzroy', 'brisbane-bears', 'brisbane-lions', 'university')
       GROUP BY o.slug ORDER BY o.slug
    `;
    // A merger is not a rename: four distinct organizations, one identity
    // each. Fitzroy's 100 seasons must never be counted as the Lions'.
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.n === 1)).toBe(true);
  });

  it('records the merger as a navigable link without combining records', async () => {
    const rows = await sql<{ from: string; to: string; season: number }[]>`
      SELECT f.slug AS "from", t.slug AS "to", r.effective_season AS season
        FROM club_organization_relations r
        JOIN club_organizations f ON f.id = r.from_organization_id
        JOIN club_organizations t ON t.id = r.to_organization_id
       WHERE r.relation = 'merged_into' ORDER BY f.slug
    `;
    expect(rows).toEqual([
      { from: 'brisbane-bears', to: 'brisbane-lions', season: 1997 },
      { from: 'fitzroy', to: 'brisbane-lions', season: 1997 },
    ]);

    // ... and the Lions' record still starts in 1997.
    const [lions] = await sql<{ first: number }[]>`
      SELECT min(season)::int AS first FROM club_seasons
       WHERE club_id = (SELECT id FROM clubs WHERE slug = 'brisbane-lions')
    `;
    expect(lions.first).toBe(1997);
  });

  it('attaches every ladder row to the identity trading that season', async () => {
    const SIX = ['footscray', 'western-bulldogs', 'south-melbourne', 'sydney', 'kangaroos', 'north-melbourne'];
    const ladder = (through: number) => sql<{
      slug: string; n: number; from: number; to: number;
    }[]>`
      SELECT c.slug, count(cs.season)::int AS n,
             min(cs.season)::int AS from, max(cs.season)::int AS to
        FROM clubs c JOIN club_seasons cs ON cs.club_id = c.id
       WHERE c.slug = ANY(${SIX}) AND cs.season <= ${through}
       GROUP BY c.slug ORDER BY c.slug
    `;
    // The bound is explicit (AFLDB-ISSUE-363, 363-W): the figures below are the ladder
    // through 2025, the last season the retired baselines measured. They are keyed by
    // club slug (stable identity), never by club id.
    const by = Object.fromEntries((await ladder(2025)).map((r) => [r.slug, r]));

    // Before this was fixed, the source ladder's modern-only club names
    // gave Sydney rows back to 1897 and Footscray none at all.
    // AFLDB-ISSUE-095 re-pinned the upper bound from 2026 to 2025. club_seasons is now
    // derived from the canonical match set; 2026 is a loaded, completed season on the
    // c2-2026-final-core-v1 rebuild and on the 4 Nov snapshot, so the unbounded ladder
    // now ends 2026 for the three open identities (western-bulldogs, sydney,
    // north-melbourne: measured 1997-2026 / 1982-2026 / 1925-2026 on both bases). The
    // bound therefore belongs in the query, where it is stated, not in the data.
    expect(by['footscray']).toMatchObject({ from: 1925, to: 1996 });
    expect(by['western-bulldogs']).toMatchObject({ from: 1997, to: 2025 });
    expect(by['south-melbourne']).toMatchObject({ from: 1897, to: 1981 });
    expect(by['sydney']).toMatchObject({ from: 1982, to: 2025 });
    expect(by['kangaroos']).toMatchObject({ from: 1999, to: 2007 });
    expect(by['north-melbourne']).toMatchObject({ from: 1925, to: 2025 });

    // The eras partition the lineage: no season is lost or duplicated.
    // 101/128/101 over 1897-2025, not the retired 102/129/102 which counted 2026.
    // South Melbourne is one short of its span because the 1916 competition ran with
    // four clubs and it was not one of them — a club that did not play has no ladder
    // row, which is absence, not a zero. Independently derived from the ladder source
    // by tests/python/ladder_identity_contract.py over all 1,622 label-season pairs.
    expect(by['footscray'].n + by['western-bulldogs'].n).toBe(101);
    expect(by['south-melbourne'].n + by['sydney'].n).toBe(128);
    expect(by['kangaroos'].n + by['north-melbourne'].n).toBe(101);

    // Every season, with no calendar assumption: no ladder row of these six identities sits
    // outside the years that identity traded. The windows are the club history itself
    // (Footscray 1925-1996, renamed Western Bulldogs from 1997; South Melbourne 1897-1981,
    // relocated as Sydney from 1982; the Kangaroos name 1999-2007, inside North Melbourne,
    // whose own rows therefore skip those nine years). The open-ended identities have no
    // upper bound, so a season added later cannot fail this and a row filed under the
    // wrong identity in any season does.
    const [stray] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n
        FROM club_seasons cs JOIN clubs c ON c.id = cs.club_id
       WHERE (c.slug = 'footscray'        AND cs.season NOT BETWEEN 1925 AND 1996)
          OR (c.slug = 'western-bulldogs' AND cs.season < 1997)
          OR (c.slug = 'south-melbourne'  AND cs.season NOT BETWEEN 1897 AND 1981)
          OR (c.slug = 'sydney'           AND cs.season < 1982)
          OR (c.slug = 'kangaroos'        AND cs.season NOT BETWEEN 1999 AND 2007)
          OR (c.slug = 'north-melbourne'  AND (cs.season < 1925 OR cs.season BETWEEN 1999 AND 2007))
    `;
    expect(stray.n).toBe(0);
  });

  it('resolves a season to exactly one identity per organization', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM (
        SELECT club_id, season FROM club_seasons GROUP BY 1, 2 HAVING count(*) > 1
      ) t
    `;
    expect(row.n).toBe(0);
  });

  it('prefers the narrower identity where spans nest', async () => {
    // Kangaroos (1999-2007) sits inside North Melbourne (1925-).
    const [row] = await sql<{ slug: string }[]>`
      SELECT c.slug FROM clubs c
       WHERE c.id = afldb_identity_for_season(
         (SELECT id FROM club_organizations WHERE slug = 'north-melbourne'),
         2003::smallint)
    `;
    expect(row.slug).toBe('kangaroos');
  });

  it('counts a rename once but a merger twice in clubs played', async () => {
    // Brent Harvey played as Kangaroos and North Melbourne: one club.
    const [harvey] = await sql<{ n: number }[]>`
      SELECT clubs_played::int AS n FROM player_career_stats
       WHERE player_id = (
         SELECT p.id FROM players p JOIN player_career_stats c ON c.player_id = p.id
          WHERE p.search_name = afldb_normalise_name('Brent Harvey')
          ORDER BY c.games DESC LIMIT 1)
    `;
    expect(harvey.n).toBe(1);
  });
});

// ---------------------------------------------------------------------
// IMMUTABLE — draft links
// ---------------------------------------------------------------------
// Restored 22 Dec 2026 (successor of the AFLDB-ISSUE-108 skips). Three gates here were unconditional skips pinned to a
// legacy matcher's figures (3,459 linked, 1,498 never played, 100 backlog, 100 open issues) that canonical data cannot
// reach. Their protections are restored with expectations DERIVED FROM THE TRACKED, REVIEWED IMPORT INPUTS, never from
// the observed output:
//   people   = the Stage A manifest's distinct_player_url_count (5,057);
//   linked   = (bridge v3 parent bridges[] ∪ ledger `linked`) \ ledger `confirmed_unlinked`
//              (3,562 bridged + the 2 ledger links outside the bridge = 3,564; the other 3 are inside it);
//   unlinked = people − linked, split by the importer's own rule: backlog ⇔ unlinked and the source reports senior
//              games (import_draftguru.py; migration 019 draft_persons_backlog_ck).
// BASELINE-PINNED: they hold on the seeded base, which imports the Stage B3 bridge (docs/testing.md section 4). An
// unbridged base, or one bridged with a child that withholds parent mappings, fails them by design, and the message
// says which. The parent, not AFLDB_DRAFTGURU_BRIDGE, is the oracle: that child is exported from the database under
// test, so it would be circular. Each is shown able to fail by a rolled-back corruption below.
type DraftExpectation = { people: number; linked: ReadonlySet<string> };

function expectedDraftLinks(): DraftExpectation {
  const manifest = readTrackedJson('docs/rebuild-manifests/draftguru/annual-html-20260826.json') as { distinct_player_url_count: number };
  const bridge = readTrackedJson('data/reference/draftguru-person-bridge-20260918-v3.json') as { bridges: { player_url: string }[] };
  const ledger = readTrackedJson('data/reference/draftguru-link-decisions.json') as {
    decisions: { player_url: string; decision: string }[];
  };
  const linked = new Set(bridge.bridges.map((b) => b.player_url));
  for (const d of ledger.decisions) {
    if (d.decision === 'linked') linked.add(d.player_url);
    else if (d.decision === 'confirmed_unlinked') linked.delete(d.player_url);
    else throw new Error(`unknown DraftGuru ledger decision '${d.decision}' for ${d.player_url}`);
  }
  return { people: manifest.distinct_player_url_count, linked };
}

const sample = (values: readonly (string | number)[]) => values.slice(0, 3).join(', ') + (values.length > 3 ? ', …' : '');

/** Identity resolved once per person, and exactly the reviewed links. Empty means it holds. */
async function draftIdentityViolations(q: Q, expected: DraftExpectation): Promise<string[]> {
  const rows = await q<{ url: string; linked: boolean; draftguru: boolean }[]>`
    SELECT dp.player_url AS url, dp.player_id IS NOT NULL AS linked, s.key = 'draftguru' AS draftguru
      FROM draft_persons dp JOIN sources s ON s.id = dp.source_id
  `;
  const out: string[] = [];
  if (rows.length !== expected.people) {
    out.push(`${rows.length} draft persons, not the ${expected.people} the Stage A manifest records`);
  }
  const linked = new Set(rows.filter((r) => r.draftguru && r.linked).map((r) => r.url));
  const missing = [...expected.linked].filter((u) => !linked.has(u)).sort();
  const extra = [...linked].filter((u) => !expected.linked.has(u)).sort();
  if (missing.length) {
    out.push(`${missing.length} person(s) the reviewed bridge or ledger links are unlinked (an unbridged base, or a bridge `
      + `child withholding parent mappings): ${sample(missing)}`);
  }
  if (extra.length) out.push(`${extra.length} person(s) linked outside the reviewed bridge and ledger: ${sample(extra)}`);
  return out;
}

/** Genuine non-players kept apart from a real matching backlog. Empty means it holds. */
async function backlogPartitionViolations(q: Q, expected: DraftExpectation): Promise<string[]> {
  const [r] = await q<{ people: number; linked: number; backlog: number; neverPlayed: number; unflagged: number }[]>`
    SELECT count(*)::int AS people, count(player_id)::int AS linked,
           count(*) FILTER (WHERE is_matching_backlog)::int AS backlog,
           count(*) FILTER (WHERE player_id IS NULL AND NOT is_matching_backlog)::int AS "neverPlayed",
           count(*) FILTER (WHERE player_id IS NULL AND coalesce(reported_games, 0) > 0
                              AND NOT is_matching_backlog)::int AS unflagged
      FROM draft_persons
  `;
  const out: string[] = [];
  // The completeness half of the backlog rule; the soundness half is `never flags a linked or non-playing person`.
  if (r.unflagged > 0) out.push(`${r.unflagged} unlinked person(s) whose source reports senior games are not in the matching backlog`);
  if (r.linked + r.neverPlayed + r.backlog !== r.people) {
    out.push(`linked ${r.linked} + never played ${r.neverPlayed} + backlog ${r.backlog} is not the ${r.people} people`);
  }
  const unlinked = expected.people - expected.linked.size;
  if (r.neverPlayed + r.backlog !== unlinked) {
    out.push(`never played ${r.neverPlayed} + backlog ${r.backlog} is not the ${unlinked} people the reviewed bridge and ledger leave unlinked`);
  }
  return out;
}

/**
 * The matching backlog recorded as open data issues, as a SET on the writer's identity (AFLDB-ISSUE-416, OD-G1; the
 * writer is tools/rebuild/draftguru/backlog_issues.sql, run by both import_draftguru.py write paths). Every backlog
 * person has exactly one open `unlinked_player_with_games` issue keyed `draftguru-person:<player_url>` on its own
 * draft_persons row (or, owner decision OD-G6, a standing documented acceptance recorded against the games still
 * reported), and every open issue of that type names a current backlog person. Empty means it holds.
 */
async function backlogIssueViolations(q: Q): Promise<string[]> {
  const rows = await q<{ kind: string; key: string | null; n: number }[]>`
    WITH backlog AS (
      SELECT dp.id, 'draftguru-person:' || dp.player_url AS key FROM draft_persons dp
       WHERE dp.is_matching_backlog AND dp.source_id = (SELECT id FROM sources WHERE key = 'draftguru')
    ), open_issue AS (
      SELECT d.issue_key AS key, d.entity_type, d.entity_id FROM data_issues d
       WHERE d.issue_type = 'unlinked_player_with_games' AND d.resolved_at IS NULL
    ), accepted AS (
      -- Owner decision OD-G6: the person's latest resolved issue is a documented acceptance (not one of the writer's
      -- own resolutions, none of which is an acceptance) recorded against the games the source still reports.
      SELECT b.key FROM backlog b
        JOIN draft_persons dp ON dp.id = b.id
       WHERE (SELECT r.resolution IS NOT NULL AND btrim(r.resolution) <> ''
                     AND NOT starts_with(r.resolution, 'linked to player ')
                     AND r.resolution NOT IN ('no longer reported as having played a senior game',
                                              'no longer carried by the DraftGuru source',
                                              'superseded by keyed tracking (AFLDB-ISSUE-416)')
                     AND r.details -> 'reported_games' = to_jsonb(dp.reported_games)
                FROM data_issues r
               WHERE r.issue_type = 'unlinked_player_with_games' AND r.issue_key = b.key AND r.resolved_at IS NOT NULL
               ORDER BY r.resolved_at DESC, r.id DESC LIMIT 1)
    )
    SELECT 'unrecorded' AS kind, b.key, 0 AS n FROM backlog b
     WHERE NOT EXISTS (SELECT 1 FROM open_issue o WHERE o.key = b.key AND o.entity_type = 'draft_person' AND o.entity_id = b.id)
       AND NOT EXISTS (SELECT 1 FROM accepted a WHERE a.key = b.key)
    UNION ALL
    SELECT 'stray', o.key, 0 FROM open_issue o
     WHERE NOT EXISTS (SELECT 1 FROM backlog b WHERE b.key = o.key AND o.entity_type = 'draft_person' AND o.entity_id = b.id)
    UNION ALL
    SELECT 'duplicate', o.key, count(*)::int FROM open_issue o GROUP BY o.key HAVING count(*) > 1
     ORDER BY 1, 2
  `;
  const by = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.key ?? '(no issue_key)');
  const out: string[] = [];
  const unrecorded = by('unrecorded');
  const stray = by('stray');
  const duplicate = by('duplicate');
  if (unrecorded.length) out.push(`${unrecorded.length} matching-backlog person(s) with no open unlinked_player_with_games issue: ${sample(unrecorded)}`);
  if (stray.length) out.push(`${stray.length} open unlinked_player_with_games issue(s) naming no current backlog person: ${sample(stray)}`);
  if (duplicate.length) out.push(`${duplicate.length} backlog person(s) with more than one open issue: ${sample(duplicate)}`);
  return out;
}

/** The writer itself: the one tracked statement both importer write paths execute (no parameters). */
const BACKLOG_ISSUES_SQL = readFileSync(join(__dirname, '..', '..', 'tools', 'rebuild', 'draftguru', 'backlog_issues.sql'), 'utf8');
const runBacklogWriter = async (q: Q) => {
  const [r] = await (q as unknown as postgres.Sql).unsafe<{ opened: number; refreshed: number; resolved: number; superseded: number }[]>(BACKLOG_ISSUES_SQL);
  return r;
};

describe('gate: draft links', () => {
  // These counts are only meaningful over a quiescent draft dataset, and
  // draftguru-import.test.ts deliberately links real draft people to
  // fixture players while it runs. Wait it out rather than read a moving
  // target; the assertions below are unchanged.
  beforeAll(() => lockDraftTables(integrationDsn), 300_000);
  afterAll(unlockDraftTables);

  it('retains all 6,810 DraftGuru rows, including unresolved ones, plus durable manual selections', async () => {
    const [row] = await sql<{ sourceRows: number; manualRows: number; unexpectedRows: number }[]>`
      SELECT count(*) FILTER (WHERE s.key = 'draftguru')::int AS "sourceRows",
             count(*) FILTER (WHERE s.key = 'manual_admin_edit')::int AS "manualRows",
             count(*) FILTER (WHERE s.key IS NULL OR s.key NOT IN ('draftguru', 'manual_admin_edit'))::int AS "unexpectedRows"
        FROM draft_picks dp LEFT JOIN sources s ON s.id = dp.source_id
    `;
    const [durable] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM data_overrides
       WHERE entity_type = 'draft_picks' AND field_group = 'selection' AND is_active
    `;
    // An unmatched row is still a fact about the draft. Dropping it
    // would silently shrink the historical record. GAP-029's eight independently
    // reviewed additions are manual facts; they cannot change the source denominator.
    expect(row.sourceRows).toBe(6_810);
    expect(row.manualRows).toBe(durable.n);
    expect(row.unexpectedRows).toBe(0);
  });

  it('keeps the raw name on every row whether linked or not', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM draft_picks
       WHERE player_name_raw IS NULL OR player_name_raw = ''
    `;
    expect(row.n).toBe(0);
  });

  it('retains exactly 5,057 draft persons', async () => {
    const [row] = await sql<{ people: number }[]>`
      SELECT count(*)::int AS people FROM draft_persons
    `;
    expect(row.people).toBe(5_057);
  });

  // History: pinned 3,459 linked (a legacy matcher's count) and skipped by AFLDB-ISSUE-108 while Stage B3 was absent
  // from the rebuild. Stage B3 is now in the seeded base; the expectation is the reviewed link SET (see above).
  it('resolves identity once per person across 5,057 people: exactly the reviewed bridge and ledger links', async () => {
    const expected = expectedDraftLinks();
    // Both from tracked inputs alone (no database read), so a changed input is caught here, not absorbed.
    expect(expected.people).toBe(5_057);
    expect(expected.linked.size).toBe(3_564);
    expect((await draftIdentityViolations(sql, expected)).join(' | ')).toBe('');
  });

  it('propagates a person link to every row of that person', async () => {
    // The defect this prevents: the same human linked on one row and
    // unlinked on the next, because each row was matched separately.
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM (
        SELECT draft_person_id FROM draft_picks
         WHERE draft_person_id IS NOT NULL
         GROUP BY draft_person_id
        HAVING count(DISTINCT coalesce(player_id, -1)) > 1
      ) t
    `;
    expect(row.n).toBe(0);
  });

  it('refuses a trusted link that points at no player', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM draft_picks
       WHERE (link_status_value IN ('unique', 'resolved')) <> (player_id IS NOT NULL)
    `;
    expect(row.n).toBe(0);

    await expect(sql`
      INSERT INTO draft_persons
        (source_id, dg_person_id, player_url, display_name_raw, name_key,
         player_id, link_status)
      VALUES ((SELECT id FROM sources WHERE key = 'draftguru'),
              -1, '/x', 'Nobody', 'nobody', NULL, 'unique')
    `).rejects.toThrow();
  });

  // History: pinned 1,498 never played / 100 backlog (the legacy matcher's split) and skipped by AFLDB-ISSUE-108. A
  // drafted person who never played a senior game correctly has no AFLDB player; one who played and is unlinked is
  // the backlog worth working. The requirement is the separation, so it is asserted as the importer's rule in both
  // directions plus the partition of the reviewed unlinked population; the backlog SIZE is not a requirement.
  it('separates genuine non-players from a real matching backlog', async () => {
    expect((await backlogPartitionViolations(sql, expectedDraftLinks())).join(' | ')).toBe('');
  });

  it('never flags a linked or non-playing person as backlog', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM draft_persons
       WHERE is_matching_backlog
         AND (player_id IS NOT NULL OR coalesce(reported_games, 0) = 0)
    `;
    expect(row.n).toBe(0);
  });

  // History: pinned 100 open issues (= the legacy backlog) and skipped by AFLDB-ISSUE-108; restored 22 Dec 2026 as a count
  // equality plus a `[tracked gap]` skip because no canonical stage wrote the issue (AFLDB-ISSUE-090 §27.5). The owner
  // approved the writer (AFLDB-ISSUE-416 OD-G1): tools/rebuild/draftguru/backlog_issues.sql, executed by both
  // import_draftguru.py write paths, and the administrator link path resolves the issue in its own transaction. The
  // original requirement is now asserted whole, as a SET on the writer's identity rather than a count. On the reviewed,
  // bridged base the backlog is correctly empty (every played person is linked), so the population there is empty BY
  // DESIGN; the writer is exercised on a real backlog person in the next test, and on the unbridged rebuild template
  // (thousands of backlog people) in the ISSUE-416 evidence.
  it('records the matching backlog as open data issues', async () => {
    expect((await backlogIssueViolations(sql)).join(' | ')).toBe('');
  });

  // AFLDB-ISSUE-427 (cycle 24 Dec 2026). The importer runs the writer inside its batch transaction, before it ANALYZEs
  // draft_persons, so on a base whose committed statistics show no backlog (this bridged base) an unbridged import is
  // planned for 1 backlog row while thousands exist. The single-reference `accepted` CTE was inlined, and one such plan
  // (a nested-loop anti join) re-ran it, with its per-person data_issues scan, for every outer backlog row: 74 min.
  // `accepted AS MATERIALIZED` computes it once whatever the estimate. Load-independent: plan shape and loop counts,
  // never the clock. The planner is pushed to its worst case (nested loops only, SET LOCAL in this rolled-back
  // transaction), and the inlined form of the same text is the in-test control that proves the check can fail.
  it('computes the accepted set once, even on pre-import statistics and a nested-loop plan (AFLDB-ISSUE-427)', async () => {
    type PlanNode = {
      'Node Type': string; 'Subplan Name'?: string; 'CTE Name'?: string; 'Relation Name'?: string; Alias?: string;
      'Actual Loops'?: number; 'Actual Rows'?: number; Plans?: PlanNode[];
    };
    type Located = { node: PlanNode; cte: string | null };
    // Every node, with the CTE whose plan contains it (null: the main query).
    const walk = (node: PlanNode, cte: string | null, out: Located[]): Located[] => {
      const name = node['Subplan Name'];
      const here = name?.startsWith('CTE ') ? name.slice(4) : cte;
      out.push({ node, cte: here });
      for (const child of node.Plans ?? []) walk(child, here, out);
      return out;
    };
    const plan = async (q: Q, options: string, text: string): Promise<Located[]> => {
      const [row] = await (q as unknown as postgres.Sql).unsafe<{ 'QUERY PLAN': unknown }[]>(`EXPLAIN (${options}) ${text}`);
      const doc = (typeof row['QUERY PLAN'] === 'string' ? JSON.parse(row['QUERY PLAN']) : row['QUERY PLAN']) as { Plan: PlanNode }[];
      return walk(doc[0].Plan, null, []);
    };
    // The per-person "latest resolved row" lookup inside `accepted` (alias r) is the expensive inner work.
    const latestLookups = (nodes: Located[]) =>
      nodes.filter((n) => n.node['Relation Name'] === 'data_issues' && n.node.Alias === 'r');
    // The control is the same text with the fence removed (identical to the writer if the writer has none).
    const inlined = BACKLOG_ISSUES_SQL.replace('accepted AS MATERIALIZED (', 'accepted AS (');

    const result = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      // The unbridged import's in-transaction state: every reviewed, played, linked person is unlinked and in the
      // backlog, with no ANALYZE, so the planner still sees the committed "no backlog" statistics.
      const unlinked = await q`
        UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true
         WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru')
           AND player_id IS NOT NULL AND coalesce(reported_games, 0) > 0`;
      // Production runs the writer with no statement timeout (the importer); this pool has one. Planner settings are
      // transaction-local: they force the nested-loop shape that hung, they change no configuration.
      await q`SET LOCAL statement_timeout = 0`;
      await q`SET LOCAL enable_hashjoin = off`;
      await q`SET LOCAL enable_mergejoin = off`;
      const control = await plan(q, 'FORMAT JSON', inlined);
      const shape = await plan(q, 'FORMAT JSON', BACKLOG_ISSUES_SQL);
      return { backlog: unlinked.count, control, shape };
    });
    expect(result.backlog, 'the bridged base has reviewed, played, linked people to unlink').toBeGreaterThan(1_000);
    // Control: the inlined text has no accepted CTE, and its lookup runs inside `desired`, under the anti join.
    expect(result.control.filter((n) => n.node['Subplan Name'] === 'CTE accepted')).toHaveLength(0);
    expect(latestLookups(result.control).map((n) => n.cte)).toEqual(['desired']);
    // The writer: one materialized accepted CTE that owns the lookup, read by `desired` through CTE Scans only.
    expect(result.shape.filter((n) => n.node['Subplan Name'] === 'CTE accepted')).toHaveLength(1);
    expect(latestLookups(result.shape).map((n) => n.cte)).toEqual(['accepted']);
    const reads = result.shape.filter((n) => n.node['CTE Name'] === 'accepted');
    expect(reads.length).toBeGreaterThan(0);
    expect(reads.every((n) => n.node['Node Type'] === 'CTE Scan' && n.cte === 'desired')).toBe(true);
    expect(inlined, 'the control differs from the writer only by the fence').not.toBe(BACKLOG_ISSUES_SQL);

    // Executed (rolled back) in that worst-case shape: the accepted CTE runs once and its lookup once per backlog
    // person (linear), never once per pair; and the writer files one issue per backlog person.
    const executed = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      const unlinked = await q`
        UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true
         WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru')
           AND player_id IS NOT NULL AND coalesce(reported_games, 0) > 0`;
      await q`SET LOCAL statement_timeout = 0`;
      await q`SET LOCAL enable_hashjoin = off`;
      await q`SET LOCAL enable_mergejoin = off`;
      const nodes = await plan(q, 'ANALYZE, FORMAT JSON', BACKLOG_ISSUES_SQL);
      const [opened] = await q<{ n: number }[]>`
        SELECT count(*)::int AS n FROM data_issues
         WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL AND starts_with(issue_key, 'draftguru-person:')`;
      const [backlog] = await q<{ n: number }[]>`
        SELECT count(*)::int AS n FROM draft_persons
         WHERE source_id = (SELECT id FROM sources WHERE key = 'draftguru') AND is_matching_backlog`;
      return { unlinked: unlinked.count, nodes, open: opened.n, backlog: backlog.n };
    });
    const [acceptedRoot] = executed.nodes.filter((n) => n.node['Subplan Name'] === 'CTE accepted');
    expect(acceptedRoot.node['Actual Loops']).toBe(1);
    const lookups = latestLookups(executed.nodes);
    expect(lookups).toHaveLength(1);
    expect(lookups[0].node['Actual Loops']).toBeLessThanOrEqual(executed.backlog);
    expect(executed.backlog).toBeGreaterThanOrEqual(executed.unlinked);
    // One open issue per backlog person, except a person with a standing documented acceptance (OD-G6).
    expect(executed.open + (acceptedRoot.node['Actual Rows'] ?? Number.NaN)).toBe(executed.backlog);
  }, 300_000);

  it('opens one issue per backlog person, refreshes nothing on a re-run, and resolves it when the person is linked (the real writer)', async () => {
    const expected = expectedDraftLinks();
    const [played] = await sql<{ id: number; url: string; playerId: number; method: string }[]>`
      SELECT id, player_url AS url, player_id AS "playerId", match_method AS method FROM draft_persons
       WHERE player_id IS NOT NULL AND coalesce(reported_games, 0) > 0 AND player_url = ANY(${[...expected.linked]}::text[])
       ORDER BY player_url LIMIT 1
    `;
    expect(played, 'a reviewed, linked person who played').toBeDefined();
    const key = `draftguru-person:${played.url}`;
    const result = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      // The bridge withholds him (as an unbridged or withholding-child import would): unlinked and in the backlog.
      await q`UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true WHERE id = ${played.id}`;
      const unrecorded = await backlogIssueViolations(q);
      const first = await runBacklogWriter(q);
      const afterFirst = await backlogIssueViolations(q);
      const [issue] = await q<{ n: number; entityType: string; entityId: number; details: { player_url: string; reported_games: number } }[]>`
        SELECT count(*) OVER ()::int AS n, entity_type AS "entityType", entity_id::int AS "entityId", details
          FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} AND resolved_at IS NULL
      `;
      const second = await runBacklogWriter(q);
      // Linked again (the bridge or a reviewer): the writer resolves the issue, it never deletes it.
      await q`UPDATE draft_persons SET player_id = ${played.playerId}, link_status = 'unique', is_matching_backlog = false WHERE id = ${played.id}`;
      const third = await runBacklogWriter(q);
      const [closed] = await q<{ resolution: string; open: number }[]>`
        SELECT max(resolution) AS resolution, count(*) FILTER (WHERE resolved_at IS NULL)::int AS open
          FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key}
      `;
      const afterThird = await backlogIssueViolations(q);
      // A writer's own resolution is never an acceptance (OD-G6): unlinked again, he is refiled.
      await q`UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true WHERE id = ${played.id}`;
      const fourth = await runBacklogWriter(q);
      return { unrecorded, first, afterFirst, issue, second, third, afterThird, closed, fourth, afterFourth: await backlogIssueViolations(q) };
    });
    expect(result.unrecorded).toEqual([expect.stringContaining('1 matching-backlog person(s) with no open unlinked_player_with_games issue')]);
    expect(result.first).toEqual({ opened: 1, refreshed: 0, resolved: 0, superseded: 0 });
    expect(result.afterFirst).toEqual([]);
    expect(result.issue).toMatchObject({ n: 1, entityType: 'draft_person', entityId: played.id, details: { player_url: played.url } });
    expect(result.issue.details.reported_games).toBeGreaterThan(0);
    expect(result.second).toEqual({ opened: 0, refreshed: 0, resolved: 0, superseded: 0 });
    expect(result.third).toEqual({ opened: 0, refreshed: 0, resolved: 1, superseded: 0 });
    expect(result.afterThird).toEqual([]);
    expect(result.closed).toEqual({ resolution: `linked to player ${played.playerId} (${played.method})`, open: 0 });
    expect(result.fourth).toEqual({ opened: 1, refreshed: 0, resolved: 0, superseded: 0 });
    expect(result.afterFourth).toEqual([]);
  });

  it('files nothing for a confirmed never-played person and supersedes an unkeyed legacy issue (the real writer)', async () => {
    const result = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      // The tracked ledger's confirmed_unlinked person(s): a reviewed "drafted, never played" classification. Not backlog
      // by the importer's rule, so the writer files nothing for them (OD-G1: preserve confirmed never-played).
      const ledger = readTrackedJson('data/reference/draftguru-link-decisions.json') as { decisions: { player_url: string; decision: string }[] };
      const confirmed = ledger.decisions.filter((d) => d.decision === 'confirmed_unlinked').map((d) => d.player_url);
      expect(confirmed.length, 'the ledger carries a confirmed_unlinked decision').toBeGreaterThan(0);
      const [never] = await q<{ id: number; backlog: boolean; games: number | null }[]>`
        SELECT id, is_matching_backlog AS backlog, reported_games AS games FROM draft_persons
         WHERE player_url = ANY(${confirmed}::text[]) AND player_id IS NULL ORDER BY player_url LIMIT 1
      `;
      expect(never, 'a confirmed_unlinked person on the base').toBeDefined();
      expect(never.backlog).toBe(false);
      const quiet = await runBacklogWriter(q);
      const [filed] = await q<{ n: number }[]>`
        SELECT count(*)::int AS n FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND entity_id = ${never.id}
      `;
      expect({ quiet, filed: filed.n }).toEqual({ quiet: { opened: 0, refreshed: 0, resolved: 0, superseded: 0 }, filed: 0 });
      // The retired import_draft.py filed unkeyed issues; one left open must not stand beside keyed tracking.
      await q`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description)
        VALUES ('draft_person', ${never.id}, 'unlinked_player_with_games', 'warning', 'release-gates rolled-back legacy fixture')
      `;
      const before = await backlogIssueViolations(q);
      const run = await runBacklogWriter(q);
      const [left] = await q<{ open: number; resolution: string | null }[]>`
        SELECT count(*) FILTER (WHERE resolved_at IS NULL)::int AS open, max(resolution) FILTER (WHERE entity_id = ${never.id}) AS resolution
          FROM data_issues WHERE issue_type = 'unlinked_player_with_games'
      `;
      return { before, run, left, after: await backlogIssueViolations(q) };
    });
    expect(result.before).toEqual([expect.stringContaining('1 open unlinked_player_with_games issue(s) naming no current backlog person')]);
    expect(result.run).toEqual({ opened: 0, refreshed: 0, resolved: 0, superseded: 1 });
    expect(result.left).toEqual({ open: 0, resolution: 'superseded by keyed tracking (AFLDB-ISSUE-416)' });
    expect(result.after).toEqual([]);
  });

  // Owner decision OD-G6 (22 Dec 2026, F-004): linking and data-quality review are separate. A confirmed_unlinked person
  // whom the source reports with games keeps an issue; games not recorded (NULL) are neither zero nor games; an accepted
  // resolution stands until the reported games change; re-runs never duplicate; the writer never touches the person.
  it('keeps linking and data-quality review apart for a confirmed_unlinked person (the real writer, OD-G6)', async () => {
    const ledger = readTrackedJson('data/reference/draftguru-link-decisions.json') as { decisions: { player_url: string; decision: string }[] };
    const confirmed = ledger.decisions.filter((d) => d.decision === 'confirmed_unlinked').map((d) => d.player_url);
    const result = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      const [person] = await q<{ id: number; url: string }[]>`
        SELECT id, player_url AS url FROM draft_persons
         WHERE player_url = ANY(${confirmed}::text[]) AND player_id IS NULL ORDER BY player_url LIMIT 1
      `;
      expect(person, 'an unlinked confirmed_unlinked person on the base').toBeDefined();
      const key = `draftguru-person:${person.url}`;
      const issues = async () => (await q<{ open: number; total: number }[]>`
        SELECT count(*) FILTER (WHERE resolved_at IS NULL)::int AS open, count(*)::int AS total
          FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key}
      `)[0];
      const personRow = async () => (await q<{ row: string }[]>`
        SELECT to_jsonb(p)::text AS row FROM draft_persons p WHERE p.id = ${person.id}
      `)[0].row;
      // Rule 3: games not recorded. Not backlog, no issue, and the NULL is kept.
      await q`UPDATE draft_persons SET reported_games = NULL, is_matching_backlog = false WHERE id = ${person.id}`;
      const nullRun = await runBacklogWriter(q);
      const nullState = { ...(await issues()), games: (await q<{ g: number | null }[]>`SELECT reported_games AS g FROM draft_persons WHERE id = ${person.id}`)[0].g };
      // Rule 2: the source reports games. The importer's rule makes him backlog; the writer opens one issue.
      await q`UPDATE draft_persons SET reported_games = 3, is_matching_backlog = true WHERE id = ${person.id}`;
      const before = await personRow();
      const opened = await runBacklogWriter(q);
      const openedState = await issues();
      // Rule 7: the writer changed nothing on the person (no link, no status, no player created).
      const untouched = (await personRow()) === before;
      // Rule 6: unchanged evidence, no duplicate.
      const rerun = await runBacklogWriter(q);
      // Rule 4: a reviewer records an accepted discrepancy. It stands across re-imports, and the gate accepts it.
      await q`
        UPDATE data_issues SET resolved_at = now(), resolution = 'accepted: the source over-reports games (release-gates fixture)'
         WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} AND resolved_at IS NULL
      `;
      const acceptedRun = await runBacklogWriter(q);
      const acceptedState = { ...(await issues()), gate: await backlogIssueViolations(q) };
      // Rule 5: the reported games change, so the discrepancy is re-evaluated: a new issue is opened.
      await q`UPDATE draft_persons SET reported_games = 4 WHERE id = ${person.id}`;
      const beforeChanged = await personRow();
      const changedRun = await runBacklogWriter(q);
      const changedState = { ...(await issues()), gate: await backlogIssueViolations(q), untouched: (await personRow()) === beforeChanged };
      // Back to the accepted figure while a row is open: an acceptance never closes an open row.
      await q`UPDATE draft_persons SET reported_games = 3 WHERE id = ${person.id}`;
      const revertRun = await runBacklogWriter(q);
      const revertState = await issues();
      // The writer's own "no longer reported" resolution is not an acceptance: games return, the issue is refiled.
      await q`UPDATE draft_persons SET reported_games = 0, is_matching_backlog = false WHERE id = ${person.id}`;
      const zeroRun = await runBacklogWriter(q);
      await q`UPDATE draft_persons SET reported_games = 3, is_matching_backlog = true WHERE id = ${person.id}`;
      const returnRun = await runBacklogWriter(q);
      // Nor is an administrator's link resolution, nor a blank resolution.
      const refused = [];
      for (const resolution of ['linked to player 1 by an administrator', '   ']) {
        await q`
          UPDATE data_issues SET resolved_at = now(), resolution = ${resolution}
           WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} AND resolved_at IS NULL
        `;
        refused.push({ gate: (await backlogIssueViolations(q)).length, run: await runBacklogWriter(q) });
      }
      return { nullRun, nullState, opened, openedState, untouched, rerun, acceptedRun, acceptedState, changedRun, changedState,
        revertRun, revertState, zeroRun, returnRun, refused, finalState: await issues() };
    });
    const zero = { opened: 0, refreshed: 0, resolved: 0, superseded: 0 };
    expect(result.nullRun).toEqual(zero);
    expect(result.nullState).toEqual({ open: 0, total: 0, games: null });
    expect(result.opened).toEqual({ ...zero, opened: 1 });
    expect(result.openedState).toEqual({ open: 1, total: 1 });
    expect(result.untouched).toBe(true);
    expect(result.rerun).toEqual(zero);
    expect(result.acceptedRun).toEqual(zero);
    expect(result.acceptedState).toEqual({ open: 0, total: 1, gate: [] });
    expect(result.changedRun).toEqual({ ...zero, opened: 1 });
    expect(result.changedState).toEqual({ open: 1, total: 2, gate: [], untouched: true });
    expect(result.revertRun).toEqual({ ...zero, refreshed: 1 });
    expect(result.revertState).toEqual({ open: 1, total: 2 });
    expect(result.zeroRun).toEqual({ ...zero, resolved: 1 });
    expect(result.returnRun).toEqual({ ...zero, opened: 1 });
    expect(result.refused).toEqual([{ gate: 1, run: { ...zero, opened: 1 } }, { gate: 1, run: { ...zero, opened: 1 } }]);
    expect(result.finalState).toEqual({ open: 1, total: 5 });
  });

  it('refuses an accepted resolution recorded against games the source no longer reports (OD-G6)', async () => {
    const ledger = readTrackedJson('data/reference/draftguru-link-decisions.json') as { decisions: { player_url: string; decision: string }[] };
    const confirmed = ledger.decisions.filter((d) => d.decision === 'confirmed_unlinked').map((d) => d.player_url);
    const violations = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      const [person] = await q<{ id: number; url: string }[]>`
        SELECT id, player_url AS url FROM draft_persons
         WHERE player_url = ANY(${confirmed}::text[]) AND player_id IS NULL ORDER BY player_url LIMIT 1
      `;
      expect(person, 'an unlinked confirmed_unlinked person on the base').toBeDefined();
      await q`UPDATE draft_persons SET reported_games = 3, is_matching_backlog = true WHERE id = ${person.id}`;
      await runBacklogWriter(q);
      await q`
        UPDATE data_issues SET resolved_at = now(), resolution = 'accepted: release-gates fixture'
         WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${`draftguru-person:${person.url}`} AND resolved_at IS NULL
      `;
      // The games change but the import has not yet run: the acceptance no longer covers the evidence.
      await q`UPDATE draft_persons SET reported_games = 5 WHERE id = ${person.id}`;
      return backlogIssueViolations(q);
    });
    expect(violations).toEqual([expect.stringContaining('1 matching-backlog person(s) with no open unlinked_player_with_games issue')]);
  });

  // AFLDB-ISSUE-419: the acceptance an administrator records through /admin/player-links/discrepancies is exactly the
  // shape both writers respect and every gate admits: the backlog gate after a real writer re-run, and the three
  // birth-date gates, with the stored date retained.
  it('admits an acceptance recorded through the admin path, for both writers (AFLDB-ISSUE-419)', async () => {
    const ledger = readTrackedJson('data/reference/draftguru-link-decisions.json') as { decisions: { player_url: string; decision: string }[] };
    const confirmed = ledger.decisions.filter((d) => d.decision === 'confirmed_unlinked').map((d) => d.player_url);
    const result = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      const [admin] = await q<{ id: number }[]>`
        INSERT INTO auth_users (email, role) VALUES ('i419-gates-fixture@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
      const reason = 'Reviewed against the club history (release-gates fixture).';

      // Backlog: the writer opens the issue, the administrator accepts it, the writer re-runs.
      const [person] = await q<{ id: number; url: string }[]>`
        SELECT id, player_url AS url FROM draft_persons
         WHERE player_url = ANY(${confirmed}::text[]) AND player_id IS NULL ORDER BY player_url LIMIT 1`;
      await q`UPDATE draft_persons SET reported_games = 3, is_matching_backlog = true WHERE id = ${person.id}`;
      await runBacklogWriter(q);
      const [open] = await q<{ id: string }[]>`
        SELECT id::text AS id FROM data_issues WHERE issue_type = 'unlinked_player_with_games'
           AND issue_key = ${`draftguru-person:${person.url}`} AND resolved_at IS NULL`;
      const backlogAccepted = await acceptBacklogDiscrepancyLocked(tx, {
        issueId: open.id, expectedReportedGames: 3, reason, adminUserId: admin.id,
      });
      const backlogRerun = await runBacklogWriter(q);
      const backlogGate = await backlogIssueViolations(q);

      // Birth date: a recorded disagreement on a player whose date is retained, accepted through the admin path.
      const [p] = await q<{ id: number; dob: string }[]>`
        SELECT id::int AS id, dob::text AS dob FROM players pl
         WHERE dob IS NOT NULL AND dob_evidence_id IS NOT NULL AND NOT dob_disputed
           -- AFLDB-ISSUE-421: an acceptance is keyed on the player's durable identity (exactly one AFL Tables profile).
           AND (SELECT count(*) FROM external_identities e JOIN sources s ON s.id = e.source_id
                 WHERE e.player_id = pl.id AND s.key = 'afltables' AND e.match_method = 'afltables_profile_url'
                   AND e.status IN ('unique', 'resolved')) = 1
         ORDER BY id LIMIT 1`;
      const other = new Date(Date.parse(`${p.dob}T00:00:00Z`) + 400 * 86_400_000).toISOString().slice(0, 10);
      await q`
        INSERT INTO player_birth_evidence (player_id, source_id, external_id, dob, evidence_type)
        VALUES (${p.id}, (SELECT id FROM sources WHERE key = 'afltables'), 'players/I/I419_Gates.html', ${other}::date,
                'afltables_club_list')`;
      const [issue] = await q<{ id: string }[]>`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${p.id}, 'dob_conflict', 'warning', 'release-gates rolled-back fixture',
                ${JSON.stringify({ version: 2, resolution: 'manual review required', disputed_by: { afltables_club_list: [
                  { source: 'afltables', evidence_type: 'afltables_club_list', snapshot: 'release-gates-fixture',
                    external_id: 'players/I/I419_Gates.html', asserted: other, existing_at_detection: p.dob },
                ] } })}::text::jsonb)
        RETURNING id::text AS id`;
      await q`UPDATE players SET dob_disputed = true WHERE id = ${p.id}`;
      const only = [p.id];
      const dobOpenGates = {
        retained: await retainedBirthDateViolations(q, only), ...(await disputedDateViolations(q, only)),
        unrecorded: await unrecordedDisagreementViolations(q, only),
      };
      // The page's own token (details, stored date and the evidence shown), as the form would present it.
      const token = (await readBirthDateEvidenceToken(tx, issue.id))!;
      expect(token).toMatch(/^[0-9a-f]{32}$/);
      const dobAccepted = await acceptBirthDateDiscrepancyLocked(tx, {
        issueId: issue.id, evidenceToken: token, reason, adminUserId: admin.id,
      });
      const dobGates = {
        retained: await retainedBirthDateViolations(q, only), ...(await disputedDateViolations(q, only)),
        unrecorded: await unrecordedDisagreementViolations(q, only),
      };
      const [stored] = await q<{ dob: string; disputed: boolean }[]>`
        SELECT dob::text AS dob, dob_disputed AS disputed FROM players WHERE id = ${p.id}`;

      // AFLDB-ISSUE-421: after a rebuild (data_issues replaced by the writers' output) and the post-promotion replay,
      // both acceptances stand again and every gate still admits them.
      const key = `draftguru-person:${person.url}`;
      await q`DELETE FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key}`;
      await runBacklogWriter(q);
      const [{ details: dobDetails }] = await q<{ details: unknown }[]>`SELECT details FROM data_issues WHERE id = ${issue.id}::bigint`;
      await q`DELETE FROM data_issues WHERE entity_type = 'player' AND entity_id = ${p.id} AND issue_type = 'dob_conflict'`;
      await q`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${p.id}, 'dob_conflict', 'warning', 'release-gates rolled-back fixture (rebuilt)',
                (${JSON.stringify(dobDetails)}::text::jsonb) - 'acceptance')`;
      await q`UPDATE players SET dob_disputed = true WHERE id = ${p.id}`;
      const rebuiltBacklogGate = await backlogIssueViolations(q);
      const replay = await replayDataIssueAdjudications(tx);
      const replayed = replay.results
        .filter((r) => r.subjectKey === key || r.playerId === p.id)
        .map((r) => [r.issueType, r.outcome]);
      const replayGates = {
        backlog: await backlogIssueViolations(q),
        retained: await retainedBirthDateViolations(q, only), ...(await disputedDateViolations(q, only)),
        unrecorded: await unrecordedDisagreementViolations(q, only),
      };
      const [afterReplay] = await q<{ dob: string; disputed: boolean }[]>`
        SELECT dob::text AS dob, dob_disputed AS disputed FROM players WHERE id = ${p.id}`;
      return {
        backlogAccepted, backlogRerun, backlogGate, dobOpenGates, dobAccepted, dobGates, stored, dob: p.dob,
        rebuiltBacklogGate, replayed, replayGates, afterReplay,
      };
    });
    expect(result.backlogAccepted).toMatchObject({ ok: true });
    expect(result.backlogRerun).toEqual({ opened: 0, refreshed: 0, resolved: 0, superseded: 0 });
    expect(result.backlogGate).toEqual([]);
    const clean = { retained: [], flagWithoutIssue: [], issueWithoutFlag: [], unrecorded: [] };
    expect(result.dobOpenGates).toEqual(clean);
    expect(result.dobAccepted).toMatchObject({ ok: true });
    expect(result.dobGates).toEqual(clean);
    expect(result.stored).toEqual({ dob: result.dob, disputed: false });
    // AFLDB-ISSUE-421: the rebuilt backlog issue is open (the gate still admits an open issue) ...
    expect(result.rebuiltBacklogGate).toEqual([]);
    // ... and the replay restores both acceptances, with the gates clean and the stored date untouched.
    expect(result.replayed.sort()).toEqual([['dob_conflict', 'applied'], ['unlinked_player_with_games', 'applied']]);
    expect(result.replayGates).toEqual({ backlog: [], ...clean });
    expect(result.afterReplay).toEqual({ dob: result.dob, disputed: false });
  });

  // Non-vacuity: each draft gate above is shown able to fail, and a correct backlog person is shown accepted.
  it('detects an unlinked bridged person, a link outside the review, an unflagged player and an unrecorded backlog person', async () => {
    const expected = expectedDraftLinks();
    const [played] = await sql<{ url: string }[]>`
      SELECT player_url AS url FROM draft_persons
       WHERE player_id IS NOT NULL AND coalesce(reported_games, 0) > 0 AND player_url = ANY(${[...expected.linked]}::text[])
       ORDER BY player_url LIMIT 1
    `;
    expect(played, 'a reviewed, linked person who played').toBeDefined();
    const unlinkedBridged = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await q`UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched' WHERE player_url = ${played.url}`;
      const before = {
        identity: await draftIdentityViolations(q, expected),
        partition: await backlogPartitionViolations(q, expected),
      };
      // Flagging him as backlog satisfies the backlog rule, but not the reviewed partition or the issue count.
      await q`UPDATE draft_persons SET is_matching_backlog = true WHERE player_url = ${played.url}`;
      return { ...before, flaggedPartition: await backlogPartitionViolations(q, expected), issues: await backlogIssueViolations(q) };
    });
    expect(unlinkedBridged.identity).toContainEqual(expect.stringContaining('1 person(s) the reviewed bridge or ledger links are unlinked'));
    expect(unlinkedBridged.partition).toContainEqual(expect.stringContaining('1 unlinked person(s) whose source reports senior games'));
    expect(unlinkedBridged.partition).toContainEqual(expect.stringContaining('people the reviewed bridge and ledger leave unlinked'));
    expect(unlinkedBridged.flaggedPartition).toEqual([expect.stringContaining('people the reviewed bridge and ledger leave unlinked')]);
    expect(unlinkedBridged.issues).toEqual([expect.stringContaining('1 matching-backlog person(s) with no open unlinked_player_with_games issue')]);

    const outsideReview = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      const [person] = await q<{ id: number }[]>`
        SELECT id FROM draft_persons WHERE player_id IS NULL AND NOT (player_url = ANY(${[...expected.linked]}::text[]))
         ORDER BY player_url LIMIT 1
      `;
      const [player] = await q<{ id: number }[]>`
        SELECT id FROM players WHERE id NOT IN (SELECT player_id FROM draft_persons WHERE player_id IS NOT NULL)
         ORDER BY id LIMIT 1
      `;
      await q`UPDATE draft_persons SET player_id = ${player.id}, link_status = 'resolved' WHERE id = ${person.id}`;
      return draftIdentityViolations(q, expected);
    });
    expect(outsideReview).toEqual([expect.stringContaining('1 person(s) linked outside the reviewed bridge and ledger')]);

    const strayIssue = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await q`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description)
        VALUES ('draft_person', NULL, 'unlinked_player_with_games', 'warning', 'release-gates rolled-back fixture')
      `;
      return backlogIssueViolations(q);
    });
    expect(strayIssue).toEqual([expect.stringContaining('1 open unlinked_player_with_games issue(s) naming no current backlog person')]);
  });

  it('accepts a correctly flagged, recorded backlog person (the gates are not always violating)', async () => {
    const expected = expectedDraftLinks();
    const found = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      // An unlinked person the source now reports as having played: backlog, and recorded as such.
      const [person] = await q<{ id: number }[]>`
        SELECT id FROM draft_persons WHERE player_id IS NULL AND coalesce(reported_games, 0) = 0 ORDER BY player_url LIMIT 1
      `;
      await q`UPDATE draft_persons SET reported_games = 3, is_matching_backlog = true WHERE id = ${person.id}`;
      // Recorded by the real writer (AFLDB-ISSUE-416), not by a hand-made row.
      await runBacklogWriter(q);
      return [
        ...await draftIdentityViolations(q, expected),
        ...await backlogPartitionViolations(q, expected),
        ...await backlogIssueViolations(q),
      ];
    });
    expect(found.join(' | ')).toBe('');
  });

  it('does not stack duplicate issues when a pass is re-run', async () => {
    // The enrichment passes are re-runnable, so their issue writes must
    // be too. Left unchecked, each run appended another copy.
    const rows = await sql<{ issueType: string; n: number }[]>`
      SELECT issue_type AS "issueType", count(*)::int AS n FROM (
        SELECT issue_type, entity_type, entity_id, count(*) AS c
          FROM data_issues WHERE resolved_at IS NULL
         GROUP BY 1, 2, 3 HAVING count(*) > 1
      ) d GROUP BY issue_type
    `;
    expect(rows).toEqual([]);
  });

  it('keeps the source person key as the durable identity', async () => {
    const [row] = await sql<{ missing: number; dupes: number }[]>`
      SELECT count(*) FILTER (WHERE dg_person_id IS NULL)::int AS missing,
             (SELECT count(*)::int FROM (
                SELECT dg_person_id FROM draft_persons
                 GROUP BY dg_person_id HAVING count(*) > 1) d) AS dupes
        FROM draft_persons
    `;
    expect(row.missing).toBe(0);
    expect(row.dupes).toBe(0);
  });
});

// ---------------------------------------------------------------------
// IMMUTABLE — absence is never zero
// ---------------------------------------------------------------------
describe('gate: absence is never zero', () => {
  it('keeps unknown attendance NULL rather than 0', async () => {
    const [row] = await sql<{ nulls: number; zeroes: number }[]>`
      SELECT count(*) FILTER (WHERE attendance IS NULL)::int AS nulls,
             count(*) FILTER (WHERE attendance = 0)::int     AS zeroes
        FROM matches
    `;
    // Both raw sources are also NULL for these matches: the crowd was
    // never recorded, which is not the same as nobody attending.
    expect(row.nulls).toBe(1_651);
    expect(row.zeroes).toBe(0);
  });

  it('records why each attendance is missing', async () => {
    // (1) Every season loaded, no calendar assumption (AFLDB-ISSUE-363, 363-W): a match with a
    // figure is `complete`, a match without one is `not_collected`, and no other pairing exists.
    // That is the contract itself (absence says why it is absent and is never a zero); the
    // `matches` check constraints enforce the same pairing on write, so this proves the stored
    // data honours it.
    const pairing = await sql<{ status: string; missing: boolean }[]>`
      SELECT DISTINCT attendance_status AS status, attendance IS NULL AS missing
        FROM matches ORDER BY 1, 2
    `;
    expect(pairing).toEqual([
      { status: 'complete', missing: false },
      { status: 'not_collected', missing: true },
    ]);

    // (2) The historical counts, through 2025.
    const rows = await sql<{ status: string; n: number }[]>`
      SELECT attendance_status AS status, count(*)::int AS n
        FROM matches WHERE season <= 2025 GROUP BY 1 ORDER BY 2 DESC
    `;
    // AFLDB-ISSUE-108: re-pinned to the canonical baseline full-history-20260827
    // (measured.attendance_known = 15,187; 16,838 matches - 15,187 = 1,651
    // not_collected). The old 15,376 was the retired legacy snapshot.
    // AFLDB-ISSUE-363 (363-W): the same two figures, now bounded to season <= 2025 in the
    // query. The unbounded counts moved to 15,405 / 1,651 when 2026 completed with every
    // crowd recorded (data/reference/fitzroy-accepted-baselines.json, accepted entry
    // c2-2026-final-core-v1 measured.attendance_known = 15,405 = 15,187 + 218 matches of
    // 2026; measured 15,187 through 2025 and 218 in 2026 on both bases, run4/gates/README.md).
    expect(rows).toEqual([
      { status: 'complete', n: 15_187 },
      { status: 'not_collected', n: 1_651 },
    ]);
  });

  it('does not infer empty pandemic crowds as zero', async () => {
    const rows = await sql<{ season: number; n: number }[]>`
      SELECT season, count(*)::int AS n FROM matches
       WHERE attendance IS NULL AND season >= 2020
       GROUP BY season ORDER BY season
    `;
    // Some 2020-21 matches genuinely were played to empty stands, but
    // "no figure" and "the figure was zero" are different claims. Only
    // a cited source can turn one into the other.
    expect(rows).toEqual([
      { season: 2020, n: 29 },
      { season: 2021, n: 37 },
    ]);
  });

  it('refuses a zero crowd that cites no source', async () => {
    await expect(sql`
      UPDATE matches SET attendance = 0, attendance_status = 'complete'
       WHERE id = (SELECT id FROM matches WHERE season = 2020
                    AND attendance IS NULL LIMIT 1)
    `).rejects.toThrow();
  });

  it('refuses a status that disagrees with the figure', async () => {
    await expect(sql`
      UPDATE matches SET attendance_status = 'complete'
       WHERE attendance IS NULL
    `).rejects.toThrow();
  });

  it('keeps era-limited statistics NULL before they were collected', async () => {
    const [row] = await sql<{ disposals: number | null; recorded: number }[]>`
      SELECT sum(disposals)::int AS disposals,
             sum(disposals_recorded_games)::int AS recorded
        FROM player_season_stats WHERE season < 1965
    `;
    expect(row.disposals).toBeNull();
    expect(row.recorded).toBe(0);
  });
});

// ---------------------------------------------------------------------
// birth-date evidence
// ---------------------------------------------------------------------
// AFLDB-ISSUE-108: the 12,478-with-DOB / 883-without / two-conflict figures were
// the retired legacy SQLite register plus its DOB-enrichment passes.
// AFLDB-ISSUE-118 §23.24-§23.25 (Stage D1): the canonical rebuild now has a
// `birth-dates` stage that fills every NULL dob from the AFL Tables all-time club
// lists (manifest-pinned club-lists-20260905), each with a player_birth_evidence
// row and linked through dob_evidence_id, never overwriting a fitzRoy date. The
// pins below are the deterministic-rebuild values, gated in tools/db/rebuild-test.ts
// birthDateChecks from tools/rebuild/afltables/afltables-contract.json
// club_player_lists.accepted_snapshot.measured: players_with_dob 13,255,
// dob_without_evidence 0, dob_disagreeing_with_club_list 2 (Roan Steele, Jack
// Hayes -- recorded as evidence; since AFLDB-ISSUE-416 OD-G2 also filed as open dob_conflict issues for
// adjudication, so dob_disputed is 2; the stored dates are retained).
// The two conflict-adjudication tests are still skipped: no conflict has been
// ADJUDICATED (resolved) yet, so there is nothing to exercise.
//
// AFLDB-ISSUE-363 (owner decision 363-B, run 4). PROVENANCE of the re-pin. The 13,255 /
// 14,110 / 13,275 below were measured 2026-09-06 on the rebuild over the 2025-terminal
// fitzRoy baseline. The accepted rebuild (c2-2026-final-core-v1, the register's single
// accepted entry) adds season 2026, and with it 92 players who debuted in 2026: players
// 13,273 -> 13,365, every one of the 92 carries a fitzRoy per-match date (855 -> 947
// fitzRoy-dated) and a club-list row (the 12,400 club-list-filled dates are unchanged),
// so dated players are 947 + 12,400 = 13,347, evidence rows 947 + 13,347 = 14,294 and
// unique profile identities 13,275 + 92 = 13,367. That is what the tracked contract
// already records as its "C2 SUCCESSOR" (tools/rebuild/afltables/afltables-contract.json
// club_player_lists.accepted_snapshot.measured.players_with_dob = 13,347, reproduced by
// the isolated rehearsal at 5643f5c2) and what the register records for the baseline
// (data/reference/fitzroy-accepted-baselines.json c2-2026-final-core-v1
// identity_scan.distinct_urls = 13,367). Those two tracked files are read below and must
// agree with the database, so the pins are cross-checked against a source the loader did
// not write; the loader (tools/migration/enrich_birth_dates_afltables.py) and the rebuild
// inputs (run3/rebuild/inputs.tsv: club-lists-20260905 manifest sha256 e6d5ae26...) are
// unchanged between the two measurements.
//
// TWO SCOPES, kept apart. HISTORICAL: every player except a player who first appears
// after 2025 (`min(season) > 2025`, the 2026 debutants today). Asserted with the 2026-09
// literals, which hold on every database that contains the accepted history, so they
// are a calendar-independent guard of the fixed past and pass on the 4 Nov snapshot too.
// POPULATION: every player, pinned to the accepted rebuild. BASE-DEPENDENT, ON PURPOSE:
// on the 4 Nov production snapshot the 92 2026 debutants have no birth date (13,255
// dated, 14,110 evidence rows, 13,275 unique profile identities, 110 undated), so the
// population pins fail there with exactly those values. That is a real difference
// between the two databases, not a stale test, and these tests are deliberately not
// made base-adaptive: a lost date would otherwise hide inside the adaptation.
// BASELINE-PINNED (ISSUE-363 F-021): the population pins go stale when the next
// baseline is accepted (another season in the fitzRoy core, or a club-list snapshot
// newer than club-lists-20260905), and then need that baseline's measured values.
const REPO_ROOT = join(__dirname, '..', '..');
const readTrackedJson = (path: string) => JSON.parse(readFileSync(join(REPO_ROOT, path), 'utf8'));

const DOB_ISSUE_TYPES = ['dob_conflict', 'dob_internal_conflict'];

/**
 * Where a source disagrees, the date already held is retained (the writers never overwrite an existing date; only a
 * person adjudicates). Two grains. Evidence: a player whose evidence disagrees with the stored date holds the date of
 * the EARLIEST-observed evidence (the existing one when the disagreeing source arrived) and its own justifying evidence
 * records that date; a player with a resolved (adjudicated) birth-date issue is exempt. Issue: every open dob_conflict
 * names at least one assertion, the stored date is none of the asserted dates, and it is still the date the issue
 * recorded as existing at detection. `only` scopes the check to fixture players. Empty means it holds.
 */
async function retainedBirthDateViolations(q: Q, only: readonly number[] | null = null): Promise<string[]> {
  const evidence = await q<{ id: number; dob: string; first: string; own: string | null }[]>`
    WITH disagreeing AS (
      SELECT DISTINCT p.id FROM players p JOIN player_birth_evidence e ON e.player_id = p.id
       WHERE p.dob IS NOT NULL AND e.dob <> p.dob
         AND (${only}::int[] IS NULL OR p.id = ANY(${only}::int[]))
    ), earliest AS (
      SELECT DISTINCT ON (e.player_id) e.player_id, e.dob FROM player_birth_evidence e
        JOIN disagreeing d ON d.id = e.player_id
       ORDER BY e.player_id, e.observed_at, e.id
    )
    SELECT p.id::int AS id, p.dob::text AS dob, f.dob::text AS first, own.dob::text AS own
      FROM players p JOIN earliest f ON f.player_id = p.id
      LEFT JOIN player_birth_evidence own ON own.id = p.dob_evidence_id
     WHERE (f.dob <> p.dob OR own.dob IS DISTINCT FROM p.dob)
       AND NOT EXISTS (SELECT 1 FROM data_issues d
                        WHERE d.entity_type = 'player' AND d.entity_id = p.id
                          AND d.issue_type = ANY(${DOB_ISSUE_TYPES}::text[]) AND d.resolved_at IS NOT NULL)
     ORDER BY p.id
  `;
  const out = evidence.map((r) => (r.first !== r.dob
    ? `player ${r.id} holds ${r.dob}, not the existing ${r.first}`
    : `player ${r.id} holds ${r.dob}, but its justifying evidence records ${r.own ?? 'nothing'}`));
  const issues = await q<{ issue: number; player: number; dob: string | null; asserted: string | null; existing: string | null }[]>`
    SELECT d.id::int AS issue, d.entity_id::int AS player, p.dob::text AS dob,
           a.item->>'asserted' AS asserted, a.item->>'existing_at_detection' AS existing
      FROM data_issues d
      LEFT JOIN players p ON p.id = d.entity_id
      -- Every pass key (AFLDB-ISSUE-416: the canonical stage files under its own key, afltables_club_list, beside the
      -- legacy club_list / register), so no pass's assertion can escape the check.
      LEFT JOIN LATERAL (
        SELECT e.item FROM jsonb_each(coalesce(d.details->'disputed_by', '{}'::jsonb)) AS k(pass_key, assertions),
                           jsonb_array_elements(CASE WHEN jsonb_typeof(k.assertions) = 'array' THEN k.assertions
                                                     ELSE '[]'::jsonb END) AS e(item)
      ) AS a(item) ON true
     WHERE d.entity_type = 'player' AND d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL
       AND (${only}::int[] IS NULL OR d.entity_id = ANY(${only}::int[]))
     ORDER BY d.id
  `;
  const byIssue = new Map<number, (typeof issues)[number][]>();
  for (const r of issues) byIssue.set(r.issue, [...(byIssue.get(r.issue) ?? []), r]);
  for (const [issue, rows] of byIssue) {
    const player = rows[0].player;
    const assertions = rows.filter((r) => r.asserted !== null);
    if (!assertions.length) out.push(`open dob_conflict ${issue} (player ${player}) names no disputing assertion`);
    for (const a of assertions) {
      if (a.asserted === a.dob) out.push(`open dob_conflict ${issue}: player ${player} adopted the disputing date ${a.asserted} without adjudication`);
      if (a.existing !== null && a.existing !== 'None' && a.existing !== a.dob) {
        out.push(`open dob_conflict ${issue}: player ${player}'s date changed since detection (${a.existing} -> ${a.dob ?? 'none'}) without adjudication`);
      }
    }
  }
  return out;
}

/** dob_disputed against the open birth-date issues, each direction reported on its own. Empty means it holds. */
async function disputedDateViolations(q: Q, only: readonly number[] | null = null):
  Promise<{ flagWithoutIssue: string[]; issueWithoutFlag: string[] }> {
  const rows = await q<{ id: number; flagged: boolean; open: boolean }[]>`
    WITH open_issue AS (
      SELECT DISTINCT entity_id FROM data_issues
       WHERE entity_type = 'player' AND issue_type = ANY(${DOB_ISSUE_TYPES}::text[]) AND resolved_at IS NULL
    )
    SELECT p.id::int AS id, p.dob_disputed AS flagged, (o.entity_id IS NOT NULL) AS open
      FROM players p LEFT JOIN open_issue o ON o.entity_id = p.id
     WHERE (p.dob_disputed OR o.entity_id IS NOT NULL)
       AND (${only}::int[] IS NULL OR p.id = ANY(${only}::int[]))
     ORDER BY p.id
  `;
  return {
    flagWithoutIssue: rows.filter((r) => r.flagged && !r.open).map((r) => `player ${r.id} is dob_disputed with no open birth-date issue`),
    issueWithoutFlag: rows.filter((r) => !r.flagged && r.open).map((r) => `player ${r.id} has an open birth-date issue but is not dob_disputed`),
  };
}

/** Every date a source disagrees with (evidence that differs from the stored date, or evidence dates that differ from
 * each other) has a birth-date data issue, open or resolved. Empty means it holds. */
async function unrecordedDisagreementViolations(q: Q, only: readonly number[] | null = null): Promise<string[]> {
  const rows = await q<{ id: number; dob: string | null; dates: string[]; profile: string | null }[]>`
    SELECT p.id::int AS id, p.dob::text AS dob, array_agg(DISTINCT e.dob::text ORDER BY e.dob::text) AS dates,
           (SELECT x.external_id FROM external_identities x
             WHERE x.player_id = p.id AND x.match_method = 'afltables_profile_url'
             ORDER BY x.external_id LIMIT 1) AS profile
      FROM players p JOIN player_birth_evidence e ON e.player_id = p.id
     WHERE (${only}::int[] IS NULL OR p.id = ANY(${only}::int[]))
     GROUP BY p.id
    HAVING (count(DISTINCT e.dob) > 1 OR bool_or(p.dob IS NOT NULL AND e.dob <> p.dob))
       AND NOT EXISTS (SELECT 1 FROM data_issues d
                        WHERE d.entity_type = 'player' AND d.entity_id = p.id
                          AND d.issue_type = ANY(${DOB_ISSUE_TYPES}::text[]))
     ORDER BY p.id
  `;
  return rows.map((r) => `player ${r.id} (${r.profile ?? 'no AFL Tables profile'}): stored ${r.dob ?? 'none'}, `
    + `sources say ${r.dates.join(', ')}, and no birth-date data issue records it`);
}

describe('gate: birth dates', () => {
  it('populates the canonical dates and flags exactly the disputed ones (13,255 historical, 13,347 on the accepted rebuild)', async () => {
    const [row] = await sql<{
      withDob: number; disputed: number; historicalWithDob: number; filledFromLists: number;
    }[]>`
      WITH debutants AS (
        SELECT s.player_id FROM player_match_stats s JOIN matches m ON m.id = s.match_id
         GROUP BY s.player_id HAVING min(m.season) > 2025
      )
      SELECT count(*) FILTER (WHERE p.dob IS NOT NULL)::int AS "withDob",
             count(*) FILTER (WHERE p.dob_disputed)::int    AS disputed,
             count(*) FILTER (WHERE p.dob IS NOT NULL
                                AND p.id NOT IN (SELECT player_id FROM debutants))::int
                                                            AS "historicalWithDob",
             (SELECT count(*)::int FROM players q
                JOIN player_birth_evidence e ON e.id = q.dob_evidence_id
               WHERE e.evidence_type = 'afltables_club_list')  AS "filledFromLists"
        FROM players p
    `;
    // HISTORICAL (holds on the snapshot too): §23.25's 855 fitzRoy per-match dates + 12,400
    // filled from the club lists = 13,255 players who played by 2025. Proven by a full
    // afldb_test rebuild 2026-09-06 (FINAL VALIDATION players_with_dob_after_birth_dates =
    // 13255); re-measured 13,255 on the accepted rebuild and on the 4 Nov snapshot.
    expect(row.historicalWithDob).toBe(13_255);
    expect(row.filledFromLists).toBe(12_400);
    // AFLDB-ISSUE-416 (OD-G2): the canonical stage now files each disagreement and the D5 recompute flags the player,
    // so `disputed` is the evidence-derived set of players a source disagrees with (it was an armed 0 while no writer
    // existed). BASELINE-PINNED like its neighbours: on the accepted rebuild exactly the two club-list disagreements
    // (Jack Hayes, Roan Steele; identified by profile URL, never by name or by a rebuild-assigned id).
    const disputedProfiles = await sql<{ profile: string }[]>`
      SELECT x.external_id AS profile FROM players p
        JOIN external_identities x ON x.player_id = p.id AND x.match_method = 'afltables_profile_url'
       WHERE p.dob_disputed ORDER BY 1
    `;
    const disagreeing = await sql<{ id: number }[]>`
      SELECT DISTINCT e.player_id::int AS id FROM player_birth_evidence e JOIN players p ON p.id = e.player_id
       WHERE p.dob IS NOT NULL AND e.dob <> p.dob
    `;
    expect(row.disputed).toBe(disagreeing.length);
    expect(disputedProfiles.map((r) => r.profile)).toEqual(['players/J/Jack_Hayes1.html', 'players/R/Roan_Steele.html']);
    // POPULATION (accepted rebuild; fails on the 4 Nov snapshot with 13255, see above):
    // 947 fitzRoy per-match dates (855 + the 92 debutants) + 12,400 = 13,347, equal to the
    // tracked contract's C2 successor value.
    const contract = readTrackedJson('tools/rebuild/afltables/afltables-contract.json');
    expect(contract.club_player_lists.accepted_snapshot.measured.players_with_dob).toBe(13_347);
    expect(row.withDob).toBe(13_347);
  });

  // Restored 22 Dec 2026 (successor of the AFLDB-ISSUE-108 skips). These two pinned the legacy DOB passes' 2 disputed
  // players and 2 open dob_conflict issues; the canonical rebuild then set neither (since AFLDB-ISSUE-416 OD-G2 its
  // birth-date stage files both, under its own pass key, and the D5 recompute flags them). The
  // requirements are restated over the real tables as invariants of the writers (enrich_birth_dates*.py: an existing
  // date is never overwritten; payload v2 records each assertion's `asserted` and `existing_at_detection`; the D5
  // recompute sets dob_disputed from the open issues) and over the evidence table, which is an independent oracle:
  // on the seeded base two players (players/J/Jack_Hayes1.html, players/R/Roan_Steele.html) carry a club-list date
  // that disagrees with their stored fitzRoy date, so the retention gate is not vacuous there.
  it('retains the existing date wherever a source disagrees', async () => {
    expect((await retainedBirthDateViolations(sql)).join(' | ')).toBe('');
  });

  it('flags every disputed date with an open data issue', async () => {
    expect((await disputedDateViolations(sql)).flagWithoutIssue.join(' | ')).toBe('');
  });

  // BASELINE-PINNED (ISSUE-363 convention): the D5 recompute touches only the players a run reconciled, and migration
  // 072 check 11 reports (does not repair) a disagreement outside that population, so a snapshot-descended base may
  // carry one. On the seeded base the two open issues are the canonical stage's own, so both directions are armed.
  it('marks every player with an open birth-date issue as disputed', async () => {
    expect((await disputedDateViolations(sql)).issueWithoutFlag.join(' | ')).toBe('');
  });

  // Formerly a `[tracked gap]` skip: the canonical stage reported a disagreement but filed nothing. The owner approved the
  // writer (AFLDB-ISSUE-416 OD-G2; enrich_birth_dates_afltables.py reconcile_disagreement_issues), so the original
  // requirement runs whole. Not vacuous on the seeded base: it covers the two club-list disagreements named above.
  it('opens a data issue for every disputed date', async () => {
    expect((await unrecordedDisagreementViolations(sql)).join(' | ')).toBe('');
    const [{ n }] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM data_issues d
       WHERE d.entity_type = 'player' AND d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL
         AND d.details->'disputed_by' ? 'afltables_club_list'
    `;
    expect(n, 'the canonical stage recorded the seeded base\'s disagreements').toBeGreaterThan(0);
  });

  // Non-vacuity: every birth-date gate is shown able to fail, and a correctly recorded dispute is shown accepted.
  it('detects a replaced date, an adopted or drifted assertion, a flag without an issue, an issue without a flag and an unrecorded disagreement', async () => {
    const [p] = await sql<{ id: number; dob: string }[]>`
      SELECT id::int AS id, dob::text AS dob FROM players
       WHERE dob IS NOT NULL AND dob_evidence_id IS NOT NULL AND NOT dob_disputed ORDER BY id LIMIT 1
    `;
    const other = new Date(Date.parse(`${p.dob}T00:00:00Z`) + 400 * 86_400_000).toISOString().slice(0, 10);
    // Scoped to the fixture player, so the base's own (recorded) disagreements cannot mask or add a finding.
    const only = [p.id];
    const all = (q: Q) => Promise.all([
      retainedBirthDateViolations(q, only), disputedDateViolations(q, only), unrecordedDisagreementViolations(q, only),
    ])
      .then(([retained, disputed, unrecorded]) => ({ retained, ...disputed, unrecorded }));
    const scenario = (work: (q: Q) => Promise<unknown>) => inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await work(q);
      return all(q);
    });
    const evidence = (q: Q, dob: string) => q`
      INSERT INTO player_birth_evidence (player_id, source_id, external_id, dob, evidence_type)
      VALUES (${p.id}, (SELECT id FROM sources WHERE key = 'afltables'), 'CD_I4020-dob', ${dob}::date, 'afltables_club_list')
    `;
    const issue = (q: Q, asserted: string, existing: string | null) => q`
      INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
      VALUES ('player', ${p.id}, 'dob_conflict', 'warning', 'release-gates rolled-back fixture',
              ${JSON.stringify({ version: 2, resolution: 'manual review required', disputed_by: { afltables_club_list: [
                // The canonical stage's own shape (AFLDB-ISSUE-416): profile-path external_id, snapshot, evidence type.
                { source: 'afltables', evidence_type: 'afltables_club_list', snapshot: 'release-gates-fixture',
                  external_id: 'players/C/CD_I4020_Fixture.html', asserted, existing_at_detection: existing },
              ] } })}::text::jsonb)
    `;

    // A disagreeing source that nobody recorded: retained, but unrecorded.
    const unrecorded = await scenario((q) => evidence(q, other));
    expect(unrecorded.retained).toEqual([]);
    expect(unrecorded.unrecorded).toEqual([expect.stringContaining(`player ${p.id} `)]);

    // The disagreeing source overwrote the existing date.
    const replaced = await scenario(async (q) => {
      await evidence(q, other);
      await q`UPDATE players SET dob = ${other}::date WHERE id = ${p.id}`;
    });
    expect(replaced.retained).toContainEqual(expect.stringContaining(`player ${p.id} holds ${other}, not the existing ${p.dob}`));

    // Flag and issue out of step, each way.
    const flagOnly = await scenario((q) => q`UPDATE players SET dob_disputed = true WHERE id = ${p.id}`);
    expect(flagOnly.flagWithoutIssue).toEqual([expect.stringContaining(`player ${p.id}`)]);
    const issueOnly = await scenario(async (q) => { await evidence(q, other); await issue(q, other, p.dob); });
    expect(issueOnly.issueWithoutFlag).toEqual([expect.stringContaining(`player ${p.id}`)]);
    expect(issueOnly.unrecorded).toEqual([]);
    expect(issueOnly.retained).toEqual([]);

    // An open issue whose disputing date became the stored one, or whose stored date moved since detection.
    const adopted = await scenario(async (q) => { await issue(q, p.dob, p.dob); await q`UPDATE players SET dob_disputed = true WHERE id = ${p.id}`; });
    expect(adopted.retained).toContainEqual(expect.stringContaining('adopted the disputing date'));
    const drifted = await scenario(async (q) => { await issue(q, other, '1850-01-01'); await q`UPDATE players SET dob_disputed = true WHERE id = ${p.id}`; });
    expect(drifted.retained).toContainEqual(expect.stringContaining('changed since detection'));

    // Accepted: the disagreement is evidenced, recorded as an open issue and flagged, and the existing date is held.
    const recorded = await scenario(async (q) => {
      await evidence(q, other);
      await issue(q, other, p.dob);
      await q`UPDATE players SET dob_disputed = true WHERE id = ${p.id}`;
    });
    expect(recorded).toEqual({ retained: [], flagWithoutIssue: [], issueWithoutFlag: [], unrecorded: [] });
    // The writer records a JSON-null baseline for a page conflict on a player that held no date; such an assertion
    // can never be read as "changed since detection", and it is still an assertion the gate sees.
    const nullBaseline = await scenario(async (q) => {
      await evidence(q, other);
      await issue(q, other, null);
      await q`UPDATE players SET dob_disputed = true WHERE id = ${p.id}`;
    });
    expect(nullBaseline).toEqual({ retained: [], flagWithoutIssue: [], issueWithoutFlag: [], unrecorded: [] });
  });

  // The writer itself (AFLDB-ISSUE-416 OD-G2) is driven against rolled-back fixtures in
  // tests/integration/dob-enrichment-issues.test.ts ("canonical club-list stage files its disagreements").

  it('keeps the evidence behind every recovered date (14,110 historical, 14,294 on the accepted rebuild)', async () => {
    const [row] = await sql<{
      evidence: number; linked: number; unevidenced: number;
      historicalEvidence: number; historicalLinked: number; clubListRows: number;
    }[]>`
      WITH debutants AS (
        SELECT s.player_id FROM player_match_stats s JOIN matches m ON m.id = s.match_id
         GROUP BY s.player_id HAVING min(m.season) > 2025
      )
      SELECT (SELECT count(*)::int FROM player_birth_evidence)          AS evidence,
             (SELECT count(*)::int FROM players WHERE dob_evidence_id IS NOT NULL)
                                                                        AS linked,
             (SELECT count(*)::int FROM players
               WHERE dob IS NOT NULL AND dob_evidence_id IS NULL)       AS unevidenced,
             (SELECT count(*)::int FROM player_birth_evidence
               WHERE player_id NOT IN (SELECT player_id FROM debutants))
                                                                        AS "historicalEvidence",
             (SELECT count(*)::int FROM players
               WHERE dob_evidence_id IS NOT NULL
                 AND id NOT IN (SELECT player_id FROM debutants))       AS "historicalLinked",
             (SELECT count(*)::int FROM player_birth_evidence
               WHERE evidence_type = 'afltables_club_list')             AS "clubListRows"
    `;
    // AFLDB-ISSUE-118 §23.25 (Stage D1): a player can now carry more than one
    // birth-evidence row (a fitzRoy per-match date plus one or more club-list
    // dates), so the raw count exceeds the dated-player count. Rebuild-measured
    // 2026-09-06: 14,110 evidence rows behind 13,255 dated players.
    // HISTORICAL (players who played by 2025; holds on the snapshot too, re-measured):
    expect(row.historicalEvidence).toBe(14_110);
    expect(row.historicalLinked).toBe(13_255);
    // Every filled date points back at the row that justified it -- the rebuild's
    // dob_without_evidence gate is 0, so linked equals players_with_dob. And every dated
    // player is reached by a club-list row (contract players_with_club_list_birth_evidence
    // equals players_with_dob), so the club-list evidence rows are exactly the dated players:
    // an independent decomposition of the evidence count on either database.
    expect(row.unevidenced).toBe(0);
    expect(row.clubListRows).toBe(row.linked);
    // POPULATION (accepted rebuild; fails on the 4 Nov snapshot with 14110 / 13255, see above):
    // 947 fitzRoy rows + 13,347 club-list rows = 14,294 rows behind 13,347 dated players.
    // The linked count is the tracked contract's C2 successor value
    // (club_player_lists.accepted_snapshot.measured.players_with_club_list_birth_evidence).
    const contract = readTrackedJson('tools/rebuild/afltables/afltables-contract.json');
    expect(contract.club_player_lists.accepted_snapshot.measured.players_with_club_list_birth_evidence)
      .toBe(13_347);
    expect(row.evidence).toBe(14_294);
    expect(row.linked).toBe(13_347);
  });

  it('matches players on the profile URL rather than the name (13,275 historical, 13,367 on the accepted rebuild)', async () => {
    const [row] = await sql<{ n: number; historical: number }[]>`
      WITH debutants AS (
        SELECT s.player_id FROM player_match_stats s JOIN matches m ON m.id = s.match_id
         GROUP BY s.player_id HAVING min(m.season) > 2025
      )
      SELECT count(*)::int AS n,
             count(*) FILTER (WHERE player_id NOT IN (SELECT player_id FROM debutants))::int
                                                                        AS historical
        FROM external_identities
       WHERE match_method = 'afltables_profile_url' AND status = 'unique'
    `;
    // AFLDB-ISSUE-090: re-pinned 12,472 -> 13,275 as a test-baseline repair
    // caused by the 2026-08-27 canonical rebuild, NOT a data change. 12,472
    // was the retired AFLDB_LEGACY_SQLITE register population; the canonical
    // fitzRoy import writes exactly one unique profile-URL identity per
    // player, and the accepted baseline full-history-20260827 measures
    // players = 13,275 with identity_scan.distinct_urls = 13,275 and
    // missing_url = 0. The player_birth_evidence pin above is a DIFFERENT
    // population and is deliberately not changed with this one.
    // HISTORICAL (players who played by 2025; holds on the snapshot too, re-measured):
    expect(row.historical).toBe(13_275);
    // POPULATION (accepted rebuild; fails on the 4 Nov snapshot with 13275, see above).
    // AFLDB-ISSUE-363 (363-B): 13,275 + the 92 players who debuted in 2026 = 13,367, equal to
    // the register's identity_scan.distinct_urls for its accepted entry c2-2026-final-core-v1
    // (data/reference/fitzroy-accepted-baselines.json), read here so the literal is checked
    // against a tracked file rather than only against itself.
    const register = readTrackedJson('data/reference/fitzroy-accepted-baselines.json');
    const accepted = register.baselines.find(
      (b: { snapshot_label: string }) => b.snapshot_label === 'c2-2026-final-core-v1',
    );
    expect(accepted.identity_scan.distinct_urls).toBe(13_367);
    expect(row.n).toBe(13_367);
  });

  it('stores the profile URL it matched on, not a legacy row id', async () => {
    // The label said "matched on profile URL" while external_id held the
    // legacy id, so the retained evidence did not support the claim.
    // Migration 018 defines this column as the durable profile key.
    const [row] = await sql<{ total: number; numeric: number }[]>`
      SELECT count(*)::int                                        AS total,
             count(*) FILTER (WHERE external_id ~ '^[0-9]+$')::int AS numeric
        FROM external_identities
       WHERE match_method = 'afltables_profile_url'
    `;
    expect(row.total).toBeGreaterThan(0);
    expect(row.numeric).toBe(0);
  });

  it('keeps the same profile key on the evidence rows', async () => {
    const [row] = await sql<{ numeric: number }[]>`
      SELECT count(*) FILTER (WHERE external_id ~ '^[0-9]+$')::int AS numeric
        FROM player_birth_evidence
    `;
    expect(row.numeric).toBe(0);
  });

  it('never claims a date whose origin is unknown', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM players
       WHERE dob IS NOT NULL AND dob_confidence = 'unknown'
    `;
    expect(row.n).toBe(0);
  });

  it('leaves the remaining players honestly without a date', async () => {
    const [row] = await sql<{ n: number; historical: number }[]>`
      WITH debutants AS (
        SELECT s.player_id FROM player_match_stats s JOIN matches m ON m.id = s.match_id
         GROUP BY s.player_id HAVING min(m.season) > 2025
      )
      SELECT count(*)::int AS n,
             count(*) FILTER (WHERE id NOT IN (SELECT player_id FROM debutants))::int AS historical
        FROM players
       WHERE dob IS NULL AND dob_confidence = 'unknown'
    `;
    // AFLDB-ISSUE-118 §23.25 (Stage D1): the club-list birth-date stage filled all
    // but 18 of the previously undated players. Those 18 are genuinely undated in
    // every canonical source and are shown as "Not recorded", never a guess.
    // Rebuild-measured 2026-09-06: 13,255 dated + 18 undated = 13,273 players.
    // AFLDB-ISSUE-363 (363-B): the 18 are all historical, so the figure is unchanged on the
    // accepted rebuild (13,347 dated + 18 = 13,365 players, the 92 debutants all dated). On the
    // 4 Nov snapshot the population count is 110 = 18 + the 92 undated debutants: that
    // difference is base-dependent and unchanged from B4 (run4/gates/README.md); the
    // historical 18 holds on both.
    expect(row.historical).toBe(18);
    expect(row.n).toBe(18);
  });
});

// ---------------------------------------------------------------------
// IMMUTABLE — Grand Final replays
// ---------------------------------------------------------------------
describe('gate: Grand Final replays', () => {
  it('has two Grand Final rows in each replay season', async () => {
    const rows = await sql<{ season: number; n: number }[]>`
      SELECT season, count(*)::int AS n FROM matches
       WHERE round_type = 'grand_final' GROUP BY season HAVING count(*) > 1
       ORDER BY season
    `;
    expect(rows.map((r) => r.season)).toEqual([1948, 1977, 2010]);
  });

  it('resolves each replay season to exactly one premier', async () => {
    const rows = await sql<{ year: number; premier: string }[]>`
      SELECT s.year, c.name AS premier
        FROM seasons s
        LEFT JOIN LATERAL (
            SELECT gf.winner_club_id FROM matches gf
             WHERE gf.season = s.year AND gf.round_type = 'grand_final'
               AND gf.result <> 'draw'
             ORDER BY gf.match_date DESC LIMIT 1
        ) gf ON true
        LEFT JOIN clubs c ON c.id = gf.winner_club_id
       WHERE s.year IN (1948, 1977, 2010)
       ORDER BY s.year
    `;
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.premier)).toEqual([
      'Melbourne', 'North Melbourne', 'Collingwood',
    ]);
  });

  it('does not duplicate seasons when joining the premier', async () => {
    const [row] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n
        FROM seasons s
        LEFT JOIN LATERAL (
            SELECT gf.winner_club_id FROM matches gf
             WHERE gf.season = s.year AND gf.round_type = 'grand_final'
               AND gf.result <> 'draw'
             ORDER BY gf.match_date DESC LIMIT 1
        ) gf ON true
    `;
    const [seasons] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM seasons`;
    expect(row.n).toBe(seasons.n);
  });
});

// ---------------------------------------------------------------------
// IMMUTABLE — Match Search
// ---------------------------------------------------------------------
// The feature shipped with no test of its own: the parser had coverage
// only after this suite gained tests/match-spec.test.ts, and the query
// itself had none. These drive the real service, as the Advanced Search
// gates do.
describe('gate: Match Search', () => {
  it('finds the drawn Grand Finals and nothing else', async () => {
    const { query } = parseMatchSearchQuery({
      outcome: 'draw', match_type: 'finals', sort: 'date_asc',
    });
    const { rows, total } = await runMatchSearch(query);
    const grandFinals = rows.filter((r) => r.roundType === 'grand_final');
    // 1948, 1977 and 2010 are the drawn Grand Finals; the replays are
    // separate matches and are not draws.
    expect(grandFinals.map((r) => r.season)).toEqual([1948, 1977, 2010]);
    expect(total).toBeGreaterThanOrEqual(grandFinals.length);
    for (const row of rows) expect(row.margin).toBe(0);
  });

  it('applies a range filter on both bounds', async () => {
    const { query } = parseMatchSearchQuery({ margin_min: '1', margin_max: '5' });
    const { rows } = await runMatchSearch(query);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.margin).toBeGreaterThanOrEqual(1);
      expect(row.margin).toBeLessThanOrEqual(5);
    }
  });

  it('treats two clubs as either, not both', async () => {
    const both = await runMatchSearch(
      parseMatchSearchQuery({ club: 'collingwood,carlton' }).query,
    );
    const collingwood = await runMatchSearch(
      parseMatchSearchQuery({ club: 'collingwood' }).query,
    );
    const carlton = await runMatchSearch(
      parseMatchSearchQuery({ club: 'carlton' }).query,
    );
    // Either-club is a union, so it exceeds each single club but is less
    // than their sum by the number of games they played each other.
    expect(both.total).toBeGreaterThan(collingwood.total);
    expect(both.total).toBeGreaterThan(carlton.total);
    expect(both.total).toBeLessThan(collingwood.total + carlton.total);
    for (const row of both.rows) {
      expect(['collingwood', 'carlton'].some(
        (slug) => row.homeSlug === slug || row.awaySlug === slug,
      )).toBe(true);
    }
  });

  // AFLDB-ISSUE-360 (SRCH-5). Oracle-independent: the expected count is an
  // independent SQL over the same two slugs, not a figure from any snapshot.
  it('club_match=both returns only the games between the two clubs', async () => {
    const either = await runMatchSearch(
      parseMatchSearchQuery({ club: 'collingwood,carlton' }).query,
    );
    const headToHead = await runMatchSearch(
      parseMatchSearchQuery({ club: 'collingwood,carlton', club_match: 'both' }).query,
    );
    const [expected] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n
        FROM matches m
        JOIN clubs h ON h.id = m.home_club_id
        JOIN clubs a ON a.id = m.away_club_id
       WHERE (h.slug = 'collingwood' AND a.slug = 'carlton')
          OR (h.slug = 'carlton' AND a.slug = 'collingwood')
    `;
    expect(headToHead.total).toBe(expected.n);
    expect(headToHead.total).toBeGreaterThan(0);
    expect(headToHead.total).toBeLessThan(either.total);
    for (const row of headToHead.rows) {
      expect([row.homeSlug, row.awaySlug].sort()).toEqual(['carlton', 'collingwood']);
    }
  });

  it('keeps the true total on a page past the last result', async () => {
    const first = await runMatchSearch(
      parseMatchSearchQuery({ outcome: 'draw', match_type: 'finals' }).query,
    );
    const far = await runMatchSearch(
      parseMatchSearchQuery({
        outcome: 'draw', match_type: 'finals', page: '300',
      }).query,
    );
    expect(far.rows).toHaveLength(0);
    // A window count carried on the page rows would report 0 here.
    expect(far.total).toBe(first.total);
  });

  it('reconciles every returned scoreline with its components', async () => {
    const { rows } = await runMatchSearch(
      parseMatchSearchQuery({ high_score_min: '180', sort: 'high_score_desc' }).query,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.highScore).toBe(Math.max(row.homeScore, row.awayScore));
      expect(row.lowScore).toBe(Math.min(row.homeScore, row.awayScore));
      expect(row.totalScore).toBe(row.homeScore + row.awayScore);
      expect(row.margin).toBe(Math.abs(row.homeScore - row.awayScore));
    }
  });

  it('sorts by the requested key', async () => {
    const { rows } = await runMatchSearch(
      parseMatchSearchQuery({ match_type: 'finals', sort: 'margin_desc' }).query,
    );
    const margins = rows.map((r) => r.margin);
    expect([...margins].sort((a, b) => b - a)).toEqual(margins);
  });
});

// ---------------------------------------------------------------------
// PROVISIONAL SEASONS — a season this file establishes, never committed
// ---------------------------------------------------------------------
// History. These gates were "2026 is provisional (snapshot-pinned)": they asserted on the
// real 2026 row that no premier, no wooden spoon and no Brownlow vote existed for a season
// still being played, and that 2026 was the only season in progress. 2026 completed, so on
// the accepted c2-2026-final-core-v1 rebuild they failed with "expected 'complete' to be
// 'in_progress'", "expected 1 to be +0" and "expected [ 2027 ] to deeply equal [ 2026 ]",
// and on the 4 Nov snapshot, which holds no in-progress season at all, "expected [] to
// deeply equal [ 2026 ]". Re-pointing them at "the in-progress season" would pass
// vacuously on that snapshot (the TST-4 defect this issue exists to remove), so there is no
// lookup here.
//
// AFLDB-ISSUE-363 (owner decision 363-G): no test assumes the current calendar year has an
// open season. Two different claims were fused in the old tests and are separated:
//
//   1. THE CONTRACTS OF A PROVISIONAL SEASON (no premier, no wooden spoon, Brownlow
//      pending and never zero, an explicit as-at date). They are about what the
//      derivation does with a season still in progress, so they are asserted on a season
//      the test itself establishes: season 2065, four real clubs (read by slug, never
//      written), four home-and-away matches over two rounds, eight synthetic players
//      (prefix CD_I4020), built by the production recompute functions, inside a
//      transaction that always ends in a throw. Nothing is committed, so this file stays a
//      non-committing file in both shared and per-file mode and no fixture can leak. The
//      fixture is built so each contract has something to protect: the ladder has a unique
//      last place (a spoon WOULD be awarded were the season complete) and the season has
//      player rows (a vote could be written to one).
//   2. THE STRUCTURE OF THE SEASONS TABLE (at most one season in progress, and it is the
//      latest). This is about the real table, so it is asserted there. On the 4 Nov
//      snapshot no season is in progress and on the accepted rebuild 2027 is: BOTH satisfy
//      it, so it asserts the invariant and never that a season is open.
//
// Each assertion is shown to be able to fail: a `detects ...` test corrupts the same
// fixture (writes a premier, a zero vote, a second open season, ...) and requires the check
// to say so. Expected values are literals chosen here (pending, 0, '2065-03-20'); none is
// computed by the code under test. The completed-season "no medal published yet" case is
// not here: it belongs to the D-365-1 regression (ISSUE-365).
//
// The two former skips of "2026 is provisional (snapshot-pinned)" (restored 22 Dec 2026, successor of the AFLDB-ISSUE-108
// skips) asserted current-season PIPELINE state that no historical rebuild produces: the 2026 row of the ISSUE-099 import
// in progress through 2026-08-09, and one wooden spoon in staging.team_seasons. The first one's requirement, "a season
// states the date its data runs to, and claims completion only when complete", is restored below over the real table for
// every season with matches (the provisional half is the 2065 fixture's, above; ratified by the owner, AFLDB-ISSUE-416
// OD-G3); the second is relocated to the hash-pinned ladder witness (OD-G4), below.
describe('gate: every loaded season states its as-at date', () => {
  it('records the as-at date, the latest round and completion consistently for every season with matches', async () => {
    const found = await seasonAsAtViolations(sql);
    expect(found.join(' | ')).toBe('');
    // Not vacuous: the seeded base holds 130 seasons with matches (1897-2026).
    const [{ n }] = await sql<{ n: number }[]>`SELECT count(DISTINCT season)::int AS n FROM matches`;
    expect(n).toBeGreaterThan(0);
  });

  it('detects a stale as-at date, a missing round, an unstated completion and an open season claiming completion', async () => {
    const [s] = await sql<{ year: number }[]>`
      SELECT year::int AS year FROM seasons WHERE status = 'complete' AND year IN (SELECT season FROM matches)
       ORDER BY year DESC LIMIT 1
    `;
    const corrupt = (work: (q: Q) => Promise<unknown>) => inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await work(q);
      return seasonAsAtViolations(q, s.year);
    });
    // A stale as-at date: its completion date then no longer matches either, and both are named.
    expect(await corrupt((q) => q`UPDATE seasons SET data_through_date = data_through_date - 7 WHERE year = ${s.year}`))
      .toEqual([expect.stringContaining(`season ${s.year}: data_through_date`),
        expect.stringContaining(`season ${s.year} is complete but completed_at`)]);
    expect(await corrupt((q) => q`UPDATE seasons SET last_loaded_round = NULL WHERE year = ${s.year}`))
      .toEqual([`season ${s.year}: last_loaded_round is NULL`]);
    expect(await corrupt((q) => q`UPDATE seasons SET completed_at = NULL WHERE year = ${s.year}`))
      .toEqual([expect.stringContaining(`season ${s.year} is complete but completed_at is none`)]);
    expect(await corrupt(async (q) => {
      await q`UPDATE seasons SET status = 'complete' WHERE status = 'in_progress'`;
      await q`UPDATE seasons SET status = 'in_progress' WHERE year = ${s.year}`;
    })).toEqual([expect.stringContaining(`season ${s.year} is in progress but claims completion on`)]);
    // Positive control on the provisional shape: the 2065 fixture, built by the production recompute, passes.
    const provisional = await inRolledBackTransaction(async (tx) => {
      await establishProvisionalSeason(tx, PROVISIONAL_SEASON);
      return seasonAsAtViolations(tx as unknown as Q, PROVISIONAL_SEASON);
    });
    expect(provisional.join(' | ')).toBe('');
  });

  // Formerly a `[declared gap]` skip: "preserves the raw ladder untouched in staging" pinned one 2026 wooden spoon in
  // staging.team_seasons, which no writer has filled since the legacy importer retired. The owner decided to RELOCATE it
  // (AFLDB-ISSUE-416 OD-G4), keeping the requirement: the raw ladder is an immutable source that can be reprocessed, and
  // it records the season's one wooden spoon, which the ladder of record keeps. The raw ladder is now the hash-pinned
  // fitzRoy ladder witness (tools/rebuild/fitzroy/fitzroy-contract.json datasets.ladder.accepted_witness), and the
  // ingestion workflow's ladder-witness stage (validate_ladder_witness.py --compare) now checks the spoon for every
  // season. This gate asserts the same over the database under test. It never asserts "staging stays empty".
  it('preserves the raw ladder untouched: the pinned witness bytes, and its 2026 last place is the only 2026 wooden spoon', async () => {
    const witness = acceptedLadderWitness();
    expect(ladderWitnessByteViolations(witness, witness.dir).join(' | ')).toBe('');
    expect((await woodenSpoonViolations(sql, witness, 2026)).join(' | ')).toBe('');
  });

  it('detects a moved, doubled or missing 2026 wooden spoon and a touched raw ladder file', async () => {
    const witness = acceptedLadderWitness();
    const corrupt = (work: (q: Q) => Promise<unknown>) => inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await work(q);
      return woodenSpoonViolations(q, witness, 2026);
    });
    expect(await corrupt((q) => q`
      UPDATE club_seasons SET wooden_spoon = (ladder_rank = 1) WHERE season = 2026
    `)).toEqual([expect.stringContaining('season 2026: the ladder of record awards the wooden spoon to')]);
    expect(await corrupt((q) => q`UPDATE club_seasons SET wooden_spoon = true WHERE season = 2026 AND ladder_rank IN (1, (SELECT max(ladder_rank) FROM club_seasons WHERE season = 2026))`))
      .toEqual([expect.stringContaining('2 wooden spoons')]);
    expect(await corrupt((q) => q`UPDATE club_seasons SET wooden_spoon = false WHERE season = 2026`))
      .toEqual([expect.stringContaining('0 wooden spoons')]);
    // The raw bytes: one byte changed in a temporary copy of the 2026 file fails its manifest hash.
    const tmp = mkdtempSync(join(tmpdir(), 'afldb-i416-witness-'));
    try {
      // Fresh files, not copies: the staged source bytes are read-only, and copyFileSync would carry that mode.
      for (const f of witness.files) writeFileSync(join(tmp, f.filename), readFileSync(join(witness.dir, f.filename)));
      const target = join(tmp, 'ladder_2026.csv');
      writeFileSync(target, `${readFileSync(target, 'utf8')}\n`);
      expect(ladderWitnessByteViolations(witness, tmp)).toEqual(['ladder_2026.csv: sha256 differs from the tracked manifest']);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

type LadderWitness = { label: string; dir: string; files: { filename: string; sha256: string; row_count: number }[] };

/** The accepted raw ladder: the tracked contract's binding, the tracked manifest it pins, the staged bytes' place. */
function acceptedLadderWitness(): LadderWitness {
  const accepted = readTrackedJson('tools/rebuild/fitzroy/fitzroy-contract.json').datasets.ladder.accepted_witness as {
    snapshot_label: string; manifest: string; manifest_sha256: string;
  };
  const manifestText = readFileSync(join(REPO_ROOT, accepted.manifest), 'utf8').replace(/\r\n/g, '\n');
  // The tracked manifest is bound by its canonical LF bytes (AFLDB-ISSUE-114), so its hash list cannot be edited to
  // cover for tampered bytes.
  expect(createHash('sha256').update(manifestText, 'utf8').digest('hex'), 'the tracked ladder-witness manifest binding')
    .toBe(accepted.manifest_sha256);
  const manifest = JSON.parse(manifestText) as { files: { dataset: string; filename: string; sha256: string; row_count: number }[] };
  const dir = join(REPO_ROOT, 'data', 'sources', 'afltables', 'fitzroy_core', accepted.snapshot_label);
  requireSourceSnapshot(dir, `the accepted fitzRoy ladder witness ${accepted.snapshot_label} (docs/testing.md section 3)`);
  return { label: accepted.snapshot_label, dir, files: manifest.files.filter((f) => f.dataset === 'ladder') };
}

/** Every raw witness file under `dir` is byte-identical to the tracked manifest. Empty means it holds. */
function ladderWitnessByteViolations(witness: LadderWitness, dir: string): string[] {
  const out: string[] = [];
  if (!witness.files.length) out.push('the tracked manifest lists no ladder file');
  for (const f of witness.files) {
    const path = join(dir, f.filename);
    if (!existsSync(path)) { out.push(`${f.filename}: missing`); continue; }
    if (createHash('sha256').update(readFileSync(path)).digest('hex') !== f.sha256) {
      out.push(`${f.filename}: sha256 differs from the tracked manifest`);
    }
  }
  return out;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted && ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; } else if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

/**
 * The season's raw ladder names exactly one last-placed club, and the ladder of record gives the wooden spoon to that
 * club and to no other: ranked last, with the raw last place's points for and against (an identity-free comparison;
 * the label-to-club resolution is the validator's own, never re-implemented here). Empty means it holds.
 */
async function woodenSpoonViolations(q: Q, witness: LadderWitness, season: number): Promise<string[]> {
  const lines = readFileSync(join(witness.dir, `ladder_${season}.csv`), 'utf8').replace(/\r\n/g, '\n').trim().split('\n');
  const header = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map((l) => Object.fromEntries(parseCsvLine(l).map((v, i) => [header[i], v])));
  const last = rows.filter((r) => Number(r['Ladder.Position']) === rows.length);
  const out: string[] = [];
  if (last.length !== 1) return [`season ${season}: the raw ladder names ${last.length} last-placed clubs`];
  const raw = last[0];
  const spoons = await q<{ slug: string; rank: number | null; pf: number; pa: number; clubs: number }[]>`
    SELECT c.slug, cs.ladder_rank::int AS rank, cs.points_for::int AS pf, cs.points_against::int AS pa,
           (SELECT count(*)::int FROM club_seasons x WHERE x.season = cs.season) AS clubs
      FROM club_seasons cs JOIN clubs c ON c.id = cs.club_id
     WHERE cs.season = ${season} AND cs.wooden_spoon
  `;
  if (spoons.length !== 1) {
    out.push(`season ${season}: the ladder of record has ${spoons.length} wooden spoons; the raw ladder records one (${raw.Team})`);
    return out;
  }
  const [s] = spoons;
  if (s.clubs !== rows.length || s.rank !== rows.length || s.pf !== Number(raw['Score.For']) || s.pa !== Number(raw['Score.Against'])) {
    out.push(`season ${season}: the ladder of record awards the wooden spoon to ${s.slug} (rank ${s.rank} of ${s.clubs}, `
      + `${s.pf}-${s.pa}); the raw ladder's last place is ${raw.Team} (${rows.length} of ${rows.length}, `
      + `${raw['Score.For']}-${raw['Score.Against']})`);
  }
  return out;
}

/**
 * Every season with matches states its as-at date (data_through_date = its latest match date), its latest loaded round,
 * and completion consistently (completed_at = the as-at date when complete, NULL while in progress). `only` scopes it to
 * one season. Expectations come from the matches table, not from the derived columns under test. Empty means it holds.
 */
async function seasonAsAtViolations(q: Q, only: number | null = null): Promise<string[]> {
  const rows = await q<{ year: number; status: string; through: string | null; round: string | null;
    completed: string | null; last: string }[]>`
    SELECT s.year::int AS year, s.status::text AS status, s.data_through_date::text AS through,
           s.last_loaded_round AS round, s.completed_at::text AS completed, l.last::text AS last
      FROM seasons s
      JOIN (SELECT season, max(match_date) AS last FROM matches GROUP BY season) l ON l.season = s.year
     WHERE ${only}::int IS NULL OR s.year = ${only}::int
     ORDER BY s.year
  `;
  const out: string[] = [];
  for (const r of rows) {
    if (r.through !== r.last) out.push(`season ${r.year}: data_through_date ${r.through ?? 'none'}, but its latest match is ${r.last}`);
    if (r.round === null) out.push(`season ${r.year}: last_loaded_round is NULL`);
    if (r.status === 'complete' && r.completed !== r.through) {
      out.push(`season ${r.year} is complete but completed_at is ${r.completed ?? 'none'}, not its as-at date ${r.through ?? 'none'}`);
    }
    if (r.status === 'in_progress' && r.completed !== null) out.push(`season ${r.year} is in progress but claims completion on ${r.completed}`);
  }
  return out;
}

/** Seasons allocated to this file (run 4 brief 3a): rolled back only. */
const PROVISIONAL_SEASON = 2065;
const LATER_SEASON = 2066;
/** Synthetic provider/key prefix allocated to this file. */
const FIXTURE_PREFIX = 'CD_I4020';
/** Stable club keys. The fixture reads these identities and never writes `clubs`. */
const FIXTURE_CLUB_SLUGS = ['adelaide', 'carlton', 'collingwood', 'essendon'] as const;
/** The as-at date a provisional season with these four matches must report. */
const FIXTURE_AS_AT = '2065-03-20';

type Tx = postgres.TransactionSql;
type Q = typeof sql;
class Rollback extends Error {}

/** Run `work` in a transaction that is always rolled back; resolve with what it returned. */
async function inRolledBackTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  let out!: T;
  try {
    await sql.begin(async (tx) => {
      out = await work(tx);
      throw new Rollback('release-gates provisional-season fixture: always rolled back');
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
  return out;
}

/**
 * Insert a fixture season, refusing to adopt one that already exists. Seasons 2065 and 2066 are this
 * file's, but a committed fixture of another suite (or a leak) on the same year would otherwise
 * surface as a bare duplicate-key error.
 */
async function insertFixtureSeason(q: Q, year: number, status: 'in_progress' | 'complete'): Promise<void> {
  const [{ n }] = await q<{ n: number }[]>`SELECT count(*)::int AS n FROM seasons WHERE year = ${year}`;
  if (n !== 0) {
    throw new Error(
      `season ${year} already exists: refusing to build a release-gates provisional-season fixture over it `
      + '(a committed fixture of another suite, or a leak; this file only ever uses 2065 and 2066, rolled back)',
    );
  }
  await q`INSERT INTO seasons (year, league, status) VALUES (${year}, 'AFL', ${status}::season_status)`;
}

/**
 * Establish `year` as a season in progress inside `tx`, with the production recompute
 * functions, and return the synthetic player ids.
 *
 * Round 1: A 100-80 B, C 90-70 D. Round 2: A 95-85 C, B 88-60 D. Four clubs, so the
 * ladder is A (8 points), C (4, 106.1%), B (4, 105.0%), D (0): D is the unique last place.
 * Refuses to adopt a `seasons` row that is already there (insertFixtureSeason).
 */
async function establishProvisionalSeason(tx: Tx, year: number): Promise<number[]> {
  const q = tx as unknown as Q;
  const clubs = await q<{ id: number; slug: string }[]>`
    SELECT id::int AS id, slug FROM clubs WHERE slug = ANY(${[...FIXTURE_CLUB_SLUGS]}::text[])
  `;
  if (clubs.length !== FIXTURE_CLUB_SLUGS.length) {
    throw new Error(`the provisional-season fixture needs the clubs ${FIXTURE_CLUB_SLUGS.join(', ')}`);
  }
  const idOf = Object.fromEntries(clubs.map((c) => [c.slug, c.id]));
  const [a, b, c, d] = FIXTURE_CLUB_SLUGS.map((slug) => idOf[slug]);
  const [{ id: sourceId }] = await q<{ id: number }[]>`SELECT id::int AS id FROM sources WHERE key = 'afltables'`;

  await insertFixtureSeason(q, year, 'in_progress');

  const games = [
    { key: 'r1m1', round: 1, date: '03-12', home: a, away: b, homeScore: 100, awayScore: 80 },
    { key: 'r1m2', round: 1, date: '03-13', home: c, away: d, homeScore: 90, awayScore: 70 },
    { key: 'r2m1', round: 2, date: '03-19', home: a, away: c, homeScore: 95, awayScore: 85 },
    { key: 'r2m2', round: 2, date: '03-20', home: b, away: d, homeScore: 88, awayScore: 60 },
  ];
  const playersByClub = new Map<number, number[]>();
  for (const [index, clubId] of [a, b, c, d].entries()) {
    const ids: number[] = [];
    for (let n = 0; n < 2; n += 1) {
      const name = `${FIXTURE_PREFIX} ${year} C${index} P${n}`;
      const [row] = await q<{ id: number }[]>`
        INSERT INTO players (display_name, sort_name, search_name, slug)
        VALUES (${name}, ${name}, ${name.toLowerCase()}, ${`${FIXTURE_PREFIX}-${year}-c${index}-p${n}`})
        RETURNING id::int AS id
      `;
      ids.push(row.id);
    }
    playersByClub.set(clubId, ids);
  }
  for (const game of games) {
    const [match] = await q<{ id: number }[]>`
      INSERT INTO matches (
        match_key, season, round_code, round_number, round_type, is_final,
        match_date, venue_raw, home_club_id, away_club_id,
        home_score, away_score, result, winner_club_id, margin,
        attendance, attendance_status, source_id
      ) VALUES (
        ${`${FIXTURE_PREFIX}-${year}-${game.key}`}, ${year}, ${String(game.round)}, ${game.round},
        'home_and_away'::round_type, false,
        ${`${year}-${game.date}`}, ${`${FIXTURE_PREFIX} Oval`}, ${game.home}, ${game.away},
        ${game.homeScore}, ${game.awayScore}, 'home_win'::match_result, ${game.home},
        ${game.homeScore - game.awayScore},
        NULL, 'not_collected'::coverage_status, ${sourceId}
      )
      RETURNING id::int AS id
    `;
    for (const clubId of [game.home, game.away]) {
      let jumper = 1;
      for (const playerId of playersByClub.get(clubId) ?? []) {
        await q`
          INSERT INTO player_match_stats (
            player_id, match_id, club_id, jumper_number, kicks, marks, handballs,
            disposals, goals, behinds, hitouts, tackles, frees_for, frees_against, source_id
          ) VALUES (
            ${playerId}, ${match.id}, ${clubId}, ${String(jumper)}, 11, 4, 7,
            18, 1, 1, 0, 3, 1, 1, ${sourceId}
          )
        `;
        jumper += 1;
      }
    }
  }

  const playerIds = [...playersByClub.values()].flat();
  // The production order: season metadata first (the wooden-spoon gate reads seasons.status),
  // then the ladder, the player rows, and the Brownlow coverage grid and statuses.
  await recomputeSeasonMetadata(tx, year);
  await recomputeClubSeasons(tx, year);
  await recomputePlayerDerivedStats(tx, playerIds, year);
  await recomputeBrownlowCoverage(tx, year);
  await recomputeSeasonBrownlowStatus(tx, year);
  return playerIds;
}

const BROWNLOW_GRAINS = ['brownlow_season_total', 'brownlow_round_votes', 'brownlow_match_votes'];

/** Status and as-at date of a season in progress. Empty means the contract holds. */
async function seasonStatusViolations(q: Q, year: number, asAt: string): Promise<string[]> {
  const [row] = await q<{ status: string; completed: string | null; through: string | null; round: string | null }[]>`
    SELECT status::text AS status, completed_at::text AS completed,
           data_through_date::text AS through, last_loaded_round AS round
      FROM seasons WHERE year = ${year}
  `;
  if (!row) return [`no seasons row for ${year}`];
  const out: string[] = [];
  if (row.status !== 'in_progress') out.push(`status is ${row.status}, not in_progress`);
  if (row.completed !== null) out.push(`completed_at is ${row.completed}, not NULL`);
  if (row.through !== asAt) out.push(`data_through_date is ${row.through}, not ${asAt}`);
  if (row.round === null) out.push('last_loaded_round is NULL');
  return out;
}

/** Brownlow of a season in progress: pending, never zero. Empty means the contract holds. */
async function brownlowPendingViolations(q: Q, year: number): Promise<string[]> {
  const out: string[] = [];
  const grains = await q<{ key: string; coverage: string; recorded: boolean }[]>`
    SELECT stat_key AS key, coverage::text AS coverage, is_recorded AS recorded
      FROM stat_availability WHERE season = ${year} AND stat_key = ANY(${BROWNLOW_GRAINS}::text[])
  `;
  for (const key of BROWNLOW_GRAINS) {
    const grain = grains.find((g) => g.key === key);
    if (!grain) out.push(`${key}: no stat_availability row`);
    else if (grain.coverage !== 'pending' || grain.recorded) {
      out.push(`${key}: coverage ${grain.coverage} (recorded ${grain.recorded}), not pending and unrecorded`);
    }
  }
  const [n] = await q<{
    seasonRows: number; roundRows: number; matchVotes: number; playerVotes: number; playerNotPending: number;
  }[]>`
    SELECT (SELECT count(*)::int FROM brownlow_season_votes WHERE season = ${year})   AS "seasonRows",
           (SELECT count(*)::int FROM brownlow_round_votes  WHERE season = ${year})   AS "roundRows",
           (SELECT count(*)::int FROM player_match_stats s JOIN matches m ON m.id = s.match_id
             WHERE m.season = ${year} AND s.brownlow_votes IS NOT NULL)               AS "matchVotes",
           (SELECT count(*)::int FROM player_season_stats
             WHERE season = ${year} AND brownlow_votes IS NOT NULL)                   AS "playerVotes",
           (SELECT count(*)::int FROM player_season_stats
             WHERE season = ${year} AND brownlow_status <> 'pending')                 AS "playerNotPending"
  `;
  if (n.seasonRows > 0) out.push(`${n.seasonRows} brownlow_season_votes rows for an unawarded season`);
  if (n.roundRows > 0) out.push(`${n.roundRows} brownlow_round_votes rows for an unawarded season`);
  // A 0 here would be a lie: nobody has polled nothing in a season nobody has polled in yet.
  if (n.matchVotes > 0) out.push(`${n.matchVotes} player_match_stats rows carry a vote (a 0 counts)`);
  if (n.playerVotes > 0) out.push(`${n.playerVotes} player_season_stats rows carry a vote total (a 0 counts)`);
  if (n.playerNotPending > 0) out.push(`${n.playerNotPending} player_season_stats rows have a status other than pending`);
  return out;
}

/** Honours of a season in progress: none awarded. Empty means the contract holds. */
async function honoursViolations(q: Q, year: number): Promise<string[]> {
  const [n] = await q<{ premiers: number; spoons: number; playerPremierships: number }[]>`
    SELECT (SELECT count(*) FILTER (WHERE is_premier)::int   FROM club_seasons WHERE season = ${year})
             AS premiers,
           (SELECT count(*) FILTER (WHERE wooden_spoon)::int FROM club_seasons WHERE season = ${year})
             AS spoons,
           (SELECT count(*) FILTER (WHERE is_premier)::int   FROM player_season_stats WHERE season = ${year})
             AS "playerPremierships"
  `;
  const out: string[] = [];
  if (n.premiers > 0) out.push(`${n.premiers} club_seasons rows are premier`);
  // The raw ladder does flag a last-placed club; that is a standing, not an honour, and
  // must not survive into the derived table.
  if (n.spoons > 0) out.push(`${n.spoons} club_seasons rows hold the wooden spoon`);
  if (n.playerPremierships > 0) out.push(`${n.playerPremierships} player_season_stats rows record a premiership`);
  return out;
}

/** Build the fixture, apply `corrupt`, and report what `check` finds. */
async function checkAfter(
  corrupt: (q: Q, year: number) => Promise<unknown>,
  check: (q: Q, year: number) => Promise<string[]>,
): Promise<string[]> {
  return inRolledBackTransaction(async (tx) => {
    await establishProvisionalSeason(tx, PROVISIONAL_SEASON);
    await corrupt(tx as unknown as Q, PROVISIONAL_SEASON);
    return check(tx as unknown as Q, PROVISIONAL_SEASON);
  });
}

describe('gate: a season in progress is provisional (established by this file, rolled back)', () => {
  it('is a genuine in-progress season with something for each contract to protect', async () => {
    const proof = await inRolledBackTransaction(async (tx) => {
      await establishProvisionalSeason(tx, PROVISIONAL_SEASON);
      const q = tx as unknown as Q;
      const [ladder] = await q<{ clubs: number; lastRank: number | null; lastPlaceClubs: number }[]>`
        SELECT count(*)::int AS clubs, max(ladder_rank)::int AS "lastRank",
               count(*) FILTER (WHERE ladder_rank = 4)::int AS "lastPlaceClubs"
          FROM club_seasons WHERE season = ${PROVISIONAL_SEASON}
      `;
      const [players] = await q<{ n: number }[]>`
        SELECT count(*)::int AS n FROM player_season_stats WHERE season = ${PROVISIONAL_SEASON}
      `;
      return {
        status: await seasonStatusViolations(q, PROVISIONAL_SEASON, FIXTURE_AS_AT),
        ladder,
        players: players.n,
      };
    });
    expect(proof.status.join(' | ')).toBe('');
    // Four clubs, one of them uniquely last: a wooden spoon would exist on a completed season.
    expect(proof.ladder).toEqual({ clubs: 4, lastRank: 4, lastPlaceClubs: 1 });
    // Eight player-season rows, each of which could carry a vote.
    expect(proof.players).toBe(8);
  });

  it('reports Brownlow as pending, never as zero', async () => {
    const found = await checkAfter(async () => undefined, brownlowPendingViolations);
    expect(found.join(' | ')).toBe('');
  });

  it('awards no premier and no wooden spoon', async () => {
    const found = await checkAfter(async () => undefined, honoursViolations);
    expect(found.join(' | ')).toBe('');
  });

  it('carries an explicit as-at date and is not completed', async () => {
    const found = await checkAfter(
      async () => undefined,
      (q, year) => seasonStatusViolations(q, year, FIXTURE_AS_AT),
    );
    expect(found.join(' | ')).toBe('');
  });

  it('leaves nothing behind: the fixture is rolled back', async () => {
    const [row] = await sql<{ seasons: number; matches: number; players: number }[]>`
      SELECT (SELECT count(*)::int FROM seasons WHERE year = ANY(${[PROVISIONAL_SEASON, LATER_SEASON]}::int[]))
               AS seasons,
             (SELECT count(*)::int FROM matches WHERE match_key LIKE ${`${FIXTURE_PREFIX}%`})
               AS matches,
             (SELECT count(*)::int FROM players WHERE slug LIKE ${`${FIXTURE_PREFIX}%`})
               AS players
    `;
    expect(row).toEqual({ seasons: 0, matches: 0, players: 0 });
  });

  // Non-vacuity: every contract above is shown able to fail on this same fixture.
  it('detects a zero vote, a settled status and a published Brownlow on a season in progress', async () => {
    // pss_brownlow_grain_ck already refuses a vote under a status other than `complete`, so a
    // zero vote is only writable together with a settled status: that is the lie to catch.
    const zeroPlayerVote = await checkAfter(
      (q, year) => q`
        UPDATE player_season_stats SET brownlow_votes = 0, brownlow_status = 'complete'
         WHERE season = ${year}`,
      brownlowPendingViolations,
    );
    expect(zeroPlayerVote).toContainEqual(expect.stringContaining('player_season_stats rows carry a vote total'));
    expect(zeroPlayerVote).toContainEqual(expect.stringContaining('status other than pending'));

    const zeroMatchVote = await checkAfter(
      (q, year) => q`
        UPDATE player_match_stats SET brownlow_votes = 0
         WHERE match_id IN (SELECT id FROM matches WHERE season = ${year})`,
      brownlowPendingViolations,
    );
    expect(zeroMatchVote).toContainEqual(expect.stringContaining('player_match_stats rows carry a vote'));

    const noMedalStatus = await checkAfter(
      (q, year) => q`UPDATE player_season_stats SET brownlow_status = 'not_applicable' WHERE season = ${year}`,
      brownlowPendingViolations,
    );
    expect(noMedalStatus).toContainEqual(expect.stringContaining('status other than pending'));

    const completeGrain = await checkAfter(
      (q, year) => q`
        UPDATE stat_availability SET coverage = 'complete', is_recorded = true
         WHERE season = ${year} AND stat_key = 'brownlow_season_total'`,
      brownlowPendingViolations,
    );
    expect(completeGrain).toContainEqual(expect.stringContaining('brownlow_season_total: coverage complete'));

    const noMedalGrain = await checkAfter(
      (q, year) => q`
        UPDATE stat_availability SET coverage = 'not_applicable'
         WHERE season = ${year} AND stat_key = 'brownlow_round_votes'`,
      brownlowPendingViolations,
    );
    expect(noMedalGrain).toContainEqual(expect.stringContaining('brownlow_round_votes: coverage not_applicable'));

    const publishedRow = await checkAfter(
      (q, year) => q`
        INSERT INTO brownlow_season_votes (season, player_id, votes)
        SELECT ${year}::smallint, player_id, 2 FROM player_season_stats WHERE season = ${year} LIMIT 1`,
      brownlowPendingViolations,
    );
    expect(publishedRow).toContainEqual(expect.stringContaining('brownlow_season_votes rows for an unawarded season'));
  });

  it('detects a premier and a wooden spoon on a season in progress', async () => {
    const premier = await checkAfter(
      (q, year) => q`UPDATE club_seasons SET is_premier = true WHERE season = ${year} AND ladder_rank = 1`,
      honoursViolations,
    );
    expect(premier).toContainEqual(expect.stringContaining('club_seasons rows are premier'));

    const spoon = await checkAfter(
      (q, year) => q`UPDATE club_seasons SET wooden_spoon = true WHERE season = ${year} AND ladder_rank = 4`,
      honoursViolations,
    );
    expect(spoon).toContainEqual(expect.stringContaining('club_seasons rows hold the wooden spoon'));

    const playerPremiership = await checkAfter(
      (q, year) => q`UPDATE player_season_stats SET is_premier = true WHERE season = ${year}`,
      honoursViolations,
    );
    expect(playerPremiership).toContainEqual(expect.stringContaining('player_season_stats rows record a premiership'));
  });

  it('detects a completed season and a missing as-at date', async () => {
    const completed = await checkAfter(
      (q, year) => q`UPDATE seasons SET status = 'complete', completed_at = data_through_date WHERE year = ${year}`,
      (q, year) => seasonStatusViolations(q, year, FIXTURE_AS_AT),
    );
    expect(completed).toContainEqual(expect.stringContaining('status is complete, not in_progress'));
    expect(completed).toContainEqual(expect.stringContaining('completed_at is'));

    const noAsAt = await checkAfter(
      (q, year) => q`UPDATE seasons SET data_through_date = NULL WHERE year = ${year}`,
      (q, year) => seasonStatusViolations(q, year, FIXTURE_AS_AT),
    );
    expect(noAsAt).toContainEqual(expect.stringContaining('data_through_date is null'));
  });
});

// ---------------------------------------------------------------------
// STRUCTURE — which seasons may be in progress
// ---------------------------------------------------------------------
/**
 * The invariant: at most one season is in progress, and it is the latest season. Empty means
 * it holds. Deliberately silent about whether any season is open: the 4 Nov snapshot has none
 * and the accepted rebuild has 2027, and both are correct.
 */
async function inProgressStructureViolations(q: Q): Promise<string[]> {
  const open = await q<{ year: number; latest: boolean }[]>`
    SELECT year::int AS year, year = (SELECT max(year) FROM seasons) AS latest
      FROM seasons WHERE status = 'in_progress' ORDER BY year
  `;
  const out: string[] = [];
  if (open.length > 1) out.push(`${open.length} seasons in progress: ${open.map((s) => s.year).join(', ')}`);
  for (const season of open) {
    if (!season.latest) out.push(`season ${season.year} is in progress but is not the latest season`);
  }
  return out;
}

describe('gate: season status structure', () => {
  it('has at most one season in progress, and it is the latest', async () => {
    // TST-9: a fixture season leaked by an interrupted committed-fixture suite would fail this
    // with a bare year; the file-level beforeAll names the leak first.
    expect((await inProgressStructureViolations(sql)).join(' | ')).toBe('');
  });

  it('detects a second season in progress and an in-progress season that is not the latest', async () => {
    const two = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await insertFixtureSeason(q, PROVISIONAL_SEASON, 'in_progress');
      await insertFixtureSeason(q, LATER_SEASON, 'in_progress');
      return inProgressStructureViolations(q);
    });
    // Two fixture seasons are open whatever the real table holds, so this holds on both bases.
    expect(two).toContainEqual(expect.stringContaining('seasons in progress'));
    expect(two).toContainEqual(expect.stringContaining(`season ${PROVISIONAL_SEASON} is in progress but is not the latest`));

    const notLatest = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await q`UPDATE seasons SET status = 'complete' WHERE status = 'in_progress'`;
      await insertFixtureSeason(q, PROVISIONAL_SEASON, 'in_progress');
      await insertFixtureSeason(q, LATER_SEASON, 'complete');
      return inProgressStructureViolations(q);
    });
    expect(notLatest).toEqual([`season ${PROVISIONAL_SEASON} is in progress but is not the latest season`]);
  });

  it('accepts exactly one season in progress when it is the latest, and none at all', async () => {
    // The positive controls, so the check above cannot be "always violating": normalise the real
    // table inside the rolled-back transaction, then add the one legal shape.
    const one = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await q`UPDATE seasons SET status = 'complete' WHERE status = 'in_progress'`;
      await insertFixtureSeason(q, PROVISIONAL_SEASON, 'in_progress');
      return inProgressStructureViolations(q);
    });
    expect(one.join(' | ')).toBe('');

    const none = await inRolledBackTransaction(async (tx) => {
      const q = tx as unknown as Q;
      await q`UPDATE seasons SET status = 'complete' WHERE status = 'in_progress'`;
      return inProgressStructureViolations(q);
    });
    expect(none.join(' | ')).toBe('');
  });
});
