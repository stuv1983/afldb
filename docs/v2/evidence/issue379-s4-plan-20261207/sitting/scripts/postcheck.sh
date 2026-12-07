set -u -o pipefail
export LC_ALL=C
umask 077
# ISSUE-379 post-S4 READ-ONLY check (owner-authorised 7 Dec 2026). Writes nothing on the host or in the database.
R=/home/arm/ops/i379-s4-plan-20261207
C=$R/code2
W=$R/s4x
ENV_FILE=/home/arm/projects/afldb/.env
PY=/home/arm/projects/afldb/.venv/bin/python
PGBIN=/usr/lib/postgresql/16/bin
SEAL=/home/arm/ops/i348/seal
say() { echo "== $* $(date -u +%FT%TZ) local=$(TZ=Australia/Melbourne date +%T)"; }
halt() { echo "CHECK STOP: $1"; exit "${2:-30}"; }
[ "$(hostname)" = afldb-prod ] || halt "host is $(hostname)" 3
envval() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | sed 's/^"\(.*\)"$/\1/'; }
RE='^([a-z]+)://([^:@/]+)(:([^@]*))?@([^/:?]+)(:([0-9]+))?/([^?]+).*$'
ro() {
  local v; v=$(envval AFLDB_BACKUP_DATABASE_URL); [[ "$v" =~ $RE ]] || halt "backup DSN unparsable" 3
  [ "${BASH_REMATCH[2]}" = afldb_backup ] && [ "${BASH_REMATCH[8]}" = afldb_prod ] || halt "backup DSN not afldb_backup@afldb_prod" 3
  PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[5]} PGPORT=${BASH_REMATCH[7]:-5432} PGDATABASE=${BASH_REMATCH[8]} \
    PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}") PGCONNECT_TIMEOUT=10 PGAPPNAME=afldb-i379-s4-postcheck \
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=120000 -c lock_timeout=2000' \
    "$PGBIN/psql" -X -q -At -F '|' -v ON_ERROR_STOP=1 "$@"
}

say "post-S4 read-only check"
echo "-- writer units (information)"
for u in afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service afldb-backup.service afldb-backup-verify.service afldb-settle-afltables.service afldb-email-intake.service; do
  echo "unit $u $(systemctl is-active "$u" 2>/dev/null)"
done

echo "-- staged pins (hash only)"
(cd "$R" && sha256sum -c - <<'EOF') || echo "PIN MISMATCH"
bc236f287173e788babcd763d5f4fed6e2c5b76e51a3d43b0e22365c5df2f813  c54dc198-tools2.tar
2d09dacd199f2d9cddc506741f93d5cd667af5c99ca6d84e1d2f64794426987c  code2/tools/rebuild/draftguru/repair_brisbane_clubs.py
261e75e89f3551e324b29a7b690568afba11e3b25ac45bb9d1ad6c5c02d5b764  code2/tools/rebuild/draftguru/import_draftguru.py
1d3e38ffe45ee4c648d548f94d837710525843234348c51232a0dbd990269bca  code2/tools/rebuild/draftguru/draftguru-contract.json
EOF

echo "-- s4x files changed after the 22:00 sitting (expect none)"
find "$W" -newer "$W/digest-after.txt" -print
echo "(end)"

echo "-- batches and rows"
ro <<'SQL' || halt "read-only query failed" 4
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'Australia/Melbourne';
SELECT 'running_batches', count(*) FROM import_batches WHERE status = 'running';
SELECT 'max_batch', max(id) FROM import_batches;
SELECT 'batch_since_119', id, tool, coalesce(target_table, ''), status, started_at, completed_at FROM import_batches WHERE id >= 119 ORDER BY id;
SELECT 'repair_batches', count(*), string_agg(id::text, ',' ORDER BY id) FROM import_batches WHERE tool = 'repair_brisbane_clubs.py';
SELECT 'brisbane', coalesce(club_id::text, 'NULL'), count(*) FROM draft_picks WHERE club_name_raw = 'Brisbane' GROUP BY 2 ORDER BY 2;
SELECT 'null_ids', string_agg(id::text, ',' ORDER BY id) FROM draft_picks WHERE club_name_raw = 'Brisbane' AND club_id IS NULL;
SELECT 'picks_total', count(*) FROM draft_picks;
SELECT 'protected', id, coalesce(club_id::text, 'NULL') FROM draft_picks WHERE id IN (6823, 6824, 6826) ORDER BY id;
ROLLBACK;
SQL

echo "-- draft_picks snapshot vs the sitting's snap-post.txt"
NOW=$(ro -c "BEGIN READ ONLY; SELECT id, coalesce(club_id::text, 'N'), md5((to_jsonb(d) - 'club_id')::text) FROM draft_picks d ORDER BY id; ROLLBACK;" | sha256sum | cut -d' ' -f1) || halt "snapshot failed" 4
THEN=$(sha256sum "$W/snap-post.txt" | cut -d' ' -f1)
echo "snapshot now  $NOW"
echo "snap-post.txt $THEN"
[ "$NOW" = "$THEN" ] && echo "SNAPSHOT: IDENTICAL" || echo "SNAPSHOT: DIFFERS"

echo "-- ISSUE-348 surface digest vs the sitting's digest-after.txt"
if diff <(ro -f "$SEAL/draftguru-surface-digest.sql") "$W/digest-after.txt"; then echo "DIGEST: IDENTICAL"; else echo "DIGEST: DIFFERS"; fi

say "repair verify (tool's own READ ONLY transaction, session default read-only)"
V=$(envval AFLDB_IMPORT_DATABASE_URL)
[[ "$V" =~ $RE ]] && [ "${BASH_REMATCH[2]}" = afldb_import ] && [ "${BASH_REMATCH[8]}" = afldb_prod ] || halt "import DSN not afldb_import@afldb_prod" 3
(cd "$C" && AFLDB_IMPORT_DATABASE_URL="$V" PGAPPNAME=afldb-i379-s4-postcheck PGCONNECT_TIMEOUT=10 \
  PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=120000 -c lock_timeout=5000' PYTHONDONTWRITEBYTECODE=1 \
  "$PY" tools/rebuild/draftguru/repair_brisbane_clubs.py verify --expect-database afldb_prod)
echo "verify rc=$?"
unset V
say "post-S4 check done"
