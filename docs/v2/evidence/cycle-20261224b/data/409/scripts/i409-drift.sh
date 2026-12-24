#!/usr/bin/env bash
# ISSUE-409, private stand-in only, after `i409-standin-run.sh to-apply` and one apply: the rollback refuses once a 2026 assignment was edited after the apply,
# changes nothing, and works again when the edit is reversed. (logs/409-drift-1.txt: the FIRST pass's plan against the since-restored database, refused: new OID.)
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; S=$W/scripts; export I409_PROFILE=standin I409_OPS=$W I409_STANDIN_ENV=$W/standin.env I409_STANDIN_ID=$W/standin.id
export PGPASSWORD; PGPASSWORD=$(cat $W/standin-pg/secrets/superuser.pw); SU="/usr/lib/postgresql/16/bin/psql -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 55931 -U afldb_v2_super"
PLAN=$(ls $W/evidence-standin/plan-*.json | tail -1); DG=$(grep -oP '^PLAN-DIGEST \K.*' $W/logs/standin/3-plan.txt)
X() { local want=$1 l=$2; shift 2; bash $S/i409-dev.sh "$@" > /tmp/i409-drift.$$ 2>&1; local rc=$?; [ $rc = $want ] && echo "CHECK PASS $l exit=$rc" || echo "CHECK FAIL $l exit=$rc want=$want"; grep -E 'REFUS|OUTCOME|STATE|STOP|nothing written|drift|differ' /tmp/i409-drift.$$ | head -3 | sed 's/^/    /'; rm -f /tmp/i409-drift.$$; }
C() { $SU -d afldb_dev -c "SELECT count(*)||' '||md5(string_agg(row(m.*)::text,'|' ORDER BY m.match_id,m.club_id)) FROM match_coaches m"; }
X 0 'state after the committed correction' state "$PLAN" present
K=$($SU -d afldb_dev -c "SELECT mc.match_id||' '||mc.club_id||' '||mc.coach_id FROM match_coaches mc JOIN matches m ON m.id=mc.match_id WHERE m.season=2026 ORDER BY 1 LIMIT 1"); read -r M CL CO <<< "$K"; [ -n "$CO" ] || { echo "CHECK FAIL no 2026 row to edit"; exit 1; }
$SU -d afldb_dev -c "UPDATE match_coaches SET coach_id=(SELECT min(id) FROM coaches WHERE id<>$CO) WHERE match_id=$M AND club_id=$CL"; B=$(C)
X 2 'rollback --commit after a later edit of one assignment' rollback "$PLAN" "$DG" ref --commit; [ "$B" = "$(C)" ] && echo "CHECK PASS nothing deleted"
$SU -d afldb_dev -c "UPDATE match_coaches SET coach_id=$CO WHERE match_id=$M AND club_id=$CL"
X 0 'rollback check once the edit is reversed' rollback "$PLAN" "$DG" ref
echo "RUN-DONE drift $(date -u +%FT%TZ)"
