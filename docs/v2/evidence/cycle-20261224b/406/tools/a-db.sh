#!/usr/bin/env bash
# Stream 406 (c24b): private PostgreSQL 16 cluster on 55950 and the seeded, bridged base (docs/testing.md section 4).
#   a-db.sh build   # init/start/roles, rebuild template afldb_v2_rb_s406_test, bridge, base afldb_v2_s406base_test, app copy
#   a-db.sh start|stop|status
set -uo pipefail
A=/mnt/ssd/afldb-cycle-20261224b/406; H=/mnt/ssd/afldb-cycle-20261224b/heavy.sh
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
export AFLDB_V2_PG_ROOT=$A/pg AFLDB_V2_PG_PORT=55950 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$A/base/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$A/capture-root
cd $A/base/src || exit 4
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
T=afldb_v2_rb_s406_test; B=afldb_v2_s406base_test; P=afldb_v2_s406app_test
case "${1:?}" in
  start) IR start ;;
  stop) IR stop ;;
  status) IR status 2>&1 | tail -5 ;;
  build)
    set -e
    [ -d $A/pg ] || IR init
    IR start; IR roles
    IR create-db $T
    IR run $T -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $T --plan > $A/logs/rebuild-plan.log 2>&1
    $H 406:rebuild -- bash -c "cd $A/base/src && node --import tsx tools/v2/isolated-pg.ts run $T -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $T > $A/logs/rebuild.log 2>&1"
    grep -E 'AFLDB-FINAL-VALIDATION' $A/logs/rebuild.log
    mkdir -p $A/bridge
    IR run $T -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $A/bridge/child.json > $A/logs/bridge.log 2>&1
    IR create-db $B --template $T
    IR run $B -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $A/bridge/child.json > $A/logs/dg-import.log 2>&1
    IR run $B -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())"
    IR create-db $P --template $B
    echo DB-BUILD-DONE ;;
esac
