#!/usr/bin/env bash
# d4p4-run.sh (D4 successor rehearsal, 1 Dec 2026): REHEARSAL of the access hold and the use lease against the D4 candidate's REAL
# deploy/release.mjs and the NEW successor scripts, from the WORKSTATION (Git Bash). REHEARSAL ONLY: disposable containers on streamanator,
# never production (209.38.87.252 / alias afldb is never contacted). Two ssh connections, spaced: one runs every scenario (d4p4-host.sh),
# the second proves the residue independently.
# SOURCE: docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/phase4/p4-run.sh (r10, extended r11 to r14), git blob
# 9c96af785834c7ca1c0376b1f206e0991a98a9a7 (`git rev-parse 18a018d6:<that path>`). CHANGES against it:
#   1. Usage is `bash d4p4-run.sh <REV> <RID>`. EVERY file sent is taken from GIT BYTES (`git show <ref>:<path>`) into a private temp
#      directory, never from the working tree, and its sha256 is printed. <REV> supplies afldb-phase4.sh and SHA256SUMS (r10 phase4
#      directory), the three d4p4 harness files, afldb-owner-checks.sh (r8), make-release.mjs (release-17822b29 rehearsal), r12-pause.cjs
#      (r12 phase4) and the four leased scripts r1-p2-ff.sh, r1-p3-build.sh, r1-p4-gate-promote.sh and r1-p5-accept.sh (this directory's
#      ../../scripts/). CAND = 18a018d6c0862f4bf4c24e3f352ece3607bfff65 is a fixed literal (not <REV>): deploy/release.mjs (sent as release.mjs,
#      blob 7b192a9a, has --access-hold and --not-after) and tools/build/env-in-standalone.mjs. OLD = 17822b29e6de2b6248cd7ada4221800fd81e0003:
#      deploy/release.mjs (sent as release-old.mjs, blob a0c82aa2, predates --access-hold). `git rev-parse <REV>^{commit}` is printed and must be
#      40 hex; the two blobs are checked; the running d4p4-run.sh must equal <REV>'s bytes.
#   2. Labels, workspaces, image and container names r12p4 -> d4p4 (image d4p4-$RID:1, label d4p4.run=$RID, workspace $HOME/d4p4-ws.XXXXXX,
#      containers d4p4-$RID-<scenario>); the RESIDUE lines read D4P4 RESIDUE ...; the final line is `D4 PHASE4 HARNESS RESULT PASS|FAIL (...)`.
#   3. The scenario list is the twelve kept r12 scenarios plus hostgate-enforced, hostgate-old-tool and p4-script-negatives.
#   4. Evidence is written in the working tree under release-18a018d6-successor-20261201/evidence/phase4/ (<RID>-run.txt, <RID>-summary.txt).
#   Kept: the CR check, the [PIN] line, the two spaced ssh connections (DEVSSH), the residue check and the secret scan.
#   5. D4 AMENDED (2 Dec 2026; the items above are history, kept): CAND is now a21eeb05c18f9885bb7fc7605e056a92201f23de (the 1 Dec 18a018d6
#      is the superseded candidate: kept below as SUPC, only to be a bundle ref and a refusal subject). deploy/release.mjs is the SAME blob
#      7b192a9a at both, so CAND_BLOB is unchanged. Three more scripts are sent from git bytes: r1-p1-precheck.sh, r1-rawhead.sh and
#      r1-rollback.sh (this directory's ../../scripts/). A git bundle is added as $KD/fix/rehearse.bundle, built as rehearse-d4-run.sh
#      lines 53-60 build theirs (a private scratch bare repo with alternates onto the worktree's object store; refs main=PREP,
#      d4-cand=CAND, d4-supc=SUPC, d4-old=OLD, d4-serve=SERVE); it is verified, its refs, size and sha256 are printed in [TRANSPORT], it is
#      skipped by the CR scan (binary) and d4p4-host.sh sends it to op-* scenarios only. The scenario list gains op-pending, op-p1-gate
#      and op-rollback-drift (after p4-script-negatives).
#   6. ASTRA R1 (2 Dec 2026, Astra's review of afe99c12): the scenario list gains p4-sitting-date (after p4-script-negatives) and op-p2-fetch
#      (after op-p1-gate; its name starts with op- so d4p4-host.sh ships it the bundle), now 20 scenarios. One more file is sent from git bytes:
#      r1-p2-ff-r2.sh = `git show SREV4:<packet>/scripts/r1-p2-ff.sh`, SREV4 = 59a39c200f6e2f0909dc23ac2a845af12eecf8e9 (the re-pin r2 scripts
#      commit; the PREVIOUS r1-p2-ff.sh, with a bare `git fetch origin`, git blob de6d131fba19a2f97a30df85e89a239645bbe855, checked below). It is
#      the TEETH of op-p2-fetch only: it proves the failed-fetch defect on the old bytes; it is never run as a shipped script.
# Writes: $WT/docs/v2/evidence/release-18a018d6-successor-20261201/evidence/phase4/<RID>-run.txt and <RID>-summary.txt (.txt: *.log and logs/ are git-ignored).
#   7. DATED PACKET (2 Dec 2026): the bundle's main (PREP) is d28d7160, the merge of PR #7 (was 1175f212); d4p4-scen.sh OPPREP likewise.
#   8. DATED PACKET, LITERAL-AGNOSTIC (2 Dec 2026): d4p4-scen.sh now reads the shipped SITTING_DATE / CUTOFF_LOCAL / RESTART_BY_LOCAL literals from the
#      sent bytes and takes a PENDING or a DATED branch (its header item 7). The scenario op-pending is renamed op-date-gate (both branches), and two
#      scenarios are added after op-p2-fetch: op-clock and op-p4-clock (op- names: d4p4-host.sh ships them the bundle), which run the SHIPPED scripts
#      under a FAKE CLOCK (a PATH-first date shim written by d4p4-scen.sh inside the container; nothing in this driver, the packet or the image changes).
#      The list is now 22 scenarios (was 20); the pass/fail bookkeeping below counts ${#SCEN[@]}, so it follows the list.
#   9. CAND5 RE-PIN (8 Dec 2026; owner decision D-R1; items above are history): CAND is now 24a21815706dbff29991bb2bdd32cab253f498db
#      (release id prefix 24a21815706d-). Its deploy/release.mjs is the SAME blob 7b192a9a and its tools/build/env-in-standalone.mjs the same
#      blob c0c25cd9 as a21eeb05's, so the tool bytes sent are unchanged. The bundle's main (PREP) is 9b4931dd, standing in for the reviewed
#      main (it descends from CAND). r1-m119-migrate.sh (the new member) is sent too: lease-preamble checks its lease block is byte-identical.
#  10. CAND-M RE-PIN (22 Dec 2026; owner decision D-R1b; items above are history): CAND is now 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 (release id prefix
#      3439bb3f3c5e-); its deploy/release.mjs is blob f5518391 (CAND5's was 7b192a9a; the release.mjs sent is therefore NEW bytes) and its
#      tools/build/env-in-standalone.mjs is unchanged (sha256 99ed47c6). The bundle's main (PREP, the stand-in for the reviewed main) is <REV> ITSELF
#      (the tested commit), not a literal: <REV> contains the packet (so SHA256SUMS at that ref IS the staged manifest, asserted below) and descends
#      from CAND-M (asserted below), which 9b4931dd (CAND5's stand-in) does not; a literal cannot name its own commit, so d4p4-scen.sh reads main from
#      the bundle header. The review F-006 checklist (d4p4-run.sh:51, d4p4-scen.sh:288,290) is this re-pin.
set -uo pipefail; export LC_ALL=C
REV=${1:?rev}; RID=${2:?rid}; [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP bad RID"; exit 2; }
[[ $REV != -* ]] || { echo "STOP bad REV"; exit 2; }
WT=${D4P4_WT:-$(cd "$(dirname "$0")" && git rev-parse --show-toplevel)} || { echo "STOP no worktree"; exit 2; }
COMMIT=$(git -C "$WT" rev-parse "$REV^{commit}" 2> /dev/null) || COMMIT=
[[ $COMMIT =~ ^[0-9a-f]{40}$ ]] || { echo "STOP <REV> $REV does not resolve to a 40-hex commit (git rev-parse $REV^{commit} gave: ${COMMIT:-nothing})"; exit 2; }
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; CAND_BLOB=f5518391a825a7a882cdece3e772c9aa634e8cd0   # CAND's deploy/release.mjs (CAND-M re-pin 22 Dec: was CAND5 24a21815, blob 7b192a9a)
SUPC=18a018d6c0862f4bf4c24e3f352ece3607bfff65; SERVE=7d92042fd11010eaa20966e2f49ae7a93e286568; PREP=$COMMIT   # superseded CAND; serving release; origin/main stand-in = <REV> itself (CAND-M re-pin: was 9b4931dd)
OLD=17822b29e6de2b6248cd7ada4221800fd81e0003; OLD_BLOB=a0c82aa2cd8b6aacb0a194cfeceb98e5ce7178ed       # the stale candidate's deploy/release.mjs
SREV4=59a39c200f6e2f0909dc23ac2a845af12eecf8e9; SREV4_P2_BLOB=de6d131fba19a2f97a30df85e89a239645bbe855   # Astra R1: the previous r1-p2-ff.sh (unguarded fetch), op-p2-fetch's TEETH
R6=docs/v2/evidence/backlog-20261121/r6-20261125
R8=$R6/review-fixes-r8-20261128
R10=$R6/review-fixes-r10-20261128
R12=$R6/review-fixes-r12-20261129
RELR=docs/v2/evidence/release-17822b29-20261124/rehearsal
SUCC=docs/v2/evidence/release-18a018d6-successor-20261201
H4=$SUCC/rehearsal/phase4
EV=$WT/$SUCC/evidence/phase4; mkdir -p "$EV"
RUN=$EV/$RID-run.txt; SUM=$EV/$RID-summary.txt; : > "$RUN"; : > "$SUM"
DEVSSH=(ssh -o BatchMode=yes -i "$HOME/.ssh/afldb_dev" arm@10.0.40.100)
SCEN=(promote-checks promote-hold-eof promote-hold-term promote-hold-kill9 promote-after-check-eof use-restart-eof hold-killed-during-use
      hold-wrong-boot hold-epoch-none lease-squatter lease-preamble use-bad-args hostgate-enforced hostgate-old-tool p4-script-negatives
      p4-sitting-date op-date-gate op-p1-gate op-p2-fetch op-clock op-p4-clock op-rollback-drift)
# ref|path in the repository|name inside the container's /root/p4 (and in the private workspace's fix directory)
SENT=("$COMMIT|$R10/phase4/afldb-phase4.sh|afldb-phase4.sh" "$COMMIT|$R10/phase4/SHA256SUMS|SHA256SUMS"
      "$COMMIT|$H4/d4p4-scen.sh|d4p4-scen.sh" "$COMMIT|$H4/d4p4-host.sh|d4p4-host.sh"
      "$COMMIT|$R8/owner-checks/afldb-owner-checks.sh|afldb-owner-checks.sh"
      "$CAND|deploy/release.mjs|release.mjs" "$OLD|deploy/release.mjs|release-old.mjs" "$CAND|tools/build/env-in-standalone.mjs|env-in-standalone.mjs"
      "$COMMIT|$RELR/make-release.mjs|make-release.mjs" "$COMMIT|$R12/phase4/r12-pause.cjs|r12-pause.cjs"
      "$COMMIT|$SUCC/scripts/r1-p2-ff.sh|r1-p2-ff.sh" "$COMMIT|$SUCC/scripts/r1-p3-build.sh|r1-p3-build.sh"
      "$COMMIT|$SUCC/scripts/r1-p4-gate-promote.sh|r1-p4-gate-promote.sh" "$COMMIT|$SUCC/scripts/r1-p5-accept.sh|r1-p5-accept.sh"
      "$COMMIT|$SUCC/scripts/r1-p1-precheck.sh|r1-p1-precheck.sh" "$COMMIT|$SUCC/scripts/r1-rawhead.sh|r1-rawhead.sh"
      "$COMMIT|$SUCC/scripts/r1-rollback.sh|r1-rollback.sh" "$COMMIT|$SUCC/scripts/r1-m119-migrate.sh|r1-m119-migrate.sh"
      "$SREV4|$SUCC/scripts/r1-p2-ff.sh|r1-p2-ff-r2.sh")
say() { printf '%s\n' "$*" | tee -a "$SUM" >> "$RUN"; printf '%s\n' "$*"; }
[ "$(git -C "$WT" rev-parse "$CAND^{commit}")" = "$CAND" ] && [ "$(git -C "$WT" rev-parse "$OLD^{commit}")" = "$OLD" ] || { echo "STOP CAND or OLD is not in this repository"; exit 2; }
[ "$(git -C "$WT" rev-parse "$CAND:deploy/release.mjs")" = "$CAND_BLOB" ] || { echo "STOP $CAND:deploy/release.mjs is not blob $CAND_BLOB"; exit 2; }
[ "$(git -C "$WT" rev-parse "$OLD:deploy/release.mjs")" = "$OLD_BLOB" ] || { echo "STOP $OLD:deploy/release.mjs is not blob $OLD_BLOB"; exit 2; }
# CAND-M re-pin: the stand-in for the reviewed main is <REV>: it must descend from CAND, and its packet manifest must be the one sent (SHA256SUMS at that ref = the staged manifest)
git -C "$WT" merge-base --is-ancestor "$CAND" "$PREP" || { echo "STOP <REV> $PREP does not descend from CAND $CAND (the bundle's main must contain CAND-M)"; exit 2; }
MANI=$(git -C "$WT" show "$PREP:$SUCC/scripts/SHA256SUMS" 2> /dev/null) && [ "$(grep -c . <<< "$MANI")" -ge 14 ] || { echo "STOP $PREP has no packet manifest $SUCC/scripts/SHA256SUMS"; exit 2; }
[ "$(git -C "$WT" rev-parse "$SREV4^{commit}")" = "$SREV4" ] && [ "$(git -C "$WT" rev-parse "$SREV4:$SUCC/scripts/r1-p2-ff.sh")" = "$SREV4_P2_BLOB" ] \
  || { echo "STOP $SREV4:$SUCC/scripts/r1-p2-ff.sh is not blob $SREV4_P2_BLOB (the previous P2 bytes op-p2-fetch needs)"; exit 2; }
KD=$(mktemp -d); trap 'rm -rf "$KD"' EXIT; mkdir "$KD/fix" "$KD/harness"
for e in "${SENT[@]}"; do
  IFS='|' read -r ref path name <<< "$e"
  git -C "$WT" show "$ref:$path" > "$KD/fix/$name" 2> /dev/null && [ -s "$KD/fix/$name" ] || { echo "STOP git show $ref:$path failed or is empty"; exit 2; }
done
for e in "${SENT[@]}"; do   # CAND-M re-pin: every successor script sent equals its entry in the manifest at the bundle's main (SHA256SUMS at PREP = the staged manifest)
  IFS='|' read -r ref path name <<< "$e"; [[ $path == $SUCC/scripts/r1-* && $ref == "$COMMIT" ]] || continue
  grep -qx "$(sha256sum < "$KD/fix/$name" | cut -c1-64)  ${path##*/}" <<< "$MANI" || { echo "STOP $name sent from $COMMIT is not the manifest entry at $PREP:$SUCC/scripts/SHA256SUMS"; exit 2; }
done
git -C "$WT" show "$COMMIT:$H4/d4p4-run.sh" > "$KD/harness/d4p4-run.sh" 2> /dev/null && [ -s "$KD/harness/d4p4-run.sh" ] || { echo "STOP git show $COMMIT:$H4/d4p4-run.sh failed or is empty"; exit 2; }
# D4 amended (2 Dec): the git bundle for the op-* scenarios, built as rehearse-d4-run.sh lines 53-60 build theirs: refs of a private scratch
# bare repository whose alternates point at this worktree's object store (nothing else of the worktree is read or sent)
OBJ=$(git -C "$WT" rev-parse --path-format=absolute --git-path objects) && [ -d "$OBJ" ] || { echo "STOP cannot locate the object store of $WT"; exit 2; }
SCR=$KD/scratch.git; git init -q --bare "$SCR" && printf '%s\n' "$OBJ" > "$SCR/objects/info/alternates" || { echo "STOP scratch repository"; exit 2; }
for r in "main $PREP" "d4-cand $CAND" "d4-supc $SUPC" "d4-old $OLD" "d4-serve $SERVE"; do
  read -r rname rsha <<< "$r"; git -C "$SCR" update-ref "refs/heads/$rname" "$rsha" || { echo "STOP update-ref $rname"; exit 2; }
done
git -C "$SCR" bundle create "$KD/fix/rehearse.bundle" refs/heads/main refs/heads/d4-cand refs/heads/d4-supc refs/heads/d4-old refs/heads/d4-serve > /dev/null 2>&1 \
  && git -C "$SCR" bundle verify "$KD/fix/rehearse.bundle" > /dev/null 2>&1 || { echo "STOP bundle create/verify failed"; exit 2; }
for f in "$KD"/fix/* "$KD"/harness/*; do [ "${f##*/}" = rehearse.bundle ] && continue; grep -q $'\r' "$f" && { echo "STOP ${f#$KD/} (git bytes) contains CR bytes"; exit 2; }; done
cmp -s "$0" "$KD/harness/d4p4-run.sh" || { echo "STOP the running $0 is not $COMMIT:$H4/d4p4-run.sh (run it from a checkout of <REV> with no local change)"; exit 2; }
{ echo "== d4p4-run $RID $(date -u +%FT%TZ) workstation $(hostname); worktree $WT"
  echo "[REV] git rev-parse $REV^{commit} = $COMMIT"
  echo "[CAND] $CAND deploy/release.mjs blob $(git -C "$WT" rev-parse "$CAND:deploy/release.mjs")   [OLD] $OLD deploy/release.mjs blob $(git -C "$WT" rev-parse "$OLD:deploy/release.mjs")"
  echo "[SELF] the running d4p4-run.sh equals $COMMIT:$H4/d4p4-run.sh: $(sha256sum < "$KD/harness/d4p4-run.sh" | cut -c1-64)"
  echo "[TRANSPORT] bytes sent (all from git, none from the working tree), sha256  name  <- ref:path:"
  for e in "${SENT[@]}"; do IFS='|' read -r ref path name <<< "$e"; echo "   $(sha256sum < "$KD/fix/$name" | cut -c1-64)  $name  <- ${ref:0:8}:$path"; done
  echo "   $(sha256sum < "$KD/fix/rehearse.bundle" | cut -c1-64)  rehearse.bundle  <- scratch bare repo (alternates: $WT object store); sent to op-* scenarios only"
  echo "[BUNDLE] refs: $(git -C "$SCR" bundle list-heads "$KD/fix/rehearse.bundle" | sed 's/ refs\/heads\// /' | awk '{print $2"="substr($1,1,8)}' | tr '\n' ' '): $(wc -c < "$KD/fix/rehearse.bundle") bytes, sha256 $(sha256sum < "$KD/fix/rehearse.bundle" | cut -c1-64), verified"
  echo "[PIN] $(cd "$KD/fix" && sha256sum -c --strict SHA256SUMS 2>&1 | tr '\n' ' ')$(sha256sum < "$KD/fix/SHA256SUMS" | cut -c1-64) is the sha256 of SHA256SUMS"; } | tee -a "$RUN"
tar -C "$KD/fix" -cf - . | "${DEVSSH[@]}" "W=\$(mktemp -d -p \"\$HOME\" d4p4-ws.XXXXXX) && mkdir -m 700 \"\$W/fix\" && tar -C \"\$W/fix\" -xf - && exec bash \"\$W/fix/d4p4-host.sh\" \"\$W\" '$RID' ${SCEN[*]}" >> "$RUN" 2>&1
echo "== ssh 1 exit $?" >> "$RUN"
sleep 6   # the owner's home firewall IPS blocks bursts of SSH connections: keep them few and spaced
"${DEVSSH[@]}" "echo D4P4 RESIDUE-CHECK \$(date -u +%FT%TZ) containers-this-run=\$(docker ps -aq --filter label=d4p4.run=$RID | wc -l) containers-any-d4p4=\$(docker ps -aq --filter label=d4p4.run | wc -l) images-any-d4p4=\$(docker images -q --filter label=d4p4.run | wc -l) workspaces=\$(ls -d \$HOME/d4p4-ws.* 2>/dev/null | wc -l)" >> "$RUN" 2>&1
grep -E '^(SCENARIO|D4P4 RESIDUE)' "$RUN" | tee -a "$SUM"
np=$(grep -c '^SCENARIO .* PASS ' "$RUN"); nf=$(grep -c '^SCENARIO .* FAIL ' "$RUN")
res0=$(grep -c '^D4P4 RESIDUE containers=0 images=0 workspace=removed d4p4-workspaces=0 ' "$RUN")
res1=$(grep -c '^D4P4 RESIDUE-CHECK .* containers-this-run=0 containers-any-d4p4=0 images-any-d4p4=0 workspaces=0$' "$RUN")
sec=$(grep -ciE 'PRIVATE KEY|postgres(ql)?://|password=|\$[0-9y]\$[^ ]{8,}' "$RUN")
say "secret scan of $RID-run.txt: $sec match(es) for private key blocks, DSNs, password= assignments or crypt hashes"
if [ "$np" = ${#SCEN[@]} ] && [ "$nf" = 0 ] && [ "$res0" = 1 ] && [ "$res1" = 1 ] && [ "$sec" = 0 ]; then say "D4 PHASE4 HARNESS RESULT PASS ($np of ${#SCEN[@]} scenarios; residue 0 containers, 0 images, 0 workspaces)"
else say "D4 PHASE4 HARNESS RESULT FAIL (pass=$np fail=$nf of ${#SCEN[@]}; residue lines $res0/$res1; secret matches $sec)"; fi
