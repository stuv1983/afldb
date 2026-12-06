# ISSUE-357 INSTALL-KIT.md section 2 (as arm, no sudo). Stops on any failed check.
set -u
K=/home/arm/i357-install-20261206
echo "date_utc=$(date -u +%FT%TZ) host=$(hostname) user=$(id -un)"
fail() { echo "STOP: $*"; exit 1; }
echo "--- section 2 stop checks (first install: units absent)"
en=$(systemctl is-enabled afldb-isr-prune.timer 2>&1); echo "is-enabled: $en"
case "$en" in disabled|not-found|*"No such file"*) ;; *) fail "timer is-enabled=$en";; esac
systemctl show afldb-isr-prune.timer afldb-isr-prune.service -p Id -p ActiveState -p SubState
ta=$(systemctl show afldb-isr-prune.timer -p ActiveState --value); sa=$(systemctl show afldb-isr-prune.service -p ActiveState --value)
[ "$ta" = inactive ] || fail "timer ActiveState=$ta"
case "$sa" in inactive|failed) ;; *) fail "service ActiveState=$sa";; esac
p=$(pgrep -u arm -fa 'afldb-isr-prune\.sh|prune-not-found\.sh' || echo no-prune-process); echo "$p"
[ "$p" = no-prune-process ] || fail "a prune process is running"
echo "--- staged files (from main f4e6c909)"
cd "$K" || fail "no staging dir"
sha256sum tools/maintenance/prune-not-found.sh deploy/afldb-isr-prune.sh deploy/afldb-disk-status.sh \
  deploy/afldb-isr-prune.service deploy/afldb-isr-prune.timer deploy/afldb-isr-prune.service.d/phase-b-delete.conf deploy/afldb-disk-check.sh
sha256sum -c - <<'EOF' || fail "staged hash mismatch"
f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb  tools/maintenance/prune-not-found.sh
b86b185bae3c6ed20ec7d7ea5899d744fb41386b59a227460b7b4dd875882618  deploy/afldb-isr-prune.sh
c8b4a0213d8e32895d64f3d84f43264046396882848a32dfcbc0a0375d2cdae0  deploy/afldb-disk-status.sh
41a83b9d8b9eb8087cdc0e73972bb2b24e1ba41113949fd9d8d8e39fe2dd019d  deploy/afldb-isr-prune.service
bc363d79bb2dfd94b747bad7b85833befdebd90b0764aade8831e90010dd6372  deploy/afldb-isr-prune.timer
EOF
echo "--- install (kit section 2, verbatim)"
install -d -m 700 /home/arm/afldb-ops-prod /home/arm/afldb-ops-prod/state || fail "install -d"
install -m 644 tools/maintenance/prune-not-found.sh deploy/afldb-isr-prune.sh deploy/afldb-disk-status.sh /home/arm/afldb-ops-prod/ || fail "install files"
sha256sum /home/arm/afldb-ops-prod/*.sh
h=$(sha256sum < /home/arm/afldb-ops-prod/prune-not-found.sh | cut -d' ' -f1)
[ "$h" = f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb ] || fail "installed prune hash $h"
ls -la /home/arm/afldb-ops-prod /home/arm/afldb-ops-prod/state
echo "SECTION2_OK"
