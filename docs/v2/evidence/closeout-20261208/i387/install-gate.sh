#!/bin/bash
# ISSUE-387 install gate (read-only). Run on streamanator as arm after the 9 Dec 2026 03:10 AEDT off-host pull.
# Prints GO only when installing deploy/afldb-settle-check.sh (8e3afb35...) would not alarm on its first run:
#   G1  the installed kit is still the old kit (c6467ff4...) and no .pre-387 copy exists yet
#   G2  offhost-pull.log has an END rc=0 for a run started on or after FROM (default the 9 Dec 03:10 AEDT run, 2026-12-08T16:00Z)
#       and no END with rc other than 0 after it
#   G3  that run VERIFIED the 9 Dec dump (afldb_prod-20261209-*.dump)
#   G4  the newest END rc=0 is under 24 h old now (the new script alarms past 26 h; 2 h of margin)
#   G5  the last settle-check.log line is under 90 min old (the new script alarms past 120 min)
#   G6  the minute is not 15-19 (the :17 cron run)
# Reported, not gating: whether the 8 Dec dump was backfilled (ISSUE-352 observation) and any alarms.log entry after AFTER.
# Writes nothing. Exit 0 = GO, 1 = NO-GO.
set -u
O=${AFLDB_OPS_DIR:-/home/arm/afldb-ops}
FROM=${FROM:-2026-12-08T16:00:00Z}
AFTER=${AFTER:-2026-12-07T23:33:13Z}   # last alarms.log read in the 8 Dec probe
OLD_SHA=c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896
PULL=$O/state/offhost-pull.log
now=$(date -u +%s); from_s=$(date -u -d "$FROM" +%s)
go=1
say() { printf '%-4s %s\n' "$1" "$2"; [ "$1" = PASS ] || [ "$1" = INFO ] || go=0; }

sha=$(sha256sum < "$O/afldb-settle-check.sh" | cut -d' ' -f1)
if [ "$sha" = "$OLD_SHA" ] && [ ! -e "$O/state/afldb-settle-check.sh.pre-387" ]; then say PASS "G1 installed kit is the old kit ($sha)"
else say FAIL "G1 installed kit $sha, pre-387 copy $( [ -e "$O/state/afldb-settle-check.sh.pre-387" ] && echo present || echo absent)"; fi

run=''; bad=''
while read -r ts _ r rc; do
  t=$(date -u -d "$ts" +%s 2>/dev/null) || continue
  [ "$t" -ge "$from_s" ] || continue
  if [ "$rc" = rc=0 ]; then run=${r#run=}; good_ts=$ts; else bad="$bad $ts:$rc"; fi
done < <(grep -E '^[0-9TZ:-]+ END run=[^ ]+ rc=[0-9]+$' "$PULL")
if [ -n "$run" ] && [ -z "$bad" ]; then say PASS "G2 pull run $run END rc=0 at $good_ts"
else say FAIL "G2 good run since $FROM: '${run:-none}'; failed ENDs:${bad:- none}"; fi

if [ -n "$run" ] && grep -qE " VERIFIED run=$run dump=afldb_prod-20261209-[0-9]{6}\.dump " "$PULL"; then
  say PASS "G3 $(grep -oE "dump=afldb_prod-20261209-[0-9]{6}\.dump sha256=[0-9a-f]{12}" "$PULL" | tail -n 1)"
else say FAIL "G3 no VERIFIED afldb_prod-20261209-*.dump in run '${run:-none}'"; fi

last=$(grep -E '^[0-9TZ:-]+ END run=[^ ]+ rc=0$' "$PULL" | tail -n 1 | cut -d' ' -f1)
age=$(( now - $(date -u -d "${last:-1970-01-01T00:00:00Z}" +%s) ))
if [ "$age" -lt 86400 ]; then say PASS "G4 newest good pull $last, $((age/3600)) h old"; else say FAIL "G4 newest good pull ${last:-none}, $((age/3600)) h old"; fi

sl=$(tail -n 1 "$O/state/settle-check.log"); st=$(date -u -d "${sl%% *}" +%s 2>/dev/null || echo 0)
if [ $((now - st)) -lt 5400 ]; then say PASS "G5 last settle line $((  (now - st) / 60 )) min old: $sl"; else say FAIL "G5 last settle line: $sl"; fi

m=$(date -u +%M); m=${m#0}
if [ "$m" -ge 15 ] && [ "$m" -le 19 ]; then say FAIL "G6 minute :$m is inside :15-:19"; else say PASS "G6 minute :$m"; fi

if [ -n "$run" ] && grep -qE " VERIFIED run=[^ ]+ dump=afldb_prod-20261208-[0-9]{6}\.dump " "$PULL"; then
  say INFO "352: 8 Dec dump backfilled ($(grep -oE "dump=afldb_prod-20261208-[0-9]{6}\.dump" "$PULL" | tail -n 1))"
else say INFO "352: 8 Dec dump NOT in the off-host copy (record under ISSUE-352; does not gate 387)"; fi
a_s=$(date -u -d "$AFTER" +%s)
n=$(grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8}Z' "$O/state/alarms.log" | while read -r t; do [ "$(date -u -d "$t" +%s)" -gt "$a_s" ] && echo x; done | wc -l)
say INFO "alarms.log entries after $AFTER: $n (each one needs reading before install)"

[ "$go" -eq 1 ] && { echo "VERDICT GO"; exit 0; }
echo "VERDICT NO-GO"; exit 1
