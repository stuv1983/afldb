#!/usr/bin/env bash
# deploy | ISSUE-388 DEV return to dev-v2-main host driver: fetch, workspace, backup, rollback archive, checks
# Owner, 10 Dec 2026: "Move DEV back to dev-v2-main through the gate". On streamanator as arm. DEV only.
# Adapted from p1b/tools/dev-deploy-host.sh (no admin, no preview, no Playwright). One phase per invocation.
# Usage: bash dev-return-host.sh <W> <phase> [args]
#   fetch          live checkout: `git fetch origin` (no prune); require origin/main = the pin; HEAD and branches unchanged
#   ws             W (only kit/ present): W/co = git archive of the pin, node_modules -> live; no .env (not needed)
#   dump           verified-backup step 1 (read-only pg_dump as afldb_backup), W/backup-<UTC>
#   pg-up <port> / verify <port> / pg-down <port>   isolated scratch cluster in W/pg and verified-backup step 2
#   artifact       tar of the SERVING build (.next/BUILD_ID .next/standalone), no .env member, SHA256SUMS-app
#   archive-check  read only: archive exists, SHA256SUMS-app verifies, its BUILD_IDs equal both live files and
#                  zwje8pHoft6oiSNPo04k6, live checkout dev-issue-388-p1b at 82572c61; prints path, size, sha256
#   timers         writer timer state and active afldb-* units (read only)
#   state          read only: live checkout, service, BUILD_ID, porcelain, health, 8x build header, one static asset
#   failstate      read only, after a failed execute: state + .next contents, standalone BUILD_ID presence, archive
#   sdcheck <player> <build>  site-design-check from the live checkout against 127.0.0.1:3100 (read only)
#   listeners      listeners and processes this run could have left
# Secrets stay in the live .env (read by the backup script into its own process); nothing secret is printed.
set -euo pipefail
umask 077
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W="$1"; PHASE="$2"; shift 2
PIN=f9fe28374208924283008b5eed6315b16af9cb55
LIVE=/home/arm/projects/afldb
K="$W/kit"; CO="$W/co"; O="$W/out"
case "$W" in /mnt/ssd/afldb/workspaces/i388-dev-return-main-202612[0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z) ;; *) echo "REFUSE: unexpected workspace $W"; exit 4 ;; esac
pgenv() { export AFLDB_V2_PG_ROOT="$W/pg" AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT="$1"; }
IR() { (cd "$CO" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; return "${PIPESTATUS[0]}"; }
live_build() { tr -d '\r\n' < "$LIVE/.next/standalone/.next/BUILD_ID"; }
OLDB=zwje8pHoft6oiSNPo04k6; OLDBR=dev-issue-388-p1b; OLDREV=82572c61e73ea6bf871d8d872967dcefcb5d0017
ARCH="$W/dev-app-$OLDB.tar"
archinfo() { if [ -f "$ARCH" ]; then echo "archive $ARCH bytes $(stat -c %s "$ARCH") sha256 $(sha256sum "$ARCH" | cut -d' ' -f1)"; else echo "archive $ARCH MISSING"; fi; }
static_status() { # one /_next/static chunk from the given tar listing or directory, and its HTTP status
  local rel="$1"
  if [ -n "$rel" ]; then echo "static asset /_next/static/$rel: $(curl -s -o /dev/null -m 10 -w '%{http_code}' "http://127.0.0.1:3100/_next/static/$rel")"; else echo "static asset: none found"; fi
}
case "$PHASE" in
  fetch)
    cd "$LIVE"
    echo "before: HEAD $(git rev-parse --abbrev-ref HEAD) $(git rev-parse HEAD); origin/main $(git rev-parse refs/remotes/origin/main)"
    git fetch origin 2>&1 | sed 's/^/fetch: /'
    got="$(git rev-parse refs/remotes/origin/main)"
    test "$got" = "$PIN" || { echo "REFUSE: origin/main is $got, not the pin"; exit 4; }
    echo "pin is a descendant of dev-v2-main: $(git merge-base --is-ancestor refs/heads/dev-v2-main "$PIN" && echo yes || echo no)"
    echo "pin is a descendant of $OLDBR: $(git merge-base --is-ancestor "refs/heads/$OLDBR" "$PIN" && echo yes || echo no)"
    rt="$(git diff --name-only "$OLDREV" "$PIN" -- src deploy tools package.json package-lock.json next.config.ts .gitignore | wc -l)"
    echo "runtime paths changed $OLDREV..$PIN: $rt"
    test "$rt" = 0 || { echo "STOP: runtime paths changed (review F-006)"; exit 4; }
    git merge-base --is-ancestor refs/heads/dev-v2-main "$PIN" || { echo "STOP: pin is not a fast-forward of dev-v2-main"; exit 4; }
    git for-each-ref --format='%(refname:short) %(objectname) upstream=%(upstream:short)' "refs/heads/$OLDBR" refs/heads/dev-v2-main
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
    echo "pin $PIN; archive tar sha256 $(git -C "$LIVE" archive "$PIN" | sha256sum | cut -d' ' -f1)"
    echo "co/.env present: $(test -e "$CO/.env" && echo yes || echo no)"
    sha256sum "$K"/* ;;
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
    test "$B" = "$OLDB" || { echo "REFUSE: serving build is $B, not $OLDB"; exit 4; }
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
    if [ "$at" = "$OLDB" ] && [ "$as" = "$OLDB" ] && [ "$lt" = "$OLDB" ] && [ "$ls_" = "$OLDB" ] && [ "$br" = "$OLDBR" ] && [ "$hd" = "$OLDREV" ]; then
      echo "ARCHIVE CHECK PASS"
    else echo "STOP: archive check mismatch"; exit 4; fi ;;
  timers)
    date -u +%FT%TZ
    for u in afldb-settle-afl-api afldb-settle-afltables afldb-email-intake afldb-settle-afl-api-brownlow; do
      echo "$u: $(systemctl show -p ActiveState,ExecMainStartTimestamp --value "$u.service" 2>/dev/null | tr '\n' ' ') next: $(systemctl show -p NextElapseUSecRealtime --value "$u.timer" 2>/dev/null)"
    done
    systemctl list-timers --all --no-pager | grep afldb || true
    echo "active afldb-* service units: $(systemctl list-units --no-pager --no-legend --state=active,activating 'afldb-*.service' | wc -l)" ;;
  state|failstate)
    cd "$LIVE"
    date -u +%FT%TZ
    echo "branch $(git rev-parse --abbrev-ref HEAD) $(git rev-parse HEAD) upstream $(git rev-parse --abbrev-ref '@{u}' 2>/dev/null || echo none)"
    echo "BUILD_ID standalone=$(cat .next/standalone/.next/BUILD_ID 2>/dev/null || echo MISSING) top=$(cat .next/BUILD_ID 2>/dev/null || echo MISSING); record $(cat site-design.build.json 2>/dev/null | tr -d '\n ' || echo none)"
    systemctl show -p MainPID,ActiveState,SubState,ExecMainStartTimestamp afldb | tr '\n' ' '; echo
    echo "porcelain: $(git status --porcelain | wc -l) lines"; git status --porcelain | grep -v -E '^\?\? (\.env\.bak-|docs/rebuild-manifests/afltables_fitzroy_core/settle-)' || true
    git for-each-ref --format='%(refname:short) %(objectname:short) upstream=%(upstream:short) %(upstream:track)' "refs/heads/$OLDBR" refs/heads/dev-v2-main
    echo "health: $(curl -s -m 10 http://127.0.0.1:3100/api/health)"
    for i in 1 2 3 4 5 6 7 8; do curl -s -o /dev/null -m 10 -D - -H 'connection: close' http://127.0.0.1:3100/api/health | grep -iE '^x-afldb-(build|worker):' | tr -d '\r' | tr '\n' ' ' || true; echo; done | sort | uniq -c
    if [ "$PHASE" = state ]; then
      sl="$( (cd .next/standalone/.next/static 2>/dev/null && find chunks -maxdepth 1 -name '*.js' -print -quit) || true)"
      static_status "$sl"
    else
      echo ".next top level: $(ls -A .next | tr '\n' ' ')"
      echo "standalone present: $(test -d .next/standalone && echo yes || echo no); standalone BUILD_ID file: $(test -f .next/standalone/.next/BUILD_ID && echo present || echo absent)"
      sa="$( (tar -tf "$ARCH" 2>/dev/null || true) | grep -m1 -E '^\.next/standalone/\.next/static/chunks/[^/]*\.js$' || true)"
      static_status "${sa#.next/standalone/.next/static/}"
      archinfo
      echo "deploy processes: $(pgrep -u arm -c -x next-server 2>/dev/null || echo 0) next-server; npm: $(pgrep -u arm -c -x npm 2>/dev/null || echo 0)"
      ls -t /mnt/ssd/afldb/records/deploy-preflight/ | head -n 1 | sed 's/^/latest record: /'
      tail -n 40 "/mnt/ssd/afldb/records/deploy-preflight/$(ls -t /mnt/ssd/afldb/records/deploy-preflight/ | head -n 1)"
    fi ;;
  sdcheck)
    cd "$LIVE"
    node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy \
      --player "${1:?player}" --workers 4 --expect-build "${2:?build}" --env-file .env ;;
  listeners)
    ss -ltnpH 2>/dev/null | grep -E "node|postgres|chrom" | awk '{print $4, $6}'
    echo "postgres processes under W: $(pgrep -u arm -c -f "[p]ostgres.*$W" || true)" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
