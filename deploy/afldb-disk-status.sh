#!/bin/sh
# deploy | Read-only forced-command disk and ISR prune status line
# AFLDB-ISSUE-357 P9/P10 (owner-approved 5 Dec 2026 for implementation and review; NOT installed).
#
# A READ-ONLY status check for a monitor that runs ELSEWHERE, the same route as ISSUE-332's settle check: production has
# no mail transport (deploy/afldb-settle-failure-status.sh header), so streamanator pulls this hourly over SSH with its
# own forced-command key (deploy/afldb-disk-check.sh) and alarms through AFLDB_ALARM_CMD (alarm-email.sh, Brevo). It is
# a separate script so the pinned settle-failure script's hash does not change.
#
# Output: exactly one line, then exit 0 for OK and 1 for LOW:
#   AFLDB_DISK_STATUS <OK|LOW> free_gib=G app_files=N app_mib=M prune_result=R prune_age_min=A [reasons=r1,r2,...]
# LOW (P10) when: free space on the release filesystem < AFLDB_DISK_MIN_FREE_GIB (20), or the serving server/app tree
# holds > AFLDB_DISK_MAX_APP_FILES (30000) files or > AFLDB_DISK_MAX_APP_MIB (2048) MiB, or the last prune run failed,
# or it last started > AFLDB_DISK_MAX_PRUNE_AGE_MIN (120) min ago (or never), or a run has been going for more than
# AFLDB_DISK_MAX_PRUNE_RUN_MIN (15) min, i.e. past the next tick (stalled). A fact that cannot be read is reported as
# `unknown` and makes the verdict LOW (an alarm), never OK. `reasons=` is printed only for LOW.
#
# What it reads, all unprivileged and read-only: `systemctl show` of afldb.service (to find the running release, as
# afldb-isr-prune.sh does) and of afldb-isr-prune.service and .timer, /proc/<MainPID>/cwd, `df` of the release, and a file count
# and `du` of the serving tree. No database, credential, journal or log.
#
# Environment (tests and the DEV trial only): AFLDB_DISK_SYSTEMCTL (stub systemctl), AFLDB_DISK_APP_UNIT,
# AFLDB_DISK_PRUNE_UNIT, AFLDB_DISK_PRUNE_TIMER, AFLDB_DISK_NOW (epoch seconds), and the thresholds above.
set -u
systemctl_bin="${AFLDB_DISK_SYSTEMCTL:-systemctl}"
app_unit="${AFLDB_DISK_APP_UNIT:-afldb.service}"
prune_unit="${AFLDB_DISK_PRUNE_UNIT:-afldb-isr-prune.service}"
prune_timer="${AFLDB_DISK_PRUNE_TIMER:-afldb-isr-prune.timer}"
now="${AFLDB_DISK_NOW:-$(date -u +%s)}"
num() { case "$1" in '' | *[!0-9]*) echo "$2" ;; *) echo "$1" ;; esac; }
min_free_gib=$(num "${AFLDB_DISK_MIN_FREE_GIB:-}" 20)
max_files=$(num "${AFLDB_DISK_MAX_APP_FILES:-}" 30000)
max_mib=$(num "${AFLDB_DISK_MAX_APP_MIB:-}" 2048)
max_age_min=$(num "${AFLDB_DISK_MAX_PRUNE_AGE_MIN:-}" 120)
max_run_min=$(num "${AFLDB_DISK_MAX_PRUNE_RUN_MIN:-}" 15)

reasons=""
low() { reasons="${reasons:+$reasons,}$1"; }
# TZ=UTC: `systemctl show` prints a local-zone abbreviation GNU date cannot parse (AEDT); see the settle status script.
prop() { TZ=UTC "$systemctl_bin" show "$1" -p "$2" --value 2>/dev/null | head -n 1 | tr -cd 'A-Za-z0-9 :._+-'; }
epoch() { [ -n "$1" ] && [ "$1" != "n/a" ] && date -u -d "$1" +%s 2>/dev/null; }

