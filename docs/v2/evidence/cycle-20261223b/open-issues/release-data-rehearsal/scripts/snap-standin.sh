#!/usr/bin/env bash
# Stream O: run the 8 Dec snap.py against the afldb_prod STAND-IN in the private rehearsal cluster (127.0.0.1:55881 only).
# The stand-in is a copy of the restored off-host production dump in this disposable cluster, NOT production.
# usage: snap-standin.sh <label> <out.json>
set -u -o pipefail
umask 077
WS=/mnt/ssd/afldb-cycle-20261223b/O/rel
[ "$(cat "$WS/pg/data/postmaster.pid" 2>/dev/null | sed -n 4p)" = "55881" ] || { echo "refusing: rehearsal cluster on 55881 not running" >&2; exit 2; }
sed -e 's/re.fullmatch(r"afldb_v2_.+_test", db)/(db == "afldb_prod" and "@127.0.0.1:55881\/" in dsn)/' "$WS/scripts/snap.py" > "$WS/scripts/.snap-standin.py"
grep -q 'db == "afldb_prod" and "@127.0.0.1:55881/" in dsn' "$WS/scripts/.snap-standin.py" || { echo "refusing: snap guard rewrite failed" >&2; exit 2; }
PW=$("$HOME/.nvm/versions/node/v22.23.2/bin/node" -e 'process.stdout.write(encodeURIComponent(JSON.parse(require("fs").readFileSync(process.argv[1])).afldb_owner))' "$WS/pg/secrets/roles.json")
AFLDB_OWNER_DATABASE_URL="postgres://afldb_owner:$PW@127.0.0.1:55881/afldb_prod" "$WS/co/.venv/bin/python" "$WS/scripts/.snap-standin.py" "$1" "$2"
