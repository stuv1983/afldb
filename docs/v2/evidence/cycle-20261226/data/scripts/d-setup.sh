# clone at $1 (a pushed SHA), stage the named snapshots (docs/testing.md section 3), npm ci, venv
source "$(dirname "$0")/d-env.sh"
[ -d $W/src/.git ] || git clone -q https://github.com/stuv1983/afldb.git $W/src || exit 1
cd $W/src && git checkout -q --detach "$1" || exit 1
A=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data; D=data/sources
mkdir -p $D/afl_api/rosters $D/afltables/club_lists $D/afltables/fitzroy_core $D/draftguru $D/afltables/coaches/coaches-20260905
cp -a $A/sources/afl_api/rosters/rosters-20260905 $D/afl_api/rosters/
cp -a $A/sources/afltables/club_lists/club-lists-20260905 $D/afltables/club_lists/
cp -a $A/sources/afltables/fitzroy_core/c2-2026-final-core-v1 $A/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1 $D/afltables/fitzroy_core/
cp -a $A/sources/afltables/coaches/coaches-20260905/raw $A/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar $D/afltables/coaches/coaches-20260905/
cp -a $A/sources/draftguru/annual-html-20260826 $D/draftguru/
cp -a $A/records/first-kick-goal.csv data/records/
cp -a /mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources/afltables/fitzroy_core/full-history-20260902 $D/afltables/fitzroy_core/
cp -a /mnt/ssd/afldb-close-20261108T061620Z/data/sources/draftguru/person-html-20260826 $D/draftguru/
cp -a /mnt/ssd/afldb-backlog-20261122-dg/src/data/sources/draftguru/full-history-20260826 $D/draftguru/
echo "staged; status $(git status --porcelain | wc -l) head $(git rev-parse HEAD)"
step npm-ci npm ci --no-audit --no-fund
python3.12 -m venv .venv && step pip .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt
.venv/bin/python -c 'import psycopg; print("psycopg", psycopg.__version__)'
echo "SETUP-DONE"
