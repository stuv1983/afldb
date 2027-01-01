# rows-cases.sh (C8 r5): appended by rows-test.sh to the set-up part of qbs-wrapper-test.sh (scratch directory T, stub ssh, date shim, shift_to). Not run on its own.
# Every statement, approval, policy, dump and production answer here is a FIXTURE in a private scratch directory. Nobody approved anything.
SD=2027-02-10; ND=2027-02-11; DM=afldb_prod-20270210-022003.dump; DN=afldb_prod-20270211-022003.dump
E_=docs/v2/evidence; PK=$E_/release-18a018d6-successor-20261201; B_=$E_/backlog-20261121/r6-20261125; R7=$B_/review-fixes-r7-20261128; R8=$B_/review-fixes-r8-20261128; R9=$B_/review-fixes-r9-20261128
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; LAB='endpoint=owner-held-copy independent-storage=yes independent-administration=no'
n=0; ok=0; sk=0; O=$OUTDIR/rows.txt; : > "$O"; X=$T/x; mkdir -p "$X"
rec() { # ID GOOD(0|1): counts and records the last output OUT and exit RC
  n=$((n + 1)); { echo "== $1"; printf '%s\n' "$OUT"; echo "[exit $RC]"; } | sed "s#$T#<scratch>#g; s/[[:space:]]*\$//" >> "$O"
  if [ "$2" = 1 ]; then ok=$((ok + 1)); echo "ROW PASS $1 | $(tail -n 1 <<< "$OUT" | cut -c1-150)"; else echo "ROW FAIL $1 (exit $RC) | $(tail -n 2 <<< "$OUT" | tr '\n' '~' | cut -c1-400)"; fi; }
is() { # ID EXIT ERE [!ERE]...: judges OUT and RC
  local id=$1 want=$2 g=1 p; shift 2; [ "$RC" = "$want" ] || g=0
  for p in "$@"; do case $p in '!'*) grep -qE -- "${p#!}" <<< "$OUT" && g=0;; *) grep -qE -- "$p" <<< "$OUT" || g=0;; esac; done; rec "$id" $g; }

# ---- the disposable owner clone CK: the tested tree, dated by dated-packet.sh. Objects are borrowed, commits are made with an index only.
CK=$T/ck; git init -q -b main "$CK"; printf '%s\n' "$OBJ" > "$CK/.git/objects/info/alternates"
CKO=$T/ck-origin.git; git init -q --bare -b main "$CKO"; printf '%s\n' "$OBJ" "$(git -C "$CK" rev-parse --path-format=absolute --git-path objects)" > "$CKO/objects/info/alternates"; git -C "$CK" remote add origin "$CKO"   # C8 r6 (A10): row 0 lists origin's branches
g() { git -C "$CK" -c user.name=c8r5-fixture -c user.email=c8r5-fixture@invalid -c commit.gpgsign=false -c core.autocrlf=false "$@"; }
g read-tree "$TT"; while IFS= read -r f; do [ -z "$f" ] || if [ -f "$TOP/$f" ]; then g update-index --add --cacheinfo "100644,$(g hash-object -w --no-filters "$TOP/$f"),$f"; else g update-index --force-remove "$f"; fi; done <<< "$OVERLAY"
g checkout-index -q -f --prefix="$X/tree/" -- $(g ls-files "$PK/scripts" "$PK/RUNBOOK.md" "$R7/verify" "$R9/accept" "$R8/OWNER-PROCEDURE.md" "$E_/cycle-20261230b/backup/APPROVALS.md"); W1=$X/tree
P=$TT; com() { P=$(g commit-tree "$(g write-tree)" -p "$P" -m "FIXTURE $1"); }
put() { g update-index --add --cacheinfo "${3:-100644},$(g hash-object -w --no-filters "$2"),$1"; }
com base; BASEC=$P
if [ -n "${RMUT:-}" ]; then IFS=$'\t' read -r mf mo mn <<< "$RMUT"   # a negative control (rows-mutation-test.sh): one changed rule in one script or printed block
  mf=$(cd "$W1" && find . -name "$mf" -type f); MO=$mo MN=$mn perl -0pi -e 'BEGIN{$n=0} $n+=s/\Q$ENV{MO}\E/$ENV{MN}/g; END{exit($n==1?0:9)}' "$W1/$mf" || { echo "STOP the mutation does not apply exactly once"; exit 2; }; fi
