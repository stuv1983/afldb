# ISSUE-357 INSTALL-KIT.md section 3, part 1: install the units and prove the mode. Starts NOTHING. Run as arm:
#   bash /home/arm/i357-install-20261206/s3a.sh
set -u
cd /home/arm/i357-install-20261206 || { echo "STOP: no staging dir"; exit 1; }
echo "date_utc=$(date -u +%FT%TZ) host=$(hostname) user=$(id -un)"
sha256sum -c - <<'EOF' || { echo "STOP: staged unit files do not match main f4e6c909"; exit 1; }
41a83b9d8b9eb8087cdc0e73972bb2b24e1ba41113949fd9d8d8e39fe2dd019d  deploy/afldb-isr-prune.service
bc363d79bb2dfd94b747bad7b85833befdebd90b0764aade8831e90010dd6372  deploy/afldb-isr-prune.timer
EOF
sudo install -m 644 -o root -g root -t /etc/systemd/system/ deploy/afldb-isr-prune.service deploy/afldb-isr-prune.timer || { echo "STOP: install failed"; exit 1; }
sudo systemctl daemon-reload || { echo "STOP: daemon-reload failed"; exit 1; }
sudo systemd-analyze verify /etc/systemd/system/afldb-isr-prune.service /etc/systemd/system/afldb-isr-prune.timer; v=$?; echo "verify_rc=$v"
echo "--- installed unit hashes"
sha256sum /etc/systemd/system/afldb-isr-prune.service /etc/systemd/system/afldb-isr-prune.timer
ls -la /etc/systemd/system/afldb-isr-prune.*
echo "--- mode proof (kit section 3)"
ls -la /etc/systemd/system/afldb-isr-prune.service.d/ 2>&1
systemctl show afldb-isr-prune.service -p DropInPaths -p Environment
systemctl cat afldb-isr-prune.service | grep -n AFLDB_ISR_PRUNE_MODE
echo "--- stop checks"
systemctl is-enabled afldb-isr-prune.timer
systemctl show afldb-isr-prune.timer afldb-isr-prune.service -p Id -p ActiveState -p SubState
pgrep -u arm -fa 'afldb-isr-prune\.sh|prune-not-found\.sh' || echo no-prune-process
echo "--- automatic verdict"
ok=1
[ "$v" = 0 ] || { echo "FAIL verify_rc=$v"; ok=0; }
sha256sum -c - <<'EOF' >/dev/null || { echo "FAIL installed unit hash"; ok=0; }
41a83b9d8b9eb8087cdc0e73972bb2b24e1ba41113949fd9d8d8e39fe2dd019d  /etc/systemd/system/afldb-isr-prune.service
bc363d79bb2dfd94b747bad7b85833befdebd90b0764aade8831e90010dd6372  /etc/systemd/system/afldb-isr-prune.timer
EOF
[ -e /etc/systemd/system/afldb-isr-prune.service.d ] && { echo "FAIL drop-in directory exists"; ok=0; }
[ -z "$(systemctl show afldb-isr-prune.service -p DropInPaths --value)" ] || { echo "FAIL DropInPaths not empty"; ok=0; }
env=$(systemctl show afldb-isr-prune.service -p Environment --value)
case " $env " in *" AFLDB_ISR_PRUNE_MODE=dry-run "*) ;; *) echo "FAIL Environment lacks MODE=dry-run"; ok=0;; esac
case "$env" in *AFLDB_ISR_PRUNE_MODE=delete*) echo "FAIL Environment has MODE=delete"; ok=0;; esac
n=$(systemctl cat afldb-isr-prune.service | grep -c AFLDB_ISR_PRUNE_MODE)
[ "$n" = 1 ] && systemctl cat afldb-isr-prune.service | grep -q '^Environment=AFLDB_ISR_PRUNE_MODE=dry-run$' || { echo "FAIL MODE lines=$n"; ok=0; }
[ "$(systemctl is-enabled afldb-isr-prune.timer 2>&1)" = disabled ] || { echo "FAIL timer not disabled"; ok=0; }
[ "$(systemctl show afldb-isr-prune.timer -p ActiveState --value)" = inactive ] || { echo "FAIL timer not inactive"; ok=0; }
case "$(systemctl show afldb-isr-prune.service -p ActiveState --value)" in inactive|failed) ;; *) echo "FAIL service not inactive"; ok=0;; esac
pgrep -u arm -f 'afldb-isr-prune\.sh|prune-not-found\.sh' >/dev/null && { echo "FAIL prune process running"; ok=0; }
[ "$ok" = 1 ] && echo "MODE_GATE_PASS (nothing started)" || echo "MODE_GATE_FAIL: STOP, do not start the service"
