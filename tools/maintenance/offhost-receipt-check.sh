#!/usr/bin/env bash
#
# AFLDB-ISSUE-352 L-6 (c24): alarm when the off-host copy has had no RECEIPT for too long (a missed or failed night).
#
#   offhost-receipt-check.sh <pull-log> [--max-age-s N]
#
#   <pull-log>      the daily wrapper's log (afldb-offhost-pull-daily.sh r10: <ops>/state/offhost-pull.log)
#   --max-age-s N   the newest RECEIPT may be at most N seconds old (default 93600 = 26 h, the same limit as
#                   deploy/afldb-settle-check.sh AFLDB_PULL_STALE_MAX_S)
#
# Why: the daily wrapper alarms only when it runs and its own alarm route works. A night on which cron did not fire, the host
# was down, or the pull account's sender failed (wrapper exit 4) raises nothing (review RB L-6, c23b). This check runs from a
# DIFFERENT crontab (root's on the endpoint) with a separate copy of the sender and its env file, and alarms when the
# newest RECEIPT, the wrapper's proof that a dump was RECEIVED by a run that ended rc=0, is older than the limit. Limit (review
# RK M-2): root's copy covers a fault in the pull account's own sender files only. If both copies use the same relay, login
# and network, a relay outage, a revoked credential, a blocked port or a network loss silences both, and only the missing
# weekly heartbeat shows it. Separate relay credentials for the two routes remove the shared-credential case. A night that
# succeeded with nothing new to receive (production made no dump) also leaves no RECEIPT and is alarmed too: that is a missed
# production backup, which the owner must hear about. It cannot detect its own death or the whole host's: the weekly heartbeat's
# absence remains that signal (ENDPOINT-RUNBOOK §6).
#
# The log belongs to the pull account, which root does not trust (QUALIFY-OFFHOST Q5). It is read AS DATA only: a symlink or
# anything but a regular file is refused, at most the last 4 MiB are read, only lines of the exact RECEIPT form below count, and
# only the parsed fields (time, dump name) are ever printed. Lines the wrapper copies from the source side all start with
# "OUTPUT run=", so text printed by production can never form a RECEIPT line here. When the log is larger than the 4 MiB window,
# the window's first line, which may be the tail of a longer line (for example of an OUTPUT line), is dropped (review RK L-1).
#
#   <ISO-UTC> RECEIPT run=<run> dump=afldb_prod-YYYYMMDD-HHMMSS.dump sha256=<64 hex> bytes=<n> end=<ISO-UTC>
#
# The age is measured from the newest end= time (the END of the run that received the dump). A RECEIPT dated more than one
# hour in this machine's future is alarmed as such: it is not evidence and would otherwise silence the check.
#
# Output: one line, "RECEIPT-CHECK OK|STALE|NONE|FUTURE|UNREADABLE ...", on stdout and, when AFLDB_RECEIPT_CHECK_LOG is set,
# appended there. Every state but OK is an alarm: the line and a short explanation go to AFLDB_ALARM_CMD on stdin, with
# AFLDB_ALARM_SUBJECT set for a sender that honours it.
# Exit 0 OK; 1 alarm raised and delivered; 2 usage; 3 alarm raised but no AFLDB_ALARM_CMD (a log line is NOT delivery);
# 4 the alarm command failed. AFLDB_RECEIPT_CHECK_NOW (epoch seconds) overrides the clock, for tests only.
#
set -uo pipefail

