#!/usr/bin/env bash
# succ-negative-checks.sh (R6 r15 round 5, 30 Nov 2026; round 6: Astra's MED 2 at 59647fda). The negative checks for
# succ-block-test.sh, Git Bash, workstation. Run it after a passing harness run <pass-RID>, with no other harness or r13 staging
# running. It writes its log to stdout only; the caller saves it (with noclobber).
# Ownership (round 6). Before anything else it refuses to start if ANY evidence name this tag would produce already exists
# ($TAG-n2/-n3/-n4/-n5/-n5c/-n6-run.txt and $TAG-n6-run-moved.txt), so a reused tag cannot overwrite or delete saved evidence.
# Every object it plants is created exclusively (noclobber on a kept descriptor, mkfifo, mkdir, ln -T), and its identity is
# recorded when it is created; at the end each is removed only if the name still has that identity. Watchers never replace an
# existing name: n5 moves a directory into this driver's own private directory, n6 adds the moved evidence name with 'ln -T'
# (which refuses an occupied name) before removing the harness's name. If a watcher fails, nothing it did not record is removed.
#   n1 reused RID (the passing run's)            -> STOP exit 2; that evidence file byte-identical; no tar, no private directory left
#   n2 a regular file already at the fixed tar   -> STOP exit 2; its content untouched; no evidence file; no private directory left
#   n3 a FIFO already at the fixed tar           -> STOP exit 2 at once (124 = hang); FIFO untouched; no evidence file
#   n4 the fixed tar replaced after the write (watcher: once it is non-empty, rm it and create a new file there)
#                                                -> STOP exit 2 at the post-write or the pre-c1 check; the replacement intact;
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
ident() { stat -c '%d:%i' -- "$1" 2> /dev/null; }
fd_ident() { stat -c '%d:%i' - <&"$1" 2> /dev/null; }
hv() { bash "$H" "$PIN" "$R14" "$R13" "$1"; }
nstage() { local n=0 d; for d in /tmp/afldb-r1-succ.??????; do [ -d "$d" ] && n=$((n+1)); done; echo "$n"; }
npriv() { local n=0 d; for d in /tmp/afldb-r15h.??????; do [ -d "$d" ] && n=$((n+1)); done; echo "$n"; }
evstate() { [ -e "$EV/$1-run.txt" ] && echo "PRESENT" || echo absent; }
echo "== r15 round 6 negative checks $TAG $(date -u +%FT%TZ); harness $(sha "$H"); driver $(sha "$0"); pin-rev $PIN"
echo "== command for each: bash succ/succ-block-test.sh $PIN $R14 $R13 <RID>"
for s in n2 n3 n4 n5 n5c n6; do
  [ -e "$EV/$TAG-$s-run.txt" ] || [ -L "$EV/$TAG-$s-run.txt" ] && { echo "STOP $EV/$TAG-$s-run.txt exists: use a new tag (nothing opened, moved or removed)"; exit 2; }
done
[ -e "$MOVED" ] || [ -L "$MOVED" ] && { echo "STOP $MOVED exists: use a new tag (nothing opened, moved or removed)"; exit 2; }
[ -e "$FIXED" ] || [ -L "$FIXED" ] && { echo "STOP $FIXED exists before the checks"; exit 2; }
DP=$(mktemp -d /tmp/afldb-r16n.XXXXXX) || { echo "STOP could not create the driver's private directory"; exit 2; }
DP_ID=$(ident "$DP")
echo "== before: staging directories $(nstage), private directories $(npriv); driver private directory $DP (identity $DP_ID)"
rm_if() { # PATH ID: remove PATH only if it still has the identity recorded when this driver (or its watcher) created it
  if [ -n "$2" ] && [ ! -L "$1" ] && [ "$(ident "$1")" = "$2" ] && rm -rf -- "$1"; then echo yes; else echo "NO (absent, not the recorded object, or rm failed)"; fi
}
owned() { sed -n "s/^OWNED $1 //p" "$2" 2> /dev/null | tail -n 1; }   # LABEL LOG -> the identity a watcher recorded at creation

