#!/usr/bin/env bash
# C8 r6 FORM (30 Dec 2026; answers to review part 1; engineering only: nothing is approved by it; UNDATED; PREPARED, NOT RUN): predecessor this file at SREV4 06fcb8f0. Changes: a timer with no next run is judged only when its unit is loaded and its state understood (A07); a due or running timer or a cron file that the RUNBOOK tables do not name is a DECISION, and the owner line asks for exit codes (A08).
# r1-reboot-check.sh (C8 r4, 24 Dec 2026, cycle c24b stream 351, precondition B22; added in C8 r3; UNDATED; PREPARED, NOT RUN, NOT APPROVED):
# C8 r5 FORM (30 Dec 2026; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f60ee471. Closes the gaps of RUNBOOK 4b: cron files with
# jobs are listed; pg_ctlcluster, service, init and telinit forms are matched in cron and in timers; a timer's unit that runs now is listed under any name; /tmp and TMPDIR.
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
# Every probe that fails, is missing, prints an unexpected form, WRITES ANYTHING TO STDERR (apt-config exits 0 with only a warning when a drop-in is
# unreadable) or meets an unreadable file or directory is UNKNOWN, and UNKNOWN is a STOP: it is never read as "nothing found".
# Last line, exactly one of:
#   REBOOT RESULT PASS                    exit 0  no check found anything
#   REBOOT RESULT DECISION: n item(s)     exit 3  no check found anything due before the horizon, but the owner must decide each DECISION line, in writing, in the sitting record
#   REBOOT RESULT STOP: n item(s)         exit 1  do not start (0r) or do not promote (7r)
# A usage error exits 2. No RESULT line at all (a dropped connection) is a STOP. The horizon is <END> plus 30 minutes.
# NOT visible to arm, printed as OWNER lines: root's and other users' crontabs, at jobs, and the hosting provider's own maintenance notices.
# NOT covered: what a script does under a neutral name (it is only listed, in the three RECORD lines "other timers due", "timer units running now" and "cron files with jobs": the operator reads each one), arm's own
# crontab and systemd user timers (arm has no unattended root), and the time of a cron line (a reboot, upgrade or restart line is a STOP whenever it runs).
# Test seams: R1_LIB_ONLY=1 when sourced defines the functions and returns; RB_ROOT=<dir> prefixes every file path, and then the RESULT line
# starts with FIXTURE, so a fixture run can never print the operator's PASS line.

RB_S=0; RB_D=0
rb_stop() { RB_S=$((RB_S + 1)); echo "STOP $*"; }
rb_unknown() { RB_S=$((RB_S + 1)); echo "UNKNOWN $* (unknown counts as STOP)"; }
rb_decision() { RB_D=$((RB_D + 1)); echo "DECISION $*"; }
rb_pass() { echo "PASS $*"; }
rb_at() { TZ=Australia/Melbourne date -d "@$1" '+%F %H:%M %Z' 2> /dev/null || printf 'epoch %s' "$1"; }

