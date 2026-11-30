#!/bin/bash
# p4-scen.sh (R6 r10, 28 Nov 2026). REHEARSAL ONLY: runs INSIDE one disposable container on streamanator (pinned Ubuntu 24.04 image
# plus the sudo package; --network none, never --privileged, no bind mount), started by p4-host.sh. Never production.
# `docker run` as root stands in for both root sessions, [CON] and [ADM-ROOT] [HARNESS]. Every account, group and sudoers change
# below happens inside this container only [FIXTURE]. Real sudo, gpasswd and visudo run throughout [REAL].
# r10 (Astra case 4): the script is staged as the procedure stages it (/root/afldb-r10-phase4 with its SHA256SUMS); entry makes its
# own state directory and prints PHASE4 STATE/SEAL; apply, verify and backout are run ONLY with the state and seal parsed from the
# output of the step before, and each printed command is run as printed, by a FRESH `env -i bash -c` process standing in for a new
# console session. r9's scenarios that used --dispose are replaced by --remove-grant ones; the refusal scenarios are kept.
# r11 (29 Nov 2026): twelve scenarios for the access lock, hold and hold-status. Every ordering is coordinated by FIFOs: a hold runs in
# the background with its stdin and stdout on FIFOs, and the scenario acts only after a BLOCKING read has seen the line it waits for
# (ACTIVE, ACTION-STARTED, `locked`); `read -t 120` is a failure guard, never a synchronisation. No sleep orders any step.
# r12 (29 Nov 2026, Astra release case 3): eleven scenarios for the use lease, `use`, and the REAL deploy/release.mjs promote run as
# arm under a hold, paused by r12-pause.cjs where Astra paused it; after every scenario that made a use lease, no process holds it.
# The container has CAP_SYS_PTRACE (p4-host.sh, r12) so that root, as on production, can read /proc/<pid>/fd of arm's processes:
# without it the lessee lists and every leases=none check would be blind to arm (iteration run it1, 29 Nov).
# r13 (29 Nov 2026, Astra MED 1): a held promotion prints only the leased restart; rollback keeps the ordinary one.
# Usage: bash p4-scen.sh <scenario>; prints `SCENARIO <name> PASS|FAIL expect=... got=...`.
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

fixture
case $N in
group-only)            # production's shape: entry PASS group-only; apply; verify PASS; owner-checks B1/B2/B3/B5 before and after
  OCB=$(oc_b); L REAL "owner-checks before: $(tr '\n' '|' <<< "$OCB")"
  entry_ok group-only
  [ "$(grep -c '^PHASE4 ENTRY match ' <<< "$E")" = 1 ] && has "$E" "token %sudo class group-only"; need "exactly one match, %sudo, class group-only" $?
  agree; apply_ok; verify_is PASS
  OCA=$(oc_b); L REAL "owner-checks after: $(tr '\n' '|' <<< "$OCA")"
  for c in B1 B2 B3 B5; do grep -q "^CHECK $c PASS" <<< "$OCA"; need "owner-checks $c PASS after Phase 4" $?; done
  X="entry=PASS(group-only),apply=PASS(epoch),verify=PASS,B1-B3,B5=PASS";;
group-only-backout)    # the printed back-out, from a fresh console, restores the pre-change state
  S0=$(snap); entry_ok group-only; apply_ok; verify_is PASS; backout_is PASS
  [ "$(snap)" = "$S0" ]; need "after backout: sudoers scope, /etc/group, /etc/gshadow, id arm and sudo -l -U arm equal the pre-change snapshot" $?
  X="entry=PASS,apply=PASS,verify=PASS,backout=PASS(fresh console),state=pre-change";;
grant-refused-then-retry) # Astra case 4: a refused first entry (the grant is listed, not selected); a retry in a NEW directory with
                       # the listed token; apply; verify; back-out from a fresh console with the printed command: bytes, owner,
                       # mode and membership restored exactly
  add_rule /etc/sudoers.d/90-arm 0440 $'# deploy access for arm (fixture)\nDefaults env_keep += "LANG"\narm ALL=(ALL) NOPASSWD: ALL\n# trailing comment kept'
  cp -p /etc/sudoers.d/90-arm /root/fixture-90-arm; PRE_L=$(sudo -n -l -U arm 2>&1 < /dev/null); S0=$(snap); G0=$(id -Gn arm)
  [ "$(arm_sudo)" = 0 ]; need "before: arm runs sudo -n id -u as root (the NOPASSWD rule)" $?
  entry_refused "/etc/sudoers.d/90-arm:3 names arm"; ST1=$ST
  TOK=$(token_for /etc/sudoers.d/90-arm "$E"); L CHECK "listed token: $TOK"
  [[ $TOK =~ ^/etc/sudoers\.d/90-arm:3-3:[0-9a-f]{64}:[0-9a-f]{64}$ ]]; need "the refusal lists the exact --remove-grant token for line 3" $?
  [ "$(sha256sum < /etc/sudoers.d/90-arm | cut -c1-64)" = "${TOK##*:}" ]; need "the token's file digest is the file's sha256" $?
  sleep 1.1; entry_ok group-and-grants --remove-grant "$TOK"
  [ "$ST" != "$ST1" ] && [ -d "$ST1" ]; need "the retry made a NEW state directory ($ST, not $ST1; the refused one is kept)" $?
  has "$E" "/etc/sudoers.d/90-arm:3 token arm class selected"; need "90-arm:3 classified selected" $?
  has "$E" "/etc/sudoers.d/90-arm loses ONLY line(s) 3(arm) and keeps every other line byte for byte"; need "entry names the one line to remove" $?
  refuse_is APPLY "has seal none, not the given" "$(printed ENTRY "apply (4.1, [ADM-ROOT])" "$E" | sed "s#--state $ST#--state $ST1#")"
  apply_ok
  WANT=$(sed '3d' /root/fixture-90-arm); [ "$(cat /etc/sudoers.d/90-arm)" = "$WANT" ]; need "90-arm now holds every line but line 3, byte for byte (the Defaults line and both comments kept)" $?
  [ "$(stat -c '%u %g %a' /etc/sudoers.d/90-arm)" = "0 0 440" ]; need "90-arm keeps root:root 0440" $?
  A2=$(arm_sudo); [ "$A2" != 0 ]; need "after apply: arm can no longer sudo -n ($A2)" $?
  verify_is PASS; has "$V" "check file PASS /etc/sudoers.d/90-arm equals its planned record"; need "verify checks the exact planned bytes" $?
  backout_is PASS
  exact /etc/sudoers.d/90-arm /root/fixture-90-arm
  [ "$(id -Gn arm)" = "$G0" ]; need "after backout: arm's groups equal the original membership ($G0)" $?
  [ "$(arm_sudo)" = 0 ]; need "after backout: arm runs sudo -n id -u as root again" $?
  [ "$(sudo -n -l -U arm 2>&1 < /dev/null)" = "$PRE_L" ]; need "after backout: sudo -l -U arm equals the pre-change answer" $?
  [ "$(snap)" = "$S0" ]; need "after backout: the whole snapshot equals pre-change" $?
  X="entry1=REFUSED(token listed),entry2=PASS(new dir),wrong-dir-apply=REFUSED,apply=PASS,verify=PASS,fresh-console-backout=PASS(exact)";;
