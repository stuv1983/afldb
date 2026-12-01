#!/bin/bash
# d4p4-scen.sh (D4 successor rehearsal, 1 Dec 2026). REHEARSAL ONLY: runs INSIDE one disposable container on streamanator (pinned
# Ubuntu 24.04 image plus the sudo package; --network none, CAP_SYS_PTRACE, never --privileged, no bind mount), started by
# d4p4-host.sh. Never production. `docker run` as root stands in for the owner's root session; arm is the fixture of production's
# arm (uid 1000); real sudo, flock and node run throughout.
# SOURCE: docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/phase4/p4-scen.sh (r10, extended r11 to r13), git
# blob 77d01209c1357e2586c29edf0e571bb973b46c54 (`git rev-parse 18a018d6:<that path>`). Its helpers (everything before `case`) are
# copied byte for byte (source lines 19-200), and so are the twelve kept scenarios.
# CHANGES against the source:
#   1. KEPT, logic unchanged (source lines 553-564, 592-722, 748-814): promote-checks, promote-hold-eof, promote-hold-term,
#      promote-hold-kill9, promote-after-check-eof, use-restart-eof, hold-killed-during-use, hold-wrong-boot, hold-epoch-none,
#      lease-squatter, lease-preamble, use-bad-args. They now run against the D4 candidate's deploy/release.mjs (18a018d6, blob
#      7b192a9a, sent as release.mjs) and the NEW successor scripts r1-p2-ff.sh, r1-p3-build.sh, r1-p4-gate-promote.sh and
#      r1-p5-accept.sh of release-18a018d6-successor-20261201 (lease-preamble extracts their use-lease block).
#   2. DROPPED: the sudoers/apply scenarios and the other hold scenarios (afldb-phase4.sh access changes are not touched this round).
#   3. NEW, after the helpers: a small d4 helper section (fixtures, host-gate runner), then the scenarios hostgate-enforced,
#      hostgate-old-tool and p4-script-negatives (appended before the `*)` default arm).
# Usage: bash d4p4-scen.sh <scenario>; prints `SCENARIO <name> PASS|FAIL expect=... got=...`.
set -uo pipefail; export LC_ALL=C PATH=/usr/sbin:/usr/bin:/sbin:/bin
N=${1:?scenario}; IN=/root/p4; OC=$IN/afldb-owner-checks.sh; SD=/root/afldb-r10-phase4; P4=$SD/afldb-phase4.sh
AED=/var/lib/afldb-access
install -d -m 0755 $SD && install -m 0644 $IN/afldb-phase4.sh $IN/SHA256SUMS $SD/ || { echo "STOP staging"; exit 1; }
L() { printf '[%s] %s\n' "$1" "${*:2}"; }
L HARNESS "staged $SD: $(cd $SD && sha256sum -c --strict SHA256SUMS 2>&1 | tr '\n' ' ')"
p4() { env -i PATH=/usr/sbin:/usr/bin LC_ALL=C /usr/bin/bash --noprofile --norc "$P4" "$@" < /dev/null; }
fresh() { env -i PATH=/usr/sbin:/usr/bin LC_ALL=C /usr/bin/bash --noprofile --norc -c "$1" < /dev/null; }   # a new console session
OKS=1; WHY=
need() { if [ "$2" = 0 ]; then L CHECK "ok   $1"; else L CHECK "FAIL $1"; OKS=0; WHY="$WHY $1;"; fi; }
has() { grep -qF -- "$2" <<< "$1"; }
BARE='never sudo in this arm session: systemctl restart afldb'   # r13 (Astra MED 1): the unleased restart line
snap() { sha256sum /etc/sudoers /etc/sudoers.d/* /etc/group /etc/gshadow; stat -c '%n %u %g %a' /etc/sudoers /etc/sudoers.d /etc/sudoers.d/*; id arm; sudo -n -l -U arm 2>&1 < /dev/null; }
snapa() { snap; echo "epoch $(cat $AED/epoch 2>/dev/null || echo none) applied $(cat $AED/applied 2>/dev/null || echo none) log $(wc -l < $AED/changes.log 2>/dev/null || echo 0)"; }
epoch() { cat $AED/epoch 2>/dev/null || echo none; }
arm_sudo() { setpriv --reuid=arm --regid=arm --init-groups /usr/bin/sudo -n /usr/bin/id -u 2>&1 < /dev/null | tail -n 1; }
oc_b() { timeout 300 env -i PATH=/usr/sbin:/usr/bin LC_ALL=C /usr/bin/bash --noprofile --norc "$OC" --admin afldb-admin < /dev/null 2>&1 | grep -E '^CHECK B[1235] '; }
b3_files() { sed -n 's/^CHECK B3 FAIL .* in: *//p' <<< "$1" | tr ' ' '\n' | sed '/^$/d' | sort -u | tr '\n' ' '; }
entry_files() { sed -n 's/^PHASE4 ENTRY match \([^:]*\):.*/\1/p' <<< "$1" | sort -u | tr '\n' ' '; }
run() { local o rc; o=$("$@"); rc=$?; L RUN "$* (exit $rc)"; printf '%s\n' "$o" | sed 's/^/    /'; OUT=$o; RC=$rc; }
runf() { local o rc; o=$(fresh "$1"); rc=$?; L RUN "[fresh console] $1 (exit $rc)"; printf '%s\n' "$o" | sed 's/^/    /'; OUT=$o; RC=$rc; }
only_state_written() { # paths modified since the marker, outside /root/afldb-phase4; /root itself gains it, and the bare /tmp
  local w                # directory entry changes when bash makes (and removes) a here-string file; both are logged
  w=$(find / -xdev \( -path /proc -o -path /sys -o -path /dev \) -prune -o -newer $IN/marker -print 2>/dev/null)
  L CHECK "paths modified since the marker: $(tr '\n' ' ' <<< "$w")" >&2
  grep -Ev "^(/root|/tmp|/root/afldb-phase4(/.*)?)\$" <<< "$w"; }
fixture() { # production's shape: arm (uid 1000) in sudo and in Ubuntu's default cloud-user groups; the packaged default sudoers
  userdel -r ubuntu > /dev/null 2>&1
  grep -q 'afldb-prod' /etc/hosts || echo '127.0.1.1 afldb-prod' >> /etc/hosts   # --network none: sudo resolves its own host name here
  useradd -m -u 1000 -U -s /bin/bash arm && usermod -a -G adm,cdrom,sudo,dip,plugdev arm || { echo "STOP fixture"; exit 1; }
  L FIXTURE "$(id arm); $(dpkg-query -W -f='sudo ${Version}' sudo); /etc/sudoers rules: $(grep -nEv '^[[:space:]]*(#|$)|^Defaults' /etc/sudoers | tr '\n' ';')"
}
add_rule() { # FILE MODE TEXT: a sudoers.d fixture file, validated by visudo -c
  printf '%s\n' "$3" > "$1"; chown root:root "$1"; chmod "$2" "$1"
  L FIXTURE "$1 ($(stat -c '%U:%G %a' "$1")): $3; visudo -c: $(visudo -c 2>&1 | tr '\n' ';')"
}
mark() { touch $IN/marker; sleep 1.1; }
st_of() { sed -n 's/^PHASE4 STATE //p' <<< "$1" | tail -n 1; }
seal_of() { sed -n 's/^PHASE4 SEAL //p' <<< "$1" | tail -n 1; }
printed() { awk -v p="PHASE4 $1 $2: " 'index($0, p) == 1 {x = substr($0, length(p) + 1)} END {print x}' <<< "$3"; }   # TAG PREFIX OUTPUT
token_for() { sed -n "s/^PHASE4 ENTRY REFUSED ${1//\//\\/}[: ].* select it with: --remove-grant \([^ ;]*\).*/\1/p" <<< "$2" | head -n 1; }
entry_ok() { # args: expected change, then entry's extra arguments; sets E ST SL
  local ch=$1; shift; mark
  run p4 entry "$@"; E=$OUT; ST=$(st_of "$E"); SL=$(seal_of "$E")
  [ $RC = 0 ]; need "entry exit 0" $?
  has "$E" "PHASE4 ENTRY RESULT PASS change=$ch "; need "entry RESULT PASS change=$ch" $?
  [[ $ST =~ ^/root/afldb-phase4/attempt-[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}$ ]] && [[ $SL =~ ^[0-9a-f]{64}$ ]]; need "entry printed PHASE4 STATE ($ST) and PHASE4 SEAL ($SL)" $?
  [ "$(sha256sum < "$ST/SHA256SUMS" | cut -c1-64)" = "$SL" ]; need "the printed seal is the sha256 of the state's SHA256SUMS" $?
  local w; w=$(only_state_written); [ -z "$w" ]; need "entry wrote nothing outside /root/afldb-phase4 (found: ${w//$'\n'/ })" $?
}
entry_refused() { # args: expected reason substring, then entry's extra arguments; sets E ST
  local why=$1 s0 w; shift; s0=$(snapa); mark
  run p4 entry "$@"; E=$OUT; ST=$(st_of "$E")
  [ $RC = 1 ]; need "entry exit 1" $?
  has "$E" "PHASE4 ENTRY RESULT REFUSED"; need "entry RESULT REFUSED" $?
  has "$(grep '^PHASE4 ENTRY RESULT' <<< "$E")" "$why"; need "the refusal names: $why" $?
  ! grep -q '^PHASE4 SEAL ' <<< "$E"; need "a refused entry prints no seal" $?
  [ "$(snapa)" = "$s0" ]; need "nothing changed: sudoers scope, group files, arm's groups, sudo -l -U arm and the access record equal the pre-entry snapshot" $?
  w=$(only_state_written); [ -z "$w" ]; need "entry wrote nothing outside /root/afldb-phase4 (found: ${w//$'\n'/ })" $?
}
apply_ok() { # runs the apply command entry printed, as printed; sets A
  local c e0; c=$(printed ENTRY "apply (4.1, [ADM-ROOT])" "$E"); e0=$(epoch)
  [[ $c == *"--state $ST --seal $SL" ]]; need "entry printed the apply command with this state and seal: $c" $?
  runf "$c"; A=$OUT
  [ $RC = 0 ] && has "$A" "PHASE4 APPLY RESULT PASS"; need "apply RESULT PASS" $?
  has "$A" "PHASE4 APPLY VOID: STOP: every saved 4.4, 4.5 and 4.6 output"; need "apply prints VOID for saved 4.4-4.6 and gate verdicts" $?
  [ "$(epoch)" != "$e0" ] && [[ $(epoch) =~ ^[0-9a-f]{32}$ ]]; need "apply wrote a new access epoch ($e0 -> $(epoch))" $?
  [ "$(cat $AED/applied)" = "$ST $SL" ]; need "the host records this attempt as applied" $?
}
refuse_is() { # TAG expected-substring command: a refusal that changes nothing (sudoers, groups, epoch, applied record)
  local s0; s0=$(snapa); runf "$3"
  [ $RC = 1 ] && has "$OUT" "PHASE4 $1 RESULT REFUSED"; need "$1 RESULT REFUSED" $?
  has "$OUT" "$2"; need "the refusal names: $2" $?
  [ "$(snapa)" = "$s0" ]; need "the refused $1 changed nothing (sudoers scope, groups, sudo -l, epoch, applied record)" $?
}
verify_is() { runf "$(printed ENTRY "verify (4.2, [ADM-ROOT])" "$E")"; V=$OUT; has "$V" "PHASE4 VERIFY RESULT $1"; need "verify RESULT $1" $?; }
backout_cmd() { printed APPLY "if 4.2 STOPs or 4.3 fails, back-out from [CON], also from a fresh console session" "$A"; }
backout_is() { local c e0; c=$(backout_cmd); e0=$(epoch); [[ $c == *"--state $ST --seal $SL" ]]; need "apply printed the back-out with this state and seal: $c" $?
  runf "$c"; K=$OUT; has "$K" "PHASE4 BACKOUT RESULT $1"; need "backout (fresh console, as printed) RESULT $1" $?
  if [ "$1" = PASS ]; then [ "$(epoch)" != "$e0" ]; need "backout wrote a new access epoch" $?; has "$K" "PHASE4 BACKOUT VOID: STOP:"; need "backout prints VOID" $?
    has "$(cat $AED/applied)" "none backed-out $ST"; need "the host records no applied attempt after backout" $?; fi; }
agree() { # every file owner-checks B3 reports is among entry's matched files (entry is deliberately stricter than B3)
  local b e x miss=; b=$(b3_files "$OCB"); e=$(entry_files "$E"); L CHECK "owner-checks B3 files [$b], entry match files [$e]"
  for x in $b; do [[ " $e " == *" $x "* ]] || miss="$miss $x"; done
  [ -z "$miss" ]; need "every B3 file is among entry's matches (missing:${miss:- none})" $?; }
exact() { # FILE COPY: bytes, owner, group, mode equal the fixture copy
  cmp -s "$2" "$1" && [ "$(stat -c '%u %g %a' "$1")" = "$(stat -c '%u %g %a' "$2")" ]; need "$1 has the fixture's bytes, owner, group and mode ($(stat -c '%U:%G %a' "$1"))" $?; }
# ------------------------------------------------------------------------------------------------ r11: holds, coordinated by FIFOs
BOOT=$(tr -d - < /proc/sys/kernel/random/boot_id); HREC=/run/afldb-access/hold
P4CMD=(env -i PATH=/usr/sbin:/usr/bin LC_ALL=C /usr/bin/bash --noprofile --norc "$P4")
FP4="env -i PATH=/usr/sbin:/usr/bin LC_ALL=C /usr/bin/bash --noprofile --norc $P4"   # the fresh-console form, for refuse_is
hold_bg() { # `hold ARGS...` in the background, stdin on FIFO $HD/in (our fd 6), stdout+stderr on FIFO $HD/out (our fd 5); reads its
            # output (blocking) until PROTECTS or REFUSED. Sets HPID HOUT HID
  HD=$(mktemp -d /root/r11hold.XXXXXX); mkfifo "$HD/in" "$HD/out"; HOUT=; HID=
  "${HOLDPFX[@]}" "${P4CMD[@]}" hold "$@" < "$HD/in" > "$HD/out" 2>&1 &   # r12: HOLDPFX (the INT case)
  HPID=$!; exec 6> "$HD/in"; exec 5< "$HD/out"
  L RUN "background (pid $HPID): afldb-phase4.sh hold $*"
  hold_until '^PHASE4 HOLD (PROTECTS|REFUSED)'
  HID=$(sed -n 's/^PHASE4 HOLD ACTIVE hold-id=\([0-9a-f]\{16\}\) .*/\1/p' <<< "$HOUT" | tail -n 1)
}
hold_until() { # read the hold's output lines until one matches ERE $1; 1 at EOF (120 s per line is a failure guard only)
  local l; while IFS= read -r -t 120 -u 5 l; do HOUT+="$l"$'\n'; printf '    [hold %s] %s\n' "$HPID" "$l"; [[ $l =~ $1 ]] && return 0; done; return 1; }
hold_wait() { # close the hold's stdin, read its output to EOF, reap it; sets HRC
  local l; exec 6>&-
  while IFS= read -r -t 120 -u 5 l; do HOUT+="$l"$'\n'; printf '    [hold %s] %s\n' "$HPID" "$l"; done
  wait "$HPID"; HRC=$?; exec 5<&-; rm -rf "$HD"; L RUN "hold pid $HPID ended (exit $HRC)"; }
hold_release() { L HARNESS "the owner types: release"; printf 'release\n' >&6; hold_wait; }
released_is() { # ID EPOCH REFUSED CMDEXIT [INTERRUPTED]: the RELEASED line
  grep -qE "^PHASE4 HOLD RELEASED hold-id=$1 epoch=$2 from=[0-9TZ:-]+ to=[0-9TZ:-]+ refused-changes=$3 command-exit=$4${5:+ interrupted=$5}\$" <<< "$HOUT"
  need "RELEASED hold-id=$1 epoch=$2 refused-changes=$3 command-exit=$4${5:+ interrupted=$5}" $?; }
lock_free() { flock -n -x /var/lib/afldb-access/lock true; need "the access lock is free" $?; }
no_record() { [ ! -e $HREC ]; need "no hold record in /run/afldb-access" $?; }
inval() { run p4 invalidate --reason "$1"; [ $RC = 0 ] && has "$OUT" "PHASE4 INVALIDATE RESULT PASS"; need "invalidate PASS ($1): epoch now $(epoch)" $?; }
hs() { run p4 hold-status "$@"; }

# ------------------------------------------------------------------------------------------------ r12: the use lease and REAL promotion
# r12 (29 Nov 2026, Astra release case 3): promotion is the REAL deploy/release.mjs of the tested revision, run as arm by the DEV host's
# Node 22 binary (copied into the image by p4-host.sh) on a fixture release root made with the tool's own hashing (make-release.mjs of
# the release-17822b29 rehearsal, byte-identical). r12-pause.cjs pauses it on a FIFO handshake at the final access-hold check (Astra's
# point) or just before the first rename. Every background process here closes the harness's FIFO descriptors 4, 5 and 6, so only
# the harness holds the hold's stdin. As in r11, every ordering is a BLOCKING read of a line; `-t 120` is a failure guard only.
NODE=/usr/local/bin/node; CHK=/srv/r12chk; RR=/srv/r12rel; ULK=/run/afldb-access/use.lock
RP=cccccccccccc-r12FixtureP; RA=aaaaaaaaaaaa-r12FixtureA; RB=bbbbbbbbbbbb-r12FixtureB
FAR=$(( $(date +%s) + 86400 )); HOLDPFX=()
ASARM=(setpriv --reuid=arm --regid=arm --init-groups env -i PATH=/usr/local/bin:/usr/bin:/bin LC_ALL=C HOME=/home/arm)
asarm() { "${ASARM[@]}" "$@"; }
both() { "$@" 2>&1; }   # release.mjs prints its REFUSED lines on stderr: run captures both
r12_setup() { # the release tool, a fixture release root owned by arm: current=RA previous=RP, RB built and not promoted
  local id
  install -d -m 0755 $CHK $CHK/deploy $CHK/tools $CHK/tools/build $CHK/r12 \
    && install -m 0644 $IN/release.mjs $CHK/deploy/release.mjs && install -m 0644 $IN/env-in-standalone.mjs $CHK/tools/build/env-in-standalone.mjs \
    && install -m 0644 $IN/make-release.mjs $IN/r12-pause.cjs $CHK/r12/ && install -d -o arm -g arm -m 0755 $RR $RR/releases \
    || { echo "STOP r12 setup"; exit 1; }
  for id in $RP $RA $RB; do
    asarm /usr/bin/bash -c "d=$RR/releases/$id && mkdir -p \$d/deploy \$d/.next/standalone/.next && printf '// r12 fixture supervisor %s\n' $id > \$d/deploy/server-cluster.mjs && printf 'module.exports = 0;\n' > \$d/.next/standalone/server.js && printf '%s' ${id#*-} > \$d/.next/standalone/.next/BUILD_ID && $NODE $CHK/r12/make-release.mjs $CHK \$d $id $(printf '%.0s0' {1..40}) ${id#*-}" > /dev/null \
      || { echo "STOP fixture release $id"; exit 1; }
  done
  asarm ln -s releases/$RA $RR/current && asarm ln -s releases/$RP $RR/previous || { echo "STOP fixture links"; exit 1; }
  L FIXTURE "release root $RR (arm): current=$RA previous=$RP, new $RB; release.mjs sha256 $(sha256sum < $CHK/deploy/release.mjs | cut -c1-16); node $($NODE -v)"
}
lk() { echo "current=$(readlink $RR/current) previous=$(readlink $RR/previous) events=$(cat $RR/events.log 2> /dev/null | sha256sum | cut -c1-16)"; }
ptrace_ok() { local x; x=$(lessees); [[ " $x " == *" $1 "* ]]; need "root sees arm's lessee $1 in /proc/$1/fd (CAP_SYS_PTRACE; leases=none checks are not blind)" $?; }
lessees() { find /proc/[0-9]*/fd -maxdepth 1 -lname "$ULK" 2> /dev/null | sed 's|^/proc/\([0-9]*\)/.*|\1|' | sort -u | tr '\n' ' '; }
lessees_but() { # PID: the lessees other than the hold PID itself and its own flock helper (its RELEASING wait), as hold-status excludes them
  local p o=; for p in $(lessees); do [ "$p" = "$1" ] && continue
    [ "$(awk '/^PPid:/{print $2}' "/proc/$p/status" 2> /dev/null)" = "$1" ] && [ "$(cat "/proc/$p/comm" 2> /dev/null)" = flock ] && continue
    o+="$p "; done; printf '%s' "$o"; }
ln_none() { local x; x=$(lessees); [ -z "$x" ]; need "leases=none: no process holds the use lease (found: ${x:-none})" $?; }
prom_bg() { # MODE HOLD-ID: the real promote of RB as arm, paused at MODE (final|rename); blocking read of AT-POINT. Sets PRPID PZ AT
  PZ=$(mktemp -d /srv/r12pz.XXXXXX); mkfifo "$PZ/at" "$PZ/go"; chown -R arm:arm "$PZ"; chmod 0755 "$PZ"
  # the array, not the function asarm: run in the background, a function is a subshell, and $! must be node's own pid
  "${ASARM[@]}" R12_PAUSE="$1" R12_PAUSE_DIR="$PZ" $NODE --require $CHK/r12/r12-pause.cjs $CHK/deploy/release.mjs promote $RB --attended \
    --root $RR --no-live --not-after $FAR --access-hold "$2" > "$PZ/out" 2>&1 < /dev/null 4<&- 5<&- 6>&- &
  PRPID=$!; L RUN "background (pid $PRPID), as arm: release.mjs promote $RB --attended --root $RR --no-live --not-after $FAR --access-hold $2 (r12-pause.cjs at $1)"
  exec 3<> "$PZ/at"; AT=; IFS= read -r -t 120 -u 3 AT; exec 3<&-
  L HARNESS "promotion says: ${AT:-nothing in 120 s}"
  [[ $AT == "AT-POINT "*" pid $PRPID" ]]
}
prom_resume() { L HARNESS "promotion resumes"; timeout 60 /usr/bin/bash -c "echo resume > '$PZ/go'"; wait "$PRPID"; PRC=$?
  POUT=$(cat "$PZ/out"); L RUN "promotion pid $PRPID ended (exit $PRC)"; printf '%s\n' "$POUT" | sed 's/^/    [promote] /'; rm -rf "$PZ"; }
prom_now() { # HOLD-ID [args]: the real promote of RB as arm, not paused; sets OUT RC
  local h=$1; shift
  run both asarm $NODE $CHK/deploy/release.mjs promote $RB --attended --root $RR --no-live --not-after $FAR --access-hold "$h" "$@"; }
use_bg() { # HOLD-ID [EXIT]: `use --hold-id ID -- <stand-in restart>` as root; the stand-in blocks on FIFO $UD/go; output on FIFO $UD/out
           # (our fd 4), read (blocking) until USE-STARTED or REFUSED. Sets UPID UOUT
  UD=$(mktemp -d /root/r12use.XXXXXX); mkfifo "$UD/go" "$UD/out"; UOUT=
  "${P4CMD[@]}" use --hold-id "$1" -- /usr/bin/bash -c "echo USE-STARTED pid \$\$; read -r x < $UD/go; echo USE-DONE \$x; exit ${2:-0}" \
    > "$UD/out" 2>&1 < /dev/null 4<&- 5<&- 6>&- &
  UPID=$!; exec 4< "$UD/out"; L RUN "background (pid $UPID): afldb-phase4.sh use --hold-id $1 -- <stand-in restart, exit ${2:-0}>"
  use_until '^(USE-STARTED pid [0-9]+|PHASE4 USE REFUSED.*)$'; }
use_until() { local l; while IFS= read -r -t 120 -u 4 l; do UOUT+="$l"$'\n'; printf '    [use %s] %s\n' "$UPID" "$l"; [[ $l =~ $1 ]] && return 0; done; return 1; }
use_end() { local l; L HARNESS "the stand-in restart is allowed to finish"; timeout 60 /usr/bin/bash -c "echo go > '$UD/go'"
  while IFS= read -r -t 120 -u 4 l; do UOUT+="$l"$'\n'; printf '    [use %s] %s\n' "$UPID" "$l"; done
  wait "$UPID"; URC=$?; exec 4<&-; rm -rf "$UD"; L RUN "use pid $UPID ended (exit $URC)"; }
releasing_is() { # HOLD-ID LESSEE-PID: the hold printed RELEASING, naming the lessee as pid(comm,uid=N) and the root kill line
  hold_until "^PHASE4 HOLD RELEASING hold-id=$1: "; need "the hold is RELEASING: it waits for the protected work under it" $?
  grep -E "^PHASE4 HOLD RELEASING hold-id=$1: " <<< "$HOUT" | grep -qE "open in: ([^;]* )?$2\([a-z]+,uid=[0-9]+\)" \
    && grep -E "^PHASE4 HOLD RELEASING hold-id=$1: " <<< "$HOUT" | grep -qE "to end it now, as root: kill ([0-9 ]* )?$2( |;|\))"
  need "RELEASING names the lessee $2 as pid(comm,uid=N) and prints the root kill line" $?; }
drained_ok() { has "$HOUT" "PHASE4 HOLD DRAINED hold-id=$1: no protected work holds the use lease (waited-s="; need "the hold printed DRAINED before RELEASED" $?
  grep -A1 "^PHASE4 HOLD DRAINED hold-id=$1" <<< "$HOUT" | grep -q '^PHASE4 HOLD RELEASED '; need "RELEASED follows DRAINED" $?; }
wait_lessee() { local i; for i in $(seq 1 1200); do [[ " $(lessees) " == *" $1 "* ]] && return 0; sleep 0.1; done; return 1; }   # polls a state, 120 s guard

# ------------------------------------------------------------------ d4: host-gate enforcement, the stale tool, the P4 script's own negatives
# d4 (1 Dec 2026, owner decision D4): CAND = 18a018d6 (deploy/release.mjs blob 7b192a9a: --not-after and --access-hold, sent as release.mjs);
# OLD = 17822b29 (blob a0c82aa2: predates both, sent as release-old.mjs). Everything below only adds; no earlier helper is changed.
CHKO=/srv/d4chk-old; RRO=/srv/d4rel-old; HGF=/srv/d4-host-state.json; P4S=/srv/d4-r1-p4-gate-promote.sh
d4_tool() { # CAND's release.mjs at $CHK (as r12_setup installs it) and the STALE one at $CHKO, each with its own tools/build/env-in-standalone.mjs
  install -d -m 0755 $CHK $CHK/deploy $CHK/tools $CHK/tools/build $CHK/r12 $CHKO $CHKO/deploy $CHKO/tools $CHKO/tools/build \
    && install -m 0644 $IN/release.mjs $CHK/deploy/release.mjs && install -m 0644 $IN/env-in-standalone.mjs $CHK/tools/build/env-in-standalone.mjs \
    && install -m 0644 $IN/release-old.mjs $CHKO/deploy/release.mjs && install -m 0644 $IN/env-in-standalone.mjs $CHKO/tools/build/env-in-standalone.mjs \
    && install -m 0644 $IN/make-release.mjs $IN/r12-pause.cjs $CHK/r12/ || { echo "STOP d4 tool setup"; exit 1; }
  L FIXTURE "CAND release.mjs sha256 $(sha256sum < $CHK/deploy/release.mjs | cut -c1-16) at $CHK; STALE release.mjs sha256 $(sha256sum < $CHKO/deploy/release.mjs | cut -c1-16) at $CHKO; node $($NODE -v)"
}
d4_root() { # CHECKOUT ROOT: a fixture release root owned by arm (current=RA previous=RP, RB built, not promoted), hashed by CHECKOUT's own release.mjs
  local id
  install -d -o arm -g arm -m 0755 "$2" "$2/releases" || { echo "STOP d4 root"; exit 1; }
  for id in $RP $RA $RB; do
    asarm /usr/bin/bash -c "d=$2/releases/$id && mkdir -p \$d/deploy \$d/.next/standalone/.next && printf '// d4 fixture supervisor %s\n' $id > \$d/deploy/server-cluster.mjs && printf 'module.exports = 0;\n' > \$d/.next/standalone/server.js && printf '%s' ${id#*-} > \$d/.next/standalone/.next/BUILD_ID && $NODE $CHK/r12/make-release.mjs $1 \$d $id $(printf '%.0s0' {1..40}) ${id#*-}" > /dev/null \
      || { echo "STOP d4 fixture release $id"; exit 1; }
  done
  asarm ln -s releases/$RA $2/current && asarm ln -s releases/$RP $2/previous || { echo "STOP d4 fixture links"; exit 1; }
  L FIXTURE "release root $2 (arm): current=$RA previous=$RP, new $RB, hashed by $1/deploy/release.mjs"
}
hg_fixture() { # the host-state fixture `host-gate --host-state` reads (CAND deploy/release.mjs:1249-1253, a read-only input the tool already supports):
  # evaluateHostGate (deploy/release.mjs:280-310) refuses only on aptActive (:286), aptProcesses (:287) and an apt-daily-upgrade due within
  # the 90 min window (:291-293), so: no apt activity, the next upgrade 12 h away, no reboot pending (:295), both needrestart holds present
  # (:299-305), no units (:306). nowMs is omitted: the tool takes Date.now() (:1252), so the fixture never goes stale.
  local n=$(( $(date +%s) * 1000 + 43200000 ))
  printf '{"aptActive":[],"aptProcesses":[],"nextAptUpgradeMs":%s,"rebootRequired":{"present":false,"pkgs":[]},"needrestartHold":{"afldb":true,"postgresql":true},"units":{}}\n' "$n" > $HGF \
    && chmod 0644 $HGF || { echo "STOP host-state fixture"; exit 1; }
  L FIXTURE "host-state fixture $HGF: $(cat $HGF)"
}
hg() { # CHECKOUT NOT-AFTER HOLD-ID: `release.mjs host-gate --host-state fixture [--not-after N] [--access-hold ID]` as arm ("-" omits the option); sets OUT RC
  local co=$1 na=$2 id=$3 a=()
  [ "$na" = - ] || a+=(--not-after "$na"); [ "$id" = - ] || a+=(--access-hold "$id")
  run both asarm $NODE $co/deploy/release.mjs host-gate --host-state $HGF "${a[@]}"; }
DL() { echo "release: PROMOTION DEADLINE ENFORCED not-after=$1 not-reached"; }   # the exact lines CAND's host-gate prints (deploy/release.mjs:1427, :1395 + log prefix)
HL() { echo "release: ACCESS HOLD ENFORCED hold-id=$1 active"; }
cntl() { grep -Fxc -- "$1" <<< "$OUT"; }   # number of output lines equal to $1 (what P4's `grep -Fxc` counts)
cnts() { grep -Fc -- "$1" <<< "$OUT"; }    # number of output lines containing $1
cnt_in() { if [ -e "$1" ]; then grep -c -- "$2" "$1"; else echo 0; fi; }   # FILE PATTERN: matching lines, 0 when the file does not exist

fixture
case $N in
hold-wrong-boot)       # r11: a GO from another boot is refused
  inval "fixture: E1"; E1=$(epoch); WB=$(printf '%s' "$BOOT" | tr '0-9a-f' '1-9a-f0'); [ "$WB" != "$BOOT" ]
  run p4 hold --epoch "$E1" --boot "$WB"
  [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD REFUSED: the live boot is $BOOT, not the GO's $WB: that GO was confirmed on another boot, so it is void"; need "hold REFUSED (another boot), exit 1" $?
  no_record; lock_free; [ "$(epoch)" = "$E1" ]; need "the epoch is unchanged" $?
  X="wrong-boot:REFUSED(exit 1),nothing-held";;
hold-epoch-none)       # r11: no epoch file on the host: no GO epoch can match
  X1=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')
  run p4 hold --epoch "$X1" --boot "$BOOT"
  [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD REFUSED: VOID: the live access epoch is none, not the GO's $X1"; need "hold REFUSED VOID (live epoch none), exit 1" $?
  [ ! -e $AED/epoch ]; need "no epoch file was written" $?; no_record; lock_free
  X="epoch-none:REFUSED-VOID(exit 1),nothing-written";;
promote-hold-eof)      # r12, Astra case 3 (EOF): promotion paused at its final hold check; the owner ends the hold by end of input. The
                       # hold cannot release the access lock while promotion holds the lease (RELEASING, invalidate REFUSED); promotion
                       # resumes and REFUSES (the hold is releasing): no link moves; only then does the hold print RELEASED
  inval "fixture: E1"; E1=$(epoch); r12_setup; L0=$(lk)
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; [ -n "$H" ]; need "hold ACTIVE ($H)" $?
  [ "$(stat -c '%U:%G %a %F' $ULK)" = "root:arm 640 regular empty file" ]; need "the hold made the use lease root:arm 0640 ($(stat -c '%U:%G %a' $ULK))" $?
  prom_bg final "$H"; need "the real promotion paused at its final access-hold check, inside the links lock" $?
  ptrace_ok "$PRPID"
  [ -e $RR/links.lock ]; need "promotion holds the links lock at the pause" $?
  L HARNESS "the owner ends the hold by end of input (Astra's EOF case) while promotion is paused"; exec 6>&-
  releasing_is "$H" "$PRPID"
  hs --hold-id "$H"; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD STATUS RELEASING hold-id=$H epoch=$E1" && grep -qE "^PHASE4 HOLD LEASES ([^ ]+ )*$PRPID\(node,uid=1000\)" <<< "$OUT"
  need "hold-status --hold-id: RELEASING (not active), exit 1; LEASES names the promotion $PRPID(node,uid=1000)" $?
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: an access hold is being released (hold-id=$H epoch=$E1)" "$FP4 invalidate --reason 'Astra: during the paused promotion'"
  [ "$(epoch)" = "$E1" ] && ! has "$HOUT" "HOLD RELEASED"; need "epoch unchanged and no RELEASED while promotion holds the lease" $?
  prom_resume
  [ $PRC = 1 ] && has "$POUT" "release: REFUSED: access hold $H (after validation, immediately before the link switch): the hold is releasing"
  need "the resumed promotion REFUSED at its final check (the hold is releasing), exit 1" $?
  has "$POUT" "No link was switched and events.log was not written. Nothing was changed."; need "the refusal says no link was switched" $?
  [ "$(lk)" = "$L0" ] && [ ! -e $RR/links.lock ]; need "links and events.log unchanged ($(lk)); links lock released" $?
  hold_wait; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 1 none; no_record; lock_free; ln_none
  inval "after the hold"
  X="pause-at-final-check:EOF->RELEASING(names promote),status=RELEASING,invalidate=REFUSED,promote=REFUSED(exit 1,links unchanged),then DRAINED->RELEASED";;
