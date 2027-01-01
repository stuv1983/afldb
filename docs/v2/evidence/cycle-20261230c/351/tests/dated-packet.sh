#!/usr/bin/env bash
# dated-packet.sh (C8 r5, ISSUE-351, 30 Dec 2026): the MECHANICAL half of making the dated revision from this undated one, so that no literal is typed by hand.
# It changes files in a tree and nothing else: no commit, no tag, no push, no host. It approves nothing: the owner names the sitting, and the dated bytes are
# a new revision that Astra reviews.
#   bash dated-packet.sh <tree> <SITTING_DATE> <cutoff HH:MM> <restart deadline HH:MM>       (Australia/Melbourne)
# Changes: five SITTING_DATE literals, CUTOFF_LOCAL, RESTART_BY_LOCAL, scripts/SHA256SUMS; the release-date rule of the workstation wrapper (the sitting and the next day),
# its manifests (build-sums.sh) and every P_VERIFY pin of OWNER-PROCEDURE.md. NOT changed, because each needs the commit id or a person: REV in OWNER-PROCEDURE.md, SREV4 and the
# manifest in RUNBOOK section 0, PINS.md, the approval file, the owner's statements, the policy file.
set -uo pipefail; export LC_ALL=C
die() { echo "DATING RESULT STOP: $*"; exit 1; }
[ $# = 4 ] || die "usage: dated-packet.sh <tree> <YYYY-MM-DD> <cutoff HH:MM> <restart HH:MM>"
T=$1; D=$2; CU=$3; RB=$4; E=$T/docs/v2/evidence; S=$E/release-18a018d6-successor-20261201/scripts; B=$E/backlog-20261121/r6-20261125
V=$B/review-fixes-r7-20261128/verify; OP=$B/review-fixes-r8-20261128/OWNER-PROCEDURE.md
[[ $D =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}$ ]] && [ "$(date -u -d "$D" +%F 2> /dev/null)" = "$D" ] || die "$D is not a real date"
hm='^([01][0-9]|2[0-3]):([0-5][0-9])$'; [[ $CU =~ $hm ]] && c=$((10#${BASH_REMATCH[1]} * 60 + 10#${BASH_REMATCH[2]})) && [[ $RB =~ $hm ]] && r=$((10#${BASH_REMATCH[1]} * 60 + 10#${BASH_REMATCH[2]})) || die "times must be HH:MM"
[ $((r - c)) -ge 1 ] && [ $((r - c)) -le 30 ] || die "the restart deadline must be 1 to 30 minutes after the cutoff"
N=$(date -u -d "$D + 1 day" +%F)
one() { # FILE NAME VALUE: exactly one PENDING literal line
  [ "$(grep -c "^$2='PENDING'" "$1")" = 1 ] && [ "$(grep -c "^$2=" "$1")" = 1 ] || die "$1 does not hold exactly one $2='PENDING' line (already dated, or another shape)"
  sed -i "s|^$2='PENDING'|$2='$3'|" "$1"; }
for f in r1-p1-precheck.sh r1-p2-ff.sh r1-p3-build.sh r1-rawhead.sh r1-m119-migrate.sh; do one "$S/$f" SITTING_DATE "$D"; done
one "$S/r1-p4-gate-promote.sh" CUTOFF_LOCAL "$D $CU"; one "$S/r1-p4-gate-promote.sh" RESTART_BY_LOCAL "$D $RB"
while read -r _ f; do printf '%s  %s\n' "$(sha256sum < "$S/$f" | cut -c1-64)" "$f"; done < "$S/SHA256SUMS" > "$S/SHA256SUMS.new" && mv "$S/SHA256SUMS.new" "$S/SHA256SUMS"
(cd "$S" && sha256sum -c --strict --quiet SHA256SUMS) || die "scripts/SHA256SUMS does not verify"
OLDV=$(sha256sum < "$V/SHA256SUMS" | cut -c1-64); n=$(grep -c "$OLDV" "$OP"); [ "$n" -ge 3 ] || die "OWNER-PROCEDURE.md names the verify packet $OLDV on $n lines, not at least 3"
[ "$(grep -cE '^    \[ \$# = 1 \] && \[\[ \$1 =~ \^\([0-9|-]+\)\$ \]\] \|\| usage; D=\$1$' "$V/afldb-verify-call.sh")" = 1 ] || die "the wrapper's release-date rule has another shape"
sed -i -E "s/^(    \[ \\\$# = 1 \] && \[\[ \\\$1 =~ \^)\([0-9|-]+\)(\\\$ \]\] \|\| usage; D=\\\$1)\$/\1($D|$N)\2/" "$V/afldb-verify-call.sh"
grep -qF "=~ ^($D|$N)\$ ]]" "$V/afldb-verify-call.sh" || die "the wrapper's release-date rule was not changed"
OB=$(sha256sum < "$V/bundle/SHA256SUMS"); bash "$V/build-sums.sh" > /dev/null && bash "$V/build-sums.sh" --check > /dev/null || die "build-sums.sh"
[ "$(sha256sum < "$V/bundle/SHA256SUMS")" = "$OB" ] || die "the installed bundle changed: that is not re-dating"
NEWV=$(sha256sum < "$V/SHA256SUMS" | cut -c1-64); sed -i "s/$OLDV/$NEWV/g" "$OP"
echo "manifest $(sha256sum < "$S/SHA256SUMS" | cut -c1-64)"; echo "P_VERIFY $NEWV (was $OLDV; $n lines of OWNER-PROCEDURE.md)"; echo "P_BUNDLE unchanged: nothing is reinstalled on production"
echo "DATING RESULT DONE: sitting $D, cutoff $CU, restart by $RB, next morning $N. Still to do by hand: commit (= SREV4 and REV), the pins in RUNBOOK section 0, OWNER-PROCEDURE.md (REV) and PINS.md, review, approvals"
