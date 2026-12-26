#!/usr/bin/env bash
# PROPOSAL TESTS (ISSUE-351, 27 Dec 2026). Applies wrapper.patch and checker.patch to a scratch copy of the packet and tests the copy.
# The packet in the repository is not changed. No host is contacted (stub ssh, disposable git repository).
#   bash test-proposal.sh [out-dir]     exit 0 only if every case gives its expected result
set -uo pipefail; export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd -P); TOP=$(git -C "$HERE" rev-parse --show-toplevel); OUT=${1:-$HERE/evidence}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd -P)
E=docs/v2/evidence; B=$E/backlog-20261121/r6-20261125; R7=$B/review-fixes-r7-20261128; R9=$B/review-fixes-r9-20261128; Q=$E/qualify-before-sitting-20261204
S=$(mktemp -d) || exit 2; trap 'rm -rf "${S:?}"' EXIT; bad=0
mkdir -p "$S/$R7" "$S/$R9/offhost" "$S/$Q"; cp -r "$TOP/$R7/verify" "$S/$R7/"; cp -r "$TOP/$R9/accept" "$S/$R9/"; cp "$TOP/$Q"/qbs-wrapper-test.sh "$S/$Q/"; cp "$TOP/.gitattributes" "$S/"
g() { git -C "$S" -c user.name=c1227-fixture -c user.email=c1227-fixture@invalid -c commit.gpgsign=false "$@"; }
g init -q -b main
for p in wrapper checker; do g apply --whitespace=nowarn "$HERE/$p.patch" || { echo "STOP $p.patch does not apply"; exit 2; }; done
bash "$S/$R7/verify/build-sums.sh" > /dev/null && bash "$S/$R7/verify/build-sums.sh" --check || exit 2
bs() { sed -n 's/^BUNDLE_SHA=\([0-9a-f]*\).*/\1/p' "$1/$R7/verify/afldb-verify-call.sh"; }
if [ "$(bs "$S")" = "$(bs "$TOP")" ]; then echo "PASS the installed bundle digest is unchanged by the proposal"; else echo "FAIL bundle digest changed"; bad=1; fi

echo "== part 1: the unchanged 4 December wrapper suite against the patched wrapper (no policy file)"
(cd "$S/$Q" && bash qbs-wrapper-test.sh "$S/part1.log") > "$OUT/part1.txt" 2>&1; r=$?
echo "part 1 exit $r; PASS $(grep -c '^TEST .* PASS ' "$OUT/part1.txt"); FAIL $(grep -c '^TEST .* FAIL ' "$OUT/part1.txt")"; [ $r = 0 ] || bad=1

echo "== part 2: new wrapper cases"
{ sed '/^# ---- production transport, no pin/,$d' "$S/$Q/qbs-wrapper-test.sh"; cat "$HERE/wrapper-cases.sh"; } > "$S/$Q/risk-test.sh"
(cd "$S/$Q" && bash risk-test.sh "$S/part2.log") > "$OUT/part2.txt" 2>&1; r=$?; cut -c1-330 "$OUT/part2.txt"; echo "part 2 exit $r"; [ $r = 0 ] || bad=1

echo "== part 3: new checker cases (rehearsal transport, disposable repository)"
AD=$S/$R9/offhost/SELF-HOSTED-ENDPOINT; IN=$TOP/$B/review-fixes-r13-20261129/accept/evidence/inputs; U=$S/in; mkdir -p "$U"; NOW=2026-11-28T05:40:00Z
risk() { # sitting [format]
  printf '%s\n' "format=${2:-afldb-self-hosted-policy-fixture-v1}" host=streamanator address=r7v-offhost 'hostkey=SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' independent=no \
    record-file=records/r.md "record-sha256=$(printf 'fixture\n' | sha256sum | cut -c1-64)" accepted-on=2026-11-26 "sitting=$1" policy-option=3 policy-expires=2027-06-30 second-disk=usb-ssd \
    arm-root-equivalent=yes restore-verified-on=2026-11-20 rehearsal-utc-offset=39600 > "$AD"; }
com() { g add -A docs .gitattributes && g commit -q --allow-empty -m "$1"; REV=$(g rev-parse HEAD); H=none; [ ! -f "$AD" ] || H=$(sha256sum < "$AD" | cut -c1-64); }
WPK=$(sha256sum < "$S/$R7/verify/SHA256SUMS" | cut -c1-64); FQ=$(printf 'r9 accept fixture qualification pin\n' | sha256sum | cut -c1-64)
for f in fx-oc-4.4-bootid fx-reverify-4.5-bootid; do sed 1d "$IN/$f.txt" > "$U/$f.txt"; done
mk() { # qualification-kind sha
  local f; for f in fx-version-post fx-g0-pass-post; do
    sed 1d "$IN/$f.txt" | sed -E "s/r9-fixture-offhost/streamanator/g; s/qualification=FIXTURE qual-sha256=$FQ/qualification=$1 qual-sha256=$2/g; s/ wrapper-packet=[0-9a-f]{64} / wrapper-packet=$WPK /" > "$U/$f.txt"; done
  sed -E "s/^(== afldb-verify-call )[^ ]+/\12026-11-28T05:39:00Z/; /^AFLDB-VERIFY RESULT VERSION PASS nonce=[0-9a-f]+ host=afldb-prod /s/ at=[^ ]+ / at=2026-11-28T05:39:00Z /" "$U/fx-version-post.txt" > "$U/confirm.txt"; }