promote-hold-term)     # r12, Astra case 3 (TERM): the same with SIGTERM to the hold: RELEASED interrupted=TERM (exit 143) only after promotion
  inval "fixture: E1"; E1=$(epoch); r12_setup; L0=$(lk)
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  prom_bg final "$H"; need "the real promotion paused at its final access-hold check" $?
  L HARNESS "kill -TERM $HPID (Astra's TERM case) while promotion is paused"; kill -TERM "$HPID"
  releasing_is "$H" "$PRPID"
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: an access hold is being released (hold-id=$H" "$FP4 invalidate --reason 'Astra: TERM, during the paused promotion'"
  prom_resume
  [ $PRC = 1 ] && has "$POUT" "release: REFUSED: access hold $H (after validation, immediately before the link switch): the hold is releasing"
  need "the resumed promotion REFUSED (the hold is releasing), exit 1" $?
  [ "$(lk)" = "$L0" ]; need "links and events.log unchanged" $?
  hold_wait; [ $HRC = 143 ]; need "hold exit 143" $?; drained_ok "$H"; released_is "$H" "$E1" 1 none TERM; no_record; lock_free; ln_none
  inval "after the hold"
  X="pause-at-final-check:TERM->RELEASING,invalidate=REFUSED,promote=REFUSED(links unchanged),RELEASED(interrupted=TERM,exit 143)";;
promote-hold-kill9)    # r12: kill -9 of the hold at the pause: the kernel drops the access lock, but the promotion's lease still makes every
                       # access change refuse; the resumed promotion REFUSES (the hold's process ended); then the change proceeds
  inval "fixture: E1"; E1=$(epoch); r12_setup; L0=$(lk)
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  prom_bg final "$H"; need "the real promotion paused at its final access-hold check" $?
  L HARNESS "kill -9 $HPID while promotion is paused"; kill -9 "$HPID"; hold_wait
  [ $HRC = 137 ] && ! has "$HOUT" "HOLD RELEASED"; need "the killed hold exited 137 without RELEASED" $?
  hs; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD STATUS NONE (stale record hold-id=$H: its process ended; the lock is free)" && grep -qE "^PHASE4 HOLD LEASES ([^ ]+ )*$PRPID\(node,uid=1000\)" <<< "$OUT"
  need "hold-status after kill -9: NONE (stale record), LEASES names the promotion, exit 1" $?
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: protected work that relies on a GO still holds the use lease $ULK (open in: $PRPID(node,uid=1000))" "$FP4 invalidate --reason 'after kill -9, during the paused promotion'"
  has "$OUT" "to end it now, as root: kill $PRPID"; need "the refusal prints the root kill line" $?
  prom_resume
  [ $PRC = 1 ] && grep -qE "release: REFUSED: access hold $H \(after validation, immediately before the link switch\): the hold's process [0-9]+ has ended" <<< "$POUT"
  need "the resumed promotion REFUSED (the hold's process ended), exit 1" $?
  [ "$(lk)" = "$L0" ]; need "links and events.log unchanged" $?; ln_none
  inval "after the promotion ended"; [ "$(epoch)" != "$E1" ]; need "the change proceeds once no lessee is left" $?
  X="pause-at-final-check:kill-9->status=NONE(LEASES names promote),invalidate=REFUSED(lease),promote=REFUSED(links unchanged),then invalidate=PASS";;
