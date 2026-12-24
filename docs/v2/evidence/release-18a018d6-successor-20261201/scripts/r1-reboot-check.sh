#!/usr/bin/env bash
# r1-reboot-check.sh (C8 r3, 24 Dec 2026, cycle c24b stream 351, precondition B22; NEW member; UNDATED; PREPARED, NOT RUN, NOT APPROVED):
# could production reboot, or be upgraded or restarted by its own maintenance, before this sitting ends? CAND-M 3439bb3f's frozen
# `release.mjs host-gate` (row 8) sees only apt-daily-upgrade.timer, a running apt, a pending reboot and the needrestart hold; this row
# adds logind's scheduled shutdown, unattended-upgrades' Automatic-Reboot, every reboot or upgrade timer and an overdue kernel.
# PRODUCTION, as arm, READ-ONLY: it runs hostname, id, date, uname, busctl get-property, apt-config dump, systemctl show and list-timers, and
# pgrep, and reads world-readable files. It changes no file, setting, service or package, uses no sudo and no password, and never runs
# apt, needrestart, unattended-upgrade or shutdown.
# Rows (RUNBOOK section 4): 0r at the sitting start, before row 1; 7r directly before row 8 (P4), with the token 0r printed. It carries no
# SITTING_DATE gate because it changes nothing: the owner may also run `start` alone on an earlier day (recommended before the freeze).
# Run (workstation Git Bash, one connection; never at minute :16-:18):
#   tr -d '\r' < "$SUCC4/r1-reboot-check.sh" | $S bash -s -- start <END>              (<END> = the approved window end, Australia/Melbourne, YYYY-MM-DDTHH:MM)
#   tr -d '\r' < "$SUCC4/r1-reboot-check.sh" | $S bash -s -- promote <END> <TOKEN>
# Every probe that fails, is missing or prints an unexpected form is UNKNOWN, and UNKNOWN is a STOP: it is never read as "nothing found".
# Last line, exactly one of:
#   REBOOT RESULT PASS                    exit 0  no check found anything
#   REBOOT RESULT DECISION: n item(s)     exit 3  nothing is due before the horizon, but the owner must decide each DECISION line, in writing, in the sitting record
#   REBOOT RESULT STOP: n item(s)         exit 1  do not start (0r) or do not promote (7r)
# A usage error exits 2. No RESULT line at all (a dropped connection) is a STOP. The horizon is <END> plus 30 minutes.
# NOT visible to arm, printed as OWNER lines: root's crontab, at jobs, and the hosting provider's own maintenance notices.
# Test seams: R1_LIB_ONLY=1 when sourced defines the functions and returns; RB_ROOT=<dir> prefixes every file path, and then the RESULT line
# starts with FIXTURE, so a fixture run can never print the operator's PASS line.

RB_S=0; RB_D=0
rb_stop() { RB_S=$((RB_S + 1)); echo "STOP $*"; }
rb_unknown() { RB_S=$((RB_S + 1)); echo "UNKNOWN $* (unknown counts as STOP)"; }
rb_decision() { RB_D=$((RB_D + 1)); echo "DECISION $*"; }
rb_pass() { echo "PASS $*"; }
rb_at() { TZ=Australia/Melbourne date -d "@$1" '+%F %H:%M %Z' 2> /dev/null || printf 'epoch %s' "$1"; }

RB_PENDING=unknown
rb_required() { # the pending-reboot indicator; sets RB_PENDING
  local d=${RB_ROOT:-}/run f p since
  f=$d/reboot-required
  if [ ! -d "$d" ] || [ ! -x "$d" ]; then rb_unknown "reboot-required: $d is not a searchable directory"; return; fi
  if [ -e "$f" ] || [ -L "$f" ] || [ -e "$f.pkgs" ]; then
    RB_PENDING=yes
    since=$(stat -c %Y "$f" 2> /dev/null) && since=$(rb_at "$since") || since='an unreadable time'
    p=$(sort -u "$f.pkgs" 2> /dev/null | tr '\n' ' '); echo "RECORD reboot-required since $since; packages: ${p:-(no readable package list)}"
    rb_decision "a reboot is pending: the sitting would run on the old kernel or libraries. Reboot first in an owned window, or decide in writing to go on"
  else
    RB_PENDING=no
    if [ -e "${RB_ROOT:-}/etc/kernel/postinst.d/unattended-upgrades" ] || [ -e "${RB_ROOT:-}/etc/kernel/postinst.d/update-notifier" ]; then
      rb_pass "no reboot is pending ($f absent; a kernel hook that writes it is installed)"
    else rb_decision "$f is absent, but no kernel hook that writes it is installed, so its absence proves nothing: judge by the kernel line"; fi
  fi
}

