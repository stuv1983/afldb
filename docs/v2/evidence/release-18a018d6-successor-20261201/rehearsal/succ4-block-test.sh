#!/usr/bin/env bash
# succ4-block-test.sh (D4 successor packet, 1 Dec 2026). Adapted from the Astra-reviewed r15 harness succ-block-test.sh (R6 r15,
# review-fixes-r15-20261130/succ; Astra closed its findings at 378a9c65). Exercises the D4 RUNBOOK successor-staging block
# (SREV4/SD4/SU4/SM4/SN4/SUCC4) AS PRINTED, in Git Bash on the workstation. It reads the block from the RUNBOOK committed at
# <pin-rev> (never the working tree): the lines from the single '^SREV4=' line up to the closing fence. SREV4 and the manifest
# PIN are DISCOVERED from that block text (not taken as arguments) and printed. Each scenario runs the block in a fresh
# 'bash --noprofile --norc' fed on stdin. After each copy of a block a line reports that copy's $SU4 and $SU (and preserves its
# status); a final probe line reports the status and whether SUCC4 and SUCC are set.
# Two kinds of change, named per scenario: a textual mutation of the block (v2, v3, v5, n5a, n5b, n5c), or a SHIM: shell functions
# defined BEFORE the block, which leave the printed text byte-for-byte unchanged and change what one command does (v6, v7, v8, v9).
# Every run also starts with the RECORDER (round 5 of r15): a mktemp() function that runs the real mktemp with the same arguments,
# returns its output and status unchanged, and, as soon as the real mktemp has returned and before the block runs its next command,
# reports 'HARNESS-MK <path> <device:inode>' on stderr. It changes no block text and no command's result.
# The D4 directory holds the manifest plus 14 members (15 entries; CAND5 re-pin 8 Dec 2026 added r1-m119-migrate.sh; D4 amended 2 Dec 2026
# was 13 and 14, before that 11 and 12): a verified run prints fourteen ': OK' lines.
# C8 r7 (30 Dec 2026, A11): r1-writer-guard.sh is the sixteenth member (17 entries): sixteen OK lines, seventeen x. The next lines are history.
# C8 r3 (24 Dec 2026, B22; C8 r4 changes its bytes, not the count): r1-reboot-check.sh is the fifteenth member (16 entries): every count of a verified manifest is one more (15 OK lines, sixteen x,
# v9 14 (C8 r7: 15), v8 an 18th entry). The lines above and the CAND-M note below give the earlier counts as history.
# CAND-M RE-PIN (22 Dec 2026; owner decision D-R1b): NO executable change was needed or made. The re-pin changes the bytes and the manifest of the
# 14 members, not their number (the staged directory is still the manifest plus 14 members, 15 entries; the block still compares SN4 with fifteen x,
# which this harness asserts below), and the harness holds no CAND literal: SREV4 and the manifest pin are discovered from the RUNBOOK block at <pin-rev>
# (the RUNBOOK at <pin-rev> must carry the NEW SREV4 and pin: run this harness only after the re-pin's scripts commit exists and the RUNBOOK names it).
# The three CROSS contrasts (n5a-n5d) use the old r12 successor and the 17822b29 RUNBOOK, which the re-pin does not touch (OLD_SREV b83a7130, 5 entries
# and 4 members at SREV4 are asserted below). It cannot be run before SREV4 exists, so no run is claimed here.
#   v1  valid revision, as printed                                    -> sixteen OK, SUCC4 VERIFIED, rc=0, SUCC4 set
#   v2  SREV4 = 40 zeros (textual)                                    -> SUCC4 STOP, rc=1, SUCC4 unset, no OK line
#   v3  failed archive (clone path does not exist; textual), after v1 in the SAME shell (an earlier verified extraction present)
#                                                                      -> SUCC4 STOP, rc=1, SUCC4 unset (sixteen OK from the first copy)
#   v5  wrong manifest pin (expected digest = 64 zeros; textual)     -> sixteen OK, SUCC4 STOP, rc=1, unset
#   v6  SHIM digest: 'sha256sum' with no arguments prints the true digest, then exits 1 -> sixteen OK, STOP, rc=1, unset
#   v7  SHIM enumeration: 'find' and 'ls' print their true output, then exit 1          -> sixteen OK, STOP, rc=1, unset
#   v8  SHIM extra entry: 'tar' succeeds, then an 18th entry appears in the directory    -> sixteen OK, STOP, rc=1, unset
#   v9  SHIM missing member: 'tar' succeeds, then one member is deleted                 -> ten OK, STOP, rc=1, unset
#   n5a CROSS: SREV4 = the old successor SREV (textual); the D4 directory does not exist there -> no OK, STOP, rc=1, unset
#   n5b CROSS: the manifest pin = the old successor's manifest pin (textual)            -> sixteen OK, STOP, rc=1, unset
#   n5c CROSS: SD4 = the old r12 successor path (textual; it exists at SREV4, 5 entries, 4 members) -> four OK, STOP, rc=1, unset
#   n5d CROSS: in ONE shell, the HISTORICAL section-0 block (RUNBOOK of release 17822b29 at <pin-rev>, '^SREV=' to the fence; it
#      legitimately prints SUCC VERIFIED and sets SUCC), then a probe of a new section-4 row's selector
#      [ -n "${SUCC4:-}" ] && [ -f "$SUCC4/r1-p2-ff.sh" ] && echo ROW-SELECTS || echo ROW-STOP
#                                                                      -> SUCC VERIFIED, four OK, SUCC unchanged-set, SUCC4 unset, ROW-STOP
#   d1  a stand-in for another shell's staging directory, created mid-run (after v1) by a separate process with the block's mktemp
#      template (/tmp/afldb-d4-succ.XXXXXX) and a marker file -> still present and intact after cleanup; then the harness runs rm on
#      it once, by the path and identity that process reported (it reports both as soon as mktemp returns, before the marker
#      write), after a matching sample
#
# Files and descriptors (r15 round 6). Bash noclobber ('set -C') opens a path that stat finds absent with O_CREAT|O_EXCL; a path it
# finds as a regular file is refused; only a path it finds as a NON-regular object is opened without O_EXCL, and then the
# descriptor refers to that non-regular object. So when a noclobber open in THIS shell succeeds and fstat on the descriptor reports
# a regular file, this open created that file. The harness creates the evidence file that way, keeps the creating descriptor open,
# and takes its identity and link count from the descriptor with 'stat -' (fstat on standard input). Directories cannot be created
# through a descriptor in bash: their first identity is a sample of the name just after mktemp returns (residual a).
#
# What this harness may remove, and how it knows it made it. It never lists /tmp to decide what to delete.
#   * A staging directory, only if the recorder reported creating it in one of this invocation's block runs (a D4 block's
#     /tmp/afldb-d4-succ.XXXXXX, or, in n5d only, the historical block's /tmp/afldb-r1-succ.XXXXXX). Its identity is the one the
#     recorder sampled by name as soon as the real mktemp returned. Each HARNESS-SU report must name a recorded path, or that report
#     is counted and the run FAILs. At cleanup the path must still match a staging template, not be a link, with the recorded identity.
#   * The d1 stand-in, only by the path and identity its creating process reported.
# A mismatch at cleanup leaves the directory in place, counts it, and FAILs the run (exit 1, never 0).
# Residual windows (stated, not closed). Bash cannot remove or create a directory through a handle, and rm resolves names:
#   (a) each DIRECTORY's first identity is sampled by name just after mktemp returns: every staging directory (the recorder) and the
#       d1 stand-in (its creating process). A process that replaces the directory in that interval is recorded as the created one;
#   (b) after any matching re-check, a replacement made before the rm that follows can still be removed;
#   (c) for a directory, rm returning 0 after a matching sample shows only that rm returned 0 (rm -f also succeeds if the name has
#       gone).
# Each needs a process allowed to replace the entry: the same user or root. The harness guards against accidental reuse of a name
# by other runs and shells, not against a hostile same-user process.
# Evidence (r15 round 6): <RID>-run.txt is created on a kept noclobber descriptor (above); every evidence line is written through
# it, never by reopening the path. The file is BOUND when no write failed, the name still has the descriptor's identity (sampled
# before and after the byte comparison), the descriptor reports one link, and cmp finds the bytes at the name equal to the lines
# written. It is checked before the verdict line and again after it. The verdict line goes to the evidence file first; stdout shows
# 'RESULT PASS' only after the second check succeeds, immediately before exit 0. If that check fails, stdout shows 'RESULT FAIL'
# and the exit is 1, and the evidence file may then hold a PASS line: a saved PASS line stands only with caller exit 0. An existing
# RID is refused before any open. Until the evidence file exists, say() writes to stdout only.
# A secret-scan line (a grep of the evidence text written by this run only, not a repository scan) precedes the verdict; a match
# fails the run. Cleanup also runs on an early exit (trap EXIT). Writes nothing else outside its evidence file and the staging
# directories it removes.
# Usage: bash succ4-block-test.sh <pin-rev> <RID>   (clone: /d/dev/afldb, the block's own path)
set -uo pipefail; export LC_ALL=C
PIN_REV=${1:?pin-rev}; RID=${2:?rid}
[[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
CLONE=/d/dev/afldb
RB=docs/v2/evidence/release-18a018d6-successor-20261201/RUNBOOK.md
OLD_RB=docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md
OLD_SREV=b83a71307e53f82ba92d1d113ea10cfb1c84df9d
OLD_PIN=55944fa3b2b460059767543500b48edac586da8c033045137c0a6fc3af5ee383
OLD_SD=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || { echo "STOP no worktree"; exit 2; }
EV=$WT/docs/v2/evidence/release-18a018d6-successor-20261201/evidence/succ4
OUT=$EV/$RID-run.txt
SU_RE='^/tmp/afldb-(d4|r1)-succ\.[A-Za-z0-9]{6}$'
EVFD=; EV_ID=; EVTXT=; EVERR=no   # EVFD and EV_ID are set only after this shell has itself created OUT (below)
ev() { # TEXT: append TEXT and a newline to the evidence file through the descriptor that created it, never by its path
  [ -n "$EVFD" ] || return 0
  printf '%s\n' "$1" >&"$EVFD" || EVERR=yes
  EVTXT+="$1"$'\n'
}
say() { printf '%s\n' "$*"; ev "$*"; }
ident() { stat -c '%d:%i' -- "$1" 2> /dev/null; }     # PATH -> device:inode of the object now at PATH (empty if none)
fd_ident() { stat -c '%d:%i' - <&"$1" 2> /dev/null; } # FD -> device:inode of the object the descriptor refers to (fstat)
fd_links() { stat -c '%h' - <&"$1" 2> /dev/null; }    # FD -> its link count (fstat)
fd_type() { stat -c '%F' - <&"$1" 2> /dev/null; }     # FD -> its file type (fstat)
evidence_bound() { # no write failed; the name OUT still has the creating descriptor's identity, before and after an exact byte
                   # comparison (cmp, so NUL bytes count) with the lines written through it; the descriptor reports one link
  [ "$EVERR" = no ] && [ ! -L "$OUT" ] && [ "$(ident "$OUT")" = "$EV_ID" ] && [ "$(fd_links "$EVFD")" = 1 ] \
    && cmp -s -- "$OUT" <(printf '%s' "$EVTXT") && [ ! -L "$OUT" ] && [ "$(ident "$OUT")" = "$EV_ID" ]
}
same_dir() { # PATH ID REGEX: PATH matches REGEX and is now a directory, not a link, with identity ID
  local id; [[ $1 =~ $3 ]] && [ -d "$1" ] && [ ! -L "$1" ] && id=$(ident "$1") && [ -n "$2" ] && [ "$id" = "$2" ]
}
block_at() { # REV PATH MARK -> the block text from the RUNBOOK at REV; fails unless exactly one ^MARK line
  local t; t=$(git -C "$CLONE" show "$1:$2") || return 1
  [ "$(grep -c "^$3" <<< "$t")" = 1 ] || return 1
  awk -v m="^$3" '$0 ~ m{f=1} f&&/^```$/{exit} f{print}' <<< "$t"
}
B=$(block_at "$PIN_REV" "$RB" 'SREV4=') || { say "STOP cannot read one SREV4 block at $PIN_REV"; exit 2; }
OLDB=$(block_at "$PIN_REV" "$OLD_RB" 'SREV=') || { say "STOP cannot read one historical SREV block at $PIN_REV"; exit 2; }
# SREV4, SD4 and the manifest pin come from the block text itself.
SREV4=$(sed -n 's/^SREV4=//p' <<< "$B"); SD4=$(sed -n 's/^SD4=//p' <<< "$B")
PINS=$(grep -oE '"\$\{SM4:0:64\}" = [0-9a-f]{64} \]' <<< "$B")
[ "$(wc -l <<< "$PINS")" = 1 ] && [ -n "$PINS" ] || { say "STOP the block at $PIN_REV does not hold exactly one manifest pin comparison"; exit 2; }
PINV=$(sed -E 's/.* = ([0-9a-f]{64}) \]$/\1/' <<< "$PINS")
[[ $SREV4 =~ ^[0-9a-f]{40}$ ]] || { say "STOP SREV4 in the block at $PIN_REV is not 40 hex characters (unfilled placeholder?): $SREV4"; exit 2; }
[[ $PINV =~ ^[0-9a-f]{64}$ ]] || { say "STOP the manifest pin in the block at $PIN_REV is not 64 hex characters (unfilled placeholder?)"; exit 2; }
[ -n "$SD4" ] || { say "STOP no SD4 line in the block at $PIN_REV"; exit 2; }
grep -qF '"$SN4" = xxxxxxxxxxxxxxxxx ]' <<< "$B" || { say "STOP the block at $PIN_REV does not compare the entry count with exactly seventeen x"; exit 2; }
# Preconditions that make each CROSS contrast meaningful (read-only git on the clone).
git -C "$CLONE" cat-file -e "$SREV4^{commit}" 2> /dev/null || { say "STOP SREV4 $SREV4 is not a commit in $CLONE"; exit 2; }
git -C "$CLONE" cat-file -e "$SREV4:$SD4" 2> /dev/null || { say "STOP the D4 directory $SD4 does not exist at SREV4 $SREV4"; exit 2; }
git -C "$CLONE" cat-file -e "$OLD_SREV^{commit}" 2> /dev/null || { say "STOP the old successor SREV $OLD_SREV is not a commit in $CLONE"; exit 2; }
if git -C "$CLONE" cat-file -e "$OLD_SREV:$SD4" 2> /dev/null; then say "STOP the D4 directory exists at the old SREV $OLD_SREV: n5a would not be a cross contrast"; exit 2; fi
OLD_N=$(git -C "$CLONE" ls-tree --name-only "$SREV4:$OLD_SD" 2> /dev/null | wc -l)
OLD_M=$(git -C "$CLONE" show "$SREV4:$OLD_SD/SHA256SUMS" 2> /dev/null | wc -l)
[ "$OLD_N" = 5 ] && [ "$OLD_M" = 4 ] || { say "STOP the old r12 successor path at SREV4 has $OLD_N entries and $OLD_M manifest lines (expected 5 and 4): n5c would not be the intended contrast"; exit 2; }

# --- what this invocation owns
TRACKED=(); TRACKID=(); NOREC=0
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
}
FOREIGN=; FOREIGN_ID=; D1PATH=; D1RM=no
drop_foreign() { # remove the d1 stand-in by its reported path and identity, once: the recorded path is cleared first
  local d=$FOREIGN; FOREIGN=
  [ -n "$d" ] && same_dir "$d" "$FOREIGN_ID" "$SU_RE" && rm -rf -- "$d" && D1RM=yes
  return 0
}
trap 'cleanup; drop_foreign' EXIT
# Create the evidence file with noclobber and keep the creating descriptor; every evidence line goes through it.
if ! mkdir -p "$EV"; then say "STOP cannot create $EV"; exit 2; fi
if [ -e "$OUT" ] || [ -L "$OUT" ]; then
  say "STOP evidence file $OUT exists (use a new RID): it is not opened or changed"; exit 2
fi
EVN=
if ! { set -C; exec {EVN}> "$OUT"; } 2> /dev/null; then set +C; say "STOP evidence file $OUT could not be created as a new file: nothing overwritten"; exit 2; fi
set +C
if [ "$(fd_type "$EVN")" != "regular empty file" ] || [ "$(fd_links "$EVN")" != 1 ]; then
  exec {EVN}>&-; say "STOP the descriptor opened at $OUT is not a new regular empty file with one link: this shell did not create it; left in place"; exit 2
fi
EV_ID=$(fd_ident "$EVN"); [ -n "$EV_ID" ] || { exec {EVN}>&-; say "STOP the identity of the evidence file could not be read from its descriptor"; exit 2; }
EVFD=$EVN

MKREC='mktemp() { local __d __rc; __d=$(command mktemp "$@"); __rc=$?; [ $__rc -eq 0 ] || return $__rc; printf "HARNESS-MK %s %s\n" "$__d" "$(command stat -c %d:%i -- "$__d" 2> /dev/null)" >&2; printf "%s\n" "$__d"; }'
SUPROBE='__hrc=$?; echo "HARNESS-SU ${SU4-}"; echo "HARNESS-SU ${SU-}"; (exit $__hrc)'
PROBE='echo "HARNESS-STATE rc=$? succ4=${SUCC4-<unset>} succ=${SUCC-<unset>}"'
ROWPROBE='[ -n "${SUCC4:-}" ] && [ -f "$SUCC4/r1-p2-ff.sh" ] && echo ROW-SELECTS || echo ROW-STOP'
run() { # PRELUDE BLOCK... : the recorder, the prelude (shims or empty), then each block followed by its SU lines, then the probe
  local pre=$1 b; shift
  { printf '%s\n' "$MKREC"; [ -n "$pre" ] && printf '%s\n' "$pre"; for b in "$@"; do printf '%s\n' "$b" "$SUPROBE"; done; printf '%s\n' "$PROBE"; } \
    | bash --noprofile --norc 2>&1
}
SHIM_DIGEST='sha256sum() { if [ $# -eq 0 ]; then command sha256sum; return 1; fi; command sha256sum "$@"; }'
SHIM_ENUM='find() { command find "$@"; return 1; }; ls() { command ls "$@"; return 1; }'
SHIM_EXTRA='tar() { command tar "$@" || return; : > "$SU4/x/$SD4/extra-d4"; }'
SHIM_MISSING='tar() { command tar "$@" || return; rm -f -- "$SU4/x/$SD4/r1-rawhead.sh"; }'
ZERO40=0000000000000000000000000000000000000000
ZERO64=0000000000000000000000000000000000000000000000000000000000000000
mut_rev()   { sed "s/^SREV4=.*/SREV4=$ZERO40/" <<< "$1"; }
mut_old()   { sed "s/^SREV4=.*/SREV4=$OLD_SREV/" <<< "$1"; }
mut_clone() { sed 's#git -C /d/dev/afldb #git -C /d/dev/afldb-no-such-clone-d4 #' <<< "$1"; }
mut_pin()   { sed -E "s/= [0-9a-f]{64} \]/= $ZERO64 ]/" <<< "$1"; }
mut_pinold() { sed -E "s/= [0-9a-f]{64} \]/= $OLD_PIN ]/" <<< "$1"; }
mut_sd()    { sed "s#^SD4=.*#SD4=$OLD_SD#" <<< "$1"; }
NP=0; NF=0; NS=0
check() { # NAME OUTPUT EXPECT-LAST EXPECT-RC EXPECT-SUCC4(set|unset) EXPECT-OK-COUNT [EXPECT-SUCC(set|unset), default unset] [LINE-PRESENT] [LINE-ABSENT]
  local n=$1 o=$2 last=$3 rc=$4 sc=$5 ok=$6 sco=${7:-unset} yes=${8:-} no=${9:-} st gotlast gotrc gotsc gotsco gotok line=ok
  track "$o"; NS=$((NS+1))
  st=$(grep '^HARNESS-STATE ' <<< "$o" | tail -n 1)
  gotlast=$(grep -E '^SUCC4? (VERIFIED|STOP)' <<< "$o" | tail -n 1 | cut -d' ' -f1-2)
  gotrc=$(sed -E 's/^HARNESS-STATE rc=([0-9]+) .*/\1/' <<< "$st")
  case $st in *' succ4=<unset> succ='*) gotsc=unset;; *) gotsc=set;; esac
  case $st in *' succ=<unset>') gotsco=unset;; *) gotsco=set;; esac
  gotok=$(grep -c ': OK$' <<< "$o")
  [ -z "$yes" ] || grep -qx -- "$yes" <<< "$o" || line=no
  [ -z "$no" ] || ! grep -qx -- "$no" <<< "$o" || line=no
  ev "$(printf '== %s\n' "$n"; sed 's/^/   /' <<< "$o")"
  if [ "$gotlast" = "$last" ] && [ "$gotrc" = "$rc" ] && [ "$gotsc" = "$sc" ] && [ "$gotsco" = "$sco" ] && [ "$gotok" = "$ok" ] && [ "$line" = ok ]; then
    NP=$((NP+1)); say "SCENARIO $n PASS last='$gotlast' rc=$gotrc succ4=$gotsc succ=$gotsco ok-lines=$gotok${yes:+ line-present='$yes'}${no:+ line-absent='$no'}"
  else NF=$((NF+1)); say "SCENARIO $n FAIL got last='$gotlast' rc=$gotrc succ4=$gotsc succ=$gotsco ok-lines=$gotok lines-ok=$line; expected '$last' rc=$rc succ4=$sc succ=$sco ok-lines=$ok${yes:+ line-present='$yes'}${no:+ line-absent='$no'}"; fi
}
say "== succ4-block-test $RID $(date -u +%FT%TZ) $(hostname) bash $BASH_VERSION; clone $CLONE; pin-rev $PIN_REV; harness $(sha256sum < "$0" | cut -c1-64)"
say "[DISCOVERED from the block at $PIN_REV] SREV4=$SREV4 PIN=$PINV SD4=$SD4"
say "[BLOCK $PIN_REV] sha256 $(printf '%s\n' "$B" | sha256sum | cut -c1-64), $(wc -l <<< "$B") lines; [HISTORICAL BLOCK $PIN_REV:$OLD_RB] sha256 $(printf '%s\n' "$OLDB" | sha256sum | cut -c1-64), $(wc -l <<< "$OLDB") lines"
say "[CROSS inputs] old SREV $OLD_SREV (no D4 directory there); old pin $OLD_PIN; old path $OLD_SD at SREV4: $OLD_N entries, $OLD_M manifest lines"
say "[TOOLS] find: $(command -v find) ($(find --version 2> /dev/null | head -n 1)); sha256sum: $(command -v sha256sum); git: $(git --version 2> /dev/null)"
say "[EVIDENCE] $OUT created by this shell with noclobber on descriptor $EVFD, kept open (identity $EV_ID from the descriptor); every line is written through it"
check v1-valid "$(run '' "$B")" "SUCC4 VERIFIED" 0 set 16
# d1: a stand-in for another shell's staging, made DURING the run by a separate process with the block's own mktemp template and a
# marker file. No block run reports it, so cleanup must leave it intact; the harness removes it last, by the path and identity
# that process printed as soon as mktemp returned (before the marker write, so a failed marker write still leaves both recorded).
D1REC=$(bash --noprofile --norc -c 'd=$(mktemp -d /tmp/afldb-d4-succ.XXXXXX) || exit 1; printf "%s %s\n" "$d" "$(stat -c %d:%i -- "$d" 2> /dev/null)"; echo foreign > "$d/marker"'); D1RC=$?
FOREIGN=${D1REC%% *}; FOREIGN_ID=${D1REC#* }; [ "$FOREIGN_ID" != "$D1REC" ] || FOREIGN_ID=
[ "$D1RC" = 0 ] && [ -n "$FOREIGN" ] && [ -n "$FOREIGN_ID" ] \
  || { say "STOP could not create the foreign stand-in${FOREIGN:+ ($FOREIGN; removed on exit only if its creation identity was reported: ${FOREIGN_ID:-none})}"; exit 2; }
D1PATH=$FOREIGN
say "[SETUP d1] foreign staging stand-in created mid-run by a separate process: $D1PATH (identity at creation $FOREIGN_ID)"
check v2-missing-revision "$(run '' "$(mut_rev "$B")")" "SUCC4 STOP" 1 unset 0
# v3: an earlier verified extraction is present in the SAME shell (v1's block first), then the failed-archive copy.
check v3-same-shell-valid-then-failed-archive "$(run '' "$B" "$(mut_clone "$B")")" "SUCC4 STOP" 1 unset 16
check v5-wrong-manifest-pin "$(run '' "$(mut_pin "$B")")" "SUCC4 STOP" 1 unset 16
check v6-digest-expected-text-exit1 "$(run "$SHIM_DIGEST" "$B")" "SUCC4 STOP" 1 unset 16
check v7-enumeration-expected-text-exit1 "$(run "$SHIM_ENUM" "$B")" "SUCC4 STOP" 1 unset 16
check v8-extra-entry "$(run "$SHIM_EXTRA" "$B")" "SUCC4 STOP" 1 unset 16
check v9-missing-member "$(run "$SHIM_MISSING" "$B")" "SUCC4 STOP" 1 unset 15
check n5a-cross-old-srev-no-d4-directory "$(run '' "$(mut_old "$B")")" "SUCC4 STOP" 1 unset 0
check n5b-cross-old-manifest-pin "$(run '' "$(mut_pinold "$B")")" "SUCC4 STOP" 1 unset 16
check n5c-cross-old-r12-successor-path "$(run '' "$(mut_sd "$B")")" "SUCC4 STOP" 1 unset 4
# n5d: the historical block verifies the OLD successor (SUCC set) but cannot satisfy a new row's selector (SUCC4 stays unset).
check n5d-cross-historical-block-then-new-row-selector "$(run '' "$OLDB" "$ROWPROBE")" "SUCC VERIFIED" 0 unset 4 set ROW-STOP ROW-SELECTS
cleanup
say "[RESIDUE] directories the recorder saw this run's blocks create: $NTR; removed (rm returned 0 after a matching identity sample): $NRM; missing: $MISS; left: $LEFT; failing the type or identity checks: $BAD; HARNESS-SU reports without a creation record: $NOREC"
D1=FAIL; same_dir "$D1PATH" "$FOREIGN_ID" "$SU_RE" && [ "$(cat "$D1PATH/marker" 2> /dev/null)" = foreign ] && D1=PASS
say "SCENARIO d1-foreign-staging-survives-cleanup $D1 ($D1PATH $([ -d "$D1PATH" ] && echo present || echo GONE) after cleanup, identity $([ "$(ident "$D1PATH")" = "$FOREIGN_ID" ] && echo unchanged since creation || echo CHANGED))"
drop_foreign
say "[RESIDUE d1] stand-in removed by its reported path and identity (rm returned 0 after a matching sample): $D1RM; recorded path cleared: $([ -z "$FOREIGN" ] && echo yes || echo NO)"
# Secret scan: the evidence text this run wrote (credential-shaped URLs, private-key headers, key=value secrets, AWS key ids).
SECRETS=$(grep -c -i -E '(postgres(ql)?://[^[:space:]/@]+:[^[:space:]/@]+@)|(BEGIN [A-Z ]*PRIVATE KEY)|((password|passwd|secret|api[_-]?key|token)[[:space:]]*[=:][[:space:]]*[^[:space:]]{6,})|(AKIA[0-9A-Z]{16})' <<< "$EVTXT")
say "[SECRET SCAN] credential-shaped matches in the evidence text written by this run (not a repository scan): ${SECRETS:-unread}"
EVB=no; evidence_bound && EVB=yes
say "[EVIDENCE] before the verdict: write errors: $EVERR; the name still has the creating descriptor's identity and holds exactly the bytes written through it: $EVB"
TOTAL=$((NS+1)); GOT=$NP; [ "$D1" = PASS ] && GOT=$((GOT+1))
if [ "$NS" = 12 ] && [ "$NP" = 12 ] && [ "$NF" = 0 ] && [ "$GOT" = "$TOTAL" ] && [ "$NTR" -gt 0 ] && [ "$NRM" = "$NTR" ] && [ "$MISS" = 0 ] && [ "$LEFT" = 0 ] && [ "$BAD" = 0 ] \
   && [ "$NOREC" = 0 ] && [ "$D1" = PASS ] && [ "$D1RM" = yes ] && [ -z "$FOREIGN" ] && [ "${SECRETS:-x}" = 0 ] && [ "$EVB" = yes ]; then
  # The verdict line goes to the evidence file first; stdout shows PASS only once the file is still bound after that line.
  V="SUCC4 HARNESS RESULT PASS ($GOT of $TOTAL)"
  ev "$V"
  if evidence_bound; then printf '%s\n' "$V"; exit 0; fi
  echo "SUCC4 HARNESS RESULT FAIL the evidence file is not bound after the verdict line (write errors: $EVERR); any PASS line in it does not stand"; exit 1
else say "SUCC4 HARNESS RESULT FAIL ($GOT of $TOTAL) checks=$NS pass=$NP fail=$NF created=$NTR removed=$NRM missing=$MISS left=$LEFT bad=$BAD no-record=$NOREC d1=$D1 d1-removed=$D1RM secret-matches=${SECRETS:-unread} evidence-bound=$EVB"; exit 1; fi
