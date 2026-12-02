#!/usr/bin/env bash
# D4 amended typecheck harness (2 Dec 2026; finding (e)): clean `npm ci` + `npm run typecheck` + vitest tests/deploy-release.test.ts of
# a clean `git archive` export of the expected commit, on streamanator as arm, no sudo. DEV only. Supersedes tc-run1.sh, tc-run3.sh and
# tc-i378.sh as the harness of record; those three are kept unedited as the records of runs 1, 3, 11 and 12 (they take a CALLER-SUPPLIED
# workspace path and remove it on exit, which is the defect this harness removes).
# Workspace: this harness makes its OWN fresh directory with mktemp -d (/mnt/ssd/afldb-tcd4.XXXXXX, mode 0700) on every invocation and
# its exit trap removes exactly that directory, held in a variable nobody else sets; it never removes, enters or writes any
# directory it did not create in this invocation, so a pre-existing directory (whatever its name) and its contents are preserved.
# The export is READ from the tar path given (copied into the workspace first); the tar itself is never removed or modified.
# Usage: bash tc-d4.sh <path to the export tar> <expected commit 40 hex>
set -uo pipefail; export LC_ALL=C
TAR=${1:?export tar}; EXPECT=${2:?expected commit}
[ "$(hostname)" != afldb-prod ] || { echo "REFUSED on production"; exit 2; }
[[ $EXPECT =~ ^[0-9a-f]{40}$ ]] || { echo "STOP usage: tc-d4.sh <tar> <expected commit 40 hex>"; exit 2; }
[ -f "$TAR" ] && [ ! -L "$TAR" ] || { echo "STOP $TAR is not a regular file"; exit 2; }
W=$(mktemp -d /mnt/ssd/afldb-tcd4.XXXXXX) || { echo "STOP cannot make a fresh workspace"; exit 2; }
readonly W
trap 'cd /; rm -rf -- "$W"; echo "CLEANUP this invocation'"'"'s workspace $W removed: $([ -e "$W" ] && echo NO || echo yes)"' EXIT
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
echo "== D4 TC $(date -u +%FT%TZ) host=$(hostname) user=$(id -un) ws=$W (fresh, mktemp) node=$(node -v) npm=$(npm -v)"
cp -- "$TAR" "$W/cand.tar" || { echo "STOP copy"; exit 1; }
echo "cand.tar sha256 $(sha256sum < "$W/cand.tar" | cut -c1-64)"
TID=$(git get-tar-commit-id < "$W/cand.tar"); echo "git get-tar-commit-id = $TID"
[ "$TID" = "$EXPECT" ] || { echo "STOP the export is not $EXPECT"; exit 1; }
mkdir "$W/x" && tar -xf "$W/cand.tar" -C "$W/x" && cd "$W/x" || { echo "STOP extract"; exit 1; }
echo "package-lock.json sha256 $(sha256sum < package-lock.json | cut -c1-64)"
echo "deploy/release.mjs sha256 $(sha256sum < deploy/release.mjs | cut -c1-64); tests/deploy-release.test.ts sha256 $(sha256sum < tests/deploy-release.test.ts | cut -c1-64)"
[ ! -e node_modules ] && echo "PASS no node_modules in the export before npm ci" || { echo "STOP node_modules present"; exit 1; }
echo "-- npm ci $(date -u +%T)"
npm ci --no-audit --no-fund > "$W/npm-ci.out" 2>&1; rc=$?; tail -n 6 "$W/npm-ci.out"; echo "NPM CI EXIT $rc $(date -u +%T)"
[ $rc = 0 ] || exit 1
echo "-- npm run typecheck $(date -u +%T)"
npm run typecheck > "$W/tc.out" 2>&1; rc1=$?; tail -n 20 "$W/tc.out"; echo "TYPECHECK EXIT $rc1 $(date -u +%T)"
echo "TS errors: $(grep -c 'error TS' "$W/tc.out")"
echo "-- vitest run tests/deploy-release.test.ts $(date -u +%T)"
npx --no-install vitest run tests/deploy-release.test.ts > "$W/vt.out" 2>&1; rc2=$?; tail -n 12 "$W/vt.out"; echo "VITEST EXIT $rc2 $(date -u +%T)"
echo "export has no .git: $([ -e .git ] && echo PRESENT || echo absent)"
[ $rc1 = 0 ] && [ $rc2 = 0 ] && echo "D4 TC RESULT PASS $EXPECT" || echo "D4 TC RESULT FAIL (typecheck $rc1, vitest $rc2) $EXPECT"
[ $rc1 = 0 ] && [ $rc2 = 0 ]
