# stages the integration-seed inputs named in docs/testing.md sections 3 and 4 (read-only copies)
set -eu
. "$(dirname "$0")/env.sh"; cd $W/src
R=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data
c() { mkdir -p "data/$(dirname "$1")"; cp -a -T "$R/$1" "data/$1"; }
c sources/afltables/fitzroy_core/c2-2026-final-core-v1; c sources/afltables/fitzroy_core/c2-2026-final-ladder-v1
c sources/afltables/club_lists/club-lists-20260905; c sources/afl_api/rosters/rosters-20260905
c sources/afltables/coaches/coaches-20260905/raw; c sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar
c sources/draftguru/annual-html-20260826; c records/first-kick-goal.csv
git status --porcelain
