set -uo pipefail
source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
E=$W/evidence
r() { local name=$1; shift; local t0=$(date +%s); "$@" > $E/logs/ded-$name.log 2>&1; local rc=$?; echo "$name rc=$rc $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> $E/lifecycle2.txt; grep -h "dedicated-suite-verify:" $E/logs/ded-$name.log | sed "s/^/    /" >> $E/lifecycle2.txt; }
LC=afldb_v2_rb_c1222flc2_test
echo "== start $(date -u +%FT%TZ) (recipe: fresh migrated rb database + load_reference_data.py, ALL groups)" >> $E/lifecycle2.txt
r create-lc2 IR create-db $LC
r migrate-lc2 IR run $LC -- node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test
r priv-lc2 IR run $LC -- node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test
r refload-lc2 IR run $LC -- sh -c "AFLDB_SKIP_DOTENV=1 exec \"\$AFLDB_PYTHON\" tools/migration/load_reference_data.py"
mkdir -p $W/lc2-capture
r lifecycle2 IR run $LC -- env AFLDB_POPULATED_LIFECYCLE=1 AFLDB_REBUILD_CAPTURE_ROOT=$W/lc2-capture node node_modules/vitest/vitest.mjs run tests/integration/isolated-populated-lifecycle.test.ts --reporter=default --reporter=json --outputFile.json=$E/reports/lifecycle2.json
r verify-lifecycle2 node --import tsx tools/dev/dedicated-suite-verify.ts verify --report $E/reports/lifecycle2.json --min-passed 17 --file tests/integration/isolated-populated-lifecycle.test.ts
echo "== done $(date -u +%FT%TZ)" >> $E/lifecycle2.txt
