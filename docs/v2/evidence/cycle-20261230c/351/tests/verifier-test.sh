#!/usr/bin/env bash
# verifier-test.sh (C8 r5, ISSUE-351, 30 Dec 2026): the proposal suite of 27 Dec 2026 (cycle-20261227/351-verifier/option-4/test-proposal.sh) run on the packet AS IT IS IN THIS REPOSITORY,
# not on patches, plus the outcome= table. MUTATE='<wrapper|checker><TAB><old><TAB><new>' changes one place of the scratch copy first (mutation-test.sh).
# The packet in the repository is not changed. No host is contacted (stub ssh, disposable git repository).
#   bash verifier-test.sh [out-dir]     exit 0 only if every case gives its expected result
set -uo pipefail; export LC_ALL=C; unset CLAUDECODE CI   # fixtures only: the cases that test the owner's-window rule set these themselves
HERE=$(cd "$(dirname "$0")" && pwd -P); TOP=$(git -C "$HERE" rev-parse --show-toplevel); OUT=${1:?out-dir}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd -P)
E=docs/v2/evidence; B=$E/backlog-20261121/r6-20261125; R7=$B/review-fixes-r7-20261128; R9=$B/review-fixes-r9-20261128; Q=$E/qualify-before-sitting-20261204
S=$(mktemp -d) || exit 2; trap 'rm -rf "${S:?}"' EXIT; bad=0
mkdir -p "$S/$R7" "$S/$R9/offhost" "$S/$Q"; cp -r "$TOP/$R7/verify" "$S/$R7/"; cp -r "$TOP/$R9/accept" "$S/$R9/"; cp "$TOP/$Q"/qbs-wrapper-test.sh "$S/$Q/"; cp "$TOP/.gitattributes" "$S/"
g() { git -C "$S" -c user.name=c1227-fixture -c user.email=c1227-fixture@invalid -c commit.gpgsign=false "$@"; }
g init -q -b main
if [ -n "${MUTATE:-}" ]; then IFS=$'\t' read -r mf mo mn <<< "$MUTATE"; case $mf in wrapper) mf=$S/$R7/verify/afldb-verify-call.sh;; checker) mf=$S/$R9/accept/afldb-gate-accept.sh;; esac
  [ "$(grep -cF -- "$mo" "$mf")" = 1 ] || { echo "STOP the mutation is not on exactly one line"; exit 2; }
  OLD=$mo NEW=$mn awk 'BEGIN{o=ENVIRON["OLD"];w=ENVIRON["NEW"]} (i=index($0,o)){$0=substr($0,1,i-1) w substr($0,i+length(o))} {print}' "$mf" > "$S/x" && mv "$S/x" "$mf"; fi
bash "$S/$R7/verify/build-sums.sh" > /dev/null && bash "$S/$R7/verify/build-sums.sh" --check || exit 2
BASE=70bbb14527136515fae122b8c655794ed6b50a3b   # main before C8 r5
bs() { sed -n 's/^BUNDLE_SHA=\([0-9a-f]*\).*/\1/p' "$1/$R7/verify/afldb-verify-call.sh"; }
if [ "$(bs "$S")" = "$(git -C "$TOP" show "$BASE:$R7/verify/afldb-verify-call.sh" | sed -n 's/^BUNDLE_SHA=\([0-9a-f]*\).*/\1/p')" ]; then echo "PASS the installed bundle digest is unchanged by the proposal"; else echo "FAIL bundle digest changed"; bad=1; fi

echo "== part 1: the 4 December wrapper suite against the changed wrapper, no policy file (T11 to T13 also require the new outcome= word; nothing else in it changed)"
(cd "$S/$Q" && bash qbs-wrapper-test.sh "$S/part1.log") > "$OUT/part1.txt" 2>&1; r=$?
echo "part 1 exit $r; PASS $(grep -c '^TEST .* PASS ' "$OUT/part1.txt"); FAIL $(grep -c '^TEST .* FAIL ' "$OUT/part1.txt")"; [ $r = 0 ] || bad=1

