#!/usr/bin/env bash
#
# AFLDB-ISSUE-352: the off-host copy, as a PULL run on the OTHER machine.
#
#   offhost-pull.sh <source> <dest-dir> [--keep N]
#
#   <source>    rsync source holding scheduled-backup.sh's output: /path/dir/ or user@host:/path/dir/
#   <dest-dir>  local directory on this (off-host) machine; must already exist
#
# Why a pull: the production host never holds a credential that can delete or alter these copies, so a compromised or
# destroyed production host cannot take its own backups with it. Copies are only ever ADDED (--ignore-existing); the one
# deletion is this script's own retention (the N most recently verified dumps by this machine's clock, default 30, and
# none while a retention hold is in force). Every new dump is proven against its sha256
# sidecar and read with pg_restore --list; a dump that fails either is moved to <dest-dir>/quarantine, never kept
# as a good copy, and the run exits 1. A dump whose sidecar has not arrived yet is left for the next run.
#
# C8 r11 (review R10-01): a marker (.verified-<dump>) never outlives its dump. Retention first renames it to .removing-<dump> and syncs; only then does it
# delete the dump. A run that was cut there is finished by the next one, before anything is transferred. A marker found without its dump is set aside
# (quarantine/), reported, and never trusted for a later dump of that name. Names that begin with a dot are not taken from the source: it could otherwise
# send a marker of its own.
#
# C8 r12 (review R11-01): new dumps are counted from the last pull that ended in order, in .retention-batch, and the hold is written before the first marker
# above the limit. So neither a failed run nor a cut one can hide an excessive batch from the next retention.
#
# C8 r13 (review R12-01): what decides about the retention (the markers, .retention-batch, .retention-hold) must be known completely. If it cannot be read, or two ways
# of reading it disagree, the run ends with an alarm before it transfers or deletes anything. "Not known" is never taken for "none".
#
# r10: a "RECEIVED <dump> sha256=<h> bytes=<b> size=<s>" line is printed only for a dump THIS run transferred in full and then
# verified (see "Receipt" below); a copy that was already present is never reported as received. The same record goes to fd 3
# when the caller opened it; callers parse fd 3 only (stdout also carries source-side text).
#
# This copies and verifies bytes. It does NOT prove a restore: that is scheduled-backup.sh verify, on the source host.
# Dumps contain authentication data and audit history: the destination directory is mode 700, files 600; treat the machine
# as holding production secrets.
#
set -uo pipefail
umask 077

SRC="${1:-}"; DEST="${2:-}"; KEEP=30
[[ "${3:-}" == --keep ]] && KEEP="${4:-}"
if [[ -z "$SRC" || -z "$DEST" ]] || ! [[ "$KEEP" =~ ^[1-9][0-9]{0,7}$ ]]; then
  echo "usage: offhost-pull.sh <source> <dest-dir> [--keep N]" >&2; exit 2
fi
[[ "$DEST" == /* ]] || { echo "offhost-pull: <dest-dir> must be an absolute path" >&2; exit 2; }
while [[ "$DEST" == ?*/ ]]; do DEST=${DEST%/}; done   # the volume's lock and record lie beside the directory: <dest>.lock, never <dest>/.lock
[[ -d "$DEST" ]] || { echo "offhost-pull: $DEST is not an existing directory (a missing mount must fail, not be created)" >&2; exit 1; }
SRC="${SRC%/}/"
log() { printf '%s offhost-pull: %s\n' "$(date -u +%FT%TZ)" "$*"; }
log "pull $SRC -> $DEST keep=$KEEP"
# Two locks. The one beside the directory stays the same file while the volume is mounted or unmounted (pull-volume.sh holds it through a whole
# transition); the one of the directory itself also keeps out a version of this script that does not know the first.
exec 9< "$DEST.lock" || { log "ALERT: $DEST.lock is missing: no volume was made for this directory (bounded-pull.md); nothing was transferred"; exit 1; }
flock -n 9 || { log "ALERT: destination lock unavailable"; exit 1; }
exec 8<"$DEST" || exit 1
flock -n 8 || { log "ALERT: destination lock unavailable"; exit 1; }

