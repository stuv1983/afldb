#!/usr/bin/env bash
# succ-negative-checks.sh (R6 r15 round 5, 30 Nov 2026; round 6: Astra's MED 2 at 59647fda; round 7: her MED at a0141fcc). The
# negative checks for succ-block-test.sh, Git Bash, workstation. Run it after a passing harness run <pass-RID>, with no other harness
# or r13 staging running. It writes its log to stdout only; the caller saves it (with noclobber).
# Tag reuse (round 6). Before it plants anything, it refuses to start if ANY evidence name this tag would produce already exists
# ($TAG-n2/-n3/-n4/-n5/-n5c/-n6-run.txt and $TAG-n6-run-moved.txt), so a reused tag cannot overwrite or delete saved evidence. By
# then it has only read this script and the harness, to print their sha256.
# What it plants, and how it ties each object to itself (round 7, Astra's MED at a0141fcc):
#  * Regular files (n2's file, n4's and n6's replacements, n5's markers, the watcher logs) are made by new_file: a noclobber open on
#    a kept descriptor, kept only if fstat on that descriptor reports a regular empty file with one link, before anything is written.
#    Bash refuses an existing regular file and opens an existing non-regular object without O_EXCL, so that result means this open
#    created the file; anything else is closed with nothing written and nothing removed. The identity is the descriptor's. (A FIFO
#    made at the name between the existence check and the open blocks the open; nothing is written to it.) d0 shows the check
#    refusing /dev/null, an existing non-regular object that a noclobber open does open.
#  * n3's FIFO (mkfifo) and n5's replacement directories (mkdir) are created exclusively, but their identity is a sample by name taken
#    after creation (README Residuals (a)): a same-user process that replaces the new object first is recorded in its place.
#  * Removal: a file only by 'rm -f' (never -r) after a matching sample; a directory this driver made only by 'rmdir' (empty only),
#    after its marker has been removed the same way. The one recursive removal is of the staging directory each n5 watcher moved
#    into the driver's private directory: the harness's block created its contents, not this driver, and only its top-level
#    identity, sampled by name after the move, is checked. The private directory goes last, by 'rmdir', after its watcher logs.
#  If a watcher fails, nothing it did not record is removed.
#   d0 open_kept /dev/null                        -> refused by the fstat check (character special file); nothing written
#   n1 reused RID (the passing run's)            -> STOP exit 2; that evidence file byte-identical; no tar, no private directory left
#   n2 a regular file already at the fixed tar   -> STOP exit 2; its content untouched; no evidence file; no private directory left
#   n3 a FIFO already at the fixed tar           -> STOP exit 2 at once (124 = hang); FIFO untouched; no evidence file
#   n4 the fixed tar replaced (watcher: once it is non-empty, rm it and create a new file there; that may be after git archive
#      has returned)                             -> STOP exit 2 by the post-write or the pre-c1 check; the replacement intact;
#                                                   no staging directory left
#   n5 a staging directory replaced while its block runs (Astra's MED at 148e79b8: the window before round 4's first identity read).
#      Watcher: the first new /tmp/afldb-r1-succ.?????? directory that has its 'x' subdirectory (so the block has run its archive and
#      mkdir, after the recorder's sample) is moved into this driver's private directory and a new directory with an 'intruder'
#      marker is made at its name                -> exit 1 (FAIL, the directory fails the identity check); the replacement intact
#   n5c the same watcher against the ROUND 4 harness <r4-harness> (optional; a temporary copy of the harness at 8e367156 that the
#      caller places beside this script and removes afterwards) -> expected to show the defect: the replacement removed
#   n6 the evidence file replaced mid-run (watcher: once it holds the v1 SCENARIO line, add the name $TAG-n6-run-moved.txt with
#      ln -T, remove the harness's name, and create a new file there)
#                                                -> exit 1 (FAIL, evidence not bound); the replacement intact; the moved name holds
#                                                   the run's own lines, the FAIL verdict last
# Usage: bash succ-negative-checks.sh <pin-rev> <r14-rev> <r13-rev> <pass-RID> <tag> [<r4-harness>]
set -uo pipefail; export LC_ALL=C
PIN=${1:?pin-rev}; R14=${2:?r14-rev}; R13=${3:?r13-rev}; PRID=${4:?pass-RID}; TAG=${5:?tag}; H4=${6-}
[[ $TAG =~ ^[A-Za-z0-9-]{1,16}$ ]] || { echo "STOP bad tag"; exit 2; }
HERE=$(cd "$(dirname "$0")" && pwd); H=$HERE/succ-block-test.sh
EV=$(cd "$HERE/.." && pwd)/evidence/succ
FIXED=/tmp/afldb-r1-succ.tar
MOVED=$EV/$TAG-n6-run-moved.txt
sha() { sha256sum < "$1" | cut -c1-64; }
ident() { stat -c '%d:%i' -- "$1" 2> /dev/null; }        # PATH -> device:inode of the object now at PATH (a sample by name)
fd_ident() { stat -c '%d:%i' - <&"$1" 2> /dev/null; }    # FD -> device:inode of the object the descriptor refers to (fstat)
fd_type() { stat -c '%F' - <&"$1" 2> /dev/null; }        # FD -> its file type (fstat)
fd_links() { stat -c '%h' - <&"$1" 2> /dev/null; }       # FD -> its link count (fstat)
hv() { bash "$H" "$PIN" "$R14" "$R13" "$1"; }
nstage() { local n=0 d; for d in /tmp/afldb-r1-succ.??????; do [ -d "$d" ] && n=$((n+1)); done; echo "$n"; }
npriv() { local n=0 d; for d in /tmp/afldb-r15h.??????; do [ -d "$d" ] && n=$((n+1)); done; echo "$n"; }
evstate() { [ -e "$EV/$1-run.txt" ] && echo "PRESENT" || echo absent; }
open_kept() { # PATH: noclobber open on a kept descriptor (NF_FD, identity NF_ID), kept only if fstat reports a regular empty file
              # with one link, before anything is written; otherwise it is closed (nothing written) and NF_SEEN says what it was
  NF_FD=; NF_ID=; NF_SEEN=
  { set -C; exec {NF_FD}> "$1"; } 2> /dev/null || { set +C; NF_FD=; NF_SEEN="the open failed"; return 1; }
  set +C
  NF_SEEN="$(fd_type "$NF_FD"), links $(fd_links "$NF_FD")"
  if [ "$NF_SEEN" = "regular empty file, links 1" ] && NF_ID=$(fd_ident "$NF_FD") && [ -n "$NF_ID" ]; then return 0; fi
  exec {NF_FD}>&-; NF_FD=; NF_ID=; return 1
}
new_file() { # PATH: refuse an occupied name (any type, dangling links included), then open_kept
  if [ -e "$1" ] || [ -L "$1" ]; then NF_FD=; NF_ID=; NF_SEEN="the name is occupied"; return 1; fi
  open_kept "$1"
}
rm_file() { # PATH ID: rm -f (never -r) only a non-directory, non-link object that still has the identity recorded at its creation
  if [ -n "$2" ] && [ ! -L "$1" ] && [ ! -d "$1" ] && [ "$(ident "$1")" = "$2" ] && rm -f -- "$1"; then echo yes; else echo "NO (absent, not the recorded object, or rm failed)"; fi
}
rm_dir() { # PATH ID: rmdir (empty only) a directory, not a link, that still has the recorded identity
  if [ -n "$2" ] && [ ! -L "$1" ] && [ -d "$1" ] && [ "$(ident "$1")" = "$2" ] && rmdir -- "$1"; then echo yes; else echo "NO (absent, not the recorded directory, not empty, or rmdir failed)"; fi
}
rm_moved() { # PATH ID: rm -rf a staging directory a watcher moved into the private directory; top-level identity only (see header)
  if [ -n "$2" ] && [ ! -L "$1" ] && [ -d "$1" ] && [ "$(ident "$1")" = "$2" ] && rm -rf -- "$1"; then echo yes; else echo "NO (absent, not the recorded directory, or rm failed)"; fi
}
owned() { sed -n "s/^OWNED $1 //p" "$2" 2> /dev/null | tail -n 1; }   # LABEL LOG -> the identity a watcher recorded at creation
LOGS=(); LOG_IDS=()
log_open() { # PATH: create a watcher log with new_file (its descriptor stays in NF_FD for the caller), or STOP
  new_file "$1" || { echo "STOP could not create the watcher log $1 as a new regular file ($NF_SEEN): nothing written to it; the driver private directory $DP is left in place"; exit 2; }
  LOGS+=("$1"); LOG_IDS+=("$NF_ID")
}

