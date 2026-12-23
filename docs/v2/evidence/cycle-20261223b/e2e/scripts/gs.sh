# Grid Solver re-check after br2: own server on 3734 from the app2 build, grid-solver spec repeated, traces kept.
export V_E=/mnt/ssd/afldb-cycle-20261223b/E/evidence-r2
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
F=gs.txt; APP=afldb_v2_e23bapp2_test; A=$V/app2; L=${1:-gs1}; N=${2:-4}
UI_F=$F UI_A=$A UI_APP=$APP UI_PORT=3734 V_E=$E bash $V/scripts/ui.sh start || exit 4
step $F $L IR run $APP -- bash -c "cd $A && AFLDB_E2E_BASE_URL=http://127.0.0.1:3734 npx playwright test grid-solver --repeat-each=$N --workers=2 --trace=on --output=$V/gs-results-$L --reporter=list"
grep -E "✓|✘|passed|failed|flaky" $E/logs/$L.log | sed 's/^/  /' >> $E/$F
UI_F=$F UI_PORT=3734 V_E=$E bash $V/scripts/ui.sh stop
