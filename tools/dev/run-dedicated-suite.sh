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
#   tools/dev/run-dedicated-suite.sh <base-db> <copy-db> [--keep] --profile <name>
#   tools/dev/run-dedicated-suite.sh <base-db> <copy-db> [--keep] --min-passed <n> [--require <title>]... \
#     [--allow-skip <regex>]... -- <vitest file args...>
#
# Profiles (tools/dev/dedicated-suite-core.ts DEDICATED_PROFILES): od5, gridley-tierp, brownlow-pending-populated,
# brownlow-policy, brownlow-eligibility. A profile fixes the files, the admissible base and copy names, the environment it
# needs, an optional prepare command (run on the copy before vitest), the cases that must PASS, a floor on passed tests
# and the only legitimate skips. Example (OD-5 step):
#   tools/dev/run-dedicated-suite.sh afldb_v2_<label>base_test afldb_v2_rb_<label>od5_test --profile od5
#
# Result (AFLDB-ISSUE-415): success needs vitest exit 0 AND a verified JSON report: at least one executed test, no failure,
# no file that failed to load or ran nothing, no file whose tests were all skipped, no undeclared skip, every required
# case passed, passed >= the floor. Vitest alone exits 0 when everything skips, which is how a wrong copy name or a missing
# switch used to look green. Exit 1: tests failed or the run is not verified. Exit 2: refused before anything ran.
#
# Environment passed through untouched to the tests (isolated-pg run copies the environment and
# only replaces every *DATABASE_URL* and PG* variable): AFLDB_DRAFTGURU_BRIDGE,
# AFLDB_POPULATED_REHEARSAL_STATE, AFLDB_PYTHON, AFLDB_REBUILD_CAPTURE_ROOT.
#
# Refusals (exit 2, before anything is created): a name that is not an afldb_v2_*_test identifier
# (then the profile's own base/copy rule, required and forbidden variables, and its files existing);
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
  echo "usage: tools/dev/run-dedicated-suite.sh <base-db> <copy-db> [--keep] --profile <name>" >&2
  echo "       tools/dev/run-dedicated-suite.sh <base-db> <copy-db> [--keep] --min-passed <n> [--require <title>]... [--allow-skip <regex>]... -- <vitest file args...>" >&2
  exit 2
}

[ $# -ge 3 ] || usage
base=$1
copy=$2
shift 2
keep=0
profile=
expect=()
while [ $# -gt 0 ]; do
  case $1 in
    --keep) keep=1; shift ;;
    --profile) [ $# -ge 2 ] || usage; profile=$2; shift 2 ;;
    --min-passed | --require | --allow-skip) [ $# -ge 2 ] || usage; expect+=("$1" "$2"); shift 2 ;;
    --) shift; break ;;
    *) usage ;;
  esac
done
files=("$@")
if [ -n "$profile" ]; then
  [ ${#expect[@]} -eq 0 ] || die "--min-passed/--require/--allow-skip apply only without --profile"
  [ ${#files[@]} -eq 0 ] || die "a profile fixes its own files; do not pass files after --"
else
  [ ${#files[@]} -ge 1 ] || die "no vitest file arguments after -- (or use --profile)"
  has_min=0
  for e in "${expect[@]}"; do [ "$e" = --min-passed ] && has_min=1; done
  [ "$has_min" = 1 ] || die "--min-passed <n> is required without --profile: a run that executes nothing must not pass"
fi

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

for a in "${files[@]}"; do
  case $a in -*) die "vitest option '$a' is not accepted; pass file or directory paths only" ;; esac
  [ -e "$a" ] || die "'$a' is not an existing file or directory"
done

# Shared mode is the point: a per-file database copy is a different name and would defeat the step.
unset AFLDB_TEST_PER_FILE_DB AFLDB_TEST_PER_FILE_DB_PREFIX AFLDB_TEST_PER_FILE_ADMIN_USER \
  AFLDB_TEST_PER_FILE_ADMIN_PASSWORD_FILE NODE_OPTIONS NODE_PATH

V() { node --import tsx tools/dev/dedicated-suite-verify.ts "$@"; }
prep=() # one tab-joined argv per prepare command, in order
if [ -n "$profile" ]; then
  # Refuses (exit 2) a base/copy name, environment or file set the profile's cases cannot run on.
  targets=$(V targets --profile "$profile" --base "$base" --copy "$copy") || exit 2
  while IFS= read -r line; do
    case $line in
      FILE$'\t'*) files+=("${line#FILE$'\t'}") ;;
      PREP$'\t'*) prep+=("${line#PREP$'\t'}") ;;
    esac
  done <<<"$targets"
  [ ${#files[@]} -ge 1 ] || die "profile $profile resolved no files"
  expect=(--profile "$profile")
fi
if [ -z "$profile" ]; then
  # Refuses (exit 2) an invalid --min-passed/--allow-skip before anything is created (review L1).
  V check-expect "${expect[@]}" || exit 2
fi
verify_files=()
for f in "${files[@]}"; do verify_files+=(--file "$f"); done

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
report_dir=
cleanup() {
  local rc=$?
  trap - EXIT INT TERM
  [ -z "$report_dir" ] || rm -rf -- "$report_dir"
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

for p in "${prep[@]}"; do
  IFS=$'\t' read -r -a argv <<<"$p"
  echo "$me: prepare on $copy: ${argv[*]}" >&2
  IR run "$copy" -- "${argv[@]}" # a failed prepare exits non-zero here (set -e) and the copy is dropped
done

# The JSON report lives outside the checkout, in a private directory removed on exit with the rest.
report_dir=$(mktemp -d "${TMPDIR:-/tmp}/afldb-dedicated-XXXXXX")
report=$report_dir/vitest.json
rc=0
IR run "$copy" -- node node_modules/vitest/vitest.mjs run --reporter=default --reporter=json \
  "--outputFile.json=$report" "${files[@]}" || rc=$?
echo "$me: vitest exit code $rc on $copy" >&2
vrc=0
V verify --report "$report" "${expect[@]}" "${verify_files[@]}" || vrc=$?
if [ "$rc" -ne 0 ]; then exit "$rc"; fi
if [ "$vrc" -ne 0 ]; then echo "$me: vitest exited 0 but the run is NOT verified (see FAIL lines)" >&2; exit 1; fi
echo "$me: verified on $copy" >&2
exit 0
