#!/usr/bin/env bash
# succ-block-test.sh (R6 r15, 30 Nov 2026; Astra r14 MED 1 and MED 2; round 3: re-review LOW 1 and INFO; round 4: Astra's MED and
# two LOW at 8fe09e29; round 5: Astra's MED and two LOW at 148e79b8; round 6: Astra's MED 1 and evidence/wording points at
# 59647fda). Exercises the release RUNBOOK section 0 successor-staging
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
#   v3 failed archive (clone path does not exist), with a valid tar from an earlier r13 run (from the r13 block's own SREV; the
#      r13 block is the only one that writes it) at the r13 fixed path /tmp/afldb-r1-succ.tar and an earlier verified extraction
#      present -> SUCC STOP, rc=1, SUCC unset
#   v4 the same shell: v1, then v3                                   -> VERIFIED, then STOP; at the end rc=1 and SUCC unset
#   v5 wrong manifest pin (expected digest = 64 zeros)                -> four OK, SUCC STOP, rc=1, SUCC unset
#   v6 SHIM digest: 'sha256sum' with no arguments prints the true digest, then exits 1 -> four OK, SUCC STOP, rc=1, SUCC unset
#   v7 SHIM enumeration: 'find' and 'ls' print their true output, then exit 1          -> four OK, SUCC STOP, rc=1, SUCC unset
#   v8 SHIM extra entry: 'tar' succeeds, then a sixth file appears in the successor directory -> four OK, SUCC STOP, rc=1
#   c1 CONTRAST: the r13 block (RUNBOOK at <r13-rev>) under v3's failure -> reproduces r13 MED 3: SUCC VERIFIED, rc=0
#   c2 CONTRAST: the r14 block (RUNBOOK at <r14-rev>) under v6's shim   -> reproduces r14 MED 1 (digest): SUCC VERIFIED, rc=0
#   c3 CONTRAST: the r14 block under v7's shim                          -> reproduces r14 MED 1 (entry count): SUCC VERIFIED, rc=0
#   d1 a stand-in for another shell's staging directory, created mid-run (after v1) by a separate process with the block's mktemp
#      template and a marker file -> still present and intact after cleanup; then the harness runs rm on it once, by the path and
#      identity that process reported (it reports both as soon as mktemp returns, before the marker write), after a matching sample
#
# Files and descriptors (round 6, Astra's MED 1 at 59647fda). Bash noclobber ('set -C') opens a path that stat finds absent with
# O_CREAT|O_EXCL; a path it finds as a regular file is refused; only a path it finds as a NON-regular object is opened without
# O_EXCL, and then the descriptor refers to that non-regular object. So when a noclobber open in THIS shell succeeds and fstat on
# the descriptor reports a regular file, this open created that file. The harness creates the private tar file and the evidence
# file that way, keeps each creating descriptor open, and takes each file's identity and link count from the descriptor with
# 'stat -' (fstat on standard input). Directories cannot be created through a descriptor in bash: their first identity is a sample
# of the name just after mktemp returns (residual a).
#
# What this harness may remove, and how it knows it made it. It never lists /tmp to decide what to delete.
#   * A staging directory, only if the recorder reported creating it in one of this invocation's block runs. Its identity is the
#     one the recorder sampled by name as soon as the real mktemp returned. Each HARNESS-SU report must name a recorded path, or
#     that report is counted and the run FAILs. At cleanup the path must still be a /tmp/afldb-r1-succ.XXXXXX directory, not a
#     link, with the recorded identity.
#   * The r13 fixed tar /tmp/afldb-r1-succ.tar, only as a second name of the file this shell created in the harness's private
#     directory (mktemp -d /tmp/afldb-r15h.XXXXXX). Before any scenario and before anything else is written, the harness creates
#     the private file on a kept descriptor (above), then the fixed name with 'ln -T': link(2) creates the name only if no object
#     of any type (file, FIFO, device, link, directory) has it, and the harness never opens an existing object there. 'ln' links
#     whatever the private NAME then resolves to, so the fixed name is claimed only if its identity, sampled by name, equals the
#     identity from the creating descriptor and that descriptor reports exactly two links. The one archive write goes THROUGH THE
#     CREATING DESCRIPTOR (git archive's standard output), not through any name. At cleanup each name is removed only after a
#     matching sample, and the verdict needs the descriptor's link count to fall to 1 after the fixed name and to 0 after the
#     private name: the file this shell created has lost both names.
#   * The d1 stand-in, only by the path and identity its creating process reported.
# Outcomes of a mismatch, each FAILs or STOPs the run (exit 1 or 2, never 0):
#   * the tar, checked before the write: STOP before writing; the fixed name is left in place (no longer treated as owned).
#   * the tar, checked after the write or before c1 reads it: STOP; the write went to the created file through its descriptor;
#     the fixed name is left in place.
#   * the tar at cleanup: the fixed name is left in place (or the link count does not fall), 'tar link removed' is no; FAIL.
#   * a staging directory or d1 at cleanup: left in place and counted (failing the checks, or missing if already absent); FAIL.
# Residual windows (stated, not closed). Bash cannot remove or create a directory through a handle, and rm and ln resolve names:
#   (a) each DIRECTORY's first identity is sampled by name just after mktemp returns: every staging directory (the recorder), the
#       d1 stand-in (its creating process) and the harness's private directory. A process that replaces the directory in that
#       interval is recorded as the created one;
#   (b) after any matching re-check, a replacement made before the rm or ln that follows can still be removed or linked;
#   (c) for a directory, rm returning 0 after a matching sample shows only that rm returned 0 (rm -f also succeeds if the name has
#       gone); for the tar the falling link count on the creating descriptor shows its names went;
#   (d) the private directory is guarded only by its location and mode: on Git Bash /tmp is mounted noacl and is the user's own
#       Windows temp, whose ACL keeps out other users, not the same user, who can replace the private file's name.
# Each needs a process allowed to replace the entry: the same user or root. The harness guards against accidental reuse of a name
# by other runs and shells, not against a hostile same-user process.
# Evidence (round 6, Astra's points at 59647fda): <RID>-run.txt is created on a kept noclobber descriptor (above); every evidence
# line is written through it, never by reopening the path. The file is BOUND when no write failed, the name still has the
# descriptor's identity (sampled before and after the byte comparison), the descriptor reports one link, and cmp finds the bytes at
# the name equal to the lines written. It is checked before the verdict line and again after it. The verdict line goes to the
# evidence file first; stdout shows 'RESULT PASS' only after the second check succeeds, immediately before exit 0. If that check
# fails, stdout shows 'RESULT FAIL' and the exit is 1, and the evidence file may then hold a PASS line: a saved PASS line stands
# only with caller exit 0. An existing RID is refused before any open. Until the evidence file exists, say() writes to stdout only.
# Cleanup also runs on an early exit (trap EXIT). Writes nothing else outside its private evidence files.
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
P=; P_ID=; PT=; PT_ID=; PFD=; PRIV_RM=no; PT_RM=no; FIXED_OWNED=no; FIXED_ID=; FIXED_RM=no; TAR_WRITTEN=no; LINKS_END=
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
  # The tar: each name only after a matching sample; the verdict from the creating descriptor's link count (2 -> 1 -> 0).
  if [ "$FIXED_OWNED" = yes ]; then
    if same_file "$FIXED" "$FIXED_ID" && rm -f -- "$FIXED" && [ "$(fd_links "$PFD")" = 1 ]; then FIXED_RM=yes
    else say "[RESIDUE] $FIXED: not removed as the file this shell created (identity $FIXED_ID): it is no longer that file, rm failed, or the created file's link count did not fall to 1 (now $(fd_links "$PFD"))"; fi
  fi
  if [ -n "$P" ]; then
    if [ -n "$PT" ] && { [ -e "$PT" ] || [ -L "$PT" ]; }; then
      if [ -n "$PT_ID" ] && same_file "$PT" "$PT_ID" && rm -f -- "$PT"; then PT_RM=yes
      else say "[RESIDUE] private file $PT left in place: not the file this shell created (identity ${PT_ID:-unreadable}), or rm failed"; fi
    fi
    [ -n "$PFD" ] && { LINKS_END=$(fd_links "$PFD"); exec {PFD}>&-; PFD=; }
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
# Reserve the fixed tar name: a private directory, a file this shell creates there on a kept descriptor (in this shell, never in
# a subshell or command substitution, so the descriptor stays open here), then the fixed name as a second link to that file.
P=$(mktemp -d /tmp/afldb-r15h.XXXXXX) || { P=; say "STOP could not create the harness's private directory: nothing written"; exit 2; }
P_ID=$(ident "$P"); [ -n "$P_ID" ] || { say "STOP the identity of the private directory $P could not be read: it is left in place, nothing else written"; exit 2; }
PT=$P/t.tar
if [ -e "$PT" ] || [ -L "$PT" ]; then say "STOP the private name $PT is occupied before the create: left in place"; exit 2; fi
{ set -C; exec {PFD}> "$PT"; } 2> /dev/null || { set +C; PFD=; say "STOP could not create the private file $PT: nothing else written"; exit 2; }
set +C
if [ "$(fd_type "$PFD")" != "regular empty file" ] || [ "$(fd_links "$PFD")" != 1 ]; then
  say "STOP the descriptor opened at $PT is not a new regular empty file with one link ($(fd_type "$PFD"), links $(fd_links "$PFD")): this shell did not create it; it is left in place"; PT=; exit 2
