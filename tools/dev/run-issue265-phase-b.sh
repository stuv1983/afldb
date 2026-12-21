#!/usr/bin/env bash
# tools-ops | Linux private-cluster runner for ISSUE-265 Phase B deadlock tests
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
#
# AFLDB-ISSUE-412 round 2, S8. Runs the 11 Phase B cases of
# tests/integration/settle-promotion-deadlock.test.ts (ISSUE-265 B1-B11) on a FRESH, PRIVATE
# PostgreSQL 16 cluster that this script creates, uses and stops. It replaces the original Windows
# window runner (D:\tmp\issue265\Invoke-Issue265PhaseB.ps1, gone) for Linux. It is NOT that window
# run: it runs on an UNSEEDED, migrated database on a loopback-only cluster, never on the shared
# `afldb_test` (DEV main cluster, port 5432, or the 55432 tunnel).
#
# Why a private cluster is legitimate (plan R2-008): the test's target guard
# (settle-promotion-deadlock.test.ts, TARGET_DB and urlTarget) requires the database to be named
# exactly `afldb_test` at the endpoint THE RUNNER declares, the three declared roles and one server.
# The guard cannot tell a private cluster from the shared one except by that endpoint, so this
# runner is the safeguard, and it is strict:
#   1. It builds all three DSNs itself from a port it was given and a password file it created.
#      The process environment is scrubbed first (every inherited variable is dropped, so no DSN,
#      PG* or AFLDB_* value can leak in) and neither the checkout nor the workspace may hold a .env
#      (migrate.ts, privileges.ts and tests/setup.ts all read one).
#   2. It refuses port 5432, port 55432, a privileged port, any port with a listener, an existing
#      workspace and an existing data directory, before it starts its own postmaster.
#   3. Before it arms the test it proves, on EACH of the three role sessions, that data_directory is
#      this workspace's data directory, that the port is its own, that the cluster carries this run's
#      unique tag (cluster_name, the afldb.run_tag setting and the database comment) and that the
#      three sessions reach one server. Any mismatch aborts before arming. (data_directory is
#      readable only with pg_read_all_settings: it is granted to the three roles of THIS cluster for
#      the proof and revoked again before the test runs.)
#   4. It runs migrations and privileges (tools/db/migrate.ts --target test and
#      tools/db/privileges.ts --target test), never the rebuild (afldb_test is an allowlisted
#      rebuild target) and never a seed. The one thing it adds is the committed reference group
#      the suite's own preflight requires (the `afltables` source row, which no migration creates):
#      it runs the repo's loader, `tools/migration/load_reference_data.py --groups sources`, as
#      afldb_import with this checkout's interpreter (.venv, else python3; the tests/python-interpreter.ts
#      order), the DSN passed in the environment of a subshell. That is the same loader and role the
#      isolated populated lifecycle uses; it upserts the 7 rows of data/reference/sources.json and
#      the run prints which rows it loaded. Nothing else is loaded; if the suite's preflight needs
#      anything beyond committed reference data it fails and that is reported, never hand-inserted.
#   5. It stops the cluster (pg_ctl stop -m fast, then waits on the postmaster) and verifies the
#      port is free. --remove deletes the cluster directory, the secrets, HOME and TMPDIR of this
#      workspace by literal path, and only after the stop and the port check succeeded. The logs and
#      JSON evidence stay in the workspace.
#
# Usage (from the checkout, on Linux, node on PATH, node_modules installed):
#   tools/dev/run-issue265-phase-b.sh --workspace /mnt/ssd/afldb-<id>-phaseb-<UTCstamp> --port <free port> \
#       [--checkout <dir>] [--remove]
#   The workspace directory name must contain "phaseb" and the directory must not exist yet.
#   --checkout defaults to the current directory.
#
# Exit codes: 0 = exactly 11 passed and the run's own evidence is clean; 2 = refused before anything was
# started or any pre-arming proof failed; 1 = the run, the result check or the shutdown failed.
#
# Never prints a DSN or a password. No DSN or password is ever placed in an argument vector: the
# passwords live in 0600 files, psql reads a 0600 PGPASSFILE, and node receives the DSNs through
# exported variables of a subshell. There is no `set -x` and no process listing or pattern kill.
set -euo pipefail
umask 077

