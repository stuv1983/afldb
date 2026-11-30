#!/usr/bin/env bash
# authority-rehearsal.sh (R6 r11, 29 Nov 2026): part (i) AUTHORITY of afldb-gate-accept.sh rehearsed through the real entry point,
#   bash <clone>/$R9/accept/afldb-gate-accept.sh --rehearsal --authority-remote file:///<disposable bare remote> ...
# against disposable repositories under a fresh mktemp -d (set TMPDIR to choose where). Local only: no host, no GitHub.
#   TMPDIR=<scratch dir> bash authority-rehearsal.sh
# The disposable repository holds the REAL checker and SHA256SUMS bytes at their real paths plus a rehearsal-format pin
# (format=afldb-offhost-qualification-fixture-v1) at $R9/offhost/QUALIFIED-ENDPOINT. Commit A is pushed to a bare remote with
# refs/heads/main and the annotated tag refs/tags/afldb-gate-reviewed at A. The owner's clone is a `git clone` of that remote.
# The repository's real .gitattributes is committed too, so a clone on Windows (core.autocrlf=true) checks out LF bytes, as the
# owner's real clone does; without it the checkout is CRLF and part (i) refuses it as not the committed bytes.
# r11 round 2 (independent review F1): the repository also carries the wrapper packet $R7/verify (the real afldb-verify-call.sh);
# runs W1/W1c supersede it at a reviewed W with the pin file unchanged.
# Inputs: the r11 suite's committed rehearsal fixtures (./evidence/inputs/fx-*.txt, unmarked at run time, never committed
# unmarked), with qual-sha256 set to the sha256 of the pin they claim; --now 2026-11-28T05:40:00Z (the suite's N5 test clock).
# Writes ./evidence/rehearsal/<run>.out (each checker transcript, the scratch path shown as <TD>), ./evidence/
# authority-rehearsal-summary.txt (per run: the caller's exit status and the checker's final line) and ./evidence/
# authority-rehearsal-transcript.txt (this script's stdout). The script's OWN result is its last line,
# "AUTHORITY REHEARSAL RESULT PASS|FAIL runs=<n> as-expected=<n>" (exit 0 only on PASS): it says whether every checker run
# gave the expected exit status and final line, which is a different thing from any one checker exit.
set -uo pipefail; export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd); R=$(cd "$HERE/../.." && pwd); EV=$HERE/evidence; IN=$EV/inputs; RV=$EV/rehearsal
CHK=$R/review-fixes-r9-20261128/accept/afldb-gate-accept.sh; SUMS=$R/review-fixes-r9-20261128/accept/SHA256SUMS
RP=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128; PIN=$RP/offhost/QUALIFIED-ENDPOINT
for f in fx-oc-4.4-bootid fx-reverify-4.5-bootid fx-version-post fx-g0-pass-post; do
  [ -f "$IN/$f.txt" ] || { echo "STOP $IN/$f.txt missing: run test-gate-accept-r11.sh first"; exit 2; }; done
rm -rf "$RV"; mkdir -p "$RV"; rm -f "$EV/authority-rehearsal-summary.txt"
exec > >(tee "$EV/authority-rehearsal-transcript.txt") 2>&1
TD=$(mktemp -d); trap 'rm -rf "$TD"' EXIT
furl() { if command -v cygpath > /dev/null 2>&1; then printf 'file:///%s' "$(cygpath -m "$1")"; else printf 'file://%s' "$1"; fi; }
TDM=$(command -v cygpath > /dev/null 2>&1 && cygpath -m "$TD" || echo "$TD")
BARE=$TD/authority.git; AURL=$(furl "$BARE"); DEV=$TD/maintainer; U=$TD/inputs; mkdir -p "$U"
echo "== authority-rehearsal $(date -u +%FT%TZ) checker-sha256=$(sha256sum < "$CHK" | cut -c1-64) SHA256SUMS-sha256=$(sha256sum < "$SUMS" | cut -c1-64)"
echo "   scratch <TD> (removed on exit); authority remote <TD>/authority.git as $(sed "s#$TDM#<TD>#" <<< "$AURL")"

