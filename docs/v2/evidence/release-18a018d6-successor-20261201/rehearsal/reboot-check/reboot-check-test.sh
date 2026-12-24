#!/usr/bin/env bash
# reboot-check-test.sh (C8 r3, 24 Dec 2026, cycle c24b stream 351, B22): isolated simulation of r1-reboot-check.sh. LINUX (streamanator), as arm; no
# production, no sudo, no network; nothing outside a private temporary directory is written.
# Usage: bash reboot-check-test.sh <the r1-reboot-check.sh under test>
# Every probe is a PATH-first stub that prints a fixture file and exits with a fixture code; every file is under RB_ROOT. The clock is fixed at
# the DEV capture's (2026-12-24 18:07:25 AEDT) by a `date` stub that passes everything but `date +%s` to the real date. The base fixture "prod" is
# MODELLED on the 14 and 22 Nov 2026 production records (production was not contacted): stock timers, both holds installed. dev-20261224/ is REAL DEV output of 24 Dec.
# Each case names the exact last line, the exit code and a line that must be printed. The script runs as the operator runs it: `bash -s -- <args> < script`.
set -uo pipefail; export LC_ALL=C
SUT=$(realpath "${1:?r1-reboot-check.sh}"); HERE=$(cd "$(dirname "$0")" && pwd); DEV=$HERE/dev-20261224
W=$(mktemp -d) || exit 2; trap 'rm -rf "$W"' EXIT
NOW=1798096045; END=2026-12-24T22:00; NP=0; NF=0
h32() { printf "$1%.0s" $(seq 1 32); }
TOK=$(h32 a)-$(h32 b)-$(h32 c)
echo "== reboot-check-test $(date -u +%FT%TZ) $(hostname) $(bash --version | head -n 1); script sha256 $(sha256sum < "$SUT" | cut -c1-64)"

