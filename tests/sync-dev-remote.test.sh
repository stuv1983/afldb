#!/usr/bin/env bash
set -uo pipefail

TEST_DIR="${BASH_SOURCE[0]%/*}"
ROOT="$(cd "$TEST_DIR/.." && pwd -P)"
# shellcheck source=../deploy/sync-dev-remote.sh
. "$ROOT/deploy/sync-dev-remote.sh"

passed=0
failed=0

run_test() {
  local name="$1"
  shift
  # SYNC_DEV_TEST_FILTER (an ERE on the case name) runs a subset while iterating; the full suite runs without it.
  if [[ -n "${SYNC_DEV_TEST_FILTER:-}" ]] && ! grep -Eq -- "$SYNC_DEV_TEST_FILTER" <<<"$name"; then return 0; fi
  if "$@"; then
    echo "PASS: $name"
    passed=$((passed + 1))
  else
    echo "FAIL: $name" >&2
    failed=$((failed + 1))
  fi
}

contains() {
  [[ "$1" == *"$2"* ]]
}

run_dirty_case() {
  local porcelain="$1"
  local allow_dirty="$2"
  git() {
    [[ "$*" == 'status --porcelain=v1 -z --untracked-files=normal' ]] || return 99
    printf '%b' "$porcelain"
  }
  afldb_classify_worktree "$allow_dirty"
}

test_clean_tree() {
  local output rc
  output="$(run_dirty_case '' 0 2>&1)"; rc=$?
  (( rc == 0 )) && contains "$output" 'tracked modifications: 0' \
    && contains "$output" 'known operational untracked: 0' \
    && contains "$output" 'unknown untracked: 0'
}

test_tracked_modification_blocks() {
  local output rc
  output="$(run_dirty_case ' M docs/deployment.md\0' 0 2>&1)"; rc=$?
  (( rc == 20 )) && contains "$output" 'tracked modifications: 1' \
    && contains "$output" 'docs/deployment.md'
}

test_staged_and_renamed_changes_block() {
  local output rc
  output="$(run_dirty_case 'M  deploy/sync-dev.ps1\0R  renamed.ps1\0original.ps1\0' 0 2>&1)"; rc=$?
  (( rc == 20 )) && contains "$output" 'tracked modifications: 2' \
    && contains "$output" 'original.ps1 -> renamed.ps1'
}

test_known_operational_artifacts_continue() {
  local input output rc
  input='?? .deploy-backups/\0?? .env.bak-issue139-20260906-120000\0?? FETCH_HEAD\0'
  input+='?? docs/rebuild-manifests/afltables_fitzroy_core/settle-2026-2026-09-06-1634.json\0'
  input+='?? afldb-ui-questions-5001-pressure-20260822.WRONG.csv\0'
  output="$(run_dirty_case "$input" 0 2>&1)"; rc=$?
  (( rc == 0 )) && contains "$output" 'known operational untracked: 5' \
    && contains "$output" 'known operational artifact path(s) (preserved):' \
    && contains "$output" '.deploy-backups/' \
    && contains "$output" '.env.bak-issue139-20260906-120000' \
    && contains "$output" 'FETCH_HEAD' \
    && contains "$output" 'settle-2026-2026-09-06-1634.json' \
    && contains "$output" 'afldb-ui-questions-5001-pressure-20260822.WRONG.csv'
}

test_unknown_untracked_blocks() {
  local output rc
  output="$(run_dirty_case '?? src/unreviewed.ts\0' 0 2>&1)"; rc=$?
  (( rc == 20 )) && contains "$output" 'unknown untracked: 1' \
    && contains "$output" 'src/unreviewed.ts'
}

test_known_and_unknown_mixture_blocks() {
  local output rc
  output="$(run_dirty_case '?? .env.bak-20260906\0?? config-surprise.json\0' 0 2>&1)"; rc=$?
  (( rc == 20 )) && contains "$output" 'known operational untracked: 1' \
    && contains "$output" 'unknown untracked: 1'
}

test_allow_dirty_is_explicit() {
  local output rc
  output="$(run_dirty_case ' M tracked.ts\0?? unknown.sh\0' 1 2>&1)"; rc=$?
  (( rc == 0 )) && contains "$output" '-AllowDirtyServer explicitly bypasses 2 blocker(s)' \
    && contains "$output" 'tracked.ts' && contains "$output" 'unknown.sh'
}

test_allowlist_is_narrow() {
  ! afldb_is_known_operational_artifact '.env' \
    && ! afldb_is_known_operational_artifact 'docs/rebuild-manifests/afltables_fitzroy_core/full-history-20260906.json' \
    && ! afldb_is_known_operational_artifact 'random.csv' \
    && ! afldb_is_known_operational_artifact 'src/afldb-ui-questions-hidden.csv'
}

active_service() {
  if [[ "$*" == *ActiveState* ]]; then printf 'active\n'; else printf 'running\n'; fi
}

test_immediate_healthy() (
  afldb_set_now_seconds() { AFLDB_NOW_SECONDS=100; }
  afldb_health_probe() {
    AFLDB_LAST_PROBE_BODY='{"status":"ok","database":"ok","latencyMs":1}'
    AFLDB_LAST_PROBE_ERROR=''
    return 0
  }
  systemctl() { active_service "$@"; }
  afldb_readiness_diagnostics() { echo 'unexpected diagnostics'; return 99; }
  local output rc
  output="$(afldb_wait_for_readiness afldb http://127.0.0.1:3100/api/health 120 2 '' 2>&1)"; rc=$?
  (( rc == 0 )) && contains "$output" 'health ready after 0s and 1 probe(s)' \
    && ! contains "$output" 'unexpected diagnostics'
)

test_transient_connection_then_healthy() (
  local probe_count=0 now=98
  afldb_set_now_seconds() { now=$((now + 2)); AFLDB_NOW_SECONDS="$now"; }
  afldb_health_probe() {
    probe_count=$((probe_count + 1))
    if (( probe_count < 3 )); then
      AFLDB_LAST_HTTP_STATUS='000'
      AFLDB_LAST_PROBE_KIND='connection'
      AFLDB_LAST_PROBE_ERROR='curl exit 7: connection refused'
      return 1
    fi
    AFLDB_LAST_PROBE_BODY='{"status":"ok","database":"ok","latencyMs":25}'
    AFLDB_LAST_PROBE_ERROR=''
    return 0
  }
  systemctl() { active_service "$@"; }
  sleep() { :; }
  local output rc
  output="$(afldb_wait_for_readiness afldb http://127.0.0.1:3100/api/health 120 2 '' 2>&1)"; rc=$?
  (( rc == 0 )) && contains "$output" '3 probe(s)' \
    && contains "$output" 'connection refused'
)

test_service_failed_stops_early() (
  local now=100
  afldb_set_now_seconds() { AFLDB_NOW_SECONDS="$now"; now=$((now + 1)); }
  afldb_health_probe() {
    AFLDB_LAST_HTTP_STATUS='000'; AFLDB_LAST_PROBE_KIND='connection'
    AFLDB_LAST_PROBE_ERROR='curl exit 7: connection refused'; return 1
  }
  systemctl() { if [[ "$*" == *ActiveState* ]]; then echo failed; else echo dead; fi; }
  afldb_readiness_diagnostics() { echo "DIAGNOSTICS:$4"; }
  sleep() { echo 'unexpected sleep'; return 99; }
  local output rc
  output="$(afldb_wait_for_readiness afldb http://127.0.0.1:3100/api/health 120 2 '' 2>&1)"; rc=$?
  (( rc == 26 )) && contains "$output" 'DIAGNOSTICS:systemd reports ActiveState=failed SubState=dead' \
    && ! contains "$output" 'unexpected sleep'
)

test_timeout_and_diagnostics() (
  local now=95
  afldb_set_now_seconds() { now=$((now + 5)); AFLDB_NOW_SECONDS="$now"; }
  afldb_health_probe() {
    AFLDB_LAST_HTTP_STATUS='503'; AFLDB_LAST_PROBE_KIND='http'
    AFLDB_LAST_PROBE_ERROR='HTTP 503; body={"status":"error","database":"unreachable"}'
    return 1
  }
  systemctl() { active_service "$@"; }
  afldb_readiness_diagnostics() { echo "DIAGNOSTICS:$4"; }
  sleep() { :; }
  local output rc
  output="$(afldb_wait_for_readiness afldb http://127.0.0.1:3100/api/health 10 2 '' 2>&1)"; rc=$?
  (( rc == 27 )) && contains "$output" 'DIAGNOSTICS:health contract did not become ready within 10s'
)

test_unhealthy_payload_is_not_ready() {
  local rc
  afldb_health_response_is_ready 200 '{"status":"error","database":"unreachable"}' '' '' >/dev/null 2>&1
  rc=$?
  (( rc != 0 )) && [[ "$AFLDB_LAST_PROBE_KIND" == payload ]] \
    && contains "$AFLDB_LAST_PROBE_ERROR" 'unexpected health payload'
}

test_expected_build_contract() {
  local healthy='{"status":"ok","database":"ok","latencyMs":1}'
  afldb_health_response_is_ready 200 "$healthy" 'build-2' 'build-2' \
    && ! afldb_health_response_is_ready 200 "$healthy" 'build-1' 'build-2' \
    && [[ "$AFLDB_LAST_PROBE_KIND" == build-mismatch ]]
}

test_curl_probe_connection_reset() (
  curl() {
    printf '000'
    echo 'curl: (56) Recv failure: Connection reset by peer' >&2
    return 56
  }
  local rc
  afldb_health_probe http://127.0.0.1:3100/api/health '' >/dev/null 2>&1
  rc=$?
  (( rc != 0 )) && [[ "$AFLDB_LAST_HTTP_STATUS" == 000 ]] \
    && [[ "$AFLDB_LAST_PROBE_KIND" == connection ]] \
    && contains "$AFLDB_LAST_PROBE_ERROR" 'Connection reset by peer'
)

test_curl_probe_healthy_with_build() (
  curl() {
    local header_file='' body_file=''
    while (( $# > 0 )); do
      case "$1" in
        --dump-header) header_file="$2"; shift 2 ;;
        --output) body_file="$2"; shift 2 ;;
        --write-out|--connect-timeout|--max-time) shift 2 ;;
        *) shift ;;
      esac
    done
    printf 'HTTP/1.1 200 OK\r\nx-afldb-build: build-2\r\n\r\n' > "$header_file"
    printf '{"status":"ok","database":"ok","latencyMs":25}' > "$body_file"
    printf '200'
  }
  afldb_health_probe http://127.0.0.1:3100/api/health build-2 \
    && [[ "$AFLDB_LAST_HTTP_STATUS" == 200 ]] \
    && [[ "$AFLDB_LAST_PROBE_KIND" == healthy ]] \
    && contains "$AFLDB_LAST_PROBE_BODY" '"database":"ok"'
)

# A subshell: its systemctl, journalctl and command() mocks must not leak into the later e2e setup (which runs `command -v node`).
test_diagnostics_are_bounded() (
  local output
  AFLDB_LAST_HTTP_STATUS=000
  AFLDB_LAST_PROBE_KIND=connection
  AFLDB_LAST_PROBE_ERROR='connection refused'
  systemctl() { echo 'mock systemctl'; return 3; }
  journalctl() { echo 'mock journal'; }
  command() { return 1; }
  output="$(afldb_readiness_diagnostics afldb http://127.0.0.1:3100/api/health 120 timeout 2>&1)"
  contains "$output" 'systemctl status (20 lines)' \
    && contains "$output" 'recent journal (40 lines)' \
    && contains "$output" 'listener check (:3100)' \
    && contains "$output" 'last health probe: status=000'
)

test_no_repository_cleanup_commands() {
  local classifier
  classifier="$(declare -f afldb_classify_worktree)"
  [[ "$classifier" != *'git clean'* && "$classifier" != *'git reset'* \
    && "$classifier" != *'.deploy-backups'* && "$classifier" != *'docs/rebuild-manifests'* ]]
}

# --- AFLDB-ISSUE-336: pinned deploy (afldb_checkout_pinned_revision) on real throwaway repositories ---
# origin/main: A -> B -> C. The working clone's `dev` branch tracks origin/main and starts at A.
PIN_ROOT=''
pin_setup() {
  PIN_ROOT="$(mktemp -d)"
  (
    unset -f git command 2>/dev/null
    set -e
    export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.invalid
    git init -q --bare "$PIN_ROOT/origin.git"
    git init -q -b main "$PIN_ROOT/seed"
    for c in A B C; do echo "$c" > "$PIN_ROOT/seed/f"; git -C "$PIN_ROOT/seed" add f; git -C "$PIN_ROOT/seed" commit -qm "$c"; done
    git -C "$PIN_ROOT/seed" push -q "$PIN_ROOT/origin.git" main
    git clone -q "$PIN_ROOT/origin.git" "$PIN_ROOT/work"
    git -C "$PIN_ROOT/work" switch -q --create dev "$(git -C "$PIN_ROOT/seed" rev-parse HEAD~2)"
    git -C "$PIN_ROOT/work" branch -q --set-upstream-to=origin/main dev
  )
}
pin_rev() { (unset -f git; git -C "$PIN_ROOT/seed" rev-parse "$1"); }
pin_run() { (unset -f git command 2>/dev/null; cd "$PIN_ROOT/work" && afldb_checkout_pinned_revision "$1"); }
pin_head() { (unset -f git; git -C "$PIN_ROOT/work" rev-parse HEAD); }
pin_teardown() { rm -rf -- "$PIN_ROOT"; }

test_pin_fast_forwards_to_exactly_the_pin_not_the_tip() {
  local out rc b ok=1
  pin_setup; b="$(pin_rev HEAD~1)"
  out="$(pin_run "$b" 2>&1)"; rc=$?
  (( rc == 0 )) && [[ "$(pin_head)" == "$b" ]] && contains "$out" "pinned revision: dev at $b" && ok=0
  pin_teardown; return $ok
}

test_pin_already_current_is_a_no_op() {
  local rc a ok=1
  pin_setup; a="$(pin_rev HEAD~2)"
  pin_run "$a" >/dev/null 2>&1; rc=$?
  (( rc == 0 )) && [[ "$(pin_head)" == "$a" ]] && ok=0
  pin_teardown; return $ok
}

test_pin_refuses_short_or_malformed_ids() {
  local out rc a ok=1
  pin_setup; a="$(pin_rev HEAD~2)"
  out="$(pin_run "${a:0:12}" 2>&1)"; rc=$?
  (( rc == 30 )) && contains "$out" 'full 40-character' && [[ "$(pin_head)" == "$a" ]] && ok=0
  pin_teardown; return $ok
}

test_pin_refuses_detached_head() {
  local rc a ok=1
  pin_setup; a="$(pin_rev HEAD~2)"
  (unset -f git; git -C "$PIN_ROOT/work" switch -q --detach "$a")
  pin_run "$(pin_rev HEAD)" >/dev/null 2>&1; rc=$?
  (( rc == 31 )) && [[ "$(pin_head)" == "$a" ]] && ok=0
  pin_teardown; return $ok
}

test_pin_refuses_unpublished_commit() {
  local rc a local_only ok=1
  pin_setup; a="$(pin_rev HEAD~2)"
  # A commit that exists in the clone but is not on origin/main.
  local_only="$(unset -f git; cd "$PIN_ROOT/work" && git -c user.name=t -c user.email=t@example.invalid commit -q --allow-empty -m local && git rev-parse HEAD)"
  (unset -f git; git -C "$PIN_ROOT/work" switch -q --create other "$a" && git -C "$PIN_ROOT/work" branch -q --set-upstream-to=origin/main other)
  pin_run "$local_only" >/dev/null 2>&1; rc=$?
  (( rc == 34 )) && [[ "$(pin_head)" == "$a" ]] && ok=0
  pin_teardown; return $ok
}

test_pin_refuses_diverged_branch_without_rewriting_it() {
  local rc before ok=1
  pin_setup
  before="$(unset -f git; cd "$PIN_ROOT/work" && git -c user.name=t -c user.email=t@example.invalid commit -q --allow-empty -m dev-only && git rev-parse HEAD)"
  pin_run "$(pin_rev HEAD)" >/dev/null 2>&1; rc=$?
  (( rc == 35 )) && [[ "$(pin_head)" == "$before" ]] && ok=0
  pin_teardown; return $ok
}

test_pin_refuses_branch_without_upstream() {
  local rc a ok=1
  pin_setup; a="$(pin_rev HEAD~2)"
  (unset -f git; git -C "$PIN_ROOT/work" branch -q --unset-upstream dev)
  pin_run "$(pin_rev HEAD)" >/dev/null 2>&1; rc=$?
  (( rc == 33 )) && [[ "$(pin_head)" == "$a" ]] && ok=0
  pin_teardown; return $ok
}

test_pin_helper_never_resets_or_cleans() {
  local body
  body="$(declare -f afldb_checkout_pinned_revision)"
  [[ "$body" != *'git reset'* && "$body" != *'git clean'* && "$body" != *'git checkout'* \
    && "$body" != *'git pull'* && "$body" != *'--force'* ]]
}