promote-after-check-eof) # r12: promotion paused AFTER its final check, just before the first rename; EOF: the switch completes, but the access
                       # lock stays effective through it (RELEASING, invalidate REFUSED, epoch unchanged); RELEASED only after promote exits.
                       # Rollback (the emergency path) is never gated by the hold
  inval "fixture: E1"; E1=$(epoch); r12_setup
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  prom_bg rename "$H"; need "the real promotion paused just before its first rename (after the final check)" $?
  L HARNESS "the owner ends the hold by end of input"; exec 6>&-
  releasing_is "$H" "$PRPID"
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: an access hold is being released (hold-id=$H" "$FP4 invalidate --reason 'during the switch'"
  ! has "$HOUT" "HOLD DRAINED"; need "no DRAINED before the promotion has exited" $?
  prom_resume
  [ $PRC = 0 ] && has "$POUT" "release: PROMOTED $RB; previous $RA." && has "$POUT" "afldb-phase4.sh use --hold-id $H -- systemctl restart afldb"
  need "the promotion completed (exit 0) and names the restart under the hold" $?
  ! has "$POUT" "$BARE" && [ "$(grep -c 'systemctl restart afldb' <<< "$POUT")" = 1 ]
  need "r13: the held promotion prints only the leased restart (no bare systemctl restart afldb)" $?
  [ "$(readlink $RR/current) $(readlink $RR/previous)" = "releases/$RB releases/$RA" ]; need "links current=$RB previous=$RA" $?
  tail -n 1 $RR/events.log | grep -q "\"accessHold\":{\"holdId\":\"$H\",\"epoch\":\"$E1\",\"boot\":\"$BOOT\"}"; need "the promote event records accessHold {holdId, epoch, boot}" $?
  [ "$(epoch)" = "$E1" ]; need "the access epoch was unchanged through the switch" $?
  hold_wait; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 1 none; no_record; lock_free; ln_none
  run both asarm $NODE $CHK/deploy/release.mjs rollback --to $RA --attended --root $RR --no-live --access-hold "$H"
  [ $RC = 0 ] && has "$OUT" "--access-hold ignored: a rollback (the emergency path) is never gated by an access hold"; need "rollback with no hold at all: exit 0, --access-hold ignored" $?
  has "$OUT" "$BARE" && ! has "$OUT" "use --hold-id"; need "r13: rollback keeps the ordinary restart instruction" $?
  [ "$(readlink $RR/current) $(readlink $RR/previous)" = "releases/$RA releases/$RB" ]; need "rolled back: current=$RA previous=$RB" $?
  inval "after the hold"
  X="pause-after-check:EOF->RELEASING,invalidate=REFUSED,switch completes(exit 0,accessHold in event),epoch unchanged,RELEASED after promote,rollback ungated";;
promote-checks)        # r12: promote --access-hold with no use lease, with another hold-id, and with the ACTIVE hold (no pause)
  inval "fixture: E1"; E1=$(epoch); r12_setup; L0=$(lk)
  prom_now 0123456789abcdef; [ $RC = 1 ] && has "$OUT" "release: REFUSED: access hold 0123456789abcdef (taking the use lease): $ULK does not exist"
  need "no use lease on this boot: REFUSED before validation, exit 1" $?
  [ "$(lk)" = "$L0" ]; need "nothing changed" $?
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  prom_now 0123456789abcdef; [ $RC = 1 ] && has "$OUT" "(before validation): the hold on record is $H, not 0123456789abcdef"; need "another hold-id: REFUSED before validation" $?
  prom_now "${H^^}"; [ $RC = 1 ] && has "$OUT" "--access-hold must be the 16-hex hold-id"; need "an upper-case hold-id: REFUSED as malformed" $?
  [ "$(lk)" = "$L0" ]; need "nothing changed" $?
  prom_now "$H"; [ $RC = 0 ] && has "$OUT" "release: access hold $H ACTIVE (epoch $E1); its use lease is held until this promotion ends" && has "$OUT" "release: PROMOTED $RB"
  need "the ACTIVE hold: PROMOTED, exit 0" $?
  has "$OUT" "afldb-phase4.sh use --hold-id $H -- systemctl restart afldb" && ! has "$OUT" "$BARE"; need "r13: only the leased restart is printed" $?
  ln_none
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none
  grep -q "waited-s=0)" <<< "$HOUT"; need "nothing to wait for at release (waited-s=0)" $?
  X="no-lease=REFUSED,other-id=REFUSED,malformed=REFUSED,active=PROMOTED,release waited-s=0";;
