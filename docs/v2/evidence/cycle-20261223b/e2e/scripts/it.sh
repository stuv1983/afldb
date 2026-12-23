# Iterate: run the branch's suite (app2 checkout) against a running server. Args: <db> <port> <label> [playwright args...]
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
DB=$1 PORT=$2 L=$3; shift 3
F=ui-it.txt
H e2e-$L bash -c "cd $V/src && node --import tsx tools/v2/isolated-pg.ts run $DB -- bash -c 'cd $V/app2 && AFLDB_E2E_BASE_URL=http://127.0.0.1:$PORT PLAYWRIGHT_JSON_OUTPUT_NAME=$E/reports/e2e-$L.json npx playwright test --reporter=list,json $* > $E/logs/e2e-$L.log 2>&1'"
echo "e2e-$L rc=$? $(date -u +%FT%TZ)" >> $E/$F
node $V/scripts/summ.cjs $E/reports/e2e-$L.json > $E/reports/e2e-$L.summary.txt 2>&1
head -1 $E/reports/e2e-$L.summary.txt >> $E/$F
