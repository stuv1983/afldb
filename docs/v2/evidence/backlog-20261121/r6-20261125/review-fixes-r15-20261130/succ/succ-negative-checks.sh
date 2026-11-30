#!/usr/bin/env bash
# succ-negative-checks.sh (R6 r15 round 5, 30 Nov 2026). The negative checks for succ-block-test.sh, Git Bash, workstation. Run it
# after a passing harness run <pass-RID>, with no other harness or r13 staging running. It writes its log to stdout only; the
# caller saves it. Every object it plants in /tmp it names, and it removes only those objects (and, for n5, the directory the
# watcher moved aside), by the exact names it planted or moved.
#   n1 reused RID (the passing run's)            -> STOP exit 2; that evidence file byte-identical; no tar, no private directory left
#   n2 a regular file already at the fixed tar   -> STOP exit 2; its content untouched; no evidence file; no private directory left
#   n3 a FIFO already at the fixed tar           -> STOP exit 2 at once (124 = hang); FIFO untouched; no evidence file
#   n4 the fixed tar replaced after its first write (watcher: once it is non-empty, rm it and write a new file there)
#                                                -> STOP exit 2 at the next check; the replacement intact; no staging directory left
#   n5 a staging directory replaced while its block runs (Astra's MED at 148e79b8: the window before round 4's first identity read).
#      Watcher: the first new /tmp/afldb-r1-succ.?????? directory that has its 'x' subdirectory (so the block has run its archive and
#      mkdir, after the recorder's read) is moved aside and a new directory with an 'intruder' marker is made at its name
#                                                -> exit 1 (FAIL, the directory fails the identity check); the replacement intact
#   n5c the same watcher against the ROUND 4 harness <r4-harness> (optional; a temporary copy of the harness at 8e367156 that the
#      caller places beside this script and removes afterwards) -> expected to show the defect: the replacement removed
#   n6 the evidence file replaced mid-run (watcher: once it holds the v1 SCENARIO line, move it aside and write a new file there)
#                                                -> exit 1 (FAIL, evidence not bound); the replacement intact; the moved file holds
#                                                   the run's own lines
# Usage: bash succ-negative-checks.sh <pin-rev> <r14-rev> <r13-rev> <pass-RID> <tag> [<r4-harness>]
set -uo pipefail; export LC_ALL=C
PIN=${1:?pin-rev}; R14=${2:?r14-rev}; R13=${3:?r13-rev}; PRID=${4:?pass-RID}; TAG=${5:?tag}; H4=${6-}
[[ $TAG =~ ^[A-Za-z0-9-]{1,16}$ ]] || { echo "STOP bad tag"; exit 2; }
HERE=$(cd "$(dirname "$0")" && pwd); H=$HERE/succ-block-test.sh
EV=$(cd "$HERE/.." && pwd)/evidence/succ
FIXED=/tmp/afldb-r1-succ.tar
sha() { sha256sum < "$1" | cut -c1-64; }
hv() { bash "$H" "$PIN" "$R14" "$R13" "$1"; }
nstage() { local n=0 d; for d in /tmp/afldb-r1-succ.??????; do [ -d "$d" ] && n=$((n+1)); done; echo "$n"; }
npriv() { local n=0 d; for d in /tmp/afldb-r15h.??????; do [ -d "$d" ] && n=$((n+1)); done; echo "$n"; }
evstate() { [ -e "$EV/$1-run.txt" ] && echo "PRESENT" || echo absent; }
echo "== r15 round 5 negative checks $TAG $(date -u +%FT%TZ); harness $(sha "$H"); driver $(sha "$0"); pin-rev $PIN"
echo "== command for each: bash succ/succ-block-test.sh $PIN $R14 $R13 <RID>"
[ -e "$FIXED" ] || [ -L "$FIXED" ] && { echo "STOP $FIXED exists before the checks"; exit 2; }
echo "== before: staging directories $(nstage), private directories $(npriv)"

f=$EV/$PRID-run.txt; s=$(sha "$f")
echo "== n1 reused RID $PRID: evidence sha256 before $s"
hv "$PRID"; echo "   caller exit $?"
echo "   evidence sha256 after $(sha "$f"); tar $([ -e "$FIXED" ] && echo PRESENT || echo absent); private directories $(npriv)"

printf operator-tar > "$FIXED"
echo "== n2 a regular file already at $FIXED (made by this check)"
hv "$TAG-n2"; echo "   caller exit $?"
echo "   $FIXED content now: $(cat "$FIXED"); evidence $TAG-n2-run.txt $(evstate "$TAG-n2"); private directories $(npriv)"
rm -f -- "$FIXED"

mkfifo "$FIXED" || { echo "STOP mkfifo failed"; exit 2; }
echo "== n3 a FIFO already at $FIXED (made by this check)"
timeout 60 bash "$H" "$PIN" "$R14" "$R13" "$TAG-n3"; echo "   caller exit $? (124 would mean a hang)"
echo "   FIFO still present: $([ -p "$FIXED" ] && echo yes || echo NO); evidence $TAG-n3-run.txt $(evstate "$TAG-n3"); private directories $(npriv)"
rm -f -- "$FIXED"

