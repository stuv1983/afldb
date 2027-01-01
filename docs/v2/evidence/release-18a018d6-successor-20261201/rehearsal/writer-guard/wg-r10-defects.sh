#!/usr/bin/env bash
# wg-r10-defects.sh WS (ISSUE-351, C8 r11): shows on the unchanged C8 r10 files (e22ab23a) the defects that part 4 of the external review names, before they were corrected.
# WS holds the r10 scripts as "scripts", with a cluster of wg-setup.sh. "SHOWN" = the defect happens. The backup tools (R10-01, R10-02) have their own runs with the r10 tools.
WS=${1:?WS}; H=$(cd "$(dirname "$0")" && pwd); . "$H/wg-lib.sh"; NS_=0; NN=0
[ "$(sha256sum < "$S/SHA256SUMS" | cut -c1-16)" = ce817782bf248218 ] || die "these are not the scripts of C8 r10"
d() { local n=$1; shift; if "$@"; then NS_=$((NS_+1)); echo "WGD SHOWN $n"; else NN=$((NN+1)); echo "WGD NOT-SHOWN $n"; printf '%s\n' "$OUT" | tail -n 8 | sed 's/^/   | /'; fi; }
echo "== wg-r10-defects $(date -u +%FT%TZ) scripts $(sha256sum < "$S/SHA256SUMS" | cut -c1-16)"
# ---- the rollback, with its folders and node pointed at the fixture
export RUN F DB PORT; CO=$WS/co; mkdir -p -m 700 "$RUN/home"; printf '#!/bin/bash\nexit 0\n' > "$RUN/node0"; chmod 700 "$RUN/node0"
sed -e "s#^N=/home/arm/[^;]*; export PATH=[^;]*;#N=$RUN/node0;#" -e "s#^CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases;#CHK=$CO; ROOT=$F/releases;#" "$S/r1-rollback.sh" > "$RUN/rb.sh"; sed -n '/^main() {/,/^}/p' "$RUN/rb.sh" | grep -q '/home/arm' && die "the rollback still names a folder of the host"
rb() { OUT=$(HOME=$RUN/home HOOK2=${RBH:-} timeout 120 bash -c 'export R1_LIB_ONLY=1; . "$RUN/rb.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; rb_dbdown() { :; }; rb_still() { :; }; hostname() { echo afldb-prod; }; id() { case $1 in -un) echo arm;; *) command id "$@";; esac; }; eval "$HOOK2"; main "$@"' rb "$@" < /dev/null 2>&1); RC=$?; }
nolast() { [ "$RC" != 0 ] && ! grep -q 'ROLLBACK EMERGENCY END' <<< "$OUT"; }
clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); serve_old
rb links emergency x; d "R9-01: an early refusal of the emergency form ends without the prohibition" nolast
RBH='readlink() { return 1; }' rb links emergency EMG-0001; d "R9-01: ... and so does an error while the link is read" nolast
SU9=aaaabbbbcccc; tk() { hook "WG_REL=$SU9; WG_PRED=3439bb3f3c5e;" takeover "$K" 3439bb3f3c5e $SU9 TK-0001; }
tk; [ "$RC" = 0 ] || die "the takeover was not made"; echo failed > "$F/unit/ActiveState"; echo 0 > "$F/unit/MainPID"; tk; d "R9-04: a repeated takeover during an outage ends like a success" is 0 "WG RESULT TAKEOVER ALREADY" "running from it: no"
clean; serve_old; g set 118 $HOLD; OUT=$(mig); K=$(tok); D=$F/guard/lift-LIFT-1.txt
printf 'I LIFT release=3439bb3f3c5e token=%s ledger=119 serving=%s decision=LIFT-1 until=%s\n' "$K" "$OLD" "$(date -u -d '+5 seconds' +%FT%TZ)" > "$D"
hook 'eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/")"; wg_write() { local b="$1 SELECT pg_sleep(7);"; shift; wg_write0 "$b" "$@"; kill -9 $$; }' lift "$K" LIFT-1; d "R10-03: the decision ends before the commit and the run is killed: the role is open" [ "$(login)" = t ]
nm() { OUT=$(HOME=$RUN/home bash "$S/r1-next-morning.sh" "$@" 2>&1); RC=$?; }; at() { TZ=Australia/Melbourne date -d "$1" '+%a %F %T %Z'; }; PF=$RUN/home/afldb-od16-pause-outstanding
fut=$(at '+1 hour'); case $fut in *AEDT) sw="${fut%AEDT}AEST";; *) sw="${fut%AEST}AEDT";; esac
nm pause-open 2027-01-05; nm pause-close "OD16 RUNNING next=$sw ran=never"; d "R10-04: the other season's label closes the pause" is 0 "PAUSE CLOSED"; safe_rm "$PF"
mkdir -p "$RUN/db"; printf '#!/bin/bash\nexport TZ\nfor a in "$@"; do [ "$a" != -d ] || exec %s "$@"; done\nexec %s -d "2027-04-04 04:00:00 +1000" "$@"\n' "$(command -v date)" "$(command -v date)" > "$RUN/db/date"; chmod 700 "$RUN/db/date"
nm pause-open 2027-01-05; printf 'failed ran=2027-04-04 02:05:00 next=2027-04-04 03:30:00 seen=x\n' >> "$PF"   # 02:05 AEST, in the second pass
PATH=$RUN/db:$PATH nm pause-close "OD16 RUNNING next=Sun 2027-04-04 07:00:00 AEST ran=Sun 2027-04-04 02:50:00 AEDT"; d "R10-04: repeated hour: a run 15 minutes BEFORE the failure counts as a later one" is 0 "PAUSE CLOSED"; safe_rm "$PF"
hold_off; unguard; echo "WGD RESULT r10 defects: $NS_ shown, $NN not shown"; [ $NN = 0 ]
