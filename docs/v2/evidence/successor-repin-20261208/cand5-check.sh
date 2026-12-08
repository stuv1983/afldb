#!/bin/bash
# Disposable typecheck + deploy-release test of the proposed successor candidate (no DB, no services).
set -u
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
C=24a21815706dbff29991bb2bdd32cab253f498db
W=/mnt/ssd/afldb/workspaces/cand5-check-20261208
test -e "$W" && { echo "STOP: $W exists"; exit 2; }
mkdir -p "$W/src" && cd ~/projects/afldb || exit 2
git fetch -q origin main 2>/dev/null || git fetch -q 2>/dev/null
git cat-file -e "$C^{commit}" || { echo "STOP: $C not fetched"; exit 2; }
git archive "$C" | tar -x -C "$W/src"
cd "$W/src"
echo "node $(node --version) npm $(npm --version)"
echo "lock $(sha256sum package-lock.json | cut -c1-16)"
npm ci --no-audit --no-fund > ../npm-ci.log 2>&1; echo "npm ci exit $?"
echo "lock-after $(sha256sum package-lock.json | cut -c1-16)"
npm run -s typecheck > ../typecheck.log 2>&1; echo "typecheck exit $? ($(wc -l < ../typecheck.log) lines)"
npx vitest run tests/deploy-release.test.ts > ../deploy-release.log 2>&1; echo "deploy-release exit $?"
grep -E "Tests +[0-9]" ../deploy-release.log | tail -1
echo "DONE $(date -u +%FT%TZ)"
