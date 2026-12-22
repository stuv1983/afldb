#!/usr/bin/env bash
# tools-ops | Isolated CAND-M qualification and ledger lifecycle driver on streamanator
# STREAM V COPY (overnight 22-23 Dec 2026): W, ports 55632-55635 and the stop/cluster port greps changed; otherwise verbatim from docs/v2/evidence/issue351-candm-repin-20261222/scripts/candm-life.sh at origin/main 4c39faa9.
# AFLDB-ISSUE-351 stream 351, run 2 (22 Dec 2026, evening): CAND-M 3439bb3f qualification and the migration-119 ledger lifecycle
# rerun AT CAND-M. Derived from docs/v2/evidence/issue351-m119-compat-20261222/scripts/m119-life.sh (run at N = a073cdd9); changes:
# W, MAIN (origin/main 210ebdc6, which contains CAND-M), ports 55530-55533, and the new phases qual (typecheck, lint gate, the three
# ledger suites and the DB-free unit suite in a git clone of CAND-M), resolve (resolve-site-design --check on the restored production
# data) and s2x (prep of CAND-M against a production checkout still at R0: must STOP 3, review F-001). build-n records release.json.
# SIMULATION / REHEARSAL ONLY. No production contact; the shared DEV database and services are never written (the wrapper only READS
# DEV's service state, as in every earlier simulation). Everything lives under $W; PostgreSQL listeners 55520 (simulated production
# host, database afldb_simprod) and 55521 (restore host); release smokes and boots 55522-55523. Credentials are only ever in mode-600
# files and PG* / file-read environment, never in argv and never printed.
#
#   bash m119-life.sh <phase>      phases: setup qual cluster pack profiles resolve s1 s2 s2x build-r0 build-c5 s3 s4 build-n s5 s6 s7 s8 s9 s9b s10 stop
#
# The wrapper's process checks (no_conflicts, capture P1) use pgrep across the whole host. Other streams run concurrently here, so the
# simulation puts a pgrep shim first on PATH that restricts every pgrep to THIS driver's session (SIM_SID). Simulation only: the
# production host runs the unmodified pgrep.
set -u -o pipefail
export LC_ALL=C
umask 077
W=${W:-/mnt/ssd/afldb-overnight-20261222/V/life}
R0=7d92042fd11010eaa20966e2f49ae7a93e286568
C5=24a21815706dbff29991bb2bdd32cab253f498db
MAIN=210ebdc6e7813d421fb902a7c4127571bb49e282
N=${N:?N = the branch head under test (40 hex)}
NODEBIN=$HOME/.nvm/versions/node/v22.23.2/bin
PGBIN=/usr/lib/postgresql/16/bin
SIM_PORT=55632; RST_PORT=55633; SMOKE_N=55634; SMOKE_R0=55635; DB=afldb_simprod
OFF=/mnt/ssd/afldb-offhost-prod; DUMPN=afldb_prod-20261222-022645.dump
export PATH="$W/shim:$NODEBIN:$PATH"
export SIM_SID=${SIM_SID:-$(ps -o sid= -p $$ | tr -d ' ')}
LOG=$W/logs; RES=$LOG/results.tsv
say() { echo "$(date -u +%FT%TZ) $*"; }
die() { echo "LIFE STOP: $*"; exit 9; }
SRC=$W/srcN
IR() { (cd "$SRC" && AFLDB_V2_PG_ROOT=$W/pg-sim AFLDB_V2_PG_BIN=$PGBIN AFLDB_V2_PG_PORT=$SIM_PORT node --import tsx tools/v2/isolated-pg.ts "$@"); }
# psql as the simulated cluster's superuser (password from the launcher's secrets file, via PGPASSWORD only)
SU() { PGPASSWORD="$(cat "$W/pg-sim/secrets/superuser.pw")" "$PGBIN/psql" -X -q -At -h 127.0.0.1 -p "$SIM_PORT" -U afldb_v2_super -d "$DB" -v ON_ERROR_STOP=1 "$@"; }
OPSDIR() { case "$1" in "$R0") echo "$W/ops-r0/${R0:0:8}";; *) echo "$W/ops-n/${1:0:8}";; esac; }
PROF() { case "$1" in "$R0") echo "$W/profile.sim-r0.env";; *) echo "$W/profile.sim-n.env";; esac; }
# ps_ REV phase args...: the REAL prod-stage.sh of the pinned checkout of REV, with that revision's own simulation profile
ps_() { local rev=$1; shift; GAP029_PROFILE=$(PROF "$rev") bash "$(OPSDIR "$rev")/cand/tools/v2/gap029-ops/prod-stage.sh" "$@"; }
# expect LABEL WANT_EXIT cmd...: runs, records label / exit / wanted / verdict / the STOP or result line
expect() {
  local label=$1 want=$2; shift 2
  local out="$LOG/$label.log"
  say "RUN $label (want exit $want): $*" | tee -a "$LOG/commands.log"
  "$@" > "$out" 2>&1; local rc=$?
  local line; line=$(grep -E '^(STOP|LIFE STOP|LEDGER|PREFLIGHT_OK|CAPTURE_COMPLETE|ASSEMBLY_COMPLETE|RELEASE READY|release: REFUSED|ROLLED BACK|CAPTURE CHECK|LEDGER TREE)' "$out" | tail -1)
  local verdict=PASS; [ "$rc" = "$want" ] || verdict=FAIL
  printf '%s\t%s\t%s\t%s\t%s\n' "$label" "$rc" "$want" "$verdict" "${line:-$(tail -1 "$out")}" | tee -a "$RES"
  return 0
}
ledger_tsv() { SU -F "$(printf '\t')" -c "SELECT name, checksum, applied_at, duration_ms FROM afldb_meta.schema_migrations ORDER BY name COLLATE \"C\""; }

