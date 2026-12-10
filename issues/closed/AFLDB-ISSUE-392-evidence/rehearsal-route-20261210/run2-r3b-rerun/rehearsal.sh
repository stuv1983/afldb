#!/usr/bin/env bash
# AFLDB-ISSUE-392 runbook §7.2: disposable loopback rehearsal R0-R4 of the DEV release route, on the DEV host, as arm, no sudo.
# Reads the live checkout and the live service; never writes to them and never signals afldb.service. Prints no .env value.
# Usage: bash rehearsal.sh <reviewed branch head, 40-hex> <fresh workspace under /mnt/ssd>
set -uo pipefail
C="${1:?revision}"; W="${2:?workspace}"
LIVE=/home/arm/projects/afldb
LIVE_ROOT=/home/arm/afldb-releases
RR="$W/root"; CO="$W/checkout"; E="$W/evidence"
UNIT=afldb-i392-rh; PORT=3195; SMOKE=3196; URL="http://127.0.0.1:$PORT"
UNIT_NODE="$(systemctl show -p ExecStart --value afldb | sed -n 's/.*path=\([^ ;]*\).*/\1/p')"
export PATH="$(dirname "$UNIT_NODE"):$PATH"
mkdir -p "$E"
say() { echo "[i392-rh $(date -u +%H:%M:%S)] $*"; }
SUPERVISOR=''
unit_stop() {
  systemctl --user stop "$UNIT" >/dev/null 2>&1 || true
  systemctl --user reset-failed "$UNIT" >/dev/null 2>&1 || true
}
drop_copies() { rm -rf -- "$CO/.env" "$CO/.next/standalone" "$CO/.next/BUILD_ID" "$CO/site-design.build.json"; }
die() { say "ABORT: $*"; unit_stop; drop_copies; exit 2; }
# deploy_retry <label>: afldb_rr_deploy, rerun (at most twice) only when the pre-restart revalidation saw a live afldb-*
# job (45; the 5-minute Brownlow settle on this host). Sets DRC; the log of the counted run is $E/<label>-deploy.txt.
deploy_retry() {
  local label="$1" a
  for a in 1 2 3; do
    DRC=0; afldb_rr_deploy > "$E/$label-deploy-attempt$a.txt" 2>&1 || DRC=$?
    cp "$E/$label-deploy-attempt$a.txt" "$E/$label-deploy.txt"
    say "$label attempt $a exit $DRC"
    (( DRC == 45 )) || return 0
    say "$label: pre-restart revalidation saw a running job (45): $(grep 'pre-restart revalidation' "$E/$label-deploy.txt" | head -n 1)"
    sleep 30
  done
}
case "$RR" in "$LIVE_ROOT"|"$LIVE_ROOT"/*|"$LIVE"|"$LIVE"/*) die "release root $RR is live";; esac
case "$CO" in "$LIVE"|"$LIVE"/*) die "checkout $CO is live";; esac
[[ "$C" =~ ^[0-9a-f]{40}$ ]] || die "revision must be 40-hex"
[[ ! -e "$W/root" ]] || die "workspace $W is not fresh"

# --- live watch (F-09, G-10): MainPID, served BUILD_ID, health, and the live release root when it exists.
live_facts() {
  local pid build links=no-release-root
  pid="$(systemctl show afldb -p MainPID --value)"
  build="$(curl -s -m 5 -D - -o /dev/null http://127.0.0.1:3100/api/health | tr -d '\r' | sed -n 's/^x-afldb-build: *//Ip' | tail -n 1)"
  if [[ -e "$LIVE_ROOT" ]]; then
    links="current=$(readlink "$LIVE_ROOT/current") previous=$(readlink "$LIVE_ROOT/previous") events=$(stat -c %s "$LIVE_ROOT/events.log" 2>/dev/null)"
  fi
  printf 'MainPID=%s BUILD_ID=%s %s' "$pid" "${build:-none}" "$links"
}
LIVE0=''
watch_live() {
  local now; now="$(live_facts)"
  say "live DEV: $now health $(curl -s -m 5 http://127.0.0.1:3100/api/health | head -c 120)"
  echo "$(date -u +%FT%TZ) $1 $now" >> "$E/live-watch.txt"
  [[ "$now" == "$LIVE0" ]] || die "live DEV changed after $1: was '$LIVE0', now '$now'"
}

