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
#      refuse (exit 6), never guess. The serving tree <release>/.next/standalone/.next/server/app is then OPENED once
#      (descriptor 7) and its physical path, read through that descriptor, must lie inside that release directory (a
#      link that leaves the release: exit 6). The prune script is given /proc/self/fd/7 (Astra third review of PR #17,
#      HIGH), so the root it STARTS from is the physical path of the directory that was checked, read when the prune
#      starts. It is not held as a directory object beyond that point: the pinned prune script (prune-not-found.sh:84)
#      turns the descriptor into a pathname string ROOT (`cd` + `pwd -P`) and opens each route prefix BY PATHNAME,
#      `$ROOT/<prefix>` (:99-102), one after another, listing each before opening the next. The summary line names
#      the physical path. Containment is checked ONCE, at this point.
#      What is guaranteed (Astra fourth review of PR #17, MED): every pruned prefix directory was, when the prune
#      opened it, physically at <ROOT>/<prefix>, where ROOT is the physical path of the validated directory when the
#      prune started; after that open the prefix is held, and deletion happens inside that directory object, so a
#      prefix directory renamed or moved (same filesystem) after its open is still pruned where it now is, even
#      outside the release, and whatever replaced it at the old pathname is not touched (Astra re-review of PR #17,
#      finding 1). What is NOT guaranteed: that every pruned prefix belongs to the directory object this wrapper
#      validated. If a component of ROOT is replaced by a REAL directory (not a symlink) while earlier prefixes are
#      being listed (seconds on a large tree), the remaining prefixes are opened in the replacement, pass the
#      prune's own physical-path check, and are pruned. A symlink put there instead is refused (the prune exits 3,
#      nothing deleted). Closing that residual needs a change to the pinned bytes (enter the root by descriptor and
#      open ./<prefix> relative to it), hence a new hash and a new acceptance; the tests pin it as a documented limit.
#   2. Copy the pinned prune script ONCE into a private temp file, check THAT COPY against its sha256
#      (AFLDB_ISR_PRUNE_SHA256) and later execute the same copy: the bytes that run are the bytes that were hashed, even
#      if the installed file is replaced in between (a concurrent reinstall is enough). Missing, unreadable or
#      mismatched: refuse (exit 5).
#   3. Take `flock -n` on AFLDB_ISR_PRUNE_LOCK (the prune script has no lock); held by another run: exit 75 (the unit
#      treats 75 as success, the same convention as afldb-backup.service).
#   4. Run the prune: AFLDB_ISR_PRUNE_MODE=dry-run (Phase A, P6; the default) or delete (Phase B, P7: adds --delete).
#      The phase is switched by the drop-in deploy/afldb-isr-prune.service.d/phase-b-delete.conf, nothing else.
#   5. Logging (P8): the prune's full output (stdout and stderr) is captured to a private temp file and only its LAST
#      line is printed, prefixed with the mode, target, exit status and elapsed seconds. The wrapper exits with the
#      PRUNE SCRIPT's status (captured directly, never through a pipe), so a prune exit 2/3/4 fails the unit.
#   6. State for the alarm (read by deploy/afldb-disk-status.sh; Astra review of PR #17, findings 3 and 8). systemd's
#      own timestamps cannot tell a completed prune from a skipped or merely attempted one, and an hourly poll misses a
#      failure that a later run has already replaced, so the wrapper records, in AFLDB_ISR_PRUNE_STATE_DIR:
#        isr-prune.last     `completed=<epoch> rc=<n> mode=<mode> elapsed_s=<n>`: written ONLY after the prune script
#                           returned (any status). A lock skip (75) and a refusal (5/6/7) never touch it.
#        isr-prune.started  the start epoch of the run in progress; removed when the run completes. One left behind by
#                           a killed run (SIGKILL, power loss) is recorded as an `interrupted` event by the next run.
#        isr-prune.event    `at=<epoch> kind=<failed|refused|terminated|interrupted|slow> rc=<n>`: the most recent
#                           problem. The status script reports LOW while it is younger than its window (75 min, longer
#                           than the hourly pull), so each problem is sampled by at least one pull even if a later run
#                           succeeded. `slow` is a completed run that took longer than AFLDB_ISR_PRUNE_MAX_RUN_S.
#      Each file is written to a temp name and renamed, so a reader never sees a partial line. An event that cannot be
#      written is reported on the journal line `WARNING could not record ...`; the status script independently reports
#      LOW for a state directory that is missing or not writable and for a start marker with no run in progress, so
#      neither depends on a later wrapper run (Astra re-review of PR #17, finding 3).
#
# Exit codes: the prune script's own (0 ok; 2/3/4 refusals; any other non-zero), or the wrapper's own refusals:
#   5 pinned script missing or sha256 mismatch; 6 the web service is not active or its release cannot be resolved;
#   7 bad configuration (unknown mode, flock missing, state directory missing or not writable); 75 another run holds
#   the lock.
#
# Environment (defaults are the production install; tests and the DEV trial override them):
#   AFLDB_ISR_PRUNE_SCRIPT  /home/arm/afldb-ops-prod/prune-not-found.sh
#   AFLDB_ISR_PRUNE_SHA256  f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb (the batched, held-directory script of the ISSUE-357 implementation PR after the Astra review fixes; was 04e0c6a0... at the reviewed head d2efbcf1 and 15a97b6a... at PR #11. NOT the bytes the owner's P3 row names; the owner accepted this hash in writing on 6 Dec 2026, and acceptance of the hash is not approval to install)
#   AFLDB_ISR_PRUNE_MODE    dry-run | delete            (default dry-run)
#   AFLDB_ISR_PRUNE_MIN_AGE minutes, passed as --min-age-minutes (default 30)
#   AFLDB_ISR_PRUNE_LOCK    /home/arm/afldb-ops-prod/state/isr-prune.lock
#   AFLDB_ISR_PRUNE_STATE_DIR /home/arm/afldb-ops-prod/state
#   AFLDB_ISR_PRUNE_MAX_RUN_S 900 (a completed run longer than this is recorded as a `slow` event: past the next tick)
#   AFLDB_ISR_APP_UNIT      afldb.service
#   AFLDB_ISR_SYSTEMCTL     systemctl (a command name or path; tests point it at a stub)
set -u
set -o pipefail

