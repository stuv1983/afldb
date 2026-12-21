#!/usr/bin/env bash
# AFLDB-ISSUE-350, 21 Dec 2026: Node 26 workstation-runner simulation, STREAMANATOR side. SIMULATION ONLY.
# Builds a NEW, separate simulated production host + restore workspace under $W (never the prepared 23 Dec workspace, which is
# only READ here for its tarball and fingerprinted before/after). The workstation runner (gap029-stage.ts under node 26) then
# drives it over real Windows OpenSSH with host alias "dev". Never touches production, the shared DEV database (afldb_dev),
# the DEV application, PostgreSQL service, timers or cron.
#   bash n26-sim-host.sh probe | setup | facts | g0 | neg-host | fingerprint | teardown
set -u -o pipefail
export LC_ALL=C
umask 077
R=7d92042fd11010eaa20966e2f49ae7a93e286568
P=/mnt/ssd/afldb-i350-20261223                      # PREPARED for 23 Dec: read only
TAR=$P/pack/cand.tar.gz
TAR_SHA=176a6df1ab34dbd308d321060456498e2c1487e5e0f7c314e4dc9c66148d3fbc
W=/mnt/ssd/afldb-i350-n26sim-20261221               # this simulation only
SIM=$W/sim
DEVC=/home/arm/projects/afldb
DUMP=/mnt/ssd/afldb-offhost-prod/afldb_prod-20261221-022501.dump
DUMP_SHA=508595f55c632ffda07e130ac36887518d17c822b49844c33db51b7c2411da45
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
PG=/usr/lib/postgresql/16/bin
say() { echo "$(date -u +%FT%TZ) $*"; }
stop() { echo "STOP: $*"; exit 3; }
dev_services() { for u in afldb.service postgresql@16-main.service; do echo "$u $(systemctl is-active $u 2>&1) MainPID=$(systemctl show -p MainPID --value $u 2>&1)"; done; }
fingerprint() {  # the prepared 23 Dec workspace: names, sizes and mtimes of its top levels, the tarball hash, rw/cand cleanliness, cluster stopped
  echo "prepared tarball sha256 $(sha256sum "$TAR" | cut -d' ' -f1)"
  find "$P" -maxdepth 2 -printf '%M %s %TY-%Tm-%TdT%TH:%TM %p\n' 2>/dev/null | sort -k4 | sha256sum | sed 's/^/prepared top-level listing sha256 /'
  echo "prepared rw/cand HEAD=$(git -C "$P/rw/cand" rev-parse HEAD) status_lines=$(git -C "$P/rw/cand" status --porcelain | wc -l)"
  [ -e "$P/rw/pg-root/data/postmaster.pid" ] && echo "prepared cluster: postmaster.pid PRESENT" || echo "prepared cluster: stopped (no postmaster.pid)"
  find "$P/rw/pg-root" -maxdepth 1 -printf '%p %TY-%Tm-%TdT%TH:%TM:%TS\n' | sort | sha256sum | sed 's/^/prepared pg-root listing sha256 /'
}
assert_sim() {
  local su got; su=$(cat "$SIM/pg-sim/secrets/superuser.pw")
  got=$(PGPASSWORD="$su" "$PG/psql" -X -At -h 127.0.0.1 -p 55494 -U afldb_v2_super -d postgres -c "SELECT current_setting('listen_addresses')||'|'||current_setting('port')||'|'||current_setting('data_directory')")
  unset su; echo "sim cluster: $got"
  [[ "$got" == "127.0.0.1|55494|$SIM/pg-sim/"* ]] || { echo "STOP simulated cluster identity unexpected"; exit 9; }
}
facts() {  # read-only facts from the simulated production database (afldb_backup, read-only session)
  local pw; pw=$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).afldb_backup)' "$SIM/pg-sim/secrets/roles.json")
  PGPASSWORD="$pw" PGOPTIONS='-c default_transaction_read_only=on' "$PG/psql" -X -At -h 127.0.0.1 -p 55494 -U afldb_backup -d afldb_simprod -c "
    SELECT 'seasons n='||count(*)||' max='||max(year) FROM seasons;
    SELECT 'season2027 '||coalesce((SELECT year||'/'||league||'/'||status||'/'||coalesce(notes,'-') FROM seasons WHERE year=2027),'absent');
    SELECT 'clubs last_season2027='||count(*) FILTER (WHERE last_season=2027)||' current='||count(*) FILTER (WHERE is_current_afl_club) FROM clubs;
    SELECT 'orgs last_season2027='||count(*) FILTER (WHERE last_season=2027) FROM club_organizations;
    SELECT 'import_batches n='||count(*)||' i350='||count(*) FILTER (WHERE tool='issue350-season-open-production.ts') FROM import_batches;
    SELECT 'ledger='||count(*)||' last='||max(name COLLATE \"C\") FROM afldb_meta.schema_migrations;
    SELECT 'identity db='||current_database()||' oid='||d.oid||' sysid='||c.system_identifier FROM pg_database d CROSS JOIN pg_control_system() c WHERE d.datname=current_database();"
  unset pw
}
WRAP() { (export GAP029_PROFILE="$SIM/profile.sim.env"; cd "$SIM" && bash "$SIM/ops/${R:0:8}/cand/tools/v2/gap029-ops/prod-stage.sh" "$@"); }

