#!/usr/bin/env bash
# wg-r9-defects.sh WS (ISSUE-351, C8 r10): shows on the unchanged C8 r9 files (e8ca2ffb) the defects that part 3 of the external review names, before they were corrected.
# WS holds the r9 scripts as "scripts", with a cluster of wg-setup.sh. "SHOWN" = the defect happens. Against r10 the suites of r10 are the test. The volume tool (R9-06) has its own run.
WS=${1:?WS}; H=$(cd "$(dirname "$0")" && pwd); . "$H/wg-lib.sh"; NS_=0; NN=0
[ "$(sha256sum < "$S/SHA256SUMS" | cut -c1-16)" = aba223f675eb9d57 ] || die "these are not the scripts of C8 r9"
d() { local n=$1; shift; if "$@"; then NS_=$((NS_+1)); echo "WGD SHOWN $n"; else NN=$((NN+1)); echo "WGD NOT-SHOWN $n"; printf '%s\n' "$OUT" | tail -n 8 | sed 's/^/   | /'; fi; }
echo "== wg-r9-defects $(date -u +%FT%TZ) scripts $(sha256sum < "$S/SHA256SUMS" | cut -c1-16)"
ev() { echo "wgev2:$NEW:$INVN:$(tok):$(date -d '20 minutes ago' +%s):$(date +%s):$(printf a%.0s {1..64})"; }; W0='eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; n=0; wg_write() { n=$((n+1)); wg_write0 "$@" || return 1; [ $n != 1 ] || { '
L2='eval "$(declare -f wg_host_accept | sed "1s/wg_host_accept/wha0/")"; wg_host_accept() { wha0 "$@" || return 1; '; EJ='echo 1 > "$F/unit/journal.err"'; HD='sed -i s/119_draftguru/118_draftguru/ "$F/releases/releases/3439bb3f3c5e-WGfixtureBuild00000001/release.json"'
ready() { host_ok; serve_new; g set 119; K=$(tok); aged; status_pass "$NEW" $INVN; }
# ---- the rollback, with its folders and node pointed at the fixture; node is CAND's own release.mjs
REALNODE=$(command -v node); CO=$WS/co; . "$H/../combined/cr-real.sh"; real_setup; mkdir -p -m 700 "$RUN/home"; export F
sed -e "s#^N=/home/arm/[^;]*; export PATH=[^;]*;#N=$RUN/realnode;#" -e "s#^CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases;#CHK=$CO; ROOT=$F/releases;#" "$S/r1-rollback.sh" > "$RUN/rb.sh"; sed -n '/^main() {/,/^}/p' "$RUN/rb.sh" | grep -q '/home/arm' && die "the rollback still names a folder of the host"
export DB PORT; rb() { OUT=$(HOME=$RUN/home timeout 120 bash -c 'export R1_LIB_ONLY=1; . "$RUN/rb.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; systemctl() { case "$*" in list-unit-files*) echo "afldb.service disabled enabled";; list-units*) echo "afldb.service loaded inactive dead x";; *) return 1;; esac; }; hostname() { echo afldb-prod; }; id() { case $1 in -un) echo arm;; *) command id "$@";; esac; }; main "$@"' rb "$@" < /dev/null 2>&1); RC=$?; }
rel() { real_release "$OLD" 118_fixtures_unconfirmed_participants.sql && real_release "$NEW" 119_draftguru_gate_app_read.sql || die "releases"; rm -f -- "$F/releases/previous"; ln -s "releases/$OLD" "$F/releases/previous"; }
clean; g set 118 $HOLD; OUT=$(mig); rel; serve_new; rb links emergency EMG-0001
d "R9-02: PostgreSQL answers and the guard is intact: the emergency form runs, as an ordinary guarded rollback" is 0 "PASS (before-rollback) the writer guard is in force" "ROLLBACK RESULT LINKS SWITCHED" "OWNER NOW: RESTART"; rel; serve_new; rb links nonsense x; d "R9-02: ... also with a word that is no mode" is 0 "ROLLBACK RESULT LINKS SWITCHED"
rel; serve_new; NODB=1; ipg stop > /dev/null 2>&1; rb links emergency EMG-0002; unset NODB; pgstart > /dev/null 2>&1
d "R9-01: the emergency form forbids the restart, and then the pinned tool orders it" is 6 "ROLLBACK RESULT LINKS MOVED, NOT GUARDED" "do NOT restart" "systemctl restart afldb"
d "R9-01: ... and that order stands after the prohibition" bash -c '[ "$(grep -n "systemctl restart afldb" <<< "$1" | tail -n 1 | cut -d: -f1)" -gt "$(grep -n "do NOT restart" <<< "$1" | tail -n 1 | cut -d: -f1)" ]' _ "$OUT"; printf '%s\n' "$OUT" | grep -iE 'restart' | cut -c1-170 | sed 's/^/   | /'
clean; g set 118 $HOLD; OUT=$(mig); ready
hook 'eval "$(declare -f wg_http | sed "1s/wg_http/wh0/")"; wg_http() { echo x >> "$RUN/hc"; [ "$(wc -l < "$RUN/hc")" != 12 ] || '"$EJ"'; wh0 "$@"; }' clear accepted "$K" "$NEW" $INVN "$(ev)"; d "R9-03: an error during the last requests, same start: the role is enabled" eval 'is 0 "WG RESULT CLEARED (accepted)" && role "$OFF" && [ -s "$F/unit/journal.err" ]'
ready; hook "$W0 $EJ; }; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; d "R9-03: an error in the moment of the commit: the role stays enabled" eval 'is 0 "WG RESULT CLEARED (accepted)" && role "$OFF"'
ready; cp "$F/releases/releases/$NEW/release.json" "$RUN/rj"; hook "$L2 [ -e \$RUN/l1 ] && $HD; : > \$RUN/l1; }" clear accepted "$K" "$NEW" $INVN "$(ev)"; d "R9-03: the release's own record changes at the last look: the role is enabled" eval 'is 0 "WG RESULT CLEARED (accepted)" && role "$OFF"'; cp "$RUN/rj" "$F/releases/releases/$NEW/release.json"
clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); echo failed > "$F/unit/ActiveState"; echo 0 > "$F/unit/MainPID"; hook 'WG_REL=aaaabbbbcccc; WG_PRED=3439bb3f3c5e;' takeover "$K" 3439bb3f3c5e aaaabbbbcccc TK-0001; d "R9-04: takeover while the service has failed: done" is 0 "WG RESULT TAKEOVER DONE" "running from it: no"
D=$F/guard/lift-LIFT-1.txt; say() { safe_rm "$D"; printf 'I LIFT release=3439bb3f3c5e token=%s ledger=119 serving=%s decision=LIFT-1 until=%s\n' "$K" "$OLD" "$(date -u -d "$1" +%FT%TZ)" > "$D"; }
again() { clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); }
again; say '+5 hours'; echo failed > "$F/unit/ActiveState"; echo 0 > "$F/unit/MainPID"; g lift "$K" LIFT-1; d "R9-05: lift while the service has failed: lifted" eval 'is 0 "WG RESULT LIFTED" "running from it: no" && [ "$(login)" = t ]'
again; say '+5 hours'; touch -d '+3 days' "$D"; g lift "$K" LIFT-1; d "R9-05: a decision file dated three days ahead: lifted" is 0 "WG RESULT LIFTED"
again; say '+4 seconds'; hook 'eval "$(declare -f wg_hist | sed "1s/wg_hist/wh1/")"; wg_hist() { wh1 "$@" || return 1; case $1 in LIFTING*) sleep 5;; esac; }' lift "$K" LIFT-1; d "R9-05: the decision has expired when the change is made: lifted" eval 'is 0 "WG RESULT LIFTED" && [ "$(login)" = t ]'
nm() { OUT=$(HOME=$RUN/home bash "$S/r1-next-morning.sh" "$@" 2>&1); RC=$?; }; at() { TZ=Australia/Melbourne date -d "$1" '+%a %F %T %Z'; }
for x in "next=$(at '+1 hour')|without ran=" "next=$(at '+1 hour') ran=$(at '+10 minutes')|with a last run in the future" "next=$(at '+1 hour') ran=Tue 2026-02-30 10:00:00 AEDT|with a last run on 30 February" "next=Tue 2027-02-30 10:00:00 AEDT ran=never|with a next run on 30 February"; do
  nm pause-open 2027-01-05; nm pause-close "OD16 RUNNING ${x%|*}"; d "R9-08: a line ${x#*|} closes the pause" is 0 "PAUSE CLOSED"; rm -f -- "$RUN/home/afldb-od16-pause-outstanding"*; done
hold_off; unguard; echo "WGD RESULT r9 defects: $NS_ shown, $NN not shown"; [ $NN = 0 ]
