// deploy | ISSUE-388 P5 DEV read-only lookup of route instances
'use strict';
// ISSUE-388 P5 (12 Dec 2026): READ-ONLY, DB-ONLY lookup on afldb_dev in one READ ONLY transaction that asserts
// current_database() = 'afldb_dev'. Prints JSON only; never a DSN or a secret. NO HTTP request of any kind (plan 15.6).
//   ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100 \
//     'PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH node - /home/arm/projects/afldb' < dev-instances.cjs
// Mirrors the page queries of /players, /players/compare, /matches/[id], /venues/[slug]/matches, /match-search and
// /grid-solver so each instance proves what the P5 plan needs. NULLs are counted with IS NULL, never coalesced to 0.
//
// Cold player slugs (continuing the P4 ordering after rn 2036; none used in P1-P4); assignment:
//   COLD_ASSIGNMENT (printed under R.cold_assignment): FR, SD, CA, cand `site-design-check`, E8 loopback, E8 DEV, 2 spares.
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

// src/db/queries/brownlow-readiness.ts brownlowAcceptedSql(): constant internal SQL (a column name only).
const acc = (s) => `(
    NOT EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${s}
      AND av.coverage = 'not_applicable')
    AND (EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = 'brownlow_season_total' AND av.season = ${s}
      AND av.coverage = 'complete')
      OR EXISTS (SELECT 1 FROM brownlow_season_authority ba WHERE ba.season = ${s} AND ba.published_revision IS NOT NULL))
  )`;
// src/lib/site-settings.ts fromStore()
const fromStore = (v) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return v; } };
const b64 = (o) => Buffer.from(JSON.stringify(o), 'utf8').toString('base64url'); // = encodeUrlState (ASCII JSON)
const ERA = ['behinds', 'kicks', 'handballs', 'disposals', 'marks', 'tackles', 'hitouts'];
const LS = `('unique','resolved')`;
// P1b/P2/P3/P4 captured slugs (P4 tool USED + p2/p3/p4 instances.json cold lists).
const USED = ['alan-ruthven-174', 'david-mcmahon-3538', 'alex-witherden-359', 'maurie-sheahan-9360', 'don-gross-3851',
  'chris-dawes-2756', 'percy-scown-10426', 'ryan-schoenmakers-11592', 'tom-morrow-12622', 'george-bell-4869',
  'orazio-fantasia-10131', 'oscar-allen-10138', 'steven-lawrence-12092', 'jim-thoms-7199', 'tom-de-koning-12518',
  'beau-waters-1063', 'arthur-edwards-783', 'doug-williams-3974', 'dick-abikhair-3726', 'mark-seaby-9132',
  'mark-hutchings-9091', 'joe-poulter-7380', 'xavier-ellis-13240', 'norm-cockram-10031', 'lee-spurr-8461',
  'ernie-walton-4247', 'lachlan-murphy-8371', 'haydn-bunton-5744', 'darrel-baldock-3311', 'fred-goldsmith-4568',
  'jock-cordner-7275', 'paul-harrison-10297', 'john-chick-7481', 'rod-vernon-11192', 'chris-yarran-2814',
  'kevin-mcmahon-8258', 'leo-ryan-8605', 'daniel-pratt-3248'];