case "${1:-}" in
probe)
  say "probe (read only)"; hostname; id -un; df -h /mnt/ssd | tail -1
  for p in 55493 55494; do ss -ltn | awk '{print $4}' | grep -qE ":$p\$" && echo "port $p LISTENING" || echo "port $p free"; done
  dev_services
  [ -e "$W" ] && echo "W EXISTS: $W" || echo "W absent: $W"
  ls -l "$DUMP" "$DUMP.sha256" 2>&1 | sed 's/^/  /'; echo "dump sha256 $(sha256sum "$DUMP" | cut -d' ' -f1)"
  ls /mnt/ssd/afldb-offhost-prod/ | tail -4 | sed 's/^/  offhost: /'
  fingerprint
  ;;
setup)
  [ ! -e "$W" ] || stop "$W exists"
  [ "$(sha256sum "$TAR" | cut -d' ' -f1)" = "$TAR_SHA" ] || stop "prepared tarball sha256 mismatch"
  for p in 55493 55494; do ss -ltn | awk '{print $4}' | grep -qE ":$p\$" && stop "port $p in use"; done
  mkdir -m 700 "$W" || stop "cannot create $W"
  echo "DEV services BEFORE:"; dev_services | tee "$W/dev-before.txt"
  say "S1 source checkout from the prepared tarball (read only), for sim-setup.sh at R"
  mkdir -m 700 "$W/src" && tar xzf "$TAR" -C "$W/src" 2>&1 | grep -v SCHILY | head -3
  S=$W/src/cand
  [ "$(git -C "$S" rev-parse HEAD)" = "$R" ] && [ "$(git -C "$S" status --porcelain | wc -l)" = 0 ] || stop "source checkout not clean at $R"
  say "S2 dependencies: own copy of the DEV checkout's node_modules (lockfile equality first; DEV read only)"
  [ "$(sha256sum "$S/package-lock.json" | cut -d' ' -f1)" = "$(sha256sum "$DEVC/package-lock.json" | cut -d' ' -f1)" ] || stop "DEV package-lock differs from R's"
  node -e 'const f=(p)=>{const j=JSON.parse(require("fs").readFileSync(p,"utf8"));delete j.scripts;return JSON.stringify(j)};process.exit(f(process.argv[1])===f(process.argv[2])?0:1)' "$S/package.json" "$DEVC/package.json" || stop "package.json differs outside scripts"
  mkdir -m 700 "$W/deps" && cp "$S/package.json" "$S/package-lock.json" "$W/deps/" && cp -a "$DEVC/node_modules" "$W/deps/node_modules" || stop "node_modules copy failed"
  ln -s "$W/deps/node_modules" "$S/node_modules"; echo node_modules >> "$S/.git/info/exclude"
  (cd "$S" && node deploy/release.mjs check-node-modules --checkout "$S") 2>&1 | tail -2
  say "S3 sim-setup.sh at R (simulated production cluster on 55494 from the 21 Dec off-host dump; restore workspace sim/rw on 55493)"
  SIM=$SIM DUMP=$DUMP DUMP_SHA=$DUMP_SHA SRC_CAND=$W/deps TAR=$TAR R=$R nice -n 10 bash "$S/tools/v2/gap029-ops/sim/sim-setup.sh" 2>&1 | grep -v SCHILY || stop "sim-setup failed"
  assert_sim; facts
  echo "profile.sim.env:"; grep -vE '^#' "$SIM/profile.sim.env"
  echo "DEV services AFTER:"; dev_services | tee "$W/dev-after.txt"
  cmp -s "$W/dev-before.txt" "$W/dev-after.txt" && echo "DEV services unchanged" || echo "WARN DEV services differ"
  ;;
facts) assert_sim; facts ;;
neg-host)  # wrapper-side refusals that the runner does not reach (as N5/N6 on 21 Dec)
  assert_sim; D=$(ls -d "$SIM"/ops/${R:0:8}/runs/I350-* 2>/dev/null | head -1); RUN=$(basename "$D"); echo "run=$RUN"
  say "N5 wrong revision (no pinned checkout for it)"; WRAP preflight 09acd432a00000000000000000000000000000ab I350; echo "N5 exit=$?"
  say "N6 stage/run mismatch (an I350 run named under I336)"; WRAP plan "$R" I336 "$RUN"; echo "N6 exit=$?"
  say "N8 a second plan on the same run (expect refusal: a re-plan needs a new capture)"; WRAP plan "$R" I350 "$RUN"; echo "N8 exit=$?"
  ;;
g0)  # the G0 instrument as the runbook gives it, from the simulated production checkout, against the simulated database
  assert_sim
  read -r OID SYSID < <(facts | sed -n 's/^identity db=afldb_simprod oid=\([0-9]*\) sysid=\([0-9]*\)$/\1 \2/p')
  echo "asserting afldb_simprod oid=$OID sysid=$SYSID"
  ( cd "$SIM/prodco" && set -a && . "$SIM/prodco/.env" && set +a && node --import tsx tools/v2/season-opening-check.ts --dsn-env AFLDB_BACKUP_DATABASE_URL \
      --expect-database afldb_simprod --expect-oid "$OID" --expect-sysid "$SYSID" --json ) | sed -E 's#postgres(ql)?://[^ "]+#<dsn>#g'; echo "G0 exit=${PIPESTATUS[0]}"
  ;;
fingerprint) fingerprint; dev_services ;;
teardown)
  SIM=$SIM bash "$W/src/cand/tools/v2/gap029-ops/sim/sim-teardown.sh"
  for p in 55493 55494; do ss -ltn | awk '{print $4}' | grep -qE ":$p\$" && echo "WARN port $p listening" || echo "port $p closed"; done
  dev_services
  ;;
*) echo "usage: probe | setup | facts | neg-host | g0 | fingerprint | teardown"; exit 2 ;;
esac
