# deploy | DEV release-route build, promote, restart, checks and automatic recovery script
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
#
# AFLDB-ISSUE-392: DEV on the ISSUE-329 release route (runbook issues/open/AFLDB-ISSUE-392.md, rev 7, §2.3 and §2.4).
# The sync-dev.ps1 payload sources this file from the COMMITTED blob at the pinned revision (git cat-file blob), after the
# checkout revalidation; the working-tree copy is never used. deploy/sync-dev-remote.sh (shipped in the payload) provides
# afldb_rr_release, afldb_rr_call, the readiness probe and the gate's revalidation helpers.
#
# Bash rules (static-tested by tests/sync-dev-static.test.ps1): functions only; no exit, no cd, no trap; every fallible
# command is checked explicitly and every step returns a status, captured as `rc=0; f || rc=$?`; hook references are
# ${NAME:-} or ${NAME:+} forms; release.mjs runs only through afldb_rr_release, and each call requires its verdict line.
#
# Input contract (runbook §2.4): AFLDB_RR_ROOT, AFLDB_RR_RESTART_METHOD, AFLDB_RR_HEALTH_URL, AFLDB_RR_HEALTH_BASE,
# AFLDB_RR_READY_TIMEOUT, AFLDB_RR_READY_INTERVAL, AFLDB_RR_ISSUE107, AFLDB_RR_NODE, AFLDB_RR_TOOLS,
# AFLDB_RR_LEDGER_SHA_AT_GATE, AFLDB_PF_* (service, target revision, project directory) and AFLDB_SD_*.
# Test-only hooks (D-392-8): inert unless set, and unset by every sync-dev.ps1 payload:
#   AFLDB_RR_SYSTEMCTL, AFLDB_RR_JOURNALCTL  one executable each (the rehearsal's `systemctl --user` wrappers)
#   AFLDB_RR_HOST_STATE                       a host-state fixture, passed to promote (and the gate's host-gate) only
#   AFLDB_RR_FAULT                            after-switch | after-restart: a synthetic post-switch failure
#   AFLDB_RR_SMOKE_PORT                       the build's boot-smoke port
#   AFLDB_RR_PID_MODE                         --pid instead of the unit's restart attestation (rehearsal user unit)
#   AFLDB_RR_BUILD_SHIM                       one executable run in place of `release.mjs build` (e2e harness only)
# No fault that writes to the release root exists here; the e2e harness injects promote-partial from its systemctl stub.
#
# afldb_rr_deploy returns: 0 deployed and verified; 45 pre-restart revalidation; 51 candidate design or verify failed;
# 52 build failed, refused or interrupted; 53 promote refused, nothing switched; 54 a post-switch step failed and DEV was
# rolled back to the pre-run release and verified; 55 not fully rolled back (state-dependent commands printed); 57 the
# service was not running the release current names. 51-53 and 57 leave the serving release untouched.

AFLDB_RR_API=1

afldb_rr_sc() { "${AFLDB_RR_SYSTEMCTL:-systemctl}" "$@"; }

afldb_rr_mainpid() {
  local pid
  pid="$(afldb_rr_sc show -p MainPID --value "$AFLDB_PF_SERVICE" 2>/dev/null)" || return 1
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  printf '%s' "$pid"
}

afldb_rr_pid_cwd() { readlink "/proc/$1/cwd" 2>/dev/null; }

afldb_rr_current_id() {
  local link
  link="$(readlink "$AFLDB_RR_ROOT/current" 2>/dev/null)" || return 1
  [[ "$link" == releases/?* ]] || return 1
  printf '%s' "${link#releases/}"
}

afldb_rr_release_dir() { realpath -e "$AFLDB_RR_ROOT/releases/$1" 2>/dev/null; }

# afldb_rr_json <release id> <field>: buildId, or siteDesign.design, from the release's own release.json.
afldb_rr_json() {
  "$AFLDB_RR_NODE" -e 'const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const v = process.argv[2] === "design" ? (r.siteDesign || {}).design : r.buildId;
if (typeof v !== "string" || !v) process.exit(1);
process.stdout.write(v);' "$AFLDB_RR_ROOT/releases/$1/release.json" "$2" 2>/dev/null
}

