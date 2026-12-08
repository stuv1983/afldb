#!/bin/bash
# ISSUE-387 option B install on streamanator (closeout-20261208 README section 9, steps 0-3), as arm.
# Owner approval 8 Dec 2026: install after the 9 Dec 03:10 AEDT pull completes, if the recorded gate prints GO and the target and
# script match the reviewed packet. Step 4 (the next :17 run) is read separately.
# REVISION 2 (8 Dec 2026, after the independent review docs/v2/evidence/review-cand5-repin-20261208/REVIEW.md, findings C-01..C-06).
# These are NEW BYTES: the 8 Dec approval named the first form (sha256 112d65c2...). Record: docs/v2/evidence/review-fixes-20261208/.
# Usage: bash i387-install.sh <uploaded deploy/afldb-settle-check.sh from c9edcd15> <uploaded i387/install-gate.sh>
#
# Order (nothing is written to the install directory before step 2, and the installed file is not touched before step 4):
#   0  pins of both uploads; the gate must exit 0 AND print `VERDICT GO` (live mode clears FROM, AFTER and AFLDB_OPS_DIR for it)
#   1  preconditions, read-only: minute outside :15-:19; the installed file is a regular file, the old kit, owned by this user;
#      no pre-387 copy; the crontab line; the alarm command
#   2  the deliberate-test rig (temp state, stub ssh) and the replacement STAGED beside the installed file: sha256, owner, mode
#   3  the backup state/afldb-settle-check.sh.pre-387: copied to a temp name, sha256 = the old kit, synced, linked to its final
#      name (never over an existing file), verified again
#   4  re-checks, then ONE rename of the staged file over the installed file (same directory, so rename(2): a reader sees the old
#      file or the new one, never a partial one); the result verified: sha256, owner, mode; the crontab unchanged
#   5  the deliberate test: exit 1 and the gap finding required
# A failure in 0-3 changes nothing: the installed file is still the old kit, and this run's own staged file, rig and backup copy
# are removed (a re-run needs no hand cleanup). A failure in 4-5 rolls back: the backup is verified BEFORE use, staged, renamed
# over the installed file, and the result verified AFTER. Every exit after the pins prints `INSTALLED NOW:` with the sha256 read
# from the installed file at that moment.
# Exit: 0 installed and tested | 2 usage or pin | 10 gate | 3 precondition | 4 minute | 5 rig or staged replacement | 6 backup
#       (2-6 and 10: nothing changed) | 7 failed after the replacement, ROLLED BACK to the verified old kit | 9 ROLLBACK FAILED
#       or not possible: the installed file is NOT a verified old kit; read the INSTALLED NOW line; owner.
# Rehearsal seam (disposable files only): I387_REHEARSAL_DIR=<absolute dir holding a file .i387-rehearsal> replaces
# /home/arm/afldb-ops, the rig goes under <dir>.tmp, and the gate reads <dir> with FROM=$I387_REHEARSAL_FROM. The banner says so.
set -u
NEW=${1:?new script}; GATE=${2:?gate script}
LIVE_O=/home/arm/afldb-ops
OLD_SHA=c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896
NEW_SHA=8e3afb35d384e21e74a10910b80dd8724cf61d88e72d16d2fdec3f83e8954c56
GATE_SHA=50f27a21b215d36ad973ec0248c4e14d2140b52c7648b8a3635d2a1adc96d6fc
CRON_LINE='17 * * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-settle-check.sh'
if [ -n "${I387_REHEARSAL_DIR:-}" ]; then
  O=$I387_REHEARSAL_DIR; TP=$O.tmp; REH=1
  case $O in /*) ;; *) echo "STOP I387_REHEARSAL_DIR must be absolute"; exit 2;; esac
  [ "$O" != "$LIVE_O" ] && [ -f "$O/.i387-rehearsal" ] || { echo "STOP I387_REHEARSAL_DIR is the live directory or has no .i387-rehearsal marker"; exit 2; }
  : "${I387_REHEARSAL_FROM:?rehearsal FROM}"
  gate() { AFLDB_OPS_DIR=$O FROM=$I387_REHEARSAL_FROM bash "$GATE"; }
else
  O=$LIVE_O; TP=/mnt/ssd/afldb/workspaces; REH=0
  gate() { env -u AFLDB_OPS_DIR -u FROM -u AFTER bash "$GATE"; }
fi
L=$O/afldb-settle-check.sh; B=$O/state/afldb-settle-check.sh.pre-387
STG=$O/.afldb-settle-check.sh.i387-new.$$; BT=$B.tmp.$$; RB=$O/.afldb-settle-check.sh.i387-rb.$$
TS=$(date -u +%Y%m%dT%H%M%SZ)
T=$TP/i387-install-test-$TS
MADE_B=0; MADE_T=0; own=; mode=
sha() { { sha256sum < "$1"; } 2>/dev/null | cut -d' ' -f1; }
meta() { stat -c '%U:%G %a' "$1" 2>/dev/null; }
isreg() { [ -f "$1" ] && [ ! -L "$1" ]; }
installed() { local s; s=$(sha "$L"); case $s in
  "$OLD_SHA") echo "the OLD kit (pre-387), sha256 $s";; "$NEW_SHA") echo "the NEW reviewed script, sha256 $s";;
  '') echo "MISSING OR UNREADABLE";; *) echo "UNKNOWN BYTES, sha256 $s";; esac; }
finish() { # CODE MESSAGE: the only exit after the pins
  rm -f -- "$STG" "$BT" "$RB" 2>/dev/null
  echo "RESULT $2"
  echo "INSTALLED NOW: $L is $(installed); owner and mode $(meta "$L")"
  if [ -e "$B" ]; then echo "BACKUP: $B sha256 $(sha "$B")$([ "$(sha "$B")" = "$OLD_SHA" ] && echo ' (the old kit)' || echo ' (NOT the old kit)')"; else echo "BACKUP: no $B"; fi
  echo "== done $(date -u +%FT%TZ) EXIT $1"; exit "$1"
}
unchanged() { # CODE MESSAGE: a STOP before the replacement; remove what this run made, but the backup only while the old kit is verified in place
  [ "$MADE_T" = 1 ] && rm -rf -- "$T"
  if [ "$MADE_B" = 1 ]; then
    if [ "$(sha "$L")" = "$OLD_SHA" ]; then rm -f -- "$B" && echo "removed this run's pre-387 copy (the installed file is still the old kit; a re-run makes its own)"
    else echo "this run's pre-387 copy is KEPT: the installed file does not verify as the old kit"; fi
  fi
  finish "$1" "STOP $2: nothing was installed"
}
rollback() { # REASON: after the replacement
  echo "ROLLBACK because: $1"
  isreg "$B" && [ "$(sha "$B")" = "$OLD_SHA" ] \
    || finish 9 "ROLLBACK NOT ATTEMPTED: the backup $B is not a verified old kit (sha256 '$(sha "$B")'), so it was not copied anywhere; the installed file was left as the failed step left it; OWNER"
  if cp -p -- "$B" "$RB" && [ "$(sha "$RB")" = "$OLD_SHA" ] && [ "$(meta "$RB")" = "$own $mode" ]; then
    mv -T -- "$RB" "$L" || echo "rollback rename exit $?"
  else echo "rollback staging failed (sha256 '$(sha "$RB")', owner and mode '$(meta "$RB")')"; fi
  if isreg "$L" && [ "$(sha "$L")" = "$OLD_SHA" ] && [ "$(meta "$L")" = "$own $mode" ]; then
    finish 7 "ROLLED BACK ($1): the installed file is again the old kit, verified after the restore; the pre-387 copy is kept (remove it before any re-run: gate G1); the rig $T is kept; OWNER"
  fi
  finish 9 "ROLLBACK FAILED ($1): the installed file is NOT a verified old kit; the verified backup is $B; OWNER NOW (cron runs the installed file at :17)"
}
inwin() { case $(date +%M) in 15|16|17|18|19) return 0;; esac; return 1; }

echo "== $(date -u +%FT%TZ) ISSUE-387 install (revision 2), run $TS, target $O$([ "$REH" = 1 ] && echo ' (REHEARSAL: disposable files, NOT the live install)')"
[ "$(sha "$GATE")" = "$GATE_SHA" ] || { echo "STOP gate script sha differs from the pinned $GATE_SHA; nothing changed"; exit 2; }
[ "$(sha "$NEW")" = "$NEW_SHA" ] || { echo "STOP uploaded script sha differs from the reviewed $NEW_SHA; nothing changed"; exit 2; }

echo "== step 0: install gate"
G=$(gate 2>&1); grc=$?; echo "$G"
{ [ "$grc" = 0 ] && printf '%s\n' "$G" | grep -qx 'VERDICT GO'; } || finish 10 "STOP the gate exited $grc or did not print VERDICT GO: install left pending, nothing changed"

echo "== before: hashes of the files and crontab"
sha256sum "$L" "$O/state/settle-check.log" "$O/state/offhost-pull.log" "$O/state/alarms.log"
cron_before=$(crontab -l 2>/dev/null | sha256sum | cut -d' ' -f1); echo "$cron_before  crontab"

echo "== step 1: preconditions (read-only)"
inwin && unchanged 4 "the minute is inside :15-:19"
isreg "$L" || unchanged 3 "the installed file is not a regular file"
[ "$(sha "$L")" = "$OLD_SHA" ] || unchanged 3 "the installed file is not the old kit $OLD_SHA"
{ [ ! -e "$B" ] && [ ! -L "$B" ]; } || unchanged 3 "state/afldb-settle-check.sh.pre-387 already exists"
own=$(stat -c %U:%G "$L"); mode=$(stat -c %a "$L")
{ [ "$(stat -c %U "$L")" = "$(id -un)" ] && [[ $mode =~ ^[0-7]{3,4}$ ]]; } || unchanged 3 "the installed file is owned by '$own' (mode '$mode'), not by $(id -un): its ownership could not be preserved"
{ [ -d "$O/state" ] && [ -w "$O/state" ] && [ -w "$O" ]; } || unchanged 3 "$O or $O/state is not writable"
crontab -l 2>/dev/null | grep -F -- "$CRON_LINE" > /dev/null || unchanged 3 "the crontab does not hold the expected 17 * * * * line"
[ -x "$O/alarm-email.sh" ] || unchanged 3 "$O/alarm-email.sh is not executable (the deliberate test needs it)"
echo "PASS installed file = old kit $OLD_SHA, owner $own, mode $mode; no pre-387 copy; crontab line present"

echo "== step 2: deliberate-test rig and the staged replacement (the installed file is not touched)"
[ ! -e "$T" ] && mkdir -p -- "$T/state" "$T/stub-bin" && MADE_T=1 || unchanged 5 "cannot make the new rig directory $T"
printf '#!/bin/sh\necho AFLDB_SETTLE_STATUS OK\n' > "$T/stub-bin/ssh" && chmod 755 "$T/stub-bin/ssh" || unchanged 5 "cannot write the stub ssh"
now=$(date -u +%s)
echo "$(date -u -d "@$((now-10800))" +%Y-%m-%dT%H:%M:%SZ) rc=0 AFLDB_SETTLE_STATUS OK" > "$T/state/settle-check.log" || unchanged 5 "cannot write the seed line"
cp -- "$O/state/offhost-pull.log" "$T/state/offhost-pull.log" || unchanged 5 "cannot copy offhost-pull.log into the rig"
{ [ "$(PATH="$T/stub-bin:$PATH" command -v ssh)" = "$T/stub-bin/ssh" ] && [ "$("$T/stub-bin/ssh" 2>&1)" = 'AFLDB_SETTLE_STATUS OK' ] \
  && [ "$(grep -c . "$T/state/settle-check.log")" = 1 ] && cmp -s "$O/state/offhost-pull.log" "$T/state/offhost-pull.log"; } \
  || unchanged 5 "the rig is incomplete (stub ssh not first on PATH, seed line or pull-log copy wrong): no real ssh was run"
echo "PASS rig $T: stub ssh first on PATH, one seed line 3 h old, pull log copied"
{ cp -- "$NEW" "$STG" && chmod "$mode" "$STG"; } || unchanged 5 "cannot stage the replacement beside the installed file"
{ isreg "$STG" && [ "$(sha "$STG")" = "$NEW_SHA" ] && [ "$(meta "$STG")" = "$own $mode" ] && sync "$STG"; } \
  || unchanged 5 "the staged replacement does not verify (sha256 '$(sha "$STG")', owner and mode '$(meta "$STG")'; want $NEW_SHA, $own $mode)"
echo "PASS staged replacement sha = $NEW_SHA, owner $own, mode $mode"

echo "== step 3: backup the old kit as state/afldb-settle-check.sh.pre-387"
cp -p -- "$L" "$BT" || unchanged 6 "the backup copy failed (cp exit $?)"
{ isreg "$BT" && [ "$(sha "$BT")" = "$OLD_SHA" ]; } || unchanged 6 "the backup copy does not hash to the old kit (got '$(sha "$BT")': truncated or failed)"
sync "$BT" || unchanged 6 "the backup copy could not be synced"
ln -- "$BT" "$B" && MADE_B=1 || unchanged 6 "the backup could not be given its final name without overwriting"
rm -f -- "$BT"
{ isreg "$B" && [ "$(sha "$B")" = "$OLD_SHA" ] && [ "$(meta "$B")" = "$own $mode" ]; } || unchanged 6 "the completed backup does not verify (sha256 '$(sha "$B")')"
echo "PASS pre-387 copy = $OLD_SHA, owner $own, mode $mode"

echo "== step 4: replace by one rename"
inwin && unchanged 4 "the minute is now inside :15-:19"
{ [ "$(sha "$L")" = "$OLD_SHA" ] && [ "$(sha "$STG")" = "$NEW_SHA" ] && [ "$(sha "$B")" = "$OLD_SHA" ]; } || unchanged 3 "the installed file, the staged file or the backup changed since it was verified"
mv -T -- "$STG" "$L"; mrc=$?
if [ "$mrc" = 0 ] && isreg "$L" && [ "$(sha "$L")" = "$NEW_SHA" ] && [ "$(meta "$L")" = "$own $mode" ]; then
  echo "PASS installed sha = $NEW_SHA, owner $own, mode $mode"
else
  rollback "install verification failed (rename exit $mrc, installed sha256 '$(sha "$L")', owner and mode '$(meta "$L")')"
fi
sync "$O" 2>/dev/null || echo "NOTE the directory sync was not confirmed"
[ "$(crontab -l 2>/dev/null | sha256sum | cut -d' ' -f1)" = "$cron_before" ] || rollback "the crontab hash changed during the install"
echo "PASS crontab unchanged"

echo "== step 5: deliberate test through $O/alarm-email.sh (temp state $T, stub ssh; no production contact)"
PATH="$T/stub-bin:$PATH" AFLDB_OPS_STATE="$T/state" AFLDB_ALARM_CMD=$O/alarm-email.sh /bin/sh "$L"; rc=$?
echo "deliberate test exit $rc (want 1)"
echo "-- temp settle-catchup.log:"; cat "$T/state/settle-catchup.log" 2>/dev/null
echo "-- temp alarms.log:"; cat "$T/state/alarms.log" 2>/dev/null
{ [ "$rc" = 1 ] && grep -q 'hourly runs were missed' "$T/state/settle-catchup.log" 2>/dev/null; } \
  || rollback "the deliberate test exited $rc or recorded no gap finding (want exit 1: one alarm delivered)"
echo "PASS deliberate test: exit 1, gap finding recorded, alarm command returned success"
echo "== after: hashes (settle-check.log/offhost-pull.log may change only if a cron run fell in between)"
sha256sum "$L" "$O/state/settle-check.log" "$O/state/offhost-pull.log" "$O/state/alarms.log"; crontab -l 2>/dev/null | sha256sum
finish 0 "INSTALLED and tested. Owner: confirm the email 'AFLDB monitor gap detected ...' arrived; then $T is removed"
