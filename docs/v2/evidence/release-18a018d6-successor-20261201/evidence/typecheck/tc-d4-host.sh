#!/usr/bin/env bash
# tc-d4-host.sh (D4 amended, 2 Dec 2026; finding (e)): the DEV half of tc-d4-run.sh. Runs on streamanator as arm, no sudo, in the
# fresh staging directory $1 (made by the driver's remote command with mktemp -d /mnt/ssd/afldb-tcd4run.XXXXXX; this script removes
# it at exit). It proves that tc-d4.sh (the harness of record, shipped from git) creates and removes ONLY its own workspace:
#   SENTINEL  a directory made with tc-d4.sh's OWN mktemp template (/mnt/ssd/afldb-tcd4.XXXXXX), holding a file with random bytes,
#             exists before every case; after every case it must still exist with the same inode and the same file hash.
#   C1 usage refusal (expected commit 'abc')              -> exit 2, before any workspace
#   C2 the tar path is a symbolic link                    -> exit 2, before any workspace
#   C3 a traversal-shaped tar path through the SENTINEL   -> the real tar is read; the expected commit is the superseded 18a018d6, so
#      ($SEN/../<stage>/cand.tar), expected 18a018d6         STOP 'the export is not' (exit 1) AFTER the workspace exists
#   C4 the same refusal again (retry after a failure)     -> as C3
#   C5 the positive run: the CAND export, expected CAND   -> D4 TC RESULT PASS (npm ci, npm run typecheck, vitest), exit 0
# After each case: the set of /mnt/ssd/afldb-tcd4.* directories is exactly {SENTINEL} (the case's own workspace was removed by its
# trap, CLEANUP line 'removed: yes' when one was made) and the tar files are unchanged.
# Usage (by the driver only): bash tc-d4-host.sh <stage dir> <CAND> <SUPC>
set -uo pipefail; export LC_ALL=C
S=${1:?stage}; CAND=${2:?cand}; SUPC=${3:?supc}
[ "$(hostname)" != afldb-prod ] || { echo "REFUSED on production"; exit 2; }
[[ $S =~ ^/mnt/ssd/afldb-tcd4run\.[A-Za-z0-9]{6}$ ]] && [ -d "$S" ] && [ ! -L "$S" ] || { echo "STOP stage dir $S"; exit 2; }
SEN=; trap 'cd /; [ -n "$SEN" ] && rm -rf -- "$SEN"; rm -rf -- "$S"; echo "CLEANUP sentinel ${SEN:-none} and stage $S removed: $([ -e "$S" ] || { [ -n "$SEN" ] && [ -e "$SEN" ]; } && echo NO || echo yes)"' EXIT
NP=0; NF=0
ok() { NP=$((NP+1)); echo "TCH PASS $*"; }
no() { NF=$((NF+1)); echo "TCH FAIL $*"; }
others() { find /mnt/ssd -mindepth 1 -maxdepth 1 -name 'afldb-tcd4.*' ! -path "$SEN" -printf '%p\n' 2> /dev/null | sort; }
PRE=$(others); echo "== tc-d4-host $(date -u +%FT%TZ) $(hostname) user $(id -un); stage $S; pre-existing afldb-tcd4.* (not ours): [${PRE//$'\n'/ }]"
SEN=$(mktemp -d /mnt/ssd/afldb-tcd4.XXXXXX) || { echo "STOP sentinel"; exit 2; }
head -c 4096 /dev/urandom > "$SEN/sentinel.bin"; SH=$(sha256sum < "$SEN/sentinel.bin" | cut -c1-64); SI=$(stat -c %i "$SEN")
TH=$(cd "$S" && sha256sum cand.tar | cut -c1-64)
echo "SENTINEL $SEN (inode $SI) holds sentinel.bin sha256 $SH; tar sha256 $TH"
sen_ok() { [ -d "$SEN" ] && [ ! -L "$SEN" ] && [ "$(stat -c %i "$SEN")" = "$SI" ] && [ "$(sha256sum < "$SEN/sentinel.bin" | cut -c1-64)" = "$SH" ] && [ "$(ls -A "$SEN")" = sentinel.bin ]; }
case_run() { # LABEL EXPECTED-EXIT MUST-GREP TAR EXPECT
  local lbl=$1 want=$2 grepv=$3 o rc made
  echo "-- case $lbl: tc-d4.sh '$4' $5"
  o=$(bash "$S/tc-d4.sh" "$4" "$5" 2>&1); rc=$?
  printf '%s\n' "$o" | sed 's/^/    | /' | tail -n 40
  made=$(sed -n 's/^== D4 TC .* ws=\([^ ]*\) .*/\1/p' <<< "$o")
  [ "$rc" = "$want" ] && ok "$lbl: exit $rc" || no "$lbl: exit $rc, expected $want"
  grep -q -- "$grepv" <<< "$o" && ok "$lbl: output has '$grepv'" || no "$lbl: output lacks '$grepv'"
  if [ -n "$made" ]; then
    [ "$made" != "$SEN" ] && [ ! -e "$made" ] && grep -qx "CLEANUP this invocation's workspace $made removed: yes" <<< "$o" \
      && ok "$lbl: its own workspace $made was made fresh and removed (CLEANUP yes)" || no "$lbl: workspace $made not removed or not fresh"
  else
    ! grep -q '^CLEANUP' <<< "$o" && ok "$lbl: refused before making any workspace" || no "$lbl: a CLEANUP line without a workspace line"
  fi
  sen_ok && ok "$lbl: SENTINEL intact (same inode, same file, nothing added)" || no "$lbl: SENTINEL changed or gone"
  [ "$(others)" = "$PRE" ] && ok "$lbl: no other afldb-tcd4.* directory left" || no "$lbl: afldb-tcd4.* residue: $(others | tr '\n' ' ')"
  [ "$(cd "$S" && sha256sum cand.tar | cut -c1-64)" = "$TH" ] && ok "$lbl: the export tar is unchanged" || no "$lbl: the export tar changed"
}
ln -s "$S/cand.tar" "$S/link.tar"
case_run C1-usage 2 'STOP usage' "$S/cand.tar" abc
case_run C2-symlink-tar 2 'is not a regular file' "$S/link.tar" "$CAND"
case_run C3-traversal-wrong-commit 1 "STOP the export is not $SUPC" "$SEN/../$(basename "$S")/cand.tar" "$SUPC"
case_run C4-retry-after-failure 1 "STOP the export is not $SUPC" "$SEN/../$(basename "$S")/cand.tar" "$SUPC"
case_run C5-positive 0 "D4 TC RESULT PASS $CAND" "$S/cand.tar" "$CAND"
echo "TC-D4 HOST RESULT $([ $NF = 0 ] && echo PASS || echo FAIL): $NP passed, $NF failed"
[ $NF = 0 ]