run_test 'clean tree continues' test_clean_tree
run_test 'tracked modification blocks' test_tracked_modification_blocks
run_test 'staged and renamed changes block' test_staged_and_renamed_changes_block
run_test 'known operational artifacts warn and continue' test_known_operational_artifacts_continue
run_test 'unknown untracked file blocks' test_unknown_untracked_blocks
run_test 'known plus unknown mixture blocks' test_known_and_unknown_mixture_blocks
run_test 'AllowDirtyServer bypass is explicit' test_allow_dirty_is_explicit
run_test 'operational allowlist is narrow' test_allowlist_is_narrow
run_test 'immediate healthy readiness succeeds' test_immediate_healthy
run_test 'transient connection refusal then healthy succeeds' test_transient_connection_then_healthy
run_test 'failed service stops readiness early' test_service_failed_stops_early
run_test 'readiness timeout fails with diagnostics' test_timeout_and_diagnostics
run_test 'unhealthy HTTP 200 payload is refused' test_unhealthy_payload_is_not_ready
run_test 'expected build identity remains enforced' test_expected_build_contract
run_test 'curl connection reset is a retryable probe failure' test_curl_probe_connection_reset
run_test 'curl probe validates healthy JSON and build header' test_curl_probe_healthy_with_build
run_test 'failure diagnostics are bounded and actionable' test_diagnostics_are_bounded
run_test 'classification performs no repository cleanup' test_no_repository_cleanup_commands
run_test 'pin fast-forwards to exactly the pin, not the upstream tip' test_pin_fast_forwards_to_exactly_the_pin_not_the_tip
run_test 'pin already current is a no-op' test_pin_already_current_is_a_no_op
run_test 'pin refuses a short or malformed id' test_pin_refuses_short_or_malformed_ids
run_test 'pin refuses a detached HEAD' test_pin_refuses_detached_head
run_test 'pin refuses an unpublished commit' test_pin_refuses_unpublished_commit
run_test 'pin refuses a diverged branch without rewriting it' test_pin_refuses_diverged_branch_without_rewriting_it
run_test 'pin refuses a branch without an upstream' test_pin_refuses_branch_without_upstream
run_test 'pin helper never resets, cleans, checks out or pulls' test_pin_helper_never_resets_or_cleans

# --- AFLDB-ISSUE-339: deploy gate helpers ---
test_gate_branch_collision_dev_vs_dev_slash() {
  local root out ok=1
  root="$(mktemp -d)"
  (unset -f git; cd "$root" && git init -q -b main && git -c user.name=t -c user.email=t@e.invalid commit -q --allow-empty -m a && git branch dev)
  out="$(cd "$root" && afldb_pf_branch_collisions 'dev/v2-main')"
  [[ "$out" == 'dev ' ]] && [[ -z "$(cd "$root" && afldb_pf_branch_collisions 'dev-v2-main')" ]] && ok=0
  rm -rf -- "$root"; return $ok
}

test_gate_ledger_accepts_crlf_checksum_and_refuses_drift() {
  local root rev ledger lf crlf ok=1
  root="$(mktemp -d)"; ledger="$root/ledger"
  rev="$(unset -f git; cd "$root" && git init -q -b main && mkdir -p src/db/migrations \
    && printf 'select 1;\nselect 2;\n' > src/db/migrations/001_a.sql && printf 'select 3;\n' > src/db/migrations/002_b.sql \
    && git add . && git -c user.name=t -c user.email=t@e.invalid commit -q -m a && git rev-parse HEAD)"
  crlf="$(printf 'select 1;\r\nselect 2;\r\n' | sha256sum | cut -d' ' -f1)"
  printf '001_a.sql %s\n' "$crlf" > "$ledger"
  (cd "$root" && afldb_pf_compare_ledger "$rev" "$ledger"
   (( ${#AFLDB_PF_LEDGER_PROBLEMS[@]} == 0 && AFLDB_PF_APPLIED_N == 1 && AFLDB_PF_TARGET_M == 2 )) && [[ "$AFLDB_PF_PENDING" == '002_b.sql ' ]]) || { rm -rf -- "$root"; return 1; }
  printf '001_a.sql %s\n' "$(printf 'edited;\n' | sha256sum | cut -d' ' -f1)" > "$ledger"
  (cd "$root" && afldb_pf_compare_ledger "$rev" "$ledger"; [[ "${AFLDB_PF_LEDGER_PROBLEMS[0]}" == *'checksum differs'* ]]) || { rm -rf -- "$root"; return 1; }
  lf="$(printf 'select 3;\n' | sha256sum | cut -d' ' -f1)"
  printf '002_b.sql %s\n' "$lf" > "$ledger"
  (cd "$root" && afldb_pf_compare_ledger "$rev" "$ledger"; [[ "${AFLDB_PF_LEDGER_PROBLEMS[0]}" == *'not migration #1'* ]]) && ok=0
  rm -rf -- "$root"; return $ok
}

test_gate_env_presence_never_prints_values() {
  local root out ok=1
  root="$(mktemp -d)"
  printf 'AFLDB_SESSION_SECRET="s3cr3t-value"\nEMPTY=\n' > "$root/.env"
  out="$(cd "$root" && { afldb_pf_env_has AFLDB_SESSION_SECRET && echo has; afldb_pf_env_has EMPTY || echo empty; afldb_pf_env_has MISSING || echo missing; })"
  [[ "$out" == $'has\nempty\nmissing' && "$out" != *s3cr3t* ]] && [[ "$(cd "$root" && afldb_pf_env_value AFLDB_SESSION_SECRET)" == 's3cr3t-value' ]] && ok=0
  rm -rf -- "$root"; return $ok
}

test_gate_window_states() {
  local out
  out="$(AFLDB_PF_FAILS=0 AFLDB_PF_PREPS=0 AFLDB_PF_NOW=1000 AFLDB_PF_WINDOW_START='' AFLDB_PF_WINDOW_END='' afldb_pf_window_check)"
  [[ "$out" == *'PREP approval window'* ]] || return 1
  out="$(AFLDB_PF_NOW=1000 AFLDB_PF_WINDOW_START=100 AFLDB_PF_WINDOW_END=900 afldb_pf_window_check)"
  [[ "$out" == *'FAIL approval window -- ended'* ]] || return 1
  out="$(AFLDB_PF_NOW=1000 AFLDB_PF_WINDOW_START=100 AFLDB_PF_WINDOW_END=200000 afldb_pf_window_check)"
  [[ "$out" == *'FAIL approval window -- empty, inverted or longer'* ]] || return 1
  out="$(AFLDB_PF_NOW=1000 AFLDB_PF_WINDOW_START=2000 AFLDB_PF_WINDOW_END=3000 afldb_pf_window_check)"
  [[ "$out" == *'PREP approval window -- opens'* ]] || return 1
  out="$(AFLDB_PF_NOW=1000 AFLDB_PF_WINDOW_START=500 AFLDB_PF_WINDOW_END=3000 afldb_pf_window_check)"
  [[ "$out" == *'PASS approval window'* ]]
}

# --- AFLDB-ISSUE-339: the real generated payload, end to end, against a throwaway repository ---
# SYNC_DEV_GENERATED_DIR holds gen-execute.sh and gen-assess.sh, written by
#   tests/sync-dev-static.test.ps1 -ExportDir <dir>
# Values are substituted line by line (AFLDB_PF_*=...), exactly as -Param values would be generated.
E2E=''
e2e_setup() {
  E2E="$(mktemp -d)"
  local stubs="$E2E/stubs"
  mkdir -p "$stubs" "$E2E/evidence" "$E2E/backup"
  (
    unset -f git command 2>/dev/null
    set -e
    export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@e.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@e.invalid
    export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.autocrlf GIT_CONFIG_VALUE_0=false
    git init -q --bare -b main "$E2E/origin.git"
    git init -q -b main "$E2E/seed"
    cd "$E2E/seed"
    mkdir -p src/db/migrations docs/rebuild-manifests/afltables_fitzroy_core
    # site-design.build.json: gitignored as in the repository (.gitignore), so the build's record is not untracked state.
    printf '.next/\n.env\nnode_modules/\n/site-design.build.json\n' > .gitignore
    # AFLDB-ISSUE-388: the payload's site design gate runs the real deploy/release.mjs (its imports are Node built-ins plus
    # tools/build/env-in-standalone.mjs); the resolver is a stub (a node_modules/.bin/tsx below).
    mkdir -p deploy tools/build
    cp "$ROOT/deploy/release.mjs" deploy/release.mjs
    cp "$ROOT/tools/build/env-in-standalone.mjs" tools/build/env-in-standalone.mjs
    # AFLDB-ISSUE-392: the release route reads these at the pinned revision: the release script (loaded from its blob), the
    # supervisor (adopt), and the unit (build's resolveNode; its interpreter exists on no host, so build logs and continues).
    cp "$ROOT/deploy/sync-dev-release.sh" deploy/sync-dev-release.sh
    cp "$ROOT/deploy/server-cluster.mjs" deploy/server-cluster.mjs
    printf '[Service]\nExecStart=/nonexistent/afldb-e2e/node deploy/server-cluster.mjs\nRestart=always\n' > deploy/afldb.service
    : > docs/rebuild-manifests/afltables_fitzroy_core/.gitkeep
    printf 'create table a();\n' > src/db/migrations/001_a.sql
    printf 'create table b();\n' > src/db/migrations/002_b.sql
    git add . && git commit -qm A
    printf 'create table c();\n' > src/db/migrations/003_c.sql
    git add . && git commit -qm B
    echo tip > tip.txt && git add . && git commit -qm C
    git push -q "$E2E/origin.git" main
    git clone -q "$E2E/origin.git" "$E2E/work"
    cd "$E2E/work"
    git switch -q --create dev-v2-main HEAD~2 && git branch -q --set-upstream-to=origin/main dev-v2-main
    git switch -q main && git reset -q --hard HEAD~2 && git commit -q --allow-empty -m dev-only-main
    git switch -q dev-v2-main
    echo stash-me > stash.txt && git add stash.txt && git stash -q && test "$(git stash list | wc -l)" = 1
    mkdir -p docs/rebuild-manifests/afltables_fitzroy_core .next/standalone/.next
    echo '{}' > docs/rebuild-manifests/afltables_fitzroy_core/settle-2026-test.json
    printf 'DATABASE_URL=x\nAFLDB_OWNER_DATABASE_URL=postgres://u:p@h/afldb_dev\nAFLDB_TRACE_REQUESTS=on\n' > .env
    # AFLDB-ISSUE-392: the bundle DEV served before the route (adopted below as id0), and the route tripwire.
    echo OLDBUILD > .next/standalone/.next/BUILD_ID
    echo '{"headers":[]}' > .next/standalone/.next/routes-manifest.json
    echo '// e2e' > .next/standalone/server.js
    : > .afldb-release-route
    tar -cf "$E2E/backup/app.tar" .next/standalone/.next/BUILD_ID
    (cd "$E2E/backup" && sha256sum app.tar > SHA256SUMS-app)
    git rev-parse HEAD > "$E2E/start"
  )
  local lf1 lf2 now
  lf1="$(printf 'create table a();\n' | sha256sum | cut -d' ' -f1)"
  lf2="$(printf 'create table b();\n' | sha256sum | cut -d' ' -f1)"
  printf '001_a.sql %s\n002_b.sql %s\n' "$lf1" "$lf2" > "$E2E/ledger"
  now="$(date +%s)"
  echo dump > "$E2E/backup/db.dump"
  (cd "$E2E/backup" && sha256sum db.dump > SHA256SUMS && echo 'pg_restore exit=0 seconds=1' > verify-restore.txt)
  local stamp; stamp="$(date -u -d "@$((now - 3600))" +%Y-%m-%dT%H:%M:%SZ)"
  printf '{"label":"live","database":"afldb_dev","readAt":"%s","ledger":{"n":2,"last":"002_b.sql"},"counts":{"t":1}}\n' "$stamp" > "$E2E/backup/live-counts.json"
  printf '{"label":"restored","database":"afldb_v2_x_test","readAt":"%s","ledger":{"n":2,"last":"002_b.sql"},"counts":{"t":1}}\n' "$stamp" > "$E2E/backup/restored-counts.json"
  cat > "$stubs/hostname" <<'S'
#!/usr/bin/env bash
echo "${STUB_HOST:-streamanator}"
S
  cat > "$stubs/psql" <<'S'
#!/usr/bin/env bash
echo "psql $*" | sed 's#postgres://[^ ]*#<dsn>#' >> "$E2E/calls"
for a in "$@"; do last="$a"; done
case "$last" in
  *current_database*) echo "${STUB_DB:-afldb_dev} arm" ;;
  *schema_migrations*) cat "$E2E/ledger" ;;
  *) exit 3 ;;
esac
S
  cat > "$stubs/npm" <<'S'
#!/usr/bin/env bash
echo "npm $*" >> "$E2E/calls"
case "$*" in
  --version) echo 10.0.0 ;;
  ci)
    # AFLDB-ISSUE-392: service changes after the gate. STUB_CI_STOP: the service stops and stays stopped. STUB_CI_ELSEWHERE:
    # it is restarted from a directory outside the release root (the PID guard must refuse to signal it).
    if [[ -n "${STUB_CI_STOP:-}" ]]; then touch "$E2E/svc/sticky"; kill -9 "$(cat "$E2E/svc/pid")"; sleep 0.2; fi
    if [[ -n "${STUB_CI_ELSEWHERE:-}" ]]; then
      kill -9 "$(cat "$E2E/svc/pid")"; sleep 0.2; mkdir -p "$E2E/elsewhere"; cp "$E2E/rr/current/release.json" "$E2E/elsewhere/"
      (cd "$E2E/elsewhere" && { ( exec "$(cat "$E2E/node")" "$E2E/svc.js" "$(cat "$E2E/svc/port")" "$E2E/svc" </dev/null >>"$E2E/svc/log" 2>&1 ) & echo $! > "$E2E/svc/pid"; })
      sleep 0.5
    fi ;;
  'run db:migrate'*)
    # AFLDB-ISSUE-392 (J-05, K-01b): a job that starts after the gate and the pre-migration revalidation.
    if [[ -n "${STUB_LATE_JOB:-}" ]]; then touch "$E2E/late-job"; fi
    # AFLDB-ISSUE-339 R339-A: model tools/db/migrate.ts's own target resolution (flag, then
    # exported AFLDB_MIGRATE_TARGET, then .env's, default dev) and record what the child saw.
    flag=''; [[ "$*" =~ --target\ ([a-z-]+) ]] && flag="${BASH_REMATCH[1]}"
    envt="${AFLDB_MIGRATE_TARGET:-$(sed -n 's/^AFLDB_MIGRATE_TARGET=//p' .env | head -1)}"
    echo "MIGRATE_CHILD args=[$*] exported_target=${AFLDB_MIGRATE_TARGET-<unset>} exported_owner_dsn=${AFLDB_OWNER_DATABASE_URL+set}" >> "$E2E/calls"
    if [[ -n "$flag" && -n "$envt" && "$flag" != "$envt" ]]; then echo 'targets disagree' >&2; exit 1; fi
    if [[ "${flag:-${envt:-dev}}" != dev ]]; then echo "MIGRATE_CHILD would write ${flag:-$envt}" >> "$E2E/calls"; exit 0; fi
    have="$(wc -l < "$E2E/ledger")"
    i=0
    for f in $(ls src/db/migrations | LC_ALL=C sort); do
      i=$((i + 1)); (( i <= have )) && continue
      if [[ -n "${STUB_MIGRATE_BAD:-}" ]]; then sum=deadbeef; else sum="$(sha256sum < "src/db/migrations/$f" | cut -d' ' -f1)"; fi
      echo "$f $sum" >> "$E2E/ledger"
    done ;;
  'run build')
    # AFLDB-ISSUE-388: model the resolver npm run build runs first: it bakes AFLDB_SITE_DESIGN when set. STUB_SD_BAKES forces
    # another design (a build that did not bake the gated one), or "none" for no record at all.
    echo "BUILD_ENV AFLDB_SITE_DESIGN=${AFLDB_SITE_DESIGN-<unset>}" >> "$E2E/calls"
    echo NEWBUILD > .next/standalone/.next/BUILD_ID
    bakes="${STUB_SD_BAKES:-${AFLDB_SITE_DESIGN:-classic}}"
    if [[ "$bakes" != none ]]; then printf '{"design":"%s","source":"env","readAt":"x"}\n' "$bakes" > site-design.build.json; fi ;;
esac
S
  # AFLDB-ISSUE-392: a stateful systemctl emulating the unit (Restart=always): when the main process has died, the next
  # query about the service starts a new fake service in the release `current` names THEN, with a new InvocationID, unless
  # the case scripted the unit (files in $E2E/svc: down = queries left in the scripted state, sticky = stays failed).
  # STUB_AFTER_ROLLBACK (failed|activating|crashloop) kills the service once release.mjs has logged a rollback;
  # STUB_FAIL_ON_RESPAWN reports `failed` for a few queries before systemd's own restart; STUB_PROMOTE_PARTIAL replaces
  # events.log with a directory on promote's own MainPID read (after the shim's adopt), once.
  cat > "$stubs/systemctl" <<'S'
