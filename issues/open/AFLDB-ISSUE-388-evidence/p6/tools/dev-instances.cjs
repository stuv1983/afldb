// deploy | ISSUE-388 P6 DEV read-only lookup of route instances
'use strict';
// ISSUE-388 P6 (15 Dec 2026): READ-ONLY, DB-ONLY lookup on afldb_dev in one READ ONLY transaction that asserts
// current_database() = 'afldb_dev'. Prints JSON only; never a DSN or a secret. NO HTTP request of any kind (plan section 11).
//   ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100 \
//     'PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH node - /home/arm/projects/afldb' < dev-instances.cjs > p6/instances.json
// Looks up and PROVES the P6 route instances (plan section 6): /aflw and its nine children, /about, /privacy and the
// not-found routes. The SQL mirrors the page queries of src/db/queries/aflw.ts (parameterised; this tool never imports
// from src/). NULLs are counted with IS NULL, never coalesced to 0 (an empty AFLW scoring cell IS a real 0, docs/aflw.md).
//
// Output keys: instances (route | instance | purpose | justification, as P5), p6_routes (the machine-readable list
// routes.cjs builds the `p6` group from: name, path, pageId, expect, states, widths, proof, ...), plus the lookups.
// Cold men's player slugs: continues the P5 ordering after every slug used in P1-P5; 16 assigned under cold_assignment.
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

// src/lib/site-settings.ts fromStore()
const fromStore = (v) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return v; } };
// P1b/P2/P3/P4/P5 captured slugs: the P5 tool's USED list plus the eight P5 cold slugs (p5/instances.json cold_assignment).
const USED = ['alan-ruthven-174', 'david-mcmahon-3538', 'alex-witherden-359', 'maurie-sheahan-9360', 'don-gross-3851',
  'chris-dawes-2756', 'percy-scown-10426', 'ryan-schoenmakers-11592', 'tom-morrow-12622', 'george-bell-4869',
  'orazio-fantasia-10131', 'oscar-allen-10138', 'steven-lawrence-12092', 'jim-thoms-7199', 'tom-de-koning-12518',
  'beau-waters-1063', 'arthur-edwards-783', 'doug-williams-3974', 'dick-abikhair-3726', 'mark-seaby-9132',
  'mark-hutchings-9091', 'joe-poulter-7380', 'xavier-ellis-13240', 'norm-cockram-10031', 'lee-spurr-8461',
  'ernie-walton-4247', 'lachlan-murphy-8371', 'haydn-bunton-5744', 'darrel-baldock-3311', 'fred-goldsmith-4568',
  'jock-cordner-7275', 'paul-harrison-10297', 'john-chick-7481', 'rod-vernon-11192', 'chris-yarran-2814',
  'kevin-mcmahon-8258', 'leo-ryan-8605', 'daniel-pratt-3248',
  // P5 cold slugs (rn 2037-2044)
  'bruce-reid-2407', 'beau-mccreery-1060', 'esava-ratugolea-4255', 'bailey-banfield-938', 'jack-bennett-6136',
  'ben-mckay-1114', 'fred-bamford-4519', 'lachlan-keeffe-8368'];
const COLD_ROLES = ['cand site-design-check', 'fr (E1-early, S4a)', 'sd (E1-early, S4a)', 'ca (E1-early, S4a)', 'S6b deploy',
  'E8 DEV', 'live-switch fr', 'restore fr', 'live-switch sd', 'restore sd', 'live-switch ca', 'restore ca',
  'spare 1', 'spare 2', 'spare 3', 'spare 4'];