use-restart-eof)       # r12 (F-05, F-08): the owner's restart under `use`; EOF while it runs: RELEASING until it ends; a late lessee (use,
                       # promote) is REFUSED and does not extend the wait; after release, use is REFUSED; recovery = a new hold, then use
  inval "fixture: E1"; E1=$(epoch); r12_setup
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  use_bg "$H"; has "$UOUT" "PHASE4 USE ACTIVE hold-id=$H epoch=$E1 boot=$BOOT: the use lease is held"; need "use ACTIVE: the stand-in restart runs under the lease" $?
  US=$(sed -n 's/^USE-STARTED pid //p' <<< "$UOUT")
  L HARNESS "the owner ends the hold by end of input while the restart runs"; exec 6>&-
  releasing_is "$H" "$US"
  run p4 use --hold-id "$H" -- /usr/bin/true; [ $RC = 1 ] && has "$OUT" "PHASE4 USE REFUSED: hold $H is being released (state=releasing): the GO may no longer be used; nothing was run"
  need "a late use is REFUSED (state=releasing), exit 1" $?
  prom_now "$H"; [ $RC = 1 ] && has "$OUT" "(before validation): the hold is releasing"; need "a late promotion is REFUSED before validation" $?
  [ "$(lessees_but "$HPID")" = "$(printf '%s\n' $UPID $US | sort -u | tr '\n' ' ')" ]; need "only the restart holds the lease (the hold and its drain wait excluded): the refused lessees left no lease" $?
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: an access hold is being released (hold-id=$H" "$FP4 invalidate --reason 'during the restart'"
  use_end; [ $URC = 0 ] && has "$UOUT" "PHASE4 USE DONE hold-id=$H command-exit=0"; need "use DONE command-exit=0, exit 0" $?
  hold_wait; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 1 none; ln_none
  run p4 use --hold-id "$H" -- /usr/bin/true; [ $RC = 1 ] && has "$OUT" "PHASE4 USE REFUSED: no access hold is active (use needs the ACTIVE hold $H); nothing was run"
  need "after release: use is REFUSED, nothing run (recovery: roll back, or a new hold then use)" $?
  hold_bg --epoch "$E1" --boot "$BOOT"; H2=$HID; [ -n "$H2" ] && [ "$H2" != "$H" ]; need "recovery: a new hold on the same GO is ACTIVE ($H2)" $?
  run p4 use --hold-id "$H2" -- /usr/bin/bash -c 'echo RESTARTED'; [ $RC = 0 ] && has "$OUT" "RESTARTED" && has "$OUT" "PHASE4 USE DONE hold-id=$H2 command-exit=0"
  need "recovery: use under the new hold runs the restart, exit 0" $?
  run p4 use --hold-id "$H2" -- /usr/bin/bash -c 'exit 9'; [ $RC = 9 ] && has "$OUT" "PHASE4 USE DONE hold-id=$H2 command-exit=9"; need "use passes the command's exit status (9)" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$H2" "$E1" 0 none; ln_none
  inval "after the holds"
  X="use=ACTIVE,EOF->RELEASING(names restart),late use/promote=REFUSED(no extra lease),invalidate=REFUSED,DONE->RELEASED,after:use=REFUSED,new hold+use=PASS";;
hold-killed-during-use) # r12 (F-08): kill -9 of the hold while the restart runs under use: changes stay REFUSED on the lease until it ends
  inval "fixture: E1"; E1=$(epoch)
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  use_bg "$H"; US=$(sed -n 's/^USE-STARTED pid //p' <<< "$UOUT"); [ -n "$US" ]; need "use ACTIVE, the stand-in restart started ($US)" $?
  L HARNESS "kill -9 $HPID (the hold, not the restart)"; kill -9 "$HPID"; hold_wait; [ $HRC = 137 ]; need "the hold exited 137" $?
  hs; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD STATUS NONE (stale record hold-id=$H: its process ended; the lock is free)" && grep -qE "^PHASE4 HOLD LEASES .*$US\(bash,uid=0\)" <<< "$OUT"
  need "hold-status after kill -9: NONE (stale), LEASES names the restart" $?
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: protected work that relies on a GO still holds the use lease" "$FP4 invalidate --reason 'during the orphaned restart'"
  run p4 use --hold-id "$H" -- /usr/bin/true; [ $RC = 1 ] && has "$OUT" "PHASE4 USE REFUSED: hold $H is not active: its process ended"; need "a second use is REFUSED (the hold's process ended)" $?
  use_end; [ $URC = 0 ]; need "the orphaned restart ran to its end (exit 0)" $?; ln_none
  inval "after the orphaned restart ended"
  X="kill-9-during-use:status=NONE(LEASES names restart),invalidate=REFUSED(lease),use=REFUSED,then invalidate=PASS";;
