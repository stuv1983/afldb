#!/usr/bin/env bash
# Stream 406 (c24b) workspace setup on streamanator: base checkout at 5ef8bff7, deps, venv, snapshots, private cluster 55950.
set -euo pipefail
A=/mnt/ssd/afldb-cycle-20261224b/406; H=/mnt/ssd/afldb-cycle-20261224b/heavy.sh
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
mkdir -p $A/logs
step="${1:-all}"
if [ "$step" = clone ] || [ "$step" = all ]; then
  [ -d $A/base/src ] || git clone -q https://github.com/stuv1983/afldb.git $A/base/src
  cd $A/base/src && git checkout -q --detach 5ef8bff7 && git log --oneline -1
fi
if [ "$step" = deps ] || [ "$step" = all ]; then
  cd $A/base/src
  $H 406:npm-ci-base -- bash -c "cd $A/base/src && npm ci --no-audit --no-fund > $A/logs/npm-ci-base.log 2>&1"; echo "npm ci rc=$?"
  [ -x .venv/bin/python ] || python3.12 -m venv .venv
  .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt
  .venv/bin/python -c 'import psycopg; print("psycopg", psycopg.__version__)'
fi
if [ "$step" = snap ] || [ "$step" = all ]; then
  cd $A/base/src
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
  echo "git status:"; git status --porcelain | head
fi
