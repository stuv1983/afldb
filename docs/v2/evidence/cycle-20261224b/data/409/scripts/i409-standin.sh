#!/usr/bin/env bash
# ISSUE-409 rehearsal only: a PRIVATE cluster (127.0.0.1:55931) holding a restore of the fresh DEV dump, its database renamed to `afldb_dev`, so that
# i409-dev.sh runs its real NON-rehearsal path (sealed backup evidence, approval, apply, state, rollback) unchanged. Never connects to shared DEV.
#   up        cluster, roles, restore, privileges, rename; writes the profile env file (mode 600) and identity file
#   digests   tool-independent digests of everything the write must preserve or change (rehearsal_helper queries, on a rename-tolerant connection)
#   down      stop the cluster
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; CO=$W/co; ROOT=$W/standin-pg; PORT=55931; BIN=/usr/lib/postgresql/16/bin; DB=afldb_v2_i409standin_test
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" AFLDB_V2_PG_ROOT=$ROOT AFLDB_V2_PG_BIN=$BIN AFLDB_V2_PG_PORT=$PORT
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
IR() { (cd "$CO" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | strip; return "${PIPESTATUS[0]}"; }
SU() { PGPASSWORD=$(cat "$ROOT/secrets/superuser.pw") "$BIN/psql" -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p $PORT -U afldb_v2_super "$@"; }
case "$1" in
up)
  DUMP=$(ls "$W"/backup-dev/afldb_dev-*.dump); SHA=$(sha256sum "$DUMP" | cut -d' ' -f1)
  IR init >/dev/null && IR start && IR roles && IR create-db $DB || exit 1
  IR run $DB -- node docs/v2/evidence/issue350-readiness-20261221/scripts/restore-dump.mjs "$DUMP" "$SHA" | grep pg_restore || exit 1
  IR run $DB -- node --import tsx tools/db/privileges.ts --target test >/dev/null; echo "privileges rc=$?"
  SU -d postgres -c "ALTER DATABASE $DB RENAME TO afldb_dev" -c "COMMENT ON DATABASE afldb_dev IS NULL" || exit 1
  node -e '
    const fs=require("fs"),r=JSON.parse(fs.readFileSync(process.argv[1]+"/secrets/roles.json"));
    const d=(u,h)=>`postgresql://${u}:${encodeURIComponent(r[u])}@${h}:'$PORT'/afldb_dev`;
    fs.writeFileSync(process.argv[2],[["DATABASE_URL",d("afldb_app","localhost")],["AFLDB_IMPORT_DATABASE_URL",d("afldb_import","127.0.0.1")],["AFLDB_AUTH_DATABASE_URL",d("afldb_auth","localhost")],
      ["AFLDB_BACKUP_DATABASE_URL",d("afldb_backup","localhost")],["AFLDB_OWNER_DATABASE_URL",d("afldb_owner","127.0.0.1")]].map(x=>x.join("=")).join("\n")+"\n",{mode:0o600});' "$ROOT" "$W/standin.env"
  SU -d afldb_dev -c "SELECT 'XPORT=$PORT XSYS='||(SELECT system_identifier FROM pg_control_system())||' XOID='||oid||' XCLUSTER='||current_setting('cluster_name') FROM pg_database WHERE datname='afldb_dev'" | tr ' ' '\n' > "$W/standin.id"
  cat "$W/standin.id"; echo STANDIN-UP ;;
digests) SU -d afldb_dev -F ' ' <<'SQL'
SET default_transaction_read_only=on; SET TimeZone='UTC';
SELECT 'match_coaches_not_2026', count(*), md5(string_agg(row(m.*)::text,'|' ORDER BY m.match_id,m.club_id)) FROM match_coaches m JOIN matches x ON x.id=m.match_id WHERE x.season<>2026;
SELECT 'match_coaches_2026', count(*), md5(coalesce(string_agg(row(m.*)::text,'|' ORDER BY m.match_id,m.club_id),'')) FROM match_coaches m JOIN matches x ON x.id=m.match_id WHERE x.season=2026;
SELECT 'coaches', count(*), md5(string_agg(row(c.*)::text,'|' ORDER BY c.id)) FROM coaches c;
SELECT 'matches', count(*), md5(string_agg(row(c.*)::text,'|' ORDER BY c.id)) FROM matches c;
SELECT 'import_batches', count(*), md5(string_agg(row(c.*)::text,'|' ORDER BY c.id)) FROM import_batches c;
SELECT 'data_overrides', count(*), md5(string_agg(row(c.*)::text,'|' ORDER BY c.id)) FROM data_overrides c;
SELECT 'data_issues', count(*), md5(coalesce(string_agg(row(c.*)::text,'|' ORDER BY c.id),'')) FROM data_issues c;
SELECT 'data_edits', count(*), md5(string_agg(row(c.*)::text,'|' ORDER BY c.id)) FROM data_edits c;
SQL
  ;;
down) IR stop ;;
esac
