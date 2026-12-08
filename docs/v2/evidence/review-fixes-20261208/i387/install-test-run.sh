#!/usr/bin/env bash
# install-test-run.sh (8 Dec 2026): workstation (Git Bash) driver of install-test-host.sh. Usage: bash install-test-run.sh <T 40 hex> <RID>
# Sends, from git at <T> only (never the working tree), CRs removed: the owner-packet i387-install.sh, the pinned gate, the new
# script deploy/afldb-settle-check.sh at c9edcd15 and the old kit, plus install-test-host.sh, to a NEW disposable workspace
# /mnt/ssd/afldb/workspaces/i387-install-test-<UTC> on streamanator; runs the host script; writes its output to <RID>-run.txt
# beside this file; then removes the workspace (it holds only fixtures). REHEARSAL ONLY: no install, no mail, no production.
set -uo pipefail; export LC_ALL=C
T=${1:?T}; RID=${2:?RID}
[[ $T =~ ^[0-9a-f]{40}$ ]] && [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP usage: install-test-run.sh <T 40 hex> <RID>"; exit 2; }
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || { echo "STOP no worktree"; exit 2; }
D=docs/v2/evidence/review-fixes-20261208/i387
OUT=$WT/$D/$RID-run.txt; [ ! -e "$OUT" ] || { echo "STOP $OUT exists"; exit 2; }
KD=$(mktemp -d) || exit 2; trap 'rm -rf "$KD"' EXIT
g() { git -C "$WT" show "$1" | tr -d '\r' > "$KD/$2" && [ -s "$KD/$2" ] || { echo "STOP cannot read $1"; exit 2; }; }
g "$T:docs/v2/evidence/owner-packet-20261208/i387-install.sh" i387-install.sh
g "$T:docs/v2/evidence/closeout-20261208/i387/install-gate.sh" install-gate.sh
g "c9edcd15:deploy/afldb-settle-check.sh" new.sh
g "$T:docs/v2/evidence/backlog-20261121/kits/afldb-settle-check.sh" old.sh
g "$T:$D/install-test-host.sh" install-test-host.sh
cmp -s <(tr -d '\r' < "$0") <(git -C "$WT" show "$T:$D/install-test-run.sh" | tr -d '\r') || { echo "STOP the running $0 is not $T's install-test-run.sh"; exit 2; }
WSN=i387-install-test-$(date -u +%Y%m%dT%H%M%SZ)
{ echo "== install-test-run $RID $(date -u +%FT%TZ) workstation $(hostname); T $T"
  echo "[SHIP] $(cd "$KD" && sha256sum i387-install.sh install-gate.sh new.sh old.sh install-test-host.sh | tr '\n' ';')"
  echo "[WORKSPACE] streamanator:/mnt/ssd/afldb/workspaces/$WSN (removed at the end)"; } | tee "$OUT"
tar -C "$KD" -cf - . | ssh -o BatchMode=yes -o ServerAliveInterval=30 -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100 \
  "W=/mnt/ssd/afldb/workspaces/$WSN && mkdir -m 700 \"\$W\" && tar -C \"\$W\" -xf - && bash \"\$W/install-test-host.sh\" \"\$W\"; rc=\$?; chmod -R u+rwx \"\$W\"; rm -rf -- \"\$W\"; echo \"WORKSPACE removed: \$([ -e \"\$W\" ] && echo NO || echo yes)\"; exit \$rc" 2>&1 | tee -a "$OUT"
RC=${PIPESTATUS[1]}
echo "== ssh exit $RC" | tee -a "$OUT"
[ "$RC" = 0 ] && grep -q '^I387TEST RESULT PASS ' "$OUT"
