# d-commit.sh <sha with the fix>: the lost COMMIT answer, before (the main checkout) and after (a light worktree at <sha>)
source "$(dirname "$0")/d-env.sh"; git -C $W/chk fetch -q origin claude/c1226-data; [ -d $W/chkc ] || { git -C $W/chk worktree add -q --detach $W/chkc $1; ln -s $W/src/node_modules $W/chkc/node_modules; }
for t in before:$W/src after:$W/chkc; do cd ${t#*:}; db=afldb_v2_c1226dcommit_test; echo "== ${t%%:*} $(git rev-parse HEAD)"; IR create-db $db --template afldb_v2_rb_c1226d_test > /dev/null
  IR run $db -- node --conditions=react-server --import tsx $W/scripts/d-commit.mts $W/pg/secrets/superuser.pw; echo "rc=$?"; IR drop-db $db --acknowledge-destroy $db > /dev/null; done; echo COMMIT-DONE
