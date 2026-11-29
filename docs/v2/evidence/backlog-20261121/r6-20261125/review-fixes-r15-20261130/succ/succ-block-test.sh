#!/usr/bin/env bash
# succ-block-test.sh (R6 r15, 30 Nov 2026; Astra r14 MED 1 and MED 2; round 3: re-review LOW 1 and INFO; round 4: Astra's MED and
# two LOW at 8fe09e29). Exercises the release RUNBOOK section 0 successor-staging
# block AS PRINTED, in Git Bash on the workstation. It reads the block from the RUNBOOK committed at <pin-rev> (never the working
# tree): the lines from the single '^SREV=' line up to the closing fence. Each scenario runs the block in a fresh
# 'bash --noprofile --norc' fed on stdin. After each copy of a block a line reports that copy's $SU (and preserves its status);
# a final probe line reports the status and whether SUCC is set.
# Two kinds of change, named per scenario: a textual mutation of the block (v2, v3, v5), or a SHIM: shell functions defined BEFORE
# the block, which leave the printed text byte-for-byte unchanged and change what one command does (v6, v7, v8, c2, c3).
#   v1 valid revision, as printed                                    -> four OK, SUCC VERIFIED, rc=0, SUCC set
#   v2 missing revision (SREV = 40 zeros)                            -> SUCC STOP, rc=1, SUCC unset, no OK line
#   v3 failed archive (clone path does not exist), with a valid tar from an earlier run at the r13 fixed path
#      /tmp/afldb-r1-succ.tar and an earlier verified extraction present -> SUCC STOP, rc=1, SUCC unset
#   v4 the same shell: v1, then v3                                   -> VERIFIED, then STOP; at the end rc=1 and SUCC unset
#   v5 wrong manifest pin (expected digest = 64 zeros)                -> four OK, SUCC STOP, rc=1, SUCC unset
#   v6 SHIM digest: 'sha256sum' with no arguments prints the true digest, then exits 1 -> four OK, SUCC STOP, rc=1, SUCC unset
#   v7 SHIM enumeration: 'find' and 'ls' print their true output, then exit 1          -> four OK, SUCC STOP, rc=1, SUCC unset
#   v8 SHIM extra entry: 'tar' succeeds, then a sixth file appears in the successor directory -> four OK, SUCC STOP, rc=1
#   c1 CONTRAST: the r13 block (RUNBOOK at <r13-rev>) under v3's failure -> reproduces r13 MED 3: SUCC VERIFIED, rc=0
#   c2 CONTRAST: the r14 block (RUNBOOK at <r14-rev>) under v6's shim   -> reproduces r14 MED 1 (digest): SUCC VERIFIED, rc=0
#   c3 CONTRAST: the r14 block under v7's shim                          -> reproduces r14 MED 1 (entry count): SUCC VERIFIED, rc=0
#   d1 a stand-in for another shell's staging directory, created mid-run (after v1) by a separate process with the block's mktemp
#      template and a marker file -> still present and intact after cleanup; then removed by the harness by its recorded path
#      (the path is recorded as soon as mktemp prints it, so a stand-in whose marker write fails is still removed on exit; it is
#      removed once only, and the EXIT trap does not repeat the removal)
# Cleanup (r15, Astra r14 MED 2): the harness removes ONLY the directories its own block runs reported on their HARNESS-SU lines
# (each must match /tmp/afldb-r1-succ.XXXXXX, be a directory and not a link). It never lists /tmp to decide what to delete, so a
# staging directory made by another shell is never touched.
# Reservation (round 3, re-review LOW 1): bash noclobber opens with O_EXCL only when the path does not exist; an existing
# non-regular file (a FIFO, a device, a link to /dev/null) is opened WITHOUT O_EXCL and the redirection succeeds. So excl_create
# (1) refuses any existing path or link, (2) creates with noclobber, which for an absent path is O_CREAT|O_EXCL, and (3) claims the
# file only if it is then a regular, non-link, empty file. The r13 fixed tar is reserved this way before any scenario and before
# anything else is written: if the reservation fails the harness STOPs having written nothing (its STOP line goes to stdout only).
# The evidence file <RID>-run.txt is then created the same way, so an existing RID is refused and committed evidence is never
# truncated. Cleanup also runs on an early exit (trap EXIT).
# Identity (round 4, Astra's MED at 8fe09e29): exclusive creation protects only the initial open. The file is then closed, and every
# later check, write and removal resolves the pathname again. So the harness records each object's device:inode (stat %d:%i) when
# it takes it: the tar just after creating it, each reported staging directory as soon as its block run returns, the d1 stand-in
# when it is made. Immediately before each archive write and each removal, and after each archive write, it re-checks the type, that
# it is not a link, and that identity. On a mismatch it neither writes nor removes (the tar: STOP and it is no longer treated as
# owned; a directory: counted as failing the checks). This NARROWS the window and does not close it: a process allowed to replace
# the entry (the same user, or root) that does so between a re-check and the write or rm that follows can still have its
# replacement written or removed. The harness guards against accidental reuse of a name, not against a hostile same-user process.
# Counting (round 4, Astra's LOW 1 and LOW 2): a removal counts only when rm itself succeeded on the identity-checked object; a
# reported directory already absent at cleanup counts as MISSING; PASS needs removed = reported, with none missing, left or failing
# the checks. The verdict on the tar and on the d1 stand-in comes from rm's own status, never from a later existence test, which a
# second invocation reserving the freed name could falsify.
# Writes nothing else outside its private evidence files.
# Usage: bash succ-block-test.sh <pin-rev> <r14-rev> <r13-rev> <RID>   (clone: /d/dev/afldb, the block's own path)
set -uo pipefail; export LC_ALL=C
PIN=${1:?pin-rev}; R14=${2:?r14-rev}; R13=${3:?r13-rev}; RID=${4:?rid}
[[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
CLONE=/d/dev/afldb
RB=docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || { echo "STOP no worktree"; exit 2; }
EV=$WT/docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r15-20261130/evidence/succ
OUT=$EV/$RID-run.txt; LOG=   # LOG is set only after this run has itself created OUT (below); until then say() writes to stdout only
FIXED=/tmp/afldb-r1-succ.tar
say() { printf '%s\n' "$*"; [ -z "$LOG" ] || printf '%s\n' "$*" >> "$LOG"; }
excl_create() { # PATH: succeed only if this call created PATH as a new, empty, regular, non-link file
  if [ -e "$1" ] || [ -L "$1" ]; then return 1; fi   # anything already there (this also avoids opening an existing FIFO)
  ( set -C; : > "$1" ) 2> /dev/null || return 1       # absent path: noclobber opens with O_CREAT|O_EXCL
  [ -f "$1" ] && [ ! -L "$1" ] && [ ! -s "$1" ]       # a non-regular object that appeared in between was opened without O_EXCL: not ours
}
ident() { stat -c '%d:%i' -- "$1" 2> /dev/null; }     # PATH -> device:inode of the object now at PATH (empty if none)
same_file() { # PATH ID: PATH is now a regular, non-link file with identity ID
  local id; [ -f "$1" ] && [ ! -L "$1" ] && id=$(ident "$1") && [ -n "$2" ] && [ "$id" = "$2" ]
}
same_dir() { # PATH ID: PATH is now a /tmp/afldb-r1-succ.XXXXXX directory, not a link, with identity ID
  local id; [[ $1 =~ ^/tmp/afldb-r1-succ\.[A-Za-z0-9]{6}$ ]] && [ -d "$1" ] && [ ! -L "$1" ] && id=$(ident "$1") && [ -n "$2" ] && [ "$id" = "$2" ]
}
block_at() { # REV -> the block text from the RUNBOOK at REV; fails unless exactly one ^SREV= line
  local t; t=$(git -C "$CLONE" show "$1:$RB") || return 1
  [ "$(grep -c '^SREV=' <<< "$t")" = 1 ] || return 1
  awk '/^SREV=/{f=1} f&&/^```$/{exit} f{print}' <<< "$t"
}
B=$(block_at "$PIN") || { say "STOP cannot read one SREV block at $PIN"; exit 2; }
B14=$(block_at "$R14") || { say "STOP cannot read one SREV block at $R14"; exit 2; }
B13=$(block_at "$R13") || { say "STOP cannot read one SREV block at $R13"; exit 2; }
grep -qE '<R1[0-9]-' <<< "$B" && { say "STOP the block at $PIN still has an unfilled <R1x-...> placeholder"; exit 2; }
[ "$B" != "$B14" ] || { say "STOP the block at $PIN equals the r14 block at $R14"; exit 2; }

# --- what this invocation owns
TRACKED=(); TRACKID=(); FIXED_OWNED=no; FIXED_ID=; FIXED_RM=no; CLEANED=no; NTR=0; NRM=0; LEFT=0; BAD=0; MISS=0
track() { # OUTPUT: record every $SU that a block run in this invocation reported, with its identity read now
  local d; while IFS= read -r d; do [ -n "$d" ] && { TRACKED+=("$d"); TRACKID+=("$(ident "$d")"); }; done < <(sed -n 's/^HARNESS-SU //p' <<< "$1")
}
cleanup() {
  [ "$CLEANED" = yes ] && return 0; CLEANED=yes
  local i d
  for i in "${!TRACKED[@]}"; do
    d=${TRACKED[$i]}; NTR=$((NTR+1))
    if same_dir "$d" "${TRACKID[$i]}"; then
      if rm -rf -- "$d"; then NRM=$((NRM+1)); else LEFT=$((LEFT+1)); say "[RESIDUE] rm failed on reported directory: $d"; fi
    elif [ -e "$d" ] || [ -L "$d" ]; then BAD=$((BAD+1)); say "[RESIDUE] reported path not removed (fails the ownership or identity checks): $d"
    else MISS=$((MISS+1)); say "[RESIDUE] reported directory already absent at cleanup (not removed by this harness): $d"
    fi
  done
  if [ "$FIXED_OWNED" = yes ]; then
    if same_file "$FIXED" "$FIXED_ID" && rm -f -- "$FIXED"; then FIXED_RM=yes
    else say "[RESIDUE] $FIXED not removed: it is no longer the file this run created (identity $FIXED_ID), or rm failed"; fi
  fi
}
FOREIGN=; FOREIGN_ID=; D1PATH=; D1RM=no
drop_foreign() { # remove the d1 stand-in by its recorded path and identity, once: the recorded path is cleared first, so a second call is a no-op
  local d=$FOREIGN; FOREIGN=
  [ -n "$d" ] && same_dir "$d" "$FOREIGN_ID" && rm -rf -- "$d" && D1RM=yes
  return 0
}
trap 'cleanup; drop_foreign' EXIT
excl_create "$FIXED" || { say "STOP $FIXED exists or could not be created as a new regular file (an earlier r13 staging, another harness run, or a non-regular object): this harness wrote nothing and never overwrites or deletes it"; exit 2; }
FIXED_ID=$(ident "$FIXED"); [ -n "$FIXED_ID" ] || { say "STOP $FIXED was created empty but its identity could not be read: it is left in place, nothing else written"; exit 2; }
FIXED_OWNED=yes
if ! mkdir -p "$EV" || ! excl_create "$OUT"; then
  say "STOP evidence file $OUT exists or could not be created as a new regular file (use a new RID): nothing overwritten; the reserved tar is removed on exit"; exit 2
fi
LOG=$OUT

earlier_tar() { # BLOCK: write the earlier-run tar at the (reserved) r13 fixed path from that block's own SREV and SD
  local srev sd; srev=$(sed -n 's/^SREV=//p' <<< "$1"); sd=$(sed -n 's/^SD=//p' <<< "$1")
  same_file "$FIXED" "$FIXED_ID" || { FIXED_OWNED=no; say "STOP $FIXED is no longer the file this run created (identity $FIXED_ID): not written, not removed"; exit 2; }
  git -C "$CLONE" archive --format=tar --output="$FIXED" "$srev" "$sd" || { say "STOP could not create the earlier-run tar"; exit 2; }
  same_file "$FIXED" "$FIXED_ID" || { FIXED_OWNED=no; say "STOP $FIXED changed identity during the archive write: not removed"; exit 2; }
}
SUPROBE='__hrc=$?; echo "HARNESS-SU ${SU-}"; (exit $__hrc)'
PROBE='echo "HARNESS-STATE rc=$? succ=${SUCC-<unset>}"'
run() { # PRELUDE BLOCK... : the prelude (shims or empty), then each block followed by its SU line, then the probe
  local pre=$1 b; shift
  { [ -n "$pre" ] && printf '%s\n' "$pre"; for b in "$@"; do printf '%s\n' "$b" "$SUPROBE"; done; printf '%s\n' "$PROBE"; } \
    | bash --noprofile --norc 2>&1
}
SHIM_DIGEST='sha256sum() { if [ $# -eq 0 ]; then command sha256sum; return 1; fi; command sha256sum "$@"; }'
SHIM_ENUM='find() { command find "$@"; return 1; }; ls() { command ls "$@"; return 1; }'
SHIM_EXTRA='tar() { command tar "$@" || return; : > "$SU/x/$SD/extra-r15"; }'
mut_rev()   { sed 's/^SREV=.*/SREV=0000000000000000000000000000000000000000/' <<< "$1"; }
mut_clone() { sed 's#git -C /d/dev/afldb #git -C /d/dev/afldb-no-such-clone-r15 #' <<< "$1"; }
mut_pin()   { sed -E 's/= [0-9a-f]{64} \]/= 0000000000000000000000000000000000000000000000000000000000000000 ]/' <<< "$1"; }
NP=0; NF=0; NS=0
check() { # NAME OUTPUT EXPECT-LAST EXPECT-RC EXPECT-SUCC(set|unset) EXPECT-OK-COUNT
  local n=$1 o=$2 last=$3 rc=$4 sc=$5 ok=$6 st gotlast gotrc gotsc gotok
  track "$o"; NS=$((NS+1))
  st=$(grep '^HARNESS-STATE ' <<< "$o" | tail -n 1)
  gotlast=$(grep -E '^SUCC (VERIFIED|STOP)' <<< "$o" | tail -n 1 | cut -d' ' -f1-2)
  gotrc=$(sed -E 's/^HARNESS-STATE rc=([0-9]+) .*/\1/' <<< "$st")
  case $st in *'succ=<unset>') gotsc=unset;; *) gotsc=set;; esac
  gotok=$(grep -c ': OK$' <<< "$o")
  { echo "== $n"; sed 's/^/   /' <<< "$o"; } >> "$OUT"
  if [ "$gotlast" = "$last" ] && [ "$gotrc" = "$rc" ] && [ "$gotsc" = "$sc" ] && [ "$gotok" = "$ok" ]; then
    NP=$((NP+1)); say "SCENARIO $n PASS last='$gotlast' rc=$gotrc succ=$gotsc ok-lines=$gotok"
  else NF=$((NF+1)); say "SCENARIO $n FAIL got last='$gotlast' rc=$gotrc succ=$gotsc ok-lines=$gotok; expected '$last' rc=$rc succ=$sc ok-lines=$ok"; fi
}
say "== succ-block-test $RID $(date -u +%FT%TZ) $(hostname) bash $BASH_VERSION; clone $CLONE; pin-rev $PIN; r14-rev $R14; r13-rev $R13; harness $(sha256sum < "$0" | cut -c1-64)"
say "[BLOCK $PIN] sha256 $(printf '%s\n' "$B" | sha256sum | cut -c1-64), $(wc -l <<< "$B") lines"
say "[BLOCK r14 $R14] sha256 $(printf '%s\n' "$B14" | sha256sum | cut -c1-64); [BLOCK r13 $R13] sha256 $(printf '%s\n' "$B13" | sha256sum | cut -c1-64)"
say "[TOOLS] find: $(command -v find) ($(find --version 2> /dev/null | head -n 1)); sha256sum: $(command -v sha256sum)"
say "[RESERVE] $FIXED created by this run (absent beforehand; noclobber O_EXCL create; then a regular, non-link, empty file; identity $FIXED_ID, re-checked before and after each write and before removal); evidence $OUT created the same way"
check v1-valid "$(run '' "$B")" "SUCC VERIFIED" 0 set 4
# d1: a stand-in for another shell's staging, made DURING the run by a separate process with the block's own mktemp template and a
# marker file. No block run reports it, so cleanup must leave it intact; the harness removes it last, by its recorded path only.
# The path is printed before the marker is written, so FOREIGN records it even if the marker write fails (then removed on exit).
FOREIGN=$(bash --noprofile --norc -c 'd=$(mktemp -d /tmp/afldb-r1-succ.XXXXXX) || exit 1; printf "%s\n" "$d"; echo foreign > "$d/marker"') \
  || { FOREIGN_ID=$(ident "$FOREIGN"); say "STOP could not create the foreign stand-in${FOREIGN:+ ($FOREIGN, removed on exit by its recorded path and identity)}"; exit 2; }
