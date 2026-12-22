#!/usr/bin/env bash
# Stream X: typecheck + lint gate in a separate worktree (so next typegen never touches the build checkout)
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
cd $W/src
[ -d $W/src-tc ] || git worktree add -q --detach $W/src-tc HEAD
cd $W/src-tc && git checkout -q --detach $(cd $W/src && git rev-parse HEAD)
[ -e node_modules ] || ln -s $W/src/node_modules node_modules
echo "rev $(git rev-parse HEAD) node $(node -v) host $(hostname) start $(date -Is)"
/mnt/ssd/afldb-cycle-20261223/heavy.sh X:typecheck -- npm run typecheck > $W/ev/typecheck.log 2>&1; echo "typecheck rc=$?"
/mnt/ssd/afldb-cycle-20261223/heavy.sh X:lintgate -- npm run lint:gate > $W/ev/lintgate.log 2>&1; echo "lint:gate rc=$?"
tail -5 $W/ev/lintgate.log
echo "end $(date -Is)"
