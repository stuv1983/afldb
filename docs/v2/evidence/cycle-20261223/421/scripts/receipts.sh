# Stream P: the db-promotion-receipts suite (real swapSql/rollbackSql on disposable migrated databases) at this head,
# which carries migration 120. Its own precondition (file header): i322 base migrated + privileged at head,
# nonempty/live/cand templates of it, no pre. Logs to $E/itest.txt.
source /mnt/ssd/afldb-cycle-20261223/P/scripts/env.sh
cd $P/src
echo "== receipts $(date -u +%FT%TZ) head $(git rev-parse HEAD) node $(node -v) status $(git status --porcelain | wc -l)" >> $E/itest.txt
B=afldb_v2_i322_base_test
for d in afldb_v2_i322_pre_test afldb_v2_i322_cand_test afldb_v2_i322_live_test afldb_v2_i322_nonempty_test $B; do IR drop-db $d --acknowledge-destroy $d >> $E/itest.txt 2>&1 || true; done
step itest.txt rc-create IR create-db $B
step itest.txt rc-migrate IR run $B -- node --import tsx tools/db/migrate.ts --target test
step itest.txt rc-privileges IR run $B -- node --import tsx tools/db/privileges.ts --target test
for d in nonempty live cand; do step itest.txt rc-tpl-$d IR create-db afldb_v2_i322_${d}_test --template $B; done
step itest.txt rc-run H receipts node --import tsx tools/v2/isolated-pg.ts run $B -- node node_modules/vitest/vitest.mjs run tests/integration/db-promotion-receipts.test.ts \
  --reporter=default --reporter=json --outputFile=$E/reports/receipts-${1:-r2}.json
sed "s/\x1b\[[0-9;]*m//g" $E/logs/rc-run.log | grep -E "Test Files|Tests " >> $E/itest.txt
for d in afldb_v2_i322_pre_test afldb_v2_i322_cand_test afldb_v2_i322_live_test afldb_v2_i322_nonempty_test $B; do IR drop-db $d --acknowledge-destroy $d >> $E/itest.txt 2>&1 || true; done
echo "== receipts done $(date -u +%FT%TZ)" >> $E/itest.txt
