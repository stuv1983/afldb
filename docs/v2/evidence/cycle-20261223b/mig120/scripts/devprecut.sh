# Stream Q: READ-ONLY --phase pre-cutover against afldb_dev from the 79c755ae checkout $Q/co (snapshot to Q evidence only).
set -uo pipefail; umask 077
Q=/mnt/ssd/afldb-cycle-20261223b/Q; export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
O=$Q/evidence/dev/precutover-post.txt; cd $Q/co
AFLDB_OWNER_DATABASE_URL="$(node -e '
  const t=require("fs").readFileSync("/home/arm/projects/afldb/.env","utf8");
  const m=t.match(/^AFLDB_OWNER_DATABASE_URL=(.*)$/m); const u=m?m[1].trim().replace(/^["\x27]|["\x27]$/g,""):"";
  const p=u?new URL(u):null; if(!p||p.pathname.slice(1)!=="afldb_dev"||decodeURIComponent(p.username)!=="afldb_owner"){process.exit(4);}
  process.stdout.write(u);')" || exit 4
export AFLDB_OWNER_DATABASE_URL PGAPPNAME=afldb-c23b-Q-readonly
{ date -u +%FT%TZ; node --import tsx tools/db/promotion-check.ts --environment dev --phase pre-cutover --database afldb_dev \
    --snapshot $Q/evidence/dev/precutover-snapshot-post.json 2>&1 | sed 's/postgres[a-z]*:\/\/[^ ]*/<dsn>/g'; echo "rc=${PIPESTATUS[0]}"; } > $O
grep -E "^\[(PASS|FAIL|WARN)\]|PROMOTION CHECK|^rc=|unledgered" $O
