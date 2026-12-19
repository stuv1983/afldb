#!/usr/bin/env bash
# deploy | ISSUE-388 P1a DEV deploy host driver: branch, workspace, backup, artifact, checks
# ISSUE-388 P1a DEV deploy (owner-approved "route (a)", 9 Dec 2026), on streamanator as arm. One phase per invocation.
# Usage: bash dev-deploy-host.sh <W> <phase> [args]
#   branch     live checkout: git fetch origin; ONE ref-only branch dev-issue-388-p1a --track origin/claude/issue-388-p1a
#   ws         W (created empty, then the kit copied into W/kit): W/co = git archive of the pin, node_modules -> live, .env 0600
#   dump       verified-backup step 1 (read-only pg_dump as afldb_backup), W/backup-<UTC>
#   pg-up <port> / pg-down   the NEW isolated cluster in W/pg (init, start, roles / stop)
#   verify <port>            verified-backup step 2 on that cluster -> BACKUP-VERIFIED
#   artifact   tar of the SERVING build (.next/BUILD_ID .next/standalone), no .env member, SHA256SUMS-app
#   timers     writer timer state (read only)
#   precheck   read-only: the build resolver (--check) and the site-design gate against the running service
#   state      read only: live checkout, service, BUILD_ID, workers
#   sdcheck <player> <build>  site-design-check from the live checkout against 127.0.0.1:3100 (read only)
#   design     stored site.frontend_design (read only)
#   admin-check / admin-reset / revoke / shred   the temporary admin id 21 (owner-approved)
#   pw <projects...>   Playwright from W/co against http://localhost:3100 (loopback only)
#   html       ordinary-session Classic witness + normalised HTML vs the P1a candidate
#   search <since-iso>   nl_search_log counts (read only)
#   listeners  ports this run could have opened
# Secrets come from 0600 files into the environment, never argv; nothing secret is printed.
set -euo pipefail
umask 077
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W="$1"; PHASE="$2"; shift 2
PIN=63cfda7666d26cbec8adf1b4a0ab14aa75660747
LIVE=/home/arm/projects/afldb
K="$W/kit"; CO="$W/co"; S="$W/secret"; O="$W/out"
TAG=afldb-issue388-p1a-dev
BASE=http://localhost:3100
AT='@'; DOM=example.invalid
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"
case "$W" in /mnt/ssd/afldb/workspaces/i388-p1a-dev-deploy-2026120[89]T*Z) ;; *) echo "REFUSE: unexpected workspace $W"; exit 4 ;; esac
pgenv() { export AFLDB_V2_PG_ROOT="$W/pg" AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT="$1"; }
IR() { (cd "$CO" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; return "${PIPESTATUS[0]}"; }
envval() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const t=l.trim();if(!t||t[0]==="#")continue;const i=t.indexOf("=");if(i<0)continue;if(t.slice(0,i).trim()!==process.argv[2])continue;let v=t.slice(i+1).trim();if((v[0]==="\""&&v.endsWith("\""))||(v[0]==="'"'"'"&&v.endsWith("'"'"'")))v=v.slice(1,-1);process.stdout.write(v)}' "$1" "$2"; }
routes_json() {
  printf '%s' '[{"name":"home","path":"/","audience":"public","expect":200},{"name":"about","path":"/about","audience":"public","expect":200},{"name":"admin-login","path":"/admin/login","audience":"anon","expect":200},{"name":"beta","path":"/beta","audience":"anon","expect":200}]'
}
case "$PHASE" in
  branch)
    cd "$LIVE"
    test "$(git rev-parse --abbrev-ref HEAD)" = dev-v2-main || { echo "REFUSE: live checkout is not on dev-v2-main"; exit 4; }
    if git show-ref --verify --quiet refs/heads/dev-issue-388-p1a; then echo "REFUSE: dev-issue-388-p1a exists"; exit 4; fi
    git fetch origin 2>&1 | sed 's/^/fetch: /'
    got="$(git rev-parse refs/remotes/origin/claude/issue-388-p1a)"
    test "$got" = "$PIN" || { echo "REFUSE: origin/claude/issue-388-p1a is $got, not the pin"; exit 4; }
    git branch --track dev-issue-388-p1a origin/claude/issue-388-p1a
    git for-each-ref --format='%(refname:short) %(objectname) upstream=%(upstream:short)' refs/heads/dev-issue-388-p1a refs/heads/dev-v2-main refs/heads/main
    echo "HEAD $(git rev-parse --abbrev-ref HEAD) $(git rev-parse HEAD)"
    echo "porcelain lines: $(git status --porcelain | wc -l)" ;;
  ws)
    [ "$(ls -A "$W" | tr '\n' ' ')" = "kit " ] || { echo "REFUSE: $W is not a fresh workspace"; exit 4; }
    install -d -m 700 "$CO" "$O" "$W/pg"
    git -C "$LIVE" cat-file -e "$PIN^{commit}"
    git -C "$LIVE" archive "$PIN" | tar -x -C "$CO"
    ln -s "$LIVE/node_modules" "$CO/node_modules"
    install -m 600 "$LIVE/.env" "$CO/.env"
    S336="$CO/docs/v2/evidence/issue336-draft-categories-20261105/dev-preview2-20261106/scripts"
    cp "$S336/dev-backup-verify.sh" "$S336/dump-dev.cjs" "$S336/counts.mjs" "$S336/restore.mjs" "$K/"
    T="$CO/issues/open/AFLDB-ISSUE-388-evidence"
    cp "$T/p1a/tools/admin-sessions.cjs" "$T/p1a/tools/compare-styles.cjs" "$T/baseline/tools/normalise-html.cjs" "$K/"
    echo "pin $PIN; archive tar sha256 $(git -C "$LIVE" archive "$PIN" | sha256sum | cut -d' ' -f1)"
    echo "playwright $(node -p 'require(process.argv[1]).version' "$CO/node_modules/@playwright/test/package.json")"
    sha256sum "$K"/* ;;
  dump) bash "$K/dev-backup-verify.sh" dump "$W/backup-$(date -u +%Y%m%dT%H%M%SZ)" ;;
  pg-up)
    pgenv "${1:?port}"
    if [ -n "$(ss -ltnH "sport = :$1")" ]; then echo "REFUSE: port $1 in use"; exit 4; fi
    IR init; IR start; IR roles > "$O/pg-roles.txt"; echo "roles rc=$?"; IR status || true ;;
  verify) pgenv "${1:?port}"; bash "$K/dev-backup-verify.sh" verify "$(ls -d "$W"/backup-*)" "$CO" ;;
  pg-down) pgenv "${1:?port}"; IR stop; sleep 1; echo "listeners on $1: $(ss -ltnH "sport = :$1" | wc -l)" ;;
  artifact)
    cd "$LIVE"
    B="$(tr -d '\r\n' < .next/standalone/.next/BUILD_ID)"; A="$W/dev-app-$B.tar"
    test ! -e "$A"
    envm="$(find .next/standalone -regextype posix-extended -regex '.*/\.env($|\..*)' | head -n 5)"
    if [ -n "$envm" ]; then echo "REFUSE: .env-like members present (not archived):"; echo "$envm"; exit 4; fi
    tar -cf "$A" .next/BUILD_ID .next/standalone
    (cd "$W" && sha256sum "$(basename "$A")" > SHA256SUMS-app && cat SHA256SUMS-app)
    echo "entries $(tar -tf "$A" | wc -l); bytes $(stat -c %s "$A"); env members $(tar -tf "$A" | grep -Ec '(^|/)\.env($|[.])' || true)"
    echo "archived BUILD_ID $(tar -xOf "$A" .next/standalone/.next/BUILD_ID); serving $B" ;;
  timers)
    date -u +%FT%TZ
    for u in afldb-settle-afl-api afldb-settle-afltables afldb-email-intake afldb-settle-afl-api-brownlow; do
      echo "$u: $(systemctl show -p ActiveState,ExecMainStartTimestamp --value "$u.service" 2>/dev/null | tr '\n' ' ') next: $(systemctl show -p NextElapseUSecRealtime --value "$u.timer" 2>/dev/null)"
    done
    systemctl list-timers --all --no-pager | grep afldb || true ;;
  precheck)
    cd "$CO"
    R="$(./node_modules/.bin/tsx tools/build/resolve-site-design.ts --check)"; echo "resolver --check: $R"
    echo "pinned resolver --check (exit-50 rehearsal): $(AFLDB_SITE_DESIGN=classic ./node_modules/.bin/tsx tools/build/resolve-site-design.ts --check)"
    node deploy/release.mjs site-design-gate --resolved "$R" --url http://127.0.0.1:3100 --env-file .env ;;
  state)
    cd "$LIVE"
    echo "branch $(git rev-parse --abbrev-ref HEAD) $(git rev-parse HEAD) upstream $(git rev-parse --abbrev-ref '@{u}')"
    echo "BUILD_ID $(cat .next/standalone/.next/BUILD_ID); record $(cat site-design.build.json 2>/dev/null || echo none)"
    systemctl show -p MainPID,ActiveState,SubState,ExecMainStartTimestamp afldb | tr '\n' ' '; echo
    echo "porcelain: $(git status --porcelain | wc -l) lines"; git status --porcelain | head -20
    curl -s -m 10 http://127.0.0.1:3100/api/health; echo
    for i in 1 2 3 4 5 6 7 8; do curl -s -o /dev/null -m 10 -D - http://127.0.0.1:3100/api/health | grep -iE '^x-afldb-(build|worker):' | tr -d '\r' | tr '\n' ' '; echo; done | sort | uniq -c ;;
  sdcheck)
    cd "$LIVE"
    node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy \
      --player "${1:?player}" --workers 4 --expect-build "${2:?build}" --env-file .env ;;
  design) node "$K/dev-db-read.cjs" "$CO" design ;;
  admin-check)
    mkdir -p "$S"; printf '%s\n' "$EMAIL" > "$S/admin.email"
    node "$K/admin-sessions.cjs" "$CO" "$S/admin.email" ;;
  admin-reset)
    test -s "$S/admin.email"
    ID=$(node "$K/admin-sessions.cjs" "$CO" "$S/admin.email" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);process.stdout.write(String(j.before.user&&j.before.user.id))})')
    if [ "$ID" != 21 ]; then echo "REFUSE: account id is '$ID', not 21"; exit 4; fi
    test ! -e "$S/admin.secret"
    node -e 'process.stdout.write(require("crypto").randomBytes(24).toString("base64url"))' > "$S/admin.secret"
    cd "$CO"
    set +e
    AFLDB_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_ADMIN_ROLE=super_admin \
      ./node_modules/.bin/tsx tools/admin/create-admin.ts "$(cat "$S/admin.email")" super_admin > "$S/admin-reset.out" 2>&1 < /dev/null
    rc=$?
    set -e
    echo "reset $(date -u +%FT%TZ) rc=$rc"
    grep -o 'Secret (to paste) : [A-Z2-7]*' "$S/admin-reset.out" | sed 's/.*: //' > "$S/admin.totp"
    test -s "$S/admin.totp"
    grep -c 'is ready' "$S/admin-reset.out" | sed 's/^/ready lines: /'
    ls -l "$S" | awk 'NR>1 {print $1, $NF}' ;;
  pw)
    sleep $(( 32 - $(date +%s) % 30 )) # a fresh TOTP step for the setup sign-in
    ( cd "$CO"
      export AFLDB_E2E_BASE_URL="$BASE" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$O/pw" AFLDB_E2E_RUN_TAG="$TAG"
      export AFLDB_E2E_CAPTURE_ROUTES="$(routes_json)"
      export AFLDB_E2E_BUILD_ID="$(cat "$LIVE/.next/standalone/.next/BUILD_ID")" AFLDB_E2E_AFLDB_ENV="$(envval .env AFLDB_ENV)"
      export AFLDB_E2E_BETA_EPOCH="$(envval .env AFLDB_BETA_EPOCH)"; [ -n "$AFLDB_E2E_BETA_EPOCH" ] || export AFLDB_E2E_BETA_EPOCH=1
      export AFLDB_E2E_SESSION_SECRET="$(envval .env AFLDB_SESSION_SECRET)"
      export AFLDB_E2E_ADMIN_EMAIL="$(cat "$S/admin.email")" AFLDB_E2E_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_E2E_ADMIN_TOTP_SECRET="$(cat "$S/admin.totp")"
      mkdir -p "$O/pw"
      ./node_modules/.bin/playwright test -c playwright.admin-nav.config.ts "$@" ) ;;
  html)
    node "$K/dev-html.cjs" "$CO" "$BASE" "$(cat "$LIVE/.next/standalone/.next/BUILD_ID")" "$K/normalise-html.cjs" \
      "$CO/issues/open/AFLDB-ISSUE-388-evidence/p1a/results/html-compare.json" "$O/html" "$TAG" ;;
  search) node "$K/dev-db-read.cjs" "$CO" search "$TAG" "${1:?since-iso}" ;;
  revoke) node "$K/admin-sessions.cjs" "$CO" "$S/admin.email" --revoke ;;
  shred)
    cp "$S/admin.email" "$O/admin.email.kept"; chmod 600 "$O/admin.email.kept"
    rm -rf "$S"; test ! -e "$S" && echo "secret dir removed" ;;
  listeners) ss -ltnpH 2>/dev/null | grep -E "node|postgres|chrom" | awk '{print $4, $6}' ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
