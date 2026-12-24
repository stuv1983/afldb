#!/usr/bin/env bash
# Stream J: READ-ONLY census of shared DEV afldb_dev for ISSUE-426 (owner role, default_transaction_read_only=on; the DSN
# parsed from DEV's .env into PG* variables of this process only; nothing secret in argv or output). COUNTS ONLY: no
# player name, id, date or row content is printed. Writes nothing to DEV. Output: stdout and $J/evidence/dev/census-<label>.txt
set -euo pipefail
umask 077
J=/mnt/ssd/afldb-cycle-20261224/J
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
LIVE=/home/arm/projects/afldb
PGB=/usr/lib/postgresql/16/bin
O=$J/evidence/dev; mkdir -p "$O"
L="${1:-now}"
eval "$(node -e '
  const fs=require("fs"); const t=fs.readFileSync(process.argv[1],"utf8");
  const m=t.match(/^AFLDB_OWNER_DATABASE_URL=(.*)$/m); if(!m){console.log("echo REFUSE no owner url; exit 4");process.exit(0);}
  const u=new URL(m[1].trim().replace(/^["\x27]|["\x27]$/g,""));
  const q=(s)=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
  console.log("export PGHOST="+q(u.hostname)+" PGPORT="+q(u.port||"5432")+" PGUSER="+q(decodeURIComponent(u.username))+" PGPASSWORD="+q(decodeURIComponent(u.password))+" PGDATABASE="+q(u.pathname.slice(1)));
' "$LIVE/.env")"
[ "$PGDATABASE" = afldb_dev ] || { echo "REFUSE: owner url names $PGDATABASE"; exit 4; }
export PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=120s' PGAPPNAME=afldb-c24-J-readonly
PSQL() { "$PGB/psql" -X -v ON_ERROR_STOP=1 -At -F '|' "$@"; }
{ date -u +%FT%TZ
  PSQL -c "SELECT 'db', current_database(), 'read_only', current_setting('transaction_read_only'), 'ledger', count(*), max(name) FROM afldb_meta.schema_migrations"
  PSQL -f - <<'SQL'
SELECT 'data_issues by type/state', issue_type, CASE WHEN resolved_at IS NULL THEN 'open' ELSE 'resolved' END, count(*)
  FROM data_issues WHERE issue_type IN ('dob_conflict', 'dob_internal_conflict') GROUP BY 2, 3 ORDER BY 2, 3;
SELECT 'dob_internal_conflict total', count(*) FROM data_issues WHERE issue_type = 'dob_internal_conflict';
SELECT 'dob_internal_conflict details shapes', coalesce(string_agg(DISTINCT k, ','), '(none)')
  FROM data_issues d, LATERAL jsonb_object_keys(CASE WHEN jsonb_typeof(d.details) = 'object' THEN d.details ELSE '{}'::jsonb END) k
 WHERE d.issue_type = 'dob_internal_conflict';
SELECT 'ledger by type/decision', issue_type, decision, count(*) FROM data_issue_adjudications GROUP BY 2, 3 ORDER BY 2, 3;
SELECT 'ledger rows total', count(*) FROM data_issue_adjudications;
-- What the legacy register pass would find on this database: players with more than one register date recorded.
SELECT 'player_birth_evidence club_player_register rows', count(*) FROM player_birth_evidence WHERE evidence_type = 'club_player_register';
SELECT 'players with >1 distinct club_player_register date', count(*) FROM (
  SELECT player_id FROM player_birth_evidence WHERE evidence_type = 'club_player_register'
   GROUP BY player_id HAVING count(DISTINCT dob) > 1) x;
SELECT 'player_birth_evidence by evidence_type', evidence_type, count(*) FROM player_birth_evidence GROUP BY 2 ORDER BY 2;
SELECT 'import_batches by birth-date tool', tool, count(*) FROM import_batches
 WHERE tool IN ('enrich_birth_dates.py', 'enrich_birth_dates_from_club_lists.py', 'enrich_birth_dates_afltables.py') GROUP BY 2 ORDER BY 2;
SELECT 'players dob_disputed', count(*) FILTER (WHERE dob_disputed), 'dob null', count(*) FILTER (WHERE dob IS NULL), 'total', count(*) FROM players;
SQL
} | tee "$O/census-$L.txt"
