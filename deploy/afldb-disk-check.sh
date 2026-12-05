#!/bin/sh
# deploy | Hourly streamanator pull of the disk status with alarm
# AFLDB-ISSUE-357 P9 (owner-approved 5 Dec 2026 for implementation and review; NOT installed). Runs on streamanator as
# arm, hourly at :47, the same pattern as the R2 settle check (docs/v2/evidence/backlog-20261121/kits/afldb-settle-check.sh).
# ONE SSH connection per run and no retry loop (the production firewall IPS trips on rapid SSH). The forced command on
# production runs /home/arm/afldb-ops-prod/afldb-disk-status.sh, so the key can run nothing else.
#
# Exit 0 only when the pull answered rc 0 AND its first line starts with `AFLDB_DISK_STATUS OK `. Anything else raises
# the alarm: status LOW (rc 1), ssh 255 (unreachable), timeout 124, or a rc 0 answer that is not the expected status line
# (for example a forced command pointing at the wrong script). The alarm is appended to $STATE/alarms.log and piped to
# AFLDB_ALARM_CMD (the R2 route: /bin/sh /home/arm/afldb-ops/alarm-email.sh, delivery proven 22 Nov); then exit 1, or 4
# when that command fails. Without AFLDB_ALARM_CMD the alarm is only logged and the exit is 3: a log line is NOT delivery.
STATE="${AFLDB_OPS_STATE:-/home/arm/afldb-ops/state}"
PROD="${AFLDB_PROD_SSH:-arm@209.38.87.252}"
KEY="${AFLDB_DISK_KEY:-$HOME/.ssh/afldb_disk_status}"
mkdir -p "$STATE" && chmod 700 "$STATE"
stamp=$(date -u +%Y-%m-%dT%H:%M:%SZ)
out=$(timeout 60 ssh -T -o BatchMode=yes -o ConnectTimeout=20 -o IdentitiesOnly=yes -i "$KEY" "$PROD" 2>&1); rc=$?
first=$(printf '%s' "$out" | head -n 1)
printf '%s rc=%s %s\n' "$stamp" "$rc" "$first" >> "$STATE/disk-check.log"
if [ "$rc" -eq 0 ]; then
  case "$first" in "AFLDB_DISK_STATUS OK "*) exit 0 ;; esac
fi
msg=$(printf '%s\n' "AFLDB disk check alarm rc=$rc at $stamp (from $(hostname))" "$out")
printf '%s\n---\n' "$msg" >> "$STATE/alarms.log"
if [ -n "${AFLDB_ALARM_CMD:-}" ]; then
  printf '%s\n' "$msg" | sh -c "$AFLDB_ALARM_CMD" || exit 4
  exit 1
fi
exit 3