# ---- the maintainer's repository (commits A, B, B', C, S) and the authority (bare remote)
gm() { git -C "$DEV" -c user.name=r11-rehearsal -c user.email=r11-rehearsal@invalid -c commit.gpgsign=false -c tag.gpgsign=false "$@" > /dev/null; }
review() { # commit: the owner's review: main and the annotated review record both moved to it
  gm tag -f -a -m "reviewed $1" afldb-gate-reviewed "$1"
  gm push -q -f "$BARE" "$1:refs/heads/main" "+refs/tags/afldb-gate-reviewed:refs/tags/afldb-gate-reviewed"
  [ "$(git -C "$BARE" rev-parse refs/heads/main)" = "$1" ] && [ "$(git -C "$BARE" rev-parse 'refs/tags/afldb-gate-reviewed^{commit}')" = "$1" ] \
    || { echo "STOP the review of $1 was not published"; exit 2; }
  echo "   authority: refs/heads/main and refs/tags/afldb-gate-reviewed (annotated) at $1"; }
mkpin() { # address: a rehearsal-format pin
  printf '%s\n' '# r11 authority rehearsal pin (disposable repository only)' 'format=afldb-offhost-qualification-fixture-v1' \
    'host=r9-fixture-offhost' "address=$1" 'hostkey=SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' 'record-file=records/q.md' \
    "record-sha256=$(printf 'r11 record\n' | sha256sum | cut -c1-64)" 'qualified-on=2026-11-29' 'rehearsal-utc-offset=39600'; }
git init -q --bare "$BARE" || exit 2
mkdir -p "$DEV/$RP/accept" "$DEV/$RP/offhost"; cp "$CHK" "$DEV/$RP/accept/afldb-gate-accept.sh"; cp "$SUMS" "$DEV/$RP/accept/SHA256SUMS"
cmp -s "$CHK" "$DEV/$RP/accept/afldb-gate-accept.sh" && cmp -s "$SUMS" "$DEV/$RP/accept/SHA256SUMS" || { echo "STOP copies differ"; exit 2; }
cp "$R/../../../../../.gitattributes" "$DEV/.gitattributes" || { echo "STOP no .gitattributes"; exit 2; }   # the repository's LF rules
R7V=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify; mkdir -p "$DEV/$R7V"   # r11 round 2: the wrapper
cp "$R/review-fixes-r7-20261128/verify/afldb-verify-call.sh" "$DEV/$R7V/afldb-verify-call.sh" || { echo "STOP no wrapper"; exit 2; }
mkpin 203.0.113.20 > "$DEV/$PIN"
gm init -q -b main; gm add -A; gm commit -q -m 'A: checker and a rehearsal pin'; A=$(git -C "$DEV" rev-parse HEAD); PA=$(sha256sum < "$DEV/$PIN" | cut -c1-64)
echo "   A  $A (pin sha256 $PA)"; review "$A"

# ---- inputs: the suite's rehearsal fixtures, unmarked, with qual-sha256 set to a pin's sha256
FQ=$(printf 'r9 accept fixture qualification pin\n' | sha256sum | cut -c1-64)
TSRE='[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z'; NOW=2026-11-28T05:40:00Z
for f in fx-oc-4.4-bootid fx-reverify-4.5-bootid; do sed 1d "$IN/$f.txt" > "$U/$f.txt"; done
inputs() { # name pin-sha256: the version, verdict and confirm inputs qualified against that pin
  local d=$U/$1 t; mkdir -p "$d"
  for f in fx-version-post fx-g0-pass-post; do sed 1d "$IN/$f.txt" | sed "s/qual-sha256=$FQ/qual-sha256=$2/g" > "$d/$f.txt"; done
  t=$(date -u -d "@$(( $(date -u -d "$NOW" +%s) - 60 ))" +%FT%TZ)
  sed -E -e "s/^(== afldb-verify-call )$TSRE( mode=version )/\1$t\2/" \
    -e "/^AFLDB-VERIFY RESULT VERSION PASS nonce=[0-9a-f]+ host=afldb-prod /s/ at=$TSRE / at=$t /" "$d/fx-version-post.txt" > "$d/confirm.txt"; }
inputs A "$PA"
owner() { # name commit: the owner's clone (a git clone of the authority) checked out at commit
  rm -rf "$TD/$1"; git clone -q "$BARE" "$TD/$1" 2> /dev/null || { echo "STOP clone $1"; exit 2; }
  git -C "$TD/$1" checkout -q --detach "$2" || { echo "STOP checkout $2"; exit 2; }
  echo "   owner clone $1 at $(git -C "$TD/$1" rev-parse HEAD)"; }