lease-squatter)        # r12 (F-03): only root and arm's group can open the use lease; an arm squatter (shared or exclusive) is named with
                       # its uid and the root kill line, and ending it as root unblocks
  inval "fixture: E1"; E1=$(epoch)
  useradd -M -u 1001 -U -s /bin/bash other || { echo "STOP fixture other"; exit 1; }
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  O=$(setpriv --reuid=other --regid=other --init-groups /usr/bin/flock -n -s $ULK /usr/bin/true 2>&1 < /dev/null); ORC=$?
  [ $ORC != 0 ] && has "$O" "Permission denied"; need "another account cannot open the use lease (exit $ORC: $O)" $?
  setpriv --reuid=arm --regid=arm --init-groups /usr/bin/flock -o -s $ULK /usr/bin/sleep 600 < /dev/null > /dev/null 2>&1 4<&- 5<&- 6>&- &
  SQ=$!; wait_lessee "$SQ"; need "the squatter $SQ holds the lease" $?; L HARNESS "an arm process $SQ squats on the lease SHARED"
  L HARNESS "the owner types: release"; printf 'release\n' >&6
  releasing_is "$H" "$SQ"
  grep -q "$SQ(flock,uid=1000)" <<< "$HOUT"; need "the squatter is named $SQ(flock,uid=1000)" $?
  L HARNESS "as root, as the kill line says: kill $SQ"; kill "$SQ"; wait "$SQ" 2> /dev/null; pkill -u arm -x sleep
  hold_wait; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none; ln_none
  setpriv --reuid=arm --regid=arm --init-groups /usr/bin/flock -o -x $ULK /usr/bin/sleep 600 < /dev/null > /dev/null 2>&1 4<&- 5<&- 6>&- &
  SQ=$!; wait_lessee "$SQ"; need "the squatter $SQ holds the lease" $?; L HARNESS "an arm process $SQ squats on the lease EXCLUSIVELY (no hold)"
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: protected work that relies on a GO still holds the use lease $ULK (open in: $SQ(flock,uid=1000))" "$FP4 invalidate --reason 'squatter'"
  has "$OUT" "to end it now, as root: kill $SQ"; need "the refusal prints the root kill line" $?
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; [ -n "$H" ]; need "a hold can still be taken (it does not need the lease until release)" $?
  run p4 use --hold-id "$H" -- /usr/bin/true; [ $RC = 1 ] && has "$OUT" "PHASE4 USE REFUSED: the use lease is held EXCLUSIVELY"; need "use is REFUSED while the lease is held exclusively" $?
  kill "$SQ"; wait "$SQ" 2> /dev/null; pkill -u arm -x sleep
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$H" "$E1" 0 none; ln_none
  inval "after the squatters"
  # r12 round 2 (review F-01): a RESPAWNING arm squatter (two staggered loops) is not ended by a plain kill; the remedy printed with
  # the kill line (chmod 0600 the lease as root, then kill its holders) lets the access change run; the next hold restores 0640
  RL=(); for d in 0 1; do setpriv --reuid=arm --regid=arm --init-groups /usr/bin/bash -c "sleep $d; while :; do /usr/bin/flock -s $ULK /usr/bin/sleep 2; done" \
    < /dev/null > /dev/null 2>&1 4<&- 5<&- 6>&- & RL+=($!); done; L HARNESS "two staggered arm loops ${RL[*]} keep re-taking the lease SHARED"
  sleep 3; x=$(lessees); [ -n "$x" ]; need "the respawning squatter holds the lease (found: $x)" $?
  run p4 invalidate --reason 'respawning squatter'; [ $RC = 1 ] && has "$OUT" "if a holder comes back, first chmod 0600 $ULK (no new non-root holder can open it; the next hold restores 0640), then kill again"
  need "the refusal prints the durable remedy (chmod 0600, then kill)" $?
  L HARNESS "as root, as the refusal says: chmod 0600 $ULK, then kill the holders"; chmod 0600 "$ULK"
  for i in $(seq 1 50); do x=$(lessees); [ -z "$x" ] && break; kill $x 2> /dev/null; sleep 0.2; done
  [ -z "$(lessees)" ]; need "after chmod 0600 and kill, no process holds the lease (the loops cannot re-open it)" $?
  E0=$(epoch); run p4 invalidate --reason 'after the remedy'; [ $RC = 0 ] && [ "$(epoch)" != "$E0" ]; need "invalidate PASSes after the remedy, exit 0, new epoch" $?
  kill "${RL[@]}" 2> /dev/null; wait "${RL[@]}" 2> /dev/null; pkill -u arm -x sleep; pkill -u arm -x flock; E1=$(epoch)
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; [ "$(stat -c '%a %u' "$ULK")" = "640 0" ]; need "the next hold restores the lease to root:arm 0640" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; ln_none
  X="other uid=cannot open,arm shared squat->RELEASING names flock(uid=1000)+kill line->RELEASED after kill,exclusive squat->invalidate/use REFUSED,respawning squat->remedy(chmod 0600+kill)->invalidate PASS,next hold 0640";;
