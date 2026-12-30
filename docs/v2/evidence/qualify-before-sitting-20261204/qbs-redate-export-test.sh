#!/usr/bin/env bash
# qbs-redate-export-test.sh (qualify-before-sitting, 4 Dec 2026): Astra's FAIL at eca6fd06 asked for this check. A two-commit
# fixture with ONE unchanged endpoint pin:
#   Q  the qualification commit: adds a rehearsal-format pin; the wrapper packet is this revision's $R7/verify (digest WPQ);
#   D  a later reviewed re-dating: the wrapper's release g0 rule changed and verify/SHA256SUMS regenerated (build-sums.sh), so the
#      packet digest is WPD; the pin file and the installed bundle (BUNDLE_SHA) are unchanged.
# The disposable authority (bare remote) has refs/heads/main and the annotated afldb-gate-reviewed at D; the owner's clone CK is at D.
# It runs the PRINTED R8 OWNER-PROCEDURE `ws-vars` chk() and `ws-v7` block (extracted from the document, only the PINREV placeholder
# line replaced) and the REAL checker from CK, through the real entry point with --rehearsal --authority-remote:
#   v7-Q  ws-v7 PINREV=Q (what the procedure printed before the correction), P_VERIFY=WPD  -> STOP, V7 and PINREV unset
#   v7-D  ws-v7 PINREV=D (the corrected procedure: the reviewed head), P_VERIFY=WPD        -> PASS, pin sha256 = Q's pin
#   a-Q   checker, inputs made by D's wrapper (wrapper-packet=WPD, qual-sha256=pin), --pin-rev Q -> NO-GO failed=pin (stale tree)
#   a-D   the same inputs, --pin-rev D                                                       -> GO, pin-rev=D, wrapper-packet=WPD
#   a-Qs  inputs made by Q's stale wrapper (WPQ), --pin-rev Q                                 -> NO-GO failed=pin,wrapper
#   prov  the corrected provenance line of QUALIFY-OFFHOST section 4 step 6 with QREV=Q, PINREV=D -> PASS pin provenance blob <oid>
#   prov-* (Astra R2 at 19dea057): a changed pin; two related commits that both lack the pin (the old 68698e10 line PASSes that
#         case, which is her finding; the printed line STOPs); one side without the pin; an unknown or empty revision; unrelated
#         history with the same blob; reversed ancestry -> each STOP
# Inputs: the r13 suite's committed rehearsal fixtures (review-fixes-r13-20261129/accept/evidence/inputs), unmarked, restamped with
# the fixture's packet digest and pin sha256, and the r13 rehearsal clock --now 2026-11-28T05:40:00Z. Local only: no host, no GitHub.
#   TMPDIR=<scratch> bash qbs-redate-export-test.sh [<log file>]
# Last line: "QBS REDATE EXPORT RESULT PASS|FAIL runs=<n> as-expected=<n>" (exit 0 only on PASS).
set -uo pipefail; export LC_ALL=C
HERE=$(cd "$(dirname "$0")" && pwd); TOP=$(cd "$HERE/../../../.." && pwd)
B=docs/v2/evidence/backlog-20261121/r6-20261125
R7=$B/review-fixes-r7-20261128; R8=$B/review-fixes-r8-20261128; R9=$B/review-fixes-r9-20261128
IN=$TOP/$B/review-fixes-r13-20261129/accept/evidence/inputs
OPDOC=$TOP/$R8/OWNER-PROCEDURE.md; QODOC=$TOP/$R9/offhost/QUALIFY-OFFHOST.md
for f in fx-oc-4.4-bootid fx-reverify-4.5-bootid fx-version-post fx-g0-pass-post; do [ -f "$IN/$f.txt" ] || { echo "STOP $IN/$f.txt missing"; exit 2; }; done
TD=$(mktemp -d); trap 'rm -rf "$TD"' EXIT
furl() { if command -v cygpath > /dev/null 2>&1; then printf 'file:///%s' "$(cygpath -m "$1")"; else printf 'file://%s' "$1"; fi; }
TDM=$(command -v cygpath > /dev/null 2>&1 && cygpath -m "$TD" || echo "$TD")
scrub() { sed "s#$TDM#<TD>#g; s#$TD#<TD>#g"; }
BARE=$TD/authority.git; AURL=$(furl "$BARE"); DEV=$TD/maintainer; U=$TD/inputs; mkdir -p "$U" "$DEV"
echo "== qbs-redate-export-test $(date -u +%FT%TZ) source $(git -C "$TOP" rev-parse HEAD 2> /dev/null || echo unknown)"
echo "   OWNER-PROCEDURE.md sha256 $(sha256sum < "$OPDOC" | cut -c1-64); QUALIFY-OFFHOST.md sha256 $(sha256sum < "$QODOC" | cut -c1-64)"
echo "   checker sha256 $(sha256sum < "$TOP/$R9/accept/afldb-gate-accept.sh" | cut -c1-64); checker SHA256SUMS sha256 $(sha256sum < "$TOP/$R9/accept/SHA256SUMS" | cut -c1-64)"

