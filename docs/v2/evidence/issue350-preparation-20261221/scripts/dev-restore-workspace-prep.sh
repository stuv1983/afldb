#!/usr/bin/env bash
# ISSUE-350 (23 Dec 2026 sitting): prepare and verify the dedicated streamanator restore workspace. Owner-authorised 21 Dec 2026.
# Writes only under $P. Never touches production, the shared DEV database (afldb_dev), the DEV app or PostgreSQL service, timers or cron.
# Reads (never writes) the DEV checkout /home/arm/projects/afldb (node_modules copy source, venv link) and the off-host dump copy.
#   bash i350-rw-prep.sh setup | validate | restoretest
set -u -o pipefail
export LC_ALL=C
umask 077
P=/mnt/ssd/afldb-i350-20261223
R=7d92042fd11010eaa20966e2f49ae7a93e286568
TAR=$P/pack/cand.tar.gz
TAR_SHA=176a6df1ab34dbd308d321060456498e2c1487e5e0f7c314e4dc9c66148d3fbc
W=$P/rw
PORT=55493
DEVC=/home/arm/projects/afldb
OFF=/mnt/ssd/afldb-offhost-prod
DUMP=$OFF/afldb_prod-20261221-022501.dump
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export AFLDB_V2_PG_ROOT="$W/pg-root" AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=$PORT
say() { echo "$(date -u +%FT%TZ) $*"; }
stop() { echo "STOP: $*"; exit 3; }
dev_services() { for u in afldb.service postgresql@16-main.service; do echo "$u $(systemctl is-active $u 2>&1) MainPID=$(systemctl show -p MainPID --value $u 2>&1)"; done; }
mkdir -p -m 700 "$P/logs"

case "${1:-}" in
setup)
  say "S0 inputs"
  [ -f "$TAR" ] || stop "no tarball at $TAR"
  [ "$(sha256sum "$TAR" | cut -d' ' -f1)" = "$TAR_SHA" ] || stop "tarball sha256 mismatch"
  echo "tarball sha256 $TAR_SHA bytes $(stat -c %s "$TAR")"
  [ ! -e "$W" ] && [ ! -e "$P/deps" ] && [ ! -e "$P/qual" ] || stop "workspace parts already exist"
  ss -ltn | awk '{print $4}' | grep -qE ":$PORT$" && stop "port $PORT already listening"
  echo "DEV services BEFORE:"; dev_services | tee "$P/logs/dev-before-setup.txt"

  say "S1 qualification checkout from the same tarball"
  mkdir -m 700 "$P/qual" && tar xzf "$TAR" -C "$P/qual" || stop "extract failed"
  Q=$P/qual/cand
  [ "$(git -C "$Q" rev-parse HEAD)" = "$R" ] && [ "$(git -C "$Q" status --porcelain | wc -l)" = 0 ] || stop "qual checkout not clean at $R"
  echo "qual checkout clean at $(git -C "$Q" rev-parse HEAD), tracked $(git -C "$Q" ls-files | wc -l)"

  say "S2 dependencies: verified copy of the DEV checkout's node_modules (read only from DEV; lockfile equality first)"
  L_R=$(sha256sum "$Q/package-lock.json" | cut -d' ' -f1); L_D=$(sha256sum "$DEVC/package-lock.json" | cut -d' ' -f1)
  J_R=$(sha256sum "$Q/package.json" | cut -d' ' -f1); J_D=$(sha256sum "$DEVC/package.json" | cut -d' ' -f1)
  echo "package-lock R=$L_R DEV=$L_D ; package.json R=$J_R DEV=$J_D"
  [ "$L_R" = "$L_D" ] || stop "DEV package-lock differs from R's: node_modules not reusable"
  # package.json may differ only in "scripts" (DEV at 3d3b89fb adds scripts); every dependency field must be identical.
  node -e 'const f=(p)=>{const j=JSON.parse(require("fs").readFileSync(p,"utf8"));delete j.scripts;return JSON.stringify(j)};process.exit(f(process.argv[1])===f(process.argv[2])?0:1)' "$Q/package.json" "$DEVC/package.json" \
    && echo "package.json: identical apart from \"scripts\"" || stop "DEV package.json differs from R's outside \"scripts\""
  mkdir -m 700 "$P/deps" && cp "$Q/package.json" "$Q/package-lock.json" "$P/deps/" && cp -a "$DEVC/node_modules" "$P/deps/node_modules" || stop "node_modules copy failed"
  echo "deps: $(du -sh "$P/deps/node_modules" | cut -f1), packages $(ls "$P/deps/node_modules" | wc -l)"
  ln -s "$P/deps/node_modules" "$Q/node_modules"; echo node_modules >> "$Q/.git/info/exclude"
  [ "$(git -C "$Q" status --porcelain | wc -l)" = 0 ] || stop "node_modules link dirtied the qual checkout"
  (cd "$Q" && node deploy/release.mjs check-node-modules --checkout "$Q") 2>&1 | tee "$P/logs/check-node-modules.txt" | tail -4
  grep -qiE 'node_modules (match|ok)|STATUS PASS|exit 0' "$P/logs/check-node-modules.txt" || echo "NOTE: check-node-modules wording not recognised; read $P/logs/check-node-modules.txt"
  grep -qiE 'mismatch|FAIL' "$P/logs/check-node-modules.txt" && stop "installed node_modules differ from R's package-lock"

  say "S3 restore workspace (tools/v2/gap029-ops/restore-workspace-setup.sh at R, unmodified)"
  W="$W" TAR="$TAR" TAR_SHA256="$TAR_SHA" R="$R" SRC_CAND="$P/deps" PORT=$PORT bash "$Q/tools/v2/gap029-ops/restore-workspace-setup.sh" || stop "restore-workspace-setup failed"
  echo "DEV services AFTER:"; dev_services | tee "$P/logs/dev-after-setup.txt"
  cmp -s "$P/logs/dev-before-setup.txt" "$P/logs/dev-after-setup.txt" && echo "DEV services unchanged" || echo "WARN DEV services differ"
  say "SETUP_DONE"
  ;;

