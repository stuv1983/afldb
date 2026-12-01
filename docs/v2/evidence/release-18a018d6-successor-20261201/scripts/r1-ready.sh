#!/usr/bin/env bash
# r1-ready.sh (D4 amended, 2 Dec 2026, re-pin r2; NEW member; PREPARED, NOT RUN, NOT APPROVED). RUNBOOK section 4 row 0: the readiness gate.
# WORKSTATION (Git Bash), READ-ONLY, NO NETWORK: it reads only the staged scripts beside it (the directory the section 0 block verified
# against the manifest pin) and Git objects of the owner's clone CK. It contacts no host and writes nothing.
# It checks every mandatory packet input BEFORE the first row that contacts or changes production (row 1, the owner's G0 path, then
# row 2, the access hold, the first production state change). While any input is PENDING it prints one PENDING line per input and
# `READY RESULT STOP ...` and exits 1, and the RUNBOOK forbids every later row. The inputs:
#   0. the packet (re-pin r2, independent review R2-001): the staged directory beside this script verifies against its own
#      SHA256SUMS, that manifest's sha256 is the <manifest digest> argument, and <SREV4>:scripts/SHA256SUMS in CK is the same
#      manifest. So the SREV4 and digest the approval is checked against (input 4) are those of the bytes actually staged;
#   1. the sitting date: the SITTING_DATE literal of r1-p1-precheck.sh, r1-p2-ff.sh, r1-p3-build.sh and r1-rawhead.sh (one value,
#      a real date, the same in all four);
#   2. the promotion window: CUTOFF_LOCAL and RESTART_BY_LOCAL of r1-p4-gate-promote.sh (on the sitting date; restart-by after the
#      cutoff and at most 30 minutes after it);
#   3. the type-check evidence: TC_EVIDENCE of r1-p3-build.sh names the full CAND;
#   4. the owner approval: docs/v2/evidence/release-18a018d6-successor-20261201/APPROVAL-<SITTING_DATE>.md at CK's HEAD, naming CAND,
#      the scripts' tested commit SREV4, the manifest digest, the cutoff and the restart deadline;
#   5. the off-host endpoint qualification: review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT at CK's HEAD;
#   6. the G0 gate date: the G0 core and the wrapper of the reviewed verify packet at CK's HEAD accept the sitting date and the next
#      day (row N). The INSTALLED bundle on production is the owner's reinstall (RUNBOOK section 5 item 2); G0 itself refuses an
#      un-reinstalled one, so this check is necessary, not sufficient.
#   7. no unclosed next-morning cycle (re-pin r2, R2-002): ~/afldb-r9-accept/.r1-next-morning must not exist (an earlier cycle's
#      row N step (6) close was not run; this sitting's row 1 would otherwise write into that morning's directory).
# Usage: bash "$SUCC4/r1-ready.sh" <CK> <SREV4 40 hex> <manifest digest 64 hex>
set -uo pipefail; export LC_ALL=C
CAND=a21eeb05c18f9885bb7fc7605e056a92201f23de
PKT=docs/v2/evidence/release-18a018d6-successor-20261201
R7=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128
R9=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128
CK=${1:?CK (the owner clone)}; SREV=${2:?SREV4}; MAN=${3:?manifest digest}
[[ $SREV =~ ^[0-9a-f]{40}$ && $MAN =~ ^[0-9a-f]{64}$ ]] || { echo "STOP usage: r1-ready.sh <CK> <SREV4 40 hex> <manifest digest 64 hex>"; exit 2; }
D=$(cd "$(dirname "$0")" && pwd) || { echo "STOP cannot locate the staged scripts"; exit 2; }
H=$(git -C "$CK" rev-parse --verify --quiet HEAD) || { echo "STOP $CK is not a Git work tree"; exit 2; }
echo "== R1 READY $(date -u +%FT%TZ) CK=$CK HEAD=$H scripts=$D (no host is contacted)"
P=(); pend() { P+=("$1"); echo "PENDING $1: $2"; }; ok() { echo "READY $1 PASS $2"; }