T_() { echo "{\"next\":$1,\"left\":0,\"last\":0,\"passed\":0,\"unit\":\"$2.timer\",\"activates\":$( [ "${3:-}" = null ] && echo null || echo "\"$2.service\"")}"; }
at() { echo "$(TZ=Australia/Melbourne date -d "$1" +%s)000000"; }
timers() { local IFS=,; echo "[$*]" > "$F/timers.json"; }
unit() { printf '%s\n' LoadState=loaded "ActiveState=${3:-inactive}" "ExecStart={ path=x ; argv[]=$2 ; ignore_errors=no }" > "$F/unit/$1.service"; }
base() { # a fresh fixture: the state the RUNBOOK expects when the owner has rebooted in an owned window beforehand
  F=$W/f; rm -rf "$F"; mkdir -p "$F"/{unit,bin,root/{run,boot,etc/{cron.d,needrestart/conf.d,kernel/postinst.d},proc/sys/kernel/random}}
  echo afldb-prod > "$F/hostname"; echo '(st) "" 18446744073709551615' > "$F/busctl"; echo 6.8.0-150-generic > "$F/uname"
  touch "$F/root/boot/vmlinuz-6.8.0-137-generic" "$F/root/boot/vmlinuz-6.8.0-150-generic" "$F/root/etc/kernel/postinst.d/unattended-upgrades"
  printf '%s\n' 'APT::Architecture "amd64";' 'APT::Periodic::Unattended-Upgrade "1";' 'Unattended-Upgrade::Package-Blacklist "";' 'Unattended-Upgrade::Package-Blacklist:: "postgresql-16";' \
    'Unattended-Upgrade::Package-Blacklist:: "postgresql-client-16";' 'Unattended-Upgrade::Package-Blacklist:: "postgresql-common";' 'Unattended-Upgrade::Package-Blacklist:: "postgresql-client-common";' > "$F/apt"
  printf '%s\n' '# hold' '$nrconf{override_rc}->{qr(^afldb\.service$)} = 0;' '$nrconf{override_rc}->{qr(^postgresql(@.+)?\.service$)} = 0;' > "$F/root/etc/needrestart/conf.d/50-afldb-hold.conf"
  cp "$DEV/crontab.txt" "$F/root/etc/crontab"; echo '30 3 * * 0 root test -e /run/systemd/system || /usr/lib/x86_64-linux-gnu/e2fsprogs/e2scrub_all_cron' > "$F/root/etc/cron.d/e2scrub_all"
  echo aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa > "$F/root/proc/sys/kernel/random/boot_id"; h32 b > "$F/inv-afldb.service"; h32 c > "$F/inv-postgresql@16-main.service"
  unit apt-daily '/usr/lib/apt/apt.systemd.daily update'; unit apt-daily-upgrade '/usr/lib/apt/apt.systemd.daily install'; unit logrotate '/usr/sbin/logrotate /etc/logrotate.conf'
  unit afldb-settle-afl-api '/home/arm/projects/afldb/deploy/afldb-settle-afl-api.sh'; unit update-notifier-motd '/usr/lib/ubuntu-release-upgrader/release-upgrade-motd'
  TU=$(T_ "$(at '2026-12-25 06:41')" apt-daily-upgrade); TD=$(T_ "$(at '2026-12-24 19:10')" apt-daily); TL=$(T_ "$(at '2026-12-25 00:00')" logrotate)
  TS=$(T_ "$(at '2026-12-25 05:03')" afldb-settle-afl-api); TM=$(T_ "$(at '2026-12-24 20:00')" update-notifier-motd); TN=$(T_ null ua-timer)
  timers "$TD" "$TM" "$TL" "$TS" "$TU" "$TN"; : > "$F/pgrep"
}
stubs() {
  local b=$F/bin c
  printf '#!/bin/bash\ncat %q/hostname\n' "$F" > "$b/hostname"
  printf '#!/bin/bash\ncat %q/uname\n' "$F" > "$b/uname"
  printf '#!/bin/bash\n[ "$*" = +%%s ] && { echo %s; exit 0; }\nexec /usr/bin/date "$@"\n' "$NOW" > "$b/date"
  for c in busctl apt-config; do printf '#!/bin/bash\ncat %q/%s; exit $(cat %q/%s.rc 2>/dev/null || echo 0)\n' "$F" "${c/apt-config/apt}" "$F" "$c" > "$b/$c"; done
  cat > "$b/systemctl" <<S
#!/bin/bash
F=$F
case "\$1" in
  list-timers) cat "\$F/timers.json"; exit \$(cat "\$F/timers.rc" 2>/dev/null || echo 0);;
  show) case "\$*" in
      *InvocationID*) cat "\$F/inv-\$2" 2>/dev/null; exit 0;;
      *) if [ -f "\$F/unit/\$2" ]; then U=\$2; while [ \$# -gt 0 ]; do [ "\$1" = -p ] && grep "^\$2=" "\$F/unit/\$U"; shift; done; else printf 'LoadState=not-found\nActiveState=inactive\n'; fi; exit \$(cat "\$F/show.rc" 2>/dev/null || echo 0);; esac;;
  *) echo "FORBIDDEN systemctl \$*" >> "\$F/forbidden"; exit 1;;