OUT=$(bash "$DATED" "$W1" "$SD" 14:00 14:10 2>&1); RC=$?; is A01-dating 0 '^DATING RESULT DONE: sitting 2027-02-10' '^P_BUNDLE unchanged'
[ "$RC" = 0 ] || { echo "ROWS TEST RESULT FAIL: no dated packet, nothing else was run"; exit 1; }
OUT=$(bash "$DATED" "$W1" "$SD" 14:00 14:10 2>&1); RC=$?; is A02-dating-twice-refused 1 '^DATING RESULT STOP'
for f in $(g ls-files "$PK/scripts" "$R7/verify" "$R8/OWNER-PROCEDURE.md"); do put "$f" "$W1/$f"; done; com "dated packet"; C1=$P; SREV=$C1; MAN=$(sha256sum < "$W1/$PK/scripts/SHA256SUMS" | cut -c1-64)
OUT=$(g diff --unified=0 "$BASEC" "$C1" -- "$PK/scripts/*.sh" | grep -E '^\+[^+]'); RC=0; [ "$(wc -l <<< "$OUT")" = 7 ] || RC=1; is A03-dating-changes-seven-literals 0 "^\+SITTING_DATE='2027-02-10'" "^\+CUTOFF_LOCAL='2027-02-10 14:00'" "^\+RESTART_BY_LOCAL='2027-02-10 14:10'"
ST=$X/staged; cp -r "$W1/$PK/scripts" "$ST"; PV=$(sha256sum < "$W1/$R7/verify/SHA256SUMS" | cut -c1-64)
FX=$X/fx; mkdir -p "$FX"
awk '/^## 6\. /{s=1} s && /^```text$/{f=1; next} f && /^```$/{exit} f' "$W1/$PK/RUNBOOK.md" | sed -e "s|<date>|$SD|; s|<start>|13:00|; s|<end>|15:00|; s|<CUTOFF_LOCAL>|$SD 14:00|; s|<RESTART_BY_LOCAL>|$SD 14:10|; s|SREV4 <40-hex>|SREV4 $SREV|; s|<64-hex>|$MAN|; s|<P_VERIFY>|$PV|" > "$FX/approval"
put "$PK/APPROVAL-$SD.md" "$FX/approval"
# the owner's wordings come from the approval paper and from the RUNBOOK, not from the script under test
par() { grep -E "^> \"$1: " "$W1/$E_/cycle-20261230b/backup/APPROVALS.md" | sed 's/^> "//; s/"$//'; }
sit() { awk '/^```text owner-held-copy-sitting$/{f=1; next} f && /^```$/{exit} f' "$W1/$PK/RUNBOOK.md"; }
fill() { local t=$1 v; shift; for v in "$@"; do t=$(sed -E ':a;N;$!ba;s/\[[A-Z ]+\]/'"$v"'/' <<< "$t"$'\n'); done; printf '%s\n' "$t"; }
AS=$(sha256sum < "$W1/$E_/cycle-20261230b/backup/APPROVALS.md" | cut -c1-64)
declare -A F0=([E]="$BASEC 2027-01-30 $AS" [F1]="$BASEC" [F2]="$C1 2027-02-05 PASS" [S]="$SD $CAND $SREV $MAN 2027-01-20 2027-01-15 2027-01-16 2027-01-25 2027-02-09 2027-02-08 2027-02-05 2027-02-07 2027-02-13")
REC=$R9/offhost/records
stmt() { # NAME: writes the statement file from FV[NAME], fields in order
  local t; if [ "$1" = S ]; then t=$(sit); else t=$(par "$1"); fi; [ -n "$t" ] || { echo "STOP no wording for $1"; exit 2; }
  # shellcheck disable=SC2086
  fill "$t" ${FV[$1]} > "$FX/$1"; }
pol() { # key=value overrides, -key removes
  local k kv; local -A K=([format]=afldb-owner-held-copy-v1 [endpoint]=owner-held-copy [independent-storage]=yes [independent-administration]=no [workstation-inbound]=none [record-file]="records/ohc-sitting-$SD.txt"
    [record-sha256]=$(sha256sum < "$FX/S" | cut -c1-64) [accepted-on]=2027-02-01 [policy-expires]=2027-06-30 [sitting]=$SD [prod-restore-on]=2027-02-07)
  for kv in "$@"; do case $kv in -*) unset "K[${kv#-}]";; *) K[${kv%%=*}]=${kv#*=};; esac; done
  : > "$FX/policy"; for k in "${!K[@]}"; do echo "$k=${K[$k]}" >> "$FX/policy"; done; }
putall() { put "$REC/ohc-E.txt" "$FX/E"; put "$REC/ohc-F1.txt" "$FX/F1"; put "$REC/ohc-F2.txt" "$FX/F2"; put "$REC/ohc-sitting-$SD.txt" "$FX/S"; put "$R9/offhost/OWNER-HELD-COPY" "$FX/policy"; }
fresh() { local k; declare -gA FV; for k in E F1 F2 S; do FV[$k]=${F0[$k]}; stmt $k; done; pol; putall; }
fresh; com "policy and statements"; CPOL=$P; GOODIX=$X/good.index; cp "$CK/.git/index" "$GOODIX"
back() { cp "$GOODIX" "$CK/.git/index"; P=$CPOL; for k in E F1 F2 S; do FV[$k]=${F0[$k]}; stmt $k; done; pol; }
NOWD=$(shift_to $SD 39600); NOWN=$(shift_to $ND 39600)
ready() { # CLASS [ARGS]: row 0 as printed, at the shimmed time SHIFT
  g update-ref HEAD "$P"; g update-ref refs/remotes/origin/main "$P"; git -C "$CKO" update-ref refs/heads/main "$P"; OUT=$(HOME=$X/home env PATH="$T/bin:$PATH" QBS_SHIFT="${SHIFT:-$NOWD}" bash "$ST/r1-ready.sh" "$CK" "$SREV" "$MAN" "$@" 2>&1); RC=$?; }
