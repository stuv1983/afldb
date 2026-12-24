#!/usr/bin/env bash
# Stream F (c24, ISSUE-411 D-411-5): fresh Linux workspace on streamanator per docs/testing.md sections 1-4.
# Clone (public repo, branch claude/c24-411), npm ci, in-tree .venv, read-only snapshot copies (named dirs only, never
# data/sources/afl_api/fixtures), private PostgreSQL 16 cluster on 127.0.0.1:55935.
set -euo pipefail
W=/mnt/ssd/afldb-cycle-20261224/F
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
mkdir -p $W/logs
cd $W
[ -d src ] || git clone -q --branch claude/c24-411 https://github.com/stuv1983/afldb.git src
cd src
echo "src at $(git rev-parse HEAD) node $(node -v)"
[ -d node_modules ] || npm ci --no-audit --no-fund > $W/logs/npm-ci.log 2>&1
[ -x .venv/bin/python ] || {
  python3.12 -m venv .venv
  .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: \
    -r tools/rebuild/python-runtime.requirements.txt
}
.venv/bin/python -c 'import psycopg; print("psycopg", psycopg.__version__)'
R=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data
mkdir -p data/sources/afl_api data/sources/afltables/coaches/coaches-20260905 data/sources/afltables/fitzroy_core data/sources/draftguru data/records
cp_ro() { [ -e "$2" ] || cp -a "$1" "$2"; }
cp_ro $R/sources/afl_api/rosters data/sources/afl_api/rosters
cp_ro $R/sources/afltables/club_lists data/sources/afltables/club_lists
cp_ro $R/sources/afltables/coaches/coaches-20260905/raw data/sources/afltables/coaches/coaches-20260905/raw
cp_ro $R/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar data/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar
for d in $(ls $R/sources/afltables/fitzroy_core); do cp_ro $R/sources/afltables/fitzroy_core/$d data/sources/afltables/fitzroy_core/$d; done
cp_ro /mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources/afltables/fitzroy_core/full-history-20260902 data/sources/afltables/fitzroy_core/full-history-20260902
cp_ro $R/sources/draftguru/annual-html-20260826 data/sources/draftguru/annual-html-20260826
cp_ro /mnt/ssd/afldb-close-20261108T061620Z/data/sources/draftguru/person-html-20260826 data/sources/draftguru/person-html-20260826
cp_ro /mnt/ssd/afldb-backlog-20261122-dg/src/data/sources/draftguru/full-history-20260826 data/sources/draftguru/full-history-20260826
cp_ro $R/records/first-kick-goal.csv data/records/first-kick-goal.csv
chmod -R u+w data/sources data/records/first-kick-goal.csv
echo "git status --porcelain lines: $(git status --porcelain | wc -l)"
git status --porcelain | head
ls data/sources/afltables/fitzroy_core
echo SETUP-DONE