# afldb_rr_status <id> [InvocationID]: status --expect <id>. PID mode passes the re-read MainPID; unit mode passes the
# confirmation of the restart this script made, and nothing when it made none (never an empty value).
afldb_rr_status() {
  local id="$1" confirm="${2:-}" pid
  local -a args=(status --expect "$id")
  if [[ -n "${AFLDB_RR_PID_MODE:-}" ]]; then
    pid="$(afldb_rr_mainpid)" || return 1
    args+=(--pid "$pid")
  elif [[ -n "$confirm" ]]; then
    args+=(--confirm-restart-invocation "$confirm")
  fi
  afldb_rr_call "^release: STATUS PASS ${id}\$" "${args[@]}"
}

# Wait for systemd to start a new main process after a restart or a SIGTERM to the old one.
afldb_rr_await_new_pid() {
  local old="$1" new=0 state i
  for i in $(seq 1 60); do
    sleep 1
    new="$(afldb_rr_mainpid)" || new=0
    state="$(afldb_rr_sc is-active "$AFLDB_PF_SERVICE" 2>/dev/null)" || state=''
    if [[ "$state" == active ]] && (( new > 0 && new != old )); then break; fi
    afldb_service_state "$AFLDB_PF_SERVICE"
    if [[ "$AFLDB_SERVICE_ACTIVE" == failed || ( "$AFLDB_SERVICE_ACTIVE" == inactive && "$AFLDB_SERVICE_SUB" == dead ) ]]; then
      afldb_readiness_diagnostics "$AFLDB_PF_SERVICE" "$AFLDB_RR_HEALTH_URL" 0 "service failed before systemd respawn completed"
      return 25
    fi
  done
  if (( new == 0 || new == old )); then
    echo "[deploy] systemd did not respawn the service" >&2
    return 25
  fi
  echo "[deploy] systemd respawned the service: $old -> $new"
  AFLDB_RR_NEW_PID="$new"
  if [[ -z "${AFLDB_RR_PID_MODE:-}" ]]; then
    AFLDB_RR_INVOCATION="$(afldb_rr_sc show -p InvocationID --value "$AFLDB_PF_SERVICE" 2>/dev/null)" || AFLDB_RR_INVOCATION=''
    if [[ -z "$AFLDB_RR_INVOCATION" ]]; then
      echo "[deploy] the restarted unit has no InvocationID; the restart cannot be attested" >&2
      return 25
    fi
  fi
  return 0
}