two-grants-one-selected) # Astra case 4: two grants in one file, only one selected: the other blocks entry; both selected: only those
                       # two lines go, an unrelated rule for another user in the same file is kept byte for byte
  useradd -m -U -s /bin/bash deploy
  add_rule /etc/sudoers.d/90-ops 0440 $'# ops (fixture)\narm ALL=(root) NOPASSWD: /usr/bin/systemctl restart afldb\ndeploy ALL=(root) /usr/bin/id\narm ALL=(root) /usr/bin/journalctl'
  cp -p /etc/sudoers.d/90-ops /root/fixture-90-ops; S0=$(snap)
  entry_refused "/etc/sudoers.d/90-ops:2 names arm"
  T2=$(token_for /etc/sudoers.d/90-ops:2 "$E"); T4=$(token_for /etc/sudoers.d/90-ops:4 "$E"); L CHECK "tokens: $T2 | $T4"
  [[ $T2 == /etc/sudoers.d/90-ops:2-2:* && $T4 == /etc/sudoers.d/90-ops:4-4:* ]]; need "each grant is listed with its own token" $?
  entry_refused "/etc/sudoers.d/90-ops:4 names arm" --remove-grant "$T2"
  has "$E" "/etc/sudoers.d/90-ops:2 token arm class selected"; need "line 2 is selected" $?
  ! has "$(grep '^PHASE4 ENTRY RESULT' <<< "$E")" "90-ops:2 names"; need "only the unselected line 4 blocks entry" $?
  entry_refused "--remove-grant /etc/sudoers.d/90-ops:2-2 is given twice" --remove-grant "$T2" --remove-grant "$T2" --remove-grant "$T4"
  entry_ok group-and-grants --remove-grant "$T2" --remove-grant "$T4"
  apply_ok
  [ "$(cat /etc/sudoers.d/90-ops)" = $'# ops (fixture)\ndeploy ALL=(root) /usr/bin/id' ]; need "90-ops holds exactly its comment and the deploy rule" $?
  has "$(sudo -n -l -U deploy 2>&1 < /dev/null | cat)" "/usr/bin/id"; need "deploy's unrelated rule still works" $?
  verify_is PASS; backout_is PASS; exact /etc/sudoers.d/90-ops /root/fixture-90-ops
  [ "$(snap)" = "$S0" ]; need "after backout: the whole snapshot equals pre-change" $?
  X="one-selected=REFUSED(line 4),duplicate=REFUSED,both=PASS,unrelated-kept,verify=PASS,backout=PASS(exact)";;
selection-refused)     # Astra case 4: ambiguous, changed, malformed or unknown selections are refused before any change
  add_rule /etc/sudoers.d/90-arm 0440 $'# fixture\nUser_Alias OPS = deploy, \\\n    arm\nOPS ALL=(ALL) NOPASSWD: ALL'
  entry_refused "names arm"; TOK=$(token_for /etc/sudoers.d/90-arm "$E"); L CHECK "listed token: $TOK"
  [[ $TOK == /etc/sudoers.d/90-arm:2-3:* ]]; need "the continued User_Alias is listed as ONE logical line, lines 2-3" $?
  F=${TOK%%:*}; R=${TOK#*:}; SPAN=${R%%:*}; R=${R#*:}; SS=${R%%:*}; FS=${R#*:}
  entry_refused "lines 2-2 are not exactly one logical line" --remove-grant "$F:2-2:$SS:$FS"
  entry_refused "the text of those lines differs from the reviewed listing" --remove-grant "$F:$SPAN:$(printf 'x\n' | sha256sum | cut -c1-64):$FS"
  entry_refused "is malformed" --remove-grant "$F:$SPAN:$SS"
  entry_refused "--remove-grant /etc/sudoers.d/91-none:1-1: /etc/sudoers.d/91-none is not a regular sudoers file here" --remove-grant "/etc/sudoers.d/91-none:1-1:$SS:$FS"
  run p4 entry --dispose /etc/sudoers.d/90-arm; [ $RC = 2 ] && has "$OUT" "--dispose (r9, file-wide) is withdrawn in r10"; need "--dispose is a usage error (exit 2)" $?
  printf '# reviewed, then edited\n' >> /etc/sudoers.d/90-arm; L FIXTURE "90-arm edited after the listing was reviewed"
  entry_refused "/etc/sudoers.d/90-arm changed since the reviewed listing" --remove-grant "$TOK"
  X="span=REFUSED,text=REFUSED,malformed=REFUSED,unknown-file=REFUSED,--dispose=usage,changed-file=REFUSED";;
old-snapshot-rejected) # Astra case 4: attempt 1 applied and backed out; attempt 2 applied. Back-out with attempt 1's state and seal,
                       # or attempt 2's state with attempt 1's seal, is refused before any change; attempt 2's printed back-out
                       # restores bytes, owner, mode and membership; attempt 1 cannot be applied again
  add_rule /etc/sudoers.d/90-arm 0440 $'# fixture\narm ALL=(ALL) NOPASSWD: ALL'
  cp -p /etc/sudoers.d/90-arm /root/fixture-90-arm; S0=$(snap); G0=$(id -Gn arm)
  entry_refused "names arm"; TOK=$(token_for /etc/sudoers.d/90-arm "$E")
  sleep 1.1; entry_ok group-and-grants --remove-grant "$TOK"; E1=$E; ST1=$ST; SL1=$SL; apply_ok; A1=$A; backout_is PASS
  sleep 1.1; entry_ok group-and-grants --remove-grant "$TOK"; ST2=$ST; SL2=$SL; apply_ok
  [ "$SL2" != "$SL1" ]; need "the two attempts have different seals although they record the same host state ($SL1 / $SL2)" $?
  B1=$(backout_cmd | sed "s#--state $ST2 --seal $SL2#--state $ST1 --seal $SL1#")
  refuse_is BACKOUT "this host records [$ST2 $SL2] as the applied attempt, not $ST1" "$B1"
  refuse_is BACKOUT "has seal $SL2, not the given $SL1" "$(backout_cmd | sed "s#--seal $SL2#--seal $SL1#")"
  refuse_is APPLY "this host records an applied attempt that has not been backed out" "$(printed ENTRY "apply (4.1, [ADM-ROOT])" "$E1")"
  backout_is PASS; exact /etc/sudoers.d/90-arm /root/fixture-90-arm
  [ "$(id -Gn arm)" = "$G0" ]; need "arm's membership is the original one ($G0)" $?
  [ "$(snap)" = "$S0" ]; need "the whole snapshot equals pre-change" $?
  refuse_is APPLY "this attempt was applied once already" "$(printed ENTRY "apply (4.1, [ADM-ROOT])" "$E1")"
  grep -c '' $AED/changes.log > /dev/null; L REAL "changes.log: $(tr '\n' '|' < $AED/changes.log)"
  [ "$(grep -c ' apply old=' $AED/changes.log)" = 2 ] && [ "$(grep -c ' backout old=' $AED/changes.log)" = 2 ]; need "changes.log records two applies and two back-outs, each with a new epoch" $?
  X="attempt1=apply+backout,attempt2=apply,old-state=REFUSED,old-seal=REFUSED,apply-while-applied=REFUSED,backout2=PASS(exact),reapply1=REFUSED";;