# rb_run CMD...: RB_O = stdout, RB_E = stderr, RB_RC = the command's own exit code; no file is written. A shell failure leaves RB_RC non-numeric.
RB_O=; RB_E=; RB_RC=
rb_run() {
  local all rest o
  all=$( { o=$("$@"; printf '\001%s' "$?"); } 2>&1; printf '\002%s' "$o")
  RB_E=${all%%$'\002'*}; rest=${all#*$'\002'}; RB_RC=${rest##*$'\001'}; RB_O=${rest%$'\001'*}
  [[ $all == *$'\002'*$'\001'* && $RB_RC =~ ^[0-9]+$ ]] || RB_RC=none
  while [[ $RB_O == *$'\n' ]]; do RB_O=${RB_O%$'\n'}; done
}
rb_clean() { [ "$RB_RC" = 0 ] && [ -z "$RB_E" ]; }                                # exit 0 AND nothing on stderr
rb_why() { local e=${RB_E//$'\n'/ }; echo "exit $RB_RC${e:+, stderr '${e:0:200}'}"; }

rb_tools() { # the text tools and here-strings the checks filter with: a missing one, or a full /tmp, must not read as "no match"
  local t bad=0; t=$(printf 'x%.0s\n' {1..30000})$'\nLast "b"'
  [ "$(grep -c '^Last ' <<< "$t" 2>&1)" = 1 ] || bad="$bad grep"
  [ "$(sed -nE 's/^Last "([^"]*)"$/\1/p' <<< "$t" 2>&1)" = b ] || bad="$bad sed"
  [ "$(printf '9\n10\n10\n' | sort -V 2>&1 | tail -n 1 2>&1)" = 10 ] || bad="$bad sort/tail"
  [ "$(printf '9\n8\n' | head -n 1 2>&1 | tr '\n9' ' z' 2>&1 | cut -c1-2 2>&1)" = 'z ' ] || bad="$bad head/tr/cut"
  [ "$bad" = 0 ] || { rb_unknown "text tools: ${bad#0 } did not work here (missing, or /tmp full): nothing was judged"; return 1; }
}

rb_tmp() { # rows 11 (P5) and the rollback run CAND's release.mjs from a private directory under ${TMPDIR:-/tmp}; that program does nothing, with exit 0, when its path holds a symbolic link
  local t p=${RB_ROOT:-}/tmp
  rb_run readlink -f -- "$p"; t=$RB_O
  if ! rb_clean || [ -z "$t" ]; then rb_unknown "temporary files: readlink -f $p: $(rb_why)"
  elif [ "$t" != "$p" ]; then rb_stop "temporary files: $p is really $t (a link): it was a plain directory when this release was prepared; owner"
  elif [ -n "${TMPDIR:-}" ]; then rb_stop "temporary files: TMPDIR is set to '$(printf '%s' "$TMPDIR" | tr -c '\40-\176' '?' | cut -c1-80)' in this login; it was not set when this release was prepared; owner"
  elif [ ! -d "$p" ] || [ ! -w "$p" ] || [ ! -x "$p" ]; then rb_stop "temporary files: $p is not a directory arm can write"
  else rb_pass "temporary files: $p is a plain, writable directory and TMPDIR is not set"; fi
}

RB_RESTART='pg_ctlcluster [^;]*(restart|stop)|(^|[^a-z_-])pg_ctl [^;]*(restart|stop)|invoke-rc\.d [^;]*(restart|stop)|(^|[^a-z_-])service [^;]*(restart|stop)|(^|[^a-z_-])(tel)?init [06]([^0-9]|$)|/etc/init\.d/[^ ;]+ (restart|stop)'   # restarts besides systemctl (C8 r5)
# C8 r6 (review A08): the timers and cron files that RUNBOOK section 4b records as read, and as doing nothing that matters here. Whatever is not in these
# lists and is due, running or has jobs needs the owner's written disposition (DECISION); it is never only a RECORD line. Not in the lists on purpose:
# droplet-agent-update (it can install packages), the three timers recorded without a next run, and cron.daily/do-agent (never read).
RB_TIMERS=' sysstat-collect sysstat-summary afldb-isr-prune fwupd-refresh apt-daily motd-news update-notifier-motd update-notifier-download dpkg-db-backup man-db systemd-tmpfiles-clean fstrim e2scrub_all logrotate afldb-backup afldb-backup-verify afldb-settle-afl-api apt-daily-upgrade '
RB_CRON=' crontab cron.d/e2scrub_all cron.d/sysstat cron.daily/apport cron.daily/apt-compat cron.daily/dpkg cron.daily/logrotate cron.daily/man-db cron.daily/sysstat '
RB_PENDING=unknown
rb_required() { # the pending-reboot indicator; sets RB_PENDING
  local d=${RB_ROOT:-}/run k=${RB_ROOT:-}/etc/kernel/postinst.d f p since
  f=$d/reboot-required
  if [ ! -d "$d" ] || [ ! -x "$d" ]; then rb_unknown "reboot-required: $d is not a searchable directory"; return; fi
  if [ -e "$f" ] || [ -L "$f" ] || [ -e "$f.pkgs" ]; then
    RB_PENDING=yes
    since=$(stat -c %Y "$f" 2> /dev/null) && since=$(rb_at "$since") || since='an unreadable time'
    p=; [ ! -r "$f.pkgs" ] || p=$(sort -u "$f.pkgs" 2> /dev/null | tr '\n' ' '); echo "RECORD reboot-required since $since; packages: ${p:-(no readable package list)}"
    rb_decision "a reboot is pending: the sitting would run on the old kernel or libraries. Reboot first in an owned window, or decide in writing to go on"
  else
    RB_PENDING=no
    if [ -e "$k" ] && { [ ! -d "$k" ] || [ ! -x "$k" ]; }; then rb_unknown "reboot-required: $k is not a searchable directory"
    elif [ -x "$k/unattended-upgrades" ] || [ -x "$k/update-notifier" ]; then
      rb_pass "no reboot is pending ($f absent; a kernel hook that writes it is installed)"
    else rb_decision "$f is absent, but no kernel hook that writes it is installed, so its absence proves nothing: judge by the kernel line"; fi
  fi
}

rb_scheduled() { # logind's scheduled shutdown or reboot, at ANY time
  local re='^\(st\) "([^"]*)" ([0-9]+)$' d=${RB_ROOT:-}/run/systemd/shutdown
  rb_run busctl get-property org.freedesktop.login1 /org/freedesktop/login1 org.freedesktop.login1.Manager ScheduledShutdown
  if ! rb_clean; then rb_unknown "scheduled shutdown: busctl $(rb_why)"
  elif [[ ! $RB_O =~ $re ]]; then rb_unknown "scheduled shutdown: unexpected answer '${RB_O:0:80}'"
  elif [ -n "${BASH_REMATCH[1]}" ]; then rb_stop "logind has a '${BASH_REMATCH[1]}' scheduled at $(rb_at "${BASH_REMATCH[2]:0:-6}"): the owner cancels it (sudo shutdown -c) or takes it in an owned window first"
  elif [ -e "$d/scheduled" ]; then rb_unknown "scheduled shutdown: logind answers none but $d/scheduled exists"
  elif [ -e "$d" ] && [ ! -x "$d" ]; then rb_unknown "scheduled shutdown: $d is not searchable"
  else rb_pass "logind has no shutdown or reboot scheduled"; fi
}

rb_apt_config() { # unattended-upgrades: Automatic-Reboot, and the PostgreSQL packages held out of the unattended set (installed 22 Nov 2026)
  local o n v p miss=
  rb_run apt-config dump; o=$RB_O   # it exits 0 with only a W: or N: line on stderr when it could not read a file
  if ! rb_clean || ! grep -q '^APT::Architecture "' <<< "$o"; then rb_unknown "apt configuration: apt-config dump $(rb_why), or not a complete configuration dump"; return; fi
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

rb_needrestart() { # the needrestart hold for afldb and PostgreSQL (installed 22 Nov 2026); the LAST setting of each wins, in file name order
  local d=${RB_ROOT:-}/etc/needrestart/conf.d f t= v miss=
  if [ ! -d "$d" ] || [ ! -r "$d" ] || [ ! -x "$d" ]; then rb_unknown "needrestart: $d is not a readable, searchable directory"; return; fi
  for f in "$d"/*.conf; do
    [ -e "$f" ] || [ -L "$f" ] || continue
    { [ -f "$f" ] && [ -r "$f" ]; } || { rb_unknown "needrestart: $f is not readable, or not a file"; return; }
    rb_run grep -avE '^[[:space:]]*#' "$f"
    { [[ $RB_RC =~ ^[01]$ ]] && [ -z "$RB_E" ]; } || { rb_unknown "needrestart: $f: grep $(rb_why)"; return; }
    t+=$RB_O$'\n'
  done
  v=$(grep -F '{override_rc}->{qr(^afldb\.service$)}' <<< "$t" | tail -n 1); [[ $v == *'$nrconf{override_rc}->{qr(^afldb\.service$)} = 0;'* ]] || miss="$miss afldb"
  v=$(grep -F '{override_rc}->{qr(^postgresql(@.+)?\.service$)}' <<< "$t" | tail -n 1); [[ $v == *'$nrconf{override_rc}->{qr(^postgresql(@.+)?\.service$)} = 0;'* ]] || miss="$miss postgresql"
  if [ -z "$miss" ]; then rb_pass "needrestart holds afldb and postgresql"
  else rb_decision "needrestart hold missing for:$miss (present on 22 Nov 2026): any package upgrade may restart it and activate whatever release 'current' names"; fi
}

rb_running() { # an upgrade running now
  local u o p x= bad=0
  for u in apt-daily.service apt-daily-upgrade.service; do
    rb_run systemctl show "$u" -p LoadState -p ActiveState; o=$RB_O
    if ! rb_clean || ! grep -qx 'LoadState=loaded' <<< "$o" || ! grep -q '^ActiveState=.' <<< "$o"; then rb_unknown "$u: systemctl show $(rb_why), answer '$(tr '\n' ' ' <<< "$o" | cut -c1-80)'"; bad=1
    elif ! grep -qxE 'ActiveState=(inactive|failed)' <<< "$o"; then rb_stop "$u is running now ($(sed -n 's/^ActiveState=//p' <<< "$o"))"; bad=1; fi
  done
  { read -r x < "${RB_ROOT:-}/proc/1/comm"; } 2> /dev/null
  if [ -z "$x" ]; then rb_unknown "running processes: ${RB_ROOT:-}/proc/1/comm is not readable, so pgrep cannot see root's processes (hidepid?)"; bad=1; fi
  for p in '-x apt' '-x apt-get' '-x dpkg' '-f (^|/)(unattended-upgrade( |$)|apt\.systemd\.daily)'; do   # never -x unattended-upgr: the shutdown handler always runs under that name
    rb_run pgrep "${p%% *}" -- "${p#* }"
    if [ "$RB_RC" = 0 ]; then rb_stop "a package manager is running now (pgrep $p)"; bad=1
    elif [ "$RB_RC" != 1 ] || [ -n "$RB_E" ]; then rb_unknown "pgrep $p: $(rb_why)"; bad=1; fi
  done
  [ "$bad" = 1 ] || rb_pass "no package upgrade is running"
}

rb_timers() { # NOW HORIZON: every timer that reboots, upgrades or restarts, judged by its name and by what its unit runs
  local now=$1 hz=$2 o line u a n x xok why cls st seen=0 bad=0 due= now_=
  local name_re='reboot|upgrade|shutdown|poweroff|needrestart'
  local exec_re='(^|[^a-z_-])(reboot|poweroff|halt|kexec)([^a-z_-]|$)|shutdown|unattended-upgrade|(dist|full)-upgrade|apt(-get)? [^;]*(upgrade|install)|apt\.systemd\.daily install|needrestart|systemctl [^;]*(restart|stop|kill)|'"$RB_RESTART"
  rb_run systemctl list-timers --all --no-pager -o json; o=$RB_O
  if ! rb_clean || [[ $o != '[{'*'}]' ]]; then rb_unknown "timers: systemctl list-timers $(rb_why), or not a list of timers"; return; fi
  while IFS= read -r line; do
    n=; u=; a=
    [[ $line =~ \"next\":(null|[0-9]+) ]] && n=${BASH_REMATCH[1]}
    [[ $line =~ \"unit\":\"([^\"]+)\" ]] && u=${BASH_REMATCH[1]}
    [[ $line =~ \"activates\":\"([^\"]+)\" ]] && a=${BASH_REMATCH[1]}
    a=${a//'\\'/'\'}   # JSON writes an escaped unit name's backslash twice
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
    xok=0; cls=; st=   # a timer that names no unit (seen on DEV: its own unit file is gone) is asked for itself: it must be inactive
    rb_run systemctl show "${a:-$u}" -p LoadState -p ActiveState -p ExecStart -p ExecStartPre -p ExecStartPost; x=$RB_O; why="unit '${a:-none named}', systemctl show $(rb_why)"
    if rb_clean && grep -q '^LoadState=' <<< "$x" && grep -q '^ActiveState=.' <<< "$x"; then xok=1; st=$(sed -n 's/^ActiveState=//p' <<< "$x"); fi
    if [[ $u$a =~ reboot ]] || grep -qiE '(^|[^a-z_-])(reboot|poweroff|halt|kexec)([^a-z_-]|$)|shutdown' <<< "$x"; then cls=reboot
    elif grep -qiE "$name_re" <<< "$u $a" || grep -qiE "$exec_re" <<< "$x"; then cls=upgrade; fi
    if [ -n "$cls" ] && [ "$xok" = 1 ] && [[ ! $st =~ ^(inactive|failed)$ ]]; then rb_stop "$a ($cls) is running now ($st)"; bad=1; continue; fi
    if [ -z "$cls" ] && [ "$xok" = 1 ] && [ -n "$a" ] && [[ ! $st =~ ^(inactive|failed)$ ]]; then   # C8 r5: whatever its name and its next run
      now_="$now_ $a($st)"
      [[ $RB_TIMERS == *" ${a%.service} "* ]] || rb_decision "$a is running now ($st) and is not a recorded production timer's unit: read what it does and write its disposition down, or wait until it has ended and repeat"
    fi
    if [ "$n" = 0 ]; then   # no next run: it never fires, if what it would run is there (C8 r6, review A07: a unit that is not found also answers 'inactive')
      if [ -n "$a" ]; then
        { [ "$xok" = 1 ] && grep -qx 'LoadState=loaded' <<< "$x" && [[ $st =~ ^(inactive|failed|active|activating|deactivating|reloading)$ ]]; } \
          || { rb_unknown "$u has no next run and what it runs is not a loaded unit in a known state ($why, answer '$(grep -E '^(LoadState|ActiveState)=' <<< "$x" | tr '\n' ' ')')"; bad=1; }
      elif [ "$xok" = 1 ] && [ "$st" = inactive ]; then rb_decision "$u has no next run, names no unit and is inactive: its own file is probably gone; explain it before going on"
      else rb_unknown "$u has no next run and the state of what it runs cannot be read ($why)"; bad=1; fi
      continue
    fi
    if [ -z "$cls" ] && { [ "$xok" = 0 ] || [ -z "$a" ] || ! grep -q '^LoadState=loaded$' <<< "$x"; }; then
      if [ "$n" -le "$hz" ]; then rb_unknown "$u is due $(rb_at "$n") and what it runs cannot be read ($why)"; bad=1
      else rb_decision "$u: what it runs cannot be read ($why); next $(rb_at "$n"), after the horizon: explain it before going on"; fi
      continue
    fi
    if [ -n "$cls" ] && [ "$n" -le "$hz" ]; then rb_stop "$u ($cls) is due $(rb_at "$n"), before the horizon $(rb_at "$hz")"; bad=1
    elif [ "$cls" = reboot ] && [ "$RB_PENDING" != no ]; then rb_stop "$u (reboot) is active, next $(rb_at "$n"), and a reboot is pending (or that is unknown)"; bad=1
    elif [ -n "$cls" ]; then rb_decision "$u ($cls) is not a stock production timer; next $(rb_at "$n"), after the horizon: explain it before going on"
    elif [ "$n" -le "$hz" ]; then due="$due $u"
      [[ $RB_TIMERS == *" ${u%.timer} "* ]] || [ "$u" = droplet-agent-update.timer ] || rb_decision "$u is due $(rb_at "$n"), before the horizon, and is not a recorded production timer: read what it runs and write its disposition down"
    fi
  done <<< "$(sed -e 's/^\[//' -e 's/\]$//' -e 's/},{/}\n{/g' <<< "$o")"
  if [ "$seen" = 0 ]; then rb_unknown "apt-daily-upgrade.timer is not listed (it was active on 14 and 22 Nov 2026)"; bad=1; fi
  echo "RECORD other timers due before the horizon (read each: could what it runs reboot, upgrade or restart anything?):${due:- none}"
  echo "RECORD timer units running now (read each, as above):${now_:- none}"
  [ "$bad" = 1 ] || rb_pass "no timer known to reboot, upgrade or restart is due before $(rb_at "$hz")"
}

rb_cron() { # the system cron files arm can read. Cron times are NOT evaluated, so a matching line is a STOP whenever it runs
  local r=${RB_ROOT:-}/etc f d h bad=0 list jobs=
  if [ ! -r "$r/crontab" ] || [ ! -d "$r/cron.d" ] || [ ! -x "$r" ]; then rb_unknown "system cron: $r/crontab or $r/cron.d is missing or not readable"; return; fi
  list=("$r/crontab"); [ ! -e "$r/anacrontab" ] && [ ! -L "$r/anacrontab" ] || list+=("$r/anacrontab")
  for d in cron.d cron.hourly cron.daily cron.weekly cron.monthly; do
    [ -e "$r/$d" ] || [ -L "$r/$d" ] || continue
    if [ ! -d "$r/$d" ] || [ ! -r "$r/$d" ] || [ ! -x "$r/$d" ]; then rb_unknown "system cron: $r/$d is not a readable, searchable directory"; bad=1; continue; fi
    for f in "$r/$d"/*; do [ ! -e "$f" ] && [ ! -L "$f" ] || list+=("$f"); done
  done
  for f in "${list[@]}"; do
    if [ ! -f "$f" ] || [ ! -r "$f" ]; then rb_unknown "system cron: $f is not a readable file"; bad=1; continue; fi
    rb_run grep -avE '^[[:space:]]*#' "$f"
    if [[ ! $RB_RC =~ ^[01]$ ]] || [ -n "$RB_E" ]; then rb_unknown "system cron: $f: grep $(rb_why)"; bad=1; continue; fi
    h=$(sed 's/^[[:space:]]*@reboot//' <<< "$RB_O" | grep -iE 'reboot|shutdown|poweroff|kexec|(^|[^a-z_-])halt([^a-z_-]|$)|upgrade|needrestart|(^|[^a-z_-])apt(-get)? |systemctl [^;]*(restart|stop)|'"$RB_RESTART")
    if grep -qvE '^[[:space:]]*($|[A-Za-z_][A-Za-z0-9_]*[[:space:]]*=)' <<< "$RB_O"; then jobs="$jobs ${f#"$r"/}"
      [ -n "$h" ] || [[ $RB_CRON == *" ${f#"$r"/} "* ]] || rb_decision "$(printf '%s' "${f#"$r"/}" | tr -c '\40-\176' '?') has cron jobs and is not a recorded production cron file: read it and write its disposition down"
    fi
    if [ -n "$h" ]; then rb_stop "$f holds a reboot, upgrade or restart line (its time is not evaluated): $(tr '\n' '|' <<< "$h" | cut -c1-200)"; bad=1; fi
  done
  echo "RECORD cron files with jobs (read each on the host: could what it runs reboot, upgrade or restart anything?):$(printf '%s' "${jobs:- none}" | tr -c '\40-\176' '?')"
  [ "$bad" = 1 ] || rb_pass "/etc/crontab, anacrontab, cron.d and cron.hourly to cron.monthly hold no reboot, upgrade or restart line"
}

rb_kernel() { # the running kernel against the newest installed one of its flavour
  local r fl f l newest re='^[0-9]+\.[0-9]+\.[0-9]+-[0-9]+-[a-z][a-z0-9-]*$'
  rb_run uname -r; r=$RB_O
  if ! rb_clean || [[ ! $r =~ $re ]]; then rb_unknown "kernel: uname -r answers '${r:0:60}' ($(rb_why))"; return; fi
  fl=${r#*-}; fl=${fl#*-}
  for f in "${RB_ROOT:-}"/boot/vmlinuz-*; do [ -L "$f" ] && [ ! -e "$f" ] && { rb_unknown "kernel: $f points at nothing readable"; return; }; done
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
    rb_run systemctl show "$u" -p ActiveState -p InvocationID   # a stopped unit keeps its last InvocationID, so the state is checked too
    rb_clean && grep -qx 'ActiveState=active' <<< "$RB_O" || { rb_unknown "$u: not active, or systemctl show $(rb_why): '$(tr '\n' ' ' <<< "$RB_O" | cut -c1-90)'"; return; }
    i=$(sed -n 's/^InvocationID=//p' <<< "$RB_O"); [[ $i =~ $re ]] || { rb_unknown "$u: no InvocationID"; return; }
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
  rb_tools || { echo "${pre}REBOOT RESULT STOP: $RB_S item(s), and $RB_D for decision"; return 1; }
  rb_tmp; rb_required; rb_scheduled; rb_apt_config; rb_needrestart; rb_running; rb_timers "$now" "$hz"; rb_cron; rb_kernel; rb_token
  if [ "$mode" = promote ] && [ -n "$RB_TOKEN" ]; then
    if [ "$RB_TOKEN" = "$tok" ]; then rb_pass "no reboot, and no restart of afldb or PostgreSQL, since row 0r"
    else rb_stop "the host rebooted, or afldb or PostgreSQL restarted, since row 0r (now $RB_TOKEN)"; fi
  fi
  echo "OWNER (arm cannot read these): in the admin session run 'sudo ls /var/spool/cron/crontabs; echo rc=$?', 'sudo atq; echo rc=$?', 'sudo crontab -l -u root; echo rc=$?' (and the same for each user listed) and copy the answers with their rc: they must show nothing that reboots, upgrades or restarts before the horizon. An empty answer counts only with rc=0, or for crontab with rc=1 and 'no crontab for <user>'; anything else was not looked at: STOP; and no provider maintenance notice may cover the window"
  [ -z "$RB_TOKEN" ] || echo "REBOOT TOKEN $RB_TOKEN"
  if [ "$RB_S" != 0 ]; then echo "${pre}REBOOT RESULT STOP: $RB_S item(s), and $RB_D for decision"; return 1; fi
  if [ "$RB_D" != 0 ]; then echo "${pre}REBOOT RESULT DECISION: $RB_D item(s)"; return 3; fi
  echo "${pre}REBOOT RESULT PASS"
}
if [ "${R1_LIB_ONLY:-}" != 1 ]; then rb_main "$@" < /dev/null; exit $?; fi
