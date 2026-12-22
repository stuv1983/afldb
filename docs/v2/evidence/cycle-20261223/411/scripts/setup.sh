#!/usr/bin/env bash
# Stream X (ISSUE-411) workspace setup on streamanator. Creates only paths under $W.
set -euo pipefail
W=/mnt/ssd/afldb-cycle-20261223/X
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
cd "$W"
if [ ! -d src/.git ]; then
  git clone -q in/c23-411.bundle src
  (cd src && git checkout -q -B claude/c23-411 origin/claude/c23-411)
fi
cd src
git log --oneline -1
node --version
if [ ! -d node_modules ]; then npm ci --no-audit --no-fund > "$W/npm-ci.log" 2>&1; echo "npm ci rc=$?"; fi
if [ ! -x .venv/bin/python ]; then
  python3.12 -m venv .venv
  .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: \
    -r tools/rebuild/python-runtime.requirements.txt
fi
.venv/bin/python -c 'import psycopg; print("psycopg", psycopg.__version__)'

# Source snapshots (docs/testing.md section 3): named directories and files only, read-only copies.
R3=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data
Q3=/mnt/ssd/afldb-rem3-qual-20261114/cand/data
CL=/mnt/ssd/afldb-close-20261108T061620Z/data
DG=/mnt/ssd/afldb-backlog-20261122-dg/src/data
cp_named() { # <src> <dest-rel>
  local s="$1" d="$2"
  if [ -e "$d" ]; then echo "exists: $d"; return; fi
  mkdir -p "$(dirname "$d")"
  cp -a "$s" "$d"
  echo "copied: $d ($(find "$d" -type f | wc -l) files)"
}
S=data/sources
cp_named $Q3/sources/afltables/fitzroy_core/full-history-20260902 $S/afltables/fitzroy_core/full-history-20260902
cp_named $R3/sources/afltables/fitzroy_core/c2-2026-final-core-v1 $S/afltables/fitzroy_core/c2-2026-final-core-v1
cp_named $R3/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1 $S/afltables/fitzroy_core/c2-2026-final-ladder-v1
cp_named $R3/sources/afl_api/rosters/rosters-20260905 $S/afl_api/rosters/rosters-20260905
cp_named $R3/sources/afltables/club_lists/club-lists-20260905 $S/afltables/club_lists/club-lists-20260905
cp_named $R3/sources/afltables/coaches/coaches-20260905/raw $S/afltables/coaches/coaches-20260905/raw
cp_named $R3/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar $S/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar
cp_named $R3/sources/draftguru/annual-html-20260826 $S/draftguru/annual-html-20260826
cp_named $CL/sources/draftguru/person-html-20260826 $S/draftguru/person-html-20260826
cp_named $DG/sources/draftguru/full-history-20260826 $S/draftguru/full-history-20260826
cp_named $R3/records/first-kick-goal.csv data/records/first-kick-goal.csv
echo "--- git status (must be empty)"
git status --porcelain | head
echo SETUP-DONE