fi
PT_ID=$(fd_ident "$PFD"); [ -n "$PT_ID" ] || { say "STOP the identity of the created file could not be read from its descriptor"; exit 2; }
if [ -e "$FIXED" ] || [ -L "$FIXED" ] || ! ln -T -- "$PT" "$FIXED" 2> /dev/null; then
  say "STOP $FIXED already exists (an earlier r13 staging, another harness run, a FIFO, a link or any other object) or could not be linked: this harness never opens, writes or deletes it; only its own private directory was written, and it is removed on exit"; exit 2
fi
FIXED_ID=$(ident "$FIXED")
if [ -n "$FIXED_ID" ] && [ "$FIXED_ID" = "$PT_ID" ] && same_file "$FIXED" "$PT_ID" && [ "$(fd_links "$PFD")" = 2 ]; then FIXED_OWNED=yes
else say "STOP $FIXED was linked but is not now the file this shell created (identity ${FIXED_ID:-unreadable}, created $PT_ID, its links $(fd_links "$PFD")): it is left in place"; exit 2; fi
# Create the evidence file the same way and keep the creating descriptor; every evidence line goes through it.
if ! mkdir -p "$EV"; then say "STOP cannot create $EV"; exit 2; fi
if [ -e "$OUT" ] || [ -L "$OUT" ]; then
  say "STOP evidence file $OUT exists (use a new RID): it is not opened or changed; the tar link and private directory are removed on exit"; exit 2
