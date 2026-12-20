#!/usr/bin/env bash
# ISSUE-404 S7 re-rehearsal of packet 02-coach with the S6-02 actor role guard (head b3093663).
# Private cluster on a fresh disposable workspace; read-only dump of afldb_dev; afldb_dev is never written.
# Usage: bash rr.sh <setup|run|prod|teardown>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W=/mnt/ssd/afldb-i404-rr-20261221
PGB=/usr/lib/postgresql/16/bin
PORT=55443
SHA=b3093663
DB=afldb_i404_rr_rehearsal
R="$W/repo/docs/v2/evidence/issue-404-406-20261220/data-repair"
O="$W/res"
case "$W" in /mnt/ssd/afldb-i404-rr-*) ;; *) echo REFUSE; exit 4;; esac
fp() { # $1 label, $2 db
  local d="${2:-$DB}" sqlf="$O/fp.sql"; : > "$sqlf"; local first=1
  for t in hall_of_fame coaches match_coaches players data_overrides data_edits player_link_resolutions auth_users auth_sessions admin_invites; do
    [ $first = 1 ] || echo "UNION ALL" >> "$sqlf"; first=0
    echo "SELECT '$t', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM $t t" >> "$sqlf"
  done
  echo ";" >> "$sqlf"
  "$PGB/psql" -X -At -F '|' -d "$d" -f "$sqlf" > "$O/fp-$1.txt"
  echo "== fp $1"; cat "$O/fp-$1.txt"
}
run() { # $1 label, $2 db, then psql args
  local lab="$1" d="$2"; shift 2; echo "######## $lab ($d)"
  "$PGB/psql" -X -v ON_ERROR_STOP=1 -v "expected_db=$d" -d "$d" "$@" > "$O/$lab.txt" 2>&1; local rc=$?
  echo "rc=$rc"; grep -E "NOTICE|STOP|ERROR|APPLIED|VERIFIED|CREATED|ROLLED|ABSENT|REMOVED|ALREADY|NOTHING" "$O/$lab.txt" | sed 's/^psql:[^ ]* //' | cut -c1-300; return 0
}
pgenv() { PW="$(cat "$W/pgpass.txt")"; export PGHOST=127.0.0.1 PGPORT=$PORT PGPASSWORD="$PW"; }
case "${1:?phase}" in
setup)
  if [ -e "$W" ]; then echo "REFUSE exists"; exit 4; fi
  if ss -ltnH "sport = :$PORT" | grep -q .; then echo "REFUSE port $PORT in use"; exit 4; fi
  mkdir -m 700 "$W" "$W/log" "$W/res" "$W/sock" "$W/dump"
  cd "$W"; git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git repo
  cd repo; git -c advice.detachedHead=false checkout --quiet --detach "$SHA"; echo "HEAD $(git rev-parse HEAD)"
  grep -c "a.role <> 'super_admin'" "$R/02-coach-apply.sql" "$R/02-coach-rollback.sql" "$R/02-coach-PROD-apply.sql" "$R/02-coach-PROD-rollback.sql"
  umask 077; head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$W/pgpass.txt"
  "$PGB/initdb" -D "$W/pgdata" -U afldb_super --auth-host=scram-sha-256 --auth-local=scram-sha-256 --pwfile="$W/pgpass.txt" -E UTF8 --locale=C.UTF-8 > "$W/log/initdb.txt" 2>&1
  cat >> "$W/pgdata/postgresql.conf" <<EOF