# ---- runs: id | expected checker exit | expected final-line ERE | clone | inputs | pin-rev | authority (none, or a URL)
NR=0; NOK=0
run() {
  local id=$1 wx=$2 wl=$3 cl=$4 in=$5 pr=$6 au=$7 out rc last ok a=()
  [ "$au" = none ] || a=(--authority-remote "$au")
  out=$(bash "$TD/$cl/$RP/accept/afldb-gate-accept.sh" --rehearsal --now "$NOW" --gate release-g0 \
    --owner-checks "$U/fx-oc-4.4-bootid.txt" --reverify "$U/fx-reverify-4.5-bootid.txt" \
    --version "$U/$in/fx-version-post.txt" --verdict "$U/$in/fx-g0-pass-post.txt" --verdict-exit 0 --confirm "$U/$in/confirm.txt" \
    --pin-rev "$pr" "${a[@]}" 2>&1); rc=$?
  { echo "== run $id: bash <TD>/$cl/\$R9/accept/afldb-gate-accept.sh --rehearsal --now $NOW --gate release-g0 <inputs $in> --pin-rev $pr${a[*]:+ ${a[*]}}"
    printf '%s\n' "$out"; echo "== caller exit status $rc"; } | sed "s#$TDM#<TD>#g; s#$TD#<TD>#g" > "$RV/$id.out"
  last=$(tail -n 1 <<< "$out" | sed "s#$TDM#<TD>#g"); ok=0; [ "$rc" = "$wx" ] && grep -qE -- "$wl" <<< "$last" && ok=1
  NR=$((NR + 1)); [ $ok = 1 ] && NOK=$((NOK + 1))
  printf 'RUN %s %s exit=%s (expected %s) final="%s"\n' "$id" "$([ $ok = 1 ] && echo AS-EXPECTED || echo UNEXPECTED)" "$rc" "$wx" "$last" \
    | tee -a "$EV/authority-rehearsal-summary.txt"; }

echo "-- A1 positive: the owner's clone at the reviewed A, inputs qualified against A's pin, --pin-rev A"
owner own-A "$A"
run A1-positive-reviewed-A 0 "^GATE ACCEPT REHEARSAL RELEASE-G0 GO transport=rehearsal .* pin-rev=$A checker-rev=$A authority-record=$A " own-A A "$A" "$AURL"

echo "-- revoke: B deletes the pin and is reviewed (main and the tag at B); the owner's clone and the export stay at A"
gm rm -q "$PIN"; gm commit -q -m 'B: pin revoked'; B=$(git -C "$DEV" rev-parse HEAD); echo "   B  $B (no pin)"; review "$B"
run R1-revoked-B-clone-at-A 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=authority reason=.authority: stale checkout: checker HEAD $A is not the reviewed $B " own-A A "$A" "$AURL"
run R1-local-only-r10-comparison 0 "^GATE ACCEPT REHEARSAL RELEASE-G0 GO transport=rehearsal .* pin-rev=$A owner-checks-at=" own-A A "$A" none
owner own-B "$B"
run R1u-clone-updated-to-B-old-export 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=pin " own-B A "$A" "$AURL"

echo "-- supersede: B' (from A) replaces the pin with a different one and is reviewed; the owner's clone and the export stay at A"
gm checkout -q --detach "$A"; mkpin 203.0.113.21 > "$DEV/$PIN"; gm add -A; gm commit -q -m "B': pin superseded"
BP=$(git -C "$DEV" rev-parse HEAD); PBP=$(sha256sum < "$DEV/$PIN" | cut -c1-64); echo "   B' $BP (pin sha256 $PBP)"; review "$BP"
run S1-superseded-Bp-clone-at-A 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=authority reason=.authority: stale checkout: checker HEAD $A is not the reviewed $BP " own-A A "$A" "$AURL"
run S1-local-only-r10-comparison 0 "^GATE ACCEPT REHEARSAL RELEASE-G0 GO transport=rehearsal .* pin-rev=$A owner-checks-at=" own-A A "$A" none
owner own-Bp "$BP"; inputs Bp "$PBP"
run S1u-clone-updated-to-Bp-old-export 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=pin " own-Bp A "$A" "$AURL"
echo "-- positive control: the owner's clone at the reviewed B', inputs qualified against B''s pin, --pin-rev B'"
run P1-positive-reviewed-Bp 0 "^GATE ACCEPT REHEARSAL RELEASE-G0 GO transport=rehearsal .* pin-rev=$BP checker-rev=$BP authority-record=$BP " own-Bp Bp "$BP" "$AURL"

