#!/usr/bin/env bash
# printed-check.sh (D4 amended, 2 Dec 2026): the printed-command check. WORKSTATION (Git Bash), no network, nothing on any host.
# Usage: bash printed-check.sh <T> <RID>
# Reads RUNBOOK.md from git at <T> (never the working tree) and runs, AS PRINTED (placeholders substituted, markdown `\|` unescaped):
#   * the section 0 block, in a fresh `bash --noprofile --norc`, which must print SUCC4 VERIFIED;
#   * every section 4 row whose command uses "$SUCC4" with `$S` = a RECORDING FAKE (it logs its arguments and the sha256 of its stdin
#     and contacts nothing): the bytes each arm row sends must be exactly the staged script's bytes with CRs removed, and its
#     arguments after `bash -s --` the row's placeholders;
#   * rows 0, 13 and 14 for real on the workstation: row 0 (r1-ready.sh) must STOP with the five pending inputs; rows 13 (S9) and 14
#     (browser) with `--print-config` appended must print their live configuration and create nothing. A PATH shim for curl logs any
#     call, so "no network" is checked, not assumed. Refusals: the S9 row with an inherited S9_BASE, the browser row with an inherited
#     R1_HEADLESS, and any row in a shell without SUCC4 (its `: "${SUCC4:?}"` prefix must fail before the fake ssh is called).
#   * re-pin r2: row 0 must print READY packet PASS (its SREV4 and digest come from the section 0 block) and READY next-morning PASS;
#     rows 13 and 14 in a shell without SIT must be refused by `: "${SIT:?}"` and create nothing; every r1-next-morning.sh command of
#     row N and row R's S9 command carry the SUCC4 (and, for S9, SIT) prefix.
#   * Astra r1 (MED 2), section N-ws: the STAGED r1-next-morning.sh and r1-p2-ff.sh are copied out of the verified SUCC4 and run on this
#     workstation (Git Bash is their real runtime) with a private HOME: the staged bytes' preserve refuses (SITTING_DATE 'PENDING'); with p2
#     dated by a FIXTURE-NOT-APPROVED literal (the one changed line) a month-and-year-end cycle (2026-12-31 -> 2027-01-01) classifies,
#     refuses a wrong classify date, reports WRONG-DATE for a valid GO of the wrong day, refuses a wrong close date (nothing moved, no
#     archive) and archives to exactly afldb-r9-accept-morning-2027-01-01; the derived next day is also checked against LITERAL strings
#     (2027-02-28 -> 2027-03-01, 2028-02-28 -> 2028-02-29, 2028-02-29 -> 2028-03-01, 2026-11-30 -> 2026-12-01). Private directories are removed.
#   * Dated packet (2 Dec 2026), section P: the RUNBOOK section 0a PREP block AS PRINTED, with only two strings substituted: the owner's
#     clone /d/dev/afldb -> a FIXTURE clone and the authority URL -> a FIXTURE bare origin (alternates onto this worktree's object store;
#     every fixture ref, tag and synthetic commit lives only in the private directory; nothing is pushed or contacted). Matching: main =
#     the peeled tag = the clone's origin/main and HEAD = T (the commit under test, standing in for the reviewed merge) -> PREP VERIFIED T.
#     Stale and broken: the tag still at the PREVIOUS merge 9b4931dd (CAND5 re-pin; was d28d7160) after main moved; main and tag moved but the clone not fetched; the
#     clone HEAD not main; a synthetic main whose scripts manifest is not the section 0 pin; a squash-like main without SREV4 (1175f212);
#     ls-remote failing; another origin URL; no SUCC4 -> PREP STOP or refused, PREP unset. A lightweight tag is read as the checker reads
#     it. A later commit on main (an approval commit) verifies after a fetch with no new literal. Rows 0, 3 and 5 carry ": ${PREP:?}"
#     and are refused, with nothing run, in a shell where section 0a did not pass; rows 3 and 5 send the verified PREP; row 0 is refused
#     when the clone HEAD is no longer PREP. Row 0's expected pending list follows the staged SITTING_DATE literal (PENDING: five inputs;
#     dated: approval and endpoint only), and N-ws re-dates whatever literal the staged p2 carries.
#   * CAND5 re-pin (8 Dec 2026): row 5a (migration 119) prints two arm commands, A1 backup <HOLD_ID> and A2 apply <HOLD_ID> <BACKUP_DIR>;
#     each as printed must send exactly r1-m119-migrate.sh at SREV4 with those arguments (A2 under MSYS_NO_PATHCONV=1, as row 7), and
#     each is refused in a shell without SUCC4. Release ids were 24a21815706d-<BUILD_ID> (CAND5; history).
#   * C8 FIX A-PRIME (24 Dec 2026; owner decision OD-R1, remediation and qualification only): row 5a's A1 and A2 carry ': "${PREP:?}"' and send the
#     section 0a PREP as their first argument after the mode (backup <PREP> <HOLD_ID>, apply <PREP> <HOLD_ID> <BACKUP_DIR>); each is checked as printed
#     after PREP VERIFIED, and refused with nothing sent in a shell where section 0 passed but section 0a did not run. Row 0 also prints READY refs.
#   * CAND-M RE-PIN (22 Dec 2026; owner decision D-R1b): release ids are 3439bb3f3c5e-<BUILD_ID> and the build log 3439bb3f; every printed arm command is
#     checked to carry no CAND5 literal (24a21815); rows 5w and 5b (the GAP-029 wrapper's `prep` and `ledger` commands, RUNBOOK-only: no arm script is sent, so
#     there are no bytes to compare) are checked to exist and to name CAND-M in full with the right verbs. What each script prints on a refusal (P1/P2/P3/P3b
#     and rollback links) is NOT printed text: it is rehearse-d4.sh sections A2, E, P3b and H2. PREV_MERGE (9b4931dd, an ancestor of T) stays the fixture's
#     "previous merge" for the stale-tag cases: it is real history, which CAND-M's T descends from.
# WORKSTATION PATH (C8 r4, review rev-351): the section 0 block runs as printed, so it reads `git -C /d/dev/afldb archive <SREV4>`. That path must exist, be a
#   Git repository this user may read, and HOLD THE SREV4 COMMIT OBJECT. Its branch, HEAD and working tree do not matter here (section 0a runs on a fixture
#   clone), so moving that checkout to main changes nothing, once the merge is fetched there. On a host without the path this check cannot pass.
# Output: docs/v2/evidence/release-18a018d6-successor-20261201/evidence/printed/<RID>-run.txt
set -uo pipefail; export LC_ALL=C
T=${1:?commit}; RID=${2:?rid}
[[ $T =~ ^[0-9a-f]{40}$ ]] && [[ $RID =~ ^[A-Za-z0-9-]{1,24}$ ]] || { echo "STOP usage: printed-check.sh <T 40 hex> <RID>"; exit 2; }
WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel) || exit 2
P=docs/v2/evidence/release-18a018d6-successor-20261201
cmp -s <(tr -d '\r' < "$0") <(git -C "$WT" show "$T:$P/rehearsal/printed-check.sh" | tr -d '\r') || { echo "STOP the running script is not $T:$P/rehearsal/printed-check.sh"; exit 2; }
mkdir -p "$WT/$P/evidence/printed"; OUT=$WT/$P/evidence/printed/$RID-run.txt; [ ! -e "$OUT" ] || { echo "STOP $OUT exists"; exit 2; }
W=$(mktemp -d) || exit 2; trap 'rm -rf "$W"' EXIT
exec > >(tee "$OUT") 2>&1
NP=0; NF=0; ok() { NP=$((NP+1)); echo "PRINTED PASS $*"; }; no() { NF=$((NF+1)); echo "PRINTED FAIL $*"; }
RB=$(git -C "$WT" show "$T:$P/RUNBOOK.md" | tr -d '\r') || { echo "STOP RUNBOOK at $T"; exit 2; }
echo "== printed-check $RID $(date -u +%FT%TZ) $(hostname); T $T; RUNBOOK sha256 $(printf '%s\n' "$RB" | sha256sum | cut -c1-64)"
BLOCK=$(awk '/^SREV4=/{f=1} f&&/^```$/{exit} f{print}' <<< "$RB")
SREV4=$(sed -n 's/^SREV4=//p' <<< "$BLOCK"); MAN=$(grep -oE '"\$\{SM4:0:64\}" = [0-9a-f]{64}' <<< "$BLOCK" | grep -oE '[0-9a-f]{64}$')
echo "[BLOCK] SREV4=$SREV4 manifest=$MAN, $(wc -l <<< "$BLOCK") lines"
row() { awk -F' \\| ' -v r="$1" '$1 == "| " r { print $3; exit }' <<< "$RB" | sed -e 's/^`//' -e 's/`$//' -e 's/\\|/|/g'; }   # ORDER -> the printed command cell
# the curl shim and the recording fake ssh
mkdir "$W/shim" "$W/home"; : > "$W/net.log"; : > "$W/ssh.log"
printf '#!/bin/bash\necho "CURL $*" >> %q\nexit 7\n' "$W/net.log" > "$W/shim/curl"; chmod +x "$W/shim/curl"
printf '#!/bin/bash\n{ printf "SSH-ARGS %%s\\n" "$*"; printf "SSH-STDIN %%s\\n" "$(sha256sum | cut -c1-64)"; } >> %q\n' "$W/ssh.log" > "$W/fakessh"; chmod +x "$W/fakessh"
cd "$W" || exit 2
# section 0 + rows, in ONE fresh shell per scenario, so SUCC4 exists only where the block ran in that shell
run_shell() { env -i HOME="$W/home" PATH="$W/shim:/usr/bin:/bin:/mingw64/bin:$PATH" TMP="$W" TEMP="$W" TMPDIR="$W" "$@" bash --noprofile --norc; }
NSTG=0
unstage() { # OUTPUT: remove the staging directory the section 0 block made in that shell (only a /tmp/afldb-d4-succ.XXXXXX path)
  local d; d=$(sed -n 's/^SUCC4 VERIFIED \(\/tmp\/afldb-d4-succ\.[A-Za-z0-9]\{6\}\)\/x\/docs\/.*/\1/p' <<< "$1")
  if [ -n "$d" ] && [ -d "$d" ]; then rm -r -- "$d" && NSTG=$((NSTG+1)); fi; }
