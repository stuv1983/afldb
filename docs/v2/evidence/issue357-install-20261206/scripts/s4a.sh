# ISSUE-357 INSTALL-KIT.md section 4, streamanator part 1 (as arm): key + check script. Writes no cron.
set -u
T="$1"
echo "date_utc=$(date -u +%FT%TZ) host=$(hostname) user=$(id -un)"
fail() { echo "STOP: $*"; exit 1; }
echo "--- existing state"
ls -la /home/arm/afldb-ops/ 2>&1
[ -f /home/arm/afldb-ops/alarm-email.sh ] || fail "alarm-email.sh missing"
sha256sum /home/arm/afldb-ops/alarm-email.sh
ls -la ~/.ssh/afldb_disk_status* 2>&1
[ -e ~/.ssh/afldb_disk_status ] && fail "key ~/.ssh/afldb_disk_status already exists"
[ -e /home/arm/afldb-ops/afldb-disk-check.sh ] && fail "afldb-disk-check.sh already installed"
echo "crontab (current):"; crontab -l 2>&1
crontab -l 2>/dev/null | grep -q 'afldb-disk-check' && fail "a disk-check cron line already exists"
printf 'prod host key known: '; ssh-keygen -F 209.38.87.252 >/dev/null 2>&1 && echo yes || echo NO
echo "--- staged check script"
echo "e6aa676ae64ecae5948a96d635325914b7939172d54427918bb42da634958971  $T/deploy/afldb-disk-check.sh" | sha256sum -c - || fail "staged hash mismatch"
echo "--- kit section 4 (verbatim)"
ssh-keygen -t ed25519 -N '' -C afldb-disk-status -f ~/.ssh/afldb_disk_status || fail "ssh-keygen"
install -m 700 "$T/deploy/afldb-disk-check.sh" /home/arm/afldb-ops/afldb-disk-check.sh || fail "install"
sha256sum /home/arm/afldb-ops/afldb-disk-check.sh
ls -la ~/.ssh/afldb_disk_status ~/.ssh/afldb_disk_status.pub /home/arm/afldb-ops/afldb-disk-check.sh
echo "PUBKEY: $(cat ~/.ssh/afldb_disk_status.pub)"
echo "S4A_OK"
