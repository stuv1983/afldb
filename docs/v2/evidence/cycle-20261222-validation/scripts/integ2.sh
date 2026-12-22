# Integration list, per-file mode, on a copy of the tier P overlay (docs/testing.md sections 5, 6).
set -uo pipefail
source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
E=$W/evidence; mkdir -p $E/logs $E/reports
until grep -q OVERLAY-READY $E/dbchain.txt; do grep -q "rc=[1-9]" $E/dbchain.txt && { echo "dbchain failed" >> $E/integ2.txt; exit 1; }; sleep 30; done
OV=afldb_v2_rb_c1222fp_overlay_test; C=afldb_v2_c1222fintq_test
r() { local name=$1; shift; local t0=$(date +%s); "$@" > $E/logs/$name.log 2>&1; local rc=$?; echo "$name rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> $E/integ2.txt; }
echo "== start $(date -u +%FT%TZ)" >> $E/integ2.txt
r create-intq IR create-db $C --template $OV
r preflight-tierp IR run $C -- npm run test:preflight -- --expect-base tier-p
r integ2-tierp IR run $C -- env AFLDB_TEST_PER_FILE_DB=all AFLDB_TEST_PER_FILE_ADMIN_USER=afldb_v2_super AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE=$AFLDB_V2_PG_ROOT/secrets/superuser.pw AFLDB_DRAFTGURU_BRIDGE=$W/bridge/child.json node node_modules/vitest/vitest.mjs run tests/integration/ tests/fitzroy-core-import.test.ts tests/special-records-replay-parity.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/integ2-tierp.json
r drop-intq IR drop-db $C --acknowledge-destroy $C
echo "status: $(git status --porcelain | wc -l)" >> $E/integ2.txt
echo "== done $(date -u +%FT%TZ)" >> $E/integ2.txt
