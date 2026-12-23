# Stream E negative controls. Never committed or pushed: a disposable clone $V/app3 of the branch with two deliberate
# application mutations, built and served on 3732 from the same disposable copy as the branch run (read-only use).
#   M1 src/db/queries/players.ts      the finals filter compares finals + 1 (off by one): oracle-count tests must fail
#   M2 src/app/players/[slug]/page.tsx a stale slug redirects 307 (redirect) instead of 308 (permanentRedirect)
#   mutate.sh setup | build | start | e2e | stop
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223b/E/scripts/env.sh
A=$V/app3; REV=${MUT_REV:-}; export UI_F=mutate.txt UI_A=$A UI_APP=afldb_v2_e23bapp2_test UI_PORT=3732 UI_LABEL=mut
case "${1:?}" in
setup)
  [ -e $A ] && { echo "app3 exists" >> $E/$UI_F; exit 3; }
  git clone -q --no-checkout https://github.com/stuv1983/afldb.git $A && (cd $A && git checkout -q --detach ${REV:?MUT_REV}) || exit 4
  cd $A
  sed -i "s/^  finals: 'c.finals',$/  finals: '(c.finals + 1)',/" src/db/queries/players.ts
  sed -i 's/^    permanentRedirect(playerPath(player.slug, player.id));$/    redirect(playerPath(player.slug, player.id));/; s/^import { notFound, permanentRedirect } from .next\/navigation.;$/import { notFound, permanentRedirect, redirect } from '"'"'next\/navigation'"'"';/' "src/app/players/[slug]/page.tsx"
  git diff --stat >> $E/$UI_F; git diff > $E/logs/mutations.diff
  (npm ci --no-audit --no-fund > $E/logs/app3-npm-ci.log 2>&1); echo "app3 npm-ci rc=$?" >> $E/$UI_F
  ;;
*) bash $V/scripts/ui.sh "$1" ;;
esac