echo "== part 2: new wrapper cases"
{ sed '/^# ---- production transport, no pin/,$d' "$S/$Q/qbs-wrapper-test.sh"; cat "$HERE/wrapper-cases.sh"; } > "$S/$Q/new-test.sh"
(cd "$S/$Q" && bash new-test.sh "$S/part2.log") > "$OUT/part2.txt" 2>&1; r=$?; cut -c1-330 "$OUT/part2.txt"; echo "part 2 exit $r"; [ $r = 0 ] || bad=1

echo "== part 2b: outcome= of every G0 verdict line of parts 1 and 2 (exact)"
oc() { awk -v id="$2" '$1 == "==" && $2 == "TEST" {on = ($3 == id":")} on && /^   \| OWNER VERDICT G0 /' "$S/$1.log" | grep -oE ' outcome=[a-z-]+( endpoint=owner-held-copy independent-storage=yes independent-administration=no)? qualification=[A-Za-z-]+ qual-sha256=[^ ]+$' | sed -E 's/^ outcome=([a-z-]+).*/\1/'; }
n2=0; ok2=0; while read -r pt want ids; do for id in $ids; do n2=$((n2 + 1)); got=$(oc "$pt" "$id"); if [ "$got" = "$want" ]; then ok2=$((ok2 + 1)); else echo "FAIL outcome of $id: '$got', expected $want"; fi; done; done < "$HERE/outcomes.txt"
echo "part 2b: $ok2 of $n2 as expected; lines without a kind: $(cat "$S"/part[12].log | grep -E '^   \| OWNER VERDICT G0 ' | grep -vcE ' outcome=(pass|fail|stop|not-judged|missing-evidence|invalid-evidence|execution-failure) (endpoint=[^ ]* independent-storage=yes independent-administration=no )?qualification=')"
[ "$ok2" = "$n2" ] && [ "$n2" -gt 60 ] && ! cat "$S"/part[12].log | grep -E '^   \| OWNER VERDICT G0 ' | grep -qvE ' outcome=(pass|fail|stop|not-judged|missing-evidence|invalid-evidence|execution-failure) ' || bad=1
cp "$S/part1.log" "$OUT/part1.log"; cp "$S/part2.log" "$OUT/part2.log"
echo "== part 3: new checker cases (rehearsal transport, disposable repository)"
AD=$S/$R9/offhost/OWNER-HELD-COPY; IN=$TOP/$B/review-fixes-r13-20261129/accept/evidence/inputs; U=$S/in; mkdir -p "$U"; NOW=2026-11-28T05:40:00Z
LAB='endpoint=owner-held-copy independent-storage=yes independent-administration=no'
pol() { # sitting [format]
  printf '%s\n' "format=${2:-afldb-owner-held-copy-fixture-v1}" endpoint=owner-held-copy independent-storage=yes independent-administration=no workstation-inbound=none "record-file=records/ohc-sitting-$1.txt" \
    "record-sha256=$(printf 'fixture\n' | sha256sum | cut -c1-64)" accepted-on=2026-11-26 policy-expires=2027-06-30 "sitting=$1" prod-restore-on=2026-11-25 rehearsal-utc-offset=39600 > "$AD"; }