// Capture widths (plan E3): four widths for every instance, plus 760 and 761 where a table, filter form or search field exists.
const W_STD = [1440, 834, 390, 360];
const W_WIDE = [1440, 834, 761, 760, 390, 360];

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {}, connection: { default_transaction_read_only: 'on' } });
  try {
    const out = await sql.begin('read only', async (tx) => {
      await tx`SET LOCAL statement_timeout = '120s'`;
      const [{ db, ro }] = await tx`SELECT current_database() AS db, current_setting('transaction_read_only') AS ro`;
      if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
      if (ro !== 'on') throw new Error('refuse: transaction is not read only');
      const [{ dro }] = await tx`SELECT current_setting('default_transaction_read_only') AS dro`;
      const R = {};
      const I = []; // route | instance | purpose | justification (P5 shape)
      const P = []; // machine-readable route entries routes.cjs builds the p6 group from
      const missing = [];
      /** One instance: `wide` = a table, filter form or search field exists (adds 760 and 761). */
      const inst = (e) => {
        const o = { name: e.name, path: e.path, pageId: e.pageId ?? null, expect: e.expect ?? 200 };
        if (e.expectAny) o.expectAny = e.expectAny;
        if (e.location) o.location = e.location;
        if (e.noCapture) o.noCapture = true;
        if (e.absentPageId) o.absentPageId = e.absentPageId;
        if (e.seo) o.seo = e.seo;
        o.widths = e.noCapture ? undefined : (e.wide ? W_WIDE : W_STD);
        if (!o.widths) delete o.widths;
        o.states = e.states;
        o.proof = e.proof;
        P.push(o);
        I.push({ route: e.route, instance: e.path, purpose: e.states.join(', '), justification: JSON.stringify(e.proof) });
        return o;
      };
      const n = async (q, params = []) => (await tx.unsafe(`SELECT count(*)::int AS n FROM ${q}`, params))[0].n;

      // ---- Grid Solver audience (S7 method, R22-388-17) ------------------------------------------------------------------
      const aud = await tx`SELECT value, updated_at FROM site_settings WHERE key = 'grid_solver.audience'`;
      const decoded = aud.length ? fromStore(aud[0].value) : null;
      R.grid_audience = { rows: aud.length, decoded, effective_is_public: decoded === 'public', updated_at: aud[0]?.updated_at ?? null };

      // ---- AFLW overview and settings the /aflw home reads -----------------------------------------------------------------
      const [ov] = await tx`SELECT (SELECT count(*) FROM aflw.seasons)::int AS seasons, (SELECT count(*) FROM aflw.clubs)::int AS clubs,
          (SELECT count(*) FROM aflw.players)::int AS players, (SELECT count(*) FROM aflw.matches)::int AS matches,
          (SELECT count(*) FROM aflw.player_match_stats)::int AS player_match_rows, (SELECT count(*) FROM aflw.scoring_events)::int AS scoring_events,
          (SELECT count(*) FROM aflw.venues)::int AS venues, (SELECT min(match_date)::text FROM aflw.matches) AS first_date,
          (SELECT max(match_date)::text FROM aflw.matches) AS last_date`;
      const setRows = await tx`SELECT key, value FROM site_settings WHERE key IN ('home.aflw_leaders', 'search.placeholders_aflw',
          'search.placeholder_interval', 'search.placeholder_animation')`;
      const settings = Object.fromEntries(setRows.map((r) => [r.key, fromStore(r.value)]));
      R.aflw_overview = ov;
      R.aflw_home_settings = { rows: setRows.length, ...settings };
      const recent = await tx`SELECT match_key, season_key, match_date::text AS d FROM aflw.matches ORDER BY match_date DESC, match_key DESC LIMIT 8`;
      inst({ name: 'aflw-home', route: '/aflw', path: '/aflw', pageId: 'aflw-home', wide: true, states: ['historical', 'in-progress-content', 'search-field'],
        proof: { isr_seconds: 3600, ...ov, recent_matches_rows: recent.length, newest_match: recent[0]?.d ?? null,
          leaders_category: settings['home.aflw_leaders'] ?? 'default (goals)', placeholders_aflw: settings['search.placeholders_aflw'] ?? null,
          note: 'ISR 3600; "From the vault" is a random draw (normaliser R5); in-progress 2026 content may change between builds' } });

      // ---- seasons --------------------------------------------------------------------------------------------------------
      const seasons = await tx`SELECT s.season_key, s.ordinal, s.calendar_year, s.display_label, s.status, s.is_complete, s.has_grand_final,
          s.premier_team_code, s.fixture_count, s.played_count, s.ladder_group_count, s.player_count, s.club_count,
          s.first_fixture_date IS NULL AS first_null, s.last_fixture_date IS NULL AS last_null,
          (SELECT count(*)::int FROM aflw.fixtures f WHERE f.season_key = s.season_key AND f.fixture_status = 'cancelled') AS cancelled,
          (SELECT count(*)::int FROM aflw.fixtures f WHERE f.season_key = s.season_key AND f.fixture_status = 'scheduled') AS scheduled,
          (SELECT count(*)::int FROM aflw.fixtures f WHERE f.season_key = s.season_key AND f.fixture_status = 'played') AS played_fixtures,
          (SELECT count(*)::int FROM aflw.fixtures f WHERE f.season_key = s.season_key AND f.fixture_status <> 'played' AND (f.home_score IS NOT NULL OR f.away_score IS NOT NULL)) AS unplayed_with_score,
          (SELECT count(*)::int FROM aflw.matches m WHERE m.season_key = s.season_key) AS matches,
          (SELECT count(*)::int FROM aflw.matches m WHERE m.season_key = s.season_key AND m.round_type = 'grand_final') AS grand_finals
        FROM aflw.seasons s ORDER BY s.ordinal`;
      const byKey = new Map(seasons.map((s) => [s.season_key, s]));
      R.seasons = seasons.map((s) => ({ key: s.season_key, ordinal: s.ordinal, year: s.calendar_year, label: s.display_label, status: s.status,
        premier: s.premier_team_code, fixtures: s.fixture_count, played: s.played_count, cancelled: s.cancelled, scheduled: s.scheduled }));
      const ladderProof = async (key) => {
        const rows = await tx`SELECT conference, count(*)::int AS clubs FROM aflw.ladders WHERE season_key = ${key} GROUP BY conference ORDER BY conference`;
        return Object.fromEntries(rows.map((r) => [r.conference === '' ? '(none)' : r.conference, r.clubs]));
      };
      const seasonProof = async (key) => {
        const s = byKey.get(key);
        if (!s) { missing.push(`season ${key}`); return null; }
        return { season_key: s.season_key, label: s.display_label, ordinal: s.ordinal, calendar_year: s.calendar_year, status: s.status,
          is_complete: s.is_complete, has_grand_final: s.has_grand_final, premier_team_code: s.premier_team_code,
          fixtures: s.fixture_count, played_count: s.played_count, fixtures_cancelled: s.cancelled, fixtures_scheduled: s.scheduled,
          unplayed_fixtures_with_a_score: s.unplayed_with_score, matches: s.matches, grand_final_matches: s.grand_finals,
          ladder_clubs_by_conference: await ladderProof(key), players: s.player_count, clubs: s.club_count };
      };
      const seasonList = [
        ['aflw-season-2017', '2017', ['historical', 'first-season'], 'AFLW inaugural season'],
        ['aflw-season-2022-season-six', '2022', ['historical', 'cancelled-fixtures', 'two-seasons-in-calendar-2022'], 'Season Six (key 2022): two cancelled fixtures, complete'],
        ['aflw-season-7-season-seven', '7', ['historical', 'two-seasons-in-calendar-2022', 'four-new-clubs'], 'Season Seven (key 7): second 2022 season'],
        ['aflw-season-2020', '2020', ['historical', 'conferences-a-b', 'no-premier'], '2020: conferences A and B, no premier'],
        ['aflw-season-2026', '2026', ['in-progress', 'scheduled-fixtures', 'no-premier-yet'], '2026 in progress: scheduled fixtures']];
      const sixCancelled = await tx`SELECT match_key, round_code, home_team_code, away_team_code, fixture_status FROM aflw.fixtures
          WHERE season_key = '2022' AND fixture_status = 'cancelled' ORDER BY match_key`;
      for (const [name, key, states, purpose] of seasonList) {
        const proof = await seasonProof(key);
        if (!proof) continue;
        if (key === '2022') proof.cancelled_fixtures = sixCancelled;
        inst({ name, route: '/aflw/seasons/[key]', path: `/aflw/seasons/${encodeURIComponent(key)}`, pageId: 'aflw-season', wide: true, states, proof: { purpose, ...proof } });
      }
      const s2 = byKey.get('2022'), s7 = byKey.get('7'), s20 = byKey.get('2020'), s26 = byKey.get('2026');
      R.season_checks = {
        season_six_cancelled_is_2: s2 ? s2.cancelled === 2 && s2.fixture_count - s2.played_count === 2 : false,
        season_six_and_seven_share_calendar_year_2022: !!s2 && !!s7 && s2.calendar_year === 2022 && s7.calendar_year === 2022,
        y2020_two_conferences_no_premier: !!s20 && s20.ladder_group_count === 2 && s20.premier_team_code === null && s20.has_grand_final === false,
        y2026_in_progress_with_scheduled: !!s26 && s26.status === 'in_progress' && s26.scheduled > 0 && s26.premier_team_code === null };
      for (const [k, v] of Object.entries(R.season_checks)) if (!v) missing.push(`season check ${k}`);

      // season detail, filtered and empty match filter (page filter keys: club, type, margin_min/max, round_min/max)
      const kanFinals = await n(`aflw.matches m WHERE m.season_key = $1 AND (m.home_team_code = $2 OR m.away_team_code = $2) AND m.is_final`, ['2025', 'kan']);
      const margin300 = await n(`aflw.matches m WHERE m.season_key = $1 AND m.margin >= $2`, ['2025', 300]);
      inst({ name: 'aflw-season-2025-filtered', route: '/aflw/seasons/[key]', path: '/aflw/seasons/2025?club=kan&type=finals', pageId: 'aflw-season', wide: true,
        seo: { robots: 'noindex' }, states: ['filtered'], proof: { season_key: '2025', club: 'kan', finals_matches_for_club: kanFinals } });
      inst({ name: 'aflw-season-2025-empty', route: '/aflw/seasons/[key]', path: '/aflw/seasons/2025?margin_min=300', pageId: 'aflw-season', wide: true,
        seo: { robots: 'noindex' }, states: ['empty'], proof: { season_key: '2025', matches_with_margin_ge_300: margin300 } });
      if (kanFinals === 0) missing.push('2025 kan finals');
      if (margin300 !== 0) missing.push('empty season filter (margin >= 300 is not empty)');

      // ---- seasons index -------------------------------------------------------------------------------------------------------
      const n2022 = await n(`aflw.seasons s WHERE s.calendar_year = $1`, [2022]);
      const nIn = await n(`aflw.seasons s WHERE s.status = $1`, ['in_progress']);
      const nYear2100 = await n(`aflw.seasons s WHERE s.calendar_year >= $1`, [2100]);
      inst({ name: 'aflw-seasons', route: '/aflw/seasons', path: '/aflw/seasons', pageId: 'aflw-seasons', wide: true, states: ['default'], proof: { seasons: seasons.length } });
      inst({ name: 'aflw-seasons-2022-both', route: '/aflw/seasons', path: '/aflw/seasons?year_min=2022&year_max=2022', pageId: 'aflw-seasons', wide: true,
        states: ['filtered', 'two-seasons-in-one-year'], proof: { seasons_in_calendar_2022: n2022, in_progress_seasons: nIn } });
      inst({ name: 'aflw-seasons-empty', route: '/aflw/seasons', path: '/aflw/seasons?year_min=2100', pageId: 'aflw-seasons', wide: true,
        states: ['empty'], proof: { seasons_with_year_ge_2100: nYear2100 } });
      inst({ name: 'aflw-seasons-error', route: '/aflw/seasons', path: '/aflw/seasons?ordinal_min=9&ordinal_max=3', pageId: 'aflw-seasons', wide: true,
        states: ['error'], proof: { rule: 'inverted range: parseFilterValues pushes "Season number: minimum (9) is above maximum (3)." and applies no filter (table-filters.ts)', seasons: seasons.length } });
      if (n2022 !== 2) missing.push('two 2022 seasons');
      if (nYear2100 !== 0) missing.push('empty seasons filter');

      // ---- clubs -----------------------------------------------------------------------------------------------------------------
      const clubs = await tx`SELECT code, name, first_season_ordinal AS f, last_season_ordinal AS l, seasons_contested AS sc, matches, wins, draws, losses,
          finals, premierships, points_for, points_against FROM aflw.club_totals ORDER BY first_season_ordinal, code`;
      const maxOrd = Math.max(...seasons.map((s) => s.ordinal));
      R.clubs = clubs.map((c) => ({ code: c.code, name: c.name, first: c.f, last: c.l, seasons: c.sc, matches: c.matches, premierships: c.premierships }));
      const nPrem = await n(`aflw.club_totals c WHERE c.premierships >= $1`, [1]);
      const nQ0 = await n(`aflw.club_totals c WHERE c.name ILIKE $1`, ['%zzzzqx%']);
      inst({ name: 'aflw-clubs', route: '/aflw/clubs', path: '/aflw/clubs', pageId: 'aflw-clubs', wide: true, states: ['default', 'renamed-clubs-current-names'],
        proof: { clubs: clubs.length, first_ordinal_1: clubs.filter((c) => c.f === 1).length, first_ordinal_7: clubs.filter((c) => c.f === 7).map((c) => c.code) } });
      inst({ name: 'aflw-clubs-filtered', route: '/aflw/clubs', path: '/aflw/clubs?premierships_min=1', pageId: 'aflw-clubs', wide: true,
        states: ['filtered'], proof: { clubs_with_a_premiership: nPrem, of: clubs.length } });
      inst({ name: 'aflw-clubs-empty', route: '/aflw/clubs', path: '/aflw/clubs?q=zzzzqx', pageId: 'aflw-clubs', wide: true,
        states: ['empty'], proof: { clubs_named_zzzzqx: nQ0 } });
      inst({ name: 'aflw-clubs-error', route: '/aflw/clubs', path: '/aflw/clubs?matches_min=100&matches_max=10', pageId: 'aflw-clubs', wide: true,
        states: ['error'], proof: { rule: 'inverted range: "Matches: minimum (100) is above maximum (10)." and no filter applied', clubs: clubs.length } });
      if (nQ0 !== 0) missing.push('empty clubs filter');

      const clubSeasonRows = async (code) => (await tx`SELECT count(*)::int AS ladder_rows,
          count(*) FILTER (WHERE l.conference <> '')::int AS with_conference, min(s.ordinal)::int AS first_ordinal, max(s.ordinal)::int AS last_ordinal
        FROM aflw.ladders l JOIN aflw.seasons s ON s.season_key = l.season_key WHERE l.team_code = ${code}`)[0];
      const full = clubs.filter((c) => c.f === 1 && c.l === maxOrd && c.sc === maxOrd).sort((a, b) => b.premierships - a.premierships || a.code.localeCompare(b.code));
      const fullClub = full.find((c) => c.code === 'mel') ?? full[0];
      if (!fullClub) missing.push('club with full history');
      else {
        const lr = await clubSeasonRows(fullClub.code);
        const nPl = await n(`aflw.players p WHERE EXISTS (SELECT 1 FROM aflw.player_match_stats pms WHERE pms.player_slug = p.slug AND pms.team_code = $1)`, [fullClub.code]);
        inst({ name: `aflw-club-${fullClub.code}`, route: '/aflw/clubs/[code]', path: `/aflw/clubs/${encodeURIComponent(fullClub.code)}`, pageId: 'aflw-club', wide: true,
          states: ['full-history', 'conference-2020', 'premier', 'current-name-applied-retroactively'],
          proof: { code: fullClub.code, name: fullClub.name, first_season_ordinal: fullClub.f, last_season_ordinal: fullClub.l, seasons_contested: fullClub.sc,
            matches: fullClub.matches, premierships: fullClub.premierships, ladder_rows: lr.ladder_rows, ladder_rows_with_a_conference: lr.with_conference, players_listed_before_limit: nPl } });
        const nQ = await tx.unsafe(`SELECT count(*)::int AS n FROM aflw.players p JOIN aflw.player_careers c ON c.player_slug = p.slug
          WHERE p.display_name ILIKE $1 AND EXISTS (SELECT 1 FROM aflw.player_match_stats pms WHERE pms.player_slug = p.slug AND pms.team_code = $2)`, ['%zzzzqx%', fullClub.code]);
        inst({ name: `aflw-club-${fullClub.code}-empty`, route: '/aflw/clubs/[code]', path: `/aflw/clubs/${fullClub.code}?q=zzzzqx`, pageId: 'aflw-club', wide: true,
          seo: { robots: 'noindex' }, states: ['empty'], proof: { club: fullClub.code, players_named_zzzzqx: nQ[0].n } });
      }
      const sevenNew = clubs.filter((c) => c.f === 7).map((c) => c.code);
      const R7 = ['ess', 'haw', 'pta', 'syd'];
      R.season_seven_new_clubs = { expected: R7, found: sevenNew, all_present: R7.every((c) => sevenNew.includes(c)) };
      if (!R.season_seven_new_clubs.all_present) missing.push('four clubs first seen in Season Seven');
      const newClub = clubs.find((c) => c.code === 'haw') ?? clubs.find((c) => c.f === 7);
      if (newClub) {
        const lr = await clubSeasonRows(newClub.code);
        const [{ pre7 }] = await tx`SELECT count(*)::int AS pre7 FROM aflw.player_match_stats pms WHERE pms.team_code = ${newClub.code} AND pms.season_ordinal < 7`;
        inst({ name: `aflw-club-${newClub.code}`, route: '/aflw/clubs/[code]', path: `/aflw/clubs/${encodeURIComponent(newClub.code)}`, pageId: 'aflw-club', wide: true,
          states: ['first-seen-season-seven', 'in-progress-season-row'],
          proof: { code: newClub.code, name: newClub.name, first_season_ordinal: newClub.f, last_season_ordinal: newClub.l, seasons_contested: newClub.sc,
            matches: newClub.matches, ladder_rows: lr.ladder_rows, ladder_first_ordinal: lr.first_ordinal, player_match_rows_before_season_seven: pre7 } });
      }

      // ---- matches ---------------------------------------------------------------------------------------------------------------
      const matchProof = async (key) => {
        const [m] = await tx`SELECT m.match_key, m.season_key, m.season_label, m.round_code, m.round_type, m.is_final, m.match_date::text AS d,
            m.home_team_code, m.away_team_code, m.home_score, m.away_score,
            (SELECT count(*)::int FROM aflw.scoring_events e WHERE e.match_key = m.match_key) AS scoring_events,
            (SELECT count(*) FILTER (WHERE e.player_name_raw <> '')::int FROM aflw.scoring_events e WHERE e.match_key = m.match_key) AS scoring_events_with_scorer_name,
            (SELECT count(*)::int FROM aflw.player_match_stats s WHERE s.match_key = m.match_key) AS player_rows,
            (SELECT count(*) FILTER (WHERE s.metres_gained < 0)::int FROM aflw.player_match_stats s WHERE s.match_key = m.match_key) AS negative_metres_rows,
            (SELECT count(*) FILTER (WHERE s.fantasy_points < 0)::int FROM aflw.player_match_stats s WHERE s.match_key = m.match_key) AS negative_fantasy_rows,
            (SELECT min(s.metres_gained)::int FROM aflw.player_match_stats s WHERE s.match_key = m.match_key) AS min_metres_gained,
            (SELECT min(s.fantasy_points)::int FROM aflw.player_match_stats s WHERE s.match_key = m.match_key) AS min_fantasy_points
          FROM aflw.matches m WHERE m.match_key = ${key}`;
        return m ?? null;
      };
      const gfKey = '2017-gf-brl-ade';
      const gf = await matchProof(gfKey);
      if (!gf) missing.push(`match ${gfKey}`);
      else inst({ name: 'aflw-match-2017-gf', route: '/aflw/matches/[key]', path: `/aflw/matches/${gfKey}`, pageId: 'aflw-match', wide: true,
        states: ['historical', 'scorer-names-present', 'grand-final', 'no-attendance'], proof: gf });
      const [latestGf] = await tx`SELECT m.match_key FROM aflw.matches m JOIN aflw.seasons s ON s.season_key = m.season_key
          WHERE m.round_type = 'grand_final' AND s.ordinal >= 6 ORDER BY s.ordinal DESC, m.match_key DESC LIMIT 1`;
      const post = latestGf ? await matchProof(latestGf.match_key) : null;
      if (!post || post.scoring_events === 0 || post.scoring_events_with_scorer_name !== 0) missing.push('post-2021 match without scorer names');
      else inst({ name: 'aflw-match-post-2021', route: '/aflw/matches/[key]', path: `/aflw/matches/${encodeURIComponent(post.match_key)}`, pageId: 'aflw-match', wide: true,
        states: ['missing-data', 'scorer-column-absent', 'grand-final'], proof: post });
      const negBoth = await tx`SELECT s.match_key, min(s.season_ordinal)::int AS ord, count(*) FILTER (WHERE s.metres_gained < 0)::int AS neg_m, count(*) FILTER (WHERE s.fantasy_points < 0)::int AS neg_f
          FROM aflw.player_match_stats s GROUP BY s.match_key
          HAVING count(*) FILTER (WHERE s.metres_gained < 0) > 0 AND count(*) FILTER (WHERE s.fantasy_points < 0) > 0
          ORDER BY count(*) FILTER (WHERE s.metres_gained < 0) + count(*) FILTER (WHERE s.fantasy_points < 0) DESC, s.match_key LIMIT 40`;
      R.negative_candidates = negBoth.slice(0, 6);
      const negPost = negBoth.find((c) => c.ord >= 6);
      const negPre = negBoth.find((c) => c.ord <= 5);
      for (const [nm, c, st] of [['aflw-match-negative-post-2021', negPost, ['signed-negative', 'scorer-column-absent']],
        ['aflw-match-negative-scorers', negPre, ['signed-negative', 'scorer-names-present']]]) {
        if (!c) { missing.push(`${nm}: no match with negative metres gained and negative fantasy points`); continue; }
        const mp = await matchProof(c.match_key);
        inst({ name: nm, route: '/aflw/matches/[key]', path: `/aflw/matches/${encodeURIComponent(c.match_key)}`, pageId: 'aflw-match', wide: true, states: st, proof: mp });
      }
      const [{ neg_total }] = await tx`SELECT count(*) FILTER (WHERE metres_gained < 0)::int AS neg_total FROM aflw.player_match_stats`;
      R.negative_totals = { player_match_rows_with_negative_metres: neg_total,
        with_negative_fantasy: (await tx`SELECT count(*)::int AS n FROM aflw.player_match_stats WHERE fantasy_points < 0`)[0].n,
        metres_gained_null_rows: (await tx`SELECT count(*)::int AS n FROM aflw.player_match_stats WHERE metres_gained IS NULL`)[0].n,
        fantasy_points_null_rows: (await tx`SELECT count(*)::int AS n FROM aflw.player_match_stats WHERE fantasy_points IS NULL`)[0].n };

      // ---- players ---------------------------------------------------------------------------------------------------------------
      const PL = 'aflw.players p JOIN aflw.player_careers c ON c.player_slug = p.slug';
      const total = await n(PL);
      const lastPage = Math.ceil(total / 50);
      const filterClub = 'mel';
      const nFiltered = await n(`${PL} WHERE c.games >= $1 AND EXISTS (SELECT 1 FROM aflw.player_match_stats pms WHERE pms.player_slug = p.slug AND pms.team_code = $2)`, [50, filterClub]);
      const nName0 = await n(`${PL} WHERE p.display_name ILIKE $1`, ['%zzzzqx%']);
      inst({ name: 'aflw-players', route: '/aflw/players', path: '/aflw/players', pageId: 'aflw-players', wide: true, states: ['default'],
        proof: { players: total, page_size: 50, last_page: lastPage } });
      inst({ name: 'aflw-players-filtered', route: '/aflw/players', path: `/aflw/players?club=${filterClub}&games_min=50`, pageId: 'aflw-players', wide: true,
        seo: { robots: 'noindex' }, states: ['filtered'], proof: { club: filterClub, games_min: 50, players: nFiltered, of: total } });
      inst({ name: 'aflw-players-empty', route: '/aflw/players', path: '/aflw/players?name=zzzzqx', pageId: 'aflw-players', wide: true,
        seo: { robots: 'noindex' }, states: ['empty'], proof: { players_named_zzzzqx: nName0 } });
      inst({ name: 'aflw-players-error', route: '/aflw/players', path: '/aflw/players?games_min=100&games_max=10', pageId: 'aflw-players', wide: true,
        seo: { robots: 'noindex' }, states: ['error'], proof: { rule: 'inverted range: "Games: minimum (100) is above maximum (10)." and no filter applied', players: total } });
      inst({ name: 'aflw-players-past-end', route: '/aflw/players', path: `/aflw/players?page=${lastPage + 1}`, pageId: null, noCapture: true, expect: 307, expectAny: [307, 308],
        location: `/aflw/players?sort=games&page=${lastPage}`, states: ['redirect', 'page-past-end'],
        proof: { players: total, page_size: 50, last_page: lastPage, rule: 'redirectPastEnd: page > last page redirects to the last page; the sort key joins the carried params (players/page.tsx linkParams)' } });
      if (nName0 !== 0) missing.push('empty players filter');
      if (lastPage < 2) missing.push('players has a second page');

      const player = async (slug) => (await tx`SELECT p.slug, p.display_name, length(p.display_name)::int AS name_length, c.games, c.seasons_played, c.clubs_played, c.club_names,
          (SELECT count(*)::int FROM aflw.player_match_stats s WHERE s.player_slug = p.slug) AS match_rows,
          (SELECT count(*)::int FROM aflw.player_seasons ps WHERE ps.player_slug = p.slug) AS season_rows
        FROM aflw.players p JOIN aflw.player_careers c ON c.player_slug = p.slug WHERE p.slug = ${slug}`)[0] ?? null;
      const [ln] = await tx`SELECT p.slug, length(p.display_name)::int AS len, (SELECT count(*)::int FROM aflw.players q WHERE length(q.display_name) = length(p.display_name)) AS tied
        FROM aflw.players p ORDER BY length(p.display_name) DESC, p.slug LIMIT 1`;
      const [lc] = await tx`SELECT p.slug FROM aflw.players p JOIN aflw.player_careers c ON c.player_slug = p.slug ORDER BY c.games DESC, c.seasons_played DESC, p.slug LIMIT 1`;
      const longName = ln ? await player(ln.slug) : null;
      const longCareer = lc ? await player(lc.slug) : null;
      const enc = (s) => encodeURIComponent(s);
      if (longName) inst({ name: 'aflw-player-longest-name', route: '/aflw/players/[slug]', path: `/aflw/players/${enc(longName.slug)}`, pageId: 'aflw-player', wide: true,
        states: ['long-name'], proof: { ...longName, longest_display_name_length: ln.len, players_of_that_length: ln.tied } });
      else missing.push('longest-name player');
      if (longCareer) {
        const lastM = Math.ceil(longCareer.match_rows / 25);
        inst({ name: 'aflw-player-long-career', route: '/aflw/players/[slug]', path: `/aflw/players/${enc(longCareer.slug)}`, pageId: 'aflw-player', wide: true,
          states: ['long-career'], proof: { ...longCareer, match_log_page_size: 25, match_log_last_page: lastM } });
        if (lastM >= 2) inst({ name: 'aflw-player-matches-page-2', route: '/aflw/players/[slug]', path: `/aflw/players/${enc(longCareer.slug)}?page=2`, pageId: 'aflw-player', wide: true,
          seo: { robots: 'noindex' }, states: ['paginated', 'match-log-page-2'], proof: { slug: longCareer.slug, match_rows: longCareer.match_rows, last_page: lastM } });
        else missing.push('player match log with a page 2');
        inst({ name: 'aflw-player-past-end', route: '/aflw/players/[slug]', path: `/aflw/players/${enc(longCareer.slug)}?page=${lastM + 1}`, pageId: null, noCapture: true, expect: 307, expectAny: [307, 308],
          location: `/aflw/players/${enc(longCareer.slug)}${lastM > 1 ? `?page=${lastM}` : ''}`, states: ['redirect', 'page-past-end'],
          proof: { slug: longCareer.slug, match_rows: longCareer.match_rows, last_page: lastM } });
      } else missing.push('long-career player');
      const shared = await tx`SELECT lower(p.display_name) AS name, array_agg(p.slug ORDER BY p.slug) AS slugs FROM aflw.players p
          GROUP BY lower(p.display_name) HAVING count(*) > 1 ORDER BY lower(p.display_name)`;
      R.shared_name_players = shared;
      const sharedPick = shared.find((s) => s.slugs.includes('Ella_Smith0')) ?? shared[0];
      if (sharedPick) {
        const slug = sharedPick.slugs[0];
        const pf = await player(slug);
        const others = await Promise.all(sharedPick.slugs.slice(1).map(player));
        inst({ name: 'aflw-player-shared-name', route: '/aflw/players/[slug]', path: `/aflw/players/${enc(slug)}`, pageId: 'aflw-player', wide: true,
          states: ['shared-name', 'identity-by-source-slug'], proof: { ...pf, same_display_name_other_slugs: others.map((o) => ({ slug: o.slug, games: o.games, match_rows: o.match_rows })),
            shared_name_pairs_on_dev: shared.length } });
      } else missing.push('shared-name player');
      const apos = await tx`SELECT p.slug FROM aflw.players p WHERE p.slug LIKE '%\\%27%' ORDER BY p.slug`;
      R.encoded_slug_players = apos.length;
      if (apos[0]) {
        const pf = await player(apos[0].slug);
        inst({ name: 'aflw-player-encoded-slug', route: '/aflw/players/[slug]', path: `/aflw/players/${enc(apos[0].slug)}`, pageId: 'aflw-player', wide: true,
          states: ['encoded-slug', 'double-encoded-percent'], proof: { ...pf, slugs_with_a_literal_percent_27: apos.length,
            note: 'the stored slug holds a literal %27, so the link is encodeURIComponent applied once to it (%2527); lib/params.ts aflwKeyFromPageParam' } });
      } else missing.push('encoded-slug player (informational: params.ts documents 17)');

      // ---- match search -------------------------------------------------------------------------------------------------------------
      const totalMatches = await n('aflw.matches m');
      const nDecided5 = await n(`aflw.matches m WHERE m.margin <= $1 AND m.result <> 'draw'`, [5]);
      const nGf = await n(`aflw.matches m WHERE m.round_type = 'grand_final'`);
      const nMargin300 = await n(`aflw.matches m WHERE m.margin >= $1`, [300]);
      const nDraw = await n(`aflw.matches m WHERE m.result = 'draw'`);
      inst({ name: 'aflw-ms-default', route: '/aflw/match-search', path: '/aflw/match-search', pageId: 'aflw-match-search', wide: true,
        states: ['no-search', 'example-searches'], proof: { matches: totalMatches, page_size: 50, last_page: Math.ceil(totalMatches / 50), rule: 'AFLW match search has no hasSearch flag: the unfiltered list shows every match, newest first, with the Example searches section' } });
      inst({ name: 'aflw-ms-results', route: '/aflw/match-search', path: '/aflw/match-search?outcome=decided&margin_max=5', pageId: 'aflw-match-search', wide: true,
        seo: { robots: 'noindex' }, states: ['results'], proof: { decided_matches_with_margin_le_5: nDecided5, of: totalMatches } });
      inst({ name: 'aflw-ms-grand-finals', route: '/aflw/match-search', path: '/aflw/match-search?match_type=grand_final&sort=date_asc', pageId: 'aflw-match-search', wide: true,
        seo: { robots: 'noindex' }, states: ['results', 'sorted'], proof: { grand_finals: nGf, drawn_matches_overall: nDraw } });
      inst({ name: 'aflw-ms-empty', route: '/aflw/match-search', path: '/aflw/match-search?margin_min=300', pageId: 'aflw-match-search', wide: true,
        seo: { robots: 'noindex' }, states: ['empty'], proof: { matches_with_margin_ge_300: nMargin300, empty_state: 'No matches meet those criteria' } });
      inst({ name: 'aflw-ms-error', route: '/aflw/match-search', path: '/aflw/match-search?margin_min=50&margin_max=10', pageId: 'aflw-match-search', wide: true,
        seo: { robots: 'noindex' }, states: ['error'], proof: { rule: 'inverted range: "Margin: minimum (50) is above maximum (10)." and no filter applied (table-filters.ts)', matches: totalMatches } });
      inst({ name: 'aflw-ms-past-end', route: '/aflw/match-search', path: '/aflw/match-search?match_type=grand_final&page=2', pageId: null, noCapture: true, expect: 307, expectAny: [307, 308],
        location: '/aflw/match-search?match_type=grand_final&sort=date_desc', states: ['redirect', 'page-past-end'], proof: { grand_finals: nGf, page_size: 50, last_page: Math.ceil(nGf / 50) } });
      if (nMargin300 !== 0) missing.push('empty match-search filter');
      if (nGf === 0) missing.push('grand finals');

      // ---- venues -----------------------------------------------------------------------------------------------------------------------
      const nVenues = await n('aflw.venues v');
      const nVq = await n(`aflw.venues v WHERE v.name ILIKE $1`, ['%zzzzqx%']);
      inst({ name: 'aflw-venues', route: '/aflw/venues', path: '/aflw/venues', pageId: 'aflw-venues', wide: true, states: ['default'], proof: { venues: nVenues } });
      inst({ name: 'aflw-venues-empty', route: '/aflw/venues', path: '/aflw/venues?q=zzzzqx', pageId: 'aflw-venues', wide: true, states: ['empty'], proof: { venues_named_zzzzqx: nVq } });

      // ---- 404s: one unknown key per detail route (proved absent), the unmatched segment, about, privacy -------------------------------------
      const absent = {
        club: await n(`aflw.club_totals c WHERE c.code = $1`, ['zz-no-such-club']),
        season: await n(`aflw.seasons s WHERE s.season_key = $1`, ['zz-no-such-season']),
        match: await n(`aflw.matches m WHERE m.match_key = $1`, ['zz-no-such-match']),
        player: await n(`aflw.players p WHERE p.slug = $1`, ['Zz_No_Such_Player']) };
      R.absent_keys = absent;
      for (const [kind, p, pid, route] of [['club', '/aflw/clubs/zz-no-such-club', 'aflw-club', '/aflw/clubs/[code]'],
        ['season', '/aflw/seasons/zz-no-such-season', 'aflw-season', '/aflw/seasons/[key]'],
        ['match', '/aflw/matches/zz-no-such-match', 'aflw-match', '/aflw/matches/[key]'],
        ['player', '/aflw/players/Zz_No_Such_Player', 'aflw-player', '/aflw/players/[slug]']]) {
        if (absent[kind] !== 0) { missing.push(`${kind} 404 key exists`); continue; }
        inst({ name: `aflw-${kind}-404`, route, path: p, pageId: null, absentPageId: pid, expect: 404, states: ['route-level-404', 'not-found'], proof: { rows_with_that_key: 0 } });
      }
      inst({ name: 'aflw-unmatched-segment', route: '/aflw/<unmatched>', path: '/aflw/zz-not-a-page', pageId: null, expect: 404, states: ['global-404', 'unmatched-segment', 'hydration-mismatch-declared'],
        proof: { note: 'no src/app/aflw/zz-not-a-page; the global not-found renders inside the root layout (pre-existing Classic hydration mismatch, plan 3.2.5 / R22-388-19)' } });
      inst({ name: 'design-check-404', route: '/afldb-design-check-404', path: '/afldb-design-check-404', pageId: null, expect: 404, states: ['global-404'],
        proof: { note: 'the kit and site-design-check unmatched URL (same path as the P2 `unmatched` instance); static /_not-found' } });
      inst({ name: 'about', route: '/about', path: '/about', pageId: 'about', wide: false, states: ['static', 'prose', 'breadcrumbs-json-ld'], proof: { db_reads: 0, rendering: 'static; Breadcrumbs JSON-LD' } });
      inst({ name: 'privacy', route: '/privacy', path: '/privacy', pageId: 'privacy', wide: true, states: ['static', 'prose', 'cookie-table'], proof: { db_reads: 0, rendering: 'static; .table-wrap cookie table with wrapping prose cells' } });

      // ---- the `| null` fields of src/db/queries/aflw.ts, counted with IS NULL (S1b input; E5 named instances) -----------------------------
      const NULL_PROBES = [
        ['AflwSeasonSummary.firstFixtureDate', 'aflw.seasons', 'first_fixture_date IS NULL'], ['AflwSeasonSummary.lastFixtureDate', 'aflw.seasons', 'last_fixture_date IS NULL'],
        ['AflwSeasonSummary.premierCode', 'aflw.seasons', 'premier_team_code IS NULL'],
        ['AflwLadderRow.clubName', 'aflw.ladders', 'club_name IS NULL'], ['AflwLadderRow.percentage', 'aflw.ladders', 'percentage IS NULL'],
        ['AflwLadderRow.ladderRank/played/wins/draws/losses', 'aflw.ladders', '(ladder_rank IS NULL OR played IS NULL OR wins IS NULL OR draws IS NULL OR losses IS NULL)'],
        ['AflwPlayerListRow.clubNames', 'aflw.player_careers', 'club_names IS NULL'],
        ['AflwPlayerProfile.currentClubName', 'aflw.players', 'current_club_name IS NULL'], ['AflwPlayerProfile.currentTeamCode', 'aflw.players', 'current_team_code IS NULL'],
        ['AflwPlayerProfile.debutDate', 'aflw.player_careers', 'debut_date IS NULL'], ['AflwPlayerProfile.lastMatchDate', 'aflw.player_careers', 'last_match_date IS NULL'],
        ['AflwPlayerSeasonRow.clubName', 'aflw.player_seasons ps LEFT JOIN aflw.clubs c ON c.code = ps.team_code', 'c.name IS NULL'],
        ['AflwPlayerMatchRow.roundNumber (finals)', 'aflw.player_match_stats', 'round_number IS NULL'], ['AflwPlayerMatchRow.clubName', 'aflw.player_match_stats', 'club_name IS NULL'],
        ['AflwPlayerMatchRow.opponentName', 'aflw.player_match_stats pms LEFT JOIN aflw.clubs oc ON oc.code = pms.opponent_code', 'oc.name IS NULL'],
        ['AflwMatchRow.roundNumber (finals)', 'aflw.matches', 'round_number IS NULL'], ['AflwMatchRow.matchTime', 'aflw.matches', 'match_time IS NULL'],
        ['AflwMatchRow.homeClubName', 'aflw.matches', 'home_club_name IS NULL'], ['AflwMatchRow.awayClubName', 'aflw.matches', 'away_club_name IS NULL'],
        ['AflwMatchRow.winnerTeamCode (draws)', 'aflw.matches', 'winner_team_code IS NULL'],
        ['AflwScoringEventRow.clubName', 'aflw.scoring_events', 'club_name IS NULL'],
        ['AflwVenueRow.firstSeasonLabel', 'aflw.venues v LEFT JOIN aflw.seasons fs ON fs.ordinal = v.first_season_ordinal', 'fs.display_label IS NULL'],
        ['AflwVenueRow.lastSeasonLabel', 'aflw.venues v LEFT JOIN aflw.seasons ls ON ls.ordinal = v.last_season_ordinal', 'ls.display_label IS NULL'],
        ['AflwClubSeasonRow ladder columns', 'aflw.ladders', '(ladder_rank IS NULL OR played IS NULL OR percentage IS NULL)']];
      R.null_inventory = [];
      for (const [field, from, where] of NULL_PROBES) {
        const [{ nulls, total: all }] = await tx.unsafe(`SELECT count(*) FILTER (WHERE ${where})::int AS nulls, count(*)::int AS total FROM ${from}`);
        R.null_inventory.push({ field, null_rows: nulls, of: all });
      }
      // fields with zero NULL rows on DEV have no named DEV instance for their not-recorded / absent branch (parity or unit cases only)
      R.null_fields_without_dev_rows = R.null_inventory.filter((r) => r.null_rows === 0).map((r) => r.field);
      // a non-2020 conference value, for E5
      const confs = await tx`SELECT l.season_key, l.conference, count(*)::int AS clubs FROM aflw.ladders l GROUP BY 1, 2 ORDER BY 1, 2`;
      R.ladder_conferences = confs.map((c) => ({ season_key: c.season_key, conference: c.conference === '' ? '(none)' : c.conference, clubs: c.clubs }));

      // ---- cold men's player slugs: continue the P5 ordering (rn 2037-2044 used) --------------------------------------------------------------
      R.cold = await tx`
        WITH ranked AS (SELECT p.id, p.slug, c.games, c.brownlow_votes, row_number() OVER (ORDER BY c.games DESC, c.brownlow_votes DESC, p.id) AS rn
                          FROM players p JOIN player_career_stats c ON c.player_id = p.id)
        SELECT slug || '-' || id AS route_slug, rn::int AS rn, games, brownlow_votes FROM ranked
         WHERE rn > 2036 AND (slug || '-' || id) NOT IN ${tx(USED)} ORDER BY rn LIMIT 16`;
      R.cold_assignment = R.cold.map((c, i) => ({ role: COLD_ROLES[i], route: `/players/${c.route_slug}` }));
      if (R.cold.length < 16) missing.push(`cold slugs: only ${R.cold.length} of 16`);
      const coldRows = R.cold_assignment.map((c, i) => `${c.role}: ${c.route} (rn ${R.cold[i].rn}, ${R.cold[i].games} games, ${R.cold[i].brownlow_votes} Brownlow votes)`);
      I.push(...R.cold_assignment.map((c, i) => ({ route: '/players/[slug]', instance: c.route, purpose: `cold player slug: ${c.role}`,
        justification: `rn ${R.cold[i].rn} (prebuilt set is rn <= 500; P5 stopped at 2044), ${R.cold[i].games} games, ${R.cold[i].brownlow_votes} Brownlow votes; not in P1-P5 lists` })));
      R.cold_lines = coldRows;

      const names = P.map((p) => p.name);
      if (new Set(names).size !== names.length) throw new Error('duplicate P6 instance name');
      const paths = P.map((p) => p.path);
      if (new Set(paths).size !== paths.length) throw new Error('duplicate P6 instance path');
      R.summary = { p6_instances: P.length, by_page_id: P.reduce((a, p) => { const k = p.pageId || (p.absentPageId ? `404:${p.absentPageId}` : p.noCapture ? 'redirect' : '404:global'); a[k] = (a[k] || 0) + 1; return a; }, {}),
        missing };
      return { db, default_transaction_read_only: dro, transaction_read_only: ro, ...R, p6_routes: P, instances: I };
    });
    console.log(JSON.stringify({ at: new Date().toISOString(), ...out }, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
