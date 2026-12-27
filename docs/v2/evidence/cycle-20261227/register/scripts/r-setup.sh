#!/usr/bin/env bash
# Stream register (c1227): workspace, private PostgreSQL 16 cluster on 55815, seeded and bridged base (docs/testing.md sections 2-4).
#   r-setup.sh src|deps|snap|db|start|stop|status
set -uo pipefail
A=/mnt/ssd/afldb-cycle-20261227/register; H=/mnt/ssd/afldb-cycle-20261227/heavy.sh
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
export AFLDB_V2_PG_ROOT=$A/pg AFLDB_V2_PG_PORT=55815 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$A/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$A/capture-root
mkdir -p $A/logs
IR() { ( cd $A/src && node --import tsx tools/v2/isolated-pg.ts "$@" ); }
T=afldb_v2_rb_reg_test; B=afldb_v2_regbase_test
for step in "$@"; do
  echo "== $step $(date -u +%FT%TZ)"
  case "$step" in
    src)
      set -e
      [ -d $A/src ] || git clone -q https://github.com/stuv1983/afldb.git $A/src
      cd $A/src && git fetch -q origin claude/c1227-register && git checkout -q --detach origin/claude/c1227-register && git log --oneline -1 ;;
    deps)
      set -e
      $H register:npm-ci -- bash -c "cd $A/src && npm ci --no-audit --no-fund > $A/logs/npm-ci.log 2>&1"
      cd $A/src; python3.12 -m venv .venv
      .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt
      .venv/bin/python -c 'import psycopg; print("psycopg", psycopg.__version__)' ;;
    snap)
      set -e
      cd $A/src
      S=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources
      mkdir -p data/sources/afl_api/rosters data/sources/afltables/club_lists data/sources/afltables/coaches/coaches-20260905 \
        data/sources/afltables/fitzroy_core data/sources/draftguru
      cp -a $S/afl_api/rosters/rosters-20260905 data/sources/afl_api/rosters/
      cp -a $S/afltables/club_lists/club-lists-20260905 data/sources/afltables/club_lists/
      cp -a $S/afltables/coaches/coaches-20260905/raw $S/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar data/sources/afltables/coaches/coaches-20260905/
      cp -a $S/afltables/fitzroy_core/c2-2026-final-core-v1 $S/afltables/fitzroy_core/c2-2026-final-ladder-v1 data/sources/afltables/fitzroy_core/
      cp -a /mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources/afltables/fitzroy_core/full-history-20260902 data/sources/afltables/fitzroy_core/
      cp -a $S/draftguru/annual-html-20260826 data/sources/draftguru/
      cp -a /mnt/ssd/afldb-close-20261108T061620Z/data/sources/draftguru/person-html-20260826 data/sources/draftguru/
      cp -a /mnt/ssd/afldb-backlog-20261122-dg/src/data/sources/draftguru/full-history-20260826 data/sources/draftguru/
      cp -a /mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/records/first-kick-goal.csv data/records/first-kick-goal.csv
      chmod -R u+w data/sources
      echo "porcelain lines: $(git status --porcelain | wc -l)" ;;
    db)
      set -e
      [ -d $A/pg ] || IR init
      IR start; IR roles
      IR create-db $T
      $H register:rebuild -- bash -c "cd $A/src && node --import tsx tools/v2/isolated-pg.ts run $T -- node node_modules/tsx/dist/cli.mjs tools/db/rebuild-test.ts --target isolated --acknowledge-destroy $T > $A/logs/rebuild.log 2>&1"
      grep -E 'AFLDB-FINAL-VALIDATION' $A/logs/rebuild.log
      mkdir -p $A/bridge
      IR run $T -- $AFLDB_PYTHON tools/rebuild/draftguru/export_person_bridge.py --resolve-against isolated --parent data/reference/draftguru-person-bridge-20260918-v3.json --out $A/bridge/child.json > $A/logs/bridge.log 2>&1
      IR create-db $B --template $T
      IR run $B -- $AFLDB_PYTHON tools/rebuild/draftguru/import_draftguru.py --label annual-html-20260826 --bridge $A/bridge/child.json > $A/logs/dg-import.log 2>&1
      IR run $B -- node -e "const s=require('postgres')(process.env.AFLDB_TEST_DATABASE_URL,{max:1});s.unsafe('VACUUM (ANALYZE)').then(()=>s.end())"
      du -sh $A/pg; echo DB-BUILD-DONE ;;
    start) IR start ;;
    stop) IR stop ;;
    status) IR status 2>&1 | tail -5 ;;
    *) echo "unknown step $step" >&2; exit 2 ;;
  esac
done