SUBS() { sed -e "s|<CLASS>|qualified-endpoint|g" -e "s|<END>|2027-01-01T22:00|g" -e "s|<TOKEN>|$RBTOK|g" -e "s|<PREP>|1175f212491f92d5bf81b080a00a683646839cbd|g" -e "s|<HOLD_ID>|0123456789abcdef0123456789abcdef|g" -e "s|<UNACCEPTED_YEARS>|1897|g" \
  -e "s|<LOG>|/home/arm/afldb-build-3439bb3f.log|g" -e "s|<NEW_ID>|3439bb3f3c5e-PrintedCheckBuild0000|g" -e "s|<BACKUP_DIR>|/home/arm/backups/afldb-r1-m119-pre-20261208T000000Z|g" -e "s|<INV>|0123456789abcdef0123456789abcdef|g" \
  -e "s|<NEW_BUILD>|PrintedCheckBuild0000|g" -e "s|<SREV4>|$SREV4|g" -e "s|<manifest digest>|$MAN|g" -e 's|`||g' -e 's|^ *R[12]: ||'; }
# Dated packet, section P fixture: a bare origin and a no-checkout clone (alternates onto this worktree's object store); main = the peeled
# annotated tag = T. PB0 is the printed section 0a block; pblock prints it with the clone and the authority URL replaced by the fixture's.
PB0=$(awk '/^unset PREP /{f=1} f&&/^```$/{exit} f{print}' <<< "$RB")
echo "[PREP BLOCK] $(wc -l <<< "$PB0") lines, sha256 $(printf '%s\n' "$PB0" | sha256sum | cut -c1-16)"
PREV_MERGE=9b4931ddf6b6972f1c24450eeda14db9684b51f6; PRE7=1175f212491f92d5bf81b080a00a683646839cbd; CANDX=a21eeb05c18f9885bb7fc7605e056a92201f23de
FX=$W/fx; FXB=$FX/origin.git; FXC=$FX/clone; mkdir "$FX"
OBJ=$(git -C "$WT" rev-parse --path-format=absolute --git-common-dir)/objects
fxg() { git -C "$FXB" -c user.name=FIXTURE -c user.email=fixture@invalid "$@"; }
git init -q --bare "$FXB" && git -C "$FXB" symbolic-ref HEAD refs/heads/main && echo "$OBJ" > "$FXB/objects/info/alternates" && fxg update-ref refs/heads/main "$T" && fxg tag -a -m 'FIXTURE tag (printed-check; never pushed)' afldb-gate-reviewed "$T" \
  && git clone -q --shared --no-checkout "$FXB" "$FXC" 2> /dev/null && git -C "$FXC" symbolic-ref HEAD refs/heads/main && [ "$(git -C "$FXC" rev-parse --verify --quiet HEAD)" = "$T" ] \
  && FXU=$(git -C "$FXC" remote get-url origin) || { echo "STOP section P fixture"; exit 2; }
echo "[PREP FIXTURE] origin $FXU main $T; clone HEAD $(git -C "$FXC" rev-parse HEAD)"
pblock() { printf '%s\n' "$PB0" | sed -e "s|/d/dev/afldb|$FXC|g" -e "s|https://github.com/stuv1983/afldb.git|$FXU|g"; }
fxset() { # MAIN TAG(annotated; 'light:<sha>' for a lightweight tag) CLONE-ORIGIN-MAIN CLONE-HEAD
  fxg update-ref refs/heads/main "$1" && case $2 in light:*) fxg tag -d afldb-gate-reviewed > /dev/null && fxg tag afldb-gate-reviewed "${2#light:}";; *) fxg tag -f -a -m 'FIXTURE tag (printed-check; never pushed)' afldb-gate-reviewed "$2" > /dev/null;; esac \
    && git -C "$FXC" update-ref refs/remotes/origin/main "$3" && git -C "$FXC" update-ref refs/heads/main "$4"; }