n3=0; ok3=0
acc() { # id expected-exit ERE checker gate extra-args...
  local id=$1 we=$2 re=$3 ck=$4 gate=$5 out rc v=FAIL; shift 5
  out=$(bash "$ck" --rehearsal --now "$NOW" --gate "$gate" --owner-checks "$U/fx-oc-4.4-bootid.txt" --reverify "$U/fx-reverify-4.5-bootid.txt" --version "$U/fx-version-post.txt" \
    --verdict "$U/fx-g0-pass-post.txt" --verdict-exit 0 --confirm "$U/confirm.txt" --wrapper-packet "$WPK" --pin-rev "$REV" "$@" 2>&1); rc=$?
  n3=$((n3 + 1)); [ $rc = "$we" ] && grep -qE -- "$re" <<< "$out" && { v=PASS; ok3=$((ok3 + 1)); }
  printf '== %s\n%s\n[exit %s]\n' "$id" "$out" "$rc" | sed "s#$S#<scratch>#g" >> "$OUT/part3.txt"; echo "TEST $id $v exit=$rc | $(grep -E '^(GATE ACCEPT|refused)' <<< "$out" | tail -n 1 | cut -c1-240)"; }
: > "$OUT/part3.txt"; CK=$S/$R9/accept/afldb-gate-accept.sh; K=FIXTURE-self-hosted-not-independent; NG='RELEASE-G0 NO-GO failed='
SH=$S/$R9/accept/shipped.sh; cp "$TOP/$R9/accept/afldb-gate-accept.sh" "$SH"   # the checker as shipped today, for C05 and C06
risk 2026-11-28; com base; mk $K "$H"
acc C01-accepted-names-itself-not-independent 0 'RELEASE-G0 GO transport=rehearsal .* offhost-independence=NOT-ESTABLISHED self-hosted-policy='"$H"'$' "$CK" release-g0 --self-hosted-policy "$H"
acc C02-without-the-flag 1 "${NG}version,verdict,pin " "$CK" release-g0
acc C03-wrong-digest 1 "${NG}pin reason=.pin: --self-hosted-policy" "$CK" release-g0 --self-hosted-policy "$FQ"
acc C04-r6-gate-refuses-the-flag 2 'self-hosted-policy is for release-g0 only' "$CK" ng-pre --self-hosted-policy "$H"
acc C05-shipped-checker-refuses 1 "${NG}version,verdict,pin " "$SH" release-g0
acc C06-shipped-checker-knows-no-flag 2 'usage' "$SH" release-g0 --self-hosted-policy "$H"
mk FIXTURE "$H"; acc C07-qualified-label-with-acceptance 1 "${NG}version,verdict,pin " "$CK" release-g0 --self-hosted-policy "$H"
risk 2026-11-27; com next; mk $K "$H"; acc C08-next-morning 0 "RELEASE-G0 GO .*NOT-ESTABLISHED" "$CK" release-g0 --self-hosted-policy "$H"
risk 2026-11-26; com late; mk $K "$H"; acc C09-two-days-after 1 'NO-GO failed=pin reason=.pin: the policy file covers' "$CK" release-g0 --self-hosted-policy "$H"
risk 2026-11-28 afldb-self-hosted-policy-v1; com fmt; mk $K "$H"; acc C10-other-format 1 'NO-GO failed=pin reason=.pin: the pin at .* format=afldb-self-hosted-policy-v1' "$CK" release-g0 --self-hosted-policy "$H"
risk 2026-11-28; echo x > "$S/$R9/offhost/QUALIFIED-ENDPOINT"; com both; mk $K "$H"; acc C11-both-files 1 'NO-GO failed=pin reason=.pin: a qualified endpoint is also committed' "$CK" release-g0 --self-hosted-policy "$H"
G=$H; mv "$AD" "$S/withdrawn"; com revoked; acc C12-revoked 1 'NO-GO failed=pin reason=.pin:' "$CK" release-g0 --self-hosted-policy "$G"
echo "part 3: $ok3 of $n3 as expected"; [ $ok3 = $n3 ] || bad=1
if [ $bad = 0 ]; then echo "PROPOSAL TEST RESULT PASS"; else echo "PROPOSAL TEST RESULT FAIL"; exit 1; fi