phase=${1:?phase}
case "$phase" in
setup)
  [ ! -e "$W" ] || die "$W exists"
  mkdir -m 700 "$W" && mkdir -m 700 "$W/in" "$W/logs" "$W/shim" "$W/releases" "$W/rw"
  printf '#!/usr/bin/env bash\n# SIMULATION ONLY (AFLDB-ISSUE-351 stream 351): restrict pgrep to this lifecycle driver'"'"'s own session.\nexec /usr/bin/pgrep -s "${SIM_SID:?}" "$@"\n' > "$W/shim/pgrep"; chmod 700 "$W/shim/pgrep"
  mv "$W.stage/repo.bundle" "$W.stage/m119-life.sh" "$W/in/" && rmdir "$W.stage" || die "staging"
  [ -f "$OFF/.verified-$DUMPN" ] || die "no .verified marker for $DUMPN"
  cp -a "$OFF/$DUMPN" "$OFF/$DUMPN.sha256" "$W/in/" && chmod 600 "$W/in/"*
  [ "$(cut -c1-64 "$W/in/$DUMPN.sha256")" = "$(sha256sum "$W/in/$DUMPN" | cut -c1-64)" ] || die "dump sha mismatch"
  echo "dump $DUMPN sha256 $(sha256sum "$W/in/$DUMPN" | cut -c1-64) bytes $(stat -c %s "$W/in/$DUMPN") (copied from the verified off-host store, never modified)"
  git init -q "$W/repo" && git -C "$W/repo" fetch -q "$W/in/repo.bundle" "+refs/remotes/origin/main:refs/heads/main" && git -C "$W/repo" checkout -q main || die "clone (the bundle names refs/remotes/origin/main only)"
  for r in "$N" "$R0" "$C5" "$MAIN"; do git -C "$W/repo" cat-file -e "$r^{commit}" || die "bundle lacks $r"; done
  git clone -q "$W/repo" "$SRC" && git -C "$SRC" checkout -q --detach "$N" || die "srcN"
  git -C "$SRC" update-ref refs/remotes/origin/main "$MAIN"   # main at this branch's base: migration 119 is merged there
  (cd "$SRC" && npm ci --no-audit --no-fund > "$LOG/npm-ci.log" 2>&1) || die "npm ci (see npm-ci.log)"
  python3 -m venv "$W/venv" && "$W/venv/bin/pip" install -q 'psycopg[binary]' > "$LOG/venv.log" 2>&1 || die "venv"
  echo "SETUP DONE node $(node -v) N=$N HEAD=$(git -C "$SRC" rev-parse HEAD) lock $(sha256sum "$SRC/package-lock.json" | cut -c1-8)"
  ;;
