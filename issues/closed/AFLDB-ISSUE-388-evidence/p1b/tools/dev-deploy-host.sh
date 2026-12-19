#!/usr/bin/env bash
# deploy | ISSUE-388 P1b DEV deploy host driver: branch, workspace, backup, artifact, E6/E8 checks
# ISSUE-388 P1b DEV deploy (owner, 9 Dec 2026: "Deploy PR #45 to DEV through the gate"), on streamanator as arm.
# Adapted from p1a/tools/dev-deploy-host.sh. One phase per invocation.
# Usage: bash dev-deploy-host.sh <W> <phase> [args]
#   branch     live checkout: git fetch origin; ONE ref-only branch dev-issue-388-p1b --track origin/claude/issue-388-p1b
#   ws         W (only kit/ present): W/co = git archive of the pin, node_modules -> live; NO .env yet (isolated-pg refuses it)
#   envcopy    0600 read-only copy of the live .env into W/co (after the backup verify)
#   dump       verified-backup step 1 (read-only pg_dump as afldb_backup), W/backup-<UTC>
#   pg-up <port> / verify <port> / pg-down <port>   the NEW isolated cluster in W/pg and verified-backup step 2
#   artifact   tar of the SERVING build (.next/BUILD_ID .next/standalone), no .env member, SHA256SUMS-app
#   archive-check  read only (plan 7b item 4): rollback archive exists, SHA256SUMS-app verifies, its BUILD_IDs equal both
#              live files and UvYubSGaeyAmWIKwJlR0I, live checkout dev-v2-main at 33b05485; prints path, size, sha256
#   keys <label>   read only (plan 7b item 2): sha256 12-hex prefixes of preview.previewModeId (archived manifest, live
#              manifest) and of the .next/cache/.previewinfo id, plus its expireAt/mtime; never a raw value
#   timers     writer timer state (read only)
#   precheck   read-only: the build resolver (--check, plain and pinned) and the site-design gate against the service
#   state      read only: live checkout, service, BUILD_ID, workers
#   failstate  read only, after a failed execute: service, health, build headers, .next contents, porcelain
#   sdcheck <player> <build>  site-design-check from the live checkout against 127.0.0.1:3100 (read only)
#   design     stored site design, theme and layout (read only)
#   admin-check / admin-reset / revoke / shred   the temporary admin id 21 (owner-approved)
#   e8-mint <old-build> / e8-replay <new-build>  E8 jar on the old build, replayed on the new one
#   pw <evdir> [VAR=value ...] -- <playwright args>   Playwright from W/co against http://localhost:3100 (loopback only)
#   html       ordinary-session Classic witness (+ INFO normalised HTML vs the P1b candidate)
#   styles     computed-style comparison of the Classic captures with the P1b candidate (fonts run)
#   search <since-iso>   nl_search_log counts (read only)
#   listeners  listeners and processes this run could have left
# Secrets come from 0600 files into the environment, never argv; nothing secret is printed.
set -euo pipefail
umask 077
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W="$1"; PHASE="$2"; shift 2
PIN=82572c61e73ea6bf871d8d872967dcefcb5d0017
BR=dev-issue-388-p1b; UP=origin/claude/issue-388-p1b
LIVE=/home/arm/projects/afldb
K="$W/kit"; CO="$W/co"; S="$W/secret"; O="$W/out"
TAG=afldb-issue388-p1b-dev
BASE=http://localhost:3100
CANDOUT=/mnt/ssd/afldb-i388-p1b-cand-20261209T0057Z/p1b/out
AT='@'; DOM=example.invalid
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"
case "$W" in /mnt/ssd/afldb/workspaces/i388-p1b-dev-deploy-202612[0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z) ;; *) echo "REFUSE: unexpected workspace $W"; exit 4 ;; esac
pgenv() { export AFLDB_V2_PG_ROOT="$W/pg" AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT="$1"; }
IR() { (cd "$CO" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; return "${PIPESTATUS[0]}"; }
envval() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const t=l.trim();if(!t||t[0]==="#")continue;const i=t.indexOf("=");if(i<0)continue;if(t.slice(0,i).trim()!==process.argv[2])continue;let v=t.slice(i+1).trim();if((v[0]==="\""&&v.endsWith("\""))||(v[0]==="'"'"'"&&v.endsWith("'"'"'")))v=v.slice(1,-1);process.stdout.write(v)}' "$1" "$2"; }
live_build() { tr -d '\r\n' < "$LIVE/.next/standalone/.next/BUILD_ID"; }
OLDB=UvYubSGaeyAmWIKwJlR0I; OLDREV=33b05485dd5b42bc8753e10efbd2d270142fd0c3
ARCH="$W/dev-app-$OLDB.tar"
archinfo() { if [ -f "$ARCH" ]; then echo "archive $ARCH bytes $(stat -c %s "$ARCH") sha256 $(sha256sum "$ARCH" | cut -d' ' -f1)"; else echo "archive $ARCH MISSING"; fi; }
case "$PHASE" in
  branch)
    cd "$LIVE"
    test "$(git rev-parse --abbrev-ref HEAD)" = dev-v2-main || { echo "REFUSE: live checkout is not on dev-v2-main"; exit 4; }
    if git show-ref --verify --quiet "refs/heads/$BR"; then echo "REFUSE: $BR exists"; exit 4; fi
    git fetch origin 2>&1 | sed 's/^/fetch: /'
    got="$(git rev-parse "refs/remotes/$UP")"
    test "$got" = "$PIN" || { echo "REFUSE: $UP is $got, not the pin"; exit 4; }
    git branch --track "$BR" "$UP"
    git for-each-ref --format='%(refname:short) %(objectname) upstream=%(upstream:short)' "refs/heads/$BR" refs/heads/dev-v2-main
    echo "HEAD $(git rev-parse --abbrev-ref HEAD) $(git rev-parse HEAD)"
    echo "porcelain lines: $(git status --porcelain | wc -l)" ;;
  ws)
    [ "$(ls -A "$W" | tr '\n' ' ')" = "kit " ] || { echo "REFUSE: $W is not a fresh workspace"; exit 4; }
    install -d -m 700 "$CO" "$O" "$W/pg"
    git -C "$LIVE" cat-file -e "$PIN^{commit}"
    git -C "$LIVE" archive "$PIN" | tar -x -C "$CO"
    ln -s "$LIVE/node_modules" "$CO/node_modules"
    S336="$CO/docs/v2/evidence/issue336-draft-categories-20261105/dev-preview2-20261106/scripts"
    cp "$S336/dev-backup-verify.sh" "$S336/dump-dev.cjs" "$S336/counts.mjs" "$S336/restore.mjs" "$K/"
    T="$CO/issues/open/AFLDB-ISSUE-388-evidence"
    cp "$T/p1b/tools/admin-sessions.cjs" "$T/p1b/tools/compare-styles.cjs" "$T/baseline/tools/normalise-html.cjs" "$K/"
    echo "pin $PIN; archive tar sha256 $(git -C "$LIVE" archive "$PIN" | sha256sum | cut -d' ' -f1)"
    echo "playwright $(node -p 'require(process.argv[1]).version' "$CO/node_modules/@playwright/test/package.json")"
    echo "co/.env present: $(test -e "$CO/.env" && echo yes || echo no)"
    sha256sum "$K"/* ;;
  envcopy)
    test ! -e "$CO/.env"
    install -m 600 "$LIVE/.env" "$CO/.env"
    echo "co/.env mode $(stat -c %a "$CO/.env"); equal to live: $(cmp -s "$LIVE/.env" "$CO/.env" && echo yes || echo no)" ;;
  dump) bash "$K/dev-backup-verify.sh" dump "$W/backup-$(date -u +%Y%m%dT%H%M%SZ)" ;;
  pg-up)
    pgenv "${1:?port}"
    if [ -n "$(ss -ltnH "sport = :$1")" ]; then echo "REFUSE: port $1 in use"; exit 4; fi
    test ! -e "$CO/.env" || { echo "REFUSE: co/.env present (isolated-pg refuses a checkout holding .env)"; exit 4; }
    IR init; IR start; IR roles > "$O/pg-roles.txt"; echo "roles rc=$?"; IR status || true ;;
  verify)
    pgenv "${1:?port}"
    test ! -e "$CO/.env" || { echo "REFUSE: co/.env present"; exit 4; }
    bash "$K/dev-backup-verify.sh" verify "$(ls -d "$W"/backup-*)" "$CO" ;;
  pg-down) pgenv "${1:?port}"; IR stop; sleep 1; echo "listeners on $1: $(ss -ltnH "sport = :$1" | wc -l)" ;;
  artifact)
    cd "$LIVE"
    B="$(live_build)"; A="$W/dev-app-$B.tar"
    test ! -e "$A"
    envm="$(find .next/standalone -regextype posix-extended -regex '.*/\.env($|\..*)' | head -n 5)"
    if [ -n "$envm" ]; then echo "REFUSE: .env-like members present (not archived):"; echo "$envm"; exit 4; fi
    tar -cf "$A" .next/BUILD_ID .next/standalone
    (cd "$W" && sha256sum "$(basename "$A")" > SHA256SUMS-app && cat SHA256SUMS-app)
    echo "entries $(tar -tf "$A" | wc -l); bytes $(stat -c %s "$A"); env members $(tar -tf "$A" | grep -Ec '(^|/)\.env($|[.])' || true)"
    echo "archived BUILD_ID $(tar -xOf "$A" .next/standalone/.next/BUILD_ID); serving $B" ;;
  archive-check)
    cd "$LIVE"
    archinfo
    test -f "$ARCH" || { echo "STOP: archive missing"; exit 4; }
    (cd "$W" && sha256sum -c SHA256SUMS-app) || { echo "STOP: SHA256SUMS-app does not verify"; exit 4; }
    at="$(tar -xOf "$ARCH" .next/BUILD_ID | tr -d '\r\n')"; as="$(tar -xOf "$ARCH" .next/standalone/.next/BUILD_ID | tr -d '\r\n')"
    lt="$(tr -d '\r\n' < .next/BUILD_ID)"; ls_="$(live_build)"
    echo "archived BUILD_ID top=$at standalone=$as; live top=$lt standalone=$ls_; expected $OLDB"
    br="$(git rev-parse --abbrev-ref HEAD)"; hd="$(git rev-parse HEAD)"; echo "live checkout $br $hd"
    if [ "$at" = "$OLDB" ] && [ "$as" = "$OLDB" ] && [ "$lt" = "$OLDB" ] && [ "$ls_" = "$OLDB" ] && [ "$br" = dev-v2-main ] && [ "$hd" = "$OLDREV" ]; then
      echo "ARCHIVE CHECK PASS"
    else echo "STOP: archive check mismatch"; exit 4; fi ;;
  keys)
    cd "$LIVE"
    echo "label ${1:?label} at $(date -u +%FT%TZ)"
    if [ -f "$ARCH" ]; then tar -xOf "$ARCH" .next/standalone/.next/prerender-manifest.json; fi | node -e '
      const fs = require("fs"), c = require("crypto");
      const h = (v) => (typeof v === "string" ? c.createHash("sha256").update(v, "utf8").digest("hex").slice(0, 12) : "MISSING");
      const rd = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
      let stdin = ""; try { stdin = fs.readFileSync(0, "utf8"); } catch {}
      let arch = null; try { arch = stdin ? JSON.parse(stdin) : null; } catch {}
      const live = rd(process.argv[1]); const info = rd(process.argv[2]);
      const a = h(arch && arch.preview && arch.preview.previewModeId);
      const l = h(live && live.preview && live.preview.previewModeId);
      const p = h(info && info.previewModeId);
      let mt = "MISSING"; try { mt = fs.statSync(process.argv[2]).mtime.toISOString(); } catch {}
      const exp = info && typeof info.expireAt === "number" ? new Date(info.expireAt).toISOString() : "MISSING";
      console.log(`archived-manifest ${a}`); console.log(`live-manifest ${l}`);
      console.log(`previewinfo ${p} expireAt ${exp} mtime ${mt}`);
      console.log(`live=previewinfo ${l === p && l !== "MISSING" ? "yes" : "no"}; archived=live ${a === l && a !== "MISSING" ? "yes" : "no"}`);
    ' "$LIVE/.next/standalone/.next/prerender-manifest.json" "$LIVE/.next/cache/.previewinfo"
    echo "live BUILD_ID $(cat .next/standalone/.next/BUILD_ID 2>/dev/null || echo MISSING)" ;;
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
  state|failstate)
    cd "$LIVE"
    date -u +%FT%TZ
    echo "branch $(git rev-parse --abbrev-ref HEAD) $(git rev-parse HEAD) upstream $(git rev-parse --abbrev-ref '@{u}')"
    echo "BUILD_ID standalone=$(cat .next/standalone/.next/BUILD_ID 2>/dev/null || echo MISSING) top=$(cat .next/BUILD_ID 2>/dev/null || echo MISSING); record $(cat site-design.build.json 2>/dev/null | tr -d '\n ' || echo none)"
    systemctl show -p MainPID,ActiveState,SubState,ExecMainStartTimestamp afldb | tr '\n' ' '; echo
    echo "porcelain: $(git status --porcelain | wc -l) lines"; git status --porcelain | grep -v -E '^\?\? (\.env\.bak-|docs/rebuild-manifests/afltables_fitzroy_core/settle-)' || true
    echo "health: $(curl -s -m 10 http://127.0.0.1:3100/api/health)"
    for i in 1 2 3 4 5 6 7 8; do curl -s -o /dev/null -m 10 -D - -H 'connection: close' http://127.0.0.1:3100/api/health | grep -iE '^x-afldb-(build|worker):' | tr -d '\r' | tr '\n' ' '; echo; done | sort | uniq -c
    if [ "$PHASE" = failstate ]; then
      echo ".next top level: $(ls -A .next | tr '\n' ' ')"
      echo "standalone present: $(test -d .next/standalone && echo yes || echo no); standalone BUILD_ID file: $(test -f .next/standalone/.next/BUILD_ID && echo present || echo absent)"
      sa="$( (tar -tf "$ARCH" 2>/dev/null || true) | grep -m1 -E '^\.next/standalone/\.next/static/chunks/.*\.js$' || true)"
      if [ -n "$sa" ]; then echo "static asset /_next/static/${sa#.next/standalone/.next/static/}: $(curl -s -o /dev/null -m 10 -w '%{http_code}' "http://127.0.0.1:3100/_next/static/${sa#.next/standalone/.next/static/}")"; else echo "static asset: none found in the archive"; fi
      archinfo
      echo "node_modules/.package-lock.json: $(stat -c %y node_modules/.package-lock.json 2>/dev/null || echo missing)"
      echo "deploy processes: $(pgrep -u arm -c -x next-server 2>/dev/null || echo 0) next-server; npm: $(pgrep -u arm -c -x npm 2>/dev/null || echo 0)"
      ls -t /mnt/ssd/afldb/records/deploy-preflight/ | head -n 1 | sed 's/^/latest record: /'
      tail -n 40 "/mnt/ssd/afldb/records/deploy-preflight/$(ls -t /mnt/ssd/afldb/records/deploy-preflight/ | head -n 1)"
    fi ;;
  sdcheck)
    cd "$LIVE"
    node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy \
      --player "${1:?player}" --workers 4 --expect-build "${2:?build}" --env-file .env ;;
  design) node "$K/dev-db-read.cjs" "$CO" design ;;
  admin-check)
    install -d -m 700 "$S"; printf '%s\n' "$EMAIL" > "$S/admin.email"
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
  e8-mint) node "$K/dev-e8.cjs" mint "$CO" "$BASE" "$S" "$O/e8-mint.json" "${1:?old build}" ;;
  e8-replay) node "$K/dev-e8.cjs" replay "$CO" "$BASE" "$S" "$O/e8-replay.json" "${1:?new build}" ;;
  pw)
    EV="${1:?evidence dir name}"; shift
    EXTRA=(); while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do EXTRA+=("$1"); shift; done; shift || true
    sleep $(( 32 - $(date +%s) % 30 )) # a fresh TOTP step for the setup sign-in
    ( cd "$CO"
      export AFLDB_E2E_BASE_URL="$BASE" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$O/$EV" AFLDB_E2E_RUN_TAG="$TAG"
      export AFLDB_E2E_BUILD_ID="$(live_build)" AFLDB_E2E_AFLDB_ENV="$(envval .env AFLDB_ENV)"
      export AFLDB_E2E_BETA_EPOCH="$(envval .env AFLDB_BETA_EPOCH)"; [ -n "$AFLDB_E2E_BETA_EPOCH" ] || export AFLDB_E2E_BETA_EPOCH=1
      export AFLDB_E2E_SESSION_SECRET="$(envval .env AFLDB_SESSION_SECRET)"
      export AFLDB_E2E_ADMIN_EMAIL="$(cat "$S/admin.email")" AFLDB_E2E_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_E2E_ADMIN_TOTP_SECRET="$(cat "$S/admin.totp")"
      for a in "${EXTRA[@]}"; do export "$a"; done
      mkdir -p "$O/$EV"
      ./node_modules/.bin/playwright test -c playwright.admin-nav.config.ts "$@" ) ;;
  html)
    node "$K/dev-html.cjs" "$CO" "$BASE" "$(live_build)" "$K/normalise-html.cjs" \
      "$CO/issues/open/AFLDB-ISSUE-388-evidence/p1b/results/fonts-be3591b2/e1/html-compare.json" "$O/html" "$TAG" ;;
  styles)
    node "$K/compare-styles.cjs" "$CO/issues/open/AFLDB-ISSUE-388-evidence/baseline/computed-style.json" "$O/${1:?capture dir}" \
      "$CANDOUT/pw-classic-cand" "$O/compare-styles-classic.json" ;;
  search) node "$K/dev-db-read.cjs" "$CO" search "$TAG" "${1:?since-iso}" ;;
  revoke) node "$K/admin-sessions.cjs" "$CO" "$S/admin.email" --revoke ;;
  shred)
    cp "$S/admin.email" "$O/admin.email.kept"; chmod 600 "$O/admin.email.kept"
    rm -rf "$S"; test ! -e "$S" && echo "secret dir removed"
    rm -f "$CO/tests/admin-nav/.auth/state.json"; echo "saved browser state present: $(test -e "$CO/tests/admin-nav/.auth/state.json" && echo yes || echo no)" ;;
  listeners)
    ss -ltnpH 2>/dev/null | grep -E "node|postgres|chrom" | awk '{print $4, $6}'
    echo "chromium/playwright processes: $(pgrep -u arm -c -f '[c]hrome-linux|[h]eadless_shell|[p]laywright test' || true)" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