uctl() { systemctl --user "$@"; }
mainpid() { systemctl --user show -p MainPID --value "$UNIT"; }

# --- asset probe A(id): every static file by sha256, the manifest, health, workers 1..2, status --expect.
probe() { # probe <id> <label>
  local id="$1" label="$2" out="$E/probe-$2.txt" pid
  node "$W/probe.mjs" "$RR/releases/$id" "$URL" > "$out" 2>&1 || { cat "$out"; return 1; }
  pid="$(mainpid)"
  if ! afldb_rr_release status --expect "$id" --pid "$pid" >> "$out" 2>&1; then cat "$out"; return 1; fi
  grep -q "^release: STATUS PASS $id\$" "$out" || { cat "$out"; return 1; }
  say "A($id) [$label] PASS: $(head -n 1 "$out")"
}

cat > "$W/probe.mjs" <<'JS'
// A(id): every file under <release>/.next/standalone/.next/static answers 200 with its sha256; the BUILD_ID manifest 200;
// /api/health ok/ok; x-afldb-worker covers 1..2 with x-afldb-build = BUILD_ID.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
const [rel, base] = process.argv.slice(2);
const build = JSON.parse(readFileSync(join(rel, 'release.json'), 'utf8')).buildId;
const root = join(rel, '.next', 'standalone', '.next', 'static');
const files = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); e.isDirectory() ? walk(p) : files.push(p); } };
walk(root);
let bad = 0;
for (const f of files) {
  const url = `${base}/_next/static/${relative(root, f).split('\\').join('/')}`;
  const r = await fetch(url);
  const body = Buffer.from(await r.arrayBuffer());
  const same = createHash('sha256').update(body).digest('hex') === createHash('sha256').update(readFileSync(f)).digest('hex');
  if (r.status !== 200 || !same) { bad += 1; if (bad <= 5) console.error(`asset ${url} ${r.status} ${same ? 'same' : 'DIFFERENT'}`); }
}
const man = await fetch(`${base}/_next/static/${build}/_buildManifest.js`);
const workers = new Set(); let wrongBuild = 0; let healthOk = 0;
for (let i = 0; i < 40 && workers.size < 2; i += 1) {
  const h = await fetch(`${base}/api/health`);
  const j = await h.json();
  if (h.status === 200 && j.status === 'ok' && j.database === 'ok') healthOk += 1;
  if (h.headers.get('x-afldb-worker')) workers.add(h.headers.get('x-afldb-worker'));
  if (h.headers.get('x-afldb-build') !== build) wrongBuild += 1;
}
const ok = bad === 0 && man.status === 200 && healthOk > 0 && workers.has('1') && workers.has('2') && wrongBuild === 0;
console.log(`${ok ? 'PASS' : 'FAIL'} BUILD_ID ${build}: ${files.length} static files, ${bad} bad; manifest ${man.status}; health ok ${healthOk}; workers ${[...workers].sort().join(',')}; wrong build ${wrongBuild}`);
process.exit(ok ? 0 : 1);
JS

