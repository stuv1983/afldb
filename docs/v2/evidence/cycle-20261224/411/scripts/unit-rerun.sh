#!/usr/bin/env bash
# Stream F (c24): restore the snapshot copies into F/app (setup.sh's cp_ro list), then re-run the two files that timed
# out in unit r1, with the snapshots present (the r1 configuration).
set -u
source /mnt/ssd/afldb-cycle-20261224/F/env.sh
cd $W/app
R=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data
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
echo "porcelain $(git status --porcelain | wc -l)"
npm run -s test:preflight > $W/logs/preflight-r3.log 2>&1; echo "test:preflight rc=$?"
HV F:unit-rerun-r3 -- npx vitest run tests/db-test-rebuild.test.ts tests/v2-module-boundaries.test.ts > $W/logs/unit-rerun-r3.log 2>&1
echo "rerun rc=$?"
sed "s/\x1b\[[0-9;]*m//g" $W/logs/unit-rerun-r3.log | grep -E "Test Files|Tests  |✓ tests/|❯ tests/"
