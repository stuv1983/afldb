#!/usr/bin/env bash
# Stream A (c24): after the running Classic f1 build (pid 588092), move the fix workspace to the given head, then build
# the given design:tag pairs one after another. usage: f-chain.sh <short8 head> <design:tag>...
A=/mnt/ssd/afldb-cycle-20261224/A; head=$1; shift
while kill -0 588092 2>/dev/null; do sleep 30; done
cd $A/fix/src && git fetch -q origin claude/c24-406 && git checkout -q -B claude/c24-406 FETCH_HEAD
[ "$(git rev-parse --short=8 HEAD)" = "$head" ] || { echo "HEAD MISMATCH $(git rev-parse --short=8 HEAD)"; exit 3; }
echo "fix/src at $(git rev-parse HEAD)"
cd $A; for pair in "$@"; do ./build-chain.sh fix "${pair#*:}" "${pair%%:*}"; done
echo F-CHAIN-DONE