me=run-issue265-phase-b
die() { echo "$me: $*" >&2; exit 2; }
usage() {
  echo "usage: tools/dev/run-issue265-phase-b.sh --workspace <new dir containing 'phaseb'> --port <free port> [--checkout <dir>] [--remove]" >&2
  exit 2
}
case $- in *x*) die "refusing to run with xtrace enabled (it would print secrets)" ;; esac

# ---------------------------------------------------------------- arguments
WS=""; PORT=""; CHECKOUT=""; REMOVE=0
while [ $# -gt 0 ]; do
  case $1 in
    --workspace) [ $# -ge 2 ] || usage; WS=$2; shift 2 ;;
    --port) [ $# -ge 2 ] || usage; PORT=$2; shift 2 ;;
    --checkout) [ $# -ge 2 ] || usage; CHECKOUT=$2; shift 2 ;;
    --remove) REMOVE=1; shift ;;
    -h | --help) usage ;;
    *) usage ;;
  esac
done
[ -n "$WS" ] && [ -n "$PORT" ] || usage

# ---------------------------------------------------------------- constants
PGBIN=/usr/lib/postgresql/16/bin
ADMIN=pb_admin                      # superuser of THIS private cluster only
DB=afldb_test
ROLES=(afldb_owner afldb_app afldb_import afldb_backup afldb_auth)
SUITE=tests/integration/settle-promotion-deadlock.test.ts
EXPECT_TESTS=11
VITEST_LIMIT_S=2700                 # the original runner's 45-minute watchdog

# ---------------------------------------------------------------- checks that need no state
NODE_BIN=$(command -v node || true)
[ -n "$NODE_BIN" ] || die "node is not on PATH"
NODE_DIR=$(dirname "$NODE_BIN")
for b in initdb pg_ctl psql postgres; do
  [ -x "$PGBIN/$b" ] || die "$PGBIN/$b is missing (PostgreSQL 16 server binaries are required)"
done
case "$("$PGBIN/postgres" --version)" in *" 16."*) ;; *) die "$PGBIN/postgres is not PostgreSQL 16" ;; esac
for b in openssl timeout date awk grep sed tee; do
  command -v "$b" >/dev/null 2>&1 || die "$b is required"
done

