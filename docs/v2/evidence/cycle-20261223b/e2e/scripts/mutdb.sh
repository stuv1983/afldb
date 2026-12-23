# Stream E negative control M3 (data): on its own disposable copy, corrupt ONE derived career row (one player in the
# games 200-249 / finals >= 16 set loses a final in player_career_stats only). The page counts from the derived table;
# the oracle counts raw appearances, so the two count tests must fail. Served by the branch build on 3733.
#   mutdb.sh prep | start | e2e | stop | drop
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
DB=afldb_v2_e23bmut_test; export UI_F=mutdb.txt UI_A=$V/app2 UI_APP=$DB UI_PORT=3733 UI_LABEL=mutdb
case "${1:?}" in
prep)
  step $UI_F create-$DB IR create-db $DB --template afldb_v2_e23bbase_test || exit 1
  step $UI_F seed-$DB IR run $DB -- bash -c "cd $V/app2 && npm run e2e:seed" || exit 1
  cat > $V/scripts/mutdb.cjs <<'JS'
const { createRequire } = require('module'); const req = createRequire(process.cwd() + '/');
const s = req('postgres')(process.env.AFLDB_TEST_DATABASE_URL, { max: 1 });
(async () => {
  const [row] = await s`SELECT player_id, games, finals FROM player_career_stats WHERE games BETWEEN 200 AND 249 AND finals = 16 ORDER BY player_id LIMIT 1`;
  await s`UPDATE player_career_stats SET finals = finals - 1 WHERE player_id = ${row.player_id}`;
  const [after] = await s`SELECT count(*)::int AS n FROM player_career_stats WHERE games BETWEEN 200 AND 249 AND finals >= 16`;
  console.log('M3 corrupted player', row.player_id, 'finals 16 -> 15 in player_career_stats only; derived count now', after.n);
  await s.end();
})().catch(async (e) => { console.error(e.message); await s.end(); process.exit(1); });
JS
  step $UI_F corrupt-$DB IR run $DB -- bash -c "cd $V/src && node $V/scripts/mutdb.cjs"
  tail -1 $E/logs/corrupt-$DB.log >> $E/$UI_F
  ;;
drop) step $UI_F drop-$DB IR drop-db $DB --acknowledge-destroy $DB ;;
*) bash $V/scripts/ui.sh "$1" ;;
esac
