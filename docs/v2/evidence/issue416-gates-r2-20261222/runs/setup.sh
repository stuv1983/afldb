#!/usr/bin/env bash
# ISSUE-416 r2: fresh disposable workspace on streamanator (no sudo). Read-only copies of the named source inputs.
set -euo pipefail
W=/mnt/ssd/afldb-i416r2-20261222T0620Z
test ! -e "$W" || { echo "refusing: $W exists"; exit 2; }
mkdir -p "$W/bridge" "$W/capture-root" "$W/runs"
git clone -q --branch claude/issue-416-gates-r2 https://github.com/stuv1983/afldb "$W/src"
cd "$W/src"
git log -1 --format=%H
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
node --version
R=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data
Q=/mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources
mkdir -p data/sources/afl_api/rosters data/sources/afltables/club_lists data/sources/afltables/coaches/coaches-20260905 \
         data/sources/afltables/fitzroy_core data/sources/draftguru
cp -a "$R/sources/afl_api/rosters/rosters-20260905" data/sources/afl_api/rosters/
cp -a "$R/sources/afltables/club_lists/club-lists-20260905" data/sources/afltables/club_lists/
cp -a "$R/sources/afltables/coaches/coaches-20260905/raw" data/sources/afltables/coaches/coaches-20260905/
cp -a "$R/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar" data/sources/afltables/coaches/coaches-20260905/
cp -a "$R/sources/afltables/fitzroy_core/c2-2026-final-core-v1" "$R/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1" data/sources/afltables/fitzroy_core/
cp -a "$Q/afltables/fitzroy_core/full-history-20260902" data/sources/afltables/fitzroy_core/
cp -a "$R/sources/draftguru/annual-html-20260826" data/sources/draftguru/
cp -a /mnt/ssd/afldb-close-20261108T061620Z/data/sources/draftguru/person-html-20260826 data/sources/draftguru/
cp -a /mnt/ssd/afldb-backlog-20261122-dg/src/data/sources/draftguru/full-history-20260826 data/sources/draftguru/
cp -a "$R/records/first-kick-goal.csv" data/records/first-kick-goal.csv
echo "--- git status (must be empty)"; git status --porcelain
python3.12 -m venv .venv
.venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: \
  -r tools/rebuild/python-runtime.requirements.txt
.venv/bin/python -c 'import psycopg; print("psycopg", psycopg.__version__)'
npm ci --ignore-scripts --no-audit --no-fund 2>&1 | tail -2
echo "--- git status after install (must be empty)"; git status --porcelain
echo SETUP-DONE
