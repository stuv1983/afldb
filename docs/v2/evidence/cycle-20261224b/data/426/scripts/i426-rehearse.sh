#!/usr/bin/env bash
# AFLDB-ISSUE-426: rehearse i426-preserve.sh on a PRIVATE database (afldb_v2_i426_test, 127.0.0.1:55931) with SYNTHETIC players, dates and decisions.
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; P=$W/scripts/i426-preserve.sh; E=$W/hostev/426; rm -rf "$E"; install -d -m 700 "$E"; export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export PGPASSWORD; PGPASSWORD=$(cat $W/standin-pg/secrets/superuser.pw); SU="/usr/lib/postgresql/16/bin/psql -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 55931 -U afldb_v2_super"
OLD=$($SU -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'afldb_dev_replaced_%' ORDER BY 1 LIMIT 1"); [ -n "$OLD" ] || { echo 'no replaced copy to use'; exit 1; }; $SU -d postgres -c 'DROP DATABASE IF EXISTS afldb_v2_i426_test' -c "ALTER DATABASE $OLD RENAME TO afldb_v2_i426_test"
export I426_DB=afldb_v2_i426_test I426_ENV=$E/env; grep '^AFLDB_BACKUP' $W/standin.env | sed 's#/afldb_dev$#/afldb_v2_i426_test#' > $I426_ENV
X() { local want=$1 label=$2; shift 2; "$@" > "$E/out.txt" 2>&1; local rc=$?; [ $rc = $want ] && echo "CHECK PASS $label exit=$rc" || echo "CHECK FAIL $label exit=$rc want=$want"; [ -n "${SHOW:-}" ] && sed 's/^/    /' "$E/out.txt"; [ $rc = 2 ] && grep STOP "$E/out.txt" | sed 's/^/    /'; return 0; }
D="-d afldb_v2_i426_test"
SHOW=1 X 0 'count, empty type' bash $P count
X 0 'export, empty type' bash $P export $E/empty; SHOW=1 X 0 'verify, empty type: no decision to preserve' bash $P verify $E/empty
I426_DB=afldb_prod X 2 'another database than the one named' bash $P count
$SU $D <<'SQL' || { echo 'CHECK FAIL fixture seeding'; exit 1; }
BEGIN;
INSERT INTO players (display_name, sort_name, search_name, slug, given_name, surname, dob, dob_confidence, dob_disputed)
 SELECT 'I426 Fixture '||n, 'Fixture '||n||', I426', 'i426 fixture '||n, 'i426-fixture-'||n, 'I426', 'Fixture '||n, CASE WHEN n<>2 THEN date '1950-01-01'+n END, (CASE WHEN n<>2 THEN 'sourced' ELSE 'unknown' END)::value_confidence, n<4 FROM generate_series(1,6) n;
INSERT INTO external_identities (source_id, external_id, player_id, status, match_method) SELECT (SELECT id FROM sources WHERE key='afltables'), 'players/Z/I426_'||id||'.html', id, 'unique', 'afltables_profile_url' FROM players WHERE slug LIKE 'i426-fixture-%';
INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, is_active, admin_user_id) SELECT 'players', 'afltables:players/Z/I426_'||id||'.html', 'birth', '{"dob":"1950-01-06"}', true, (SELECT min(id) FROM auth_users) FROM players WHERE slug='i426-fixture-5';
INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, resolved_at, resolution)
 SELECT 'player', p.id, 'dob_internal_conflict', 'warning', 'synthetic fixture', f.details::jsonb, f.res_at, f.res FROM (VALUES
  ('i426-fixture-1', '{"dates":["1950-01-02","1950-02-02"]}', NULL::timestamptz, NULL),
  ('i426-fixture-2', '{"version":2,"dates":["1950-03-03","1950-04-04"],"occurrences":{"1950-03-03":1,"1950-04-04":2},"existing_at_detection":null}', NULL, NULL),
  ('i426-fixture-3', '{"version":2,"dates":["1950-01-04","1950-05-05"],"reopened":{"reason":"second look"}}', '2026-06-01T00:00:00Z', 'kept, later reopened'),
  ('i426-fixture-3', '{"version":2,"dates":["1950-01-04","1950-05-05"],"reopened_from":"x"}', NULL, NULL),
  ('i426-fixture-4', '{"version":2,"dates":["1950-01-05","1950-06-06"]}', '2026-06-02T00:00:00Z', E'checked:\tkeep the stored date\nclub history p. 12 — “verified”'),
  ('i426-fixture-5', '{"version":2,"dates":["1950-01-06","1950-07-07"]}', '2026-06-03T00:00:00Z', 'date corrected through the data editor')) f(slug,details,res_at,res) JOIN players p ON p.slug=f.slug;