rb_scheduled() { # logind's scheduled shutdown or reboot, at ANY time
  local o rc re='^\(st\) "([^"]*)" ([0-9]+)$' f=${RB_ROOT:-}/run/systemd/shutdown/scheduled
  o=$(busctl get-property org.freedesktop.login1 /org/freedesktop/login1 org.freedesktop.login1.Manager ScheduledShutdown 2> /dev/null); rc=$?
  if [ "$rc" != 0 ]; then rb_unknown "scheduled shutdown: busctl exit $rc"
  elif [[ ! $o =~ $re ]]; then rb_unknown "scheduled shutdown: unexpected answer '${o:0:80}'"
  elif [ -n "${BASH_REMATCH[1]}" ]; then rb_stop "logind has a '${BASH_REMATCH[1]}' scheduled at $(rb_at "${BASH_REMATCH[2]:0:-6}"): the owner cancels it (sudo shutdown -c) or takes it in an owned window first"
  elif [ -e "$f" ]; then rb_unknown "scheduled shutdown: logind answers none but $f exists"
  else rb_pass "logind has no shutdown or reboot scheduled"; fi
}

rb_apt_config() { # unattended-upgrades: Automatic-Reboot, and the PostgreSQL packages held out of the unattended set (installed 22 Nov 2026)
  local o rc n v p miss=
  o=$(apt-config dump 2> /dev/null); rc=$?
  if [ "$rc" != 0 ] || ! grep -q '^APT::Architecture "' <<< "$o"; then rb_unknown "apt configuration: apt-config dump exit $rc, or not a configuration dump"; return; fi
  n=$(grep -ciE '^Unattended-Upgrade::Automatic-Reboot ' <<< "$o")
  v=$(sed -nE 's/^Unattended-Upgrade::Automatic-Reboot "([^"]*)";$/\1/Ip' <<< "$o" | tr 'A-Z' 'a-z')
  if [ "$n" = 0 ]; then rb_pass "unattended-upgrades Automatic-Reboot is not set (its default is off)"
  else case $v in
    false|0|no|off|without|disable) rb_pass "unattended-upgrades Automatic-Reboot is \"$v\"";;
    true|1|yes|on|with|enable)
      echo "RECORD $(grep -iE '^Unattended-Upgrade::Automatic-Reboot' <<< "$o" | tr '\n' ' ')"
      if [ "$RB_PENDING" = no ]; then rb_decision "unattended-upgrades Automatic-Reboot is on (it was not set on 14 Nov 2026): the next upgrade that needs a reboot reboots the host by itself"
      else rb_stop "unattended-upgrades Automatic-Reboot is on and a reboot is pending (or that is unknown): the host will reboot itself"; fi;;
    *) rb_unknown "unattended-upgrades Automatic-Reboot has $n line(s) with value '${v:0:40}'";;
  esac; fi
  n=$(sed -nE 's/^APT::Periodic::Unattended-Upgrade "([^"]*)";$/\1/p' <<< "$o"); echo "RECORD APT::Periodic::Unattended-Upgrade \"${n:-not set}\" (1 = security updates install daily)"
  for p in postgresql-16 postgresql-common; do grep -qxF "Unattended-Upgrade::Package-Blacklist:: \"$p\";" <<< "$o" || miss="$miss $p"; done
  if [ -z "$miss" ]; then rb_pass "the PostgreSQL server packages are held out of unattended upgrades"
  else rb_decision "not held out of unattended upgrades:$miss (held on 22 Nov 2026): an unattended PostgreSQL update restarts the database, and afldb with it"; fi
}

