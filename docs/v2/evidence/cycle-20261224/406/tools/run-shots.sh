#!/usr/bin/env bash
# Stream A (c24): before/after screenshots (shots.cjs) on one isolated build, Chromium and Firefox.
# usage: run-shots.sh <build> <port> <prefix> <design> [shots.cjs args...]
set -u
A=/mnt/ssd/afldb-cycle-20261224/A; b="$1"; port="$2"; prefix="$3"; design="$4"; shift 4
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
$A/build-serve.sh start "$b" "$port" || exit 1
for e in chromium firefox; do
  timeout 1800 node $A/shots.cjs $A/fix/src "http://127.0.0.1:$port" $A/shots/ba "$prefix" --engine $e --design "$design" --admin-dir $A/admin-cred "$@" 2>&1 | tail -8
  sleep 31
done
$A/build-serve.sh stop "$port"
echo RUN-SHOTS-DONE $prefix
