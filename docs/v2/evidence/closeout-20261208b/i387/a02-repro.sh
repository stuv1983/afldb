set -u
W=/mnt/ssd/afldb/workspaces/i387-a02-repro-20261208
S=$W/afldb-settle-check.sh
echo "host $(hostname) $(date -u +%FT%TZ) sh=$(readlink -f /bin/sh) script sha256 $(sha256sum < $S | cut -d' ' -f1)"
printf '#!/bin/sh\necho AFLDB_SETTLE_STATUS OK\n' > $W/bin/ssh; chmod 755 $W/bin/ssh
printf '#!/bin/sh\ncat >> "$ALARM_OUT"; echo "=== delivered" >> "$ALARM_OUT"\n' > $W/bin/alarm; chmod 755 $W/bin/alarm
T0=1796700000   # fixed clock
run() { # STATE NOW [alarmcmd]
  local st=$1 now=$2 cmd=${3-$W/bin/alarm}
  if [ -n "$cmd" ]; then PATH="$W/bin:$PATH" ALARM_OUT=$st/delivered.txt AFLDB_OPS_STATE=$st AFLDB_SETTLE_NOW=$now AFLDB_ALARM_CMD=$cmd /bin/sh $S
  else PATH="$W/bin:$PATH" AFLDB_OPS_STATE=$st AFLDB_SETTLE_NOW=$now /bin/sh $S; fi
  echo "  run now=+$(( (now-T0)/3600 ))h exit $? marker='$(cat $st/settle-catchup-pull.alarmed 2>/dev/null)' delivered=$(grep -c '=== delivered' $st/delivered.txt 2>/dev/null) catchup_lines=$(grep -c . $st/settle-catchup.log 2>/dev/null)"
}
ts() { date -u -d "@$1" +%Y-%m-%dT%H:%M:%SZ; }
echo "== Scenario 1: key 'none' alarmed once; good pulls; later rotation + failing pulls gives 'none' again"
A=$W/s1; mkdir -p $A; : > $A/offhost-pull.log
echo "$(ts $((T0-3600))) rc=0 AFLDB_SETTLE_STATUS OK" > $A/settle-check.log
echo " 1a empty pull log (expect alarm, exit 1, marker none)"; run $A $T0
echo " 1b a good pull arrives (expect exit 0; does the marker clear?)"
echo "$(ts $((T0+1800))) END run=x-1 rc=0" >> $A/offhost-pull.log; run $A $((T0+3600))
echo " 1c log rotated to empty and pulls failing (a NEW stale condition; expect an alarm if correct)"
: > $A/offhost-pull.log; echo "$(ts $((T0+5400))) END run=x-2 rc=12" >> $A/offhost-pull.log; run $A $((T0+7200))
echo " 1d next hour"; run $A $((T0+10800))
echo "== Scenario 2: AFLDB_ALARM_CMD unset, pull stale"
B=$W/s2; mkdir -p $B
echo "$(ts $((T0-3600))) rc=0 AFLDB_SETTLE_STATUS OK" > $B/settle-check.log
echo "$(ts $((T0-100000))) END run=y-1 rc=0" > $B/offhost-pull.log
echo " 2a first run (expect exit 3, logged only)"; run $B $T0 ''
echo " 2b next hour, still stale, still no alarm command (correct: still non-zero)"; run $B $((T0+3600)) ''
echo " 2c next hour, alarm command restored, still the same stale pull (correct: deliver now)"; run $B $((T0+7200))
echo "== Control: normal re-arm (a newer good pull that then goes stale alarms again)"
C=$W/s3; mkdir -p $C
echo "$(ts $((T0-3600))) rc=0 AFLDB_SETTLE_STATUS OK" > $C/settle-check.log
echo "$(ts $((T0-100000))) END run=z-1 rc=0" > $C/offhost-pull.log
echo " 3a stale"; run $C $T0
echo " 3b same stale, next hour (expect quiet)"; run $C $((T0+3600))
echo "$(ts $((T0+5000))) END run=z-2 rc=0" >> $C/offhost-pull.log
echo " 3c good pull"; run $C $((T0+7200))
echo " 3d that pull now 27 h old (expect a new alarm)"; echo "$(ts $((T0+5000+97200-3600))) rc=0 AFLDB_SETTLE_STATUS OK" >> $C/settle-check.log; run $C $((T0+5000+97200))
