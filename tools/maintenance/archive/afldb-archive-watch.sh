#!/bin/sh
# AFLDB-ISSUE-352: notices silence. afldb-archive-watch.sh STATUS_JSON MAX_AGE_HOURS ALARM_COMMAND
#
# The health check (afldb_archive.py status) mails when something is wrong; if it does not run any more, nobody hears anything. This
# looks only at the age of its result, with a timer of its own, and shares no code or configuration with it. It uses the same mail route on
# the same host: when the host or the mail is dead, only the workstation copy's own warning is left.
# Exit: 0 fresh, 61 too old or missing and the alarm was sent, 4 the alarm was NOT sent.
set -u
file=${1:?} hours=${2:?} alarm=${3:?}
now=$(date +%s)
written=$(stat -c %Y -- "$file" 2>/dev/null) || written=0
age=$(( (now - written) / 3600 ))
# A time in the future says nothing about today.
if [ "$written" -gt 0 ] && [ "$age" -lt "$hours" ] && [ "$written" -le $((now + 3600)) ]; then
  echo "afldb-archive-watch: the last health check was $age h ago"
  exit 0
fi
[ "$written" -gt 0 ] && what="last ran at $(date -u -d "@$written" +%FT%TZ)" || what='has left no result'
text="The health check of the AFLDB backup archive $what; it should run twice a day. No news from it is NOT good news.
See docs/runbooks/backup-archive.md, \"When an alarm arrives\"."
echo "afldb-archive-watch: $text"
if [ -n "${AFLDB_TEST_RUN:-}" ]; then  # AFLDB-ISSUE-445: a test run reaches only a stand-in in a temporary folder
  case $(realpath -m -- "$alarm") in
    "$(realpath -- "${TMPDIR:-/tmp}")"/*) ;;
    *) alarm=false ;;  # a failed alarm, never a quiet one
  esac
fi
printf '%s\n' "$text" | AFLDB_ALARM_SUBJECT='AFLDB backup archive: the health check is silent' "$alarm" && exit 61
echo 'afldb-archive-watch: the alarm was NOT sent' >&2
exit 4
