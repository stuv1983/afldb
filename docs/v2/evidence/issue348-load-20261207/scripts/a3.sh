set -u -o pipefail
export LC_ALL=C
umask 077
R=/home/arm/ops/i348
ENV_FILE=/home/arm/projects/afldb/.env
PGBIN=/usr/lib/postgresql/16/bin
say() { echo "== $* $(date -u +%FT%TZ) local=$(TZ=Australia/Melbourne date +%T)"; }
halt() { unset PGPASSWORD; echo "SITTING STOP: $1"; exit "${2:-30}"; }
[ "$(hostname)" = afldb-prod ] || halt "host is $(hostname)" 3
window() {  # window <latest HHMM exclusive>
  local hm; hm=$(TZ=Australia/Melbourne date +%H%M)
  [ "$hm" -ge 2000 ] && [ "$hm" -lt "$1" ] || halt "outside the approved window (local $hm, limit $1)" 3
  echo "window OK (local $hm < $1)"
}
writers() {
  local u s
  for u in afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service afldb-backup.service afldb-backup-verify.service afldb-settle-afltables.service afldb-email-intake.service; do
    s=$(systemctl is-active "$u" 2>/dev/null); echo "unit $u ${s:-unknown}"
    case "$s" in active|activating|reloading|deactivating) halt "writer unit $u is $s" 3 ;; esac
  done
}
envval() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | sed 's/^"\(.*\)"$/\1/'; }
RE='^([a-z]+)://([^:@/]+)(:([^@]*))?@([^/:?]+)(:([0-9]+))?/([^?]+).*$'
batches() {  # read-only: running import batches and other active sessions
  local v out
  v=$(envval AFLDB_BACKUP_DATABASE_URL); [[ "$v" =~ $RE ]] || halt "backup DSN unparsable" 3
  [ "${BASH_REMATCH[2]}" = afldb_backup ] && [ "${BASH_REMATCH[8]}" = afldb_prod ] || halt "backup DSN not afldb_backup@afldb_prod" 3
  out=$(PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[5]} PGPORT=${BASH_REMATCH[7]:-5432} PGDATABASE=${BASH_REMATCH[8]} \
    PGPASSWORD=$(printf '%b' "${BASH_REMATCH[4]//\%/\\x}") PGCONNECT_TIMEOUT=10 PGAPPNAME=afldb-i348-sitting \
    PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=30000 -c lock_timeout=2000' \
    "$PGBIN/psql" -X -q -At -F '|' -v ON_ERROR_STOP=1 <<'SQL'
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'Australia/Melbourne';
SELECT 'running_batches', count(*) FROM import_batches WHERE status = 'running';
SELECT 'batch', id, tool, coalesce(target_table, ''), status, started_at, completed_at FROM import_batches ORDER BY id DESC LIMIT 3;
SELECT 'session', coalesce(usename, ''), coalesce(application_name, ''), state, count(*) FROM pg_stat_activity
 WHERE datname = current_database() AND pid <> pg_backend_pid() AND state IS DISTINCT FROM 'idle' GROUP BY 2, 3, 4 ORDER BY 2, 3, 4;
ROLLBACK;
SQL
) || { unset v BASH_REMATCH; halt "batch query failed" 4; }
  unset v BASH_REMATCH
  printf '%s\n' "$out"
  printf '%s\n' "$out" | grep -qx 'running_batches|0' || halt "a running import batch exists" 3
}
say "A3 arrival checks and staging"
window 2230
cd "$R/upload" || halt "no upload dir" 3
sha256sum -c - <<'EOF' || halt "uploaded file hash mismatch" 3
478d4f809204f329251e9f58d03f1ab8a7491cb51f710c90a5b27f51aea77afb  i348-transfer.tar
ab780939545be87ce7da97d0531b0a6f109c00fdd924f131a1c765121f9fad97  cand-f4e6c909.tar
c6a3c2806658b76cef510904a711111cc043038a7a02f23a1bf96f4d0de0c928  seal-bundle.tar
EOF
mv i348-transfer.tar "$R/in/" || halt "move tar failed" 3
mkdir -m 700 "$R/cand" && tar -xf cand-f4e6c909.tar -C "$R/cand" || halt "cand extract failed" 3
mkdir -m 700 sb && tar -xf seal-bundle.tar -C sb || halt "seal bundle extract failed" 3
P=sb/docs/v2/evidence/backlog-20261121/issue348-acquisition
cp -p "$P"/sealed/* "$R/seal/" && cp -p "$P/i348-postload-check.sh" "$R/" || halt "seal copy failed" 3
cd "$R" && sha256sum -c - <<'EOF' || halt "staged seal file hash mismatch" 3
ae742dcc1cae5f5429e1e8c6a022b27c960ab1f89761f2d90b7456d9746e1dd0  seal/draftguru-surface-digest.sql
97a3230ea2791f85b610dfbec381f7e91c904afaebc077cd7fba4ebeef6daeec  seal/expected-pre.txt
454b67e564532387c105bdd5cde882b9205558c30b81ab174e276839d1151ef0  seal/expected-post.txt
91d1da0e9f394f26df513df8e8f03835b93623867bc1cd995fa0a719754150a4  seal/guard-report-annual-html-20261122.json
2a702f554016cacc53d1de43a2e80d089309052d2d879428f9ebab93f784eb61  seal/i348-load.sh
632aefe9024253acd86e967d9285f3f81656788cc20bdbc5a893d3d3de951326  seal/i348-transfer.SHA256SUMS
cf49f6a5671155c174d60497372fbf9c1fd15fce01bd9f0d3f3dab8619e0de4e  seal/reconciliation-annual-html-20261122.json
d75def8c673664e1194b04fd2204a6ad7e44374d2272aa1250f3926feb3323bc  i348-postload-check.sh
EOF
cd "$R/cand" && sha256sum -c - <<'EOF' || halt "cand tool pins mismatch" 3
fa56694ea677c456917e889532a7dd3a4afe635fb8c4a07c5a45fb4bfe699248  tools/rebuild/draftguru/import_draftguru.py
af3874e77b9e0c7ebb0ee2fc6a9905c53df217aa802c9a194788b60b8968b21e  tools/rebuild/draftguru/reload_guard.py
6f2faa37ad44e0b8d548d71672ec33da49ba1df7f5c9e4cc1af5f7080621a046  tools/rebuild/draftguru/parse_draft_snapshot.py
9cb11d67a60b106524ca4900acf19eb4fd29acd4d36976ce0d604fac78e044f0  tools/rebuild/draftguru/draftguru-contract.json
26ca190b3f0f9c7120c506289319b75118a79305c55767f9db7540d6ef22a27c  docs/rebuild-manifests/draftguru/annual-html-20261122.json
EOF
rm -rf "$R/upload/sb"
ls -la "$R" "$R/in" "$R/seal"
say "A3 fresh pre-load backup"
writers
batches
B=/home/arm/backups/afldb-i348-preload-$(date -u +%Y%m%dT%H%M%SZ)
[ ! -e "$B" ] || halt "$B exists" 3
cd /home/arm/projects/afldb || halt "no checkout" 3
bash tools/maintenance/backup.sh --dir "$B" --keep 1000; brc=$?
echo "backup_rc=$brc"; [ "$brc" = 0 ] || halt "backup.sh failed rc $brc" 3
cd "$B" && for f in afldb_prod-*.dump; do sha256sum "$f" > "$f.sha256"; done
ls -la "$B"; cat "$B"/*.sha256
echo "BACKUP_DIR=$B"
say "A3 done"
