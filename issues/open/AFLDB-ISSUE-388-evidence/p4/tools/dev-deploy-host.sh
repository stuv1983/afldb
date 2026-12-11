#!/usr/bin/env bash
# deploy | ISSUE-388 P4 DEV host driver for post-deploy checks and E8
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P4 DEV deploy and the DEV-cluster E7/E8 runs (owner decisions 2 and 3, 11 Dec 2026: "DEV-only E8", "through merge and
# DEV deploy"), on streamanator as arm. Copied from p3/tools/dev-deploy-host.sh for the ISSUE-392 release route (the service runs
# /home/arm/afldb-releases/current); every P2/P3 fix kept.
# One phase per invocation. Usage: bash dev-deploy-host.sh <W> <phase> [args]
#   ws <sha>           W (only kit/ present, out/ ignored): W/co = clone of the merged revision <sha> + npm ci; NO .env yet
#                      (isolated-pg refuses it). The expected revision is ALWAYS an argument; nothing is hard-coded. A workspace that
#                      holds anything but kit/ (and out/) is refused: a fresh path every time.
#   dump               verified-backup step 1 (read-only pg_dump as afldb_backup), W/backup-<UTC>
#   pg-up <port> / verify <port> / pg-down <port>   isolated cluster in W/pg and verified-backup step 2; `verify` fails unless the
#                      script printed BACKUP-VERIFIED (output kept in out/backup-verify.txt)
#   envcopy            0600 copy of the live .env into W/co (after the verify; read only on the live side)
#   timers | state [<sha>]   read only: writer timers; live checkout, release link, service, BUILD_ID per worker; with <sha>
#                      also says whether the live checkout HEAD equals it and whether release.json names it
#   sdcheck <player>   site-design-check --expect classic on the four DEV workers (read only); <player> is a cold player slug
#                      (spare, unused by any loopback pass: leo-ryan-8605 or daniel-pratt-3248)
#   body               E7 item 2 on the DEV cluster: no data-ds-page on any anonymous instance, P4 instances included (read-only GETs)
#   census <label>     read-only census of admin 21 (after-reactivation | after-revoke | after-deactivation | other)
#   reset              guarded credential reset of the EXISTING admin 21 (owner-approved for E8; refuses unless enabled)
#   isr | after-window 5.4 items 2-4 with Stats Desk against http://localhost:3100 (the serving release's ISR directory); witnesses
#                      /seasons/1964, /clubs/fitzroy and /brownlow/2003; ISR_COLD='["slug",...]' overrides the default cold player
#                      slugs; after-window repeats /seasons/1964 and /brownlow/2003 (both revalidate = 3600), /clubs/fitzroy is
#                      declared not repeated with its on-disk entry still checked
#   pw-preview | pw-signout   5.5 preview spec 8 tests and the sign-out test with Stats Desk through http://localhost:3100
#   revoke | shred     revoke every admin 21 session; shred the secret files and browser state, prove them absent
#   abort              any failure in an E8 use: revoke, census, shred; then ask the owner to deactivate id 21 (P2 12.6 item 5)
#   search-count | search-delete <n>   tagged nl_search_log rows (afldb-issue388-p4): count; delete exactly n in one verified
#                      transaction on afldb_dev (n may be 0: the recorded before/after proof; database name, tag and count verified)
#   listeners          listeners and browser processes this run could have left
# Secrets come from 0600 files into the environment, never argv; nothing secret is printed. Never sudo, never lxc/wsl.
set -euo pipefail
umask 077
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W="$1"; PHASE="$2"; shift 2
case "$W" in /mnt/ssd/afldb-i388-p4-dev-20261[0-9][0-9][0-9]T[0-9][0-9][0-9][0-9]Z) ;; *) echo "REFUSE: unexpected workspace $W"; exit 4 ;; esac
LIVE=/home/arm/projects/afldb
REL=/home/arm/afldb-releases/current
K="$W/kit"; CO="$W/co"; S="$W/secret"; O="$W/out"
TAG=afldb-issue388-p4
BASE=http://localhost:3100
# 5.4 item 4 on the DEV cluster: cold player slugs never requested on any earlier build or on the loopback runs of this phase
# (instances.json cold list, rows 2025-2036: loopback site-design-check FR lachlan-murphy-8371, SD haydn-bunton-5744, CA darrel-baldock-3311,
# Classic candidate fred-goldsmith-4568; loopback ISR proof jock-cordner-7275, paul-harrison-10297, john-chick-7481; this DEV-cluster ISR
# proof rod-vernon-11192, chris-yarran-2814, kevin-mcmahon-8258; spares leo-ryan-8605, daniel-pratt-3248 for the DEV `sdcheck` argument).
DEFAULT_ISR_COLD='["rod-vernon-11192","chris-yarran-2814","kevin-mcmahon-8258"]'
AT='@'; DOM=example.invalid
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"   # the existing temporary admin, auth_users.id 21 (never created here)
pgenv() { export AFLDB_V2_PG_ROOT="$W/pg" AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT="$1"; }
IR() { (cd "$CO" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; return "${PIPESTATUS[0]}"; }
envval() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const t=l.trim();if(!t||t[0]==="#")continue;const i=t.indexOf("=");if(i<0)continue;if(t.slice(0,i).trim()!==process.argv[2])continue;let v=t.slice(i+1).trim();if((v[0]==="\""&&v.endsWith("\""))||(v[0]==="'"'"'"&&v.endsWith("'"'"'")))v=v.slice(1,-1);process.stdout.write(v)}' "$1" "$2"; }
relpath() { readlink -f "$REL"; }
live_build() { tr -d '\r\n' < "$(relpath)/.next/standalone/.next/BUILD_ID"; }
totp_wait() { sleep $(( 30 - $(date +%s) % 30 + 3 )); }  # a fresh TOTP step for each sign-in
ensure_email() { install -d -m 700 "$S"; [ -s "$S/admin.email" ] || printf '%s\n' "$EMAIL" > "$S/admin.email"; }
state_of() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const u=j.user||(j.before&&j.before.user);process.stdout.write(u&&u.id===21?(u.disabled===false?"enabled":"disabled"):"other")}catch{process.stdout.write("unreadable")}})'; }
# Overwrite (when `shred` exists) and remove the secret files, the saved browser state and every trace, video, HAR or state file of
# the signed-in run, then prove them absent. Returns 1 when anything is left.
shred_secrets() {
  if command -v shred > /dev/null; then
    for d in "$S" "$CO/tests/admin-nav/.auth"; do [ -d "$d" ] && find "$d" -type f -exec shred -u -n 1 {} + || true; done
    [ -d "$O" ] && find "$O" -type f \( -name '*.har' -o -name '*.webm' -o -name 'trace*.zip' -o -name 'state.json' -o -name 'admin.*' \) -exec shred -u -n 1 {} + || true
  fi
  rm -rf "$S" "$CO/tests/admin-nav/.auth" "$CO/test-results" "$CO/playwright-report"
  [ -d "$O" ] && find "$O" -type f \( -name '*.har' -o -name '*.webm' -o -name 'trace*.zip' -o -name 'state.json' -o -name 'admin.*' \) -delete || true
  local bad=0 n=0
  [ ! -e "$S" ] && echo "secret dir: absent" || { echo "secret dir: PRESENT"; bad=1; }
  [ ! -e "$CO/tests/admin-nav/.auth/state.json" ] && echo "browser state: absent" || { echo "browser state: PRESENT"; bad=1; }
  [ ! -e "$CO/test-results" ] && echo "test-results: absent" || { echo "test-results: PRESENT"; bad=1; }
  [ -d "$O" ] && n="$(find "$O" -type f \( -name '*.har' -o -name '*.webm' -o -name 'trace*.zip' -o -name 'state.json' -o -name 'admin.*' \) | wc -l)"
  echo "trace, video, HAR, state or admin.* files under out/: $n"; [ "$n" = 0 ] || bad=1
  return "$bad"
}
mkdir -p "$O"
case "$PHASE" in
  ws)
    SHA="${1:?merged sha}"
    [ "$(ls -A "$W" | grep -vx out | tr '\n' ' ')" = "kit " ] || { echo "REFUSE: $W is not a fresh workspace"; exit 4; }  # out/ is made above and ignored
    git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$CO"
    git -C "$CO" -c advice.detachedHead=false checkout --quiet --detach "$SHA"
    test "$(git -C "$CO" rev-parse HEAD)" = "$SHA"; echo "co HEAD $SHA"
    (cd "$CO" && npm ci --include=dev --no-audit --no-fund > "$W/npm-ci.log" 2>&1); echo "npm ci rc=0"
    S336="$CO/docs/v2/evidence/issue336-draft-categories-20261105/dev-preview2-20261106/scripts"
    cp "$S336/dev-backup-verify.sh" "$S336/dump-dev.cjs" "$S336/counts.mjs" "$S336/restore.mjs" "$K/"
    echo "playwright $(node -p 'require(process.argv[1]).version' "$CO/node_modules/@playwright/test/package.json")"
    echo "co/.env present: $(test -e "$CO/.env" && echo yes || echo no)"
    sha256sum "$K"/* ;;
  dump) bash "$K/dev-backup-verify.sh" dump "$W/backup-$(date -u +%Y%m%dT%H%M%SZ)" ;;
  pg-up)
    pgenv "${1:?port}"
    if [ -n "$(ss -ltnH "sport = :$1")" ]; then echo "REFUSE: port $1 in use"; exit 4; fi
    test ! -e "$CO/.env" || { echo "REFUSE: co/.env present (isolated-pg refuses a checkout holding .env)"; exit 4; }
    install -d -m 700 "$W/pg"
    IR init; IR start; IR roles > "$O/pg-roles.txt"; echo "roles rc=$?"; IR status || true ;;
  verify) # the verified-backup step 2 must END with BACKUP-VERIFIED (plan 9 item 1); a missing line is a failure, whatever the exit code
    pgenv "${1:?port}"
    test ! -e "$CO/.env" || { echo "REFUSE: co/.env present"; exit 4; }
    set -- "$W"/backup-*; [ "$#" = 1 ] && [ -e "$1" ] || { echo "REFUSE: expected exactly one $W/backup-* directory, found $#"; exit 4; }
    set +e
    bash "$K/dev-backup-verify.sh" verify "$1" "$CO" 2>&1 | grep -viE 'postgres(ql)?://|password=' | tee "$O/backup-verify.txt"
    rc="${PIPESTATUS[0]}"
    set -e
    [ "$rc" = 0 ] || { echo "FAILED: dev-backup-verify.sh exit $rc"; exit 1; }
    grep -q 'BACKUP-VERIFIED' "$O/backup-verify.txt" || { echo "FAILED: BACKUP-VERIFIED not printed; this backup is NOT verified"; exit 1; }
    echo "BACKUP-VERIFIED read in out/backup-verify.txt" ;;
  pg-down) pgenv "${1:?port}"; IR stop; sleep 1; echo "listeners on $1: $(ss -ltnH "sport = :$1" | wc -l)" ;;
  envcopy)
    test ! -e "$CO/.env"
    install -m 600 "$LIVE/.env" "$CO/.env"
    echo "co/.env mode $(stat -c %a "$CO/.env"); equal to live: $(cmp -s "$LIVE/.env" "$CO/.env" && echo yes || echo no)" ;;
  timers)
    date -u +%FT%TZ
    for u in afldb-settle-afl-api afldb-settle-afltables afldb-email-intake afldb-settle-afl-api-brownlow; do
      echo "$u: $(systemctl show -p ActiveState,ExecMainStartTimestamp --value "$u.service" 2>/dev/null | tr '\n' ' ') next: $(systemctl show -p NextElapseUSecRealtime --value "$u.timer" 2>/dev/null)"
    done ;;
  state)
    date -u +%FT%TZ
    echo "checkout $(git -C "$LIVE" rev-parse --abbrev-ref HEAD) $(git -C "$LIVE" rev-parse HEAD)"
    echo "current -> $(relpath); BUILD_ID $(live_build); release.json $(cat "$(relpath)/release.json" 2>/dev/null | tr -d '\n ' || echo none)"
    if [ -n "${1:-}" ]; then
      EXP="$1"
      echo "expected revision $EXP: live checkout HEAD equals it: $([ "$(git -C "$LIVE" rev-parse HEAD)" = "$EXP" ] && echo yes || echo NO); release.json names it: $(grep -q "${EXP:0:12}" "$(relpath)/release.json" 2>/dev/null && echo yes || echo NO)"
    fi
    systemctl show -p MainPID,ActiveState,SubState,ExecMainStartTimestamp afldb | tr '\n' ' '; echo
    echo "health: $(curl -s -m 10 http://127.0.0.1:3100/api/health)"
    for i in 1 2 3 4 5 6 7 8; do curl -s -o /dev/null -m 10 -D - -H 'connection: close' http://127.0.0.1:3100/api/health | grep -iE '^x-afldb-(build|worker):' | tr -d '\r' | tr '\n' ' '; echo; done | sort | uniq -c ;;
  sdcheck)
    (cd "$LIVE" && node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy \
      --player "${1:?player}" --workers 4 --expect-build "$(live_build)" --env-file .env) 2>&1 | tee "$O/site-design-check-classic.txt" ;;
  body) # E7 item 2 on the DEV cluster: the serving release is Classic for an anonymous reader, so no data-ds-page anywhere (every instance, 404s included)
    CO_="$CO" O_="$O" TAG_="$TAG" B_="$BASE" node -e '
      const e = process.env;
      process.stdout.write(JSON.stringify({ candidate: { repo: e.CO_, base: e.B_ }, designs: {}, runTag: e.TAG_, out: `${e.O_}/body-witness`, group: "all" }));' > "$W/body.json"
    node "$K/body-witness.cjs" "$W/body.json" | tee "$O/body-witness.txt" ;;
  census)
    L="${1:-unlabelled}"
    node "$K/admin21-census.cjs" "$CO" ${1:+--expect "$1"} | tee "$O/admin21-census-$L-$(date -u +%H%M%S).json" ;;
  reset) # plan 9 / P2 12.6 item 1 guards: census enabled, the address is id 21 and enabled, no secret file yet
    CENSUS="$(node "$K/admin21-census.cjs" "$CO")" || { echo "REFUSE: census failed; nothing written"; exit 4; }
    [ "$(printf '%s' "$CENSUS" | state_of)" = enabled ] || { echo "REFUSE: id 21 is not enabled; nothing written"; exit 4; }
    ensure_email
    [ ! -e "$S/admin.secret" ] || { echo "REFUSE: $S/admin.secret exists"; exit 4; }
    LOOKUP="$(node "$K/admin-sessions.cjs" "$CO" "$S/admin.email" --expect-id 21)" || { echo "REFUSE: the address is not id 21"; exit 4; }
    [ "$(printf '%s' "$LOOKUP" | state_of)" = enabled ] || { echo "REFUSE: lookup not enabled"; exit 4; }
    node -e 'process.stdout.write(require("crypto").randomBytes(24).toString("base64url"))' > "$S/admin.secret"
    set +e
    (cd "$CO" && AFLDB_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_ADMIN_ROLE=super_admin \
      ./node_modules/.bin/tsx tools/admin/create-admin.ts "$(cat "$S/admin.email")" super_admin > "$S/admin-reset.out" 2>&1 < /dev/null)
    rc=$?
    set -e
    echo "reset $(date -u +%FT%TZ) rc=$rc"
    if [ "$rc" != 0 ]; then rm -f "$S/admin.secret"; echo "FAILED: tool exit $rc"; exit 1; fi
    grep -o 'Secret (to paste) : [A-Z2-7]*' "$S/admin-reset.out" | sed 's/.*: //' > "$S/admin.totp" || true
    [ -s "$S/admin.totp" ] || { rm -f "$S/admin.secret" "$S/admin.totp"; echo "FAILED: no TOTP secret"; exit 1; }
    chmod 600 "$S"/*
    grep -c 'is ready' "$S/admin-reset.out" | sed 's/^/ready lines: /' || true
    node "$K/admin21-census.cjs" "$CO" --expect after-reactivation ;;
  isr|after-window) # 5.4 items 2-4 (isr) or item 3 again after the 3600 s window (/seasons/1964 and /brownlow/2003), Stats Desk, against the DEV cluster
    R_="$(relpath)/.next/standalone"; test -d "$R_/.next/server/app" || { echo "REFUSE: no ISR directory under $R_"; exit 4; }
    CO_="$CO" O_="$O" S_="$S" TAG_="$TAG" B_="$BASE" ISR_="$R_/.next/server/app" COLD_="${ISR_COLD:-$DEFAULT_ISR_COLD}" node -e '
      const e = process.env;
      process.stdout.write(JSON.stringify({
        repo: e.CO_, base: e.B_, isrDir: e.ISR_, out: `${e.O_}/isr`,
        isrRoute: "/seasons/1964", clubPath: "/clubs/fitzroy", witnessRoutes: ["/seasons/1964", "/clubs/fitzroy", "/brownlow/2003"],
        afterWindowRoutes: ["/seasons/1964", "/brownlow/2003"], coldSlugs: JSON.parse(e.COLD_), runTag: e.TAG_, design: "stats-desk",
        admin: { emailFile: `${e.S_}/admin.email`, passwordFile: `${e.S_}/admin.secret`, totpFile: `${e.S_}/admin.totp` },
      }));' > "$W/isr.json"
    totp_wait
    if [ "$PHASE" = isr ]; then node "$K/isr-proof.cjs" "$W/isr.json" | tee "$O/isr-proof.txt"
    else node "$K/isr-proof.cjs" "$W/isr.json" --after-window | tee "$O/isr-after-window.txt"; fi ;;
  pw-preview|pw-signout)
    run_pw() { local ev="$1"; shift
      ( cd "$CO"
        export AFLDB_E2E_BASE_URL="$BASE" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$O/$ev" AFLDB_E2E_RUN_TAG="$TAG"
        export AFLDB_E2E_BUILD_ID="$(live_build)" AFLDB_E2E_AFLDB_ENV="$(envval .env AFLDB_ENV)"
        export AFLDB_E2E_BETA_EPOCH="$(envval .env AFLDB_BETA_EPOCH)"; [ -n "$AFLDB_E2E_BETA_EPOCH" ] || export AFLDB_E2E_BETA_EPOCH=1
        export AFLDB_E2E_SESSION_SECRET="$(envval .env AFLDB_SESSION_SECRET)"
        export AFLDB_E2E_ADMIN_EMAIL="$(cat "$S/admin.email")" AFLDB_E2E_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_E2E_ADMIN_TOTP_SECRET="$(cat "$S/admin.totp")"
        export AFLDB_E2E_PREVIEW_DESIGN=stats-desk
        mkdir -p "$O/$ev"
        ./node_modules/.bin/playwright test -c playwright.admin-nav.config.ts "$@" ); }
    totp_wait
    if [ "$PHASE" = pw-preview ]; then run_pw pw-suite --project=site-design-preview 2>&1 | tee "$O/pw-suite.log"
    else run_pw pw-suite --project=setup 2>&1 | tee "$O/pw-signout.log"
         run_pw pw-suite --project=site-design-signout --no-deps 2>&1 | tee -a "$O/pw-signout.log"; fi ;;
  revoke)
    ensure_email
    node "$K/admin-sessions.cjs" "$CO" "$S/admin.email" --expect-id 21 --revoke | tee "$O/admin-sessions-revoke.json" ;;
  shred) shred_secrets; exit "$?" ;;
  abort) # any failure in an E8 use: revoke, census, shred; then the owner is asked to deactivate (P2 12.6 item 5)
    ensure_email
    node "$K/admin-sessions.cjs" "$CO" "$S/admin.email" --expect-id 21 --revoke | tee "$O/admin-sessions-abort.json" || true
    node "$K/admin21-census.cjs" "$CO" --expect after-revoke | tee "$O/admin21-census-abort-$(date -u +%H%M%S).json" || true
    shred_secrets || echo "ABORT: shred left something behind, see above"
    echo "ABORT DONE: sessions revoked, secrets shredded. ASK THE OWNER TO DEACTIVATE auth_users.id 21 in /admin/admins." ;;
  search-count) node "$K/search-log-count.cjs" "$CO" ${1:+"$1"} | tee "$O/search-count-$(date -u +%H%M%S).json" ;;
  search-delete) node "$K/search-log-cleanup.cjs" "$CO" "$TAG" --delete "${1:?expected count}" | tee "$O/search-log-delete.json" ;;
  listeners)
    ss -ltnpH 2>/dev/null | grep -E "node|postgres|chrom" | awk '{print $4, $6}'
    echo "chromium/playwright processes: $(pgrep -u arm -c -f '[c]hrome-linux|[h]eadless_shell|[p]laywright test' || true)" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
