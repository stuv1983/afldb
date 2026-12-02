#!/usr/bin/env bash
# ISSUE-378 candidate typecheck evidence (2 Dec 2026): clean `npm ci` + `npm run typecheck` + vitest tests/deploy-release.test.ts
# of a clean `git archive` export of the expected commit, in a fresh disposable workspace on streamanator, as arm, no sudo. DEV only.
set -uo pipefail; export LC_ALL=C
W=${1:?workspace}; EXPECT=${2:?expected commit}
[ "$(hostname)" != afldb-prod ] || { echo "REFUSED on production"; exit 2; }
[[ $W == /mnt/ssd/afldb-i378tc.* ]] && [ -O "$W" ] || { echo "STOP not this run's workspace: $W"; exit 2; }
trap 'cd /; rm -rf "$W"; echo "CLEANUP workspace $W removed: $([ -e "$W" ] && echo NO || echo yes)"' EXIT
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
echo "== I378 TC $(date -u +%FT%TZ) host=$(hostname) user=$(id -un) ws=$W node=$(node -v) npm=$(npm -v)"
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
echo "git status of export: clean export, no .git: $([ -e .git ] && echo PRESENT || echo absent)"
[ $rc1 = 0 ] && [ $rc2 = 0 ] && echo "I378 TC RESULT PASS $EXPECT" || echo "I378 TC RESULT FAIL (typecheck $rc1, vitest $rc2) $EXPECT"
[ $rc1 = 0 ] && [ $rc2 = 0 ]
