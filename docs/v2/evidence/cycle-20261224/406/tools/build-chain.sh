#!/usr/bin/env bash
# usage: build-chain.sh <ws> <tag> <design...>
A=/mnt/ssd/afldb-cycle-20261224/A; ws=$1; tag=$2; shift 2
for d in "$@"; do $A/build-serve.sh build $ws $d $tag 2>&1 | grep -E "^build|REFUSE|BUILD-DONE|Error" ; done
echo CHAIN-DONE $ws $tag
