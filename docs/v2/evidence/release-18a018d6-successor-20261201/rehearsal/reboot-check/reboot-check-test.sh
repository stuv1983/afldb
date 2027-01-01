#!/usr/bin/env bash
# reboot-check-test.sh (C8 r4, 24 Dec 2026, cycle c24b stream 351, B22): isolated simulation of r1-reboot-check.sh. LINUX (streamanator), as arm; no
# production, no sudo, no network; nothing outside a private temporary directory is written.
# Usage: bash reboot-check-test.sh <the r1-reboot-check.sh under test> <the RUNBOOK.md whose section 4c blocks are run, as printed, in section [1c]>
# Every probe is a PATH-first stub that prints a fixture file and exits with a fixture code; every file is under RB_ROOT. The clock is fixed at
# the DEV capture's (2026-12-24 18:07:25 AEDT) by a `date` stub that passes everything but `date +%s` to the real date. The base fixture "prod" is
# MODELLED on the 14 and 22 Nov 2026 production records (production was not contacted): stock timers, both holds installed. dev-20261224/ is REAL DEV output of 24 Dec.
# C8 r4 (review rev-351): stubs can also write to stderr with exit 0, permissions are real (chmod, as arm, never root), and section [7] runs the REAL
# apt-config, systemctl, busctl and pgrep into their genuine failures (a private apt configuration tree; a bus address that does not exist).
# C8 r5 (30 Dec 2026): section [4b], which confirmed the disclosed gaps of C8 r4, now requires the findings; section [4c] is new (/tmp and TMPDIR).
# Each case names the exact last line, the exit code and a line that must be printed. The script runs as the operator runs it: `bash -s -- <args> < script`.
set -uo pipefail; export LC_ALL=C
SUT=$(realpath "${1:?r1-reboot-check.sh}"); RBK=$(realpath "${2:?RUNBOOK.md}"); HERE=$(cd "$(dirname "$0")" && pwd); DEV=$HERE/dev-20261224
W=$(mktemp -d) || exit 2; trap 'chmod -R u+rwX "$W"; rm -rf "$W"' EXIT; [ "$(id -u)" != 0 ] || { echo "STOP: not as root (permissions would mean nothing)"; exit 2; }
NOW=1798096045; END=2026-12-24T22:00; NP=0; NF=0
h32() { printf "$1%.0s" $(seq 1 32); }
TOK=$(h32 a)-$(h32 b)-$(h32 c)
echo "== reboot-check-test $(date -u +%FT%TZ) $(hostname) $(bash --version | head -n 1); script sha256 $(sha256sum < "$SUT" | cut -c1-64); RUNBOOK sha256 $(sha256sum < "$RBK" | cut -c1-64)"

T_() { echo "{\"next\":$1,\"left\":0,\"last\":0,\"passed\":0,\"unit\":\"$2.timer\",\"activates\":$( [ "${3:-}" = null ] && echo null || echo "\"$2.service\"")}"; }
at() { echo "$(TZ=Australia/Melbourne date -d "$1" +%s)000000"; }
timers() { local IFS=,; echo "[$*]" > "$F/timers.json"; }
unit() { printf '%s\n' LoadState=loaded "ActiveState=${3:-inactive}" "ExecStart={ path=x ; argv[]=$2 ; ignore_errors=no }" > "$F/unit/$1.service"; }
inv() { printf '%s\n' LoadState=loaded "ActiveState=${3:-active}" ${2:+"InvocationID=$(h32 "$2")"} > "$F/unit/$1.service"; }
base() { # a fresh fixture: the state the RUNBOOK expects when the owner has rebooted in an owned window beforehand
  F=$W/f; [ ! -e "$F" ] || chmod -R u+rwX "$F"; rm -rf "$F"; mkdir -p "$F"/{unit,bin,root/{run,tmp,boot,etc/{cron.{d,hourly,daily,weekly,monthly},needrestart/conf.d,kernel/postinst.d},proc/{1,sys/kernel/random}}}
  echo systemd > "$F/root/proc/1/comm"; printf '#!/bin/sh\n# this comment says upgrade and reboot\ntest -x /usr/sbin/logrotate && /usr/sbin/logrotate /etc/logrotate.conf\n' > "$F/root/etc/cron.daily/logrotate"
  echo afldb-prod > "$F/hostname"; echo '(st) "" 18446744073709551615' > "$F/busctl"; echo 6.8.0-150-generic > "$F/uname"
  touch "$F/root/boot/vmlinuz-6.8.0-137-generic" "$F/root/boot/vmlinuz-6.8.0-150-generic" "$F/root/etc/kernel/postinst.d/unattended-upgrades"; chmod +x "$F/root/etc/kernel/postinst.d/unattended-upgrades"
  printf '%s\n' 'APT::Architecture "amd64";' 'APT::Periodic::Unattended-Upgrade "1";' 'Unattended-Upgrade::Package-Blacklist "";' 'Unattended-Upgrade::Package-Blacklist:: "postgresql-16";' \
    'Unattended-Upgrade::Package-Blacklist:: "postgresql-client-16";' 'Unattended-Upgrade::Package-Blacklist:: "postgresql-common";' 'Unattended-Upgrade::Package-Blacklist:: "postgresql-client-common";' > "$F/apt"
  printf '%s\n' '# hold' '$nrconf{override_rc}->{qr(^afldb\.service$)} = 0;' '$nrconf{override_rc}->{qr(^postgresql(@.+)?\.service$)} = 0;' > "$F/root/etc/needrestart/conf.d/50-afldb-hold.conf"
  cp "$DEV/crontab.txt" "$F/root/etc/crontab"; echo '30 3 * * 0 root test -e /run/systemd/system || /usr/lib/x86_64-linux-gnu/e2fsprogs/e2scrub_all_cron' > "$F/root/etc/cron.d/e2scrub_all"
  echo aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa > "$F/root/proc/sys/kernel/random/boot_id"; inv afldb b; inv postgresql@16-main c
  unit apt-daily '/usr/lib/apt/apt.systemd.daily update'; unit apt-daily-upgrade '/usr/lib/apt/apt.systemd.daily install'; unit logrotate '/usr/sbin/logrotate /etc/logrotate.conf'
  unit ua-timer '/usr/bin/python3 /usr/lib/ubuntu-advantage/timer.py'; unit afldb-settle-afl-api '/home/arm/projects/afldb/deploy/afldb-settle-afl-api.sh'; unit update-notifier-motd '/usr/lib/ubuntu-release-upgrader/release-upgrade-motd'
  TU=$(T_ "$(at '2026-12-25 06:41')" apt-daily-upgrade); TD=$(T_ "$(at '2026-12-24 19:10')" apt-daily); TL=$(T_ "$(at '2026-12-25 00:00')" logrotate)
  TS=$(T_ "$(at '2026-12-25 05:03')" afldb-settle-afl-api); TM=$(T_ "$(at '2026-12-24 20:00')" update-notifier-motd); TN=$(T_ null ua-timer)
  # due in every sitting on production (records of 14 Nov, 15 Nov and 7 Dec 2026); production's installed droplet-agent files were not read: its unit is the public source's
  unit sysstat-collect '/usr/lib/sysstat/sa1 1 1'; unit afldb-isr-prune '/bin/bash /home/arm/afldb-ops-prod/afldb-isr-prune.sh'; unit fwupd-refresh '/usr/bin/fwupdmgr refresh'
  unit droplet-agent-update '/bin/bash /opt/digitalocean/droplet-agent/scripts/update.sh'
  TC=$(T_ "$(at '2026-12-24 19:20')" sysstat-collect); TI=$(T_ "$(at '2026-12-24 19:22')" afldb-isr-prune); TF=$(T_ "$(at '2026-12-24 19:49')" fwupd-refresh); TA=$(T_ "$(at '2026-12-24 20:02')" droplet-agent-update)
  timers "$TC" "$TI" "$TF" "$TA" "$TD" "$TM" "$TL" "$TS" "$TU" "$TN"; : > "$F/pgrep"
}
stubs() {
  local b=$F/bin c
  printf '#!/bin/bash\ncat %q/hostname\n' "$F" > "$b/hostname"
  printf '#!/bin/bash\n[ ! -e %q/uname.err ] || cat %q/uname.err >&2; cat %q/uname\n' "$F" "$F" "$F" > "$b/uname"
  printf '#!/bin/bash\n[ "$*" = +%%s ] && { echo %s; exit 0; }\nexec /usr/bin/date "$@"\n' "$NOW" > "$b/date"
  for c in busctl apt-config; do printf '#!/bin/bash\n[ ! -e %q/%s.err ] || cat %q/%s.err >&2\ncat %q/%s; exit $(cat %q/%s.rc 2>/dev/null || echo 0)\n' "$F" "$c" "$F" "$c" "$F" "${c/apt-config/apt}" "$F" "$c" > "$b/$c"; done
  cat > "$b/systemctl" <<S
#!/bin/bash
F=$F
[ ! -e "\$F/\$1.err" ] || cat "\$F/\$1.err" >&2
case "\$1" in
  list-timers) cat "\$F/timers.json"; exit \$(cat "\$F/timers.rc" 2>/dev/null || echo 0);;
  show) case "\$*" in
      *) if [ -f "\$F/unit/\$2" ]; then U=\$2; while [ \$# -gt 0 ]; do [ "\$1" = -p ] && grep "^\$2=" "\$F/unit/\$U"; shift; done; else printf 'LoadState=not-found\nActiveState=inactive\n'; fi; exit \$(cat "\$F/show.rc" 2>/dev/null || echo 0);; esac;;
  *) echo "FORBIDDEN systemctl \$*" >> "\$F/forbidden"; exit 1;;
