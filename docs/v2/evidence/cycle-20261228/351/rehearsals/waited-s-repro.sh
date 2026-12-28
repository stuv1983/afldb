#!/bin/bash
# Why did promote-checks print waited-s=1 when nothing held the lease (emulated run, 26 Dec 2026)? Runs as root in one disposable container or emulated machine,
# never production. It loads the harness's own helpers (d4p4-scen.sh up to `case`) and drives the unchanged afldb-phase4.sh.
#   free P   nobody holds the lease; the owner's `release` is typed P ms after a whole second of the clock
#   held     another process holds the lease for 300 ms from just after a whole second: a real, short wait
# Usage: bash waited-s-repro.sh [ROUNDS]; needs /root/p4/{d4p4-real.sh,afldb-phase4.sh,SHA256SUMS}
R=$(( ${REPRO_ROUNDS:-8} )); set -- repro
. <(sed '/^case \$N in/,$d' /root/p4/d4p4-real.sh) > /tmp/setup.out 2>&1 || { cat /tmp/setup.out; exit 1; }
p4 invalidate --reason "repro fixture" > /dev/null; E1=$(epoch); [[ $E1 =~ ^[0-9a-f]{32}$ ]] || { echo "STOP no epoch"; exit 1; }
us() { echo $((10#${EPOCHREALTIME#*.})); }
one() { # MODE PHASE-MS: one hold, one release; sets W (waited-s) G (RELEASING lines) D (ms from typing to the DRAINED line)
  local t0 t1 f; hold_bg --epoch "$E1" --boot "$BOOT" > /dev/null; early_in_second
  if [ "$1" = held ]; then setpriv --reuid=arm --regid=arm --init-groups flock -s "$ULK" sleep 0.3 5<&- 6>&- & sleep 0.15
  else while :; do f=$((10#${EPOCHREALTIME#*.})); [ $f -ge $(( $2 * 1000 )) ] && break; done; fi
  t0=${EPOCHREALTIME/./}; printf 'release\n' >&6; hold_until '^PHASE4 HOLD DRAINED' > /dev/null; t1=${EPOCHREALTIME/./}; hold_wait > /dev/null
  W=$(sed -n 's/.*(waited-s=\([0-9]*\)).*/\1/p' <<< "$HOUT"); G=$(grep -c '^PHASE4 HOLD RELEASING ' <<< "$HOUT"); D=$(( (t1 - t0) / 1000 )); [ "$1" = held ] && wait; [ "$HRC" = 0 ] || echo "hold exit $HRC"; }
echo "bash $BASH_VERSION; kernel $(uname -r); afldb-phase4.sh $(sha256sum < "$P4" | cut -c1-16); $R rounds per row; ms = typing to DRAINED, smallest-largest"
row() { local i w= g=0 lo=999999 hi=0; for i in $(seq "$R"); do one "$@"; w+="$W "; g=$((g + G)); [ $D -lt $lo ] && lo=$D; [ $D -gt $hi ] && hi=$D; done; printf 'ROW %-4s typed-at-ms=%-4s waited-s=[%s] RELEASING-lines=%s ms=%s-%s\n' "$1" "${2:-170}" "${w% }" "$g" "$lo" "$hi"; }
for p in 20 250 500 750 900 960 980 990 997; do row free $p; done; row held
echo "REPRO DONE"
