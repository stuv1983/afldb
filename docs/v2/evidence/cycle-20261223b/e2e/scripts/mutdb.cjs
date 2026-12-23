const { createRequire } = require('module'); const req = createRequire(process.cwd() + '/');
const s = req('postgres')(process.env.AFLDB_TEST_DATABASE_URL, { max: 1 });
(async () => {
  const [row] = await s`SELECT player_id, games, finals FROM player_career_stats WHERE games BETWEEN 200 AND 249 AND finals = 16 ORDER BY player_id LIMIT 1`;
  await s`UPDATE player_career_stats SET finals = finals - 1 WHERE player_id = ${row.player_id}`;
  const [after] = await s`SELECT count(*)::int AS n FROM player_career_stats WHERE games BETWEEN 200 AND 249 AND finals >= 16`;
  console.log('M3 corrupted player', row.player_id, 'finals 16 -> 15 in player_career_stats only; derived count now', after.n);
  await s.end();
})().catch(async (e) => { console.error(e.message); await s.end(); process.exit(1); });
