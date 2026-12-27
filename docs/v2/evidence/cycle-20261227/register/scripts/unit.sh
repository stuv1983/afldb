#!/usr/bin/env bash
# unit.sh <sha>: typecheck, lint gate and the DB-free suite on a clean checkout of the pushed revision, with the source snapshots.
set -uo pipefail
A=/mnt/ssd/afldb-cycle-20261227/register; H=/mnt/ssd/afldb-cycle-20261227/light.sh; REV=$1; W=$A/wu-${REV:0:8}; L=$A/logs/$REV; mkdir -p $L
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; unset NODE_OPTIONS NODE_PATH; export AFLDB_PYTHON=$A/src/.venv/bin/python
cd $A/src
git ls-files -o -i --exclude-standard data | tar -cf - -T - | tar -xf - -C $W
cd $W; echo "rev $(git rev-parse HEAD) node $(node -v) porcelain $(git status --porcelain -uno | wc -l) start $(date -u +%FT%TZ)"
$H register:tsc -- npm run -s typecheck > $L/tsc.log 2>&1; echo "typecheck exit=$?"
$H register:lint -- npm run -s lint:gate > $L/lint.log 2>&1; echo "lint:gate exit=$?"; tail -2 $L/lint.log
$H register:unit -- npm run -s test:unit > $L/unit.log 2>&1; echo "test:unit exit=$?"
grep -aE "Test Files|     Tests|^ FAIL" $L/unit.log | sort -u | head -30; echo "UNIT-DONE $(date -u +%FT%TZ)"
