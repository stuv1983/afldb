#!/usr/bin/env bash
# ISSUE-350 / ISSUE-332: hourly settle-check liveness reading (read-only, run on streamanator as arm).
# Counts the scheduled :17 runs from the first scheduled run (2026-11-22T04:17Z) to the last :17 that has passed,
# lists every scheduled line that is not "rc=0 AFLDB_SETTLE_STATUS OK", and lists the missing hours.
# Usage: bash g0b-liveness.sh [LOG]   (default /home/arm/afldb-ops/state/settle-check.log). Writes nothing.
set -u -o pipefail
export LC_ALL=C
LOG=${1:-/home/arm/afldb-ops/state/settle-check.log}
FIRST=2026-11-22T04:17:00Z
[ -r "$LOG" ] || { echo "STOP: $LOG unreadable"; exit 2; }
f=$(date -u -d "$FIRST" +%s); now=$(date -u +%s)
last=$(( (now - 120 - f) / 3600 * 3600 + f ))          # the last :17 run that should have logged (2 min grace)
expected=$(( (last - f) / 3600 + 1 ))
exp_hours=$(for ((t = f; t <= last; t += 3600)); do date -u -d "@$t" +%Y-%m-%dT%H; done)
# scheduled lines in the window: timestamp at minute 17, hour between FIRST and last
sched=$(grep -E '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:17:[0-9]{2}Z ' "$LOG" | awk -v a="${FIRST:0:13}" -v b="$(date -u -d "@$last" +%Y-%m-%dT%H)" 'substr($1,1,13) >= a && substr($1,1,13) <= b')
present_hours=$(printf '%s\n' "$sched" | grep -v '^$' | cut -c1-13 | sort -u)
ok_hours=$(printf '%s\n' "$sched" | grep -E ' rc=0 AFLDB_SETTLE_STATUS OK$' | cut -c1-13 | sort -u)
n_present=$(printf '%s\n' "$present_hours" | grep -c .)
n_ok=$(printf '%s\n' "$ok_hours" | grep -c .)
echo "window $FIRST .. $(date -u -d "@$last" +%FT%TZ)  log lines total $(wc -l < "$LOG")"
echo "expected $expected  present $n_present  present_ok $n_ok  missing $((expected - n_present))"
printf '%s\n' "$sched" | grep -v -E ' rc=0 AFLDB_SETTLE_STATUS OK$' | grep . | sed 's/^/NOT OK: /'
comm -23 <(printf '%s\n' "$exp_hours" | sort -u) <(printf '%s\n' "$present_hours") | sed 's/$/:17Z/; s/^/MISSING: /'
echo "last line: $(tail -1 "$LOG")"
