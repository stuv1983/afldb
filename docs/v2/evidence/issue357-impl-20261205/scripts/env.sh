# sourced by every trial stage. AFLDB-ISSUE-357 DEV trial, disposable workspace only.
W=$HOME/afldb-i357-trial-20261205
R=$W/repo
OPS=$W/ops
FX=$W/fx
UD=$HOME/.config/systemd/user
SD="systemctl --user"
PU=i357-isr-prune.service
AU=i357-app.service
export AFLDB_DISK_SYSTEMCTL=$W/bin/sdctl AFLDB_DISK_APP_UNIT=$AU AFLDB_DISK_PRUNE_UNIT=$PU AFLDB_DISK_PRUNE_TIMER=i357-isr-prune.timer
ts() { date -u +%Y-%m-%dT%H:%M:%SZ; }
log() { echo "[$(ts)] $*"; }
prune_facts() { $SD show $PU -p ActiveState -p Result -p ExecMainStatus | tr '\n' ' '; echo; }
last_journal() { sleep 0.5; journalctl --user -t afldb-isr-prune -n "${1:-1}" --no-pager -o cat 2>/dev/null | tail -n "${1:-1}"; }
start_app() { # the "web service": WorkingDirectory=$FX/current resolved by the kernel at exec, like afldb.service
  $SD stop $AU 2>/dev/null; $SD reset-failed $AU 2>/dev/null
  systemd-run --user --quiet --unit=i357-app --working-directory="$FX/current" /bin/sleep infinity
  log "app started MainPID=$($SD show $AU -p MainPID --value) cwd=$(readlink /proc/$($SD show $AU -p MainPID --value)/cwd)"
}
run_prune() { # the real unit, blocking like the timer's activation; prints wall seconds, unit facts and the journal line
  $SD reset-failed $PU 2>/dev/null
  local t0 t1; t0=$(date +%s.%N)
  $SD start $PU; local rc=$?
  t1=$(date +%s.%N)
  log "systemctl start rc=$rc wall_s=$(awk -v a="$t0" -v b="$t1" 'BEGIN{printf "%.2f", b-a}')"
  log "unit: $(prune_facts)"
  log "journal: $(last_journal)"
}
set_mode() { mkdir -p $UD/$PU.d; printf '[Service]\nEnvironment=AFLDB_ISR_PRUNE_MODE=%s\n' "$1" > $UD/$PU.d/zz-trial-mode.conf; $SD daemon-reload; log "mode=$1"; }
eligible() { # independent count: aged (>30 min) 404/307/308 .meta directly under the eight prefixes
  local a=$1 n=0 p c
  for p in players matches seasons brownlow clubs venues honour-teams sitemap; do
    [ -d "$a/$p" ] || continue
    c=$(find "$a/$p" -maxdepth 1 -type f -name '*.meta' -mmin +30 -print0 | xargs -0 -r grep -lE '"status":[[:space:]]*(404|307|308)([^0-9]|$)' | wc -l)
    n=$((n + c))
  done
  echo $n
}