etc-sudoers-grant|refuse-select-percent-sudo) # /etc/sudoers carries an arm rule beside the stock %sudo line: the arm rule is selected
                       # and removed, %sudo is never edited and afldb-admin keeps its route; selecting the %sudo line is refused
  useradd -m -U -s /bin/bash afldb-admin && usermod -a -G sudo afldb-admin; L FIXTURE "$(id afldb-admin) (the admin: sudo by group, 1.8)"
  printf '%s\n' '# deploy access for arm (fixture)' 'arm ALL=(ALL) NOPASSWD: ALL' >> /etc/sudoers; visudo -c > /dev/null 2>&1; need "fixture: visudo -c with the appended arm rule" $?
  NS=$(grep -n '^%sudo[[:space:]]' /etc/sudoers | cut -d: -f1); NA=$(grep -n '^arm[[:space:]]' /etc/sudoers | cut -d: -f1); SL0=$(sed -n "${NS}p" /etc/sudoers)
  snapm() { snap | grep -vE ' /etc/(group|gshadow)$'; getent group sudo | cut -d: -f4 | tr ',' '\n' | sort | tr '\n' ' '; }
  cp -p /etc/sudoers /root/fixture-sudoers; S0=$(snapm); AL0=$(sudo -n -l -U afldb-admin 2>&1 < /dev/null | cat)
  entry_refused "/etc/sudoers:$NA names arm"; TOK=$(token_for /etc/sudoers "$E")
  if [ $N = etc-sudoers-grant ]; then
    sleep 1.1; entry_ok group-and-grants --remove-grant "$TOK"
    has "$E" "/etc/sudoers:$NS token %sudo class group-only"; need "%sudo stays group-only" $?
    has "$E" "KEEP %sudo line(s) $NS(%sudo)"; need "entry says to keep the %sudo line" $?
    apply_ok; verify_is PASS
    grep -qxF -- "$SL0" /etc/sudoers && ! grep -q '^arm[[:space:]]' /etc/sudoers; need "after apply: the %sudo line is there, the arm rule is gone" $?
    has "$V" "check admin-sudo-l PASS"; need "verify: sudo -l -U afldb-admin equals its pre-change record" $?
    backout_is PASS; exact /etc/sudoers /root/fixture-sudoers
    [ "$(snapm)" = "$S0" ]; need "after backout: the snapshot equals pre-change (sudo members compared as a set)" $?
    X="entry=PASS(%sudo kept),apply=PASS,verify=PASS(admin-sudo-l),backout=PASS(exact)"
  else
    FS=$(sha256sum < /etc/sudoers | cut -c1-64); SS=$(sed -n "${NS},${NS}p" /etc/sudoers | sha256sum | cut -c1-64)
    entry_refused "finds no grant other than %sudo on those lines" --remove-grant "/etc/sudoers:$NS-$NS:$SS:$FS" --remove-grant "$TOK"
    has "$(grep '^PHASE4 ENTRY RESULT' <<< "$E")" "those lines also hold %sudo"; need "the refusal says the selection holds %sudo" $?
    X="select-%sudo=REFUSED,nothing-changed"
  fi;;
refuse-mixed-line)     # one line names %sudo and arm: selecting it is refused, since no edit could keep one and not the other
  add_rule /etc/sudoers.d/86-mixed 0440 $'# fixture\n%sudo,arm ALL=(ALL) ALL'
  entry_refused "/etc/sudoers.d/86-mixed:2 names arm"; TOK=$(token_for /etc/sudoers.d/86-mixed "$E")
  entry_refused "--remove-grant /etc/sudoers.d/86-mixed:2-2: those lines also hold %sudo" --remove-grant "$TOK"
  X="entry=REFUSED(86-mixed:2 %sudo shares the line),nothing-changed";;
apply-host-changed)    # the host changed between entry and apply: apply refuses before any change, the epoch is unchanged
  entry_ok group-only; add_rule /etc/sudoers.d/95-late 0440 'deploy ALL=(root) /usr/bin/id'
  refuse_is APPLY "/etc/sudoers.d/95-late was added after entry" "$(printed ENTRY "apply (4.1, [ADM-ROOT])" "$E")"
  [ ! -e $AED/epoch ]; need "no epoch was written (the host never had one)" $?
  X="apply=REFUSED(95-late added),nothing-changed,no-epoch";;
invalidate)            # an access change outside the script, recorded by the owner: a new epoch and a log line, nothing else
  S0=$(snap); run p4 invalidate --reason "authorized_keys of afldb-admin rotated by hand"; e1=$(epoch)
  [ $RC = 0 ] && has "$OUT" "PHASE4 INVALIDATE RESULT PASS"; need "invalidate PASS" $?
  has "$OUT" "PHASE4 INVALIDATE VOID: STOP: every saved 4.4, 4.5 and 4.6 output"; need "invalidate prints VOID" $?
  [[ $e1 =~ ^[0-9a-f]{32}$ ]] && [ "$(stat -c '%U:%G %a' $AED/epoch)" = "root:root 644" ] && [ "$(stat -c '%U:%G %a' $AED)" = "root:root 755" ]; need "the epoch is 32 hex, root:root 0644, in a root:root 0755 directory" $?
  run p4 invalidate --reason "second change"; [ "$(epoch)" != "$e1" ]; need "a second invalidate writes another new epoch" $?
  grep -q 'invalidate old=none new=.* invalidate:_authorized_keys_of_afldb-admin_rotated_by_hand' $AED/changes.log; need "changes.log names the reason" $?
  [ "$(snap)" = "$S0" ]; need "nothing else changed" $?
  run p4 invalidate; [ $RC = 2 ]; need "invalidate without --reason is a usage error" $?
  X="invalidate=PASS(new epoch, logged, VOID),nothing-else-changed";;