echo "== n4 the fixed tar replaced after its first write (watcher made by this check); RID $TAG-n4"
( for i in $(seq 1 12000); do
    if [ -s "$FIXED" ]; then rm -f -- "$FIXED" && printf intruder > "$FIXED" && echo "   watcher: replaced $FIXED after poll $i, new identity $(stat -c %d:%i "$FIXED")"; exit 0; fi
    sleep 0.01
  done; echo "   watcher: the tar never became non-empty" ) &
W=$!
hv "$TAG-n4"; echo "   caller exit $?"; wait "$W"
echo "   $FIXED now: $([ -e "$FIXED" ] && echo "present, content '$(cat "$FIXED")'" || echo absent); staging directories $(nstage); private directories $(npriv)"
rm -f -- "$FIXED"; echo "== end n4: $FIXED $([ -e "$FIXED" ] && echo PRESENT || echo absent) (the watcher's file removed by this check)"

dir_watcher() { # print the replaced name on stdout's last line
  local i j d before=" "
  for d in /tmp/afldb-r1-succ.??????; do [ -d "$d" ] && before+="$d "; done
  for i in $(seq 1 12000); do
    for d in /tmp/afldb-r1-succ.??????; do
      [ -d "$d/x" ] || continue; case $before in *" $d "*) continue;; esac
      for j in $(seq 1 6000); do mv -T -- "$d" "$d.aside" 2> /dev/null && break; sleep 0.01; done
      [ -d "$d.aside" ] || { echo "   watcher: could not move $d aside"; return 1; }
      mkdir -- "$d" && echo intruder > "$d/marker" || { echo "   watcher: could not make the replacement"; return 1; }
      echo "   watcher: after poll $i moved $d aside (identity $(stat -c %d:%i "$d.aside")) and made a replacement there (identity $(stat -c %d:%i "$d"), marker 'intruder')"
      echo "WATCHED $d"; return 0
    done
    sleep 0.01
  done
  echo "   watcher: no new staging directory with an x subdirectory"; return 1
}
n5() { # LABEL HARNESS RID
  local wl d
  echo "== $1: a staging directory replaced while its block runs (watcher made by this check); RID $3"
  wl=$(mktemp) || return 1
  dir_watcher > "$wl" & local W=$!
  bash "$2" "$PIN" "$R14" "$R13" "$3"; echo "   caller exit $?"; wait "$W"
  grep -v '^WATCHED ' "$wl"; d=$(sed -n 's/^WATCHED //p' "$wl"); rm -f -- "$wl"
  if [ -n "$d" ]; then
    echo "   replacement $d now: $([ -d "$d" ] && echo "present, marker '$(cat "$d/marker" 2> /dev/null)'" || echo "GONE (removed by the harness)")"
    rm -rf -- "$d" "$d.aside"
    echo "   this check removed its replacement and the moved original: $([ -e "$d" ] || [ -e "$d.aside" ] && echo NO || echo yes)"
  fi
  echo "   after: staging directories $(nstage); private directories $(npriv); $FIXED $([ -e "$FIXED" ] && echo PRESENT || echo absent)"
}
n5 n5 "$H" "$TAG-n5"
if [ -n "$H4" ]; then n5 "n5c CONTRAST (round 4 harness $(sha "$H4"))" "$H4" "$TAG-n5c"; fi

echo "== n6 the evidence file replaced mid-run (watcher made by this check); RID $TAG-n6"
o=$EV/$TAG-n6-run.txt
( for i in $(seq 1 12000); do
    if grep -q '^SCENARIO v1-valid ' "$o" 2> /dev/null; then
      for j in $(seq 1 3000); do mv -T -- "$o" "$EV/$TAG-n6-run-moved.txt" 2> /dev/null && break; sleep 0.01; done
      [ -e "$EV/$TAG-n6-run-moved.txt" ] || { echo "   watcher: could not move the evidence file"; exit 1; }
      printf 'intruder\n' > "$o"; echo "   watcher: after poll $i moved the evidence file to $TAG-n6-run-moved.txt and wrote a new file at its name"; exit 0
    fi
    sleep 0.01
  done; echo "   watcher: the v1 line never appeared" ) &
W=$!
hv "$TAG-n6"; echo "   caller exit $?"; wait "$W"
echo "   $TAG-n6-run.txt now: '$(cat "$o" 2> /dev/null)'; moved file: $(wc -l < "$EV/$TAG-n6-run-moved.txt" 2> /dev/null) lines, last: $(tail -n 1 "$EV/$TAG-n6-run-moved.txt" 2> /dev/null)"
rm -f -- "$o"; echo "   this check removed its replacement file: $([ -e "$o" ] && echo NO || echo yes)"
echo "== end: staging directories $(nstage); private directories $(npriv); $FIXED $([ -e "$FIXED" ] && echo PRESENT || echo absent)"
