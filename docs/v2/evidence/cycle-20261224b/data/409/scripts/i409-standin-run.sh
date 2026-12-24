#!/usr/bin/env bash
# ISSUE-409 rehearsal driver: the packet's phases, in order, on the private stand-in. Prints one CHECK line per expectation.
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; S=$W/scripts; L=$W/logs/standin; install -d -m 700 $L
export I409_PROFILE=standin I409_OPS=$W I409_VERIFY_PORT=55932 I409_STANDIN_ENV=$W/standin.env I409_STANDIN_ID=$W/standin.id
P() { local n=$1 want=$2; shift 2; bash $S/i409-dev.sh "$@" > $L/$n.txt 2>&1; local rc=$?; [ $rc = $want ] && echo "CHECK PASS $n exit=$rc" || { echo "CHECK FAIL $n exit=$rc want=$want"; tail -5 $L/$n.txt; }; }
has() { grep -q -- "$2" $L/$1.txt && echo "CHECK PASS $1 says '$2'" || echo "CHECK FAIL $1 lacks '$2'"; }
same() { local a b; a=$(grep -vE "^($3) " $L/$1.dig); b=$(grep -vE "^($3) " $L/$2.dig); [ "$a" = "$b" ] && echo "CHECK PASS digests $1 = $2 (except: $3)" || echo "CHECK FAIL digests $1 vs $2"; }
case "$1" in
to-apply)
  bash $S/i409-standin.sh digests > $L/0.dig
  P 1-capture 0 capture; P 2-verify 0 verify; P 3-plan 0 plan; PLAN=$(ls $W/evidence-standin/plan-*.json | tail -1)
  P 4-state 0 state $PLAN baseline
  P 5-apply-unapproved 3 apply $PLAN; has 5-apply-unapproved 'no approval'
  P 6-approve 0 approve $PLAN "stand-in rehearsal, not an owner approval" "$(date -u -d '+3 hours' +%FT%TZ)"
  bash $S/i409-standin.sh digests > $L/1.dig; same 0 1 none ;;
apply)
  PLAN=$(ls $W/evidence-standin/plan-*.json | tail -1); D=$(grep -oP '^PLAN-DIGEST \K.*' $L/3-plan.txt)
  P 7-rollback-before-apply 2 rollback $PLAN $D ref; has 7-rollback-before-apply 'not exactly this plan'
  P 8-apply 0 apply $PLAN; has 8-apply COMMITTED_VERIFIED
  P 9-state 0 state $PLAN present
  bash $S/i409-standin.sh digests > $L/2.dig; same 1 2 'match_coaches_2026|import_batches'
  P 10-apply-again 1 apply $PLAN; has 10-apply-again REFUSED_BEFORE_MUTATION
  bash $S/i409-standin.sh digests > $L/3.dig; same 2 3 none ;;
rollback)
  PLAN=$(ls $W/evidence-standin/plan-*.json | tail -1); D=$(grep -oP '^PLAN-DIGEST \K.*' $L/3-plan.txt)
  P 11-rollback-check 0 rollback $PLAN $D ref; has 11-rollback-check 'nothing written'
  bash $S/i409-standin.sh digests > $L/4.dig; same 3 4 none
  P 12-rollback-wrong-digest 2 rollback $PLAN deadbeef ref --commit
  P 13-rollback 0 rollback $PLAN $D "stand-in rehearsal" --commit; has 13-rollback 'ROLLBACK COMMITTED'
  P 14-state 0 state $PLAN baseline
  bash $S/i409-standin.sh digests > $L/5.dig; same 0 5 none
  P 15-rollback-again 2 rollback $PLAN $D ref --commit
  P 16-reapply 0 apply $PLAN; has 16-reapply COMMITTED_VERIFIED; P 17-state 0 state $PLAN present ;;
esac
awk '{print $1,$2}' $L/$(ls $L | grep dig | sort -n | tail -1) | tr '\n' ';'; echo; echo "RUN-DONE $1 $(date -u +%FT%TZ)"