rb_needrestart() { # the needrestart hold for afldb and PostgreSQL (installed 22 Nov 2026)
  local d=${RB_ROOT:-}/etc/needrestart/conf.d f t= miss=
  if [ ! -d "$d" ] || [ ! -r "$d" ]; then rb_unknown "needrestart: $d is not a readable directory"; return; fi
  for f in "$d"/*.conf; do
    [ -e "$f" ] || continue
    [ -r "$f" ] || { rb_unknown "needrestart: $f is not readable"; return; }
    t+=$(grep -vE '^[[:space:]]*#' "$f")$'\n'
  done
  grep -qF '$nrconf{override_rc}->{qr(^afldb\.service$)} = 0;' <<< "$t" || miss="$miss afldb"
  grep -qF '$nrconf{override_rc}->{qr(^postgresql(@.+)?\.service$)} = 0;' <<< "$t" || miss="$miss postgresql"
  if [ -z "$miss" ]; then rb_pass "needrestart holds afldb and postgresql"
  else rb_decision "needrestart hold missing for:$miss (present on 22 Nov 2026): any package upgrade may restart it and activate whatever release 'current' names"; fi
}

rb_running() { # an upgrade running now
  local u o rc p bad=0
  for u in apt-daily.service apt-daily-upgrade.service; do
    o=$(systemctl show "$u" -p LoadState -p ActiveState 2> /dev/null); rc=$?
    if [ "$rc" != 0 ] || ! grep -qx 'LoadState=loaded' <<< "$o" || ! grep -q '^ActiveState=.' <<< "$o"; then rb_unknown "$u: systemctl show exit $rc, answer '$(tr '\n' ' ' <<< "$o" | cut -c1-80)'"; bad=1
    elif ! grep -qxE 'ActiveState=(inactive|failed)' <<< "$o"; then rb_stop "$u is running now ($(sed -n 's/^ActiveState=//p' <<< "$o"))"; bad=1; fi
  done
  for p in '-x apt' '-x apt-get' '-x dpkg' '-f (^|/)(unattended-upgrade( |$)|apt\.systemd\.daily)'; do   # never -x unattended-upgr: the shutdown handler always runs under that name
    pgrep "${p%% *}" -- "${p#* }" > /dev/null 2>&1; rc=$?
    case $rc in 1) ;; 0) rb_stop "a package manager is running now (pgrep $p)"; bad=1;; *) rb_unknown "pgrep $p: exit $rc"; bad=1;; esac
  done
  [ "$bad" = 1 ] || rb_pass "no package upgrade is running"
}

rb_timers() { # NOW HORIZON: every timer that reboots, upgrades or restarts, judged by its name and by what its unit runs
  local now=$1 hz=$2 o rc line u a n x xrc cls seen=0 bad=0 due=
  local name_re='reboot|upgrade|shutdown|poweroff|needrestart'
  local exec_re='(^|[^a-z_-])(reboot|poweroff|halt|kexec)([^a-z_-]|$)|shutdown|unattended-upgrade|(dist|full)-upgrade|apt(-get)? [^;]*(upgrade|install)|apt\.systemd\.daily install|needrestart|systemctl [^;]*(restart|stop|kill)'
  o=$(systemctl list-timers --all --no-pager -o json 2> /dev/null); rc=$?
  if [ "$rc" != 0 ] || [[ $o != '[{'*'}]' ]]; then rb_unknown "timers: systemctl list-timers exit $rc, or not a list of timers"; return; fi
  while IFS= read -r line; do
    n=; u=; a=
    [[ $line =~ \"next\":(null|[0-9]+) ]] && n=${BASH_REMATCH[1]}
    [[ $line =~ \"unit\":\"([^\"]+)\" ]] && u=${BASH_REMATCH[1]}
    [[ $line =~ \"activates\":\"([^\"]+)\" ]] && a=${BASH_REMATCH[1]}
    if [ -z "$n" ] || [ -z "$u" ]; then rb_unknown "timers: cannot read the entry '${line:0:120}'"; bad=1; continue; fi
    case $n in null|0|?????????????????*) n=0;; ??????*) n=${n:0:-6};;   # 17 digits or more is USEC_INFINITY: no next run
      *) rb_unknown "$u: next run '$n' is not a time"; bad=1; continue;; esac
    if [ "$u" = apt-daily-upgrade.timer ]; then
      seen=1
      if [ "$n" = 0 ]; then rb_unknown "apt-daily-upgrade.timer has no next run (disabled, or running now)"; bad=1
      elif [ "$n" -le "$hz" ]; then rb_stop "apt-daily-upgrade.timer is due $(rb_at "$n"), before the horizon $(rb_at "$hz")"; bad=1
      else echo "RECORD the next unattended upgrade is $(rb_at "$n")"; fi
      continue
    fi
    [ "$n" = 0 ] && continue   # inactive: it never fires
    x=; xrc=0; cls=
    if [ -n "$a" ]; then x=$(systemctl show "$a" -p LoadState -p ExecStart -p ExecStartPre -p ExecStartPost 2> /dev/null); xrc=$?; fi
    if [[ $u$a =~ reboot ]] || grep -qiE '(^|[^a-z_-])(reboot|poweroff|halt|kexec)([^a-z_-]|$)|shutdown' <<< "$x"; then cls=reboot
    elif grep -qiE "$name_re" <<< "$u $a" || grep -qiE "$exec_re" <<< "$x"; then cls=upgrade
    elif [ -z "$a" ] || [ "$xrc" != 0 ] || ! grep -q '^LoadState=loaded$' <<< "$x"; then
      if [ "$n" -le "$hz" ]; then rb_unknown "$u is due $(rb_at "$n") and what it runs cannot be read"; bad=1; fi
      continue
    fi
    if [ -n "$cls" ] && [ "$n" -le "$hz" ]; then rb_stop "$u ($cls) is due $(rb_at "$n"), before the horizon $(rb_at "$hz")"; bad=1
    elif [ "$cls" = reboot ] && [ "$RB_PENDING" != no ]; then rb_stop "$u (reboot) is active, next $(rb_at "$n"), and a reboot is pending (or that is unknown)"; bad=1
    elif [ -n "$cls" ]; then rb_decision "$u ($cls) is not a stock production timer; next $(rb_at "$n"), after the horizon: explain it before going on"
    elif [ "$n" -le "$hz" ]; then due="$due $u"; fi
  done <<< "$(sed -e 's/^\[//' -e 's/\]$//' -e 's/},{/}\n{/g' <<< "$o")"
  if [ "$seen" = 0 ]; then rb_unknown "apt-daily-upgrade.timer is not listed (it was active on 14 and 22 Nov 2026)"; bad=1; fi
  echo "RECORD other timers due before the horizon:${due:- none}"
  [ "$bad" = 1 ] || rb_pass "no reboot, upgrade or restart timer is due before $(rb_at "$hz")"
}

rb_cron() { # system cron files arm can read
  local d=${RB_ROOT:-}/etc/cron.d c=${RB_ROOT:-}/etc/crontab f h bad=0
  if [ ! -r "$c" ] || [ ! -d "$d" ] || [ ! -r "$d" ]; then rb_unknown "system cron: $c or $d is not readable"; return; fi
  for f in "$c" "$d"/*; do
    [ -f "$f" ] || continue
    if [ ! -r "$f" ]; then rb_unknown "system cron: $f is not readable"; bad=1; continue; fi
    h=$(grep -vE '^[[:space:]]*#' "$f" | sed 's/^[[:space:]]*@reboot//' | grep -iE 'reboot|shutdown|poweroff|kexec|upgrade|needrestart|apt(-get)? |systemctl [^;]*(restart|stop)' | head -n 3)
    if [ -n "$h" ]; then rb_decision "$f holds a reboot, upgrade or restart line: $(tr '\n' '|' <<< "$h" | cut -c1-200)"; bad=1; fi
  done
  [ "$bad" = 1 ] || rb_pass "/etc/crontab and /etc/cron.d hold no reboot, upgrade or restart line"
}

rb_kernel() { # the running kernel against the newest installed one of its flavour
  local r fl l newest re='^[0-9]+\.[0-9]+\.[0-9]+-[0-9]+-[a-z][a-z0-9-]*$'
  r=$(uname -r 2> /dev/null)
  if [[ ! $r =~ $re ]]; then rb_unknown "kernel: uname -r answers '${r:0:60}'"; return; fi
  fl=${r#*-}; fl=${fl#*-}
  l=$(for f in "${RB_ROOT:-}"/boot/vmlinuz-*-"$fl"; do [ -e "$f" ] && echo "${f##*/vmlinuz-}"; done | sort -V)
  if [ -z "$l" ]; then rb_unknown "kernel: no ${RB_ROOT:-}/boot/vmlinuz-*-$fl is listed"; return; fi
  newest=$(tail -n 1 <<< "$l")
  if [ "$newest" = "$r" ]; then rb_pass "the running kernel $r is the newest installed"
  elif [ "$(printf '%s\n' "$r" "$newest" | sort -V | tail -n 1)" = "$newest" ]; then rb_decision "kernel $r is running and $newest is installed: the next reboot, planned or not, loads a kernel this host has not run"
  else rb_decision "the running kernel $r is newer than every installed one ($newest): the next reboot loads an older kernel"; fi
}

