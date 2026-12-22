# Stream T setup: clone the branch bundle, stage the git-ignored snapshots read-only by name (docs/testing.md section 3),
# npm ci, venv. Logs to $E/setup.txt. Recipe from overnight stream V (docs/v2/evidence/overnight-20261222/V/evidence/scripts).
set -uo pipefail
T=/mnt/ssd/afldb-cycle-20261223/T
[ -d $T/src ] || git clone -q -b claude/c23-422 $T/in/t.bundle $T/src
source $T/scripts/env.sh
O=$E/setup.txt
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) status $(git status --porcelain | wc -l)" >> $O
R=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data
D=data/sources
mkdir -p $D/afl_api/rosters $D/afltables/club_lists $D/afltables/fitzroy_core $D/draftguru $D/afltables/coaches/coaches-20260905
cp -a $R/sources/afl_api/rosters/rosters-20260905 $D/afl_api/rosters/
cp -a $R/sources/afltables/club_lists/club-lists-20260905 $D/afltables/club_lists/
cp -a $R/sources/afltables/fitzroy_core/c2-2026-final-core-v1 $R/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1 $D/afltables/fitzroy_core/
cp -a $R/sources/afltables/coaches/coaches-20260905/raw $R/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar $D/afltables/coaches/coaches-20260905/
cp -a $R/sources/draftguru/annual-html-20260826 $D/draftguru/
cp -a $R/records/first-kick-goal.csv data/records/
cp -a /mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources/afltables/fitzroy_core/full-history-20260902 $D/afltables/fitzroy_core/
cp -a /mnt/ssd/afldb-close-20261108T061620Z/data/sources/draftguru/person-html-20260826 $D/draftguru/
cp -a /mnt/ssd/afldb-backlog-20261122-dg/src/data/sources/draftguru/full-history-20260826 $D/draftguru/
echo "copy rc=$? status after staging: $(git status --porcelain | wc -l)" >> $O
for p in $D/afl_api/rosters/rosters-20260905 $D/afltables/club_lists/club-lists-20260905 $D/afltables/fitzroy_core/c2-2026-final-core-v1 \
         $D/afltables/fitzroy_core/c2-2026-final-ladder-v1 $D/afltables/coaches/coaches-20260905/raw $D/draftguru/annual-html-20260826 \
         $D/afltables/fitzroy_core/full-history-20260902 $D/draftguru/person-html-20260826 $D/draftguru/full-history-20260826; do
  n=$(find "$p" -type f | wc -l); h=$( (cd "$p" && find . -type f -print0 | sort -z | xargs -0 sha256sum) | sha256sum | cut -c1-64)
  echo "PREREQ $p files=$n tree-sha256=$h" >> $O
done
for f in $D/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar data/records/first-kick-goal.csv; do echo "PREREQ $f sha256=$(sha256sum $f | cut -c1-64)" >> $O; done
[ -e $D/afl_api/fixtures ] && echo "WARNING data/sources/afl_api/fixtures exists" >> $O || echo "afl_api/fixtures absent (withheld inputs not staged)" >> $O
echo "== npm ci node $(node -v) npm $(npm -v)" >> $O
t0=$(date +%s); npm ci --no-audit --no-fund > $E/logs/npm-ci.log 2>&1; echo "npm-ci rc=$? $(( $(date +%s)-t0 ))s" >> $O
python3.12 -m venv .venv
.venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt > $E/logs/venv.log 2>&1; echo "venv pip rc=$?" >> $O
echo "python $(.venv/bin/python --version 2>&1) psycopg $(.venv/bin/python -c 'import psycopg; print(psycopg.__version__)' 2>&1)" >> $O
echo "pg: $($AFLDB_V2_PG_BIN/postgres --version)" >> $O
echo "status at end: $(git status --porcelain | wc -l)" >> $O
echo "== SETUP-DONE $(date -u +%FT%TZ)" >> $O
