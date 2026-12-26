#!/usr/bin/env bash
# Stream 433 (c1226): DB-free gates. Usage: unit.sh <label>
set -u
source /mnt/ssd/afldb-cycle-20261226/433/env.sh
L=${1:?label}
cd $W/src
M=$W/logs/unit-$L.meta
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -u +%FT%TZ)" > $M
npm run -s test:preflight > $W/logs/preflight-$L.log 2>&1; echo "test:preflight rc=$?" >> $M
npm run -s typecheck > $W/logs/typecheck-$L.log 2>&1; echo "typecheck rc=$?" >> $M
npm run -s lint:gate > $W/logs/lintgate-$L.log 2>&1; echo "lint:gate rc=$?" >> $M
HV 433:unit-$L -- npm run -s test:unit > $W/logs/unit-$L.log 2>&1; echo "test:unit rc=$?" >> $M
grep -aE "Test Files|Tests  | FAIL " $W/logs/unit-$L.log | sort -u >> $M
echo "UNIT-DONE $(date -u +%FT%TZ)" >> $M
cat $M