mkdir -p "$X/home"
echo "-- row 0: class owner-held-copy"
ready owner-held-copy; is B01-ready 0 '^READY RESULT PASS' '^READY endpoint PASS class owner-held-copy.*NOT a qualified endpoint.*policy-sha256=[0-9a-f]{64}$' '!PENDING'; [ "$(grep -c '^READY [a-z0-9-]* PASS ' <<< "$OUT")" = 9 ] || { OUT="not nine READY lines"; RC=9; is B01b-nine-inputs 0 x; }
OHC=$(sed -n 's/.*policy-sha256=\([0-9a-f]\{64\}\)$/\1/p' <<< "$OUT"); IDC=$P
if [ "${RONLY:-B}" = B ]; then
ready; is B02-no-class-named 2 'STOP usage.*no default'
ready qualified; is B03-unknown-class 2 'STOP usage'
ready qualified-endpoint; is B04-policy-is-not-an-endpoint 1 '^PENDING endpoint: .*QUALIFIED-ENDPOINT is absent.*asked for class qualified-endpoint' '1 input\(s\) pending \(endpoint\)'
ref() { # ID ERE: only input 5 may be pending
  com "$1"; ready owner-held-copy; is "$1" 1 "^PENDING endpoint: .*$2" '1 input\(s\) pending \(endpoint\)' '!policy-sha256='; back; }
fs() { FV[$2]=$3; stmt "$2"; [ "$2" != S ] || pol; putall; ref "$1" "$4"; }                                                  # ID STATEMENT FIELDS ERE
ps() { local id=$1 re=$2; shift 2; pol "$@"; putall; ref "$id" "$re"; }                                                     # ID ERE policy overrides
g update-index --force-remove "$R9/offhost/OWNER-HELD-COPY"; ref B05-statements-without-policy 'OWNER-HELD-COPY is absent'
for k in E F1 F2; do g update-index --force-remove "$REC/ohc-$k.txt"; ref "B06-policy-file-alone-is-no-approval-$k" "records/ohc-$k.txt is not committed"; done
g update-index --force-remove "$REC/ohc-sitting-$SD.txt"; ref B07-no-sitting-statement 'record-sha256 is not the sha256'
echo x > "$FX/q"; put "$R9/offhost/QUALIFIED-ENDPOINT" "$FX/q"; ref B08-both-classes 'both committed'
put "$R9/offhost/QUALIFIED-ENDPOINT" "$FX/q"; g update-index --force-remove "$R9/offhost/OWNER-HELD-COPY"; ref B09-endpoint-ends-the-class 'the class has ended'
put "$R9/offhost/OWNER-HELD-COPY" "$FX/policy" 120000; ref B10-policy-is-a-link 'not a regular file'
sed 's/$/\r/' "$FX/policy" > "$FX/p2"; put "$R9/offhost/OWNER-HELD-COPY" "$FX/p2"; ref B11-policy-with-carriage-returns 'not plain ASCII with LF'
{ cat "$FX/policy"; echo "sitting=$SD"; } > "$FX/p2"; put "$R9/offhost/OWNER-HELD-COPY" "$FX/p2"; ref B12-key-twice 'key sitting appears twice'
ps B13-extra-key '12 keys' hostkey=x; ps B14-missing-key 'workstation-inbound=none, need none|10 keys' -workstation-inbound; ps B15-wrong-label 'independent-administration=yes, need no' independent-administration=yes
ps B16-inbound-route 'workstation-inbound=smb' workstation-inbound=smb; ps B17-other-sitting 'sitting=2027-02-09, need 2027-02-10' sitting=2027-02-09; ps B18-fixture-format 'need afldb-owner-held-copy-v1' format=afldb-owner-held-copy-fixture-v1
ps B19-after-class-end 'is after 2027-06-30' policy-expires=2027-07-01; ps B20-expires-before-row-N 'before row N' policy-expires=2027-02-10; ps B21-accepted-after-sitting 'after the sitting or in the future' accepted-on=2027-02-11
ps B22-accepted-in-the-future-seen-today 'after the sitting or in the future' accepted-on=2027-02-12; ps B23-not-a-date 'accepted-on= is not a date' accepted-on=2027-02-30; ps B24-restore-date-differs 'not the policy.s prod-restore-on=2027-02-06' prod-restore-on=2027-02-06
{ cat "$FX/S"; } | sed 's/2027-01-25/2027-01-26/' > "$FX/s2"; put "$REC/ohc-sitting-$SD.txt" "$FX/s2"; ref B25-statement-changed-after-signing 'record-sha256 is not the sha256'
fs B26-E-names-another-text E "$CAND 2027-01-30 $AS" 'does not hold the pinned policy and class text'; fs B27-E-other-paper E "$BASEC 2027-01-30 $MAN" 'is not the approval paper'; fs B28-E-nights-after-policy E "$BASEC 2027-02-02 $AS" 'after accepted-on'
fs B29-F1-names-another-text F1 "$CAND" 'does not hold the pinned policy and class text'
fs B30-F2-result-not-pass F2 "$C1 2027-02-05 PASS-WITH-FIXES" 'not PASS'; fs B31-F2-older-verifier F2 "$BASEC 2027-02-05 PASS" 'not byte-identical'; fs B32-F2-unknown-commit F2 "$(printf 'b%.0s' {1..40}) 2027-02-05 PASS" 'is not a commit'
fs B33-F2-future-review F2 "$C1 2027-02-12 PASS" 'lies in the future'
s() { local id=$1 i=$2 v=$3 re=$4 a; read -r -a a <<< "${F0[S]}"; a[i]=$v; fs "$id" S "${a[*]}" "$re"; }
s B34-S-other-candidate 1 "$C1" 'names another sitting, CAND'; s B35-S-other-SREV4 2 "$CAND" 'names another sitting, CAND, SREV4'; s B36-S-other-manifest 3 "$AS" 'names another sitting'; s B37-S-other-sitting 0 2027-02-09 'names another sitting'
s B38-prep-a-after-sitting 4 2027-02-11 'future'; s B39-prep-b-no-next-morning-dump 6 2027-01-17 'preparation b'; s B40-prep-b-switch-after-phase-4 5 2027-01-21 'preparation a/b'
s B41-prep-c-key-on-the-day 7 2027-02-10 'preparation c'; s B42-prep-d-copy-4-days 9 2027-02-06 'preparation d: the newest'; s B43-prep-d-decryption-8-days 10 2027-02-02 'preparation d: the decryption'
s B44-weekly-restore-10-days 11 2027-01-31 'condition 8'; s B45-delete-too-late 12 2027-02-14 'future|condition 7'; s B46-placeholder 7 '[DATE]' 'placeholder|not exactly'
for k in E F1 F2; do { cat "$FX/$k"; echo 'Note: added.'; } > "$FX/x2"; put "$REC/ohc-$k.txt" "$FX/x2"; ref "B47-text-after-the-statement-$k" 'not exactly the agreed statement'; done
sed 's/no release/a release/' "$FX/F1" > "$FX/x2"; put "$REC/ohc-F1.txt" "$FX/x2"; ref B48-one-word-changed 'not exactly the agreed statement'
printf '\xef\xbb\xbf' | cat - "$FX/E" > "$FX/x2"; put "$REC/ohc-E.txt" "$FX/x2"; ref B49-byte-order-mark 'not plain ASCII'
put "$REC/ohc-F2.txt" "$FX/F2" 120000; ref B50-statement-is-a-link 'not a regular file'
sed 's/$/ /' "$W1/$R9/accept/afldb-gate-accept.sh" > "$FX/x2"; put "$R9/accept/afldb-gate-accept.sh" "$FX/x2"; ref B51-checker-changed-after-review 'not byte-identical'
fi
P=$IDC; SHIFT=$(shift_to 2027-02-12 39600) ready owner-held-copy; is B52-expired-two-days-later 1 'PENDING endpoint: .*it has expired'
SHIFT=$NOWN ready owner-held-copy; is B53-still-valid-next-morning 0 '^READY RESULT PASS'
SHIFT=$(shift_to 2027-02-03 39600) ready owner-held-copy; is B54-statements-dated-ahead 1 'PENDING endpoint: .*lies in the future'
SHIFT=$(shift_to 2027-02-09 39600) ready owner-held-copy; is B61-checked-the-day-before 0 '^READY endpoint PASS' '^READY RESULT PASS'
SHIFT=$(shift_to 2027-02-08 39600) ready owner-held-copy; is B62-another-date-still-ahead 1 'PENDING endpoint: .*2027-02-09 is not a real date, or lies in the future'
echo '-- a second migration' > "$FX/m"; put src/db/migrations/121_fixture.sql "$FX/m"; com migration; ready owner-held-copy; is B55-other-inputs-still-stop 1 '^READY endpoint PASS' 'PENDING refs' '1 input\(s\) pending \(refs\)'; back
g update-index --force-remove "$PK/APPROVAL-$SD.md"; com "no approval"; ready owner-held-copy; is B56-release-approval-is-separate 1 '^READY endpoint PASS' 'pending \(approval\)'; back
echo "-- row 0: class qualified-endpoint"
for k in E F1 F2; do g update-index --force-remove "$REC/ohc-$k.txt"; done; g update-index --force-remove "$REC/ohc-sitting-$SD.txt"; g update-index --force-remove "$R9/offhost/OWNER-HELD-COPY"
com "no class"; IDN=$P; ready qualified-endpoint; is B57-no-endpoint 1 'QUALIFIED-ENDPOINT is absent' '!asked for'; ready owner-held-copy; is B58-no-policy 1 'no owner-held-copy policy'
mkq "$FX/q" afldb-offhost-qualification-v1 offhost-q 203.0.113.20 "$FPQ" "$RSP"; put "$R9/offhost/QUALIFIED-ENDPOINT" "$FX/q"; put "$REC/q-test.md" "$T/r/review-fixes-r9-20261128/offhost/records/q-test.md"; com endpoint; IDQ=$P; QSHA=$(sha256sum < "$FX/q" | cut -c1-64)
ready qualified-endpoint; is B59-endpoint-route-ready 0 '^READY RESULT PASS' '^READY endpoint PASS pin present'; ready owner-held-copy; is B60-class-refused-with-an-endpoint 1 'the class has ended'

