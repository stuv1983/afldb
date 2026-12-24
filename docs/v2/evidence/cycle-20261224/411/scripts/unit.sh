#!/usr/bin/env bash
# Stream F (c24): DB-free gates on the branch checkout F/app. Usage: unit.sh <label>
set -u
source /mnt/ssd/afldb-cycle-20261224/F/env.sh
L=${1:-r1}
cd $W/app
M=$W/logs/unit-$L.meta
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -Is)" > $M
npm run -s test:preflight > $W/logs/preflight-$L.log 2>&1; echo "test:preflight rc=$?" >> $M
npm run -s typecheck > $W/logs/typecheck-$L.log 2>&1; echo "typecheck rc=$?" >> $M
npm run -s lint:gate > $W/logs/lintgate-$L.log 2>&1; echo "lint:gate rc=$?" >> $M
HV F:unit-$L -- npm run -s test:unit > $W/logs/unit-$L.log 2>&1; echo "test:unit rc=$?" >> $M
grep -aE "Test Files|Tests  " $W/logs/unit-$L.log >> $M
echo "UNIT-DONE $(date -Is)" >> $M
