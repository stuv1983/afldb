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
  nws_date() { sed "s|^SITTING_DATE='PENDING' .*\$|SITTING_DATE='$1'   # FIXTURE-NOT-APPROVED|" "$NWD/p2.orig" > "$NWD/stg/r1-p2-ff.sh.new" && mv "$NWD/stg/r1-p2-ff.sh.new" "$NWD/stg/r1-p2-ff.sh"; }
  nws_onediff() { local d; d=$(diff "$NWD/p2.orig" "$NWD/stg/r1-p2-ff.sh"); [ "$(grep -c '^>' <<< "$d")" = 1 ] && [ "$(grep -c '^<' <<< "$d")" = 1 ] && grep -qx "> SITTING_DATE='$1'   # FIXTURE-NOT-APPROVED" <<< "$d"; }
  nws_sit() { local d=$NWH/afldb-r9-accept; mkdir -p "$d" && printf 'BOOT-ID %s\nACCESS-EPOCH %s\nOWNER CHECKS RESULT PASS (sitting)\n' "$(nwh32 a)" "$(nwh32 b)" > "$d/afldb-r9-4.4.txt" \
    && cp "$d/afldb-r9-4.4.txt" "$d/afldb-r9-4.5.txt" && echo 'sitting 4.6' > "$d/afldb-r9-4.6.txt" && echo 'sitting g0' > "$d/g0.txt" && echo 'sitting accept' > "$d/accept.txt" && echo 0 > "$d/accept.exit" && touch -d '2 hours ago' "$d"/*; }
  nws_gate() { # VERDICT-DATE: this morning's gate files (a real-shaped G0 PASS line dated $1 whose g0a-at= is the GO's verdict-at=), newer than the marker
    local d=$NWH/afldb-r9-accept
    { echo 'G0 PROD RESULT PASS'; printf 'OWNER VERDICT G0 PASS transport=production ssh=ssh.exe date=%s invocation=%s dump=%s sha256=%s dispatch=ok g0a-nonce=%s g0a-at=%s g0a-boot=%s g0a-access-epoch=%s offhost=ok g0b-nonce=%s g0b-at=%s\n' \
      "$1" "$(nwh32 1)" "$(nwh32 2)" "$(nwh32 3)" "$(nwh32 4)" "$NWV" "$(nwh32 5)" "$(nwh32 6)" "$(nwh32 7)" "$NWV"; } > "$d/g0.txt"
    printf 'ACCEPT owner-checks PASS\nGATE ACCEPT RELEASE-G0 GO transport=production boot=%s access-epoch=%s pin-rev=X checker-rev=Y authority-record=Y wrapper-packet=Z owner-checks-at=1 reverify-at=2 version-at=3 verdict-at=%s confirm-at=5 checked-at=6 clock=c\n' "$(nwh32 c)" "$(nwh32 d)" "$NWV" > "$d/accept.txt"
    echo 0 > "$d/accept.exit"; touch -d 'now + 1 minute' "$d/g0.txt" "$d/accept.txt" "$d/accept.exit"; }
  # (1) the STAGED shipped bytes: SITTING_DATE is PENDING in the staged p2, so preserve refuses and moves nothing
  nws_sit; B0=$(nwsum "$NWH")
  nwr preserve 2026-12-09
  if [ "$(grep -c "^SITTING_DATE='PENDING' " "$NWD/stg/r1-p2-ff.sh")" = 1 ] && [ "$NWRC" = 2 ] && grep -qF "STOP 2026-12-09 is not the staged packet's sitting date (r1-p2-ff.sh beside this script has SITTING_DATE 'PENDING')" <<< "$NWO" \
    && grep -qF 'nothing was moved' <<< "$NWO" && [ "$(nwsum "$NWH")" = "$B0" ] && [ "$(ls -A "$NWH")" = afldb-r9-accept ]
  then ok "N-ws: the STAGED r1-next-morning.sh preserve 2026-12-09 beside the staged p2 (SITTING_DATE 'PENDING'): exit 2, 'nothing was moved', the evidence directory byte-identical, nothing created"
  else no "N-ws staged preserve (PENDING): rc=$NWRC $(nwout)"; fi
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
    if [ "$NWRC" = 0 ] && grep -q '^NEXT-MORNING RESULT PASS: GATE ACCEPT RELEASE-G0 GO' <<< "$NWO" && grep -qF "for $nd (the next morning of the sitting $sd; G0 verdict date=$nd), are accepted" <<< "$NWO"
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