# ---- the printed blocks: chk() from ws-vars, and the ws-v7 fence with only its PINREV= placeholder line replaced
CHKDEF=$(grep -E '^chk\(\) \{ if \[ "\$1" = "\$2" \]; then echo "PASS \$3"; else echo "STOP \$3: .*return 1; fi; \}$' "$OPDOC" | sort -u)
[ "$(grep -c . <<< "$CHKDEF")" = 1 ] || { echo "STOP chk() is not one definition in OWNER-PROCEDURE.md"; exit 2; }
V7BLOCK=$(awk '/^# BLOCK ws-v7 \[WS\]/{f=1} f&&/^```$/{exit} f' "$OPDOC")
[ "$(grep -c '^PINREV=<' <<< "$V7BLOCK")" = 1 ] && [ "$(grep -cE '^(BCLASS|OHC)=<' <<< "$V7BLOCK")" = 2 ] && grep -q '^{ unset V7 PINREV BCLASS OHC; echo "STOP ws-v7' <<< "$V7BLOCK" || { echo "STOP the ws-v7 block was not found as printed"; exit 2; }
echo "   ws-v7 block: $(grep -c . <<< "$V7BLOCK") lines, sha256 $(printf '%s\n' "$V7BLOCK" | sha256sum | cut -c1-64); its PINREV line: $(grep '^PINREV=<' <<< "$V7BLOCK" | cut -c1-110)..."

# ---- the maintainer's repository: Q (pin added) and D (re-dated wrapper, same pin)
gm() { git -C "$DEV" -c user.name=qbs-fixture -c user.email=qbs-fixture@invalid -c commit.gpgsign=false -c tag.gpgsign=false "$@" > /dev/null; }
review() { gm tag -f -a -m "reviewed $1" afldb-gate-reviewed "$1"
  gm push -q -f "$BARE" "$1:refs/heads/main" "+refs/tags/afldb-gate-reviewed:refs/tags/afldb-gate-reviewed"
  [ "$(git -C "$BARE" rev-parse 'refs/tags/afldb-gate-reviewed^{commit}')" = "$1" ] || { echo "STOP review of $1 not published"; exit 2; }
  echo "   authority: main and afldb-gate-reviewed at $1"; }
git init -q --bare "$BARE" || exit 2
cp "$TOP/.gitattributes" "$DEV/.gitattributes" || { echo "STOP no .gitattributes"; exit 2; }
mkdir -p "$DEV/$R9/accept" "$DEV/$R9/offhost" "$DEV/$R7/verify"
cp "$TOP/$R9/accept/afldb-gate-accept.sh" "$TOP/$R9/accept/SHA256SUMS" "$DEV/$R9/accept/"
cp -r "$TOP/$R7/verify/." "$DEV/$R7/verify/"
(cd "$DEV/$R7/verify" && sha256sum -c --strict --quiet SHA256SUMS) || { echo "STOP the copied verify packet does not check"; exit 2; }
printf '%s\n' '# qbs re-dating fixture pin (disposable repository only)' 'format=afldb-offhost-qualification-fixture-v1' \
  'host=r9-fixture-offhost' 'address=203.0.113.30' 'hostkey=SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' 'record-file=records/q.md' \
  "record-sha256=$(printf 'qbs record\n' | sha256sum | cut -c1-64)" 'qualified-on=2026-12-04' 'rehearsal-utc-offset=39600' > "$DEV/$R9/offhost/QUALIFIED-ENDPOINT"