f=$EV/$PRID-run.txt; s=$(sha "$f")
echo "== n1 reused RID $PRID: evidence sha256 before $s"
hv "$PRID"; echo "   caller exit $?"
echo "   evidence sha256 after $(sha "$f"); tar $([ -e "$FIXED" ] && echo PRESENT || echo absent); private directories $(npriv)"

N2=; { set -C; exec {N2}> "$FIXED"; } 2> /dev/null || { set +C; echo "STOP could not create $FIXED for n2"; exit 2; }
set +C; printf operator-tar >&"$N2"; N2_ID=$(fd_ident "$N2"); exec {N2}>&-
echo "== n2 a regular file already at $FIXED (created by this check, identity $N2_ID)"
hv "$TAG-n2"; echo "   caller exit $?"
echo "   $FIXED content now: $(cat "$FIXED"); evidence $TAG-n2-run.txt $(evstate "$TAG-n2"); private directories $(npriv)"
echo "   this check removed its file: $(rm_if "$FIXED" "$N2_ID")"

mkfifo -- "$FIXED" || { echo "STOP mkfifo failed"; exit 2; }
N3_ID=$(ident "$FIXED")
echo "== n3 a FIFO already at $FIXED (created by this check, identity $N3_ID)"
timeout 60 bash "$H" "$PIN" "$R14" "$R13" "$TAG-n3"; echo "   caller exit $? (124 would mean a hang)"
echo "   FIFO still present: $([ -p "$FIXED" ] && echo yes || echo NO); evidence $TAG-n3-run.txt $(evstate "$TAG-n3"); private directories $(npriv)"
echo "   this check removed its FIFO: $([ -p "$FIXED" ] && rm_if "$FIXED" "$N3_ID" || echo "NO (not a FIFO now)")"

echo "== n4 the fixed tar replaced after the write (watcher made by this check); RID $TAG-n4"
W4=$DP/w4.log
( for i in $(seq 1 12000); do
    if [ -s "$FIXED" ]; then
      rm -f -- "$FIXED" || { echo "   watcher: rm failed"; exit 1; }
      { set -C; exec {R}> "$FIXED"; } 2> /dev/null || { echo "   watcher: could not create the replacement (name occupied)"; exit 1; }
      printf intruder >&"$R"; id=$(fd_ident "$R"); exec {R}>&-
      echo "OWNED n4 $id"; echo "   watcher: replaced $FIXED after poll $i, new identity $id"; exit 0
    fi
    sleep 0.01
  done; echo "   watcher: the tar never became non-empty" ) > "$W4" &
W=$!
hv "$TAG-n4"; echo "   caller exit $?"; wait "$W"; grep -v '^OWNED ' "$W4"
N4_ID=$(owned n4 "$W4")
echo "   $FIXED now: $([ -e "$FIXED" ] && echo "present, identity $(ident "$FIXED"), content '$(cat "$FIXED")'" || echo absent); staging directories $(nstage); private directories $(npriv)"
echo "== end n4: this check removed the watcher's file: $(rm_if "$FIXED" "$N4_ID")"