lease-preamble)        # r12: the use-lease block of the four leased successor P-scripts (byte-identical), run as arm: STOP with no lease,
                       # no hold, another id, a releasing hold; LEASE ACTIVE under the ACTIVE hold, and the lease is then held
  inval "fixture: E1"; E1=$(epoch)
  for f in r1-p2-ff.sh r1-p3-build.sh r1-p4-gate-promote.sh r1-p5-accept.sh; do
    sed -n '/^# --- R6 r12 use lease/,/^# --- end of the r12 use lease$/p' $IN/$f > /srv/r12-lease-$f; done
  BS=$(sha256sum /srv/r12-lease-* | awk '{print $1}' | sort -u); [ "$(wc -l <<< "$BS")" = 1 ] && [ "$(wc -l < /srv/r12-lease-r1-p2-ff.sh)" -gt 20 ]
  need "the lease block is byte-identical in P2, P3, P4 and P5 (sha256 ${BS:0:16}, $(wc -l < /srv/r12-lease-r1-p2-ff.sh) lines)" $?
  install -m 0644 /srv/r12-lease-r1-p2-ff.sh /srv/r12-lease.sh
  pre() { run asarm /usr/bin/bash -c "set -euo pipefail; . /srv/r12-lease.sh; afldb_lease $1; echo HELD-BY \$\$ \$(find /proc/\$\$/fd -maxdepth 1 -lname $ULK | wc -l); afldb_lease_check $1 before-ff"; }
  pre 0123456789abcdef; [ $RC = 1 ] && has "$OUT" "LEASE STOP: no use lease $ULK (root-owned, regular) on this boot"; need "no use lease: STOP" $?
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  pre "$H"; [ $RC = 0 ] && has "$OUT" "LEASE ACTIVE (start): hold-id=$H epoch=$E1 boot=$BOOT" && grep -qE '^HELD-BY [0-9]+ 1$' <<< "$OUT" && has "$OUT" "LEASE ACTIVE (before-ff): hold-id=$H"
  need "the ACTIVE hold: LEASE ACTIVE, the lease is held on fd 9, the re-check passes" $?
  pre 0123456789abcdef; [ $RC = 1 ] && has "$OUT" "LEASE STOP (start): the hold on record is $H, not 0123456789abcdef"; need "another hold-id: STOP" $?
  pre XYZ; [ $RC = 1 ] && has "$OUT" "LEASE STOP: HOLD_ID must be the 16-hex hold-id"; need "a malformed hold-id: STOP" $?
  use_bg "$H"; US=$(sed -n 's/^USE-STARTED pid //p' <<< "$UOUT"); exec 6>&-; releasing_is "$H" "$US"
  pre "$H"; [ $RC = 1 ] && has "$OUT" "LEASE STOP (start): hold $H is releasing"; need "a releasing hold: STOP" $?
  use_end; hold_wait; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$H" "$E1" 0 none
  pre "$H"; [ $RC = 1 ] && has "$OUT" "LEASE STOP (start): no access hold record"; need "after release: STOP (no hold)" $?
  ln_none
  X="block identical in P2-P5;no-lease=STOP,active=LEASE ACTIVE(held, re-check),other-id=STOP,malformed=STOP,releasing=STOP,released=STOP";;
