#!/usr/bin/env bash
# cand384.sh: CAND-M 3439bb3f plus the one ISSUE-384 commit 94a16c48, in a scratch tree that is never committed or pushed.
set -uo pipefail
A=/mnt/ssd/afldb-cycle-20261227/register; H=/mnt/ssd/afldb-cycle-20261227/light.sh
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; unset NODE_OPTIONS NODE_PATH; export AFLDB_PYTHON=$A/src/.venv/bin/python
W=$A/w384; L=$A/logs/384; mkdir -p $L
until grep -q "^== db" $A/logs/setup.log; do sleep 15; done
cd $W
echo "base $(git rev-parse HEAD) staged: $(git diff --cached --stat | tail -1)"
ln -s $A/src/node_modules $W/node_modules; echo "node_modules: the branch install; its lock differs from CAND-M only by added development packages"
( cd $A/src && git ls-files -o -i --exclude-standard data | tar -cf - -T - ) | tar -xf - -C $W   # the git-ignored source snapshots
( cd $A/src && tar -cf - data/records/first-kick-goal.csv ) | tar -xf - -C $W 2>/dev/null
echo "tracked files changed: $(git diff --name-only | wc -l) unstaged, $(git diff --cached --name-only | wc -l) staged"
$H register:384-tsc -- npm run -s typecheck > $L/tsc.log 2>&1; echo "typecheck exit=$?"
$H register:384-unit -- npm run -s test:unit > $L/unit.log 2>&1; echo "test:unit exit=$?"
grep -aE "Test Files|     Tests|^ FAIL" $L/unit.log | sort -u | head -30; echo "C384-DONE $(date -u +%FT%TZ)"