gm init -q -b main; gm add -A; gm commit -q -m 'Q: qualification commit (pin added)'; Q=$(git -C "$DEV" rev-parse HEAD)
PQ=$(sha256sum < "$DEV/$R9/offhost/QUALIFIED-ENDPOINT" | cut -c1-64); WPQ=$(sha256sum < "$DEV/$R7/verify/SHA256SUMS" | cut -c1-64)
PB=$(sed -n 's/^BUNDLE_SHA=\([0-9a-f]\{64\}\).*/\1/p' "$DEV/$R7/verify/afldb-verify-call.sh")
echo "   Q  $Q pin sha256 $PQ, wrapper packet $WPQ, BUNDLE_SHA $PB"; review "$Q"
W=$DEV/$R7/verify/afldb-verify-call.sh
OLDRULE=$(grep -cE '^    \[ \$# = 1 \] && \[\[ \$1 =~ \^\(2026-12-02\|2026-12-03\)\$ \]\] \|\| usage; D=\$1$' "$W")
[ "$OLDRULE" = 1 ] || { echo "STOP the release g0 rule is not the one line expected"; exit 2; }
sed -i -E 's/^(    \[ \$# = 1 \] && \[\[ \$1 =~ \^\()2026-12-02\|2026-12-03(\)\$ \]\] \|\| usage; D=\$1)$/\12027-01-12|2027-01-13\2/' "$W"
(cd "$DEV/$R7/verify" && bash build-sums.sh > /dev/null && bash build-sums.sh --check > /dev/null) || { echo "STOP D build-sums"; exit 2; }
gm commit -q -a -m 'D: re-dated release g0 rule (fixture date), packet regenerated, pin unchanged'; D=$(git -C "$DEV" rev-parse HEAD)
WPD=$(sha256sum < "$DEV/$R7/verify/SHA256SUMS" | cut -c1-64); PD=$(sha256sum < "$DEV/$R9/offhost/QUALIFIED-ENDPOINT" | cut -c1-64)
PBD=$(sed -n 's/^BUNDLE_SHA=\([0-9a-f]\{64\}\).*/\1/p' "$W"); RULE=$(grep -oE '\^\(2027-01-12\|2027-01-13\)\$' "$W" | head -n 1)
echo "   D  $D pin sha256 $PD, wrapper packet $WPD, BUNDLE_SHA $PBD, release rule $RULE"
[ "$PD" = "$PQ" ] && [ "$PBD" = "$PB" ] && [ "$WPD" != "$WPQ" ] && [ -n "$RULE" ] || { echo "STOP fixture: D must keep the pin and bundle and change the packet"; exit 2; }
review "$D"
CK=$TD/owner; git clone -q "$BARE" "$CK" 2> /dev/null && git -C "$CK" checkout -q --detach "$D" || { echo "STOP owner clone"; exit 2; }
echo "   owner clone CK at $(git -C "$CK" rev-parse HEAD)"

NR=0; NOK=0
rec() { local id=$1 ok=$2 what=$3; NR=$((NR + 1)); [ "$ok" = 1 ] && NOK=$((NOK + 1))
  printf 'RUN %s %s %s\n' "$id" "$([ "$ok" = 1 ] && echo AS-EXPECTED || echo UNEXPECTED)" "$what"; }

# ---- ws-v7, printed, run in a fresh bash with the ws-vars values it reads (HOME is scratch: the block's mktemp writes under ~)
v7() { # id pinrev expected(PASS|STOP)
  local out ok=0 blk
  blk=$(sed "s|^PINREV=<.*>\$|PINREV=$2|; s|^BCLASS=<.*|BCLASS=qualified-endpoint|; s|^OHC=<.*|OHC=none|" <<< "$V7BLOCK")   # C8 r5: this fixture has an endpoint pin
  out=$(cd "$CK" && HOME=$TD/home CK=$CK R7=$R7 R9=$R9 P_VERIFY=$WPD P_BUNDLE=$PB bash -c "mkdir -p \"\$HOME\"; $CHKDEF
$blk
echo \"after: V7=\${V7:-unset} PINREV=\${PINREV:-unset}\"" 2>&1)
  printf '%s\n' "== ws-v7 PINREV=$2 (P_VERIFY=$WPD P_BUNDLE=$PB)" "$out" | scrub | sed 's/^/   /'
  if [ "$3" = PASS ]; then grep -q "^PASS ws-v7 V7=.* export of $2, qualification pin sha256 $PQ, backup class qualified-endpoint, policy sha256 none\$" <<< "$out" && grep -q "^after: V7=.* PINREV=$2\$" <<< "$out" && ok=1
  else grep -q '^STOP ws-v7 verify packet pin: ' <<< "$out" && grep -q '^STOP ws-v7: V7, PINREV, BCLASS and OHC are unset; no wrapper call may run$' <<< "$out" && grep -q '^after: V7=unset PINREV=unset$' <<< "$out" && ok=1; fi
  rec "$1" "$ok" "ws-v7 PINREV=${2:0:12} expected $3"; }
