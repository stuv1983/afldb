#!/usr/bin/env bash
# Stream G (c24, ISSUE-427) workspace setup on streamanator. Fresh clone + read-only source copies + npm ci + .venv.
set -euo pipefail
G=/mnt/ssd/afldb-cycle-20261224/G
REV=${1:-4930000bc3fbefa08e5b764f98a61568e9d6b64b}
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
cd "$G"
echo "== start $(date -u +%FT%TZ) rev $REV"
[ -d src ] || git clone -q https://github.com/stuv1983/afldb.git src
cd src
git fetch -q origin
git checkout -q "$REV"
echo "head $(git rev-parse HEAD) status $(git status --porcelain | wc -l)"
C=/mnt/ssd/afldb-rem3-rebuild-20261114/cand
cp_named() { mkdir -p "$(dirname "$2")"; [ -e "$2" ] || cp -a "$1" "$2"; }
cp_named $C/data/sources/afl_api/rosters/rosters-20260905 data/sources/afl_api/rosters/rosters-20260905
cp_named $C/data/sources/afltables/club_lists/club-lists-20260905 data/sources/afltables/club_lists/club-lists-20260905
cp_named $C/data/sources/afltables/fitzroy_core/c2-2026-final-core-v1 data/sources/afltables/fitzroy_core/c2-2026-final-core-v1
cp_named $C/data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1 data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1
cp_named $C/data/sources/afltables/coaches/coaches-20260905/raw data/sources/afltables/coaches/coaches-20260905/raw
cp_named $C/data/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar data/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar
cp_named $C/data/sources/draftguru/annual-html-20260826 data/sources/draftguru/annual-html-20260826
cp_named $C/data/records/first-kick-goal.csv data/records/first-kick-goal.csv
cp_named /mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources/afltables/fitzroy_core/full-history-20260902 data/sources/afltables/fitzroy_core/full-history-20260902
cp_named /mnt/ssd/afldb-close-20261108T061620Z/data/sources/draftguru/person-html-20260826 data/sources/draftguru/person-html-20260826
cp_named /mnt/ssd/afldb-backlog-20261122-dg/src/data/sources/draftguru/full-history-20260826 data/sources/draftguru/full-history-20260826
chmod -R u+w data/sources
for p in data/sources/afl_api/rosters/rosters-20260905 data/sources/afltables/club_lists/club-lists-20260905 \
         data/sources/afltables/fitzroy_core/c2-2026-final-core-v1 data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1 \
         data/sources/afltables/coaches/coaches-20260905/raw data/sources/draftguru/annual-html-20260826 \
         data/sources/afltables/fitzroy_core/full-history-20260902 data/sources/draftguru/person-html-20260826 \
         data/sources/draftguru/full-history-20260826; do
  n=$(find "$p" -type f | wc -l)
  t=$(cd "$p" && find . -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -c1-64)
  echo "PREREQ $p files=$n tree-sha256=$t"
done
echo "PREREQ tar sha256=$(sha256sum data/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar | cut -c1-64)"
echo "PREREQ fkg sha256=$(sha256sum data/records/first-kick-goal.csv | cut -c1-64)"
[ -e data/sources/afl_api/fixtures ] && echo "WARN afl_api/fixtures present" || echo "afl_api/fixtures absent (withheld inputs not staged)"
echo "status after staging: $(git status --porcelain | wc -l)"
[ -d node_modules ] || npm ci --no-audit --no-fund > "$G/npm-ci.log" 2>&1
echo "npm ci rc=$? node $(node -v)"
if [ ! -x .venv/bin/python ]; then
  python3.12 -m venv .venv
  .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: \
    -r tools/rebuild/python-runtime.requirements.txt > "$G/venv.log" 2>&1
fi
.venv/bin/python -c 'import psycopg, sys; print("python", sys.version.split()[0], "psycopg", psycopg.__version__)'
echo "status at end: $(git status --porcelain | wc -l)"
echo "== SETUP-DONE $(date -u +%FT%TZ)"
