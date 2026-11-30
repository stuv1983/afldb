#!/usr/bin/env bash
# succ-block-test.sh (R6 r15, 30 Nov 2026; Astra r14 MED 1 and MED 2; round 3: re-review LOW 1 and INFO; round 4: Astra's MED and
# two LOW at 8fe09e29; round 5: Astra's MED and two LOW at 148e79b8). Exercises the release RUNBOOK section 0 successor-staging
# block AS PRINTED, in Git Bash on the workstation. It reads the block from the RUNBOOK committed at <pin-rev> (never the working
# tree): the lines from the single '^SREV=' line up to the closing fence. Each scenario runs the block in a fresh
# 'bash --noprofile --norc' fed on stdin. After each copy of a block a line reports that copy's $SU (and preserves its status);
# a final probe line reports the status and whether SUCC is set.
# Two kinds of change, named per scenario: a textual mutation of the block (v2, v3, v5), or a SHIM: shell functions defined BEFORE
# the block, which leave the printed text byte-for-byte unchanged and change what one command does (v6, v7, v8, c2, c3).
# Every run also starts with the RECORDER (round 5): a mktemp() function that runs the real mktemp with the same arguments, returns
# its output and status unchanged, and, as soon as the real mktemp has returned and before the block runs its next command, reports
# 'HARNESS-MK <path> <device:inode>' on stderr. It changes no block text and no command's result.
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
#      template and a marker file -> still present and intact after cleanup; then removed by the harness by the path and identity
#      that process reported (it reports both as soon as mktemp returns, before the marker write; removed once only)
#
# What this harness may remove, and how it knows it made it (round 5, Astra's MED at 148e79b8: in round 4 the first identity of
# the tar, of each staging directory and of d1 was read after the creating step had finished, so an object that replaced the new
# one before that first read became the expected identity). It never lists /tmp to decide what to delete.
#   * A staging directory, only if the recorder reported creating it in one of this invocation's block runs. Its identity is the
#     one the recorder read at creation. Each HARNESS-SU report must name a recorded path, or that report is counted and the run
#     FAILs. At cleanup the path must still be a /tmp/afldb-r1-succ.XXXXXX directory, not a link, with the recorded identity.
#   * The r13 fixed tar /tmp/afldb-r1-succ.tar, only as a second name of a file the harness made in its own private directory
#     (mktemp -d /tmp/afldb-r15h.XXXXXX, mode 0700). Before any scenario and before anything else is written, the harness creates
#     the empty private file and then the fixed name with 'ln -T': link(2) creates the name only if no object of any type (file,
#     FIFO, device, link, directory) has it, and the harness never opens an existing object there. The fixed name is claimed only
#     if its identity then equals the private file's and that file has exactly two links, so an object that replaced the fixed
#     name before that first read is refused. Every archive write goes through the PRIVATE name (git archive --output=<private>,
#     which truncates the same file), never through the fixed name.
#   * The d1 stand-in, only by the path and identity its creating process reported.
# Outcomes of a mismatch (round 5, Astra's LOW at 148e79b8), each FAILs or STOPs the run (exit 1 or 2, never 0):
#   * the tar, checked before a write: STOP before writing; the fixed name is left in place (no longer treated as owned).
#   * the tar, checked after a write: STOP; the write went to the private name; the fixed name is left in place.
#   * the tar, checked only at cleanup: the fixed name is left in place, 'tar link removed' is no, and the verdict is FAIL.
#   * a staging directory or d1 at cleanup: left in place and counted (failing the checks, or missing if already absent); FAIL.
# Residual windows (stated, not closed). Bash cannot act on a file or directory through a handle, so every check and every
# action resolves a name:
#   (a) a staging directory's identity is read by name just after the real mktemp has created it under a fresh random name; a
#       process that finds that name and replaces the directory in that interval is recorded as the block's directory;
#   (b) after any matching re-check, a replacement made before the rm (or write) that follows can still be removed (or written);
#   (c) a successful rm after a matching sample shows only that rm returned 0: rm -f also succeeds if the name has gone;
#   (d) the private directory and file are guarded by mode 0700 only (on Linux; Git for Windows' /tmp is the user's own temp).
# Each needs a process allowed to replace the entry: the same user or root. The harness guards against accidental reuse of a name
# by other runs and shells, not against a hostile same-user process.
# Evidence (round 5, Astra's LOW at 148e79b8): <RID>-run.txt is created with noclobber (O_CREAT|O_EXCL for an absent path) on a
# descriptor the harness keeps open; every evidence line is written through that descriptor, never by reopening the path. Any
# failed write FAILs the run. Before the verdict, the file at the path must hold exactly the lines written, so a replacement at
# the path is detected; the verdict line is then written through the same descriptor. An existing RID is refused before any
# open. Until the evidence file exists, say() writes to stdout only. Cleanup also runs on an early exit (trap EXIT).
# Writes nothing else outside its private evidence files.
# Usage: bash succ-block-test.sh <pin-rev> <r14-rev> <r13-rev> <RID>   (clone: /d/dev/afldb, the block's own path)
set -uo pipefail; export LC_ALL=C
PIN=${1:?pin-rev}; R14=${2:?r14-rev}; R13=${3:?r13-rev}; RID=${4:?rid}
[[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
CLONE=/d/dev/afldb
RB=docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || { echo "STOP no worktree"; exit 2; }
EV=$WT/docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r15-20261130/evidence/succ
OUT=$EV/$RID-run.txt
FIXED=/tmp/afldb-r1-succ.tar
SU_RE='^/tmp/afldb-r1-succ\.[A-Za-z0-9]{6}$'; P_RE='^/tmp/afldb-r15h\.[A-Za-z0-9]{6}$'
EVFD=; EVTXT=; EVERR=no   # EVFD is set only after this run has itself created OUT (below)
ev() { # TEXT: append TEXT and a newline to the evidence file through the descriptor that created it, never by its path
  [ -n "$EVFD" ] || return 0
  printf '%s\n' "$1" >&"$EVFD" || EVERR=yes
  EVTXT+="$1"$'\n'
}
say() { printf '%s\n' "$*"; ev "$*"; }
evidence_bound() { # the file now at OUT is a regular, non-link file holding exactly the lines written through the descriptor
  local got; [ "$EVERR" = no ] && [ -f "$OUT" ] && [ ! -L "$OUT" ] && got=$(cat -- "$OUT" && printf x) && [ "$got" = "${EVTXT}x" ]
}
ident() { stat -c '%d:%i' -- "$1" 2> /dev/null; }     # PATH -> device:inode of the object now at PATH (empty if none)
nlinks() { stat -c '%h' -- "$1" 2> /dev/null; }       # PATH -> link count of the object now at PATH
same_file() { # PATH ID: PATH is now a regular, non-link file with identity ID
  local id; [ -f "$1" ] && [ ! -L "$1" ] && id=$(ident "$1") && [ -n "$2" ] && [ "$id" = "$2" ]
}
same_dir() { # PATH ID REGEX: PATH matches REGEX and is now a directory, not a link, with identity ID
  local id; [[ $1 =~ $3 ]] && [ -d "$1" ] && [ ! -L "$1" ] && id=$(ident "$1") && [ -n "$2" ] && [ "$id" = "$2" ]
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
TRACKED=(); TRACKID=(); NOREC=0
P=; P_ID=; PT=; PT_ID=; PRIV_RM=no; FIXED_OWNED=no; FIXED_ID=; FIXED_RM=no
CLEANED=no; NTR=0; NRM=0; LEFT=0; BAD=0; MISS=0
track() { # OUTPUT: record each directory the recorder saw a block run create (path and identity read at creation); then require
          # every HARNESS-SU report to name a recorded path
  local p id d i found
  while read -r p id; do [ -n "$p" ] && { TRACKED+=("$p"); TRACKID+=("$id"); }; done < <(sed -n 's/^HARNESS-MK //p' <<< "$1")
  while IFS= read -r d; do
    [ -n "$d" ] || continue
    found=no; for i in "${!TRACKED[@]}"; do [ "${TRACKED[$i]}" = "$d" ] && found=yes; done
    [ "$found" = yes ] || { NOREC=$((NOREC+1)); say "[RESIDUE] reported staging directory has no creation record, so it is never removed: $d"; }
  done < <(sed -n 's/^HARNESS-SU //p' <<< "$1")
}
cleanup() {
  [ "$CLEANED" = yes ] && return 0; CLEANED=yes
  local i d
  for i in "${!TRACKED[@]}"; do
    d=${TRACKED[$i]}; NTR=$((NTR+1))
    if same_dir "$d" "${TRACKID[$i]}" "$SU_RE"; then
      if rm -rf -- "$d"; then NRM=$((NRM+1)); else LEFT=$((LEFT+1)); say "[RESIDUE] rm failed on a directory this run created: $d"; fi
    elif [ -e "$d" ] || [ -L "$d" ]; then BAD=$((BAD+1)); say "[RESIDUE] left in place: $d is no longer the directory created there (identity at creation ${TRACKID[$i]:-unreadable})"
    else MISS=$((MISS+1)); say "[RESIDUE] directory this run created is already absent at cleanup (not removed by this harness): $d"
    fi
  done
  if [ "$FIXED_OWNED" = yes ]; then
    if same_file "$FIXED" "$FIXED_ID" && rm -f -- "$FIXED"; then FIXED_RM=yes
    else say "[RESIDUE] $FIXED left in place: it is no longer the file this run linked (identity $FIXED_ID), or rm failed"; fi
  fi
  if [ -n "$P" ]; then
    if [ -n "$PT" ] && { [ -e "$PT" ] || [ -L "$PT" ]; }; then
      same_file "$PT" "$PT_ID" && rm -f -- "$PT" || say "[RESIDUE] private file $PT left in place: not the file this run created (identity ${PT_ID:-unreadable}), or rm failed"
    fi
    if same_dir "$P" "$P_ID" "$P_RE" && rmdir -- "$P"; then PRIV_RM=yes; else say "[RESIDUE] private directory $P not removed (identity ${P_ID:-unreadable})"; fi
  fi
}
FOREIGN=; FOREIGN_ID=; D1PATH=; D1RM=no
drop_foreign() { # remove the d1 stand-in by its reported path and identity, once: the recorded path is cleared first
  local d=$FOREIGN; FOREIGN=
  [ -n "$d" ] && same_dir "$d" "$FOREIGN_ID" "$SU_RE" && rm -rf -- "$d" && D1RM=yes
  return 0
}
trap 'cleanup; drop_foreign' EXIT
# Reserve the fixed tar name: a private directory and empty file first, then the fixed name as a second link to that file.
P=$(mktemp -d /tmp/afldb-r15h.XXXXXX) || { P=; say "STOP could not create the harness's private directory: nothing written"; exit 2; }
P_ID=$(ident "$P"); [ -n "$P_ID" ] || { say "STOP the identity of the private directory $P could not be read: it is left in place, nothing else written"; exit 2; }
PT=$P/t.tar
if ! ( set -C; : > "$PT" ) 2> /dev/null || ! PT_ID=$(ident "$PT") || ! same_file "$PT" "$PT_ID"; then
  say "STOP could not create the private file $PT: nothing else written"; exit 2
fi
if [ -e "$FIXED" ] || [ -L "$FIXED" ] || ! ln -T -- "$PT" "$FIXED" 2> /dev/null; then
  say "STOP $FIXED already exists (an earlier r13 staging, another harness run, a FIFO, a link or any other object) or could not be linked: this harness never opens, writes or deletes it; only its own private directory was written, and it is removed on exit"; exit 2
fi
FIXED_ID=$(ident "$FIXED")
if [ -n "$FIXED_ID" ] && [ "$FIXED_ID" = "$PT_ID" ] && same_file "$FIXED" "$PT_ID" && [ "$(nlinks "$PT")" = 2 ]; then FIXED_OWNED=yes
else say "STOP $FIXED was linked but is not now the private file (identity ${FIXED_ID:-unreadable}, private $PT_ID, links $(nlinks "$PT")): it is left in place"; exit 2; fi
# Create the evidence file exclusively and keep the creating descriptor; every evidence line goes through it.
if ! mkdir -p "$EV"; then say "STOP cannot create $EV"; exit 2; fi
if [ -e "$OUT" ] || [ -L "$OUT" ]; then
  say "STOP evidence file $OUT exists (use a new RID): it is not opened or changed; the tar link and private directory are removed on exit"; exit 2
fi
EVN=
if ! { set -C; exec {EVN}> "$OUT"; } 2> /dev/null; then set +C; say "STOP evidence file $OUT could not be created as a new file: nothing overwritten"; exit 2; fi
set +C
if [ ! -f "$OUT" ] || [ -L "$OUT" ]; then exec {EVN}>&-; say "STOP evidence path $OUT is not a regular file after the create: left in place"; exit 2; fi
EVFD=$EVN

tar_owned() { # the fixed name and the private name are still the one file this run linked, and it has exactly those two names
  same_file "$FIXED" "$FIXED_ID" && same_file "$PT" "$FIXED_ID" && [ "$(nlinks "$PT")" = 2 ]
}
earlier_tar() { # BLOCK: write the earlier-run tar, from that block's own SREV and SD, through the PRIVATE name only
  local srev sd; srev=$(sed -n 's/^SREV=//p' <<< "$1"); sd=$(sed -n 's/^SD=//p' <<< "$1")
  tar_owned || { FIXED_OWNED=no; say "STOP before the write: $FIXED or $PT is no longer the file this run linked (identity $FIXED_ID): nothing written; $FIXED is left in place"; exit 2; }
  git -C "$CLONE" archive --format=tar --output="$PT" "$srev" "$sd" || { say "STOP could not write the earlier-run tar through $PT"; exit 2; }
  tar_owned || { FIXED_OWNED=no; say "STOP after the write: $FIXED or $PT is no longer the file this run linked (identity $FIXED_ID); the write went to $PT; $FIXED is left in place"; exit 2; }
}
MKREC='mktemp() { local __d __rc; __d=$(command mktemp "$@"); __rc=$?; [ $__rc -eq 0 ] || return $__rc; printf "HARNESS-MK %s %s\n" "$__d" "$(command stat -c %d:%i -- "$__d" 2> /dev/null)" >&2; printf "%s\n" "$__d"; }'
SUPROBE='__hrc=$?; echo "HARNESS-SU ${SU-}"; (exit $__hrc)'
PROBE='echo "HARNESS-STATE rc=$? succ=${SUCC-<unset>}"'
run() { # PRELUDE BLOCK... : the recorder, the prelude (shims or empty), then each block followed by its SU line, then the probe
  local pre=$1 b; shift
  { printf '%s\n' "$MKREC"; [ -n "$pre" ] && printf '%s\n' "$pre"; for b in "$@"; do printf '%s\n' "$b" "$SUPROBE"; done; printf '%s\n' "$PROBE"; } \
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
  ev "$(printf '== %s\n' "$n"; sed 's/^/   /' <<< "$o")"
  if [ "$gotlast" = "$last" ] && [ "$gotrc" = "$rc" ] && [ "$gotsc" = "$sc" ] && [ "$gotok" = "$ok" ]; then
    NP=$((NP+1)); say "SCENARIO $n PASS last='$gotlast' rc=$gotrc succ=$gotsc ok-lines=$gotok"
  else NF=$((NF+1)); say "SCENARIO $n FAIL got last='$gotlast' rc=$gotrc succ=$gotsc ok-lines=$gotok; expected '$last' rc=$rc succ=$sc ok-lines=$ok"; fi
}
say "== succ-block-test $RID $(date -u +%FT%TZ) $(hostname) bash $BASH_VERSION; clone $CLONE; pin-rev $PIN; r14-rev $R14; r13-rev $R13; harness $(sha256sum < "$0" | cut -c1-64)"
say "[BLOCK $PIN] sha256 $(printf '%s\n' "$B" | sha256sum | cut -c1-64), $(wc -l <<< "$B") lines"
say "[BLOCK r14 $R14] sha256 $(printf '%s\n' "$B14" | sha256sum | cut -c1-64); [BLOCK r13 $R13] sha256 $(printf '%s\n' "$B13" | sha256sum | cut -c1-64)"
say "[TOOLS] find: $(command -v find) ($(find --version 2> /dev/null | head -n 1)); sha256sum: $(command -v sha256sum); git: $(git --version 2> /dev/null)"
say "[RESERVE] private directory $P (identity $P_ID); private file $PT created empty with noclobber (identity $PT_ID); $FIXED created by ln -T as its second link (absent beforehand; identity $FIXED_ID = private file, links $(nlinks "$PT")); writes go through the private name only; both names re-checked before and after each write, the fixed name before removal"
say "[EVIDENCE] $OUT created with noclobber on descriptor $EVFD, kept open; every line is written through it"
check v1-valid "$(run '' "$B")" "SUCC VERIFIED" 0 set 4
# d1: a stand-in for another shell's staging, made DURING the run by a separate process with the block's own mktemp template and a
# marker file. No block run reports it, so cleanup must leave it intact; the harness removes it last, by the path and identity
# that process printed as soon as mktemp returned (before the marker write, so a failed marker write still leaves both recorded).
D1REC=$(bash --noprofile --norc -c 'd=$(mktemp -d /tmp/afldb-r1-succ.XXXXXX) || exit 1; printf "%s %s\n" "$d" "$(stat -c %d:%i -- "$d" 2> /dev/null)"; echo foreign > "$d/marker"'); D1RC=$?
FOREIGN=${D1REC%% *}; FOREIGN_ID=${D1REC#* }; [ "$FOREIGN_ID" != "$D1REC" ] || FOREIGN_ID=
[ "$D1RC" = 0 ] && [ -n "$FOREIGN" ] && [ -n "$FOREIGN_ID" ] \
  || { say "STOP could not create the foreign stand-in${FOREIGN:+ ($FOREIGN; removed on exit only if its creation identity was reported: ${FOREIGN_ID:-none})}"; exit 2; }
D1PATH=$FOREIGN
say "[SETUP d1] foreign staging stand-in created mid-run by a separate process: $D1PATH (identity at creation $FOREIGN_ID)"
check v2-missing-revision "$(run '' "$(mut_rev "$B")")" "SUCC STOP" 1 unset 0
# v3: a valid tar from an earlier run at the r13 fixed path and an earlier verified extraction are both present
earlier_tar "$B"
E=$(run '' "$B"); track "$E"; ev "$(printf '== setup: earlier verified extraction\n'; sed 's/^/   /' <<< "$E")"
grep -q '^SUCC VERIFIED ' <<< "$E" && say "[SETUP] earlier verified extraction present: $(grep '^SUCC VERIFIED ' <<< "$E" | cut -d' ' -f3)"
say "[SETUP] earlier-run tar at $FIXED: $([ -s "$FIXED" ] && echo present || echo ABSENT)"
check v3-failed-archive-previous-tar "$(run '' "$(mut_clone "$B")")" "SUCC STOP" 1 unset 0
check v4-same-shell-valid-then-failed "$(run '' "$B" "$(mut_clone "$B")")" "SUCC STOP" 1 unset 4
check v5-wrong-manifest-pin "$(run '' "$(mut_pin "$B")")" "SUCC STOP" 1 unset 4
check v6-digest-expected-text-exit1 "$(run "$SHIM_DIGEST" "$B")" "SUCC STOP" 1 unset 4
check v7-enumeration-expected-text-exit1 "$(run "$SHIM_ENUM" "$B")" "SUCC STOP" 1 unset 4
check v8-extra-entry "$(run "$SHIM_EXTRA" "$B")" "SUCC STOP" 1 unset 4
earlier_tar "$B13"   # the r13 block's own earlier run: its tar holds the r13 revision's successor bytes
say "[SETUP c1] earlier-run tar at $FIXED rewritten through $PT from the r13 block's SREV: $([ -s "$FIXED" ] && echo present || echo ABSENT)"
check c1-r13-contrast-failed-archive "$(run '' "$(mut_clone "$B13")")" "SUCC VERIFIED" 0 set 4
check c2-r14-contrast-digest-exit1 "$(run "$SHIM_DIGEST" "$B14")" "SUCC VERIFIED" 0 set 4
check c3-r14-contrast-enumeration-exit1 "$(run "$SHIM_ENUM" "$B14")" "SUCC VERIFIED" 0 set 4
cleanup
say "[RESIDUE] directories the recorder saw this run's blocks create: $NTR; removed (rm returned 0 after a matching identity sample): $NRM; missing: $MISS; left: $LEFT; failing the type or identity checks: $BAD; HARNESS-SU reports without a creation record: $NOREC; tar link removed (rm returned 0 after a matching identity sample): $FIXED_RM; private directory removed: $PRIV_RM"
D1=FAIL; same_dir "$D1PATH" "$FOREIGN_ID" "$SU_RE" && [ "$(cat "$D1PATH/marker" 2> /dev/null)" = foreign ] && D1=PASS
say "SCENARIO d1-foreign-staging-survives-cleanup $D1 ($D1PATH $([ -d "$D1PATH" ] && echo present || echo GONE) after cleanup, identity $([ "$(ident "$D1PATH")" = "$FOREIGN_ID" ] && echo unchanged since creation || echo CHANGED))"
drop_foreign
say "[RESIDUE d1] stand-in removed by its reported path and identity (rm returned 0 after a matching sample): $D1RM; recorded path cleared: $([ -z "$FOREIGN" ] && echo yes || echo NO)"
EVB=no; evidence_bound && EVB=yes
say "[EVIDENCE] write errors: $EVERR; the file at the evidence path holds exactly the lines written through the descriptor: $EVB"
if [ "$NS" = 11 ] && [ "$NP" = 11 ] && [ "$NF" = 0 ] && [ "$NTR" -gt 0 ] && [ "$NRM" = "$NTR" ] && [ "$MISS" = 0 ] && [ "$LEFT" = 0 ] && [ "$BAD" = 0 ] \
   && [ "$NOREC" = 0 ] && [ "$FIXED_RM" = yes ] && [ "$PRIV_RM" = yes ] && [ "$D1" = PASS ] && [ "$D1RM" = yes ] && [ -z "$FOREIGN" ] && [ "$EVB" = yes ]; then
  say "SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0"
  [ "$EVERR" = no ] && exit 0
  echo "STOP the verdict line could not be written to the evidence file"; exit 1
else say "SUCC BLOCK TESTS RESULT FAIL scenarios=$NS pass=$NP fail=$NF created=$NTR removed=$NRM missing=$MISS left=$LEFT bad=$BAD no-record=$NOREC tar-removed=$FIXED_RM private-removed=$PRIV_RM d1=$D1 d1-removed=$D1RM evidence-bound=$EVB"; exit 1; fi
