#!/usr/bin/env bash
# AFLDB-ISSUE-348 read-only pre-window probe, 7 Dec 2026 (owner-authorised scoped read-only checks).
# No write: no file is created on the host, every SQL runs in a READ ONLY transaction as afldb_backup, ROLLBACK.
set -u -o pipefail
export LC_ALL=C
umask 077
echo "== probe $(date -u +%FT%TZ) local=$(TZ=Australia/Melbourne date +%FT%T%z) host=$(hostname)"
ENV_FILE=/home/arm/projects/afldb/.env
EXPECT_DB=afldb_prod
PGBIN=/usr/lib/postgresql/16/bin
cd /home/arm/projects/afldb || { echo "no checkout"; exit 9; }
echo "checkout $(git rev-parse HEAD) dirty=$(git status --porcelain | wc -l)"
echo "== release status"; node deploy/release.mjs status 2>&1 | head -30
echo "== timers"; systemctl list-timers --all --no-pager 2>&1 | head -40
echo "== units"; systemctl list-units 'afldb*' --all --no-pager --plain 2>&1 | head -40
systemctl is-active afldb postgresql@16-main caddy 2>&1 | tr '\n' ' '; echo
echo "== settle status"; sh deploy/afldb-settle-failure-status.sh 2>&1 | tail -5; echo "status_rc=$?"
echo "== i348 staging"; ls -la /home/arm/ops 2>&1; ls -la /home/arm/ops/i348 2>&1
echo "== python"; PYTHONDONTWRITEBYTECODE=1 /home/arm/projects/afldb/.venv/bin/python -c 'import psycopg,sys;print("python",sys.version.split()[0],"psycopg",psycopg.__version__)' 2>&1
echo "== disk"; df -h / | tail -1
echo "== backups"; ls -ld /home/arm/backups/*/ 2>&1 | tail -12; ls -lt /home/arm/backups/afldb 2>&1 | head -6
ls -l /home/arm/projects/afldb/tools/maintenance/backup.sh 2>&1
echo "== cron"; crontab -l 2>&1 | grep -v '^#' | grep -v '^$' | head -10

envval() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | sed 's/^"\(.*\)"$/\1/'; }
RE='^([a-z]+)://([^:@/]+)(:([^@]*))?@([^/:?]+)(:([0-9]+))?/([^?]+).*$'
creds() {
  local v; v=$(envval "$1"); [ -n "$v" ] || return 2
  [[ "$v" =~ $RE ]] || { unset v; return 3; }
  PGUSER=${BASH_REMATCH[2]}; PGHOST=${BASH_REMATCH[5]}; PGPORT=${BASH_REMATCH[7]:-5432}; PGDATABASE=${BASH_REMATCH[8]}
  PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}"); unset v BASH_REMATCH
  [ "$PGUSER" = "$2" ] && [ "$PGDATABASE" = "$EXPECT_DB" ] || return 4
  export PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD PGCONNECT_TIMEOUT=10
}
echo "== import DSN role check (no connection)"
V=$(envval AFLDB_IMPORT_DATABASE_URL); if [[ "$V" =~ $RE ]] && [ "${BASH_REMATCH[2]}" = afldb_import ] && [ "${BASH_REMATCH[8]}" = "$EXPECT_DB" ]; then echo "import_dsn OK"; else echo "import_dsn NOT OK"; fi; unset V BASH_REMATCH
creds AFLDB_BACKUP_DATABASE_URL afldb_backup || { echo "backup creds failed rc=$?"; exit 8; }
export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=120000 -c lock_timeout=2000' PGAPPNAME=afldb-i348-probe

echo "== sealed surface digest (draftguru-surface-digest.sql ae742dcc, verbatim)"
DIG=$("$PGBIN/psql" -X -q -At -F '|' -v ON_ERROR_STOP=1 <<'SQL'
\set ON_ERROR_STOP 1
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'Etc/UTC';
SET LOCAL extra_float_digits = 3;
WITH s AS (SELECT id FROM sources WHERE key = 'draftguru')
SELECT 'link_persons' AS name, count(*) AS n,
       md5(string_agg(concat_ws('|', player_url, player_id, link_status, match_method), E'\n' ORDER BY player_url)) AS md5
  FROM draft_persons WHERE source_id = (SELECT id FROM s)
UNION ALL
SELECT 'link_picks', count(*),
       md5(string_agg(concat_ws('|', player_url, draft_year, draft_kind, player_id, link_status_value, match_method), E'\n'
                      ORDER BY player_url, draft_year, draft_kind))
  FROM draft_picks WHERE source_id = (SELECT id FROM s)
UNION ALL
SELECT 'link_idents', count(*),
       md5(string_agg(concat_ws('|', external_id, player_id, status, match_method), E'\n' ORDER BY external_id))
  FROM external_identities WHERE source_id = (SELECT id FROM s)
UNION ALL
SELECT 'facts_picks', count(*),
       md5(string_agg((to_jsonb(t) - ARRAY['import_batch_id', 'created_at', 'updated_at'])::text, E'\n' ORDER BY t.id))
  FROM draft_picks t WHERE source_id = (SELECT id FROM s)
UNION ALL
SELECT 'facts_persons', count(*),
       md5(string_agg((to_jsonb(t) - ARRAY['import_batch_id', 'created_at', 'updated_at'])::text, E'\n' ORDER BY t.id))
  FROM draft_persons t WHERE source_id = (SELECT id FROM s)
UNION ALL
SELECT 'facts_idents', count(*),
       md5(string_agg((to_jsonb(t) - ARRAY['id', 'import_batch_id', 'created_at', 'updated_at'])::text, E'\n' ORDER BY t.external_id))
  FROM external_identities t WHERE source_id = (SELECT id FROM s)
UNION ALL
SELECT 'non_dg_picks', count(*), md5(string_agg(to_jsonb(t)::text, E'\n' ORDER BY t.id))
  FROM draft_picks t WHERE source_id IS DISTINCT FROM (SELECT id FROM s)
UNION ALL
SELECT 'data_edits', count(*), md5(string_agg(to_jsonb(t)::text, E'\n' ORDER BY t.id)) FROM data_edits t
UNION ALL
SELECT 'data_overrides', count(*), md5(string_agg(to_jsonb(t)::text, E'\n' ORDER BY t.id)) FROM data_overrides t
UNION ALL
SELECT 'players', count(*), md5(string_agg(to_jsonb(t)::text, E'\n' ORDER BY t.id)) FROM players t;
ROLLBACK;
SQL
); echo "digest_rc=$?"
printf '%s\n' "$DIG"
EXP='link_persons|5088|785da2d6bbf20684f5463fa22913dbda
link_picks|6845|eeb306710454813f8ee9a60276733dde
link_idents|5057|e37caf46468416631615aab86581dc43
facts_picks|6845|5144f31c1cb47e1d90744ffddd680835
facts_persons|5088|dc9f0566a3f63c469204bfe8eca692a1
facts_idents|5057|87edf71014242b1e02b21ce78dae45f1
non_dg_picks|8|b4cefe0b3a325ebaa37d92494aebc620
data_edits|206|097af20b7e0b8bfd0c28f4228711c94d
data_overrides|165|ffbcf7fa7c7a8b39726e250c671b2730
players|13365|90a2ca1f64ec1fa872bd50fd84796ae2'
if [ "$DIG" = "$EXP" ]; then echo "PROBE DIGEST pre MATCHES expected-pre (97a3230e)"; else echo "PROBE DIGEST pre DIFFERS"; diff <(printf '%s\n' "$EXP") <(printf '%s\n' "$DIG"); fi

echo "== context queries"
"$PGBIN/psql" -X -q -At -F '|' -v ON_ERROR_STOP=1 <<'SQL'
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'Australia/Melbourne';
SELECT 'who', current_user, current_database(), current_setting('transaction_read_only'), current_setting('server_version');
SELECT 'picks_by_year_source', p.draft_year, coalesce(s.key,'<none>'), p.draft_kind, count(*) FROM draft_picks p LEFT JOIN sources s ON s.id = p.source_id WHERE p.draft_year >= 2025 GROUP BY 2,3,4 ORDER BY 2,3,4;
SELECT 'non_dg_pick', p.id, p.draft_year, p.draft_kind, p.created_at, p.updated_at FROM draft_picks p WHERE p.source_id IS DISTINCT FROM (SELECT id FROM sources WHERE key = 'draftguru') ORDER BY p.id;
SELECT 'data_edits', count(*), count(*) FILTER (WHERE created_at >= '2026-11-22'), max(id), max(created_at) FROM data_edits;
SELECT 'data_overrides', count(*), count(*) FILTER (WHERE updated_at >= '2026-11-22' OR created_at >= '2026-11-22'), max(id), max(updated_at) FROM data_overrides;
SELECT 'draft_max_updated', (SELECT max(updated_at) FROM draft_picks), (SELECT max(updated_at) FROM draft_persons), (SELECT max(id) FROM draft_picks);
SELECT 'import_batch', id, tool, coalesce(target_table,''), status, started_at, completed_at FROM import_batches ORDER BY id DESC LIMIT 6;
SELECT 'running_batches', count(*) FROM import_batches WHERE status = 'running';
SELECT 'priv', c, has_table_privilege(c, 'SELECT'), has_table_privilege(c, 'INSERT,UPDATE,DELETE') FROM unnest(ARRAY['data_edits','data_overrides','draft_persons','draft_picks','external_identities','import_batches','player_link_resolutions','players','sources']) c;
SELECT 'activity', coalesce(usename,''), coalesce(application_name,''), coalesce(state,''), count(*) FROM pg_stat_activity WHERE datname = current_database() GROUP BY 2,3,4 ORDER BY 2,3,4;
ROLLBACK;
SQL
echo "context_rc=$?"
unset PGPASSWORD
echo "== end $(date -u +%FT%TZ)"
