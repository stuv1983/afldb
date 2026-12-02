# ws-teeth-smoke.sh (Astra r1 parser round, 2 Dec 2026): WORKSTATION smoke, not a DEV run. Runs r1-ready.sh row 0 as its caller does
# (bash r1-ready.sh <CK> <SREV4> <manifest>) on a private fixture: the NEW parser (staged scripts of the worktree) and, as teeth, the
# PREVIOUS parser (r1-ready.sh at <OLD SREV4>) on the same cases. Writes only under mktemp -d; no network.
# Usage: bash smoke_ready.sh <worktree> <OLD SREV4 for teeth>
set -uo pipefail; export LC_ALL=C
WT=$1; OLDREV=$2
PK=docs/v2/evidence/release-18a018d6-successor-20261201
R7X=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128; R9X=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128; R8X=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128
CAND=a21eeb05c18f9885bb7fc7605e056a92201f23de
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
S=$WT/$PK/scripts
SDX=$(date +%F)
ckg() { git -C "$1" add -A && git -C "$1" -c user.name=smoke -c user.email=smoke@invalid commit -q --allow-empty -m "$2"; }
RH=$W/rhome; mkdir -p "$RH"
for V in new old; do
  FX=$W/fx-$V; CKX=$W/ck-$V; mkdir -p "$FX"; cp -a "$S"/. "$FX"/
  [ $V = old ] && git -C "$WT" show "$OLDREV:$PK/scripts/r1-ready.sh" > "$FX/r1-ready.sh"
  for f in r1-p1-precheck.sh r1-p2-ff.sh r1-p3-build.sh r1-rawhead.sh; do sed -i "s|^SITTING_DATE='PENDING' .*\$|SITTING_DATE='$SDX'   # FIXTURE-NOT-APPROVED|" "$FX/$f"; done
  sed -i -e "s|^CUTOFF_LOCAL='PENDING'.*\$|CUTOFF_LOCAL='$SDX 11:30'   # FIXTURE-NOT-APPROVED|" -e "s|^RESTART_BY_LOCAL='PENDING'.*\$|RESTART_BY_LOCAL='$SDX 11:35'   # FIXTURE-NOT-APPROVED|" "$FX/r1-p4-gate-promote.sh"
  for f in $(awk '{print $2}' "$FX/SHA256SUMS"); do printf '%s  %s\n' "$(sha256sum < "$FX/$f" | cut -c1-64)" "$f"; done > "$W/sums" && mv "$W/sums" "$FX/SHA256SUMS"
  git init -q "$CKX"; mkdir -p "$CKX/$PK/scripts" "$CKX/$R9X/offhost" "$CKX/$R7X/verify/bundle" "$CKX/$R8X"
  echo 'FIXTURE endpoint' > "$CKX/$R9X/offhost/QUALIFIED-ENDPOINT"; echo 'FIXTURE verify' > "$CKX/$R7X/verify/SHA256SUMS"
  PV=$(sha256sum < "$CKX/$R7X/verify/SHA256SUMS" | cut -c1-64); printf '%s\n' "P_VERIFY=$PV" > "$CKX/$R8X/OWNER-PROCEDURE.md"
  printf '%s\n' '#!/usr/bin/env bash' 'DAY=${1:-}; [[ $DAY =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}$ ]] || { echo "STOP usage"; exit 2; }' > "$CKX/$R7X/verify/bundle/g0-core.sh"
  printf '%s\n' '#!/usr/bin/env bash' '  g0)' '    [ $# = 1 ] && [[ $1 =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}$ ]] || usage; D=$1' > "$CKX/$R7X/verify/afldb-verify-call.sh"
  cp -a "$FX"/. "$CKX/$PK/scripts"/; ckg "$CKX" scripts; SREVX=$(git -C "$CKX" rev-parse HEAD); MANX=$(sha256sum < "$FX/SHA256SUMS" | cut -c1-64)
  TPL=$(tr -d '\r' < "$WT/$PK/RUNBOOK.md" | awk '/^## 6\. /{s=1} s && /^```text$/{f=1; next} f && /^```$/{exit} f')
  stmt() { printf '%s\n' "$TPL" | sed -e "s|<date>|$SDX|" -e "s|<start>|10:30|" -e "s|<end>|12:30|" -e "s|<CUTOFF_LOCAL>|$SDX 11:30|" -e "s|<RESTART_BY_LOCAL>|$SDX 11:35|" \
    -e "s|SREV4 <40-hex>|SREV4 $SREVX|" -e "s|<64-hex>|$MANX|" -e "s|<P_VERIFY>|${1:-$PV}|"; }
  run() { local name=$1; cat > "$CKX/$PK/APPROVAL-$SDX.md"; ckg "$CKX" "$name"; local o rc; o=$(env HOME="$RH" ${RUNENV:-} bash "$FX/r1-ready.sh" "$CKX" "$SREVX" "$MANX" 2>&1); rc=$?
    printf '%-4s %-34s exit %s | %s | %s\n' "$V" "$name" "$rc" "$(grep '^READY RESULT' <<< "$o" | cut -c1-60)" "$(grep '^PENDING approval' <<< "$o" | cut -c1-150)"; }
  { echo '```'; stmt; echo '```'; } | run backtick-fence
  { stmt; printf '\0\0\0'; } | run nul-after
  { printf '\357\273\277'; stmt; } | run utf8-bom
  stmt | sed 's/$/\r/' | run crlf
  stmt | sed 's/^I approve the/i APPROVE the/' | RUNENV=BASHOPTS=nocasematch run nocase-inherited
  stmt | run canonical
  { stmt; echo 'Decision: declined.'; } | run decline-after
  { echo 'Prepared at home after reading the packet.'; stmt; } | run prose-before
  { echo '# Owner statement'; stmt; } | run heading
  { printf '\n\n'; stmt | sed 's/^/  /'; printf ' \t\n\n'; } | run whitespace
  stmt | tr '\n' ' ' | run one-line
  stmt | sed -e "s|on $SDX between 10:30 and 12:30|on <date> between <start> and <end>|" | run partial-template
  stmt "$MANX" | run wrong-verify-pin
done
# the shipped undated bytes
CKS=$W/cks; git init -q "$CKS"; mkdir -p "$CKS/$PK/scripts"; cp -a "$S"/. "$CKS/$PK/scripts"/; ckg "$CKS" shipped
o=$(HOME=$RH bash "$S/r1-ready.sh" "$CKS" "$(git -C "$CKS" rev-parse HEAD)" "$(sha256sum < "$S/SHA256SUMS" | cut -c1-64)" 2>&1); echo "shipped exit $? | $(grep '^READY RESULT' <<< "$o")"