// Match ids already loaded in P1-P4 evidence (grep of p1a..p4 evidence for /matches/<id>), plus the P5 candidates.
const USED_MATCHES = [16592, 16691, 16774, 4866];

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
      const I = []; // route | instance | purpose | justification
      const add = (route, instance, purpose, justification) => I.push({ route, instance, purpose, justification });

      // ---- Grid Solver audience (read-only) ---------------------------------------------------------------------------
      const aud = await tx`SELECT value, updated_at FROM site_settings WHERE key = 'grid_solver.audience'`;
      const decoded = aud.length ? fromStore(aud[0].value) : null;
      R.grid_audience = { rows: aud.length, raw_json_type: aud.length ? typeof aud[0].value : null, decoded,
        effective_is_public: decoded === 'public', updated_at: aud[0]?.updated_at ?? null };

      // ---- 5.4 witnesses -----------------------------------------------------------------------------------------------
      const seasonsTop = await tx`SELECT year, status::text AS status FROM seasons ORDER BY year DESC LIMIT 4`;
      const maxYear = seasonsTop[0].year;
      const [s1964] = await tx`SELECT year, status::text AS status FROM seasons WHERE year = 1964`;
      const [fitz] = await tx`SELECT id, slug, name FROM clubs WHERE slug = 'fitzroy'`;
      const acceptedYears = (await tx.unsafe(`SELECT s.year FROM seasons s WHERE ${acc('s.year')} ORDER BY s.year`)).map((r) => r.year);
      const [b2003] = await tx`SELECT count(*) FILTER (WHERE votes > 0)::int AS rows, count(*) FILTER (WHERE is_winner)::int AS winners
         FROM brownlow_season_votes WHERE season = 2003`;
      R.witnesses = { recent_seasons: seasonsTop, season_1964: s1964 ?? null, club_fitzroy: fitz ?? null,
        brownlow_2003: { accepted: acceptedYears.includes(2003), ...b2003 } };
      add('/seasons/1964, /clubs/fitzroy, /brownlow/2003', '/seasons/1964  /clubs/fitzroy  /brownlow/2003', '5.4 witness set',
        `seasons 1964 ${s1964 ? s1964.status : 'ABSENT'}; clubs fitzroy ${fitz ? `id ${fitz.id}` : 'ABSENT'}; Brownlow 2003 accepted=${acceptedYears.includes(2003)}, ${b2003.rows} vote rows, ${b2003.winners} winner(s)`);

      // ---- honours total, exactly getPlayerHonours (awards.ts) ----------------------------------------------------------
      const honours = (ids) => tx`
        SELECT p.id,
          (SELECT count(*)::int FROM (SELECT a.id FROM award_winners w JOIN awards a ON a.id = w.award_id
             WHERE w.player_id = p.id AND w.status = 'active' AND w.link_status_value IN ('unique','resolved')
               AND a.slug NOT IN ('all-australian','brownlow-medal') GROUP BY a.id) q) AS awards,
          (SELECT count(*)::int FROM award_nominations n WHERE n.player_id = p.id AND n.link_status_value IN ('unique','resolved')) AS nominations,
          (SELECT count(*)::int FROM award_winners w JOIN awards a ON a.id = w.award_id WHERE w.player_id = p.id AND a.slug = 'all-australian'
             AND w.status = 'active' AND w.link_status_value IN ('unique','resolved')) AS all_australian,
          (SELECT count(*)::int FROM (
             SELECT cp.season::int AS season, c.name, c.slug, cp.role::text AS role FROM captaincies cp JOIN clubs c ON c.id = cp.club_id
              WHERE cp.player_id = p.id AND cp.link_status_value IN ('unique','resolved') AND cp.season < 2027
             UNION SELECT DISTINCT l.season::int, lc.name, lc.slug, 'Captain'::text FROM club_leadership l JOIN clubs lc ON lc.id = l.club_id
              WHERE l.player_id = p.id AND l.role = 'captain' AND l.status <> 'void' AND l.season >= 2027) q) AS captaincies,
          (SELECT count(*)::int FROM (SELECT 1 FROM hall_of_fame WHERE player_id = p.id AND status = 'active'
             AND link_status_value IN ('unique','resolved') LIMIT 1) q) AS hof,
          (SELECT count(*)::int FROM honour_team_members WHERE player_id = p.id AND status = 'active'
             AND link_status_value IN ('unique','resolved')) AS teams,
          (SELECT count(*)::int FROM (SELECT 1 FROM player_achievements a WHERE a.player_id = p.id AND a.achievement_type = 'first_kick_goal'
             AND a.status = 'active' AND a.link_status_value IN ('unique','resolved') LIMIT 1) q) AS fkg
        FROM players p WHERE p.id = ANY(${ids}::int[])`;
      const hTotal = (h) => h.awards + h.nominations + h.all_australian + h.captaincies + h.hof + h.teams + h.fkg;

      // ---- /players/compare --------------------------------------------------------------------------------------------
      const profile = async (id) => {
        const [r] = await tx`SELECT p.id, p.slug, p.display_name, c.games, c.debut_season, c.final_season,
            c.behinds IS NULL AS behinds_null, c.kicks IS NULL AS kicks_null, c.handballs IS NULL AS handballs_null,
            c.disposals IS NULL AS disposals_null, c.marks IS NULL AS marks_null, c.tackles IS NULL AS tackles_null,
            c.hitouts IS NULL AS hitouts_null FROM players p LEFT JOIN player_career_stats c ON c.player_id = p.id WHERE p.id = ${id}`;
        if (!r) return null;
        const nulls = ERA.filter((k) => r[`${k}_null`]);
        return { id: r.id, slug: r.slug, name: r.display_name, games: r.games, span: [r.debut_season, r.final_season],
          era_stats_null: nulls, era_stats_recorded: ERA.filter((k) => !nulls.includes(k)) };
      };
      const overlap = async (a, b) => {
        const rows = await tx`SELECT (s1.club_id = s2.club_id) AS together, count(*)::int AS n, min(m.season)::int AS from_s, max(m.season)::int AS to_s,
            min(m.id)::int AS first_match, max(m.id)::int AS last_match
          FROM player_match_stats s1 JOIN player_match_stats s2 ON s2.match_id = s1.match_id JOIN matches m ON m.id = s1.match_id
         WHERE s1.player_id = ${a} AND s2.player_id = ${b} GROUP BY 1`;
        const t = rows.find((r) => r.together), o = rows.find((r) => !r.together);
        return { teammates: t?.n ?? 0, teammates_span: t ? [t.from_s, t.to_s] : null, opponents: o?.n ?? 0,
          opponents_span: o ? [o.from_s, o.to_s] : null, sample_match: (o ?? t)?.last_match ?? null };
      };
      const pair = async (a, b) => {
        const [pa, pb] = [await profile(a), await profile(b)];
        const gaps = pa && pb ? ERA.filter((k) => pa.era_stats_null.includes(k) !== pb.era_stats_null.includes(k)) : null;
        const comparable = pa && pb ? ERA.filter((k) => !pa.era_stats_null.includes(k) && !pb.era_stats_null.includes(k)) : null;
        return { a: pa, b: pb, gaps, comparable, overlap: pa && pb ? await overlap(a, b) : null };
      };
      const dyer = await pair(6244, 3786);
      const hh = await honours([6244, 3786]);
      R.compare_6244_3786 = { ...dyer, honours_total: Object.fromEntries(hh.map((h) => [h.id, hTotal(h)])) };
      const fullStats = ERA.map((k) => `c.${k} IS NOT NULL`).join(' AND ');
      const modern = await tx.unsafe(`
        WITH cand AS (SELECT c.player_id FROM player_career_stats c WHERE c.debut_season >= 2005 AND c.games >= 150 AND ${fullStats}
                       ORDER BY c.games DESC, c.player_id LIMIT 80)
        SELECT s1.player_id AS a, s2.player_id AS b, count(*) FILTER (WHERE s1.club_id = s2.club_id)::int AS together,
               count(*) FILTER (WHERE s1.club_id <> s2.club_id)::int AS against
          FROM player_match_stats s1 JOIN player_match_stats s2 ON s2.match_id = s1.match_id AND s2.player_id > s1.player_id
         WHERE s1.player_id IN (SELECT player_id FROM cand) AND s2.player_id IN (SELECT player_id FROM cand) GROUP BY 1, 2
        HAVING count(*) FILTER (WHERE s1.club_id = s2.club_id) >= 20 AND count(*) FILTER (WHERE s1.club_id <> s2.club_id) >= 20
         ORDER BY least(count(*) FILTER (WHERE s1.club_id = s2.club_id), count(*) FILTER (WHERE s1.club_id <> s2.club_id)) DESC, 1, 2 LIMIT 3`);
      const mp = modern[0] ? await pair(modern[0].a, modern[0].b) : null;
      R.compare_modern_pair = { candidates: modern, chosen: mp };
      const never = await tx.unsafe(`
        SELECT c.player_id AS id, c.games FROM player_career_stats c
         WHERE c.debut_season >= 2005 AND c.games >= 150 AND ${fullStats}
           AND NOT EXISTS (SELECT 1 FROM player_match_stats x JOIN player_match_stats y ON y.match_id = x.match_id
                            WHERE x.player_id = 6244 AND y.player_id = c.player_id)
         ORDER BY c.games DESC, c.player_id LIMIT 3`);
      const cross = never[0] ? await pair(6244, never[0].id) : null;
      R.compare_cross_era = { candidates: never, chosen: cross };
      const candIds = (await tx.unsafe(`SELECT c.player_id AS id FROM player_career_stats c WHERE c.debut_season >= 2005 AND c.games >= 100
          AND ${fullStats} ORDER BY c.games DESC, c.player_id LIMIT 300`)).map((r) => r.id);
      const hc = await honours(candIds);
      const noHon = hc.filter((h) => hTotal(h) === 0).map((h) => h.id);
      const noHonRows = [];
      for (const id of noHon.slice(0, 12)) {
        const o = mp ? await overlap(mp.a.id, id) : null;
        noHonRows.push({ player: await profile(id), overlap_with_pair_a: o });
      }
      noHonRows.sort((x, y) => ((y.overlap_with_pair_a?.opponents ?? 0) + (y.overlap_with_pair_a?.teammates ?? 0))
        - ((x.overlap_with_pair_a?.opponents ?? 0) + (x.overlap_with_pair_a?.teammates ?? 0)));
      R.compare_no_honours = { candidates_scanned: candIds.length, with_zero_honours: noHon.length, top: noHonRows.slice(0, 3) };
      const pu = (p) => `${p.slug}-${p.id}`;
      if (dyer.a && dyer.b) {
        add('/players/compare', '/players/compare?a=6244&b=3786', 'pre-1965 pair (plan candidate)',
          `${pu(dyer.a)} (${dyer.a.span.join('-')}) and ${pu(dyer.b)} (${dyer.b.span.join('-')}) exist; NULL era stats a=[${dyer.a.era_stats_null}] b=[${dyer.b.era_stats_null}]; `
          + `comparable=[${dyer.comparable}] gaps=[${dyer.gaps}]; shared as opponents ${dyer.overlap.opponents} (${dyer.overlap.opponents_span}), teammates ${dyer.overlap.teammates}; honours totals ${JSON.stringify(R.compare_6244_3786.honours_total)}`);
      }
      if (mp) {
        const n = mp.overlap;
        add('/players/compare', `/players/compare?a=${mp.a.id}&b=${mp.b.id}`, 'modern pair, full statistics; rel=teammates|opponents; basis=per_game|best',
          `${mp.a.name} (${mp.a.games} g, ${mp.a.span.join('-')}) v ${mp.b.name} (${mp.b.games} g, ${mp.b.span.join('-')}); all 7 era stats recorded for both (comparable=${mp.comparable.length}, gaps=${mp.gaps.length}); shared teammates ${n.teammates} (${n.teammates_span}), opponents ${n.opponents} (${n.opponents_span})`);
      }
      if (cross) {
        add('/players/compare', `/players/compare?a=6244&b=${cross.b.id}`, 'cross-era pair that never met, era gaps',
          `${cross.a.name} v ${cross.b.name} (${cross.b.span.join('-')}); shared matches ${cross.overlap.teammates + cross.overlap.opponents}; gaps=[${cross.gaps}] (${cross.gaps.length}); comparable=[${cross.comparable}]`);
      }
      if (noHonRows[0]) {
        const h = noHonRows[0], o = h.overlap_with_pair_a;
        add('/players/compare', `/players/compare?a=${mp ? mp.a.id : ''}&b=${h.player.id}`, 'a player with no linked honours (b side, "No linked award or selection rows.")',
          `${h.player.name} (${pu(h.player)}, ${h.player.games} g) honours total 0 (awards+nominations+AA+captaincies+HoF+teams+first-kick-goal); shares ${o ? o.teammates + o.opponents : 'n/a'} matches with a=${mp ? mp.a.name : ''} (teammates ${o?.teammates}, opponents ${o?.opponents}); ${noHon.length} of ${candIds.length} scanned modern players have zero honours`);
      }
      add('/players/compare', '/players/compare ; /players/compare?a=6244&b=6244', 'pick (no params); same player', 'no DB state: page branches on getPlayer(a|b) null and id equality (page.tsx:113,123); 6244 exists');

      // ---- /matches/[id]: per-match aggregates, selection in JS ---------------------------------------------------------
      const M = await tx`
        SELECT m.id, m.season, m.match_date::text AS date, m.round_type::text AS rt, m.round_number AS rn, m.result::text AS result,
               m.attendance, m.is_finals_series AS fs,
               COALESCE(pa.n, 0)::int AS n, COALESCE(pa.goals_null, 0)::int AS goals_null, COALESCE(pa.behinds_null, 0)::int AS behinds_null,
               COALESCE(pa.kicks_null, 0)::int AS kicks_null, COALESCE(pa.handballs_null, 0)::int AS handballs_null,
               COALESCE(pa.disposals_null, 0)::int AS disposals_null, COALESCE(pa.marks_null, 0)::int AS marks_null,
               COALESCE(pa.tackles_null, 0)::int AS tackles_null, COALESCE(pa.hitouts_null, 0)::int AS hitouts_null,
               COALESCE(pa.votes, 0)::int AS votes_raw, COALESCE(pe.maxp, 0)::int AS maxp, COALESCE(pe.prows, 0)::int AS prows,
               COALESCE(pe.pok, 0)::int AS pok
          FROM matches m
          LEFT JOIN (SELECT match_id, count(*) AS n, count(*) FILTER (WHERE goals IS NULL) AS goals_null,
                            count(*) FILTER (WHERE behinds IS NULL) AS behinds_null, count(*) FILTER (WHERE kicks IS NULL) AS kicks_null,
                            count(*) FILTER (WHERE handballs IS NULL) AS handballs_null, count(*) FILTER (WHERE disposals IS NULL) AS disposals_null,
                            count(*) FILTER (WHERE marks IS NULL) AS marks_null, count(*) FILTER (WHERE tackles IS NULL) AS tackles_null,
                            count(*) FILTER (WHERE hitouts IS NULL) AS hitouts_null, count(*) FILTER (WHERE brownlow_votes IS NOT NULL) AS votes
                       FROM player_match_stats GROUP BY match_id) pa ON pa.match_id = m.id
          LEFT JOIN (SELECT match_id, max(period) AS maxp, count(*) AS prows, count(*) FILTER (WHERE points IS NOT NULL) AS pok
                       FROM match_period_scores GROUP BY match_id) pe ON pe.match_id = m.id
         ORDER BY m.id`;
      const acceptedSet = new Set(acceptedYears);
      const visVotes = (m) => (acceptedSet.has(m.season) ? m.votes_raw : 0);
      const sixNull = (m) => m.kicks_null + m.handballs_null + m.disposals_null + m.marks_null + m.tackles_null + m.hitouts_null;
      const fullPl = (m) => m.n > 0 && sixNull(m) === 0 && m.goals_null === 0 && m.behinds_null === 0;
      const noneStat = (m) => m.n > 0 && m.kicks_null === m.n && m.handballs_null === m.n && m.disposals_null === m.n
        && m.marks_null === m.n && m.tackles_null === m.n && m.hitouts_null === m.n;
      const perMissing = (m) => m.pok < 2 * Math.max(4, m.maxp);
      const gfIds = M.filter((m) => m.rt === 'grand_final').map((m) => m.id);
      const recent = await tx`SELECT id, match_date::text AS d FROM matches ORDER BY match_date DESC LIMIT 500`;
      const boundary = recent[recent.length - 1].d;
      const pre = new Set([...gfIds, ...recent.map((r) => r.id)]);
      const seasonStatus = new Map((await tx`SELECT year, status::text AS status FROM seasons`).map((s) => [s.year, s.status]));
      const byId = new Map(M.map((m) => [m.id, m]));
      const summ = (m) => ({ id: m.id, season: m.season, date: m.date, round_type: m.rt, round_number: m.rn, result: m.result,
        attendance: m.attendance, players: m.n, six_stat_nulls_per_row_max: m.n ? Math.max(m.kicks_null, m.handballs_null, m.disposals_null, m.marks_null, m.tackles_null, m.hitouts_null) : null,
        goals_null: m.goals_null, votes_raw_rows: m.votes_raw, votes_visible_rows: visVotes(m), period_rows: m.prows, period_rows_with_points: m.pok,
        max_period: m.maxp, in_prebuilt_500: pre.has(m.id), season_status: seasonStatus.get(m.season) });
      const m4866 = byId.get(4866);
      const sel = {};
      sel.m4866 = m4866 ? summ(m4866) : null;
      const bv3134 = M.filter((m) => m.season >= 1931 && m.season <= 1934 && acceptedSet.has(m.season) && visVotes(m) > 0 && noneStat(m));
      sel.bv_1931_1934 = { count: bv3134.length, per_season: [1931, 1932, 1933, 1934].map((y) => ({ y, accepted: acceptedSet.has(y), n: bv3134.filter((m) => m.season === y).length })),
        sample: bv3134.slice(0, 3).map(summ) };
      // Finals carry no Brownlow votes, so a grand final never shows a BV column; the BV witness is a prebuilt (500 most recent) home-and-away match.
      const gfFull = M.filter((m) => m.rt === 'grand_final' && fullPl(m) && m.season < maxYear && m.season >= 1984
        && seasonStatus.get(m.season) === 'complete').sort((a, b) => b.season - a.season);
      sel.gf_witness = { grand_finals_total: gfIds.length, gf_with_visible_votes: M.filter((m) => m.rt === 'grand_final' && visVotes(m) > 0).length,
        gf_with_raw_votes: M.filter((m) => m.rt === 'grand_final' && m.votes_raw > 0).length, count_full_stats_1984_on: gfFull.length, latest: gfFull.slice(0, 3).map(summ) };
      const bvW = M.filter((m) => m.rt === 'home_and_away' && m.season === maxYear - 1 && pre.has(m.id) && m.date > boundary && fullPl(m)
        && acceptedSet.has(m.season) && visVotes(m) > 0 && seasonStatus.get(m.season) === 'complete');
      const bvWitness = bvW.length ? bvW[Math.floor(bvW.length / 2)] : null;
      sel.bv_witness = { candidates: bvW.length, chosen: bvWitness ? summ(bvWitness) : null };
      const et = M.filter((m) => m.maxp > 4);
      sel.extra_time = { count: et.length, sample: et.slice(0, 5).map(summ), max_period_seen: Math.max(0, ...et.map((m) => m.maxp)) };
      const partial = M.filter((m) => m.prows > 0 && perMissing(m));
      const none = M.filter((m) => m.prows === 0);
      sel.missing_period = { matches_with_some_period_rows_but_missing_cells: partial.length, matches_with_no_period_rows: none.length,
        partial_sample: partial.filter((m) => m.n > 0).slice(0, 5).map(summ), no_rows_sample_modern_with_players: none.filter((m) => m.n > 0).slice(-3).map(summ) };
      const dr = M.filter((m) => m.result === 'draw');
      sel.draw = { count: dr.length, sample_full_stats: dr.filter((m) => fullPl(m) && m.season < maxYear).slice(-3).map(summ), sample_any: dr.slice(0, 2).map(summ) };
      const na = M.filter((m) => m.attendance === null);
      sel.null_attendance = { count: na.length, sample_with_players: na.filter((m) => m.n > 0).slice(-3).map(summ), sample_oldest: na.slice(0, 2).map(summ) };
      const [{ mx }] = await tx`SELECT max(id)::int AS mx FROM matches`;
      let unknown = mx + 1000;
      while (byId.has(unknown)) unknown += 1;
      const coldC = M.filter((m) => m.season >= 2003 && m.season <= 2015 && m.rt === 'home_and_away' && fullPl(m) && m.attendance !== null
        && seasonStatus.get(m.season) === 'complete' && !pre.has(m.id) && m.date < boundary && !USED_MATCHES.includes(m.id));
      const cold = coldC.length >= 4 ? [coldC[Math.floor(coldC.length / 4)], coldC[Math.floor((3 * coldC.length) / 4)]] : coldC.slice(0, 2);
      sel.cold = { candidates: coldC.length, boundary_date_500th_most_recent: boundary, chosen: cold.map(summ) };
      sel.non_canonical = { unknown_id: unknown, exists: byId.has(unknown), forms: ['/matches/04866', '/matches/0', '/matches/4866abc', '/matches/2147483648', `/matches/${unknown}`] };
      R.matches = sel;
      const show = async (ids) => {
        const rows = ids.length ? await tx`SELECT m.id, h.name AS home, a.name AS away, m.home_score, m.away_score, COALESCE(v.canonical_name, m.venue_raw) AS venue
            FROM matches m JOIN clubs h ON h.id = m.home_club_id JOIN clubs a ON a.id = m.away_club_id LEFT JOIN venues v ON v.id = m.venue_id
           WHERE m.id = ANY(${ids}::int[])` : [];
        return new Map(rows.map((r) => [r.id, `${r.home} ${r.home_score} v ${r.away} ${r.away_score} at ${r.venue}`]));
      };
      const pickIds = [4866, bv3134[0]?.id, gfFull[0]?.id, bvWitness?.id, et[0]?.id, partial.find((m) => m.n > 0)?.id, dr.filter((m) => fullPl(m))[0]?.id,
        na.filter((m) => m.n > 0).slice(-1)[0]?.id, ...cold.map((c) => c.id)].filter(Boolean);
      const label = await show(pickIds);
      const L = (id) => label.get(id) ?? '';
      const line = (m) => `${m.season} ${m.rt}${m.rn ? ' R' + m.rn : ''} ${m.date}; ${L(m.id)}; ${m.n} player rows; attendance ${m.attendance ?? 'NULL'}; visible BV rows ${visVotes(m)}; six-stat NULL cells max/row ${m.n ? Math.max(m.kicks_null, m.handballs_null, m.disposals_null, m.marks_null, m.tackles_null, m.hitouts_null) : 'n/a'}/${m.n}`;
      if (m4866) add('/matches/[id]', '/matches/4866', 'pre-1965 match: NULL statistics, no BV (plan candidate)', line(m4866) + `; all six stat columns NULL on every row=${noneStat(m4866)}; raw votes ${m4866.votes_raw}`);
      if (bv3134[0]) add('/matches/[id]', `/matches/${bv3134[0].id}`, '1931-1934 match: BV column with NULL statistics', line(bv3134[0]) + `; ${bv3134.length} such matches (${JSON.stringify(sel.bv_1931_1934.per_season)})`);
      if (bvWitness) add('/matches/[id]', `/matches/${bvWitness.id}`, 'E8 witness with BV: past prebuilt match, full statistics, BV column (500 most recent; not a grand final)', line(bvWitness) + `; in generateStaticParams set=${pre.has(bvWitness.id)} (date > 500th most recent ${boundary}); season ${seasonStatus.get(bvWitness.season)}, latest season ${maxYear}; ${bvW.length} such matches in ${maxYear - 1}`);
      if (gfFull[0]) add('/matches/[id]', `/matches/${gfFull[0].id}`, 'E8 witness, grand final 1984+: full statistics, NO BV column (finals carry no votes), in the prebuilt set (every grand final is)', line(gfFull[0]) + `; in generateStaticParams set=${pre.has(gfFull[0].id)}; season ${seasonStatus.get(gfFull[0].season)}; ${sel.gf_witness.grand_finals_total} grand finals, ${sel.gf_witness.gf_with_raw_votes} with any votes row; ${gfFull.length} 1984+ GFs with full stats`);
      if (et[0]) add('/matches/[id]', `/matches/${et[0].id}`, 'extra-time match (ET columns)', line(et[0]) + `; max period ${et[0].maxp}; ${et.length} ET matches on DEV`);
      else add('/matches/[id]', 'none on DEV', 'extra-time match', 'no match_period_scores row with period > 4');
      const pm = partial.find((m) => m.n > 0);
      if (!pm) add('/matches/[id]', 'none on DEV', 'missing period (not-recorded period cells)', `every match has 8 period rows with points (partial ${partial.length}, no rows ${none.length}); the "—" cell branch (period.points === null or no row) has no DEV instance, parity/unit only`);
      if (pm)add('/matches/[id]', `/matches/${pm.id}`, 'missing period (not-recorded period cells)', line(pm) + `; ${pm.pok} of ${2 * Math.max(4, pm.maxp)} period cells have points; ${partial.length} partial matches, ${none.length} matches with no period rows`);
      const dm = dr.filter((m) => fullPl(m))[0] ?? dr[0];
      if (dm) add('/matches/[id]', `/matches/${dm.id}`, 'draw (stat strip shows "Draw")', line(dm) + `; ${dr.length} draws on DEV`);
      const nm = na.filter((m) => m.n > 0).slice(-1)[0];
      if (nm) add('/matches/[id]', `/matches/${nm.id}`, 'NULL attendance ("not recorded" Crowd stat)', line(nm) + `; ${na.length} NULL-attendance matches`);
      add('/matches/[id]', sel.non_canonical.forms.join('  '), '404: non-canonical / zero / trailing text / oversized / unknown id', `parseCanonicalId /^[1-9][0-9]*$/, length <= 10, <= 2147483647 (params.ts:38-52); ${unknown} not in matches (max id ${mx})`);
      cold.forEach((c, i) => add('/matches/[id]', `/matches/${c.id}`, `cold match ${i + 1}: outside the prebuilt 500, reserved for E8 loopback + DEV`, line(c) + `; not a grand final, date < ${boundary} (500th most recent), never in P1-P4 evidence; ${coldC.length} candidates`));

      // ---- /venues/[slug]/matches ----------------------------------------------------------------------------------------
      const venue = async (slug) => {
        const [v] = await tx`SELECT id, slug, canonical_name FROM venues WHERE slug = ${slug}`;
        if (!v) return null;
        const pages = await tx`WITH o AS (SELECT m.attendance, row_number() OVER (ORDER BY m.match_date DESC, m.id DESC)::int AS rn
               FROM matches m JOIN clubs h ON h.id = m.home_club_id JOIN clubs a ON a.id = m.away_club_id WHERE m.venue_id = ${v.id})
          SELECT ceil(rn / 100.0)::int AS page, count(*)::int AS rows, count(*) FILTER (WHERE attendance IS NULL)::int AS null_att FROM o GROUP BY 1 ORDER BY 1`;
        const total = pages.reduce((s, p) => s + p.rows, 0);
        return { slug: v.slug, name: v.canonical_name, total, last_page: pages.length, last_page_rows: pages[pages.length - 1]?.rows ?? 0,
          null_attendance_total: pages.reduce((s, p) => s + p.null_att, 0), pages_with_null_crowd: pages.filter((p) => p.null_att > 0).map((p) => ({ page: p.page, null_att: p.null_att })) };
      };
      const mcg = await venue('melbourne-cricket-ground');
      const vp = await venue('victoria-park');
      const nomatch = await tx`SELECT v.slug, v.canonical_name FROM venues v WHERE NOT EXISTS (SELECT 1 FROM matches m WHERE m.venue_id = v.id) ORDER BY v.slug`;
      R.venues = { page_size: 100, mcg, victoria_park: vp, venues_with_no_match: { count: nomatch.length, sample: nomatch.slice(0, 5) },
        non_canonical_slug: ['/venues/Victoria-Park/matches', '/venues/MELBOURNE-CRICKET-GROUND/matches'], unknown_slug: '/venues/not-a-venue-zz/matches' };
      if (mcg) add('/venues/[slug]/matches', '/venues/melbourne-cricket-ground/matches ; ?page=2 ; ?page=' + mcg.last_page, 'MCG pages 1, 2, last', `${mcg.total} matches (inner joins as page), page size 100, last page ${mcg.last_page} with ${mcg.last_page_rows} rows`);
      if (vp) add('/venues/[slug]/matches', '/venues/victoria-park/matches' + (vp.pages_with_null_crowd[0] ? `?page=${vp.pages_with_null_crowd[0].page}` : ''), 'NULL crowd rows (Classic order match_date DESC, id DESC)', `${vp.total} matches, ${vp.null_attendance_total} NULL attendances; pages with a NULL crowd: ${vp.pages_with_null_crowd.map((p) => `p${p.page}=${p.null_att}`).join(', ')}; last page ${vp.last_page}`);
      if (nomatch[0]) add('/venues/[slug]/matches', `/venues/${nomatch[0].slug}/matches`, 'venue with no match (empty state)', `venues row exists, 0 matches by venue_id; ${nomatch.length} such venues`);
      else add('/venues/[slug]/matches', 'none on DEV', 'venue with no match (empty state)', 'every venue has at least one match');
      add('/venues/[slug]/matches', '/venues/Victoria-Park/matches', 'non-canonical slug spelling -> permanentRedirect (308) to /venues/victoria-park/matches', 'parseSlug lowercases + trims, then slug !== venue.slug triggers permanentRedirect (page.tsx:80)');
      add('/venues/[slug]/matches', '/venues/not-a-venue-zz/matches', '404 unknown slug', 'parseSlug ok, getVenue returns null -> notFound()');

      // ---- /players -----------------------------------------------------------------------------------------------------
      const PL = 'FROM players p LEFT JOIN player_career_stats c ON c.player_id = p.id';
      const cnt = async (where, params = []) => (await tx.unsafe(`SELECT count(*)::int AS n ${PL} WHERE ${where}`, params))[0].n;
      const total = await cnt('TRUE');
      const lastPage = Math.ceil(total / 50);
      const nullClub = await tx.unsafe(`WITH r AS (SELECT p.id, p.slug, p.display_name, c.games, row_number() OVER (ORDER BY c.games DESC NULLS LAST, p.sort_name ASC, p.id ASC)::int AS rn,
            (SELECT string_agg(DISTINCT cl.short_name, ', ' ORDER BY cl.short_name) FROM player_clubs pc JOIN clubs cl ON cl.id = pc.club_id WHERE pc.player_id = p.id) AS cn
          ${PL}) SELECT id, slug, display_name, games, rn, ceil(rn / 50.0)::int AS page FROM r WHERE cn IS NULL ORDER BY rn`);
      const noCareer = (await tx`SELECT count(*)::int AS n FROM players p LEFT JOIN player_career_stats c ON c.player_id = p.id WHERE c.player_id IS NULL`)[0].n;
      const clubOk = (await tx`SELECT slug FROM clubs WHERE slug IN ('collingwood','carlton','essendon','richmond') ORDER BY slug`).map((r) => r.slug);
      const nSmith = await cnt('p.display_name ILIKE $1', ['%smith%']);
      const nDyer = await cnt('p.display_name ILIKE $1', ['%dyer%']);
      const n300 = await cnt('c.games >= $1', [300]);
      const nMid = await cnt('c.games >= $1 AND c.games <= $2', [200, 250]);
      const nClubSeason = (await tx.unsafe(`SELECT count(*)::int AS n ${PL} WHERE EXISTS (SELECT 1 FROM player_clubs pc JOIN clubs cl ON cl.id = pc.club_id WHERE pc.player_id = p.id AND cl.slug = $1)
          AND EXISTS (SELECT 1 FROM player_season_stats ps WHERE ps.player_id = p.id AND ps.season = $2)`, ['collingwood', 2010]))[0].n;
      const nQ0 = await cnt('p.display_name ILIKE $1', ['%zzzzqx%']);
      const n500 = await cnt('c.games >= $1', [500]);
      const brAsc = await tx`SELECT p.slug, p.id, c.brownlow_votes FROM players p LEFT JOIN player_career_stats c ON c.player_id = p.id
          ORDER BY c.brownlow_votes ASC NULLS LAST, p.sort_name ASC, p.id ASC LIMIT 2`;
      R.players = { total, last_page: lastPage, page_size: 50, players_without_career_row: noCareer, clubNames_null: { count: nullClub.length, first: nullClub.slice(0, 5) },
        clubs_present: clubOk, name_smith: nSmith, name_dyer: nDyer, games_ge_300: n300, games_200_250: nMid, collingwood_2010: nClubSeason, name_zzzzqx: nQ0, games_ge_500: n500,
        brownlow_asc_first: brAsc };
      add('/players', '/players ; ?page=2 ; ?page=' + (lastPage + 1), 'default; page 2; past the end (redirect to last)', `${total} players, page size 50, last page ${lastPage}; page ${lastPage + 1} > last so redirectPastEnd redirects to ?page=${lastPage}`);
      add('/players', '/players?name=smith', 'name filter', `${nSmith} players ILIKE %smith% (${Math.ceil(nSmith / 50)} pages)`);
      add('/players', '/players?games_min=300', 'range filter', `${n300} players with career games >= 300 (range 200-250: ${nMid})`);
      add('/players', '/players?club=collingwood&season=2010', 'club plus season', `${nClubSeason} players with a collingwood player_clubs row and a 2010 player_season_stats row; collingwood slug ${clubOk.includes('collingwood') ? 'exists' : 'ABSENT'}`);
      add('/players', '/players?name=zzzzqx ; /players?games_min=500', 'no result', `name zzzzqx ${nQ0} rows; games >= 500 ${n500} rows (empty state "No players match those filters")`);
      add('/players', '/players?games_min=300&games_max=100', 'filter error (inverted range)', `parseFilterValues pushes "Games: minimum (300) is above maximum (100)." and applies no filter (table-filters.ts:107); total stays ${total}`);
      add('/players', '/players?sort=brownlow_votes&dir=asc', 'sort by Brownlow ascending', `first row ${brAsc[0]?.slug}-${brAsc[0]?.id} (${brAsc[0]?.brownlow_votes} votes); NULLS LAST for players with no career row (${noCareer})`);
      if (nullClub[0]) add('/players', `/players?page=${nullClub[0].page}`, 'row with clubNames NULL ("—" Clubs cell), default order', `${nullClub.length} players have no player_clubs row; first ${nullClub[0].slug}-${nullClub[0].id} (${nullClub[0].games ?? 'NULL'} games) at rn ${nullClub[0].rn}, page ${nullClub[0].page}`);
      else add('/players', 'none on DEV', 'row with clubNames NULL', 'every player has a player_clubs row');

      // ---- /match-search --------------------------------------------------------------------------------------------------
      const MF = `FROM matches m JOIN clubs h ON h.id = m.home_club_id JOIN clubs a ON a.id = m.away_club_id`;
      const mc = async (where, params = []) => (await tx.unsafe(`SELECT count(*)::int AS n ${MF} WHERE ${where}`, params))[0].n;
      const LOW = 'LEAST(m.home_score, m.away_score)', HIGH = 'GREATEST(m.home_score, m.away_score)', TOT = '(m.home_score + m.away_score)';
      const ex1 = await mc(`m.margin >= 1 AND m.margin <= 5 AND ${LOW} >= 100 AND m.result <> 'draw'`);
      const ex2 = await mc(`m.result = 'draw' AND ${TOT} >= 200`);
      const ex3 = await mc('m.is_finals_series AND m.margin <= 6');
      const ex4 = await mc(`${HIGH} >= 180`);
      const f1 = await mc('m.season >= 2000 AND m.season <= 2005 AND m.margin <= 10');
      const f0 = await mc(`m.margin >= 300 AND ${LOW} >= 200`);
      const fN = await mc('m.season >= 1897 AND m.season <= 1950 AND m.margin <= 5');
      const both = await mc(`((h.slug = $1 AND a.slug = $2) OR (h.slug = $2 AND a.slug = $1))`, ['collingwood', 'carlton']);
      const pairSlugs = ['collingwood', 'carlton'];
      const either = (await tx`SELECT count(*)::int AS n FROM matches m JOIN clubs h ON h.id = m.home_club_id JOIN clubs a ON a.id = m.away_club_id
          WHERE h.slug = ANY(${pairSlugs}::text[]) OR a.slug = ANY(${pairSlugs}::text[])`)[0].n;
      const bothLast = Math.ceil(both / 50);
      R.match_search = { examples: { ex1, ex2, ex3, ex4 }, filtered_2000_2005_margin_le_10: f1, no_result_margin_ge_300_low_ge_200: f0, notice_season_1800_1950_margin_le_5: fN,
        collingwood_carlton_both: both, collingwood_or_carlton: either, both_last_page: bothLast, page_size: 50, max_page: 400 };
      const ex = [['/match-search?search=1&margin_min=1&margin_max=5&low_score_min=100&outcome=decided&sort=margin_asc', ex1],
        ['/match-search?search=1&outcome=draw&total_score_min=200&sort=total_desc', ex2],
        ['/match-search?search=1&match_type=finals&margin_max=6&sort=margin_asc', ex3],
        ['/match-search?search=1&high_score_min=180&sort=high_score_desc', ex4]];
      add('/match-search', '/match-search', 'no search (Example searches section)', 'hasSearch false: no filter, no club, outcome all, match_type all, search != 1');
      ex.forEach(([u, n], i) => add('/match-search', u, `example link ${i + 1}`, `${n} matches (same conditions as runMatchSearch)`));
      add('/match-search', '/match-search?search=1&season_min=2000&season_max=2005&margin_max=10', 'filtered search with rows', `${f1} matches (${Math.ceil(f1 / 50)} pages of 50)`);
      add('/match-search', '/match-search?search=1&margin_min=300&low_score_min=200', 'no-result search ("No matches meet those criteria")', `${f0} matches`);
      add('/match-search', '/match-search?search=1&margin_min=50&margin_max=10', 'error (inverted range; the only error path: errors[] is the inverted-range message, maxFilters 10 > 5 fields is unreachable)', 'parseMatchSearchQuery pushes "Margin (points): minimum (50) is above maximum (10)." and no query runs (match-spec.ts:147-150)');
      add('/match-search', '/match-search?search=1&season_min=1800&season_max=1950&margin_max=5', 'notice (out-of-range bound clamped; this is a notice, not an error)', `season_min 1800 clamps to 1897 -> "Season is limited to 1897-2100; the search used minimum 1897 and maximum 1950." ${fN} matches`);
      add('/match-search', '/match-search?search=1&club=collingwood,carlton&club_match=both', 'two clubs club_match=both with rows', `${both} Collingwood v Carlton matches (either-club reading: ${either}); slugs present: ${clubOk.join(',')}; ${bothLast} pages`);
      add('/match-search', `/match-search?search=1&club=collingwood,carlton&club_match=both&page=${bothLast + 1}`, 'page past the end (redirect to last page)', `total ${both}, last page ${bothLast}; page ${bothLast + 1} <= max page 400 so the parser keeps it and the page redirects (page.tsx:80-85)`);

      // ---- /grid-solver -------------------------------------------------------------------------------------------------
      const DEFAULT = { rows: [{ builder: 'career_games_min', params: { games: '50' } }, { builder: 'career_games_min', params: { games: '150' } }, { builder: 'career_games_min', params: { games: '300' } }],
        cols: [1990, 2000, 2010].map((d) => ({ builder: 'played_in_decade', params: { decade: String(d) } })), order: 'games_asc' };
      const cellCount = async (g, d) => (await tx`SELECT count(*)::int AS n FROM players p JOIN player_career_stats c ON c.player_id = p.id
          WHERE c.games >= ${g} AND p.id IN (SELECT player_id FROM player_season_stats WHERE season BETWEEN ${d} AND ${d + 9})`)[0].n;
      const cells = [];
      for (const g of [50, 150, 300]) cells.push(await Promise.all([1990, 2000, 2010].map((d) => cellCount(g, d))));
      const [{ nobody }] = await tx`SELECT count(*)::int AS nobody FROM players p JOIN player_career_stats c ON c.player_id = p.id WHERE c.debut_season BETWEEN 1 AND 1`;
      const emptyBoard = { ...DEFAULT, rows: [{ builder: 'debuted_between', params: { from: '1', to: '1' } }, DEFAULT.rows[1], DEFAULT.rows[2]] };
      const tDefault = b64(DEFAULT), tEmpty = b64(emptyBoard);
      R.grid_solver = { default_board_token: tDefault, default_cells_eligible: cells, empty_axis_board_token: tEmpty, debuted_in_season_1_players: nobody,
        drill_down_pages_cell_0_0: Math.ceil(cells[0][0] / 25), rows_per_page: 25,
        fixture_sources: ['tests/grid-solver-spec.test.ts:26-29 (default board round trip)', 'tests/integration/grid-solver.test.ts:1292-1299 (debuted_between 1..1 = nobody)'] };
      add('/grid-solver', '/grid-solver', 'default board (no g)', `audience public=${R.grid_audience.effective_is_public}; DEFAULT_BOARD_STATE cells eligible ${JSON.stringify(cells)} (all > 0: ${cells.flat().every((n) => n > 0)})`);
      add('/grid-solver', `/grid-solver?g=${tDefault}`, 'solved board token (default board, tests/grid-solver-spec.test.ts:27)', `9 of 9 squares solved; first solved cell 0-0 (${cells[0][0]} players)`);
      add('/grid-solver', `/grid-solver?g=${tEmpty}&cell=0-0`, 'board with an empty-axis cell ("No data": row question debuted_between 1-1 matches nobody)', `${nobody} players debut in season 1 so row 0 is an empty axis (emptyAxis='row') on cells 0-0..0-2; the other 6 cells solve (1-0 ${cells[1][0]}, 2-0 ${cells[2][0]})`);
      add('/grid-solver', `/grid-solver?g=${tDefault}&cell=0-0&page=2`, 'drill-down page 2', `cell 0-0 has ${cells[0][0]} eligible, 25 rows per page => ${Math.ceil(cells[0][0] / 25)} pages`);

      // ---- cold players: continue the P4 ordering after rn 2036 -------------------------------------------------------------
      R.cold = await tx`
        WITH ranked AS (SELECT p.id, p.slug, c.games, c.brownlow_votes, row_number() OVER (ORDER BY c.games DESC, c.brownlow_votes DESC) AS rn
                          FROM players p JOIN player_career_stats c ON c.player_id = p.id)
        SELECT slug || '-' || id AS route_slug, rn::int AS rn, games, brownlow_votes FROM ranked
         WHERE rn > 2036 AND (slug || '-' || id) NOT IN ${tx(USED)} ORDER BY rn LIMIT 8`;
      const roles = ['FR', 'SD', 'CA', 'cand site-design-check', 'E8 loopback', 'E8 DEV', 'spare 1', 'spare 2'];
      R.cold_assignment = R.cold.map((c, i) => ({ role: roles[i], route: `/players/${c.route_slug}` }));
      R.cold_assignment.forEach((c, i) => add('/players/[slug]', c.route, `cold player slug: ${c.role}`, `rn ${R.cold[i].rn} (prebuilt set is rn <= 500; P4 stopped at 2036), ${R.cold[i].games} games, ${R.cold[i].brownlow_votes} Brownlow votes; not in P1-P4 lists`));

      return { db, default_transaction_read_only: dro, transaction_read_only: ro, ...R, instances: I };
    });
    console.log(JSON.stringify({ at: new Date().toISOString(), ...out }, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