late-grant)            # a grant file added after apply: verify STOP names it; back-out REFUSES before any change naming it; after
                       # the owner removes it by hand, back-out PASS and the state is pre-change
  S0=$(snap); entry_ok group-only; apply_ok
  add_rule /etc/sudoers.d/95-late 0440 'arm ALL=(ALL) NOPASSWD: ALL'
  verify_is STOP; has "$V" "/etc/sudoers.d/95-late was added"; need "verify names the added file" $?
  has "$V" "Do NOT return to step 4.1"; need "verify says back out, never go back to 4.1" $?
  has "$V" "--state $ST --seal $SL"; need "verify's STOP prints the back-out with this state and seal" $?
  refuse_is BACKOUT "/etc/sudoers.d/95-late was added after entry: review it in [CON], remove it by hand" "$(backout_cmd)"
  rm /etc/sudoers.d/95-late; L FIXTURE "the owner removes /etc/sudoers.d/95-late by hand after review"
  backout_is PASS; [ "$(snap)" = "$S0" ]; need "after the back-out: snapshot equals pre-change" $?
  X="verify=STOP(95-late added),backout=REFUSED(names 95-late),manual-rm,backout=PASS,state=pre-change";;
unplanned-edit)        # a change outside the plan: verify STOP; back-out REFUSES before any change naming the file and the exact
                       # restore command; after it is run by hand, back-out PASS
  S0=$(snap); entry_ok group-only; apply_ok
  printf '# an unplanned edit\n' >> /etc/sudoers.d/README
  verify_is STOP; has "$V" "/etc/sudoers.d/README changed outside the plan"; need "verify names README" $?
  refuse_is BACKOUT "/etc/sudoers.d/README is in neither its recorded nor its planned state" "$(backout_cmd)"
  FIX=$(sed -n 's/.*restore it by hand with: \(install [^,]*\), then run back-out again.*/\1/p' <<< "$OUT" | head -n 1); L CHECK "printed restore: $FIX"
  fresh "$FIX"; need "the printed restore command runs" $?
  backout_is PASS; [ "$(snap)" = "$S0" ]; need "after the back-out: snapshot equals pre-change" $?
  X="verify=STOP(README),backout=REFUSED(README),manual-restore,backout=PASS,state=pre-change";;
state-tamper)          # a state record changed after entry: apply, verify and backout refuse it and change nothing
  entry_ok group-only; chmod u+w $ST/groups.pre; echo extra >> $ST/groups.pre
  refuse_is APPLY "seal check (SHA256SUMS) failed" "$(printed ENTRY "apply (4.1, [ADM-ROOT])" "$E")"
  chmod u+w $ST/SHA256SUMS; (cd $ST && sha256sum -- groups.pre > /dev/null; sed -i "s/^[0-9a-f]\{64\}  groups.pre\$/$(sha256sum < $ST/groups.pre | cut -c1-64)  groups.pre/" SHA256SUMS)
  refuse_is APPLY "not the given $SL" "$(printed ENTRY "apply (4.1, [ADM-ROOT])" "$E")"
  X="tampered-record=REFUSED(seal),resealed=REFUSED(seal differs),nothing-changed";;
refuse-90-arm)         # an explicit grant naming arm, not selected: REFUSED; a refused state can never be applied or backed out
  add_rule /etc/sudoers.d/90-arm 0440 'arm ALL=(ALL) NOPASSWD: ALL'
  OCB=$(oc_b); L REAL "owner-checks: $(tr '\n' '|' <<< "$OCB")"
  entry_refused "/etc/sudoers.d/90-arm:1 names arm"; agree
  refuse_is APPLY "has seal none" "env -i PATH=/usr/sbin:/usr/bin LC_ALL=C /usr/bin/bash --noprofile --norc $P4 apply --state $ST --seal $(printf '0%.0s' {1..64})"
  refuse_is BACKOUT "has seal none" "env -i PATH=/usr/sbin:/usr/bin LC_ALL=C /usr/bin/bash --noprofile --norc $P4 backout --state $ST --seal $(printf '0%.0s' {1..64})"
  X="entry=REFUSED(90-arm:1 arm),apply/backout of it=REFUSED,nothing-changed";;
refuse-user-alias)     # a User_Alias naming arm
  add_rule /etc/sudoers.d/80-alias 0440 $'User_Alias OPS = deploy, arm\nOPS ALL=(ALL:ALL) ALL'
  OCB=$(oc_b); entry_refused "/etc/sudoers.d/80-alias:1 names arm"; agree
  X="entry=REFUSED(80-alias:1 arm),nothing-changed";;
refuse-group-adm)      # %adm while arm is in adm
  add_rule /etc/sudoers.d/70-adm 0440 '%adm ALL=(root) /usr/bin/journalctl'
  OCB=$(oc_b); entry_refused "/etc/sudoers.d/70-adm:1 names %adm"; agree
  X="entry=REFUSED(70-adm:1 %adm),nothing-changed";;
refuse-admin-group)    # arm in admin (sudo's other admin group; the default sudoers names %admin)
  groupadd admin && usermod -a -G admin arm; L FIXTURE "$(id arm)"
  entry_refused "arm is in group admin"
  X="entry=REFUSED(arm in admin),nothing-changed";;
refuse-include)        # an include directive with a target other than /etc/sudoers.d
  : > /etc/sudoers.local; chmod 0440 /etc/sudoers.local
  add_rule /etc/sudoers.d/60-inc 0440 '@include /etc/sudoers.local'
  entry_refused "include directive '@include /etc/sudoers.local' names a target other than /etc/sudoers.d"
  X="entry=REFUSED(@include /etc/sudoers.local),nothing-changed";;
