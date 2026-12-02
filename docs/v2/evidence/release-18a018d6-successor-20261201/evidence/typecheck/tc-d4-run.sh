#!/usr/bin/env bash
# tc-d4-run.sh (D4 amended, 2 Dec 2026; finding (e)): WORKSTATION driver (Git Bash) of the type-check harness tc-d4.sh on DEV.
# Usage: bash tc-d4-run.sh <T> <RID>
#   <T>   a 40-hex commit holding this directory (tc-d4.sh, tc-d4-host.sh and this driver); every shipped byte comes from git objects
#         of <T> (git show, CRs removed) and from `git archive CAND` (the export under test), never from the working tree.
#   <RID> a run label, 1-24 of A-Za-z0-9-.
# One ssh connection (stdin is a tar of tc-d4.sh, tc-d4-host.sh and cand.tar) into a fresh `mktemp -d /mnt/ssd/afldb-tcd4run.XXXXXX`,
# which tc-d4-host.sh removes at exit; then, after `sleep 6` (the owner's firewall IPS), a second ssh residue check.
# Output: docs/v2/evidence/release-18a018d6-successor-20261201/evidence/typecheck/<RID>-run.txt. DEV only; production is never contacted.
set -uo pipefail; export LC_ALL=C
T=${1:?commit (40 hex)}; RID=${2:?run label}
[[ $T =~ ^[0-9a-f]{40}$ ]] || { echo "STOP <T> must be 40 hex"; exit 2; }
[[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || { echo "STOP no worktree"; exit 2; }
CAND=a21eeb05c18f9885bb7fc7605e056a92201f23de; SUPC=18a018d6c0862f4bf4c24e3f352ece3607bfff65
D=docs/v2/evidence/release-18a018d6-successor-20261201/evidence/typecheck
for c in "$T" $CAND $SUPC; do [ "$(git -C "$WT" cat-file -t "$c" 2> /dev/null)" = commit ] || { echo "STOP $c is not a commit here"; exit 2; }; done
cmp -s <(tr -d '\r' < "$0") <(git -C "$WT" show "$T:$D/tc-d4-run.sh" | tr -d '\r') || { echo "STOP the running driver is not $T:$D/tc-d4-run.sh"; exit 2; }
DEVSSH=(ssh -o BatchMode=yes -o ServerAliveInterval=30 -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100)
OUT=$WT/$D/$RID-run.txt; [ ! -e "$OUT" ] || { echo "STOP $OUT exists (a new RID per run)"; exit 2; }; : > "$OUT"
KD=$(mktemp -d) || exit 2; trap 'rm -rf "$KD"' EXIT; mkdir "$KD/ship"
for f in tc-d4.sh tc-d4-host.sh; do git -C "$WT" show "$T:$D/$f" | tr -d '\r' > "$KD/ship/$f" && [ -s "$KD/ship/$f" ] || { echo "STOP git show $f"; exit 2; }; done
git -C "$WT" archive --format=tar -o "$KD/ship/cand.tar" "$CAND" || { echo "STOP git archive CAND"; exit 2; }
[ "$(git get-tar-commit-id < "$KD/ship/cand.tar")" = "$CAND" ] || { echo "STOP the export does not carry CAND"; exit 2; }
{ echo "== tc-d4-run $RID $(date -u +%FT%TZ) workstation $(hostname); T $T"
  echo "[SHIP] tc-d4.sh sha256 $(sha256sum < "$KD/ship/tc-d4.sh" | cut -c1-64); tc-d4-host.sh sha256 $(sha256sum < "$KD/ship/tc-d4-host.sh" | cut -c1-64)"
  echo "[EXPORT] git archive $CAND: $(wc -c < "$KD/ship/cand.tar") bytes, sha256 $(sha256sum < "$KD/ship/cand.tar" | cut -c1-64), tar commit id $(git get-tar-commit-id < "$KD/ship/cand.tar")"; } | tee -a "$OUT"
REMOTE='set -u; S=$(mktemp -d /mnt/ssd/afldb-tcd4run.XXXXXX) || exit 97; tar -C "$S" -xf - || { rm -rf "$S"; echo "TCRUN TRANSPORT FAIL"; exit 98; }; bash "$S/tc-d4-host.sh" "$S" '"$CAND $SUPC"
tar -C "$KD/ship" -cf - . | "${DEVSSH[@]}" "$REMOTE" 2>&1 | tr -d '\r' | tee -a "$OUT"; RC=${PIPESTATUS[1]}
echo "== ssh exit $RC" | tee -a "$OUT"
sleep 6
"${DEVSSH[@]}" 'echo "TCRUN RESIDUE-CHECK $(date -u +%FT%TZ) tcd4=$(ls -d /mnt/ssd/afldb-tcd4.* 2>/dev/null | wc -l) stage=$(ls -d /mnt/ssd/afldb-tcd4run.* 2>/dev/null | wc -l)"' 2>&1 | tr -d '\r' | tee -a "$OUT"
hv=$(grep -c '^TC-D4 HOST RESULT PASS' "$OUT"); nf=$(grep -c '^TCH FAIL' "$OUT"); cl=$(grep -c '^CLEANUP sentinel .* removed: yes$' "$OUT")
rs=$(grep -c '^TCRUN RESIDUE-CHECK .* tcd4=0 stage=0$' "$OUT")
if [ "$RC" = 0 ] && [ "$hv" = 1 ] && [ "$nf" = 0 ] && [ "$cl" = 1 ] && [ "$rs" = 1 ]; then echo "TC-D4 DRIVER RESULT PASS" | tee -a "$OUT"; exit 0
else echo "TC-D4 DRIVER RESULT FAIL (ssh $RC host-pass $hv fails $nf cleanup $cl residue $rs)" | tee -a "$OUT"; exit 1; fi