com() { g add -A docs .gitattributes && g commit -q --allow-empty -m "$1"; REV=$(g rev-parse HEAD); H=none; [ ! -f "$AD" ] || H=$(sha256sum < "$AD" | cut -c1-64); }
WPK=$(sha256sum < "$S/$R7/verify/SHA256SUMS" | cut -c1-64); DS=cda2699cf1ea5a03e5bf61b13f644907b05533de6b075feeaf0aeca3d1ef18f2
for f in fx-oc-4.4-bootid fx-reverify-4.5-bootid; do sed 1d "$IN/$f.txt" > "$U/$f.txt"; done
mk() { # qualification-kind sha [copy hash]: the two saved wrapper outputs as the patched wrapper prints them for this class
  sed 1d "$IN/fx-version-post.txt" | sed -E "s/ wrapper-packet=[0-9a-f]{64} / wrapper-packet=$WPK /; /host=r9-fixture-offhost /{/^AFLDB/d}; s/^(OWNER VERDICT VERSION PASS transport=rehearsal host=afldb-prod .*) qualification=.*/\1 $LAB qualification=$1 qual-sha256=$2/
    s/^OWNER VERDICT VERSION PASS transport=rehearsal host=r9-fixture-offhost .*/OWNER VERDICT VERSION PASS transport=rehearsal host=none role=owner-held-copy $LAB qualification=$1 qual-sha256=$2/" > "$U/fx-version-post.txt"
  sed 1d "$IN/fx-g0-pass-post.txt" | sed -E "s/ wrapper-packet=[0-9a-f]{64} / wrapper-packet=$WPK /; /^AFLDB-VERIFY RESULT G0B /d
    s/^(OWNER VERDICT G0 PASS .*) offhost=r9-fixture-offhost .*/\1 offhost=none copy-sha256=${3:-$DS} copy-bytes=35 copy-checked-at=2026-11-28T05:25:22Z outcome=pass $LAB qualification=$1 qual-sha256=$2/" > "$U/fx-g0-pass-post.txt"
  sed -E "s/^(== afldb-verify-call )[^ ]+/\12026-11-28T05:39:00Z/; /^AFLDB-VERIFY RESULT VERSION PASS nonce=[0-9a-f]+ host=afldb-prod /s/ at=[^ ]+ / at=2026-11-28T05:39:00Z /" "$U/fx-version-post.txt" > "$U/confirm.txt"; }
n3=0; ok3=0
acc() { # id expected-exit ERE checker gate extra-args...
  local id=$1 we=$2 re=$3 ck=$4 gate=$5 out rc v=FAIL; shift 5
  out=$(bash "$ck" --rehearsal --now "$NOW" --gate "$gate" --owner-checks "$U/fx-oc-4.4-bootid.txt" --reverify "$U/fx-reverify-4.5-bootid.txt" --version "$U/fx-version-post.txt" \
    --verdict "$U/fx-g0-pass-post.txt" --verdict-exit "${VX:-0}" --confirm "$U/confirm.txt" --wrapper-packet "$WPK" --pin-rev "$REV" "$@" 2>&1); rc=$?
  n3=$((n3 + 1)); [ $rc = "$we" ] && grep -qE -- "$re" <<< "$out" && { v=PASS; ok3=$((ok3 + 1)); }
  printf '== %s\n%s\n[exit %s]\n' "$id" "$out" "$rc" | sed "s#$S#<scratch>#g; s/[[:space:]]*\$//" >> "$OUT/part3.txt"; echo "TEST $id $v exit=$rc | $(grep -E '^(GATE ACCEPT|refused)' <<< "$out" | tail -n 1 | cut -c1-240)"; }