FOREIGN_ID=$(ident "$FOREIGN"); D1PATH=$FOREIGN
say "[SETUP d1] foreign staging stand-in created mid-run by a separate process: $D1PATH"
check v2-missing-revision "$(run '' "$(mut_rev "$B")")" "SUCC STOP" 1 unset 0
# v3: a valid tar from an earlier run at the r13 fixed path and an earlier verified extraction are both present
earlier_tar "$B"
E=$(run '' "$B"); track "$E"
grep -q '^SUCC VERIFIED ' <<< "$E" && say "[SETUP] earlier verified extraction present: $(grep '^SUCC VERIFIED ' <<< "$E" | cut -d' ' -f3)"
say "[SETUP] earlier-run tar at $FIXED: $([ -s "$FIXED" ] && echo present || echo ABSENT)"
check v3-failed-archive-previous-tar "$(run '' "$(mut_clone "$B")")" "SUCC STOP" 1 unset 0
check v4-same-shell-valid-then-failed "$(run '' "$B" "$(mut_clone "$B")")" "SUCC STOP" 1 unset 4
check v5-wrong-manifest-pin "$(run '' "$(mut_pin "$B")")" "SUCC STOP" 1 unset 4
check v6-digest-expected-text-exit1 "$(run "$SHIM_DIGEST" "$B")" "SUCC STOP" 1 unset 4
check v7-enumeration-expected-text-exit1 "$(run "$SHIM_ENUM" "$B")" "SUCC STOP" 1 unset 4
check v8-extra-entry "$(run "$SHIM_EXTRA" "$B")" "SUCC STOP" 1 unset 4
earlier_tar "$B13"   # the r13 block's own earlier run: its tar holds the r13 revision's successor bytes
say "[SETUP c1] earlier-run tar at $FIXED rewritten from the r13 block's SREV: $([ -s "$FIXED" ] && echo present || echo ABSENT)"
check c1-r13-contrast-failed-archive "$(run '' "$(mut_clone "$B13")")" "SUCC VERIFIED" 0 set 4
check c2-r14-contrast-digest-exit1 "$(run "$SHIM_DIGEST" "$B14")" "SUCC VERIFIED" 0 set 4
check c3-r14-contrast-enumeration-exit1 "$(run "$SHIM_ENUM" "$B14")" "SUCC VERIFIED" 0 set 4
cleanup
say "[RESIDUE] directories reported by this run's blocks: $NTR; removed (rm succeeded on the identity-checked directory): $NRM; missing: $MISS; left: $LEFT; failed ownership or identity checks: $BAD; earlier-run tar removed by this run (rm succeeded on the identity-checked file): $FIXED_RM"
D1=FAIL; same_dir "$D1PATH" "$FOREIGN_ID" && [ "$(cat "$D1PATH/marker" 2> /dev/null)" = foreign ] && D1=PASS
say "SCENARIO d1-foreign-staging-survives-cleanup $D1 ($D1PATH $([ -d "$D1PATH" ] && echo present || echo GONE) after cleanup, identity $([ "$(ident "$D1PATH")" = "$FOREIGN_ID" ] && echo unchanged || echo CHANGED))"
drop_foreign
say "[RESIDUE d1] stand-in removed by its recorded path and identity (rm succeeded): $D1RM; recorded path cleared: $([ -z "$FOREIGN" ] && echo yes || echo NO)"
if [ "$NS" = 11 ] && [ "$NP" = 11 ] && [ "$NF" = 0 ] && [ "$NTR" -gt 0 ] && [ "$NRM" = "$NTR" ] && [ "$MISS" = 0 ] && [ "$LEFT" = 0 ] && [ "$BAD" = 0 ] \
   && [ "$FIXED_RM" = yes ] && [ "$D1" = PASS ] && [ "$D1RM" = yes ] && [ -z "$FOREIGN" ]; then
  say "SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0"; exit 0
else say "SUCC BLOCK TESTS RESULT FAIL scenarios=$NS pass=$NP fail=$NF reported=$NTR removed=$NRM missing=$MISS left=$LEFT bad=$BAD tar-removed=$FIXED_RM d1=$D1 d1-removed=$D1RM"; exit 1; fi