v7 v7-Q "$Q" STOP
v7 v7-D "$D" PASS

# ---- the real checker, from CK, through its entry point (rehearsal, disposable authority)
FQ=$(printf 'r9 accept fixture qualification pin\n' | sha256sum | cut -c1-64); TSRE='[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z'; NOW=2026-11-28T05:40:00Z
for f in fx-oc-4.4-bootid fx-reverify-4.5-bootid; do sed 1d "$IN/$f.txt" > "$U/$f.txt"; done
inputs() { # name packet-digest: version, verdict and confirm as made by that packet's wrapper, qualified against the fixture pin
  local d=$U/$1 t; mkdir -p "$d"
  for f in fx-version-post fx-g0-pass-post; do sed 1d "$IN/$f.txt" | sed -E "s/qual-sha256=$FQ/qual-sha256=$PQ/g; s/ wrapper-packet=[0-9a-f]{64} / wrapper-packet=$2 /" > "$d/$f.txt"; done
  t=$(date -u -d "@$(( $(date -u -d "$NOW" +%s) - 60 ))" +%FT%TZ)
  sed -E -e "s/^(== afldb-verify-call )$TSRE( mode=version )/\1$t\2/" \
    -e "/^AFLDB-VERIFY RESULT VERSION PASS nonce=[0-9a-f]+ host=afldb-prod /s/ at=$TSRE / at=$t /" "$d/fx-version-post.txt" > "$d/confirm.txt"; }
inputs byD "$WPD"; inputs byQ "$WPQ"
acc() { # id inputs pin-rev expected-exit expected-final-ERE
  local out rc last ok=0
  out=$(cd "$CK" && bash "$CK/$R9/accept/afldb-gate-accept.sh" --rehearsal --now "$NOW" --gate release-g0 \
    --owner-checks "$U/fx-oc-4.4-bootid.txt" --reverify "$U/fx-reverify-4.5-bootid.txt" \
    --version "$U/$2/fx-version-post.txt" --verdict "$U/$2/fx-g0-pass-post.txt" --verdict-exit 0 --confirm "$U/$2/confirm.txt" \
    --wrapper-packet "$WPD" --pin-rev "$3" --authority-remote "$AURL" 2>&1); rc=$?
  printf '%s\n' "== checker --pin-rev $3 inputs $2 --wrapper-packet $WPD (caller exit $rc)" "$out" | scrub | sed 's/^/   /'
  last=$(tail -n 1 <<< "$out" | scrub); [ "$rc" = "$4" ] && grep -qE -- "$5" <<< "$last" && ok=1
  rec "$1" "$ok" "checker --pin-rev ${3:0:12} inputs $2 exit=$rc (expected $4) final=\"${last:0:160}\""; }
acc a-Q byD "$Q" 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=pin reason=.pin: the wrapper packet .R7/verify at --pin-rev $Q \(tree [0-9a-f]{12}\) is not the reviewed one at HEAD "
acc a-D byD "$D" 0 "^GATE ACCEPT REHEARSAL RELEASE-G0 GO transport=rehearsal .* pin-rev=$D checker-rev=$D authority-record=$D wrapper-packet=$WPD "
acc a-Qs byQ "$Q" 1 "^GATE ACCEPT REHEARSAL RELEASE-G0 NO-GO failed=pin,wrapper "

