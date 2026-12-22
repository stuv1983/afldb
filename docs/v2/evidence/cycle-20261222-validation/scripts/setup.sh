set -euo pipefail
source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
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
echo "status: $(git status --porcelain | wc -l)"
echo "== npm ci"; node -v; npm -v
npm ci 2>&1 | tail -5
echo "== venv"
python3.12 -m venv .venv
.venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt
.venv/bin/python -c "import psycopg; print(psycopg.__version__)"
echo "status: $(git status --porcelain | wc -l)"
echo SETUP-DONE
