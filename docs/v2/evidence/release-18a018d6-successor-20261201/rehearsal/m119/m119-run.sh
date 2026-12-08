#!/usr/bin/env bash
# m119-run.sh (CAND5 re-pin, 8 Dec 2026): workstation (Git Bash) driver of m119-host.sh. Usage: bash m119-run.sh <T 40 hex> <RID>
# Sends, from git at <T> only (never the working tree): the packet's staged scripts directory (verified against its SHA256SUMS here)
# and m119-host.sh, CRs removed, to a NEW workspace /mnt/ssd/afldb/workspaces/repin-cand5-m119-<UTC> on streamanator, runs the host
# script there and writes its output to docs/v2/evidence/release-18a018d6-successor-20261201/evidence/m119/<RID>-run.txt, then a
# secret scan of that file. The workspace is LEFT IN PLACE (listed in the output). REHEARSAL ONLY: no production, no DEV service.
set -uo pipefail; export LC_ALL=C
T=${1:?T}; RID=${2:?RID}
[[ $T =~ ^[0-9a-f]{40}$ ]] && [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP usage: m119-run.sh <T 40 hex> <RID>"; exit 2; }
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || { echo "STOP no worktree"; exit 2; }
P=docs/v2/evidence/release-18a018d6-successor-20261201
[ "$(git -C "$WT" cat-file -t "$T" 2> /dev/null)" = commit ] || { echo "STOP $T is not a commit"; exit 2; }
EV=$WT/$P/evidence/m119; mkdir -p "$EV"; OUT=$EV/$RID-run.txt; [ ! -e "$OUT" ] || { echo "STOP $OUT exists"; exit 2; }
KD=$(mktemp -d) || exit 2; trap 'rm -rf "$KD"' EXIT; mkdir "$KD/ship" "$KD/ship/scripts"
git -C "$WT" archive "$T" "$P/scripts" | tar -x -C "$KD" || { echo "STOP archive"; exit 2; }
for f in "$KD/$P/scripts"/*; do tr -d '\r' < "$f" > "$KD/ship/scripts/${f##*/}"; done
(cd "$KD/ship/scripts" && sha256sum -c --strict --quiet SHA256SUMS) || { echo "STOP the staged scripts at $T do not verify"; exit 2; }
git -C "$WT" show "$T:$P/rehearsal/m119/m119-host.sh" | tr -d '\r' > "$KD/ship/m119-host.sh" && [ -s "$KD/ship/m119-host.sh" ] || { echo "STOP host script"; exit 2; }
cmp -s <(tr -d '\r' < "$0") <(git -C "$WT" show "$T:$P/rehearsal/m119/m119-run.sh" | tr -d '\r') || { echo "STOP the running $0 is not $T's m119-run.sh"; exit 2; }
WSN=repin-cand5-m119-$(date -u +%Y%m%dT%H%M%SZ)
{ echo "== m119-run $RID $(date -u +%FT%TZ) workstation $(hostname); T $T"
  echo "[SHIP] scripts manifest sha256 $(sha256sum < "$KD/ship/scripts/SHA256SUMS" | cut -c1-64) ($(ls "$KD/ship/scripts" | wc -l) entries); m119-host.sh sha256 $(sha256sum < "$KD/ship/m119-host.sh" | cut -c1-64)"
  echo "[WORKSPACE] streamanator:/mnt/ssd/afldb/workspaces/$WSN"; } | tee "$OUT"
tar -C "$KD/ship" -cf - . | ssh -o BatchMode=yes -o ServerAliveInterval=30 -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100 \
  "W=/mnt/ssd/afldb/workspaces/$WSN && mkdir -m 700 \"\$W\" && tar -C \"\$W\" -xf - && exec bash \"\$W/m119-host.sh\" \"\$W\"" 2>&1 | tee -a "$OUT"
RC=${PIPESTATUS[1]}
SEC=$(grep -ciE 'PRIVATE KEY|postgres(ql)?://|password=|PGPASSWORD=' "$OUT")
echo "== ssh exit $RC; secret scan of $RID-run.txt: $SEC match(es) for private key blocks, DSNs or password assignments" | tee -a "$OUT"
[ "$RC" = 0 ] && [ "$SEC" = 0 ] && grep -q '^M119REH RESULT PASS ' "$OUT"