# Restart the service (runbook §2.3 step 6). 23 no Restart=always, 24 not running, 25 restart failed or refused.
afldb_rr_restart() {
  local old policy releases cwd rc
  AFLDB_RR_NEW_PID=''
  AFLDB_RR_INVOCATION=''
  case "${AFLDB_RR_RESTART_METHOD:-}" in
    auto|respawn) ;;
    *) echo "[deploy] restart method '${AFLDB_RR_RESTART_METHOD:-}' is not auto or respawn; refusing" >&2; return 25 ;;
  esac
  old="$(afldb_rr_mainpid)" || old=0
  if [[ "$AFLDB_RR_RESTART_METHOD" == auto ]]; then
    if sudo -n systemctl restart "$AFLDB_PF_SERVICE" 2>/dev/null; then
      echo "[deploy] restarted through the privileged systemctl restart"
      rc=0; afldb_rr_await_new_pid "$old" || rc=$?
      return "$rc"
    fi
    echo "[deploy] non-interactive privileged restart unavailable; restarting through the unit Restart= policy"
  else
    echo "[deploy] restart method: respawn (SIGTERM to MainPID; systemd Restart=always)"
  fi
  policy="$(afldb_rr_sc show --property Restart --value "$AFLDB_PF_SERVICE" 2>/dev/null)" || policy=''
  if [[ "$policy" != always ]]; then
    echo "[deploy] cannot respawn: the unit has Restart=${policy:-?}, not always" >&2
    return 23
  fi
  if (( old == 0 )); then
    echo "[deploy] service is stopped; a privileged start is required" >&2
    return 24
  fi
  releases="$(realpath -e "$AFLDB_RR_ROOT/releases" 2>/dev/null)" || releases=''
  cwd="$(afldb_rr_pid_cwd "$old")" || cwd=''
  if [[ -z "$releases" || "$cwd" != "$releases"/* ]]; then
    echo "[deploy] REFUSED: MainPID $old runs in ${cwd:-?}, not under ${releases:-$AFLDB_RR_ROOT/releases}; not signalled" >&2
    return 25
  fi
  kill "$old" || return 25
  rc=0; afldb_rr_await_new_pid "$old" || rc=$?
  return "$rc"
}

afldb_rr_ready() {
  afldb_wait_for_readiness "$AFLDB_PF_SERVICE" "$AFLDB_RR_HEALTH_URL" "$AFLDB_RR_READY_TIMEOUT" "$AFLDB_RR_READY_INTERVAL" "$1"
}

# -Issue107Gate: the restarted main process runs with DEV's worker and pool controls.
afldb_rr_issue107() {
  local pid controls
  pid="$(afldb_rr_mainpid)" || return 1
  (( pid > 0 )) || return 1
  controls="$(tr '\0' '\n' < "/proc/$pid/environ" | grep -E '^(AFLDB_WORKERS|AFLDB_POOL_MAX)=' | sort)" || return 1
  echo "$controls"
  grep -qx 'AFLDB_POOL_MAX=10' <<<"$controls" || return 1
  grep -qx 'AFLDB_WORKERS=4' <<<"$controls" || return 1
  return 0
}

# AFLDB-ISSUE-388: the restarted service serves the gated design on every worker (49 as the cause when it does not).
afldb_rr_design_check() {
  if [[ -z "${AFLDB_SD_PLAYER:-}" ]]; then
    echo "[deploy] site-design-check not run: no -SiteDesignPlayer (the design is unchanged: $AFLDB_SD_DESIGN)"
    return 0
  fi
  afldb_rr_call "^release: SITE DESIGN CHECK PASS ${AFLDB_SD_DESIGN}\$" site-design-check --url "$AFLDB_SD_URL" \
    --expect "$AFLDB_SD_DESIGN" --season "$AFLDB_SD_SEASON" --club "$AFLDB_SD_CLUB" --player "$AFLDB_SD_PLAYER" \
    --workers "$AFLDB_SD_WORKERS" --expect-build "$AFLDB_BUILT_BUILD_ID" --env-file "$AFLDB_PF_PROJECT_DIR/.env"
}

# The commands for an incomplete recovery (55), in the order they must run, for the state found now (runbook §2.3 8.3).
afldb_rr_print_55() {
  local cause="$1" n=1 cur state pid pre_dir cwd
  cur="$(afldb_rr_current_id)" || cur=''
  echo "[deploy] RECOVERY INCOMPLETE (55): cause $cause; DEV was not fully rolled back. Run, in this order:" >&2
  if [[ "$cur" != "$AFLDB_RR_PRE_ID" ]]; then
    echo "[deploy] do not restart before the rollback: current names an unverified release" >&2
  fi
  if [[ "$cause" == promote-partial ]]; then
    echo "[deploy]   $n. free disk space on the filesystem of $AFLDB_RR_ROOT (or repair $AFLDB_RR_ROOT/events.log)" >&2
    n=$((n + 1))
  fi
  if [[ "$cur" != "$AFLDB_RR_PRE_ID" ]]; then
    if [[ "${AFLDB_RR_MIGRATED:-1}" == 1 ]]; then
      echo "[deploy]   $n. decide the target (a migration ran in this run, or the ledger could not be read: docs/deployment.md §11 and the ISSUE-257 guard), then: node deploy/release.mjs rollback --attended --to $AFLDB_RR_PRE_ID --ledger-head <name> --root $AFLDB_RR_ROOT" >&2
    else
      echo "[deploy]   $n. node deploy/release.mjs rollback --attended --to $AFLDB_RR_PRE_ID --root $AFLDB_RR_ROOT" >&2
    fi
    n=$((n + 1))
  fi
  state="$(afldb_rr_sc show -p ActiveState --value "$AFLDB_PF_SERVICE" 2>/dev/null)" || state=''
  if [[ "$state" == failed || "$state" == inactive ]]; then
    if [[ -n "${AFLDB_RR_PID_MODE:-}" ]]; then
      echo "[deploy]   $n. systemctl --user reset-failed $AFLDB_PF_SERVICE && systemctl --user start $AFLDB_PF_SERVICE" >&2
    else
      printf '[deploy]   %s. owner: sudo systemctl reset-failed %s && sudo systemctl start %s\n' "$n" "$AFLDB_PF_SERVICE" "$AFLDB_PF_SERVICE" >&2
    fi
    n=$((n + 1))
  else
    # Rehearsal R3b (10 Dec): a running service stays on the failed release after the link rollback, so status would FAIL
    # until it is respawned on current. Only when its MainPID is not already in the pre-run release.
    pid="$(afldb_rr_mainpid)" || pid=0
    pre_dir="$(afldb_rr_release_dir "$AFLDB_RR_PRE_ID")" || pre_dir=''
    cwd=''
    if (( pid > 0 )); then cwd="$(afldb_rr_pid_cwd "$pid")" || cwd=''; fi
    if (( pid > 0 )) && [[ -z "$pre_dir" || "$cwd" != "$pre_dir" ]]; then
      echo "[deploy]   $n. once current names the release that should serve: MainPID $pid runs ${cwd:-?}; if that is not current, respawn it: kill $pid (systemd Restart=always starts it in current), then wait for a new MainPID" >&2
      n=$((n + 1))
    fi
  fi
  echo "[deploy]   $n. node deploy/release.mjs status --expect <the id that should serve> --root $AFLDB_RR_ROOT" >&2
  return 0
}

# Recovery after a promote in this run (runbook §2.3 step 8): 54 rolled back and verified, otherwise 55.
afldb_rr_recover() {
  local cause="$1" ledger sha pre_dir pre_build pid cwd state confirm='' i rc
  echo "[deploy] post-switch failure (cause $cause) after promoting ${AFLDB_RR_NEW_ID:-?}; recovering" >&2
  if [[ "${AFLDB_RR_PROMOTED:-0}" != 1 ]]; then
    echo "[deploy] recovery entered without a promote in this run" >&2
    return 55
  fi
  AFLDB_RR_MIGRATED=1
  ledger="$(mktemp)" || ledger=''
  if [[ -n "$ledger" && -n "${AFLDB_RR_LEDGER_SHA_AT_GATE:-}" ]] && afldb_pf_read_ledger "$ledger"; then
    sha="$(afldb_pf_hash < "$ledger")" || sha=''
    if [[ "$sha" == "$AFLDB_RR_LEDGER_SHA_AT_GATE" ]]; then AFLDB_RR_MIGRATED=0; fi
  fi
  if [[ -n "$ledger" ]]; then rm -f -- "$ledger"; fi
  if [[ "$AFLDB_RR_MIGRATED" == 1 ]]; then
    echo "[deploy] the migration ledger changed in this run, or could not be read: no automatic rollback" >&2
    afldb_rr_print_55 "$cause"
    return 55
  fi
  rc=0; afldb_rr_call "^release: ROLLED BACK to ${AFLDB_RR_PRE_ID} " rollback --attended --to "$AFLDB_RR_PRE_ID" || rc=$?
  if (( rc != 0 )); then afldb_rr_print_55 "$cause"; return 55; fi
  pre_dir="$(afldb_rr_release_dir "$AFLDB_RR_PRE_ID")" || pre_dir=''
  pid="$(afldb_rr_mainpid)" || pid=0
  state="$(afldb_rr_sc show -p ActiveState --value "$AFLDB_PF_SERVICE" 2>/dev/null)" || state=''
  if (( pid == 0 )) && [[ "$state" == activating ]]; then
    echo "[deploy] the unit is activating (systemd's own restart); waiting up to 30 s for its main process"
    for i in $(seq 1 30); do
      sleep 1
      pid="$(afldb_rr_mainpid)" || pid=0
      if (( pid > 0 )); then break; fi
    done
  fi
  cwd=''
  if (( pid > 0 )); then cwd="$(afldb_rr_pid_cwd "$pid")" || cwd=''; fi
  if [[ -n "$pre_dir" && "$cwd" == "$pre_dir" ]]; then
    echo "[deploy] MainPID $pid already runs $AFLDB_RR_PRE_ID; no recovery restart"
  else
    rc=0; afldb_rr_restart || rc=$?
    if (( rc != 0 )); then afldb_rr_print_55 "$cause"; return 55; fi
    confirm="$AFLDB_RR_INVOCATION"
  fi
  pre_build="$(afldb_rr_json "$AFLDB_RR_PRE_ID" build)" || pre_build=''
  if [[ -z "$pre_build" ]]; then afldb_rr_print_55 "$cause"; return 55; fi
  rc=0; afldb_rr_ready "$pre_build" || rc=$?
  if (( rc != 0 )); then afldb_rr_print_55 "$cause"; return 55; fi
  rc=0; afldb_rr_status "$AFLDB_RR_PRE_ID" "$confirm" || rc=$?
  if (( rc != 0 )); then afldb_rr_print_55 "$cause"; return 55; fi
  echo "[deploy] ROLLED BACK (54): cause $cause. DEV serves the pre-run release $AFLDB_RR_PRE_ID (BUILD_ID $pre_build), verified."
  echo "[deploy] previous is now the FAILED release ${AFLDB_RR_NEW_ID:-?}, retained for inspection: never run a bare rollback (it would go to it)."
  if [[ "$cause" == 49 ]]; then
    echo "[deploy] note: ${AFLDB_RR_NEW_ID:-?} has a status-pass in events.log (written before the design check), so release.mjs counts it as ever-passed"
  fi
  return 54
}

# A failed step after the promote: recover, and return recovery's status.
afldb_rr_fail() {
  local rc=0
  afldb_rr_recover "$1" || rc=$?
  return "$rc"
}

afldb_rr_deploy() {
  local -
  set -o pipefail
  local pre_dir pid cwd log id rc now_id design
  local -a args=()
  AFLDB_RR_PROMOTED=0
  AFLDB_RR_MIGRATED=1
  AFLDB_RR_NEW_ID=''
  AFLDB_RR_INVOCATION=''
  # 1. The pre-run release, and the service must be running it.
  AFLDB_RR_PRE_ID="$(afldb_rr_current_id)" || AFLDB_RR_PRE_ID=''
  pre_dir=''
  if [[ -n "$AFLDB_RR_PRE_ID" ]]; then pre_dir="$(afldb_rr_release_dir "$AFLDB_RR_PRE_ID")" || pre_dir=''; fi
  pid="$(afldb_rr_mainpid)" || pid=0
  cwd=''
  if (( pid > 0 )); then cwd="$(afldb_rr_pid_cwd "$pid")" || cwd=''; fi
  if [[ -z "$pre_dir" || "$cwd" != "$pre_dir" ]]; then
    echo "[deploy] REFUSED (57): MainPID $pid runs in ${cwd:-<none>}, not the release current names (${AFLDB_RR_PRE_ID:-<none>}); nothing was built" >&2
    return 57
  fi
  echo "[deploy] pre-run release: $AFLDB_RR_PRE_ID (MainPID $pid)"
  # 2. Build the candidate outside the serving tree.
  log="$(mktemp)" || return 52
  rc=0
  if [[ -n "${AFLDB_RR_BUILD_SHIM:-}" ]]; then
    echo "[deploy] TEST BUILD SHIM ${AFLDB_RR_BUILD_SHIM:-} (D-392-8)"
    AFLDB_SITE_DESIGN="$AFLDB_SD_DESIGN" "${AFLDB_RR_BUILD_SHIM:-}" build --checkout "$AFLDB_PF_PROJECT_DIR" \
      --revision "$AFLDB_PF_TARGET_REV" --afldb-env development --root "$AFLDB_RR_ROOT" 2>&1 | tee "$log" || rc=$?
  else
    AFLDB_SITE_DESIGN="$AFLDB_SD_DESIGN" afldb_rr_release build --checkout "$AFLDB_PF_PROJECT_DIR" \
      --revision "$AFLDB_PF_TARGET_REV" --afldb-env development \
      ${AFLDB_RR_SMOKE_PORT:+--smoke-port "${AFLDB_RR_SMOKE_PORT:-}"} 2>&1 | tee "$log" || rc=$?
  fi
  id="$(sed -n 's/^release: RELEASE READY \([0-9a-f]\{12\}-[A-Za-z0-9_-]\{1,64\}\) .*$/\1/p' "$log" | tail -n 1)" || id=''
  rm -f -- "$log"
  if (( rc != 0 )) || [[ -z "$id" ]]; then
    echo "[deploy] BUILD FAILED (52, exit $rc): nothing was switched; DEV still serves $AFLDB_RR_PRE_ID. Build logs: $AFLDB_RR_ROOT/builds/" >&2
    return 52
  fi
  AFLDB_RR_NEW_ID="$id"
  # 3. Candidate checks: the gated design, and verify.
  design="$(afldb_rr_json "$id" design)" || design=''
  if [[ "$design" != "$AFLDB_SD_DESIGN" ]]; then
    echo "[deploy] REFUSED (51): candidate $id bakes ${design:-<none>}, not the gated $AFLDB_SD_DESIGN; not promoted; DEV still serves $AFLDB_RR_PRE_ID" >&2
    return 51
  fi
  rc=0; afldb_rr_call "^release: VERIFY PASS ${id} " verify "$id" || rc=$?
  if (( rc != 0 )); then
    echo "[deploy] REFUSED (51): candidate $id failed verify; not promoted; DEV still serves $AFLDB_RR_PRE_ID" >&2
    return 51
  fi
  AFLDB_BUILT_BUILD_ID="$(afldb_rr_json "$id" build)" || AFLDB_BUILT_BUILD_ID=''
  if [[ -z "$AFLDB_BUILT_BUILD_ID" ]]; then
    echo "[deploy] REFUSED (51): candidate $id has no buildId in release.json; not promoted" >&2
    return 51
  fi
  echo "[deploy] built BUILD_ID: $AFLDB_BUILT_BUILD_ID (release $id)"
  # 4. Pre-restart revalidation (45).
  rc=0; afldb_pf_revalidate_before_restart || rc=$?
  if (( rc != 0 )); then return "$rc"; fi
  # 5. Promote. A write immediately before it: a lost session ends the run here, before the link moves.
  echo "[deploy] promoting $id"
  args=(promote "$id" --attended)
  if [[ -n "${AFLDB_SD_ACCEPT:-}" ]]; then args+=(--accept-site-design "$AFLDB_SD_ACCEPT"); fi
  if [[ -n "${AFLDB_RR_HOST_STATE:-}" ]]; then args+=(--host-state "${AFLDB_RR_HOST_STATE:-}"); fi
  if [[ -n "${AFLDB_RR_PID_MODE:-}" ]]; then
    pid="$(afldb_rr_mainpid)" || pid=0
    args+=(--pid "$pid")
  fi
  rc=0; afldb_rr_call "^release: PROMOTED ${id};" "${args[@]}" || rc=$?
  if (( rc != 0 )); then
    now_id="$(afldb_rr_current_id)" || now_id=''
    if [[ -n "$now_id" && "$now_id" == "$AFLDB_RR_PRE_ID" ]]; then
      echo "[deploy] PROMOTE REFUSED (53): nothing was switched; DEV still serves $AFLDB_RR_PRE_ID; candidate $id is retained" >&2
      return 53
    fi
    AFLDB_RR_PROMOTED=1
    echo "[deploy] promote failed after current moved (now ${now_id:-unreadable})" >&2
    rc=0; afldb_rr_fail promote-partial || rc=$?
    return "$rc"
  fi
  AFLDB_RR_PROMOTED=1
  if [[ "${AFLDB_RR_FAULT:-}" == after-switch ]]; then
    echo "[deploy] TEST FAULT after-switch (D-392-8)" >&2
    rc=0; afldb_rr_fail after-switch || rc=$?
    return "$rc"
  fi
  # 6. Restart.
  rc=0; afldb_rr_restart || rc=$?
  if (( rc != 0 )); then local cause="$rc"; rc=0; afldb_rr_fail "$cause" || rc=$?; return "$rc"; fi
  if [[ "${AFLDB_RR_FAULT:-}" == after-restart ]]; then
    echo "[deploy] TEST FAULT after-restart (D-392-8)" >&2
    rc=0; afldb_rr_fail after-restart || rc=$?
    return "$rc"
  fi
  # 7. Post-switch checks: readiness, the ISSUE-107 controls, status, the site design.
  rc=0; afldb_rr_ready "$AFLDB_BUILT_BUILD_ID" || rc=$?
  if (( rc != 0 )); then local cause="$rc"; rc=0; afldb_rr_fail "$cause" || rc=$?; return "$rc"; fi
  if [[ "${AFLDB_RR_ISSUE107:-0}" == 1 ]]; then
    rc=0; afldb_rr_issue107 || rc=$?
    if (( rc != 0 )); then rc=0; afldb_rr_fail issue107-controls || rc=$?; return "$rc"; fi
  fi
  rc=0; afldb_rr_status "$id" "$AFLDB_RR_INVOCATION" || rc=$?
  if (( rc != 0 )); then rc=0; afldb_rr_fail status || rc=$?; return "$rc"; fi
  rc=0; afldb_rr_design_check || rc=$?
  if (( rc != 0 )); then rc=0; afldb_rr_fail 49 || rc=$?; return "$rc"; fi
  echo "[deploy] DEPLOYED $id (BUILD_ID $AFLDB_BUILT_BUILD_ID); previous $AFLDB_RR_PRE_ID"
  return 0
}
