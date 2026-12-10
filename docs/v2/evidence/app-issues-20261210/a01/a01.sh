#!/usr/bin/env bash
# ISSUE-384 A-01: fresh workspace from git archive of a pushed commit, npm ci, the focused unit suite and the
# first-kick-goal integration suite against afldb_test (the DSN comes from the live .env through the environment;
# the database name is asserted to end in _test before anything runs). Usage: bash a01.sh <stamp> <sha>
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
STAMP="$1"; SHA="$2"; W="/mnt/ssd/afldb-i391-a01-$STAMP"
if [ -e "$W" ]; then echo "REFUSE: $W exists"; exit 4; fi
mkdir -m 700 "$W" "$W/out"
git clone --quiet --bare git@github.com-afldb-deploy:stuv1983/afldb.git "$W/git"
mkdir "$W/repo"; git -C "$W/git" archive "$SHA" | tar -x -C "$W/repo"; rm -rf "$W/git"
cd "$W/repo"; install -m 600 /home/arm/projects/afldb/.env .env
npm ci --include=dev --no-audit --no-fund > "$W/out/npm-ci.log" 2>&1
set -a; . ./.env; set +a
node -e 'const u=new URL(process.env.AFLDB_TEST_DATABASE_URL);if(!/_test$/.test(u.pathname))process.exit(9);console.log("test db",u.pathname)'
npx vitest run tests/player-link-mutations.test.ts --no-cache 2>&1 | tail -6 | tee "$W/out/unit.txt"
npx vitest run tests/integration/first-kick-goal-reload-links.test.ts --no-cache 2>&1 | tail -25 | tee "$W/out/integration.txt"
rm -f .env
echo "DONE $(date -u +%FT%TZ)"
