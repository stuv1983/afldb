#!/usr/bin/env bash
# Workstation side: copy the fresh S4 pre-repair backup off-host to streamanator and verify it there.
set -u -o pipefail
SSH=/c/Windows/System32/OpenSSH/ssh.exe
SCP=/c/Windows/System32/OpenSSH/scp.exe
PROD=afldb
ST="-i $HOME/.ssh/afldb_dev arm@10.0.40.100"
STH=arm@10.0.40.100
W=/home/arm/ops/i379-s4-plan-20261207/s4x
L=/c/Users/stuar/AppData/Local/Temp/claude/s/954055681152/scratchpad/s4x/bk
die() { echo "OFFHOST STOP: $1"; exit 3; }
B=$($SSH -o BatchMode=yes $PROD "cat $W/backup-dir") || die "no backup-dir"
case "$B" in /home/arm/backups/afldb-i379-s4-pre-2026*) ;; *) die "unexpected backup dir '$B'";; esac
N=$(basename "$B")
echo "backup dir: $B"
[ ! -e "$L" ] || die "local staging exists"
mkdir -p "$L" && $SCP -o BatchMode=yes -q "$PROD:$B/*" "$L/" || die "download failed"
(cd "$L" && ls -la && sha256sum -c ./*.sha256) || die "local sha256 check failed"
$SSH -o BatchMode=yes $ST "test ! -e /mnt/ssd/$N && mkdir -m 0700 /mnt/ssd/$N" || die "streamanator mkdir failed"
$SCP -o BatchMode=yes -q -i "$HOME/.ssh/afldb_dev" "$L"/* "$STH:/mnt/ssd/$N/" || die "upload failed"
OUT=$($SSH -o BatchMode=yes $ST "cd /mnt/ssd/$N && chmod 600 ./* && ls -la && sha256sum -c ./*.sha256 && \
  LIST=\$(/usr/lib/postgresql/16/bin/pg_restore --list ./afldb_prod-*.dump); rc=\$?; echo \"pg_restore_list_rc=\$rc\"; \
  printf '%s\n' \"\$LIST\" | grep -m1 'dbname:'; printf '%s\n' \"\$LIST\" | grep -m1 'Archive created at'; \
  echo \"toc_entries=\$(printf '%s\n' \"\$LIST\" | grep -vc '^;')\"; [ \$rc = 0 ] && sha256sum ./afldb_prod-*.dump") || { echo "$OUT"; die "streamanator verification failed"; }
echo "$OUT"
echo "$OUT" | grep -q 'pg_restore_list_rc=0' && echo "$OUT" | grep -q 'dbname: afldb_prod' || die "pg_restore --list not OK"
MARK=$(echo "$OUT" | tail -1)
case "$MARK" in [0-9a-f]*" "*afldb_prod-*.dump) ;; *) die "no hash line";; esac
echo "$MARK  verified-on-streamanator:/mnt/ssd/$N $(date -u +%FT%TZ)" | $SSH -o BatchMode=yes $PROD "umask 077; cat > $W/offhost.ok && cat $W/offhost.ok" || die "marker write failed"
rm -rf "$L" && echo "workstation staging copy deleted"
echo "OFFHOST OK"
