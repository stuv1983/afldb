#!/bin/bash
# AFLDB-ISSUE-428 — attended installer for the DEV host maintenance policy. The OWNER runs it as root on streamanator, from
# a root-owned copy, following docs/v2/evidence/cycle-20261224b/428/INSTALL-PACKET.md. It never reboots, never restarts a
# service and never runs apt.
#
#   preflight   read-only: files, host, drift, nothing running. Exit 0 = GO, 10 = STOP.
#   install     preflight, back up the before-state, install, enable the hourly check timer.
#   verify      read-only except a 10-minute test hold it removes again. Exit 0 = PASS, 10 = STOP.
#   test-alarm  sends one marked test message through the existing alarm route, as arm.
#   rollback    removes exactly the installed files (refuses a file that was edited since) and restores today's behaviour.
set -euo pipefail
export LC_ALL=C
root="${STREAMANATOR_MG_TEST_ROOT:-}" # tests only: a fake filesystem root
src="$(cd "$(dirname "${BASH_SOURCE[0]}")/dev-streamanator" && pwd)"
gate=/usr/local/sbin/streamanator-maintenance-gate
hold="$root/run/streamanator-maintenance/hold"
timer=streamanator-maintenance-check.timer
sysd=/etc/systemd/system
# source|target|mode, in installation order; rollback walks it backwards, so a drop-in never outlives the gate it calls.
files=(
  "streamanator-maintenance-gate|$gate|0755"
  "streamanator-maintenance-check|/usr/local/sbin/streamanator-maintenance-check|0755"
  "streamanator-maintenance.tmpfiles.conf|/etc/tmpfiles.d/streamanator-maintenance.conf|0644"
  "apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf|$sysd/apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf|0644"
  "apt-auto-upgrade.service.d/50-maintenance-gate.conf|$sysd/apt-auto-upgrade.service.d/50-maintenance-gate.conf|0644"
  "apt-daily-upgrade.service.d/50-maintenance-gate.conf|$sysd/apt-daily-upgrade.service.d/50-maintenance-gate.conf|0644"
  "needrestart-streamanator.conf|/etc/needrestart/conf.d/50-streamanator-maintenance.conf|0644"
  "streamanator-maintenance-check.service|$sysd/streamanator-maintenance-check.service|0644"
  "streamanator-maintenance-check.timer|$sysd/$timer|0644"
  "apt-52-streamanator-no-auto-reboot.conf|/etc/apt/apt.conf.d/52-streamanator-no-auto-reboot|0644"
)
# The host files this policy was qualified against (24 Dec 2026). A difference is drift: STOP and re-review.
drift=(
  "dea5b9abb842b4b9d83fdbc811daefc600e04d03626df80616d039b232f92d97  $sysd/apt-auto-reboot-if-required.service"
  "635c6a52ea68d00dbc64012f3eb4c3168d099fc11c0234d93d4986ad60e45a5f  $sysd/apt-auto-reboot-if-required.timer"
  "8e4b80bf5df8156968fd02322c3458310bef1ddbb1cd4745e92434e1569444bb  $sysd/apt-auto-upgrade.service"
  "b8314b9a7a559239cf5c97b87a29367764b9bbb4abcf37bfba46cde8aa9e098b  $sysd/apt-auto-upgrade.timer"
  "226e08b26264f41c1b86a367dee88aa4640d031a91ce80424f21276cab0dff4e  /usr/local/sbin/apt-auto-upgrade.sh"
  "da0651537cad0ed384291bd50c0bbc3268e6c625626ec9344150de4e8db3925e  /usr/lib/systemd/system/apt-daily-upgrade.service"
  "6cfa44de984d44c40386f5f6eca042225affcaf8114d3c861b697437d11362af  /etc/apt/apt.conf.d/50unattended-upgrades"
)
bad=0
ok() { echo "ok    $*"; }
stop() { echo "STOP  $*"; bad=1; }
sum() { sha256sum "$1" 2>/dev/null | cut -d' ' -f1; }
end() { if (( bad )); then echo "$1: STOP. ${2:-Nothing was changed.}"; exit 10; fi; echo "$1: $3"; }
auto_reboot() { apt-config dump 2>/dev/null | sed -n 's/^Unattended-Upgrade::Automatic-Reboot "\(.*\)";$/\1/p'; }

