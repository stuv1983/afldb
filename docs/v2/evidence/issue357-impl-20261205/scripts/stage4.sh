#!/bin/bash
# Stage 4: E3b, a run that is genuinely stalled while still active (activating) is reported as stalled.
# Stage 3's E3 query took ~20 s over 1M files, so the 20 s TimeoutStartSec fired first and it saw the timeout instead.
# Here the wrapper itself blocks: its lock path is a FIFO, so `exec 9>>lock` waits for a reader that never comes.
set -u
. "$(dirname "$0")/env.sh"
pull() { PATH=$W/sshstub:$PATH AFLDB_OPS_STATE=$W/state AFLDB_PROD_SSH=arm@afldb-disk.invalid AFLDB_ALARM_CMD="cat >> $W/sink" sh $OPS/afldb-disk-check.sh; log "pull rc=$?"; }
export AFLDB_DISK_MAX_APP_FILES=100000   # the ~54k survivor files of the big tree would otherwise add files>30000
start_app
rm -f $W/sink
mkdir -p $UD/$PU.d
printf '[Service]\nTimeoutStartSec=150s\nEnvironment=AFLDB_ISR_PRUNE_LOCK=%s/state/stall.fifo\n' "$OPS" > $UD/$PU.d/zz-trial-stall.conf
rm -f $OPS/state/stall.fifo; mkfifo $OPS/state/stall.fifo
set_mode dry-run
$SD reset-failed $PU 2>/dev/null
$SD start --no-block $PU; sleep 3
log "unit: $(prune_facts)"
log "status at real now: $(sh $OPS/afldb-disk-status.sh; echo " rc=$?")"
fut=$(( $(date +%s) + 16 * 60 ))
log "status at now+16min: $(AFLDB_DISK_NOW=$fut sh $OPS/afldb-disk-status.sh; echo " rc=$?")"
AFLDB_DISK_NOW=$fut pull
cat $W/sink
for i in $(seq 1 200); do [ "$($SD show $PU -p ActiveState --value)" = activating ] || break; sleep 1; done
log "unit after TimeoutStartSec: $(prune_facts)"
log "status: $(sh $OPS/afldb-disk-status.sh; echo " rc=$?")"
rm -f $UD/$PU.d/zz-trial-stall.conf $OPS/state/stall.fifo; $SD daemon-reload
log "stage4 done"