echo "-- unreviewed tip: C (on B') pushed to main, the review record left at B'"
gm commit -q --allow-empty -m 'C: not reviewed'; C=$(git -C "$DEV" rev-parse HEAD); echo "   C  $C"
gm push -q -f "$BARE" "$C:refs/heads/main"; owner own-C "$C"
run T1-unreviewed-tip-clone-at-C 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=authority reason=.authority: unreviewed tip: refs/heads/main is at $C, but the review record refs/tags/afldb-gate-reviewed is at $BP" own-C Bp "$BP" "$AURL"
run T2-unreviewed-tip-clone-at-record 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=authority reason=.authority: unreviewed tip: refs/heads/main is at $C, but the review record refs/tags/afldb-gate-reviewed is at $BP" own-Bp Bp "$BP" "$AURL"
review "$BP"

echo "-- unreachable authority, deleted review record, edited checker, --pin-rev off the reviewed history"
run U1-authority-unreachable 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=authority reason=.authority: authority unreachable: git ls-remote exited [0-9]+: " own-Bp Bp "$BP" "$(furl "$TD/no-such-authority.git")"
git -C "$BARE" tag -d afldb-gate-reviewed > /dev/null; echo "   authority: refs/tags/afldb-gate-reviewed deleted"
run U2-review-record-deleted 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=authority reason=.authority: the review record refs/tags/afldb-gate-reviewed is absent " own-Bp Bp "$BP" "$AURL"
review "$BP"
printf '# an edit in the owner clone working tree\n' >> "$TD/own-Bp/$RP/accept/afldb-gate-accept.sh"
run U3-checker-edited-in-work-tree 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=authority reason=.authority: the checker being run is not the checkout's committed bytes: afldb-gate-accept.sh is " own-Bp Bp "$BP" "$AURL"
git -C "$TD/own-Bp" checkout -q -- "$RP/accept/afldb-gate-accept.sh"
gm checkout -q --detach "$A"; mkpin 203.0.113.21 > "$DEV/$PIN"; gm add -A; gm commit -q -m "S: B''s pin bytes, not on the reviewed history"
S=$(git -C "$DEV" rev-parse HEAD); git -C "$TD/own-Bp" fetch -q "$DEV" HEAD 2> /dev/null; echo "   S  $S (pin sha256 $(sha256sum < "$DEV/$PIN" | cut -c1-64), a side commit from A)"
run U4-pin-rev-not-ancestor-of-reviewed 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=pin reason=.pin: --pin-rev $S is not the reviewed commit $BP or an ancestor of it" own-Bp Bp "$S" "$AURL"
run U5-control-same-inputs-pin-rev-Bp 0 "^GATE ACCEPT REHEARSAL RELEASE-G0 GO transport=rehearsal .* pin-rev=$BP checker-rev=$BP authority-record=$BP " own-Bp Bp "$BP" "$AURL"

echo "-- r11 round 2 (independent review F1): W (on B') supersedes the wrapper \$R7/verify, the pin file unchanged, and is reviewed;"
echo "   the owner's clone is at W, the export and --pin-rev still at B'"
gm checkout -q --detach "$BP"; printf '# r11 round 2: wrapper superseded at W\n' >> "$DEV/$R7V/afldb-verify-call.sh"
gm commit -q -a -m 'W: wrapper superseded, pin unchanged'; W=$(git -C "$DEV" rev-parse HEAD); echo "   W  $W"; review "$W"; owner own-W "$W"
run W1-wrapper-superseded-pin-rev-Bp 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=pin reason=.pin: the wrapper packet .R7/verify at --pin-rev $BP \(tree [0-9a-f]{12}\) is not the reviewed one at HEAD " own-W Bp "$BP" "$AURL"
run W1c-control-pin-rev-W 0 "^GATE ACCEPT REHEARSAL RELEASE-G0 GO transport=rehearsal .* pin-rev=$W checker-rev=$W authority-record=$W " own-W Bp "$W" "$AURL"

RES=FAIL; [ "$NOK" = "$NR" ] && RES=PASS
echo "AUTHORITY REHEARSAL RESULT $RES runs=$NR as-expected=$NOK checker-sha256=$(sha256sum < "$CHK" | cut -c1-64)" | tee -a "$EV/authority-rehearsal-summary.txt"
[ "$RES" = PASS ]