refuse-escaped-alias)  # `ar\m` in a User_Alias is arm to sudo, and B3 does not see it
  add_rule /etc/sudoers.d/84-esc 0440 $'User_Alias OPS = deploy, ar\\m\nOPS ALL=(ALL) ALL'
  OCB=$(oc_b); has "$(grep '^CHECK B3 ' <<< "$OCB")" /etc/sudoers.d/84-esc; [ $? = 1 ]; need "owner-checks B3 (unchanged, at its pin) does not name 84-esc" $?
  entry_refused '/etc/sudoers.d/84-esc:1 names unparsed-alias-member:ar\m'
  X="entry=REFUSED(84-esc:1 unparsed-alias-member),B3-blind,nothing-changed";;
residual-uid|residual-all) # a grant B3 does not see (a uid-form rule; an ALL user): entry, stricter than B3, REFUSES it
  if [ $N = residual-uid ]; then F=/etc/sudoers.d/91-uid; add_rule $F 0440 '#1000 ALL=(ALL) NOPASSWD: ALL'; WANT="$F:1 names uid:#1000"
  else F=/etc/sudoers.d/92-all; add_rule $F 0440 'ALL ALL=(root) NOPASSWD: /usr/bin/id'; WANT="$F:1 names ALL-user"; fi
  OCB=$(oc_b); has "$(grep '^CHECK B3 ' <<< "$OCB")" "$F"; [ $? = 1 ]; need "owner-checks B3 (unchanged, at its pin) does not name $F" $?
  entry_refused "$WANT"; agree
  X="entry=REFUSED($WANT),B3-blind,nothing-changed";;
refuse-uid-alias)      # a User_Alias containing #1000 (arm's uid)
  add_rule /etc/sudoers.d/81-uidalias 0440 $'User_Alias OPS = deploy, #1000\nOPS ALL=(ALL:ALL) ALL'
  entry_refused "/etc/sudoers.d/81-uidalias:1 names uid:#1000"
  X="entry=REFUSED(81-uidalias:1 uid:#1000),nothing-changed";;
refuse-continued)      # the uid on a continuation line (B3 reads the physical line `    #1000` as a comment)
  add_rule /etc/sudoers.d/82-cont 0440 $'User_Alias OPS = deploy, \\\n    #1000\nOPS ALL=(ALL) ALL'
  entry_refused "/etc/sudoers.d/82-cont:1 names uid:#1000"
  X="entry=REFUSED(82-cont:1 uid:#1000, joined line),nothing-changed";;
refuse-negated)        # a !-negated User_Alias (everyone except deploy)
  add_rule /etc/sudoers.d/83-neg 0440 $'User_Alias OPS = !deploy\nOPS ALL=(ALL) ALL'
  entry_refused "/etc/sudoers.d/83-neg:1 names negated-in-User_Alias:!deploy"
  X="entry=REFUSED(83-neg:1 negated),nothing-changed";;
refuse-nsswitch)       # sudo rules from another source (sssd) that entry cannot read
  printf 'sudoers: files sss\n' >> /etc/nsswitch.conf; L FIXTURE "/etc/nsswitch.conf: $(grep -n '^sudoers' /etc/nsswitch.conf)"
  entry_refused "/etc/nsswitch.conf:$(grep -n '^sudoers' /etc/nsswitch.conf | cut -d: -f1) names sudoers-source:files,sss ('sudoers: files sss'): a sudo rule source entry cannot read"
  X="entry=REFUSED(nsswitch sudoers: files sss),nothing-changed";;
