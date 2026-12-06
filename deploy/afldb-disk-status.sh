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
# prune_result is `running`, or `<unit Result>/<exit status of the last COMPLETED prune>`. prune_age_min is the age of
# the last COMPLETED prune, never of a start, a timer trigger or a skipped run.
# LOW (P10) when any of these holds; a fact that cannot be read is `unknown` and is LOW (an alarm), never OK:
#   - free space on the release filesystem < AFLDB_DISK_MIN_FREE_GIB (20);
#   - the serving server/app tree holds > AFLDB_DISK_MAX_APP_FILES (30000) files or > AFLDB_DISK_MAX_APP_MIB (2048) MiB,
#     or either measurement did not complete (find or du reported an error, for example an unreadable subtree: a
#     partial count is never accepted). The tree is measured at its PHYSICAL path, resolved as afldb-isr-prune.sh
#     resolves it, so a serving path that is a symlink is followed; one that resolves outside the running release is
#     not measured (app-tree-outside-release);
#   - no completed prune is recorded, the last completed prune exited non-zero, or it completed more than
#     AFLDB_DISK_MAX_PRUNE_AGE_MIN (120) min ago. Completion is what the wrapper writes to isr-prune.last AFTER the prune
#     script returned: a lock skip (exit 75, which the unit counts as success) and a timer trigger do not refresh it;
#   - the prune unit's last result is not success (a refusal, a timeout) when sampled;
#   - a run is in progress and started more than AFLDB_DISK_MAX_PRUNE_RUN_MIN (15) min ago, compared in seconds
#     (stalled: past the next tick), or its start cannot be read;
#   - the wrapper recorded a problem (isr-prune.event: failed, refused, terminated, interrupted, slow) within the last
#     AFLDB_DISK_EVENT_WINDOW_MIN (75) min. The window is longer than the hourly pull, so a failure that a later
#     successful run has already replaced, or a stall that resolved between pulls, is still sampled by a pull.
#   - the wrapper's start marker (isr-prune.started) is present, no run is in progress and the marker is older than
#     60 s or unreadable (prune-interrupted): a run that was killed outright (SIGKILL, power loss) and never completed.
#     This is read here, so it does not wait for a later wrapper run to reach its lock and record the event;
#   - the state directory is missing or not writable by this user (prune-state-unwritable): the wrapper refuses there
#     (exit 7) and cannot record the refusal, so the status reports the cause directly.
# `reasons=` is printed only for LOW.
# Limits: a problem is delivered once per pull that samples it, not once per event; two problems inside one window
# show as the most recent one; a pull that itself fails raises the streamanator alarm but may miss an event that ages
# out before the next pull.
#
# What it reads, all unprivileged and read-only: `systemctl show` of afldb.service (to find the running release, as
# afldb-isr-prune.sh does) and of afldb-isr-prune.service, /proc/<MainPID>/cwd, `df` of the release, a file count and
# `du` of the serving tree, and the wrapper's three state files (isr-prune.last, isr-prune.event, isr-prune.started)
# in AFLDB_DISK_PRUNE_STATE_DIR (/home/arm/afldb-ops-prod/state), whose writability is tested but never used. No
# database, credential, journal or log.
#
# Environment (tests and the DEV trial only): AFLDB_DISK_SYSTEMCTL (stub systemctl), AFLDB_DISK_APP_UNIT,
# AFLDB_DISK_PRUNE_UNIT, AFLDB_DISK_PRUNE_STATE_DIR, AFLDB_DISK_NOW (epoch seconds), and the thresholds above.
set -u
systemctl_bin="${AFLDB_DISK_SYSTEMCTL:-systemctl}"
app_unit="${AFLDB_DISK_APP_UNIT:-afldb.service}"
prune_unit="${AFLDB_DISK_PRUNE_UNIT:-afldb-isr-prune.service}"
state_dir="${AFLDB_DISK_PRUNE_STATE_DIR:-/home/arm/afldb-ops-prod/state}"
now="${AFLDB_DISK_NOW:-$(date -u +%s)}"
num() { case "$1" in '' | *[!0-9]*) echo "$2" ;; *) echo "$1" ;; esac; }
min_free_gib=$(num "${AFLDB_DISK_MIN_FREE_GIB:-}" 20)
max_files=$(num "${AFLDB_DISK_MAX_APP_FILES:-}" 30000)
max_mib=$(num "${AFLDB_DISK_MAX_APP_MIB:-}" 2048)
max_age_min=$(num "${AFLDB_DISK_MAX_PRUNE_AGE_MIN:-}" 120)
max_run_min=$(num "${AFLDB_DISK_MAX_PRUNE_RUN_MIN:-}" 15)
event_window_min=$(num "${AFLDB_DISK_EVENT_WINDOW_MIN:-}" 75)

