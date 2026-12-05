#!/bin/bash
# AFLDB-ISSUE-357 fourth review round (6 Dec 2026): run tests/prune-not-found.test.ts on DEV Linux as a non-root user and
# keep the whole output (Astra review of db6f19ff: the residual tests and the fail-closed status case need a non-root
# Linux run with transcript). Same pattern as thirdreview-vitest.sh.
# usage: fourthreview-vitest.sh <workspace> <commit>   (the workspace holds repo/, a `git archive` of <commit>)
# node_modules is a symlink to an existing DEV workspace's install (package-lock.json is unchanged from main).
set -u
W=$1; COMMIT=$2; R=$W/repo
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
cd "$R" || exit 9
echo "date_utc=$(date -u +%Y-%m-%dT%H:%M:%SZ) host=$(hostname) kernel=$(uname -r)"
echo "user=$(id -un) uid=$(id -u) (non-root: the root-skipped cases run)"
echo "commit=$COMMIT (git archive; no .git in the workspace)"
echo "node=$(node -v) vitest=$(node -p "require('./node_modules/vitest/package.json').version") bash=$BASH_VERSION"
echo "node_modules -> $(readlink node_modules)"
sha256sum tools/maintenance/prune-not-found.sh deploy/afldb-isr-prune.sh deploy/afldb-disk-status.sh deploy/afldb-disk-check.sh tests/prune-not-found.test.ts
echo "cases in file: $(grep -cE '^\s*it(\.skipIf\(.*\))?\(' tests/prune-not-found.test.ts)"
echo "+ npx vitest run tests/prune-not-found.test.ts --reporter=verbose"
NO_COLOR=1 CI=1 npx vitest run tests/prune-not-found.test.ts --reporter=verbose 2>&1
echo "vitest_exit=$?"