cluster)
  IR init || die "init"; ( IR start > "$LOG/pg-sim-start.out" 2>&1 < /dev/null & ); sleep 5; IR status || die "status"; IR roles || die "roles"
  PGPASSWORD="$(cat "$W/pg-sim/secrets/superuser.pw")" "$PGBIN/psql" -X -q -h 127.0.0.1 -p $SIM_PORT -U afldb_v2_super -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE $DB OWNER afldb_owner" || die "createdb"
  SU -c "CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS unaccent; ALTER SCHEMA public OWNER TO afldb_owner;" || die "ext"
  OWNPW=$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).afldb_owner)' "$W/pg-sim/secrets/roles.json")
  PGPASSWORD="$OWNPW" "$PGBIN/pg_restore" --no-password --no-comments --no-owner -j 4 -h 127.0.0.1 -p $SIM_PORT -U afldb_owner -d $DB "$W/in/$DUMPN" > "$LOG/restore.out" 2>&1
  echo "pg_restore exit=$? stderr_lines=$(grep -c . "$LOG/restore.out")"; unset OWNPW
  ( cd "$SRC" && export AFLDB_V2_PG_ROOT="$W/rw/pg-root" AFLDB_V2_PG_BIN=$PGBIN AFLDB_V2_PG_PORT=$RST_PORT && node --import tsx tools/v2/isolated-pg.ts init > /dev/null \
    && { ( node --import tsx tools/v2/isolated-pg.ts start > "$LOG/pg-rst-start.out" 2>&1 < /dev/null & ); sleep 5; node --import tsx tools/v2/isolated-pg.ts roles; node --import tsx tools/v2/isolated-pg.ts stop; } ) || die "restore root"
  ss -ltn | awk '{print $4}' | grep -E ':5563[0-9]$' | sort
  ledger_tsv | cut -f1 > "$LOG/ledger-names-at-restore.txt"
  echo "restored ledger $(grep -c . "$LOG/ledger-names-at-restore.txt") rows, last $(tail -1 "$LOG/ledger-names-at-restore.txt"), names digest $(sha256sum < "$LOG/ledger-names-at-restore.txt" | cut -c1-64)"
  ;;
pack)
  for r in "$R0" "$N"; do
    p=$W/pack-${r:0:8}; mkdir -p "$p/cand"
    git -C "$p/cand" init -q && git -C "$p/cand" config core.autocrlf false && git -C "$p/cand" fetch -q --depth 1 "$W/repo" "$r" && git -C "$p/cand" checkout -q --detach FETCH_HEAD || die "pack $r"
    [ "$(git -C "$p/cand" rev-parse HEAD)" = "$r" ] && [ -z "$(git -C "$p/cand" status --porcelain)" ] || die "pack $r not clean"
    (cd "$p" && tar -czf cand.tar.gz cand) && echo "PACKED $r sha256 $(sha256sum "$p/cand.tar.gz" | cut -c1-64)"
  done
  # the simulated production checkouts (one per execution revision, so prep's package.json/lock comparison is like-for-like)
  for r in "$R0" "$N"; do
    d=$W/prodco-$([ "$r" = "$R0" ] && echo r0 || echo n); mkdir -m 700 "$d.x" && tar xzf "$W/pack-${r:0:8}/cand.tar.gz" -C "$d.x" && mv "$d.x/cand" "$d" && rmdir "$d.x"
    ln -s "$SRC/node_modules" "$d/node_modules"; echo node_modules >> "$d/.git/info/exclude"; mkdir -p "$d/.next"; echo SIMULATION > "$d/.next/BUILD_ID"
  done
  ;;
profiles)
  # R0's profile by R0's OWN sim-env.mjs (ledger derived from the live 118 database, as at R0) - made ONCE, never regenerated.
  # N's profile by N's sim-env.mjs (the seven ledger keys copied from N's pinned production profile).
  for x in r0 n; do
    [ ! -e "$W/profile.sim-$x.env" ] || die "profile.sim-$x.env exists (never regenerated)"
    ( cd "$W/prodco-$x" && SIM_ROLES="$W/pg-sim/secrets/roles.json" SIM_PORT=$SIM_PORT SIM_DB=$DB SIM_ENV_OUT="$W/prodco-$x/.env" SIM_PROFILE_OUT="$W/profile.sim-$x.env" \
      SIM_ROOT="$W" SIM_EPISODE="-$x" SIM_PROD_CHECKOUT="$W/prodco-$x" SIM_NODE="$NODEBIN/node" SIM_PYTHON="$W/venv/bin/python" SIM_PGBIN=$PGBIN SIM_SSH_HOST=dev \
      node tools/v2/gap029-ops/sim/sim-env.mjs ) || die "sim-env $x"
    chmod 600 "$W/profile.sim-$x.env" "$W/prodco-$x/.env"
    echo "profile.sim-$x.env sha256 $(sha256sum "$W/profile.sim-$x.env" | cut -c1-64)"; grep -E '^(EXPECT_LEDGER|RELEASE_)' "$W/profile.sim-$x.env"
  done
  # the release-route environment for the app smokes and boots (afldb_app/import/auth on the simulated database); never printed
  node -e '
    const fs=require("fs"); const r=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); const d=(role)=>`postgres://${role}:${encodeURIComponent(r[role])}@127.0.0.1:${process.argv[2]}/${process.argv[3]}`;
    fs.writeFileSync(process.argv[4], [`AFLDB_ENV=production`,`AFLDB_BASE_URL=http://127.0.0.1:${process.argv[5]}`,`DATABASE_URL=${d("afldb_app")}`,`AFLDB_IMPORT_DATABASE_URL=${d("afldb_import")}`,
      `AFLDB_AUTH_DATABASE_URL=${d("afldb_auth")}`,`AFLDB_SESSION_SECRET=${require("crypto").randomBytes(36).toString("base64url")}`,`AFLDB_BETA_GATE=off`,`AFLDB_BETA_EPOCH=1`,`AFLDB_WORKERS=1`,`AFLDB_INDEXING=off`,""].join("\n"),{flag:"wx",mode:0o600});
  ' "$W/pg-sim/secrets/roles.json" $SIM_PORT $DB "$W/app.env" $SMOKE_N || die "app.env"
  echo '{"aptActive":[],"aptProcesses":[],"nextAptUpgradeMs":'"$(( ($(date +%s) + 72000) * 1000 ))"',"rebootRequired":{"present":false,"pkgs":[]},"needrestartHold":{"afldb":true,"postgresql":true},"units":{}}' > "$W/host-state-clear.json"
  ;;
