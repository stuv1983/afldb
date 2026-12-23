#!/usr/bin/env bash
# Stream Q: READ-ONLY reads of shared DEV afldb_dev (owner role, default_transaction_read_only=on, the DSN parsed from
# DEV's .env into PG* variables of this process only; nothing secret in argv or output). One phase per call:
#   bash devro.sh ledger | census | fp <label> | admins <label> | grants <label> | objects <label> | state
# Output goes to stdout and $Q/evidence/dev/<phase>-<label>.txt. Writes nothing to DEV.
set -euo pipefail
umask 077
Q=/mnt/ssd/afldb-cycle-20261223b/Q
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
LIVE=/home/arm/projects/afldb
PGB=/usr/lib/postgresql/16/bin
O=$Q/evidence/dev; mkdir -p "$O"
PHASE="${1:?phase}"; L="${2:-now}"
# Q_ISO=1: the same reads against an ISOLATED copy, run under `isolated-pg.ts run <afldb_v2_*_test> --`; the owner DSN
# comes from that process's AFLDB_OWNER_DATABASE_URL and the name must be a disposable afldb_v2_*_test database.
pgown() {
  if [ -n "${Q_ISO:-}" ]; then
    eval "$(node -e '
      const u=new URL(process.env.AFLDB_OWNER_DATABASE_URL||"postgresql://x@127.0.0.1/none");
      const q=(s)=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
      console.log("export PGHOST="+q(u.hostname)+" PGPORT="+q(u.port||"5432")+" PGUSER="+q(decodeURIComponent(u.username))+" PGPASSWORD="+q(decodeURIComponent(u.password))+" PGDATABASE="+q(u.pathname.slice(1)));')"
    [[ "$PGDATABASE" =~ ^afldb_v2_[a-z0-9_]+_test$ ]] && [ "$PGHOST" = 127.0.0.1 ] || { echo "REFUSE: not an isolated test database"; exit 4; }
    O=$Q/evidence/iso/$PGDATABASE; mkdir -p "$O"
  else
  eval "$(node -e '
    const fs=require("fs"); const t=fs.readFileSync(process.argv[1],"utf8");
    const m=t.match(/^AFLDB_OWNER_DATABASE_URL=(.*)$/m); if(!m){console.log("echo REFUSE no owner url; exit 4");process.exit(0);}
    const u=new URL(m[1].trim().replace(/^["\x27]|["\x27]$/g,""));
    const q=(s)=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
    console.log("export PGHOST="+q(u.hostname)+" PGPORT="+q(u.port||"5432")+" PGUSER="+q(decodeURIComponent(u.username))+" PGPASSWORD="+q(decodeURIComponent(u.password))+" PGDATABASE="+q(u.pathname.slice(1)));
  ' "$LIVE/.env")"
  [ "$PGDATABASE" = afldb_dev ] || { echo "REFUSE: owner url names $PGDATABASE"; exit 4; }
  [ "$PGUSER" = afldb_owner ] || { echo "REFUSE: owner url user is $PGUSER"; exit 4; }
  fi
  export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=600s' PGAPPNAME=afldb-c23b-Q-readonly
  # Q_DET=1: deterministic text output, so fingerprints compare ACROSS servers (UTC, ISO dates, fixed interval/float/bytea
  # forms). Without it each server renders timestamptz in its own TimeZone (comparisons on one server are unaffected).
  [ -n "${Q_DET:-}" ] && PGOPTIONS="$PGOPTIONS -c TimeZone=UTC -c DateStyle=ISO,MDY -c IntervalStyle=postgres -c extra_float_digits=1 -c bytea_output=hex"
  true
}
PSQL() { "$PGB/psql" -X -v ON_ERROR_STOP=1 -At -F '|' "$@"; }
pgown
case "$PHASE" in
  ledger)
    { date -u +%FT%TZ
      PSQL -c "SELECT current_database(), current_user, current_setting('transaction_read_only'), count(*), max(name) FROM afldb_meta.schema_migrations"
      PSQL -c "SELECT name, checksum FROM afldb_meta.schema_migrations ORDER BY name DESC LIMIT 3"
      PSQL -c "SELECT 'ledger-digest', md5(string_agg(name||':'||checksum, ',' ORDER BY name)) FROM afldb_meta.schema_migrations"
      PSQL -c "SELECT 'data_issue_adjudications regclass', coalesce(to_regclass('public.data_issue_adjudications')::text, 'ABSENT'),
                      'functions', (SELECT count(*) FROM pg_proc WHERE proname IN ('refuse_data_issue_adjudication_mutation','check_data_issue_adjudication_reopen')),
                      'registry', (SELECT count(*) FROM afldb_meta.app_readable_tables WHERE name='data_issue_adjudications')"
    } | tee "$O/ledger-$L.txt" ;;
  census)
    SQLF="$Q/scripts/census.sql"
    { date -u +%FT%TZ; PSQL -f "$SQLF"; } | tee "$O/census-$L.txt" ;;
  fp)
    # Every ordinary table: row count and two independent 60-bit lanes of the sum of md5(row text) (order-independent,
    # no sort). Equal before/after = byte-identical rows with overwhelming probability. Auth and beta tables (credentials,
    # sessions, addresses) print their row count only: no digest of them is ever written (review RQ HIGH-1).
    { date -u +%FT%TZ
      PSQL <<'SQL'
BEGIN READ ONLY;
SELECT format(CASE WHEN n.nspname = 'public' AND c.relname IN ('admin_invites','auth_audit_log','auth_sessions','auth_users','beta_access_codes','beta_allowed_emails','beta_join_requests','beta_login_tokens')
                     THEN 'SELECT %L, count(*), ''REDACTED'' FROM %I.%I x'
                     ELSE 'SELECT %L, count(*), coalesce(sum((''x''||substr(md5(x::text),1,15))::bit(60)::bigint),0), coalesce(sum((''x''||substr(md5(x::text),16,15))::bit(60)::bigint),0) FROM %I.%I x' END,
              n.nspname||'.'||c.relname, n.nspname, c.relname)
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog','information_schema','pg_toast') AND n.nspname NOT LIKE 'pg_temp%'
 ORDER BY n.nspname, c.relname \gexec
ROLLBACK;
SQL
    } > "$O/fp-$L.txt"; echo "fp $L: $(grep -c "|" "$O/fp-$L.txt") tables -> $O/fp-$L.txt; sha256 $(tail -n +2 "$O/fp-$L.txt" | sha256sum | cut -c1-16)" ;;
  admins)
    # Per-account facts only (id, role, disabled, active sessions). No digest of auth_users is written (review RQ HIGH-1).
    PSQL -c "SELECT id, role, disabled_at IS NOT NULL AS disabled, (SELECT count(*) FROM auth_sessions s WHERE s.user_id=a.id AND s.revoked_at IS NULL AND s.expires_at > now()) AS active_sessions FROM auth_users a ORDER BY id" > "$O/admins-$L.txt"
    cat "$O/admins-$L.txt" ;;
  grants|objects)
    SQLF="$Q/scripts/grants.sql"
    { date -u +%FT%TZ; PSQL -f "$SQLF"; } | tee "$O/grants-$L.txt" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