esac
S
  printf '#!/bin/bash\n[ -e %q/pgrep.rc ] && exit $(cat %q/pgrep.rc)\ngrep -qxF -- "$3" %q/pgrep && exit 0; exit 1\n' "$F" "$F" "$F" > "$b/pgrep"
  for c in apt apt-get dpkg shutdown reboot needrestart sudo unattended-upgrade; do printf '#!/bin/bash\necho "FORBIDDEN %s $*" >> %q/forbidden\n' "$c" "$F" > "$b/$c"; done
  chmod +x "$b"/*
}
run() { stubs; local x; for x in ${NOBIN:-}; do printf '#!/bin/bash\nexit 127\n' > "$F/bin/$x"; done
  B0=$(cd "$F" && find . -type f | sort | xargs -d '\n' sha256sum | sha256sum)
  OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash --noprofile --norc -s -- "$@" < "$SUT" 2>&1); RC=$?
  B1=$(cd "$F" && find . -type f | sort | xargs -d '\n' sha256sum | sha256sum); }
chk() { # NAME RC LAST-LINE(regex) MUST-PRINT(fixed) [ARGS]
  local n=$1 rc=$2 last=$3 must=$4 l; shift 4; [ $# -gt 0 ] || set -- start "$END"
  run "$@"; l=$(tail -n 1 <<< "$OUT")
  if [ "$RC" = "$rc" ] && [[ $l =~ ^$last$ ]] && grep -qF -- "$must" <<< "$OUT" && [ "$B0" = "$B1" ] && [ ! -e "$F/forbidden" ]; then NP=$((NP+1)); echo "RBT PASS $n: exit $RC, '$l'"
  else NF=$((NF+1)); echo "RBT FAIL $n: exit $RC (want $rc), last '$l' (want $last), must print '$must'"; sed 's/^/    | /' <<< "$OUT"; cat "$F/forbidden" 2>/dev/null; fi
}
P='FIXTURE REBOOT RESULT PASS'; S='FIXTURE REBOOT RESULT STOP: [0-9]+ item\(s\), and [0-9]+ for decision'; S1='FIXTURE REBOOT RESULT STOP: 1 item\(s\), and 0 for decision'; D1='FIXTURE REBOOT RESULT DECISION: 1 item\(s\)'

echo "[1] PASS"
base; chk 'clean host, start' 0 "$P" 'PASS no reboot, upgrade or restart timer is due before'
base; chk 'clean host, promote, same token' 0 "$P" 'PASS no reboot, and no restart of afldb or PostgreSQL, since row 0r' promote "$END" "$TOK"
base; echo 'Unattended-Upgrade::Automatic-Reboot "false";' >> "$F/apt"; chk 'Automatic-Reboot "false"' 0 "$P" 'Automatic-Reboot is "false"'
base; printf '@reboot root /usr/local/bin/x\n# 0 3 * * * root reboot\n' > "$F/root/etc/cron.d/x"; chk 'cron: an @reboot entry and a comment are not findings' 0 "$P" 'hold no reboot, upgrade or restart line'
base; echo '(st) "" 0' > "$F/busctl"; chk 'older systemd form of nothing scheduled' 0 "$P" 'logind has no shutdown'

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
base; h32 d > "$F/inv-afldb.service"; chk 'promote: afldb restarted since 0r' 1 "$S1" 'the host rebooted, or afldb or PostgreSQL restarted' promote "$END" "$TOK"
base; h32 d > "$F/inv-postgresql@16-main.service"; chk 'promote: PostgreSQL restarted since 0r' 1 "$S1" 'the host rebooted, or afldb or PostgreSQL restarted' promote "$END" "$TOK"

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
base; chmod 0 "$F/root/etc/needrestart/conf.d/50-afldb-hold.conf"; stubs; OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- start "$END" < "$SUT" 2>&1); RC=$?; chmod 644 "$F/root/etc/needrestart/conf.d/50-afldb-hold.conf"
if [ $RC = 1 ] && grep -q '^UNKNOWN needrestart: .*50-afldb-hold.conf is not readable' <<< "$OUT"; then NP=$((NP+1)); echo "RBT PASS needrestart file unreadable: exit 1"; else NF=$((NF+1)); echo "RBT FAIL needrestart file unreadable: $RC $OUT"; fi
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
base; rm "$F/inv-afldb.service"; chk 'afldb has no invocation' 1 "$S1" 'UNKNOWN afldb.service: no InvocationID'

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
base; echo '0 4 * * 0 root /sbin/shutdown -r now' > "$F/root/etc/cron.d/y"; chk 'cron reboot line' 3 "$D1" 'holds a reboot, upgrade or restart line'
base; rm "$F/root/etc/kernel/postinst.d/unattended-upgrades"; chk 'nothing writes reboot-required' 3 "$D1" 'its absence proves nothing'

echo "[5] usage and identity: exit 2, nothing read"
for a in '' start "start 2026-12-24" "start 2026-02-30T22:00" "start 2026-12-24T18:00" "start 2026-12-25T18:08" "promote $END" "promote $END abc" "survey $END" "start $END extra"; do base; stubs; : > "$F/bin/busctl"
  OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- $a < "$SUT" 2>&1); RC=$?
  if [ $RC = 2 ] && grep -q '^STOP .*nothing was read' <<< "$OUT" && ! grep -q 'RESULT' <<< "$OUT"; then NP=$((NP+1)); echo "RBT PASS usage [$a]: exit 2"; else NF=$((NF+1)); echo "RBT FAIL usage [$a]: $RC $OUT"; fi; done
base; echo streamanator > "$F/hostname"; stubs; OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- start "$END" < "$SUT" 2>&1); RC=$?
if [ $RC = 2 ] && [ "$OUT" = 'STOP not afldb-prod as arm: refused' ]; then NP=$((NP+1)); echo "RBT PASS wrong host: exit 2"; else NF=$((NF+1)); echo "RBT FAIL wrong host: $RC $OUT"; fi
base; stubs; printf '#!/bin/sh\necho root\n' > "$F/bin/id"; chmod +x "$F/bin/id"; OUT=$(env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- start "$END" < "$SUT" 2>&1); RC=$?
if [ $RC = 2 ] && [ "$OUT" = 'STOP not afldb-prod as arm: refused' ]; then NP=$((NP+1)); echo "RBT PASS wrong user: exit 2"; else NF=$((NF+1)); echo "RBT FAIL wrong user: $RC $OUT"; fi
n=$(wc -l < "$SUT"); bad=0; for k in 40 90 150 200 $((n - 1)); do OUT=$(base; stubs; head -n $k "$SUT" | env -i HOME="$W" PATH="$F/bin:/usr/bin:/bin" RB_ROOT="$F/root" bash -s -- start "$END" 2>&1); grep -q 'RESULT' <<< "$OUT" && bad=1; done
if [ $bad = 0 ]; then NP=$((NP+1)); echo "RBT PASS a script cut short in transit (5 lengths) prints no RESULT line"; else NF=$((NF+1)); echo "RBT FAIL a truncated script printed a RESULT line"; fi

echo "[6] real DEV output (24 Dec 2026 capture)"
dev() { base; cp "$DEV/timers.json" "$F/timers.json"; cp "$DEV/busctl.txt" "$F/busctl"; cp "$DEV/apt-config.txt" "$F/apt"; cp "$DEV/uname.txt" "$F/uname"; cp "$DEV/crontab.txt" "$F/root/etc/crontab"
  rm "$F"/root/boot/* "$F"/root/etc/needrestart/conf.d/*; while read -r x; do touch "$F/root$x"; done < "$DEV/boot.txt"
  local u; for u in $(grep -o '"activates":"[^"]*"' "$DEV/timers.json" | cut -d'"' -f4); do unit "${u%.service}" '(not captured)'; done
  awk -v d="$F/unit/" '/^## /{f=d $2; printf "" > f; next}{print >> f}' "$DEV/units.txt"; }
dev; chk 'DEV as captured, 22:00 end' 3 'FIXTURE REBOOT RESULT DECISION: 5 item\(s\)' 'apt-auto-reboot-if-required.timer (reboot) is not a stock production timer; next 2026-12-25 03:00 AEDT'
dev; chk 'DEV as captured, window past 03:00' 1 "$S" 'apt-auto-reboot-if-required.timer (reboot) is due 2026-12-25 03:00 AEDT' start 2026-12-25T04:00
dev; touch "$F/root/run/reboot-required"; echo "(st) \"reboot\" $(at '2026-12-25 03:00')" > "$F/busctl"; chk 'DEV as it stood on 23 Dec after 06:53 (pending and scheduled; rebuilt from the c24 record)' 1 "$S" "logind has a 'reboot' scheduled at 2026-12-25 03:00 AEDT"

echo "REBOOT CHECK TEST RESULT $([ $NF = 0 ] && echo PASS || echo FAIL): $NP passed, $NF failed"
[ $NF = 0 ]
