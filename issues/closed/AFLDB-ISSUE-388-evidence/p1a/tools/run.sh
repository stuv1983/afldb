#!/usr/bin/env bash
# ISSUE-388 P1a: the DEV-host evidence run, one phase per invocation, against two loopback builds only.
# Usage: bash run.sh <kit-dir> <stamp> <phase>
#   phases: admin serve isr sdcheck html css pw-cand pw-base after-window routes stop revoke search-count
#           search-delete <expected> shred
# Secrets come from 0600 files and the workspace .env into the environment, never argv, and are never printed.
# Every browser request is loopback-only (black-hole proxy plus route guard); AFLDB_E2E_BASE_URL is always set.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
K="$1"; STAMP="$2"; PHASE="$3"
# CSTAMP (optional): a later candidate-only rebuild; base, the admin account and its secrets stay on STAMP.
C="/mnt/ssd/afldb-i388-p1a-cand-${CSTAMP:-$STAMP}"; B="/mnt/ssd/afldb-i388-p1a-base-$STAMP"
PC=3891; PB=3892
TAG=afldb-issue388-p1a
AT='@'; DOM=example.invalid   # addresses are assembled, so no address is written in the evidence folder (plan 5.1)
EMAIL="afldb-i388-p1a-$(echo "$STAMP" | tr 'A-Z' 'a-z')${AT}${DOM}"
P10_EMAIL="afldb-i388-p10-20261208t0906z${AT}${DOM}"   # the P1.0 throwaway account (deleted 8 Dec), for hash substitution
S="/mnt/ssd/afldb-i388-p1a-cand-$STAMP/p1a/secret"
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
pw() { # <repo-of-specs> <base-url> <evidence-dir> <build-dir-for-id> [playwright args...]
  local repo="$1" url="$2" ev="$3" bdir="$4"; shift 4
  sleep 35 # a fresh TOTP step for the setup sign-in
  ( cd "$repo"
    export AFLDB_E2E_BASE_URL="$url" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$ev" AFLDB_E2E_RUN_TAG="$TAG"
    export AFLDB_E2E_CAPTURE_ROUTES="$(routes_json | tr -d '\n')"
    export AFLDB_E2E_BUILD_ID="$(cat "$bdir/.next/BUILD_ID")" AFLDB_E2E_AFLDB_ENV="$(envval "$bdir/.env" AFLDB_ENV)"
    export AFLDB_E2E_BETA_EPOCH="$(envval "$bdir/.env" AFLDB_BETA_EPOCH)"; [ -n "$AFLDB_E2E_BETA_EPOCH" ] || export AFLDB_E2E_BETA_EPOCH=1
    export AFLDB_E2E_SESSION_SECRET="$(envval "$bdir/.env" AFLDB_SESSION_SECRET)"
    export AFLDB_E2E_ADMIN_EMAIL="$(cat "$S/admin.email")" AFLDB_E2E_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_E2E_ADMIN_TOTP_SECRET="$(cat "$S/admin.totp")"
    mkdir -p "$ev"
    npx playwright test -c playwright.admin-nav.config.ts "$@" )
}
case "$PHASE" in
  admin) bash "$K/admin-create.sh" "$C" "$EMAIL" ;;
  serve) bash "$K/serve.sh" start "$C" "$PC" 4; bash "$K/serve.sh" start "$B" "$PB" ;;
  stop) bash "$K/serve.sh" stop "$C" "$PC"; bash "$K/serve.sh" stop "$B" "$PB" ;;
  isr|after-window)
    printf '{"repo":"%s/repo","base":"http://localhost:%s","out":"%s/p1a/isr","isrRoute":"/seasons/1964","clubPath":"/clubs/fitzroy","admin":%s,"runTag":"%s"}' \
      "$C" "$PC" "$C" "$(admin_cfg)" "$TAG" > "$C/p1a/isr.json"
    if [ "$PHASE" = isr ]; then node "$K/isr-proof.cjs" "$C/p1a/isr.json"; else node "$K/isr-proof.cjs" "$C/p1a/isr.json" --after-window; fi ;;
  sdcheck)
    P2=$(node -e 'process.stdout.write(require(process.argv[1]).forSiteDesignCheck)' "$C/p1a/isr/cold-slugs.json")
    ( cd "$C/repo"; node deploy/release.mjs site-design-check --url "http://127.0.0.1:$PC" --expect classic --season 1964 \
        --club fitzroy --player "$P2" --workers 4 --expect-build "$(cat .next/BUILD_ID)" --env-file .env ) | tee "$C/p1a/site-design-check.txt" ;;
  html)
    cat > "$C/p1a/html.json" <<EOF
{"builds":{"cand":{"repo":"$C/repo","base":"http://localhost:$PC"},"base":{"repo":"$B/repo","base":"http://localhost:$PB"}},
 "normaliser":"$K/baseline/tools/normalise-html.cjs","redactor":"$K/baseline/tools/redact-emails.cjs",
 "p10Dir":"$K/baseline","p10Sums":"$K/baseline/SHA256SUMS","admin":$(admin_cfg),
 "p10AdminEmail":"$P10_EMAIL","runTag":"$TAG","out":"$C/p1a/html-compare",
 "routes":$(routes_json)}