#!/usr/bin/env bash
echo "systemctl $*" >> "$E2E/calls"
S="$E2E/svc"
svc=afldb
is_svc() { [[ " $* " == *" $svc "* ]]; }
alive() { local p; p="$(cat "$S/pid" 2>/dev/null)"; [[ "$p" =~ ^[1-9][0-9]*$ ]] && kill -0 "$p" 2>/dev/null; }
scripted() { echo "$1" > "$S/state"; echo 0 > "$S/pid"; }
tick() {
  if [[ -n "${STUB_AFTER_ROLLBACK:-}" && ! -f "$S/ar-done" ]] && grep -q '"op":"rollback"' "$E2E/rr/events.log" 2>/dev/null; then
    touch "$S/ar-done"; kill -9 "$(cat "$S/pid")" 2>/dev/null; sleep 0.2
    case "$STUB_AFTER_ROLLBACK" in
      failed) touch "$S/sticky"; scripted failed ;;
      activating) echo 3 > "$S/down"; scripted activating ;;
      crashloop) echo 3 > "$S/down"; touch "$S/then-failed"; scripted activating ;;
    esac
    return 0
  fi
  if alive; then return 0; fi
  if [[ -f "$S/sticky" ]]; then scripted failed; return 0; fi
  local down; down="$(cat "$S/down" 2>/dev/null || echo 0)"
  if (( down > 0 )); then echo $((down - 1)) > "$S/down"; scripted "$(cat "$S/state")"; return 0; fi
  if [[ -f "$S/then-failed" ]]; then touch "$S/sticky"; scripted failed; return 0; fi
  if [[ -n "${STUB_FAIL_ON_RESPAWN:-}" && ! -f "$S/failed-once" ]]; then touch "$S/failed-once"; echo 3 > "$S/down"; scripted failed; return 0; fi
  "$E2E/bin/svc-start"
}
prop() { # the value of one property
  case "$1" in
    MainPID) tick; cat "$S/pid" ;;
    InvocationID) if [[ -z "${STUB_EMPTY_INVOCATION:-}" ]] && alive; then cat "$S/inv"; fi ;;
    ActiveState) tick; cat "$S/state" ;;
    SubState) tick; case "$(cat "$S/state")" in active) echo running ;; activating) echo auto-restart ;; *) echo dead ;; esac ;;
    Restart) echo always ;;
    MemoryCurrent) echo 104857600 ;;
    NRestarts) cat "$S/nrestarts" ;;
    ActiveEnterTimestamp) echo '' ;;
  esac
}
case "$*" in
  *'list-units'*)
    if [[ -n "${STUB_RUNNING:-}" ]]; then echo "$STUB_RUNNING loaded active running x"; fi
    if [[ -f "$E2E/late-job" ]]; then echo 'afldb-settle-afl-api.service loaded active running x'; fi ;;
  *ExecStart*) echo "{ path=$(command -v node) ; argv[]=node deploy/server-cluster.mjs ; }" ;;
  *NextElapseUSecRealtime*) echo "${STUB_TIMER_NEXT:-}" ;;
  *ExecMainStartTimestamp*) echo "${STUB_WRITER_START:-}" ;;
  'list-timers'*) echo '[]' ;;
  'is-active '*)
    if is_svc "$@"; then tick; st="$(cat "$S/state")"; echo "$st"; [[ "$st" == active ]]; exit; fi
    case "$*" in *apt-daily*)
      if [[ -n "${STUB_APT_AFTER_BUILD:-}" && -f "$E2E/shim-done" ]]; then echo active; exit 0; fi
      echo inactive; exit 3 ;; esac
    echo active ;;
  'status '*) echo "$svc.service - e2e fake (state $(cat "$S/state"), MainPID $(cat "$S/pid"))" ;;
  'show '*)
    names=(); value=0; next=0
    for a in "$@"; do
      if (( next )); then names+=("$a"); next=0; continue; fi
      case "$a" in -p|--property) next=1 ;; --property=*) names+=("${a#--property=}") ;; --value) value=1 ;; esac
    done
    if ! is_svc "$@"; then
      for n in "${names[@]}"; do
        case "$n" in ActiveState) v=active ;; MainPID) v=1 ;; InvocationID) v=other ;; NRestarts) v=0 ;; *) v='' ;; esac
        if (( value )); then echo "$v"; else echo "$n=$v"; fi
      done
      exit 0
    fi
    if [[ "${names[*]}" == MainPID && -n "${STUB_PROMOTE_PARTIAL:-}" && -f "$E2E/shim-done" && ! -f "$S/partial" ]]; then
      touch "$S/partial"; rm -f "$E2E/rr/events.log"; mkdir "$E2E/rr/events.log"
    fi
    for n in "${names[@]}"; do
      if (( value )); then prop "$n"; else echo "$n=$(prop "$n")"; fi
    done ;;
esac
exit 0
S
  cat > "$stubs/journalctl" <<'S'
#!/usr/bin/env bash
echo "journalctl $*" >> "$E2E/calls"
echo 'e2e journal: no entries'
S
  # Nothing package-manager-like runs (release.mjs's host gate reads pgrep; the real host's apt must not flake a case).
  cat > "$stubs/pgrep" <<'S'
#!/usr/bin/env bash
exit 1
S
  # c24 stream H: the gate also reads logind's scheduled shutdown and unattended-upgrades' reboot settings. The real host's
  # 03:00 automatic reboot (scheduled once a reboot is pending) must not refuse a case either: nothing scheduled, reboot off.
  # "Nothing scheduled" in the form systemd 255 (the DEV host's) prints it: an empty mode at USEC_INFINITY.
  cat > "$stubs/busctl" <<'S'
#!/usr/bin/env bash
echo '(st) "" 18446744073709551615'
S
  cat > "$stubs/apt-config" <<'S'
#!/usr/bin/env bash
echo 'Unattended-Upgrade::Automatic-Reboot "false";'
S
  # Passwordless sudo is never available here: every respawn case also covers the auto fallback (G-11).
  cat > "$stubs/sudo" <<'S'
#!/usr/bin/env bash
echo "sudo $*" >> "$E2E/calls"
exit 1
S
  # AFLDB_RR_BUILD_SHIM (D-392-8, option B): a NEWBUILD tree (a BUILD_ID unique per call: publish refuses an existing id) in
  # the checkout's ignored .next/standalone, then the REAL release.mjs adopt into the release root (it writes no build-pass).
  # STUB_BUILD_FAIL fails the build; STUB_SD_BAKES bakes another design; STUB_SHIM_DRIFT alters the candidate after adopt.
  cat > "$stubs/shim" <<'S'
#!/usr/bin/env bash
echo "SHIM $*" >> "$E2E/calls"
echo "BUILD_ENV AFLDB_SITE_DESIGN=${AFLDB_SITE_DESIGN-<unset>}" >> "$E2E/calls"
co='' rev='' env='' root=''
while (( $# )); do
  case "$1" in --checkout) co="$2"; shift ;; --revision) rev="$2"; shift ;; --afldb-env) env="$2"; shift ;; --root) root="$2"; shift ;; esac
  shift