esac
S
  printf '#!/bin/bash\n[ ! -e %q/pgrep.err ] || cat %q/pgrep.err >&2\n[ -e %q/pgrep.rc ] && exit $(cat %q/pgrep.rc)\ngrep -qxF -- "$3" %q/pgrep && exit 0; exit 1\n' "$F" "$F" "$F" "$F" "$F" > "$b/pgrep"
  for c in apt apt-get dpkg shutdown reboot needrestart sudo unattended-upgrade; do printf '#!/bin/bash\necho "FORBIDDEN %s $*" >> %q/forbidden\n' "$c" "$F" > "$b/$c"; done
  local x; for x in ${REAL:-}; do case $x in   # the real tool, driven into a real failure
      apt-config) printf '#!/bin/bash\nAPT_CONFIG=%q exec /usr/bin/apt-config "$@"\n' "$W/apt.conf" > "$b/$x";;
      systemctl|busctl) printf '#!/bin/bash\nDBUS_SYSTEM_BUS_ADDRESS=unix:path=/nonexistent exec /usr/bin/%s "$@"\n' "$x" > "$b/$x";;
      show-name) sed -i 's#^case "$1" in#[ "$1" != show ] || [ "$2" != afldb.service ] || exec /usr/bin/systemctl show "bad name.service" "${@:3}"\n&#' "$b/systemctl";;
      pgrep) printf '#!/bin/bash\nexec /usr/bin/pgrep -Z "$@"\n' > "$b/$x";; esac; done
  chmod +x "$b"/*
}
run() { stubs; local x; for x in ${NOBIN:-}; do printf '#!/bin/bash\nexit 127\n' > "$F/bin/$x"; chmod +x "$F/bin/$x"; done
  B0=$(cd "$F" && find . -type f 2>/dev/null | sort | xargs -d '\n' sha256sum 2>&1 | sha256sum)
  OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" ${XTRA:+"$XTRA"} bash --noprofile --norc -s -- "$@" < "$SUT" 2>&1); RC=$?
  B1=$(cd "$F" && find . -type f 2>/dev/null | sort | xargs -d '\n' sha256sum 2>&1 | sha256sum); }
chk() { # NAME RC LAST-LINE(regex) MUST-PRINT(fixed) [ARGS]
  local n=$1 rc=$2 last=$3 must=$4 l; shift 4; [ $# -gt 0 ] || set -- start "$END"
  run "$@"; l=$(tail -n 1 <<< "$OUT")
  if [ "$RC" = "$rc" ] && [[ $l =~ ^$last$ ]] && grep -qF -- "$must" <<< "$OUT" && [ "$B0" = "$B1" ] && [ ! -e "$F/forbidden" ]; then NP=$((NP+1)); echo "RBT PASS $n: exit $RC, '$l'"
  else NF=$((NF+1)); echo "RBT FAIL $n: exit $RC (want $rc), last '$l' (want $last), must print '$must'"; sed 's/^/    | /' <<< "$OUT"; cat "$F/forbidden" 2>/dev/null; fi
}
P='FIXTURE REBOOT RESULT PASS'; S='FIXTURE REBOOT RESULT STOP: [0-9]+ item\(s\), and [0-9]+ for decision'; S1='FIXTURE REBOOT RESULT STOP: 1 item\(s\), and 0 for decision'; D1='FIXTURE REBOOT RESULT DECISION: 1 item\(s\)'

echo "[1] PASS"
base; chk 'clean host, start' 0 "$P" 'PASS no timer known to reboot, upgrade or restart is due before'
base; chk 'clean host, promote, same token' 0 "$P" 'PASS no reboot, and no restart of afldb or PostgreSQL, since row 0r' promote "$END" "$TOK"
base; echo 'Unattended-Upgrade::Automatic-Reboot "false";' >> "$F/apt"; chk 'Automatic-Reboot "false"' 0 "$P" 'Automatic-Reboot is "false"'
base; printf '@reboot root /usr/local/bin/x\n# 0 3 * * * root reboot\n' > "$F/root/etc/cron.d/x"; chk 'cron: an @reboot entry in an unrecorded file is for the owner, not a STOP' 3 "$D1" 'has cron jobs and is not a recorded production cron file'
base; echo '(st) "" 0' > "$F/busctl"; chk 'older systemd form of nothing scheduled' 0 "$P" 'logind has no shutdown'

echo "[1b] production's own timers (round 2, R2-M1): the 22 of 7 Dec 2026, moved 17 days; droplet-agent-update.timer active, installing, or paused (owner decision OD-16: option A, pause it, 24 Dec 2026)"
prod22() { base; local x u; local l=("$TC" "$TI" "$TF"); [ "$1" = null ] || l+=("$(T_ "$1" droplet-agent-update)")
  while read -r u x; do case $u in logrotate|afldb-settle-afl-api|update-notifier-motd|apt-daily|apt-daily-upgrade|ua-timer) ;; *) unit "$u" "/stock/$u";; esac
    if [ "$x" = - ]; then l+=("$(T_ null "$u")"); else l+=("$(T_ "$(at "2026-12-$x")" "$u")"); fi; done <<'L'
dpkg-db-backup 25 00:00
logrotate 25 00:00
sysstat-summary 25 00:07
man-db 25 00:42
motd-news 25 00:48
afldb-backup 25 02:23
update-notifier-motd 25 04:32
afldb-settle-afl-api 25 05:02
apt-daily 25 05:10
apt-daily-upgrade 25 06:46
update-notifier-download 25 13:44
systemd-tmpfiles-clean 25 13:56
afldb-backup-verify 26 03:32
e2scrub_all 30 03:10
fstrim 31 00:12
apport-autoreport -
snapd.snap-repair -
ua-timer -
L
  [ "$1" != null ] || l+=("$(T_ null droplet-agent-update)"); timers "${l[@]}"; }
O='restart anything?): sysstat-collect.timer afldb-isr-prune.timer fwupd-refresh.timer'
prod22 "$(at '2026-12-24 20:02')"; chk 'the 22 timers of 7 Dec: the script passes and names the droplet agent for the operator' 0 "$P" "$O droplet-agent-update.timer"
prod22 "$(at '2026-12-24 20:02')"; echo apt-get > "$F/pgrep"; chk 'the droplet agent is installing now' 1 "$S1" 'a package manager is running now (pgrep -x apt-get)'
prod22 null; chk 'the droplet agent timer is paused' 0 "$P" "$O"
if ! grep -q droplet <<< "$OUT"; then NP=$((NP+1)); echo "RBT PASS a paused droplet agent timer is not named"; else NF=$((NF+1)); echo "RBT FAIL a paused droplet agent timer is still named"; fi

echo "[1c] OD-16 option A: the RUNBOOK 4c blocks as printed, against a systemctl stand-in that keeps the timer's state (no real unit is touched)"
blk() { tr -d '\r' < "$RBK" | awk -v m="# BLOCK $1 [ADM-ROOT]" 'index($0,m)==1{f=1} f&&/^```$/{exit} f{print}'; }
ok() { NP=$((NP+1)); echo "RBT PASS $1"; }; no() { NF=$((NF+1)); echo "RBT FAIL $1"; }
OD=$W/od; mkdir -p "$OD/bin"; printf '#!/bin/bash\nexec "$@"\n' > "$OD/bin/sudo"
cat > "$OD/bin/systemctl" <<S
#!/bin/bash
D=$OD; echo "\$*" >> "\$D/log"
[ ! -e "\$D/broken" ] || { echo "Failed to connect to bus" >&2; exit 1; }
case "\$*" in
  "is-active droplet-agent-update.timer") cat "\$D/t";; "is-active droplet-agent-update.service") cat "\$D/s";; "is-enabled droplet-agent-update.timer") cat "\$D/e";;
  "show -p NextElapseUSecRealtime --value droplet-agent-update.timer") cat "\$D/n";;
  "show -p ExecMainStartTimestamp --value droplet-agent-update.service") echo "Thu 2026-12-24 19:02:10 AEDT";;
  "stop droplet-agent-update.timer") [ -e "\$D/stopfails" ] && exit 1; echo inactive > "\$D/t"; : > "\$D/n";;
  "start droplet-agent-update.timer") [ -e "\$D/startfails" ] && exit 1; echo active > "\$D/t"; echo "Thu 2026-12-24 23:04:10 AEDT" > "\$D/n"; [ ! -e "\$D/missed" ] || echo activating > "\$D/s";;
  *) echo "\$*" >> "\$D/forbidden"; exit 1;;
esac
S
chmod +x "$OD"/bin/*
odset() { rm -f "$OD"/{log,forbidden,broken,stopfails,startfails,missed}; echo "$1" > "$OD/t"; echo "$2" > "$OD/s"; echo "$3" > "$OD/e"; echo "$4" > "$OD/n"; }
od() { blk "od16-$1" | env -i PATH="$OD/bin:/usr/bin:/bin" bash --noprofile --norc -s 2>&1; }
st() { local o; o=$(od state); if [[ $o =~ ^$2$ ]]; then ok "$1: '$o'"; else no "$1: '$o' (want $2)"; fi; }
NXT='Thu 2026-12-24 20:02:10 AEDT'; RUNN='OD16 RUNNING next=Thu 2026-12-24 [0-9:]+ AEDT ran=Thu 2026-12-24 19:02:10 AEDT'; FAI='OD16 FAILED next=Thu 2026-12-24 [0-9:]+ AEDT ran=Thu 2026-12-24 19:02:10 AEDT'; PAU='OD16 PAUSED \(stopped, still enabled; the update is not running\)'; WAI='OD16 WAIT the update is running now \(timer (active|inactive)\): do not kill it; repeat this block'
[ -n "$(blk od16-state)" ] && [ "$(blk od16-pause | sed 1d)" = 'sudo systemctl stop droplet-agent-update.timer' ] && [ "$(blk od16-restart | sed 1d)" = 'sudo systemctl start droplet-agent-update.timer' ] \
  && ok 'the RUNBOOK prints the three blocks; pause and restart are one command each, on this one timer' || no 'the three RUNBOOK blocks'
odset active inactive enabled "$NXT"; st 'before the pause' "$RUNN"
od pause; st 'after the pause' "$PAU"
prod22 null; chk 'row 0r with the timer paused' 0 "$P" "$O"; grep -q droplet <<< "$OUT" && no 'row 0r still names the paused timer' || ok 'row 0r does not name the paused timer'
prod22 null; chk 'row 7r with the timer paused' 0 "$P" 'PASS no reboot, and no restart of afldb or PostgreSQL, since row 0r' promote "$END" "$TOK"
st 'FORGOTTEN RESTART: the closing check still shows it as paused, not running' "$PAU"
prod22 null; chk 'FORGOTTEN RESTART: r1-reboot-check.sh alone does not report it (known limit, RUNBOOK 4c)' 0 "$P" "$O"
od restart; st 'after the restart: active, with a next run' "$RUNN"
odset active activating enabled "$NXT"; od pause; st 'paused while the update was running: wait' "$WAI"
echo inactive > "$OD/s"; st 'the update finished by itself' "$PAU"
[ ! -e "$OD/forbidden" ] && ! grep -qE 'kill|(stop|restart) .*\.service|disable|mask' "$OD/log" && ok 'an update that installs nothing: the running update was never stopped, killed, disabled or masked' || no 'an unexpected systemctl call'
touch "$OD/missed"; od restart; st 'the missed check runs at once on restart: wait' "$WAI"; echo inactive > "$OD/s"; st 'then running' "$RUNN"
odset active activating enabled "$NXT"; od pause; st 'R4-M1: paused while an update is installing: wait' "$WAI"
echo active > "$OD/t"; echo inactive > "$OD/s"; echo 'Thu 2026-12-24 21:07:31 AEDT' > "$OD/n"; st 'R4-M1: the install script started the timer again: WAIT, then RUNNING, never PAUSED' "$RUNN"
od pause; st 'R4-M1: the second pause holds' "$PAU"
[ "$(grep -c '^stop droplet-agent-update.timer$' "$OD/log")" = 2 ] && [ ! -e "$OD/forbidden" ] && ok 'R4-M1: two pauses, and nothing else was changed' || no 'R4-M1: calls'
odset active inactive enabled "$NXT"; touch "$OD/stopfails"; od pause; st 'the stop failed: still running, not paused' "$RUNN"
od pause; st 'R4-M1: still running after the second pause (RUNBOOK 4c step 3: STOP, no third pause)' "$RUNN"
tr -d '\r' < "$RBK" | grep -qF 'after that second pause: STOP. Do not pause a third time.' && ok 'R4-M1: the RUNBOOK prints that limit' || no 'R4-M1: the RUNBOOK does not print the limit'
rbk() { tr -d '\r' < "$RBK" | tr '\n' ' ' | tr -s ' ' | grep -qF -- "$1"; }   # the RUNBOOK's words, whatever the line wrapping
rbk 'two pauses at most in each run of steps 1 to 3, and **steps 1 to 3 may be run again once in a sitting, for any reason**' && ok 'R5-L1: the RUNBOOK prints how the limits combine' || no 'R5-L1: the RUNBOOK does not print how the limits combine'
rbk 'An update that was running at the pause is not a known cause here:' && ! rbk 'or an update that was running at the pause and installed' && ok 'R5-L2: at rows 0r and 7r an update running at the pause is not a known cause' || no 'R5-L2: the RUNBOOK still offers that cause'
rbk 'at or before row 8, with nothing promoted | as soon as' && rbk 'after row 8 promoted, or at rows 9 to 15, where the owner keeps' && ok 'R5-L3: a STOP at row 8 is in the table, promoted or not' || no 'R5-L3: a STOP at row 8 is in no table row'
odset inactive failed enabled ''; od restart; st 'R4-L2: closing after a failed update: the timer has a next run, the update failed (C8 r9)' "$FAI"
echo inactive > "$OD/s"; st 'R4-L2: the second look, after a good hourly run' "$RUNN"
odset inactive inactive enabled ''; od restart; st 'R4-L4: restarted, the missed check still delayed' "$RUNN"; echo activating > "$OD/s"; st 'R4-L4: it starts after RUNNING was printed' "$WAI"
odset inactive inactive enabled ''; touch "$OD/startfails"; od restart; st 'the restart failed: still paused, not running' "$PAU"
odset active inactive enabled "$NXT"; st 'a reboot during the pause (stopped, still enabled): it is running again' "$RUNN"
prod22 "$(at '2026-12-24 20:02')"; chk 'the same: a repeated row 0r names it' 0 "$P" "$O droplet-agent-update.timer"
prod22 "$(at '2026-12-24 22:45')"; chk 'running again, but next due after the horizon: row 7r does not name it' 0 "$P" "$O" promote "$END" "$TOK"
grep -q droplet <<< "$OUT" && no 'it was named' || ok 'so od16-state before row 7r is what shows it'
odset active inactive enabled ''; st 'active without a next run' 'OD16 STOP the timer is active but has no next run'
odset inactive inactive disabled ''; st 'disabled' 'OD16 STOP timer=inactive service=inactive enabled=disabled'
odset inactive inactive masked ''; st 'masked' 'OD16 STOP timer=inactive service=inactive enabled=masked'
odset inactive inactive not-found ''; st 'not installed' 'OD16 STOP timer=inactive service=inactive enabled=not-found'
odset active failed enabled "$NXT"; st 'its last update failed, before the pause' "$FAI"
odset active failed enabled ''; st 'C8 r9: its last update failed and there is no next run' 'OD16 STOP the last update failed and the timer has no next run'
odset active inactive enabled "$NXT"; touch "$OD/broken"; o=$(od state); [[ $o == 'OD16 STOP timer=Failed to connect to bus'* ]] && ok 'systemctl does not answer: OD16 STOP' || no "systemctl does not answer: '$o'"

echo "[2] STOP: found"
base; echo "(st) \"reboot\" $(at '2026-12-25 03:00')" > "$F/busctl"; chk 'reboot scheduled after the horizon still stops' 1 "$S1" "logind has a 'reboot' scheduled at 2026-12-25 03:00 AEDT"
base; echo "(st) \"dry-poweroff\" $(at '2026-12-24 21:00')" > "$F/busctl"; chk 'any other scheduled mode' 1 "$S1" "logind has a 'dry-poweroff'"
base; TU=$(T_ "$(at '2026-12-24 22:29')" apt-daily-upgrade); timers "$TD" "$TU"; chk 'apt-daily-upgrade inside the 30 min margin' 1 "$S1" 'apt-daily-upgrade.timer is due 2026-12-24 22:29 AEDT'
base; TU=$(T_ "$(at '2026-12-24 22:31')" apt-daily-upgrade); timers "$TD" "$TU"; chk 'apt-daily-upgrade just past the margin' 0 "$P" 'the next unattended upgrade is 2026-12-24 22:31 AEDT'
base; touch "$F/root/run/reboot-required"; echo 'Unattended-Upgrade::Automatic-Reboot "true";' >> "$F/apt"; chk 'reboot pending and Automatic-Reboot on' 1 "$S" 'the host will reboot itself'
base; touch "$F/root/run/reboot-required"; unit weekly-maint '/bin/sh -c "/sbin/reboot"'; timers "$TU" "$(T_ "$(at '2026-12-27 03:00')" weekly-maint)"; chk 'reboot pending and a reboot timer (found by what it runs) days away' 1 "$S" 'weekly-maint.timer (reboot) is active'
base; unit x-reboot /bin/x; timers "$TU" "$(T_ "$(at '2026-12-24 21:00')" x-reboot)"; chk 'a reboot timer in the window, nothing pending' 1 "$S1" 'x-reboot.timer (reboot) is due'
base; unit nightly '/usr/bin/apt-get -y dist-upgrade'; timers "$TU" "$(T_ "$(at '2026-12-24 21:00')" nightly)"; chk 'an upgrade timer in the window (found by what it runs)' 1 "$S1" 'nightly.timer (upgrade) is due'
base; unit bounce '/usr/bin/systemctl try-restart afldb.service'; timers "$TU" "$(T_ "$(at '2026-12-24 21:00')" bounce)"; chk 'a restart timer in the window' 1 "$S1" 'bounce.timer (upgrade) is due'
base; unit apt-daily-upgrade x activating; chk 'apt-daily-upgrade.service running' 1 "$S1" 'apt-daily-upgrade.service is running now (activating)'
for p in apt apt-get dpkg '(^|/)(unattended-upgrade( |$)|apt\.systemd\.daily)'; do base; echo "$p" > "$F/pgrep"; chk "process running: $p" 1 "$S1" 'a package manager is running now'; done
base; echo bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb > "$F/root/proc/sys/kernel/random/boot_id"; chk 'promote: the host rebooted since 0r' 1 "$S1" 'the host rebooted, or afldb or PostgreSQL restarted' promote "$END" "$TOK"
base; inv afldb d; chk 'promote: afldb restarted since 0r' 1 "$S1" 'the host rebooted, or afldb or PostgreSQL restarted' promote "$END" "$TOK"
base; inv postgresql@16-main d; chk 'promote: PostgreSQL restarted since 0r' 1 "$S1" 'the host rebooted, or afldb or PostgreSQL restarted' promote "$END" "$TOK"

E=$W/f/root/etc
base; echo '30 21 * * * root /sbin/shutdown -r now' > "$E/cron.d/y"; chk 'cron reboot at 21:30, inside the window (M-2)' 1 "$S1" 'cron.d/y holds a reboot, upgrade or restart line'
base; echo '0 4 * * 0 root /sbin/shutdown -r now' > "$E/cron.d/y"; chk 'cron reboot on Sunday: its time is not evaluated, so STOP' 1 "$S1" 'its time is not evaluated'
base; echo '30 21 * * * root /sbin/reboot' >> "$E/crontab"; chk '/etc/crontab reboot line' 1 "$S1" 'etc/crontab holds a reboot'
base; echo '1 5 cron.daily /sbin/halt' > "$E/anacrontab"; chk 'anacrontab halt line' 1 "$S1" 'etc/anacrontab holds a reboot'
for d in hourly daily weekly monthly; do base; printf '#!/bin/sh\n/sbin/reboot\n' > "$E/cron.$d/z"; chk "cron.$d script that reboots (L-2)" 1 "$S1" "cron.$d/z holds a reboot"; done
base; unit nightly-reboot /sbin/reboot activating; timers "$TU" "$(T_ null nightly-reboot)"; chk 'a reboot unit running now, so its timer has no next run (L-3)' 1 "$S1" 'nightly-reboot.service (reboot) is running now (activating)'
base; unit nightly '/usr/bin/apt-get -y dist-upgrade' activating; timers "$TU" "$(T_ "$(at '2026-12-25 03:00')" nightly)"; chk 'an upgrade unit running now, next run after the horizon' 1 "$S1" 'nightly.service (upgrade) is running now'
base; unit nightly-reboot /sbin/reboot; timers "$TU" "$(T_ null nightly-reboot)"; chk 'a reboot timer that is off and not running never fires' 0 "$P" 'PASS no timer known'
base; unit weekly /usr/local/sbin/weekly.sh; timers "$TU" "$(T_ "$(at '2026-12-24 21:00')" weekly)"; chk 'a due timer under a neutral name is listed for the operator (L-4)' 3 "$D1" 'could what it runs reboot, upgrade or restart anything?): weekly.timer'

base; printf '#!/bin/sh\necho "checking for a new release to upgrade to"\n' > "$E/cron.weekly/motd"; chk 'a harmless script that only contains the word still stops (R2-L1)' 1 "$S1" 'cron.weekly/motd holds a reboot, upgrade or restart line'

echo "[3] STOP: unknown (a missing file, unit or tool is never a PASS)"
base; rm -r "$F/root/run"; chk '/run missing' 1 "$S1" 'UNKNOWN reboot-required'
base; rm -r "$F/root/run"; echo 'Unattended-Upgrade::Automatic-Reboot "true";' >> "$F/apt"; chk '/run missing and Automatic-Reboot on: unknown is treated as pending' 1 "$S" 'the host will reboot itself'
base; mkdir -p "$F/root/run/systemd/shutdown"; touch "$F/root/run/systemd/shutdown/scheduled"; chk 'logind says none but the schedule file exists' 1 "$S1" 'UNKNOWN scheduled shutdown: logind answers none but'
base; echo 1 > "$F/busctl.rc"; chk 'busctl fails' 1 "$S1" 'UNKNOWN scheduled shutdown: busctl exit 1'
base; NOBIN=busctl chk 'busctl missing' 1 "$S1" 'UNKNOWN scheduled shutdown: busctl exit 127'
base; : > "$F/busctl"; chk 'busctl empty answer' 1 "$S1" 'UNKNOWN scheduled shutdown: unexpected answer'
base; : > "$F/apt"; chk 'apt-config empty, exit 0' 1 "$S1" 'UNKNOWN apt configuration'
base; NOBIN=apt-config chk 'apt-config missing' 1 "$S1" 'UNKNOWN apt configuration: apt-config dump exit 127'
base; echo 'Unattended-Upgrade::Automatic-Reboot "maybe";' >> "$F/apt"; chk 'Automatic-Reboot unknown value' 1 "$S1" "with value 'maybe'"
base; printf 'Unattended-Upgrade::Automatic-Reboot "false";\nUnattended-Upgrade::Automatic-Reboot "true";\n' >> "$F/apt"; chk 'Automatic-Reboot twice' 1 "$S1" 'Automatic-Reboot has 2 line(s)'
base; rm -r "$F/root/etc/needrestart"; chk 'needrestart directory missing' 1 "$S1" 'UNKNOWN needrestart'
base; chmod 0 "$F/root/etc/needrestart/conf.d/50-afldb-hold.conf"; chk 'needrestart file unreadable' 1 "$S1" '50-afldb-hold.conf is not readable'
base; rm "$F/unit/apt-daily-upgrade.service"; chk 'apt-daily-upgrade.service not found' 1 "$S1" 'UNKNOWN apt-daily-upgrade.service: systemctl show exit 0'
base; echo 1 > "$F/show.rc"; chk 'systemctl show fails' 1 "$S" 'UNKNOWN apt-daily.service: systemctl show exit 1'
base; echo 2 > "$F/pgrep.rc"; chk 'pgrep error' 1 "$S" 'UNKNOWN pgrep -x apt: exit 2'
base; NOBIN=pgrep chk 'pgrep missing' 1 "$S" 'UNKNOWN pgrep -x apt: exit 127'
base; NOBIN=systemctl chk 'systemctl missing' 1 "$S" 'UNKNOWN timers: systemctl list-timers exit 127'
base; echo '[]' > "$F/timers.json"; chk 'empty timer list' 1 "$S1" 'UNKNOWN timers'
base; : > "$F/timers.json"; chk 'no timer output' 1 "$S1" 'UNKNOWN timers'
base; echo 1 > "$F/timers.rc"; chk 'list-timers fails' 1 "$S1" 'UNKNOWN timers: systemctl list-timers exit 1'
base; timers "$TD" "$TL"; chk 'apt-daily-upgrade.timer not listed' 1 "$S1" 'UNKNOWN apt-daily-upgrade.timer is not listed'
base; timers "$TD" "$(T_ null apt-daily-upgrade)"; chk 'apt-daily-upgrade.timer has no next run' 1 "$S1" 'UNKNOWN apt-daily-upgrade.timer has no next run'
base; timers "$TU" "$(T_ 18446744073709551615 apt-daily-upgrade)"; chk 'apt-daily-upgrade.timer at infinity' 1 "$S1" 'UNKNOWN apt-daily-upgrade.timer has no next run'
base; timers "$TU" '{"left":1}'; chk 'an unreadable timer entry' 1 "$S1" 'UNKNOWN timers: cannot read the entry'
base; timers "$TU" "$(T_ "$(at '2026-12-24 21:00')" mystery)"; chk 'a due timer whose unit is not found' 1 "$S1" 'UNKNOWN mystery.timer is due'
base; timers "$TU" "$(T_ "$(at '2026-12-24 21:00')" mystery null)"; chk 'a due timer that names no unit' 1 "$S1" 'what it runs cannot be read'
base; rm "$F/root/etc/crontab"; chk '/etc/crontab missing' 1 "$S1" 'UNKNOWN system cron'
base; : > "$F/uname"; chk 'uname empty' 1 "$S1" "UNKNOWN kernel: uname -r answers ''"
base; rm "$F"/root/boot/*; chk 'no kernel image listed' 1 "$S1" 'UNKNOWN kernel: no '
base; rm "$F/root/proc/sys/kernel/random/boot_id"; chk 'boot id unreadable' 1 "$S1" 'UNKNOWN boot id'
base; inv afldb ''; chk 'afldb has no invocation' 1 "$S1" 'UNKNOWN afldb.service: no InvocationID'

echo "[3b] STOP: unknown although the tool exits 0, or the shell would skip it silently (review M-1, L-1 and the same class elsewhere)"
W1='Warning: something could not be read'
base; echo "$W1" > "$F/apt-config.err"; chk 'apt-config: full dump, exit 0, a warning' 1 "$S1" "exit 0, stderr '$W1"
base; echo "$W1" > "$F/busctl.err"; chk 'busctl: good answer, exit 0, a warning' 1 "$S1" 'UNKNOWN scheduled shutdown: busctl exit 0, stderr'
base; echo "$W1" > "$F/list-timers.err"; chk 'list-timers: good list, exit 0, a warning' 1 "$S1" 'UNKNOWN timers: systemctl list-timers exit 0, stderr'
base; echo "$W1" > "$F/show.err"; chk 'systemctl show: good answers, exit 0, a warning' 1 "$S" 'UNKNOWN apt-daily.service: systemctl show exit 0, stderr'
base; echo "$W1" > "$F/pgrep.err"; chk 'pgrep: no match with a warning' 1 "$S" 'UNKNOWN pgrep -x apt: exit 1, stderr'
base; echo "$W1" > "$F/uname.err"; chk 'uname: good answer with a warning' 1 "$S1" 'UNKNOWN kernel: uname -r answers'
base; rm "$F/root/proc/1/comm"; chk 'processes of root hidden from arm' 1 "$S1" 'pgrep cannot see root'
base; chmod 0 "$F/root/proc/1"; chk '/proc/1 not searchable (hidepid)' 1 "$S1" 'pgrep cannot see root'
base; chmod 444 "$F/root/run"; chk '/run readable but not searchable' 1 "$S1" 'root/run is not a searchable directory'
base; mkdir -p "$F/root/run/systemd/shutdown"; touch "$F/root/run/systemd/shutdown/scheduled"; chmod 444 "$F/root/run/systemd/shutdown"; chk 'shutdown schedule directory not searchable' 1 "$S1" 'shutdown is not searchable'
base; chmod 444 "$E/kernel/postinst.d"; chk 'kernel hook directory not searchable' 1 "$S1" 'postinst.d is not a searchable directory'
for m in 444 311 0; do base; echo '30 21 * * * root /sbin/reboot' > "$E/cron.d/y"; chmod $m "$E/cron.d"; chk "cron.d mode $m (L-1)" 1 "$S1" 'cron.d is not a readable, searchable directory'; done
base; ln -s /nonexistent "$E/cron.d/dangling"; chk 'cron.d dangling link (L-1)' 1 "$S1" 'cron.d/dangling is not a readable file'
base; mkdir "$E/cron.d/sub"; chk 'cron.d entry that is not a file' 1 "$S1" 'cron.d/sub is not a readable file'
base; echo x > "$E/cron.d/y"; chmod 0 "$E/cron.d/y"; chk 'cron.d file unreadable' 1 "$S1" 'cron.d/y is not a readable file'
base; chmod 0 "$E/cron.hourly"; chk 'cron.hourly unreadable' 1 "$S1" 'cron.hourly is not a readable, searchable directory'
base; printf '#!/bin/sh\n/sbin/reboot\n' > "$E/cron.daily/z"; chmod 0 "$E/cron.daily/z"; chk 'cron.daily script unreadable' 1 "$S1" 'cron.daily/z is not a readable file'
base; printf 'a\0b\n1 1 * * * root /sbin/reboot\n' > "$E/cron.d/y"; chk 'a NUL byte does not hide a cron line' 1 "$S1" 'cron.d/y'
base; rmdir "$E"/cron.{hourly,weekly,monthly}; chk 'an absent cron.hourly is not a finding' 0 "$P" 'cron.hourly to cron.monthly hold no'
for m in 444 311; do base; chmod $m "$E/needrestart/conf.d"; chk "needrestart directory mode $m" 1 "$S1" 'conf.d is not a readable, searchable directory'; done
base; ln -s /nonexistent "$E/needrestart/conf.d/90-x.conf"; chk 'needrestart dangling link' 1 "$S1" '90-x.conf is not readable, or not a file'
base; chmod 311 "$F/root/boot"; chk '/boot not listable' 1 "$S1" 'UNKNOWN kernel: no '
base; inv mystery '' active; mv "$F/unit/mystery.service" "$F/unit/mystery.timer"; timers "$TU" "$(T_ null mystery null)"; chk 'an active timer with no next run that names no unit' 1 "$S1" 'mystery.timer has no next run and the state'
base; ln -s vmlinuz-6.8.0-151-generic "$F/root/boot/vmlinuz-6.8.0-151-generic"; chk 'a kernel image that cannot be followed' 1 "$S1" 'points at nothing readable'
base; inv afldb b inactive; chk 'afldb stopped: systemd still answers its last InvocationID' 1 "$S1" 'UNKNOWN afldb.service: not active' promote "$END" "$TOK"
base; inv postgresql@16-main c failed; chk 'PostgreSQL failed, InvocationID kept' 1 "$S1" 'UNKNOWN postgresql@16-main.service: not active'
base; rm "$F/unit/afldb-settle-afl-api.service"; unit 'a\x2db' /bin/x; timers "$TU" "$(T_ "$(at '2026-12-24 21:00')" 'a\\x2db')"; chk 'an escaped unit name is asked for by its real name' 3 "$D1" 'PASS no timer known'
for t in grep sed sort tail head tr cut; do base; NOBIN=$t chk "$t missing" 1 "$S1" 'UNKNOWN text tools:'; done

echo "[4] DECISION"
base; echo linux-image-6.8.0-151-generic > "$F/root/run/reboot-required.pkgs"; touch "$F/root/run/reboot-required"; chk 'reboot pending, nothing will take it' 3 "$D1" 'packages: linux-image-6.8.0-151-generic'
base; touch "$F/root/boot/vmlinuz-6.8.0-151-generic"; chk 'newer kernel installed' 3 "$D1" 'kernel 6.8.0-150-generic is running and 6.8.0-151-generic is installed'
base; touch "$F/root/boot/vmlinuz-6.8.0-99-generic" "$F/root/boot/vmlinuz-6.11.0-9-lowlatency"; chk 'numeric order, and another flavour is ignored' 0 "$P" 'is the newest installed'
base; echo 6.8.0-151-generic > "$F/uname"; chk 'running newer than installed' 3 "$D1" 'is newer than every installed one'
base; echo 'Unattended-Upgrade::Automatic-Reboot "true";' >> "$F/apt"; chk 'Automatic-Reboot on, nothing pending' 3 "$D1" 'reboots the host by itself'
base; sed -i '/postgresql-16/d' "$F/apt"; chk 'PostgreSQL blacklist gone' 3 "$D1" 'not held out of unattended upgrades: postgresql-16 '
base; rm "$F/root/etc/needrestart/conf.d/50-afldb-hold.conf"; chk 'needrestart hold gone' 3 "$D1" 'hold missing for: afldb postgresql'
base; sed -i 's/^\$nr/# $nr/' "$F/root/etc/needrestart/conf.d/50-afldb-hold.conf"; chk 'needrestart hold commented out' 3 "$D1" 'hold missing for: afldb postgresql'
base; unit x-reboot /bin/x; timers "$TU" "$(T_ "$(at '2026-12-25 03:00')" x-reboot)"; chk 'a reboot timer after the horizon, nothing pending' 3 "$D1" 'is not a stock production timer'
base; unit x '/bin/x'; rm "$F/unit/x.service"; timers "$TU" "$(T_ "$(at '2026-12-25 03:00')" x)"; chk 'a timer after the horizon whose unit cannot be read' 3 "$D1" 'x.timer: what it runs cannot be read'
base; echo '$nrconf{override_rc}->{qr(^afldb\.service$)} = 1;' > "$F/root/etc/needrestart/conf.d/90-x.conf"; chk 'a later needrestart file undoes the hold (I-1)' 3 "$D1" 'hold missing for: afldb '
base; rm "$F/root/etc/kernel/postinst.d/unattended-upgrades"; chk 'nothing writes reboot-required' 3 "$D1" 'its absence proves nothing'

echo "[4b] the gaps of C8 r4, closed in C8 r5"
CR='RECORD cron files with jobs (read each on the host: could what it runs reboot, upgrade or restart anything?):'
base; chk 'cron files with jobs are named; the fixture has three' 0 "$P" "$CR crontab cron.d/e2scrub_all cron.daily/logrotate"
base; printf '#!/bin/sh\n/opt/x/scripts/update.sh\n' > "$E/cron.daily/do-agent"; chk 'a neutrally named cron job is listed (not judged)' 3 "$D1" ' cron.daily/do-agent cron.daily/logrotate'
base; printf '# only a comment\nPATH=/bin\n\n' > "$E/cron.d/empty"; chk 'a file without a job is not listed' 0 "$P" "$CR crontab cron.d/e2scrub_all cron.daily/logrotate"
for c in 'pg_ctlcluster 16 main restart' 'pg_ctlcluster 16 main stop' 'service afldb restart' '/usr/sbin/service postgresql stop' 'init 6' '/sbin/init 0' 'telinit 6' '/etc/init.d/postgresql restart' 'invoke-rc.d postgresql restart' '/usr/sbin/invoke-rc.d afldb stop' 'pg_ctl -D /x restart' '/usr/lib/postgresql/16/bin/pg_ctl stop -D /x'; do
  base; echo "30 21 * * * root $c" > "$E/cron.d/y"; chk "cron: $c" 1 "$S1" 'cron.d/y holds a reboot, upgrade or restart line'
  base; unit neutral "$c"; timers "$TU" "$(T_ "$(at '2026-12-24 21:00')" neutral)"; chk "timer: $c" 1 "$S1" 'neutral.timer'; done
for c in 'service --status-all' 'service afldb status' 'pg_ctlcluster 16 main status' 'init 60' '/opt/x/my-service restart-log'; do base; echo "30 21 * * * root $c" > "$E/cron.d/y"; chk "cron, no restart: $c, in an unrecorded file: for the owner" 3 "$D1" 'has cron jobs and is not a recorded production cron file'; done
base; unit neutral /opt/x/run.sh activating; timers "$TU" "$(T_ "$(at '2026-12-25 03:00')" neutral)"; chk 'a neutral unit running now, next run after the horizon' 3 "$D1" 'RECORD timer units running now (read each, as above): neutral.service(activating)'
base; unit neutral /opt/x/run.sh active; timers "$TU" "$(T_ null neutral)"; chk 'a neutral unit running now, no next run' 3 "$D1" 'as above): neutral.service(active)'
base; chk 'nothing running' 0 "$P" 'RECORD timer units running now (read each, as above): none'

echo "[4d] C8 r6: Astra's review part 1, A07 and A08"
base; timers "$TU" "$(T_ null gone)"; chk 'A07: no next run, names a unit that is not found (LoadState=not-found, inactive)' 1 "$S1" 'UNKNOWN gone.timer has no next run and what it runs is not a loaded unit'
for l in masked error bad-setting not-found ''; do base; unit gone /bin/x; sed -i "s/^LoadState=.*/LoadState=$l/" "$F/unit/gone.service"; timers "$TU" "$(T_ null gone)"; chk "A07: no next run, LoadState='$l'" 1 "$S1" 'UNKNOWN gone.timer has no next run'; done
base; unit gone /bin/x maintenance; timers "$TU" "$(T_ null gone)"; chk 'A07: no next run, a state nobody defined' 1 "$S" 'UNKNOWN gone.timer has no next run'
base; unit there /bin/x; timers "$TU" "$(T_ null there)"; chk 'A07 control: no next run, a loaded and inactive unit' 0 "$P" 'PASS no timer known'
base; timers "$TU" "$(T_ null nofile null)"; chk 'A07: names no unit, inactive: for the owner' 3 "$D1" 'names no unit and is inactive'
base; unit droplet-agent-update '/bin/bash /opt/digitalocean/droplet-agent/scripts/update.sh' activating; chk 'A08: the droplet agent is updating now' 3 "$D1" 'droplet-agent-update.service is running now (activating)'
base; unit sysstat-collect '/usr/lib/sysstat/sa1 1 1' activating; chk 'A08 control: a recorded timer unit is running now' 0 "$P" 'as above): sysstat-collect.service(activating)'
base; echo "30 21 * * * root sysstat x" > "$E/cron.d/sysstat"; chk 'A08 control: a recorded cron file' 0 "$P" ' cron.d/sysstat'
base; chk 'the owner is asked for exit codes' 0 "$P" "sudo atq; echo rc="

