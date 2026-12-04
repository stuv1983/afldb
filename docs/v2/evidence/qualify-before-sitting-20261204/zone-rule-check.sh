#!/usr/bin/env bash
# zone-rule-check.sh (qualify-before-sitting, 4 Dec 2026): run on a Linux host WITH real zoneinfo (DEV, as arm; reads only).
#   bash zone-rule-check.sh <afldb-verify-call.sh> <bundle/g0-core.sh>
# (1) OFFSET RULE: extracts MEL_YEARS, fsun and mel_off from the wrapper text exactly as committed and compares mel_off <d> with
#     `TZ=Australia/Melbourne date -d "<d> 03:10" +%z` for EVERY day 2026-01-01..2030-12-31 (the years MEL_YEARS admits).
# (2) CORE DATE LINE: extracts the core's `DAY=${1:-}; [[ ...` line exactly as committed and evaluates it (exit replaced by return,
#     nothing else) for valid and invalid dates. The core's next line (today in Melbourne = DAY) is not exercised here: DEV harness.
# Last line: "ZONE RULE RESULT PASS|FAIL days=<n> mismatches=<n> core-cases=<n> core-fail=<n>". Exit 0 only on PASS.
set -uo pipefail; export LC_ALL=C
W=${1:?wrapper}; C=${2:?g0-core}
echo "== zone-rule-check $(date -u +%FT%TZ) host=$(hostname) tzdata=$(dpkg-query -W -f='${Version}' tzdata 2> /dev/null || echo unknown)"
echo "wrapper sha256 $(sha256sum < "$W" | cut -c1-64); g0-core sha256 $(sha256sum < "$C" | cut -c1-64)"
SRC=$(sed -n '/^MEL_YEARS=/,/^mel_off()/p' "$W")
[ "$(grep -c '' <<< "$SRC")" = 3 ] || { echo "STOP the wrapper's MEL_YEARS/fsun/mel_off block is not three lines"; exit 2; }
printf '%s\n' "$SRC" | sed 's/^/  wrapper | /'
eval "$SRC"
n=0; bad=0; d=2026-01-01
while [[ $d < 2031-01-01 ]]; do
  z=$(TZ=Australia/Melbourne date -d "$d 03:10" +%z); case $z in +1100) want=39600;; +1000) want=36000;; *) want=?;; esac
  got=$(mel_off "$d"); n=$((n + 1))
  [ "$got" = "$want" ] || { bad=$((bad + 1)); echo "MISMATCH $d zoneinfo $z rule $got"; }
  [[ $d =~ $MEL_YEARS ]] || { bad=$((bad + 1)); echo "MISMATCH $d is not admitted by MEL_YEARS"; }
  d=$(date -u -d "$d + 1 day" +%F)
done
for y in 2025 2031; do [[ "$y-06-01" =~ $MEL_YEARS ]] && { bad=$((bad + 1)); echo "MISMATCH MEL_YEARS admits $y"; }; done
echo "transition days (rule = zoneinfo at 03:10):"
for y in 2026 2027 2028 2029 2030; do for m in 04 10; do s=$(fsun "$y" "$m"); p=$(date -u -d "$s - 1 day" +%F)
  echo "  $p $(TZ=Australia/Melbourne date -d "$p 03:10" +%z) rule $(mel_off "$p")   $s $(TZ=Australia/Melbourne date -d "$s 03:10" +%z) rule $(mel_off "$s")"; done; done
echo "OFFSET RULE days=$n mismatches=$bad"
L=$(grep -m1 '^DAY=\${1:-}; \[\[ ' "$C")
printf '  core | %s\n' "$L"
core_ok() { set -- "$1"; eval "${L//exit 2/return 2}"; return 0; }
cn=0; cf=0
for c in 2026-12-04:0 2026-12-02:0 2027-06-15:0 2028-02-29:0 2030-12-31:0 2031-01-01:0 2027-02-29:2 2026-02-30:2 2026-13-01:2 2026-12-4:2 '26-12-04:2' '2026-12-04x:2' ':2' 'now:2' '2026-12-04 03:10:2'; do
  a=${c%:*}; want=${c##*:}; out=$(core_ok "$a" 2>&1); rc=$?; cn=$((cn + 1))
  if [ "$rc" = "$want" ]; then echo "CORE PASS '$a' rc=$rc $(cut -c1-90 <<< "$out")"; else cf=$((cf + 1)); echo "CORE FAIL '$a' rc=$rc want $want $(cut -c1-90 <<< "$out")"; fi
done
[ "$bad" = 0 ] && [ "$cf" = 0 ] && { echo "ZONE RULE RESULT PASS days=$n mismatches=0 core-cases=$cn core-fail=0"; exit 0; }
echo "ZONE RULE RESULT FAIL days=$n mismatches=$bad core-cases=$cn core-fail=$cf"; exit 1
