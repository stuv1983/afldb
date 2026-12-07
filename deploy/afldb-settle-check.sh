#!/bin/sh
# deploy | Hourly streamanator pull of the settle failure status, with a catch-up alarm for missed runs
# ISSUE-332 / D-332-1 option A (owner decision 2026-11-22): hourly read-only pull check, run on streamanator as arm.
# Procedure 04 section 4 wrapper. One connection per run, no retry loop (the production firewall IPS trips on rapid SSH).
# The forced command on production runs deploy/afldb-settle-failure-status.sh.
# Revision of the reviewed kit docs/v2/evidence/backlog-20261121/kits/afldb-settle-check.sh (sha256 c6467ff4...224896);
# the settle check itself and its log line are unchanged.
#
# AFLDB-ISSUE-387 option B (owner decision 2026-12-08): a monitor that does not run cannot alarm, so each run first looks
# back, before it logs anything:
#   - the previous settle check: if the last line of $STATE/settle-check.log is more than AFLDB_SETTLE_GAP_MAX_S seconds
#     old (default 7200), runs were missed (streamanator, cron or this job was down). One missed hourly run leaves a gap of
#     about 7200 s and may not trip the default; two or more always do. An unreadable time in that line also alarms.
#   - the off-host pull: if the newest `END run=... rc=0` line of the pull log (AFLDB_OFFHOST_PULL_LOG, default
#     $STATE/offhost-pull.log) is more than AFLDB_PULL_STALE_MAX_S seconds old (default 93600 = 26 h), or there is none,
#     the daily pull has not succeeded. This alarm is sent once per stale pull: the last good END time it alarmed on is
#     kept in $STATE/settle-catchup-pull.alarmed, so it does not repeat every hour; a later good pull re-arms it.
# Catch-up findings go to $STATE/settle-catchup.log and raise their own alarm. They never add lines to settle-check.log,
# whose one-line-per-run form is the ISSUE-332 G0b record. The alarm still arrives only after the host is back.
#
# Exit 0 = OK and no catch-up finding. Otherwise an alarm was raised: 1 delivered through AFLDB_ALARM_CMD (a command that
# reads the message on stdin), 3 no AFLDB_ALARM_CMD (logged to $STATE/alarms.log only: a log line is NOT delivery),
# 4 the alarm command failed. Settle results: script rc 1 FAILED, 2 UNKNOWN, ssh 255 unreachable, timeout 124.
# AFLDB_SETTLE_NOW (epoch seconds) overrides the clock, for tests only.
STATE="${AFLDB_OPS_STATE:-/home/arm/afldb-ops/state}"
PROD="${AFLDB_PROD_SSH:-arm@209.38.87.252}"
KEY="${AFLDB_SETTLE_KEY:-$HOME/.ssh/afldb_settle_status}"
PULL_LOG="${AFLDB_OFFHOST_PULL_LOG:-$STATE/offhost-pull.log}"
GAP_MAX="${AFLDB_SETTLE_GAP_MAX_S:-7200}"
PULL_MAX="${AFLDB_PULL_STALE_MAX_S:-93600}"
mkdir -p "$STATE" && chmod 700 "$STATE"
now="${AFLDB_SETTLE_NOW:-$(date -u +%s)}"
stamp=$(date -u -d "@$now" +%Y-%m-%dT%H:%M:%SZ)

# ---- ISSUE-387 catch-up check (reads only; nothing is written until after the settle check)
catchup=''
pull_key=''
prev=$(tail -n 1 "$STATE/settle-check.log" 2>/dev/null | cut -d' ' -f1)
if [ -n "$prev" ]; then
  prev_s=$(date -u -d "$prev" +%s 2>/dev/null)
  if [ -z "$prev_s" ]; then
    catchup="previous settle check time is unreadable: '$prev'"
  elif [ $((now - prev_s)) -gt "$GAP_MAX" ]; then
    catchup="previous settle check ran at $prev, $(( (now - prev_s) / 60 )) min ago (limit $(( GAP_MAX / 60 )) min): hourly runs were missed"
  fi
fi
good=$(grep -E '^[0-9TZ:-]+ END run=[^ ]+ rc=0$' "$PULL_LOG" 2>/dev/null | tail -n 1 | cut -d' ' -f1)
good_s=''
[ -n "$good" ] && good_s=$(date -u -d "$good" +%s 2>/dev/null)
if [ -z "$good_s" ] || [ $((now - good_s)) -gt "$PULL_MAX" ]; then
  pull_key="${good:-none}"
  if [ "$(cat "$STATE/settle-catchup-pull.alarmed" 2>/dev/null)" != "$pull_key" ]; then
    if [ -z "$good_s" ]; then pull_msg="no successful off-host pull is recorded in $PULL_LOG"
    else pull_msg="last successful off-host pull ended $good, $(( (now - good_s) / 3600 )) h ago (limit $(( PULL_MAX / 3600 )) h)"; fi
    catchup="${catchup:+$catchup
}$pull_msg"
  else
    pull_key=''
  fi
fi

# ---- the settle check (unchanged)
out=$(timeout 60 ssh -T -o BatchMode=yes -o ConnectTimeout=20 -o IdentitiesOnly=yes -i "$KEY" "$PROD" 2>&1); rc=$?
printf '%s rc=%s %s\n' "$stamp" "$rc" "$(printf '%s' "$out" | head -n 1)" >> "$STATE/settle-check.log"

result=0
alarm() {
  printf '%s\n---\n' "$1" >> "$STATE/alarms.log"
  if [ -z "${AFLDB_ALARM_CMD:-}" ]; then [ "$result" -eq 4 ] || result=3; return 0; fi
  if printf '%s\n' "$1" | sh -c "$AFLDB_ALARM_CMD"; then [ "$result" -ne 0 ] || result=1; return 0; fi
  result=4; return 1
}
if [ -n "$catchup" ]; then
  printf '%s\n' "$catchup" | sed "s/^/$stamp /" >> "$STATE/settle-catchup.log"
  if alarm "$(printf '%s\n' "AFLDB monitor gap detected at $stamp (from $(hostname))" "$catchup")" && [ -n "$pull_key" ]; then
    printf '%s\n' "$pull_key" > "$STATE/settle-catchup-pull.alarmed"
  fi
fi
[ "$rc" -eq 0 ] || alarm "$(printf '%s\n' "AFLDB settle check failed rc=$rc at $stamp (from $(hostname))" "$out")"
exit "$result"
