# Grid Solver under load: fresh (cold) own server on 3734, grid-solver + journeys + responsive-nav in parallel, traces on.
export V_E=/mnt/ssd/afldb-cycle-20261223b/E/evidence-r2
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
F=gs.txt; APP=afldb_v2_e23bapp2_test; A=$V/app2; L=${1:-gs2}
UI_F=$F UI_A=$A UI_APP=$APP UI_PORT=3734 V_E=$E bash $V/scripts/ui.sh start || exit 4
step $F $L H $L bash -c "cd $V/src && node --import tsx tools/v2/isolated-pg.ts run $APP -- bash -c 'cd $A && AFLDB_E2E_BASE_URL=http://127.0.0.1:3734 npx playwright test grid-solver responsive-nav journeys --repeat-each=2 --trace=retain-on-failure --output=$V/gs-results-$L --reporter=list'"
grep -E "✘|passed|failed|flaky" $E/logs/$L.log | sed 's/^/  /' >> $E/$F
grep -c "timed out" $E/logs/server-3734.log | sed 's/^/  server cell timeouts: /' >> $E/$F
cp $E/logs/server-3734.log $E/logs/server-3734-$L.log
UI_F=$F UI_PORT=3734 V_E=$E bash $V/scripts/ui.sh stop