prep)   # prep REV: upload (copy) the tarball into the revision's OPS/in, extract, run the REAL prep
  r=${2:?rev}; o=$(OPSDIR "$r"); mkdir -p -m 700 "$o/in"; cp "$W/pack-${r:0:8}/cand.tar.gz" "$o/in/"; [ -d "$o/cand" ] || tar xzf "$o/in/cand.tar.gz" -C "$o"
  ps_ "$r" prep "$r" "$(sha256sum "$o/in/cand.tar.gz" | cut -c1-64)"
  ;;
s1)
  expect s1-prep-r0 0 bash "$0" prep "$R0"
  expect s1-preflight-r0 0 ps_ "$R0" preflight "$R0" I350
  ;;
s2)
  expect s2-prep-n 0 bash "$0" prep "$N"
  expect s2-preflight-n-at-118 5 ps_ "$N" preflight "$N" I350
  expect s2-ledger-n-base-at-118 0 ps_ "$N" ledger "$N" base
  expect s2-ledger-n-candidate-at-118 5 ps_ "$N" ledger "$N" candidate
  ;;
build-r0)   # N's release.mjs builds R0 (a pre-contract revision: must print legacy), boot smoke at ledger 118, promote (simulated root)
  expect build-r0 0 node "$SRC/deploy/release.mjs" build --checkout "$W/repo" --revision "$R0" --afldb-env production --root "$W/releases" --env-file "$W/app.env" \
    --typecheck off-host --typecheck-evidence "7d92042f is the serving production revision; typecheck evidence of its own release (records); lifecycle rehearsal only" \
    --smoke-port $SMOKE_R0 --smoke-paths /,/seasons,/seasons/2026,/players
  grep -E 'migration ledger:' "$LOG/build-r0.log" | tee -a "$RES"
  ;;
build-c5)   # N's release.mjs refuses CAND5 (profile 118, tree 119) before any lock or workspace
  before=$(ls "$W/releases/builds" 2>/dev/null | wc -l)
  expect build-c5-refused 1 node "$SRC/deploy/release.mjs" build --checkout "$W/repo" --revision "$C5" --afldb-env production --root "$W/releases" --env-file "$W/app.env" --typecheck off-host --typecheck-evidence x
  echo "build workspaces before/after: $before/$(ls "$W/releases/builds" 2>/dev/null | wc -l)" | tee -a "$RES"
  ;;