hold-blocks-change)    # r11: consumption first. While a hold is ACTIVE, invalidate, a planned apply and a backout are REFUSED and change
                       # nothing; after `release` each runs; a second hold over an applied attempt refuses its back-out the same way
  inval "fixture: an access change recorded before the GO"; E1=$(epoch)
  entry_ok group-only                                     # a real planned attempt, not applied yet
  hold_bg --epoch "$E1" --boot "$BOOT"; H1=$HID
  [[ $H1 =~ ^[0-9a-f]{16}$ ]] && has "$HOUT" "PHASE4 HOLD ACTIVE hold-id=$H1 epoch=$E1 boot=$BOOT since="; need "hold ACTIVE hold-id=$H1 epoch=$E1 boot=$BOOT" $?
  has "$HOUT" "PHASE4 HOLD PROTECTS: until RELEASED, apply, backout and invalidate refuse and change nothing"; need "hold says what it protects" $?
  hs --hold-id "$H1"; [ $RC = 0 ] && has "$OUT" "PHASE4 HOLD STATUS ACTIVE hold-id=$H1 epoch=$E1 boot=$BOOT since="; need "hold-status --hold-id $H1: ACTIVE, exit 0" $?
  D0=$(sha256sum $AED/epoch $AED/changes.log)
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: an access hold is active (hold-id=$H1 epoch=$E1 since=" "$FP4 invalidate --reason 'a change during the hold'"
  has "$OUT" "a GO is being consumed; nothing was changed; this change can run once that hold is released"; need "the refusal says why and when it can run" $?
  refuse_is APPLY "PHASE4 APPLY REFUSED: an access hold is active (hold-id=$H1" "$(printed ENTRY "apply (4.1, [ADM-ROOT])" "$E")"
  refuse_is BACKOUT "PHASE4 BACKOUT REFUSED: an access hold is active (hold-id=$H1" "$(printed ENTRY "back-out ([CON], also from a fresh console session)" "$E")"
  [ "$(sha256sum $AED/epoch $AED/changes.log)" = "$D0" ]; need "epoch and changes.log byte-identical through the three refused changes" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0 after release" $?
  released_is "$H1" "$E1" 3 none; no_record; lock_free
  apply_ok                                                # the refused apply, run again as printed: it proceeds (new epoch)
  E2=$(epoch); verify_is PASS
  hold_bg --epoch "$E2" --boot "$BOOT"; H2=$HID; [ -n "$H2" ] && [ "$H2" != "$H1" ]; need "a second hold ACTIVE with a new hold-id ($H2) for the apply's epoch $E2" $?
  refuse_is BACKOUT "PHASE4 BACKOUT REFUSED: an access hold is active (hold-id=$H2 epoch=$E2" "$(backout_cmd)"
  [ "$(cat $AED/applied)" = "$ST $SL" ]; need "the refused back-out left the applied record as it was" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$H2" "$E2" 1 none
  backout_is PASS                                         # the refused back-out, run again: it proceeds
  X="hold=ACTIVE,invalidate/apply/backout=REFUSED(hold, nothing changed),released(refused-changes=3),apply=PASS,hold2:backout=REFUSED,released(1),backout=PASS";;
change-first-voids-hold) # r11: the change completes first; consuming the old verdict stops (VOID); the new epoch can be held
  inval "fixture: E1"; E1=$(epoch); inval "the access change, completed before consumption"; E2=$(epoch)
  run p4 hold --epoch "$E1" --boot "$BOOT"
  [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD REFUSED: VOID: the live access epoch is $E2, not the GO's $E1: an access change was recorded after that GO was confirmed, so it is void; repeat 4.4-4.6, the gate call and the confirm"
  need "hold --epoch E1 REFUSED VOID, exit 1" $?
  ! has "$OUT" "HOLD ACTIVE"; need "no ACTIVE line" $?; no_record; lock_free
  [ "$(epoch)" = "$E2" ]; need "the refused hold changed no epoch" $?
  hold_bg --epoch "$E2" --boot "$BOOT"; [ -n "$HID" ]; need "hold --epoch E2 ACTIVE ($HID)" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$HID" "$E2" 0 none
  X="change-first:hold(E1)=REFUSED-VOID(exit 1),hold(E2)=ACTIVE->RELEASED";;
change-in-progress-refuses-hold) # r11: a change holds the access lock (a stand-in for an apply in progress, until a FIFO says go):
                       # hold REFUSED; after it ends, the real change's new epoch makes the old GO VOID
  inval "fixture: E1"; E1=$(epoch)
  CD=$(mktemp -d /root/r11chg.XXXXXX); mkfifo "$CD/locked" "$CD/go"
  ( exec 8<> $AED/lock; flock -x 8; echo locked > "$CD/locked"; read -r _ < "$CD/go" ) &
  CPID=$!; read -r -t 120 x < "$CD/locked"; [ "${x:-}" = locked ]; need "the stand-in change (pid $CPID) holds the access lock" $?
  run p4 hold --epoch "$E1" --boot "$BOOT"
  [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD REFUSED: the access lock is held by another process (an access change in progress: apply, backout or invalidate; open in: $CPID(bash))"
  need "hold REFUSED: lock held, naming the holder $CPID, exit 1" $?
  no_record
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: another access change holds the access lock (open in: $CPID(bash))" "$FP4 invalidate --reason 'concurrent'"
  L HARNESS "the stand-in change ends"; echo go > "$CD/go"; wait $CPID; rm -rf "$CD"
  entry_ok group-only; apply_ok; E2=$(epoch)            # the change itself, completed: a real apply with a new epoch
  run p4 hold --epoch "$E1" --boot "$BOOT"
  [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD REFUSED: VOID: the live access epoch is $E2, not the GO's $E1"; need "after the change: hold --epoch E1 REFUSED VOID" $?
  hold_bg --epoch "$E2" --boot "$BOOT"; [ -n "$HID" ]; need "hold --epoch E2 ACTIVE" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$HID" "$E2" 0 none
  backout_is PASS
  X="lock-held:hold=REFUSED(names holder),invalidate=REFUSED,after-change:hold(E1)=VOID,hold(E2)=ACTIVE->RELEASED";;
hold-runs-action)      # r11: hold -- COMMAND; the command blocks on a FIFO; a change attempted meanwhile is REFUSED; when it ends the
                       # hold releases with its exit status; a failing command (exit 7) releases too and leaves the lock free
  inval "fixture: E1"; E1=$(epoch)
  AD=$(mktemp -d /root/r11act.XXXXXX); mkfifo "$AD/go"
  hold_bg --epoch "$E1" --boot "$BOOT" -- /usr/bin/bash -c "echo ACTION-STARTED; read -r x < $AD/go; echo ACTION-DONE \$x; exit 0"
  [ -n "$HID" ] && has "$HOUT" "running it now as a child under the access lock: /usr/bin/bash -c"; need "hold ACTIVE ($HID), running the action" $?
  hold_until '^ACTION-STARTED$'; need "the action started under the hold" $?
  hs --hold-id "$HID"; [ $RC = 0 ]; need "hold-status --hold-id: ACTIVE while the action runs" $?
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: an access hold is active (hold-id=$HID epoch=$E1" "$FP4 invalidate --reason 'during the action'"
  L HARNESS "the action is allowed to finish"; echo go > "$AD/go"
  hold_wait; rm -rf "$AD"
  [ $HRC = 0 ]; need "hold exit 0 (the action's status)" $?
  # r12: the hold now prints DRAINED (no lessee) between the action's end and RELEASED
  [ "$(grep -A2 '^ACTION-DONE go$' <<< "$HOUT" | sed -n '2s/ hold-id=.*//p;3s/ hold-id=.*//p' | tr '\n' ,)" = "PHASE4 HOLD DRAINED,PHASE4 HOLD RELEASED," ]
  need "RELEASED comes only after the action ended (r12: DRAINED, then RELEASED)" $?
  released_is "$HID" "$E1" 1 0; no_record; lock_free
  inval "after the action"; E2=$(epoch)
  hold_bg --epoch "$E2" --boot "$BOOT" -- /usr/bin/bash -c 'echo FAILING-ACTION; exit 7'; HF=$HID
  hold_wait; [ $HRC = 7 ]; need "hold exit 7 (the failing action's status)" $?
  released_is "$HF" "$E2" 0 7; no_record; lock_free
  hs; [ $RC = 1 ] && [ "$(grep '^PHASE4 HOLD STATUS' <<< "$OUT")" = "PHASE4 HOLD STATUS NONE" ]; need "hold-status NONE after the failed action" $?
  hold_bg --epoch "$E2" --boot "$BOOT"; [ -n "$HID" ]; need "retry: a new hold on the same GO is ACTIVE" $?
  hold_release; [ $HRC = 0 ]; need "retry hold exit 0" $?; released_is "$HID" "$E2" 0 none
  inval "after the retry"
  X="action:invalidate=REFUSED,RELEASED-after-action(command-exit=0),failing-action:RELEASED(command-exit=7,exit 7),lock-free,retry=ACTIVE";;
hold-killed-recoverable) # r11: kill -9 of the hold: the kernel drops the lock; the stale record is not an active hold; a change proceeds;
                       # a retry on the old GO is VOID, on the new epoch ACTIVE
  inval "fixture: E1"; E1=$(epoch)
  hold_bg --epoch "$E1" --boot "$BOOT"; HK=$HID
  RP=$(sed -n 's/.* pid=\([0-9]*\) .*/\1/p' $HREC); [ "$RP" = "$HPID" ]; need "the record names the hold's pid ($RP)" $?
  L HARNESS "kill -9 $HPID"; kill -9 "$HPID"; hold_wait
  [ $HRC = 137 ] && ! has "$HOUT" "HOLD RELEASED"; need "the killed hold exited 137 without RELEASED" $?
  [ -f $HREC ]; need "the killed hold left its record" $?
  hs; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD STATUS NONE (stale record hold-id=$HK: its process ended; the lock is free)"; need "hold-status: NONE (stale record), exit 1" $?
  hs --hold-id "$HK"; [ $RC = 1 ]; need "hold-status --hold-id $HK exit 1" $?
  inval "after the killed hold"; E2=$(epoch); [ "$E2" != "$E1" ]; need "invalidate proceeds (new epoch)" $?
  run p4 hold --epoch "$E1" --boot "$BOOT"; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD REFUSED: VOID: the live access epoch is $E2, not the GO's $E1"; need "retry with the old epoch: VOID" $?
  hold_bg --epoch "$E2" --boot "$BOOT"; [ -n "$HID" ] && has "$HOUT" "replacing the record of an ended hold (hold-id=$HK"; need "retry with the new epoch ACTIVE, replacing the stale record" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$HID" "$E2" 0 none; no_record
  X="kill-9:no-RELEASED,status=NONE(stale),invalidate=PASS,old-epoch=VOID,new-epoch=ACTIVE->RELEASED";;
hold-interrupted)      # r11: SIGTERM to the hold: its trap releases (RELEASED ... interrupted=TERM, exit 143) and removes the record
  inval "fixture: E1"; E1=$(epoch)
  hold_bg --epoch "$E1" --boot "$BOOT"; HI=$HID
  L HARNESS "kill -TERM $HPID"; kill -TERM "$HPID"; hold_wait
  [ $HRC = 143 ]; need "hold exit 143" $?; released_is "$HI" "$E1" 0 none TERM; no_record; lock_free
  hs; [ $RC = 1 ] && [ "$(grep '^PHASE4 HOLD STATUS' <<< "$OUT")" = "PHASE4 HOLD STATUS NONE" ]; need "hold-status NONE" $?
  inval "after the interrupted hold"
  X="SIGTERM:RELEASED(interrupted=TERM,exit 143),record-removed,lock-free";;
