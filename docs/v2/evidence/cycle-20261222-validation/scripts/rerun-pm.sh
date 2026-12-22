set -uo pipefail
source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
E=$W/evidence
until grep -q "== done" $E/dedicated.txt; do sleep 10; done
C=afldb_v2_c1222fpm_test
echo "== start $(date -u +%FT%TZ) load: $(cat /proc/loadavg)" >> $E/rerun-pm.txt
IR create-db $C --template afldb_v2_rb_c1222fp_overlay_test > $E/logs/rerun-pm-db.log 2>&1
for i in 1 2; do
  t0=$(date +%s)
  IR run $C -- env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$W/bridge/child.json node node_modules/vitest/vitest.mjs run tests/integration/player-matching.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/rerun-player-matching-$i.json > $E/logs/rerun-pm-$i.log 2>&1
  echo "rerun-pm-$i rc=$? $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ) load: $(cat /proc/loadavg)" >> $E/rerun-pm.txt
done
IR drop-db $C --acknowledge-destroy $C >> $E/logs/rerun-pm-db.log 2>&1
echo "== done $(date -u +%FT%TZ)" >> $E/rerun-pm.txt
