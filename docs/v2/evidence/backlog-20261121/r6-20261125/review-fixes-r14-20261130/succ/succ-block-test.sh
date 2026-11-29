#!/usr/bin/env bash
# succ-block-test.sh (R6 r14, 30 Nov 2026; Astra r13 MED 3). Exercises the release RUNBOOK section 0 successor-staging block AS
# PRINTED, in Git Bash on the workstation. It reads the block from the RUNBOOK committed at <pin-rev> (never the working tree):
# the lines from the single '^SREV=' line up to the closing fence. Each scenario runs the block in a fresh
# 'bash --noprofile --norc' fed on stdin, followed by one probe line that reports the block's status and whether SUCC is set.
# The mutations are textual and named per scenario; the printed text is otherwise byte-for-byte what the owner would paste.
#   v1 valid revision, as printed                         -> four OK, SUCC VERIFIED, rc=0, SUCC set
#   v2 missing revision (SREV = 40 zeros)                 -> SUCC STOP, rc=1, SUCC unset, no OK line
#   v3 failed archive (clone path does not exist), with a valid tar from an earlier run at the r13 fixed path
#      /tmp/afldb-r1-succ.tar and an earlier verified extraction present -> SUCC STOP, rc=1, SUCC unset
#   v4 the same shell: v1, then v3                        -> VERIFIED, then STOP; at the end rc=1 and SUCC unset
#   v5 wrong manifest pin (expected digest = 64 zeros)     -> four OK, SUCC STOP, rc=1, SUCC unset
#   c1 CONTRAST: the r13 block (RUNBOOK at <r13-rev>) under v3's failure -> reproduces the defect: SUCC VERIFIED, rc=0
# Writes nothing outside a private evidence file and its own /tmp/afldb-r1-succ.* directories, which it removes (only the
# ones it created). The r13 fixed tar is created and removed by this harness only if it did not exist before.
# Usage: bash succ-block-test.sh <pin-rev> <r13-rev> <RID>   (clone: /d/dev/afldb, the block's own path)
set -uo pipefail; export LC_ALL=C
PIN=${1:?pin-rev}; R13=${2:?r13-rev}; RID=${3:?rid}; [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
CLONE=/d/dev/afldb
RB=docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || { echo "STOP no worktree"; exit 2; }
EV=$WT/docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r14-20261130/evidence/succ; mkdir -p "$EV"
OUT=$EV/$RID-run.txt; : > "$OUT"
FIXED=/tmp/afldb-r1-succ.tar
say() { printf '%s\n' "$*" | tee -a "$OUT"; }
block_at() { # REV -> the block text from the RUNBOOK at REV; STOP unless exactly one ^SREV= line
  local t; t=$(git -C "$CLONE" show "$1:$RB") || return 1
  [ "$(grep -c '^SREV=' <<< "$t")" = 1 ] || return 1
  awk '/^SREV=/{f=1} f&&/^```$/{exit} f{print}' <<< "$t"
}
B=$(block_at "$PIN") || { say "STOP cannot read one SREV block at $PIN"; exit 2; }
BC=$(block_at "$R13") || { say "STOP cannot read one SREV block at $R13"; exit 2; }
grep -q '<R14-' <<< "$B" && { say "STOP the block at $PIN still has an unfilled <R14-...> placeholder"; exit 2; }
PRE=$(ls -d /tmp/afldb-r1-succ.?????? 2> /dev/null | sort)
[ -e "$FIXED" ] && { say "STOP $FIXED exists (an earlier r13 staging?): move it aside first; this harness never overwrites or deletes it"; exit 2; }
FIXED_PRE=no
earlier_tar() { # BLOCK: write the earlier-run tar at the r13 fixed path from that block's own SREV and SD
  local srev sd; srev=$(sed -n 's/^SREV=//p' <<< "$1"); sd=$(sed -n 's/^SD=//p' <<< "$1")
  git -C "$CLONE" archive --format=tar --output="$FIXED" "$srev" "$sd" || { say "STOP could not create the earlier-run tar"; exit 2; }
}
PROBE='echo "HARNESS-STATE rc=$? succ=${SUCC-<unset>}"'
run() { printf '%s\n' "$@" "$PROBE" | bash --noprofile --norc 2>&1; }
mut_rev()   { sed 's/^SREV=.*/SREV=0000000000000000000000000000000000000000/' <<< "$1"; }
mut_clone() { sed 's#git -C /d/dev/afldb #git -C /d/dev/afldb-no-such-clone-r14 #' <<< "$1"; }
mut_pin()   { sed -E 's/= [0-9a-f]{64} \]/= 0000000000000000000000000000000000000000000000000000000000000000 ]/' <<< "$1"; }
NP=0; NF=0
check() { # NAME OUTPUT EXPECT-LAST EXPECT-RC EXPECT-SUCC(set|unset) EXPECT-OK-COUNT
  local n=$1 o=$2 last=$3 rc=$4 sc=$5 ok=$6 st gotlast gotrc gotsc gotok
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
say "== succ-block-test $RID $(date -u +%FT%TZ) $(hostname) bash $BASH_VERSION; clone $CLONE; pin-rev $PIN; r13-rev $R13; harness $(sha256sum < "$0" | cut -c1-64)"
say "[BLOCK $PIN] sha256 $(printf '%s\n' "$B" | sha256sum | cut -c1-64), $(wc -l <<< "$B") lines"
check v1-valid "$(run "$B")" "SUCC VERIFIED" 0 set 4
check v2-missing-revision "$(run "$(mut_rev "$B")")" "SUCC STOP" 1 unset 0
# v3: a valid tar from an earlier run at the r13 fixed path and an earlier verified extraction are both present
earlier_tar "$B"
E=$(run "$B"); grep -q '^SUCC VERIFIED ' <<< "$E" && say "[SETUP] earlier verified extraction present: $(grep '^SUCC VERIFIED ' <<< "$E" | cut -d' ' -f3)"
say "[SETUP] earlier-run tar at $FIXED: $([ -s "$FIXED" ] && echo present || echo ABSENT)"
check v3-failed-archive-previous-tar "$(run "$(mut_clone "$B")")" "SUCC STOP" 1 unset 0
check v4-same-shell-valid-then-failed "$(run "$B" "$(mut_clone "$B")")" "SUCC STOP" 1 unset 4
check v5-wrong-manifest-pin "$(run "$(mut_pin "$B")")" "SUCC STOP" 1 unset 4
earlier_tar "$BC"   # the r13 block's own earlier run: its tar holds the r13 revision's successor bytes
say "[SETUP c1] earlier-run tar at $FIXED rewritten from the r13 block's SREV: $([ -s "$FIXED" ] && echo present || echo ABSENT)"
check c1-r13-contrast-failed-archive "$(run "$(mut_clone "$BC")")" "SUCC VERIFIED" 0 set 4
# cleanup: only what this harness created
[ "$FIXED_PRE" = no ] && rm -f -- "$FIXED"
POST=$(ls -d /tmp/afldb-r1-succ.?????? 2> /dev/null | sort)
NEW=$(comm -13 <(printf '%s\n' "$PRE") <(printf '%s\n' "$POST") | sed '/^$/d')
[ -n "$NEW" ] && while IFS= read -r d; do rm -rf -- "$d"; done <<< "$NEW"
LEFT=$(comm -13 <(printf '%s\n' "$PRE") <(ls -d /tmp/afldb-r1-succ.?????? 2> /dev/null | sort) | sed '/^$/d' | wc -l)
say "[RESIDUE] new /tmp/afldb-r1-succ.* directories left: $LEFT; earlier-run tar $([ "$FIXED_PRE" = yes ] && echo 'pre-existed, untouched' || { [ -e "$FIXED" ] && echo LEFT || echo removed; })"
if [ "$NP" = 6 ] && [ "$NF" = 0 ] && [ "$LEFT" = 0 ]; then say "SUCC BLOCK TESTS RESULT PASS scenarios=6 pass=$NP fail=0"; exit 0
else say "SUCC BLOCK TESTS RESULT FAIL scenarios=6 pass=$NP fail=$NF residue=$LEFT"; exit 1; fi
