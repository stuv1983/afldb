#!/usr/bin/env bash
# Overnight 22-23 Dec 2026 (owner-authorised, ISSUE-351 §3B): ONE read-only production session.
# Fed on stdin (bash -s): creates no file on the host. Reads only. DB session forced read-only.
# Credentials: parsed from the checkout .env into PG* variables of this shell only; never printed, never in argv.
{
exec </dev/null
exec > >(sed -u -E 's#://([^:/@ ]+):[^@ ]*@#://\1:<redacted>@#g') 2>&1
REDACT_PID=$!
set -u -o pipefail
export LC_ALL=C GIT_OPTIONAL_LOCKS=0
PC=/home/arm/projects/afldb
REL=/home/arm/afldb-releases
NODE=/home/arm/.nvm/versions/node/v22.23.2/bin/node
PGBIN=/usr/lib/postgresql/16/bin
h() { echo; echo "=== $* ($(date -u +%FT%TZ))"; }

h "1 host identity"
echo "hostname=$(hostname) user=$(id -un)"
for k in /etc/ssh/ssh_host_ed25519_key.pub; do [ -r "$k" ] && ssh-keygen -lf "$k"; done

h "2 serving release (read-only)"
echo "current link: $(readlink "$REL/current" 2>/dev/null || echo none)"
( cd "$PC" && PATH="$(dirname "$NODE"):$PATH" "$NODE" deploy/release.mjs status 2>&1 ); echo "release.mjs status exit=$?"
for id in 7d92042fd110-XWruOm_9nLCSMY8nGPqYU; do
  f="$REL/releases/$id/release.json"
  if [ -r "$f" ]; then
    echo "release.json sha256=$(sha256sum "$f" | cut -c1-64) id=$id"
    "$NODE" -e '
      const j = require(process.argv[1]);
      const pick = (v) => v === undefined ? "absent" : JSON.stringify(v);
      console.log("migrationHead=" + (typeof j.migrationHead === "string" ? j.migrationHead : "absent"));
      console.log("migrationLedger=" + pick(j.migrationLedger));
      console.log("siteDesign=" + pick(j.siteDesign));
      console.log("commit=" + pick(j.commit ?? j.revision ?? j.sha));
    ' "$f"
  else
    echo "release.json NOT readable for $id"
  fi
done

h "3 database identity and migration ledger (afldb_backup role, read-only session)"
RE='^([a-z]+)://([^:@/]+)(:([^@]*))?@([^/:?]+)(:([0-9]+))?/([^?]+).*$'
v=$(sed -n 's/^AFLDB_BACKUP_DATABASE_URL=//p' "$PC/.env" | tail -1 | sed 's/^"\(.*\)"$/\1/')
if [[ "$v" =~ $RE ]]; then
  export PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[5]} PGPORT=${BASH_REMATCH[7]:-5432} PGDATABASE=${BASH_REMATCH[8]}
  PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}"); export PGPASSWORD PGCONNECT_TIMEOUT=10
  unset v BASH_REMATCH
  echo "credential parsed: user=$PGUSER host=$PGHOST port=$PGPORT db=$PGDATABASE (password not printed)"
  export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=30000 -c lock_timeout=2000' PGAPPNAME=afldb-overnight-ro-ledger
  "$PGBIN/psql" -X -q -At -F ' | ' -P pager=off <<'SQL'
SELECT 'transaction_read_only', current_setting('transaction_read_only');
SELECT 'identity', current_database(), current_user, (SELECT oid::text FROM pg_database WHERE datname=current_database()), (SELECT system_identifier::text FROM pg_control_system()), current_setting('cluster_name'), current_setting('server_version');
SELECT 'ledger', count(*), max(name COLLATE "C") FROM afldb_meta.schema_migrations;
SELECT 'ledger_last3', name FROM afldb_meta.schema_migrations ORDER BY name COLLATE "C" DESC LIMIT 3;
SELECT 'ledger_names_digest', encode(sha256(convert_to(string_agg(name || E'\n', '' ORDER BY name COLLATE "C"), 'UTF8')), 'hex') FROM afldb_meta.schema_migrations;
SQL
  echo "psql exit=$?"
  unset PGPASSWORD PGUSER PGHOST PGPORT PGDATABASE PGOPTIONS
else
  unset v; echo "AFLDB_BACKUP_DATABASE_URL not parseable (value not printed)"
fi
echo; echo "=== END $(date -u +%FT%TZ)"
exec 1>&- 2>&-
wait "$REDACT_PID" 2>/dev/null
}
