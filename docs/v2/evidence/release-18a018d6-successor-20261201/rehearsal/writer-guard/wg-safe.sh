# wg-safe.sh (sourced; C8 r7): the limits every writer-guard rehearsal runs inside. Needs WS. Any check that does not hold ends the run (exit 2) before the action.
#   ws_ok           WS is the rehearsal's own private workspace, by name, real path, owner, mode and marker file
#   safe_rm FILE..  removes regular files inside this run's own directory only; there is no recursive removal anywhere in the harness
#   db_ok           the server that answers on the fixture's port is the disposable cluster in WS: process, data directory, port, system identifier, marker row
#   own_pid/end_pid a process is ended only by its exact pid, start time, name and parent
#   end_session     a database session is ended only by its exact pid, start time, unique application name, role and database, as recorded when this run opened it
set -uo pipefail; export LC_ALL=C; umask 077
die() { echo "WGS STOP $*" >&2; exit 2; }
ws_ok() {
  [ -n "${WS:-}" ] || die "WS is empty"
  [[ $WS =~ ^/mnt/ssd/afldb-wg-[0-9]{8}[a-z]$ ]] || die "WS '$WS' is not a rehearsal workspace name"
  [ ! -L "$WS" ] && [ -d "$WS" ] && [ "$(realpath -e -- "$WS")" = "$WS" ] || die "WS '$WS' is not a real directory at that path"
  [ "$(stat -c '%u %a' -- "$WS")" = "$(id -u) 700" ] || die "WS '$WS' is not this user's, mode 700"
  [ "$(hostname)" = streamanator ] || die "not the DEV host"
}
ws_marked() { ws_ok; [ -f "$WS/.wg-fixture" ] && [ ! -L "$WS/.wg-fixture" ] && [[ $(cat "$WS/.wg-fixture") =~ ^[0-9a-f]{32}$ ]] || die "WS has no marker of wg-setup.sh"; }
new_run() { # makes this run's own new directory RUN under WS; everything the run creates or removes is in it
  ws_marked; RUN=$(mktemp -d "$WS/run-XXXXXXXX") || die "no run directory"; in_run "$RUN/x"; }