s3)   # migration 119 by the repository runner, as afldb_owner, on the simulated production database (target prod: AFLDB_PROD_DATABASE_URL in srcN/.env)
  [ -e "$SRC/.env" ] || node -e 'const fs=require("fs");const r=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));fs.writeFileSync(process.argv[2],`AFLDB_PROD_DATABASE_URL=postgres://afldb_owner:${encodeURIComponent(r.afldb_owner)}@127.0.0.1:${process.argv[3]}/${process.argv[4]}\n`,{flag:"wx",mode:0o600})' "$W/pg-sim/secrets/roles.json" "$SRC/.env" $SIM_PORT $DB   # node -e: argv[1] is the first argument
  ledger_tsv > "$LOG/ledger-before-119.tsv"
  SU -c "SELECT 'registry-before|'||count(*)||'|'||count(*) FILTER (WHERE name IN ('player_link_resolutions','data_overrides')) FROM afldb_meta.app_readable_tables" | tee -a "$RES"
  SU -c "SELECT 'appselect-before|'||has_table_privilege('afldb_app','public.player_link_resolutions','SELECT')||'|'||has_table_privilege('afldb_app','public.data_overrides','SELECT')" | tee -a "$RES"
  expect s3-status-before 0 bash -c "cd '$SRC' && node --import tsx tools/db/migrate.ts --target prod --status"
  grep -E 'PENDING|pending\.' "$LOG/s3-status-before.log" | tee -a "$RES"
  expect s3-migrate 0 bash -c "cd '$SRC' && node --import tsx tools/db/migrate.ts --target prod"
  expect s3-status-after 0 bash -c "cd '$SRC' && node --import tsx tools/db/migrate.ts --target prod --status"
  grep -E 'pending\.' "$LOG/s3-status-after.log" | tee -a "$RES"
  SU -c "SELECT 'registry-after|'||count(*)||'|'||count(*) FILTER (WHERE name IN ('player_link_resolutions','data_overrides')) FROM afldb_meta.app_readable_tables" | tee -a "$RES"
  SU -c "SELECT 'appselect-after|'||has_table_privilege('afldb_app','public.player_link_resolutions','SELECT')||'|'||has_table_privilege('afldb_app','public.data_overrides','SELECT')" | tee -a "$RES"
  ;;
s4)
  expect s4-ledger-n-candidate-at-119 0 ps_ "$N" ledger "$N" candidate
  expect s4-ledger-n-base-at-119 5 ps_ "$N" ledger "$N" base
  expect s4-preflight-n-at-119 0 ps_ "$N" preflight "$N" I350
  expect s4-preflight-r0-at-119 5 ps_ "$R0" preflight "$R0" I350
  ;;
build-n)
  expect build-n 0 node "$SRC/deploy/release.mjs" build --checkout "$W/repo" --revision "$N" --afldb-env production --root "$W/releases" --env-file "$W/app.env" \
    --typecheck off-host --typecheck-evidence "CAND-M typecheck in this lifecycle (srcN, Node 22.23.2; logs/q-typecheck.log exit 0)" --smoke-port $SMOKE_N --smoke-paths /,/seasons,/seasons/2026,/players
  grep -E 'migration ledger:|site design' "$LOG/build-n.log" | tee -a "$RES"
  idN=$(ls "$W/releases/releases" | grep "^${N:0:12}" | head -1); [ -n "$idN" ] && cp "$W/releases/releases/$idN/release.json" "$LOG/release-n.json"
  node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log("release.json revision "+j.revision+" siteDesign "+JSON.stringify(j.siteDesign)+" migrationHead "+JSON.stringify(j.migrationHead)+" migrationLedger "+JSON.stringify(j.migrationLedger))' "$LOG/release-n.json" | tee -a "$RES"
  ;;
qual)   # CAND-M qualification in srcN (a git clone with .git, own npm ci; review F-008); no database
  echo "qual node $(node -v) HEAD $(git -C "$SRC" rev-parse HEAD) lock $(sha256sum "$SRC/package-lock.json" | cut -c1-64)" | tee -a "$RES"
  expect q-typecheck 0 bash -c "cd '$SRC' && npm run typecheck"
  expect q-lint-gate 0 bash -c "cd '$SRC' && npm run lint:gate"
  grep -iE 'ratchet|baseline' "$LOG/q-lint-gate.log" | tail -2 | tee -a "$RES"
  expect q-ledger-suites 0 bash -c "cd '$SRC' && npx vitest run tests/gap029-ops.test.ts tests/gap029-assembly.test.ts tests/deploy-release.test.ts"
  grep -E '^ +(Test Files|Tests) ' "$LOG/q-ledger-suites.log" | tee -a "$RES"
  expect q-unit 0 bash -c "cd '$SRC' && npm run test:unit"
  grep -E '^ +(Test Files|Tests) ' "$LOG/q-unit.log" | tee -a "$RES"
  ;;
resolve)   # the build's design input on the restored production data, exactly as P3 will check it (DATABASE_URL = afldb_app)
  expect r-resolve-check 0 bash -c "set -a; . '$W/app.env'; set +a; cd '$SRC' && npx --no-install tsx tools/build/resolve-site-design.ts --check"
  tail -1 "$LOG/r-resolve-check.log" | tee -a "$RES"
  SU -c "SELECT 'stored-design-rows|'||count(*) FROM site_settings WHERE key = 'site.frontend_design'" | tee -a "$RES"
  ;;