# ================================================================ R0 baseline
say "R0: workspace $W, revision $C, unit node $UNIT_NODE ($(node --version))"
for p in "$PORT" "$SMOKE"; do ss -ltn | grep -q ":$p " && die "port $p busy"; done
systemctl cat "$UNIT" >/dev/null 2>&1 && die "a system unit named $UNIT exists"
uctl cat "$UNIT" >/dev/null 2>&1 && die "a user unit named $UNIT exists"
LIVE0="$(live_facts)"; echo "$(date -u +%FT%TZ) R0-start $LIVE0" > "$E/live-watch.txt"
LIVE_REV="$(git -C "$LIVE" rev-parse HEAD)"; LIVE_BUILD="$(cat "$LIVE/.next/standalone/.next/BUILD_ID")"
say "live serving revision $LIVE_REV BUILD_ID $LIVE_BUILD"
git clone -q --no-checkout "$(git -C "$LIVE" remote get-url origin)" "$CO" || die "clone failed"
git -C "$CO" -c advice.detachedHead=false checkout -q --detach "$C" || die "checkout of $C failed"
. "$CO/deploy/sync-dev-remote.sh" || die "helper not loadable"
mkdir -p "$CO/.next"
cp -a "$LIVE/.next/standalone" "$CO/.next/" && cp -a "$LIVE/.next/BUILD_ID" "$CO/.next/" && cp -a "$LIVE/site-design.build.json" "$CO/" || die "copy from live failed"
STRIP="$(systemctl show -p UnsetEnvironment --value afldb) PORT HOSTNAME AFLDB_WORKERS AFLDB_POOL_MAX AFLDB_TRACE_REQUESTS NODE_ENV"
install -m 600 /dev/null "$CO/.env"
grep -v -E "^($(tr ' ' '\n' <<<"$STRIP" | grep -v '^$' | paste -sd'|'))=" "$LIVE/.env" > "$CO/.env"
say ".env copy (mode $(stat -c %a "$CO/.env")): stripped $(wc -w <<<"$STRIP") names; kept: $(cut -d= -f1 "$CO/.env" | grep -E '^[A-Z_]+$' | tr '\n' ' ')"

# The tool and the script from C, never a working tree.
AFLDB_RR_TOOLS="$(realpath -e "$(mktemp -d)")"
(cd "$CO" && git archive "$C" deploy/release.mjs tools/build/env-in-standalone.mjs | tar -x -C "$AFLDB_RR_TOOLS") || die "tool extraction failed"
git -C "$CO" cat-file blob "$C:deploy/sync-dev-release.sh" > "$W/sync-dev-release.sh" || die "release script blob"
. "$W/sync-dev-release.sh"; declare -F afldb_rr_deploy >/dev/null || die "afldb_rr_deploy missing"
printf '#!/usr/bin/env bash\nexec systemctl --user "$@"\n' > "$W/systemctl-user"; chmod +x "$W/systemctl-user"
printf '#!/usr/bin/env bash\nexec journalctl --user "$@"\n' > "$W/journalctl-user"; chmod +x "$W/journalctl-user"

export AFLDB_RR_TOOLS AFLDB_RR_NODE="$UNIT_NODE" AFLDB_RR_ROOT="$RR" AFLDB_PF_SERVICE="$UNIT" AFLDB_PF_PROJECT_DIR="$CO"
export AFLDB_RR_SYSTEMCTL="$W/systemctl-user" AFLDB_RR_JOURNALCTL="$W/journalctl-user" AFLDB_RR_PID_MODE=1
export AFLDB_RR_RESTART_METHOD=respawn AFLDB_RR_SMOKE_PORT="$SMOKE" AFLDB_RR_HEALTH_URL="$URL/api/health"
export AFLDB_RR_HEALTH_BASE="$URL" AFLDB_SD_URL="$URL" AFLDB_RR_READY_TIMEOUT=120 AFLDB_RR_READY_INTERVAL=2 AFLDB_RR_ISSUE107=0
export AFLDB_PF_DSN_NAME=DATABASE_URL AFLDB_PF_EXPECTED_DATABASE=afldb_dev AFLDB_PF_TARGET_REV="$C"
export AFLDB_PF_TARGET_BRANCH_RESOLVED=claude/issue-392-dev-release-route
export AFLDB_PF_CONFLICT_TIMERS='afldb-settle-afl-api afldb-settle-afltables afldb-email-intake' AFLDB_PF_CONFLICT_MINUTES=45
NOW="$(date +%s)"; export AFLDB_PF_WINDOW_START="$((NOW - 600))" AFLDB_PF_WINDOW_END="$((NOW + 4 * 3600))"
export AFLDB_PF_EVIDENCE_FILE=''
# Host-state fixtures (D-392-8), shaped as tests/deploy-release.test.ts writes them; the next apt run 20 h away.
APTMS=$(( (NOW + 72000) * 1000 ))
printf '{"aptActive":[],"aptProcesses":[],"nextAptUpgradeMs":%s,"rebootRequired":{"present":false,"pkgs":[]},"needrestartHold":{"afldb":true,"postgresql":true},"units":{}}\n' "$APTMS" > "$W/host-clear.json"
printf '{"aptActive":["apt-daily-upgrade.service"],"aptProcesses":[],"nextAptUpgradeMs":%s,"rebootRequired":{"present":false,"pkgs":[]},"needrestartHold":{"afldb":true,"postgresql":true},"units":{}}\n' "$APTMS" > "$W/host-apt.json"

