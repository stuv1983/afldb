#!/usr/bin/env bash
# ISSUE-388 P1a PR #41 review fixes: verification in ONE new disposable workspace on the DEV host.
# Usage: bash fix-host.sh <kit-dir = $W/kit> <stamp> <phase>
#   phases: setup tests build admin-check admin-reset serve capture stop revoke shred size
# Loopback only. Never touches /home/arm/projects/afldb (except reading its .env once, at setup), afldb.service,
# ports 3100/8090. Secrets stay in 0600 files under $W/secret and are never printed.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
K="$1"; STAMP="$2"; PHASE="$3"
W="/mnt/ssd/afldb-i388-p1a-fix-$STAMP"
CAND_OLD=/mnt/ssd/afldb-i388-p1a-cand-20261208T1044Z
SHA=13d6f26cd91470d9522cd0efb73cf49641444eff
PF=3893; PO=3894
AT='@'; DOM=example.invalid
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"
S="$W/secret"
case "$PHASE" in
  setup)
    # $W was created empty (mkdir, refusing an existing path) just before the kit was copied into $W/kit.
    if [ -e "$W/repo" ] || [ "$(ls -A "$W" | tr '\n' ' ')" != "kit " ]; then echo "REFUSE: $W is not a fresh workspace"; exit 4; fi
    mkdir -m 700 "$W/out"
    echo "setup start $(date -u +%FT%TZ)"
    git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$W/repo"
    cd "$W/repo"
    git fetch --quiet "$K/p1a-fix.bundle" "claude/issue-388-p1a:refs/heads/p1a-fix"
    git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
    test "$(git rev-parse HEAD)" = "$SHA"; echo "HEAD $(git rev-parse HEAD)"
    install -m 600 /home/arm/projects/afldb/.env .env
    npm ci --include=dev --no-audit --no-fund > "$W/out/npm-ci.log" 2>&1
    echo "setup end $(date -u +%FT%TZ)" ;;
  tests)
    cd "$W/repo"
    { echo "tests/deploy-release.test.ts (vitest, Linux):"
      npx vitest run tests/deploy-release.test.ts 2>&1 | tail -n 8
      echo
      echo "tests/sync-dev-remote.test.sh (Linux):"
      SYNC_DEV_GENERATED_DIR="$K/gen" bash tests/sync-dev-remote.test.sh 2>&1 | grep -E 'e2e 388|passed, |FAIL' ; } | tee "$W/out/linux-tests.txt" ;;
  build)
    cd "$W/repo"
    test ! -e site-design.build.json
    echo "build start $(date -u +%FT%TZ)"
    npm run build > "$W/out/build-output.log" 2>&1
    echo "build end $(date -u +%FT%TZ) BUILD_ID $(cat .next/standalone/.next/BUILD_ID)"
    echo "site-design.build.json: $(cat site-design.build.json)" ;;
  admin-check)
    umask 077; mkdir -p "$S"; printf '%s\n' "$EMAIL" > "$S/admin.email"
    node "$W/repo/issues/open/AFLDB-ISSUE-388-evidence/p1a/tools/admin-sessions.cjs" "$W/repo" "$S/admin.email" | tee "$W/out/admin-census-$(date -u +%H%M%S).json" ;;
  admin-reset)
    # Reset password and TOTP of the EXISTING account id 21 with the repo's own tool (it also revokes its live sessions).
    umask 077
    test -s "$S/admin.email"
    ID=$(node "$W/repo/issues/open/AFLDB-ISSUE-388-evidence/p1a/tools/admin-sessions.cjs" "$W/repo" "$S/admin.email" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);process.stdout.write(String(j.before.user&&j.before.user.id))})')
    if [ "$ID" != 21 ]; then echo "REFUSE: account id is '$ID', not 21"; exit 4; fi
    test ! -e "$S/admin.secret"
    node -e 'process.stdout.write(require("crypto").randomBytes(24).toString("base64url"))' > "$S/admin.secret"
    cd "$W/repo"
    echo "reset start $(date -u +%FT%TZ)"
    set +e
    AFLDB_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_ADMIN_ROLE=super_admin \
      npx tsx tools/admin/create-admin.ts "$(cat "$S/admin.email")" super_admin > "$S/admin-reset.out" 2>&1 < /dev/null
    rc=$?
    set -e
    echo "reset end $(date -u +%FT%TZ) rc=$rc"
    grep -o 'Secret (to paste) : [A-Z2-7]*' "$S/admin-reset.out" | sed 's/.*: //' > "$S/admin.totp"
    test -s "$S/admin.totp"
    grep -c 'is ready' "$S/admin-reset.out" | sed 's/^/ready lines: /'
    ls -l "$S" | awk 'NR>1 {print $1, $NF}' ;;
  serve)
    # Single standalone processes on loopback; logs and pid files in THIS workspace only. The kept P1a candidate build
    # (3ea49ae5's app code) is served read-only as the "before" side of the localhost DOM comparison.
    for pair in "$W:$PF:fix" "$CAND_OLD:$PO:old"; do
      D="${pair%%:*}"; rest="${pair#*:}"; P="${rest%%:*}"; N="${rest#*:}"
      if [ -n "$(ss -ltnH "sport = :$P")" ]; then echo "REFUSE: port $P in use"; exit 4; fi
      ( cd "$D/repo/.next/standalone"
        NODE_ENV=production HOSTNAME=127.0.0.1 PORT="$P" NEXT_TELEMETRY_DISABLED=1 \
          setsid nohup node --env-file="$D/repo/.env" server.js > "$W/out/server-$N.log" 2>&1 < /dev/null &
        echo $! > "$W/out/server-$N.pid" )
    done
    for P in $PF $PO; do
      code=000
      for i in $(seq 1 90); do code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$P/admin/login" || true); [ "$code" = 200 ] && break; sleep 1; done
      echo "port $P /admin/login: $code; listener: $(ss -ltnH "sport = :$P" | awk '{print $4}')"
    done ;;
  capture)
    cd "$W/repo"
    sleep 35 # a fresh TOTP step
    AFLDB_CAP_EMAIL_FILE="$S/admin.email" AFLDB_CAP_PASSWORD_FILE="$S/admin.secret" AFLDB_CAP_TOTP_FILE="$S/admin.totp" \
      node "$K/capture.cjs" "$W/repo" "$PF" "$PO" "$W/out/capture" "$W/repo/.next/standalone/.next/BUILD_ID" "$CAND_OLD/repo/.next/standalone/.next/BUILD_ID" 2>&1 | tee "$W/out/capture.log" ;;
  stop)
    for N in fix old; do
      f="$W/out/server-$N.pid"; [ -f "$f" ] || continue
      p=$(cat "$f"); exe=$(readlink "/proc/$p/cwd" 2>/dev/null || true)
      case "$exe" in "$W"/*|"$CAND_OLD"/*) kill -TERM -- "-$p" 2>/dev/null || kill "$p" 2>/dev/null || true; echo "stopped $N $p ($exe)";; *) echo "$N $p not running ($exe)";; esac
    done
    sleep 2
    ss -ltnH "( sport = :$PF or sport = :$PO )" | wc -l | sed 's/^/listeners left: /' ;;
  revoke)
    node "$W/repo/issues/open/AFLDB-ISSUE-388-evidence/p1a/tools/admin-sessions.cjs" "$W/repo" "$S/admin.email" --revoke | tee "$W/out/admin-sessions-revoke.json" ;;
  shred)
    cp "$S/admin.email" "$W/out/admin.email.kept"; chmod 600 "$W/out/admin.email.kept"
    rm -rf "$S"; test ! -e "$S" && echo "secret dir removed" ;;
  size) du -sh "$W" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
