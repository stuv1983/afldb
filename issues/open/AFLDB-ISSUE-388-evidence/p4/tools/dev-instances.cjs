// deploy | ISSUE-388 P4 DEV read-only lookup of route instances
'use strict';
// ISSUE-388 P4 (11 Dec 2026): READ-ONLY lookup on afldb_dev in a READ ONLY transaction that asserts
// current_database() = 'afldb_dev'. Prints JSON only; never a DSN or a secret.
//   node - <repo-with-.env> < dev-instances.cjs        (the P3 run method; or: node dev-instances.cjs <repo>)
// Mirrors the page queries of /records/*, /awards/*, /brownlow*, /hall-of-fame, /honour-teams/* so each instance proves
// what the P4 plan needs. NULLs are counted with IS NULL and never coalesced to 0.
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

// src/db/queries/brownlow-readiness.ts brownlowAcceptedSql()/brownlowStatusSql(): constant internal SQL (a column name only).
const acc = (s) => `(
    NOT EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${s}
      AND av.coverage = 'not_applicable')
    AND (EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${s}
      AND av.coverage = 'complete')
      OR EXISTS (SELECT 1 FROM brownlow_season_authority ba WHERE ba.season = ${s} AND ba.published_revision IS NOT NULL))
  )`;
const naSql = (s) => `EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = 'brownlow_season_total'
  AND av.season = ${s} AND av.coverage = 'not_applicable')`;

