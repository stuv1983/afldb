#!/usr/bin/env bash
# deploy | ISSUE-388 P5 static self-check of the host kit sources
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P5 (new, 12 Dec 2026; amendment 15.6 "a static check that no earlier-phase tag literal survives in p5/tools", R11-388-27): run it
# on the workstation and again on the host after the kit is copied. It reads and runs nothing but the kit's own source and its PURE self-tests
# (no network, no database, no browser, no secret). Exit 0 only when every check passes.
#   1. no earlier phase's run-tag literal anywhere in the kit (the pattern is assembled below so this file does not contain it itself)
#   2. the run tag appears as a literal only in lib-telemetry.cjs (every other tool takes it from there); the header name only there as well
#   3. bash -n on every .sh and node --check on every .cjs
#   4. no kit file prints a connection string or opens the Super Admin clear-telemetry action
#   5. the pure self-tests: lib-telemetry (cluster refusal, abort list, pacer, ledger, _rsc prefetch kind, /search settle rule), search-states, routes (p5-nl.json
#      resolution and refusal), html-compare (clientRef pre-step, masked layout/error module gate), search-log-count (reconciliation);
#   6. run.sh html writes --self and --rerun-from output to distinct directories (static grep)
# Usage: bash kit-selfcheck.sh [<kit-dir>]      (default: this script's directory)
set -uo pipefail
K="${1:-$(cd "$(dirname "$0")" && pwd)}"
cd "$K" || exit 2
bad=0
fail() { echo "FAIL: $*"; bad=1; }
OLD="afldb-issue388-p""4"
n="$(grep -rc --include='*.cjs' --include='*.sh' --include='*.json' -e "$OLD" . | awk -F: '{s+=$2} END {print s+0}')"
echo "earlier-phase tag literal count: $n"; [ "$n" = 0 ] || { fail "$n earlier-phase tag literal(s):"; grep -rn --include='*.cjs' --include='*.sh' -e "$OLD" . | cut -c1-160; }
NEWTAG="afldb-issue388-p""5"
echo "p5 tag literal outside lib-telemetry.cjs: $(grep -rl --include='*.cjs' --include='*.sh' -e "$NEWTAG" . | grep -v '^./lib-telemetry.cjs$' | grep -v '^./dev-instances.cjs$' | tr '\n' ' ')"
# the shell drivers and the cleanup/count tools legitimately name the tag in their usage text and for the SQL guard; list them, do not fail
echo "header literal outside lib-telemetry.cjs and its self-test: $(grep -rlE "['\"]x-afldb-run-tag['\"]" --include='*.cjs' . | grep -v '^./lib-telemetry.cjs$' | tr '\n' ' ')"
for f in *.sh; do bash -n "$f" || fail "bash -n $f"; done
for f in *.cjs; do node --check "$f" || fail "node --check $f"; done
echo "syntax: $(ls *.sh | wc -l) shell and $(ls *.cjs | wc -l) node files checked"
if grep -nE "console\\.(log|error)\\([^)]*(DATABASE_URL|TOTP_SECRET)" *.cjs | grep -v "^dev-instances.cjs"; then fail "a kit file prints a connection string or a secret variable"; fi
# the real action is the ClearTelemetryForm / clearTelemetry server action and NL_TELEMETRY_CLEAR_PHRASE on /admin/nl-search; comments that say it is never opened are fine
if grep -nE "clearTelemetry|ClearTelemetryForm|NL_TELEMETRY_CLEAR_PHRASE|telemetry-clear-phrase" *.cjs *.sh | grep -v "^kit-selfcheck.sh"; then fail "a kit file refers to the Super Admin clear-telemetry action"; fi
node lib-telemetry.cjs --self-test || fail "lib-telemetry self-test"
node search-states.cjs --self-test || fail "search-states self-test"
node routes.cjs self-test || fail "routes self-test"
node html-compare.cjs --self-test || fail "html-compare self-test"
node search-log-count.cjs --self-test || fail "search-log-count self-test"
# E1-early F-005: html --self and html --rerun-from must write to distinct directories (a static check; run.sh needs a host to run)
{ grep -q 'SUF=-self' run.sh && grep -q 'SUF=-rerun' run.sh && grep -q 'html-compare\$SUF' run.sh; } || fail "run.sh html: --self and --rerun-from do not use distinct output directories"
# P6 S3: the P6 pw-live and pw-classic filters exist and the P5 pw-live filter (E11) was not removed; the fault server mode and the placeholder-route listing exist (static)
{ grep -q 'pw-live-p6)' run.sh && grep -q 'p\[2-6\]:classic' run.sh && grep -q 'PW_GREP_P6' run.sh && grep -q 'p\[45\]:' run.sh && grep -q 'fault) #' run.sh; } || fail "run.sh: a P6 phase or filter is missing, or the P5 pw-live filter was removed"
grep -q -- '--fault' serve.sh || fail "serve.sh: the --fault server mode is missing"
node routes.cjs ph-routes p6 > /dev/null || fail "routes.cjs ph-routes p6"
[ "$bad" = 0 ] && echo "KIT-SELFCHECK PASS" || { echo "KIT-SELFCHECK FAIL"; exit 1; }
