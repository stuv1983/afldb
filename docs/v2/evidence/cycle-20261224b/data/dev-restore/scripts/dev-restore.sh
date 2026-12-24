#!/usr/bin/env bash
# DEV adaptation of docs/backup-restore.md section 6 Procedure A (candidate first, then a rename swap). OPERATOR-RUN. It is the rollback of the ISSUE-419 DEV
# writers and the last-resort rollback of the ISSUE-409 correction. Rehearsed on a private stand-in only; never run on shared DEV by Claude.
#   dev-restore.sh facts <db> <new file>                read-only fingerprint of one database, taken before AND after the dump: equal means the dump has it too
#   dev-restore.sh candidate <dump> <sha256> <facts>    NEW database afldb_dev_restore_<stamp>: restore, grants, and its fingerprint must equal <facts>
#   dev-restore.sh swap <stamp>                         afldb_dev -> afldb_dev_replaced_<stamp>, candidate -> afldb_dev (refuses while anything is connected)
#   dev-restore.sh unswap <stamp>                       the exact reverse, for as long as afldb_dev_replaced_<stamp> exists
# No phase drops anything. Superuser statements go through DR_SU (default: sudo -u postgres psql); everything else through the .env DSNs, whose passwords only
# ever travel in the environment. DR_ENV = the env file (default the DEV checkout's .env); DR_APP = a checkout or release with tools/db/privileges.ts.
set -u -o pipefail; umask 077
ENVF=${DR_ENV:-/home/arm/projects/afldb/.env}; APP=${DR_APP:-/home/arm/projects/afldb}; BIN=/usr/lib/postgresql/16/bin
read -r -a SU <<< "${DR_SU:-sudo -u postgres psql}"
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"; unset NODE_OPTIONS NODE_PATH
stop() { echo "STOP: $*" >&2; exit 2; }
su_sql() { "${SU[@]}" -X -q -At -v ON_ERROR_STOP=1 "$@"; }
# as <ENV NAME> <database> <command...>: PG* environment from that DSN, with the database replaced
as() { local n=$1 db=$2 d re='^postgres(ql)?://([^:/@]+):([^@]*)@([^:/]+):?([0-9]*)/'; shift 2
  d=$(grep -m1 "^$n=" "$ENVF" | cut -d= -f2-); d=${d%\"}; d=${d#\"}; [[ $d =~ $re ]] || stop "$n missing or not a postgres DSN"
  ( printf -v PGPASSWORD '%b' "${BASH_REMATCH[3]//\%/\\x}"; export PGPASSWORD PGUSER="${BASH_REMATCH[2]}" PGHOST="${BASH_REMATCH[4]}" PGPORT="${BASH_REMATCH[5]:-5432}" PGDATABASE="$db"; "$@" ); }
ident() { [[ $1 =~ ^afldb_dev(_(restore|replaced)_[0-9]{8}t[0-9]{6})?$ ]] || stop "refused database name: $1"; }
facts() { ident "$1"; as AFLDB_BACKUP_DATABASE_URL "$1" env PGOPTIONS='-c default_transaction_read_only=on -c TimeZone=UTC' "$BIN/psql" -X -q -At -F ' ' -v ON_ERROR_STOP=1 <<'SQL'
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT 'ledger', count(*), max(name) FROM afldb_meta.schema_migrations;
SELECT 'db', pg_get_userbyid(datdba), pg_encoding_to_char(encoding), datcollate, datctype FROM pg_database WHERE datname=current_database();
SELECT 'schema', nspname, pg_get_userbyid(nspowner), coalesce((SELECT string_agg(a::text,',' ORDER BY a::text COLLATE "C") FROM unnest(nspacl) a),'-') FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname<>'information_schema' ORDER BY 2;
SELECT 'ext', extname, extversion FROM pg_extension ORDER BY 2;
SELECT 'rel', n.nspname||'.'||c.relname, c.relkind, pg_get_userbyid(c.relowner), md5(coalesce((SELECT string_agg(a::text,',' ORDER BY a::text COLLATE "C") FROM unnest(c.relacl) a),'-')) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND c.relkind IN ('r','v','m','S','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE "C";
SELECT 'rows', n.nspname||'.'||c.relname, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', n.nspname, c.relname), false, true, '')))[1]::text FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND c.relkind IN ('r','m') ORDER BY (n.nspname||'.'||c.relname) COLLATE "C";
SELECT 'constraints', count(*), md5(string_agg(conrelid::regclass::text||conname||pg_get_constraintdef(oid),'|' ORDER BY conrelid::regclass::text COLLATE "C", conname)) FROM pg_constraint WHERE connamespace::regnamespace::text !~ '^pg_|information_schema';
SELECT 'triggers', count(*), md5(string_agg(pg_get_triggerdef(oid),'|' ORDER BY pg_get_triggerdef(oid) COLLATE "C")) FROM pg_trigger WHERE NOT tgisinternal;
SELECT 'functions', count(*), md5(string_agg(p.oid::regprocedure::text||md5(prosrc)||coalesce((SELECT string_agg(a::text,',' ORDER BY a::text COLLATE "C") FROM unnest(proacl) a),'-'),'|' ORDER BY p.oid::regprocedure::text COLLATE "C")) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid=p.oid AND d.deptype='e');
SELECT 'indexes', count(*), md5(string_agg(indexdef,'|' ORDER BY indexdef COLLATE "C")) FROM pg_indexes WHERE schemaname !~ '^pg_|information_schema';
SELECT 'sequences', count(*), md5(string_agg(schemaname||'.'||sequencename||'='||coalesce(last_value::text,'-'),'|' ORDER BY schemaname, sequencename)) FROM pg_sequences;
COMMIT;
SQL
}
sessions() { su_sql -d postgres -c "SELECT count(*) FROM pg_stat_activity WHERE datname='$1'"; }
exists() { [ "$(su_sql -d postgres -c "SELECT count(*) FROM pg_database WHERE datname='$1'")" = 1 ]; }
case "${1:-}" in
facts) [ $# = 3 ] || stop "facts <db> <new file>"; [ ! -e "$3" ] || stop "$3 exists: a fingerprint is never overwritten"; facts "$2" > "$3" || stop "facts failed"; [ -s "$3" ] || stop "empty facts"; echo "FACTS-OK $2 lines=$(wc -l < "$3") ledger=$(sed -n 's/^ledger //p' "$3")" ;;
candidate) [ $# = 4 ] || stop "candidate <dump> <sha256> <facts>"; DUMP=$2; FACTS=$4; [ -s "$FACTS" ] || stop "facts file missing"
  [ "$(sha256sum "$DUMP" | cut -d' ' -f1)" = "$3" ] || stop "dump digest differs"
  STAMP=$(date -u +%Y%m%dt%H%M%S); C=afldb_dev_restore_$STAMP; ident "$C"; exists "$C" && stop "$C exists"
  o=$(grep -m1 '^AFLDB_OWNER_DATABASE_URL=' "$ENVF" | cut -d= -f2-); o=${o%\"}; o=${o#\"}
  [[ $o =~ ^(postgres(ql)?://[^/]+/)afldb_dev(\?.*)?$ ]] || stop "AFLDB_OWNER_DATABASE_URL does not name afldb_dev: nothing was created"
  o="${BASH_REMATCH[1]}$C${BASH_REMATCH[3]:-}"   # the grants run on the candidate and on nothing else
  echo "candidate $C"
  su_sql -d postgres -c "CREATE DATABASE $C OWNER afldb_owner" || stop create
  su_sql -d "$C" -c "CREATE EXTENSION pg_trgm" -c "CREATE EXTENSION unaccent" -c "ALTER SCHEMA public OWNER TO afldb_owner" || stop extensions
  as AFLDB_OWNER_DATABASE_URL "$C" "$BIN/pg_restore" --dbname="$C" --no-owner --no-comments --jobs=4 --exit-on-error "$DUMP" || stop "pg_restore failed: afldb_dev is untouched; $C is left for inspection"
  ( cd "$APP" && AFLDB_OWNER_DATABASE_URL="$o" node --import tsx tools/db/privileges.ts ) 2>&1 | grep -viE 'postgres(ql)?://|password=' | tail -3; rc=${PIPESTATUS[0]}; unset o; [ "$rc" = 0 ] || stop "privileges rc=$rc"
  su_sql -d "$C" -c 'ANALYZE' || stop analyze
  facts "$C" > "$FACTS.$STAMP" || stop facts
  if diff "$FACTS" "$FACTS.$STAMP" > "$FACTS.$STAMP.diff"; then echo "CANDIDATE-OK $STAMP (fingerprint equal, $(wc -l < "$FACTS") lines)"; else echo "CANDIDATE-DIFFERS $STAMP: $(grep -c '^[<>]' "$FACTS.$STAMP.diff") line(s) in $FACTS.$STAMP.diff"; exit 1; fi ;;
swap|unswap) [ $# = 2 ] || stop "$1 <stamp>"; LIVE=afldb_dev; R=afldb_dev_replaced_$2; C=afldb_dev_restore_$2; ident "$R"; ident "$C"; exists $LIVE || stop "$LIVE missing"
  if [ "$1" = swap ]; then exists "$C" || stop "$C missing"; exists "$R" && stop "$R already exists"; A=$R; B=$C; else exists "$R" || stop "$R missing"; exists "$C" && stop "$C already exists"; A=$C; B=$R; fi
  for d in $LIVE $B; do n=$(sessions "$d"); [ "$n" = 0 ] || stop "$n session(s) still connected to $d: stop the app and both settle timers first"; done
  su_sql -d postgres -c "ALTER DATABASE $LIVE RENAME TO $A" || stop "first rename failed: nothing changed"
  su_sql -d postgres -c "ALTER DATABASE $B RENAME TO $LIVE" || { su_sql -d postgres -c "ALTER DATABASE $A RENAME TO $LIVE" && exists $LIVE && stop "second rename failed: the first was reversed, nothing changed"
    stop "second rename failed AND the first was not reversed: there may be NO afldb_dev now. Keep the app stopped and run as superuser: ALTER DATABASE $A RENAME TO $LIVE"; }
  echo "$(echo "$1" | tr a-z A-Z)-OK: afldb_dev is now the former $B; the former afldb_dev is kept as $A" ;;
*) sed -n '4,8p' "$0"; exit 2 ;;
esac