# Receipt (R6 r10, Astra case 1): what THIS run received, as opposed to what the directory already held. rsync itemises every
# file it transfers (--out-format, one line per transfer: flags, file size, bytes rsync moved for it, name); --ignore-existing
# skips, silently, every file already present, so a dump placed here before the run is never itemised. A dump counts as
# RECEIVED by this run only when (1) rsync itemised it as a file created here (">f+++++++++"), (2) rsync moved at least the
# file's size for it (a resume from an earlier partial copy moves less and is not a receipt), and (3) this run then verified
# it below. Only then does this script print "RECEIVED <dump> sha256=<hash> bytes=<moved> size=<size>". A dump verified for
# the first time without being received (it was already here) prints the ordinary "verified" line and no RECEIVED line.
# Retention, the retry of a dump whose sidecar arrives later and quarantine are unchanged; the receipt is evidence only.
# r10 round 2 (independent review F5, F6): (4) the dump was ABSENT here before rsync started, both as a file and as a partial
# under .rsync-partial (a resumed transfer is not a receipt), and --whole-file sends every byte (no delta against any basis);
# (5) the machine-readable receipt goes to file descriptor 3 when the caller opened it ("RECEIVED <dump> sha256=<h> bytes=<b>
# size=<s>", one per line), and rsync and ssh run with fd 3 closed, so text the SOURCE side prints (ssh stderr, rsync messages)
# can reach stdout/stderr but never fd 3. The stdout line stays for the log; callers must parse fd 3, never stdout.
# Limits (AFLDB-ISSUE-352). The source decides what it offers; this machine decides what it takes. All of them are failures (exit 1).
# The hard one is a filesystem of its own for <dest-dir> (bounded-pull.md): the kernel then refuses the write that would exceed it, whatever this
# script or another program does, and nothing outside it can fill up. This script refuses to start without it. Size alone does not show that: an
# ordinary directory on some small disk would pass. So <dest-dir> must itself be a mount point, and its filesystem the one that pull-volume.sh recorded
# beside the directory (<dest-dir>.volume); and no rollback may be unfinished (<dest-dir>.transition):
#   AFLDB_OFFHOST_FS_MIB       the largest total size of the filesystem that holds <dest-dir>. Without the mount <dest-dir> is an ordinary directory
#                              on a far larger disk, so a missing mount is refused too and no copy goes to the wrong place.
# The others stop earlier and say why:
#   AFLDB_OFFHOST_MAX_MIB      one file. rsync skips larger ones, which is reported below; a file that grows beyond its announced size meets the
#                              kernel's file size limit.
#   AFLDB_OFFHOST_TOTAL_MIB    everything in <dest-dir>, quarantine and partial files included.
#   AFLDB_OFFHOST_MAX_FILES    the number of files and directories in there: empty files take no space and still use up the filesystem.
#   AFLDB_OFFHOST_RESERVE_MIB  free space that stays on this filesystem, for markers, logs of a retention hold and an operator's own work.
# Allow 16 MiB above the reserve for two seconds of payload at 8 MiB/s. Check before, during and after transfer. Slow scans or other writers can exceed
# this margin; the size of the filesystem still holds.
MAX_MIB="${AFLDB_OFFHOST_MAX_MIB:-300}"; TOTAL_MIB="${AFLDB_OFFHOST_TOTAL_MIB:-20480}"; RESERVE_MIB="${AFLDB_OFFHOST_RESERVE_MIB:-1024}"
MAX_FILES="${AFLDB_OFFHOST_MAX_FILES:-5000}"; FS_MIB="${AFLDB_OFFHOST_FS_MIB:-24576}"
SECONDS_LIMIT="${AFLDB_OFFHOST_SECONDS:-1500}"; MAX_NEW="${AFLDB_OFFHOST_MAX_NEW:-3}"   # MAX_NEW: new dumps before a retention hold, see "Retention" below
for v in "$MAX_MIB" "$TOTAL_MIB" "$RESERVE_MIB" "$MAX_FILES" "$SECONDS_LIMIT" "$FS_MIB" "$MAX_NEW"; do
  [[ "$v" =~ ^[1-9][0-9]{0,7}$ ]] || { echo "offhost-pull: a limit is not a whole number of at least 1" >&2; exit 2; }
