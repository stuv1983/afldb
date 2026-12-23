#!/usr/bin/env bash
#
# D-R2 / ISSUE-352 (c23b, PROPOSED, NOT INSTALLED ANYWHERE): prove on the off-host endpoint M that a pulled dump RESTORES,
# not only that its bytes match. offhost-pull.sh proves bytes (sha256 sidecar) and archive readability (pg_restore --list);
# production's scheduled-backup.sh verify proves a restore ON PRODUCTION. This script proves a restore of M's OWN copy, on M,
# into a throwaway PostgreSQL 16 cluster that exists only while it runs.
#
#   endpoint-restore-verify.sh <dest-dir> [<dump-name>]
#
#   <dest-dir>   the copy directory (on M: /mnt/ssd/afldb-offhost-prod)
#   <dump-name>  a dump in it; default: the newest dump with a .verified-<dump> marker (offhost-pull.sh's own marker)
#
# Who runs it: root on M (a root crontab or the owner's admin session). Root copies the dump into a work directory owned by the
# unprivileged OS user afldb-restore (never arm, never postgres, in no privileged group) and runs every PostgreSQL step as that
# user through runuser. The cluster listens on NO TCP address (listen_addresses=''), only on a 0700 socket directory owned by
# afldb-restore, with peer authentication, and is stopped and deleted on every exit path. While this script is not running, M
# runs no PostgreSQL, so the R8 owner checks' group D stays UNKNOWN as QUALIFY-OFFHOST Q5 expects (D0: not reachable as postgres).
#
# Test mode (disposable infrastructure only): AFLDB_RV_SELF=1 runs every step as the calling user instead of afldb-restore and
# is refused when the caller is root.
#
# Environment (all optional): AFLDB_RV_PGBIN (default /usr/lib/postgresql/16/bin), AFLDB_RV_WORK (default
# /var/lib/afldb-restore/work), AFLDB_RV_PORT (socket port number, default 55432; no TCP listener is opened), AFLDB_RV_LOG
# (default /var/log/afldb-restore-verify.log), AFLDB_ALARM_CMD (the alarm route; given the failure text on stdin).
#
# Output: one line "RESTORE-VERIFY PASS dump=<d> sha256=<h> ledger_rows=<n> ledger_head=<v> tables=<t> rows=<r> seconds=<s>"
# or "RESTORE-VERIFY FAIL dump=<d> reason=<...>", also appended to the log. Exit 0 PASS, 1 FAIL, 2 usage, 4 alarm hook failed.
#
set -uo pipefail