hold-term-during-action) # r11: SIGTERM to the hold while its COMMAND runs: the lock stays held until the command ends; then RELEASED
                       # with the command's exit and interrupted=TERM
  inval "fixture: E1"; E1=$(epoch)
  AD=$(mktemp -d /root/r11act.XXXXXX); mkfifo "$AD/go"
  hold_bg --epoch "$E1" --boot "$BOOT" -- /usr/bin/bash -c "echo ACTION-STARTED; read -r x < $AD/go; echo ACTION-DONE \$x; exit 5"; HT=$HID
  hold_until '^ACTION-STARTED$'; need "the action started under the hold" $?
  L HARNESS "kill -TERM $HPID (the hold, not the action)"; kill -TERM "$HPID"
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: an access hold is active (hold-id=$HT epoch=$E1" "$FP4 invalidate --reason 'after TERM, during the action'"
  hs --hold-id "$HT"; [ $RC = 0 ]; need "hold-status --hold-id: still ACTIVE after TERM while the action runs" $?
  L HARNESS "the action is allowed to finish"; echo go > "$AD/go"
  hold_wait; rm -rf "$AD"
  [ $HRC = 143 ]; need "hold exit 143" $?
  # r12: the hold now prints DRAINED (no lessee) between the action's end and RELEASED
  [ "$(grep -A2 '^ACTION-DONE go$' <<< "$HOUT" | sed -n '2s/ hold-id=.*//p;3s/ hold-id=.*//p' | tr '\n' ,)" = "PHASE4 HOLD DRAINED,PHASE4 HOLD RELEASED," ]
  need "RELEASED comes only after the action ended (r12: DRAINED, then RELEASED)" $?
  released_is "$HT" "$E1" 1 5 TERM; no_record; lock_free
  inval "after the action"
  X="TERM-during-action:invalidate=REFUSED,still-ACTIVE,RELEASED-after-action(command-exit=5,interrupted=TERM,exit 143)";;
hold-killed-during-action) # r11: kill -9 of the hold while its COMMAND runs: the command keeps the access lock it inherited, so changes
                       # stay refused until the command ends; hold-status reports no active hold and names the lock's holder
  inval "fixture: E1"; E1=$(epoch)
  AD=$(mktemp -d /root/r11act.XXXXXX); mkfifo "$AD/go"
  hold_bg --epoch "$E1" --boot "$BOOT" -- /usr/bin/bash -c "echo ACTION-STARTED pid \$\$; read -r x < $AD/go; echo ACTION-DONE \$x"; HK=$HID
  hold_until '^ACTION-STARTED pid [0-9]+$'; need "the action started under the hold" $?
  APID=$(sed -n 's/^ACTION-STARTED pid //p' <<< "$HOUT")
  L HARNESS "kill -9 $HPID (the hold, not the action $APID)"; kill -9 "$HPID"; wait "$HPID"; KRC=$?
  [ $KRC = 137 ]; need "the hold exited 137" $?
  hs; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD STATUS NONE (stale record hold-id=$HK: its process ended; the access lock file is open in: $APID(bash))"; need "hold-status NONE, naming the action as the lock's holder" $?
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: another access change holds the access lock (open in: $APID(bash))" "$FP4 invalidate --reason 'during the orphaned action'"
  L HARNESS "the action is allowed to finish"; echo go > "$AD/go"
  exec 6>&-; while IFS= read -r -t 120 -u 5 l; do HOUT+="$l"$'\n'; printf '    [hold %s] %s\n' "$HPID" "$l"; done; exec 5<&-; rm -rf "$HD" "$AD"
  has "$HOUT" "ACTION-DONE go" && ! has "$HOUT" "HOLD RELEASED"; need "the action ended; no RELEASED line (the hold was killed)" $?
  flock -w 120 -x $AED/lock true; need "the access lock is free once the action has exited (a blocking flock; 120 s is a failure guard)" $?
  inval "after the orphaned action ended"
  X="kill-9-during-action:status=NONE(names action),invalidate=REFUSED-until-action-ends,then=PASS";;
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
hold-bad-args)         # r11: malformed hold and hold-status calls are usage errors (exit 2) and create nothing
  Z=$(printf '0%.0s' {1..32}); U=$(printf "A%.0s" {1..32})
  for a in "hold" "hold --epoch $Z" "hold --boot $BOOT" "hold --epoch ${U} --boot $BOOT" "hold --epoch ${Z:1} --boot $BOOT" \
           "hold --epoch $Z --boot $BOOT --" "hold --epoch $Z --boot $BOOT --state /root/x" "hold --epoch $Z --boot $BOOT --hold-id 0123456789abcdef" \
           "hold --epoch $Z --boot $BOOT extra" "hold-status --hold-id xyz" "hold-status --epoch $Z" "invalidate --reason x --epoch $Z" \
           "apply --epoch $Z" "invalidate --reason x -- /usr/bin/true" "holdx"; do
    read -ra av <<< "$a"; run p4 "${av[@]}"; [ $RC = 2 ] && has "$OUT" "usage: afldb-phase4.sh"; need "usage error (exit 2): $a" $?
  done
  [ ! -e /run/afldb-access ] && [ ! -e $AED ]; need "nothing was created (/run/afldb-access, $AED absent)" $?
  X="15-malformed-calls=usage(exit 2),nothing-created";;