RB_TOKEN=
rb_token() { # boot id + the afldb and PostgreSQL invocations: any reboot or restart between rows 0r and 7r changes it
  local b u i t re='^[0-9a-f]{32}$'
  b=$(tr -d '\n-' < "${RB_ROOT:-}/proc/sys/kernel/random/boot_id" 2> /dev/null)
  [[ $b =~ $re ]] || { rb_unknown "boot id: unreadable"; return; }
  t=$b
  for u in afldb.service postgresql@16-main.service; do
    i=$(systemctl show "$u" -p InvocationID --value 2> /dev/null)
    [[ $i =~ $re ]] || { rb_unknown "$u: no InvocationID (not running?)"; return; }
    t=$t-$i
  done
  RB_TOKEN=$t
}

rb_main() {
  set -uo pipefail; export LC_ALL=C
  local mode=${1:-} end=${2:-} tok=${3:-} now e hz pre= z
  local dre='^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T([01][0-9]|2[0-3]):[0-5][0-9]$' tre='^[0-9a-f]{32}(-[0-9a-f]{32}){2}$'
  if ! { [ "$mode" = start ] && [ $# = 2 ]; } && ! { [ "$mode" = promote ] && [ $# = 3 ] && [[ $tok =~ $tre ]]; } || [[ ! $end =~ $dre ]]; then
    echo "STOP usage: r1-reboot-check.sh start <END YYYY-MM-DDTHH:MM> | promote <END> <TOKEN printed by start>; nothing was read"; return 2; fi
  [ -z "${RB_ROOT:-}" ] || pre='FIXTURE '
  { [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; return 2; }   # the packet's common guard line
  z=$(TZ=Australia/Melbourne date +%Z); now=$(date +%s)
  { [ "$z" = AEDT ] || [ "$z" = AEST ]; } && [[ $now =~ ^[0-9]{10}$ ]] && e=$(TZ=Australia/Melbourne date -d "${end/T/ }" +%s 2> /dev/null) && [[ $e =~ ^[0-9]{10}$ ]] \
    || { echo "STOP this host cannot read '$end' in Australia/Melbourne; nothing was read"; return 2; }
  [ "$e" -gt "$now" ] && [ $((e - now)) -le 86400 ] || { echo "STOP <END> $end is not within the next 24 hours; nothing was read"; return 2; }
  hz=$((e + 1800))
  echo "== R1 REBOOT CHECK $mode $(rb_at "$now"); window end $(rb_at "$e"); horizon $(rb_at "$hz"); read-only"
  rb_required; rb_scheduled; rb_apt_config; rb_needrestart; rb_running; rb_timers "$now" "$hz"; rb_cron; rb_kernel; rb_token
  if [ "$mode" = promote ] && [ -n "$RB_TOKEN" ]; then
    if [ "$RB_TOKEN" = "$tok" ]; then rb_pass "no reboot, and no restart of afldb or PostgreSQL, since row 0r"
    else rb_stop "the host rebooted, or afldb or PostgreSQL restarted, since row 0r (now $RB_TOKEN)"; fi
  fi
  echo "OWNER (arm cannot read these): in the admin session 'sudo crontab -l -u root; sudo atq' must show nothing that reboots, upgrades or restarts before the horizon; and no provider maintenance notice may cover the window"
  [ -z "$RB_TOKEN" ] || echo "REBOOT TOKEN $RB_TOKEN"
  if [ "$RB_S" != 0 ]; then echo "${pre}REBOOT RESULT STOP: $RB_S item(s), and $RB_D for decision"; return 1; fi
  if [ "$RB_D" != 0 ]; then echo "${pre}REBOOT RESULT DECISION: $RB_D item(s)"; return 3; fi
  echo "${pre}REBOOT RESULT PASS"
}
if [ "${R1_LIB_ONLY:-}" != 1 ]; then rb_main "$@" < /dev/null; exit $?; fi
