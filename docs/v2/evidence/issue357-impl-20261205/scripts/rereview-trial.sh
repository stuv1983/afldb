#!/bin/bash
# AFLDB-ISSUE-357 re-review round trial (5 Dec 2026): the review-fix trial repeated with the changed wrapper and status script (prune script f4ebfb73 unchanged).
# Disposable DEV workspace only. systemctl is a file-backed stub (as in tests/prune-not-found.test.ts); the "web service"
# is a real process whose cwd is the release. NOT run through a systemd unit (the d2efbcf1 trial was).
set -u
W=/mnt/ssd/afldb-i357-r2-20261205; R=$W/repo
REL=$W/fx/releases/r1; APP=$REL/.next/standalone/.next/server/app
ts() { date -u +%Y-%m-%dT%H:%M:%SZ; }; log() { echo "[$(ts)] $*"; }
eligible() { local n=0 p c; for p in players matches seasons brownlow clubs venues honour-teams sitemap; do [ -d "$APP/$p" ] || continue
  c=$(find "$APP/$p" -maxdepth 1 -type f -name '*.meta' -mmin +30 -print0 | xargs -0 -r grep -lE '"status":[[:space:]]*(404|307|308)([^0-9]|$)' | wc -l); n=$((n+c)); done; echo $n; }
mkdir -p "$APP" $W/ops/state $W/bin $W/sd
log "host $(hostname) kernel $(uname -r) bash $BASH_VERSION fs $(df -PT $W | awk 'NR==2{print $2}')"
log "seed start"; python3 $R/docs/v2/evidence/issue357-impl-20261205/scripts/seed.py "$APP" | tail -3; log "seed done"
printf '#!/bin/sh\n[ "$1" = show ] || exit 1\ncat "$STUB_SD/$2.$4" 2>/dev/null\nexit 0\n' > $W/bin/systemctl; chmod 755 $W/bin/systemctl
( cd "$REL" && exec sleep 7200 ) & APPPID=$!
echo active > $W/sd/afldb.service.ActiveState; echo $APPPID > $W/sd/afldb.service.MainPID
install -m 644 $R/tools/maintenance/prune-not-found.sh $R/deploy/afldb-isr-prune.sh $R/deploy/afldb-disk-status.sh $W/ops/
sha256sum $W/ops/*.sh
export STUB_SD=$W/sd AFLDB_ISR_SYSTEMCTL=$W/bin/systemctl AFLDB_ISR_PRUNE_SCRIPT=$W/ops/prune-not-found.sh \
  AFLDB_ISR_PRUNE_LOCK=$W/ops/state/isr-prune.lock AFLDB_ISR_PRUNE_STATE_DIR=$W/ops/state
log "files before=$(find "$APP" -type f | wc -l) eligible before=$(eligible)"
run() { local t0 t1 rc; t0=$(date +%s.%N); AFLDB_ISR_PRUNE_MODE=$1 bash $W/ops/afldb-isr-prune.sh; rc=$?; t1=$(date +%s.%N)
  log "$2 mode=$1 wrapper rc=$rc wall_s=$(awk -v a=$t0 -v b=$t1 'BEGIN{printf "%.2f", b-a}') last=$(cat $W/ops/state/isr-prune.last 2>/dev/null) event=$(cat $W/ops/state/isr-prune.event 2>/dev/null || echo none)"; }
run dry-run A2
log "files after dry run=$(find "$APP" -type f | wc -l)"
run delete T3
run delete T3-rerun
log "files after=$(find "$APP" -type f | wc -l) eligible after=$(eligible)"
log "html without meta=$(for p in players matches seasons brownlow clubs venues honour-teams; do find "$APP/$p" -maxdepth 1 -name '*.html' 2>/dev/null; done | while IFS= read -r h; do [ -e "${h%.html}.meta" ] || echo x; done | wc -l)"
log "survivor metas: players=$(ls "$APP/players" | grep -c '\.meta$') clubs=$(ls "$APP/clubs" | grep -c '\.meta$') seasons=$(ls "$APP/seasons" | grep -c '\.meta$') sitemap=$(ls "$APP/sitemap" | grep -c '\.meta$') awards=$(ls "$APP/awards" | grep -c '\.meta$')"
for u in LoadState:loaded ActiveState:inactive Result:success; do echo "${u#*:}" > "$W/sd/afldb-isr-prune.service.${u%%:*}"; done
log "status: $(AFLDB_DISK_SYSTEMCTL=$W/bin/systemctl AFLDB_DISK_PRUNE_STATE_DIR=$W/ops/state sh $W/ops/afldb-disk-status.sh; echo " rc=$?")"
kill $APPPID; log "TRIAL END"
