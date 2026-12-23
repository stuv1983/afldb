source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
F=ui-br.txt; APP=afldb_v2_e23bapp2_test
step $F create-$APP IR create-db $APP --template afldb_v2_e23bbase_test
step $F seed-$APP IR run $APP -- bash -c "cd $V/app2 && npm run e2e:seed"
cat $E/logs/seed-$APP.log >> $E/$F
step $F seed-again-$APP IR run $APP -- bash -c "cd $V/app2 && npm run e2e:seed"
tail -1 $E/logs/seed-again-$APP.log >> $E/$F
step $F seed-refuse-base IR run afldb_v2_e23bbase_test -- bash -c "cd $V/app2 && AFLDB_TEST_DATABASE_URL=postgres://x@127.0.0.1:1/afldb_test npm run e2e:seed"
tail -1 $E/logs/seed-refuse-base.log >> $E/$F
IR run $APP -- node $V/scripts/q.cjs "SELECT key, value, value::text AS raw, updated_by FROM site_settings" >> $E/$F 2>&1