fi
EVN=
if ! { set -C; exec {EVN}> "$OUT"; } 2> /dev/null; then set +C; say "STOP evidence file $OUT could not be created as a new file: nothing overwritten"; exit 2; fi
set +C
if [ "$(fd_type "$EVN")" != "regular empty file" ] || [ "$(fd_links "$EVN")" != 1 ]; then
  exec {EVN}>&-; say "STOP the descriptor opened at $OUT is not a new regular empty file with one link: this shell did not create it; left in place"; exit 2
fi
EV_ID=$(fd_ident "$EVN"); [ -n "$EV_ID" ] || { exec {EVN}>&-; say "STOP the identity of the evidence file could not be read from its descriptor"; exit 2; }
EVFD=$EVN

tar_owned() { # both names are still the file this shell created (by its descriptor's identity), which has exactly those two names
  same_file "$FIXED" "$PT_ID" && same_file "$PT" "$PT_ID" && [ "$(fd_links "$PFD")" = 2 ]
}
earlier_tar() { # BLOCK: write the earlier-run tar, from that block's own SREV and SD, through the creating descriptor (once only)
  local srev sd; srev=$(sed -n 's/^SREV=//p' <<< "$1"); sd=$(sed -n 's/^SD=//p' <<< "$1")
  [ "$TAR_WRITTEN" = no ] || { say "STOP the tar is written once only"; exit 2; }
  tar_owned || { FIXED_OWNED=no; say "STOP before the write: $FIXED or $PT is no longer the file this shell created (identity $PT_ID): nothing written; $FIXED is left in place"; exit 2; }
  TAR_WRITTEN=yes
  git -C "$CLONE" archive --format=tar "$srev" "$sd" >&"$PFD" || { say "STOP could not write the earlier-run tar through the creating descriptor"; exit 2; }
  tar_owned || { FIXED_OWNED=no; say "STOP after the write: $FIXED or $PT is no longer the file this shell created (identity $PT_ID); the write went to that file through its descriptor; $FIXED is left in place"; exit 2; }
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
say "[RESERVE] private directory $P (identity sampled by name after mktemp: $P_ID); private file $PT created by this shell with noclobber on descriptor $PFD, kept open (fstat: $(fd_type "$PFD") before the link; identity $PT_ID); $FIXED created by ln -T as a second link (absent beforehand; identity by name $FIXED_ID = the created file; the descriptor reports $(fd_links "$PFD") links); the one write goes through the descriptor; both names re-checked before and after it and before c1, each name before removal"
say "[EVIDENCE] $OUT created by this shell with noclobber on descriptor $EVFD, kept open (identity $EV_ID from the descriptor); every line is written through it"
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
# v3: a valid tar from an earlier r13 run at the r13 fixed path and an earlier verified extraction are both present. The tar is
# written once, from the r13 block's own SREV and SD (the only block that writes that path), and c1 below reads the same file.
earlier_tar "$B13"
E=$(run '' "$B"); track "$E"; ev "$(printf '== setup: earlier verified extraction\n'; sed 's/^/   /' <<< "$E")"
grep -q '^SUCC VERIFIED ' <<< "$E" && say "[SETUP] earlier verified extraction present: $(grep '^SUCC VERIFIED ' <<< "$E" | cut -d' ' -f3)"
say "[SETUP] earlier-run tar at $FIXED, written through the creating descriptor from the r13 block's SREV: $([ -s "$FIXED" ] && echo present || echo ABSENT), $(stat -c %s -- "$FIXED" 2> /dev/null) bytes"
check v3-failed-archive-previous-tar "$(run '' "$(mut_clone "$B")")" "SUCC STOP" 1 unset 0
check v4-same-shell-valid-then-failed "$(run '' "$B" "$(mut_clone "$B")")" "SUCC STOP" 1 unset 4
check v5-wrong-manifest-pin "$(run '' "$(mut_pin "$B")")" "SUCC STOP" 1 unset 4
check v6-digest-expected-text-exit1 "$(run "$SHIM_DIGEST" "$B")" "SUCC STOP" 1 unset 4
check v7-enumeration-expected-text-exit1 "$(run "$SHIM_ENUM" "$B")" "SUCC STOP" 1 unset 4
check v8-extra-entry "$(run "$SHIM_EXTRA" "$B")" "SUCC STOP" 1 unset 4
tar_owned || { FIXED_OWNED=no; say "STOP before c1 reads it: $FIXED or $PT is no longer the file this shell created (identity $PT_ID); $FIXED is left in place"; exit 2; }
say "[SETUP c1] the r13 block reads the earlier-run tar at $FIXED by that name (still the created file, identity $PT_ID, links $(fd_links "$PFD"))"
check c1-r13-contrast-failed-archive "$(run '' "$(mut_clone "$B13")")" "SUCC VERIFIED" 0 set 4
check c2-r14-contrast-digest-exit1 "$(run "$SHIM_DIGEST" "$B14")" "SUCC VERIFIED" 0 set 4
check c3-r14-contrast-enumeration-exit1 "$(run "$SHIM_ENUM" "$B14")" "SUCC VERIFIED" 0 set 4
cleanup
say "[RESIDUE] directories the recorder saw this run's blocks create: $NTR; removed (rm returned 0 after a matching identity sample): $NRM; missing: $MISS; left: $LEFT; failing the type or identity checks: $BAD; HARNESS-SU reports without a creation record: $NOREC; tar fixed name removed (after a matching sample; the created file's links then 1): $FIXED_RM; private name removed (after a matching sample): $PT_RM; links left on the created file (fstat on its descriptor before closing): ${LINKS_END:-unread}; private directory removed: $PRIV_RM"
D1=FAIL; same_dir "$D1PATH" "$FOREIGN_ID" "$SU_RE" && [ "$(cat "$D1PATH/marker" 2> /dev/null)" = foreign ] && D1=PASS
say "SCENARIO d1-foreign-staging-survives-cleanup $D1 ($D1PATH $([ -d "$D1PATH" ] && echo present || echo GONE) after cleanup, identity $([ "$(ident "$D1PATH")" = "$FOREIGN_ID" ] && echo unchanged since creation || echo CHANGED))"
drop_foreign
say "[RESIDUE d1] stand-in removed by its reported path and identity (rm returned 0 after a matching sample): $D1RM; recorded path cleared: $([ -z "$FOREIGN" ] && echo yes || echo NO)"
EVB=no; evidence_bound && EVB=yes
say "[EVIDENCE] before the verdict: write errors: $EVERR; the name still has the creating descriptor's identity and holds exactly the bytes written through it: $EVB"
if [ "$NS" = 11 ] && [ "$NP" = 11 ] && [ "$NF" = 0 ] && [ "$NTR" -gt 0 ] && [ "$NRM" = "$NTR" ] && [ "$MISS" = 0 ] && [ "$LEFT" = 0 ] && [ "$BAD" = 0 ] \
   && [ "$NOREC" = 0 ] && [ "$FIXED_RM" = yes ] && [ "$PT_RM" = yes ] && [ "$LINKS_END" = 0 ] && [ "$PRIV_RM" = yes ] && [ "$D1" = PASS ] && [ "$D1RM" = yes ] && [ -z "$FOREIGN" ] && [ "$EVB" = yes ]; then
  # The verdict line goes to the evidence file first; stdout shows PASS only once the file is still bound after that line.
  V="SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0"
  ev "$V"
  if evidence_bound; then printf '%s\n' "$V"; exit 0; fi
  echo "SUCC BLOCK TESTS RESULT FAIL the evidence file is not bound after the verdict line (write errors: $EVERR); any PASS line in it does not stand"; exit 1
else say "SUCC BLOCK TESTS RESULT FAIL scenarios=$NS pass=$NP fail=$NF created=$NTR removed=$NRM missing=$MISS left=$LEFT bad=$BAD no-record=$NOREC tar-removed=$FIXED_RM private-name-removed=$PT_RM links-left=${LINKS_END:-unread} private-removed=$PRIV_RM d1=$D1 d1-removed=$D1RM evidence-bound=$EVB"; exit 1; fi
