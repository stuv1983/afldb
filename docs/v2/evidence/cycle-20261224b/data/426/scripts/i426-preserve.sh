#!/usr/bin/env bash
# AFLDB-ISSUE-426: count and preserve every `dob_internal_conflict` row before the first rebuild-and-promotion. OPERATOR-RUN, READ-ONLY on the database:
# afldb_backup, default_transaction_read_only=on asserted, one REPEATABLE READ READ ONLY transaction. It writes files only, on the database host only.
#   i426-preserve.sh count             counts only (no name, date or reason): safe to report
#   i426-preserve.sh export <newdir>   counts.txt, issues.jsonl (one complete record per issue), decisions.tsv (resolved rows, disposition to fill in), SHA256SUMS
#   i426-preserve.sh verify <dir>      modes, sums, internal consistency, and a second read of the database that must equal the export
# exit 0 = OK; 2 = STOP (a refusal, or the export does not verify); 3 = verified, but resolved decisions exist and need the owner before any promotion.
# I426_DB = the one database accepted (default afldb_prod); I426_ENV = the env file holding AFLDB_BACKUP_DATABASE_URL (default ~/projects/afldb/.env).
set -u -o pipefail; umask 077
DB=${I426_DB:-afldb_prod}; ENVF=${I426_ENV:-$HOME/projects/afldb/.env}
stop() { echo "STOP: $*" >&2; exit 2; }
sql() { local d re='^postgres(ql)?://([^:/@]+):([^@]*)@([^:/]+):?([0-9]*)/([^?]+)'
  d=$(grep -m1 '^AFLDB_BACKUP_DATABASE_URL=' "$ENVF" 2>/dev/null | cut -d= -f2-); d=${d%\"}; d=${d#\"}; [[ $d =~ $re ]] || stop "AFLDB_BACKUP_DATABASE_URL missing or not a postgres DSN"
  [ "${BASH_REMATCH[6]}" = "$DB" ] || stop "the DSN names another database than $DB"
  ( printf -v PGPASSWORD '%b' "${BASH_REMATCH[3]//\%/\\x}"; export PGPASSWORD PGUSER="${BASH_REMATCH[2]}" PGHOST="${BASH_REMATCH[4]}" PGPORT="${BASH_REMATCH[5]:-5432}" PGDATABASE="$DB"
    export PGOPTIONS='-c default_transaction_read_only=on -c TimeZone=UTC -c DateStyle=ISO'; psql -X -q -At -v ON_ERROR_STOP=1 "$@" ); }
COUNTS="SELECT 'database '||current_database()||' read_only '||current_setting('transaction_read_only')||' ledger '||(SELECT max(name) FROM afldb_meta.schema_migrations);
SELECT 'players '||count(*)||' with_legacy_player_id '||count(legacy_player_id) FROM players;
SELECT 'internal_open '||count(*) FILTER (WHERE resolved_at IS NULL)||' internal_resolved '||count(*) FILTER (WHERE resolved_at IS NOT NULL)||' of_which_reopened '||count(*) FILTER (WHERE resolved_at IS NOT NULL AND coalesce(details ? 'reopened',false))||' version_1 '||count(*) FILTER (WHERE details->>'version' IS DISTINCT FROM '2') FROM data_issues WHERE issue_type='dob_internal_conflict';
SELECT 'internal_players '||count(DISTINCT entity_id)||' also_open_dob_conflict '||count(DISTINCT entity_id) FILTER (WHERE EXISTS (SELECT 1 FROM data_issues c WHERE c.issue_type='dob_conflict' AND c.entity_type='player' AND c.entity_id=d.entity_id AND c.resolved_at IS NULL))||' player_missing '||count(DISTINCT entity_id) FILTER (WHERE NOT EXISTS (SELECT 1 FROM players p WHERE p.id=d.entity_id)) FROM data_issues d WHERE issue_type='dob_internal_conflict';
SELECT 'register_evidence_rows '||count(*) FROM player_birth_evidence WHERE evidence_type='club_player_register';"
ROWS="SELECT json_build_object('issue', to_jsonb(d),
  'player', (SELECT jsonb_build_object('id',p.id,'slug',p.slug,'display_name',p.display_name,'legacy_player_id',p.legacy_player_id,'dob',p.dob,'dob_confidence',p.dob_confidence,'dob_disputed',p.dob_disputed,'dob_evidence_id',p.dob_evidence_id,'birth_year',p.birth_year,'birth_year_min',p.birth_year_min,'birth_year_max',p.birth_year_max,'birth_year_confidence',p.birth_year_confidence) FROM players p WHERE p.id=d.entity_id),
  'identities', coalesce((SELECT jsonb_agg(jsonb_build_object('source',s.key,'external_id',x.external_id,'status',x.status,'match_method',x.match_method) ORDER BY x.id) FROM external_identities x JOIN sources s ON s.id=x.source_id WHERE x.player_id=d.entity_id),'[]'),
  'birth_evidence', coalesce((SELECT jsonb_agg(to_jsonb(e)||jsonb_build_object('source',s.key) ORDER BY e.id) FROM player_birth_evidence e JOIN sources s ON s.id=e.source_id WHERE e.player_id=d.entity_id),'[]'),
  'overrides', coalesce((SELECT jsonb_agg(to_jsonb(o) ORDER BY o.id) FROM data_overrides o WHERE o.entity_type='players' AND o.entity_key IN (SELECT s.key||':'||x.external_id FROM external_identities x JOIN sources s ON s.id=x.source_id WHERE x.player_id=d.entity_id)),'[]'),
  'edits', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.id) FROM data_edits e WHERE (e.table_name='players' AND e.row_id=d.entity_id) OR (e.table_name='data_issues' AND e.row_id=d.id)),'[]'),
  'other_dob_issues', coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM data_issues c WHERE c.issue_type='dob_conflict' AND c.entity_type='player' AND c.entity_id=d.entity_id),'[]'))::text
  FROM data_issues d WHERE d.issue_type='dob_internal_conflict' ORDER BY d.id;"
