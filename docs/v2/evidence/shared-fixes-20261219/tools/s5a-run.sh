#!/usr/bin/env bash
# deploy | S5a host driver for servers builds checks and compares
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# Shared-fixes run S5a (19 Dec 2026), DEV host driver for one phase per invocation. Loopback ports 3890-3899 only; never :3100, never /search?q=.
# Usage: bash s5a-run.sh <phase> [args]
#   ready <label>                    SITE_DESIGN_READINESS of the workspace: src diff vs base (empty = unchanged), values in the source and in the built server chunks, site-design.build.json
#   serve <label> <port> [--four-workers]   start ONE loopback server (fault-server.cjs; AFLDB_NL_RUN_TAG removed; four-workers runs ALONE)
#   stop <label> <port>              stop it (process group, only if its cwd is inside the workspace)
#   sdcheck <label> <port> <player>  release.mjs site-design-check --expect <design> --workers 4 against the running four-worker server
#   css <label>                      grep the built CSS for the V-03 / Stats Desk tray selectors
#   html [self|cand]                 the ISSUE-388 kit html-compare over group all-nolog (self = base against base: noise), then s5a-equal.cjs
#   styles                           s5a-styles.cjs (base :3891 vs cand :3892)
# Workspaces: base /mnt/ssd/afldb-shared-fixes-base-20261219T103938Z; cand|fr|sd|ca /mnt/ssd/afldb-shared-fixes-<label>-<stamp in out/s5a/stamp.txt>.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
K=/mnt/ssd/afldb-shared-fixes-kit-20261219T103938Z
O="$K/out/s5a"; mkdir -p "$O"
STAMP="$(cat "$O/stamp.txt")"
PH="${1:?phase}"; shift || true
# H6 (20 Dec 2026): a per-label stamp file out/s5a/stamp-<label>.txt overrides stamp.txt (cand and sd were rebuilt at the final head under a new stamp; fr and ca keep the S5a stamp).
ws() { case "$1" in base) echo /mnt/ssd/afldb-shared-fixes-base-20261219T103938Z ;; cand|fr|sd|ca) echo "/mnt/ssd/afldb-shared-fixes-$1-$([ -s "$O/stamp-$1.txt" ] && cat "$O/stamp-$1.txt" || echo "$STAMP")" ;; *) echo "REFUSE label $1" >&2; exit 4 ;; esac; }
declare -A DES=( [cand]=classic [base]=classic [fr]=footy-record [sd]=stats-desk [ca]=club-archive )
case "$PH" in
  ready)
    L="${1:?label}"; W="$(ws "$L")"; B="$(ws base)"
    echo "== $L readiness (design ${DES[$L]})"
    echo "src/lib/site-design-names.ts vs base: $(diff "$B/repo/src/lib/site-design-names.ts" "$W/repo/src/lib/site-design-names.ts" > /dev/null && echo identical || echo DIFFERENT)"
    sed -n '/export const SITE_DESIGN_READINESS/,/^};/p' "$W/repo/src/lib/site-design-names.ts"
    echo "readiness block identical to base: $(diff <(sed -n '/export const SITE_DESIGN_READINESS/,/^};/p' "$B/repo/src/lib/site-design-names.ts") <(sed -n '/export const SITE_DESIGN_READINESS/,/^};/p' "$W/repo/src/lib/site-design-names.ts") > /dev/null && echo yes || echo NO)"
    echo "built server chunks carrying the readiness object (all four true):"
    grep -rlE 'classic:!0,"footy-record":!0,"stats-desk":!0,"club-archive":!0' "$W/repo/.next/server" 2>/dev/null | head -3 | sed 's|.*/\.next/|  .next/|' || true
    echo "  count of server files with the all-true object: $(grep -rlE 'classic:!0,"footy-record":!0,"stats-desk":!0,"club-archive":!0' "$W/repo/.next/server" 2>/dev/null | wc -l); with any false entry: $(grep -rlE 'classic:!0,"footy-record":!(0|1)' "$W/repo/.next/server" 2>/dev/null | xargs -r grep -lE '"(footy-record|stats-desk|club-archive)":!1' 2>/dev/null | wc -l)"
    echo "site-design.build.json: $(cat "$W/repo/site-design.build.json" 2>/dev/null || echo none)"
    echo "BUILD_ID: $(cat "$W/repo/.next/BUILD_ID")  standalone: $(cat "$W/repo/.next/standalone/.next/BUILD_ID")" ;;
  serve)
    L="${1:?label}"; P="${2:?port}"; shift 2
    node "$K/fault-server.cjs" start "$(ws "$L")" "$P" "$@" ;;
  stop)
    L="${1:?label}"; P="${2:?port}"
    node "$K/fault-server.cjs" stop "$(ws "$L")" "$P" ;;
  sdcheck)
    L="${1:?label}"; P="${2:?port}"; PL="${3:?player slug}"; W="$(ws "$L")"
    ( cd "$W/repo"; node deploy/release.mjs site-design-check --url "http://127.0.0.1:$P" --expect "${DES[$L]}" --season 1964 --club fitzroy --player "$PL" --workers 4 \
        --expect-build "$(cat .next/BUILD_ID)" --env-file .env ) 2>&1 | tee "$O/s5a-site-design-check-$L.txt" ;;
  css)
    L="${1:?label}"; W="$(ws "$L")"; C="$W/repo/.next/static/css"
    echo "== $L css files: $(ls "$C"/*.css | wc -l), bytes $(cat "$C"/*.css | wc -c)"
    echo "V-03 selector '.search-form.search-box-form:not(.ds-root .search-form)' (fixed string): $(grep -lF '.search-form.search-box-form:not(.ds-root .search-form)' "$C"/*.css | wc -l) file(s)"
    echo "V-03 loose (.search-box-form followed by :not(): $(grep -lE '\.search-form\.search-box-form:not\(' "$C"/*.css | wc -l) file(s)"
    echo "tray selector ':has(> .ds-sd-tray)' (fixed string): $(grep -lF ':has(> .ds-sd-tray)' "$C"/*.css | wc -l) file(s); loose ':has(>.ds-sd-tray)' / spacing variants: $(grep -lE ':has\(\s*>\s*\.ds-sd-tray\s*\)' "$C"/*.css | wc -l) file(s)"
    grep -ohE '[^{}]{0,80}\.search-form\.search-box-form:not\([^{]{0,60}\{[^}]{0,200}\}' "$C"/*.css | head -4 | cut -c1-400 | sed 's/^/  css> /'
    grep -ohE '[^{}]{0,80}:has\(\s*>\s*\.ds-sd-tray\s*\)[^{]{0,60}\{[^}]{0,200}\}' "$C"/*.css | head -3 | cut -c1-400 | sed 's/^/  css> /' ;;
  html)
    MODE="${1:-cand}"; B="$(ws base)"; C="$(ws cand)"
    for W in "$B" "$C"; do [ -e "$W/p6" ] || ln -s sf "$W/p6"; done   # the kit reads <workspace>/p6/build-record.json
    SUF=""; [ "$MODE" = self ] && SUF="-self"
    D="$O/html-compare$SUF"; rm -rf "$D"
    CFG="$O/html$SUF.json"
    B_="$B" C_="$C" D_="$D" T_="$K/p6kit/baseline/tools" TEL_="$O/telemetry" node -e '
      const e = process.env;
      process.stdout.write(JSON.stringify({ builds: { cand: { repo: `${e.C_}/repo`, base: "http://127.0.0.1:3892" }, base: { repo: `${e.B_}/repo`, base: "http://127.0.0.1:3891" } },
        normaliser: `${e.T_}/normalise-html.cjs`, redactor: `${e.T_}/redact-emails.cjs`, out: e.D_, runTag: "afldb-shared-fixes-20261219", group: "all-nolog",
        telemetryDir: e.TEL_, passId: "s5a-html", planned: 0 }));' > "$CFG"
    rc=0; node "$K/p6kit/p6/tools/html-compare.cjs" "$CFG" ${SUF:+--self} > "$O/s5a-html-compare$SUF.txt" 2>&1 || rc=$?
    echo "html-compare rc=$rc (1 = at least one route differs under the kit's own gate, expected for the candidate)"; tail -2 "$O/s5a-html-compare$SUF.txt" | cut -c1-400
    node "$K/s5a-equal.cjs" "$D" "$O/s5a-equal$SUF.json" "$O/s5a-equal$SUF.txt" ${SUF:+--self} ;;
  styles)
    node "$K/s5a-styles.cjs" "$(ws cand)/repo" http://127.0.0.1:3891 http://127.0.0.1:3892 "$O/s5a-styles" ;;
  vitest) # DB-free: the workspace .env is moved ASIDE for the run (tests/setup.ts re-reads it, which would put AFLDB_TEST_DATABASE_URL back), AFLDB_TEST_DATABASE_URL unset in the child
          # too, then restored. Under the heavy lock. ARG: <label> [<tag> <test files...>]  (no files = the full suite)
    L="${1:?label}"; W="$(ws "$L")"; TAG="${2:-full}"; [ "$#" -ge 2 ] && shift 2 || shift 1
    FILES="$*"
    J="$O/s5a-vitest-$L-$TAG.json"; T="$O/s5a-vitest-$L-$TAG.txt"
    rc=0
    ( cd "$W/repo"; flock /mnt/ssd/afldb-claude-heavy.lock bash -c '
        mv .env .env.s5a-aside; trap "mv .env.s5a-aside .env" EXIT
        echo "vitest start $(date -u +%FT%TZ) .env aside"
        env -u AFLDB_TEST_DATABASE_URL npx vitest run '"$FILES"' --reporter=default --reporter=json --outputFile.json='"$J"'
        r=$?; echo "vitest end $(date -u +%FT%TZ) rc=$r"; exit $r' ) > "$T" 2>&1 || rc=$?
    test -f "$W/repo/.env" && echo ".env restored" || echo "WARNING: .env missing in $W/repo"
    echo "vitest $L $TAG rc=$rc"; grep -E "Test Files|Tests |Duration" "$T" | tail -4 ;;
  lint)
    L="${1:?label}"; W="$(ws "$L")"
    ( cd "$W/repo"; flock /mnt/ssd/afldb-claude-heavy.lock npm run lint:gate ) > "$O/s5a-lint-gate-$L.txt" 2>&1 && rc=0 || rc=$?
    echo "lint:gate $L rc=$rc"; tail -6 "$O/s5a-lint-gate-$L.txt" ;;
  syncdev) # tests/sync-dev-remote.test.sh in a scratch HOME with a minimal environment (it mocks systemctl, curl and sudo; it never touches the DEV service)
    L="${1:?label}"; W="$(ws "$L")"; H="$(mktemp -d /mnt/ssd/afldb-shared-fixes-synchome-XXXXXX)"
    ( cd "$W/repo"; timeout 1500 env -i PATH="$PATH" HOME="$H" LANG=C.UTF-8 bash tests/sync-dev-remote.test.sh ) > "$O/s5a-sync-dev-remote-$L.txt" 2>&1 && rc=0 || rc=$?
    rm -rf "$H"
    echo "sync-dev-remote.test.sh $L rc=$rc"; tail -4 "$O/s5a-sync-dev-remote-$L.txt"; grep -c '^PASS' "$O/s5a-sync-dev-remote-$L.txt" | sed 's/^/PASS lines: /'; grep -E '^(FAIL|NOT RUN)' "$O/s5a-sync-dev-remote-$L.txt" | head -10 ;;
  *) echo "unknown phase $PH"; exit 2 ;;
esac