echo "[4c] /tmp and TMPDIR (rows 10 and R run release.mjs from there; it does nothing, with exit 0, behind a symbolic link)"
base; chk 'a plain directory' 0 "$P" 'PASS temporary files:'
base; rmdir "$F/root/tmp"; mkdir "$F/root/elsewhere"; ln -s elsewhere "$F/root/tmp"; chk '/tmp is a link' 1 "$S1" '(a link)'
base; rmdir "$F/root/tmp"; chk '/tmp is missing' 1 "$S1" 'temporary files'
base; chmod 555 "$F/root/tmp"; chk '/tmp is not writable' 1 "$S1" 'is not a directory arm can write'
base; XTRA=TMPDIR=/var/tmp chk 'TMPDIR is set' 1 "$S1" "TMPDIR is set to '/var/tmp'"
base; NOBIN=readlink chk 'readlink missing' 1 "$S1" 'UNKNOWN temporary files'
base; rmdir "$F/root/tmp"; ln -s /nonexistent "$F/root/tmp"; chk 'promote: /tmp changed into a link since row 0r' 1 "$S1" 'temporary files' promote "$END" "$TOK"

echo "[5] usage and identity: exit 2, nothing read"
for a in '' start "start 2026-12-24" "start 2026-02-30T22:00" "start 2026-12-24T18:00" "start 2026-12-25T18:08" "promote $END" "promote $END abc" "survey $END" "start $END extra"; do base; stubs; : > "$F/bin/busctl"
  OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- $a < "$SUT" 2>&1); RC=$?
  if [ $RC = 2 ] && grep -q '^STOP .*nothing was read' <<< "$OUT" && ! grep -q 'RESULT' <<< "$OUT"; then NP=$((NP+1)); echo "RBT PASS usage [$a]: exit 2"; else NF=$((NF+1)); echo "RBT FAIL usage [$a]: $RC $OUT"; fi; done