LOGF="${1:-}"; MAX=93600
# exactly <log> or <log> --max-age-s N; N is plain decimal without leading zeros (bash reads 010000 as octal)
if (( $# == 3 )) && [[ "$2" == --max-age-s ]]; then MAX="$3"; elif (( $# != 1 )); then MAX=''; fi
if [[ -z "$LOGF" || "$LOGF" != /* ]] || ! [[ "$MAX" =~ ^[1-9][0-9]{0,8}$ && "$MAX" -ge 3600 ]]; then
  echo "usage: offhost-receipt-check.sh <absolute pull-log> [--max-age-s N (>= 3600)]" >&2; exit 2
fi
now="${AFLDB_RECEIPT_CHECK_NOW:-$(date -u +%s)}"
[[ "$now" =~ ^[0-9]+$ ]] || { echo "offhost-receipt-check: AFLDB_RECEIPT_CHECK_NOW must be epoch seconds" >&2; exit 2; }
stamp=$(date -u -d "@$now" +%FT%TZ)
host=$(hostname 2> /dev/null | tr -cd 'A-Za-z0-9._-')

ISO='[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z'
RE="^($ISO) RECEIPT run=[A-Za-z0-9:TZ._-]+ dump=(afldb_prod-[0-9]{8}-[0-9]{6}\.dump) sha256=[0-9a-f]{64} bytes=[0-9]{1,15} end=($ISO)\$"
state=''; detail=''; best=''; best_dump=''
if [[ -L "$LOGF" || ! -f "$LOGF" ]]; then
  state=UNREADABLE; detail="log=$LOGF is missing, a symlink or not a regular file"
elif ! lines=$(tail -c 4194304 -- "$LOGF" 2> /dev/null); then
  state=UNREADABLE; detail="log=$LOGF cannot be read"
else
  # a window that starts mid-file may start mid-line: drop that partial first line (review RK L-1)
  size=$(stat -c %s -- "$LOGF" 2> /dev/null || echo 0)
  if (( size > 4194304 )); then
    if [[ "$lines" == *$'\n'* ]]; then lines="${lines#*$'\n'}"; else lines=''; fi
  fi
  while IFS= read -r line; do
    [[ "$line" =~ $RE ]] || continue
    e=$(date -u -d "${BASH_REMATCH[3]}" +%s 2> /dev/null) || continue
    if [[ -z "$best" ]] || (( e > best )); then best="$e"; best_dump="${BASH_REMATCH[2]}"; fi
  done <<< "$(printf '%s\n' "$lines" | grep -a -E "$RE" | tail -n 200)"
  if [[ -z "$best" ]]; then
    state=NONE; detail="no RECEIPT line in $LOGF (possession lines HELD/VERIFIED do not count)"
  else
    age=$(( now - best )); newest=$(date -u -d "@$best" +%FT%TZ)
    if (( age < -3600 )); then state=FUTURE; detail="newest RECEIPT end=$newest is $(( -age )) s in this machine's future dump=$best_dump"
    elif (( age > MAX )); then state=STALE; detail="newest RECEIPT end=$newest age_s=$age limit_s=$MAX dump=$best_dump"
    else state=OK; detail="newest RECEIPT end=$newest age_s=$age limit_s=$MAX dump=$best_dump"; fi
  fi
fi

out="$stamp RECEIPT-CHECK $state $detail"
printf '%s\n' "$out"
[[ -z "${AFLDB_RECEIPT_CHECK_LOG:-}" ]] || printf '%s\n' "$out" >> "$AFLDB_RECEIPT_CHECK_LOG" \
  || echo "offhost-receipt-check: could not append to AFLDB_RECEIPT_CHECK_LOG" >&2
[[ "$state" == OK ]] && exit 0

msg=$(printf '%s\n' "AFLDB off-host copy: no recent RECEIPT ($state) on ${host:-unknown} at $stamp" "$out" \
  "A night was missed or failed, or production made no new dump. Read the pull log and the wrapper's alarms.log on this host.")
[[ -n "${AFLDB_ALARM_CMD:-}" ]] || { echo "offhost-receipt-check: no AFLDB_ALARM_CMD; alarm NOT delivered" >&2; exit 3; }
printf '%s\n' "$msg" | AFLDB_ALARM_SUBJECT="AFLDB off-host copy $state on ${host:-unknown}" sh -c "$AFLDB_ALARM_CMD" || exit 4
exit 1
