# Stream E setup: clone 79c755ae from GitHub, stage the git-ignored snapshots read-only by name (V recipe,
# docs/testing.md section 3), npm ci, venv, Playwright browsers. Logs to $E/setup.txt.
set -uo pipefail
V=/mnt/ssd/afldb-cycle-20261223b/E
REV=79c755ae62f650f020f22576d0c638261da2b0f9
[ -e $V/src ] && { echo "E/src exists; refusing"; exit 3; }
mkdir -p $V/evidence/logs
git clone -q --no-checkout https://github.com/stuv1983/afldb.git $V/src || exit 4
cd $V/src && git checkout -q --detach $REV || exit 5
source $V/scripts/env.sh
O=$E/setup.txt
echo "== start $(date -u +%FT%TZ) head $(git rev-parse HEAD) status $(git status --porcelain | wc -l)" >> $O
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
[ -e $D/afl_api/fixtures ] && echo "WARNING data/sources/afl_api/fixtures exists" >> $O || echo "afl_api/fixtures absent (withheld inputs not staged)" >> $O
echo "== npm ci node $(node -v) npm $(npm -v)" >> $O
t0=$(date +%s); npm ci --no-audit --no-fund > $E/logs/npm-ci.log 2>&1; echo "npm-ci rc=$? $(( $(date +%s)-t0 ))s" >> $O
python3.12 -m venv .venv
.venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt > $E/logs/venv.log 2>&1; echo "venv pip rc=$?" >> $O
echo "python $(.venv/bin/python --version 2>&1) psycopg $(.venv/bin/python -c 'import psycopg; print(psycopg.__version__)' 2>&1)" >> $O
(npx playwright --version) >> $O 2>&1
(npx playwright install chromium firefox > $E/logs/pw-install.log 2>&1); echo "pw-install rc=$? $(ls $V/pw-browsers | tr '\n' ' ')" >> $O
echo "status at end: $(git status --porcelain | wc -l)" >> $O
echo "== SETUP-DONE $(date -u +%FT%TZ)" >> $O