use-bad-args)          # r12: malformed use calls are usage errors (exit 2), run nothing and create nothing
  for a in "use" "use --hold-id 0123456789abcdef" "use --hold-id xyz -- /usr/bin/true" "use --hold-id 0123456789ABCDEF -- /usr/bin/true" \
           "use -- /usr/bin/true" "use --hold-id 0123456789abcdef --epoch $(printf '0%.0s' {1..32}) -- /usr/bin/true" \
           "use --hold-id 0123456789abcdef --state /root/x -- /usr/bin/true" "hold-status --hold-id 0123456789abcdef -- /usr/bin/true"; do
    run p4 $a; [ $RC = 2 ] && has "$OUT" "usage: afldb-phase4.sh"; need "usage error, exit 2: $a" $?
  done
  [ ! -e /run/afldb-access ] && [ ! -e $AED ]; need "nothing was created (/run/afldb-access, $AED absent)" $?
  X="8-malformed-use-calls=usage(exit 2),nothing-created";;
hostgate-enforced)     # d4 (a): CAND's `release.mjs host-gate --not-after N --access-hold ID` (the exact call D4's P4 makes), as arm, on a host-state
                       # fixture that passes the gate by itself. NOTE: `--access-hold` is OPTIONAL in the tool (absent = no hold, exactly as
                       # before: deploy/release.mjs:1305-1308 and :1788); the tool alone does not force it, and host-gate only READS the hold
                       # record (:1791), it takes no use lease (promote does, :1492). The enforcement is P4's rule: P4 ALWAYS passes
                       # --access-hold and requires the exact lines `release: PROMOTION DEADLINE ENFORCED ...` and `release: ACCESS HOLD
                       # ENFORCED hold-id=<id> active` exactly once each (grep -Fxc = 1). Six refusals follow, each with zero hold lines.
  inval "fixture: E1"; E1=$(epoch); d4_tool; hg_fixture; Z0=0123456789abcdef; PAST=$(( $(date +%s) - 3600 ))
  hg $CHK - -; [ $RC = 0 ] && has "$OUT" "release: HOST GATE PASS" && [ "$(cnts ENFORCED)" = 0 ] && [ "$(cnts 'release: REFUSE')" = 0 ]
  need "control, no option given: the fixture passes the gate by itself (exit 0, HOST GATE PASS, no ENFORCED line, no REFUSE)" $?
  hg $CHK $FAR -; [ $RC = 0 ] && has "$OUT" "release: HOST GATE PASS" && [ "$(cntl "$(DL $FAR)")" = 1 ] && [ "$(cnts 'ACCESS HOLD ENFORCED')" = 0 ]
  need "--not-after alone: exit 0, the DEADLINE line once, no hold line (--access-hold absent = no hold, as before)" $?
  [ ! -e $ULK ]; need "no use lease exists on this boot" $?
  hg $CHK $FAR $Z0; [ $RC = 1 ] && has "$OUT" "release: HOST GATE REFUSED" && [ "$(cnts 'ACCESS HOLD ENFORCED')" = 0 ] \
    && has "$OUT" "access hold $Z0 (host-gate): no access hold record: $HREC does not exist" && [ "$(cntl "$(DL $FAR)")" = 1 ]
  need "(ii) no hold record, no use lease: exit 1, HOST GATE REFUSED, zero ACCESS HOLD ENFORCED lines, the refusal names the missing record" $?
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; [ -n "$H" ]; need "hold ACTIVE ($H)" $?
  hg $CHK $FAR $H; [ $RC = 0 ] && has "$OUT" "release: HOST GATE PASS" && ! has "$OUT" "HOST GATE REFUSED" && [ "$(cnts 'release: REFUSE')" = 0 ] \
    && [ "$(cntl "$(DL $FAR)")" = 1 ] && [ "$(cntl "$(HL $H)")" = 1 ] && [ "$(cnts 'ACCESS HOLD ENFORCED')" = 1 ]
  need "(i) the ACTIVE hold: exit 0, HOST GATE PASS, 'release: PROMOTION DEADLINE ENFORCED not-after=$FAR not-reached' once and 'release: ACCESS HOLD ENFORCED hold-id=$H active' once" $?
  hg $CHK $FAR $Z0; [ $RC = 1 ] && has "$OUT" "release: HOST GATE REFUSED" && [ "$(cnts 'ACCESS HOLD ENFORCED')" = 0 ] \
    && has "$OUT" "access hold $Z0 (host-gate): the hold on record is $H, not $Z0"
  need "(iii) another hold id: exit 1, HOST GATE REFUSED, zero hold lines, the refusal names the hold on record" $?
  NE=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n'); [[ $NE =~ ^[0-9a-f]{32}$ ]] && [ "$NE" != "$E1" ]; need "fixture: another 32-hex epoch ($NE)" $?
  printf '%s\n' "$NE" > $AED/epoch; L HARNESS "root rewrote $AED/epoch to $NE, a stand-in for a recorded access change (the hold's GO epoch is $E1)"
  hg $CHK $FAR $H; [ $RC = 1 ] && has "$OUT" "release: HOST GATE REFUSED" && [ "$(cnts 'ACCESS HOLD ENFORCED')" = 0 ] \
    && has "$OUT" "access hold $H (host-gate): the live access epoch is $NE, not the hold's $E1: an access change was recorded, the GO is VOID"
  need "(v) the live epoch changed under the ACTIVE hold: exit 1, HOST GATE REFUSED, the refusal names both epochs, zero hold lines" $?
  printf '%s\n' "$E1" > $AED/epoch; [ "$(epoch)" = "$E1" ]; need "the epoch is restored in place ($E1)" $?
  hg $CHK $FAR $H; [ $RC = 0 ] && [ "$(cntl "$(HL $H)")" = 1 ]; need "with the epoch restored the same call passes again (the refusal was the epoch, not the fixture)" $?
  hg $CHK $PAST $H; [ $RC = 1 ] && has "$OUT" "release: HOST GATE REFUSED" && [ "$(cnts 'PROMOTION DEADLINE ENFORCED')" = 0 ] \
    && has "$OUT" "release: REFUSE promotion deadline passed: --not-after $PAST" && [ "$(cntl "$(HL $H)")" = 1 ]
  need "(vi) --not-after in the past ($PAST): exit 1, HOST GATE REFUSED, zero DEADLINE ENFORCED lines (the hold is still reported: the two refusals are independent)" $?
  use_bg "$H"; US=$(sed -n 's/^USE-STARTED pid //p' <<< "$UOUT"); [ -n "$US" ]; need "a lessee (use) runs the stand-in restart ($US)" $?
  exec 6>&-; releasing_is "$H" "$US"
  hg $CHK $FAR $H; [ $RC = 1 ] && has "$OUT" "release: HOST GATE REFUSED" && [ "$(cnts 'ACCESS HOLD ENFORCED')" = 0 ] \
    && has "$OUT" "access hold $H (host-gate): the hold is releasing"
  need "(iv) a RELEASING hold (the owner ended it while a lessee runs): exit 1, HOST GATE REFUSED, zero hold lines" $?
  use_end; hold_wait; [ $HRC = 0 ]; need "hold exit 0" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none; no_record
  hg $CHK $FAR $H; [ $RC = 1 ] && has "$OUT" "release: HOST GATE REFUSED" && [ "$(cnts 'ACCESS HOLD ENFORCED')" = 0 ] \
    && has "$OUT" "access hold $H (host-gate): no access hold record: $HREC does not exist"
  need "(ii) after the hold was released: exit 1, HOST GATE REFUSED, zero hold lines" $?
  X="control PASS(no options),hold optional,(ii) no record=REFUSED,(i) ACTIVE=PASS(DEADLINE once,HOLD once),(iii) other id=REFUSED,(v) epoch changed=REFUSED,(vi) past deadline=REFUSED(no DEADLINE line),(iv) releasing=REFUSED,after release=REFUSED,zero hold lines on every refusal";;