echo "== r15 round 7 negative checks $TAG $(date -u +%FT%TZ); harness $(sha "$H"); driver $(sha "$0"); pin-rev $PIN"
echo "== command for each: bash succ/succ-block-test.sh $PIN $R14 $R13 <RID>"
for s in n2 n3 n4 n5 n5c n6; do
  [ -e "$EV/$TAG-$s-run.txt" ] || [ -L "$EV/$TAG-$s-run.txt" ] && { echo "STOP $EV/$TAG-$s-run.txt exists: use a new tag (no evidence file opened, moved or removed; nothing planted)"; exit 2; }
done
[ -e "$MOVED" ] || [ -L "$MOVED" ] && { echo "STOP $MOVED exists: use a new tag (no evidence file opened, moved or removed; nothing planted)"; exit 2; }
[ -e "$FIXED" ] || [ -L "$FIXED" ] && { echo "STOP $FIXED exists before the checks"; exit 2; }
if open_kept /dev/null; then exec {NF_FD}>&-; echo "STOP d0: open_kept accepted /dev/null as a new regular file"; exit 2; fi
echo "== d0 open_kept /dev/null (exists, not a regular file; a noclobber open opens it): refused, fstat saw '$NF_SEEN'; nothing written"
DP=$(mktemp -d /tmp/afldb-r16n.XXXXXX) || { echo "STOP could not create the driver's private directory"; exit 2; }
DP_ID=$(ident "$DP")
echo "== before: staging directories $(nstage), private directories $(npriv); driver private directory $DP (identity $DP_ID, sampled by name after mktemp)"

