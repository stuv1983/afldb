// deploy | ISSUE-388 P3 DEV read-only lookup of named route instances
'use strict';
// ISSUE-388 P3 (11 Dec 2026; R7-388-14): READ-ONLY lookup on afldb_dev in a READ ONLY transaction that asserts
// current_database() = 'afldb_dev'. Prints JSON only; never a DSN or a secret.
//   node dev-instances.cjs <repo-with-.env>
// Reports the named route instances the P3 captures need, from the same tables the pages read:
//   seasons (seasons.ts listSeasons/fetchSeason/getSeasonLadder), clubs (clubs.ts fetchClub), venues (venues.ts listVenues),
//   coaches (coaches.ts listCoaches/getCoachCareer/getCoachRecordAgainstOrganization), club_organizations (compare slugs),
//   and cold player slugs outside the prebuilt 500 (players.ts listMostViewedPlayers ordering, as the P2 tool).
// NULLs are counted with IS NULL and never coalesced to 0.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const [repo] = process.argv.slice(2);
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}

// src/lib/slugs.ts coachSlug(), copied verbatim in behaviour so the printed route path is the one the page redirects to.
function coachSlug(displayName) {
  return displayName
    .toLowerCase()
    .replace(/[/\\]/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// src/db/queries/brownlow-readiness.ts brownlowAcceptedSql(), constant internal SQL (a column name only, never request text).
function brownlowAccepted(season) {
  return `(
    NOT EXISTS (SELECT 1 FROM stat_availability av
      WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${season}
        AND av.coverage = 'not_applicable')
    AND (EXISTS (SELECT 1 FROM stat_availability av
      WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${season}
        AND av.coverage = 'complete')
      OR EXISTS (SELECT 1 FROM brownlow_season_authority ba
        WHERE ba.season = ${season} AND ba.published_revision IS NOT NULL))
  )`;
}

const CLUB_SLUGS = [
  'fitzroy', 'brisbane-lions', 'sydney', 'western-bulldogs', 'footscray',
  'kangaroos', 'university', 'south-melbourne', 'brisbane-bears', 'north-melbourne',
];
// Already requested on the P1b/P2/DEV-deploy captures (p2 instances.json cold, README r5, ADDENDUM item 4).
const USED = [
  'alan-ruthven-174', 'david-mcmahon-3538', 'george-bell-4869', 'jim-thoms-7199', 'maurie-sheahan-9360',
  'alex-witherden-359', 'maurie-sheahan-9360', 'don-gross-3851', 'chris-dawes-2756', 'percy-scown-10426',
  'ryan-schoenmakers-11592', 'tom-morrow-12622', 'george-bell-4869', 'orazio-fantasia-10131',
  'oscar-allen-10138', 'steven-lawrence-12092', 'jim-thoms-7199',
];

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const out = await sql.begin('read only', async (tx) => {
      const [{ db }] = await tx`SELECT current_database() AS db`;
      if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);

      // ---- Seasons ------------------------------------------------------------------------------------------------
      const [s1964] = await tx`
        SELECT year, league, status, is_complete, match_count, club_count FROM seasons WHERE year = 1964`;
      const clubs1964 = await tx`
        SELECT c.id AS club_id, c.name AS row_name, c.slug, cs.ladder_rank, cs.played
          FROM club_seasons cs JOIN clubs c ON c.id = cs.club_id
         WHERE cs.season = 1964 ORDER BY cs.ladder_rank NULLS LAST, c.name`;
      const hist = (re) => clubs1964.filter((r) => re.test(r.row_name) || re.test(r.slug));
      const names1964 = {
        footscray: hist(/footscray/i), south_melbourne: hist(/south melbourne|south-melbourne/i),
        fitzroy: hist(/fitzroy/i),
        bulldogs_or_swans: hist(/bulldog|sydney|swans/i),
      };

      const pre1924 = await tx`
        SELECT s.year, s.league, s.status,
               l.rows AS ladder_rows, l.null_rank, l.null_pct, l.null_pts, l.null_finals,
               p.rows AS pss_rows, p.null_goals, p.null_kicks, p.null_marks, p.null_handballs, p.null_disposals, p.null_tackles,
               mm.rows AS match_rows, mm.null_att,
               b.accepted_rows AS brownlow_accepted_rows
          FROM seasons s
          LEFT JOIN LATERAL (
            SELECT count(*)::int AS rows,
                   count(*) FILTER (WHERE cs.ladder_rank IS NULL)::int AS null_rank,
                   count(*) FILTER (WHERE cs.percentage IS NULL)::int AS null_pct,
                   count(*) FILTER (WHERE cs.premiership_points IS NULL)::int AS null_pts,
                   count(*) FILTER (WHERE cs.finals_played IS NULL)::int AS null_finals
              FROM club_seasons cs WHERE cs.season = s.year) l ON true
          LEFT JOIN LATERAL (
            SELECT count(*)::int AS rows,
                   count(*) FILTER (WHERE ps.goals IS NULL)::int AS null_goals,
                   count(*) FILTER (WHERE ps.kicks IS NULL)::int AS null_kicks,
                   count(*) FILTER (WHERE ps.marks IS NULL)::int AS null_marks,
                   count(*) FILTER (WHERE ps.handballs IS NULL)::int AS null_handballs,
                   count(*) FILTER (WHERE ps.disposals IS NULL)::int AS null_disposals,
                   count(*) FILTER (WHERE ps.tackles IS NULL)::int AS null_tackles
              FROM player_season_stats ps WHERE ps.season = s.year) p ON true
          LEFT JOIN LATERAL (
            SELECT count(*)::int AS rows, count(*) FILTER (WHERE m.attendance IS NULL)::int AS null_att
              FROM matches m WHERE m.season = s.year) mm ON true
          LEFT JOIN LATERAL (
            SELECT count(*)::int AS accepted_rows FROM brownlow_season_votes bv
             WHERE bv.season = s.year AND ${tx.unsafe(brownlowAccepted('bv.season'))}) b ON true
         WHERE s.year < 1924 ORDER BY s.year`;
      const preScore = (r) => r.null_rank + r.null_pct + r.null_pts + r.null_finals
        + r.null_goals + r.null_kicks + r.null_marks + r.null_handballs + r.null_disposals + r.null_tackles;
      const preEligible = pre1924.filter((r) => r.brownlow_accepted_rows === 0 && r.ladder_rows > 0 && r.pss_rows > 0);
      const prePick = [...preEligible].sort((a, b) => preScore(b) - preScore(a) || b.year - a.year)[0] ?? null;

      const inProgress = await tx`
        SELECT year, league, status, is_complete, data_through_date, last_loaded_round, match_count, club_count
          FROM seasons WHERE status <> 'complete' OR is_complete = false ORDER BY year`;
      const seasonStatusCounts = await tx`
        SELECT status, count(*)::int AS seasons, min(year)::int AS first_year, max(year)::int AS last_year
          FROM seasons GROUP BY status ORDER BY status`;

      // seasons.match_count / club_count are nullable columns the /seasons index and the season header read directly.
      const [seasonNulls] = await tx`
        SELECT count(*)::int AS seasons,
               count(*) FILTER (WHERE match_count IS NULL)::int AS match_count_null,
               count(*) FILTER (WHERE club_count IS NULL)::int AS club_count_null,
               min(year) FILTER (WHERE match_count IS NULL)::int AS first_match_count_null_year,
               max(year) FILTER (WHERE match_count IS NULL)::int AS last_match_count_null_year
          FROM seasons`;

      const kangaroos = await tx`
        SELECT cs.season, c.id AS club_id, c.name AS row_name, c.slug, cs.ladder_rank, cs.played, cs.is_premier
          FROM club_seasons cs JOIN clubs c ON c.id = cs.club_id
         WHERE cs.season BETWEEN 1999 AND 2007 AND (c.name ILIKE '%kangaroo%' OR c.slug = 'kangaroos')
         ORDER BY cs.season`;
      const kangarooSeasonsAll = await tx`
        SELECT min(cs.season)::int AS first_season, max(cs.season)::int AS last_season, count(*)::int AS seasons
          FROM club_seasons cs JOIN clubs c ON c.id = cs.club_id WHERE c.slug = 'kangaroos'`;

      // ---- Clubs --------------------------------------------------------------------------------------------------
      const clubRows = await tx`
        SELECT c.id, c.slug, c.name, c.first_season, c.last_season, c.current_identity_id, ci.slug AS current_identity_slug,
               c.succession::text AS succession, c.is_current_afl_club, c.organization_id,
               o.slug AS organization_slug, o.name AS organization_name,
               succ.relation AS successor_relation, succ.slug AS successor_slug, succ.effective_season AS successor_season
          FROM clubs c
          JOIN clubs ci ON ci.id = c.current_identity_id
          LEFT JOIN club_organizations o ON o.id = c.organization_id
          LEFT JOIN LATERAL (
            SELECT r.relation::text AS relation, t.slug, r.effective_season
              FROM club_organization_relations r LEFT JOIN club_organizations t ON t.id = r.to_organization_id
             WHERE r.from_organization_id = c.organization_id
             ORDER BY r.effective_season, r.relation LIMIT 1) succ ON true
         ORDER BY c.id`;
      const clubSlugReport = CLUB_SLUGS.map((slug) => {
        const row = clubRows.find((r) => r.slug === slug) ?? null;
        return row ? { requested: slug, exists: true, ...row, route: `/clubs/${slug}` } : { requested: slug, exists: false };
      });
      const orgs = await tx`
        SELECT id, slug, name, first_season, last_season, is_active FROM club_organizations ORDER BY is_active DESC, name`;

      // ---- Venues -------------------------------------------------------------------------------------------------
      const venues = await tx`
        SELECT v.id, v.slug, v.canonical_name, v.state, v.first_season, v.last_season,
               count(m.id)::int AS matches,
               min(m.season)::int AS first_match_year, max(m.season)::int AS last_match_year,
               count(m.id) FILTER (WHERE m.attendance IS NULL)::int AS attendance_null,
               count(m.attendance)::int AS attendance_recorded
          FROM venues v LEFT JOIN matches m ON m.venue_id = v.id
         GROUP BY v.id ORDER BY matches DESC, v.canonical_name`;
      const spanOf = (v) => (v.first_match_year === null ? -1 : v.last_match_year - v.first_match_year);
      const venueLong = [...venues].filter((v) => v.matches >= 500).sort((a, b) => spanOf(b) - spanOf(a) || b.matches - a.matches).slice(0, 5);
      const venueShort = venues.filter((v) => v.matches >= 5 && v.matches <= 30 && spanOf(v) <= 1)
        .sort((a, b) => b.matches - a.matches).slice(0, 5);
      const venueNullAtt = venues.filter((v) => v.matches <= 500 && v.attendance_null >= 5 && v.attendance_recorded >= 5)
        .sort((a, b) => Math.min(b.attendance_null, b.attendance_recorded) - Math.min(a.attendance_null, a.attendance_recorded)
          || b.matches - a.matches).slice(0, 5);
      const slugRe = /^[a-z0-9-]{1,80}$/;
      const addRoute = (v) => ({ ...v, route: `/venues/${v.slug}`, slug_parses: slugRe.test(v.slug) });
      const venueTotals = {
        venues: venues.length, max_matches: Math.max(...venues.map((v) => v.matches)),
        with_matches_ge_10000: venues.filter((v) => v.matches >= 10000).length,
      };
      const [{ n: venueQmiss }] = await tx`SELECT count(*)::int AS n FROM venues WHERE canonical_name ILIKE ${'%zzzzqx%'}`;

      // ---- Coaches ------------------------------------------------------------------------------------------------
      const coachRows = await tx`
        SELECT c.id, c.display_name, c.player_id,
               count(mc.match_id)::int AS games,
               count(DISTINCT mc.club_id)::int AS club_rows,
               count(DISTINCT cl.organization_id)::int AS organizations,
               min(m.season)::int AS first_season, max(m.season)::int AS last_season
          FROM coaches c
          LEFT JOIN match_coaches mc ON mc.coach_id = c.id
          LEFT JOIN matches m ON m.id = mc.match_id
          LEFT JOIN clubs cl ON cl.id = mc.club_id
         GROUP BY c.id, c.display_name, c.player_id`;
      const withRoute = (c) => ({ ...c, route: `/coaches/${coachSlug(c.display_name)}-${c.id}` });
      const multiClub = [...coachRows].filter((c) => c.organizations >= 3)
        .sort((a, b) => b.organizations - a.organizations || b.games - a.games).slice(0, 5).map(withRoute);
      const zeroGames = coachRows.filter((c) => c.games === 0).sort((a, b) => a.id - b.id);
      const coachTotals = {
        coaches: coachRows.length, zero_games: zeroGames.length,
        max_organizations: Math.max(...coachRows.map((c) => c.organizations)),
      };

      // Opponent organisations for the top multi-club coach, in the form resolveCoachOpponentSelection parses
      // (an ORGANISATION slug via parseSlug -> club_organizations.slug).
      let opponent = null;
      if (multiClub.length) {
        const coach = multiClub[0];
        const opp = await tx`
          SELECT o.slug AS organization_slug, o.name AS organization_name, count(*)::int AS games
            FROM match_coaches mc
            JOIN matches m ON m.id = mc.match_id
            JOIN clubs oc ON oc.id = (CASE WHEN mc.club_id = m.home_club_id THEN m.away_club_id ELSE m.home_club_id END)
            JOIN club_organizations o ON o.id = oc.organization_id
           WHERE mc.coach_id = ${coach.id}
           GROUP BY o.slug, o.name ORDER BY games DESC, o.slug`;
        const metSlugs = new Set(opp.map((r) => r.organization_slug));
        const zeroMeeting = orgs.filter((o) => !metSlugs.has(o.slug)).slice(0, 3);
        const [{ n: bogusExists }] = await tx`SELECT count(*)::int AS n FROM club_organizations WHERE slug = 'not-a-club-zz'`;
        opponent = {
          coach: coach.route,
          valid_with_meetings: opp.slice(0, 3).map((r) => ({ ...r, url: `${coach.route}?opponent=${r.organization_slug}` })),
          valid_zero_meetings: zeroMeeting.map((o) => ({ organization_slug: o.slug, url: `${coach.route}?opponent=${o.slug}` })),
          invalid_parses_but_unknown: { url: `${coach.route}?opponent=not-a-club-zz`, organization_rows_with_that_slug: bogusExists },
          invalid_fails_parseSlug: { url: `${coach.route}?opponent=Not%20A%20Club!`, note: 'parseSlug rejects spaces and punctuation' },
        };
      }

      // ---- Compare ------------------------------------------------------------------------------------------------
      const clubPairs = await tx`
        SELECT oa.slug AS club1, ob.slug AS club2, count(*)::int AS meetings
          FROM matches m
          JOIN clubs ha ON ha.id = m.home_club_id JOIN clubs aa ON aa.id = m.away_club_id
          JOIN club_organizations oa ON oa.id = ha.organization_id
          JOIN club_organizations ob ON ob.id = aa.organization_id
         WHERE oa.id < ob.id
         GROUP BY oa.slug, ob.slug ORDER BY meetings DESC, club1, club2 LIMIT 5`;
      const [{ n: bogusOrg }] = await tx`SELECT count(*)::int AS n FROM club_organizations WHERE slug = 'not-a-club-zz'`;
      const cp = clubPairs[0] ?? null;
      const compareClubs = cp && {
        top_pairs: clubPairs,
        valid: `/clubs/compare?club1=${cp.club1}&club2=${cp.club2}`,
        same_subject: `/clubs/compare?club1=${cp.club1}&club2=${cp.club1}`,
        invalid: `/clubs/compare?club1=${cp.club1}&club2=not-a-club-zz`,
        invalid_organization_rows_with_that_slug: bogusOrg,
        half_pair_unselected: `/clubs/compare?club1=${cp.club1}`,
        landing: '/clubs/compare',
        params: ['club1', 'club2', 'matchType (all|home-and-away|finals)', 'era (decade first season)', 'page'],
      };

      const coachPairs = await tx`
        SELECT ma.coach_id AS a_id, ca.display_name AS a_name, mb.coach_id AS b_id, cb.display_name AS b_name, count(*)::int AS meetings
          FROM match_coaches ma
          JOIN match_coaches mb ON mb.match_id = ma.match_id AND mb.club_id <> ma.club_id AND ma.coach_id < mb.coach_id
          JOIN coaches ca ON ca.id = ma.coach_id JOIN coaches cb ON cb.id = mb.coach_id
         GROUP BY ma.coach_id, ca.display_name, mb.coach_id, cb.display_name
         ORDER BY meetings DESC, a_id, b_id LIMIT 5`;
      const [{ n: bigCoach }] = await tx`SELECT count(*)::int AS n FROM coaches WHERE id = 2147483647`;
      const kp = coachPairs[0] ?? null;
      const compareCoaches = kp && {
        top_pairs: coachPairs,
        valid: `/coaches/compare?a=${kp.a_id}&b=${kp.b_id}`,
        same_subject: `/coaches/compare?a=${kp.a_id}&b=${kp.a_id}`,
        invalid: `/coaches/compare?a=${kp.a_id}&b=2147483647`,
        invalid_coach_rows_with_id_2147483647: bigCoach,
        half_pair_unselected: `/coaches/compare?a=${kp.a_id}`,
        landing: '/coaches/compare',
        params: ['a (coach id, 1..2147483647)', 'b (coach id)'],
      };

      // ---- Filters / redirects / empty results (code-derived; counts justify the empties) -----------------------------
      const [{ n: seasonsEmptyA }] = await tx`SELECT count(*)::int AS n FROM seasons WHERE league = 'AFL' AND year <= 1950`;
      const [{ n: seasonsEmptyB }] = await tx`
        SELECT count(*)::int AS n FROM seasons WHERE status = 'in_progress' AND year <= 1950`;
      const [{ n: seasonsAll }] = await tx`SELECT count(*)::int AS n FROM seasons`;
      const [{ n: seasonsFrom1990 }] = await tx`SELECT count(*)::int AS n FROM seasons WHERE year >= 1990`;
      const emptyFilters = {
        seasons: {
          legacy_from_redirect: {
            request: '/seasons?from=1990', target: '/seasons?year_min=1990', basis: 'src/app/seasons/page.tsx:37-53 (redirect())',
            seasons_at_target: seasonsFrom1990, seasons_total: seasonsAll,
          },
          empty: '/seasons?league=AFL&year_max=1950',
          empty_matching_seasons: seasonsEmptyA,
          basis: 'seasons.league CHECK IN (VFL, AFL); AFL began 1990 (migration 002); year_max field key per table-filters.ts:105',
          empty_alt_status_before_1950: { url: '/seasons?status=in_progress&year_max=1950', matching: seasonsEmptyB },
        },
        venues: {
          empty: '/venues?q=zzzzqx', empty_matching_venues: venueQmiss,
          empty_alt: '/venues?matches_min=10000', venues_with_matches_ge_10000: venueTotals.with_matches_ge_10000,
          basis: 'venueFilterFields q text + matches range (list-filters.ts:126-140)',
        },
        coaches: { empty: null, basis: 'CoachesPage() takes no searchParams and listCoaches() takes no filter (coaches/page.tsx:22-23)' },
        clubs: { empty: null, basis: 'ClubsPage() takes no searchParams and listClubs() is called with no filter (clubs/page.tsx:19-21)' },
      };

      // ---- Cold players (P2 ranking) ----------------------------------------------------------------------------------
      const cold = await tx`
        WITH ranked AS (
          SELECT p.id, p.slug, c.games, c.brownlow_votes,
                 row_number() OVER (ORDER BY c.games DESC, c.brownlow_votes DESC) AS rn
            FROM players p JOIN player_career_stats c ON c.player_id = p.id)
        SELECT slug || '-' || id AS route_slug, rn::int AS rn, games, brownlow_votes FROM ranked
         WHERE rn > 2000 AND (slug || '-' || id) NOT IN ${tx(USED)}
         ORDER BY rn LIMIT 12`;

      return {
        db,
        season_1964: { season: s1964 ?? null, route: '/seasons/1964', clubs: clubs1964, historical_names: names1964 },
        pre1924: {
          rule: 'brownlow accepted rows = 0, ladder rows > 0, player_season_stats rows > 0; max total null cells, then latest year',
          pick: prePick && { ...prePick, route: `/seasons/${prePick.year}`, null_cells_total: preScore(prePick) },
          all: pre1924.map((r) => ({ ...r, null_cells_total: preScore(r) })),
        },
        in_progress: { seasons: inProgress, status_counts: seasonStatusCounts },
        seasons_nullable_counts: seasonNulls,
        kangaroos_1999_2007: { rows: kangaroos, club_slug_seasons: kangarooSeasonsAll[0], pick: kangaroos[0] ? { ...kangaroos[0], route: `/seasons/${kangaroos[0].season}` } : null },
        clubs: { requested: clubSlugReport, all_club_rows: clubRows.map((r) => ({ id: r.id, slug: r.slug, name: r.name, first_season: r.first_season, last_season: r.last_season, succession: r.succession, current_identity_slug: r.current_identity_slug, organization_slug: r.organization_slug })), organizations: orgs },
        venues: {
          totals: venueTotals,
          long_history: venueLong.map(addRoute),
          short_history: venueShort.map(addRoute),
          null_attendance: venueNullAtt.map(addRoute),
        },
        coaches: { totals: coachTotals, multi_club: multiClub, zero_games: zeroGames.slice(0, 5).map(withRoute), opponent },
        compare: { clubs: compareClubs, coaches: compareCoaches },
        filters: emptyFilters,
        cold,
      };
    });
    console.log(JSON.stringify({ at: new Date().toISOString(), ...out }, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