: > "$OUT/part3.txt"; CK=$S/$R9/accept/afldb-gate-accept.sh; K=FIXTURE-owner-held-copy; NG='RELEASE-G0 NO-GO failed='
SH=$S/$R9/accept/shipped.sh; git -C "$TOP" show "$BASE:$R9/accept/afldb-gate-accept.sh" > "$SH"   # the checker as shipped today
pol 2026-11-28; com base; mk $K "$H"
go() { acc "$1" "$2" "$3" "$CK" release-g0 --owner-held-copy "$H"; }
go D01-go-with-the-label 0 "RELEASE-G0 GO transport=rehearsal .* $LAB owner-held-copy=$H\$"
acc D02-without-the-flag 1 "${NG}version,verdict,pin " "$CK" release-g0
acc D03-other-policy-digest 1 "${NG}pin reason=.pin: --owner-held-copy.* $LAB owner-held-copy=$DS\$" "$CK" release-g0 --owner-held-copy "$DS"
acc D04-r6-gate-refuses-the-flag 2 'owner-held-copy is for release-g0 only' "$CK" ng-pre --owner-held-copy "$H"
acc D05-shipped-checker-refuses 1 "${NG}version,verdict,pin " "$SH" release-g0
mk $K "$H" "$(printf 'x' | sha256sum | cut -c1-64)"; go D06-copy-hash-is-not-productions 1 "${NG}verdict "
mk $K "$H"; sed -i 's/ copy-sha256=[0-9a-f]*//' "$U/fx-g0-pass-post.txt"; go D07-no-copy-hash 1 "${NG}verdict "
mk $K "$H"; sed -i -E '/^OWNER VERDICT/s/sha256=[0-9a-f]{64} dispatch/sha256='"$H"' dispatch/; /^OWNER VERDICT/s/copy-sha256=[0-9a-f]{64}/copy-sha256='"$H"'/' "$U/fx-g0-pass-post.txt"
go D08-both-hashes-changed-but-not-productions-answer 1 "${NG}verdict reason=.verdict: the copy.s hash is not"
mk $K "$H"; sed -i '/^OWNER VERDICT/s/independent-administration=no/independent-administration=yes/' "$U/fx-g0-pass-post.txt"; go D09-label-changed 1 "${NG}verdict "
mk FIXTURE "$H"; go D10-qualified-label 1 "${NG}version,verdict,pin "
mk $K "$H"; sed -i 's/afldb-gate/&/; s/host=none role=owner-held-copy/host=streamanator role=offhost nonce=27d7f312d4170019a563edacb1439fa2/' "$U/fx-version-post.txt"; go D11-streamanator-in-the-version-line 1 "${NG}version,"
mk $K "$H"; VX=1 go D12-wrapper-exit-not-0 1 "${NG}verdict "
mk $K "$H"; sed -i '/^AFLDB-VERIFY RESULT G0 PASS/d' "$U/fx-g0-pass-post.txt"; go D13-no-answer-from-production 1 "${NG}verdict"
mk $K "$H"; NOW=2026-11-28T08:40:00Z; go D14-checked-too-late 1 'NO-GO failed=.*fresh'; NOW=2026-11-28T05:40:00Z
sed -i 's/^OWNER CHECKS RESULT PASS$/OWNER CHECKS RESULT BLOCKED/' "$U/fx-oc-4.4-bootid.txt"; go D15-phase-4-not-done 1 'NO-GO failed=owner-checks'; sed 1d "$IN/fx-oc-4.4-bootid.txt" > "$U/fx-oc-4.4-bootid.txt"
sed -i 's/^\(BACKUP INSTALL RESULT PASS (as arm .*\))$/\1,27(sudo))/' "$U/fx-reverify-4.5-bootid.txt"; go D16-arm-still-administers-production 1 'NO-GO failed=reverify.*still carries an admin group'; sed 1d "$IN/fx-reverify-4.5-bootid.txt" > "$U/fx-reverify-4.5-bootid.txt"
sed -i 's/access-epoch=5d1e/access-epoch=ffff/' "$U/confirm.txt"; go D17-access-changed-since 1 'NO-GO failed=.*access'; mk $K "$H"
go D18-again-after-the-negatives 0 "RELEASE-G0 GO "
pol 2026-11-27; com next; mk $K "$H"; go D19-next-morning 0 "RELEASE-G0 GO "
pol 2026-11-26; com late; mk $K "$H"; go D20-two-days-after 1 "${NG}pin reason=.pin: the policy covers"
pol 2026-11-28 afldb-owner-held-copy-v1; com fmt; mk $K "$H"; go D21-other-format 1 "${NG}pin reason=.pin: the pin at .* format=afldb-owner-held-copy-v1"
pol 2026-11-28; sed -i "s#^record-file=.*#record-file=records/r.md#" "$AD"; com rec; mk $K "$H"; go D24-another-record-than-the-sittings 1 "${NG}pin reason=.pin: the policy does not name"
pol 2026-11-28; echo x > "$S/$R9/offhost/QUALIFIED-ENDPOINT"; com both; mk $K "$H"; go D22-qualified-endpoint-ends-the-class 1 "${NG}pin reason=.pin: a qualified endpoint is also committed"
mv "$S/$R9/offhost/QUALIFIED-ENDPOINT" "$S/q-withdrawn"; mv "$AD" "$S/withdrawn"; G=$H; com revoked; H=$G; go D23-policy-withdrawn 1 "${NG}pin reason=.pin:"
echo "part 3: $ok3 of $n3 as expected"; [ $ok3 = $n3 ] || bad=1
if [ $bad = 0 ]; then echo "VERIFIER TEST RESULT PASS"; else echo "VERIFIER TEST RESULT FAIL"; exit 1; fi
