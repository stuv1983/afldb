#!/usr/bin/env bash
# S7 E10 pass (host scratch, brief 118): the kit's own P6 spec test "E10 staff pages: /beta and /admin/login anonymous hold no .site-design" (tests/admin-nav/site-design-capture-p6.ts, e10Pass:
# no .site-design / [data-site-design], computed styles equal the Classic file's p6.e10 read, both stored schemes) against ONE running design server, at capture-1440 only.
# It is run.sh's `pw` function with its parameters for `pw-live-p6 <d>`, except the evidence directory ($OUT/s7-e10-<d>) so the S6a pw-live-p6-<d> output is not merged into.
# Usage: bash s7-e10.sh <fr|sd|ca>   (the design server must already run on its port)
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" NEXT_TELEMETRY_DISABLED=1
K=/mnt/ssd/afldb-i388-p6-kit; CS=20261216T0525Z; DS=20261216T0530Z
C=/mnt/ssd/afldb-i388-p6-cand-$CS; OUT=$C/p6/out; TELE=$C/p6/telemetry; NRFILE=$OUT/classic-nr.json; TAG=afldb-issue388-p6
d="${1:?fr|sd|ca}"
declare -A WSD=( [fr]=/mnt/ssd/afldb-i388-p6-fr-$DS [sd]=/mnt/ssd/afldb-i388-p6-sd-$DS [ca]=/mnt/ssd/afldb-i388-p6-ca-$DS )
declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
declare -A DESIGN=( [fr]=footy-record [sd]=stats-desk [ca]=club-archive )
W="${WSD[$d]:?}"
[ -s "$NRFILE" ] || { echo "REFUSE: $NRFILE missing"; exit 4; }
envval() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const t=l.trim();if(!t||t[0]==="#")continue;const i=t.indexOf("=");if(i<0)continue;if(t.slice(0,i).trim()!==process.argv[2])continue;let v=t.slice(i+1).trim();if((v[0]==="\""&&v.endsWith("\""))||(v[0]==="'"'"'"&&v.endsWith("'"'"'")))v=v.slice(1,-1);process.stdout.write(v)}' "$1" "$2"; }
EV="$OUT/s7-e10-$d"; mkdir -p "$EV"
export AFLDB_P5_TELEMETRY_DIR="$TELE" AFLDB_KIT_DIR="$K"
cd "$C/repo"
export AFLDB_E2E_BASE_URL="http://127.0.0.1:${PORT[$d]}" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$EV" AFLDB_E2E_RUN_TAG="$TAG" AFLDB_E2E_TARGET_CLASS=loopback
export AFLDB_E2E_TELEMETRY_DIR="$TELE" AFLDB_E2E_PASS_ID="s7-e10-$d" AFLDB_E2E_PLANNED_LOADS=0
export AFLDB_E2E_CAPTURE_ROUTES="$(node "$K/routes.cjs" capture p6all "${DESIGN[$d]}" | tr -d '\n')"
export AFLDB_E2E_BUILD_ID="$(cat "$W/repo/.next/BUILD_ID")" AFLDB_E2E_AFLDB_ENV="$(envval "$W/repo/.env" AFLDB_ENV)"
export AFLDB_E2E_BETA_EPOCH="$(envval "$W/repo/.env" AFLDB_BETA_EPOCH)"; [ -n "$AFLDB_E2E_BETA_EPOCH" ] || export AFLDB_E2E_BETA_EPOCH=1
export AFLDB_E2E_SESSION_SECRET="$(envval "$W/repo/.env" AFLDB_SESSION_SECRET)"
export AFLDB_E2E_P2=1 AFLDB_E2E_P3=1 AFLDB_E2E_P4=1 AFLDB_E2E_P5=1 AFLDB_E2E_P6=1 AFLDB_E2E_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT=declined AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE"
GREP="\\[p6:${DESIGN[$d]}\\] E10"
npx playwright test -c playwright.admin-nav.config.ts --no-deps --project=capture-1440 --grep "$GREP" 2>&1