COMMIT;
SQL
SHOW=1 X 0 'count, 3 open and 3 resolved' bash $P count
X 0 'export' bash $P export $E/one; SHOW=1 X 3 'verify: resolved decisions stop the promotion' bash $P verify $E/one
grep -q 'internal_open 3 internal_resolved 3 of_which_reopened 1 version_1 1' $E/one/counts.txt && echo "CHECK PASS counts exact" || echo "CHECK FAIL counts"
python3 -I - $E/one <<'PY'
import json,sys
r=[json.loads(l) for l in open(sys.argv[1]+'/issues.jsonl',encoding='utf-8')]
by={x['player']['slug'][-1]+('o' if x['issue']['resolved_at'] is None else 'r'):x for x in r}
print('CHECK PASS' if '\n' in by['4r']['issue']['resolution'] and '“verified”' in by['4r']['issue']['resolution'] else 'CHECK FAIL','the reason survives byte for byte (tab, newline, quotes)')
print('CHECK PASS' if len(by['5r']['overrides'])==1 and by['4r']['overrides']==[] else 'CHECK FAIL','an override of the same player is carried beside the decision')
print('CHECK PASS' if all(len(x['identities'])==1 for x in r) else 'CHECK FAIL','every record names the durable source identity')
PY
[ "$(stat -c '%a' $E/one $E/one/*| sort -u | tr '\n' ' ')" = '600 700 ' ] && echo "CHECK PASS modes 700/600" || echo "CHECK FAIL modes"
X 2 'a second export into the same directory' bash $P export $E/one
cp -a $E/one $E/tamper; sed -i 's/second look/third look/' $E/tamper/issues.jsonl; X 2 'verify after a file was altered' bash $P verify $E/tamper
(cd $E/tamper && sha256sum counts.txt issues.jsonl decisions.tsv > SHA256SUMS); X 2 'verify after a file and its sum were altered' bash $P verify $E/tamper
cp -a $E/one $E/mode; chmod 644 $E/mode/issues.jsonl; X 2 'verify with a world-readable file' bash $P verify $E/mode
# the read-only session itself: the backup role cannot write even if asked
( . $I426_ENV; re='://([^:]+):([^@]*)@'; [[ $AFLDB_BACKUP_DATABASE_URL =~ $re ]]; printf -v PGPASSWORD '%b' "${BASH_REMATCH[2]//\%/\\x}"; export PGPASSWORD
  m=$(psql -X -q -h 127.0.0.1 -p 55931 -U afldb_backup $D -c "DELETE FROM data_issues" 2>&1); echo "$m" | grep -q 'permission denied for table' && echo "CHECK PASS the backup role cannot delete" || echo "CHECK FAIL backup role write: $m" )
# the owner's dispositions: a sheet outside the export, the export unchanged, and the second export before the freeze
N=$E/dispositions/sheet.tsv; fill() { python3 -I - "$1" "$2" <<'PY'
import sys
L = open(sys.argv[1], encoding='utf-8').read().split('\n'); want = sys.argv[2].split(',')
for n, w in enumerate(want, 1):
    c = L[n].split('\t'); c[2:] = [w, 'synthetic owner note ' + str(n)] if w else ['', '']; L[n] = '\t'.join(c)
open(sys.argv[1], 'w', encoding='utf-8').write('\n'.join(L))
PY
}
X 2 'a sheet inside the export directory' bash $P sheet $E/one $E/one/sheet.tsv
SHOW=1 X 0 'sheet for the 3 decisions' bash $P sheet $E/one $N
X 2 'sheet over an existing one' bash $P sheet $E/one $N
SHOW=1 X 2 'check with the sheet still empty' bash $P check $E/one $N
fill $N kept,changed,; SHOW=1 X 2 'check with one line left empty' bash $P check $E/one $N
fill $N kept,changed,closed; SHOW=1 X 0 'check with every line filled in' bash $P check $E/one $N
SHOW=1 X 3 'verify after the dispositions: still verified, exit 3 is final' bash $P verify $E/one
X 0 'second export, before the freeze' bash $P export $E/two; X 3 'verify the second export' bash $P verify $E/two
SHOW=1 X 0 'the same sheet carries over to the second export' bash $P check $E/two $N
$SU $D -c "UPDATE data_issues SET resolved_at='2026-06-05T00:00:00Z', resolution='decided between the two exports' WHERE id=(SELECT min(id) FROM data_issues WHERE issue_type='dob_internal_conflict' AND resolved_at IS NULL)" -c "UPDATE data_issues SET resolution='kept, reason reworded' WHERE issue_type='dob_internal_conflict' AND resolution='kept, later reopened'"
X 0 'third export after a new and a changed decision' bash $P export $E/three; SHOW=1 X 2 'the old sheet no longer passes: one new, one changed' bash $P check $E/three $N
$SU $D -c "UPDATE data_issues SET resolved_at=NULL, resolution=NULL WHERE issue_type='dob_internal_conflict' AND resolution='decided between the two exports'" -c "UPDATE data_issues SET resolution='kept, later reopened' WHERE resolution='kept, reason reworded'"
sed 's/^[0-9]*\t/999999\t/;1s/.*/issue_id\tdecision_sha256\tdisposition\treference/' $N > $E/foreign.tsv; X 2 'a sheet of other issues' bash $P check $E/one $E/foreign.tsv
B=$($SU $D -c "SELECT md5(string_agg(row(d.*)::text,'|' ORDER BY id)) FROM data_issues d")
$SU $D -c "UPDATE data_issues SET resolution='changed afterwards' WHERE issue_type='dob_internal_conflict' AND resolution LIKE 'date corrected%'"; X 2 'verify after a decision changed in the database' bash $P verify $E/one
$SU $D -c "UPDATE data_issues SET resolution='date corrected through the data editor' WHERE resolution='changed afterwards'"; X 3 'verify again once it is put back' bash $P verify $E/one
[ "$B" = "$($SU $D -c "SELECT md5(string_agg(row(d.*)::text,'|' ORDER BY id)) FROM data_issues d")" ] && echo "CHECK PASS the tool changed no data_issues row"
# the promotion's effect on the type (all rows gone): the export still holds every decision
$SU $D -c "DELETE FROM data_issues WHERE issue_type='dob_internal_conflict'"; X 2 'verify after the rows are gone reports it (the export itself is intact)' bash $P verify $E/one
(cd $E/one && sha256sum -c --quiet SHA256SUMS) && echo "CHECK PASS export intact after the rows are gone: $(($(wc -l < $E/one/decisions.tsv)-1)) decisions, $(wc -l < $E/one/issues.jsonl) records"
SHOW=1 X 0 'check still passes on the intact export' bash $P check $E/one $N
echo "RUN-DONE 426 $(date -u +%FT%TZ)"
