#!/usr/bin/env bash
# ISSUE-350 read-only production preflight, 21 Dec 2026 (owner-authorised, one SSH session).
# Fed on stdin (bash -s): creates no file on the host. Reads only. No database write (default_transaction_read_only=on).
# Credentials: parsed from the checkout .env into PG* variables of this shell only; never printed, never in argv.
# The whole body is one { } block, so bash parses it completely before running anything and no child can read the script.
{
exec </dev/null
exec > >(sed -u -E 's#://([^:/@ ]+):[^@ ]*@#://\1:<redacted>@#g') 2>&1
REDACT_PID=$!
set -u -o pipefail
export LC_ALL=C
export GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1
R=7d92042fd11010eaa20966e2f49ae7a93e286568
PC=/home/arm/projects/afldb
OPS_ROOT=/home/arm/ops/gap029-stages
BACKUP_ROOT=/home/arm/backups/afldb
NODE=/home/arm/.nvm/versions/node/v22.23.2/bin/node
PYTHON=$PC/.venv/bin/python
PGBIN=/usr/lib/postgresql/16/bin
h() { echo; echo "=== $* ($(date -u +%FT%TZ))"; }

h "1 host identity"
echo "hostname=$(hostname) user=$(id -un) groups=$(id -Gn) kernel=$(uname -r)"
echo "uptime: $(uptime -p 2>/dev/null)"
for k in /etc/ssh/ssh_host_ed25519_key.pub /etc/ssh/ssh_host_ecdsa_key.pub; do [ -r "$k" ] && ssh-keygen -lf "$k"; done
echo "timezone: $(cat /etc/timezone 2>/dev/null) now_local=$(date '+%F %T %Z')"

h "2 runtime"
if [ -x "$NODE" ]; then echo "profile node: $($NODE -v)"; else echo "profile node MISSING at $NODE"; fi
for x in psql pg_dump pg_restore; do if [ -x "$PGBIN/$x" ]; then echo "$x: $($PGBIN/$x --version)"; else echo "$x MISSING"; fi; done
"$PYTHON" -c 'import psycopg,sys;print("python", sys.version.split()[0], "psycopg", psycopg.__version__)' || echo "python/psycopg NOT usable"
echo "git: $(git --version)"
for x in sha256sum timeout setsid tar nohup ss pgrep curl; do if command -v $x >/dev/null; then echo "$x ok"; else echo "$x MISSING"; fi; done
if [ -f "$PC/node_modules/tsx/package.json" ]; then echo "tsx in serving node_modules: $($NODE -p "require('$PC/node_modules/tsx/package.json').version")"; else echo "tsx MISSING in serving node_modules"; fi

h "3 serving checkout and release identity"
echo "checkout HEAD=$(git -C "$PC" rev-parse HEAD) branch=$(git -C "$PC" rev-parse --abbrev-ref HEAD) status_lines=$(git -C "$PC" status --porcelain | wc -l)"
echo "checkout BUILD_ID=$(cat "$PC/.next/BUILD_ID" 2>/dev/null || echo none)"
echo "R known to checkout: $(git -C "$PC" cat-file -t $R 2>/dev/null || echo no)"
echo "package.json sha256=$(sha256sum "$PC/package.json" | cut -c1-64)"
echo "package-lock.json sha256=$(sha256sum "$PC/package-lock.json" | cut -c1-64)"
( cd "$PC" && PATH="$(dirname "$NODE"):$PATH" "$NODE" deploy/release.mjs status 2>&1 ); echo "release.mjs status exit=$?"

h "4 I350 surface pins in the serving checkout (compare with R)"
for f in tools/v2/issue350-season-open-production.ts tools/v2/season-opening-check.ts src/lib/rollover/season-opening.ts tools/v2/gap029-common.ts data/reference/seasons.json data/reference/clubs.json tools/v2/gap029-ops/prod-stage.sh tools/v2/gap029-ops/profile.production.env tools/maintenance/revalidate-season.ts src/lib/acquisition/settle-afl-api.ts data/reference/source-families.json data/reference/afl-api-identities.json; do
  if [ -f "$PC/$f" ]; then echo "$(sha256sum "$PC/$f" | cut -c1-64) $f"; else echo "MISSING $f"; fi
done

h "5 ops root, existing stage runs, stage_run_gate inputs"
ls -ld "$OPS_ROOT"; ls -l "$OPS_ROOT"
for d in "$OPS_ROOT"/*/; do
  [ -d "$d" ] || continue
  echo "-- $d"; ls -l "$d" | sed 's/^/   /'
  [ -d "$d/cand" ] && echo "   cand HEAD=$(git -C "$d/cand" rev-parse HEAD 2>/dev/null) status_lines=$(git -C "$d/cand" status --porcelain 2>/dev/null | wc -l)"
  [ -d "$d/accepted" ] && echo "   accepted: $(ls "$d/accepted" 2>/dev/null | tr '\n' ' ')"
  [ -d "$d/runs" ] && echo "   runs: $(ls "$d/runs" 2>/dev/null | tr '\n' ' ')"
  [ -d "$d/in" ] && echo "   in: $(ls "$d/in" 2>/dev/null | tr '\n' ' ')"
  for L in "$d"/runs/I350-*/apply.lock; do [ -e "$L" ] && echo "   I350 apply.lock PRESENT: $L"; done
done
echo "I350 runs anywhere: $(ls -d "$OPS_ROOT"/*/runs/I350-* 2>/dev/null | wc -l); I350 accepted anywhere: $(ls "$OPS_ROOT"/*/accepted/I350.json 2>/dev/null | wc -l)"

h "6 backup root, disk, permissions"
ls -ld "$BACKUP_ROOT"
if [ -w "$BACKUP_ROOT" ]; then echo "backup root writable by $(id -un): yes"; else echo "backup root writable: NO"; fi
df -h / "$BACKUP_ROOT" "$OPS_ROOT"
echo "backup_root_avail_bytes=$(df --output=avail -B1 "$BACKUP_ROOT" | tail -1 | tr -d ' ') (capture needs >= 2147483648)"
echo "backup root entries: $(ls "$BACKUP_ROOT" | wc -l); newest 10:"; ls -lt "$BACKUP_ROOT" | head -11 | sed 's/^/   /'
echo "gap029 capture dirs: $(ls -d "$BACKUP_ROOT"/gap029-* 2>/dev/null | wc -l)"
du -sh "$BACKUP_ROOT" 2>/dev/null

h "7 credential channel: key NAMES only"
for k in AFLDB_BACKUP_DATABASE_URL AFLDB_IMPORT_DATABASE_URL AFLDB_OWNER_DATABASE_URL DATABASE_URL AFLDB_REVALIDATE_URL AFLDB_REVALIDATE_SECRET AFLDB_BETA_GATE; do
  if grep -q "^$k=" "$PC/.env"; then echo "$k present"; else echo "$k ABSENT"; fi
done
BG=$(sed -n 's/^AFLDB_BETA_GATE=//p' "$PC/.env" | tail -1 | tr -d '"')
case "$BG" in on|off|"") echo "AFLDB_BETA_GATE value: ${BG:-<unset>}";; *) echo "AFLDB_BETA_GATE value: <other>";; esac
ls -l "$PC/.env" | awk '{print "env file mode", $1, $3}'

