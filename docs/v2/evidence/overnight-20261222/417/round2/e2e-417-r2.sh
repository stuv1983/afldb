#!/usr/bin/env bash
# Stream C, ISSUE-417 round 2 (fresh database: first-ever design save with no row): Linux validation (focused suites, typecheck, lint gate) and the isolated production-mode
# browser check. Disposable private cluster on 127.0.0.1:55650, database afldb_v2_c417e2e_test, a synthetic super admin
# made there (password from a 0600 file, TOTP secret captured to a 0600 file and passed by environment, never argv or log),
# production build served on 127.0.0.1:3650. Nothing touches DEV, production or any shared database.
set -uo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
W=/mnt/ssd/afldb-overnight-20261222/C/417
L=$W/logs-r2; S=$W/secrets-r2; E=$W/e2e-evidence-r2
H=/mnt/ssd/afldb-overnight-20261222/heavy.sh
export AFLDB_V2_PG_ROOT=/mnt/ssd/afldb-overnight-20261222/C/pg AFLDB_V2_PG_PORT=55650 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
DB=afldb_v2_c417r2_test
APP_PORT=3650
mkdir -p "$L" "$E"; install -d -m 700 "$S"
cd "$W/src"
git fetch -q origin claude/on-417 && git merge -q --ff-only origin/claude/on-417
REV=$(git rev-parse HEAD)
echo "rev=$REV node=$(node --version) host=$(hostname) $(date -Is)"
[ -d node_modules ] && [ "$(sha256sum package-lock.json | cut -c1-64)" = "$(cat $W/lock.sha 2>/dev/null)" ] || { npm ci --no-audit --no-fund > "$L/npm-ci.log" 2>&1; echo "npm ci exit=$?"; sha256sum package-lock.json | cut -c1-64 > $W/lock.sha; }
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }

# 1. Focused suites, typecheck, lint gate (Node 22).
node node_modules/vitest/vitest.mjs run tests/admin-settings-actions.test.ts tests/auth.test.ts tests/site-design.test.ts > "$L/focused.log" 2>&1; echo "focused exit=$?"
grep -E "Test Files|Tests " "$L/focused.log"

# 2. Disposable cluster and database (schema-only, migrated, privileges).
[ -d "$AFLDB_V2_PG_ROOT/data" ] || { IR init > "$L/pg-init.log" 2>&1; echo "pg init exit=$?"; }
IR start > "$L/pg-start.log" 2>&1; echo "pg start exit=$?"
[ -f "$W/pg-roles.done" ] || { IR roles > "$L/pg-roles.log" 2>&1; rc=$?; echo "pg roles exit=$rc"; [ $rc -eq 0 ] && touch "$W/pg-roles.done"; }
if ! IR list 2>/dev/null | grep -q "^$DB"; then
  IR create-db "$DB" > "$L/pg-createdb.log" 2>&1; echo "create-db exit=$?"
  IR run "$DB" -- npm run -s db:migrate:test > "$L/migrate.log" 2>&1; echo "migrate exit=$?"; tail -2 "$L/migrate.log"
  IR run "$DB" -- npm run -s db:privileges:test > "$L/privileges.log" 2>&1; echo "privileges exit=$?"; tail -2 "$L/privileges.log"