# ---- rows 1 and N: the owner's blocks as printed in OWNER-PROCEDURE.md, with their inputs filled; ssh and the volume check are stand-ins, sleep is skipped
echo "-- row 1 and row N: the printed blocks ws-v7, ws-gate-g0, ws-accept"
OPF=$W1/$R8/OWNER-PROCEDURE.md; blk() { awk -v b="# BLOCK $1 " 'index($0, b) == 1 {f = 1} f && /^```$/ {exit} f' "$OPF"; }
printf '#!/bin/sh\nexit 0\n' > "$T/bin/sleep"; chmod 755 "$T/bin/sleep"
VOL='OHC-VOLUME path=local drive=Fixed bus=NVMe bitlocker=1 reparse=no recall=no'; printf '%s\n' '#!/usr/bin/env bash' 'printf "%s\r\n" "$STUB_VOL"' > "$T/stub-ps"; chmod 755 "$T/stub-ps"
HM=$X/ws; mkdir -p "$HM/.ssh" "$HM/afldb-r9-accept" "$X/dumps/late"; : > "$HM/.ssh/afldb_verify"; cat "$T/known_hosts" > "$HM/kh"; echo "203.0.113.10 $(kl p)" >> "$HM/kh"
printf 'PGDMP fixture dump of the sitting day\n' > "$X/dumps/$DM"; printf 'PGDMP fixture dump of the next morning\n' > "$X/dumps/$DN"; HSD=$(sha256sum < "$X/dumps/$DM" | cut -c1-64); HSN=$(sha256sum < "$X/dumps/$DN" | cut -c1-64)
touch -d "@$(date -u -d "$SD 02:30:00 UTC - 11 hours" +%s)" "$X/dumps/$DM"; touch -d "@$(date -u -d "$ND 02:30:00 UTC - 11 hours" +%s)" "$X/dumps/$DN"
sed "s/^read -r _ D _.*/&\ncase \$D in $ND) SHA=$HSN;; *) SHA=$HSD;; esac/" "$T/stub-ssh" > "$T/stub-ssh2"; sed -i "s/DUMP=afldb_prod-\(.*\); SHA=[0-9a-f]*\$/DUMP=afldb_prod-\1/" "$T/stub-ssh2"; chmod 755 "$T/stub-ssh2"
AC=$HM/afldb-r9-accept; PB=$(sed -n 's/^BUNDLE_SHA=\([0-9a-f]\{64\}\).*/\1/p' "$W1/$R7/verify/afldb-verify-call.sh"); PA=$(sha256sum < "$W1/$R9/accept/SHA256SUMS" | cut -c1-64)
mkdir -p "$CK/$R9"; cp -r "$W1/$R9/accept" "$CK/$R9/"
vars() { # the values ws-vars and ws-kh define (their pin table is checked by the printed-check harness)
  printf '%s\n' "CK='$CK'; R7='$R7'; R8='$R8'; R9='$R9'; AC='$AC'; KH='$HM/kh'; P_VERIFY=$PV; P_BUNDLE=$PB; P_ACCEPT=$PA" \
    'chk() { [ "$1" = "$2" ] && echo "PASS $3" || { echo "STOP $3: got $1, need $2"; return 1; }; }'; }