f=$EV/$PRID-run.txt; s=$(sha "$f")
echo "== n1 reused RID $PRID: evidence sha256 before $s"
hv "$PRID"; echo "   caller exit $?"
echo "   evidence sha256 after $(sha "$f"); tar $([ -e "$FIXED" ] && echo PRESENT || echo absent); private directories $(npriv)"

new_file "$FIXED" || { echo "STOP could not create $FIXED as a new regular file for n2 ($NF_SEEN): nothing written or removed; the driver private directory $DP is left in place"; exit 2; }
N2=$NF_FD; N2_ID=$NF_ID; printf operator-tar >&"$N2"; exec {N2}>&-
echo "== n2 a regular file already at $FIXED (created by this check, identity $N2_ID from its descriptor)"
hv "$TAG-n2"; echo "   caller exit $?"
echo "   $FIXED content now: $(cat "$FIXED"); evidence $TAG-n2-run.txt $(evstate "$TAG-n2"); private directories $(npriv)"
echo "   this check removed its file: $(rm_file "$FIXED" "$N2_ID")"

mkfifo -- "$FIXED" || { echo "STOP mkfifo failed; the driver private directory $DP is left in place"; exit 2; }
N3_ID=$(ident "$FIXED")
echo "== n3 a FIFO already at $FIXED (made by this check with mkfifo; identity $N3_ID, sampled by name after mkfifo)"
timeout 60 bash "$H" "$PIN" "$R14" "$R13" "$TAG-n3"; echo "   caller exit $? (124 would mean a hang)"
echo "   FIFO still present: $([ -p "$FIXED" ] && echo yes || echo NO); evidence $TAG-n3-run.txt $(evstate "$TAG-n3"); private directories $(npriv)"
echo "   this check removed its FIFO: $([ -p "$FIXED" ] && rm_file "$FIXED" "$N3_ID" || echo "NO (not a FIFO now)")"

echo "== n4 the fixed tar replaced (watcher made by this check); RID $TAG-n4"
W4=$DP/w4.log; log_open "$W4"; W4FD=$NF_FD
( for i in $(seq 1 12000); do
    if [ -s "$FIXED" ]; then
      rm -f -- "$FIXED" || { echo "   watcher: rm failed"; exit 1; }
      new_file "$FIXED" || { echo "   watcher: could not create the replacement as a new regular file ($NF_SEEN): nothing written"; exit 1; }
      printf intruder >&"$NF_FD"; exec {NF_FD}>&-
      echo "OWNED n4 $NF_ID"; echo "   watcher: saw a non-empty tar at poll $i, removed the name and created a new file there (identity $NF_ID from its descriptor)"; exit 0
    fi
    sleep 0.01
  done; echo "   watcher: the tar never became non-empty" ) >&"$W4FD" &
W=$!; exec {W4FD}>&-
hv "$TAG-n4"; echo "   caller exit $?"; wait "$W"; grep -v '^OWNED ' "$W4"
N4_ID=$(owned n4 "$W4")
echo "   $FIXED now: $([ -e "$FIXED" ] && echo "present, identity $(ident "$FIXED"), content '$(cat "$FIXED")'" || echo absent); staging directories $(nstage); private directories $(npriv)"
echo "== end n4: this check removed the watcher's file: $(rm_file "$FIXED" "$N4_ID")"

