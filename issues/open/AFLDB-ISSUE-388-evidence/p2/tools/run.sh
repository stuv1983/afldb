#!/usr/bin/env bash
# ISSUE-388 P1b: the DEV-host evidence run, one phase per invocation, against loopback builds only.
# Usage: bash run.sh <kit-dir> <base-stamp> <cand-stamp> <phase> [args]
#   builds: base (f76904ad, :3892 single process), cand (:3891, 4 traced workers),
#           fr / sd / ca env-unready builds (:3893 / :3894 / :3895, 4 traced workers each)
#   phases: admin serve serve-designs isr redeploy sdcheck html css routes pw-classic pw-preview pw-suite pw-signout
#           pw-live <fr|sd|ca> after-window revoke census search-count shred stop
# Secrets come from 0600 files and the workspace .env into the environment, never argv, and are never printed.
# Every browser request is loopback-only (black-hole proxy plus route guard). /search renders carry
# x-afldb-run-tag: afldb-issue388-p1b (servers run with AFLDB_NL_RUN_TAG=accept); those rows are counted, NOT deleted.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
K="$1"; BSTAMP="$2"; CSTAMP="$3"; PHASE="$4"; ARG="${5:-}"
B="/mnt/ssd/afldb-i388-p1b-base-$BSTAMP"; C="/mnt/ssd/afldb-i388-p1b-cand-$CSTAMP"
declare -A WS=( [fr]="/mnt/ssd/afldb-i388-p1b-fr-$CSTAMP" [sd]="/mnt/ssd/afldb-i388-p1b-sd-$CSTAMP" [ca]="/mnt/ssd/afldb-i388-p1b-ca-$CSTAMP" )
declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
declare -A DESIGN=( [fr]=footy-record [sd]=stats-desk [ca]=club-archive )
PC=3891; PB=3892
TAG=afldb-issue388-p1b
AT='@'; DOM=example.invalid   # assembled, so no address is written in the evidence folder (plan 5.1)
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"   # the existing temporary admin, auth_users.id 21
S="$C/p1b/secret"
OUT="$C/p1b/out"
envval() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const t=l.trim();if(!t||t[0]==="#")continue;const i=t.indexOf("=");if(i<0)continue;if(t.slice(0,i).trim()!==process.argv[2])continue;let v=t.slice(i+1).trim();if((v[0]==="\""&&v.endsWith("\""))||(v[0]==="'"'"'"&&v.endsWith("'"'"'")))v=v.slice(1,-1);process.stdout.write(v)}' "$1" "$2"; }
routes_json() {
  cat <<'JSON'
[{"name":"home","path":"/","audience":"public","expect":200},
 {"name":"player","path":"/players/jack-dyer-6244","audience":"public","expect":200},
 {"name":"club","path":"/clubs/fitzroy","audience":"public","expect":200},
 {"name":"season","path":"/seasons/1964","audience":"public","expect":200},
 {"name":"search-no-match","path":"/search?q=zzqxv","audience":"public","expect":200},
 {"name":"about","path":"/about","audience":"public","expect":200},
 {"name":"privacy","path":"/privacy","audience":"public","expect":200},
 {"name":"unmatched","path":"/afldb-design-check-404","audience":"public","expect":404},
 {"name":"aflw","path":"/aflw","audience":"public","expect":200},
 {"name":"beta","path":"/beta","audience":"anon","expect":200},
 {"name":"admin-login","path":"/admin/login","audience":"anon","expect":200},
 {"name":"admin","path":"/admin","audience":"admin","expect":200},
 {"name":"admin-settings","path":"/admin/settings","audience":"admin","expect":200}]
JSON
}
admin_cfg() { printf '{"emailFile":"%s/admin.email","passwordFile":"%s/admin.secret","totpFile":"%s/admin.totp"}' "$S" "$S" "$S"; }
# pw <base-url> <evidence-dir> <build-repo> [env assignments...] -- [playwright args...]
pw() {
  local url="$1" ev="$2" bdir="$3"; shift 3
  local extra=(); while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do extra+=("$1"); shift; done; shift || true
  ( cd "$C/repo"
    export AFLDB_E2E_BASE_URL="$url" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$ev" AFLDB_E2E_RUN_TAG="$TAG"
    export AFLDB_E2E_CAPTURE_ROUTES="$(routes_json | tr -d '\n')"
    export AFLDB_E2E_BUILD_ID="$(cat "$bdir/.next/BUILD_ID")" AFLDB_E2E_AFLDB_ENV="$(envval "$bdir/.env" AFLDB_ENV)"
    export AFLDB_E2E_BETA_EPOCH="$(envval "$bdir/.env" AFLDB_BETA_EPOCH)"; [ -n "$AFLDB_E2E_BETA_EPOCH" ] || export AFLDB_E2E_BETA_EPOCH=1
    export AFLDB_E2E_SESSION_SECRET="$(envval "$bdir/.env" AFLDB_SESSION_SECRET)"
    if [ -f "$S/admin.secret" ]; then
      export AFLDB_E2E_ADMIN_EMAIL="$(cat "$S/admin.email")" AFLDB_E2E_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_E2E_ADMIN_TOTP_SECRET="$(cat "$S/admin.totp")"
    fi
    for a in "${extra[@]}"; do export "$a"; done
    mkdir -p "$ev"
    npx playwright test -c playwright.admin-nav.config.ts "$@" )
}
totp_wait() { sleep $(( 30 - $(date +%s) % 30 + 3 )); }  # a fresh TOTP step for each sign-in
isr_cfg() {
  printf '{"repo":"%s/repo","base":"http://localhost:%s","out":"%s/isr","isrRoute":"/seasons/1964","clubPath":"/clubs/fitzroy","admin":%s,"runTag":"%s","design":"stats-desk"}' \
    "$C" "$PC" "$OUT" "$(admin_cfg)" "$TAG" > "$C/p1b/isr.json"
}
mkdir -p "$OUT"
case "$PHASE" in
  admin) bash "$K/admin-create.sh" "$C" "$EMAIL" ;;
  serve) bash "$K/serve.sh" start "$C" "$PC" 4; bash "$K/serve.sh" start "$B" "$PB" ;;
  serve-designs) for d in fr sd ca; do bash "$K/serve.sh" start "${WS[$d]}" "${PORT[$d]}" 4; done ;;
  stop) bash "$K/serve.sh" stop "$C" "$PC"; bash "$K/serve.sh" stop "$B" "$PB"
        for d in fr sd ca; do [ -d "${WS[$d]}" ] && bash "$K/serve.sh" stop "${WS[$d]}" "${PORT[$d]}"; done; true ;;
  routes) for W in "$C" "${WS[fr]}" "${WS[sd]}" "${WS[ca]}"; do
            echo "== $(basename "$W") vs base"; diff "$B/p1b/route-table.txt" "$W/p1b/route-table.txt" && echo "IDENTICAL"; done; true ;;
  isr) isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p1b/isr.json" | tee "$OUT/isr-proof.txt" ;;
  after-window) isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p1b/isr.json" --after-window | tee "$OUT/isr-after-window.txt" ;;
  redeploy) isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p1b/isr.json" --redeploy "http://localhost:${PORT[fr]}" footy-record | tee "$OUT/redeploy.txt" ;;
  sdcheck)
    P2=$(node -e 'process.stdout.write(require(process.argv[1]).forSiteDesignCheck)' "${COLD:-$OUT/isr/cold-slugs.json}")
    for d in fr sd ca; do W="${WS[$d]}"
      ( cd "$W/repo"; node deploy/release.mjs site-design-check --url "http://127.0.0.1:${PORT[$d]}" --expect "${DESIGN[$d]}" \
          --season 1964 --club fitzroy --player "$P2" --workers 4 --expect-build "$(cat .next/BUILD_ID)" --env-file .env ) 2>&1 | tee "$OUT/site-design-check-$d.txt"
    done ;;
  html)
    cat > "$C/p1b/html.json" <<EOF
{"builds":{"cand":{"repo":"$C/repo","base":"http://localhost:$PC"},"base":{"repo":"$B/repo","base":"http://localhost:$PB"}},
 "normaliser":"$K/baseline/tools/normalise-html.cjs","redactor":"$K/baseline/tools/redact-emails.cjs",
 "p10Dir":"$K/baseline","p10Sums":"$K/baseline/SHA256SUMS","admin":$(admin_cfg),
 "runTag":"$TAG","out":"$OUT/html-compare","stripSettingsSection":false,
 "routes":$(routes_json)}