validate)
  C=$W/cand; Q=$P/qual/cand
  say "V1 pinned workspace checkout"
  echo "W/cand HEAD=$(git -C "$C" rev-parse HEAD) status_lines=$(git -C "$C" status --porcelain | wc -l) node_modules -> $(readlink "$C/node_modules")"
  [ "$(git -C "$C" rev-parse HEAD)" = "$R" ] && [ "$(git -C "$C" status --porcelain | wc -l)" = 0 ] || stop "W/cand not clean at $R"
  echo "venv -> $(readlink "$W/venv"); $(PYTHONDONTWRITEBYTECODE=1 "$W/venv/bin/python" -c 'import psycopg,sys;print("python", sys.version.split()[0], "psycopg", psycopg.__version__)')"
  echo "pg-root: $(ls "$W/pg-root" | tr '\n' ' ') ; setup log: $(tail -1 "$W/logs-setup/init.out" 2>/dev/null)"
  say "V2 I350 surface pins in W/cand (sha256)"
  (cd "$C" && sha256sum tools/v2/issue350-season-open-production.ts tools/v2/season-opening-check.ts src/lib/rollover/season-opening.ts tools/v2/gap029-common.ts data/reference/seasons.json data/reference/clubs.json tools/v2/gap029-ops/prod-stage.sh tools/v2/gap029-ops/profile.production.env tools/maintenance/revalidate-season.ts src/lib/acquisition/settle-afl-api.ts data/reference/source-families.json data/reference/afl-api-identities.json tools/v2/gap029-ops/restore-assemble-host.sh tools/v2/gap029-ops/restore.mjs tools/v2/gap029-assemble-restore-evidence.ts)
  say "V3 tooling loads under node $(node -v) (as prep does on production)"
  (cd "$C" && node --import tsx --conditions=react-server -e "import('./tools/v2/gap029-ops-lib.ts').then(m=>console.log('wrapper library loads; stages', Object.keys(m.STAGES).join(',')))") || stop "wrapper library does not load"
  (cd "$C" && node --import tsx tools/v2/gap029-ops.ts 2>&1 | head -3)
  (cd "$C" && node --import tsx tools/v2/gap029-assemble-restore-evidence.ts 2>&1 | head -2)
  (cd "$C" && node --import tsx tools/v2/isolated-pg.ts status 2>&1 | tail -1)
  bash -n "$C/tools/v2/gap029-ops/restore-assemble-host.sh" && bash -n "$C/tools/v2/gap029-ops/prod-stage.sh" && bash -n "$C/tools/v2/gap029-ops/capture-prod-stage.sh" && echo "bash -n: restore-assemble, prod-stage, capture OK"
  [ "$(git -C "$C" status --porcelain | wc -l)" = 0 ] || stop "validation dirtied W/cand"
  say "V4 unit tests at R (qualification checkout, no database)"
  (cd "$Q" && TMPDIR=$P/qual/tmp && mkdir -p "$TMPDIR" && TMPDIR=$TMPDIR node node_modules/vitest/vitest.mjs run tests/gap029-ops.test.ts tests/gap029-outcome.test.ts tests/gap029-assembly.test.ts tests/season-rollover.test.ts 2>&1 | grep -E 'Test Files|Tests |FAIL|✓|×|skipped' | tail -12)
  say "VALIDATE_DONE"
  ;;

