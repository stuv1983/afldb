#!/usr/bin/env bash
# ISSUE-391 forced-failure rehearsal (owner-authorised 10 Dec 2026). Fresh disposable workspace, loopback only.
# Reads the live checkout; never writes to it, never signals afldb.service. Prints no .env values.
set -uo pipefail
LIVE=/home/arm/projects/afldb
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
PORT=3195
TS=$(date -u +%Y%m%dT%H%M%SZ)
W=/mnt/ssd/afldb-i391-rehearsal-$TS
O=$W/out
say() { echo "[i391 $(date -u +%H:%M:%S)] $*"; }

say "workspace $W"
if ss -ltn | grep -q ":$PORT "; then say "port $PORT busy, abort"; exit 2; fi
mkdir -p "$W/co" "$O"; chmod 700 "$W"

# --- live identity (read only)
LIVE_HEAD=$(git -C "$LIVE" rev-parse HEAD)
LIVE_BUILD=$(cat "$LIVE/.next/standalone/.next/BUILD_ID")
LIVE_PID=$(systemctl show afldb -p MainPID --value)
say "live HEAD $LIVE_HEAD BUILD_ID $LIVE_BUILD MainPID $LIVE_PID health $(curl -s -m 5 http://127.0.0.1:3100/api/health)"
case "$LIVE_HEAD" in f9fe2837*) ;; *) say "live HEAD is not f9fe2837, abort"; exit 2;; esac
df -h /mnt/ssd | tail -1

# --- workspace: source of the live revision, a private copy of node_modules, a copy of the live build (no cache)
git -C "$LIVE" archive "$LIVE_HEAD" | tar -x -C "$W/co"
cp -a "$LIVE/node_modules" "$W/co/node_modules"
mkdir -p "$W/co/.next"
tar -C "$LIVE/.next" --exclude=./cache -cf - . | tar -C "$W/co/.next" -xf -
install -m 600 "$LIVE/.env" "$W/co/.env"
grep -v -E '^(AFLDB_OWNER_DATABASE_URL|AFLDB_TEST_DATABASE_URL|AFLDB_TEST_IMPORT_DATABASE_URL|AFLDB_TEST_AUTH_DATABASE_URL|AFLDB_CODE_TEST_DATABASE_URL|AFLDB_CODE_TEST_IMPORT_DATABASE_URL|AFLDB_DEV_DATABASE_URL|AFLDB_DEV_IMPORT_DATABASE_URL|AFLDB_BACKUP_DATABASE_URL|AFLDB_PROD_DATABASE_URL|AFLDB_PROD_IMPORT_DATABASE_URL|AFLDB_PROD_AUTH_DATABASE_URL|PORT|HOSTNAME|NODE_ENV)=' "$W/co/.env" > "$O/serve.env"
chmod 600 "$O/serve.env"
say ".env keys whose value names the live checkout path (names only): $(grep -E "^[A-Z_]+=.*$LIVE" "$W/co/.env" | cut -d= -f1 | tr '\n' ' ')"
WS_BUILD=$(cat "$W/co/.next/standalone/.next/BUILD_ID")
say "workspace copy BUILD_ID $WS_BUILD; .next entries: $(ls -A "$W/co/.next" | tr '\n' ' ')"
du -sh "$W/co/.next" "$W/co/node_modules" | tr '\n' ' '; echo

# --- asset list from the original build: every static file plus every public file, as served by the standalone server
S="$W/co/.next/standalone"
( cd "$S/.next/static" && find . -type f | sed 's|^\./|/_next/static/|' ) > "$O/asset-urls.txt"
( cd "$S/public" 2>/dev/null && find . -type f | sed 's|^\./|/|' ) >> "$O/asset-urls.txt"
say "asset URLs: $(wc -l < "$O/asset-urls.txt") (static $(find "$S/.next/static" -type f | wc -l), public $(find "$S/public" -type f 2>/dev/null | wc -l))"

check_assets() {
  local label=$1
  while read -r u; do printf '%s %s\n' "$(curl -g -s -o /dev/null -m 10 -w '%{http_code}' "http://127.0.0.1:$PORT$u")" "$u"; done < "$O/asset-urls.txt" > "$O/assets-$label.txt"
  say "assets $label: $(cut -d' ' -f1 "$O/assets-$label.txt" | sort | uniq -c | tr -s ' ' | tr '\n' ';')"
}
probe() {
  local label=$1 path=$2
  local h; h=$(curl -s -m 15 -D - -o /dev/null "http://127.0.0.1:$PORT$path" | tr -d '\r')
  say "$label GET $path -> $(echo "$h" | head -1 | cut -d' ' -f2) build=$(echo "$h" | sed -n 's/^x-afldb-build: //Ip') worker=$(echo "$h" | sed -n 's/^x-afldb-worker: //Ip') pid=$(echo "$h" | sed -n 's/^x-afldb-pid: //Ip')"
}
children() { pgrep -P "$PRIMARY" | tr '\n' ' '; }