fi
DBQ() { IR run "$DB" -- node -e '
const sql = require("postgres")(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
(async () => {
  const [d] = await sql`SELECT count(*)::int AS n FROM site_settings WHERE key = ${"site.frontend_design"}`;
  const a = await sql`SELECT action, count(*)::int AS n FROM auth_audit_log WHERE action LIKE ${"settings.%"} GROUP BY action ORDER BY action`;
  const first = await sql`SELECT detail FROM auth_audit_log WHERE action = ${"settings.design_selected"} ORDER BY id LIMIT 1`;
  console.log(JSON.stringify({ designRows: d.n, audit: a, firstDesignAudit: first[0]?.detail ?? null }));
  await sql.end();
})().catch((e) => { console.error(String(e)); process.exit(1); });' 2>/dev/null; }
echo "db before: $(DBQ)"

# 3. Synthetic super admin in the disposable database only.
ADMIN_EMAIL=e2e-417-super@example.invalid
[ -f "$S/admin.pw" ] || (umask 077; head -c 24 /dev/urandom | base64 | tr -d '\n/+=' > "$S/admin.pw")
if [ ! -s "$S/totp.secret" ]; then
  ( umask 077
    AFLDB_ADMIN_PASSWORD="$(cat "$S/admin.pw")" AFLDB_ADMIN_ROLE=super_admin \
      node --import tsx tools/v2/isolated-pg.ts run "$DB" -- node node_modules/tsx/dist/cli.mjs tools/admin/create-admin.ts "$ADMIN_EMAIL" super_admin > "$S/create-admin.out" 2>&1
    echo "create-admin exit=$?"
    sed -n 's/^ *Secret (to paste) : \([A-Z2-7]*\)$/\1/p' "$S/create-admin.out" > "$S/totp.secret" )
fi
echo "totp secret captured: $( [ -s "$S/totp.secret" ] && echo yes || echo NO ) (value not printed)"
grep -E "is ready|Error|error" "$S/create-admin.out" | grep -v -i secret | head -3

# 4. Production build (semaphore), then the standalone server on loopback.
if [ "$(cat $W/built.rev 2>/dev/null)" != "$REV" ]; then
  $H C:417-build -- env NEXT_TELEMETRY_DISABLED=1 AFLDB_BUILD_WORKERS=4 node --import tsx tools/v2/isolated-pg.ts run "$DB" -- npm run -s build > "$L/build.log" 2>&1
  rc=$?; echo "build exit=$rc"; tail -5 "$L/build.log"; [ $rc -eq 0 ] && echo "$REV" > $W/built.rev
fi
[ -f "$S/session.secret" ] || (umask 077; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$S/session.secret")
export AFLDB_SESSION_SECRET="$(cat "$S/session.secret")"
setsid env PORT=$APP_PORT HOSTNAME=127.0.0.1 NEXT_TELEMETRY_DISABLED=1 \
  node --import tsx tools/v2/isolated-pg.ts run "$DB" -- bash -c 'cd .next/standalone && exec node server.js' > "$L/server.log" 2>&1 &
echo $! > $W/server.pid
for i in $(seq 1 60); do curl -fsS -o /dev/null "http://127.0.0.1:$APP_PORT/admin/login" && break; sleep 2; done
echo "server: $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$APP_PORT/admin/login) on 127.0.0.1:$APP_PORT (pid file $W/server.pid)"

# 5. The browser check (Playwright, Chromium headless), every DSN from isolated-pg.
rm -rf "$E"; mkdir -p "$E"
AFLDB_E2E_ALLOW_DESIGN_SAVE=1 AFLDB_E2E_BASE_URL=http://127.0.0.1:$APP_PORT AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$E" \
AFLDB_E2E_ADMIN_EMAIL=$ADMIN_EMAIL AFLDB_E2E_ADMIN_PASSWORD="$(cat "$S/admin.pw")" AFLDB_E2E_ADMIN_TOTP_SECRET="$(cat "$S/totp.secret")" \
  node --import tsx tools/v2/isolated-pg.ts run "$DB" -- npx playwright test -c playwright.admin-nav.config.ts --project site-design-save \
  > "$L/e2e.log" 2>&1; echo "playwright exit=$?"
tail -15 "$L/e2e.log"
echo "db after: $(DBQ)"

# 6. Stop the server (only the process group this script started); the cluster keeps running for reruns.
kill -- -"$(cat $W/server.pid)" 2>/dev/null; sleep 2
rm -f tests/admin-nav/.auth/state.json; rmdir tests/admin-nav/.auth 2>/dev/null
echo "git status (must be empty):"; git status --porcelain
echo E2E-DONE