RBTOK=0123456789abcdef0123456789abcdef-0123456789abcdef0123456789abcdef-0123456789abcdef0123456789abcdef   # C8 r3 rows 0r and 7r
# the arm rows: order, script, expected args after `bash -s --` (rows 3 and 5 send the section 0a PREP, here T)
ARM=("0r|r1-reboot-check.sh|start 2027-01-01T22:00" "7r|r1-reboot-check.sh|promote 2027-01-01T22:00 $RBTOK"
     "3|r1-p1-precheck.sh|$T" "4|r1-rawhead.sh|baseline 1897" "5|r1-p2-ff.sh|$T 0123456789abcdef0123456789abcdef"
     "6|r1-p3-build.sh|0123456789abcdef0123456789abcdef" "7|r1-p3b-build-check.sh|/home/arm/afldb-build-3439bb3f.log" "8|r1-p4-gate-promote.sh|3439bb3f3c5e-PrintedCheckBuild0000 0123456789abcdef0123456789abcdef"
     "10|r1-p5-accept.sh|3439bb3f3c5e-PrintedCheckBuild0000 0123456789abcdef0123456789abcdef 0123456789abcdef0123456789abcdef" "11|r1-rawhead.sh|check 1897"
     "12|r1-p6-observe.sh|3439bb3f3c5e-PrintedCheckBuild0000 0123456789abcdef0123456789abcdef")