# 0. the packet: the staged bytes, the digest argument and SREV4 in CK name one manifest
MS=$(sha256sum < "$D/SHA256SUMS" 2> /dev/null | cut -c1-64); MC=$(git -C "$CK" show "$SREV:$PKT/scripts/SHA256SUMS" 2> /dev/null | tr -d '\r' | sha256sum | cut -c1-64)
if ! (cd "$D" && sha256sum -c --strict --quiet SHA256SUMS > /dev/null 2>&1); then pend packet "the staged scripts in $D do not verify against their SHA256SUMS: re-run the section 0 block"
elif [ "$MS" != "$MAN" ]; then pend packet "the staged SHA256SUMS is ${MS:-unreadable}, not the manifest digest argument $MAN (an approval for other bytes?)"
elif [ "$MC" != "$MAN" ]; then pend packet "$SREV:$PKT/scripts/SHA256SUMS in $CK is not the manifest $MAN (wrong SREV4, or the commit is absent)"
else ok packet "staged scripts verify; manifest $MAN = SHA256SUMS at SREV4 ${SREV:0:12}"; fi
lit() { # FILE NAME: the single-quoted value of the one top-level NAME='...' line; prints MISSING or MULTIPLE otherwise
  local v; v=$(sed -n "s/^$2='\([^']*\)'.*\$/\1/p" "$D/$1" 2> /dev/null)
  case $(grep -c . <<< "$v") in 1) printf '%s' "$v";; 0) printf MISSING;; *) printf MULTIPLE;; esac; }
isdate() { [[ $1 =~ ^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$ ]] && [ "$(date -u -d "$1" +%F 2> /dev/null)" = "$1" ]; }

# 1. the sitting date
SD=$(lit r1-p1-precheck.sh SITTING_DATE); SD_OK=0
for f in r1-p2-ff.sh r1-p3-build.sh r1-rawhead.sh; do [ "$(lit "$f" SITTING_DATE)" = "$SD" ] || SD=DIFFERS; done
if [ "$SD" = PENDING ]; then pend sitting-date "SITTING_DATE is PENDING in P1, P2, P3 and r1-rawhead.sh (owner input; new bytes, a new SREV4 and a new review)"
elif [ "$SD" = DIFFERS ] || ! isdate "$SD"; then pend sitting-date "the SITTING_DATE literals are not one real YYYY-MM-DD date in all four scripts"
else SD_OK=1; ok sitting-date "$SD in P1, P2, P3 and r1-rawhead.sh"; fi