script="${AFLDB_ISR_PRUNE_SCRIPT:-/home/arm/afldb-ops-prod/prune-not-found.sh}"
want_sha="${AFLDB_ISR_PRUNE_SHA256:-f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb}"
mode="${AFLDB_ISR_PRUNE_MODE:-dry-run}"
min_age="${AFLDB_ISR_PRUNE_MIN_AGE:-30}"
lock="${AFLDB_ISR_PRUNE_LOCK:-/home/arm/afldb-ops-prod/state/isr-prune.lock}"
state_dir="${AFLDB_ISR_PRUNE_STATE_DIR:-/home/arm/afldb-ops-prod/state}"
max_run_s="${AFLDB_ISR_PRUNE_MAX_RUN_S:-900}"
app_unit="${AFLDB_ISR_APP_UNIT:-afldb.service}"
systemctl_bin="${AFLDB_ISR_SYSTEMCTL:-systemctl}"
tag=afldb-isr-prune

say() { printf '%s: %s\n' "$tag" "$*"; }
# put <file> <line>: replace a state file atomically (temp name, then rename). Returns non-zero if it could not.
put() { printf '%s\n' "$2" > "$1.tmp.$$" 2>/dev/null && mv -f -- "$1.tmp.$$" "$1" 2>/dev/null; }
# event <kind> <rc>: record the most recent problem for the status script. A write that fails is said out loud (the
# journal keeps it) and never changes the exit status; the status script reports an unwritable state directory itself.
event() {
  put "$state_dir/isr-prune.event" "at=$(date +%s) kind=$1 rc=$2"     || say "WARNING could not record the $1 event (rc=$2) in $state_dir/isr-prune.event"
}

case "$mode" in
  dry-run) mode_args=() ;;
  delete) mode_args=(--delete) ;;
  *) say "REFUSED bad AFLDB_ISR_PRUNE_MODE=$mode (dry-run or delete)"; event refused 7; exit 7 ;;
esac
case "$min_age" in ''|*[!0-9]*) say "REFUSED bad AFLDB_ISR_PRUNE_MIN_AGE=$min_age"; event refused 7; exit 7 ;; esac
case "$max_run_s" in ''|*[!0-9]*) say "REFUSED bad AFLDB_ISR_PRUNE_MAX_RUN_S=$max_run_s"; event refused 7; exit 7 ;; esac
command -v flock >/dev/null 2>&1 || { say "REFUSED flock not found"; event refused 7; exit 7; }
if [ ! -d "$state_dir" ] || [ ! -w "$state_dir" ]; then
  say "REFUSED the state directory $state_dir is missing or not writable"; event refused 7; exit 7
fi

# --- 1. the running release (P2) ------------------------------------------------------------------------------------
prop() { "$systemctl_bin" show "$app_unit" -p "$1" --value 2>/dev/null | head -n 1 | tr -cd 'A-Za-z0-9._-'; }
active="$(prop ActiveState)"
pid="$(prop MainPID)"
if [ "$active" != "active" ]; then
  say "REFUSED $app_unit is not active (ActiveState=${active:-unreadable})"; event refused 6; exit 6