reasons=""
low() { reasons="${reasons:+$reasons,}$1"; }
# TZ=UTC: `systemctl show` prints a local-zone abbreviation GNU date cannot parse (AEDT); see the settle status script.
prop() { TZ=UTC "$systemctl_bin" show "$1" -p "$2" --value 2>/dev/null | head -n 1 | tr -cd 'A-Za-z0-9 :._+-'; }
epoch() { [ -n "$1" ] && [ "$1" != "n/a" ] && date -u -d "$1" +%s 2>/dev/null; }
# field <key> <line>: the value of key=value in a space-separated state line, digits or a short word only.
field() {
  for kv in $2; do
    case "$kv" in "$1"=*) printf '%s' "${kv#*=}" | tr -cd 'A-Za-z0-9-'; return 0 ;; esac
  done
}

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
  # Measure the directory the prune works on, not a link to it (Astra third review of PR #17, MED): find and du do not
  # follow a symlink given as their operand, so a serving path that is a link would count and size the link alone and
  # an oversized tree could report OK. Resolve it to its physical path exactly as afldb-isr-prune.sh does, with the same
  # rule: a tree that resolves outside the running release is not measured and is LOW (app-tree-outside-release).
  # A tree that cannot be resolved at all (missing, or a link to a directory this user can stat but not enter) is not
  # measured either: keeping the unresolved pathname would size a link alone and could report OK (Astra fourth review
  # of PR #17, LOW), so the target is cleared and files-unknown/size-unknown are raised below.
  real="$(cd -P -- "$target" 2>/dev/null && pwd -P)" || real=""
  case "$real" in
    "$release"/?*) target=$real ;;
    '') target="" ;;
    *) low app-tree-outside-release; target="" ;;
  esac
  if [ -n "$target" ] && [ -d "$target" ]; then
    # Accept a measurement only when the traversal itself succeeded: find and du exit non-zero when a subtree cannot
    # be read, and their partial output would understate the tree (no pipe here, so the status is find's and du's own).
    if dots="$(find "$target" -type f -printf . 2>/dev/null)"; then app_files=${#dots}; fi
    if du_out="$(du -sm -- "$target" 2>/dev/null)"; then
      mib="$(printf '%s
' "$du_out" | head -n 1 | cut -f1)"
      case "$mib" in '' | *[!0-9]*) ;; *) app_mib=$mib ;; esac
    fi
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
  # The last COMPLETED prune, from the wrapper's own record. systemd's timestamps are not used for this: they are
  # refreshed by a skipped run, lost when the idle unit is unloaded, and a timer trigger is only an attempt.
  last_line="$(head -n 1 "$state_dir/isr-prune.last" 2>/dev/null || true)"
  completed="$(num "$(field completed "$last_line")" "")"
  last_rc="$(num "$(field rc "$last_line")" "")"
  case "$pactive" in
    activating | active | deactivating | reloading)
      prune_result=running
      started="$(epoch "$(prop "$prune_unit" ExecMainStartTimestamp)")" || started=""
      if [ -z "$started" ]; then low prune-run-unknown
      elif [ $((now - started)) -gt $((max_run_min * 60)) ]; then low "prune-stalled>${max_run_min}min"; fi
      ;;
    *)
      prune_result="${presult:-unknown}/${last_rc:-unknown}"
      if [ "$presult" != "success" ] || [ "$pactive" = "failed" ]; then low prune-failed; fi
      ;;
  esac
  if [ -z "$completed" ] || [ -z "$last_rc" ]; then
    low prune-never-completed
  else
    prune_age_min=$(( (now - completed) / 60 ))
    if [ "$last_rc" -ne 0 ]; then low "prune-rc=$last_rc"; fi
    if [ $((now - completed)) -gt $((max_age_min * 60)) ]; then low "prune-age>${max_age_min}min"; fi
  fi
  event_line="$(head -n 1 "$state_dir/isr-prune.event" 2>/dev/null || true)"
  event_at="$(num "$(field at "$event_line")" "")"
  if [ -n "$event_at" ] && [ $((now - event_at)) -le $((event_window_min * 60)) ]; then
    low "prune-$(field kind "$event_line")-recent"
  fi
  # A start marker with no run in progress belongs to a run that never completed. The 60 s allowance covers a run that
  # started after ActiveState was read above; a marker that cannot be read as a number counts as stale.
  if [ -e "$state_dir/isr-prune.started" ] && [ "$prune_result" != running ]; then
    marker="$(num "$(head -n 1 "$state_dir/isr-prune.started" 2>/dev/null | tr -cd '0-9')" "")"
    if [ -z "$marker" ] || [ $((now - marker)) -gt 60 ]; then low prune-interrupted; fi
  fi
  if [ ! -d "$state_dir" ] || [ ! -w "$state_dir" ]; then low prune-state-unwritable; fi
fi

if [ -n "$reasons" ]; then
  echo "AFLDB_DISK_STATUS LOW free_gib=$free_gib app_files=$app_files app_mib=$app_mib prune_result=$prune_result prune_age_min=$prune_age_min reasons=$reasons"
  exit 1
fi
echo "AFLDB_DISK_STATUS OK free_gib=$free_gib app_files=$app_files app_mib=$app_mib prune_result=$prune_result prune_age_min=$prune_age_min"
exit 0