base; echo streamanator > "$F/hostname"; stubs; OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- start "$END" < "$SUT" 2>&1); RC=$?
if [ $RC = 2 ] && [ "$OUT" = 'STOP not afldb-prod as arm: refused' ]; then NP=$((NP+1)); echo "RBT PASS wrong host: exit 2"; else NF=$((NF+1)); echo "RBT FAIL wrong host: $RC $OUT"; fi
base; stubs; printf '#!/bin/sh\necho root\n' > "$F/bin/id"; chmod +x "$F/bin/id"; OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- start "$END" < "$SUT" 2>&1); RC=$?
if [ $RC = 2 ] && [ "$OUT" = 'STOP not afldb-prod as arm: refused' ]; then NP=$((NP+1)); echo "RBT PASS wrong user: exit 2"; else NF=$((NF+1)); echo "RBT FAIL wrong user: $RC $OUT"; fi
n=$(wc -l < "$SUT"); bad=0; for k in 45 65 90 150 200 250 270 $((n - 1)); do OUT=$(base; stubs; head -n $k "$SUT" | env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- start "$END" 2>&1); grep -q 'RESULT' <<< "$OUT" && bad=1; done
if [ $bad = 0 ]; then NP=$((NP+1)); echo "RBT PASS a script cut short in transit (8 lengths) prints no RESULT line"; else NF=$((NF+1)); echo "RBT FAIL a truncated script printed a RESULT line"; fi