done
if [[ -n "${STUB_BUILD_FAIL:-}" ]]; then echo 'release: REFUSED e2e shim build failure' >&2; exit 1; fi
n=$(( $(cat "$E2E/buildseq" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$E2E/buildseq"
echo "NEWBUILD$n" > "$co/.next/standalone/.next/BUILD_ID"
rm -f "$co/site-design.build.json"
out="$(node "$E2E/tool/deploy/release.mjs" adopt --checkout "$co" --revision "$rev" --afldb-env "$env" \
  --site-design "${STUB_SD_BAKES:-$AFLDB_SITE_DESIGN}" --root "$root" 2>&1)" || { echo "$out"; exit 1; }
echo "$out"
id="$(sed -n 's/^release: ADOPTED \([^ ]*\) .*/\1/p' <<<"$out")"
[[ -n "$id" ]] || exit 1
if [[ -n "${STUB_SHIM_STASH_DROP:-}" ]]; then git -C "$co" stash drop -q; fi
if [[ -n "${STUB_SHIM_DRIFT:-}" ]]; then chmod -R u+w "$root/releases/$id"; echo drift >> "$root/releases/$id/.next/standalone/server.js"; fi
touch "$E2E/shim-done"
echo "release: RELEASE READY $id (e2e shim: adopt of NEWBUILD$n)"
S
  chmod +x "$stubs"/*
  # AFLDB-ISSUE-388: the resolver the gate runs (`./node_modules/.bin/tsx tools/build/resolve-site-design.ts --check`) and the
  # service the gate reads. STUB_SD_RESOLVED is the one JSON line the resolver prints; STUB_SD_RESOLVER_FAIL makes it refuse.
  mkdir -p "$E2E/work/node_modules/.bin"
  cat > "$E2E/work/node_modules/.bin/tsx" <<'S'
#!/usr/bin/env bash
echo "tsx $*" >> "$E2E/calls"
if [[ -n "${STUB_SD_RESOLVER_FAIL:-}" ]]; then echo 'resolver refused' >&2; exit 1; fi
# Pinned (the build step's pre-check): an explicit AFLDB_SITE_DESIGN resolves to itself, source env, as the real resolver does;
# STUB_SD_PINNED forces another line (a resolver that would not bake the gated design), "fail" a refusal.
if [[ -n "${AFLDB_SITE_DESIGN:-}" ]]; then
  echo "PINNED_CHECK AFLDB_SITE_DESIGN=$AFLDB_SITE_DESIGN" >> "$E2E/calls"
  if [[ "${STUB_SD_PINNED:-}" == fail ]]; then echo 'resolver refused' >&2; exit 1; fi
  if [[ -n "${STUB_SD_PINNED:-}" ]]; then printf '%s\n' "$STUB_SD_PINNED"; else printf '{"design":"%s","source":"env"}\n' "$AFLDB_SITE_DESIGN"; fi
  exit 0
fi
if [[ -n "${STUB_SD_RESOLVED:-}" ]]; then printf '%s\n' "$STUB_SD_RESOLVED"; else printf '%s\n' '{"design":"classic","source":"db"}'; fi
S
  chmod +x "$E2E/work/node_modules/.bin/tsx"
  sd_server_start "${STUB_SD_SERVING:-classic}"
  e2e_route_setup
}
# AFLDB-ISSUE-392: the release root, id0 (the real adopt of the in-place OLDBUILD bundle at the start revision, baking the
# serving design), the fake service running it, and a real status --expect id0 (the opening status-pass the gate requires).
e2e_route_setup() {
  local design=classic
  case "${STUB_SD_SERVING:-classic}" in classic|stats-desk|club-archive|footy-record) design="${STUB_SD_SERVING:-classic}" ;; esac
  mkdir -p "$E2E/bin" "$E2E/svc" "$E2E/tool/deploy" "$E2E/tool/tools/build" "$E2E/rr"
  cp "$ROOT/deploy/release.mjs" "$E2E/tool/deploy/release.mjs"
  cp "$ROOT/tools/build/env-in-standalone.mjs" "$E2E/tool/tools/build/env-in-standalone.mjs"
  node -e 'const s = require("net").createServer().listen(0, "127.0.0.1", () => { console.log(s.address().port); s.close(); })' > "$E2E/svc/port"
  echo active > "$E2E/svc/state"; echo 0 > "$E2E/svc/nrestarts"; echo 0 > "$E2E/svc/pid"
  command -v node > "$E2E/node"
  cat > "$E2E/svc.js" <<'JS'
// The e2e service: answers as the release in its cwd. Misbehaviour (file $S/bad: health, wrong-build, manifest) applies only to
// releases other than id0 (OLDBUILD), $S/bad-all to every release; $S/ignore-term makes id0 ignore SIGTERM (no respawn).
const http = require('node:http');
const fs = require('node:fs');
const [port, S] = [Number(process.argv[2]), process.argv[3]];
const build = JSON.parse(fs.readFileSync('release.json', 'utf8')).buildId;
const knob = (f) => (fs.existsSync(`${S}/${f}`) ? fs.readFileSync(`${S}/${f}`, 'utf8').trim() : '');
const bad = () => knob('bad-all') || (build !== 'OLDBUILD' ? knob('bad') : '');
process.on('SIGTERM', () => { if (build === 'OLDBUILD' && fs.existsSync(`${S}/ignore-term`)) return; process.exit(0); });
http.createServer((req, res) => {
  const h = { 'x-afldb-build': bad() === 'wrong-build' ? 'SOMEOTHERBUILD' : build, 'x-afldb-worker': '1', 'content-type': 'application/json' };
  if (req.url === '/api/health') {
    if (bad() === 'health') { res.writeHead(503, h); res.end('{"status":"starting"}'); return; }
    res.writeHead(200, h); res.end('{"status":"ok","database":"ok"}'); return;
  }
  if (req.url === `/_next/static/${build}/_buildManifest.js` && bad() !== 'manifest') { res.writeHead(200, h); res.end('self.__BUILD_MANIFEST={}'); return; }
  res.writeHead(404, h); res.end('not found');
}).listen(port, '127.0.0.1');
JS
  cat > "$E2E/bin/svc-start" <<'S'
#!/usr/bin/env bash
# Start the fake service in the release current names now (it outlives this script and is reaped by init, so a dead one is
# never a zombie that kill -0 still finds).
S="$E2E/svc"
dir="$(realpath -e "$E2E/rr/current")" || exit 1
cd "$dir" || exit 1
( exec "$(cat "$E2E/node")" "$E2E/svc.js" "$(cat "$S/port")" "$S" </dev/null >>"$S/log" 2>&1 ) &
echo $! > "$S/pid"
head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$S/inv"
echo $(( $(cat "$S/nrestarts") + 1 )) > "$S/nrestarts"
echo active > "$S/state"
for i in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$(cat "$S/port")/api/health" && break; sleep 0.1; done
exit 0
S
  chmod +x "$E2E/bin/svc-start"
  (unset -f git; export E2E; PATH="$E2E/stubs:$PATH"
   node "$E2E/tool/deploy/release.mjs" adopt --checkout "$E2E/work" --revision "$(cat "$E2E/start")" --afldb-env development \
     --site-design "$design" --root "$E2E/rr" > "$E2E/setup.log" 2>&1
   "$E2E/bin/svc-start"
   node "$E2E/tool/deploy/release.mjs" status --expect "$(e2e_id0)" --root "$E2E/rr" --unit afldb \
     --url "http://127.0.0.1:$(cat "$E2E/svc/port")" >> "$E2E/setup.log" 2>&1)
  cat "$E2E/svc/pid" > "$E2E/victim"
  : > "$E2E/calls"
  grep -q "^release: STATUS PASS $(e2e_id0)\$" "$E2E/setup.log" || { echo '    e2e route setup failed:'; sed 's/^/    /' "$E2E/setup.log"; return 1; }
}
e2e_id0() { ls "$E2E/rr/releases" 2>/dev/null | grep -- '-OLDBUILD$'; }
e2e_current() { local l; l="$(readlink "$E2E/rr/current" 2>/dev/null)"; printf '%s' "${l#releases/}"; }
e2e_events() { cat "$E2E/rr/events.log" 2>/dev/null; }
e2e_design() { node -e 'process.stdout.write(String((JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).siteDesign || {}).design))' "$E2E/rr/$1/release.json" 2>/dev/null; }
# A deploy that promoted and verified a new release: current is not id0, previous is id0, and the real tool said so.
e2e_deployed_new() {
  local cur; cur="$(e2e_current)"
  [[ -n "$cur" && "$cur" != "$(e2e_id0)" ]] && [[ "$(readlink "$E2E/rr/previous")" == "releases/$(e2e_id0)" ]] \
    && grep -q "^release: PROMOTED $cur;" "$E2E/out" && grep -q "^release: STATUS PASS $cur\$" "$E2E/out" \
    && grep -q "DEPLOYED $cur" "$E2E/out"
}
# An automatic rollback (54): current is id0 again, a rollback event names it, and the real status passed for it last.
e2e_rolled_back() {
  [[ "$(e2e_current)" == "$(e2e_id0)" ]] && e2e_events | grep -q "\"op\":\"rollback\".*\"id\":\"$(e2e_id0)\"" \
    && grep -q "^release: ROLLED BACK to $(e2e_id0) " "$E2E/out" && [[ "$(grep '^release: STATUS PASS' "$E2E/out" | tail -n 1)" == "release: STATUS PASS $(e2e_id0)" ]] \
    && grep -q '^RESULT exit=54 ' "$E2E"/evidence/*.txt
}
# No migration in the run: 003_c.sql is already applied (run with AFLDB_PF_LEDGER_BEFORE=3 AFLDB_PF_LEDGER_AFTER=3).
e2e_premigrated() {
  printf '003_c.sql %s\n' "$(printf 'create table c();\n' | sha256sum | cut -d' ' -f1)" >> "$E2E/ledger"
  sed -i 's/"ledger":{"n":2,"last":"002_b.sql"}/"ledger":{"n":3,"last":"003_c.sql"}/' "$E2E/backup/live-counts.json" "$E2E/backup/restored-counts.json"
}
# The service the gate reads: STUB_SD_SERVING is classic (default), a design name, "ambiguous" (neither marker) or "down".
sd_server_start() {
  local mode="$1" i
  [[ "$mode" == down ]] && return 0
  cat > "$E2E/sdserver.js" <<'JS'
const http = require('node:http');
const fs = require('node:fs');
const mode = process.argv[3];
const head = '<!DOCTYPE html><html lang="en" data-site-layout="classic"><body>';
let page;
if (mode === 'classic') page = head + '<header class="site-header">x</header></body></html>';
else if (mode === 'ambiguous') page = '<!DOCTYPE html><html><body>hello</body></html>';
else page = head + '<div class="site-design" data-site-design="' + mode + '">x</div></body></html>';
http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(page); })
  .listen(0, '127.0.0.1', function () { fs.writeFileSync(process.argv[2], String(this.address().port)); });
JS
  node "$E2E/sdserver.js" "$E2E/sdport" "$mode" &
  echo $! > "$E2E/sdpid"
  for i in $(seq 1 100); do [[ -s "$E2E/sdport" ]] && break; sleep 0.1; done
  [[ -s "$E2E/sdport" ]]
}
sd_url() { if [[ -s "$E2E/sdport" ]]; then printf 'http://127.0.0.1:%s' "$(cat "$E2E/sdport")"; else printf 'http://127.0.0.1:1'; fi; }
e2e_teardown() {
  pkill -9 -f "$E2E/svc.js" 2>/dev/null || true
  if [[ -f "$E2E/sdpid" ]]; then kill "$(cat "$E2E/sdpid")" 2>/dev/null || true; fi
  rm -rf -- "$E2E"; E2E=''
}
e2e_pin() { (unset -f git; git -C "$E2E/seed" rev-parse HEAD~1); }
# e2e_run <gen file> [NAME=value ...]: run the generated payload with values substituted.
e2e_run() {
  local gen="$1" script="$E2E/run.sh" now kv name value
  shift
  now="$(date +%s)"
  sed -e "s#/__PROJECT__#$E2E/work#g" -e "s#/__RELEASES__#$E2E/rr#g" -e "s#127\.0\.0\.1:39999#127.0.0.1:$(cat "$E2E/svc/port")#g" "$gen" > "$script"
  # The test hooks this case keeps (E2E_HOOKS_KEPT, default the build shim and the fault hook) are dropped from the payload's
  # own unset line; every other hook stays unset exactly as a deploy unsets it (G-01, K-02).
  local kept="${E2E_HOOKS_KEPT-AFLDB_RR_BUILD_SHIM AFLDB_RR_FAULT}" hook
  for hook in $kept; do sed -i -e "/^unset AFLDB_RR_SYSTEMCTL /s/ $hook\b//" "$script"; done
  for kv in "AFLDB_PF_EXPECTED_REVISION=$(e2e_pin)" "AFLDB_PF_EXPECTED_ORIGIN=$E2E/origin.git" \
            "AFLDB_PF_WINDOW_START=$((now - 600))" "AFLDB_PF_WINDOW_END=$((now + 3600))" \
            'AFLDB_PF_ACCEPTANCE=ok:200' "AFLDB_PF_EVIDENCE_DIR=$E2E/evidence" "AFLDB_PF_BACKUP_DIR=$E2E/backup" \
            "AFLDB_PF_ARTIFACT=$E2E/backup/app.tar" 'AFLDB_PF_MIN_FREE_GIB=0' 'AFLDB_PF_MIN_MEM_MIB=0' "AFLDB_SD_URL=$(sd_url)" \
            'AFLDB_PF_REQUIRED_CONFIG=DATABASE_URL AFLDB_OWNER_DATABASE_URL' 'AFLDB_PF_LEDGER_BEFORE=2' 'AFLDB_PF_LEDGER_AFTER=3' "$@"; do
    name="${kv%%=*}"; value="${kv#*=}"
    # AFLDB-ISSUE-346: a pin published by a case's preparation is resolved here, after it exists.
    if [[ "$value" == __TIP__ ]]; then value="$(e2e_seed_rev main)"; fi
    if [[ "$value" == __RELEASE__ ]]; then value="$(e2e_seed_rev release)"; fi
    sed -i -e "s#^${name}=.*\$#${name}='${value}'#" "$script"
  done
  if ! grep -q '^MemAvailable:' /proc/meminfo 2>/dev/null; then
    # Test-only: hosts without MemAvailable (MSYS) get a fixture; the deploy payload unsets this hook.
    echo 'MemAvailable: 4194304 kB' > "$E2E/meminfo"
    sed -i "s#^unset AFLDB_PF_NOW AFLDB_PF_MEMINFO\$#AFLDB_PF_MEMINFO='$E2E/meminfo'#" "$script"
  fi
  (unset -f git command 2>/dev/null; export E2E NVM_DIR="$E2E/no-nvm" AFLDB_RR_BUILD_SHIM="$E2E/stubs/shim"
   PATH="$E2E/stubs:$(e2e_node_dir):$PATH" bash "$script" > "$E2E/out" 2>&1)
}
# A Node >= 20 for the payload's floor check, with the payload's nvm step neutralised (NVM_DIR) so
# the stubs stay first on PATH.
e2e_node_dir() {
  local d best=''
  for d in "$(dirname "$(command -v node)")" "$HOME"/.nvm/versions/node/*/bin; do
    if [[ -x "$d/node" ]] && "$d/node" -e 'process.exit(+process.versions.node.split(".")[0] >= 20 ? 0 : 1)' 2>/dev/null; then best="$d"; fi
  done
  printf '%s' "${best:-$(dirname "$(command -v node)")}"
}
e2e_head() { (unset -f git; git -C "$E2E/work" rev-parse HEAD); }
e2e_untouched() {
  # No checkout change, install, migration, build, switch or restart.
  # The head e2e_setup left (upstream~2 at setup); recorded, because some cases publish to origin.
  local start; start="$(cat "$E2E/start")"
  [[ "$(e2e_head)" == "$start" ]] && ! grep -q '^npm ci\|^npm run\|^SHIM' "$E2E/calls" 2>/dev/null \
    && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && [[ "$(e2e_current)" == "$(e2e_id0)" ]] \
    && [[ "$(wc -l < "$E2E/ledger")" == 2 ]]
}
e2e_case() { # name expected_rc expected_text [NAME=value ...]
  local expected_rc="$1" text="$2" rc ok=1
  shift 2
  e2e_setup
  # AFLDB-ISSUE-346: optional payload (E2E_GEN) and per-case preparation (E2E_PREP); defaults unchanged.
  if [[ -n "${E2E_PREP:-}" ]]; then "$E2E_PREP"; fi
  e2e_run "${E2E_GEN:-$SYNC_DEV_GENERATED_DIR/gen-execute.sh}" "$@"; rc=$?
  if (( rc == expected_rc )) && grep -qF -- "$text" "$E2E/out" && e2e_untouched \
      && grep -q "^RESULT exit=$expected_rc " "$E2E"/evidence/*.txt; then ok=0
  else echo "    rc=$rc; blockers and tail:"; { grep -F "[preflight] FAIL" "$E2E/out"; tail -n 3 "$E2E/out"; } | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
test_e2e_ready_pin_deploys_and_preserves() {
  local rc ok=1 pin
  e2e_setup; pin="$(e2e_pin)"
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; rc=$?
  if (( rc == 0 )) && [[ "$(e2e_head)" == "$pin" ]] && grep -q '^npm ci' "$E2E/calls" \
      && grep -q '^SHIM build' "$E2E/calls" && [[ "$(wc -l < "$E2E/ledger")" == 3 ]] \
      && ! kill -0 "$(cat "$E2E/victim")" 2>/dev/null && e2e_deployed_new \
      && grep -q 'PASS post-migration parity' "$E2E/out" && grep -q 'PASS preserved state after deploy' "$E2E/out" \
      && grep -q '1 commit(s) behind the published tip' "$E2E/out" && grep -q 'diverged from the target' "$E2E/out" \
      && [[ "$(unset -f git; git -C "$E2E/work" stash list | wc -l)" == 1 ]] && grep -q '^RESULT exit=0 ' "$E2E"/evidence/*.txt \
      && ! grep -q 'p@h' "$E2E"/evidence/*.txt "$E2E/out"; then ok=0
  else echo "    rc=$rc; blockers and tail:"; { grep -F "[preflight] FAIL" "$E2E/out"; tail -n 3 "$E2E/out"; } | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
test_e2e_wrong_host_blocks() { STUB_HOST=elsewhere e2e_case 40 "FAIL expected host -- on 'elsewhere'"; }
test_e2e_branch_collision_blocks() {
  local ok=1 rc
  e2e_setup
  (unset -f git; git -C "$E2E/work" branch -q dev)
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" AFLDB_PF_TARGET_BRANCH=dev/v2-main AFLDB_PF_EXPECTED_BRANCH=dev/v2-main; rc=$?
  (( rc == 40 )) && grep -q "FAIL branch namespace -- 'dev/v2-main' collides with existing branch(es) dev" "$E2E/out" && e2e_untouched && ok=0
  e2e_teardown; return $ok
}
test_e2e_unapproved_migration_blocks() { e2e_case 40 'unapproved pending: 003_c.sql' AFLDB_PF_LEDGER_BEFORE= AFLDB_PF_LEDGER_AFTER=; }
test_e2e_wrong_transition_blocks() { e2e_case 40 'approval expects 117 before' AFLDB_PF_LEDGER_BEFORE=117 AFLDB_PF_LEDGER_AFTER=118; }
test_e2e_wrong_database_blocks() { STUB_DB=afldb_prod e2e_case 40 "connected to 'afldb_prod', expected 'afldb_dev'"; }
test_e2e_stale_backup_blocks() { STUB_WRITER_START="@$(date +%s)" e2e_case 40 'started after the backup was read'; }
test_e2e_unpublished_pin_blocks() { e2e_case 40 'is not a commit here after the fetch' AFLDB_PF_EXPECTED_REVISION=0123456789abcdef0123456789abcdef01234567; }
test_e2e_running_job_blocks() { STUB_RUNNING=afldb-settle-afl-api.service e2e_case 40 'afldb-settle-afl-api.service is running'; }
test_e2e_missing_preparation_stops_execute() { e2e_case 41 'PREP verified database backup' AFLDB_PF_BACKUP_DIR= AFLDB_PF_ACCEPTANCE=fail:ConnectFailure; }
test_e2e_parity_failure_stops_before_build() {
  local rc ok=1
  e2e_setup
  STUB_MIGRATE_BAD=1 e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; rc=$?
  (( rc == 44 )) && grep -q 'FAIL post-migration parity' "$E2E/out" && ! grep -q '^SHIM' "$E2E/calls" \
    && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && grep -q '^RESULT exit=44 ' "$E2E"/evidence/*.txt && ok=0
  e2e_teardown; return $ok
}
test_e2e_assessment_reports_all_and_changes_nothing() {
  local rc ok=1
  e2e_setup
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-assess.sh" AFLDB_PF_BACKUP_DIR= AFLDB_PF_ARTIFACT= AFLDB_PF_LEDGER_BEFORE= AFLDB_PF_LEDGER_AFTER=; rc=$?
  (( rc == 40 )) && grep -q 'unapproved pending' "$E2E/out" && grep -q 'PREP verified database backup' "$E2E/out" \
    && grep -q 'PASS release route state' "$E2E/out" && grep -q 'PASS current release verifies' "$E2E/out" && e2e_untouched && ok=0
  e2e_teardown; return $ok
}
test_e2e_exit_status_survives_a_logging_pipeline() {
  local rc ok=1
  e2e_setup
  sed -e "s#/__PROJECT__#$E2E/work#g" -e "s#^AFLDB_PF_EVIDENCE_DIR=.*#AFLDB_PF_EVIDENCE_DIR='$E2E/evidence'#" \
    "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" > "$E2E/run.sh"
  (unset -f git command 2>/dev/null; export E2E NVM_DIR="$E2E/no-nvm"; PATH="$E2E/stubs:$(e2e_node_dir):$PATH" bash "$E2E/run.sh" 2>&1 | tee "$E2E/log" >/dev/null; exit "${PIPESTATUS[0]}"); rc=$?
  (( rc == 40 )) && grep -q 'gate result -- BLOCKED' "$E2E/log" && e2e_untouched && ok=0
  e2e_teardown; return $ok
}

# --- AFLDB-ISSUE-388: the site design gate, the real generated payload against the real deploy/release.mjs ---
# The gate is a payload step AFTER the fast-forward, npm ci and migrations (it needs the new revision and its node_modules) and BEFORE
# the build. A refusal (48) therefore leaves the checkout and ledger advanced (R4-388-12) but no build run and nothing written by the
# gate. The resolver is a stub; the serving service is a loopback server (STUB_SD_SERVING); release.mjs is the real tool.
sd_line() { grep -n -m1 -- "$1" "$E2E/calls" | cut -d: -f1; }
test_e2e_388_gate_follows_install_and_migration_and_precedes_build() {
  local rc ok=1 ci mig tsx build
  e2e_setup; e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; rc=$?
  ci="$(sd_line '^npm ci')"; mig="$(sd_line '^MIGRATE_CHILD')"; tsx="$(sd_line '^tsx tools/build/resolve-site-design.ts --check$')"; build="$(sd_line '^SHIM build')"
  if (( rc == 0 )) && [[ -n "$ci" && -n "$mig" && -n "$tsx" && -n "$build" ]] && (( ci < mig && mig < tsx && tsx < build )) \
      && grep -q 'site design: the build bakes classic (unchanged)' "$E2E/out" \
      && grep -q 'site-design-check not run: no -SiteDesignPlayer' "$E2E/out" \
      && grep -qx 'BUILD_ENV AFLDB_SITE_DESIGN=classic' "$E2E/calls" \
      && [[ "$(e2e_design current)" == classic ]]; then ok=0
  else echo "    rc=$rc ci=$ci mig=$mig tsx=$tsx build=$build; tail:"; tail -n 6 "$E2E/out" | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
# sd_refused <text> [NAME=value ...]: exit 48 with that text, the gate's own refusal line, no build, and nothing written by the gate.
sd_refused() {
  local text="$1" rc ok=1
  shift
  e2e_setup
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" "$@"; rc=$?
  if (( rc == 48 )) && grep -qF -- "$text" "$E2E/out" && grep -q 'site-design gate REFUSED' "$E2E/out" \
      && ! grep -q '^SHIM' "$E2E/calls" && kill -0 "$(cat "$E2E/victim")" 2>/dev/null \
      && [[ "$(cat "$E2E/work/.next/standalone/.next/BUILD_ID")" == OLDBUILD ]] && [[ ! -e "$E2E/work/site-design.build.json" ]] \
      && grep -q '^RESULT exit=48 ' "$E2E"/evidence/*.txt; then ok=0
  else echo "    rc=$rc; tail:"; tail -n 6 "$E2E/out" | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
SD_STATS='{"design":"stats-desk","source":"db"}'
test_e2e_388_difference_refused_without_accept() {
  STUB_SD_SERVING=classic STUB_SD_RESOLVED="$SD_STATS" sd_refused 'Accept the change with -AcceptSiteDesign stats-desk'
}
test_e2e_388_accept_must_name_the_resolved_design() {
  STUB_SD_SERVING=classic STUB_SD_RESOLVED="$SD_STATS" sd_refused 'Accept the change with -AcceptSiteDesign stats-desk' AFLDB_SD_ACCEPT=club-archive AFLDB_SD_PLAYER=jack-dyer-6244
}
test_e2e_388_env_unready_refused_even_when_accepted() {
  STUB_SD_SERVING=stats-desk STUB_SD_RESOLVED='{"design":"stats-desk","source":"env-unready"}' \
    sd_refused 'refused outright' AFLDB_SD_ACCEPT=stats-desk AFLDB_SD_PLAYER=jack-dyer-6244
}
test_e2e_388_unreachable_serving_refused_without_accept() { STUB_SD_SERVING=down sd_refused 'could not be read'; }
test_e2e_388_ambiguous_serving_refused_without_accept() { STUB_SD_SERVING=ambiguous sd_refused 'ambiguous'; }
test_e2e_388_resolver_refusal_stops_before_build() { STUB_SD_RESOLVER_FAIL=1 sd_refused 'the resolver refused'; }
test_e2e_388_accepted_change_needs_the_player_for_the_check() {
  STUB_SD_SERVING=classic STUB_SD_RESOLVED="$SD_STATS" sd_refused '-SiteDesignPlayer' AFLDB_SD_ACCEPT=stats-desk
}
# R4-388-04: an unreachable serving design proceeds only because -AcceptSiteDesign names the resolved design; the build then runs,
# and the post-restart check (here against a dead address) decides. AFLDB-ISSUE-392: 49 is now the cause of a recovery; with no
# migration in the run DEV is rolled back to id0 and verified (54).
test_e2e_388_unreachable_serving_with_accept_proceeds_to_the_check() {
  local rc ok=1
  STUB_SD_SERVING=down e2e_setup; e2e_premigrated
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" AFLDB_SD_ACCEPT=classic AFLDB_SD_PLAYER=jack-dyer-6244 AFLDB_PF_LEDGER_BEFORE=3 AFLDB_PF_LEDGER_AFTER=3; rc=$?
  if (( rc == 54 )) && grep -q 'proceeding because -AcceptSiteDesign classic names the resolved design' "$E2E/out" \
      && grep -q '^SHIM build' "$E2E/calls" && grep -q 'ROLLED BACK (54): cause 49' "$E2E/out" && e2e_rolled_back; then ok=0
  else echo "    rc=$rc; tail:"; tail -n 8 "$E2E/out" | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
# PR #41 review: the build is pinned to the GATED design (a selection saved during the build cannot reach it). The pinned
# resolution is proven BEFORE the build (50: nothing built, the in-place tree and the record untouched), because next build
# replaces .next/standalone, which server-cluster.mjs loads for every (re-)forked worker. A build whose record then names
# another design, or none, stops (51) with no restart, and says DEV must be rebuilt or restored (the tree is replaced).
test_e2e_388_build_is_pinned_to_the_gated_design() {
  local rc ok=1 pin build
  STUB_SD_SERVING=stats-desk STUB_SD_RESOLVED="$SD_STATS" e2e_setup
  STUB_SD_SERVING=stats-desk STUB_SD_RESOLVED="$SD_STATS" e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; rc=$?
  pin="$(sd_line "^PINNED_CHECK AFLDB_SITE_DESIGN=stats-desk$")"; build="$(sd_line "^SHIM build")"
  if (( rc == 0 )) && [[ -n "$pin" && -n "$build" ]] && (( pin < build )) \
      && grep -qx "BUILD_ENV AFLDB_SITE_DESIGN=stats-desk" "$E2E/calls" \
      && [[ "$(e2e_design current)" == stats-desk ]] \
      && grep -q "site design: the build bakes stats-desk (unchanged)" "$E2E/out"; then ok=0
  else echo "    rc=$rc pin=$pin build=$build; tail:"; tail -n 6 "$E2E/out" | sed "s/^/    /"; fi
  e2e_teardown; return $ok
}
sd_pin_refused() { # sd_pin_refused <STUB_SD_PINNED>: exit 50 before the build; tree, BUILD_ID and record untouched; no restart
  local rc ok=1
  e2e_setup
  STUB_SD_PINNED="$1" e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; rc=$?
  if (( rc == 50 )) && grep -q "REFUSED: a pinned build would not bake classic" "$E2E/out" && grep -q "nothing built" "$E2E/out" \
      && grep -q "^PINNED_CHECK AFLDB_SITE_DESIGN=classic$" "$E2E/calls" && ! grep -q "^SHIM" "$E2E/calls" \
      && [[ "$(cat "$E2E/work/.next/standalone/.next/BUILD_ID")" == OLDBUILD ]] && [[ ! -e "$E2E/work/site-design.build.json" ]] \
      && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && ! grep -q -- "--property Restart " "$E2E/calls" \
      && grep -q "^RESULT exit=50 " "$E2E"/evidence/*.txt; then ok=0
  else echo "    rc=$rc; tail:"; tail -n 6 "$E2E/out" | sed "s/^/    /"; fi
  e2e_teardown; return $ok
}
test_e2e_388_pinned_resolution_of_another_design_refused_before_build() { sd_pin_refused "{\"design\":\"stats-desk\",\"source\":\"env\"}"; }
test_e2e_388_pinned_resolution_env_unready_refused_before_build() { sd_pin_refused "{\"design\":\"classic\",\"source\":\"env-unready\"}"; }
test_e2e_388_pinned_resolver_refusal_refused_before_build() { sd_pin_refused fail; }
# AFLDB-ISSUE-392: a candidate that does not bake the gated design, or fails verify, is never promoted (51): current stays id0,
# the service is not restarted, and nothing in the serving tree changed.
sd_not_promoted() { # sd_not_promoted <expected text> [NAME=value ...] (case knobs in the environment)
  local text="$1" rc ok=1
  shift
  e2e_setup
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" "$@"; rc=$?
  if (( rc == 51 )) && grep -qF -- "$text" "$E2E/out" && grep -q '^SHIM build' "$E2E/calls" \
      && [[ "$(e2e_current)" == "$(e2e_id0)" ]] && ! e2e_events | grep -q '"op":"promote"' \
      && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && ! grep -q -- "--property Restart " "$E2E/calls" \
      && grep -q "^RESULT exit=51 " "$E2E"/evidence/*.txt; then ok=0
  else echo "    rc=$rc; tail:"; tail -n 6 "$E2E/out" | sed "s/^/    /"; fi
  e2e_teardown; return $ok
}
test_e2e_388_build_baking_another_design_stops_before_restart() { STUB_SD_BAKES=stats-desk sd_not_promoted 'bakes stats-desk, not the gated classic; not promoted'; }
test_e2e_392_candidate_failing_verify_is_not_promoted() { STUB_SHIM_DRIFT=1 sd_not_promoted 'failed verify; not promoted'; }

# --- AFLDB-ISSUE-339 corrections (R339-A/B/C/D) ---

# R339-D: the gate's psql never sees the password in argv, and inherited routing is removed.
d_case() { # d_case <dsn line written to .env> -> sets D_RC, D_ARGV, D_PW, D_PGDB
  local root; root="$(mktemp -d)"
  printf '%s\n' "$1" > "$root/.env"
  : > "$root/argv"
  psql() { printf '%s\n' "$*" > "$D_ROOT/argv"; printf '%s' "${PGPASSWORD-<unset>}" > "$D_ROOT/pw"; printf '%s' "${PGDATABASE-<unset>}" > "$D_ROOT/pgdb"; echo 'afldb_dev owner'; }
  D_ROOT="$root"
  (cd "$root" && PGDATABASE=afldb_prod PGSERVICE=prod AFLDB_PF_DSN_NAME=AFLDB_OWNER_DATABASE_URL afldb_pf_psql 'SELECT current_database(), current_user' >/dev/null); D_RC=$?
  D_ARGV="$(cat "$root/argv")"; D_PW="$(cat "$root/pw" 2>/dev/null || true)"; D_PGDB="$(cat "$root/pgdb" 2>/dev/null || true)"
  unset -f psql; rm -rf -- "$root"
}
test_r339d_userinfo_password_moves_to_environment() {
  d_case 'AFLDB_OWNER_DATABASE_URL=postgres://owner:fake%40pw%2Fx@h:5432/afldb_dev?sslmode=require'
  (( D_RC == 0 )) && [[ "$D_ARGV" == *'postgres://owner@h:5432/afldb_dev?sslmode=require'* && "$D_ARGV" != *fake* ]] \
    && [[ "$D_PW" == 'fake@pw/x' && "$D_PGDB" == '<unset>' ]]
}
test_r339d_query_password_moves_to_environment() {
  d_case 'AFLDB_OWNER_DATABASE_URL=postgresql://owner@h/afldb_dev?sslmode=require&pass%77ord=fakepw'
  (( D_RC == 0 )) && [[ "$D_ARGV" == *'postgresql://owner@h/afldb_dev?sslmode=require'* && "$D_ARGV" != *fakepw* && "$D_PW" == fakepw ]]
}
test_r339d_ambiguous_or_unmovable_passwords_refused() {
  local line
  for line in 'AFLDB_OWNER_DATABASE_URL=postgres://owner:fakeA@h/afldb_dev?password=fakeB' \
              'AFLDB_OWNER_DATABASE_URL=postgres://owner:fakeA@h/afldb_dev?pass%77ord=fakeB' \
              'AFLDB_OWNER_DATABASE_URL=postgres://owner@h/afldb_dev?sslpassword=fakeC' \
              'AFLDB_OWNER_DATABASE_URL=host=h dbname=afldb_dev password=fakeD' \
              'AFLDB_OWNER_DATABASE_URL=postgres://owner:fake%4@h/afldb_dev'; do
    d_case "$line"
    (( D_RC == 2 )) && [[ -z "$D_ARGV" ]] || { echo "    not refused: ${line%%:*}..."; return 1; }
  done
}
test_r339d_passwordless_dsn_unchanged() {
  d_case 'AFLDB_OWNER_DATABASE_URL=postgres://owner@h/afldb_dev'
  (( D_RC == 0 )) && [[ "$D_ARGV" == *'postgres://owner@h/afldb_dev '* && "$D_PW" == '<unset>' ]]
}

# R339-B: the only permitted preserved-state change is target main moving to the assessed revision.
test_r339b_expected_state_allows_only_target_main_move() {
  local a b
  a="$(printf 'a%.0s' {1..40})"; b="$(printf 'b%.0s' {1..40})"
  AFLDB_PF_STATE_BEFORE="main=$a stashes=1/x untracked=2/y env=z"
  [[ "$(AFLDB_PF_TARGET_BRANCH_RESOLVED=main AFLDB_PF_TARGET_REV=$b afldb_pf_expected_state)" == "main=$b stashes=1/x untracked=2/y env=z" ]] \
    && [[ "$(AFLDB_PF_TARGET_BRANCH_RESOLVED=dev-v2-main AFLDB_PF_TARGET_REV=$b afldb_pf_expected_state)" == "$AFLDB_PF_STATE_BEFORE" ]] \
    && [[ "$(AFLDB_PF_TARGET_BRANCH_RESOLVED=main AFLDB_PF_TARGET_REV='' afldb_pf_expected_state)" == "$AFLDB_PF_STATE_BEFORE" ]]
}
# Make main the deploy target, behind origin/main, with the stash/untracked/.env state kept.
e2e_make_main_target() {
  (unset -f git; cd "$E2E/work" && git switch -q main && git reset -q --hard origin/main~2 \
    && git branch -q --set-upstream-to=origin/main main)
}
test_e2e_r339b_pinned_main_fast_forward_completes() {
  local rc ok=1 pin
  e2e_setup; e2e_make_main_target; pin="$(e2e_pin)"
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" AFLDB_PF_TARGET_BRANCH=main AFLDB_PF_EXPECTED_BRANCH=main; rc=$?
  if (( rc == 0 )) && [[ "$(e2e_head)" == "$pin" && "$(unset -f git; git -C "$E2E/work" rev-parse refs/heads/main)" == "$pin" ]] \
      && grep -q 'PASS checkout revalidation -- main at .*main fast-forwarded as assessed' "$E2E/out" \
      && grep -q 'PASS preserved state after deploy' "$E2E/out" \
      && [[ "$(unset -f git; git -C "$E2E/work" stash list | wc -l)" == 1 ]]; then ok=0
  else echo "    rc=$rc"; grep -F '[preflight] FAIL' "$E2E/out" | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
test_e2e_r339b_unpinned_main_fast_forward_completes() {
  local rc ok=1 tip
  e2e_setup; e2e_make_main_target; tip="$(unset -f git; git -C "$E2E/seed" rev-parse HEAD)"
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" AFLDB_PF_TARGET_BRANCH=main AFLDB_PF_EXPECTED_BRANCH= AFLDB_PF_EXPECTED_REVISION=; rc=$?
  if (( rc == 0 )) && [[ "$(e2e_head)" == "$tip" ]] && grep -q 'PASS preserved state after deploy' "$E2E/out"; then ok=0
  else echo "    rc=$rc"; grep -F '[preflight] FAIL' "$E2E/out" | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
test_e2e_r339b_non_target_main_still_preserved() {
  # The existing dev-v2-main deploy: main is not the target and must not have moved.
  local rc ok=1 main_before
  e2e_setup; main_before="$(unset -f git; git -C "$E2E/work" rev-parse refs/heads/main)"
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; rc=$?
  (( rc == 0 )) && [[ "$(unset -f git; git -C "$E2E/work" rev-parse refs/heads/main)" == "$main_before" ]] && ok=0
  e2e_teardown; return $ok
}

# R339-A: conflicting migration configuration refuses before checkout; the child is pinned.
test_e2e_r339a_exported_target_blocks() { AFLDB_MIGRATE_TARGET=prod e2e_case 40 'AFLDB_MIGRATE_TARGET is exported'; }
test_e2e_r339a_exported_dsn_blocks() {
  AFLDB_OWNER_DATABASE_URL='postgres://u:fake@h/afldb_other' e2e_case 40 'AFLDB_OWNER_DATABASE_URL is exported in the deploy shell'
}
test_e2e_r339a_custom_dsn_name_blocks() {
  e2e_case 40 'is not what db:migrate --target dev reads' AFLDB_PF_DSN_NAME=AFLDB_CODE_TEST_DATABASE_URL
}
e2e_dotenv_case() { # e2e_dotenv_case <line appended to .env> <expected text>
  local rc ok=1
  e2e_setup; printf '%s\n' "$1" >> "$E2E/work/.env"
  e2e_run "${E2E_GEN:-$SYNC_DEV_GENERATED_DIR/gen-execute.sh}"; rc=$?
  (( rc == 40 )) && grep -qF -- "$2" "$E2E/out" && e2e_untouched && ok=0
  e2e_teardown; return $ok
}
test_e2e_r339a_dotenv_target_blocks() { e2e_dotenv_case 'AFLDB_MIGRATE_TARGET=prod' '.env sets AFLDB_MIGRATE_TARGET'; }
test_e2e_r339a_duplicate_dsn_line_blocks() {
  e2e_dotenv_case 'AFLDB_OWNER_DATABASE_URL=postgres://u:p@h/afldb_other' 'found 2 definition(s)'
}
test_e2e_r339a_migration_child_is_pinned() {
  local rc ok=1
  e2e_setup
  e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; rc=$?
  (( rc == 0 )) && grep -q '^MIGRATE_CHILD args=\[run db:migrate -- --target dev\] exported_target=<unset> exported_owner_dsn=$' "$E2E/calls" \
    && ! grep -q 'MIGRATE_CHILD would write' "$E2E/calls" && grep -q 'PASS migration target is the assessed database' "$E2E/out" \
    && ! grep -q 'fake\|u:p@' "$E2E/out" && ok=0
  e2e_teardown; return $ok
}

# --- AFLDB-ISSUE-346: the migration-only route (-SkipBuild -SkipRestart), the real generated payload ---
m_gen() { printf '%s' "$SYNC_DEV_GENERATED_DIR/gen-migrate-only.sh"; }
m_case() { E2E_GEN="$(m_gen)" e2e_case "$@"; }
# No migration child ran (and the ledger, checkout, build and service are as e2e_setup left them).
m_no_child() { ! grep -q 'MIGRATE_CHILD' "$E2E/calls" 2>/dev/null && e2e_untouched; }
e2e_commit() { # e2e_commit <branch> <file> <content>: commit on <branch> in the seed and publish it to origin
  (unset -f git; set -e; cd "$E2E/seed"
   export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@e.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@e.invalid
   if [[ "$1" != main ]]; then git switch -q -C "$1" main; fi
   printf '%s\n' "$3" > "src/db/migrations/$2"; git add . && git commit -qm "$2"
   git push -q "$E2E/origin.git" "$1"; git switch -q main)
}
e2e_seed_rev() { (unset -f git; git -C "$E2E/seed" rev-parse "$1"); }
test_e2e_346_migrate_only_applies_exactly_the_approved_transition() {
  local rc ok=1 pin ev
  e2e_setup; pin="$(e2e_pin)"
  e2e_run "$(m_gen)"; rc=$?
  ev="$(cat "$E2E"/evidence/*.txt 2>/dev/null)"
  if (( rc == 0 )) && [[ "$(e2e_head)" == "$pin" && "$(wc -l < "$E2E/ledger")" == 3 ]] \
      && [[ "$(sed -n 3p "$E2E/ledger" | cut -d' ' -f1)" == 003_c.sql ]] \
      && [[ "$(grep -c '^MIGRATE_CHILD' "$E2E/calls")" == 1 ]] \
      && grep -q '^MIGRATE_CHILD args=\[run db:migrate -- --target dev\] exported_target=<unset> exported_owner_dsn=$' "$E2E/calls" \
      && ! grep -q '^npm run build' "$E2E/calls" && ! grep -q -- '--property Restart ' "$E2E/calls" \
      && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && [[ "$(cat "$E2E/work/.next/standalone/.next/BUILD_ID")" == OLDBUILD ]] \
      && grep -q 'serving BUILD_ID (not rebuilt): OLDBUILD' "$E2E/out" \
      && grep -q '^INFO planned mutation steps -- checkout install migrate health (migration-only route, AFLDB-ISSUE-346' <<<"$ev" \
      && grep -q '^PASS migration set is one db:migrate accepts -- 3 well-formed' <<<"$ev" \
      && grep -q '^PASS approved migration transition -- 2 -> 3 (pending 003_c.sql)' <<<"$ev" \
      && grep -q '^PASS post-migration parity -- 3/3' <<<"$ev" && grep -q '^PASS preserved state after deploy' <<<"$ev" \
      && ! grep -q 'pre-restart revalidation' <<<"$ev" && grep -q '^RESULT exit=0 ' <<<"$ev" \
      && ! grep -q 'p@h' "$E2E"/evidence/*.txt "$E2E/out"; then ok=0
  else echo "    rc=$rc; blockers and tail:"; { grep -F "[preflight] FAIL" "$E2E/out"; tail -n 3 "$E2E/out"; } | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
test_e2e_346_full_deploy_records_its_steps() {
  local rc ok=1
  e2e_setup; e2e_run "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; rc=$?
  (( rc == 0 )) && grep -q '^INFO planned mutation steps -- checkout install migrate build restart:respawn health$' "$E2E"/evidence/*.txt \
    && grep -q '^SHIM build' "$E2E/calls" && ! kill -0 "$(cat "$E2E/victim")" 2>/dev/null && grep -q 'built BUILD_ID: NEWBUILD' "$E2E/out" && ok=0
  e2e_teardown; return $ok
}
m_refused() { # m_refused <rc> <text> [NAME=value ...]: refused with that status and text, and no child
  local expected_rc="$1" text="$2" rc ok=1
  shift 2
  e2e_setup
  if [[ -n "${E2E_PREP:-}" ]]; then "$E2E_PREP"; fi
  e2e_run "$(m_gen)" "$@"; rc=$?
  if (( rc == expected_rc )) && grep -qF -- "$text" "$E2E/out" && m_no_child \
      && grep -q "^RESULT exit=$expected_rc " "$E2E"/evidence/*.txt; then ok=0
  else echo "    rc=$rc; blockers and tail:"; { grep -F "[preflight] FAIL" "$E2E/out"; tail -n 3 "$E2E/out"; } | sed 's/^/    /'; fi
  e2e_teardown; return $ok
}
test_e2e_346_no_approval_refused() { m_refused 40 'unapproved pending: 003_c.sql' AFLDB_PF_LEDGER_BEFORE= AFLDB_PF_LEDGER_AFTER=; }
test_e2e_346_wrong_before_refused() { m_refused 40 'ledger has 2, approval expects 1 before' AFLDB_PF_LEDGER_BEFORE=1; }
test_e2e_346_wrong_after_refused() { m_refused 40 'target has 3, approval expects 4 after' AFLDB_PF_LEDGER_AFTER=4; }
test_e2e_346_wrong_database_refused() { STUB_DB=afldb_prod m_refused 40 "connected to 'afldb_prod', expected 'afldb_dev'"; }
test_e2e_346_wrong_host_refused() { STUB_HOST=elsewhere m_refused 40 "FAIL expected host -- on 'elsewhere'"; }
test_e2e_346_exported_owner_dsn_refused() {
  AFLDB_OWNER_DATABASE_URL='postgres://u:fake@h/afldb_other' m_refused 40 'AFLDB_OWNER_DATABASE_URL is exported in the deploy shell'
}
test_e2e_346_exported_test_target_refused() {
  AFLDB_MIGRATE_TARGET=test AFLDB_TEST_DATABASE_URL='postgres://u:fake@h/afldb_other_test' m_refused 40 'AFLDB_MIGRATE_TARGET is exported'
}
m_dotenv_prep() { printf '%s\n' "$M_DOTENV_LINE" >> "$E2E/work/.env"; }
test_e2e_346_dotenv_target_refused() { M_DOTENV_LINE='AFLDB_MIGRATE_TARGET=test' E2E_PREP=m_dotenv_prep m_refused 40 '.env sets AFLDB_MIGRATE_TARGET'; }
test_e2e_346_duplicate_dsn_line_refused() {
  M_DOTENV_LINE='AFLDB_OWNER_DATABASE_URL=postgres://u:p@h/afldb_other' E2E_PREP=m_dotenv_prep m_refused 40 'found 2 definition(s)'
}
m_dirty_prep() { echo '# local edit' >> "$E2E/work/.gitignore"; }
test_e2e_346_dirty_tree_refused() { E2E_PREP=m_dirty_prep m_refused 40 'FAIL working tree holds only permitted operational files'; }
test_e2e_346_unpublished_pin_refused() {
  m_refused 40 'is not a commit here after the fetch' AFLDB_PF_EXPECTED_REVISION=0123456789abcdef0123456789abcdef01234567
}
m_drift_prep() { sed -i '1s/ .*$/ 0000000000000000000000000000000000000000000000000000000000000000/' "$E2E/ledger"; }
test_e2e_346_ledger_checksum_drift_refused() { E2E_PREP=m_drift_prep m_refused 40 'applied 001_a.sql checksum differs from the target revision'; }
m_collide_prep() { e2e_commit main 003_x.sql 'create table x();'; }
test_e2e_346_colliding_migration_refused_before_checkout() {
  # The approved counts match (2 -> 4), so only the migration-set check can refuse it before the child.
  E2E_PREP=m_collide_prep m_refused 40 'migration number 003 is claimed by 003_c.sql and 003_x.sql' \
    AFLDB_PF_EXPECTED_REVISION=__TIP__ AFLDB_PF_LEDGER_AFTER=4
}
m_badname_prep() { e2e_commit main '004-d.sql' 'create table d();'; }
test_e2e_346_malformed_name_refused() {
  E2E_PREP=m_badname_prep m_refused 40 '004-d.sql is not named NNN_description.sql' AFLDB_PF_EXPECTED_REVISION=__TIP__ AFLDB_PF_LEDGER_AFTER=4
}
m_missing_base_prep() { e2e_commit main 004_d.sql 'create table d();'; }
test_e2e_346_missing_base_migration_refused() {
  # The pin (one behind the old tip's child) lacks 004_d.sql that origin/main now has: migrate.ts would refuse it.
  E2E_PREP=m_missing_base_prep m_refused 40 'the target is missing 004_d.sql from origin/main'
}
m_branch_local_prep() {
  e2e_commit release 004_d.sql 'create table d();'
  (unset -f git; cd "$E2E/work" && git fetch -q origin && git branch -q --set-upstream-to=origin/release dev-v2-main)
}
test_e2e_346_branch_local_migration_refused() {
  E2E_PREP=m_branch_local_prep m_refused 40 '004_d.sql is branch-local (not on origin/main)' \
    AFLDB_PF_EXPECTED_UPSTREAM=origin/release AFLDB_PF_EXPECTED_REVISION=__RELEASE__ AFLDB_PF_LEDGER_AFTER=4
}
test_e2e_346_running_job_refused() { STUB_RUNNING=afldb-settle-afl-api.service m_refused 40 'afldb-settle-afl-api.service is running'; }
test_e2e_346_missing_preparation_refused() { m_refused 41 'PREP verified database backup' AFLDB_PF_BACKUP_DIR=; }
test_e2e_346_parity_failure_stops_with_44() {
  local rc ok=1
  e2e_setup
  STUB_MIGRATE_BAD=1 e2e_run "$(m_gen)"; rc=$?
  (( rc == 44 )) && grep -q 'FAIL post-migration parity' "$E2E/out" && ! grep -q '^SHIM' "$E2E/calls" \
    && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && grep -q '^RESULT exit=44 ' "$E2E"/evidence/*.txt && ok=0
  e2e_teardown; return $ok
}
test_e2e_346_exported_test_url_alone_cannot_misdirect() {
  # Not a refusal: --target dev never reads AFLDB_TEST_DATABASE_URL, so the child still writes dev only.
  local rc ok=1
  e2e_setup
  AFLDB_TEST_DATABASE_URL='postgres://u:fake@h/afldb_other_test' e2e_run "$(m_gen)"; rc=$?
  (( rc == 0 )) && grep -q '^MIGRATE_CHILD args=\[run db:migrate -- --target dev\] exported_target=<unset> exported_owner_dsn=$' "$E2E/calls" \
    && ! grep -q 'MIGRATE_CHILD would write' "$E2E/calls" && [[ "$(wc -l < "$E2E/ledger")" == 3 ]] && ok=0
  e2e_teardown; return $ok
}
test_346_migration_set_skipped_with_skip_migrate() {
  local out
  out="$(AFLDB_PF_SKIP_MIGRATE=1 AFLDB_PF_TARGET_REV=x AFLDB_PF_EVIDENCE_FILE='' afldb_pf_migration_set)"
  [[ "$out" == '[preflight] INFO migration set is one db:migrate accepts -- not evaluated: -SkipMigrate' ]]
}

# --- AFLDB-ISSUE-392: the release route, the real generated payload against the real deploy/release.mjs ---
# Every case runs the real verify, promote, rollback, status and host-gate against a temporary release root; only `build` is
# modelled (AFLDB_RR_BUILD_SHIM, D-392-8 option B). The unit is the stateful systemctl stub; the service is a fake HTTP server
# whose cwd is the release it runs; curl is real. A failing sudo stub is on PATH in every case.
g_exec() { printf '%s' "$SYNC_DEV_GENERATED_DIR/gen-execute.sh"; }
g_auto() { printf '%s' "$SYNC_DEV_GENERATED_DIR/gen-execute-auto.sh"; }
g_skip() { printf '%s' "$SYNC_DEV_GENERATED_DIR/gen-skipbuild.sh"; }
NOMIG=(AFLDB_PF_LEDGER_BEFORE=3 AFLDB_PF_LEDGER_AFTER=3)
# rr_run <gen> [NAME=value ...]: set up, run the optional E2E_PREP (after e2e_premigrated unless E2E_MIGRATE is set), run.
rr_run() {
  local gen="$1"
  shift
  e2e_setup || { RR_RC=255; return 0; }
  if [[ -z "${E2E_MIGRATE:-}" ]]; then e2e_premigrated; fi
  if [[ -n "${E2E_PREP:-}" ]]; then "$E2E_PREP"; fi
  e2e_current > "$E2E/current-before"
  e2e_run "$gen" "$@"; RR_RC=$?
}
rr_why() { echo "    rc=$RR_RC; FAIL lines and tail:"; { grep -F '[preflight] FAIL' "$E2E/out"; tail -n 8 "$E2E/out"; } | sed 's/^/    /'; }
rr_done() { local ok="$1"; if (( ok != 0 )); then rr_why; fi; e2e_teardown; return "$ok"; }
rr_result() { grep -q "^RESULT exit=$1 " "$E2E"/evidence/*.txt; }
rr_no_promote() { [[ "$(e2e_current)" == "$(e2e_id0)" ]] && ! e2e_events | grep -q '"op":"promote"'; }
knob() { printf '%s\n' "${2:-1}" > "$E2E/svc/$1"; }

# Success, both restart methods (G-11: the failing sudo is tried first under auto).
test_392_deploy_promotes_restarts_and_verifies() {
  local ok=1
  rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 0 )) && e2e_deployed_new && grep -q 'PASS preserved state after deploy' "$E2E/out" && rr_result 0 \
    && ! grep -q '^sudo' "$E2E/calls" && grep -q '^\[deploy\] promoting ' "$E2E/out" && ok=0
  rr_done $ok
}
test_392_auto_falls_back_to_respawn_when_sudo_fails() {
  local ok=1
  rr_run "$(g_auto)" "${NOMIG[@]}"
  (( RR_RC == 0 )) && e2e_deployed_new && grep -q '^sudo -n systemctl restart afldb$' "$E2E/calls" \
    && grep -q 'non-interactive privileged restart unavailable; restarting through the unit Restart= policy' "$E2E/out" && ok=0
  rr_done $ok
}
# 54: a failure after the promote, no migration in the run: rolled back to id0 and verified, with the printed cause.
rr_54() { # rr_54 <cause text> [NAME=value ...]
  local text="$1" ok=1
  shift
  rr_run "$(g_exec)" "${NOMIG[@]}" "$@"
  (( RR_RC == 54 )) && e2e_rolled_back && grep -qF -- "ROLLED BACK (54): cause $text" "$E2E/out" \
    && grep -q 'previous is now the FAILED release' "$E2E/out" && ok=0
  rr_done $ok
}
p_ignore_term() { knob ignore-term; }
test_392_54_mainpid_never_changes() { E2E_PREP=p_ignore_term rr_54 25; }
test_392_54_unit_failed_during_respawn_wait() { STUB_FAIL_ON_RESPAWN=1 rr_54 25; }
p_bad_health() { knob bad health; }
test_392_54_readiness_timeout() { E2E_PREP=p_bad_health rr_54 27; }
p_bad_build() { knob bad wrong-build; }
test_392_54_build_id_mismatch() { E2E_PREP=p_bad_build rr_54 22; }
p_bad_manifest() { knob bad manifest; }
test_392_54_status_fails() { E2E_PREP=p_bad_manifest rr_54 status; }
test_392_54_after_switch_fault_skips_the_restart() {
  local ok=1
  AFLDB_RR_FAULT=after-switch rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 54 )) && e2e_rolled_back && grep -q 'ROLLED BACK (54): cause after-switch' "$E2E/out" \
    && grep -q "already runs $(e2e_id0); no recovery restart" "$E2E/out" && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && ok=0
  rr_done $ok
}
test_392_54_after_restart_fault() { AFLDB_RR_FAULT=after-restart rr_54 after-restart; }
test_392_54_activating_unit_during_recovery() {
  local ok=1
  AFLDB_RR_FAULT=after-restart STUB_AFTER_ROLLBACK=activating rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 54 )) && e2e_rolled_back && grep -q 'the unit is activating' "$E2E/out" && ok=0
  rr_done $ok
}
# G-01/K-02: every hook unset except the build shim (stubs only through PATH, no --host-state): success, and a 54.
test_392_hooks_unset_but_shim_success() {
  local ok=1
  AFLDB_RR_FAULT=after-switch E2E_HOOKS_KEPT=AFLDB_RR_BUILD_SHIM rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 0 )) && e2e_deployed_new && ! grep -q 'TEST FAULT' "$E2E/out" && ok=0
  rr_done $ok
}
test_392_hooks_unset_but_shim_54() { E2E_HOOKS_KEPT=AFLDB_RR_BUILD_SHIM E2E_PREP=p_bad_health rr_54 27; }
# K-02: the payload's unset line unmodified: the shim is unset too, so the real build runs and cannot build the seed (52).
test_392_fully_unhooked_build_is_real_and_fails_52() {
  local ok=1
  E2E_HOOKS_KEPT='' rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 52 )) && ! grep -q '^SHIM' "$E2E/calls" && rr_no_promote && kill -0 "$(cat "$E2E/victim")" 2>/dev/null \
    && { e2e_events | grep -q '"op":"build-start"' || grep -q 'admission:' "$E2E/out"; } && grep -q 'BUILD FAILED (52' "$E2E/out" && ok=0
  rr_done $ok
}
# J-06: the preserved state is checked after the payload; a 54 keeps its code.
test_392_changed_stash_after_success_is_46() {
  local ok=1
  STUB_SHIM_STASH_DROP=1 rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 46 )) && e2e_deployed_new && rr_result 46 && ok=0
  rr_done $ok
}
test_392_changed_stash_after_54_stays_54() {
  local ok=1
  STUB_SHIM_STASH_DROP=1 E2E_PREP=p_bad_health rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 54 )) && e2e_rolled_back && grep -q 'preserved-state check failed after the automatic rollback; exit stays 54' "$E2E/out" && ok=0
  rr_done $ok
}
# 55: not fully rolled back; the state-dependent commands are printed in order.
order_ok() { # order_ok <ERE> ...: each pattern appears, in this order, in the output
  local prev=0 line pat
  for pat in "$@"; do
    line="$(grep -nE -- "$pat" "$E2E/out" | head -n 1 | cut -d: -f1)"
    [[ -n "$line" ]] && (( line > prev )) || return 1
    prev="$line"
  done
}
test_392_55_after_a_migration_no_rollback() {
  local ok=1
  E2E_MIGRATE=1 E2E_PREP=p_bad_health rr_run "$(g_exec)"
  (( RR_RC == 55 )) && [[ "$(e2e_current)" != "$(e2e_id0)" ]] && ! e2e_events | grep -q '"op":"rollback' \
    && grep -q 'PASS post-migration parity' "$E2E/out" && grep -q 'the migration ledger changed in this run' "$E2E/out" \
    && order_ok 'do not restart before the rollback' "rollback --attended --to $(e2e_id0) --ledger-head" \
         '[0-9]\. once current names the release that should serve: MainPID [0-9]+ runs .*releases/.*NEWBUILD.*kill [0-9]+' 'status --expect <the id' \
    && rr_result 55 && ok=0
  rr_done $ok
}
test_392_55_unit_failed_after_the_link_rollback() {
  local ok=1
  AFLDB_RR_FAULT=after-restart STUB_AFTER_ROLLBACK=failed rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 55 )) && [[ "$(e2e_current)" == "$(e2e_id0)" ]] \
    && order_ok 'RECOVERY INCOMPLETE \(55\)' '[0-9]\. owner: sudo systemctl reset-failed afldb && sudo systemctl start afldb' 'status --expect <the id' \
    && ! grep -q 'do not restart before the rollback' "$E2E/out" && ! grep -q 'once current names the release' "$E2E/out" && ok=0
  rr_done $ok
}
test_392_55_crash_loop_during_recovery() {
  local ok=1
  AFLDB_RR_FAULT=after-restart STUB_AFTER_ROLLBACK=crashloop rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 55 )) && grep -q 'the unit is activating' "$E2E/out" && grep -q 'owner: sudo systemctl reset-failed afldb' "$E2E/out" && ok=0
  rr_done $ok
}
test_392_55_promote_partial() {
  local ok=1 pid0
  STUB_PROMOTE_PARTIAL=1 rr_run "$(g_exec)" "${NOMIG[@]}"
  pid0="$(cat "$E2E/victim" 2>/dev/null)"
  (( RR_RC == 55 )) && [[ -d "$E2E/rr/events.log" && "$(e2e_current)" != "$(e2e_id0)" ]] && kill -0 "$pid0" 2>/dev/null \
    && [[ "$(cat "$E2E/svc/pid")" == "$pid0" ]] && grep -q 'cause promote-partial' "$E2E/out" \
    && grep -q '^release: RELEASE READY ' "$E2E/out" && ! grep -q '^release: PROMOTED' "$E2E/out" \
    && order_ok 'do not restart before the rollback' '1\. free disk space' "2\. node deploy/release.mjs rollback --attended --to $(e2e_id0) --root" '3\. node deploy/release.mjs status --expect' \
    && ! grep -q 'once current names the release' "$E2E/out" && ok=0
  rr_done $ok
}
# Other outcomes before any switch.
test_392_build_failure_is_52_nothing_switched() {
  local ok=1
  STUB_BUILD_FAIL=1 rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 52 )) && rr_no_promote && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && grep -q 'BUILD FAILED (52' "$E2E/out" && rr_result 52 && ok=0
  rr_done $ok
}
test_392_promote_refused_is_53() {
  local ok=1
  STUB_APT_AFTER_BUILD=1 rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 53 )) && rr_no_promote && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && grep -q 'PROMOTE REFUSED (53)' "$E2E/out" \
    && grep -q 'apt is running now' "$E2E/out" && ok=0
  rr_done $ok
}
test_392_service_not_on_current_is_57() {
  local ok=1
  STUB_CI_STOP=1 rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 57 )) && rr_no_promote && ! grep -q '^SHIM' "$E2E/calls" && grep -q 'REFUSED (57)' "$E2E/out" && ok=0
  rr_done $ok
}
# -SkipBuild with a restart: restarts current, never builds, promotes or rolls back.
rr_skip() { # rr_skip <rc> <text> [NAME=value ...]
  local want="$1" text="$2" ok=1
  shift 2
  rr_run "$(g_skip)" "${NOMIG[@]}" "$@"
  (( RR_RC == want )) && grep -qF -- "$text" "$E2E/out" && rr_no_promote && ! e2e_events | grep -q '"op":"rollback' \
    && ! grep -q '^SHIM' "$E2E/calls" && rr_result "$want" && ok=0
  rr_done $ok
}
test_392_skipbuild_restart_success() {
  local ok=1
  rr_run "$(g_skip)" "${NOMIG[@]}"
  (( RR_RC == 0 )) && rr_no_promote && ! kill -0 "$(cat "$E2E/victim")" 2>/dev/null \
    && grep -q "^release: STATUS PASS $(e2e_id0)\$" "$E2E/out" && grep -q "serving BUILD_ID (not rebuilt): OLDBUILD" "$E2E/out" && ok=0
  rr_done $ok
}
test_392_skipbuild_mainpid_never_changes_is_25() { E2E_PREP=p_ignore_term rr_skip 25 'systemd did not respawn the service'; }
p_bad_all_health() { knob bad-all health; }
test_392_skipbuild_readiness_timeout_is_27() { E2E_PREP=p_bad_all_health rr_skip 27 'did not become ready'; }
test_392_skipbuild_empty_invocation_is_25() { STUB_EMPTY_INVOCATION=1 rr_skip 25 'has no InvocationID'; }
test_392_skipbuild_late_job_is_45_no_kill() {
  local ok=1
  STUB_LATE_JOB=1 rr_run "$(g_skip)" "${NOMIG[@]}"
  (( RR_RC == 45 )) && kill -0 "$(cat "$E2E/victim")" 2>/dev/null && ! grep -q -- '--property Restart ' "$E2E/calls" && rr_result 45 && ok=0
  rr_done $ok
}
p_bad_all_manifest() { knob bad-all manifest; }
test_392_skipbuild_status_failure_is_58() { E2E_PREP=p_bad_all_manifest rr_skip 58 'post-restart status failed (no build; nothing to roll back)'; }
test_392_pid_guard_refuses_outside_releases() {
  local ok=1
  STUB_CI_ELSEWHERE=1 rr_run "$(g_skip)" "${NOMIG[@]}"
  (( RR_RC == 25 )) && grep -q 'not under .*releases; not signalled' "$E2E/out" && kill -0 "$(cat "$E2E/svc/pid")" 2>/dev/null && ok=0
  rr_done $ok
}
# Gate cases: each refuses (40) before any change.
rr_gate() { # rr_gate <FAIL text> [NAME=value ...] (E2E_GEN optional)
  local text="$1" ok=1
  shift
  rr_run "${E2E_GEN:-$(g_exec)}" "${NOMIG[@]}" "$@"
  (( RR_RC == 40 )) && grep -F '[preflight] FAIL' "$E2E/out" | grep -qF -- "$text" && e2e_untouched_but_ledger && rr_result 40 && ok=0
  rr_done $ok
}
e2e_untouched_but_ledger() { # e2e_untouched with the premigrated ledger (3 rows); current as the preparation left it
  [[ "$(e2e_head)" == "$(cat "$E2E/start")" ]] && ! grep -q '^npm ci\|^npm run\|^SHIM' "$E2E/calls" && [[ "$(e2e_current)" == "$(cat "$E2E/current-before")" ]]
}
p_no_mainpid() { touch "$E2E/svc/sticky"; kill -9 "$(cat "$E2E/svc/pid")"; sleep 0.2; }
test_392_gate_no_mainpid() {
  local ok=1
  E2E_PREP=p_no_mainpid rr_run "$(g_exec)" "${NOMIG[@]}"
  (( RR_RC == 40 )) && grep -q 'FAIL release route state -- no MainPID: owner restart required' "$E2E/out" \
    && ! grep 'release route state' "$E2E/out" | grep -q sudo && ok=0
  rr_done $ok
}
p_other_current() {
  local other="$(e2e_id0)"; other="${other%-OLDBUILD}-OTHERBUILD"
  cp -a "$E2E/rr/releases/$(e2e_id0)" "$E2E/rr/releases/$other"
  ln -sfn "releases/$other" "$E2E/rr/current"
}
test_392_gate_restart_pending() { E2E_PREP=p_other_current rr_gate 'restart pending: MainPID'; }
p_elsewhere() {
  kill -9 "$(cat "$E2E/svc/pid")"; sleep 0.2; mkdir -p "$E2E/elsewhere"; cp "$E2E/rr/current/release.json" "$E2E/elsewhere/"
  (cd "$E2E/elsewhere" && { ( exec "$(cat "$E2E/node")" "$E2E/svc.js" "$(cat "$E2E/svc/port")" "$E2E/svc" </dev/null >>"$E2E/svc/log" 2>&1 ) & echo $! > "$E2E/svc/pid"; })
  sleep 0.5
}
test_392_gate_not_on_route() { E2E_PREP=p_elsewhere rr_gate 'DEV is not on the release route'; }
p_adopt_only() { sed -i '/"op":"status-pass"/d' "$E2E/rr/events.log"; }
test_392_gate_adopt_without_status_pass() { E2E_PREP=p_adopt_only rr_gate 'current was never verified'; }
p_promote_unverified() { printf '{"ts":"x","op":"promote","id":"%s"}\n' "$(e2e_id0)" >> "$E2E/rr/events.log"; }
test_392_gate_promote_without_status_pass() { E2E_PREP=p_promote_unverified rr_gate 'current was never verified'; }
p_no_opening() { sed -i '/"op":"adopt"/d' "$E2E/rr/events.log"; }
test_392_gate_no_opening_event() { E2E_PREP=p_no_opening rr_gate 'no promote/rollback/adopt event names'; }
p_rollback_start_only() { p_other_current; printf '{"ts":"x","op":"rollback-start","id":"%s"}\n' "$(readlink "$E2E/rr/current" | sed 's#releases/##')" >> "$E2E/rr/events.log"; }
test_392_gate_rollback_start_is_not_an_opening() { E2E_PREP=p_rollback_start_only rr_gate 'no promote/rollback/adopt event names'; }
p_env_line() { printf '%s\n' "$RR_ENV_LINE" >> "$E2E/work/.env"; }
test_392_gate_env_forbidden_names() {
  local line rc=0
  for line in 'AFLDB_SITE_DESIGN=' 'AFLDB_SITE_DESIGN=stats-desk' 'AFLDB_SITE_DESIGN_ALLOW_UNREADY=' 'NEXT_FONT_GOOGLE_MOCKED_RESPONSES='; do
    RR_ENV_LINE="$line" E2E_PREP=p_env_line rr_gate "${line%%=*}" || { echo "    .env line: $line"; rc=1; }
  done
  return $rc
}
p_trace_off() { sed -i 's/^AFLDB_TRACE_REQUESTS=on$/AFLDB_TRACE_REQUESTS=off/' "$E2E/work/.env"; }
test_392_gate_tracing_off_in_a_building_run() { E2E_PREP=p_trace_off rr_gate 'AFLDB_TRACE_REQUESTS (must be on)'; }
seed_commit() { # seed_commit <message> <command>: a commit on main in the seed, published to origin
  (unset -f git; set -e; cd "$E2E/seed"
   export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@e.invalid GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@e.invalid
   eval "$2"; git add -A . && git commit -qm "$1" && git push -q "$E2E/origin.git" main)
}
p_api_2() { seed_commit api2 "sed -i 's/^AFLDB_RR_API=1\$/AFLDB_RR_API=2/' deploy/sync-dev-release.sh"; }
test_392_gate_api_marker_mismatch() { E2E_PREP=p_api_2 rr_gate 'this payload expects AFLDB_RR_API=1' AFLDB_PF_EXPECTED_REVISION=__TIP__; }
p_marker_tracked() { seed_commit marker ': > .afldb-release-route'; }
test_392_gate_tripwire_tracked_at_the_pin() { E2E_PREP=p_marker_tracked rr_gate 'the pinned commit tracks .afldb-release-route' AFLDB_PF_EXPECTED_REVISION=__TIP__; }
p_edit_release_script() { echo '# local edit' >> "$E2E/work/deploy/sync-dev-release.sh"; }
test_392_gate_dirty_release_script_refused_even_when_allowed() {
  E2E_PREP=p_edit_release_script rr_gate 'tracked edits to deploy/release.mjs' AFLDB_PF_ALLOW_DIRTY=1
}
p_edit_release_tool() { echo 'import("node:fs").then((f) => f.writeFileSync(`${process.env.E2E}/edited-tool-ran`, ""));' >> "$E2E/work/deploy/release.mjs"; }
test_392_gate_edited_release_tool_never_runs() {
  local ok=1
  E2E_PREP=p_edit_release_tool rr_run "$(g_exec)" "${NOMIG[@]}" AFLDB_PF_ALLOW_DIRTY=1
  (( RR_RC == 40 )) && grep -q 'FAIL release-route files unmodified in the checkout' "$E2E/out" && [[ ! -e "$E2E/edited-tool-ran" ]] && ok=0
  rr_done $ok
}
p_marker_absent() { rm -f "$E2E/work/.afldb-release-route"; }
test_392_gate_tripwire_absent_on_the_route() { E2E_PREP=p_marker_absent rr_gate '.afldb-release-route is absent while MainPID runs under'; }
p_marker_ignored() { echo '.afldb-release-route' >> "$E2E/work/.git/info/exclude"; }
test_392_gate_tripwire_ignored() { E2E_PREP=p_marker_ignored rr_gate 'git check-ignore exit 0'; }
test_392_migration_only_is_exempt_from_the_route() {
  local ok=1
  # The service runs outside the release root (every route check would FAIL), yet the migration-only run proceeds.
  E2E_PREP=p_elsewhere rr_run "$(m_gen)" AFLDB_PF_LEDGER_BEFORE=3 AFLDB_PF_LEDGER_AFTER=3
  (( RR_RC == 0 )) && grep -q 'INFO release route -- not evaluated: migration-only run' "$E2E/out" \
    && ! grep -q 'release host gate\|current release verifies\|release route state' "$E2E/out" && ok=0
  rr_done $ok
}
# H-05: with TMPDIR a symlinked directory the run still prints every verdict, or fails; it never passes silently.
test_392_symlinked_tmpdir_never_passes_silently() {
  local ok=1 real="" link=""
  real="$(mktemp -d)"; link="$real.link"; ln -s "$real" "$link"
  TMPDIR="$link" rr_run "$(g_exec)" "${NOMIG[@]}"
  if (( RR_RC != 0 )); then ok=0
  elif grep -q 'PASS current release verifies -- release: VERIFY PASS' "$E2E/out" && grep -q 'PASS release host gate -- release: HOST GATE PASS' "$E2E/out" \
      && grep -q '^release: VERIFY PASS ' "$E2E/out" && e2e_deployed_new; then ok=0; fi
  # Teardown first: it reads $E2E/sdpid, which lives under the link.
  local rc=0; rr_done $ok || rc=$?
  rm -rf -- "$real" "$link"
  return "$rc"
}

# R339-C: the real transport command (deploy/sync-dev-transport.sh), executed by a POSIX shell.
C_DIR=''
c_payload() { printf '%s' "$1" | gzip -c | base64 -w0; }
c_run() { # c_run <payload> [PATH] -> C_RC; runs under sh with TMPDIR inside C_DIR
  local template cmd path="${2:-$PATH}"
  template="$(tr -d '\r' < "$ROOT/deploy/sync-dev-transport.sh")"
  cmd="${template//__AFLDB_PAYLOAD__/$1}"
  (cd "$C_DIR/cwd" && TMPDIR="$C_DIR/tmp" MARK="$C_DIR/mark" PATH="$path" sh -c "$cmd" > "$C_DIR/out" 2>&1); C_RC=$?
}
c_setup() { C_DIR="$(mktemp -d)"; mkdir -p "$C_DIR/cwd" "$C_DIR/tmp"; }
c_clean() { [[ -z "$(ls -A "$C_DIR/tmp")" ]]; }
test_r339c_complete_payload_runs_and_propagates_status() {
  local ok=1
  c_setup
  c_run "$(c_payload 'set -e; echo GATE_RAN > "$MARK"; exit 40')"
  (( C_RC == 40 )) && [[ "$(cat "$C_DIR/mark" 2>/dev/null)" == GATE_RAN ]] && c_clean && ok=0
  rm -rf -- "$C_DIR"; return $ok
}
c_refused() { # c_refused <payload> [PATH]
  c_setup; c_run "$@"
  local ok=1
  (( C_RC == 47 )) && [[ ! -e "$C_DIR/mark" ]] && grep -q 'could not be decoded completely' "$C_DIR/out" && c_clean && ok=0
  rm -rf -- "$C_DIR"; return $ok
}
test_r339c_invalid_base64_refused() { c_refused '!!!not-base64!!!'; }
test_r339c_corrupt_gzip_refused() { c_refused "$(printf 'not gzip at all' | base64 -w0)"; }
test_r339c_truncated_payload_never_runs_partial_input() {
  # The marker command comes FIRST, followed by padding, so a truncated stream would contain it.
  local full pad
  pad="$(head -c 20000 /dev/urandom | base64 -w0)"
  full="$(c_payload "echo PARTIAL > \"\$MARK\"; : '$pad'")"
  c_refused "${full:0:$(( ${#full} / 2 / 4 * 4 ))}"
}
test_r339c_missing_decoder_refused() {
  local bin tool found; bin="$(mktemp -d)"
  # `builtin`: test_diagnostics_are_bounded leaves a global command() stub that returns 1, which
  # made every lookup fail and left a PATH with no sh at all. Setup now fails loudly instead.
  for tool in sh bash mktemp gunzip gzip rm ls cat; do
    found="$(builtin command -v "$tool")" && [[ "$found" == /* ]] \
      || { echo "missing-decoder setup: cannot link $tool" >&2; rm -rf -- "$bin"; return 1; }
    ln -s "$found" "$bin/$tool"
  done
  [[ ! -e "$bin/base64" ]] || { rm -rf -- "$bin"; return 1; }
  c_refused "$(c_payload 'echo GATE_RAN > "$MARK"')" "$bin"; local rc=$?
  rm -rf -- "$bin"; return $rc
}
test_r339c_transport_holds_no_double_quote() {
  ! grep -q '"' "$ROOT/deploy/sync-dev-transport.sh" && ! grep -q 'bash -s' "$ROOT/deploy/sync-dev-transport.sh"
}

run_test 'R339-D: userinfo password leaves argv for PGPASSWORD (percent-decoded); routing env removed' test_r339d_userinfo_password_moves_to_environment
run_test 'R339-D: query password (encoded keyword) leaves argv' test_r339d_query_password_moves_to_environment
run_test 'R339-D: dual/ssl/key-value/malformed passwords are refused before psql' test_r339d_ambiguous_or_unmovable_passwords_refused
run_test 'R339-D: password-free DSN is passed unchanged' test_r339d_passwordless_dsn_unchanged
run_test 'R339-B: expected state permits only the target-main move' test_r339b_expected_state_allows_only_target_main_move
run_test 'R339-C: complete payload runs and its status propagates' test_r339c_complete_payload_runs_and_propagates_status
run_test 'R339-C: invalid base64 refuses (47) with nothing run' test_r339c_invalid_base64_refused
run_test 'R339-C: corrupt gzip refuses (47) with nothing run' test_r339c_corrupt_gzip_refused
run_test 'R339-C: truncated payload refuses (47) without running partial input' test_r339c_truncated_payload_never_runs_partial_input
run_test 'R339-C: missing decoder refuses (47) with nothing run' test_r339c_missing_decoder_refused
run_test 'R339-C: transport template has no double quote and no bash -s' test_r339c_transport_holds_no_double_quote
run_test 'gate: branch namespace collision dev vs dev/v2-main' test_gate_branch_collision_dev_vs_dev_slash
run_test 'gate: ledger accepts CRLF checksum, refuses drift and reordering' test_gate_ledger_accepts_crlf_checksum_and_refuses_drift
run_test 'gate: .env presence by name never prints values' test_gate_env_presence_never_prints_values
run_test 'gate: approval window missing/expired/too long/future/open' test_gate_window_states
run_test 'gate 346: migration-set check is not evaluated under -SkipMigrate' test_346_migration_set_skipped_with_skip_migrate
# AFLDB-ISSUE-388 (PR #41 re-review): sync-dev.ps1 drops the helper's comment-only lines from the payload. The copy it ships
# (between the ERR trap and the gate inputs) must hold no comment line and define exactly the functions and variables of
# deploy/sync-dev-remote.sh (declare -f prints bodies without comments, so any dropped command line would differ).
helper_defs() { env -i PATH="$PATH" bash --norc --noprofile -c '. "$1"; declare -f; declare -p | grep "^declare -[-a-zA-Z]* AFLDB_PF_"' _ "$1"; }
test_e2e_payload_helper_matches_file() {
  local shipped ok=1
  shipped="$(mktemp)"
  sed -n '3,/^unset AFLDB_PF_NOW AFLDB_PF_MEMINFO$/p' "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" | sed '$d' > "$shipped"
  if ! grep -q '^[[:space:]]*#' "$shipped" && (( $(grep -c '^afldb_[a-z_0-9]*() {$' "$shipped") > 20 )) \
      && diff <(helper_defs "$ROOT/deploy/sync-dev-remote.sh") <(helper_defs "$shipped") > /dev/null; then ok=0
  else echo "    the shipped helper differs from deploy/sync-dev-remote.sh"; fi
  rm -f "$shipped"; return $ok
}
if [[ -n "${SYNC_DEV_GENERATED_DIR:-}" && -f "$SYNC_DEV_GENERATED_DIR/gen-execute.sh" && -f "$SYNC_DEV_GENERATED_DIR/gen-assess.sh" ]]; then
  run_test 'e2e 388: shipped helper drops only comment lines (same functions and variables)' test_e2e_payload_helper_matches_file
  run_test 'e2e: READY pin behind tip deploys, migrates exactly, preserves main/stash' test_e2e_ready_pin_deploys_and_preserves
  run_test 'e2e: wrong host blocks before any change' test_e2e_wrong_host_blocks
  run_test 'e2e: branch namespace collision blocks before any change' test_e2e_branch_collision_blocks
  run_test 'e2e: unapproved pending migration blocks' test_e2e_unapproved_migration_blocks
  run_test 'e2e: approved transition mismatch blocks' test_e2e_wrong_transition_blocks
  run_test 'e2e: wrong database blocks' test_e2e_wrong_database_blocks
  run_test 'e2e: stale backup (writer ran after it) blocks' test_e2e_stale_backup_blocks
  run_test 'e2e: unpublished/absent pin blocks' test_e2e_unpublished_pin_blocks
  run_test 'e2e: running afldb job blocks' test_e2e_running_job_blocks
  run_test 'e2e: missing preparation (41) stops execute' test_e2e_missing_preparation_stops_execute
  run_test 'e2e: post-migration parity failure stops before build/restart' test_e2e_parity_failure_stops_before_build
  run_test 'e2e: assessment reports every blocker and changes nothing' test_e2e_assessment_reports_all_and_changes_nothing
  run_test 'e2e: exit status survives a tee logging pipeline' test_e2e_exit_status_survives_a_logging_pipeline
  run_test 'e2e R339-B: pinned main fast-forward completes, stash preserved' test_e2e_r339b_pinned_main_fast_forward_completes
  run_test 'e2e R339-B: unpinned main fast-forward completes' test_e2e_r339b_unpinned_main_fast_forward_completes
  run_test 'e2e R339-B: non-target main is still preserved exactly' test_e2e_r339b_non_target_main_still_preserved
  run_test 'e2e R339-A: exported AFLDB_MIGRATE_TARGET blocks before checkout' test_e2e_r339a_exported_target_blocks
  run_test 'e2e R339-A: exported owner DSN blocks before checkout' test_e2e_r339a_exported_dsn_blocks
  run_test 'e2e R339-A: custom -DsnName without -SkipMigrate blocks' test_e2e_r339a_custom_dsn_name_blocks
  run_test 'e2e R339-A: .env migration target other than dev blocks' test_e2e_r339a_dotenv_target_blocks
  run_test 'e2e R339-A: duplicate .env DSN line blocks' test_e2e_r339a_duplicate_dsn_line_blocks
  run_test 'e2e R339-A: migration child is pinned to --target dev with no exported target/DSN' test_e2e_r339a_migration_child_is_pinned
  run_test 'e2e 346: a full deploy records its planned steps (build and restart unchanged)' test_e2e_346_full_deploy_records_its_steps
  run_test 'e2e 388: the site design gate follows install and migration and precedes the build, writing nothing' test_e2e_388_gate_follows_install_and_migration_and_precedes_build
  run_test 'e2e 388: a different serving design is refused (48) before the build without -AcceptSiteDesign' test_e2e_388_difference_refused_without_accept
  run_test 'e2e 388: -AcceptSiteDesign must name the RESOLVED design' test_e2e_388_accept_must_name_the_resolved_design
  run_test 'e2e 388: env-unready is refused (48) even when accepted' test_e2e_388_env_unready_refused_even_when_accepted
  run_test 'e2e 388: an unreachable serving design is refused (48) without -AcceptSiteDesign' test_e2e_388_unreachable_serving_refused_without_accept
  run_test 'e2e 388: an ambiguous serving design is refused (48) without -AcceptSiteDesign' test_e2e_388_ambiguous_serving_refused_without_accept
  run_test 'e2e 388: a resolver refusal stops before the build (48)' test_e2e_388_resolver_refusal_stops_before_build
  run_test 'e2e 388: an accepted change without -SiteDesignPlayer is refused (48) before the build' test_e2e_388_accepted_change_needs_the_player_for_the_check
  run_test 'e2e 388/392: an unreachable serving design with -AcceptSiteDesign proceeds; a failed post-restart check (49) rolls back (54)' test_e2e_388_unreachable_serving_with_accept_proceeds_to_the_check
  run_test 'e2e 388: the build is pinned to the gated design and its record names it' test_e2e_388_build_is_pinned_to_the_gated_design
  run_test 'e2e 388: a pinned resolution of another design is refused (50) before the build, the tree untouched' test_e2e_388_pinned_resolution_of_another_design_refused_before_build
  run_test 'e2e 388: a pinned env-unready resolution is refused (50) before the build, the tree untouched' test_e2e_388_pinned_resolution_env_unready_refused_before_build
  run_test 'e2e 388: a pinned resolver refusal is refused (50) before the build, the tree untouched' test_e2e_388_pinned_resolver_refusal_refused_before_build
  run_test 'e2e 388/392: a candidate baking another design is not promoted (51); DEV keeps serving id0' test_e2e_388_build_baking_another_design_stops_before_restart
  run_test 'e2e 392: a candidate failing verify is not promoted (51)' test_e2e_392_candidate_failing_verify_is_not_promoted
  if [[ -f "$SYNC_DEV_GENERATED_DIR/gen-execute-auto.sh" && -f "$SYNC_DEV_GENERATED_DIR/gen-skipbuild.sh" && -f "$SYNC_DEV_GENERATED_DIR/gen-migrate-only.sh" ]]; then
    run_test 'e2e 392: deploy promotes restarts and verifies' test_392_deploy_promotes_restarts_and_verifies
    run_test 'e2e 392: auto falls back to respawn when sudo fails' test_392_auto_falls_back_to_respawn_when_sudo_fails
    run_test 'e2e 392: 54 mainpid never changes' test_392_54_mainpid_never_changes
    run_test 'e2e 392: 54 unit failed during respawn wait' test_392_54_unit_failed_during_respawn_wait
    run_test 'e2e 392: 54 readiness timeout' test_392_54_readiness_timeout
    run_test 'e2e 392: 54 build id mismatch' test_392_54_build_id_mismatch
    run_test 'e2e 392: 54 status fails' test_392_54_status_fails
    run_test 'e2e 392: 54 after switch fault skips the restart' test_392_54_after_switch_fault_skips_the_restart
    run_test 'e2e 392: 54 after restart fault' test_392_54_after_restart_fault
    run_test 'e2e 392: 54 activating unit during recovery' test_392_54_activating_unit_during_recovery
    run_test 'e2e 392: hooks unset but shim success' test_392_hooks_unset_but_shim_success
    run_test 'e2e 392: hooks unset but shim 54' test_392_hooks_unset_but_shim_54
    run_test 'e2e 392: fully unhooked build is real and fails 52' test_392_fully_unhooked_build_is_real_and_fails_52
    run_test 'e2e 392: changed stash after success is 46' test_392_changed_stash_after_success_is_46
    run_test 'e2e 392: changed stash after 54 stays 54' test_392_changed_stash_after_54_stays_54
    run_test 'e2e 392: 55 after a migration no rollback' test_392_55_after_a_migration_no_rollback
    run_test 'e2e 392: 55 unit failed after the link rollback' test_392_55_unit_failed_after_the_link_rollback
    run_test 'e2e 392: 55 crash loop during recovery' test_392_55_crash_loop_during_recovery
    run_test 'e2e 392: 55 promote partial' test_392_55_promote_partial
    run_test 'e2e 392: build failure is 52 nothing switched' test_392_build_failure_is_52_nothing_switched
    run_test 'e2e 392: promote refused is 53' test_392_promote_refused_is_53
    run_test 'e2e 392: service not on current is 57' test_392_service_not_on_current_is_57
    run_test 'e2e 392: skipbuild restart success' test_392_skipbuild_restart_success
    run_test 'e2e 392: skipbuild mainpid never changes is 25' test_392_skipbuild_mainpid_never_changes_is_25
    run_test 'e2e 392: skipbuild readiness timeout is 27' test_392_skipbuild_readiness_timeout_is_27
    run_test 'e2e 392: skipbuild empty invocation is 25' test_392_skipbuild_empty_invocation_is_25
    run_test 'e2e 392: skipbuild late job is 45 no kill' test_392_skipbuild_late_job_is_45_no_kill
    run_test 'e2e 392: skipbuild status failure is 58' test_392_skipbuild_status_failure_is_58
    run_test 'e2e 392: pid guard refuses outside releases' test_392_pid_guard_refuses_outside_releases
    run_test 'e2e 392: gate no mainpid' test_392_gate_no_mainpid
    run_test 'e2e 392: gate restart pending' test_392_gate_restart_pending
    run_test 'e2e 392: gate not on route' test_392_gate_not_on_route
    run_test 'e2e 392: gate adopt without status pass' test_392_gate_adopt_without_status_pass
    run_test 'e2e 392: gate promote without status pass' test_392_gate_promote_without_status_pass
    run_test 'e2e 392: gate no opening event' test_392_gate_no_opening_event
    run_test 'e2e 392: gate rollback start is not an opening' test_392_gate_rollback_start_is_not_an_opening
    run_test 'e2e 392: gate env forbidden names' test_392_gate_env_forbidden_names
    run_test 'e2e 392: gate tracing off in a building run' test_392_gate_tracing_off_in_a_building_run
    run_test 'e2e 392: gate api marker mismatch' test_392_gate_api_marker_mismatch
    run_test 'e2e 392: gate tripwire tracked at the pin' test_392_gate_tripwire_tracked_at_the_pin
    run_test 'e2e 392: gate dirty release script refused even when allowed' test_392_gate_dirty_release_script_refused_even_when_allowed
    run_test 'e2e 392: gate edited release tool never runs' test_392_gate_edited_release_tool_never_runs
    run_test 'e2e 392: gate tripwire absent on the route' test_392_gate_tripwire_absent_on_the_route
    run_test 'e2e 392: gate tripwire ignored' test_392_gate_tripwire_ignored
    run_test 'e2e 392: migration only is exempt from the route' test_392_migration_only_is_exempt_from_the_route
    run_test 'e2e 392: symlinked tmpdir never passes silently' test_392_symlinked_tmpdir_never_passes_silently
  else
    echo 'NOT RUN: e2e 392 release-route cases (gen-execute-auto.sh, gen-skipbuild.sh or gen-migrate-only.sh missing)'
  fi
  if [[ -f "$SYNC_DEV_GENERATED_DIR/gen-migrate-only.sh" ]]; then
    run_test 'e2e 346: migration-only applies exactly the approved 2->3, no build, no restart, evidence recorded' test_e2e_346_migrate_only_applies_exactly_the_approved_transition
    run_test 'e2e 346: no approval refused (40), no child' test_e2e_346_no_approval_refused
    run_test 'e2e 346: wrong ledger-before refused (40), no child' test_e2e_346_wrong_before_refused
    run_test 'e2e 346: wrong ledger-after refused (40), no child' test_e2e_346_wrong_after_refused
    run_test 'e2e 346: wrong database identity refused (40), no child' test_e2e_346_wrong_database_refused
    run_test 'e2e 346: wrong host refused (40), no child' test_e2e_346_wrong_host_refused
    run_test 'e2e 346: exported owner DSN refused (40), no child' test_e2e_346_exported_owner_dsn_refused
    run_test 'e2e 346: exported AFLDB_MIGRATE_TARGET=test with TEST_URL refused (40), no child' test_e2e_346_exported_test_target_refused
    run_test 'e2e 346: .env migration target refused (40), no child' test_e2e_346_dotenv_target_refused
    run_test 'e2e 346: duplicate .env DSN line refused (40), no child' test_e2e_346_duplicate_dsn_line_refused
    run_test 'e2e 346: dirty tree refused (40), no child' test_e2e_346_dirty_tree_refused
    run_test 'e2e 346: unpublished pin refused (40), no child' test_e2e_346_unpublished_pin_refused
    run_test 'e2e 346: ledger checksum drift refused (40), no child' test_e2e_346_ledger_checksum_drift_refused
    run_test 'e2e 346: colliding migration number refused before checkout (40), no child' test_e2e_346_colliding_migration_refused_before_checkout
    run_test 'e2e 346: malformed migration name refused (40), no child' test_e2e_346_malformed_name_refused
    run_test 'e2e 346: missing base migration refused (40), no child' test_e2e_346_missing_base_migration_refused
    run_test 'e2e 346: branch-local migration refused (40), no child' test_e2e_346_branch_local_migration_refused
    run_test 'e2e 346: running job refused (40), no child' test_e2e_346_running_job_refused
    run_test 'e2e 346: missing preparation refused (41), no child' test_e2e_346_missing_preparation_refused
    run_test 'e2e 346: parity failure stops with 44, no build or restart' test_e2e_346_parity_failure_stops_with_44
    run_test 'e2e 346: exported TEST_URL alone cannot misdirect the child (proceeds, dev only)' test_e2e_346_exported_test_url_alone_cannot_misdirect
  else
    echo 'NOT RUN: e2e 346 migration-only cases (gen-migrate-only.sh missing)'
  fi
else
  echo 'NOT RUN: e2e generated-payload cases (set SYNC_DEV_GENERATED_DIR; see tests/sync-dev-static.test.ps1 -ExportDir)'
fi

echo "$passed passed, $failed failed"
(( failed == 0 ))