s2x)   # review F-001: CAND-M's prep against a production checkout still at R0 (lock/package.json of R0) must STOP 3
  sed -e "s|^PROD_CHECKOUT=.*|PROD_CHECKOUT=\"$W/prodco-r0\"|" -e "s|^OPS_ROOT=.*|OPS_ROOT=\"$W/ops-x\"|" "$W/profile.sim-n.env" > "$W/profile.sim-x.env"; chmod 600 "$W/profile.sim-x.env"
  grep -E '^(PROD_CHECKOUT|OPS_ROOT)=' "$W/profile.sim-x.env" | tee -a "$RES"
  o=$W/ops-x/${N:0:8}; mkdir -p -m 700 "$o/in"; cp "$W/pack-${N:0:8}/cand.tar.gz" "$o/in/"; tar xzf "$o/in/cand.tar.gz" -C "$o"
  expect s2x-prep-n-against-r0-checkout 3 env GAP029_PROFILE="$W/profile.sim-x.env" bash "$o/cand/tools/v2/gap029-ops/prod-stage.sh" prep "$N" "$(sha256sum "$o/in/cand.tar.gz" | cut -c1-64)"
  ;;
s5)
  expect s5-capture-n 0 ps_ "$N" capture "$N" I350
  RUN=$(sed -n 's/^RUN=//p' "$LOG/s5-capture-n.log" | tail -1); CAPDIR=$(sed -n 's/^CAPTURE_DIR=//p' "$LOG/s5-capture-n.log" | tail -1); echo "RUN=$RUN CAPDIR=$CAPDIR" | tee -a "$RES"
  [ -n "$RUN" ] && [ -d "$CAPDIR" ] || die "no capture"
  expect s5-check-capture 0 bash -c "cd '$(OPSDIR "$N")/cand' && node --import tsx tools/v2/gap029-ops.ts check-capture --stage I350 --dir '$CAPDIR' --profile '$(PROF "$N")'"
  rm -rf "$W/rw/cand"; tar xzf "$W/pack-${N:0:8}/cand.tar.gz" -C "$W/rw"; ln -s "$SRC/node_modules" "$W/rw/cand/node_modules"; echo node_modules >> "$W/rw/cand/.git/info/exclude"; ln -sfn "$W/venv" "$W/rw/venv"
  expect s5-restore-assemble 0 env W="$W/rw" R="$N" STAGE=I350 CAPDIR="$CAPDIR" PROD_TARGET="$(OPSDIR "$N")/runs/$RUN/target.json" TAG=i351life PROFILE="$(PROF "$N")" PORT=$RST_PORT \
    bash "$W/rw/cand/tools/v2/gap029-ops/restore-assemble-host.sh"
  cmp "$W/rw/evidence-private/i351life/restore-ledger.tsv" "$CAPDIR/ledger-before.tsv" && echo "restored ledger byte-identical to ledger-before.tsv ($(sha256sum < "$CAPDIR/ledger-before.tsv" | cut -c1-16))" | tee -a "$RES"
  ;;
s6)   # application rollback with ledger 119: the release links in the simulated root (host gate from a clear fixture; no live service)
  idR0=$(ls "$W/releases/releases" | grep "^${R0:0:12}" | head -1); idN=$(ls "$W/releases/releases" | grep "^${N:0:12}" | head -1)
  [ -n "$idR0" ] && [ -n "$idN" ] || die "need both releases"
  A=(--attended --host-state "$W/host-state-clear.json" --no-live --root "$W/releases")
  RM=(node "$SRC/deploy/release.mjs")
  expect s6-promote-r0 0 "${RM[@]}" promote "$idR0" "${A[@]}"
  expect s6-promote-n 0 "${RM[@]}" promote "$idN" "${A[@]}"
  expect s6-rollback-head-no-ack 1 "${RM[@]}" rollback --to "$idR0" "${A[@]}" --ledger-head 119_draftguru_gate_app_read.sql
  expect s6-rollback-wrong-ack 1 "${RM[@]}" rollback --to "$idR0" "${A[@]}" --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 118_fixtures_unconfirmed_participants.sql
  expect s6-rollback-name-mismatch 1 "${RM[@]}" rollback --to "$idR0" "${A[@]}" --ledger-head 118_other.sql --accept-schema-ahead 118_other.sql
  expect s6-rollback-exact-ack 0 "${RM[@]}" rollback --to "$idR0" "${A[@]}" --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql
  grep -E '^.*ledger: ' "$LOG/s6-rollback-exact-ack.log" | tee -a "$RES"
  echo "current=$(readlink "$W/releases/current") previous=$(readlink "$W/releases/previous")" | tee -a "$RES"
  # the 118-built application boots on the 119 schema: start the R0 release's standalone server and fetch pages
  ( set -a; . "$W/app.env"; set +a; cd "$W/releases/releases/$idR0/.next/standalone" && PORT=$SMOKE_R0 HOSTNAME=127.0.0.1 exec node server.js > "$LOG/s6-r0-boot.log" 2>&1 ) & BOOT=$!
  ok=0; for i in $(seq 1 60); do curl -fsS -o /dev/null "http://127.0.0.1:$SMOKE_R0/" 2>/dev/null && { ok=1; break; }; sleep 1; done
  for p in / /seasons /seasons/2027 /players /search; do printf 's6-r0-on-119 %s %s\n' "$p" "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$SMOKE_R0$p")"; done | tee -a "$RES"
  kill "$BOOT" 2>/dev/null; sleep 2; kill -0 "$BOOT" 2>/dev/null && kill -9 "$BOOT"; true
  echo "s6-r0-boot ok=$ok errors=$(grep -ciE 'error|permission denied' "$LOG/s6-r0-boot.log")" | tee -a "$RES"
  expect s6-preflight-r0-after-rollback 5 ps_ "$R0" preflight "$R0" I350
  expect s6b-roll-forward 0 "${RM[@]}" rollback --to "$idN" "${A[@]}" --ledger-head 119_draftguru_gate_app_read.sql
  grep -E 'ledger: ' "$LOG/s6b-roll-forward.log" | tee -a "$RES"
  ;;