# ---- the corrected provenance line, as printed in QUALIFY-OFFHOST section 4 step 6
PROV=$(grep -oE '`PP=\$R9/offhost/QUALIFIED-ENDPOINT; .*echo "PASS pin provenance blob \$PB" \|\| echo "STOP pin provenance: [^"]*"`' "$QODOC" | sed 's/^`//; s/`$//')
# the 68698e10 form Astra failed (R2 at 19dea057), kept verbatim only to show that the regression case below reproduces her finding
OLDPROV='[ "$(git -C "$CK" show "$QREV:$R9/offhost/QUALIFIED-ENDPOINT" | sha256sum)" = "$(git -C "$CK" show "$PINREV:$R9/offhost/QUALIFIED-ENDPOINT" | sha256sum)" ] && git -C "$CK" merge-base --is-ancestor "$QREV" "$PINREV" && echo "PASS pin provenance" || echo "STOP pin provenance: the pin at PINREV is not the one QREV added on this history; re-qualify"'
[ "$(grep -c . <<< "$PROV")" = 1 ] || { echo "STOP the provenance line was not found once in QUALIFY-OFFHOST.md"; exit 2; }
pv() { # id QREV PINREV expected(PASS|FAIL) [OLD: run the 68698e10 line instead of the printed one]
  local out ok=0 line=$PROV tag=; [ "${5:-}" = OLD ] && { line=$OLDPROV; tag=' (OLD 68698e10 line)'; }
  out=$(CK=$CK R9=$R9 QREV=$2 PINREV=$3 bash -c "$line" 2>&1)
  printf '%s\n' "== provenance QREV=${2:-<empty>} PINREV=${3:-<empty>}$tag" "${out:-<no output>}" | scrub | sed 's/^/   /'
  if [ "$4" = PASS ]; then
    if [ -n "$tag" ]; then [ "$(tail -n 1 <<< "$out")" = "PASS pin provenance" ] && ok=1 # after git's two "does not exist" lines
    else [ "$out" = "PASS pin provenance blob $(git -C "$CK" rev-parse "$Q:$R9/offhost/QUALIFIED-ENDPOINT")" ] && ok=1; fi
  else grep -q '^STOP pin provenance: ' <<< "$out" && ! grep -q '^PASS' <<< "$out" && ok=1; fi
  rec "$1" "$ok" "provenance$tag QREV=${2:0:12} PINREV=${3:0:12} expected $4"; }
pv prov "$Q" "$D" PASS
# negative: a pin replaced at a later commit E (on D, not reviewed) is not the one Q added
printf 'address=203.0.113.31\n' >> "$CK/$R9/offhost/QUALIFIED-ENDPOINT"
git -C "$CK" -c user.name=qbs-fixture -c user.email=qbs-fixture@invalid -c commit.gpgsign=false commit -q -a -m 'E: pin changed' > /dev/null; E=$(git -C "$CK" rev-parse HEAD)
pv prov-neg "$Q" "$E" FAIL
# Astra R2 (19dea057): two related commits that both lack the pin (N1 removes it from D, N2 follows), then her inspection cases
gk() { git -C "$CK" -c user.name=qbs-fixture -c user.email=qbs-fixture@invalid -c commit.gpgsign=false "$@"; }
gk checkout -q --detach "$D" && gk rm -q "$R9/offhost/QUALIFIED-ENDPOINT" && gk commit -q -m 'N1: pin removed' > /dev/null && N1=$(git -C "$CK" rev-parse HEAD) &&
gk commit -q --allow-empty -m 'N2: no pin' > /dev/null && N2=$(git -C "$CK" rev-parse HEAD) &&
O=$(gk commit-tree "$(git -C "$CK" rev-parse "$D^{tree}")" -m 'O: unrelated root with the same pin bytes') || { echo "STOP fixture N1/N2/O"; exit 2; }
echo "   N1 $N1 and N2 $N2 (no pin; N1 is N2's parent); O $O (parentless, D's tree: the same pin blob, unrelated history)"
pv prov-absent-old "$N1" "$N2" PASS OLD
pv prov-absent "$N1" "$N2" FAIL
pv prov-pinrev-absent "$Q" "$N1" FAIL
pv prov-qrev-absent "$N1" "$D" FAIL
pv prov-badrev 0000000000000000000000000000000000000000 "$D" FAIL
pv prov-empty "" "" FAIL
pv prov-unrelated "$O" "$D" FAIL
pv prov-reversed "$D" "$Q" FAIL

RES=FAIL; [ "$NOK" = "$NR" ] && RES=PASS
echo "QBS REDATE EXPORT RESULT $RES runs=$NR as-expected=$NOK"
[ "$RES" = PASS ]