dir_watcher() { # LABEL: replace the first new staging directory that has x; write OWNED lines to stdout
  local i d id before=" " aside=$DP/$1-aside
  for d in /tmp/afldb-r1-succ.??????; do [ -d "$d" ] && before+="$d "; done
  for i in $(seq 1 12000); do
    for d in /tmp/afldb-r1-succ.??????; do
      [ -d "$d/x" ] || continue; case $before in *" $d "*) continue;; esac
      [ -e "$aside" ] || [ -L "$aside" ] && { echo "   watcher: $aside occupied"; return 1; }
      for j in $(seq 1 6000); do mv -T -- "$d" "$aside" 2> /dev/null && break; sleep 0.01; done
      [ -d "$aside" ] || { echo "   watcher: could not move $d aside"; return 1; }
      mkdir -- "$d" || { echo "   watcher: could not make the replacement (name occupied)"; return 1; }
      id=$(ident "$d"); echo "OWNED $1 $d $id"
      echo intruder > "$d/marker" || echo "   watcher: marker write failed"
      echo "   watcher: after poll $i moved $d into the driver's private directory (identity $(ident "$aside")) and made a replacement there (identity $id, marker 'intruder')"
      return 0
    done
    sleep 0.01
  done
  echo "   watcher: no new staging directory with an x subdirectory"; return 1
}
n5() { # LABEL TITLE HARNESS RID
  local wl=$DP/$1.log d id
  echo "== $2: a staging directory replaced while its block runs (watcher made by this check); RID $4"
  dir_watcher "$1" > "$wl" & local W=$!
  bash "$3" "$PIN" "$R14" "$R13" "$4"; echo "   caller exit $?"; wait "$W"
  grep -v '^OWNED ' "$wl"; read -r d id < <(sed -n "s/^OWNED $1 //p" "$wl")
  if [ -n "${d-}" ]; then
    echo "   replacement $d now: $([ -d "$d" ] && echo "present, identity $(ident "$d"), marker '$(cat "$d/marker" 2> /dev/null)'" || echo "GONE (removed by the harness)")"
    [ -d "$d" ] && echo "   this check removed its replacement: $(rm_if "$d" "$id")"
  fi
  echo "   after: staging directories $(nstage); private directories $(npriv); $FIXED $([ -e "$FIXED" ] && echo PRESENT || echo absent)"
}
n5 n5 n5 "$H" "$TAG-n5"
if [ -n "$H4" ]; then n5 n5c "n5c CONTRAST (round 4 harness $(sha "$H4"))" "$H4" "$TAG-n5c"; fi

echo "== n6 the evidence file replaced mid-run (watcher made by this check); RID $TAG-n6"
o=$EV/$TAG-n6-run.txt; W6=$DP/w6.log
( for i in $(seq 1 12000); do
    if grep -q '^SCENARIO v1-valid ' "$o" 2> /dev/null; then
      ln -T -- "$o" "$MOVED" 2> /dev/null || { echo "   watcher: could not add $TAG-n6-run-moved.txt (occupied or link failed): nothing changed"; exit 1; }
      rm -f -- "$o" || { echo "   watcher: could not remove the harness's name"; exit 1; }
      { set -C; exec {R}> "$o"; } 2> /dev/null || { echo "   watcher: could not create the replacement (name occupied)"; exit 1; }
      printf 'intruder\n' >&"$R"; id=$(fd_ident "$R"); exec {R}>&-
      echo "OWNED n6 $id"; echo "   watcher: after poll $i added $TAG-n6-run-moved.txt (ln -T), removed $TAG-n6-run.txt and created a new file there (identity $id)"; exit 0
    fi
    sleep 0.01
  done; echo "   watcher: the v1 line never appeared" ) > "$W6" &
W=$!
hv "$TAG-n6"; echo "   caller exit $?"; wait "$W"; grep -v '^OWNED ' "$W6"
N6_ID=$(owned n6 "$W6")
echo "   $TAG-n6-run.txt now: '$(cat "$o" 2> /dev/null)'; moved name: $(wc -l < "$MOVED" 2> /dev/null) lines, last: $(tail -n 1 "$MOVED" 2> /dev/null)"
echo "   this check removed its replacement file: $(rm_if "$o" "$N6_ID")"
echo "   driver private directory removed: $(rm_if "$DP" "$DP_ID")"
echo "== end: staging directories $(nstage); private directories $(npriv); $FIXED $([ -e "$FIXED" ] && echo PRESENT || echo absent)"
