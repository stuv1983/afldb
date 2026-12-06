# ISSUE-357 read-only production preflight, install day (INSTALL-KIT.md section 1 plus first-install state). Writes nothing.
echo "date_utc=$(date -u +%FT%TZ) date_aedt=$(TZ=Australia/Melbourne date +%FT%T%z) host=$(hostname) user=$(id -un) uid=$(id -u)"
. /etc/os-release; echo "os=$PRETTY_NAME kernel=$(uname -r)"
systemctl --version | head -1
echo "--- kit section 1 (verbatim)"
d=$(readlink /proc/$(systemctl show afldb.service -p MainPID --value)/cwd)/.next/standalone/.next/server/app
echo "$d"; find "$d" -type f | wc -l; du -sm "$d"; df -Pk "$d" | tail -1
echo "--- service and release"
systemctl show afldb.service -p ActiveState -p SubState -p MainPID
echo "running_cwd=$(readlink /proc/$(systemctl show afldb.service -p MainPID --value)/cwd)"
echo "current_link=$(readlink /home/arm/afldb-releases/current 2>&1)"
echo "--- first-install state (section 2 checks, no sudo)"
ls -ld /home/arm/afldb-ops-prod 2>&1
ls -la /etc/systemd/system/afldb-isr-prune* 2>&1
ls -la /etc/systemd/system/afldb-isr-prune.service.d/ 2>&1
systemctl is-enabled afldb-isr-prune.timer 2>&1
systemctl show afldb-isr-prune.timer afldb-isr-prune.service -p Id -p LoadState -p ActiveState -p SubState
pgrep -u arm -fa 'afldb-isr-prune\.sh|prune-not-found\.sh' || echo no-prune-process
printf 'authorized_keys afldb-disk-status lines: '; grep -c 'afldb-disk-status' ~/.ssh/authorized_keys 2>/dev/null || true
printf 'sudo_noninteractive: '; sudo -n true 2>/dev/null && echo yes || echo no
ls -ld /home/arm/i357-install-20261206 2>&1