// src/lib/format.ts aflDbRoundAside()
function aside(roundRaw, matchRound) {
  if (matchRound === null || roundRaw === null) return null;
  const l = String(roundRaw).trim();
  if (!/^\d+$/.test(l)) return null;
  return Number(l) === matchRound ? null : `AFLDB Round ${matchRound}`;
}
// src/lib/jsonb.ts parseStatLine()
function parseStatLine(text) {
  if (text === null || text === undefined) return null;
  let o; try { o = JSON.parse(text); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {};
  for (const [k, raw] of Object.entries(o)) {
    if (raw === null || raw === undefined || raw === '') continue;
    const n = typeof raw === 'number' ? raw : Number(raw);
    if (Number.isFinite(n)) out[k] = n;
  }
  return Object.keys(out).length > 0 ? out : null;
}
const j = (v) => (typeof v === 'string' ? JSON.parse(v) : v);
const honourSlug = (s) => s.toLowerCase().replace(/[/\\]/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const STATS = ['disposals', 'kicks', 'handballs', 'marks', 'tackles', 'goals', 'behinds', 'hitouts'];
const CAREER = [['most-games', 'c.games'], ['most-goals', 'c.goals'], ['most-finals', 'c.finals'],
  ['most-premierships', 'c.premierships'], ['most-brownlow-votes', 'c.brownlow_votes']];
// Slugs already used in P1b/P2/P3 captures (p2 instances.json cold + p3 instances.json cold + the P2 tool's own USED).
const USED = ['alan-ruthven-174', 'david-mcmahon-3538', 'alex-witherden-359', 'maurie-sheahan-9360', 'don-gross-3851',
  'chris-dawes-2756', 'percy-scown-10426', 'ryan-schoenmakers-11592', 'tom-morrow-12622', 'george-bell-4869',
  'orazio-fantasia-10131', 'oscar-allen-10138', 'steven-lawrence-12092', 'jim-thoms-7199', 'george-bell-4869',
  'tom-de-koning-12518', 'beau-waters-1063', 'arthur-edwards-783', 'doug-williams-3974', 'dick-abikhair-3726',
  'mark-seaby-9132', 'mark-hutchings-9091', 'joe-poulter-7380', 'xavier-ellis-13240', 'norm-cockram-10031',
  'lee-spurr-8461', 'ernie-walton-4247'];

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const out = await sql.begin('read only', async (tx) => {
      const [{ db }] = await tx`SELECT current_database() AS db`;
      if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
      const R = {};

      // ---- /records/[category] --------------------------------------------------------------------------------------
      const cats = [];
      for (const [key, col] of CAREER) {
        const [r] = await tx`SELECT count(*) FILTER (WHERE ${tx.unsafe(col)} > 0)::int AS rows,
            count(*) FILTER (WHERE ${tx.unsafe(col)} IS NULL)::int AS null_value, max(${tx.unsafe(col)})::int AS top FROM player_career_stats c`;
        cats.push({ key, kind: 'career', route: `/records/${key}`, ...r });
      }
      for (const [key, col] of [['most-goals-in-a-game', 's.goals'], ['most-disposals-in-a-game', 's.disposals']]) {
        const [r] = await tx`SELECT count(*) FILTER (WHERE ${tx.unsafe(col)} IS NOT NULL)::int AS rows,
            count(*) FILTER (WHERE ${tx.unsafe(col)} IS NULL)::int AS null_value, max(${tx.unsafe(col)})::int AS top FROM player_match_stats s`;
        cats.push({ key, kind: 'single-match', route: `/records/${key}`, ...r });
      }
      const [seasonCat] = await tx`SELECT count(*) FILTER (WHERE goals IS NOT NULL)::int AS rows,
          count(*) FILTER (WHERE goals IS NULL)::int AS null_value, max(goals)::int AS top FROM player_season_stats`;
      cats.push({ key: 'most-goals-in-a-season', kind: 'season', route: '/records/most-goals-in-a-season', ...seasonCat });

      // Single-match boards, exactly getMatchRecord(limit 50): the round column the design must print.
      const matchBoards = {};
      for (const [key, col] of [['most-goals-in-a-game', 's.goals'], ['most-disposals-in-a-game', 's.disposals']]) {
        const rows = await tx`
          WITH ranked AS (SELECT rank() OVER (ORDER BY ${tx.unsafe(col)} DESC)::int AS rank, s.player_id, s.match_id, s.club_id,
                                 ${tx.unsafe(col)} AS value FROM player_match_stats s WHERE ${tx.unsafe(col)} IS NOT NULL)
          SELECT r.rank, r.value::int AS value, m.season, m.round_type, m.round_number
            FROM ranked r JOIN players p ON p.id = r.player_id JOIN matches m ON m.id = r.match_id
            JOIN clubs cl ON cl.id = r.club_id
            JOIN clubs opp ON opp.id = CASE WHEN m.home_club_id = r.club_id THEN m.away_club_id ELSE m.home_club_id END
           ORDER BY r.value DESC, m.match_date LIMIT 50`;
        const types = {};
        for (const r of rows) types[r.round_type] = (types[r.round_type] || 0) + 1;
        matchBoards[key] = { rows: rows.length, round_types: types,
          round_number_null: rows.filter((r) => r.round_number === null).length,
          first_non_home_and_away_rank: (rows.find((r) => r.round_type !== 'home_and_away') || {}).rank ?? null,
          earliest_season_in_top50: Math.min(...rows.map((r) => r.season)) };
      }
      // Club slugs that have rows on each board (the `club` select accepts any clubs.slug).
      const careerClubs = await tx`
        SELECT cl.slug, count(DISTINCT c.player_id)::int AS players
          FROM player_career_stats c JOIN player_clubs pc ON pc.player_id = c.player_id JOIN clubs cl ON cl.id = pc.club_id
         WHERE c.goals > 0 GROUP BY cl.slug ORDER BY players DESC, cl.slug`;
      const careerClubPick = careerClubs.find((c) => c.slug === 'collingwood') || careerClubs[0];
      const [fGoals] = await tx`SELECT count(*)::int AS n FROM players p JOIN player_career_stats c ON c.player_id = p.id
         WHERE c.goals > 0 AND EXISTS (SELECT 1 FROM player_clubs pc JOIN clubs cl ON cl.id = pc.club_id
                                       WHERE pc.player_id = p.id AND cl.slug = ${careerClubPick.slug})`;
      const [fMatch] = await tx`SELECT count(*)::int AS n FROM player_match_stats s JOIN clubs cl ON cl.id = s.club_id
         WHERE s.goals IS NOT NULL AND cl.slug = ${careerClubPick.slug}`;
      const [fSeason] = await tx`SELECT count(*)::int AS n FROM player_season_stats s JOIN clubs cl ON cl.id = s.primary_club_id
         WHERE s.goals IS NOT NULL AND cl.slug = ${careerClubPick.slug}`;
      const [qNone] = await tx`SELECT count(*)::int AS n FROM players WHERE display_name ILIKE ${'%zzzzqx%'}`;
      const [vNone] = await tx`SELECT count(*)::int AS n FROM player_career_stats WHERE goals >= 5000`;
      const [bv] = await tx`SELECT p.slug, p.id, c.brownlow_votes FROM player_career_stats c JOIN players p ON p.id = c.player_id
         ORDER BY c.brownlow_votes DESC NULLS LAST, p.sort_name LIMIT 1`;
      R.records = {
        categories: cats, match_boards_top50: matchBoards, unknown_category: '/records/not-a-record-zz',
        unknown_category_in_RECORD_CATEGORIES: !cats.some((c) => c.key === 'not-a-record-zz'),
        filter_no_result: { url: '/records/most-goals?q=zzzzqx', players_matching_name: qNone.n,
          alt: '/records/most-goals?value_min=5000', career_goals_ge_5000: vNone.n },
        filtered_with_rows: {
          club_slug: careerClubPick.slug, club_choices_career_most_goals: careerClubs.slice(0, 5),
          career: { url: `/records/most-goals?club=${careerClubPick.slug}`, ranked_players_with_club: fGoals.n },
          single_match: { url: `/records/most-goals-in-a-game?club=${careerClubPick.slug}`, rows_with_club_slug: fMatch.n },
          season: { url: `/records/most-goals-in-a-season?club=${careerClubPick.slug}`, rows_with_club_slug: fSeason.n } },
        most_brownlow_votes_leader: { route_slug: `${bv.slug}-${bv.id}`, votes: bv.brownlow_votes },
      };

      // ---- /records/first-kick-goal ----------------------------------------------------------------------------------
      const fk = await tx`
        SELECT a.id, a.player_id, p.slug AS player_slug, COALESCE(p.display_name, a.player_name_clean) AS name,
               a.link_status_value::text AS link_status, a.season, a.round_raw, a.match_id, cl.slug AS club_slug,
               CASE WHEN m.round_type = 'home_and_away' THEN m.round_number END AS match_round
          FROM player_achievements a LEFT JOIN players p ON p.id = a.player_id LEFT JOIN clubs cl ON cl.id = a.club_id
          LEFT JOIN matches m ON m.id = a.match_id
         WHERE a.achievement_type = 'first_kick_goal' AND a.status = 'active' ORDER BY a.season, a.id`;
      const fkr = fk.map((r) => ({ ...r, aside: aside(r.round_raw, r.match_round),
        linked: r.player_id !== null && ['unique', 'resolved'].includes(r.link_status) }));
      const mini = (r) => ({ id: r.id, name: r.name, season: r.season, round_raw: r.round_raw, match_id: r.match_id,
        match_round: r.match_round, aside: r.aside, linked: r.linked,
        player_route: r.player_id ? `/players/${r.player_slug}-${r.player_id}` : null });
      const earliest = fkr[0], latest = fkr[fkr.length - 1];
      const fkPlayerIds = fkr.filter((r) => r.player_id).map((r) => r.player_id);
      const rank500 = fkPlayerIds.length === 0 ? [] : await tx`
        WITH ranked AS (SELECT p.id, row_number() OVER (ORDER BY c.games DESC, c.brownlow_votes DESC)::int AS rn
                          FROM players p JOIN player_career_stats c ON c.player_id = p.id)
        SELECT id, rn FROM ranked WHERE id IN ${tx(fkPlayerIds)}`;
      const rnOf = new Map(rank500.map((r) => [r.id, r.rn]));
      const fkActiveCount = new Map();
      for (const r of fkr) if (r.linked) fkActiveCount.set(r.player_id, (fkActiveCount.get(r.player_id) || 0) + 1);
      const withAside = fkr.filter((r) => r.aside !== null);
      const fkClub = await tx`SELECT cl.slug, count(*)::int AS rows FROM player_achievements a JOIN clubs cl ON cl.id = a.club_id
         WHERE a.achievement_type = 'first_kick_goal' AND a.status = 'active' GROUP BY cl.slug ORDER BY rows DESC, cl.slug LIMIT 3`;
      R.first_kick_goal = {
        total: fkr.length, linked: fkr.filter((r) => r.linked).length, unlinked: fkr.filter((r) => !r.linked).length,
        rows_with_aside: withAside.length, aside_seasons: [...new Set(withAside.map((r) => r.season))],
        rows_no_aside_numeric_round_equal: fkr.filter((r) => r.aside === null && /^\d+$/.test(String(r.round_raw).trim()) && r.match_round !== null).length,
        rows_no_aside_non_numeric_round: fkr.filter((r) => !/^\d+$/.test(String(r.round_raw).trim())).length,
        rows_no_linked_match: fkr.filter((r) => r.match_id === null).length,
        sample_with_aside: withAside.slice(0, 4).map(mini),
        sample_no_aside_with_match: fkr.filter((r) => r.aside === null && r.match_id !== null).slice(-2).map(mini),
        sample_no_linked_match: fkr.filter((r) => r.match_id === null).slice(0, 3).map(mini),
        highlight_earliest: { ...mini(earliest), carries_aside: earliest.aside !== null },
        highlight_latest: { ...mini(latest), carries_aside: latest.aside !== null },
        cross_route_players: withAside.filter((r) => r.linked && fkActiveCount.get(r.player_id) === 1)
          .map((r) => ({ ...mini(r), rn: rnOf.get(r.player_id) ?? null, prebuilt500: (rnOf.get(r.player_id) ?? 1e9) <= 500 }))
          .sort((a, b) => (a.rn ?? 1e9) - (b.rn ?? 1e9)).slice(0, 4),
        empty_filter: { url: '/records/first-kick-goal?q=zzzzqx',
          rows_matching: fkr.filter((r) => /zzzzqx/i.test(r.name)).length },
        club_filter_choices: fkClub.map((c) => ({ ...c, url: `/records/first-kick-goal?club=${c.slug}` })),
      };

      // ---- after-the-siren (getAfterSirenRecords, attempts board top 50 + goals board top 50) ------------------------
      const occ = (name, order, goalOnly) => `${name} AS (SELECT DISTINCT ON (a.player_id) a.player_id, a.match_id,
          COALESCE(op.name, a.opponent_name_raw) AS opp FROM after_siren_kicks a LEFT JOIN clubs op ON op.id = a.opponent_club_id
          WHERE a.player_id IS NOT NULL AND a.status = 'active' ${goalOnly ? "AND a.kick_scored = 'goal'" : ''}
          ORDER BY a.player_id, ${order})`;
      const sirenRows = await tx.unsafe(`
        WITH totals AS (SELECT a.player_id, count(*)::int AS attempts, count(*) FILTER (WHERE a.kick_scored = 'goal')::int AS goals
              FROM after_siren_kicks a WHERE a.player_id IS NOT NULL AND a.status = 'active' GROUP BY a.player_id),
        ${occ('fa', 'a.season, a.id', false)}, ${occ('la', 'a.season DESC, a.id DESC', false)},
        ${occ('fg', 'a.season, a.id', true)}, ${occ('lg', 'a.season DESC, a.id DESC', true)}
        SELECT t.player_id, p.slug, t.attempts, t.goals,
               fa.match_id AS fa_m, fa.opp AS fa_o, la.match_id AS la_m, la.opp AS la_o,
               fg.match_id AS fg_m, fg.opp AS fg_o, lg.match_id AS lg_m, lg.opp AS lg_o, (fg.player_id IS NOT NULL) AS has_goal
          FROM totals t JOIN players p ON p.id = t.player_id LEFT JOIN fa ON fa.player_id = t.player_id
          LEFT JOIN la ON la.player_id = t.player_id LEFT JOIN fg ON fg.player_id = t.player_id LEFT JOIN lg ON lg.player_id = t.player_id
         WHERE t.attempts > 0 ORDER BY t.attempts DESC, t.attempts DESC, p.display_name, t.player_id`);
      const byAtt = sirenRows.slice(0, 50);
      const byGoals = sirenRows.filter((r) => r.goals > 0).sort((a, b) => b.goals - a.goals).slice(0, 50);
      const flagA = (r) => r.fa_m === null || r.fa_o === null || (r.la_m !== r.fa_m && (r.la_m === null || r.la_o === null));
      const flagG = (r) => r.has_goal && (r.fg_m === null || r.fg_o === null || (r.lg_m !== r.fg_m && (r.lg_m === null || r.lg_o === null)));
      R.after_the_siren = { players_total: sirenRows.length, attempts_board_rows: byAtt.length, goals_board_rows: byGoals.length,
        attempts_board_rows_with_null_match_or_opponent: byAtt.filter(flagA).map((r) => `/players/${r.slug}-${r.player_id}`),
        goals_board_rows_with_null_match_or_opponent: byGoals.filter(flagG).map((r) => `/players/${r.slug}-${r.player_id}`),
        attempts_board_no_match_count: byAtt.filter((r) => r.fa_m === null).length,
        attempts_board_no_opponent_count: byAtt.filter((r) => r.fa_o === null).length,
        flagged_detail: byAtt.filter(flagA).concat(byGoals.filter(flagG)).map((r) => ({ player: `/players/${r.slug}-${r.player_id}`,
          first_attempt_match_null: r.fa_m === null, first_attempt_opponent_null: r.fa_o === null, last_attempt_match_null: r.la_m === null,
          last_attempt_opponent_null: r.la_o === null, first_goal_match_null: r.has_goal ? r.fg_m === null : null,
          first_goal_opponent_null: r.has_goal ? r.fg_o === null : null, last_goal_match_null: r.has_goal ? r.lg_m === null : null })) };

      // ---- /records/coaches, /records/family, /records/father-son ----------------------------------------------------
      const coachRows = await tx`
        SELECT c.id, c.display_name, count(mc.match_id)::int AS games,
               count(*) FILTER (WHERE m.winner_club_id = mc.club_id)::int AS wins,
               count(*) FILTER (WHERE m.id IS NOT NULL AND m.winner_club_id IS NULL)::int AS draws
          FROM coaches c LEFT JOIN match_coaches mc ON mc.coach_id = c.id LEFT JOIN matches m ON m.id = mc.match_id
         GROUP BY c.id, c.display_name ORDER BY count(mc.match_id) DESC, c.display_name`;
      const top50 = coachRows.slice(0, 50);
      const pct = (r) => (r.games > 0 ? ((r.wins + r.draws * 0.5) * 100) / r.games : null);
      const qualified = coachRows.filter((r) => r.games >= 50).sort((a, b) => pct(b) - pct(a)).slice(0, 50);
      R.records_coaches = { coaches_total: coachRows.length, zero_game_coaches_total: coachRows.filter((r) => r.games === 0).length,
        games_board: { rows: top50.length, win_pct_null: top50.filter((r) => pct(r) === null).length, win_pct_zero: top50.filter((r) => pct(r) === 0).length },
        win_pct_board_min50: { rows: qualified.length, win_pct_null: 0, win_pct_zero: qualified.filter((r) => pct(r) === 0).length,
          lowest_in_board: Math.min(...qualified.map(pct)) } };
      const [fam] = await tx`WITH m AS (SELECT family_key, person_a_player_id AS player_id FROM player_relationships
            WHERE relationship = 'sibling' AND family_key IS NOT NULL AND person_a_player_id IS NOT NULL
            UNION SELECT family_key, person_b_player_id FROM player_relationships
            WHERE relationship = 'sibling' AND family_key IS NOT NULL AND person_b_player_id IS NOT NULL)
          SELECT count(DISTINCT family_key)::int AS families, count(DISTINCT player_id)::int AS players FROM m`;
      const fs2 = await tx`
        WITH sides AS (SELECT r.id, CASE WHEN r.person_a_role = 'father' THEN r.person_a_player_id ELSE r.person_b_player_id END AS f,
                              CASE WHEN r.person_a_role = 'son' THEN r.person_a_player_id ELSE r.person_b_player_id END AS s
                         FROM player_relationships r WHERE r.relationship = 'parent_child')
        SELECT count(*)::int AS pairs, count(*) FILTER (WHERE f IS NULL OR s IS NULL)::int AS one_side_unlinked,
               count(*) FILTER (WHERE f IS NOT NULL AND s IS NOT NULL)::int AS both_linked,
               count(*) FILTER (WHERE (SELECT games FROM player_career_stats WHERE player_id = f) IS NULL
                                   OR (SELECT games FROM player_career_stats WHERE player_id = s) IS NULL)::int AS combined_games_null
          FROM sides`;
      R.records_family = fam;
      R.records_father_son = fs2[0];

      // ---- Awards ----------------------------------------------------------------------------------------------------
      const awards = await tx`
        SELECT a.slug, a.name, a.category::text AS category, a.first_season, a.last_season,
               count(w.id) FILTER (WHERE w.status = 'active')::int AS winners,
               count(DISTINCT w.season) FILTER (WHERE w.status = 'active')::int AS seasons,
               count(*) FILTER (WHERE w.status = 'active' AND w.votes IS NOT NULL)::int AS votes_recorded,
               count(*) FILTER (WHERE w.status = 'active' AND w.votes IS NULL)::int AS votes_null,
               count(*) FILTER (WHERE w.status = 'active' AND w.season IS NULL)::int AS season_null,
               count(*) FILTER (WHERE w.status = 'active' AND w.position IS NOT NULL)::int AS positions,
               (SELECT count(*) FROM award_nominations n WHERE n.award_id = a.id)::int AS nominations
          FROM awards a LEFT JOIN award_winners w ON w.award_id = a.id GROUP BY a.id ORDER BY a.category, a.name`;
      const pickA = (f) => awards.filter((a) => a.slug !== 'brownlow-medal' && a.winners > 0 && f(a));
      const [noVoteMatch] = await tx`SELECT count(*)::int AS n FROM award_winners WHERE status = 'active'
         AND COALESCE(lower(player_name_raw), '') LIKE ${'%zzzzqx%'}`;
      R.awards = { all: awards.map((a) => ({ ...a, route: `/awards/${a.slug}` })),
        brownlow_medal_redirect: { url: '/awards/brownlow-medal', expect: '308 -> /brownlow' },
        unknown_slug: '/awards/not-an-award-zz', filter_no_result: { url: '/awards/rising-star?q=zzzzqx', winners_matching: noVoteMatch.n },
        mixed_votes: pickA((a) => a.votes_recorded > 0 && a.votes_null > 0).map((a) => ({ slug: a.slug, recorded: a.votes_recorded, null: a.votes_null })),
        no_votes_at_all: pickA((a) => a.votes_recorded === 0).slice(0, 4).map((a) => ({ slug: a.slug, winners: a.winners, null: a.votes_null })),
        honour_team_awards: pickA((a) => a.category === 'honour_team').map((a) => ({ slug: a.slug, winners: a.winners, seasons: a.seasons, positions: a.positions })) };

      // Rising Star nominations, the page's own parse (shownStats from parseStatLine).
      const rsId = (await tx`SELECT id FROM awards WHERE slug = 'rising-star'`)[0]?.id;
      const nominations = rsId
        ? await tx`SELECT n.id, n.season, n.round_number, n.stat_line::text AS stat_text, n.is_winner, n.is_ineligible
             FROM award_nominations n WHERE n.award_id = ${rsId} ORDER BY n.season, n.round_number NULLS LAST, n.id` : [];
      const bySeason = new Map();
      for (const n of nominations) { if (!bySeason.has(n.season)) bySeason.set(n.season, []); bySeason.get(n.season).push(n); }
      const rsSeasons = [...bySeason.entries()].map(([season, rows]) => {
        const parsed = rows.map((r) => parseStatLine(r.stat_text));
        const shown = STATS.filter((k) => parsed.some((p) => p?.[k] !== undefined));
        const cells = rows.length * shown.length;
        const present = parsed.reduce((s, p) => s + (p ? shown.filter((k) => p[k] !== undefined).length : 0), 0);
        return { season, nominations: rows.length, shown_stats: shown.length, shown_missing: STATS.filter((k) => !shown.includes(k)),
          null_cells: cells - present, round_null: rows.filter((r) => r.round_number === null).length,
          stat_line_null: parsed.filter((p) => p === null).length, ineligible: rows.filter((r) => r.is_ineligible).length,
          winners: rows.filter((r) => r.is_winner).length };
      }).sort((a, b) => a.season - b.season);
      const rsMax = Math.max(...rsSeasons.map((s) => s.season));
      const hasWinnerRows = (await tx`SELECT count(*)::int AS n FROM award_winners w JOIN awards a ON a.id = w.award_id
         WHERE a.slug = 'rising-star' AND w.status = 'active' AND w.season = 1900`)[0].n;
      R.rising_star = { seasons_total: rsSeasons.length, first: rsSeasons[0]?.season, last: rsMax,
        short_shown_stats_with_null_cells: rsSeasons.filter((s) => s.shown_stats < 8 && s.null_cells > 0).slice(0, 4),
        full_shown_stats: rsSeasons.filter((s) => s.shown_stats === 8).slice(-2),
        seasons_with_null_round: rsSeasons.filter((s) => s.round_null > 0).slice(0, 4),
        seasons_with_null_stat_line: rsSeasons.filter((s) => s.stat_line_null > 0).slice(0, 4),
        seasons_with_ineligible: rsSeasons.filter((s) => s.ineligible > 0).slice(0, 4),
        shown_stats_distribution: rsSeasons.reduce((m, s) => ((m[s.shown_stats] = (m[s.shown_stats] || 0) + 1), m), {}),
        seasons_with_null_cells: rsSeasons.filter((s) => s.null_cells > 0).map((s) => ({ season: s.season, nominations: s.nominations,
          shown_stats: s.shown_stats, null_cells: s.null_cells, stat_line_null: s.stat_line_null })),
        earliest_season_shown: rsSeasons.slice(0, 2),
        nominations_round_null_total: nominations.filter((n) => n.round_number === null).length,
        nominations_stat_line_null_total: nominations.filter((n) => parseStatLine(n.stat_text) === null).length,
        empty_season_404: { url: '/awards/rising-star/1900', nominations: bySeason.get(1900)?.length ?? 0, award_winner_rows: hasWinnerRows } };
      // Honour-team award seasons (award_winners with position), and a plain award season.
      const teamAward = awards.find((a) => a.category === 'honour_team' && a.winners > 0);
      const plain = awards.find((a) => a.slug !== 'brownlow-medal' && a.slug !== 'rising-star' && a.category === 'award' && a.winners > 0);
      const seasonsOf = async (slug) => (await tx`
        SELECT w.season, count(*)::int AS members, count(*) FILTER (WHERE w.position IS NOT NULL)::int AS positions
          FROM award_winners w JOIN awards a ON a.id = w.award_id
         WHERE a.slug = ${slug} AND w.status = 'active' AND w.season IS NOT NULL GROUP BY w.season ORDER BY w.season DESC`);
      R.award_seasons = {
        honour_team_award: teamAward && { slug: teamAward.slug, with_positions: (await seasonsOf(teamAward.slug)).filter((s) => s.positions > 0).slice(0, 3)
          .map((s) => ({ ...s, route: `/awards/${teamAward.slug}/${s.season}` })) },
        plain_award: plain && { slug: plain.slug, latest: (await seasonsOf(plain.slug)).slice(0, 2).map((s) => ({ ...s, route: `/awards/${plain.slug}/${s.season}` })) },
        brownlow_medal_redirect: { url: '/awards/brownlow-medal/2003', expect: '308 -> /brownlow/2003' },
        empty_season_404_plain: plain && { url: `/awards/${plain.slug}/1800`, rows: (await tx`SELECT count(*)::int AS n FROM award_winners w JOIN awards a ON a.id = w.award_id
          WHERE a.slug = ${plain.slug} AND w.season = 1800 AND w.status = 'active'`)[0].n } };

      // ---- /brownlow, /brownlow/[year] ------------------------------------------------------------------------------
      const years = await tx.unsafe(`
        SELECT b.season, count(*) FILTER (WHERE b.votes > 0)::int AS rows,
               count(*) FILTER (WHERE b.votes > 0 AND b.is_winner)::int AS winners,
               count(*) FILTER (WHERE b.votes > 0 AND b.is_ineligible)::int AS ineligible,
               count(*) FILTER (WHERE b.votes > 0 AND b.games IS NULL)::int AS games_null,
               count(*) FILTER (WHERE b.votes > 0 AND b.games = 0)::int AS games_zero,
               count(*) FILTER (WHERE b.votes > 0 AND b.vote_rank IS NULL)::int AS vote_rank_null
          FROM brownlow_season_votes b WHERE ${acc('b.season')} GROUP BY b.season ORDER BY b.season`);
      const y2003 = await tx.unsafe(`SELECT p.slug, p.id, b.votes FROM brownlow_season_votes b JOIN players p ON p.id = b.player_id
          WHERE b.season = 2003 AND b.is_winner AND ${acc('b.season')} ORDER BY p.sort_name`);
      const states = await tx.unsafe(`
        SELECT s.year, s.status::text AS season_status,
               CASE WHEN ${naSql('s.year')} THEN 'not_applicable' WHEN ${acc('s.year')}
                      AND EXISTS (SELECT 1 FROM brownlow_season_votes bv WHERE bv.season = s.year) THEN 'complete' ELSE 'pending' END AS state,
               (SELECT count(*) FROM brownlow_season_votes bv WHERE bv.season = s.year)::int AS raw_rows
          FROM seasons s WHERE s.year >= 1924 ORDER BY s.year`);
      const leadersRows = await tx`
        SELECT row_number() OVER (ORDER BY c.brownlow_votes DESC, p.sort_name)::int AS pos, p.slug, p.id,
               c.brownlow_votes AS votes, c.brownlow_medals AS medals, c.games
          FROM player_career_stats c JOIN players p ON p.id = c.player_id WHERE c.brownlow_votes > 0`;
      const winnersRows = await tx.unsafe(`
        SELECT b.season, p.slug, p.id, cl.slug AS club_slug
          FROM (SELECT * FROM brownlow_season_votes WHERE ${acc('brownlow_season_votes.season')}) b JOIN players p ON p.id = b.player_id
          LEFT JOIN player_season_stats ps ON ps.player_id = b.player_id AND ps.season = b.season
          LEFT JOIN clubs cl ON cl.id = COALESCE(b.club_id, ps.primary_club_id) WHERE b.is_winner ORDER BY b.season DESC, p.sort_name`);
      const clubCounts = {};
      for (const w of winnersRows) if (w.club_slug) clubCounts[w.club_slug] = (clubCounts[w.club_slug] || 0) + 1;
      const clubTop = Object.entries(clubCounts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([slug, winners]) => ({ slug, winners, url: `/brownlow?club=${slug}` }));
      const sharedSeasons = [...Object.entries(winnersRows.reduce((m, w) => ((m[w.season] = (m[w.season] || 0) + 1), m), {}))].filter(([, n]) => n > 1).map(([s, n]) => ({ season: Number(s), winners: n }));
      const [medalNull] = await tx`SELECT count(*) FILTER (WHERE brownlow_medals IS NULL)::int AS medals_null FROM player_career_stats WHERE brownlow_votes > 0`;
      const med0 = leadersRows.filter((l) => l.medals === 0);
      const pick = (f) => years.filter(f);
      R.brownlow = {
        accepted_years_with_votes: years.length, first_year: years[0]?.season, last_year: years[years.length - 1]?.season,
        winners_rows_total: winnersRows.length, winners_with_no_club_slug: winnersRows.filter((w) => w.club_slug === null).map((w) => ({ season: w.season, player: `${w.slug}-${w.id}` })),
        winners_shared_seasons: sharedSeasons, winners_club_filters: clubTop,
        winners_empty_filter: { url: '/brownlow?q=zzzzqx', rows: winnersRows.filter((w) => /zzzzqx/.test(w.slug)).length },
        leaders_total: leadersRows.length, leaders_medals_null: medalNull.medals_null,
        leaders_empty_filters: [{ url: '/brownlow?lq=zzzzqx', rows: leadersRows.filter((l) => /zzzzqx/.test(l.slug)).length },
          { url: '/brownlow?lmedals_min=10', rows: leadersRows.filter((l) => l.medals >= 10).length }],
        leaders_medals_zero: { total: med0.length, in_top50_shown: med0.filter((l) => l.pos <= 50).length,
          first_three: med0.slice(0, 3).map((l) => ({ pos: l.pos, player: `${l.slug}-${l.id}`, votes: l.votes, games: l.games })),
          filter_url: '/brownlow?lmedals_max=0' },
        year_2003: { row: years.find((y) => y.season === 2003), winners: y2003.map((w) => `${w.slug}-${w.id}`), route: '/brownlow/2003' },
        year_1924: years.find((y) => y.season === 1924) ?? null,
        years_with_ineligible: pick((y) => y.ineligible > 0).slice(-4).concat(pick((y) => y.ineligible > 0).slice(0, 1)),
        years_with_games_null: pick((y) => y.games_null > 0).map((y) => ({ season: y.season, rows: y.rows, games_null: y.games_null })).slice(0, 6),
        years_with_games_zero: pick((y) => y.games_zero > 0).map((y) => ({ season: y.season, rows: y.rows, games_zero: y.games_zero })).slice(0, 6),
        years_with_vote_rank_null: pick((y) => y.vote_rank_null > 0).map((y) => ({ season: y.season, rows: y.rows, vote_rank_null: y.vote_rank_null })).slice(0, 6),
        years_no_winner_row: pick((y) => y.winners === 0).map((y) => y.season),
        states_not_applicable_404: states.filter((s) => s.state === 'not_applicable').map((s) => s.year),
        states_pending_404: states.filter((s) => s.state === 'pending').map((s) => ({ year: s.year, season_status: s.season_status, raw_rows: s.raw_rows })),
        empty_year_404_pre1924: { url: '/brownlow/1900', note: 'parseSeason ok; no accepted rows' } };

      // ---- /hall-of-fame, /honour-teams -------------------------------------------------------------------------------
      const [hof] = await tx`SELECT count(*)::int AS total, count(*) FILTER (WHERE player_id IS NOT NULL)::int AS linked,
          count(*) FILTER (WHERE removed_year IS NOT NULL)::int AS removed, count(*) FILTER (WHERE category IS NULL)::int AS category_null,
          count(*) FILTER (WHERE inducted_year IS NULL)::int AS inducted_null, count(*) FILTER (WHERE name ILIKE ${'%zzzzqx%'})::int AS q_empty
          FROM hall_of_fame WHERE status = 'active'`;
      const hofCats = await tx`SELECT category, count(*)::int AS n FROM hall_of_fame WHERE status = 'active' AND category IS NOT NULL
         GROUP BY category ORDER BY n DESC LIMIT 4`;
      R.hall_of_fame = { ...hof, categories: hofCats, empty_filter_url: '/hall-of-fame?q=zzzzqx' };
      const teams = await tx`SELECT team_name, count(*)::int AS members, count(*) FILTER (WHERE player_id IS NOT NULL)::int AS linked,
          count(*) FILTER (WHERE position IS NOT NULL)::int AS positions FROM honour_team_members WHERE status = 'active'
          GROUP BY team_name ORDER BY team_name`;
      R.honour_teams = { all: teams.map((t) => ({ ...t, slug: honourSlug(t.team_name), route: `/honour-teams/${honourSlug(t.team_name)}` })),
        unknown_slug: '/honour-teams/not-a-team-zz' };

      // ---- P2 player profiles: Brownlow absent states (P4-I-1 (d)) ---------------------------------------------------
      const stateRows = await tx.unsafe(`
        WITH ranked AS (SELECT p.id, p.slug, row_number() OVER (ORDER BY c.games DESC, c.brownlow_votes DESC)::int AS rn
                          FROM players p JOIN player_career_stats c ON c.player_id = p.id),
        s AS (SELECT ps.player_id, ps.season, ps.brownlow_votes, se.status::text AS season_status,
                CASE WHEN ps.brownlow_status::text = 'not_applicable' THEN 'not_applicable'
                     WHEN ps.brownlow_status::text = 'not_collected' THEN 'not_collected'
                     WHEN ps.brownlow_status::text = 'pending' AND se.status::text = 'complete' THEN 'pending_in_complete_season'
                     WHEN ps.brownlow_status::text = 'pending' THEN 'pending_other_season'
                     WHEN ps.brownlow_status::text = 'complete' AND ps.brownlow_votes IS NULL THEN 'complete_null_votes'
                     WHEN ps.brownlow_status::text = 'complete' AND ps.brownlow_votes = 0 THEN 'complete_zero_votes'
                     WHEN ps.brownlow_status::text = 'complete' THEN 'complete_with_votes'
                     ELSE 'other_' || ps.brownlow_status::text END AS state
                FROM player_season_stats ps JOIN seasons se ON se.year = ps.season),
        counts AS (SELECT state, count(*)::int AS rows, count(DISTINCT player_id)::int AS players FROM s GROUP BY state),
        cand AS (SELECT s.state, r.slug || '-' || r.id AS route_slug, r.rn, s.season, s.season_status,
                        row_number() OVER (PARTITION BY s.state ORDER BY r.rn, s.season) AS k
                   FROM s JOIN ranked r ON r.id = s.player_id)
        SELECT 'count' AS kind, state, rows, players, NULL::text AS route_slug, NULL::int AS rn, NULL::int AS season, NULL::text AS season_status FROM counts
        UNION ALL SELECT 'cand', state, NULL, NULL, route_slug, rn, season, season_status FROM cand WHERE k <= 3
        ORDER BY 1, 2, 6`);
      const stateOut = {};
      for (const r of stateRows) {
        stateOut[r.state] = stateOut[r.state] || { rows: 0, players: 0, candidates: [] };
        if (r.kind === 'count') { stateOut[r.state].rows = r.rows; stateOut[r.state].players = r.players; }
        else stateOut[r.state].candidates.push({ route: `/players/${r.route_slug}`, rn: r.rn, season: r.season, season_status: r.season_status, prebuilt500: r.rn <= 500 });
      }
      R.player_brownlow_states = stateOut;
      R.player_brownlow_states_absent_on_dev = ['not_applicable', 'not_collected', 'pending_in_complete_season', 'pending_other_season',
        'complete_null_votes', 'complete_zero_votes', 'complete_with_votes'].filter((k) => !stateOut[k]);
      const control = await tx`SELECT slug || '-' || id AS route_slug FROM players WHERE slug = 'martin-leslie' AND id = 9175`;
      R.p4_i_15_control = { route: '/players/martin-leslie-9175', exists: control.length === 1 };

      // ---- Cold player slugs: continue the P3 ordering from row 2025 -------------------------------------------------
      R.cold = await tx`
        WITH ranked AS (SELECT p.id, p.slug, c.games, c.brownlow_votes,
                               row_number() OVER (ORDER BY c.games DESC, c.brownlow_votes DESC) AS rn
                          FROM players p JOIN player_career_stats c ON c.player_id = p.id)
        SELECT slug || '-' || id AS route_slug, rn::int AS rn, games, brownlow_votes FROM ranked
         WHERE rn > 2024 AND (slug || '-' || id) NOT IN ${tx(USED)} ORDER BY rn LIMIT 12`;
      return { db, ...R };
    });
    console.log(JSON.stringify({ at: new Date().toISOString(), ...out }, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
