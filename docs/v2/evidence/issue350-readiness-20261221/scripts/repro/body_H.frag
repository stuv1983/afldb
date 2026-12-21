/* rem350 H (added 21 Dec 2026, AFLDB-ISSUE-350 readiness): the G0c-POSITIVE shape. SIMULATION ONLY: the committed 2026 Preliminary Final
 * sample, moved to a 2027 ROUND 1 home-and-away match (round fields only; scores, players and statistics are the 2026 sample's), settled on a
 * DISPOSABLE copy after the opening. It is NOT a real 2027 result and NOT evidence of a production nightly. Unlike modes A/C/N it uses the REAL
 * tracked data/reference/source-families.json (round_vocabularies.afl_api_2027) and afl-api-identities.json (seasons.2027), not the harness's
 * cloned 2026 vocabulary, so the 2027 round table and comp-season identity are exercised as the nightly would. It settles the same unit twice
 * (H, then H2 under a new snapshot label) to show the second run writes no second match and no second season row. */
describe('rem350 H: simulated 2027 Round 1 home-and-away result after the opening (real 2027 vocabulary), settled twice', () => {
  it('H', async () => {
    expect(setupOk).toBe(true);
    const refDir = join(PROJECT_ROOT, 'data', 'reference');
    const realRegistry = parseSourceFamilyRegistry(JSON.parse(readFileSync(join(refDir, 'source-families.json'), 'utf8')));
    const identitiesJson = JSON.parse(readFileSync(join(refDir, 'afl-api-identities.json'), 'utf8'));
    const realIdentities = parseAflApiIdentities(identitiesJson);
    const real2027 = identitiesJson.seasons[String(FIXTURE_SEASON)] as { compSeasonId: number; providerId: string };
    const source = unitSource(({ fixture, roster }) => {
      const f = fixture as Record<string, any>; const r = roster as Record<string, any>;
      f.compSeason = { ...f.compSeason, id: real2027.compSeasonId, providerId: real2027.providerId, name: `${FIXTURE_SEASON} Toyota AFL Premiership`, currentRoundNumber: 1 };
      f.round = { ...f.round, providerId: `CD_R${FIXTURE_SEASON}01401`, abbreviation: 'Rd 1', name: 'Round 1', roundNumber: 1, byes: [] };
      if (f.metadata) { f.metadata = { ...f.metadata }; delete f.metadata.finals_match_label; }
      r.matchRoster.competitionId = real2027.providerId;
      if (Array.isArray(r.recentMatchScores) && r.recentMatchScores[0]) r.recentMatchScores[0].roundNumber = 1;
    });
    // The shared sample's SECOND player, CD_I500001, is synthetic and has no identity in any real database, so the completeness gate
    // (require_complete_source) rightly rolls the run back (first H run, 21 Dec: unresolvedIdentityPlayer 1). Bridge it exactly as the harness
    // bridges the first player (a synthetic players row plus an afl_api bootstrap identity and an afltables identity), on this DISPOSABLE copy.
    const [{ apiSrc }] = await sql<{ apiSrc: number }[]>`SELECT id::int AS "apiSrc" FROM sources WHERE key = 'afl_api'`;
    const [{ atSrc }] = await sql<{ atSrc: number }[]>`SELECT id::int AS "atSrc" FROM sources WHERE key = 'afltables'`;
    const [p2] = await sql<{ id: number }[]>`
      INSERT INTO players (legacy_player_id, display_name, sort_name, search_name, slug, given_name, surname)
      VALUES (-275009351, 'Second Player (rem350 H fixture)', 'Player (rem350 H fixture), Second', 'second player rem350 h fixture',
              'second-player-rem350-h-fixture', 'Second', 'Player-Rem350H')
      RETURNING id::int AS id`;
    await sql`INSERT INTO external_identities (source_id, external_id, status, candidate_count, match_method, player_id)
              VALUES (${apiSrc}, 'CD_I500001', 'unique', 1, 'afl_api_stat_vector_bootstrap', ${p2.id})`;
    await sql`INSERT INTO external_identities (source_id, external_id, status, candidate_count, match_method, player_id)
              VALUES (${atSrc}, 'players/Z/Rem350H-second-test.html', 'unique', 1, 'afltables_profile_url', ${p2.id})`;
    const counts = async () => {
      const [c] = await sql<Record<string, number>[]>`SELECT
        (SELECT count(*)::int FROM matches WHERE season = ${FIXTURE_SEASON}) AS matches,
        (SELECT count(*)::int FROM seasons WHERE year = ${FIXTURE_SEASON}) AS season_rows,
        (SELECT count(*)::int FROM club_seasons WHERE season = ${FIXTURE_SEASON}) AS club_seasons,
        (SELECT count(*)::int FROM matches WHERE season <> ${FIXTURE_SEASON}) AS other_matches,
        (SELECT count(*)::int FROM import_batches) AS batches`;
      return c;
    };
    const settle = async (label: string) => {
      const bundle = buildAflApiSettleBundle({ season: FIXTURE_SEASON, snapshotLabel: `${SNAPSHOT_LABEL}-${label}`, sources: [source], registry: realRegistry, identities: realIdentities });
      const before = await counts();
      let outcome: Record<string, unknown>;
      try {
        const r = await runSettleAflApi(sql, { bundle, registry: realRegistry, apply: true, autoApply: true, requireCompleteSource: true, inProgressSeasons: [FIXTURE_SEASON] });
        outcome = { applied: r.applied, rollbackReason: r.rollbackReason, halt: r.halt, canonicalApplyFailures: r.counters.canonicalApplyFailures,
          canonicalRowsInserted: r.counters.canonicalRowsInserted, canonicalRowsUpdated: r.counters.canonicalRowsUpdated,
          derivedRecomputeRuns: r.counters.derivedRecomputeRuns, completeness: r.sourceCompleteness?.status ?? null,
          completenessReasons: r.sourceCompleteness?.reasons ?? null, informational: r.sourceCompleteness?.informational ?? null,
          snapshotMatches: r.counters.snapshotMatches, snapshotPlayerMatchRows: r.counters.snapshotPlayerMatchRows,
          unresolvedIdentityMatch: r.counters.unresolvedIdentityMatch, unresolvedIdentityPlayer: r.counters.unresolvedIdentityPlayer,
          recordsDeferred: r.counters.recordsDeferred, dataIssuesOpened: r.counters.dataIssuesOpened };
      } catch (error) {
        const e = error as { message?: string; code?: string; constraint_name?: string };
        outcome = { threw: true, message: String(e.message ?? '').slice(0, 400), code: e.code, constraint: e.constraint_name };
      }
      const after = await counts();
      console.log(`[rem350] ${label}: ${JSON.stringify({ units: bundle.units.length, buildFailures: bundle.buildFailures.map((b) => String((b as any).reason ?? (b as any).message ?? JSON.stringify(b)).slice(0, 200)), ...outcome, before, after })}`);
    };
    await settle('H');
    const [m] = await sql<Record<string, unknown>[]>`SELECT m.id::int AS id, m.season, m.round_code, m.round_type::text AS round_type, m.round_number, m.is_final,
        m.home_club_id, m.away_club_id, m.attendance,
        (SELECT afldb_identity_for_season(c.organization_id, ${FIXTURE_SEASON}::smallint) FROM clubs c WHERE c.id = m.home_club_id) AS home_identity_2027,
        (SELECT legacy_club_hist FROM clubs WHERE id = m.home_club_id) AS home_hist, (SELECT legacy_club_hist FROM clubs WHERE id = m.away_club_id) AS away_hist
      FROM matches m WHERE m.season = ${FIXTURE_SEASON} ORDER BY m.id DESC LIMIT 1`;
    const [s] = await sql<Record<string, unknown>[]>`SELECT status::text AS status, match_count, club_count, last_loaded_round, first_match_date::text AS first_match_date FROM seasons WHERE year = ${FIXTURE_SEASON}`;
    const cs = await sql<Record<string, unknown>[]>`SELECT club_id, played, wins, losses, premiership_points, ladder_rank, wooden_spoon FROM club_seasons WHERE season = ${FIXTURE_SEASON} ORDER BY club_id`;
    const stats = m ? await sql<{ j: Record<string, unknown> }[]>`SELECT to_jsonb(p) AS j FROM player_match_stats p WHERE p.match_id = ${m.id as number}` : [];
    const nullVsZero: Record<string, { nulls: number; zeros: number }> = {};
    for (const { j } of stats) for (const [k, v] of Object.entries(j)) {
      if (v !== null && typeof v !== 'number') continue;
      const e = (nullVsZero[k] ??= { nulls: 0, zeros: 0 });
      if (v === null) e.nulls += 1; else if (v === 0) e.zeros += 1;
    }
    console.log(`[rem350] H-result: ${JSON.stringify({ match: m ?? null, season: s ?? null, clubSeasons: cs, playerRows: stats.length, nullVsZero })}`);
    await settle('H2');
  }, 900_000);
});
