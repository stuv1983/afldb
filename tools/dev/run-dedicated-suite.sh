#!/usr/bin/env bash
# tools-ops | Run a vitest file set on a disposable isolated database copy
#
# AFLDB-ISSUE-412 S5. A "dedicated step" of the supported test workflow (docs/testing.md): some
# integration cases are valid only on a database whose NAME is admissible to a destructive
# precondition (for example the OD-5 reinstate case needs an `afldb_v2_rb_*_test` name,
# tools/db/rebuild-test.ts assertRebuildTargetName) or on a different data tier (Gridley tier P,
# the populated Brownlow rehearsal state). This script makes a named COPY of a seeded base inside
# the isolated cluster, runs the named vitest files against it in SHARED mode (no per-file
# databases), and drops the copy again. The base is only ever a CREATE DATABASE ... TEMPLATE
# source and is never written.
#
# Usage (from the checkout, on Linux, with the isolated cluster running):
#   export AFLDB_V2_PG_ROOT=<cluster root> AFLDB_V2_PG_PORT=<port> AFLDB_V2_PG_BIN=<pg bin dir>
#   tools/dev/run-dedicated-suite.sh <base-db> <copy-db> [--keep] -- <vitest file args...>
#
# Example (OD-5 step, whole file):
#   tools/dev/run-dedicated-suite.sh afldb_v2_<label>base_test afldb_v2_rb_<label>od5_test -- \
#     tests/integration/settle-afl-api.test.ts
#
# Environment passed through untouched to the tests (isolated-pg run copies the environment and
# only replaces every *DATABASE_URL* and PG* variable): AFLDB_DRAFTGURU_BRIDGE,
# AFLDB_POPULATED_REHEARSAL_STATE, AFLDB_PYTHON, AFLDB_REBUILD_CAPTURE_ROOT.
#
# Refusals (exit 2, before anything is created): a name that is not an afldb_v2_*_test identifier
# of at most 63 characters; copy equal to base; either name `afldb_test`, `afldb_dev`,
# `afldb_prod` or containing `prod`; a missing cluster variable; a base that is not a marked
# isolated database; a copy that already exists; a vitest argument that is not an existing path.
# The copy is dropped on exit (success, failure or signal) only if THIS run created it, and only
# through isolated-pg's own drop-db, which itself refuses an unmarked database. --keep leaves it.
#
# No DSN is ever read, built or printed here: isolated-pg builds every role DSN itself.
set -euo pipefail

me=run-dedicated-suite
die() { echo "$me: $*" >&2; exit 2; }
usage() {
  echo "usage: tools/dev/run-dedicated-suite.sh <base-db> <copy-db> [--keep] -- <vitest file args...>" >&2
  exit 2
}

[ $# -ge 4 ] || usage
base=$1
copy=$2
shift 2
keep=0
if [ "${1:-}" = "--keep" ]; then keep=1; shift; fi
[ "${1:-}" = "--" ] || usage
shift
[ $# -ge 1 ] || die "no vitest file arguments after --"

check_name() { # <label> <name>
  local label=$1 n=$2
  [[ ${#n} -le 63 ]] || die "$label name is longer than 63 characters"
  [[ $n =~ ^afldb_v2_[a-z0-9]+(_[a-z0-9]+)*_test$ ]] || die "$label '$n' is not an afldb_v2_*_test name"
  case $n in
    afldb_test | afldb_dev | afldb_prod) die "$label '$n' is a protected database" ;;
  esac
  case ${n,,} in
    *prod*) die "$label '$n' looks like production" ;;
  esac
}
check_name base "$base"
check_name copy "$copy"
[ "$base" != "$copy" ] || die "the copy must not be the base"

for v in AFLDB_V2_PG_ROOT AFLDB_V2_PG_PORT AFLDB_V2_PG_BIN; do
  [ -n "${!v:-}" ] || die "$v must be exported (the isolated cluster the base lives in)"
done
[ -f tools/v2/isolated-pg.ts ] && [ -f node_modules/vitest/vitest.mjs ] \
  || die "run from the checkout root (tools/v2/isolated-pg.ts and node_modules/vitest not found)"

for a in "$@"; do
  case $a in -*) die "vitest option '$a' is not accepted; pass file or directory paths only" ;; esac
  [ -e "$a" ] || die "'$a' is not an existing file or directory"
done

# Shared mode is the point: a per-file database copy is a different name and would defeat the step.
unset AFLDB_TEST_PER_FILE_DB AFLDB_TEST_PER_FILE_DB_PREFIX AFLDB_TEST_PER_FILE_ADMIN_USER \
  AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE NODE_OPTIONS NODE_PATH

IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }

# `list` prints "<name>\t<marked|unmarked>\t<bytes>". awk reads all of its input (no SIGPIPE
# under pipefail, unlike grep -q).
listing=$(IR list)
has_db() { # <name> <required second column or empty>
  printf '%s\n' "$listing" | awk -F'\t' -v n="$1" -v m="$2" '$1 == n && (m == "" || $2 == m) { f = 1 } END { exit f ? 0 : 1 }'
}
has_db "$base" marked || die "base '$base' is not a marked isolated database in this cluster"
if has_db "$copy" ""; then die "copy '$copy' already exists; drop it by literal name or choose another"; fi

created=0
cleanup() {
  local rc=$?
  trap - EXIT INT TERM
  if [ "$created" = 1 ]; then
    if [ "$keep" = 1 ]; then
      echo "$me: --keep: leaving $copy. Remove it with:" >&2
      echo "  node --import tsx tools/v2/isolated-pg.ts drop-db $copy --acknowledge-destroy $copy" >&2
    else
      IR drop-db "$copy" --acknowledge-destroy "$copy" >&2 \
        || echo "$me: could not drop $copy; remove it by literal name with isolated-pg drop-db" >&2
    fi
  fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

IR create-db "$copy" --template "$base"
created=1

rc=0
IR run "$copy" -- node node_modules/vitest/vitest.mjs run "$@" || rc=$?
echo "$me: vitest exit code $rc on $copy" >&2
exit "$rc"
