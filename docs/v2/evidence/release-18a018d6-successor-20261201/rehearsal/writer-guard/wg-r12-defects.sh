#!/usr/bin/env bash
# wg-r12-defects.sh WS (ISSUE-351, C8 r13): shows on the unchanged C8 r12 files (ced65701) the defect of the writer guard that part 6 of the external review names (R12-02), before it was corrected.
# WS holds the r12 scripts as "scripts", with a cluster of wg-setup.sh. "SHOWN" = the defect happens. The backup tools (R12-01, R12-03) have their own runs with the r12 tools.
WS=${1:?WS}; H=$(cd "$(dirname "$0")" && pwd); . "$H/wg-lib.sh"; NS_=0; NN=0
[ "$(sha256sum < "$S/SHA256SUMS" | cut -c1-16)" = 5cb72dbbde7864b5 ] || die "these are not the scripts of C8 r12"
(cd "$S" && sha256sum -c --strict --quiet SHA256SUMS) || die "the scripts differ from their manifest"
d() { local n=$1; shift; if "$@"; then NS_=$((NS_+1)); echo "WGD SHOWN $n"; else NN=$((NN+1)); echo "WGD NOT-SHOWN $n"; printf '%s\n' "$OUT" | tail -n 8 | sed 's/^/   | /'; fi; }
echo "== wg-r12-defects $(date -u +%FT%TZ) scripts $(sha256sum < "$S/SHA256SUMS" | cut -c1-16)"
clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); serve_old; D=$F/guard/lift-LIFT-1.txt
printf 'I LIFT release=3439bb3f3c5e token=%s ledger=119 serving=%s decision=LIFT-1 until=%s\n' "$K" "$OLD" "$(date -u -d '+1 hour' +%FT%TZ)" > "$D"
hook "$(late_open 90)" lift "$K" LIFT-1; d "the control: the answer to the lift is lost: UNKNOWN, with the steps" is 4 "Only two such answers in a row mean that it did not arrive"
late_running || die "the original transaction is not open in the server"
sleep 30; g state; d "R12-02: first look, half a minute later: SUSPENDED, exit 0, while the original is still open" eval 'is 0 "WG STATE SUSPENDED" && late_running'
g set 119; d "R12-02: set 119 in between: nothing is written, RESULT SET, and the original is still open" eval 'is 0 "already set" "WG RESULT SET" && late_running'
sleep 30; g state; d "R12-02: second look, half a minute after that: SUSPENDED again: the steps call the lift not arrived" eval 'is 0 "WG STATE SUSPENDED" && late_running'
late_over; d "R12-02: ... and then it arrives: the role is open" [ "$(login)" = t ]; g state; d "R12-02: ... by that very lift" is 4 "WG EXCEPTION decision=LIFT-1"
g set 119; K=$(tok); serve_new; aged; status_pass "$NEW" $INVN
hook "$(late_open 20)" clear accepted "$K" "$NEW" $INVN "$(ev)"; d "the answer to a clear is lost: UNKNOWN, \"run state in half a minute\"" is 4 "run state in half a minute"
g state; d "R12-02: state after that clear: SUSPENDED, exit 0, while it is still open" eval 'is 0 "WG STATE SUSPENDED" && late_running'; late_over; d "R12-02: ... and then it arrives: the role is open" role "$OFF"
hold_off; unguard; echo "WGD RESULT r12 defects: $NS_ shown, $NN not shown"; [ $NN = 0 ]