# --- the running release and its serving tree -----------------------------------------------------------------------
free_gib=unknown app_files=unknown app_mib=unknown
release=""
if [ "$(prop "$app_unit" ActiveState)" = "active" ]; then
  pid="$(prop "$app_unit" MainPID)"
  case "$pid" in '' | 0 | *[!0-9]*) ;; *) release="$(readlink "/proc/$pid/cwd" 2>/dev/null || true)" ;; esac
  [ -n "$release" ] || low app-release-unresolved
else
  low app-not-active
fi
if [ -n "$release" ]; then
  avail_k="$(df -Pk -- "$release" 2>/dev/null | awk 'NR==2 {print $4}')"
  case "$avail_k" in
    '' | *[!0-9]*) low free-unknown ;;
    *)
      free_gib="$(awk -v k="$avail_k" 'BEGIN { printf "%.1f", k / 1048576 }')"
      [ "$avail_k" -lt $((min_free_gib * 1048576)) ] && low "free<${min_free_gib}GiB"
      ;;
  esac
  target="$release/.next/standalone/.next/server/app"
  if [ -d "$target" ]; then
    files="$(find "$target" -type f -printf . 2>/dev/null | wc -c)" && [ "$files" -ge 0 ] 2>/dev/null && app_files=$files
    mib="$(du -sm -- "$target" 2>/dev/null | cut -f1)"
    case "$mib" in '' | *[!0-9]*) ;; *) app_mib=$mib ;; esac
  fi
  if [ "$app_files" = unknown ]; then low files-unknown; elif [ "$app_files" -gt "$max_files" ]; then low "files>${max_files}"; fi
  if [ "$app_mib" = unknown ]; then low size-unknown; elif [ "$app_mib" -gt "$max_mib" ]; then low "size>${max_mib}MiB"; fi
fi

# --- the prune job --------------------------------------------------------------------------------------------------
prune_result=unknown prune_age_min=unknown
pload="$(prop "$prune_unit" LoadState)"
if [ -z "$pload" ] || [ "$pload" = "not-found" ]; then
  low prune-unit-not-loaded
else
  pactive="$(prop "$prune_unit" ActiveState)"
  presult="$(prop "$prune_unit" Result)"
  pstatus="$(prop "$prune_unit" ExecMainStatus)"
  started="$(epoch "$(prop "$prune_unit" ExecMainStartTimestamp)")" || started=""
  # An inactive, non-failed service that nothing references is unloaded by systemd and loses ExecMain* (seen in the DEV
  # trial with the timer stopped); the timer's last trigger is then the start of the last run.
  if [ -z "$started" ]; then started="$(epoch "$(prop "$prune_timer" LastTriggerUSec)")" || started=""; fi
  if [ -n "$started" ]; then prune_age_min=$(( (now - started) / 60 )); fi
  case "$pactive" in
    activating | active | deactivating | reloading)
      prune_result=running
      if [ "$prune_age_min" = unknown ]; then low prune-run-unknown
      elif [ "$prune_age_min" -gt "$max_run_min" ]; then low "prune-stalled>${max_run_min}min"; fi
      ;;
    *)
      prune_result="${presult:-unknown}/${pstatus:-unknown}"
      if [ "$presult" != "success" ] || [ "$pactive" = "failed" ]; then low prune-failed; fi
      if [ "$prune_age_min" = unknown ]; then low prune-never-ran
      elif [ "$prune_age_min" -gt "$max_age_min" ]; then low "prune-age>${max_age_min}min"; fi
      ;;
  esac
fi

if [ -n "$reasons" ]; then
  echo "AFLDB_DISK_STATUS LOW free_gib=$free_gib app_files=$app_files app_mib=$app_mib prune_result=$prune_result prune_age_min=$prune_age_min reasons=$reasons"
  exit 1
fi
echo "AFLDB_DISK_STATUS OK free_gib=$free_gib app_files=$app_files app_mib=$app_mib prune_result=$prune_result prune_age_min=$prune_age_min"
exit 0