for e in "${ARM[@]}"; do
  IFS='|' read -r o scr args <<< "$e"; c=$(row "$o" | SUBS)
  [ -n "$c" ] && grep -qF ': "${SUCC4:?}" && ' <<< "$c" && grep -qF "\"\$SUCC4/$scr\"" <<< "$c" || { no "row $o: the printed command lacks the SUCC4 prefix or does not select \"\$SUCC4/$scr\": [$c]"; continue; }
  : > "$W/ssh.log"
  o1=$(printf '%s\n' "$BLOCK" "$(pblock)" "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o1"
  want=$(git -C "$WT" show "$SREV4:$P/scripts/$scr" | tr -d '\r' | sha256sum | cut -c1-64)
  if grep -q '^SUCC4 VERIFIED ' <<< "$o1" && grep -qx "PREP VERIFIED $T" <<< "$o1" && grep -qx 'ROW-EXIT=0' <<< "$o1" && grep -qx "SSH-ARGS bash -s -- $args" "$W/ssh.log" && grep -qx "SSH-STDIN $want" "$W/ssh.log" && [ "$(grep -c '^SSH-ARGS' "$W/ssh.log")" = 1 ]
  then ok "row $o as printed: after SUCC4 VERIFIED and PREP VERIFIED it sends exactly $scr at SREV4 (sha256 ${want:0:16}, CRs removed) with 'bash -s -- $args'"
  else no "row $o: $(tr '\n' '|' <<< "$o1" | tail -c 300) ssh.log: $(tr '\n' '|' < "$W/ssh.log")"; fi
  if [ "$o" = 3 ] || [ "$o" = 5 ]; then : > "$W/ssh.log"   # dated packet: PREP-gated rows, in a shell where section 0 passed but section 0a did not run
    o4=$(printf '%s\n' "$BLOCK" "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o4"
    if grep -qF ': "${PREP:?}" && ' <<< "$c" && grep -q '^SUCC4 VERIFIED ' <<< "$o4" && grep -q 'PREP' <<< "$o4" && ! grep -qx 'ROW-EXIT=0' <<< "$o4" && [ ! -s "$W/ssh.log" ]
    then ok "row $o in a shell with SUCC4 but WITHOUT section 0a: refused by the PREP prefix, the fake ssh was never called"
    else no "row $o without PREP: $(tr '\n' '|' <<< "$o4" | tail -c 200) ssh.log: $(tr '\n' '|' < "$W/ssh.log")"; fi; fi
  : > "$W/ssh.log"
  o2=$(printf '%s\n' "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1)
  if grep -q 'SUCC4' <<< "$o2" && ! grep -qx 'ROW-EXIT=0' <<< "$o2" && [ ! -s "$W/ssh.log" ]; then ok "row $o in a shell WITHOUT SUCC4: refused by the prefix, the fake ssh was never called"
  else no "row $o without SUCC4: $(tr '\n' '|' <<< "$o2" | tail -c 200)"; fi
done
# CAND-M re-pin: no printed arm command names the superseded CAND5; rows 5w and 5b exist and name CAND-M in full (RUNBOOK-only rows: nothing is sent, so only the printed text is checked)
CANDM=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; C5=0
for r in 0 0r 3 4 5 5a 6 7 7r 8 10 11 12 13 14 R N; do row "$r" | grep -q '24a21815' && { C5=$((C5+1)); echo "  row $r prints a CAND5 literal"; }; done
[ "$C5" = 0 ] && ok "no printed arm or check command (rows 0, 0r, 3-8, 5a, 7r, 10-14, R, N) carries the superseded CAND5 24a21815" || no "CAND5 literal in $C5 printed command cell(s)"
W5=$(row 5w); B5=$(row 5b)   # review 2 (22 Dec): 5w prints the pack, upload, verified prep and a ledger WANT branch (G-001, G-005)
grep -qF "gap029-stage.ts pack --rev $CANDM --out-dir <NEW_DIR>" <<< "$W5" && grep -qF "cat > /home/arm/ops/gap029-stages/${CANDM:0:8}/in/cand.tar.gz" <<< "$W5" \
  && grep -qF "bash cand/tools/v2/gap029-ops/prod-stage.sh prep $CANDM <H>" <<< "$W5" && grep -qF "prod-stage.sh ledger $CANDM <WANT>" <<< "$W5" \
  && grep -qF '`<WANT>` = `base` when P1 printed ledger 118 and `candidate` when P1 printed 119' <<< "$W5" \
  && grep -qF "prod-stage.sh ledger $CANDM candidate" <<< "$B5" && ! grep -q '24a21815' <<< "$W5$B5" \
  && ok "rows 5w and 5b exist (RUNBOOK-only): pack at CAND-M, upload to ${CANDM:0:8}/in, hash-checked prep, ledger <WANT> branched on P1 (base at 118, candidate on a re-sit), and 5b 'ledger ... candidate'; no CAND5" || no "rows 5w/5b: [$(tr '\n' ' ' <<< "$W5$B5" | cut -c1-300)]"
rowpass() { awk -F' \\| ' -v r="$1" '$1 == "| " r { print $4; exit }' <<< "$RB"; }
P6=$(git -C "$WT" show "$SREV4:$P/scripts/r1-p3-build.sh" | tr -d '\r')
PT="PASS the build's site design resolves to classic (source db): the Classic bundle will be baked"
grep -qF "$PT" <<< "$(rowpass 6)" && grep -qF "echo \"$PT\"" <<< "$P6" && ok "row 6's site-design PASS line is the text the staged r1-p3-build.sh prints (review 2 G-003)" || no "row 6 PASS text is not r1-p3-build.sh's"
grep -qF 'go to row 5b, then row 6' <<< "$(rowpass 5a)" && ok "row 5a's ALREADY APPLIED path passes through row 5b (review 2 G-001)" || no "row 5a ALREADY APPLIED skips 5b"
# CAND5 re-pin: row 5a, A1 backup and A2 apply (the cell holds both; take the two arm commands)
AC=$(row 5a); A1=$(sed -n 's/^A1: `\([^`]*\)`.*/\1/p' <<< "$AC" | SUBS); A2=$(sed -n 's/.* A2: `\([^`]*\)`.*/\1/p' <<< "$AC" | SUBS)
# C8 fix A-prime (24 Dec 2026): A1 and A2 now send the section 0a PREP first (r1-m119-migrate.sh's bracket needs it) and carry ": ${PREP:?}"
ACMD=("$A1" "$A2"); AARG=("backup $T 0123456789abcdef0123456789abcdef" "apply $T 0123456789abcdef0123456789abcdef /home/arm/backups/afldb-r1-m119-pre-20261208T000000Z")
want=$(git -C "$WT" show "$SREV4:$P/scripts/r1-m119-migrate.sh" | tr -d '\r' | sha256sum | cut -c1-64)
for i in 0 1; do
  c=${ACMD[$i]}; : > "$W/ssh.log"; o1=$(printf '%s\n' "$BLOCK" "$(pblock)" "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o1"
  if [ -n "$c" ] && grep -qF ': "${SUCC4:?}" && : "${PREP:?}" && ' <<< "$c" && grep -qF '"$SUCC4/r1-m119-migrate.sh"' <<< "$c" && { [ $i = 0 ] || grep -qF 'MSYS_NO_PATHCONV=1 $S bash -s --' <<< "$c"; } \
    && grep -qx "PREP VERIFIED $T" <<< "$o1" && grep -qx 'ROW-EXIT=0' <<< "$o1" && grep -qx "SSH-ARGS bash -s -- ${AARG[$i]}" "$W/ssh.log" && grep -qx "SSH-STDIN $want" "$W/ssh.log" && [ "$(grep -c '^SSH-ARGS' "$W/ssh.log")" = 1 ]
  then ok "row 5a A$((i+1)) as printed: after SUCC4 VERIFIED and PREP VERIFIED sends exactly r1-m119-migrate.sh at SREV4 (sha256 ${want:0:16}) with 'bash -s -- ${AARG[$i]}'"
  else no "row 5a A$((i+1)): [$c] $(tr '\n' '|' <<< "$o1" | tail -c 200) $(tr '\n' '|' < "$W/ssh.log")"; fi
  : > "$W/ssh.log"; o4=$(printf '%s\n' "$BLOCK" "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o4"
  if [ -n "$c" ] && grep -q '^SUCC4 VERIFIED ' <<< "$o4" && grep -q 'PREP' <<< "$o4" && ! grep -qx 'ROW-EXIT=0' <<< "$o4" && [ ! -s "$W/ssh.log" ]
  then ok "row 5a A$((i+1)) in a shell with SUCC4 but WITHOUT section 0a: refused by the PREP prefix, the fake ssh was never called (C8)"
  else no "row 5a A$((i+1)) without PREP: $(tr '\n' '|' <<< "$o4" | tail -c 200) ssh.log: $(tr '\n' '|' < "$W/ssh.log")"; fi
  : > "$W/ssh.log"; o2=$(printf '%s\n' "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1)
  if [ -n "$c" ] && grep -q 'SUCC4' <<< "$o2" && ! grep -qx 'ROW-EXIT=0' <<< "$o2" && [ ! -s "$W/ssh.log" ]; then ok "row 5a A$((i+1)) in a shell WITHOUT SUCC4: refused by the prefix, the fake ssh was never called"
  else no "row 5a A$((i+1)) without SUCC4: $(tr '\n' '|' <<< "$o2" | tail -c 200)"; fi
done
# rollback row R: R1 links, R2 verify (the cell holds both; take the two arm commands)
RC=$(row R); R1=$(sed -n 's/^R1: `\([^`]*\)`.*/\1/p' <<< "$RC" | SUBS)
grep -qF '… -- verify <INV> <NEW_BUILD>' <<< "$RC" && ok "row R prints R2 as '… -- verify <INV> <NEW_BUILD>' (R1 with its arguments replaced)" || no "row R: no R2 verify form in [$RC]"
RCMD=("$R1" "${R1/-- links/-- verify 0123456789abcdef0123456789abcdef PrintedCheckBuild0000}")
RARG=("links" "verify 0123456789abcdef0123456789abcdef PrintedCheckBuild0000")
want=$(git -C "$WT" show "$SREV4:$P/scripts/r1-rollback.sh" | tr -d '\r' | sha256sum | cut -c1-64)
for i in 0 1; do
  c=${RCMD[$i]}; : > "$W/ssh.log"; o1=$(printf '%s\n' "$BLOCK" "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o1"
  if [ -n "$R1" ] && grep -qF ': "${SUCC4:?}" && ' <<< "$c" && grep -qx 'ROW-EXIT=0' <<< "$o1" && grep -qx "SSH-ARGS bash -s -- ${RARG[$i]}" "$W/ssh.log" && grep -qx "SSH-STDIN $want" "$W/ssh.log"
  then ok "row R$((i+1)) as printed: sends exactly r1-rollback.sh at SREV4 with 'bash -s -- ${RARG[$i]}'"
  else no "row R$((i+1)): [$c] $(tr '\n' '|' <<< "$o1" | tail -c 200) $(tr '\n' '|' < "$W/ssh.log")"; fi
done
# row 0 for real: r1-ready.sh on the staged bytes against the FIXTURE clone (HEAD = T, the packet under test; section P); no network.
# The expected pending list follows the staged SITTING_DATE literal: PENDING -> five inputs; dated -> approval and endpoint only.
C0=$(row 0 | SUBS | sed -e "s|/d/dev/afldb|$FXC|g"); : > "$W/net.log"
SLIT=$(git -C "$WT" show "$SREV4:$P/scripts/r1-p1-precheck.sh" | sed -n "s/^SITTING_DATE='\([^']*\)'.*\$/\1/p")
if [ "$SLIT" = PENDING ]; then R0WANT='^READY RESULT STOP: 5 input(s) pending (sitting-date window approval endpoint g0-date)'; else R0WANT='^READY RESULT STOP: 2 input(s) pending (approval endpoint)'; fi
o0=$(printf '%s\n' "$BLOCK" "$(pblock)" "$C0" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o0"; printf '%s\n' "$o0" | grep -E '^(READY|PENDING|ROW-EXIT|PREP)' | sed 's/^/    | /'
grep -qx 'ROW-EXIT=1' <<< "$o0" && grep -q "$R0WANT" <<< "$o0" && grep -q '^READY type-check PASS' <<< "$o0" && [ ! -s "$W/net.log" ] && grep -qx "PREP VERIFIED $T" <<< "$o0" \
  && grep -q "^READY packet PASS staged scripts verify; manifest $MAN = SHA256SUMS at SREV4 ${SREV4:0:12}" <<< "$o0" && grep -q '^READY next-morning PASS ' <<< "$o0" \
  && grep -q "^READY refs PASS the migration delta CAND..${T:0:12} is exactly the excluded A 120_data_issue_adjudications.sql" <<< "$o0" \
  && ok "row 0 as printed (staged SITTING_DATE '$SLIT'): PREP VERIFIED, READY packet PASS (the section 0 block's SREV4 and manifest), next-morning PASS, refs PASS (C8 input 8), type-check PASS, '${R0WANT#^}' (exit 1), no curl call" || no "row 0: $(tr '\n' '|' <<< "$o0" | tail -c 300)"
# dated packet: row 0 in a shell where section 0a did not run, and with the clone HEAD moved off PREP after section 0a: r1-ready.sh never runs
o0b=$(printf '%s\n' "$BLOCK" "$C0" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o0b"
grep -qF ': "${PREP:?}" && [ "$(git -C' <<< "$C0" && grep -q 'PREP' <<< "$o0b" && ! grep -qx 'ROW-EXIT=0' <<< "$o0b" && ! grep -q '^== R1 READY' <<< "$o0b" \
  && ok "row 0 in a shell WITHOUT section 0a: refused by the PREP prefix; r1-ready.sh never ran" || no "row 0 without PREP: $(tr '\n' '|' <<< "$o0b" | tail -c 300)"
o0c=$(printf '%s\n' "$BLOCK" "$(pblock)" "git -C '$FXC' update-ref refs/heads/main $PREV_MERGE" "$C0" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o0c"; git -C "$FXC" update-ref refs/heads/main "$T"
grep -qx "PREP VERIFIED $T" <<< "$o0c" && ! grep -qx 'ROW-EXIT=0' <<< "$o0c" && ! grep -q '^== R1 READY' <<< "$o0c" \
  && ok "row 0 after PREP VERIFIED but with the clone HEAD then moved to the previous merge ${PREV_MERGE:0:12}: refused by the HEAD = PREP test; r1-ready.sh never ran" || no "row 0 HEAD moved: $(tr '\n' '|' <<< "$o0c" | tail -c 300)"
# section P: the section 0a block as printed against fixture states; each in a fresh shell after section 0
pcase() { # LABEL EXPECT(VERIFIED:<sha>|STOP) [SHELL-PREFIX-LINES...]
  local lab=$1 exp=$2 out; shift 2
  out=$(printf '%s\n' "$BLOCK" "$@" "$(pblock)" 'echo "P-EXIT=$? PREP=${PREP:-unset}"' | run_shell 2>&1); unstage "$out"
  case $exp in
    VERIFIED:*) if grep -qx "PREP VERIFIED ${exp#VERIFIED:}" <<< "$out" && grep -qx "P-EXIT=0 PREP=${exp#VERIFIED:}" <<< "$out"; then ok "P $lab: PREP VERIFIED ${exp#VERIFIED:}"; else no "P $lab: $(tr '\n' '|' <<< "$out" | tail -c 300)"; fi;;
    STOP) if grep -qx 'PREP STOP' <<< "$out" && grep -q '^P-EXIT=1 PREP=unset$' <<< "$out" && ! grep -q '^PREP VERIFIED' <<< "$out"; then ok "P $lab: PREP STOP, exit 1, PREP unset"; else no "P $lab: $(tr '\n' '|' <<< "$out" | tail -c 300)"; fi;;
  esac; }
M2=$(fxg commit-tree "$T^{tree}" -p "$T" -m 'FIXTURE: a later commit on main (stands in for an owner approval commit; never pushed)')
XT=$(GIT_INDEX_FILE=$FX/idx fxg read-tree "$T" && echo 'FIXTURE: not the pinned manifest' | fxg hash-object -w --stdin | { read -r xb; GIT_INDEX_FILE=$FX/idx fxg update-index --cacheinfo "100644,$xb,$P/scripts/SHA256SUMS"; } && GIT_INDEX_FILE=$FX/idx fxg write-tree)
XM=$(fxg commit-tree "$XT" -p "$T" -m 'FIXTURE: main whose scripts manifest is not the section 0 pin (never pushed)')
echo "[PREP FIXTURE] later commit M2 $M2; bad-manifest commit $XM; previous merge $PREV_MERGE; pre-PR7 main $PRE7"
fxset "$T" "$T" "$T" "$T";                     pcase "matching: main = peeled annotated tag = clone origin/main = clone HEAD = T" "VERIFIED:$T"
fxset "$T" "$PREV_MERGE" "$T" "$T";            pcase "stale tag: main = T but afldb-gate-reviewed still peels to the previous merge ${PREV_MERGE:0:12}" STOP
fxset "$M2" "$PREV_MERGE" "$M2" "$M2";         pcase "stale tag after a later main commit: main = M2, tag at the previous merge" STOP
fxset "$M2" "$M2" "$T" "$T";                   pcase "main and tag moved to M2, the clone not fetched (origin/main and HEAD still T)" STOP
fxset "$M2" "$M2" "$M2" "$T";                  pcase "clone fetched (origin/main = M2) but HEAD still T" STOP
fxset "$M2" "$M2" "$M2" "$M2";                 pcase "later commit M2 on main (an approval commit): fetched and checked out -> verified with no new literal" "VERIFIED:$M2"
fxset "$XM" "$XM" "$XM" "$XM";                 pcase "main whose committed scripts manifest is not the section 0 pin" STOP
fxset "$PRE7" "$PRE7" "$PRE7" "$PRE7";         pcase "squash-like main without SREV4 (${PRE7:0:12})" STOP
fxset "$T" "light:$T" "$T" "$T";               pcase "lightweight tag naming T (read directly, as the ws-accept checker reads it)" "VERIFIED:$T"
fxset "$T" "light:$PREV_MERGE" "$T" "$T";      pcase "lightweight tag naming the previous merge" STOP
fxset "$T" "$T" "$T" "$T"; mv "$FXB" "$FXB.away"; pcase "authority remote unreadable (ls-remote fails)" STOP; mv "$FXB.away" "$FXB"
git -C "$FXC" remote set-url origin "$FXU.other"; pcase "the clone's origin is not the authority URL" STOP; git -C "$FXC" remote set-url origin "$FXU"
pcase "a stale PREP left in the shell is unset before the checks (tag at the previous merge)" STOP "PREP=$PREV_MERGE" "git -C '$FXB' -c user.name=FIXTURE -c user.email=fixture@invalid tag -f -a -m FIXTURE afldb-gate-reviewed $PREV_MERGE > /dev/null"
fxset "$T" "$T" "$T" "$T"
onp=$(printf '%s\n' "$(pblock)" 'echo "P-EXIT=$? PREP=${PREP:-unset}"' | run_shell 2>&1)
grep -q 'SUCC4' <<< "$onp" && ! grep -q '^PREP VERIFIED' <<< "$onp" && ! grep -q "PREP=$T" <<< "$onp" && ok "P without section 0 (no SUCC4): the block refuses at its SUCC4 prefix; PREP is never set" || no "P without SUCC4: $(tr '\n' '|' <<< "$onp" | tail -c 200)"
# rows 13 and 14 with --print-config: live configuration printed; nothing created, nothing contacted
C13=$(row 13 | SUBS); C14=$(row 14 | SUBS); SITL='SIT=$HOME/afldb-d4-sitting-PRINTED && mkdir -- "$SIT"'
o13=$(printf '%s\n' "$BLOCK" "$SITL" "$C13 --print-config" 'echo ROW-EXIT=$?' 'ls -A "$SIT" | wc -l | sed "s/^/SIT-ENTRIES=/"' | run_shell 2>&1); unstage "$o13"
grep -qx 'ROW-EXIT=0' <<< "$o13" && grep -q "^S9 CONFIG origin=https://beta.afldb.com mode=live evidence=$W/home/afldb-d4-sitting-PRINTED/s9-promote serving=PrintedCheckBuild0000 other=XWruOm_9nLCSMY8nGPqYU curl=-q,--noproxy-all" <<< "$o13" \
  && grep -q '^S9 CONFIG ONLY: nothing was created and nothing was contacted' <<< "$o13" && grep -qx 'SIT-ENTRIES=0' <<< "$o13" && [ ! -s "$W/net.log" ] \
  && ok "row 13 as printed + --print-config: live origin https://beta.afldb.com, evidence dir \$SIT/s9-promote, nothing created, no curl call" || no "row 13: $(tr '\n' '|' <<< "$o13" | tail -c 400)"
rm -r -- "$W/home/afldb-d4-sitting-PRINTED"
o13b=$(printf '%s\n' "$BLOCK" "$SITL" 'export S9_BASE=http://127.0.0.1:3272' "$C13" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o13b"
grep -qx 'ROW-EXIT=2' <<< "$o13b" && grep -q 'STOP S9_BASE is set' <<< "$o13b" && [ ! -s "$W/net.log" ] && ok "row 13 with an inherited S9_BASE: refused (exit 2), no curl call" || no "row 13 S9_BASE: $(tr '\n' '|' <<< "$o13b" | tail -c 300)"
NODEW="/c/Program Files/nodejs"; rm -r -- "$W/home/afldb-d4-sitting-PRINTED"
o14=$(printf '%s\n' "$BLOCK" "$SITL" "$C14 --print-config" 'echo ROW-EXIT=$?' 'ls -A "$SIT" | wc -l | sed "s/^/SIT-ENTRIES=/"' | run_shell PATH="$W/shim:/usr/bin:/bin:/mingw64/bin:$NODEW:$PATH" 2>&1); unstage "$o14"
grep -qx 'ROW-EXIT=0' <<< "$o14" && grep -q "^BROWSER CONFIG origin=https://beta.afldb.com mode=live out=.*afldb-d4-sitting-PRINTED[/\\\\]browser unaccepted=1897 .* headless=no cookie-seam=no" <<< "$o14" && grep -qx 'SIT-ENTRIES=0' <<< "$o14" \
  && ok "row 14 as printed + --print-config: live origin, output dir \$SIT/browser, headless=no cookie-seam=no, nothing created" || no "row 14: $(tr '\n' '|' <<< "$o14" | tail -c 400)"
rm -r -- "$W/home/afldb-d4-sitting-PRINTED"
o14b=$(printf '%s\n' "$BLOCK" "$SITL" 'export R1_HEADLESS=1' "$C14" 'echo ROW-EXIT=$?' 'ls -A "$SIT" | wc -l | sed "s/^/SIT-ENTRIES=/"' | run_shell PATH="$W/shim:/usr/bin:/bin:/mingw64/bin:$NODEW:$PATH" 2>&1); unstage "$o14b"
! grep -qx 'ROW-EXIT=0' <<< "$o14b" && grep -q 'R1_HEADLESS is set' <<< "$o14b" && grep -qx 'SIT-ENTRIES=0' <<< "$o14b" && ok "row 14 with an inherited R1_HEADLESS: refused, nothing created" || no "row 14 R1_HEADLESS: $(tr '\n' '|' <<< "$o14b" | tail -c 300)"
# re-pin r2 (R2-004): rows 13 and 14 in a shell where row 0's SIT line did not run
for e in "13|$C13" "14|$C14"; do IFS='|' read -r o c <<< "$e"; : > "$W/net.log"
  o3=$(printf '%s\n' "$BLOCK" "$c --print-config" 'echo ROW-EXIT=$?' | run_shell PATH="$W/shim:/usr/bin:/bin:/mingw64/bin:$NODEW:$PATH" 2>&1); unstage "$o3"
  if grep -qF ': "${SIT:?}" && ' <<< "$c" && grep -q 'SIT' <<< "$o3" && ! grep -qx 'ROW-EXIT=0' <<< "$o3" && ! grep -q 'CONFIG' <<< "$o3" && [ ! -e "$W/home/s9-promote" ] && [ ! -e "$W/home/browser" ] && [ ! -s "$W/net.log" ]
  then ok "row $o in a shell WITHOUT SIT: refused by the prefix before the script ran; nothing created"; else no "row $o without SIT: $(tr '\n' '|' <<< "$o3" | tail -c 300)"; fi
done
# re-pin r2 (R2-010, R2-002): every r1-next-morning.sh command of row N carries the SUCC4 prefix, and close is step (6); row R's S9 is guarded
CN=$(row N); nb=$(grep -o 'bash "$SUCC4/r1-next-morning.sh" [a-z]*' <<< "$CN" | wc -l); np=$(grep -o ': "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" [a-z]*' <<< "$CN" | wc -l)
[ "$nb" = 4 ] && [ "$np" = 4 ] && grep -qF '(6), whatever (5) said' <<< "$CN" && grep -qF ': "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" close <the next day' <<< "$CN" \
  && ok "row N: preserve, check, classify and close all carry the SUCC4 prefix ($np of $nb); close is step (6)" || no "row N: $nb commands, $np prefixed"
grep -qF 'then `: "${SUCC4:?}" && : "${SIT:?}" && bash "$SUCC4/r1-s9-public-smoke.sh" https://beta.afldb.com "$SIT/s9-rollback"' <<< "$RC" && ok "row R: the S9-after-rollback command carries the SUCC4 and SIT prefixes" || no "row R: S9 command unguarded"

# N-ws (Astra r1 MED 2): Git Bash is the real runtime of r1-next-morning.sh, so the STAGED r1-next-morning.sh and r1-p2-ff.sh (copied out of the
# SUCC4 directory the section 0 block verified, in that shell) run HERE, with HOME a private directory, from a private directory whose p2
# SITTING_DATE is a dated FIXTURE-NOT-APPROVED literal (the only changed line; re-dated per cycle). preserve takes only that literal; classify and
# close take exactly the derived next calendar date. Nothing dated or approved is written into the repository; the private directories are removed.
CPL='cp "$SUCC4/r1-next-morning.sh" "$SUCC4/r1-p2-ff.sh"'
NWD=$(mktemp -d) && mkdir "$NWD/stg" "$NWD/home" && NWH=$NWD/home || { no "N-ws: cannot make a private directory"; NWD=; }
if [ -n "$NWD" ]; then
  onws=$(printf '%s\n' "$BLOCK" "$CPL '$NWD/stg/'" 'echo NWS-COPY=$?' | run_shell 2>&1); unstage "$onws"
  cp "$NWD/stg/r1-p2-ff.sh" "$NWD/p2.orig" 2> /dev/null
  nwsha() { tr -d '\r' < "$1" | sha256sum | cut -c1-64; }
  if grep -q '^SUCC4 VERIFIED ' <<< "$onws" && grep -qx 'NWS-COPY=0' <<< "$onws" && [ "$(nwsha "$NWD/stg/r1-next-morning.sh")" = "$(git -C "$WT" show "$SREV4:$P/scripts/r1-next-morning.sh" | tr -d '\r' | sha256sum | cut -c1-64)" ] \
    && [ "$(nwsha "$NWD/stg/r1-p2-ff.sh")" = "$(git -C "$WT" show "$SREV4:$P/scripts/r1-p2-ff.sh" | tr -d '\r' | sha256sum | cut -c1-64)" ]
  then ok "N-ws: after SUCC4 VERIFIED the staged r1-next-morning.sh and r1-p2-ff.sh were copied to a private directory; both are exactly the SREV4 bytes (CRs removed)"
  else no "N-ws: staging copy: $(tr '\n' '|' <<< "$onws" | tail -c 300)"; fi
  NWV=2026-12-10T02:31:07Z   # DEV FIXTURE: the GO line's verdict-at= and the wrapper PASS line's g0a-at=
  nwr() { NWO=$(env -i HOME="$NWH" PATH="$W/shim:/usr/bin:/bin:/mingw64/bin:$PATH" bash "$NWD/stg/r1-next-morning.sh" "$@" 2>&1); NWRC=$?; }
  nwsum() { (cd "$1" && find . -mindepth 1 | sort; find . -type f -exec sha256sum {} + | sort); }
  nwh32() { printf "$1%.0s" $(seq 1 32); }
  nwout() { tr '\n' '|' <<< "$NWO" | cut -c1-260; }
  nws_date() { NWSD=$1; sed "s|^SITTING_DATE='[^']*' .*\$|SITTING_DATE='$1'   # FIXTURE-NOT-APPROVED|" "$NWD/p2.orig" > "$NWD/stg/r1-p2-ff.sh.new" && mv "$NWD/stg/r1-p2-ff.sh.new" "$NWD/stg/r1-p2-ff.sh"; }
  NSL=$(sed -n "s/^SITTING_DATE='\([^']*\)' .*\$/\1/p" "$NWD/p2.orig"); NOTSL=2026-12-09; [ "$NSL" != "$NOTSL" ] || NOTSL=2026-12-08   # the staged literal, and a date that is not it
  nws_onediff() { local d; d=$(diff "$NWD/p2.orig" "$NWD/stg/r1-p2-ff.sh"); [ "$(grep -c '^>' <<< "$d")" = 1 ] && [ "$(grep -c '^<' <<< "$d")" = 1 ] && grep -qx "> SITTING_DATE='$1'   # FIXTURE-NOT-APPROVED" <<< "$d"; }
  nws_v() { printf 'OWNER VERDICT G0 PASS transport=production ssh=ssh.exe date=%s invocation=%s dump=%s sha256=%s dispatch=ok g0a-nonce=%s g0a-at=%s g0a-boot=%s g0a-access-epoch=%s offhost=ok g0b-nonce=%s g0b-at=%s outcome=pass qualification=pinned qual-sha256=%s\n' \
      "$1" "$(nwh32 1)" "afldb_prod-${1//-/}-022003.dump" "$(printf %s "$1" | sha256sum | cut -c1-64)" "$(nwh32 4)" "$2" "$(nwh32 5)" "$(nwh32 6)" "$(nwh32 7)" "$2" "$(nwh32 8)$(nwh32 8)"; }   # DATE G0A-AT: the wrapper's line (C8 r5: outcome= and the class at its end)
  NWSD=2026-12-09   # the fixture sitting's own date
  nws_sit() { local d=$NWH/afldb-r9-accept; mkdir -p "$d" && printf 'BOOT-ID %s\nACCESS-EPOCH %s\nOWNER CHECKS RESULT PASS (sitting)\n' "$(nwh32 a)" "$(nwh32 b)" > "$d/afldb-r9-4.4.txt" \
    && cp "$d/afldb-r9-4.4.txt" "$d/afldb-r9-4.5.txt" && echo 'sitting 4.6' > "$d/afldb-r9-4.6.txt" && nws_v "$NWSD" 2026-12-01T02:31:07Z > "$d/g0.txt" && echo 'sitting accept' > "$d/accept.txt" && echo 0 > "$d/accept.exit" && touch -d '2 hours ago' "$d"/*; }
  nws_gate() { # VERDICT-DATE: this morning's gate files (a real-shaped G0 PASS line dated $1 whose g0a-at= is the GO's verdict-at=), newer than the marker
    local d=$NWH/afldb-r9-accept
    { echo 'G0 PROD RESULT PASS'; nws_v "$1" "$NWV"; } > "$d/g0.exit.tmp"; mv "$d/g0.exit.tmp" "$d/g0.txt"; echo 0 > "$d/g0.exit"
    printf 'ACCEPT owner-checks PASS\nGATE ACCEPT RELEASE-G0 GO transport=production boot=%s access-epoch=%s pin-rev=X checker-rev=Y authority-record=Y wrapper-packet=Z owner-checks-at=1 reverify-at=2 version-at=3 verdict-at=%s confirm-at=5 checked-at=6 clock=c\n' "$(nwh32 c)" "$(nwh32 d)" "$NWV" > "$d/accept.txt"
    echo 0 > "$d/accept.exit"; touch -d 'now + 1 minute' "$d/g0.txt" "$d/g0.exit" "$d/accept.txt" "$d/accept.exit"; }
  # (1) the STAGED shipped bytes: preserve of a date that is not the staged p2's SITTING_DATE literal (PENDING, or the dated packet's date) refuses and moves nothing
  nws_sit; B0=$(nwsum "$NWH")
  nwr preserve "$NOTSL"
  if [ "$(grep -c "^SITTING_DATE='$NSL' " "$NWD/stg/r1-p2-ff.sh")" = 1 ] && [ "$NWRC" = 2 ] && grep -qF "STOP $NOTSL is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE '$NSL')" <<< "$NWO" \
    && grep -qF 'nothing was moved' <<< "$NWO" && [ "$(nwsum "$NWH")" = "$B0" ] && [ "$(ls -A "$NWH")" = afldb-r9-accept ]
  then ok "N-ws: the STAGED r1-next-morning.sh preserve $NOTSL beside the staged p2 (SITTING_DATE '$NSL'): exit 2, 'nothing was moved', the evidence directory byte-identical, nothing created"
  else no "N-ws staged preserve (SITTING_DATE '$NSL'): rc=$NWRC $(nwout)"; fi
  rm -r -- "$NWH/afldb-r9-accept"
  # (2) preserve of a date other than the (re-dated) literal; (3) a full cycle across a month and year end, with a wrong classify date,
  #     a valid GO for the wrong day, a wrong close date and the exact archive path; (4) the derived next day against LITERAL strings
  nws_date 2026-12-30; nws_sit; B0=$(nwsum "$NWH"); nwr preserve 2026-12-31
  if nws_onediff 2026-12-30 && [ "$NWRC" = 2 ] && grep -qF "STOP 2026-12-31 is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE '2026-12-30')" <<< "$NWO" && [ "$(nwsum "$NWH")" = "$B0" ]
  then ok "N-ws: preserve 2026-12-31 beside a p2 dated 2026-12-30 (one-line FIXTURE-NOT-APPROVED diff): exit 2, nothing moved"
  else no "N-ws preserve of another date: rc=$NWRC $(nwout)"; fi
  rm -r -- "$NWH/afldb-r9-accept"
  nws_cycle() { # SITTING-DATE NEXT-DATE(literal) WRONG-DATE WRONG-VERDICT-DATE
    local sd=$1 nd=$2 bad=$3 wd=$4 b m ac=$NWH/afldb-r9-accept md=$NWH/afldb-r9-accept-morning-$2
    nws_date "$sd"; nws_sit
    if nws_onediff "$sd"; then ok "N-ws $sd: the staged p2 re-dated; exactly one line differs (SITTING_DATE='$sd' # FIXTURE-NOT-APPROVED)"; else no "N-ws $sd: the p2 diff is not exactly one line"; fi
    nwr preserve "$sd"
    if [ "$NWRC" = 0 ] && [ -f "$NWH/afldb-r9-accept-sitting-$sd/g0.txt" ] && grep -qx "sitting=$sd" "$ac/.r1-next-morning"; then ok "N-ws $sd: preserve on the staged script: exit 0, the sitting's evidence kept at afldb-r9-accept-sitting-$sd, the marker names $sd"
    else no "N-ws $sd: preserve rc=$NWRC $(nwout)"; fi
    nws_gate "$nd"; b=$(nwsum "$ac"); nwr classify "$bad"
    if [ "$NWRC" = 2 ] && grep -qF "is $nd, and classify takes exactly that date (the gate's G0DATE); nothing was classified" <<< "$NWO" && ! grep -q 'NEXT-MORNING RESULT' <<< "$NWO" && [ "$(nwsum "$ac")" = "$b" ]
    then ok "N-ws $sd: classify $bad (not the derived $nd) over a complete PASS set: exit 2, 'nothing was classified', no RESULT line, files untouched"; else no "N-ws $sd: classify $bad: rc=$NWRC $(nwout)"; fi
    nwr classify "$nd"
    if [ "$NWRC" = 0 ] && grep -q '^NEXT-MORNING RESULT PASS: GATE ACCEPT RELEASE-G0 GO' <<< "$NWO" && [ "$(tail -n 1 <<< "$NWO")" = 'NEXT-MORNING OUTCOME PASS' ] && grep -qF "for $nd (the next morning of the sitting $sd; G0 verdict date=$nd), are accepted" <<< "$NWO"
    then ok "N-ws $sd: classify $nd (derived) with a real-shaped OWNER VERDICT G0 PASS date=$nd and a matching GO: RESULT PASS, exit 0"; else no "N-ws $sd: classify $nd: rc=$NWRC $(nwout)"; fi
    nws_gate "$wd"; nwr classify "$nd"
    if [ "$NWRC" = 1 ] && grep -qF "NEXT-MORNING RESULT WRONG-DATE: the gate accepted a G0 verdict for $wd, not $nd (the next morning of the sitting $sd)" <<< "$NWO" && ! grep -q 'NEXT-MORNING RESULT PASS' <<< "$NWO"
    then ok "N-ws $sd: a valid GO whose verdict date= is $wd: RESULT WRONG-DATE for $nd, exit 1, never a PASS"; else no "N-ws $sd: wrong-day GO: rc=$NWRC $(nwout)"; fi
    b=$(nwsum "$ac"); m=$(ls "$NWH" | grep '^afldb-r9-accept-morning-' | tr '\n' ' '); nwr close "$bad"
    if [ "$NWRC" = 2 ] && grep -qF "is $nd, and close takes exactly that date (the gate's G0DATE); nothing was moved" <<< "$NWO" && [ "$(nwsum "$ac")" = "$b" ] && [ -f "$ac/.r1-next-morning" ] \
      && [ "$(ls "$NWH" | grep '^afldb-r9-accept-morning-' | tr '\n' ' ')" = "$m" ] && [ ! -e "$NWH/afldb-r9-accept-morning-$bad" ]
    then ok "N-ws $sd: close $bad (not the derived $nd): exit 2, 'nothing was moved', the morning directory (marker included) byte-identical, no archive created"; else no "N-ws $sd: close $bad: rc=$NWRC $(nwout)"; fi
    nwr close "$nd"
    if [ "$NWRC" = 0 ] && grep -qF "NEXT-MORNING CLOSED $md (sitting $sd, " <<< "$NWO" && [ -f "$md/g0.txt" ] && [ -f "$md/.r1-next-morning" ] && [ ! -e "$ac" ] && [ -f "$NWH/afldb-r9-accept-sitting-$sd/g0.txt" ]
    then ok "N-ws $sd: close $nd: the archive is exactly $(basename "$md") (marker and gate files inside), no afldb-r9-accept left, the sitting copy kept"; else no "N-ws $sd: close $nd: rc=$NWRC $(nwout)"; fi
  }
  nws_cycle 2026-12-31 2027-01-01 2027-01-02 2026-12-31   # the month AND year end
  nws_lit() { # SITTING-DATE EXPECTED-NEXT-DATE (a LITERAL): the derived next day, read from the STOP message of a wrong classify, then closed via exactly that date
    local sd=$1 want=$2 got ac=$NWH/afldb-r9-accept
    nws_date "$sd"; nws_sit; nwr preserve "$sd"
    if [ "$NWRC" != 0 ]; then no "N-ws literal $sd: preserve rc=$NWRC $(nwout)"; rm -rf -- "$ac"; return; fi
    nwr classify "$sd"; got=$(sed -n 's/^STOP classify [0-9-]*: the next morning of the preserved sitting [0-9-]* (marker [^)]*) is \([0-9-]*\), and classify takes exactly that date.*$/\1/p' <<< "$NWO")
    if [ "$NWRC" = 2 ] && [ "$got" = "$want" ]; then ok "N-ws literal: the next morning of the sitting $sd is $want (the staged script's STOP message names $got)"; else no "N-ws literal $sd: wanted $want, got '${got:-none}': rc=$NWRC $(nwout)"; fi
    nwr close "$want"
    if [ "$NWRC" = 0 ] && [ -f "$NWH/afldb-r9-accept-morning-$want/.r1-next-morning" ] && [ ! -e "$ac" ]; then ok "N-ws literal: close $want archived the morning to exactly afldb-r9-accept-morning-$want"; else no "N-ws literal $sd: close $want: rc=$NWRC $(nwout)"; fi
  }
  nws_lit 2027-02-28 2027-03-01   # a non-leap February end
  nws_lit 2028-02-28 2028-02-29   # a leap year: the 29th exists
  nws_lit 2028-02-29 2028-03-01   # the leap day itself
  nws_lit 2026-11-30 2026-12-01   # a 30-day month end
  rm -rf -- "$NWD"; if [ -e "$NWD" ]; then no "N-ws: the private directory $NWD was not removed"; else ok "N-ws: the private HOME and staging directory were removed"; fi
  [ ! -s "$W/net.log" ] && ok "N-ws: no curl call (the shim log is empty)" || no "N-ws: the curl shim was called"
fi

echo "[RESIDUE] staging directories made by the section 0 block in this run and removed: $NSTG"
echo "PRINTED CHECK RESULT $([ $NF = 0 ] && echo PASS || echo FAIL): $NP passed, $NF failed"
[ $NF = 0 ]
