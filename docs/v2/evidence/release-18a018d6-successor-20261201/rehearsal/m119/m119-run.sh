#!/usr/bin/env bash
# m119-run.sh (CAND5 re-pin, 8 Dec 2026): workstation (Git Bash) driver of m119-host.sh. Usage: bash m119-run.sh <T 40 hex> <RID>
# Sends, from git at <T> only (never the working tree): the packet's staged scripts directory (verified against its SHA256SUMS here)
# and m119-host.sh, CRs removed, to a NEW workspace /mnt/ssd/afldb/workspaces/repin-cand5-m119-<UTC> on streamanator, runs the host
# script there and writes its output to docs/v2/evidence/release-18a018d6-successor-20261201/evidence/m119/<RID>-run.txt, then a
# secret scan of that file. The workspace is LEFT IN PLACE (listed in the output). REHEARSAL ONLY: no production, no DEV service.
# CAND-M RE-PIN (22 Dec 2026; owner decision D-R1b; the text above is history): the workspace is /mnt/ssd/afldb/workspaces/repin-candm-m119-<UTC>
# (mode 700, name says candm), and the repository now travels IN THE SHIP as a git bundle built here from <T> (review F-007): m119-host.sh no longer
# fetches from the live DEV checkout /home/arm/projects/afldb. The bundle is made as rehearse-d4-run.sh makes its own (a private scratch bare repository
# whose alternates name this worktree's object store; no ref is created in this worktree) and holds exactly two refs: main = <T> (the tested commit, which
# contains the packet scripts and descends from CAND-M, so main is an "origin/main that contains CAND-M") and candm = CAND-M 3439bb3f. It is verified here,
# its refs, size and sha256 are printed, and the host asserts them again. The run prints every path it creates (workspace, dump copy, cluster, backups), so
# the orchestrator can delete them; the workspace and the dump copy are LEFT IN PLACE, and this driver never deletes anything on the host.
# The production dump is read from /mnt/ssd/afldb-offhost-prod/ (see m119-host.sh); this driver ships no data and no credential.
# C8 FIX A-PRIME (24 Dec 2026, cycle c24 stream R; owner decision OD-R1: remediation and isolated qualification only; the text above is history):
# the workspace is /mnt/ssd/afldb-cycle-20261224/R/repin-c8-m119-<UTC> (mode 700, stream R's own directory) and the host script runs under the
# cycle's heavy-job semaphore (/mnt/ssd/afldb-cycle-20261224/heavy.sh R:m119 -- ...). <T> descends from main 4930000b (it carries migration 120).
# C8 r3 (24 Dec 2026, cycle c24b stream 351, B22): the same test, moved to this cycle's workspace and semaphore (/mnt/ssd/afldb-cycle-20261224b/351, 351:m119).
set -uo pipefail; export LC_ALL=C
T=${1:?T}; RID=${2:?RID}
[[ $T =~ ^[0-9a-f]{40}$ ]] && [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP usage: m119-run.sh <T 40 hex> <RID>"; exit 2; }
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || { echo "STOP no worktree"; exit 2; }
P=docs/v2/evidence/release-18a018d6-successor-20261201
CANDM=3439bb3f3c5ebb369deb05b47315a0f8be7c8310
[ "$(git -C "$WT" cat-file -t "$T" 2> /dev/null)" = commit ] || { echo "STOP $T is not a commit"; exit 2; }
[ "$(git -C "$WT" rev-parse "$CANDM^{commit}" 2> /dev/null)" = "$CANDM" ] && git -C "$WT" merge-base --is-ancestor "$CANDM" "$T" || { echo "STOP CAND-M $CANDM is not in this repository or not an ancestor of <T> (the bundle's main must contain it)"; exit 2; }
EV=$WT/$P/evidence/m119; mkdir -p "$EV"; OUT=$EV/$RID-run.txt; [ ! -e "$OUT" ] || { echo "STOP $OUT exists"; exit 2; }
KD=$(mktemp -d) || exit 2; trap 'rm -rf "$KD"' EXIT; mkdir "$KD/ship" "$KD/ship/scripts"
git -C "$WT" archive "$T" "$P/scripts" | tar -x -C "$KD" || { echo "STOP archive"; exit 2; }
for f in "$KD/$P/scripts"/*; do tr -d '\r' < "$f" > "$KD/ship/scripts/${f##*/}"; done
(cd "$KD/ship/scripts" && sha256sum -c --strict --quiet SHA256SUMS) || { echo "STOP the staged scripts at $T do not verify"; exit 2; }
git -C "$WT" show "$T:$P/rehearsal/m119/m119-host.sh" | tr -d '\r' > "$KD/ship/m119-host.sh" && [ -s "$KD/ship/m119-host.sh" ] || { echo "STOP host script"; exit 2; }
cmp -s <(tr -d '\r' < "$0") <(git -C "$WT" show "$T:$P/rehearsal/m119/m119-run.sh" | tr -d '\r') || { echo "STOP the running $0 is not $T's m119-run.sh"; exit 2; }
# the bundle (F-007): refs of a private scratch repository only
OBJ=$(git -C "$WT" rev-parse --path-format=absolute --git-path objects) && [ -d "$OBJ" ] || { echo "STOP cannot locate the object store of $WT"; exit 2; }
SCR=$KD/scratch.git; git init -q --bare "$SCR" && printf '%s\n' "$OBJ" > "$SCR/objects/info/alternates" || { echo "STOP scratch repository"; exit 2; }
git -C "$SCR" update-ref refs/heads/main "$T" && git -C "$SCR" update-ref refs/heads/candm "$CANDM" || { echo "STOP update-ref"; exit 2; }
git -C "$SCR" bundle create "$KD/ship/m119.bundle" refs/heads/main refs/heads/candm > /dev/null 2>&1 && git -C "$SCR" bundle verify "$KD/ship/m119.bundle" > /dev/null 2>&1 || { echo "STOP bundle create/verify failed"; exit 2; }
WSN=repin-c8-m119-$(date -u +%Y%m%dT%H%M%SZ); WSD=/mnt/ssd/afldb-cycle-20261224b/351; HVY=/mnt/ssd/afldb-cycle-20261224b/heavy.sh
{ echo "== m119-run $RID $(date -u +%FT%TZ) workstation $(hostname); T $T; CAND-M $CANDM"
  echo "[SHIP] scripts manifest sha256 $(sha256sum < "$KD/ship/scripts/SHA256SUMS" | cut -c1-64) ($(ls "$KD/ship/scripts" | wc -l) entries); m119-host.sh sha256 $(sha256sum < "$KD/ship/m119-host.sh" | cut -c1-64)"
  echo "[BUNDLE] refs: $(git -C "$SCR" bundle list-heads "$KD/ship/m119.bundle" | sed 's/ refs\/heads\// /' | awk '{print $2"="substr($1,1,8)}' | tr '\n' ' '): $(wc -c < "$KD/ship/m119.bundle") bytes, sha256 $(sha256sum < "$KD/ship/m119.bundle" | cut -c1-64) (made from git objects of T; the DEV checkout is not read)"
  echo "[WORKSPACE] streamanator:$WSD/$WSN (mode 700; left in place; delete it after the run; every other path the run creates is printed below as 'CREATED')"; } | tee "$OUT"
tar -C "$KD/ship" -cf - . | ssh -o BatchMode=yes -o ServerAliveInterval=30 -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100 \
  "W=$WSD/$WSN && [ -d $WSD ] && [ -x $HVY ] && mkdir -m 700 \"\$W\" && tar --no-overwrite-dir -C \"\$W\" -xf - && exec $HVY 351:m119 -- bash \"\$W/m119-host.sh\" \"\$W\" $T" 2>&1 | tee -a "$OUT"
RC=${PIPESTATUS[1]}
SEC=$(grep -ciE 'PRIVATE KEY|postgres(ql)?://|password=|PGPASSWORD=' "$OUT")
echo "== ssh exit $RC; secret scan of $RID-run.txt: $SEC match(es) for private key blocks, DSNs or password assignments" | tee -a "$OUT"
echo "== to delete what this run left (the orchestrator, after reading the evidence): ssh arm@10.0.40.100 'rm -rf $WSD/$WSN'   (the dump copy and the stopped cluster are inside it)" | tee -a "$OUT"
[ "$RC" = 0 ] && [ "$SEC" = 0 ] && grep -q '^M119REH RESULT PASS ' "$OUT"
