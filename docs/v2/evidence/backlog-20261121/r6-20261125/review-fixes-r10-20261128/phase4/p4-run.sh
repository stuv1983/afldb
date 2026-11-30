#!/usr/bin/env bash
# p4-run.sh (R6 r10, 28 Nov 2026; r9 copy: r10 script, SHA256SUMS staged, r10 scenarios; r11, 29 Nov 2026: the hold scenarios, r12p4
# labels, the worktree is the one holding this script (or P4_WT), evidence under review-fixes-r11-20261129/evidence/phase4, and a
# [TREE] line: the harness files' git status at HEAD; r12, 29 Nov 2026: r12p4 labels, evidence under review-fixes-r12-20261129/
# evidence/phase4, the use-lease scenarios, and the REAL deploy/release.mjs (+ tools/build/env-in-standalone.mjs, make-release.mjs
# of the release-17822b29 rehearsal, r12-pause.cjs, the four leased successor P-scripts) sent with the scenario files): REHEARSAL of afldb-phase4.sh from the WORKSTATION (Git Bash). REHEARSAL ONLY: disposable containers
# on streamanator, never production (209.38.87.252 / alias afldb is never contacted). Two ssh connections, spaced: one runs every
# scenario (p4-host.sh), the second proves the residue independently. The owner-checks script travels too, only so that each
# scenario can compare entry's matches with owner-checks B3 (and show B1/B2/B3/B5 before and after).
# r13, 29 Nov 2026: evidence under review-fixes-r13-20261129/evidence/phase4; nothing else changed.
# r14, 30 Nov 2026: evidence under review-fixes-r14-20261130/evidence/phase4 (the successor scripts it sends changed in comments only); nothing else changed.
# Usage: bash p4-run.sh <RID>. Writes $R14/evidence/phase4/<RID>-run.txt and <RID>-summary.txt (.txt: *.log and logs/ are git-ignored).
set -uo pipefail; export LC_ALL=C
RID=${1:?rid}; [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
WT=${P4_WT:-$(cd "$(dirname "$0")" && git rev-parse --show-toplevel)} || { echo "STOP no worktree"; exit 2; }
R8=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128
R9=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128
R10=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128
R11=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r11-20261129
R12=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129
R14=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r14-20261130   # r14: evidence only
RELR=docs/v2/evidence/release-17822b29-20261124/rehearsal
P=$WT/$R10/phase4; EV=$WT/$R14/evidence/phase4; mkdir -p "$EV"
RUN=$EV/$RID-run.txt; SUM=$EV/$RID-summary.txt; : > "$RUN"; : > "$SUM"
DEVSSH=(ssh -o BatchMode=yes -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100)
SCEN=(group-only group-only-backout grant-refused-then-retry two-grants-one-selected selection-refused old-snapshot-rejected
      etc-sudoers-grant refuse-select-percent-sudo refuse-mixed-line apply-host-changed invalidate late-grant unplanned-edit state-tamper
      refuse-90-arm refuse-user-alias refuse-group-adm refuse-admin-group refuse-include refuse-escaped-alias residual-uid residual-all
      refuse-uid-alias refuse-continued refuse-negated refuse-nsswitch
      hold-blocks-change change-first-voids-hold change-in-progress-refuses-hold hold-runs-action hold-killed-recoverable
      hold-interrupted hold-term-during-action hold-killed-during-action hold-wrong-boot hold-epoch-none hold-bad-args bracket
      promote-hold-eof promote-hold-term promote-hold-kill9 promote-after-check-eof promote-checks use-restart-eof hold-killed-during-use
      hold-drain-signals lease-squatter lease-preamble use-bad-args)
FILES=("$R10/phase4/afldb-phase4.sh" "$R10/phase4/SHA256SUMS" "$R10/phase4/p4-scen.sh" "$R10/phase4/p4-host.sh" "$R8/owner-checks/afldb-owner-checks.sh"
       deploy/release.mjs tools/build/env-in-standalone.mjs "$RELR/make-release.mjs" "$R12/phase4/r12-pause.cjs"
       "$R12/successor/r1-p2-ff.sh" "$R12/successor/r1-p3-build.sh" "$R12/successor/r1-p4-gate-promote.sh" "$R12/successor/r1-p5-accept.sh")
say() { printf '%s\n' "$*" | tee -a "$SUM" >> "$RUN"; printf '%s\n' "$*"; }
for f in "${FILES[@]}" "$R10/phase4/p4-run.sh"; do grep -q $'\r' "$WT/$f" && { echo "STOP $f contains CR bytes"; exit 2; }; done
KD=$(mktemp -d); trap 'rm -rf "$KD"' EXIT; mkdir "$KD/fix"
for f in "${FILES[@]}"; do cp "$WT/$f" "$KD/fix/"; done
TREE=$(git -C "$WT" status --porcelain -- "${FILES[@]}" "$R10/phase4/p4-run.sh")
{ echo "== p4-run $RID $(date -u +%FT%TZ) workstation $(hostname); worktree $WT HEAD $(git -C "$WT" rev-parse HEAD)"
  echo "[TREE] harness files at HEAD: $([ -z "$TREE" ] && echo "clean (the bytes below are the committed revision's)" || echo "MODIFIED: $(tr '\n' ';' <<< "$TREE")")"
  echo "[TRANSPORT] bytes sent:"
  for f in "${FILES[@]}"; do echo "   $(sha256sum < "$WT/$f" | cut -c1-64)  $f"; done
  echo "[PIN] $(cd "$P" && sha256sum -c --strict SHA256SUMS 2>&1 | tr '\n' ' ')$(sha256sum < "$P/SHA256SUMS" | cut -c1-64) is the sha256 of SHA256SUMS"; } | tee -a "$RUN"
tar -C "$KD/fix" -cf - . | "${DEVSSH[@]}" "W=\$(mktemp -d -p \"\$HOME\" r12p4-ws.XXXXXX) && mkdir -m 700 \"\$W/fix\" && tar -C \"\$W/fix\" -xf - && exec bash \"\$W/fix/p4-host.sh\" \"\$W\" '$RID' ${SCEN[*]}" >> "$RUN" 2>&1
echo "== ssh 1 exit $?" >> "$RUN"
sleep 6   # the owner's home firewall IPS blocks bursts of SSH connections: keep them few and spaced
"${DEVSSH[@]}" "echo R12P4 RESIDUE-CHECK \$(date -u +%FT%TZ) containers-this-run=\$(docker ps -aq --filter label=r12p4.run=$RID | wc -l) containers-any-r12p4=\$(docker ps -aq --filter label=r12p4.run | wc -l) images-any-r12p4=\$(docker images -q --filter label=r12p4.run | wc -l) workspaces=\$(ls -d \$HOME/r12p4-ws.* 2>/dev/null | wc -l)" >> "$RUN" 2>&1
grep -E '^(SCENARIO|R12P4 RESIDUE)' "$RUN" | tee -a "$SUM"
np=$(grep -c '^SCENARIO .* PASS ' "$RUN"); nf=$(grep -c '^SCENARIO .* FAIL ' "$RUN")
res0=$(grep -c '^R12P4 RESIDUE containers=0 images=0 workspace=removed r12p4-workspaces=0 ' "$RUN")
res1=$(grep -c '^R12P4 RESIDUE-CHECK .* containers-this-run=0 containers-any-r12p4=0 images-any-r12p4=0 workspaces=0$' "$RUN")
sec=$(grep -ciE 'PRIVATE KEY|postgres(ql)?://|password=|\$[0-9y]\$[^ ]{8,}' "$RUN")
say "secret scan of $RID-run.txt: $sec match(es) for private key blocks, DSNs, password= assignments or crypt hashes"
if [ "$np" = ${#SCEN[@]} ] && [ "$nf" = 0 ] && [ "$res0" = 1 ] && [ "$res1" = 1 ] && [ "$sec" = 0 ]; then say "R12 PHASE4 HARNESS RESULT PASS ($np of ${#SCEN[@]} scenarios; residue 0 containers, 0 images, 0 workspaces)"
else say "R12 PHASE4 HARNESS RESULT FAIL (pass=$np fail=$nf of ${#SCEN[@]}; residue lines $res0/$res1; secret matches $sec)"; fi
