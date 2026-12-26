#!/usr/bin/env bash
# WORKSTATION: takes one slot of the cycle's shared queue on the DEV host, runs qbs-derived.py while it is held, then gives the slot back.
# Usage: bash qbs-hold.sh <REV, 40 hex> <RID>
set -uo pipefail; cd "$(dirname "$0")" || exit 2; REV=${1:?} RID=${2:?}; W=/mnt/ssd/afldb-cycle-20261227
H=(ssh -o BatchMode=yes -o ServerAliveInterval=30 -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100); F=$W/351/hold-$RID
"${H[@]}" "$W/heavy.sh 351:$RID -- bash -c 'echo HELD > $F.on; for i in \$(seq 1 1080); do [ -e $F.off ] && exit 0; sleep 5; done; exit 9'" & hp=$!
until "${H[@]}" "[ -e $F.on ]"; do kill -0 $hp 2> /dev/null || { echo "STOP the slot was not obtained"; exit 2; }; sleep 15; done
echo "slot held $(date -u +%FT%TZ)"; python qbs-derived.py "$REV" "$RID"; rc=$?
"${H[@]}" "touch $F.off"; wait $hp; echo "slot released $(date -u +%FT%TZ); holder exit $?; run exit $rc"; exit $rc
