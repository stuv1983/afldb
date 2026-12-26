#!/usr/bin/env bash
# Stream 433 (c1226): the settle CLI on a fresh copy of the seeded base.
set -u
source /mnt/ssd/afldb-cycle-20261226/433/env.sh
D=afldb_v2_c1226433cli_test
cd $W/src
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -u +%FT%TZ)"
IR create-db $D --template $BASE || exit 3
IR run $D -- node $W/cli-e2e.cjs; rc=$?
echo "cli-e2e rc=$rc end $(date -u +%FT%TZ)"
IR drop-db $D --acknowledge-destroy $D 2>&1 | grep -v "^isolated-pg: " || true
exit $rc
