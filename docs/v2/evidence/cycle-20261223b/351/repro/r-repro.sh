#!/usr/bin/env bash
# Stream R (c23b), DB-free: does migration 120 on main stop CAND-M's RUNBOOK row 5a (migration 119) at the sitting?
# prodco = a clone shaped like the production checkout after P2: branch main at CAND 3439bb3f, origin/main = PREP.
# No database is contacted: the DSN names port 1 on localhost with no password (connection refused if reached).
set -uo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
R=/mnt/ssd/afldb-cycle-20261223b/R; CO=$R/prodco; PKT=$R/r1-m119-migrate.sh
CAND=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; PREP=79c755ae62f650f020f22576d0c638261da2b0f9
cd "$CO"
hr() { printf '\n===== %s\n' "$*"; }
state() {
  echo "HEAD=$(git rev-parse HEAD) branch=$(git rev-parse --abbrev-ref HEAD) origin/main=$(git rev-parse refs/remotes/origin/main 2>/dev/null || echo ABSENT)"
  echo "checkout migrations: $(ls src/db/migrations/*.sql | wc -l), last $(ls src/db/migrations/*.sql | tail -1 | xargs basename)"
  git show-ref --verify --quiet refs/remotes/origin/main && echo "origin/main migrations: $(git ls-tree --name-only refs/remotes/origin/main src/db/migrations/ | grep -c '\.sql$'), last $(git ls-tree --name-only refs/remotes/origin/main src/db/migrations/ | grep '\.sql$' | tail -1 | xargs basename)"
  echo "git status porcelain lines: $(git status --porcelain --untracked-files=all | wc -l)"
}
packet_inventory() { # the packet's own function, sourced unchanged from main's r1-m119-migrate.sh
  ( R1_LIB_ONLY=1; set +e; source "$PKT"; m119_inventory "$CO" ); echo "packet m119_inventory exit=$?"
}
runner_apply() { # CAND-M's runner, apply mode, prod target, unreachable DSN without a password
  ( export AFLDB_PROD_DATABASE_URL='postgres://nobody@127.0.0.1:1/afldb_prod'; timeout 120 node --import tsx tools/db/migrate.ts --target prod 2>&1 | sed 's/^/  runner| /' ; exit "${PIPESTATUS[0]}" ); echo "runner (apply mode) exit=$?"
}
runner_status() {
  ( export AFLDB_PROD_DATABASE_URL='postgres://nobody@127.0.0.1:1/afldb_prod'; timeout 120 node --import tsx tools/db/migrate.ts --target prod --status 2>&1 | sed 's/^/  runner| /' ; exit "${PIPESTATUS[0]}" ); echo "runner (--status) exit=$?"
}
echo "packet script: $PKT sha256 $(sha256sum < "$PKT" | cut -c1-64) (main 79c755ae blob)"
echo "node $(node -v); git $(git --version | cut -d' ' -f3); host $(hostname); $(date -u +%FT%TZ)"

hr "T1 sitting shape: origin/main = PREP (current main, contains 120)"
git update-ref refs/remotes/origin/main "$PREP"
state; packet_inventory; runner_apply; runner_status

hr "T2 control: origin/main = CAND (as when the packet was rehearsed, before 120 was on main)"
git update-ref refs/remotes/origin/main "$CAND" "$PREP"
state; packet_inventory; runner_apply

hr "T3 candidate fix A (bracket): origin/main moved to CAND only for row 5a with old-value checks, then restored"
git update-ref refs/remotes/origin/main "$PREP" "$CAND"   # back to the sitting shape
git update-ref refs/remotes/origin/main "$CAND" "$PREP" && echo "bracket: origin/main $PREP -> $CAND (old value checked)"
packet_inventory; runner_apply
git update-ref refs/remotes/origin/main "$PREP" "$CAND" && echo "bracket: origin/main restored to PREP (old value checked)"
state

hr "T4 candidate fix B: remote-tracking origin/main absent during row 5a (runner falls back to refs/heads/main = CAND)"
git update-ref -d refs/remotes/origin/main "$PREP" && echo "origin/main deleted (old value checked)"
state; packet_inventory; runner_apply
git update-ref refs/remotes/origin/main "$PREP" "" && echo "origin/main recreated at PREP"
state

export GIT_AUTHOR_NAME=c23b-R GIT_AUTHOR_EMAIL=c23b-r@invalid GIT_COMMITTER_NAME=c23b-R GIT_COMMITTER_EMAIL=c23b-r@invalid
synth() { # NAME: a synthetic commit on CAND adding src/db/migrations/NAME (never pushed; local refs only)
  local idx blob tree; idx=$(mktemp); rm -f "$idx"
  GIT_INDEX_FILE=$idx git read-tree "$CAND"
  blob=$(printf -- '-- synthetic\nSELECT 1;\n' | git hash-object -w --stdin)
  GIT_INDEX_FILE=$idx git update-index --add --cacheinfo 100644 "$blob" "src/db/migrations/$1"
  tree=$(GIT_INDEX_FILE=$idx git write-tree); rm -f "$idx"
  git commit-tree -p "$CAND" -m "synthetic $1" "$tree"
}
SYN120=$(synth 120_synthetic_other.sql); SYN119=$(synth 119_synthetic_other.sql)
echo "synthetic commits: 120 $SYN120, 119 $SYN119"

hr "T5 fix A (origin/main -> CAND only): PREP's migrations leave the inventory, so a different 120 on another branch is NOT seen"
git update-ref refs/remotes/origin/zz-synthetic "$SYN120" ""
git update-ref refs/remotes/origin/main "$CAND" "$PREP"
packet_inventory
git update-ref -d refs/remotes/origin/zz-synthetic "$SYN120"
git update-ref refs/remotes/origin/main "$PREP" "$CAND"

hr "T6 fix A' (origin/main -> CAND and PREP kept visible as refs/remotes/r1-hold/prep): plain, then with the different 120"
git update-ref refs/remotes/r1-hold/prep "$PREP" ""
git update-ref refs/remotes/origin/main "$CAND" "$PREP"
packet_inventory; runner_apply
git update-ref refs/remotes/origin/zz-synthetic "$SYN120" ""
echo "(+ unmerged branch with 120_synthetic_other.sql)"; packet_inventory; runner_apply
git update-ref -d refs/remotes/origin/zz-synthetic "$SYN120"
git update-ref refs/remotes/origin/zz-synthetic "$SYN119" ""
echo "(+ unmerged branch with 119_synthetic_other.sql)"; packet_inventory; runner_apply
git update-ref -d refs/remotes/origin/zz-synthetic "$SYN119"
git update-ref refs/remotes/origin/main "$PREP" "$CAND"
git update-ref -d refs/remotes/r1-hold/prep "$PREP"

hr "T7 sitting shape without any fix, plus an unmerged branch with a different 120 (the collision is reported too)"
git update-ref refs/remotes/origin/zz-synthetic "$SYN120" ""
packet_inventory
git update-ref -d refs/remotes/origin/zz-synthetic "$SYN120"

hr "END"; state; git for-each-ref --format='%(refname) %(objectname:short)'