s7)   # unexpected migration: a synthetic 120 row in the simulated ledger
  ledger_tsv > "$LOG/s7-before.tsv"
  SU -c "INSERT INTO afldb_meta.schema_migrations (name, checksum, duration_ms) VALUES ('120_unexpected_synthetic.sql', 'synthetic', 0)"
  expect s7-preflight 5 ps_ "$N" preflight "$N" I350
  expect s7-ledger-candidate 5 ps_ "$N" ledger "$N" candidate
  expect s7-capture-direct 5 env GAP029_PROFILE="$(PROF "$N")" bash "$(OPSDIR "$N")/cand/tools/v2/gap029-ops/capture-prod-stage.sh" I350
  SU -c "DELETE FROM afldb_meta.schema_migrations WHERE name = '120_unexpected_synthetic.sql'"
  ledger_tsv > "$LOG/s7-after.tsv"; cmp "$LOG/s7-before.tsv" "$LOG/s7-after.tsv" && echo "s7 ledger restored byte-identical (all four columns)" | tee -a "$RES"
  ;;
s8)   # incorrect migration name: the 119 row under another name (rows unchanged; last name differs)
  ledger_tsv > "$LOG/s8-before.tsv"
  SU -c "UPDATE afldb_meta.schema_migrations SET name = '119_wrong_name.sql' WHERE name = '119_draftguru_gate_app_read.sql'"
  expect s8-preflight 5 ps_ "$N" preflight "$N" I350
  expect s8-ledger-candidate 5 ps_ "$N" ledger "$N" candidate
  expect s8-capture-direct 5 env GAP029_PROFILE="$(PROF "$N")" bash "$(OPSDIR "$N")/cand/tools/v2/gap029-ops/capture-prod-stage.sh" I350
  SU -c "UPDATE afldb_meta.schema_migrations SET name = '119_draftguru_gate_app_read.sql' WHERE name = '119_wrong_name.sql'"
  ledger_tsv > "$LOG/s8-after.tsv"; cmp "$LOG/s8-before.tsv" "$LOG/s8-after.tsv" && echo "s8 ledger restored byte-identical (all four columns)" | tee -a "$RES"
  ;;
s9)   # missing migration: a mid-ledger row removed (rows 118, last unchanged)
  ledger_tsv > "$LOG/s9-before.tsv"
  M=$(sed -n '50p' "$LOG/s9-before.tsv" | cut -f1); echo "removing $M" | tee -a "$RES"
  SU -c "DELETE FROM afldb_meta.schema_migrations WHERE name = '$M'"
  expect s9-preflight 5 ps_ "$N" preflight "$N" I350
  expect s9-ledger-candidate 5 ps_ "$N" ledger "$N" candidate
  expect s9-capture-direct 5 env GAP029_PROFILE="$(PROF "$N")" bash "$(OPSDIR "$N")/cand/tools/v2/gap029-ops/capture-prod-stage.sh" I350
  sed -n '50p' "$LOG/s9-before.tsv" > "$LOG/s9-row.tsv"
  SU -c "\\copy afldb_meta.schema_migrations (name, checksum, applied_at, duration_ms) FROM '$LOG/s9-row.tsv'"
  ledger_tsv > "$LOG/s9-after.tsv"; cmp "$LOG/s9-before.tsv" "$LOG/s9-after.tsv" && echo "s9 ledger restored byte-identical (all four columns)" | tee -a "$RES"
  ;;
