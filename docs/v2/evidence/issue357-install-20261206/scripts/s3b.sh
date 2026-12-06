# ISSUE-357 INSTALL-KIT.md section 3, first manual run (Phase A dry run). Does NOT enable the timer. Run as arm:
#   bash /home/arm/i357-install-20261206/s3b.sh
set -u
echo "date_utc=$(date -u +%FT%TZ) date_aedt=$(TZ=Australia/Melbourne date +%FT%T%z) host=$(hostname) user=$(id -un)"
echo "--- mode re-check immediately before the first start"
env=$(systemctl show afldb-isr-prune.service -p Environment --value); dip=$(systemctl show afldb-isr-prune.service -p DropInPaths --value)
echo "Environment=$env"; echo "DropInPaths=$dip"
n=$(systemctl cat afldb-isr-prune.service | grep -c AFLDB_ISR_PRUNE_MODE)
if [ -e /etc/systemd/system/afldb-isr-prune.service.d ] || [ -n "$dip" ] || [ "$n" != 1 ] \
   || [ "$env" != "AFLDB_ISR_PRUNE_MODE=dry-run" ] || [ "$(systemctl is-enabled afldb-isr-prune.timer 2>&1)" != disabled ] \
   || pgrep -u arm -f 'afldb-isr-prune\.sh|prune-not-found\.sh' >/dev/null; then
  echo "STOP: mode or stop check failed; the service was NOT started"; exit 1
fi
echo "mode re-check OK (dry-run only, no drop-in, timer disabled, no prune process)"
echo "--- first manual start"
t0=$(date -u +%FT%TZ); echo "start_issued_utc=$t0 aedt=$(TZ=Australia/Melbourne date +%FT%T%z)"
sudo systemctl start afldb-isr-prune.service; start_rc=$?; echo "systemctl_start_rc=$start_rc"
echo "end_utc=$(date -u +%FT%TZ)"
systemctl show afldb-isr-prune.service -p Result -p ExecMainStatus -p ExecMainStartTimestamp -p ExecMainExitTimestamp -p ActiveState
echo "--- journal"
sudo journalctl -u afldb-isr-prune -n 3 --no-pager
echo "--- state"
ls -la /home/arm/afldb-ops-prod/state
echo "isr-prune.last: $(cat /home/arm/afldb-ops-prod/state/isr-prune.last 2>&1)"
echo "isr-prune.event: $(cat /home/arm/afldb-ops-prod/state/isr-prune.event 2>&1)"
echo "--- running release"
pid=$(systemctl show afldb.service -p MainPID --value); rel=$(readlink /proc/$pid/cwd); echo "afldb MainPID=$pid release=$rel"
echo "--- automatic verdict"
ok=1
res=$(systemctl show afldb-isr-prune.service -p Result --value); st=$(systemctl show afldb-isr-prune.service -p ExecMainStatus --value)
[ "$start_rc" = 0 ] && [ "$res" = success ] && [ "$st" = 0 ] || { echo "FAIL start_rc=$start_rc Result=$res ExecMainStatus=$st"; ok=0; }
last=$(cat /home/arm/afldb-ops-prod/state/isr-prune.last 2>/dev/null)
echo "$last" | grep -Eq '^completed=[0-9]+ rc=0 mode=dry-run elapsed_s=[0-9]+$' || { echo "FAIL isr-prune.last=$last"; ok=0; }
line=$(sudo journalctl -u afldb-isr-prune --since "$t0" -o cat --no-pager | grep '^afldb-isr-prune:' | tail -n 1)
echo "summary_line: $line"
case "$line" in "afldb-isr-prune: mode=dry-run rc=0 elapsed_s="*" target=$rel/.next/standalone/.next/server/app | would delete (dry run): entries="*" disk_KiB="*) ;; *) echo "FAIL summary line does not match the kit (or target is not the running release)"; ok=0;; esac
[ -e /home/arm/afldb-ops-prod/state/isr-prune.started ] && { echo "FAIL start marker left behind"; ok=0; }
[ -e /home/arm/afldb-ops-prod/state/isr-prune.event ] && { echo "FAIL an event was recorded"; ok=0; }
[ "$(systemctl is-enabled afldb-isr-prune.timer 2>&1)" = disabled ] || { echo "FAIL timer state changed"; ok=0; }
[ "$ok" = 1 ] && echo "FIRST_RUN_PASS (timer still disabled)" || echo "FIRST_RUN_FAIL: STOP, do not enable the timer"