done
bounded_fs() { # true when <dest-dir> lies on a filesystem of at most FS_MIB in total; false when it is larger or cannot be told
  local bsize blocks
  read -r bsize blocks < <(stat -f -c '%S %b' -- "$DEST" 2> /dev/null) || return 1
  [[ "$bsize" =~ ^[1-9][0-9]*$ && "$blocks" =~ ^[1-9][0-9]*$ ]] && (( bsize * blocks <= FS_MIB * 1048576 ))
}
own_volume() { # true when <dest-dir> is the mount point of the recorded filesystem; otherwise says why
  local want
  if [[ -e "$DEST.transition" || -L "$DEST.transition" ]]; then log "ALERT: a rollback of the volume is not finished ($DEST.transition); nothing was transferred, no copy was changed"; return 1; fi
  if ! mountpoint -q -- "$DEST"; then log "ALERT: $DEST is not a mount point (is it mounted?); nothing was transferred, no copy was changed"; return 1; fi
  want=$([[ -f "$DEST.volume" && ! -L "$DEST.volume" ]] && sed -n 's/^fsid=//p' -- "$DEST.volume" 2> /dev/null)
  if ! [[ "$want" =~ ^[0-9a-f]+$ ]] || [[ "$(stat -f -c %i -- "$DEST" 2> /dev/null)" != "$want" ]]; then
    log "ALERT: the filesystem mounted on $DEST is not the one recorded in $DEST.volume; nothing was transferred, no copy was changed"; return 1; fi
}
own_volume || exit 1
if ! bounded_fs; then
  log "ALERT: $DEST is not on a filesystem of its own of at most AFLDB_OFFHOST_FS_MIB=$FS_MIB MiB (is it mounted?); nothing was transferred, no copy was changed"
  exit 1
fi
chmod 700 "$DEST" || exit 1
over_limit() { # KiB that must still fit; true when they do not, or when it cannot be told
  local used free files
  used=$(du -sk -- "$DEST" 2> /dev/null | cut -f1) || return 0; free=$(df -Pk -- "$DEST" 2> /dev/null | awk 'NR == 2 { print $4 }') || return 0
  files=$(find "$DEST" -printf x 2> /dev/null | wc -c) || return 0
  [[ "$used" =~ ^[0-9]+$ && "$free" =~ ^[0-9]+$ && "$files" =~ ^[0-9]+$ ]] || return 0
  (( files > MAX_FILES || used + $1 > TOTAL_MIB * 1024 || free < RESERVE_MIB * 1024 + $1 ))
}
# Use a private directory on the same filesystem. A hard stop may leave
# temporary files. Only the next exclusive holder can reclaim them.
stage="$DEST/.pull-stage"
if [[ -e "$stage" || -L "$stage" ]]; then
  [[ -d "$stage" && ! -L "$stage" && -O "$stage" ]] || exit 1
  find "$stage" -maxdepth 1 -type f -delete || exit 1
  rmdir "$stage" || exit 1