# Gated design: what the live build baked (the record copied above).
export AFLDB_SD_DESIGN="$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).design)' "$CO/site-design.build.json")"
export AFLDB_SD_ACCEPT='' AFLDB_SD_PLAYER='' AFLDB_SD_SEASON=1964 AFLDB_SD_CLUB=fitzroy AFLDB_SD_WORKERS=2
cd "$CO" || die "cd"
LEDGER="$(mktemp)"
if afldb_pf_read_ledger "$LEDGER" && [[ -s "$LEDGER" ]]; then
  export AFLDB_RR_LEDGER_SHA_AT_GATE="$(afldb_pf_hash < "$LEDGER")"
  EXP3B=54
  LEDGER2="$(mktemp)"; afldb_pf_read_ledger "$LEDGER2"
  say "ledger readable by $AFLDB_PF_DSN_NAME: $(wc -l < "$LEDGER") rows, sha $AFLDB_RR_LEDGER_SHA_AT_GATE; re-read sha $(afldb_pf_hash < "$LEDGER2") (R3b expects 54)"
  rm -f -- "$LEDGER2"
else
  export AFLDB_RR_LEDGER_SHA_AT_GATE=''; EXP3B=55; say "ledger NOT readable by $AFLDB_PF_DSN_NAME: R3b expects 55 (G-06)"
fi
rm -f -- "$LEDGER"
SPARE="$(afldb_pf_psql "SELECT current_setting('max_connections')::int - count(*) FROM pg_stat_activity" 2>/dev/null | head -n 1)"
say "connections: ${SPARE:-unreadable} spare of $(afldb_pf_psql 'SHOW max_connections' 2>/dev/null | head -n 1)"
[[ "$SPARE" =~ ^[0-9]+$ ]] && (( SPARE >= 20 )) || die "fewer than 20 spare connections (F-18)"
say "inputs: URL $URL smoke $SMOKE node $AFLDB_RR_NODE PID mode $AFLDB_RR_PID_MODE DSN name $AFLDB_PF_DSN_NAME design $AFLDB_SD_DESIGN API $AFLDB_RR_API"

afldb_rr_release adopt --checkout "$CO" --revision "$LIVE_REV" --afldb-env development --expect-build-id "$LIVE_BUILD" | tee "$E/R0-adopt.txt"
ID0="$(afldb_rr_current_id)" || die "adopt set no current"
afldb_rr_call "^release: VERIFY PASS $ID0 " verify "$ID0" > "$E/R0-verify.txt" || die "verify $ID0"
if systemd-run --user --unit="$UNIT" -p WorkingDirectory="$RR/current" -p Restart=always -p RestartSec=2 -p KillMode=mixed \
    -p EnvironmentFile="$CO/.env" --setenv=PORT=$PORT --setenv=HOSTNAME=127.0.0.1 --setenv=AFLDB_WORKERS=2 --setenv=AFLDB_POOL_MAX=3 \
    --setenv=AFLDB_TRACE_REQUESTS=on --setenv=NODE_ENV=production "$UNIT_NODE" deploy/server-cluster.mjs > "$E/R0-unit.txt" 2>&1; then
  say "user unit $UNIT started: $(cat "$E/R0-unit.txt")"