DEST="${1:-}"; NAME="${2:-}"
[[ -n "$DEST" && "$DEST" == /* && -d "$DEST" ]] || { echo "usage: endpoint-restore-verify.sh <absolute dest-dir> [<dump-name>]" >&2; exit 2; }
PGBIN="${AFLDB_RV_PGBIN:-/usr/lib/postgresql/16/bin}"
WORK_ROOT="${AFLDB_RV_WORK:-/var/lib/afldb-restore/work}"
PORT="${AFLDB_RV_PORT:-55432}"
LOG="${AFLDB_RV_LOG:-/var/log/afldb-restore-verify.log}"
[[ "$PORT" =~ ^[0-9]{4,5}$ ]] || { echo "AFLDB_RV_PORT must be a port number" >&2; exit 2; }
for b in initdb pg_ctl pg_restore psql createdb; do [[ -x "$PGBIN/$b" ]] || { echo "missing $PGBIN/$b" >&2; exit 2; }; done

if [[ "${AFLDB_RV_SELF:-}" == 1 ]]; then
  [[ "$(id -u)" != 0 ]] || { echo "AFLDB_RV_SELF=1 is a test mode and is refused as root" >&2; exit 2; }
  RUNAS=(); RV_USER=$(id -un)
else
  [[ "$(id -u)" == 0 ]] || { echo "run as root on M (or AFLDB_RV_SELF=1 on disposable test infrastructure)" >&2; exit 2; }
  RV_USER=afldb-restore
  id "$RV_USER" > /dev/null 2>&1 || { echo "OS user $RV_USER does not exist" >&2; exit 2; }
  for g in $(id -Gn "$RV_USER"); do
    case "$g" in sudo|admin|wheel|docker|lxd|incus|libvirt|disk|shadow|adm|postgres|arm) echo "$RV_USER is in privileged group $g; refused" >&2; exit 2;; esac
  done
  RUNAS=(runuser -u "$RV_USER" --)
fi

STAMP=$(date -u +%FT%TZ)
say() { printf '%s %s\n' "$STAMP" "$*" | tee -a "$LOG"; }
W=''; LOGD=''; STARTED=0
cleanup() {
  if [[ "$STARTED" == 1 ]]; then "${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$W/data" -m immediate -w stop > /dev/null 2>&1 || true; fi
  [[ -n "$W" && -d "$W" ]] && rm -rf -- "$W"
  [[ -n "$LOGD" && -d "$LOGD" ]] && rm -rf -- "$LOGD"
}
trap cleanup EXIT
fail() {
  say "RESTORE-VERIFY FAIL dump=${NAME:-none} reason=$1"
  if [[ -n "${AFLDB_ALARM_CMD:-}" ]]; then
    printf 'AFLDB endpoint restore verification FAILED on %s at %s: dump=%s reason=%s\n' "$(hostname)" "$STAMP" "${NAME:-none}" "$1" \
      | sh -c "$AFLDB_ALARM_CMD" || { cleanup; trap - EXIT; exit 4; }
  fi
  exit 1
}

if [[ -z "$NAME" ]]; then
  marker=$(ls -1t "$DEST"/.verified-*.dump 2> /dev/null | head -n 1)
  [[ -n "$marker" ]] || fail "no .verified-<dump> marker in $DEST"
  NAME=$(basename "$marker"); NAME=${NAME#.verified-}
fi
# An unexpected name is never printed (review RB I-5): it may come from a marker the pull account wrote.
[[ "$NAME" =~ ^[A-Za-z0-9_]+-[0-9]{8}-[0-9]{6}\.dump$ ]] || { NAME=invalid-name; fail "unexpected dump name"; }
[[ -f "$DEST/$NAME" && -f "$DEST/$NAME.sha256" ]] || fail "dump or sidecar missing"

umask 077
mkdir -p "$WORK_ROOT" || fail "cannot create $WORK_ROOT"
[[ "$(stat -c %U "$WORK_ROOT")" == "$RV_USER" ]] || fail "$WORK_ROOT is not owned by $RV_USER (ENDPOINT-RUNBOOK M-14 creates it)"
W=$(mktemp -d "$WORK_ROOT/rv.XXXXXX") || fail "mktemp failed"
chmod 700 "$W"
# Review RB L-5: once $W belongs to the restore user, a hostile dump's SQL (run as the throwaway superuser) can act as that user
# inside $W. Root therefore never opens, writes or reads a file in $W after the chown: the logs root writes go to LOGD, a
# directory of root's own, and the server's own log in $W is read only through the restore user.
LOGD=$(mktemp -d) || fail "mktemp (log dir) failed"
chmod 700 "$LOGD"
# The copy directory belongs to the pull account, which root does not trust (QUALIFY-OFFHOST Q5). Root therefore copies the
# dump and its sidecar WITHOUT following links (cp -P), refuses anything that is not then a regular file, reads the sidecar only
# from its copy, and hashes the COPY: the hash proven is the hash of the bytes restored, and no file the pull account points at
# is ever read through a link by root.
cp -P -- "$DEST/$NAME" "$W/$NAME" && cp -P -- "$DEST/$NAME.sha256" "$W/$NAME.sha256" || fail "copy failed"
[[ -f "$W/$NAME" && ! -L "$W/$NAME" && -f "$W/$NAME.sha256" && ! -L "$W/$NAME.sha256" ]] || fail "dump or sidecar is not a regular file"
[[ "$(wc -l < "$W/$NAME.sha256")" -eq 1 ]] || fail "sidecar is not one line"
want=$(awk 'NR==1 {print $1}' "$W/$NAME.sha256"); named=$(awk 'NR==1 {sub(/^\*/, "", $2); print $2}' "$W/$NAME.sha256")
[[ "$want" =~ ^[0-9a-f]{64}$ && "$named" == "$NAME" ]] || fail "sidecar does not name this dump"
got=$(sha256sum < "$W/$NAME" | cut -d' ' -f1)
[[ "$got" == "$want" ]] || fail "sha256 of the copy $got differs from the sidecar $want"
# Hashed above while root alone owns $W (review RB L-5); only now is it handed to the restore user.
[[ -z "${RUNAS[*]}" ]] || chown -R "$RV_USER": "$W" || fail "chown work dir"