SHEET="SELECT 'issue_id'||E'\t'||'player_id'||E'\t'||'slug'||E'\t'||'reopened'||E'\t'||'resolved_at'||E'\t'||'resolution'||E'\t'||'owner_disposition';
SELECT d.id||E'\t'||d.entity_id||E'\t'||coalesce(p.slug,'')||E'\t'||coalesce(d.details ? 'reopened',false)||E'\t'||d.resolved_at||E'\t'||regexp_replace(coalesce(d.resolution,''),'[[:cntrl:]]+',' ','g')||E'\t' FROM data_issues d LEFT JOIN players p ON p.id=d.entity_id WHERE d.issue_type='dob_internal_conflict' AND d.resolved_at IS NOT NULL ORDER BY d.id;"
guard="DO \$\$ BEGIN IF current_setting('transaction_read_only')<>'on' THEN RAISE EXCEPTION 'session is not read-only'; END IF; END \$\$;"
dump() { sql <<SQL
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
$guard
\\o $1/counts.txt
$COUNTS
\\o $1/issues.jsonl
$ROWS
\\o $1/decisions.tsv
$SHEET
\\o
ROLLBACK;
SQL
}
n() { grep -oP "(^| )$2 \K[0-9]+" "$1/counts.txt"; }
consistent() { local o r; o=$(n "$1" internal_open); r=$(n "$1" internal_resolved); [ -n "$o" ] && [ -n "$r" ] || stop "counts.txt is unreadable"
  python3 -I - "$1" "$o" "$r" <<'PY' || stop "issues.jsonl, decisions.tsv and counts.txt disagree"
import json, sys
d, o, r = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
rows = [json.loads(x) for x in open(d + '/issues.jsonl', encoding='utf-8')]
keys = {'issue', 'player', 'identities', 'birth_evidence', 'overrides', 'edits', 'other_dob_issues'}
res = {str(x['issue']['id']) for x in rows if x['issue']['resolved_at'] is not None}
sheet = [l.split('\t') for l in open(d + '/decisions.tsv', encoding='utf-8').read().splitlines()][1:]
ok = all(set(x) == keys and x['issue']['issue_type'] == 'dob_internal_conflict' for x in rows) and len(rows) == o + r and len(res) == r \
  and len({x['issue']['id'] for x in rows}) == len(rows) and {s[0] for s in sheet} == res and len(sheet) == r and all(len(s) == 7 for s in sheet)
sys.exit(0 if ok else 1)
PY
}
case "${1:-}" in
count) sql <<< "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; $guard $COUNTS ROLLBACK;" || stop "count failed" ;;
export) [ $# = 2 ] || stop "export <newdir>"; case "$2" in /*) ;; *) stop "give an absolute directory" ;; esac
  [ -e "$2" ] && stop "$2 exists: every export gets its own directory"; install -d -m 700 "$2" || stop mkdir
  dump "$2" || stop "export failed; $2 is incomplete and must not be used"; consistent "$2"
  (cd "$2" && sha256sum counts.txt issues.jsonl decisions.tsv > SHA256SUMS) || stop sums; cat "$2/counts.txt"; echo "EXPORT-OK $2 (now run verify)" ;;
verify) [ $# = 2 ] && [ -d "$2" ] || stop "verify <dir>"; cd "$2" || stop cd
  [ "$(stat -c %a .)" = 700 ] && [ -z "$(find . -type f ! -perm 600)" ] || stop "modes must be 700 (directory) and 600 (files)"
  sha256sum -c --quiet SHA256SUMS || stop "a file changed after the export"; consistent .
  T=$(mktemp -d) || stop mktemp; trap 'rm -rf "$T"' EXIT; dump "$T" || stop "second read failed"
  for f in counts.txt issues.jsonl decisions.tsv; do cmp -s "$f" "$T/$f" || stop "$f differs from the database now: something changed since the export. Export again and find out what wrote"; done
  r=$(n . internal_resolved); echo "VERIFY-OK $(tail -n +3 counts.txt | head -1)"
  [ "$r" = 0 ] || { echo "RESOLVED DECISIONS EXIST ($r): no promotion until every row of decisions.tsv has an owner disposition"; exit 3; } ;;
*) sed -n '4,8p' "$0"; exit 2 ;;
esac