# 2. the promotion window
CU=$(lit r1-p4-gate-promote.sh CUTOFF_LOCAL); RB=$(lit r1-p4-gate-promote.sh RESTART_BY_LOCAL)
re='^(20[0-9]{2}-[0-9]{2}-[0-9]{2}) ([01][0-9]|2[0-3]):([0-5][0-9])$'
if [ "$CU" = PENDING ] || [ "$RB" = PENDING ]; then pend window "CUTOFF_LOCAL='$CU' RESTART_BY_LOCAL='$RB' in r1-p4-gate-promote.sh (owner input)"
elif [[ $CU =~ $re ]] && cd_=${BASH_REMATCH[1]} && cm=$((10#${BASH_REMATCH[2]} * 60 + 10#${BASH_REMATCH[3]})) && [[ $RB =~ $re ]] \
  && rd_=${BASH_REMATCH[1]} && rm_=$((10#${BASH_REMATCH[2]} * 60 + 10#${BASH_REMATCH[3]})) && [ "$SD_OK" = 1 ] && [ "$cd_" = "$SD" ] && [ "$rd_" = "$SD" ] \
  && [ "$rm_" -gt "$cm" ] && [ $((rm_ - cm)) -le 30 ]; then ok window "cutoff $CU, restart by $RB (Australia/Melbourne)"
else pend window "CUTOFF_LOCAL='$CU' RESTART_BY_LOCAL='$RB' are not both on the sitting date with the restart 1-30 minutes after the cutoff"; fi

# 3. the type-check evidence
TC=$(lit r1-p3-build.sh TC_EVIDENCE)
if [ "$TC" != PENDING ] && [[ $TC == *"$CAND"* ]]; then ok type-check "TC_EVIDENCE names CAND $CAND"
else pend type-check "TC_EVIDENCE in r1-p3-build.sh is PENDING or does not name CAND $CAND"; fi

# 4. the owner approval statement, committed at CK's HEAD
if [ "$SD_OK" != 1 ]; then pend approval "no approval can be checked without a sitting date ($PKT/APPROVAL-<SITTING_DATE>.md at CK HEAD)"
elif ! A=$(git -C "$CK" show "HEAD:$PKT/APPROVAL-$SD.md" 2> /dev/null); then pend approval "$PKT/APPROVAL-$SD.md is not committed at CK HEAD ${H:0:12} (owner)"
else miss=; for w in "$CAND" "$SREV" "$MAN" "$CU" "$RB" "Production release only"; do grep -qF -- "$w" <<< "$A" || miss="$miss [$w]"; done
  if [ -z "$miss" ]; then ok approval "$PKT/APPROVAL-$SD.md names CAND, SREV4, the manifest digest, the cutoff and the restart deadline"
  else pend approval "$PKT/APPROVAL-$SD.md does not name:$miss"; fi; fi

# 5. the off-host endpoint qualification
if git -C "$CK" cat-file -e "HEAD:$R9/offhost/QUALIFIED-ENDPOINT" 2> /dev/null; then ok endpoint "$R9/offhost/QUALIFIED-ENDPOINT is committed at CK HEAD"
else pend endpoint "$R9/offhost/QUALIFIED-ENDPOINT is absent at CK HEAD: G0 answers qualification=none (owner qualification act, QUALIFY-OFFHOST.md)"; fi

# 6. the G0 gate date (the reviewed verify packet at CK HEAD; the installed copy is the owner's reinstall)
g0re=$(git -C "$CK" show "HEAD:$R7/verify/bundle/g0-core.sh" 2> /dev/null | sed -n 's/^DAY=\${1:-}; \[\[ \$DAY =~ \(\^[^ ]*\$\) \]\].*$/\1/p' | head -n 1)
wre=$(git -C "$CK" show "HEAD:$R7/verify/afldb-verify-call.sh" 2> /dev/null | sed -n 's/^ *\[ \$# = 1 \] && \[\[ \$1 =~ \(\^[^ ]*\$\) \]\] || usage; D=\$1$/\1/p' | head -n 1)
if [ -z "$g0re" ] || [ -z "$wre" ]; then pend g0-date "cannot read the G0 date rule at CK HEAD (g0-core.sh / afldb-verify-call.sh changed shape): review by hand"
elif [ "$SD_OK" != 1 ]; then pend g0-date "the verify packet accepts only $g0re (core) and $wre (wrapper); no sitting date to test"
else ND=$(date -u -d "$SD + 1 day" +%F)
  if [[ $SD =~ $g0re && $ND =~ $g0re && $SD =~ $wre && $ND =~ $wre ]]; then ok g0-date "the reviewed G0 core and wrapper accept $SD and the next-morning $ND (the installed copy must be the reinstalled one)"
  else pend g0-date "the reviewed G0 core ($g0re) and wrapper ($wre) do not accept both $SD and $ND: re-date the verify packet, review, owner reinstall (RUNBOOK section 5 item 2)"; fi; fi

# 7. no unclosed next-morning cycle on this workstation
NMK=$HOME/afldb-r9-accept/.r1-next-morning
if [ -e "$NMK" ] || [ -L "$NMK" ]; then pend next-morning "$NMK exists ($(sed -n "s/^sitting=//p" "$NMK" 2> /dev/null | head -n 1)): run that cycle's row N step (6) close first (owner)"
else ok next-morning "no unclosed next-morning marker under $HOME"; fi

if [ ${#P[@]} = 0 ]; then echo "READY RESULT PASS: every mandatory packet input is present; continue with row 1"; exit 0; fi
echo "READY RESULT STOP: ${#P[@]} input(s) pending (${P[*]}): do not run row 1 or any later row; nothing was contacted or changed"; exit 1
