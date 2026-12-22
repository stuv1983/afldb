#!/usr/bin/env bash
# Tier S rebuild + bridged base (docs/testing.md section 4). Every DSN comes from isolated-pg; none on a command line.
set -euo pipefail
W=/mnt/ssd/afldb-i416r2-20261222T0620Z
cd "$W/src"
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=$W-pg AFLDB_V2_PG_PORT=55741 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$W/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$W/capture-root
unset NODE_OPTIONS NODE_PATH
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
L=${1:?label}
echo "head $(git log -1 --format=%H)"
if [ ! -d "$AFLDB_V2_PG_ROOT" ]; then IR init; fi
IR start || true
IR roles
IR create-db afldb_v2_rb_${L}_test
IR run afldb_v2_rb_${L}_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts \
  --target isolated --acknowledge-destroy afldb_v2_rb_${L}_test --plan > "$W/runs/rebuild-$L-plan.out" 2>&1
t0=$(date +%s)
IR run afldb_v2_rb_${L}_test -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts \
  --target isolated --acknowledge-destroy afldb_v2_rb_${L}_test > "$W/runs/rebuild-$L.out" 2>&1 || { echo "REBUILD FAILED rc=$?"; tail -40 "$W/runs/rebuild-$L.out"; exit 1; }
echo "rebuild $(( $(date +%s) - t0 ))s: $(grep -o 'AFLDB-FINAL-VALIDATION[^\n]*' "$W/runs/rebuild-$L.out" | tail -1)"
IR run afldb_v2_rb_${L}_test -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py \
  --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $W/bridge/child-$L.json \
  > "$W/runs/bridge-export-$L.out" 2>&1
echo "bridge export rc=$?"
IR create-db afldb_v2_${L}base_test --template afldb_v2_rb_${L}_test
IR run afldb_v2_${L}base_test -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py \
  --label annual-html-20260826 --bridge $W/bridge/child-$L.json > "$W/runs/bridge-import-$L.out" 2>&1
echo "bridge import rc=$?"; grep -E "backlog issues|authority: bridge|unmatched" "$W/runs/bridge-import-$L.out" || true
IR run afldb_v2_${L}base_test -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('ANALYZE').then(()=>s.end())"
echo "git status (must be empty):"; git status --porcelain
echo REBUILD-DONE
