#!/usr/bin/env bash
# Cycle 23 Dec 2026 DEV deploy host driver (copy of the 22 Dec r2 kit c1222-dev.sh), on streamanator as arm. Adapted from the ISSUE-404/406 S8 kit
# (docs/v2/evidence/issue-404-406-20261220/dev-deploy/kit/i404-dev.sh): ws, dump, pg-up, verify, pg-down, bkcopy, envcopy, timers, state,
# coldcheck, sdcheck, census, settings, telemetry, listeners and fp kept; the ISSUE-404 data phases (sql, ids, reval, shots) dropped (no data
# change in this deploy); added: ledger, readiness, career (ISSUE-410 DEV check). One phase per invocation: bash c1222-dev.sh <W> <phase> [args]
#   ws <sha> | dump | pg-up <port> | verify <port> | pg-down <port> | bkcopy | envcopy
#   timers | state [<sha>] | ledger | readiness | coldcheck <slug> | sdcheck <slug> | census | settings | telemetry | listeners
#   fp <label>        read-only whole-table md5 fingerprints of afldb_dev
#   career <label>    read-only DB facts + HTTP fetch of each profile on 127.0.0.1:3100 (beta claim), expected vs observed
# Secrets come from .env files into the environment, never argv; nothing secret is printed. Never sudo, never lxc/wsl, never pgrep -af.
set -euo pipefail
umask 077
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W="$1"; PHASE="$2"; shift 2
case "$W" in /mnt/ssd/afldb-c1223-devdeploy-2026122[23]T[0-9][0-9][0-9][0-9]Z) ;; *) echo "REFUSE: unexpected workspace $W"; exit 4 ;; esac
LIVE=/home/arm/projects/afldb
REL=/home/arm/afldb-releases/current
K="$W/kit"; CO="$W/co"; O="$W/out"
PGB=/usr/lib/postgresql/16/bin
pgenv() { export AFLDB_V2_PG_ROOT="$W/pg" AFLDB_V2_PG_BIN=$PGB AFLDB_V2_PG_PORT="$1"; }
IR() { (cd "$CO" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; return "${PIPESTATUS[0]}"; }
relpath() { readlink -f "$REL"; }
live_build() { tr -d '\r\n' < "$(relpath)/.next/standalone/.next/BUILD_ID"; }
# afldb_owner credentials of afldb_dev from the workspace .env (a 0600 copy of the live one), exported as PG* for this process only.
pgown() {
  test -s "$CO/.env" || { echo "REFUSE: run envcopy first"; exit 4; }
  eval "$(node -e '
    const fs=require("fs"); const t=fs.readFileSync(process.argv[1],"utf8");
    const m=t.match(/^AFLDB_OWNER_DATABASE_URL=(.*)$/m); if(!m){console.log("echo REFUSE no owner url; exit 4");process.exit(0);}
    const u=new URL(m[1].trim().replace(/^["\x27]|["\x27]$/g,""));
    const q=(s)=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
    console.log("export PGHOST="+q(u.hostname)+" PGPORT="+q(u.port||"5432")+" PGUSER="+q(decodeURIComponent(u.username))+" PGPASSWORD="+q(decodeURIComponent(u.password))+" PGDATABASE="+q(u.pathname.slice(1)));
  ' "$CO/.env")"
  [ "$PGDATABASE" = afldb_dev ] || { echo "REFUSE: owner url names $PGDATABASE"; exit 4; }
  [ "$PGUSER" = afldb_owner ] || { echo "REFUSE: owner url user is $PGUSER"; exit 4; }
}
mkdir -p "$O"
case "$PHASE" in
  ws)
    SHA="${1:?merged sha}"
    [ "$(ls -A "$W" | grep -vx out | tr '\n' ' ')" = "kit " ] || { echo "REFUSE: $W is not a fresh workspace"; exit 4; }
    git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$CO"
    git -C "$CO" -c advice.detachedHead=false checkout --quiet --detach "$SHA"
    test "$(git -C "$CO" rev-parse HEAD)" = "$SHA"; echo "co HEAD $SHA"
    git -C "$CO" branch -r --contains "$SHA" | head -3
    flock /mnt/ssd/afldb-claude-heavy.lock bash -c "cd '$CO' && npm ci --include=dev --no-audit --no-fund > '$W/npm-ci.log' 2>&1"; echo "npm ci rc=$?"
    S336="$CO/docs/v2/evidence/issue336-draft-categories-20261105/dev-preview2-20261106/scripts"
    cp "$S336/dev-backup-verify.sh" "$S336/dump-dev.cjs" "$S336/counts.mjs" "$S336/restore.mjs" "$K/"
    echo "co/.env present: $(test -e "$CO/.env" && echo yes || echo no)"
    sha256sum "$K"/* ;;
  dump) bash "$K/dev-backup-verify.sh" dump "$W/backup-$(date -u +%Y%m%dT%H%M%SZ)" ;;
  pg-up)
    pgenv "${1:?port}"
    if [ -n "$(ss -ltnH "sport = :$1")" ]; then echo "REFUSE: port $1 in use"; exit 4; fi
    test ! -e "$CO/.env" || { echo "REFUSE: co/.env present (isolated-pg refuses a checkout holding .env)"; exit 4; }
    install -d -m 700 "$W/pg"
    IR init; IR start; IR roles > "$O/pg-roles.txt"; echo "roles rc=$?"; IR status || true ;;
  verify)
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
  bkcopy)
    set -- "$W"/backup-*; [ "$#" = 1 ] || { echo "REFUSE: one backup dir expected"; exit 4; }
    SRC="$1"; DST="/home/arm/backups/$(basename "$W")"
    [ ! -e "$DST" ] || { echo "REFUSE: $DST exists"; exit 4; }
    grep -q 'BACKUP-VERIFIED' "$O/backup-verify.txt" || { echo "REFUSE: not verified"; exit 4; }
    install -d -m 700 "$DST"; cp -a "$SRC"/. "$DST"/
    (cd "$SRC" && find . -type f -printf '%P\n' | sort | xargs -d '\n' sha256sum) > "$O/bk-src.sha256"
    (cd "$DST" && find . -type f -printf '%P\n' | sort | xargs -d '\n' sha256sum) > "$O/bk-dst.sha256"
    cmp "$O/bk-src.sha256" "$O/bk-dst.sha256" && echo "copy equal: $(wc -l < "$O/bk-src.sha256") files"
    cp "$O/bk-dst.sha256" "$DST/SHA256SUMS-COPY"
    { echo "BACKUP-VERIFIED $(grep -m1 -o 'BACKUP-VERIFIED.*' "$O/backup-verify.txt")"; echo "source $SRC"; echo "copied $(date -u +%FT%TZ) with SHA-256 equality on every file"; echo "taken before the cycle-20261223 consolidated DEV deploy of main; restores the pre-deploy afldb_dev (serving 210ebdc6)"; } > "$DST/VERIFIED.txt"
    chmod 600 "$DST"/*; (cd "$DST" && sha256sum --strict -c SHA256SUMS); echo "BACKUP COPY $DST" ;;
  envcopy)
    test ! -e "$CO/.env"
    install -m 600 "$LIVE/.env" "$CO/.env"
    echo "co/.env mode $(stat -c %a "$CO/.env"); equal to live: $(cmp -s "$LIVE/.env" "$CO/.env" && echo yes || echo no)" ;;
  timers)
    date -u +%FT%TZ
    for u in afldb-settle-afl-api afldb-settle-afltables afldb-email-intake afldb-settle-afl-api-brownlow afldb-backup afldb-backup-verify afldb-isr-prune; do
      echo "$u: $(systemctl show -p ActiveState,ExecMainStartTimestamp --value "$u.service" 2>/dev/null | tr '\n' ' ') next: $(systemctl show -p NextElapseUSecRealtime --value "$u.timer" 2>/dev/null) timer: $(systemctl show -p ActiveState --value "$u.timer" 2>/dev/null)"
    done
    systemctl list-timers --all --no-pager 2>/dev/null | grep -i afldb || true ;;
  state)
    date -u +%FT%TZ; echo "host $(hostname)"
    echo "checkout $(git -C "$LIVE" rev-parse --abbrev-ref HEAD) $(git -C "$LIVE" rev-parse HEAD)"
    echo "current -> $(relpath); BUILD_ID $(live_build); release.json $(tr -d '\n ' < "$(relpath)/release.json" 2>/dev/null || echo none)"
    echo "previous -> $(readlink -f /home/arm/afldb-releases/previous)"
    if [ -n "${1:-}" ]; then
      EXP="$1"
      echo "expected revision $EXP: live checkout HEAD equals it: $([ "$(git -C "$LIVE" rev-parse HEAD)" = "$EXP" ] && echo yes || echo NO); release.json names it: $(grep -q "${EXP:0:12}" "$(relpath)/release.json" 2>/dev/null && echo yes || echo NO)"
    fi
    systemctl show -p MainPID,ActiveState,SubState,ExecMainStartTimestamp,FragmentPath afldb | tr '\n' ' '; echo
    echo "service node: $(tr '\0' ' ' < /proc/$(systemctl show -p MainPID --value afldb)/cmdline | cut -c1-120)"
    echo "service node version: $("$(readlink -f /proc/$(systemctl show -p MainPID --value afldb)/exe)" -v)"
    echo "health: $(curl -s -m 10 http://127.0.0.1:3100/api/health)"
    for i in $(seq 1 16); do curl -s -o /dev/null -m 10 -D - -H 'connection: close' http://127.0.0.1:3100/api/health | grep -iE '^x-afldb-(build|worker):' | tr -d '\r' | tr '\n' ' '; echo; done | sort | uniq -c ;;
  ledger)
    pgown
    PGOPTIONS='-c default_transaction_read_only=on' "$PGB/psql" -X -At -c "SELECT current_database(), count(*), max(name) FROM afldb_meta.schema_migrations"
    echo "tree migrations at the live checkout: $(ls "$LIVE/src/db/migrations"/*.sql | wc -l), last $(ls "$LIVE/src/db/migrations"/*.sql | sort | tail -1 | xargs basename)"
    echo "tree migrations at the workspace clone: $(ls "$CO/src/db/migrations"/*.sql | wc -l), last $(ls "$CO/src/db/migrations"/*.sql | sort | tail -1 | xargs basename)" ;;
  readiness)
    R_="$(relpath)"
    echo "source SITE_DESIGN_READINESS at the live checkout:"; grep -n -A6 'SITE_DESIGN_READINESS' "$LIVE/src/lib/site-design-names.ts" | grep -E "classic|footy|stats|club|READINESS" | head -8
    echo "release.json siteDesign: $(node -e "const j=require(process.argv[1]);console.log(JSON.stringify(j.siteDesign||j.site_design||null))" "$R_/release.json" 2>/dev/null)"
    echo "site-design.build.json in release: $(cat "$R_/site-design.build.json" "$R_/.next/standalone/site-design.build.json" 2>/dev/null | head -c 400)" ;;
  coldcheck)
    S="${1:?slug}"; R_="$(relpath)/.next"
    echo "slug $S in prerender-manifest: $(grep -c "/players/$S\"" "$R_/standalone/.next/prerender-manifest.json" 2>/dev/null || true)"
    echo "ISR files: $(find "$R_/standalone/.next/server/app/players" -maxdepth 1 -name "$S*" 2>/dev/null | wc -l) under server/app/players; cache dirs: $(find "$R_/standalone/.next/cache" "$R_/cache" -path "*$S*" 2>/dev/null | wc -l)" ;;
  prerendered)
    node -e 'const j=require(process.argv[1]);const s=Object.keys(j.routes||{}).filter(k=>/^\/players\/[^/]+$/.test(k)).map(k=>k.slice(9));console.log(s.join("\n"))' "$(relpath)/.next/standalone/.next/prerender-manifest.json" > "$O/prerendered-players.txt"
    echo "prerendered player routes: $(wc -l < "$O/prerendered-players.txt")" ;;
  sdcheck)
    (cd "$LIVE" && node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy \
      --player "${1:?player}" --workers 4 --expect-build "$(live_build)" --env-file .env) 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password=|secret' | tee "$O/site-design-check-classic-$1.txt"
    echo "rc=${PIPESTATUS[0]}" ;;
  census) node "$K/admin21-census.cjs" "$CO" --expect after-deactivation | tee "$O/admin21-census-$(date -u +%H%M%S).json" ;;
  admins)
    pgown
    PGOPTIONS='-c default_transaction_read_only=on' "$PGB/psql" -X -At -F '|' -c "SELECT id, role, disabled_at IS NOT NULL AS disabled, (SELECT count(*) FROM auth_sessions s WHERE s.user_id=a.id AND s.revoked_at IS NULL AND s.expires_at > now()) AS active_sessions FROM auth_users a ORDER BY id" | tee "$O/admins-${1:?label}.txt" ;;
  settings) node "$K/settings-read.cjs" "$CO" | tee "$O/settings-$(date -u +%H%M%S).json" ;;
  telemetry) node "$K/search-log-count.cjs" "$CO" | tee "$O/telemetry-$(date -u +%H%M%S).json" ;;
  listeners)
    ss -ltnpH 2>/dev/null | grep -E "node|postgres|chrom" | awk '{print $4, $6}'
    echo "chromium/playwright processes: $(pgrep -u arm -c -f '[c]hrome-linux|[h]eadless_shell|[p]laywright' || true)" ;;
  fp)
    L="${1:?label}"; pgown; F="$O/fp.sql"; : > "$F"; first=1
    for t in players player_career_stats seasons season_list_members clubs matches coaches match_coaches hall_of_fame data_overrides data_edits \
             player_link_resolutions auth_users auth_sessions admin_invites site_settings afldb_meta.schema_migrations aflw.players aflw.player_careers; do
      [ $first = 1 ] || echo "UNION ALL" >> "$F"; first=0
      echo "SELECT '$t', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM $t t" >> "$F"
    done
    for t in player_match_stats nl_search_log app_health_events; do echo "UNION ALL SELECT '$t', count(*), 'count-only' FROM $t" >> "$F"; done
    echo ";" >> "$F"
    PGOPTIONS='-c default_transaction_read_only=on' "$PGB/psql" -X -At -F '|' -f "$F" > "$O/fp-$L.txt"; cat "$O/fp-$L.txt" ;;
  career)
    L="${1:?label}"; shift
    node "$K/career.cjs" "$CO" "$CO/.env" 3100 "$O/career-$L.json" "$O/prerendered-players.txt" "$@" | tee "$O/career-$L.txt"; echo "rc=${PIPESTATUS[0]}" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