bracket)               # r11: an action that cannot be a child (an arm-run step) bracketed by hold-status --hold-id before and after
  inval "fixture: E1"; E1=$(epoch)
  hold_bg --epoch "$E1" --boot "$BOOT"; HB=$HID
  hs --hold-id "$HB"; B1=$(grep '^PHASE4 HOLD STATUS ACTIVE' <<< "$OUT")
  [ $RC = 0 ] && [ "$B1" = "PHASE4 HOLD STATUS ACTIVE hold-id=$HB epoch=$E1 boot=$BOOT since=$(sed -n 's/.* since=\([^ ]*\)$/\1/p' $HREC) live-epoch=$E1" ]
  need "before: hold-status --hold-id $HB ACTIVE, exit 0" $?
  AR=$(setpriv --reuid=arm --regid=arm --init-groups /usr/bin/id -un 2>&1 < /dev/null); [ "$AR" = arm ]; need "the stand-in action ran as arm, not as a child of the hold ($AR)" $?
  refuse_is INVALIDATE "PHASE4 INVALIDATE REFUSED: an access hold is active (hold-id=$HB epoch=$E1" "$FP4 invalidate --reason 'between the brackets'"
  hs --hold-id "$HB"; [ $RC = 0 ] && [ "$(grep '^PHASE4 HOLD STATUS ACTIVE' <<< "$OUT")" = "$B1" ]; need "after: hold-status --hold-id $HB ACTIVE, the same line, exit 0" $?
  hs --hold-id "$(printf '%016x' 1)"; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD STATUS MISMATCH: the active hold is $HB"; need "another hold-id: MISMATCH, exit 1" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$HB" "$E1" 1 none
  hs --hold-id "$HB"; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD STATUS NONE"; need "after release: hold-status --hold-id $HB NONE, exit 1" $?
  inval "a change between two holds"; E2=$(epoch)
  hold_bg --epoch "$E2" --boot "$BOOT"; HB2=$HID
  hs --hold-id "$HB"; [ $RC = 1 ] && has "$OUT" "PHASE4 HOLD STATUS MISMATCH: the active hold is $HB2, not $HB"; need "a new hold does not satisfy the old bracket: MISMATCH, exit 1" $?
  hold_release; [ $HRC = 0 ]; need "hold exit 0" $?; released_is "$HB2" "$E2" 0 none
  X="bracket:status(before)=ACTIVE,invalidate=REFUSED,status(after)=same,other-id=MISMATCH,released->NONE,new-hold->MISMATCH";;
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
hold-drain-signals)    # r12 (F-08): hold -- COMMAND ending while a lessee is open waits for it; HUP with a lessee open waits for it too
                       # (interrupted=HUP, exit 129); INT (default disposition restored by a wrapper) releases at once (exit 130)
  inval "fixture: E1"; E1=$(epoch)
  AD=$(mktemp -d /root/r12act.XXXXXX); mkfifo "$AD/go"
  hold_bg --epoch "$E1" --boot "$BOOT" -- /usr/bin/bash -c "echo ACTION-STARTED; read -r x < $AD/go; exit 0"; H=$HID
  hold_until '^ACTION-STARTED$'; need "the hold's own COMMAND started" $?
  [ -z "$(lessees)" ]; need "the hold's COMMAND does not hold the use lease (it runs with the lease closed)" $?
  use_bg "$H"; US=$(sed -n 's/^USE-STARTED pid //p' <<< "$UOUT"); [ -n "$US" ]; need "a lessee (use) runs beside the COMMAND" $?
  L HARNESS "the hold's COMMAND ends while the lessee is open"; timeout 60 /usr/bin/bash -c "echo go > '$AD/go'"
  releasing_is "$H" "$US"
  use_end; [ $URC = 0 ]; need "the lessee ended (exit 0)" $?
  hold_wait; rm -rf "$AD"; [ $HRC = 0 ]; need "hold exit 0 (its COMMAND's status)" $?; drained_ok "$H"; released_is "$H" "$E1" 0 0; ln_none
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID
  use_bg "$H"; US=$(sed -n 's/^USE-STARTED pid //p' <<< "$UOUT")
  L HARNESS "kill -HUP $HPID with a lessee open"; kill -HUP "$HPID"
  releasing_is "$H" "$US"
  use_end; hold_wait; [ $HRC = 129 ]; need "hold exit 129" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none HUP; ln_none
  HOLDPFX=(perl -e '$SIG{INT} = "DEFAULT"; exec @ARGV or die "exec: $!"' --)
  hold_bg --epoch "$E1" --boot "$BOOT"; H=$HID; HOLDPFX=()
  [ "$(awk '/^SigIgn:/ {print $2}' /proc/$HPID/status)" = 0000000000000000 ] || [ $(( 0x$(awk '/^SigIgn:/ {print $2}' /proc/$HPID/status) & 2 )) = 0 ]
  need "the hold does not ignore SIGINT (a background job would; the wrapper restored the default)" $?
  L HARNESS "kill -INT $HPID, no lessee"; kill -INT "$HPID"
  hold_wait; [ $HRC = 130 ]; need "hold exit 130" $?; drained_ok "$H"; released_is "$H" "$E1" 0 none INT; grep -q "waited-s=0)" <<< "$HOUT"; need "no wait (waited-s=0)" $?
  no_record; lock_free; ln_none
  X="COMMAND-end with lessee->RELEASING->RELEASED(command-exit=0),HUP with lessee->RELEASED(interrupted=HUP,129),INT->RELEASED(interrupted=INT,130)";;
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
*) echo "STOP unknown scenario $N"; exit 2;;
esac
[ -e "$ULK" ] && ln_none   # r12: no process holds the use lease at the end of any scenario
[ $OKS = 1 ] && echo "SCENARIO $N PASS expect=$X got=$X" || echo "SCENARIO $N FAIL expect=$X got=failed:$WHY"
