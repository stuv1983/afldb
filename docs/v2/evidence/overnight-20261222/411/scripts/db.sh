#!/usr/bin/env bash
# Stream D (AFLDB-ISSUE-411): private isolated cluster on port 55660, seeded base (docs/testing.md section 4), copies.
set -euo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
W=/mnt/ssd/afldb-overnight-20261222/D
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=55660 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
cd $W/src
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
step=${1:-all}
if [ "$step" = init ] || [ "$step" = all ]; then
  IR init && IR start && IR roles
  IR create-db afldb_v2_rb_d411_test
  IR run afldb_v2_rb_d411_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts \
    --target isolated --acknowledge-destroy afldb_v2_rb_d411_test --plan > $W/rebuild-plan.log 2>&1
  echo "plan rc=$? $(tail -2 $W/rebuild-plan.log)"
fi
if [ "$step" = rebuild ] || [ "$step" = all ]; then
  /mnt/ssd/afldb-overnight-20261222/heavy.sh D:rebuild -- bash -c "cd $W/src && node --import tsx tools/v2/isolated-pg.ts run afldb_v2_rb_d411_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy afldb_v2_rb_d411_test" > $W/rebuild.log 2>&1
  echo "rebuild rc=$? $(grep -E 'AFLDB-FINAL-VALIDATION|FAILED|Error' $W/rebuild.log | tail -3)"
fi
if [ "$step" = copies ] || [ "$step" = all ]; then
  IR create-db afldb_v2_d411it_test --template afldb_v2_rb_d411_test
  IR create-db afldb_v2_d411app_test --template afldb_v2_rb_d411_test
  for db in afldb_v2_d411it_test afldb_v2_d411app_test; do
    IR run $db -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())"
  done
  IR run afldb_v2_d411app_test -- node $W/seed.mjs
fi
