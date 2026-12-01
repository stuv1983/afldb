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
SUBS() { sed -e "s|<PREP>|1175f212491f92d5bf81b080a00a683646839cbd|g" -e "s|<HOLD_ID>|0123456789abcdef0123456789abcdef|g" -e "s|<UNACCEPTED_YEARS>|1897|g" \
  -e "s|<LOG>|/home/arm/afldb-build-a21eeb05.log|g" -e "s|<NEW_ID>|a21eeb05c18f-PrintedCheckBuild0000|g" -e "s|<INV>|0123456789abcdef0123456789abcdef|g" \
  -e "s|<NEW_BUILD>|PrintedCheckBuild0000|g" -e "s|<SREV4>|$SREV4|g" -e "s|<manifest digest>|$MAN|g" -e 's|`||g' -e 's|^ *R[12]: ||'; }
# the arm rows: order, script, expected args after `bash -s --`
ARM=("3|r1-p1-precheck.sh|1175f212491f92d5bf81b080a00a683646839cbd" "4|r1-rawhead.sh|baseline 1897" "5|r1-p2-ff.sh|1175f212491f92d5bf81b080a00a683646839cbd 0123456789abcdef0123456789abcdef"
     "6|r1-p3-build.sh|0123456789abcdef0123456789abcdef" "7|r1-p3b-build-check.sh|/home/arm/afldb-build-a21eeb05.log" "8|r1-p4-gate-promote.sh|a21eeb05c18f-PrintedCheckBuild0000 0123456789abcdef0123456789abcdef"
     "10|r1-p5-accept.sh|a21eeb05c18f-PrintedCheckBuild0000 0123456789abcdef0123456789abcdef 0123456789abcdef0123456789abcdef" "11|r1-rawhead.sh|check 1897"
     "12|r1-p6-observe.sh|a21eeb05c18f-PrintedCheckBuild0000 0123456789abcdef0123456789abcdef")
for e in "${ARM[@]}"; do
  IFS='|' read -r o scr args <<< "$e"; c=$(row "$o" | SUBS)
  [ -n "$c" ] && grep -qF ': "${SUCC4:?}" && ' <<< "$c" && grep -qF "\"\$SUCC4/$scr\"" <<< "$c" || { no "row $o: the printed command lacks the SUCC4 prefix or does not select \"\$SUCC4/$scr\": [$c]"; continue; }
  : > "$W/ssh.log"
  o1=$(printf '%s\n' "$BLOCK" "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o1"
  want=$(git -C "$WT" show "$SREV4:$P/scripts/$scr" | tr -d '\r' | sha256sum | cut -c1-64)
  if grep -q '^SUCC4 VERIFIED ' <<< "$o1" && grep -qx 'ROW-EXIT=0' <<< "$o1" && grep -qx "SSH-ARGS bash -s -- $args" "$W/ssh.log" && grep -qx "SSH-STDIN $want" "$W/ssh.log" && [ "$(grep -c '^SSH-ARGS' "$W/ssh.log")" = 1 ]
  then ok "row $o as printed: after SUCC4 VERIFIED it sends exactly $scr at SREV4 (sha256 ${want:0:16}, CRs removed) with 'bash -s -- $args'"
  else no "row $o: $(tr '\n' '|' <<< "$o1" | tail -c 300) ssh.log: $(tr '\n' '|' < "$W/ssh.log")"; fi
  : > "$W/ssh.log"
  o2=$(printf '%s\n' "S='$W/fakessh'" "$c" 'echo ROW-EXIT=$?' | run_shell 2>&1)
  if grep -q 'SUCC4' <<< "$o2" && ! grep -qx 'ROW-EXIT=0' <<< "$o2" && [ ! -s "$W/ssh.log" ]; then ok "row $o in a shell WITHOUT SUCC4: refused by the prefix, the fake ssh was never called"
  else no "row $o without SUCC4: $(tr '\n' '|' <<< "$o2" | tail -c 200)"; fi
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
# row 0 for real: r1-ready.sh on the staged bytes against the owner's clone; no network
C0=$(row 0 | SUBS); : > "$W/net.log"
o0=$(printf '%s\n' "$BLOCK" "$C0" 'echo ROW-EXIT=$?' | run_shell 2>&1); unstage "$o0"; printf '%s\n' "$o0" | grep -E '^(READY|PENDING|ROW-EXIT)' | sed 's/^/    | /'
grep -qx 'ROW-EXIT=1' <<< "$o0" && grep -q '^READY RESULT STOP: 5 input(s) pending (sitting-date window approval endpoint g0-date)' <<< "$o0" && grep -q '^READY type-check PASS' <<< "$o0" && [ ! -s "$W/net.log" ] \
  && grep -q "^READY packet PASS staged scripts verify; manifest $MAN = SHA256SUMS at SREV4 ${SREV4:0:12}" <<< "$o0" && grep -q '^READY next-morning PASS ' <<< "$o0" \
  && ok "row 0 as printed: READY packet PASS (the section 0 block's SREV4 and manifest), next-morning PASS, type-check PASS, READY RESULT STOP with the five pending inputs (exit 1), no curl call" || no "row 0: $(tr '\n' '|' <<< "$o0" | tail -c 300)"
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

echo "[RESIDUE] staging directories made by the section 0 block in this run and removed: $NSTG"
echo "PRINTED CHECK RESULT $([ $NF = 0 ] && echo PASS || echo FAIL): $NP passed, $NF failed"
[ $NF = 0 ]
