/**
 * ISSUE-367 runtime look (stream register, c1228). Disposable isolated copy only (under tools/v2/isolated-pg.ts run).
 *   finalise   every 2026 home-and-away match gets a synthetic 3/2/1 through the application's own writer; the season is NOT published
 *   totals     synthetic brownlow_season_votes rows as well, still not accepted
 *   accept     removes those rows and publishes the season through the application's own writer (the control)
 *   show       prints the acceptance state
 * Second run (derived tables):
 *   sentinel   writes wrong vote numbers into the career and season rows of every 2026 player, so that a recompute which does not run is seen
 *   settle     runs the recompute of a settle for every 2026 player (recomputePlayerDerivedStats, then recomputeSeasonBrownlowStatus), and checks
 *   check      checks only: no wrong number is left (used after tools/migration/rebuild_derived.py, the recompute of an import)
 *   flip       marks the season accepted and changes nothing else
 *   inprogress sets the season to in_progress
 *   seasonrow  prints the season's status
 */
import postgres from 'postgres';
import { finaliseBrownlowMatch, publishBrownlowSeason } from '../src/db/queries/admin-brownlow';
import { recomputePlayerDerivedStats, recomputeSeasonBrownlowStatus } from '../src/db/queries/player-derived';

const db = process.env.AFLDB_TEST_DATABASE_URL as string;
if (process.env.AFLDB_V2_ISOLATED_PG !== '1' || !/\/afldb_v2_reg367\w*_test(\?|$)/.test(db)) throw new Error('refused: not the disposable copy');
process.env.AFLDB_IMPORT_DATABASE_URL = db;
const S = 2026, NOTE = 'Synthetic test votes for AFLDB-ISSUE-367 on a disposable copy; not real votes.';
const sql = postgres(db, { max: 2, onnotice: () => {} });
async function actor(): Promise<number> {
  await sql`INSERT INTO auth_users (email, role) VALUES ('issue-367-look@example.test', 'super_admin') ON CONFLICT DO NOTHING`;
  return (await sql`SELECT id FROM auth_users WHERE email = 'issue-367-look@example.test'`)[0].id;
}
async function show() {
  console.log(JSON.stringify(await sql`SELECT stat_key, coverage::text, is_recorded FROM stat_availability WHERE season = ${S} AND stat_key LIKE 'brownlow%' ORDER BY 1`));
  console.log(JSON.stringify((await sql`SELECT (SELECT count(*)::int FROM brownlow_round_votes WHERE season = ${S} AND votes > 0) AS round_rows,
    (SELECT count(*)::int FROM player_match_stats s JOIN matches m ON m.id = s.match_id WHERE m.season = ${S} AND s.brownlow_votes > 0) AS match_rows,
    (SELECT count(*)::int FROM brownlow_season_votes WHERE season = ${S}) AS season_rows,
    (SELECT published_revision FROM brownlow_season_authority WHERE season = ${S}) AS published,
    (SELECT count(*)::int FROM brownlow_vote_entry_state WHERE season = ${S} AND status = 'final') AS finalised`)[0]));
}
async function check(strict: boolean) {
  const [r] = await sql`SELECT
    (SELECT count(*)::int FROM player_season_stats WHERE season = ${S} AND brownlow_votes = 98) AS wrong_season_rows,
    (SELECT count(*)::int FROM player_career_stats WHERE brownlow_votes = 3998) AS wrong_career_rows,
    (SELECT count(*)::int FROM player_season_stats WHERE season = ${S} AND brownlow_votes > 0) AS season_rows_with_votes,
    (SELECT string_agg(DISTINCT brownlow_status::text, ',') FROM player_season_stats WHERE season = ${S}) AS season_status,
    (SELECT sum(brownlow_votes)::int FROM player_career_stats) AS all_career_votes,
    (SELECT sum(brownlow_medals)::int FROM player_career_stats) AS all_career_medals,
    (SELECT md5(string_agg(player_id || ':' || brownlow_votes || ':' || brownlow_medals, '|' ORDER BY player_id)) FROM player_career_stats) AS career_md5,
    (SELECT md5(string_agg(player_id || ':' || season || ':' || brownlow_status || ':' || coalesce(brownlow_votes::text, '~'), '|' ORDER BY season, player_id)) FROM player_season_stats) AS season_md5`;
  console.log('DERIVED ' + JSON.stringify(r));
  if (strict && (r.wrong_season_rows || r.wrong_career_rows)) throw new Error('the recompute did not reach every 2026 player');
}
async function main() {
  const mode = process.argv[2];
  if (mode === 'finalise') {
    const id = await actor(); let ok = 0; const bad: string[] = [];
    const matches = await sql`SELECT id::int AS id FROM matches WHERE season = ${S} AND round_type = 'home_and_away' ORDER BY id`;
    for (const m of matches) {
      // deterministic and spread out: three players of the match, chosen by a hash of match and player
      const p = await sql`SELECT player_id::int AS id FROM player_match_stats WHERE match_id = ${m.id} ORDER BY md5(${m.id}::text || ':' || player_id::text) LIMIT 3`;
      if (p.length < 3) { bad.push(`${m.id}: no line-up`); continue; }
      const r = await finaliseBrownlowMatch({ matchId: m.id, selection: { three: p[0].id, two: p[1].id, one: p[2].id }, expectedRevision: 0, actorId: id, reason: NOTE, note: NOTE });
      if (r.ok) ok++; else bad.push(`${m.id}: ${JSON.stringify(r)}`);
    }
    console.log(`matches ${matches.length} finalised ${ok} refused ${bad.length}`); console.log(bad.slice(0, 5).join('\n'));
  } else if (mode === 'totals') {
    const [src] = await sql`SELECT id FROM sources WHERE key = 'afltables'`;
    await sql`INSERT INTO brownlow_season_votes (season, player_id, club_id, votes, vote_rank, eligible_rank, is_ineligible, is_winner, source_id, source_record_id)
      SELECT ${S}, t.player_id, pss.primary_club_id, t.v, t.r, t.r, false, t.r = 1, ${src.id}, 'issue367-' || t.player_id
        FROM (SELECT player_id, sum(votes)::int AS v, rank() OVER (ORDER BY sum(votes) DESC)::int AS r FROM brownlow_round_votes WHERE season = ${S} AND votes > 0 GROUP BY 1) t
        LEFT JOIN player_season_stats pss ON pss.player_id = t.player_id AND pss.season = ${S}`;
  } else if (mode === 'accept') {
    const id = await actor();
    await sql`DELETE FROM brownlow_season_votes WHERE season = ${S} AND source_record_id LIKE 'issue367-%'`;
    const [a] = await sql`SELECT revision::int AS revision FROM brownlow_season_authority WHERE season = ${S}`;
    console.log(JSON.stringify(await publishBrownlowSeason({ season: S, ineligiblePlayerIds: [], expectedRevision: a?.revision ?? 0, actorId: id, note: NOTE })).slice(0, 400));
  } else if (mode === 'sentinel') {
    const a = await sql`UPDATE player_season_stats SET brownlow_status = 'complete', brownlow_votes = 98 WHERE season = ${S}`;
    const b = await sql`UPDATE player_career_stats SET brownlow_votes = 3998, brownlow_medals = 9 WHERE player_id IN (SELECT player_id FROM player_season_stats WHERE season = ${S})`;
    console.log(`wrong numbers written: season rows ${a.count}, career rows ${b.count}`);
  } else if (mode === 'settle') {
    const ids = (await sql`SELECT player_id::int AS id FROM player_season_stats WHERE season = ${S}`).map((x) => x.id as number);
    await sql.begin(async (tx) => { await recomputePlayerDerivedStats(tx, ids, S); await recomputeSeasonBrownlowStatus(tx, S); });
    console.log(`settle recompute ran for ${ids.length} players`); await check(true);
  } else if (mode === 'check') { await check(true);
  } else if (mode === 'flip') {
    const id = await actor();
    const f = await sql`INSERT INTO brownlow_season_authority (season, revision, published_revision, published_by, published_at, updated_by) VALUES (${S}, 1, 1, ${id}, now(), ${id})
      ON CONFLICT (season) DO UPDATE SET published_revision = brownlow_season_authority.revision, published_by = ${id}, published_at = now()`;
    console.log(`accepted rows ${f.count}`); await check(false);
  } else if (mode === 'inprogress') { await sql`UPDATE seasons SET status = 'in_progress' WHERE year = ${S}`; console.log(JSON.stringify((await sql`SELECT year, status::text FROM seasons WHERE year = ${S}`)[0]));
  } else if (mode === 'seasonrow') { console.log(JSON.stringify((await sql`SELECT year, status::text FROM seasons WHERE year = ${S}`)[0]));
  } else if (mode !== 'show') throw new Error('finalise|totals|accept|show');
  await show(); await sql.end();
}
main().then(() => process.exit(0), (e) => { console.error(String(e?.stack ?? e)); process.exit(1); });