EOF
    totp_wait; node "$K/html-compare.cjs" "$C/p1b/html.json" | tee "$OUT/html-compare.txt" ;;
  css) node "$K/css-bytes.cjs" "$C/repo" "http://127.0.0.1:$PC" "$B/repo" "http://127.0.0.1:$PB" "$OUT/css-bytes.json" ;;
  pw-classic) # Classic captures of cand and base (5.1 computed style, 5.3 Classic regression)
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-classic-cand" "$C/repo" -- --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-classic-cand.log"
    totp_wait; pw "http://localhost:$PB" "$OUT/pw-classic-base" "$B/repo" -- --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-classic-base.log" ;;
  pw-preview) # 5.3 P1b: the 9 public + 2 staff routes in preview of each design, states, nav parity, preset equality
    # Optional (PR #45 review run): PW_DESIGNS (comma list), PW_GREP (Playwright --grep), PW_TAG (output suffix).
    S_="${PW_TAG:+-$PW_TAG}"; G_=(); [ -n "${PW_GREP:-}" ] && G_=(--grep "$PW_GREP")
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-preview$S_" "$C/repo" AFLDB_E2E_CAPTURE_MODE=preview AFLDB_E2E_CAPTURE_DESIGNS="${PW_DESIGNS:-footy-record,stats-desk,club-archive}" \
      -- --project=capture-1440 --project=capture-834 --project=capture-390 "${G_[@]}" 2>&1 | tee "$OUT/pw-preview$S_.log" ;;
  pw-suite) # 5.5 / 5.4 item 5 with Stats Desk
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=site-design-preview 2>&1 | tee "$OUT/pw-suite.log" ;;
  pw-signout) # last use of the shared Playwright admin session
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=setup 2>&1 | tee "$OUT/pw-signout.log"
    pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=site-design-signout --no-deps 2>&1 | tee -a "$OUT/pw-signout.log" ;;
  pw-live) d="$ARG"; W="${WS[$d]}"   # 5.6 item 3 (+ item 4 on `unmatched`), anonymous, consent unanswered
    S_="${PW_TAG:+-$PW_TAG}"
    pw "http://127.0.0.1:${PORT[$d]}" "$OUT/pw-live-$d$S_" "$W/repo" AFLDB_E2E_CAPTURE_MODE=live AFLDB_E2E_CAPTURE_EXPECT_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT=unanswered \
      -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-live-$d$S_.log" ;;
  revoke) node "$K/admin-sessions.cjs" "$C/repo" "$S/admin.email" --revoke | tee "$OUT/admin-sessions-revoke.json" ;;
  census) EF="$S/admin.email"; [ -f "$EF" ] || EF="$C/p1b/admin.email.kept"
          node "$K/admin-sessions.cjs" "$C/repo" "$EF" | tee "$OUT/admin-census-$(date -u +%H%M%S).json" ;;
  search-count) node "$K/search-log-count.cjs" "$C/repo" | tee "$OUT/search-count-$(date -u +%H%M%S).json" ;;
  shred) cp "$S/admin.email" "$C/p1b/admin.email.kept"; chmod 600 "$C/p1b/admin.email.kept"; rm -rf "$S"; ls -la "$C/p1b" | grep -c secret || true ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