in_run() { # PATH: absolute, no '..' part, and its real parent directory is RUN or below it
  local p=${1:-} d
  [ -n "${RUN:-}" ] && [[ $RUN =~ ^"$WS"/run-[A-Za-z0-9]{8}$ ]] && [ ! -L "$RUN" ] && [ "$(realpath -e -- "$RUN")" = "$RUN" ] || die "RUN '${RUN:-}' is not this run's directory"
  [ -n "$p" ] || die "an empty path"
  [[ $p == /* && $p != *'/../'* && $p != */.. && $p != */ ]] || die "path '$p' is not a plain absolute path"
  d=$(realpath -e -- "$(dirname -- "$p")") || die "the directory of '$p' does not exist"
  [ "$d" = "$RUN" ] || [[ $d == "$RUN"/* ]] || die "'$p' leaves the run directory (it is in '$d')"
}
safe_rm() { local p; [ $# -gt 0 ] || die "safe_rm without a path"
  for p in "$@"; do in_run "$p"; [ ! -L "$p" ] || die "'$p' is a symbolic link"; [ -e "$p" ] || continue
    [ -f "$p" ] && [ "$(stat -c %u -- "$p")" = "$(id -u)" ] || die "'$p' is not a regular file of this user"; rm -- "${p:?}" || die "rm '$p'"; done; }
pstart() { local s; s=$(cat "/proc/${1:?}/stat" 2> /dev/null) || return 1; s=${s##*) }; set -- $s; echo "${20}"; }
own_pid() { # PID START NAME PARENT
  [[ ${1:-} =~ ^[1-9][0-9]*$ && ${2:-} =~ ^[0-9]+$ && -n ${3:-} && ${4:-} =~ ^[1-9][0-9]*$ ]] || return 1
  [ "$(pstart "$1")" = "$2" ] && [ "$(cat "/proc/$1/comm" 2> /dev/null)" = "$3" ] && [ "$(awk '/^PPid:/{print $2}' "/proc/$1/status" 2> /dev/null)" = "$4" ] && [ "$(stat -c %u "/proc/$1")" = "$(id -u)" ]; }
end_pid() { [ -e "/proc/${1:?}" ] || return 0; own_pid "$@" || die "process $1 is not the one this run started"; kill -9 "$1"; }
SU=afldb_v2_super
db_ok() { # before EVERY statement that changes a role, a database or a session
  local data pm port sid tok a
  ws_marked; data=$WS/pg/data; port=$(cat "$WS/port") && sid=$(cat "$WS/sysid") && tok=$(cat "$WS/.wg-fixture") || die "the setup's records are missing"
  [[ $port =~ ^5[0-9]{4}$ ]] && [ "$port" -ge 55900 ] && [ "$port" -le 55999 ] || die "port '$port' is not in the rehearsal's range 55900 to 55999"
  [ "$(realpath -e -- "$data" 2> /dev/null)" = "$data" ] && [ "$(stat -c %u -- "$data")" = "$(id -u)" ] || die "the data directory is not this workspace's"
  pm=$(sed -n 1p "$data/postmaster.pid" 2> /dev/null); [[ $pm =~ ^[1-9][0-9]*$ ]] && [ "$(sed -n 2p "$data/postmaster.pid")" = "$data" ] && [ "$(sed -n 4p "$data/postmaster.pid")" = "$port" ] || die "postmaster.pid does not name this data directory and port"
  [ "$(realpath "/proc/$pm/cwd" 2> /dev/null)" = "$data" ] && [ "$(cat "/proc/$pm/comm")" = postgres ] && [ "$(stat -c %u "/proc/$pm")" = "$(id -u)" ] || die "process $pm is not this cluster's server"
  ss -ltnpH "sport = :$port" | grep -q "127.0.0.1:$port .*pid=$pm," && [ "$(ss -ltnH "sport = :$port" | wc -l)" = 1 ] || die "the listener on $port is not process $pm alone"
  a=$(PGPASSFILE=$WS/pgpass PGCONNECT_TIMEOUT=10 psql -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$port" -U "$SU" -d postgres -c "SELECT current_setting('data_directory')||'|'||current_setting('cluster_name')||'|'||(SELECT system_identifier FROM pg_control_system())||'|'||current_setting('port')||'|'||(SELECT token FROM public.wg_fixture)||'|'||(SELECT count(*) FROM pg_database WHERE datname NOT IN ('postgres','template0','template1','afldb_v2_wg_test','afldb_v2_wgtpl_test','afldb_v2_nttpl_test','afldb_v2_ntrst_test'))" 2>&1) || die "the cluster does not answer: $a"
  [ "$a" = "$data|afldb_v2_isolated|$sid|$port|$tok|0" ] || die "the server is not the disposable cluster of this workspace"
}
su_() { PGPASSFILE=$WS/pgpass PGCONNECT_TIMEOUT=10 PGOPTIONS='-c default_transaction_read_only=on' psql -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U "$SU" -d "${DBX:-$DB}" "$@"; }   # read-only
su_w() { db_ok; [[ ${DBX:-$DB} =~ ^(postgres|afldb_v2_wg_test)$ ]] || die "a write to database '${DBX:-$DB}'"
  PGPASSFILE=$WS/pgpass PGCONNECT_TIMEOUT=10 psql -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U "$SU" -d "${DBX:-$DB}" "$@"; }
end_session() { # uses SPID SSTART SNAME SROLE, recorded by sess
  local n
  [[ ${SPID:-} =~ ^[1-9][0-9]*$ && ${SNAME:-} =~ ^wg-[A-Za-z0-9]{8}-[0-9]+$ && ${SROLE:-} =~ ^afldb_(import|owner)$ && -n ${SSTART:-} ]] || die "no recorded session"
  n=$(su_w -c "SELECT count(*) FILTER (WHERE pg_terminate_backend(pid)) FROM pg_stat_activity WHERE pid = $SPID AND backend_start::text = '$SSTART' AND application_name = '$SNAME' AND usename = '$SROLE' AND datname = '$DB'")
  [ "$n" = 1 ] || die "session $SPID is not the one this run opened (matched $n)"
}
