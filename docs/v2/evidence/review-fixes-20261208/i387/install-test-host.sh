#!/bin/bash
# install-test-host.sh (8 Dec 2026): runs the ACTUAL owner-packet i387-install.sh (revision 2) against DISPOSABLE files on streamanator.
# Usage (by install-test-run.sh): bash install-test-host.sh <WS>   where <WS> holds i387-install.sh, install-gate.sh, new.sh, old.sh.
# Every scenario gets its own fixture directory <WS>/<name>/ops (a copy of the old kit, mode 700, synthetic logs the pinned gate
# accepts, a stub alarm-email.sh) and is run through the installer's rehearsal seam (I387_REHEARSAL_DIR). Faults are injected by
# PATH shims of cp, mv, date and crontab in <WS>/<name>/bin; the installer's bytes are never modified. A PATH `ssh` shim records
# any call that is not the installer's own stub. The real ~/afldb-ops and the real crontab are only hashed (before and after).
# REHEARSAL ONLY: nothing here installs anything, sends mail or contacts production.
set -u; export LC_ALL=C
WS=${1:?WS}; cd "$WS" || exit 2
[ "$(hostname)" = streamanator ] || { echo "STOP not streamanator"; exit 2; }
OLD_SHA=c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896
NEW_SHA=8e3afb35d384e21e74a10910b80dd8724cf61d88e72d16d2fdec3f83e8954c56
RO=/home/arm/afldb-ops
sha() { { sha256sum < "$1"; } 2>/dev/null | cut -d' ' -f1; }
real_hash() { sha256sum $RO/afldb-settle-check.sh $RO/state/settle-check.log $RO/state/offhost-pull.log $RO/state/alarms.log 2>&1; crontab -l | sha256sum; ls -la $RO/state | grep -c pre-387; }
NP=0; NF=0
chk() { if [ "$2" = "$3" ]; then NP=$((NP+1)); echo "  PASS $1 ($2)"; else NF=$((NF+1)); echo "  FAIL $1 (got '$2', want '$3')"; fi; }
has() { grep -qF -- "$2" "$1" && echo yes || echo no; }
iso() { date -u -d "@$1" +%Y-%m-%dT%H:%M:%SZ; }
echo "== install-test-host $(date -u +%FT%TZ) $(hostname) as $(id -un) WS=$WS bash $BASH_VERSION coreutils $(cp --version | head -n 1 | awk '{print $NF}')"
echo "installer sha256 $(sha i387-install.sh); gate $(sha install-gate.sh); new.sh $(sha new.sh); old.sh $(sha old.sh)"
[ "$(sha new.sh)" = "$NEW_SHA" ] && [ "$(sha old.sh)" = "$OLD_SHA" ] || { echo "STOP fixture bytes are not the pinned old kit and new script"; exit 2; }
real_hash > real-before.txt
n=$(date -u +%s); FROM=$(iso $((n-7200)))