# --- serve the original build exactly as afldb.service does (deploy/server-cluster.mjs), on loopback :$PORT
cd "$W/co"
NODE_ENV=production HOSTNAME=127.0.0.1 PORT=$PORT AFLDB_WORKERS=2 AFLDB_TRACE_REQUESTS=on \
  setsid node --env-file="$O/serve.env" deploy/server-cluster.mjs > "$O/server.log" 2>&1 < /dev/null &
PRIMARY=$!
for i in $(seq 1 30); do curl -s -m 2 -o /dev/null "http://127.0.0.1:$PORT/api/health" && break; sleep 1; done
say "primary $PRIMARY ($(ps -o comm= -p "$PRIMARY")), workers: $(children)"
probe before /api/health; probe before /; probe before /seasons/1964
check_assets before

# control: a worker killed on the intact original build restarts
V=$(pgrep -P "$PRIMARY" | head -1); kill -9 "$V"; say "control: SIGKILL worker $V"; sleep 4
say "control: workers now $(children)"
for i in 1 2 3 4; do probe control /api/health; done

# --- forced ISSUE-391 failure: Google answers with an extensionless gstatic URL (offline, Next's own test hook)
cat > "$O/font-mock.cjs" <<'EOF'
const css = (url) => {
  const fam = decodeURIComponent((/family=([^:&]+)/.exec(url) || [])[1] || 'X').replace(/\+/g, ' ');
  return `/* latin */\n@font-face {\n  font-family: '${fam}';\n  font-style: normal;\n  font-weight: 400;\n  font-display: swap;\n  src: url(https://fonts.gstatic.com/l/font?kit=AFLDBi391rehearsal&skey=0&v=1) format('woff2');\n  unicode-range: U+0000-00FF;\n}\n`;
};
module.exports = new Proxy({}, { get: (_t, k) => (typeof k === 'string' ? css(k) : undefined) });
EOF
say "build (AFLDB_SITE_DESIGN=classic, mocked Google responses) starting"
AFLDB_SITE_DESIGN=classic NEXT_FONT_GOOGLE_MOCKED_RESPONSES="$O/font-mock.cjs" npm run build > "$O/build.log" 2>&1
BUILD_RC=$?
say "build exit $BUILD_RC; signature lines:"
grep -n -E "An error occurred in .next/font|reading '1'|loader.js|Build failed|Creating an optimized" "$O/build.log" | head -8
say "after: .next entries: $(ls -A "$W/co/.next" | tr '\n' ' ')"
say "after: standalone server.js $(test -f "$S/server.js" && echo present || echo MISSING); BUILD_ID $(cat "$S/.next/BUILD_ID" 2>/dev/null || echo MISSING); static files $(find "$S/.next/static" -type f 2>/dev/null | wc -l)"

# --- the original build after the failure, still running workers
probe after /api/health; probe after /; probe after /seasons/1964
check_assets after

# --- worker restart on the original build ID after the failure
V=$(pgrep -P "$PRIMARY" | head -1); kill -9 "$V"; say "after: SIGKILL worker $V"; sleep 6
say "after +6s: workers $(children)"
for i in 1 2 3 4; do probe restart /api/health; done
sleep 20
say "after +26s: primary $(ps -o pid= -p "$PRIMARY" >/dev/null && echo alive || echo GONE), workers $(children)"
say "server.log worker exits/errors:"; grep -n -E "exited|giving up|Cannot find|ERR_MODULE_NOT_FOUND|Error" "$O/server.log" | head -12

# --- stop everything we started; remove secrets; leave live untouched
kill -TERM "$PRIMARY" 2>/dev/null; sleep 6; pkill -KILL -P "$PRIMARY" 2>/dev/null; kill -KILL "$PRIMARY" 2>/dev/null
say "left listening on :$PORT: $(ss -ltnp | grep -c ":$PORT ")"
rm -f "$W/co/.env" "$O/serve.env"
say "live after: HEAD $(git -C "$LIVE" rev-parse --short HEAD) BUILD_ID $(cat "$LIVE/.next/standalone/.next/BUILD_ID") MainPID $(systemctl show afldb -p MainPID --value) health $(curl -s -m 5 http://127.0.0.1:3100/api/health)"
du -sh "$W" | cut -f1
echo "W=$W"
