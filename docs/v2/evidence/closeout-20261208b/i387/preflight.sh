set -u
O=/home/arm/afldb-ops
echo "host $(hostname) user $(id -un):$(id -gn) now $(date -u +%FT%TZ) local $(date '+%F %T %Z %z')"
echo "installed: $(sha256sum < $O/afldb-settle-check.sh | cut -d' ' -f1) $(stat -c '%U:%G %a links=%h' $O/afldb-settle-check.sh)"
ls -la $O/state/ | grep -E 'pre-387|i387' || echo "no pre-387 / i387 files in state"
ls -la $O | grep -E 'i387' || echo "no i387 staged files in ops dir"
echo "devs: ops $(stat -c %d $O) state $(stat -c %d $O/state); writable ops $([ -w $O ] && echo y || echo n) state $([ -w $O/state ] && echo y || echo n) ws $([ -w /mnt/ssd/afldb/workspaces ] && echo y || echo n)"
echo "alarm-email.sh exec: $([ -x $O/alarm-email.sh ] && echo y || echo n)"
echo "crontab expected line count: $(crontab -l 2>/dev/null | grep -cF '17 * * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-settle-check.sh') exact-line: $(crontab -l 2>/dev/null | grep -cFx '17 * * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-settle-check.sh')"
echo "pull cron lines: $(crontab -l 2>/dev/null | grep -c offhost-pull)"; crontab -l 2>/dev/null | grep -E 'offhost-pull' | sed -E 's/[A-Za-z_]+=[^ ]+/VAR=…/g'
echo "-- pull log END lines (last 4):"; grep -E ' END run=' $O/state/offhost-pull.log | tail -n 4
echo "-- settle log last 2:"; tail -n 2 $O/state/settle-check.log
echo "-- alarms.log lines: $(wc -l < $O/state/alarms.log); last ts: $(grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}Z' $O/state/alarms.log | tail -n 1)"
echo "env I387: ${I387_REHEARSAL_DIR:-unset} ${I387_REHEARSAL_FROM:-unset}"
echo "workspaces:"; ls /mnt/ssd/afldb/workspaces
df -h /mnt/ssd | tail -n 1
uptime
