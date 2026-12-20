#!/usr/bin/env bash
# ISSUE-404/406 S8 DEV host driver (successor orchestrator, 21 Dec 2026), on streamanator as arm. Adapted from the shared-fixes/ISSUE-388 P6
# dev-deploy-host.sh (ws, dump, pg-up, verify, pg-down, envcopy, timers, state, sdcheck, census phases kept; admin reset/E8 phases dropped:
# admin 21 stays disabled) plus the ISSUE-404 data phases. One phase per invocation: bash i404-dev.sh <W> <phase> [args]
#   ws <sha> | dump | pg-up <port> | verify <port> | pg-down <port> | bkcopy | envcopy
#   timers | state [<sha>] | revenv | coldcheck <slug> | sdcheck <slug> | census | settings | telemetry | listeners
#   fp <label>                read-only whole-table md5 fingerprints of afldb_dev (10 tables)
#   facts <label>             read-only headline counts and the target rows
#   sql <label> <packet-file> run ONE committed packet file (from the merged clone) on afldb_dev as afldb_owner, ON_ERROR_STOP, expected_db=afldb_dev
#   ids                       read-only: the actor row and every data_overrides / data_edits / player_link_resolutions row it authored
#   reval <season> <path...>  attended loopback ISR fan-out (season + up to 6 player paths)
#   isr <checks.json> <label> | render <label> | probe <label> [args] | shots
# Secrets come from .env files into the environment, never argv; nothing secret is printed. Never sudo, never lxc/wsl.
set -euo pipefail
umask 077
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W="$1"; PHASE="$2"; shift 2
case "$W" in /mnt/ssd/afldb-i404-dev-2026122[01]T[0-9][0-9][0-9][0-9]Z) ;; *) echo "REFUSE: unexpected workspace $W"; exit 4 ;; esac
LIVE=/home/arm/projects/afldb
REL=/home/arm/afldb-releases/current
K="$W/kit"; CO="$W/co"; O="$W/out"
PGB=/usr/lib/postgresql/16/bin
DR="$CO/docs/v2/evidence/issue-404-406-20261220/data-repair"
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
    SRC="$1"; DST="/home/arm/backups/afldb-i404-dev-$(basename "$W" | sed 's/^afldb-i404-dev-//')"
    [ ! -e "$DST" ] || { echo "REFUSE: $DST exists"; exit 4; }
    grep -q 'BACKUP-VERIFIED' "$O/backup-verify.txt" || { echo "REFUSE: not verified"; exit 4; }
    install -d -m 700 "$DST"; cp -a "$SRC"/. "$DST"/
    (cd "$SRC" && find . -type f -printf '%P\n' | sort | xargs -d '\n' sha256sum) > "$O/bk-src.sha256"
    (cd "$DST" && find . -type f -printf '%P\n' | sort | xargs -d '\n' sha256sum) > "$O/bk-dst.sha256"
    cmp "$O/bk-src.sha256" "$O/bk-dst.sha256" && echo "copy equal: $(wc -l < "$O/bk-src.sha256") files"
    cp "$O/bk-dst.sha256" "$DST/SHA256SUMS-COPY"
    { echo "BACKUP-VERIFIED $(grep -m1 -o 'BACKUP-VERIFIED.*' "$O/backup-verify.txt")"; echo "source $SRC"; echo "copied $(date -u +%FT%TZ) with SHA-256 equality on every file"; echo "taken before the ISSUE-404/406 DEV deploy and data repair; restores the pre-repair afldb_dev"; } > "$DST/VERIFIED.txt"
    chmod 600 "$DST"/*; (cd "$DST" && sha256sum --strict -c SHA256SUMS); echo "BACKUP COPY $DST" ;;
  envcopy)
    test ! -e "$CO/.env"
    install -m 600 "$LIVE/.env" "$CO/.env"
    echo "co/.env mode $(stat -c %a "$CO/.env"); equal to live: $(cmp -s "$LIVE/.env" "$CO/.env" && echo yes || echo no)" ;;
  timers)
    date -u +%FT%TZ
    for u in afldb-settle-afl-api afldb-settle-afltables afldb-email-intake afldb-settle-afl-api-brownlow afldb-backup afldb-backup-verify afldb-isr-prune; do
      echo "$u: $(systemctl show -p ActiveState,ExecMainStartTimestamp --value "$u.service" 2>/dev/null | tr '\n' ' ') next: $(systemctl show -p NextElapseUSecRealtime --value "$u.timer" 2>/dev/null)"
    done ;;
  state)
    date -u +%FT%TZ
    echo "checkout $(git -C "$LIVE" rev-parse --abbrev-ref HEAD) $(git -C "$LIVE" rev-parse HEAD)"
    echo "current -> $(relpath); BUILD_ID $(live_build); release.json $(tr -d '\n ' < "$(relpath)/release.json" 2>/dev/null || echo none)"
    echo "previous -> $(readlink -f /home/arm/afldb-releases/previous)"
    if [ -n "${1:-}" ]; then
      EXP="$1"
      echo "expected revision $EXP: live checkout HEAD equals it: $([ "$(git -C "$LIVE" rev-parse HEAD)" = "$EXP" ] && echo yes || echo NO); release.json names it: $(grep -q "${EXP:0:12}" "$(relpath)/release.json" 2>/dev/null && echo yes || echo NO)"
    fi
    systemctl show -p MainPID,ActiveState,SubState,ExecMainStartTimestamp afldb | tr '\n' ' '; echo
    echo "health: $(curl -s -m 10 http://127.0.0.1:3100/api/health)"
    for i in 1 2 3 4 5 6 7 8 9 10 11 12; do curl -s -o /dev/null -m 10 -D - -H 'connection: close' http://127.0.0.1:3100/api/health | grep -iE '^x-afldb-(build|worker):' | tr -d '\r' | tr '\n' ' '; echo; done | sort | uniq -c ;;
  revenv)
    for n in AFLDB_REVALIDATE_URL AFLDB_REVALIDATE_SECRET AFLDB_SESSION_SECRET; do echo "$n set in live .env: $(grep -qE "^$n=.+" "$LIVE/.env" && echo yes || echo no)"; done ;;
  coldcheck)
    S="${1:?slug}"; R_="$(relpath)/.next"
    echo "slug $S in prerender-manifest: $(grep -c "/players/$S\"" "$R_/prerender-manifest.json" 2>/dev/null || true)"
    echo "ISR files: $(find "$R_/standalone/.next/server/app/players" -maxdepth 1 -name "$S*" 2>/dev/null | wc -l) under server/app/players; cache dirs: $(find "$R_/standalone/.next/cache" "$R_/cache" -path "*$S*" 2>/dev/null | wc -l)" ;;
  sdcheck)
    (cd "$LIVE" && node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy \
      --player "${1:?player}" --workers 4 --expect-build "$(live_build)" --env-file .env) 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password=|secret' | tee "$O/site-design-check-classic-$1.txt"
    echo "rc=${PIPESTATUS[0]}" ;;
  census) node "$K/admin21-census.cjs" "$CO" --expect after-deactivation | tee "$O/admin21-census-$(date -u +%H%M%S).json" ;;
  settings) node "$K/settings-read.cjs" "$CO" | tee "$O/settings-$(date -u +%H%M%S).json" ;;
  telemetry) node "$K/search-log-count.cjs" "$CO" | tee "$O/telemetry-$(date -u +%H%M%S).json" ;;
  listeners)
    ss -ltnpH 2>/dev/null | grep -E "node|postgres|chrom" | awk '{print $4, $6}'
    echo "chromium/playwright processes: $(pgrep -u arm -c -f '[c]hrome-linux|[h]eadless_shell|[p]laywright' || true)" ;;
  fp)
    L="${1:?label}"; pgown; F="$O/fp.sql"; : > "$F"; first=1
    for t in hall_of_fame coaches match_coaches players data_overrides data_edits player_link_resolutions auth_users auth_sessions admin_invites; do
      [ $first = 1 ] || echo "UNION ALL" >> "$F"; first=0
      echo "SELECT '$t', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM $t t" >> "$F"
    done; echo ";" >> "$F"
    PGOPTIONS='-c default_transaction_read_only=on' "$PGB/psql" -X -At -F '|' -f "$F" > "$O/fp-$L.txt"; cat "$O/fp-$L.txt" ;;
  facts)
    L="${1:?label}"; pgown
    PGOPTIONS='-c default_transaction_read_only=on' "$PGB/psql" -X > "$O/facts-$L.txt" <<'EOF'
\pset pager off
SELECT current_database(), current_user, now();
SELECT count(*) total, count(*) FILTER (WHERE status='active') active, count(*) FILTER (WHERE status='void') void,
  count(*) FILTER (WHERE status='active' AND is_legend) active_legends, count(*) FILTER (WHERE status='active' AND player_id IS NOT NULL) active_linked,
  count(*) FILTER (WHERE status='active' AND player_id IS NULL) active_unlinked FROM hall_of_fame;
SELECT (SELECT count(*) FROM match_coaches) match_coaches, (SELECT count(*) FROM data_overrides) data_overrides, (SELECT count(*) FROM data_edits) data_edits,
  (SELECT count(*) FROM player_link_resolutions) plr, (SELECT count(*) FROM auth_users) auth_users;
SELECT c.id, c.display_name, count(mc.match_id) games, min(extract(year from m.match_date))::int first_yr, max(extract(year from m.match_date))::int last_yr
  FROM coaches c LEFT JOIN match_coaches mc ON mc.coach_id=c.id LEFT JOIN matches m ON m.id=mc.match_id
  WHERE c.id IN (315, 236, 243, 293) GROUP BY 1,2 ORDER BY 1;
SELECT id, display_name FROM coaches WHERE id IN (350,270,368,363) ORDER BY id;
SELECT id, display_name, slug FROM players WHERE id IN (10180,10597,4738,7673) ORDER BY id;
SELECT id, role, disabled_at IS NOT NULL disabled, password_hash IS NULL no_pw, totp_secret IS NULL no_totp, (SELECT count(*) FROM auth_sessions s WHERE s.user_id=a.id) sessions FROM auth_users a WHERE email ILIKE 'system-data-corrections@%';
SELECT count(*) coaches_without_match_row FROM coaches c WHERE NOT EXISTS (SELECT 1 FROM match_coaches mc WHERE mc.coach_id=c.id);
SELECT id, player_id, name, inducted_year, status, is_legend, legend_year, link_status_value FROM hall_of_fame WHERE id IN (42,47,48,64,87,263,287,313,317,327) ORDER BY id;
SELECT id, club_name_raw, playing_career FROM hall_of_fame WHERE id IN (87,263,287) ORDER BY id;
SELECT DISTINCT h.player_id, p.slug FROM hall_of_fame h JOIN players p ON p.id=h.player_id WHERE h.id IN (42,47,48,64,313,317,327) ORDER BY 1;
EOF
    cat "$O/facts-$L.txt" ;;
  sql)
    L="${1:?label}"; FILE="${2:?packet file name}"
    case "$FILE" in 00-actor-apply.sql|01-hof-apply.sql|02-coach-apply.sql|01-hof-verify.sql|02-coach-verify.sql) ;; *) echo "REFUSE: $FILE is not an allowed DEV packet file"; exit 4 ;; esac
    test -s "$DR/$FILE" || { echo "REFUSE: $DR/$FILE missing"; exit 4; }
    pgown
    echo "packet $FILE sha256 $(sha256sum "$DR/$FILE" | cut -c1-64) from $(git -C "$CO" rev-parse HEAD)"
    set +e
    "$PGB/psql" -X -v ON_ERROR_STOP=1 -v expected_db=afldb_dev -f "$DR/$FILE" > "$O/sql-$L.txt" 2>&1; rc=$?
    set -e
    echo "rc=$rc"; grep -E "NOTICE|STOP|ERROR|APPLIED|VERIFIED|CREATED|ROLLED|ABSENT|REMOVED|ALREADY|NOTHING" "$O/sql-$L.txt" | sed 's/^psql:[^ ]* //' | cut -c1-400
    exit $rc ;;
  ids)
    pgown
    PGOPTIONS='-c default_transaction_read_only=on' "$PGB/psql" -X > "$O/ids.txt" <<'EOF'
\pset pager off
SELECT id, email, role, disabled_at, created_at FROM auth_users WHERE email = 'system-data-corrections@afldb.com';
SELECT entity_type, field_group, count(*), min(id), max(id), string_agg(id::text, ',' ORDER BY id) FROM data_overrides WHERE admin_user_id = (SELECT id FROM auth_users WHERE email = 'system-data-corrections@afldb.com') GROUP BY 1,2 ORDER BY 1,2;
SELECT table_name, field_group, count(*), min(id), max(id), string_agg(id::text, ',' ORDER BY id) FROM data_edits WHERE admin_user_id = (SELECT id FROM auth_users WHERE email = 'system-data-corrections@afldb.com') GROUP BY 1,2 ORDER BY 1,2;
SELECT id, target_table, target_id, action FROM player_link_resolutions WHERE admin_user_id = (SELECT id FROM auth_users WHERE email = 'system-data-corrections@afldb.com');
EOF
    cat "$O/ids.txt" ;;
  reval)
    S="${1:?season}"; shift
    (cd "$CO" && node --import tsx "$K/reval.mts" "$LIVE/.env" "$S" "$@") 2>&1 | grep -viE 'postgres(ql)?://|password=|secret=' | tee -a "$O/reval.txt"; echo "rc=${PIPESTATUS[0]}" ;;
  isr) node "$K/isrcheck.cjs" "$CO/.env" "${1:?checks}" "$O/isr-${2:?label}.json" --reps "${3:-12}" | tee "$O/isr-$2.txt" ;;
  render) node "$K/dev-render.cjs" "$CO" 3100 "$O/render-${1:?label}.json" "$1" "$CO/.env" --shots "$O/render-shots" | tee "$O/render-$1.txt" ;;
  probe) L="${1:?label}"; shift; node "$K/dev-probe.cjs" "$CO" "$CO/.env" 3100 "$O/probe-$L.json" "$L" "$@" | tail -3 ;;
  shots) node "$K/coaches-shot.cjs" "$CO" "$CO/.env" "$O/coaches-shots" | tee "$O/coaches-shots.txt" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