h "8 services, timers, schedules (read-only)"
for u in afldb.service afldb-settle-afltables.service afldb-settle-afltables.timer afldb-settle-afl-api.service afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.service afldb-settle-afl-api-brownlow.timer afldb-email-intake.service afldb-email-intake.timer postgresql@16-main.service; do
  printf '%s active=%s enabled=%s\n' "$u" "$(systemctl is-active "$u" 2>/dev/null)" "$(systemctl is-enabled "$u" 2>/dev/null)"
done
echo "afldb.service MainPID=$(systemctl show -p MainPID --value afldb.service) ActiveEnter=$(systemctl show -p ActiveEnterTimestamp --value afldb.service) NRestarts=$(systemctl show -p NRestarts --value afldb.service)"
systemctl list-timers --all --no-pager 2>/dev/null | grep -E 'afldb|backup|apt|NEXT' | sed 's/^/   /'
echo "crontab (arm, values after = masked):"
crontab -l 2>/dev/null | grep -v -E '^[[:space:]]*(#|$)' | sed -E 's/([A-Za-z_]+)=[^ ]*/\1=<v>/g; s/^/   /'
echo "authorized_keys forced-command lines: $(grep -c 'command=' ~/.ssh/authorized_keys 2>/dev/null)"
grep -o 'command="[^"]*"' ~/.ssh/authorized_keys 2>/dev/null | sed 's/^/   /'
pgrep -af 'settle-|afl-api-|migrate\.ts|pg_dump|pg_restore|brownlow-production-correction|afl-api-fixture-window' | grep -v pgrep || echo "no writer/migration/dump process"

