#!/usr/bin/env bash
# W-VAL step 1: private cluster + read-only dump of afldb_dev + restore into afldb_i404_val_rehearsal
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W=/mnt/ssd/afldb-i404-val-20261220T1855
PGB=/usr/lib/postgresql/16/bin
PORT=55441
case "$W" in /mnt/ssd/afldb-i404-val-*) ;; *) echo REFUSE; exit 4;; esac
if ss -ltnH "sport = :$PORT" | grep -q .; then echo "REFUSE port $PORT in use"; exit 4; fi
mkdir -m 700 -p "$W/pg" "$W/sock" "$W/dump"
umask 077
# one random password, 0600 file; never printed
if [ ! -s "$W/pgpass.txt" ]; then head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$W/pgpass.txt"; fi
PW="$(cat "$W/pgpass.txt")"
if [ ! -f "$W/pgdata/PG_VERSION" ]; then
  "$PGB/initdb" -D "$W/pgdata" -U afldb_super --auth-host=scram-sha-256 --auth-local=scram-sha-256 --pwfile="$W/pgpass.txt" -E UTF8 --locale=C.UTF-8 > "$W/log/initdb.txt" 2>&1
  cat >> "$W/pgdata/postgresql.conf" <<EOF
listen_addresses = '127.0.0.1'
port = $PORT
unix_socket_directories = '$W/sock'
max_connections = 200
fsync = off
synchronous_commit = off
full_page_writes = off
shared_buffers = 1GB
cluster_name = 'afldb_i404_val'
logging_collector = off
EOF
fi
"$PGB/pg_ctl" -D "$W/pgdata" -l "$W/log/pg.log" -w start > "$W/log/pg-start.txt" 2>&1
echo "pg started: $(head -1 "$W/pgdata/postmaster.pid")"
export PGHOST=127.0.0.1 PGPORT=$PORT PGUSER=afldb_super PGPASSWORD="$PW"
"$PGB/psql" -X -d postgres -Atc "select version()"
# read-only dump of afldb_dev as afldb_backup (credentials parsed in-process, never printed)
if [ ! -s "$W/dump/afldb_dev.dump" ]; then
  eval "$(node -e '
    const fs=require("fs"); const t=fs.readFileSync("/home/arm/projects/afldb/.env","utf8");
    const m=t.match(/^AFLDB_BACKUP_DATABASE_URL=(.*)$/m); const u=new URL(m[1].trim().replace(/^["\x27]|["\x27]$/g,""));
    const q=(s)=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
    console.log("DEVH="+q(u.hostname)+" DEVP="+q(u.port||"5432")+" DEVU="+q(decodeURIComponent(u.username))+" DEVW="+q(decodeURIComponent(u.password))+" DEVD="+q(u.pathname.slice(1)));
  ')"
  [ "$DEVD" = afldb_dev ] || { echo "REFUSE dev db $DEVD"; exit 4; }
  echo "dump start $(date -u +%FT%TZ)"
  PGHOST="$DEVH" PGPORT="$DEVP" PGUSER="$DEVU" PGPASSWORD="$DEVW" PGDATABASE="$DEVD" PGOPTIONS='-c default_transaction_read_only=on' \
    "$PGB/pg_dump" -Fc -f "$W/dump/afldb_dev.dump"
  unset DEVW
  echo "dump end $(date -u +%FT%TZ)"
fi
sha256sum "$W/dump/afldb_dev.dump" | cut -c1-16; stat -c %s "$W/dump/afldb_dev.dump"
# roles referenced by the dump
"$PGB/pg_restore" -s -f - "$W/dump/afldb_dev.dump" > "$W/dump/schema.sql"
ROLES="$(grep -oE "(OWNER TO|TO|FOR ROLE) \"?[a-z_][a-z0-9_]*\"?" "$W/dump/schema.sql" | awk '{print $NF}' | tr -d '"' | grep -vE '^(PUBLIC|public|CURRENT_USER|SESSION_USER|CURRENT_ROLE)$' | sort -u | tr '\n' ' ')"
echo "roles referenced: $ROLES"
for r in $ROLES afldb_owner afldb_app afldb_import afldb_auth afldb_backup; do
  "$PGB/psql" -X -d postgres -Atc "select 1 from pg_roles where rolname='$r'" | grep -q 1 || "$PGB/psql" -X -d postgres -qc "CREATE ROLE $r LOGIN PASSWORD '$PW'"
done
"$PGB/psql" -X -d postgres -qc "ALTER ROLE afldb_owner CREATEROLE"
echo "roles now: $("$PGB/psql" -X -d postgres -Atc "select string_agg(rolname, ',' order by rolname) from pg_roles where rolname !~ '^pg_'")"
DB=afldb_i404_val_rehearsal
"$PGB/psql" -X -d postgres -qc "CREATE DATABASE $DB OWNER afldb_owner"
"$PGB/pg_restore" --no-owner --role=afldb_owner -d "$DB" -j 4 "$W/dump/afldb_dev.dump" > "$W/log/restore.txt" 2>&1 && echo "restore rc=0" || echo "restore rc=$? (see log)"
tail -5 "$W/log/restore.txt"
"$PGB/psql" -X -d "$DB" -Atc "select count(*) from hall_of_fame" -c "select count(*) from coaches" -c "select count(*) from match_coaches" -c "select count(*) from auth_users"
echo S1-DONE