hostgate-old-tool)     # d4 (b): the STALE candidate's release.mjs (17822b29, blob a0c82aa2, no --access-hold and no --not-after) on the SAME ACTIVE hold and the
                       # SAME fixture: it ignores both options, prints no ENFORCED line, so D4's P4 rule (grep -Fxc = 1 for the hold line and for
                       # the deadline line) fails and P4 STOPs before promote. Its promote is also run on a fresh fixture root, only to RECORD
                       # whether it switches links or refuses (documents WHY the stale candidate must STOP); that outcome is not a pass condition.
  inval "fixture: E1"; E1=$(epoch); d4_tool; hg_fixture; d4_root $CHKO $RRO
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; [ -n "$H" ]; need "hold ACTIVE ($H)" $?
  hg $CHK $FAR $H; [ $RC = 0 ] && [ "$(cntl "$(HL $H)")" = 1 ] && [ "$(cntl "$(DL $FAR)")" = 1 ]
  need "control: CAND's host-gate on this same hold and fixture prints both exact lines once (the absence below is the tool, not the state)" $?
  hg $CHKO $FAR $H; HGRC=$RC; HGOUT=$OUT
  L REAL "RECORD stale host-gate: exit $HGRC; lines: $(grep -c '' <<< "$HGOUT"); HOST GATE PASS=$(grep -c 'HOST GATE PASS' <<< "$HGOUT"); ACCESS HOLD ENFORCED=$(cnts 'ACCESS HOLD ENFORCED'); DEADLINE ENFORCED=$(cnts 'DEADLINE ENFORCED')"
  [ "$(cnts 'ACCESS HOLD ENFORCED')" = 0 ] && [ "$(cntl "$(HL $H)")" = 0 ]
  need "the stale host-gate prints zero 'ACCESS HOLD ENFORCED' lines (P4's grep -Fxc for 'release: ACCESS HOLD ENFORCED hold-id=$H active' = 0, not 1: P4 would STOP before promote)" $?
  [ "$(cnts 'DEADLINE ENFORCED')" = 0 ] && [ "$(cntl "$(DL $FAR)")" = 0 ]; need "the stale host-gate also prints no DEADLINE ENFORCED line (it predates --not-after)" $?
  L0O=$(readlink $RRO/current)"+"$(readlink $RRO/previous)
  run both asarm $NODE $CHKO/deploy/release.mjs promote $RB --attended --root $RRO --no-live --not-after $FAR --access-hold "$H"
  SPRC=$RC; SPOUT=$OUT
  L REAL "RECORD stale promote: exit $SPRC; links before $L0O, after $(readlink $RRO/current)+$(readlink $RRO/previous); switched=$([ "$(readlink $RRO/current)" = "releases/$RB" ] && echo YES || echo no); events.log lines=$(cnt_in $RRO/events.log ''); events naming accessHold=$(cnt_in $RRO/events.log accessHold); output lines naming the hold=$(grep -ci 'access hold' <<< "$SPOUT"); ACCESS HOLD ENFORCED=$(grep -c 'ACCESS HOLD ENFORCED' <<< "$SPOUT")"
  ! has "$SPOUT" "ACCESS HOLD ENFORCED"; need "the stale promote prints no 'ACCESS HOLD ENFORCED' line either" $?
  ln_none
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$H" "$E1" 0 none; ln_none
  X="control(CAND prints both lines),stale host-gate exit $HGRC with zero ACCESS HOLD ENFORCED and zero DEADLINE ENFORCED lines (P4 STOPs),stale promote recorded: exit $SPRC switched=$([ "$(readlink $RRO/current)" = "releases/$RB" ] && echo YES || echo no)";;
p4-script-negatives)   # d4 (c): the NEW r1-p4-gate-promote.sh. Sourced with R1_LIB_ONLY=1 as arm it defines p4_cutoff and p4_before_cutoff before
                       # the seam; they are checked here against the script's own interface (`p4_cutoff LITERAL [LABEL]` prints the epoch seconds
                       # on stdout and returns 0, or prints a STOP line and returns 1; `p4_before_cutoff CUTOFF_S NOW_MS` returns 0 iff
                       # NOW_MS <= CUTOFF_S*1000). Then the whole script is run as arm with its literal unchanged: it must STOP on the PENDING
                       # cutoff, exit 1, BEFORE taking the use lease and before any link changes (the container's hostname is afldb-prod, so
                       # its host guard admits it; no hold and no use lease exist). main() does `cd /home/arm/projects/afldb` before the cutoff
                       # check, so that directory is created empty here (a stand-in; it is not a git checkout and is never reached beyond the cd).
  install -m 0644 $IN/r1-p4-gate-promote.sh $P4S || { echo "STOP staging P4"; exit 1; }
  L FIXTURE "P4 script staged at $P4S (sha256 $(sha256sum < $P4S | cut -c1-16), $(grep -c '' $P4S) lines)"
  p4lib() { run both asarm /usr/bin/bash -c "export R1_LIB_ONLY=1; . $P4S; \"\$@\"" d4-lib "$@"; }
  asarm /usr/bin/bash -c "export R1_LIB_ONLY=1; . $P4S; declare -F p4_cutoff p4_before_cutoff" > /dev/null 2>&1 < /dev/null
  need "sourced with R1_LIB_ONLY=1, the script defines p4_cutoff and p4_before_cutoff and returns (main did not run)" $?
  run both asarm /usr/bin/bash -c "export R1_LIB_ONLY=1; . $P4S; declare -f p4_cutoff p4_before_cutoff"
  p4lib p4_cutoff PENDING; [ $RC = 1 ] && has "$OUT" STOP && has "$OUT" PENDING; need "p4_cutoff PENDING: rc 1 and the PENDING STOP line" $?
  for v in "" tomorrow 2026-12-08 "2026-12-08 11:30:00" "2026-02-30 11:30"; do
    p4lib p4_cutoff "$v"; [ $RC = 1 ] && has "$OUT" STOP; need "p4_cutoff '$v': rc 1 and a STOP line" $?
  done
  GV='2026-12-08 11:30'
  o=$(asarm /usr/bin/bash -c "export R1_LIB_ONLY=1; . $P4S; \"\$@\"" d4-lib p4_cutoff "$GV" 2> /dev/null < /dev/null); rc=$?
  C=$(tail -n 1 <<< "$o"); L RUN "p4_cutoff '$GV' (stdout; exit $rc): $o"
  # orchestrator edit (1 Dec): p4_cutoff now also requires the real zone (AEDT/AEST abbreviation), because without zoneinfo
  # TZ=Australia/Melbourne silently means UTC. A container without tzdata must STOP on the well-formed value; with tzdata, rc 0.
  if [ -e /usr/share/zoneinfo/Australia/Melbourne ]; then
    [ $rc = 0 ] && [[ $C =~ ^[0-9]{10}$ ]] && [ "$C" = "$(date -u -d '2026-12-08 00:30' +%s)" ]; need "p4_cutoff '$GV' (tz database present): rc 0 and the AEDT epoch $C" $?
  else
    [ $rc = 1 ] && has "$o" "no Australia/Melbourne zone data"; need "p4_cutoff '$GV' (tz database ABSENT in this container): rc 1, STOP naming the missing zone data (never a silent UTC reading)" $?
    C=$(date -u -d '2026-12-08 00:30' +%s); L RUN "boundary checks use the AEDT epoch of '$GV' computed in UTC: $C"
  fi
  p4lib p4_before_cutoff "$C" "$(( C * 1000 ))"; [ $RC = 0 ]; need "p4_before_cutoff at exactly CUTOFF*1000 ms: rc 0 (permitted)" $?
  p4lib p4_before_cutoff "$C" "$(( C * 1000 + 1 ))"; [ $RC = 1 ]; need "p4_before_cutoff at CUTOFF*1000 + 1 ms: rc 1 (refused)" $?
  p4lib p4_before_cutoff "$C" "$(( C * 1000 - 1 ))"; [ $RC = 0 ]; need "p4_before_cutoff at CUTOFF*1000 - 1 ms: rc 0 (permitted)" $?
  AR=/home/arm/afldb-releases
  asarm /usr/bin/bash -c "mkdir -p /home/arm/projects/afldb $AR/releases && ln -s releases/d4-cur $AR/current && ln -s releases/d4-prev $AR/previous" || { echo "STOP fixture links"; exit 1; }
  LK0="$(readlink $AR/current) $(readlink $AR/previous)"; [ ! -e /run/afldb-access ]; need "before: no /run/afldb-access (no hold, no use lease) on this boot" $?
  run both asarm /usr/bin/bash -c "exec /usr/bin/bash -s -- 18a018d6c086-d4P4Fixture 0123456789abcdef < $P4S"
  [ $RC = 1 ]; need "the NEW P4 script, literal unchanged, exits 1" $?
  has "$OUT" STOP && has "$OUT" PENDING; need "it STOPs on the PENDING cutoff" $?
  ! has "$OUT" LEASE && [ ! -e /run/afldb-access ] && [ -z "$(lessees)" ]; need "no use lease was taken: no LEASE line, no /run/afldb-access, no lessee" $?
  ! has "$OUT" "== R1 P4 host-gate" && ! has "$OUT" "== R1 P4 promote"; need "neither the host-gate nor the promote step was reached" $?
  [ "$(readlink $AR/current) $(readlink $AR/previous)" = "$LK0" ] && [ ! -e $AR/events.log ]; need "links unchanged and no events.log written ($LK0)" $?
  X="p4_cutoff PENDING/''/tomorrow/date-only/with-seconds/2026-02-30=rc 1 STOP,well-formed=rc 0 10 digits,p4_before_cutoff exact=0 +1ms=1,whole script STOPs on PENDING exit 1 before the lease and any link";;
*) echo "STOP unknown scenario $N"; exit 2;;
esac
[ -e "$ULK" ] && ln_none   # r12: no process holds the use lease at the end of any scenario
[ $OKS = 1 ] && echo "SCENARIO $N PASS expect=$X got=$X" || echo "SCENARIO $N FAIL expect=$X got=failed:$WHY"