EOF
    node "$K/html-compare.cjs" "$C/p1a/html.json" ;;
  css) node "$K/css-bytes.cjs" "$C/repo" "http://127.0.0.1:$PC" "$B/repo" "http://127.0.0.1:$PB" "$C/p1a/css-bytes.json" ;;
  pw-cand) AFLDB_E2E_CAPTURE_BANNER=1 pw "$C/repo" "http://localhost:$PC" "$C/p1a/pw-cand" "$C/repo" --project=site-design-signout 2>&1 | tee "$C/p1a/pw-cand.log" ;;
  # Re-run of the preview suite alone, then sign-out last (its own dependencies already ran in pw-cand).
  pw-preview) pw "$C/repo" "http://localhost:$PC" "$C/p1a/pw-cand" "$C/repo" --project=site-design-preview 2>&1 | tee "$C/p1a/pw-preview.log" ;;
  pw-signout) { pw "$C/repo" "http://localhost:$PC" "$C/p1a/pw-cand" "$C/repo" --project=setup \
                && pw "$C/repo" "http://localhost:$PC" "$C/p1a/pw-cand" "$C/repo" --project=site-design-signout --no-deps; } 2>&1 | tee "$C/p1a/pw-signout.log" ;;
  pw-base)pw "$C/repo" "http://localhost:$PB" "$C/p1a/pw-base" "$B/repo" --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$C/p1a/pw-base.log" ;;
  routes) for W in "$C" "$B"; do awk '/^Route \(app\)/,/^$/' "$W/p1a/build-output.log" > "$W/p1a/route-table.txt"; wc -l < "$W/p1a/route-table.txt"; done
          diff "$B/p1a/route-table.txt" "$C/p1a/route-table.txt" || true ;;
  revoke) node "$K/admin-sessions.cjs" "$C/repo" "$S/admin.email" --revoke | tee "$C/p1a/admin-sessions-revoke.json" ;;
  census) EF="$S/admin.email"; [ -f "$EF" ] || EF="$(dirname "$S")/admin.email.kept"
          node "$K/admin-sessions.cjs" "$C/repo" "$EF" | tee "$C/p1a/admin-census-$(date -u +%H%M%S).json" ;;
  search-count) node "$K/search-log-cleanup.cjs" "$C/repo" "$TAG" ;;
  search-delete) node "$K/search-log-cleanup.cjs" "$C/repo" "$TAG" --delete "$4" | tee "$C/p1a/search-log-cleanup.json" ;;
  shred) cp "$S/admin.email" "$(dirname "$S")/admin.email.kept"; rm -rf "$S"; ls -la "$(dirname "$S")" | grep -c secret || true ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