listen_addresses = '127.0.0.1'
port = $PORT
unix_socket_directories = '$W/sock'
fsync = off
synchronous_commit = off
full_page_writes = off
shared_buffers = 512MB
cluster_name = 'afldb_i404_rr'
logging_collector = off
EOF
  "$PGB/pg_ctl" -D "$W/pgdata" -l "$W/log/pg.log" -w start > "$W/log/pg-start.txt" 2>&1; echo "pg pid $(head -1 "$W/pgdata/postmaster.pid")"
  pgenv; export PGUSER=afldb_super
  eval "$(node -e '
    const fs=require("fs"); const t=fs.readFileSync("/home/arm/projects/afldb/.env","utf8");
    const m=t.match(/^AFLDB_BACKUP_DATABASE_URL=(.*)$/m); const u=new URL(m[1].trim().replace(/^["\x27]|["\x27]$/g,""));
    const q=(s)=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
    console.log("DEVH="+q(u.hostname)+" DEVP="+q(u.port||"5432")+" DEVU="+q(decodeURIComponent(u.username))+" DEVW="+q(decodeURIComponent(u.password))+" DEVD="+q(u.pathname.slice(1)));
  ')"
  [ "$DEVD" = afldb_dev ] || { echo "REFUSE dev db $DEVD"; exit 4; }
  echo "dump start $(date -u +%FT%TZ)"
  PGHOST="$DEVH" PGPORT="$DEVP" PGUSER="$DEVU" PGPASSWORD="$DEVW" PGDATABASE="$DEVD" PGOPTIONS='-c default_transaction_read_only=on' "$PGB/pg_dump" -Fc -f "$W/dump/afldb_dev.dump"
  echo "dump rc=$? end $(date -u +%FT%TZ)"; unset DEVW
  "$PGB/pg_restore" -s -f "$W/dump/schema.sql" "$W/dump/afldb_dev.dump"
  ROLES="$(grep -oE "(OWNER TO|TO|FOR ROLE) \"?[a-z_][a-z0-9_]*\"?" "$W/dump/schema.sql" | awk '{print $NF}' | tr -d '"' | grep -vE '^(PUBLIC|public|CURRENT_USER|SESSION_USER|CURRENT_ROLE)$' | sort -u | tr '\n' ' ')"
  for r in $ROLES afldb_owner afldb_app afldb_import afldb_auth afldb_backup; do
    "$PGB/psql" -X -d postgres -Atc "select 1 from pg_roles where rolname='$r'" | grep -q 1 || "$PGB/psql" -X -d postgres -qc "CREATE ROLE $r LOGIN PASSWORD '$PW'"
  done
  "$PGB/psql" -X -d postgres -qc "ALTER ROLE afldb_owner CREATEROLE CREATEDB"
  "$PGB/psql" -X -d postgres -qc "CREATE DATABASE $DB OWNER afldb_owner"
  "$PGB/pg_restore" --no-owner --role=afldb_owner -d "$DB" -j 4 "$W/dump/afldb_dev.dump" > "$W/log/restore.txt" 2>&1; echo "restore rc=$?"; tail -3 "$W/log/restore.txt"
  "$PGB/psql" -X -d "$DB" -Atc "select (select count(*) from hall_of_fame),(select count(*) from match_coaches),(select count(*) from auth_users),(select count(*) from data_overrides),(select count(*) from data_edits)"
  echo SETUP-DONE ;;
run)
  pgenv; export PGUSER=afldb_owner
  fp pre
  run a-actor "$DB" -f "$R/00-actor-apply.sql"
  run a-hof "$DB" -f "$R/01-hof-apply.sql"
  fp base02
  run c-verify-pre "$DB" -f "$R/02-coach-verify.sql"
  # negative role guard on a clone of the base02 state
  "$PGB/psql" -X -d postgres -qc "CREATE DATABASE afldb_i404_rrneg_rehearsal TEMPLATE $DB OWNER afldb_owner" && echo "neg clone created"
  NEG=afldb_i404_rrneg_rehearsal
  "$PGB/psql" -X -d "$NEG" -qc "UPDATE auth_users SET role='admin' WHERE email='system-data-corrections@afldb.com'"
  fp neg-before "$NEG"
  run n-coach-apply-roleadmin "$NEG" -f "$R/02-coach-apply.sql"
  fp neg-after "$NEG"; cmp -s "$O/fp-neg-before.txt" "$O/fp-neg-after.txt" && echo "NEG: fingerprints identical (zero writes)"
  "$PGB/psql" -X -d "$NEG" -qc "UPDATE auth_users SET role='contributor' WHERE email='system-data-corrections@afldb.com'"
  run n-coach-apply-rolecontrib "$NEG" -f "$R/02-coach-apply.sql"
  fp neg-after2 "$NEG"; cmp -s "$O/fp-neg-before.txt" <(sed 's/x/x/' "$O/fp-neg-after2.txt") ; diff <(grep -v '^auth_users' "$O/fp-neg-before.txt") <(grep -v '^auth_users' "$O/fp-neg-after2.txt") && echo "NEG2: non-actor fingerprints identical (zero writes)"
  # rollback guard with a wrong role: apply on clone first with correct role, then flip role and attempt rollback
  "$PGB/psql" -X -d "$NEG" -qc "UPDATE auth_users SET role='super_admin' WHERE email='system-data-corrections@afldb.com'"
  run n-coach-apply-ok "$NEG" -f "$R/02-coach-apply.sql"
  "$PGB/psql" -X -d "$NEG" -qc "UPDATE auth_users SET role='admin' WHERE email='system-data-corrections@afldb.com'"
  fp neg-rb-before "$NEG"
  run n-coach-rollback-roleadmin "$NEG" -f "$R/02-coach-rollback.sql"
  fp neg-rb-after "$NEG"; cmp -s "$O/fp-neg-rb-before.txt" "$O/fp-neg-rb-after.txt" && echo "NEG-RB: fingerprints identical (zero writes)"
  # main sequence
  run c-apply-1 "$DB" -f "$R/02-coach-apply.sql"
  fp applied
  run c-verify-post "$DB" -f "$R/02-coach-verify.sql"
  run c-apply-2 "$DB" -f "$R/02-coach-apply.sql"
  fp reapplied; cmp -s "$O/fp-applied.txt" "$O/fp-reapplied.txt" && echo "REPEAT: fingerprints identical (zero writes)"
  run c-rollback-1 "$DB" -f "$R/02-coach-rollback.sql"
  fp rolledback; cmp -s "$O/fp-base02.txt" "$O/fp-rolledback.txt" && echo "ROLLBACK: fingerprints equal the pre-02 state"
  run c-rollback-2 "$DB" -f "$R/02-coach-rollback.sql"
  fp rolledback2; cmp -s "$O/fp-base02.txt" "$O/fp-rolledback2.txt" && echo "ROLLBACK REPEAT: fingerprints still equal the pre-02 state"
  run c-apply-3 "$DB" -f "$R/02-coach-apply.sql"
  fp reapplied3; cmp -s "$O/fp-applied.txt" <(cat "$O/fp-reapplied3.txt") && echo "RE-APPLY after rollback: identical to first apply" || echo "RE-APPLY after rollback: differs from first apply (expected only if ids/timestamps are in the row json)"
  run c-rollback-3 "$DB" -f "$R/02-coach-rollback.sql"
  run h-rollback "$DB" -f "$R/01-hof-rollback.sql"
  run a-rollback "$DB" -f "$R/00-actor-rollback.sql"
  fp post; cmp -s "$O/fp-pre.txt" "$O/fp-post.txt" && echo "FULL CYCLE: fingerprints equal the restored DEV copy"
  echo RUN-DONE ;;