[[ $PORT =~ ^[0-9]+$ ]] || die "--port must be a number"
PORT=$((10#$PORT))
{ [ "$PORT" -ge 1024 ] && [ "$PORT" -le 65535 ]; } || die "port $PORT is outside 1024-65535"
case $PORT in
  5432 | 55432) die "port $PORT is a shared afldb_test endpoint; refused" ;;
esac

port_listening() { # <port>: true when anything listens on it (any address) or accepts on loopback
  local p=$1
  if command -v ss >/dev/null 2>&1; then
    if ss -ltn 2>/dev/null | awk '{print $4}' | grep -E "[:.]${p}\$" >/dev/null; then return 0; fi
  fi
  if (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null; then return 0; fi
  return 1
}
if port_listening "$PORT"; then die "something already listens on port $PORT; refused"; fi

[ -n "$CHECKOUT" ] || CHECKOUT=$PWD
[ -d "$CHECKOUT" ] || die "checkout directory does not exist"
CHECKOUT=$(cd "$CHECKOUT" && pwd -P)
for f in "$SUITE" tools/db/migrate.ts tools/db/privileges.ts tools/maintenance/privileges.sql \
         node_modules/vitest/vitest.mjs node_modules/tsx/dist/cli.mjs node_modules/postgres/package.json; do
  [ -e "$CHECKOUT/$f" ] || die "checkout is incomplete: $f is missing"
done
# .env.example is documentation; every file the tooling or vite could load as environment is refused.
for f in .env .env.local .env.test .env.test.local .env.development .env.development.local; do
  [ ! -e "$CHECKOUT/$f" ] || die "the checkout holds $f; the migrate, privileges and vitest setup read .env files. Refused"
done

case $WS in /*) ;; *) die "--workspace must be an absolute path" ;; esac
WS=${WS%/}
base=${WS##*/}
parent=${WS%/*}
[[ $base == afldb-*phaseb* ]] && [[ $base =~ ^[A-Za-z0-9._-]+$ ]] \
  || die "workspace name '$base' must look like afldb-<id>-phaseb-<stamp> (letters, digits, . _ - only)"
[ -d "$parent" ] || die "workspace parent '$parent' does not exist"
WS="$(cd "$parent" && pwd -P)/$base"
[ ${#WS} -ge 12 ] || die "workspace path is implausibly short"
[ ! -e "$WS" ] || die "workspace '$WS' already exists (a data directory may be in it); refused"
case "$WS/" in "$CHECKOUT"/*) die "the workspace must not be inside the checkout" ;; esac

# ---------------------------------------------------------------- scrub the environment
# Drop EVERY inherited variable (no DSN, PG*, AFLDB_*, NODE_OPTIONS, BASH_ENV can pass through), then set the
# few this script needs. Each child below receives its extra variables through an exported subshell, never argv.
while IFS= read -r name; do
  case $name in PATH | TERM | _ | PWD | OLDPWD | SHLVL) ;; *) unset "$name" 2>/dev/null || true ;; esac
done < <(compgen -e)

# ---------------------------------------------------------------- workspace
mkdir "$WS"
SECRETS=$WS/secrets; PGDATA=$WS/pgdata; LOGS=$WS/logs; HOMEDIR=$WS/home; TMPD=$WS/tmp
mkdir "$SECRETS" "$LOGS" "$HOMEDIR" "$TMPD"
TAG="i265b-$(date -u +%Y%m%dT%H%M%SZ)-$(openssl rand -hex 4)"
CLUSTER_NAME="afldb-i265-phaseb-$TAG"
printf '%s\n' "$TAG" > "$WS/.afldb-i265-phaseb-marker"
exec > >(tee -a "$LOGS/runner.log") 2>&1

export PATH="$PGBIN:$NODE_DIR:/usr/bin:/bin"
export HOME="$HOMEDIR" TMPDIR="$TMPD" LANG=C LC_ALL=C PYTHONDONTWRITEBYTECODE=1

STARTED=0
RC_FINAL=1
echo "$me: workspace=$WS port=$PORT tag=$TAG"
echo "$me: checkout=$CHECKOUT"
echo "$me: started $(date -u +%Y-%m-%dT%H:%M:%SZ)"

# ---------------------------------------------------------------- shutdown and removal
stop_cluster() {
  [ -f "$PGDATA/postmaster.pid" ] || { STARTED=0; return 0; }
  local pid pid_dir
  pid=$(sed -n 1p "$PGDATA/postmaster.pid")
  pid_dir=$(sed -n 2p "$PGDATA/postmaster.pid")
  if [ "$pid_dir" != "$PGDATA" ]; then
    echo "$me: postmaster.pid names '$pid_dir', not this workspace; NOT signalling it" >&2
    return 1
  fi
  "$PGBIN/pg_ctl" -D "$PGDATA" -m fast -w -t 120 stop >"$LOGS/pg_ctl-stop.log" 2>&1 \
    || echo "$me: pg_ctl stop reported a failure (see logs/pg_ctl-stop.log)" >&2
  local i=0
  while kill -0 "$pid" 2>/dev/null && [ "$i" -lt 120 ]; do sleep 1; i=$((i + 1)); done
  if kill -0 "$pid" 2>/dev/null; then
    echo "$me: postmaster $pid is still alive" >&2
    return 1
  fi
  STARTED=0
  echo "$me: cluster stopped (postmaster $pid gone)"
  return 0
}

remove_private_state() {
  # Literal paths only, derived from the validated workspace; never a glob, never above the workspace.
  [ "$(cat "$WS/.afldb-i265-phaseb-marker" 2>/dev/null)" = "$TAG" ] || { echo "$me: marker mismatch; not removing" >&2; return 1; }
  [ "$STARTED" = 0 ] || { echo "$me: cluster not confirmed stopped; not removing" >&2; return 1; }
  if port_listening "$PORT"; then echo "$me: port $PORT still has a listener; not removing" >&2; return 1; fi
  local p
  for p in "$WS/pgdata" "$WS/secrets" "$WS/home" "$WS/tmp"; do
    case $p in
      "$WS"/pgdata | "$WS"/secrets | "$WS"/home | "$WS"/tmp) [ ! -d "$p" ] || rm -rf -- "$p" ;;
      *) echo "$me: refusing to remove '$p'" >&2; return 1 ;;
    esac
  done
  echo "$me: removed the cluster directory, secrets, HOME and TMPDIR of this workspace"
}

cleanup() {
  local rc=$?
  trap - EXIT INT TERM HUP
  set +e
  if [ "$STARTED" = 1 ]; then stop_cluster || rc=1; fi
  if [ "$REMOVE" = 1 ]; then remove_private_state || rc=1; fi
  echo "$me: exit $rc at $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  sleep 1   # let the log tee flush
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

# ---------------------------------------------------------------- secrets (0600, never printed)
for r in "$ADMIN" "${ROLES[@]}"; do openssl rand -hex 24 > "$SECRETS/pw.$r"; done
pw() { local f="$SECRETS/pw.$1"; printf '%s' "$(<"$f")"; }
printf '127.0.0.1:%s:*:%s:%s\n' "$PORT" "$ADMIN" "$(pw "$ADMIN")" > "$SECRETS/pgpass"
chmod 600 "$SECRETS"/*

# ---------------------------------------------------------------- initdb and configuration
[ ! -e "$PGDATA" ] || die "data directory already exists"
"$PGBIN/initdb" -D "$PGDATA" -U "$ADMIN" "--pwfile=$SECRETS/pw.$ADMIN" --auth=scram-sha-256 \
  --encoding=UTF8 --locale=C --no-instructions >"$LOGS/initdb.log" 2>&1 \
  || die "initdb failed (see $LOGS/initdb.log)"
cat >> "$PGDATA/postgresql.conf" <<CONF

# AFLDB ISSUE-265 Phase B private cluster (tools/dev/run-issue265-phase-b.sh). Loopback only; disposable.
listen_addresses = '127.0.0.1'
unix_socket_directories = ''
port = $PORT
cluster_name = '$CLUSTER_NAME'
afldb.run_tag = '$TAG'
timezone = 'Etc/UTC'
log_timezone = 'Etc/UTC'
max_connections = 100
shared_buffers = 256MB
fsync = off
synchronous_commit = off
full_page_writes = off
logging_collector = off
log_min_messages = warning
log_min_error_statement = panic
log_statement = 'none'
CONF
printf '%s\n' '# private Phase B cluster: TCP loopback only, SCRAM only.' \
  'host    all       all   127.0.0.1/32   scram-sha-256' > "$PGDATA/pg_hba.conf"

# Last look at the port immediately before the postmaster starts.
if port_listening "$PORT"; then die "port $PORT acquired a listener before start; refused"; fi
STARTED=1
"$PGBIN/pg_ctl" -D "$PGDATA" -l "$LOGS/postgres.log" -w -t 90 start >"$LOGS/pg_ctl-start.log" 2>&1 \
  || { echo "$me: pg_ctl start failed (see logs/pg_ctl-start.log and logs/postgres.log)" >&2; exit 1; }
[ "$(sed -n 2p "$PGDATA/postmaster.pid")" = "$PGDATA" ] || die "postmaster.pid does not name this data directory"
[ "$(sed -n 4p "$PGDATA/postmaster.pid")" = "$PORT" ] || die "postmaster.pid does not name port $PORT"
echo "$me: private cluster up on 127.0.0.1:$PORT (postmaster $(sed -n 1p "$PGDATA/postmaster.pid"))"

# ---------------------------------------------------------------- provisioning (private superuser)
psql_admin() { # <database>; SQL on stdin; output to logs/provision.log only (never the terminal)
  ( export PGPASSFILE="$SECRETS/pgpass" PGCONNECT_TIMEOUT=15
    exec "$PGBIN/psql" -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U "$ADMIN" -d "$1" ) >>"$LOGS/provision.log" 2>&1
}
provision() {
  psql_admin postgres <<SQL || return 1
CREATE ROLE afldb_owner  LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD '$(pw afldb_owner)';
CREATE ROLE afldb_app    LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD '$(pw afldb_app)';
CREATE ROLE afldb_import LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD '$(pw afldb_import)';
CREATE ROLE afldb_backup LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD '$(pw afldb_backup)';
CREATE ROLE afldb_auth   LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD '$(pw afldb_auth)';
GRANT pg_read_all_data TO afldb_backup;
CREATE DATABASE $DB OWNER afldb_owner;
COMMENT ON DATABASE $DB IS 'afldb-i265-phaseb:$TAG';
SQL
  # The per-database bootstrap of tools/maintenance/00_install_postgres.sh step [4/5].
  psql_admin "$DB" <<'SQL'
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
ALTER SCHEMA public OWNER TO afldb_owner;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT  USAGE  ON SCHEMA public TO afldb_app, afldb_import, afldb_backup, afldb_auth;
GRANT  CREATE ON SCHEMA public TO afldb_owner;
ALTER DEFAULT PRIVILEGES FOR ROLE afldb_owner IN SCHEMA public REVOKE SELECT ON TABLES FROM afldb_app;
ALTER DEFAULT PRIVILEGES FOR ROLE afldb_owner IN SCHEMA public REVOKE SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES FROM afldb_import;
ALTER DEFAULT PRIVILEGES FOR ROLE afldb_owner IN SCHEMA public REVOKE USAGE, SELECT, UPDATE ON SEQUENCES FROM afldb_import;
SQL
}
provision || { echo "$me: provisioning failed (see logs/provision.log)" >&2; exit 1; }
echo "$me: roles and database $DB created"

# DSNs: built here, held in shell variables only, handed to children through exported subshell variables.
dsn() { printf 'postgresql://%s:%s@127.0.0.1:%s/%s' "$1" "$(pw "$1")" "$PORT" "$DB"; }
DSN_OWNER=$(dsn afldb_owner); DSN_IMPORT=$(dsn afldb_import); DSN_AUTH=$(dsn afldb_auth)

# ---------------------------------------------------------------- migrations and privileges (no seed, no rebuild)
echo "$me: db:migrate:test equivalent"
( cd "$CHECKOUT" && export AFLDB_TEST_DATABASE_URL="$DSN_OWNER" \
  && exec node node_modules/tsx/dist/cli.mjs tools/db/migrate.ts --target test ) >"$LOGS/migrate.log" 2>&1 \
  || { echo "$me: migration failed; tail of logs/migrate.log:" >&2; tail -n 25 "$LOGS/migrate.log" >&2; exit 1; }
tail -n 3 "$LOGS/migrate.log"
echo "$me: db:privileges:test equivalent"
( cd "$CHECKOUT" && export AFLDB_TEST_DATABASE_URL="$DSN_OWNER" \
  && exec node node_modules/tsx/dist/cli.mjs tools/db/privileges.ts --target test ) >"$LOGS/privileges.log" 2>&1 \
  || { echo "$me: privileges failed; tail of logs/privileges.log:" >&2; tail -n 25 "$LOGS/privileges.log" >&2; exit 1; }
echo "$me: privileges reconciled"

# ---------------------------------------------------------------- committed reference group the suite requires
# The suite's preflight needs sources.key 'afltables' ('afl_api' comes from migration 077) and refuses without it.
# Loaded with the repo's own loader as afldb_import (the role and loader of tests/integration/isolated-populated-lifecycle.test.ts),
# group `sources` only. AFLDB_SKIP_DOTENV keeps the loader from reading a .env; the DSN is in the subshell environment, never argv.
if [ -x "$CHECKOUT/.venv/bin/python" ]; then PYBIN="$CHECKOUT/.venv/bin/python"; else PYBIN=$(command -v python3 || true); fi
[ -n "$PYBIN" ] || { echo "$me: no Python interpreter (checkout .venv or python3) for tools/migration/load_reference_data.py" >&2; exit 2; }
"$PYBIN" -c 'import psycopg' >/dev/null 2>&1 \
  || { echo "$me: $PYBIN cannot import psycopg; the reference loader needs it (create the checkout .venv)" >&2; exit 2; }
[ -f "$CHECKOUT/tools/migration/load_reference_data.py" ] && [ -f "$CHECKOUT/data/reference/sources.json" ] \
  || { echo "$me: the reference loader or data/reference/sources.json is missing from the checkout" >&2; exit 2; }
echo "$me: reference data: $PYBIN tools/migration/load_reference_data.py --groups sources (as afldb_import)"
( cd "$CHECKOUT" && export AFLDB_IMPORT_DATABASE_URL="$DSN_IMPORT" AFLDB_SKIP_DOTENV=1 \
  && exec "$PYBIN" tools/migration/load_reference_data.py --groups sources ) >"$LOGS/reference-load.log" 2>&1 \
  || { echo "$me: reference load failed; tail of logs/reference-load.log:" >&2; tail -n 25 "$LOGS/reference-load.log" >&2; exit 1; }
cat "$LOGS/reference-load.log"
echo "$me: sources rows now present (groups loaded: sources):"
( export PGPASSFILE="$SECRETS/pgpass" PGCONNECT_TIMEOUT=15
  exec "$PGBIN/psql" -X -At -F ' ' -h 127.0.0.1 -p "$PORT" -U "$ADMIN" -d "$DB" \
    -c "SELECT id, key, kind FROM sources ORDER BY id" ) | sed 's/^/  /' \
  || { echo "$me: could not list the sources rows" >&2; exit 1; }

# ---------------------------------------------------------------- pre-arming proof on all three role sessions
IFS= read -r -d '' PROOF_JS <<'JS' || true
import postgres from 'postgres';
const e = process.env;
const want = { port: Number(e.PB_PORT), dataDir: e.PB_DATADIR, tag: e.PB_TAG, cluster: e.PB_CLUSTER, db: 'afldb_test' };
const sessions = [['owner', 'afldb_owner', e.PB_DSN_OWNER], ['import', 'afldb_import', e.PB_DSN_IMPORT], ['auth', 'afldb_auth', e.PB_DSN_AUTH]];
const problems = [];
const ups = new Set();
for (const [key, role, dsn] of sessions) {
  const sql = postgres(dsn, { max: 1, connect_timeout: 15, onnotice: () => {} });
  try {
    const [r] = await sql`
      SELECT current_database()::text AS db, current_user::text AS role, session_user::text AS "sessionRole",
             host(inet_server_addr()) AS addr, inet_server_port() AS port, pg_is_in_recovery() AS recovery,
             current_setting('data_directory') AS "dataDir", current_setting('cluster_name') AS cluster,
             current_setting('afldb.run_tag', true) AS tag, current_setting('server_version_num')::int AS ver,
             (SELECT shobj_description(oid, 'pg_database') FROM pg_database WHERE datname = current_database()) AS comment,
             pg_postmaster_start_time()::text AS up`;
    ups.add(r.up);
    const bad = [];
    if (r.db !== want.db) bad.push(`database ${r.db}`);
    if (r.role !== role || r.sessionRole !== role) bad.push(`role ${r.role}/${r.sessionRole}`);
    if (r.addr !== '127.0.0.1') bad.push(`address ${r.addr}`);
    if (Number(r.port) !== want.port) bad.push(`port ${r.port}`);
    if (r.dataDir !== want.dataDir) bad.push(`data_directory ${r.dataDir}`);
    if (r.cluster !== want.cluster) bad.push(`cluster_name ${r.cluster}`);
    if (r.tag !== want.tag) bad.push(`afldb.run_tag ${r.tag}`);
    if (r.comment !== `afldb-i265-phaseb:${want.tag}`) bad.push(`database comment ${r.comment}`);
    if (r.recovery) bad.push('in recovery');
    if (r.ver < 160000 || r.ver >= 170000) bad.push(`server_version_num ${r.ver}`);
    console.log(`proof ${key}: db=${r.db} role=${r.role} addr=${r.addr} port=${r.port} data_directory=${r.dataDir} cluster_name=${r.cluster} tag=${r.tag} -> ${bad.length ? 'MISMATCH ' + bad.join(', ') : 'ok'}`);
    problems.push(...bad.map((b) => `${key}: ${b}`));
  } catch (err) {
    problems.push(`${key}: ${err?.code ?? 'error'} ${err?.message ?? ''}`.slice(0, 200));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
if (ups.size !== 1) problems.push(`the sessions reached different postmasters: ${[...ups].join(' | ')}`);
if (problems.length) { console.error(`PROOF FAILED: ${problems.join('; ')}`); process.exit(1); }
console.log('proof: all three sessions are on this private cluster');
JS
echo "$me: granting pg_read_all_settings to the three roles of THIS cluster for the proof only"
psql_admin postgres <<'SQL' || { echo "$me: could not grant for the proof (see logs/provision.log)" >&2; exit 2; }
GRANT pg_read_all_settings TO afldb_owner, afldb_import, afldb_auth;
SQL
proof_rc=0
( cd "$CHECKOUT" && export PB_PORT="$PORT" PB_DATADIR="$PGDATA" PB_TAG="$TAG" PB_CLUSTER="$CLUSTER_NAME" \
    PB_DSN_OWNER="$DSN_OWNER" PB_DSN_IMPORT="$DSN_IMPORT" PB_DSN_AUTH="$DSN_AUTH" \
  && exec node --input-type=module -e "$PROOF_JS" ) || proof_rc=$?
psql_admin postgres <<'SQL' || { echo "$me: could not revoke pg_read_all_settings (see logs/provision.log)" >&2; exit 2; }
REVOKE pg_read_all_settings FROM afldb_owner, afldb_import, afldb_auth;
SQL
[ "$proof_rc" = 0 ] || { echo "$me: pre-arming proof failed; the test was NOT armed" >&2; exit 2; }
left=$( ( export PGPASSFILE="$SECRETS/pgpass"; exec "$PGBIN/psql" -X -At -h 127.0.0.1 -p "$PORT" -U "$ADMIN" -d postgres \
  -c "SELECT count(*) FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid JOIN pg_roles r ON r.oid = m.member WHERE g.rolname = 'pg_read_all_settings' AND r.rolname IN ('afldb_owner','afldb_import','afldb_auth')" ) ) || left=unknown
[ "$left" = 0 ] || { echo "$me: pg_read_all_settings is still granted to $left role(s); refusing to arm" >&2; exit 2; }
echo "$me: pg_read_all_settings revoked again"

# ---------------------------------------------------------------- arm and run exactly the suite
ARMED_AT=$(date +%s%3N)
echo "$me: armed at $ARMED_AT; running $SUITE (about 10-12 minutes, B7 alone about 5.5)"
vrc=0
set +e
( cd "$CHECKOUT" \
  && export AFLDB_ISSUE265_PHASE=B AFLDB_ISSUE265_ARMED_AT="$ARMED_AT" \
       AFLDB_ISSUE265_EXPECT_ENDPOINT="127.0.0.1:$PORT" \
       AFLDB_ISSUE265_EXPECT_OWNER_ROLE=afldb_owner AFLDB_ISSUE265_EXPECT_IMPORT_ROLE=afldb_import \
       AFLDB_ISSUE265_EXPECT_AUTH_ROLE=afldb_auth \
       AFLDB_TEST_DATABASE_URL="$DSN_OWNER" AFLDB_TEST_IMPORT_DATABASE_URL="$DSN_IMPORT" AFLDB_AUTH_DATABASE_URL="$DSN_AUTH" \
       AFLDB_ISSUE265_EVIDENCE_FILE="$WS/phase-b-evidence.json" \
  && exec timeout -k 60 "$VITEST_LIMIT_S" node node_modules/vitest/vitest.mjs run "$SUITE" \
       --reporter=verbose --reporter=json "--outputFile=$WS/phase-b.json" --no-cache ) 2>&1 | tee "$LOGS/vitest.log"
vrc=${PIPESTATUS[0]}
set -e
echo "$me: vitest exit code $vrc"

# ---------------------------------------------------------------- result check (exactly 11 passed, clean evidence)
IFS= read -r -d '' CHECK_JS <<'JS' || true
import { existsSync, readFileSync } from 'node:fs';
const e = process.env;
const want = Number(e.PB_EXPECT);
const problems = [];
if (!existsSync(e.PB_JSON)) { console.error('result: phase-b.json is missing'); process.exit(1); }
const j = JSON.parse(readFileSync(e.PB_JSON, 'utf8'));
const tests = (j.testResults ?? []).flatMap((f) => f.assertionResults ?? []);
const count = (s) => tests.filter((t) => t.status === s).length;
console.log(`result: files=${(j.testResults ?? []).length} total=${j.numTotalTests} passed=${j.numPassedTests} failed=${j.numFailedTests} skipped=${j.numPendingTests} todo=${j.numTodoTests ?? 0}`);
for (const t of tests) console.log(`  ${t.status.padEnd(7)} ${String(Math.round(t.duration ?? 0)).padStart(7)} ms  ${t.title}`);
if (j.numTotalTests !== want || j.numPassedTests !== want || count('passed') !== want) problems.push(`not exactly ${want} passed`);
if (j.numFailedTests !== 0 || j.numPendingTests !== 0 || (j.numTodoTests ?? 0) !== 0) problems.push('a case failed, was skipped or is todo');
if (j.success !== true) problems.push('vitest reported success=false');
if (!existsSync(e.PB_EVIDENCE)) problems.push('the harness evidence file is missing');
else {
  const ev = JSON.parse(readFileSync(e.PB_EVIDENCE, 'utf8'));
  const retained = (ev.retainedPromotionBatches ?? []).length;
  console.log(`evidence: expectedTests=${ev.expectedTests} preflightPassed=${ev.preflightPassed} poisoned=${ev.poisoned} retainedBatches=${retained}/${ev.expectedRetainedBatches} residue=${JSON.stringify(ev.residue)} fingerprintsEqual=${ev.fingerprintsEqual} teardownProblems=${(ev.teardownProblems ?? []).length} partial=${ev.partial ?? false}`);
  if (ev.partial) problems.push('evidence is partial (teardown did not finish)');
  if (ev.expectedTests !== want) problems.push('evidence expectedTests mismatch');
  if (ev.preflightPassed !== true) problems.push('harness preflight did not pass');
  if (ev.poisoned) problems.push('the harness was poisoned');
  if ((ev.teardownProblems ?? []).length !== 0) problems.push('teardown problems');
  if (Object.keys(ev.residue ?? {}).length !== 0) problems.push('residue after teardown');
  if (ev.fingerprintsEqual === false) problems.push('historical fingerprints changed');
  else if (ev.fingerprintsEqual !== true) problems.push('historical fingerprints were not compared (the harness did not reach its teardown comparison)');
  if (retained !== 14 || ev.expectedRetainedBatches !== 14) problems.push(`retained admin-upload batches ${retained}, expected 14`);
}
if (problems.length) { console.error(`RESULT FAILED: ${problems.join('; ')}`); process.exit(1); }
console.log(`RESULT: PASS ${want}/${want}, evidence clean`);
JS
check_rc=0
( cd "$CHECKOUT" && export PB_EXPECT="$EXPECT_TESTS" PB_JSON="$WS/phase-b.json" PB_EVIDENCE="$WS/phase-b-evidence.json" \
  && exec node --input-type=module -e "$CHECK_JS" ) || check_rc=$?

# ---------------------------------------------------------------- stop the cluster and prove the port is free
stop_rc=0
stop_cluster || stop_rc=1
if port_listening "$PORT"; then echo "$me: port $PORT still has a listener" >&2; stop_rc=1; else echo "$me: port $PORT is free"; fi

if [ "$vrc" = 0 ] && [ "$check_rc" = 0 ] && [ "$stop_rc" = 0 ]; then
  RC_FINAL=0
  echo "$me: PASS ($EXPECT_TESTS/$EXPECT_TESTS, cluster stopped, port free)"
else
  echo "$me: FAIL (vitest=$vrc result-check=$check_rc shutdown=$stop_rc). Evidence is kept in $WS" >&2
fi
exit "$RC_FINAL"
