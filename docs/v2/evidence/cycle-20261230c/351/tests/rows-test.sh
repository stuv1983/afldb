#!/usr/bin/env bash
# rows-test.sh (C8 r5, ISSUE-351, 30 Dec 2026): the workstation side of the release, end to end, with fixtures: dating, row 0 (r1-ready.sh), row 1 (the owner's
# printed blocks with the real wrapper and checker) and row N (r1-next-morning.sh), for both backup classes, with their refusals. No host is contacted: ssh and the
# Windows volume question are stand-ins, the repository is a disposable one, the clock is moved by a `date` stand-in. Git Bash or Linux; the cases that need the
# owner's own terminal run only where `script` exists (Linux).
#   bash rows-test.sh <out-dir> [<commit>]     default: HEAD plus the uncommitted files of this worktree
# exit 0 only if every case that ran gave its expected result
set -uo pipefail; export LC_ALL=C; unset CLAUDECODE CI   # fixtures only: the cases that test the owner's-window rule set these themselves
HERE=$(cd "$(dirname "$0")" && pwd -P); TOP=$(git -C "$HERE" rev-parse --show-toplevel); mkdir -p "${1:?out-dir}"; OUTDIR=$(cd "$1" && pwd -P)
Q=docs/v2/evidence/qualify-before-sitting-20261204; R6=docs/v2/evidence/backlog-20261121/r6-20261125
OBJ=$(git -C "$TOP" rev-parse --path-format=absolute --git-path objects); OVERLAY=
if [ -n "${2:-}" ]; then TT=$(git -C "$TOP" rev-parse --verify "$2^{commit}") || exit 2; else TT=$(git -C "$TOP" rev-parse HEAD); OVERLAY=$(git -C "$TOP" -c core.quotepath=off status --porcelain --untracked-files=all | cut -c4-); fi
S=$(mktemp -d) || exit 2; trap 'rm -rf "${S:?}"' EXIT
mkdir -p "$S/$Q" "$S/$R6/review-fixes-r7-20261128"; cp -r "$TOP/$R6/review-fixes-r7-20261128/verify" "$S/$R6/review-fixes-r7-20261128/"
{ sed '/^# ---- production transport, no pin/,$d' "$TOP/$Q/qbs-wrapper-test.sh"; cat "$HERE/rows-cases.sh"; } > "$S/$Q/rows.sh"
export OUTDIR TOP OBJ TT OVERLAY DATED=$HERE/dated-packet.sh
echo "== rows-test $(date -u +%FT%TZ) $(uname -s) commit $TT$([ -z "$OVERLAY" ] || echo " plus $(wc -l <<< "$OVERLAY") uncommitted path(s)")"
bash "$S/$Q/rows.sh" "$S/rows.log"
