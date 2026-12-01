#!/usr/bin/env bash
# D4 typecheck evidence, SCOPED diagnostic run 3 (run 2 replaced the base exclude list by mistake) (owner Q1 = YES, 1 Dec 2026): clean `npm ci` + `npm run typecheck` + vitest tests/deploy-release.test.ts
# of a clean `git archive` export of CAND 18a018d6, in a fresh disposable workspace on streamanator, as arm, no sudo. REHEARSAL/DEV only.
set -uo pipefail; export LC_ALL=C
W=${1:?workspace}; CAND=18a018d6c0862f4bf4c24e3f352ece3607bfff65
[ "$(hostname)" != afldb-prod ] || { echo "REFUSED on production"; exit 2; }
[[ $W == /mnt/ssd/afldb-d4tc.* ]] && [ -O "$W" ] || { echo "STOP not this run's workspace: $W"; exit 2; }
trap 'cd /; rm -rf "$W"; echo "CLEANUP workspace $W removed: $([ -e "$W" ] && echo NO || echo yes)"' EXIT
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
echo "== D4 TC $(date -u +%FT%TZ) host=$(hostname) user=$(id -un) ws=$W node=$(node -v) npm=$(npm -v)"
echo "cand.tar sha256 $(sha256sum < "$W/cand.tar" | cut -c1-64)"
TID=$(git get-tar-commit-id < "$W/cand.tar"); echo "git get-tar-commit-id = $TID"
[ "$TID" = "$CAND" ] || { echo "STOP the export is not CAND $CAND"; exit 1; }
mkdir "$W/x" && tar -xf "$W/cand.tar" -C "$W/x" && cd "$W/x" || { echo "STOP extract"; exit 1; }
echo "package-lock.json sha256 $(sha256sum < package-lock.json | cut -c1-64)"
echo "deploy/release.mjs sha256 $(sha256sum < deploy/release.mjs | cut -c1-64); tests/deploy-release.test.ts sha256 $(sha256sum < tests/deploy-release.test.ts | cut -c1-64)"
[ ! -e node_modules ] && echo "PASS no node_modules in the export before npm ci" || { echo "STOP node_modules present"; exit 1; }
echo "-- npm ci $(date -u +%T)"
npm ci --no-audit --no-fund > "$W/npm-ci.out" 2>&1; rc=$?; tail -n 6 "$W/npm-ci.out"; echo "NPM CI EXIT $rc $(date -u +%T)"
[ $rc = 0 ] || exit 1
echo "-- npm run typecheck $(date -u +%T)"
npm run typecheck > "$W/tc.out" 2>&1; rc1=$?; tail -n 20 "$W/tc.out"; echo "TYPECHECK EXIT $rc1 $(date -u +%T)"
echo "-- scoped diagnostic: tsc --noEmit -p tsconfig.d4-scoped.json (= tsconfig.json, = tsconfig.json exclude list plus ONLY tests/deploy-release.test.ts; run 3) $(date -u +%T)"
printf '%s
' '{ "extends": "./tsconfig.json", "exclude": ["node_modules", ".local-release", "docs/v2/evidence", "tests/deploy-release.test.ts"] }' > tsconfig.d4-scoped.json
npx --no-install tsc --noEmit -p tsconfig.d4-scoped.json > "$W/tc2.out" 2>&1; rc2=$?; tail -n 20 "$W/tc2.out"; echo "SCOPED TSC EXIT $rc2 $(date -u +%T)"
echo "D4 TC2 RESULT full-typecheck=$rc1 scoped-excluding-tests/deploy-release.test.ts=$rc2"
[ $rc2 = 0 ]
