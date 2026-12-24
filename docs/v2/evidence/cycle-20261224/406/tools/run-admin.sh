#!/usr/bin/env bash
# Stream A (c24): admin pages (synthetic super admin in the private DB only) on one isolated Classic build:
# c-probe at 320/390/1440 light+dark, Chromium then Firefox (sequential: one TOTP sign-in per 30 s window), plus the
# a-probe focus walk at 390. usage: [ENGINES="chromium firefox"] run-admin.sh <build> <port> <tag>
set -u
A=/mnt/ssd/afldb-cycle-20261224/A; b="$1"; port="$2"; tag="$3"
ROUTES=${ROUTES:-/admin,/admin/settings,/admin/player-links,/admin/audit,/admin/data-editor,/admin/fixtures,/admin/nl-search,/admin/admins}
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=$A/pw-browsers
$A/build-serve.sh start "$b" "$port" || exit 1
mkdir -p $A/results
for e in ${ENGINES:-chromium firefox}; do
  s=$(date +%s)
  timeout 3600 node $A/c-probe.cjs $A/fix/src "http://127.0.0.1:$port" $A/results/$tag-adm-c-$e.json "$tag-adm-$e" --engine "$e" \
    --widths 320,390,1440 --themes light,dark --routes "$ROUTES" --admin-dir $A/admin-cred --hover 0 2>&1 | tail -2
  sleep 31
  timeout 3600 node $A/a-probe.cjs $A/fix/src "http://127.0.0.1:$port" $A/results/$tag-adm-w-$e.json "$tag-adm-walk-$e" --engine "$e" \
    --widths 390 --routes "$ROUTES" --steps 60 --admin-dir $A/admin-cred 2>&1 | tail -2
  echo "done $tag-adm-$e in $(( $(date +%s) - s ))s"; sleep 31
done
$A/build-serve.sh stop "$port"
echo RUN-ADMIN-DONE $tag
