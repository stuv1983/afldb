# DEV smoke, read-only: branch tests (app2) against DEV loopback 3100; beta claim minted in-process from the DEV .env.
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
F=dev-smoke.txt; L=${1:-dev1}
echo "== $L start $(date -u +%FT%TZ) tests rev $(cd $V/app2 && git rev-parse HEAD) DEV health $(curl -s http://127.0.0.1:3100/api/health)" >> $E/$F
H e2e-$L bash -c "cd $V/app2 && AFLDB_E2E_BASE_URL=http://127.0.0.1:3100 AFLDB_E2E_BETA_ENV_FILE=/home/arm/projects/afldb/.env PLAYWRIGHT_JSON_OUTPUT_NAME=$E/reports/e2e-$L.json npx playwright test --config playwright.dev-smoke.config.ts --workers=2 --reporter=list,json > $E/logs/e2e-$L.log 2>&1"
echo "e2e-$L rc=$? $(date -u +%FT%TZ)" >> $E/$F
rm -f $V/app2/.playwright/e2e-state/dev-smoke.json; echo "state file removed: $(test -e $V/app2/.playwright/e2e-state/dev-smoke.json && echo NO || echo yes)" >> $E/$F
node $V/scripts/summ.cjs $E/reports/e2e-$L.json > $E/reports/e2e-$L.summary.txt 2>&1
cat $E/reports/e2e-$L.summary.txt >> $E/$F; grep "\[e2e\]" $E/logs/e2e-$L.log >> $E/$F
