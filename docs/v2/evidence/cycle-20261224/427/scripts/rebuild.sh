#!/usr/bin/env bash
# Stream G: isolated cluster + seeded template + bridged base (docs/testing.md section 4), run under heavy.sh.
set -uo pipefail
. /mnt/ssd/afldb-cycle-20261224/G/env.sh
L=$G/logs; mkdir -p $L $G/bridge
cd $G/src
echo "== rebuild start $(date -u +%FT%TZ) head $(git rev-parse HEAD)"
if [ ! -d $G/pg/data ]; then IR init > $L/init.log 2>&1; echo "init rc=$?"; fi
IR start > $L/start.log 2>&1; echo "start rc=$?"
IR roles > $L/roles.log 2>&1; echo "roles rc=$?"
T=afldb_v2_rb_g427_test
B=afldb_v2_g427base_test
IR create-db $T > $L/create-rb.log 2>&1; echo "create $T rc=$?"
IR run $T -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $T --plan > $L/rebuild-plan.log 2>&1
echo "plan rc=$?"
s=$(date +%s)
IR run $T -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $T > $L/rebuild.log 2>&1
echo "rebuild rc=$? $(( $(date +%s) - s ))s; $(grep -o 'AFLDB-FINAL-VALIDATION[^\n]*' $L/rebuild.log | tail -1)"
IR run $T -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated \
  --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $G/bridge/child.json > $L/bridge-export.log 2>&1
echo "bridge export rc=$?"
IR create-db $B --template $T > $L/create-base.log 2>&1; echo "create $B rc=$?"
s=$(date +%s)
IR run $B -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $G/bridge/child.json > $L/dg-bridged-import.log 2>&1
echo "bridged import rc=$? $(( $(date +%s) - s ))s"
IR run $B -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())" > $L/analyze-base.log 2>&1
echo "analyze rc=$?"
echo "status $(git status --porcelain | wc -l)"
echo "== rebuild done $(date -u +%FT%TZ)"