else
  cat "$E/R0-unit.txt"; die "systemd-run --user refused (supervisor-loop fallback needed; not taken automatically)"
fi
for i in $(seq 1 60); do curl -sf -m 2 "$URL/api/health" >/dev/null && break; sleep 2; done
PID0="$(mainpid)"
say "R0 env proof (MainPID $PID0): $(tr '\0' '\n' < "/proc/$PID0/environ" | grep -E '^(PORT|AFLDB_WORKERS|AFLDB_POOL_MAX|AFLDB_TRACE_REQUESTS|NODE_ENV)=' | sort | tr '\n' ' ')" | tee "$E/R0-env.txt"
for want in PORT=3195 AFLDB_WORKERS=2 AFLDB_POOL_MAX=3 AFLDB_TRACE_REQUESTS=on NODE_ENV=production; do
  tr '\0' '\n' < "/proc/$PID0/environ" | grep -qx "$want" || die "unit environment lacks $want"
done
L3100="$(ss -ltnpH 'sport = :3100' | grep -o 'pid=[0-9]*' | head -n 1)"
say "3100 listener $L3100; live MainPID $(systemctl show afldb -p MainPID --value)" | tee -a "$E/R0-env.txt"
afldb_rr_release status --expect "$ID0" --pid "$PID0" > "$E/R0-status.txt" 2>&1; grep -q "^release: STATUS PASS $ID0\$" "$E/R0-status.txt" || { cat "$E/R0-status.txt"; die "R0 status"; }
probe "$ID0" R0 || die "A(id0) at R0"
watch_live R0

