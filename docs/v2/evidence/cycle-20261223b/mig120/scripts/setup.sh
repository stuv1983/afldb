# Stream Q setup (V recipe): clone at a SHA, stage the git-ignored snapshots read-only by name (docs/testing.md section 3),
# npm ci, venv. Usage: bash setup.sh <dir-name: src|co> <sha>. Logs to $E/setup-<dir>.txt.
set -uo pipefail
Q=/mnt/ssd/afldb-cycle-20261223b/Q
N=${1:?src|co}; SHA=${2:?sha}
[ -e $Q/$N ] && { echo "$Q/$N exists; refusing"; exit 3; }
mkdir -p $Q/evidence/logs
git clone -q --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git $Q/$N || exit 4
cd $Q/$N && git -c advice.detachedHead=false checkout -q --detach "$SHA" || exit 5
source $Q/scripts/env.sh
cd $Q/$N
O=$E/setup-$N.txt
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) tree $(git rev-parse 'HEAD^{tree}') status $(git status --porcelain | wc -l)" >> $O
if [ "$N" = src ]; then
R=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data
D=data/sources
mkdir -p $D/afl_api/rosters $D/afltables/club_lists $D/afltables/fitzroy_core $D/draftguru $D/afltables/coaches/coaches-20260905 data/records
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
[ -e $D/afl_api/fixtures ] && echo "WARNING data/sources/afl_api/fixtures exists" >> $O || echo "afl_api/fixtures absent (withheld inputs not staged)" >> $O
fi
echo "== npm ci node $(node -v) npm $(npm -v)" >> $O
t0=$(date +%s); npm ci --no-audit --no-fund > $E/logs/npm-ci-$N.log 2>&1; echo "npm-ci rc=$? $(( $(date +%s)-t0 ))s" >> $O
if [ "$N" = src ]; then
python3.12 -m venv .venv
.venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt > $E/logs/venv.log 2>&1; echo "venv pip rc=$?" >> $O
echo "python $(.venv/bin/python --version 2>&1) psycopg $(.venv/bin/python -c 'import psycopg; print(psycopg.__version__)' 2>&1)" >> $O
fi
echo "status at end: $(git status --porcelain | wc -l)" >> $O
echo "== SETUP-DONE $(date -u +%FT%TZ)" >> $O