inp() { sed -E "s#^$1=<[^>]*>.*#$1=${2//#/\\#}#"; }   # fills one printed input line
sess() { # TTY(yes|no) SHIFT SCRIPT-FILE: runs a pasted session in the owner's shell
  local c="env HOME='$HM' TMPDIR='$T/tmpd' PATH='$T/bin:$PATH' QBS_SHIFT=$2 AFLDB_VERIFY_SSH='$T/stub-ssh2' AFLDB_VERIFY_POWERSHELL='$T/stub-ps' STUB_VOL='${SV:-$VOL}' STUB_LOG='$T/stub.log' STUB_OFFHOST=${SO:-offhost-q} STUB_EV=${SE:-full} AFLDB_ACCEPT_AUTHORITY_STUB='file://$CK' ${XENV:-} bash --noprofile --norc '$3'"
  : > "$T/stub.log"; /usr/bin/sleep 1.1   # the real minute between two calls is skipped, so two sessions must not share one second
  if [ "$1" = yes ]; then OUT=$(env -u CLAUDECODE -u CI script -qefc "$c" /dev/null < /dev/null 2>&1); RC=$?; else OUT=$(eval "$c" < /dev/null 2>&1); RC=$?; fi; OUT=${OUT//$'\r'/}; }
job() { # FILE CLASS OHC G0DATE LCOPY [accept]: writes the session; the owner's clone stands at the pinned commit
  g update-ref HEAD "$PIN_"; { vars; blk ws-v7 | inp PINREV "$PIN_" | inp BCLASS "$2" | inp OHC "$3"; blk ws-gate-g0 | inp G0DATE "$4" | inp LCOPY "$5"; [ -z "${6:-}" ] || { echo 'cp "$AC/confirm.txt" "$AC/afldb-r9-4.6.txt"; for f in 4.4 4.5; do printf "BOOT-ID %s\nACCESS-EPOCH %s\nFIXTURE, not an owner transcript\n" "$(printf "c%.0s" {1..32})" "$(printf "d%.0s" {1..32})" > "$AC/afldb-r9-$f.txt"; done'; blk ws-accept | inp GATE release-g0; }; } > "$1"; }
PIN_=$IDC
job "$X/j" owner-held-copy "$OHC" $SD "$X/dumps/$DM"; sess no "$NOWD" "$X/j"; is C01-not-the-owners-window 0 '^STOP ws-gate-g0: under this class the owner makes this call personally' '!OWNER VERDICT' '!=<'
job "$X/j" owner-held-copy "$(printf '0%.0s' {1..64})" $SD "$X/dumps/$DM"; sess no "$NOWD" "$X/j"; is C02-policy-changed-since-row-0 0 'STOP ws-v7' 'STOP ws-gate-g0: BCLASS is not set' '!OWNER VERDICT'
job "$X/j" qualified-endpoint none $SD none; sess no "$NOWD" "$X/j"; is C03-class-differs-from-the-export 0 'STOP ws-v7' '!OWNER VERDICT'
PIN_=$IDN; job "$X/j" owner-held-copy "$OHC" $SD "$X/dumps/$DM"; sess no "$NOWD" "$X/j"; is C04-policy-not-in-the-export 0 'STOP ws-v7' '!OWNER VERDICT'
job "$X/j" none none $SD none; SO=streamanator sess no "$NOWD" "$X/j"; is C05-no-class-is-not-judged 0 '^OWNER VERDICT G0 STOP .* outcome=not-judged qualification=none qual-sha256=none$'
PIN_=$IDQ; job "$X/j" qualified-endpoint none $SD "$X/dumps/$DM"; sess no "$NOWD" "$X/j"; is C06-local-copy-with-the-endpoint-class 0 'LCOPY is for the class owner-held-copy only' '!OWNER VERDICT'
rm -f "$AC"/*; job "$X/j" qualified-endpoint none $SD none accept; sess no "$NOWD" "$X/j"; is C07-endpoint-route-unchanged 0 "^OWNER VERDICT G0 PASS transport=production-stub .*offhost=offhost-q .* outcome=pass qualification=pinned qual-sha256=$QSHA\$" 'GATE ACCEPT.* NO-GO' '!owner-held-copy=' '! GO transport=production '
QG=$X/qg; cp -r "$AC" "$QG"
TTY=no; if command -v script > /dev/null 2>&1 && script -qefc true /dev/null < /dev/null > /dev/null 2>&1; then TTY=yes; fi
PIN_=$IDC; { vars; blk ws-v7 | inp PINREV "$PIN_" | inp BCLASS owner-held-copy | inp OHC "$OHC"; blk ws-accept | inp GATE release-g0; } > "$X/j2"; 
sess no "$NOWD" "$X/j2"; is C14-no-terminal-no-judgement 0 '^STOP ws-accept: under this class' '!GATE ACCEPT'
if [ $TTY = yes ]; then
  rm -f "$AC"/*; job "$X/j" owner-held-copy "$OHC" $SD "$X/dumps/$DM" accept; sess yes "$NOWD" "$X/j"
  is C08-owners-own-window 0 "^OWNER VERDICT G0 PASS transport=production-stub .* outcome=pass $LAB qualification=owner-held-copy qual-sha256=$OHC\$" "^ACCEPT pin FAIL the pin at $PIN_ hashes to $OHC, but the version check named no " "GATE ACCEPT.* NO-GO .* $LAB owner-held-copy=$OHC\$" '! GO transport=production '
  sess yes "$NOWD" "$X/j"; OUT=$(ls "$AC"); is C09-earlier-transcripts-are-kept 0 '^kept-[0-9TZ]+-g0.txt$' '^kept-[0-9TZ]+-confirm.txt$' '^kept-[0-9TZ]+-accept.txt$' '^g0.txt$'
  XENV=CLAUDECODE=1 sess yes "$NOWD" "$X/j"; is C10-automated-session-in-a-terminal 0 'makes this call personally' '!OWNER VERDICT'
  XENV=CLAUDECODE=1 sess yes "$NOWD" "$X/j2"; is C13-an-automated-session-does-not-judge 0 '^STOP ws-accept: under this class the owner makes this call personally' '!GATE ACCEPT'
  job "$X/j" owner-held-copy "$OHC" $SD "$X/dumps/none/$DM"; sess yes "$NOWD" "$X/j"; is C11-no-copy 0 'outcome=missing-evidence'
  job "$X/j" owner-held-copy "$OHC" 2027-02-12 "$X/dumps/$DM"; sess yes "$NOWD" "$X/j"; is C12-day-outside-the-sitting 0 '^usage: afldb-verify-call' '!OWNER VERDICT G0 PASS'
else sk=$((sk + 6)); echo "ROW SKIPPED C08 to C13: no terminal emulator (script) on this machine"; fi

# transcripts for row N: made by the real wrapper with the stand-ins, then relabelled from production-stub to production. FIXTURES: no production answer.
call() { env HOME="$HM" TMPDIR="$T/tmpd" PATH="$T/bin:$PATH" QBS_SHIFT="$2" AFLDB_VERIFY_SSH="$T/stub-ssh2" AFLDB_VERIFY_POWERSHELL="$T/stub-ps" STUB_VOL="${SV:-$VOL}" STUB_LOG="$T/stub.log" STUB_OFFHOST="${SO:-offhost-q}" STUB_EV="${SE:-full}" \
  bash "$X/v7-$1/$R7/verify/afldb-verify-call.sh" --known-hosts "$HM/kh" "${@:3}" 2>&1 | sed '1,2{/^STUB WARNING/d}; s/transport=production-stub/transport=production/g'; }
for k in "ohc $IDC" "q $IDQ" "none $IDN"; do read -r a b <<< "$k"; mkdir -p "$X/v7-$a"; g archive "$b" "$R7/verify" "$R9/offhost" | tar -x -C "$X/v7-$a"; done
call ohc "$NOWD" --local-copy "$X/dumps/$DM" g0 $SD > "$X/g-d.txt"; call ohc "$NOWN" --local-copy "$X/dumps/$DN" g0 $ND > "$X/g-n.txt"; call q "$NOWD" g0 $SD > "$X/q-d.txt"; call q "$NOWN" g0 $ND > "$X/q-n.txt"
OUT=$(tail -qn 1 "$X"/{g,q}-{d,n}.txt); RC=0; [ "$(grep -c '^OWNER VERDICT G0 PASS transport=production .* outcome=pass ' <<< "$OUT")" = 4 ] || RC=1; is N01-four-transcripts 0 PASS
go() { local at; at=$(sed -n 's/^OWNER VERDICT.* g0a-at=\([^ ]*\) .*/\1/p' "$1"); echo "GATE ACCEPT RELEASE-G0 GO transport=production boot=$(printf 'c%.0s' {1..32}) access-epoch=$(printf 'd%.0s' {1..32}) pin-rev=$IDC checker-rev=$IDC authority-record=$IDC wrapper-packet=$PV owner-checks-at=x reverify-at=x version-at=x verdict-at=$at confirm-at=x checked-at=x clock=c${2:-}"; }
NH=$X/nh; NA=$NH/afldb-r9-accept; nm() { OUT=$(HOME=$NH bash "$ST/r1-next-morning.sh" "$@" 2>&1); RC=$?; }
OT_=" $LAB owner-held-copy=$OHC"
cyc() { # SITTING-G0 G0-EXIT: a fresh cycle, preserved
  rm -rf "$NH"; mkdir -p "$NA"; cp "$1" "$NA/g0.txt"; echo 0 > "$NA/g0.exit"; nm preserve $SD; sleep 1.1; }
mor() { cp "$1" "$NA/g0.txt"; echo "$2" > "$NA/g0.exit"; printf 'x\n%s\n' "$3" > "$NA/accept.txt"; echo "$4" > "$NA/accept.exit"; touch "$NA"/*; nm classify $ND; }   # G0 EXIT ACCEPT-LINE ACCEPT-EXIT
nn() { local id=$1 w=$2; shift 2; is "$id" 1 "^NEXT-MORNING OUTCOME $w\$" '!^NEXT-MORNING RESULT PASS' "$@"; [ "$(tail -n 1 <<< "$OUT")" = "NEXT-MORNING OUTCOME $w" ] || { ok=$((ok - 1)); echo "ROW FAIL $id: the outcome is not the last line"; }; }
cyc "$X/g-d.txt"; is N02-preserve-records-the-class 0 "^NEXT-MORNING CLASS owner-held-copy \(policy or pin sha256 $OHC; the sitting's dump $DM\)"
mor "$X/g-n.txt" 0 "$(go "$X/g-n.txt" "$OT_")" 0; is N03-owner-held-copy-pass 0 '^NEXT-MORNING RESULT PASS' 'no endpoint is qualified' '^NEXT-MORNING OUTCOME PASS$'
mor "$X/g-d.txt" 0 "$(go "$X/g-d.txt" "$OT_")" 0; nn N04-the-sittings-own-transcript STOP 'WRONG-DATE'
sed "s/$DN/$DM/g; s/$HSN/$HSD/g" "$X/g-n.txt" > "$X/b"; mor "$X/b" 0 "$(go "$X/b" "$OT_")" 0; nn N05-the-sittings-dump-under-todays-date INVALID-EVIDENCE 'is not a new one'
mor "$X/g-n.txt" 0 "$(go "$X/g-n.txt")" 0; nn N06-go-without-the-class-label INVALID-EVIDENCE
mor "$X/g-n.txt" 0 "$(go "$X/g-n.txt" " $LAB owner-held-copy=$MAN")" 0; nn N07-go-under-another-policy INVALID-EVIDENCE
sed "s/qual-sha256=$OHC/qual-sha256=$MAN/" "$X/g-n.txt" > "$X/b"; mor "$X/b" 0 "$(go "$X/b" "$OT_")" 0; nn N08-policy-changed-since-the-sitting INVALID-EVIDENCE "is not the sitting's"
mor "$X/q-n.txt" 0 "$(go "$X/q-n.txt")" 0; nn N09-other-class-than-the-sitting INVALID-EVIDENCE "is not the sitting's"
mor "$X/g-n.txt" 1 "$(go "$X/g-n.txt" "$OT_")" 0; nn N10-wrapper-exit-not-0 INVALID-EVIDENCE 'g0.exit is 1'
sed 's/ outcome=pass / /' "$X/g-n.txt" > "$X/b"; mor "$X/b" 0 "$(go "$X/b" "$OT_")" 0; nn N11-no-outcome-field INVALID-EVIDENCE
sed 's/ outcome=pass / outcome=not-judged /' "$X/g-n.txt" > "$X/b"; mor "$X/b" 0 "$(go "$X/b" "$OT_")" 0; nn N12-not-judged-behind-a-go INVALID-EVIDENCE
{ cat "$X/g-n.txt"; tail -n 1 "$X/g-n.txt"; } > "$X/b"; mor "$X/b" 0 "$(go "$X/g-n.txt" "$OT_")" 0; nn N13-verdict-twice INVALID-EVIDENCE
sed '$d' "$X/g-n.txt" > "$X/b"; mor "$X/b" 0 "$(go "$X/g-n.txt" "$OT_")" 0; nn N14-verdict-line-missing INVALID-EVIDENCE
sed '$s/ qual-sha256=.*//' "$X/g-n.txt" > "$X/b"; mor "$X/b" 0 "$(go "$X/g-n.txt" "$OT_")" 0; nn N15-verdict-line-cut-off INVALID-EVIDENCE
sed "\$s/copy-sha256=$HSN/copy-sha256=$HSD/" "$X/g-n.txt" > "$X/b"; mor "$X/b" 0 "$(go "$X/g-n.txt" "$OT_")" 0; nn N16-copy-hash-is-not-the-dumps INVALID-EVIDENCE
NOGO='GATE ACCEPT RELEASE-G0 NO-GO failed=verdict reason="verdict: x"'
call ohc "$NOWN" --local-copy "$X/dumps/$DM" g0 $ND > "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N17-yesterdays-copy INVALID-EVIDENCE '^NEXT-MORNING RESULT EVIDENCE' "is not named $DN"
call ohc "$NOWN" --local-copy "$X/dumps/late/$DN" g0 $ND > "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N18-copy-not-there MISSING-EVIDENCE
cp "$X/dumps/$DM" "$X/dumps/late/$DN"; call ohc "$NOWN" --local-copy "$X/dumps/late/$DN" g0 $ND > "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N19-yesterdays-bytes-renamed INVALID-EVIDENCE
head -c 10 "$X/dumps/$DN" > "$X/dumps/late/$DN"; call ohc "$NOWN" --local-copy "$X/dumps/late/$DN" g0 $ND > "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N20-partial-copy INVALID-EVIDENCE
SV='' call ohc "$NOWN" --local-copy "$X/dumps/$DN" g0 $ND > "$X/b"; SV=; sed -i "s/OHC-VOLUME.*recall=no/&/" "$X/b"; mor "$X/g-n.txt" 0 x 0; rm "$NA/g0.exit"; nm classify $ND; nn N21-interrupted-call EXECUTION-FAILURE 'interrupted'
printf '#!/bin/sh\nexit 1\n' > "$T/ps-none"; chmod 755 "$T/ps-none"; mv "$T/stub-ps" "$T/ps-ok"; mv "$T/ps-none" "$T/stub-ps"; call ohc "$NOWN" --local-copy "$X/dumps/$DN" g0 $ND > "$X/b"; mv "$T/ps-ok" "$T/stub-ps"; mor "$X/b" 1 "$NOGO" 1; nn N22-tool-did-not-answer EXECUTION-FAILURE
SO=streamanator call none "$NOWN" g0 $ND > "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N23-no-class-at-all NOT-JUDGED '^NEXT-MORNING RESULT BLOCKED'
sed 's/no qualified off-host endpoint/other words/g' "$X/b" > "$X/b2"; mor "$X/b2" 1 "$NOGO" 1; nn N24-not-judged-whatever-the-words NOT-JUDGED
sed '$s/ outcome=not-judged / outcome=stop /' "$X/b" > "$X/b2"; mor "$X/b2" 1 "$NOGO" 1; nn N25-the-words-alone-decide-nothing STOP '^NEXT-MORNING RESULT UNCLASSIFIED'
echo 'usage: afldb-verify-call.sh g0' > "$X/b"; mor "$X/b" 2 "$NOGO" 1; nn N26-date-refused NOT-JUDGED
{ echo 'G0 PROD RESULT FAIL: STOP'; echo 'OWNER VERDICT G0 STOP transport=production ssh=ssh.exe date=x step=G0a exit=1 reason="the production verifier answered STOP" outcome=fail '"$LAB qualification=owner-held-copy qual-sha256=$OHC"; } > "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N27-backup-failed FAIL '^NEXT-MORNING RESULT BACKUP FAILURE'
sed -i 's/exit=1 /exit=3 /; s/outcome=fail/outcome=stop/; /^G0 PROD/d' "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N42-production-found-itself-changed STOP 'possible incident' '!repeat'
mor "$X/g-n.txt" 0 'GATE ACCEPT RELEASE-G0 NO-GO failed=version,fresh reason="x"' 1; nn N28-stale-owner-evidence INVALID-EVIDENCE '^NEXT-MORNING RESULT EVIDENCE'
rm "$NA/accept.txt"; nm classify $ND; nn N29-no-acceptance-record MISSING-EVIDENCE
mor "$X/g-n.txt" 0 "$(go "$X/g-n.txt" "$OT_")" 0; is N30-pass-again-after-the-negatives 0 '^NEXT-MORNING OUTCOME PASS$'
nm close $ND; is N31-close-reminds-of-the-deletion 0 'at the latest on 2027-02-13'; [ -f "$NH/afldb-r9-accept-morning-$ND/g0.txt" ] || { ok=$((ok - 1)); echo "ROW FAIL N31: transcript not kept"; }
cyc "$X/q-d.txt"; is N32-preserve-endpoint 0 "^NEXT-MORNING CLASS qualified-endpoint \(policy or pin sha256 $QSHA"
mor "$X/q-n.txt" 0 "$(go "$X/q-n.txt")" 0; is N33-endpoint-pass 0 '^NEXT-MORNING OUTCOME PASS$' '!owner-held'
mor "$X/g-n.txt" 0 "$(go "$X/g-n.txt" "$OT_")" 0; nn N34-owner-copy-after-an-endpoint-sitting INVALID-EVIDENCE "is not the sitting's"
mor "$X/q-n.txt" 0 "$(go "$X/q-n.txt" "$OT_")" 0; nn N35-class-label-on-an-endpoint-go INVALID-EVIDENCE
SE=nodispatch call q "$NOWN" g0 $ND > "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N36-endpoint-transfer-not-shown MISSING-EVIDENCE 'not to be repaired by hand: a possible incident' '!put this morning'
SE=corestop call q "$NOWN" g0 $ND > "$X/b"; mor "$X/b" 1 "$NOGO" 1; nn N37-endpoint-says-no FAIL
nm close $ND; is N38-close-endpoint 0 'NEXT-MORNING CLOSED' '!deleted'
echo 'no verdict here' > "$X/b"; cyc "$X/b"; is N39-sitting-transcript-unreadable 0 'WARNING the sitting' ; mor "$X/g-n.txt" 0 "$(go "$X/g-n.txt" "$OT_")" 0; nn N40-no-pass-without-the-sittings-class INVALID-EVIDENCE 'names no backup class'
cyc "$QG/g0.txt"; is N41-a-stand-in-transcript-is-no-sitting 0 'CLASS unknown'

echo "ROWS: $ok of $n as expected, $sk skipped"
if [ "$ok" = "$n" ]; then echo "ROWS TEST RESULT PASS"; else echo "ROWS TEST RESULT FAIL"; exit 1; fi
exit 0