s9b)  # digest only: a mid-ledger row renamed (rows 119 and last name unchanged; only the names digest sees it)
  ledger_tsv > "$LOG/s9b-before.tsv"
  M=$(sed -n '50p' "$LOG/s9b-before.tsv" | cut -f1); echo "renaming $M -> ${M:0:4}renamed_synthetic.sql" | tee -a "$RES"
  SU -c "UPDATE afldb_meta.schema_migrations SET name = '${M:0:4}renamed_synthetic.sql' WHERE name = '$M'"
  expect s9b-preflight 5 ps_ "$N" preflight "$N" I350
  expect s9b-ledger-candidate 5 ps_ "$N" ledger "$N" candidate
  expect s9b-capture-direct 5 env GAP029_PROFILE="$(PROF "$N")" bash "$(OPSDIR "$N")/cand/tools/v2/gap029-ops/capture-prod-stage.sh" I350
  SU -c "UPDATE afldb_meta.schema_migrations SET name = '$M' WHERE name = '${M:0:4}renamed_synthetic.sql'"
  ledger_tsv > "$LOG/s9b-after.tsv"; cmp "$LOG/s9b-before.tsv" "$LOG/s9b-after.tsv" && echo "s9b ledger restored byte-identical (all four columns)" | tee -a "$RES"
  ;;
s10)  # a future migration (120) added in a scratch tree, profile unmoved: unit test RED, CLI belt, wrapper prep and release build all refuse
  S=$W/scratch10; rm -rf "$S"; git clone -q "$W/repo" "$S" && git -C "$S" checkout -q --detach "$N" && ln -s "$SRC/node_modules" "$S/node_modules" && echo node_modules >> "$S/.git/info/exclude"
  printf -- '-- SYNTHETIC (AFLDB-ISSUE-351 lifecycle step 10): a future migration added without moving the profile.\nSELECT 1;\n' > "$S/src/db/migrations/120_future_synthetic.sql"
  git -C "$S" -c user.name=lifecycle -c user.email=lifecycle@invalid add -A && git -C "$S" -c user.name=lifecycle -c user.email=lifecycle@invalid commit -q -m "synthetic 120 (scratch only)"
  S120=$(git -C "$S" rev-parse HEAD); echo "scratch revision $S120" | tee -a "$RES"
  expect s10-unit-test-red 1 bash -c "cd '$S' && npx vitest run tests/gap029-ops.test.ts -t 'production profile'"
  grep -E 'Tests .*(failed|passed)|✗|×|FAIL ' "$LOG/s10-unit-test-red.log" | head -8 | tee -a "$RES"
  expect s10-check-ledger-tree 1 bash -c "cd '$S' && node --import tsx tools/v2/gap029-ops.ts check-ledger-tree --profile tools/v2/gap029-ops/profile.production.env"
  expect s10-release-build-refused 1 node "$SRC/deploy/release.mjs" build --checkout "$S" --revision "$S120" --afldb-env production --root "$W/releases-s10" --env-file "$W/app.env" --typecheck off-host --typecheck-evidence x
  # the wrapper's runtime belt at prep, with the scratch revision packed like any execution revision
  p=$W/pack-${S120:0:8}; mkdir -p "$p/cand"; git -C "$p/cand" init -q; git -C "$p/cand" fetch -q --depth 1 "$S" "$S120"; git -C "$p/cand" checkout -q --detach FETCH_HEAD; (cd "$p" && tar -czf cand.tar.gz cand)
  o=$W/ops-n/${S120:0:8}; mkdir -p -m 700 "$o/in"; cp "$p/cand.tar.gz" "$o/in/"; tar xzf "$o/in/cand.tar.gz" -C "$o"
  expect s10-wrapper-prep-refused 3 env GAP029_PROFILE="$(PROF "$N")" bash "$o/cand/tools/v2/gap029-ops/prod-stage.sh" prep "$S120" "$(sha256sum "$o/in/cand.tar.gz" | cut -c1-64)"
  ;;
stop)
  IR stop || true
  ( cd "$SRC" && AFLDB_V2_PG_ROOT=$W/rw/pg-root AFLDB_V2_PG_BIN=$PGBIN AFLDB_V2_PG_PORT=$RST_PORT node --import tsx tools/v2/isolated-pg.ts stop ) || true
  sleep 2; ss -ltn | awk '{print $4}' | grep -E ':(5563[2-5])$' && echo "WARN a lifecycle port is still listening" || echo "no lifecycle listener on 55632-55635"
  ;;
*) die "unknown phase $phase" ;;
esac