prod)
  pgenv; export PGUSER=afldb_owner
  "$PGB/psql" -X -d postgres -qc "CREATE DATABASE afldb_prod TEMPLATE $DB OWNER afldb_owner" && echo "prod stand-in created (private cluster, copy of DEV)"
  P=afldb_prod
  fp p-pre "$P"
  run p-actor "$P" -v production_packet_approved=yes -f "$R/00-actor-PROD-apply.sql"
  run p-hof "$P" -v production_packet_approved=yes -f "$R/01-hof-PROD-apply.sql"
  fp p-base02 "$P"
  "$PGB/psql" -X -d "$P" -qc "UPDATE auth_users SET role='admin' WHERE email='system-data-corrections@afldb.com'"
  run p-coach-roleadmin "$P" -v production_packet_approved=yes -f "$R/02-coach-PROD-apply.sql"
  "$PGB/psql" -X -d "$P" -qc "UPDATE auth_users SET role='super_admin' WHERE email='system-data-corrections@afldb.com'"
  fp p-base02b "$P"; diff <(grep -v '^auth_users' "$O/fp-p-base02.txt") <(grep -v '^auth_users' "$O/fp-p-base02b.txt") && echo "P-NEG: non-actor fingerprints identical"
  run p-coach-1 "$P" -v production_packet_approved=yes -f "$R/02-coach-PROD-apply.sql"
  fp p-applied "$P"
  run p-coach-2 "$P" -v production_packet_approved=yes -f "$R/02-coach-PROD-apply.sql"
  fp p-reapplied "$P"; cmp -s "$O/fp-p-applied.txt" "$O/fp-p-reapplied.txt" && echo "P-REPEAT: identical"
  run p-coach-rb-1 "$P" -v production_packet_approved=yes -f "$R/02-coach-PROD-rollback.sql"
  fp p-rb "$P"; diff <(grep -v '^auth_users' "$O/fp-p-base02.txt") <(grep -v '^auth_users' "$O/fp-p-rb.txt") && echo "P-ROLLBACK: non-actor fingerprints equal the pre-02 state"
  run p-coach-rb-2 "$P" -v production_packet_approved=yes -f "$R/02-coach-PROD-rollback.sql"
  echo PROD-DONE ;;
teardown)
  pgenv
  "$PGB/pg_ctl" -D "$W/pgdata" -m fast -w stop; sleep 1
  pgrep -u arm -f "$W/pgdata" >/dev/null && { echo "postgres still running"; exit 5; }
  ss -ltnH "sport = :$PORT" | grep -q . && { echo "port still bound"; exit 5; }
  tar -C "$W" -czf "/home/arm/i404-rr-res-20261221.tgz" res && sha256sum /home/arm/i404-rr-res-20261221.tgz
  rm -rf --one-file-system "$W"; [ -e "$W" ] && echo "workspace remains" || echo "workspace removed"
  ;;
esac
