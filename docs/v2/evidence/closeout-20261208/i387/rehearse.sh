#!/bin/bash
# ISSUE-387 install-procedure rehearsal (closeout record section 9), disposable.
# Runs on streamanator as arm. Writes only under $WS. The installed kit, crontab and real state are read, never changed.
set -u
WS=/mnt/ssd/afldb/workspaces/i387-install-rehearsal-20261208
NEW=$1   # uploaded copy of deploy/afldb-settle-check.sh from c9edcd15
O=/home/arm/afldb-ops
OLD_SHA=c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896
NEW_SHA=8e3afb35d384e21e74a10910b80dd8724cf61d88e72d16d2fdec3f83e8954c56
[ -e "$WS" ] && { echo "REFUSE: $WS exists"; exit 2; }
mkdir -p "$WS"/{fake-ops/state,stub-bin,t0,t1,t2,rb} && cd "$WS" || exit 2
real_hash() { sha256sum $O/afldb-settle-check.sh $O/state/settle-check.log $O/state/offhost-pull.log $O/state/alarms.log; crontab -l | sha256sum; }
real_hash > real-before.txt
printf '#!/bin/sh\necho AFLDB_SETTLE_STATUS OK\n' > stub-bin/ssh; chmod 755 stub-bin/ssh
printf '#!/bin/sh\n{ echo "=== alarm"; cat; } >> %s/alarm.out\n' "$WS" > alarm-stub.sh; chmod 755 alarm-stub.sh
export PATH="$WS/stub-bin:$PATH" AFLDB_ALARM_CMD="$WS/alarm-stub.sh"
pass=0; fail=0
check() { if [ "$2" = "$3" ]; then echo "PASS $1 ($2)"; pass=$((pass+1)); else echo "FAIL $1 (got $2, want $3)"; fail=$((fail+1)); fi; }
iso() { date -u -d "@$1" +%Y-%m-%dT%H:%M:%SZ; }
now=$(date -u +%s)

echo "== step 1: the 'installed' file is the old kit; keep it as state/afldb-settle-check.sh.pre-387"
cp -p $O/afldb-settle-check.sh fake-ops/afldb-settle-check.sh
check "step1 old sha" "$(sha256sum < fake-ops/afldb-settle-check.sh | cut -d' ' -f1)" "$OLD_SHA"
cp -p fake-ops/afldb-settle-check.sh fake-ops/state/afldb-settle-check.sh.pre-387
echo "== step 2: install the new script (mode kept at the installed file's, 700)"
mode=$(stat -c %a fake-ops/afldb-settle-check.sh)
cp "$NEW" fake-ops/afldb-settle-check.sh && chmod "$mode" fake-ops/afldb-settle-check.sh
check "step2 new sha" "$(sha256sum < fake-ops/afldb-settle-check.sh | cut -d' ' -f1)" "$NEW_SHA"
check "step2 mode" "$(stat -c %a fake-ops/afldb-settle-check.sh)" "700"
S=fake-ops/afldb-settle-check.sh

echo "== T0: installed today, before the 9 Dec pull (copies of the real logs, real clock)"
cp $O/state/settle-check.log $O/state/offhost-pull.log t0/
: > alarm.out; AFLDB_OPS_STATE=$WS/t0 /bin/sh $S; rc=$?
check "T0 exit (stale pull alarms)" "$rc" "1"
check "T0 one alarm" "$(grep -c '^=== alarm' alarm.out)" "1"
check "T0 pull finding" "$(grep -c 'last successful off-host pull ended 2026-12-06T16:10:08Z' alarm.out)" "1"
check "T0 no gap finding" "$(grep -c 'hourly runs were missed' alarm.out)" "0"
AFLDB_OPS_STATE=$WS/t0 AFLDB_SETTLE_NOW=$((now+3600)) /bin/sh $S; check "T0 next hour: alarmed once only" "$?" "0"
cp alarm.out t0/alarm.out

echo "== T1: after a good 9 Dec pull (synthetic END appended), first :17 run"
cp $O/state/settle-check.log $O/state/offhost-pull.log t1/
echo "2026-12-08T16:10:02Z START run=2026-12-08T16:10:02Z-99999 (rehearsal)" >> t1/offhost-pull.log
echo "2026-12-08T16:10:08Z END run=2026-12-08T16:10:02Z-99999 rc=0" >> t1/offhost-pull.log
echo "2026-12-08T16:17:01Z rc=0 AFLDB_SETTLE_STATUS OK" >> t1/settle-check.log
: > alarm.out; AFLDB_OPS_STATE=$WS/t1 AFLDB_SETTLE_NOW=$(date -u -d 2026-12-08T17:17:01Z +%s) /bin/sh $S; rc=$?
check "T1 exit" "$rc" "0"; check "T1 no alarm" "$(wc -c < alarm.out)" "0"
check "T1 no catch-up log" "$([ -e t1/settle-catchup.log ] && echo yes || echo no)" "no"

echo "== T2: section 9 step 3 deliberate test (one settle line 3 h old, fresh pull log copy, stub ssh, real clock)"
echo "$(iso $((now-10800))) rc=0 AFLDB_SETTLE_STATUS OK" > t2/settle-check.log
cp t1/offhost-pull.log t2/offhost-pull.log   # on the day: a plain copy of the real, fresh log
sed -i "s/2026-12-08T16:10:08Z END/$(iso $((now-3600))) END/" t2/offhost-pull.log
: > alarm.out; AFLDB_OPS_STATE=$WS/t2 /bin/sh $S; rc=$?
check "T2 exit" "$rc" "1"
check "T2 one alarm" "$(grep -c '^=== alarm' alarm.out)" "1"
check "T2 subject" "$(grep -c '^AFLDB monitor gap detected at ' alarm.out)" "1"
check "T2 gap finding (180 min)" "$(grep -c 'min ago (limit 120 min): hourly runs were missed' alarm.out)" "1"
check "T2 no pull finding" "$(grep -c 'off-host pull' alarm.out)" "0"
cp alarm.out t2/alarm.out
echo "== T3: section 9 step 4, the next :17 run in the same state"
lines=$(wc -l < t2/settle-catchup.log)
: > alarm.out; AFLDB_OPS_STATE=$WS/t2 AFLDB_SETTLE_NOW=$((now+3600)) /bin/sh $S; rc=$?
check "T3 exit" "$rc" "0"; check "T3 no alarm" "$(wc -c < alarm.out)" "0"
check "T3 settle-catchup.log unchanged" "$(wc -l < t2/settle-catchup.log)" "$lines"
check "T3 new rc=0 line" "$(tail -n 1 t2/settle-check.log | grep -c ' rc=0 AFLDB_SETTLE_STATUS OK')" "1"

echo "== rollback: restore pre-387; the old kit ignores the new state files"
cp -p fake-ops/state/afldb-settle-check.sh.pre-387 fake-ops/afldb-settle-check.sh
check "rollback sha" "$(sha256sum < fake-ops/afldb-settle-check.sh | cut -d' ' -f1)" "$OLD_SHA"
cp t2/* rb/ 2>/dev/null; : > alarm.out
AFLDB_OPS_STATE=$WS/rb /bin/sh fake-ops/afldb-settle-check.sh; rc=$?
check "rollback old kit exit" "$rc" "0"; check "rollback no alarm" "$(wc -c < alarm.out)" "0"

real_hash > real-after.txt
check "real kit, logs, crontab unchanged" "$(cmp -s real-before.txt real-after.txt && echo same || echo DIFF)" "same"
echo "RESULT pass=$pass fail=$fail"
sha256sum "$NEW" real-before.txt
