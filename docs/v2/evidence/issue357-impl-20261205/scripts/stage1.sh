#!/bin/bash
# Stage 1: install the trial copies, then E1 (release switch) and E2 (failure propagation and detection) on small trees.
set -u
. "$(dirname "$0")/env.sh"
log "stage1 host=$(hostname) systemd=$(systemctl --version | head -1)"
mkdir -p $OPS/state $W/bin $W/sshstub $UD
install -m 644 $R/tools/maintenance/prune-not-found.sh $OPS/prune-not-found.sh
install -m 644 $R/deploy/afldb-isr-prune.sh $R/deploy/afldb-disk-status.sh $R/deploy/afldb-disk-check.sh $OPS/
sha256sum $OPS/*.sh
printf '#!/bin/sh\nexec systemctl --user "$@"\n' > $W/bin/sdctl; chmod 755 $W/bin/sdctl
# forced-command simulation: the pull's ssh runs the status script locally, whatever its arguments
printf '#!/bin/sh\nexec sh %s/afldb-disk-status.sh\n' "$OPS" > $W/sshstub/ssh; chmod 755 $W/sshstub/ssh

# the shipped unit, adapted only for a user manager and the workspace paths
# A user manager cannot apply the system unit's sandbox (first attempt: 218/CAPABILITIES "Failed to drop capabilities"),
# so the trial copy drops the hardening block (from "# Hardening" to the end); every other line is the shipped unit.
sed -e '/^User=/d' -e '/^Group=/d' -e '/^# Hardening/,$d' \
    -e "s#/home/arm/afldb-ops-prod#$OPS#g" -e "s#/home/arm/afldb-releases/releases#$FX/releases#g" \
    -e "s#^\[Service\]\$#[Service]\nEnvironment=AFLDB_ISR_SYSTEMCTL=$W/bin/sdctl AFLDB_ISR_APP_UNIT=$AU AFLDB_ISR_PRUNE_SCRIPT=$OPS/prune-not-found.sh AFLDB_ISR_PRUNE_LOCK=$OPS/state/isr-prune.lock#" \
    $R/deploy/afldb-isr-prune.service > $UD/$PU
sed -e 's/afldb-isr-prune.service/i357-isr-prune.service/' $R/deploy/afldb-isr-prune.timer > $UD/i357-isr-prune.timer
diff $R/deploy/afldb-isr-prune.service $UD/$PU
$SD daemon-reload
log "verify:"; systemd-analyze --user verify $UD/$PU $UD/i357-isr-prune.timer 2>&1 | grep -v -e '^$' | head -20; echo "verify rc=${PIPESTATUS[0]}"
log "calendar:"; systemd-analyze calendar --iterations=5 '*:07/15' | sed -n '1,12p'

mk() { # mk <release> <n404>
  local a=$FX/releases/$1/.next/standalone/.next/server/app i
  mkdir -p $a/players
  for i in $(seq 1 $2); do printf '{"headers":{"x-next-cache-tags":"_N_T_/x"},"status":404}' > $a/players/gone-$1-$i.meta; echo h > $a/players/gone-$1-$i.html; done
  printf '{"headers":{"x-next-cache-tags":"_N_T_/x"}}' > $a/players/ok-1.meta; echo h > $a/players/ok-1.html
  find $a -type f -exec touch -d '2 hours ago' {} +
}
rm -rf $FX; mk r1 3; mk r2 3
ln -s $FX/releases/r1 $FX/current
A1=$FX/releases/r1/.next/standalone/.next/server/app; A2=$FX/releases/r2/.next/standalone/.next/server/app

echo; log "=== E1 release switch (promote before restart) ==="
start_app
set_mode delete
ln -s $FX/releases/r2 $FX/current.new && mv -T $FX/current.new $FX/current
log "current -> $(readlink $FX/current); app still runs in $(readlink /proc/$($SD show $AU -p MainPID --value)/cwd)"
run_prune
log "eligible r1=$(eligible $A1) r2=$(eligible $A2)"
start_app   # the restart
run_prune
log "eligible r1=$(eligible $A1) r2=$(eligible $A2)"

echo; log "=== E2a prune exit 4 (unreadable .meta) -> failed unit -> status LOW -> pull alarm ==="
printf '{"headers":{},"status":404}' > $A2/players/locked-9.meta; touch -d '2 hours ago' $A2/players/locked-9.meta; chmod 000 $A2/players/locked-9.meta
run_prune
log "is-failed: $($SD is-failed $PU)"
log "status: $(sh $OPS/afldb-disk-status.sh; echo " rc=$?")"
rm -f $W/sink
PATH=$W/sshstub:$PATH AFLDB_OPS_STATE=$W/state AFLDB_PROD_SSH=arm@afldb-disk.invalid AFLDB_ALARM_CMD="cat >> $W/sink" sh $OPS/afldb-disk-check.sh; log "pull rc=$?"
log "alarm delivered to the stub sink:"; cat $W/sink
chmod 644 $A2/players/locked-9.meta

echo; log "=== E2b recovery: next run succeeds, status OK, pull exit 0 ==="
run_prune
log "status: $(sh $OPS/afldb-disk-status.sh; echo " rc=$?")"
PATH=$W/sshstub:$PATH AFLDB_OPS_STATE=$W/state AFLDB_PROD_SSH=arm@afldb-disk.invalid AFLDB_ALARM_CMD="cat >> $W/sink" sh $OPS/afldb-disk-check.sh; log "pull rc=$?"
tail -n 2 $W/state/disk-check.log

echo; log "=== E2c pinned script tampered -> exit 5 ==="
cp $OPS/prune-not-found.sh $OPS/prune.bak; echo '# x' >> $OPS/prune-not-found.sh
run_prune
mv $OPS/prune.bak $OPS/prune-not-found.sh

echo; log "=== E2d web service not active -> exit 6 ==="
$SD stop $AU
run_prune
log "status: $(sh $OPS/afldb-disk-status.sh; echo " rc=$?")"
log "stage1 done"