dir_watcher() { # LABEL: replace the first new staging directory that has x; write MOVED, OWNED and MARKER lines to stdout
  local i d id before=" " aside=$DP/$1-aside
  for d in /tmp/afldb-r1-succ.??????; do [ -d "$d" ] && before+="$d "; done
  for i in $(seq 1 12000); do
    for d in /tmp/afldb-r1-succ.??????; do
      [ -d "$d/x" ] || continue; case $before in *" $d "*) continue;; esac
      [ -e "$aside" ] || [ -L "$aside" ] && { echo "   watcher: $aside occupied"; return 1; }
      for j in $(seq 1 6000); do mv -T -- "$d" "$aside" 2> /dev/null && break; sleep 0.01; done
      [ -d "$aside" ] || { echo "   watcher: could not move $d aside"; return 1; }
      echo "MOVED $1 $aside $(ident "$aside")"
      mkdir -- "$d" || { echo "   watcher: could not make the replacement (name occupied)"; return 1; }
      id=$(ident "$d"); echo "OWNED $1 $d $id"
      if new_file "$d/marker"; then printf 'intruder\n' >&"$NF_FD"; exec {NF_FD}>&-; echo "MARKER $1 $NF_ID"
      else echo "   watcher: the marker was not created as a new regular file ($NF_SEEN): nothing written"; fi
      echo "   watcher: after poll $i moved $d into the driver's private directory (identity $(ident "$aside")) and made a replacement there (identity $id, sampled by name after mkdir; marker 'intruder')"
      return 0
    done
    sleep 0.01
  done
  echo "   watcher: no new staging directory with an x subdirectory"; return 1
}
n5() { # LABEL TITLE HARNESS RID
  local wl=$DP/$1.log d id mid a aid W WF
  echo "== $2: a staging directory replaced while its block runs (watcher made by this check); RID $4"
  log_open "$wl"; WF=$NF_FD
  dir_watcher "$1" >&"$WF" & W=$!; exec {WF}>&-
  bash "$3" "$PIN" "$R14" "$R13" "$4"; echo "   caller exit $?"; wait "$W"
  grep -v -e '^OWNED ' -e '^MOVED ' -e '^MARKER ' "$wl"
  read -r d id < <(sed -n "s/^OWNED $1 //p" "$wl")
  read -r a aid < <(sed -n "s/^MOVED $1 //p" "$wl")
  mid=$(sed -n "s/^MARKER $1 //p" "$wl")
  if [ -n "${d-}" ]; then
    echo "   replacement $d now: $([ -d "$d" ] && echo "present, identity $(ident "$d"), marker '$(cat "$d/marker" 2> /dev/null)'" || echo "GONE (removed by the harness)")"
    [ -d "$d" ] && echo "   this check removed its marker: $(rm_file "$d/marker" "${mid-}"); its replacement directory (rmdir): $(rm_dir "$d" "$id")"
  fi
  [ -n "${a-}" ] && echo "   the staging directory its watcher moved aside, $a, removed (rm -rf, top-level identity only): $(rm_moved "$a" "${aid-}")"
  echo "   after: staging directories $(nstage); private directories $(npriv); $FIXED $([ -e "$FIXED" ] && echo PRESENT || echo absent)"
}
n5 n5 n5 "$H" "$TAG-n5"
if [ -n "$H4" ]; then n5 n5c "n5c CONTRAST (round 4 harness $(sha "$H4"))" "$H4" "$TAG-n5c"; fi

echo "== n6 the evidence file replaced mid-run (watcher made by this check); RID $TAG-n6"
o=$EV/$TAG-n6-run.txt; W6=$DP/w6.log; log_open "$W6"; W6FD=$NF_FD
( for i in $(seq 1 12000); do
    if grep -q '^SCENARIO v1-valid ' "$o" 2> /dev/null; then
      ln -T -- "$o" "$MOVED" 2> /dev/null || { echo "   watcher: could not add $TAG-n6-run-moved.txt (occupied or link failed): nothing changed"; exit 1; }
      rm -f -- "$o" || { echo "   watcher: could not remove the harness's name"; exit 1; }
      new_file "$o" || { echo "   watcher: could not create the replacement as a new regular file ($NF_SEEN): nothing written"; exit 1; }
      printf 'intruder\n' >&"$NF_FD"; exec {NF_FD}>&-
      echo "OWNED n6 $NF_ID"; echo "   watcher: after poll $i added $TAG-n6-run-moved.txt (ln -T), removed $TAG-n6-run.txt and created a new file there (identity $NF_ID from its descriptor)"; exit 0
    fi
    sleep 0.01
  done; echo "   watcher: the v1 line never appeared" ) >&"$W6FD" &
W=$!; exec {W6FD}>&-
hv "$TAG-n6"; echo "   caller exit $?"; wait "$W"; grep -v '^OWNED ' "$W6"
N6_ID=$(owned n6 "$W6")
echo "   $TAG-n6-run.txt now: '$(cat "$o" 2> /dev/null)'; moved name: $(wc -l < "$MOVED" 2> /dev/null) lines, last: $(tail -n 1 "$MOVED" 2> /dev/null)"
echo "   this check removed its replacement file: $(rm_file "$o" "$N6_ID")"
for k in "${!LOGS[@]}"; do echo "   watcher log ${LOGS[$k]##*/} removed: $(rm_file "${LOGS[$k]}" "${LOG_IDS[$k]}")"; done
echo "   driver private directory removed (rmdir, empty only): $(rm_dir "$DP" "$DP_ID")"
echo "== end: staging directories $(nstage); private directories $(npriv); $FIXED $([ -e "$FIXED" ] && echo PRESENT || echo absent)"
