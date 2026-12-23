# Stream Q: READ-ONLY gates against shared DEV afldb_dev, from the 79c755ae checkout in $Q/co (never the DEV checkout).
# The owner DSN is read from DEV's .env into this process's environment only (never argv, never printed).
#   bash devgates.sh <label>   -> $Q/evidence/dev/gates-<label>.txt
#   1. gates.mts (Q_DEV=1): ledger, triggers, the replay gate and the unledgered-resolution (pre-cutover) gate, read-only
#   2. the supported CLI: promotion-check --environment dev --phase adjudications --database afldb_dev (read-only session)
set -uo pipefail
umask 077
Q=/mnt/ssd/afldb-cycle-20261223b/Q
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
L=${1:?label}
O=$Q/evidence/dev/gates-$L.txt
cd $Q/co
AFLDB_OWNER_DATABASE_URL="$(node -e '
  const t=require("fs").readFileSync("/home/arm/projects/afldb/.env","utf8");
  const m=t.match(/^AFLDB_OWNER_DATABASE_URL=(.*)$/m); const u=m?m[1].trim().replace(/^["\x27]|["\x27]$/g,""):"";
  const p=u?new URL(u):null; if(!p||p.pathname.slice(1)!=="afldb_dev"||decodeURIComponent(p.username)!=="afldb_owner"){process.exit(4);}
  process.stdout.write(u);')" || { echo "REFUSE: DEV owner url is not afldb_owner@afldb_dev" | tee $O; exit 4; }
export AFLDB_OWNER_DATABASE_URL
export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=120s' PGAPPNAME=afldb-c23b-Q-readonly
{ date -u +%FT%TZ
  echo "--- gates.mts (Q_DEV=1)"
  Q_DEV=1 node --import tsx $Q/scripts/gates.mts; echo "rc=$?"
  echo "--- npm run db:promotion:check -- --environment dev --phase adjudications --database afldb_dev"
  node --import tsx tools/db/promotion-check.ts --environment dev --phase adjudications --database afldb_dev 2>&1 | sed 's/postgres[a-z]*:\/\/[^ ]*/<dsn>/g'
  echo "rc=${PIPESTATUS[0]}"
} > $O 2>&1
unset AFLDB_OWNER_DATABASE_URL
cat $O