# RH_ONLY_R3B=1 (rerun after a fix to the 55 output): R0, then R3b from id0, then R4.
if [[ -z "${RH_ONLY_R3B:-}" ]]; then
# ================================================================ R1 forced build failure
say "R1: forced ISSUE-391 failure (font mock)"
export NEXT_FONT_GOOGLE_MOCKED_RESPONSES="$CO/issues/open/AFLDB-ISSUE-392-evidence/rehearsal-20261210/font-mock.cjs"
# Belt and braces: should the mock not bite, the apt fixture makes promote refuse (53), so R1 can never switch.
export AFLDB_RR_HOST_STATE="$W/host-apt.json"
rc=0; afldb_rr_deploy > "$E/R1-deploy.txt" 2>&1 || rc=$?
unset NEXT_FONT_GOOGLE_MOCKED_RESPONSES AFLDB_RR_HOST_STATE
say "R1 exit $rc"
R1OK=1
(( rc == 52 )) || R1OK=0
grep -l "Cannot read properties of null (reading '1')" "$RR"/builds/*/build.log > "$E/R1-signature.txt" 2>/dev/null || R1OK=0
[[ "$(ls "$RR/releases" | wc -l)" == 1 && "$(afldb_rr_current_id)" == "$ID0" ]] || R1OK=0
grep -q '"op":"build-fail"' "$RR/events.log" && ! grep -q '"op":"promote"' "$RR/events.log" || R1OK=0
probe "$ID0" R1-after-build || R1OK=0
cmp -s <(head -n 1 "$E/probe-R0.txt") <(head -n 1 "$E/probe-R1-after-build.txt") || R1OK=0
W1="$(pgrep -P "$(mainpid)" | head -n 1)"; kill -9 "$W1"; sleep 6
WN="$(pgrep -P "$(mainpid)" | tr '\n' ' ')"
say "R1 worker $W1 killed (SIGKILL); workers now $WN"
[[ "$(wc -w <<<"$WN")" == 2 && " $WN " != *" $W1 "* ]] || R1OK=0
probe "$ID0" R1-worker-restart || R1OK=0
P1="$(mainpid)"; kill -TERM "$P1"
for i in $(seq 1 60); do sleep 1; P2="$(mainpid)"; [[ "$P2" != 0 && "$P2" != "$P1" ]] && curl -sf -m 2 "$URL/api/health" >/dev/null && break; done
say "R1 service restart: MainPID $P1 -> $P2, cwd $(readlink "/proc/$P2/cwd")"
[[ "$(readlink "/proc/$P2/cwd")" == "$(realpath "$RR/releases/$ID0")" ]] || R1OK=0
sleep 4; probe "$ID0" R1-service-restart || R1OK=0
say "R1 $([[ $R1OK == 1 ]] && echo PASS || echo FAIL)"
watch_live R1

# ================================================================ R2 successful promotion (up to 3 attempts, F-07)
export AFLDB_RR_HOST_STATE="$W/host-clear.json"
R2OK=0
for attempt in 1 2 3; do
  NBL="$(ls "$RR/builds" | wc -l)"
  deploy_retry "R2-$attempt"
  say "R2 attempt $attempt exit $DRC"
  if (( DRC == 0 )); then R2OK=1; cp "$E/R2-$attempt-deploy.txt" "$E/R2-deploy.txt"; break; fi
  for b in $(ls -t "$RR/builds" | head -n $(( $(ls "$RR/builds" | wc -l) - NBL ))); do
    grep -q "reading '1'" "$RR/builds/$b/build.log" 2>/dev/null && say "R2 attempt $attempt: ISSUE-391 failure in builds/$b (R1 data, F-07)"
  done
  (( DRC == 52 )) || break
done
ID1="$(afldb_rr_current_id)"
if (( R2OK )); then
  grep -q "^release: RELEASE READY $ID1 " "$E/R2-deploy.txt" && grep -q "^release: PROMOTED $ID1; previous $ID0" "$E/R2-deploy.txt" || R2OK=0
  [[ "$(afldb_rr_json "$ID1" design)" == "$AFLDB_SD_DESIGN" ]] || R2OK=0
  P3="$(mainpid)"; [[ "$(readlink "/proc/$P3/cwd")" == "$(realpath "$RR/releases/$ID1")" ]] || R2OK=0
  probe "$ID1" R2 || R2OK=0
  B0="$(afldb_rr_json "$ID0" build)"; code="$(curl -s -o /dev/null -w '%{http_code}' "$URL/_next/static/$B0/_buildManifest.js")"
  say "R2 id0 manifest $code (expect 404)"; [[ "$code" == 404 ]] || R2OK=0
  W2="$(pgrep -P "$P3" | head -n 1)"; kill -9 "$W2"; sleep 6
  probe "$ID1" R2-worker-reforked || R2OK=0
fi
say "R2 $([[ $R2OK == 1 ]] && echo PASS || echo FAIL) (current $ID1)"
watch_live R2
(( R2OK )) || { unit_stop; drop_copies; say "R2 failed: stopping before R3"; exit 1; }

# ================================================================ R3a promote refused before the switch
export AFLDB_RR_HOST_STATE="$W/host-apt.json"
PB="$(mainpid)"; NB="$(ls "$RR/releases" | wc -l)"
deploy_retry R3a; rc=$DRC
R3AOK=1
(( rc == 53 )) || R3AOK=0
[[ "$(ls "$RR/releases" | wc -l)" == $((NB + 1)) && "$(afldb_rr_current_id)" == "$ID1" && "$(mainpid)" == "$PB" ]] || R3AOK=0
ID2="$(sed -n 's/^release: RELEASE READY \([^ ]*\) .*/\1/p' "$E/R3a-deploy.txt" | tail -n 1)"
probe "$ID1" R3a || R3AOK=0
say "R3a exit $rc, id2 $ID2: $([[ $R3AOK == 1 ]] && echo PASS || echo FAIL)"
watch_live R3a

else
  say "RH_ONLY_R3B: R1, R2 and R3a skipped (run in full earlier); R3b runs from id0"
  R1OK=1; R2OK=1; R3AOK=1; ID1="$ID0"; ID2=skipped
