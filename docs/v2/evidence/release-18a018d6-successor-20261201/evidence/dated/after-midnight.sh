#!/usr/bin/env bash
# after-midnight.sh: waits until 00:05 AEDT on 3 Dec 2026 (13:05Z on 2 Dec), then runs the two dated harnesses at C (delta review D-002).
set -u
C=f9a386c9aa7129331a0d92cb68ed760ecd729f8f
S=/c/Users/stuar/AppData/Local/Temp/claude/7c1ddba8e80ea2f3/bfc9a84d-f170-473a-a0fe-b4c5a29bf154/scratchpad
RH=/d/dev/afldb-succ-dated-20261202/docs/v2/evidence/release-18a018d6-successor-20261201/rehearsal
T=$(date -u -d '2026-12-02T13:05:00Z' +%s)
while [ "$(date -u +%s)" -lt "$T" ]; do sleep 30; done
echo "start rehearse-d4 $(date -u +%FT%TZ)" > $S/after-midnight.status
cd "$RH" && bash rehearse-d4-run.sh $C d4reh11 > $S/d4reh11.console 2>&1; echo "caller exit $?" >> $S/d4reh11.console
echo "start d4p4 $(date -u +%FT%TZ)" >> $S/after-midnight.status
sleep 15
cd "$RH/phase4" && bash d4p4-run.sh $C d4p4r9 > $S/d4p4r9.console 2>&1; echo "caller exit $?" >> $S/d4p4r9.console
echo "done $(date -u +%FT%TZ)" >> $S/after-midnight.status
