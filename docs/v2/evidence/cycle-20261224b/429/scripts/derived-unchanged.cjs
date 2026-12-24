// Stream 429 (c24b, AFLDB-ISSUE-429): proof that the fixture rows (218 synthetic 2026 + 218 real-writer 2027, with
// postponed / rescheduled / cancelled markers) changed nothing derived. Run inside `isolated-pg run <db>` against the
// seeded base and against the staged app database; the two outputs must be identical apart from `fixtures`.
// Read only. The tables hashed are public football data (no auth, beta, admin, session or email table).
const postgres = require('module').createRequire(process.cwd() + '/package.json')('postgres'); // cwd = checkout
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
const TABLES = ['matches', 'player_match_stats', 'club_seasons', 'brownlow_round_votes', 'brownlow_season_votes',
  'brownlow_season_authority', 'seasons', 'team_match_stats'];
(async () => {
  await sql`SET default_transaction_read_only = on`;
  const [{ db }] = await sql`SELECT current_database() AS db`;
  const out = { db: db.replace(/^afldb_v2_c24b429/, '').replace(/_test$/, '') };
  for (const t of TABLES) {
    const [exists] = await sql`SELECT to_regclass(${'public.' + t}) IS NOT NULL AS ok`;
    if (!exists.ok) { out[t] = 'absent'; continue; }
    const [r] = await sql.unsafe(
      `SELECT count(*)::bigint::text AS n, coalesce(sum(hashtextextended(x::text, 0)), 0)::text AS h FROM ${t} x`);
    out[t] = `${r.n} rows, rowhash-sum ${r.h}`;
  }
  const [f] = await sql`SELECT count(*)::int AS n FROM fixtures`;
  out.fixtures = `${f.n} rows`;
  console.log(JSON.stringify(out, null, 1));
  await sql.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
