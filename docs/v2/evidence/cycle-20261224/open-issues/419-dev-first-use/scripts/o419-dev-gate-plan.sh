#!/usr/bin/env bash
# Stream O (cycle 24 Dec 2026): the READ-ONLY DraftGuru bridge import gate `plan --target dev --link-only` against the
# shared DEV database (owner authorisation: read-only DEV database investigation). The gate opens its connection with
# default_transaction_read_only=on and asserts it before any statement (bridge_import_gate.py:60-62, 420-439); it writes
# nothing. Run from stream O's checkout of 4930000b (code identical to DEV's 1dd26324). Only AFLDB_DEV_DATABASE_URL is taken
# from the DEV checkout's .env, inside a subshell, never printed; the gate prints no DSN.
set -u -o pipefail
O=/mnt/ssd/afldb-cycle-20261224/O
cd "$O/w/co" || exit 2
( v=$(grep -m1 '^AFLDB_DEV_DATABASE_URL=' /home/arm/projects/afldb/.env | cut -d= -f2-); v=${v%\"}; v=${v#\"}
  [ -n "$v" ] || { echo "AFLDB_DEV_DATABASE_URL absent" >&2; exit 2; }
  export AFLDB_DEV_DATABASE_URL="$v"; unset v
  .venv/bin/python tools/rebuild/draftguru/bridge_import_gate.py plan --target dev --link-only \
    --label annual-html-20260826 --lineage v3-r20261206 \
    --bridge data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json 2>&1 \
    | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='
  echo "gate rc=${PIPESTATUS[0]}" )
