#!/bin/bash
# Stage 3b: rerun with the batched prune script: Phase A dry run timing, T1 timed --delete pass, T2 immediate re-run.
set -u
. "$(dirname "$0")/env.sh"
B=$FX/releases/big/.next/standalone/.next/server/app
pull() { PATH=$W/sshstub:$PATH AFLDB_OPS_STATE=$W/state AFLDB_PROD_SSH=arm@afldb-disk.invalid AFLDB_ALARM_CMD="cat >> $W/sink" sh $OPS/afldb-disk-check.sh; log "pull rc=$?"; }
$SD stop i357-isr-prune.timer 2>/dev/null
start_app
rm -f $W/sink

echo; log "=== Phase A: dry run over the full backlog ==="
set_mode dry-run
run_prune

echo; log "=== T1: timed --delete pass ==="
find $B/players -maxdepth 1 -name 'young-*.meta' -exec touch {} +   # keep the young survivors young
log "before: files=$(find $B -type f | wc -l) eligible=$(eligible $B)"
set_mode delete
run_prune
log "unit timestamps: $($SD show $PU -p ExecMainStartTimestamp -p ExecMainExitTimestamp | tr '\n' ' ')"

echo; log "=== T2: immediate re-run ==="
run_prune
log "after: files=$(find $B -type f | wc -l) eligible=$(eligible $B) du=$(du -sh $B | cut -f1)"
for p in players clubs venues honour-teams matches seasons brownlow sitemap awards; do
  printf '  %-13s metas=%s\n' $p "$(find $B/$p -maxdepth 1 -name '*.meta' | wc -l)"
done
log "survivor kinds: real-player=$(ls $B/players | grep -c '^real-player-.*\.meta$') young=$(ls $B/players | grep -c '^young-.*\.meta$') status4040=$(ls $B/players | grep -c '^status4040-.*\.meta$') real-club=$(ls $B/clubs | grep -c '\.meta$') awards=$(ls $B/awards | grep -c '\.meta$') sitemap200=$(ls $B/sitemap | grep -c '\.xml\.meta$')"
shopt -s nullglob; log "orphans (html/rsc without meta) under managed prefixes: $(for p in players clubs venues honour-teams matches seasons brownlow; do for f in $B/$p/*.html; do [ -e "${f%.html}.meta" ] || echo x; done; done | wc -l)"

echo; log "=== status OK with the timer holding the unit ==="
$SD start i357-isr-prune.timer
$SD start $PU
log "status (P10 thresholds): $(sh $OPS/afldb-disk-status.sh; echo " rc=$?")"
log "status (file cap raised to 100000 for the survivors): $(AFLDB_DISK_MAX_APP_FILES=100000 sh $OPS/afldb-disk-status.sh; echo " rc=$?")"
AFLDB_DISK_MAX_APP_FILES=100000 pull
$SD stop i357-isr-prune.timer
log "journal (wrapper lines, this stage):"; journalctl --user -t afldb-isr-prune --since "-40min" --no-pager -o short-iso | tail -n 8
log "stage3 done"
