# ISSUE-357 INSTALL-KIT.md section 4, streamanator part 2 (as arm): first manual run, hourly cron, delivery test.
set -u
echo "date_utc=$(date -u +%FT%TZ) date_aedt=$(TZ=Australia/Melbourne date +%FT%T%z) host=$(hostname) user=$(id -un)"
L=/home/arm/afldb-ops/state/disk-check.log
echo "--- first manual run (kit verbatim)"
sh /home/arm/afldb-ops/afldb-disk-check.sh; rc=$?; echo rc=$rc
last=$(tail -n 1 "$L"); echo "disk-check.log last: $last"
case "$last" in *" rc=0 AFLDB_DISK_STATUS OK "*) ;; *) echo "STOP: first manual run is not rc=0/OK; no cron installed, no delivery test"; exit 1;; esac
[ "$rc" = 0 ] || { echo "STOP: rc=$rc"; exit 1; }
echo "--- hourly cron (kit line, existing lines kept)"
crontab -l 2>/dev/null | grep -q afldb-disk-check && { echo "STOP: disk-check cron line already present"; exit 1; }
before=$(crontab -l | wc -l)
{ crontab -l; printf '%s\n' "# AFLDB-ISSUE-357 P9: hourly pulled disk/prune status check (owner approval 2026-12-06); INSTALL-KIT.md section 4" \
  "47 * * * * AFLDB_ALARM_CMD='/bin/sh /home/arm/afldb-ops/alarm-email.sh' /bin/sh /home/arm/afldb-ops/afldb-disk-check.sh"; } | crontab - \
  || { echo "STOP: crontab install failed"; exit 1; }
echo "crontab lines before=$before after=$(crontab -l | wc -l)"
crontab -l | grep -v '^#' | grep -v '^$'
crontab -l | grep -n 'ISSUE-357\|afldb-disk-check'
echo "--- delivery test (kit verbatim; no production contact)"
echo "delivery_test_utc=$(date -u +%FT%TZ) aedt=$(TZ=Australia/Melbourne date +%FT%T%z)"
AFLDB_PROD_SSH=arm@afldb-disk-test.invalid AFLDB_ALARM_CMD='/bin/sh /home/arm/afldb-ops/alarm-email.sh' sh /home/arm/afldb-ops/afldb-disk-check.sh; drc=$?
echo "delivery_test_rc=$drc (1 = alarm raised and the email command succeeded; 4 = email command failed)"
tail -n 1 "$L"
echo "alarms.log tail:"; tail -n 4 /home/arm/afldb-ops/state/alarms.log
echo "S4C_DONE"
