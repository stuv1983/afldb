#!/usr/bin/env bash
# Stream R (c23b): DB-free reproduction workspace for "migration 120 on main vs CAND-M row 5a".
set -euo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
R=/mnt/ssd/afldb-cycle-20261223b/R
cd "$R"
rm -rf origin.git prodco   # only this script's own outputs
git init -q --bare origin.git
git -C origin.git fetch -q "$R/r-repro.bundle" 'refs/remotes/origin/main:refs/heads/main' 'refs/heads/c23b-r-candm:refs/heads/candm-pin'
git -C origin.git symbolic-ref HEAD refs/heads/main
git clone -q origin.git prodco
cd prodco
# production checkout shape after P2: branch main at CAND, origin/main = PREP (here: 79c755ae, current main)
git checkout -q -B main 3439bb3f3c5ebb369deb05b47315a0f8be7c8310
git branch -q --set-upstream-to=origin/main main || true
echo "HEAD $(git rev-parse HEAD) branch $(git rev-parse --abbrev-ref HEAD) origin/main $(git rev-parse refs/remotes/origin/main)"
git for-each-ref --format='%(refname) %(objectname:short)'
rc=0; /mnt/ssd/afldb-cycle-20261223b/heavy.sh R:npm-ci -- npm ci --ignore-scripts --no-audit --no-fund > "$R/npm-ci.log" 2>&1 || rc=$?; echo "npm ci exit $rc"
tail -3 "$R/npm-ci.log"
