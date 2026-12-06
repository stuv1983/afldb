# ISSUE-357 section 4 amendment (owner-authorised 2026-12-06): run alarm-email.sh by its bash shebang, not /bin/sh (dash).
set -u
echo "date_utc=$(date -u +%FT%TZ) date_aedt=$(TZ=Australia/Melbourne date +%FT%T%z) host=$(hostname) user=$(id -un)"
OLD="47 * * * * AFLDB_ALARM_CMD='/bin/sh /home/arm/afldb-ops/alarm-email.sh' /bin/sh /home/arm/afldb-ops/afldb-disk-check.sh"
NEW="47 * * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-disk-check.sh"
OLDC="# AFLDB-ISSUE-357 P9: hourly pulled disk/prune status check (owner approval 2026-12-06); INSTALL-KIT.md section 4"
NEWC="$OLDC; 2026-12-06 owner-authorised amendment: alarm-email.sh run by its bash shebang (kit's /bin/sh = dash fails on pipefail)"
crontab -l > /tmp/i357-cron.$$ || exit 1
[ "$(grep -cxF "$OLD" /tmp/i357-cron.$$)" = 1 ] && [ "$(grep -cxF "$OLDC" /tmp/i357-cron.$$)" = 1 ] || { echo "STOP: expected cron lines not found exactly once"; rm -f /tmp/i357-cron.$$; exit 1; }
awk -v o="$OLD" -v n="$NEW" -v oc="$OLDC" -v nc="$NEWC" '$0==o{print n; next} $0==oc{print nc; next} {print}' /tmp/i357-cron.$$ > /tmp/i357-cron.new.$$
diff /tmp/i357-cron.$$ /tmp/i357-cron.new.$$
echo "lines before=$(wc -l < /tmp/i357-cron.$$) after=$(wc -l < /tmp/i357-cron.new.$$)"
crontab /tmp/i357-cron.new.$$ || { echo "STOP: crontab install failed"; exit 1; }
rm -f /tmp/i357-cron.$$ /tmp/i357-cron.new.$$
crontab -l | grep -v '^#' | grep -v '^$'
echo "--- delivery test (kit form with the amended AFLDB_ALARM_CMD; no production contact)"
echo "delivery_test_utc=$(date -u +%FT%TZ) aedt=$(TZ=Australia/Melbourne date +%FT%T%z)"
AFLDB_PROD_SSH=arm@afldb-disk-test.invalid AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh sh /home/arm/afldb-ops/afldb-disk-check.sh; drc=$?
echo "delivery_test_rc=$drc (1 = alarm raised and the email command succeeded; 4 = email command failed)"
tail -n 1 /home/arm/afldb-ops/state/disk-check.log
echo "alarms.log tail:"; tail -n 3 /home/arm/afldb-ops/state/alarms.log
echo "S4D_DONE"
