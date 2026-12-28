#!/bin/sh
# AFLDB-ISSUE-352: notices a workstation that no longer copies. afldb-archive-taker.sh EXPORT_DIR ACCOUNT MAX_DAYS ALARM_COMMAND
#
# This server cannot reach the workstation and must not. It looks only at its own record: the sftp server writes to the journal, as
# ACCOUNT, which file was read and how much of it. A dump counts as taken when it was read to its full size. That says nothing about what
# the workstation did with it, and somebody who controls this server can write anything here: the workstation has its own checks.
# Exit: 0 a dump of the last MAX_DAYS days was taken, 61 none was and the alarm was sent, 4 the alarm was NOT sent, 2 wrong use.
set -u
export=${1:?} account=${2:?} days=${3:?} alarm=${4:?}
uid=$(id -u -- "$account") || exit 2
since=$(date -d "-$days days" +%Y%m%d) || exit 2
# _UID is set by the journal itself, not by the writer.
taken=$(journalctl -q --no-pager -o cat --since "-$((days + 1)) days" "_UID=$uid" SYSLOG_IDENTIFIER=internal-sftp 2>/dev/null |
  sed -n 's|^close ".*/\([a-z0-9_]*-[0-9]\{8\}-[0-9]\{6\}\.dump\.gpg\)" bytes read \([0-9]*\) written 0$|\1 \2|p' |
  while read -r name bytes; do
    size=$(stat -c %s -- "$export/$name" 2>/dev/null) || continue
    [ "$bytes" -ge "$size" ] && echo "$name"
  done | sort | tail -n 1)
date=${taken%-*}; date=${date##*-}
if [ -n "$taken" ] && [ "$date" -ge "$since" ]; then
  echo "afldb-archive-taker: the newest dump that was taken is $taken"
  exit 0
fi
text="The workstation has taken no AFLDB dump of the last $days days${taken:+ (the newest is $taken)}. If the computer was off or away, switch it on:
it catches up by itself. Otherwise its task has stopped, or it cannot connect. See docs/runbooks/backup-archive-workstation.md, section 7."
echo "afldb-archive-taker: $text"
if [ -n "${AFLDB_TEST_RUN:-}" ]; then  # AFLDB-ISSUE-445: a test run reaches only a stand-in in a temporary folder
  case $(realpath -m -- "$alarm") in
    "$(realpath -- "${TMPDIR:-/tmp}")"/*) ;;
    *) alarm=false ;;  # a failed alarm, never a quiet one
  esac
fi
printf '%s\n' "$text" | AFLDB_ALARM_SUBJECT='AFLDB backup archive: the workstation has no recent copy' "$alarm" && exit 61
echo 'afldb-archive-taker: the alarm was NOT sent' >&2
exit 4