fi
# C8 r11 (review R10-01): what earlier runs left is put in order before any marker is trusted and before a dump of the same name can arrive.
bad=0 checked=0 pending=0
HOLD="$DEST/.retention-hold" BATCHF="$DEST/.retention-batch" new_hold=0 held=0 markers=0
declare -A OWN=()
own_names() { # C8 r13 (review R12-01): sets OWN to the names in <dest-dir> that begin with a dot, and markers to the number of verified dumps. 1 = not known: a read failed, or find and the shell saw different names
  local out x n=0
  OWN=() markers=0
  out=$(find "$DEST" -mindepth 1 -maxdepth 1 -name '.*' -printf '%f\n' && echo /end) || return 1
  [[ "$out" == /end || "$out" == *$'\n/end' ]] || return 1
  while IFS= read -r x; do
    [[ "$x" != /end ]] || break
    [[ -e "$DEST/$x" || -L "$DEST/$x" ]] || return 1
    OWN["$x"]=1; [[ "$x" != .verified-*.dump ]] || markers=$((markers + 1))
  done <<< "$out"
  for x in "$DEST"/.*; do
    x="${x##*/}"; [[ "$x" != . && "$x" != .. ]] || continue
    [[ -e "$DEST/$x" || -L "$DEST/$x" ]] || continue   # the pattern itself: nothing matched
    [[ -n "${OWN["$x"]:-}" ]] || return 1
    n=$((n + 1))
  done
  (( n == ${#OWN[@]} ))
}
unknown() { log "ALERT: the markers and notes in $DEST cannot be read completely, so what earlier runs verified is not known; $1"; }
own_names || { unknown "nothing was transferred, nothing is deleted"; exit 1; }
[[ -z "${OWN[.retention-hold]:-}" ]] || held=1
finish_removal() { # DUMP: its marker is gone already, durably. The note of the removal goes last. Only a plain dump name, never a path
  [[ "$1" =~ ^[A-Za-z0-9_]+-[0-9]{8}-[0-9]{6}\.dump$ ]] || return 1
  rm -f -- "$DEST/$1" "$DEST/$1.sha256" && sync -- "$DEST" && rm -f -- "$DEST/.removing-$1"
}
for m in "$DEST"/.removing-*; do
  [[ -e "$m" || -L "$m" ]] || continue
  b="${m##*/.removing-}"
  if [[ -e "$DEST/.verified-$b" ]]; then   # this script never leaves both: the copy was verified again since (an earlier version of the script, or a rollback of the volume)
    rm -f -- "$m" || exit 1; log "an earlier removal of $b was not finished, and the copy has a marker again: kept"
  elif (( held )); then log "an earlier removal of $b is not finished; the retention hold is in force, nothing is deleted"
  else finish_removal "$b" || { log "ALERT: the earlier removal of $b could not be finished"; exit 1; }; log "retention: finished the interrupted removal of $b"; fi
done
for m in "$DEST"/.verified-*; do
  [[ -e "$m" || -L "$m" ]] || continue
  b="${m##*/.verified-}"
  if [[ -f "$DEST/$b" && ! -L "$DEST/$b" ]]; then continue; fi
  bad=$((bad + 1)); s=$(date -u +%Y%m%dT%H%M%SZ)
  mkdir -p "$DEST/quarantine" && mv -T -- "$m" "$DEST/quarantine/orphan-$s-verified-$b" && sync -- "$DEST" || { log "ALERT: the marker of the missing $b could not be set aside; nothing was transferred"; exit 1; }
  if [[ -e "$DEST/$b.sha256" ]]; then mv -T -- "$DEST/$b.sha256" "$DEST/quarantine/orphan-$s-$b.sha256" || exit 1; fi
  log "ALERT: $b is gone but its verification marker was there (a removal by an earlier version that was cut off, or a loss): the marker is set aside in quarantine, a new copy will be verified"
done
# C8 r12 (review R11-01): the count of new dumps belongs to the batch, not to one run. A run that failed or was cut off leaves its names in .retention-batch, and the next one counts on.
put_note() { # FILE: the input becomes the whole content of FILE, on the disk before this returns; a cut leaves the old content or the new one
  cat > "$BATCHF.new" && sync -- "$BATCHF.new" && mv -T -- "$BATCHF.new" "$1" && sync -- "$DEST"
}
hold_names() { # DUMP...: adds the names that the hold does not list yet
  local old x size LC_ALL=C; local -a add=()   # LC_ALL: an operator may have added words, and the comparison below counts bytes
  old=$(cat -- "$HOLD" && echo .) && size=$(stat -c %s -- "$HOLD") && old=${old%.} && [[ "$size" == "${#old}" ]] || return 1   # all of it (C8 r13, review R12-01): names that a short read left out would be gone from the hold
  while [[ "$old" == *$'\n' ]]; do old=${old%$'\n'}; done
  for x in "$@"; do grep -qxF -- "$x" <<< "$old" || add+=("$x"); done
  (( ${#add[@]} == 0 )) || printf '%s\n' "$old" "${add[@]}" | put_note "$HOLD"
}
admit() { # DUMP: called BEFORE its marker is made, so that no marker above the limit ever exists without the hold. 1 = the note could not be written: no marker then
  if (( held || new_hold )); then hold_names "$1"; return; fi
  (( prior > 0 )) || return 0   # the first (seeding) pull may verify many: there is no earlier copy to protect
  batch+=("$1"); printf '%s\n' "${batch[@]}" | put_note "$BATCHF" || return 1
  (( ${#batch[@]} > MAX_NEW )) || return 0
  printf '%s\n' "retention hold set $(date -u +%FT%TZ): more than $MAX_NEW new dumps were verified since the last pull that ended in order" \
    'remove this file only after deciding what the batch below is; until then no copy is deleted' "${batch[@]}" | put_note "$HOLD" || return 1
  new_hold=1; log "ALERT: more than $MAX_NEW new dumps: $HOLD is written, nothing will be deleted"; rm -f -- "$BATCHF"
}
batch=()
earlier_batch() { # C8 r13 (review R12-01): sets batch to the dumps of .retention-batch that have a marker. 1 = the note is not completely what put_note writes: whole lines, each the name of a dump
  local names size b IFS=$'\n'; local -A seen=()
  names=$(cat -- "$BATCHF") && size=$(stat -c %s -- "$BATCHF") && [[ -n "$names" && "$size" == "$((${#names} + 1))" ]] || return 1   # all of it, and the last line has its end
  set -f
  for b in $names; do
    [[ "$b" =~ ^[A-Za-z0-9_]*-[0-9]{8}-[0-9]{6}\.dump$ ]] || { set +f; return 1; }
    [[ -z "${seen["$b"]:-}" ]] || continue
    seen["$b"]=1; [[ -z "${OWN[".verified-$b"]:-}" ]] || batch+=("$b")   # without a marker it was not verified, or is gone again
  done; set +f
}
rm -f -- "$BATCHF.new" || exit 1
own_names || { unknown "nothing was transferred, nothing is deleted"; exit 1; }   # again: the two loops above may have changed it
prior=$markers
if [[ -n "${OWN[.retention-batch]:-}" ]]; then
  earlier_batch || { log "ALERT: $BATCHF cannot be read completely, or holds what no pull writes: what earlier runs verified is not known; nothing was transferred, nothing is deleted"; exit 1; }
  if (( held )); then   # cut off between the hold and the removal of the note
    { (( ${#batch[@]} == 0 )) || hold_names "${batch[@]}"; } && rm -f -- "$BATCHF" || { log "ALERT: $HOLD could not be completed; nothing was transferred"; exit 1; }
    batch=()
  else log "the last pull did not end in order: ${#batch[@]} dump(s) that earlier runs verified still count as new"; fi
fi
carried=${#batch[@]}
if over_limit $((MAX_MIB * 1024 + 16384)); then
  log "ALERT: no room for one more dump of $MAX_MIB MiB within AFLDB_OFFHOST_TOTAL_MIB=$TOTAL_MIB, AFLDB_OFFHOST_MAX_FILES=$MAX_FILES and AFLDB_OFFHOST_RESERVE_MIB=$RESERVE_MIB; nothing was transferred"
  exit 1
fi
bounded() { # the command under the limits; 99 when they ended it. It runs in $( ), a process of its own: it ends with this script, and rsync with it.
  ( trap '' XFSZ; ulimit -f $((MAX_MIB * 1024)); exec setpriv --pdeathsig TERM "$@" 8<&- 9<&- ) &
  local pid=$!
  trap 'kill "$pid" 2> /dev/null' EXIT
  trap 'exit 143' TERM INT HUP
  while kill -0 "$pid" 2> /dev/null; do
    kill -0 "$$" 2> /dev/null || exit 143
    if over_limit 16384; then kill "$pid" 2> /dev/null; wait "$pid"; trap - EXIT; return 99; fi
    sleep 0.5
  done
  wait "$pid"
  local result=$?
  trap - EXIT
  return "$result"
}
declare -A PRE=()
for f in "$DEST"/*.dump "$DEST"/.rsync-partial/*.dump; do [[ -e "$f" ]] && PRE[$(basename -- "$f")]=1; done
mkdir -m 700 "$stage" || exit 1
items=$(bounded timeout -k 15s "${SECONDS_LIMIT}s" rsync --temp-dir="$stage" -rt --bwlimit=8192 --no-links --no-devices --no-specials --whole-file --max-size="${MAX_MIB}m" --info=skip1 --ignore-existing --chmod=F600 --out-format='%i %l %b %n' \
  --exclude='/.*' --include='*.dump' --include='*.dump.sha256' --exclude='*' "$SRC" "$DEST/" 3>&-); rrc=$?
# F-B1 (c23b): rsync -a gives DEST the source root's mode (production's published directory is 0750), undoing the chmod above.
# QUALIFY-OFFHOST §3 requires 0700, so restore it here, before any exit, whether rsync succeeded or not.
chmod 700 "$DEST" || exit 1
declare -A RECV=()
while read -r iflags isize ibytes iname; do
  [[ -n "${iname:-}" && "$iflags" == '>'* ]] || continue   # files received; not directory attribute lines
  log "transferred $iname item=$iflags size=$isize bytes=$ibytes"
  if [[ "$iflags" == '>f+++++++++' && "$iname" == *.dump && "$iname" != */* && "$isize" =~ ^[1-9][0-9]*$ && "$ibytes" =~ ^[0-9]+$ ]] \
     && (( ibytes >= isize )); then
    if [[ -n "${PRE[$iname]:-}" ]]; then log "not a receipt: $iname (or a partial of it) was here before this run"
    else RECV[$iname]="$ibytes $isize"; fi
  fi
done <<< "$items"
if (( rrc == 0 )) && over_limit 0; then rrc=99; fi
[[ $rrc -ne 99 ]] || log "ALERT: the transfer was ended at the limit for space or files (AFLDB_OFFHOST_TOTAL_MIB, AFLDB_OFFHOST_MAX_FILES, AFLDB_OFFHOST_RESERVE_MIB)"
too_large=$(grep -c ' is over max-size$' <<< "$items")
rmdir "$stage" || { log "ALERT: interrupted staging files remain"; exit 1; }
[[ $rrc -eq 0 ]] || { log "rsync failed (exit $rrc); no receipt is issued for any file of this run"; exit 1; }

mkdir -p "$DEST/quarantine"
if (( too_large > 0 )); then
  bad=$((bad + 1)); log "ALERT: $too_large file(s) larger than AFLDB_OFFHOST_MAX_MIB=$MAX_MIB were NOT taken: find out why they grew"
fi
# Dump names carry the SOURCE host's local wall-clock time (backup.sh: STAMP="$(date +%Y%m%d-%H%M%S)", production runs in
# Australia/Melbourne), not UTC. They are read in that zone (AFLDB-ISSUE-352, found at the first A2 pull on 2026-11-22:
# reading them as UTC put every dump about 11 h in the future and quarantined it). AFLDB_OFFHOST_TEST_NOW is a test-only
# clock override (epoch seconds); the daily wrapper never sets it.
STAMP_TZ="${AFLDB_OFFHOST_STAMP_TZ:-Australia/Melbourne}"
now="${AFLDB_OFFHOST_TEST_NOW:-$(date -u +%s)}"
[[ "$now" =~ ^[0-9]+$ ]] || { echo "offhost-pull: AFLDB_OFFHOST_TEST_NOW must be epoch seconds" >&2; exit 2; }
# stamp_to_epoch "YYYYMMDD HH:MM:SS": print the EARLIEST UTC instant at which that was the wall-clock time in $STAMP_TZ.
# A repeated local hour (daylight saving ends) has two valid instants: the earliest is used, so a genuine dump from either
# pass is never rejected as future-dated (the only slack this gives is the one repeated hour). A local time that never
# existed (daylight saving starts) and an unparseable stamp both fail.
stamp_to_epoch() {
  local s="$1" naive o z sign hh mm off e back best=""
  naive=$(date -u -d "$s" +%s 2> /dev/null) || return 1
  for o in -86400 0 86400; do
    z=$(TZ="$STAMP_TZ" date -d "@$((naive + o))" +%z 2> /dev/null) || return 1
    [[ "$z" =~ ^([+-])([0-9]{2})([0-9]{2})$ ]] || return 1
    sign="${BASH_REMATCH[1]}"; hh="${BASH_REMATCH[2]}"; mm="${BASH_REMATCH[3]}"
    off=$(( 10#$hh * 3600 + 10#$mm * 60 )); [[ "$sign" == - ]] && off=$((-off))
    e=$((naive - off))
    back=$(TZ="$STAMP_TZ" date -d "@$e" '+%Y%m%d %H:%M:%S' 2> /dev/null) || continue
    if [[ "$back" == "$s" ]] && { [[ -z "$best" ]] || (( e < best )); }; then best="$e"; fi
  done
  [[ -n "$best" ]] || return 1
  printf '%s\n' "$best"
}
quarantine() { # basename reason
  bad=$((bad + 1)); log "FAILED verification ($2), quarantined: $1"
  mv -- "$DEST/$1" "$DEST/quarantine/$1"; mv -- "$DEST/$1.sha256" "$DEST/quarantine/$1.sha256" 2> /dev/null || true
}
for dump in "$DEST"/*.dump; do
  [[ -e "$dump" ]] || continue
  b="$(basename "$dump")"
  if [[ -e "$DEST/.verified-$b" || -e "$DEST/.removing-$b" ]]; then continue; fi   # .removing-: under a retention hold only
  if [[ ! -f "$DEST/$b.sha256" ]]; then pending=$((pending + 1)); log "pending (no sidecar yet): $b"; continue; fi
  # Names are chosen by the source (review A-03): only <db>-YYYYMMDD-HHMMSS.dump, and never stamped in the future by
  # this machine's clock (one hour of skew allowed). The stamp is the source's local time ($STAMP_TZ), see above.
  stamp=$(printf '%s' "$b" | sed -n 's/^[A-Za-z0-9_]*-\([0-9]\{8\}\)-\([0-9]\{2\}\)\([0-9]\{2\}\)\([0-9]\{2\}\)\.dump$/\1 \2:\3:\4/p')
  if [[ -z "$stamp" ]]; then quarantine "$b" "unexpected name"; continue; fi
  stamp_epoch=$(stamp_to_epoch "$stamp") || { quarantine "$b" "unparseable stamp or not a $STAMP_TZ local time"; continue; }
  if (( stamp_epoch > now + 3600 )); then quarantine "$b" "stamped in the future"; continue; fi
  # The sidecar must be exactly one line naming THIS dump, and the dump's own hash must equal it: sha256sum -c alone
  # checks whatever file the source-supplied sidecar names.
  expected=$(awk 'NR == 1 { print $1 }' "$DEST/$b.sha256")
  named=$(awk 'NR == 1 { sub(/^\*/, "", $2); print $2 }' "$DEST/$b.sha256")
  if [[ "$(wc -l < "$DEST/$b.sha256")" -ne 1 || "$named" != "$b" || ! "$expected" =~ ^[0-9a-f]{64}$ ]]; then
    quarantine "$b" "sidecar does not name this dump"; continue
  fi
  actual=$(sha256sum < "$dump" | cut -d' ' -f1)
  if [[ "$actual" == "$expected" ]] && pg_restore --list "$dump" > /dev/null 2>&1; then
    sync -- "$dump" "$DEST/$b.sha256" "$DEST" || { log "ALERT: $b could not be written to the disk; no marker was made"; exit 1; }   # first the bytes, then the marker
    admit "$b" || { log "ALERT: the note of the new dump $b could not be written ($BATCHF or $HOLD); no marker was made, nothing is deleted"; exit 1; }
    : > "$DEST/.verified-$b" || { log "ALERT: verification marker failed"; exit 1; }; checked=$((checked + 1)); log "verified $b"
    if [[ -n "${RECV[$b]:-}" ]]; then
      read -r rb rs <<< "${RECV[$b]}"; log "RECEIVED $b sha256=$actual bytes=$rb size=$rs"
      { printf 'RECEIVED %s sha256=%s bytes=%s size=%s\n' "$b" "$actual" "$rb" "$rs" >&3; } 2> /dev/null || true
    fi
  else
    quarantine "$b" "hash or archive check"
  fi
done

# Retention (review A-03): only VERIFIED dumps count and only they are pruned, ordered by when THIS machine verified
# them (the marker's mtime, this machine's clock), never by the source-chosen name. A run that verifies more new dumps
# than a healthy source produces (one a day; AFLDB_OFFHOST_MAX_NEW, default 3) prunes nothing and fails, so a flood of
# valid-looking dumps from a compromised source cannot evict the genuine copies in one pull. Residual: a source that
# adds one dump a day for KEEP days is indistinguishable from normal operation; the off-host alert covers that.
#
# The alert is DURABLE (AFLDB-ISSUE-352 closeout): a skip that lasted one run let the next, unchanged pull count zero
# new dumps and prune the very copies the alert had protected. So there is <dest-dir>/.retention-hold, and while that
# file exists every run deletes nothing and exits 1. Only an operator ends it, after deciding what the batch listed in
# the file is (quarantine the unwanted dumps by hand, then `rm <dest-dir>/.retention-hold`); the next run then applies
# normal retention. C8 r12 (review R11-01): the hold is written by `admit` above, before the first marker that exceeds
# the limit, whatever becomes of the run afterwards; here it is only reported.
if (( new_hold )); then
  if (( carried )); then log "ALERT: $((carried + checked)) new dumps verified since the last pull that ended in order, $checked of them in this run (limit $MAX_NEW); retention hold set, nothing deleted"
  else log "ALERT: $checked new dumps verified in one run (limit $MAX_NEW); retention hold set, nothing deleted"; fi
fi
if (( bad || pending )); then log "ALERT: incomplete batch, retention suspended"; exit 1; fi
if (( new_hold )); then bad=$((bad + 1))
elif ! own_names; then unknown "nothing is deleted"; bad=$((bad + 1))
elif (( held )) || [[ -n "${OWN[.retention-hold]:-}" ]]; then
  log "ALERT: retention hold in force ($HOLD); nothing deleted until an operator reviews and removes it"
  bad=$((bad + 1))
elif [[ -n "${OWN[.retention-batch]:-}" ]] && ! { rm -f -- "$BATCHF" && sync -- "$DEST"; }; then   # this run ended in order and within the limit: the batch is closed, and only then is anything deleted
  log "ALERT: $BATCHF could not be removed; nothing deleted"; bad=$((bad + 1))
elif (( markers > KEEP )); then
  mapfile -t list < <(ls -1t -- "$DEST"/.verified-*.dump 2> /dev/null)
  if (( ${#list[@]} != markers )); then unknown "nothing is deleted"; bad=$((bad + 1)); list=(); fi   # an incomplete list (R12-01)
  for marker in "${list[@]:KEEP}"; do
    b="$(basename "$marker")"; b="${b#.verified-}"
    # One rename takes the marker away and notes the removal; it is on the disk before the dump goes (review R10-01).
    mv -T -- "$marker" "$DEST/.removing-$b" && sync -- "$DEST" && finish_removal "$b" || { log "ALERT: the removal of $b was not finished; the next run finishes it"; bad=$((bad + 1)); break; }
    log "retention: removed $b"
  done
fi

log "done: ${checked} newly verified, ${pending} pending, ${bad} failed; $(ls -1 "$DEST"/*.dump 2> /dev/null | wc -l) dump(s) held"
[[ $bad -eq 0 ]]