fi

# ================================================================ R3b failure after the switch, automatic recovery
export AFLDB_RR_HOST_STATE="$W/host-clear.json" AFLDB_RR_FAULT=after-restart
P3B="$(mainpid)"
deploy_retry R3b; rc=$DRC
unset AFLDB_RR_FAULT
ID3="$(sed -n 's/^release: PROMOTED \([^;]*\);.*/\1/p' "$E/R3b-deploy.txt" | tail -n 1)"
R3BOK=1
(( rc == EXP3B )) || R3BOK=0
if (( EXP3B == 54 )); then
  grep -q "systemd respawned the service: $P3B -> " "$E/R3b-deploy.txt" || R3BOK=0
  grep -q "ROLLED BACK (54): cause after-restart" "$E/R3b-deploy.txt" && grep -q "previous is now the FAILED release $ID3" "$E/R3b-deploy.txt" || R3BOK=0
  grep -q "^release: ROLLED BACK to $ID1 " "$E/R3b-deploy.txt" && grep -q "^release: STATUS PASS $ID1\$" "$E/R3b-deploy.txt" || R3BOK=0
  [[ -n "$ID3" && -d "$RR/releases/$ID3" && "$(afldb_rr_current_id)" == "$ID1" && "$(readlink "$RR/previous")" == "releases/$ID3" ]] || R3BOK=0
  P4="$(mainpid)"; [[ "$P4" != "$P3B" && "$(readlink "/proc/$P4/cwd")" == "$(realpath "$RR/releases/$ID1")" ]] || R3BOK=0
  probe "$ID1" R3b || R3BOK=0
else
  # G-06: no readable ledger role, so the recovery prints the 55 commands; run them (rollback --to id1, respawn, status).
  grep -q "RECOVERY INCOMPLETE (55): cause after-restart" "$E/R3b-deploy.txt" || R3BOK=0
  if grep -q 'once current names the release that should serve' "$W/sync-dev-release.sh"; then
    grep -q "once current names the release that should serve: MainPID $(mainpid) runs .*/releases/$ID3; .*kill $(mainpid)" "$E/R3b-deploy.txt" || R3BOK=0
  fi
  afldb_rr_call "^release: ROLLED BACK to $ID1 " rollback --attended --to "$ID1" > "$E/R3b-manual-rollback.txt" 2>&1 || R3BOK=0
  afldb_rr_restart >> "$E/R3b-manual-rollback.txt" 2>&1 || R3BOK=0
  sleep 4; probe "$ID1" R3b || R3BOK=0
fi
say "R3b exit $rc (expected $EXP3B), id3 $ID3 retained: $([[ $R3BOK == 1 ]] && echo PASS || echo FAIL)"
watch_live R3b

# ================================================================ R4 cleanup and live check
unit_stop; sleep 3
drop_copies
PORTS="$(ss -ltn | grep -E ":($PORT|$SMOKE) " || true)"
LEFT="$(pgrep -fa "$RR/" || true)"
cp "$RR/events.log" "$E/events.log"
afldb_rr_release status --no-live > "$E/R4-status-no-live.txt" 2>&1 || true
ls -la "$RR/releases" "$RR" > "$E/R4-root-listing.txt" 2>&1
say "R4: unit stopped; ports 3195/3196 ${PORTS:+BUSY: $PORTS}${PORTS:-free}; processes ${LEFT:+LEFT: $LEFT}${LEFT:-none}; .env copy $([[ -e $CO/.env ]] && echo PRESENT || echo deleted)"
watch_live R4
rm -rf -- "$AFLDB_RR_TOOLS"
say "SUMMARY R1=$R1OK R2=$R2OK R3a=$R3AOK R3b=$R3BOK ids id0=$ID0 id1=$ID1 id2=$ID2 id3=$ID3; workspace kept: $W"
[[ $R1OK$R2OK$R3AOK$R3BOK == 1111 && -z "$PORTS" && -z "$LEFT" ]]
