#!/usr/bin/env bash
# f005-check.sh <worktree> <REV> <B|C>  (run succdated-20261202; reviewer F-005 acceptance checks, read-only: git object reads only)
#   B: the re-dated bytes at REV (pins computed at REV; unchanged pins compared with OWNER-PROCEDURE at REV's b83a7130 values)
#   C: additionally OWNER-PROCEDURE at REV carries the new pins, with REV= naming the pinned bytes revision, one distinct P_VERIFY=
set -uo pipefail; export LC_ALL=C
CK=$1; REV=$(git -C "$CK" rev-parse --verify "$2^{commit}") || exit 2; MODE=$3
R7=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128
R8=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128
R9=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128
R10=docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128
PKT=docs/v2/evidence/release-18a018d6-successor-20261201
OLD=b83a71307e53f82ba92d1d113ea10cfb1c84df9d; SPRED=1ccc333fb156f4081b0a24d5129a9bde5a96ec9e
F=0; ok() { echo "F005 PASS $*"; }; bad() { echo "F005 FAIL $*"; F=$((F+1)); }
g() { git -C "$CK" "$@"; }
sh_at() { g show "$1:$2" | sha256sum | cut -c1-64; }
echo "F005 CHECK mode=$MODE rev=$REV"
# (a) verify diff vs b83a7130 is minimal
names=$(g diff --name-only "$OLD" "$REV" -- "$R7/verify" | sed "s#^$R7/##" | sort | tr '\n' ' ')
[ "$names" = "verify/SHA256SUMS verify/afldb-verify-call.sh verify/bundle/SHA256SUMS verify/bundle/g0-core.sh " ] && ok "(a) verify paths changed: $names" || bad "(a) verify paths changed: $names"
hunks() { g diff -U0 "$OLD" "$REV" -- "$R7/verify/$1" | sed -n 's/^@@ -\([0-9,]*\) +\([0-9,]*\) @@.*/\1>\2/p' | tr '\n' ' '; }
hw=$(hunks afldb-verify-call.sh); hg=$(hunks bundle/g0-core.sh)
[ "$hw" = "84>84 91>91 378>378 " ] && ok "(a) wrapper hunks $hw" || bad "(a) wrapper hunks $hw"
[ "$hg" = "18>18 " ] && ok "(a) g0-core hunks $hg" || bad "(a) g0-core hunks $hg"
# (b) R6's a2-core untouched
b1=$(g rev-parse "$OLD:$R7/verify/bundle/a2-core.sh"); b2=$(g rev-parse "$REV:$R7/verify/bundle/a2-core.sh")
[ "$b1" = "$b2" ] && ok "(b) a2-core.sh blob ${b2:0:12} unchanged" || bad "(b) a2-core.sh blob $b1 -> $b2"
# (c) pins at REV
PB=$(sh_at "$REV" "$R7/backup/SHA256SUMS"); PV=$(sh_at "$REV" "$R7/verify/SHA256SUMS"); PBU=$(sh_at "$REV" "$R7/verify/bundle/SHA256SUMS")
WBS=$(g show "$REV:$R7/verify/afldb-verify-call.sh" | sed -n 's/^BUNDLE_SHA=\([0-9a-f]\{64\}\).*/\1/p')
PO=$(sh_at "$REV" "$R8/owner-checks/SHA256SUMS"); PP=$(sh_at "$REV" "$R10/phase4/SHA256SUMS"); PA=$(sh_at "$REV" "$R9/accept/SHA256SUMS")
BK=$(sh_at "$REV" tools/maintenance/backup.sh)
echo "F005 COMPUTED at $REV: P_BACKUP=$PB P_VERIFY=$PV P_BUNDLE=$PBU wrapper-BUNDLE_SHA=$WBS P_OWNERCHECKS=$PO P_PHASE4=$PP P_ACCEPT=$PA backup.sh=$BK" | sed 's/=/ /g'
[ "$WBS" = "$PBU" ] && ok "(c) wrapper BUNDLE_SHA = P_BUNDLE" || bad "(c) wrapper BUNDLE_SHA $WBS != P_BUNDLE $PBU"
[ "${BK:0:8}" = df609046 ] && ok "(c) backup.sh at REV df609046" || bad "(c) backup.sh at REV $BK"
OP=$(g show "$REV:$R8/OWNER-PROCEDURE.md")
pin() { sed -n "s/^$1=\([0-9a-f]\{40,64\}\)$/\1/p" <<< "$OP" | sort -u; }
for n in P_BACKUP:$PB P_OWNERCHECKS:$PO P_PHASE4:$PP P_ACCEPT:$PA; do k=${n%%:*}; v=${n#*:}; w=$(pin "$k")
  [ "$w" = "$v" ] && ok "(c) $k unchanged ${v:0:12}" || bad "(c) $k OWNER-PROCEDURE '$w' vs computed $v"; done
if [ "$MODE" = C ]; then
  for n in P_VERIFY:$PV P_BUNDLE:$PBU; do k=${n%%:*}; v=${n#*:}; w=$(pin "$k")
    [ "$w" = "$v" ] && ok "(c) OWNER-PROCEDURE $k = ${v:0:12} (one distinct value)" || bad "(c) OWNER-PROCEDURE $k '${w//$'\n'/,}' vs computed $v"; done
  nv=$(grep -c '^P_VERIFY=' <<< "$OP"); echo "F005 INFO P_VERIFY= lines: $nv"
  RP=$(pin REV); [ -n "$RP" ] && [ "$(sed -n 's/^REV=\([0-9a-f]\{40\}\)$/\1/p' <<< "$OP" | wc -l)" = 1 ] && ok "(c) one REV= value $RP" || bad "(c) REV= '$RP'"
  # every ws-stage chk at the pinned REV
  for n in "$R7/backup/SHA256SUMS:$PB" "$R7/verify/SHA256SUMS:$PV" "$R7/verify/bundle/SHA256SUMS:$PBU" "$R8/owner-checks/SHA256SUMS:$PO" "$R10/phase4/SHA256SUMS:$PP" "$R9/accept/SHA256SUMS:$PA"; do
    p=${n%%:*}; v=${n#*:}; [ "$(sh_at "$RP" "$p")" = "$v" ] && ok "(c) ws-stage at REV=${RP:0:8}: $p" || bad "(c) ws-stage at REV=${RP:0:8}: $p"; done
  [ "$(g show "$RP:$R7/verify/afldb-verify-call.sh" | sed -n 's/^BUNDLE_SHA=\([0-9a-f]\{64\}\).*/\1/p')" = "$PBU" ] && ok "(c) ws-stage/ws-v7 wrapper BUNDLE_SHA at REV" || bad "(c) wrapper BUNDLE_SHA at REV"
  [ "$(sh_at "$RP" tools/maintenance/backup.sh | cut -c1-8)" = df609046 ] && ok "(c) backup.sh at pinned REV df609046" || bad "(c) backup.sh at pinned REV"
  for old in 60650b37cd07427d0850003cf3db6577ef9a771f9ea3f2dcda2b8ece0ab8dd5f 059f2ad445825757873d77b8329fd6be668d2da6bf5e816d599b55b396f20cba; do
    grep -q "^P_[A-Z]*=$old" <<< "$OP" && bad "(c) superseded ${old:0:8} still in an = form" || ok "(c) superseded ${old:0:8} has no = form"; done
fi
# (d) the re-dated lines keep the shapes r1-ready.sh:128-129 and r1-next-morning.sh:114 parse (the seds are taken from REV itself)
RR=$(g show "$REV:$PKT/scripts/r1-ready.sh")
s1=$(sed -n '/^g0re=/{s/.*| sed -n \(.*\) | head -n 1)$/\1/p}' <<< "$RR"); s2=$(sed -n '/^wre=/{s/.*| sed -n \(.*\) | head -n 1)$/\1/p}' <<< "$RR")
g0re=$(g show "$REV:$R7/verify/bundle/g0-core.sh" | eval "sed -n $s1" | head -n 1); wre=$(g show "$REV:$R7/verify/afldb-verify-call.sh" | eval "sed -n $s2" | head -n 1)
echo "F005 INFO row-0 seds read g0re='$g0re' wre='$wre'"
[ "$g0re" = '^(2026-12-02|2026-12-03)$' ] && [ "$wre" = "$g0re" ] && ok "(d) row 0 seds parse both rules" || bad "(d) row 0 seds"
for d in 2026-12-02 2026-12-03; do [[ $d =~ $g0re && $d =~ $wre ]] && ok "(d) accepts $d" || bad "(d) $d"; done
for d in 2026-12-01 2026-12-04 2026-11-25; do [[ $d =~ $g0re || $d =~ $wre ]] && bad "(d) accepts $d" || ok "(d) refuses $d"; done
g show "$REV:$R7/verify/bundle/g0-core.sh" | grep -q 'echo "STOP usage: <YYYY-MM-DD Melbourne date of the run, 2026-12-02 or 2026-12-03>"' && ok "(d) core usage text keeps the classifier prefix" || bad "(d) core usage text"
g show "$REV:$PKT/scripts/r1-next-morning.sh" | grep -qF "'^(STOP usage: <YYYY-MM-DD Melbourne date|usage: afldb-verify-call\.sh )" && ok "(d) classifier prefix present at REV" || bad "(d) classifier prefix"
# (e) script non-comment diff vs predecessor SREV4 is exactly the six literals
ND=$(g diff -U0 "$SPRED" "$REV" -- "$PKT/scripts" ":(exclude)$PKT/scripts/SHA256SUMS" | grep -E '^[-+]' | grep -vE '^(\+\+\+|---) ' | grep -vE '^[-+][[:space:]]*#')
nm=$(grep -c '^-' <<< "$ND"); np=$(grep -c '^+' <<< "$ND")
lits=$(grep -cE "^\+(SITTING_DATE='2026-12-02'|CUTOFF_LOCAL='2026-12-02 22:00'|RESTART_BY_LOCAL='2026-12-02 22:05') " <<< "$ND")
olds=$(grep -cE "^-(SITTING_DATE|CUTOFF_LOCAL|RESTART_BY_LOCAL)='PENDING' " <<< "$ND")
[ "$nm" = 6 ] && [ "$np" = 6 ] && [ "$lits" = 6 ] && [ "$olds" = 6 ] && ok "(e) script non-comment diff = the six literals" || { bad "(e) script non-comment diff -$nm +$np lits=$lits olds=$olds"; printf '%s\n' "$ND" | cut -c1-160; }
T=$(mktemp -d) && g archive "$REV" "$PKT/scripts" | tar -x -C "$T" && (cd "$T/$PKT/scripts" && sha256sum -c --strict --quiet SHA256SUMS) && ok "(e) scripts/SHA256SUMS verifies at REV ($(sha256sum < "$T/$PKT/scripts/SHA256SUMS" | cut -c1-64))" || bad "(e) scripts/SHA256SUMS at REV"
T2=$(mktemp -d) && g archive "$REV" "$R7/verify" | tar -x -C "$T2" && bash "$T2/$R7/verify/build-sums.sh" --check && ok "(e) build-sums --check at REV" || bad "(e) build-sums --check at REV"
rm -rf "$T" "$T2"
[ "$F" = 0 ] && echo "F005 RESULT PASS mode=$MODE rev=$REV" || echo "F005 RESULT FAIL ($F) mode=$MODE rev=$REV"; [ "$F" = 0 ]
