#!/bin/bash
# ISSUE-387 option B install on streamanator (closeout-20261208 README section 9, steps 0-3), as arm.
# Owner approval 8 Dec 2026: install after the 9 Dec 03:10 AEDT pull completes, if the recorded gate prints GO and the target and
# script match the reviewed packet. Step 4 (the next :17 run) is read separately.
# Usage: bash i387-install.sh <uploaded deploy/afldb-settle-check.sh from c9edcd15> <uploaded i387/install-gate.sh>
set -u
NEW=${1:?new script}; GATE=${2:?gate script}
O=/home/arm/afldb-ops
OLD_SHA=c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896
NEW_SHA=8e3afb35d384e21e74a10910b80dd8724cf61d88e72d16d2fdec3f83e8954c56
GATE_SHA=${GATE_SHA:?pinned gate sha256}
TS=$(date -u +%Y%m%dT%H%M%SZ)
T=/mnt/ssd/afldb/workspaces/i387-install-test-$TS
sha() { sha256sum < "$1" | cut -d' ' -f1; }
echo "== $(date -u +%FT%TZ) ISSUE-387 install, run $TS"
[ "$(sha "$GATE")" = "$GATE_SHA" ] || { echo "STOP gate script sha differs from the pinned $GATE_SHA"; exit 2; }
[ "$(sha "$NEW")" = "$NEW_SHA" ] || { echo "STOP uploaded script sha differs from the reviewed $NEW_SHA"; exit 2; }

echo "== step 0: install gate"
G=$(bash "$GATE" 2>&1); echo "$G"
printf '%s\n' "$G" | grep -qx 'VERDICT GO' || { echo "STOP gate did not print VERDICT GO: install left pending, nothing changed"; exit 10; }

echo "== before: hashes of the real files and crontab"
sha256sum $O/afldb-settle-check.sh $O/state/settle-check.log $O/state/offhost-pull.log $O/state/alarms.log; crontab -l | sha256sum

echo "== step 1: installed file is the old kit; keep it as state/afldb-settle-check.sh.pre-387"
[ "$(sha $O/afldb-settle-check.sh)" = "$OLD_SHA" ] || { echo "STOP installed file is not the old kit $OLD_SHA"; exit 3; }
[ -e $O/state/afldb-settle-check.sh.pre-387 ] && { echo "STOP state/afldb-settle-check.sh.pre-387 already exists"; exit 3; }
cp -p $O/afldb-settle-check.sh $O/state/afldb-settle-check.sh.pre-387
[ "$(sha $O/state/afldb-settle-check.sh.pre-387)" = "$OLD_SHA" ] && echo "PASS pre-387 copy = $OLD_SHA"

echo "== step 2: install the reviewed script, keep mode"
m=$(date +%M); case $m in 15|16|17|18|19) echo "STOP minute :$m is inside :15-:19; nothing installed (pre-387 copy kept)"; exit 4;; esac
mode=$(stat -c %a $O/afldb-settle-check.sh)
cp "$NEW" $O/afldb-settle-check.sh && chmod "$mode" $O/afldb-settle-check.sh
if [ "$(sha $O/afldb-settle-check.sh)" = "$NEW_SHA" ] && [ "$(stat -c %a $O/afldb-settle-check.sh)" = "$mode" ]; then
  echo "PASS installed sha = $NEW_SHA, mode $mode"
else
  cp -p $O/state/afldb-settle-check.sh.pre-387 $O/afldb-settle-check.sh; echo "STOP install verification failed: rolled back to $(sha $O/afldb-settle-check.sh)"; exit 5
fi
crontab -l | grep -F '17 * * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-settle-check.sh' >/dev/null && echo "PASS crontab line unchanged"

echo "== step 3: deliberate test through the real alarm-email.sh (temp state $T, stub ssh; no production contact)"
mkdir -p "$T/state" "$T/stub-bin"
printf '#!/bin/sh\necho AFLDB_SETTLE_STATUS OK\n' > "$T/stub-bin/ssh"; chmod 755 "$T/stub-bin/ssh"
now=$(date -u +%s)
echo "$(date -u -d "@$((now-10800))" +%Y-%m-%dT%H:%M:%SZ) rc=0 AFLDB_SETTLE_STATUS OK" > "$T/state/settle-check.log"
cp $O/state/offhost-pull.log "$T/state/offhost-pull.log"
PATH="$T/stub-bin:$PATH" AFLDB_OPS_STATE="$T/state" AFLDB_ALARM_CMD=$O/alarm-email.sh /bin/sh $O/afldb-settle-check.sh; rc=$?
echo "deliberate test exit $rc (want 1)"
echo "-- temp settle-catchup.log:"; cat "$T/state/settle-catchup.log" 2>/dev/null
echo "-- temp alarms.log (if the script writes one):"; cat "$T/state/alarms.log" 2>/dev/null
echo "== after: hashes (settle-check.log/offhost-pull.log may change only if a cron run fell in between)"
sha256sum $O/afldb-settle-check.sh $O/state/settle-check.log $O/state/offhost-pull.log $O/state/alarms.log; crontab -l | sha256sum
echo "== done $(date -u +%FT%TZ). Owner: confirm the email 'AFLDB monitor gap detected ...' arrived; then $T is removed."