preflight() {
  local entry s t want u hm
  if (cd "$src" && sha256sum --quiet --strict -c SHA256SUMS); then ok "source files match SHA256SUMS"; else stop "a source file does not match SHA256SUMS"; fi
  if [[ "$(hostname)" == streamanator ]]; then ok "host is streamanator"; else stop "this host is $(hostname), not streamanator"; fi
  if [[ -n "$root" || $EUID -eq 0 ]]; then ok "running as root"; else stop "run as root"; fi
  for entry in "${files[@]}"; do
    IFS='|' read -r s t _ <<<"$entry"
    if [[ ! -e "$root$t" && ! -L "$root$t" ]]; then ok "absent: $t"
    elif [[ "$(sum "$root$t")" == "$(sum "$src/$s")" ]]; then ok "already installed, identical: $t"
    else stop "exists with other content: $t"; fi
  done
  for entry in "${drift[@]}"; do
    want="${entry%% *}"; t="${entry##* }"
    if [[ "$(sum "$root$t")" == "$want" ]]; then ok "unchanged since qualification: $t"; else stop "drift: $t"; fi
  done
  for u in apt-auto-reboot-if-required apt-auto-upgrade apt-daily-upgrade; do
    case "$(systemctl show "$u.service" -p ActiveState --value)" in
      inactive|failed) ok "$u.service is not running" ;;
      *) stop "$u.service is running or unreadable" ;;
    esac
  done
  if STREAMANATOR_MG_TEST_ROOT="$root" "$src/streamanator-maintenance-gate" security; then ok "no deploy, restore or database tool running"
  else stop "live work is running, or the gate cannot run here"; fi
  if busctl get-property org.freedesktop.login1 /org/freedesktop/login1 org.freedesktop.login1.Manager ScheduledShutdown 2>/dev/null \
    | grep -qE '^\(st\) "" '; then ok "no shutdown is scheduled"
  else stop "a shutdown is scheduled or unreadable: decide it first (sudo shutdown -c cancels it), then rerun"; fi
  hm="$(date +%H%M)"
  if (( 10#$hm < 230 || 10#$hm > 730 )); then ok "outside 02:30-07:30 host time"; else stop "02:30-07:30 host time: the maintenance jobs run then"; fi
  if [[ -x "$root/home/arm/afldb-ops/alarm-email.sh" && -r "$root/home/arm/afldb-ops/alarm-smtp.env" ]]; then ok "alarm route present"
  else stop "the alarm route /home/arm/afldb-ops/alarm-email.sh is missing"; fi
}

install_all() {
  local entry s t m backup own=(-o root -g root)
  [[ -n "$root" ]] && own=()
  preflight; end preflight '' GO
  backup="$root/var/backups/streamanator-maintenance-$(date -u +%Y%m%dT%H%M%SZ)"
  mkdir -p "$backup"; chmod 700 "$backup"
  apt-config dump > "$backup/apt-config.txt"
  systemctl cat apt-auto-reboot-if-required.service apt-auto-upgrade.service apt-daily-upgrade.service > "$backup/units.txt"
  for entry in "${drift[@]}"; do cp -p "$root${entry##* }" "$backup/"; done
  echo "before-state saved in $backup (this change replaces no existing file)"
  trap 'echo "install: FAILED part-way. Run: $0 rollback" >&2' ERR
  for entry in "${files[@]}"; do
    IFS='|' read -r s t m <<<"$entry"
    [[ -d "$(dirname "$root$t")" ]] || install -d "${own[@]}" -m 0755 "$(dirname "$root$t")"
    # Never a half-written target: rollback could not tell that from an edited file. (No reader loads the temporary name.)
    install "${own[@]}" -m "$m" "$src/$s" "$root$t.partial"
    mv -f "$root$t.partial" "$root$t"
    echo "installed $t"
  done
  systemd-tmpfiles --create /etc/tmpfiles.d/streamanator-maintenance.conf
  systemctl daemon-reload
  systemctl enable --now "$timer"
  trap - ERR
  echo "install: DONE. Now run: $0 verify"
}

verify() {
  local entry s t m u rc
  for entry in "${files[@]}"; do
    IFS='|' read -r s t m <<<"$entry"
    if [[ "$(sum "$root$t")" == "$(sum "$src/$s")" && "$(stat -c %a "$root$t")" == "${m#0}" ]] \
      && { [[ -n "$root" ]] || [[ "$(stat -c %U:%G "$t")" == root:root ]]; }; then ok "$t"
    else stop "missing, altered or wrong owner/mode: $t"; fi
  done
  if [[ "$(auto_reboot)" == false ]]; then ok 'Automatic-Reboot "false"'; else stop "Automatic-Reboot is '$(auto_reboot)'"; fi
  for u in apt-auto-reboot-if-required:reboot apt-auto-upgrade:upgrade apt-daily-upgrade:security; do
    if systemctl show "${u%%:*}.service" -p ExecCondition | grep -q "streamanator-maintenance-gate ${u##*:}"; then ok "${u%%:*}.service is gated (${u##*:})"
    else stop "${u%%:*}.service does not show its gate"; fi
    if [[ "$(systemctl show "${u%%:*}.timer" -p ActiveState --value)" == active ]]; then ok "${u%%:*}.timer still active"; else stop "${u%%:*}.timer is not active"; fi
  done
  if [[ "$(systemctl show "$timer" -p ActiveState --value)" == active ]]; then ok "$timer active"; else stop "$timer is not active"; fi
  rc=0; "$root$gate" reboot || rc=$?
  if (( rc <= 1 )); then ok "the gate decides (exit $rc)"; else stop "the gate cannot decide (exit $rc)"; fi
  if [[ -e "$hold" || -L "$hold" ]]; then ok "a hold already exists: the hold test is skipped, the hold is left alone"
  elif [[ ! -d "${hold%/*}" ]]; then stop "${hold%/*} is missing"
  else
    printf 'until=%s reason=install check\n' "$(( $(date +%s) + 600 ))" > "$hold"
    rc=0; "$root$gate" upgrade || rc=$?
    rm -f "$hold"
    if (( rc == 1 )); then ok "a hold defers the dist-upgrade"; else stop "a hold did not defer (exit $rc)"; fi
  fi
  end verify "Run: $0 rollback" "PASS"
}

test_alarm() {
  local msg; msg="AFLDB TEST ALARM: ISSUE-428 maintenance check on $(hostname) (no action needed)"
  if printf '%s\n' "$msg" | runuser -u arm -- /home/arm/afldb-ops/alarm-email.sh; then echo "test-alarm: SENT. Confirm it arrived."
  else echo "test-alarm: STOP. The alarm route failed: overdue maintenance would only show as a failed unit."; exit 10; fi
}

rollback() {
  local entry s t i
  for entry in "${files[@]}"; do
    IFS='|' read -r s t _ <<<"$entry"
    [[ ! -e "$root$t" || "$(sum "$root$t")" == "$(sum "$src/$s")" ]] || stop "edited since installation, not removed: $t"
  done
  end rollback '' "removing"
  if [[ -e "$root$sysd/$timer" ]]; then systemctl disable --now "$timer" || stop "$timer could not be disabled"; end rollback "Nothing was removed; rerun." "timer off"; fi
  for (( i = ${#files[@]} - 1; i >= 0; i-- )); do
    IFS='|' read -r s t _ <<<"${files[i]}"
    rm -f "$root$t" "$root$t.partial"
    [[ "$t" == *.service.d/* ]] && { rmdir "$root${t%/*}" 2>/dev/null || true; }
    [[ "$t" == "$sysd"/*.service.d/* ]] && systemctl daemon-reload
    echo "removed $t"
  done
  rm -f "$hold"; rmdir "${hold%/*}" 2>/dev/null || true
  systemctl daemon-reload
  if [[ "$(auto_reboot)" == true ]]; then ok 'Automatic-Reboot "true" again'; else stop "Automatic-Reboot is '$(auto_reboot)'"; fi
  end rollback "Files are removed; check the apt configuration by hand." "DONE. The host behaves as before the installation."
}

case "${1:-}" in
  preflight) preflight; end preflight '' GO ;;
  install) install_all ;;
  verify) verify ;;
  test-alarm) test_alarm ;;
  rollback) rollback ;;
  *) echo "usage: $0 preflight|install|verify|test-alarm|rollback" >&2; exit 2 ;;
esac