T0=$(date +%s)
"${RUNAS[@]}" mkdir -m 700 "$W/sock" || fail "socket dir"
"${RUNAS[@]}" "$PGBIN/initdb" -D "$W/data" -U "$RV_USER" --auth-local=peer --auth-host=reject -E UTF8 --locale=C.UTF-8 > "$LOGD/initdb.log" 2>&1 \
  || fail "initdb failed: $(tail -n 3 "$LOGD/initdb.log" | tr '\n' ' ')"
"${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$W/data" -l "$W/pg.log" -w -t 60 \
  -o "-c listen_addresses='' -c unix_socket_directories='$W/sock' -p $PORT -c fsync=off" start > /dev/null 2>&1 \
  || fail "cluster did not start: $("${RUNAS[@]}" tail -n 3 "$W/pg.log" 2> /dev/null | tr '\n' ' ')"
STARTED=1
PSQL=("${RUNAS[@]}" "$PGBIN/psql" -X -q -A -t -v ON_ERROR_STOP=1 -h "$W/sock" -p "$PORT" -U "$RV_USER")
"${RUNAS[@]}" "$PGBIN/createdb" -h "$W/sock" -p "$PORT" -U "$RV_USER" rv || fail "createdb failed"
# --no-owner --no-acl: the dump's roles (afldb_app, afldb_owner, ...) do not exist here and are not the subject of this check.
# --exit-on-error: any other error fails the verification; nothing is ignored.
"${RUNAS[@]}" "$PGBIN/pg_restore" --exit-on-error --no-owner --no-acl -h "$W/sock" -p "$PORT" -U "$RV_USER" -d rv "$W/$NAME" > "$LOGD/restore.log" 2>&1 \
  || fail "pg_restore failed: $(tail -n 3 "$LOGD/restore.log" | tr '\n' ' ')"
tables=$("${PSQL[@]}" -d rv -c "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')") || fail "table count query"
[[ "$tables" =~ ^[0-9]+$ && "$tables" -ge 1 ]] || fail "restored database has no user tables"
# Exact row count over every user table (count(*), not planner estimates).
rows=$("${PSQL[@]}" -d rv -c "
  CREATE FUNCTION pg_temp.rv_count(s text, t text) RETURNS bigint LANGUAGE plpgsql AS \$f\$
  DECLARE n bigint; BEGIN EXECUTE format('SELECT count(*) FROM %I.%I', s, t) INTO n; RETURN n; END \$f\$;
  SELECT coalesce(sum(pg_temp.rv_count(schemaname, tablename)), 0) FROM pg_tables
   WHERE schemaname NOT IN ('pg_catalog','information_schema')") || fail "row count query"
rows=$(printf '%s\n' "$rows" | tail -n 1)
ledger=$("${PSQL[@]}" -d rv -c "SELECT CASE WHEN to_regclass('afldb_meta.schema_migrations') IS NULL THEN 'absent' END") || fail "ledger probe"
if [[ "$ledger" == absent ]]; then lrows=absent; lhead=absent
else
  lrows=$("${PSQL[@]}" -d rv -c "SELECT count(*) FROM afldb_meta.schema_migrations") || fail "ledger count"
  lhead=$("${PSQL[@]}" -d rv -c "SELECT max(name) FROM afldb_meta.schema_migrations") || fail "ledger head"
fi
say "RESTORE-VERIFY PASS dump=$NAME sha256=$got ledger_rows=$lrows ledger_head=${lhead:-none} tables=$tables rows=$rows seconds=$(( $(date +%s) - T0 ))"
exit 0