h "9 database identity, ledger, actor, 2027 state (afldb_backup, read-only session)"
RE='^([a-z]+)://([^:@/]+)(:([^@]*))?@([^/:?]+)(:([0-9]+))?/([^?]+).*$'
v=$(sed -n 's/^AFLDB_BACKUP_DATABASE_URL=//p' "$PC/.env" | tail -1 | sed 's/^"\(.*\)"$/\1/')
if [[ "$v" =~ $RE ]]; then
  export PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[5]} PGPORT=${BASH_REMATCH[7]:-5432} PGDATABASE=${BASH_REMATCH[8]}
  PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}"); export PGPASSWORD PGCONNECT_TIMEOUT=10
  unset v BASH_REMATCH
  echo "credential parsed: user=$PGUSER host=$PGHOST port=$PGPORT db=$PGDATABASE (password not printed)"
  export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=60000 -c lock_timeout=2000' PGAPPNAME=afldb-i350-ro-preflight
  "$PGBIN/psql" -X -q -At -F ' | ' -P pager=off <<'SQL'
SELECT 'transaction_read_only', current_setting('transaction_read_only');
SELECT 'identity', current_database(), current_user, (SELECT oid::text FROM pg_database WHERE datname=current_database()), (SELECT system_identifier::text FROM pg_control_system()), current_setting('server_version'), current_setting('cluster_name');
SELECT 'db_owner', pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database();
SELECT 'ledger', count(*), max(name COLLATE "C") FROM afldb_meta.schema_migrations;
SELECT 'ledger_last3', name FROM afldb_meta.schema_migrations ORDER BY name COLLATE "C" DESC LIMIT 3;
SELECT 'extensions', string_agg(extname||'='||extversion, ' ' ORDER BY extname) FROM pg_extension;
SELECT 'actor1', u.id, u.role, (u.disabled_at IS NULL), (u.password_hash IS NOT NULL AND u.totp_secret IS NOT NULL) FROM auth_users u WHERE u.id = 1;
SELECT 'enabled_super_admins', count(*) FROM auth_users WHERE role::text='super_admin' AND disabled_at IS NULL;
SELECT 'seasons', count(*), min(year), max(year), string_agg(year || ':' || status, ',' ORDER BY year) FILTER (WHERE year >= 2024) FROM seasons;
SELECT 'season2027_rows', count(*) FROM seasons WHERE year = 2027;
SELECT 'season2027', to_jsonb(s) FROM seasons s WHERE year = 2027;
SELECT 'clubs_current', count(*) FILTER (WHERE is_current_afl_club), count(*) FILTER (WHERE is_current_afl_club AND last_season = 2026), count(*) FILTER (WHERE last_season >= 2027), count(*) FROM clubs;
SELECT 'clubs_2026_ids', array_agg(id ORDER BY id) FROM clubs WHERE last_season = 2026;
SELECT 'orgs', count(*), count(*) FILTER (WHERE last_season = 2026), count(*) FILTER (WHERE last_season >= 2027) FROM club_organizations;
SELECT 'orgs_2026_ids', array_agg(id ORDER BY id) FROM club_organizations WHERE last_season = 2026;
SELECT 'identity_2027_resolved', count(*) FILTER (WHERE afldb_identity_for_season(o.id, 2027::smallint) IS NOT NULL), count(*) FROM club_organizations o;
SELECT 'lists', (SELECT count(*) FROM afldb_season_list_clubs(2026::smallint)), (SELECT count(*) FROM afldb_season_list_clubs(2027::smallint));
SELECT 'fixtures_2027_dates', min(match_date), max(match_date), count(*) FROM fixtures WHERE season = 2027;
SELECT 'fixtures_2027', round_type, min(round_number), max(round_number), count(*) FROM fixtures WHERE season = 2027 GROUP BY round_type ORDER BY min(round_number);
SELECT 'matches_2027', count(*) FROM matches WHERE season = 2027;
SELECT 'staging_afl_api_match_2027', count(*) FROM staging.afl_api_match WHERE season = 2027;
SELECT 'import_batches', count(*), max(id) FROM import_batches;
SELECT 'last_batches', id, tool, status, started_at, left(notes, 100) FROM import_batches ORDER BY id DESC LIMIT 4;
SELECT 'sessions_by_app', coalesce(application_name, ''), count(*) FROM pg_stat_activity WHERE datname = current_database() GROUP BY 2 ORDER BY 3 DESC LIMIT 8;
SQL
  echo "psql exit=$?"
  unset PGPASSWORD PGUSER PGHOST PGPORT PGDATABASE PGOPTIONS
else
  unset v; echo "AFLDB_BACKUP_DATABASE_URL not parseable (value not printed)"
fi

h "10 local HTTP health (loopback)"
curl -s -o /dev/null -w 'health http=%{http_code}\n' http://127.0.0.1:3100/api/health || echo "curl failed"
echo; echo "=== END read-only preflight $(date -u +%FT%TZ)"
exec 1>&- 2>&-
wait "$REDACT_PID" 2>/dev/null
}
