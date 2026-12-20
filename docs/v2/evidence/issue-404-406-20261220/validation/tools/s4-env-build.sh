#!/usr/bin/env bash
# W-VAL item 3: write the disposable .env (private cluster only), then build the 4 designs one at a time.
# usage: bash s4-env-build.sh env | build <design...>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
export AFLDB_BUILD_WORKERS=4
W=/mnt/ssd/afldb-i404-val-20261220T1855
PW="$(cat "$W/pgpass.txt")"
DB=afldb_i404_val_rehearsal
case "${1:?}" in
  env)
    umask 077
    SECRET="$(head -c 36 /dev/urandom | od -An -tx1 | tr -d ' \n')"
    cat > "$W/build/.env" <<EOF
AFLDB_ENV=development
AFLDB_BASE_URL=http://127.0.0.1:3890
DATABASE_URL=postgresql://afldb_app:$PW@127.0.0.1:55441/$DB
AFLDB_AUTH_DATABASE_URL=postgresql://afldb_auth:$PW@127.0.0.1:55441/$DB
AFLDB_IMPORT_DATABASE_URL=postgresql://afldb_import:$PW@127.0.0.1:55441/$DB
AFLDB_OWNER_DATABASE_URL=postgresql://afldb_owner:$PW@127.0.0.1:55441/$DB
AFLDB_SESSION_SECRET=$SECRET
AFLDB_BETA_GATE=off
AFLDB_BETA_EPOCH=1
EOF
    chmod 600 "$W/build/.env"; echo ".env written ($(wc -l < "$W/build/.env") lines, 0600, cluster-private DSNs only)" ;;
  build)
    shift
    cd "$W/build"
    LOCK=/mnt/ssd/afldb-i404-val-build.lock
    mkdir "$LOCK" 2>/dev/null || { echo "REFUSE build lock held"; exit 4; }; trap 'rm -rf "$LOCK"' EXIT
    for d in "$@"; do
      out="$W/out/$d"; [ -e "$out" ] && { echo "skip $d exists"; continue; }
      rm -rf .next site-design.build.json
      echo "build $d start $(date -u +%T)"
      AFLDB_SITE_DESIGN="$d" npm run build > "$W/log/build-$d.log" 2>&1; rc=$?
      echo "build $d end $(date -u +%T) rc=$rc id=$(cat .next/standalone/.next/BUILD_ID 2>/dev/null) $(tr -d '\n ' < site-design.build.json 2>/dev/null)"
      [ $rc = 0 ] || { tail -25 "$W/log/build-$d.log"; exit 1; }
      mkdir -p "$out"; cp -a .next/standalone "$out/standalone"; cp site-design.build.json "$out/" 2>/dev/null || true
      cp .next/BUILD_ID "$out/BUILD_ID"
      grep -cE "^(\s*)(⚠|warn)" "$W/log/build-$d.log" | sed "s/^/warning lines: /"
    done
    echo BUILD-DONE ;;
esac
