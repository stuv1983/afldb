#!/usr/bin/env bash
# Stream A (c24): DB-free suite, typecheck and lint gate on Linux Node 22 at a pinned head. usage: a-tests.sh <sha>
set -u
A=/mnt/ssd/afldb-cycle-20261224/A; H=/mnt/ssd/afldb-cycle-20261224/heavy.sh; sha=$1
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; unset NODE_OPTIONS NODE_PATH
cd $A/test/src && git fetch -q origin claude/c24-406 && git checkout -q --detach "$sha" || exit 3
echo "head $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -u +%FT%TZ)"
git status --porcelain | head -5
npm run -s test:preflight > $A/logs/t-preflight.log 2>&1; echo "preflight rc=$?"; tail -n 5 $A/logs/t-preflight.log
$H A:unit -- npm run -s test:unit > $A/logs/t-unit.log 2>&1; echo "unit rc=$?"; grep -E "Test Files|Tests |Duration" $A/logs/t-unit.log | tail -4
$H A:typecheck -- npm run -s typecheck > $A/logs/t-typecheck.log 2>&1; echo "typecheck rc=$?"; tail -n 3 $A/logs/t-typecheck.log
$H A:lintgate -- npm run -s lint:gate > $A/logs/t-lint.log 2>&1; echo "lint:gate rc=$?"; tail -n 4 $A/logs/t-lint.log
echo "A-TESTS-DONE $(date -u +%FT%TZ)"
