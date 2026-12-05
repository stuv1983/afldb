#!/usr/bin/env bash
# deploy | Wrapper running the pinned ISR prune against the running release
# AFLDB-ISSUE-357, operating proposal P1-P11 (owner-approved 5 Dec 2026 for implementation and review; NOT installed).
#
# Run by deploy/afldb-isr-prune.service (oneshot, User=arm) every 15 minutes. It runs the tested, unchanged
# tools/maintenance/prune-not-found.sh from a PINNED copy (P3) against the ISR tree the RUNNING web service writes to (P2):
#
#   1. Resolve the running release: `systemctl show afldb.service` must report ActiveState=active and a MainPID; the
#      release dir is that process's working directory (/proc/<MainPID>/cwd). systemd resolves WorkingDirectory=
#      (`/home/arm/afldb-releases/current` on production) once, at start, so after a promote-before-restart `current`
#      can name a release the server is not writing to; the process cwd cannot. Not active / no PID / unreadable cwd:
#      refuse (exit 6), never guess.
#   2. Check the pinned prune script against its sha256 (AFLDB_ISR_PRUNE_SHA256): missing or mismatched, refuse (exit 5).
#   3. Take `flock -n` on AFLDB_ISR_PRUNE_LOCK (the prune script has no lock); held by another run: exit 75 (the unit
#      treats 75 as success, the same convention as afldb-backup.service).
#   4. Run the prune: AFLDB_ISR_PRUNE_MODE=dry-run (Phase A, P6; the default) or delete (Phase B, P7: adds --delete).
#      The phase is switched by the drop-in deploy/afldb-isr-prune.service.d/phase-b-delete.conf, nothing else.
#   5. Logging (P8): the prune's full output (stdout and stderr) is captured to a private temp file and only its LAST
#      line is printed, prefixed with the mode, target, exit status and elapsed seconds. The wrapper exits with the
#      PRUNE SCRIPT's status (captured directly, never through a pipe), so a prune exit 2/3/4 fails the unit.
#
# Exit codes: the prune script's own (0 ok; 2/3/4 refusals; any other non-zero), or the wrapper's own refusals:
#   5 pinned script missing or sha256 mismatch; 6 the web service is not active or its release cannot be resolved;
#   7 bad configuration (unknown mode, flock missing); 75 another run holds the lock.
#
# Environment (defaults are the production install; tests and the DEV trial override them):
#   AFLDB_ISR_PRUNE_SCRIPT  /home/arm/afldb-ops-prod/prune-not-found.sh
#   AFLDB_ISR_PRUNE_SHA256  04e0c6a07e0aef2a8fd8c0098e07b458554da08bb47c88756e267de502d99fe2 (the batched script of the ISSUE-357 implementation PR; was 15a97b6a... at PR #11)
#   AFLDB_ISR_PRUNE_MODE    dry-run | delete            (default dry-run)
#   AFLDB_ISR_PRUNE_MIN_AGE minutes, passed as --min-age-minutes (default 30)
#   AFLDB_ISR_PRUNE_LOCK    /home/arm/afldb-ops-prod/state/isr-prune.lock
#   AFLDB_ISR_APP_UNIT      afldb.service
#   AFLDB_ISR_SYSTEMCTL     systemctl (a command name or path; tests point it at a stub)
set -u
set -o pipefail

script="${AFLDB_ISR_PRUNE_SCRIPT:-/home/arm/afldb-ops-prod/prune-not-found.sh}"
want_sha="${AFLDB_ISR_PRUNE_SHA256:-04e0c6a07e0aef2a8fd8c0098e07b458554da08bb47c88756e267de502d99fe2}"
mode="${AFLDB_ISR_PRUNE_MODE:-dry-run}"
min_age="${AFLDB_ISR_PRUNE_MIN_AGE:-30}"
lock="${AFLDB_ISR_PRUNE_LOCK:-/home/arm/afldb-ops-prod/state/isr-prune.lock}"
app_unit="${AFLDB_ISR_APP_UNIT:-afldb.service}"
systemctl_bin="${AFLDB_ISR_SYSTEMCTL:-systemctl}"
tag=afldb-isr-prune

say() { printf '%s: %s\n' "$tag" "$*"; }

case "$mode" in
  dry-run) mode_args=() ;;
  delete) mode_args=(--delete) ;;
  *) say "REFUSED bad AFLDB_ISR_PRUNE_MODE=$mode (dry-run or delete)"; exit 7 ;;
esac
case "$min_age" in ''|*[!0-9]*) say "REFUSED bad AFLDB_ISR_PRUNE_MIN_AGE=$min_age"; exit 7 ;; esac
command -v flock >/dev/null 2>&1 || { say "REFUSED flock not found"; exit 7; }

# --- 1. the running release (P2) ------------------------------------------------------------------------------------
prop() { "$systemctl_bin" show "$app_unit" -p "$1" --value 2>/dev/null | head -n 1 | tr -cd 'A-Za-z0-9._-'; }
active="$(prop ActiveState)"
pid="$(prop MainPID)"
if [ "$active" != "active" ]; then say "REFUSED $app_unit is not active (ActiveState=${active:-unreadable})"; exit 6; fi
case "$pid" in ''|0|*[!0-9]*) say "REFUSED $app_unit has no MainPID (MainPID=${pid:-unreadable})"; exit 6 ;; esac
release="$(readlink "/proc/$pid/cwd" 2>/dev/null)" || release=""
case "$release" in
  /?*) ;;
  *) say "REFUSED cannot read the working directory of $app_unit MainPID $pid"; exit 6 ;;
esac
target="$release/.next/standalone/.next/server/app"
if [ ! -d "$target" ]; then say "REFUSED $target (from $app_unit MainPID $pid) is not a directory"; exit 6; fi

# --- 2. the pinned script (P3) --------------------------------------------------------------------------------------
if [ ! -f "$script" ]; then say "REFUSED pinned prune script $script is missing"; exit 5; fi
have_sha="$(sha256sum -- "$script" 2>/dev/null | cut -d' ' -f1)"
if [ "$have_sha" != "$want_sha" ]; then
  say "REFUSED $script sha256 ${have_sha:-unreadable} is not the pinned $want_sha"; exit 5
fi

# --- 3. one run at a time (P4) --------------------------------------------------------------------------------------
exec 9>>"$lock" || { say "REFUSED cannot open the lock $lock"; exit 7; }
if ! flock -n 9; then say "SKIPPED another run holds $lock"; exit 75; fi

# --- 4 and 5. run, keep the last line, exit with the prune's own status (P8) ----------------------------------------
out="$(mktemp)" || { say "REFUSED mktemp failed"; exit 7; }
trap 'rm -f "$out"' EXIT
start=$(date +%s)
rc=0
bash "$script" "$target" "${mode_args[@]}" --min-age-minutes "$min_age" >"$out" 2>&1 || rc=$?
elapsed=$(( $(date +%s) - start ))
last="$(tail -n 1 "$out")"
say "mode=$mode rc=$rc elapsed_s=$elapsed target=$target | $last"
exit "$rc"