restoretest)
  C=$W/cand; Q=$P/qual/cand; DB=afldb_v2_gap029_i350prep_rst_test
  IR() { (cd "$C" && node --import tsx tools/v2/isolated-pg.ts "$@"); }
  say "T0 authorised backup copy (off-host pull of the production scheduled backup; copied by the daily pull, read here only)"
  [ -f "$DUMP" ] || stop "no dump $DUMP"
  ls -l "$DUMP"* | sed 's/^/   /'
  DUMP_SHA=$(sha256sum "$DUMP" | cut -d' ' -f1); echo "dump sha256 $DUMP_SHA"
  grep -h "RECEIPT .*dump=$(basename "$DUMP")" /home/arm/afldb-ops/state/offhost-pull.log 2>/dev/null | tail -1 | sed 's/^/   pull log: /'
  grep -qh "RECEIPT .*dump=$(basename "$DUMP") sha256=$DUMP_SHA" /home/arm/afldb-ops/state/offhost-pull.log 2>/dev/null && echo "pull RECEIPT matches the dump sha256" || echo "WARN no matching RECEIPT line found"
  ss -ltn | awk '{print $4}' | grep -qE ":$PORT$" && stop "port $PORT already listening"
  echo "DEV services BEFORE:"; dev_services | tee "$P/logs/dev-before-restore.txt"
  fin() { local rc=$?; say "T9 stop the cluster and prove isolation"; IR stop >/dev/null 2>&1 || true; sleep 2
    ss -ltn | awk '{print $4}' | grep -E ":$PORT$" && echo "WARN port still listening" || echo "port $PORT closed"
    echo "DEV services AFTER:"; dev_services | tee "$P/logs/dev-after-restore.txt"
    cmp -s "$P/logs/dev-before-restore.txt" "$P/logs/dev-after-restore.txt" && echo "DEV services unchanged" || echo "WARN DEV services differ"
    echo "W/cand status_lines=$(git -C "$C" status --porcelain | wc -l)"; say "RESTORETEST rc=$rc"; exit $rc; }
  trap fin EXIT
  say "T1 start the workspace's own isolated cluster on 127.0.0.1:$PORT"
  ( IR start > "$P/logs/pg-start-restoretest.out" 2>&1 < /dev/null & ); sleep 4
  IR status | tail -1 || exit 4
  pmpid=$(head -1 "$AFLDB_V2_PG_ROOT/data/postmaster.pid"); L=$(ss -ltnp 2>/dev/null | grep ":$PORT ")
  echo "$L" | grep -q "127.0.0.1:$PORT" && echo "$L" | grep -q "pid=$pmpid," && [ "$(echo "$L" | grep -c .)" = 1 ] && echo "listener is exclusively our cluster (pid $pmpid, loopback)" || { echo "STOP listener check"; exit 4; }
  say "T2 restore into a guarded disposable database (tools/v2/gap029-ops/restore.mjs, as restore-assemble-host.sh does)"
  IR create-db "$DB" || exit 5
  (cd "$C" && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- node "$C/tools/v2/gap029-ops/restore.mjs" "$DUMP" "$DUMP_SHA") || exit 5
  cp "$C/tools/v2/gap029-ops/probe-dbs.mjs" "$Q/.probe-dbs.mjs"
  (cd "$C" && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- node "$Q/.probe-dbs.mjs" "$DB"); rm -f "$Q/.probe-dbs.mjs"
  echo "archive toc entries: $(/usr/lib/postgresql/16/bin/pg_restore --list "$DUMP" | grep -cv '^;')"
  cat > "$Q/.i350-facts.mjs" <<'JS'
import postgres from 'postgres';
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {}, connect_timeout: 5 });
try {
  await sql`SET default_transaction_read_only = on`;
  const q = async (label, query) => { const rows = await sql.unsafe(query); console.log(label, JSON.stringify(rows.map((r) => Object.values(r)))); };
  await q('ledger', `SELECT count(*)::int, max(name COLLATE "C") FROM afldb_meta.schema_migrations`);
  await q('seasons', `SELECT count(*)::int, min(year), max(year) FROM seasons`);
  await q('season2027_rows', `SELECT count(*)::int FROM seasons WHERE year = 2027`);
  await q('clubs_2026_ids', `SELECT array_agg(id ORDER BY id) FROM clubs WHERE last_season = 2026`);
  await q('orgs_2026_ids', `SELECT array_agg(id ORDER BY id) FROM club_organizations WHERE last_season = 2026`);
  await q('fixtures_2027', `SELECT count(*)::int, min(match_date)::text, max(match_date)::text FROM fixtures WHERE season = 2027`);
  await q('matches_2027', `SELECT count(*)::int FROM matches WHERE season = 2027`);
  await q('import_batches', `SELECT count(*)::int, max(id) FROM import_batches`);
} finally { await sql.end({ timeout: 2 }); }
JS
  say "T3 read-only facts on the restored copy"
  (cd "$C" && node --import tsx tools/v2/isolated-pg.ts run "$DB" -- node "$Q/.i350-facts.mjs"); rm -f "$Q/.i350-facts.mjs"
  say "T4 drop the disposable database"
  IR drop-db "$DB" --acknowledge-destroy "$DB" || exit 6
  IR list 2>&1 | tail -3
  ;;
*) echo "usage: setup | validate | restoretest"; exit 2 ;;
esac
