#!/usr/bin/env bash
# W-VAL item 3: four-worker loopback server for a design build + release.mjs site-design-check --expect <design>. usage: bash s8-sdcheck.sh <design> <port>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W=/mnt/ssd/afldb-i404-val-20261220T1855
D="${1:?}"; P="${2:?}"
bash "$W/s5-serve.sh" start "$D" "$P" four
BID="$(cat "$W/out/$D/BUILD_ID")"
mkdir -p "$W/res/sdcheck"
cd "$W/build"
node deploy/release.mjs site-design-check --url "http://127.0.0.1:$P" --expect "$D" --season 1964 --club fitzroy --player marcus-bontempelli-9025 --workers 4 --expect-build "$BID" --env-file .env > "$W/res/sdcheck/$D.txt" 2>&1
echo "site-design-check $D rc=$? build=$BID"
sed "s#$W#<W>#g" "$W/res/sdcheck/$D.txt" | tail -n 12
echo "--- built design record: $(tr -d '\n ' < "$W/out/$D/site-design.build.json")"
bash "$W/s5-serve.sh" stop "$D" "$P"
