# Stream E round 2 (review RE fixes): re-validate at the branch head. Evidence in $V/evidence-r2.
export V_E=/mnt/ssd/afldb-cycle-20261223b/E/evidence-r2
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
REV=${1:?rev}; F=r2.txt; APP=afldb_v2_e23bapp2_test; A=$V/app2
echo "== r2 start $(date -u +%FT%TZ) rev $REV" >> $E/$F
step $F start-cluster IR start
cd $A && git fetch -q origin claude/c23b-e2e && git checkout -q --detach $REV || exit 3
echo "app2 tests at $(git rev-parse HEAD) status $(git status --porcelain | wc -l); src/ and packages/ unchanged since build fe508ff4: $(git diff --stat fe508ff4be5056f51cd8d430c02f6c6268d8b71e -- src packages | wc -l) diff lines" >> $E/$F
cd $V/src
# MED-1 controls: the seed refuses the base, a run outside isolated-pg, and a DSN redirected inside it.
step $F neg-seed-base IR run afldb_v2_e23bbase_test -- bash -c "cd $A && npm run e2e:seed"
step $F neg-seed-outside bash -c "cd $A && AFLDB_TEST_DATABASE_URL=postgres://e2e@127.0.0.1:55840/$APP npm run e2e:seed"
step $F neg-seed-redirected IR run $APP -- bash -c "cd $A && AFLDB_TEST_DATABASE_URL=postgres://e2e@127.0.0.1:5432/$APP npm run e2e:seed"
step $F seed-app2 IR run $APP -- bash -c "cd $A && npm run e2e:seed"
for n in neg-seed-base neg-seed-outside neg-seed-redirected seed-app2; do grep -h "e2e:seed\]" $E/logs/$n.log | sed "s/^/  $n: /" >> $E/$F; done
# Server on the existing build (app code identical).
UI_F=$F UI_A=$A UI_APP=$APP UI_PORT=3731 V_E=$E bash $V/scripts/ui.sh start || exit 4
# MED-2 control: the guard, in the dev-smoke lane against OUR server; app_health_events and nl_search_log unchanged.
Q="SELECT (SELECT count(*)::int FROM app_health_events) AS health, (SELECT count(*)::int FROM nl_search_log) AS nl"
step $F rows-before IR run $APP -- node $V/scripts/q.cjs "$Q"
cp $V/scripts/zz-guard-control.spec.ts $A/tests/e2e/zz-guard-control.spec.ts
step $F guard-control bash -c "cd $A && AFLDB_E2E_BASE_URL=http://127.0.0.1:3731 npx playwright test --config playwright.dev-smoke.config.ts zz-guard-control --project=desktop --workers=1 --reporter=list"
rm -f $A/tests/e2e/zz-guard-control.spec.ts $A/.playwright/e2e-state/dev-smoke.json
echo "control spec removed: $(test -e $A/tests/e2e/zz-guard-control.spec.ts && echo NO || echo yes); app2 status $(cd $A && git status --porcelain | wc -l)" >> $E/$F
step $F rows-after IR run $APP -- node $V/scripts/q.cjs "$Q"
grep -h '^{' $E/logs/rows-before.log $E/logs/rows-after.log | sed 's/^/  rows: /' >> $E/$F
grep -E "✓|✘|passed|failed|read-only" $E/logs/guard-control.log | head -20 | sed 's/^/  guard: /' >> $E/$F
# Seeded lane, full (heavy).
UI_F=$F UI_A=$A UI_APP=$APP UI_PORT=3731 UI_LABEL=br2 V_E=$E bash $V/scripts/ui.sh e2e
node $V/scripts/summ.cjs $E/reports/e2e-br2.json > $E/reports/e2e-br2.summary.txt 2>&1
grep "\[e2e\]" $E/logs/e2e-br2.log >> $E/$F
UI_F=$F UI_PORT=3731 V_E=$E bash $V/scripts/ui.sh stop
# DEV smoke once, read-only, with the guard (heavy).
bash $V/scripts/dev-smoke.sh dev3
# DB-free at the head (heavy).
bash $V/scripts/nodb.sh $REV
echo "NODB-EXIT rc=$?" >> $E/nodb.txt
cd $V/src && step $F stop-cluster IR stop
echo "== r2 done $(date -u +%FT%TZ)" >> $E/$F