mk() { # NAME ALARM_RC: a fresh fixture and shim directory
  SC=$WS/$1; F=$SC/ops; mkdir -p "$F/state" "$SC/bin"; : > "$F/.i387-rehearsal"
  cp old.sh "$F/afldb-settle-check.sh"; chmod 700 "$F/afldb-settle-check.sh"; cp old.sh "$SC/old.orig"
  local t r; t=$(iso $((n-3600))); r="$t-99999"
  { echo "$t START run=$r"; echo "$t VERIFIED run=$r dump=afldb_prod-20261209-022045.dump sha256=1111111111111111"; echo "$t END run=$r rc=0"; } > "$F/state/offhost-pull.log"
  echo "$(iso $((n-600))) rc=0 AFLDB_SETTLE_STATUS OK" > "$F/state/settle-check.log"; : > "$F/state/alarms.log"
  printf '#!/bin/sh\ncat >> %s/alarm.out\nexit %s\n' "$SC" "$2" > "$F/alarm-email.sh"; chmod 700 "$F/alarm-email.sh"
  printf '%s\n' '#!/bin/bash' '[ "${1:-}" = -l ] || exit 1' 'echo "# fixture crontab"' \
    'echo "${CRON_ALT:-17 * * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-settle-check.sh}"' > "$SC/bin/crontab"
  printf '%s\n' '#!/bin/bash' "echo \"ssh \$*\" >> $SC/real-ssh-called" 'exit 255' > "$SC/bin/ssh"
  # date shim: every minute read is fixed (default :30, so a run at a real :15-:19 is not refused by accident). FAKE_MIN sets it for
  # the gate and the installer; LOCAL_MIN_SEQ="a b" sets only the installer's own reads (`date +%M`), its 1st then its 2nd.
  printf '%s\n' '#!/bin/bash' 'if [ "$#" = 1 ] && [ "$1" = +%M ] && [ -n "${LOCAL_MIN_SEQ:-}" ]; then' \
    "  c=\$(( \$(cat $SC/min-count 2>/dev/null || echo 0) + 1 )); echo \$c > $SC/min-count; read -ra s <<< \"\$LOCAL_MIN_SEQ\"" \
    '  [ "$c" -le "${#s[@]}" ] && { echo "${s[$((c-1))]}"; exit 0; }; fi' \
    'for a in "$@"; do [ "$a" = +%M ] && { echo "${FAKE_MIN:-30}"; exit 0; }; done' 'exec /usr/bin/date "$@"' > "$SC/bin/date"
  printf '%s\n' '#!/bin/bash' 'src=${@: -2:1}; dest=${@: -1}' 'case "${FAULT_CP:-}:$dest" in' \
    '  bk-fail:*.pre-387.tmp.*) head -c 100 "$src" > "$dest"; echo "cp: write error: No space left on device (injected)" >&2; exit 1;;' \
    '  bk-trunc:*.pre-387.tmp.*) head -c 100 "$src" > "$dest"; exit 0;;' \
    '  stg-trunc:*.i387-new.*) head -c 100 "$src" > "$dest"; exit 0;;' \
    'esac' 'exec /usr/bin/cp "$@"' > "$SC/bin/cp"
  printf '%s\n' '#!/bin/bash' 'src=${@: -2:1}; dest=${@: -1}' 'case "${FAULT_MV:-}:$src" in' \
    '  corrupt*:*.i387-new.*) /usr/bin/mv "$@"; rc=$?; echo "garbage appended after the rename (injected)" >> "$dest"' \
    '    [ "$FAULT_MV" = corrupt+bk ] && head -c 100 "$dest" > "$(dirname "$dest")/state/afldb-settle-check.sh.pre-387"; exit $rc;;' \
    'esac' 'case "${FAULT_RB:-}:$src" in fail:*.i387-rb.*) echo "mv: cannot move (injected)" >&2; exit 1;; esac' 'exec /usr/bin/mv "$@"' > "$SC/bin/mv"
  chmod 755 "$SC/bin"/*
  PRE_SHA=$(sha "$F/afldb-settle-check.sh"); PRE_META=$(stat -c '%U:%G %a' "$F/afldb-settle-check.sh"); PRE_INO=$(stat -c %i "$F/afldb-settle-check.sh")
}
run() { # [VAR=VALUE ...]: the actual installer on the current fixture
  env "$@" PATH="$SC/bin:$PATH" I387_REHEARSAL_DIR="$F" I387_REHEARSAL_FROM="$FROM" bash "$WS/i387-install.sh" "${NEWF:-$WS/new.sh}" "$WS/install-gate.sh" > "$SC/out.txt" 2>&1; RC=$?
  POST_SHA=$(sha "$F/afldb-settle-check.sh"); POST_META=$(stat -c '%U:%G %a' "$F/afldb-settle-check.sh"); POST_INO=$(stat -c %i "$F/afldb-settle-check.sh")
  BK_SHA=$(sha "$F/state/afldb-settle-check.sh.pre-387"); LEFT=$(ls -A "$F" "$F/state" | grep -cE 'i387-(new|rb)|pre-387\.tmp')
  sed 's/^/    | /' "$SC/out.txt"
  echo "  RECORD exit=$RC installed-before=$PRE_SHA ($PRE_META inode $PRE_INO) installed-after=$POST_SHA ($POST_META inode $POST_INO) backup=${BK_SHA:-none} temp-files-left=$LEFT real-ssh-calls=$([ -e "$SC/real-ssh-called" ] && wc -l < "$SC/real-ssh-called" || echo 0)"
}
same_bytes() { cmp -s "$F/afldb-settle-check.sh" "$SC/old.orig" && echo identical || echo DIFFERENT; }
untouched() { # DESC WANT_EXIT: a STOP before the replacement
  chk "$1: exit" "$RC" "$2"; chk "$1: installed file is the exact old bytes" "$(same_bytes)" identical
  chk "$1: owner and mode unchanged" "$POST_META" "$PRE_META"; chk "$1: same inode (never replaced)" "$POST_INO" "$PRE_INO"
  chk "$1: no pre-387 copy left behind" "${BK_SHA:-none}" none; chk "$1: no temp file left" "$LEFT" 0
  chk "$1: reports the old kit installed" "$(has "$SC/out.txt" "is the OLD kit (pre-387), sha256 $OLD_SHA")" yes
  chk "$1: no real ssh" "$([ -e "$SC/real-ssh-called" ] && echo called || echo none)" none
}

echo "-- S1 successful install (a concurrent reader hashes the installed file throughout)"
mk s1 0
( while [ ! -e "$SC/stop" ]; do { sha256sum < "$F/afldb-settle-check.sh"; } 2>/dev/null || echo MISSING; done | cut -d' ' -f1 | sort | uniq -c > "$SC/readers.txt" ) & RP=$!
run; : > "$SC/stop"; wait "$RP"
echo "  concurrent reader saw:"; sed 's/^/    /' "$SC/readers.txt"
chk "S1 exit" "$RC" 0; chk "S1 installed = the reviewed new script" "$POST_SHA" "$NEW_SHA"; chk "S1 owner and mode preserved" "$POST_META" "$PRE_META"
chk "S1 replaced by rename (new inode)" "$([ "$POST_INO" != "$PRE_INO" ] && echo new || echo same)" new
chk "S1 backup = the old kit" "$BK_SHA" "$OLD_SHA"; chk "S1 backup is the exact old bytes" "$(cmp -s "$F/state/afldb-settle-check.sh.pre-387" "$SC/old.orig" && echo identical || echo DIFFERENT)" identical
chk "S1 backup owner and mode" "$(stat -c '%U:%G %a' "$F/state/afldb-settle-check.sh.pre-387")" "$PRE_META"; chk "S1 no temp file left" "$LEFT" 0
chk "S1 reader saw only the old or the new hash, never a partial or missing file" "$(awk '{print $2}' "$SC/readers.txt" | grep -cvE "^($OLD_SHA|$NEW_SHA)\$")" 0
chk "S1 reader saw both versions" "$(grep -c . "$SC/readers.txt")" 2
chk "S1 one alarm through the stub alarm command" "$(grep -c '^AFLDB monitor gap detected at ' "$SC/alarm.out")" 1
chk "S1 reports the new script installed" "$(has "$SC/out.txt" "is the NEW reviewed script, sha256 $NEW_SHA")" yes; chk "S1 no real ssh" "$([ -e "$SC/real-ssh-called" ] && echo called || echo none)" none

echo "-- S2 the backup copy FAILS (cp exits 1 leaving a partial file)"
mk s2 0; run FAULT_CP=bk-fail; untouched S2 6; chk "S2 says the backup copy failed" "$(has "$SC/out.txt" 'STOP the backup copy failed')" yes
echo "-- S3 the backup copy is silently TRUNCATED (cp exits 0)"
mk s3 0; run FAULT_CP=bk-trunc; untouched S3 6; chk "S3 says the copy does not hash to the old kit" "$(has "$SC/out.txt" 'does not hash to the old kit')" yes
echo "-- S4a a bad replacement: the uploaded file is not the reviewed script"
mk s4a 0; printf 'echo not the reviewed script\n' > "$SC/bad-new.sh"; NEWF=$SC/bad-new.sh run; unset NEWF
chk "S4a exit" "$RC" 2; chk "S4a installed file is the exact old bytes" "$(same_bytes)" identical; chk "S4a same inode" "$POST_INO" "$PRE_INO"; chk "S4a no backup made" "${BK_SHA:-none}" none
echo "-- S4b a bad replacement: the staged copy is truncated"
mk s4b 0; run FAULT_CP=stg-trunc; untouched S4b 5; chk "S4b says the staged replacement does not verify" "$(has "$SC/out.txt" 'the staged replacement does not verify')" yes
echo "-- S5 a failure AFTER the replacement (the installed file is corrupted right after the rename): rollback"
mk s5 0; run FAULT_MV=corrupt
chk "S5 exit" "$RC" 7; chk "S5 rollback restored the exact old bytes" "$(same_bytes)" identical; chk "S5 owner and mode" "$POST_META" "$PRE_META"
chk "S5 installed sha" "$POST_SHA" "$OLD_SHA"; chk "S5 backup kept = the old kit" "$BK_SHA" "$OLD_SHA"; chk "S5 no temp file left" "$LEFT" 0
chk "S5 says ROLLED BACK" "$(has "$SC/out.txt" 'RESULT ROLLED BACK (install verification failed')" yes; chk "S5 reports the old kit" "$(has "$SC/out.txt" "is the OLD kit (pre-387), sha256 $OLD_SHA")" yes
chk "S5 the deliberate test never ran" "$([ -e "$SC/alarm.out" ] && echo ran || echo no)" no
echo "-- S6 a failure AFTER the replacement (the deliberate test's alarm command fails): rollback"
mk s6 1; run
chk "S6 exit" "$RC" 7; chk "S6 rollback restored the exact old bytes" "$(same_bytes)" identical; chk "S6 owner and mode" "$POST_META" "$PRE_META"
chk "S6 backup kept = the old kit" "$BK_SHA" "$OLD_SHA"; chk "S6 says the deliberate test exited 4" "$(has "$SC/out.txt" 'the deliberate test exited 4')" yes
echo "-- S7 an UNSUCCESSFUL rollback (corrupted after the rename, and the rollback rename fails)"
mk s7 0; run FAULT_MV=corrupt FAULT_RB=fail
chk "S7 exit" "$RC" 9; chk "S7 says ROLLBACK FAILED" "$(has "$SC/out.txt" 'RESULT ROLLBACK FAILED')" yes
chk "S7 reports the installed file as unknown bytes with its real hash" "$(has "$SC/out.txt" "is UNKNOWN BYTES, sha256 $POST_SHA")" yes
chk "S7 the installed file really is neither version" "$([ "$POST_SHA" != "$OLD_SHA" ] && [ "$POST_SHA" != "$NEW_SHA" ] && echo neither || echo known)" neither
chk "S7 the verified backup is still the old kit" "$BK_SHA" "$OLD_SHA"; chk "S7 never says ROLLED BACK" "$(has "$SC/out.txt" 'RESULT ROLLED BACK')" no
echo "-- S8 the backup is damaged before the rollback needs it: not used"
mk s8 0; run FAULT_MV=corrupt+bk
chk "S8 exit" "$RC" 9; chk "S8 says ROLLBACK NOT ATTEMPTED" "$(has "$SC/out.txt" 'RESULT ROLLBACK NOT ATTEMPTED')" yes
chk "S8 the damaged backup was not copied over the installed file" "$([ "$POST_SHA" != "$BK_SHA" ] && echo not-copied || echo COPIED)" not-copied
chk "S8 says the backup is NOT the old kit" "$(has "$SC/out.txt" '(NOT the old kit)')" yes
echo "-- S9 the gate says NO-GO (a pre-387 copy already exists)"
mk s9 0; echo stale > "$F/state/afldb-settle-check.sh.pre-387"; run
chk "S9 exit" "$RC" 10; chk "S9 installed file is the exact old bytes" "$(same_bytes)" identical; chk "S9 same inode" "$POST_INO" "$PRE_INO"
chk "S9 the existing copy was not overwritten or removed" "$(cat "$F/state/afldb-settle-check.sh.pre-387")" stale
echo "-- S10 the minute is :17 (C-02): STOP, no copy left; the re-run at :30 then installs"
mk s10 0; run FAKE_MIN=17
chk "S10 the gate itself refuses at :17 (G6), exit" "$RC" 10; chk "S10 installed file is the exact old bytes" "$(same_bytes)" identical; chk "S10 no pre-387 copy left" "${BK_SHA:-none}" none
run; chk "S10 re-run exit" "$RC" 0; chk "S10 re-run installed the new script" "$POST_SHA" "$NEW_SHA"
echo "-- S10b the gate passes at :14, the installer's own first minute read is :15: STOP before the backup"
mk s10b 0; run "LOCAL_MIN_SEQ=15"; untouched S10b 4
echo "-- S10c the minute turns :15 AFTER the backup was made (the installer's second read): STOP, this run's copy removed, the re-run installs"
mk s10c 0; run "LOCAL_MIN_SEQ=14 15"; untouched S10c 4; chk "S10c says its own copy was removed" "$(has "$SC/out.txt" "removed this run's pre-387 copy")" yes
chk "S10c the backup had been made and verified first" "$(has "$SC/out.txt" "PASS pre-387 copy = $OLD_SHA")" yes
rm -f "$SC/min-count"; run; chk "S10c re-run exit (not blocked by gate G1)" "$RC" 0; chk "S10c re-run installed the new script" "$POST_SHA" "$NEW_SHA"
echo "-- S11 the crontab line is not the expected one (C-03)"
mk s11 0; run "CRON_ALT=17 * * * * /bin/sh /home/arm/afldb-ops/afldb-settle-check.sh"; untouched S11 3
echo "-- S12 the rig directory cannot be made (C-04): STOP before anything, no real ssh"
mk s12 0; mkdir "$F.tmp"; chmod 500 "$F.tmp"; run; chmod 700 "$F.tmp"; untouched S12 5
echo "-- S13 the installed file is not the old kit"
mk s13 0; echo '# drift' >> "$F/afldb-settle-check.sh"; cp "$F/afldb-settle-check.sh" "$SC/old.orig"; PRE_SHA=$(sha "$F/afldb-settle-check.sh"); run
chk "S13 exit (the gate's G1 refuses)" "$RC" 10; chk "S13 file untouched" "$(same_bytes)" identical; chk "S13 no backup" "${BK_SHA:-none}" none
echo "-- S14 the rehearsal seam refuses the live directory and a directory without the marker"
OUT=$(I387_REHEARSAL_DIR=$RO I387_REHEARSAL_FROM=$FROM bash "$WS/i387-install.sh" "$WS/new.sh" "$WS/install-gate.sh" 2>&1); chk "S14 live directory as the rehearsal target: exit" "$?" 2
mkdir -p "$WS/s14/ops"; OUT=$(I387_REHEARSAL_DIR=$WS/s14/ops I387_REHEARSAL_FROM=$FROM bash "$WS/i387-install.sh" "$WS/new.sh" "$WS/install-gate.sh" 2>&1); chk "S14 no marker: exit" "$?" 2

real_hash > real-after.txt
chk "the real ~/afldb-ops kit, logs, crontab and pre-387 count are unchanged" "$(cmp -s real-before.txt real-after.txt && echo same || echo DIFF)" same
echo "real kit sha256 now: $(sha $RO/afldb-settle-check.sh) (old kit = $OLD_SHA)"
echo "I387TEST RESULT $([ $NF = 0 ] && echo PASS || echo FAIL) ($NP passed, $NF failed)"
[ $NF = 0 ]