fi
case "$pid" in
  ''|0|*[!0-9]*) say "REFUSED $app_unit has no MainPID (MainPID=${pid:-unreadable})"; event refused 6; exit 6 ;;
esac
release="$(readlink "/proc/$pid/cwd" 2>/dev/null)" || release=""
case "$release" in
  /?*) ;;
  *) say "REFUSED cannot read the working directory of $app_unit MainPID $pid"; event refused 6; exit 6 ;;
esac
target="$release/.next/standalone/.next/server/app"
if [ ! -d "$target" ]; then
  say "REFUSED $target (from $app_unit MainPID $pid) is not a directory"; event refused 6; exit 6
fi
# Open the serving tree ONCE, on descriptor 7, and from here on refer to it only through that descriptor (Astra
# third review of PR #17, HIGH): the containment check below and the prune script's START both see the directory
# object that was opened, not a second resolution of the serving pathname. 7 is inherited by the prune script, which
# is given /proc/self/fd/7 and derives its root from it (`cd` + `pwd -P`), so a component of the serving path renamed
# or replaced between this check and the prune's start does not change where the prune starts. The prune then holds
# ROOT as a pathname string and opens each prefix by `$ROOT/<prefix>`: a real directory put at a component of that
# path while the prune is listing earlier prefixes receives the remaining prefixes (a symlink is refused, exit 3).
# That residual is in the pinned bytes, not here; see the header, step 1.
if ! { exec 7< "$target"; } 2>/dev/null; then
  say "REFUSED cannot open $target (from $app_unit MainPID $pid)"; event refused 6; exit 6
fi
held=/proc/self/fd/7
# The physical serving tree must lie inside the running release: a link in that path may not lead out of it.
real="$(cd -P -- "$held" 2>/dev/null && pwd -P)" || real=""
case "$real" in
  "$release"/?*) target=$real ;;
  *) say "REFUSED $target resolves to ${real:-nothing readable}, outside the running release $release"; event refused 6; exit 6 ;;
esac

# --- 2. the pinned script (P3): one copy, hashed and later executed --------------------------------------------------
pinned=""; out=""
trap 'rm -f "$pinned" "$out"' EXIT
if [ ! -f "$script" ]; then say "REFUSED pinned prune script $script is missing"; event refused 5; exit 5; fi
pinned="$(mktemp)" || { say "REFUSED mktemp failed"; event refused 7; exit 7; }
if ! cat -- "$script" > "$pinned" 2>/dev/null; then
  say "REFUSED pinned prune script $script cannot be read"; event refused 5; exit 5
fi
have_sha="$(sha256sum < "$pinned" 2>/dev/null | cut -d' ' -f1)"
if [ "$have_sha" != "$want_sha" ]; then
  say "REFUSED $script sha256 ${have_sha:-unreadable} is not the pinned $want_sha"; event refused 5; exit 5
fi

# --- 3. one run at a time (P4) --------------------------------------------------------------------------------------
exec 9>>"$lock" || { say "REFUSED cannot open the lock $lock"; event refused 7; exit 7; }
if ! flock -n 9; then say "SKIPPED another run holds $lock"; exit 75; fi

# --- 4 to 6. run, keep the last line, record the completion, exit with the prune's own status (P8) -------------------
out="$(mktemp)" || { say "REFUSED mktemp failed"; event refused 7; exit 7; }
# Under the lock: a start marker still here belongs to a run that never completed (killed, or the host went down).
if [ -f "$state_dir/isr-prune.started" ]; then
  say "NOTE the previous run never completed (stale isr-prune.started)"; event interrupted 0
fi
start=$(date +%s)
put "$state_dir/isr-prune.started" "$start" \
  || { say "REFUSED cannot write $state_dir/isr-prune.started"; event refused 7; exit 7; }
# systemd stops a run past TimeoutStartSec with SIGTERM to the whole control group: the prune dies, then this runs.
trap 'event terminated 143; rm -f "$state_dir/isr-prune.started"; exit 143' TERM INT HUP
rc=0
bash "$pinned" "$held" "${mode_args[@]}" --min-age-minutes "$min_age" >"$out" 2>&1 || rc=$?
end=$(date +%s)
elapsed=$(( end - start ))
last="$(tail -n 1 "$out")"
say "mode=$mode rc=$rc elapsed_s=$elapsed target=$target | $last"
if ! put "$state_dir/isr-prune.last" "completed=$end rc=$rc mode=$mode elapsed_s=$elapsed"; then
  say "FAILED cannot write $state_dir/isr-prune.last (the prune itself exited $rc)"
  [ "$rc" -ne 0 ] || rc=7
fi
if [ "$rc" -ne 0 ]; then event failed "$rc"; elif [ "$elapsed" -gt "$max_run_s" ]; then event slow 0; fi
rm -f -- "$state_dir/isr-prune.started"
exit "$rc"