echo "[6] real DEV output (24 Dec 2026 capture)"
dev() { base; cp "$DEV/timers.json" "$F/timers.json"; cp "$DEV/busctl.txt" "$F/busctl"; cp "$DEV/apt-config.txt" "$F/apt"; cp "$DEV/uname.txt" "$F/uname"; cp "$DEV/crontab.txt" "$F/root/etc/crontab"
  rm "$F"/root/boot/* "$F"/root/etc/needrestart/conf.d/*; while read -r x; do touch "$F/root$x"; done < "$DEV/boot.txt"
  local u; for u in $(grep -o '"activates":"[^"]*"' "$DEV/timers.json" | cut -d'"' -f4); do unit "${u%.service}" '(not captured)'; done
  awk -v d="$F/unit/" '/^## /{f=d $2; printf "" > f; next}{print >> f}' "$DEV/units.txt"; }
dev; chk 'DEV as captured, 22:00 end' 3 'FIXTURE REBOOT RESULT DECISION: [0-9]+ item\(s\)' 'apt-auto-reboot-if-required.timer (reboot) is not a stock production timer; next 2026-12-25 03:00 AEDT'
dev; chk 'DEV as captured, window past 03:00' 1 "$S" 'apt-auto-reboot-if-required.timer (reboot) is due 2026-12-25 03:00 AEDT' start 2026-12-25T04:00
dev; touch "$F/root/run/reboot-required"; echo "(st) \"reboot\" $(at '2026-12-25 03:00')" > "$F/busctl"; chk 'DEV as it stood on 23 Dec after 06:53 (pending and scheduled; rebuilt from the c24 record)' 1 "$S" "logind has a 'reboot' scheduled at 2026-12-25 03:00 AEDT"

echo "[7] the real tools' own failures"
A=$W/parts; printf 'Dir::Etc::parts "%s";\n' "$A" > "$W/apt.conf"; export REAL
apt_() { [ ! -e "$A" ] || chmod -R u+rwX "$A"; rm -rf "$A"; base; mkdir "$A"; grep -v '^APT::Architecture' "$F/apt" > "$A/50u"; echo 'Unattended-Upgrade::Automatic-Reboot "true";' > "$A/60local"; REAL=apt-config; }
apt_; rm "$A/60local"; chk 'real apt-config, nothing set' 0 "$P" 'Automatic-Reboot is not set'
apt_; chk 'real apt-config, readable drop-in' 3 "$D1" 'reboots the host by itself'
apt_; touch "$F/root/run/reboot-required"; chk 'the same, reboot pending' 1 "$S" 'the host will reboot itself'
apt_; chmod 0 "$A/60local"; chk 'real apt-config, drop-in mode 000 (M-1)' 1 "$S1" 'W: Unable to read'
apt_; chmod 0 "$A/60local"; touch "$F/root/run/reboot-required"; chk 'the same, reboot pending (M-1)' 1 "$S" 'W: Unable to read'
for m in 0 444 311; do apt_; chmod $m "$A"; chk "real apt-config, directory mode $m" 1 "$S1" 'W: Unable to read'; done
apt_; rm -r "$A"; chk 'real apt-config, directory missing' 1 "$S1" 'W: Unable to read'
apt_; ln -sf /nonexistent "$A/60local"; chk 'real apt-config, dangling link' 1 "$S1" 'N: Ignoring'
apt_; echo 'Unattended-Upgrade::Automatic-Reboot "true"' > "$A/60local"; chk 'real apt-config, syntax error' 1 "$S1" 'E: Syntax error'
base; REAL=busctl chk 'real busctl without a bus' 1 "$S1" 'busctl exit 1, stderr'
base; REAL=systemctl chk 'real systemctl without a bus' 1 "$S" 'UNKNOWN timers: systemctl list-timers exit 1, stderr'
base; REAL=show-name chk 'real systemctl show, exit 0 with a message on stderr' 1 "$S1" 'UNKNOWN afldb.service: not active, or systemctl show exit 0, stderr'
base; REAL=pgrep chk 'real pgrep, usage error' 1 "$S" 'UNKNOWN pgrep -x apt: exit 2, stderr'
REAL=

echo "REBOOT CHECK TEST RESULT $([ $NF = 0 ] && echo PASS || echo FAIL): $NP passed, $NF failed"
[ $NF = 0 ]
