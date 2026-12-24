#!/usr/bin/env bash
# ISSUE-409: run APPROVAL-PACKET.md's own command blocks, in order, taken from the packet text. Block 1 and block 2's `capture` line run once in the dev
# profile (a read-only dump of shared DEV); that dump becomes a private stand-in (127.0.0.1:55931), and every block from `capture` on then runs against it.
#   i409-packet-rehearse.sh <packet.md> dev|standin|restore
# Substituted, and nothing else: the ops directory, the owner's reference, the verify port, and block 5's sudo/systemctl lines (skipped, no sudo here). Superuser
# SQL goes to the stand-in's own superuser (DR_SU).
set -u -o pipefail; umask 077
W=/mnt/ssd/afldb-cycle-20261224b/data; PK=$1; export I409_VERIFY_PORT=55932
block() { python3 -I -c 'import re,sys; print(re.findall(r"```bash\n(# %s\. .*?)```" % sys.argv[2], open(sys.argv[1],encoding="utf-8").read(), re.S)[0])' "$PK" "$1" \
  | sed "s#^O=/mnt/ssd/afldb-409-dev;#O=$W;#; s#<where the owner's approval is recorded>#stand-in rehearsal, not an owner approval#; s#^sudo .*#echo 'SKIPPED (not rehearsed): service control'#; s#^systemctl .*#echo 'SKIPPED (not rehearsed): service check'#"; }
vars() { block 1 | grep -E '^(O|S)='; }        # the shell variables block 1 leaves behind
# one command at a time (a heredoc stays whole): print it, run it, print a non-zero exit code
run() { python3 -I -c '
import re, shlex, sys
out, hd = [], False
for l in sys.stdin.read().split("\n"):
    if hd:
        out[-1] += "\n" + l; hd = l != "EOF"
    elif l.strip() and not l.startswith("#"):
        out.append(l); hd = "<<EOF" in l
for c in out:
    print("echo", shlex.quote("$ " + re.sub(r"\s+# .*", "", c.split("\n")[0]))); print(c); print("rc=$?; [ $rc = 0 ] || echo \"exit=$rc\"")'; }
standin() { export I409_PROFILE=standin I409_STANDIN_ENV=$W/standin.env I409_STANDIN_ID=$W/standin.id; grep -q ':5432/' $W/standin.env && exit 9; . <(vars); }
case "$2" in
dev) unset I409_PROFILE; { block 1; block 2 | grep ' capture '; } | run > $W/blk.sh; . $W/blk.sh ;;
standin) standin; { block 2; block 3; block 4; } | run > $W/blk.sh; . $W/blk.sh
  bash $S/409/scripts/i409-negatives.sh before
  echo "== the write once more, so that the restore has something to undo"
  bash $S/409/scripts/i409-dev.sh apply "$PLAN" | grep OUTCOME; bash $S/409/scripts/i409-dev.sh state "$PLAN" present | grep VERDICT ;;
restore) standin; export DR_ENV=$W/standin.env DR_APP=$W/co PGPASSWORD; PGPASSWORD=$(cat $W/standin-pg/secrets/superuser.pw)
  export DR_SU="/usr/lib/postgresql/16/bin/psql -h 127.0.0.1 -p 55931 -U afldb_v2_super"
  N() { $DR_SU -X -At -d afldb_dev -c "SELECT 'state: 2026 coach rows '||count(*) FROM match_coaches mc JOIN matches m ON m.id=mc.match_id WHERE m.season=2026"; }
  N; block 5 | run > $W/blk.sh; . $W/blk.sh; N
  PLAN=$(ls $E/plan-*.json | head -1); bash $S/409/scripts/i409-dev.sh apply "$PLAN" | grep -E 'OUTCOME|apply exit'; N ;;
esac
echo "RUN-DONE packet $2 $(date -u +%FT%TZ)"
